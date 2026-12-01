// B1 checkpoint-02b (notes/151-b1-plan.md §12): the field GivePokemon and the Mt. Moon Magikarp salesman,
// driven through the real interaction, script host, text box, naming screen, save and Continue.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { host, loadMainBattleRig, resetMainBattleRig, tick, frameNow, mon, world } from '../test/main_battle_rig';
import * as pokemart from '../menus/pokemart';
import * as audio from '../audio';
import { getActiveScript } from '../script/script_controller';
import { TextBox } from '../text/textbox';
import { clearFlag, hasFlag, setFlag } from '../events';
import { getOwnedList, getSeenList, isOwned, isSeen, restorePokedex } from '../pokedex_state';
import { getPlayerId, getPlayerName } from '../core/player_state';
import { installOverworldRandom, currentOverworldRandom, type OverworldRandomOwner } from '../overworld/overworld_random';
import { createPokemon } from '../battle/data';
import { depositMon } from '../pokemon_transfers';
import { boxNumberString, givePokemon, type GiveAnswer, type GiveStep, type GiveWorld } from '../field_give_pokemon';
import { magikarpSalesmanText, MAGIKARP } from './magikarp_salesman';
import { getTextHandler } from './text_handlers';
import { loadGame } from '../save';
import { A, BattleState, POKEDEX_ORDER } from '../battle/battle_state';
import { addFieldPartyMon } from '../battle/battle_add_mon';
import { decodeBattleText, nameBytes } from '../battle/battle_party_codec';
import { installTrainerSpecies } from '../battle/battle_trainer_party';
import type { GameButton } from '../core';
import type { ScriptCommand } from '../script/types';
import type { BattlePokemon } from '../battle';

const MAGIKARP_DEX = 129;
type Choice = 'yes' | 'no' | 'b';

beforeAll(() => loadMainBattleRig());

let original: OverworldRandomOwner;
beforeEach(() => {
  resetMainBattleRig(); clearFlag('BOUGHT_MAGIKARP'); restorePokedex([25], [25]); original = currentOverworldRandom();
  host.currentPcBox = 0;
  let saved: string | null = null;
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
});
afterEach(() => { installOverworldRandom(original); host.currentPcBox = 0; host.reset(); vi.restoreAllMocks(); });

/** Every Random the gift itself draws is scripted; the NPCs' and Pikachu's draws read a constant. */
function scriptRandom(values: number[]) {
  const draws: { carryIn: number; value: number }[] = [];
  installOverworldRandom({ hRandomAdd: 0, hRandomSub: 0, carry: 1,
    random: carryIn => {
      if (!/addFieldPartyMon|loadEnemyMonData/.test(new Error().stack ?? '')) return 0x55;
      const value = values.shift();
      if (value === undefined) throw new Error('unexpected gift Random draw');
      draws.push({ carryIn, value });
      return value;
    } });
  return draws;
}

function trace() {
  const log: string[] = [];
  const print = TextBox.prototype.print;
  const bindings: Record<string, unknown>[] = [];
  vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['print']>) {
    const request = args[0];
    if ('program' in request) { log.push(request.program); bindings.push(args[1]?.bindings ?? {}); }
    return print.apply(this, args);
  });
  const layout = pokemart.moneyBoxLayout;
  vi.spyOn(pokemart, 'moneyBoxLayout').mockImplementation(money => { log.push(`MONEY_BOX ${money}`); return layout(money); });
  const sfx = vi.spyOn(audio, 'playSFX');
  return { log, bindings, sfx };
}

async function stand(party: BattlePokemon[] = [mon()], money = 3000) {
  await world('MtMoonPokecenter', 10, 7, party);
  host.money = money;
  const salesman = host.overworldDeps().npcs.find(npc => npc.data.id === 'magikarp_salesman')!;
  salesman.data.movement = 'stay';
  host.player.direction = 'up';
}

