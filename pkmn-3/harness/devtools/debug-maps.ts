// ─────────────────────────────────────────────────────────────────────────────
//   DEVTOOLS — 3 hand-made test maps (MAP_DEBUG_1/2/3) to exercise ALL
//   the HMs / field moves without crossing Hoenn.  NOT 1:1 (isolated harness layer).
//
//   Contract respected:
//     • NO writes into public/decomp/em (game data intact): the maps
//         are built IN MEMORY from EXISTING tilesets (loadTileset);
//         Debug_2 simply reuses the official Pokémon Center layout.
//     • The ONLY engine hook point = `setDebugMapProvider` (fieldmap.ts,
//         marked DEVTOOLS) which, if armed, serves a MapHeader when mapId starts with
//         'MAP_DEBUG_'.  Not armed in prod → total no-op.
//     • Debug_1's encounters are injected via `InitWildEncountersFromJson`
//         (we RE-read the real JSON + ADD the byMap['MAP_DEBUG_1'] key in memory).
//
//   Access: `dev.debugMap(1|2|3)` in the console, or `scope.gotoMap('MAP_DEBUG_1', x, y)`
//   (works by itself once the provider is armed — __devGotoMap → executeWarp →
//   loadMapByName → provider).
//
//   The metatile/behavior IDs are DERIVED from the game's tables (checked against
//   the maps that use gTileset_General/gTileset_Cave/gTileset_Underwater — cf.
//   comments per tile); no magic value without provenance.
// ─────────────────────────────────────────────────────────────────────────────

import {
  loadTileset, loadLayout, setDebugMapProvider,
  type MapHeader, type MapLayout, type ObjectEventTemplate,
  type WarpEvent, type CoordEvent, type BgEvent, type MapConnection,
} from '../../src/fieldmap';
import { InitWildEncountersFromJson } from '../../src/wild_encounter';
import { gPlayerAvatar } from '../../src/field_player_avatar';
import { PLAYER_AVATAR_FLAG_UNDERWATER, PLAYER_AVATAR_FLAG_SURFING } from '../../include/global.fieldmap';

// ─── Packing MAPGRID (1:1 fieldmap.c : metatileId 10b | collision 2b | elevation 4b) ──
const MAPGRID_METATILE = 0x03FF;
function block(metatileId: number, collision: number, elevation: number): number {
  return (metatileId & MAPGRID_METATILE) | ((collision & 0x3) << 10) | ((elevation & 0xF) << 12);
}

// ─── Tile palette — cave (primary gTileset_General 0-511 + secondary gTileset_Cave 512-925) ──
// Behaviors checked via the attribute .bin files (metatile_behaviors.json) + real usage
// (GraniteCave/AlteringCave = gTileset_Cave ; Route126/EverGrande = general water/waterfall).
type Cell = { id: number; coll: number; elev: number };
const T = {
  // gTileset_Cave (secondary) :
  FLOOR:   { id: 513, coll: 0, elev: 3 } as Cell,  // MB_CAVE 0x08 — cave floor (GraniteCave); encounters ON
  WALL:    { id: 537, coll: 1, elev: 0 } as Cell,  // cave wall (GraniteCave, coll1)
  BORDER:  { id: 529, coll: 0, elev: 0 } as Cell,  // off-map border (AlteringCave/GraniteCave = 529)
  LADDER:  { id: 517, coll: 0, elev: 3 } as Cell,  // MB_LADDER 0x61 — ladder (warp → Debug_2)
  // gTileset_General (primary) :
  GRASS:   { id: 13,  coll: 0, elev: 3 } as Cell,  // MB_TALL_GRASS 0x02 — land encounters
  WATER:   { id: 0x170, coll: 0, elev: 1 } as Cell,  // METATILE_General_CalmWater (metatile_labels.h:210) — 152 rendered a CLIFF (user glitch)
  DIVE:    { id: 0x14F, coll: 0, elev: 1 } as Cell,  // METATILE_General_RoughDeepWater (:233) — 334=RoughWater (not deep → dive broken)
  WF_TOP:  { id: 187, coll: 0, elev: 1 } as Cell,  // MB_WATERFALL 0x13 — top of waterfall (EverGrande)
  WF_BODY: { id: 185, coll: 0, elev: 1 } as Cell,  // MB_WATERFALL 0x13 — waterfall body
  SBSPOT:  { id: 416, coll: 1, elev: 0 } as Cell,  // MB_SECRET_BASE_SPOT_RED_CAVE 0x90 — Secret Power indent
};
// ─── Underwater palette (primary gTileset_General + secondary gTileset_Underwater) ──
const U = {
  SEAWEED:    { id: 513, coll: 0, elev: 3 } as Cell,  // MB_SEAWEED 0x22 — surfacing OK (the "hole")
  SEAWEED_NS: { id: 641, coll: 0, elev: 3 } as Cell,  // MB_SEAWEED_NO_SURFACING 0x2A — swimming OK, NO surfacing
  WALL:       { id: 512, coll: 1, elev: 0 } as Cell,  // impassable underwater terrain
  BORDER:     { id: 512, coll: 0, elev: 0 } as Cell,
};

