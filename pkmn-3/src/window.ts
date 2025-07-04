/**
 * gba-window-system.ts
 * --------------------
 * Adaptation layer for window.c + bg.c for the decomp runtime.
 * Maintains an array of windows (pixel buffers) + GBA metadata,
 * and provides CopyWindowToVram / PutWindowTilemap, which transfer to
 * the GBA hardware engine (VRAM + tilemap) for rendering by the compositor.
 */
import { getRuntime, assetCache, LoadBgTiles } from '../harness/runtime/decomp-globals';
import { gSineTable } from './trig';
import {
  REG_OFFSET_BG2PA, REG_OFFSET_BG2PB, REG_OFFSET_BG2PC, REG_OFFSET_BG2PD,
  REG_OFFSET_BG2X_L, REG_OFFSET_BG2X_H, REG_OFFSET_BG2Y_L, REG_OFFSET_BG2Y_H,
} from '../include/gba/io_reg';

// 1:1 decomp `include/global.fieldmap.h:7-9` — metatile masks used by
// WriteSequenceToBgTilemapBuffer (bg.c:1054). Defined locally (and not imported
// from ./fieldmap) to avoid adding a heavy import edge into this
// foundation module (cycle/TDZ risk at boot); values = the same literals as fieldmap.ts:144-146.
const MAPGRID_METATILE_ID_MASK = 0x03FF; // bits 0-9
const MAPGRID_COLLISION_MASK = 0x0C00;   // bits 10-11
const MAPGRID_ELEVATION_MASK = 0xF000;   // bits 12-15
// ─── window.c struct (Window pixel-buffer + primitives) ──────────────────────
// Moved back from gba-text-printer (dissolution of MIRROR text.c Stage 2). The struct
// + createWindow/scrollWindow/fillWindowPixelBuffer/Rect/copyWindowToCanvas are
// from window.c (the text renderer that CONSUMES them lives in src/text.ts).

export interface Window {
  /** Width in tiles (1 tile = 8 px). */
  widthTiles: number;
  /** Height in tiles. */
  heightTiles: number;
  /** Width in pixels (= widthTiles * 8). */
  widthPx: number;
  /** Height in pixels (= heightTiles * 8). */
  heightPx: number;
  /** Linear pixel buffer: 1 byte per pixel = idx 0-15 in the palette. */
  pixelBuffer: Uint8Array;
  /** Palette index (0-15) to apply on copy. */
  paletteNum: number;
  /** Dirty flag — true if pixelBuffer was modified since the last copy. */
  needsFlush: boolean;
}

export function createWindow(widthTiles: number, heightTiles: number, paletteNum = 15): Window {
  const widthPx = widthTiles * 8;
  const heightPx = heightTiles * 8;
  return {
    widthTiles,
    heightTiles,
    widthPx,
    heightPx,
    pixelBuffer: new Uint8Array(widthPx * heightPx),
    paletteNum,
    needsFlush: true,
  };
}

/** 1:1 decomp `window.c ScrollWindow(windowId, direction=0, distance, fillValue)`.
 *  Direction 0 = shift content UP (bottom rows filled with fillValue). Our
 *  pixelBuffer is 1 byte/pixel; the decomp operates on packed 4bpp tileData but
 *  semantically the same: shift up + fill bottom. */
export function scrollWindow(w: Window, deltaY: number, fillValue: number): void {
  const stride = w.widthPx;
  const height = w.heightPx;
  if (deltaY <= 0 || deltaY >= height) return;
  // Shift up: copy rows [deltaY..height) → [0..height-deltaY)
  w.pixelBuffer.copyWithin(0, deltaY * stride, height * stride);
  // Fill rows [height-deltaY..height) with fillValue & 0xF (= palette idx).
  w.pixelBuffer.fill(fillValue & 0xF, (height - deltaY) * stride, height * stride);
  w.needsFlush = true;
}

/** 1:1 decomp `window.c FillWindowPixelBuffer` (low-level). */
export function fillWindowPixelBuffer(w: Window, idx: number): void {
  w.pixelBuffer.fill(idx & 0x0F);
  w.needsFlush = true;
}

/** 1:1 decomp `window.c FillWindowPixelRect`. */
export function fillWindowPixelRect(w: Window, idx: number, x: number, y: number, width: number, height: number): void {
  const v = idx & 0x0F;
  for (let py = 0; py < height; py++) {
    const rowY = y + py;
    if (rowY < 0 || rowY >= w.heightPx) continue;
    const rowStart = rowY * w.widthPx;
    for (let px = 0; px < width; px++) {
      const colX = x + px;
      if (colX < 0 || colX >= w.widthPx) continue;
      w.pixelBuffer[rowStart + colX] = v;
    }
  }
  w.needsFlush = true;
}

/**
 * Converts the pixelBuffer (idx 0-15) into an RGBA canvas via the runtime palette.
 * Idx 0 = transparent (alpha 0), others = RGB from palette[idx].
 * Cf. decomp `CopyWindowToVram` (window.c:514) which transfers tile-by-tile to VRAM.
 */
export function copyWindowToCanvas(w: Window, palette: ReadonlyArray<readonly [number, number, number]>): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w.widthPx;
  canvas.height = w.heightPx;
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.createImageData(w.widthPx, w.heightPx);
  const data = imageData.data;
  for (let i = 0; i < w.pixelBuffer.length; i++) {
    const idx = w.pixelBuffer[i];
    const o = i * 4;
    if (idx === 0) {
      data[o + 3] = 0; // transparent
    } else {
      const c = palette[idx] ?? [255, 0, 255]; // magenta = visible palette miss
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);
  w.needsFlush = false;
  return canvas;
}

// ─── Types ───────────────────────────────────────────────────────────────────

// PIXEL_FILL / DUMMY_WIN_TEMPLATE / WindowTemplate: home file = include/window.ts
// (mirror of window.h, anti-TDZ leaf). Indirect re-export (resolved at ESM LINKING,
// not at the body's evaluation) → safe even for the importers caught in a cycle
// going through this module. The sites that READ these values at the top level of a
// module in a cycle (battle_bg, battle_message) import '../include/window'
// directly (.c → .h model).
export { PIXEL_FILL, DUMMY_WIN_TEMPLATE } from '../include/window';
export type { WindowTemplate } from '../include/window';
import type { WindowTemplate } from '../include/window';

export interface BgTemplate {
  bg: number;
  charBaseIndex: number;
  mapBaseIndex: number;
  screenSize: number;
  paletteMode: number;
  priority: number;
  baseTile: number;
}

interface GbaWindow {
  id: number;
  win: Window;
  template: WindowTemplate;
  tilemapDirty: boolean;
}

// ─── Global state ────────────────────────────────────────────────────────────

let gWindows: GbaWindow[] = [];
let nextWindowId = 0;

// ─── Utils VRAM / tilemap ────────────────────────────────────────────────────

/** Converts a pixel buffer (1 byte/pixel, idx 0-15) into 4bpp tiles and writes
 *  into the BG's VRAM at offset baseBlock * 32. */
function copyPixelBufferToVram(
  win: Window,
  bgIdx: number,
  baseBlock: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const gba = rt.gba;
  const bgLayer = gba.bg(bgIdx as 0 | 1 | 2 | 3);
  const vram = bgLayer.vram;
  // 1:1 decomp: `LoadBgTiles` places at `(baseTile + destOffset) * 0x20` (bg.c:382). baseTile
  // separates 2 BGs sharing a charBase (easy_chat BG0/BG2 charBase 0, BG2 baseTile 0x80 →
  // the keyboard no longer overwrites the WIN_MSG instruction box in VRAM). 0 everywhere else.
  const baseTile = bgLayer.config.baseTile ?? 0;
  const byteOffset = (baseTile + baseBlock) * 32;
  const widthTiles = win.widthTiles;
  const heightTiles = win.heightTiles;
  const buf = win.pixelBuffer;

  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileOffset = byteOffset + (ty * widthTiles + tx) * 32;
      if (tileOffset + 32 > vram.length) continue;

      for (let row = 0; row < 8; row++) {
        const srcY = ty * 8 + row;
        const srcRowStart = srcY * win.widthPx + tx * 8;
        const dstRowStart = tileOffset + row * 4;
        for (let col = 0; col < 4; col++) {
          const p0 = buf[srcRowStart + col * 2] & 0x0F;
          const p1 = buf[srcRowStart + col * 2 + 1] & 0x0F;
          vram[dstRowStart + col] = (p1 << 4) | p0;
        }
      }
    }
  }

  // Note: tile cache invalidation handled by compositor's per-frame clear
  // (= cf. composeFrame _tileCachesCache.clear()). Covers all VRAM writes.

  win.needsFlush = false;
}

/** Writes the tilemap entries for a window. */
function writeWindowTilemap(win: GbaWindow, clear = false): void {
  const rt = getRuntime();
  if (!rt) return;
  const gba = rt.gba;
  const t = win.template;
  const bg = gba.bg(t.bg as 0 | 1 | 2 | 3);
  const tilemap = bg.tilemap;
  const screenSize = bg.config.screenSize;
  const paletteNum = t.paletteNum;
  // 1:1 decomp window.c:325: the tilemap references the tiles at `baseTile + baseBlock + i`
  // (aligned with the VRAM placement of copyPixelBufferToVram, which also adds baseTile).
  const baseBlock = (bg.config.baseTile ?? 0) + t.baseBlock;

  for (let ty = 0; ty < t.height; ty++) {
    for (let tx = 0; tx < t.width; tx++) {
      const tileX = t.tilemapLeft + tx;
      const tileY = t.tilemapTop + ty;
      const mapIdx = tileMapIndex(tileX, tileY, screenSize);
      if (mapIdx < 0 || mapIdx >= tilemap.length) continue;

      if (clear) {
        tilemap[mapIdx] = 0;
      } else {
        const tileId = baseBlock + ty * t.width + tx;
        tilemap[mapIdx] = tileId | (paletteNum << 12);
      }
    }
  }
}

