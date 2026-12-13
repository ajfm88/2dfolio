import type { Direction } from '../core';
import type { CutData } from '../rom/extractors/cut_tree_blocks';

export interface CutSpriteTile {
  slot: 36 | 37 | 38 | 39;
  x: number;
  y: number;
  tile: number;
  flipX: boolean;
  flipY: boolean;
  /** The OBJ register actually used by this tile on the CGB. */
  palette: number;
}

/** Shadow OAM 36–39 at the displayed Cut frame. Coordinates are port screen pixels. */
export function cutSpriteTiles(
  postAge: number, grass: boolean, direction: Direction,
  playerX: number, playerY: number, offsets: CutData['offsets'],
): CutSpriteTile[] {
  const c = grass ? 4 : 2, length = grass ? 32 : 8, e = c + 14 + length;
  if (postAge < c + 3 || postAge > e + 3) return []; // E+3's OAM DMA still copies them, before PrepareOAMData.
  const offset = offsets[{ down: 0, up: 1, left: 2, right: 3 }[direction]];
  if (!offset) throw new Error('missing Cut animation offset');
  const x = playerX + offset.x - 8, y = playerY + offset.y - 16;
  const tiles: CutSpriteTile[] = ([0, 1, 2, 3] as const).map((i) => ({
    slot: (36 + i) as CutSpriteTile['slot'], x: x + (i % 2) * 8, y: y + Math.floor(i / 2) * 8,
    tile: grass ? 6 : [0x2d, 0x2e, 0x3d, 0x3e][i],
    flipX: grass && i % 2 === 0, flipY: grass && i % 2 === 1,
    palette: grass ? 0xd0 : 0xe4,
  }));
  const moves = Math.min(length, Math.max(0, postAge - (c + 14)));
  for (let move = 1; move <= moves; move++) {
    if (grass && move > 1 && (move - 1) % 8 === 0) {
      [tiles[0], tiles[2]] = [tiles[2], tiles[0]];
      [tiles[1], tiles[3]] = [tiles[3], tiles[1]];
      if ((move - 1) % 16 === 0) for (const tile of tiles) tile.y += 2;
    }
    if (grass) {
      for (let slot = 0; slot < 4; slot++) tiles[slot].x += [1, 2, -2, -1][slot];
    } else {
      for (let slot = 0; slot < 4; slot++) {
        tiles[slot].x += slot < 2 ? 1 : -1;
        tiles[slot].palette = move % 2 ? 0x80 : 0xe4;
      }
    }
  }
  // Swapping copies whole OAM entries; the array index is the winning slot.
  return tiles.map((tile, i) => ({ ...tile, slot: (36 + i) as CutSpriteTile['slot'] }));
}
