/**
 * battle-bg.ts — 1:1 port of decomp `src/battle_bg.c`: battle terrain BG + textbox loading.
 *
 * Loads the battle scene graphics (= BG layers 0, 2, 3):
 *   - BG0 (charBase=0, mapBase=24): textbox + windows frame (= large bottom frame)
 *   - BG2 (charBase=1, mapBase=30): terrain (grass/cave/sand/water/etc.)
 *   - BG3 (charBase=2, mapBase=26): terrain layer 2 (= decorative overlay)
 *
 * Decomp sources of truth:
 *   - `refs/pokeemeraude/src/battle_bg.c:602-693` sBattleEnvironmentTable
 *   - `refs/pokeemeraude/src/battle_bg.c:760-867` DrawMainBattleBackground + LoadBattleTextboxAndBackground
 *   - `refs/pokeemeraude/src/battle_bg.c:123-161` gBattleBgTemplates
 *
 * 10 terrains 1:1 with decomp:
 *   GRASS, LONG_GRASS, SAND, UNDERWATER, WATER, POND, MOUNTAIN, CAVE, BUILDING, PLAIN
 *
 * Override logic (= DrawMainBattleBackground ll. 760-857):
 *   - LINK / FRONTIER / EREADER / RECORDED_LINK → Building + Frontier palette
 *   - GROUDON → Cave + Groudon palette
 *   - KYOGRE → Water + Kyogre palette
 *   - RAYQUAZA → Rayquaza terrain
 *   - TRAINER + LEADER → Building + BuildingLeader palette
 *   - TRAINER + CHAMPION → Stadium + StadiumWallace palette
 *   - MAP_BATTLE_SCENE_GYM/MAGMA/AQUA/SIDNEY/PHOEBE/GLACIA/DRAKE/FRONTIER → Stadium variants
 *   - Default → sBattleEnvironmentTable[gBattleEnvironment]
 */

import { getRuntime, LoadPalette, LoadBgTiles } from '../harness/runtime/decomp-globals';
import { loadTilemapBin, loadTileBin, loadGbaPal, extractPngPlte, loadIndexedPngStrict } from '../harness/gba/png-loader';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { rgba8ToRgb15 } from '../harness/gba/types';
import {
  InitBgsFromTemplates, ResetBgsAndClearDma3BusyFlags, InitWindows,
  GetWindowAttribute, WINDOW_BG, type BgTemplate,
} from './window';
import { markBgCopyStarted, markBgCopyDone } from './dma3_manager';
// Header window.h from the LEAF include/window (not './window'): this module is
// in an ESM cycle going through window (window → decomp-globals → … → battle_bg)
// and sStandardBattleWindowTemplates reads DUMMY_WIN_TEMPLATE at top level → TDZ otherwise.
import { DUMMY_WIN_TEMPLATE, type WindowTemplate } from '../include/window';
import { B_WIN_TYPE_NORMAL, B_WIN_ACTION_MENU } from '../include/constants/battle';
import { DeactivateAllTextPrinters } from './text';

/** 1:1 decomp `gPPTextPalette` (graphics/battle_interface/text_pp.pal, 16 u16).
 *  ROM const in the decomp; here loaded once during the battle BG setup
 *  (loadBattleTextboxAndBackground) because `SetPpNumbersPaletteInMoveSelection`
 *  (battle_message.c:3110) reads it to recolour slot 5 entries 11/12 according to
 *  the current PP state. Exposed via a getter for battle-controller-player.ts. */
let _gPPTextPalette: Uint16Array | null = null;
export function getPPTextPalette(): Uint16Array | null { return _gPPTextPalette; }

/** 1:1 decomp battle terrain tiles loader with 3 sub-palettes support.
 *
 *  GBA battle terrains use **3 sub-palettes 16-color** (= 48 colors
 *  total). The tilemap entries specify `paletteBank` (0/1/2) for each tile.
 *  The 4bpp tile data holds LOCAL indices 0..15 (= relative to the sub-palette).
 *
 *  Bug `loadIndexedPngStrict`: only takes the first 16 PLTE colors,
 *  so pixels coloured with sub-pal 1/2 (PLTE colors 16-47) are mapped
 *  to transparent. This helper uses the FULL PLTE and stores `pltteIdx % 16`
 *  as the local index (= equivalent to what the decomp precompiles into .4bpp.bin).
 *
 *  Source: `refs/pokeemeraude/data/battle_terrain/*.png` (= the
 *  original PNGs have their 48-color palette, which matches our PLTE exactly). */
async function _loadBattleTerrainTiles(url: string): Promise<Uint8Array> {
  // Extract the full PLTE (= 48 colors for battle terrains).
  const fullPlte = await extractPngPlte(url);
  if (!fullPlte) throw new Error(`battle terrain PLTE missing: ${url}`);

  // Load + draw to canvas for RGBA pixel access.
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = (e) => reject(new Error(`PNG load failed: ${url}: ${e}`));
    el.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(`canvas ctx failed: ${url}`);
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const widthPx = canvas.width;
  const heightPx = canvas.height;
  if (widthPx % 8 !== 0 || heightPx % 8 !== 0) {
    throw new Error(`${url}: dims must be multiples of 8 (got ${widthPx}×${heightPx})`);
  }
  const widthTiles = widthPx / 8;
  const heightTiles = heightPx / 8;

  // Reverse lookup of the full palette → idx (= 0..47).
  const palLookup = new Map<number, number>();
  for (let i = 0; i < fullPlte.length; i++) {
    const key = fullPlte[i];
    if (!palLookup.has(key)) palLookup.set(key, i);
  }

  // Map pixels → local index (= pltteIdx % 16) for 4bpp tile data.
  const idxMap = new Uint8Array(widthPx * heightPx);
  let unmappedCount = 0;
  for (let i = 0; i < widthPx * heightPx; i++) {
    const off = i * 4;
    const a = data[off + 3];
    if (a < 128) { idxMap[i] = 0; continue; }
    const r = data[off], g = data[off + 1], b = data[off + 2];
    const rgb15 = rgba8ToRgb15(r, g, b);
    const idx = palLookup.get(rgb15);
    if (idx === undefined) {
      unmappedCount++;
      idxMap[i] = 0;
      continue;
    }
    idxMap[i] = idx % 16;  // local sub-pal index 0..15
  }
  if (unmappedCount > 0) {
    console.warn(`[battle-bg] ${url}: ${unmappedCount} pixels unmapped`);
  }

  // Pack 4bpp tile-major: 32 bytes per tile, low nibble = left pixel.
  const charData = new Uint8Array(widthTiles * heightTiles * 32);
  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileIdx = ty * widthTiles + tx;
      const tileBaseOffset = tileIdx * 32;
      for (let row = 0; row < 8; row++) {
        for (let pairCol = 0; pairCol < 4; pairCol++) {
          const px1 = idxMap[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2)];
          const px2 = idxMap[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2 + 1)];
          charData[tileBaseOffset + row * 4 + pairCol] = (px1 & 0xF) | ((px2 & 0xF) << 4);
        }
      }
    }
  }
  return charData;
}