/** Computes the linear index into the tilemap per screenSize (1:1 GBA). */
export function tileMapIndex(tileX: number, tileY: number, screenSize: number): number {
  // Screen sizes: 0=32x32, 1=64x32, 2=32x64, 3=64x64
  // Layout: blocks of 32x32 entries in order TL, TR, BL, BR
  if (screenSize === 0) {
    return tileY * 32 + tileX;
  }
  if (screenSize === 1) {
    const block = tileX >= 32 ? 1 : 0;
    return block * 1024 + tileY * 32 + (tileX % 32);
  }
  if (screenSize === 2) {
    const block = tileY >= 32 ? 1 : 0;
    return block * 1024 + (tileY % 32) * 32 + tileX;
  }
  // 64x64
  const blockX = tileX >= 32 ? 1 : 0;
  const blockY = tileY >= 32 ? 1 : 0;
  const block = blockY * 2 + blockX;
  return block * 1024 + (tileY % 32) * 32 + (tileX % 32);
}

// ─── Window API ──────────────────────────────────────────────────────────────

/** 1:1 decomp `bool32 InitWindows(const struct WindowTemplate *templates)`:
 *  Clear all existing windows + alloc one window per template, returns array
 *  of allocated window IDs. Window IDs are indexed by the order of the templates.
 *
 *  Decomp note: the C signature returns `bool32` (success/fail), our TS
 *  directly returns `number[]` (= IDs) — more useful to the caller. If we need
 *  the bool, check `result.length === templates.length`. */
/** BG whose SCREEN owns the tilemap buffer (SetBgTilemapBuffer) — 1:1 the
 *  first loop of InitWindows (window.c:36-43): `GetBgTilemapBuffer(i) !=
 *  NULL → DummyWindowBgTilemap` (= "do not allocate/zero, the screen manages it"). */
const _bgScreenTilemapOwned = new Set<number>();

export function InitWindows(templates: readonly WindowTemplate[]): number[] {
  FreeAllWindowBuffers();
  // 1:1 window.c:45-…: for each BG referenced by the templates WITHOUT a screen
  // buffer, the decomp `AllocZeroed`s a gWindowBgTilemapBuffers[bg] set as
  // the BG's tilemap — so the FIRST copy overwrites the WHOLE VRAM block with
  // zeros + the windows. Our "direct VRAM view" adaptation skipped this
  // whitening → the PREVIOUS screen's tilemaps survived (party menu boxes
  // visible over the fly map, user bug 2026-07-17 evening).
  // Net-effect 1:1: zero here the tilemap block of the non-owned BGs.
  {
    const rt = getRuntime();
    if (rt) {
      const seen = new Set<number>();
      for (const t of templates) {
        if (t.bg === 0xFF) break;
        if (t.bg == null || seen.has(t.bg) || _bgScreenTilemapOwned.has(t.bg)) continue;
        seen.add(t.bg);
        const cfg = rt.gba.bg(t.bg as 0 | 1 | 2 | 3).config;
        const base = (cfg.mapBaseIndex ?? 0) * 0x800;
        // TEXT tilemap size according to screenSize (0=0x800, 1/2=0x1000, 3=0x2000).
        const size = cfg.screenSize === 3 ? 0x2000 : cfg.screenSize ? 0x1000 : 0x800;
        rt.gba.vram.fill(0, base, Math.min(base + size, rt.gba.vram.length));
      }
    }
  }
  const ids: number[] = [];
  for (const t of templates) {
    // 1:1 decomp window.c:51 — the allocation loop stops at the first
    // template with `bg == 0xFF` (= DUMMY_WIN_TEMPLATE end sentinel).
    if (t.bg === 0xFF) break;
    ids.push(AddWindow(t));
  }
  return ids;
}

/** 1:1 decomp `u16 GetWindowAttribute(u8 windowId, u8 attributeId)` (window.c).
 *  attributeId = enum window.h:8-17 (WINDOW_BG=0, WINDOW_TILEMAP_LEFT=1,
 *  WINDOW_TILEMAP_TOP=2, WINDOW_WIDTH=3, WINDOW_HEIGHT=4, WINDOW_PALETTE_NUM=5,
 *  WINDOW_BASE_BLOCK=6). */
export const WINDOW_BG = 0;
export const WINDOW_TILEMAP_LEFT = 1;
export const WINDOW_TILEMAP_TOP = 2;
export const WINDOW_WIDTH = 3;
export const WINDOW_HEIGHT = 4;
export const WINDOW_PALETTE_NUM = 5;
export const WINDOW_BASE_BLOCK = 6;

export function GetWindowAttribute(windowId: number, attributeId: number): number {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return 0;
  const t = gw.template;
  switch (attributeId) {
    case WINDOW_BG: return t.bg;
    case WINDOW_TILEMAP_LEFT: return t.tilemapLeft;
    case WINDOW_TILEMAP_TOP: return t.tilemapTop;
    case WINDOW_WIDTH: return t.width;
    case WINDOW_HEIGHT: return t.height;
    case WINDOW_PALETTE_NUM: return t.paletteNum;
    case WINDOW_BASE_BLOCK: return t.baseBlock;
    default: return 0;
  }
}

/** Extracts the packed 4bpp tiles of the window (tile-major: row 0 tiles then row 1…), for the
 *  text→sprite rendering (DrawTextWindowAndBufferTiles: PC box title, box choice popup).
 *  Our pixelBuffer is linear 1 byte/pixel → repacked into 8×8 tiles, 2 pixels/byte. */
export function ExtractWindowTiles4bpp(windowId: number): Uint8Array {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return new Uint8Array(0);
  const w = gw.win;
  const out = new Uint8Array(w.widthTiles * w.heightTiles * 32);
  let o = 0;
  for (let ty = 0; ty < w.heightTiles; ty++) {
    for (let tx = 0; tx < w.widthTiles; tx++) {
      for (let py = 0; py < 8; py++) {
        for (let px = 0; px < 8; px += 2) {
          const i0 = (ty * 8 + py) * w.widthPx + tx * 8 + px;
          out[o++] = (w.pixelBuffer[i0] & 0xF) | ((w.pixelBuffer[i0 + 1] & 0xF) << 4);
        }
      }
    }
  }
  return out;
}

export function AddWindow(template: WindowTemplate): number {
  const win = createWindow(template.width, template.height, template.paletteNum);
  const id = nextWindowId++;
  gWindows.push({ id, win, template, tilemapDirty: false });
  return id;
}

/** 1:1 decomp `u16 AddWindow8Bit(const struct WindowTemplate *)` (window.c) — allocates an
 *  8bpp window. The decomp allocates the tile-data in RAM and does NOT touch VRAM at
 *  creation (the gfx is only copied at the explicit `CopyWindowToVram`). Engine adaptation:
 *  our `AddWindow` leaves `needsFlush=true` (the 1st `flushDirtyWindows` copies the still
 *  empty buffer); we reset it to false here so as NOT to overwrite an already-loaded frame
 *  that overlaps the `baseBlock` until the window is explicitly drawn
 *  (e.g. YesNo frame tiles 0xB-0x13 vs MultiMove `baseBlock` 0xA on BG0). */
export function AddWindow8Bit(template: WindowTemplate): number {
  const id = AddWindow(template);
  const gw = gWindows.find((w) => w.id === id);
  if (gw) gw.win.needsFlush = false;
  return id;
}

export function RemoveWindow(windowId: number): void {
  const idx = gWindows.findIndex((w) => w.id === windowId);
  if (idx >= 0) gWindows.splice(idx, 1);
}

export function FreeAllWindowBuffers(): void {
  gWindows = [];
  nextWindowId = 0;
}

export function FillWindowPixelBuffer(windowId: number, fillValue: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  fillWindowPixelBuffer(gw.win, fillValue);
}

/** Functional equivalent of the decomp `GetWindowAttribute(windowId, WINDOW_TILE_DATA)`,
 *  which returns `(u8*)` to the window's packed 4bpp tile-data.
 *
 *  Our layout differs: pixelBuffer is a linear row-major 1 byte/pixel (idx
 *  0-15) — a 1:1 semantic equivalent (= image content), not the byte format
 *  (= 4bpp tile-arranged in the decomp). The bulk copies (the decomp's CpuCopy32)
 *  become bulk copies on the pixelBuffer (Uint8Array) here.
 *
 *  Typical use (= item_menu.c:2438/:2442 PrintPocketNames + slide):
 *  snapshot the pixelBuffer of a temp window, then copy slices into
 *  another window.
 *
 *  Returns the live Uint8Array reference (mutation = writes the buffer). */
export function GetWindowPixelBuffer(windowId: number): Uint8Array | null {
  const gw = gWindows.find((w) => w.id === windowId);
  return gw ? gw.win.pixelBuffer : null;
}

/** Marks a window's pixelBuffer as modified (forces a flush at the next
 *  CopyWindowToVram / flushDirtyWindows). Call when writing the pixelBuffer directly,
 *  bypassing AddTextPrinter (= the slide's bulk copy). */
export function MarkWindowDirty(windowId: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (gw) gw.win.needsFlush = true;
}

/** 1:1 decomp `CopyToWindowPixelBuffer(u8 windowId, const void *src, u16 size,
 *  u16 tileOffset)` (window.c) — copies a 4bpp TILE-ARRANGED gfx into the window's
 *  buffer. Our pixelBuffer being linear row-major 1 byte/pixel, we
 *  unpack tile by tile. `size` in BYTES (0 = the whole window, 1:1 decomp
 *  which then reads windowWidth*windowHeight*TILE_SIZE_4BPP), `tileOffset` in tiles. */
export function CopyToWindowPixelBuffer(windowId: number, src: Uint8Array, size: number, tileOffset: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  const widthTiles = gw.template.width;
  const heightTiles = gw.template.height;
  const totalTiles = widthTiles * heightTiles;
  const nTiles = Math.min(
    size > 0 ? Math.floor(size / 32) : totalTiles,
    totalTiles - tileOffset,
    Math.floor(src.length / 32),
  );
  const buf = gw.win.pixelBuffer;
  const rowW = widthTiles * 8;
  for (let t = 0; t < nTiles; t++) {
    const tileIdx = tileOffset + t;
    const tx = (tileIdx % widthTiles) * 8;
    const ty = Math.floor(tileIdx / widthTiles) * 8;
    for (let py = 0; py < 8; py++) {
      for (let pxPair = 0; pxPair < 4; pxPair++) {
        const byte = src[t * 32 + py * 4 + pxPair];
        const off = (ty + py) * rowW + tx + pxPair * 2;
        buf[off] = byte & 0xF;
        buf[off + 1] = (byte >> 4) & 0xF;
      }
    }
  }
  gw.win.needsFlush = true;
}

