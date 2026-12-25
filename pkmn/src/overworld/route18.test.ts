import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import { Bag } from '../items';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { ROUTE16_GATE_1F_SCRIPT } from '../story/route16_gate';
import { route18Gate1FScript } from '../story/route18_gate';
import { FORCED_BIKE_OR_SURF_MAPS } from './bicycle';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { TEXT_POINTER_TABLES } from '../rom/text_program_symbols';

const DATA = resolve(__dirname, '../../data');
function json<T>(path: string): T { return JSON.parse(readFileSync(resolve(DATA, path), 'utf8')) as T; }
const map = (name: string) => json<MapData>(`maps/${name}.json`);

describe('F1 checkpoint-04b Route 18 extraction', () => {
  it('extracts both routes and gate floors with their exact ROM connections, doors and objects', () => {
    expect(EXTRACTABLE_MAPS).toMatchObject({ Route18: 0x1d, Route18Gate1F: 0xbe, Route18Gate2F: 0xbf });
    expect(map('Route17').connections).toEqual([
      { direction: 'north', mapName: 'Route16', offset: 0 },
      { direction: 'south', mapName: 'Route18', offset: 0 },
    ]);
    const route = map('Route18');
    expect(route).toMatchObject({ width: 25, height: 9, tileset: 'OVERWORLD', connections: [
      { direction: 'north', mapName: 'Route17', offset: 0 },
      { direction: 'east', mapName: 'FuchsiaCity', offset: -4 },
    ] });
    expect(route.hiddenEvents ?? []).toEqual([]);
    expect(route.warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId])).toEqual([
      [33, 8, 'Route18Gate1F', 0], [33, 9, 'Route18Gate1F', 0],
      [40, 8, 'Route18Gate1F', 2], [40, 9, 'Route18Gate1F', 2],
    ]);
    const debug = readFileSync(resolve(__dirname, '../debug.ts'), 'utf8');
    expect(debug).toContain("{ label: 'Route 18 (Cycling Road west)', map: 'Route18', warpId: 0, stepPos: { x: 10, y: 8 } }");
    expect(debug).toContain("{ label: 'Route 18 (Fuchsia east)', map: 'Route18', warpId: 0, stepPos: { x: 45, y: 8 } }");
    expect(debug).toContain("{ label: 'Route 18 Gate 1F', map: 'Route18Gate1F', warpId: 0 }");
    expect(debug).toContain("{ label: 'Route 18 Gate 2F', map: 'Route18Gate2F', warpId: 0 }");
    expect(route.signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[4, 43, 7], [5, 33, 5]]);
    expect(route.npcs.map(({ id, x, y, sprite, trainerClass, trainerParty, sightRange }) =>
      [id, x, y, sprite, trainerClass, trainerParty, sightRange])).toEqual([
      ['cooltrainer_m1', 36, 11, 'cooltrainer_m', 'BIRD_KEEPER', 7, 3],
      ['cooltrainer_m2', 40, 15, 'cooltrainer_m', 'BIRD_KEEPER', 8, 3],
      ['cooltrainer_m3', 42, 13, 'cooltrainer_m', 'BIRD_KEEPER', 9, 4],
    ]);

    const one = map('Route18Gate1F'), two = map('Route18Gate2F');
    expect(one).toMatchObject({ width: 4, height: 5, tileset: 'GATE' });
    expect(one.hiddenEvents ?? []).toEqual([]);
    expect(one.warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId])).toEqual([
      [0, 4, 'Route18', 0], [0, 5, 'Route18', 1], [7, 4, 'Route18', 2], [7, 5, 'Route18', 3],
      [6, 8, 'Route18Gate2F', 0],
    ]);
    expect(one.npcs.map(({ id, sprite, x, y }) => [id, sprite, x, y])).toEqual([['guard', 'guard', 4, 1]]);
    expect(two).toMatchObject({ width: 4, height: 4, tileset: 'GATE',
      warps: [{ x: 7, y: 7, destMap: 'Route18Gate1F', destWarpId: 4 }] });
    expect(two.hiddenEvents ?? []).toEqual([]);
    expect(two.signs.map(({ textId, x, y }) => [textId, x, y])).toEqual([[2, 1, 2], [3, 6, 2]]);
    expect(two.npcs.map(({ id, sprite, x, y, movement, walkDir }) => [id, sprite, x, y, movement, walkDir]))
      .toEqual([['cook', 'cook', 4, 2, 'walk', 'left_right']]);
    expect(resolveLastMap('Route18Gate1F')).toBe('Route18');
    expect(resolveLastMap('Route18Gate2F')).toBe('Route18');
  });

  it('extracts Route 18 text roots, route signs, grass and sound/palette settings', () => {
    expect(MAP_TEXT_PTRS.Route18).toMatchObject({ bank: 0x16, offset: 0x16 * 0x4000 + 0x197c, count: 5 });
    expect(MAP_TEXT_PTRS.Route18Gate1F).toMatchObject({ bank: 0x12, offset: 0x12 * 0x4000 + 0x18a4, count: 2 });
    expect(MAP_TEXT_PTRS.Route18Gate2F).toMatchObject({ bank: 0x12, offset: 0x12 * 0x4000 + 0x190f, count: 3 });
    expect(TEXT_POINTER_TABLES).toContainEqual(['Route18_TextPointers', 0x16, 0x597c, 5]);
    expect(TEXT_POINTER_TABLES).toContainEqual(['Route18Gate1F_TextPointers', 0x12, 0x58a4, 2]);
    expect(TEXT_POINTER_TABLES).toContainEqual(['Route18Gate2F_TextPointers', 0x12, 0x590f, 3]);
    const texts = json<{ textPointers: Record<string, { call: string; program?: string }[]> }>('text_programs.json');
    expect(texts.textPointers.Route18_TextPointers?.map(row => row.call)).toEqual(['handler', 'handler', 'handler', 'text', 'text']);
    expect(texts.textPointers.Route18Gate1F_TextPointers?.map(row => row.call)).toEqual(['handler', 'text']);
    expect(texts.textPointers.Route18Gate2F_TextPointers?.map(row => row.call)).toEqual(['handler', 'handler', 'handler']);
    expect(map('Route18').signs.map(sign => sign.text)).toEqual([
      'ROUTE 18\nCELADON CITY -\nFUCHSIA CITY', 'CYCLING ROAD\nNo pedestrians\npermitted!',
    ]);
    const wild = json<{ grassRate: number; grass: { level: number; pokemon: string }[]; waterRate: number; water: unknown[] }>('wild/Route18.json');
    expect([wild.grassRate, wild.grass[0], wild.waterRate, wild.water]).toEqual([25, { level: 22, pokemon: 'SPEAROW' }, 0, []]);
    expect([getMapPalette('Route18'), getMapMusic('Route18')]).toEqual(['ROUTE', 'routes3']);
    expect([getMapPalette('Route18Gate1F'), getMapPalette('Route18Gate2F'), getMapMusic('Route18Gate1F'), getMapMusic('Route18Gate2F')])
      .toEqual(['ROUTE', 'ROUTE', 'cities1', 'cities1']);
  });

  it('uses the existing CheckForceBikeOrSurf entries only on the two west-door tiles', () => {
    expect(FORCED_BIKE_OR_SURF_MAPS.filter(row => row.mapName === 'Route18')).toEqual([
      { mapName: 'Route18', x: 33, y: 8, mode: 'bike' },
      { mapName: 'Route18', x: 33, y: 9, mode: 'bike' },
    ]);
  });

  it('parameterizes the exact Route18Gate1F UP press count, including zero at (4,3)', () => {
    const bag = new Bag();
    for (const y of [3, 4, 5, 6]) {
      const commands = route18Gate1FScript(ROUTE16_GATE_1F_SCRIPT.DEFAULT, bag, 4, y, {
        hasFlag: () => false, bag, ownedCount: 0, facing: 'up', step: { x: 4, y }, party: [], textId: 2,
      });
      expect(commands?.filter(command => command.type === 'pushPlayer').map(command =>
        command.type === 'pushPlayer' ? command.direction : null)).toEqual(Array(y - 3).fill('up'));
    }
  });
});
