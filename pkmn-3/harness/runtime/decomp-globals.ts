/**
 * decomp-globals.ts — global helpers mimicked from the Pokemon Emerald decomp.
 *
 * The transpiled `intro-callbacks-auto.ts` uses symbols with GLOBAL scope
 * (= the C equivalent of extern functions): `LoadPalette`, `LZ77UnCompVram`,
 * `DmaClear16`, `CpuFill16`, etc. These symbols point to the active DecompRuntime
 * singleton (= our GBA engine + asset cache).
 *
 * USAGE:
 *   - GameScene.create():
 *       setGlobalRuntime(this.rt);
 *       await preloadIntroAssets();   // populate assetCache
 *       this.rt.CreateTask(Task_Scene1_Load, 0);
 *   - intro-callbacks-auto.ts:
 *       import { LoadPalette, LZ77UnCompVram, DmaClear16, ... } from '../../decomp-globals';
 *
 * ASSET CACHE: the decomp's LZ77UnCompVram/LoadPalette are synchronous
 * (data in ROM). Our engine = data in PNGs/binaries fetched async.
 * Solution: async preload of all the assets needed BEFORE launching the
 * Task that uses them. During execution, the helpers do lookup-cache + sync write.
 *
 * 1:1 decomp src/decompress.c (LZ77UnCompVram), src/palette.c (LoadPalette),
 * include/gba/macro.h (DmaClear16 macro), src/main.c (CpuFill16/32).
 */
import type { DecompRuntime, DecompSprite } from './decomp-runtime';
// 1:1 mirror `event_data.ts` — delegation (single source of flags/vars number[]).
import { CanResetRTC as _MirrorCanResetRTC } from '../../include/event_data';
// TASK_NONE: leaf include/task.ts (zero-import → safe). Avoids a 3rd duplicated definition
// of this constant in this catch-all (cf. include/task.ts, decomp-runtime.ts).
import { TASK_NONE } from '../../include/task';
import {
  BG_PLTT_ID, OBJ_PLTT_ID, BG_CHAR_ADDR, BG_SCREEN_ADDR,
  REG_OFFSET_DISPCNT, REG_OFFSET_BG1CNT, REG_OFFSET_BG2CNT, REG_OFFSET_BG3CNT,
  BGCNT_PRIORITY, BGCNT_CHARBASE, BGCNT_SCREENBASE,
  DISPCNT_MODE_0, DISPCNT_OBJ_1D_MAP,
  DISPCNT_BG1_ON, DISPCNT_BG2_ON, DISPCNT_BG3_ON, DISPCNT_OBJ_ON,
  MAX_SPRITES,
} from './decomp-runtime';
// gSineTable lives in its 1:1 mirror src/trig.ts (= decomp/src/trig.c). Aliased
// G_SINE_TABLE to keep the bridge usages (BgAffineSet, globalThis for
// pokeball-effects/sprite) unchanged. The decomp-data/src/sine-table scaffold was removed.
import { gSineTable as G_SINE_TABLE } from '../../src/trig';
import { MUS_NONE as _MUS_NONE } from '../../include/constants/songs';
// NATIVE m4a engine (1:1 certified sample-exact) — the ONLY sound path since the
// dissolution of the legacy sound shim (2026-07-11: no more M4A_NATIVE dispatch).
import { initM4aNative, startM4aNativeAudio } from '../m4a/native';
import { logAudio } from '../m4a/audio-log';
import {
  m4aSongNumStart as _m4aSongNumStartNative,
  m4aMPlayAllStop as _m4aMPlayAllStopNative,
  gMPlayInfo_BGM as _gMPlayInfo_BGM_native,
} from '../../src/m4a';
// Side-effect import: registers battler affine animations (gAffineAnims_BattleSprite*)
// in the affine extras registry consumed by sprite-engine-impl. Required for
// EVERY mon release/return/emerge across battles, Birch, eggs, evolutions.
import '../../src/engine/decomp-impls/sprite-affine-extras';
import { BeginAffineAnim as _BeginAffineAnim } from '../../src/engine/decomp-impls/sprite-engine-impl';
// Foundational pokeball release effects (sparkles + flash + emerge affine setup).
import { BALL_POKE } from '../../include/pokeball';

// ─── Singleton runtime + asset cache ──────────────────────────────────────────

import {
  _setSpriteRuntimeGetter,
  LoadSpritePalette as _LoadSpritePalette_1to1,
  LoadSpritePalettes as _LoadSpritePalettes_1to1,
  IndexOfSpritePaletteTag as _IndexOfSpritePaletteTag_1to1,
  AllocSpriteTileRange as _AllocSpriteTileRange_1to1,
  AllocSpriteTiles as _AllocSpriteTiles_1to1,
  GetSpriteTileStartByTag as _GetSpriteTileStartByTag_1to1,
  _freeSpriteTileRangeByTag as _FreeSpriteTileRangeByTag_1to1,
  sSpriteTileRangeTags as _sSpriteTileRangeTags,
  sSpriteTileRanges as _sSpriteTileRanges,
  sSpriteTileAllocBitmap as _sSpriteTileAllocBitmap,
  _CreateSpriteAtTemplate as _CreateSprite_game,
  ANIMCMD_FRAME, ANIMCMD_END, ANIMCMD_JUMP,
} from '../../src/sprite';
export {
  // Tile tag system helpers (sprite.c:1509-1579)
  IndexOfSpriteTileTag, GetSpriteTileTagByTileStart,
  AllocSpriteTileRange, FreeSpriteTileRanges,
  // OAM matrix ops (sprite.c:661-680, 1188-1194, 1475-1484)
  ResetOamMatrices, CopyOamMatrix, SetOamMatrixRotationScaling,
  ResetOamRange,
  // Sprite geometry (sprite.c:687-700)
  CalcCenterToCornerVec,
} from '../../src/sprite';
// LoadOam: decomp-globals.ts already has its own version (equivalent no-op) — no re-export.
import { _setPaletteRuntimeGetter } from '../../src/palette';
export {
  LoadCompressedPalette, FillPalette,
  InvertPlttBuffer, TintPlttBuffer, UnfadePlttBuffer,
  BeginFastPaletteFade, BeginHardwarePaletteFade,
  UpdateFastPaletteFade, UpdateHardwarePaletteFade, UpdateBlendRegisters,
  ResetPaletteFadeControl,
  IsSoftwarePaletteFadeFinishing,
  TintPalette_GrayScale, TintPalette_GrayScale2, TintPalette_SepiaTone, TintPalette_CustomTone,
  BlendPalettesGradually,
} from '../../src/palette';

let _rt: DecompRuntime | null = null;

/** Sets the active runtime. Call in GameScene.create() BEFORE any Task. */
export function setGlobalRuntime(rt: DecompRuntime): void {
  _rt = rt;
  // Wire sprite.ts + palette.ts (= 1:1 decomp sources of truth).
  // Must be done at every setGlobalRuntime, because the runtime can change between
  // scenes (= preview reload, test scene swap, etc.).
  _setSpriteRuntimeGetter(getRuntime, getAsset);
  _setPaletteRuntimeGetter(getRuntime);
  // Exposed for devtools/inspect runtime — preview/dev only.
  (globalThis as Record<string, unknown>).__rt = rt;
  // ✅ `globalThis.__sprite` REMOVED (2026-06-30): the ESM anti-cycle crutch is ELIMINATED.
  // ALL consumers (runtime, overworld, naming_screen, devtools, starter, + the ~52 sites
  // of the battle_anim_* combat anims) now import sprite.ts DIRECTLY — sprite.ts
  // imports decomp-runtime only as a `type` → ZERO ESM cycle. No more "silent no-op"
  // class (the fns missing from the old __sprite, e.g. FreeSpriteTilesByTag, are
  // now the real 1:1 fns). ⚠️ BATTLE PAUSED → battle migration tsc-validated but to
  // RE-TEST in game when battle is reactivated.
}

/** Gets the active runtime. Throws if not initialized (= bug: setGlobalRuntime was forgotten). */
function rt(): DecompRuntime {
  if (!_rt) throw new Error('decomp-globals: runtime not set, call setGlobalRuntime() first');
  return _rt;
}

/** Public getter for the runtime (used by the helpers transcribed in
 *  intro-callbacks-auto.ts that no longer take `rt` as the first arg). */
export function getRuntime(): DecompRuntime {
  return rt();
}

/** Preloaded asset cache: decomp symbol (e.g. 'sIntro1Bg_Gfx') → typed data buffer.
 *  Filled by intro-asset-loader before launching the Tasks. The helpers
 *  LZ77UnCompVram/LoadPalette look up here. */
export const assetCache = new Map<string, Uint8Array | Uint16Array>();
// Lazy surface (generic gfx anims loader by tag, Phase 0bis roadmap).
(globalThis as Record<string, unknown>).__assetCache = assetCache;

/** LZ77UnCompVram counter for debug: how many times each symbol was called,
 *  how many entries were copied, to which bgIdx. Inspectable via window.debug. */
export const lz77Trace: Array<{ symbol: string; dest: number; dataLen: number; bgIdx?: number; copied?: number; reason?: string }> = [];

/** Gets an asset from the cache, logs a warning if missing (= incomplete preload). */
export function getAsset(symbol: string): Uint8Array | Uint16Array | null {
  const data = assetCache.get(symbol);
  if (!data) {
    console.warn(`decomp-globals: asset '${symbol}' not in cache (forgot to preload?)`);
    return null;
  }
  return data;
}

// ─── BG/VRAM constants (1:1 decomp include/gba/types.h + io_reg.h) ───────────
/** 1:1 decomp BG_SCREEN_SIZE = 0x800 bytes (= 1024 entries u16). */
/** 1:1 decomp PLTT_SIZE = 0x400 bytes (= 256 colors × 2). */
export const PLTT_SIZE = 0x400;
/** 1:1 decomp `u16 gPaletteDecompressionBuffer[PLTT_BUFFER_SIZE]` (palette.c) —
 *  scratch buffer PLTT (512 entries u16). Used e.g. by Sweet Scent
 *  (fldeff_sweetscent.c) to save/restore gPlttBufferUnfaded around the
 *  red flash. */
export const gPaletteDecompressionBuffer = new Uint16Array(512);
/** 1:1 decomp VRAM_SIZE = 0x18000 bytes. */
export const VRAM_SIZE = 0x18000;
// Re-export from decomp-helpers (= single source of truth for these consts).
export {
  PLTT_SIZE_4BPP, PLTT_SIZE_8BPP, PLTT_SIZEOF,
  BG_TILE_H_FLIP, BG_TILE_V_FLIP,
  GET_TRUE_SPRITE_INDEX, ANIM_SPRITES_START,
  WIN_RANGE,
} from './decomp-helpers';
import { CalcCenterToCornerVec } from './decomp-helpers';
import { AllocOamMatrix as _AllocOamMatrix_1to1 } from '../../src/sprite';

// ─── Constants used by intro-callbacks-auto without being imported ───────────
// (resolved by the transpiler's constant resolver, but re-declared here for
//  consistency + direct access by decomp-globals.ts)
export const PALETTES_ALL = 0xFFFFFFFF;
// 1:1 decomp include/constants/rgb.h: PALETTES_BG = 0xFFFF (= 16 BG palettes bitmask).
// Used by e.g. CreatePokeballSpriteToReleaseMon(_, _, _, _, _, _, _, fadePalettes, _).
export const PALETTES_BG = 0xFFFF;
export const PALETTES_OBJ = 0xFFFF0000;

// 1:1 decomp src/sprite.c:SpriteCallbackDummy — no-op sprite callback.
// Used as a sentinel throughout the decomp to signal "anim is done"
// (e.g. WaitForLotad case 0 check `if (sprite.callback != SpriteCallbackDummy)`).
// See include/constants/sprite.h.
export function SpriteCallbackDummy(_sprite: unknown, _rt?: unknown): void { /* no-op */ }

// ─── Full decomp-runtime re-export for bulk import on the bodyC side ─────────
// All the REG_OFFSET_*, BGCNT_*, DISPCNT_*, BLDCNT_*, BG_PLTT_ID, etc.
// used by the Tasks transcribed from the decomp.
export {
  BG_PLTT_ID, OBJ_PLTT_ID, BG_CHAR_ADDR, BG_SCREEN_ADDR, BG_VRAM,
  DISPLAY_WIDTH, DISPLAY_HEIGHT,
  // REG_OFFSET_* (1:1 decomp include/gba/io_reg.h)
  REG_OFFSET_DISPCNT,
  REG_OFFSET_BG0CNT, REG_OFFSET_BG1CNT, REG_OFFSET_BG2CNT, REG_OFFSET_BG3CNT,
  REG_OFFSET_BG0HOFS, REG_OFFSET_BG0VOFS,
  REG_OFFSET_BG1HOFS, REG_OFFSET_BG1VOFS,
  REG_OFFSET_BG2HOFS, REG_OFFSET_BG2VOFS,
  REG_OFFSET_BG3HOFS, REG_OFFSET_BG3VOFS,
  REG_OFFSET_WIN0H, REG_OFFSET_WIN1H, REG_OFFSET_WIN0V, REG_OFFSET_WIN1V,
  REG_OFFSET_WININ, REG_OFFSET_WINOUT,
  REG_OFFSET_BLDCNT, REG_OFFSET_BLDALPHA, REG_OFFSET_BLDY,
  // BGCNT_*
  BGCNT_PRIORITY, BGCNT_CHARBASE, BGCNT_SCREENBASE,
  BGCNT_16COLOR, BGCNT_256COLOR,
  BGCNT_TXT256x256, BGCNT_TXT512x256, BGCNT_TXT256x512, BGCNT_TXT512x512,
  BGCNT_AFF128x128, BGCNT_AFF256x256, BGCNT_AFF512x512, BGCNT_AFF1024x1024,
  // DISPCNT_*
  DISPCNT_MODE_0, DISPCNT_MODE_1, DISPCNT_MODE_2,
  DISPCNT_OBJ_1D_MAP,
  DISPCNT_BG0_ON, DISPCNT_BG1_ON, DISPCNT_BG2_ON, DISPCNT_BG3_ON,
  DISPCNT_OBJ_ON, DISPCNT_WIN0_ON, DISPCNT_BG_ALL_ON,
  // BLDCNT_*
  BLDCNT_TGT1_BG0, BLDCNT_TGT1_BG1, BLDCNT_TGT1_BG2, BLDCNT_TGT1_BG3,
  BLDCNT_TGT1_OBJ, BLDCNT_TGT1_BD,
  BLDCNT_EFFECT_NONE, BLDCNT_EFFECT_BLEND, BLDCNT_EFFECT_LIGHTEN, BLDCNT_EFFECT_DARKEN,
  BLDCNT_TGT2_BG0, BLDCNT_TGT2_BG1, BLDCNT_TGT2_BG2, BLDCNT_TGT2_BG3,
  BLDCNT_TGT2_OBJ, BLDCNT_TGT2_BD,
} from './decomp-runtime';

// ─── State machine intro globals (1:1 decomp EWRAM_DATA src/intro.c) ─────────
/** EWRAM_DATA u16 sIntroCharacterGender — set by Task_Scene1_Load via Random()%GENDER_COUNT. */
export let sIntroCharacterGender = 0;
export function setIntroCharacterGender(v: number): void { sIntroCharacterGender = v; }

/** EWRAM_DATA u16 sFlygonYOffset — used by SpriteCB_FlygonSilhouette. */
export let sFlygonYOffset = 0;
export function setFlygonYOffset(v: number): void { sFlygonYOffset = v; }

/** EWRAM_DATA u16 gIntroCredits_MovingSceneryVBase — used by intro/credits scrolling. */
export let gIntroCredits_MovingSceneryVBase = 0;
/** EWRAM_DATA s16 gIntroCredits_MovingSceneryVOffset — used by intro/credits parallax. */
export let gIntroCredits_MovingSceneryVOffset = 0;
/** EWRAM_DATA s16 gIntroCredits_MovingSceneryState — INTROCRED_SCENERY_NORMAL/FROZEN. */
export let gIntroCredits_MovingSceneryState = 0;

// ═══════════════════════════════════════════════════════════════════════════════
// GLOBAL HELPERS (= equivalents of decomp extern functions)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `LZ77UnCompVram(src, dest)` — decompresses an LZ77 blob into VRAM.
 *  Our version: src is the decomp SYMBOL (e.g. sIntro1Bg_Gfx) → cache lookup.
 *  dest is the absolute VRAM address (BG_CHAR_ADDR(n) or BG_SCREEN_ADDR(n)).
 *
 *  GBA semantics: VRAM = 0x06000000-0x06017FFF. The 4 BG charBases and 32 screenBases
 *  share this space. We dispatch:
 *    - addr 0x00000-0x0FFFF → bg.vram (charBase 0-3, chars indexed)
 *    - addr 0x10000-0x17FFF → bg.tilemap (screenBase 0-31)
 *    - but in practice, addr ≤ 0x4000 = BG char data, ≥ 0x4000 = screen data
 *
 *  Our simplified routing: we assume dest indicates the bg index via
 *  the computed address. BG_CHAR_ADDR(n) = BG_VRAM + n*0x4000 → BG n, charBase=n*4.
 *  BG_SCREEN_ADDR(n) = BG_VRAM + n*0x800 → screen n. The `% vram.byteLength`
 *  below strips BG_VRAM (0x06000000 mod 0x18000 = 0) → clean relative offset. */
export function LZ77UnCompVram(srcSymbol: string, destAddr: number): void {
  const data = getAsset(srcSymbol);
  if (!data) return; // asset missing, already logged
  const r = rt();
  const traceEntry: { symbol: string; dest: number; dataLen: number; copied?: number; reason?: string } = {
    symbol: srcSymbol, dest: destAddr, dataLen: data.byteLength,
  };
  lz77Trace.push(traceEntry);
  const bytes = data instanceof Uint16Array
    ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    : data;
  const vram = r.gba.vram;
  const offset = destAddr % vram.byteLength;
  const copySize = Math.min(bytes.length, vram.byteLength - offset);
  if (copySize > 0) {
    vram.set(bytes.subarray(0, copySize), offset);
    traceEntry.copied = copySize;
    traceEntry.reason = `vram[0x${offset.toString(16)}..0x${(offset + copySize).toString(16)}]`;
    // Note: tile cache invalidation handled centrally by the compositor's
    // _tileCachesCache.clear() at the start of each frame (cf. composeFrame).
    // Covers ALL VRAM writers (LZ77, CpuCopy, DmaCopy, etc.) without a hook.
  } else {
    traceEntry.reason = `dest 0x${offset.toString(16)} out of VRAM range, no-op`;
  }
}

/** 1:1 decomp `LoadPalette(src, offset, size)` — copy palette into gPlttBufferFaded.
 *  src = decomp SYMBOL string (e.g. sIntro1Bg_Pal) → cache lookup.
 *  offset = flat palette index (BG_PLTT_ID(n) = n*16 or OBJ_PLTT_ID(n) = n*16 + 256).
 *  sizeBytes: IGNORED when srcSymbol is a string (the transcribed bodyC has a bug:
 *  `(symbol)?.length` returns the length of the name STRING instead of the expected
 *  sizeof(buffer)). We always use the real size of the cache buffer. */
