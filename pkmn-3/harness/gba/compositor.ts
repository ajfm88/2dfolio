/**
 * Compositor 1:1 GBA — combines BG layers + OAM sprites by priority per scanline.
 *
 * Render order for a pixel (1:1 GBADEK):
 *   1. Backdrop color (BG palette[0])
 *   2. Visible BG layers, by decreasing priority (3 → 0), then BG3, BG2, BG1, BG0
 *   3. Visible OAM sprites, by priority then ascending sprite index
 *   4. Blending (BLDCNT / BLDALPHA / BLDY) on the top 2 layers according to target1/target2
 *   5. Window masking (WIN0/WIN1/WINOBJ/WINOUT) — only the permitted layers are visible
 *
 * For a minimal MVP: just BG layers, without OAM/blend/window.
 * These steps will be added in later sessions.
 */
import {
  type AffineMatrix, type BgConfig, type BlendConfig, type HBlankCallback, type MosaicConfig,
  type OamEntry, type Windows, type TilePixels,
  LayerId, OAM_SIZES, SCREEN_W, SCREEN_H, windowsAreOff,
} from './types';
import { PaletteBanks } from './palette';
import { renderBgScanline, renderBgAffineScanline, createTileCache } from './bg-layer';
import { decodeTile4bpp, decodeTile8bpp } from './tile';

interface BgLayerData {
  config: BgConfig;
  vram: Uint8Array;        // char data (max 32KB)
  tilemap: Uint16Array;    // map entries
}

/**
 * Minimal compositor — renders a full frame into `frameBuffer` (Uint8ClampedArray
 * of 240*160*4 = 153 600 bytes RGBA).
 *
 * For each scanline 0-159:
 *   1. Run the HBLANK callback if defined (before rendering this scanline)
 *   2. Backdrop color
 *   3. Render each visible BG layer into a temp scanline buffer
 *   4. Compose the BG layers by priority (priority 3 below, 0 above)
 *   5. Write the final scanline into frameBuffer
 *
 * @param frameBuffer 240×160×4 bytes RGBA, OUT
 * @param bgs 4 BG layers (BG0-3)
 * @param palette palette banks
 * @param hblankCallback optional (before scanline 0..159)
 */
// Module-level caches to avoid allocations per frame (= GC pressure).
// Reset as needed in composeFrame.
const _scanlineBufsCache: Uint8ClampedArray[] = [];
const _tileCachesCache: ReturnType<typeof createTileCache>[] = [];

/** Invalidates the decoded tiles cached for a given BG (= range of tileIds).
 *  Call after a VRAM write (= fillBgTilemap, copyPixelBufferToVram for
 *  the windows). Without this clear, the BG renderer shows the STALE content of
 *  the cache (= tile rendered before the VRAM write).
 *
 *  The tileCache key combines tileId + flipH<<10 + flipV<<11 + paletteMode<<12.
 *  We clear the 8 possible combinations per tileId. */
export function invalidateBgTileCache(bgIdx: number, baseTileId: number, count: number): void {
  const cache = _tileCachesCache[bgIdx];
  if (!cache) return;
  for (let t = 0; t < count; t++) {
    const tileId = baseTileId + t;
    // 8 combinations: flipH × flipV × paletteMode (4bpp/8bpp).
    for (let mode = 0; mode < 2; mode++) {
      for (let fH = 0; fH < 2; fH++) {
        for (let fV = 0; fV < 2; fV++) {
          const key = tileId | (fH << 10) | (fV << 11) | (mode << 12);
          cache.delete(key);
        }
      }
    }
  }
}
const _oamPriorityBufsCache: Uint8ClampedArray[] = [
  new Uint8ClampedArray(SCREEN_W * 4),
  new Uint8ClampedArray(SCREEN_W * 4),
  new Uint8ClampedArray(SCREEN_W * 4),
  new Uint8ClampedArray(SCREEN_W * 4),
];
const _sortedBgsCache: number[] = [];
let _lastBgsLen = 0;

// OAM decoded-tile cache. Reset every frame (= start of composeFrame).
// Key = decodeId | paletteMode<<13. Tiles rarely change between frames (=
// objVram updates) but we reset as a precaution.
const _oamTileCache = new Map<number, TilePixels>();

// OAM sort order cache by y (= 1:1 decomp subpriority pattern). Sort once
// per frame, reuse across scanlines. Y ascending → highest y processed last
// (= on top). Same y → higher OAM idx first (= sprite 0 wins ties = 1:1 GBA).
const _oamSortedIndices: number[] = [];

// Loud guard (Rule 3): affine matrix slots requested but NOT allocated.
// De-dup PER FRAME (cleared at the head of composeFrame) → one console.error per slot/frame,
// no 60 Hz spam. The rendering stays unchanged (identity fallback) but the slot
// missing is no longer silently masked (historic PokéNav zoom bug).
const _missingAffineSlots = new Set<number>();

