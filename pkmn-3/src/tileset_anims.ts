/**
 * tileset_anims.ts — 1:1 mirror of `src/tileset_anims.c` (~1700L).
 *
 * Implements the tile-animation system of the Emerald overworld tileset:
 *   - Double buffer VRAM (= sTilesetDMA3TransferBuffer[20])
 *   - Primary/secondary counters (= sPrimaryTilesetAnimCounter/Max)
 *   - Callbacks per tileset — ALL IMPLEMENTED (verified in-game 2026-07-03:
 *     Pacifidlog logs animated, VRAM probe 3 distinct hashes). The list
 *     "stub" below is OUTDATED (kept for the history of the names).
 *   - VRAM flush at VBlank (= TransferTilesetAnimsBuffer)
 *
 * Source of truth: refs/pokeemeraude/src/tileset_anims.c
 *
 * Architecture 1:1 decomp:
 *   - InitTilesetAnimations(): Reset buffer + Init primary + secondary
 *   - UpdateTilesetAnimations(): Per-frame tick counter + dispatch callback
 *   - TransferTilesetAnimsBuffer(rt): Flush DMA buffer → VRAM (at VBlank)
 *   - AppendTilesetAnimToBuffer(): Internal helper to queue a VRAM write
 *
 * Mapping tileset name → callback (= 1:1 decomp tileset struct .callback field):
 *   Primary:
 *     "general"   → InitTilesetAnim_General  → TilesetAnim_General
 *     "building"  → InitTilesetAnim_Building → TilesetAnim_Building
 *   Secondary:
 *     "petalburg" → InitTilesetAnim_Petalburg  (callback=null)
 *     "rustboro"  → InitTilesetAnim_Rustboro   (stub TODO Phase 4.7+)
 *     "dewford"   → InitTilesetAnim_Dewford    (stub)
 *     "slateport" → InitTilesetAnim_Slateport  (stub)
 *     "mauville"  → InitTilesetAnim_Mauville   (stub)
 *     "lavaridge" → InitTilesetAnim_Lavaridge  (stub)
 *     "fallarbor" → InitTilesetAnim_Fallarbor  (callback=null)
 *     "fortree"   → InitTilesetAnim_Fortree    (callback=null)
 *     "lilycove"  → InitTilesetAnim_Lilycove   (callback=null)
 *     "mossdeep"  → InitTilesetAnim_Mossdeep   (callback=null)
 *     "ever_grande" → InitTilesetAnim_EverGrande (stub)
 *     "pacifidlog"  → InitTilesetAnim_Pacifidlog (stub)
 *     "sootopolis"  → InitTilesetAnim_Sootopolis (stub)
 *     "battle_frontier_outside_west" → InitTilesetAnim_BattleFrontierOutsideWest (stub)
 *     "battle_frontier_outside_east" → InitTilesetAnim_BattleFrontierOutsideEast (stub)
 *     "underwater"     → InitTilesetAnim_Underwater   (stub)
 *     "sootopolis_gym" → InitTilesetAnim_SootopolisGym (stub)
 *     "cave"           → InitTilesetAnim_Cave          (stub)
 *     "elite_four"     → InitTilesetAnim_EliteFour     (stub)
 *     "mauville_gym"   → InitTilesetAnim_MauvilleGym   (stub)
 *     "bike_shop"      → InitTilesetAnim_BikeShop       (stub)
 *     "battle_pyramid" → InitTilesetAnim_BattlePyramid  (stub)
 *     "battle_dome"    → InitTilesetAnim_BattleDome     (palette-blend 1:1; switchover
 *                        BattleDome2 INERT because Task_BattleTransition_Intro is not exported)
 *
 * Wired in OverworldScene.ts MainCB2_Overworld:
 *   UpdateTilesetAnimations();
 *   TransferTilesetAnimsBuffer(rt);
 *
 * Wired in loadAndInitMap (after CopyMapTilesetsToVram):
 *   InitTilesetAnimations();
 */

import { loadTileBin } from '../harness/gba/png-loader';
import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
// Battle Dome floor-light palette blend (1:1 decomp:1168-1188) — palette access
// via the module-level Proxies (palette.ts = anti-cycle by design) + BlendPalette.
import { gPlttBufferUnfaded, gPaletteFade, BG_PLTT_ID } from './palette';
import { BlendPalette } from '../harness/runtime/decomp-globals';

// ─── Constants 1:1 decomp ────────────────────────────────────────────────────

/** TILE_OFFSET_4BPP(N) = N * 32 bytes in BG_VRAM.
 *  1:1 decomp `include/fieldmap.h:TILE_OFFSET_4BPP(n) ((n) * 32)`. */
export const TILE_OFFSET_4BPP = (n: number): number => n * 32;

/** TILE_SIZE_4BPP = 32 bytes per tile (4bpp 8×8).
 *  1:1 decomp `include/fieldmap.h:TILE_SIZE_4BPP 32`. */
export const TILE_SIZE_4BPP = 32;

/** NUM_TILES_IN_PRIMARY = 512.
 *  1:1 decomp `include/fieldmap.h:NUM_TILES_IN_PRIMARY`. */
const NUM_TILES_IN_PRIMARY = 512;

/** DMA transfer buffer max entries = 20. 1:1 decomp. */
const TILESET_DMA3_TRANSFER_BUFFER_MAX = 20;

// ─── Module-level state 1:1 decomp EWRAM ─────────────────────────────────────

/** 1:1 decomp `sTilesetDMA3TransferBuffer[20]` — buffer entry. */
interface DmaEntry {
  src: Uint8Array;
  destByteOffset: number;  // byte offset in gba.vram (= BG_VRAM base)
  sizeBytes: number;
}

/** Circular buffer of deferred VRAM writes (= flushed at VBlank). */
const sTilesetDMA3TransferBuffer: DmaEntry[] = [];

/** Number of active entries in the buffer. 1:1 decomp `sTilesetDMA3TransferBufferSize`. */
let sTilesetDMA3TransferBufferSize = 0;

/** Primary counter (0..Max-1). 1:1 decomp `sPrimaryTilesetAnimCounter`. */
let sPrimaryTilesetAnimCounter = 0;
/** Max of the primary counter. 1:1 decomp `sPrimaryTilesetAnimCounterMax`. */
let sPrimaryTilesetAnimCounterMax = 0;

/** Secondary counter (0..Max-1). 1:1 decomp `sSecondaryTilesetAnimCounter`. */
let sSecondaryTilesetAnimCounter = 0;
/** Max of the secondary counter. 1:1 decomp `sSecondaryTilesetAnimCounterMax`. */
let sSecondaryTilesetAnimCounterMax = 0;

/** Active primary tileset callback. 1:1 decomp `sPrimaryTilesetAnimCallback`. */
let sPrimaryTilesetAnimCallback: ((timer: number) => void) | null = null;
/** Active secondary tileset callback. 1:1 decomp `sSecondaryTilesetAnimCallback`. */
let sSecondaryTilesetAnimCallback: ((timer: number) => void) | null = null;

// ─── Tileset init callbacks state ────────────────────────────────────────────

/** Init callback of the current primary tileset (= set during map load,
 *  called by _InitPrimaryTilesetAnimation). 1:1 decomp `tileset->callback`. */
let gPrimaryTilesetInitCallback: (() => void) | null = null;
/** Init callback of the current secondary tileset. */
let gSecondaryTilesetInitCallback: (() => void) | null = null;

// ─── Asset cache (tiles data 4bpp binaries) ───────────────────────────────────

/** Cache URL → Uint8Array of the .4bpp.bin files.
 *  Avoids repeated fetches every frame (= assets loaded once at boot). */
const sTileCache = new Map<string, Uint8Array>();

/** Preloads the animation tiles and caches them.
 *  Called at the start of InitTilesetAnim_General/Building to prewarm the cache.
 *  Async void — the frames will be available at the next tick. */
async function preloadTiles(urls: string[]): Promise<void> {
  await Promise.all(
    urls.map(async (url) => {
      if (!sTileCache.has(url)) {
        try {
          const data = await loadTileBin(url, 4);
          sTileCache.set(url, data);
        } catch (e) {
          console.warn(`[tileset-anims] preload failed: ${url}`, e);
        }
      }
    }),
  );
}

/** Returns the tile data from the cache, or null if not yet loaded.
 *  Synchronous — the tiles must have been preloaded at boot. */
function getTiles(url: string): Uint8Array | null {
  return sTileCache.get(url) ?? null;
}

