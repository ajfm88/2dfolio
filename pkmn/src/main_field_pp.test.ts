import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadMainBattleRig, host, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import * as audio from './audio';
import { worldPartyRecord } from './battle/battle_bridge';
import { getMove } from './battle/data';
import { setBattleAndStartSavedMenuItem } from './list_state';
import { restoreFlags } from './events';
import type { BattlePokemon } from './battle/types';

type MedicineView = {
  phase: string;
  moveTiles: { at(x: number, y: number): string | null };
  moveState: { wCurrentMenuItem: number } | null;
};
const medicine = (): MedicineView | null => Reflect.get(host.bagMenu, 'medicine') as MedicineView | null;
const visibleText = (): string => host.textBox.active
  ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ')
  : '';

function startBagUse(pokemon: BattlePokemon, items: { id: string; count: number }[]): void {
  host.playerParty.push(pokemon);
  host.bag.items = items.map(item => ({ ...item }));
  setBattleAndStartSavedMenuItem(2);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tick(['a']);
  for (let frame = 0; frame < 16; frame++) tick();
  tick(['a']);
  for (let frame = 0; frame < 3; frame++) tick();
  tick(['a']);
  for (let frame = 0; frame < 24; frame++) tick();
  expect(host.bagMenu.medicineOpen, `state=${host.state}; bag=${JSON.stringify(host.bag.items)}; text=${visibleText()}`).toBe(true);
}

let promptText = '';
let promptPixels: number[] | null = null;
/** Screen rows 12-17 (y 96-143): the text box, whose top border row 12 the move box's bottom border shares. */
function textRows(): number[] {
  return Array.from(output.pixels.subarray(96 * output.width * 4, 144 * output.width * 4));
}
const darkAt = (rows: number[], x: number, y: number): boolean => rows[((y - 96) * output.width + x) * 4]! < 64;
function tilePixels(rows: number[], column: number, row: number): boolean[] {
  const out: boolean[] = [];
  for (let y = row * 8; y < row * 8 + 8; y++) for (let x = column * 8; x < column * 8 + 8; x++) out.push(darkAt(rows, x, y));
  return out;
}
/** The prompt types out during pp-prompt; its `done` hands over to the move menu, so read it before that. */
function choosePartyMon(): void {
  tick(['a']);
  expect(medicine()?.phase).toBe('pp-prompt');
  promptPixels = null;
  for (let frame = 0; frame < 200 && medicine()?.phase === 'pp-prompt'; frame++) {
    if (host.textBox.active) promptText = visibleText();
    if (host.textBox.active) { host.drawUiLayer(); promptPixels = textRows(); } // the last active frame holds the whole sentence
    tick();
  }
}

function waitForPhase(phase: string, limit = 300): void {
  for (let frame = 0; frame < limit && medicine()?.phase !== phase; frame++) tick();
  expect(medicine()?.phase).toBe(phase);
}

function openMoveMenu(): void {
  waitForPhase('pp-move');
  for (let frame = 0; frame < 5; frame++) tick();
}

function chooseMove(button: 'a' | 'b'): void {
  for (let frame = 0; frame < 4; frame++) tick();
  tick([button]);
}

function waitForVisible(text: string, limit = 1000): void {
  for (let frame = 0; frame < limit && !visibleText().toLowerCase().includes(text.toLowerCase()); frame++) tick();
  expect(visibleText().toLowerCase()).toContain(text.toLowerCase());
}

function waitForItemUseToReturn(limit = 1000): void {
  for (let frame = 0; frame < limit && host.bagMenu.medicineOpen; frame++) {
    tick(host.textBox.isWaitingForInput && frame % 4 === 0 ? ['a'] : []);
  }
  expect(host.bagMenu.medicineOpen).toBe(false);
}

function darkPixels(x: number, y: number, width: number, height: number): number {
  let count = 0;
  for (let row = y; row < y + height; row++) for (let col = x; col < x + width; col++) {
    const at = (row * output.width + col) * 4;
    if (output.pixels[at]! < 64 && output.pixels[at + 1]! < 64 && output.pixels[at + 2]! < 64) count++;
  }
  return count;
}

function pokemonWithMoves(...moves: [string, number, number][]): BattlePokemon {
  const pokemon = mon();
  pokemon.moves = moves.map(([id, pp, ups]) => {
    const base = getMove(id)!.pp;
    return { id, pp, maxPp: base + Math.min(7, Math.floor(base / 5)) * ups };
  });
  return pokemon;
}

