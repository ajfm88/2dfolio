/**
 * BG layer renderer 1:1 GBA hardware (Mode 0 text BG).
 *
 * For each scanline (0-159 visible):
 *   1. Computes the virtual position (vx, vy) = (x + hofs, scanline + vofs)
 *   2. Wrap according to screenSize (32×32 / 64×32 / 32×64 / 64×64 tiles)
 *   3. Look up the tilemap entry (u16) at the virtual position / 8
 *   4. Decodes the tileId + flipH/V + paletteBank
 *   5. Look up the pixel in the decoded tile
 *   6. Look up the palette → RGBA888
 *
 * Our implementation: we render the full scanline (240 px) in RGBA8
 * into a reusable scanline buffer. The compositor then combines the
 * 4 BG layers + OAM + blend per scanline.
 */
import { type AffineMatrix, type BgConfig, type TilePixels, SCREEN_W } from './types';
import { PaletteBanks } from './palette';
import { decodeTile4bpp, decodeTile8bpp } from './tile';

// Screen size dimensions in tiles
const SCREEN_TILES: Record<0 | 1 | 2 | 3, readonly [number, number]> = {
  0: [32, 32],
  1: [64, 32],
  2: [32, 64],
  3: [64, 64],
};

/** Cache of decoded tiles to avoid re-decoding at every pixel.
 *  Numeric key (= avoids a string alloc per pixel):
 *    bits 0-9   : tileId (0-1023)
 *    bit  10    : flipH
 *    bit  11    : flipV
 *    bit  12    : paletteMode (0=4bpp, 1=8bpp)
 *  Map<number,...> because tileId max is ~1023 but with flips/mode can reach ~8K. */
type TileCache = Map<number, TilePixels>;

/**
 * Renders one scanline of a BG layer into `out` (Uint8ClampedArray RGBA, 240×4 = 960 bytes).
 * `out` is OVERWRITTEN (no blend).
 *
 * @param scanline 0-159 (absolute screen y)
 * @param config layer config
 * @param vram256 char data (32 KB max, byte-addressable from char base)
 * @param tilemap u16 tilemap entries (32×32 / 64×32 / 32×64 / 64×64)
 * @param palette palette banks
 * @param out output buffer scanline RGBA (240 × 4 bytes)
 * @param tileCache cache of decoded tiles (reused between scanlines)
 */
