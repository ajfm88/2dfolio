// ─────────────────────────────────────────────────────────────────────────────
// trainer_hill.c — port FOCUSED on floor generation (Trainer Hill, e-Reader/post-game).
//
// Scope: GenerateTrainerHillFloorLayout + helpers (GetCurrentTrainerHillMapId, GetFloorId,
// GetMapDataForFloor, SetUpDataStruct, FreeDataStruct). Required dependency of `InitTrainerHillMap`
// (fieldmap.c). The rest of Trainer Hill (challenge, battles, prizes, timer) is NOT ported.
//
// ⚠️ Known adaptations (accepted, unplayable content):
//  1) `mapLayoutId` is a STRING on our side (not the decomp's numeric enum) → GetFloorId /
//     GetCurrentTrainerHillMapId map the string to the index/the mapId.
//  2) The decomp copies the floor layouts from `sChallengeData[mode]` (data/battle_frontier/
//     trainer_hill.h) — NOT extracted on our side. `SetUpDataStruct` therefore allocates ZERO floors
//     (empty ground); the generation LOGIC is 1:1, and will become correct once the data is
//     extracted (without touching the code below).
// ─────────────────────────────────────────────────────────────────────────────

import {
  gBackupMapLayout, gMapHeader, NUM_METATILES_IN_PRIMARY, InitMapFromSavedGame,
  MAPGRID_COLLISION_MASK, MAPGRID_ELEVATION_MASK, MAPGRID_METATILE_ID_MASK,
} from './fieldmap';
import { RunOnLoadMapScript } from './script';

// ─── Constants (1:1 decomp) ──────────────────────────────────────────────────
/** include/constants/trainer_hill.h:4-9 — current mapId of the floor. */
const TRAINER_HILL_ROOF = 5;
const TRAINER_HILL_ENTRANCE = 6;
/** include/constants/trainer_hill.h:17,61-64. */
const NUM_TRAINER_HILL_FLOORS = 4;
const HILL_FLOOR_WIDTH = 16;
const HILL_FLOOR_HEIGHT_MAIN = 16;
const HILL_FLOOR_HEIGHT_MARGIN = 5;
/** include/global.fieldmap.h:18 `ELEVATION_DEFAULT = 3`. */
const ELEVATION_DEFAULT = 3;
/** include/global.fieldmap.h:11-12 (shifts). */
const MAPGRID_COLLISION_SHIFT = 10;
const MAPGRID_ELEVATION_SHIFT = 12;

/** mapLayoutId (string) → mapId TRAINER_HILL_* (1F=1..ROOF=5, ENTRANCE=6; 0 otherwise). */
const _LAYOUT_TO_HILL_MAPID: Readonly<Record<string, number>> = {
  LAYOUT_TRAINER_HILL_1F: 1, LAYOUT_TRAINER_HILL_2F: 2, LAYOUT_TRAINER_HILL_3F: 3,
  LAYOUT_TRAINER_HILL_4F: 4, LAYOUT_TRAINER_HILL_ROOF: 5, LAYOUT_TRAINER_HILL_ENTRANCE: 6,
};

// ─── Floor struct (1:1 decomp include/trainer_hill.h:18-27) ────────────────
interface TrainerHillFloorMap {
  /** metatileData[HILL_FLOOR_WIDTH * HILL_FLOOR_HEIGHT_MAIN] (u8); +NUM_METATILES_IN_PRIMARY = id. */
  metatileData: Uint8Array;
  /** collisionData[HILL_FLOOR_WIDTH] (u16): 1 bit per column per row (MSB = column 0). */
  collisionData: Uint16Array;
}
interface TrainerHillFloor { map: TrainerHillFloorMap }
interface HillData { floorId: number; floors: TrainerHillFloor[] }

/** 1:1 decomp `EWRAM_DATA static struct {...} *sHillData = NULL`. */
let sHillData: HillData | null = null;

/** 1:1 decomp `GetCurrentTrainerHillMapId` (trainer_hill.c:750-771). */
export function GetCurrentTrainerHillMapId(): number {
  return _LAYOUT_TO_HILL_MAPID[gMapHeader?.mapLayoutId ?? ''] ?? 0;
}

/** 1:1 decomp `GetFloorId` (trainer_hill.c:291-294) : `mapLayoutId - LAYOUT_TRAINER_HILL_1F`.
 *  Adapted: mapId(1F=1..4F=4) − 1 = floor index 0..3. */
function GetFloorId(): number {
  return (GetCurrentTrainerHillMapId() - 1) & 0xFF;
}

/** 1:1 decomp `SetUpDataStruct` (trainer_hill.c:347-362).
 *  ⚠️ The `CpuCopy32(sChallengeData[mode], &challenge, ...)` copy is replaced by a
 *  ZERO alloc: the challenge data (floor layouts) is not extracted → empty ground (cf. header). */
function SetUpDataStruct(): void {
  if (sHillData === null) {
    sHillData = {
      floorId: GetFloorId(),
      floors: Array.from({ length: NUM_TRAINER_HILL_FLOORS }, () => ({
        map: { metatileData: new Uint8Array(HILL_FLOOR_WIDTH * HILL_FLOOR_HEIGHT_MAIN), collisionData: new Uint16Array(HILL_FLOOR_WIDTH) },
      })),
    };
  }
}

