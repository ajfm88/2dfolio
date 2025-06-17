// #100% done
/**
 * metatile_behavior.ts — 1:1 mirror of `decomp/src/metatile_behavior.c`.
 *
 * Predicates `MetatileBehavior_Is*` that classify a metatile behavior byte.
 * **Complete 1:1 FULL**: the 144 functions of metatile_behavior.c (checked by
 * name diff). Single source of the mirror: `field/metatile-behavior.ts` +
 * `field/metatile-behavior-helpers.ts` (25 dups) now re-export this file.
 *
 * Includes the 4 `Unref_MetatileBehavior_*` (`UNUSED`, dead code NOT referenced in the
 * decomp itself: IsUnused04, IsArrowWarp, IsUnused05, IsUnusedSootopolisWater),
 * ported as they are (marked `UNUSED`) for the full mirror — see their definition
 * next to their respective decomp neighbour.
 *
 * Decomp pattern for each function:
 * ```c
 * bool8 MetatileBehavior_IsX(u8 metatileBehavior) {
 *     if (metatileBehavior == MB_X) return TRUE;
 *     else return FALSE;
 * }
 * ```
 *
 * Our port: plain `boolean` return function, without the `TRUE/FALSE` enum
 * (= TS booleans directly). Keeps the exact name (= `MetatileBehavior_Is*` with
 * underscore_case to match the decomp grep-ability).
 */

import {
  // Door / Ladder / Escalator / Warp
  MB_ANIMATED_DOOR,
  MB_NON_ANIMATED_DOOR,
  MB_WATER_DOOR,
  MB_DEEP_SOUTH_WARP,
  MB_LADDER,
  MB_NORTH_ARROW_WARP,
  MB_SOUTH_ARROW_WARP,
  MB_EAST_ARROW_WARP,
  MB_WEST_ARROW_WARP,
  MB_AQUA_HIDEOUT_WARP,
  MB_CRACKED_FLOOR_HOLE,
  MB_CRACKED_FLOOR,
  MB_MT_PYRE_HOLE,
  MB_UP_ESCALATOR,
  MB_DOWN_ESCALATOR,
  MB_PETALBURG_GYM_DOOR,
  MB_LAVARIDGE_GYM_B1F_WARP,
  MB_LAVARIDGE_GYM_1F_WARP,
  MB_MOSSDEEP_GYM_WARP,
  MB_BATTLE_PYRAMID_WARP,
  MB_STAIRS_OUTSIDE_ABANDONED_SHIP,
  MB_WATER_SOUTH_ARROW_WARP,
  MB_SHOAL_CAVE_ENTRANCE,
  MB_BRIDGE_OVER_OCEAN,
  // Grass / Sand / Ice / Water
  MB_NORMAL,
  MB_TALL_GRASS,
  MB_LONG_GRASS,
  MB_SHORT_GRASS,
  MB_LONG_GRASS_SOUTH_EDGE,
  MB_ASHGRASS,
  MB_SAND,
  MB_DEEP_SAND,
  MB_ICE,
  MB_THIN_ICE,
  MB_CRACKED_ICE,
  MB_HOT_SPRINGS,
  MB_PUDDLE,
  MB_SHALLOW_WATER,
  MB_POND_WATER,
  MB_OCEAN_WATER,
  MB_DEEP_WATER,
  MB_INTERIOR_DEEP_WATER,
  MB_SOOTOPOLIS_DEEP_WATER,
  MB_WATERFALL,
  MB_REFLECTION_UNDER_BRIDGE,
  // Jumps / Slides / Walks / Currents
  MB_JUMP_EAST,
  MB_JUMP_WEST,
  MB_JUMP_NORTH,
  MB_JUMP_SOUTH,
  MB_WALK_EAST,
  MB_WALK_WEST,
  MB_WALK_NORTH,
  MB_WALK_SOUTH,
  MB_SLIDE_EAST,
  MB_SLIDE_WEST,
  MB_SLIDE_NORTH,
  MB_SLIDE_SOUTH,
  MB_EASTWARD_CURRENT,
  MB_WESTWARD_CURRENT,
  MB_NORTHWARD_CURRENT,
  MB_SOUTHWARD_CURRENT,
  MB_TRICK_HOUSE_PUZZLE_8_FLOOR,
  // Blockers
  MB_IMPASSABLE_EAST,
  MB_IMPASSABLE_WEST,
  MB_IMPASSABLE_NORTH,
  MB_IMPASSABLE_SOUTH,
  MB_IMPASSABLE_NORTHEAST,
  MB_IMPASSABLE_NORTHWEST,
  MB_IMPASSABLE_SOUTHEAST,
  MB_IMPASSABLE_SOUTHWEST,
  MB_IMPASSABLE_SOUTH_AND_NORTH,
  MB_IMPASSABLE_WEST_AND_EAST,
  // Bridges / Pacifidlog / Fortree
  MB_BRIDGE_OVER_POND_LOW,
  MB_BRIDGE_OVER_POND_MED,
  MB_BRIDGE_OVER_POND_HIGH,
  MB_BRIDGE_OVER_POND_MED_EDGE_1,
  MB_BRIDGE_OVER_POND_MED_EDGE_2,
  MB_BRIDGE_OVER_POND_HIGH_EDGE_1,
  MB_BRIDGE_OVER_POND_HIGH_EDGE_2,
  MB_PACIFIDLOG_VERTICAL_LOG_TOP,
  MB_PACIFIDLOG_VERTICAL_LOG_BOTTOM,
  MB_PACIFIDLOG_HORIZONTAL_LOG_LEFT,
  MB_PACIFIDLOG_HORIZONTAL_LOG_RIGHT,
  MB_FORTREE_BRIDGE,
  MB_BIKE_BRIDGE_OVER_BARRIER,
  // Slopes / Rails / Mountain
  MB_MUDDY_SLOPE,
  MB_BUMPY_SLOPE,
  MB_ISOLATED_VERTICAL_RAIL,
  MB_ISOLATED_HORIZONTAL_RAIL,
  MB_VERTICAL_RAIL,
  MB_HORIZONTAL_RAIL,
  MB_MOUNTAIN_TOP,
  MB_NO_RUNNING,
  MB_NO_SURFACING,
  MB_FOOTPRINTS,
  // Encounter types
  MB_CAVE,
  MB_INDOOR_ENCOUNTER,
  MB_SEAWEED,
  MB_SEAWEED_NO_SURFACING,
  // Interaction tiles
  MB_TELEVISION as MB_TV,
  MB_PC,
  MB_PICTURE_BOOK_SHELF,
  MB_BOOKSHELF,
  MB_POKEMON_CENTER_BOOKSHELF,
  MB_VASE,
  MB_TRASH_CAN,
  MB_SHOP_SHELF,
  MB_BLUEPRINT,
  MB_QUESTIONNAIRE,
  MB_TRAINER_HILL_TIMER,
  MB_COUNTER,
  MB_RUNNING_SHOES_INSTRUCTION,
  MB_REGION_MAP,
  MB_POKEBLOCK_FEEDER,
  MB_PLAYER_ROOM_PC_ON,
  MB_CABLE_BOX_RESULTS_1,
  MB_CABLE_BOX_RESULTS_2,
  MB_WIRELESS_BOX_RESULTS,
  MB_CLOSED_SOOTOPOLIS_DOOR,
  MB_SKY_PILLAR_CLOSED_DOOR,
  MB_TRICK_HOUSE_PUZZLE_DOOR,
} from '../include/constants/metatile_behaviors';

// Secret base spot constants — re-exported from decomp-bridge if present.
// 1:1 decomp `MetatileBehavior_IsOpenSecretBaseDoor` (metatile_behavior.c:507).
// Covers 7 secret base spot "open" variants. If some MB do not exist in
// our decomp-bridge.ts, the check becomes a constant `false` → safe (= the game never crosses
// these tiles outside secret base content, which is not in the demo).
// MBC = the COMPLETE source of the MB_* (enum auto-extracted 1:1 from the decomp). `metatile-behavior-
// constants` is INCOMPLETE (missing MB_UNUSED_SOOTOPOLIS_DEEP_WATER_2 etc.). The values
// agree; ENUM_MB_0 fills the gaps. TODO: switch the WHOLE file over to ENUM_MB_0.
import { ENUM_MB_0 as MBC } from '../include/constants/metatile_behaviors';

