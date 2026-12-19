import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXTRACTED_SFX } from '../../audio/sfx_names';
import { SFX_HEADERS } from '../extractors/audio';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_HEADER_BANKS, MAP_HEADER_PTRS, MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const IDS = {
  CeladonMart1F: 0x7a, CeladonMart2F: 0x7b, CeladonMart3F: 0x7c,
  CeladonMart4F: 0x7d, CeladonMartRoof: 0x7e, CeladonMart5F: 0x88,
} as const;
const MAPS = Object.keys(IDS) as (keyof typeof IDS)[];
type MapJson = { warps: { x: number; y: number; destMap: string; destWarpId: number }[]; npcs: { id: string; shopItems?: string[] }[]; signs: unknown[] };
const maps = Object.fromEntries(MAPS.map(name => [name, JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapJson])) as Record<keyof typeof IDS, MapJson>;
const celadonCity = JSON.parse(readFileSync('data/maps/CeladonCity.json', 'utf8')) as MapJson;
const textData = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as {
  textPointers: Record<string, unknown[]>; programs: Record<string, unknown>;
};

describe('D3 checkpoint-04 Celadon Dept Store extracted assets', () => {
  it('pins map IDs, header/text tables, shop stock, stairs and elevator destinations', () => {
    for (const [name, id] of Object.entries(IDS)) expect(EXTRACTABLE_MAPS[name]).toBe(id);
    expect(EXTRACTABLE_MAPS.CeladonMartElevator).toBe(0x7f);
    expect(MAP_TEXT_PTRS).toMatchObject({
      CeladonMart1F: { offset: symToOffset(0x11, 0x42c7), bank: 0x11, count: 3 },
      CeladonMart2F: { offset: symToOffset(0x15, 0x60e8), bank: 0x15, count: 5 },
      CeladonMart3F: { offset: symToOffset(0x12, 0x4166), bank: 0x12, count: 17 },
      CeladonMart4F: { offset: symToOffset(0x12, 0x4260), bank: 0x12, count: 4 },
      CeladonMart5F: { offset: symToOffset(0x12, 0x508f), bank: 0x12, count: 5 },
      CeladonMartRoof: { offset: symToOffset(0x12, 0x4466), bank: 0x12, count: 6 },
    });
    expect(MAPS.map(name => maps[name].npcs.flatMap(npc => npc.shopItems ?? []))).toEqual([
      [],
      ['GREAT_BALL', 'SUPER_POTION', 'REVIVE', 'SUPER_REPEL', 'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL',
        'TM32', 'TM33', 'TM02', 'TM07', 'TM37', 'TM01', 'TM05', 'TM09', 'TM17'],
      [],
      ['POKE_DOLL', 'FIRE_STONE', 'THUNDER_STONE', 'WATER_STONE', 'LEAF_STONE'],
      [],
      ['X_ACCURACY', 'GUARD_SPEC', 'DIRE_HIT', 'X_ATTACK', 'X_DEFEND', 'X_SPEED', 'X_SPECIAL', 'HP_UP', 'PROTEIN', 'IRON', 'CARBOS', 'CALCIUM'],
    ]);
    expect(maps.CeladonMart1F.warps).toEqual([
      { x: 2, y: 7, destMap: 'CeladonCity', destWarpId: 0 }, { x: 3, y: 7, destMap: 'CeladonCity', destWarpId: 0 },
      { x: 16, y: 7, destMap: 'CeladonCity', destWarpId: 1 }, { x: 17, y: 7, destMap: 'CeladonCity', destWarpId: 1 },
      { x: 12, y: 1, destMap: 'CeladonMart2F', destWarpId: 0 }, { x: 1, y: 1, destMap: 'CeladonMartElevator', destWarpId: 0 },
    ]);
    expect(maps.CeladonMart2F.warps).toEqual([
      { x: 12, y: 1, destMap: 'CeladonMart1F', destWarpId: 4 }, { x: 16, y: 1, destMap: 'CeladonMart3F', destWarpId: 1 },
      { x: 1, y: 1, destMap: 'CeladonMartElevator', destWarpId: 0 },
    ]);
    expect(maps.CeladonMart3F.warps).toEqual([
      { x: 12, y: 1, destMap: 'CeladonMart4F', destWarpId: 0 }, { x: 16, y: 1, destMap: 'CeladonMart2F', destWarpId: 1 },
      { x: 1, y: 1, destMap: 'CeladonMartElevator', destWarpId: 0 },
    ]);
    expect(maps.CeladonMart4F.warps).toEqual([
      { x: 12, y: 1, destMap: 'CeladonMart3F', destWarpId: 0 }, { x: 16, y: 1, destMap: 'CeladonMart5F', destWarpId: 1 },
      { x: 1, y: 1, destMap: 'CeladonMartElevator', destWarpId: 0 },
    ]);
    expect(maps.CeladonMart5F.warps).toEqual([
      { x: 12, y: 1, destMap: 'CeladonMartRoof', destWarpId: 0 }, { x: 16, y: 1, destMap: 'CeladonMart4F', destWarpId: 1 },
      { x: 1, y: 1, destMap: 'CeladonMartElevator', destWarpId: 0 },
    ]);
    expect(maps.CeladonMartRoof.warps).toEqual([{ x: 15, y: 2, destMap: 'CeladonMart5F', destWarpId: 0 }]);
    expect(celadonCity.warps.find(warp => warp.x === 39 && warp.y === 19)).toEqual({
      x: 39, y: 19, destMap: 'CeladonMart5F', destWarpId: 0,
    });
    for (const name of MAPS) expect(readFileSync(`static/maps/${name}.json`, 'utf8')).toBe(readFileSync(`data/maps/${name}.json`, 'utf8'));
  });

  it('pins all floor text calls, the elevator handler, TM18 and girl handler slots, roof vending calls and sound header', () => {
    expect(Object.fromEntries(MAPS.map(name => [name, textData.textPointers[`${name}_TextPointers`]?.length])))
      .toEqual({ CeladonMart1F: 3, CeladonMart2F: 5, CeladonMart3F: 17, CeladonMart4F: 4, CeladonMart5F: 5, CeladonMartRoof: 6 });
    expect(textData.textPointers.CeladonMart2F_TextPointers?.slice(0, 2)).toEqual([
      { call: 'script', script: 'mart' }, { call: 'script', script: 'mart' },
    ]);
    expect(textData.textPointers.CeladonMart3F_TextPointers?.[0]).toEqual({ call: 'handler' });
    expect(textData.textPointers.CeladonMartRoof_TextPointers).toEqual([
      { call: 'text', program: 'CeladonMartRoofSuperNerdText' }, { call: 'handler' },
      { call: 'script', script: 'vendingMachine' }, { call: 'script', script: 'vendingMachine' },
      { call: 'script', script: 'vendingMachine' }, { call: 'text', program: 'CeladonMartRoofCurrentFloorSignText' },
    ]);
    expect(textData.textPointers.CeladonMartElevator_TextPointers).toEqual([{ call: 'handler' }]);
    expect(textData.programs._WhichFloorText).toEqual([{ op: 'text', text: 'Which floor do\nyou want? <DONE>' }]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_WhichFloorText', 0x28, 0x4100, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['CeladonMart3FPrintClerkText.TM18PreReceiveText', 0x3c, 0x5e5b, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['CeladonMartRoofCurrentFloorSignText', 0x12, 0x44ae, true]);
    expect(SFX_HEADERS.push_boulder).toEqual({ bank: 0x02, addr: 0x41f8 });
    expect(EXTRACTED_SFX).toContain('push_boulder');
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it.skipIf(!process.env.ROM_PATH)('re-extracts all six headers, maps and text pointers from the ROM', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(new Uint8Array(bytes).buffer);
    const items = readItemNames(rom), classes = readTrainerClassNames(rom);
    for (const name of MAPS) {
      const id = IDS[name];
      const expected = {
        CeladonMart1F: [0x11, 0x42b7], CeladonMart2F: [0x15, 0x60d9], CeladonMart3F: [0x12, 0x4157],
        CeladonMart4F: [0x12, 0x4251], CeladonMartRoof: [0x12, 0x42d0], CeladonMart5F: [0x12, 0x507f],
      }[name]!;
      expect(rom.readByte(MAP_HEADER_BANKS + id), `${name} header bank`).toBe(expected[0]);
      expect(rom.readWord(MAP_HEADER_PTRS + id * 2), `${name} header address`).toBe(expected[1]);
      expect(extractMap(rom, name, items, classes), name).toEqual(maps[name]);
    }
    expect(extractTextPrograms(rom)).toEqual(textData);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it.skipIf(!process.env.ROM_PATH)('reads the vending machine price table from VendingPrices', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(new Uint8Array(bytes).buffer);
    const at = symToOffset(0x1d, 0x4845);
    const idsAndPrices = Array.from({ length: 3 }, (_, i) => Array.from(rom.readBytes(at + 4 * i, 4)));
    expect(idsAndPrices).toEqual([
      [0x3c, 0x00, 0x02, 0x00], [0x3d, 0x00, 0x03, 0x00], [0x3e, 0x00, 0x03, 0x50],
    ]);
  });
});
