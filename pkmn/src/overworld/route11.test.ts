import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import type { MapData } from '../core/types';
import '../story/route11_gate';
import { getTextHandler } from '../story/text_handlers';
import { mapAutoTextBox } from '../text/auto_text_box';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { loadToggleableObjects, getToggleableObjectCount } from './toggleable_objects';
import { loadWildEncounters, tryWildEncounter } from '../battle/encounter';
import { loadBattleData } from '../battle/data';
import { installOverworldRandom } from './overworld_random';

const data = resolve(__dirname, '../../data');
const refs = resolve(__dirname, '../../../refs/pokeyellow');
const map = (name: string): MapData => JSON.parse(readFileSync(resolve(data, `maps/${name}.json`), 'utf8'));
const programs = (): { textPointers: Record<string, { call: string; program?: string }[]>;
  programs: Record<string, { op: string; program?: string; text?: string }[]> } =>
  JSON.parse(readFileSync(resolve(data, 'text_programs.json'), 'utf8'));

beforeAll(async () => { await loadBattleData(); await loadToggleableObjects(); });

it('extracts Route 11 and both gates at their cartridge IDs, dimensions, tilesets and connections', () => {
  expect(EXTRACTABLE_MAPS).toMatchObject({ Route11: 0x16, Route11Gate1F: 0x54, Route11Gate2F: 0x56 });
  expect(MAP_TEXT_PTRS.Route11).toMatchObject({ bank: 0x16, count: 11 });
  expect(MAP_TEXT_PTRS.Route11Gate1F).toMatchObject({ bank: 0x12, count: 1 });
  expect(MAP_TEXT_PTRS.Route11Gate2F).toMatchObject({ bank: 0x12, count: 4 });
  expect(map('Route11')).toMatchObject({ name: 'Route11', width: 30, height: 9, tileset: 'OVERWORLD',
    connections: [
      { direction: 'west', mapName: 'VermilionCity', offset: -4 },
      { direction: 'east', mapName: 'Route12', offset: -27 },
    ] });
  expect(map('VermilionCity').connections).toContainEqual({ direction: 'east', mapName: 'Route11', offset: 4 });
  expect(map('Route12').connections).toContainEqual({ direction: 'west', mapName: 'Route11', offset: 27 });
  expect([map('Route11Gate1F').width, map('Route11Gate1F').height, map('Route11Gate1F').tileset]).toEqual([4, 5, 'GATE']);
  expect([map('Route11Gate2F').width, map('Route11Gate2F').height, map('Route11Gate2F').tileset]).toEqual([4, 4, 'GATE']);
  expect(resolveLastMap('Route11Gate1F')).toBe('Route11');
});

it('keeps Route 11 warps, sign, hidden Escape Rope and ten trainer rows in cartridge object order', () => {
  const route = map('Route11');
  expect(route.warps).toEqual([
    { x: 49, y: 8, destMap: 'Route11Gate1F', destWarpId: 0 },
    { x: 49, y: 9, destMap: 'Route11Gate1F', destWarpId: 0 },
    { x: 58, y: 8, destMap: 'Route11Gate1F', destWarpId: 2 },
    { x: 58, y: 9, destMap: 'Route11Gate1F', destWarpId: 2 },
    { x: 4, y: 5, destMap: 'DiglettsCaveRoute11', destWarpId: 0 },
  ]);
  expect(route.signs.map(sign => [sign.x, sign.y, sign.text])).toEqual([[1, 5, "DIGLETT's CAVE"]]);
  expect(route.hiddenEvents).toEqual([{ x: 48, y: 5, item: 'ESCAPE_ROPE', flag: 'HIDDEN_ITEM_ROUTE_11_ESCAPE_ROPE' }]);
  expect(route.npcs.map(npc => [npc.id, npc.textId, npc.trainerClass, npc.trainerParty, npc.sightRange])).toEqual([
    ['gambler1', 1, 'GAMBLER', 0, 3], ['gambler2', 2, 'GAMBLER', 1, 2],
    ['youngster1', 3, 'YOUNGSTER', 8, 3], ['super_nerd1', 4, 'ENGINEER', 1, 3],
    ['youngster2', 5, 'YOUNGSTER', 9, 4], ['gambler3', 6, 'GAMBLER', 2, 3],
    ['gambler4', 7, 'GAMBLER', 3, 3], ['youngster3', 8, 'YOUNGSTER', 10, 4],
    ['super_nerd2', 9, 'ENGINEER', 2, 3], ['youngster4', 10, 'YOUNGSTER', 11, 4],
  ]);
  expect(route.npcs.map(npc => npc.sightRange)).toEqual([3, 2, 3, 3, 4, 3, 3, 4, 3, 4]);
  const trainerData = JSON.parse(readFileSync(resolve(data, 'trainers.json'), 'utf8')) as Record<string, { parties: unknown[][] }>;
  expect(route.npcs.map(npc => trainerData[npc.trainerClass!]?.parties[npc.trainerParty!]?.length))
    .toEqual([2, 2, 1, 1, 2, 2, 2, 3, 3, 2]);
  const wild = JSON.parse(readFileSync(resolve(data, 'wild/Route11.json'), 'utf8')) as { grassRate: number; grass: { level: number; pokemon: string }[]; waterRate: number; water: unknown[] };
  expect([wild.grassRate, wild.grass[0], wild.waterRate, wild.water]).toEqual([
    15, { level: 16, pokemon: 'PIDGEY' }, 0, [],
  ]);
  expect(getToggleableObjectCount()).toBe(239); // F1 adds no map toggle rows or save-layout bits.
});

