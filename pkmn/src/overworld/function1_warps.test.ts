import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Blockset, Direction, MapData } from '../core';
import { mon, host, loadMainBattleRig, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { GameMap } from './map';
import { handleStepComplete } from './overworld_controller';
import { setKey, updateInput } from '../input';
import { updateSprites } from './sprites';
import { getStatusFlags1, restoreStatusFlags1, setStatusFlag1 } from '../events';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK } from '../story/saffron_gate';

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

function blocksetFile(tileset: string): string {
  if (tileset === 'REDS_HOUSE_1' || tileset === 'REDS_HOUSE_2') return 'reds_house';
  if (tileset === 'MART' || tileset === 'POKECENTER') return 'pokecenter';
  if (tileset === 'DOJO' || tileset === 'GYM') return 'gym';
  if (tileset === 'FOREST_GATE' || tileset === 'MUSEUM' || tileset === 'GATE') return 'gate';
  return tileset.toLowerCase();
}

beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);

async function enterBuilding(cityX: number, cityY: number, expectedMap: string): Promise<void> {
  await world('VermilionCity', cityX, cityY, [mon(25, 100)]);
  host.player.direction = 'up';
  for (let frame = 0; frame < 600 && (host.gameMap.mapData?.name !== expectedMap || host.state !== 'overworld'); frame++) {
    tick(host.gameMap.mapData?.name === 'VermilionCity' ? ['up'] : []);
    await Promise.resolve();
  }
  expect(host.gameMap.mapData?.name).toBe(expectedMap);
  expect(host.state).toBe('overworld');
}

async function walkUntil(done: () => boolean, direction: Direction, limit = 300): Promise<boolean> {
  let collided = false;
  for (let frame = 0; frame < limit && !done() && host.state === 'overworld'; frame++) {
    tick([direction]);
    collided ||= host.player.justCollided;
    await Promise.resolve();
  }
  return collided;
}

