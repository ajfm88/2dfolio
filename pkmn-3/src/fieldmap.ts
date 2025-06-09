/**
 * fieldmap.ts — 1:1 mirror of decomp `src/fieldmap.c` (overworld map engine).
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/fieldmap.c` (= InitMap,
 *     InitMapFromSavedGame, MapGridGet* + MapGridSet*, SaveMapView,
 *     LoadSavedMapView, MoveMapViewToBackup, GetMapBorderIdAt,
 *     GetPostCameraMoveMapBorderId,
 *     CanCameraMoveInDirection, SetPositionFromConnection, GetIncomingConnection,
 *     GetMapConnectionAtPos, SetCameraFocusCoords, CopyMapTilesetsToVram,
 *     LoadMapTilesetPalettes)
 *   - `refs/pokeemeraude/include/global.fieldmap.h` (= struct
 *     Tileset, MapLayout, MapHeader, MapEvents, masks/shifts)
 *   - `refs/pokeemeraude/include/fieldmap.h` (= constants
 *     NUM_TILES_*, NUM_PALS_*, MAP_OFFSET, MAX_MAP_DATA_SIZE)
 *
 * Decomp neighbours (= NOT here): the metatile RENDERING (DrawMetatile,
 * DrawWholeMapView, RedrawMapSlice*, DrawMetatileAt) is in `field-camera.ts`
 * (field_camera.c); `GetMapConnection(dir)` is in `game/overworld.ts`
 * (overworld.c:740).
 *
 * ── Deliberate DEVIATION (home-made async loading layer) ──
 * The decomp assumes the map data is already mapped in ROM (sync access). Our
 * port FETCHES the assets extracted by scripts/extract-decomp-all.mjs; this
 * async layer (loadTileset / loadLayout / loadMapHeader / loadMapByName) + the
 * scene integration hooks (setOnLoadMapScriptHook / setRedrawWholeMapViewHook)
 * have no decomp equivalent = home-made glue required (≈ the ROM mapping). Once
 * loadMapByName() resolves, InitMap + MapGridGet* run sync 1:1 strict.
 *
 * Data consumed:
 *   - `/decomp/em/maps/<MapName>.json`               — header + events
 *   - `/decomp/em/layouts-index.json`                — table layouts
 *   - `/decomp/em/layouts/<MapName>/{map,border}.bin` — blockdata u16
 *   - `/decomp/em/tilesets/{primary,secondary}/<name>/{tiles.png,metatiles.bin,
 *     metatile_attributes.bin,palettes/00.pal..15.pal}`
 *   - `/decomp/em/scripts/<MapName>.json`            — script + texts
 *
 * Binary file format (1:1 ROM):
 *   - map.bin / border.bin: u16 LE blocks (= u10 metatileId + u2 collision +
 *     u4 elevation, cf. MAPGRID_*_MASK).
 *   - metatiles.bin: 16 bytes per metatile = 8 u16 = 4 bottom BG tiles + 4 top.
 *     Each u16 BG tile = u10 tileNum + u1 hflip + u1 vflip + u4 paletteBank.
 *   - metatile_attributes.bin: 2 bytes per metatile = u8 behavior + u4 unused
 *     + u4 layerType (0=NORMAL, 1=COVERED, 2=SPLIT).
 *
 * VRAM layout (1:1 decomp fieldmap.c):
 *   - charBase 0: tileset tiles (= primary 0..511 then secondary 512..1023).
 *     Each tile = 32 bytes (4bpp 8x8). Total = 1024 × 32 = 32 KB.
 *   - mapBase BG1/BG2/BG3: 32x32 u16 tilemaps = 2 KB each (written by the rendering
 *     in field-camera.ts).
 *
 * Palette banks (1:1 decomp BG_PLTT_ID):
 *   - Banks 0-5: primary tileset palettes[0..5]
 *   - Banks 6-12: secondary tileset palettes[6..12]
 *   - Banks 13-15: reserved (text windows, sprite overflow, etc.)
 */
import { LoadBgTiles, LoadPalette } from '../harness/runtime/decomp-globals';
import { extractPngPlte, loadIndexedPngStrict } from '../harness/gba/png-loader';
import { setPrimaryTilesetAnimCallback, setSecondaryTilesetAnimCallback } from './tileset_anims';
import { GenerateBattlePyramidFloorLayout } from './battle_pyramid';
import { GenerateTrainerHillFloorLayout } from './trainer_hill';
// Step 5 SAVE-SYSTEM-1TO1: `gSaveBlock1Ptr->mapView` (= the ONLY u16[256] array
// used by SaveMapView/LoadSavedMapView/MoveMapViewToBackup; 1:1 decomp).
import { GetSaveBlock1 } from './save';
// OW workstream 1:1 — `gSaveBlock1Ptr->pos` (= Coords16, global.h:992) single source
// for camera focus + player logical position. Refactor: SaveMapView/MoveMapViewTo
// Backup/CameraMove 1:1 strict decomp reads/writes this pos instead of taking
// args (= eliminates the historical cam.x ≠ player.x desync).
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { DIR_TO_DX, DIR_TO_DY } from './event_object_movement';
import { BERRY_TREE_ID_BY_NAME } from '../include/constants/berry';
import {
  CONNECTION_DIVE, CONNECTION_EMERGE, CONNECTION_NONE, CONNECTION_INVALID,
} from '../include/constants/global';
import {
  MetatileBehavior_IsLongGrass_Duplicate,
  MetatileBehavior_IsLongGrassSouthEdge,
} from './metatile_behavior';
import {
  METATILE_General_Grass,
  METATILE_Fortree_LongGrass_Root,
  METATILE_Fortree_SecretBase_LongGrass_BottomLeft,
  METATILE_Fortree_SecretBase_LongGrass_BottomMid,
  METATILE_Fortree_SecretBase_LongGrass_BottomRight,
  METATILE_Fortree_SecretBase_LongGrass_TopLeft,
  METATILE_Fortree_SecretBase_LongGrass_TopMid,
  METATILE_Fortree_SecretBase_LongGrass_TopRight,
  METATILE_SecretBase_SandOrnament_Top,
  METATILE_SecretBase_SandOrnament_TopWall,
  METATILE_SecretBase_SandOrnament_Base1,
  METATILE_SecretBase_BreakableDoor_TopClosed,
  METATILE_SecretBase_BreakableDoor_BottomClosed,
} from '../include/constants/metatile_labels';

// ─── Hook registry RunOnLoadMapScript (HOISTED — anti-TDZ) ───────────────────
//
// Set by script-runtime.ts (which knows how to parse/run the map_scripts entries);
// map-loader avoids the direct import through this registry. ⚠️ MUST be declared HERE,
// before ANY other heavy import: step 5 SAVE-SYSTEM-1TO1 added imports
// (save-system, metatile-behavior-helpers) that change the init order of the cycle
// map-loader↔script-runtime; script-runtime calls `setOnLoadMapScriptHook`
// at its top level DURING the evaluation of map-loader. If the `let` were lower
// → ReferenceError TDZ « Cannot access '_runOnLoadMapScriptHook' before
// initialization » → the whole bundle crashes at boot. Hoisted = initialized early.
// ⚠️ `var` (NOT `let`) on purpose: ESM hoists `var` and initializes it to
// `undefined` AT THE START of the module's evaluation, BEFORE the import chain
// (which re-enters map-loader via the script-runtime/field-camera cycle and calls
// these setters at their top level) runs. With `let`, the binding stays in
// TDZ until its line has run → ReferenceError at boot (step 5 added
// imports that reorder the cycle). `var` = registry hook
// tolerant of cycles, 0 change in runtime behavior.
// eslint-disable-next-line no-var
var _runOnLoadMapScriptHook: (() => void) | null = null;
export function setOnLoadMapScriptHook(fn: () => void): void {
  _runOnLoadMapScriptHook = fn;
}

/** Phase 4.10 hook registry: triggers a BG redraw after
 *  `InitBackupMapLayoutConnections` has been re-run (= TransitionToConnection
 *  async retry). Hook set by field-camera.ts:696 at its top level → `var`
 *  hoisted (same anti-TDZ as above). */
// eslint-disable-next-line no-var
var _redrawWholeMapViewHook: (() => void) | null = null;
export function setRedrawWholeMapViewHook(fn: () => void): void {
  _redrawWholeMapViewHook = fn;
}

// ─── DEVTOOLS debug maps (outside 1:1; never armed in prod) ────────────────────
// MINIMAL hook point for the devtools test maps (MAP_DEBUG_*). The
// registry lives on the harness side (harness/devtools/debug-maps.ts) and writes NOTHING
// into public/decomp/em (game data untouched): it builds a MapHeader in
// memory from the EXISTING tilesets (loadTileset). The provider is armed
// only if the harness calls setDebugMapProvider (installDebugMaps) — in prod it
// stays null and this path is a total no-op. `var` hoisted = same anti-TDZ as
// the hooks above (the harness can arm it early).
// eslint-disable-next-line no-var
var _debugMapProvider: ((mapId: string) => Promise<MapHeader | null>) | null = null;
export function setDebugMapProvider(fn: ((mapId: string) => Promise<MapHeader | null>) | null): void {
  _debugMapProvider = fn;
}

// ─── Constants 1:1 decomp include/fieldmap.h ────────────────────────────────

export const NUM_TILES_IN_PRIMARY = 512;
export const NUM_TILES_TOTAL = 1024;
export const NUM_METATILES_IN_PRIMARY = 512;
export const NUM_METATILES_TOTAL = 1024;
export const NUM_PALS_IN_PRIMARY = 6;
export const NUM_PALS_TOTAL = 13;
export const MAX_MAP_DATA_SIZE = 10240;
export const NUM_TILES_PER_METATILE = 8;
export const MAP_OFFSET = 7;
export const MAP_OFFSET_W = MAP_OFFSET * 2 + 1; // 15
export const MAP_OFFSET_H = MAP_OFFSET * 2;     // 14

// ─── Constants 1:1 decomp include/global.fieldmap.h ────────────────────────

export const MAPGRID_METATILE_ID_MASK = 0x03FF;  // bits 0-9
export const MAPGRID_COLLISION_MASK   = 0x0C00;  // bits 10-11
export const MAPGRID_ELEVATION_MASK   = 0xF000;  // bits 12-15
export const MAPGRID_METATILE_ID_SHIFT = 0;
export const MAPGRID_COLLISION_SHIFT  = 10;
export const MAPGRID_ELEVATION_SHIFT  = 12;
export const MAPGRID_UNDEFINED  = MAPGRID_METATILE_ID_MASK;
export const MAPGRID_IMPASSABLE = MAPGRID_COLLISION_MASK;

export const METATILE_ATTR_BEHAVIOR_MASK = 0x00FF;  // bits 0-7
export const METATILE_ATTR_LAYER_MASK    = 0xF000;  // bits 12-15
export const METATILE_ATTR_BEHAVIOR_SHIFT = 0;
export const METATILE_ATTR_LAYER_SHIFT   = 12;

export const METATILE_LAYER_TYPE_NORMAL  = 0;
export const METATILE_LAYER_TYPE_COVERED = 1;
export const METATILE_LAYER_TYPE_SPLIT   = 2;

export const MB_INVALID = 0xFF;

// ─── Type definitions 1:1 decomp ────────────────────────────────────────────

/** 1:1 decomp `struct Tileset` (global.fieldmap.h:64-73). */
export interface Tileset {
  isCompressed: boolean;
  isSecondary: boolean;
  /** Tileset name (= normalized path, e.g. "general", "petalburg"). Non-decomp extension
   *  to allow routing of the animation callbacks. */
  name: string;
  /** Char data 4bpp packed (= 32 bytes per tile). For primary: 512 tiles
   *  = 16384 bytes. For secondary: 512 tiles = 16384 bytes. */
  tiles: Uint8Array;
  /** Palettes: array of 16 banks of 16 colors each (= 16 × 32 = 512 bytes per
   *  tileset). Decomp uses banks[0..5] primary + banks[6..12] secondary. */
  palettes: Uint16Array[];
  /** Metatiles: 8 u16 per metatile (= 4 bottom BG tiles + 4 top BG tiles).
   *  Each u16 = tileNum (10 bits) + hflip (1) + vflip (1) + palette (4). */
  metatiles: Uint16Array;
  /** Metatile attributes: u16 per metatile = behavior (8 bits) + layer (4 bits). */
  metatileAttributes: Uint16Array;
  /** Tileset animation callback (rare, not implemented for now). */
  callback: (() => void) | null;
}

/** 1:1 decomp `struct MapLayout` (global.fieldmap.h:75-83). */
export interface MapLayout {
  /** Layout ID (e.g. 'LAYOUT_LITTLEROOT_TOWN'). Our extension. */
  id: string;
  /** Width in metatiles (without border). */
  width: number;
  /** Height in metatiles (without border). */
  height: number;
  /** Border: 4 u16 (= 2x2 metatile pattern that repeats outside the map). */
  border: Uint16Array;
  /** Map data: width × height u16 (= MAPGRID format). */
  map: Uint16Array;
  primaryTileset: Tileset;
  secondaryTileset: Tileset;
}

/** 1:1 decomp `struct ObjectEventTemplate` (global.fieldmap.h:92-110). */
export interface ObjectEventTemplate {
  localId: number;
  /** Raw local_id from JSON (e.g. 'LOCALID_LITTLEROOT_MOM'). Empty string if no
   *  local_id specified in source map JSON. Used by the movement system to resolve
   *  applymovement LOCALID_X args to the right ObjectEvent. */
  localIdRaw: string;
  graphicsId: number;  // resolved from the OBJ_EVENT_GFX_* string
  graphicsIdRaw: string;
  kind: number;        // = 0 (OBJ_KIND_NORMAL)
  x: number;
  y: number;
  elevation: number;
  movementType: number;
  movementTypeRaw: string;
  movementRangeX: number;
  movementRangeY: number;
  trainerType: number;
  trainerRange_berryTreeId: number;
  /** Script symbol name (e.g. 'LittlerootTown_EventScript_Twin'). */
  script: string;
  /** Flag symbol name (e.g. 'FLAG_HIDE_LITTLEROOT_TOWN_FAT_MAN'). */
  flagId: string;
}

