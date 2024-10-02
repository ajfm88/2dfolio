/**
 * Palette banks 1:1 GBA hardware.
 *
 * VRAM PLTT layout (5_0000_0000 - 5_0000_03FF, 1 KB):
 *   - 256 entries u16 BG palette  (16 banks × 16 colors)
 *   - 256 entries u16 OBJ palette (16 banks × 16 colors)
 * Total: 512 colors RGB15.
 *
 * In 4bpp mode: each tile has a palette bank index (0-15) in its tilemap entry.
 * In 8bpp mode: palette bank ignored, the 256 colors are used directly.
 *
 * Color index 0 in a 4bpp bank = TRANSPARENT (the BG color shows through).
 * Color index 0 of BG bank 0 = backdrop color (visible if all the pixels
 * are transparent).
 *
 * ⚠️ ARCHITECTURE — VBLANK DEVIATION:
 * The GBA decomp does: LoadPalette → gPlttBufferFaded → TransferPlttBuffer (at VBlank)
 * → DMA → PLTT hardware register (= what the PPU reads).
 * Our engine: `loadBgRange`/`loadObjRange` write directly into `bgRgb15`/`objRgb15`
 * (= compositor-visible). The compositor reads these buffers every frame.
 * Consequence: the writes are visible IMMEDIATELY, not gated to VBlank.
 * Practical impact: none — the runtime Tasks run once per frame, so the order
 * write→render is consistent. The only case that diverges: HBlank-driven effects that we
 * do not simulate (= weather palette shifts during scanlines). See `TransferPlttBuffer`
 * stub in decomp-globals.ts.
 */
import { type Rgb15, rgb15ToRgba8 } from './types';

const BANK_SIZE = 16;     // colors per bank in 4bpp
const NUM_BG_BANKS = 16;
const NUM_OBJ_BANKS = 16;
const TOTAL_COLORS = 256; // per BG or OBJ (16 × 16)

export class PaletteBanks {
  // Storage: Uint16Array(256) = RGB15 entries (× 2 for BG + OBJ)
  private bgRgb15 = new Uint16Array(TOTAL_COLORS);
  private objRgb15 = new Uint16Array(TOTAL_COLORS);
  // Decoded RGBA888 cache (recomputed at load): Uint8Array(256 × 4)
  private bgRgba = new Uint8Array(TOTAL_COLORS * 4);
  private objRgba = new Uint8Array(TOTAL_COLORS * 4);

  /** Loads a color into the BG palette.
   *  @param bank 0-15 (4bpp) or 0 (8bpp = full 256 cols)
   *  @param idx 0-15 (4bpp) or 0-255 (8bpp)
   *  @param rgb15 RGB15 color (0-0x7FFF) */
  loadBg(bank: number, idx: number, rgb15: Rgb15): void {
    const flatIdx = bank * BANK_SIZE + idx;
    if (flatIdx < 0 || flatIdx >= TOTAL_COLORS) return;
    this.bgRgb15[flatIdx] = rgb15 & 0x7FFF;
    this.refreshBgCache(flatIdx);
  }

  /** Loads a range of BG colors from a source Uint16Array.
   *  @param destFlatIdx destination index (0-255)
   *  @param colors Rgb15 array */
  loadBgRange(destFlatIdx: number, colors: ArrayLike<number>): void {
    for (let i = 0; i < colors.length; i++) {
      const flatIdx = destFlatIdx + i;
      if (flatIdx >= TOTAL_COLORS) break;
      this.bgRgb15[flatIdx] = colors[i] & 0x7FFF;
      this.refreshBgCache(flatIdx);
    }
  }

  /** Loads a color into the OBJ palette. */
  loadObj(bank: number, idx: number, rgb15: Rgb15): void {
    const flatIdx = bank * BANK_SIZE + idx;
    if (flatIdx < 0 || flatIdx >= TOTAL_COLORS) return;
    this.objRgb15[flatIdx] = rgb15 & 0x7FFF;
    this.refreshObjCache(flatIdx);
  }

  loadObjRange(destFlatIdx: number, colors: ArrayLike<number>): void {
    for (let i = 0; i < colors.length; i++) {
      const flatIdx = destFlatIdx + i;
      if (flatIdx >= TOTAL_COLORS) break;
      this.objRgb15[flatIdx] = colors[i] & 0x7FFF;
      this.refreshObjCache(flatIdx);
    }
  }

