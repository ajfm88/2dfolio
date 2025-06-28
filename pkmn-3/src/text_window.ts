/**
 * text_window.ts — 1:1 mirror of `decomp/src/text_window.c` (+ include/text_window.h).
 *
 * Handling of the window-frame tiles shared across all scenes (main menu,
 * option menu, OW dialogues, battle, etc.) + the overworld dialog box + the
 * window borders (DrawTextBorderOuter/Inner) + the textbox palettes.
 *
 * Canonical SOURCE of the mirror: this file replaces the earlier scattering
 * (engine/ui/gba-text-window.ts + engine/ui/gba-window-system.ts:LoadMessageBoxGfx
 * + engine/system/decomp-bridge.ts:GetTextWindowPalette/GetOverworldTextboxPalettePtr).
 * These sites become transitional re-exports (→ to delete once all
 * the importers are switched over).
 *
 * HW LAYER (stays in engine, imported here):
 *   - `LoadBgTiles` (loads 4bpp tiles into BG VRAM),
 *   - `FillBgTilemapBufferRect` / `GetWindowAttribute` (window framework),
 *   - PNG asset loading (`loadIndexedPngStrict` + `assetCache`).
 * The LOGIC of text_window.c (border composition, frame selection,
 * palette choice) lives here, 1:1.
 *
 * 4bpp data: Pokémon Emerald has 20 frame styles (text_window/1..20.png),
 * each 24×24 px = 9 tiles × 32 bytes = 0x120 bytes + 16-colour palette; the
 * user selects them via the OPTIONS menu (`gSaveBlock2Ptr.optionsWindowFrameType`).
 * 1:1 asset naming text_window.c:9-49: frame 1 = `gTextWindowFrame1_*` (public),
 * frames 2-20 = `sTextWindowFrameN_*` (static).
 *
 * ⚠️ INHERITED 1:1 DEBT (NOT regressed here):
 *   - `sTextWindowPalettes` is not yet preloaded into assetCache →
 *     `GetTextWindowPalette` returns `null` (= caller skips the load). Asset to
 *     wire into `preloadTextWindowFrames` later.
 *   - `LoadPalette` 1:1 (palette.c) not yet exposed by the engine → we inline
 *     the write into gPlttBuffer (faded+unfaded), as the engine did.
 */

import { assetCache, getAsset, getRuntime, LoadBgTiles } from '../harness/runtime/decomp-globals';
import { loadIndexedPngStrict, loadGbaPal } from '../harness/gba/png-loader';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import {
  FillBgTilemapBufferRect, GetWindowAttribute,
  WINDOW_BG, WINDOW_TILEMAP_LEFT, WINDOW_TILEMAP_TOP, WINDOW_WIDTH, WINDOW_HEIGHT,
} from './window';

/** 1:1 decomp `text_window.h:4 WINDOW_FRAMES_COUNT`. */
export const WINDOW_FRAMES_COUNT = 20;

/** 1:1 decomp `text_window.h:6-10 struct TilesPal { const u8 *tiles; const u16 *pal; }`. */
export interface TilesPal {
  tiles: Uint8Array;
  pal: Uint16Array;
}

/** PLTT_SIZE_4BPP (palette.h) = 16 colours × 2 bytes = 32 bytes. */
const PLTT_SIZE_4BPP = 16;

/** Internal helper (asset bridge, not in the decomp): decomp naming pattern +
 *  PNG URL for frame N (1-20). */
function frameAssetKeys(n: number): { gfxKey: string; palKey: string; url: string } {
  const gfxKey = n === 1 ? 'gTextWindowFrame1_Gfx' : `sTextWindowFrame${n}_Gfx`;
  const palKey = n === 1 ? 'gTextWindowFrame1_Pal' : `sTextWindowFrame${n}_Pal`;
  const url = `/decomp/em/ui/text_window/${n}.png`;
  return { gfxKey, palKey, url };
}

/** Internal helper: writes `count` colours from `pal` into gPlttBuffer
 *  (faded + unfaded) at `palOffset`. Transitional substitute for `LoadPalette`
 *  (palette.c) until the engine exposes it 1:1. */