/** 1:1 decomp `struct WarpEvent` (global.fieldmap.h:112-119). */
export interface WarpEvent {
  x: number;
  y: number;
  elevation: number;
  warpId: number;
  destMap: string;     // e.g. 'MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_1F'
}

/** 1:1 decomp `struct CoordEvent` (global.fieldmap.h:121-128). */
export interface CoordEvent {
  x: number;
  y: number;
  elevation: number;
  trigger: string;     // e.g. 'VAR_LITTLEROOT_TOWN_STATE'
  index: number;       // var_value
  script: string;
}

/** 1:1 decomp `struct BgEvent` (global.fieldmap.h:130-143). */
export interface BgEvent {
  x: number;
  y: number;
  elevation: number;
  /** 'sign' / 'hidden_item' / 'secret_base'. */
  kind: string;
  playerFacingDir: string;
  script: string;
  /** 1:1 decomp BG_EVENT_HIDDEN_ITEM (packed bgUnion): name of the anti-re-pickup flag
   *  (= gSpecialVar_0x8004) + hidden item (= gSpecialVar_0x8005). Undefined if not hidden. */
  hiddenItemFlag?: string;
  hiddenItemId?: string;
}

/** 1:1 decomp `struct MapEvents` (global.fieldmap.h:145-155). */
export interface MapEvents {
  objectEvents: ObjectEventTemplate[];
  warps: WarpEvent[];
  coordEvents: CoordEvent[];
  bgEvents: BgEvent[];
}

/** 1:1 decomp `struct MapConnection` (global.fieldmap.h:157-163). */
export interface MapConnection {
  /** 1=south, 2=north, 3=west, 4=east, 5=dive, 6=emerge. */
  direction: number;
  directionRaw: string;
  offset: number;
  /** Destination map ID (e.g. 'MAP_ROUTE101'). */
  destMap: string;
}

/** 1:1 decomp `struct MapHeader` (global.fieldmap.h:171-191). */
export interface MapHeader {
  /** Map ID (e.g. 'MAP_LITTLEROOT_TOWN'). Our extension for debug. */
  id: string;
  mapLayout: MapLayout;
  events: MapEvents;
  /** Script symbol (e.g. 'LittlerootTown_MapScripts'). */
  mapScripts: string;
  connections: MapConnection[];
  /** BGM song id (e.g. 'MUS_LITTLEROOT'). */
  music: string;
  mapLayoutId: string;
  regionMapSectionId: string;
  cave: boolean;
  weather: string;
  mapType: string;
  allowCycling: boolean;
  allowEscaping: boolean;
  allowRunning: boolean;
  showMapName: boolean;
  battleType: string;
}

/** 1:1 decomp `struct BackupMapLayout` (global.fieldmap.h:85-90). */
export interface BackupMapLayout {
  width: number;
  height: number;
  /** u16 array of size MAX_MAP_DATA_SIZE (= 10240). Pointer-equivalent to
   *  sBackupMapData; we store the array directly. */
  map: Uint16Array;
}

/** 1:1 decomp `struct Camera` (global.fieldmap.h:364-369). */
export interface Camera {
  active: boolean;
  x: number;
  y: number;
}

// ─── Globals 1:1 decomp EWRAM ───────────────────────────────────────────────

/** 1:1 decomp `EWRAM_DATA static u16 sBackupMapData[MAX_MAP_DATA_SIZE]`
 *  (fieldmap.c:28). Pre-allocated once, reused at each InitMap. */
const sBackupMapData = new Uint16Array(MAX_MAP_DATA_SIZE);

/** 1:1 decomp `EWRAM_DATA struct MapHeader gMapHeader = {0}` (fieldmap.c:29).
 *  Set by loadMapByName() before the call to InitMap. */
export let gMapHeader: MapHeader | null = null;

/** 1:1 decomp `EWRAM_DATA struct Camera gCamera = {0}` (fieldmap.c:30). */
export const gCamera: Camera = { active: false, x: 0, y: 0 };

/** 1:1 decomp `COMMON_DATA struct BackupMapLayout gBackupMapLayout = {0}`
 *  (fieldmap.c:34). Backing storage for runtime map queries. */
export const gBackupMapLayout: BackupMapLayout = {
  width: 0,
  height: 0,
  map: sBackupMapData,
};

// ─── PACK / UNPACK helpers 1:1 decomp ───────────────────────────────────────

export const UNPACK_METATILE  = (data: number): number => (data & MAPGRID_METATILE_ID_MASK) >>> MAPGRID_METATILE_ID_SHIFT;
export const UNPACK_COLLISION = (data: number): number => (data & MAPGRID_COLLISION_MASK) >>> MAPGRID_COLLISION_SHIFT;
export const UNPACK_ELEVATION = (data: number): number => (data & MAPGRID_ELEVATION_MASK) >>> MAPGRID_ELEVATION_SHIFT;
export const UNPACK_BEHAVIOR  = (data: number): number => (data & METATILE_ATTR_BEHAVIOR_MASK) >>> METATILE_ATTR_BEHAVIOR_SHIFT;
export const UNPACK_LAYER_TYPE = (data: number): number => (data & METATILE_ATTR_LAYER_MASK) >>> METATILE_ATTR_LAYER_SHIFT;

// ─── Async loaders (= fetch + parse from /decomp/em/) ─────────────────────

const BASE = '/decomp/em';

/** Cache of tilesets already loaded (= once loaded, no more fetch). */
const tilesetCache = new Map<string, Tileset>();

/** Cache of layouts already loaded. */
const layoutCache = new Map<string, MapLayout>();

/** Cache of map headers. */
const mapHeaderCache = new Map<string, MapHeader>();

/** Converts `gTileset_Petalburg` → `petalburg` (= path filename). */
function tilesetGNameToPath(gname: string): string {
  return gname.replace(/^gTileset_/, '').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

/** Determines `primary/<dir>` or `secondary/<dir>` from the GF name.
 *  Canonical primary tilesets: `gTileset_General/Building/SecretBase`.
 *  All the others are secondary. */
function tilesetSubdir(gname: string): { sub: 'primary' | 'secondary'; dir: string } {
  const dir = tilesetGNameToPath(gname);
  const isPrimary = dir === 'general' || dir === 'building' || dir === 'secret_base';
  return { sub: isPrimary ? 'primary' : 'secondary', dir };
}

/** Parses a .pal file in JASC-PAL format (text, 16 colors RGB888 → RGB15).
 *  Format:
 *    Line 0: "JASC-PAL"
 *    Line 1: "0100"
 *    Line 2: N (= num colors, normally 16)
 *    Lines 3..N+2: "R G B" (decimal 0-255 each).
 *  Returns a Uint16Array of N colors RGB15. */
function parseJascPal(text: string): Uint16Array {
  const lines = text.split(/\r?\n/);
  if (lines[0] !== 'JASC-PAL') {
    throw new Error(`parseJascPal: not JASC-PAL header (got '${lines[0]}')`);
  }
  const n = parseInt(lines[2], 10);
  if (!Number.isFinite(n) || n < 1) {
    throw new Error(`parseJascPal: invalid color count '${lines[2]}'`);
  }
  const out = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const parts = lines[3 + i].trim().split(/\s+/);
    const r = parseInt(parts[0], 10);
    const g = parseInt(parts[1], 10);
    const b = parseInt(parts[2], 10);
    // RGB888 → RGB15 : take top 5 bits of each channel.
    out[i] = ((b & 0xF8) << 7) | ((g & 0xF8) << 2) | ((r & 0xF8) >> 3);
  }
  return out;
}

/** Async load of a tileset from `/decomp/em/tilesets/{primary,secondary}/<dir>/`.
 *  - tiles.png → decoded via strict PNG PLTE (= indices 0-15 faithful to the ROM)
 *  - metatiles.bin → u16 array
 *  - metatile_attributes.bin → u16 array
 *  - palettes/00.pal..15.pal → 16 RGB15 banks (= JASC-PAL parsed)
 *
 *  Cached via `tilesetCache`. Idempotent. */
export async function loadTileset(gname: string): Promise<Tileset> {
  const cached = tilesetCache.get(gname);
  if (cached) return cached;

  const { sub, dir } = tilesetSubdir(gname);
  const baseUrl = `${BASE}/tilesets/${sub}/${dir}`;

  // Loads tiles.png using strict PLTE → preserves the 4bpp ROM indices.
  const png = await loadIndexedPngStrict(`${baseUrl}/tiles.png`, 4);

  // Loads metatiles.bin (= 8 u16 per metatile).
  const metatilesBuf = await fetch(`${baseUrl}/metatiles.bin`).then(r => {
    if (!r.ok) throw new Error(`metatiles.bin fetch failed: ${baseUrl} → ${r.status}`);
    return r.arrayBuffer();
  });
  const metatiles = new Uint16Array(metatilesBuf);

  // Loads metatile_attributes.bin (= u16 per metatile).
  const attrsBuf = await fetch(`${baseUrl}/metatile_attributes.bin`).then(r => {
    if (!r.ok) throw new Error(`metatile_attributes.bin fetch failed: ${baseUrl} → ${r.status}`);
    return r.arrayBuffer();
  });
  const metatileAttributes = new Uint16Array(attrsBuf);

  // Loads palettes/00..15.pal in parallel.
  const palettes: Uint16Array[] = await Promise.all(
    Array.from({ length: 16 }, (_, i) => {
      const idx = i.toString().padStart(2, '0');
      return fetch(`${baseUrl}/palettes/${idx}.pal`).then(async r => {
        if (!r.ok) {
          // Not all banks exist (= e.g. a secondary tileset may
          // have < 16 banks). Returns an empty bank (= 16 black colors).
          return new Uint16Array(16);
        }
        return parseJascPal(await r.text());
      });
    })
  );

  const tileset: Tileset = {
    isCompressed: false, // our PNG is already decompressed
    isSecondary: sub === 'secondary',
    name: dir,
    tiles: png.charData,
    palettes,
    metatiles,
    metatileAttributes,
    callback: null,
  };
  tilesetCache.set(gname, tileset);
  return tileset;
}

/** Async load of a layout from `layouts-index.json` + `layouts/<name>/{map,border}.bin`.
 *  Also loads the 2 associated tilesets (primary + secondary). */
export async function loadLayout(layoutId: string): Promise<MapLayout> {
  const cached = layoutCache.get(layoutId);
  if (cached) return cached;

  const idx = await fetch(`${BASE}/layouts-index.json`).then(r => r.json()) as {
    layouts: Array<{
      id: string; name: string; width: number; height: number;
      primary_tileset: string; secondary_tileset: string;
      border_filepath: string; blockdata_filepath: string;
    }>;
  };
  const def = idx.layouts.find(l => l.id === layoutId);
  if (!def) throw new Error(`loadLayout: unknown layoutId '${layoutId}'`);

  // border_filepath = e.g. "data/layouts/LittlerootTown/border.bin"
  // → replace `data/` with `${BASE}/` to reach our extracts.
  const borderUrl = `${BASE}/${def.border_filepath.replace(/^data\//, '')}`;
  const mapUrl = `${BASE}/${def.blockdata_filepath.replace(/^data\//, '')}`;

  const [borderBuf, mapBuf, primary, secondary] = await Promise.all([
    fetch(borderUrl).then(r => r.arrayBuffer()),
    fetch(mapUrl).then(r => r.arrayBuffer()),
    loadTileset(def.primary_tileset),
    loadTileset(def.secondary_tileset),
  ]);

  const layout: MapLayout = {
    id: def.id,
    width: def.width,
    height: def.height,
    border: new Uint16Array(borderBuf),
    map: new Uint16Array(mapBuf),
    primaryTileset: primary,
    secondaryTileset: secondary,
  };
  layoutCache.set(layoutId, layout);
  return layout;
}

/** Converts a string "MOVEMENT_TYPE_FACE_UP" → enum int (1:1 decomp).
 *  Used to parse the map JSONs. */
function parseMovementType(s: string): number {
  // Minimal mapping for the most used types. To extend as needed.
  // 1:1 decomp `data/object_events/movement_type_constants.h`.
  const map: Record<string, number> = {
    MOVEMENT_TYPE_NONE: 0,
    MOVEMENT_TYPE_LOOK_AROUND: 1,
    MOVEMENT_TYPE_WANDER_AROUND: 2,
    MOVEMENT_TYPE_WANDER_UP_AND_DOWN: 3,
    MOVEMENT_TYPE_WANDER_DOWN_AND_UP: 4,
    MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT: 5,
    MOVEMENT_TYPE_WANDER_RIGHT_AND_LEFT: 6,
    MOVEMENT_TYPE_FACE_UP: 7,
    MOVEMENT_TYPE_FACE_DOWN: 8,
    MOVEMENT_TYPE_FACE_LEFT: 9,
    MOVEMENT_TYPE_FACE_RIGHT: 10,
  };
  return map[s] ?? 0;
}

/** 1:1 decomp `include/constants/trainer_types.h`. Resolves the string of the map JSON
 *  (`trainer_type`) → numeric id (packed into ObjectEvent.trainerType). */
function parseTrainerType(s: string | undefined): number {
  const map: Record<string, number> = {
    TRAINER_TYPE_NONE: 0,
    TRAINER_TYPE_NORMAL: 1,
    TRAINER_TYPE_SEE_ALL_DIRECTIONS: 2,
    TRAINER_TYPE_BURIED: 3,
  };
  if (s === undefined || s === '') return 0;
  return map[s] ?? 0;
}

/** Converts "OBJ_EVENT_GFX_TWIN" → numeric ID. Extended mapping via a fetch of the
 *  graphics-id-table if needed. For now we keep the string as raw. */
function parseGraphicsId(s: string): number {
  // Our impl will use `graphicsIdRaw` to resolve the PNG. The decomp numeric ID
  // is not critical for rendering (= just an index into gObjectEventGraphicsInfo).
  return 0;  // placeholder, resolved via raw string
}

