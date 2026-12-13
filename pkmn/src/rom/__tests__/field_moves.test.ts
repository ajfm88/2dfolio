import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractFieldMoves } from '../extractors/field_moves';
import { extractTextPrograms } from '../extractors/text_programs';
import { FIELD_MOVE_DISPLAY_DATA } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import type { FieldMoveData } from '../extractors/field_moves';
import type { TextProgramsFile } from '../extractors/text_programs';

const expected: FieldMoveData = {
  moves: [
    { move: 0x0f, nameIndex: 1, leftmostX: 12 }, { move: 0x13, nameIndex: 2, leftmostX: 12 },
    { move: 0xb4, nameIndex: 3, leftmostX: 12 }, { move: 0x39, nameIndex: 4, leftmostX: 12 },
    { move: 0x46, nameIndex: 5, leftmostX: 10 }, { move: 0x94, nameIndex: 6, leftmostX: 12 },
    { move: 0x5b, nameIndex: 7, leftmostX: 12 }, { move: 100, nameIndex: 8, leftmostX: 10 },
    { move: 135, nameIndex: 9, leftmostX: 8 },
  ],
  names: ['CUT', 'FLY', '', 'SURF', 'STRENGTH', 'FLASH', 'DIG', 'TELEPORT', 'SOFTBOILED'],
};
const offset = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);
const committed = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile;

describe('C3 checkpoint-01 committed field move assets', () => {
  it('keeps all cartridge rows in ROM order and the nine indexed names', () => {
    expect(JSON.parse(readFileSync('data/field_moves.json', 'utf8'))).toEqual(expected);
    expect(readFileSync('static/field_moves.json')).toEqual(readFileSync('data/field_moves.json'));
    expect(committed.programs['StartMenu_Pokemon.newBadgeRequiredText']).toEqual([
      { op: 'far', program: '_NewBadgeRequiredText' },
    ]);
    expect(committed.programs['UsedCut.NothingToCutText']).toEqual([
      { op: 'far', program: '_NothingToCutText' },
    ]);
    expect(committed.programs._NothingToCutText).toEqual([
      { op: 'text', text: "There isn't\nanything to CUT!<PROMPT>" },
    ]);
    expect(readFileSync('static/text_programs.json')).toEqual(readFileSync('data/text_programs.json'));
  });
});

describe.skipIf(!process.env.ROM_PATH)('C3 checkpoint-01 cartridge field move assets', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = process.env.ROM_PATH ? new BinaryReader(Uint8Array.from(bytes).buffer) : null;

  it('matches the sym tables and every raw table/name byte', () => {
    const symbols = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    expect(symbols).toContain('01:7635 FieldMoveNames');
    expect(symbols).toContain('01:76cb FieldMoveDisplayData');
    const display = rom!.readBytes(FIELD_MOVE_DISPLAY_DATA, 28);
    expect([...display]).toEqual(expected.moves.flatMap(row => [row.move, row.nameIndex, row.leftmostX]).concat(0xff));
    expect(extractFieldMoves(rom!)).toEqual(expected);
    expect(readFileSync('data/field_moves.json', 'utf8')).toBe(JSON.stringify(expected, null, 2) + '\n');
    expect(readFileSync('static/field_moves.json')).toEqual(readFileSync('data/field_moves.json'));
  });

  it('confirms both text roots from their ld hl operands and far pointers', () => {
    const symbols = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    for (const [label, bank, address, root] of [
      ['StartMenu_Pokemon.newBadgeRequiredText', 0x04, 0x5e93, true],
      ['UsedCut.NothingToCutText', 0x03, 0x6dfa, true],
      ['_NewBadgeRequiredText', 0x2d, 0x412e, false],
      ['_NothingToCutText', 0x2d, 0x7166, false],
    ] as const) {
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([label, bank, address, root]);
      expect(symbols).toContain(`${bank.toString(16)}:${address.toString(16)} ${label}`);
    }
    // StartMenu_Pokemon.newBadgeRequired is 04:5e8a; UsedCut.nothingToCut is 03:6df4.
    expect([...bytes.subarray(offset(0x04, 0x5e8a), offset(0x04, 0x5e8a) + 3)]).toEqual([0x21, 0x93, 0x5e]);
    expect([...bytes.subarray(offset(0x03, 0x6df4), offset(0x03, 0x6df4) + 3)]).toEqual([0x21, 0xfa, 0x6d]);
    expect([...bytes.subarray(offset(0x04, 0x5e93), offset(0x04, 0x5e93) + 5)]).toEqual([0x17, 0x2e, 0x41, 0x2d, 0x50]);
    expect([...bytes.subarray(offset(0x03, 0x6dfa), offset(0x03, 0x6dfa) + 5)]).toEqual([0x17, 0x66, 0x71, 0x2d, 0x50]);
    const programs = extractTextPrograms(rom!).programs;
    expect(programs['StartMenu_Pokemon.newBadgeRequiredText']).toEqual(committed.programs['StartMenu_Pokemon.newBadgeRequiredText']);
    expect(programs['UsedCut.NothingToCutText']).toEqual(committed.programs['UsedCut.NothingToCutText']);
    expect(programs._NothingToCutText).toEqual(committed.programs._NothingToCutText);
  });

  it('rejects a missing display-table terminator and an unterminated move name', () => {
    const altered = Uint8Array.from(bytes);
    altered[offset(0x01, 0x76cb) + 27] = 0;
    expect(() => extractFieldMoves(new BinaryReader(altered.buffer))).toThrow('FieldMoveDisplayData');
    const missingNameEnd = Uint8Array.from(bytes);
    missingNameEnd[offset(0x01, 0x7635) + 3] = 0x81;
    expect(() => extractFieldMoves(new BinaryReader(missingNameEnd.buffer))).toThrow('FieldMoveNames');
  });
});