// ─── Door behaviors ─────────────────────────────────────────────────────────

/** 1:1 decomp `MetatileBehavior_IsWarpDoor` (metatile_behavior.c:220-226).
 *  Only `MB_ANIMATED_DOOR` is a "warp door" (= door with open/closed anim).
 *  Used by `TryDoorWarp` (= push UP on door) to tell it apart from non_anim. */
export function MetatileBehavior_IsWarpDoor(metatileBehavior: number): boolean {
  return metatileBehavior === MB_ANIMATED_DOOR;
}

/** 1:1 decomp `MetatileBehavior_IsDoor` (metatile_behavior.c:228-235).
 *  Includes `MB_PETALBURG_GYM_DOOR` (= special Petalburg gym door) + `MB_ANIMATED_DOOR`.
 *  Used by `SetUpWarpExitTask` to decide whether the exit task is `Task_ExitDoor`. */
export function MetatileBehavior_IsDoor(metatileBehavior: number): boolean {
  return metatileBehavior === MB_PETALBURG_GYM_DOOR
      || metatileBehavior === MB_ANIMATED_DOOR;
}

/** 1:1 decomp `MetatileBehavior_IsNonAnimDoor` (metatile_behavior.c:262-269).
 *  Includes 3 metatiles: `MB_NON_ANIMATED_DOOR`, `MB_WATER_DOOR`, `MB_DEEP_SOUTH_WARP`.
 *  Used by `SetUpWarpExitTask` → `Task_ExitNonAnimDoor` (= just walk-down with no
 *  door anim). */
export function MetatileBehavior_IsNonAnimDoor(metatileBehavior: number): boolean {
  return metatileBehavior === MB_NON_ANIMATED_DOOR
      || metatileBehavior === MB_WATER_DOOR
      || metatileBehavior === MB_DEEP_SOUTH_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsDeepSouthWarp` (metatile_behavior.c:272-278).
 *  Specific to the "deep south" warp (= player comes from the south, so facing post-warp
 *  = DIR_NORTH). Used by `GetAdjustedInitialDirection`. */
export function MetatileBehavior_IsDeepSouthWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_DEEP_SOUTH_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsLadder` (metatile_behavior.c:254-260).
 *  Used by `IsWarpMetatileBehavior` + `GetAdjustedInitialDirection` (= preserve
 *  facing after ladder warp). */
export function MetatileBehavior_IsLadder(metatileBehavior: number): boolean {
  return metatileBehavior === MB_LADDER;
}

/** 1:1 decomp `Unref_MetatileBehavior_IsUnused04` (metatile_behavior.c:246-252).
 *  `UNUSED` — dead code not referenced in the decomp; ported for the full mirror. */
export function Unref_MetatileBehavior_IsUnused04(metatileBehavior: number): boolean {
  return metatileBehavior === MBC.MB_UNUSED_04;
}

/** 1:1 decomp `MetatileBehavior_IsEscalator` (metatile_behavior.c:237-244).
 *  Includes UP + DOWN escalator. Used by `IsWarpMetatileBehavior`. */
export function MetatileBehavior_IsEscalator(metatileBehavior: number): boolean {
  return metatileBehavior === MB_UP_ESCALATOR
      || metatileBehavior === MB_DOWN_ESCALATOR;
}

// ─── Arrow warp behaviors ───────────────────────────────────────────────────

/** 1:1 decomp `MetatileBehavior_IsEastArrowWarp` (metatile_behavior.c:288-294). */
export function MetatileBehavior_IsEastArrowWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_EAST_ARROW_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsWestArrowWarp` (metatile_behavior.c:296-302). */
export function MetatileBehavior_IsWestArrowWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_WEST_ARROW_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsNorthArrowWarp` (metatile_behavior.c:304-311).
 *  Includes `MB_STAIRS_OUTSIDE_ABANDONED_SHIP` (= the outside stairs of Abandoned Ship
 *  act as a north arrow warp). */
export function MetatileBehavior_IsNorthArrowWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_NORTH_ARROW_WARP
      || metatileBehavior === MB_STAIRS_OUTSIDE_ABANDONED_SHIP;
}

/** 1:1 decomp `MetatileBehavior_IsSouthArrowWarp` (metatile_behavior.c:313-320).
 *  Includes `MB_WATER_SOUTH_ARROW_WARP` (= water south, e.g. Shoal Cave entry water)
 *  and `MB_SHOAL_CAVE_ENTRANCE`. */
export function MetatileBehavior_IsSouthArrowWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_SOUTH_ARROW_WARP
      || metatileBehavior === MB_WATER_SOUTH_ARROW_WARP
      || metatileBehavior === MB_SHOAL_CAVE_ENTRANCE;
}

/** 1:1 decomp `Unref_MetatileBehavior_IsArrowWarp` (metatile_behavior.c:323-336).
 *  `UNUSED` — dead code not referenced; ported for the full mirror. True if one of the
 *  4 directional arrow warps. */
export function Unref_MetatileBehavior_IsArrowWarp(metatileBehavior: number): boolean {
  let isArrowWarp = false;
  if (MetatileBehavior_IsEastArrowWarp(metatileBehavior)
      || MetatileBehavior_IsWestArrowWarp(metatileBehavior)
      || MetatileBehavior_IsNorthArrowWarp(metatileBehavior)
      || MetatileBehavior_IsSouthArrowWarp(metatileBehavior)) {
    isArrowWarp = true;
  }
  return isArrowWarp;
}

// ─── Forced movement warps (= warps that run a script or a special anim) ────

/** 1:1 decomp `MetatileBehavior_IsLavaridgeB1FWarp` (metatile_behavior.c:1118-1124).
 *  Lavaridge Gym B1F warp = pops the player up to F1 via a special "fire warp" anim.
 *  Used by `TryStartWarpEventScript` → `DoLavaridgeGymB1FWarp`. */
export function MetatileBehavior_IsLavaridgeB1FWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_LAVARIDGE_GYM_B1F_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsLavaridge1FWarp` (metatile_behavior.c:1126-1132).
 *  Lavaridge Gym 1F warp = drops the player down to B1F via a "hole fall" anim.
 *  Used by `TryStartWarpEventScript` → `DoLavaridgeGym1FWarp`. */
export function MetatileBehavior_IsLavaridge1FWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_LAVARIDGE_GYM_1F_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsAquaHideoutWarp` (metatile_behavior.c:1134-1140).
 *  Aqua Hideout teleporter tile (= spin warp). Used by
 *  `TryStartWarpEventScript` → `DoTeleportTileWarp`. */