/** Converts "MOVEMENT_TYPE_FACE_UP" via mapping. Same as graphicsId. */
const directionMap: Record<string, number> = {
  CONNECTION_NONE: 0,
  CONNECTION_SOUTH: 1,
  CONNECTION_NORTH: 2,
  CONNECTION_WEST: 3,
  CONNECTION_EAST: 4,
  CONNECTION_DIVE: 5,
  CONNECTION_EMERGE: 6,
  // Map JSONs use lowercase form.
  down: 1, south: 1,
  up: 2, north: 2,
  left: 3, west: 3,
  right: 4, east: 4,
  dive: 5, emerge: 6,
};

/** Resolves the packed `trainer_sight_or_berry_tree_id` field (JSON string) to a number:
 *  "7" → 7 (trainer sight range), "BERRY_TREE_ROUTE_104_CHERI_1" → 8 (berryTreeId),
 *  "0"/empty → 0. */
function _resolveBerryOrSightId(raw: string | undefined): number {
  if (!raw) return 0;
  const s = raw.trim();
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  return BERRY_TREE_ID_BY_NAME[s] ?? 0;
}

/** Async load of a map header from `/decomp/em/maps/<MapName>.json`.
 *  Note: the JSON uses `id` in the `MAP_X_Y` format but the file name
 *  is `MapName.json` (= camelCase). We use `map-ids.json` to map. */
export async function loadMapHeader(mapId: string): Promise<MapHeader> {
  const cached = mapHeaderCache.get(mapId);
  if (cached) return cached;

  // DEVTOOLS debug maps: MAP_DEBUG_* served by the harness registry (no fetch
  // in public/decomp/em). No-op in prod (provider never armed). See setDebugMapProvider.
  if (_debugMapProvider && mapId.startsWith('MAP_DEBUG_')) {
    const provided = await _debugMapProvider(mapId);
    if (provided) { mapHeaderCache.set(mapId, provided); return provided; }
  }

  // Resolves MAP_LITTLEROOT_TOWN → LittlerootTown (= filename).
  const idsTable = await fetch(`${BASE}/map-ids.json`).then(r => r.json()) as Record<string, string>;
  const fileName = idsTable[mapId];
  if (!fileName) throw new Error(`loadMapHeader: unknown mapId '${mapId}'`);

  const json = await fetch(`${BASE}/maps/${fileName}.json`).then(r => r.json()) as {
    id: string; name: string; layout: string; music: string;
    region_map_section: string; requires_flash: boolean; weather: string;
    map_type: string; allow_cycling: boolean; allow_escaping: boolean;
    allow_running: boolean; show_map_name: boolean; battle_scene: string;
    connections?: Array<{ map: string; offset: number; direction: string }>;
    object_events?: Array<{
      local_id?: string; graphics_id: string; x: number; y: number;
      elevation: number; movement_type: string;
      movement_range_x: number; movement_range_y: number;
      trainer_type: string; trainer_sight_or_berry_tree_id: string;
      script: string; flag: string;
    }>;
    warp_events?: Array<{
      x: number; y: number; elevation: number;
      // Note: dest_warp_id is serialized as `string` (= "1") in the decomp JSONs.
      // At runtime we parseInt() to match the WarpEvent.warpId: number type.
      dest_map: string; dest_warp_id: string | number;
    }>;
    coord_events?: Array<{
      type: string; x: number; y: number; elevation: number;
      var?: string; var_value?: string; script?: string;
      // type === 'weather': the coord event sets a weather (COORD_EVENT_WEATHER_*).
      weather?: string;
    }>;
    bg_events?: Array<{
      type: string; x: number; y: number; elevation: number;
      player_facing_dir?: string; script?: string;
      // 1:1 decomp BG_EVENT_HIDDEN_ITEM: the anti-re-pickup flag + the hidden item
      // (the decomp packs them into bgUnion.script; our JSON gives them named).
      flag?: string; item?: string;
    }>;
  };

  const layout = await loadLayout(json.layout);

  // Build events (= localId auto-assigned to the index if not provided).
  const objectEvents: ObjectEventTemplate[] = (json.object_events ?? []).map((e, i) => ({
    // 1:1 decomp: localId = index in the array (1-based, 0 = LOCALID_NONE).
    // The LOCALID_X constants (= e.local_id) resolve to this index at compile time
    // in the decomp. We assign it here uniformly (= regardless of whether localIdRaw is set).
    localId: i + 1,
    // FIX localId↔localIdRaw: the opcodes (removeobject/applymovement/…) match by
    // `localIdRaw` (string), but `gSpecialVar_LastTalked = objectEvent.localId` (number). An object
    // WITHOUT a named `local_id` constant (= the cuttable tree, Rock Smash rock…) had localIdRaw=''
    // → `VAR_LAST_TALKED` (= localId 1) resolved to NO localIdRaw → removeobject failed
    // (tree never removed after Cut). We give it a UNIQUE SYNTHETIC localIdRaw `__LOCALID_<n>`
    // (`__` prefix = zero collision with a real LOCALID_X) → template + spawned object consistent,
    // `resolveObjectLocalIdRaw` (fallback by numeric localId) returns this synthetic → match OK.
    localIdRaw: e.local_id ?? `__LOCALID_${i + 1}`,
    graphicsId: parseGraphicsId(e.graphics_id),
    graphicsIdRaw: e.graphics_id,
    kind: 0,
    x: e.x,
    y: e.y,
    elevation: e.elevation,
    movementType: parseMovementType(e.movement_type),
    movementTypeRaw: e.movement_type,
    movementRangeX: e.movement_range_x,
    movementRangeY: e.movement_range_y,
    // 1:1 decomp: packed field `trainerRange_berryTreeId` = trainer sight range
    // (trainers, numeric value) OR berryTreeId (berry trees, constant
    // `BERRY_TREE_ROUTE_*`). The JSON source gives a string: "7" (sight) or
    // "BERRY_TREE_ROUTE_104_CHERI_1" (berry id) or "0". Resolved here (= was
    // hardcoded to 0 → all berry trees read berryTrees[0]).
    // 1:1 decomp: trainerType (TRAINER_TYPE_NORMAL/SEE_ALL_DIRECTIONS/BURIED) resolved
    // from the map JSON — required for trainer aggro (CheckForTrainersWantingBattle).
    trainerType: parseTrainerType(e.trainer_type),
    trainerRange_berryTreeId: _resolveBerryOrSightId(e.trainer_sight_or_berry_tree_id),
    script: e.script,
    flagId: e.flag,
  }));

  const warps: WarpEvent[] = (json.warp_events ?? []).map(w => ({
    x: w.x, y: w.y, elevation: w.elevation,
    // HOTFIX P2: dest_warp_id arrives as a string ("1"), parseInt to match
    // the number type and avoid future bugs in arithmetic (= "1"+1="11").
    warpId: typeof w.dest_warp_id === 'string' ? parseInt(w.dest_warp_id, 10) : w.dest_warp_id,
    destMap: w.dest_map,
  }));

  // 1:1 decomp `struct CoordEvent`: a coord event is EITHER a script trigger
  // (type 'trigger': var/var_value/script) OR a weather trigger (type 'weather':
  // script == NULL on the decomp side, `trigger` = COORD_EVENT_WEATHER_*). We keep BOTH
  // (before: the weather ones were dropped → the Route 113 ash never fell when
  // walking). For weather: script='' + trigger=the weather constant (1:1 decomp
  // which stores the weather in the trigger field when script is NULL).
  const coordEvents: CoordEvent[] = (json.coord_events ?? [])
    .filter(c => c.type === 'trigger' || c.type === 'weather')
    .map(c => (c.type === 'weather'
      ? { x: c.x, y: c.y, elevation: c.elevation, trigger: c.weather ?? '', index: 0, script: '' }
      : {
          x: c.x, y: c.y, elevation: c.elevation,
          trigger: c.var ?? '',
          index: parseInt(c.var_value ?? '0', 10),
          script: c.script ?? '',
        }));

  const bgEvents: BgEvent[] = (json.bg_events ?? []).map(b => ({
    x: b.x, y: b.y, elevation: b.elevation,
    kind: b.type,
    playerFacingDir: b.player_facing_dir ?? 'BG_EVENT_PLAYER_FACING_ANY',
    script: b.script ?? '',
    hiddenItemFlag: b.flag,
    hiddenItemId: b.item,
  }));

  const connections: MapConnection[] = (json.connections ?? []).map(c => ({
    direction: directionMap[c.direction] ?? 0,
    directionRaw: c.direction,
    offset: c.offset,
    destMap: c.map,
  }));

  const header: MapHeader = {
    id: json.id,
    mapLayout: layout,
    events: { objectEvents, warps, coordEvents, bgEvents },
    mapScripts: `${json.name}_MapScripts`,
    connections,
    music: json.music,
    mapLayoutId: json.layout,
    regionMapSectionId: json.region_map_section,
    cave: json.requires_flash,
    weather: json.weather,
    mapType: json.map_type,
    allowCycling: json.allow_cycling,
    allowEscaping: json.allow_escaping,
    allowRunning: json.allow_running,
    showMapName: json.show_map_name,
    battleType: json.battle_scene,
  };
  mapHeaderCache.set(mapId, header);
  return header;
}

/** SYNC access to the map header cache (key = constant 'MAP_*'). Consumed by
 *  `Overworld_GetMapHeaderByGroupAndId` (overworld.ts) — the decomp reads
 *  `gMapGroups[group][num]` from ROM (sync); our equivalent is this cache,
 *  populated by `loadMapHeader` (boot + depth-2 connection prefetch + preloading the
 *  destination header before a warp, executeWarp Phase 2). Returns null if
 *  the map has never been loaded. */
export function getCachedMapHeader(mapId: string): MapHeader | null {
  return mapHeaderCache.get(mapId) ?? null;
}

/** Full preload of a map (= tilesets + layout + header + connections).
 *  Sets `gMapHeader`. Synchronously available afterwards.
 *
 *  Phase 4.8: prefetch the map headers of all connections (depth 1)
 *  so that `InitBackupMapLayoutConnections` (= sync) can read them from the
 *  cache. Without this prefetch, the border tiles would be MAPGRID_UNDEFINED →
 *  broken visuals + wall collision instead of peeking into the adjacent map.
 *
 *  Phase 4.10 fix bug 1 ("connections disappear at random"): extends the
 *  prefetch to DEPTH 2 (= connections of connections). Critical because
 *  TransitionToConnection is SYNC: it calls InitBackupMapLayoutConnections
 *  immediately after the swap, so the connections of the NEW map must
 *  already be cached AT THE MOMENT of the swap for the borders to fill.
 *
 *  Without depth 2: cross-border to Route 101 → InitMap calls FillN with
 *  Oldale, which is not cached → warning + border left at MAPGRID_UNDEFINED
 *  → Route 101's north edge is visually broken until the next re-init.
 *
 *  With depth 2: Littleroot Town → prefetch depth 1 (= Route 101) + depth 2 (= Oldale,
 *  via Route 101's connections). When crossing to Route 101, FillS(Littleroot Town)
 *  + FillN(Oldale) both succeed. */
export async function loadMapByName(mapId: string): Promise<MapHeader> {
  const header = await loadMapHeader(mapId);

  // Prefetch immediate connections (= depth 1). Caches the headers + layouts
  // so that InitBackupMapLayoutConnections can read them sync. Skips dive/
  // emerge (= 5/6), which are not border fills. Errors are silent (=
  // if the connection map does not exist, we log a warning and skip this connection
  // in Fill*Connection).
  if (header.connections.length > 0) {
    const depth1Headers = await Promise.all(
      header.connections
        .filter(c => c.direction >= CONNECTION_SOUTH && c.direction <= CONNECTION_EAST)
        .map(c => loadMapHeader(c.destMap).catch((e: unknown) => {
          console.warn(`[map-loader] failed to prefetch connection ${c.destMap}:`, e);
          return null;
        })),
    );

    // Phase 4.10 fix bug 1: depth 2 prefetch. For each loaded depth-1
    // connection, prefetch ITS connections (= the maps we will reach at the next
    // cross-border). This stops `TransitionToConnection.InitMap` from seeing these
    // maps as "not cached" → FillX skipped → the new map's border is broken.
    const depth2Targets = new Set<string>();
    for (const h of depth1Headers) {
      if (!h) continue;
      for (const c of h.connections) {
        if (c.direction >= CONNECTION_SOUTH && c.direction <= CONNECTION_EAST) {
          // Skip self-reference (= back to current map, already cached).
          if (c.destMap === header.id) continue;
          depth2Targets.add(c.destMap);
        }
      }
    }
    if (depth2Targets.size > 0) {
      await Promise.all(
        [...depth2Targets].map(destMap => loadMapHeader(destMap).catch((e: unknown) => {
          console.warn(`[map-loader] failed to prefetch depth-2 connection ${destMap}:`, e);
          return null;
        })),
      );
    }
  }

  gMapHeader = header;
  // Opus audit §3.3: exposes globalThis for script-runtime.RunOnLoadMapScript
  // (= avoids a circular import map-loader ↔ script-runtime).
  (globalThis as Record<string, unknown>).gMapHeader = header;
  return header;
}

/** ROM→fetch ADAPTATION: setter for `gMapHeader`. In ROM, `LoadCurrentMapData` /
 *  `LoadSaveblockMapHeader` (overworld.c) do `gMapHeader = *Overworld_GetMapHeader...`
 *  (sync struct copy); `gMapHeader` being a `let` export, another module cannot
 *  reassign it directly in ESM. This setter replicates the internal pattern of
 *  `loadMapByName` (`gMapHeader = h` + globalThis mirror) and is consumed by the two
 *  functions above on a header ALREADY preloaded by the harness (cf. executeWarp). */
export function SetGMapHeader(header: MapHeader): void {
  gMapHeader = header;
  (globalThis as Record<string, unknown>).gMapHeader = header;
}

// ─── 1:1 decomp fieldmap.c InitMap pipeline ─────────────────────────────────
// (_runOnLoadMapScriptHook + setOnLoadMapScriptHook are HOISTED to the top of the
//  module — see just after the imports — to avoid a TDZ: step 5 added
//  imports (save-system/metatile-behavior-helpers) that reorder the
//  map-loader↔script-runtime cycle, and script-runtime calls
//  setOnLoadMapScriptHook DURING the init of map-loader.)