export function CopyWindowToVram(windowId: number, mode: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  // mode: COPYWIN_FULL=3, COPYWIN_GFX=2 — we do the same thing for now
  copyPixelBufferToVram(gw.win, gw.template.bg, gw.template.baseBlock);
}

// 8bpp (256 colours) — used by the PC MultiMove (caught icons drawn in a BG0
// 256-colour then scrolled). The renderer reads these tiles via decodeTile8bpp (bg-layer.ts:70,126:
// tileSizeBytes=64, tile at tileId*64) when the BG is in BGCNT_256COLOR + paletteMode=1.

/** 1:1 decomp `copyPixelBufferToVram8Bit` (8bpp path) — writes the pixelBuffer (already 1 byte/pixel =
 *  natural 8bpp format) to VRAM: 64 bytes/tile, 1 byte/pixel (index 0-255), row-major layout per tile
 *  identical to decodeTile8bpp (baseOffset = tileId*64, out[row*8+col] = charData[base + row*8 + col]). */
function copyPixelBufferToVram8Bit(win: Window, bgIdx: number, baseBlock: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const bgLayer = rt.gba.bg(bgIdx as 0 | 1 | 2 | 3);
  const vram = bgLayer.vram;
  const baseTile = bgLayer.config.baseTile ?? 0;
  const widthTiles = win.widthTiles;
  const heightTiles = win.heightTiles;
  const buf = win.pixelBuffer;
  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileId = baseTile + baseBlock + ty * widthTiles + tx;
      const tileOffset = tileId * 64; // TILE_BYTES_8BPP
      if (tileOffset + 64 > vram.length) continue;
      for (let row = 0; row < 8; row++) {
        const srcRowStart = (ty * 8 + row) * win.widthPx + tx * 8;
        const dstRowStart = tileOffset + row * 8;
        for (let col = 0; col < 8; col++) vram[dstRowStart + col] = buf[srcRowStart + col] & 0xFF;
      }
    }
  }
  win.needsFlush = false;
}

/** 1:1 decomp `FillWindowPixelBuffer8Bit(u8 windowId, u8 fillValue)` (window.c:647) — fills the whole
 *  8bpp tileData. Our pixelBuffer = 1 byte/pixel → direct fill (mask 0xFF instead of 0x0F). */
export function FillWindowPixelBuffer8Bit(windowId: number, fillValue: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  gw.win.pixelBuffer.fill(fillValue & 0xFF);
  gw.win.needsFlush = true;
}

/** 1:1 decomp `CopyWindowToVram8Bit(u8 windowId, u8 mode)` (window.c:684). Like CopyWindowToVram
 *  (4bpp), our engine writes the tiles here; the tilemap is set by PutWindowTilemap. */
export function CopyWindowToVram8Bit(windowId: number, mode: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  void mode; // COPYWIN_GFX=2 / FULL=3: both copy the tiles (MAP alone = never used by MultiMove)
  copyPixelBufferToVram8Bit(gw.win, gw.template.bg, gw.template.baseBlock);
}

export function PutWindowTilemap(windowId: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  writeWindowTilemap(gw, false);
}

export function ClearWindowTilemap(windowId: number): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  writeWindowTilemap(gw, true);
}

/** 1:1 decomp `void PutWindowRectTilemap(u8 windowId, u8 x, u8 y, u8 width, u8 height)`
 *  (window.c:371-391): sets the RECTANGLE (x,y,w,h) of the window in the BG tilemap
 *  (sequential tiles from baseBlock, row by row). Impl migrated from
 *  pokenav_region_map.ts (consolidation item 1 — window.ts was frozen when the
 *  region map workstream started). */
export function PutWindowRectTilemap(windowId: number, x: number, y: number, width: number, height: number): void {
  const bg = GetWindowAttribute(windowId, WINDOW_BG);
  const winWidth = GetWindowAttribute(windowId, WINDOW_WIDTH);
  // 1:1 :374 currentRow = baseBlock + (y * width) + x + GetBgAttribute(bg, BG_ATTR_BASETILE)
  let currentRow = GetWindowAttribute(windowId, WINDOW_BASE_BLOCK) + (y * winWidth) + x + GetBgAttribute(bg, BG_ATTR_BASETILE);
  for (let i = 0; i < height; ++i) {
    WriteSequenceToBgTilemapBuffer(
      bg,
      currentRow,
      GetWindowAttribute(windowId, WINDOW_TILEMAP_LEFT) + x,
      GetWindowAttribute(windowId, WINDOW_TILEMAP_TOP) + y + i,
      width,
      1,
      GetWindowAttribute(windowId, WINDOW_PALETTE_NUM),
      1);
    currentRow += winWidth;   // 1:1 :389
  }
}

/** 1:1 decomp `window.h` — modes of `CopyWindowToVram` (= COPYWIN_MAP | COPYWIN_GFX).
 *  Our engine treats GFX/MAP/FULL identically (cf. CopyWindowToVram). */
export const COPYWIN_NONE = 0;
export const COPYWIN_MAP = 1;
export const COPYWIN_GFX = 2;
export const COPYWIN_FULL = 3;

/** 1:1 decomp `window.c:525 CallWindowFunction(u8 windowId, void (*func)(u8,u8,u8,u8,u8,u8))`:
 *    struct WindowTemplate window = gWindows[windowId].window;
 *    func(window.bg, window.tilemapLeft, window.tilemapTop, window.width, window.height, window.paletteNum);
 *
 *  Calls `func` with the 6 fields of the window's template. Used by the whole
 *  Draw*Frame/Clear*Frame family (menu.c) to pass the window's geometry to the
 *  WindowFunc_* (which set the border tiles in the BG tilemap).
 *
 *  Engine note: `gWindows[windowId]` (direct decomp index) → `.find(id===windowId)`
 *  (windowId is monotonic on the engine side, cf. documented boundary). */
export function CallWindowFunction(
  windowId: number,
  func: (bg: number, tilemapLeft: number, tilemapTop: number, width: number, height: number, paletteNum: number) => void,
): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  const t = gw.template;
  func(t.bg, t.tilemapLeft, t.tilemapTop, t.width, t.height, t.paletteNum);
}

/** Copies all windows whose pixelBuffer was modified to VRAM.
 *  Call after RunTextPrinters() in the main loop. */
export function flushDirtyWindows(): void {
  for (const gw of gWindows) {
    if (gw.win.needsFlush) {
      copyPixelBufferToVram(gw.win, gw.template.bg, gw.template.baseBlock);
    }
  }
}

/** 1:1 decomp `BlitBitmapToWindow(windowId, src, x, y, w, h)` (window.c).
 *
 *  Decomp: copies a 4bpp tile-arranged bitmap (= GBA charData format) into
 *  the window pixel buffer at position (x, y) over dimensions (w, h).
 *
 *  Our pixelBuffer = 1 byte/pixel (= idx 0-15 in the palette) instead of
 *  packed 4bpp. Conversion: for each source pixel, unpack the nibble from
 *  charData (= 32 bytes/tile, row-major in the tile grid).
 *
 *  @param src  4bpp tile-arranged char data (= output of loadIndexedPngStrict).
 *              Layout: tiles 8×8 row-major, within each tile 32 bytes laid out
 *              row-major 4×8 bytes, low nibble = left pixel.
 *  @param srcWidthPx  Width of the source bitmap in pixels (= to compute tileX). */
export function BlitBitmapToWindow(
  windowId: number,
  src: Uint8Array,
  x: number,
  y: number,
  w: number,
  h: number,
  srcWidthPx?: number,
): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  const win = gw.win;
  // Default srcWidthPx = blit width (= source = exactly w×h, source-relative coords).
  const srcW = srcWidthPx ?? w;
  const srcWidthTiles = srcW / 8;
  for (let py = 0; py < h; py++) {
    const dstY = y + py;
    if (dstY < 0 || dstY >= win.heightPx) continue;
    const tileY = (py / 8) | 0;
    const yInTile = py & 7;
    for (let px = 0; px < w; px++) {
      const dstX = x + px;
      if (dstX < 0 || dstX >= win.widthPx) continue;
      const tileX = (px / 8) | 0;
      const xInTile = px & 7;
      const tileIdx = tileY * srcWidthTiles + tileX;
      const byteIdx = tileIdx * 32 + yInTile * 4 + (xInTile >> 1);
      const nibbleShift = (xInTile & 1) * 4;
      const pixel = (src[byteIdx] >> nibbleShift) & 0xF;
      win.pixelBuffer[dstY * win.widthPx + dstX] = pixel;
    }
  }
  win.needsFlush = true;
}

/** 1:1 decomp `BlitBitmapRectToWindow(windowId, pixels, srcX, srcY, srcWidth,
 *  srcHeight, destX, destY, rectWidth, rectHeight)` (window.c:398). Blits a
 *  RECT of the source bitmap (tile-arranged 4bpp) to the window's pixelBuffer.
 *  The sub-rect starts at (srcX, srcY) in the src, size (rectW, rectH),
 *  destination (destX, destY). srcWidth/Height = full dimensions of the src
 *  bitmap (= 128×128 px for gMenuInfoElements_Gfx). */