function writePalette(pal: Uint16Array | null | undefined, palOffset: number, count = PLTT_SIZE_4BPP): void {
  const rt = getRuntime();
  if (!rt || !pal) return;
  for (let i = 0; i < Math.min(count, pal.length); i++) {
    rt.gPlttBufferUnfaded.set(palOffset + i, pal[i]);
    rt.gPlttBufferFaded.set(palOffset + i, pal[i]);
  }
}

/** 1:1 decomp `text_window.c:85 GetWindowFrameTilesPal(u8 id)`:
 *    if (id >= WINDOW_FRAMES_COUNT) return &sWindowFrames[0]; else return &sWindowFrames[id];
 *  → returns `{tiles, pal}` of frame style `id` (0-19). sWindowFrames[i] matches
 *  asset `(i+1).png` (frame 0 = 1.png). Returns empty buffers if the asset
 *  is not loaded (= preload missed). */
export function GetWindowFrameTilesPal(id: number): TilesPal {
  const idx = id >= WINDOW_FRAMES_COUNT ? 0 : id;
  const { gfxKey, palKey } = frameAssetKeys(idx + 1);
  const tiles = (getAsset(gfxKey) as Uint8Array | undefined) ?? new Uint8Array(0x120);
  const pal = (getAsset(palKey) as Uint16Array | undefined) ?? new Uint16Array(16);
  return { tiles, pal };
}

/** 1:1 decomp `text_window.c:93 LoadMessageBoxGfx(u8 windowId, u16 destOffset, u8 palOffset)`:
 *    LoadBgTiles(GetWindowAttribute(windowId, WINDOW_BG), gMessageBox_Gfx, 0x1C0, destOffset);
 *    LoadPalette(GetOverworldTextboxPalettePtr(), palOffset, PLTT_SIZE_4BPP);
 *
 *  Loads the border frame of the standard overworld dialog box (green/cyan) + its palette. */
export function LoadMessageBoxGfx(windowId: number, destOffset: number, palOffset: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const bg = GetWindowAttribute(windowId, WINDOW_BG);

  const gfx = getAsset('gMessageBox_Gfx') as Uint8Array | undefined;
  if (gfx instanceof Uint8Array) {
    LoadBgTiles(bg, gfx, 0x1C0, destOffset);
  } else {
    console.warn('[LoadMessageBoxGfx] gMessageBox_Gfx not preloaded (= preloadTextWindowFrames not called) — dialog frame border invisible');
  }

  const pal = GetOverworldTextboxPalettePtr();
  if (pal instanceof Uint16Array) {
    writePalette(pal, palOffset);
  } else {
    console.error('[LoadMessageBoxGfx] gMessageBox_Pal not preloaded — fallback hardcoded grey palette — WRONG RENDERING, preload via decomp-asset-net');
    // Fallback: 4 basic colours (preserves the old behaviour) if the asset
    // is not loaded. Should not happen in the normal flow.
    const white = (31) | (31 << 5) | (31 << 10);
    const darkGrey = (7) | (7 << 5) | (7 << 10);
    const lightGrey = (15) | (15 << 5) | (15 << 10);
    rt.gPlttBufferUnfaded.set(palOffset + 0, 0);
    rt.gPlttBufferFaded.set(palOffset + 0, 0);
    rt.gPlttBufferUnfaded.set(palOffset + 1, white);
    rt.gPlttBufferFaded.set(palOffset + 1, white);
    rt.gPlttBufferUnfaded.set(palOffset + 2, darkGrey);
    rt.gPlttBufferFaded.set(palOffset + 2, darkGrey);
    rt.gPlttBufferUnfaded.set(palOffset + 3, lightGrey);
    rt.gPlttBufferFaded.set(palOffset + 3, lightGrey);
  }
}

/** 1:1 decomp `text_window.c:99 LoadUserWindowBorderGfx_(u8 windowId, u16 destOffset, u8 palOffset)`:
 *    LoadUserWindowBorderGfx(windowId, destOffset, palOffset);   // simple wrapper */