// _redrawWholeMapViewHook + setRedrawWholeMapViewHook: HOISTED to the top of the
// module (see just after the imports), same TDZ reason as
// _runOnLoadMapScriptHook (field-camera.ts:696 calls setRedrawWholeMapViewHook
// at its top level during the init of the cycle).

/** 1:1 decomp `InitMap()` (fieldmap.c:71-76).
 *  Init layout data + run on-load script + secret base entrance metatiles.
 *
 *  Opus audit §3.3: `RunOnLoadMapScript` was commented as TODO Phase 4.7 but
 *  is needed for the `MAP_SCRIPT_ON_LOAD` map_scripts entries which
 *  modify the map on load (= setdooropen, hide/show NPCs). Now
 *  wired via the hook registry. */
export function InitMap(): void {
  if (!gMapHeader) throw new Error('InitMap: gMapHeader is null (call loadMapByName first)');
  InitMapLayoutData(gMapHeader);
  // SetOccupiedSecretBaseEntranceMetatiles(gMapHeader.events);  // TODO Phase 4.7
  // 1:1 decomp `RunOnLoadMapScript` (fieldmap.c:75): script-runtime knows how to
  // dispatch via the mapScripts entries. Audit session 125: this hook used to be
  // skipped in option-menu restore mode to avoid tile corruption
  // (= setmetatile + VarGet=0 on METATILE_* writes 0/wall). Now that
  // VarGet resolves the constants via the decomp-constants table (= 1:1 ROM
  // assembler compile-time resolution), the hook works and we can
  // re-enable it.
  if (_runOnLoadMapScriptHook) _runOnLoadMapScriptHook();
}

/** 1:1 decomp `InitMapLayoutData(mapHeader)` (fieldmap.c:100-117).
 *  Builds gBackupMapLayout: fills sBackupMapData with MAPGRID_UNDEFINED then
 *  copies the contents of mapLayout.map at (MAP_OFFSET, MAP_OFFSET) with width/
 *  height including the border. */
function InitMapLayoutData(mapHeader: MapHeader): void {
  const mapLayout = mapHeader.mapLayout;
  // CpuFastFill16(MAPGRID_UNDEFINED, sBackupMapData, sizeof(sBackupMapData));
  sBackupMapData.fill(MAPGRID_UNDEFINED);
  gBackupMapLayout.map = sBackupMapData;
  const width = mapLayout.width + MAP_OFFSET_W;
  gBackupMapLayout.width = width;
  const height = mapLayout.height + MAP_OFFSET_H;
  gBackupMapLayout.height = height;
  if (width * height <= MAX_MAP_DATA_SIZE) {
    InitBackupMapLayoutData(mapLayout.map, mapLayout.width, mapLayout.height);
    InitBackupMapLayoutConnections(mapHeader);
  } else {
    console.warn(`[map-loader] map ${mapHeader.id} too big (${width}x${height} > ${MAX_MAP_DATA_SIZE})`);
  }
}

/** 1:1 decomp `InitBackupMapLayoutData(map, width, height)` (fieldmap.c:119-131).
 *  Copy `width * height` u16 from mapLayout.map → gBackupMapLayout.map at the offset
 *  `(7, 7)` (= MAP_OFFSET on both axes). */
function InitBackupMapLayoutData(map: Uint16Array, width: number, height: number): void {
  // dest = gBackupMapLayout.map + gBackupMapLayout.width * 7 + MAP_OFFSET
  let destOffset = gBackupMapLayout.width * MAP_OFFSET + MAP_OFFSET;
  let srcOffset = 0;
  for (let y = 0; y < height; y++) {
    // CpuCopy16(map, dest, width * 2)
    sBackupMapData.set(map.subarray(srcOffset, srcOffset + width), destOffset);
    destOffset += gBackupMapLayout.width;
    srcOffset += width;
  }
}

/** Connection flags: tracks which directions have a connection on the current
 *  map. Read by `GetMapBorderIdAt` to decide whether a position in the border
 *  map area towards a connection is invalid.
 *  1:1 decomp `sMapConnectionFlags` (fieldmap.c). */
const sMapConnectionFlags = { south: false, north: false, west: false, east: false };

export function GetMapConnectionFlags(): Readonly<typeof sMapConnectionFlags> {
  return sMapConnectionFlags;
}

/** 1:1 decomp `GetMapHeaderFromConnection(connection)` (fieldmap.c:66-69):
 *    return Overworld_GetMapHeaderByGroupAndId(connection->mapGroup, connection->mapNum);
 *  Model adaptation: our map identity is a mapId string (`connection.destMap`) and our
 *  headers are indexed by string in `mapHeaderCache` (no mapGroup/mapNum table). The
 *  result is identical (the header of the map the connection points to). Returns null if the
 *  map is not (yet) cached (= prefetch missed; the callers already handle null). */
export function GetMapHeaderFromConnection(connection: MapConnection): MapHeader | null {
  return mapHeaderCache.get(connection.destMap) ?? null;
}

/** 1:1 decomp `InitBackupMapLayoutConnections(mapHeader)` (fieldmap.c:133-169).
 *  For each connection (south/north/west/east), copies the metatiles of the
 *  connected map into the border area of gBackupMapLayout via FillX_Connection.
 *
 *  Prerequisite: the connection map headers must already be loaded into the
 *  cache (= via `loadMapByName` which prefetches the connections).
 *  If a connection header is missing (= not cached, no await possible
 *  here because InitMap is sync), we log a warning + skip this connection. */
function InitBackupMapLayoutConnections(mapHeader: MapHeader): void {
  // Reset flags for the new map.
  sMapConnectionFlags.south = false;
  sMapConnectionFlags.north = false;
  sMapConnectionFlags.west = false;
  sMapConnectionFlags.east = false;

  if (!mapHeader.connections || mapHeader.connections.length === 0) return;

  for (const connection of mapHeader.connections) {
    const cMap = GetMapHeaderFromConnection(connection);
    if (!cMap) {
      console.warn(`[map-loader] connection ${connection.destMap} not in cache, skipping fill (= prefetch missed)`);
      continue;
    }
    const offset = connection.offset;
    switch (connection.direction) {
      case CONNECTION_SOUTH:
        FillSouthConnection(mapHeader, cMap, offset);
        sMapConnectionFlags.south = true;
        break;
      case CONNECTION_NORTH:
        FillNorthConnection(mapHeader, cMap, offset);
        sMapConnectionFlags.north = true;
        break;
      case CONNECTION_WEST:
        FillWestConnection(mapHeader, cMap, offset);
        sMapConnectionFlags.west = true;
        break;
      case CONNECTION_EAST:
        FillEastConnection(mapHeader, cMap, offset);
        sMapConnectionFlags.east = true;
        break;
      // dive/emerge (5/6): skipped (= no border fill, only warps).
    }
  }
}

// 1:1 decomp `CONNECTION_*` constants (constants/global.h).
export const CONNECTION_SOUTH = 1;
export const CONNECTION_NORTH = 2;
export const CONNECTION_WEST = 3;
export const CONNECTION_EAST = 4;

/** 1:1 decomp `FillConnection(x, y, connectedMapHeader, x2, y2, width, height)`
 *  (fieldmap.c:171-188). Copies `width * height` metatiles from the connection
 *  map at (x2, y2) to gBackupMapLayout at (x, y). */
function FillConnection(
  x: number, y: number,
  cMap: MapHeader,
  x2: number, y2: number,
  width: number, height: number,
): void {
  const cMapWidth = cMap.mapLayout.width;
  const src = cMap.mapLayout.map;
  const destWidth = gBackupMapLayout.width;

  for (let i = 0; i < height; i++) {
    const srcOffset = (y2 + i) * cMapWidth + x2;
    const destOffset = (y + i) * destWidth + x;
    sBackupMapData.set(src.subarray(srcOffset, srcOffset + width), destOffset);
  }
}

/** 1:1 decomp `FillSouthConnection` (fieldmap.c:190-227). Fills the bottom
 *  border (= rows mapHeight+MAP_OFFSET..) with the top rows of the connected map. */
function FillSouthConnection(mapHeader: MapHeader, cMap: MapHeader, offset: number): void {
  const cWidth = cMap.mapLayout.width;
  let x = offset + MAP_OFFSET;
  const y = mapHeader.mapLayout.height + MAP_OFFSET;
  let x2: number;
  let width: number;

  if (x < 0) {
    x2 = -x;
    x += cWidth;
    width = (x < gBackupMapLayout.width) ? x : gBackupMapLayout.width;
    x = 0;
  } else {
    x2 = 0;
    width = (x + cWidth < gBackupMapLayout.width) ? cWidth : gBackupMapLayout.width - x;
  }

  if (width > 0) FillConnection(x, y, cMap, x2, 0, width, MAP_OFFSET);
}

/** 1:1 decomp `FillNorthConnection` (fieldmap.c:229-268). Fills the top border
 *  (= rows 0..MAP_OFFSET-1) with the bottom rows of the connected map. */
function FillNorthConnection(mapHeader: MapHeader, cMap: MapHeader, offset: number): void {
  const cWidth = cMap.mapLayout.width;
  const cHeight = cMap.mapLayout.height;
  let x = offset + MAP_OFFSET;
  const y2 = cHeight - MAP_OFFSET;
  let x2: number;
  let width: number;

  if (x < 0) {
    x2 = -x;
    x += cWidth;
    width = (x < gBackupMapLayout.width) ? x : gBackupMapLayout.width;
    x = 0;
  } else {
    x2 = 0;
    width = (x + cWidth < gBackupMapLayout.width) ? cWidth : gBackupMapLayout.width - x;
  }
  // Suppress unused mapHeader warning (used for symmetry with decomp signature).
  void mapHeader;

  if (width > 0) FillConnection(x, 0, cMap, x2, y2, width, MAP_OFFSET);
}

/** 1:1 decomp `FillWestConnection` (fieldmap.c:270-306). Fills the left border. */
function FillWestConnection(mapHeader: MapHeader, cMap: MapHeader, offset: number): void {
  const cWidth = cMap.mapLayout.width;
  const cHeight = cMap.mapLayout.height;
  let y = offset + MAP_OFFSET;
  const x2 = cWidth - MAP_OFFSET;
  let y2: number;
  let height: number;

  if (y < 0) {
    y2 = -y;
    height = (y + cHeight < gBackupMapLayout.height) ? y + cHeight : gBackupMapLayout.height;
    y = 0;
  } else {
    y2 = 0;
    height = (y + cHeight < gBackupMapLayout.height) ? cHeight : gBackupMapLayout.height - y;
  }
  void mapHeader;

  if (height > 0) FillConnection(0, y, cMap, x2, y2, MAP_OFFSET, height);
}

/** 1:1 decomp `FillEastConnection` (fieldmap.c:308-?). Fills the right border. */
function FillEastConnection(mapHeader: MapHeader, cMap: MapHeader, offset: number): void {
  const cHeight = cMap.mapLayout.height;
  const x = mapHeader.mapLayout.width + MAP_OFFSET;
  let y = offset + MAP_OFFSET;
  let y2: number;
  let height: number;

  if (y < 0) {
    y2 = -y;
    height = (y + cHeight < gBackupMapLayout.height) ? y + cHeight : gBackupMapLayout.height;
    y = 0;
  } else {
    y2 = 0;
    height = (y + cHeight < gBackupMapLayout.height) ? cHeight : gBackupMapLayout.height - y;
  }

  // 1:1 decomp `fieldmap.c:341`: width = `MAP_OFFSET + 1` (= 8), NOT `MAP_OFFSET` (= 7).
  // The extra column fills the 8th column of the buffer on the EAST side. Without it, the last column
  // is MAPGRID_UNDEFINED → garbage tile = "1 tile off" on the EAST cross border.
  if (height > 0) FillConnection(x, y, cMap, 0, y2, MAP_OFFSET + 1, height);
}

/** 1:1 decomp `IsCoordInConnectingMap(int coord, int max)` (fieldmap.c:734-740).
 *  Returns TRUE if `coord` is in `[0, max)`. */
function IsCoordInConnectingMap(coord: number, max: number): boolean {
  return coord >= 0 && coord < max;
}

/** 1:1 decomp `IsPosInConnectingMap(const struct MapConnection *connection, int x, int y)`
 *  (fieldmap.c:742-756). Checks whether a position (x, y) in the source map is within
 *  the connection map's bounds adjusted by offset. */
function IsPosInConnectingMap(connection: MapConnection, x: number, y: number): boolean {
  const cMap = GetMapHeaderFromConnection(connection);
  if (!cMap) return false;
  switch (connection.direction) {
    case CONNECTION_SOUTH:
    case CONNECTION_NORTH:
      return IsCoordInConnectingMap(x - connection.offset, cMap.mapLayout.width);
    case CONNECTION_WEST:
    case CONNECTION_EAST:
      return IsCoordInConnectingMap(y - connection.offset, cMap.mapLayout.height);
  }
  return false;
}

// Note: GetMapConnection (overworld.c:740) is now in `game/overworld.ts`
// (its real home). GetMapConnectionAtPos below stays here = fieldmap.c:758.

/** 1:1 decomp `GetMapConnectionAtPos(s16 x, s16 y)` (fieldmap.c:758-790).
 *  Returns the connection appropriate to the gBackup position (x, y), if we are in
 *  the border area. Used by the metatile dispatch on borders to reroute
 *  to the connection map.
 *
 *  The decomp uses `CONNECTION_DIVE = 5` and `CONNECTION_EMERGE = 6` for
 *  surf/dive. Our port skips these directions (= no surf/dive supported).
 *  Migrated to the decomp-data imports global-data.ts (cleanup B7). */