/** Talk with A, answer each YES/NO from `choices`, type through the naming screen when asked. Returns the last command list. */
function converse(choices: Choice[], typing: GameButton[] = ['a', 'a', 'a', 'start']): ScriptCommand[] {
  let commands: ScriptCommand[] = [];
  let watched: ScriptCommand | undefined, answered: ScriptCommand | undefined;
  let since = 0, naming = 0, started = false;
  for (let i = 0; i < 20000; i++) {
    const active = getActiveScript();
    if (active) { commands = active.commands; started = true; }
    const current = active?.commands[active.index];
    let pressed: GameButton[] = [];
    if (host.state === 'naming_screen') {
      const n = naming++;
      if (n % 4 === 0) pressed = [typing[Math.min(typing.length - 1, n / 4 | 0)]];
    } else if (current?.type === 'yesNoChoice') {
      if (current !== answered) {
        if (current !== watched) { watched = current; since = 0; }
        const choice = choices[0];
        if (!choice) throw new Error('unexpected YES/NO question');
        since++;
        if (since > 8) {
          let key: GameButton | undefined;
          if (choice === 'no') key = since % 8 === 1 ? 'down' : since % 8 === 5 ? 'a' : undefined;
          else if (since % 4 === 0) key = choice === 'yes' ? 'a' : 'b';
          if (key) { pressed = [key]; if (key !== 'down') { answered = current; choices.shift(); } }
        }
      }
    } else {
      pressed = frameNow() % 8 < 4 ? ['a'] : [];
    }
    tick(pressed);
    if (started && host.state === 'overworld' && !getActiveScript()) { for (let n = 0; n < 8; n++) tick(); return commands; }
  }
  throw new Error(`conversation did not end: ${host.state}`);
}
const talk = (choices: Choice[], typing?: GameButton[]) => converse(choices, typing);