/** 1:1 decomp `FreeDataStruct` (trainer_hill.c:364-367) : `TRY_FREE_AND_SET_NULL(sHillData)`. */
function FreeDataStruct(): void {
  sHillData = null;
}

/** 1:1 decomp `bool32 LoadTrainerHillFloorObjectEventScripts(void)` (trainer_hill.c:664-670) :
 *    SetUpDataStruct();
 *    // Something may have been dummied here
 *    FreeDataStruct();
 *    return TRUE;
 *  Called by CB2_ContinueSavedGame when the current map is a Trainer Hill floor. */
export function LoadTrainerHillFloorObjectEventScripts(): boolean {
  SetUpDataStruct();
  // Something may have been dummied here
  FreeDataStruct();
  return true;
}

/** 1:1 STRICT decomp `GetMapDataForFloor(u8 floorId, u32 x, u32 y, u32 floorWidth)`
 *  (trainer_hill.c:672-683). */
function GetMapDataForFloor(floorId: number, x: number, y: number, floorWidth: number): number {
  const floors = sHillData!.floors;
  const impassable = (floors[floorId].map.collisionData[y] >> (15 - x)) & 1;
  const metatileId = floors[floorId].map.metatileData[floorWidth * y + x] + NUM_METATILES_IN_PRIMARY;
  const elevation = (ELEVATION_DEFAULT << MAPGRID_ELEVATION_SHIFT) & MAPGRID_ELEVATION_MASK;  // PACK_ELEVATION
  return ((impassable << MAPGRID_COLLISION_SHIFT) & MAPGRID_COLLISION_MASK)  // PACK_COLLISION
       | elevation
       | (metatileId & MAPGRID_METATILE_ID_MASK);                            // PACK_METATILE
}

// ─── Floor generation (1:1 decomp) ──────────────────────────────────────
/** 1:1 STRICT decomp `GenerateTrainerHillFloorLayout(u16 *mapArg)` (trainer_hill.c:685-733) :
 *  ENTRANCE/ROOF → InitMapFromSavedGame; otherwise assembles the 5 margin rows (from the base
 *  map) + the 16 floor rows (from sHillData via GetMapDataForFloor) into the backup map. */
export function GenerateTrainerHillFloorLayout(mapArg: Uint16Array): void {
  let mapId = GetCurrentTrainerHillMapId();

  if (mapId === TRAINER_HILL_ENTRANCE) {
    InitMapFromSavedGame();
    return;
  }

  SetUpDataStruct();
  if (mapId === TRAINER_HILL_ROOF) {
    InitMapFromSavedGame();
    FreeDataStruct();
    return;
  }

  mapId = GetFloorId();
  const src = gMapHeader!.mapLayout.map;
  gBackupMapLayout.map = mapArg;
  // Dimensions include the border (= 1:1 decomp +15 / +14).
  gBackupMapLayout.width = HILL_FLOOR_WIDTH + 15;
  gBackupMapLayout.height = (HILL_FLOOR_HEIGHT_MAIN + HILL_FLOOR_HEIGHT_MARGIN) + 14;
  let dst = 224;     // 1:1 decomp `dst = mapArg + 224`
  let srcIdx = 0;    // 1:1 decomp `src` advances by 16 (= HILL_FLOOR_WIDTH) per row

  // First 5 rows (Entrance/Exit) always identical (copied from the base map).
  for (let y = 0; y < HILL_FLOOR_HEIGHT_MARGIN; y++) {
    for (let x = 0; x < HILL_FLOOR_WIDTH; x++)
      mapArg[dst + x] = src[srcIdx + x];
    dst += 31;
    srcIdx += 16;
  }

  // The 16 rows of the 16×16 layout specific to the floor.
  for (let y = 0; y < HILL_FLOOR_HEIGHT_MAIN; y++) {
    for (let x = 0; x < HILL_FLOOR_WIDTH; x++)
      mapArg[dst + x] = GetMapDataForFloor(mapId, x, y, HILL_FLOOR_WIDTH);
    dst += 31;
  }

  RunOnLoadMapScript();
  FreeDataStruct();
}

// Dev probe (port unplayable for now) — no effect on the current game.
(globalThis as Record<string, unknown>).__GenerateTrainerHillFloorLayout = GenerateTrainerHillFloorLayout;

// ─── New-game seeding (NewGameInitData, new_game.c:205) ─────────────────────

import { gSaveBlock1Ptr as _sb1NewGame, gSaveBlock2Ptr as _sb2NewGame } from './engine/save/save-block-state';
import { NUM_TRAINER_HILL_MODES as _NUM_TH_MODES } from './engine/save/save-blocks';

// 1:1 decomp trainer_hill.c:35 — 60 * 60 * 60 - 1 frames.
const HILL_MAX_TIME = 215999;

/** 1:1 decomp `static void SetTimerValue(u32 *dst, u32 val)` (trainer_hill.c:626-629). */
function SetTimerValue(dst: number[], index: number, val: number): void {
  dst[index] = val;
}

/** 1:1 decomp `void ResetTrainerHillResults(void)` (trainer_hill.c:280-289). */
export function ResetTrainerHillResults(): void {
  _sb2NewGame.frontier.savedGame = 0;
  _sb2NewGame.frontier.unk_EF9 = 0;
  _sb1NewGame.trainerHill.bestTime = 0;
  for (let i = 0; i < _NUM_TH_MODES; i++)
    SetTimerValue(_sb1NewGame.trainerHillTimes, i, HILL_MAX_TIME);
}