export function GetMapConnectionAtPos(x: number, y: number): MapConnection | null {
  if (!gMapHeader || !gMapHeader.connections) return null;
  for (const connection of gMapHeader.connections) {
    const direction = connection.direction;
    if ((direction === CONNECTION_DIVE || direction === CONNECTION_EMERGE)
      || (direction === CONNECTION_NORTH && y > MAP_OFFSET - 1)
      || (direction === CONNECTION_SOUTH && y < gMapHeader.mapLayout.height + MAP_OFFSET)
      || (direction === CONNECTION_WEST && x > MAP_OFFSET - 1)
      || (direction === CONNECTION_EAST && x < gMapHeader.mapLayout.width + MAP_OFFSET)) {
      continue;
    }
    if (IsPosInConnectingMap(connection, x - MAP_OFFSET, y - MAP_OFFSET)) {
      return connection;
    }
  }
  return null;
}

/** 1:1 decomp `GetMapBorderIdAt(x, y)` (fieldmap.c:568-605).
 *  Returns CONNECTION_NORTH/SOUTH/WEST/EAST if (x, y) (= in gBackupMapLayout
 *  coords) is in the border area and the connection exists. Returns
 *  CONNECTION_NONE if inside the valid map. CONNECTION_INVALID if outside the map +
 *  no connection. */
export function GetMapBorderIdAt(x: number, y: number): number {
  if (GetMapGridBlockAt(x, y) === MAPGRID_UNDEFINED) return CONNECTION_INVALID;

  if (x >= (gBackupMapLayout.width - (MAP_OFFSET + 1))) {
    if (!sMapConnectionFlags.east) return CONNECTION_INVALID;
    return CONNECTION_EAST;
  } else if (x < MAP_OFFSET) {
    if (!sMapConnectionFlags.west) return CONNECTION_INVALID;
    return CONNECTION_WEST;
  } else if (y >= (gBackupMapLayout.height - MAP_OFFSET)) {
    if (!sMapConnectionFlags.south) return CONNECTION_INVALID;
    return CONNECTION_SOUTH;
  } else if (y < MAP_OFFSET) {
    if (!sMapConnectionFlags.north) return CONNECTION_INVALID;
    return CONNECTION_NORTH;
  } else {
    return CONNECTION_NONE;
  }
}

// 1:1 decomp `CONNECTION_NONE = 0` and `CONNECTION_INVALID = -1` (include/constants/global.h:147-148).
// Migrated to the decomp-data imports global-data.ts (cleanup B7).
// FIX BUG: the decomp uses -1 signed (= 0xFF in a u8 cast), we use
// plain -1 as a TS number. The `=== CONNECTION_INVALID` compares stay
// strict but now equal `=== -1` (= matches the decomp s32 return).

// ─── 1:1 decomp camera focus / coords helpers (fieldmap.c:792-814) ──────────
//
// Single source for player position + camera focus = `gSaveBlock1Ptr->pos`
// (Coords16, global.h:992). DO NOT duplicate in locals — direct alias.

/** 1:1 decomp `SetCameraFocusCoords(u16 x, u16 y)` (fieldmap.c:792-796). Sets
 *  the camera focus to (x - MAP_OFFSET, y - MAP_OFFSET) in map-local coords. */
export function SetCameraFocusCoords(x: number, y: number): void {
  gSaveBlock1Ptr.pos.x = x - MAP_OFFSET;
  gSaveBlock1Ptr.pos.y = y - MAP_OFFSET;
}

/** 1:1 decomp `GetCameraFocusCoords(u16 *x, u16 *y)` (fieldmap.c:798-802).
 *  Returns (pos.x + MAP_OFFSET, pos.y + MAP_OFFSET) = focus in gBackupMapLayout
 *  coords (= equivalent to the player gBackup coords). */
export function GetCameraFocusCoords(): { x: number; y: number } {
  return {
    x: gSaveBlock1Ptr.pos.x + MAP_OFFSET,
    y: gSaveBlock1Ptr.pos.y + MAP_OFFSET,
  };
}

/** 1:1 decomp `SetCameraCoords(u16 x, u16 y)` (fieldmap.c:804-808). UNUSED
 *  on the decomp side but ported 1:1 for completeness. Writes directly
 *  gSaveBlock1Ptr->pos in map-local coords. */
export function SetCameraCoords(x: number, y: number): void {
  gSaveBlock1Ptr.pos.x = x;
  gSaveBlock1Ptr.pos.y = y;
}

/** 1:1 decomp `GetCameraCoords(u16 *x, u16 *y)` (fieldmap.c:810-814). */
export function GetCameraCoords(): { x: number; y: number } {
  return {
    x: gSaveBlock1Ptr.pos.x,
    y: gSaveBlock1Ptr.pos.y,
  };
}

/** 1:1 decomp `GetPostCameraMoveMapBorderId(int x, int y)` (fieldmap.c:607-610).
 *  Predicts the border id at (pos + MAP_OFFSET + delta). Used by CameraMove
 *  to decide whether the step will cross a border towards a connection. */
export function GetPostCameraMoveMapBorderId(x: number, y: number): number {
  return GetMapBorderIdAt(
    gSaveBlock1Ptr.pos.x + MAP_OFFSET + x,
    gSaveBlock1Ptr.pos.y + MAP_OFFSET + y,
  );
}

/** 1:1 decomp `CanCameraMoveInDirection(int direction)` (fieldmap.c:612-622).
 *  TRUE if moving 1 metatile in this direction would not leave the map
 *  (= not CONNECTION_INVALID). Note the decomp uses `gDirectionToVectors[direction]`
 *  (event_object_movement.c:907); our equivalent = DIR_TO_DX/DY tables
 *  (direction-coords.ts). */
export function CanCameraMoveInDirection(direction: number): boolean {
  const x = gSaveBlock1Ptr.pos.x + MAP_OFFSET + DIR_TO_DX[direction];
  const y = gSaveBlock1Ptr.pos.y + MAP_OFFSET + DIR_TO_DY[direction];
  return GetMapBorderIdAt(x, y) !== CONNECTION_INVALID;
}

// ─── Phase 4.8: seamless cross-border transition (1:1 decomp) ───────────────

/** 1:1 STRICT decomp `IsCoordInIncomingConnectingMap(coord, srcMax, destMax, offset)`
 *  (fieldmap.c:717-732):
 *    offset2 = max(offset, 0);
 *    if (destMax + offset < srcMax) srcMax = destMax + offset;   // clamp to the dest width
 *    return offset2 <= coord && coord <= srcMax;                 // INCLUSIVE bound
 *  (The old version approximated — `void srcMax` + exclusive bound — fixed 1:1.) */
function IsCoordInIncomingConnectingMap(coord: number, srcMax: number, destMax: number, offset: number): boolean {
  let offset2 = offset;
  if (offset2 < 0)
    offset2 = 0;
  if (destMax + offset < srcMax)
    srcMax = destMax + offset;
  if (offset2 <= coord && coord <= srcMax)
    return true;
  return false;
}

/** 1:1 decomp `IsPosInIncomingConnectingMap` (fieldmap.c:701-715).
 *  Checks if a position (x, y) in the current map maps onto the connection's
 *  destination map (= the connection isn't an "edge" the player can cross
 *  here — only spans certain offset ranges). */
function IsPosInIncomingConnectingMap(direction: number, x: number, y: number, connection: MapConnection): boolean {
  const cMap = GetMapHeaderFromConnection(connection);
  if (!cMap || !gMapHeader) return false;
  switch (direction) {
    case CONNECTION_SOUTH:
    case CONNECTION_NORTH:
      return IsCoordInIncomingConnectingMap(x, gMapHeader.mapLayout.width, cMap.mapLayout.width, connection.offset);
    case CONNECTION_WEST:
    case CONNECTION_EAST:
      return IsCoordInIncomingConnectingMap(y, gMapHeader.mapLayout.height, cMap.mapLayout.height, connection.offset);
  }
  return false;
}

/** 1:1 decomp `GetIncomingConnection` (fieldmap.c:680-699). Finds the
 *  connection in the current map that matches a border crossing direction +
 *  player position (= offset range). */
export function GetIncomingConnection(direction: number, x: number, y: number): MapConnection | null {
  if (!gMapHeader) return null;
  for (const connection of gMapHeader.connections) {
    if (connection.direction === direction && IsPosInIncomingConnectingMap(direction, x, y, connection)) {
      return connection;
    }
  }
  return null;
}

/** 1:1 decomp `SetPositionFromConnection` (fieldmap.c:624-647). Computes the
 *  new player logical position in the destination map based on connection
 *  direction + offset.
 *
 *  Note: the decomp sets `gSaveBlock1Ptr->pos.x/y` to BORDER coords (= just before
 *  the step) THEN applies delta. OUR impl applies delta at step end via
 *  PlayerStep's moveCoords → we must NOT apply the delta here or it is
 *  double-counted. Returns the pos BEFORE delta apply (= decomp equivalent post-
 *  SetPositionFromConnection but before `pos += delta`).
 *
 *  @param curPosX/Y  Player logical position in OLD map (= before the cross). For
 *                    NORTH/SOUTH: curPosX is used to compute the x offset shift.
 *                    For EAST/WEST: curPosY is used to compute the y offset shift. */
// Note: `ComputeConnectionDestPos` (= variant that returned { camX, camY }
// instead of writing pos directly) removed in the OW PHASE B workstream. Replaced
// 1:1 by `SetPositionFromConnection` below, which writes gSaveBlock1Ptr
// .pos directly. All callers (= field-camera.ts:CameraMove) have been
// migrated.

/** 1:1 decomp `SetPositionFromConnection(connection, direction, x, y)`
 *  (fieldmap.c:624-647). WRITES directly into `gSaveBlock1Ptr.pos` the new
 *  pre-step position in the new map. The caller `CameraMove` then does
 *  `pos += x/y` to reach the post-step pos (= 1:1 decomp fieldmap.c:673-674).
 *
 *  Our architecture diverges: we do NOT EXECUTE the `pos += delta` afterwards (= PlayerStep
 *  finalizes the delta in step end). So `pos` stays at the pre-step value (= border)
 *  on exit from SetPositionFromConnection.
 *
 *  Decomp PRE-condition: `gSaveBlock1Ptr.pos.x/y` = OLD player position (= before
 *  the cross). The function OVERWRITES partly (= some fields) depending on direction.
 *  So we must call `SetPositionFromConnection` BEFORE `TransitionToConnection`
 *  (= swap gMapHeader), because the pre-condition reads the connection offset. */
export function SetPositionFromConnection(
  connection: MapConnection,
  direction: number,
  x: number,
  y: number,
): void {
  const cMap = GetMapHeaderFromConnection(connection);
  if (!cMap) return;
  switch (direction) {
    case CONNECTION_EAST:
      // 1:1 decomp `pos.x = -x;` (= -deltaX = -1 if EAST move). Step end +deltaX
      // → 0 = WEST border col of the new map.
      gSaveBlock1Ptr.pos.x = -x;
      gSaveBlock1Ptr.pos.y -= connection.offset;
      break;
    case CONNECTION_WEST:
      // 1:1 decomp `pos.x = mapHeader->mapLayout->width;`. Step end -deltaX →
      // last valid col of the new map.
      gSaveBlock1Ptr.pos.x = cMap.mapLayout.width;
      gSaveBlock1Ptr.pos.y -= connection.offset;
      break;
    case CONNECTION_SOUTH:
      gSaveBlock1Ptr.pos.x -= connection.offset;
      gSaveBlock1Ptr.pos.y = -y;
      break;
    case CONNECTION_NORTH:
      gSaveBlock1Ptr.pos.x -= connection.offset;
      gSaveBlock1Ptr.pos.y = cMap.mapLayout.height;
      break;
  }
}

/** Seamless transition to a connected map. Sync: assumes all the assets
 *  of the connection are already cached (= via depth 1 prefetch in loadMapByName).
 *
 *  1:1 decomp `LoadMapFromCameraTransition` (overworld.c:784-825), simplified
 *  version for our web context:
 *    - Swap gMapHeader to the connection map.
 *    - Re-init gBackupMapLayout (= InitMap).
 *    - Sync copy new secondary tileset to VRAM (primary stays = shared).
 *    - Sync load new secondary palette.
 *    - Update gMapHeader globalThis ref.
 *
 *  The caller (= CameraUpdate via warp-system trigger) must then:
 *    - Update player.x/y according to ComputeConnectionDestPos.
 *    - Update the matching _camPos.
 *    - Re-spawn NPCs (= async, OK because the player is near the border, NPCs in the centre/far).
 *    - Trigger a background prefetch of the connections of the new map (= depth+1
 *      for the seamless next hop).
 *
 *  @returns true if the swap succeeded (= cMap was cached). false if missed
 *  (= async load needed, fallback to warp-style transition by the caller). */
