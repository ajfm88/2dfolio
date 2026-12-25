import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../core/types';
import { getMapPalette } from '../renderer/palettes';
import { EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { TEXT_POINTER_TABLES } from '../rom/text_program_symbols';

const DATA = resolve(__dirname, '../../data');
function json<T>(path: string): T { return JSON.parse(readFileSync(resolve(DATA, path), 'utf8')) as T; }
const map = (name: string) => json<MapData>(`maps/${name}.json`);

function collisionReachableFromRoute16South(): Set<string> {
  const route16 = map('Route16'), route17 = map('Route17');
  const blockset = json<number[][]>('blockset_overworld.json');
  const passable = new Set(json<{ Overworld: number[] }>('collision_tiles.json').Overworld);
  const canStand = (m: MapData, x: number, y: number): boolean => {
    const width = m.width * 2, height = m.height * 2;
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const tileX = x * 2, tileY = y * 2 + 1;
    const block = m.blocks[Math.floor(tileY / 4) * m.width + Math.floor(tileX / 4)]!;
    const tile = blockset[block]![((tileY % 4) * 4) + (tileX % 4)]!;
    return passable.has(tile);
  };
  const starts = new Set(Array.from({ length: route17.width * 2 }, (_, x) => x)
    .filter(x => canStand(route16, x, route16.height * 2 - 1) && canStand(route17, x, 0))
    .map(x => `${x},0`));
  const blocked = new Set(route17.npcs.map(npc => `${npc.x},${npc.y}`));
  const seen = new Set(starts), queue = [...starts].map(key => key.split(',').map(Number) as [number, number]);
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (seen.has(key) || blocked.has(key) || !canStand(route17, nx, ny)) continue;
      seen.add(key); queue.push([nx, ny]);
    }
  }
  expect([...starts].map(key => Number(key.split(',')[0]))).toEqual([1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 13]);
  return seen;
}