export function renderBgScanline(
  scanline: number,
  config: BgConfig,
  vram256: Uint8Array,
  tilemap: Uint16Array,
  palette: PaletteBanks,
  out: Uint8ClampedArray,
  tileCache: TileCache,
): void {
  if (!config.visible) {
    out.fill(0); // all transparent (alpha 0)
    return;
  }

  const [screenTilesW, screenTilesH] = SCREEN_TILES[config.screenSize];
  const screenWPx = screenTilesW * 8;
  const screenHPx = screenTilesH * 8;
  // Positive modulo: JS `%` returns negative for a negative operand.
  // For negative hofs/vofs (= scroll right/down), we must wrap properly.
  // Without that, negative vx/vy → negative tileX/tileY → mapIdx wrong row → ticks edge.
  const vy = ((scanline + config.vofs) % screenHPx + screenHPx) % screenHPx;
  const tileSizeBytes = config.paletteMode === 0 ? 32 : 64;

  for (let x = 0; x < SCREEN_W; x++) {
    const vx = ((x + config.hofs) % screenWPx + screenWPx) % screenWPx;
    const tileX = Math.floor(vx / 8);
    const tileY = Math.floor(vy / 8);
    const subX = vx % 8;
    const subY = vy % 8;

    // Index into the tilemap (screen-block layout 32×32 entries, multi-block for 64×*)
    // GBA layout: 4 quadrants 32×32 entries, order TL → TR → BL → BR
    let mapIdx = 0;
    if (config.screenSize === 0) {
      mapIdx = tileY * 32 + tileX;
    } else if (config.screenSize === 1) {
      // 64×32: 2 blocks horizontal (TL, TR)
      const block = (tileX >= 32) ? 1 : 0;
      const localX = tileX % 32;
      mapIdx = block * 1024 + tileY * 32 + localX;
    } else if (config.screenSize === 2) {
      // 32×64: 2 blocks vertical (TL, BL)
      const block = (tileY >= 32) ? 1 : 0;
      const localY = tileY % 32;
      mapIdx = block * 1024 + localY * 32 + tileX;
    } else {
      // 64×64: 4 quadrants
      const blockX = (tileX >= 32) ? 1 : 0;
      const blockY = (tileY >= 32) ? 1 : 0;
      const localX = tileX % 32;
      const localY = tileY % 32;
      const block = blockY * 2 + blockX;
      mapIdx = block * 1024 + localY * 32 + localX;
    }

    if (mapIdx >= tilemap.length) {
      out[x * 4 + 3] = 0;
      continue;
    }

    const rawEntry = tilemap[mapIdx];
    // Inline decodeBgMapEntry (= avoids an object alloc per pixel = 38400/frame).
    const tileId = rawEntry & 0x3FF;
    const flipH = (rawEntry & 0x400) !== 0;
    const flipV = (rawEntry & 0x800) !== 0;
    const paletteBank = (rawEntry >> 12) & 0xF;

    // Tile decoding (with a numeric cache key = avoids a string alloc per pixel).
    // Key = tileId | flipH<<10 | flipV<<11 | paletteMode<<12.
    const cacheKey = tileId
      | ((flipH ? 1 : 0) << 10)
      | ((flipV ? 1 : 0) << 11)
      | (config.paletteMode << 12);
    let tilePixels = tileCache.get(cacheKey);
    if (!tilePixels) {
      tilePixels = config.paletteMode === 0
        ? decodeTile4bpp(vram256, tileId, flipH, flipV)
        : decodeTile8bpp(vram256, tileId, flipH, flipV);
      tileCache.set(cacheKey, tilePixels);
    }

    const colorIdx = tilePixels[subY * 8 + subX];
    // Hot path: write RGBA directly into `out` (= avoids an intermediate array alloc).
    palette.writeBgRgbaTo(paletteBank, colorIdx, config.paletteMode, out, x * 4);

    // Avoids unused warning (tileSizeBytes)
    void tileSizeBytes;
  }
}

/** Creates an empty tile cache. Reset it if vram or palette changes drastically. */
export function createTileCache(): TileCache {
  return new Map();
}

// ─── Affine BG renderer (BG2/BG3 in GBA mode 1/2) ───────────────────────────

/** Affine BG sizes in TILES (different from text BG). */
const AFFINE_SCREEN_TILES: Record<0 | 1 | 2 | 3, number> = {
  0: 16,    // 16×16 tiles  (128×128 px)
  1: 32,    // 32×32 tiles  (256×256 px)
  2: 64,    // 64×64 tiles  (512×512 px)
  3: 128,   // 128×128 tiles (1024×1024 px)
};

/**
 * Renders one scanline of an affine BG (BG2/BG3).
 *
 * Affine BG specs (1:1 GBATEK "LCD VRAM BG Screen Data / Character Data" +
 * "BG Rotation/Scaling"):
 *   - Tilemap = 1 byte per tile ("one byte per tile": tile number 0-255,
 *     NO flip flags nor palette bank — unlike the u16 text tilemap)
 *   - Always 8bpp ("rotation/scaling BG: 256 colors") — full BG palette
 *   - Sizes (BGxCNT bits 14-15): 0=128×128 px (16×16 tiles), 1=256×256,
 *     2=512×512, 3=1024×1024
 *   - Overflow (BGxCNT bit 13, "Display Area Overflow"): wraparound if set,
 *     otherwise transparent outside the area
 *
 * GBATEK "Internal Reference Point Registers" model: refX/refY received here
 * are the INTERNAL POINT of THIS scanline (28.8), maintained by composeFrame
 * (reloaded from BG2X/Y at the start of the frame + on each write, advanced by
 * (PB, PD) after each scanline). Along the line, the point advances by
 * (PA, PC) per pixel — hence, for the screen pixel sx:
 *   texX = (refX + pa × sx) >> 8       // 28.8 → texel (hardware truncation)
 *   texY = (refY + pc × sx) >> 8
 * (PB/PD no longer take part here: their vertical advance is IN refX/refY.)
 */