export function TransitionToConnection(connection: MapConnection): boolean {
  const cMap = GetMapHeaderFromConnection(connection);
  if (!cMap) {
    console.warn(`[map-loader] TransitionToConnection: ${connection.destMap} not cached`);
    return false;
  }

  // 1:1 decomp `ApplyCurrentWarp` + `LoadCurrentMapData`: update gMapHeader.
  gMapHeader = cMap;
  (globalThis as Record<string, unknown>).gMapHeader = cMap;

  // 1:1 decomp `LoadMapFromCameraTransition` (overworld.c:805-807):
  //     SetDefaultFlashLevel();
  //     Overworld_ClearSavedMusic();
  //     RunOnTransitionMapScript();
  // → the `savedMusic` (set by `playbgm <song>, TRUE` = Overworld_SetSavedMusic) does NOT
  // SURVIVE a map change: without this clear it is read back for life by
  // Overworld_PlaySpecialMapMusic (overworld.c:1146). Placed here = BEFORE
  // RunOnTransitionMapScript (which the connection driver runs after this swap) and before
  // InitMap, as in the decomp. Dynamic import: src/overworld.ts ALREADY imports this
  // module (overworld.ts:17) → a static import would close the ESM cycle (TDZ at boot).
  void import('./overworld')
    .then((m) => m.Overworld_ClearSavedMusic())
    .catch((e) => console.error('[map-loader] LoadMapFromCameraTransition: Overworld_ClearSavedMusic failed', e));

  // 1:1 decomp `InitMap`: rebuild gBackupMapLayout + run on-load script.
  // NB: InitMap calls InitBackupMapLayoutConnections, which depends on the cache of the
  // connections of cMap. If not cached (= depth 2 missing), borders stay unfilled
  // for this frame (= will be filled async via background prefetch).
  InitMap();

  // 1:1 decomp `CopySecondaryTilesetToVramUsingHeap` + `LoadSecondaryTilesetPalette`:
  // the primary tileset is shared between the 2 connected maps (= stays in VRAM as is),
  // but the secondary may differ → sync reload.
  CopySecondaryTilesetToVram(cMap.mapLayout);
  LoadSecondaryTilesetPalette(cMap.mapLayout);

  // 1:1 decomp `InitSecondaryTilesetAnimation`: re-init the secondary anim
  // callback (= primary anim untouched).
  // NB: handled via setSecondaryTilesetAnimCallback in CopyMapTilesetsToVram,
  // but we only call the secondary here so an explicit re-set is needed.
  setSecondaryTilesetAnimCallback(cMap.mapLayout.secondaryTileset?.name ?? '');

  // Phase 4.10 fix bug 1 (= "connections disappear at random"):
  // Detects whether some connections of cMap are missing from the cache (= prefetch
  // not finished). If so, fire an async prefetch + RETRY InitBackupMapLayoutConnections
  // once the maps are loaded → fills any missed border. Without this, if the depth-2
  // prefetch did not have time to finish (= user crosses a border twice quickly),
  // the borders stay MAPGRID_UNDEFINED → broken visuals.
  const missingConns = cMap.connections.filter(c =>
    c.direction >= CONNECTION_SOUTH && c.direction <= CONNECTION_EAST
    && !mapHeaderCache.has(c.destMap),
  );

  // Trigger a background prefetch of the connections of cMap (= depth+1 for the seamless
  // next hop). If already cached, a quick no-op.
  if (missingConns.length > 0) {
    console.warn(`[map-loader] TransitionToConnection: ${missingConns.length} connection(s) not cached (= ${missingConns.map(c => c.destMap).join(', ')}), will retry post-load`);
    void prefetchConnections(cMap).then(() => {
      // After the async load is done, check that cMap is STILL the active map
      // (= the user has not crossed another border in the meantime). If so, refill
      // the borders + force a redraw via the hook (= circular import avoided).
      if (gMapHeader === cMap) {
        console.log(`[map-loader] connection prefetch done, refilling borders + redraw`);
        InitBackupMapLayoutConnections(cMap);
        if (_redrawWholeMapViewHook) _redrawWholeMapViewHook();
      }
    });
  } else {
    void prefetchConnections(cMap);
  }

  return true;
}

// ─── 1:1 decomp SaveMapView / MoveMapViewToBackup / ClearSavedMapView ────────
//
// The decomp mechanism for perfect visual continuity across a border crossing.
// BEFORE the crossing: SaveMapView snapshots 14×15 metatiles around the player.
// AFTER the crossing + step delta apply: MoveMapViewToBackup re-injects this snapshot
// into the NEW map's sBackupMapData at the position adjacent to the border crossed.
// Effect: the metatiles visible AT THE MOMENT of the crossing are EXACTLY the content of the
// OLD map (rather than the edge tiles of the connection map, which may differ slightly
// or be misaligned by 1 metatile because of the cross-step delta).
//
// Source of truth: `refs/pokeemeraude/src/fieldmap.c:428-566`.

/** 1:1 decomp `gSaveBlock1Ptr->mapView` (struct SaveBlock1 +0x34, u16[0x100]).
 *
 *  ⚠️ Step 5 SAVE-SYSTEM-1TO1: this is THE SAME array that the decomp uses for
 *  its TWO uses (= `mapView = gSaveBlock1Ptr->mapView;` at the 3 sites
 *  fieldmap.c:434/479/523):
 *    (a) scratch for the connection transition: SaveMapView→MoveMapViewToBackup→Clear;
 *    (b) save persistence: InitSave (start_menu.c:879) → SaveMapView fills the
 *        field → serialized by the sector engine (step 3) → reload →
 *        InitMapFromSavedGame → LoadSavedMapView consumes it → ClearSavedMapView.
 *  Before step 5 we had a separate module-local buffer (= the save NEVER carried
 *  the tiles). Now unified on `GetSaveBlock1().mapView` (number[256]
 *  serializable) = strictly 1:1 with the decomp (one array, two uses). */
function _mapView(): number[] {
  return GetSaveBlock1().mapView;
}

/** 1:1 decomp `SaveMapView(void)` (fieldmap.c:428-443) — no-args.
 *  Copies MAP_OFFSET_H × MAP_OFFSET_W metatiles from sBackupMapData (= camera
 *  area + 2 rows top/bottom buffer + 0 col buffer) to gSaveBlock1Ptr->mapView.
 *  Reads `gSaveBlock1Ptr.pos.x/y` (= 1:1 decomp `gSaveBlock1Ptr->pos.x/y`) — after
 *  the OW PHASE A workstream, this is the single source. */
export function SaveMapView(): void {
  const mapView = _mapView();
  const width = gBackupMapLayout.width;
  const posX = gSaveBlock1Ptr.pos.x;
  const posY = gSaveBlock1Ptr.pos.y;
  let mapViewIdx = 0;
  for (let i = posY; i < posY + MAP_OFFSET_H; i++) {
    for (let j = posX; j < posX + MAP_OFFSET_W; j++) {
      mapView[mapViewIdx++] = sBackupMapData[width * i + j];
    }
  }
}

/** 1:1 decomp `SavedMapViewIsEmpty(void)` (fieldmap.c:445-465).
 *  OR of all the entries; returns TRUE iff marker == 0.
 *
 *  ⚠️ The decomp `#ifndef UBFIX` iterates `i < 0x200` over an array of 0x100 (= an
 *  OUT-OF-BOUNDS READ BUG of the EWRAM memory adjacent to mapView). This is C UB that
 *  CANNOT be reproduced in JS: there is no defined "adjacent memory" to replicate
 *  (≠ the RNG bug, which is DETERMINISTIC and stays kept 1:1). So we port
 *  the `#else UBFIX` branch of the decomp ITSELF (= `ARRAY_COUNT` = 0x100).
 *  This is NOT a gameplay deviation: SaveMapView only writes 210 entries and
 *  ClearSavedMapView resets everything to 0, so [0..0x200) and [0..0x100) give
 *  the same verdict in practice. Documented honestly (WORKING-MODE rule 2). */
function SavedMapViewIsEmpty(): boolean {
  const mapView = _mapView();
  let marker = 0;
  for (let i = 0; i < 0x100; i++) marker |= mapView[i];
  return marker === 0;
}

/** 1:1 decomp `ClearSavedMapView(void)` (fieldmap.c:467-470).
 *  CpuFill16(0, gSaveBlock1Ptr->mapView, sizeof(...)) = 0x100 u16. */
export function ClearSavedMapView(): void {
  const mapView = _mapView();
  for (let i = 0; i < 0x100; i++) mapView[i] = 0;
}

/** 1:1 decomp `MoveMapViewToBackup(u8 direction)` (fieldmap.c:512-566).
 *  Restores the _savedMapView snapshot into the NEW map's sBackupMapData at the offset
 *  appropriate to the direction. Direction-specific x0/y0/r8/r9 shifts by 1 metatile
 *  to line up with the cross-step delta.
 *
 *  Called AFTER TransitionToConnection (= sBackupMapData rebuilt by InitMap
 *  for the new map) and BEFORE clearOverworldTilemaps + DrawWholeMapView (= otherwise the
 *  snapshot would be overwritten by the new map's content at render).
 *
 *  The decomp uses `gSaveBlock1Ptr->pos.x/y`, which is the player logical pos
 *  POST-step (= post `pos += x/y` in CameraMove fieldmap.c:673-674). Our
 *  conventions: the caller must pass the post-step pos in LOGICAL coords of the new map.
 *
 *  ClearSavedMapView() is called automatically at the end (= 1:1 decomp). */
export function MoveMapViewToBackup(direction: number): void {
  const mapView = _mapView();
  const width = gBackupMapLayout.width;
  // 1:1 decomp `x0 = gSaveBlock1Ptr->pos.x; y0 = gSaveBlock1Ptr->pos.y;`
  // (fieldmap.c:527-528). After the OW PHASE A.2 workstream: pos is the single source.
  const posX = gSaveBlock1Ptr.pos.x;
  const posY = gSaveBlock1Ptr.pos.y;
  let r9 = 0;
  let r8 = 0;
  let x0 = posX;
  let y0 = posY;
  let x2 = MAP_OFFSET_W;
  let y2 = MAP_OFFSET_H;
  switch (direction) {
    case CONNECTION_NORTH:
      y0 += 1;
      y2 = MAP_OFFSET_H - 1;
      break;
    case CONNECTION_SOUTH:
      r8 = 1;
      y2 = MAP_OFFSET_H - 1;
      break;
    case CONNECTION_WEST:
      x0 += 1;
      x2 = MAP_OFFSET_W - 1;
      break;
    case CONNECTION_EAST:
      r9 = 1;
      x2 = MAP_OFFSET_W - 1;
      break;
  }
  // 1:1 decomp double loop (fieldmap.c:550-563). Decomp bug preserved: i and j
  // are incremented in parallel (= equivalent to x in the inner loop).
  // So src = mapView[(y+r8)*MAP_OFFSET_W + r9 + x],
  //     dest = sBackupMapData[x0 + width*(y+y0) + x].
  // Bounds check: if dest is outside gBackupMapLayout (= very edge cases), skip
  // to avoid an array OOB. The decomp has no check because SaveMapView guarantees the src
  // bounds via pos.x/y in [0, mapW-1] / [0, mapH-1], and width MAP_OFFSET = 7
  // ensures the target stays within.
  for (let y = 0; y < y2; y++) {
    let i = 0;
    let j = 0;
    for (let x = 0; x < x2; x++) {
      const desti = width * (y + y0);
      const srci = (y + r8) * MAP_OFFSET_W + r9;
      const destIdx = x0 + desti + j;
      if (destIdx >= 0 && destIdx < sBackupMapData.length) {
        sBackupMapData[destIdx] = mapView[srci + i];
      }
      i++;
      j++;
    }
  }
  ClearSavedMapView();
}

// ─── 1:1 decomp LoadSavedMapView (= "same state" resume of the tiles around) ───
//
// Step 5 SAVE-SYSTEM-1TO1. On save reload, InitMapFromSavedGame calls
// LoadSavedMapView, which re-injects the 14×15 saved metatiles (= what the
// player saw at the moment of the save) into the sBackupMapData of the freshly
// loaded map, BEFORE RunOnLoadMapScript. Source of truth: fieldmap.c:472-510 +
// fieldmap.c:827-840 (SkipCopying) + fldeff_misc.c:1180 (IsLargeBreakable) +
// fldeff_cut.c:394-417/592-639 (LongGrass window fixups).

/** 1:1 decomp `CurMapIsSecretBase(void)` (secret_base.c).
 *  The Secret Base subsystem is DEFERRED (cf. memory opcodes-backing-work-todo).
 *  No map supported by the port is a secret base → returns FALSE =
 *  STRICTLY 1:1 behaviour for 100 % of the playable maps. When the
 *  Secret Base subsystem is ported, replace with the real check
 *  `VarGet(VAR_CURRENT_SECRET_BASE) != 0 && ...` (honest, WORKING-MODE r.2). */
function CurMapIsSecretBase(): boolean {
  return false;
}

/** 1:1 decomp `IsLargeBreakableDecoration(metatileId, checkBase)` (fldeff_misc
 *  .c:1180-1201). Outside a secret base → immediate FALSE (1:1). */
function IsLargeBreakableDecoration(metatileId: number, checkBase: boolean): boolean {
  if (!CurMapIsSecretBase()) return false;
  if (!checkBase) {
    if (metatileId === METATILE_SecretBase_SandOrnament_Top || metatileId === METATILE_SecretBase_SandOrnament_TopWall) return true;
    if (metatileId === METATILE_SecretBase_BreakableDoor_TopClosed) return true;
  } else {
    if (metatileId === METATILE_SecretBase_SandOrnament_Base1) return true;
    if (metatileId === METATILE_SecretBase_BreakableDoor_BottomClosed) return true;
  }
  return false;
}

/** 1:1 decomp `SkipCopyingMetatileFromSavedMap(u16 *mapBlock, u16 mapWidth,
 *  u8 yMode)` (fieldmap.c:827-840). The decomp passes a POINTER to the cell of
 *  sBackupMapData; we pass the equivalent linear index (same ±mapWidth
 *  offsets). yMode 0xFF → FALSE (= always copy). */
function SkipCopyingMetatileFromSavedMap(blockIdx: number, mapWidth: number, yMode: number): boolean {
  if (yMode === 0xFF) return false;
  if (yMode === 0) blockIdx -= mapWidth;
  else blockIdx += mapWidth;
  if (IsLargeBreakableDecoration(UNPACK_METATILE(sBackupMapData[blockIdx]), yMode !== 0) === true) return true;
  return false;
}

// 1:1 decomp `enum { LONG_GRASS_NONE, FIELD, BASE_LEFT, BASE_CENTER, BASE_RIGHT }`
// (fldeff_cut.c:394-401).
const LONG_GRASS_NONE = 0;
const LONG_GRASS_FIELD = 1;
const LONG_GRASS_BASE_LEFT = 2;
const LONG_GRASS_BASE_CENTER = 3;
const LONG_GRASS_BASE_RIGHT = 4;

/** 1:1 decomp `GetLongGrassCaseAt(s16 x, s16 y)` (fldeff_cut.c:403-417).
 *  Exported: shared between LoadSavedMapView (here) and the Cut-grass subsystem
 *  (fldeff_cut.ts SetCutGrassMetatiles/HandleLongGrassOnHyper). */
