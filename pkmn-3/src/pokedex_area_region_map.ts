/**
 * pokedex_area_region_map.ts — 1:1 mirror of `src/pokedex_area_region_map.c` (69 lines).
 *
 * Shows the Hoenn map (8bpp version dedicated to the Pokédex) on the template's BG
 * (BG3, charBase 3, paletteMode 256 colors, BG palette 7).
 * Assets: graphics/pokedex/region_map.{png,bin,pal} → public/decomp/em/pokedex/
 * (indexed 8bpp PNG: the pixels reference the ABSOLUTE indexes 112..159 = palette
 * 7 — verified by probe, consistent with the C's CpuCopy32 to BG_PLTT_ID(7)).
 * The affine mode (mode != 0) is never reached in play (the C only passes 0).
 *
 * Asynchronous loading (the C decompresses into VRAM via deferred DMA, hence its
 * TryShowPokedexAreaMap which polls FreeTempTileDataBuffersIfPossible — our exact
 * equivalent: poll "assets arrived").
 */
import { getRuntime } from '../harness/runtime/decomp-globals';
import { loadTileBin, loadTilemapBin, loadGbaPal } from '../harness/gba/png-loader';
import { BG_PLTT_ID } from '../harness/runtime/decomp-runtime';
import { ShowBg } from './window';

export interface PokedexAreaMapTemplate {
  bg: number;
  offset: number;
  mode: number;
  unk: number;
}

let sPokedexAreaMapBgNum: number | null = null;
let _gfxReady = false;
let _assets: { tiles: Uint8Array; tilemap: Uint16Array; pal: Uint16Array } | null = null;

/** 1:1 `void LoadPokedexAreaMapGfx(const struct PokedexAreaMapTemplate *template)`
 *  (pokedex_area_region_map.c:17) — mode 0: text BG 8bpp. */
export function LoadPokedexAreaMapGfx(template: PokedexAreaMapTemplate): void {
  const rt = getRuntime();
  if (!rt) return;
  const bg = rt.gba.bg(template.bg as 0 | 1 | 2 | 3);
  // SetBgAttribute(bg, BG_ATTR_METRIC, 0) — text BG (already the case).
  // SetBgAttribute(bg, BG_ATTR_PALETTEMODE, 1) — 8bpp.
  bg.config.paletteMode = 1;
  _gfxReady = false;
  void (async () => {
    const [tiles, tilemap, pal] = await Promise.all([
      loadTileBin('/decomp/em/pokedex/region_map.png', 8),
      loadTilemapBin('/decomp/em/pokedex/region_map.bin'),
      loadGbaPal('/decomp/em/pokedex/region_map.pal'),
    ]);
    _assets = { tiles, tilemap, pal };
    // DecompressAndCopyTileDataToVram(bg, gfx) → tiles 8bpp at the BG's charBase.
    rt.gba.vram.set(tiles, (bg.config.charBaseIndex & 3) * 0x4000);
    // ... (tilemap, mode 1) → the BG's tilemap buffer (AddValToTilemapBuffer offset 0 = no-op).
    bg.tilemap.set(tilemap.subarray(0, bg.tilemap.length));
    // CpuCopy32(sPokedexAreaMap_Pal, &gPlttBufferUnfaded[BG_PLTT_ID(7)]) — 48 colors,
    // UNFADED ONLY: the screen is black (after fade-out) and the map must only appear
    // at fade-in — LoadPalette (both buffers) made it visible early (A/B).
    rt.gPlttBufferUnfaded.cpuCopy16(pal, 0, BG_PLTT_ID(7), pal.length);
    _gfxReady = true;
  })();
  // ChangeBgX/Y(bg, 0, SET).
  rt.SetGpuReg(0x1c /* BG3HOFS — template.bg=3 in practice */, 0);
  rt.SetGpuReg(0x1e /* BG3VOFS */, 0);
  sPokedexAreaMapBgNum = template.bg;
}

/** 1:1 `bool32 TryShowPokedexAreaMap(void)` (pokedex_area_region_map.c:49) :
 *  TRUE = still loading (the caller re-ticks), FALSE = shown. */
export function TryShowPokedexAreaMap(): boolean {
  if (!_gfxReady) return true;
  if (sPokedexAreaMapBgNum !== null) ShowBg(sPokedexAreaMapBgNum);
  return false;
}

/** 1:1 `void FreePokedexAreaMapBgNum(void)`. */
export function FreePokedexAreaMapBgNum(): void {
  sPokedexAreaMapBgNum = null;
  _assets = null;
  _gfxReady = false;
}

/** 1:1 `void PokedexAreaMapChangeBgY(u32 move)` : ChangeBgY(bg, move*0x100, SET)
 *  = the BG's VOFS in pixels (Q8 → px). */
export function PokedexAreaMapChangeBgY(move: number): void {
  const rt = getRuntime();
  if (!rt || sPokedexAreaMapBgNum === null) return;
  const VOFS_BY_BG = [0x12, 0x16, 0x1a, 0x1e];
  rt.SetGpuReg(VOFS_BY_BG[sPokedexAreaMapBgNum], move & 0xffff);
}
