import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); }, clear: () => values.clear(),
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage });
  return localStorage;
});
import { Bag } from '../items';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { getPlayerId, getPlayerName } from '../core/player_state';
import { nameBytes, originalTrainerBytes } from '../battle/battle_party_codec';
import { applyEvolution, checkEvolutions } from '../battle/evolution';
import { speciesDisplayName } from '../battle/data';
import { setPlayerName } from '../core/player_state';
import type { BattlePokemon } from '../battle/types';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { nameRaterText } from './name_rater';
import { getTextProgramData } from '../text/program_data';
import type { TextBox } from '../text';
import { getActiveScript } from '../script/script_controller';

const WANT = 'NameRatersHouseNameRaterText.WantMeToRateText';
const WHICH = 'NameRatersHouseNameRaterText.WhichPokemonText';
const GIVE = 'NameRatersHouseNameRaterText.GiveItANiceNameText';
const WHAT = 'NameRatersHouseNameRaterText.WhatShouldWeNameItText';
const RENAMED = 'NameRatersHouseNameRaterText.PokemonHasBeenRenamedText';
const COME = 'NameRatersHouseNameRaterText.ComeAnyTimeYouLikeText';
const IMPECCABLE = 'NameRatersHouseNameRaterText.ATrulyImpeccableNameText';

function context(party: BattlePokemon[], flags: readonly string[] = []): TextHandlerContext {
  return { hasFlag: flag => flags.includes(flag), bag: new Bag(), ownedCount: 1, facing: 'left', step: { x: 0, y: 0 }, party };
}
function find(commands: ScriptCommand[], type: ScriptCommand['type']): ScriptCommand {
  const result = commands.find(command => command.type === type);
  if (!result) throw new Error(`missing ${type} command`);
  return result;
}
function selectedBranch(party: BattlePokemon[], slot: number | null): ScriptCommand[] {
  const commands = nameRaterText(context(party));
  const want = find(commands, 'yesNoChoice');
  if (want.type !== 'yesNoChoice') throw new Error('expected opening choice');
  const partyChoice = find(want.yes, 'fieldPartyChoice');
  if (partyChoice.type !== 'fieldPartyChoice') throw new Error('expected party choice');
  return partyChoice.then(slot);
}
function currentCommand(): ScriptCommand | undefined {
  const active = getActiveScript();
  return active?.commands[active.index];
}
function recordPrints(): { printed: string[]; bindings: Record<string, unknown>[]; restore(): void } {
  const printed: string[] = [], bindings: Record<string, unknown>[] = [];
  const textBox = (host as typeof host & { textBox: TextBox }).textBox;
  const print = textBox.print.bind(textBox);
  const spy = vi.spyOn(textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) {
      printed.push(source.program);
      if (options?.bindings) bindings.push(options.bindings as Record<string, unknown>);
    }
    return print(source, options);
  });
  return { printed, bindings, restore: () => spy.mockRestore() };
}
function trackedTick(pressed: Parameters<typeof tick>[0] = []): number {
  tick(pressed);
  return host.state === 'trade' ? 1 : 0;
}
function driveUntil(predicate: () => boolean, press: () => Parameters<typeof tick>[0] = () => frameNow() % 8 < 4 ? ['a'] : [], limit = 20000): void {
  for (let i = 0; i < limit && !predicate(); i++) tick(press());
  if (!predicate()) throw new Error(`Name Rater drive bound: ${host.state}, ${currentCommand()?.type}`);
}
function countTradeReturn(firstPress: Parameters<typeof tick>[0]): number {
  let frames = trackedTick(firstPress);
  for (let i = 0; i < 1000 && host.state === 'trade'; i++) frames += trackedTick();
  if (host.state === 'trade') throw new Error('Name Rater screen return did not finish');
  return frames;
}

beforeAll(async () => { await loadMainBattleRig(); });
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });
afterEach(() => vi.restoreAllMocks());