// ─── Palette asset cache (Battle Dome floor lights) ──────────────────────────
// Battle Dome anims do NOT copy tiles (like the others) but BLEND
// a 16-color palette into gPlttBufferUnfaded[BG_PLTT_ID(8)]. These palettes
// (= gTilesetAnims_BattleDomePals0_0..3) live in graphics/battle_frontier/
// dome_anim{1..4}.pal ; extracted port-side to /decomp/em/battle_frontier/.

/** Cache URL → Uint16Array (16 colors BGR555) of the animation JASC-PAL .pal files. */
const sPalCache = new Map<string, Uint16Array>();

/** Parses a JASC-PAL .pal (16 colors) → Uint16Array BGR555.
 *  1:1 form of `fieldmap.ts:parseJascPal` (RGB888 → RGB15, top 5 bits/channel). */
function parseJascPal16(text: string): Uint16Array {
  const lines = text.split(/\r?\n/);
  const n = parseInt(lines[2], 10);
  const out = new Uint16Array(Number.isFinite(n) && n > 0 ? n : 16);
  for (let i = 0; i < out.length; i++) {
    const parts = (lines[3 + i] ?? '').trim().split(/\s+/);
    const r = parseInt(parts[0], 10) | 0;
    const g = parseInt(parts[1], 10) | 0;
    const b = parseInt(parts[2], 10) | 0;
    out[i] = ((b & 0xF8) << 7) | ((g & 0xF8) << 2) | ((r & 0xF8) >> 3);
  }
  return out;
}

/** Preloads the .pal palettes and caches them (SHOUTS in the console on failure). */
async function preloadPals(urls: string[]): Promise<void> {
  await Promise.all(urls.map(async (url) => {
    if (sPalCache.has(url)) return;
    try {
      const text = await fetch(url).then((r) => {
        if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
        return r.text();
      });
      sPalCache.set(url, parseJascPal16(text));
    } catch (e) {
      console.error('[tileset-anims] pal preload failed:', url, e);
    }
  }));
}

/** Returns the palette from the cache, or null if not yet loaded. */
function getPal(url: string): Uint16Array | null {
  return sPalCache.get(url) ?? null;
}

// ─── Asset URLs ───────────────────────────────────────────────────────────────

const BASE_PRIMARY = '/decomp/em/tilesets/primary';
const BASE_SECONDARY = '/decomp/em/tilesets/secondary';

/** URLs of the animation frames of the General tileset.
 *  1:1 decomp `data/tilesets/primary/general/anim/*`. */
const GENERAL_URLS = {
  flower: [0, 1, 2].map(i => `${BASE_PRIMARY}/general/anim/flower/${i}.png`),
  water:  [0,1,2,3,4,5,6,7].map(i => `${BASE_PRIMARY}/general/anim/water/${i}.png`),
  sand_water_edge: [0,1,2,3,4,5,6].map(i => `${BASE_PRIMARY}/general/anim/sand_water_edge/${i}.png`),
  waterfall:       [0,1,2,3].map(i => `${BASE_PRIMARY}/general/anim/waterfall/${i}.png`),
  land_water_edge: [0,1,2,3].map(i => `${BASE_PRIMARY}/general/anim/land_water_edge/${i}.png`),
};

/** Flower sequence: [frame0, frame1, frame0, frame2] = 1:1 decomp `gTilesetAnims_General_Flower[]`. */
const FLOWER_FRAME_SEQ = [0, 1, 0, 2];

/** SandWaterEdge frames: 8 entries with frame6 repeated at the end.
 *  1:1 decomp `gTilesetAnims_General_SandWaterEdge[] = {0,1,2,3,4,5,6,0}`. */
const SAND_WATER_EDGE_FRAME_SEQ = [0, 1, 2, 3, 4, 5, 6, 0];

/** URLs of the animation frames of the Building tileset.
 *  Note: building is a PRIMARY tileset (not secondary). */
const BUILDING_URLS = {
  tv_turned_on: [0, 1].map(i => `${BASE_PRIMARY}/building/anim/tv_turned_on/${i}.png`),
};

// ─── SECONDARY_URLS — 1:1 decomp asset paths ─────────────────────────────────
// Mapping tileset name → sub-anim → frame URLs. All the URLs point to
// the .4bpp.bin files extracted into /public/decomp/em/tilesets/secondary/<name>/anim/.

const SECONDARY_URLS = {
  rustboro: {
    windy_water: [0,1,2,3,4,5,6,7].map(i => `${BASE_SECONDARY}/rustboro/anim/windy_water/${i}.png`),
    fountain:    [0,1].map(i => `${BASE_SECONDARY}/rustboro/anim/fountain/${i}.png`),
  },
  dewford: {
    flag: [0,1,2,3].map(i => `${BASE_SECONDARY}/dewford/anim/flag/${i}.png`),
  },
  slateport: {
    balloons: [0,1,2,3].map(i => `${BASE_SECONDARY}/slateport/anim/balloons/${i}.png`),
  },
  mauville: {
    flower_1: [0,1,2,3,4].map(i => `${BASE_SECONDARY}/mauville/anim/flower_1/${i}.png`),
    flower_2: [0,1,2,3,4].map(i => `${BASE_SECONDARY}/mauville/anim/flower_2/${i}.png`),
  },
  lavaridge: {
    steam: [0,1,2,3].map(i => `${BASE_SECONDARY}/lavaridge/anim/steam/${i}.png`),
    // Note: lava shared with cave (= 1:1 decomp `gTilesetAnims_Lavaridge_Cave_Lava`).
  },
  cave: {
    lava: [0,1,2,3].map(i => `${BASE_SECONDARY}/cave/anim/lava/${i}.png`),
  },
  ever_grande: {
    flowers: [0,1,2,3,4,5,6,7].map(i => `${BASE_SECONDARY}/ever_grande/anim/flowers/${i}.png`),
  },
  pacifidlog: {
    log_bridges:    [0,1,2].map(i => `${BASE_SECONDARY}/pacifidlog/anim/log_bridges/${i}.png`),
    water_currents: [0,1,2,3,4,5,6,7].map(i => `${BASE_SECONDARY}/pacifidlog/anim/water_currents/${i}.png`),
  },
  sootopolis: {
    // 1:1 decomp INCBIN_U16: each frame = kyogre + groudon concat (= 96 tiles).
    // Synthetic URL format 'kyogre|groudon' for preloadTiles, split at the end.
    stormy_water_kyogre:  [0,1,2,3,4,5,6,7].map(i => `${BASE_SECONDARY}/sootopolis/anim/stormy_water/${i}_kyogre.png`),
    stormy_water_groudon: [0,1,2,3,4,5,6,7].map(i => `${BASE_SECONDARY}/sootopolis/anim/stormy_water/${i}_groudon.png`),
  },
  battle_frontier_outside_west: {
    flag: [0,1,2,3].map(i => `${BASE_SECONDARY}/battle_frontier_outside_west/anim/flag/${i}.png`),
  },
  battle_frontier_outside_east: {
    flag: [0,1,2,3].map(i => `${BASE_SECONDARY}/battle_frontier_outside_east/anim/flag/${i}.png`),
  },
  underwater: {
    seaweed: [0,1,2,3].map(i => `${BASE_SECONDARY}/underwater/anim/seaweed/${i}.png`),
  },
  sootopolis_gym: {
    side_waterfall:  [0,1,2].map(i => `${BASE_SECONDARY}/sootopolis_gym/anim/side_waterfall/${i}.png`),
    front_waterfall: [0,1,2].map(i => `${BASE_SECONDARY}/sootopolis_gym/anim/front_waterfall/${i}.png`),
  },
  elite_four: {
    floor_light: [0,1].map(i => `${BASE_SECONDARY}/elite_four/anim/floor_light/${i}.png`),
    wall_lights: [0,1,2,3].map(i => `${BASE_SECONDARY}/elite_four/anim/wall_lights/${i}.png`),
  },
  mauville_gym: {
    electric_gates: [0,1].map(i => `${BASE_SECONDARY}/mauville_gym/anim/electric_gates/${i}.png`),
  },
  bike_shop: {
    blinking_lights: [0,1].map(i => `${BASE_SECONDARY}/bike_shop/anim/blinking_lights/${i}.png`),
  },
  battle_pyramid: {
    torch:         [0,1,2].map(i => `${BASE_SECONDARY}/battle_pyramid/anim/torch/${i}.png`),
    statue_shadow: [0,1,2].map(i => `${BASE_SECONDARY}/battle_pyramid/anim/statue_shadow/${i}.png`),
  },
};

/** 1:1 decomp `sTilesetAnims_BattleDomeFloorLightPals[]` (tileset_anims.c:540-545):
 *  gTilesetAnims_BattleDomePals0_0..3 = graphics/battle_frontier/dome_anim{1..4}.pal
 *  (INCGFX_U16 .gbapal, cf. graphics.c:968-971). Extracted port-side: JASC-PAL 16 colors. */
