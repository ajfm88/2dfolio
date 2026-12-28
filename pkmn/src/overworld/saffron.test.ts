import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { MapData } from '../core';
import { EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { mapTextCall } from '../text/map_text_calls';
import type { TextProgramsFile } from '../rom/extractors/text_programs';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
it('extracts the five Saffron maps, reciprocal route links and original building return warps', () => {
  const rows = [
    ['SaffronCity', 20, 18, 'OVERWORLD', 0x0f],
    ['SaffronPokecenter', 7, 4, 'POKECENTER', 0],
    ['SaffronMart', 4, 4, 'MART', 0],
    ['SaffronPidgeyHouse', 4, 4, 'HOUSE', 0x0a],
    ['MrPsychicsHouse', 4, 4, 'HOUSE', 0x0a],
  ] as const;
  const ids: Record<string, number> = {
    SaffronCity: 0x0a, SaffronPokecenter: 0xb6, SaffronMart: 0xb4,
    SaffronPidgeyHouse: 0xb3, MrPsychicsHouse: 0xb7,
  };
  for (const [name, width, height, tileset, borderBlock] of rows) {
    expect(map(name), name).toMatchObject({ name, width, height, tileset, borderBlock });
    expect(EXTRACTABLE_MAPS[name], `${name} map id`).toBe(ids[name]);
  }
  for (const name of ['SaffronPokecenter', 'SaffronMart', 'SaffronPidgeyHouse', 'MrPsychicsHouse'])
    expect(map(name).connections, name).toEqual([]);
  expect(map('SaffronCity').connections).toEqual([
    { direction: 'north', mapName: 'Route5', offset: 5 },
    { direction: 'south', mapName: 'Route6', offset: 5 },
    { direction: 'west', mapName: 'Route7', offset: 4 },
    { direction: 'east', mapName: 'Route8', offset: 4 },
  ]);
  expect(map('Route5').connections).toContainEqual({ direction: 'south', mapName: 'SaffronCity', offset: -5 });
  expect(map('Route6').connections).toContainEqual({ direction: 'north', mapName: 'SaffronCity', offset: -5 });
  expect(map('Route7').connections).toContainEqual({ direction: 'east', mapName: 'SaffronCity', offset: -4 });
  expect(map('Route8').connections).toContainEqual({ direction: 'west', mapName: 'SaffronCity', offset: -4 });
  expect(map('SaffronCity').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
    [7, 5, 'UnknownMap_175', 0], [26, 3, 'UnknownMap_177', 0], [34, 3, 'UnknownMap_178', 0],
    [13, 11, 'SaffronPidgeyHouse', 0], [25, 11, 'SaffronMart', 0], [18, 21, 'SilphCo1F', 0],
    [9, 29, 'SaffronPokecenter', 0], [29, 29, 'MrPsychicsHouse', 0],
  ]);
  expect(map('SaffronPokecenter').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
    [3, 7, 'SaffronCity', 6], [4, 7, 'SaffronCity', 6],
  ]);
  expect(map('SaffronMart').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
    [3, 7, 'SaffronCity', 4], [4, 7, 'SaffronCity', 4],
  ]);
  expect(map('SaffronPidgeyHouse').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
    [2, 7, 'SaffronCity', 3], [3, 7, 'SaffronCity', 3],
  ]);
  expect(map('MrPsychicsHouse').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
    [2, 7, 'SaffronCity', 7], [3, 7, 'SaffronCity', 7],
  ]);
});

it('pins every city sign coordinate and its extracted text pointer', () => {
  const city = map('SaffronCity');
  const textPrograms = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile;
  expect(city.signs.map(s => [s.textId, s.x, s.y])).toEqual([
    [16, 17, 5], [17, 27, 5], [18, 35, 5], [19, 26, 11], [20, 39, 19],
    [21, 5, 21], [22, 15, 21], [23, 10, 29], [24, 27, 29], [25, 1, 19],
  ]);
  for (const sign of city.signs) {
    expect(sign.textId).toBeDefined();
    expect(sign.text).toBeTruthy();
    expect(mapTextCall('SaffronCity', sign.textId, textPrograms), `sign ${sign.textId}`).toMatchObject({ call: 'text' });
  }
  expect(city.signs.map(sign => {
    const call = mapTextCall('SaffronCity', sign.textId, textPrograms);
    return call?.call === 'text' ? call.program : undefined;
  })).toEqual([
    'SaffronCitySignText', 'SaffronCityFightingDojoSignText', 'SaffronCityGymSignText', 'MartSignText',
    'SaffronCityTrainerTips1Text', 'SaffronCityTrainerTips2Text', 'SaffronCitySilphCoSignText',
    'PokeCenterSignText', 'SaffronCityMrPsychicsHouseSignText', 'SaffronCitySilphCoLatestProductSignText',
  ]);
});