beforeAll(() => loadMainBattleRig(false));
beforeEach(async () => {
  resetMainBattleRig();
  promptText = '';
  await host.startNewGame();
  // The start menu's POKéDEX row (and so ITEM's position) needs the Pokédex; without it the saved index lands on the trainer card.
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
  await world('PalletTown', 5, 5, []);
});
afterEach(() => vi.restoreAllMocks());

describe('E2 checkpoint-04 field PP UP through main', () => {
  it('renders the raise prompt and move menu, adds one Tackle bonus, removes one item, and saves through Continue', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
    });
    const pokemon = pokemonWithMoves(['TACKLE', 35, 0]);
    const prints = vi.spyOn(host.textBox, 'printStandalone');
    const sound = vi.spyOn(audio, 'playSFX');
    startBagUse(pokemon, [{ id: 'PP_UP', count: 2 }]);
    choosePartyMon();
    expect(promptText).toContain('Raise PP of which technique?');
    host.drawUiLayer(); // the prompt's box stays on screen under the move menu
    expect(darkPixels(0, 96, 160, 48)).toBeGreaterThan(0);

    openMoveMenu();
    host.drawUiLayer();
    expect(medicine()?.moveTiles.at(4, 7)).not.toBeNull();
    expect(darkPixels(32, 56, 128, 48)).toBeGreaterThan(0);
    chooseMove('a');
    expect(pokemon.moves[0]).toMatchObject({ pp: 42, maxPp: 42 });
    expect(worldPartyRecord(pokemon).pp[0]).toBe(0x6a);
    expect(host.bag.items).toEqual([{ id: 'PP_UP', count: 1 }]);
    expect(sound).toHaveBeenCalledWith('heal_ailment');
    expect(prints.mock.calls.map(([request]) => 'program' in request ? request.program : '')).toEqual([
      'PartyMenuItemUseText', 'RaisePPWhichTechniqueText', 'PPIncreasedText',
    ]);
    expect(prints.mock.calls[2]?.[1]).toMatchObject({ bindings: { stringBuffer: 'TACKLE' } });
    waitForVisible("TACKLE's PP increased.");
    waitForItemUseToReturn();

    host.writeSave();
    host.reset();
    await host.loadSavedGame();
    await host.finishFade();
    expect(host.playerParty[0]?.moves[0]).toMatchObject({ id: 'TACKLE', pp: 42, maxPp: 42 });
    expect(host.bag.getCount('PP_UP')).toBe(1);
  });

  it.each([
    { move: 'BIDE', current: 8, max: 10, after: 10, afterMax: 12 },
    { move: 'GROWL', current: 11, max: 40, after: 18, afterMax: 47 },
  ])('adds the correct bonus for $move without refilling its current PP', ({ move, current, max, after, afterMax }) => {
    const pokemon = pokemonWithMoves([move, current, 0]);
    expect(pokemon.moves[0]?.maxPp).toBe(max);
    startBagUse(pokemon, [{ id: 'PP_UP', count: 1 }]);
    choosePartyMon(); openMoveMenu(); chooseMove('a');
    expect(pokemon.moves[0]).toMatchObject({ pp: after, maxPp: afterMax });
    expect(host.bag.getCount('PP_UP')).toBe(0);
  });

  it('changes only the selected move and adds one bonus even when it already has two PP Ups', () => {
    const pokemon = pokemonWithMoves(['TACKLE', 20, 2], ['GROWL', 19, 0]);
    startBagUse(pokemon, [{ id: 'PP_UP', count: 1 }]);
    choosePartyMon(); openMoveMenu(); chooseMove('a');
    expect(pokemon.moves.map(move => [move.pp, move.maxPp])).toEqual([[27, 56], [19, 40]]);
    expect(worldPartyRecord(pokemon).pp.slice(0, 2)).toEqual([0xdb, 19]);
    expect(host.bag.getCount('PP_UP')).toBe(0);
  });

  it('reports three PP Ups, reopens the same mon move menu, then lets another move take one', () => {
    const pokemon = pokemonWithMoves(['TACKLE', 56, 3], ['GROWL', 20, 0]);
    const prints = vi.spyOn(host.textBox, 'printStandalone');
    startBagUse(pokemon, [{ id: 'PP_UP', count: 1 }]);
    choosePartyMon(); openMoveMenu(); chooseMove('a');
    waitForVisible("TACKLE's PP is maxed out.");
    expect(medicine()?.phase).toBe('pp-maxed');
    for (let frame = 0; frame < 3; frame++) tick();
    tick(['a']);
    openMoveMenu();
    expect(medicine()?.phase).toBe('pp-move');
    expect(prints.mock.calls.map(([request]) => 'program' in request ? request.program : '')).toEqual([
      'PartyMenuItemUseText', 'RaisePPWhichTechniqueText', 'PPMaxedOutText', 'RaisePPWhichTechniqueText',
    ]);
    tick(['down']);
    expect(medicine()?.moveState?.wCurrentMenuItem).toBe(2);
    chooseMove('a');
    expect(pokemon.moves.map(move => [move.pp, move.maxPp])).toEqual([[56, 56], [27, 47]]);
    expect(host.bag.getCount('PP_UP')).toBe(0);
    waitForVisible("GROWL's PP increased.");
  });

  it.each([
    ['PP_UP', 'Raise PP of which technique?'],
    ['ETHER', 'Restore PP of which technique?'],
  ])('keeps the %s prompt drawn under the move menu, letter for letter (.relearnmenu draws only its own box)', (item, words) => {
    startBagUse(pokemonWithMoves(['TACKLE', 30, 0], ['GROWL', 40, 0]), [{ id: item, count: 1 }]);
    choosePartyMon();
    expect(promptPixels).not.toBeNull();
    expect(promptText).toContain(words);
    // The words, not just the frame: the box interior (x 8-151, y 112-135) carries the prompt's dark glyph pixels.
    expect(darkPixels(8, 112, 144, 24)).toBeGreaterThan(100);
    const prompt = promptPixels!;
    openMoveMenu();
    host.drawUiLayer();
    expect(medicine()?.phase).toBe('pp-move');
    expect(medicine()?.moveTiles.at(4, 7)).not.toBeNull();
    const menu = textRows();
    // Every dark pixel of the typed prompt is still dark under the move menu (rows 13-17; the last glyphs
    // reach the screen a frame after the box goes inactive, so the menu frame may only add to it).
    for (let y = 104; y < 144; y++) for (let x = 0; x < 160; x++) if (darkAt(prompt, x, y)) expect(darkAt(menu, x, y)).toBe(true);
    // Row 12: the move box's bottom-right corner (┘) is drawn over the text box's top-right corner (┐).
    expect(medicine()?.moveTiles.at(19, 12)).not.toBeNull();
    expect(tilePixels(menu, 19, 12)).not.toEqual(tilePixels(prompt, 19, 12));
    expect(tilePixels(menu, 2, 12)).toEqual(tilePixels(prompt, 2, 12)); // left of the move box: the text box's border
  });

  it('B from the move menu returns to the party menu; B there keeps the PP Up', () => {
    const pokemon = pokemonWithMoves(['TACKLE', 20, 0]);
    const prints = vi.spyOn(host.textBox, 'printStandalone');
    startBagUse(pokemon, [{ id: 'PP_UP', count: 1 }]);
    choosePartyMon(); openMoveMenu(); chooseMove('b');
    expect(host.bagMenu.medicineOpen).toBe(true);
    expect(medicine()?.phase).toBe('opening');
    for (let frame = 0; frame < 30; frame++) tick();
    expect(prints.mock.calls.map(([request]) => 'program' in request ? request.program : '')).toEqual([
      'PartyMenuItemUseText', 'RaisePPWhichTechniqueText', 'PartyMenuItemUseText',
    ]);
    expect(medicine()?.phase).toBe('choose');
    expect(host.bagMenu.medicineShowsParty).toBe(true);
    tick(['b']);
    waitForItemUseToReturn();
    expect(host.bag.getCount('PP_UP')).toBe(1);
    expect(pokemon.moves[0]).toMatchObject({ pp: 20, maxPp: 35 });
  });

  it('keeps the cartridge Max Ether packed-PP bug reachable after a field PP Up', () => {
    const pokemon = pokemonWithMoves(['TACKLE', 35, 0]);
    startBagUse(pokemon, [{ id: 'PP_UP', count: 1 }, { id: 'MAX_ETHER', count: 1 }]);
    choosePartyMon(); openMoveMenu(); chooseMove('a');
    waitForItemUseToReturn();
    expect(pokemon.moves[0]).toMatchObject({ pp: 42, maxPp: 42 });
    expect(host.bag.items).toEqual([{ id: 'MAX_ETHER', count: 1 }]);

    for (let frame = 0; frame < 70; frame++) tick();
    tick(['a']);
    for (let frame = 0; frame < 4; frame++) tick();
    tick(['a']);
    for (let frame = 0; frame < 24; frame++) tick();
    tick(['a']);
    choosePartyMon(); openMoveMenu(); chooseMove('a');
    expect(pokemon.moves[0]).toMatchObject({ pp: 42, maxPp: 42 });
    expect(host.bag.getCount('MAX_ETHER')).toBe(0);
  });
});
