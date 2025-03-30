// ─────────────────────────────────────────────────────────────────────────────
// battle_pyramid.c — FOCUSED port of the floor generation (Battle Pyramid, Frontier).
//
// Scope: GenerateBattlePyramidFloorLayout + its 3 helpers (GetPyramidFloorTemplateId,
// GetPyramidFloorLayoutOffsets, GetPyramidEntranceAndExitSquareIds) + the data tables.
// It is the dependency required by `InitBattlePyramidMap` (fieldmap.c). The rest of the Battle
// Pyramid (battles, items, scripts) is NOT ported — unplayable post-game content for now.
//
// ⚠️ Known (accepted) adaptation: the decomp reads `gMapLayouts[offset + LAYOUT_..._PYRAMID_FLOOR]`
// = up to 16 distinct floor layouts. Our extraction has only ONE layout
// (`BattleFrontier_BattlePyramidFloor`). We serve it for all offsets via `getPyramidFloorLayout`
// (degraded variety, LOGIC 1:1). When the 16 variants are extracted + indexed by offset,
// the generation will become perfect WITHOUT touching the logic below.
// ─────────────────────────────────────────────────────────────────────────────

import {
  gBackupMapLayout, MAP_OFFSET, MAPGRID_METATILE_ID_MASK,
  MAPGRID_ELEVATION_MASK, MAPGRID_COLLISION_MASK, loadLayout,
  type MapLayout,
} from './fieldmap';
import { RunOnLoadMapScript } from './script';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { OBJECT_EVENT_TEMPLATES_COUNT } from '../include/constants/global';
import { OBJ_EVENT_GFX_ITEM_BALL } from '../include/constants/event_objects';

// ─── Constants (1:1 decomp) ─────────────────────────────────────────────────
/** include/constants/battle_pyramid.h:20-22. */
const PYRAMID_FLOOR_SQUARES_WIDE = 4;
const PYRAMID_FLOOR_SQUARES_HIGH = 4;
const NUM_PYRAMID_FLOOR_SQUARES = PYRAMID_FLOOR_SQUARES_WIDE * PYRAMID_FLOOR_SQUARES_HIGH;
/** battle_pyramid.c:41. */
const NUM_LAYOUT_OFFSETS = 8;
/** include/constants/metatile_labels.h:74-75. */
const METATILE_BattlePyramid_Exit = 0x28E;
const METATILE_BattlePyramid_Floor = 0x28D;
/** FRONTIER_STAGES_PER_CHALLENGE (include/constants/battle_frontier.h). */
const FRONTIER_STAGES_PER_CHALLENGE = 7;

/** 1:1 decomp `MOD(a, n)` (include/global.h:103) : `(n & (n-1)) ? (a % n) : (a & (n-1))`. */
function MOD(a: number, n: number): number {
  return (n & (n - 1)) ? (a % n) : (a & (n - 1));
}

// ─── Data (1:1 decomp battle_pyramid.c) ───────────────────────────────────
/** 1:1 decomp `struct PyramidFloorTemplate` (battle_pyramid.c:53-61). */
interface PyramidFloorTemplate {
  numItems: number;
  numTrainers: number;
  itemPositions: number;
  trainerPositions: number;
  runMultiplier: number;
  layoutOffsets: readonly number[];  // [NUM_LAYOUT_OFFSETS]
}

// OBJ_POSITIONS_* (include/constants/battle_pyramid.h:27-31).
const U = 0;   // OBJ_POSITIONS_UNIFORM
const INE = 1; // OBJ_POSITIONS_IN_AND_NEAR_ENTRANCE
const IXE = 2; // OBJ_POSITIONS_IN_AND_NEAR_EXIT
const NXE = 4; // OBJ_POSITIONS_NEAR_EXIT

