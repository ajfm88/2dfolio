/**
 * Base types for GBA-compatible emulation on Canvas 2D.
 *
 * Reference: decomp pokeemeraude (auto/include/gba/io_reg-data.ts for the
 * exact hardware regs) + GBATEK (https://problemkaputt.de/gbatek.htm).
 *
 * Screen resolution: 240 × 160 pixels.
 * Graphics modes used by Pokemon Emerald:
 *   - Mode 0: 4 BG text layers (BG0-3), no affine
 *   - Mode 1: BG0/BG1 text + BG2 affine
 *   - Mode 2: BG2/BG3 affine only
 * (Modes 3-5 bitmap are not used by the game)
 */

export const SCREEN_W = 240;
export const SCREEN_H = 160;

/** RGB15 GBA (5 bits per channel, 0-31) → packed u16. Bit 15 ignored. */
export type Rgb15 = number;

/** RGBA888 (4 bytes: R, G, B, A 0-255). */
export type Rgba8 = readonly [number, number, number, number];

/** Decodes a GBA Rgb15 into RGBA888. */
export function rgb15ToRgba8(rgb15: Rgb15): Rgba8 {
  const r = (rgb15 & 0x1F);
  const g = ((rgb15 >> 5) & 0x1F);
  const b = ((rgb15 >> 10) & 0x1F);
  // EXACT expansion 5-bit → 8-bit by bit replication `(x << 3) | (x >> 2)`
  // (= the formula of the reference emulators: mGBA `mColorFrom555`, higan/ares ;
  // GBATEK "each of the 5 bits is duplicated into the low bits"). x=31 → 255
  // (true white, not 248), x=0 → 0, monotonic, no floating-point rounding. The old
  // `×8` capped at 248 (a slight grey haze on the whites/saturated colors).
  return [(r << 3) | (r >> 2), (g << 3) | (g >> 2), (b << 3) | (b >> 2), 255];
}

/** Encodes 3 channels 0-255 → GBA Rgb15. */
export function rgba8ToRgb15(r: number, g: number, b: number): Rgb15 {
  return ((b >> 3) & 0x1F) << 10 | ((g >> 3) & 0x1F) << 5 | ((r >> 3) & 0x1F);
}

/** Tile data 8x8 pixels. Each entry = index into the tile's palette. */
export type TilePixels = Uint8Array; // 64 bytes (8×8 indices 0..15 or 0..255)

/** BG tilemap entry — u16 packed:
 *    bits  0- 9 : tile index (0-1023)
 *    bit  10    : flip horizontal
 *    bit  11    : flip vertical
 *    bits 12-15 : palette bank (0-15, 4bpp only, ignored in 8bpp)
 */
export interface BgMapEntry {
  tileId: number;       // 0-1023
  flipH: boolean;
  flipV: boolean;
  paletteBank: number;  // 0-15
}

/** Decodes a u16 tilemap entry → BgMapEntry. */
export function decodeBgMapEntry(packed: number): BgMapEntry {
  return {
    tileId: packed & 0x3FF,
    flipH: !!(packed & 0x400),
    flipV: !!(packed & 0x800),
    paletteBank: (packed >> 12) & 0xF,
  };
}

