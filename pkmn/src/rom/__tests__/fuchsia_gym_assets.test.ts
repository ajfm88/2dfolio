import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { extractTrainers } from '../extractors/trainers';
import { readItemNames, readMoveNames, readPokemonInternalNames, readTrainerClassNames } from '../extractors/text';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { extractTextPrograms } from '../extractors/text_programs';

const DATA = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as {
  textPointers: Record<string, unknown[]>; programs: Record<string, unknown>;
};
const gym = JSON.parse(readFileSync('data/maps/FuchsiaGym.json', 'utf8')) as {
  width: number; height: number; tileset: string; borderBlock: number;
  warps: { x: number; y: number; destMap: string; destWarpId: number }[];
  hiddenEvents: { x: number; y: number; scriptId: string; facing?: string }[];
  npcs: { id: string; objectId: number; sprite: string; x: number; y: number; direction: string;
    trainerClass?: string; trainerParty?: number; sightRange?: number }[];
};

describe('F1 checkpoint-05 Fuchsia Gym committed assets', () => {
  it('pins the map, both door warps, statues, and all object-order trainer headers', () => {
    expect(EXTRACTABLE_MAPS.FuchsiaGym).toBe(0x9d);
    expect(MAP_TEXT_PTRS.FuchsiaGym).toEqual({ offset: symToOffset(0x1d, 0x4c7d), bank: 0x1d, count: 11 });
    expect([gym.width, gym.height, gym.tileset, gym.borderBlock]).toEqual([5, 9, 'GYM', 3]);
    expect(gym.warps).toEqual([
      { x: 4, y: 17, destMap: 'FuchsiaCity', destWarpId: 5 },
      { x: 5, y: 17, destMap: 'FuchsiaCity', destWarpId: 5 },
    ]);
    expect(gym.hiddenEvents).toEqual([
      { x: 3, y: 15, scriptId: 'FUCHSIA_GYM_STATUES', facing: 'up' },
      { x: 6, y: 15, scriptId: 'FUCHSIA_GYM_STATUES', facing: 'up' },
    ]);
    expect(gym.npcs.map(npc => [npc.objectId, npc.id, npc.sprite, npc.x, npc.y, npc.direction])).toEqual([
      [1, 'koga', 'silph_worker_m', 4, 10, 'down'],
      [2, 'rocker1', 'rocker', 8, 13, 'down'], [3, 'rocker2', 'rocker', 7, 8, 'right'],
      [4, 'rocker3', 'rocker', 1, 12, 'down'], [5, 'rocker4', 'rocker', 3, 5, 'up'],
      [6, 'rocker5', 'rocker', 8, 2, 'down'], [7, 'rocker6', 'rocker', 2, 7, 'left'],
      [8, 'gym_guide', 'gym_guide', 7, 15, 'down'],
    ]);
    expect(gym.npcs.slice(1, 7).map(npc => [npc.trainerClass, npc.trainerParty, npc.sightRange])).toEqual([
      ['JUGGLER', 6, 2], ['JUGGLER', 2, 2], ['JUGGLER', 7, 4],
      ['TAMER', 0, 2], ['TAMER', 1, 2], ['JUGGLER', 3, 2],
    ]);
    expect(DATA.textPointers.FuchsiaGym_TextPointers).toHaveLength(11);
    expect(readFileSync('static/maps/FuchsiaGym.json', 'utf8')).toBe(readFileSync('data/maps/FuchsiaGym.json', 'utf8'));
  });

  it.skipIf(!process.env.ROM_PATH)('re-extracts Fuchsia Gym, all text and Koga party from the owned ROM', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(Uint8Array.from(bytes).buffer);
    expect(extractMap(rom, 'FuchsiaGym', readItemNames(rom), readTrainerClassNames(rom))).toEqual(gym);
    expect(extractTextPrograms(rom)).toEqual(DATA);
    const trainers = extractTrainers(rom, readPokemonInternalNames(rom), readMoveNames(rom), readTrainerClassNames(rom));
    expect(trainers.KOGA).toEqual(JSON.parse(readFileSync('data/trainers.json', 'utf8')).KOGA);
    expect(trainers.JUGGLER).toEqual(JSON.parse(readFileSync('data/trainers.json', 'utf8')).JUGGLER);
    expect(trainers.TAMER).toEqual(JSON.parse(readFileSync('data/trainers.json', 'utf8')).TAMER);
  });
});