// 1:1 decomp `enum BattleEnvironment` (= include/constants/battle.h:148-159).
export const BATTLE_ENVIRONMENT_GRASS       = 0;
export const BATTLE_ENVIRONMENT_LONG_GRASS  = 1;
export const BATTLE_ENVIRONMENT_SAND        = 2;
export const BATTLE_ENVIRONMENT_UNDERWATER  = 3;
export const BATTLE_ENVIRONMENT_WATER       = 4;
export const BATTLE_ENVIRONMENT_POND        = 5;
export const BATTLE_ENVIRONMENT_MOUNTAIN    = 6;
export const BATTLE_ENVIRONMENT_CAVE        = 7;
export const BATTLE_ENVIRONMENT_BUILDING    = 8;
export const BATTLE_ENVIRONMENT_PLAIN       = 9;

/** 1:1 decomp `sBattleEnvironmentTable[]` mapping env → asset directory name. */
const ENV_TO_DIR: Record<number, string> = {
  [BATTLE_ENVIRONMENT_GRASS]:       'tall_grass',
  [BATTLE_ENVIRONMENT_LONG_GRASS]:  'long_grass',
  [BATTLE_ENVIRONMENT_SAND]:        'sand',
  [BATTLE_ENVIRONMENT_UNDERWATER]:  'underwater',
  [BATTLE_ENVIRONMENT_WATER]:       'water',
  [BATTLE_ENVIRONMENT_POND]:        'pond_water',
  [BATTLE_ENVIRONMENT_MOUNTAIN]:    'rock',
  [BATTLE_ENVIRONMENT_CAVE]:        'cave',
  [BATTLE_ENVIRONMENT_BUILDING]:    'building',
  [BATTLE_ENVIRONMENT_PLAIN]:       'building',  // PLAIN uses the Building tileset with a different palette
};

/** Cache loaded assets per terrain to avoid re-fetching. */
interface TerrainAssets {
  tiles: Uint8Array;       // raw 4bpp tile data (= tiles.png decoded)
  tilemap: Uint16Array;    // u16 tilemap entries (= map.bin)
  palette: Uint16Array;    // RGB15 u16, 48 colors (= 3 sub-palettes)
}
const _terrainCache: Map<string, TerrainAssets> = new Map();

interface TextboxAssets {
  tiles: Uint8Array;       // textbox.png tile data
  tilemap: Uint16Array;    // textbox_map.bin
  palette0: Uint16Array;   // textbox_0.pal (= 16 colors)
  palette1: Uint16Array;   // textbox_1.pal (= 16 colors)
}
let _textboxAssets: TextboxAssets | null = null;

/** Backdrop colour of the battle MENU (#484050) = BG palette[0] set by
 *  loadBattleTextbox. Stored so the entry anim can set the backdrop to
 *  BLACK during the bands (user A/B ROM: outside the bands = BLACK), then restore it
 *  for the menu. See [[battle-transitions-chantier-2026-06-04]]. */
let _menuBackdropRgb15 = 0;
export function getMenuBackdropRgb15(): number { return _menuBackdropRgb15; }

// ─── Helpers ────────────────────────────────────────────────────────────────

/** 1:1 decomp palette JSON format `tall_grass/palette.json` → RGB15 u16 array.
 *  Format: `{"colors":[[r,g,b],...]}` 48 entries (= 3 palettes 16-color). */
async function _loadTerrainPaletteJson(url: string): Promise<Uint16Array> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`palette fetch failed: ${url} → ${resp.status}`);
  const data = await resp.json() as { colors: [number, number, number][] };
  const out = new Uint16Array(data.colors.length);
  for (let i = 0; i < data.colors.length; i++) {
    const [r, g, b] = data.colors[i];
    out[i] = rgba8ToRgb15(r, g, b);
  }
  return out;
}

/** Load assets for a terrain (= 1:1 decomp BattleBackground struct). */
async function loadBattleTerrainAssets(env: number): Promise<TerrainAssets> {
  const dir = ENV_TO_DIR[env];
  if (!dir) throw new Error(`unknown battle environment ${env}`);
  // 1:1 decomp sBattleEnvironmentTable[PLAIN] (battle_bg.c:685-692): PLAIN shares
  // the 'building' tileset/tilemap BUT uses the palette `gBattleEnvironmentPalette_Plain`
  // (≠ `_Building`). Without this split, PLAIN loaded the Building palette (beige/interior)
  // → battle BG "desert" whereas the Plain palette colours the Building tileset as
  // a green grassy field (= the real background of route battles, env 9).
  const paletteDir = (env === BATTLE_ENVIRONMENT_PLAIN) ? 'plain' : dir;
  const cacheKey = `${dir}|${paletteDir}`;
  if (_terrainCache.has(cacheKey)) return _terrainCache.get(cacheKey)!;
  const base = `/decomp/em/battle_terrains/${dir}`;
  // Use the specialised helper that supports 3 sub-palettes (= 48 colors total).
  // `loadTileBin` 4bpp would only support 16 colors → mapping wrong for
  // sub-pal 1/2.
  const [tiles, tilemap, palette] = await Promise.all([
    _loadBattleTerrainTiles(`${base}/tiles.png`),
    loadTilemapBin(`${base}/map.bin`),
    _loadTerrainPaletteJson(`/decomp/em/battle_terrains/${paletteDir}/palette.json`),
  ]);
  const assets: TerrainAssets = { tiles, tilemap, palette };
  _terrainCache.set(cacheKey, assets);
  return assets;
}