/** Configuration of a BG layer (BG0-3). 1:1 decomp struct BgConfig. */
export interface BgConfig {
  /** Layer visible (= effective visibility used by compositor). */
  visible: boolean;
  /** 1:1 decomp: ShowBg/HideBg set a queued FLAG that is applied only at the
   *  next VBlank (= via SyncBgVisibilityAndMode). Without it, there is a flash
   *  during the scene's CB2 init (= BG visible before the palette is
   *  loaded). Our runtime syncs `pendingVisible → visible` at the end of
   *  runOneFrame (= VBlank equivalent). */
  pendingVisible: boolean | null;
  /** Priority 0-3 (0 = front). On a tie: BG0 > BG1 > BG2 > BG3. */
  priority: number;
  /** Char base (where the tile data is stored in VRAM). 0-3 (×16KB). */
  charBaseIndex: number;
  /** Map base (where the tilemap is stored in VRAM). 0-31 (×2KB). */
  mapBaseIndex: number;
  /** 1:1 decomp `BgTemplate.baseTile` (bg.c) — offset (in tiles) added to the placement
   *  VRAM (bg.c:382 `(baseTile + destOffset) * 0x20`) AND to the tile numbers of the tilemap
   *  of the windows (window.c:325 `baseTile + baseBlock`). Lets 2 BGs sharing a charBase
   *  sub-allocate without collision (easy_chat BG0/BG2 charBase 0: BG2 baseTile 0x80). */
  baseTile: number;
  /** Screen size 0-3 (meaning depends on isAffine):
   *  Text BG: 32×32 / 64×32 / 32×64 / 64×64 tiles
   *  Affine BG: 16×16 / 32×32 / 64×64 / 128×128 tiles
   */
  screenSize: 0 | 1 | 2 | 3;
  /** 0 = 4bpp (16 colors per palette bank), 1 = 8bpp (256 colors).
   *  In affine mode, always 8bpp (paletteMode ignored). */
  paletteMode: 0 | 1;
  /** Mosaic effect: if true, the BG is mosaicked according to the mosaicH/mosaicV factors. */
  mosaic: boolean;
  /** Wraparound (BG2/BG3 affine only) — if true, the BG repeats indefinitely. */
  wraparound: boolean;
  /** Horizontal scroll (REG_BGnHOFS, text BG only). */
  hofs: number;
  /** Vertical scroll (REG_BGnVOFS, text BG only). */
  vofs: number;
  /** If true, this BG is rendered in AFFINE mode (BG2/BG3 in GBA Mode 1/2).
   *  The hofs/vofs fields are ignored; we use affineRefX/Y + affineMatrixIndex.
   *  The tilemap is u8 (1 byte per tile = tileId 0-255); flips/palette are ignored.
   *  Always 8bpp. */
  isAffine: boolean;
  /** Reference point X (28.8 fixed) = EXTERNAL register BG2X/BG3X (GBATEK
   *  "BG2X_L/H - BG2 Reference Point X-Coordinate", 28 signed bits, 8 fractional). */
  affineRefX: number;
  /** Reference point Y (28.8 fixed) = EXTERNAL register BG2Y/BG3Y. */
  affineRefY: number;
  /** Generation counters of the BG2X (resp. BG2Y) writes — bumped by
   *  decomp-runtime `_updateBgRef` on EACH write of an L/H half of the axis.
   *  1:1 GBATEK "Internal Reference Point Registers": "Writing to a reference
   *  point register by software outside of the Vblank period does immediately
   *  copy the new value to the CORRESPONDING internal register" — the reload is
   *  PER AXIS (writing BG2X does not reload the internal Y, which keeps advancing
   *  by PD per scanline). The compositor compares these counters per scanline to
   *  reload its internal point mid-frame (Mode7 effects via HBlank DMA). */
  affineRefXGen: number;
  affineRefYGen: number;
  /** Index into Gba.bgAffineMatrices[2] (BG2 = 0, BG3 = 1 typically). */
  affineMatrixIndex: 0 | 1;
}

/** Global mosaic configuration (REG_MOSAIC).
 *  Enabled per-layer via BgConfig.mosaic or OamEntry.mosaic. */
export interface MosaicConfig {
  /** BG horizontal factor: 0 = no effect, 1-15 = repeats the pixel over N+1 columns. */
  bgH: number;
  /** BG vertical factor: 0 = none, 1-15 = repeats over N+1 lines. */
  bgV: number;
  /** OBJ horizontal factor. */
  objH: number;
  /** OBJ vertical factor. */
  objV: number;
}

export function defaultMosaicConfig(): MosaicConfig {
  return { bgH: 0, bgV: 0, objH: 0, objV: 0 };
}

/** OAM entry — 128 sprites available. 1:1 decomp struct OamData u16 attr0/1/2.
 *  See auto/src/decompress-data.ts or similar for the exact layout. */