export function BlitBitmapRectToWindow(
  windowId: number,
  src: Uint8Array,
  srcX: number, srcY: number,
  srcWidth: number, _srcHeight: number,
  destX: number, destY: number,
  rectW: number, rectH: number,
): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  const win = gw.win;
  const srcWidthTiles = srcWidth / 8;
  for (let py = 0; py < rectH; py++) {
    const dstY = destY + py;
    if (dstY < 0 || dstY >= win.heightPx) continue;
    const sy = srcY + py;
    const tileY = (sy / 8) | 0;
    const yInTile = sy & 7;
    for (let px = 0; px < rectW; px++) {
      const dstX = destX + px;
      if (dstX < 0 || dstX >= win.widthPx) continue;
      const sx = srcX + px;
      const tileX = (sx / 8) | 0;
      const xInTile = sx & 7;
      const tileIdx = tileY * srcWidthTiles + tileX;
      const byteIdx = tileIdx * 32 + yInTile * 4 + (xInTile >> 1);
      const nibbleShift = (xInTile & 1) * 4;
      const pixel = (src[byteIdx] >> nibbleShift) & 0xF;
      win.pixelBuffer[dstY * win.widthPx + dstX] = pixel;
    }
  }
  win.needsFlush = true;
}

export function FillWindowPixelRect(
  windowId: number,
  fill: number,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  fillWindowPixelRect(gw.win, fill, x, y, w, h);
}

/** 1:1 decomp `BlitBitmapRectToWindow4BitTo8Bit(u8 windowId, const u8 *pixels,
 *  u16 srcX, srcY, srcWidth, srcHeight, destX, destY, rectWidth, rectHeight,
 *  u8 paletteNum)` (window.c:451) → `BlitBitmapRect4BitTo8Bit(src, dst, destX,
 *  destY, srcX, srcY, rectW, rectH, 0xFF, paletteNum)` (blit.c:106). Blits a
 *  4bpp source rect (tile-arranged, local palette) into the window's 8bpp pixelBuffer:
 *  each 4bpp nibble becomes the 8bpp index `paletteNum*16 + nibble`
 *  (colorKey 0xFF = no transparency, ALL pixels copied, including the 0s).
 *  Our pixelBuffer is LINEAR 1 byte/pixel (cf. BlitBitmapRectToWindow) →
 *  same tile-packed src addressing, dst = `y*widthPx + x`. */
export function BlitBitmapRectToWindow4BitTo8Bit(
  windowId: number,
  src: Uint8Array,
  srcX: number, srcY: number,
  srcWidth: number, _srcHeight: number,
  destX: number, destY: number,
  rectW: number, rectH: number,
  paletteNum: number,
): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  const win = gw.win;
  const palOffsetBits = paletteNum * 16;
  const srcWidthTiles = srcWidth / 8;
  for (let py = 0; py < rectH; py++) {
    const dstY = destY + py;
    if (dstY < 0 || dstY >= win.heightPx) continue;
    const sy = srcY + py;
    const tileY = (sy / 8) | 0;
    const yInTile = sy & 7;
    for (let px = 0; px < rectW; px++) {
      const dstX = destX + px;
      if (dstX < 0 || dstX >= win.widthPx) continue;
      const sx = srcX + px;
      const tileX = (sx / 8) | 0;
      const xInTile = sx & 7;
      const tileIdx = tileY * srcWidthTiles + tileX;
      const byteIdx = tileIdx * 32 + yInTile * 4 + (xInTile >> 1);
      const nibbleShift = (xInTile & 1) * 4;
      const pixel = (src[byteIdx] >> nibbleShift) & 0xF;
      // RENDERER ADAPTATION (≠ decomp): the decomp (colorKey 0xFF) ALSO copies the nibble 0 of the
      // icon's background → OPAQUE index paletteNum*16 = colour 0 of the icon palette
      // ("box-green" 98,156,131). In the real game this green = the box background, so INVISIBLE.
      // Here the box background (wallpaper) has other tints → this opaque background makes a visible
      // SQUARE that even hides the hand cursor. We SKIP nibble 0 (index 0 stays transparent,
      // set by FillWindowPixelBuffer8Bit): the selected icon appears cleanly on the real
      // box background, without a square — rendering identical to the original game.
      if (pixel === 0) continue;
      win.pixelBuffer[dstY * win.widthPx + dstX] = palOffsetBits + pixel;
    }
  }
  win.needsFlush = true;
}

/** 1:1 decomp `FillWindowPixelRect8Bit(u8 windowId, u8 fillValue, u16 x, u16 y,
 *  u16 width, u16 height)` (window.c:673) → `FillBitmapRect8Bit` (blit.c:184).
 *  Fills a rect of the 8bpp pixelBuffer with fillValue (full byte, mask 0xFF
 *  instead of 0x0F). pixelBuffer LINEAR → `y*widthPx + x`. */
export function FillWindowPixelRect8Bit(
  windowId: number,
  fill: number,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  const win = gw.win;
  const value = fill & 0xFF;
  for (let py = 0; py < h; py++) {
    const dstY = y + py;
    if (dstY < 0 || dstY >= win.heightPx) continue;
    const rowBase = dstY * win.widthPx;
    for (let px = 0; px < w; px++) {
      const dstX = x + px;
      if (dstX < 0 || dstX >= win.widthPx) continue;
      win.pixelBuffer[rowBase + dstX] = value;
    }
  }
  win.needsFlush = true;
}

/** 1:1 decomp `src/window.c:478 ScrollWindow(u8 windowId, u8 direction,
 *  u8 distance, u8 fillValue)`.
 *
 *  Decomp: operates on `gWindows[windowId].tileData` (4bpp tile-packed,
 *  32 bytes/tile, GBA layout) via the MOVE_TILES_DOWN/UP macros. `distance`
 *  = pixels (rows). The NET EFFECT:
 *   - direction 0: `data[k] = data[k+dist]` (k increasing) → the content
 *     moves toward the LOW addresses = scroll UP visually; what
 *     overflows (`srcOffset >= size`) is filled with fillValue → BOTTOM fill.
 *   - direction 1: `tileData += size-4` then `data[end-k] = data[end-k-dist]`
 *     → content toward the HIGH addresses = scroll DOWN; TOP fill.
 *   - direction 2: `break` (no-op).
 *
 *  ARCHITECTURE NOTE (= same justification as `scrollWindow`
 *  gba-text-printer.ts:241-258 + `blitGlyphToWindow`:331): our
 *  pixelBuffer is LINEAR row-major 1 byte/pixel (not tile-packed 4bpp),
 *  so the literal transcription of the MOVE_TILES offsets does not apply
 *  — we port the EXACT NET EFFECT (shift of `distance` rows + fill of the
 *  empty part), strictly equivalent to the decomp's observable behaviour.
 *
 *  list_menu.c:794 `ScrollWindow(win, 1, count*yMul, PIXEL_FILL(fill))`
 *  (selection ↑ = new content at the top, existing content goes down);
 *  :808 `ScrollWindow(win, 0, count*yMul, …)` (selection ↓ = content goes up,
 *  new at the bottom). PrintEntries + FillWindowPixelRect (1:1 list_menu) then
 *  place the new content — ScrollWindow ONLY does the shift + fill of the empty part. */
export function ScrollWindow(
  windowId: number,
  direction: number,
  distance: number,
  fillValue: number,
): void {
  const gw = gWindows.find((w) => w.id === windowId);
  if (!gw) return;
  const buf = gw.win.pixelBuffer;
  const stride = gw.win.widthPx;
  const heightPx = gw.win.heightPx;
  const fill = fillValue & 0x0F; // our buffer = 1 byte/pixel (low nibble)
  // 1:1 decomp: distance >= window height → the whole buffer overflows
  // (srcOffset >= size for all) → entirely filled with fillValue.
  if (distance <= 0) return;
  if (distance >= heightPx) {
    buf.fill(fill);
    gw.win.needsFlush = true;
    return;
  }
  if (direction === 0) {
    // content UP, fill BOTTOM (= scrollWindow gba-text-printer:248).
    buf.copyWithin(0, distance * stride, heightPx * stride);
    buf.fill(fill, (heightPx - distance) * stride, heightPx * stride);
    gw.win.needsFlush = true;
  } else if (direction === 1) {
    // content DOWN, fill TOP.
    buf.copyWithin(distance * stride, 0, (heightPx - distance) * stride);
    buf.fill(fill, 0, distance * stride);
    gw.win.needsFlush = true;
  }
  // direction === 2 (or other): 1:1 decomp `case 2: break;` → no-op.
}

// ─── BG Template API ─────────────────────────────────────────────────────────

export function InitBgsFromTemplates(bgMode: number, templates: readonly BgTemplate[], _count: number): void {
  // 1:1 bg.c:326 `SetBgModeInternal(bgMode)`: the FIRST parameter is the video mode
  // (DISPCNT bits 0-2 — mode 1 = BG2 affine, mode 2 = BG2+BG3 affine).
  // The old port IGNORED it → every affine screen initialised by templates stayed
  // rendered in text mode (fly map: 64×64 8bpp map interlaced in bands,
  // consolidation item 5). SetBgMode = RMW DISPCNT, idempotent for the screens
  // that already set it explicitly (pokenav_region_map).
  SetBgMode(bgMode);
  for (const t of templates) {
    InitBgFromTemplate(t);
  }
}

export function InitBgFromTemplate(template: BgTemplate): void {
  const rt = getRuntime();
  if (!rt) return;
  const cfg = rt.gba.bg(template.bg as 0 | 1 | 2 | 3).config;
  cfg.charBaseIndex = template.charBaseIndex as 0 | 1 | 2 | 3;
  cfg.mapBaseIndex = template.mapBaseIndex;
  cfg.screenSize = template.screenSize as 0 | 1 | 2 | 3;
  cfg.paletteMode = template.paletteMode as 0 | 1;
  cfg.priority = template.priority;
  // 1:1 decomp bg.c:334/360 `sGpuBgConfigs2[bg].baseTile = template->baseTile`.
  cfg.baseTile = template.baseTile ?? 0;
}

// 1:1 decomp `enum { BG_ATTR_* }` (include/bg.h:6-15).
export const BG_ATTR_CHARBASEINDEX = 1;
export const BG_ATTR_MAPBASEINDEX = 2;
export const BG_ATTR_SCREENSIZE = 3;
export const BG_ATTR_PALETTEMODE = 4;
export const BG_ATTR_MOSAIC = 5;
export const BG_ATTR_WRAPAROUND = 6;
export const BG_ATTR_PRIORITY = 7;
export const BG_ATTR_METRIC = 8;
export const BG_ATTR_TYPE = 9;
export const BG_ATTR_BASETILE = 10;