export function MetatileBehavior_IsAquaHideoutWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_AQUA_HIDEOUT_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsUnionRoomWarp` (metatile_behavior.c:1142-1151).
 *  ⚠️ Original decomp note: "This metatile behavior is re-used for some reason
 *  by the Union Room exit metatile." So the check is on `MB_BRIDGE_OVER_OCEAN`
 *  (= reused). Used by `TryStartWarpEventScript` → `DoSpinExitWarp`. */
export function MetatileBehavior_IsUnionRoomWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_BRIDGE_OVER_OCEAN;
}

/** 1:1 decomp `MetatileBehavior_IsMossdeepGymWarp` (metatile_behavior.c:1153-1159).
 *  Mossdeep Gym warp = custom spin warp. Used by `TryStartWarpEventScript`
 *  + `TryArrowWarp` → `DoMossdeepGymWarp`. */
export function MetatileBehavior_IsMossdeepGymWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_MOSSDEEP_GYM_WARP;
}

/** 1:1 decomp `MetatileBehavior_IsMtPyreHole` (metatile_behavior.c:1178-1184).
 *  Mt Pyre hole tile = setup script `EventScript_FallDownHoleMtPyre`. Used by
 *  `TryStartWarpEventScript` → runs the script directly (NOT DoWarp). */
export function MetatileBehavior_IsMtPyreHole(metatileBehavior: number): boolean {
  return metatileBehavior === MB_MT_PYRE_HOLE;
}

/** 1:1 decomp `MetatileBehavior_IsCrackedFloorHole` (metatile_behavior.c:1186-1192).
 *  Cracked floor hole tile = post-cracked-floor fall warp. Used by player
 *  collision logic (= player walks onto cracked floor, it becomes a cracked floor
 *  hole, the player falls via the fall warp nearby). */
export function MetatileBehavior_IsCrackedFloorHole(metatileBehavior: number): boolean {
  return metatileBehavior === MB_CRACKED_FLOOR_HOLE;
}

/** 1:1 decomp `MetatileBehavior_IsCrackedFloor` (metatile_behavior.c:1194-1200).
 *  Cracked floor tile (= player ROM step → the tile becomes `MB_CRACKED_FLOOR_HOLE`
 *  next step). Used by player step logic. */
export function MetatileBehavior_IsCrackedFloor(metatileBehavior: number): boolean {
  return metatileBehavior === MB_CRACKED_FLOOR;
}

/** 1:1 decomp `MetatileBehavior_IsBattlePyramidWarp` (metatile_behavior.c:1344-1350).
 *  Battle Pyramid warp (= floor-up inside the pyramid). Used by pyramid scripts. */
export function MetatileBehavior_IsBattlePyramidWarp(metatileBehavior: number): boolean {
  return metatileBehavior === MB_BATTLE_PYRAMID_WARP;
}

// ─── Secret base behaviors (= minimal scope for warp dispatch) ─────────────

/** 1:1 decomp `MetatileBehavior_IsOpenSecretBaseDoor` (metatile_behavior.c:507-518).
 *  Includes 7 secret base spot "open" variants (red/brown/yellow/blue cave + tree
 *  left/right + shrub). Used by `TryDoorWarp` (= push NORTH on an open
 *  secret base → `WarpIntoSecretBase`).
 *
 *  Dependency: needs the constants `MB_SECRET_BASE_SPOT_*_OPEN` on the
 *  decomp-bridge side. If absent (= secret bases out of demo scope), the helper always
 *  returns `false` (= safe fallback). */
export function MetatileBehavior_IsOpenSecretBaseDoor(metatileBehavior: number): boolean {
  return metatileBehavior === ((MBC as unknown as Record<string, number>).MB_SECRET_BASE_SPOT_RED_CAVE_OPEN ?? -1)
      || metatileBehavior === ((MBC as unknown as Record<string, number>).MB_SECRET_BASE_SPOT_BROWN_CAVE_OPEN ?? -1)
      || metatileBehavior === ((MBC as unknown as Record<string, number>).MB_SECRET_BASE_SPOT_YELLOW_CAVE_OPEN ?? -1)
      || metatileBehavior === ((MBC as unknown as Record<string, number>).MB_SECRET_BASE_SPOT_TREE_LEFT_OPEN ?? -1)
      || metatileBehavior === ((MBC as unknown as Record<string, number>).MB_SECRET_BASE_SPOT_SHRUB_OPEN ?? -1)
      || metatileBehavior === ((MBC as unknown as Record<string, number>).MB_SECRET_BASE_SPOT_BLUE_CAVE_OPEN ?? -1)
      || metatileBehavior === ((MBC as unknown as Record<string, number>).MB_SECRET_BASE_SPOT_TREE_RIGHT_OPEN ?? -1);
}

// ─── Dispatchers (= field_control_avatar.c:751 + 767) ──────────────────────

/** 1:1 decomp `IsWarpMetatileBehavior` (field_control_avatar.c:751-765).
 *
 *  Decomp body:
 *  ```c
 *  static bool8 IsWarpMetatileBehavior(u16 metatileBehavior) {
 *      if (MetatileBehavior_IsWarpDoor(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsLadder(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsEscalator(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsNonAnimDoor(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsLavaridgeB1FWarp(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsLavaridge1FWarp(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsAquaHideoutWarp(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsMtPyreHole(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsMossdeepGymWarp(metatileBehavior) != TRUE
 *       && MetatileBehavior_IsUnionRoomWarp(metatileBehavior) != TRUE)
 *          return FALSE;
 *      return TRUE;
 *  }
 *  ```
 *  Used by `TryStartWarpEventScript` + `TryDoorWarp` to gate the execution
 *  of a warp. */
export function IsWarpMetatileBehavior(metatileBehavior: number): boolean {
  return MetatileBehavior_IsWarpDoor(metatileBehavior)
      || MetatileBehavior_IsLadder(metatileBehavior)
      || MetatileBehavior_IsEscalator(metatileBehavior)
      || MetatileBehavior_IsNonAnimDoor(metatileBehavior)
      || MetatileBehavior_IsLavaridgeB1FWarp(metatileBehavior)
      || MetatileBehavior_IsLavaridge1FWarp(metatileBehavior)
      || MetatileBehavior_IsAquaHideoutWarp(metatileBehavior)
      || MetatileBehavior_IsMtPyreHole(metatileBehavior)
      || MetatileBehavior_IsMossdeepGymWarp(metatileBehavior)
      || MetatileBehavior_IsUnionRoomWarp(metatileBehavior);
}

/** 1:1 decomp `IsArrowWarpMetatileBehavior` (field_control_avatar.c:767-781).
 *
 *  Decomp body:
 *  ```c
 *  static bool8 IsArrowWarpMetatileBehavior(u16 metatileBehavior, u8 direction) {
 *      switch (direction) {
 *      case DIR_NORTH: return MetatileBehavior_IsNorthArrowWarp(metatileBehavior);
 *      case DIR_SOUTH: return MetatileBehavior_IsSouthArrowWarp(metatileBehavior);
 *      case DIR_WEST:  return MetatileBehavior_IsWestArrowWarp(metatileBehavior);
 *      case DIR_EAST:  return MetatileBehavior_IsEastArrowWarp(metatileBehavior);
 *      }
 *      return FALSE;
 *  }
 *  ```
 *  Used by `TryArrowWarp` (= player on arrow tile + held direction match). */
export function IsArrowWarpMetatileBehavior(
  metatileBehavior: number, direction: number,
): boolean {
  // 1:1 decomp: DIR_NORTH=2, DIR_SOUTH=1, DIR_WEST=3, DIR_EAST=4. See
  // global.fieldmap.h enum `Direction` (= shared via direction-coords.ts).
  switch (direction) {
    case 2 /* DIR_NORTH */: return MetatileBehavior_IsNorthArrowWarp(metatileBehavior);
    case 1 /* DIR_SOUTH */: return MetatileBehavior_IsSouthArrowWarp(metatileBehavior);
    case 3 /* DIR_WEST  */: return MetatileBehavior_IsWestArrowWarp(metatileBehavior);
    case 4 /* DIR_EAST  */: return MetatileBehavior_IsEastArrowWarp(metatileBehavior);
    default: return false;
  }
}

// ─── sTileBitAttributes table 1:1 decomp (metatile_behavior.c:9-128) ────────

/** 1:1 decomp `TILE_FLAG_HAS_ENCOUNTERS` (metatile_behavior.c:5). */
export const TILE_FLAG_HAS_ENCOUNTERS = 1 << 0;
/** 1:1 decomp `TILE_FLAG_SURFABLE` (metatile_behavior.c:6). */
export const TILE_FLAG_SURFABLE = 1 << 1;
/** 1:1 decomp `TILE_FLAG_UNUSED` (metatile_behavior.c:7).
 *  "Roughly all of the traversable metatiles. Set but never read" — decomp note. */
export const TILE_FLAG_UNUSED = 1 << 2;

/** 1:1 decomp `sTileBitAttributes[NUM_METATILE_BEHAVIORS]` (metatile_behavior.c:9-128).
 *
 *  Table of 128 u8 entries where each MB is tagged with its bit flags
 *  (HAS_ENCOUNTERS | SURFABLE | UNUSED). Used by:
 *    - `MetatileBehavior_IsEncounterTile` (= bit 0)
 *    - `MetatileBehavior_IsSurfableWaterOrUnderwater` (= bit 1)
 *
 *  Sparse init 1:1: array of 128 entries indexed by MB const value.
 *  Default = 0 if MB absent (= "no flags" behaviour).
 */
export const sTileBitAttributes: Uint8Array = (() => {
  const t = new Uint8Array(256);  // 256 for safety (= NUM_METATILE_BEHAVIORS = 256 in em)
  const U = TILE_FLAG_UNUSED;
  const E = TILE_FLAG_HAS_ENCOUNTERS;
  const S = TILE_FLAG_SURFABLE;
  // 1:1 decomp ordering (= metatile_behavior.c:11-127).
  t[MB_NORMAL]                        = U;
  t[MB_TALL_GRASS]                    = U | E;
  t[MB_LONG_GRASS]                    = U | E;
  // MB_UNUSED_05 = 0x05 (= ENCOUNTERS only, not in bridge so inline).
  t[0x05]                             = E;
  t[MB_DEEP_SAND]                     = U | E;
  t[MB_SHORT_GRASS]                   = U;
  t[MB_CAVE]                          = U | E;
  t[MB_LONG_GRASS_SOUTH_EDGE]         = U;
  t[MB_NO_RUNNING]                    = U;
  t[MB_INDOOR_ENCOUNTER]              = U | E;
  t[MB_MOUNTAIN_TOP]                  = U;
  t[MB_BATTLE_PYRAMID_WARP]           = U;
  t[MB_MOSSDEEP_GYM_WARP]             = U;
  t[MB_MT_PYRE_HOLE]                  = U;
  t[MB_POND_WATER]                    = U | S | E;
  t[MB_INTERIOR_DEEP_WATER]           = U | S | E;
  t[MB_DEEP_WATER]                    = U | S | E;
  t[MB_WATERFALL]                     = U | S;
  t[MB_SOOTOPOLIS_DEEP_WATER]         = U | S;
  t[MB_OCEAN_WATER]                   = U | S | E;
  t[MB_PUDDLE]                        = U;
  t[MB_SHALLOW_WATER]                 = U;
  t[MB_NO_SURFACING]                  = U | S;
  t[MB_STAIRS_OUTSIDE_ABANDONED_SHIP] = U;
  t[MB_SHOAL_CAVE_ENTRANCE]           = U;
  t[MB_ICE]                           = U;
  t[MB_SAND]                          = U;
  t[MB_SEAWEED]                       = U | S | E;
  // MB_UNUSED_23 = 0x23, inline.
  t[0x23]                             = U;
  t[MB_ASHGRASS]                      = U | E;
  t[MB_FOOTPRINTS]                    = U | E;
  t[MB_THIN_ICE]                      = U;
  t[MB_CRACKED_ICE]                   = U;
  t[MB_HOT_SPRINGS]                   = U;
  t[MB_LAVARIDGE_GYM_B1F_WARP]        = U;
  t[MB_SEAWEED_NO_SURFACING]          = U | S | E;
  t[MB_REFLECTION_UNDER_BRIDGE]       = U;
  t[MB_IMPASSABLE_EAST]               = U;
  t[MB_IMPASSABLE_WEST]               = U;
  t[MB_IMPASSABLE_NORTH]              = U;
  t[MB_IMPASSABLE_SOUTH]              = U;
  t[MB_IMPASSABLE_NORTHEAST]          = U;
  t[MB_IMPASSABLE_NORTHWEST]          = U;
  t[MB_IMPASSABLE_SOUTHEAST]          = U;
  t[MB_IMPASSABLE_SOUTHWEST]          = U;
  // MB_JUMP_NE/NW/SE/SW = 0x2E..0x31 (diagonal jumps, non-cardinal), inline.
  t[0x2E]                             = U;  // MB_JUMP_NORTHEAST
  t[0x2F]                             = U;
  t[0x30]                             = U;
  t[0x31]                             = U;
  t[MB_WALK_EAST]                     = U;
  t[MB_WALK_WEST]                     = U;
  t[MB_WALK_NORTH]                    = U;
  t[MB_WALK_SOUTH]                    = U;
  t[MB_SLIDE_EAST]                    = U;
  t[MB_SLIDE_WEST]                    = U;
  t[MB_SLIDE_NORTH]                   = U;
  t[MB_SLIDE_SOUTH]                   = U;
  t[MB_TRICK_HOUSE_PUZZLE_8_FLOOR]    = U;
  t[MB_EASTWARD_CURRENT]              = U | S;
  t[MB_WESTWARD_CURRENT]              = U | S;
  t[MB_NORTHWARD_CURRENT]             = U | S;
  t[MB_SOUTHWARD_CURRENT]             = U | S;
  t[MB_NON_ANIMATED_DOOR]             = U;
  t[MB_LADDER]                        = U;
  t[MB_EAST_ARROW_WARP]               = U;
  t[MB_WEST_ARROW_WARP]               = U;
  t[MB_NORTH_ARROW_WARP]              = U;
  t[MB_SOUTH_ARROW_WARP]              = U;
  t[MB_CRACKED_FLOOR_HOLE]            = U;
  t[MB_AQUA_HIDEOUT_WARP]             = U;
  t[MB_LAVARIDGE_GYM_1F_WARP]         = U;
  t[MB_ANIMATED_DOOR]                 = U;
  t[MB_UP_ESCALATOR]                  = U;
  t[MB_DOWN_ESCALATOR]                = U;
  t[MB_WATER_DOOR]                    = U | S;
  t[MB_WATER_SOUTH_ARROW_WARP]        = U | S;
  t[MB_DEEP_SOUTH_WARP]               = U;
  // MB_UNUSED_6F = 0x6F (surfable but unused), inline.
  t[0x6F]                             = U | S;
  t[MB_BRIDGE_OVER_POND_LOW]          = U;
  t[MB_BRIDGE_OVER_POND_MED]          = U;
  t[MB_BRIDGE_OVER_POND_HIGH]         = U;
  t[MB_PACIFIDLOG_VERTICAL_LOG_TOP]   = U;
  t[MB_PACIFIDLOG_VERTICAL_LOG_BOTTOM]= U;
  t[MB_PACIFIDLOG_HORIZONTAL_LOG_LEFT]= U;
  t[MB_PACIFIDLOG_HORIZONTAL_LOG_RIGHT]= U;
  t[MB_FORTREE_BRIDGE]                = U;
  t[MB_BRIDGE_OVER_POND_MED_EDGE_1]   = U;
  t[MB_BRIDGE_OVER_POND_MED_EDGE_2]   = U;
  t[MB_BRIDGE_OVER_POND_HIGH_EDGE_1]  = U;
  t[MB_BRIDGE_OVER_POND_HIGH_EDGE_2]  = U;
  // MB_UNUSED_BRIDGE = 0x7D, inline.
  t[0x7D]                             = U;
  t[MB_BIKE_BRIDGE_OVER_BARRIER]      = U;
  t[MB_PLAYER_ROOM_PC_ON]             = U;
  t[MB_MUDDY_SLOPE]                   = U;
  t[MB_BUMPY_SLOPE]                   = U;
  t[MB_CRACKED_FLOOR]                 = U;
  t[MB_ISOLATED_VERTICAL_RAIL]        = U;
  t[MB_ISOLATED_HORIZONTAL_RAIL]      = U;
  t[MB_VERTICAL_RAIL]                 = U;
  t[MB_HORIZONTAL_RAIL]               = U;
  t[MB_IMPASSABLE_SOUTH_AND_NORTH]    = U;
  t[MB_IMPASSABLE_WEST_AND_EAST]      = U;
  return t;
})();

// ─── MetatileBehavior_Is* helpers 1:1 decomp (= rest of metatile_behavior.c) ──

/** 1:1 decomp `MetatileBehavior_IsATile` (metatile_behavior.c:130-133).
 *  Decomp: `return TRUE;` (= generic tile, never "non-tile"). */
export function MetatileBehavior_IsATile(_metatileBehavior: number): boolean {
  return true;
}

/** 1:1 decomp `MetatileBehavior_IsEncounterTile` (metatile_behavior.c:135-141). */
export function MetatileBehavior_IsEncounterTile(metatileBehavior: number): boolean {
  return (sTileBitAttributes[metatileBehavior] & TILE_FLAG_HAS_ENCOUNTERS) !== 0;
}

/** 1:1 decomp `MetatileBehavior_IsSurfableWaterOrUnderwater` (metatile_behavior.c:280-286). */
export function MetatileBehavior_IsSurfableWaterOrUnderwater(metatileBehavior: number): boolean {
  return (sTileBitAttributes[metatileBehavior] & TILE_FLAG_SURFABLE) !== 0;
}

// Jump tiles (= ledges, hop with animation).
export function MetatileBehavior_IsJumpEast(mb: number): boolean { return mb === MB_JUMP_EAST; }
export function MetatileBehavior_IsJumpWest(mb: number): boolean { return mb === MB_JUMP_WEST; }
export function MetatileBehavior_IsJumpNorth(mb: number): boolean { return mb === MB_JUMP_NORTH; }
export function MetatileBehavior_IsJumpSouth(mb: number): boolean { return mb === MB_JUMP_SOUTH; }

// Grass tiles.
export function MetatileBehavior_IsPokeGrass(mb: number): boolean {
  return mb === MB_TALL_GRASS || mb === MB_LONG_GRASS;
}
export function MetatileBehavior_IsTallGrass(mb: number): boolean {
  return mb === MB_TALL_GRASS;
}
export function MetatileBehavior_IsLongGrass(mb: number): boolean {
  return mb === MB_LONG_GRASS;
}
export function MetatileBehavior_IsAshGrass(mb: number): boolean {
  return mb === MB_ASHGRASS;
}
export function MetatileBehavior_IsShortGrass(mb: number): boolean {
  return mb === MB_SHORT_GRASS;
}
export function MetatileBehavior_IsLongGrassSouthEdge(mb: number): boolean {
  return mb === MB_LONG_GRASS_SOUTH_EDGE;
}

// Sand tiles.
export function MetatileBehavior_IsSandOrDeepSand(mb: number): boolean {
  return mb === MB_SAND || mb === MB_DEEP_SAND;
}
export function MetatileBehavior_IsDeepSand(mb: number): boolean {
  return mb === MB_DEEP_SAND;
}

// Ice tiles.
export function MetatileBehavior_IsIce(mb: number): boolean { return mb === MB_ICE; }
export function MetatileBehavior_IsThinIce(mb: number): boolean { return mb === MB_THIN_ICE; }
export function MetatileBehavior_IsCrackedIce(mb: number): boolean { return mb === MB_CRACKED_ICE; }
/** 1:1 decomp `MetatileBehavior_IsIce_2` (metatile_behavior.c:353-359).
 *  Decomp note: it is a duplicate of IsIce (= probable copy-paste ROM bug). */
export function MetatileBehavior_IsIce_2(mb: number): boolean { return mb === MB_ICE; }

// Water tiles.
export function MetatileBehavior_IsReflective(mb: number): boolean {
  return mb === MB_POND_WATER
      || mb === MB_PUDDLE
      || mb === MBC.MB_UNUSED_SOOTOPOLIS_DEEP_WATER_2  // FIX 1:1 decomp: was missing
      || mb === MB_ICE
      || mb === MB_SOOTOPOLIS_DEEP_WATER
      || mb === MB_REFLECTION_UNDER_BRIDGE;
}
export function MetatileBehavior_IsPuddle(mb: number): boolean { return mb === MB_PUDDLE; }
export function MetatileBehavior_IsShallowFlowingWater(mb: number): boolean {
  return mb === MB_SHALLOW_WATER
      || mb === MB_STAIRS_OUTSIDE_ABANDONED_SHIP
      || mb === MBC.MB_SHOAL_CAVE_ENTRANCE;  // FIX 1:1 decomp: MB_NO_SURFACING was WRONG, SHOAL_CAVE was missing
}
export function MetatileBehavior_IsWaterfall(mb: number): boolean { return mb === MB_WATERFALL; }
export function MetatileBehavior_IsHotSprings(mb: number): boolean { return mb === MB_HOT_SPRINGS; }
export function MetatileBehavior_IsDeepOrOceanWater(mb: number): boolean {
  return mb === MB_DEEP_WATER
      || mb === MB_OCEAN_WATER
      || mb === MB_INTERIOR_DEEP_WATER;
}
/** 1:1 decomp `Unref_MetatileBehavior_IsUnusedSootopolisWater` (metatile_behavior.c:915-923).
 *  `UNUSED` — dead code not referenced; ported for the full mirror. */
export function Unref_MetatileBehavior_IsUnusedSootopolisWater(mb: number): boolean {
  return mb === MBC.MB_UNUSED_SOOTOPOLIS_DEEP_WATER
      || mb === MBC.MB_UNUSED_SOOTOPOLIS_DEEP_WATER_2;
}
export function MetatileBehavior_IsSurfableAndNotWaterfall(mb: number): boolean {
  return MetatileBehavior_IsSurfableWaterOrUnderwater(mb) && mb !== MB_WATERFALL;
}
export function MetatileBehavior_IsDiveable(mb: number): boolean {
  return mb === MB_DEEP_WATER
      || mb === MB_SOOTOPOLIS_DEEP_WATER
      || mb === MB_INTERIOR_DEEP_WATER;
}
export function MetatileBehavior_IsUnableToEmerge(mb: number): boolean {
  // 1:1 VANILLA: the decomp adds `|| mb == MB_WATER_DOOR` ONLY under #ifdef
  // BUGFIX (documented Emerald glitch: you can surface on water doors). We
  // reproduce the original ROM (BUGFIX OFF) → we do NOT include MB_WATER_DOOR.
  return mb === MB_NO_SURFACING
      || mb === MB_SEAWEED_NO_SURFACING;
}
export function MetatileBehavior_IsSeaweed(mb: number): boolean {
  return mb === MB_SEAWEED || mb === MB_SEAWEED_NO_SURFACING;
}

/** 1:1 decomp `Unref_MetatileBehavior_IsUnused05` (metatile_behavior.c:369-375).
 *  `UNUSED` — dead code not referenced; ported for the full mirror. */
export function Unref_MetatileBehavior_IsUnused05(mb: number): boolean {
  return mb === MBC.MB_UNUSED_05;
}

// Forced movement / slide tiles.
export function MetatileBehavior_IsWalkNorth(mb: number): boolean { return mb === MB_WALK_NORTH; }
export function MetatileBehavior_IsWalkSouth(mb: number): boolean { return mb === MB_WALK_SOUTH; }
export function MetatileBehavior_IsWalkWest(mb: number): boolean { return mb === MB_WALK_WEST; }
export function MetatileBehavior_IsWalkEast(mb: number): boolean { return mb === MB_WALK_EAST; }
export function MetatileBehavior_IsSlideNorth(mb: number): boolean { return mb === MB_SLIDE_NORTH; }
export function MetatileBehavior_IsSlideSouth(mb: number): boolean { return mb === MB_SLIDE_SOUTH; }
export function MetatileBehavior_IsSlideWest(mb: number): boolean { return mb === MB_SLIDE_WEST; }
export function MetatileBehavior_IsSlideEast(mb: number): boolean { return mb === MB_SLIDE_EAST; }
export function MetatileBehavior_IsNorthwardCurrent(mb: number): boolean { return mb === MB_NORTHWARD_CURRENT; }
export function MetatileBehavior_IsSouthwardCurrent(mb: number): boolean { return mb === MB_SOUTHWARD_CURRENT; }
export function MetatileBehavior_IsWestwardCurrent(mb: number): boolean { return mb === MB_WESTWARD_CURRENT; }
export function MetatileBehavior_IsEastwardCurrent(mb: number): boolean { return mb === MB_EASTWARD_CURRENT; }
export function MetatileBehavior_IsTrickHouseSlipperyFloor(mb: number): boolean {
  return mb === MB_TRICK_HOUSE_PUZZLE_8_FLOOR;
}
/** 1:1 decomp `MetatileBehavior_IsForcedMovementTile` (metatile_behavior.c:338-351).
 *  Dispatches all the forced movement tiles (= walk/slide/current). */
export function MetatileBehavior_IsForcedMovementTile(mb: number): boolean {
  return MetatileBehavior_IsIce(mb)
      || MetatileBehavior_IsTrickHouseSlipperyFloor(mb)
      || MetatileBehavior_IsWalkNorth(mb)
      || MetatileBehavior_IsWalkSouth(mb)
      || MetatileBehavior_IsWalkWest(mb)
      || MetatileBehavior_IsWalkEast(mb)
      || MetatileBehavior_IsSlideNorth(mb)
      || MetatileBehavior_IsSlideSouth(mb)
      || MetatileBehavior_IsSlideWest(mb)
      || MetatileBehavior_IsSlideEast(mb)
      || MetatileBehavior_IsNorthwardCurrent(mb)
      || MetatileBehavior_IsSouthwardCurrent(mb)
      || MetatileBehavior_IsWestwardCurrent(mb)
      || MetatileBehavior_IsEastwardCurrent(mb)
      || MetatileBehavior_IsWaterfall(mb)
      || MetatileBehavior_IsMuddySlope(mb);
}

// Blocked direction tiles.
export function MetatileBehavior_IsEastBlocked(mb: number): boolean {
  return mb === MB_IMPASSABLE_EAST
      || mb === MB_IMPASSABLE_NORTHEAST
      || mb === MB_IMPASSABLE_SOUTHEAST
      || mb === MB_IMPASSABLE_WEST_AND_EAST
      || mb === MBC.MB_SECRET_BASE_BREAKABLE_DOOR;  // FIX 1:1 decomp: was missing
}
export function MetatileBehavior_IsWestBlocked(mb: number): boolean {
  return mb === MB_IMPASSABLE_WEST
      || mb === MB_IMPASSABLE_NORTHWEST
      || mb === MB_IMPASSABLE_SOUTHWEST
      || mb === MB_IMPASSABLE_WEST_AND_EAST
      || mb === MBC.MB_SECRET_BASE_BREAKABLE_DOOR;  // FIX 1:1 decomp: was missing
}
export function MetatileBehavior_IsNorthBlocked(mb: number): boolean {
  return mb === MB_IMPASSABLE_NORTH
      || mb === MB_IMPASSABLE_NORTHEAST
      || mb === MB_IMPASSABLE_NORTHWEST
      || mb === MB_IMPASSABLE_SOUTH_AND_NORTH;
}
export function MetatileBehavior_IsSouthBlocked(mb: number): boolean {
  return mb === MB_IMPASSABLE_SOUTH
      || mb === MB_IMPASSABLE_SOUTHEAST
      || mb === MB_IMPASSABLE_SOUTHWEST
      || mb === MB_IMPASSABLE_SOUTH_AND_NORTH;
}

// Slope tiles.
export function MetatileBehavior_IsMuddySlope(mb: number): boolean { return mb === MB_MUDDY_SLOPE; }
export function MetatileBehavior_IsBumpySlope(mb: number): boolean { return mb === MB_BUMPY_SLOPE; }

// Rail tiles (= Mauville/Pacifidlog).
export function MetatileBehavior_IsIsolatedVerticalRail(mb: number): boolean {
  return mb === MB_ISOLATED_VERTICAL_RAIL;
}
export function MetatileBehavior_IsIsolatedHorizontalRail(mb: number): boolean {
  return mb === MB_ISOLATED_HORIZONTAL_RAIL;
}
export function MetatileBehavior_IsVerticalRail(mb: number): boolean {
  return mb === MB_VERTICAL_RAIL;
}
export function MetatileBehavior_IsHorizontalRail(mb: number): boolean {
  return mb === MB_HORIZONTAL_RAIL;
}

// Bridge tiles.
export function MetatileBehavior_IsBridgeOverWater(mb: number): boolean {
  // FIX 1:1 decomp: the mirror had MED_EDGE_1/2 (NOT in the decomp) + was missing
  // MB_UNUSED_BRIDGE + MB_BIKE_BRIDGE_OVER_BARRIER.
  return mb === MB_BRIDGE_OVER_OCEAN
      || mb === MB_BRIDGE_OVER_POND_LOW
      || mb === MB_BRIDGE_OVER_POND_MED
      || mb === MB_BRIDGE_OVER_POND_HIGH
      || mb === MB_BRIDGE_OVER_POND_HIGH_EDGE_1
      || mb === MB_BRIDGE_OVER_POND_HIGH_EDGE_2
      || mb === MBC.MB_UNUSED_BRIDGE
      || mb === MBC.MB_BIKE_BRIDGE_OVER_BARRIER;
}
export function MetatileBehavior_IsBridgeOverWaterNoEdge(mb: number): boolean {
  // FIX 1:1 decomp: RANGE `>= MB_BRIDGE_OVER_OCEAN && <= MB_BRIDGE_OVER_POND_HIGH`
  // (the mirror did 3 equalities → was missing MB_BRIDGE_OVER_OCEAN).
  return mb >= MB_BRIDGE_OVER_OCEAN && mb <= MB_BRIDGE_OVER_POND_HIGH;
}

/** 1:1 STRICT decomp `MetatileBehavior_GetBridgeType` (metatile_behavior.c:788-807):
 *    MB_BRIDGE_OVER_OCEAN     --> BRIDGE_TYPE_OCEAN     (Routes 110/119)
 *    MB_BRIDGE_OVER_POND_LOW  --> BRIDGE_TYPE_POND_LOW  (Unused)
 *    MB_BRIDGE_OVER_POND_MED  --> BRIDGE_TYPE_POND_MED  (Route 120, south)
 *    MB_BRIDGE_OVER_POND_HIGH --> BRIDGE_TYPE_POND_HIGH (Route 120, north)
 *    MED_EDGE_1/2 --> BRIDGE_TYPE_POND_MED
 *    HIGH_EDGE_1/2 --> BRIDGE_TYPE_POND_HIGH
 *    default     --> BRIDGE_TYPE_OCEAN
 *  1:1 strict decomp behaviour (= returns 0 by default if mb is not a bridge). */
export function MetatileBehavior_GetBridgeType(mb: number): number {
  // BRIDGE_TYPE_* constants 1:1 decomp include/metatile_behavior.h.
  const BRIDGE_TYPE_OCEAN = 0;
  const BRIDGE_TYPE_POND_MED = 2;
  const BRIDGE_TYPE_POND_HIGH = 3;
  if (mb >= MB_BRIDGE_OVER_OCEAN && mb <= MB_BRIDGE_OVER_POND_HIGH) {
    return mb - MB_BRIDGE_OVER_OCEAN;
  }
  if (mb >= MB_BRIDGE_OVER_POND_MED_EDGE_1 && mb <= MB_BRIDGE_OVER_POND_MED_EDGE_2) {
    return BRIDGE_TYPE_POND_MED;
  }
  if (mb >= MB_BRIDGE_OVER_POND_HIGH_EDGE_1 && mb <= MB_BRIDGE_OVER_POND_HIGH_EDGE_2) {
    return BRIDGE_TYPE_POND_HIGH;
  }
  return BRIDGE_TYPE_OCEAN;
}
export function MetatileBehavior_IsFortreeBridge(mb: number): boolean {
  return mb === MB_FORTREE_BRIDGE;
}

// Pacifidlog log tiles.
export function MetatileBehavior_IsPacifidlogVerticalLogTop(mb: number): boolean {
  return mb === MB_PACIFIDLOG_VERTICAL_LOG_TOP;
}
export function MetatileBehavior_IsPacifidlogVerticalLogBottom(mb: number): boolean {
  return mb === MB_PACIFIDLOG_VERTICAL_LOG_BOTTOM;
}
export function MetatileBehavior_IsPacifidlogHorizontalLogLeft(mb: number): boolean {
  return mb === MB_PACIFIDLOG_HORIZONTAL_LOG_LEFT;
}
export function MetatileBehavior_IsPacifidlogHorizontalLogRight(mb: number): boolean {
  return mb === MB_PACIFIDLOG_HORIZONTAL_LOG_RIGHT;
}
export function MetatileBehavior_IsPacifidlogLog(mb: number): boolean {
  return MetatileBehavior_IsPacifidlogVerticalLogTop(mb)
      || MetatileBehavior_IsPacifidlogVerticalLogBottom(mb)
      || MetatileBehavior_IsPacifidlogHorizontalLogLeft(mb)
      || MetatileBehavior_IsPacifidlogHorizontalLogRight(mb);
}

// Misc terrain.
export function MetatileBehavior_IsMountain(mb: number): boolean {
  return mb === MB_MOUNTAIN_TOP;
}
export function MetatileBehavior_IsFootprints(mb: number): boolean {
  return mb === MB_FOOTPRINTS;
}
export function MetatileBehavior_IsRunningDisallowed(mb: number): boolean {
  return mb === MB_NO_RUNNING
      || mb === MB_LONG_GRASS
      || mb === MB_HOT_SPRINGS
      || MetatileBehavior_IsPacifidlogLog(mb);
}
export function MetatileBehavior_IsCuttableGrass(mb: number): boolean {
  return mb === MB_TALL_GRASS
      || mb === MB_LONG_GRASS
      || mb === MB_ASHGRASS
      || mb === MB_LONG_GRASS_SOUTH_EDGE;
}

// Encounter type queries.
export function MetatileBehavior_IsLandWildEncounter(mb: number): boolean {
  return MetatileBehavior_IsEncounterTile(mb)
      && !MetatileBehavior_IsSurfableWaterOrUnderwater(mb);
}
export function MetatileBehavior_IsWaterWildEncounter(mb: number): boolean {
  return MetatileBehavior_IsEncounterTile(mb)
      && MetatileBehavior_IsSurfableWaterOrUnderwater(mb);
}
export function MetatileBehavior_IsIndoorEncounter(mb: number): boolean {
  return mb === MB_INDOOR_ENCOUNTER;
}

// Interaction tiles (= A button targets).
export function MetatileBehavior_IsCounter(mb: number): boolean { return mb === MB_COUNTER; }
export function MetatileBehavior_IsPC(mb: number): boolean { return mb === MB_PC; }
export function MetatileBehavior_IsPlayerFacingTVScreen(mb: number, direction: number): boolean {
  // 1:1 decomp `MetatileBehavior_IsPlayerFacingTVScreen` (metatile_behavior.c:481-489).
  // Requires direction == DIR_NORTH (=2) AND tile = MB_TELEVISION.
  return direction === 2 && mb === MB_TV;
}
export function MetatileBehavior_IsPlayerRoomPCOn(mb: number): boolean {
  return mb === MB_PLAYER_ROOM_PC_ON;
}
export function MetatileBehavior_IsRunningShoesManual(mb: number): boolean {
  return mb === MB_RUNNING_SHOES_INSTRUCTION;
}
export function MetatileBehavior_IsPictureBookShelf(mb: number): boolean {
  return mb === MB_PICTURE_BOOK_SHELF;
}
export function MetatileBehavior_IsBookShelf(mb: number): boolean { return mb === MB_BOOKSHELF; }
export function MetatileBehavior_IsPokeCenterBookShelf(mb: number): boolean {
  return mb === MB_POKEMON_CENTER_BOOKSHELF;
}
export function MetatileBehavior_IsVase(mb: number): boolean { return mb === MB_VASE; }
export function MetatileBehavior_IsTrashCan(mb: number): boolean { return mb === MB_TRASH_CAN; }
export function MetatileBehavior_IsShopShelf(mb: number): boolean { return mb === MB_SHOP_SHELF; }
export function MetatileBehavior_IsBlueprint(mb: number): boolean { return mb === MB_BLUEPRINT; }
export function MetatileBehavior_IsQuestionnaire(mb: number): boolean { return mb === MB_QUESTIONNAIRE; }
export function MetatileBehavior_IsTrainerHillTimer(mb: number): boolean { return mb === MB_TRAINER_HILL_TIMER; }
export function MetatileBehavior_IsCableBoxResults1(mb: number): boolean { return mb === MB_CABLE_BOX_RESULTS_1; }
export function MetatileBehavior_IsCableBoxResults2(mb: number, direction: number): boolean {
  // 1:1 decomp `MetatileBehavior_IsCableBoxResults2` (metatile_behavior.c:1362-1370):
  // `if (playerDir != CONNECTION_NORTH) return FALSE` — requires facing NORTH (=2).
  // AUDIT 2026-06: was `direction !== 4` (misreading, true for 4 directions).
  return direction === 2 && mb === MB_CABLE_BOX_RESULTS_2;
}
export function MetatileBehavior_IsPlayerFacingWirelessBoxResults(mb: number, direction: number): boolean {
  // 1:1 decomp (metatile_behavior.c:1352-1360): same gate `!= CONNECTION_NORTH` → facing NORTH (=2).
  // AUDIT 2026-06: same correction as IsCableBoxResults2.
  return direction === 2 && mb === MB_WIRELESS_BOX_RESULTS;
}
export function MetatileBehavior_IsRegionMap(mb: number): boolean { return mb === MB_REGION_MAP; }
export function MetatileBehavior_IsClosedSootopolisDoor(mb: number): boolean {
  return mb === MB_CLOSED_SOOTOPOLIS_DOOR;
}
export function MetatileBehavior_IsSkyPillarClosedDoor(mb: number): boolean {
  return mb === MB_SKY_PILLAR_CLOSED_DOOR;
}
export function MetatileBehavior_IsTrickHousePuzzleDoor(mb: number): boolean {
  return mb === MB_TRICK_HOUSE_PUZZLE_DOOR;
}
export function MetatileBehavior_IsPokeblockFeeder(mb: number): boolean {
  return mb === MB_POKEBLOCK_FEEDER;
}

// Normal tile (= no special behavior).
export function MetatileBehavior_IsNormal(mb: number): boolean { return mb === MB_NORMAL; }

// ─── Secret base + decoration constants 1:1 decomp ──────────────────────────
//
// Constants MB_SECRET_BASE_*_* / MB_HOLDS_* / etc. computed from the enum
// `include/constants/metatile_behaviors.h` (= order-based auto-increment).
// Our `decomp-bridge.ts` does not expose all of these constants (= limited
// auto-gen). We inline them here locally with their exact 1:1 decomp value.

const MB_SECRET_BASE_SPOT_RED_CAVE        = 0x90;
const MB_SECRET_BASE_SPOT_BROWN_CAVE      = 0x92;
const MB_SECRET_BASE_SPOT_YELLOW_CAVE     = 0x94;
const MB_SECRET_BASE_SPOT_TREE_LEFT       = 0x96;
const MB_SECRET_BASE_SPOT_SHRUB           = 0x98;
const MB_SECRET_BASE_SPOT_BLUE_CAVE       = 0x9A;
const MB_SECRET_BASE_SPOT_TREE_RIGHT      = 0x9C;
const MB_SECRET_BASE_SCENERY              = 0xB2;
const MB_SECRET_BASE_TRAINER_SPOT         = 0xB3;
const MB_SECRET_BASE_IMPASSABLE           = 0xB9;
const MB_SECRET_BASE_GLITTER_MAT          = 0xBA;
const MB_SECRET_BASE_JUMP_MAT             = 0xBB;
const MB_SECRET_BASE_SPIN_MAT             = 0xBC;
const MB_SECRET_BASE_SOUND_MAT            = 0xBD;
const MB_SECRET_BASE_SAND_ORNAMENT        = 0xBF;
const MB_SECRET_BASE_TV_SHIELD            = 0xC4;
const MB_SECRET_BASE_DECORATION_BASE      = 0xC6;
const MB_SECRET_BASE_POSTER               = 0xC7;
const MB_BERRY_TREE_SOIL_LOCAL            = 0xA0;
const MB_SLOT_MACHINE_LOCAL               = 0x89;
const MB_ROULETTE_LOCAL                   = 0x8A;

// ─── Secret base helpers 1:1 decomp ─────────────────────────────────────────

/** 1:1 decomp `MetatileBehavior_IsSecretBaseCave` (metatile_behavior.c:521-530). */
export function MetatileBehavior_IsSecretBaseCave(mb: number): boolean {
  return mb === MB_SECRET_BASE_SPOT_RED_CAVE
      || mb === MB_SECRET_BASE_SPOT_BROWN_CAVE
      || mb === MB_SECRET_BASE_SPOT_YELLOW_CAVE
      || mb === MB_SECRET_BASE_SPOT_BLUE_CAVE;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseTree` (metatile_behavior.c:532-539). */
export function MetatileBehavior_IsSecretBaseTree(mb: number): boolean {
  return mb === MB_SECRET_BASE_SPOT_TREE_LEFT
      || mb === MB_SECRET_BASE_SPOT_TREE_RIGHT;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseShrub` (metatile_behavior.c:541-547). */
export function MetatileBehavior_IsSecretBaseShrub(mb: number): boolean {
  return mb === MB_SECRET_BASE_SPOT_SHRUB;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBasePC` (metatile_behavior.c:549-555). */
export function MetatileBehavior_IsSecretBasePC(mb: number): boolean {
  return mb === MBC.MB_SECRET_BASE_PC;
}
/** 1:1 decomp `MetatileBehavior_IsRecordMixingSecretBasePC` (metatile_behavior.c:557-563). */
export function MetatileBehavior_IsRecordMixingSecretBasePC(mb: number): boolean {
  return mb === MBC.MB_SECRET_BASE_REGISTER_PC;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseScenery1` (metatile_behavior.c:566-572).
 *  Used by rock/grass floor spaces (= NOT where trainer stands). */
export function MetatileBehavior_IsSecretBaseScenery1(mb: number): boolean {
  return mb === MB_SECRET_BASE_SCENERY;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseTrainerSpot` (metatile_behavior.c:575-581). */
export function MetatileBehavior_IsSecretBaseTrainerSpot(mb: number): boolean {
  return mb === MB_SECRET_BASE_TRAINER_SPOT;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseImpassable` (metatile_behavior.c:583-589). */
export function MetatileBehavior_IsSecretBaseImpassable(mb: number): boolean {
  return mb === MB_SECRET_BASE_IMPASSABLE;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseDecorationBase` (metatile_behavior.c:591-597). */
export function MetatileBehavior_IsSecretBaseDecorationBase(mb: number): boolean {
  return mb === MB_SECRET_BASE_DECORATION_BASE;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBasePoster` (metatile_behavior.c:599-605). */
export function MetatileBehavior_IsSecretBasePoster(mb: number): boolean {
  return mb === MB_SECRET_BASE_POSTER;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseNorthWall` (metatile_behavior.c:615-621). */
export function MetatileBehavior_IsSecretBaseNorthWall(mb: number): boolean {
  return mb === MBC.MB_SECRET_BASE_NORTH_WALL;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseScenery2` (metatile_behavior.c:623-629). */
export function MetatileBehavior_IsSecretBaseScenery2(mb: number): boolean {
  return mb === MB_SECRET_BASE_SCENERY;
}
/** 1:1 decomp `MetatileBehavior_HoldsSmallDecoration` (metatile_behavior.c:631-637). */
export function MetatileBehavior_HoldsSmallDecoration(mb: number): boolean {
  return mb === MBC.MB_HOLDS_SMALL_DECORATION;
}
/** 1:1 decomp `MetatileBehavior_HoldsLargeDecoration` (metatile_behavior.c:639-645). */
export function MetatileBehavior_HoldsLargeDecoration(mb: number): boolean {
  return mb === MBC.MB_HOLDS_LARGE_DECORATION;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseHole` (metatile_behavior.c:647-653). */
export function MetatileBehavior_IsSecretBaseHole(mb: number): boolean {
  return mb === MBC.MB_SECRET_BASE_HOLE;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseBalloon` (metatile_behavior.c:655-661). */
export function MetatileBehavior_IsSecretBaseBalloon(mb: number): boolean {
  return mb === MBC.MB_SECRET_BASE_BALLOON;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseBreakableDoor` (metatile_behavior.c:663-669). */
export function MetatileBehavior_IsSecretBaseBreakableDoor(mb: number): boolean {
  return mb === MBC.MB_SECRET_BASE_BREAKABLE_DOOR;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseSoundMat` (metatile_behavior.c:671-677). */
export function MetatileBehavior_IsSecretBaseSoundMat(mb: number): boolean {
  return mb === MB_SECRET_BASE_SOUND_MAT;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseGlitterMat` (metatile_behavior.c:679-685). */
export function MetatileBehavior_IsSecretBaseGlitterMat(mb: number): boolean {
  return mb === MB_SECRET_BASE_GLITTER_MAT;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseSandOrnament` (metatile_behavior.c:687-693). */
export function MetatileBehavior_IsSecretBaseSandOrnament(mb: number): boolean {
  return mb === MB_SECRET_BASE_SAND_ORNAMENT;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseShieldOrToyTV` (metatile_behavior.c:695-701). */
export function MetatileBehavior_IsSecretBaseShieldOrToyTV(mb: number): boolean {
  return mb === MB_SECRET_BASE_TV_SHIELD;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseJumpMat` (metatile_behavior.c:1102-1108). */
export function MetatileBehavior_IsSecretBaseJumpMat(mb: number): boolean {
  return mb === MB_SECRET_BASE_JUMP_MAT;
}
/** 1:1 decomp `MetatileBehavior_IsSecretBaseSpinMat` (metatile_behavior.c:1110-1116). */
export function MetatileBehavior_IsSecretBaseSpinMat(mb: number): boolean {
  return mb === MB_SECRET_BASE_SPIN_MAT;
}

// ─── Missing misc helpers 1:1 decomp ──────────────────────────────────────

/** 1:1 decomp `MetatileBehavior_HasRipples` (metatile_behavior.c:711-719). */
export function MetatileBehavior_HasRipples(mb: number): boolean {
  return mb === MB_POND_WATER
      || mb === MB_PUDDLE
      || mb === MB_SOOTOPOLIS_DEEP_WATER;
}

/** 1:1 decomp `MetatileBehavior_IsBerryTreeSoil` (metatile_behavior.c:745-751). */
export function MetatileBehavior_IsBerryTreeSoil(mb: number): boolean {
  return mb === MB_BERRY_TREE_SOIL_LOCAL;
}

/** 1:1 decomp `MetatileBehavior_IsLongGrass_Duplicate` (metatile_behavior.c:1380-1386).
 *  Decomp note: duplicate of `IsLongGrass` (= copy-paste ROM bug). */
export function MetatileBehavior_IsLongGrass_Duplicate(mb: number): boolean {
  return mb === MB_LONG_GRASS;
}

/** 1:1 decomp `MetatileBehavior_IsSurfableFishableWater` (metatile_behavior.c:1162-1176). */
export function MetatileBehavior_IsSurfableFishableWater(mb: number): boolean {
  return mb === MB_POND_WATER
      || mb === MB_OCEAN_WATER
      || mb === MB_INTERIOR_DEEP_WATER
      || mb === MB_DEEP_WATER
      || mb === MB_SOOTOPOLIS_DEEP_WATER
      || mb === MB_EASTWARD_CURRENT
      || mb === MB_WESTWARD_CURRENT
      || mb === MB_NORTHWARD_CURRENT
      || mb === MB_SOUTHWARD_CURRENT;
}

/** 1:1 decomp `MetatileBehavior_IsRoulette` (metatile_behavior.c:1086-1092) — unused.
 *  MB_ROULETTE = 0x8A. */
export function MetatileBehavior_IsRoulette(mb: number): boolean {
  return mb === MB_ROULETTE_LOCAL;
}

/** 1:1 decomp `MetatileBehavior_IsLongGrassSouthEdge` (metatile_behavior.c:1388-1394).
 *  Note: already declared above in the "Grass tiles" block — intentional duplicate to
 *  match the decomp call-graph. Keeps the version above (= function name unique). */
// MetatileBehavior_IsLongGrassSouthEdge already declared above.
