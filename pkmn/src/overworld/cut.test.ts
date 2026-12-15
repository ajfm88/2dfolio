import { describe, expect, it } from 'vitest';
import { GameMap } from './map';
import { getCutTileInFront, replaceFacedCutBlock } from './cut';
import { canCutTile } from '../menus/field_move_menu';
import type { CutData } from '../rom/extractors/cut_tree_blocks';
import type { MapData } from '../core';
import { readFileSync } from 'node:fs';

const data: CutData = {
  swaps: [[0x32, 0x6d], [0x33, 0x6c], [0x34, 0x6f], [0x35, 0x4c], [0x60, 0x6e],
    [0x0b, 0x0a], [0x3c, 0x35], [0x3f, 0x35], [0x3d, 0x36]].map(([from, to]) => ({ from, to })),
  offsets: [{ x: 8, y: 36 }, { x: 8, y: 4 }, { x: -8, y: 20 }, { x: 24, y: 20 }],
};
function map(block: number): GameMap {
  const result = new GameMap();
  result.mapData = { name: 'Test', tileset: 'OVERWORLD', width: 2, height: 2,
    blocks: [block, 1, 1, 1], borderBlock: 0, connections: [], warps: [], signs: [], npcs: [] } as MapData;
  result.blockset = Array.from({ length: 128 }, (_, id) => Array(16).fill(id));
  return result;
}

describe('Cut block replacement', () => {
  it.each(data.swaps)('replaces cartridge block $%s with $%s without writing cached blocks', ({ from, to }) => {
    const world = map(from), cached = world.mapData!.blocks.slice();
    expect(replaceFacedCutBlock(world, 2, 2, data)).toBe(true);
    expect(world.getBlock(0, 0)).toBe(to);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) expect(world.getTileAt(x, y)).toBe(to);
    expect(world.mapData!.blocks).toEqual(cached);
  });
  it('leaves an unlisted block alone while the animation may still run', () => {
    const world = map(0x20);
    expect(replaceFacedCutBlock(world, 2, 2, data)).toBe(false);
    expect(world.getBlock(0, 0)).toBe(0x20);
  });
  it.each([
    ['down', 4, 2], ['down', 6, 2], ['up', 4, 8], ['up', 6, 8],
    ['left', 8, 4], ['left', 8, 6], ['right', 2, 4], ['right', 2, 6],
  ] as const)('uses the faced block for %s from player tile (%i,%i)', (direction, px, py) => {
    const world = map(1);
    world.mapData!.width = 3; world.mapData!.height = 3;
    world.mapData!.blocks = [1, 1, 1, 1, 0x32, 1, 1, 1, 1];
    const facedTx = px + (direction === 'right' ? 2 : direction === 'left' ? -2 : 0);
    const facedTy = py + (direction === 'down' ? 2 : direction === 'up' ? -2 : 0);
    expect(replaceFacedCutBlock(world, facedTx, facedTy + 1, data)).toBe(true);
    expect(world.getBlock(1, 1)).toBe(0x6d);
    expect(world.getBlock(0, 1)).toBe(1);
  });
  it('uses a connected block without changing its cached map data', () => {
    const world = map(1);
    const connected = { name: 'North', tileset: 'OVERWORLD', width: 2, height: 1,
      blocks: [0x32, 1], borderBlock: 0, connections: [], warps: [], signs: [], npcs: [] } as MapData;
    Reflect.set(world, 'connectedMaps', [{ direction: 'north', offset: 0, mapData: connected, blockset: world.blockset }]);
    expect(world.getBlock(0, -1)).toBe(0x32);
    expect(replaceFacedCutBlock(world, 1, -1, data)).toBe(true);
    expect(world.getBlock(0, -1)).toBe(0x6d);
    expect(world.getTileAt(1, -1)).toBe(0x6d);
    expect(connected.blocks[0]).toBe(0x32);
    world.clearReplacedBlocks();
    expect(world.getBlock(0, -1)).toBe(0x32);
  });
  it('clears only the per-load replacements', () => {
    const world = map(0x32);
    replaceFacedCutBlock(world, 1, 1, data);
    world.clearReplacedBlocks();
    expect(world.getTileAt(1, 1)).toBe(0x32);
  });
  it('accepts a GYM $50 tree when its block is listed, without using DOJO', () => {
    const gym = map(0x32);
    gym.mapData!.tileset = 'GYM';
    gym.blockset![0x32][0] = 0x50;
    expect(canCutTile(gym.mapData!.tileset, gym.getTileAt(0, 0))).toBe(true);
    expect(replaceFacedCutBlock(gym, 0, 0, data)).toBe(true);
    expect(gym.getBlock(0, 0)).toBe(0x6d);
    expect(canCutTile('DOJO', 0x50)).toBe(false);
  });
});