export function LoadUserWindowBorderGfx_(windowId: number, destOffset: number, palOffset: number): void {
  LoadUserWindowBorderGfx(windowId, destOffset, palOffset);
}

/** 1:1 decomp `text_window.c:104 LoadWindowGfx(u8 windowId, u8 frameId, u16 destOffset, u8 palOffset)`:
 *    LoadBgTiles(GetWindowAttribute(windowId, WINDOW_BG), sWindowFrames[frameId].tiles, 0x120, destOffset);
 *    LoadPalette(sWindowFrames[frameId].pal, palOffset, PLTT_SIZE_4BPP);
 *
 *  Loads the 9 4bpp tiles (0x120 bytes) of frame N into the BG of `windowId` at
 *  `destOffset` + writes its 16 colours at `palOffset`. */
export function LoadWindowGfx(windowId: number, frameId: number, destOffset: number, palOffset: number): void {
  const bg = GetWindowAttribute(windowId, WINDOW_BG);
  const { tiles, pal } = GetWindowFrameTilesPal(frameId);
  LoadBgTiles(bg, tiles, 0x120, destOffset);
  writePalette(pal, palOffset);
}

/** 1:1 decomp `text_window.c:110 LoadUserWindowBorderGfx(u8 windowId, u16 destOffset, u8 palOffset)`:
 *    LoadWindowGfx(windowId, gSaveBlock2Ptr->optionsWindowFrameType, destOffset, palOffset);
 *
 *  Uses the frame style selected in the OPTIONS menu (default 0). */
export function LoadUserWindowBorderGfx(windowId: number, destOffset: number, palOffset: number): void {
  LoadWindowGfx(windowId, gSaveBlock2Ptr.optionsWindowFrameType ?? 0, destOffset, palOffset);
}

/** 1:1 decomp `text_window.c:115 DrawTextBorderOuter(u8 windowId, u16 tileNum, u8 palNum)`.
 *  Draws the OUTER frame (4 corners + 4 edges; tileNum+4 = center, NOT drawn). */
export function DrawTextBorderOuter(windowId: number, tileNum: number, palNum: number): void {
  const bgLayer = GetWindowAttribute(windowId, WINDOW_BG);
  const tilemapLeft = GetWindowAttribute(windowId, WINDOW_TILEMAP_LEFT);
  const tilemapTop = GetWindowAttribute(windowId, WINDOW_TILEMAP_TOP);
  const width = GetWindowAttribute(windowId, WINDOW_WIDTH);
  const height = GetWindowAttribute(windowId, WINDOW_HEIGHT);

  FillBgTilemapBufferRect(bgLayer, tileNum + 0, tilemapLeft - 1,     tilemapTop - 1,      1,     1,      palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 1, tilemapLeft,         tilemapTop - 1,      width, 1,      palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 2, tilemapLeft + width, tilemapTop - 1,      1,     1,      palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 3, tilemapLeft - 1,     tilemapTop,          1,     height, palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 5, tilemapLeft + width, tilemapTop,          1,     height, palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 6, tilemapLeft - 1,     tilemapTop + height, 1,     1,      palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 7, tilemapLeft,         tilemapTop + height, width, 1,      palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 8, tilemapLeft + width, tilemapTop + height, 1,     1,      palNum);
}

/** 1:1 decomp `text_window.c:133 DrawTextBorderInner(u8 windowId, u16 tileNum, u8 palNum)`.
 *  Variant of the frame where the edges are placed 1 tile toward the INSIDE (uses
 *  width-2 / height-2). Shared helper of text_window.c (not yet called here;
 *  added for the completeness of the mirror). */
