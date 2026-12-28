import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { host, loadMainBattleRig, mon, resetMainBattleRig, frameNow, tick, until, world } from '../test/main_battle_rig';
import * as audio from '../audio';
import { getMapScript, hasFlag, isStatusFlag1Set, restoreStatusFlags1, setMapScript, setStatusFlag1 } from '../events';
import { getActiveScript } from '../script/script_controller';
import { joyIgnore } from '../input/joy_ignore';
import { getMapPalette } from '../renderer/palettes';
import { getTextHandler } from '../story/text_handlers';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK } from '../story/saffron_gate';
import { TextBox } from '../text/textbox';
import { runMapScript } from './overworld_controller';

// C1 checkpoint-02: Route 6, the Route 6 Gate (the Saffron guard), the Underground Path's Route 6 end and the tunnel
// between the two Underground Paths. Command-level tests are in story/route6_gate.test.ts; this file covers the extracted
// data, the live overworld, the trainers, the hidden items and the tunnel.
const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulse = () => (frameNow() % 8 < 4 ? ['a' as const] : []);
const main = host as typeof host & { writeSave(): void; loadSavedGame(): Promise<void> };
const ROUTE_6_MAPS = ['Route6', 'Route6Gate', 'UndergroundPathRoute6', 'UndergroundPathNorthSouth'];

beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); restoreStatusFlags1(0); setMapScript('Route6Gate', 0); setMapScript('Route5Gate', 0); });
afterEach(() => { host.reset(); restoreStatusFlags1(0); vi.restoreAllMocks(); });

/** Hold UP until the player stands on the given step row (the gate trigger fires on arrival). */
function walkUpTo(row: number, limit = 40): void {
  host.player.direction = 'up';
  for (let i = 0; i < limit && host.player.mapStepY !== row; i++) tick(['up']);
  expect(host.player.mapStepY).toBe(row);
}

