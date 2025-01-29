/**
 * region-map-data.ts — 1:1 decomp data for the Hoenn map.
 *
 * Sources:
 *   - `data/region_map/region_map_layout.h` (= sRegionMap_MapSectionLayout 15×28)
 *   - `data/region_map/region_map_sections.json` (= gRegionMapEntries[])
 *     Emerald FR, exported by the decomp tools.
 *
 * Loaded async at boot via fetch JSON (= already copied into
 * `public/decomp/em/region_map/region_map_data.json`).
 */

export interface RegionMapEntry {
  /** Mapsec id constant (= MAPSEC_LITTLEROOT_TOWN, etc.). */
  id: string;
  /** Name to display (= official EN "LITTLEROOT TOWN", "ROUTE 101", etc.). */
  name: string;
  /** x position on the worldmap grid (= 0..27 = MAPCURSOR_X - MAPCURSOR_X_MIN). */
  x: number;
  /** y position (= 0..14 = MAPCURSOR_Y - MAPCURSOR_Y_MIN). */
  y: number;
  /** Width in tiles (= area of the mapsec on the worldmap). */
  width: number;
  /** Height in tiles. */
  height: number;
}

/** sRegionMap_MapSectionLayout[MAP_HEIGHT=15][MAP_WIDTH=28] decomp.
 *  Each cell = mapsec id at that position on the worldmap. The cursor
 *  moves tile by tile, and the mapsec id determines the displayed name. */
export type RegionMapLayout = ReadonlyArray<ReadonlyArray<string>>;

/** gRegionMapEntries[] decomp. Indexed by mapsec id (= string). */
export type RegionMapEntries = ReadonlyMap<string, RegionMapEntry>;

interface RawData {
  entries: RegionMapEntry[];
  layout: string[][];
}

let _entries: RegionMapEntries | null = null;
let _layout: RegionMapLayout | null = null;
let _loadPromise: Promise<void> | null = null;

/** Loads the JSON once (= module-level cache). Call BEFORE InitRegionMap. */
export async function preloadRegionMapData(): Promise<void> {
  if (_entries && _layout) return;
  if (_loadPromise) return _loadPromise;
  _loadPromise = (async () => {
    const res = await fetch('/decomp/em/region_map/region_map_data.json');
    if (!res.ok) throw new Error(`region_map_data.json fetch failed: ${res.status}`);
    const raw = await res.json() as RawData;
    const map = new Map<string, RegionMapEntry>();
    for (const e of raw.entries) map.set(e.id, e);
    _entries = map;
    _layout = raw.layout.map(row => Object.freeze(row.slice()));
    console.log(`[region-map-data] loaded: ${raw.entries.length} entries, ${raw.layout.length}×${raw.layout[0]?.length ?? 0} layout`);
  })();
  return _loadPromise;
}

/** Returns the map of the entries indexed by mapsec id. Throws if not preloaded. */
export function getRegionMapEntries(): RegionMapEntries {
  if (!_entries) throw new Error('region-map-data: not preloaded, call preloadRegionMapData() first');
  return _entries;
}

/** Returns the 15×28 layout (= mapsec id at each tile). Throws if not preloaded. */
export function getRegionMapLayout(): RegionMapLayout {
  if (!_layout) throw new Error('region-map-data: not preloaded, call preloadRegionMapData() first');
  return _layout;
}

/** 1:1 decomp `GetMapSecIdAt(x, y)` (region_map.c:957). Returns the mapsec id at
 *  the position (x, y) cursor coords (= MAPCURSOR_X_MIN..MAX, MAPCURSOR_Y_MIN..MAX).
 *  If out of range, returns 'MAPSEC_NONE'. */
export function GetMapSecIdAt(x: number, y: number): string {
  if (!_layout) return 'MAPSEC_NONE';
  // Constants 1:1 decomp region_map.c:43-46
  const MAPCURSOR_X_MIN = 1;
  const MAPCURSOR_Y_MIN = 2;
  const MAP_WIDTH = 28;
  const MAP_HEIGHT = 15;
  const MAPCURSOR_X_MAX = MAPCURSOR_X_MIN + MAP_WIDTH - 1;
  const MAPCURSOR_Y_MAX = MAPCURSOR_Y_MIN + MAP_HEIGHT - 1;
  if (y < MAPCURSOR_Y_MIN || y > MAPCURSOR_Y_MAX || x < MAPCURSOR_X_MIN || x > MAPCURSOR_X_MAX) {
    return 'MAPSEC_NONE';
  }
  const row = y - MAPCURSOR_Y_MIN;
  const col = x - MAPCURSOR_X_MIN;
  return _layout[row]?.[col] ?? 'MAPSEC_NONE';
}