export function DrawTextBorderInner(windowId: number, tileNum: number, palNum: number): void {
  const bgLayer = GetWindowAttribute(windowId, WINDOW_BG);
  const tilemapLeft = GetWindowAttribute(windowId, WINDOW_TILEMAP_LEFT);
  const tilemapTop = GetWindowAttribute(windowId, WINDOW_TILEMAP_TOP);
  const width = GetWindowAttribute(windowId, WINDOW_WIDTH);
  const height = GetWindowAttribute(windowId, WINDOW_HEIGHT);

  FillBgTilemapBufferRect(bgLayer, tileNum + 0, tilemapLeft,             tilemapTop,              1,         1,          palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 1, tilemapLeft + 1,         tilemapTop,              width - 2, 1,          palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 2, tilemapLeft + width - 1, tilemapTop,              1,         1,          palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 3, tilemapLeft,             tilemapTop + 1,          1,         height - 2, palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 5, tilemapLeft + width - 1, tilemapTop + 1,          1,         height - 2, palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 6, tilemapLeft,             tilemapTop + height - 1, 1,         1,          palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 7, tilemapLeft + 1,         tilemapTop + height - 1, width - 2, 1,          palNum);
  FillBgTilemapBufferRect(bgLayer, tileNum + 8, tilemapLeft + width - 1, tilemapTop + height - 1, 1,         1,          palNum);
}

/** 1:1 decomp `text_window.c:151 rbox_fill_rectangle(u8 windowId)`:
 *    FillBgTilemapBufferRect(bgLayer, 0, tilemapLeft-1, tilemapTop-1, width+2, height+2, 0x11);
 *  Clears (tile 0, palette 0x11) the window rectangle + border. Not yet
 *  called here; added for the completeness of the mirror. */
export function rbox_fill_rectangle(windowId: number): void {
  const bgLayer = GetWindowAttribute(windowId, WINDOW_BG);
  const tilemapLeft = GetWindowAttribute(windowId, WINDOW_TILEMAP_LEFT);
  const tilemapTop = GetWindowAttribute(windowId, WINDOW_TILEMAP_TOP);
  const width = GetWindowAttribute(windowId, WINDOW_WIDTH);
  const height = GetWindowAttribute(windowId, WINDOW_HEIGHT);

  FillBgTilemapBufferRect(bgLayer, 0, tilemapLeft - 1, tilemapTop - 1, width + 2, height + 2, 0x11);
}

/** 1:1 decomp `text_window.c:162 GetTextWindowPalette(u8 id)`: selects one of the
 *  5 palette banks (offsets 0x00/0x10/0x20/0x30/0x40 in sTextWindowPalettes).
 *  ⚠️ DEBT: `sTextWindowPalettes` not yet preloaded → returns `null`
 *  (= caller skips the load), behaviour unchanged. */
export function GetTextWindowPalette(id: number): Uint16Array | null {
  const pal = getAsset('sTextWindowPalettes') as Uint16Array | undefined;
  if (pal instanceof Uint16Array) {
    const offset = Math.min(id, 4) * 16;
    return pal.subarray(offset, offset + 16);
  }
  return null;
}

/** 1:1 decomp `text_window.c:187 GetOverworldTextboxPalettePtr(void)`:
 *    return gMessageBox_Pal;  // 16-colour palette of the standard OW message box. */
export function GetOverworldTextboxPalettePtr(): Uint16Array | null {
  const pal = getAsset('gMessageBox_Pal') as Uint16Array | undefined;
  if (pal instanceof Uint16Array) return pal;
  return null;
}

/** 1:1 decomp `text_window.c:193 LoadUserWindowBorderGfxOnBg(u8 bg, u16 destOffset, u8 palOffset)`:
 *    LoadBgTiles(bg, sWindowFrames[optionsWindowFrameType].tiles, 0x120, destOffset);
 *    LoadPalette(GetWindowFrameTilesPal(optionsWindowFrameType)->pal, palOffset, PLTT_SIZE_4BPP);
 *
 *  Like LoadUserWindowBorderGfx but specifying the BG directly (not via
 *  windowId). Not yet called here; added for the completeness of the mirror. */
