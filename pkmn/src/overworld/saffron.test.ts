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
    [7, 5, 'CopycatsHouse1F', 0], [26, 3, 'FightingDojo', 0], [34, 3, 'SaffronGym', 0],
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

it('extracts both Copycat floors and the Fighting Dojo from their map headers and object tables', () => {
  const rows = [
    ['CopycatsHouse1F', 0xaf, 4, 4, 'REDS_HOUSE_1', 10],
    ['CopycatsHouse2F', 0xb0, 4, 4, 'REDS_HOUSE_2', 10],
    ['FightingDojo', 0xb1, 5, 6, 'DOJO', 3],
  ] as const;
  for (const [name, id, width, height, tileset, borderBlock] of rows) {
    expect(EXTRACTABLE_MAPS[name], `${name} map id`).toBe(id);
    expect(map(name)).toMatchObject({ name, width, height, tileset, borderBlock, connections: [] });
  }
  expect(map('CopycatsHouse1F').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
    [2, 7, 'SaffronCity', 0], [3, 7, 'SaffronCity', 0], [7, 1, 'CopycatsHouse2F', 0],
  ]);
  expect(map('CopycatsHouse2F').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([[7, 1, 'CopycatsHouse1F', 2]]);
  expect(map('CopycatsHouse1F').npcs.map(n => [n.textId, n.objectId, n.id, n.x, n.y, n.direction])).toEqual([
    [1, 1, 'middle_aged_woman', 2, 2, 'down'], [2, 2, 'middle_aged_man', 5, 4, 'left'],
    [3, 3, 'chansey', 1, 4, undefined],
  ]);
  const house2 = map('CopycatsHouse2F');
  expect(house2.npcs.map(n => [n.textId, n.objectId, n.id, n.x, n.y, n.movement, n.direction, n.walkDir])).toEqual([
    [1, 1, 'copycat', 4, 3, 'walk', undefined, undefined], [2, 2, 'doduo', 4, 6, 'walk', undefined, 'left_right'],
    [3, 3, 'monster_doll', 5, 1, 'stay', 'down', undefined], [4, 4, 'bird_doll', 2, 0, 'stay', 'down', undefined],
    [5, 5, 'fairy_doll', 1, 6, 'stay', 'right', undefined],
  ]);
  expect(house2.signs.map(s => [s.textId, s.x, s.y])).toEqual([[6, 3, 5], [7, 0, 1]]);
  expect(house2.hiddenEvents).toEqual([{ x: 1, y: 1, item: 'NUGGET', flag: 'HIDDEN_ITEM_COPYCATS_HOUSE_2F_NUGGET' }]);
  const dojo = map('FightingDojo');
  expect(dojo.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
    [4, 11, 'SaffronCity', 1], [5, 11, 'SaffronCity', 1],
  ]);
  expect(dojo.npcs.map(n => [n.textId, n.objectId, n.id, n.x, n.y, n.trainerClass, n.trainerParty, n.sightRange])).toEqual([
    [1, 1, 'karate_master', 5, 3, undefined, undefined, undefined],
    [2, 2, 'blackbelt1', 3, 4, 'BLACKBELT', 1, 4], [3, 3, 'blackbelt2', 3, 6, 'BLACKBELT', 2, 4],
    [4, 4, 'blackbelt3', 5, 5, 'BLACKBELT', 3, 3], [5, 5, 'blackbelt4', 5, 7, 'BLACKBELT', 4, 3],
    [6, 6, 'hitmonlee_ball', 4, 1, undefined, undefined, undefined],
    [7, 7, 'hitmonchan_ball', 5, 1, undefined, undefined, undefined],
  ]);
  expect(dojo.hiddenEvents).toEqual([
    { x: 3, y: 9, program: 'FightingDojoText' }, { x: 6, y: 9, program: 'FightingDojoText' },
    { x: 4, y: 0, program: 'EnemiesOnEverySideText' }, { x: 5, y: 0, program: 'WhatGoesAroundComesAroundText' },
  ]);
  const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as {
    mapFirst: Record<string, number | null>; states: { map: number; object: number; on: boolean }[];
  };
  expect(toggles.mapFirst.FightingDojo).toBe(74);
  expect(toggles.states.slice(74, 76)).toEqual([{ map: 0xb1, object: 6, on: true }, { map: 0xb1, object: 7, on: true }]);
});

