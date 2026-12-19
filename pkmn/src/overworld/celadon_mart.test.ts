import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import type { GameButton } from '../core';
import { getMapMusic } from '../main';
import * as audio from '../audio';
import { MusicEngine } from '../audio/music_engine';
import * as input from '../input';
import { getMapPalette } from '../renderer/palettes';
import { resolveLastMap } from '../rom/extractors/maps';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { replaceFacedCutBlock } from './cut';
import type { CutData } from '../rom/extractors/cut_tree_blocks';
import { hasFlag, restoreFlags, restoreStatusFlags1, isStatusFlag1Set } from '../events';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK } from '../story/saffron_gate';
import { getActiveScript } from '../script/script_controller';
import { reachable, step, steps } from '../test/route7_route8_test_helpers';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { updateOverworld } from './overworld_controller';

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
const DOOR_GRAPH = [
  ['CeladonMart1F', 12, 2, 'up', 'CeladonMart2F'], ['CeladonMart2F', 12, 2, 'up', 'CeladonMart1F'],
  ['CeladonMart2F', 16, 2, 'up', 'CeladonMart3F'], ['CeladonMart3F', 16, 2, 'up', 'CeladonMart2F'],
  ['CeladonMart3F', 12, 2, 'up', 'CeladonMart4F'], ['CeladonMart4F', 12, 2, 'up', 'CeladonMart3F'],
  ['CeladonMart4F', 16, 2, 'up', 'CeladonMart5F'], ['CeladonMart5F', 16, 2, 'up', 'CeladonMart4F'],
  ['CeladonMart5F', 12, 2, 'up', 'CeladonMartRoof'], ['CeladonMartRoof', 15, 3, 'up', 'CeladonMart5F'],
] as const;

beforeAll(() => loadMainBattleRig());
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); restoreStatusFlags1(0); resetMainBattleRig(); });
afterEach(() => { restoreStatusFlags1(0); vi.restoreAllMocks(); });

