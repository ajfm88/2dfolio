import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { extractCutTreeBlocks } from '../extractors/cut_tree_blocks';
import { extractTrainers } from '../extractors/trainers';
import { readItemNames, readMoveNames, readPokemonInternalNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_HEADER_BANKS, MAP_HEADER_PTRS, MAP_TEXT_PTRS, CUT_TREE_BLOCK_SWAPS, symToOffset } from '../rom_offsets';

const DATA = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as {
  textPointers: Record<string, unknown[]>; programs: Record<string, unknown>;
};
const gym = JSON.parse(readFileSync('data/maps/CeladonGym.json', 'utf8')) as {
  width: number; height: number; tileset: string; borderBlock: number; blocks: number[];
  warps: { x: number; y: number; destMap: string; destWarpId: number }[];
  hiddenEvents: { x: number; y: number; scriptId: string; facing?: string }[];
  npcs: { id: string; objectId: number; sprite: string; x: number; y: number; direction: string;
    trainerClass?: string; trainerParty?: number; sightRange?: number; endBattleTextLabels?: { win: string; lose: string } }[];
};

describe('D3 checkpoint-06 Celadon Gym committed assets', () => {
  it('pins the gym id/header/text table, cut-tree blocks, and statue events', () => {
    expect(EXTRACTABLE_MAPS.CeladonGym).toBe(0x86);
    expect(MAP_TEXT_PTRS.CeladonGym).toEqual({ offset: symToOffset(0x12, 0x49bd), bank: 0x12, count: 11 });
    expect([gym.width, gym.height, gym.tileset, gym.borderBlock]).toEqual([5, 9, 'GYM', 3]);
    expect([gym.blocks[2 * gym.width + 1], gym.blocks[2 * gym.width + 3], gym.blocks[3 * gym.width + 2]])
      .toEqual([0x3c, 0x3d, 0x3f]);
    expect(gym.hiddenEvents).toEqual([
      { x: 3, y: 15, scriptId: 'CELADON_GYM_STATUES', facing: 'up' },
      { x: 6, y: 15, scriptId: 'CELADON_GYM_STATUES', facing: 'up' },
    ]);
    expect(gym.warps).toEqual([
      { x: 4, y: 17, destMap: 'CeladonCity', destWarpId: 6 },
      { x: 5, y: 17, destMap: 'CeladonCity', destWarpId: 6 },
    ]);
    expect(JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')).swaps).toContainEqual({ from: 0x3f, to: 0x35 });
    expect(readFileSync('static/maps/CeladonGym.json', 'utf8')).toBe(readFileSync('data/maps/CeladonGym.json', 'utf8'));
  });

  it('pins Erika plus the seven object-order trainer headers, party text slots and the 11-pointer table', () => {
    expect(gym.npcs.map(npc => [npc.objectId, npc.id, npc.sprite, npc.x, npc.y, npc.direction])).toEqual([
      [1, 'erika', 'silph_worker_f', 4, 3, 'down'],
      [2, 'cooltrainer_f1', 'cooltrainer_f', 2, 11, 'right'],
      [3, 'beauty1', 'beauty', 7, 10, 'left'],
      [4, 'cooltrainer_f2', 'cooltrainer_f', 9, 5, 'down'],
      [5, 'beauty2', 'beauty', 1, 5, 'down'],
      [6, 'cooltrainer_f3', 'cooltrainer_f', 6, 3, 'down'],
      [7, 'beauty3', 'beauty', 3, 3, 'down'],
      [8, 'cooltrainer_f4', 'cooltrainer_f', 5, 3, 'down'],
    ]);
    expect(gym.npcs[0]!.trainerClass).toBeUndefined();
    expect(gym.npcs.slice(1).map(npc => [npc.trainerClass, npc.trainerParty, npc.sightRange])).toEqual([
      ['LASS', 16, 2], ['BEAUTY', 0, 2], ['JR_TRAINER_F', 10, 4], ['BEAUTY', 1, 4],
      ['LASS', 17, 2], ['BEAUTY', 2, 2], ['COOLTRAINER_F', 0, 3],
    ]);
    expect(Object.keys(DATA.textPointers.CeladonGym_TextPointers ?? {})).toHaveLength(11);
    expect(DATA.textPointers.CeladonGym_TextPointers).toHaveLength(11);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it.skipIf(!process.env.ROM_PATH)('re-extracts the map, all text and Erika special moves from the owned ROM', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(Uint8Array.from(bytes).buffer);
    expect(rom.readByte(MAP_HEADER_BANKS + 0x86)).toBe(0x12);
    expect(rom.readWord(MAP_HEADER_PTRS + 0x86 * 2)).toBe(0x4915);
    expect(extractMap(rom, 'CeladonGym', readItemNames(rom), readTrainerClassNames(rom))).toEqual(gym);
    expect(extractTextPrograms(rom)).toEqual(DATA);
    expect(extractTrainers(rom, readPokemonInternalNames(rom), readMoveNames(rom), readTrainerClassNames(rom)).ERIKA)
      .toEqual(JSON.parse(readFileSync('data/trainers.json', 'utf8')).ERIKA);
    expect(extractCutTreeBlocks(rom)).toEqual(JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')));
    expect([...rom.readBytes(CUT_TREE_BLOCK_SWAPS, 19).slice(-1)]).toEqual([0xff]);
  });
});
