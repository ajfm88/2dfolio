import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';

const mapData = (name: string) => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as {
  name: string; width: number; height: number; tileset: string; borderBlock: number;
  connections: unknown[]; signs: unknown[];
  warps: { x: number; y: number; destMap: string; destWarpId: number }[];
  npcs: { id: string; x: number; y: number; sprite: string; direction: string; shopItems?: string[];
    trainerClass?: string; trainerParty?: number; sightRange?: number }[];
  hiddenEvents?: { x: number; y: number; scriptId: string; facing: string }[];
};
const trainers = JSON.parse(readFileSync('data/trainers.json', 'utf8')) as Record<string, {
  baseMoney: number; parties: { species: string; level: number }[][];
}>;

const expectedWarps: Record<string, { x: number; y: number; destMap: string; destWarpId: number }[]> = {
  IndigoPlateauLobby: [
    { x: 7, y: 11, destMap: 'IndigoPlateau', destWarpId: 0 },
    { x: 8, y: 11, destMap: 'IndigoPlateau', destWarpId: 1 },
    { x: 8, y: 0, destMap: 'LoreleisRoom', destWarpId: 0 },
  ],
  LoreleisRoom: [
    { x: 4, y: 11, destMap: 'IndigoPlateauLobby', destWarpId: 2 },
    { x: 5, y: 11, destMap: 'IndigoPlateauLobby', destWarpId: 2 },
    { x: 4, y: 0, destMap: 'BrunosRoom', destWarpId: 0 },
    { x: 5, y: 0, destMap: 'BrunosRoom', destWarpId: 1 },
  ],
  BrunosRoom: [
    { x: 4, y: 11, destMap: 'LoreleisRoom', destWarpId: 2 },
    { x: 5, y: 11, destMap: 'LoreleisRoom', destWarpId: 3 },
    { x: 4, y: 0, destMap: 'AgathasRoom', destWarpId: 0 },
    { x: 5, y: 0, destMap: 'AgathasRoom', destWarpId: 1 },
  ],
  AgathasRoom: [
    { x: 4, y: 11, destMap: 'BrunosRoom', destWarpId: 2 },
    { x: 5, y: 11, destMap: 'BrunosRoom', destWarpId: 3 },
    // I2 checkpoint-02: both north exits lead to Lance's room (was UnknownMap_113 until Lance was extracted).
    { x: 4, y: 0, destMap: 'LancesRoom', destWarpId: 0 },
    { x: 5, y: 0, destMap: 'LancesRoom', destWarpId: 0 },
  ],
};

describe('Indigo Plateau lobby and first three Elite Four rooms', () => {
  it('matches map sizes, warps, lobby people and PC, music, palettes, and trainer parties', () => {
    const specs = [
      ['IndigoPlateauLobby', 8, 6, 'MART', 0, 'indigoplateau', 'INDIGO'],
      ['LoreleisRoom', 5, 6, 'GYM', 3, 'gym', 'PALLET'],
      ['BrunosRoom', 5, 6, 'GYM', 3, 'dungeon1', 'CAVE'],
      ['AgathasRoom', 5, 6, 'CEMETERY', 0, 'pokemontower', 'GRAYMON'],
    ] as const;
    for (const [name, width, height, tileset, border, song, palette] of specs) {
      const data = mapData(name);
      expect([data.width, data.height, data.tileset, data.borderBlock, data.connections, data.signs], name)
        .toEqual([width, height, tileset, border, [], []]);
      expect(data.warps, `${name} warp order`).toEqual(expectedWarps[name]);
      expect([getMapMusic(name), getMapPalette(name)], name).toEqual([song, palette]);
    }

    const lobby = mapData('IndigoPlateauLobby');
    expect(lobby.npcs.map(({ id, x, y, sprite, direction }) => [id, x, y, sprite, direction])).toEqual([
      ['nurse', 7, 5, 'nurse', 'down'], ['gym_guide', 4, 9, 'gym_guide', 'right'],
      ['cooltrainer_f', 5, 1, 'cooltrainer_f', 'down'], ['clerk', 0, 5, 'clerk', 'right'],
      ['link_receptionist', 13, 6, 'link_receptionist', 'down'], ['chansey', 8, 5, 'chansey', 'down'],
    ]);
    expect(lobby.npcs.find(npc => npc.id === 'clerk')?.shopItems).toEqual([
      'ULTRA_BALL', 'GREAT_BALL', 'FULL_RESTORE', 'MAX_POTION', 'FULL_HEAL', 'REVIVE', 'MAX_REPEL',
    ]);
    expect(lobby.hiddenEvents).toEqual([{ x: 15, y: 7, scriptId: 'POKECENTER_PC', facing: 'up' }]);

    const expectedTeams: Record<string, { species: string; level: number }[]> = {
      LORELEI: [['DEWGONG', 54], ['CLOYSTER', 53], ['SLOWBRO', 54], ['JYNX', 56], ['LAPRAS', 56]].map(([species, level]) => ({ species: String(species), level: Number(level) })),
      BRUNO: [['ONIX', 53], ['HITMONCHAN', 55], ['HITMONLEE', 55], ['ONIX', 56], ['MACHAMP', 58]].map(([species, level]) => ({ species: String(species), level: Number(level) })),
      AGATHA: [['GENGAR', 56], ['GOLBAT', 56], ['HAUNTER', 55], ['ARBOK', 58], ['GENGAR', 60]].map(([species, level]) => ({ species: String(species), level: Number(level) })),
    };
    for (const [map, trainerClass] of [['LoreleisRoom', 'LORELEI'], ['BrunosRoom', 'BRUNO'], ['AgathasRoom', 'AGATHA']] as const) {
      const npc = mapData(map).npcs[0]!;
      expect([npc.id, npc.x, npc.y, npc.sprite, npc.trainerClass, npc.trainerParty, npc.sightRange], map)
        .toEqual([trainerClass.toLowerCase(), 5, 2, trainerClass.toLowerCase(), trainerClass, 0, 0]);
      expect(trainers[trainerClass]!.parties[0]!.map(({ species, level }) => ({ species, level })), `${trainerClass} party 0`)
        .toEqual(expectedTeams[trainerClass]);
      expect(trainers[trainerClass]!.baseMoney * expectedTeams[trainerClass]![4]!.level, `${trainerClass} prize`)
        .toBe(trainerClass === 'LORELEI' ? 5544 : trainerClass === 'BRUNO' ? 5742 : 5940);
    }
  });
});
