import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { TEXT_POINTER_TABLES } from '../rom/text_program_symbols';
import { TRAINER_MAPS } from './map_trainers';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;

it('extracts the three sea maps, source headers, trainer object data, signs, music and palette', () => {
  expect(EXTRACTABLE_MAPS).toMatchObject({ Route19: 0x1e, Route20: 0x1f, SummerBeachHouse: 0xf8 });
  expect(MAP_TEXT_PTRS.Route19).toMatchObject({ bank: 0x15, offset: 0x15 * 0x4000 + 0x1d71, count: 11 });
  expect(MAP_TEXT_PTRS.Route20).toMatchObject({ bank: 0x14, offset: 0x14 * 0x4000 + 0x0d22, count: 12 });
  expect(MAP_TEXT_PTRS.SummerBeachHouse).toMatchObject({ bank: 0x3c, offset: 0x3c * 0x4000 + 0x221e, count: 6 });
  expect(TEXT_POINTER_TABLES).toContainEqual(['Route19_TextPointers', 0x15, 0x5d71, 11]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['Route20_TextPointers', 0x14, 0x4d22, 12]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['SummerBeachHouse_TextPointers', 0x3c, 0x621e, 6]);
  const route19 = map('Route19'), route20 = map('Route20'), house = map('SummerBeachHouse');
  expect(route19).toMatchObject({ width: 10, height: 27, tileset: 'OVERWORLD',
    connections: [{ direction: 'north', mapName: 'FuchsiaCity', offset: -5 }, { direction: 'west', mapName: 'Route20', offset: 18 }],
    warps: [{ x: 5, y: 9, destMap: 'SummerBeachHouse', destWarpId: 0 }] });
  expect(route20).toMatchObject({ width: 50, height: 9, tileset: 'OVERWORLD',
    connections: [{ direction: 'west', mapName: 'CinnabarIsland', offset: 0 }, { direction: 'east', mapName: 'Route19', offset: -18 }],
    // H1 checkpoint-02a: both cave doors lead to SeafoamIslands1F (warps 1 and 3, zero-based 0 and 2).
    warps: [{ x: 48, y: 5, destMap: 'SeafoamIslands1F', destWarpId: 0 },
      { x: 58, y: 9, destMap: 'SeafoamIslands1F', destWarpId: 2 }] });
  expect(house).toMatchObject({ width: 7, height: 4, tileset: 'BEACH_HOUSE', connections: [],
    warps: [{ x: 2, y: 7, destMap: 'Route19', destWarpId: 0 }, { x: 3, y: 7, destMap: 'Route19', destWarpId: 0 }] });

  const r19 = [
    ['cooltrainer_m1', 'SWIMMER', 1, 4, 9, 7, 'right'], ['cooltrainer_m2', 'SWIMMER', 2, 4, 12, 9, 'left'],
    ['swimmer1', 'SWIMMER', 3, 3, 13, 25, 'left'], ['swimmer2', 'SWIMMER', 4, 4, 4, 27, 'right'],
    ['swimmer3', 'SWIMMER', 5, 4, 16, 31, 'up'], ['swimmer4', 'SWIMMER', 6, 4, 9, 13, 'down'],
    ['swimmer5', 'BEAUTY', 11, 3, 8, 43, 'left'], ['swimmer6', 'BEAUTY', 12, 4, 11, 43, 'right'],
    ['swimmer7', 'SWIMMER', 7, 4, 9, 42, 'up'], ['swimmer8', 'BEAUTY', 13, 4, 10, 44, 'down'],
  ] as const;
  const r20 = [
    ['swimmer1', 'SWIMMER', 8, 4, 87, 8, 'up'], ['swimmer2', 'BEAUTY', 14, 4, 68, 11, 'up'],
    ['swimmer3', 'BEAUTY', 5, 2, 45, 10, 'down'], ['swimmer4', 'JR_TRAINER_F', 23, 4, 55, 14, 'right'],
    ['swimmer5', 'SWIMMER', 9, 3, 38, 13, 'down'], ['swimmer6', 'SWIMMER', 10, 4, 87, 13, 'up'],
    ['cooltrainer_m', 'BIRD_KEEPER', 10, 2, 34, 9, 'up'], ['swimmer7', 'BEAUTY', 6, 4, 25, 7, 'up'],
    ['swimmer8', 'JR_TRAINER_F', 15, 3, 24, 12, 'down'], ['swimmer9', 'BEAUTY', 7, 4, 15, 8, 'up'],
  ] as const;
  const trainers = (data: MapData) => data.npcs.filter(npc => npc.trainerClass).map(npc =>
    [npc.id, npc.trainerClass, npc.trainerParty, npc.sightRange, npc.x, npc.y, npc.direction]);
  expect(trainers(route19)).toEqual(r19);
  expect(trainers(route20)).toEqual(r20);
  expect(TRAINER_MAPS.has('Route19')).toBe(true);
  expect(TRAINER_MAPS.has('Route20')).toBe(true);
  expect(route19.signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[11, 11, 11]]);
  expect(route20.signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[11, 51, 7], [12, 57, 11]]);
  expect(house.signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[3, 3, 0], [4, 7, 0], [5, 11, 0], [6, 13, 1]]);
  expect(house.npcs.map(({ id, sprite, x, y, movement, walkDir, textId }) => [id, sprite, x, y, movement, walkDir, textId]))
    .toEqual([['surfin_dude', 'fishing_guru', 2, 3, 'stay', undefined, 1], ['pikachu', 'pikachu', 5, 3, 'walk', 'up_down', 2]]);
  expect([route19.hiddenEvents ?? [], route20.hiddenEvents ?? [], house.hiddenEvents ?? []]).toEqual([[], [], []]);
  expect(resolveLastMap('SummerBeachHouse')).toBe('Route19');
  for (const name of ['Route19', 'Route20', 'SummerBeachHouse']) {
    expect(getMapMusic(name)).toBe('routes3');
    expect(getMapPalette(name)).toBe('ROUTE');
  }
  const fishing = JSON.parse(readFileSync('data/fishing.json', 'utf8')) as {
    superRod: { mapName: string; slots: { pokemon: string; level: number }[] }[];
  };
  expect(fishing.superRod.find(entry => entry.mapName === 'Route19')?.slots).toEqual([
    { pokemon: 'TENTACOOL', level: 15 }, { pokemon: 'STARYU', level: 20 },
    { pokemon: 'TENTACOOL', level: 30 }, { pokemon: 'TENTACRUEL', level: 30 },
  ]);
  expect(fishing.superRod.find(entry => entry.mapName === 'Route20')?.slots).toEqual([
    { pokemon: 'TENTACOOL', level: 20 }, { pokemon: 'TENTACRUEL', level: 20 },
    { pokemon: 'STARYU', level: 30 }, { pokemon: 'TENTACRUEL', level: 40 },
  ]);
});
