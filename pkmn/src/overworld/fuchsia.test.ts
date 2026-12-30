import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { TEXT_POINTER_TABLES } from '../rom/text_program_symbols';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';

const DATA = resolve(__dirname, '../../data');
const map = (name: string): MapData => JSON.parse(readFileSync(resolve(DATA, `maps/${name}.json`), 'utf8')) as MapData;
const pointers = (): Record<string, { call: string; program?: string; script?: string }[]> =>
  (JSON.parse(readFileSync(resolve(DATA, 'text_programs.json'), 'utf8')) as {
    textPointers: Record<string, { call: string; program?: string; script?: string }[]>;
  }).textPointers;

it('extracts Fuchsia and the complete Safari Zone map graph with both connected route edges', () => {
  expect(EXTRACTABLE_MAPS).toMatchObject({
    FuchsiaCity: 0x07, FuchsiaGym: 0x9d, FuchsiaMart: 0x98, FuchsiaBillsGrandpasHouse: 0x99,
    FuchsiaPokecenter: 0x9a, FuchsiaMeetingRoom: 0x9e, FuchsiaGoodRodHouse: 0xa4,
    WardensHouse: 0x9b,
  });
  expect(map('FuchsiaCity')).toMatchObject({
    width: 20, height: 18, tileset: 'OVERWORLD',
    connections: [
      { direction: 'south', mapName: 'Route19', offset: 5 },
      { direction: 'west', mapName: 'Route18', offset: 4 },
      { direction: 'east', mapName: 'Route15', offset: 4 },
    ],
  });
  expect(map('Route15').connections).toContainEqual({ direction: 'west', mapName: 'FuchsiaCity', offset: -4 });
  expect(map('FuchsiaCity').connections).toContainEqual({ direction: 'west', mapName: 'Route18', offset: 4 });
  expect(map('FuchsiaCity').warps.map(({ x, y, destMap }) => [x, y, destMap])).toEqual([
    [5, 13, 'FuchsiaMart'], [11, 27, 'FuchsiaBillsGrandpasHouse'], [19, 27, 'FuchsiaPokecenter'],
    [27, 27, 'WardensHouse'], [18, 3, 'SafariZoneGate'], [5, 27, 'FuchsiaGym'],
    [22, 13, 'FuchsiaMeetingRoom'], [31, 27, 'FuchsiaGoodRodHouse'], [31, 24, 'FuchsiaGoodRodHouse'],
  ]);
  expect(map('FuchsiaCity').hiddenEvents ?? []).toEqual([]);
  expect(map('FuchsiaPokecenter').hiddenEvents).toEqual([
    { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    { x: 0, y: 4, facing: 'left', program: 'FuchsiaCityPokecenterBenchGuyText',
      text: expect.any(String) },
  ]);
  expect(map('FuchsiaCity').warps.map(warp => warp.destMap)).toEqual([
    'FuchsiaMart', 'FuchsiaBillsGrandpasHouse', 'FuchsiaPokecenter', 'WardensHouse', 'SafariZoneGate',
    'FuchsiaGym', 'FuchsiaMeetingRoom', 'FuchsiaGoodRodHouse', 'FuchsiaGoodRodHouse',
  ]);
  for (const name of ['FuchsiaMart', 'FuchsiaBillsGrandpasHouse', 'FuchsiaPokecenter',
    'FuchsiaMeetingRoom', 'FuchsiaGoodRodHouse', 'WardensHouse']) expect(resolveLastMap(name)).toBe('FuchsiaCity');
  expect(map('FuchsiaGoodRodHouse').warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId])).toEqual([
    [2, 0, 'FuchsiaCity', 8], [2, 7, 'FuchsiaCity', 7], [3, 7, 'FuchsiaCity', 7],
  ]);
  const townMap = JSON.parse(readFileSync(resolve(DATA, 'town_map.json'), 'utf8')) as {
    entries: Record<string, { x: number; y: number; name: string }>;
  };
  expect(townMap.entries.FuchsiaCity).toEqual({ x: 8, y: 13, name: 'FUCHSIA CITY' });
  for (const name of ['FuchsiaMart', 'FuchsiaBillsGrandpasHouse', 'FuchsiaPokecenter', 'FuchsiaMeetingRoom', 'FuchsiaGoodRodHouse', 'WardensHouse'])
    expect(townMap.entries[name], name).toEqual(townMap.entries.FuchsiaCity);
  const toggles = JSON.parse(readFileSync(resolve(DATA, 'toggleable_objects.json'), 'utf8')) as {
    mapFirst: Record<string, number | null>; states: unknown[];
  };
  expect(toggles.states).toHaveLength(239);
  for (const name of ['FuchsiaCity', 'FuchsiaMart', 'FuchsiaBillsGrandpasHouse', 'FuchsiaPokecenter',
    'FuchsiaMeetingRoom', 'FuchsiaGoodRodHouse']) expect(toggles.mapFirst[name]).toBeNull();
  expect(toggles.mapFirst.WardensHouse).toBe(71);
  expect(toggles.states[71]).toEqual({ map: 0x9b, object: 2, on: true });
  const house = map('WardensHouse');
  expect(house).toMatchObject({ width: 5, height: 4, tileset: 'LAB', borderBlock: 0x17 });
  expect(house.warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId])).toEqual([
    [4, 7, 'FuchsiaCity', 3], [5, 7, 'FuchsiaCity', 3],
  ]);
  expect(house.signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[4, 4, 3], [5, 5, 3]]);
  expect(house.npcs.map(({ id, objectId, x, y, movementByte2, item }) =>
    [id, objectId, x, y, movementByte2, item])).toEqual([
    ['warden', 1, 2, 3, undefined, undefined], ['rare_candy', 2, 8, 3, undefined, 'RARE_CANDY'],
    ['boulder', 3, 8, 4, 0x10, undefined],
  ]);
  expect(getMapMusic('WardensHouse')).toBe('cities2');
  expect(getMapPalette('WardensHouse')).toBe('FUCHSIA');
  expect(resolveLastMap('SafariZoneGate')).toBe('FuchsiaCity');
  const safari = ['SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest', 'SafariZoneCenter',
    'SafariZoneCenterRestHouse', 'SafariZoneSecretHouse', 'SafariZoneWestRestHouse',
    'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse'] as const;
  expect(map('SafariZoneCenter').warps.map(warp => warp.destMap)).toEqual([
    'SafariZoneGate', 'SafariZoneGate', 'SafariZoneWest', 'SafariZoneWest', 'SafariZoneNorth', 'SafariZoneNorth',
    'SafariZoneEast', 'SafariZoneEast', 'SafariZoneCenterRestHouse',
  ]);
  for (const name of safari) {
    expect(EXTRACTABLE_MAPS[name], name).toBeGreaterThanOrEqual(0xd9);
    expect(resolveLastMap(name), name).toBe(name === 'SafariZoneCenter' ? 'FuchsiaCity'
      : name.startsWith('SafariZoneCenterRestHouse') ? 'SafariZoneCenter'
        : name === 'SafariZoneSecretHouse' || name === 'SafariZoneWestRestHouse' ? 'SafariZoneWest'
          : name === 'SafariZoneEastRestHouse' ? 'SafariZoneEast'
            : name === 'SafariZoneNorthRestHouse' ? 'SafariZoneNorth' : 'FuchsiaCity');
    expect(map(name).tileset, name).toBe(name.includes('RestHouse') ? 'GATE'
      : name === 'SafariZoneSecretHouse' ? 'LAB' : 'FOREST');
    expect(getMapMusic(name), name).toBe('safarizone');
    expect(getMapPalette(name), name).toBe('FUCHSIA');
  }
  const forest = ['SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest'];
  for (const name of forest) expect(map(name).warps.every(warp => !warp.destMap.startsWith('UnknownMap_')), name).toBe(true);
  for (const [name, dest, warpId] of [
    ['SafariZoneEast', 'SafariZoneNorth', 6], ['SafariZoneNorth', 'SafariZoneWest', 0],
    ['SafariZoneNorth', 'SafariZoneCenter', 4], ['SafariZoneWest', 'SafariZoneNorth', 0],
    ['SafariZoneWest', 'SafariZoneSecretHouse', 0], ['SafariZoneEast', 'SafariZoneEastRestHouse', 0],
  ] as const) expect(map(name).warps.some(warp => warp.destMap === dest && warp.destWarpId === warpId)).toBe(true);
  expect(getMapMusic('SafariZoneGate')).toBe('cities2');
  expect(getMapMusic('SafariZoneCenter')).toBe('safarizone');
  expect(getMapMusic('FuchsiaCity')).toBe('cities2');
  expect(getMapMusic('FuchsiaMart')).toBe('pokecenter');
  expect(getMapMusic('FuchsiaBillsGrandpasHouse')).toBe('cities2');
  expect(getMapMusic('FuchsiaPokecenter')).toBe('pokecenter');
  expect(getMapMusic('FuchsiaMeetingRoom')).toBe('cities2');
  expect(getMapMusic('FuchsiaGoodRodHouse')).toBe('cities2');
});