/** 1:1 decomp `sPyramidFloorTemplates[]` (battle_pyramid.c:107-237) — 16 templates. */
const sPyramidFloorTemplates: readonly PyramidFloorTemplate[] = [
  { numItems: 7, numTrainers: 3, itemPositions: U, trainerPositions: U,   runMultiplier: 128, layoutOffsets: [0, 0, 1, 1, 2, 2, 3, 3] },
  { numItems: 6, numTrainers: 3, itemPositions: U, trainerPositions: U,   runMultiplier: 128, layoutOffsets: [1, 1, 2, 2, 3, 3, 4, 4] },
  { numItems: 5, numTrainers: 3, itemPositions: U, trainerPositions: U,   runMultiplier: 120, layoutOffsets: [2, 2, 3, 3, 4, 4, 5, 5] },
  { numItems: 4, numTrainers: 4, itemPositions: U, trainerPositions: U,   runMultiplier: 120, layoutOffsets: [3, 3, 4, 4, 5, 5, 6, 6] },
  { numItems: 4, numTrainers: 4, itemPositions: U, trainerPositions: INE, runMultiplier: 112, layoutOffsets: [4, 4, 5, 5, 6, 6, 7, 7] },
  { numItems: 3, numTrainers: 5, itemPositions: U, trainerPositions: IXE, runMultiplier: 112, layoutOffsets: [5, 6, 7, 8, 9, 10, 11, 12] },
  { numItems: 3, numTrainers: 5, itemPositions: U, trainerPositions: U,   runMultiplier: 104, layoutOffsets: [6, 7, 8, 9, 10, 11, 12, 13] },
  { numItems: 2, numTrainers: 4, itemPositions: U, trainerPositions: INE, runMultiplier: 104, layoutOffsets: [7, 8, 9, 10, 11, 12, 13, 14] },
  { numItems: 4, numTrainers: 5, itemPositions: U, trainerPositions: IXE, runMultiplier: 96,  layoutOffsets: [8, 9, 10, 11, 12, 13, 14, 15] },
  { numItems: 3, numTrainers: 6, itemPositions: U, trainerPositions: NXE, runMultiplier: 96,  layoutOffsets: [8, 9, 10, 11, 12, 13, 14, 15] },
  { numItems: 2, numTrainers: 3, itemPositions: U, trainerPositions: U,   runMultiplier: 88,  layoutOffsets: [12, 13, 14, 12, 13, 14, 12, 13] },
  { numItems: 4, numTrainers: 5, itemPositions: U, trainerPositions: U,   runMultiplier: 88,  layoutOffsets: [11, 11, 11, 11, 11, 11, 11, 11] },
  { numItems: 3, numTrainers: 7, itemPositions: U, trainerPositions: U,   runMultiplier: 80,  layoutOffsets: [12, 12, 12, 12, 12, 12, 12, 12] },
  { numItems: 2, numTrainers: 4, itemPositions: U, trainerPositions: U,   runMultiplier: 80,  layoutOffsets: [13, 13, 13, 13, 13, 13, 13, 13] },
  { numItems: 3, numTrainers: 6, itemPositions: U, trainerPositions: U,   runMultiplier: 80,  layoutOffsets: [14, 14, 14, 14, 14, 14, 14, 14] },
  { numItems: 3, numTrainers: 8, itemPositions: U, trainerPositions: U,   runMultiplier: 80,  layoutOffsets: [15, 15, 15, 15, 15, 15, 15, 15] },
];

/** 1:1 decomp `sPyramidFloorTemplateOptions[][2]` (battle_pyramid.c:239-282) — {threshold, templateId}.
 *  Indexed per floor via sFloorTemplateOffsets: floor 0 = [0..3], floor 1 = [4..8], … */
const sPyramidFloorTemplateOptions: readonly (readonly [number, number])[] = [
  [40, 0], [70, 1], [90, 2], [100, 3],                  // Floor 0
  [35, 1], [55, 2], [75, 3], [90, 4], [100, 10],        // Floor 1
  [35, 2], [55, 3], [75, 4], [90, 5], [100, 11],        // Floor 2
  [35, 3], [55, 4], [75, 5], [90, 6], [100, 12],        // Floor 3
  [35, 4], [55, 5], [75, 6], [90, 7], [100, 13],        // Floor 4
  [35, 5], [55, 6], [75, 7], [90, 8], [100, 14],        // Floor 5
  [35, 6], [55, 7], [75, 8], [90, 9], [100, 15],        // Floor 6
];

/** 1:1 decomp `sFloorTemplateOffsets[FRONTIER_STAGES_PER_CHALLENGE]` (battle_pyramid.c:284-287). */
const sFloorTemplateOffsets: readonly number[] = [0, 4, 9, 14, 19, 24, 29];

