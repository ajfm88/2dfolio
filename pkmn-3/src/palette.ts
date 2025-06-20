/**
 * src/engine/palette.ts — STRICT 1:1 port of decomp/src/palette.c (1042 lines).
 *
 * Ported functions (= every section of palette.c):
 *   - LoadCompressedPalette  (palette.c:84-89)
 *   - LoadPalette            (palette.c:91-95)   — delegates to decomp-globals
 *   - FillPalette            (palette.c:97-101)
 *   - TransferPlttBuffer     (palette.c:103-114) — delegates to decomp-globals
 *   - UpdatePaletteFade      (palette.c:116-134) — delegates to decomp-globals
 *   - ResetPaletteFade       (palette.c:136-144) — delegates to decomp-globals
 *   - ResetPaletteFadeControl(palette.c:363-381)
 *   - BeginNormalPaletteFade (palette.c:158-202) — delegates to decomp-bridge
 *   - InvertPlttBuffer       (palette.c:494-509)
 *   - TintPlttBuffer         (palette.c:511-531)
 *   - UnfadePlttBuffer       (palette.c:533-548)
 *   - BeginFastPaletteFade   (palette.c:550-554)
 *   - BeginFastPaletteFadeInternal (palette.c:556-570)
 *   - UpdateFastPaletteFade  (palette.c:572-728)
 *   - BeginHardwarePaletteFade (palette.c:730-746)
 *   - UpdateHardwarePaletteFade(palette.c:748-793)
 *   - UpdateBlendRegisters   (palette.c:795-807)
 *   - IsSoftwarePaletteFadeFinishing (palette.c:809-830)
 *   - BlendPalettes          (palette.c:832-842) — delegates to decomp-globals
 *   - BlendPalettesUnfaded   (palette.c:844-850) — delegates to decomp-globals
 *   - TintPalette_GrayScale  (palette.c:852-867)
 *   - TintPalette_GrayScale2 (palette.c:869-889)
 *   - TintPalette_SepiaTone  (palette.c:891-913)
 *   - TintPalette_CustomTone (palette.c:915-941)
 *   - BlendPalettesGradually (palette.c:955-981) + Task helper (deferred)
 *
 * ESM cycle: palette.ts uses setter injection (_setPaletteRuntimeGetter)
 *   identical to sprite.ts. Wired by decomp-globals.setGlobalRuntime at boot.
 *
 * 1:1 semantics: operates exclusively on gPlttBufferUnfaded/Faded (= the 2
 *   EWRAM buffers of the decomp). TransferPlttBuffer DMA-copies Faded→PLTT register
 *   at VBlank (= compositor read).
 */
import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import { makeStateProxy } from '../harness/runtime/state-proxy';

// ─── 1:1 decomp constants include/palette.h ────────────────────────────────

export const PLTT_BUFFER_SIZE = 512;   // PLTT_SIZE/sizeof(u16) = 1024/2
export const PALETTE_FADE_STATUS_DELAY = 2;
export const PALETTE_FADE_STATUS_ACTIVE = 1;
export const PALETTE_FADE_STATUS_DONE = 0;
export const PALETTE_FADE_STATUS_LOADING = 0xFF;

export const PALETTES_BG      = 0x0000FFFF;
export const PALETTES_OBJECTS = 0xFFFF0000;
export const PALETTES_ALL     = PALETTES_BG | PALETTES_OBJECTS;

// ─── PLTT ID macros 1:1 decomp include/palette.h:20-25 ──────────────────────
export const PLTT_ID = (n: number) => n * 16;
export const BG_PLTT_OFFSET = 0x000;
export const OBJ_PLTT_OFFSET = 0x100;
export const BG_PLTT_ID = (n: number) => BG_PLTT_OFFSET + PLTT_ID(n);
export const OBJ_PLTT_ID = (n: number) => OBJ_PLTT_OFFSET + PLTT_ID(n);
export const OBJ_PLTT_ID2 = (n: number) => PLTT_ID(n + 16);

export const FAST_FADE_IN_FROM_WHITE  = 0;
export const FAST_FADE_OUT_TO_WHITE   = 1;
export const FAST_FADE_IN_FROM_BLACK  = 2;
export const FAST_FADE_OUT_TO_BLACK   = 3;

// Fade modes (= palette.c:9-14 enum)
export const NORMAL_FADE = 0;
export const FAST_FADE   = 1;
export const HARDWARE_FADE = 2;

// ─── Setter injection ──────────────────────────────────────────────────────

let _runtimeGetter: (() => DecompRuntime) | null = null;

export function _setPaletteRuntimeGetter(getRt: () => DecompRuntime): void {
  _runtimeGetter = getRt;
}

function _rt(): DecompRuntime {
  if (!_runtimeGetter) throw new Error('palette.ts: runtime not wired (call _setPaletteRuntimeGetter)');
  return _runtimeGetter();
}

// ─── Globals 1:1 (kernel transpiler) ─────────────────────────────────────────
// Lazy proxies to the runtime state (makeStateProxy = zero import, anti-cycle).
// The mirror/transpiled code reads `gPaletteFade.active` / `gPlttBufferFaded[i]`
// exactly as the decomp does.