export function LoadPalette(srcSymbol: string | Uint16Array | number, offset: number, sizeBytes: number): void {
  let u16: Uint16Array | undefined;
  if (typeof srcSymbol === 'string') {
    const asset = getAsset(srcSymbol);
    if (asset) {
      u16 = asset instanceof Uint16Array
        ? asset
        : new Uint16Array(asset.buffer, asset.byteOffset, Math.floor(asset.byteLength / 2));
    }
  } else if (typeof srcSymbol === 'number') {
    u16 = new Uint16Array([srcSymbol & 0xFFFF]);
  } else {
    u16 = srcSymbol;
  }
  if (!u16 || u16.length === 0) return;
  // If srcSymbol is a string: we ignore sizeBytes (transpiler artifact)
  // and use the real size of the cache buffer.
  // If sizeBytes === 0: transpiler artifact that converts `sizeof(arr)` → `0`.
  // We fall back to the full size of the buffer (= what sizeof(...) would have given in C).
  const numEntries = typeof srcSymbol === 'string' || sizeBytes === 0
    ? u16.length
    : Math.floor(sizeBytes / 2);
  const r = rt();
  // 1:1 decomp src/palette.c LoadPalette: writes gPlttBufferUnfaded AND
  // gPlttBufferFaded. NOT directly gba.palette (= the PLTT register is updated at the
  // next VBlank via TransferPlttBuffer).
  for (let i = 0; i < numEntries; i++) {
    r.gPlttBufferUnfaded.set(offset + i, u16[i]);
    r.gPlttBufferFaded.set(offset + i, u16[i]);
  }
}

/** 1:1 decomp `LoadBgTiles` — copy tile data into BG VRAM.
 *  Simplified: ignores baseTile (assumed 0) and paletteMode. */
export function LoadBgTiles(bg: number, src: Uint8Array, sizeBytes: number, destOffset: number): void {
  const r = rt();
  const bgObj = r.gba.bg(bg as 0 | 1 | 2 | 3);
  const vram = bgObj.vram;
  // 1:1 bg.c:382 `tileOffset = (sGpuBgConfigs2[bg].baseTile + destOffset) * 0x20;`
  // — the template's baseTile is ADDED (the ROM tilemaps reference the tiles at
  // baseTile+n: Match Call bg2 ui.bin → 0x80+n, PC storage bg1 → 0x100+n).
  const baseTile = (bgObj.config as { baseTile?: number }).baseTile ?? 0;
  const offset = (baseTile + destOffset) * 32; // each tile = 32 bytes in 4bpp
  const end = Math.min(offset + sizeBytes, vram.length);
  vram.set(src.subarray(0, end - offset), offset);
  // Note: tile cache invalidation handled by compositor's per-frame clear.
}

/** 1:1 decomp `u16 LoadBgTilemap(u8 bg, const void *src, u16 size, u16 destOffset)`
 *  (bg.c:404-416): copies a tilemap `src` (size BYTES = size/2 u16 entries) to the
 *  BG's screenblock — decomp = LoadBgVram mode 2 (DISPCNT_MODE_2 = map base), byte
 *  offset `destOffset*2`. In the port, `bg.tilemap` IS the u16 view of the screenblock
 *  (mapBase) read each frame by the compositor → we write at u16 index `destOffset`
 *  (= byte destOffset*2 / 2). The returned DMA cursor is a dummy (synchronous copy; the port
 *  models IsDma3ManagerBusyWithBgCopy = never busy). 🐛 before: call-site
 *  battle_intro.ts:536 `r.LoadBgTilemap?.()` = silent no-op (fn missing from the runtime). */
export function LoadBgTilemap(bg: number, src: Uint16Array, sizeBytes: number, destOffset: number): number {
  const r = rt();
  const tilemap = r.gba.bg(bg as 0 | 1 | 2 | 3).tilemap;
  const numEntries = sizeBytes >> 1;
  for (let i = 0; i < numEntries && (destOffset + i) < tilemap.length && i < src.length; i++) {
    tilemap[destOffset + i] = src[i];
  }
  return 0;
}

/** 1:1 decomp `void BgDmaFill(u32 bg, u8 value, int offset, int size)` (menu.c:1910):
 *  fills `size` tiles of the char data of `bg` with the byte `value`, at baseTile+offset.
 *  The decomp goes through `RequestDma3Fill` (hardware DMA queue); engine adaptation: the port
 *  does not emulate the DMA queue → SYNCHRONOUS char VRAM write via `LoadBgTiles` with a buffer
 *  filled with `value`. bytesPerTile=32 (4bpp — the PokéNav BG windows are 4bpp); baseTile
 *  assumed 0 (common case of the templates concerned; to refine via GetBgAttribute if a BG
 *  8bpp/baseTile≠0 uses it). */
export function BgDmaFill(bg: number, value: number, offset: number, size: number): void {
  const bytesPerTile = 32;
  const buf = new Uint8Array(size * bytesPerTile).fill(value & 0xFF);
  LoadBgTiles(bg, buf, size * bytesPerTile, offset);
}

/** 1:1 decomp `DmaClear16(channel, dest, size)` — clear memory via DMA.
 *
 *  Phase 1 Action 2: now that VRAM is unified (rt.gba.vram 96KB), we
 *  can clear directly at `destAddr`. No more risk of overwriting the tilemap
 *  we just filled (old bug 0b with VRAM split per BG).
 *
 *  Semantics: DMA clear = write 0 into `[destAddr..destAddr+sizeBytes]`. */
export function DmaClear16(_channel: number, destAddr: number, sizeBytes: number): void {
  const r = rt();
  // Dispatch on the region: VRAM (0x06000000), OAM (0x07000000), PLTT (0x05000000).
  if (destAddr >= 0x05000000 && destAddr < 0x05000400) {
    // PLTT range: clear gPlttBufferFaded + Unfaded + compositor.
    const start = (destAddr - 0x05000000) >> 1;
    const count = sizeBytes >> 1;
    for (let i = 0; i < count; i++) {
      r.gPlttBufferFaded.set(start + i, 0);
      r.gPlttBufferUnfaded.set(start + i, 0);
    }
  } else if (destAddr >= 0x07000000 && destAddr < 0x07000400) {
    // OAM range: clear visible flags
    const start = (destAddr - 0x07000000) / 8;
    const count = Math.min(sizeBytes / 8, 128 - start);
    for (let i = 0; i < count; i++) {
      const oam = r.gba.oam[start + i];
      if (oam) oam.visible = false;
    }
  } else {
    // VRAM range (default).
    const vram = r.gba.vram;
    const offset = destAddr % vram.byteLength;
    const clearSize = Math.min(sizeBytes, vram.byteLength - offset);
    if (clearSize > 0) vram.fill(0, offset, offset + clearSize);
  }
}

/** 1:1 decomp `DmaClearLarge16(channel, dest, size, blockSize)` — clear `size`
 *  bytes at `dest` in chunks of `blockSize`. For our engine = identical to
 *  DmaClear16 (= no chunking needed in JS). */
export function DmaClearLarge16(_channel: number, destAddr: number, sizeBytes: number, _blockSize: number): void {
  DmaClear16(_channel, destAddr, sizeBytes);
}

/** 1:1 decomp `DmaClear32(channel, dest, size)` — clear bytes at `dest`.
 *  Routes: VRAM (0x06000000), OAM (0x07000000), PLTT (0x05000000).
 *  Our engine: `dest` is the absolute GBA address, we dispatch to the right buffer. */
export function DmaClear32(_channel: number, destAddr: number, sizeBytes: number): void {
  const r = rt();
  if (destAddr >= 0x07000000 && destAddr < 0x07000400) {
    // OAM range: clear visible flags for all the affected sprites.
    const start = (destAddr - 0x07000000) / 8;
    const count = Math.min(sizeBytes / 8, 128 - start);
    for (let i = 0; i < count; i++) {
      const oam = r.gba.oam[start + i];
      if (oam) {
        oam.visible = false;
        oam.objMode = 0;
        oam.affineMode = 0;
      }
    }
  } else if (destAddr >= 0x05000000 && destAddr < 0x05000400) {
    // PLTT range: clear gPlttBufferFaded (and palette buffer).
    const start = (destAddr - 0x05000000) >> 1;
    const count = sizeBytes >> 1;
    for (let i = 0; i < count; i++) r.gPlttBufferFaded.set(start + i, 0);
  } else {
    // VRAM range (default).
    const offset = destAddr % r.gba.vram.byteLength;
    const clearSize = Math.min(sizeBytes, r.gba.vram.byteLength - offset);
    if (clearSize > 0) r.gba.vram.fill(0, offset, offset + clearSize);
  }
}

/** 1:1 decomp `CpuFill16(value, dest, size)` — fill 16-bit.
 *  Supports VRAM and PLTT (address-based) AND memory buffers (Uint16Array):
 *  in C, dest is a pointer that covers BOTH cases (EWRAM tilemap buffers
 *  included) — the old version SILENTLY no-op'd on a typed array
 *  (BG1 background of the PokéNav map never set, finding from the region_map agent). */
export function CpuFill16(value: number, destAddr: number | Uint16Array, sizeBytes: number): void {
  const r = rt();
  if (destAddr instanceof Uint16Array) {
    const n = Math.min(sizeBytes >> 1, destAddr.length);
    for (let i = 0; i < n; i++) destAddr[i] = value & 0xFFFF;
    return;
  }
  if (destAddr >= VRAM && destAddr < VRAM + VRAM_SIZE) {
    const offset = destAddr - VRAM;
    const end = Math.min(offset + sizeBytes, VRAM_SIZE);
    const view = new Uint16Array(r.gba.vram.buffer, offset, (end - offset) >> 1);
    view.fill(value & 0xFFFF);
  } else if (destAddr >= PLTT && destAddr < PLTT + PLTT_SIZE) {
    const start = (destAddr - PLTT) >> 1;
    const count = sizeBytes >> 1;
    for (let i = 0; i < count; i++) {
      r.gPlttBufferFaded.set(start + i, value & 0xFFFF);
    }
  }
}

/** 1:1 decomp `u32 GetDecompressedDataSize(const u32 *ptr)` (decompress.c) — reads
 *  the decompressed size from the LZ77 header (bytes 1-3 little-endian).
 *  Harness: the assets are PRE-decompressed → size = byteLength of the asset
 *  (string symbol via assetCache, or direct buffer). */
export function GetDecompressedDataSize(data: string | Uint8Array | null): number {
  if (!data) return 0;
  if (typeof data === 'string') {
    const a = getAsset(data);
    return a ? a.byteLength : 0;
  }
  return data.byteLength;
}

/** 1:1 decomp `CpuFill32(value, dest, size)` — fill 32-bit.
 *  Supports VRAM, OAM (hide sprites) and PLTT. */
export function CpuFill32(value: number, destAddr: number, sizeBytes: number): void {
  const r = rt();
  if (destAddr >= VRAM && destAddr < VRAM + VRAM_SIZE) {
    const offset = destAddr - VRAM;
    const end = Math.min(offset + sizeBytes, VRAM_SIZE);
    const view = new Uint32Array(r.gba.vram.buffer, offset, (end - offset) >> 2);
    view.fill(value >>> 0);
  } else if (destAddr >= OAM && destAddr < OAM + OAM_SIZE) {
    for (const entry of r.gba.oam) {
      entry.visible = false;
    }
  } else if (destAddr >= PLTT && destAddr < PLTT + PLTT_SIZE) {
    CpuFill16(value & 0xFFFF, destAddr, sizeBytes);
    CpuFill16((value >>> 16) & 0xFFFF, destAddr + 2, sizeBytes > 2 ? sizeBytes - 2 : 0);
  }
}

/** = BIOS `CpuSet(src, dest, control)` — copy/fill 16/32-bit.
 *  Real copy when src/dest are TypedArrays (the case of the ported callers);
 *  control = count (bits 0-20) | fill (bit 24) | 32-bit (bit 26), 1:1 gba/syscall.
 *  Raw GBA addresses (numbers): not modelled → throw fail-fast (no
 *  silent no-op — anti-stub doctrine, audit gfx-substrate 2026-07-02). */
export function CpuSet(src: unknown, dest: unknown, control: number): void {
  const count = control & 0x1FFFFF;
  const fill = (control & (1 << 24)) !== 0;
  const is32 = (control & (1 << 26)) !== 0;
  const units = count * (is32 ? 2 : 1);  // in 16-bit units for the u16 views
  const d = dest as { length?: number; set?: unknown; [i: number]: number };
  const s = src as { length?: number; [i: number]: number };
  if (d && typeof d.length === 'number') {
    if (fill) {
      const v = s && typeof s.length === 'number' ? s[0] : (src as number);
      for (let i = 0; i < units && i < d.length; i++) d[i] = v;
    } else if (s && typeof s.length === 'number') {
      for (let i = 0; i < units && i < d.length && i < s.length; i++) d[i] = s[i];
    }
    return;
  }
  throw new Error('[decomp-globals] CpuSet: dest is not a TypedArray (raw GBA addressing not modelled)');
}

/** = BIOS `CpuFastSet` — same semantics as CpuSet (32-bit, count in words). */
export function CpuFastSet(src: unknown, dest: unknown, control: number): void {
  CpuSet(src, dest, (control & 0x1FFFFF) | (control & (1 << 24)) | (1 << 26));
}

/** 1:1 decomp src/intro_credits_graphics.c:729 — loads BG2/BG3 Scene 2.
 *  scenery=1 (always called with 1): trees scenery (= bike ride forest).
 *  scenery=0: clouds (= never used in the Pokemon Emerald intro).
 *
 *  VRAM layout Scene 2 (= absolute GBA addresses, modulo VRAM size):
 *    - sGrass_Gfx → BG_CHAR_ADDR(1)    (BG3 ground char data)
 *    - sGrass_Tilemap → BG_SCREEN_ADDR(15) (BG3 tilemap)
 *    - sGrass_Pal → BG palette bank 15
 *    - sTrees_Gfx → BG_CHAR_ADDR(0)    (BG2 trees char data)
 *    - sTrees_Tilemap → BG_SCREEN_ADDR(6) (BG2 tilemap)
 *    - sTrees_Pal → BG palette bank 0 */
export function LoadIntroPart2Graphics(scenery: number): void {
  // Ground (BG3): always loaded, whatever scenery is
  LZ77UnCompVram(sGrass_Gfx, BG_CHAR_ADDR(1));
  LZ77UnCompVram(sGrass_Tilemap, BG_SCREEN_ADDR(15));
  LoadPalette(sGrass_Pal, BG_PLTT_ID(15), 32);  // BG palette bank 15
  if (scenery === 1) {
    // Trees + small trees sprites (= bike ride forest scenery)
    LZ77UnCompVram(sTrees_Gfx, BG_CHAR_ADDR(0));
    LZ77UnCompVram(sTrees_Tilemap, BG_SCREEN_ADDR(6));
    LoadPalette(sTrees_Pal, BG_PLTT_ID(0), 32);  // BG palette bank 0
    // TODO LoadCompressedSpriteSheet(sSpriteSheet_TreesSmall) + LoadPalette(sTreesSmall_Pal, OBJ)
    // TODO CreateTreeSprites() — Phase 2 (= animated sprite OAM trees)
  }
  // gIntroCredits_MovingSceneryState = INTROCRED_SCENERY_NORMAL is set by
  // the bodyC Task_Scene2_Load directly (module-local var).
  // gReservedSpritePaletteCount = 8 → no-op for us (= OBJ palette alloc).
}

/** 1:1 decomp src/sprite.c:1581-1587 — delegated to `src/engine/sprite.ts`
 *  (= strict 1:1 source of truth for the palette tag system). */
export { FreeAllSpritePalettes } from '../../src/sprite';

// ═══════════════════════════════════════════════════════════════════════════════
// SCENE 2 STUBS (Phase 0b minimum viable — no-op so it does not crash)
// TODO Phase 0c: implement 1:1 decomp src/intro.c
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/intro.c:274 — sprite sheets for Volbeat/Torchic/Manectric.
 *  The loop `for (i=0; i < ARRAY_COUNT-1; i++)` skips the final `{}` sentinel, so
 *  we do include the empty terminator (our loop handles `length - 1`). */
export const sSpriteSheet_RunningPokemon: ReadonlyArray<{ data: string, size: number, tag: string | number }> = [
  { data: 'gIntroVolbeat_Gfx', size: 0x400, tag: 'TAG_VOLBEAT' },
  { data: 'gIntroTorchic_Gfx', size: 0xC00, tag: 'TAG_TORCHIC' },
  { data: 'gIntroManectric_Gfx', size: 0x2000, tag: 'TAG_MANECTRIC' },
  { data: '', size: 0, tag: '' },  // sentinel
];

/** 1:1 decomp src/intro.c — Bubbles (Kyogre Scene 3). */
export const sSpriteSheet_Bubbles: { data: string, size: number, tag: string | number } = {
  data: 'gIntroBubbles_Gfx', size: 0x600, tag: 'TAG_BUBBLES',
};
export const sSpritePalette_Bubbles: { data: string, tag: string | number } = {
  data: 'gIntroBubbles_Pal', tag: 'TAG_BUBBLES',
};

/** 1:1 decomp src/intro.c — Lightning (Rayquaza Scene 3). */
export const sSpriteSheet_Lightning: { data: string, size: number, tag: string | number } = {
  data: 'gIntroLightning_Gfx', size: 0xC00, tag: 'TAG_LIGHTNING',
};
export const sSpritePalette_Lightning: ReadonlyArray<{ data: string, tag: string | number }> = [
  { data: 'gIntroLightning_Pal', tag: 'TAG_LIGHTNING' },
];

/** 1:1 decomp src/intro.c — Rayquaza orb (intro blast). */
export const sSpriteSheet_RayquazaOrb: { data: string, size: number, tag: string | number } = {
  data: 'sIntroMisc_Gfx', size: 0xA00, tag: 'TAG_RAYQUAZA_ORB',
};
export const sSpritePalette_RayquazaOrb: ReadonlyArray<{ data: string, tag: string | number }> = [
  { data: 'sIntroRayquzaOrb_Pal', tag: 'TAG_RAYQUAZA_ORB' },
];

/** 1:1 decomp src/intro.c:281 — OBJ palettes for Volbeat/Torchic/Manectric. */
export const sSpritePalettes_RunningPokemon: ReadonlyArray<{ data: string, tag: string | number }> = [
  { data: 'gIntroVolbeat_Pal', tag: 'TAG_VOLBEAT' },
  { data: 'gIntroTorchic_Pal', tag: 'TAG_TORCHIC' },
  { data: 'gIntroManectric_Pal', tag: 'TAG_MANECTRIC' },
];

// 1:1 decomp intro.c:621-663 — the player's bicycle anim table (the PEDALING). Was a stub
// empty `[]` → `.anims = []` set on the player sprite (intro scene 2) → BeginAnim finds no
// frame → player frozen, no pedaling (Brendan AND May). Fast/Slow loop (JUMP 0);
// frames at offsets 0/64/128/192 = the 4 pedaling frames in the player sheet.
const sAnim_PlayerBicycle_Fast = [ ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(64, 4), ANIMCMD_FRAME(128, 4), ANIMCMD_FRAME(192, 4), ANIMCMD_JUMP(0) ];
const sAnim_PlayerBicycle_Slow = [ ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(64, 8), ANIMCMD_FRAME(128, 8), ANIMCMD_FRAME(192, 8), ANIMCMD_JUMP(0) ];
const sAnim_PlayerBicycle_LookBack = [ ANIMCMD_FRAME(256, 4), ANIMCMD_FRAME(320, 4), ANIMCMD_FRAME(384, 4), ANIMCMD_END ];
const sAnim_PlayerBicycle_LookForward = [ ANIMCMD_FRAME(384, 16), ANIMCMD_FRAME(320, 16), ANIMCMD_FRAME(256, 16), ANIMCMD_END ];
export const sAnims_PlayerBicycle: ReadonlyArray<ReadonlyArray<unknown>> = [
  sAnim_PlayerBicycle_Fast, sAnim_PlayerBicycle_Slow, sAnim_PlayerBicycle_LookBack, sAnim_PlayerBicycle_LookForward,
];