/** 1:1 decomp `void LoadBattlePyramidFloorObjectEventScripts(void)` (battle_pyramid.c:1622-1634):
 *  assigns each object template of the saveblock the trainer-battle script, except the
 *  Poké Balls (OBJ_EVENT_GFX_ITEM_BALL) which get the item-pickup script. Called
 *  by CB2_ContinueSavedGame when the current map is a Battle Pyramid floor.
 *  `BattlePyramid_TrainerBattle` / `BattlePyramid_FindItemBall` = byte-VM script labels
 *  (Battle Pyramid post-game content). */
export function LoadBattlePyramidFloorObjectEventScripts(): void {
  const events = gSaveBlock1Ptr.objectEventTemplates;
  for (let i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++) {
    if (!events[i]) continue;
    if (events[i].graphicsId !== OBJ_EVENT_GFX_ITEM_BALL)
      events[i].script = 'BattlePyramid_TrainerBattle';
    else
      events[i].script = 'BattlePyramid_FindItemBall';
  }
}

// ─── gMapLayouts (pyramid floor adapter) ─────────────────────────────────
// 1:1 decomp: `gMapLayouts[offset + LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR]`.
// Our map model is string-keyed/async → we cache the floor layout(s). As long as a single
// variant is extracted, all offsets return the same one (degraded variety, 1:1 logic).
const PYRAMID_FLOOR_LAYOUT_NAME = 'BattleFrontier_BattlePyramidFloor';
let _pyramidFloorLayout: MapLayout | null = null;

/** Preloads the pyramid floor layout (call when the Frontier becomes reachable,
 *  BEFORE InitBattlePyramidMap — the generation is synchronous). */
export async function preloadBattlePyramidLayouts(): Promise<void> {
  if (_pyramidFloorLayout) return;
  try {
    _pyramidFloorLayout = await loadLayout(PYRAMID_FLOOR_LAYOUT_NAME);
  } catch {
    _pyramidFloorLayout = null;
  }
}

/** Equivalent of `gMapLayouts[offset + BASE]` for the pyramid floors (sync cache). */
function getPyramidFloorLayout(_offset: number): MapLayout | null {
  // TODO(frontier-data): index by _offset once the 16 variants are extracted.
  return _pyramidFloorLayout;
}

// ─── Floor RNG helpers (1:1 decomp) ────────────────────────────────────────
/** 1:1 decomp `GetPyramidFloorTemplateId` (battle_pyramid.c:1917-1929). */
function GetPyramidFloorTemplateId(): number {
  const rand = gSaveBlock2Ptr.frontier.pyramidRandoms[3] % 100;
  const floor = gSaveBlock2Ptr.frontier.curChallengeBattleNum;
  for (let i = sFloorTemplateOffsets[floor]; i < sPyramidFloorTemplateOptions.length; i++) {
    if (rand < sPyramidFloorTemplateOptions[i][0])
      return sPyramidFloorTemplateOptions[i][1];
  }
  return 0;
}

/** 1:1 decomp `GetPyramidFloorLayoutOffsets` (battle_pyramid.c:1899-1915). */
function GetPyramidFloorLayoutOffsets(layoutOffsets: Uint8Array): void {
  let rand = (gSaveBlock2Ptr.frontier.pyramidRandoms[0]) | (gSaveBlock2Ptr.frontier.pyramidRandoms[1] << 16);
  const id = GetPyramidFloorTemplateId();
  for (let i = 0; i < NUM_PYRAMID_FLOOR_SQUARES; i++) {
    layoutOffsets[i] = sPyramidFloorTemplates[id].layoutOffsets[MOD(rand, NUM_LAYOUT_OFFSETS)];
    rand >>= 3;
    if (i === 7) {
      rand = (gSaveBlock2Ptr.frontier.pyramidRandoms[2]) | (gSaveBlock2Ptr.frontier.pyramidRandoms[3] << 16);
      rand >>= 8;
    }
  }
}

/** 1:1 decomp `GetPyramidEntranceAndExitSquareIds` (battle_pyramid.c:1636-1646).
 *  Returns [entranceSquareId, exitSquareId] (out-params in the decomp). */
