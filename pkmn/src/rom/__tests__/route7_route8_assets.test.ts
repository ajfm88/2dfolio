import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const IDS = {
  Route7: 0x12, Route8: 0x13, Route7Gate: 0x4c, UndergroundPathRoute7: 0x4d,
  Route8Gate: 0x4f, UndergroundPathRoute8: 0x50, UndergroundPathWestEast: 0x79,
} as const;
const MAPS = Object.keys(IDS) as (keyof typeof IDS)[];

describe('D3 checkpoint-01 committed map and text assets', () => {
  const data = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));

  it('has the six pointer tables, nine Route 8 trainer handlers, and the two direct sign and entrance texts', () => {
    expect(data.textPointers.Route7_TextPointers).toEqual([{ call: 'text', program: 'Route7UndergroundPathSignText' }]);
    expect(data.textPointers.Route8_TextPointers).toEqual([
      ...Array.from({ length: 9 }, () => ({ call: 'handler' })),
      { call: 'text', program: 'Route8UndergroundSignText' },
    ]);
    for (const name of ['Route7Gate', 'Route8Gate']) {
      expect(data.textPointers[`${name}_TextPointers`]).toEqual([
        { call: 'handler' },
        { call: 'text', program: 'SaffronGateGuardGeeImThirstyText' },
        { call: 'text', program: 'SaffronGateGuardGiveDrinkText' },
      ]);
    }
    expect(data.textPointers.UndergroundPathRoute7_TextPointers)
      .toEqual([{ call: 'text', program: 'UndergroundPathRoute7MiddleAgedManText' }]);
    expect(data.textPointers.UndergroundPathRoute8_TextPointers)
      .toEqual([{ call: 'text', program: 'UndergroundPathRoute8GirlText' }]);
    expect(data.textPointers.UndergroundPathWestEast_TextPointers).toBeUndefined();
  });

  it('extracts Route 8 header texts and every direct sign and entrance program from the ROM symbols', () => {
    expect(data.programs.Route8SuperNerd1BattleText).toEqual([{ op: 'far', program: '_Route8SuperNerd1BattleText' }]);
    expect(data.programs.Route8SuperNerd1EndBattleText).toEqual([{ op: 'far', program: '_Route8SuperNerd1EndBattleText' }]);
    expect(data.programs.Route8SuperNerd1AfterBattleText).toEqual([{ op: 'far', program: '_Route8SuperNerd1AfterBattleText' }]);
    expect(data.programs._Route8SuperNerd1BattleText).toEqual([
      { op: 'text', text: 'You look good at\nPOKéMON, but\nhow\'s your chem?<DONE>' },
    ]);
    expect(data.programs.Route7UndergroundPathSignText).toEqual([{ op: 'far', program: '_Route7UndergroundPathSignText' }]);
    expect(data.programs.Route8UndergroundSignText).toEqual([{ op: 'far', program: '_Route8UndergroundSignText' }]);
    expect(data.programs.UndergroundPathRoute7MiddleAgedManText)
      .toEqual([{ op: 'far', program: '_UndergroundPathRoute7MiddleAgedManText' }]);
    expect(data.programs.UndergroundPathRoute8GirlText).toEqual([{ op: 'far', program: '_UndergroundPathRoute8GirlText' }]);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });
});

describe.skipIf(!process.env.ROM_PATH)('D3 checkpoint-01 ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

  it('maps the seven source map IDs and text pointer tables to their pret symbols', () => {
    for (const [name, id] of Object.entries(IDS)) expect(EXTRACTABLE_MAPS[name]).toBe(id);
    expect(MAP_TEXT_PTRS).toMatchObject({
      Route7: { offset: symToOffset(0x12, 0x40ef), bank: 0x12, count: 1 },
      Route8: { offset: symToOffset(0x16, 0x506b), bank: 0x16, count: 10 },
      Route7Gate: { offset: symToOffset(0x07, 0x5a89), bank: 0x07, count: 3 },
      Route8Gate: { offset: symToOffset(0x07, 0x5b4b), bank: 0x07, count: 3 },
      UndergroundPathRoute7: { offset: symToOffset(0x17, 0x563f), bank: 0x17, count: 1 },
      UndergroundPathRoute8: { offset: symToOffset(0x07, 0x5b9b), bank: 0x07, count: 1 },
    });
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['Route7UndergroundPathSignText', 0x12, 0x40f1, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['Route8SuperNerd1BattleText', 0x16, 0x50f6, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['UndergroundPathRoute7MiddleAgedManText', 0x17, 0x5641, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['UndergroundPathRoute8GirlText', 0x07, 0x5b9d, true]);
  });

  it('re-extracts all seven headers, connections, warps, objects, signs and hidden events byte-for-byte', () => {
    const items = readItemNames(rom);
    const classes = readTrainerClassNames(rom);
    for (const name of MAPS) {
      expect(extractMap(rom, name, items, classes), name)
        .toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
    }
    expect(extractTextPrograms(rom)).toEqual(JSON.parse(readFileSync('data/text_programs.json', 'utf8')));
  });
});