/** Load textbox assets (= 1:1 decomp LoadBattleTextboxAndBackground ll. 859-867).
 *  Exported: egg_hatch.ts loads the same assets (CB2_LoadEggHatch case 2). */
export async function loadBattleTextboxAssets(): Promise<TextboxAssets> {
  if (_textboxAssets) return _textboxAssets;
  const base = '/decomp/em/battle_interface';
  const [tiles, tilemap, palette0, palette1] = await Promise.all([
    loadTileBin(`${base}/textbox.png`, 4),
    loadTilemapBin(`${base}/textbox_map.bin`),
    loadGbaPal(`${base}/textbox_0.pal`),
    loadGbaPal(`${base}/textbox_1.pal`),
  ]);
  _textboxAssets = { tiles, tilemap, palette0, palette1 };
  return _textboxAssets;
}

// ─── Public API ─────────────────────────────────────────────────────────────

/** Configures ONLY BG3 (= terrain). BG0 stays with its overworld config
 *  (= used by the AddWindow framework for dialog + menus). Reconfiguring BG0
 *  would break the AddWindow framework, which depends on the charBase/mapBase set by
 *  the overworld.
 *
 *  Later sub-phase: refactor the AddWindow framework to coexist with
 *  the 1:1 decomp baseline textbox tilemap at mapBase=24.
 *
 *  1:1 decomp `gBattleBgTemplates[3]`: charBase=2, mapBase=26, screenSize=1,
 *  priority=3 (= background behind sprites + BG0 windows). */
export function configureBattleBgs(): void {
  const rt = getRuntime();
  if (!rt) return;

  // BG0: textbox/windows. 1:1 decomp `gBattleBgTemplates[0]` charBaseIndex=0.
  // CRITICAL: the overworld leaves BG0 charBaseIndex=2 (= 0x8000). The windows
  // battle (move menu) have high baseBlocks (0x290-0x330); copyPixelBufferToVram
  // writes the tile data to bg(0).vram[baseBlock*32]. At char base 2, baseBlock 0x290
  // → 0x8000 + 0x5200 = 0xD200 = the TILEMAP region of BG3 (map base 26 = 0xD000) →
  // overwrites the terrain = black squares during the move menu. The decomp avoids this with
  // BG0 char base 0 (= the window tiles go to 0x0000+, the char base 0/1 region that
  // hidden BG1/2 don't use during the battle). We force the 1:1 decomp value.
  const bg0c = rt.gba.bg(0).config;
  bg0c.charBaseIndex = 0;

  // BG3: terrain background.
  const bg3c = rt.gba.bg(3).config;
  bg3c.charBaseIndex = 2; bg3c.mapBaseIndex = 26; bg3c.screenSize = 1;
  bg3c.paletteMode = 0; bg3c.priority = 3; bg3c.visible = true;
  bg3c.hofs = 0; bg3c.vofs = 0;
}

/** 1:1 decomp `LoadBattleTextboxAndBackground` (ll. 859-867) — textbox part.
 *  1:1 decomp: loads onto BG0 (= charBase=0, mapBase=24) with palette slots 0+1.
 *  The AddWindow calls write ON TOP (= overwrite tile entries for MSG/ACTION/MOVE
 *  zones); this is the exact decomp pattern. */
export async function loadBattleTextbox(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  const assets = await loadBattleTextboxAssets();
  // BG0 charBase=0 → VRAM byte offset 0.
  // 1:1 decomp ll. 861: LZDecompressVram(gBattleTextboxTiles, BG_CHAR_ADDR(0)).
  rt.gba.vram.set(assets.tiles, 0);
  // BG0 mapBase=24 → VRAM byte offset 24*0x800 = 0xC000.
  // 1:1 decomp ll. 862-863: CopyToBgTilemapBuffer(0, gBattleTextboxTilemap, 0, 0)
  // + CopyBgTilemapBufferToVram(0).
  const mapBytes = new Uint8Array(assets.tilemap.buffer, assets.tilemap.byteOffset, assets.tilemap.byteLength);
  rt.gba.vram.set(mapBytes, 24 * 0x800);
  // 1:1 decomp ll. 864: LoadCompressedPalette(gBattleTextboxPalette, BG_PLTT_ID(0), 2 * PLTT_SIZE_4BPP).
  // → palette slots 0 + 1 (= 32 entries 0..31).
  LoadPalette(assets.palette0, 0, 32);
  LoadPalette(assets.palette1, 16, 32);
  // 1:1 decomp: `LoadBattleTextboxAndBackground` (battle_bg.c:864) loads the palette
  // textbox WITHOUT touching the backdrop → BG palette[0][0] = colour 0 of gBattleTextboxPalette
  // = BLACK. We NO LONGER overwrite it with #484050 HERE (old non-1:1 hack that coloured the
  // bands of the WIN0 opening purple instead of black — confirmed by user A/B 2026-06-07).
  // #484050 (menu panel background, textbox idx 9) is exposed via getMenuBackdropRgb15() and
  // applied at the END of the intro slide (battle_intro.ts BattleIntroSlideEnd (mirror game/)),
  // when the menu appears — not before. The backdrop stays black during the opening.
  // (Separate 1:1 debt: the menu panel should come from the window fill, not from the backdrop.)
  _menuBackdropRgb15 = assets.palette0[9];
}