export function LoadUserWindowBorderGfxOnBg(bg: number, destOffset: number, palOffset: number): void {
  const frameId = gSaveBlock2Ptr.optionsWindowFrameType ?? 0;
  const { tiles, pal } = GetWindowFrameTilesPal(frameId);
  LoadBgTiles(bg, tiles, 0x120, destOffset);
  writePalette(pal, palOffset);
}

// ════════════════════════════════════════════════════════════════════════════
//  Asset bridge (outside the decomp) — preloading of the 20 frames + message_box.
// ════════════════════════════════════════════════════════════════════════════

/** Preloads the 20 frame styles + their palettes + the message_box into
 *  assetCache. Call at boot (before any GetWindowFrameTilesPal/LoadMessageBoxGfx).
 *  Idempotent: skips the assets already cached. */
export async function preloadTextWindowFrames(): Promise<void> {
  const tasks: Promise<void>[] = [];
  for (let n = 1; n <= WINDOW_FRAMES_COUNT; n++) {
    const { gfxKey, palKey, url } = frameAssetKeys(n);
    if (assetCache.has(gfxKey) && assetCache.has(palKey)) continue;
    tasks.push(
      (async () => {
        try {
          const png = await loadIndexedPngStrict(url, 4);
          assetCache.set(gfxKey, png.charData);
          assetCache.set(palKey, png.palette);
        } catch (e) {
          console.warn(`[text_window] frame ${n} load failed:`, e);
        }
      })(),
    );
  }

  // 1:1 decomp graphics.c — gMessageBox_Gfx + gMessageBox_Pal (= text_window/
  // message_box.png 56x16 = 14 4bpp tiles). Green/cyan border of the dialog box
  // used everywhere (Birch, OW dialogues, party menu, pokedex…) via LoadMessageBoxGfx.
  if (!assetCache.has('gMessageBox_Gfx') || !assetCache.has('gMessageBox_Pal')) {
    tasks.push(
      (async () => {
        try {
          const png = await loadIndexedPngStrict('/decomp/em/text_window/message_box.png', 4);
          assetCache.set('gMessageBox_Gfx', png.charData);
          assetCache.set('gMessageBox_Pal', png.palette);
        } catch (e) {
          console.warn('[text_window] message_box load failed:', e);
        }
      })(),
    );
  }

  await Promise.all(tasks);

  // 1:1 decomp text_window.c:51-58 `sTextWindowPalettes[][16]` — 5 palettes of 16 colours
  // consumed by GetTextWindowPalette(id) (id 0..4). Without this preload, GetTextWindowPalette
  // returns null → the callers (hall_of_fame.c:704 trainer-info window, battle_records, PC-storage
  // MultiMove, naming_screen) skip the LoadPalette → target BG palette BLACK (window on a black background).
  //   [0] = message_box.png (= gMessageBox_Pal already loaded) · [1..4] = text_palN.pal.
  // Concatenated into a single 80-entry Uint16Array (GetTextWindowPalette reads .subarray(id*16, +16)).
  if (!assetCache.has('sTextWindowPalettes')) {
    const combined = new Uint16Array(5 * 16);
    const mb = assetCache.get('gMessageBox_Pal') as Uint16Array | undefined;
    if (mb) combined.set(mb.subarray(0, 16), 0);
    else console.warn('[text_window] gMessageBox_Pal missing — sTextWindowPalettes[0] left black');
    await Promise.all([1, 2, 3, 4].map(async (n) => {
      try {
        const pal = await loadGbaPal(`/decomp/em/ui/text_window/text_pal${n}.pal`);
        combined.set(pal.subarray(0, 16), n * 16);
      } catch (e) {
        console.warn(`[text_window] text_pal${n}.pal load failed:`, e);
      }
    }));
    assetCache.set('sTextWindowPalettes', combined);
  }

  console.log(`[text_window] preload done (${WINDOW_FRAMES_COUNT} frames + message_box + sTextWindowPalettes cached)`);
}

// Exposed for the auto-files that resolve via the globalThis scope.
(globalThis as Record<string, unknown>).GetWindowFrameTilesPal = GetWindowFrameTilesPal;