const BATTLE_DOME_FLOOR_LIGHT_PAL_URLS = [1, 2, 3, 4].map(
  i => `/decomp/em/battle_frontier/dome_anim${i}.pal`,
);

// ─── Frame sequences (= 1:1 decomp const-array shuffled frame ordering) ──────

/** 1:1 decomp `gTilesetAnims_Mauville_Flower1[]` (= 12 entries cycle). */
const MAUVILLE_FLOWER_SEQ = [0, 0, 1, 2, 3, 3, 3, 3, 3, 3, 2, 1];

/** 1:1 decomp `gTilesetAnims_Mauville_Flower1_B[]` (= 4 entries cycle, fallback). */
const MAUVILLE_FLOWER_B_SEQ = [0, 0, 4, 4];

/** 1:1 decomp `gTilesetAnims_Pacifidlog_LogBridges[]` (= 4 entries from 3 frames). */
const PACIFIDLOG_LOG_BRIDGES_SEQ = [0, 1, 2, 1];

// ─── VDESTS — 1:1 decomp arrays of dest tile offsets for multi-cell anims ───

/** 1:1 decomp `gTilesetAnims_Rustboro_WindyWater_VDests[8]`.
 *  Dest byte offsets in BG_VRAM (= TILE_OFFSET_4BPP). */
const RUSTBORO_WINDY_WATER_VDESTS = [128, 132, 136, 140, 144, 148, 152, 156]
  .map(off => TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + off));

/** 1:1 decomp `gTilesetAnims_Mauville_Flower1_VDests[8]`. */
const MAUVILLE_FLOWER1_VDESTS = [96, 100, 104, 108, 112, 116, 120, 124]
  .map(off => TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + off));

/** 1:1 decomp `gTilesetAnims_Mauville_Flower2_VDests[8]`. */
const MAUVILLE_FLOWER2_VDESTS = [128, 132, 136, 140, 144, 148, 152, 156]
  .map(off => TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + off));

/** 1:1 decomp `gTilesetAnims_EverGrande_VDests[8]`. */
const EVER_GRANDE_VDESTS = [224, 228, 232, 236, 240, 244, 248, 252]
  .map(off => TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + off));

// ─── Public init API ──────────────────────────────────────────────────────────

/** Sets the init callback of the primary tileset from its name.
 *  Called by the map-loader when a tileset is loaded.
 *  1:1 decomp: the tileset struct has a `callback` function pointer. */
export function setPrimaryTilesetAnimCallback(tilesetName: string): void {
  const cb = PRIMARY_INIT_MAP[tilesetName] ?? null;
  gPrimaryTilesetInitCallback = cb;
  if (!cb && tilesetName) {
    console.warn(`[tileset-anims] no PRIMARY init callback for tileset '${tilesetName}' — anim disabled`);
  }
}

/** Sets the init callback of the secondary tileset from its name. */
export function setSecondaryTilesetAnimCallback(tilesetName: string): void {
  const cb = SECONDARY_INIT_MAP[tilesetName] ?? null;
  gSecondaryTilesetInitCallback = cb;
}

// ─── Core public API 1:1 decomp ───────────────────────────────────────────────

/** Resets the VRAM transfer buffer.
 *  1:1 decomp `ResetTilesetAnimBuffer`. */
function ResetTilesetAnimBuffer(): void {
  sTilesetDMA3TransferBufferSize = 0;
  // No need to clear the entries themselves (= overwritten before use).
}

/** 1:1 decomp `InitTilesetAnimations(void)`.
 *  Reset buffer + init primary + secondary.
 *  Called at map load (after CopyMapTilesetsToVram). */
export function InitTilesetAnimations(): void {
  ResetTilesetAnimBuffer();
  _InitPrimaryTilesetAnimation();
  _InitSecondaryTilesetAnimation();
}

/** Pauses the overworld tileset animations (= no-op the per-frame dispatch).
 *  Used by the scenes that reuse the VRAM area of the overworld tiles
 *  (= starter choose Birch BG, battle transition, etc.) — without a pause the anim
 *  overworld callbacks rewrite the tiles at 0x3000-0x3800 every frame and
 *  clobber the custom tilemaps. To resume via `resumeTilesetAnimations()`. */
export function pauseTilesetAnimations(): void {
  sPrimaryTilesetAnimCallback = null;
  sSecondaryTilesetAnimCallback = null;
  ResetTilesetAnimBuffer();
}

/** Restores the overworld tileset animations (= re-init from the init
 *  callbacks gPrimary/SecondaryTilesetInitCallback which stay set). */
export function resumeTilesetAnimations(): void {
  _InitPrimaryTilesetAnimation();
  _InitSecondaryTilesetAnimation();
}

/** 1:1 decomp `InitSecondaryTilesetAnimation(void)`.
 *  Re-init only the secondary (e.g. after indoor/outdoor transition). */
export function InitSecondaryTilesetAnimation(): void {
  _InitSecondaryTilesetAnimation();
}

/** 1:1 decomp `UpdateTilesetAnimations(void)`.
 *  Per-frame: reset buffer + tick counters + dispatch callbacks.
 *  Called in MainCB2_Overworld every frame. */
export function UpdateTilesetAnimations(): void {
  ResetTilesetAnimBuffer();

  // 1:1 decomp: increment + wrap at Max.
  if (sPrimaryTilesetAnimCounterMax > 0) {
    if (++sPrimaryTilesetAnimCounter >= sPrimaryTilesetAnimCounterMax) {
      sPrimaryTilesetAnimCounter = 0;
    }
  }
  if (sSecondaryTilesetAnimCounterMax > 0) {
    if (++sSecondaryTilesetAnimCounter >= sSecondaryTilesetAnimCounterMax) {
      sSecondaryTilesetAnimCounter = 0;
    }
  }

  // Dispatch callbacks.
  if (sPrimaryTilesetAnimCallback !== null) {
    sPrimaryTilesetAnimCallback(sPrimaryTilesetAnimCounter);
  }
  if (sSecondaryTilesetAnimCallback !== null) {
    sSecondaryTilesetAnimCallback(sSecondaryTilesetAnimCounter);
  }
}

/** Dev/debug: returns the internal tileset anim state. Useful to check whether
 *  the callbacks are active + the counter is running. */
export function getTilesetAnimDebugState(): {
  primaryCounter: number; primaryCounterMax: number; primaryCallback: string | null;
  secondaryCounter: number; secondaryCounterMax: number; secondaryCallback: string | null;
  bufferSize: number;
  buildingTiles: { f0Loaded: boolean; f1Loaded: boolean };
} {
  return {
    primaryCounter: sPrimaryTilesetAnimCounter,
    primaryCounterMax: sPrimaryTilesetAnimCounterMax,
    primaryCallback: sPrimaryTilesetAnimCallback ? sPrimaryTilesetAnimCallback.name : null,
    secondaryCounter: sSecondaryTilesetAnimCounter,
    secondaryCounterMax: sSecondaryTilesetAnimCounterMax,
    secondaryCallback: sSecondaryTilesetAnimCallback ? sSecondaryTilesetAnimCallback.name : null,
    bufferSize: sTilesetDMA3TransferBufferSize,
    buildingTiles: {
      f0Loaded: sTileCache.has(BUILDING_URLS.tv_turned_on[0]),
      f1Loaded: sTileCache.has(BUILDING_URLS.tv_turned_on[1]),
    },
  };
}
(globalThis as Record<string, unknown>).__getTilesetAnimDebugState = getTilesetAnimDebugState;
// Side-effect: eagerly installs a reference on globalThis to bypass
// any duplicate-module HMR. Lets preview_eval call the right
// state even if there are 2 instances of the module (= Vite HMR cycle).
(globalThis as Record<string, unknown>).__tilesetAnimDebug_global = getTilesetAnimDebugState;

/** 1:1 decomp `TransferTilesetAnimsBuffer(void)`.
 *  Flushes the buffer of deferred VRAM writes → gba.vram (= simulates DMA at VBlank).
 *  Called at VBlank / after UpdateTilesetAnimations in the frame loop. */
export function TransferTilesetAnimsBuffer(rt: DecompRuntime): void {
  const vram = rt.gba.vram;
  for (let i = 0; i < sTilesetDMA3TransferBufferSize; i++) {
    const e = sTilesetDMA3TransferBuffer[i];
    if (!e) continue;
    const end = Math.min(e.destByteOffset + e.sizeBytes, vram.byteLength);
    const srcLen = end - e.destByteOffset;
    if (srcLen > 0) {
      vram.set(e.src.subarray(0, srcLen), e.destByteOffset);
    }
  }
  sTilesetDMA3TransferBufferSize = 0;
}

