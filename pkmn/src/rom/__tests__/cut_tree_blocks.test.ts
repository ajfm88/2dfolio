import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractCutTreeBlocks, type CutData } from '../extractors/cut_tree_blocks';
import { CUT_ANIMATION_OFFSETS, CUT_TREE_BLOCK_SWAPS } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const expected: CutData = {
  swaps: [[0x32, 0x6d], [0x33, 0x6c], [0x34, 0x6f], [0x35, 0x4c], [0x60, 0x6e],
    [0x0b, 0x0a], [0x3c, 0x35], [0x3f, 0x35], [0x3d, 0x36]].map(([from, to]) => ({ from, to })),
  offsets: [{ x: 8, y: 36 }, { x: 8, y: 4 }, { x: -8, y: 20 }, { x: 24, y: 20 }],
};
const offset = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);
describe('Cut committed assets', () => {
  it('matches the nine swaps, four offsets, text root and static mirror', () => {
    expect(JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8'))).toEqual(expected);
    expect(readFileSync('static/cut_tree_blocks.json')).toEqual(readFileSync('data/cut_tree_blocks.json'));
    const text = JSON.parse(readFileSync('data/text_programs.json', 'utf8')).programs;
    expect(text.UsedCutText).toEqual([{ op: 'far', program: '_UsedCutText' }]);
    expect(text._UsedCutText).toEqual([{ op: 'ram', binding: 'nameBuffer' },
      { op: 'text', text: ' hacked\naway with CUT!<PROMPT>' }]);
    expect(readFileSync('static/text_programs.json')).toEqual(readFileSync('data/text_programs.json'));
  });
});
describe.skipIf(!process.env.ROM_PATH)('Cut ROM assets', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = process.env.ROM_PATH ? new BinaryReader(Uint8Array.from(bytes).buffer) : null;
  it('takes table addresses from symbols and validates the exact bytes', () => {
    const symbols = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    expect(symbols).toContain('03:6f80 CutTreeBlockSwaps');
    expect(symbols).toContain('03:6f0f CutAnimationOffsets');
    expect(extractCutTreeBlocks(rom!)).toEqual(expected);
    expect([...rom!.readBytes(CUT_TREE_BLOCK_SWAPS, 19)]).toEqual(expected.swaps.flatMap(row => [row.from, row.to]).concat(0xff));
    expect([...rom!.readBytes(CUT_ANIMATION_OFFSETS, 8)]).toEqual(expected.offsets.flatMap(row => [row.x & 255, row.y & 255]));
  });
  it('confirms the UsedCutText operand, far pointer and child address', () => {
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['UsedCutText', 0x03, 0x6e6f, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_UsedCutText', 0x2d, 0x7183, false]);
    expect([...bytes.subarray(offset(3, 0x6e34), offset(3, 0x6e34) + 3)]).toEqual([0x21, 0x6f, 0x6e]);
    expect([...bytes.subarray(offset(3, 0x6e6f), offset(3, 0x6e6f) + 5)]).toEqual([0x17, 0x83, 0x71, 0x2d, 0x50]);
  });
});
