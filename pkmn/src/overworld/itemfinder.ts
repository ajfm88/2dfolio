/** One entry from data/events/hidden_item_coords.asm, with its persistent obtained flag. */
export interface HiddenItemFinderEntry {
  x: number;
  y: number;
  item: string;
  flag: string;
}

/** HiddenItemNear (engine/items/itemfinder.asm), including the clamp and asymmetric bounds. */
export function hiddenItemNear(
  playerX: number,
  playerY: number,
  entries: readonly HiddenItemFinderEntry[],
  isObtained: (flag: string) => boolean,
): boolean {
  const minY = Math.max(0, playerY - 5);
  const maxY = playerY + 4;
  const minX = Math.max(0, playerX - 5);
  const maxX = playerX + 5;
  return entries.some(entry => !isObtained(entry.flag)
    && entry.y > minY && entry.y <= maxY
    && entry.x > minX && entry.x <= maxX);
}
