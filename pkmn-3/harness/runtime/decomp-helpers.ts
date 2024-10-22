/**
 * C runtime helpers of the Pokemon Emerald decomp (Sin/Cos/SetOamMatrix/CalcCenterToCornerVec
 * /CpuCopy16/StartSpriteAffineAnim/DestroySprite/gPlttBufferFaded etc.).
 *
 * Used by the SpriteCB_* + Create*Sprite* bodyC. Lets us transcribe
 * the bodyC C literally into TS without reinventing anything.
 *
 * Sources:
 *   - gSineTable : `decomps/pokeemeraude/src/trig.c` → src/trig.ts (1:1 mirror)
 *   - Q_8_8 / SPRITE_SHAPE / SPRITE_SIZE constants : include/gba/types.h
 *   - SetOamMatrix : src/sprite.c
 *   - CalcCenterToCornerVec : src/sprite.c (adjusts position for the affine bbox)
 *   - StartSpriteAffineAnim : src/sprite.c (loads an affine anim)
 *   - CpuCopy16 : libgcnmultiboot equivalent (= memcpy in practice)
 *   - gPlttBufferFaded/Unfaded : 256+256 entries u16 (BG + OBJ palette buffers)
 */
import { Gba } from '../gba/gba';
import { rgba8ToRgb15 } from '../gba/types';
import { getRuntime } from './decomp-globals';
// Sin/Cos/gSineTable → 1:1 mirror `src/game/trig.ts` (= trig.c). The old `& 0xFF`
// here was EQUIVALENT (periodic table mod 256), not a bug; we consolidate on the
// decomp form (no mask). Re-export = single source, zero duplication.
import { Sin as _trigSin, Cos as _trigCos, gSineTable as _gSineTable } from '../../src/trig';

// ─── Sine/Cosine via gSineTable (Q.8 fixed) — re-export of the trig mirror ───
export const Sin = _trigSin;
export const Cos = _trigCos;
/** Lookup gSineTable (function form, auto-generated callers). 1:1 decomp: the decomp ALWAYS
 *  accesses `gSineTable[(u8)idx]` (256-entry table) — the transpiler sometimes DROPPED the
 *  cast (u8), producing out-of-bounds indices (negative / >255) → `_gSineTable[idx]` = undefined
 *  → NaN that propagates (e.g. intro scene 1 water drop "almost invisible": sine recomputed
 *  each frame with an index above 255 → garbage affine matrices). We restore the
 *  u8 indexing here = equivalent to the systematic (u8) of the decomp (the table IS u8-indexed). */
export function gSineTable(idx: number): number {
  return _gSineTable[idx & 0xFF];
}

// ─── Q.8.8 fixed-point ────────────────────────────────────────────────────────
/** 1:1 decomp Q_8_8_TO_INT(v) = v >> 8 (signed). */
export function Q_8_8_TO_INT(v: number): number {
  return v >> 8;
}

// ─── Affine matrix slots (gba.affineParams[0..31]) ───────────────────────────
/** 1:1 decomp SetOamMatrix(idx, a, b, c, d) (sprite.c:674) — writes into the affine
 *  params slots. ⚠️ 1:1 UNIFIED (batch A4): SIGNED values (s16), NEVER `& 0xFFFF` (the
 *  compositor reads pa/pb/pc/pd as signed — a masked u16 pa<0 would break the rotated/mirrored matrices).
 *  ENGINE impl (param `gba`) consumed by sprite-engine-impl + bag/pokemon_animation/
 *  wallclock/event_object_movement. STRICT mirror of `src/sprite.ts:SetOamMatrix` (via _rt,
 *  for the `./sprite` call-sites). Both must stay signed; no cross-delegation
 *  (TDZ import cycle). */
export function SetOamMatrix(gba: Gba, matrixNum: number, a: number, b: number, c: number, d: number): void {
  if (matrixNum < 0 || matrixNum >= 32) return;
  const m = gba.affineParams[matrixNum];
  m.pa = a;  // SIGNED (s16), no u16 mask.
  m.pb = b;
  m.pc = c;
  m.pd = d;
}