/** 1:1 decomp `u16 GetBgAttribute(u8 bg, u8 attributeId)` (bg.c:504-545) — reads the
 *  BG config (the decomp's METRIC/TYPE cases, not consumed by the port, return -1). */
export function GetBgAttribute(bg: number, attributeId: number): number {
  const rt = getRuntime();
  if (!rt) return 0xFFFF;
  const cfg = rt.gba.bg(bg as 0 | 1 | 2 | 3).config as unknown as Record<string, unknown>;
  switch (attributeId) {
    case BG_ATTR_CHARBASEINDEX: return (cfg.charBaseIndex as number) ?? 0;
    case BG_ATTR_MAPBASEINDEX: return (cfg.mapBaseIndex as number) ?? 0;
    case BG_ATTR_SCREENSIZE: return (cfg.screenSize as number) ?? 0;
    case BG_ATTR_PALETTEMODE: return (cfg.paletteMode as number) ?? 0;
    case BG_ATTR_PRIORITY: return (cfg.priority as number) ?? 0;
    case BG_ATTR_MOSAIC: return cfg.mosaic ? 1 : 0;
    case BG_ATTR_WRAPAROUND: return cfg.wraparound ? 1 : 0;
    case BG_ATTR_BASETILE: return (cfg.baseTile as number) ?? 0;
    default: return 0xFFFF;
  }
}

/** 1:1 decomp `SetBgControlAttributes` (bg.c:99-143): writes the BG config field by field,
 *  sentinel 0xFF = "do not touch". The .c ends with
 *  `sGpuBgConfigs.configs[bg].visible = 1` — faithful here; as on GBA, the
 *  effective visibility stays driven by DISPCNT (applyDispCnt rewrites
 *  config.visible), so a caller that sets DISPCNT again afterwards re-hides the BG. */
function SetBgControlAttributes(bg: number, charBaseIndex: number, mapBaseIndex: number,
  screenSize: number, paletteMode: number, priority: number, mosaic: number, wraparound: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (bg > 3 || bg < 0) return;  // 1:1 `if (!IsInvalidBg(bg))` (bg.c:101)
  const cfg = rt.gba.bg(bg as 0 | 1 | 2 | 3).config;
  if (charBaseIndex !== 0xFF) cfg.charBaseIndex = charBaseIndex as 0 | 1 | 2 | 3;
  if (mapBaseIndex !== 0xFF) cfg.mapBaseIndex = mapBaseIndex;
  if (screenSize !== 0xFF) cfg.screenSize = screenSize as 0 | 1 | 2 | 3;
  if (paletteMode !== 0xFF) cfg.paletteMode = paletteMode as 0 | 1;
  if (priority !== 0xFF) cfg.priority = priority;
  if (mosaic !== 0xFF) cfg.mosaic = !!mosaic;
  if (wraparound !== 0xFF) cfg.wraparound = !!wraparound;
  cfg.visible = true;  // 1:1 bg.c:141
}

/** 1:1 decomp `SetBgAttribute(u8 bg, u8 attributeId, u8 value)` (bg.c:476-502).
 *  Consumed by evolution_scene (StartBgAnimation/RestoreBgAfterAnim: demotion of
 *  BG1/BG2 to prio 2 so that the OBJ prio 2 mons and prio 1 sparkles pass IN FRONT of the
 *  background) and battle_intro (charbase). 🐛 fix 2026-07-02: did NOT exist ANYWHERE
 *  (call-sites as `rt.SetBgAttribute?.()` = silent no-op) → the evolution scene's
 *  background rendered OVER the cycle silhouettes and the sparks. */
export function SetBgAttribute(bg: number, attributeId: number, value: number): void {
  switch (attributeId) {
    case BG_ATTR_CHARBASEINDEX:
      SetBgControlAttributes(bg, value, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF);
      break;
    case BG_ATTR_MAPBASEINDEX:
      SetBgControlAttributes(bg, 0xFF, value, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF);
      break;
    case BG_ATTR_SCREENSIZE:
      SetBgControlAttributes(bg, 0xFF, 0xFF, value, 0xFF, 0xFF, 0xFF, 0xFF);
      break;
    case BG_ATTR_PALETTEMODE:
      SetBgControlAttributes(bg, 0xFF, 0xFF, 0xFF, value, 0xFF, 0xFF, 0xFF);
      break;
    case BG_ATTR_PRIORITY:
      SetBgControlAttributes(bg, 0xFF, 0xFF, 0xFF, 0xFF, value, 0xFF, 0xFF);
      break;
    case BG_ATTR_MOSAIC:
      SetBgControlAttributes(bg, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, value, 0xFF);
      break;
    case BG_ATTR_WRAPAROUND:
      SetBgControlAttributes(bg, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, value);
      break;
  }
}

// 1:1 decomp `sGpuBgConfigs.bgVisibilityAndMode` (bg.c:36) — we model ONLY the
// bits 0-2 (staged video mode); the BG visibility (bits 8-11) is carried by config.visible.
// SetBgModeInternal writes these bits; SyncBgVisibilityAndMode (ShowBg/HideBg) pushes them back
// into DISPCNT. ESSENTIAL because the scene inits write DISPCNT=OBJ_ON|OBJ_1D_MAP AFTER
// SetBgMode (clears bits 0-2) and rely on ShowBg to restore the mode — otherwise
// an affine BG2/BG3 (rayquaza scene 2/5 "takes flight"/"chases away": Mode 1) falls back to
// 4bpp text (checkerboard + fragments). Closes the "Sync* not ported" gap (gfx-substrate audit 2026-07-02).
let sBgVisibilityAndMode = 0;

/** 1:1 decomp `static void SyncBgVisibilityAndMode(void)` (bg.c:234):
 *  `SetGpuReg(DISPCNT, (GetGpuReg(DISPCNT) & ~ALL_BG_AND_MODE) | bgVisibilityAndMode)`.
 *  Here we re-inject ONLY bits 0-2 (mode); the BG-on/OBJ/win bits are already
 *  round-tripped by GetGpuReg from the configs → preserved (idempotent RMW outside the mode). */
function SyncBgVisibilityAndMode(): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.SetGpuReg(0x00 /* REG_OFFSET_DISPCNT */, (rt.GetGpuReg(0x00) & ~0x7) | (sBgVisibilityAndMode & 0x7));
}

/** = decomp `ShowBg(bg)` (bg.c:464: `ShowBgInternal` + `SyncBgVisibilityAndMode`).
 *  SUBSTRATE ADAPTATION: `config.visible` carries the visibility (the compositor reads the
 *  config each frame); we add Sync* to restore the video MODE in DISPCNT. */
export function ShowBg(bg: number): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.bg(bg as 0 | 1 | 2 | 3).config.visible = true;
  SyncBgVisibilityAndMode();
}

/** = decomp `HideBg(bg)` (bg.c:470) — same adaptation as ShowBg. */
export function HideBg(bg: number): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.bg(bg as 0 | 1 | 2 | 3).config.visible = false;
  SyncBgVisibilityAndMode();
}

// 1:1 bg.c `sGpuBgConfigs2[bg].bg_x/bg_y`: persistent BG coordinates in Q8.8 (s32).
// Needed because ChangeBgX/Y RETURN the coord (the Pokénav LoopedTasks compare
// `ChangeBgY(0,384,ADD) >= 0x2000` — with void, the slide looped forever) and
// GetBgX/GetBgY read it back (pokenav_list MoveListWindow). The HOFS/VOFS registers
// only keep `>>8 & 0x1FF` of it (9 hardware bits).
const sBgCoords: { x: number; y: number }[] = [
  { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 },
];

/** 1:1 `u32 ChangeBgY(u8 bg, s32 value, u8 op)` (bg.c:698) — text mode (VOFS);
 *  BG_COORD_SET=0 / ADD=1 / SUB=2; returns bg_y (Q8.8). The decomp's IsInvalidBg32/
 *  VISIBLE checks are not ported (harness without these attributes; callers pass valid bgs). */
export function ChangeBgY(bg: number, value: number, mode: number): number {
  switch (mode) {
    case 0: sBgCoords[bg].y = value; break;        // BG_COORD_SET
    case 1: sBgCoords[bg].y += value; break;       // BG_COORD_ADD
    case 2: sBgCoords[bg].y -= value; break;       // BG_COORD_SUB
  }
  const rt = getRuntime();
  if (rt) rt.gba.bg(bg as 0 | 1 | 2 | 3).config.vofs = (sBgCoords[bg].y >> 8) & 0x1FF;
  return sBgCoords[bg].y;
}

/** 1:1 `s32 GetBgY(u8 bg)` (bg.c:762): returns sGpuBgConfigs2[bg].bg_y (Q8.8). */
export function GetBgY(bg: number): number {
  return sBgCoords[bg].y;
}

/** 1:1 `s32 GetBgX(u8 bg)` (bg.c:750): returns sGpuBgConfigs2[bg].bg_x (Q8.8). */
export function GetBgX(bg: number): number {
  return sBgCoords[bg].x;
}

/** 1:1 `u32 ChangeBgX(u8 bg, s32 value, u8 op)` (bg.c:646) — text mode (HOFS);
 *  SET=0 / ADD=1 / SUB=2; returns bg_x (Q8.8). Cf. ChangeBgY for sBgCoords. */
export function ChangeBgX(bg: number, value: number, mode: number): number {
  switch (mode) {
    case 0: sBgCoords[bg].x = value; break;        // BG_COORD_SET
    case 1: sBgCoords[bg].x += value; break;       // BG_COORD_ADD
    case 2: sBgCoords[bg].x -= value; break;       // BG_COORD_SUB
  }
  const rt = getRuntime();
  if (rt) rt.gba.bg(bg as 0 | 1 | 2 | 3).config.hofs = (sBgCoords[bg].x >> 8) & 0x1FF;
  return sBgCoords[bg].x;
}