// ─── Building a MapLayout from an ASCII grid + a legend ──────────
async function buildLayout(
  layoutId: string, rows: string[], legend: Record<string, Cell>,
  primaryGName: string, secondaryGName: string, border: Cell,
): Promise<MapLayout> {
  const height = rows.length;
  const width = rows[0].length;
  for (const r of rows) if (r.length !== width) {
    throw new Error(`[debug-maps] ${layoutId}: row width ${r.length} ≠ ${width} ('${r}')`);
  }
  const map = new Uint16Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = rows[y][x];
      const cell = legend[ch];
      if (!cell) throw new Error(`[debug-maps] ${layoutId}: char '${ch}' not in legend @(${x},${y})`);
      map[y * width + x] = block(cell.id, cell.coll, cell.elev);
    }
  }
  const [primary, secondary] = await Promise.all([
    loadTileset(primaryGName), loadTileset(secondaryGName),
  ]);
  const borderData = new Uint16Array([
    block(border.id, border.coll, border.elev), block(border.id, border.coll, border.elev),
    block(border.id, border.coll, border.elev), block(border.id, border.coll, border.elev),
  ]);
  return { id: layoutId, width, height, border: borderData, map, primaryTileset: primary, secondaryTileset: secondary };
}

// ─── Helper : ObjectEventTemplate (replicates the shape produced by loadMapHeader) ──
let _oeCounter = 0;
function oe(
  graphicsIdRaw: string, x: number, y: number, script: string, flagId: string,
  movementTypeRaw = 'MOVEMENT_TYPE_FACE_DOWN',
): ObjectEventTemplate {
  _oeCounter++;
  return {
    localId: _oeCounter, localIdRaw: `__LOCALID_${_oeCounter}`,
    graphicsId: 0, graphicsIdRaw, kind: 0,
    x, y, elevation: 3,
    movementType: 0, movementTypeRaw,
    movementRangeX: 0, movementRangeY: 0,
    trainerType: 0, trainerRange_berryTreeId: 0,
    script, flagId,
  };
}
function warp(x: number, y: number, destMap: string, warpId: number): WarpEvent {
  return { x, y, elevation: 3, warpId, destMap };
}
function conn(directionRaw: string, direction: number, destMap: string): MapConnection {
  return { direction, directionRaw, offset: 0, destMap };
}

