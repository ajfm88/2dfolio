import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { host, loadMainBattleRig, resetMainBattleRig, frameNow, mon, tick, until, world } from '../test/main_battle_rig';
import { legacySave } from '../test/save_fixture';
import * as audio from '../audio';
import { clearFlag, getMapScript, getStatusFlags1, isStatusFlag1Set, restoreStatusFlags1, setFlag, setMapScript, setStatusFlag1 } from '../events';
import { joyIgnore } from '../input/joy_ignore';
import { getActiveScript } from '../script/script_controller';
import { getMapPalette } from '../renderer/palettes';
import { loadGame, saveGame, type SaveDataV2 } from '../save';
import { Bag } from '../items';
import { inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from '../in_game_trades';
import { TextBox } from '../text/textbox';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK } from '../story/saffron_gate';
import { getTextHandler } from '../story/text_handlers';

// C1 checkpoint-01: Route 5, the Route 5 Gate (the Saffron guard) and the Underground Path. Command-level tests are in
// story/route5_gate.test.ts; this file covers the extracted data, the live overworld, the saved byte and the doors.
const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulse = () => (frameNow() % 8 < 4 ? ['a' as const] : []);
const main = host as typeof host & { writeSave(): void; startNewGame(): Promise<void>; loadSavedGame(): Promise<void> };

beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); restoreStatusFlags1(0); setMapScript('Route5Gate', 0); });
afterEach(() => { host.reset(); restoreStatusFlags1(0); vi.restoreAllMocks(); });

/** Hold UP until the player stands on the given step row (the gate trigger fires on arrival). */
function walkUpTo(row: number, limit = 40): void {
  host.player.direction = 'up';
  for (let i = 0; i < limit && host.player.mapStepY !== row; i++) tick(['up']);
  expect(host.player.mapStepY).toBe(row);
}

describe('extracted data and wiring', () => {
  it('connects Route 5 north to Cerulean, with the mirror offset on Cerulean south', () => {
    expect(map('Route5').connections).toEqual([
      { direction: 'north', mapName: 'CeruleanCity', offset: -5 },
      { direction: 'south', mapName: 'SaffronCity', offset: -5 },
    ]);
    expect(map('CeruleanCity').connections).toContainEqual({ direction: 'south', mapName: 'Route5', offset: 5 });
    expect(map('Route5Gate').connections).toEqual([]);
    expect(map('UndergroundPathRoute5').connections).toEqual([]);
  });

  it('keeps the headers: sizes in blocks, tilesets, border block 10, every warp, and the two NPCs', () => {
    expect([map('Route5').width, map('Route5').height, map('Route5').tileset]).toEqual([10, 18, 'OVERWORLD']);
    expect([map('Route5Gate').width, map('Route5Gate').height, map('Route5Gate').tileset]).toEqual([4, 3, 'GATE']);
    expect([map('UndergroundPathRoute5').width, map('UndergroundPathRoute5').height, map('UndergroundPathRoute5').tileset])
      .toEqual([4, 4, 'GATE']);
    for (const name of ['Route5', 'Route5Gate', 'UndergroundPathRoute5']) expect(map(name).borderBlock, name).toBe(10);
    const warps = (name: string) => map(name).warps.map(w => [w.x, w.y, w.destMap, w.destWarpId]);
    expect(warps('Route5')).toEqual([[10, 29, 'Route5Gate', 2], [9, 29, 'Route5Gate', 2], [10, 33, 'Route5Gate', 0],
      [17, 27, 'UndergroundPathRoute5', 0], [10, 21, 'Daycare', 0]]);
    expect(warps('Route5Gate')).toEqual([[3, 5, 'Route5', 2], [4, 5, 'Route5', 2], [3, 0, 'Route5', 1], [4, 0, 'Route5', 0]]);
    // C1 checkpoint-02: the tunnel (UndergroundPathNorthSouth, 0x77) is extracted, so this door names it.
    expect(warps('UndergroundPathRoute5')).toEqual([[3, 7, 'Route5', 3], [4, 7, 'Route5', 3], [4, 4, 'UndergroundPathNorthSouth', 0]]);
    expect(map('Route5Gate').npcs).toEqual([expect.objectContaining({ id: 'guard', x: 1, y: 3, sprite: 'guard', textId: 1 })]);
    expect(map('UndergroundPathRoute5').npcs)
      .toEqual([expect.objectContaining({ id: 'little_girl', x: 2, y: 3, sprite: 'little_girl', textId: 1 })]);
  });

  it('extracts the Daycare door and places the guard, the little girl and the sign', () => {
    expect(map('Route5').warps.filter(w => w.destMap.startsWith('UnknownMap_')).map(w => w.destMap)).toEqual([]);
    // C1 checkpoint-02: no unextracted door is left in the Underground Path (the tunnel is extracted).
    expect(map('UndergroundPathRoute5').warps.filter(w => w.destMap.startsWith('UnknownMap_')).map(w => w.destMap)).toEqual([]);
    expect(map('Route5Gate').npcs).toEqual([expect.objectContaining({ id: 'guard', textId: 1 })]);
    expect(map('UndergroundPathRoute5').npcs).toEqual([expect.objectContaining({ id: 'little_girl', textId: 1 })]);
    expect(map('Route5').signs).toEqual([expect.objectContaining({ textId: 1, x: 17, y: 29 })]);
  });

  it('uses the route palette and the music table for the four maps', async () => {
    for (const name of ['Route5', 'Daycare', 'Route5Gate', 'UndergroundPathRoute5']) expect(getMapPalette(name)).toBe('ROUTE');
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    for (const [name, track] of [['Route5', 'routes3'], ['Daycare', 'cities1'], ['Route5Gate', 'cities1'], ['UndergroundPathRoute5', 'cities1']] as const) {
      await world(name, 1, 1, []); tick();
      expect(music.mock.calls.map(c => c[0])).toContain(track);
      resetMainBattleRig();
    }
  });

  it('adds the three debug warps', () => {
    const debug = readFileSync('src/debug.ts', 'utf8');
    expect(debug).toContain("map: 'Route5', warpId: 0, stepPos: { x: 10, y: 2 }");
    expect(debug).toContain("map: 'Route5Gate', warpId: 0");
    expect(debug).toContain("map: 'UndergroundPathRoute5', warpId: 0");
  });

  it('gives the three maps no Pikachu rows', () => {
    for (const file of ['pikachu_following.ts', 'pikachu_happiness.ts', 'pikachu_movement_data.ts', 'pikachu_spawn.ts']) {
      expect(readFileSync(`src/pikachu/${file}`, 'utf8'), file).not.toMatch(/Route5|UndergroundPath/);
    }
  });

  it('registers the little girl RICKY trade on text 1 only', () => {
    expect(getTextHandler('UndergroundPathRoute5', 1)).toBeDefined();
    expect(getTextHandler('UndergroundPathRoute5', 2)).toBeUndefined();
  });
});