export function GetLongGrassCaseAt(x: number, y: number): number {
  const metatileId = MapGridGetMetatileIdAt(x, y);
  if (metatileId === METATILE_General_Grass) return LONG_GRASS_FIELD;
  else if (metatileId === METATILE_Fortree_SecretBase_LongGrass_TopLeft) return LONG_GRASS_BASE_LEFT;
  else if (metatileId === METATILE_Fortree_SecretBase_LongGrass_TopMid) return LONG_GRASS_BASE_CENTER;
  else if (metatileId === METATILE_Fortree_SecretBase_LongGrass_TopRight) return LONG_GRASS_BASE_RIGHT;
  else return LONG_GRASS_NONE;
}

/** 1:1 decomp `FixLongGrassMetatilesWindowTop(s16 x, s16 y)` (fldeff_cut.c:592). */
function FixLongGrassMetatilesWindowTop(x: number, y: number): void {
  const metatileBehavior = MapGridGetMetatileBehaviorAt(x, y);
  if (MetatileBehavior_IsLongGrass_Duplicate(metatileBehavior)) {
    switch (GetLongGrassCaseAt(x, y + 1)) {
      case LONG_GRASS_FIELD:
        MapGridSetMetatileIdAt(x, y + 1, METATILE_Fortree_LongGrass_Root);
        break;
      case LONG_GRASS_BASE_LEFT:
        MapGridSetMetatileIdAt(x, y + 1, METATILE_Fortree_SecretBase_LongGrass_BottomLeft);
        break;
      case LONG_GRASS_BASE_CENTER:
        MapGridSetMetatileIdAt(x, y + 1, METATILE_Fortree_SecretBase_LongGrass_BottomMid);
        break;
      case LONG_GRASS_BASE_RIGHT:
        MapGridSetMetatileIdAt(x, y + 1, METATILE_Fortree_SecretBase_LongGrass_BottomRight);
        break;
    }
  }
}

/** 1:1 decomp `FixLongGrassMetatilesWindowBottom(s16 x, s16 y)` (fldeff_cut.c
 *  :615-639). */
function FixLongGrassMetatilesWindowBottom(x: number, y: number): void {
  if (MapGridGetMetatileIdAt(x, y) === METATILE_General_Grass) {
    const metatileBehavior = MapGridGetMetatileBehaviorAt(x, y + 1);
    if (MetatileBehavior_IsLongGrassSouthEdge(metatileBehavior)) {
      const metatileId = MapGridGetMetatileIdAt(x, y + 1);
      switch (metatileId) {
        case METATILE_Fortree_LongGrass_Root:
          MapGridSetMetatileIdAt(x, y + 1, METATILE_General_Grass);
          break;
        case METATILE_Fortree_SecretBase_LongGrass_BottomLeft:
          MapGridSetMetatileIdAt(x, y + 1, METATILE_Fortree_SecretBase_LongGrass_TopLeft);
          break;
        case METATILE_Fortree_SecretBase_LongGrass_BottomMid:
          MapGridSetMetatileIdAt(x, y + 1, METATILE_Fortree_SecretBase_LongGrass_TopMid);
          break;
        case METATILE_Fortree_SecretBase_LongGrass_BottomRight:
          MapGridSetMetatileIdAt(x, y + 1, METATILE_Fortree_SecretBase_LongGrass_TopRight);
          break;
      }
    }
  }
}

/** 1:1 decomp `LoadSavedMapView(void)` (fieldmap.c:472-510).
 *  If the save view is not empty, re-injects the 14×15 saved metatiles
 *  into sBackupMapData (with yMode handling for the breakable decorations +
 *  long-grass top/bottom fixups), then ClearSavedMapView.
 *
 *  The decomp uses `i` and `j` AFTER the loops: on exit from the double
 *  loop `for (i = y; i < y + MAP_OFFSET_H; i++)`, C has `i == y + MAP_OFFSET_H`
 *  → reproduced exactly via `iAfter` in the test of the second loop. */
export function LoadSavedMapView(): void {
  const mapView = _mapView();
  if (!SavedMapViewIsEmpty()) {
    if (!gMapHeader) return;
    const mapHeight = gMapHeader.mapLayout.height;
    const width = gBackupMapLayout.width;
    const x = GetSaveBlock1().pos.x;
    const y = GetSaveBlock1().pos.y;
    let mapViewIdx = 0;
    let i = y;
    for (i = y; i < y + MAP_OFFSET_H; i++) {
      let yMode: number;
      if (i === y && i !== 0) yMode = 0;
      else if (i === y + MAP_OFFSET_H - 1 && i !== mapHeight - 1) yMode = 1;
      else yMode = 0xFF;

      for (let j = x; j < x + MAP_OFFSET_W; j++) {
        const blockIdx = j + width * i;
        if (!SkipCopyingMetatileFromSavedMap(blockIdx, width, yMode)) {
          sBackupMapData[blockIdx] = mapView[mapViewIdx];
        }
        mapViewIdx++;
      }
    }
    // 1:1 decomp: `i` is here `y + MAP_OFFSET_H` (post-loop C value).
    const iAfter = i;
    for (let j = x; j < x + MAP_OFFSET_W; j++) {
      if (y !== 0) FixLongGrassMetatilesWindowTop(j, y - 1);
      if (iAfter < mapHeight - 1) FixLongGrassMetatilesWindowBottom(j, y + MAP_OFFSET_H - 1);
    }
    ClearSavedMapView();
  }
}

/** 1:1 decomp `InitMapFromSavedGame(void)` (fieldmap.c:78-86).
 *  Variant of InitMap used ONLY when resuming a save (= decomp
 *  CB2_ContinueSavedGame), NEVER on a normal warp (= InitMap) → avoids
 *  re-injecting a stale mapView into another map.
 *
 *  STRICT decomp order (critical): InitMapLayoutData → [SecretBase deferred] →
 *  LoadSavedMapView → RunOnLoadMapScript → [TVScreens deferred]. LoadSavedMapView
 *  MUST precede RunOnLoadMapScript (otherwise the setmetatile calls of the ON_LOAD script
 *  would be overwritten by the saved view). */
export function InitMapFromSavedGame(): void {
  if (!gMapHeader) throw new Error('InitMapFromSavedGame: gMapHeader is null (call loadMapByName first)');
  InitMapLayoutData(gMapHeader);
  // InitSecretBaseAppearance(FALSE) + SetOccupiedSecretBaseEntranceMetatiles
  //   (gMapHeader.events): Secret Base subsystem DEFERRED (no-op 1:1 for all
  //   the supported maps; InitMap() already marks SetOccupied... TODO Phase 4.7
  //   — consistent, honest WORKING-MODE r.2).
  LoadSavedMapView();
  if (_runOnLoadMapScriptHook) _runOnLoadMapScriptHook();
  // UpdateTVScreensOnMap(gBackupMapLayout.width, gBackupMapLayout.height):
  //   TV subsystem DEFERRED (no-op 1:1; no TV on the supported maps).
}

/** 1:1 decomp `InitBattlePyramidMap(bool8 setPlayerPosition)` (fieldmap.c:88-92):
 *    CpuFastFill16(MAPGRID_UNDEFINED, sBackupMapData, sizeof(sBackupMapData));
 *    GenerateBattlePyramidFloorLayout(sBackupMapData, setPlayerPosition);
 *  Our `sBackupMapData` = `gBackupMapLayout.map` (same buffer). Post-game content (Battle
 *  Pyramid) — the generation is faithful; see battle_pyramid.ts for the data limit (layouts). */
export function InitBattlePyramidMap(setPlayerPosition: boolean): void {
  gBackupMapLayout.map.fill(MAPGRID_UNDEFINED);
  GenerateBattlePyramidFloorLayout(gBackupMapLayout.map, setPlayerPosition);
}

/** 1:1 decomp `InitTrainerHillMap(void)` (fieldmap.c:94-98):
 *    CpuFastFill16(MAPGRID_UNDEFINED, sBackupMapData, sizeof(sBackupMapData));
 *    GenerateTrainerHillFloorLayout(sBackupMapData);
 *  Our `sBackupMapData` = `gBackupMapLayout.map`. Post-game content (Trainer Hill);
 *  see trainer_hill.ts for the data limit (floor layouts). */
export function InitTrainerHillMap(): void {
  gBackupMapLayout.map.fill(MAPGRID_UNDEFINED);
  GenerateTrainerHillFloorLayout(gBackupMapLayout.map);
}

/** Helper: prefetches the map headers of the immediate connections of a map.
 *  Async, fire-and-forget. Errors are silent (= warning logged). */
async function prefetchConnections(header: MapHeader): Promise<void> {
  if (!header.connections || header.connections.length === 0) return;
  // Phase 4.10 fix bug 1: depth-2 prefetch. Loads depth 1 (= immediate
  // connections of `header`) then depth 2 (= the connections of each). This
  // guarantees that at the next cross-border from this map, the connections
  // of the new map are already cached → InitBackupMapLayoutConnections fills
  // properly (= no MAPGRID_UNDEFINED border).
  const depth1 = await Promise.all(
    header.connections
      .filter(c => c.direction >= CONNECTION_SOUTH && c.direction <= CONNECTION_EAST)
      .map(c => loadMapHeader(c.destMap).catch((e: unknown) => {
        console.warn(`[map-loader] prefetchConnections failed for ${c.destMap}:`, e);
        return null;
      })),
  );
  // Depth 2 prefetch (parallel for all the targets, deduped via Set).
  const depth2 = new Set<string>();
  for (const h of depth1) {
    if (!h) continue;
    for (const c of h.connections) {
      if (c.direction >= CONNECTION_SOUTH && c.direction <= CONNECTION_EAST
          && c.destMap !== header.id) {
        depth2.add(c.destMap);
      }
    }
  }
  if (depth2.size > 0) {
    await Promise.all(
      [...depth2].map(d => loadMapHeader(d).catch((e: unknown) => {
        console.warn(`[map-loader] prefetchConnections depth-2 failed for ${d}:`, e);
        return null;
      })),
    );
  }
}

/** Sync helper: copy the secondary tileset to VRAM only. Used by
 *  TransitionToConnection (= primary stays in VRAM, only the secondary differs).
 *  1:1 decomp `CopySecondaryTilesetToVramUsingHeap`. */
function CopySecondaryTilesetToVram(mapLayout: MapLayout): void {
  if (!mapLayout.secondaryTileset) return;
  CopyTilesetToVram(
    mapLayout.secondaryTileset,
    NUM_TILES_TOTAL - NUM_TILES_IN_PRIMARY,
    NUM_TILES_IN_PRIMARY,
  );
}

/** Sync helper: load the secondary palette only. 1:1 decomp `LoadSecondaryTilesetPalette`. */
function LoadSecondaryTilesetPalette(mapLayout: MapLayout): void {
  if (!mapLayout.secondaryTileset) return;
  const PLTT_SIZE_4BPP = 32;
  LoadTilesetPalette(
    mapLayout.secondaryTileset,
    NUM_PALS_IN_PRIMARY * 16,
    (NUM_PALS_TOTAL - NUM_PALS_IN_PRIMARY) * PLTT_SIZE_4BPP,
  );
}

// ─── 1:1 decomp fieldmap.c MapGridGet* ──────────────────────────────────────

/** 1:1 decomp `AreCoordsWithinMapGridBounds(x, y)` (fieldmap.c:62). */
function AreCoordsWithinMapGridBounds(x: number, y: number): boolean {
  return x >= 0 && x < gBackupMapLayout.width && y >= 0 && y < gBackupMapLayout.height;
}

/** 1:1 decomp `GetBorderBlockAt(x, y)` (fieldmap.c:51-60).
 *  Border = 2x2 metatile pattern repeated outside the map. */
function GetBorderBlockAt(x: number, y: number): number {
  if (!gMapHeader) return MAPGRID_UNDEFINED;
  const border = gMapHeader.mapLayout.border;
  const i = ((x + 1) & 1) + ((y + 1) & 1) * 2;
  return border[i] | MAPGRID_IMPASSABLE;
}

/** 1:1 decomp `GetMapGridBlockAt(x, y)` (fieldmap.c:64). */
function GetMapGridBlockAt(x: number, y: number): number {
  if (AreCoordsWithinMapGridBounds(x, y)) {
    return gBackupMapLayout.map[x + gBackupMapLayout.width * y];
  }
  return GetBorderBlockAt(x, y);
}

/** 1:1 decomp `MapGridGetElevationAt(x, y)` (fieldmap.c:345-353). */
export function MapGridGetElevationAt(x: number, y: number): number {
  const block = GetMapGridBlockAt(x, y);
  if (block === MAPGRID_UNDEFINED) return 0;
  return UNPACK_ELEVATION(block);
}

/** 1:1 decomp `MapGridGetCollisionAt(x, y)` (fieldmap.c:355-363). */
export function MapGridGetCollisionAt(x: number, y: number): number {
  const block = GetMapGridBlockAt(x, y);
  if (block === MAPGRID_UNDEFINED) return 1;  // TRUE = impassable
  return UNPACK_COLLISION(block);
}

/** 1:1 decomp `MapGridGetMetatileIdAt(x, y)` (fieldmap.c:365-373). */
export function MapGridGetMetatileIdAt(x: number, y: number): number {
  const block = GetMapGridBlockAt(x, y);
  if (block === MAPGRID_UNDEFINED) {
    return UNPACK_METATILE(GetBorderBlockAt(x, y));
  }
  return UNPACK_METATILE(block);
}

/** 1:1 decomp `MapGridGetMetatileBehaviorAt(x, y)` (fieldmap.c:375-379). */
export function MapGridGetMetatileBehaviorAt(x: number, y: number): number {
  const metatile = MapGridGetMetatileIdAt(x, y);
  return UNPACK_BEHAVIOR(GetMetatileAttributesById(metatile));
}

/** 1:1 decomp `MapGridGetMetatileLayerTypeAt(x, y)` (fieldmap.c:381-385). */
export function MapGridGetMetatileLayerTypeAt(x: number, y: number): number {
  const metatile = MapGridGetMetatileIdAt(x, y);
  return UNPACK_LAYER_TYPE(GetMetatileAttributesById(metatile));
}