describe('extracted data and wiring', () => {
  it('connects Saffron north at -5 before Vermilion south at -5', () => {
    expect(map('Route6').connections).toEqual([
      { direction: 'north', mapName: 'SaffronCity', offset: -5 },
      { direction: 'south', mapName: 'VermilionCity', offset: -5 },
    ]);
    for (const name of ROUTE_6_MAPS.filter(n => n !== 'Route6')) expect(map(name).connections, name).toEqual([]);
  });

  it('keeps the headers: sizes in blocks, tilesets, border blocks, and the four maps', () => {
    expect([map('Route6').width, map('Route6').height, map('Route6').tileset]).toEqual([10, 18, 'OVERWORLD']);
    expect([map('Route6Gate').width, map('Route6Gate').height, map('Route6Gate').tileset]).toEqual([4, 3, 'GATE']);
    expect([map('UndergroundPathRoute6').width, map('UndergroundPathRoute6').height, map('UndergroundPathRoute6').tileset])
      .toEqual([4, 4, 'GATE']);
    expect([map('UndergroundPathNorthSouth').width, map('UndergroundPathNorthSouth').height, map('UndergroundPathNorthSouth').tileset])
      .toEqual([4, 24, 'UNDERGROUND']);
    expect([map('Route6').borderBlock, map('Route6Gate').borderBlock, map('UndergroundPathRoute6').borderBlock,
      map('UndergroundPathNorthSouth').borderBlock]).toEqual([15, 10, 10, 1]);
  });

  it('keeps every warp, with pret\'s 1-based destination IDs read as zero-based indices', () => {
    const warps = (name: string) => map(name).warps.map(w => [w.x, w.y, w.destMap, w.destWarpId]);
    // Route 6's gate doors (9,1) and (10,1) are ROUTE_6_GATE 3, and its (10,7) door is ROUTE_6_GATE 1.
    expect(warps('Route6')).toEqual([[9, 1, 'Route6Gate', 2], [10, 1, 'Route6Gate', 2], [10, 7, 'Route6Gate', 0],
      [17, 13, 'UndergroundPathRoute6', 0]]);
    expect(warps('Route6Gate')).toEqual([[3, 5, 'Route6', 2], [4, 5, 'Route6', 2], [3, 0, 'Route6', 1], [4, 0, 'Route6', 1]]);
    expect(warps('UndergroundPathRoute6')).toEqual([[3, 7, 'Route6', 3], [4, 7, 'Route6', 3],
      [4, 4, 'UndergroundPathNorthSouth', 1]]);
    expect(warps('UndergroundPathNorthSouth')).toEqual([[5, 4, 'UndergroundPathRoute5', 2], [2, 41, 'UndergroundPathRoute6', 2]]);
  });

  it('places the six trainers with their party, sight range and text IDs, the guard, the girl and the sign', () => {
    expect(map('Route6').npcs.map(n => [n.id, n.x, n.y, n.textId, n.trainerParty, n.sightRange])).toEqual([
      ['cooltrainer_m1', 10, 21, 1, 9, 0], ['cooltrainer_f1', 11, 21, 2, 24, 0], ['youngster1', 0, 15, 3, 9, 4],
      ['cooltrainer_m2', 11, 31, 4, 4, 3], ['cooltrainer_f2', 11, 30, 5, 2, 3], ['youngster2', 19, 26, 6, 10, 3],
    ]);
    expect(map('Route6').signs).toEqual([expect.objectContaining({ textId: 7, x: 19, y: 15 })]);
    expect(map('Route6Gate').npcs).toEqual([expect.objectContaining({ id: 'guard', x: 6, y: 2, sprite: 'guard', textId: 1 })]);
    expect(map('UndergroundPathRoute6').npcs).toEqual([expect.objectContaining({ id: 'girl', x: 2, y: 3, sprite: 'girl', textId: 1 })]);
  });

  it('places the tunnel\'s two hidden items at pret\'s coordinates, and no NPC or sign', () => {
    expect(map('UndergroundPathNorthSouth').hiddenEvents).toEqual([
      { x: 3, y: 4, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_UNDERGROUND_PATH_NORTH_SOUTH_FULL_RESTORE' },
      { x: 4, y: 34, item: 'X_SPECIAL', flag: 'HIDDEN_ITEM_UNDERGROUND_PATH_NORTH_SOUTH_X_SPECIAL' },
    ]);
    expect(map('UndergroundPathNorthSouth').npcs).toEqual([]);
    expect(map('UndergroundPathNorthSouth').signs).toEqual([]);
  });

  it('has no unextracted door in any of the four maps', () => {
    for (const name of ROUTE_6_MAPS) {
      expect(map(name).warps.filter(w => w.destMap.startsWith('UnknownMap_')).map(w => w.destMap), name).toEqual([]);
    }
  });

  it('adds the debug destinations: the north approach under the gate, the south end, the gate and both Underground Path ends', () => {
    const debug = readFileSync('src/debug.ts', 'utf8');
    expect(debug).toContain("{ label: 'Route 6 (north)', map: 'Route6', warpId: 0, stepPos: { x: 10, y: 8 } }");
    expect(debug).toContain("{ label: 'Route 6 (south)', map: 'Route6', warpId: 0, stepPos: { x: 10, y: 16 } }");
    expect(debug).toContain("{ label: 'Route 6 Gate', map: 'Route6Gate', warpId: 0 }");
    expect(debug).toContain("{ label: 'Underground Path (north end)', map: 'UndergroundPathNorthSouth', warpId: 0 }");
    expect(debug).toContain("{ label: 'Underground Path (south end)', map: 'UndergroundPathNorthSouth', warpId: 1 }");
  });

  it('gives the four maps no Pikachu rows', () => {
    for (const file of readdirSync('src/pikachu').filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'))) {
      expect(readFileSync(`src/pikachu/${file}`, 'utf8'), file).not.toMatch(/Route6|UndergroundPathRoute6|UndergroundPathNorthSouth/);
    }
  });

  it('registers the guard on Route6Gate text 1 only; the trainers and the girl have no text handler', () => {
    expect(getTextHandler('Route6Gate', 1)).toBeDefined();
    expect(getTextHandler('Route6Gate', 2)).toBeUndefined();
    expect(getTextHandler('Route6', 1)).toBeUndefined();
    expect(getTextHandler('UndergroundPathRoute6', 1)).toBeUndefined();
  });

  it('keeps Route 6\'s north door as the only way into the north strip, which ends in a one-tile dead end', async () => {
    await world('Route6', 10, 12, []);
    const g = host.gameMap;
    expect(g.isWalkable(20, 2)).toBe(true); // step (10,1): the gate's north door, reached from the strip
    expect(g.isWalkable(20, 0)).toBe(true); // step (10,0): the dead end above it
    expect(g.isWalkable(18, 2)).toBe(false); // step (9,1): solid, not a door the player can enter
    expect(g.isWalkable(20, 4)).toBe(false); // step (10,2): the gate's north wall
    expect(g.isWalkable(20, 14)).toBe(true); // step (10,7): the gate's south door, open to the route
    expect(g.isWalkable(20, 16)).toBe(true); // step (10,8): the Route 6 (north) debug position
    expect(g.isWalkable(20, 32)).toBe(true); // step (10,16): the Route 6 (south) debug position
  });
});

describe('live overworld', () => {
  it('loads Saffron north and Vermilion south as Route 6 connections', async () => {
    await world('Route6', 10, 12, []);
    const connected = (host.gameMap as unknown as { connectedMaps: { direction: string; offset: number; mapData: MapData }[] }).connectedMaps;
    expect(connected.map(c => [c.direction, c.offset, c.mapData.name])).toEqual([
      ['north', -5, 'SaffronCity'], ['south', -5, 'VermilionCity'],
    ]);
  });

  it('the gate trigger with no drink: the guard turns the player RIGHT, says he is thirsty, and one DOWN press moves the player to (3,3)', async () => {
    await world('Route6Gate', 3, 4, []);
    walkUpTo(2);
    until(() => host.state === 'overworld' && !getActiveScript() && getMapScript('Route6Gate') === 0 && host.player.mapStepY === 3,
      pulse, 9000);
    expect(host.player.mapStepX).toBe(3);
    expect(host.player.mapStepY).toBe(3);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
  });

  it('the gate trigger with a drink: the first GuardDrinksList entry leaves the bag, the bit is set, and the player stays on (3,2)', async () => {
    host.bag.items = [{ id: 'LEMONADE', count: 1 }, { id: 'FRESH_WATER', count: 1 }];
    await world('Route6Gate', 3, 4, []);
    walkUpTo(2);
    until(() => host.state === 'overworld' && !getActiveScript() && isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK), pulse, 9000);
    expect(host.bag.getCount('FRESH_WATER')).toBe(0);
    expect(host.bag.getCount('LEMONADE')).toBe(1);
    expect(host.player.mapStepY).toBe(2);
  });

  it('after the drink the gate stays open: standing on its trigger again takes nothing and pushes nothing', async () => {
    host.bag.items = [{ id: 'SODA_POP', count: 2 }];
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    await world('Route6Gate', 3, 4, []);
    walkUpTo(2);
    for (let i = 0; i < 30; i++) tick();
    expect(getActiveScript()).toBeFalsy();
    expect(host.player.mapStepY).toBe(2);
    expect(host.bag.getCount('SODA_POP')).toBe(2);
  });

  it('the guard\'s refusal from the pocket: the thirsty line, and the UP push arms Route 5\'s gate, which Route 5 ends only when entered', async () => {
    await world('Route6Gate', 6, 3, [mon(35, 19)]);
    host.player.direction = 'up';
    const printed = vi.spyOn(TextBox.prototype, 'print');
    until(() => host.state === 'script', pulse, 400);
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 9000);
    expect(printed.mock.calls.some(([request]) => 'program' in request && request.program === 'SaffronGateGuardGeeImThirstyText')).toBe(true);
    // The guard's UP press is blocked by the guard himself, so the player does not move.
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([6, 3]);
    // Route5GateMovePlayerUpScript set Route 5's state to PLAYER_MOVING. The end runs only on Route5Gate's own pass.
    expect(getMapScript('Route5Gate')).toBe(1);
    for (let i = 0; i < 30; i++) tick();
    expect(getMapScript('Route5Gate')).toBe(1);
    await world('Route5Gate', 3, 4, [mon(35, 19)]);
    until(() => getMapScript('Route5Gate') === 0, pulse, 9000);
    expect(joyIgnore()).toBe('none');
  });

  it('the guard\'s talk with a drink from the pocket takes the drink, and sets the bit after the text', async () => {
    host.bag.items = [{ id: 'FRESH_WATER', count: 2 }];
    await world('Route6Gate', 6, 3, [mon(35, 19)]);
    host.player.direction = 'up';
    until(() => host.state === 'script', pulse, 400);
    until(() => host.state === 'overworld' && !getActiveScript() && isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK), pulse, 9000);
    expect(host.bag.getCount('FRESH_WATER')).toBe(1);
  });

  it('the Route 6 trainers never see the player when they have sight range 0, and the others spot at their range', async () => {
    const sees = (x: number, y: number) => {
      resetMainBattleRig();
      return world('Route6', x, y, []).then(() => runMapScript(host.overworldDeps(), host.ow, true));
    };
    expect(await sees(9, 21)).toBeNull();
    expect(await sees(10, 19)).toBeNull();
    expect(await sees(4, 15)).toMatchObject({ type: 'trainerEngage', npc: { data: { id: 'youngster1' } } });
    expect(await sees(5, 15)).toBeNull();
    expect(await sees(16, 26)).toMatchObject({ type: 'trainerEngage', npc: { data: { id: 'youngster2' } } });
    expect(await sees(15, 26)).toBeNull();
  });

  it('picks up the tunnel\'s Full Restore once, and Continue keeps it', async () => {
    const previousStorage = globalThis.localStorage;
    const store = new Map<string, string>();
    globalThis.localStorage = {
      getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); }, clear: () => store.clear(), key: () => null, length: 0,
    } as Storage;
    try {
      await world('UndergroundPathNorthSouth', 3, 5, []);
      host.player.direction = 'up';
      until(() => hasFlag('HIDDEN_ITEM_UNDERGROUND_PATH_NORTH_SOUTH_FULL_RESTORE'), () => ['a'], 1200);
      until(() => host.state === 'overworld' && !getActiveScript(), pulse, 5000);
      expect(host.bag.getCount('FULL_RESTORE')).toBe(1);
      host.writeSave(); host.reset(); await main.loadSavedGame();
      expect([hasFlag('HIDDEN_ITEM_UNDERGROUND_PATH_NORTH_SOUTH_FULL_RESTORE'), host.bag.getCount('FULL_RESTORE')]).toEqual([true, 1]);
    } finally {
      globalThis.localStorage = previousStorage;
    }
  });

  it('goes through the tunnel both ways by its doors, arriving on each destination warp', async () => {
    await world('UndergroundPathRoute5', 1, 1, []);
    // Each door's destination warp (1-based in pret, so warp index 0 and 1 here) is the arrival tile.
    const arrive = async (name: string, warpId: number) => {
      await host.handleWarpLoad(name, warpId);
      expect(host.gameMap.mapData?.name).toBe(name);
      return [host.player.mapStepX, host.player.mapStepY];
    };
    expect(await arrive('UndergroundPathNorthSouth', 0)).toEqual([5, 4]);
    expect(await arrive('UndergroundPathRoute6', 2)).toEqual([4, 4]);
    expect(await arrive('UndergroundPathNorthSouth', 1)).toEqual([2, 41]);
    expect(await arrive('UndergroundPathRoute5', 2)).toEqual([4, 4]);
  });

  // Last, because each world() load here leaves the rig on another map for whatever test runs next.
  it('uses the route palette for all four maps and the music table for each', async () => {
    for (const name of ROUTE_6_MAPS) expect(getMapPalette(name), name).toBe('ROUTE');
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    for (const [name, track] of [['Route6', 'routes3'], ['Route6Gate', 'cities1'], ['UndergroundPathRoute6', 'cities1'],
      ['UndergroundPathNorthSouth', 'routes1']] as const) {
      resetMainBattleRig();
      music.mockClear();
      await world(name, 1, 1, []); tick();
      expect(music.mock.calls.map(c => c[0]), name).toContain(track);
    }
  });
});