describe('Name Rater handler (scripts/NameRatersHouse.asm)', () => {
  it('keeps every menu exit and the party return in the handler command tree', () => {
    const mon1 = mon(25); mon1.nickname = 'SPARK';
    const commands = nameRaterText(context([mon1]));
    expect(commands.map(command => command.type)).toEqual(['displayOpen', 'saveFieldScreen', 'printText', 'yesNoChoice', 'displayClose']);
    expect((commands[2] as Extract<ScriptCommand, { type: 'printText' }>).program).toBe(WANT);
    const want = find(commands, 'yesNoChoice');
    if (want.type !== 'yesNoChoice') throw new Error('expected opening choice');
    expect(want.no).toEqual([{ type: 'printText', program: COME }]);
    expect(want.yes[0]).toEqual({ type: 'printText', program: WHICH });
    expect(want.yes.find(command => command.type === 'fieldPartyChoice')).toMatchObject({ returnScreen: 'field' });
    expect(selectedBranch([mon1], null)).toEqual([{ type: 'printText', program: COME }]);
  });

  it('requires both the player OT name and ID, comparing all 11 encoded name bytes', () => {
    const sameNameWrongId = mon(25); sameNameWrongId.otName = getPlayerName(); sameNameWrongId.otId = getPlayerId() ^ 1;
    expect(selectedBranch([sameNameWrongId], 0)[0]).toEqual({ type: 'printText', program: IMPECCABLE,
      bindings: { nameBuffer: sameNameWrongId.nickname } });

    const trailingByteMismatch = mon(25); trailingByteMismatch.otName = getPlayerName(); trailingByteMismatch.otId = getPlayerId();
    trailingByteMismatch.otNameBytes = nameBytes(getPlayerName());
    trailingByteMismatch.otNameBytes[10] = 0x81;
    expect(selectedBranch([trailingByteMismatch], 0)[0]).toEqual({ type: 'printText', program: IMPECCABLE,
      bindings: { nameBuffer: trailingByteMismatch.nickname } });

    const nameMismatch = mon(25); nameMismatch.otName = 'OTHER'; nameMismatch.otId = getPlayerId();
    expect(selectedBranch([nameMismatch], 0)[0]).toMatchObject({ type: 'printText', program: IMPECCABLE });
  });

  it('does not accept the traded TRAINER control byte, even for a player named TRAINER', () => {
    const previous = getPlayerName();
    setPlayerName('TRAINER');
    try {
      const traded = mon(25);
      const bytes = new Uint8Array(11).fill(0x50);
      bytes[0] = 0x5d; // dname "<TRAINER>" in the trade script.
      traded.otName = 'TRAINER';
      traded.otId = getPlayerId();
      traded.otNameBytes = bytes;
      expect(originalTrainerBytes(traded)).toEqual(bytes);
      expect(selectedBranch([traded], 0)[0]).toMatchObject({ type: 'printText', program: IMPECCABLE });
    } finally {
      setPlayerName(previous);
    }
  });

  it('uses the status-screen fallback for an empty OT name and applies a new name only to the chosen slot', () => {
    const untouched = mon(25); untouched.otName = ''; untouched.otId = getPlayerId();
    const chosen = mon(4); chosen.otName = getPlayerName(); chosen.otId = getPlayerId(); chosen.nickname = 'CHAR';
    expect(selectedBranch([untouched], 0)[0]).toMatchObject({ type: 'printText', program: GIVE });
    const commands = selectedBranch([untouched, chosen], 1);
    expect(commands[0]).toMatchObject({ type: 'printText', program: GIVE, bindings: { nameBuffer: 'CHAR' } });
    const give = find(commands, 'yesNoChoice');
    if (give.type !== 'yesNoChoice') throw new Error('expected nickname choice');
    expect(give.no).toEqual([{ type: 'printText', program: COME }]);
    expect(give.yes[0]).toEqual({ type: 'printText', program: WHAT });
    const naming = find(give.yes, 'nameRaterNamingScreen');
    if (naming.type !== 'nameRaterNamingScreen') throw new Error('expected Name Rater screen');
    expect(naming).toMatchObject({ speciesName: 'CHARMANDER', dex: 4 });
    naming.finish('Aabcdefghi');
    expect(untouched.nickname).toBe('PIKACHU');
    expect(chosen.nickname).toBe('Aabcdefghi');
    const expanded = find(give.yes, 'expand');
    if (expanded.type !== 'expand') throw new Error('expected post-screen text');
    expect(expanded.build()).toEqual([{ type: 'printText', program: RENAMED, bindings: { buffer: 'Aabcdefghi' } }]);
  });

  it('keeps the old nickname after START/ED submits an empty name and displays the Come Any Time line', () => {
    const chosen = mon(25); chosen.otName = getPlayerName(); chosen.otId = getPlayerId(); chosen.nickname = 'SPARK';
    const commands = selectedBranch([chosen], 0);
    const give = find(commands, 'yesNoChoice');
    if (give.type !== 'yesNoChoice') throw new Error('expected nickname choice');
    const naming = find(give.yes, 'nameRaterNamingScreen');
    if (naming.type !== 'nameRaterNamingScreen') throw new Error('expected Name Rater screen');
    naming.finish('');
    expect(chosen.nickname).toBe('SPARK');
    const expanded = find(give.yes, 'expand');
    if (expanded.type !== 'expand') throw new Error('expected post-screen text');
    expect(expanded.build()).toEqual([{ type: 'printText', program: COME }]);
  });

  it('allows the species name and keeps the cartridge evolution auto-rename', () => {
    const charmander = mon(4); charmander.otName = getPlayerName(); charmander.otId = getPlayerId();
    const commands = selectedBranch([charmander], 0);
    const give = find(commands, 'yesNoChoice');
    if (give.type !== 'yesNoChoice') throw new Error('expected nickname choice');
    const naming = find(give.yes, 'nameRaterNamingScreen');
    if (naming.type !== 'nameRaterNamingScreen') throw new Error('expected Name Rater screen');
    naming.finish('CHARMANDER');
    expect(charmander.nickname).toBe('CHARMANDER');
    const target = checkEvolutions([charmander])[0]!.targetSpecies;
    applyEvolution(charmander, target);
    expect(charmander.nickname).toBe(speciesDisplayName(target));
  });

  it('reads the renamed text from wBuffer, not wNameBuffer', () => {
    const renamed = getTextProgramData().programs._NameRatersHouseNameRaterPokemonHasBeenRenamedText;
    expect(renamed).toContainEqual({ op: 'ram', binding: 'buffer' });
    expect(renamed).not.toContainEqual({ op: 'ram', binding: 'nameBuffer' });
  });

  it('restores the field screen after B cancels the party picker', async () => {
    const first = mon(25); first.nickname = 'SPARK'; first.otName = getPlayerName(); first.otId = getPlayerId();
    await world('NameRatersHouse', 3, 6, [first]);
    const trace = recordPrints();
    try {
      host.startScript(nameRaterText(context(host.playerParty)));
      driveUntil(() => trace.printed.includes(WANT));
      driveUntil(() => currentCommand()?.type === 'yesNoChoice');
      tick(['a']); tick();
      driveUntil(() => currentCommand()?.type === 'fieldPartyChoice');
      for (let i = 0; i < 60; i++) tick();
      expect(countTradeReturn(['b'])).toBe(32);
      driveUntil(() => trace.printed.includes(COME));
      expect(trace.printed).toContain(WHICH);
      expect(trace.printed).toContain(COME);
      driveUntil(() => host.state === 'overworld');
      expect(host.state).toBe('overworld');
    } finally { trace.restore(); }
  });

  it('renames party slot 2 through both short screen returns and preserves the 10-letter limit', async () => {
    const first = mon(25); first.nickname = 'SPARK'; first.otName = getPlayerName(); first.otId = getPlayerId();
    const chosen = mon(4); chosen.nickname = 'CHAR'; chosen.otName = getPlayerName(); chosen.otId = getPlayerId();
    await world('NameRatersHouse', 3, 6, [first, chosen]);
    const trace = recordPrints();
    try {
      host.startScript(nameRaterText(context(host.playerParty)));
      driveUntil(() => trace.printed.includes(WANT));
      driveUntil(() => currentCommand()?.type === 'yesNoChoice');
      tick(['a']); tick(); // YES: proceed to the party menu.
      driveUntil(() => currentCommand()?.type === 'fieldPartyChoice');
      for (let i = 0; i < 60; i++) tick(); // Open field-choice party sprites, prompt and palette.
      tick(['down']); for (let i = 0; i < 4; i++) tick(); // select party slot 2 and let its input delay pass
      const partyReturnFrames = countTradeReturn(['a']);
      expect(partyReturnFrames).toBeGreaterThan(0);
      driveUntil(() => trace.printed.includes(GIVE));
      driveUntil(() => currentCommand()?.type === 'yesNoChoice');
      tick(['a']); tick(); // YES: enter NAME_MON_SCREEN.
      driveUntil(() => host.state === 'naming_screen');

      const type = (key: 'a' | 'right') => { tick([key]); tick(); };
      tick(); // release the YES press before entering the first letter
      type('a'); // A; the screen then switches to lowercase.
      type('a'); // a
      for (let i = 0; i < 8; i++) { type('right'); type('a'); } // b through i; ten letters total.
      const namingReturnFrames = countTradeReturn(['start']);
      expect(namingReturnFrames).toBe(partyReturnFrames);
      expect(partyReturnFrames).toBe(32);
      expect(host.playerParty[0]?.nickname).toBe('SPARK');
      expect(host.playerParty[1]?.nickname).toBe('Aabcdefghi');
      expect(trace.printed).toContain(RENAMED);
      expect(trace.bindings).toContainEqual({ buffer: 'Aabcdefghi' });
      expect(trace.printed).toContain(WHAT);
      driveUntil(() => host.state === 'overworld');
      host.writeSave();
      await host.loadSavedGame();
      expect(host.playerParty[0]?.nickname).toBe('SPARK');
      expect(host.playerParty[1]?.nickname).toBe('Aabcdefghi');
    } finally { trace.restore(); }
  });
});