it('keeps all Saffron NPC ids, source order, object slots, positions, movement and scripted rows', () => {
  const city = map('SaffronCity');
  expect(city.npcs.map(n => [n.textId, n.objectId, n.id, n.x, n.y, n.movement, n.direction, n.walkDir])).toEqual([
    [1, 1, 'rocket1', 7, 6, 'stay', undefined, undefined],
    [2, 2, 'rocket2', 20, 8, 'walk', undefined, 'left_right'],
    [3, 3, 'rocket3', 34, 4, 'stay', undefined, undefined],
    [4, 4, 'rocket4', 13, 12, 'stay', undefined, undefined],
    [5, 5, 'rocket5', 11, 25, 'walk', undefined, 'left_right'],
    [6, 6, 'rocket6', 32, 13, 'walk', undefined, 'left_right'],
    [7, 7, 'rocket7', 18, 30, 'walk', undefined, 'left_right'],
    [8, 8, 'scientist', 8, 14, 'walk', undefined, undefined],
    [9, 9, 'silph_worker_m', 23, 23, 'stay', undefined, undefined],
    [10, 10, 'silph_worker_f', 17, 30, 'walk', undefined, 'left_right'],
    [11, 11, 'gentleman', 30, 12, 'stay', 'down', undefined],
    [12, 12, 'pidgeot', 31, 12, 'stay', 'down', undefined],
    [13, 13, 'rocker', 18, 8, 'stay', 'up', undefined],
    [14, 14, 'rocket8', 18, 22, 'stay', 'down', undefined],
  ]);
  expect(map('SaffronPokecenter').npcs.map(n => [n.textId, n.objectId, n.id, n.x, n.y, n.direction])).toEqual([
    [1, 1, 'nurse', 3, 1, 'down'], [2, 2, 'beauty', 5, 5, undefined],
    [3, 3, 'gentleman', 8, 3, 'down'], [4, 4, 'link_receptionist', 11, 2, 'down'],
    [5, 5, 'chansey', 4, 1, 'down'],
  ]);
  expect(map('SaffronPokecenter').hiddenEvents).toEqual([
    { x: 0, y: 4, facing: 'left', scriptId: 'SAFFRON_POKECENTER_BENCH_GUY' },
    { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
  ]);
  expect(map('SaffronMart').npcs.map(n => [n.textId, n.id, n.x, n.y, n.movement, n.direction, n.shopItems])).toEqual([
    [1, 'clerk', 0, 5, 'stay', 'right', ['GREAT_BALL', 'HYPER_POTION', 'MAX_REPEL', 'ESCAPE_ROPE', 'FULL_HEAL', 'REVIVE']],
    [2, 'super_nerd', 4, 2, 'stay', undefined, undefined],
    [3, 'cooltrainer_f', 6, 5, 'walk', undefined, undefined],
  ]);
  expect(map('SaffronPidgeyHouse').npcs.map(n => [n.textId, n.id, n.x, n.y, n.movement, n.direction, n.walkDir])).toEqual([
    [1, 'brunette_girl', 2, 3, 'stay', 'right', undefined],
    [2, 'pidgey', 0, 4, 'walk', undefined, 'up_down'],
    [3, 'youngster', 4, 1, 'stay', 'down', undefined],
    [4, 'paper', 3, 3, 'stay', undefined, undefined],
  ]);
  expect(map('MrPsychicsHouse').npcs).toMatchObject([
    { textId: 1, objectId: 1, id: 'mr_psychic', x: 5, y: 3, movement: 'stay', direction: 'left' },
  ]);
});