// ─── CalcCenterToCornerVec (affine sprite bbox helper) ───────────────────────
/** 1:1 decomp constants src/include/gba/types.h.
 *  ST_OAM_AFFINE_{OFF,NORMAL,ERASE,DOUBLE}: UNIQUE definition in the leaf file
 *  include/sprite.ts; RE-EXPORTED here for the legacy importers (including the
 *  *-auto.ts files that tsc does not check). Re-export of a zero-import leaf = TDZ-safe. */
export { ST_OAM_AFFINE_OFF, ST_OAM_AFFINE_NORMAL, ST_OAM_AFFINE_ERASE, ST_OAM_AFFINE_DOUBLE } from '../../include/sprite';
export const ST_OAM_AFFINE_ON_MASK = 1;        // bit 0 = affine on
export const ST_OAM_AFFINE_DOUBLE_MASK = 2;    // bit 1 = affine double
export const ST_OAM_OBJ_NORMAL = 0;
export const ST_OAM_OBJ_BLEND = 1;
export const ST_OAM_OBJ_WINDOW = 2;
export const ST_OAM_4BPP = 0;
export const ST_OAM_8BPP = 1;

/** 1:1 decomp src/sprite.c:137 sCenterToCornerVecTable[3][4][2]:
 *  [shape][size] → [centerToCornerVecX, centerToCornerVecY]. U8 but with deliberate
 *  negative values (= -w/2, -h/2 of the sprite, in pixels).
 *  We use the raw values (signed 8-bit read via the Int8Array trick). */
export const sCenterToCornerVecTable: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // shape 0 = square (8x8 / 16x16 / 32x32 / 64x64)
  [[-4, -4], [-8, -8], [-16, -16], [-32, -32]],
  // shape 1 = horizontal rectangle (16x8 / 32x8 / 32x16 / 64x32)
  [[-8, -4], [-16, -4], [-16, -8], [-32, -16]],
  // shape 2 = vertical rectangle (8x16 / 8x32 / 16x32 / 32x64)
  [[-4, -8], [-4, -16], [-8, -16], [-16, -32]],
];

/** 1:1 decomp src/sprite.c:687 CalcCenterToCornerVec:
 *    u8 x = sCenterToCornerVecTable[shape][size][0];
 *    u8 y = sCenterToCornerVecTable[shape][size][1];
 *    if (affineMode & ST_OAM_AFFINE_DOUBLE_MASK) { x *= 2; y *= 2; }
 *    sprite->centerToCornerVecX = x;
 *    sprite->centerToCornerVecY = y;
 *
 *  Stores the offset to apply to the sprite for correct positioning according to
 *  shape/size/affineMode. The decomp uses centerToCornerVecX/Y in BuildOamBuffer
 *  to compute the final OAM position. Our runtime applies this offset in
 *  syncSpritesToOam (= oam.x = sprite.x + sprite.x2 + sprite.centerToCornerVecX).
 */
export function CalcCenterToCornerVec(
  shape: number, size: number, affineMode: number,
): { centerToCornerVecX: number, centerToCornerVecY: number } {
  let [x, y] = sCenterToCornerVecTable[shape & 3]?.[size & 3] ?? [0, 0];
  if (affineMode & ST_OAM_AFFINE_DOUBLE_MASK) {
    x *= 2;
    y *= 2;
  }
  return { centerToCornerVecX: x, centerToCornerVecY: y };
}

// ─── Affine animations (sAffineAnims_X tables) ───────────────────────────────
/** Affine anim state: tracks the current frame of an affine animation for a sprite.
 *  When StartSpriteAffineAnim(sprite, idx) is called, we init this state for the sprite.
 *  Each tick, we advance the frame, accumulate scale/rotation, write to the matrix slot. */