/** 1:1 decomp `DrawMainBattleBackground` default part (ll. 807-814) — loads
 *  the terrain assets according to the `BattleEnvironment` enum.
 *
 *  1:1 decomp: the terrain is rendered by BG3 (= charBase=2, mapBase=26 per
 *  `gBattleBgTemplates[3]`). The decomp writes to `BG_CHAR_ADDR(2)` (= byte
 *  2*0x4000=0x8000) + `BG_SCREEN_ADDR(26)` (= byte 26*0x800=0xD000). Palettes
 *  slots 2-4 (= 48 entries, 3 sub-palettes). */
export async function loadBattleTerrain(env: number): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  const assets = await loadBattleTerrainAssets(env);
  // BG3 charBase=2 → VRAM byte offset 2*0x4000 = 0x8000.
  // 1:1 decomp ll. 811: LZDecompressVram(tiles, BG_CHAR_ADDR(2)).
  rt.gba.vram.set(assets.tiles, 0x8000);
  // BG3 mapBase=26 → VRAM byte offset 26*0x800 = 0xD000.
  // 1:1 decomp ll. 812: LZDecompressVram(tilemap, BG_SCREEN_ADDR(26)).
  const mapBytes = new Uint8Array(assets.tilemap.buffer, assets.tilemap.byteOffset, assets.tilemap.byteLength);
  rt.gba.vram.set(mapBytes, 26 * 0x800);
  // 1:1 decomp ll. 813: LoadCompressedPalette(palette, BG_PLTT_ID(2), 3 * PLTT_SIZE_4BPP).
  // BG_PLTT_ID(2) = 32 (= entry offset). 3 * PLTT_SIZE_4BPP = 96 bytes = 48 entries.
  LoadPalette(assets.palette, 32, 96);
}

/** 1:1 decomp `DrawMainBattleBackground` full (ll. 760-857) — orchestration
 *  override logic by battleTypeFlags, trainerClass, mapBattleScene.
 *
 *  For the MVP: we only support the default env (= sBattleEnvironmentTable lookup).
 *  The special overrides (GROUDON/KYOGRE/RAYQUAZA/LEADER/CHAMPION/MAP_SCENE_*)
 *  will be added in sub-phases B4/B5/B6 per the roadmap. */
export async function drawMainBattleBackground(env: number = BATTLE_ENVIRONMENT_GRASS): Promise<void> {
  console.info(`[battle-bg] drawMainBattleBackground env=${env} dir=${ENV_TO_DIR[env]}`);
  await loadBattleTerrain(env);
}

/** 1:1 decomp `DrawBattleEntryBackground` (battle_bg.c:760) — wild/grass case
 *  (`MAP_BATTLE_SCENE_NORMAL`, ll. 833-836):
 *  ```c
 *  LZDecompressVram(sBattleEnvironmentTable[env].entryTileset, BG_CHAR_ADDR(1));
 *  LZDecompressVram(sBattleEnvironmentTable[env].entryTilemap, BG_SCREEN_ADDR(28));
 *  ```
 *  = loads the **striped entry background** (anim_tiles/anim_map) into BG1
 *  (charBase 1 = VRAM 0x4000, screenBase 28 = VRAM 0xE000). This is the \"lined
 *  background\" that scrolls during the intro (`BattleIntroSlide1`: `gBattle_BG1_X +=
 *  6`/frame). Reuses the terrain palette (slot 2, already loaded by
 *  `loadBattleTerrain` — DrawBattleEntryBackground does NOT load a palette).
 *  BG1 is not used by the battle on path L → we configure it here (priority 0
 *  = in front of the terrain), then hide it at the end of the slide (`hideBattleEntryBackground`,
 *  = 1:1 `BattleIntroSlide1` case 3 end: CpuFill32(0, BG_SCREEN_ADDR(28))). */
export async function drawBattleEntryBackground(env: number = BATTLE_ENVIRONMENT_GRASS): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  const dir = ENV_TO_DIR[env];
  if (!dir) return;
  console.info(`[battle-bg] drawBattleEntryBackground env=${env} dir=${dir}`);
  const base = `/decomp/em/battle_environment/${dir}`;
  // anim_tiles.png = entryTileset (same 4bpp 48-color format as the terrain);
  // anim_map.bin = entryTilemap (u16 entries).
  const [tiles, tilemap] = await Promise.all([
    _loadBattleTerrainTiles(`${base}/anim_tiles.png`),
    loadTilemapBin(`${base}/anim_map.bin`),
  ]);
  // BG1 charBase 1 → VRAM 0x4000 (region unused by the battle).
  rt.gba.vram.set(tiles, 0x4000);
  // BG1 screenBase 28 → VRAM 28*0x800 = 0xE000.
  const mapBytes = new Uint8Array(tilemap.buffer, tilemap.byteOffset, tilemap.byteLength);
  rt.gba.vram.set(mapBytes, 28 * 0x800);
  // Configure BG1 = entry bg, in front of the terrain (priority 0), visible. The tilemap
  // 32×32 (256×256) wrap mod 256 → the BG1_X scroll loops.
  const bg1c = rt.gba.bg(1).config;
  // 1:1 decomp `gBattleBgTemplates[1]` (battle_bg.c:134-142): screenSize=2 (= 256×512,
  // 2 vertical blocks). anim_map.bin (1024 entries = block 0 = top 256) fills
  // block 0; block 1 (tileY≥32) = transparent tile 0 (VRAM 0 / outside the tilemap) → shows
  // the terrain below. The BG1_Y scroll (down to -56) shifts the content in the slot.
  bg1c.charBaseIndex = 1; bg1c.mapBaseIndex = 28; bg1c.screenSize = 2;
  bg1c.paletteMode = 0; bg1c.priority = 0; bg1c.visible = true;
  bg1c.hofs = 0; bg1c.vofs = 0;
}

