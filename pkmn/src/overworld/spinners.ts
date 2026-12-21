import type { Direction } from '../core';

const PLAYER_FACING_CODES: Readonly<Record<Direction, number>> = {
  down: 0,
  up: 1,
  left: 2,
  right: 3,
};
const FACING_CODE_DIRECTIONS: readonly Direction[] = ['down', 'up', 'left', 'right'];

/** LoadSpinnerArrowTiles indexes this table by image-index >> 2, then stores its byte. */
export function rotateSpinnerFacing(direction: Direction, table: readonly number[]): Direction {
  if (table.length !== 4) throw new Error(`spinner facing table requires four entries, got ${table.length}`);
  const nextCode = table[PLAYER_FACING_CODES[direction]];
  if (nextCode % 4 !== 0 || nextCode < 0 || nextCode > 12)
    throw new Error(`invalid spinner facing byte ${nextCode}`);
  return FACING_CODE_DIRECTIONS[nextCode / 4];
}