export function ResetBgsAndClearDma3BusyFlags(_mode: number): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 ResetBgs (bg.c:51-55): `sGpuBgConfigs.bgVisibilityAndMode = 0` — resets the staged
  // video mode to 0 at EVERY screen init (otherwise a previous affine screen [rayquaza Mode 1]
  // would leave the staging at 1 and the next ShowBg→Sync would re-set BG2 affine on a
  // text screen → black overworld on return from a cutscene).
  sBgVisibilityAndMode = 0;
  // 1:1 ResetBgs: the BG tilemap pointers are reset → no BG is any longer "owned"
  // by a screen (InitWindows will whiten freely again).
  _bgScreenTilemapOwned.clear();
  for (let i = 0; i < 4; i++) {
    const cfg = rt.gba.bg(i as 0 | 1 | 2 | 3).config;
    cfg.visible = false;
    cfg.hofs = 0;
    cfg.vofs = 0;
    cfg.charBaseIndex = 0;
    cfg.mapBaseIndex = 0;
    cfg.screenSize = 0;
    cfg.paletteMode = 0;
    cfg.priority = 0;
  }
}

/** 1:1 decomp `ResetVramOamAndBgCntRegs(void)` (menu_helpers.c:94):
 *    SetGpuReg(DISPCNT, 0); SetGpuReg(BG3/2/1/0CNT, 0);
 *    CpuFill16(0, VRAM, VRAM_SIZE); CpuFill32(0, OAM, OAM_SIZE);
 *    CpuFill16(0, PLTT, PLTT_SIZE);
 *
 *  SHARED screen-init block (decomp: ~10 screens call it). Before this
 *  function, each screen re-implemented it INLINE — including `bag-menu` in an
 *  INCOMPLETE way (it lacked the real PLTT RAM clear → overworld colour residue,
 *  bug session 129). Here 1:1 net-effect: the PLTT clear = the staging buffers
 *  (gPlttBufferUnfaded/Faded) AND the hardware PLTT RAM (gba.palette.loadBg/Obj
 *  Range, = bypassing `bufferTransferDisabled`), i.e. the equivalent of
 *  `CpuFill16(0, PLTT, PLTT_SIZE)`. */
export function ResetVramOamAndBgCntRegs(): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.SetGpuReg(0x00, 0); // DISPCNT
  rt.SetGpuReg(0x08, 0); rt.SetGpuReg(0x0A, 0); rt.SetGpuReg(0x0C, 0); rt.SetGpuReg(0x0E, 0); // BG0-3CNT
  rt.gba.vram.fill(0);
  for (let i = 0; i < rt.gba.oam.length; i++) {
    const oam = rt.gba.oam[i];
    oam.visible = false; oam.x = 0; oam.y = 0;
    oam.tileId = 0; oam.paletteBank = 0; oam.affineMode = 0;
  }
  for (let i = 0; i < 512; i++) { rt.gPlttBufferUnfaded.set(i, 0); rt.gPlttBufferFaded.set(i, 0); }
  for (let i = 0; i < 256; i++) rt.gba.palette.loadBgRange(i, [0]);
  for (let i = 0; i < 256; i++) rt.gba.palette.loadObjRange(i, [0]);
}

/** 1:1 decomp `ResetAllBgsCoordinates(void)` (menu_helpers.c:106):
 *  ChangeBgX/Y(0..3, 0, BG_COORD_SET) — resets hofs/vofs of the 4 BGs to 0.
 *  (Safe: `SetGpuReg(BGxHOFS/VOFS, 0)` writes the SAME `cfg.hofs/vofs` as
 *  ChangeBgX/Y, cf. decomp-runtime.SetGpuReg.) Called in their InitBGs by
 *  bag (item_menu.c), party (party_menu.c), summary (pokemon_summary_screen.c). */
export function ResetAllBgsCoordinates(): void {
  ChangeBgX(0, 0, 0); ChangeBgY(0, 0, 0);  // BG_COORD_SET = mode 0
  ChangeBgX(1, 0, 0); ChangeBgY(1, 0, 0);
  ChangeBgX(2, 0, 0); ChangeBgY(2, 0, 0);
  ChangeBgX(3, 0, 0); ChangeBgY(3, 0, 0);
}

// ─── BG affine (bg.c:244-283 SetBgAffineInternal / bg.c:772 SetBgAffine) ──────
// Transcribed 1:1 (double write BG2PA bg.c:274+278 included). The only caller
// of the decomp is rayquaza_scene.c (legendary climax), not yet ported — but the
// full chain is WIRED and exercised by the harness tool `dev.gfx.affineTest`
// (dev-gfx-tools.ts): SetBgAffine → video-mode gate (GetGpuReg DISPCNT & 7 ≡
// GetBgMode bg.c:64, the port has no bgVisibilityAndMode staging) → BgAffineSet
// → 8 SetGpuReg writes BG2PA..BG2Y_H → compositor branches to affine (fix-affine-bg.md).

interface BgAffineSrcData { texX: number; texY: number; scrX: number; scrY: number; sx: number; sy: number; alpha: number; }
interface BgAffineDstData { pa: number; pb: number; pc: number; pd: number; dx: number; dy: number; }

/** 1:1 BIOS `BgAffineSet(src, dst, count)` (SWI 0x0E, libagbsyscall) — computes the
 *  BG affine matrix (pa/pb/pc/pd, s16 Q8.8) + reference point (dx/dy, s32 28.8)
 *  from texture centre (texX/texY, 28.8), screen centre (scrX/scrY, s16), scales
 *  (sx/sy, Q8.8: 256 = 1 texel/pixel) and angle (alpha, u16: 0x10000 = full turn,
 *  only bits 8-15 count — GBATEK "BgAffineSet ... theta 8bit fractional").
 *  BIOS semantics (GBATEK SWI 0Eh): pa=sx·cos, pb=−sx·sin, pc=sy·sin, pd=sy·cos;
 *  dx = texX − (pa·scrX + pb·scrY), dy = texY − (pc·scrX + pd·scrY) — dx/dy computed
 *  from the coefficients ALREADY truncated to s16 (= real BIOS, cf. HLE NanoBoyAdvance).
 *  Rounding/precision = the port's precedent (trig.c Q8.8): PanFadeAndZoomScreen
 *  (decomp-globals.ts:1117) + ObjAffineSet (pokemon_animation.ts:142) — gSineTable
 *  Q8.8 index alpha>>8, negation BEFORE the arithmetic shift `(-sin*sx)>>8` (= real
 *  BIOS, truncation toward −∞), instead of the BIOS Q1.14 table (>>14): deviation ≤ 1/256
 *  per coefficient, accepted (same choice as the 2 precedents cited). */
function BgAffineSet(src: BgAffineSrcData, dest: BgAffineDstData, count: number): void {
  for (let i = 0; i < count; i++) {
    const sinIdx = (src.alpha >> 8) & 0xFF;
    const cosIdx = (sinIdx + 64) & 0xFF;
    const sin = gSineTable[sinIdx];
    const cos = gSineTable[cosIdx];
    dest.pa = (cos * src.sx) >> 8;
    dest.pb = (-sin * src.sx) >> 8;
    dest.pc = (sin * src.sy) >> 8;
    dest.pd = (cos * src.sy) >> 8;
    dest.dx = src.texX - (src.scrX * dest.pa + src.scrY * dest.pb);
    dest.dy = src.texY - (src.scrX * dest.pc + src.scrY * dest.pd);
  }
}

/** 1:1 decomp `static void SetBgAffineInternal(u8 bg, s32 srcCenterX, s32 srcCenterY,
 *  s16 dispCenterX, s16 dispCenterY, s16 scaleX, s16 scaleY, u16 rotationAngle)`
 *  (bg.c:244-283). Guards mode/bg (`bgVisibilityAndMode & 7` → our DISPCNT mode via
 *  GetGpuReg), BgAffineSet, then pushes BG2PA-PD + BG2X/Y via SetGpuReg. The double
 *  write BG2PA (bg.c:274 then :278) is transcribed faithfully. */
function SetBgAffineInternal(
  bg: number, srcCenterX: number, srcCenterY: number,
  dispCenterX: number, dispCenterY: number,
  scaleX: number, scaleY: number, rotationAngle: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  switch (rt.GetGpuReg(0x00 /* DISPCNT */) & 0x7) {
    default:
    case 0:
      return;
    case 1:
      if (bg !== 2) return;
      break;
    case 2:
      if (bg !== 2 && bg !== 3) return;
      break;
  }

  const src: BgAffineSrcData = {
    texX: srcCenterX, texY: srcCenterY,
    scrX: dispCenterX, scrY: dispCenterY,
    sx: scaleX, sy: scaleY, alpha: rotationAngle,
  };
  const dest: BgAffineDstData = { pa: 0, pb: 0, pc: 0, pd: 0, dx: 0, dy: 0 };
  BgAffineSet(src, dest, 1);

  rt.SetGpuReg(REG_OFFSET_BG2PA, dest.pa);
  rt.SetGpuReg(REG_OFFSET_BG2PB, dest.pb);
  rt.SetGpuReg(REG_OFFSET_BG2PC, dest.pc);
  rt.SetGpuReg(REG_OFFSET_BG2PD, dest.pd);
  rt.SetGpuReg(REG_OFFSET_BG2PA, dest.pa);
  rt.SetGpuReg(REG_OFFSET_BG2X_L, dest.dx & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_BG2X_H, (dest.dx >> 16) & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_BG2Y_L, dest.dy & 0xFFFF);
  rt.SetGpuReg(REG_OFFSET_BG2Y_H, (dest.dy >> 16) & 0xFFFF);
}

/** 1:1 decomp `void SetBgAffine(u8 bg, s32 srcCenterX, s32 srcCenterY, s16 dispCenterX,
 *  s16 dispCenterY, s16 scaleX, s16 scaleY, u16 rotationAngle)` (bg.c:772-775) —
 *  wrapper of SetBgAffineInternal. The decomp's only caller = rayquaza_scene.c (to port);
 *  exercised in the meantime by `dev.gfx.affineTest` (full chain, cf. block above). */
export function SetBgAffine(
  bg: number, srcCenterX: number, srcCenterY: number,
  dispCenterX: number, dispCenterY: number,
  scaleX: number, scaleY: number, rotationAngle: number,
): void {
  SetBgAffineInternal(bg, srcCenterX, srcCenterY, dispCenterX, dispCenterY, scaleX, scaleY, rotationAngle);
}

