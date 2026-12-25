import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { TEXT_POINTER_TABLES } from '../rom/text_program_symbols';
import { getTextHandler } from '../story/text_handlers';
import '../story/route15_gate';
import { mapAutoTextBox } from '../text/auto_text_box';
import { loadWildEncounters, tryWildEncounter } from '../battle/encounter';
import { loadBattleData } from '../battle/data';
import { Npc } from './npc';
import { Player } from './player';
import { sightOf } from './map_trainers';
import { installOverworldRandom } from './overworld_random';
import { getToggleableObjectCount, loadToggleableObjects, toggleableObjectIndex, TOGGLE } from './toggleable_objects';

const refs = resolve(__dirname, '../../../refs/pokeyellow');
const data = resolve(__dirname, '../../data');
const map = (name: string): MapData => JSON.parse(readFileSync(resolve(data, `maps/${name}.json`), 'utf8')) as MapData;
const programs = (): { textPointers: Record<string, { call: string; program?: string }[]>; programs: Record<string, unknown[]> } =>
  JSON.parse(readFileSync(resolve(data, 'text_programs.json'), 'utf8'));

beforeAll(async () => { await loadToggleableObjects(); await loadBattleData(); });

it('extracts Route 13-15, their signed connections, border and all five music-map IDs', () => {
  expect(EXTRACTABLE_MAPS).toMatchObject({ Route13: 0x18, Route14: 0x19, Route15: 0x1a,
    Route15Gate1F: 0xb8, Route15Gate2F: 0xb9 });
  expect(map('Route12').connections).toContainEqual({ direction: 'south', mapName: 'Route13', offset: -20 });
  expect(map('Route13')).toMatchObject({ width: 30, height: 9, tileset: 'OVERWORLD', connections: [
    { direction: 'north', mapName: 'Route12', offset: 20 }, { direction: 'west', mapName: 'Route14', offset: 0 },
  ] });
  expect(map('Route14').connections).toEqual([
    { direction: 'west', mapName: 'Route15', offset: 18 }, { direction: 'east', mapName: 'Route13', offset: 0 },
  ]);
  expect(map('Route15')).toMatchObject({ width: 30, height: 9, tileset: 'OVERWORLD',
    connections: [{ direction: 'west', mapName: 'FuchsiaCity', offset: -4 },
      { direction: 'east', mapName: 'Route14', offset: -18 }] });
  expect([map('Route15Gate1F').width, map('Route15Gate1F').height, map('Route15Gate1F').tileset]).toEqual([4, 5, 'GATE']);
  expect([map('Route15Gate2F').width, map('Route15Gate2F').height, map('Route15Gate2F').tileset]).toEqual([4, 4, 'GATE']);
  expect(resolveLastMap('Route15Gate1F')).toBe('Route15');
  expect(Object.keys(programs().textPointers)).toContain('Route13_TextPointers');
  expect(MAP_TEXT_PTRS).toMatchObject({ Route13: { bank: 0x15, count: 13 }, Route14: { bank: 0x15, count: 11 },
    Route15: { bank: 0x16, count: 12 }, Route15Gate1F: { bank: 0x12, count: 1 }, Route15Gate2F: { bank: 0x12, count: 2 } });
  expect(TEXT_POINTER_TABLES).toContainEqual(['Route15Gate2F_TextPointers', 0x12, 0x55e4, 2]);
});

it('extracts every trainer header class, party number and sight range in ROM object order', () => {
  const expected: Record<string, [string, number, number][]> = {
    Route13: [
    ['BIRD_KEEPER', 0, 2], ['JR_TRAINER_F', 11, 2], ['JR_TRAINER_F', 12, 2], ['JR_TRAINER_F', 13, 2],
      ['JR_TRAINER_F', 14, 4], ['BIRD_KEEPER', 1, 2], ['BEAUTY', 3, 4], ['BEAUTY', 4, 2],
      ['BIKER', 0, 2], ['BIRD_KEEPER', 2, 4],
    ],
    Route14: [
      ['BIRD_KEEPER', 13, 2], ['BIRD_KEEPER', 14, 2], ['BIRD_KEEPER', 15, 4], ['BIRD_KEEPER', 16, 3],
      ['BIRD_KEEPER', 3, 3], ['BIRD_KEEPER', 4, 4], ['BIKER', 12, 4], ['BIKER', 13, 4], ['BIKER', 14, 3], ['BIKER', 1, 4],
    ],
    Route15: [
      ['JR_TRAINER_F', 19, 2], ['JR_TRAINER_F', 20, 3], ['BIRD_KEEPER', 5, 3], ['BIRD_KEEPER', 6, 3],
      ['BEAUTY', 8, 2], ['BEAUTY', 9, 3], ['BIKER', 2, 3], ['BIKER', 3, 3], ['JR_TRAINER_F', 21, 3], ['JR_TRAINER_F', 22, 3],
    ],
  };
  for (const [name, rows] of Object.entries(expected)) {
    const actual = map(name).npcs.slice(0, 10).map(npc => [npc.trainerClass, npc.trainerParty, npc.sightRange]);
    expect(actual, name).toEqual(rows);
    const asm = readFileSync(resolve(refs, `scripts/${name}.asm`), 'utf8');
    expect([...asm.matchAll(/trainer EVENT_BEAT_ROUTE_1[345]_TRAINER_(\d+),\s*(\d+),/g)]
      .map(([, index, range]) => [Number(index), Number(range)]), name)
      .toEqual(rows.map(([, , range], index) => [index, range]));
  }
  expect(Object.values(expected).flat()).toHaveLength(30);
});