export interface SpriteAffineAnimState {
  /** Name of the sAffineAnims_X table */
  affineAnimsTableName: string;
  /** Index of the active affine anim in the table */
  animIdx: number;
  /** Index of the current frame */
  frameIdx: number;
  /** Frames remaining before moving on to the next frame */
  framesRemaining: number;
  /** Current scale (X and Y) accumulated from the affine frames (= cumulative Q.8.8 values) */
  scaleX: number;
  scaleY: number;
  /** Current rotation (Q.8.8) */
  rotation: number;
  /** Associated affine matrix slot (= sprite.matrixNum, 0-31) */
  matrixNum: number;
  /** True once the anim has finished (END terminator reached, stays on the last frame) */
  ended: boolean;
}

// ─── Palette buffers (gPlttBufferFaded/Unfaded) ──────────────────────────────
/** Wrapper for gPlttBufferFaded[N] = the N-th flat palette entry (BG + OBJ).
 *  1:1 GBA layout: 256 BG colors + 256 OBJ colors = 512 u16.
 *  N < 256 → BG, N >= 256 → OBJ idx (N - 256).
 *  Our gba.palette does not expose the raw buffers, we simulate them via load/get. */
export class PaletteBuffer {
  /** 512 RGB15 entries (256 BG + 256 OBJ). */
  private buffer = new Uint16Array(512);

  constructor(public readonly gba: Gba) {}

  /** Reads an entry (idx 0-511). */
  get(flatIdx: number): number {
    return this.buffer[flatIdx] ?? 0;
  }

  /** Writes an entry (idx 0-511) into the internal buffer only.
   *  ⚠️ 1:1 decomp: LoadPalette + UpdatePaletteFade write into
   *  gPlttBufferFaded. The PLTT register (= compositor-visible palette) is only
   *  updated at VBlank via TransferPlttBuffer. Before this fix, we
   *  propagated IMMEDIATELY to gba.palette → bright flash during the scene
   *  init CB2s (= LoadPalette visible before fade-in start). */
  set(flatIdx: number, rgb15: number): void {
    if (flatIdx < 0 || flatIdx >= 512) return;
    this.buffer[flatIdx] = rgb15;
  }

  /** 1:1 decomp `TransferPlttBuffer` body — copy this buffer → gba.palette
   *  (= equivalent of the DmaCopy16(faded → PLTT) at VBlank). To call from
   *  TransferPlttBuffer (decomp-globals) at every VBlank. */
  flushTo(): void {
    for (let i = 0; i < 256; i++) {
      this.gba.palette.loadBgRange(i, [this.buffer[i]]);
    }
    for (let i = 0; i < 256; i++) {
      this.gba.palette.loadObjRange(i, [this.buffer[256 + i]]);
    }
  }

  /** Bulk write: writes `colors` starting at `dstFlat` (0-511). */
  setRange(dstFlat: number, colors: ArrayLike<number>): void {
    for (let i = 0; i < colors.length; i++) this.set(dstFlat + i, colors[i]);
  }

  /** 1:1 decomp CpuCopy16(src, dst, sizeBytes): copies sizeBytes/2 entries.
   *  src and dst are "addresses" in our buffers — we simplify by passing
   *  a Uint16Array source + a dst flatIdx. */
  cpuCopy16(src: ArrayLike<number>, srcOffset: number, dstFlat: number, count: number): void {
    for (let i = 0; i < count; i++) this.set(dstFlat + i, src[srcOffset + i] ?? 0);
  }
}

/** Helper: resolves the decomp RGB(r, g, b) macro = packs into RGB15. */
import { RGB, RGB_BLACK, RGB_WHITE, RGB_WHITEALPHA } from '../../include/gba/defines';
export { RGB, RGB_BLACK, RGB_WHITE, RGB_WHITEALPHA };
// (defs moved to the leaf include/gba/defines.ts — TDZ hotfix mail.ts, single source)

/** Helper: resolves the _RGB(r, g, b) macro = same as RGB. */
export const _RGB = RGB;

/** RGB_BLACK = 0, RGB_WHITE = 0x7FFF, RGB_WHITEALPHA = 0x8000 | 0x7FFF (special). */

/** Converts an RGBA8 (0-255) → RGB15. */
export const rgba8ToRgb15Helper = rgba8ToRgb15;

