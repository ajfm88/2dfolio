// Checkpoint-01b: MoveSoundTable's raw SFX and pitch/tempo bytes.
import { BinaryReader } from '../binary_reader';
import { MOVE_SOUND_TABLE, MOVE_SOUND_TABLE_LD } from '../rom_offsets';

export const NUM_MOVE_SOUNDS = 166; // NUM_ATTACKS rows plus MoveSoundTable's extra trailing row.
export interface MoveSound { index: number; sound: number; pitch: number; tempo: number }

/** Decode exactly MoveSoundTable's 166 consecutive three-byte rows. */
export function decodeMoveSoundRows(bytes: Uint8Array): MoveSound[] {
  const expectedBytes = NUM_MOVE_SOUNDS * 3;
  if (bytes.length !== expectedBytes)
    throw new Error(`MoveSoundTable: expected ${NUM_MOVE_SOUNDS} rows (${expectedBytes} bytes), got ${Math.floor(bytes.length / 3)} rows (${bytes.length} bytes)`);
  return Array.from({ length: NUM_MOVE_SOUNDS }, (_, index) => ({
    index, sound: bytes[index * 3], pitch: bytes[index * 3 + 1], tempo: bytes[index * 3 + 2],
  }));
}

/** Read the raw table at its sym-defined address, checking GetMoveSound's ld hl operand first. */
export function extractMoveSounds(rom: BinaryReader): MoveSound[] {
  if (rom.readByte(MOVE_SOUND_TABLE_LD) !== 0x21)
    throw new Error('MoveSoundTable: GetMoveSound ld hl opcode moved or changed');
  const operand = rom.readWord(MOVE_SOUND_TABLE_LD + 1);
  const expected = 0x4000 | (MOVE_SOUND_TABLE & 0x3fff);
  if (operand !== expected)
    throw new Error(`MoveSoundTable: GetMoveSound code operand $${operand.toString(16)} is not $${expected.toString(16)}`);
  return decodeMoveSoundRows(rom.readBytes(MOVE_SOUND_TABLE, NUM_MOVE_SOUNDS * 3));
}