// ─── BG affine: "Internal Reference Point Registers" (GBATEK) ─────────────
// 1:1 GBATEK "BG Rotation/Scaling — Internal Reference Point Registers":
//   "The above reference points are automatically copied to internal registers
//     during each vblank, specifying the origin for the first scanline. The
//     internal registers are then incremented by dmx [PB] and dmy [PD] after
//     each scanline." ; and "Writing to a reference point register by software
//     outside of the Vblank period does immediately copy the new value to the
//     corresponding internal register", the new point being valid for the
//     CURRENT scanline.
// Whole-frame → exact-scanline modelling (same principle as the HBlank cb
// scanline_effect, compositor called BEFORE each line):
//   - latch external→internal at the head of composeFrame (= VBlank copy);
//   - mid-frame reload PER AXIS detected by the counters `config.affineRefXGen`
//     / `affineRefYGen` (bumped by decomp-runtime._updateBgRef on each
//     BG2X resp. BG2Y write, including via the HBlank cb of the scanline
//     effects) — writing X does NOT reload the internal Y (GBATEK "the
//     corresponding internal register"), it keeps advancing by PD;
//   - advance by (PB, PD) at the END of each scanline, whether the BG is visible or
//     not (the hardware counter runs independently of the BG-on bit).
// Rendering a line consumes the internal point + (PA, PC) along the line
// (see renderBgAffineScanline). Indexed by bg 0-3 (only 2/3 are used).
const _bgIntRefX = [0, 0, 0, 0];
const _bgIntRefY = [0, 0, 0, 0];
const _bgRefXGenSeen = [0, 0, 0, 0];
const _bgRefYGenSeen = [0, 0, 0, 0];
// Affine BG vertical mosaic: the block of (bgV+1) lines repeats the line at the TOP
// of the block → we latch the internal point at the top of the block and render with that point
// (the internal registers KEEP advancing normally during this time).
const _bgMosRefX = [0, 0, 0, 0];
const _bgMosRefY = [0, 0, 0, 0];

/** Sign-extend s16 (the BG matrices are hardware s16; SetGpuReg stores them
 *  already signed, defensive guard identical to renderBgAffineScanline). */
function _s16(v: number): number {
  return v > 0x7FFF ? v - 0x10000 : v;
}

/** Reload internal←external PER AXIS if BG2X (resp. BG2Y) was written since the
 *  last check (GBATEK: immediate copy on write to "the corresponding
 *  internal register", origin of the current scanline). */
function _reloadBgRefIfWritten(bgIdx: number, config: BgConfig): void {
  if (config.affineRefXGen !== _bgRefXGenSeen[bgIdx]) {
    _bgRefXGenSeen[bgIdx] = config.affineRefXGen;
    _bgIntRefX[bgIdx] = config.affineRefX;
  }
  if (config.affineRefYGen !== _bgRefYGenSeen[bgIdx]) {
    _bgRefYGenSeen[bgIdx] = config.affineRefYGen;
    _bgIntRefY[bgIdx] = config.affineRefY;
  }
}

/** 1:1 decomp SortSprites (sprite.c:382-411): Y key of the sprite sort. The OAM y is a u8
 *  hardware (`sprite->oam.y`, 8-bit bitfield) then "unrolled": the large sprites
 *  AFFINE_DOUBLE(3)+SIZE_3 square/vrect switch to Y-256 as soon as Y>128 (sort by the center of the
 *  doubled bbox); the others as soon as Y>=DISPLAY_HEIGHT(160). The 2 decomp steps (>=160 then
 *  >128) merge: for affine-double, `if(y0>=160)y-=256; if(y1>128)y-=256;` ≡
 *  `let y=y0&0xFF; if(y>128)y-=256;` (a single subtraction, see fix-sprite.md). Our oam.y
 *  is signed → `& 0xFF` reproduces the u8 storage (negatives round-trip: -40→216→-40).
 *  It was missing before (audit sprite.md 🟡) → z-order of the 64px affine-double could diverge. */
function _spriteSortY(oam: OamEntry): number {
  const y = oam.y & 0xFF;  // OAM u8 storage (hardware)
  if (oam.affineMode === 3 /* ST_OAM_AFFINE_DOUBLE */ && oam.size === 3 /* ST_OAM_SIZE_3 */
      && (oam.shape === 0 /* SQUARE */ || oam.shape === 2 /* V_RECTANGLE */)) {
    return y > 128 ? y - 256 : y;
  }
  return y >= 160 /* DISPLAY_HEIGHT */ ? y - 256 : y;
}