describe('the salesman through the real interaction', () => {
  it('is a registered handler on text 4 and opens IGotADealText, the MONEY box and YES/NO', () => {
    expect(getTextHandler('MtMoonPokecenter', 4)).toBe(magikarpSalesmanText);
    const commands = magikarpSalesmanText({ hasFlag: () => false, bag: host.bag, ownedCount: 0, facing: 'up', step: { x: 10, y: 7 }, party: [] });
    expect(commands.map(c => c.type)).toEqual(['displayOpen', 'printText', 'moneyBox', 'yesNoChoice']);
    expect(commands[1]).toEqual({ type: 'printText', program: 'MagikarpSalesman.IGotADealText' });
    expect(MAGIKARP).toBe(0x85);
    expect(POKEDEX_ORDER[MAGIKARP - 1]).toBe(MAGIKARP_DEX);
  });

  it.each([['NO', 'no'], ['B', 'b']] as const)('%s: NoText, nothing charged, no event, no Random, no Pokedex change', async (_, choice) => {
    const draws = scriptRandom([]); const t = trace();
    await stand();
    talk([choice]);
    expect(t.log).toEqual(['MagikarpSalesman.IGotADealText', 'MONEY_BOX 3000', 'MagikarpSalesman.NoText']);
    expect(host.money).toBe(3000); expect(hasFlag('BOUGHT_MAGIKARP')).toBe(false);
    expect(host.playerParty).toHaveLength(1); expect(draws).toEqual([]);
    expect([getOwnedList(), getSeenList()]).toEqual([[25], [25]]);
  });

  it.each([[499], [0]])('YES with ¥%i: NoMoneyText, nothing charged, no event, no Random', async money => {
    const draws = scriptRandom([]); const t = trace();
    await stand([mon()], money);
    talk(['yes']);
    expect(t.log).toEqual(['MagikarpSalesman.IGotADealText', `MONEY_BOX ${money}`, 'MagikarpSalesman.NoMoneyText']);
    expect(host.money).toBe(money); expect(hasFlag('BOUGHT_MAGIKARP')).toBe(false);
    expect(host.playerParty).toHaveLength(1); expect(draws).toEqual([]); expect(getOwnedList()).toEqual([25]);
  });

  it('already bought: NoRefundsText only, with no MONEY box, charge or Random', async () => {
    const draws = scriptRandom([]); const t = trace();
    setFlag('BOUGHT_MAGIKARP');
    await stand();
    talk([]);
    expect(t.log).toEqual(['MagikarpSalesman.NoRefundsText']);
    expect(host.money).toBe(3000); expect(host.playerParty).toHaveLength(1); expect(draws).toEqual([]);
  });

  it('exactly ¥500 is enough (HasEnoughMoney), leaving ¥0', async () => {
    scriptRandom([0x12, 0x34]);
    await stand([mon()], 500);
    talk(['yes', 'no']);
    expect(host.money).toBe(0); expect(hasFlag('BOUGHT_MAGIKARP')).toBe(true);
  });

  it('buys with party room and declines the nickname: the exact order, ¥500, the event, the record', async () => {
    const draws = scriptRandom([0xb4, 0x7d]); const t = trace();
    await stand();
    const commands = talk(['yes', 'no']);
    expect(t.log).toEqual(['MagikarpSalesman.IGotADealText', 'MONEY_BOX 3000', 'GotMonText', 'AddedPartyMonDummyText',
      'DoYouWantToNicknameText', 'MONEY_BOX 2500']);
    expect(t.bindings[1]).toEqual({ nameBuffer: 'MAGIKARP' });
    expect(t.bindings[3]).toEqual({ nameBuffer: 'MAGIKARP' });
    expect(t.sfx.mock.calls.map(([name]) => name)).toContain('get_item1');
    expect(host.money).toBe(2500); expect(hasFlag('BOUGHT_MAGIKARP')).toBe(true);
    // AddPartyMon: Random (carry clear, AND A), then Random with the first draw's borrow (carry 1 here).
    expect(draws).toEqual([{ carryIn: 0, value: 0xb4 }, { carryIn: 1, value: 0x7d }]);
    expect(host.playerParty).toHaveLength(2);
    const fish = host.playerParty[1];
    expect(fish).toMatchObject({ nickname: 'MAGIKARP', level: 5, otName: getPlayerName(), otId: getPlayerId(), exp: 156, status: null,
      atkDV: 0x7, defDV: 0xd, spdDV: 0xb, spcDV: 0x4 });
    expect(fish.species.id).toBe(MAGIKARP_DEX);
    expect(fish.moves).toEqual([{ id: 'SPLASH', pp: 40, maxPp: 40 }]);
    const expected = createPokemon(MAGIKARP_DEX, 5, undefined, { atk: 7, def: 13, spd: 11, spc: 4 })!;
    expect([fish.maxHp, fish.currentHp, fish.attack, fish.defense, fish.speed, fish.special])
      .toEqual([expected.maxHp, expected.maxHp, expected.attack, expected.defense, expected.speed, expected.special]);
    expect([isOwned(MAGIKARP_DEX), isSeen(MAGIKARP_DEX), getOwnedList().length]).toEqual([true, true, 2]);
    // wDoNotWaitForButtonPressAfterDisplayingText: the party add closes without a button wait.
    expect(commands[commands.length - 1]).toEqual({ type: 'displayClose', outerWait: false });
  });

  it('buys with party room and enters a nickname through the naming screen', async () => {
    scriptRandom([0x10, 0x20]);
    await stand();
    let seenNaming = false;
    const nick = (): string | null => host.namingScreen.result;
    const original = host.namingScreen.show.bind(host.namingScreen);
    vi.spyOn(host.namingScreen, 'show').mockImplementation((...args) => { seenNaming = true; original(...args); });
    talk(['yes', 'yes'], ['a', 'a', 'a', 'start']);
    expect(seenNaming).toBe(true);
    expect(nick()).toMatch(/^A/);
    expect(host.playerParty[1].nickname).toBe(nick());
    expect(host.playerParty[1].species.id).toBe(MAGIKARP_DEX);
    expect(host.money).toBe(2500); expect(hasFlag('BOUGHT_MAGIKARP')).toBe(true);
  });

  it('an empty submitted name keeps the species name (wStringBuffer == "@")', async () => {
    scriptRandom([0x10, 0x20]);
    await stand();
    talk(['yes', 'yes'], ['start']);
    expect(host.playerParty[1].nickname).toBe('MAGIKARP');
  });

  it.each([[0, '1'], [8, '9'], [9, '10'], [11, '12']])('party full, current box %i: SentToBoxText names box %s, front insertion, ¥500', async (current, label) => {
    const draws = scriptRandom([0x3a, 0x9c]); const t = trace();
    const party = [mon(), mon(19), mon(19), mon(19), mon(19), mon(19)];
    await stand(party);
    host.currentPcBox = current;
    host.boxes[current].push(depositMon(mon(19, 7)), depositMon(mon(16, 9)));
    const before = [...host.boxes[current]];
    const commands = talk(['yes', 'no']);
    expect(t.log).toEqual(['MagikarpSalesman.IGotADealText', 'MONEY_BOX 3000', 'GotMonText', 'DoYouWantToNicknameText',
      'SentToBoxText', 'MONEY_BOX 2500']);
    expect(t.bindings[3]).toEqual({ caughtMonNick: 'MAGIKARP', stringBuffer: label });
    expect(boxNumberString(current)).toBe(label);
    expect(host.playerParty).toHaveLength(6);
    expect(host.boxes[current]).toHaveLength(3);
    expect(host.boxes[current].slice(1)).toEqual(before);
    expect(host.boxes[current][0]).toMatchObject({ speciesName: 'Magikarp', nickname: 'MAGIKARP', level: 5,
      otName: getPlayerName(), otId: getPlayerId(), exp: 156, atkDV: 0x9, defDV: 0xc, spdDV: 0x3, spcDV: 0xa });
    expect(host.boxes[current][0].moves).toEqual([{ id: 'SPLASH', pp: 40, maxPp: 40 }]);
    // LoadEnemyMonData's BattleRandom: CP LINK_STATE_BATTLING gives each draw carry 1. DV byte 2 first, then byte 1.
    expect(draws).toEqual([{ carryIn: 1, value: 0x3a }, { carryIn: 1, value: 0x9c }]);
    expect([isOwned(MAGIKARP_DEX), isSeen(MAGIKARP_DEX)]).toEqual([true, true]);
    expect(host.money).toBe(2500); expect(hasFlag('BOUGHT_MAGIKARP')).toBe(true);
    expect(commands[commands.length - 1]).toEqual({ type: 'displayClose', outerWait: true });
  });

  it('party full, naming the box mon', async () => {
    scriptRandom([0x3a, 0x9c]); const t = trace();
    await stand([mon(), mon(19), mon(19), mon(19), mon(19), mon(19)]);
    talk(['yes', 'yes'], ['a', 'a', 'start']);
    const name = host.namingScreen.result!;
    expect(host.boxes[0][0].nickname).toBe(name);
    expect(t.bindings[t.bindings.length - 1]).toMatchObject({ caughtMonNick: name, stringBuffer: '1' });
  });

  it('box full: BoxIsFullText only, with no charge, event, Pokedex or Random change', async () => {
    const draws = scriptRandom([]); const t = trace();
    await stand([mon(), mon(19), mon(19), mon(19), mon(19), mon(19)]);
    for (let i = 0; i < 20; i++) host.boxes[0].push(depositMon(mon(19, 3 + i)));
    const before = [...host.boxes[0]];
    const commands = talk(['yes']);
    expect(t.log).toEqual(['MagikarpSalesman.IGotADealText', 'MONEY_BOX 3000', 'BoxIsFullText']);
    expect(host.money).toBe(3000); expect(hasFlag('BOUGHT_MAGIKARP')).toBe(false);
    expect(host.boxes[0]).toEqual(before); expect(host.playerParty).toHaveLength(6);
    expect(draws).toEqual([]); expect([getOwnedList(), getSeenList()]).toEqual([[25], [25]]);
    expect(commands[commands.length - 1]).toEqual({ type: 'displayClose', outerWait: true });
  });

  it('save then Continue keeps the Magikarp, the event, the money and the Pokedex', async () => {
    scriptRandom([0x10, 0x20]);
    await stand();
    talk(['yes', 'no']);
    host.writeSave();
    expect(loadGame()?.party).toHaveLength(2);
    const fish = { ...host.playerParty[1] };
    clearFlag('BOUGHT_MAGIKARP'); host.money = 1; restorePokedex([25], [25]); host.playerParty.length = 0;
    await host.loadSavedGame();
    expect(host.playerParty).toHaveLength(2);
    expect(host.playerParty[1]).toMatchObject({ nickname: 'MAGIKARP', level: 5, atkDV: fish.atkDV, defDV: fish.defDV,
      spdDV: fish.spdDV, spcDV: fish.spcDV, exp: 156, otId: getPlayerId() });
    expect(hasFlag('BOUGHT_MAGIKARP')).toBe(true); expect(host.money).toBe(2500);
    expect(getOwnedList()).toContain(MAGIKARP_DEX);
  });

  it('save then Continue keeps a box Magikarp in the current box', async () => {
    scriptRandom([0x10, 0x20]);
    await stand([mon(), mon(19), mon(19), mon(19), mon(19), mon(19)]);
    host.currentPcBox = 2;
    talk(['yes', 'no']);
    host.writeSave();
    host.boxes[2].length = 0; clearFlag('BOUGHT_MAGIKARP');
    await host.loadSavedGame();
    expect(host.boxes[2]).toHaveLength(1);
    expect(host.boxes[2][0]).toMatchObject({ speciesName: 'Magikarp', level: 5 });
    expect(hasFlag('BOUGHT_MAGIKARP')).toBe(true); expect(host.money).toBe(2500);
  });
});

