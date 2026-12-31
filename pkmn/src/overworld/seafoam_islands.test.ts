// H1 checkpoint-02a: the five Seafoam Islands floors' data against notes/414 §9.2 and pret's objects, warps and text.
import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { MapData } from '../core';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { TEXT_POINTER_TABLES, TEXT_PROGRAM_SYMBOLS } from '../rom/text_program_symbols';
import { TOGGLE } from './toggleable_objects';
import { finishBoulderDust, resetMiscFlags } from '../events';
import { holdDungeonWarpUntilSteppedOff } from './dungeon_warp';
import type { Npc } from './npc';
import { seafoamFloorScript } from './seafoam_islands';
import { setSpriteIndex } from './sprite_index';

const DATA = resolve(__dirname, '../../data');
const FLOORS = ['SeafoamIslands1F', 'SeafoamIslandsB1F', 'SeafoamIslandsB2F', 'SeafoamIslandsB3F', 'SeafoamIslandsB4F'] as const;
const map = (name: string): MapData => JSON.parse(readFileSync(resolve(DATA, 'maps', `${name}.json`), 'utf8')) as MapData;
const textPrograms = JSON.parse(readFileSync(resolve(DATA, 'text_programs.json'), 'utf8')) as {
  programs: Record<string, unknown>; textPointers: Record<string, { call: string; program?: string }[]>;
};

it('gives the five floors the §9.2 map IDs, and resolves the first floor\'s LAST_MAP to Route 20', () => {
  expect(FLOORS.map(name => EXTRACTABLE_MAPS[name])).toEqual([0xc0, 0x9f, 0xa0, 0xa1, 0xa2]);
  expect(resolveLastMap('SeafoamIslands1F')).toBe('Route20');
});

it('makes every floor 15 by 9 blocks of CAVERN with no connections, music dungeon2 and palette CAVE', () => {
  for (const name of FLOORS) {
    const data = map(name);
    expect([name, data.width, data.height, data.tileset, data.connections], name).toEqual([name, 15, 9, 'CAVERN', []]);
    expect([name, getMapMusic(name), getMapPalette(name)], name).toEqual([name, 'dungeon2', 'CAVE']);
  }
});

it('has the warps of §9.2, zero-based, in pret\'s order', () => {
  const warps = (name: string) => map(name).warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId]);
  expect(warps('SeafoamIslands1F')).toEqual([[4, 17, 'Route20', 0], [5, 17, 'Route20', 0], [26, 17, 'Route20', 1], [27, 17, 'Route20', 1],
    [7, 5, 'SeafoamIslandsB1F', 1], [25, 3, 'SeafoamIslandsB1F', 6], [23, 15, 'SeafoamIslandsB1F', 4]]);
  expect(warps('SeafoamIslandsB1F')).toEqual([[4, 2, 'SeafoamIslandsB2F', 0], [7, 5, 'SeafoamIslands1F', 4], [13, 7, 'SeafoamIslandsB2F', 2],
    [19, 15, 'SeafoamIslandsB2F', 3], [23, 15, 'SeafoamIslands1F', 6], [25, 11, 'SeafoamIslandsB2F', 5], [25, 3, 'SeafoamIslands1F', 5]]);
  expect(warps('SeafoamIslandsB2F')).toEqual([[5, 3, 'SeafoamIslandsB1F', 0], [5, 13, 'SeafoamIslandsB3F', 0], [13, 7, 'SeafoamIslandsB1F', 2],
    [19, 15, 'SeafoamIslandsB1F', 3], [25, 3, 'SeafoamIslandsB3F', 3], [25, 11, 'SeafoamIslandsB1F', 5], [25, 14, 'SeafoamIslandsB3F', 4]]);
  expect(warps('SeafoamIslandsB3F')).toEqual([[5, 12, 'SeafoamIslandsB2F', 1], [8, 6, 'SeafoamIslandsB4F', 2], [25, 4, 'SeafoamIslandsB4F', 3],
    [25, 3, 'SeafoamIslandsB2F', 4], [25, 14, 'SeafoamIslandsB2F', 6], [20, 17, 'SeafoamIslandsB4F', 0], [21, 17, 'SeafoamIslandsB4F', 1]]);
  expect(warps('SeafoamIslandsB4F')).toEqual([[20, 17, 'SeafoamIslandsB3F', 5], [21, 17, 'SeafoamIslandsB3F', 6],
    [11, 7, 'SeafoamIslandsB3F', 1], [25, 4, 'SeafoamIslandsB3F', 2]]);
});