export function composeFrame(
  frameBuffer: Uint8ClampedArray,
  bgs: ReadonlyArray<BgLayerData>,
  palette: PaletteBanks,
  oam?: ReadonlyArray<OamEntry>,
  objVram?: Uint8Array,
  blend?: BlendConfig,
  windows?: Windows,
  affineParams?: ReadonlyArray<AffineMatrix>,
  bgAffineMatrices?: ReadonlyArray<AffineMatrix>,
  mosaic?: MosaicConfig,
  hblankCallback?: HBlankCallback,
): void {
  // Resize caches if bgs.length changes (= rare).
  if (_scanlineBufsCache.length < bgs.length) {
    while (_scanlineBufsCache.length < bgs.length) {
      _scanlineBufsCache.push(new Uint8ClampedArray(SCREEN_W * 4));
      _tileCachesCache.push(createTileCache());
    }
  }
  const scanlineBufs = _scanlineBufsCache;
  const tileCaches = _tileCachesCache;
  const backdrop = palette.getBackdropRgba();

  // Pre-sort the BGs by priority. Re-sort only if the bgs structure changed
  // (= len or priorities). For MVP: re-sort every frame but reuse
  // the array (no alloc) — sort() is in-place on _sortedBgsCache.
  if (_sortedBgsCache.length !== bgs.length || _lastBgsLen !== bgs.length) {
    _sortedBgsCache.length = 0;
    for (let i = 0; i < bgs.length; i++) _sortedBgsCache.push(i);
    _lastBgsLen = bgs.length;
  }
  _sortedBgsCache.sort((a, b) => {
    const pa = bgs[a].config.priority;
    const pb = bgs[b].config.priority;
    if (pa !== pb) return pb - pa;  // high priority (3) at the back
    return b - a;                    // high BG index (3) at the back
  });
  const sortedBgs = _sortedBgsCache;

  // OAM scanline buffers: module-level cache. Always 4 (1 per priority).
  const oamPriorityBufs = oam ? _oamPriorityBufsCache : [];

  // Clear OAM tile cache at the start of each frame (= objVram may change
  // between frames, e.g. player walk animation cycle changes tileId).
  _oamTileCache.clear();
  // Reset the affine guard's de-dup (one warn per missing slot PER FRAME).
  _missingAffineSlots.clear();

  // Also clear the BG tile caches at the start of each frame (= bg.vram may
  // change between frames via LZ77UnCompVram, CpuCopy16, DmaCopy16, etc.).
  // Keep the cross-scanline cache optimization (= 30 tiles decoded once for 160
  // scanlines). Loses the cross-frame optimization but avoids stale cache in intro,
  // scene transitions, and any untracked VRAM write. Tradeoff: ~0.5ms/frame
  // at worst (= 240 decodes max × 3 BG = 720 decodes/frame). Bug a0a6aff2 fix.
  for (const cache of _tileCachesCache) cache.clear();

  // VBlank latch of the affine reference points (GBATEK: "automatically
  // copied to internal registers during each vblank, specifying the origin
  // for the first scanline"). See the _bgIntRefX block above.
  for (let i = 0; i < bgs.length && i < 4; i++) {
    const cfg = bgs[i].config;
    _bgIntRefX[i] = cfg.affineRefX;
    _bgIntRefY[i] = cfg.affineRefY;
    _bgRefXGenSeen[i] = cfg.affineRefXGen;
    _bgRefYGenSeen[i] = cfg.affineRefYGen;
  }

  // 1:1 decomp BuildSpritePriorities + SortSprites (sprite.c:325-450).
  //   priority = subpriority | (oam.priority << 8)
  //   sort ASC by priority, tie-break by Y DESC (= larger Y at lower index).
  //   Render in this sorted order with "last write wins" → smaller index =
  //   drawn first = appears BEHIND. Larger index = drawn last = ON TOP.
  //
  // Hotfix Manectric/Brendan intro Z-bug: before, we sorted by Y ASC only,
  // which ignored subpriority. When Manectric (subpri=0) and Brendan
  // (subpri=2) cross in Y (= Sin/Cos circular pattern), the priority
  // was inverted → Brendan appeared in front of Manectric. Fix: honor
  // subpriority as in the decomp.
  //
  // Note: "lower OAM index drawn first" matches our compositor "last write
  // wins" semantic (= larger OAM index in render order = on top).
  if (oam) {
    _oamSortedIndices.length = 0;
    for (let i = 0; i < oam.length; i++) _oamSortedIndices.push(i);
    _oamSortedIndices.sort((a, b) => {
      const sa = oam[a]; const sb = oam[b];
      // Primary: composite priority (lower = drawn FIRST = behind).
      const pa = (sa.subpriority ?? 0xFF) | (sa.priority << 8);
      const pb = (sb.subpriority ?? 0xFF) | (sb.priority << 8);
      if (pa !== pb) return pb - pa;  // higher priority first → ends drawn LAST = on top
      // Tie-break: Y ASC (= higher Y on screen drawn last = on top, matches
      // decomp `sprite1Y < sprite2Y → swap` insertion sort). Y = key adjusted 1:1
      // SortSprites (u8-wrap + AFFINE_DOUBLE+SIZE_3 offset, see _spriteSortY).
      const ya = _spriteSortY(sa), yb = _spriteSortY(sb);
      if (ya !== yb) return ya - yb;
      // Secondary tie-break: OAM idx DESC (= sprite 0 wins for same y).
      return b - a;
    });
  }

  for (let y = 0; y < SCREEN_H; y++) {
    if (hblankCallback) hblankCallback(y);

    // Render each BG layer into its scanline buf.
    // Optim: skip if bg.config.visible = false. We zero the alpha buf so
    // the priority loop does not use it (= module-level cache could
    // contain stale data from a frame where the BG was visible).
    for (let i = 0; i < bgs.length; i++) {
      const bg = bgs[i];
      const sl = scanlineBufs[i];
      if (!bg.config.visible) {
        // Zero alpha of the whole scanline (= invisible to the priority loop).
        // No 240-iteration loop — we use Uint8ClampedArray.fill(0).
        sl.fill(0);
        continue;
      }
      // Vertical BG mosaic (REG_MOSAIC bits 4-7): 1:1 GBATEK — each block of
      // (bgV+1) lines shows the content of its TOP line. So we render the
      // SOURCE scanline `y - (y % (bgV+1))` instead of `y` (inter-scanline
      // hardware tracking). Same +1 convention as the OBJ (renderOamSpriteNormal:466) and
      // the horizontal one (applyMosaicHorizontal blockSize=factor+1). Only if THIS
      // BG has the mosaic bit (bg.config.mosaic) AND bgV>0.
      const bgMosV = (bg.config.mosaic && mosaic) ? mosaic.bgV : 0;
      const mosaicSrcY = bgMosV > 0 ? y - (y % (bgMosV + 1)) : y;
      if (bg.config.isAffine && bgAffineMatrices) {
        // Affine BG: uses bgAffineMatrices[affineMatrixIndex] + the INTERNAL
        // reference point of this scanline (see the _bgIntRefX block at the top).
        const matIdx = Math.min(1, Math.max(0, bg.config.affineMatrixIndex));
        const matrix = bgAffineMatrices[matIdx];
        // BG2X/Y write since the last check (HBlank cb of THIS line or
        // mid-frame logic) → the new point is valid for the current line.
        _reloadBgRefIfWritten(i, bg.config);
        // Affine vertical mosaic: the top of the block latches its internal point; the
        // following lines of the block re-render WITH that point (repeat of the
        // top line), while the internal point keeps advancing.
        if (bgMosV === 0 || y % (bgMosV + 1) === 0) {
          _bgMosRefX[i] = _bgIntRefX[i];
          _bgMosRefY[i] = _bgIntRefY[i];
        }
        renderBgAffineScanline(bg.config, matrix, _bgMosRefX[i], _bgMosRefY[i],
          bg.vram, bg.tilemap, palette, sl, tileCaches[i]);
      } else {
        renderBgScanline(mosaicSrcY, bg.config, bg.vram, bg.tilemap, palette, sl, tileCaches[i]);
      }
      // Apply horizontal mosaic to the scanline if bg.config.mosaic && mosaic.bgH > 0
      if (bg.config.mosaic && mosaic && mosaic.bgH > 0) {
        applyMosaicHorizontal(scanlineBufs[i], mosaic.bgH);
      }
    }

    // End of affine BG scanline: advance the internal points by (PB, PD) — 1:1
    // GBATEK "incremented by dmx and dmy after each scanline". Runs for
    // EVERY affine BG, visible or not (hardware counter independent of the
    // BG-on bit). Reloads first if BG2X/Y was written and the BG (invisible)
    // did not go through the render branch above (otherwise idempotent).
    if (bgAffineMatrices) {
      for (let i = 0; i < bgs.length && i < 4; i++) {
        const cfg = bgs[i].config;
        if (!cfg.isAffine) continue;
        _reloadBgRefIfWritten(i, cfg);
        const matrix = bgAffineMatrices[Math.min(1, Math.max(0, cfg.affineMatrixIndex))];
        _bgIntRefX[i] += _s16(matrix.pb);
        _bgIntRefY[i] += _s16(matrix.pd);
      }
    }

    // Render OAM sprites for this scanline (by priority)
    if (oam && objVram) {
      for (const buf of oamPriorityBufs) buf.fill(0);
      // OBJ mosaic (REG_MOSAIC): applied PER SPRITE in renderOamSpriteNormal (only
      // the sprites with oam.mosaic=1), NOT globally to all sprites — 1:1 HW GBA.
      _objMosH = mosaic ? mosaic.objH : 0;
      _objMosV = mosaic ? mosaic.objV : 0;
      renderOamScanline(y, oam, objVram, palette, oamPriorityBufs, affineParams);
    }

    // Compute WINOBJ mask scanline (bool[] of 240 entries) — pixels where a sprite
    // OBJ_WINDOW (objMode === 2) has an opaque pixel. These pixels follow the layerMask
    // winObjInside instead of outsideEnable.
    let winObjMask: Uint8Array | null = null;
    if (windows && windows.winObjEnabled && oam && objVram) {
      winObjMask = computeWinObjScanline(y, oam, objVram, affineParams);
    }

    // Compute pixel layer mask + blend gate via windows for each scanline.
    // If no window is active → all layers visible, blend everywhere (GBA default).
    // 1:1 GBATEK: if Y1>Y2 (same for X1>X2), the hardware wraps around → window
    // covers [y1, screen_h) ∪ [0, y2). Case of the decomp starter_choose TREECKO
    // (labelLeft = 0*8 - 4 = -4 → u8 wraps to 252, x1=252 > x2=108 → box visible
    // on [0, 108) via wrap). Before: strict y1<y2 → TREECKO box invisible.
    const windowsActive = windows && !windowsAreOff(windows);
    const yInWin0 = windowsActive && windows.win0.enabled && (
      windows.win0.y1 <= windows.win0.y2
        ? (y >= windows.win0.y1 && y < windows.win0.y2)
        : (y >= windows.win0.y1 || y < windows.win0.y2)
    );
    const yInWin1 = windowsActive && windows.win1.enabled && (
      windows.win1.y1 <= windows.win1.y2
        ? (y >= windows.win1.y1 && y < windows.win1.y2)
        : (y >= windows.win1.y1 || y < windows.win1.y2)
    );

    // Compose pixel by pixel + tracking of the top 2 layers per pixel for blend.
    for (let x = 0; x < SCREEN_W; x++) {
      const off = x * 4;
      // Init with backdrop
      let r1 = backdrop[0], g1 = backdrop[1], b1 = backdrop[2];
      let layer1 = LayerId.BD as number;
      let r2 = backdrop[0], g2 = backdrop[1], b2 = backdrop[2];
      let layer2 = LayerId.BD as number;
      // OBJ_BLEND tracking: if layer1 comes from an OBJ_BLEND sprite (objMode===1),
      // GBA forces this sprite as blend target1 regardless of BLDCNT_TGT1.
      // See GBATEK: "Mode 1 = Semi-Transparent OBJ → ignore BLDCNT TGT1, force blend".
      let layer1ObjBlend = false;

      // Determine layer mask + blend gate for this pixel according to windows
      let layerMask = 0x3F;       // 0x3F = all layers visible
      let blendAllowed = true;    // may apply the blend
      if (windowsActive) {
        // 1:1 GBATEK wrap-around X1>X2 → window covers [x1, screen_w) ∪ [0, x2).
        const xInWin0 = yInWin0 && (
          windows.win0.x1 <= windows.win0.x2
            ? (x >= windows.win0.x1 && x < windows.win0.x2)
            : (x >= windows.win0.x1 || x < windows.win0.x2)
        );
        const xInWin1 = yInWin1 && (
          windows.win1.x1 <= windows.win1.x2
            ? (x >= windows.win1.x1 && x < windows.win1.x2)
            : (x >= windows.win1.x1 || x < windows.win1.x2)
        );
        const xInWinObj = winObjMask && winObjMask[x] !== 0;
        // Priority: WIN0 > WIN1 > WINOBJ > WINOUT
        if (xInWin0) {
          layerMask = windows.win0Inside;
          blendAllowed = windows.win0BlendEnable;
        } else if (xInWin1) {
          layerMask = windows.win1Inside;
          blendAllowed = windows.win1BlendEnable;
        } else if (xInWinObj) {
          layerMask = windows.winObjInside;
          blendAllowed = windows.winObjBlendEnable;
        } else {
          layerMask = windows.outsideEnable;
          blendAllowed = windows.outsideBlendEnable;
        }
      }

      // For each priority from 3 → 0 (3 = back)
      for (let pri = 3; pri >= 0; pri--) {
        for (const bgIdx of sortedBgs) {
          if (bgs[bgIdx].config.priority !== pri) continue;
          // Skip if the layer is not enabled by the window
          if ((layerMask & (1 << bgIdx)) === 0) continue;
          const sl = scanlineBufs[bgIdx];
          const a = sl[off + 3];
          if (a > 0) {
            r2 = r1; g2 = g1; b2 = b1; layer2 = layer1;
            r1 = sl[off]; g1 = sl[off + 1]; b1 = sl[off + 2];
            layer1 = bgIdx; // 0..3 = LayerId.BG0..BG3
          }
        }
        if (oam && objVram && (layerMask & (1 << LayerId.OBJ))) {
          const obSl = oamPriorityBufs[pri];
          const a = obSl[off + 3];
          if (a > 0) {
            r2 = r1; g2 = g1; b2 = b1; layer2 = layer1;
            r1 = obSl[off]; g1 = obSl[off + 1]; b1 = obSl[off + 2];
            layer1 = LayerId.OBJ;
            // a === 128: OBJ_BLEND sprite (Semi-Transparent) — forces target1
            layer1ObjBlend = a === 128;
          }
        }
      }

      // Apply blend according to mode (gated by windows.blendAllowed) — EXCEPT the OBJ
      // Semi-Transparent (objMode=1): on hardware it forces the alpha blend even
      // in a window region with bit 5 (special effects) off. Reference:
      // the real PokéNav option zoom = a SMOOTH fade while WIN0 (glow) only covers
      // the base box and WINOUT=0x1F (effects off outside) — checked vs
      // the cartridge (user 2026-07-16); before this fix, the zoomed sprite rendered
      // opaque outside the box (slices) and faded inside it (ghost).
      let r = r1, g = g1, b = b1;
      if (blend && (blendAllowed || layer1ObjBlend)) {
        const top1Mask = 1 << layer1;
        // OBJ_BLEND: Semi-Transparent sprite forces alpha blend in target1
        // REGARDLESS of blend.mode + BLDCNT_TGT1. GBATEK: "Mode 1 OBJ
        // ignores BLDCNT — performs alpha blending using BLDALPHA's evA/evB
        // with itself as target1 and the next-down layer as target2 (if it
        // matches BLDCNT_TGT2)."
        if (layer1ObjBlend) {
          const top2Mask = 1 << layer2;
          if (blend.target2 & top2Mask) {
            const a1w = Math.min(blend.alpha1, 16) / 16;
            const a2w = Math.min(blend.alpha2, 16) / 16;
            r = r1 * a1w + r2 * a2w;
            g = g1 * a1w + g2 * a2w;
            b = b1 * a1w + b2 * a2w;
          }
        } else if (blend.mode > 0 && (blend.target1 & top1Mask)) {
          if (blend.mode === 2) {
            // Brightness inc: pixel + (white - pixel) × (BLDY/16).
            // Clamp EVY ≤ 16 (1:1 GBATEK: BLDY bits 0-4 valid 0..16, 17..31
            // behave like 16 = full white). runtime writes `value & 0x1F`
            // (0..31) → without this clamp, w > 1 would over-brighten (partially saved
            // by Uint8ClampedArray but wrong on the non-saturated components).
            const w = Math.min(blend.brightness, 16) / 16;
            r = r1 + (255 - r1) * w;
            g = g1 + (255 - g1) * w;
            b = b1 + (255 - b1) * w;
          } else if (blend.mode === 3) {
            // Brightness dec: pixel × (1 - BLDY/16). Clamp EVY ≤ 16 (same as GBATEK).
            const w = 1 - Math.min(blend.brightness, 16) / 16;
            r = r1 * w;
            g = g1 * w;
            b = b1 * w;
          } else if (blend.mode === 1) {
            // Alpha blend: requires that top2 is in target2
            const top2Mask = 1 << layer2;
            if (blend.target2 & top2Mask) {
              const a1w = Math.min(blend.alpha1, 16) / 16;
              const a2w = Math.min(blend.alpha2, 16) / 16;
              r = r1 * a1w + r2 * a2w;
              g = g1 * a1w + g2 * a2w;
              b = b1 * a1w + b2 * a2w;
            }
          }
        }
      }

      const fbOff = (y * SCREEN_W + x) * 4;
      frameBuffer[fbOff] = r;
      frameBuffer[fbOff + 1] = g;
      frameBuffer[fbOff + 2] = b;
      frameBuffer[fbOff + 3] = 255;
    }
  }
}