/** 1:1 decomp `AppendTilesetAnimToBuffer(src, dest, size)`.
 *  Queues a VRAM write in the circular buffer.
 *
 *  @param src         Tile data source (Uint8Array, 4bpp packed).
 *  @param destByteOff Byte offset in gba.vram (= TILE_OFFSET_4BPP(N)).
 *  @param sizeBytes   Number of bytes to copy.
 */
function AppendTilesetAnimToBuffer(
  src: Uint8Array,
  destByteOff: number,
  sizeBytes: number,
): void {
  if (sTilesetDMA3TransferBufferSize >= TILESET_DMA3_TRANSFER_BUFFER_MAX) return;
  sTilesetDMA3TransferBuffer[sTilesetDMA3TransferBufferSize] = {
    src,
    destByteOffset: destByteOff,
    sizeBytes,
  };
  sTilesetDMA3TransferBufferSize++;
}

// ─── Init helpers 1:1 decomp ─────────────────────────────────────────────────

/** 1:1 decomp `_InitPrimaryTilesetAnimation(void)`. */
function _InitPrimaryTilesetAnimation(): void {
  sPrimaryTilesetAnimCounter = 0;
  sPrimaryTilesetAnimCounterMax = 0;
  sPrimaryTilesetAnimCallback = null;
  if (gPrimaryTilesetInitCallback !== null) {
    gPrimaryTilesetInitCallback();
  }
}

/** 1:1 decomp `_InitSecondaryTilesetAnimation(void)`. */
function _InitSecondaryTilesetAnimation(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = 0;
  sSecondaryTilesetAnimCallback = null;
  if (gSecondaryTilesetInitCallback !== null) {
    gSecondaryTilesetInitCallback();
  }
}

// ─── PRIMARY tileset Init functions 1:1 decomp ───────────────────────────────

/** 1:1 decomp `InitTilesetAnim_General(void)` (tileset_anims.c:618-623).
 *  Sets primary callback = TilesetAnim_General, counterMax = 256. */