// ══════════════════════════════════════════════════════════════════════════════
//   DEBUG_1 — dark cave (Flash): grass/surf/fishing/waterfall/dive/cut/strength/
//   rock-smash/secret base/hidden item/ladder→Debug_2/dive→Debug_3/escape warp.
// ══════════════════════════════════════════════════════════════════════════════
// Legend: # wall · . floor · g grass · ~ surf water · D deep water (dive) · ^ top
// of waterfall · w waterfall · L ladder (→Debug_2) · S secret base (Secret Power)
// 22 wide × 18 high. Objects (tree/rock/boulder/NPC) + hidden item placed by coords.
const DEBUG1_ROWS = [
  '######################', // 0
  '#....................#', // 1
  '#.gggg......~~~~~~~~.#', // 2   grass (2-5) · water (12-19)
  '#.gggg......~~~^^~~~.#', // 3   top of waterfall (15-16)
  '#.gggg......~~~ww~~~.#', // 4   waterfall
  '#...........~~~ww~~~.#', // 5   waterfall
  '#...........~~~~~~~~.#', // 6   bottom of waterfall / pool
  '#...........~~~~~~~~.#', // 7
  '#...........~~~~~~~~.#', // 8
  '#...........~~~DD~~~.#', // 9   dive pool (15-16)
  '#...........~~~DD~~~.#', // 10
  '#...........~~~~~~~~.#', // 11
  '#...........~~~~~~~~.#', // 12
  '#....................#', // 13
  '#..L.................#', // 14  ladder (3,14) → Debug_2
  '#....................#', // 15  start (10,15) · hidden item (6,15)
  '#S...................#', // 16  secret base (1,16) against the left wall
  '######################', // 17
];
const DEBUG1_LEGEND: Record<string, Cell> = {
  '#': T.WALL, '.': T.FLOOR, 'g': T.GRASS, '~': T.WATER, 'D': T.DIVE,
  '^': T.WF_TOP, 'w': T.WF_BODY, 'L': T.LADDER, 'S': T.SBSPOT,
};
export const DEBUG1_START = { x: 10, y: 15 };