describe('ExtraWarpCheck function 1 (IsPlayerFacingEdgeOfMap)', () => {
  it('selects function 1 for indoor maps while preserving function 2 tilesets and D-phase map exceptions', async () => {
    await host.gameMap.load('VermilionGym');
    expect([host.gameMap.usesFunction1WarpCheck(), host.gameMap.usesExtraWarpCheck()]).toEqual([true, false]);
    await host.gameMap.load('VermilionCity');
    expect(host.gameMap.usesFunction1WarpCheck()).toBe(false);

    const map = host.gameMap;
    const original = map.mapData!;
    for (const name of ['RocketHideoutB1F', 'RocketHideoutB2F', 'RocketHideoutB4F', 'RockTunnel1F']) {
      map.mapData = { ...original, name, tileset: 'CAVERN' };
      expect([map.usesFunction1WarpCheck(), map.usesFunction2CarpetCheck(), map.usesExtraWarpCheck()], name)
        .toEqual([false, ['RocketHideoutB1F', 'RocketHideoutB2F', 'RocketHideoutB4F', 'RockTunnel1F'].includes(name), false]);
    }
    map.mapData = { ...original, name: 'SSAnne3F', tileset: 'SHIP' };
    expect([map.usesFunction1WarpCheck(), map.usesFunction2CarpetCheck(), map.usesExtraWarpCheck()]).toEqual([true, true, true]);
  });

  it('keeps function 2 separate from the ship standing-warp bit and checks B1F carpet tiles', async () => {
    await host.gameMap.load('RocketHideoutB1F');
    expect([host.gameMap.usesFunction1WarpCheck(), host.gameMap.usesFunction2CarpetCheck(), host.gameMap.usesExtraWarpCheck()])
      .toEqual([false, true, false]);
    const warps = host.gameMap.mapData!.warps;
    const directions = ['down', 'up', 'left', 'right'] as const;
    const expectedOpenSides = warps.map(() => [true, true, false, false]);
    const actualOpenSides = warps.map(warp => directions.map(direction =>
      host.gameMap.isExtraWarpTileInFrontOfPlayer(warp.x * 2, warp.y * 2, direction)));
    expect(actualOpenSides).toEqual(expectedOpenSides); // WarpTileListPointers: down/up include tile $01; left/right do not.

    // The tile inspected by _GetTileAndCoordsInFrontOfPlayer differs by facing.
    // Pin the ROM tile and the resulting carry for every facing at all five warp entries.
    const expectedFrontTiles = [
      [0x01, 0x01, 0x01, 0x01], [0x01, 0x01, 0x01, 0x01],
      [0x33, 0x01, 0x2b, 0x52], [0x01, 0x01, 0x01, 0x01],
      [0x33, 0x01, 0x42, 0x3b],
    ];
    for (const [index, warp] of warps.entries()) {
      const x = warp.x * 2, y = warp.y * 2;
      const frontTiles = directions.map(direction => {
        const [frontX, frontY] = direction === 'down' ? [x, y + 3] : direction === 'up' ? [x, y - 1]
          : direction === 'left' ? [x - 2, y + 1] : [x + 2, y + 1];
        return host.gameMap.getTileAt(frontX, frontY);
      });
      expect(frontTiles, `B1F warp ${index + 1}`).toEqual(expectedFrontTiles[index]);
    }
  });

  it('uses B4F function 2 on every stair and elevator warp, with the ROM open carpet sides', async () => {
    await host.gameMap.load('RocketHideoutB4F');
    expect([host.gameMap.usesFunction1WarpCheck(), host.gameMap.usesFunction2CarpetCheck(), host.gameMap.usesExtraWarpCheck()])
      .toEqual([false, true, false]);
    const warps = host.gameMap.mapData!.warps;
    expect(warps.map(warp => [warp.x, warp.y])).toEqual([[19, 10], [24, 15], [25, 15]]);
    const directions = ['down', 'up', 'left', 'right'] as const;
    const actualOpenSides = warps.map(warp => directions.map(direction =>
      host.gameMap.isExtraWarpTileInFrontOfPlayer(warp.x * 2, warp.y * 2, direction)));
    expect(actualOpenSides).toEqual(Array.from({ length: 3 }, () => [true, true, false, false]));
    expect(warps.map(warp => directions.map(direction => {
      const [x, y] = direction === 'down' ? [warp.x * 2, warp.y * 2 + 3]
        : direction === 'up' ? [warp.x * 2, warp.y * 2 - 1]
          : direction === 'left' ? [warp.x * 2 - 2, warp.y * 2 + 1]
            : [warp.x * 2 + 2, warp.y * 2 + 1];
      return host.gameMap.getTileAt(x, y);
    }))).toEqual([
      [0x01, 0x01, 0x01, 0x01],
      [0x33, 0x01, 0x2b, 0x52],
      [0x33, 0x01, 0x42, 0x3b],
    ]);
  });

  it('matches the four outward edge checks in step coordinates', async () => {
    await host.gameMap.load('Route2Gate');
    const map = host.gameMap;
    expect(map.usesFunction1WarpCheck()).toBe(true);
    expect([
      map.isFacingOutOfMap(8, 0, 'up'),
      map.isFacingOutOfMap(8, map.height * 4 - 2, 'down'),
      map.isFacingOutOfMap(0, 8, 'left'),
      map.isFacingOutOfMap(map.width * 4 - 2, 8, 'right'),
    ]).toEqual([true, true, true, true]);
    expect(map.isFacingOutOfMap(8, 0, 'down')).toBe(false);
    expect(map.isFacingOutOfMap(8, 2, 'up')).toBe(false);
  });

  it('every extracted function-1 warp is instant or lies on an edge', async () => {
    const mapFiles = readdirSync('data/maps').filter(file => file.endsWith('.json'));
    for (const file of mapFiles) {
      const data = readJson<MapData>(`data/maps/${file}`);
      const gameMap = new GameMap();
      gameMap.mapData = data;
      gameMap.blockset = readJson<Blockset>(`data/blockset_${blocksetFile(data.tileset)}.json`);
      if (!gameMap.usesFunction1WarpCheck()) continue;
      for (const warp of data.warps) {
        if (data.name === 'SilphCo1F' && warp.x === 16 && warp.y === 10) continue; // ROM warp 5 is not on a $01 tile, so it never fires.
        if (data.name === 'SilphCo11F' && warp.x === 5 && warp.y === 5) continue; // The Saffron warp is not on a $01 tile, so it never fires.
        const edge = warp.x === 0 || warp.y === 0
          || warp.x === data.width * 2 - 1 || warp.y === data.height * 2 - 1;
        expect(edge || gameMap.isInstantWarpTile(warp.x * 2, warp.y * 2), `${data.name} warp ${warp.x},${warp.y}`).toBe(true);
      }
    }
  });
});

