import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { host, loadMainBattleRig, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import * as audio from '../audio';
import { TRAINER_MAPS } from './map_trainers';

// Note 249 (Pallet's south edge): Route 21's first rows are the strip below Pallet Town (offset 0), no Route 21 sprite
// draws from Pallet, the player cannot walk onto Route 21 from Pallet's bottom row, and Route 1 <-> Pallet Town still
// crosses both ways. The map data comes from data/; the walks drive the live overworld through the rig.
const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => { host.reset(); vi.restoreAllMocks(); });

// world(map, x, y) takes step coordinates: one step is two tiles, so tile (4, 34) is world(map, 2, 17).
const settle = () => new Promise<void>(resolve => setTimeout(resolve, 0));

/** Hold one direction until the map name changes. A connection's load is async (main.ts connectToMap), so the loop
 *  waits for the overworld state again before its next input. Returns the map name afterwards. */
async function holdUntilMapChanges(dir: 'up' | 'down', from: string, limit = 200): Promise<string | undefined> {
  for (let i = 0; i < limit && host.gameMap.mapData?.name === from; i++) {
    tick([dir]);
    for (let j = 0; j < 50 && host.state !== 'overworld'; j++) await settle();
  }
  return host.gameMap.mapData?.name;
}

/** Hold one direction for a fixed number of frames. */
function holdFrames(dir: 'up' | 'down' | 'right', frames: number): void {
  for (let i = 0; i < frames; i++) tick([dir]);
}

describe('Route 21 wiring (note 249)', () => {
  it('is a trainer map, so its nine trainers can engage', () => {
    expect(TRAINER_MAPS.has('Route21')).toBe(true);
  });

  it('plays routes3 when Route 21 is loaded (MAP_MUSIC)', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await world('Route21', 1, 1, []);
    tick();
    expect(music.mock.calls.map(c => c[0])).toContain('routes3');
  });
});

describe('Pallet Town south edge (note 249)', () => {
  it('draws Route 21 row 0 as the strip below Pallet Town, at offset 0', async () => {
    const width = map('PalletTown').width * 4;   // blocks to tiles: 40
    const below = map('PalletTown').height * 4;   // the first row past Pallet's 36 tile rows
    await world('Route21', 0, 0, []);
    const route21Row0 = Array.from({ length: width }, (_, x) => host.gameMap.getTileAt(x, 0));
    resetMainBattleRig();
    await world('PalletTown', 0, 0, []);
    const strip = Array.from({ length: width }, (_, x) => host.gameMap.getTileAt(x, below));
    expect(strip).toEqual(route21Row0);
    // The sea that makes the edge impassable (tiles 42 and 43) sits under Pallet's standable columns 4 to 7.
    expect(strip.slice(4, 8)).toEqual([42, 43, 42, 43]);
  });

  it('draws none of Route 21\'s sprites from Pallet Town', async () => {
    await world('PalletTown', 2, 17, []);
    const ids = host.overworldDeps().npcs.map(npc => npc.data.id);
    expect(ids).toEqual(map('PalletTown').npcs.map(npc => npc.id));
    const route21Ids = map('Route21').npcs.map(npc => npc.id);
    expect(ids.filter(id => route21Ids.includes(id))).toEqual([]);
  });

  it('lets the player walk along the bottom row and stop at the water, not walk onto Route 21', async () => {
    // Pallet's row 35 is standable at x = 4 to 7 (tile 44). Holding right walks from x = 4 to x = 6 and the water at
    // x = 8 stops it.
    await world('PalletTown', 2, 17, []);
    holdFrames('right', 60);
    expect([host.player.tileX, host.player.tileY]).toEqual([6, 34]);
  });

  it('cannot be crossed downward from its bottom row', async () => {
    for (const x of [4, 6]) {
      await world('PalletTown', x / 2, 17, []);
      expect([host.player.tileX, host.player.tileY], `start x=${x}`).toEqual([x, 34]);
      holdFrames('down', 60);
      expect(host.gameMap.mapData?.name, `x=${x}`).toBe('PalletTown');
      expect([host.player.tileX, host.player.tileY], `x=${x}`).toEqual([x, 34]);
      resetMainBattleRig();
    }
  });

  it('still crosses Route 1 and Pallet Town both ways, at offset 0', async () => {
    await world('PalletTown', 2, 1, []);
    expect(await holdUntilMapChanges('up', 'PalletTown')).toBe('Route1');
    expect(host.player.tileX).toBe(4);
    expect(await holdUntilMapChanges('down', 'Route1')).toBe('PalletTown');
    expect(host.player.tileX).toBe(4);
  });
});
