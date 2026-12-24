import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { createPokemon, loadBattleData } from '../battle/data';
import { loadBattleMoveData } from '../battle/battle_move_data';
import { loadTrainerSpeciesData } from '../battle/battle_trainer_data';
import { getDaycareState, clearDaycareState } from '../daycare_state';
import { depositMon } from '../pokemon_transfers';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { daycareGentlemanText } from './daycare';

beforeAll(async () => { await loadBattleData(); await loadTrainerSpeciesData(); await loadBattleMoveData(); });
beforeEach(() => clearDaycareState());

type Mon = NonNullable<ReturnType<typeof createPokemon>>;
const context = (party: Mon[]): TextHandlerContext => ({
  hasFlag: () => false,
  bag: { items: [], getCount: () => 0 } as unknown as TextHandlerContext['bag'],
  ownedCount: 0, facing: 'up', step: { x: 2, y: 5 }, party,
});

const find = <T extends ScriptCommand['type']>(commands: ScriptCommand[], type: T): Extract<ScriptCommand, { type: T }> => {
  const command = commands.find(entry => entry.type === type);
  if (!command || command.type !== type) throw new Error(`missing ${type}`);
  return command as Extract<ScriptCommand, { type: T }>;
};

it('lets the field party menu select a fainted Pokémon, then deposits it and plays its species cry', () => {
  const fainted = createPokemon('RATTATA', 5)!; fainted.currentHp = 0;
  const party = [fainted, createPokemon('PIKACHU', 5)!];
  const commands = daycareGentlemanText(context(party));
  const yesNo = find(commands, 'yesNoChoice');
  const choice = find(yesNo.yes, 'fieldPartyChoice');
  expect(choice.returnScreen).toBe('field');
  const selected = choice.then(0);
  expect(selected[0]).toMatchObject({ type: 'printText', program: '_DaycareGentlemanWillLookAfterMonText' });
  const transfer = find(selected, 'callback'); transfer.fn();
  expect(party).toHaveLength(1);
  expect(getDaycareState()).toMatchObject({ inUse: true, name: fainted.nickname, mon: { currentHp: 0, level: 5 } });
  expect(selected).toContainEqual({ type: 'playCry', species: fainted.species.id });
});

it('rejects a stored HM move before marking the Daycare in use', () => {
  const mon = createPokemon('BULBASAUR', 20)!;
  mon.moves = [{ id: 'CUT', pp: 30, maxPp: 30 }];
  const commands = daycareGentlemanText(context([mon, createPokemon('RATTATA', 5)!]));
  const choice = find(find(commands, 'yesNoChoice').yes, 'fieldPartyChoice');
  expect(choice.then(0)).toEqual([{ type: 'printText', program: '_DaycareGentlemanCantAcceptMonWithHMText' }]);
  expect(getDaycareState().inUse).toBe(false);
});

it('prints All right then and Come again through one extracted text program on party-menu cancel', () => {
  const party = [createPokemon('PIKACHU', 5)!, createPokemon('RATTATA', 5)!];
  const commands = daycareGentlemanText(context(party));
  const choice = find(find(commands, 'yesNoChoice').yes, 'fieldPartyChoice');
  expect(choice.then(null)).toEqual([{ type: 'printText', program: 'DaycareGentlemanAllRightThenText' }]);
});

it('offers Come again on NO and refuses the only party member with the one-mon text', () => {
  const yesNo = find(daycareGentlemanText(context([createPokemon('PIKACHU', 5)!, createPokemon('RATTATA', 5)!])), 'yesNoChoice');
  expect(yesNo.no).toEqual([{ type: 'printText', program: '_DaycareGentlemanComeAgainText' }]);
  expect(yesNo.yes).toEqual([{ type: 'printText', program: '_DaycareGentlemanWhichMonText' }, expect.objectContaining({ type: 'fieldPartyChoice' })]);
  const oneMon = find(daycareGentlemanText(context([createPokemon('RATTATA', 5)!])), 'yesNoChoice');
  expect(oneMon.yes).toEqual([{ type: 'printText', program: '_DaycareGentlemanOnlyHaveOneMonText' }]);
});