  /** Backdrop color = BG palette[0]. Shown when all the layers are transparent. */
  getBackdropRgba(): readonly [number, number, number, number] {
    return [this.bgRgba[0], this.bgRgba[1], this.bgRgba[2], 255];
  }

  /** Direct RGBA888 lookup for BG, palette bank × index.
   *  Returns [r, g, b, a]. a = 0 if idx = 0 in a 4bpp bank (transparent).
   *  PERF: prefer `writeBgRgbaTo` in the hot path (= avoids array alloc). */
  getBgRgba(bank: number, idx: number, paletteMode: 0 | 1): readonly [number, number, number, number] {
    const flatIdx = paletteMode === 0
      ? bank * BANK_SIZE + idx        // 4bpp: bank × 16 + idx
      : idx;                          // 8bpp: idx direct (0-255)
    const baseOffset = flatIdx * 4;
    // Idx 0 in a 4bpp bank = transparent (alpha 0).
    // In 8bpp, idx 0 is also transparent (see GBATEK).
    const isTransparent = (paletteMode === 0 && idx === 0) || (paletteMode === 1 && idx === 0);
    return [
      this.bgRgba[baseOffset],
      this.bgRgba[baseOffset + 1],
      this.bgRgba[baseOffset + 2],
      isTransparent ? 0 : 255,
    ];
  }

  /** Hot path: writes RGBA directly into `out` at offset `off`.
   *  Avoids an intermediate array alloc. Used in renderBgScanline (= 38400 px/frame). */
  writeBgRgbaTo(bank: number, idx: number, paletteMode: 0 | 1, out: Uint8ClampedArray, off: number): void {
    const flatIdx = paletteMode === 0
      ? bank * BANK_SIZE + idx
      : idx;
    const baseOffset = flatIdx * 4;
    out[off] = this.bgRgba[baseOffset];
    out[off + 1] = this.bgRgba[baseOffset + 1];
    out[off + 2] = this.bgRgba[baseOffset + 2];
    // idx === 0 = transparent in both modes (see GBATEK).
    out[off + 3] = idx === 0 ? 0 : 255;
  }

  /** Hot path OAM: writes RGBA directly into `out` at offset `off`. */
  writeObjRgbaTo(bank: number, idx: number, paletteMode: 0 | 1, out: Uint8ClampedArray, off: number): void {
    const flatIdx = paletteMode === 0
      ? bank * BANK_SIZE + idx
      : idx;
    const baseOffset = flatIdx * 4;
    out[off] = this.objRgba[baseOffset];
    out[off + 1] = this.objRgba[baseOffset + 1];
    out[off + 2] = this.objRgba[baseOffset + 2];
    out[off + 3] = idx === 0 ? 0 : 255;
  }

  /** Same for OBJ. */
  getObjRgba(bank: number, idx: number, paletteMode: 0 | 1): readonly [number, number, number, number] {
    const flatIdx = paletteMode === 0
      ? bank * BANK_SIZE + idx
      : idx;
    const baseOffset = flatIdx * 4;
    const isTransparent = idx === 0;
    return [
      this.objRgba[baseOffset],
      this.objRgba[baseOffset + 1],
      this.objRgba[baseOffset + 2],
      isTransparent ? 0 : 255,
    ];
  }

  /** Resets all palettes to 0 (black). */
  reset(): void {
    this.bgRgb15.fill(0);
    this.objRgb15.fill(0);
    this.bgRgba.fill(0);
    this.objRgba.fill(0);
  }

  // ─── Internals ──────────────────────────────────────────────────────────────

  private refreshBgCache(flatIdx: number): void {
    const [r, g, b] = rgb15ToRgba8(this.bgRgb15[flatIdx]);
    const off = flatIdx * 4;
    this.bgRgba[off] = r;
    this.bgRgba[off + 1] = g;
    this.bgRgba[off + 2] = b;
    this.bgRgba[off + 3] = 255;
  }

  private refreshObjCache(flatIdx: number): void {
    const [r, g, b] = rgb15ToRgba8(this.objRgb15[flatIdx]);
    const off = flatIdx * 4;
    this.objRgba[off] = r;
    this.objRgba[off + 1] = g;
    this.objRgba[off + 2] = b;
    this.objRgba[off + 3] = 255;
  }
}
