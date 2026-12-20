import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { runMapScript, updateOverworld } from './overworld_controller';
import { resolveLastMap, EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { hasFlag, setFlag } from '../events';
import { selectLuckySlotHiddenEventIndex } from '../story/game_corner';
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';

const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: storage });
  return storage;
});

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
beforeAll(() => loadMainBattleRig());
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });
afterEach(() => vi.restoreAllMocks());

describe('D4 checkpoint-01 Game Corner map', () => {
  it('extracts the lobby, its original warp/object order and all 48 hidden rows', () => {
    const corner = map('GameCorner');
    expect(EXTRACTABLE_MAPS.GameCorner).toBe(0x87);
    expect([corner.width, corner.height, corner.tileset]).toEqual([10, 9, 'LOBBY']);
    expect(corner.warps).toEqual([
      { x: 15, y: 17, destMap: 'CeladonCity', destWarpId: 7 },
      { x: 16, y: 17, destMap: 'CeladonCity', destWarpId: 7 },
      { x: 17, y: 4, destMap: 'UnknownMap_199', destWarpId: 1 },
    ]);
    expect(corner.signs).toEqual([]); // poster text is deferred with the Rocket story.
    expect(corner.npcs.map(npc => [npc.id, npc.x, npc.y, npc.textId])).toEqual([
      ['beauty1', 2, 6, 1], ['clerk', 5, 6, 2], ['middle_aged_man1', 2, 10, 3],
      ['beauty2', 2, 13, 4], ['fishing_guru1', 5, 11, 5], ['middle_aged_woman', 8, 11, 6],
      ['gym_guide', 8, 14, 7], ['gambler', 11, 15, 8], ['middle_aged_man2', 14, 11, 9],
      ['fishing_guru2', 17, 13, 10], ['rocket', 9, 5, 11],
    ]);
    const hiddenEvents = corner.hiddenEvents ?? [];
    expect(hiddenEvents).toHaveLength(48);
    expect(hiddenEvents.slice(36).map(({ x, y, argument }) => [x, y, argument])).toEqual([
      [0, 8, 0x45], [1, 16, 0x45], [3, 11, 0x4f], [3, 14, 0x45], [4, 12, 0x45],
      [9, 12, 0x4f], [9, 15, 0x45], [16, 14, 0x45], [10, 16, 0x45], [11, 7, 0x63],
      [15, 8, 0x9f], [12, 15, 0x45],
    ]);
    expect(hiddenEvents.slice(0, 36).every(event => event.scriptId === 'START_SLOT_MACHINE')).toBe(true);
    expect(hiddenEvents.slice(36).every(event => event.scriptId === 'HIDDEN_COINS')).toBe(true);
    expect(resolveLastMap('GameCorner')).toBe('CeladonCity');
    expect(getMapMusic('GameCorner')).toBe('gamecorner');
    expect(getMapMusic('CeladonCity')).toBe('celadon');
    expect(getMapPalette('GameCorner')).toBe('CELADON');
    expect(readFileSync('src/debug.ts', 'utf8'))
      .toContain("{ label: 'Game Corner (front door)', map: 'GameCorner', warpId: 0 }");
    expect(JSON.parse(readFileSync('data/town_map.json', 'utf8')).entries.GameCorner)
      .toEqual({ x: 7, y: 5, name: 'CELADON CITY' });
    expect(map('CeladonCity').warps.find(warp => warp.x === 28 && warp.y === 19)?.destMap).toBe('UnknownMap_135');
  });

  it('walks through the one newly opened Celadon door and back through the Game Corner mat', async () => {
    await world('CeladonCity', 28, 20, [mon()]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('GameCorner');
    expect(host.pikachuFollower.visible).toBe(true);

    await world('GameCorner', 15, 16, []);
    host.player.direction = 'down';
    await step('down');
    expect(host.gameMap.mapData?.name).toBe('CeladonCity');
  });

  it('runs the two entry callbacks once, draws the wall at $2a and consumes one RNG byte', async () => {
    await world('GameCorner', 8, 2, []);
    host.ow.curMapLoaded1 = true;
    host.ow.curMapLoaded2 = true;
    const random = vi.spyOn(host.random, 'random').mockReturnValue(7);

    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2, host.ow.luckySlotHiddenEventIndex]).toEqual([false, false, 0]);
    expect(host.gameMap.getBlock(8, 2)).toBe(0x2a);
    expect(host.gameMap.isWalkable(34, 9)).toBe(false);
    expect(random).toHaveBeenCalledExactlyOnceWith(0);

    runMapScript(host.overworldDeps(), host.ow, true);
    expect(random).toHaveBeenCalledTimes(1); // ordinary passes and connections do not redraw the lucky slot.
  });

  it('does not draw the Game Corner random byte on a Celadon pass or connection', async () => {
    await world('CeladonCity', 28, 20, []);
    const random = vi.spyOn(host.random, 'random');
    runMapScript(host.overworldDeps(), host.ow, true);
    expect(random).not.toHaveBeenCalled();
  });

  it('does not draw the lucky slot byte during an ordinary player step', async () => {
    await world('GameCorner', 5, 8, []);
    host.ow.curMapLoaded1 = false;
    host.ow.curMapLoaded2 = false;
    host.ow.luckySlotHiddenEventIndex = 22;
    const start = [host.player.mapStepX, host.player.mapStepY];
    await step('right');
    expect([host.player.mapStepX, host.player.mapStepY]).not.toEqual(start);
    expect(host.ow.luckySlotHiddenEventIndex).toBe(22);
  });

  it('leaves the guard and poster silent while their story is deferred', async () => {
    const input = await import('../input');
    const a = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
    await world('GameCorner', 8, 4, []); // poster at (9,4), facing right
    host.player.direction = 'right';
    expect(host.gameMap.mapData?.signs).toEqual([]);
    expect(updateOverworld(host.overworldDeps(), host.ow)).toBeNull();

    await world('GameCorner', 9, 6, []); // Rocket at (9,5), facing up
    host.player.direction = 'up';
    expect(updateOverworld(host.overworldDeps(), host.ow)).toBeNull();
    expect(host.ow.interactedNpc).toBeNull();
    a.mockRestore();
  });

  it('re-arms only the stair wall when a menu reloads the map (SetMapSpecificScriptFlagsOnMapReload)', async () => {
    await world('GameCorner', 5, 8, []);
    host.ow.curMapLoaded1 = false;
    host.ow.curMapLoaded2 = false;
    vi.spyOn((host as unknown as { trainerCard: { update(): boolean } }).trainerCard, 'update').mockReturnValue(true);
    host.state = 'trainer_card';
    tick();
    expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2]).toEqual([true, false]);
    host.gameMap.replaceBlock(8, 2, 0x43);
    runMapScript(host.overworldDeps(), host.ow, true);
    expect(host.gameMap.getBlock(8, 2)).toBe(0x2a);

    await world('CeladonCity', 28, 20, []);
    host.ow.curMapLoaded1 = false;
    host.state = 'trainer_card';
    tick();
    expect(host.ow.curMapLoaded1).toBe(false); // Bit5Maps: only listed maps re-arm.
  });

  it.each([[0, 1], [6, 1], [7, 0], [8, 1], [255, 31]])(
    'selects the lucky machine index for hRandomAdd $0 as $1', (randomAdd, index) => {
      expect(selectLuckySlotHiddenEventIndex(randomAdd)).toBe(index);
    });

  it('leaves the stair art intact after the Rocket flag while the unextracted warp remains safe', async () => {
    await world('GameCorner', 8, 2, []);
    setFlag('EVENT_FOUND_ROCKET_HIDEOUT');
    host.ow.curMapLoaded1 = true;
    runMapScript(host.overworldDeps(), host.ow, true);
    expect(host.gameMap.getBlock(8, 2)).toBe(map('GameCorner').blocks[2 * 10 + 8]);
    expect(host.gameMap.getBlock(8, 2)).toBe(0x43);
    expect(host.gameMap.isWalkable(34, 9)).toBe(false);
    expect(hasFlag('EVENT_FOUND_ROCKET_HIDEOUT')).toBe(true);
    expect(host.gameMap.getWarpAt(34, 8)).toMatchObject({ destMap: 'UnknownMap_199', destWarpId: 1 });

    await world('GameCorner', 17, 5, []);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('GameCorner'); // the unextracted stair destination fails safely.
  });
});