/**
 * Render OAM sprites for a given scanline into the 4 priority buffers.
 * For each visible sprite touching this scanline, decodes the relevant tiles
 * and writes the non-transparent pixels to the matching priority buf.
 *
 * OBJ char data layout: 1D mapping (DISPCNT bit 6 = 1, the most common).
 * In 1D mapping, the tiles of a multi-tile sprite are consecutive in memory.
 *
 * If several sprites overlap at the same priority, the sprite with
 * the SMALLEST OAM index wins (1:1 GBA).
 */
// Current OBJ mosaic (REG_MOSAIC objH/objV), set by composeFrame before the OAM rendering.
// Applied PER SPRITE in renderOamSpriteNormal (only sprites with oam.mosaic=1) — 1:1 HW GBA.
let _objMosH = 0, _objMosV = 0;
function renderOamScanline(
  scanline: number,
  oam: ReadonlyArray<OamEntry>,
  objVram: Uint8Array,
  palette: PaletteBanks,
  priorityBufs: Uint8ClampedArray[],
  affineParams?: ReadonlyArray<AffineMatrix>,
): void {
  // Iterate sprites in y-ascending order (= sorted in composeFrame).
  // Last write wins → highest y appears on top (= correct depth for
  // overworld where lower-on-screen NPCs are in front of higher ones).
  for (const i of _oamSortedIndices) {
    const sprite = oam[i];
    if (!sprite.visible) continue;
    if (sprite.affineMode === 2) continue; // HIDE
    // OBJ_WINDOW (objMode === 2) does NOT draw colored pixels. These sprites
    // only define the WINOBJ area (= alpha mask for the BG layers).
    // 1:1 GBATEK : "Object mode 2 = OBJ Window. Pixels are not displayed".
    // computeWinObjScanline already uses them separately for the winObjMask.
    // Without this skip, e.g. the title screen shine sprites rendered as white
    // visible instead of serving as an invisible mask.
    if (sprite.objMode === 2) continue;

    const [wTiles, hTiles] = OAM_SIZES[sprite.shape][sprite.size];
    const wPx = wTiles * 8;
    const hPx = hTiles * 8;

    // Affine modes 1 (NORMAL_AFFINE) or 3 (DOUBLE_AFFINE)
    if (sprite.affineMode === 1 || sprite.affineMode === 3) {
      if (!affineParams) continue;
      renderOamSpriteAffine(scanline, sprite, wPx, hPx, objVram, palette, priorityBufs, affineParams);
      continue;
    }

    // Mode 0 (NORMAL — non-affine)
    renderOamSpriteNormal(scanline, sprite, wPx, hPx, objVram, palette, priorityBufs);
  }
}

