import type { GymTrashCanData } from '../rom/extractors/gym_trash_cans';
import { GYM_TRASH_CANS_3C_LENGTH } from '../rom/rom_offsets';

let gymTrashCanData: GymTrashCanData | null = null;

export async function loadGymTrashCanData(): Promise<void> {
  const response = await fetch('gym_trash_cans.json');
  if (!response.ok) throw new Error(`GymTrashCans3c: HTTP ${response.status}`);
  const data = await response.json() as GymTrashCanData;
  if (!data || !Array.isArray(data.bytes) || data.bytes.length !== GYM_TRASH_CANS_3C_LENGTH
    || data.bytes.some(value => !Number.isInteger(value) || value < 0 || value > 0xff)) {
    throw new Error(`GymTrashCans3c: expected ${GYM_TRASH_CANS_3C_LENGTH} bytes`);
  }
  gymTrashCanData = data;
}

export function getGymTrashCanData(): GymTrashCanData {
  if (!gymTrashCanData) throw new Error('GymTrashCans3c has not been loaded');
  return gymTrashCanData;
}

/** TrashCanRandom + Yellow_SampleSecondTrashCan, including the wrong-register bug in .three. */
export function sampleSecondTrashCanPair(
  canIndex: number,
  bytes: readonly number[],
  random: (carry: 0 | 1) => number,
): [number, number] {
  const row = canIndex * 9;
  const count = bytes[row];
  if (count !== 3 && count !== 4) throw new Error(`GymTrashCans3c row ${canIndex}: unsupported count ${count}`);
  const sampled = random(0) & 0xff;
  const entry = count === 4 ? sampled & 3 : ((sampled << 4) | (sampled >>> 4)) & 0xff;
  const pair = row + 1 + entry * 2;
  if (pair + 1 >= bytes.length) throw new Error(`GymTrashCans3c sample out of range: ${canIndex}, ${entry}`);
  return [bytes[pair], bytes[pair + 1]];
}

/** cp b's carry from the second candidate comparison is Random's carry input on a reset. */
export function rerollFirstTrashCan(canIndex: number, secondPairByte: number, random: (carry: 0 | 1) => number): number {
  return random(secondPairByte < canIndex ? 1 : 0) & 0x0e;
}