// ─── Window helpers ──────────────────────────────────────────────────────────

/** 1:1 decomp `bg.c CreateWindowTemplate(bg, left, top, width, height, paletteNum, baseBlock)`.
 *  Phase E Step 1: used by `CreateYesNoMenuParameterized` to wrap the Window struct. */
export function CreateWindowTemplate(
  bg: number,
  tilemapLeft: number,
  tilemapTop: number,
  width: number,
  height: number,
  paletteNum: number,
  baseBlock: number,
): WindowTemplate {
  return { bg, tilemapLeft, tilemapTop, width, height, paletteNum, baseBlock };
}

// ─── Re-export hub: window frames (menu.c) → mirror `src/game/menu.ts` ───
// The whole window-border family (Draw*Frame / Clear*Frame / WindowFunc_* /
// SetStandardWindowBorderStyle / LoadMessageBoxAndBorderGfx / Menu_LoadStdPal /
// Init*) and the DLG_WINDOW_* constants were RELOCATED into their home file 1:1
// with the decomp, `src/game/menu.ts` (= menu.c). We re-export them here so that the ~15
// existing importers (bag, party, start-menu, bedroom-pc, wallclock, region-map,
// money-box, pokedex, starter-choose, script-opcodes…) that do
// `import { DrawStdFrameWithCustomTileAndPalette, ClearStdWindowAndFrame, … } from
// './gba-window-system'` stay UNCHANGED. `CallWindowFunction` + `COPYWIN_*` (pure HW
// window.c, read the private gWindows) stay defined above.
//
// ⚠️ V3: DLG_WINDOW_BASE_TILE_NUM = 0x200 (EXACT decomp value) — was 0xFC.
// The load (LoadMessageBoxGfx) AND the draw (WindowFunc_DrawDialogueFrame) now
// share 0x200 → self-consistent; VRAM layout 1:1 (textbox window ends at 0x200).
export {
  DrawDialogueFrame,
  DrawStdWindowFrame,
  DrawStdFrameWithCustomTileAndPalette,
  DrawDialogFrameWithCustomTileAndPalette,
  ClearDialogWindowAndFrame,
  ClearStdWindowAndFrame,
  ClearStdWindowAndFrameToTransparent,
  ClearDialogWindowAndFrameToTransparent,
  SetStandardWindowBorderStyle,
  LoadMessageBoxAndBorderGfx,
  LoadMessageBoxAndFrameGfx,
  InitStandardTextBoxWindows,
  InitTextBoxGfxAndPrinters,
  FreeAllOverworldWindowBuffers,
  Menu_LoadStdPal,
  Menu_LoadStdPalAt,
  DLG_WINDOW_BASE_TILE_NUM,
  DLG_WINDOW_PALETTE_NUM,
} from './menu';

// LoadMessageBoxGfx — RELOCATED into the mirror `src/game/text_window.ts`
// (1:1 decomp text_window.c:93). Import from `gba-text-window` (transitional
// hub) or `../../game/text_window`. Exposed to the global scope via the
// `export * from '../../text_window'` of decomp-globals.

// ClearDialogWindowAndFrame / ClearStdWindowAndFrame — RELOCATED into
// `src/game/menu.ts` (menu.c:234/243), re-exported by the hub above.
// (The old engine versions with fill=0 / copyToVram ignored are replaced by
//  the 1:1 decomp: CallWindowFunction + FillWindowPixelBuffer(PIXEL_FILL(1)) +
//  ClearWindowTilemap + CopyWindowToVram if copyToVram.)

export function FillBgTilemapBufferRect_Palette0(
  bg: number,
  tile: number,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  FillBgTilemapBufferRect(bg, tile, x, y, w, h, 0);
}

export function FillBgTilemapBufferRect(
  bg: number,
  tile: number,
  x: number,
  y: number,
  w: number,
  h: number,
  palNum: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const gbaBg = rt.gba.bg(bg as 0 | 1 | 2 | 3);
  const tilemap = gbaBg.tilemap;
  const screenSize = gbaBg.config.screenSize;
  const entry = tile | ((palNum & 0xF) << 12);
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const idx = tileMapIndex(x + tx, y + ty, screenSize);
      if (idx >= 0 && idx < tilemap.length) {
        tilemap[idx] = entry;
      }
    }
  }
}

export function CopyBgTilemapBufferToVram(_bg: number): void {
  // In our engine the tilemap is read directly by the compositor,
  // so no explicit copy to VRAM is needed.
}

/** 1:1 decomp `bg.c CopyToBgTilemapBuffer(u8 bg, const void *src, u16 mode, u16 destOffset)`
 *  — copy raw u16 tilemap entries from `src` into BG tilemap @ destOffset.
 *
 *  Decomp behaviour:
 *    - mode != 0 → CpuCopy16(src, tilemap + destOffset*2, mode)  // mode = bytes
 *    - mode == 0 → LZ77UnCompWram(src, tilemap + destOffset*2)   // src is LZ77
 *
 *  Our engine: we assume `src` is already decompressed (= the .bin extracted by
 *  scripts/extract-png-tiles.mjs are post-LZ77). For mode=0, we copy all
 *  src.length entries. For mode!=0, we copy mode/2 entries.
 *
 *  Foundational: used by every scene that loads a tilemap from ROM
 *  (= naming screen, intro, title, battles, overworld maps, …). */
export function CopyToBgTilemapBuffer(
  bg: number,
  src: Uint16Array,
  mode: number,
  destOffset: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const tilemap = rt.gba.bg(bg as 0 | 1 | 2 | 3).tilemap;
  const numEntries = mode !== 0 ? Math.min(mode >> 1, src.length) : src.length;
  for (let i = 0; i < numEntries && (destOffset + i) < tilemap.length; i++) {
    tilemap[destOffset + i] = src[i];
  }
}

/** 1:1 decomp `bg.c GetBgTilemapBuffer(bg)`:
 *    return sGpuBgConfigs2[bg].tilemap;
 *  Routes to the port's per-BG tilemap buffer of the BG manager (= same access
 *  as CopyToBgTilemapBuffer above). */
export function GetBgTilemapBuffer(bg: number): Uint16Array {
  return getRuntime().gba.bg(bg as 0 | 1 | 2 | 3).tilemap;
}

/** 1:1 decomp `bg.c CopyRectToBgTilemapBuffer(bg, src, srcW, srcH, srcX, srcY, destX, destY, rectW, rectH, palette, baseTile, mode)`.
 *  Simplified: we copy a rectW×rectH rect from src (srcW×srcH) at destX/destY into the BG tilemap. */
export function CopyRectToBgTilemapBuffer(
  bg: number,
  src: Uint16Array,
  srcW: number,
  srcX: number,
  srcY: number,
  destX: number,
  destY: number,
  rectW: number,
  rectH: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const gbaBg = rt.gba.bg(bg as 0 | 1 | 2 | 3);
  const tilemap = gbaBg.tilemap;
  const screenSize = gbaBg.config.screenSize;
  for (let ty = 0; ty < rectH; ty++) {
    for (let tx = 0; tx < rectW; tx++) {
      const srcIdx = (srcY + ty) * srcW + (srcX + tx);
      if (srcIdx < 0 || srcIdx >= src.length) continue;
      const dstIdx = tileMapIndex(destX + tx, destY + ty, screenSize);
      if (dstIdx >= 0 && dstIdx < tilemap.length) {
        tilemap[dstIdx] = src[srcIdx];
      }
    }
  }
}

/** 1:1 decomp `void CopyTileMapEntry(const u16 *src, u16 *dest, s32 palette1,
 *  s32 tileOffset, s32 palette2)` (bg.c:1169-1190). Combines a source tilemap
 *  entry (tile|pal) with a tileOffset + palette remap according to `palette1`:
 *    0..15 → (src+off)&0xFFF | ((palette1+palette2)<<12)
 *    16    → keeps bits 10-15 of dest, src&0x3FF, +palette2<<12
 *    17(def)→ src+off+(palette2<<12)  (= verbatim copy if off=0,pal2=0). */
export function CopyTileMapEntry(
  srcVal: number, dest: Uint16Array, destIdx: number,
  palette1: number, tileOffset: number, palette2: number,
): void {
  let v: number;
  if (palette1 >= 0 && palette1 <= 15) {
    v = ((srcVal + tileOffset) & 0xFFF) + ((palette1 + palette2) << 12);
  } else if (palette1 === 16) {
    v = dest[destIdx];
    v &= 0xFC00;
    v += palette2 << 12;
    v |= (srcVal + tileOffset) & 0x3FF;
  } else { // default / 17
    v = srcVal + tileOffset + (palette2 << 12);
  }
  dest[destIdx] = v & 0xFFFF;
}

/** 1:1 decomp `void CopyToBufferFromBgTilemap(u8 bgId, u16 *dest, u8 left,
 *  u8 top, u8 width, u8 height)` (menu.c:1866-1877): copies a width×height rect
 *  of the BG tilemap (entries tile|pal) into `dest` (row-major width×height).
 *  Decomp indexes `src[(i+top)*32 + j+left]` (stride 32 hardcoded) — the party BGs
 *  are screenSize=0 (32 wide) so identical to our tileMapIndex(.,.,0). */
export function CopyToBufferFromBgTilemap(
  bgId: number, dest: Uint16Array,
  left: number, top: number, width: number, height: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const src = rt.gba.bg(bgId as 0 | 1 | 2 | 3).tilemap;
  for (let i = 0; i < height; i++) {
    for (let j = 0; j < width; j++) {
      dest[i * width + j] = src[(i + top) * 32 + (j + left)];
    }
  }
}