/** Hides the entry bg layer (BG1). 1:1 `BattleIntroSlide1` case 3 end (battle_intro.c:226:
 *  `CpuFill32(0, BG_SCREEN_ADDR(28), ...)` + reconfig BG1/2). On path L, BG1 is not
 *  reused by the battle → we simply hide it (the BG3 terrain + sprites stay). */
export function hideBattleEntryBackground(): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.bg(1).config.visible = false;
}

/** 1:1 decomp `LoadBattleTextboxAndBackground` (ll. 859-867) full orchestration:
 *  textbox + main background in the right order. */
/** 1:1 decomp `LoadUserWindowBorderGfx(windowId, 0x214, BG_PLTT_ID(14))`, which
 *  loads the standard beige frame, 9 tiles 4bpp (= gTextWindowFrame1_Gfx + Pal).
 *
 *  Decomp source: text_window.c:110-113 + 104-108:
 *  ```c
 *  void LoadUserWindowBorderGfx(u8 windowId, u16 destOffset, u8 palOffset) {
 *      LoadWindowGfx(windowId, gSaveBlock2Ptr->optionsWindowFrameType, destOffset, palOffset);
 *  }
 *  void LoadWindowGfx(u8 windowId, u8 frameId, u16 destOffset, u8 palOffset) {
 *      LoadBgTiles(GetWindowAttribute(windowId, WINDOW_BG),
 *                  sWindowFrames[frameId].tiles, 0x120, destOffset);
 *      LoadPalette(sWindowFrames[frameId].pal, palOffset, PLTT_SIZE_4BPP);
 *  }
 *  ```
 *
 *  - sWindowFrames[0] = {gTextWindowFrame1_Gfx, gTextWindowFrame1_Pal}
 *  - 0x120 bytes = 288 bytes = 9 tiles 4bpp (= 3x3 grid 24x24px)
 *  - PNG asset : `/decomp/em/ui/text_window/1.png` (24x24, PLTE 16 colors)
 *
 *  Our existing windows use baseTileNum=0x214 and paletteNum=14 →
 *  we load tile data at VRAM byte 0x214*32=0x4280 + palette at entry 14*16=224. */
export async function loadBattleStdFrame(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp `LoadBattleMenuWindowGfx` → `LoadUserWindowBorderGfx(2, 0x12, BG_PLTT_ID(1))`
  // + `(.., 0x22, ..)` → `LoadWindowGfx(2, gSaveBlock2Ptr->optionsWindowFrameType, …)`.
  // The frame is NOT hardcoded: it depends on the user's choice (OPTIONS > WINDOW FRAME TYPE N).
  // sWindowFrames[type] = `(type+1).png` (type 0 = 1.png simple; type 2 = 3.png; etc).
  // The menu/move boxes of the textbox graphic reference tiles 0x12/0x22 (paletteNum=1)
  // for their border → it is THIS frame that is displayed. New-game default = type 0 (simple).
  const frameType = ((gSaveBlock2Ptr.optionsWindowFrameType ?? 0) % 20 + 20) % 20;
  const png = await loadIndexedPngStrict(`/decomp/em/ui/text_window/${frameType + 1}.png`, 4);
  // 1:1 LoadUserWindowBorderGfx(2, 0x12, BG_PLTT_ID(1)) + (2, 0x22, BG_PLTT_ID(1)).
  // The frame lives in CHARBLOCK 0 (sBattleBgTemplates: BG0/1/2 share
  // charBaseIndex 0 in the ROM). bg(0).vram = VRAM view at charblock 0.
  // A consumer on BG1 (level-up box) must set BG1 charBase=0 (1:1
  // the decomp out-of-anim state) to read it — see battle-levelup-box.
  rt.gba.bg(0).vram.set(png.charData.subarray(0, 0x120), 0x12 * 32);
  rt.gba.bg(0).vram.set(png.charData.subarray(0, 0x120), 0x22 * 32);
  // 1:1 LoadPalette(sWindowFrames[type].pal, BG_PLTT_ID(1), 32) — slot 1.
  LoadPalette(png.palette, 1 * 16, 32);
}