function GetPyramidEntranceAndExitSquareIds(): [number, number] {
  let entranceSquareId = gSaveBlock2Ptr.frontier.pyramidRandoms[3] % NUM_PYRAMID_FLOOR_SQUARES;
  let exitSquareId = gSaveBlock2Ptr.frontier.pyramidRandoms[0] % NUM_PYRAMID_FLOOR_SQUARES;
  if (entranceSquareId === exitSquareId) {
    entranceSquareId = (gSaveBlock2Ptr.frontier.pyramidRandoms[3] + 1) % NUM_PYRAMID_FLOOR_SQUARES;
    exitSquareId = (gSaveBlock2Ptr.frontier.pyramidRandoms[0] + NUM_PYRAMID_FLOOR_SQUARES - 1) % NUM_PYRAMID_FLOOR_SQUARES;
  }
  return [entranceSquareId, exitSquareId];
}

// ─── Floor generation (1:1 decomp) ──────────────────────────────────────
/** 1:1 STRICT decomp `GenerateBattlePyramidFloorLayout(u16 *backupMapData, bool8 setPlayerPosition)`
 *  (battle_pyramid.c:1522-1574): assembles a 4×4 grid of "squares" (floor layouts) in
 *  the backup map, replacing the Exit tile with Floor except on the exit square, and placing
 *  the player position on the entrance square. */
export function GenerateBattlePyramidFloorLayout(backupMapData: Uint16Array, setPlayerPosition: boolean): void {
  // 1:1 include/fieldmap.h:19-20 — computed here (and not at top level) to avoid a TDZ:
  // MAP_OFFSET comes from fieldmap, which imports this module (ESM cycle) → read at call time only.
  const MAP_OFFSET_W = MAP_OFFSET * 2 + 1;
  const MAP_OFFSET_H = MAP_OFFSET * 2;
  const floorLayoutOffsets = new Uint8Array(NUM_PYRAMID_FLOOR_SQUARES);
  GetPyramidFloorLayoutOffsets(floorLayoutOffsets);
  const [entranceSquareId, exitSquareId] = GetPyramidEntranceAndExitSquareIds();

  for (let i = 0; i < NUM_PYRAMID_FLOOR_SQUARES; i++) {
    const mapLayout = getPyramidFloorLayout(floorLayoutOffsets[i]);
    if (!mapLayout) continue;  // layout not (yet) preloaded → square left as MAPGRID_UNDEFINED
    const layoutMap = mapLayout.map;

    gBackupMapLayout.map = backupMapData;
    gBackupMapLayout.width = mapLayout.width * PYRAMID_FLOOR_SQUARES_WIDE + MAP_OFFSET_W;
    gBackupMapLayout.height = mapLayout.height * PYRAMID_FLOOR_SQUARES_HIGH + MAP_OFFSET_H;
    const map = backupMapData;
    const yOffset = (((i / PYRAMID_FLOOR_SQUARES_WIDE | 0) * mapLayout.height) + MAP_OFFSET) * gBackupMapLayout.width;
    const xOffset = ((i % PYRAMID_FLOOR_SQUARES_WIDE) * mapLayout.width) + MAP_OFFSET;
    const base = yOffset + xOffset;

    let li = 0;  // index into layoutMap (walked line by line)
    for (let y = 0; y < mapLayout.height; y++) {
      for (let x = 0; x < mapLayout.width; x++) {
        const dst = base + y * gBackupMapLayout.width + x;
        if ((layoutMap[li + x] & MAPGRID_METATILE_ID_MASK) !== METATILE_BattlePyramid_Exit) {
          map[dst] = layoutMap[li + x];
        } else if (i !== exitSquareId) {
          if (i === entranceSquareId && setPlayerPosition === false) {
            gSaveBlock1Ptr.pos.x = (mapLayout.width * (i % PYRAMID_FLOOR_SQUARES_WIDE)) + x;
            gSaveBlock1Ptr.pos.y = (mapLayout.height * ((i / PYRAMID_FLOOR_SQUARES_WIDE) | 0)) + y;
          }
          // Keeps elevation + collision, replaces the metatile id with Floor.
          map[dst] = (layoutMap[li + x] & (MAPGRID_ELEVATION_MASK | MAPGRID_COLLISION_MASK)) | METATILE_BattlePyramid_Floor;
        } else {
          map[dst] = layoutMap[li + x];
        }
      }
      li += mapLayout.width;  // 1:1 decomp `layoutMap += mapLayout->width` (advances one line)
    }
  }
  RunOnLoadMapScript();
}

// Dev probe (unplayable port for now) — no effect on the current game.
(globalThis as Record<string, unknown>).__GenerateBattlePyramidFloorLayout = GenerateBattlePyramidFloorLayout;