it('passes each extracted trainer sight range unchanged to TrainerEngage', () => {
  const player = new Player();
  for (const name of ['Route13', 'Route14', 'Route15']) {
    for (const [slot, npc] of map(name).npcs.entries()) {
      if (npc.trainerClass === undefined) continue;
      expect(sightOf(new Npc(npc), player, slot + 1)?.engageDistance, `${name}:${npc.id}`)
        .toBe(npc.sightRange! * 16);
    }
  }
});

it('keeps all signs, the TM RAGE toggle, hidden items, gate warps and hidden binocular event', () => {
  expect(map('Route13').signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[11, 15, 13], [12, 33, 5], [13, 31, 11]]);
  expect(map('Route14').signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[11, 17, 13]]);
  expect(map('Route15').signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[12, 39, 9]]);
  expect(map('Route13').hiddenEvents).toEqual([
    { x: 1, y: 14, item: 'PP_UP', flag: 'HIDDEN_ITEM_ROUTE_13_PP_UP' },
    { x: 16, y: 13, item: 'CALCIUM', flag: 'HIDDEN_ITEM_ROUTE_13_CALCIUM' },
  ]);
  expect(map('Route15').npcs[10]).toMatchObject({ id: 'tm_rage', objectId: 11, x: 18, y: 5, item: 'TM20', object: true });
  expect(TOGGLE.ROUTE_15_ITEM).toBe(0x21);
  expect(toggleableObjectIndex('Route15', 11)).toBe(TOGGLE.ROUTE_15_ITEM);
  expect(getToggleableObjectCount()).toBe(239);
  expect(map('Route15Gate1F').warps).toEqual([
    { x: 0, y: 4, destMap: 'Route15', destWarpId: 0 }, { x: 0, y: 5, destMap: 'Route15', destWarpId: 1 },
    { x: 7, y: 4, destMap: 'Route15', destWarpId: 2 }, { x: 7, y: 5, destMap: 'Route15', destWarpId: 3 },
    { x: 6, y: 8, destMap: 'Route15Gate2F', destWarpId: 0 },
  ]);
  expect(map('Route15Gate2F').warps).toEqual([{ x: 7, y: 7, destMap: 'Route15Gate1F', destWarpId: 4 }]);
  expect(map('Route15Gate2F').hiddenEvents).toEqual([
    { x: 1, y: 2, facing: 'up', scriptId: 'ROUTE15_GATE_LEFT_BINOCULARS' },
  ]);
  expect(map('Route15Gate2F').signs.map(sign => [sign.textId, sign.x, sign.y])).toEqual([[2, 6, 2]]);
  expect(map('Route15Gate1F').npcs).toEqual([expect.objectContaining({ id: 'guard', x: 4, y: 1, textId: 1 })]);
  expect(map('Route15Gate2F').npcs).toEqual([expect.objectContaining({ id: 'oaks_aide', x: 4, y: 2, textId: 1 })]);
  expect(mapAutoTextBox('Route15Gate2F')).toBe(false);
  expect(getTextHandler('Route15Gate2F', 1)).toBeDefined();
  expect(getTextHandler('Route15Gate2F', 2)).toBeDefined();
});

it.each([
  ['Route13', 43, 25], ['Route14', 43, 26], ['Route15', 43, 26],
] as const)('%s rolls its 15%% grass boundary and first slot', async (name, species, level) => {
  await loadWildEncounters(name);
  const grass = { inGrass: true, inWater: false, indoor: false, forest: false, controlled: false,
    movementBlocked: false, onDoorOrWarp: false, outsideMap: false, cooldown: 0, disabled: false };
  installOverworldRandom({ hRandomAdd: 14, hRandomSub: 0, carry: 0, random: () => 0 });
  expect(tryWildEncounter(grass)).toMatchObject({ species: { id: species }, level });
  installOverworldRandom({ hRandomAdd: 15, hRandomSub: 0, carry: 0, random: () => 0 });
  expect(tryWildEncounter(grass)).toBeNull();
});