describe('live overworld', () => {
  it('loads Cerulean and Saffron as Route 5 connections', async () => {
    await world('Route5', 10, 12, []);
    const loaded = (host.gameMap as unknown as { connectedMaps: { mapData: { name: string } }[] }).connectedMaps;
    expect(loaded.map(c => c.mapData.name)).toEqual(['CeruleanCity', 'SaffronCity']);
  });

  it('the gate trigger with no drink: the thirsty line, one UP push, then rest', async () => {
    await world('Route5Gate', 3, 4, []);
    walkUpTo(3);
    until(() => host.state === 'overworld' && !getActiveScript() && getMapScript('Route5Gate') === 0 && host.player.mapStepY === 2,
      pulse, 9000);
    expect(host.player.mapStepX).toBe(3);
    expect(joyIgnore()).toBe('none');
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
  });

  it('the gate trigger with a drink: the first GuardDrinksList entry leaves the bag, the bit is set, and no push', async () => {
    host.bag.items = [{ id: 'SODA_POP', count: 1 }, { id: 'FRESH_WATER', count: 1 }];
    await world('Route5Gate', 3, 4, []);
    walkUpTo(3);
    until(() => host.state === 'overworld' && !getActiveScript() && isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK), pulse, 9000);
    expect(host.bag.getCount('FRESH_WATER')).toBe(0);
    expect(host.bag.getCount('SODA_POP')).toBe(1);
    expect(host.player.mapStepY).toBe(3);
  });

  it('after the drink the gate stays open: standing on the trigger again takes nothing and pushes nothing', async () => {
    host.bag.items = [{ id: 'LEMONADE', count: 2 }];
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    await world('Route5Gate', 3, 4, []);
    walkUpTo(3);
    for (let i = 0; i < 30; i++) tick();
    expect(getActiveScript()).toBeFalsy();
    expect(host.player.mapStepY).toBe(3);
    expect(host.bag.getCount('LEMONADE')).toBe(2);
  });

  it('walks the Cerulean south connection onto Route 5 and back with Pikachu following', async () => {
    setFlag('BEAT_CERULEAN_RIVAL');
    // Cerulean step 20 is the middle of the overlap: Route 5 step 10 (offset 5 blocks = 10 steps) is its middle too.
    await world('CeruleanCity', 20, 35);
    expect(host.gameMap.isWalkable(40, 72)).toBe(true);
    host.player.direction = 'down';
    for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'CeruleanCity'; i++) { tick(['down']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route5');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([10, 0]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'up';
    for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'Route5'; i++) { tick(['up']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('CeruleanCity');
    expect(host.player.mapStepX).toBe(20);
    expect(host.pikachuFollower.visible).toBe(true);
    clearFlag('BEAT_CERULEAN_RIVAL');
  });

  it('the little girl opens the RICKY trade offer through the overworld dispatch', async () => {
    await loadInGameTrades();
    restoreCompletedTradeFlags(0);
    await world('UndergroundPathRoute5', 1, 1, [mon(35, 19)]);
    const printed = vi.spyOn(TextBox.prototype, 'print');
    const girl = host.overworldDeps().npcs.find(npc => npc.data.id === 'little_girl')!;
    host.player.setTilePosition(girl.tileX, girl.tileY + 2);
    host.player.direction = 'up';
    for (let i = 0; i < 4; i++) tick();
    // The A press is sampled per overworld pass, so hold it for four frames out of eight (the trade test's interact()).
    const offered = () => printed.mock.calls.some(([request]) => 'program' in request && /^WannaTrade\d+Text$/.test(request.program));
    until(offered, () => frameNow() % 8 < 4 ? ['a'] : []);
    expect(host.state).toBe('script');
    // Trade 9 prints its own give and receive names as bindings on the WannaTrade text (tradeDialogue, print options).
    const offer = inGameTradeOffer(9);
    const wanna = printed.mock.calls.find(([request]) => 'program' in request && /^WannaTrade\d+Text$/.test(request.program));
    expect(wanna?.[1]?.bindings).toEqual({ inGameTradeGiveMonName: offer.giveMonName, inGameTradeReceiveMonName: offer.receiveMonName });
    restoreCompletedTradeFlags(0);
  });

  it('the unextracted doors fail safely and leave the source map in place', async () => {
    await world('Route5', 10, 12, []);
    await host.handleWarpLoad('UnknownMap_72', 0);
    expect(host.gameMap.mapData?.name).toBe('Route5');
    expect(host.state).toBe('overworld');
  });

  it('keeps the global edge stop on every side with no extracted connection (note 231 section 4)', async () => {
    await world('Route5', 10, 12, []);
    const route5 = host.gameMap;
    expect(route5.isWalkable(-2, 24)).toBe(false); // west: no ROM connection, walkable border tiles
    expect(route5.isWalkable(40, 24)).toBe(false); // east: same
    expect(route5.isWalkable(20, 72)).toBe(true); // south: Saffron's Route 5 opening at map step (10,36)
    await world('Route5Gate', 1, 1, []);
    const gate = host.gameMap;
    for (let x = 0; x < 8; x++) { expect(gate.isWalkable(2 * x, -2)).toBe(false); expect(gate.isWalkable(2 * x, 12)).toBe(false); }
    for (let y = 0; y < 6; y++) { expect(gate.isWalkable(-2, 2 * y)).toBe(false); expect(gate.isWalkable(16, 2 * y)).toBe(false); }
  });
});

describe('the saved status byte', () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the drink bit through save and Continue, resets on New Game, and loads an older save as clear', async () => {
    await world('Route1', 5, 5, [mon(35, 23)]);
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    main.writeSave();
    const saved = loadGame() as SaveDataV2;
    expect(saved.statusFlags1).toBe(0x40);
    restoreStatusFlags1(0);
    await main.loadSavedGame();
    expect(getStatusFlags1()).toBe(0x40);
    host.reset();
    await main.startNewGame();
    expect(getStatusFlags1()).toBe(0);
    delete saved.statusFlags1;
    for (const old of [saved, legacySave()]) {
      restoreStatusFlags1(0xff);
      store.set('p151-s', JSON.stringify(old));
      await main.loadSavedGame();
      expect(getStatusFlags1()).toBe(0);
    }
  });

  // stat_experience and save_records call saveGame without the byte; the default must write 0. This test runs after the
  // save test because afterEach unstubs the globals the save test's loadSavedGame needs.
  it('a saveGame call that omits the status byte stores it clear (the defaulted parameter)', () => {
    saveGame('Route1', 5, 5, 'down', [], new Bag(), 3000, new Set());
    expect(loadGame()?.statusFlags1).toBe(0);
  });
});