it('extracts the signs, six shared displays, building objects, MART stock and text calls in ROM order', () => {
  const city = map('FuchsiaCity');
  expect(city.signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([
    [11, 15, 23], [12, 25, 15], [13, 17, 5], [14, 6, 13], [15, 20, 27], [16, 27, 29],
    [17, 21, 15], [18, 5, 29], [19, 33, 7], [20, 27, 7], [21, 13, 7], [22, 31, 13], [23, 13, 15], [24, 7, 7],
  ]);
  expect(city.signs[0]?.text).toBe(city.signs[1]?.text); // both city signs share FuchsiaCitySignText
  expect(city.signs[city.signs.length - 1]?.text).toBe(''); // FuchsiaCityFossilSignText selects its pages in ASM
  expect(city.npcs.map(({ id, textId, x, y, sprite }) => [id, textId, x, y, sprite])).toEqual([
    ['youngster1', 1, 10, 12, 'youngster'], ['gambler', 2, 28, 17, 'gambler'], ['fisher', 3, 30, 14, 'fisher'],
    ['youngster2', 4, 24, 8, 'youngster'], ['chansey', 5, 31, 5, 'chansey'], ['poke_ball', 6, 25, 6, 'poke_ball'],
    ['kangaskhan', 7, 12, 6, 'monster'], ['slowpoke', 8, 30, 12, 'monster'], ['seel', 9, 8, 17, 'seel'],
    ['fossil', 10, 6, 5, 'fossil'],
  ]);
  expect(map('FuchsiaBillsGrandpasHouse').npcs[1]).toMatchObject({
    id: 'bills_grandpa', sprite: 'gambler', x: 7, y: 2, direction: 'up',
  });
  expect(map('FuchsiaMart').npcs[0]?.shopItems).toEqual([
    'ULTRA_BALL', 'GREAT_BALL', 'HYPER_POTION', 'REVIVE', 'FULL_HEAL', 'SUPER_REPEL',
  ]);
  expect(map('FuchsiaPokecenter').npcs.map(npc => npc.id)).toEqual([
    'nurse', 'rocker', 'cooltrainer_f', 'link_receptionist', 'chansey',
  ]);
  expect(map('FuchsiaMeetingRoom').npcs.map(npc => npc.id)).toEqual([
    'safari_zone_worker1', 'safari_zone_worker2', 'safari_zone_worker3',
  ]);
  expect(pointers().FuchsiaCity_TextPointers).toEqual([
    ...['FuchsiaCityYoungster1Text', 'FuchsiaCityGamblerText', 'FuchsiaCityErikText', 'FuchsiaCityYoungster2Text',
      ...Array(6).fill('FuchsiaCityPokemonText'), 'FuchsiaCitySignText', 'FuchsiaCitySignText',
      'FuchsiaCitySafariGameSignText', 'MartSignText', 'PokeCenterSignText', 'FuchsiaCityWardensHomeSignText',
      'FuchsiaCitySafariZoneSignText', 'FuchsiaCityGymSignText'].map(program => ({ call: 'text', program })),
    ...Array.from({ length: 6 }, () => ({ call: 'handler' })),
  ]);
  expect(MAP_TEXT_PTRS.FuchsiaCity?.count).toBe(24);
  expect(TEXT_POINTER_TABLES).toContainEqual(['FuchsiaGoodRodHouse_TextPointers', 0x15, 0x616f, 1]);
});
