export const TILE_ANIM_NONE = 0;
export const TILE_ANIM_WATER = 1;
export const TILE_ANIM_WATER_FLOWER = 2;

export interface TileAnimationPixels {
  flower: Uint8Array;
  water: Uint8Array;
}

interface TilePixels extends TileAnimationPixels {}

let hTileAnimations = TILE_ANIM_NONE;
let counter1 = 0;
let counter2 = 0;
let flowerFrames: Uint8Array[] = [new Uint8Array(16), new Uint8Array(16), new Uint8Array(16)];
let pixels: TilePixels = { flower: new Uint8Array(16), water: new Uint8Array(16) };

function copyTile(bytes: ArrayLike<number>): Uint8Array {
  if (bytes.length !== 16) throw new Error(`2bpp tile requires 16 bytes, got ${bytes.length}`);
  return Uint8Array.from(bytes);
}

/** Read a tile's 16 2bpp bytes from decoded grayscale PNG pixels. */
export function tileBytesFromGrayscale(
  image: { data: Uint8ClampedArray; width: number; height: number }, tileId: number,
): Uint8Array {
  const tilesPerRow = Math.floor(image.width / 8);
  const tileX = tileId % tilesPerRow, tileY = Math.floor(tileId / tilesPerRow);
  if (tilesPerRow === 0 || tileX < 0 || tileY < 0 || (tileY + 1) * 8 > image.height)
    throw new Error(`tile ${tileId} is outside ${image.width}x${image.height} image`);
  const bytes = new Uint8Array(16);
  for (let y = 0; y < 8; y++) {
    let low = 0, high = 0;
    for (let x = 0; x < 8; x++) {
      const shade = image.data[((tileY * 8 + y) * image.width + tileX * 8 + x) * 4];
      const color = shade >= 192 ? 0 : shade >= 128 ? 1 : shade >= 64 ? 2 : 3;
      low |= (color & 1) << (7 - x);
      high |= ((color >> 1) & 1) << (7 - x);
    }
    bytes[y * 2] = low;
    bytes[y * 2 + 1] = high;
  }
  return bytes;
}

/** cartridge Init clears HRAM and WRAM, including both counters. */
export function resetTileAnimationForCartridge(): void {
  hTileAnimations = TILE_ANIM_NONE;
  counter1 = 0;
  counter2 = 0;
  pixels = { flower: new Uint8Array(16), water: new Uint8Array(16) };
}

/** LoadTilesetHeader writes the flag and clears only counter1. */
export function loadTileAnimationHeader(flags: number): void {
  hTileAnimations = flags & 0xff;
  counter1 = 0;
}

/** A direct HRAM write that leaves counter1 untouched. */
export function setTileAnimationFlag(flags: number): void {
  hTileAnimations = flags & 0xff;
}

/** Store the ROM's three FlowerTile frames used at counter1 == 21. */
export function setFlowerTilePatterns(frames: readonly ArrayLike<number>[]): void {
  if (frames.length !== 3) throw new Error(`expected three flower frames, got ${frames.length}`);
  flowerFrames = frames.map(copyTile);
}

/** LoadTilesetTilePatternData resets VRAM pixels but leaves both counters alone. */
export function resetAnimatedTilePatterns(flower: ArrayLike<number>, water: ArrayLike<number>): void {
  pixels = { flower: copyTile(flower), water: copyTile(water) };
}

export function getTileAnimationState(): {
  hTileAnimations: number; counter1: number; counter2: number; pixels: TileAnimationPixels;
} {
  return { hTileAnimations, counter1, counter2,
    pixels: { flower: pixels.flower.slice(), water: pixels.water.slice() } };
}

/** Save/zero/restore hTileAnimations around a cartridge screen. */
export function suspendTileAnimations(): () => void {
  const saved = hTileAnimations;
  hTileAnimations = TILE_ANIM_NONE;
  let restored = false;
  return () => {
    if (restored) return;
    hTileAnimations = saved;
    restored = true;
  };
}

/** UpdateMovingBgTiles, called once only when the host serviced VBlank. */
export function serviceTileAnimationVBlank(hasVBlank: boolean, ly = 0x90): boolean {
  if (!hasVBlank || hTileAnimations === TILE_ANIM_NONE || ly < 0x90) return false;

  counter1 = (counter1 + 1) & 0xff;
  if (counter1 < 20) return false;
  if (counter1 === 21) {
    counter1 = 0;
    const flowerIndex = counter2 & 3;
    pixels.flower = flowerFrames[flowerIndex < 2 ? 0 : flowerIndex - 1].slice();
    return true;
  }

  counter2 = (counter2 + 1) & 7;
  const rotateLeft = (counter2 & 4) !== 0;
  pixels.water = pixels.water.map(byte => rotateLeft
    ? ((byte << 1) | (byte >> 7)) & 0xff
    : ((byte >> 1) | (byte << 7)) & 0xff);
  if ((hTileAnimations & 1) !== 0) counter1 = 0;
  return true;
}