/** Render OAM sprite NORMAL (non-affine) on a scanline. */
function renderOamSpriteNormal(
  scanline: number,
  sprite: OamEntry,
  wPx: number,
  hPx: number,
  objVram: Uint8Array,
  palette: PaletteBanks,
  priorityBufs: Uint8ClampedArray[],
): void {
  // 1:1 HW GBA: the OAM y is an 8-bit UNSIGNED field. The hardware truncates the
  // position to [0,255] then draws the scanline if `(scanline - objY) & 0xFF < height`.
  // Consequence: a sprite whose bottom exceeds 256 REAPPEARS at the top of the screen
  // (TOP-WRAP) — this is what makes the continuous weather fields (ash/fog/snow
  // that scroll and loop; see field_weather_effect.c UpdateAshSprite y=coordOffsetY
  // +tOffsetY unbounded). Sprites at NEGATIVE y stay 1:1: oam.y=-46 → objY=210,
  // (scanline-210)&0xFF = scanline+46 → identical to the old `scanline-(-46)` (water
  // drops at oam.y=-46 unchanged). The only new thing: y≥160 (positive) which loops again.
  const objY = (sprite.y | 0) & 0xFF;
  const localY = (scanline - objY) & 0xFF;
  if (localY >= hPx) return;

  const wTiles = wPx / 8;

  // OAM X = 9-bit (0-511) on the HW GBA side → horizontal wrap-around (symmetric to the
  // 8-bit Y wrap above, objY & 0xFF). Without that, a sprite that drifts far to the
  // left (WEATHER_SUNNY_CLOUDS clouds: `sprite->x--` unbounded) stays off
  // screen instead of reappearing on the right → "passes once" instead
  // of continuously. Sprites in [-256, 511] unchanged (the maths agree).
  const objX = (sprite.x | 0) & 0x1FF;
  // OBJ mosaic: quantizes the sampling coords (relative to the sprite's corner),
  // only if THIS sprite has the mosaic bit — 1:1 GBATEK (REG_MOSAIC objH/objV).
  const mosH = sprite.mosaic ? _objMosH : 0;
  const mLocalY = (sprite.mosaic && _objMosV > 0) ? localY - (localY % (_objMosV + 1)) : localY;
  for (let dx = 0; dx < wPx; dx++) {
    const screenX = (objX + dx) & 0x1FF;
    if (screenX >= SCREEN_W) continue;

    const mdx = mosH > 0 ? dx - (dx % (mosH + 1)) : dx;
    const localX = sprite.flipH ? (wPx - 1 - mdx) : mdx;
    const adjLocalY = sprite.flipV ? (hPx - 1 - mLocalY) : mLocalY;

    const tileX = (localX / 8) | 0;
    const tileY = (adjLocalY / 8) | 0;
    const subX = localX % 8;
    const subY = adjLocalY % 8;

    let tileIdOffset: number;
    if (sprite.paletteMode === 0) {
      tileIdOffset = tileY * wTiles + tileX;
    } else {
      tileIdOffset = (tileY * wTiles + tileX) * 2;
    }
    const finalTileId = sprite.tileId + tileIdOffset;

    // OAM tileNum is in 32-byte units regardless of the BPP (see GBATEK).
    // decodeTile8bpp expects tileId in tile-byte units (= 64 bytes/tile 8bpp).
    // So /2 before decoding in 8bpp. 4bpp unchanged.
    const decodeId = sprite.paletteMode === 0 ? finalTileId : (finalTileId >> 1);
    // PERF: decoded tile cache (= a 16×32 sprite visits the same tile 8 times per
    // scanline = wasteful without a cache). Key = decodeId | paletteMode<<13.
    const cacheKey = decodeId | (sprite.paletteMode << 13);
    let pixels = _oamTileCache.get(cacheKey);
    if (!pixels) {
      pixels = sprite.paletteMode === 0
        ? decodeTile4bpp(objVram, decodeId, false, false)
        : decodeTile8bpp(objVram, decodeId, false, false);
      _oamTileCache.set(cacheKey, pixels);
    }
    const colorIdx = pixels[subY * 8 + subX];
    if (colorIdx === 0) continue;  // transparent

    // ⚠️ FIX session: truncate screenX (sprite.x can be fractional via
    // sprite.x2 or affine anim), GBA hardware OBJ does not support sub-pixel
    // → all writes must land on an integer pixel boundary. Without
    // truncation, off = 73.25*4 = 293 = G channel of pixel 73 → writes the
    // R pixel at offset G/B/A → corrupts G,B,A AND R-of-next-pixel. Visually
    // sprite invisible / colors mixed (= Lotad release audit bug: sprite
    // 64×64 affine with oam.x=73.25 rendered nothing).
    const off = (screenX | 0) * 4;
    const buf = priorityBufs[sprite.priority];
    // Hot path: write RGB directly (= avoids array alloc via getObjRgba).
    palette.writeObjRgbaTo(sprite.paletteBank, colorIdx, sprite.paletteMode, buf, off);
    // Encode objMode in the alpha channel:
    //   255 = OBJ_NORMAL (objMode 0)
    //   128 = OBJ_BLEND  (objMode 1, GBA Semi-Transparent — force blend target1)
    // The compositor reads `a === 128` to add OBJ to the implicit blend.target1.
    buf[off + 3] = sprite.objMode === 1 ? 128 : 255;
  }
}