describe('indoor doormats', () => {
  it.each([
    [11, 4, 'VermilionPokecenter'],
    [23, 14, 'VermilionMart'],
    [23, 20, 'VermilionPidgeyHouse'],
    [12, 20, 'VermilionGym'],
  ] as const)('a side bump into Pikachu on the %s entrance mat stays inside', async (x, y, mapName) => {
    await enterBuilding(x, y, mapName);
    // Re-enter the mat after the automatic arrival step, then create the live
    // Pikachu collision in front of it as the player does in the room.
    const mat = host.gameMap.mapData!.warps.find(w => w.destMap === 'VermilionCity')!;
    host.player.setTilePosition(mat.x * 2, mat.y * 2);
    host.player.direction = 'up';
    host.ow.doorExitStep = false;
    host.ow.justWarped = false;
    host.ow.standingOnWarp = true;
    for (let frame = 0; frame < 20; frame++) tick(); // settle at the mat before turning into Pikachu
    host.pikachuFollower.spawn(host.player.x, host.player.y, 'left'); // one step to the player's right
    host.pikachuFollower.visible = true;
    host.pikachuFollower.clearBuffer();
    updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
    expect([host.pikachuFollower.x, host.pikachuFollower.y, host.pikachuFollower.imageVisible])
      .toEqual([host.player.x + 16, host.player.y, true]);
    let collided = false;
    let collidedOnWarp = false;
    for (let frame = 0; frame < 100; frame++) {
      tick(['right']);
      collided ||= host.player.justCollided;
      collidedOnWarp ||= host.player.justCollided && !!host.gameMap.getWarpAt(host.player.tileX, host.player.tileY);
      await Promise.resolve();
    }
    expect(collided).toBe(true);
    expect(collidedOnWarp).toBe(true);
    expect(host.gameMap.mapData?.name).toBe(mapName);
  });

  it('walks between the Gym mats and exits on the held DOWN step without a bump', async () => {
    await world('VermilionGym', 4, 17);
    host.player.direction = 'right';
    await walkUntil(() => host.player.mapStepX === 5, 'right');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionGym', 5, 17]);
    await walkUntil(() => host.player.mapStepX === 4, 'left');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionGym', 4, 17]);

    await walkUntil(() => host.player.mapStepY === 16, 'up');
    let bumped = false;
    for (let frame = 0; frame < 180 && host.gameMap.mapData?.name === 'VermilionGym'; frame++) {
      tick(['down']);
      bumped ||= host.player.justCollided;
      await Promise.resolve();
    }
    expect(host.gameMap.mapData?.name).toBe('VermilionCity');
    expect(bumped).toBe(false);
  });

  it('the held-step exit leaves the ships\' carried warp bit unset', async () => {
    await world('VermilionGym', 4, 17);
    host.player.direction = 'down';
    host.player.stepWasSimulated = false;
    host.ow.justWarped = false;
    host.ow.warpStandingBit = null;
    setKey('down', true); updateInput();
    try {
      expect(handleStepComplete(host.overworldDeps(), host.ow, false)).toMatchObject({ type: 'warp' });
      expect(host.ow.warpStandingBit).toBeNull();
    } finally { setKey('down', false); updateInput(); }
  });

  it('a DOWN press from a landing mat leaves through the collision path', async () => {
    await world('VermilionGym', 4, 17);
    host.player.direction = 'down';
    for (let frame = 0; frame < 180 && host.gameMap.mapData?.name === 'VermilionGym'; frame++) {
      tick(['down']);
      await Promise.resolve();
    }
    expect(host.gameMap.mapData?.name).toBe('VermilionCity');
  });

  it('a step that ends on the mat with no held direction waits for the later collision', async () => {
    await world('VermilionGym', 4, 16);
    let started = false;
    for (let frame = 0; frame < 40 && !started; frame++) {
      tick(['down']);
      started = host.player.justStartedStep;
    }
    expect(started).toBe(true);
    for (let frame = 0; frame < 40 && (host.player.isMoving || host.player.mapStepY !== 17); frame++) {
      tick();
      await Promise.resolve();
    }
    expect([host.gameMap.mapData?.name, host.player.mapStepY, host.ow.standingOnWarp]).toEqual(['VermilionGym', 17, true]);
  });

  it('a simulated step onto an indoor mat does not trigger the warp', async () => {
    await world('VermilionGym', 4, 16);
    host.player.simulatedPass('down', false, () => {}, host.gameMap, host.overworldDeps().npcs);
    for (let pass = 0; pass < 7; pass++) host.player.simulatedPass(null, false, () => {}, host.gameMap, host.overworldDeps().npcs);
    expect(host.player.stepWasSimulated).toBe(true);
    expect(handleStepComplete(host.overworldDeps(), host.ow, true)).toBeNull();
    expect([host.gameMap.mapData?.name, host.player.mapStepY, host.ow.standingOnWarp]).toEqual(['VermilionGym', 17, true]);
  });
});

describe('top and bottom Saffron gate warps', () => {
  it.each([
    ['Route5Gate', 'up', 'Route5'], ['Route5Gate', 'down', 'Route5'],
    ['Route6Gate', 'up', 'Route6'], ['Route6Gate', 'down', 'Route6'],
  ] as const)('%s leaves through its outward %s edge', async (gate, direction, route) => {
    await world(gate, 3, 3, []);
    const statusFlags = getStatusFlags1();
    try {
      setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK); // keep the guard's own trigger from interrupting the traversal
      host.player.direction = direction;
      for (let frame = 0; frame < 500 && (host.gameMap.mapData?.name === gate || host.state !== 'overworld'); frame++) {
        tick([direction]); await Promise.resolve();
      }
      expect(host.gameMap.mapData?.name).toBe(route);
    } finally {
      restoreStatusFlags1(statusFlags);
    }
  });
});
