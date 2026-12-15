import type { BinaryReader } from '../binary_reader';
import { GYM_TRASH_CANS_3C, GYM_TRASH_CANS_3C_LENGTH } from '../rom_offsets';

export interface GymTrashCanData {
  bytes: number[];
}

/**
 * The logical table is 15 rows (135 bytes), but Yellow's three-choice sampler swaps the
 * random byte's nibbles and uses the full 0–255 value as an index. Keep the following ROM
 * bytes too: cans 6 and 8 can sample beyond GymTrashCans3c itself.
 */
export function extractGymTrashCans3c(rom: BinaryReader): GymTrashCanData {
  const bytes = rom.readBytes(GYM_TRASH_CANS_3C, GYM_TRASH_CANS_3C_LENGTH);
  if (bytes.length !== GYM_TRASH_CANS_3C_LENGTH) throw new Error(`GymTrashCans3c length: ${bytes.length}`);
  return { bytes: Array.from(bytes) };
}
