import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { runMapScript, updateOverworld } from './overworld_controller';
import * as boulder from './boulder';
import { resolveLastMap, EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { setFlag } from '../events';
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
  it('does not retry a boulder on the map-script continuation after the block redraw', async () => {
    await world('GameCorner', 8, 2, []);
    host.ow.curMapLoaded1 = true;
    const tryPush = vi.spyOn(boulder, 'tryPushingBoulder');
    expect(runMapScript(host.overworldDeps(), host.ow, true)?.type).toBe('mapBlockRedraw');
    expect(runMapScript(host.overworldDeps(), host.ow, true, false, false)).toBeNull();
    expect(tryPush).toHaveBeenCalledOnce();
  });

  it('walks onto the instant stair warp from all four sides after the poster switch', async () => {
    setFlag('EVENT_FOUND_ROCKET_HIDEOUT');
    const cases = [
      [17, 5, 'up'], [17, 3, 'down'], [16, 4, 'right'], [18, 4, 'left'],
    ] as const;
    for (const [x, y, direction] of cases) {
      await world('GameCorner', x, y, [mon()]);
      for (let i = 0; i < 40; i++) tick();
      expect(host.gameMap.getBlock(8, 2)).toBe(0x43);
      expect(host.gameMap.isInstantWarpTile(34, 8)).toBe(true);
      host.player.direction = direction;
      await step(direction);
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
        .toEqual(['RocketHideoutB1F', 21, 2]);
    }
  });

  it('extracts the lobby, its original warp/object order and all 48 hidden rows', () => {
    const corner = map('GameCorner');
    expect(EXTRACTABLE_MAPS.GameCorner).toBe(0x87);
    expect([corner.width, corner.height, corner.tileset]).toEqual([10, 9, 'LOBBY']);
    expect(corner.warps).toEqual([
      { x: 15, y: 17, destMap: 'CeladonCity', destWarpId: 7 },
      { x: 16, y: 17, destMap: 'CeladonCity', destWarpId: 7 },
      { x: 17, y: 4, destMap: 'RocketHideoutB1F', destWarpId: 1 },
    ]);
    expect(corner.signs).toEqual([{ textId: 12, x: 9, y: 4, text: '' }]); // text_asm owns the poster interaction.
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

    expect(runMapScript(host.overworldDeps(), host.ow, true)).toMatchObject({
      type: 'mapBlockRedraw', x: 8, y: 2, block: 0x2a, resume: 'mapScript',
    });
    expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2, host.ow.luckySlotHiddenEventIndex]).toEqual([false, false, 0]);
    expect(random).toHaveBeenCalledExactlyOnceWith(0);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(random).toHaveBeenCalledTimes(1); // ordinary passes and connections do not redraw the lucky slot.

    host.startScript([{ type: 'redrawBlock', x: 8, y: 2, block: 0x2a }]);
    for (let frame = 0; frame < 20 && host.state !== 'map_block_redraw'; frame++) tick();
    expect(host.state).toBe('map_block_redraw');
    expect(host.gameMap.getBlock(8, 2)).toBe(0x2a);
    expect(host.gameMap.isWalkable(34, 9)).toBe(false);
    for (let frame = 0; frame < 14; frame++) tick();
    for (let frame = 0; frame < 10 && host.state !== 'overworld'; frame++) tick();
    expect(host.state).toBe('overworld');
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

  it('dispatches the poster and guard into their text_asm handlers', async () => {
    const input = await import('../input');
    const a = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
    await world('GameCorner', 8, 4, []); // poster at (9,4), facing right
    host.player.direction = 'right';
    expect(host.gameMap.mapData?.signs).toEqual([{ textId: 12, x: 9, y: 4, text: '' }]);
    const poster = updateOverworld(host.overworldDeps(), host.ow);
    expect(poster?.type).toBe('script');
    if (poster?.type !== 'script') throw new Error('poster did not start its text script');
    expect(poster.commands.slice(0, 2)).toMatchObject([
      { type: 'displayOpen', spriteIndex: 12 }, { type: 'printText', program: '_GameCornerPosterSwitchBehindPosterText' },
    ]);

    await world('GameCorner', 9, 6, []); // Rocket at (9,5), facing up
    host.player.direction = 'up';
    const guard = updateOverworld(host.overworldDeps(), host.ow);
    expect(guard?.type).toBe('script');
    if (guard?.type !== 'script') throw new Error('guard did not start its text script');
    expect(guard.commands.slice(0, 2)).toMatchObject([
      { type: 'displayOpen', spriteIndex: 11 }, { type: 'printText', program: '_GameCornerRocketImGuardingThisPosterText' },
    ]);
    expect(host.ow.interactedNpc?.data.id).toBe('rocket');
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
    host.state = 'overworld';
    for (let frame = 0; frame < 20 && host.state !== 'map_block_redraw'; frame++) tick();
    expect(host.state).toBe('map_block_redraw');
    for (let frame = 0; frame < 14; frame++) tick();
    expect(host.state).toBe('overworld');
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

  it('keeps the stairs blocked before the poster switch and enters B1F after it is found', async () => {
    await world('GameCorner', 17, 5, []);
    host.ow.curMapLoaded1 = true;
    for (let frame = 0; frame < 20 && host.state !== 'map_block_redraw'; frame++) tick();
    expect(host.state).toBe('map_block_redraw');
    expect(host.gameMap.getBlock(8, 2)).toBe(0x2a);
    expect(host.gameMap.isWalkable(34, 9)).toBe(false);
    expect(host.gameMap.getWarpAt(34, 8)).toMatchObject({ destMap: 'RocketHideoutB1F', destWarpId: 1 });
    for (let frame = 0; frame < 14; frame++) tick();
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('GameCorner');

    setFlag('EVENT_FOUND_ROCKET_HIDEOUT');
    await world('GameCorner', 17, 5, []);
    expect(host.gameMap.getBlock(8, 2)).toBe(0x43);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('RocketHideoutB1F');
  });
});