/** 1:1 decomp `GetMapName(dest, regionMapId, padLength)` (region_map.c:1568).
 *  Returns the mapsec's name (= from gRegionMapEntries[mapSecId].name) or
 *  a string of pad chars if invalid. */
export function GetMapName(regionMapId: string): string {
  if (!_entries) return '';
  const e = _entries.get(regionMapId);
  return e ? e.name : '';
}

// ─── MapsecType (= 1:1 decomp region_map.c:1175-1220 GetMapsecType) ─────────

/** 1:1 decomp `enum MapsecType` (region_map.h):
 *    MAPSECTYPE_NONE         = 0  (= no name window)
 *    MAPSECTYPE_ROUTE        = 1  (= route or cave default)
 *    MAPSECTYPE_CITY_CANFLY  = 2  (= city + visited → flight available)
 *    MAPSECTYPE_CITY_CANTFLY = 3  (= city + never visited)
 *    MAPSECTYPE_BATTLE_FRONTIER = 4 */
export const MAPSECTYPE_NONE = 0;
export const MAPSECTYPE_ROUTE = 1;
export const MAPSECTYPE_CITY_CANFLY = 2;
export const MAPSECTYPE_CITY_CANTFLY = 3;
export const MAPSECTYPE_BATTLE_FRONTIER = 4;

/** Map of the CITY/TOWN mapsecs to their matching visit flag (= 1:1 decomp
 *  region_map.c:1175-1212 switch case `FLAG_VISITED_*`). */
const CITY_VISIT_FLAGS: Record<string, string> = {
  MAPSEC_LITTLEROOT_TOWN:   'FLAG_VISITED_LITTLEROOT_TOWN',
  MAPSEC_OLDALE_TOWN:       'FLAG_VISITED_OLDALE_TOWN',
  MAPSEC_DEWFORD_TOWN:      'FLAG_VISITED_DEWFORD_TOWN',
  MAPSEC_LAVARIDGE_TOWN:    'FLAG_VISITED_LAVARIDGE_TOWN',
  MAPSEC_FALLARBOR_TOWN:    'FLAG_VISITED_FALLARBOR_TOWN',
  MAPSEC_VERDANTURF_TOWN:   'FLAG_VISITED_VERDANTURF_TOWN',
  MAPSEC_PACIFIDLOG_TOWN:   'FLAG_VISITED_PACIFIDLOG_TOWN',
  MAPSEC_PETALBURG_CITY:    'FLAG_VISITED_PETALBURG_CITY',
  MAPSEC_SLATEPORT_CITY:    'FLAG_VISITED_SLATEPORT_CITY',
  MAPSEC_MAUVILLE_CITY:     'FLAG_VISITED_MAUVILLE_CITY',
  MAPSEC_RUSTBORO_CITY:     'FLAG_VISITED_RUSTBORO_CITY',
  MAPSEC_FORTREE_CITY:      'FLAG_VISITED_FORTREE_CITY',
  MAPSEC_LILYCOVE_CITY:     'FLAG_VISITED_LILYCOVE_CITY',
  MAPSEC_MOSSDEEP_CITY:     'FLAG_VISITED_MOSSDEEP_CITY',
  MAPSEC_SOOTOPOLIS_CITY:   'FLAG_VISITED_SOOTOPOLIS_CITY',
  MAPSEC_EVER_GRANDE_CITY:  'FLAG_VISITED_EVER_GRANDE_CITY',
};

/** 1:1 decomp `GetMapsecType(mapSecId)` (region_map.c:1175-1220). Returns
 *  the type of the current mapsec: NONE if invalid, CITY_CANFLY/CANTFLY for
 *  cities by visit flag, BATTLE_FRONTIER for a special mapsec, otherwise ROUTE.
 *
 *  @param flagGetter callback for FlagGet (= injection to avoid a dep cycle
 *                    on game-state.ts). Typical: `(f) => gameState.hasFlag(f)`. */
export function GetMapsecType(mapSecId: string, flagGetter: (flag: string) => boolean): number {
  if (mapSecId === 'MAPSEC_NONE' || !mapSecId) return MAPSECTYPE_NONE;
  // Cities: check FLAG_VISITED_*.
  const visitFlag = CITY_VISIT_FLAGS[mapSecId];
  if (visitFlag) {
    return flagGetter(visitFlag) ? MAPSECTYPE_CITY_CANFLY : MAPSECTYPE_CITY_CANTFLY;
  }
  // Battle Frontier: check FLAG_LANDMARK_BATTLE_FRONTIER.
  if (mapSecId === 'MAPSEC_BATTLE_FRONTIER') {
    return flagGetter('FLAG_LANDMARK_BATTLE_FRONTIER') ? MAPSECTYPE_BATTLE_FRONTIER : MAPSECTYPE_NONE;
  }
  // Southern Island: check FLAG_LANDMARK_SOUTHERN_ISLAND.
  if (mapSecId === 'MAPSEC_SOUTHERN_ISLAND') {
    return flagGetter('FLAG_LANDMARK_SOUTHERN_ISLAND') ? MAPSECTYPE_ROUTE : MAPSECTYPE_NONE;
  }
  return MAPSECTYPE_ROUTE;
}