/** 1:1 decomp `void CopyRectToBgTilemapBufferRect(u8 bg, const void *src,
 *  u8 srcX, u8 srcY, u8 srcWidth, u8 srcHeight, u8 destX, u8 destY,
 *  u8 rectWidth, u8 rectHeight, u8 palette1, s16 tileOffset, s16 palette2)`
 *  (bg.c:951-993), BG_TYPE_NORMAL branch (the party BGs are NORMAL). Copies
 *  a sub-rect of the `src` buffer (srcWidth-strided) into the BG tilemap at
 *  (destX,destY), via CopyTileMapEntry. srcPtr advances by 1 u16/entry +
 *  (srcWidth-rectWidth) at the end of each row (1:1 decomp; the C `*2` = bytes→u16). */
export function CopyRectToBgTilemapBufferRect(
  bg: number, src: Uint16Array,
  srcX: number, srcY: number, srcWidth: number, _srcHeight: number,
  destX: number, destY: number, rectWidth: number, rectHeight: number,
  palette1: number, tileOffset: number, palette2: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const gbaBg = rt.gba.bg(bg as 0 | 1 | 2 | 3);
  const tilemap = gbaBg.tilemap;
  const screenSize = gbaBg.config.screenSize;
  let srcPtr = srcY * srcWidth + srcX;
  for (let i = destY; i < destY + rectHeight; i++) {
    for (let j = destX; j < destX + rectWidth; j++) {
      const index = tileMapIndex(j, i, screenSize);
      if (index >= 0 && index < tilemap.length) {
        CopyTileMapEntry(src[srcPtr], tilemap, index, palette1, tileOffset, palette2);
      }
      srcPtr++;
    }
    srcPtr += srcWidth - rectWidth;
  }
}

/** 1:1 decomp `void WriteSequenceToBgTilemapBuffer(u8 bg, u16 firstTileNum, u8 x,
 *  u8 y, u8 width, u8 height, u8 paletteSlot, s16 tileNumDelta)` (bg.c:1033-1071),
 *  BG_TYPE_NORMAL branch. Writes a width×height rect of tiles starting from
 *  `firstTileNum`, incremented by `tileNumDelta` per cell — BUT with the decomp's
 *  metatile-mask semantics (bg.c:1054): we preserve the collision+elevation bits and
 *  only increment the ID over 10 bits. Each entry goes through CopyTileMapEntry
 *  (paletteSlot 17 = verbatim copy, keeps the palette bits embedded in firstTileNum;
 *  cf. the 2 call-sites match_call.c:1285/1452 which pass `... | (pal<<12)` / `| ~0xFFF`).
 *  `tileMapIndex(x,y,screenSize)` = our GetTileMapIndexFromCoords (same precedent as
 *  CopyRectToBgTilemapBufferRect). The AFFINE branch (u8 tilemap) is not represented
 *  in the port (like FillBgTilemapBufferRect/CopyRectToBgTilemapBufferRect: NORMAL only). */
export function WriteSequenceToBgTilemapBuffer(
  bg: number, firstTileNum: number, x: number, y: number,
  width: number, height: number, paletteSlot: number, tileNumDelta: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const gbaBg = rt.gba.bg(bg as 0 | 1 | 2 | 3);
  const tilemap = gbaBg.tilemap;
  const screenSize = gbaBg.config.screenSize;
  let tileNum = firstTileNum;
  for (let y16 = y; y16 < y + height; y16++) {
    for (let x16 = x; x16 < x + width; x16++) {
      const index = tileMapIndex(x16, y16, screenSize);
      if (index >= 0 && index < tilemap.length) {
        CopyTileMapEntry(tileNum, tilemap, index, paletteSlot, 0, 0);
      }
      tileNum = (tileNum & (MAPGRID_COLLISION_MASK | MAPGRID_ELEVATION_MASK))
              + ((tileNum + tileNumDelta) & MAPGRID_METATILE_ID_MASK);
    }
  }
}

/** 1:1 decomp `void CopyToBgTilemapBufferRect(u8 bg, const void *src, u8 destX,
 *  u8 destY, u8 width, u8 height)` (bg.c:907-944), BG_TYPE_NORMAL branch: copies a
 *  width×height rect of CONTIGUOUS u16 entries from `src` into the BG tilemap at
 *  (destX,destY), stride 0x20 (hardcoded in the decomp — the BGs concerned are screenSize 0).
 *  ≠ CopyRectToBgTilemapBufferRect (no palette remap, src strictly linear).
 *  1:1 precedent = easy_chat.ts:816 (identical local impl). The AFFINE branch
 *  (u8 tilemap) is not represented in the port. */
export function CopyToBgTilemapBufferRect(
  bg: number, src: Uint16Array,
  destX: number, destY: number, width: number, height: number,
): void {
  const rt = getRuntime();
  if (!rt) return;
  const tilemap = rt.gba.bg(bg as 0 | 1 | 2 | 3).tilemap;
  let srcIdx = 0;
  for (let destY16 = destY; destY16 < destY + height; destY16++) {
    for (let destX16 = destX; destX16 < destX + width; destX16++) {
      const di = destY16 * 0x20 + destX16;
      if (di >= 0 && di < tilemap.length && srcIdx < src.length) {
        tilemap[di] = src[srcIdx];
      }
      srcIdx++;
    }
  }
}

/** 1:1 decomp `void SetBgMode(u8 bgMode)` → `SetBgModeInternal` (bg.c:370/58): sets
 *  the bits 0-2 (video mode) of the BG state. The decomp stores them in
 *  `sGpuBgConfigs.bgVisibilityAndMode` (pushed to DISPCNT by ShowBg/HideBg via
 *  SyncBgVisibilityAndMode); the port has no such staging (ShowBg does not go through
 *  the register, cf. window.ts ShowBg) → we write DISPCNT bits 0-2 DIRECTLY in RMW,
 *  other bits preserved (GetGpuReg rebuilds BG-on/OBJ/win from the configs). The
 *  SAME RMW-on-DISPCNT is used by the decomp itself: bg.c:239
 *  SetTextModeAndHideBgs `SetGpuReg(DISPCNT, GetGpuReg(DISPCNT) & ~...)`. applyDispCnt
 *  re-derives isAffine from it (mode 1/2 → BG2/BG3 affine). */
export function SetBgMode(bgMode: number): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 SetBgModeInternal (bg.c:58): stages bits 0-2 (restored by ShowBg→Sync even
  // if a later SetGpuReg(DISPCNT,…) clears them). + immediate write (keeps the
  // historical behaviour: mode effect without waiting for ShowBg).
  sBgVisibilityAndMode = (sBgVisibilityAndMode & ~0x7) | (bgMode & 0x7);
  rt.SetGpuReg(0x00 /* REG_OFFSET_DISPCNT */, (rt.GetGpuReg(0x00) & ~0x7) | (bgMode & 0x7));
}

/** 1:1 decomp `void SetBgTilemapBuffer(u8 bg, void *tilemap)` (bg.c:848): the decomp
 *  stores the pointer `sGpuBgConfigs2[bg].tilemap`. CENTRALISED ENGINE ADAPTATION
 *  (precedent mail.ts:1018, pokenav_main_menu.ts:91): the BG tilemap is a PERSISTENT
 *  VRAM VIEW read each frame by the compositor (not a reassignable WRAM pointer),
 *  and the copy goes through CopyBgTilemapBufferToVram → net no-op.
 *  (⚠️ a screen that decompresses into a buffer THEN calls SetBgTilemapBuffer without
 *  writing the VRAM view directly — conditions/credits — will not display this buffer
 *  until it is re-wired like easy_chat.ts:799 [buffer↔view alias]; out of scope for A2). */
export function SetBgTilemapBuffer(_bg: number, _tilemap: unknown): void {
  /* no-op copy (the tilemap is the compositor's persistent VRAM view, cf.
   * mail.ts:1018) — but we TRACE the ownership 1:1: InitWindows does not whiten
   * the block of a BG whose screen owns the buffer (window.c:36-43). */
  _bgScreenTilemapOwned.add(_bg);
}

/** 1:1 decomp `void UnsetBgTilemapBuffer(u8 bg)` (bg.c:856): sets the pointer to NULL.
 *  Counterpart of SetBgTilemapBuffer above → no-op. */
export function UnsetBgTilemapBuffer(_bg: number): void {
  /* no-op copy — clears the ownership (counterpart of SetBgTilemapBuffer). */
  _bgScreenTilemapOwned.delete(_bg);
}

/** 1:1 decomp `ScheduleBgCopyTilemapToVram(u8 bg)` (bg.c): schedules an
 *  async tilemap→VRAM copy. Our compositor reads `bg.tilemap` directly each
 *  frame (cf. CopyBgTilemapBufferToVram no-op) → changes are picked up automatically = no-op
 *  (net 1:1 behaviour). */
export function ScheduleBgCopyTilemapToVram(_bg: number): void {
  /* no-op : compositor reads tilemap each frame */
}

/** 1:1 decomp `ClearScheduledBgCopiesToVram(void)` (menu.c:1718):
 *    memset(sScheduledBgCopiesToVram, 0, sizeof(sScheduledBgCopiesToVram));
 *  Clears the register of scheduled tilemap→VRAM copies. Our compositor reads the
 *  tilemap each frame (cf. ScheduleBgCopyTilemapToVram = no-op) → no register
 *  to clear = net 1:1 no-op. */
export function ClearScheduledBgCopiesToVram(): void {
  /* no-op: no register of scheduled copies (compositor reads tilemap each frame) */
}

/** 1:1 decomp `ResetTempTileDataBuffers(void)` (menu.c:1752):
 *    for (i...) sTempTileDataBuffer[i] = NULL;
 *  Resets the pointers of the temporary tile buffers (DecompressAndCopy
 *  TileDataToVram / FreeTempTileDataBuffersIfPossible). Our port loads the
 *  tilesets asynchronously and directly (CopyMapTilesetsToVram) with no pool of temp
 *  buffers → net 1:1 no-op. */
export function ResetTempTileDataBuffers(): void {
  /* no-op: direct async tileset load, no pool of temp buffers */
}

// ─── Internal accessor ───────────────────────────────────────────────────────

export function getWindowById(windowId: number): Window | null {
  const gw = gWindows.find((w) => w.id === windowId);
  return gw?.win ?? null;
}

export function getGbaWindowById(windowId: number): GbaWindow | null {
  return gWindows.find((w) => w.id === windowId) ?? null;
}
