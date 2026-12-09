import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms, type TextProgramsFile } from '../extractors/text_programs';
import { extractVitaminStats, VITAMIN_STATS_OFFSET } from '../extractors/vitamin_stats';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const pairs = [
  ['VitaminStatRoseText', 0x5d44, '_VitaminStatRoseText', 0x6b4e],
  ['VitaminNoEffectText', 0x5d49, '_VitaminNoEffectText', 0x6b60],
] as const;
const expected = '87 84 80 8b 93 87 50 80 93 93 80 82 8a 50 83 84 85 84 8d 92 84 50 92 8f 84 84 83 50 92 8f 84 82 88 80 8b 50 21 c5'
  .split(' ').map(b => parseInt(b, 16));
const offset = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);
const decode = (bytes: number[]) => bytes.slice(0, bytes.indexOf(0x50)).map(b => String.fromCharCode(b - 0x80 + 65)).join('');

describe('B1 checkpoint-07a1 committed assets', () => {
  const programs = (JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile).programs;
  it('adds only the two vitamin roots and their children, with RAM bindings and prompt endings', () => {
    expect(Object.keys(programs)).toHaveLength(1777); // C1 checkpoint-04 adds 19: the three small houses' roots and children, and TeachingHMsText. C1 checkpoint-03 adds 54 Vermilion City, Pokecenter and Mart programs. C1 checkpoint-01 adds nine Route 5 and Saffron gate programs; C1 checkpoint-02 adds 40 Route 6 and Underground Path programs (sign, six trainers, girl); B2 checkpoint-06 adds Route 25 and Bill programs.
    expect(programs.VitaminStatRoseText).toEqual([{ op: 'far', program: '_VitaminStatRoseText' }]);
    expect(programs.VitaminNoEffectText).toEqual([{ op: 'far', program: '_VitaminNoEffectText' }]);
    expect(programs._VitaminStatRoseText).toEqual([
      { op: 'ram', binding: 'nameBuffer' }, { op: 'text', text: "'s\n" },
      { op: 'ram', binding: 'stringBuffer' }, { op: 'text', text: ' rose.<PROMPT>' },
    ]);
    expect(programs._VitaminNoEffectText).toEqual([{ op: 'text', text: "It won't have any\neffect.<PROMPT>" }]);
    expect(readFileSync('static/text_programs.json')).toEqual(readFileSync('data/text_programs.json'));
  });

  it('keeps the exact table and all five 10-byte copies', () => {
    const data = JSON.parse(readFileSync('data/vitamin_stats.json', 'utf8')) as { bytes: number[] };
    expect(data.bytes).toEqual(expected);
    expect(readFileSync('static/vitamin_stats.json')).toEqual(readFileSync('data/vitamin_stats.json'));
    for (const [start, name] of [[0, 'HEALTH'], [7, 'ATTACK'], [14, 'DEFENSE'], [22, 'SPEED'], [28, 'SPECIAL']] as const) {
      expect(decode(data.bytes.slice(start))).toBe(name);
      expect(decode(data.bytes.slice(start, start + 10))).toBe(name);
    }
    expect(data.bytes.slice(36)).toEqual([0x21, 0xc5]);
  });

  it('rejects a truncated or invalid table', () => {
    for (const altered of [expected.slice(0, 37), expected.map((b, i) => i === 6 ? 0x80 : b), expected.map((b, i) => i === 35 ? 0x80 : b)]) {
      const bytes = new Uint8Array(VITAMIN_STATS_OFFSET + altered.length);
      bytes.set(altered, VITAMIN_STATS_OFFSET);
      expect(() => extractVitaminStats(new BinaryReader(bytes.buffer))).toThrow('VitaminStats');
    }
  });
});

describe.skipIf(!process.env.ROM_PATH)('B1 checkpoint-07a1 cartridge', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = process.env.ROM_PATH ? new BinaryReader(Uint8Array.from(bytes).buffer) : null;
  it('matches symbols, root far pointers and child operands', () => {
    const symbols = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'], { encoding: 'utf8', windowsHide: true });
    const programs = extractTextPrograms(rom!).programs;
    for (const [root, address, child, childAddress] of pairs) {
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([root, 0x03, address, true]);
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([child, 0x2d, childAddress, false]);
      expect(symbols).toContain(`03:${address.toString(16)} ${root}`);
      expect(symbols).toContain(`2d:${childAddress.toString(16)} ${child}`);
      expect([...bytes.subarray(offset(3, address), offset(3, address) + 5)])
        .toEqual([0x17, childAddress & 0xff, childAddress >> 8, 0x2d, 0x50]);
      expect(programs[root]).toEqual([{ op: 'far', program: child }]);
    }
    expect([...bytes.subarray(offset(0x2d, 0x6b4e), offset(0x2d, 0x6b4e) + 7)])
      .toEqual([0x01, 0x6d, 0xcd, 0x00, 0xbd, 0x4f, 0x50]);
    expect([...bytes.subarray(offset(0x2d, 0x6b4e) + 7, offset(0x2d, 0x6b4e) + 10)])
      .toEqual([0x01, 0x4a, 0xcf]);
  });
  it('extracts the 38 ROM bytes into both mirrors', () => {
    expect(extractVitaminStats(rom!).bytes).toEqual(expected);
  });
});