/** Render OAM sprite AFFINE (mode 1 or 3) on a scanline.
 *  Mode 1 (NORMAL_AFFINE): bounding box = normal wPx × hPx
 *  Mode 3 (DOUBLE_AFFINE): bounding box = 2× wPx × 2× hPx (rotation preserved)
 *
 *  For each screen pixel in the bounding box, we apply the affine matrix
 *  (inverse transform) to find the source pixel in the sprite's texture.
 *  If the source coord is in [0, wPx) × [0, hPx), we look up the pixel; otherwise
 *  a transparent pixel (the rotation may overshoot).
 */
function renderOamSpriteAffine(
  scanline: number,
  sprite: OamEntry,
  wPx: number,
  hPx: number,
  objVram: Uint8Array,
  palette: PaletteBanks,
  priorityBufs: Uint8ClampedArray[],
  affineParams: ReadonlyArray<AffineMatrix>,
): void {
  const isDouble = sprite.affineMode === 3;
  const bboxW = isDouble ? wPx * 2 : wPx;
  const bboxH = isDouble ? hPx * 2 : hPx;

  // Y position: top of the bbox (the sprite is centered in the bbox in DOUBLE mode)
  // NB: the 8-bit OAM y TOP-WRAP (see renderOamSpriteNormal) is NOT modeled here —
  // no current affine sprite scrolls past 256 (weather = non-affine, battle mons
  // = centered on screen). We keep the full signed y (preserves the sub-pixel
  // of the affine anims). To add if a wrapping affine sprite appears.
  const bboxYTop = sprite.y;
  const localBboxY = scanline - bboxYTop;
  if (localBboxY < 0 || localBboxY >= bboxH) return;

  // Loud guard (Rule 3): an unallocated affine matrix slot was
  // MASKED by the silent identity fallback (hid the PokéNav zoom bug:
  // affineParamIndex pointing at an empty slot). We keep the fallback (rendering
  // unchanged) but we SHOUT once per slot/frame.
  let matrix = affineParams[sprite.affineParamIndex];
  if (!matrix) {
    if (!_missingAffineSlots.has(sprite.affineParamIndex)) {
      _missingAffineSlots.add(sprite.affineParamIndex);
      console.error(
        `[compositor] renderOamSpriteAffine: affine matrix slot ${sprite.affineParamIndex} NOT allocated `
        + `(sprite tileId=${sprite.tileId}, ${wPx}x${hPx}) — identity fallback. `
        + `Check InitSpriteAffineAnim / AllocOamMatrix upstream.`,
      );
    }
    matrix = { pa: 256, pb: 0, pc: 0, pd: 256 };
  }
  const wTiles = wPx / 8;

  // Center of the bounding box (= center of the sprite in the bbox)
  const cxBbox = bboxW / 2;
  const cyBbox = bboxH / 2;
  // Source center: half of the texture
  const cxTex = wPx / 2;
  const cyTex = hPx / 2;

  // relY screen → relY texture via matrix (constant for this scanline)
  const relY = localBboxY - cyBbox;

  for (let dx = 0; dx < bboxW; dx++) {
    const screenX = sprite.x + dx;
    if (screenX < 0 || screenX >= SCREEN_W) continue;

    const relX = dx - cxBbox;

    // Apply affine matrix : (texX, texY) = matrix × (relX, relY) + (cxTex, cyTex)
    // matrix is 8.8 fixed → divide by 256
    const texX = ((matrix.pa * relX + matrix.pb * relY) >> 8) + cxTex;
    const texY = ((matrix.pc * relX + matrix.pd * relY) >> 8) + cyTex;

    if (texX < 0 || texX >= wPx || texY < 0 || texY >= hPx) continue;

    const tileX = (texX / 8) | 0;
    const tileY = (texY / 8) | 0;
    const subX = texX % 8;
    const subY = texY % 8;

    let tileIdOffset: number;
    if (sprite.paletteMode === 0) {
      tileIdOffset = tileY * wTiles + tileX;
    } else {
      tileIdOffset = (tileY * wTiles + tileX) * 2;
    }
    const finalTileId = sprite.tileId + tileIdOffset;

    // OAM tileNum is in 32-byte units regardless of the BPP (see GBATEK).
    // decodeTile8bpp expects tileId in tile-byte units (= 64 bytes/tile 8bpp).
    // So /2 before decoding in 8bpp. 4bpp unchanged.
    const decodeId = sprite.paletteMode === 0 ? finalTileId : (finalTileId >> 1);
    // PERF: decoded tile cache (= shared with renderOamSpriteNormal).
    const cacheKey = decodeId | (sprite.paletteMode << 13);
    let pixels = _oamTileCache.get(cacheKey);
    if (!pixels) {
      pixels = sprite.paletteMode === 0
        ? decodeTile4bpp(objVram, decodeId, false, false)
        : decodeTile8bpp(objVram, decodeId, false, false);
      _oamTileCache.set(cacheKey, pixels);
    }
    const colorIdx = pixels[subY * 8 + subX];
    if (colorIdx === 0) continue;  // transparent

    // ⚠️ FIX session: see renderOamSpriteNormal — truncate screenX to
    // avoid writes at wrong byte offsets when sprite.x is fractional.
    const off = (screenX | 0) * 4;
    const buf = priorityBufs[sprite.priority];
    palette.writeObjRgbaTo(sprite.paletteBank, colorIdx, sprite.paletteMode, buf, off);
    // OBJ_BLEND encoding (see renderOamSpriteNormal) : 128 = semi-transparent.
    buf[off + 3] = sprite.objMode === 1 ? 128 : 255;
  }
}