function InitTilesetAnim_General(): void {
  sPrimaryTilesetAnimCounter = 0;
  sPrimaryTilesetAnimCounterMax = 256;
  sPrimaryTilesetAnimCallback = TilesetAnim_General;
  // Preloads the assets async (= available from the 2nd frame on).
  void preloadTiles([
    ...GENERAL_URLS.flower,
    ...GENERAL_URLS.water,
    ...GENERAL_URLS.sand_water_edge,
    ...GENERAL_URLS.waterfall,
    ...GENERAL_URLS.land_water_edge,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_Building(void)` (tileset_anims.c:625-630).
 *  Sets primary callback = TilesetAnim_Building, counterMax = 256. */
function InitTilesetAnim_Building(): void {
  sPrimaryTilesetAnimCounter = 0;
  sPrimaryTilesetAnimCounterMax = 256;
  sPrimaryTilesetAnimCallback = TilesetAnim_Building;
  void preloadTiles(BUILDING_URLS.tv_turned_on);
}

// ─── SECONDARY tileset Init functions 1:1 decomp ─────────────────────────────

/** 1:1 decomp `InitTilesetAnim_Petalburg(void)` (tileset_anims.c:676-681).
 *  No callback — syncs secondary counter to primary. */
function InitTilesetAnim_Petalburg(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = null;
}

/** 1:1 decomp `InitTilesetAnim_Rustboro(void)` (tileset_anims.c:683-688). */
function InitTilesetAnim_Rustboro(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Rustboro;
  void preloadTiles([
    ...SECONDARY_URLS.rustboro.windy_water,
    ...SECONDARY_URLS.rustboro.fountain,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_Dewford(void)` (tileset_anims.c:690-695). */
function InitTilesetAnim_Dewford(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Dewford;
  void preloadTiles(SECONDARY_URLS.dewford.flag);
}

/** 1:1 decomp `InitTilesetAnim_Slateport(void)` (tileset_anims.c:697-702). */
function InitTilesetAnim_Slateport(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Slateport;
  void preloadTiles(SECONDARY_URLS.slateport.balloons);
}

/** 1:1 decomp `InitTilesetAnim_Mauville(void)` (tileset_anims.c:704-709).
 *  Note: syncs counter to primary (= sPrimaryTilesetAnimCounter). */
function InitTilesetAnim_Mauville(): void {
  sSecondaryTilesetAnimCounter = sPrimaryTilesetAnimCounter;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Mauville;
  void preloadTiles([
    ...SECONDARY_URLS.mauville.flower_1,
    ...SECONDARY_URLS.mauville.flower_2,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_Lavaridge(void)` (tileset_anims.c:711-716). */
function InitTilesetAnim_Lavaridge(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Lavaridge;
  void preloadTiles([
    ...SECONDARY_URLS.lavaridge.steam,
    ...SECONDARY_URLS.cave.lava,  // shared
  ]);
}

/** 1:1 decomp `InitTilesetAnim_Fallarbor(void)` (tileset_anims.c:718-723).
 *  No callback. */
function InitTilesetAnim_Fallarbor(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = null;
}

/** 1:1 decomp `InitTilesetAnim_Fortree(void)` (tileset_anims.c:725-730).
 *  No callback. */
function InitTilesetAnim_Fortree(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = null;
}

/** 1:1 decomp `InitTilesetAnim_Lilycove(void)` (tileset_anims.c:732-737).
 *  No callback. */
function InitTilesetAnim_Lilycove(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = null;
}

/** 1:1 decomp `InitTilesetAnim_Mossdeep(void)` (tileset_anims.c:739-744).
 *  No callback. */
function InitTilesetAnim_Mossdeep(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = null;
}

/** 1:1 decomp `InitTilesetAnim_EverGrande(void)` (tileset_anims.c:746-751). */
function InitTilesetAnim_EverGrande(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_EverGrande;
  void preloadTiles(SECONDARY_URLS.ever_grande.flowers);
}

/** 1:1 decomp `InitTilesetAnim_Pacifidlog(void)` (tileset_anims.c:753-758).
 *  Note: syncs counter to primary. */
function InitTilesetAnim_Pacifidlog(): void {
  sSecondaryTilesetAnimCounter = sPrimaryTilesetAnimCounter;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Pacifidlog;
  void preloadTiles([
    ...SECONDARY_URLS.pacifidlog.log_bridges,
    ...SECONDARY_URLS.pacifidlog.water_currents,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_Sootopolis(void)` (tileset_anims.c:760-765). */
function InitTilesetAnim_Sootopolis(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Sootopolis;
  void preloadTiles([
    ...SECONDARY_URLS.sootopolis.stormy_water_kyogre,
    ...SECONDARY_URLS.sootopolis.stormy_water_groudon,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_BattleFrontierOutsideWest(void)` (tileset_anims.c:767-772). */
function InitTilesetAnim_BattleFrontierOutsideWest(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_BattleFrontierOutsideWest;
  void preloadTiles(SECONDARY_URLS.battle_frontier_outside_west.flag);
}

/** 1:1 decomp `InitTilesetAnim_BattleFrontierOutsideEast(void)` (tileset_anims.c:774-779). */
function InitTilesetAnim_BattleFrontierOutsideEast(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_BattleFrontierOutsideEast;
  void preloadTiles(SECONDARY_URLS.battle_frontier_outside_east.flag);
}

/** 1:1 decomp `InitTilesetAnim_Underwater(void)` (tileset_anims.c:781-786).
 *  Note: counterMax = 128 (fixed, not sPrimaryTilesetAnimCounterMax). */
function InitTilesetAnim_Underwater(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = 128;
  sSecondaryTilesetAnimCallback = TilesetAnim_Underwater;
  void preloadTiles(SECONDARY_URLS.underwater.seaweed);
}

/** 1:1 decomp `InitTilesetAnim_SootopolisGym(void)` (tileset_anims.c:788-793).
 *  Note: counterMax = 240 (fixed). */
function InitTilesetAnim_SootopolisGym(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = 240;
  sSecondaryTilesetAnimCallback = TilesetAnim_SootopolisGym;
  void preloadTiles([
    ...SECONDARY_URLS.sootopolis_gym.side_waterfall,
    ...SECONDARY_URLS.sootopolis_gym.front_waterfall,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_Cave(void)` (tileset_anims.c:795-800). */
function InitTilesetAnim_Cave(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_Cave;
  void preloadTiles(SECONDARY_URLS.cave.lava);
}

/** 1:1 decomp `InitTilesetAnim_EliteFour(void)` (tileset_anims.c:802-807).
 *  Note: counterMax = 128 (fixed). */
function InitTilesetAnim_EliteFour(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = 128;
  sSecondaryTilesetAnimCallback = TilesetAnim_EliteFour;
  void preloadTiles([
    ...SECONDARY_URLS.elite_four.floor_light,
    ...SECONDARY_URLS.elite_four.wall_lights,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_MauvilleGym(void)` (tileset_anims.c:809-814). */
function InitTilesetAnim_MauvilleGym(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_MauvilleGym;
  void preloadTiles(SECONDARY_URLS.mauville_gym.electric_gates);
}

/** 1:1 decomp `InitTilesetAnim_BikeShop(void)` (tileset_anims.c:816-821). */
function InitTilesetAnim_BikeShop(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_BikeShop;
  void preloadTiles(SECONDARY_URLS.bike_shop.blinking_lights);
}

/** 1:1 decomp `InitTilesetAnim_BattlePyramid(void)` (tileset_anims.c:823-828). */
function InitTilesetAnim_BattlePyramid(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_BattlePyramid;
  void preloadTiles([
    ...SECONDARY_URLS.battle_pyramid.torch,
    ...SECONDARY_URLS.battle_pyramid.statue_shadow,
  ]);
}

/** 1:1 decomp `InitTilesetAnim_BattleDome(void)` (tileset_anims.c:830-835).
 *  Note: uses palette blend, not tile copy → preloads the 4 floor-light
 *  palettes (no tiles). */
function InitTilesetAnim_BattleDome(): void {
  sSecondaryTilesetAnimCounter = 0;
  sSecondaryTilesetAnimCounterMax = sPrimaryTilesetAnimCounterMax;
  sSecondaryTilesetAnimCallback = TilesetAnim_BattleDome;
  preloadPals(BATTLE_DOME_FLOOR_LIGHT_PAL_URLS).catch(
    (e) => console.error('[tileset-anims] BattleDome pal preload', e),
  );
}

// ─── Tileset name → init callback maps ───────────────────────────────────────

/** Mapping primary tileset name → init function.
 *  1:1 decomp: each tileset struct has a `callback` field set in
 *  `data/tilesets/primary/<name>.c` (e.g. `Tileset_General.callback = InitTilesetAnim_General`). */
const PRIMARY_INIT_MAP: Record<string, () => void> = {
  'general':  InitTilesetAnim_General,
  'building': InitTilesetAnim_Building,
};

/** Mapping secondary tileset name → init function. */
const SECONDARY_INIT_MAP: Record<string, () => void> = {
  'petalburg':                    InitTilesetAnim_Petalburg,
  'rustboro':                     InitTilesetAnim_Rustboro,
  'dewford':                      InitTilesetAnim_Dewford,
  'slateport':                    InitTilesetAnim_Slateport,
  'mauville':                     InitTilesetAnim_Mauville,
  'lavaridge':                    InitTilesetAnim_Lavaridge,
  'fallarbor':                    InitTilesetAnim_Fallarbor,
  'fortree':                      InitTilesetAnim_Fortree,
  'lilycove':                     InitTilesetAnim_Lilycove,
  'mossdeep':                     InitTilesetAnim_Mossdeep,
  'ever_grande':                  InitTilesetAnim_EverGrande,
  'pacifidlog':                   InitTilesetAnim_Pacifidlog,
  'sootopolis':                   InitTilesetAnim_Sootopolis,
  'battle_frontier_outside_west': InitTilesetAnim_BattleFrontierOutsideWest,
  'battle_frontier_outside_east': InitTilesetAnim_BattleFrontierOutsideEast,
  'underwater':                   InitTilesetAnim_Underwater,
  'sootopolis_gym':               InitTilesetAnim_SootopolisGym,
  'cave':                         InitTilesetAnim_Cave,
  'elite_four':                   InitTilesetAnim_EliteFour,
  'mauville_gym':                 InitTilesetAnim_MauvilleGym,
  'bike_shop':                    InitTilesetAnim_BikeShop,
  'battle_pyramid':               InitTilesetAnim_BattlePyramid,
  'battle_dome':                  InitTilesetAnim_BattleDome,
};

// ─── TilesetAnim_General — IMPLEMENTED 1:1 decomp ─────────────────────────────

/** 1:1 decomp `TilesetAnim_General(u16 timer)` (tileset_anims.c:632-644).
 *
 *  Dispatches 5 sub-anims according to timer % 16:
 *    0 → Flower        (4 tiles @ TILE_OFFSET_4BPP(508))
 *    1 → Water         (30 tiles @ TILE_OFFSET_4BPP(432))
 *    2 → SandWaterEdge (10 tiles @ TILE_OFFSET_4BPP(464))
 *    3 → Waterfall     (6 tiles @ TILE_OFFSET_4BPP(496))
 *    4 → LandWaterEdge (10 tiles @ TILE_OFFSET_4BPP(480))
 */
function TilesetAnim_General(timer: number): void {
  if (timer % 16 === 0) QueueAnimTiles_General_Flower(timer / 16 | 0);
  if (timer % 16 === 1) QueueAnimTiles_General_Water(timer / 16 | 0);
  if (timer % 16 === 2) QueueAnimTiles_General_SandWaterEdge(timer / 16 | 0);
  if (timer % 16 === 3) QueueAnimTiles_General_Waterfall(timer / 16 | 0);
  if (timer % 16 === 4) QueueAnimTiles_General_LandWaterEdge(timer / 16 | 0);
}

/** 1:1 decomp `QueueAnimTiles_General_Flower(u16 timer)` (tileset_anims.c:652-656).
 *
 *  Frame sequence [0,1,0,2] = gTilesetAnims_General_Flower[].
 *  4 tiles × 32 bytes = 128 bytes.
 *  Dest: TILE_OFFSET_4BPP(508) = 508 * 32 = 16256 bytes in BG_VRAM. */
function QueueAnimTiles_General_Flower(timer: number): void {
  const seqLen = FLOWER_FRAME_SEQ.length;    // 4
  const frameIdx = FLOWER_FRAME_SEQ[timer % seqLen];
  const url = GENERAL_URLS.flower[frameIdx];
  const data = getTiles(url);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(508), 4 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_General_Water(u16 timer)` (tileset_anims.c:658-662).
 *
 *  8 cyclic frames (0-7).
 *  30 tiles × 32 bytes = 960 bytes.
 *  Dest: TILE_OFFSET_4BPP(432). */
function QueueAnimTiles_General_Water(timer: number): void {
  const frameIdx = timer % GENERAL_URLS.water.length;    // % 8
  const data = getTiles(GENERAL_URLS.water[frameIdx]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(432), 30 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_General_SandWaterEdge(u16 timer)` (tileset_anims.c:664-668).
 *
 *  Frame sequence [0,1,2,3,4,5,6,0] = gTilesetAnims_General_SandWaterEdge[].
 *  10 tiles × 32 bytes = 320 bytes.
 *  Dest: TILE_OFFSET_4BPP(464). */
function QueueAnimTiles_General_SandWaterEdge(timer: number): void {
  const seqLen = SAND_WATER_EDGE_FRAME_SEQ.length;    // 8
  const frameIdx = SAND_WATER_EDGE_FRAME_SEQ[timer % seqLen];
  const data = getTiles(GENERAL_URLS.sand_water_edge[frameIdx]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(464), 10 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_General_Waterfall(u16 timer)` (tileset_anims.c:670-674).
 *
 *  4 cyclic frames (0-3).
 *  6 tiles × 32 bytes = 192 bytes.
 *  Dest: TILE_OFFSET_4BPP(496). */
function QueueAnimTiles_General_Waterfall(timer: number): void {
  const frameIdx = timer % GENERAL_URLS.waterfall.length;    // % 4
  const data = getTiles(GENERAL_URLS.waterfall[frameIdx]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(496), 6 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_General_LandWaterEdge(u16 timer)` (tileset_anims.c:958-962).
 *
 *  4 cyclic frames (0-3).
 *  10 tiles × 32 bytes = 320 bytes.
 *  Dest: TILE_OFFSET_4BPP(480). */
function QueueAnimTiles_General_LandWaterEdge(timer: number): void {
  const frameIdx = timer % GENERAL_URLS.land_water_edge.length;    // % 4
  const data = getTiles(GENERAL_URLS.land_water_edge[frameIdx]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(480), 10 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_Building — IMPLEMENTED 1:1 decomp ────────────────────────────

/** 1:1 decomp `TilesetAnim_Building(u16 timer)` (tileset_anims.c:646-650).
 *
 *  1 sub-anim: TV turned on.
 *    timer % 8 === 0 → TVTurnedOn (2 frames, 4 tiles @ TILE_OFFSET_4BPP(496))
 */
function TilesetAnim_Building(timer: number): void {
  if (timer % 8 === 0) QueueAnimTiles_Building_TVTurnedOn(timer / 8 | 0);
}

/** 1:1 decomp `QueueAnimTiles_Building_TVTurnedOn(u16 timer)` (tileset_anims.c:1113-1117).
 *
 *  2 cyclic frames (0-1).
 *  4 tiles × 32 bytes = 128 bytes.
 *  Dest: TILE_OFFSET_4BPP(496). */
function QueueAnimTiles_Building_TVTurnedOn(timer: number): void {
  const frameIdx = timer % BUILDING_URLS.tv_turned_on.length;    // % 2
  const data = getTiles(BUILDING_URLS.tv_turned_on[frameIdx]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(496), 4 * TILE_SIZE_4BPP);
}

// ─── SECONDARY tileset callbacks 1:1 decomp — IMPLEMENTED ─────────────────────
// Pattern: each TilesetAnim_X dispatches according to `timer % N` to
// QueueAnimTiles_X_Y (= write VRAM via AppendTilesetAnimToBuffer).
// Source 1:1: `refs/pokeemeraude/src/tileset_anims.c:837-1166`.

// ─── TilesetAnim_Rustboro (1:1 decomp:837-858) ───────────────────────────────

/** 1:1 decomp `TilesetAnim_Rustboro` (tileset_anims.c:837-858). */
function TilesetAnim_Rustboro(timer: number): void {
  if (timer % 8 === 0) {
    QueueAnimTiles_Rustboro_WindyWater(timer >> 3, 0);
    QueueAnimTiles_Rustboro_Fountain(timer >> 3);
  }
  for (let i = 1; i < 8; i++) {
    if (timer % 8 === i) QueueAnimTiles_Rustboro_WindyWater(timer >> 3, i);
  }
}

/** 1:1 decomp `QueueAnimTiles_Rustboro_WindyWater` (tileset_anims.c:1008-1014).
 *  Note: timer_div -= timer_mod (= synchronizes the 8 cells despite the offset).
 *  4 tiles at VDest[mod] (= TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 128..156)). */
function QueueAnimTiles_Rustboro_WindyWater(timer_div: number, timer_mod: number): void {
  const adjusted = (timer_div - timer_mod);
  const i = ((adjusted % 8) + 8) % 8;
  const data = getTiles(SECONDARY_URLS.rustboro.windy_water[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, RUSTBORO_WINDY_WATER_VDESTS[timer_mod], 4 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_Rustboro_Fountain` (tileset_anims.c:1016-1020).
 *  4 tiles at TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 448). */
function QueueAnimTiles_Rustboro_Fountain(timer: number): void {
  const i = timer % SECONDARY_URLS.rustboro.fountain.length;  // % 2
  const data = getTiles(SECONDARY_URLS.rustboro.fountain[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 448), 4 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_Dewford (1:1 decomp:860-864) ────────────────────────────────

/** 1:1 decomp `TilesetAnim_Dewford` (tileset_anims.c:860-864). */
function TilesetAnim_Dewford(timer: number): void {
  if (timer % 8 === 0) QueueAnimTiles_Dewford_Flag(timer >> 3);
}

/** 1:1 decomp `QueueAnimTiles_Dewford_Flag` (tileset_anims.c:1042-1046).
 *  6 tiles at TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 170). */
function QueueAnimTiles_Dewford_Flag(timer: number): void {
  const i = timer % SECONDARY_URLS.dewford.flag.length;  // % 4
  const data = getTiles(SECONDARY_URLS.dewford.flag[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 170), 6 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_Slateport (1:1 decomp:866-870) ──────────────────────────────

/** 1:1 decomp `TilesetAnim_Slateport` (tileset_anims.c:866-870). */
function TilesetAnim_Slateport(timer: number): void {
  if (timer % 16 === 0) QueueAnimTiles_Slateport_Balloons(timer >> 4);
}

/** 1:1 decomp `QueueAnimTiles_Slateport_Balloons` (tileset_anims.c:1060-1064).
 *  4 tiles at TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 224). */
function QueueAnimTiles_Slateport_Balloons(timer: number): void {
  const i = timer % SECONDARY_URLS.slateport.balloons.length;  // % 4
  const data = getTiles(SECONDARY_URLS.slateport.balloons[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 224), 4 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_Mauville (1:1 decomp:872-890) ───────────────────────────────

/** 1:1 decomp `TilesetAnim_Mauville` (tileset_anims.c:872-890). */
function TilesetAnim_Mauville(timer: number): void {
  for (let i = 0; i < 8; i++) {
    if (timer % 8 === i) QueueAnimTiles_Mauville_Flowers(timer >> 3, i);
  }
}

/** 1:1 decomp `QueueAnimTiles_Mauville_Flowers` (tileset_anims.c:991-1006).
 *  Note: 2 possible sequences depending on timer_div — the "long" cycle (12 frames
 *  of Flower1+Flower2 cyclic) if timer_div < 12, otherwise the "B" cycle (4
 *  frames of Flower1_B+Flower2_B). 1:1 decomp logic preserved. */
function QueueAnimTiles_Mauville_Flowers(timer_div: number, timer_mod: number): void {
  const adjusted = timer_div - timer_mod;
  // 1:1 decomp condition: `if (timer_div < min(12, 12))` = always 12.
  if (adjusted < MAUVILLE_FLOWER_SEQ.length) {
    const i = ((adjusted % MAUVILLE_FLOWER_SEQ.length) + MAUVILLE_FLOWER_SEQ.length) % MAUVILLE_FLOWER_SEQ.length;
    const f1 = MAUVILLE_FLOWER_SEQ[i];
    const f2 = MAUVILLE_FLOWER_SEQ[i];
    const d1 = getTiles(SECONDARY_URLS.mauville.flower_1[f1]);
    const d2 = getTiles(SECONDARY_URLS.mauville.flower_2[f2]);
    if (d1) AppendTilesetAnimToBuffer(d1, MAUVILLE_FLOWER1_VDESTS[timer_mod], 4 * TILE_SIZE_4BPP);
    if (d2) AppendTilesetAnimToBuffer(d2, MAUVILLE_FLOWER2_VDESTS[timer_mod], 4 * TILE_SIZE_4BPP);
  } else {
    // B cycle (= rare, fallback).
    const i = ((adjusted % MAUVILLE_FLOWER_B_SEQ.length) + MAUVILLE_FLOWER_B_SEQ.length) % MAUVILLE_FLOWER_B_SEQ.length;
    const f1 = MAUVILLE_FLOWER_B_SEQ[i];
    const f2 = MAUVILLE_FLOWER_B_SEQ[i];
    const d1 = getTiles(SECONDARY_URLS.mauville.flower_1[f1]);
    const d2 = getTiles(SECONDARY_URLS.mauville.flower_2[f2]);
    if (d1) AppendTilesetAnimToBuffer(d1, MAUVILLE_FLOWER1_VDESTS[timer_mod], 4 * TILE_SIZE_4BPP);
    if (d2) AppendTilesetAnimToBuffer(d2, MAUVILLE_FLOWER2_VDESTS[timer_mod], 4 * TILE_SIZE_4BPP);
  }
}

// ─── TilesetAnim_Lavaridge (1:1 decomp:892-898) ──────────────────────────────

/** 1:1 decomp `TilesetAnim_Lavaridge` (tileset_anims.c:892-898). */
function TilesetAnim_Lavaridge(timer: number): void {
  if (timer % 16 === 0) QueueAnimTiles_Lavaridge_Steam(timer >> 4);
  if (timer % 16 === 1) QueueAnimTiles_Lavaridge_Lava(timer >> 4);
}

/** 1:1 decomp `QueueAnimTiles_Lavaridge_Steam` (tileset_anims.c:964-971).
 *  2 dests of 4 tiles each, frame offset (timer + 2) % 4 on the 2nd. */
function QueueAnimTiles_Lavaridge_Steam(timer: number): void {
  const len = SECONDARY_URLS.lavaridge.steam.length;
  const i1 = timer % len;
  const i2 = (timer + 2) % len;
  const d1 = getTiles(SECONDARY_URLS.lavaridge.steam[i1]);
  const d2 = getTiles(SECONDARY_URLS.lavaridge.steam[i2]);
  if (d1) AppendTilesetAnimToBuffer(d1, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 288), 4 * TILE_SIZE_4BPP);
  if (d2) AppendTilesetAnimToBuffer(d2, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 292), 4 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_Lavaridge_Lava` (tileset_anims.c:1022-1026).
 *  Note: uses the 4 frames of the cave/anim/lava tileset (= shared). */
function QueueAnimTiles_Lavaridge_Lava(timer: number): void {
  const i = timer % SECONDARY_URLS.cave.lava.length;  // % 4
  const data = getTiles(SECONDARY_URLS.cave.lava[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 160), 4 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_EverGrande (1:1 decomp:900-918) ─────────────────────────────

/** 1:1 decomp `TilesetAnim_EverGrande` (tileset_anims.c:900-918). */
function TilesetAnim_EverGrande(timer: number): void {
  for (let i = 0; i < 8; i++) {
    if (timer % 8 === i) QueueAnimTiles_EverGrande_Flowers(timer >> 3, i);
  }
}

/** 1:1 decomp `QueueAnimTiles_EverGrande_Flowers` (tileset_anims.c:1028-1034). */
function QueueAnimTiles_EverGrande_Flowers(timer_div: number, timer_mod: number): void {
  const adjusted = timer_div - timer_mod;
  const i = ((adjusted % 8) + 8) % 8;
  const data = getTiles(SECONDARY_URLS.ever_grande.flowers[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, EVER_GRANDE_VDESTS[timer_mod], 4 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_Pacifidlog (1:1 decomp:920-926) ─────────────────────────────

/** 1:1 decomp `TilesetAnim_Pacifidlog` (tileset_anims.c:920-926). */
function TilesetAnim_Pacifidlog(timer: number): void {
  if (timer % 16 === 0) QueueAnimTiles_Pacifidlog_LogBridges(timer >> 4);
  if (timer % 16 === 1) QueueAnimTiles_Pacifidlog_WaterCurrents(timer >> 4);
}

/** 1:1 decomp `QueueAnimTiles_Pacifidlog_LogBridges` (tileset_anims.c:973-977).
 *  Frame seq [0,1,2,1] (= 4 entries from 3 frames). 30 tiles. */
function QueueAnimTiles_Pacifidlog_LogBridges(timer: number): void {
  const i = timer % PACIFIDLOG_LOG_BRIDGES_SEQ.length;
  const frameIdx = PACIFIDLOG_LOG_BRIDGES_SEQ[i];
  const data = getTiles(SECONDARY_URLS.pacifidlog.log_bridges[frameIdx]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 464), 30 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_Pacifidlog_WaterCurrents` (tileset_anims.c:985-989).
 *  8 cyclic frames. 8 tiles. */
function QueueAnimTiles_Pacifidlog_WaterCurrents(timer: number): void {
  const i = timer % SECONDARY_URLS.pacifidlog.water_currents.length;  // % 8
  const data = getTiles(SECONDARY_URLS.pacifidlog.water_currents[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 496), 8 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_Sootopolis (1:1 decomp:928-932) ─────────────────────────────

/** 1:1 decomp `TilesetAnim_Sootopolis` (tileset_anims.c:928-932). */
function TilesetAnim_Sootopolis(timer: number): void {
  if (timer % 16 === 0) QueueAnimTiles_Sootopolis_StormyWater(timer >> 4);
}

/** 1:1 decomp `QueueAnimTiles_Sootopolis_StormyWater` (tileset_anims.c:1150-1154).
 *  Note: decomp = INCBIN_U16 concat of _kyogre.4bpp + _groudon.4bpp = 96 tiles
 *  (= 48+48). Our impl splits into 2 appends (= 48 tiles each at dest+0 and dest+48). */
function QueueAnimTiles_Sootopolis_StormyWater(timer: number): void {
  const i = timer % SECONDARY_URLS.sootopolis.stormy_water_kyogre.length;  // % 8
  const dKyogre = getTiles(SECONDARY_URLS.sootopolis.stormy_water_kyogre[i]);
  const dGroudon = getTiles(SECONDARY_URLS.sootopolis.stormy_water_groudon[i]);
  if (dKyogre) {
    AppendTilesetAnimToBuffer(dKyogre,
      TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 240), 48 * TILE_SIZE_4BPP);
  }
  if (dGroudon) {
    AppendTilesetAnimToBuffer(dGroudon,
      TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 240 + 48), 48 * TILE_SIZE_4BPP);
  }
}

// ─── TilesetAnim_BattleFrontierOutsideWest (1:1 decomp:946-950) ──────────────

/** 1:1 decomp `TilesetAnim_BattleFrontierOutsideWest` (tileset_anims.c:946-950). */
function TilesetAnim_BattleFrontierOutsideWest(timer: number): void {
  if (timer % 8 === 0) QueueAnimTiles_BattleFrontierOutsideWest_Flag(timer >> 3);
}

/** 1:1 decomp `QueueAnimTiles_BattleFrontierOutsideWest_Flag` (tileset_anims.c:1048-1052). */
function QueueAnimTiles_BattleFrontierOutsideWest_Flag(timer: number): void {
  const urls = SECONDARY_URLS.battle_frontier_outside_west.flag;
  const i = timer % urls.length;  // % 4
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 218), 6 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_BattleFrontierOutsideEast (1:1 decomp:952-956) ──────────────

/** 1:1 decomp `TilesetAnim_BattleFrontierOutsideEast` (tileset_anims.c:952-956). */
function TilesetAnim_BattleFrontierOutsideEast(timer: number): void {
  if (timer % 8 === 0) QueueAnimTiles_BattleFrontierOutsideEast_Flag(timer >> 3);
}

/** 1:1 decomp `QueueAnimTiles_BattleFrontierOutsideEast_Flag` (tileset_anims.c:1054-1058).
 *  Note: same dest as West (= 218) because it is installed in different maps. */
function QueueAnimTiles_BattleFrontierOutsideEast_Flag(timer: number): void {
  const urls = SECONDARY_URLS.battle_frontier_outside_east.flag;
  const i = timer % urls.length;  // % 4
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 218), 6 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_Underwater (1:1 decomp:934-938) ─────────────────────────────

/** 1:1 decomp `TilesetAnim_Underwater` (tileset_anims.c:934-938). */
function TilesetAnim_Underwater(timer: number): void {
  if (timer % 16 === 0) QueueAnimTiles_Underwater_Seaweed(timer >> 4);
}

/** 1:1 decomp `QueueAnimTiles_Underwater_Seaweed` (tileset_anims.c:979-983).
 *  4 tiles at TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 496). */
function QueueAnimTiles_Underwater_Seaweed(timer: number): void {
  const urls = SECONDARY_URLS.underwater.seaweed;
  const i = timer % urls.length;  // % 4
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 496), 4 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_SootopolisGym (1:1 decomp:1072-1076) ────────────────────────

/** 1:1 decomp `TilesetAnim_SootopolisGym` (tileset_anims.c:1072-1076). */
function TilesetAnim_SootopolisGym(timer: number): void {
  if (timer % 8 === 0) QueueAnimTiles_SootopolisGym_Waterfalls(timer >> 3);
}

/** 1:1 decomp `QueueAnimTiles_SootopolisGym_Waterfalls` (tileset_anims.c:1119-1124).
 *  side: 12 tiles at dest+496; front: 20 tiles at dest+464. */
function QueueAnimTiles_SootopolisGym_Waterfalls(timer: number): void {
  const sideUrls = SECONDARY_URLS.sootopolis_gym.side_waterfall;
  const frontUrls = SECONDARY_URLS.sootopolis_gym.front_waterfall;
  const len = Math.min(sideUrls.length, frontUrls.length);  // 3
  const i = timer % len;
  const dSide = getTiles(sideUrls[i]);
  const dFront = getTiles(frontUrls[i]);
  if (dSide) {
    AppendTilesetAnimToBuffer(dSide, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 496), 12 * TILE_SIZE_4BPP);
  }
  if (dFront) {
    AppendTilesetAnimToBuffer(dFront, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 464), 20 * TILE_SIZE_4BPP);
  }
}

// ─── TilesetAnim_Cave (1:1 decomp:940-944) ───────────────────────────────────

/** 1:1 decomp `TilesetAnim_Cave` (tileset_anims.c:940-944). */
function TilesetAnim_Cave(timer: number): void {
  if (timer % 16 === 1) QueueAnimTiles_Cave_Lava(timer >> 4);
}

/** 1:1 decomp `QueueAnimTiles_Cave_Lava` (tileset_anims.c:1036-1040).
 *  Same asset as Lavaridge_Lava but a different dest (= 416 vs 160). */
function QueueAnimTiles_Cave_Lava(timer: number): void {
  const i = timer % SECONDARY_URLS.cave.lava.length;  // % 4
  const data = getTiles(SECONDARY_URLS.cave.lava[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 416), 4 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_EliteFour (1:1 decomp:1078-1084) ────────────────────────────

/** 1:1 decomp `TilesetAnim_EliteFour` (tileset_anims.c:1078-1084).
 *  2 sub-anims: ground_lights (timer%64==1) + wall_lights (timer%8==1). */
function TilesetAnim_EliteFour(timer: number): void {
  if (timer % 64 === 1) QueueAnimTiles_EliteFour_GroundLights(timer >> 6);
  if (timer % 8 === 1) QueueAnimTiles_EliteFour_WallLights(timer >> 3);
}

/** 1:1 decomp `QueueAnimTiles_EliteFour_GroundLights` (tileset_anims.c:1132-1136).
 *  2 cyclic frames (= floor_light/0,1). 4 tiles. */
function QueueAnimTiles_EliteFour_GroundLights(timer: number): void {
  const urls = SECONDARY_URLS.elite_four.floor_light;
  const i = timer % urls.length;  // % 2
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 480), 4 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_EliteFour_WallLights` (tileset_anims.c:1126-1130).
 *  4 cyclic frames. 1 tile (= 32 bytes). */
function QueueAnimTiles_EliteFour_WallLights(timer: number): void {
  const urls = SECONDARY_URLS.elite_four.wall_lights;
  const i = timer % urls.length;  // % 4
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 504), 1 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_MauvilleGym (1:1 decomp:1066-1070) ──────────────────────────

/** 1:1 decomp `TilesetAnim_MauvilleGym` (tileset_anims.c:1066-1070). */
function TilesetAnim_MauvilleGym(timer: number): void {
  if (timer % 2 === 0) QueueAnimTiles_MauvilleGym_ElectricGates(timer >> 1);
}

/** 1:1 decomp `QueueAnimTiles_MauvilleGym_ElectricGates` (tileset_anims.c:1138-1142).
 *  2 cyclic frames. 16 tiles at dest+144. */
function QueueAnimTiles_MauvilleGym_ElectricGates(timer: number): void {
  const urls = SECONDARY_URLS.mauville_gym.electric_gates;
  const i = timer % urls.length;  // % 2
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 144), 16 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_BikeShop (1:1 decomp:1086-1090) ─────────────────────────────

/** 1:1 decomp `TilesetAnim_BikeShop` (tileset_anims.c:1086-1090). */
function TilesetAnim_BikeShop(timer: number): void {
  if (timer % 4 === 0) QueueAnimTiles_BikeShop_BlinkingLights(timer >> 2);
}

/** 1:1 decomp `QueueAnimTiles_BikeShop_BlinkingLights` (tileset_anims.c:1144-1148).
 *  2 cyclic frames. 9 tiles at dest+496. */
function QueueAnimTiles_BikeShop_BlinkingLights(timer: number): void {
  const urls = SECONDARY_URLS.bike_shop.blinking_lights;
  const i = timer % urls.length;  // % 2
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 496), 9 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_BattlePyramid (1:1 decomp:1092-1099) ────────────────────────

/** 1:1 decomp `TilesetAnim_BattlePyramid` (tileset_anims.c:1092-1099). */
function TilesetAnim_BattlePyramid(timer: number): void {
  if (timer % 8 === 0) {
    QueueAnimTiles_BattlePyramid_Torch(timer >> 3);
    QueueAnimTiles_BattlePyramid_StatueShadow(timer >> 3);
  }
}

/** 1:1 decomp `QueueAnimTiles_BattlePyramid_Torch` (tileset_anims.c:1156-1160).
 *  3 cyclic frames. 8 tiles at dest+151. */
function QueueAnimTiles_BattlePyramid_Torch(timer: number): void {
  const urls = SECONDARY_URLS.battle_pyramid.torch;
  const i = timer % urls.length;  // % 3
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 151), 8 * TILE_SIZE_4BPP);
}

/** 1:1 decomp `QueueAnimTiles_BattlePyramid_StatueShadow` (tileset_anims.c:1162-1166).
 *  3 cyclic frames. 8 tiles at dest+135. */
function QueueAnimTiles_BattlePyramid_StatueShadow(timer: number): void {
  const urls = SECONDARY_URLS.battle_pyramid.statue_shadow;
  const i = timer % urls.length;  // % 3
  const data = getTiles(urls[i]);
  if (data === null) return;
  AppendTilesetAnimToBuffer(data, TILE_OFFSET_4BPP(NUM_TILES_IN_PRIMARY + 135), 8 * TILE_SIZE_4BPP);
}

// ─── TilesetAnim_BattleDome (1:1 decomp:1101-1188) ───────────────────────────
// Battle Dome = the only anim by PALETTE BLEND (not a tile copy). Copies one of the
// 4 floor-light palettes into gPlttBufferUnfaded[BG_PLTT_ID(8)] then BlendPalette with
// the current fade state. INERT while the .pal files are not loaded (async preload
// in InitTilesetAnim_BattleDome) and while no map uses the tileset
// `battle_dome` (Battle Frontier, outside solo) → zero effect on the solo overworld.

/** ADAPTATION of the check `FindTaskIdByFunc(Task_BattleTransition_Intro) != TASK_NONE`.
 *  `Task_BattleTransition_Intro` is not exported by battle_transition.ts (anonymous
 *  tasks on the port side) and exporting it is outside this file's scope → this predicate returns
 *  false: the FloorLights→NoBlend switchover (variant played during the battle-entry wipe)
 *  stays INERT. In normal overworld, the decomp does not take this branch either
 *  (no transition is running). To complete = export the task +
 *  `import { FindTaskIdByFunc }` from decomp-globals. */
function battleTransitionIntroTaskActive(): boolean {
  return false;
}

/** 1:1 decomp `TilesetAnim_BattleDome` (tileset_anims.c:1101-1105). */
function TilesetAnim_BattleDome(timer: number): void {
  if (timer % 4 === 0) BlendAnimPalette_BattleDome_FloorLights(timer >> 2);
}

/** 1:1 decomp `TilesetAnim_BattleDome2` (tileset_anims.c:1107-1111).
 *  Variant enabled by the FloorLights switchover (INERT, see
 *  battleTransitionIntroTaskActive). */
function TilesetAnim_BattleDome2(timer: number): void {
  if (timer % 4 === 0) BlendAnimPalette_BattleDome_FloorLightsNoBlend(timer >> 2);
}

/** 1:1 decomp `BlendAnimPalette_BattleDome_FloorLights` (tileset_anims.c:1168-1177).
 *  CpuCopy16(pals[timer%4], &gPlttBufferUnfaded[BG_PLTT_ID(8)], PLTT_SIZE_4BPP) then
 *  BlendPalette. PLTT_SIZE_4BPP = 32 bytes = 16 colors. */
function BlendAnimPalette_BattleDome_FloorLights(timer: number): void {
  const urls = BATTLE_DOME_FLOOR_LIGHT_PAL_URLS;
  const pal = getPal(urls[timer % urls.length]);
  if (pal === null) return;  // palettes not loaded yet → inert
  const base = BG_PLTT_ID(8);
  for (let i = 0; i < 16; i++) gPlttBufferUnfaded[base + i] = pal[i] ?? 0;
  BlendPalette(BG_PLTT_ID(8), 16, gPaletteFade.y as number, (gPaletteFade.blendColor as number) & 0x7FFF);
  if (battleTransitionIntroTaskActive()) {
    sSecondaryTilesetAnimCallback = TilesetAnim_BattleDome2;
    sSecondaryTilesetAnimCounterMax = 32;
  }
}

/** 1:1 decomp `BlendAnimPalette_BattleDome_FloorLightsNoBlend` (tileset_anims.c:1179-1188). */
function BlendAnimPalette_BattleDome_FloorLightsNoBlend(timer: number): void {
  const urls = BATTLE_DOME_FLOOR_LIGHT_PAL_URLS;
  const pal = getPal(urls[timer % urls.length]);
  if (pal === null) return;
  const base = BG_PLTT_ID(8);
  for (let i = 0; i < 16; i++) gPlttBufferUnfaded[base + i] = pal[i] ?? 0;
  // 1:1 decomp: `== TASK_NONE` (no transition) → blend + decrement of the counter.
  if (!battleTransitionIntroTaskActive()) {
    BlendPalette(BG_PLTT_ID(8), 16, gPaletteFade.y as number, (gPaletteFade.blendColor as number) & 0x7FFF);
    if (--sSecondaryTilesetAnimCounterMax === 0) sSecondaryTilesetAnimCallback = null;
  }
}