describe('field givePokemon as the shared entry point', () => {
  const partyOf = (n: number): BattlePokemon[] => Array.from({ length: n }, () => mon(19));
  const worldOf = (party: BattlePokemon[], box = 0): GiveWorld => ({ party, boxes: Array.from({ length: 12 }, () => []), currentBox: box });
  /** Run to the end, answering each nickname step with `names` in order. */
  function run(species: number, level: number, w: GiveWorld, names: (string | null)[] = []) {
    const steps: GiveStep[] = [];
    const it = givePokemon(species, level, w);
    let answer: GiveAnswer;
    for (;;) {
      const next = it.next(answer);
      if (next.done) return { steps, result: next.value };
      steps.push(next.value);
      answer = next.value.kind === 'nickname' ? names.shift() ?? null : undefined;
    }
  }
  const draw = () => scriptRandom([0x11, 0x22, 0x33, 0x44]);

  it('returns the carry and the party path for any species (Pikachu lv3 here), naming the mon', () => {
    draw();
    const w = worldOf(partyOf(2));
    const { steps, result } = run(0x54, 3, w, ['PIKA']);
    expect(result).toEqual({ carry: true, addedToParty: true });
    expect(steps.map(s => s.kind === 'text' ? s.program : s.kind)).toEqual(['GotMonText', 'AddedPartyMonDummyText', 'nickname']);
    expect(w.party).toHaveLength(3);
    expect(w.party[2]).toMatchObject({ nickname: 'PIKA', level: 3 });
    expect(w.party[2].species.id).toBe(25);
  });

  it('party full goes to the chosen box; box full returns carry clear and writes nothing', () => {
    const draws = draw();
    const w = worldOf(partyOf(6), 4);
    expect(run(MAGIKARP, 5, w).result).toEqual({ carry: true, addedToParty: false });
    expect(w.boxes[4]).toHaveLength(1); expect(draws).toHaveLength(2);
    for (let i = 0; i < 19; i++) w.boxes[4].push(depositMon(mon(19, 3)));
    const before = structuredClone(w.boxes[4]);
    const { steps, result } = run(MAGIKARP, 5, w);
    expect(result).toEqual({ carry: false, addedToParty: false });
    expect(steps).toEqual([{ kind: 'text', program: 'BoxIsFullText' }]);
    expect(w.boxes[4]).toEqual(before); expect(draws).toHaveLength(2);
  });

  it.each([[0, 5], [POKEDEX_ORDER.indexOf(0) + 1, 5], [255, 5], [-1, 5], [1.5, 5], [MAGIKARP, 0], [MAGIKARP, 101], [MAGIKARP, 2.5]])(
    'fails loudly on species %d level %d', (species, level) => {
      expect(() => givePokemon(species, level, worldOf(partyOf(1))).next()).toThrow(/GivePokemon|species/);
    });
  it('fails loudly on a bad box number or a missing text program', () => {
    expect(() => givePokemon(MAGIKARP, 5, worldOf(partyOf(1), 12)).next()).toThrow('invalid current box');
    expect(() => givePokemon(MAGIKARP, 5, { ...worldOf(partyOf(1)), party: partyOf(7) }).next()).toThrow('party over capacity');
  });
});