export interface OamEntry {
  /** Sprite visible (attr0 bit 8 + 9 != hide). */
  visible: boolean;
  /** Y position (attr0 bits 0-7). 8-bit signed extended (0-159 typical). */
  y: number;
  /** X position (attr1 bits 0-8). 9-bit signed extended (0-239 typical). */
  x: number;
  /** Tile index (attr2 bits 0-9). */
  tileId: number;
  /** OBJ palette bank (attr2 bits 12-15) in 4bpp (8bpp ignored). */
  paletteBank: number;
  /** Priority vs BG layers (attr2 bits 10-11), 0 = front. */
  priority: number;
  /** Sprite size: (shape, size) → (w, h) in 8×8 tiles.
   *    shape 0 (square) : sizes 1×1 / 2×2 / 4×4 / 8×8 tiles
   *    shape 1 (wide)   : 2×1 / 4×1 / 4×2 / 8×4 tiles
   *    shape 2 (tall)   : 1×2 / 1×4 / 2×4 / 4×8 tiles
   */
  shape: 0 | 1 | 2;
  size: 0 | 1 | 2 | 3;
  /** Flip H/V (4bpp normal mode only). */
  flipH: boolean;
  flipV: boolean;
  /** 8bpp mode (256-color palette OBJ index 0). */
  paletteMode: 0 | 1;
  /** Mosaic. */
  mosaic: boolean;
  /** OBJ mode (attr0 bits 10-11) : NORMAL / SEMI_TRANSPARENT / OBJ_WINDOW. */
  objMode: 0 | 1 | 2;
  /** Affine mode (attr0 bit 8 + 9) : NORMAL / AFFINE / HIDE / DOUBLE. */
  affineMode: 0 | 1 | 2 | 3;
  /** Affine matrix slot (0-31, attr1 bits 9-13) if affineMode != NORMAL. */
  affineParamIndex: number;
  /** 1:1 struct OamData.affineParam (offset 0x06, u16) — field DISTINCT from
   *  affineParamIndex (matrixNum). Repurposed as a 16-bit SCRATCH register by
   *  some sprite callbacks (e.g. SpriteCB_PlayerMonSendOut_2: sBattler in the low byte
   *  + frame counter in the high byte). Not synchronized to the hardware OAM
   *  by the compositor (purely logical use on the sprite-callback side). */
  affineParam: number;
  /** Sub-priority used by `BuildSpritePriorities` (= sprite.c:361) to order
   *  same-priority OBJs : `priority = subpriority | (oam.priority << 8)`,
   *  sort ASC. Lower subpriority drawn ON TOP. Hardware GBA OAM doesn't
   *  have a subpriority field — decomp synthesizes it from the SpriteTemplate's
   *  4th CreateSprite arg. We mirror it here so the compositor can sort
   *  correctly (= 1:1 decomp BuildSpritePriorities + SortSprites). */
  subpriority: number;
}

/** Sprite size lookup [shape][size] → [width_tiles, height_tiles]. */
export const OAM_SIZES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // shape 0: square
  [[1, 1], [2, 2], [4, 4], [8, 8]],
  // shape 1: wide
  [[2, 1], [4, 1], [4, 2], [8, 4]],
  // shape 2: tall
  [[1, 2], [1, 4], [2, 4], [4, 8]],
];

/** Default OAM entry (hidden, all zero). */
export function defaultOamEntry(): OamEntry {
  return {
    visible: false,
    x: 0, y: 0,
    tileId: 0,
    paletteBank: 0,
    priority: 0,
    shape: 0, size: 0,
    flipH: false, flipV: false,
    paletteMode: 0,
    mosaic: false,
    objMode: 0,
    affineMode: 0,
    affineParamIndex: 0,
    affineParam: 0,
    subpriority: 0xFF,  // 1:1 decomp default for sentinel slots (sprite.c:168)
  };
}

/** Default BgConfig (text BG, hidden, all-zero). */
export function defaultBgConfig(): BgConfig {
  return {
    visible: false,
    pendingVisible: null,
    priority: 0,
    charBaseIndex: 0,
    mapBaseIndex: 0,
    baseTile: 0,
    screenSize: 0,
    paletteMode: 0,
    mosaic: false,
    wraparound: false,
    hofs: 0,
    vofs: 0,
    isAffine: false,
    affineRefX: 0,
    affineRefY: 0,
    affineRefXGen: 0,
    affineRefYGen: 0,
    affineMatrixIndex: 0,
  };
}

/** Affine matrix BG2/BG3 or OAM (8.8 fixed point — value 256 = 1.0).
 *  Transform applied for OAM rotscale:
 *    For each screen pixel (sx, sy) in the bounding box centered on the
 *    sprite, we compute the source coord in the texture:
 *      texX = (pa × (sx - cx) + pb × (sy - cy)) / 256 + w/2
 *      texY = (pc × (sx - cx) + pd × (sy - cy)) / 256 + h/2
 *
 *  Identity (untransformed sprite):  pa=256, pb=0, pc=0, pd=256
 *  Rotation θ:  pa=cos(θ)×256, pb=-sin(θ)×256, pc=sin(θ)×256, pd=cos(θ)×256
 *  Scale s: pa = pd = (1/s) × 256  (1/s because the inverse matrix is applied to the screen) */
export interface AffineMatrix {
  pa: number;  // 8.8 fixed
  pb: number;
  pc: number;
  pd: number;
}

/** Identity affine matrix: untransformed sprite (1.0 scale, 0° rotation). */
export function identityAffineMatrix(): AffineMatrix {
  return { pa: 256, pb: 0, pc: 0, pd: 256 };
}

/** Builds an affine matrix for rotation (radians) + uniform scale.
 *  scale = 1.0 → no zoom. scale > 1 = zoom out (sprite smaller on screen).
 *  scale < 1 = zoom in (sprite larger). */
export function rotScaleAffineMatrix(rotationRadians: number, scale: number): AffineMatrix {
  const inv = 1 / scale;
  const cos = Math.cos(rotationRadians) * inv;
  const sin = Math.sin(rotationRadians) * inv;
  return {
    pa: Math.round(cos * 256),
    pb: Math.round(-sin * 256),
    pc: Math.round(sin * 256),
    pd: Math.round(cos * 256),
  };
}