// ─── Helpers : mosaic + WINOBJ ──────────────────────────────────────────────

/** Apply horizontal mosaic on an RGBA scanline: repeats the pixel at x = i × (factor+1)
 *  over the next `factor` pixels. Horizontal pixelation effect. */
function applyMosaicHorizontal(scanline: Uint8ClampedArray, factor: number): void {
  if (factor <= 0) return;
  const blockSize = factor + 1;
  for (let xBlock = 0; xBlock < SCREEN_W; xBlock += blockSize) {
    const srcOff = xBlock * 4;
    for (let dx = 1; dx < blockSize && xBlock + dx < SCREEN_W; dx++) {
      const dstOff = (xBlock + dx) * 4;
      scanline[dstOff]     = scanline[srcOff];
      scanline[dstOff + 1] = scanline[srcOff + 1];
      scanline[dstOff + 2] = scanline[srcOff + 2];
      scanline[dstOff + 3] = scanline[srcOff + 3];
    }
  }
}

/** Compute WINOBJ scanline mask: for each pixel x on the scanline `scanline`,
 *  returns 1 if an OBJ_WINDOW sprite (objMode === 2) has an OPAQUE pixel at this
 *  position, 0 otherwise. These sprites are NOT rendered visually, just a
 *  window area for the other layers. */
