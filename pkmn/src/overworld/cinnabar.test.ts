import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import type { MapData } from '../core';
import { Bag } from '../items';
import { getMapMusic } from '../main';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { TEXT_POINTER_TABLES } from '../rom/text_program_symbols';
import { getMapPalette } from '../renderer/palettes';
import { clearFlag, hasFlag, setFlag } from '../events';
import { cinnabarIslandScript } from '../story/cinnabar_island';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;

it('registers Cinnabar Island and its six in-scope buildings with the two sea connections', () => {
  expect(EXTRACTABLE_MAPS).toMatchObject({
    CinnabarIsland: 0x08, CinnabarPokecenter: 0xab, CinnabarMart: 0xac,
    CinnabarLab: 0xa7, CinnabarLabTradeRoom: 0xa8, CinnabarLabMetronomeRoom: 0xa9, CinnabarLabFossilRoom: 0xaa,
  });
  expect(['PokemonMansion1F', 'CinnabarGym'].some(name => name in EXTRACTABLE_MAPS)).toBe(false);
  expect(MAP_TEXT_PTRS.CinnabarIsland).toMatchObject({ bank: 7, offset: 0x1c32a, count: 8 });
  expect(MAP_TEXT_PTRS.CinnabarPokecenter).toMatchObject({ bank: 0x1d, offset: 0x756ad, count: 5 });
  expect(MAP_TEXT_PTRS.CinnabarMart).toMatchObject({ bank: 0x1d, offset: 0x75710, count: 3 });
  expect(MAP_TEXT_PTRS.CinnabarLab).toMatchObject({ bank: 0x1d, offset: 0x7540b, count: 5 });
  expect(MAP_TEXT_PTRS.CinnabarLabTradeRoom).toMatchObject({ bank: 0x1d, offset: 0x7549f, count: 3 });
  expect(MAP_TEXT_PTRS.CinnabarLabMetronomeRoom).toMatchObject({ bank: 0x1d, offset: 0x75505, count: 5 });
  expect(MAP_TEXT_PTRS.CinnabarLabFossilRoom).toMatchObject({ bank: 0x1d, offset: 0x755af, count: 2 });
  expect(TEXT_POINTER_TABLES).toContainEqual(['CinnabarIsland_TextPointers', 7, 0x432a, 8]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['CinnabarPokecenter_TextPointers', 0x1d, 0x56ad, 5]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['CinnabarMart_TextPointers', 0x1d, 0x5710, 3]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['CinnabarLab_TextPointers', 0x1d, 0x540b, 5]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['CinnabarLabTradeRoom_TextPointers', 0x1d, 0x549f, 3]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['CinnabarLabMetronomeRoom_TextPointers', 0x1d, 0x5505, 5]);
  expect(TEXT_POINTER_TABLES).toContainEqual(['CinnabarLabFossilRoom_TextPointers', 0x1d, 0x55af, 2]);

  const island = map('CinnabarIsland'), center = map('CinnabarPokecenter'), mart = map('CinnabarMart');
  expect(island).toMatchObject({ width: 10, height: 9, tileset: 'OVERWORLD',
    connections: [{ direction: 'north', mapName: 'Route21', offset: 0 }, { direction: 'east', mapName: 'Route20', offset: 0 }],
    warps: [
      { x: 6, y: 3, destMap: 'UnknownMap_165', destWarpId: 1 },
      { x: 18, y: 3, destMap: 'UnknownMap_166', destWarpId: 0 },
      { x: 6, y: 9, destMap: 'CinnabarLab', destWarpId: 0 },
      { x: 11, y: 11, destMap: 'CinnabarPokecenter', destWarpId: 0 },
      { x: 15, y: 11, destMap: 'CinnabarMart', destWarpId: 0 },
    ],
  });
  expect(island.signs.map(({ x, y, textId }) => [x, y, textId])).toEqual([[9, 5, 3], [16, 11, 4], [12, 11, 5], [9, 11, 6], [13, 3, 7]]);
  expect(island.npcs.map(({ id, textId }) => [id, textId])).toEqual([['girl', 1], ['gambler', 2]]);
  expect(center.warps).toEqual([
    { x: 3, y: 7, destMap: 'CinnabarIsland', destWarpId: 3 },
    { x: 4, y: 7, destMap: 'CinnabarIsland', destWarpId: 3 },
  ]);
  expect(mart.warps).toEqual([
    { x: 3, y: 7, destMap: 'CinnabarIsland', destWarpId: 4 },
    { x: 4, y: 7, destMap: 'CinnabarIsland', destWarpId: 4 },
  ]);
  expect(center.hiddenEvents?.map(({ x, y, facing, program, scriptId }) => [x, y, facing, program, scriptId])).toEqual([
    [0, 4, 'left', 'CinnabarIslandPokecenterBenchGuyText', undefined],
    [13, 3, 'up', undefined, 'POKECENTER_PC'],
  ]);
  expect(mart.npcs[0]?.shopItems).toEqual(['ULTRA_BALL', 'GREAT_BALL', 'HYPER_POTION', 'MAX_REPEL', 'ESCAPE_ROPE', 'FULL_HEAL', 'REVIVE']);
  expect([resolveLastMap('CinnabarIsland'), resolveLastMap('CinnabarPokecenter'), resolveLastMap('CinnabarMart'), resolveLastMap('CinnabarLab')])
    .toEqual(['PalletTown', 'CinnabarIsland', 'CinnabarIsland', 'CinnabarIsland']);
  expect([getMapMusic('CinnabarIsland'), getMapMusic('CinnabarPokecenter'), getMapMusic('CinnabarMart'), getMapMusic('CinnabarLab')])
    .toEqual(['cinnabar', 'pokecenter', 'pokecenter', 'cinnabar']);
  expect(['CinnabarIsland', 'CinnabarPokecenter', 'CinnabarMart', 'CinnabarLab'].map(getMapPalette))
    .toEqual(['CINNABAR', 'CINNABAR', 'CINNABAR', 'CINNABAR']);
});

it('clears both Cinnabar world flags on each island pass and only locks the door without a bag key', () => {
  const bag = new Bag();
  setFlag('EVENT_MANSION_SWITCH_ON'); setFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
  const locked = cinnabarIslandScript({ x: 18, y: 4 }, bag);
  expect([hasFlag('EVENT_MANSION_SWITCH_ON'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')]).toEqual([false, false]);
  expect(locked).toEqual([
    { type: 'displayOpen', autoBox: true, spriteIndex: 8, playerFacing: 'up' },
    { type: 'printText', program: 'CinnabarIslandDoorIsLockedText' }, { type: 'displayClose', outerWait: true },
    { type: 'pushPlayer', direction: 'down' }, { type: 'wait', frames: 3 },
  ]);

  setFlag('EVENT_MANSION_SWITCH_ON'); setFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
  expect(cinnabarIslandScript({ x: 17, y: 4 }, bag)).toBeNull();
  expect([hasFlag('EVENT_MANSION_SWITCH_ON'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')]).toEqual([false, false]);

  expect(bag.add('SECRET_KEY')).toBe(true);
  setFlag('EVENT_MANSION_SWITCH_ON'); setFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
  expect(cinnabarIslandScript({ x: 18, y: 4 }, bag)).toBeNull();
  expect([hasFlag('EVENT_MANSION_SWITCH_ON'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')]).toEqual([false, false]);
  clearFlag('EVENT_MANSION_SWITCH_ON'); clearFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
});
