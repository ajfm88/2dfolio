import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { DUNGEON_WARPS } from './dungeon_warp';

// H1 checkpoint-02b (notes/414 §14.5, item 1): the twelve rows of DungeonWarpList and DungeonWarpData, against the
// cartridge when refs/ is there, and as literals always.

/** Destination map, the index the hole was used with, and the landing square, in steps. */
const LITERAL: readonly (readonly [string, number, number, number])[] = [
  ['SeafoamIslandsB1F', 1, 18, 7], ['SeafoamIslandsB1F', 2, 23, 7],
  ['SeafoamIslandsB2F', 1, 19, 7], ['SeafoamIslandsB2F', 2, 22, 7],
  ['SeafoamIslandsB3F', 1, 18, 7], ['SeafoamIslandsB3F', 2, 19, 7],
  ['SeafoamIslandsB4F', 1, 4, 14], ['SeafoamIslandsB4F', 2, 5, 14],
  ['VictoryRoad2F', 2, 22, 16],
  ['PokemonMansion1F', 1, 16, 14], ['PokemonMansion1F', 2, 16, 14],
  ['PokemonMansion2F', 3, 18, 14],
];

/** pret's constant as our map name: SEAFOAM_ISLANDS_B1F -> SeafoamIslandsB1F, VICTORY_ROAD_2F -> VictoryRoad2F. */
function mapName(constant: string): string {
  return constant.split('_').map(part => /\d/.test(part) ? part : part[0] + part.slice(1).toLowerCase()).join('');
}

it('the table is the twelve rows of DungeonWarpList and DungeonWarpData, in the cartridge\'s order', () => {
  expect(DUNGEON_WARPS.map(row => [row.destMap, row.which, row.x, row.y])).toEqual(LITERAL);
  const asm = resolve(__dirname, '../../../refs/pokeyellow/data/maps/special_warps.asm');
  if (!existsSync(asm)) return;
  const text = readFileSync(asm, 'utf8');
  const listStart = text.indexOf('DungeonWarpList:');
  const list = text.slice(listStart, text.indexOf('db -1', listStart));
  const dataStart = text.indexOf('DungeonWarpData:');
  const data = text.slice(dataStart, text.indexOf('MACRO', dataStart)); // up to the next table's macro
  const fromListing = [...list.matchAll(/db\s+(\w+),\s*(\d+)/g)].map(match => [mapName(match[1]!), Number(match[2])]);
  const fromData = [...data.matchAll(/fly_warp\s+(\w+),\s*(\d+),\s*(\d+)/g)]
    .map(match => [mapName(match[1]!), Number(match[2]), Number(match[3])]);
  expect(fromListing).toEqual(LITERAL.map(([map, which]) => [map, which]));
  expect(fromData).toEqual(LITERAL.map(([map, , x, y]) => [map, x, y]));
});