/** 1:1 decomp `GetMetatileAttributesById(metatile)` (fieldmap.c:409-426). */
export function GetMetatileAttributesById(metatile: number): number {
  if (!gMapHeader) return MB_INVALID;
  if (metatile < NUM_METATILES_IN_PRIMARY) {
    return gMapHeader.mapLayout.primaryTileset.metatileAttributes[metatile] ?? MB_INVALID;
  }
  if (metatile < NUM_METATILES_TOTAL) {
    return gMapHeader.mapLayout.secondaryTileset.metatileAttributes[metatile - NUM_METATILES_IN_PRIMARY] ?? MB_INVALID;
  }
  return MB_INVALID;
}

/** 1:1 decomp `MapGridSetMetatileIdAt(x, y, metatile)` (fieldmap.c:387-397). */
export function MapGridSetMetatileIdAt(x: number, y: number, metatile: number): void {
  if (AreCoordsWithinMapGridBounds(x, y)) {
    const i = x + y * gBackupMapLayout.width;
    gBackupMapLayout.map[i] = (gBackupMapLayout.map[i] & MAPGRID_ELEVATION_MASK)
      | (metatile & ~MAPGRID_ELEVATION_MASK);
  }
}

/** 1:1 decomp `MapGridSetMetatileEntryAt(x, y, metatile)` (fieldmap.c:399-407). */
export function MapGridSetMetatileEntryAt(x: number, y: number, metatile: number): void {
  if (AreCoordsWithinMapGridBounds(x, y)) {
    gBackupMapLayout.map[x + gBackupMapLayout.width * y] = metatile;
  }
}

/** 1:1 decomp `MapGridSetMetatileImpassabilityAt(x, y, impassable)` (fieldmap.c:816-825). */
export function MapGridSetMetatileImpassabilityAt(x: number, y: number, impassable: boolean): void {
  if (AreCoordsWithinMapGridBounds(x, y)) {
    const i = x + gBackupMapLayout.width * y;
    if (impassable) {
      gBackupMapLayout.map[i] |= MAPGRID_COLLISION_MASK;
    } else {
      gBackupMapLayout.map[i] &= ~MAPGRID_COLLISION_MASK;
    }
  }
}

// ─── 1:1 decomp fieldmap.c CopyMapTilesetsToVram + LoadMapTilesetPalettes ──

/** 1:1 decomp `CopyTilesetToVram(tileset, numTiles, offset)` (fieldmap.c:845-851):
 *  `LoadBgTiles(2, tileset->tiles, numTiles * 32, offset)` direct (DMA, no heap).
 *  numTiles * 32 = bytes (4bpp 8x8 = 32 bytes/tile); offset = tile slot in BG charBase 2.
 *  Our tileset PNG is already decompressed → no LZ77 decompression. */
function CopyTilesetToVram(tileset: Tileset | null, numTiles: number, offset: number): void {
  if (!tileset) return;
  LoadBgTiles(2, tileset.tiles, numTiles * 32, offset);
}

/** 1:1 decomp `CopyTilesetToVramUsingHeap(tileset, numTiles, offset)` (fieldmap.c:853-862):
 *    if (!tileset->isCompressed) LoadBgTiles(...); else DecompressAndLoadBgGfxUsingHeap(...).
 *  Our PNG tilesets are ALWAYS uncompressed (isCompressed=false) → LoadBgTiles branch
 *  (= identical to CopyTilesetToVram here, the heap/DMA distinction has no meaning here). */
function CopyTilesetToVramUsingHeap(tileset: Tileset | null, numTiles: number, offset: number): void {
  if (!tileset) return;
  LoadBgTiles(2, tileset.tiles, numTiles * 32, offset);
}

/** 1:1 decomp `LoadTilesetPalette(tileset, destOffset, size)` (fieldmap.c:875-898).
 *  - Primary: load BLACK at destOffset[0], then palettes[0]+1..end (= 16 colors -1).
 *  - Secondary: load palettes[NUM_PALS_IN_PRIMARY=6]..end.
 *
 *  destOffset = flat palette index in gPlttBuffer (0..511, BG = 0..255).
 *  size = bytes (= numColors * 2). */
function LoadTilesetPalette(tileset: Tileset | null, destOffset: number, size: number): void {
  if (!tileset) return;
  const PLTT_SIZEOF_1 = 2;  // 1 RGB15 = 2 bytes

  if (tileset.isSecondary === false) {
    // Primary: loadBlack at destOffset[0], then tileset.palettes[0]+1 (= skip
    // first color = make transparent) for the rest of size.
    const black = new Uint16Array([0]);
    LoadPalette(black, destOffset, PLTT_SIZEOF_1);
    // tileset.palettes[0] is bank 0 (16 colors). We skip [0] and load [1..15] +
    // the following banks until size is reached.
    // Our simplified version: flatten palettes[0..NUM_PALS_IN_PRIMARY-1] and
    // skip the first color (= replaced by black).
    const flat = flattenPaletteBanks(tileset.palettes, 0, NUM_PALS_IN_PRIMARY);
    // size - PLTT_SIZEOF_1 = remaining bytes = (NUM_PALS_IN_PRIMARY * 16 - 1) * 2.
    // 1:1 decomp bound check (Audit BIG section 2.7): if the map does not use
    // all the banks (= tileset.palettes.length < NUM_PALS_IN_PRIMARY), `flat`
    // holds zero banks at the end. Without a cap, we would overwrite valid entries
    // of the previous map with zeros → tile color stomping.
    // → Cap restEntries at the real size of flat (= numBanks*16 - 1 skipFirst).
    const flatMaxEntries = Math.max(0, flat.length - 1);
    const restEntries = Math.min((size - PLTT_SIZEOF_1) / 2, flatMaxEntries);
    LoadPalette(flat.subarray(1, 1 + restEntries), destOffset + 1, restEntries * 2);
    ApplyGlobalTintToPaletteEntries(destOffset + 1, restEntries);  // no-op Emerald (1:1 decomp)
  } else {
    // Secondary: load palettes[NUM_PALS_IN_PRIMARY=6]..up to size.
    // Decomp: `LoadPalette(tileset->palettes[NUM_PALS_IN_PRIMARY], destOffset, size);`
    // It is a pointer cast → 16 u16 per bank, we flatten palettes[6..12] = 7 banks.
    const flat = flattenPaletteBanks(tileset.palettes, NUM_PALS_IN_PRIMARY, NUM_PALS_TOTAL);
    // 1:1 decomp bound check (Audit BIG section 2.7): cap numEntries at the
    // available tileset.palettes banks to avoid writing zeros over
    // valid entries.
    const numEntries = Math.min(size / 2, flat.length);
    LoadPalette(flat.subarray(0, numEntries), destOffset, numEntries * 2);
    ApplyGlobalTintToPaletteEntries(destOffset, numEntries);  // no-op Emerald (1:1 decomp)
  }
}

/** 1:1 decomp `ApplyGlobalTintToPaletteSlot(u8 slot, u8 count)` (fieldmap.c:870-873):
 *  an EMPTY function marked UNUSED in the decomp (FRLG global tint vestige). Ported 1:1 = no-op. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ApplyGlobalTintToPaletteSlot(_slot: number, _count: number): void {
}

/** 1:1 decomp `ApplyGlobalTintToPaletteEntries(u16 offset, u16 size)` (fieldmap.c:865-868):
 *  an EMPTY function for Emerald (the FRLG global tint is not implemented there). Ported 1:1 = no-op.
 *  Called by LoadTilesetPalette after each LoadPalette (= decomp call structure). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ApplyGlobalTintToPaletteEntries(_offset: number, _size: number): void {
}

/** Flattens N palette banks (16 colors each) into a single Uint16Array. */
function flattenPaletteBanks(banks: Uint16Array[], startBank: number, endBank: number): Uint16Array {
  const numBanks = endBank - startBank;
  const out = new Uint16Array(numBanks * 16);
  for (let b = 0; b < numBanks; b++) {
    const src = banks[startBank + b];
    if (src) out.set(src.subarray(0, 16), b * 16);
  }
  return out;
}

/** 1:1 decomp `CopyPrimaryTilesetToVram(mapLayout)` (fieldmap.c:900-903).
 *  (CopySecondaryTilesetToVram + LoadSecondaryTilesetPalette already exist above,
 *  helpers of TransitionToConnection.) */
export function CopyPrimaryTilesetToVram(mapLayout: MapLayout | null): void {
  if (!mapLayout) return;
  CopyTilesetToVram(mapLayout.primaryTileset, NUM_TILES_IN_PRIMARY, 0);
}

/** 1:1 decomp `CopySecondaryTilesetToVramUsingHeap(mapLayout)` (fieldmap.c:910-913). */
export function CopySecondaryTilesetToVramUsingHeap(mapLayout: MapLayout | null): void {
  if (!mapLayout) return;
  CopyTilesetToVramUsingHeap(mapLayout.secondaryTileset, NUM_TILES_TOTAL - NUM_TILES_IN_PRIMARY, NUM_TILES_IN_PRIMARY);
}

/** 1:1 decomp `CopyMapTilesetsToVram(mapLayout)` (fieldmap.c:925-932): loads the primary +
 *  secondary tilesets into VRAM (UsingHeap variants in the decomp; here = LoadBgTiles
 *  direct, the heap distinction has no meaning).
 *  Extension: sets the tileset animation callbacks via setPrimary/SecondaryTilesetAnimCallback
 *  (tileset-anims.ts), routed by tileset.name. InitTilesetAnimations() is called AFTER. */
export function CopyMapTilesetsToVram(mapLayout: MapLayout | null): void {
  if (!mapLayout) return;
  CopyTilesetToVramUsingHeap(mapLayout.primaryTileset, NUM_TILES_IN_PRIMARY, 0);
  CopyTilesetToVramUsingHeap(mapLayout.secondaryTileset, NUM_TILES_TOTAL - NUM_TILES_IN_PRIMARY, NUM_TILES_IN_PRIMARY);
  setPrimaryTilesetAnimCallback(mapLayout.primaryTileset?.name ?? '');
  setSecondaryTilesetAnimCallback(mapLayout.secondaryTileset?.name ?? '');
}

/** 1:1 decomp `LoadPrimaryTilesetPalette(mapLayout)` (fieldmap.c:915-918):
 *    LoadTilesetPalette(primaryTileset, BG_PLTT_ID(0), NUM_PALS_IN_PRIMARY * PLTT_SIZE_4BPP).
 *  Our BG_PLTT_ID(0) = 0; PLTT_SIZE_4BPP = 32 (16 colors × 2 bytes). */
function LoadPrimaryTilesetPalette(mapLayout: MapLayout | null): void {
  if (!mapLayout) return;
  LoadTilesetPalette(mapLayout.primaryTileset, 0, NUM_PALS_IN_PRIMARY * 32);
}

/** 1:1 decomp `LoadMapTilesetPalettes(mapLayout)` (fieldmap.c:934-941).
 *  Banks 0-5 primary + banks 6-12 secondary = 13 banks total = 13 * 16 colors
 *  = 208 entries in gPlttBuffer (BG slots 0-207). */
export function LoadMapTilesetPalettes(mapLayout: MapLayout | null): void {
  if (!mapLayout) return;
  LoadPrimaryTilesetPalette(mapLayout);
  LoadSecondaryTilesetPalette(mapLayout);
}

// Note: DrawMetatile + buffers gOverworldTilemapBuffer_Bg* + flushOverworldTilemaps
// + clearOverworldTilemaps are now in `field-camera.ts` (= 1:1 decomp
// field_camera.c:245-310, their real home). DrawMetatileAt / DrawWholeMapView /
// RedrawMapSlice* / MapPosToBgTilemapOffset were already there. GetMapConnection is
// moved to `game/overworld.ts` (overworld.c:740). So this file now keeps only
// fieldmap.c (+ our own async loading glue) → future `game/fieldmap.ts`.


// ─── SetCurrentMapLayout 1:1 (fieldmap.c) — former engine/field/map-layout-swap.ts (batch 13) ──
// ⚠️ DEBT: _LAYOUT_IDX_TO_ID is EMPTY (the idx → layoutId mapping must be extracted from
// include/constants/layouts.h) → setmaplayoutindex warns and is a no-op. gMapHeader and
// loadLayout are local to this file (imports of the former module removed).
/** Array idx → layoutId for Em (= 1:1 data/layouts/layouts.h enum order).
 *  TODO extraction: generate this mapping from the decomp `include/constants/layouts.h`
 *  via a build step. For now: empty (= future). */
const _LAYOUT_IDX_TO_ID: ReadonlyMap<number, string> = new Map();

/** 1:1 decomp `SetCurrentMapLayout(layoutId)` (fieldmap.c).
 *  Swaps the current layout + triggers a BG re-render. */
export async function SetCurrentMapLayout(layoutIdx: number): Promise<void> {
  // Stored demand request — the field scene polls this value.
  (globalThis as Record<string, unknown>).gPendingMapLayoutIndex = layoutIdx;

  const layoutId = _LAYOUT_IDX_TO_ID.get(layoutIdx);
  if (!layoutId) {
    console.warn(`[map-layout-swap] layoutIdx ${layoutIdx} not in _LAYOUT_IDX_TO_ID — TODO extract from decomp layouts.h`);
    return;
  }

  try {
    const newLayout = await loadLayout(layoutId);
    // 1:1 decomp: update gMapHeader.mapLayout in place. The field scene
    // detects the change via the gPendingMapLayoutIndex flag and re-renders BG.
    (gMapHeader as unknown as { mapLayout: unknown }).mapLayout = newLayout;
    (gMapHeader as unknown as { mapLayoutId: string }).mapLayoutId = layoutId;
    console.log(`[map-layout-swap] swapped to layout '${layoutId}' (idx=${layoutIdx})`);
    // Signals the field scene that it must re-render.
    (globalThis as Record<string, unknown>).gMapLayoutReloadRequested = true;
  } catch (e) {
    console.warn(`[map-layout-swap] failed to load layout '${layoutId}':`, e);
  }
}

// Auto-registers on globalThis for script-opcode.
(globalThis as { __mapLayoutSwap?: Record<string, unknown> }).__mapLayoutSwap = {
  SetCurrentMapLayout,
};