it('extracts Sabrina Gym header, reciprocal pads, trainer order and the statue facing', () => {
  const gym = map('SaffronGym');
  expect(EXTRACTABLE_MAPS.SaffronGym).toBe(0xb2);
  expect(gym).toMatchObject({ name: 'SaffronGym', width: 10, height: 9, tileset: 'FACILITY', borderBlock: 0x2e, connections: [] });
  expect(gym.signs).toEqual([]);
  expect(gym.warps).toEqual([
    { x: 8, y: 17, destMap: 'SaffronCity', destWarpId: 2 }, { x: 9, y: 17, destMap: 'SaffronCity', destWarpId: 2 },
    { x: 1, y: 3, destMap: 'SaffronGym', destWarpId: 22 }, { x: 5, y: 3, destMap: 'SaffronGym', destWarpId: 15 },
    { x: 1, y: 5, destMap: 'SaffronGym', destWarpId: 18 }, { x: 5, y: 5, destMap: 'SaffronGym', destWarpId: 8 },
    { x: 1, y: 9, destMap: 'SaffronGym', destWarpId: 27 }, { x: 5, y: 9, destMap: 'SaffronGym', destWarpId: 16 },
    { x: 1, y: 11, destMap: 'SaffronGym', destWarpId: 5 }, { x: 5, y: 11, destMap: 'SaffronGym', destWarpId: 13 },
    { x: 1, y: 15, destMap: 'SaffronGym', destWarpId: 23 }, { x: 5, y: 15, destMap: 'SaffronGym', destWarpId: 30 },
    { x: 1, y: 17, destMap: 'SaffronGym', destWarpId: 17 }, { x: 5, y: 17, destMap: 'SaffronGym', destWarpId: 9 },
    { x: 9, y: 3, destMap: 'SaffronGym', destWarpId: 26 }, { x: 11, y: 3, destMap: 'SaffronGym', destWarpId: 3 },
    { x: 9, y: 5, destMap: 'SaffronGym', destWarpId: 7 }, { x: 11, y: 5, destMap: 'SaffronGym', destWarpId: 12 },
    { x: 11, y: 11, destMap: 'SaffronGym', destWarpId: 4 }, { x: 11, y: 15, destMap: 'SaffronGym', destWarpId: 31 },
    { x: 15, y: 3, destMap: 'SaffronGym', destWarpId: 24 }, { x: 19, y: 3, destMap: 'SaffronGym', destWarpId: 28 },
    { x: 15, y: 5, destMap: 'SaffronGym', destWarpId: 2 }, { x: 19, y: 5, destMap: 'SaffronGym', destWarpId: 10 },
    { x: 15, y: 9, destMap: 'SaffronGym', destWarpId: 20 }, { x: 19, y: 9, destMap: 'SaffronGym', destWarpId: 29 },
    { x: 15, y: 11, destMap: 'SaffronGym', destWarpId: 14 }, { x: 19, y: 11, destMap: 'SaffronGym', destWarpId: 6 },
    { x: 15, y: 15, destMap: 'SaffronGym', destWarpId: 21 }, { x: 19, y: 15, destMap: 'SaffronGym', destWarpId: 25 },
    { x: 15, y: 17, destMap: 'SaffronGym', destWarpId: 11 }, { x: 19, y: 17, destMap: 'SaffronGym', destWarpId: 19 },
  ]);
  expect(gym.npcs.map(n => [n.textId, n.objectId, n.id, n.x, n.y, n.trainerClass, n.trainerParty, n.sightRange])).toEqual([
    [1, 1, 'sabrina', 9, 8, undefined, undefined, undefined], [2, 2, 'channeler1', 10, 1, 'CHANNELER', 21, 3],
    [3, 3, 'youngster1', 17, 1, 'PSYCHIC_TR', 0, 3], [4, 4, 'channeler2', 3, 7, 'CHANNELER', 22, 3],
    [5, 5, 'youngster2', 17, 7, 'PSYCHIC_TR', 1, 3], [6, 6, 'channeler3', 3, 13, 'CHANNELER', 23, 3],
    [7, 7, 'youngster3', 17, 13, 'PSYCHIC_TR', 2, 3], [8, 8, 'youngster4', 3, 1, 'PSYCHIC_TR', 3, 3],
    [9, 9, 'gym_guide', 10, 15, undefined, undefined, undefined],
  ]);
  expect(gym.hiddenEvents).toEqual([{ x: 9, y: 15, scriptId: 'SAFFRON_GYM_STATUES', facing: 'up' }]);
  const pointers = (JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile).textPointers.SaffronGym_TextPointers;
  expect(pointers).toHaveLength(12);
  expect(pointers[0]).toEqual({ call: 'handler' });
  expect(pointers[8]).toEqual({ call: 'handler' });
  expect(pointers.slice(9)).toEqual([
    { call: 'text', program: 'SaffronGymSabrinaMarshBadgeInfoText' },
    { call: 'text', program: 'SaffronGymSabrinaReceivedTM46Text' },
    { call: 'text', program: 'SaffronGymSabrinaTM46NoRoomText' },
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