it('plays a non-starter species cry after the deposit text and removes the selected party member', () => {
  const mon = createPokemon('RATTATA', 5)!;
  const companion = createPokemon('PIKACHU', 5)!;
  const party = [mon, companion];
  const choice = find(find(daycareGentlemanText(context(party)), 'yesNoChoice').yes, 'fieldPartyChoice');
  const selected = choice.then(0);
  expect(selected.filter(command => command.type === 'printText').map(command => command.program)).toEqual([
    '_DaycareGentlemanWillLookAfterMonText', '_DaycareGentlemanComeSeeMeInAWhileText',
  ]);
  expect(selected).toContainEqual({ type: 'playCry', species: mon.species.id });
  find(selected, 'callback').fn();
  expect(party).toEqual([companion]);
  expect(getDaycareState()).toMatchObject({ inUse: true, name: mon.nickname, mon: { level: 5 } });
});

it('charges ¥100 for Back already and keeps the existing Daycare record until payment', () => {
  const stored = depositMon(createPokemon('RATTATA', 5)!);
  const daycare = getDaycareState(); Object.assign(daycare, { inUse: true, name: stored.nickname, ot: stored.otName ?? '', mon: stored });
  const commands = daycareGentlemanText(context([createPokemon('PIKACHU', 5)!]));
  expect(find(commands, 'printText')).toMatchObject({ program: '_DaycareGentlemanMonNeedsMoreTimeText' });
  const payment = find(find(commands, 'yesNoChoice').yes, 'ifEnoughMoney');
  expect(payment.amount).toBe(100);
  expect(daycare.inUse).toBe(true);
});

it('charges the saturated ¥9999 for 99 levels and writes the new box level before prompting', () => {
  const stored = depositMon(createPokemon('RATTATA', 5)!);
  stored.level = 1; stored.exp = 1_000_000;
  const daycare = getDaycareState(); Object.assign(daycare, { inUse: true, name: stored.nickname, ot: stored.otName ?? '', mon: stored });
  const commands = daycareGentlemanText(context([createPokemon('PIKACHU', 5)!]));
  expect(stored.level).toBe(100);
  const payment = find(find(commands, 'yesNoChoice').yes, 'ifEnoughMoney');
  expect(payment.amount).toBe(9999);
});

it('reports the exact number of grown levels and charges for those levels plus one', () => {
  const stored = depositMon(createPokemon('RATTATA', 5)!);
  stored.exp = 343; // Rattata reaches level 7 at 343 EXP.
  const daycare = getDaycareState(); Object.assign(daycare, { inUse: true, name: stored.nickname, ot: stored.otName ?? '', mon: stored });
  const commands = daycareGentlemanText(context([createPokemon('PIKACHU', 5)!]));
  expect(stored.level).toBe(7);
  expect(find(commands, 'printText')).toMatchObject({ program: '_DaycareGentlemanMonHasGrownText', bindings: { dayCareNumLevelsGrown: 2 } });
  expect(find(find(commands, 'yesNoChoice').yes, 'ifEnoughMoney').amount).toBe(300);
});

it('leaves a grown mon and restores its original box level after NO or insufficient funds', () => {
  const stored = depositMon(createPokemon('RATTATA', 5)!);
  stored.exp = 343;
  const daycare = getDaycareState(); Object.assign(daycare, { inUse: true, name: stored.nickname, ot: stored.otName ?? '', mon: stored });
  const choice = find(daycareGentlemanText(context([createPokemon('PIKACHU', 5)!])), 'yesNoChoice');
  expect(choice.no[0]).toEqual({ type: 'printText', program: 'DaycareGentlemanAllRightThenText' });
  find(choice.no, 'callback').fn();
  expect(daycare.inUse).toBe(true); expect(stored.level).toBe(5);

  stored.exp = 1_000_000;
  const poor = find(find(daycareGentlemanText(context([createPokemon('PIKACHU', 5)!])), 'yesNoChoice').yes, 'ifEnoughMoney');
  expect(poor.amount).toBe(9600);
  expect(poor.no).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'printText', program: '_DaycareGentlemanNotEnoughMoneyText' })]));
  find(poor.no, 'callback').fn();
  expect(daycare.inUse).toBe(true); expect(stored.level).toBe(5);
});