describe('D3 checkpoint-04 Celadon Dept Store maps and walking', () => {
  it('uses the LOBBY tileset, Pokecenter music, Celadon palette and parent for every floor', () => {
    for (const name of ['CeladonMart1F', 'CeladonMart2F', 'CeladonMart3F', 'CeladonMart4F', 'CeladonMart5F', 'CeladonMartRoof']) {
      expect(map(name)).toMatchObject({ width: 10, height: 4, tileset: 'LOBBY' });
      expect(getMapMusic(name)).toBe('pokecenter');
      expect(getMapPalette(name)).toBe('CELADON');
      expect(resolveLastMap(name)).toBe('CeladonCity');
    }
    expect(warpSpawnState('CeladonCity', 'OVERWORLD', 'CeladonMart1F', 'LOBBY', 'up')).toBe(1);
  });

  it.each([
    [8, 2, 0, 8, 2], [8, 2, 0, 8, 3], [10, 16, 2, 10, 16], [10, 16, 2, 10, 17],
  ] as const)('walks through City door %i and exits via store mat %i', async (cityX, storeX, storeWarpId, cityLandingX, exitX) => {
    expect(map('CeladonCity').warps.find(warp => warp.x === cityX && warp.y === 13))
      .toMatchObject({ destMap: 'CeladonMart1F', destWarpId: storeWarpId });
    await world('CeladonCity', cityX, 14, [mon()]);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('CeladonMart1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([storeX, 7]);
    expect(host.pikachuFollower.visible).toBe(true);

    await world('CeladonMart1F', exitX, 6, [mon()]);
    host.player.direction = 'down';
    await step('down');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonCity', cityLandingX, 14]);
  });

  it.each(DOOR_GRAPH)('walks the %s stair at (%i,2) %s to %s with Pikachu', async (source, x, y, direction, target) => {
    await world(source, x, y, [mon()]);
    host.player.direction = direction;
    await step(direction);
    expect(host.gameMap.mapData?.name).toBe(target);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('opens each floor elevator door and checks the reachable City 5F back-door approach after both cuts', async () => {
    for (const name of ['CeladonMart1F', 'CeladonMart2F', 'CeladonMart3F', 'CeladonMart4F', 'CeladonMart5F']) {
      await world(name, 1, 2, [mon()]);
      const cachedWarps = structuredClone(map(name).warps);
      expect(map(name).warps.some(warp => warp.x === 1 && warp.y === 1 && warp.destMap === 'CeladonMartElevator')).toBe(true);
      host.player.direction = 'up';
      await step('up');
      expect([host.state, host.gameMap.mapData?.name]).toEqual(['overworld', 'CeladonMartElevator']);
      expect(host.pikachuFollower.visible).toBe(true);
      expect(host.ow.warpOrigin?.mapName).toBe(name);
      await step('down');
      expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
        .toEqual(['overworld', name, 1, 2]);
      expect(map(name).warps).toEqual(cachedWarps);
    }

    await world('CeladonCity', 41, 10, []);
    const cut = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as CutData;
    for (const [x, y] of [[35, 32], [47, 20]] as const)
      expect(replaceFacedCutBlock(host.gameMap, 2 * x, 2 * y, cut), `tree ${x},${y}`).toBe(true);
    expect(map('CeladonCity').warps.find(warp => warp.x === 39 && warp.y === 19)?.destMap).toBe('CeladonMart5F');
    expect(reachable([41, 10], [39, 20])).toBe(true);
    await steps('D4L4D6R2');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonCity', 39, 20]);
    await step('up');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonCity', 39, 20]);
  });

  it('keeps Pokecenter music playing while changing floors', async () => {
    const originalPlay = MusicEngine.prototype.play;
    const starts: number[] = [];
    vi.spyOn(MusicEngine.prototype, 'play').mockImplementation(function (this: MusicEngine, song) {
      starts.push(song.channels.length); return originalPlay.call(this, song);
    });
    await audio.preloadMusic('pokecenter');
    await world('CeladonMart1F', 12, 2, []);
    for (let frame = 0; frame < 120; frame++) tick();
    const before = starts.length;
    host.player.direction = 'up'; await step('up');
    expect(host.gameMap.mapData?.name).toBe('CeladonMart2F');
    for (let frame = 0; frame < 120; frame++) tick();
    expect(starts).toHaveLength(before);
  });

  it('talks to each clerk from the counter squares and passes its extracted stock to the existing Mart', async () => {
    const clerkCases = [
      ['CeladonMart1F', 8, 5, 'up', undefined],
      ['CeladonMart2F', 5, 5, 'up', ['GREAT_BALL', 'SUPER_POTION', 'REVIVE', 'SUPER_REPEL', 'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL']],
      ['CeladonMart2F', 3, 3, 'right', ['GREAT_BALL', 'SUPER_POTION', 'REVIVE', 'SUPER_REPEL', 'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL']],
      ['CeladonMart2F', 6, 5, 'up', ['TM32', 'TM33', 'TM02', 'TM07', 'TM37', 'TM01', 'TM05', 'TM09', 'TM17']],
      ['CeladonMart2F', 8, 3, 'left', ['TM32', 'TM33', 'TM02', 'TM07', 'TM37', 'TM01', 'TM05', 'TM09', 'TM17']],
      ['CeladonMart3F', 16, 3, 'down', undefined],
      ['CeladonMart4F', 5, 5, 'down', ['POKE_DOLL', 'FIRE_STONE', 'THUNDER_STONE', 'WATER_STONE', 'LEAF_STONE']],
      ['CeladonMart5F', 5, 5, 'up', ['X_ACCURACY', 'GUARD_SPEC', 'DIRE_HIT', 'X_ATTACK', 'X_DEFEND', 'X_SPEED', 'X_SPECIAL']],
      ['CeladonMart5F', 3, 3, 'right', ['X_ACCURACY', 'GUARD_SPEC', 'DIRE_HIT', 'X_ATTACK', 'X_DEFEND', 'X_SPEED', 'X_SPECIAL']],
      ['CeladonMart5F', 6, 5, 'up', ['HP_UP', 'PROTEIN', 'IRON', 'CARBOS', 'CALCIUM']],
      ['CeladonMart5F', 8, 3, 'left', ['HP_UP', 'PROTEIN', 'IRON', 'CARBOS', 'CALCIUM']],
    ] as const;
    for (const [name, x, y, facing, items] of clerkCases) {
      await world(name, x, y, []);
      host.player.direction = facing;
      const press = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
      const action = updateOverworld(host.overworldDeps(), host.ow);
      if (items) {
        expect(action?.type, `${name} clerk at ${x},${y}`).toBe('script');
        if (action?.type === 'script')
          expect(action.commands.find(command => command.type === 'pokemart')).toEqual({ type: 'pokemart', items: [...items] });
      } else if (name === 'CeladonMart3F') {
        expect(action?.type).toBe('script');
        if (action?.type === 'script') expect(action.commands.some(command => command.type === 'giveItem')).toBe(true);
      } else expect(action).not.toBeNull();
      press.mockRestore();
    }
  });

  it('buys Fresh Water from a roof machine, gives it to the Route 7 guard, then walks through', async () => {
    await world('CeladonMartRoof', 10, 2, [mon()]);
    host.player.direction = 'up';
    const pulseA = (): GameButton[] => frameNow() % 8 < 4 ? ['a'] : [];
    until(() => Boolean(getActiveScript()), pulseA, 1000);
    until(() => host.bag.getCount('FRESH_WATER') === 1 && !getActiveScript(), pulseA, 12000);
    expect(host.bag.getCount('FRESH_WATER')).toBe(1);

    await world('Route7Gate', 2, 3, []);
    host.player.direction = 'right';
    await step('right');
    until(() => isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK) && !getActiveScript() && host.state === 'overworld', pulseA, 5000);
    expect([host.bag.getCount('FRESH_WATER'), isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)]).toEqual([0, true]);
    await step('right');
    await step('right');
    expect(host.gameMap.mapData?.name).toBe('Route7');
  });

  it('saves and reloads all four Celadon gift flags', async () => {
    const flags = ['GOT_TM18', 'GOT_TM13', 'GOT_TM48', 'GOT_TM49'];
    restoreFlags(flags);
    host.writeSave();
    host.reset();
    await host.loadSavedGame();
    expect(flags.map(flag => hasFlag(flag))).toEqual([true, true, true, true]);
  });
});