it('has the objects of §9.2, and only the pushable boulders carry a movement byte', () => {
  const objects = (name: string) => map(name).npcs.map(npc => ({ id: npc.id, x: npc.x, y: npc.y, object: npc.object === true,
    movementByte2: (npc as { movementByte2?: number }).movementByte2 }));
  expect(objects('SeafoamIslands1F')).toEqual([{ id: 'boulder1', x: 18, y: 10, object: true, movementByte2: 0x10 },
    { id: 'boulder2', x: 26, y: 7, object: true, movementByte2: 0x10 }]);
  expect(objects('SeafoamIslandsB1F')).toEqual([{ id: 'boulder1', x: 17, y: 6, object: true, movementByte2: 0x10 },
    { id: 'boulder2', x: 22, y: 6, object: true, movementByte2: 0x10 }]);
  expect(objects('SeafoamIslandsB2F')).toEqual([{ id: 'boulder1', x: 18, y: 6, object: true, movementByte2: 0x10 },
    { id: 'boulder2', x: 23, y: 6, object: true, movementByte2: 0x10 }]);
  expect(objects('SeafoamIslandsB3F')).toEqual([{ id: 'boulder1', x: 5, y: 14, object: true, movementByte2: 0x10 },
    { id: 'boulder2', x: 3, y: 15, object: true, movementByte2: 0x10 }, { id: 'boulder3', x: 8, y: 14, object: true, movementByte2: 0x10 },
    { id: 'boulder4', x: 9, y: 14, object: true, movementByte2: 0x10 }, { id: 'boulder5', x: 18, y: 6, object: true, movementByte2: undefined },
    { id: 'boulder6', x: 19, y: 6, object: true, movementByte2: undefined }]);
  // ARTICUNO is a scripted trainer-sprite object with no dialogue, facing down (SPRITE_BIRD, DOWN).
  expect(objects('SeafoamIslandsB4F')).toEqual([{ id: 'boulder1', x: 4, y: 15, object: true, movementByte2: undefined },
    { id: 'boulder2', x: 5, y: 15, object: true, movementByte2: undefined }, { id: 'articuno', x: 6, y: 1, object: false, movementByte2: undefined }]);
  const articuno = map('SeafoamIslandsB4F').npcs[2]!;
  expect([articuno.sprite, articuno.direction, articuno.movement, articuno.dialogue]).toEqual(['bird', 'down', 'stay', '']);
});

