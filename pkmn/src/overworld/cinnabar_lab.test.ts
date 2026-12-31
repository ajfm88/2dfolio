import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, {
  window: { addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
}));
import type { MapData } from '../core';
import { getMapMusic } from '../main';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { getMapPalette } from '../renderer/palettes';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const objects = (name: string) => map(name).npcs.map(({ id, sprite, textId, objectId, x, y, movement, direction, walkDir }) =>
  [id, sprite, textId, objectId, x, y, movement, direction ?? null, walkDir ?? null]);
const signs = (name: string) => map(name).signs.map(({ textId, x, y }) => [textId, x, y]);

it('pins the four Lab map headers, warps, object order, signs, PCs, music and palette', () => {
  expect({
    CinnabarLab: EXTRACTABLE_MAPS.CinnabarLab,
    CinnabarLabTradeRoom: EXTRACTABLE_MAPS.CinnabarLabTradeRoom,
    CinnabarLabMetronomeRoom: EXTRACTABLE_MAPS.CinnabarLabMetronomeRoom,
    CinnabarLabFossilRoom: EXTRACTABLE_MAPS.CinnabarLabFossilRoom,
  }).toEqual({ CinnabarLab: 0xa7, CinnabarLabTradeRoom: 0xa8, CinnabarLabMetronomeRoom: 0xa9, CinnabarLabFossilRoom: 0xaa });
  expect(resolveLastMap('CinnabarLab')).toBe('CinnabarIsland');

  const lab = map('CinnabarLab');
  expect([lab.width, lab.height, lab.tileset, lab.connections]).toEqual([9, 4, 'LAB', []]);
  expect(lab.warps).toEqual([
    { x: 2, y: 7, destMap: 'CinnabarIsland', destWarpId: 2 },
    { x: 3, y: 7, destMap: 'CinnabarIsland', destWarpId: 2 },
    { x: 8, y: 4, destMap: 'CinnabarLabTradeRoom', destWarpId: 0 },
    { x: 12, y: 4, destMap: 'CinnabarLabMetronomeRoom', destWarpId: 0 },
    { x: 16, y: 4, destMap: 'CinnabarLabFossilRoom', destWarpId: 0 },
  ]);
  expect(objects('CinnabarLab')).toEqual([['fishing_guru', 'fishing_guru', 1, 1, 1, 3, 'stay', null, null]]);
  expect(signs('CinnabarLab')).toEqual([[2, 3, 2], [3, 9, 4], [4, 13, 4], [5, 17, 4]]);

  const trade = map('CinnabarLabTradeRoom');
  expect([trade.width, trade.height, trade.tileset, trade.connections]).toEqual([4, 4, 'LAB', []]);
  expect(trade.warps).toEqual([
    { x: 2, y: 7, destMap: 'CinnabarLab', destWarpId: 2 },
    { x: 3, y: 7, destMap: 'CinnabarLab', destWarpId: 2 },
  ]);
  expect(objects('CinnabarLabTradeRoom')).toEqual([
    ['super_nerd', 'super_nerd', 1, 1, 3, 2, 'stay', 'down', null],
    ['gramps', 'gramps', 2, 2, 1, 4, 'stay', null, null],
    ['beauty', 'beauty', 3, 3, 5, 5, 'stay', 'up', null],
  ]);
  expect(signs('CinnabarLabTradeRoom')).toEqual([]);

  const metro = map('CinnabarLabMetronomeRoom');
  expect([metro.width, metro.height, metro.tileset, metro.connections]).toEqual([4, 4, 'LAB', []]);
  expect(metro.warps).toEqual([
    { x: 2, y: 7, destMap: 'CinnabarLab', destWarpId: 3 },
    { x: 3, y: 7, destMap: 'CinnabarLab', destWarpId: 3 },
  ]);
  expect(objects('CinnabarLabMetronomeRoom')).toEqual([
    ['scientist1', 'scientist', 1, 1, 7, 2, 'stay', 'down', null],
    ['scientist2', 'scientist', 2, 2, 2, 3, 'walk', null, 'left_right'],
  ]);
  expect(signs('CinnabarLabMetronomeRoom')).toEqual([[3, 0, 4], [4, 1, 4], [5, 2, 1]]);

  const fossil = map('CinnabarLabFossilRoom');
  expect([fossil.width, fossil.height, fossil.tileset, fossil.connections]).toEqual([4, 4, 'LAB', []]);
  expect(fossil.warps).toEqual([
    { x: 2, y: 7, destMap: 'CinnabarLab', destWarpId: 4 },
    { x: 3, y: 7, destMap: 'CinnabarLab', destWarpId: 4 },
  ]);
  expect(objects('CinnabarLabFossilRoom')).toEqual([
    ['scientist1', 'scientist', 1, 1, 5, 2, 'walk', null, 'left_right'],
    ['scientist2', 'scientist', 2, 2, 7, 6, 'stay', 'up', null],
  ]);
  expect(signs('CinnabarLabFossilRoom')).toEqual([]);
  expect(fossil.hiddenEvents).toEqual([
    { x: 0, y: 4, scriptId: 'POKECENTER_PC', facing: 'up' },
    { x: 2, y: 4, scriptId: 'POKECENTER_PC', facing: 'up' },
  ]);

  const names = ['CinnabarLab', 'CinnabarLabTradeRoom', 'CinnabarLabMetronomeRoom', 'CinnabarLabFossilRoom'];
  expect(names.map(getMapMusic)).toEqual(['cinnabar', 'cinnabar', 'cinnabar', 'cinnabar']);
  expect(names.map(getMapPalette)).toEqual(['CINNABAR', 'CINNABAR', 'CINNABAR', 'CINNABAR']);
});