// 1:1 decomp battle_anim_rock.c:191 — gAncientPowerRockSpriteTemplate, BORROWED by the intro
// (scene 3 Groudon → CreateGroudonRockSprites). The battle side creates it via the anim interpreter
// (symbol table), so the REAL object was not committed anywhere → the intro could NOT
// resolve it (CreateSpriteFromTemplate → -1 → zero rocks). Re-materialized here as a 1:1 object
// (lightweight hub already imported by the intro; avoids pulling the battle-anim graph into the intro boot).
// OAM = data/battle_anim.h:30 gOamData_AffineOff_ObjNormal_32x32 (32x32, 4bpp). 6 anims = rock sizes
// (offset 0/16/32/48/64/80). tileTag/paletteTag ANIM_TAG_ROCKS (gfx loaded by the intro
// via gBattleAnimPicTable). decomp callback = AnimRaiseSprite but the intro overrides it (SpriteCB_GroudonRocks).
const gOamData_AffineOff_ObjNormal_32x32 = {
  shape: 0, size: 2, priority: 2, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0,
} as const;
const sAnim_Rock_Biggest  = [ ANIMCMD_FRAME(0,  1), ANIMCMD_END ];
const sAnim_Rock_Bigger   = [ ANIMCMD_FRAME(16, 1), ANIMCMD_END ];
const sAnim_Rock_Big      = [ ANIMCMD_FRAME(32, 1), ANIMCMD_END ];
const sAnim_Rock_Small    = [ ANIMCMD_FRAME(48, 1), ANIMCMD_END ];
const sAnim_Rock_Smaller  = [ ANIMCMD_FRAME(64, 1), ANIMCMD_END ];
const sAnim_Rock_Smallest = [ ANIMCMD_FRAME(80, 1), ANIMCMD_END ];
const sAnims_BasicRock = [ sAnim_Rock_Biggest, sAnim_Rock_Bigger, sAnim_Rock_Big, sAnim_Rock_Small, sAnim_Rock_Smaller, sAnim_Rock_Smallest ];
export const gAncientPowerRockSpriteTemplate = {
  // M3 substrate: the rocks' gfx/pal register under the STRING key 'ANIM_TAG_ROCKS'
  // (gBattleAnimPicTable[58].tag, decomp-globals:1361) → _tagToU16 maps it to a synthetic u16.
  // Passing the numeric 10058 would NOT match (cf. the 'TAG_VERSION'/version banner trap).
  tileTag: 'ANIM_TAG_ROCKS', paletteTag: 'ANIM_TAG_ROCKS',
  oam: gOamData_AffineOff_ObjNormal_32x32,
  anims: sAnims_BasicRock,
  images: null,
  affineAnims: null,
  callback: null,
};

// ─── PHASE E2.B — SpriteTemplate intro_credits_graphics 1:1 (player/bike/flygon) ──
// OAM + anims (intro_credits_graphics.c:443-577) of the 5 templates used IN THE INTRO
// (scene 2 bike: Brendan/May + their bikes + Flygon, cf. intro.c:1400-1408). The templates
// (with callback) are built in the CreateIntro*Sprite functions below, callback resolved via
// spriteCallbacks (ESM anti-cycle — same pattern as StartPokemonLogoShine). STRING tags =
// catalog keys. (sSpriteTemplate_MovingScenery = credits-only, never created in the intro
// — cf. intro.c which only freezes gIntroCredits_MovingSceneryState — so not converted here.)

// intro_credits_graphics.c:443 — sOamData_Player (64x64, 4bpp, priority 1); Brendan & May share
const sOamData_Player = { shape: 0, size: 3, priority: 1, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 } as const;
const sAnim_Player = [ ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(64, 8), ANIMCMD_FRAME(128, 8), ANIMCMD_FRAME(192, 8), ANIMCMD_JUMP(0) ];
const sAnims_Player = [ sAnim_Player ];

// intro_credits_graphics.c:487 — sOamData_Bicycle (64x32, 4bpp, priority 1)
const sOamData_Bicycle = { shape: 1, size: 3, priority: 1, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 } as const;
const sAnim_Bicycle = [ ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(32, 8), ANIMCMD_FRAME(64, 8), ANIMCMD_FRAME(96, 8), ANIMCMD_JUMP(0) ];
const sAnims_Bicycle = [ sAnim_Bicycle ];

// intro_credits_graphics.c:531 — sOamData_Flygon (64x64, 4bpp, priority 1) ; 2 anims (left/right half)
const sOamData_Flygon = { shape: 0, size: 3, priority: 1, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 } as const;
const sAnim_FlygonLeft = [ ANIMCMD_FRAME(0, 16), ANIMCMD_END ];
const sAnim_FlygonRight = [ ANIMCMD_FRAME(64, 16), ANIMCMD_END ];
const sAnims_Flygon = [ sAnim_FlygonLeft, sAnim_FlygonRight ];

/** 1:1 decomp src/intro_credits_graphics.c:1118 — creates Brendan + bicycle sprites,
 *  links them via sPlayerSpriteId so that SpriteCB_Bicycle syncs the position.
 *  Phase E2.B: REAL SpriteTemplate (Brendan/BrendanBicycle) → CreateSprite game-form. */
export function CreateIntroBrendanSprite(x: number, y: number): number {
  const r = rt();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const playerCb = ((globalThis as any).SpriteCB_Player ?? r.spriteCallbacks.get('SpriteCB_Player') ?? null) as ((sprite: unknown, rt: unknown) => void) | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const bicycleCb = ((globalThis as any).SpriteCB_Bicycle ?? r.spriteCallbacks.get('SpriteCB_Bicycle') ?? null) as ((sprite: unknown, rt: unknown) => void) | null;
  const sSpriteTemplate_Brendan = {
    tileTag: 'TAG_BRENDAN', paletteTag: 'TAG_BRENDAN',
    oam: sOamData_Player, anims: sAnims_Player, images: null, affineAnims: null, callback: playerCb,
  };
  const sSpriteTemplate_BrendanBicycle = {
    tileTag: 'TAG_BICYCLE', paletteTag: 'TAG_BRENDAN',
    oam: sOamData_Bicycle, anims: sAnims_Bicycle, images: null, affineAnims: null, callback: bicycleCb,
  };
  const playerSpriteId = _CreateSprite_game(r, sSpriteTemplate_Brendan, x, y, 2);
  const bicycleSpriteId = _CreateSprite_game(r, sSpriteTemplate_BrendanBicycle, x, y + 8, 3);
  // 1:1 decomp: `gSprites[bicycleSpriteId].sPlayerSpriteId = playerSpriteId;`
  // `sPlayerSpriteId = data[0]` (alias for the bicycle data field)
  const bicycle = r.getSprite(bicycleSpriteId);
  if (bicycle) bicycle.data[0] = playerSpriteId;
  return playerSpriteId;
}

/** 1:1 decomp src/intro_credits_graphics.c:1126 — creates May + bicycle sprites.
 *  Phase E2.B: REAL SpriteTemplate (May/MayBicycle) → CreateSprite game-form. */
export function CreateIntroMaySprite(x: number, y: number): number {
  const r = rt();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const playerCb = ((globalThis as any).SpriteCB_Player ?? r.spriteCallbacks.get('SpriteCB_Player') ?? null) as ((sprite: unknown, rt: unknown) => void) | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const bicycleCb = ((globalThis as any).SpriteCB_Bicycle ?? r.spriteCallbacks.get('SpriteCB_Bicycle') ?? null) as ((sprite: unknown, rt: unknown) => void) | null;
  const sSpriteTemplate_May = {
    tileTag: 'TAG_MAY', paletteTag: 'TAG_MAY',
    oam: sOamData_Player, anims: sAnims_Player, images: null, affineAnims: null, callback: playerCb,
  };
  const sSpriteTemplate_MayBicycle = {
    tileTag: 'TAG_BICYCLE', paletteTag: 'TAG_MAY',
    oam: sOamData_Bicycle, anims: sAnims_Bicycle, images: null, affineAnims: null, callback: bicycleCb,
  };
  const playerSpriteId = _CreateSprite_game(r, sSpriteTemplate_May, x, y, 2);
  const bicycleSpriteId = _CreateSprite_game(r, sSpriteTemplate_MayBicycle, x, y + 8, 3);
  const bicycle = r.getSprite(bicycleSpriteId);
  if (bicycle) bicycle.data[0] = playerSpriteId;
  return playerSpriteId;
}

/** 1:1 decomp src/intro_credits_graphics.c:1162 — creates Flygon in 2 halves
 *  (left/right) because the sprite is too big for 1 OAM (= 64x64 max). The right half
 *  uses StartSpriteAnim 1 + SpriteCB_FlygonRightHalf to sync with the left one. */
export function CreateIntroFlygonSprite(x: number, y: number): number {
  const r = rt();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leftCb = ((globalThis as any).SpriteCB_FlygonLeftHalf ?? r.spriteCallbacks.get('SpriteCB_FlygonLeftHalf') ?? null) as ((sprite: unknown, rt: unknown) => void) | null;
  const sSpriteTemplate_FlygonLatias = {
    tileTag: 'TAG_FLYGON_LATIAS', paletteTag: 'TAG_FLYGON_LATIAS',
    oam: sOamData_Flygon, anims: sAnims_Flygon, images: null, affineAnims: null, callback: leftCb,
  };
  const leftSpriteId = _CreateSprite_game(r, sSpriteTemplate_FlygonLatias, x - 32, y, 5);
  const rightSpriteId = _CreateSprite_game(r, sSpriteTemplate_FlygonLatias, x + 32, y, 6);
  const right = r.getSprite(rightSpriteId);
  if (right) right.data[0] = leftSpriteId;  // sLeftSpriteId = data[0]
  r.StartSpriteAnim(rightSpriteId, 1);
  // 1:1 decomp: `gSprites[rightSpriteId].callback = &SpriteCB_FlygonRightHalf;`
  // Overrides the template's callback (FlygonLeftHalf no-op) for the right half.
  const rightCb = r.spriteCallbacks.get('SpriteCB_FlygonRightHalf');
  if (right && rightCb) {
    right.callback = (spr) => rightCb(spr, r);
  }
  return leftSpriteId;
}

/** 1:1 decomp src/intro_credits_graphics.c:924 — creates the Task_BicycleBgAnimation
 *  which animates the parallax BGs during Scene 2 bike ride.
 *  data layout: data[0]=mode, data[1]=bg1Speed, [2]=bg1PosHi, [3]=bg1PosLo,
 *  [4]=bg2Speed, [5]=bg2PosHi, [6]=bg2PosLo, [7]=bg3Speed, [8]=bg3PosHi=8, [9]=bg3PosLo.
 *  The Task_BicycleBgAnimation callback is registered in spriteCallbacks by GameScene. */
export function CreateBicycleBgAnimationTask(mode: number, bg1Speed: number, bg2Speed: number, bg3Speed: number): number {
  const r = rt();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const taskFn = r.spriteCallbacks.get('Task_BicycleBgAnimation') as any;
  if (!taskFn) {
    console.warn('[decomp-globals] Task_BicycleBgAnimation not registered; BG scroll inactive');
    return r.CreateTask(() => { /* no-op fallback */ }, 0);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const taskId = r.CreateTask((t: any) => taskFn(t, r), 0);
  const task = r.gTasks[taskId];
  if (task) {
    task.data[0] = mode;
    task.data[1] = bg1Speed;
    task.data[2] = 0;
    task.data[3] = 0;
    task.data[4] = bg2Speed;
    task.data[5] = 0;
    task.data[6] = 0;
    task.data[7] = bg3Speed;
    task.data[8] = 8;
    task.data[9] = 0;
    // 1:1 decomp: run task body immediately for first frame.
    taskFn(task, r);
  }
  return taskId;
}

/** 1:1 decomp src/intro_credits_graphics.c:761 — BGCNT setup for Scene 2.
 *  scenery=1 → trees bike ride (= used by intro Scene 2). Enables
 *  BG1+BG2+BG3+OBJ via DISPCNT MODE_0. */
export function SetIntroPart2BgCnt(scenery: number): void {
  const r = rt();
  // 1:1 decomp BGCNT_TXT256x256 = 0x0000 (= text mode 256×256, default).
  r.SetGpuReg(REG_OFFSET_BG3CNT, BGCNT_PRIORITY(3) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(6));
  r.SetGpuReg(REG_OFFSET_BG2CNT, BGCNT_PRIORITY(2) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(7));
  r.SetGpuReg(REG_OFFSET_BG1CNT, BGCNT_PRIORITY(1) | BGCNT_CHARBASE(1) | BGCNT_SCREENBASE(15));
  r.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0 | DISPCNT_OBJ_1D_MAP | DISPCNT_BG1_ON | DISPCNT_BG2_ON | DISPCNT_BG3_ON | DISPCNT_OBJ_ON);
  void scenery;  // cases 0/1/2 share the same setup for intro
}
/** 1:1 decomp src/intro_credits_graphics.c:989 — cycles the scenery palette colors
 *  every 4 frames for a shimmer effect (sun reflection on grass).
 *
 *  mode=0 (default): swap palette colors 9↔10 of BG bank 0.
 *  mode=2: swap RGB(7,9,15)↔RGB(21,20,0) then RGB(28,24,0)↔RGB(7,9,15) on
 *           palette colors 12+13.
 *  mode=1: no-op (= pause cycling).
 *
 *  The decomp uses `gMain.vblankCounter1`, which we simulate via gIntroFrameCounter. */