function computeWinObjScanline(
  scanline: number,
  oam: ReadonlyArray<OamEntry>,
  objVram: Uint8Array,
  affineParams?: ReadonlyArray<AffineMatrix>,
): Uint8Array {
  const mask = new Uint8Array(SCREEN_W);
  for (const sprite of oam) {
    if (!sprite.visible) continue;
    if (sprite.affineMode === 2) continue;
    if (sprite.objMode !== 2) continue;

    const [wTiles, hTiles] = OAM_SIZES[sprite.shape][sprite.size];
    const wPx = wTiles * 8;
    const hPx = hTiles * 8;

    // Sprites OBJ_WINDOW AFFINE (mode 1/3 — ex. spotlight Encore/Flatter) :
    // same inverse transform as renderOamSpriteAffine, but we write the MASK.
    if (sprite.affineMode === 1 || sprite.affineMode === 3) {
      if (!affineParams) continue;
      const isDouble = sprite.affineMode === 3;
      const bboxW = isDouble ? wPx * 2 : wPx;
      const bboxH = isDouble ? hPx * 2 : hPx;
      const localBboxY = scanline - sprite.y;
      if (localBboxY < 0 || localBboxY >= bboxH) continue;
      const matrix = affineParams[sprite.affineParamIndex] ?? { pa: 256, pb: 0, pc: 0, pd: 256 };
      const cxBbox = bboxW / 2, cyBbox = bboxH / 2;
      const cxTex = wPx / 2, cyTex = hPx / 2;
      const relY = localBboxY - cyBbox;
      for (let dx = 0; dx < bboxW; dx++) {
        const screenX = sprite.x + dx;
        if (screenX < 0 || screenX >= SCREEN_W) continue;
        if (mask[screenX]) continue;
        const relX = dx - cxBbox;
        const texX = ((matrix.pa * relX + matrix.pb * relY) >> 8) + cxTex;
        const texY = ((matrix.pc * relX + matrix.pd * relY) >> 8) + cyTex;
        if (texX < 0 || texX >= wPx || texY < 0 || texY >= hPx) continue;
        const tileX = (texX / 8) | 0, tileY = (texY / 8) | 0;
        const subX = texX % 8, subY = texY % 8;
        const tileIdOffset = sprite.paletteMode === 0
          ? tileY * wTiles + tileX
          : (tileY * wTiles + tileX) * 2;
        const finalTileId = sprite.tileId + tileIdOffset;
        const decodeId = sprite.paletteMode === 0 ? finalTileId : (finalTileId >> 1);
        const pixels = sprite.paletteMode === 0
          ? decodeTile4bpp(objVram, decodeId, false, false)
          : decodeTile8bpp(objVram, decodeId, false, false);
        if (pixels[subY * 8 + subX] === 0) continue;
        mask[(screenX | 0)] = 1;
      }
      continue;
    }

    const localY = scanline - sprite.y;
    if (localY < 0 || localY >= hPx) continue;

    for (let dx = 0; dx < wPx; dx++) {
      const screenX = sprite.x + dx;
      if (screenX < 0 || screenX >= SCREEN_W) continue;
      if (mask[screenX]) continue;

      const localX = sprite.flipH ? (wPx - 1 - dx) : dx;
      const adjLocalY = sprite.flipV ? (hPx - 1 - localY) : localY;
      const tileX = (localX / 8) | 0;
      const tileY = (adjLocalY / 8) | 0;
      const subX = localX % 8;
      const subY = adjLocalY % 8;
      const tileIdOffset = sprite.paletteMode === 0
        ? tileY * wTiles + tileX
        : (tileY * wTiles + tileX) * 2;
      const finalTileId = sprite.tileId + tileIdOffset;
      // OAM tileNum in 32B units → /2 for 8bpp (= 64B tile-byte units).
      const decodeId = sprite.paletteMode === 0 ? finalTileId : (finalTileId >> 1);
      const pixels = sprite.paletteMode === 0
        ? decodeTile4bpp(objVram, decodeId, false, false)
        : decodeTile8bpp(objVram, decodeId, false, false);
      const colorIdx = pixels[subY * 8 + subX];
      if (colorIdx === 0) continue;
      mask[screenX] = 1;
    }
  }
  return mask;
}