export async function loadBattleTextboxAndBackground(env: number = BATTLE_ENVIRONMENT_GRASS): Promise<void> {
  // 1:1 decomp `LoadBattleTextboxAndBackground` battle_bg.c:859-867.
  const rt = getRuntime();
  if (!rt) return;

  // 1:1 decomp `CB2_InitBattleInternal` ll. 626: `CpuFill32(0, VRAM, VRAM_SIZE)`.
  // Clear ALL the BG VRAM (= 96KB) to remove the stale overworld data.
  // Without this, BG0 charBase 0 holds the overworld text tiles that show
  // as orange/green/magenta squares in the empty middle area of the battle.
  //
  // WARNING: this ALSO wipes the overworld assets. Fortunately we return
  // to the overworld via the post-battle CB2_ReturnToFieldContinueScriptPlayMapMusic
  // which reloads all assets via Overworld_LoadMapTilesetPalettes etc.
  // See the cleanup state of battle-flow.ts which re-shows the BGs.
  rt.gba.vram.fill(0);

  // 1:1 decomp `BattleInitBgsAndWindows` (battle_bg.c:731) → DeactivateAllTextPrinters().
  // CRITICAL: without this, a residual overworld text printer (= stale window,
  // e.g. dialog/HP) stays active and RunTextPrinters ticks it every frame → it
  // overwrites the battle window tiles (prompt/menu) → garbling on the lines.
  DeactivateAllTextPrinters();

  configureBattleBgs();
  // RB1: BG0 = 64-tall (screenSize=2) + mapBase=24, 1:1 `gBattleBgTemplates[0]`.
  // The textbox graphic is a 32×64 tilemap (textbox_map.bin = 4096 bytes):
  // MSG box @ rows 15-18 (visible @ scroll BG0_Y=0), ACTION @ 35-38 (scroll=160),
  // MOVE @ 55-58 (scroll=320). The gBattle_BG0_Y scroll reveals the right group at the bottom
  // of the screen; the B_WIN_* windows just place the text in these boxes.
  const bg0 = rt.gba.bg(0).config;
  bg0.charBaseIndex = 0; bg0.mapBaseIndex = 24; bg0.screenSize = 2;
  bg0.priority = 0; bg0.visible = true; bg0.hofs = 0; bg0.vofs = 0;
  // 1:1 decomp ll. 861-864: textbox tiles → BG_CHAR_ADDR(0), tilemap → mapBase 24,
  // palette → BG_PLTT_ID(0). The 32×64 tilemap holds ALL the battle boxes:
  //   - MSG box green/red border      @ rows 15-18 (scroll BG0_Y=0)
  //   - ACTION: green prompt box (G) + custom menu frame box (D) @ rows 35-38 (scroll=160)
  //   - MOVE: 4 name boxes + PP + type @ rows 55-58 (scroll=320)
  // The windows (B_WIN_*) place the TEXT in these boxes; the scroll reveals the right
  // group at the same screen position (= bottom). 1:1 decomp gBattle_BG0_Y.
  await loadBattleTextbox();
  // 1:1 LoadBattleMenuWindowGfx: user frame (optionsWindowFrameType → (type+1).png)
  // → tiles 0x12/0x22 + palette slot 1. The menu/move boxes of the textbox graphic
  // reference these tiles for their border. Default type 0 = simple.
  await loadBattleStdFrame();
  // Menu/move text palette (= gBattleWindowTextPalette → BG_PLTT_ID(5), 1:1 decomp
  // LoadBattleMenuWindowGfx ll.407). The ACTION_MENU/MOVE_* windows (paletteNum=5)
  // use it for fg=DYN_4/bg=DYN_5/shadow=DYN_6.
  const textPal5 = await loadGbaPal(`${'/decomp/em/battle_interface'}/text.pal`);
  LoadPalette(textPal5, 5 * 16, 32);
  // 1:1 decomp gPPTextPalette (text_pp.pal): preloaded for
  // SetPpNumbersPaletteInMoveSelection (recolours slot 5 entries 11/12 according to PP).
  _gPPTextPalette = await loadGbaPal(`${'/decomp/em/battle_interface'}/text_pp.pal`);
  // BG3 terrain.
  await drawMainBattleBackground(env);
}

// ════════════════════════════════════════════════════════════════════════════
// STRICT 1:1 PORT — CB2_InitBattleInternal video (full battle windowing)
// ════════════════════════════════════════════════════════════════════════════
// These functions will eventually replace the ad-hoc path above (configureBattleBgs
// BG3-only + loadBattleStdFrame hack). They follow the decomp EXACTLY
// `src/battle_bg.c`. Wired by battle-flow.ts (see battleInitVideo1to1).

/** 1:1 decomp `const struct BgTemplate gBattleBgTemplates[]` (battle_bg.c:123-161).
 *  BG0 screenSize=2 (= 32×64 tiles): it is THIS 64-tall that allows the scroll
 *  gBattle_BG0_Y (MSG top=15 / ACTION top=35 / MOVE top=55). */
export const gBattleBgTemplates: BgTemplate[] = [
  { bg: 0, charBaseIndex: 0, mapBaseIndex: 24, screenSize: 2, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 1, charBaseIndex: 1, mapBaseIndex: 28, screenSize: 2, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 2, charBaseIndex: 1, mapBaseIndex: 30, screenSize: 1, paletteMode: 0, priority: 1, baseTile: 0 },
  { bg: 3, charBaseIndex: 2, mapBaseIndex: 26, screenSize: 1, paletteMode: 0, priority: 3, baseTile: 0 },
];

/** 1:1 decomp `static const struct WindowTemplate sStandardBattleWindowTemplates[]`
 *  (pokeemerald/src/battle_bg.c:163-382). Index ==
 *  B_WIN_* 0..23 (designated initializers of the .c = B_WIN_* order), terminated by the
 *  DUMMY_WIN_TEMPLATE sentinel (1:1: InitWindows stops allocating at the first
 *  bg == 0xFF). baseBlock in decimal (144=0x90, 448=0x1C0, …). The allocated window ID
 *  == index B_WIN_*.
 *  Exported (static in the .c): Cmd_drawlvlupbox (battle_script_commands.ts) re-reads
 *  the B_WIN_LEVEL_UP_BOX template (adaptation batch 20).
 *
 *  ARCHITECTURE NOTE: the battle BG0 is screenSize=2 (32×64 tiles, see
 *  gBattleBgTemplates[0] above). MSG (top=15), ACTION_PROMPT/MENU (top=35),
 *  MOVE_* (top=55/57) are at different Ys in this 64-tall tilemap;
 *  `gBattle_BG0_Y` (battle_main.c:2091 SetGpuReg(REG_OFFSET_BG0VOFS)) scrolls
 *  0 / 160 / 320 px to reveal the wanted section at the same screen position.
 *  The RED dialog colour: gBattleWindowTextPalette (text.pal) at BG_PLTT_ID(5)
 *  (LoadBattleMenuWindowGfx below), idx 15 = red; B_WIN_MSG has
 *  fillValue=PIXEL_FILL(0xF) + bgColor=TEXT_DYNAMIC_COLOR_6=15 (see
 *  sTextOnWindowsInfo_Normal, battle_message.ts). */