describe('F1 checkpoint-04 Route 17 extraction', () => {
  it('extracts Route 17 between Route 16 north and Route 18 south', () => {
    expect(EXTRACTABLE_MAPS.Route17).toBe(0x1c);
    expect(map('Route16').connections).toContainEqual({ direction: 'south', mapName: 'Route17', offset: 0 });
    expect(map('Route17')).toMatchObject({ width: 10, height: 72, tileset: 'OVERWORLD', connections: [
      { direction: 'north', mapName: 'Route16', offset: 0 },
      { direction: 'south', mapName: 'Route18', offset: 0 },
    ] });
    expect(map('Route18').connections).toContainEqual({ direction: 'north', mapName: 'Route17', offset: 0 });
    expect(getMapPalette('Route17')).toBe('ROUTE');
  });

  it('extracts all ten trainer headers, six signs and five hidden items at their ROM squares', () => {
    const route = map('Route17');
    expect(route.npcs.map(npc => [npc.objectId, npc.x, npc.y, npc.trainerClass, npc.trainerParty, npc.sightRange]))
      .toEqual([
        [1, 12, 19, 'CUE_BALL', 3, 3], [2, 11, 16, 'CUE_BALL', 4, 4], [3, 4, 18, 'BIKER', 7, 4],
        [4, 7, 32, 'BIKER', 8, 4], [5, 14, 34, 'BIKER', 9, 3], [6, 17, 58, 'CUE_BALL', 5, 2],
        [7, 2, 68, 'CUE_BALL', 6, 4], [8, 14, 98, 'CUE_BALL', 7, 2], [9, 5, 98, 'BIKER', 10, 3],
        [10, 10, 118, 'BIKER', 11, 4],
      ]);
    expect(route.signs.map(sign => [sign.textId, sign.x, sign.y])).toEqual([
      [11, 9, 51], [12, 9, 63], [13, 9, 75], [14, 9, 87], [15, 9, 111], [16, 9, 141],
    ]);
    expect(route.hiddenEvents).toEqual([
      { x: 15, y: 14, item: 'RARE_CANDY', flag: 'HIDDEN_ITEM_ROUTE_17_RARE_CANDY' },
      { x: 8, y: 45, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_ROUTE_17_FULL_RESTORE' },
      { x: 17, y: 72, item: 'PP_UP', flag: 'HIDDEN_ITEM_ROUTE_17_PP_UP' },
      { x: 4, y: 91, item: 'MAX_REVIVE', flag: 'HIDDEN_ITEM_ROUTE_17_MAX_REVIVE' },
      { x: 8, y: 121, item: 'MAX_ELIXER', flag: 'HIDDEN_ITEM_ROUTE_17_MAX_ELIXER' },
    ]);
  });

  it('extracts the sixteen text pointers, Route 17 sign text and the grass table', () => {
    const route = map('Route17');
    const programs = json<{ textPointers: Record<string, { call: string; program?: string }[]>; programs: Record<string, unknown[]> }>('text_programs.json');
    expect(MAP_TEXT_PTRS.Route17).toMatchObject({ bank: 0x15, count: 16 });
    expect(TEXT_POINTER_TABLES).toContainEqual(['Route17_TextPointers', 0x15, 0x5ba7, 16]);
    expect(programs.textPointers.Route17_TextPointers).toHaveLength(16);
    expect(route.signs.map(sign => sign.text.replace(/\f/g, '\n'))).toEqual([
      'It\'s a notice!\nWatch out for\ndiscarded items!',
      'TRAINER TIPS\nAll POKéMON are\nunique.\nEven POKéMON of\nthe same type and\nlevel grow at\ndifferent rates.',
      'TRAINER TIPS\nPress the A or B\nButton to stay in\nplace while on a\nslope.',
      'ROUTE 17\nCELADON CITY -\nFUCHSIA CITY',
      'It\'s a notice!\nDon\'t throw the\ngame, throw POKé\nBALLs instead!',
      'CYCLING ROAD\nSlope ends here!',
    ]);
    expect(route.signs.map(sign => [...sign.text].filter(char => char === '\f').length)).toEqual([1, 2, 1, 0, 1, 0]);
    expect(programs.programs._Route17Biker10BattleText).toBeDefined();
    expect(json<{ grassRate: number; grass: { level: number; pokemon: string }[]; waterRate: number; water: unknown[] }>('wild/Route17.json'))
      .toEqual({
        grassRate: 25,
        waterRate: 0,
        water: [],
        grass: [
          { level: 26, pokemon: 'DODUO' }, { level: 27, pokemon: 'FEAROW' }, { level: 27, pokemon: 'DODUO' },
          { level: 28, pokemon: 'DODUO' }, { level: 28, pokemon: 'PONYTA' }, { level: 30, pokemon: 'PONYTA' },
          { level: 29, pokemon: 'FEAROW' }, { level: 28, pokemon: 'DODUO' }, { level: 32, pokemon: 'PONYTA' },
          { level: 29, pokemon: 'DODRIO' },
        ],
      });
  });

  it('reaches every trainer, sign and hidden item approach square from Route 16 south', () => {
    const seen = collisionReachableFromRoute16South();
    expect(seen.size).toBe(1662);
    const trainerSightSquares = [[11, 19], [12, 16], [4, 17], [6, 32], [15, 34], [16, 58], [3, 68], [15, 98], [4, 98], [10, 119]];
    const signApproaches = [[9, 50], [9, 62], [9, 74], [9, 86], [9, 110], [9, 140]];
    const itemApproaches = [[15, 13], [8, 44], [17, 71], [4, 90], [8, 120]];
    for (const [kind, squares] of [['trainer sight', trainerSightSquares], ['sign', signApproaches], ['hidden item', itemApproaches]] as const) {
      for (const [x, y] of squares) expect(seen.has(`${x},${y}`), `${kind} at ${x},${y}`).toBe(true);
    }
  });
});