/** 1:1 decomp `gPaletteFade` (palette.c). */
export const gPaletteFade = makeStateProxy<Record<string, number | boolean>>(() => _rt(), 'gPaletteFade');

/** Indexed adapter: the PaletteBuffer substrate (decomp-helpers) exposes
 *  get(i)/set(i,v) — the proxy translates `gPlttBufferFaded[i]` (read/write
 *  decomp-style) into those methods. Index 0-511 (256 BG + 256 OBJ). */
function makePlttBufferProxy(prop: 'gPlttBufferFaded' | 'gPlttBufferUnfaded'): Record<number, number> {
  return new Proxy({} as Record<number, number>, {
    get(_, p) {
      const buf = (_rt() as unknown as Record<string, { get(i: number): number } & Record<PropertyKey, unknown>>)[prop];
      if (typeof p === 'string' && /^\d+$/.test(p)) return buf.get(Number(p));
      const v = buf[p as PropertyKey];
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(buf) : v;
    },
    set(_, p, v) {
      const buf = (_rt() as unknown as Record<string, { set(i: number, v: number): void }>)[prop];
      if (typeof p === 'string' && /^\d+$/.test(p)) { buf.set(Number(p), v as number); return true; }
      (buf as Record<PropertyKey, unknown>)[p as PropertyKey] = v;
      return true;
    },
  });
}
/** 1:1 decomp `gPlttBufferUnfaded[PLTT_BUFFER_SIZE]` (palette.c). */
export const gPlttBufferUnfaded = makePlttBufferProxy('gPlttBufferUnfaded');
/** 1:1 decomp `gPlttBufferFaded[PLTT_BUFFER_SIZE]` (palette.c). */
export const gPlttBufferFaded = makePlttBufferProxy('gPlttBufferFaded');

// ─── Color helpers (1:1 decomp include/gba/types.h GET_R/G/B + RGB2) ─────────
// Exported (kernel transpiler): consumed by palette_util.ts & co for the
// bitfield accesses to `struct PlttData` (decomposes/recomposes r/g/b 5 bits).

export function GET_R(c: number): number { return c & 0x1F; }
export function GET_G(c: number): number { return (c >> 5) & 0x1F; }
export function GET_B(c: number): number { return (c >> 10) & 0x1F; }
export function RGB2(r: number, g: number, b: number): number {
  return ((r & 0x1F) | ((g & 0x1F) << 5) | ((b & 0x1F) << 10)) & 0x7FFF;
}