describe('addFieldPartyMon naming branch (add_mon.asm:44-53)', () => {
  function stage(location: number): BattleState {
    const state = new BattleState();
    installTrainerSpecies(state);
    state.wCurPartySpecies = MAGIKARP; state.wCurEnemyLevel = 5; state.wMonDataLocation = location;
    state.mem[A.wPartyCount] = 0; state.mem.set([0xff], A.wPartySpecies);
    return state;
  }
  const owner: OverworldRandomOwner = { hRandomAdd: 0, hRandomSub: 0, carry: 0, random: () => 0x42 };
  const nick = (state: BattleState) => decodeBattleText(state.mem, A.wPartyMonNicks);

  it('wMonDataLocation 0 stores the species name when declined and the typed name when entered', () => {
    const declined = stage(0); addFieldPartyMon(declined, owner);
    expect(nick(declined)).toBe('MAGIKARP');
    const named = stage(0); addFieldPartyMon(named, owner, nameBytes('FISH'));
    expect(nick(named)).toBe('FISH');
    // AskName's '@' in wStringBuffer[0] (an empty submission) also keeps the species name.
    const empty = stage(0); addFieldPartyMon(empty, owner, new Uint8Array(11).fill(0x50));
    expect(nick(empty)).toBe('MAGIKARP');
  });
  it('wMonDataLocation $80 (the in-game trade) never asks: the nickname slot is untouched, and a typed name is refused', () => {
    const trade = stage(0x80); addFieldPartyMon(trade, owner);
    expect(trade.mem.subarray(A.wPartyMonNicks, A.wPartyMonNicks + 11)).toEqual(new Uint8Array(11));
    expect(() => addFieldPartyMon(stage(0x80), owner, nameBytes('FISH'))).toThrow('nickname outside wMonDataLocation 0');
  });
});
