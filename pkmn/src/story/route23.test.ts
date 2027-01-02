import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import type { MapData } from '../core';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { BinaryReader } from '../rom/binary_reader';
import { EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { extractMap } from '../rom/extractors/maps';
import { readItemNames, readTrainerClassNames } from '../rom/extractors/text';
import { getTextHandler } from './text_handlers';
import { route22GateScript } from './route22_gate';
import { ROUTE23_BADGE_CHECKS } from './route23';

const DATA = resolve(__dirname, '../../data/maps');
const REFS = resolve(__dirname, '../../../refs/pokeyellow');
const map = (name: string): MapData => JSON.parse(readFileSync(resolve(DATA, `${name}.json`), 'utf8')) as MapData;

describe('I1 checkpoint-03 map data', () => {
  it('pins the three IDs, sizes, songs, palettes, doors, connections, people, sign and hidden events', () => {
    expect([EXTRACTABLE_MAPS.IndigoPlateau, EXTRACTABLE_MAPS.Route23, EXTRACTABLE_MAPS.Route22Gate])
      .toEqual([0x09, 0x22, 0xc1]);
    const gate = map('Route22Gate');
    expect([gate.width, gate.height, gate.tileset, gate.connections]).toEqual([5, 4, 'GATE', []]);
    expect(gate.warps).toEqual([
      { x: 4, y: 7, destMap: 'Route22', destWarpId: 0 }, { x: 5, y: 7, destMap: 'Route22', destWarpId: 0 },
      { x: 4, y: 0, destMap: 'Route23', destWarpId: 0 }, { x: 5, y: 0, destMap: 'Route23', destWarpId: 0 },
    ]);
    expect(gate.npcs.map(({ id, textId, sprite, x, y }) => [id, textId, sprite, x, y]))
      .toEqual([['guard', 1, 'guard', 6, 2]]);
    expect(getTextHandler('Route22Gate', 1)).toBeDefined();
    expect(route22GateScript(0, 4, 2, { hasFlag: () => false } as never)?.[0])
      .toEqual({ type: 'faceNpc', npcId: 'guard', direction: 'left', write: 'live' });

    const route = map('Route23');
    expect([route.width, route.height, route.tileset, route.connections]).toEqual([10, 72, 'PLATEAU', [
      { direction: 'north', mapName: 'IndigoPlateau', offset: 0 },
      { direction: 'south', mapName: 'Route22', offset: 0 },
    ]]);
    expect(route.warps).toEqual([
      { x: 7, y: 139, destMap: 'Route22Gate', destWarpId: 2 }, { x: 8, y: 139, destMap: 'Route22Gate', destWarpId: 3 },
      { x: 4, y: 31, destMap: 'VictoryRoad1F', destWarpId: 0 }, { x: 14, y: 31, destMap: 'VictoryRoad2F', destWarpId: 1 }, // I1 checkpoint-04a
    ]);
    expect(route.npcs.map(({ id, textId, sprite, x, y }) => [id, textId, sprite, x, y])).toEqual([
      ['guard1', 1, 'guard', 4, 35], ['guard2', 2, 'guard', 10, 56], ['swimmer1', 3, 'swimmer', 8, 85],
      ['swimmer2', 4, 'swimmer', 11, 96], ['guard3', 5, 'guard', 12, 105], ['guard4', 6, 'guard', 8, 119],
      ['guard5', 7, 'guard', 8, 136],
    ]);
    expect(route.npcs.map(npc => getTextHandler('Route23', npc.textId))).toEqual(route.npcs.map(() => expect.any(Function)));
    expect(route.signs.map(({ x, y, textId, text }) => [x, y, textId, text]))
      .toEqual([[3, 33, 8, 'VICTORY ROAD GATE\n- POK\u00e9MON LEAGUE']]);
    expect(route.hiddenEvents?.map(({ x, y, item, flag }) => [x, y, item, flag])).toEqual([
      [9, 44, 'FULL_RESTORE', 'HIDDEN_ITEM_ROUTE_23_FULL_RESTORE'],
      [19, 70, 'ULTRA_BALL', 'HIDDEN_ITEM_ROUTE_23_ULTRA_BALL'],
      [8, 90, 'MAX_ETHER', 'HIDDEN_ITEM_ROUTE_23_MAX_ETHER'],
    ]);

    const plateau = map('IndigoPlateau');
    expect([plateau.width, plateau.height, plateau.tileset, plateau.connections]).toEqual([10, 9, 'PLATEAU', [
      { direction: 'south', mapName: 'Route23', offset: 0 },
    ]]);
    expect(plateau.warps).toEqual([
      { x: 9, y: 5, destMap: 'IndigoPlateauLobby', destWarpId: 0 },
      { x: 10, y: 5, destMap: 'IndigoPlateauLobby', destWarpId: 0 },
    ]);
    expect(plateau.npcs).toEqual([]);
    expect(plateau.hiddenEvents?.map(({ x, y, program, facing }) => [x, y, program, facing])).toEqual([
      [8, 13, 'IndigoPlateauHQText', 'up'], [11, 13, 'IndigoPlateauHQText', 'up'],
    ]);
    expect(['Route22Gate', 'Route23', 'IndigoPlateau'].map(name => getMapMusic(name)))
      .toEqual(['dungeon2', 'indigoplateau', 'indigoplateau']);
    expect(['Route22Gate', 'Route23', 'IndigoPlateau'].map(name => getMapPalette(name)))
      .toEqual(['ROUTE', 'ROUTE', 'INDIGO']);

    if (process.env.ROM_PATH) {
      const bytes = readFileSync(resolve(process.cwd(), process.env.ROM_PATH));
      const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      const items = readItemNames(rom), trainers = readTrainerClassNames(rom);
      for (const name of ['Route22Gate', 'Route23', 'IndigoPlateau']) {
        expect(JSON.parse(JSON.stringify(extractMap(rom, name, items, trainers))), `${name} ROM extraction`).toEqual(map(name));
      }
    }
  });

  it.skipIf(!readableRefs())('matches the Route23 row, text, badge and event tables to Route23.asm', () => {
    const source = readFileSync(resolve(REFS, 'scripts/Route23.asm'), 'utf8');
    const yBlock = source.match(/Route23GuardsYCoords:\s*([\s\S]*?)\n\s*db -1/);
    const ys = [...(yBlock?.[1] ?? '').matchAll(/^\s*db\s+(\d+)\s*$/gm)].map(match => Number(match[1]));
    const badgePointerBlock = source.match(/BadgeTextPointers:\s*([\s\S]*?)\n\s*EarthBadgeText:/)?.[1] ?? '';
    const badgeNames = [...badgePointerBlock.matchAll(/^\s*dw\s+(\w+)BadgeText\s*$/gm)]
      .map(match => match[1]!.replace(/Badge$/, '').toUpperCase()).reverse();
    const textPointerBlock = source.match(/Route23_TextPointers:\s*([\s\S]*?)\n\s*Route23Guard1Text:/)?.[1] ?? '';
    const npcIds = [...textPointerBlock.matchAll(/dw_const\s+Route23(\w+)Text/g)]
      .map(match => match[1]!.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase());
    const textLabels = ['Guard1', 'Guard2', 'Swimmer1', 'Swimmer2', 'Guard3', 'Guard4', 'Guard5'];
    const expected = ys.map((y, index) => {
      const textId = index + 1;
      const start = source.indexOf(`Route23${textLabels[index]}Text:`);
      const next = source.indexOf('\nRoute23', start + 1);
      const body = source.slice(start, next < 0 ? undefined : next);
      const event = /EventFlagBit a,\s*(EVENT_PASSED_\w+)/.exec(body)?.[1];
      const badgeName = badgeNames[index]!;
      return { y, npcId: npcIds[index], textId, badge: `BADGE_${8 - index}`, name: `${badgeName}BADGE`, event };
    });
    expect(ys).toEqual([35, 56, 85, 96, 105, 119, 136]);
    expect(npcIds).toEqual(['guard1', 'guard2', 'swimmer1', 'swimmer2', 'guard3', 'guard4', 'guard5', 'victory_road_gate_sign']);
    expect(source).toMatch(/cp 35\s+jr nz, \.not_past_victory_road\s+ld a, \[wXCoord\]\s+cp 14\s+ret nc\s+\.not_past_victory_road/);
    expect(ROUTE23_BADGE_CHECKS.map(({ y, npcId, textId, badge, name, event }) => ({ y, npcId, textId, badge, name, event })))
      .toEqual(expected);
    expect(ROUTE23_BADGE_CHECKS[0]?.xLessThan).toBe(14);
    expect(ROUTE23_BADGE_CHECKS.slice(1).every(({ xLessThan }) => xLessThan === undefined)).toBe(true);
  });
});

function readableRefs(): boolean {
  try { readFileSync(resolve(REFS, 'scripts/Route23.asm')); return true; } catch { return false; }
}
