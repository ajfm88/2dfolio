import { readFileSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { buildSnorlaxWakeScript } from '../story/snorlax';
import { ROUTE_12_SNORLAX } from '../story/route12';
import '../story/route12_gate';
import '../story/route12_super_rod_house';
import { ROUTE_12_SUPER_ROD_HOUSE, ROUTE_12_SUPER_ROD_HOUSE_GURU_TEXT,
  route12SuperRodHouseFishingGuruText } from '../story/route12_super_rod_house';
import { getTextHandler } from '../story/text_handlers';
import { mapAutoTextBox } from '../text/auto_text_box';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { TOGGLE, getToggleableObjectCount, loadToggleableObjects, toggleableObjectIndex } from './toggleable_objects';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const programs = (): Record<string, { op: string; text?: string; program?: string; sound?: string }[]> =>
  JSON.parse(readFileSync('data/text_programs.json', 'utf8')).programs;
const tables = (): Record<string, { call: string; program?: string }[]> =>
  JSON.parse(readFileSync('data/text_programs.json', 'utf8')).textPointers;

beforeAll(async () => { await loadToggleableObjects(); });

it("extracts Route 12, Lavender's north edge, and the Route 11 and Route 13 connections", () => {
  expect([EXTRACTABLE_MAPS.Route12, EXTRACTABLE_MAPS.Route12Gate1F, EXTRACTABLE_MAPS.Route12Gate2F,
    EXTRACTABLE_MAPS.Route12SuperRodHouse]).toEqual([0x17, 0x57, 0xc3, 0xbd]);
  expect(map('Route12')).toMatchObject({ name: 'Route12', width: 10, height: 54, tileset: 'OVERWORLD',
    connections: [{ direction: 'north', mapName: 'LavenderTown', offset: 0 },
      { direction: 'south', mapName: 'Route13', offset: -20 }, { direction: 'west', mapName: 'Route11', offset: 27 }] });
  expect(map('LavenderTown').connections.find(connection => connection.direction === 'south'))
    .toEqual({ direction: 'south', mapName: 'Route12', offset: 0 });
  expect(map('Route11').connections).toEqual([
    { direction: 'west', mapName: 'VermilionCity', offset: -4 },
    { direction: 'east', mapName: 'Route12', offset: -27 },
  ]);
  expect(map('VermilionCity').connections).toContainEqual({ direction: 'east', mapName: 'Route11', offset: 4 });
  expect(map('Route12Gate1F').connections).toEqual([]);
  expect(map('Route12Gate2F').connections).toEqual([]);
  expect(map('Route12SuperRodHouse')).toMatchObject({ name: 'Route12SuperRodHouse', width: 4, height: 4, tileset: 'HOUSE',
    connections: [], warps: [
      { x: 2, y: 7, destMap: 'Route12', destWarpId: 3 }, { x: 3, y: 7, destMap: 'Route12', destWarpId: 3 },
    ], npcs: [expect.objectContaining({ id: 'fishing_guru', x: 2, y: 4, textId: 1, direction: 'right', movement: 'stay' })] });
  expect(resolveLastMap('Route12SuperRodHouse')).toBe('Route12');
  expect(warpSpawnState('Route12', 'OVERWORLD', 'Route12SuperRodHouse', 'HOUSE', 'up')).toBe(1);
});

it('extracts the full Route 12 object order, four northern trainers, both items, hidden Hyper Potion and both signs', () => {
  const route = map('Route12');
  expect(route.npcs.map(npc => [npc.id, npc.x, npc.y, npc.textId, npc.trainerClass, npc.trainerParty, npc.sightRange, npc.item]))
    .toEqual([
      ['snorlax', 10, 62, 1, undefined, undefined, undefined, undefined],
      ['fisher1', 14, 31, 2, 'FISHER', 2, 4, undefined],
      ['fisher2', 5, 39, 3, 'FISHER', 3, 4, undefined],
      ['cooltrainer_m', 11, 92, 4, 'JR_TRAINER_M', 8, 4, undefined],
      ['super_nerd', 14, 76, 5, 'ROCKER', 1, 4, undefined],
      ['fisher3', 12, 40, 6, 'FISHER', 4, 4, undefined],
      ['fisher4', 9, 52, 7, 'FISHER', 5, 4, undefined],
      ['fisher5', 6, 87, 8, 'FISHER', 10, 1, undefined],
      ['tm_pay_day', 14, 35, 9, undefined, undefined, undefined, 'TM16'],
      ['iron', 5, 89, 10, undefined, undefined, undefined, 'IRON'],
    ]);
  expect(route.hiddenEvents).toEqual([
    { x: 2, y: 63, item: 'HYPER_POTION', flag: 'HIDDEN_ITEM_ROUTE_12_HYPER_POTION' },
  ]);
  expect(route.signs.map(sign => [sign.textId, sign.x, sign.y, sign.text])).toEqual([
    [11, 13, 13, 'ROUTE 12\nNorth to LAVENDER'],
    [12, 11, 63, 'SPORT FISHING AREA'],
  ]);
});

it('extracts both Route 12 gate floors and maps the gate exits back to their source warps', () => {
  const route = map('Route12'), one = map('Route12Gate1F'), two = map('Route12Gate2F');
  expect(one.warps.map(warp => [warp.x, warp.y, warp.destMap, warp.destWarpId])).toEqual([
    [4, 0, 'Route12', 0], [5, 0, 'Route12', 1], [4, 7, 'Route12', 2], [5, 7, 'Route12', 2],
    [8, 6, 'Route12Gate2F', 0],
  ]);
  expect(two.warps).toEqual([{ x: 7, y: 7, destMap: 'Route12Gate1F', destWarpId: 4 }]);
  expect(route.warps.map(warp => [warp.x, warp.y, warp.destMap, warp.destWarpId])).toEqual([
    [10, 15, 'Route12Gate1F', 0], [11, 15, 'Route12Gate1F', 0], [10, 21, 'Route12Gate1F', 2],
    [11, 77, 'Route12SuperRodHouse', 0],
  ]);
  expect(resolveLastMap('Route12Gate1F')).toBe('Route12');
  expect(one.npcs).toEqual([expect.objectContaining({ id: 'guard', x: 1, y: 3, textId: 1,
    dialogue: "There's a lookout\nspot upstairs." })]);
  expect(two.signs.map(sign => [sign.textId, sign.x, sign.y, sign.text])).toEqual([
    [2, 1, 2, 'Looked into the\nbinoculars.\x0cA man fishing!'],
    [3, 6, 2, "Looked into the\nbinoculars.\x0cIt's POKéMON TOWER!"],
  ]);
});

it('extracts Route 12 text roots and the gate gift prompt and get-item sound in source order', () => {
  const pointers = tables();
  expect(pointers.Route12_TextPointers).toHaveLength(14);
  expect(pointers.Route12Gate1F_TextPointers).toEqual([{ call: 'text', program: 'Route12Gate1FGuardText' }]);
  expect(pointers.Route12Gate2F_TextPointers).toEqual([{ call: 'handler' }, { call: 'handler' }, { call: 'handler' }]);
  expect(programs()['Route12Gate2FBrunetteGirlText.YouCanHaveThisText']).toEqual([
    { op: 'far', program: '_Route12Gate2FBrunetteGirlYouCanHaveThisText' },
  ]);
  expect(programs()['_Route12Gate2FBrunetteGirlYouCanHaveThisText']?.[0]?.text).toContain('<PROMPT>');
  expect(programs()['Route12Gate2FBrunetteGirlText.ReceivedTM39Text']).toEqual([
    { op: 'far', program: '_Route12Gate2FBrunetteGirlReceivedTM39Text' }, { op: 'sound', sound: 'get_item1' },
  ]);
  expect(mapAutoTextBox('Route12Gate2F')).toBe(false);
  expect(getTextHandler('Route12Gate2F', 1)).toBeDefined();
  expect(getTextHandler('Route12Gate2F', 2)).toBeDefined();
  expect(getTextHandler('Route12Gate2F', 3)).toBeDefined();
  expect(pointers.Route12SuperRodHouse_TextPointers).toEqual([{ call: 'handler' }]);
  expect(mapAutoTextBox('Route12SuperRodHouse')).toBe(true);
  expect(getTextHandler(ROUTE_12_SUPER_ROD_HOUSE, ROUTE_12_SUPER_ROD_HOUSE_GURU_TEXT)).toBe(route12SuperRodHouseFishingGuruText);
});

it('extracts the Super Rod house texts as far text, get_item1 between the received strings, and source status bit 5', () => {
  const all = programs();
  expect(all['Route12SuperRodHouseFishingGuruText.ReceivedSuperRodText']).toEqual([
    { op: 'far', program: '_Route12SuperRodHouseFishingGuruReceivedSuperRodText' },
    { op: 'sound', sound: 'get_item1' },
    { op: 'far', program: '_Route12SuperRodHouseFishingGuruFishingWayOfLifeText' },
  ]);
  expect(all['Route12SuperRodHouseFishingGuruText.DoYouLikeToFishText']).toEqual([
    { op: 'far', program: '_Route12SuperRodHouseFishingGuruDoYouLikeToFishText' },
  ]);
  expect(all['Route12SuperRodHouseFishingGuruText.NoRoomText']).toEqual([
    { op: 'far', program: '_Route12SuperRodHouseFishingGuruNoRoomText' },
  ]);
  expect(readFileSync('src/debug.ts', 'utf8')).toContain("map: 'Route12SuperRodHouse', warpId: 0");
});

it('extracts Route 12 grass and water encounter rates with the cartridge slots', () => {
  const wild = JSON.parse(readFileSync('data/wild/Route12.json', 'utf8')) as {
    grassRate: number; grass: { level: number; pokemon: string }[];
    waterRate: number; water: { level: number; pokemon: string }[];
  };
  expect([wild.grassRate, wild.grass[0], wild.waterRate, wild.water[0]]).toEqual([
    15, { level: 25, pokemon: 'ODDISH' }, 3, { level: 15, pokemon: 'SLOWPOKE' },
  ]);
});

it("keeps Route 12's Snorlax on the shared wake path with only HideObject's UpdateSprites", () => {
  expect(ROUTE_12_SNORLAX).toMatchObject({ toggle: TOGGLE.ROUTE_12_SNORLAX, wokeTextId: 13,
    explicitUpdateSpritesAfterHide: false });
  expect(getToggleableObjectCount()).toBe(239);
  expect(toggleableObjectIndex('Route12', 1)).toBe(0x1e);
  expect([toggleableObjectIndex('Route12', 9), toggleableObjectIndex('Route12', 10)]).toEqual([0x1f, 0x20]);
  expect(buildSnorlaxWakeScript(ROUTE_12_SNORLAX).filter(command => command.type === 'updateSprites')).toHaveLength(1);
});