// ─── CorrectSpecialMapSecId (= 1:1 decomp region_map.c:1227-1246) ───────────

/** 1:1 decomp `sRegionMap_SpecialPlaceLocations[][2]` (region_map.c:133-163).
 *  Maps the special mapsecs (= UNDERWATER, AQUA_HIDEOUT, PETALBURG_WOODS, etc.)
 *  to their parent mapsec displayed on the worldmap. */
const SPECIAL_PLACE_LOCATIONS: Record<string, string> = {
  MAPSEC_UNDERWATER_105:           'MAPSEC_ROUTE_105',
  MAPSEC_UNDERWATER_124:           'MAPSEC_ROUTE_124',
  // Repo preprocessor policy: vanilla (BUGFIX ABSENT) → UNDERWATER_125 points to ROUTE_129
  // (ROM bug kept 1:1, aligned with region_map.ts:412 — consolidation item 3).
  MAPSEC_UNDERWATER_125:           'MAPSEC_ROUTE_129',
  MAPSEC_UNDERWATER_126:           'MAPSEC_ROUTE_126',
  MAPSEC_UNDERWATER_127:           'MAPSEC_ROUTE_127',
  MAPSEC_UNDERWATER_128:           'MAPSEC_ROUTE_128',
  MAPSEC_UNDERWATER_129:           'MAPSEC_ROUTE_129',
  MAPSEC_UNDERWATER_SOOTOPOLIS:    'MAPSEC_SOOTOPOLIS_CITY',
  MAPSEC_UNDERWATER_SEAFLOOR_CAVERN: 'MAPSEC_ROUTE_128',
  MAPSEC_AQUA_HIDEOUT:             'MAPSEC_LILYCOVE_CITY',
  MAPSEC_AQUA_HIDEOUT_OLD:         'MAPSEC_LILYCOVE_CITY',
  MAPSEC_MAGMA_HIDEOUT:            'MAPSEC_ROUTE_112',
  MAPSEC_UNDERWATER_SEALED_CHAMBER: 'MAPSEC_ROUTE_134',
  MAPSEC_PETALBURG_WOODS:          'MAPSEC_ROUTE_104',
  MAPSEC_JAGGED_PASS:              'MAPSEC_ROUTE_112',
  MAPSEC_MT_PYRE:                  'MAPSEC_ROUTE_122',
  MAPSEC_SKY_PILLAR:               'MAPSEC_ROUTE_131',
  MAPSEC_MIRAGE_TOWER:             'MAPSEC_ROUTE_111',
  MAPSEC_TRAINER_HILL:             'MAPSEC_ROUTE_111',
  MAPSEC_DESERT_UNDERPASS:         'MAPSEC_ROUTE_114',
  MAPSEC_ALTERING_CAVE:            'MAPSEC_ROUTE_103',
  MAPSEC_ARTISAN_CAVE:             'MAPSEC_ROUTE_103',
  MAPSEC_ABANDONED_SHIP:           'MAPSEC_ROUTE_108',
};

/** 1:1 decomp `CorrectSpecialMapSecId_Internal(mapSecId)` (region_map.c:1227-1246).
 *  Converts the special mapsecs (= underwater, hideouts, etc.) to their
 *  parent displayed on the worldmap. Skips the marine cave ids (= handled via
 *  GetTerraOrMarineCaveMapSecId, which depends on VAR_ABNORMAL_WEATHER_LOCATION,
 *  not ported for the demo). */
export function CorrectSpecialMapSecId(mapSecId: string): string {
  return SPECIAL_PLACE_LOCATIONS[mapSecId] ?? mapSecId;
}

// ─── GetPositionOfCursorWithinMapSec (= 1:1 decomp region_map.c:1294-1340) ──

/** 1:1 decomp `GetPositionOfCursorWithinMapSec(void)` (region_map.c:1294).
 *  Counts the tiles in the same mapsec to the left of the cursor (= going
 *  back up the rows as needed). Used to disambiguate multi-tile mapsecs
 *  such as "ROUTE 116 (NORTH/SOUTH)" by displaying `mapSecName + (posWithinMapSec).
 *
 *  For the demo, we just return 0 (= no disambig index displayed). The
 *  field_region_map.c just uses the mapsec name without an index, so 1:1 OK. */
export function GetPositionOfCursorWithinMapSec(_cursorX: number, _cursorY: number, _mapSecId: string): number {
  return 0;
}
