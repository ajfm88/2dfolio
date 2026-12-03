// data/battle/stat_names.asm: VitaminStats is five @-terminated names.
// item_effects.asm .statNameLoop/.gotStatName copies STAT_NAME_LENGTH = 10
// (constants/text_constants.asm), including two bytes beyond Calcium's table.
import type { BinaryReader } from '../binary_reader';

export const VITAMIN_STATS_OFFSET = 0x03 * 0x4000 + 0x1d4e;
export interface VitaminStatsData { bytes: number[] }

export function extractVitaminStats(rom: BinaryReader): VitaminStatsData {
  const bytes = [...rom.readBytes(VITAMIN_STATS_OFFSET, 38)];
  if (bytes.length !== 38 || bytes.slice(0, 36).filter(b => b === 0x50).length !== 5 || bytes[35] !== 0x50)
    throw new Error('VitaminStats: truncated or invalid table');
  return { bytes };
}