async function buildDebug1(): Promise<MapHeader> {
  _oeCounter = 0;
  const layout = await buildLayout(
    'LAYOUT_DEBUG_1', DEBUG1_ROWS, DEBUG1_LEGEND,
    'gTileset_General', 'gTileset_Cave', T.BORDER,
  );
  // Official objects reused (_common scripts: EventScript_CutTree / EventScript_RockSmash).
  const objectEvents: ObjectEventTemplate[] = [
    oe('OBJ_EVENT_GFX_CUTTABLE_TREE', 8, 3, 'EventScript_CutTree', 'FLAG_TEMP_11', 'MOVEMENT_TYPE_LOOK_AROUND'),
    oe('OBJ_EVENT_GFX_BREAKABLE_ROCK', 8, 6, 'EventScript_RockSmash', 'FLAG_TEMP_12', 'MOVEMENT_TYPE_LOOK_AROUND'),
    // Strength boulder: script EventScript_StrengthBoulder (1:1 real maps FieryPath/SeafloorCavern/
    // VictoryRoad) → A facing the boulder = checkpartymove MOVE_STRENGTH → dofieldeffect FLDEFF_USE_STRENGTH
    // → setflag FLAG_SYS_USE_STRENGTH; then TryPushBoulder pushes it by collision.
    oe('OBJ_EVENT_GFX_PUSHABLE_BOULDER', 8, 10, 'EventScript_StrengthBoulder', 'FLAG_TEMP_13', 'MOVEMENT_TYPE_NONE'),
    // "Guide" NPC near the ladder (spawn NPC + static; the ladder does the warp). Real script
    // EventScript_TestSignpostMsg (MSGBOX_SIGN self-lock/release) → talking to it shows a message
    // and releases cleanly (as real maps give NPCs a real script, never a null ptr).
    oe('OBJ_EVENT_GFX_MAN_1', 5, 14, 'EventScript_TestSignpostMsg', '0'),
  ];
  const warps: WarpEvent[] = [
    warp(4, 15, 'MAP_DEBUG_2', 0),   // [0] arrival point from Debug_2 (bare floor, no re-trigger)
    warp(3, 14, 'MAP_DEBUG_2', 0),   // [1] LADDER tile (MB_LADDER) → Debug_2
  ];
  const bgEvents: BgEvent[] = [
    { x: 6, y: 15, elevation: 3, kind: 'hidden_item', playerFacingDir: 'BG_EVENT_PLAYER_FACING_ANY', script: '' },
    { x: 1, y: 16, elevation: 0, kind: 'secret_base', playerFacingDir: 'BG_EVENT_PLAYER_FACING_ANY', script: '' },
  ];
  const connections: MapConnection[] = [ conn('dive', 5, 'MAP_DEBUG_3') ];  // deep water → dive
  return {
    id: 'MAP_DEBUG_1', mapLayout: layout,
    events: { objectEvents, warps, coordEvents: [] as CoordEvent[], bgEvents },
    mapScripts: 'Debug1_MapScripts', connections,
    music: 'MUS_PETALBURG_WOODS', mapLayoutId: 'LAYOUT_DEBUG_1',
    regionMapSectionId: 'MAPSEC_GRANITE_CAVE',
    cave: true,                      // requires_flash → darkness + Flash testable
    weather: 'WEATHER_NONE', mapType: 'MAP_TYPE_UNDERGROUND',
    allowCycling: false, allowEscaping: true,  // allowEscaping → Escape Rope / Dig usable
    allowRunning: true, showMapName: false, battleType: 'MAP_BATTLE_SCENE_NORMAL',
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//   DEBUG_2 — "secret base with a PC": we REUSE the official Pokémon
//   Center layout (LAYOUT_POKEMON_CENTER_1F), which contains a REAL working PC (metatile
//   4 = MB_PC 0x83 → EventScript_PC → ported storage system). Secret base
//   PCs (MB_SECRET_BASE_PC 0xB0) do NOT trigger EventScript_PC (secret base
//   subsystem not ported) → this choice guarantees a PC that WORKS (cf. report).
// ══════════════════════════════════════════════════════════════════════════════
export const DEBUG2_START = { x: 7, y: 4 };
async function buildDebug2(): Promise<MapHeader> {
  _oeCounter = 0;
  const layout = await loadLayout('LAYOUT_POKEMON_CENTER_1F');  // 14×9, PC @(10,1), doors @(6-7,8)
  // Exit warp = door tiles (6-7, 8) → Debug_1 (arrives at Debug_1's warp[0]).
  const warps: WarpEvent[] = [
    warp(7, 8, 'MAP_DEBUG_1', 0),
    warp(6, 8, 'MAP_DEBUG_1', 0),
  ];
  return {
    id: 'MAP_DEBUG_2', mapLayout: layout,
    events: { objectEvents: [], warps, coordEvents: [] as CoordEvent[], bgEvents: [] as BgEvent[] },
    mapScripts: 'Debug2_MapScripts', connections: [] as MapConnection[],
    music: 'MUS_POKE_CENTER', mapLayoutId: 'LAYOUT_POKEMON_CENTER_1F',
    regionMapSectionId: 'MAPSEC_GRANITE_CAVE',
    cave: false, weather: 'WEATHER_NONE', mapType: 'MAP_TYPE_INDOOR',
    allowCycling: false, allowEscaping: false, allowRunning: false,
    showMapName: false, battleType: 'MAP_BATTLE_SCENE_NORMAL',
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//   DEBUG_3 — underwater mini-map (MAP_TYPE_UNDERWATER, required for surfacing).
//   Same dimensions as Debug_1: dive/surface PRESERVE (x,y) → the seaweed
//   area overlaps Debug_1's dive pool (cols 14-17, rows 8-11), so
//   we dive at (15,9)→(15,9) and surface → Debug_1's water (we stay surfing).
//   "central hole": the 4 central tiles (15-16, 9-10) = MB_SEAWEED (surfacing OK),
//   the ring around = MB_SEAWEED_NO_SURFACING (swimming OK, no surfacing). Rest = walls.
// ══════════════════════════════════════════════════════════════════════════════
// Legend: # wall · o no-surf seaweed (swim) · O seaweed (hole, surfacing) · rest wall.
const DEBUG3_ROWS = [
  '######################', // 0
  '######################', // 1
  '######################', // 2
  '######################', // 3
  '######################', // 4
  '######################', // 5
  '######################', // 6
  '######################', // 7
  '##############oooo####', // 8   no-surf seaweed ring (14-17)
  '##############oOOo####', // 9   central hole (15-16)
  '##############oOOo####', // 10  central hole
  '##############oooo####', // 11
  '######################', // 12
  '######################', // 13
  '######################', // 14
  '######################', // 15
  '######################', // 16
  '######################', // 17
];
const DEBUG3_LEGEND: Record<string, Cell> = {
  '#': U.WALL, 'o': U.SEAWEED_NS, 'O': U.SEAWEED,
};
export const DEBUG3_START = { x: 15, y: 9 };  // = central hole (aligned with Debug_1's pool)

async function buildDebug3(): Promise<MapHeader> {
  _oeCounter = 0;
  const layout = await buildLayout(
    'LAYOUT_DEBUG_3', DEBUG3_ROWS, DEBUG3_LEGEND,
    'gTileset_General', 'gTileset_Underwater', U.BORDER,
  );
  const connections: MapConnection[] = [ conn('emerge', 6, 'MAP_DEBUG_1') ];  // B → surfacing → Debug_1
  return {
    id: 'MAP_DEBUG_3', mapLayout: layout,
    events: { objectEvents: [] as ObjectEventTemplate[], warps: [] as WarpEvent[], coordEvents: [] as CoordEvent[], bgEvents: [] as BgEvent[] },
    mapScripts: 'Debug3_MapScripts', connections,
    music: 'MUS_UNDERWATER', mapLayoutId: 'LAYOUT_DEBUG_3',
    regionMapSectionId: 'MAPSEC_UNDERWATER_126',
    cave: false, weather: 'WEATHER_UNDERWATER_BUBBLES', mapType: 'MAP_TYPE_UNDERWATER',
    allowCycling: false, allowEscaping: false, allowRunning: false,
    showMapName: false, battleType: 'MAP_BATTLE_SCENE_NORMAL',
  };
}

// ─── Registry + cache (the provider is called once per map, then cached
//           by loadMapHeader). ────────────────────────────────────────────────────────
const _cache = new Map<string, MapHeader>();
async function provideDebugMap(mapId: string): Promise<MapHeader | null> {
  const hit = _cache.get(mapId);
  if (hit) return hit;
  let h: MapHeader | null = null;
  try {
    if (mapId === 'MAP_DEBUG_1') {
      // Encounters + escape warp set HERE (not only in dev.debugMap) → any
      // entry (scope.gotoMap, return from surfacing from Debug_3…) has them anyway.
      await ensureDebugEncounters();
      setEscapeWarpTo('MAP_DEBUG_1', DEBUG1_START.x, DEBUG1_START.y);
      h = await buildDebug1();
    } else if (mapId === 'MAP_DEBUG_2') h = await buildDebug2();
    else if (mapId === 'MAP_DEBUG_3') h = await buildDebug3();
  } catch (e) {
    console.error(`[debug-maps] build failed ${mapId}:`, e);
    return null;
  }
  if (h) _cache.set(mapId, h);
  return h;
}

// ─── Debug_1 encounters: injected into the engine (RE-init from the real JSON +
//           adding the key, without touching the file). 12/5/5/10 slots (land/water/rock/fish). ──
function mons(species: string, min: number, max: number, count: number): Array<{ min_level: number; max_level: number; species: string }> {
  return Array.from({ length: count }, () => ({ min_level: min, max_level: max, species }));
}
const DEBUG1_ENCOUNTERS = {
  land:       { encounter_rate: 20, mons: [
    ...mons('SPECIES_ZUBAT', 6, 10, 6), ...mons('SPECIES_GEODUDE', 6, 10, 4), ...mons('SPECIES_MAKUHITA', 7, 9, 2),
  ] },
  water:      { encounter_rate: 20, mons: mons('SPECIES_TENTACOOL', 10, 20, 5) },
  rock_smash: { encounter_rate: 20, mons: mons('SPECIES_GEODUDE', 8, 12, 5) },
  fishing:    { encounter_rate: 30, mons: [
    ...mons('SPECIES_MAGIKARP', 5, 10, 4), ...mons('SPECIES_TENTACOOL', 5, 15, 4), ...mons('SPECIES_WAILMER', 10, 20, 2),
  ] },
};
let _encountersInjected = false;
async function ensureDebugEncounters(): Promise<void> {
  if (_encountersInjected) return;
  try {
    const res = await fetch('/decomp/em/wild-encounters.json');
    const data = await res.json() as { byMap?: Record<string, unknown>; alteringCave?: unknown[] };
    data.byMap = data.byMap ?? {};
    data.byMap['MAP_DEBUG_1'] = DEBUG1_ENCOUNTERS;
    InitWildEncountersFromJson(data);
    _encountersInjected = true;
    console.log('[debug-maps] MAP_DEBUG_1 encounters injected (land/water/rock_smash/fishing)');
  } catch (e) {
    console.error('[debug-maps] encounter injection failed:', e);
  }
}

// ─── Escape warp (Escape Rope / Dig): Dig/EscapeRope read globalThis.__escapeWarp. ──
function setEscapeWarpTo(mapName: string, x: number, y: number): void {
  (globalThis as Record<string, unknown>).__escapeWarp = { mapName, x, y };
}

// ─── Wait (rAF poll) for a predicate, bounded. ────────────────────────────────────
function waitFor(pred: () => boolean, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (): void => {
      let ok = false; try { ok = pred(); } catch { ok = false; }
      if (ok) return resolve(true);
      if (performance.now() - start > timeoutMs) return resolve(false);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

let _installed = false;
/** Arms the debug-maps provider + exposes `dev.debugMap(1|2|3)`. Idempotent. */
export function installDebugMaps(): void {
  if (_installed) return;
  _installed = true;
  setDebugMapProvider(provideDebugMap);

  const dev = (globalThis as Record<string, unknown>).dev as Record<string, unknown> | undefined;
  const debugMap = async (n: number): Promise<string> => {
    await ensureDebugEncounters();
    const goto = (globalThis as Record<string, unknown>).__devGotoMap as
      ((mapId: string, x: number, y: number) => void) | undefined;
    if (!goto) return '[debug-maps] overworld not booted (__devGotoMap missing)';
    if (n === 1) {
      setEscapeWarpTo('MAP_DEBUG_1', DEBUG1_START.x, DEBUG1_START.y);  // Dig/Rope → back to Debug_1
      goto('MAP_DEBUG_1', DEBUG1_START.x, DEBUG1_START.y);
      return `[debug-maps] → MAP_DEBUG_1 (${DEBUG1_START.x},${DEBUG1_START.y}). Flash/Cut/Strength/Rock Smash/Surf/Fishing/Waterfall/Dive/secret base/hidden item/ladder→2.`;
    }
    if (n === 2) {
      goto('MAP_DEBUG_2', DEBUG2_START.x, DEBUG2_START.y);
      return `[debug-maps] → MAP_DEBUG_2 (Center: working PC @(10,1); doors (6-7,8)→Debug_1).`;
    }
    if (n === 3) {
      goto('MAP_DEBUG_3', DEBUG3_START.x, DEBUG3_START.y);
      // Direct goto: forces the dive state so rendering/movement are consistent
      // (the REAL test = dive from Debug_1's deep water; here best-effort).
      void waitFor(() => (globalThis as { gMapHeader?: { id?: string } }).gMapHeader?.id === 'MAP_DEBUG_3', 5000)
        .then((ok) => {
          if (ok) {
            gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_SURFING;
            gPlayerAvatar.flags |= PLAYER_AVATAR_FLAG_UNDERWATER;
          }
        });
      return `[debug-maps] → MAP_DEBUG_3 (underwater: swim over seaweed, B at the central hole (15-16,9-10) = surfacing → Debug_1). Ideally: DIVE from Debug_1.`;
    }
    return '[debug-maps] usage: dev.debugMap(1|2|3)';
  };
  if (dev) dev.debugMap = debugMap;
  (globalThis as Record<string, unknown>).__debugMap = debugMap;  // fallback if dev not ready yet
  console.log('[debug-maps] provider armed — dev.debugMap(1|2|3) or scope.gotoMap(\'MAP_DEBUG_1\', x, y)');
}
