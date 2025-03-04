/**
 * city_map_tilemaps.ts — 1:1 mirror of decomp `src/data/region_map/city_map_tilemaps.h`
 * (#include of pokenav_region_map.c:83): the 22 10×10 tilemaps of the city maps
 * of the PokéNav zoom (`gPokenavCityMap_*`).
 *
 * ENGINE ADAPTATION (asset pipeline — precedent pokenav_main_menu.ts
 * `_pokenavLoadHeaderGraphics` + pokenav_match_call_gfx.ts `_loadMatchCallUiGfx`):
 * the ROM INCBINs the LZ blobs (`.bin.lz`), which the in-game code decompresses with
 * LZ77UnCompWram; on the web, the `.bin` files served from
 * public/decomp/em/pokenav/region_map/city_maps/ are the DECOMPRESSED sources
 * (200 bytes = 100 u16 entries = 10×10), loaded async by PrefetchCityMapTilemaps()
 * (called at the PokéNav prefetch). The readers (LoopedTask_DecompressCityMaps) read
 * the LIVE value via city_map_entries.ts.
 */
import { loadTilemapBin } from '../../../harness/gba/png-loader';

// ─── 1:1 order of the .h (city_map_tilemaps.h:1-22) ────────────────────────
export let gPokenavCityMap_Lavaridge_0: Uint16Array | null = null;
export let gPokenavCityMap_Fallarbor_0: Uint16Array | null = null;
export let gPokenavCityMap_Fortree_0: Uint16Array | null = null;
export let gPokenavCityMap_Slateport_0: Uint16Array | null = null;
export let gPokenavCityMap_Slateport_1: Uint16Array | null = null;
export let gPokenavCityMap_Rustboro_0: Uint16Array | null = null;
export let gPokenavCityMap_Rustboro_1: Uint16Array | null = null;
export let gPokenavCityMap_Pacifidlog_0: Uint16Array | null = null;
export let gPokenavCityMap_Mauville_1: Uint16Array | null = null;
export let gPokenavCityMap_Mauville_0: Uint16Array | null = null;
export let gPokenavCityMap_Oldale_0: Uint16Array | null = null;
export let gPokenavCityMap_Lilycove_1: Uint16Array | null = null;
export let gPokenavCityMap_Lilycove_0: Uint16Array | null = null;
export let gPokenavCityMap_Littleroot_0: Uint16Array | null = null;
export let gPokenavCityMap_Dewford_0: Uint16Array | null = null;
export let gPokenavCityMap_Sootopolis_0: Uint16Array | null = null;
export let gPokenavCityMap_EverGrande_0: Uint16Array | null = null;
export let gPokenavCityMap_EverGrande_1: Uint16Array | null = null;
export let gPokenavCityMap_Verdanturf_0: Uint16Array | null = null;
export let gPokenavCityMap_Mossdeep_1: Uint16Array | null = null;
export let gPokenavCityMap_Mossdeep_0: Uint16Array | null = null;
export let gPokenavCityMap_Petalburg_0: Uint16Array | null = null;

let _state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';

/** true when the 22 tilemaps are loaded. */
export function CityMapTilemapsReady(): boolean {
  return _state === 'ready';
}

/** Preloads the 22 tilemaps (idempotent). Gate on the reader side: the entries of
 *  sPokenavCityMaps stay `tilemap: null` until the fetch has finished — the
 *  LZ77UnCompWram adapter of pokenav_region_map SCREAMS if null (Rule 3). */
export function PrefetchCityMapTilemaps(): void {
  if (_state !== 'idle') return;
  _state = 'loading';
  const base = '/decomp/em/pokenav/region_map/city_maps';
  void (async () => {
    try {
      [
        gPokenavCityMap_Lavaridge_0, gPokenavCityMap_Fallarbor_0, gPokenavCityMap_Fortree_0,
        gPokenavCityMap_Slateport_0, gPokenavCityMap_Slateport_1,
        gPokenavCityMap_Rustboro_0, gPokenavCityMap_Rustboro_1,
        gPokenavCityMap_Pacifidlog_0,
        gPokenavCityMap_Mauville_1, gPokenavCityMap_Mauville_0,
        gPokenavCityMap_Oldale_0,
        gPokenavCityMap_Lilycove_1, gPokenavCityMap_Lilycove_0,
        gPokenavCityMap_Littleroot_0, gPokenavCityMap_Dewford_0, gPokenavCityMap_Sootopolis_0,
        gPokenavCityMap_EverGrande_0, gPokenavCityMap_EverGrande_1,
        gPokenavCityMap_Verdanturf_0,
        gPokenavCityMap_Mossdeep_1, gPokenavCityMap_Mossdeep_0,
        gPokenavCityMap_Petalburg_0,
      ] = await Promise.all([
        loadTilemapBin(`${base}/lavaridge_0.bin`), loadTilemapBin(`${base}/fallarbor_0.bin`), loadTilemapBin(`${base}/fortree_0.bin`),
        loadTilemapBin(`${base}/slateport_0.bin`), loadTilemapBin(`${base}/slateport_1.bin`),
        loadTilemapBin(`${base}/rustboro_0.bin`), loadTilemapBin(`${base}/rustboro_1.bin`),
        loadTilemapBin(`${base}/pacifidlog_0.bin`),
        loadTilemapBin(`${base}/mauville_1.bin`), loadTilemapBin(`${base}/mauville_0.bin`),
        loadTilemapBin(`${base}/oldale_0.bin`),
        loadTilemapBin(`${base}/lilycove_1.bin`), loadTilemapBin(`${base}/lilycove_0.bin`),
        loadTilemapBin(`${base}/littleroot_0.bin`), loadTilemapBin(`${base}/dewford_0.bin`), loadTilemapBin(`${base}/sootopolis_0.bin`),
        loadTilemapBin(`${base}/ever_grande_0.bin`), loadTilemapBin(`${base}/ever_grande_1.bin`),
        loadTilemapBin(`${base}/verdanturf_0.bin`),
        loadTilemapBin(`${base}/mossdeep_1.bin`), loadTilemapBin(`${base}/mossdeep_0.bin`),
        loadTilemapBin(`${base}/petalburg_0.bin`),
      ]);
      _state = 'ready';
    } catch (e) {
      _state = 'failed';
      console.error('[region-map city maps] loading tilemaps FAILED — the city maps of the zoom will be empty:', e);
    }
  })();
}