export function CycleSceneryPalette(mode: number): void {
  const r = rt();
  const fc = r.gIntroFrameCounter;
  if (mode === 1) return;
  if ((fc & 3) !== 0 || r.gPaletteFade.active) return;

  // Phase D-cleanup audit session 83: 1:1 decomp src/intro_credits_graphics.c
  // CycleSceneryPalette writes to gPlttBufferFaded (= TransferPlttBuffer does
  // the copy to the PLTT register at the next VBlank). No more direct gba.palette.
  if (mode === 2) {
    let x: number, y: number;
    if (fc & 4) {
      x = (7) | ((9) << 5) | ((15) << 10);   // RGB(7,9,15)
      y = (21) | ((20) << 5) | ((0) << 10);  // RGB(21,20,0)
    } else {
      x = (28) | ((24) << 5) | ((0) << 10);  // RGB(28,24,0)
      y = (7) | ((9) << 5) | ((15) << 10);   // RGB(7,9,15)
    }
    r.gPlttBufferFaded.set(0 + 12, x);
    r.gPlttBufferFaded.set(0 + 13, y);
  } else {
    // mode=0 default: swap palette colors 9 and 10
    let x: number, y: number;
    if (fc & 4) {
      x = r.gPlttBufferUnfaded.get(0 + 9);
      y = r.gPlttBufferUnfaded.get(0 + 10);
    } else {
      x = r.gPlttBufferUnfaded.get(0 + 10);
      y = r.gPlttBufferUnfaded.get(0 + 9);
    }
    r.gPlttBufferFaded.set(0 + 9, x);
    r.gPlttBufferFaded.set(0 + 10, y);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUDIO M4A WIRING (Phase 1 Action 4 #1)
// 1:1 decomp `m4aSongNumStart(MUS_X)` → NATIVE m4a engine (src/m4a.ts, ROM gSongTable).
// Song ID mapping via include/constants/songs (extracted song-table).
// ═══════════════════════════════════════════════════════════════════════════════

/** Constants 1:1 decomp `include/constants/songs.h`. Re-exported from the
 *  extracted song-table (532 entries). Re-exported here for compat with the
 *  existing imports `import { MUS_INTRO } from '../../src/decomp-globals'`.
 *  The full `SONG_ID_TO_NAME` constant is imported at the top of the file. */
export const MUS_INTRO = 414;          // mus_intro
export const MUS_INTRO_BATTLE = 442;   // mus_intro_battle
export const MUS_TITLE = 413;          // mus_title

// (Legacy priming dissolved 2026-07-11: the lazy SF2 init + voicegroup mapping
//  removed — the native engine initializes via ensureNativeEngine.)

// Exposed for the debug console
if (typeof globalThis !== 'undefined') {
  (globalThis as { __PlaySE?: typeof PlaySE }).__PlaySE = PlaySE;
(globalThis as Record<string, unknown>).__m4aSongNumStart = m4aSongNumStart;
}

/** 1:1 decomp `m4aSongNumStart(songId)` — starts a song via the NATIVE m4a engine
 *  (src/m4a.ts). The `loop` is encoded in gSongTable on the ROM side. */
// _currentSongId: set ONLY by the old legacy dispatch (dissolved
// 2026-07-11) → stays null on native. getCurrentSongId is a best-effort read by
// battle-decomp-loop (restore OW BGM) and the devtools — never critical.
let _currentSongId: number | null = null;
export function getCurrentSongId(): number | null { return _currentSongId; }

// ─── Native engine: lazy init + replay of the missed command during the
// blob fetch (web async-loading adaptation: the GBA ROM is mapped
// by default, our blob arrives over the network — the LAST requested song is
// replayed at ready, MPlayStart-replaces semantics) ────────────────────────
let _nativeEngineReady = false;
let _nativeInitKicked = false;
let _pendingNativeSongId: number | null = null;

function ensureNativeEngine(): boolean {
  if (!_nativeInitKicked) {
    _nativeInitKicked = true;
    initM4aNative().then((ok) => {
      _nativeEngineReady = ok;
      if (ok && _pendingNativeSongId !== null) {
        const id = _pendingNativeSongId;
        _pendingNativeSongId = null;
        _m4aSongNumStartNative(id);
      }
    }).catch((e) => console.error('[m4a-native] init', e));
    startM4aNativeAudio().catch((e) => console.error('[m4a-native] audio', e));
  }
  return _nativeEngineReady;
}

export function m4aSongNumStart(songId: number, loop: boolean = false): void {
  // MUS_NONE (0xFFFF) would read gSongTable outside the blob (the GBA reads the neighboring ROM
  // without flinching, JS does not) — same skip: PlayBGM never emits it. The `loop`
  // is encoded in gSongTable (ply markers ROM) on the native side → ignored here.
  void loop;
  if (songId === 0xFFFF) return;
  const ready = ensureNativeEngine();
  if (ready) _m4aSongNumStartNative(songId);
  else _pendingNativeSongId = songId;
  // Journal (ring 64, output in the audio.status dump): the SEQUENCE of starts
  // is the thread of the "silence" diagnosis — a missing start blames the game, present
  // with st=0 blames the engine.
  logAudio(`start ${songId}${ready ? '' : ' (pending)'}`);
  console.log(`[m4a-native] start id=${songId} ready=${ready} bgmSt=0x${(_gMPlayInfo_BGM_native.status >>> 0).toString(16)}`);
}

/** 1:1 decomp `m4aMPlayAllStop()` — stops all M4A playback (BGM + SE) via the
 *  native engine. Strict 1:1 ROM order: PlayBattleBGM = m4aMPlayAllStop THEN PlayBGM. */
export function m4aMPlayAllStop(): void {
  logAudio('allstop');
  if (_nativeEngineReady) _m4aMPlayAllStopNative();
  _pendingNativeSongId = null;
}

/** 1:1 decomp `FillPalBufferBlack()` (field_screen_effect.c:69-72):
 *    `CpuFastFill16(RGB_BLACK, gPlttBufferFaded, PLTT_SIZE)`
 *  Resets the whole Faded palette to BLACK. Used by `WarpFadeInScreen` BEFORE
 *  `FadeScreen(FADE_FROM_BLACK)` to make sure the screen starts BLACK
 *  before the fade in (= otherwise LoadMapTilesetPalettes has written the NEW colors
 *  into Faded → flash in normal color before the fade). */
export function FillPalBufferBlack(): void {
  const r = getRuntime();
  if (!r) return;
  for (let i = 0; i < 512; i++) {
    r.gPlttBufferFaded.set(i, 0);  // RGB_BLACK = 0
  }
}

/** 1:1 decomp `FillPalBufferWhite()` (field_screen_effect.c:64-67) — same
 *  for WHITE (= warp transitions to/from interior maps with white fade). */
export function FillPalBufferWhite(): void {
  const r = getRuntime();
  if (!r) return;
  const RGB_WHITE = 0x7FFF;  // 31, 31, 31
  for (let i = 0; i < 512; i++) {
    r.gPlttBufferFaded.set(i, RGB_WHITE);
  }
}

/** 1:1 decomp `PlayBGM(songNum)` (sound.c:563):
 *    if (gDisableMusic) songNum = 0;
 *    if (songNum == MUS_NONE) songNum = 0;
 *    m4aSongNumStart(songNum);
 *
 *  Wrapper that dispatches to our m4aSongNumStart (= bgm slot via the custom
 *  M4A engine). Before this wrapper, the `PlayBGM(MUS_X)` of the auto-callbacks fell
 *  into undefined → BGM silence everywhere in menus. */
/** 1:1 decomp constants/songs.h: `#define MUS_NONE 0xFFFF`.
 *  Migrated to an import from decomp-data songs-data.ts (cleanup B7). */
const MUS_NONE = _MUS_NONE;
let _gDisableMusic = false;
export function PlayBGM(songNum: number): void {
  // Delegation to the 1:1 home file src/sound.ts (__soundPlayBGM): sound.c:563 does
  // `songNum = 0` on MUS_NONE/gDisableMusic, then m4aSongNumStart(0) = play
  // MUS_DUMMY = STOP of the BGM — the old early-return here let the previous
  // music keep playing (divergence). Historical fallback if sound.ts is not yet
  // evaluated (early boot).
  const foyer = (globalThis as Record<string, unknown>).__soundPlayBGM as ((n: number) => void) | undefined;
  if (foyer) { foyer(songNum); return; }
  if (_gDisableMusic) return;
  if (songNum === MUS_NONE || songNum === 0) return;
  m4aSongNumStart(songNum);
}

/** 1:1 decomp `gDisableMusic` accessor (= used by the option menu). ALSO routes
 *  to the home file src/sound.ts (single gDisableMusic, read by PlayBGM/FadeInNewBGM). */
export function setDisableMusic(v: boolean): void {
  _gDisableMusic = v;
  const foyer = (globalThis as Record<string, unknown>).__soundSetDisableMusic as ((v: boolean) => void) | undefined;
  foyer?.(v);
}
export function getDisableMusic(): boolean { return _gDisableMusic; }

/** Fanfare anti-overlap token: only the LAST fanfare may resume
 *  the BGM (1:1 sFanfareCounter overwritten by the next fanfare). */
/** 1:1 decomp `PlayFanfare(songNum)` (sound.c:213) — delegates to the 1:1 home file
 *  src/sound.ts (sFanfares + Task_Fanfare) via globalThis (anti-cycle). */
export function PlayFanfare(songNum: number): void {
  (globalThis as { __soundPlayFanfare?: (n: number) => void }).__soundPlayFanfare?.(songNum);
}

/** 1:1 decomp `PlayFanfareByFanfareNum` (sound.c:180) — home file src/sound.ts
 *  (index of sFanfares, NOT a song id) via globalThis (anti-cycle). */
export function PlayFanfareByFanfareNum(num: number): void {
  (globalThis as { __soundPlayFanfareByFanfareNum?: (n: number) => void }).__soundPlayFanfareByFanfareNum?.(num);
}

/** 1:1 STRICT decomp `WaitFanfare(stop)` (sound.c:189-203) — home file src/sound.ts
 *  (sFanfareCounter + m4aMPlayContinue) via globalThis (anti-cycle). */
export function WaitFanfare(stop: boolean = false): boolean {
  const f = (globalThis as { __soundWaitFanfare?: (s: boolean) => boolean }).__soundWaitFanfare;
  return f ? f(stop) : true;
}

/** 1:1 decomp `PlaySE(seId)` (sound.c:572): PlaySE = m4aSongNumStart — the
 *  SE1/SE2/SE3 routing comes from gSongTable (ms column), read by the native driver. */
export function PlaySE(seId: number): void {
  m4aSongNumStart(seId);
}

/** Map species ID → species name (= cry filename `cries/<name>.wav`).
 *  1:1 decomp `include/constants/species.h` — mapping generated dynamically
 *  from `public/decomp/em/constants.json` (SPECIES_*) + cries.json (filename).
 *  At boot, `loadSpeciesNamesAsync()` populates this map (= 388+ species). */
const SPECIES_NAMES: Record<number, string> = {};
let _speciesNamesLoaded = false;
let _speciesNamesLoadingPromise: Promise<void> | null = null;

/** Loads the species ID → name map asynchronously via cries.json + species-data.ts.
 *  Bug session 89 fix: before, we read `constants.json`, which does NOT contain
 *  the `SPECIES_X = N` (constants.json only has the flags + items + maps).
 *  The species IDs live in `auto/include/constants/species-data.ts` (= 387
 *  consts `export const SPECIES_X = N`). We import them directly + cross-reference
 *  with cries.json to resolve the ID → cry filename.
 *
 *  Call at boot (= GameScene.preload). Idempotent. */
export async function loadSpeciesNamesAsync(): Promise<void> {
  if (_speciesNamesLoaded) return;
  if (_speciesNamesLoadingPromise) return _speciesNamesLoadingPromise;
  _speciesNamesLoadingPromise = (async () => {
    try {
      // species-data.ts exports all the `SPECIES_X = N`. Module import = sync
      // after bundling, but we dynamic-import to stay async-safe.
      const [speciesData, criesResp] = await Promise.all([
        import('../../include/constants/species'),
        fetch('/decomp/em/cries.json'),
      ]);
      const cries = await criesResp.json() as Record<string, string>;
      // Iterate species-data exports: for each SPECIES_X = N, lookup cries[SPECIES_X].
      for (const [key, value] of Object.entries(speciesData)) {
        if (!key.startsWith('SPECIES_')) continue;
        if (typeof value !== 'number') continue;
        const cryPath = cries[key];
        if (!cryPath) continue;
        // cryPath = "cries/lotad.wav" → "lotad"
        const m = cryPath.match(/cries\/(.+)\.wav$/);
        if (m) SPECIES_NAMES[value] = m[1];
      }
      _speciesNamesLoaded = true;
      console.log('[loadSpeciesNamesAsync] loaded', Object.keys(SPECIES_NAMES).length, 'species cry mappings');
    } catch (e) {
      console.warn('[loadSpeciesNamesAsync] failed:', e);
    }
  })();
  return _speciesNamesLoadingPromise;
}

/** 1:1 decomp `PlayCryInternal(species, pan, volume, priority, mode)` — delegates
 *  to the 1:1 home file src/sound.ts (SetPokemonCryTone + gCryTable → native engine) via
 *  globalThis (anti-cycle). The cry writes gSoundInfo.pcmBuffer (1:1 DirectSound). */
export function PlayCryInternal(
  species: number, pan: number, volume: number, priority: number, mode: number,
): void {
  // 🩸 paid for ("Lotad's cry muted at the Birch speech"): the old gate
  // `if (!_nativeEngineReady) return;` DROPPED SILENTLY — the flag is local to
  // THIS module, and the call arrived with a cold flag while the engine (global
  // __soundPlayCryInternal, set by src/sound.ts) had been alive and sounding for
  // minutes. The global IS the proof-of-life of the 1:1 home file: if it exists, we
  // delegate, full stop. If it is missing, we kick the init and SCREAM (repo rule: a gate
  // that loses an asset never stays silent).
  const fn = (globalThis as { __soundPlayCryInternal?: (s: number, p: number, v: number, pr: number, m: number) => void })
    .__soundPlayCryInternal;
  if (!fn) {
    ensureNativeEngine();
    logAudio(`cry LOST sp=${species} (engine not ready)`);
    console.error('[m4a-native] PlayCryInternal: cry lost, engine not ready', { species, pan, volume, priority, mode });
    return;
  }
  fn(species, pan, volume, priority, mode);
}

// Cry channel for the combat anims: battle_anim_sound_tasks (_playCryOf → GROWL/ROAR/
// Hyper Voice…) reads `globalThis.__playCry`, which was WRITTEN NOWHERE → all the
// anim cries were silent (silent no-op). Pan ignored (same debt as
// PlayCryInternal).
(globalThis as Record<string, unknown>).__playCry = (species: number, pan?: number) =>
  PlayCryInternal(species, pan ?? 0, 0, 0, 0);

// ─── 1:1 decomp IsSEPlaying / IsCryPlaying / IsCryFinished / IsFanfareTaskInactive ─
// Delegated to the home file src/sound.ts (gMPlayInfo_SE1/2/3.status of the native engine) via
// globalThis __sound* (anti-cycle harness↔src). The old end-times tracking of the
// legacy sound shim is dissolved.

/** 1:1 decomp `IsSEPlaying` (sound.c:606) — home file src/sound.ts. */
export function IsSEPlaying(): boolean {
  const f = (globalThis as { __soundIsSEPlaying?: () => boolean }).__soundIsSEPlaying;
  return f ? f() : false;
}

/** 1:1 decomp `IsCryPlaying` (sound.c:534) — home file src/sound.ts. */
export function IsCryPlaying(): boolean {
  const f = (globalThis as { __soundIsCryPlaying?: () => boolean }).__soundIsCryPlaying;
  return f ? f() : false;
}

/** 1:1 decomp `IsCryFinished` (sound.c:497) — home file src/sound.ts. */
export function IsCryFinished(): boolean {
  const f = (globalThis as { __soundIsCryFinished?: () => boolean }).__soundIsCryFinished;
  return f ? f() : true;
}

/** 1:1 decomp `IsFanfareTaskInactive` (sound.c:232) — home file src/sound.ts. */
export function IsFanfareTaskInactive(): boolean {
  const f = (globalThis as { __soundIsFanfareTaskInactive?: () => boolean }).__soundIsFanfareTaskInactive;
  return f ? f() : true;
}

// ─── Expose audio state functions on globalThis for script-opcodes ────────
// Avoids an import cycle: script-opcodes.ts reads globalThis.__decompGlobals instead of
// importing directly from decomp-globals.ts.
(globalThis as { __decompGlobals?: Record<string, unknown> }).__decompGlobals = {
  IsSEPlaying, IsCryPlaying, IsCryFinished, IsFanfareTaskInactive,
  // T5 shiny: access by TAG (battle_anim_throw _LoadGoldStarsGfx, anti-cycle).
  GetSpriteTileStartByTag, LoadCompressedSpriteSheetUsingHeap, LoadCompressedSpritePaletteUsingHeap,
  // BUG 3 Birch tutorial (original debt of the byte-VM): ScrCmd_playbgm/playmoncry/
  // fadedefaultbgm/fadenewbgm call `_dg()?.X?.()` — these keys were NEVER
  // exposed → silent no-op (Dad's TV and Birch's help were mute). The
  // functions exist above (:892/:1052/:2378): we publish them.
  m4aSongNumStart, PlayCryInternal, FadeOutBGM,
};

// ─── Side-effect imports: load modules that self-register on globalThis ─
// (Former patch flash-mask.ts removed: the cave gloom rendered 1:1 by WIN0
//  scanline — field_screen_effect.ts::InitCurrentFlashLevelScanlineEffect + AnimateFlash.)
// money box (money.ts) + coins box (coins.ts) auto-register __moneyBoxUI on load
// (imported by scrcmd which carries the show/hide/update money&coins opcodes) → an explicit import
// is not needed here (1:1: money.c/coins.c carry these fns; read by scrcmd via lazy globalThis).
// __virtualObjects (createvobject/turnvobject): auto-registers on load of src/event_object_movement.ts (batch 14).
// __mapLayoutSwap (setmaplayoutindex): auto-registers on load of src/fieldmap.ts (batch 13).

/** 1:1 decomp constants for PlayCryInternal (cf. species.h, sound.h). */
export const SPECIES_GROUDON = 405;
export const SPECIES_KYOGRE = 404;
export const SPECIES_RAYQUAZA = 406;
// 🩸 was 2 here (wrong — sound.h:41 says 10): harmless with the shim that
// ignored priority, WRONG with the real driver → re-export of the canonical one.
export { CRY_PRIORITY_NORMAL, CRY_MODE_NORMAL } from '../../include/constants/sound';

/** 1:1 decomp `SE_INTRO_BLAST` — sound effect ID 103 (cf. songs.h:109).
 *  Critical fix: before this session the value was 0x14 (= 20 = se_bang),
 *  caused by a hardcoded copy. PlaySE(SE_INTRO_BLAST) therefore called PlaySE(20)
 *  which played se_bang instead of the Rayquaza blast. */
export const SE_INTRO_BLAST = 103;

/** 1:1 decomp src/intro.c:2810 `PanFadeAndZoomScreen(screenX, screenY, zoom, alpha)`.
 *  Computes BgAffineSet for BG2 (texture (0x8000, 0x8000) → screen (screenX, screenY))
 *  with zoom (sx=sy) and rotation (alpha). Updates BG2PA/PB/PC/PD + BG2X/Y. */
export function PanFadeAndZoomScreen(screenX: number, screenY: number, zoom: number, alpha: number): void {
  const r = rt();
  const texX = 0x8000;
  const texY = 0x8000;
  // BgAffineSet: alpha as u16 (0..0xFFFF = 0..360°), interpreted via gSineTable.
  // sin/cos in Q.8 fixed (-256..256). pa = cos*sx >> 8, pb = -sin*sy >> 8, etc.
  const G_SINE = G_SINE_TABLE;
  // sineIdx = (alpha >> 8) & 0xFF (256 entries per full turn)
  const sineIdx = (alpha >> 8) & 0xFF;
  const cosIdx = (sineIdx + 64) & 0xFF;
  const sin = G_SINE[sineIdx];
  const cos = G_SINE[cosIdx];
  // Q.8 fixed math: (cos * zoom) >> 8 = pa
  const pa = (cos * zoom) >> 8;
  const pb = (-sin * zoom) >> 8;
  const pc = (sin * zoom) >> 8;
  const pd = (cos * zoom) >> 8;
  // 1:1 BIOS BgAffineSet: src.texX/texY are ALREADY 28.8 fixed (= 0x8000 = 128.0 px).
  // dest.dx = src.texX - (scrX * pa + scrY * pb). No extra shift << 8!
  const dx = texX - (screenX * pa + screenY * pb);
  const dy = texY - (screenX * pc + screenY * pd);
  // 1:1 decomp intro.c:2823-2830: pushed by SetGpuReg BG2PA..BG2Y_H (SINGLE register
  // path — routed through decomp-runtime, s16 sign-extend + 28.8 refs by
  // L/H halves + affineRefGen bump for the compositor's internal reload).
  // Replaces the direct pokes into bgAffineMatrices/config (which predated the routing).
  r.SetGpuReg(0x20 /* BG2PA */, pa & 0xFFFF);
  r.SetGpuReg(0x22 /* BG2PB */, pb & 0xFFFF);
  r.SetGpuReg(0x24 /* BG2PC */, pc & 0xFFFF);
  r.SetGpuReg(0x26 /* BG2PD */, pd & 0xFFFF);
  r.SetGpuReg(0x28 /* BG2X_L */, dx & 0xFFFF);
  r.SetGpuReg(0x2A /* BG2X_H */, (dx >> 16) & 0xFFFF);
  r.SetGpuReg(0x2C /* BG2Y_L */, dy & 0xFFFF);
  r.SetGpuReg(0x2E /* BG2Y_H */, (dy >> 16) & 0xFFFF);
}

/** 1:1 decomp `SAFE_DIV(x, y)` macro = (y == 0) ? 0 : (x / y). */
export function SAFE_DIV(x: number, y: number): number {
  return y === 0 ? 0 : Math.floor(x / y);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCENE 3 STUBS (Phase 2 minimum viable — do not crash, reach the Title screen)
// Scene 3 will be visually broken (Groudon/Kyogre/Rayquaza not shown) but
// the Tasks chain continues up to Task_EndIntroMovie → CB2_InitTitleScreen.
// TODO Phase 3: fully implement Scene 3 with preload + LZ77 + sprites.
// ═══════════════════════════════════════════════════════════════════════════════

/** Alias LZDecompressVram = LZ77UnCompVram. Try/catch wrapper so that a missing asset
 *  does not crash the whole Task (= just a warning). */
export function LZDecompressVram(srcSymbol: string, destAddr: number): void {
  try {
    LZ77UnCompVram(srcSymbol, destAddr);
  } catch (e) {
    console.warn(`[LZDecompressVram] ${srcSymbol} failed (asset not preloaded), continuing:`, (e as Error).message);
  }
}

/** Scene 3 sprite/palette loading via heap in the decomp. Our version
 *  just calls the normal functions (no heap needed since the assets are
 *  preloaded into VRAM via the standard `LoadCompressedSpriteSheet`). */
export function LoadCompressedSpriteSheetUsingHeap(sheet: unknown): void {
  if (!sheet) return;
  // sheet can be a single object or an array (LoadCompressedSpriteSheet case).
  if (Array.isArray(sheet)) {
    const first = sheet[0] as { data: string, size: number, tag: string | number } | undefined;
    if (first) LoadCompressedSpriteSheet(first);
  } else {
    LoadCompressedSpriteSheet(sheet as { data: string, size: number, tag: string | number });
  }
}
export function LoadCompressedSpritePaletteUsingHeap(pal: unknown): void {
  if (!pal) return;
  if (Array.isArray(pal)) {
    LoadSpritePalettes(pal as Array<{ data: string, tag: string | number }>);
  } else {
    LoadSpritePalette(pal);
  }
}
export function FreeMonSpritesGfx(): void { /* no-op: no heap on our side */ }

// GET_TRUE_SPRITE_INDEX re-exported from decomp-helpers (= single source).

/** 1:1 decomp battle anim sprite sheets/palettes — gBattleAnimPicTable is a
 *  sparse table; we use a Proxy-like access via a Map so as not to fill 256 stubs.
 *  Scene 3 ANIM_TAG_ROCKS = 10058 → index 58. */
const _battleAnimPicEntries: Record<number, { data: string; size: number; tag: string | number }> = {
  // Index 58 = ROCKS (ANIM_TAG_ROCKS)
  58: { data: 'gBattleAnimSpriteGfx_Rocks', size: 0x600, tag: 'ANIM_TAG_ROCKS' },
};
const _battleAnimPalEntries: Record<number, { data: string; tag: string | number }> = {
  58: { data: 'gBattleAnimSpritePal_Rocks', tag: 'ANIM_TAG_ROCKS' },
};

// Length 256 max, returns an empty stub for an unknown index (= no-op load).
function _emptyAnimPic(idx: number) { return { data: '', size: 0, tag: idx }; }
function _emptyAnimPal(idx: number) { return { data: '', tag: idx }; }
export const gBattleAnimPicTable: ReadonlyArray<{ data: string; size: number; tag: string | number }> = new Proxy([], {
  get(_t, prop) {
    if (typeof prop === 'string' && /^\d+$/.test(prop)) {
      const idx = Number(prop);
      return _battleAnimPicEntries[idx] ?? _emptyAnimPic(idx);
    }
    if (prop === 'length') return 256;
    return undefined;
  },
}) as unknown as ReadonlyArray<{ data: string; size: number; tag: string | number }>;
export const gBattleAnimPaletteTable: ReadonlyArray<{ data: string; tag: string | number }> = new Proxy([], {
  get(_t, prop) {
    if (typeof prop === 'string' && /^\d+$/.test(prop)) {
      const idx = Number(prop);
      return _battleAnimPalEntries[idx] ?? _emptyAnimPal(idx);
    }
    if (prop === 'length') return 256;
    return undefined;
  },
}) as unknown as ReadonlyArray<{ data: string; tag: string | number }>;

/** Symbol-name keys for gBattleAnimSpriteGfx_Rocks (Scene 3 preload). */
export const gBattleAnimSpriteGfx_Rocks = 'gBattleAnimSpriteGfx_Rocks';
export const gBattleAnimSpritePal_Rocks = 'gBattleAnimSpritePal_Rocks';

/** 1:1 decomp `gReservedSpritePaletteCount` — number of OBJ palettes
 *  reserved by the system. The decomp sets it to 8 during the intro. */
export let gReservedSpritePaletteCount = 0;
export function setReservedSpritePaletteCount(v: number): void { gReservedSpritePaletteCount = v; }

// Scene 3 symbol-name strings (asset cache keys)
export const gIntroGroudon_Gfx = 'gIntroGroudon_Gfx';
export const gIntroGroudon_Tilemap = 'gIntroGroudon_Tilemap';
export const gIntroKyogre_Gfx = 'gIntroKyogre_Gfx';
export const gIntroKyogre_Tilemap = 'gIntroKyogre_Tilemap';
export const gIntroLegendBg_Gfx = 'gIntroLegendBg_Gfx';
export const gIntroGroudonBg_Tilemap = 'gIntroGroudonBg_Tilemap';
export const gIntroKyogreBg_Tilemap = 'gIntroKyogreBg_Tilemap';
export const gIntroClouds_Gfx = 'gIntroClouds_Gfx';
export const gIntroCloudsSun_Tilemap = 'gIntroCloudsSun_Tilemap';
export const gIntroCloudsLeft_Tilemap = 'gIntroCloudsLeft_Tilemap';
export const gIntroCloudsRight_Tilemap = 'gIntroCloudsRight_Tilemap';
export const gIntroRayquaza_Tilemap = 'gIntroRayquaza_Tilemap';
export const gIntroRayquazaClouds_Tilemap = 'gIntroRayquazaClouds_Tilemap';
export const gIntroRayquaza_Gfx = 'gIntroRayquaza_Gfx';
export const gIntroRayquazaClouds_Gfx = 'gIntroRayquazaClouds_Gfx';
export const gIntro3Bg_Pal = 'gIntro3Bg_Pal';

// ─── Scanline effect → 1:1 MIRROR in src/game/scanline_effect.ts ──────────
// gScanlineEffect(RegBuffers) + Clear/Stop/SetParams/InitHBlankDmaTransfer +
// InitWave are ported 1:1 in src/game/scanline_effect.ts (which also sets
// globalThis.__scanlineEffectTick). Re-exported here for the existing imports.
export {
  gScanlineEffectRegBuffers, gScanlineEffect,
  ScanlineEffect_Clear, ScanlineEffect_Stop, ScanlineEffect_SetParams,
  ScanlineEffect_InitHBlankDmaTransfer, ScanlineEffect_InitWave,
} from '../../src/scanline_effect';

// ═══════════════════════════════════════════════════════════════════════════════
// TITLE SCREEN STUBS (Phase 3 minimum viable)
// ═══════════════════════════════════════════════════════════════════════════════

/** Stubs for missing decomp helpers used by CB2_InitTitleScreen.
 *
 *  DmaFill16 = clear memory range. The decomp uses it to clear VRAM/OAM/PLTT
 *  before loading the new scene. But our runtime orders the calls poorly
 *  (the LZ77s are already called BEFORE DmaFill via async preload), so DmaFill
 *  erases what we just loaded. PRAGMATIC SOLUTION: log the calls for
 *  debugging, but DO NOT erase the VRAM (= our engine does its own management).
 *  Tilemap ranges stay 0 because the LZ77 tilemaps write afterwards.
 *
 *  IMPORTANT: the original decomp MUST clear VRAM because existing
 *  samples bleed into the new scenes. On our side we have a unified VRAM + transitions
 *  controlled via gMain.state, so we can skip the clear. */
/** 1:1 decomp `DmaFill16(channel, value, dest, size)`: fills bytes at `dest` with
 *  the repeated u16 `value`. Routes: VRAM (0x06000000), OAM (0x07000000), PLTT (0x05000000).
 *
 *  Phase E fix: real impl (= was a no-op that left garbage VRAM/tilemap
 *  between transitions Birch → Cleanup → CB2_NewGame). The decomp clears
 *  systematically between scenes, so we must do the same. */
export function DmaFill16(_channel: number, value: number, destAddr: number, sizeBytes: number): void {
  const r = rt();
  const v16 = value & 0xFFFF;
  if (destAddr >= 0x06000000 && destAddr < 0x06018000) {
    // VRAM range (96KB unified BG + OBJ).
    const offsetBytes = destAddr - 0x06000000;
    const remaining = r.gba.vram.byteLength - offsetBytes;
    const count = Math.min(sizeBytes, remaining) >> 1;
    if (count > 0 && offsetBytes >= 0 && offsetBytes < r.gba.vram.byteLength) {
      const u16 = new Uint16Array(r.gba.vram.buffer, r.gba.vram.byteOffset + offsetBytes, count);
      u16.fill(v16);
    }
  } else if (destAddr >= 0x07000000 && destAddr < 0x07000400) {
    // OAM range: reset visible + tileId for the affected sprites.
    const offsetBytes = destAddr - 0x07000000;
    const startIdx = offsetBytes >> 3;  // 8 bytes per OAM entry
    const count = Math.min(sizeBytes >> 3, 128 - startIdx);
    for (let i = 0; i < count; i++) {
      const oam = r.gba.oam[startIdx + i];
      if (oam) {
        oam.visible = false;
        oam.tileId = 0;
      }
    }
  } else if (destAddr >= 0x05000000 && destAddr < 0x05000400) {
    // PLTT range: clear gPlttBufferFaded + Unfaded.
    const offsetBytes = destAddr - 0x05000000;
    const startIdx = offsetBytes >> 1;
    const count = sizeBytes >> 1;
    for (let i = 0; i < count; i++) {
      r.gPlttBufferFaded.set(startIdx + i, v16);
      r.gPlttBufferUnfaded.set(startIdx + i, v16);
    }
  }
}

export function DmaFill32(_channel: number, value: number, destAddr: number, sizeBytes: number): void {
  const r = rt();
  const v32 = value >>> 0;
  if (destAddr >= 0x06000000 && destAddr < 0x06018000) {
    const offsetBytes = destAddr - 0x06000000;
    const remaining = r.gba.vram.byteLength - offsetBytes;
    const count = Math.min(sizeBytes, remaining) >> 2;
    if (count > 0 && offsetBytes >= 0 && offsetBytes < r.gba.vram.byteLength) {
      const u32 = new Uint32Array(r.gba.vram.buffer, r.gba.vram.byteOffset + offsetBytes, count);
      u32.fill(v32);
    }
  } else if (destAddr >= 0x07000000 && destAddr < 0x07000400) {
    // OAM clear (= 8 bytes / OAM entry, processed in groups of 4 bytes).
    const offsetBytes = destAddr - 0x07000000;
    const startIdx = offsetBytes >> 3;
    const count = Math.min(sizeBytes >> 3, 128 - startIdx);
    for (let i = 0; i < count; i++) {
      const oam = r.gba.oam[startIdx + i];
      if (oam) {
        oam.visible = false;
        oam.tileId = 0;
      }
    }
  } else if (destAddr >= 0x05000000 && destAddr < 0x05000400) {
    const offsetBytes = destAddr - 0x05000000;
    const startIdx = offsetBytes >> 1;
    const count = sizeBytes >> 1;
    const lo = v32 & 0xFFFF;
    for (let i = 0; i < count; i++) {
      r.gPlttBufferFaded.set(startIdx + i, lo);
      r.gPlttBufferUnfaded.set(startIdx + i, lo);
    }
  }
}
/** = decomp `ResetPaletteFade` (palette.c:136-144): loop
 *  `PaletteStruct_Reset(i)` ×16 THEN `ResetPaletteFadeControl()` (palette.c:363
 *  = reset of ALL the gPaletteFade fields).
 *  Our port = the ResetPaletteFadeControl part only — the PaletteStruct subsystem
 *  (sPaletteStructs[16], palette.c:206-360) is NOT ported
 *  (the only live caller = battle_anim_mons.c:725, battle PAUSE; see audit
 *  gfx-substrate 2026-07-02). To be ported with PaletteStruct.
 *  ⚠️ DOES NOT TOUCH the BLDY register (= gba.blend.brightness) nor BLDCNT:
 *  before this fix we reset `r.gba.blend.brightness = 0`, which killed the
 *  BLDY=4 set in state 1 of CB2_InitOptionMenu (cursor highlight darken). */
export function ResetPaletteFade(): void {
  const r = rt();
  // 1:1 decomp ResetPaletteFade (palette.c:374): reset internal fade state only.
  // Phase B audit session 83: all the PaletteFadeControl struct fields reset.
  r.gPaletteFade.active = false;
  r.gPaletteFade.brightness = 0;
  r.gPaletteFade.startY = 0;
  r.gPaletteFade.endY = 0;
  r.gPaletteFade.currentFrame = 0;
  r.gPaletteFade.totalFrames = 1;
  r.gPaletteFade.delayRemaining = 0;
  r.gPaletteFade.delayPerStep = 0;
  r.gPaletteFade.bufferTransferDisabled = false;
  r.gPaletteFade.mode = 0;  // NORMAL_FADE
  r.gPaletteFade.yDec = false;
  r.gPaletteFade.softwareFadeFinishing = false;
  r.gPaletteFade.softwareFadeFinishingCounter = 0;
  r.gPaletteFade.hardwareFadeFinishing = false;
  r.gPaletteFade.shouldResetBlendRegisters = false;
  r.gPaletteFade.objPaletteToggle = false;
  // 1:1 decomp palette.c:380 ResetPaletteFadeControl: `deltaY = 2`. Our old
  // `= 1` was a divergence (= fade 2× slower if UpdatePaletteFade ran
  // without a prior BeginNormalPaletteFade — masked in practice because Begin sets deltaY=2).
  r.gPaletteFade.deltaY = 2;
  r.gPaletteFade.multipurpose1 = 0;
  r.gPaletteFade.multipurpose2 = 0;
  // 1:1 decomp palette.c:370: `blendColor = 0` (= RGB15 0,0,0 = black).
  // Our equivalents: targetR/G/B (set by BeginNormalPaletteFade from blendColor).
  r.gPaletteFade.targetR = 0;
  r.gPaletteFade.targetG = 0;
  r.gPaletteFade.targetB = 0;
}
export function ResetTasks(): void {
  const r = rt();
  r.ResetTasks();
  r.nextTaskId = 0;
  console.log('[ResetTasks] gTasks cleared, nextTaskId reset, size=', r.GetTaskCount());
}
/** 1:1 decomp src/palette.c:103 `TransferPlttBuffer()` — copy gPlttBufferFaded
 *  → PLTT register (= compositor-visible palette). Gated by
 *  `gPaletteFade.bufferTransferDisabled`.
 *
 *  Must be called at VBlank (= once per frame). Our runtime calls
 *  this helper at the end of runOneFrame to simulate the decomp VBlank timing. */
export function TransferPlttBuffer(): void {
  const r = rt();
  if (r.gPaletteFade.bufferTransferDisabled) return;
  r.gPlttBufferFaded.flushTo();
}

/** 1:1 decomp src/sprite.c `LoadOam()` — copy gOamBuffer → OAM register region.
 *  On the GBA, gOamBuffer is an EWRAM staging buffer that VBlank flushes to the OAM
 *  hardware (1KB). Our compositor reads `gba.oam[]` directly each frame
 *  (= no double-buffer), so this function is a no-op, kept for API compat
 *  with the decomp VBlankCB scenes that call it first. */
export function LoadOam(): void {
  // No-op: compositor reads sprite OAM directly each frame. Foundation
  // ready for Phase 4 if we add a real OAM staging buffer.
}

/** 1:1 decomp src/sprite.c `ProcessSpriteCopyRequests()` — flushes the queue
 *  of `RequestSpriteCopy(src, dest, size)` accumulated since the last VBlank.
 *  The decomp uses it for batched tile data updates (= a sprite anim that swaps
 *  its tile pattern each frame queues a copy instead of writing OBJ VRAM live).
 *
 *  Our impl: sprite tile copies are eager (= LoadCompressedSpriteSheet
 *  writes OBJ VRAM immediately). No queue → no-op. Foundation ready if
 *  Phase 4 needs batched copies for perf optimization. */
export function ProcessSpriteCopyRequests(): void {
  // No-op: sprite tile copies are eager (immediate write to objVram).
}
// ScanlineEffect_Clear/SetParams/InitHBlankDmaTransfer/Stop + __scanlineEffectTick
// → 1:1 MIRROR src/game/scanline_effect.ts (re-exported above).
export function EnableInterrupts(_flag: number): void { /* no-op */ }
/** 1:1 decomp src/sprite.c:1589-1608 — delegated to `src/engine/sprite.ts`
 *  (= strict 1:1 source of truth for the palette tag system).
 *
 *  Compat wrapper: the historical decomp-globals.ts signature accepts `pal:
 *  unknown` to tolerate the transpiled decomp callers that pass partial
 *  objects. We normalize + delegate to sprite.ts.
 *  Discards the return value (the historical signature was `void`). */
export function LoadSpritePalette(pal: { data: string, tag: string | number } | unknown): void {
  if (!pal || typeof pal !== 'object') return;
  const p = pal as { data: string, tag: string | number };
  if (typeof p.data !== 'string') return;
  void _LoadSpritePalette_1to1(p);
}

/** 1:1 decomp `UpdatePaletteFade()` — tick palette fade + return active state.
 *  Returns `true` if fade is still active, `false` when done. */
export function UpdatePaletteFade(): boolean {
  const r = rt();
  r.UpdatePaletteFade();
  return r.gPaletteFade.active;
}

/** 1:1 decomp `JOY_NEW(buttonMask)` — returns gMain.newKeys & buttonMask. */
export function JOY_NEW(buttonMask: number): number {
  return (rt().gMain as unknown as { newKeys: number }).newKeys & buttonMask;
}

/** 1:1 decomp `JOY_HELD(buttonMask)` — returns gMain.heldKeys & buttonMask. */
export function JOY_HELD(buttonMask: number): number {
  return (rt().gMain as unknown as { heldKeys: number }).heldKeys & buttonMask;
}

/** 1:1 decomp `JOY_REPEAT(buttonMask)` (= JOY_REPT in some headers) —
 *  returns gMain.newAndRepeatedKeys & buttonMask. Used by the menus for
 *  hold-to-scroll: fires on the 1st press, then every 5 frames after 40 frames. */
export function JOY_REPEAT(buttonMask: number): number {
  return (rt().gMain as unknown as { newAndRepeatedKeys: number }).newAndRepeatedKeys & buttonMask;
}
export const JOY_REPT = JOY_REPEAT;

// ScanlineEffect_InitWave → 1:1 MIRROR src/game/scanline_effect.ts (re-exported above).

// ─── PHASE E2.B — SpriteTemplate logo shine 1:1 (title_screen.c:316-353) ─────
// OAM 64x64 4bpp (paletteMode 0) + 1-frame anim. The template (with callback) is
// built at runtime in StartPokemonLogoShine because SpriteCB_PokemonLogoShine lives
// in the generated title file (which imports decomp-globals) → resolution by string
// (= what CreateSpriteFromTemplate did) avoids an ESM cycle.
const sPokemonLogoShineOamData = {
  shape: 0, size: 3, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0,
} as const;  // SPRITE_SHAPE/SIZE(64x64), ST_OAM_4BPP, ST_OAM_OBJ_NORMAL (→ OBJ_WINDOW set after creation)
const sPokemonLogoShineAnimSequence = [ ANIMCMD_FRAME(0, 4), ANIMCMD_END ];
const sPokemonLogoShineAnimTable = [ sPokemonLogoShineAnimSequence ];

/** 1:1 decomp `StartPokemonLogoShine(mode)` — title_screen.c:527.
 *  Creates the shine sweep sprite(s) with OAM_OBJ_WINDOW + SpriteCB_PokemonLogoShine.
 *  - SHINE_MODE_SINGLE_NO_BG_COLOR (0) / SHINE_MODE_SINGLE (2): 1 normal sprite
 *  - SHINE_MODE_DOUBLE (1): 1 invisible BG-color sprite + 2 Fast sprites */
export function StartPokemonLogoShine(mode: number): void {
  const r = rt();
  // 1:1 template (Phase E2.B) — replaces r.CreateSpriteFromTemplate('sPokemonLogoShine…').
  const baseCb = (globalThis as any).SpriteCB_PokemonLogoShine
    ?? r.spriteCallbacks.get('SpriteCB_PokemonLogoShine') ?? null;
  const sPokemonLogoShineSpriteTemplate = {
    tileTag: 'TAG_LOGO_SHINE', paletteTag: 'TAG_PRESS_START_COPYRIGHT',
    oam: sPokemonLogoShineOamData, anims: sPokemonLogoShineAnimTable,
    images: null, affineAnims: null,
    callback: baseCb as ((sprite: unknown, rt: unknown) => void) | null,
  };
  const SHINE_MODE_SINGLE_NO_BG_COLOR = 0;
  const SHINE_MODE_DOUBLE = 1;
  const SHINE_MODE_SINGLE = 2;
  const ST_OAM_OBJ_WINDOW = 2;

  // FIX session 81: write sprite.objMode (= source of truth, syncSpritesToOam
  // propagates it). Writing only oam[].objMode was overwritten by syncSpritesToOam
  // every frame → shine sprites rendered as NORMAL (= big visible white bar)
  // instead of OBJ_WINDOW (= invisible mask for winObj BG brightness).
  function setObjWindow(spriteId: number): void {
    const sprite = r.gSprites[spriteId];
    if (sprite) {
      sprite.objMode = ST_OAM_OBJ_WINDOW as 0 | 1 | 2;
      r.gba.oam[sprite.oamIndex].objMode = ST_OAM_OBJ_WINDOW;
    }
  }

  if (mode === SHINE_MODE_SINGLE_NO_BG_COLOR || mode === SHINE_MODE_SINGLE) {
    const spriteId = _CreateSprite_game(r, sPokemonLogoShineSpriteTemplate, 0, 68, 0);
    setObjWindow(spriteId);
    const sprite = r.gSprites[spriteId];
    if (sprite) sprite.data[0] = mode;  // sMode alias
  } else if (mode === SHINE_MODE_DOUBLE) {
    // Invisible sprite that updates BG color via SpriteCB_PokemonLogoShine
    let spriteId = _CreateSprite_game(r, sPokemonLogoShineSpriteTemplate, 0, 68, 0);
    setObjWindow(spriteId);
    let sprite = r.gSprites[spriteId];
    if (sprite) {
      sprite.data[0] = mode;
      sprite.invisible = true;
    }
    // Two faster shine sprites — callback override via direct mutation
    const fastCb = (globalThis as any).SpriteCB_PokemonLogoShine_Fast
      ?? r.spriteCallbacks.get('SpriteCB_PokemonLogoShine_Fast');
    spriteId = _CreateSprite_game(r, sPokemonLogoShineSpriteTemplate, 0, 68, 0);
    setObjWindow(spriteId);
    sprite = r.gSprites[spriteId];
    if (sprite && fastCb) sprite.callback = (spr: unknown) => (fastCb as (s: unknown, rt: unknown) => void)(spr, r);
    spriteId = _CreateSprite_game(r, sPokemonLogoShineSpriteTemplate, -80, 68, 0);
    setObjWindow(spriteId);
    sprite = r.gSprites[spriteId];
    if (sprite && fastCb) sprite.callback = (spr: unknown) => (fastCb as (s: unknown, rt: unknown) => void)(spr, r);
  }
}

/** Memory addresses GBA hardware constants. */
export const VRAM = 0x06000000;
export const OAM = 0x07000000;
export const PLTT = 0x05000000;
export const OAM_SIZE = 0x400;
// VRAM_SIZE already declared above

/** Window control bits (1:1 GBA). */
export const WININ_WIN0_BG_ALL = 0xF;
export const WININ_WIN0_OBJ = 0x10;
export const WININ_WIN1_BG_ALL = 0xF00;
export const WININ_WIN1_OBJ = 0x1000;
export const WINOUT_WIN01_BG_ALL = 0xF;
export const WINOUT_WIN01_BG0 = 1 << 0;   // 1:1 io_reg.h:567
export const WINOUT_WIN01_OBJ = 0x10;
export const WINOUT_WIN01_CLR = 0x20;
export const WINOUT_WINOBJ_BG0 = 1 << 8;  // 1:1 io_reg.h:575
// 1:1 decomp io_reg.h:582 = WINOUT_WINOBJ_BG_ALL(0xF00) | WINOUT_WINOBJ_OBJ(0x1000) |
// WINOUT_WINOBJ_CLR(0x2000) = 0x3F00. Before: 0x1F00 was missing the CLR bit → blend
// special-effect not enabled in the WINOBJ region.
export const WINOUT_WINOBJ_ALL = 0x3F00;

/** Interrupt flags. */
export const INTR_FLAG_VBLANK = 1;

/** Title screen affine BG regs. */
export const REG_OFFSET_BG2X_L = 0x028;
export const REG_OFFSET_BG2X_H = 0x02A;
export const REG_OFFSET_BG2Y_L = 0x02C;
export const REG_OFFSET_BG2Y_H = 0x02E;

/** Title screen symbol-name strings (title_screen.c). */
export const gTitleScreenPokemonLogoGfx = 'gTitleScreenPokemonLogoGfx';
export const gTitleScreenPokemonLogoTilemap = 'gTitleScreenPokemonLogoTilemap';
export const gTitleScreenBgPalettes = 'gTitleScreenBgPalettes';
export const sTitleScreenRayquazaGfx = 'sTitleScreenRayquazaGfx';
export const sTitleScreenRayquazaTilemap = 'sTitleScreenRayquazaTilemap';
export const sTitleScreenCloudsGfx = 'sTitleScreenCloudsGfx';
export const gTitleScreenCloudsTilemap = 'gTitleScreenCloudsTilemap';
export const gTitleScreenEmeraldVersionPal = 'gTitleScreenEmeraldVersionPal';
export const sSpritePalette_PressStart: ReadonlyArray<{ data: string; tag: string }> = [
  { data: 'gTitleScreenPressStartPal', tag: 'TAG_PRESS_START_COPYRIGHT' },
];

/** gMain re-export (for the bodyC CB2_InitTitleScreen, which does `gMain.state = N`).
 *  1:1 type of the decomp `MainStruct` (cf. decomp-runtime.ts:309) — exposes state,
 *  callback2, vblankCallback, savedCallback, newKeys, heldKeys, callback1,
 *  newAndRepeatedKeys, keyRepeatCounter. */
export const gMain = new Proxy({} as {
  state: number;
  callback2: unknown;
  callback1: unknown;
  vblankCallback: unknown;
  savedCallback: unknown;
  newKeys: number;
  heldKeys: number;
  newAndRepeatedKeys: number;
  keyRepeatCounter: number;
  vblankCounter1: number;
  /** 1:1 `struct OamData gMain.oamBuffer[128]` (main.h:52) — written directly by digit_obj_util.c. */
  oamBuffer: Array<{
    y: number; affineMode: number; objMode: number; mosaic: boolean; bpp: number;
    shape: number; x: number; matrixNum: number; size: number; tileNum: number;
    priority: number; paletteNum: number; affineParam: number;
  }>;
}, {
  get(_, k) { return (rt().gMain as unknown as Record<string, unknown>)[k as string]; },
  set(_, k, v) { (rt().gMain as unknown as Record<string, unknown>)[k as string] = v; return true; },
});

/** `gPlttBufferUnfaded` accessor proxy — pointer to rt().gPlttBufferUnfaded.
 *  The bodyC does `gPlttBufferUnfaded[idx]` = read u16 at an index in the buffer.
 *  Our PaletteBuffer exposes `.get(idx)`; to stay compatible with the
 *  decomp array-access, we return a proxy. */
export const gPlttBufferUnfaded = new Proxy({}, {
  get(_, k) {
    if (k === 'length') return 512;
    const i = Number(k);
    if (!Number.isFinite(i)) return undefined;
    try { return rt().gPlttBufferUnfaded.get(i); } catch { return 0; }
  },
}) as unknown as ArrayLike<number>;

/** 1:1 decomp `INTRO3_RAW_PTR(palId)` macro src/intro.c:1870:
 *    #define INTRO3_RAW_PTR(palId) (((void *) &gIntro3Bg_Pal) + palId)
 *
 *  Returns a pointer into gIntro3Bg_Pal at offset `palId` bytes. Used
 *  for CpuCopy16(INTRO3_RAW_PTR(N), &gPlttBufferFaded[idx], 2) → copies 1
 *  u16 entry at different offsets in the palette buffer (dynamic palette swap).
 *
 *  Our version: returns a Uint16Array view into the cached gIntro3Bg_Pal at
 *  the offset `palId/2` entries (= palId bytes / 2 bytes per u16). */
export function INTRO3_RAW_PTR(palIdBytes: number): ArrayLike<number> {
  const data = assetCache.get('gIntro3Bg_Pal');
  if (!data || !(data instanceof Uint16Array)) {
    console.warn('[INTRO3_RAW_PTR] gIntro3Bg_Pal not in cache, return empty');
    return new Uint16Array(0);
  }
  const startEntry = (palIdBytes >> 1) & ~0;  // u16 entry index
  return data.subarray(startEntry);
}

/** Decomp constants commonly referenced without being resolved by the transpiler. */
export const MALE = 0;
export const FEMALE = 1;

/** 1:1 decomp `LoadCompressedSpriteSheet(sheet)` — loads an individual sprite sheet
 *  into objVram. `sheet` = struct {data, size, tag}.
 *  Our version: preload via assetCache, sync copy. */
export function LoadCompressedSpriteSheet(sheet: { data: string, size: number, tag: string | number, targetTileBase?: number }): void {
  // tag = unique ID, we register it as the tileTag for CreateSpriteFromTemplate.
  // targetTileBase (optional) = writes at a precise tile offset instead of the
  // allocation cursor. 1:1 decomp src/decompress.c LZDecompressVram(data, dst) with
  // a computed dst. Used by LoadBallGfx to overwrite the "open" frames
  // tiles 8-11 of poke.png with open.png (cf. pokeball.c:1327).
  const r = rt();
  if ((globalThis as Record<string, unknown>).__traceSheets) console.log('[LCSS]', String(sheet?.tag), typeof sheet?.data, sheet?.data ? (sheet.data as any).length ?? 'key' : 'NULL', 'target=', sheet?.targetTileBase);
  // ENGINE ADAPTATION: `sheet.data` can be either a string KEY (pre-registered gfx, the
  // classic decomp INCBIN path) or RAW TILES already decompressed (Uint8Array/Uint16Array —
  // e.g. assets loaded by loadTileBin, like PokéNav nav_icon/left_headers). In the latter case
  // we short-circuit getAsset (otherwise "ASSET MISSING" → tiles outside OBJ VRAM → garbage sprites).
  const charData: Uint8Array | Uint16Array | null = (typeof sheet.data === 'string')
    ? getAsset(sheet.data)
    : (sheet.data as unknown as Uint8Array | Uint16Array);
  if (!charData) {
    // ⚠️ MISSING ASSET: explicitly loud — without it, random flicker of the logo
    // (sIntroDropsLogo_Gfx not loaded in time → tile data garbage in OAM VRAM).
    console.error(`[LoadCompressedSpriteSheet] ASSET MISSING: '${sheet.data}' (tag=${sheet.tag}) — tile data NOT in OBJ VRAM. Will cause random sprite garbage.`);
    return;
  }
  const bytes = charData instanceof Uint16Array
    ? new Uint8Array(charData.buffer, charData.byteOffset, charData.byteLength)
    : charData;
  const tagStr = String(sheet.tag);
  // Targeted overwrite path: writes at the requested tile offsets without advancing the
  // global allocation cursor. No has() check (= overwrite intended).
  if (sheet.targetTileBase !== undefined) {
    const byteOffset = sheet.targetTileBase * 32;  // 32 bytes per 8x8 4bpp tile
    const copySize = Math.min(bytes.length, r.gba.objVram.length - byteOffset);
    if (copySize > 0) {
      r.gba.objVram.set(bytes.subarray(0, copySize), byteOffset);
      // 1:1 STRICT bitmap allocator sync: targetTileBase = targeted overwrite
      // (LoadBallGfx replaces the open.png frames). Marking ensures these tiles
      // are not re-assigned by AllocSpriteTiles.
      // Direct import from sprite.ts (formerly `__sprite.sSpriteTileAllocBitmap`) = primary 1:1 array.
      {
        const tileStart = byteOffset >> 5;
        const tileCount = copySize >> 5;
        for (let n = tileStart; n < tileStart + tileCount; n++) {
          _sSpriteTileAllocBitmap[n >> 3] |= (1 << (n & 7));
        }
      }
    }
    // INVALIDATE the tag ranges OVERLAPPING the targeted zone (root of the
    // VRAM glitches of 2026-06-11): the sheets preloaded at boot occupied
    // 320+, the healthbox targetTileBase OVERWRITES them here — if their ranges
    // stay registered, a late FreeSpriteTilesByTag UNMARKS the
    // box's tiles from the bitmap → the allocator hands them back out to the anims.
    {
      const tileStart0 = sheet.targetTileBase;
      const tileEnd0 = tileStart0 + (copySize >> 5);
      for (let i = 0; i < _sSpriteTileRangeTags.length; i++) {
        if (_sSpriteTileRangeTags[i] === 0xFFFF) continue;
        if (_sSpriteTileRangeTags[i] === (typeof sheet.tag === 'number' ? sheet.tag : -1)) continue;
        const rs = _sSpriteTileRanges[i * 2];
        const rc = _sSpriteTileRanges[i * 2 + 1];
        if (rs < tileEnd0 && rs + rc > tileStart0) {
          _sSpriteTileRangeTags[i] = 0xFFFF; // range obsolete: overwritten by the targeted overwrite
        }
      }
    }
    // 1:1 STRICT register the tag in the sSpriteTileRangeTags primary array.
    // copySize >> 5 = tile count. If sheet.size != copySize (= bytes clamped
    // by the OBJ VRAM end), we take copySize as the authoritative source.
    _AllocSpriteTileRange_1to1(sheet.tag, sheet.targetTileBase, copySize >> 5);
    return;
  }
  // 1:1 STRICT check existing via GetSpriteTileStartByTag primary array.
  if (_GetSpriteTileStartByTag_1to1(sheet.tag) !== 0xFFFF) return;
  // 1:1 STRICT decomp (see the comment below): the ALLOCATION **and** the COPY use
  // `sheet->size` (LoadSpriteSheet: AllocSpriteTiles(sheet->size / TILE_SIZE_4BPP) +
  // CpuCopy16(data, dst, sheet->size)), NOT the decompressed length. The "rival" sheets of the
  // credits (gSpriteSheet_CreditsRivalMay/RivalBrendan) declare size 0x2000 while reusing
  // a 0x3800 gfx (deliberate PARTIAL load of the decomp): taking bytes.length over-allocated
  // 448 tiles instead of 256 → TAG_MAY overflowed, leaving only 96 free tiles → TAG_BICYCLE
  // (128 tiles) could no longer allocate (AllocSpriteTiles overflow) → the bikes rendered tiles 0
  // (scenery) with the rider's palette = "silhouetted cyclists" (user bug in the credits forest).
  // Clamp to bytes.length for safety: data shorter than size must not overrun the read.
  const declaredSize = (typeof sheet.size === 'number' && sheet.size > 0) ? sheet.size : bytes.length;
  const needed = Math.min(declaredSize, bytes.length);
  const tileCount = needed >> 5;  // bytes / 32 = tiles 4bpp
  // 🩸 GUARD (2026-07-14): a sheet with EMPTY data (asset not ported, e.g. trainer-pic
  // Match Call tag 8) gave tileCount=0 → AllocSpriteTiles(0) = the decomp semantics
  // "free the WHOLE bitmap" (reserved for ResetSpriteData) → all the live reservations
  // (spinning 0-127, headers 128+) lost → the following reloads
  // were allocated on top = corrupted spinning/TURN OFF tiles on return Match Call→menu.
  // In the ROM this case does not exist (INCBIN is never empty) → refuse, loudly.
  if (tileCount <= 0) {
    console.error(`[LoadCompressedSpriteSheet] sheet tag='${tagStr}' has EMPTY data (asset not ported?) — load refused (AllocSpriteTiles(0) would empty the whole OBJ bitmap).`);
    return;
  }
  // 1:1 STRICT decomp src/sprite.c:1486-1500 LoadSpriteSheet:
  //   tileStart = AllocSpriteTiles(sheet->size / TILE_SIZE_4BPP);
  //   if (tileStart < 0) return 0;
  //   AllocSpriteTileRange(tag, tileStart, count);
  //   CpuCopy16(data, OBJ_VRAM0 + TILE_SIZE_4BPP * tileStart, size);
  //
  // AllocSpriteTiles (sprite.ts Phase 2) = bitmap-based scan in
  // [gReservedSpriteTileCount, 1024). Marks the bits in sSpriteTileAllocBitmap.
  const tileStart = _AllocSpriteTiles_1to1(tileCount);
  if (tileStart < 0) {
    console.warn(`[LoadCompressedSpriteSheet] OBJ VRAM saturated for tag '${tagStr}' (needed ${tileCount} tiles)`);
    return;
  }
  const byteOffset = tileStart * 32;
  const copySize = Math.min(needed, r.gba.objVram.length - byteOffset);
  if (copySize > 0) r.gba.objVram.set(bytes.subarray(0, copySize), byteOffset);
  // 1:1 STRICT decomp `AllocSpriteTileRange(tag, start, count)` (sprite.c:1574-1579):
  // marks the tag in the sSpriteTileRangeTags + sSpriteTileRanges arrays.
  //
  // ⚠️ Bug fix 2026-05-24: pass `sheet.tag` (= original value, number or
  // string) and NOT `tagStr = String(sheet.tag)`. The tag system distinguishes
  // number 100 ↔ string "100" via _tagToU16 (= number stored as-is, string
  // → synthetic u16 0xC007+). If we store string "100" and look up with number
  // 100, mismatch → IndexOfSpriteTileTag returns 0xFF → AddItemIconSprite
  // falls back to tileStart=0 → the item icon sprite renders tiles 0..15 (= start of
  // the bag sprite) instead of the real icon (= user bug "POTION/return = a piece
  // of the bag", 2026-05-24).
  _AllocSpriteTileRange_1to1(sheet.tag, tileStart, tileCount);
}

/** 1:1 decomp `FreeSpriteTilesByTag(tag)` (src/sprite.c:1509-1529) — frees the OBJ VRAM range
 *  of the tag: clear arrays + reclaim queue.
 *  Single source = sSpriteTileRangeTags primary array (1:1 STRICT). Reads the
 *  coords via GetSpriteTileStartByTag (= sprite.c:1542) instead of a Map. */
export function FreeSpriteTilesByTag(tag: string | number): void {
  // 1:1 STRICT decomp sprite.c:1509-1529: IndexOfSpriteTileTag → clear bits
  // of the bitmap + sSpriteTileRangeTags[index] = TAG_NONE. _FreeSpriteTileRangeByTag
  // in sprite.ts encapsulates all of it via the primary array.
  _FreeSpriteTileRangeByTag_1to1(tag);
}

/** 1:1 decomp src/sprite.c:1610-1616 — delegated to `src/engine/sprite.ts`.
 *
 *  ROOT BUG RESOLVED: before, this function did a raw `nextObjPalSlot++`
 *  (= monotonic counter), bypassing the decomp's first-free scan. The decomp
 *  simply calls `LoadSpritePalette` in a loop, which does the first-free scan.
 *
 *  Compat wrapper: the historical signature accepts `palettes: Array<{ data:
 *  string, tag }>` — sprite.ts accepts `Uint16Array | string`. We forward. */
export function LoadSpritePalettes(palettes: Array<{ data: string, tag: string | number }>): void {
  _LoadSpritePalettes_1to1(palettes);
}
/** Reset of the OBJ allocations between 2 scenes.
 *  1:1 STRICT: uses FreeSpriteTileRanges + FreeAllSpritePalettes (=
 *  primary arrays of sprite.ts). No monotonic cursor — A2 cleanup. */
export function resetObjAllocations(): void {
  const r = rt();
  r.freedSpriteTileRanges.length = 0;
}

// ═══════════════════════════════════════════════════════════════════════════════
// FOUNDATION: tag → slot/tile resolution (= 1:1 decomp src/sprite.c utilities)
// Reusable across scenes (naming screen, slot machine, contest, etc.).
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/sprite.c:IndexOfSpritePaletteTag — returns the OBJ
 *  palette slot (0-15) previously allocated for this tag via LoadSpritePalette/
 *  LoadSpritePalettes/LoadSpritePalettesFromTable. Returns 0xFF if not found.
 *
 *  The decomp uses sSpritePaletteTags[16] indexed by slot. Our runtime
 *  uses paletteTagToSlot Map<string, number>. The tag can be numeric
 *  (e.g. 0x1006) or a string (e.g. 'PALTAG_CURSOR') — we stringify for
 *  consistency with LoadSpritePalette.
 *
 *  USAGE:
 *    const palOffset = OBJ_PLTT_ID(IndexOfSpritePaletteTag(PALTAG_CURSOR)) + 1;
 *    MultiplyInvertedPaletteRGBComponents(palOffset, r, g, b);   */
export function IndexOfSpritePaletteTag(tag: string | number): number {
  return _IndexOfSpritePaletteTag_1to1(tag);
}

/** 1:1 STRICT decomp src/sprite.c:1542-1548 GetSpriteTileStartByTag — delegated
 *  to the REAL impl in sprite.ts, which scans the sSpriteTileRangeTags primary array.
 *  Returns 0xFFFF if not found. */
export function GetSpriteTileStartByTag(tag: string | number): number {
  return _GetSpriteTileStartByTag_1to1(tag);
}

/** 1:1 decomp src/util.c:MultiplyInvertedPaletteRGBComponents (palette.c:1764).
 *  For each color of the faded buffer at `paletteIdx` (= flat 0-511), multiplies
 *  the R/G/B components by (16-r)/16, (16-g)/16, (16-b)/16 (= "inverted"
 *  multiply). Effect: darkens/tints the target color towards black with a
 *  parametric factor. Used by the button flash + cursor flash:
 *  multiplier 0,0,0 → original color; multiplier 16,16,16 → black.
 *
 *  The decomp operates on 1 entry. Our version: single index = same
 *  signature. Writes to gPlttBufferFaded only (= faded is what
 *  is displayed, Unfaded stays the reference for Restore). */
export function MultiplyInvertedPaletteRGBComponents(
  paletteIdx: number, rMul: number, gMul: number, bMul: number,
): void {
  const r = rt();
  const c = r.gPlttBufferUnfaded.get(paletteIdx);
  const cR = c & 0x1F;
  const cG = (c >> 5) & 0x1F;
  const cB = (c >> 10) & 0x1F;
  // 1:1 decomp src/util.c MultiplyInvertedPaletteRGBComponents:
  //   newR = origR + (((0x1F - origR) * r) >> 4);
  // The mul ADDS toward WHITE (= 31), not SUBTRACTS toward BLACK. mul=0 → no change,
  // mul=16 → reaches 31 (= full white). "Inverted" in the name = we
  // multiply the DISTANCE to white, not the current value.
  // Bug session 96: we did `cR - ((cR * mul) >> 4)` (= SUB toward black)
  // → user feedback "cursor flashes white, not black" reversed.
  const nR = Math.min(31, cR + (((0x1F - cR) * rMul) >> 4));
  const nG = Math.min(31, cG + (((0x1F - cG) * gMul) >> 4));
  const nB = Math.min(31, cB + (((0x1F - cB) * bMul) >> 4));
  const packed = (nR & 0x1F) | ((nG & 0x1F) << 5) | ((nB & 0x1F) << 10);
  r.gPlttBufferFaded.set(paletteIdx, packed);
}

/** 1:1 decomp src/task.c:FindTaskIdByFunc — returns the taskId of the first
 *  Task whose func == funcRef. TASK_NONE (0xFF) if none. */
export function FindTaskIdByFunc(funcRef: ((task: any) => void) | ((task: any, rt: any) => void)): number {
  const r = rt();
  for (const task of r.gTasks) {
    if (task.isActive && task.func === funcRef) return task.taskId;
  }
  // Tolerant fallback: sometimes auto-callbacks wrap the original task fn in
  // a closure; we tag via task.funcName at create time for those callers.
  for (const task of r.gTasks) {
    if (task.isActive && (task as { funcRef?: unknown }).funcRef === funcRef) return task.taskId;
  }
  return TASK_NONE;
}

/** 1:1 decomp `src/task.c:FuncIsActiveTask` — TRUE if an active task has
 *  `func === funcRef`. (Decomp: `FindTaskIdByFunc(func) != TASK_NONE`.) */
export function FuncIsActiveTask(funcRef: ((task: any) => void) | ((task: any, rt: any) => void)): boolean {
  return FindTaskIdByFunc(funcRef) !== TASK_NONE;
}

/** 1:1 decomp access to `gTasks[taskId].data` — returns the `data` array (Int16Array
 *  seen as `number[]`) of a task by id, or `null` if absent. For the ports that do
 *  `s16 *data = gTasks[taskId].data` after `FindTaskIdByFunc` (= field_tasks.c). */
export function GetTaskData(taskId: number): number[] | null {
  const task = rt().gTasks[taskId];
  return task ? task.data : null;
}

/** 1:1 decomp access to `&gTasks[taskId]` — returns the full task object (taskId/func/data)
 *  or `null` if absent. For the ports that immediately call their task func after
 *  `CreateTask` (= pattern `Func(CreateTask(Func, prio))`, e.g. StartStrengthAnim). */
export function GetTask(taskId: number): import('./decomp-runtime').DecompTask | null {
  return rt().gTasks[taskId] ?? null;
}

/** 1:1 decomp src/sprite.c:SetSubspriteTables — installs a subsprite layout
 *  on a sprite. The decomp's subsprite system renders a SINGLE sprite as N
 *  OAM entries with offsets. Our compositor doesn't natively handle multi-OAM
 *  per sprite, so we approximate: the primary sprite renders the FIRST
 *  subsprite at its (x, y), and additional OAM slots are allocated for the
 *  remaining subsprites with relative offsets. Stored on sprite.subsprites for
 *  later sync.
 *
 *  Most naming screen subsprites (PageSwapFrame 40x32, Button 40x24, PCIcon
 *  16x24) span a region larger than the OAM shape. The cleanest 1:1 approach
 *  is to allocate child OAM entries that share the parent's tileBase + each
 *  subsprite's tileOffset. */
export interface NamingSubsprite {
  x: number;
  y: number;
  shape: 0 | 1 | 2;
  size: 0 | 1 | 2 | 3;
  tileOffset: number;
  priority: number;
}

const _spriteSubsprites = new Map<number, { childOamIndices: number[]; subsprites: NamingSubsprite[] }>();

// 1:1 decomp `sOamDimensions[3][4].width` (sprite.c:245-268) — px width per
// (shape, size), for the hFlip mirror of the subsprites (AddSubspritesToOamBuffer).
const _SUB_W: ReadonlyArray<ReadonlyArray<number>> = [
  [8, 16, 32, 64],   // square
  [16, 32, 32, 64],  // horizontal rectangle
  [8, 8, 16, 32],    // vertical rectangle
];

export function SetSubspriteTables(spriteId: number, subspriteTable: ReadonlyArray<NamingSubsprite>): void {
  const r = rt();
  const sprite = r.gSprites[spriteId];
  if (!sprite) return;
  // Free any previous child OAM entries for this sprite.
  const prev = _spriteSubsprites.get(spriteId);
  if (prev) {
    for (const idx of prev.childOamIndices) {
      const oam = r.gba.oam[idx];
      if (oam) oam.visible = false;
    }
  }
  const childOamIndices: number[] = [];
  // Allocate OAM slots for each subsprite (skip slots used by sprites in use).
  const taken = new Set<number>();
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = r.gSprites[i];
    if (s !== undefined && s.inUse) taken.add(s.oamIndex);
  }
  for (const subs of _spriteSubsprites.values()) {
    for (const idx of subs.childOamIndices) taken.add(idx);
  }
  for (let i = 0; i < subspriteTable.length; i++) {
    let oamIdx = -1;
    for (let k = 0; k < 128; k++) {
      if (!taken.has(k)) { oamIdx = k; break; }
    }
    if (oamIdx === -1) break;
    taken.add(oamIdx);
    const sub = subspriteTable[i];
    const oam = r.gba.oam[oamIdx];
    if (!oam) continue;
    oam.visible = !sprite.invisible;
    oam.tileId = (sprite.tileBase ?? 0) + sub.tileOffset;
    oam.paletteBank = r.gba.oam[sprite.oamIndex].paletteBank;
    oam.x = sprite.x + sub.x;
    oam.y = sprite.y + sub.y;
    oam.shape = sub.shape;
    oam.size = sub.size;
    oam.priority = sub.priority;
    oam.paletteMode = r.gba.oam[sprite.oamIndex].paletteMode;
    // 1:1 decomp `AddSubspritesToOamBuffer` (sprite.c:1746 `destOam[i] = *oam`): the child
    // INHERITS the affineMode + the matrixNum (affineParamIndex) of the PARENT, then only
    // x/y/tileNum/priority/shape/size are overridden → an AFFINE sprite with a SubspriteTable renders its pieces
    // with the transform (before: forced non-affine `=0`). Additive: all the current sprites with subsprites
    // (naming/healthbars/truck) have a NON-affine parent → child inherits 0 = unchanged.
    oam.affineMode = r.gba.oam[sprite.oamIndex].affineMode;
    oam.affineParamIndex = r.gba.oam[sprite.oamIndex].affineParamIndex;
    oam.flipH = false;
    oam.flipV = false;
    childOamIndices.push(oamIdx);
  }
  _spriteSubsprites.set(spriteId, { childOamIndices, subsprites: [...subspriteTable] });
  // 1:1 decomp `SetSubspriteTables` (sprite.c:1659):
  //   sprite->subspriteTables = subspriteTables;
  //   sprite->subspriteTableNum = 0;
  //   sprite->subspriteMode = SUBSPRITES_ON;
  // Sets the flag so that syncSpritesToOam skips the primary OAM (= 1:1
  // BuildOamBuffer 1671 check). Without it, syncSpritesToOam re-shows the
  // primary OAM every frame → "blue tip" sticking out (= user G14 truck bug).
  sprite.subspriteMode = 'on';
  // Hide immediately (= before the next syncSpritesToOam) for visual.
  r.gba.oam[sprite.oamIndex].visible = false;
}

/** Sync subsprite OAM coords each frame after primary sprite movement. Called
 *  from naming-screen-impl tick (= 1:1 decomp BuildOamBuffer subsprite path). */
export function syncSubspriteOam(): void {
  const r = rt();
  for (const [spriteId, info] of _spriteSubsprites) {
    const sprite = r.gSprites[spriteId];
    if (!sprite || !sprite.inUse) continue;
    const primaryOam = r.gba.oam[sprite.oamIndex];
    // 1:1 decomp `AddSubspritesToOamBuffer` (sprite.c:1712-1735): hFlip read from the
    // parent sprite (= oam.matrixNum bit 3) → each piece is MIRRORED (flipH) and
    // repositioned x = base - (sub.x + width) (the whole assembly is made symmetric).
    // Additive: all the existing sprites with subsprites have hFlip=false (unchanged).
    const _parentHFlip = !!(sprite as { hFlip?: boolean }).hFlip;
    // 1:1 decomp `AddSubspritesToOamBuffer` (sprite.c): the child OAM starts from
    // `sprite->oam.x/y`, which `UpdateOamCoords` (sprite.c:347) has ALREADY offset by
    // `gSpriteCoordOffsetX/Y` when `coordOffsetEnabled`. Our single-OAM path does it
    // (syncSpritesToOam) but this subsprite path forgot it → a world-positioned object event
    // with subsprites (truck 48×48, coordOffsetEnabled=true) was shifted by the camera
    // offset AND stayed STUCK to the screen on scroll ("the truck follows / is offset").
    // The battle healthbars (coordOffsetEnabled=false) → offset 0, unchanged.
    const offX = sprite.coordOffsetEnabled ? r.gSpriteCoordOffsetX : 0;
    const offY = sprite.coordOffsetEnabled ? r.gSpriteCoordOffsetY : 0;
    for (let i = 0; i < info.subsprites.length; i++) {
      const oam = r.gba.oam[info.childOamIndices[i]];
      const sub = info.subsprites[i];
      if (!oam) continue;
      oam.visible = !sprite.invisible;
      if (_parentHFlip) {
        const w = _SUB_W[sub.shape & 3]?.[sub.size & 3] ?? 8;
        oam.x = sprite.x + sprite.x2 - (sub.x + w) + offX;
        oam.flipH = true;
      } else {
        oam.x = sprite.x + sprite.x2 + sub.x + offX;
        oam.flipH = false;
      }
      oam.y = sprite.y + sprite.y2 + sub.y + offY;
      oam.tileId = (sprite.tileBase ?? 0) + sub.tileOffset;
      oam.paletteBank = primaryOam.paletteBank;
      oam.priority = sub.priority;
      // 1:1 decomp `AddSubspritesToOamBuffer` (sprite.c): each child OAM inherits
      // the subpriority of the SPRITE (z-order between sprites of the same priority). Without it,
      // the child OAM kept the STALE subpriority of its previous OAM slot → non-deterministic z-order
      // (enemy HP bar covered by its box = identical sp 255; player bar visible
      // by luck with a stale sp < box). See SUBSPRITES_IGNORE_PRIORITY.
      oam.subpriority = sprite.subpriority;
      oam.paletteMode = primaryOam.paletteMode;
      // 1:1 decomp `destOam[i] = *oam`: the child inherits the objMode of the parent
      // (= ST_OAM_OBJ_BLEND during the party-summary fade).
      oam.objMode = primaryOam.objMode;
      // 1:1 decomp `destOam[i] = *oam` (sprite.c:1746): the child ALSO inherits the affineMode
      // + the matrixNum (affineParamIndex) of the parent, rebuilt EVERY frame (BuildOamBuffer).
      // Additive: the current parents with subsprites are non-affine (affineMode 0) → unchanged.
      oam.affineMode = primaryOam.affineMode;
      oam.affineParamIndex = primaryOam.affineParamIndex;
      // Re-hide primary OAM (defense against syncSpritesToOam reactivating).
      primaryOam.visible = false;
    }
  }
}

/** Cleanup all subsprite tables (= scene exit). */
export function clearAllSubspriteTables(): void {
  const r = rt();
  for (const info of _spriteSubsprites.values()) {
    for (const idx of info.childOamIndices) {
      const oam = r.gba.oam[idx];
      if (oam) oam.visible = false;
    }
  }
  _spriteSubsprites.clear();
}

// 1:1 decomp `ResetSpriteData` (sprite.c:294) resets the WHOLE sprite/OAM system, including
// the sprites with subsprites. Our `_spriteSubsprites` is a separate registry
// (outside gSprites) → ResetSpriteData did NOT empty it. Consequence at the battle RESHOW
// (reshow_battle_screen.c case 3 = ResetSpriteData): a STALE entry (the old HP bar)
// survives; its spriteId is reused by a new sprite (the healthbox
// main box) → `syncSubspriteOam` HIDES the box's primary OAM (l.1992) + renders bogus
// child pieces (the box's palette/tileBase) → the healthbox "background" broken/dotted after a
// switch or return from a menu. Fix: hook clearAllSubspriteTables onto ResetSpriteData
// (read by decomp-runtime.ts:ResetSpriteData via __spriteResetCallbacks).
{
  const _g = globalThis as Record<string, unknown>;
  const _cbs = (_g.__spriteResetCallbacks as Array<() => void> | undefined) ?? [];
  if (!_cbs.includes(clearAllSubspriteTables)) _cbs.push(clearAllSubspriteTables);
  _g.__spriteResetCallbacks = _cbs;
}

/** Cleanup of ONE single sprite with subsprites (= 1:1 destroy of the healthbar bar between
 *  battles). Hides the child OAM, frees their slots, puts the primary back in
 *  normal mode. Without it, the bar pieces leak (orphan visible OAM) at each
 *  battle. */
export function clearSubspriteTable(spriteId: number): void {
  const r = rt();
  const info = _spriteSubsprites.get(spriteId);
  if (!info) return;
  for (const idx of info.childOamIndices) {
    const oam = r.gba.oam[idx];
    if (oam) oam.visible = false;
  }
  _spriteSubsprites.delete(spriteId);
  const sprite = r.gSprites[spriteId];
  if (sprite) sprite.subspriteMode = 'off';
}

/** Returns the set of OAM slot indices currently allocated to subsprite
 *  children (= reserved for the multi-OAM expansion of sprites with subsprite
 *  tables). `CreateSpriteAtOam` must skip these slots when picking a free OAM
 *  index — otherwise the new sprite's OAM stomps on a child OAM, and `syncSubspriteOam`
 *  re-writes button/frame tile data over what's supposed to be the new sprite's
 *  position/tile data each frame.
 *
 *  Foundation: called from `decomp-runtime.ts:CreateSpriteAtOam`'s `taken` set
 *  build. Without it, every scene that mixes `SetSubspriteTables` + plain
 *  `CreateSpriteAtOam` after creates fragmentation bugs (= naming screen
 *  Session 94 root cause). */
export function getSubspriteChildOamIndices(): Set<number> {
  const out = new Set<number>();
  for (const info of _spriteSubsprites.values()) {
    for (const idx of info.childOamIndices) out.add(idx);
  }
  return out;
}
// Expose globally for runtime to consume without a circular import dependency.
(globalThis as Record<string, unknown>)._getSubspriteChildOamIndices = getSubspriteChildOamIndices;

// ═══════════════════════════════════════════════════════════════════════════════
// SYMBOL NAMES (self-reference strings) — so that the transpiled code can write
// `LZ77UnCompVram(sIntro1Bg_Gfx, ...)` without a ReferenceError. The symbol = its own
// string key into assetCache. 1:1 semantics: in the decomp `sIntro1Bg_Gfx` is
// a pointer to the ROM data; on our side it is just a key into the cache.
// ═══════════════════════════════════════════════════════════════════════════════

// Scene 1 BG layers
export const sIntro1Bg_Gfx = 'sIntro1Bg_Gfx';
export const sIntro1Bg_Pal = 'sIntro1Bg_Pal';
export const sIntro1Bg0_Tilemap = 'sIntro1Bg0_Tilemap';
export const sIntro1Bg1_Tilemap = 'sIntro1Bg1_Tilemap';
export const sIntro1Bg2_Tilemap = 'sIntro1Bg2_Tilemap';
export const sIntro1Bg3_Tilemap = 'sIntro1Bg3_Tilemap';
// Scene 1 sprite sheets + palettes
export const sIntroDropsLogo_Gfx = 'sIntroDropsLogo_Gfx';
export const sIntroDrops_Pal = 'sIntroDrops_Pal';
export const sIntroLogo_Pal = 'sIntroLogo_Pal';
export const sIntroFlygonSilhouette_Pal = 'sIntroFlygonSilhouette_Pal';
// Scene 1 g-prefixed externs (graphics.c decomp)
export const gIntroSparkle_Gfx = 'gIntroSparkle_Gfx';
export const gIntroFlygonSilhouette_Gfx = 'gIntroFlygonSilhouette_Gfx';
export const gIntroGameFreakTextFade_Pal = 'gIntroGameFreakTextFade_Pal';

// Scene 2 BG layers (1:1 decomp src/intro_credits_graphics.c data symbols)
export const sGrass_Gfx = 'sGrass_Gfx';
export const sGrass_Tilemap = 'sGrass_Tilemap';
export const sGrass_Pal = 'sGrass_Pal';
export const sTrees_Gfx = 'sTrees_Gfx';
export const sTrees_Tilemap = 'sTrees_Tilemap';
export const sTrees_Pal = 'sTrees_Pal';
export const sTreesSmall_Gfx = 'sTreesSmall_Gfx';
export const sTreesSmall_Pal = 'sTreesSmall_Pal';
export const sCloudsBg_Gfx = 'sCloudsBg_Gfx';
export const sCloudsBg_Tilemap = 'sCloudsBg_Tilemap';
export const sCloudsBg_Pal = 'sCloudsBg_Pal';
export const sClouds_Pal = 'sClouds_Pal';
export const sHouses_Gfx = 'sHouses_Gfx';
export const sHouses_Tilemap = 'sHouses_Tilemap';
export const sHouses_Pal = 'sHouses_Pal';

// Scene 2 sprites (to preload for Phase 0c+)
export const gIntroBrendan_Gfx = 'gIntroBrendan_Gfx';
export const gIntroMay_Gfx = 'gIntroMay_Gfx';
export const gIntroBicycle_Gfx = 'gIntroBicycle_Gfx';
export const gIntroFlygon_Gfx = 'gIntroFlygon_Gfx';
export const gIntroVolbeat_Gfx = 'gIntroVolbeat_Gfx';
export const gIntroTorchic_Gfx = 'gIntroTorchic_Gfx';
export const gIntroManectric_Gfx = 'gIntroManectric_Gfx';
export const gIntroVolbeat_Pal = 'gIntroVolbeat_Pal';
export const gIntroTorchic_Pal = 'gIntroTorchic_Pal';
export const gIntroManectric_Pal = 'gIntroManectric_Pal';

// Scene 3 (Phase 0d+)
export const sIntroPokeball_Pal = 'sIntroPokeball_Pal';
export const sIntroPokeball_Tilemap = 'sIntroPokeball_Tilemap';
export const sIntroPokeball_Gfx = 'sIntroPokeball_Gfx';
export const sIntroStreaks_Pal = 'sIntroStreaks_Pal';
export const sIntroStreaks_Gfx = 'sIntroStreaks_Gfx';
export const sIntroStreaks_Tilemap = 'sIntroStreaks_Tilemap';
export const sIntroRayquzaOrb_Pal = 'sIntroRayquzaOrb_Pal';
export const sIntroMisc_Pal = 'sIntroMisc_Pal';
export const sIntroMisc_Gfx = 'sIntroMisc_Gfx';
export const sIntroLati_Gfx = 'sIntroLati_Gfx';
export const gIntroLightning_Gfx = 'gIntroLightning_Gfx';
export const gIntroLightning_Pal = 'gIntroLightning_Pal';
export const gIntroBubbles_Gfx = 'gIntroBubbles_Gfx';
export const gIntroBubbles_Pal = 'gIntroBubbles_Pal';

// ═══════════════════════════════════════════════════════════════════════════════
// GLOBAL TABLES (decomp data extern used cross-module)
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `const u16 gTitleScreenAlphaBlend[64]` (src/title_screen.c:74).
 *  Used by Task_BlendLogoIn/Out + title_screen for a smooth BLDALPHA fade.
 *  - 0-15: eva=16 fixed, evb=0→15  (logo lighten gradient)
 *  - 16-31: eva=15→0, evb=16 fixed  (logo darken gradient)
 *  - 32-63: eva=0, evb=16 fixed     (held final state)
 *  BLDALPHA_BLEND(eva, evb) = (eva | (evb << 8)). */
/** 1:1 decomp `BLDALPHA_BLEND(eva, evb)` macro — packs eva (5-bit) + evb (5-bit) into a u16
 *  for the BLDALPHA register. Used by the fade animations + battle alpha effects. */
export function BLDALPHA_BLEND(eva: number, evb: number): number { return (eva & 0x1F) | ((evb & 0x1F) << 8); }
const _bldAlpha = BLDALPHA_BLEND;
export const gTitleScreenAlphaBlend: ReadonlyArray<number> = (() => {
  const arr: number[] = new Array(64);
  for (let i = 0; i <= 15; i++) arr[i] = _bldAlpha(16, i);
  for (let i = 16; i <= 31; i++) arr[i] = _bldAlpha(31 - i, 16);
  for (let i = 32; i < 64; i++) arr[i] = _bldAlpha(0, 16);
  return arr;
})();

// ─── Bridge for pokeball-effects.ts (avoid circular import) ─────────────────
// pokeball-effects.ts uses BlendPalette + getAsset + G_SINE_TABLE without
// importing decomp-globals (which would create a circular dep, since
// decomp-globals imports things from many places that may transitively import
// pokeball-effects). We expose them via globalThis here.
(globalThis as Record<string, unknown>).BlendPalette = (palOffset: number, numEntries: number, coeff: number, blendColor: number) => BlendPalette(palOffset, numEntries, coeff, blendColor);
(globalThis as Record<string, unknown>).__getAssetForParticles = getAsset;
(globalThis as Record<string, unknown>).G_SINE_TABLE = G_SINE_TABLE;

/** 1:1 decomp `BlendPalette(palOffset, numEntries, coeff, blendColor)` — blends
 *  gPlttBufferUnfaded into gPlttBufferFaded. coeff = 0-16 (16 = 100% blendColor).
 *
 *  NB foundational dual-buffer model (= 1:1 decomp src/util.c:264 BlendPalette):
 *  - READS from gPlttBufferUnfaded (= the "master" snapshot of palettes since
 *    last LoadPalette write).
 *  - WRITES to gPlttBufferFaded (= the buffer flushed to PLTT register at
 *    every VBlank via TransferPlttBuffer).
 *  Means: BlendPalette is a "transient overlay" on top of unfaded. The next
 *  LoadPalette/CpuCopy16 to unfaded will reset master, but the faded buffer
 *  retains the blend until either a new BlendPalette/UpdatePaletteFade tick
 *  hits the same range, or LoadPalette writes both buffers identically.
 *
 *  Critical invariant for ball-release flicker (= LaunchBallFadeMonTask):
 *  the OBJ palette is BlendPalette'd to full pink (coeff=16). The active fade
 *  is on BG (selectedPalettes=PALETTES_BG). UpdatePaletteFade only processes
 *  banks set in selectedPalettes → OBJ banks NOT touched → pink stays in
 *  faded buffer until Task_FadeMon_ToNormal_Step ramps coeff back to 0.
 *  Verified: `_applyPaletteFadeStepHalf` correctly skips OBJ banks when
 *  PALETTES_BG fade is active. */
export function BlendPalette(palOffset: number, numEntries: number, coeff: number, blendColor: number): void {
  const r = rt();
  const bcR = blendColor & 0x1F;
  const bcG = (blendColor >> 5) & 0x1F;
  const bcB = (blendColor >> 10) & 0x1F;
  for (let i = 0; i < numEntries; i++) {
    const idx = palOffset + i;
    const unfaded = r.gPlttBufferUnfaded.get(idx);
    const r1 = unfaded & 0x1F;
    const g1 = (unfaded >> 5) & 0x1F;
    const b1 = (unfaded >> 10) & 0x1F;
    const newR = r1 + (((bcR - r1) * coeff) >> 4);
    const newG = g1 + (((bcG - g1) * coeff) >> 4);
    const newB = b1 + (((bcB - b1) * coeff) >> 4);
    r.gPlttBufferFaded.set(idx, ((newB & 0x1F) << 10) | ((newG & 0x1F) << 5) | (newR & 0x1F));
  }
}

/** 1:1 decomp `BlendPalettes(selectedPalettes, coeff, color)` — palette.c:832.
 *  Iterates over a 32-bit mask (BG bits 0-15, OBJ bits 16-31) and applies
 *  BlendPalette on each selected 16-color bank. Foundational: used by
 *  battle scenes (= status condition tints), Cave fade-in, Trade scene.
 *  Mask layout: bit N → palette bank N at offset N*16 in flat palette. */
export function BlendPalettes(selectedPalettes: number, coeff: number, color: number): void {
  let paletteOffset = 0;
  let mask = selectedPalettes >>> 0;
  while (mask !== 0) {
    if (mask & 1) BlendPalette(paletteOffset, 16, coeff, color);
    mask >>>= 1;
    paletteOffset += 16;
  }
}

/** 1:1 decomp `BlendPalettesUnfaded(selectedPalettes, coeff, color)` —
 *  palette.c:844. Reset faded ← unfaded for ALL palettes (= DmaCopy32(unfaded,
 *  faded, PLTT_SIZE)), then BlendPalettes the selected ones. Foundational:
 *  used when a scene must "rebase" the faded buffer to baseline before
 *  applying a new tint (= e.g. transition from one battle status to another).
 *  Note: the full faded←unfaded copy is intentional — it discards any
 *  in-flight UpdatePaletteFade or BlendPalette work, which is the decomp
 *  semantic. */
export function BlendPalettesUnfaded(selectedPalettes: number, coeff: number, color: number): void {
  const r = rt();
  // 1:1 decomp DmaCopy32(unfaded, faded, PLTT_SIZE) where PLTT_SIZE = 0x400 bytes
  // = 512 entries × 2 bytes. Our PaletteBuffer is 512 entries already.
  for (let i = 0; i < 512; i++) {
    r.gPlttBufferFaded.set(i, r.gPlttBufferUnfaded.get(i));
  }
  BlendPalettes(selectedPalettes, coeff, color);
}

/** 1:1 decomp `RunTasks()` — runs all the active tasks. */
export function RunTasks(): void {
  rt().runTasks();
}
// 1:1 decomp `AnimateSprites()` (sprite.c:308) + `BuildOamBuffer()` (sprite.c:325):
// DEFINED in game/sprite.ts (home file, 1:1 mirror of sprite.c), transitional re-export for
// the historical importers (main_menu, mail, OW welcome). Relocated E2.3e.
export { AnimateSprites, BuildOamBuffer } from '../../src/sprite';

// ─── Title screen / audio stubs ──────────────────────────────────────────────
/** 1:1 decomp title_screen.c:859 — color cycling on BG palette 14 entry 15
 *  (= Rayquaza eye marking). Recomputes the color every 4 frames from
 *  Cos(frameNum, Q_8_8(0.5)) as RGB(r, g, 12). */
export function UpdateLegendaryMarkingColor(frameNum: number): void {
  if ((frameNum & 0xFF) % 4 !== 0) return;
  // Cos(idx, amp) = (G_SINE_TABLE[(idx+64) & 0xFF] * amp) >> 8. Q_8_8(0.5) = 128.
  const cosIdx = ((frameNum & 0xFF) + 64) & 0xFF;
  const cosVal = (G_SINE_TABLE[cosIdx] * 128) >> 8;
  // intensity = cosVal + 128 (= cos*0.5 + 0.5, in Q.8 fixed)
  const intensity = cosVal + 128;
  // r = 31 - (intensity * 31) >> 8, g = 31 - (intensity * 22) >> 8
  const r = 31 - ((intensity * 31) >> 8);
  const g = 31 - ((intensity * 22) >> 8);
  const b = 12;
  // RGB15 = (b << 10) | (g << 5) | r
  const color = ((b & 0x1F) << 10) | ((g & 0x1F) << 5) | (r & 0x1F);
  // 1:1 decomp: BG_PLTT_ID(14) + 15 = slot 239. Must write to unfaded AND
  // faded because UpdatePaletteFade copies unfaded → faded every frame.
  // ⚠️ Our rayquaza.png was extracted with the gold palette (= "Legendary
  // Marking") at idx 0 instead of idx 15. So the marking pixels render
  // transparent (our BG renderer skips idx 0 = GBATEK 4bpp behavior). TODO:
  // re-extract rayquaza from the original ROM or re-map the tile data + palette
  // to get gold at idx 15 (= 1:1 decomp). Meanwhile this write has no
  // visible effect but stays 1:1 source.
  const slot = 14 * 16 + 15;
  const runtime = rt();
  runtime.gPlttBufferUnfaded.set(slot, color);
  runtime.gPlttBufferFaded.set(slot, color);
}
/** 1:1 decomp src/sound.c:290 — `m4aMPlayFadeOut(&gMPlayInfo_BGM, speed)`.
 *  Home file 1:1 src/sound.ts (m4aMPlayFadeOut native) via globalThis (anti-cycle). */
export function FadeOutBGM(speed: number): void {
  (globalThis as { __soundFadeOutBGM?: (s: number) => void }).__soundFadeOutBGM?.(speed);
}

/** 1:1 decomp src/sound.c:285 — `m4aMPlayFadeIn(&gMPlayInfo_BGM, speed)`.
 *  Home file 1:1 src/sound.ts via globalThis (anti-cycle). */
export function FadeInBGM(speed: number): void {
  (globalThis as { __soundFadeInBGM?: (s: number) => void }).__soundFadeInBGM?.(speed);
}
/** 1:1 STRICT decomp `CanResetRTC()` (event_data.c:156-162):
 *    if (FlagGet(FLAG_SYS_RESET_RTC_ENABLE) && VarGet(VAR_RESET_RTC_ENABLE) == 0x920)
 *        return TRUE;
 *    else
 *        return FALSE;
 *  Used by the title screen (= A+B+SELECT combo to reset the RTC offset). */
export function CanResetRTC(): boolean {
  // Delegates to the 1:1 mirror `event_data.ts` (single source: flags/vars number[]).
  // (Before: read globalThis.gSaveBlock1Ptr.flags['FLAG_…'] = OLD
  //  name-keyed format, broken since the number[] migration → fixed by the delegation.)
  return _MirrorCanResetRTC();
}
export let gBattle_BG1_X = 0;
export let gBattle_BG1_Y = 0;
// 1:1 decomp `gMPlayInfo_BGM` (= struct MusicPlayerInfo). The decomp reads
// `gMPlayInfo_BGM.status & 0xFFFF == 0` to detect the end of a song
// (= e.g. Task_TitleScreenPhase3 demo loop when MUS_TITLE ends).
// Delegates to the REAL BGM player of the native engine (🩸 paid: a struct frozen at 0
// made MUS_TITLE "finish" instantly → immediate return from the intro to the title).
export const gMPlayInfo_BGM = {
  get status(): number {
    return _gMPlayInfo_BGM_native.status >>> 0;
  },
};

// Syncs the mutable exports onto globalThis so that the auto-generated modules
// can access them without an ESM import (avoids "Assignment to constant variable").
const _mutableGlobals: Record<string, { get: () => unknown; set: (v: unknown) => void }> = {
  sIntroCharacterGender: { get: () => sIntroCharacterGender, set: (v) => { sIntroCharacterGender = v as number; } },
  sFlygonYOffset: { get: () => sFlygonYOffset, set: (v) => { sFlygonYOffset = v as number; } },
  gReservedSpritePaletteCount: { get: () => gReservedSpritePaletteCount, set: (v) => { gReservedSpritePaletteCount = v as number; } },
  gBattle_BG1_X: { get: () => gBattle_BG1_X, set: (v) => { gBattle_BG1_X = v as number; } },
  gBattle_BG1_Y: { get: () => gBattle_BG1_Y, set: (v) => { gBattle_BG1_Y = v as number; } },
  gIntroCredits_MovingSceneryVBase: { get: () => gIntroCredits_MovingSceneryVBase, set: (v) => { gIntroCredits_MovingSceneryVBase = v as number; } },
  gIntroCredits_MovingSceneryVOffset: { get: () => gIntroCredits_MovingSceneryVOffset, set: (v) => { gIntroCredits_MovingSceneryVOffset = v as number; } },
  gIntroCredits_MovingSceneryState: { get: () => gIntroCredits_MovingSceneryState, set: (v) => { gIntroCredits_MovingSceneryState = v as number; } },
};
for (const [k, d] of Object.entries(_mutableGlobals)) {
  if (!(k in globalThis)) {
    Object.defineProperty(globalThis, k, { get: d.get, set: d.set, enumerable: true, configurable: true });
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// UI SYSTEM EXPORTS (window.c + text.c + menu.c adapters)
// ═══════════════════════════════════════════════════════════════════════════════
// (main-menu-data scaffold removed: its 5 consumed symbols live in src/main_menu.ts,
//  re-exposed by `export * from '../../src/main_menu'` further down.)
export * from '../../src/window';
// text_window.c (1:1 mirror) — LoadMessageBoxGfx / GetWindowFrameTilesPal /
// GetTextWindowPalette / GetOverworldTextboxPalettePtr / DrawTextBorder* / etc.
// Relocated out of gba-window-system → re-exposed here for the global-scope.
export * from '../../src/text_window';
// gba-text-system DISSOLVED (MIRROR text.c): its real content (font loader +
// RunTextPrinters + text colors) lives in src/text.ts; its menu/string_util re-exports
// point to the real home files. Global bundle rebuilt here:
export * from '../../src/text'; // 0 collision verified (collision-check.cjs)
export {
  AddTextPrinterParameterized2, AddTextPrinterParameterized3, AddTextPrinterParameterized4,
  AddTextPrinterForMessage, AddTextPrinterForMessage_2, AddTextPrinterWithCustomSpeedForMessage,
  AddTextPrinterWithCallbackForMessage, GetPlayerTextSpeed, GetPlayerTextSpeedDelay,
  RunTextPrintersAndIsPrinter0Active,
} from '../../src/menu';
export {
  gStringVar1, gStringVar2, gStringVar3, gStringVar4, StringExpandPlaceholders,
} from '../../include/string_util';
// gba-menu-system DISSOLVED (MIRROR, grab-bag): symbols routed to their real
// home files; global bundle rebuilt here as NAMED re-exports (collision-free).
// CanResetRTC = already a LOCAL export above (do NOT re-export).
export { Menu_GetCursorPos, Menu_ProcessInputNoWrapClearOnChoose } from '../../src/menu';
export { gSaveBlock1Ptr, gSaveBlock2Ptr } from '../../src/engine/save/save-block-state';
export { IsWirelessAdapterConnected } from '../../src/link';
export { IsMysteryGiftEnabled } from '../../include/event_data';
export { RtcGetErrorStatus } from '../../src/rtc';
// PlayBGM = already a LOCAL export of decomp-globals (do NOT re-export; sound.ts = home file 1:1).
export { gSaveFileStatus } from '../../src/save';
// Phase C audit session 83: main_menu.c-specific helpers extracted into
// `main-menu-impl.ts` (= split of gba-menu-system.ts to respect directive
// #1 "unified foundations + 1:1 decomp"). Re-export for the auto callbacks.
export * from '../../src/main_menu';
export * from './decomp-strings';
// Foundational pokeball/release effects (used by Birch, battles, eggs, evolutions).
export {
  BALL_POKE, BALL_GREAT, BALL_SAFARI, BALL_ULTRA, BALL_MASTER, BALL_NET,
  BALL_DIVE, BALL_NEST, BALL_REPEAT, BALL_TIMER, BALL_LUXURY, BALL_PREMIER,
  POKEBALL_COUNT,
} from '../../include/pokeball';

// Audit V2 (session 90) — foundational mon-front-sprite animation system.
// 1:1 decomp src/pokemon.c:6779 DoMonFrontSpriteAnimation +
//          src/pokemon_animation.c:941 LaunchAnimationTaskForFrontSprite.
// Used by Birch (final pos), battle send-out, egg hatch, evolution, trade,
// Pokedex, Summary screen.
import {
  DoMonFrontSpriteAnimation as _DoMonFrontSpriteAnimation,
  LaunchAnimationTaskForFrontSprite as _LaunchAnimationTaskForFrontSprite,
  HasTwoFramesAnimation as _HasTwoFramesAnimation,
  ResetAllMonAnimations as _ResetAllMonAnimations,
  StopMonFrontSpriteAnimation as _StopMonFrontSpriteAnimation,
} from '../../src/pokemon_animation';

// Re-export for use by the auto callbacks (= LaunchAnimationTaskForFrontSprite
// is a standard decomp symbol used by battle/Pokedex/etc).
export const LaunchAnimationTaskForFrontSprite = _LaunchAnimationTaskForFrontSprite;
export const HasTwoFramesAnimation = _HasTwoFramesAnimation;
export const ResetAllMonAnimations = _ResetAllMonAnimations;
export const StopMonFrontSpriteAnimation = _StopMonFrontSpriteAnimation;
export const DoMonFrontSpriteAnimation = _DoMonFrontSpriteAnimation;

// globalThis bridge for the callsites that cannot import directly
// (= main-menu-impl.ts → FreeAndDestroyMonPicSprite would create a circular
// dep pokemon-animation→main-menu-impl→pokemon-animation if direct).
(globalThis as Record<string, unknown>).__StopMonFrontSpriteAnimation = _StopMonFrontSpriteAnimation;
(globalThis as Record<string, unknown>).__ResetAllMonAnimations = _ResetAllMonAnimations;

// ─── Stubs for main_menu-callbacks-auto.ts ───────────────────────────────────
// Phase D-cleanup audit session 83: Birch-specific stubs extracted to
// main-menu-impl.ts (= thematic consolidation). Only the GENERIC
// sprite helpers remain here (= used in several scenes).
//
// 1:1 decomp `void InitSpriteAffineAnim(struct Sprite *sprite)` (sprite.c:1463-1473):
// allocates an OAM matrix, RECOMPUTES centerToCornerVec for the CURRENT affine mode
// (ST_OAM_AFFINE_DOUBLE → vec ×2: the render bbox goes e.g. 32→64 px and the OAM corner
// moves back by as much — without this recompute, the PokéNav option zoom rendered bboxes
// shifted by +16 px = missing tile bands), sets matrixNum + affineAnimBeginning.
// AffineAnimStateReset(matrixNum): our anim state lives ON the sprite (flat model).
export function InitSpriteAffineAnim(sprite: {
  oamIndex?: number; affineMode?: number; matrixNum?: number;
  centerToCornerVecX?: number; centerToCornerVecY?: number;
  affineAnimBeginning?: boolean; xScale?: number; yScale?: number; rotation?: number;
}): void {
  if (!sprite) return;
  const matrixNum = _AllocOamMatrix_1to1();
  if (matrixNum !== 0xFF) {
    const r = rt();
    const oam = sprite.oamIndex !== undefined ? r.gba.oam[sprite.oamIndex] : undefined;
    const vec = CalcCenterToCornerVec(oam?.shape ?? 0, oam?.size ?? 0, sprite.affineMode ?? 0);
    sprite.centerToCornerVecX = vec.centerToCornerVecX;
    sprite.centerToCornerVecY = vec.centerToCornerVecY;
    sprite.matrixNum = matrixNum;
    if (oam) oam.affineParamIndex = matrixNum;
    sprite.affineAnimBeginning = true;
    sprite.xScale = 0x100; sprite.yScale = 0x100; sprite.rotation = 0;
  }
}

// PIXEL_FILL: dissolved → home file 1:1 `src/window.ts` (window.h:6), battle-windows batch.