/** Window config (WIN0/WIN1) — rect inclusion. */
export interface WindowRect {
  enabled: boolean;
  x1: number;  // left (inclusive)
  x2: number;  // right (exclusive)
  y1: number;  // top (inclusive)
  y2: number;  // bottom (exclusive)
}

/** GBA hardware windows: WIN0/WIN1 (rect inclusion) + WINOBJ (areas defined by
 *  the sprites with objMode=OBJ_WINDOW) + WINOUT (everywhere else).
 *  If all windows have enabled = false, then full bypass (all layers visible everywhere).
 *  Otherwise the insideX/outside bitmasks control which layers are visible.
 *
 *  Bitmasks use the LAYER_BG0/BG1/BG2/BG3/OBJ/BD constants.
 *  Priority: WIN0 > WIN1 > WINOBJ > WINOUT */
export interface Windows {
  win0: WindowRect;
  win1: WindowRect;
  /** Layers visible INSIDE WIN0 (WININ_WIN0). */
  win0Inside: number;
  /** Layers visible INSIDE WIN1 (WININ_WIN1). */
  win1Inside: number;
  /** Layers visible OUTSIDE all windows (WINOUT). */
  outsideEnable: number;
  /** If true, applies the blend effect only inside WIN0. */
  win0BlendEnable: boolean;
  /** If true, applies the blend effect only inside WIN1. */
  win1BlendEnable: boolean;
  /** If true, applies the blend effect outside all windows. */
  outsideBlendEnable: boolean;
  /** WINOBJ enable (= some sprites have objMode === 2 and define the area). */
  winObjEnabled: boolean;
  /** Layers visible in the WINOBJ area (WIN_OBJ + WININ_OBJ). */
  winObjInside: number;
  /** If true, applies the blend effect in the WINOBJ area. */
  winObjBlendEnable: boolean;
}

export function defaultWindows(): Windows {
  return {
    win0: { enabled: false, x1: 0, x2: 0, y1: 0, y2: 0 },
    win1: { enabled: false, x1: 0, x2: 0, y1: 0, y2: 0 },
    win0Inside: 0x3F,    // all visible
    win1Inside: 0x3F,
    outsideEnable: 0x3F,
    win0BlendEnable: true,
    win1BlendEnable: true,
    outsideBlendEnable: true,
    winObjEnabled: false,
    winObjInside: 0x3F,
    winObjBlendEnable: true,
  };
}

/** True if no window is enabled (= bypass everything). */
export function windowsAreOff(w: Windows): boolean {
  return !w.win0.enabled && !w.win1.enabled && !w.winObjEnabled;
}

/** Blend control (REG_BLDCNT / BLDALPHA / BLDY). */
export interface BlendConfig {
  /** Mode 0 = off, 1 = alpha, 2 = brightness inc, 3 = brightness dec. */
  mode: 0 | 1 | 2 | 3;
  /** Bitmask of the target 1 layers (BG0=0x01, BG1=0x02, BG2=0x04, BG3=0x08, OBJ=0x10, BD=0x20). */
  target1: number;
  /** Bitmask of the target 2 layers. */
  target2: number;
  /** Alpha 0-16 (target1 weight, BLDALPHA bits 0-4). */
  alpha1: number;
  /** Alpha 0-16 (target2 weight, BLDALPHA bits 8-12). */
  alpha2: number;
  /** BLDY 0-16 (brightness inc/dec weight). */
  brightness: number;
}

/** Layer mask bits — for BlendConfig.target1/target2 + WININ/WINOUT enables. */
export const LAYER_BG0 = 0x01;
export const LAYER_BG1 = 0x02;
export const LAYER_BG2 = 0x04;
export const LAYER_BG3 = 0x08;
export const LAYER_OBJ = 0x10;
export const LAYER_BD  = 0x20;  // backdrop

/** Layer ID enum for tracking the top layer per pixel.
 *  Mapped onto the LAYER_X bitmasks via `(1 << id)`. */
export const enum LayerId {
  BG0 = 0,
  BG1 = 1,
  BG2 = 2,
  BG3 = 3,
  OBJ = 4,
  BD = 5,
}

export function defaultBlendConfig(): BlendConfig {
  return {
    mode: 0,
    target1: 0,
    target2: 0,
    alpha1: 0,
    alpha2: 0,
    brightness: 0,
  };
}

/** HBLANK callback — called for each scanline 0-159 before rendering that scanline. */
export type HBlankCallback = (scanline: number) => void;

/** VBLANK callback — called after rendering the full frame, before the next one. */
export type VBlankCallback = () => void;
