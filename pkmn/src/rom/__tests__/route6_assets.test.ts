import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

// C1 checkpoint-02: Route 6, the Route 6 Gate (the same Saffron guard), the Underground Path (Route 6 end) and the
// tunnel between the two Underground Paths. The committed-JSON checks run without a ROM; the parity block re-reads the
// ROM and pins the pointer tables and handler opcodes.
const data = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));

describe('Route 6 committed assets', () => {
  it('has six trainer handlers (text_asm, each with three texts) and the sign; the gate guard and the girl', () => {
    expect(data.textPointers.Route6_TextPointers).toEqual([
      ...Array.from({ length: 6 }, () => ({ call: 'handler' })),
      { call: 'text', program: 'Route6UndergroundPathSignText' },
    ]);
    expect(data.textPointers.Route6Gate_TextPointers).toEqual([
      { call: 'handler' },
      { call: 'text', program: 'SaffronGateGuardGeeImThirstyText' },
      { call: 'text', program: 'SaffronGateGuardGiveDrinkText' },
    ]);
    expect(data.textPointers.UndergroundPathRoute6_TextPointers).toEqual([{ call: 'text', program: 'UndergroundPathRoute6GirlText' }]);
    // The tunnel's TextPointers is def_text_pointers with only text_end: no texts, so no table is extracted for it.
    expect(data.textPointers.UndergroundPathNorthSouth_TextPointers).toBeUndefined();
  });

  it('has each trainer\'s three texts as far calls, and the sign and girl programs', () => {
    expect(data.programs.Route6CooltrainerM1BattleText).toEqual([{ op: 'far', program: '_Route6CooltrainerM1BattleText' }]);
    expect(data.programs.Route6CooltrainerM1EndBattleText).toEqual([{ op: 'far', program: '_Route6CooltrainerM1EndBattleText' }]);
    expect(data.programs.Route6CooltrainerM1AfterBattleText).toEqual([{ op: 'far', program: '_Route6CooltrainerM1AfterBattleText' }]);
    expect(data.programs.Route6Youngster2AfterBattleText).toEqual([{ op: 'far', program: '_Route6Youngster2AfterBattleText' }]);
    expect(data.programs.Route6UndergroundPathSignText).toEqual([{ op: 'far', program: '_Route6UndergroundPathSignText' }]);
    expect(data.programs._Route6UndergroundPathSignText).toEqual([
      { op: 'text', text: 'UNDERGROUND PATH\nCERULEAN CITY -\nVERMILION CITY<DONE>' },
    ]);
    expect(data.programs.UndergroundPathRoute6GirlText).toEqual([{ op: 'far', program: '_UndergroundPathRoute6GirlText' }]);
    expect(data.programs._UndergroundPathRoute6GirlText).toEqual([
      { op: 'text', text: 'People often lose\nthings in that\nUNDERGROUND PATH.<DONE>' },
    ]);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });
});

describe.skipIf(!process.env.ROM_PATH)('Route 6 ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const at = (bank: number, address: number, count: number) =>
    Array.from({ length: count }, (_, i) => rom.readByte(symToOffset(bank, address) + i));

  it('matches the three pointer tables and each handler opcode-for-opcode', () => {
    expect(MAP_TEXT_PTRS.Route6).toEqual({ offset: symToOffset(0x16, 0x4f60), bank: 0x16, count: 7 });
    expect(MAP_TEXT_PTRS.Route6Gate).toEqual({ offset: symToOffset(0x07, 0x59c2), bank: 0x07, count: 3 });
    expect(MAP_TEXT_PTRS.UndergroundPathRoute6).toEqual({ offset: symToOffset(0x17, 0x5602), bank: 0x17, count: 1 });
    expect([0, 1, 2, 3, 4, 5, 6].map(i => rom.readWord(symToOffset(0x16, 0x4f60) + 2 * i)))
      .toEqual([0x4fb7, 0x4fd0, 0x4fe9, 0x5002, 0x501b, 0x5034, 0x504d]);
    expect([0, 1, 2].map(i => rom.readWord(symToOffset(0x07, 0x59c2) + 2 * i))).toEqual([0x58b4, 0x58f1, 0x58f6]);
    expect(rom.readWord(symToOffset(0x17, 0x5602))).toBe(0x5604);
    // Route6CooltrainerM1Text (text_asm): ld hl,Route6TrainerHeader0 (4f6e); call TalkToTrainer (3168); jp TextScriptEnd (23d2)
    expect(at(0x16, 0x4fb7, 10)).toEqual([0x08, 0x21, 0x6e, 0x4f, 0xcd, 0x68, 0x31, 0xc3, 0xd2, 0x23]);
    // its battle text: text_far (17h) to 28:724B
    expect(at(0x16, 0x4fc1, 3)).toEqual([0x17, 0x4b, 0x72]);
    // the gate's guard is the Saffron guard's text_asm, the same bytes as Route 5's gate (scripts/Route6Gate.asm)
    expect(at(0x07, 0x58b4, 8)).toEqual([0x08, 0xfa, 0x27, 0xd7, 0xcb, 0x77, 0x20, 0x2c]);
    // the girl is a plain text_far (no handler) to 28:53D0
    expect(at(0x17, 0x5604, 4)).toEqual([0x17, 0xd0, 0x53, 0x28]);
    // the sign: text_far to 28:74A7
    expect(at(0x16, 0x504d, 3)).toEqual([0x17, 0xa7, 0x74]);
  });

  it('re-extracts the four maps and every text program byte-for-byte, and keeps the sign and girl symbols', () => {
    const items = readItemNames(rom);
    const classes = readTrainerClassNames(rom);
    for (const name of ['Route6', 'Route6Gate', 'UndergroundPathRoute6', 'UndergroundPathNorthSouth']) {
      expect(extractMap(rom, name, items, classes), name).toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
    }
    expect(extractTextPrograms(rom)).toEqual(data);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['Route6UndergroundPathSignText', 0x16, 0x504d, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['UndergroundPathRoute6GirlText', 0x17, 0x5604, true]);
  });
});