export const sStandardBattleWindowTemplates: WindowTemplate[] = [
  { bg: 0, tilemapLeft: 2, tilemapTop: 15, width: 26, height: 4, paletteNum: 0, baseBlock: 144 },
  { bg: 0, tilemapLeft: 1, tilemapTop: 35, width: 14, height: 4, paletteNum: 0, baseBlock: 448 },
  { bg: 0, tilemapLeft: 17, tilemapTop: 35, width: 12, height: 4, paletteNum: 5, baseBlock: 400 },
  { bg: 0, tilemapLeft: 2, tilemapTop: 55, width: 8, height: 2, paletteNum: 5, baseBlock: 768 },
  { bg: 0, tilemapLeft: 11, tilemapTop: 55, width: 8, height: 2, paletteNum: 5, baseBlock: 784 },
  { bg: 0, tilemapLeft: 2, tilemapTop: 57, width: 8, height: 2, paletteNum: 5, baseBlock: 800 },
  { bg: 0, tilemapLeft: 11, tilemapTop: 57, width: 8, height: 2, paletteNum: 5, baseBlock: 816 },
  { bg: 0, tilemapLeft: 21, tilemapTop: 55, width: 4, height: 2, paletteNum: 5, baseBlock: 656 },
  { bg: 0, tilemapLeft: 21, tilemapTop: 57, width: 0, height: 0, paletteNum: 5, baseBlock: 664 },
  { bg: 0, tilemapLeft: 25, tilemapTop: 55, width: 4, height: 2, paletteNum: 5, baseBlock: 664 },
  { bg: 0, tilemapLeft: 21, tilemapTop: 57, width: 8, height: 2, paletteNum: 5, baseBlock: 672 },
  { bg: 0, tilemapLeft: 21, tilemapTop: 55, width: 8, height: 4, paletteNum: 5, baseBlock: 688 },
  { bg: 0, tilemapLeft: 26, tilemapTop: 9, width: 3, height: 4, paletteNum: 5, baseBlock: 256 },
  { bg: 1, tilemapLeft: 19, tilemapTop: 8, width: 10, height: 11, paletteNum: 5, baseBlock: 256 },
  { bg: 2, tilemapLeft: 18, tilemapTop: 0, width: 12, height: 3, paletteNum: 6, baseBlock: 366 },
  { bg: 1, tilemapLeft: 2, tilemapTop: 3, width: 6, height: 2, paletteNum: 5, baseBlock: 32 },
  { bg: 2, tilemapLeft: 2, tilemapTop: 3, width: 6, height: 2, paletteNum: 5, baseBlock: 64 },
  { bg: 1, tilemapLeft: 2, tilemapTop: 2, width: 6, height: 2, paletteNum: 5, baseBlock: 32 },
  { bg: 2, tilemapLeft: 2, tilemapTop: 2, width: 6, height: 2, paletteNum: 5, baseBlock: 64 },
  { bg: 1, tilemapLeft: 2, tilemapTop: 6, width: 6, height: 2, paletteNum: 5, baseBlock: 96 },
  { bg: 2, tilemapLeft: 2, tilemapTop: 6, width: 6, height: 2, paletteNum: 5, baseBlock: 128 },
  { bg: 0, tilemapLeft: 12, tilemapTop: 2, width: 6, height: 2, paletteNum: 0, baseBlock: 160 },
  { bg: 0, tilemapLeft: 4, tilemapTop: 2, width: 7, height: 2, paletteNum: 0, baseBlock: 160 },
  { bg: 0, tilemapLeft: 19, tilemapTop: 2, width: 7, height: 2, paletteNum: 0, baseBlock: 176 },
  DUMMY_WIN_TEMPLATE,
];

/** 1:1 decomp `const struct WindowTemplate *const gBattleWindowTemplates[]`
 *  (battle_bg.c:596-600): [B_WIN_TYPE_NORMAL] = sStandardBattleWindowTemplates,
 *  [B_WIN_TYPE_ARENA] = sBattleArenaWindowTemplates. Arena not ported (Battle
 *  Frontier out of scope) → only NORMAL is present. */
export const gBattleWindowTemplates: WindowTemplate[][] = [
  sStandardBattleWindowTemplates,
];

/** 1:1 decomp `BattleInitBgsAndWindows` (battle_bg.c:713-731) — NORMAL only
 *  (not BATTLE_TYPE_ARENA). THIS is what replaces the overworld windowing with
 *  the battle windowing: InitWindows(gBattleWindowTemplates[windowsType]) =
 *  FreeAllWindowBuffers + AddWindow for each template → window ID == B_WIN_*.
 *  Decomp: `InitWindows(gBattleWindowTemplates[gBattleScripting.windowsType])`;
 *  Arena not ported → windowsType = B_WIN_TYPE_NORMAL constant (avoids the edge
 *  battle_bg → engine/battle/state for an always-NORMAL field). */
export function BattleInitBgsAndWindows(): void {
  ResetBgsAndClearDma3BusyFlags(0);
  InitBgsFromTemplates(0, gBattleBgTemplates, gBattleBgTemplates.length);
  // gBattleScripting.windowsType = B_WIN_TYPE_NORMAL (wild/trainer battles).
  InitWindows(gBattleWindowTemplates[B_WIN_TYPE_NORMAL]);
  DeactivateAllTextPrinters();
}

/** 1:1 decomp `LoadBattleMenuWindowGfx` (battle_bg.c:744-758) — NORMAL only.
 *  ```c
 *  LoadUserWindowBorderGfx(2, 0x12, BG_PLTT_ID(1));
 *  LoadUserWindowBorderGfx(2, 0x22, BG_PLTT_ID(1));
 *  LoadCompressedPalette(gBattleWindowTextPalette, BG_PLTT_ID(5), PLTT_SIZE_4BPP);
 *  ```
 *  `LoadUserWindowBorderGfx(windowId, destOffset, palOffset)` (text_window.c:110)
 *  → `LoadWindowGfx(windowId, optionsWindowFrameType=0, destOffset, palOffset)`
 *  → `LoadBgTiles(GetWindowAttribute(windowId, WINDOW_BG), sWindowFrames[0].tiles,
 *     0x120, destOffset)` + `LoadPalette(sWindowFrames[0].pal, palOffset, 32)`.
 *  sWindowFrames[0] = {gTextWindowFrame1_Gfx, gTextWindowFrame1_Pal} =
 *  graphics/text_window/1.png (.4bpp = 9 tiles = 0x120 bytes, .gbapal = 16). */