it('runs the paid return callback with recalculated stats, new moves, and full HP', () => {
  const stored = depositMon(createPokemon('BULBASAUR', 14)!);
  stored.exp = createPokemon('BULBASAUR', 20)!.exp; // PoisonPowder is learned above the start level.
  const daycare = getDaycareState(); Object.assign(daycare, { inUse: true, name: stored.nickname, ot: stored.otName ?? '', mon: stored });
  const party = [createPokemon('PIKACHU', 5)!];
  const commands = daycareGentlemanText(context(party));
  const payment = find(find(commands, 'yesNoChoice').yes, 'ifEnoughMoney');
  expect(payment.amount).toBe(700);
  expect(payment.yes.slice(0, 5).map(command => command.type)).toEqual(['subtractMoney', 'sound', 'moneyBox', 'printText', 'callback']);
  find(payment.yes, 'callback').fn();
  expect(find(payment.yes, 'expand').build().map(command => command.type)).toEqual(['playCry']);
  const returned = party[1];
  expect(daycare.inUse).toBe(false);
  expect(returned.species.name).toBe('Bulbasaur');
  expect(returned.level).toBe(20);
  expect(returned.currentHp).toBe(returned.maxHp);
  expect(returned.maxHp).toBeGreaterThan(0);
  expect(returned.moves.map(move => move.id)).toContain('POISONPOWDER');
});

it('temporarily writes the grown level before the full-party check, then restores it on leave', () => {
  const stored = depositMon(createPokemon('RATTATA', 5)!);
  stored.level = 1; stored.exp = 1_000_000;
  const daycare = getDaycareState(); Object.assign(daycare, { inUse: true, name: stored.nickname, ot: stored.otName ?? '', mon: stored });
  const party = Array.from({ length: 6 }, () => createPokemon('PIKACHU', 5)!);
  const commands = daycareGentlemanText(context(party));
  expect(stored.level).toBe(100);
  expect(commands.filter(command => command.type === 'printText').map(command => command.type === 'printText' ? command.program : ''))
    .toContain('_DaycareGentlemanNoRoomForMonText');
  find(commands, 'callback').fn();
  expect(stored.level).toBe(1);
});

// E2 checkpoint-03 close-out (note 355 §20), Grok's §19 low: what the deposit stores and what the return keeps.
it('stores the deposited mon\'s own OT name and id (MoveMon PARTY_TO_DAYCARE copies wPartyMonOT)', () => {
  const mon = createPokemon('RATTATA', 5)!;
  mon.otName = 'BLUE'; mon.otId = 0x4d2;
  const party = [mon, createPokemon('PIKACHU', 5)!];
  const choice = find(find(daycareGentlemanText(context(party)), 'yesNoChoice').yes, 'fieldPartyChoice');
  find(choice.then(0), 'callback').fn();
  expect(getDaycareState().ot).toBe('BLUE');
  expect(getDaycareState().mon).toMatchObject({ otName: 'BLUE', otId: 0x4d2 });
});

it('returns the mon with its status kept: the script writes only HP (scripts/Daycare.asm:198-209)', () => {
  const deposited = createPokemon('BULBASAUR', 14)!;
  deposited.status = 'PSN';
  const stored = depositMon(deposited);
  const daycare = getDaycareState(); Object.assign(daycare, { inUse: true, name: stored.nickname, ot: stored.otName ?? '', mon: stored });
  const party = [createPokemon('PIKACHU', 5)!];
  const payment = find(find(daycareGentlemanText(context(party)), 'yesNoChoice').yes, 'ifEnoughMoney');
  find(payment.yes, 'callback').fn();
  expect(party[1].status).toBe('PSN');
  expect(party[1].currentHp).toBe(party[1].maxHp);
});