// ─── PLTT_SIZE_4BPP / PLTT_SIZE_8BPP / PLTT_SIZEOF / BG_PLTT_ID / OBJ_PLTT_ID ─
/** 1:1 decomp constants. PLTT_SIZE_4BPP = 16 colors × 2 bytes = 32 bytes.
 *  PLTT_SIZEOF(N) = N × 2 bytes. BG_PLTT_ID(N) = N × 16 (indices). */
export { PLTT_SIZE_4BPP } from '../../include/gba/defines';
export const PLTT_SIZE_8BPP = 512;
export function PLTT_SIZEOF(n: number): number { return n * 2; }

/** OBJ_PLTT_ID in gPlttBufferFaded → flatIdx 256 + N×16. */
export function OBJ_PLTT_ID_FADED(n: number): number { return 256 + n * 16; }
export function BG_PLTT_ID_FADED(n: number): number { return n * 16; }

// ─── BG tilemap entry helpers (1:1 decomp gba/defines.h:48-49) ───────────────
/** BG_TILE_H_FLIP(n) = 0x400 + n. Sets the horizontal flip flag + tile index n. */
export function BG_TILE_H_FLIP(n: number): number { return 0x400 + n; }
/** BG_TILE_V_FLIP(n) = 0x800 + n. Sets the vertical flip flag + tile index n. */
export function BG_TILE_V_FLIP(n: number): number { return 0x800 + n; }

// ─── Function-like #define macros from include/gba/io_reg.h ──────────────────
/** 1:1 decomp `#define BLDALPHA_BLEND(t1, t2) (((t2) << 8) | (t1))`. */
export function BLDALPHA_BLEND(t1: number, t2: number): number {
  return ((t2 & 0xFF) << 8) | (t1 & 0xFF);
}
/** 1:1 decomp `#define WIN_RANGE(a, b) (((a) << 8) | (b))`. */
export function WIN_RANGE(a: number, b: number): number {
  return ((a & 0xFF) << 8) | (b & 0xFF);
}
/** 1:1 decomp `#define GET_TRUE_SPRITE_INDEX(i) ((i - ANIM_SPRITES_START))`.
 *  ANIM_SPRITES_START = 10000 (battle anim sprite tag base). */
export const ANIM_SPRITES_START = 10000;
export function GET_TRUE_SPRITE_INDEX(i: number): number { return i - ANIM_SPRITES_START; }

// ─── SPRITE_SHAPE / SPRITE_SIZE constants (extracted from include/gba/types.h) ─
/** Decodes the `SPRITE_SHAPE(WxH)` macro string ("16x32") into a (shape, size) tuple.
 *  Our OAM_DATAS holds a numeric `_sizeWH` → we don't need to decode it. */
export function spriteShapeFromString(s: string): { w: number, h: number } {
  const m = s.match(/SPRITE_SHAPE\((\d+)x(\d+)\)/);
  if (!m) return { w: 8, h: 8 };
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10) };
}

// Re-export audio stub from decomp-globals so auto-generated callbacks can import it.
export { FreeAllSpritePalettes } from './decomp-globals';

/** 1:1 decomp `GetGpuReg(regOffset)` — reads the current value of a GPU register. */
export function GetGpuReg(regOffset: number): number {
  return getRuntime().GetGpuReg(regOffset);
}

/** 1:1 decomp `SetGpuRegBits(regOffset, mask)` — sets bits in a GPU register. */
export function SetGpuRegBits(regOffset: number, mask: number): void {
  const rt = getRuntime();
  rt.SetGpuReg(regOffset, rt.GetGpuReg(regOffset) | mask);
}

/** 1:1 decomp `ClearGpuRegBits(regOffset, mask)` — clears bits in a GPU register. */
export function ClearGpuRegBits(regOffset: number, mask: number): void {
  const rt = getRuntime();
  rt.SetGpuReg(regOffset, rt.GetGpuReg(regOffset) & ~mask);
}

/** 1:1 decomp `EnableInterrupts(mask)` — stub (no IRQ emulation). */
export function EnableInterrupts(_mask: number): void {
  // no-op stub
}

/** 1:1 decomp `DisableInterrupts(mask)` — stub. */
export function DisableInterrupts(_mask: number): void {
  // no-op stub
}