it('signs and hidden items: B4F\'s two signs, and one hidden item each on B2F, B3F and B4F only', () => {
  expect(map('SeafoamIslandsB4F').signs.map(({ x, y, text }) => [x, y, text])).toEqual([
    [9, 15, 'Boulders might\nchange the flow\nof water!'], [23, 1, 'DANGER\nFast current!']]);
  for (const name of ['SeafoamIslands1F', 'SeafoamIslandsB1F', 'SeafoamIslandsB3F']) expect(map(name).signs, name).toEqual([]);
  expect(map('SeafoamIslandsB2F').hiddenEvents).toEqual([{ x: 15, y: 15, item: 'NUGGET', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B2F_NUGGET' }]);
  expect(map('SeafoamIslandsB3F').hiddenEvents).toEqual([{ x: 9, y: 16, item: 'MAX_ELIXER', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B3F_MAX_ELIXER' }]);
  expect(map('SeafoamIslandsB4F').hiddenEvents).toEqual([{ x: 25, y: 17, item: 'ULTRA_BALL', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B4F_ULTRA_BALL' }]);
  for (const name of ['SeafoamIslands1F', 'SeafoamIslandsB1F']) expect(map(name).hiddenEvents ?? [], name).toEqual([]);
});

it('gives each floor its TextPointers: BoulderText for every boulder, and B4F\'s handler and two signs', () => {
  const boulder = { call: 'text', program: 'BoulderText' };
  expect(MAP_TEXT_PTRS.SeafoamIslands1F).toMatchObject({ bank: 0x11, offset: 0x11 * 0x4000 + 0x08ec, count: 2 });
  expect(MAP_TEXT_PTRS.SeafoamIslandsB1F).toMatchObject({ bank: 0x11, offset: 0x11 * 0x4000 + 0x25e1, count: 2 });
  expect(MAP_TEXT_PTRS.SeafoamIslandsB2F).toMatchObject({ bank: 0x11, offset: 0x11 * 0x4000 + 0x271d, count: 2 });
  expect(MAP_TEXT_PTRS.SeafoamIslandsB3F).toMatchObject({ bank: 0x11, offset: 0x11 * 0x4000 + 0x2909, count: 6 });
  expect(MAP_TEXT_PTRS.SeafoamIslandsB4F).toMatchObject({ bank: 0x11, offset: 0x11 * 0x4000 + 0x2aee, count: 5 });
  expect(TEXT_POINTER_TABLES).toEqual(expect.arrayContaining([
    ['SeafoamIslands1F_TextPointers', 0x11, 0x48ec, 2], ['SeafoamIslandsB1F_TextPointers', 0x11, 0x65e1, 2],
    ['SeafoamIslandsB2F_TextPointers', 0x11, 0x671d, 2], ['SeafoamIslandsB3F_TextPointers', 0x11, 0x6909, 6],
    ['SeafoamIslandsB4F_TextPointers', 0x11, 0x6aee, 5],
  ]));
  expect(textPrograms.textPointers.SeafoamIslands1F_TextPointers).toEqual([boulder, boulder]);
  expect(textPrograms.textPointers.SeafoamIslandsB1F_TextPointers).toEqual([boulder, boulder]);
  expect(textPrograms.textPointers.SeafoamIslandsB2F_TextPointers).toEqual([boulder, boulder]);
  expect(textPrograms.textPointers.SeafoamIslandsB3F_TextPointers).toEqual(Array.from({ length: 6 }, () => boulder));
  expect(textPrograms.textPointers.SeafoamIslandsB4F_TextPointers).toEqual([boulder, boulder, { call: 'handler' },
    { call: 'text', program: 'SeafoamIslandsB4FBouldersSignText' }, { call: 'text', program: 'SeafoamIslandsB4FDangerSignText' }]);
  // B4F's roots and far children (pret's symbols: scripts/SeafoamIslandsB4F.asm, and the signs' bank-27 children).
  expect(TEXT_PROGRAM_SYMBOLS).toEqual(expect.arrayContaining([
    ['SeafoamIslandsB4FArticunoBattleText', 0x11, 0x6b14, true], ['_SeafoamIslandsB4FArticunoBattleText', 0x27, 0x5e12, false],
    ['SeafoamIslandsB4FBouldersSignText', 0x11, 0x6b24, true], ['_SeafoamIslandsB4FBouldersSignText', 0x27, 0x5e1b, false],
    ['SeafoamIslandsB4FDangerSignText', 0x11, 0x6b29, true], ['_SeafoamIslandsB4FDangerSignText', 0x27, 0x5e45, false],
  ]));
  for (const label of ['BoulderText', '_BoulderText', 'SeafoamIslandsB4FArticunoBattleText', '_SeafoamIslandsB4FArticunoBattleText',
    'SeafoamIslandsB4FBouldersSignText', '_SeafoamIslandsB4FBouldersSignText', 'SeafoamIslandsB4FDangerSignText', '_SeafoamIslandsB4FDangerSignText']) {
    expect(textPrograms.programs, label).toHaveProperty([label]);
  }
});

it('pins the floors\' toggle constants to the rows of data/maps/toggleable_objects.asm (B3F\'s switches skip objects 1 and 4)', () => {
  expect([TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1,
    TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2,
    TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3,
    TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2,
    TOGGLE.ARTICUNO]).toEqual([0xdf, 0xe0, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xeb]);
});

// SeafoamIslandsB3F_Script down to .runCurrentMapScript (scripts/SeafoamIslandsB3F.asm:1-45): `ret nc` after a push that
// missed, `jr .runCurrentMapScript` after a drop, `ret nz` when a fall starts, and the table on every other pass.
it('B3F\'s script table runs after a drop and with no push, not after a push that missed nor when a fall starts', () => {
  const boulders = (x: number, y: number) => [{ mapStepX: x, mapStepY: y, data: { objectId: 1 }, hidden: false }] as unknown as Npc[];
  const run = (npcs: Npc[], pushed: boolean, square = { x: 10, y: 10 }, battleLost = false) => {
    resetMiscFlags(); setSpriteIndex(1);
    if (pushed) finishBoulderDust();
    const { fall, table } = seafoamFloorScript('SeafoamIslandsB3F', npcs, () => {}, square, battleLost);
    return [fall?.type ?? null, table];
  };
  expect(run([], false), 'no push').toEqual([null, true]);
  expect(run(boulders(4, 15), true), 'a push that missed the holes').toEqual([null, false]);
  expect(run(boulders(3, 16), true), 'a drop into the left hole').toEqual([null, true]);
  expect(run(boulders(6, 16), true), 'a drop into the right hole').toEqual([null, true]);
  expect(run([], false, { x: 3, y: 16 }), 'the player on a hole').toEqual(['dungeonWarp', false]);
  expect(run([], false, { x: 3, y: 16 }, true), 'on a hole on the blackout\'s pass').toEqual([null, false]);
  holdDungeonWarpUntilSteppedOff('SeafoamIslandsB3F', 3, 16);
  expect(run([], false, { x: 3, y: 16 }), 'on a hole whose map could not be loaded').toEqual([null, false]);
  expect(run([], false), 'off it again').toEqual([null, true]);
});