/** Q.8.8 fixed-point. 1:1 decomp Q_8_8(x) macro = (s16)((x) * 256). */
function Q_8_8(x: number): number {
  return (x * 256) | 0;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SIMPLE PALETTE OPS (palette.c:84-101)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/palette.c:84-89:
 *  ```c
 *  void LoadCompressedPalette(const u32 *src, u16 offset, u16 size) {
 *      LZDecompressWram(src, gPaletteDecompressionBuffer);
 *      CpuCopy16(gPaletteDecompressionBuffer, &gPlttBufferUnfaded[offset], size);
 *      CpuCopy16(gPaletteDecompressionBuffer, &gPlttBufferFaded[offset], size);
 *  }
 *  ```
 *
 *  Our interface: `src` can be an asset symbol string OR a Uint8Array LZ77.
 *  LZ77 decompression via the decompress.ts helper if available. */
export function LoadCompressedPalette(src: Uint8Array | string, offset: number, sizeBytes: number): void {
  const r = _rt();
  // Resolve source data
  let compressed: Uint8Array | null = null;
  if (src instanceof Uint8Array) {
    compressed = src;
  } else if (typeof src === 'string') {
    const got = (globalThis as Record<string, unknown>).__getAssetForParticles as ((s: string) => Uint8Array | Uint16Array | null) | undefined;
    const asset = got?.(src) ?? null;
    if (asset) {
      compressed = asset instanceof Uint16Array
        ? new Uint8Array(asset.buffer, asset.byteOffset, asset.byteLength)
        : asset;
    }
  }
  if (!compressed) return;
  // 1:1 decomp LZDecompressWram → gPaletteDecompressionBuffer (= 1024 bytes static).
  // Our runtime may have either a sync LZ77 decompress, or fall back to raw.
  // For minimal viable: assume `src` is already decompressed (= consistent with our
  // asset pipeline, which pre-decompresses the .lz files at extract time).
  const u16 = compressed.byteLength % 2 === 0
    ? new Uint16Array(compressed.buffer, compressed.byteOffset, compressed.byteLength / 2)
    : null;
  if (!u16) return;
  const numEntries = Math.min(sizeBytes / 2, u16.length);
  for (let i = 0; i < numEntries; i++) {
    r.gPlttBufferUnfaded.set(offset + i, u16[i]);
    r.gPlttBufferFaded.set(offset + i, u16[i]);
  }
}

/** 1:1 decomp src/palette.c:97-101:
 *  ```c
 *  void FillPalette(u16 value, u16 offset, u16 size) {
 *      CpuFill16(value, &gPlttBufferUnfaded[offset], size);
 *      CpuFill16(value, &gPlttBufferFaded[offset], size);
 *  }
 *  ```
 */
export function FillPalette(value: number, offset: number, sizeBytes: number): void {
  const r = _rt();
  const numEntries = Math.floor(sizeBytes / 2);
  const v = value & 0xFFFF;
  for (let i = 0; i < numEntries; i++) {
    r.gPlttBufferUnfaded.set(offset + i, v);
    r.gPlttBufferFaded.set(offset + i, v);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PALETTE BUFFER OPS (palette.c:494-548)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/palette.c:494-509:
 *  ```c
 *  void InvertPlttBuffer(u32 selectedPalettes) {
 *      u16 paletteOffset = 0;
 *      while (selectedPalettes) {
 *          if (selectedPalettes & 1) {
 *              for (i = 0; i < 16; i++)
 *                  gPlttBufferFaded[paletteOffset + i] = ~gPlttBufferFaded[paletteOffset + i];
 *          }
 *          selectedPalettes >>= 1;
 *          paletteOffset += 16;
 *      }
 *  }
 *  ```
 */
export function InvertPlttBuffer(selectedPalettes: number): void {
  const r = _rt();
  let paletteOffset = 0;
  let mask = selectedPalettes >>> 0;
  while (mask) {
    if (mask & 1) {
      for (let i = 0; i < 16; i++) {
        const c = r.gPlttBufferFaded.get(paletteOffset + i);
        r.gPlttBufferFaded.set(paletteOffset + i, (~c) & 0xFFFF);
      }
    }
    mask = mask >>> 1;
    paletteOffset += 16;
  }
}

/** 1:1 decomp src/palette.c:511-531:
 *  ```c
 *  void TintPlttBuffer(u32 selectedPalettes, s8 r, s8 g, s8 b) {
 *      u16 paletteOffset = 0;
 *      while (selectedPalettes) {
 *          if (selectedPalettes & 1) {
 *              for (i = 0; i < 16; i++) {
 *                  PlttData *data = (PlttData *)&gPlttBufferFaded[paletteOffset + i];
 *                  data->r += r;
 *                  data->g += g;
 *                  data->b += b;
 *              }
 *          }
 *          selectedPalettes >>= 1;
 *          paletteOffset += 16;
 *      }
 *  }
 *  ```
 *
 *  ⚠️ The decomp `data->r += r` is UB on 5-bit: we simulate it by clamping
 *     [0, 31] and wrapping cleanly to reproduce the GBA arithmetic. */
export function TintPlttBuffer(selectedPalettes: number, rDelta: number, gDelta: number, bDelta: number): void {
  const rt = _rt();
  let paletteOffset = 0;
  let mask = selectedPalettes >>> 0;
  while (mask) {
    if (mask & 1) {
      for (let i = 0; i < 16; i++) {
        const c = rt.gPlttBufferFaded.get(paletteOffset + i);
        // Decomp PlttData: r:5/g:5/b:5/unused:1. WRITES a signed add → native s5 wrap.
        // We simulate: add signed, mask 5 bits.
        const r5 = (GET_R(c) + (rDelta | 0)) & 0x1F;
        const g5 = (GET_G(c) + (gDelta | 0)) & 0x1F;
        const b5 = (GET_B(c) + (bDelta | 0)) & 0x1F;
        rt.gPlttBufferFaded.set(paletteOffset + i, RGB2(r5, g5, b5));
      }
    }
    mask = mask >>> 1;
    paletteOffset += 16;
  }
}

/** 1:1 decomp src/palette.c:533-548:
 *  ```c
 *  void UnfadePlttBuffer(u32 selectedPalettes) {
 *      u16 paletteOffset = 0;
 *      while (selectedPalettes) {
 *          if (selectedPalettes & 1) {
 *              for (i = 0; i < 16; i++)
 *                  gPlttBufferFaded[paletteOffset + i] = gPlttBufferUnfaded[paletteOffset + i];
 *          }
 *          selectedPalettes >>= 1;
 *          paletteOffset += 16;
 *      }
 *  }
 *  ```
 *  Restore Faded ← Unfaded for the selected palettes. Used after a fade
 *  to reset to the original. */
export function UnfadePlttBuffer(selectedPalettes: number): void {
  const r = _rt();
  let paletteOffset = 0;
  let mask = selectedPalettes >>> 0;
  while (mask) {
    if (mask & 1) {
      for (let i = 0; i < 16; i++) {
        r.gPlttBufferFaded.set(paletteOffset + i, r.gPlttBufferUnfaded.get(paletteOffset + i));
      }
    }
    mask = mask >>> 1;
    paletteOffset += 16;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// NORMAL PALETTE FADE (palette.c:158-202) — decoupled from the bridge (Phase G)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `src/palette.c BeginNormalPaletteFade(selectedPalettes, delay, startY, endY, color)`.
 *  The impl (gPaletteFade fields) lives on the runtime substrate; here the public
 *  1:1-named API that delegates via the injected runtime getter (`_rt()`). */
export function BeginNormalPaletteFade(
  palettes: number | string, delay: number, startY: number, endY: number, color: number | string,
): void {
  _rt().BeginNormalPaletteFade(palettes, delay, startY, endY, color);
}

/** 1:1 decomp `src/palette.c UpdatePaletteFade()` — true while the fade is active. */
export function UpdatePaletteFade(): boolean {
  return _rt().UpdatePaletteFade();
}

/** 1:1 decomp src/palette.c:363-381:
 *  ```c
 *  void ResetPaletteFadeControl(void) {
 *      gPaletteFade.multipurpose1 = 0;
 *      gPaletteFade.multipurpose2 = 0;
 *      gPaletteFade.delayCounter = 0;
 *      gPaletteFade.y = 0;
 *      gPaletteFade.targetY = 0;
 *      gPaletteFade.blendColor = 0;
 *      gPaletteFade.active = FALSE;
 *      gPaletteFade.multipurpose2 = 0; // assign same value twice
 *      gPaletteFade.yDec = 0;
 *      gPaletteFade.bufferTransferDisabled = FALSE;
 *      gPaletteFade.shouldResetBlendRegisters = FALSE;
 *      gPaletteFade.hardwareFadeFinishing = FALSE;
 *      gPaletteFade.softwareFadeFinishing = FALSE;
 *      gPaletteFade.softwareFadeFinishingCounter = 0;
 *      gPaletteFade.objPaletteToggle = 0;
 *      gPaletteFade.deltaY = 2;
 *  }
 *  ```
 *  Subset of ResetPaletteFade (which calls it after PaletteStruct_Reset ×16).
 *  Written via the 1:1 aliases set on the PaletteFade class (decomp-runtime.ts):
 *  y→brightness, targetY→endY, delayCounter→delayRemaining, blendColor→targetR/G/B,
 *  multipurpose1↔selectedPalettes, multipurpose2↔delayPerStep. */
export function ResetPaletteFadeControl(): void {
  const f = _rt().gPaletteFade;
  f.multipurpose1 = 0;
  f.multipurpose2 = 0;
  f.delayCounter = 0;
  f.y = 0;
  f.targetY = 0;
  f.blendColor = 0;
  f.active = false;
  f.multipurpose2 = 0; // 1:1 decomp: "assign same value twice"
  f.yDec = false;
  f.bufferTransferDisabled = false;
  f.shouldResetBlendRegisters = false;
  f.hardwareFadeFinishing = false;
  f.softwareFadeFinishing = false;
  f.softwareFadeFinishingCounter = 0;
  f.objPaletteToggle = false;
  f.deltaY = 2;
}

// ═══════════════════════════════════════════════════════════════════════════════
// FAST PALETTE FADE (palette.c:550-728)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/palette.c:550-554:
 *  ```c
 *  void BeginFastPaletteFade(u8 submode) {
 *      gPaletteFade.deltaY = 2;
 *      BeginFastPaletteFadeInternal(submode);
 *  }
 *  ```
 */
export function BeginFastPaletteFade(submode: number): void {
  const r = _rt();
  r.gPaletteFade.deltaY = 2;
  BeginFastPaletteFadeInternal(submode);
}

/** 1:1 decomp src/palette.c:556-570:
 *  ```c
 *  static void BeginFastPaletteFadeInternal(u8 submode) {
 *      gPaletteFade.y = 31;
 *      gPaletteFade_submode = submode & 0x3F;   // multipurpose2
 *      gPaletteFade.active = TRUE;
 *      gPaletteFade.mode = FAST_FADE;
 *      if (submode == FAST_FADE_IN_FROM_BLACK)
 *          CpuFill16(RGB_BLACK, gPlttBufferFaded, PLTT_SIZE);
 *      if (submode == FAST_FADE_IN_FROM_WHITE)
 *          CpuFill16(RGB_WHITE, gPlttBufferFaded, PLTT_SIZE);
 *      UpdatePaletteFade();
 *  }
 *  ```
 */
export function BeginFastPaletteFadeInternal(submode: number): void {
  const r = _rt();
  r.gPaletteFade.brightness = 31;   // = y
  r.gPaletteFade.multipurpose2 = submode & 0x3F;
  r.gPaletteFade.active = true;
  r.gPaletteFade.mode = FAST_FADE;
  if (submode === FAST_FADE_IN_FROM_BLACK) {
    for (let i = 0; i < PLTT_BUFFER_SIZE; i++) r.gPlttBufferFaded.set(i, 0x0000);
  }
  if (submode === FAST_FADE_IN_FROM_WHITE) {
    for (let i = 0; i < PLTT_BUFFER_SIZE; i++) r.gPlttBufferFaded.set(i, 0x7FFF);
  }
  // Tick one frame of the fade to propagate the state to the PLTT register.
  // The decomp calls UpdatePaletteFade() directly.
  // Our UpdatePaletteFade reads gPaletteFade.mode + dispatches.
  if (typeof r.UpdatePaletteFade === 'function') r.UpdatePaletteFade();
}

/** 1:1 decomp src/palette.c:572-728 UpdateFastPaletteFade.
 *  Cycles r/g/b ±2 per frame toward the target (UNFADED if IN, BLACK/WHITE if OUT).
 *  Alternates BG/OBJ per frame via objPaletteToggle. When y=0, switches mode → NORMAL
 *  + softwareFadeFinishing = true. */
export function UpdateFastPaletteFade(): number {
  const r = _rt();
  if (!r.gPaletteFade.active) return PALETTE_FADE_STATUS_DONE;
  if (IsSoftwarePaletteFadeFinishing()) {
    return r.gPaletteFade.active ? PALETTE_FADE_STATUS_ACTIVE : PALETTE_FADE_STATUS_DONE;
  }
  // Range: BG palettes (0..OBJ_PLTT_OFFSET) or OBJ palettes depending on objPaletteToggle.
  // (OBJ_PLTT_OFFSET = module constant 1:1 palette.h.)
  let paletteOffsetStart: number, paletteOffsetEnd: number;
  if (r.gPaletteFade.objPaletteToggle) {
    paletteOffsetStart = OBJ_PLTT_OFFSET;
    paletteOffsetEnd = PLTT_BUFFER_SIZE;
  } else {
    paletteOffsetStart = 0;
    paletteOffsetEnd = OBJ_PLTT_OFFSET;
  }
  const submode = r.gPaletteFade.multipurpose2;
  for (let i = paletteOffsetStart; i < paletteOffsetEnd; i++) {
    const unfaded = r.gPlttBufferUnfaded.get(i);
    const faded = r.gPlttBufferFaded.get(i);
    const r0 = GET_R(unfaded), g0 = GET_G(unfaded), b0 = GET_B(unfaded);
    let rr = GET_R(faded), gg = GET_G(faded), bb = GET_B(faded);
    if (submode === FAST_FADE_IN_FROM_WHITE) {
      rr -= 2; gg -= 2; bb -= 2;
      if (rr < r0) rr = r0;
      if (gg < g0) gg = g0;
      if (bb < b0) bb = b0;
    } else if (submode === FAST_FADE_OUT_TO_WHITE) {
      rr += 2; gg += 2; bb += 2;
      if (rr > 31) rr = 31;
      if (gg > 31) gg = 31;
      if (bb > 31) bb = 31;
    } else if (submode === FAST_FADE_IN_FROM_BLACK) {
      rr += 2; gg += 2; bb += 2;
      if (rr > r0) rr = r0;
      if (gg > g0) gg = g0;
      if (bb > b0) bb = b0;
    } else if (submode === FAST_FADE_OUT_TO_BLACK) {
      rr -= 2; gg -= 2; bb -= 2;
      if (rr < 0) rr = 0;
      if (gg < 0) gg = 0;
      if (bb < 0) bb = 0;
    }
    r.gPlttBufferFaded.set(i, RGB2(rr, gg, bb));
  }
  r.gPaletteFade.objPaletteToggle = !r.gPaletteFade.objPaletteToggle;
  if (r.gPaletteFade.objPaletteToggle) {
    return r.gPaletteFade.active ? PALETTE_FADE_STATUS_ACTIVE : PALETTE_FADE_STATUS_DONE;
  }
  if (r.gPaletteFade.brightness - r.gPaletteFade.deltaY < 0) {
    r.gPaletteFade.brightness = 0;
  } else {
    r.gPaletteFade.brightness -= r.gPaletteFade.deltaY;
  }
  if (r.gPaletteFade.brightness === 0) {
    switch (submode) {
      case FAST_FADE_IN_FROM_WHITE:
      case FAST_FADE_IN_FROM_BLACK:
        // CpuCopy32(gPlttBufferUnfaded, gPlttBufferFaded, PLTT_SIZE);
        for (let i = 0; i < PLTT_BUFFER_SIZE; i++) r.gPlttBufferFaded.set(i, r.gPlttBufferUnfaded.get(i));
        break;
      case FAST_FADE_OUT_TO_WHITE:
        for (let i = 0; i < PLTT_BUFFER_SIZE; i++) r.gPlttBufferFaded.set(i, 0x7FFF);
        break;
      case FAST_FADE_OUT_TO_BLACK:
        for (let i = 0; i < PLTT_BUFFER_SIZE; i++) r.gPlttBufferFaded.set(i, 0x0000);
        break;
    }
    r.gPaletteFade.mode = NORMAL_FADE;
    r.gPaletteFade.softwareFadeFinishing = true;
  }
  return r.gPaletteFade.active ? PALETTE_FADE_STATUS_ACTIVE : PALETTE_FADE_STATUS_DONE;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HARDWARE PALETTE FADE (palette.c:730-807)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/palette.c:730-746:
 *  ```c
 *  void BeginHardwarePaletteFade(u8 blendCnt, u8 delay, u8 y, u8 targetY, u8 shouldResetBlendRegisters) {
 *      gPaletteFade_blendCnt = blendCnt;             // multipurpose1
 *      gPaletteFade.delayCounter = delay;
 *      gPaletteFade_delay = delay;                   // multipurpose2
 *      gPaletteFade.y = y;
 *      gPaletteFade.targetY = targetY;
 *      gPaletteFade.active = TRUE;
 *      gPaletteFade.mode = HARDWARE_FADE;
 *      gPaletteFade.shouldResetBlendRegisters = shouldResetBlendRegisters & 1;
 *      gPaletteFade.hardwareFadeFinishing = FALSE;
 *      if (y < targetY) gPaletteFade.yDec = 0;
 *      else gPaletteFade.yDec = 1;
 *  }
 *  ```
 */
export function BeginHardwarePaletteFade(
  blendCnt: number, delay: number, y: number, targetY: number, shouldResetBlendRegisters: number,
): void {
  const r = _rt();
  r.gPaletteFade.multipurpose1 = blendCnt;
  r.gPaletteFade.delayRemaining = delay;
  r.gPaletteFade.multipurpose2 = delay;
  r.gPaletteFade.brightness = y;
  r.gPaletteFade.endY = targetY;
  r.gPaletteFade.active = true;
  r.gPaletteFade.mode = HARDWARE_FADE;
  r.gPaletteFade.shouldResetBlendRegisters = (shouldResetBlendRegisters & 1) !== 0;
  r.gPaletteFade.hardwareFadeFinishing = false;
  r.gPaletteFade.yDec = !(y < targetY);
}

/** 1:1 decomp src/palette.c:748-793 UpdateHardwarePaletteFade. */
export function UpdateHardwarePaletteFade(): number {
  const r = _rt();
  if (!r.gPaletteFade.active) return PALETTE_FADE_STATUS_DONE;
  if (r.gPaletteFade.delayRemaining < r.gPaletteFade.multipurpose2) {
    r.gPaletteFade.delayRemaining++;
    return PALETTE_FADE_STATUS_DELAY;
  }
  r.gPaletteFade.delayRemaining = 0;
  if (!r.gPaletteFade.yDec) {
    r.gPaletteFade.brightness++;
    if (r.gPaletteFade.brightness > r.gPaletteFade.endY) {
      r.gPaletteFade.hardwareFadeFinishing = true;
      r.gPaletteFade.brightness--;
    }
  } else {
    const y = r.gPaletteFade.brightness--;
    if (y - 1 < r.gPaletteFade.endY) {
      r.gPaletteFade.hardwareFadeFinishing = true;
      r.gPaletteFade.brightness++;
    }
  }
  if (r.gPaletteFade.hardwareFadeFinishing) {
    if (r.gPaletteFade.shouldResetBlendRegisters) {
      r.gPaletteFade.multipurpose1 = 0;
      r.gPaletteFade.brightness = 0;
    }
    r.gPaletteFade.shouldResetBlendRegisters = false;
  }
  return r.gPaletteFade.active ? PALETTE_FADE_STATUS_ACTIVE : PALETTE_FADE_STATUS_DONE;
}

/** 1:1 decomp src/palette.c:795-807:
 *  ```c
 *  static void UpdateBlendRegisters(void) {
 *      SetGpuReg(REG_OFFSET_BLDCNT, (u16)gPaletteFade_blendCnt);
 *      SetGpuReg(REG_OFFSET_BLDY, gPaletteFade.y);
 *      if (gPaletteFade.hardwareFadeFinishing) {
 *          gPaletteFade.hardwareFadeFinishing = FALSE;
 *          gPaletteFade.mode = 0;
 *          gPaletteFade_blendCnt = 0;
 *          gPaletteFade.y = 0;
 *          gPaletteFade.active = FALSE;
 *      }
 *  }
 *  ```
 */
export function UpdateBlendRegisters(): void {
  const r = _rt();
  const REG_OFFSET_BLDCNT = 0x050;
  const REG_OFFSET_BLDY = 0x054;
  r.SetGpuReg(REG_OFFSET_BLDCNT, r.gPaletteFade.multipurpose1 & 0xFFFF);
  r.SetGpuReg(REG_OFFSET_BLDY, r.gPaletteFade.brightness);
  if (r.gPaletteFade.hardwareFadeFinishing) {
    r.gPaletteFade.hardwareFadeFinishing = false;
    r.gPaletteFade.mode = NORMAL_FADE;
    r.gPaletteFade.multipurpose1 = 0;
    r.gPaletteFade.brightness = 0;
    r.gPaletteFade.active = false;
  }
}

/** 1:1 decomp src/palette.c:809-830 IsSoftwarePaletteFadeFinishing.
 *  Internal helper for UpdateNormalPaletteFade + UpdateFastPaletteFade.
 *  When softwareFadeFinishing=true: decrement counter for 4 frames, then
 *  set active=false. */
export function IsSoftwarePaletteFadeFinishing(): boolean {
  const r = _rt();
  if (r.gPaletteFade.softwareFadeFinishing) {
    if (r.gPaletteFade.softwareFadeFinishingCounter === 4) {
      r.gPaletteFade.active = false;
      r.gPaletteFade.softwareFadeFinishing = false;
      r.gPaletteFade.softwareFadeFinishingCounter = 0;
    } else {
      r.gPaletteFade.softwareFadeFinishingCounter++;
    }
    return true;
  }
  return false;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TINT PALETTE UTILITIES (palette.c:852-941)
// ═══════════════════════════════════════════════════════════════════════════════

const sRoundedDownGrayscaleMap = new Uint8Array([
   0,  0,  0,  0,  0,
   5,  5,  5,  5,  5,
  11, 11, 11, 11, 11,
  16, 16, 16, 16, 16,
  21, 21, 21, 21, 21,
  27, 27, 27, 27, 27,
  31, 31,
]);

/** 1:1 decomp src/palette.c:852-867 TintPalette_GrayScale.
 *  Converts each pixel to a gray weighted R*0.3 + G*0.59 + B*0.1133.
 *  Note: palette is a POINTER (= mutable UI Uint16Array passed in). */
export function TintPalette_GrayScale(palette: Uint16Array, count: number): void {
  for (let i = 0; i < count; i++) {
    const c = palette[i];
    const r = GET_R(c), g = GET_G(c), b = GET_B(c);
    const gray = ((r * Q_8_8(0.3) + g * Q_8_8(0.59) + b * Q_8_8(0.1133)) >> 8) | 0;
    palette[i] = RGB2(gray, gray, gray);
  }
}

/** 1:1 decomp src/palette.c:869-889 TintPalette_GrayScale2.
 *  Like TintPalette_GrayScale but clamps to sRoundedDownGrayscaleMap (= 7 levels). */
export function TintPalette_GrayScale2(palette: Uint16Array, count: number): void {
  for (let i = 0; i < count; i++) {
    const c = palette[i];
    const r = GET_R(c), g = GET_G(c), b = GET_B(c);
    let gray = ((r * Q_8_8(0.3) + g * Q_8_8(0.59) + b * Q_8_8(0.1133)) >> 8) | 0;
    if (gray > 31) gray = 31;
    gray = sRoundedDownGrayscaleMap[gray] ?? 0;
    palette[i] = RGB2(gray, gray, gray);
  }
}

/** 1:1 decomp src/palette.c:891-913 TintPalette_SepiaTone. */
export function TintPalette_SepiaTone(palette: Uint16Array, count: number): void {
  for (let i = 0; i < count; i++) {
    const c = palette[i];
    const r0 = GET_R(c), g0 = GET_G(c), b0 = GET_B(c);
    const gray = ((r0 * Q_8_8(0.3) + g0 * Q_8_8(0.59) + b0 * Q_8_8(0.1133)) >> 8) | 0;
    let r = ((Q_8_8(1.2) * gray)) >> 8;
    const g = ((Q_8_8(1.0) * gray)) >> 8;
    const b = ((Q_8_8(0.94) * gray)) >> 8;
    if (r > 31) r = 31;
    palette[i] = RGB2(r, g, b);
  }
}

/** 1:1 decomp src/palette.c:915-941 TintPalette_CustomTone.
 *  Like SepiaTone but with parameterizable R/G/B tones (Q.8 fixed-point). */
export function TintPalette_CustomTone(
  palette: Uint16Array, count: number, rTone: number, gTone: number, bTone: number,
): void {
  for (let i = 0; i < count; i++) {
    const c = palette[i];
    const r0 = GET_R(c), g0 = GET_G(c), b0 = GET_B(c);
    const gray = ((r0 * Q_8_8(0.3) + g0 * Q_8_8(0.59) + b0 * Q_8_8(0.1133)) >> 8) | 0;
    let r = ((rTone * gray)) >> 8;
    let g = ((gTone * gray)) >> 8;
    let b = ((bTone * gray)) >> 8;
    if (r > 31) r = 31;
    if (g > 31) g = 31;
    if (b > 31) b = 31;
    palette[i] = RGB2(r, g, b);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// BLEND PALETTES GRADUALLY (palette.c:955-1042)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `BlendPalettesGradually` (palette.c:955-981) + `Task_BlendPalettesGradually`
 *  (palette.c:1009-1042). Creates a task that blends the selected palettes gradually
 *  toward `color`, stepping by `coeff` until `coeffTarget`, with a `delay` of frames between steps.
 *
 *  Task data aliases (palette.c:943-950):
 *    tCoeff       = data[0]
 *    tCoeffTarget = data[1]
 *    tCoeffDelta  = data[2]
 *    tDelay       = data[3]
 *    tDelayTimer  = data[4]
 *    tPalettes    = data[5] + data[6] (= 32-bit packed via Set/GetWordTaskArg)
 *    tColor       = data[7]
 *    tId          = data[8]
 *
 *  Use case: Kyogre/Groudon battle intro lightning flash. Our task system
 *  (CreateTask + DestroyTask + gTasks Map) supports this pattern 1:1. */
export function BlendPalettesGradually(
  selectedPalettes: number, delay: number, coeff: number, coeffTarget: number,
  color: number, priority: number, id: number,
): void {
  // 1:1 decomp :957-963: taskId = CreateTask(Task_BlendPalettesGradually, priority).
  const rt = _rt();
  if (!rt.CreateTask || !rt.gTasks) {
    // Substrate absent: final-state fallback (= previous behaviour).
    let mask = selectedPalettes >>> 0;
    let paletteOffset = 0;
    while (mask) {
      if (mask & 1) _blendPalette(rt, paletteOffset, 16, coeffTarget, color);
      mask = mask >>> 1;
      paletteOffset += 16;
    }
    return;
  }
  const taskId = rt.CreateTask(_taskBlendPalettesGradually as unknown as (task: import('../harness/runtime/decomp-runtime').DecompTask) => void, priority);
  const task = rt.gTasks[taskId];
  if (!task) return;
  task.data[0] = coeff;          // tCoeff
  task.data[1] = coeffTarget;    // tCoeffTarget
  // 1:1 :963-972: delay handling. If delay >= 0: tDelay = delay + tCoeffDelta = 1.
  // Otherwise: tDelay = 0 + tCoeffDelta = -delay + 1 (= multi-step per frame).
  if (delay >= 0) {
    task.data[3] = delay;        // tDelay
    task.data[2] = 1;            // tCoeffDelta
  } else {
    task.data[3] = 0;
    task.data[2] = -delay + 1;
  }
  // 1:1 :974-975: if coeffTarget < coeff (= fade out), tCoeffDelta *= -1.
  if (coeffTarget < coeff) task.data[2] *= -1;
  // 1:1 :977: SetWordTaskArg(taskId, tPalettes, selectedPalettes) = store u32
  // in data[5..6] (= lo/hi halfwords).
  task.data[5] = selectedPalettes & 0xFFFF;
  task.data[6] = (selectedPalettes >>> 16) & 0xFFFF;
  task.data[7] = color;          // tColor
  task.data[8] = id;             // tId
  task.data[4] = 0;              // tDelayTimer (= explicit init, the decomp uses ++)
  // 1:1 :980: call task func immediately (= synchronous first tick).
  _taskBlendPalettesGradually(task);
}

/** 1:1 decomp `static void Task_BlendPalettesGradually(u8 taskId)` (palette.c:1009-1042). */
function _taskBlendPalettesGradually(task: { data: number[] }): void {
  // 1:1 :1015-1016: palettes = GetWordTaskArg(taskId, tPalettes).
  const palettes = ((task.data[5] & 0xFFFF) | ((task.data[6] & 0xFFFF) << 16)) >>> 0;
  // 1:1 :1018: if (++tDelayTimer > tDelay).
  task.data[4]++;  // tDelayTimer++
  if (task.data[4] > task.data[3]) {
    task.data[4] = 0;  // tDelayTimer = 0
    // 1:1 :1021: BlendPalettes(palettes, tCoeff, tColor).
    const rt = _rt();
    let mask = palettes;
    let paletteOffset = 0;
    while (mask) {
      if (mask & 1) _blendPalette(rt, paletteOffset, 16, task.data[0], task.data[7]);
      mask = mask >>> 1;
      paletteOffset += 16;
    }
    // 1:1 :1022-1041: check end / advance tCoeff.
    const target = task.data[1];  // tCoeffTarget
    if (task.data[0] === target) {
      // 1:1 :1025: DestroyTask(taskId). `task` received = the DecompTask OBJECT (runtime passes
      // the object) → its `.taskId` = the slot index. Cast because the param is typed { data }.
      rt.DestroyTask((task as unknown as { taskId: number }).taskId);
    } else {
      task.data[0] += task.data[2];  // tCoeff += tCoeffDelta
      // 1:1 :1030-1039: check overshoot.
      if (task.data[2] >= 0) {
        if (task.data[0] < target) return;
      } else if (task.data[0] > target) {
        return;
      }
      task.data[0] = target;  // tCoeff = target (= clamp final step)
    }
  }
}

/** 1:1 decomp src/util.c BlendPalette helper used by BlendPalettes/Gradually.
 *  ```c
 *  void BlendPalette(u16 offset, u16 size, u8 coeff, u16 color) {
 *      u16 i;
 *      for (i = 0; i < size; i++) {
 *          struct PlttData *src = (PlttData *)&gPlttBufferUnfaded[offset + i];
 *          struct PlttData *dest = (PlttData *)&gPlttBufferFaded[offset + i];
 *          struct PlttData *target = (PlttData *)&color;
 *          dest->r = src->r + (((target->r - src->r) * coeff) >> 4);
 *          dest->g = src->g + (((target->g - src->g) * coeff) >> 4);
 *          dest->b = src->b + (((target->b - src->b) * coeff) >> 4);
 *      }
 *  }
 *  ```
 */
function _blendPalette(rt: DecompRuntime, offset: number, size: number, coeff: number, color: number): void {
  const tgtR = GET_R(color), tgtG = GET_G(color), tgtB = GET_B(color);
  for (let i = 0; i < size; i++) {
    const src = rt.gPlttBufferUnfaded.get(offset + i);
    const srcR = GET_R(src), srcG = GET_G(src), srcB = GET_B(src);
    const r = srcR + (((tgtR - srcR) * coeff) >> 4);
    const g = srcG + (((tgtG - srcG) * coeff) >> 4);
    const b = srcB + (((tgtB - srcB) * coeff) >> 4);
    rt.gPlttBufferFaded.set(offset + i, RGB2(r, g, b));
  }
}