export function renderBgAffineScanline(
  config: BgConfig,
  matrix: AffineMatrix,
  refX: number,            // internal X point of the scanline (28.8 signed)
  refY: number,            // internal Y point of the scanline (28.8 signed)
  vram256: Uint8Array,
  tilemap: Uint16Array,    // used as implicit u8 (reads tilemap[i] & 0xFF)
  palette: PaletteBanks,
  out: Uint8ClampedArray,
  tileCache: TileCache,
): void {
  if (!config.visible) {
    out.fill(0);
    return;
  }

  const screenTiles = AFFINE_SCREEN_TILES[config.screenSize];
  const screenSizePx = screenTiles * 8;

  // Sign-extend matrix elements (= s16 GBA hardware but stored as u16 for us).
  // Without it: matrix.pa = 65470 read as +65470 instead of -66 → texX explodes.
  const pa = matrix.pa > 0x7FFF ? matrix.pa - 0x10000 : matrix.pa;
  const pc = matrix.pc > 0x7FFF ? matrix.pc - 0x10000 : matrix.pc;

  for (let sx = 0; sx < SCREEN_W; sx++) {
    // Apply matrix: (texX, texY) in 28.8 fixed → integer texel via >> 8
    // (arithmetic shift = truncation toward −∞, identical to the hardware which takes
    // the integer bits of the 28.8 counter — GBATEK "fractional portion ignored").
    let texX = (refX + pa * sx) >> 8;
    let texY = (refY + pc * sx) >> 8;

    // Wrap or clip
    if (config.wraparound) {
      texX = ((texX % screenSizePx) + screenSizePx) % screenSizePx;
      texY = ((texY % screenSizePx) + screenSizePx) % screenSizePx;
    } else {
      if (texX < 0 || texX >= screenSizePx || texY < 0 || texY >= screenSizePx) {
        out[sx * 4 + 3] = 0;  // transparent (BG transparent like an empty tile)
        continue;
      }
    }

    const tileX = (texX / 8) | 0;
    const tileY = (texY / 8) | 0;
    const subX = texX % 8;
    const subY = texY % 8;
    const mapIdx = tileY * screenTiles + tileX;

    // 1:1 HARDWARE (workstream affine-8-bit, 2026-07-17): affine tilemap = 1 BYTE
    // per entry, PACKED in VRAM (64×64 = 4 KB — the decomp mapBase values count
    // on that). The view received is the Uint16Array of the mapBase (little-endian):
    // even entry = low byte, odd entry = high byte. (The old reading "1 u8
    // per u16" doubled the footprint → mapBase collision, fly map checkerboard.)
    if (mapIdx >= tilemap.length * 2) {
      out[sx * 4 + 3] = 0;
      continue;
    }
    const pair = tilemap[mapIdx >> 1];
    const tileId = (mapIdx & 1) ? (pair >>> 8) & 0xFF : pair & 0xFF;

    // Decode 8bpp tile (cache).
    // Affine tiles are u8; encode "affine" namespace via high bit (= 1<<16)
    // so it does not collide with the regular tile cache in the same cache
    // numeric. TileCache.key type = number.
    const cacheKey = tileId | (1 << 16);
    let tilePixels = tileCache.get(cacheKey);
    if (!tilePixels) {
      tilePixels = decodeTile8bpp(vram256, tileId, false, false);
      tileCache.set(cacheKey, tilePixels);
    }

    const colorIdx = tilePixels[subY * 8 + subX];
    // BG palette bank ignored in 8bpp (paletteMode=1 implicit). Hot path:
    // writeBgRgbaTo (same plumbing as renderBgScanline:132 — no alloc/px;
    // idx 0 → alpha 0 = transparent, identical to the old getBgRgba).
    palette.writeBgRgbaTo(0, colorIdx, 1, out, sx * 4);
  }
}
