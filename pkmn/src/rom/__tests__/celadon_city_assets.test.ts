import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const IDS = {
  CeladonCity: 0x06, Route16: 0x1b, CeladonPokecenter: 0x85,
  CeladonDiner: 0x8a, CeladonChiefHouse: 0x8b, CeladonHotel: 0x8c,
} as const;
const MAPS = Object.keys(IDS) as (keyof typeof IDS)[];
const DATA = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as {
  textPointers: Record<string, unknown[]>;
  programs: Record<string, unknown>;
};

describe('D3 checkpoint-02 Celadon extracted map/text assets', () => {
  it('commits the six map IDs, 18/5/5/3/3/11 pointer counts, and the two gift handler slots', () => {
    for (const [name, id] of Object.entries(IDS)) expect(EXTRACTABLE_MAPS[name]).toBe(id);
    expect(MAP_TEXT_PTRS).toMatchObject({
      CeladonCity: { offset: symToOffset(0x06, 0x5a5f), bank: 0x06, count: 18 },
      CeladonPokecenter: { offset: symToOffset(0x12, 0x48c1), bank: 0x12, count: 5 },
      CeladonDiner: { offset: symToOffset(0x12, 0x5178), bank: 0x12, count: 5 },
      CeladonChiefHouse: { offset: symToOffset(0x12, 0x51f8), bank: 0x12, count: 3 },
      CeladonHotel: { offset: symToOffset(0x12, 0x5252), bank: 0x12, count: 3 },
      Route16: { offset: symToOffset(0x16, 0x5855), bank: 0x16, count: 11 },
    });
    expect(DATA.textPointers.CeladonCity_TextPointers).toHaveLength(18);
    expect(DATA.textPointers.CeladonPokecenter_TextPointers).toHaveLength(5);
    expect(DATA.textPointers.CeladonDiner_TextPointers).toHaveLength(5);
    expect(DATA.textPointers.CeladonChiefHouse_TextPointers).toHaveLength(3);
    expect(DATA.textPointers.CeladonHotel_TextPointers).toHaveLength(3);
    expect(DATA.textPointers.Route16_TextPointers).toHaveLength(11);
    expect(DATA.textPointers.CeladonCity_TextPointers?.[4]).toEqual({ call: 'handler' });
    expect(DATA.textPointers.CeladonDiner_TextPointers?.[4]).toEqual({ call: 'handler' });
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['CeladonCityGramps3Text.Text', 0x06, 0x5acb, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['CeladonDinerPrintGymGuideText.ReceivedCoinCaseText', 0x3c, 0x5f67, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_Route16Text7', 0x29, 0x58c0, false]);
    const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as {
      mapFirst: Record<string, number | null>; states: { map: number; object: number; on: boolean }[];
    };
    expect(toggles.mapFirst.Route16).toBe(34);
    expect(toggles.states[34]).toEqual({ map: 0x1b, object: 7, on: true });
  });

  it.skipIf(!process.env.ROM_PATH)('extracts all six headers, connections, warps, objects, signs, hidden events and text programs from the owned ROM', () => {
    const romBytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(new Uint8Array(romBytes).buffer);
    const items = readItemNames(rom), classes = readTrainerClassNames(rom);
    for (const name of MAPS)
      expect(extractMap(rom, name, items, classes), name).toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
    expect(extractTextPrograms(rom)).toEqual(DATA);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });
});