it('maps every extracted hidden item coordinate to the cartridge HiddenItemCoords table', () => {
  const constants = readFileSync(resolve(refs, 'constants/map_constants.asm'), 'utf8');
  const idByConstant = new Map([...constants.matchAll(/map_const\s+([A-Z0-9_]+),[^\r\n]*;\s*\$([0-9a-f]+)/gi)]
    .map(([, name, hex]) => [name.toUpperCase(), Number.parseInt(hex, 16)]));
  const hiddenSource = readFileSync(resolve(refs, 'data/events/hidden_item_coords.asm'), 'utf8');
  const sourceRows = [...hiddenSource.matchAll(/^\s*hidden_item\s+([A-Z0-9_]+),\s*(\d+),\s*(\d+)/gmi)]
    .map(([, mapConstant, x, y]) => ({ mapId: idByConstant.get(mapConstant.toUpperCase()), x: Number(x), y: Number(y) }))
    .filter(row => row.mapId !== undefined);
  for (const [name, mapId] of Object.entries(EXTRACTABLE_MAPS)) {
    const expected = sourceRows.filter(row => row.mapId === mapId).map(({ x, y }) => `${x},${y}`).sort();
    const hiddenEvents = map(name).hiddenEvents ?? [];
    const actual = hiddenEvents.filter(event => event.item && event.flag).map(event => `${event.x},${event.y}`).sort();
    expect(actual, name).toEqual(expected);
    expect(hiddenEvents.filter(event => event.item).every(event => !!event.flag), name).toBe(true);
  }
});

it('uses Route 11 grass rate 15 and its first PIDGEY L16 slot at the rate boundary', async () => {
  await loadWildEncounters('Route11');
  const grass = { inGrass: true, inWater: false, indoor: false, forest: false,
    controlled: false, movementBlocked: false, onDoorOrWarp: false, outsideMap: false, cooldown: 0, disabled: false };
  installOverworldRandom({ hRandomAdd: 14, hRandomSub: 0, carry: 0, random: () => 0 });
  const encounter = tryWildEncounter(grass)!;
  expect([encounter.species.id, encounter.level]).toEqual([16, 16]);
  installOverworldRandom({ hRandomAdd: 15, hRandomSub: 0, carry: 0, random: () => 0 });
  expect(tryWildEncounter(grass)).toBeNull();
});

it('extracts both gate warp sets and wires the upstairs text programs without autobox', () => {
  const one = map('Route11Gate1F'), two = map('Route11Gate2F');
  expect(one.warps).toEqual([
    { x: 0, y: 4, destMap: 'Route11', destWarpId: 0 }, { x: 0, y: 5, destMap: 'Route11', destWarpId: 1 },
    { x: 7, y: 4, destMap: 'Route11', destWarpId: 2 }, { x: 7, y: 5, destMap: 'Route11', destWarpId: 3 },
    { x: 6, y: 8, destMap: 'Route11Gate2F', destWarpId: 0 },
  ]);
  expect(two.warps).toEqual([{ x: 7, y: 7, destMap: 'Route11Gate1F', destWarpId: 4 }]);
  expect(one.npcs).toEqual([expect.objectContaining({ id: 'guard', x: 4, y: 1, textId: 1 })]);
  expect(two.npcs.map(npc => [npc.id, npc.x, npc.y, npc.textId])).toEqual([
    ['youngster', 4, 2, 1], ['oaks_aide', 2, 6, 2],
  ]);
  expect(two.signs.map(sign => [sign.textId, sign.x, sign.y])).toEqual([[3, 1, 2], [4, 6, 2]]);
  expect(mapAutoTextBox('Route11Gate2F')).toBe(false);
  for (const id of [1, 2, 3, 4]) expect(getTextHandler('Route11Gate2F', id)).toBeDefined();
  expect(programs().textPointers.Route11_TextPointers).toHaveLength(11);
  expect(programs().textPointers.Route11Gate1F_TextPointers).toEqual([{ call: 'text', program: 'Route11Gate1FGuardText' }]);
  expect(programs().textPointers.Route11Gate2F_TextPointers).toEqual(Array(4).fill({ call: 'handler' }));
});

it('matches the exact Route 11 trainer header ranges and hidden coordinate in the disassembly', () => {
  const trainerSource = readFileSync(resolve(refs, 'scripts/Route11.asm'), 'utf8');
  const ranges = [...trainerSource.matchAll(/trainer EVENT_BEAT_ROUTE_11_TRAINER_(\d+),\s*(\d+),/g)]
    .map(([, index, range]) => [Number(index), Number(range)]);
  expect(ranges).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index, i) => [index, [3, 2, 3, 3, 4, 3, 3, 4, 3, 4][i]]));
  const hidden = readFileSync(resolve(refs, 'data/events/hidden_events.asm'), 'utf8');
  expect(hidden).toMatch(/hidden_event\s+48,\s*5,\s*HiddenItems,\s*ESCAPE_ROPE/);
  expect(readFileSync(resolve(refs, 'data/events/hidden_item_coords.asm'), 'utf8'))
    .toMatch(/hidden_item\s+ROUTE_11,\s*48,\s*5/);
});
