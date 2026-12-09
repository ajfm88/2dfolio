import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

// C1 checkpoint-01: Route 5, the Route 5 Gate (the Saffron guard) and the Underground Path. The committed-JSON checks
// run without a ROM; the parity block re-reads the ROM and pins the pointer tables and handler opcodes.
const data = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));

describe('Route 5 committed assets', () => {
  it('has the sign, the guard (text_asm plus two text_far lines) and the little girl (text_asm)', () => {
    expect(data.textPointers.Route5_TextPointers).toEqual([{ call: 'text', program: 'Route5UndergroundPathSignText' }]);
    expect(data.textPointers.Route5Gate_TextPointers).toEqual([
      { call: 'handler' },
      { call: 'text', program: 'SaffronGateGuardGeeImThirstyText' },
      { call: 'text', program: 'SaffronGateGuardGiveDrinkText' },
    ]);
    expect(data.textPointers.UndergroundPathRoute5_TextPointers).toEqual([{ call: 'handler' }]);
    expect(data.programs.Route5UndergroundPathSignText).toEqual([{ op: 'far', program: '_Route5UndergroundPathSignText' }]);
    expect(data.programs.SaffronGateGuardGeeImThirstyText).toEqual([{ op: 'far', program: '_SaffronGateGuardGeeImThirstyText' }]);
    expect(data.programs.SaffronGateGuardGiveDrinkText).toEqual([
      { op: 'far', program: '_SaffronGateGuardImParchedText' },
      { op: 'sound', sound: 'get_key_item' },
      { op: 'far', program: '_SaffronGateGuardYouCanGoOnThroughText' },
    ]);
    expect(data.programs.SaffronGateGuardThanksForTheDrinkText).toEqual([
      { op: 'far', program: '_SaffronGateGuardThanksForTheDrinkText' },
    ]);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });
});

describe.skipIf(!process.env.ROM_PATH)('Route 5 ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const at = (bank: number, address: number, count: number) =>
    Array.from({ length: count }, (_, i) => rom.readByte(symToOffset(bank, address) + i));

  it('matches the three pointer tables and each handler opcode-for-opcode', () => {
    expect(MAP_TEXT_PTRS.Route5).toEqual({ offset: symToOffset(0x15, 0x56c9), bank: 0x15, count: 1 });
    expect(MAP_TEXT_PTRS.Route5Gate).toEqual({ offset: symToOffset(0x07, 0x58ae), bank: 0x07, count: 3 });
    expect(MAP_TEXT_PTRS.UndergroundPathRoute5).toEqual({ offset: symToOffset(0x17, 0x55bb), bank: 0x17, count: 1 });
    expect(rom.readWord(symToOffset(0x15, 0x56c9))).toBe(0x56cb);
    expect([0, 1, 2].map(i => rom.readWord(symToOffset(0x07, 0x58ae) + 2 * i))).toEqual([0x58b4, 0x58f1, 0x58f6]);
    expect(rom.readWord(symToOffset(0x17, 0x55bb))).toBe(0x55bd);
    // text_asm (08), ld a,[wStatusFlags1]; bit 6,a; jr nz (the thanks path); then the farcall to RemoveGuardDrink
    expect(at(0x07, 0x58b4, 8)).toEqual([0x08, 0xfa, 0x27, 0xd7, 0xcb, 0x77, 0x20, 0x2c]);
    // little girl (08), ld a,9 (TRADE_FOR_RICKY), ld [wWhichTrade],a, predef 54h, call Predef, ld hl,text_end, ret
    expect(at(0x17, 0x55bd, 15)).toEqual([0x08, 0x3e, 0x09, 0xea, 0x3d, 0xcd, 0x3e, 0x54, 0xcd, 0xb4, 0x3e, 0x21, 0xba, 0x55, 0xc9]);
    // text_far (17h) bank 28h: the sign, ImParched, ThanksForTheDrink; the get_key_item sound (11h) between the parched lines
    expect(at(0x15, 0x56cb, 3)).toEqual([0x17, 0x1a, 0x72]);
    expect(at(0x07, 0x58f1, 3)).toEqual([0x17, 0x66, 0x50]);
    expect(at(0x07, 0x58f6, 5)).toEqual([0x17, 0xb4, 0x50, 0x28, 0x11]);
    expect(at(0x07, 0x5900, 3)).toEqual([0x17, 0x80, 0x51]);
  });

  it('re-extracts the three rooms and every text program byte-for-byte, and keeps the guard symbols', () => {
    const items = readItemNames(rom);
    const classes = readTrainerClassNames(rom);
    for (const name of ['Route5', 'Route5Gate', 'UndergroundPathRoute5']) {
      expect(extractMap(rom, name, items, classes), name).toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
    }
    expect(extractTextPrograms(rom)).toEqual(data);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['SaffronGateGuardGiveDrinkText', 0x07, 0x58f6, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['Route5UndergroundPathSignText', 0x15, 0x56cb, true]);
  });
});
