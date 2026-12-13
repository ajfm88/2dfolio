// Cartridge field-move menu tables (engine/menus/text_box.asm).
import type { BinaryReader } from '../binary_reader';
import { FIELD_MOVE_DISPLAY_DATA, FIELD_MOVE_NAMES } from '../rom_offsets';
import { decodeText } from './text';

export interface FieldMoveDisplayRow {
  /** Raw move ID. The unused ANIM_B4 row is retained even though it is not a move. */
  move: number;
  /** 1-based FieldMoveNames entry. */
  nameIndex: number;
  /** Cartridge's leftmost text column for this move name. */
  leftmostX: number;
}

export interface FieldMoveData {
  moves: FieldMoveDisplayRow[];
  names: string[];
}

const FIELD_MOVE_COUNT = 9;
const DISPLAY_ROW_SIZE = 3;
const LEFTMOST_COLUMNS = new Set([8, 10, 12]);

export function extractFieldMoves(rom: BinaryReader): FieldMoveData {
  const byteCount = FIELD_MOVE_COUNT * DISPLAY_ROW_SIZE + 1;
  const bytes = rom.readBytes(FIELD_MOVE_DISPLAY_DATA, byteCount);
  if (bytes.length !== byteCount || bytes[byteCount - 1] !== 0xff)
    throw new Error('FieldMoveDisplayData: missing terminator');

  const moves: FieldMoveDisplayRow[] = [];
  for (let i = 0; i < FIELD_MOVE_COUNT; i++) {
    const at = i * DISPLAY_ROW_SIZE;
    const row = { move: bytes[at], nameIndex: bytes[at + 1], leftmostX: bytes[at + 2] };
    if (!row.move || row.nameIndex !== i + 1 || !LEFTMOST_COLUMNS.has(row.leftmostX))
      throw new Error(`FieldMoveDisplayData: invalid row ${i + 1}`);
    moves.push(row);
  }

  const names: string[] = [];
  let offset = FIELD_MOVE_NAMES;
  for (let i = 0; i < FIELD_MOVE_COUNT; i++) {
    let length = 0;
    while (length < 20 && rom.readByte(offset + length) !== 0x50) length++;
    if (length === 20) throw new Error(`FieldMoveNames: unterminated name ${i + 1}`);
    names.push(decodeText(rom, offset, length + 1));
    offset += length + 1;
  }
  if (names.length !== FIELD_MOVE_COUNT || names[2] !== '')
    throw new Error('FieldMoveNames: invalid table');

  return { moves, names };
}