export async function LoadBattleMenuWindowGfx(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 LoadUserWindowBorderGfx: the frame is the one CHOSEN BY THE USER
  // (gSaveBlock2Ptr->optionsWindowFrameType, OPTIONS > WINDOW FRAME TYPE N) —
  // sWindowFrames[type] = (type+1).png. The old hardcoded '1.png' ignored the
  // choice (user bug "I use style 3 with the pokéballs"); the duplicate
  // loadBattleStdFrame (:416) already did the correct calculation.
  const frameType = ((gSaveBlock2Ptr.optionsWindowFrameType ?? 0) % 20 + 20) % 20;
  const frame = await loadIndexedPngStrict(`/decomp/em/ui/text_window/${frameType + 1}.png`, 4);
  // GetWindowAttribute(B_WIN_ACTION_MENU=2, WINDOW_BG) = bg 0 (template NORMAL).
  const bg = GetWindowAttribute(B_WIN_ACTION_MENU, WINDOW_BG);
  // LoadUserWindowBorderGfx(2, 0x12, BG_PLTT_ID(1)) — frame tiles → BG0 @ tile 0x12.
  LoadBgTiles(bg, frame.charData.subarray(0, 0x120), 0x120, 0x12);
  // LoadUserWindowBorderGfx(2, 0x22, BG_PLTT_ID(1)) — copy @ tile 0x22.
  LoadBgTiles(bg, frame.charData.subarray(0, 0x120), 0x120, 0x22);
  // LoadPalette(gTextWindowFrame1_Pal, BG_PLTT_ID(1)=16, PLTT_SIZE_4BPP=32).
  LoadPalette(frame.palette, 1 * 16, 32);
  // LoadCompressedPalette(gBattleWindowTextPalette = text.pal, BG_PLTT_ID(5)=80,
  // PLTT_SIZE_4BPP=32) — idx 15 = ACTION/MOVE menu colours (paletteNum=5).
  const textPal = await loadGbaPal('/decomp/em/battle_interface/text.pal');
  LoadPalette(textPal, 5 * 16, 32);
  // 1:1 decomp: `gPPTextPalette` (graphics/battle_interface/text_pp.pal) is a
  // ROM const ALWAYS available, read by SetPpNumbersPaletteInMoveSelection to
  // dynamically recolour palette 5 entries 11/12 (fg/shadow of the PP digits)
  // according to the PP ratio of the move under the cursor. We materialise it HERE because it is the
  // palette setup of the move menu (text.pal just above) and PATH L goes through
  // LoadBattleMenuWindowGfx. WITHOUT this preload, _gPPTextPalette stayed null on
  // path L → SetPpNumbersPaletteInMoveSelection no-op (early return) → the PP kept
  // the base text.pal colour (shadow idx11=131,131,131 instead of the status colour)
  // = "PP colour wrong" reported by the user. Path V already loads it on its side
  // (loadBattleTextboxAndBackground), so there is no conflicting double use.
  _gPPTextPalette = await loadGbaPal('/decomp/em/battle_interface/text_pp.pal');
}

/** 1:1 decomp `LoadBattleTextboxAndBackground` (battle_bg.c:859-867) — strict.
 *  ```c
 *  LZDecompressVram(gBattleTextboxTiles, BG_CHAR_ADDR(0));
 *  CopyToBgTilemapBuffer(0, gBattleTextboxTilemap, 0, 0);
 *  CopyBgTilemapBufferToVram(0);
 *  LoadCompressedPalette(gBattleTextboxPalette, BG_PLTT_ID(0), 2*PLTT_SIZE_4BPP);
 *  LoadBattleMenuWindowGfx();
 *  DrawMainBattleBackground();
 *  ```
 *  `loadBattleTextbox()` already does the first 4 lines (tiles BG_CHAR_ADDR(0)
 *  + tilemap BG0 + textbox_0/1.pal → slots 0/1). */
export async function loadBattleTextboxAndBackground1to1(
  env: number = BATTLE_ENVIRONMENT_GRASS,
): Promise<void> {
  _lastBattleEnv = env;
  markBgCopyStarted();
  try {
    await loadBattleTextbox();
    await LoadBattleMenuWindowGfx();
    await drawMainBattleBackground(env);
  } finally {
    markBgCopyDone();
  }
}

// `IsDma3ManagerBusyWithBgCopy` + the "bg copies in flight" counter are relocated
// into the mirror `dma3_manager.ts` (decomp bg.c:440; our "copies" = ASYNC loads of
// tiles/tilemap/palettes at boot, fire-and-forget from CB2_InitBattleInternal →
// case 0 of CB2_HandleStartBattle must wait for them to finish). 1:1 re-export for the
// existing importers (pokenav_*, battle_main, battle_script_commands, PSS…); the
// final redirection of their imports to './dma3_manager' = a later batch. Path
// V increments the counter via markBgCopyStarted/markBgCopyDone above.
export { IsDma3ManagerBusyWithBgCopy } from './dma3_manager';

/** Last environment passed to loadBattleTextboxAndBackground1to1 (= the
 *  gBattleEnvironment of the current battle). For mid-battle reloads
 *  (Cmd_displaydexinfo case 3: the backdrop must stay the same). */
let _lastBattleEnv = BATTLE_ENVIRONMENT_GRASS;
export function getLastBattleEnvironment(): number { return _lastBattleEnv; }

/** 1:1 decomp video portion of `CB2_InitBattleInternal` (battle_main.c:619+):
 *  `CpuFill32(0, VRAM, VRAM_SIZE)` → `InitBattleBgsVideo` (=
 *  `BattleInitBgsAndWindows`) → `LoadBattleTextboxAndBackground`.
 *  CRUCIAL order: BattleInitBgsAndWindows BEFORE LoadBattleTextboxAndBackground
 *  (LoadBattleMenuWindowGfx calls GetWindowAttribute → windows must exist). */
export async function battleInitVideo1to1(
  env: number = BATTLE_ENVIRONMENT_GRASS,
): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.vram.fill(0);              // CpuFill32(0, VRAM, VRAM_SIZE)
  BattleInitBgsAndWindows();        // InitBattleBgsVideo → BattleInitBgsAndWindows
  await loadBattleTextboxAndBackground1to1(env);
}
