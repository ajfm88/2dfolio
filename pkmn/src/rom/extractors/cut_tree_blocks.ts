import type { BinaryReader } from '../binary_reader';
import { CUT_ANIMATION_OFFSETS, CUT_TREE_BLOCK_SWAPS } from '../rom_offsets';

export interface CutData {
  swaps: { from: number; to: number }[];
  offsets: { x: number; y: number }[];
}

/** CutTreeBlockSwaps and CutAnimationOffsets, engine/overworld/cut.asm. */
export function extractCutTreeBlocks(rom: BinaryReader): CutData {
  const bytes = rom.readBytes(CUT_TREE_BLOCK_SWAPS, 19);
  if (bytes[18] !== 0xff) throw new Error('CutTreeBlockSwaps terminator');
  const swaps = Array.from({ length: 9 }, (_, i) => ({ from: bytes[i * 2], to: bytes[i * 2 + 1] }));
  const raw = rom.readBytes(CUT_ANIMATION_OFFSETS, 8);
  const signed = (value: number) => value >= 128 ? value - 256 : value;
  const offsets = Array.from({ length: 4 }, (_, i) => ({ x: signed(raw[i * 2]), y: signed(raw[i * 2 + 1]) }));
  return { swaps, offsets };
}