describe('Cut on the committed maps', () => {
  const blockset = JSON.parse(readFileSync('data/blockset_overworld.json', 'utf8')) as number[][];
  const collision = JSON.parse(readFileSync('data/collision_tiles.json', 'utf8')) as Record<string, number[]>;
  const loaded = (name: string) => {
    const result = new GameMap();
    result.mapData = JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
    result.blockset = blockset;
    result.collisionTiles = new Set(collision.Overworld);
    return result;
  };
  it.each([
    ['ViridianCity', 14, 4], ['ViridianCity', 8, 22],
    ['Route2', 5, 10], ['Route2', 15, 22], ['Route2', 5, 38], ['Route2', 12, 52],
    ['Route2', 12, 60], ['Route2', 12, 68], ['PewterCity', 26, 4],
    ['CeruleanCity', 19, 28], ['Route9', 5, 8], ['Route25', 26, 3], ['VermilionCity', 15, 18],
  ] as const)('%s tree (%i,%i) becomes walkable without changing cached JSON', (name, x, y) => {
    const world = loaded(name), before = world.mapData!.blocks.slice();
    const tx = 2 * x, ty = 2 * y;
    expect(world.getTileAt(tx, ty + 1)).toBe(0x3d);
    const neighbour = [[tx, ty - 2, 'down'], [tx, ty + 2, 'up'],
      [tx - 2, ty, 'right'], [tx + 2, ty, 'left']] as const;
    const stand = neighbour.find(([sx, sy]) => world.isWalkable(sx, sy));
    expect(stand).toBeDefined();
    const [sx, sy, direction] = stand!;
    const facedTx = sx + (direction === 'right' ? 2 : direction === 'left' ? -2 : 0);
    const facedTy = sy + (direction === 'down' ? 2 : direction === 'up' ? -2 : 0);
    expect(replaceFacedCutBlock(world, facedTx, facedTy + 1, data)).toBe(true);
    expect(world.isWalkable(tx, ty)).toBe(true);
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++)
      expect(world.getTileAt(tx + dx, ty + dy)).not.toBe(0x3d);
    expect(world.mapData!.blocks).toEqual(before);
  });
  it.each([
    ['ViridianCity', 14, 4], ['ViridianCity', 8, 22],
    ['Route2', 5, 10], ['Route2', 15, 22], ['Route2', 5, 38], ['Route2', 12, 52],
    ['Route2', 12, 60], ['Route2', 12, 68], ['PewterCity', 26, 4],
    ['CeruleanCity', 19, 28], ['Route9', 5, 8], ['Route25', 26, 3], ['VermilionCity', 15, 18],
  ] as const)('%s tree (%i,%i) has a cuttable front tile from every walkable neighbour', (name, x, y) => {
    const world = loaded(name), tx = x * 2, ty = y * 2;
    const neighbours = [[tx, ty - 2, 'down'], [tx, ty + 2, 'up'],
      [tx - 2, ty, 'right'], [tx + 2, ty, 'left']] as const;
    const walkable = neighbours.filter(([sx, sy]) => world.isWalkable(sx, sy));
    expect(walkable.length).toBeGreaterThan(0);
    for (const [sx, sy, direction] of walkable) {
      const facing = { tx: sx + (direction === 'right' ? 2 : direction === 'left' ? -2 : 0),
        ty: sy + (direction === 'down' ? 2 : direction === 'up' ? -2 : 0) };
      expect(canCutTile(world.mapData!.tileset, getCutTileInFront(world, facing)),
        `${name} (${x},${y}) from ${direction}`).toBe(true);
    }
  });
  it('cuts a whole grass block, so the patch no longer triggers wild grass', () => {
    const world = loaded('Route1');
    let found: [number, number] | null = null;
    for (let y = 0; y < world.heightTiles && !found; y++) for (let x = 0; x < world.widthTiles && !found; x++)
      if (world.getTileAt(x, y) === 0x52 && world.getBlock(Math.floor(x / 4), Math.floor(y / 4)) === 0x0b) found = [x, y];
    expect(found).not.toBeNull();
    const [tx, ty] = found!;
    expect(replaceFacedCutBlock(world, tx, ty, data)).toBe(true);
    const bx = Math.floor(tx / 4), by = Math.floor(ty / 4);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++)
      expect(world.getTileAt(bx * 4 + x, by * 4 + y)).toBe(blockset[0x0a][y * 4 + x]);
    expect(world.isGrassTile(tx, ty - 1)).toBe(false);
  });
  it('cuts Route 1 grass across Pallet north edge only in the current loaded view', () => {
    const pallet = loaded('PalletTown');
    const route = loaded('Route1');
    Reflect.set(pallet, 'connectedMaps', [{ direction: 'north', offset: 0,
      mapData: route.mapData, blockset }]);
    const before = route.mapData!.blocks.slice();
    expect(pallet.getTileAt(20, -1)).toBe(0x52);
    expect(replaceFacedCutBlock(pallet, 20, -1, data)).toBe(true);
    expect(pallet.getTileAt(20, -1)).not.toBe(0x52);
    expect(route.mapData!.blocks).toEqual(before);
    expect(route.getTileAt(20, route.heightTiles - 1)).toBe(0x52);
    pallet.clearReplacedBlocks();
    expect(pallet.getTileAt(20, -1)).toBe(0x52);
  });
});
