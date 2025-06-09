/**
 * event_object_movement.ts — 1:1 mirror of decomp `src/event_object_movement.c`
 * (overworld NPCs / object events : spawn, MovementType, collision, interact,
 * anims, reflections, object-event palettes).
 *
 * Source of truth (= NEVER diverge) :
 *   - `refs/pokeemeraude/src/event_object_movement.c`
 *     (TrySpawnObjectEvents, MovementType_*_Step*, GetObjectEventGraphicsInfo,
 *     the MovementAction funcs, GroundEffects/reflections, object-event palettes)
 *   - `refs/pokeemeraude/include/global.fieldmap.h` (struct
 *     ObjectEvent, ObjectEventTemplate)
 *
 * ── Accepted M3 DEVIATION (NPC sprite rendering) ──
 * NPC sprite rendering is unified on the decomp path (AnimateSprite drives
 * oam.tileNum via the AnimCmds ; sprite.anims wired via graphicsInfo, 245/245
 * records) — like the player sprite (M3 workstream). The legacy manual rendering
 * (NPC_SPRITE_FRAMES) was removed (M3-NPC M1 workstream, dead code). 2 special
 * intro cutscene cases REMAIN, still rendered by hand by `updateNpcSpriteFrame`,
 * to be ported to AnimateSprite (M3-NPC M2/M3) :
 *   - 32×32 Vigoroth (`is32x32`, movers of the Littleroot Town intro)
 *   - 48×48 truck (`useSubsprites`, intro truck) → syncSubspriteOam
 */
import type { DecompRuntime, DecompSprite } from '../harness/runtime/decomp-runtime';
import { loadIndexedPngStrict, loadGbaPal } from '../harness/gba/png-loader';
import type { LoadedPng } from '../harness/gba/png-loader';
import type { OamEntry } from '../harness/gba/types';
import { AllocSpriteTiles, MarkObjTilesFree, getReservedSpriteTileCount, LoadSpritePalette, FreeAllSpritePalettes, setReservedSpritePaletteCount, sSpritePaletteTags } from './sprite';
import { LoadPalette } from '../harness/runtime/decomp-globals';
import { OBJ_PLTT_ID } from '../harness/runtime/decomp-runtime';
// 1:1 decomp : ObjAffineSet (BIOS, decomp-bridge) + SetOamMatrix (sprite.c:673) to drive
// OAM matrices 0/1 animated by CreateReflectionEffectSprites (= water reflection ripple).
import { ObjAffineSet } from '../harness/runtime/decomp-bridge';
import { SetOamMatrix } from '../harness/runtime/decomp-helpers';
// STRICT 1:1 decomp `base_oam.h` : OAM templates per dimension (16x32, 32x32,
// 16x16, 48x48-via-16x32). In CreateSpriteAt, the decomp does `sprite->oam =
// *template->oam`, which sets shape/size/priority from this template. Our port
// derives the template from the catalog frameWidth/frameHeight (= functionally
// equivalent to `graphicsInfo->oam`).
// GetBaseOamForDimensions (non-1:1 port helper, ex-object-event-base-oam) defined at the bottom of this file.
import {
  gObjectEventBaseOam_8x8, gObjectEventBaseOam_16x8, gObjectEventBaseOam_16x16,
  gObjectEventBaseOam_32x8, gObjectEventBaseOam_64x32, gObjectEventBaseOam_16x32,
  gObjectEventBaseOam_32x32, gObjectEventBaseOam_64x64,
} from './data/object_events/base_oam';
import type { OamData } from '../include/gba/types';
// G6 — STRICT 1:1 decomp anim helpers for MovementType callbacks
// (tickWanderAround, tickLookAround). Use SeekSpriteAnim (= 1:1 sprite.c:1359)
// to alternate walk1/walk2 between 2 consecutive steps.
import { SeekSpriteAnim, StartSpriteAnim, AnimateSprite, ProcessSpriteCopyRequests } from './sprite';
// STRICT 1:1 decomp `gObjectEventGraphicsInfoPointers[]` (= 245 ported records).
// Lookup graphicsId → graphicsInfo record that holds oam/size/width/height/etc.
// pure 1:1 decomp. If found, uses graphicsInfo.oam (= shape/size/priority
// from the authoritative base_oam template). Dimensions-based fallback for the
// rare graphicsIds missing from the decomp (= e.g. dynamic OBJ_EVENT_GFX_VAR_*).
// GetObjectEventGraphicsInfo (event_object_movement.c:1538) is defined at the bottom of THIS file (1:1 decomp).
import { gObjectEventGraphicsInfoPointers } from './data/object_events/object_event_graphics_info_pointers';
import { gBerryTreePicTableBuilders, sAnimTable_BerryTree } from './data/object_events/berry_tree_graphics_tables';
import type { ObjectEventGraphicsInfo } from '../include/global.fieldmap';
// 1:1 decomp : PALSLOT_* (include/event_object_movement.h:11-26) + OBJ_EVENT_PAL_TAG_*
// (enum event_object_movement.c:435-471, hosted in the LEAF header mirror to avoid cycles —
// cf. include/event_object_movement.ts). Used by the reflection palette chain
// (LoadObjectReflectionPalette + sPlayerReflectionPaletteSets + sSpecialObject...).
import {
  PALSLOT_PLAYER, PALSLOT_NPC_SPECIAL, OBJ_PALSLOT_COUNT,
  PALSLOT_NPC_1, PALSLOT_NPC_2, PALSLOT_NPC_3, PALSLOT_NPC_4,
  PALSLOT_PLAYER_REFLECTION,
  PALSLOT_NPC_1_REFLECTION, PALSLOT_NPC_2_REFLECTION,
  PALSLOT_NPC_3_REFLECTION, PALSLOT_NPC_4_REFLECTION,
  PALSLOT_NPC_SPECIAL_REFLECTION,
  OBJ_EVENT_PAL_TAG_BRENDAN, OBJ_EVENT_PAL_TAG_BRENDAN_REFLECTION,
  OBJ_EVENT_PAL_TAG_MAY, OBJ_EVENT_PAL_TAG_MAY_REFLECTION,
  OBJ_EVENT_PAL_TAG_PLAYER_UNDERWATER, OBJ_EVENT_PAL_TAG_BRIDGE_REFLECTION,
  OBJ_EVENT_PAL_TAG_NPC_1_REFLECTION, OBJ_EVENT_PAL_TAG_NPC_2_REFLECTION,
  OBJ_EVENT_PAL_TAG_NPC_3_REFLECTION, OBJ_EVENT_PAL_TAG_NPC_4_REFLECTION,
  OBJ_EVENT_PAL_TAG_QUINTY_PLUMP, OBJ_EVENT_PAL_TAG_QUINTY_PLUMP_REFLECTION,
  OBJ_EVENT_PAL_TAG_TRUCK, OBJ_EVENT_PAL_TAG_VIGOROTH, OBJ_EVENT_PAL_TAG_MOVING_BOX,
  OBJ_EVENT_PAL_TAG_CABLE_CAR, OBJ_EVENT_PAL_TAG_SSTIDAL,
  OBJ_EVENT_PAL_TAG_KYOGRE, OBJ_EVENT_PAL_TAG_KYOGRE_REFLECTION,
  OBJ_EVENT_PAL_TAG_GROUDON, OBJ_EVENT_PAL_TAG_GROUDON_REFLECTION,
  OBJ_EVENT_PAL_TAG_NPC_3, OBJ_EVENT_PAL_TAG_SUBMARINE_SHADOW, OBJ_EVENT_PAL_TAG_RED_LEAF,
  OBJ_EVENT_PAL_TAG_NONE,
} from '../include/event_object_movement';

/** STRICT 1:1 decomp `gReflectionEffectPaletteMap[16]` (event_object_movement.c:182).
 *  Maps an object event's MAIN palette slot → its REFLECTION palette slot.
 *  (Brought back from engine/field/object-event-graphics-info.ts, batch 17a unification.) */
export const gReflectionEffectPaletteMap: ReadonlyArray<number> = (() => {
  const m = new Array<number>(16).fill(0);
  m[PALSLOT_PLAYER] = PALSLOT_PLAYER_REFLECTION;
  m[PALSLOT_PLAYER_REFLECTION] = PALSLOT_PLAYER_REFLECTION;
  m[PALSLOT_NPC_1] = PALSLOT_NPC_1_REFLECTION;
  m[PALSLOT_NPC_2] = PALSLOT_NPC_2_REFLECTION;
  m[PALSLOT_NPC_3] = PALSLOT_NPC_3_REFLECTION;
  m[PALSLOT_NPC_4] = PALSLOT_NPC_4_REFLECTION;
  m[PALSLOT_NPC_1_REFLECTION] = PALSLOT_NPC_1_REFLECTION;
  m[PALSLOT_NPC_2_REFLECTION] = PALSLOT_NPC_2_REFLECTION;
  m[PALSLOT_NPC_3_REFLECTION] = PALSLOT_NPC_3_REFLECTION;
  m[PALSLOT_NPC_4_REFLECTION] = PALSLOT_NPC_4_REFLECTION;
  m[PALSLOT_NPC_SPECIAL] = PALSLOT_NPC_SPECIAL_REFLECTION;
  m[PALSLOT_NPC_SPECIAL_REFLECTION] = PALSLOT_NPC_SPECIAL_REFLECTION;
  return m;
})();
import {
  type ObjectEventTemplate,
  type MapHeader,
  MAP_OFFSET,
  gMapHeader,
  MapGridGetCollisionAt,
  MapGridGetElevationAt,
  MapGridGetMetatileBehaviorAt,
  GetMapBorderIdAt,
  CanCameraMoveInDirection,
} from './fieldmap';
import { GetCameraTopLeftCoords, gTotalCamera, gCamera, gFieldCamera } from './field_camera';
import {
  gPlayerAvatar, GetPlayerFacingDirection, GetPlayerMovementDirection,
  PlayerGetCopyableMovement, T_TILE_CENTER,
} from './field_player_avatar';
import { ObjectEventIsFarawayIslandMew, GetMewMoveDirection } from './faraway_island';
import {
  DIR_NONE, DIR_SOUTH, DIR_NORTH, DIR_WEST, DIR_EAST,
  DIR_SOUTHWEST, DIR_SOUTHEAST, DIR_NORTHWEST, DIR_NORTHEAST,
} from '../include/global.fieldmap';
import { _registerGObjectEvents, _registerNpcHelpers, _registerUpdateObjectEventsForCameraUpdate, _registerCameraObjectHelpers } from './engine/field/field-globals';
import { FlagGet, FlagSet, VarGet } from './engine/script/script-vars';
import { Random } from './random';
// For OBJ_EVENT_GFX_VAR_N resolution at spawn (= rival NPC sprite of the opposite gender).
import { reverseDecompConstant as _reverseDecompConstant } from '../harness/runtime/decomp-constants';
// 1:1 decomp : direct access to vars via `gSaveBlock1Ptr->vars[id - VARS_START]`
// (event_data.c:164-180). The `save-block-state` foundation allows the import without
// an ESM cycle (= before, we went through gameState.getVar, which created
// `object-events → game-state → load_save → object-events`).
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { OBJECT_EVENT_TEMPLATES_COUNT } from '../include/constants/global';
import { GetSaveBlock1 } from './save';
import { GetStageByBerryTreeId, GetBerryTypeByBerryTreeId, BERRY_STAGE_NO_BERRY, BERRY_STAGE_FLOWERING } from './berry';
// Reflections relocated to the 1:1 mirror (field_effect_helpers.c) — called by the spine
// GroundEffect_Water/IceReflection (function body → safe ESM cycle).
import { SetUpReflection } from './field_effect_helpers';
import { FieldEffectStart, gFieldEffectArguments, FLDEFF_SHADOW, FLDEFF_EXCLAMATION_MARK_ICON, FLDEFF_QUESTION_MARK_ICON, FLDEFF_HEART_ICON, FLDEFF_TREE_DISGUISE, FLDEFF_MOUNTAIN_DISGUISE,
  FLDEFF_TALL_GRASS, FLDEFF_LONG_GRASS, FLDEFF_RIPPLE, FLDEFF_DUST, FLDEFF_SAND_FOOTPRINTS, FLDEFF_DEEP_SAND_FOOTPRINTS, FLDEFF_BIKE_TIRE_TRACKS,
  FLDEFF_SPLASH, FLDEFF_SAND_PILE, FLDEFF_JUMP_TALL_GRASS, FLDEFF_JUMP_LONG_GRASS, FLDEFF_JUMP_SMALL_SPLASH, FLDEFF_JUMP_BIG_SPLASH, FLDEFF_SHORT_GRASS, FLDEFF_HOT_SPRINGS_WATER, FLDEFF_BUBBLES, FLDEFF_FEET_IN_FLOWING_WATER, FLDEFF_BERRY_TREE_GROWTH_SPARKLE } from './field_effect';
// 1:1 decomp `MetatileBehavior_Is*` predicates (metatile_behavior.c) — game/ mirror.
// Used by the ground-effect spine (GetGroundEffectFlags_* + reflection type).
import {
  MetatileBehavior_IsTallGrass, MetatileBehavior_IsLongGrass, MetatileBehavior_IsShortGrass,
  MetatileBehavior_IsIce, MetatileBehavior_IsReflective, MetatileBehavior_IsDeepSand,
  MetatileBehavior_IsSandOrDeepSand, MetatileBehavior_IsFootprints, MetatileBehavior_IsShallowFlowingWater,
  MetatileBehavior_IsPacifidlogLog, MetatileBehavior_IsPuddle, MetatileBehavior_IsHotSprings,
  MetatileBehavior_IsSeaweed, MetatileBehavior_IsSurfableWaterOrUnderwater, MetatileBehavior_IsATile,
  MetatileBehavior_HasRipples, MetatileBehavior_IsPokeGrass,
  MetatileBehavior_IsSouthBlocked, MetatileBehavior_IsNorthBlocked,
  MetatileBehavior_IsEastBlocked, MetatileBehavior_IsWestBlocked,
} from './metatile_behavior';

const BASE = '/decomp/em';

// ─── Constants 1:1 decomp ────────────────────────────────────────────────────

export const OBJECT_EVENTS_COUNT = 16;

const sMovementDelaysMedium = [32, 64, 96, 128];
const gStandardDirections = [DIR_SOUTH, DIR_NORTH, DIR_WEST, DIR_EAST];

// ─── Direction : vectors, opposites, anim nums (brought back from direction-coords.ts) ──
// Mirror unification : in the decomp these tables/functions live IN
// event_object_movement.c (sDirectionToVectors :907, sOppositeDirections,
// sFace/sMoveDirection*AnimNums :715-769, MoveCoords, GetOppositeDirection :4991,
// Get*AnimNum :4495-4525). The const tables are defined HERE, before their
// top-level call sites (_sDirectionAnimFuncsBySpeed only REFERENCES the
// hoisted functions → safe). Exported : fieldmap/field_control_avatar (tables,
// debt : the decomp keeps them static and goes through MoveCoords) + bike/trainer_see/
// field_effect_helpers/field_player_avatar (public functions of the .c, 1:1).

/** dx per direction. 1:1 decomp `sDirectionToVectors[N].x` (event_object_movement.c:907). */
export const DIR_TO_DX: readonly number[] = [
  /* DIR_NONE      */  0,
  /* DIR_SOUTH     */  0,
  /* DIR_NORTH     */  0,
  /* DIR_WEST      */ -1,
  /* DIR_EAST      */  1,
  /* DIR_SOUTHWEST */ -1,
  /* DIR_SOUTHEAST */  1,
  /* DIR_NORTHWEST */ -1,
  /* DIR_NORTHEAST */  1,
];

/** dy per direction. 1:1 decomp `sDirectionToVectors[N].y` (event_object_movement.c:907). */
export const DIR_TO_DY: readonly number[] = [
  /* DIR_NONE      */  0,
  /* DIR_SOUTH     */  1,
  /* DIR_NORTH     */ -1,
  /* DIR_WEST      */  0,
  /* DIR_EAST      */  0,
  /* DIR_SOUTHWEST */  1,
  /* DIR_SOUTHEAST */  1,
  /* DIR_NORTHWEST */ -1,
  /* DIR_NORTHEAST */ -1,
];

/** 1:1 decomp `sOppositeDirections` (event_object_movement.c) — indexed by DIR_*
 *  directly (the decomp indexes by direction-1, the DIR_NONE slot absorbs the offset). */
export const OPPOSITE_DIR: readonly number[] = [
  /* DIR_NONE      */ DIR_NONE,
  /* DIR_SOUTH     */ DIR_NORTH,
  /* DIR_NORTH     */ DIR_SOUTH,
  /* DIR_WEST      */ DIR_EAST,
  /* DIR_EAST      */ DIR_WEST,
  /* DIR_SOUTHWEST */ DIR_NORTHEAST,
  /* DIR_SOUTHEAST */ DIR_NORTHWEST,
  /* DIR_NORTHWEST */ DIR_SOUTHEAST,
  /* DIR_NORTHEAST */ DIR_SOUTHWEST,
];

/** 1:1 decomp `MoveCoords(direction, x, y)` (event_object_movement.c). */
export function MoveCoords(direction: number, x: number, y: number): { x: number; y: number } {
  return {
    x: x + (DIR_TO_DX[direction] ?? 0),
    y: y + (DIR_TO_DY[direction] ?? 0),
  };
}

/** 1:1 decomp `GetOppositeDirection` (event_object_movement.c:4991-5000) :
 *  1:1 bounds check (direction <= DIR_NONE or > 8 → unchanged). */
export function GetOppositeDirection(direction: number): number {
  if (direction <= DIR_NONE || direction > 8) return direction;
  return OPPOSITE_DIR[direction]!;
}

/** 1:1 decomp ANIM_STD_* (include/constants/event_object_movement.h). */
const ANIM_STD_FACE_SOUTH      = 0;
const ANIM_STD_FACE_NORTH      = 1;
const ANIM_STD_FACE_WEST       = 2;
const ANIM_STD_FACE_EAST       = 3;
const ANIM_STD_GO_SOUTH        = 4;
const ANIM_STD_GO_NORTH        = 5;
const ANIM_STD_GO_WEST         = 6;
const ANIM_STD_GO_EAST         = 7;
const ANIM_STD_GO_FAST_SOUTH   = 8;
const ANIM_STD_GO_FAST_NORTH   = 9;
const ANIM_STD_GO_FAST_WEST    = 10;
const ANIM_STD_GO_FAST_EAST    = 11;
const ANIM_STD_GO_FASTER_SOUTH = 12;
const ANIM_STD_GO_FASTER_NORTH = 13;
const ANIM_STD_GO_FASTER_WEST  = 14;
const ANIM_STD_GO_FASTER_EAST  = 15;
const ANIM_STD_GO_FASTEST_SOUTH = 16;
const ANIM_STD_GO_FASTEST_NORTH = 17;
const ANIM_STD_GO_FASTEST_WEST  = 18;
const ANIM_STD_GO_FASTEST_EAST  = 19;
// 1:1 decomp ANIM_BUNNY_HOP_BACK_WHEEL_* (= ANIM_STD_COUNT + 0..3 ; ANIM_STD_COUNT = 20).
const ANIM_BUNNY_HOP_BACK_WHEEL_SOUTH = 20;
const ANIM_BUNNY_HOP_BACK_WHEEL_NORTH = 21;
const ANIM_BUNNY_HOP_BACK_WHEEL_WEST  = 22;
const ANIM_BUNNY_HOP_BACK_WHEEL_EAST  = 23;

/** 1:1 decomp `sFaceDirectionAnimNums[]` (event_object_movement.c:715-725).
 *  NW/NE diagonals = FACE_NORTH (1:1). */
const sFaceDirectionAnimNums: readonly number[] = [
  ANIM_STD_FACE_SOUTH,  // DIR_NONE → fallback SOUTH
  ANIM_STD_FACE_SOUTH,  // DIR_SOUTH
  ANIM_STD_FACE_NORTH,  // DIR_NORTH
  ANIM_STD_FACE_WEST,   // DIR_WEST
  ANIM_STD_FACE_EAST,   // DIR_EAST
  ANIM_STD_FACE_SOUTH,  // DIR_SOUTHWEST
  ANIM_STD_FACE_SOUTH,  // DIR_SOUTHEAST
  ANIM_STD_FACE_NORTH,  // DIR_NORTHWEST
  ANIM_STD_FACE_NORTH,  // DIR_NORTHEAST
];

/** 1:1 decomp `sMoveDirectionAnimNums[]` (event_object_movement.c:726-736). */
const sMoveDirectionAnimNums: readonly number[] = [
  ANIM_STD_GO_SOUTH,
  ANIM_STD_GO_SOUTH,
  ANIM_STD_GO_NORTH,
  ANIM_STD_GO_WEST,
  ANIM_STD_GO_EAST,
  ANIM_STD_GO_SOUTH,
  ANIM_STD_GO_SOUTH,
  ANIM_STD_GO_NORTH,
  ANIM_STD_GO_NORTH,
];

/** 1:1 decomp `sMoveDirectionFastAnimNums[]` (event_object_movement.c:737-747). */
const sMoveDirectionFastAnimNums: readonly number[] = [
  ANIM_STD_GO_FAST_SOUTH,
  ANIM_STD_GO_FAST_SOUTH,
  ANIM_STD_GO_FAST_NORTH,
  ANIM_STD_GO_FAST_WEST,
  ANIM_STD_GO_FAST_EAST,
  ANIM_STD_GO_FAST_SOUTH,
  ANIM_STD_GO_FAST_SOUTH,
  ANIM_STD_GO_FAST_NORTH,
  ANIM_STD_GO_FAST_NORTH,
];

/** 1:1 decomp `sMoveDirectionFasterAnimNums[]`. */
const sMoveDirectionFasterAnimNums: readonly number[] = [
  ANIM_STD_GO_FASTER_SOUTH,
  ANIM_STD_GO_FASTER_SOUTH,
  ANIM_STD_GO_FASTER_NORTH,
  ANIM_STD_GO_FASTER_WEST,
  ANIM_STD_GO_FASTER_EAST,
  ANIM_STD_GO_FASTER_SOUTH,
  ANIM_STD_GO_FASTER_SOUTH,
  ANIM_STD_GO_FASTER_NORTH,
  ANIM_STD_GO_FASTER_NORTH,
];

/** 1:1 decomp `sMoveDirectionFastestAnimNums[]`. */
const sMoveDirectionFastestAnimNums: readonly number[] = [
  ANIM_STD_GO_FASTEST_SOUTH,
  ANIM_STD_GO_FASTEST_SOUTH,
  ANIM_STD_GO_FASTEST_NORTH,
  ANIM_STD_GO_FASTEST_WEST,
  ANIM_STD_GO_FASTEST_EAST,
  ANIM_STD_GO_FASTEST_SOUTH,
  ANIM_STD_GO_FASTEST_SOUTH,
  ANIM_STD_GO_FASTEST_NORTH,
  ANIM_STD_GO_FASTEST_NORTH,
];

/** 1:1 decomp `sAcroWheelieDirectionAnimNums[]` (event_object_movement.c:781). */
const sAcroWheelieDirectionAnimNums: readonly number[] = [
  ANIM_BUNNY_HOP_BACK_WHEEL_SOUTH,  // DIR_NONE
  ANIM_BUNNY_HOP_BACK_WHEEL_SOUTH,  // DIR_SOUTH
  ANIM_BUNNY_HOP_BACK_WHEEL_NORTH,  // DIR_NORTH
  ANIM_BUNNY_HOP_BACK_WHEEL_WEST,   // DIR_WEST
  ANIM_BUNNY_HOP_BACK_WHEEL_EAST,   // DIR_EAST
  ANIM_BUNNY_HOP_BACK_WHEEL_SOUTH,  // DIR_SOUTHWEST
  ANIM_BUNNY_HOP_BACK_WHEEL_SOUTH,  // DIR_SOUTHEAST
  ANIM_BUNNY_HOP_BACK_WHEEL_NORTH,  // DIR_NORTHWEST
  ANIM_BUNNY_HOP_BACK_WHEEL_NORTH,  // DIR_NORTHEAST
];

/** 1:1 decomp `GetFaceDirectionAnimNum` (event_object_movement.c:4495-4498). */
export function GetFaceDirectionAnimNum(direction: number): number {
  return sFaceDirectionAnimNums[direction] ?? ANIM_STD_FACE_SOUTH;
}

/** 1:1 decomp `GetMoveDirectionAnimNum` (event_object_movement.c:4500-4503). */
export function GetMoveDirectionAnimNum(direction: number): number {
  return sMoveDirectionAnimNums[direction] ?? ANIM_STD_GO_SOUTH;
}

/** 1:1 decomp `GetMoveDirectionFastAnimNum` (event_object_movement.c:4505-4508). */
export function GetMoveDirectionFastAnimNum(direction: number): number {
  return sMoveDirectionFastAnimNums[direction] ?? ANIM_STD_GO_FAST_SOUTH;
}

/** 1:1 decomp `GetMoveDirectionFasterAnimNum`. */
export function GetMoveDirectionFasterAnimNum(direction: number): number {
  return sMoveDirectionFasterAnimNums[direction] ?? ANIM_STD_GO_FASTER_SOUTH;
}

/** 1:1 decomp `GetMoveDirectionFastestAnimNum`. */
export function GetMoveDirectionFastestAnimNum(direction: number): number {
  return sMoveDirectionFastestAnimNums[direction] ?? ANIM_STD_GO_FASTEST_SOUTH;
}

/** 1:1 decomp `GetAcroWheelieDirectionAnimNum` (event_object_movement.c:4525). */
export function GetAcroWheelieDirectionAnimNum(direction: number): number {
  return sAcroWheelieDirectionAnimNums[direction] ?? ANIM_BUNNY_HOP_BACK_WHEEL_SOUTH;
}

// ─── 1:1 decomp `IsMetatileDirectionallyImpassable` (event_object_movement.c:4715) ───
// (Brought back from the former `metatile-behavior-helpers.ts`, its true decomp home.)
/** 1:1 decomp `gOppositeDirectionBlockedMetatileFuncs` (event_object_movement.c:893).
 *  Indexed by direction-1. Checks whether the CURRENT tile blocks the EXIT in the direction. */
const sOppositeDirectionBlockedFuncs: ReadonlyArray<(b: number) => boolean> = [
  MetatileBehavior_IsSouthBlocked, MetatileBehavior_IsNorthBlocked,
  MetatileBehavior_IsWestBlocked, MetatileBehavior_IsEastBlocked,
];
/** 1:1 decomp `gDirectionBlockedMetatileFuncs` (event_object_movement.c:899). Indexed by
 *  direction-1. Checks whether the TARGET tile blocks the ENTRY from the opposite direction. */
const sDirectionBlockedFuncs: ReadonlyArray<(b: number) => boolean> = [
  MetatileBehavior_IsNorthBlocked, MetatileBehavior_IsSouthBlocked,
  MetatileBehavior_IsEastBlocked, MetatileBehavior_IsWestBlocked,
];
/** 1:1 decomp `IsMetatileDirectionallyImpassable` (event_object_movement.c:4715).
 *  TRUE if (current blocks the exit in the direction) OR (target blocks the entry from
 *  the opposite direction). direction = DIR_SOUTH/NORTH/WEST/EAST (1..4). */
export function IsMetatileDirectionallyImpassable(
  currentBehavior: number, targetBehavior: number, direction: number,
): boolean {
  const idx = direction - 1;
  if (idx < 0 || idx >= 4) return false;
  return sOppositeDirectionBlockedFuncs[idx](currentBehavior)
      || sDirectionBlockedFuncs[idx](targetBehavior);
}

// ─── STRICT 1:1 decomp FISHING anim tables (event_object_movement.c:836-868) ───
// Indices into `sAnimTable_Fishing` : ANIM_TAKE_OUT_ROD_* = 0..3, ANIM_PUT_AWAY_ROD_* = 4..7,
// ANIM_HOOKED_POKEMON_* = 8..11. (The decomp also maps the diagonals SW/SE→SOUTH, NW/NE→NORTH ;
// the player is ALWAYS cardinal while fishing → we only list the cardinals, `?? <south>` covers the rest.)
const sFishingDirectionAnimNums: Readonly<Record<number, number>> = {
  [DIR_NONE]: 0, [DIR_SOUTH]: 0, [DIR_NORTH]: 1, [DIR_WEST]: 2, [DIR_EAST]: 3,  // ANIM_TAKE_OUT_ROD_*
};
/** 1:1 decomp `u8 GetFishingDirectionAnimNum(u8 direction)` (event_object_movement.c:4550). */
export function GetFishingDirectionAnimNum(direction: number): number {
  return sFishingDirectionAnimNums[direction] ?? 0;
}

const sFishingNoCatchDirectionAnimNums: Readonly<Record<number, number>> = {
  [DIR_NONE]: 4, [DIR_SOUTH]: 4, [DIR_NORTH]: 5, [DIR_WEST]: 6, [DIR_EAST]: 7,  // ANIM_PUT_AWAY_ROD_*
};
/** 1:1 decomp `u8 GetFishingNoCatchDirectionAnimNum(u8 direction)` (event_object_movement.c:4555). */
export function GetFishingNoCatchDirectionAnimNum(direction: number): number {
  return sFishingNoCatchDirectionAnimNums[direction] ?? 4;
}

const sFishingBiteDirectionAnimNums: Readonly<Record<number, number>> = {
  [DIR_NONE]: 8, [DIR_SOUTH]: 8, [DIR_NORTH]: 9, [DIR_WEST]: 10, [DIR_EAST]: 11,  // ANIM_HOOKED_POKEMON_*
};
/** 1:1 decomp `u8 GetFishingBiteDirectionAnimNum(u8 direction)` (event_object_movement.c:4560). */
export function GetFishingBiteDirectionAnimNum(direction: number): number {
  return sFishingBiteDirectionAnimNums[direction] ?? 8;
}

/** STRICT 1:1 decomp `ObjectEventTurn(struct ObjectEvent *, u8 direction)` (event_object_movement.c:1779) :
 *    SetObjectEventDirection(objectEvent, direction);
 *    if (!objectEvent->inanimate) { StartSpriteAnim(sprite, GetFaceDirectionAnimNum(facingDirection)); SeekSpriteAnim(sprite, 0); }
 *  Turns the object event toward `direction` + (re)starts the "face" anim from frame 0. */
export function ObjectEventTurn(objectEvent: ObjectEvent, direction: number): void {
  SetObjectEventDirection(objectEvent, direction);
  if (!objectEvent.inanimate && objectEvent.spriteId >= 0) {
    // StartSpriteAnim(...) + SeekSpriteAnim(0) → our StartSpriteAnim already restarts from frame 0.
    getRuntime().StartSpriteAnim(objectEvent.spriteId, GetFaceDirectionAnimNum(objectEvent.facingDirection));
  }
}


/** STRICT 1:1 decomp `sDirectionAnimFuncsBySpeed[]` (movement_action_func_tables.h:605) :
 *  the step anim depends on MOVE_SPEED. ⚠️ FAST_2 (2) → Fast (NOT Faster) : that is what made
 *  the acro bike (RIDE_WATER_CURRENT, speed 2) + the mach top speed (WALK_FASTER, speed 2) too fast. */
const _sDirectionAnimFuncsBySpeed: ReadonlyArray<(d: number) => number> = [
  GetMoveDirectionAnimNum,         // MOVE_SPEED_NORMAL (0)
  GetMoveDirectionFastAnimNum,     // MOVE_SPEED_FAST_1 (1)
  GetMoveDirectionFastAnimNum,     // MOVE_SPEED_FAST_2 (2)
  GetMoveDirectionFasterAnimNum,   // MOVE_SPEED_FASTER (3)
  GetMoveDirectionFastestAnimNum,  // MOVE_SPEED_FASTEST (4)
];

// STRICT 1:1 decomp `sRunningDirectionAnimNums` (event_object_movement.c:869-878).
// Maps direction → running animNum. ANIM_RUN_SOUTH=20, etc. (= sAnimTable_BrendanMayNormal
// [20..23] → sAnim_RunSouth/North/West/East = running frames 9-17). Used by the
// player dash (StartRunningAnim) — distinct from GO_FAST (8-11), which has no running peak.
const sRunningDirectionAnimNums: Readonly<Record<number, number>> = {
  [DIR_NONE]: 20,   // ANIM_RUN_SOUTH
  [DIR_SOUTH]: 20,  // ANIM_RUN_SOUTH
  [DIR_NORTH]: 21,  // ANIM_RUN_NORTH
  [DIR_WEST]: 22,   // ANIM_RUN_WEST
  [DIR_EAST]: 23,   // ANIM_RUN_EAST
};

/** 1:1 decomp `u8 GetRunningDirectionAnimNum(u8 direction)` (event_object_movement.c:4565). */
export function GetRunningDirectionAnimNum(direction: number): number {
  return sRunningDirectionAnimNums[direction] ?? 20;
}

// ─── Object event graphics catalog ──────────────────────────────────────────

interface GraphicsInfo {
  png: string;
  frameWidth: number;
  frameHeight: number;
  displayWidth: number;
  displayHeight: number;
}

let _graphicsCatalog: Record<string, GraphicsInfo> | null = null;

// STRICT 1:1 decomp `sPicTable_BrendanNormal` (object_event_pic_tables.h:1-20) +
// `sPicTable_MayNormal` (:992-1011) : these 4 graphicsIds use 2 distinct PNG
// buffers (= gObjectEventPic_X_Normal + gObjectEventPic_X_Running) mixed into
// a single SpriteFrameImage[18] (frames 0-8 normal + 9-17 running).
//
// Our catalog only has 1 PNG per graphicsId (= primary = walking.png). For the
// secondary one (= running.png), we define an explicit mapping here. The preload
// loads both PNGs and the spawn passes both converted buffers to the factory.
const MULTI_PNG_SECONDARY_PATHS: Readonly<Record<string, string>> = {
  OBJ_EVENT_GFX_BRENDAN_NORMAL: 'object_events/people/brendan/running.png',
  OBJ_EVENT_GFX_MAY_NORMAL: 'object_events/people/may/running.png',
  OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL: 'object_events/people/brendan/running.png',
  OBJ_EVENT_GFX_RIVAL_MAY_NORMAL: 'object_events/people/may/running.png',
};

async function loadGraphicsCatalog(): Promise<Record<string, GraphicsInfo>> {
  if (_graphicsCatalog) return _graphicsCatalog;
  const r = await fetch(`${BASE}/object-event-graphics.json`);
  if (!r.ok) throw new Error(`object-event-graphics.json load failed: ${r.status}`);
  _graphicsCatalog = await r.json() as Record<string, GraphicsInfo>;
  return _graphicsCatalog;
}

// ─── PNG cache + parallel preload (Phase 4.8 Task 2) ────────────────────────
// Decomp's TrySpawnObjectEvents is synchronous — no async PNG loading mid-game.
// To match that : we preload ALL the map's PNGs (+ connections) in
// PARALLEL at map init/cross-border, then SpawnObjectEventsOnMap +
// TrySpawnObjectEvents read from the cache, synchronously.

/** Cache of already parsed PNGs. Key = full path (e.g. `/decomp/em/<png>`). */
const _npcPngCache = new Map<string, LoadedPng>();
/** In-flight promises to dedupe concurrent loads. */
const _npcPngLoading = new Map<string, Promise<LoadedPng>>();

/** Load (or reuse cached) a PNG for NPC graphics. Dedupe via _npcPngLoading. */
async function loadNpcPng(path: string): Promise<LoadedPng> {
  const cached = _npcPngCache.get(path);
  if (cached) return cached;
  let pending = _npcPngLoading.get(path);
  if (!pending) {
    pending = loadIndexedPngStrict(path, 4).then(png => {
      _npcPngCache.set(path, png);
      _npcPngLoading.delete(path);
      return png;
    }).catch(err => {
      _npcPngLoading.delete(path);
      throw err;
    });
    _npcPngLoading.set(path, pending);
  }
  return pending;
}

// ─── Berry tree graphics (special multi-PNG case + swap per berry) ───────────
/** Public directory of the berry tree PNGs (dirt_pile, sprout, + 1 per berry). */
const BERRY_TREE_PNG_DIR = `${BASE}/object_events/berry_trees`;

/** Resolves the 3 PNG paths of a berry tree (dirt_pile + sprout + berry) from
 *  its berryTreeId. 1:1 decomp `gBerryTreePicTablePointers` : the pic table (and
 *  therefore the berry PNG) depends on berryType = `gSaveBlock1.berryTrees[id].berry`.
 *  For an empty plot (stage NO_BERRY → berryType 0) we fall back to entry 0
 *  (Cheri) ; the sprite will be invisible anyway (1:1 SetBerryTreeGraphics
 *  makes it invisible if BERRY_STAGE_NO_BERRY). */
function _berryTreePngPaths(berryTreeId: number): string[] {
  const berryType = GetBerryTypeByBerryTreeId(berryTreeId);
  let berryId = berryType - 1;
  if (berryId < 0 || berryId >= gBerryTreePicTableBuilders.length) berryId = 0;
  const berryPng = gBerryTreePicTableBuilders[berryId].png;
  return [
    `${BERRY_TREE_PNG_DIR}/dirt_pile.png`,
    `${BERRY_TREE_PNG_DIR}/sprout.png`,
    `${BERRY_TREE_PNG_DIR}/${berryPng}.png`,
  ];
}

/** PARALLEL preload of all the PNGs of mapHeader's NPC templates.
 *  Resolved when all the loads are done (or have silently failed).
 *  Idempotent : if already cached, fast no-op.
 *
 *  Phase 3 session 123 : resolves OBJ_EVENT_GFX_VAR_N → actual gfx via
 *  VAR_OBJ_GFX_ID_N (= rival NPC sprite of the opposite gender). Without this, the
 *  rival's PNG was never preloaded → spawn returns false → invisible rival. */
export async function preloadNpcGraphicsForMap(mapHeader: MapHeader): Promise<void> {
  const templates = mapHeader.events?.objectEvents ?? [];
  if (templates.length === 0) return;
  const catalog = await loadGraphicsCatalog();
  const paths = new Set<string>();
  for (const template of templates) {
    if (!template.graphicsIdRaw) continue;
    let key = template.graphicsIdRaw;
    // Resolve OBJ_EVENT_GFX_VAR_N → actual gfx (= 1:1 decomp logic).
    const varMatch = key.match(/^OBJ_EVENT_GFX_VAR_(\d+)$/);
    if (varMatch) {
      const n = Number(varMatch[1]);
      const gfxIdValue = VarGet(`VAR_OBJ_GFX_ID_${n}`);
      if (gfxIdValue !== 0) {
        const resolved = _reverseDecompConstant(gfxIdValue, 'OBJ_EVENT_GFX_');
        if (resolved) key = resolved;
      }
    }
    // Berry tree : special case (not in the catalog, 3 distinct PNGs assembled
    // at runtime by berryType). Preload dirt_pile + sprout + the berry.
    if (key === 'OBJ_EVENT_GFX_BERRY_TREE') {
      for (const p of _berryTreePngPaths(template.trainerRange_berryTreeId)) paths.add(p);
      continue;
    }
    const graphics = catalog[key];
    if (!graphics) continue;
    // Phase 4.10 : allow 48×48 (= truck), 32×32 (= Vigoroth) in addition to the
    // standard 16×32.
    const is48x48 = graphics.frameWidth === 48 && graphics.frameHeight === 48;
    const is32x32 = graphics.frameWidth === 32 && graphics.frameHeight === 32;
    const is16x32 = graphics.frameWidth === 16 && graphics.frameHeight === 32;
    const is16x16 = graphics.frameWidth === 16 && graphics.frameHeight === 16;
    if (!is48x48 && !is32x32 && !is16x32 && !is16x16) continue;
    if (graphics.displayWidth !== graphics.frameWidth || graphics.displayHeight !== graphics.frameHeight) continue;
    paths.add(`${BASE}/${graphics.png}`);
    // STRICT 1:1 : if graphicsKey uses 2 PNG buffers (BrendanNormal, MayNormal,
    // RivalBrendan, RivalMay), also preload the secondary one (running.png).
    const secondary = MULTI_PNG_SECONDARY_PATHS[key];
    if (secondary) paths.add(`${BASE}/${secondary}`);
  }
  await Promise.all(
    [...paths].map(p =>
      loadNpcPng(p).catch((e: unknown) => {
        console.warn(`[object-events] preload failed for ${p}:`, e);
        return null;
      }),
    ),
  );
}

// ─── Object Event struct ────────────────────────────────────────────────────

export interface ObjectEvent {
  // ─── Bit flags 1:1 decomp `struct ObjectEvent` (global.fieldmap.h:194-255) ──
  active: boolean;
  /** 1:1 decomp `singleMovementActive:1`. True when a single MovementAction
   *  is in progress (= non-held movement). Reset at step end. */
  singleMovementActive: boolean;
  /** 1:1 decomp `triggerGroundEffectsOnMove:1`. Flag to trigger ground
   *  effects (= grass rustle, sand kick, water splash) on the next move. */
  triggerGroundEffectsOnMove: boolean;
  /** 1:1 decomp `triggerGroundEffectsOnStop:1`. Same but on stop. */
  triggerGroundEffectsOnStop: boolean;
  /** 1:1 decomp `disableCoveringGroundEffects:1`. */
  disableCoveringGroundEffects: boolean;
  /** 1:1 decomp `landingJump:1`. Jump landing flag. */
  landingJump: boolean;
  /** 1:1 decomp `heldMovementActive:1`. True when `ObjectEventSetHeldMovement`
   *  has queued a movement action (= used by scripted walks + door warps). */
  heldMovementActive: boolean;
  /** 1:1 decomp `spriteAnimPausedBackup:1` (global.fieldmap.h ObjectEvent struct).
   *  Backup of sprite.animPaused at FreezeObjectEvent ; restored by UnfreezeObject
   *  Event. Allows pausing the anims during lockall + resuming cleanly. */
  spriteAnimPausedBackup: boolean;
  /** 1:1 decomp `spriteAffineAnimPausedBackup:1`. Backup affineAnimPaused. */
  spriteAffineAnimPausedBackup: boolean;
  /** 1:1 decomp `heldMovementFinished:1`. True when the held movement has just
   *  finished (= read by `ObjectEventClearHeldMovementIfFinished`). */
  heldMovementFinished: boolean;
  /** 1:1 decomp `facingDirectionLocked:1`. When TRUE, the sprite's facing direction
   *  is frozen (= used during scripted movements so the facing doesn't change). */
  facingDirectionLocked: boolean;
  /** 1:1 decomp `disableAnim:1`. Disable sprite animation. */
  disableAnim: boolean;
  /** 1:1 decomp `enableAnim:1`. Re-enable anim after disable. */
  enableAnim: boolean;
  /** 1:1 decomp `inanimate:1`. Inanimate NPC (= mailbox, vase, etc.). */
  inanimate: boolean;
  invisible: boolean;
  /** 1:1 decomp `offScreen:1`. */
  offScreen: boolean;
  /** 1:1 decomp `trackedByCamera:1`. */
  trackedByCamera: boolean;
  /** 1:1 decomp `isPlayer:1`. True for the player ObjectEvent. */
  isPlayer: boolean;
  /** 1:1 decomp `hasReflection:1`. Player/NPC on water → reflection visible. */
  hasReflection: boolean;
  /** 1:1 decomp `inShortGrass:1`. Player/NPC in short grass → footprints. */
  inShortGrass: boolean;
  /** 1:1 decomp `inShallowFlowingWater:1`. */
  inShallowFlowingWater: boolean;
  /** 1:1 decomp `inSandPile:1`. Step on sand → kick effect. */
  inSandPile: boolean;
  /** 1:1 decomp `inHotSprings:1`. Hot springs anim. */
  inHotSprings: boolean;
  /** 1:1 decomp `hasShadow:1`. Player jump → shadow visible. */
  hasShadow: boolean;
  /** 1:1 decomp `disableJumpLandingGroundEffect:1`. */
  disableJumpLandingGroundEffect: boolean;
  /** 1:1 decomp `fixedPriority:1`. */
  fixedPriority: boolean;
  /** 1:1 decomp `hideReflection:1`. */
  hideReflection: boolean;
  // ─── Fields (= u8 + structs 1:1 decomp) ─────────────────────────────────
  spriteId: number;
  graphicsId: string;
  movementType: string;
  localId: number;
  /** Raw local_id from JSON (e.g. 'LOCALID_LITTLEROOT_MOM'). Empty if no
   *  local_id specified. Used by movement-system to resolve applymovement
   *  LOCALID_X. */
  localIdRaw: string;
  /** 1:1 decomp `objectEvent->mapNum + mapGroup`. Identifies which map this
   *  NPC comes from (= allows dedup when crossing a border : old map NPCs
   *  kept, new map's NPCs spawned alongside). Phase 4.8 connections.
   *  Format : map ID string (e.g. 'MAP_LITTLEROOT_TOWN'). */
  mapId: string;
  /** 1:1 decomp `objectEvent->script` : label of the script to run on interact.
   *  Phase 4.5 : ScriptContext_SetupScript(npc.scriptLabel) on the A button. */
  scriptLabel: string;
  /** 1:1 decomp `objectEvent->currentCoords`. During a walk : TARGET cell
   *  (= where the NPC will arrive). Outside a walk : stable position (= current = previous). */
  currentCoordsX: number;
  currentCoordsY: number;
  /** 1:1 decomp `objectEvent->previousCoords`. During a walk : SOURCE cell
   *  (= where the NPC left from). Outside a walk : = currentCoords (= stable position).
   *  Used by DoesObjectCollideWithObjectAt to block SOURCE+TARGET during
   *  a walk → prevents a step-on race between NPCs and between player↔NPC. */
  previousCoordsX: number;
  previousCoordsY: number;
  facingDirection: number;
  objTileBase: number;
  /** Number of OBJ tiles allocated for this NPC (= 1:1 decomp sprite.c:566
   *  `AllocSpriteTiles(images->size / TILE_SIZE_4BPP)` = tiles of ONE frame for the
   *  images/dynamic-copy flow ; = TILES_PER_NPC for legacy multi-frame sprites).
   *  Used to free EXACTLY the right number of tiles at despawn (1:1 decomp
   *  `DestroySprite` sprite.c:625 `tileEnd = images->size / TILE_SIZE_4BPP + tileNum`). */
  objTileCount: number;
  paletteBank: number;
  worldX: number;
  worldY: number;
  /** Phase 4.10 : true if the NPC uses a subsprite table (= 48×48 truck etc).
   *  When true, updateNpcSpriteFrame skips its tileId calculation (= 16×32
   *  frame layout invalid for a multi-OAM sprite). syncSubspriteOam refreshes
   *  the child OAMs every frame from sprite.tileBase + sub.tileOffset. */
  useSubsprites: boolean;
  /** True if the NPC is a 32×32 single-OAM sprite (= Vigoroth movers). 16 tiles
   *  per frame ; updateNpcSpriteFrame alternates between 3 frames loaded
   *  consecutively in VRAM (face / walk1 / walk2). No direction switch — Vigoroth
   *  always shows the same orientation (= "carrying box" sprite face down,
   *  "facing away" face up). */
  is32x32: boolean;
  /** True if the sprite is an animated 16x16 (= NINJA_BOY kids 9-frame standard
   *  anim loaded consecutively in VRAM). updateNpcSpriteFrame's is16x16 branch
   *  cycles oam.tileId between face/walk1/walk2 per direction. */
  is16x16: boolean;
  movementStep: number;
  movementDelay: number;
  walkFramesLeft: number;
  walkDirection: number;
  walkAnimAlt: 0 | 1;
  /** 1:1 decomp `frozen` field. If TRUE, the state machine is skipped → NPC stays in
   *  its current facing direction. Set by tryInteractWithFacingNPC to
   *  stop the NPC from turning mid-dialogue. Reset by UnfreezeAllNpcs (=
   *  called when the player walks = exits the interaction). */
  frozen: boolean;
  /** 1:1 decomp `objectEvent->initialCoords`. Position at spawn, used
   *  by WALK_BACK_AND_FORTH to return to the origin after a step + by
   *  IsCoordOutsideObjectEventMovementRange to confine WANDER NPCs. */
  initialCoordsX: number;
  initialCoordsY: number;
  /** 1:1 decomp `objectEvent->range.rangeX/rangeY` (event_object_movement.c).
   *  Movement range bounds from initialCoords : WANDER/WALK NPCs cannot
   *  walk outside `[initial - range, initial + range]`. 0 = no range = free.
   *  Comes from the template JSON `movement_range_x/y`. */
  movementRangeX: number;
  movementRangeY: number;
  /** 1:1 decomp `directionSequenceIndex`. WALK_BACK_AND_FORTH : 0 = forward,
   *  1 = backward. ROTATE_* : index in the rotation sequence. */
  directionSeqIdx: number;
  /** 1:1 decomp `sprite.x2 / sprite.y2` (= secondary OAM offsets, additional
   *  to sprite.x/y). Used by `SetObjectEventSpritePosByLocalIdAndMap` to
   *  move a sprite off-grid (= e.g. truck box bouncing during a cinematic).
   *  Default 0 = sprite at its normal position. */
  visualOffsetX: number;
  visualOffsetY: number;
  /** 1:1 decomp `currentElevation:4` (4-bit). 0 = ground level. >0 = bridge/
   *  staircase elevation. Used by `IsElevationMismatchAt` to block player
   *  passage between tiles of different elevation. */
  currentElevation: number;
  /** 1:1 decomp `previousElevation:4`. Elevation of the previous tile. */
  previousElevation: number;
  /** 1:1 decomp `mapNum` (= map index within the group). Separate from mapId string.
   *  Used for ObjectEventTemplate matching + spawn detection. */
  mapNum: number;
  /** 1:1 decomp `mapGroup` (= map group index, e.g. MAP_GROUP_LITTLEROOT). */
  mapGroup: number;
  /** 1:1 decomp `trainerType`. Trainer behavior if the NPC is a trainer (=
   *  TRAINER_TYPE_NORMAL = engages if the player is in line of sight, TRAINER_TYPE_SEE_ALL_
   *  DIRECTIONS = engages if the player is within omnidirectional range). */
  trainerType: number;
  /** 1:1 decomp `trainerRange_berryTreeId` (= packed u8). For trainers : line of
   *  sight range (= 1..7 tiles). For berry trees : berryTreeId. */
  trainerRange_berryTreeId: number;
  /** 1:1 decomp `currentMetatileBehavior`. Cached metatile behavior at the
   *  current position. Updated at every step end via `ObjectEventUpdateCurrent
   *  MetatileBehavior`. Used by `HideShowWarpArrow` + ground effects + collision. */
  currentMetatileBehavior: number;
  /** 1:1 decomp `previousMetatileBehavior`. Cached metatile behavior of the previous
   *  tile. Used to detect a transition (= e.g. step OFF tall grass). */
  previousMetatileBehavior: number;
  /** 1:1 decomp `movementDirection:4`. Direction of the last applied MovementAction
   *  (= differs from `facingDirection`, which can be locked).
   *  Used by `HideShowWarpArrow` to determine which arrow direction to show. */
  movementDirection: number;
  /** 1:1 decomp `previousMovementDirection`. Direction of the last COMPLETED
   *  MovementAction. Used by `PlayerAllowForcedMovementIfMovingSameDirection`. */
  previousMovementDirection: number;
  /** 1:1 decomp `fieldEffectSpriteId`. Sprite ID of an attached field effect
   *  (= e.g. reflection, shadow). MAX_SPRITES (64) = none. */
  fieldEffectSpriteId: number;
  /** 1:1 decomp `warpArrowSpriteId`. Sprite ID of the attached visual warp arrow.
   *  MAX_SPRITES (64) = none. Used by `HideShowWarpArrow` + `ShowWarpArrowSprite`.
   *  Set by `CreateWarpArrowSprite` at the player object event spawn. */
  warpArrowSpriteId: number;
  /** 1:1 decomp `movementActionId`. Action ID in progress (= e.g. MOVEMENT_ACTION_
   *  WALK_NORMAL_DOWN = 0x09). Used by MovementType state machines + held
   *  movement system. */
  movementActionId: number;
  /** 1:1 decomp `playerCopyableMovement`. For the player, indicates which
   *  movement type is "copyable" by NPCs with MOVEMENT_TYPE_COPY_*
   *  (= NPCs that mimic the player). Cf. `COPY_MOVE_*` enum. */
  playerCopyableMovement: number;
  /** 1:1 decomp `sprite->data[7] sBerryTreeFlags`
   *  (event_object_movement.c:3069). Bits BERRY_FLAG_SET_GFX (1<<0) /
   *  BERRY_FLAG_SPARKLING (1<<1) / BERRY_FLAG_JUST_PICKED (1<<2).
   *  Used by the MovementType_BerryTreeGrowth state machine. */
  berryTreeFlags: number;
  /** 1:1 decomp `sprite->data[2] sTimer` (event_object_movement.c:3068).
   *  Used by the BERRYTREEFUNC_SPARKLE / SPARKLE_END counter (64 frames). */
  berryTreeTimer: number;
  /** 1:1 decomp `sprite->data[7]` for MovementType_TreeDisguise/MountainDisguise/
   *  Buried (event_object_movement.c:4359/4380/4392). Bool flag "disguise init done".
   *  Without this flag, the tick would re-trigger FieldEffectStart every frame. */
  disguiseStarted: boolean;
  /** 1:1 decomp `sprite->sActionFuncId = data[1]`. Multi-step action state
   *  (= e.g. MovementAction_Delay Step0→Step1→Step2). Different from
   *  movementStep (= sTypeFuncId = MovementType state). */
  actionStep: number;
  /** 1:1 decomp `sprite->data[3]`. Generic timer for multi-step actions
   *  (= Delay_1/2/4/8/16, WalkNormal duration, etc.). */
  actionTimer: number;
  /** 1:1 decomp `sprite->data[4] sDistance`. Jump distance (IN_PLACE/NORMAL/FAR). */
  jumpDistance: number;
  /** 1:1 decomp `sprite->data[5] sJumpType`. Jump type (HIGH/LOW/NORMAL). */
  jumpType: number;
  /** 1:1 decomp `sprite->data[4] sSpeed` for walk movement (event_object_movement.c:8223).
   *  MOVE_SPEED_NORMAL/FAST_1/FAST_2/FASTER/FASTEST/SLOWER. */
  walkSpeed: number;
  /** 1:1 decomp `sprite->sNumSteps` for the WalkSlow path (event_object_movement.c
   *  :5152 UpdateWalkSlowAnim). Counter of px shifts performed (= 16 px = 1 tile
   *  done). The WalkSlow path uses the "1 px every 2 frames" pattern over 32 frames.
   *  Different from actionTimer (= sprite.data[3] generic timer) to preserve
   *  the 1:1 decomp state machine. */
  walkSlowNumSteps: number;
  /** 1:1 decomp `sprite->data[6]` for the Figure8 anim (event_object_movement.c:8385).
   *  Index into sFigure8XOffsets/YOffsets (= 0..71 = FIGURE_8_LENGTH-1). */
  figure8Idx: number;
  /** 1:1 decomp `sprite->data[7]` for the Figure8 anim. Current phase (0..4).
   *  Phase 0/1/2/3 = 4 quarters of the 8. Phase 4 = finished. */
  figure8Phase: number;
}

/** MAX_SPRITES sentinel value 1:1 decomp src/sprite.c. = 64 (= gSprites array
 *  size). Used for "absent" sprite-ID fields (= e.g. fieldEffectSpriteId,
 *  warpArrowSpriteId = MAX_SPRITES = no sprite attached). */
const MAX_SPRITES = 64;

/** 1:1 decomp convention : `gPlayerAvatar.objectEventId` points to the player's
 *  slot in `gObjectEvents[]`. Our impl : we reserve `gObjectEvents[0]`
 *  as the player slot. NPCs spawn via `findIndex(o => !o.active)`, which naturally
 *  skips slot 0 if the player is `active=true` (= init in
 *  `InitPlayerAvatar`).
 *
 *  The ROM decomp uses `SpawnSpecialObjectEvent`, which allocates dynamically,
 *  so the slot can vary. Our simplification : fixed slot 0 for the player.
 *  Same idea as `LOCALID_PLAYER = 0xFF` but for the index into gObjectEvents. */
export const PLAYER_OBJECT_EVENT_SLOT = 0;

export const gObjectEvents: ObjectEvent[] = Array.from({ length: OBJECT_EVENTS_COUNT }, () => ({
  // Bit flags (= 1:1 decomp struct ObjectEvent l.196-223, all init FALSE).
  active: false,
  singleMovementActive: false,
  triggerGroundEffectsOnMove: false,
  triggerGroundEffectsOnStop: false,
  disableCoveringGroundEffects: false,
  landingJump: false,
  heldMovementActive: false,
  spriteAnimPausedBackup: false,
  spriteAffineAnimPausedBackup: false,
  heldMovementFinished: false,
  facingDirectionLocked: false,
  disableAnim: false,
  enableAnim: false,
  inanimate: false,
  invisible: false,
  offScreen: false,
  trackedByCamera: false,
  isPlayer: false,
  hasReflection: false,
  inShortGrass: false,
  inShallowFlowingWater: false,
  inSandPile: false,
  inHotSprings: false,
  hasShadow: false,
  disableJumpLandingGroundEffect: false,
  fixedPriority: false,
  hideReflection: false,
  // Fields u8 + structs.
  spriteId: -1,
  graphicsId: '',
  movementType: '',
  localId: 0,
  localIdRaw: '',
  mapId: '',
  mapNum: 0,
  mapGroup: 0,
  trainerType: 0,
  trainerRange_berryTreeId: 0,
  scriptLabel: '',
  currentCoordsX: 0,
  currentCoordsY: 0,
  previousCoordsX: 0,
  previousCoordsY: 0,
  initialCoordsX: 0,
  initialCoordsY: 0,
  facingDirection: DIR_SOUTH,
  movementDirection: DIR_SOUTH,
  previousMovementDirection: DIR_SOUTH,
  currentElevation: 0,
  previousElevation: 0,
  currentMetatileBehavior: 0,  // MB_NORMAL
  previousMetatileBehavior: 0,
  movementActionId: 0xFF,  // 1:1 decomp MOVEMENT_ACTION_NONE sentinel
  fieldEffectSpriteId: MAX_SPRITES,
  warpArrowSpriteId: MAX_SPRITES,
  playerCopyableMovement: 0,
  berryTreeFlags: 0,
  berryTreeTimer: 0,
  disguiseStarted: false,
  actionStep: 0,
  actionTimer: 0,
  jumpDistance: 0,
  jumpType: 0,
  walkSpeed: 0,
  walkSlowNumSteps: 0,
  figure8Idx: 0,
  figure8Phase: 0,
  objTileBase: 0,
  objTileCount: 0,
  paletteBank: 0,
  worldX: 0,
  worldY: 0,
  movementStep: 0,
  movementDelay: 0,
  walkFramesLeft: 0,
  walkDirection: DIR_NONE,
  walkAnimAlt: 0,
  frozen: false,
  is32x32: false,
  is16x16: false,
  movementRangeX: 0,
  movementRangeY: 0,
  directionSeqIdx: 0,
  useSubsprites: false,
  visualOffsetX: 0,
  visualOffsetY: 0,
}));

// ─── Coord shift helpers 1:1 decomp event_object_movement.c ─────────────────

/** 1:1 decomp `ShiftObjectEventCoords` (event_object_movement.c:2117-2123) :
 *    objectEvent->previousCoords.x = objectEvent->currentCoords.x;
 *    objectEvent->previousCoords.y = objectEvent->currentCoords.y;
 *    objectEvent->currentCoords.x = x;
 *    objectEvent->currentCoords.y = y;
 *  Used at the START of a walk : previous = old pos, current = new target.
 *  During the walk, current/previous stay fixed at TARGET/SOURCE. */
export function ShiftObjectEventCoords(npc: ObjectEvent, x: number, y: number): void {
  npc.previousCoordsX = npc.currentCoordsX;
  npc.previousCoordsY = npc.currentCoordsY;
  npc.currentCoordsX = x;
  npc.currentCoordsY = y;
}

/** STRICT 1:1 decomp `ShiftStillObjectEventCoords` (event_object_movement.c:2162-2165) :
 *    ShiftObjectEventCoords(objectEvent, objectEvent->currentCoords.x, objectEvent->currentCoords.y);
 *  Used at the END of a walk : previous = current → NPC stable, no more
 *  collision on the source cell. */
export function ShiftStillObjectEventCoords(npc: ObjectEvent): void {
  ShiftObjectEventCoords(npc, npc.currentCoordsX, npc.currentCoordsY);
}

/** 1:1 decomp `ObjectEventUpdateMetatileBehaviors` (event_object_movement.c:7428-7432).
 *
 *  Decomp body :
 *  ```c
 *  static void ObjectEventUpdateMetatileBehaviors(struct ObjectEvent *objEvent) {
 *      objEvent->previousMetatileBehavior = MapGridGetMetatileBehaviorAt(
 *          objEvent->previousCoords.x, objEvent->previousCoords.y);
 *      objEvent->currentMetatileBehavior = MapGridGetMetatileBehaviorAt(
 *          objEvent->currentCoords.x, objEvent->currentCoords.y);
 *  }
 *  ```
 *
 *  Called by the decomp in 3 contexts :
 *    - `GetAllGroundEffectFlags_OnSpawn` (= at an object event's spawn)
 *    - `GetAllGroundEffectFlags_OnBeginStep` (= start of a step)
 *    - `GetAllGroundEffectFlags_OnFinishStep` (= end of a step)
 *
 *  Used by `HideShowWarpArrow` (= warp arrow direction match) + collision
 *  detection + ground effect dispatch (= grass rustle / sand kick / water
 *  splash / etc.).
 *
 *  Coords note : `currentCoords` / `previousCoords` are in INTERNAL coords
 *  (= +MAP_OFFSET, 1:1 decomp ObjectEvent struct convention). `MapGridGetMetatile
 *  BehaviorAt` takes internal coords directly. */
/** STRICT 1:1 decomp `MOVEMENT_ACTION_NONE = 0xFF` (include/constants/event_object_movement.h:247).
 *  Sentinel for `movementActionId` indicating "no action active".
 *  ⚠️ FIX : it was 0xFE (= the value of MOVEMENT_ACTION_STEP_END, l.246 !) → collision +
 *  inconsistency with the slot init (0xFF, l.652) and the other hardcoded 0xFF uses
 *  (2697/6051). So a cleared held carried movementActionId=254=STEP_END instead of 255. */
const MOVEMENT_ACTION_NONE = 0xFF;

/** 1:1 decomp `ObjectEventIsMovementOverridden` (event_object_movement.c:4854-4860).
 *
 *  Decomp body :
 *  ```c
 *  if (objectEvent->singleMovementActive || objectEvent->heldMovementActive)
 *      return TRUE;
 *  return FALSE;
 *  ```
 *
 *  Used by `ObjectEventSetHeldMovement` to gate applying a new
 *  movement action (= if already overridden, refuses). */
export function ObjectEventIsMovementOverridden(objectEvent: ObjectEvent): boolean {
  return objectEvent.singleMovementActive || objectEvent.heldMovementActive;
}

/** 1:1 decomp `ObjectEventIsHeldMovementActive` (event_object_movement.c:4862-4868).
 *
 *  Decomp body :
 *  ```c
 *  if (objectEvent->heldMovementActive && objectEvent->movementActionId != MOVEMENT_ACTION_NONE)
 *      return TRUE;
 *  return FALSE;
 *  ```
 *
 *  Used by `UpdateObjectEventCurrentMovement` to dispatch ExecHeldMovementAction. */
export function ObjectEventIsHeldMovementActive(objectEvent: ObjectEvent): boolean {
  return objectEvent.heldMovementActive && objectEvent.movementActionId !== MOVEMENT_ACTION_NONE;
}

/** 1:1 decomp `ObjectEventSetHeldMovement` (event_object_movement.c:4870-4881).
 *
 *  Decomp body :
 *  ```c
 *  if (ObjectEventIsMovementOverridden(objectEvent))
 *      return TRUE;
 *  UnfreezeObjectEvent(objectEvent);
 *  objectEvent->movementActionId = movementActionId;
 *  objectEvent->heldMovementActive = TRUE;
 *  objectEvent->heldMovementFinished = FALSE;
 *  gSprites[objectEvent->spriteId].sActionFuncId = 0;
 *  return FALSE;
 *  ```
 *
 *  Used by `Task_ExitDoor`, `Task_DoDoorWarp`, scripted movement applymovement
 *  to queue a movement action on an ObjectEvent. Returns TRUE if refused
 *  (= already overridden), FALSE if accepted. */
export function ObjectEventSetHeldMovement(objectEvent: ObjectEvent, movementActionId: number): boolean {
  if (ObjectEventIsMovementOverridden(objectEvent)) return true;
  // STRICT 1:1 decomp event_object_movement.c:4875 : UnfreezeObjectEvent(objectEvent)
  // — called through the function to restore animPaused/affineAnimPaused from the backups
  // (event_object_movement.c:8175-8183). Inline `frozen=false` would have missed those restores.
  UnfreezeObjectEvent(objectEvent);
  objectEvent.movementActionId = movementActionId;
  objectEvent.heldMovementActive = true;
  objectEvent.heldMovementFinished = false;
  // 1:1 decomp `gSprites[objectEvent->spriteId].sActionFuncId = 0` (4880).
  // H1.1+ : we now have an actionStep field at the ObjectEvent level that
  // serves as sActionFuncId. Reset at the start of a new action (= multi-step
  // Delay/Walk/etc. restart from Step0).
  objectEvent.actionStep = 0;
  return false;
}

/** 1:1 decomp `ObjectEventForceSetHeldMovement` (event_object_movement.c:4883-4887).
 *
 *  Decomp body :
 *  ```c
 *  ObjectEventClearHeldMovementIfActive(objectEvent);
 *  ObjectEventSetHeldMovement(objectEvent, movementActionId);
 *  ```
 *
 *  Used to override an existing held movement (= unlike SetHeldMovement,
 *  which refuses if already active). */
export function ObjectEventForceSetHeldMovement(objectEvent: ObjectEvent, movementActionId: number): void {
  ObjectEventClearHeldMovementIfActive(objectEvent);
  ObjectEventSetHeldMovement(objectEvent, movementActionId);
}

/** 1:1 decomp `ObjectEventClearHeldMovementIfActive` (event_object_movement.c:4889-4893). */
export function ObjectEventClearHeldMovementIfActive(objectEvent: ObjectEvent): void {
  if (objectEvent.heldMovementActive) {
    ObjectEventClearHeldMovement(objectEvent);
  }
}

/** 1:1 decomp `ObjectEventClearHeldMovement` (event_object_movement.c:4895-4902).
 *
 *  Decomp body :
 *  ```c
 *  objectEvent->movementActionId = MOVEMENT_ACTION_NONE;
 *  objectEvent->heldMovementActive = FALSE;
 *  objectEvent->heldMovementFinished = FALSE;
 *  gSprites[objectEvent->spriteId].sTypeFuncId = 0;
 *  gSprites[objectEvent->spriteId].sActionFuncId = 0;
 *  ```
 */
export function ObjectEventClearHeldMovement(objectEvent: ObjectEvent): void {
  objectEvent.movementActionId = MOVEMENT_ACTION_NONE;
  objectEvent.heldMovementActive = false;
  objectEvent.heldMovementFinished = false;
  // Sprite anim state reset : see the note in ObjectEventSetHeldMovement.
}

/** 1:1 decomp `ObjectEventCheckHeldMovementStatus` (event_object_movement.c:4904-4910).
 *
 *  Decomp body :
 *  ```c
 *  if (objectEvent->heldMovementActive)
 *      return objectEvent->heldMovementFinished;
 *  return 16;
 *  ```
 *
 *  Returns :
 *    - `heldMovementFinished` flag (0 or 1) if a held movement is active.
 *    - 16 (= "no held movement" sentinel) if not active.
 *
 *  Used by `ObjectEventClearHeldMovementIfFinished` to decide on an auto-clear. */
export function ObjectEventCheckHeldMovementStatus(objectEvent: ObjectEvent): number {
  if (objectEvent.heldMovementActive) {
    return objectEvent.heldMovementFinished ? 1 : 0;
  }
  return 16;
}

/** 1:1 decomp `ObjectEventClearHeldMovementIfFinished` (event_object_movement.c:4912-4919).
 *
 *  Decomp body :
 *  ```c
 *  u8 heldMovementStatus = ObjectEventCheckHeldMovementStatus(objectEvent);
 *  if (heldMovementStatus != 0 && heldMovementStatus != 16)
 *      ObjectEventClearHeldMovementIfActive(objectEvent);
 *  return heldMovementStatus;
 *  ```
 *
 *  Used by the scripts' `waitmovement` opcode to check if the movement is done +
 *  auto-clear. Returns same status as Check (= the caller distinguishes done/notDone). */
export function ObjectEventClearHeldMovementIfFinished(objectEvent: ObjectEvent): number {
  const heldMovementStatus = ObjectEventCheckHeldMovementStatus(objectEvent);
  if (heldMovementStatus !== 0 && heldMovementStatus !== 16) {
    ObjectEventClearHeldMovementIfActive(objectEvent);
  }
  return heldMovementStatus;
}

/** 1:1 decomp `ObjectEventGetHeldMovementActionId` (event_object_movement.c:4921-4927). */
export function ObjectEventGetHeldMovementActionId(objectEvent: ObjectEvent): number {
  if (objectEvent.heldMovementActive) {
    return objectEvent.movementActionId;
  }
  return MOVEMENT_ACTION_NONE;
}

/** 1:1 decomp `SpawnSpecialObjectEvent` (event_object_movement.c) helper
 *  specialized for the PLAYER. Inits `gObjectEvents[PLAYER_OBJECT_EVENT_SLOT]`
 *  as the player ObjectEvent.
 *
 *  Decomp `InitPlayerAvatar` (field_player_avatar.c:1364-1394) :
 *  ```c
 *  playerObjEventTemplate.localId = LOCALID_PLAYER;
 *  playerObjEventTemplate.graphicsId = GetPlayerAvatarGraphicsIdByStateIdAndGender(...);
 *  playerObjEventTemplate.x = x - MAP_OFFSET;
 *  playerObjEventTemplate.y = y - MAP_OFFSET;
 *  playerObjEventTemplate.elevation = ELEVATION_TRANSITION;
 *  playerObjEventTemplate.movementType = MOVEMENT_TYPE_PLAYER;
 *  ...
 *  objectEventId = SpawnSpecialObjectEvent(&playerObjEventTemplate);
 *  objectEvent = &gObjectEvents[objectEventId];
 *  objectEvent->isPlayer = TRUE;
 *  objectEvent->warpArrowSpriteId = CreateWarpArrowSprite();
 *  ObjectEventTurn(objectEvent, direction);
 *  ```
 *
 *  Used by `InitPlayerAvatar` (player-avatar.ts) at map load + post-warp.
 *
 *  @param mapX        Player position LOGICAL X (= without MAP_OFFSET).
 *  @param mapY        Player position LOGICAL Y.
 *  @param direction   Initial facing direction (DIR_*).
 *  @param graphicsKey Player graphics ID (= 'Brendan' / 'May'). */
export function InitPlayerObjectEvent(
  mapX: number, mapY: number, direction: number, graphicsKey: string,
): void {
  const npc = gObjectEvents[PLAYER_OBJECT_EVENT_SLOT];
  // 1:1 decomp : init all fields to their default value + override the
  // player-specific ones.
  npc.active = true;
  npc.invisible = false;
  npc.isPlayer = true;
  npc.localId = 0xFF;  // 1:1 decomp LOCALID_PLAYER = 255 (= sentinel for
                       // matching scripted movements via the 'LOCALID_PLAYER' string).
  npc.localIdRaw = 'LOCALID_PLAYER';
  npc.graphicsId = graphicsKey;
  npc.movementType = 'MOVEMENT_TYPE_PLAYER';
  npc.scriptLabel = '';
  // 1:1 decomp `InitObjectEventStateFromTemplate` (event_object_movement.c:1298) :
  //   x = template->x + MAP_OFFSET;  ← INTERNAL coords storage
  //   objectEvent->currentCoords.x = x;  etc.
  // R3 refactor : `gObjectEvents` now stores INTERNAL coords (= +
  // MAP_OFFSET), strict 1:1 path identical to the decomp.
  npc.currentCoordsX = mapX + MAP_OFFSET;
  npc.currentCoordsY = mapY + MAP_OFFSET;
  npc.previousCoordsX = mapX + MAP_OFFSET;
  npc.previousCoordsY = mapY + MAP_OFFSET;
  npc.initialCoordsX = mapX + MAP_OFFSET;
  npc.initialCoordsY = mapY + MAP_OFFSET;
  npc.facingDirection = direction;
  npc.movementDirection = direction;
  npc.previousMovementDirection = direction;
  npc.currentElevation = 3;  // 1:1 decomp ELEVATION_TRANSITION (= 3) default
  npc.previousElevation = 3;
  npc.movementActionId = MOVEMENT_ACTION_NONE;
  npc.fieldEffectSpriteId = MAX_SPRITES;
  npc.warpArrowSpriteId = MAX_SPRITES;  // 1:1 decomp CreateWarpArrowSprite()
                                         // called separately by the scene (= our
                                         // architecture : loadAndInitMap calls DestroyWarp +
                                         // CreateWarpArrowSprite).
  npc.playerCopyableMovement = 0;
  // 1:1 web port : set mapId = current map so that SaveObjectEvents persists
  // the player snap with its mapId. Without it, snap.mapId='' → LoadObjectEvents
  // filter `if (snap.mapId && currentMapId && snap.mapId !== currentMapId)`
  // is fail-open (empty mapId) → TRUCK player snap re-applied on subsequent
  // warps → slot0 reset to TRUCK init coords = (2, 2) → player stuck.
  npc.mapId = gMapHeader?.id ?? '';
  npc.mapNum = 0;
  npc.mapGroup = 0;
  // Bit flags reset.
  npc.singleMovementActive = false;
  // 1:1 decomp `InitObjectEventStateFromTemplate` (event_object_movement.c:1300-1301) :
  // active = TRUE ; triggerGroundEffectsOnMove = TRUE. The player object event (slot 0)
  // goes through the SAME init at spawn in the decomp (SpawnSpecialObjectEvent → …). Without
  // this, the player does NOT reflect/rustle at spawn/warp/save-resume until they have
  // moved (= the reported bug "they only reflect once they have moved"). The 1st DoGroundEffects_
  // OnSpawn (TickObjectEventMovements) consumes this flag → immediate reflection.
  npc.triggerGroundEffectsOnMove = true;
  npc.triggerGroundEffectsOnStop = false;
  npc.disableCoveringGroundEffects = false;
  npc.landingJump = false;
  npc.heldMovementActive = false;
  npc.heldMovementFinished = false;
  npc.facingDirectionLocked = false;
  npc.disableAnim = false;
  npc.enableAnim = false;
  npc.inanimate = false;
  npc.offScreen = false;
  npc.trackedByCamera = false;  // 1:1 decomp : the player is NOT trackedByCamera
                                 // (= the camera FOLLOWS the player via _camPos =
                                 // gSaveBlock1Ptr.pos, not via an objectEvent flag).
  npc.hasReflection = false;
  npc.inShortGrass = false;
  npc.inShallowFlowingWater = false;
  npc.inSandPile = false;
  npc.inHotSprings = false;
  npc.hasShadow = false;
  npc.disableJumpLandingGroundEffect = false;
  npc.fixedPriority = false;
  npc.hideReflection = false;
  npc.frozen = false;
  npc.is32x32 = false;
  npc.is16x16 = false;
  npc.useSubsprites = false;
  // 1:1 decomp `GetAllGroundEffectFlags_OnSpawn` (event_object_movement.c:7389)
  // → ObjectEventUpdateMetatileBehaviors(objEvent) at spawn.
  ObjectEventUpdateMetatileBehaviors(npc);
}

/** Sync `gObjectEvents[PLAYER_OBJECT_EVENT_SLOT]` with `gPlayerAvatar`. To be
 *  called at every step boundary (= step end) + on facing change. Maintains
 *  the fields read by decomp helpers (= `currentCoords`, `facingDirection`,
 *  `movementDirection`, `currentMetatileBehavior`, etc.).
 *
 *  @param mapX        Logical X (= gPlayerAvatar.x).
 *  @param mapY        Logical Y.
 *  @param facing      gPlayerAvatar.facing.
 *  @param movementDir Direction of the current step (= optional, default = facing).
 *  @param shiftCoords TRUE = shift previous from current (= ShiftObjectEventCoords
 *                     style, 1:1 decomp at step start). FALSE = no shift (= keep
 *                     previous as-is).
 */
export function SyncPlayerObjectEvent(
  mapX: number, mapY: number, facing: number,
  movementDir?: number, shiftCoords: boolean = false,
): void {
  const npc = gObjectEvents[PLAYER_OBJECT_EVENT_SLOT];
  if (!npc.active || !npc.isPlayer) return;
  // R3 refactor : currentCoords stored as INTERNAL (= +MAP_OFFSET) 1:1 decomp.
  if (shiftCoords) {
    // 1:1 decomp event_object_movement.c:2117-2123 : ShiftObjectEventCoords
    // (previous = old current, current = new).
    ShiftObjectEventCoords(npc, mapX + MAP_OFFSET, mapY + MAP_OFFSET);
  } else {
    npc.currentCoordsX = mapX + MAP_OFFSET;
    npc.currentCoordsY = mapY + MAP_OFFSET;
  }
  npc.facingDirection = facing;
  if (movementDir !== undefined) {
    npc.movementDirection = movementDir;
  }
  // 1:1 decomp `ObjectEventUpdateMetatileBehaviors` at step end (=
  // GetAllGroundEffectFlags_OnFinishStep event_object_movement.c:7415).
  ObjectEventUpdateMetatileBehaviors(npc);
}

export function ObjectEventUpdateMetatileBehaviors(npc: ObjectEvent): void {
  // 1:1 decomp `MapGridGetMetatileBehaviorAt(objEvent->currentCoords.x, ...)` :
  // the decomp stores `currentCoords` as INTERNAL coords (= +MAP_OFFSET), and
  // `MapGridGet` receives the internal coords directly.
  //
  // Post R3 refactor : our `gObjectEvents` also stores INTERNAL → direct call
  // without conversion. Strict 1:1 path identical to the decomp.
  npc.previousMetatileBehavior = MapGridGetMetatileBehaviorAt(
    npc.previousCoordsX, npc.previousCoordsY);
  npc.currentMetatileBehavior = MapGridGetMetatileBehaviorAt(
    npc.currentCoordsX, npc.currentCoordsY);
}

/** 1:1 decomp `GetObjectEventIdByLocalIdAndMapInternal` (event_object_movement.c:1263).
 *  Looks up the active object event by (localId, mapNum, mapGroup). Returns
 *  OBJECT_EVENTS_COUNT if absent. */
function GetObjectEventIdByLocalIdAndMapInternal(localId: number, mapNum: number, mapGroup: number): number {
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    const o = gObjectEvents[i];
    if (o.active && o.localId === localId && o.mapNum === mapNum && o.mapGroup === mapGroup) return i;
  }
  return OBJECT_EVENTS_COUNT;
}

/** 1:1 decomp `static u8 GetObjectEventIdByLocalId(u8 localId)` (event_object_movement.c:1275)
 *  — lookup by localId alone (special ids ≥ LOCALID_PLAYER : player/camera). */
function GetObjectEventIdByLocalId(localId: number): number {
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    if (gObjectEvents[i].active && gObjectEvents[i].localId === localId) return i;
  }
  return OBJECT_EVENTS_COUNT;
}

/** 1:1 decomp `u8 GetObjectEventIdByLocalIdAndMap(u8, u8, u8)` (event_object_movement.c:1234).
 *  (Drift fix : the old version implemented Internal WITHOUT the dispatch of the
 *  special localIds — LOCALID_PLAYER=0xFF never resolved the player.) */
export function GetObjectEventIdByLocalIdAndMap(localId: number, mapNum: number, mapGroup: number): number {
  if (localId < 0xFF /* LOCALID_PLAYER */)
    return GetObjectEventIdByLocalIdAndMapInternal(localId, mapNum, mapGroup);
  return GetObjectEventIdByLocalId(localId);
}

/** 1:1 decomp `TryGetObjectEventIdByLocalIdAndMap` (event_object_movement.c:1242).
 *  The decomp returns bool8 (= TRUE if NOT FOUND) + writes *objectEventId. Our TS :
 *  returns `{ notFound, objectEventId }` (notFound ≡ the decomp TRUE). */
export function TryGetObjectEventIdByLocalIdAndMap(localId: number, mapNum: number, mapGroup: number): { notFound: boolean; objectEventId: number } {
  const objectEventId = GetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  return { notFound: objectEventId === OBJECT_EVENTS_COUNT, objectEventId };
}

// Phase 4.6 Opus audit §5 : register into field-globals (= type-safe lookup).
// gObjectEvents stays exposed on globalThis for back-compat with the
// generated decomp auto-callbacks (= they cast to `any`), but the internal
// call sites (player-avatar, warp-system) must use `getGObjectEvents`.
_registerGObjectEvents(gObjectEvents);
(globalThis as Record<string, unknown>).__gObjectEvents = gObjectEvents;

// ─── OBJ tile/palette allocation ────────────────────────────────────────────
// STRICT 1:1 decomp event_object_movement.c → src/sprite.c:CreateSpriteAt
// (sprite.c:540-589). NPCs have graphicsInfo->tileTag == TAG_NONE → "images"
// branch : `AllocSpriteTiles(images[0].size / TILE_SIZE_4BPP)` from the
// general bitmap `sSpriteTileAllocBitmap`, no separate pool. Freed via
// `DestroySprite` (sprite.c:622-628), which calls `FREE_SPRITE_TILE` for
// each tile in the range.
//
// Our implementation : we allocate TILES_PER_NPC consecutive tiles to
// preload several frames into VRAM (= avoid RequestSpriteFrameImageCopy
// on every frame change = acceptable web optimization, documented debt). The bitmap is
// the single source of truth.
//
// For the palette : 1:1 decomp LoadObjectEventPalette (event_object_movement.c
// :2014-2025) → LoadSpritePaletteIfTagExists (sprite.c:1610) → LoadSpritePalette
// (sprite.c:1589-1608). The tag system handles first-free + dedup automatically.

const TILES_PER_NPC = 72;

export function resetObjectEventAllocations(): void {
  for (let i = 0; i < gObjectEvents.length; i++) {
    const npc = gObjectEvents[i];
    // 1:1 decomp : do NOT reset the player ObjectEvent slot (= survives map
    // switches). The decomp uses `SpawnSpecialObjectEvent`, which allocates the slot
    // at boot + preserves it. A map switch resets the NPCs but not the player.
    if (i === PLAYER_OBJECT_EVENT_SLOT && npc.isPlayer) continue;
    npc.active = false;
    npc.spriteId = -1;
    // 1:1 decomp : reset visualOffsetX/Y (= sprite.x2/y2), otherwise the new
    // map's NPCs inherit the truck boxes' offsets (= session 123 bug :
    // Mom offset by 1 pixel on the grid because visualOffsetX inherited from Box1).
    npc.visualOffsetX = 0;
    npc.visualOffsetY = 0;
    // Reset other flags that can leak between maps.
    npc.invisible = false;
    npc.frozen = false;
    npc.useSubsprites = false;
    npc.is32x32 = false;
    npc.walkFramesLeft = 0;
    npc.movementStep = 0;
    npc.movementDelay = 0;
    // Session 126 audit : FULL reset of the identifying fields. Without this the
    // `active=false` slots keep their old graphicsId/coords/mapId →
    // 1) zombies in `__gObjectEvents` (= the Truck's MOVING_BOX visible
    //    after a Brendan/MaysHouse_1F warp),
    // 2) potential collision bug if a check walks the array without filtering
    //    on active (= rare but possible),
    // 3) hard live debugging (= confusion over the slot's identity).
    npc.graphicsId = '';
    npc.movementType = '';
    npc.localId = 0;
    npc.localIdRaw = '';
    npc.mapId = '';
    npc.scriptLabel = '';
    npc.currentCoordsX = 0;
    npc.currentCoordsY = 0;
    npc.previousCoordsX = 0;
    npc.previousCoordsY = 0;
    npc.initialCoordsX = 0;
    npc.initialCoordsY = 0;
    npc.facingDirection = DIR_SOUTH;
    npc.movementRangeX = 0;
    npc.movementRangeY = 0;
    npc.directionSeqIdx = 0;
    npc.objTileBase = 0;
    npc.objTileCount = 0;
    npc.paletteBank = 0;
    npc.worldX = 0;
    npc.worldY = 0;
    npc.walkDirection = DIR_NONE;
    npc.walkAnimAlt = 0;
  }
}

/** Phase 4.6 : frees the NPCs' OAM sprites before a warp / map switch.
 *  resetObjectEventAllocations alone resets the logical array but leaves the
 *  sprites in rt.gSprites and their tileBase/paletteBank occupied → leak +
 *  palette collision when re-spawning the next map. This function cleanly
 *  kills each sprite before the reset.
 *
 *  To be called BEFORE resetObjectEventAllocations + SpawnObjectEventsOnMap. */
export function destroyAllNpcSprites(rt: { gSprites: ({ oamIndex: number; inUse: boolean } | undefined)[]; gba: { oam: Array<{ visible: boolean }> } }): void {
  for (const npc of gObjectEvents) {
    // [M3] Do NOT destroy the player's sprite : their slot now OWNS it
    // (slot.spriteId = gPlayerAvatar.spriteId, unified), but the sprite is (re)created
    // by `InitPlayerAvatar` (which runs BEFORE this reset at map-load) and destroyed by
    // `DestroyPlayerAvatar`. Without this skip, this NPC reset would kill the freshly
    // created player sprite (= id freed → taken by the 1st NPC → collision). 1:1
    // decomp : ResetObjectEvents resets the NPCs, the player object event is handled separately.
    if (npc.isPlayer) continue;
    if (npc.active && npc.spriteId >= 0) {
      const sprite = rt.gSprites[npc.spriteId];
      if (sprite) {
        rt.gba.oam[sprite.oamIndex].visible = false;
        sprite.inUse = false;
      }
      // STRICT 1:1 decomp sprite.c:622-628 `DestroySprite` branch `if (!usingSheet)` :
      //   u16 tileEnd = (sprite->images->size / TILE_SIZE_4BPP) + sprite->oam.tileNum;
      //   for (i = sprite->oam.tileNum; i < tileEnd; i++) FREE_SPRITE_TILE(i);
      // Frees EXACTLY the number of allocated tiles (= npc.objTileCount, set at
      // spawn) so that AllocSpriteTiles can reuse them on the next spawn.
      // Fallback TILES_PER_NPC for NPCs spawned before the tracking (= 0).
      if (npc.objTileBase > 0) {
        MarkObjTilesFree(npc.objTileBase * 32, (npc.objTileCount > 0 ? npc.objTileCount : TILES_PER_NPC) * 32);
      }
      npc.spriteId = -1;
    }
  }
  // Phase 4.10 critical fix : cleanup of the child OAMs of subsprite-driven NPCs
  // (= 48×48 truck). Without this cleanup, the truck's 12 child OAMs persist
  // across the map switch → the truck shows in the top right on exit OR inside
  // the new map (= session 119 bug).
  // 1:1 decomp `RemoveAllObjectEventsOAM` + `FreeAllSpritePalettes` at map exit.
  clearAllSubspriteTables();
}

// ─── PNG → OBJ 1D layout helper ─────────────────────────────────────────────

function pngTo1dObjLayout(pngCharData: Uint8Array, numFrames: number, pngWidthTiles: number, framePxW: number, framePxH: number): Uint8Array {
  const TILE_BYTES = 32;
  const FRAME_W_TILES = framePxW / 8;
  const FRAME_H_TILES = framePxH / 8;
  const TILES_PER_FRAME = FRAME_W_TILES * FRAME_H_TILES;
  const out = new Uint8Array(numFrames * TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < numFrames; f++) {
    for (let row = 0; row < FRAME_H_TILES; row++) {
      for (let col = 0; col < FRAME_W_TILES; col++) {
        const pngTileIdx = row * pngWidthTiles + (f * FRAME_W_TILES) + col;
        const objTileIdx = f * TILES_PER_FRAME + row * FRAME_W_TILES + col;
        out.set(
          pngCharData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES),
          objTileIdx * TILE_BYTES,
        );
      }
    }
  }
  return out;
}

/**
 * Like `pngTo1dObjLayout` but only extracts a single frame (= avoid loading
 * unused frames into VRAM). Used for 32×32 NPCs where the PNG holds several
 * shared frames (= Vigoroth has 5 frames split between CarryingBox/FacingAway).
 *
 * Session 124 fix Bug 1.
 */
function pngTo1dObjLayoutSingleFrame(
  pngCharData: Uint8Array, frameIdx: number, pngWidthTiles: number,
  framePxW: number, framePxH: number,
): Uint8Array {
  const TILE_BYTES = 32;
  const FRAME_W_TILES = framePxW / 8;
  const FRAME_H_TILES = framePxH / 8;
  const TILES_PER_FRAME = FRAME_W_TILES * FRAME_H_TILES;
  const out = new Uint8Array(TILES_PER_FRAME * TILE_BYTES);
  for (let row = 0; row < FRAME_H_TILES; row++) {
    for (let col = 0; col < FRAME_W_TILES; col++) {
      const pngTileIdx = row * pngWidthTiles + (frameIdx * FRAME_W_TILES) + col;
      const objTileIdx = row * FRAME_W_TILES + col;
      out.set(
        pngCharData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES),
        objTileIdx * TILE_BYTES,
      );
    }
  }
  return out;
}

/**
 * Converts a whole PNG (row-major, horizontal multi-frames) → 1D OBJ format,
 * consecutive frames (= what `gObjectEventPic_*` is in the ROM decomp).
 *
 * For a 144x16 PNG = 18 tiles wide, 16x16 frames (= 2 tiles wide) :
 *   Input  (row-major)    : row 0 = [F0.TL, F0.TR, F1.TL, F1.TR, ...]
 *                            row 1 = [F0.BL, F0.BR, F1.BL, F1.BR, ...]
 *   Output (frames consec) : frame 0 = [F0.TL, F0.TR, F0.BL, F0.BR]
 *                            frame 1 = [F1.TL, F1.TR, F1.BL, F1.BR]
 *                            ...
 *
 * Used to pre-convert the PNG before calling `GetObjectEventGraphicsInfo`
 * (= the pic_table factories assume consecutive frames via `subarray(N*sz, (N+1)*sz)`).
 *
 * STRICT 1:1 : the consecutive-frames format is what the ROM decomp stores (= INCBIN
 * `gObjectEventPic_X` from the build pipeline). Our row-major PNG is an artefact
 * of our asset loader → reformat at load time to match the decomp.
 */
function pngTo1dObjLayoutAllFrames(
  pngCharData: Uint8Array, pngWidthTiles: number,
  framePxW: number, framePxH: number,
): Uint8Array {
  const TILE_BYTES = 32;
  const FRAME_W_TILES = framePxW / 8;
  const TILES_PER_FRAME = FRAME_W_TILES * (framePxH / 8);
  const numFrames = Math.floor(pngWidthTiles / FRAME_W_TILES);
  const out = new Uint8Array(numFrames * TILES_PER_FRAME * TILE_BYTES);
  for (let f = 0; f < numFrames; f++) {
    const frame = pngTo1dObjLayoutSingleFrame(pngCharData, f, pngWidthTiles, framePxW, framePxH);
    out.set(frame, f * TILES_PER_FRAME * TILE_BYTES);
  }
  return out;
}

// ─── Sprite frame layout 1:1 player-avatar.ts ───────────────────────────────

const NPC_SPRITE_FRAMES: Record<number, { face: number; walk1: number; walk2: number; hFlip: boolean }> = {
  [DIR_SOUTH]: { face: 0, walk1: 3, walk2: 4, hFlip: false },
  [DIR_NORTH]: { face: 1, walk1: 5, walk2: 6, hFlip: false },
  [DIR_WEST]:  { face: 2, walk1: 7, walk2: 8, hFlip: false },
  [DIR_EAST]:  { face: 2, walk1: 7, walk2: 8, hFlip: true },
};

const TILES_PER_FRAME_16x32 = 8;

// ─── Subsprite tables (= 1:1 decomp `src/data/object_events/object_event_subsprites.h`) ──
//
// For NPCs > 16×32 (= 48×48 truck, vigoroth carrying box, etc.), the decomp
// uses a subsprite system : a single logical sprite with N child OAMs
// positioned relative to the parent's center. Without this, we could not
// render 48×48 (= not a single hardware OAM size).
//
// `sOamTable_48x48` (object_event_subsprites.h:228) : 12 subsprites covering
// 6 rows × 8 px = 48 px height. Each row : 32×8 left (4 tiles) + 16×8 right
// (2 tiles) = 6 tiles per row × 6 rows = 36 tiles total. Used by truck.
//
// NamingSubsprite format (= compatible with SetSubspriteTables in decomp-globals) :
//   { x, y, shape, size, tileOffset, priority }
//   - shape : 0=square, 1=wide (w>h), 2=tall (h>w)
//   - size : 0..3 depending on dimensions (cf. oamShapeSizeFromWH)
//     32×8 → shape=1 (wide) size=1
//     16×8 → shape=1 (wide) size=0
import type { NamingSubsprite } from '../harness/runtime/decomp-globals';
import { SetSubspriteTables, syncSubspriteOam, clearAllSubspriteTables, getRuntime } from '../harness/runtime/decomp-globals';

/**
 * 1:1 decomp `sOamTable_16x16_2` (object_event_subsprites.h:38-58). Used for
 * NPCs/crates with an elevation such that `sElevationToSubspriteTableNum`
 * returns 2 (= elevation 4, 6, 8, 10, 12 → split subsprite layout).
 *
 * Horizontal split of the 16x16 sprite into 2 half-OAMs of 16x8 :
 *   - Top half (y=-8..0) : priority 2 (= rendered ABOVE bottom)
 *   - Bottom half (y=0..8) : priority 3 (= rendered BEHIND top + behind other
 *     priority 2 sprites)
 *
 * Use case : lets the BOTTOM half pass behind the player/other
 * priority 2 sprites → "the bottom of the crate is hidden by a
 * tile/sprite lower in the scene" effect.
 *
 * Session 124 fix Bug 3 (= 1-pixel artifact during the truck ride).
 */
export const sOamTable_16x16_2: ReadonlyArray<NamingSubsprite> = [
  { x: -8, y: -8, shape: 1, size: 0, tileOffset: 0, priority: 2 }, // top half 16x8
  { x: -8, y:  0, shape: 1, size: 0, tileOffset: 2, priority: 3 }, // bottom half 16x8
];

export const sOamTable_48x48: ReadonlyArray<NamingSubsprite> = [
  { x: -24, y: -24, shape: 1, size: 1, tileOffset:  0, priority: 2 }, // 32×8 row 0 left
  { x:   8, y: -24, shape: 1, size: 0, tileOffset:  4, priority: 2 }, // 16×8 row 0 right
  { x: -24, y: -16, shape: 1, size: 1, tileOffset:  6, priority: 2 }, // 32×8 row 1 left
  { x:   8, y: -16, shape: 1, size: 0, tileOffset: 10, priority: 2 }, // 16×8 row 1 right
  { x: -24, y:  -8, shape: 1, size: 1, tileOffset: 12, priority: 2 }, // 32×8 row 2 left
  { x:   8, y:  -8, shape: 1, size: 0, tileOffset: 16, priority: 2 }, // 16×8 row 2 right
  { x: -24, y:   0, shape: 1, size: 1, tileOffset: 18, priority: 2 }, // 32×8 row 3 left
  { x:   8, y:   0, shape: 1, size: 0, tileOffset: 22, priority: 2 }, // 16×8 row 3 right
  { x: -24, y:   8, shape: 1, size: 1, tileOffset: 24, priority: 2 }, // 32×8 row 4 left
  { x:   8, y:   8, shape: 1, size: 0, tileOffset: 28, priority: 2 }, // 16×8 row 4 right
  { x: -24, y:  16, shape: 1, size: 1, tileOffset: 30, priority: 2 }, // 32×8 row 5 left
  { x:   8, y:  16, shape: 1, size: 0, tileOffset: 34, priority: 2 }, // 16×8 row 5 right
];

// Re-export for other modules (e.g. OverworldScene, which calls syncSubspriteOam).
export { syncSubspriteOam };

// ─── Movement type → initial facing direction ──────────────────────────────

/** 1:1 decomp `gInitialMovementTypeFacingDirections[]`
 *  (event_object_movement.c:351-433). Read by `InitObjectEventStateFromTemplate`
 *  (line 1320) to init `previousMovementDirection` at spawn, and used by
 *  the `MovementType_*_Step0` (e.g. MovementType_WalkInPlace_Step0 line 4422)
 *  to set the sprite's initial facing before the first anim.
 *
 *  Old heuristic impl `includes('FACE_DOWN')` etc. : DIR_SOUTH fallback
 *  for patterns without 'FACE_*' → Vigoroth FACING_AWAY/CARRYING_BOX bug in
 *  MaysHouse_1F : mt=WALK_IN_PLACE_UP was mapped to DIR_SOUTH instead of
 *  DIR_NORTH → sprite stuck on the face-down frame (= does not exist in the
 *  VIGOROTH_FACING_AWAY assets) → the Vigoroth does not animate (user-flag : "One doesn't
 *  move, the other slides"). */
const _INITIAL_FACING_BY_MT: ReadonlyMap<string, number> = new Map([
  // FACE_* (= stays static in the facing direction)
  ['MOVEMENT_TYPE_FACE_DOWN', DIR_SOUTH],
  ['MOVEMENT_TYPE_FACE_UP', DIR_NORTH],
  ['MOVEMENT_TYPE_FACE_LEFT', DIR_WEST],
  ['MOVEMENT_TYPE_FACE_RIGHT', DIR_EAST],
  // FACE_*_AND_* (= main facing direction + range around)
  ['MOVEMENT_TYPE_FACE_DOWN_AND_UP', DIR_SOUTH],
  ['MOVEMENT_TYPE_FACE_LEFT_AND_RIGHT', DIR_WEST],
  ['MOVEMENT_TYPE_FACE_UP_AND_LEFT', DIR_NORTH],
  ['MOVEMENT_TYPE_FACE_UP_AND_RIGHT', DIR_NORTH],
  ['MOVEMENT_TYPE_FACE_DOWN_AND_LEFT', DIR_SOUTH],
  ['MOVEMENT_TYPE_FACE_DOWN_AND_RIGHT', DIR_SOUTH],
  ['MOVEMENT_TYPE_FACE_DOWN_UP_AND_LEFT', DIR_SOUTH],
  ['MOVEMENT_TYPE_FACE_DOWN_UP_AND_RIGHT', DIR_SOUTH],
  ['MOVEMENT_TYPE_FACE_UP_LEFT_AND_RIGHT', DIR_NORTH],
  ['MOVEMENT_TYPE_FACE_DOWN_LEFT_AND_RIGHT', DIR_SOUTH],
  // WANDER_*
  ['MOVEMENT_TYPE_WANDER_AROUND', DIR_SOUTH],
  ['MOVEMENT_TYPE_WANDER_UP_AND_DOWN', DIR_NORTH],
  ['MOVEMENT_TYPE_WANDER_DOWN_AND_UP', DIR_SOUTH],
  ['MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT', DIR_WEST],
  ['MOVEMENT_TYPE_WANDER_RIGHT_AND_LEFT', DIR_EAST],
  // WALK_*
  ['MOVEMENT_TYPE_WALK_UP_AND_DOWN', DIR_NORTH],
  ['MOVEMENT_TYPE_WALK_DOWN_AND_UP', DIR_SOUTH],
  ['MOVEMENT_TYPE_WALK_LEFT_AND_RIGHT', DIR_WEST],
  ['MOVEMENT_TYPE_WALK_RIGHT_AND_LEFT', DIR_EAST],
  // WALK_IN_PLACE_*
  ['MOVEMENT_TYPE_WALK_IN_PLACE_DOWN', DIR_SOUTH],
  ['MOVEMENT_TYPE_WALK_IN_PLACE_UP', DIR_NORTH],
  ['MOVEMENT_TYPE_WALK_IN_PLACE_LEFT', DIR_WEST],
  ['MOVEMENT_TYPE_WALK_IN_PLACE_RIGHT', DIR_EAST],
  // JOG_IN_PLACE_*
  ['MOVEMENT_TYPE_JOG_IN_PLACE_DOWN', DIR_SOUTH],
  ['MOVEMENT_TYPE_JOG_IN_PLACE_UP', DIR_NORTH],
  ['MOVEMENT_TYPE_JOG_IN_PLACE_LEFT', DIR_WEST],
  ['MOVEMENT_TYPE_JOG_IN_PLACE_RIGHT', DIR_EAST],
  // RUN_IN_PLACE_*
  ['MOVEMENT_TYPE_RUN_IN_PLACE_DOWN', DIR_SOUTH],
  ['MOVEMENT_TYPE_RUN_IN_PLACE_UP', DIR_NORTH],
  ['MOVEMENT_TYPE_RUN_IN_PLACE_LEFT', DIR_WEST],
  ['MOVEMENT_TYPE_RUN_IN_PLACE_RIGHT', DIR_EAST],
  // WALK_SLOWLY_IN_PLACE_*
  ['MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_DOWN', DIR_SOUTH],
  ['MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_UP', DIR_NORTH],
  ['MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_LEFT', DIR_WEST],
  ['MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_RIGHT', DIR_EAST],
  // COPY_PLAYER (= NPC copies the player's movement, initial facing derives from the first
  // movement of the chain).
  ['MOVEMENT_TYPE_COPY_PLAYER', DIR_NORTH],
  ['MOVEMENT_TYPE_COPY_PLAYER_OPPOSITE', DIR_SOUTH],
  ['MOVEMENT_TYPE_COPY_PLAYER_COUNTERCLOCKWISE', DIR_WEST],
  ['MOVEMENT_TYPE_COPY_PLAYER_CLOCKWISE', DIR_EAST],
  ['MOVEMENT_TYPE_COPY_PLAYER_IN_GRASS', DIR_NORTH],
  ['MOVEMENT_TYPE_COPY_PLAYER_OPPOSITE_IN_GRASS', DIR_SOUTH],
  ['MOVEMENT_TYPE_COPY_PLAYER_COUNTERCLOCKWISE_IN_GRASS', DIR_WEST],
  ['MOVEMENT_TYPE_COPY_PLAYER_CLOCKWISE_IN_GRASS', DIR_EAST],
  // Static misc
  ['MOVEMENT_TYPE_NONE', DIR_SOUTH],
  ['MOVEMENT_TYPE_LOOK_AROUND', DIR_SOUTH],
  ['MOVEMENT_TYPE_PLAYER', DIR_SOUTH],
  ['MOVEMENT_TYPE_BERRY_TREE_GROWTH', DIR_SOUTH],
  ['MOVEMENT_TYPE_ROTATE_COUNTERCLOCKWISE', DIR_SOUTH],
  ['MOVEMENT_TYPE_ROTATE_CLOCKWISE', DIR_SOUTH],
  ['MOVEMENT_TYPE_TREE_DISGUISE', DIR_SOUTH],
  ['MOVEMENT_TYPE_MOUNTAIN_DISGUISE', DIR_SOUTH],
  ['MOVEMENT_TYPE_BURIED', DIR_SOUTH],
  ['MOVEMENT_TYPE_INVISIBLE', DIR_SOUTH],
]);

function movementTypeToInitialFacing(movementType: string): number {
  const mapped = _INITIAL_FACING_BY_MT.get(movementType);
  if (mapped !== undefined) return mapped;
  // WALK_SEQUENCE_* (= 24 variants) : DIR = first letter of the sequence
  // (UP→DIR_NORTH, DOWN→DIR_SOUTH, LEFT→DIR_WEST, RIGHT→DIR_EAST). 1:1 decomp
  // event_object_movement.c:381-404.
  if (movementType.startsWith('MOVEMENT_TYPE_WALK_SEQUENCE_')) {
    const rest = movementType.slice('MOVEMENT_TYPE_WALK_SEQUENCE_'.length);
    if (rest.startsWith('UP_')) return DIR_NORTH;
    if (rest.startsWith('DOWN_')) return DIR_SOUTH;
    if (rest.startsWith('LEFT_')) return DIR_WEST;
    if (rest.startsWith('RIGHT_')) return DIR_EAST;
  }
  return DIR_SOUTH;
}

// ─── Direction helpers from direction-coords (= single shared source) ──────
// Before : local DIR_TO_DX/DY duplicated the 1:1 decomp `sDirectionToVectors` table.
// Migrate to direction-coords.ts for consistency with player-avatar +
// script-opcodes.

function pickRandomDirection(allowed: ReadonlyArray<number> = gStandardDirections): number {
  // 1:1 decomp `event_object_movement.c:GetRandomDirection`, which does
  // `Random() % count` on the sDirections table. Previously Math.random() = RNG
  // bug (= non-reproducible sequence, violates the seed=0 determinism).
  return allowed[Random() % allowed.length];
}

function pickRandomDelay(): number {
  // 1:1 decomp `event_object_movement.c:GetRandomMovementDelay`, which does
  // `sMovementDelaysMedium[Random() % ARRAY_COUNT(sMovementDelaysMedium)]`.
  return sMovementDelaysMedium[Random() % sMovementDelaysMedium.length];
}

/** Check whether the target tile (INTERNAL coords) is occupied by the player.
 *  1:1 decomp pattern : reads slot 0 (= unified player ObjectEvent post-refactor),
 *  which syncs currentCoords IMMEDIATELY at Step0. The TARGET cell of a MOVING
 *  walk is already in `slot0.currentCoords` (= post InitNpcForMovement),
 *  so no separate "player MOVING toward target" logic is needed. */
function isPlayerAt(x: number, y: number): boolean {
  const p = gObjectEvents[PLAYER_OBJECT_EVENT_SLOT];
  if (p && p.active && p.isPlayer) {
    if (p.currentCoordsX === x && p.currentCoordsY === y) return true;
    if (p.previousCoordsX === x && p.previousCoordsY === y) return true;
    return false;
  }
  // Fallback (= slot 0 not init, early boot) : compare with pa.x/y converted to INTERNAL.
  const paX = gSaveBlock1Ptr.pos.x + MAP_OFFSET;
  const paY = gSaveBlock1Ptr.pos.y + MAP_OFFSET;
  if (paX === x && paY === y) return true;
  if (gPlayerAvatar.runningState === 2 /* MOVING */ && gPlayerAvatar.stepFramesLeft > 0) {
    const sdx = DIR_TO_DX[gPlayerAvatar.stepDirection] ?? 0;
    const sdy = DIR_TO_DY[gPlayerAvatar.stepDirection] ?? 0;
    if (paX + sdx === x && paY + sdy === y) return true;
  }
  return false;
}

// ─── 1:1 decomp collision constants + helpers (global.fieldmap.h:309-319) ─

/** 1:1 decomp `enum Collision` (global.fieldmap.h:309-319). Do NOT modify
 *  the values : they match the decomp index used by external sites. */
export const COLLISION_NONE                = 0;
export const COLLISION_OUTSIDE_RANGE       = 1;
export const COLLISION_IMPASSABLE          = 2;
export const COLLISION_ELEVATION_MISMATCH  = 3;
export const COLLISION_OBJECT_EVENT        = 4;
export const COLLISION_STOP_SURFING        = 5;
export const COLLISION_LEDGE_JUMP          = 6;
export const COLLISION_PUSHED_BOULDER      = 7;
export const COLLISION_ROTATING_GATE       = 8;
export const COLLISION_WHEELIE_HOP             = 9;
export const COLLISION_ISOLATED_VERTICAL_RAIL  = 10;
export const COLLISION_ISOLATED_HORIZONTAL_RAIL = 11;
export const COLLISION_VERTICAL_RAIL           = 12;
export const COLLISION_HORIZONTAL_RAIL         = 13;

/** 1:1 decomp `enum Elevation` (global.fieldmap.h:14-20). */
export const ELEVATION_TRANSITION  = 0;
export const ELEVATION_DEFAULT     = 3;
export const ELEVATION_MULTI_LEVEL = 15;

/** 1:1 decomp `ObjectEventDoesElevationMatch(objectEvent, elevation)`
 *  (event_object_movement.c:2209-2215).
 *
 *  ```c
 *  if (objectEvent->currentElevation != ELEVATION_TRANSITION
 *      && elevation != ELEVATION_TRANSITION
 *      && objectEvent->currentElevation != elevation)
 *      return FALSE;
 *  return TRUE;
 *  ```
 *
 *  TRANSITION elevation (= 0) always matches. Else the same value is required. */
export function ObjectEventDoesElevationMatch(
  objectEvent: ObjectEvent, elevation: number,
): boolean {
  if (objectEvent.currentElevation !== ELEVATION_TRANSITION
      && elevation !== ELEVATION_TRANSITION
      && objectEvent.currentElevation !== elevation) return false;
  return true;
}

/** 1:1 decomp `GetObjectEventIdByXY(s16 x, s16 y)`
 *  (event_object_movement.c:1251-1261). Returns the index into gObjectEvents
 *  matching the position OR `OBJECT_EVENTS_COUNT` (= "not found" sentinel). */
export function GetObjectEventIdByXY(x: number, y: number): number {
  let i: number;
  for (i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    if (gObjectEvents[i].active
        && gObjectEvents[i].currentCoordsX === x
        && gObjectEvents[i].currentCoordsY === y) break;
  }
  return i;
}

/** STRICT 1:1 decomp `AllowObjectAtPosTriggerGroundEffects(s16 x, s16 y)` (event_object_movement.c:1954) :
 *  re-arms the ground effects (grass/reflection…) of the NPC/mon located at (x,y). Called by FldEff_CutGrass
 *  for each cut tile (an object standing on the cut grass must refresh its overlay). */
export function AllowObjectAtPosTriggerGroundEffects(x: number, y: number): void {
  const objectEventId = GetObjectEventIdByXY(x, y);
  if (objectEventId !== OBJECT_EVENTS_COUNT) {
    gObjectEvents[objectEventId].triggerGroundEffectsOnMove = true;
  }
}

/** 1:1 decomp `SetObjectEventDirection` (event_object_movement.c:2361-2371).
 *
 *  ```c
 *  void SetObjectEventDirection(struct ObjectEvent *objectEvent, u8 direction)
 *  {
 *      s8 d2;
 *      objectEvent->previousMovementDirection = objectEvent->facingDirection;
 *      if (!objectEvent->facingDirectionLocked)
 *      {
 *          d2 = direction;
 *          objectEvent->facingDirection = d2;
 *      }
 *      objectEvent->movementDirection = direction;
 *  }
 *  ```
 *
 *  Single source for rotating an ObjectEvent (NPC or player). NEVER write
 *  `obj.facingDirection = X` directly from outside — go through this helper
 *  to maintain the `previousMovementDirection` invariant + lock check. */
export function SetObjectEventDirection(obj: ObjectEvent, direction: number): void {
  obj.previousMovementDirection = obj.facingDirection;
  if (!obj.facingDirectionLocked) {
    obj.facingDirection = direction;
  }
  obj.movementDirection = direction;
}

/** 1:1 decomp `GetObjectEventBerryTreeId(u8 objectEventId)`
 *  (event_object_movement.c:2425-2428) :
 *      return gObjectEvents[objectEventId].trainerRange_berryTreeId;
 *  (the `trainerRange_berryTreeId` field is a C union : berryTreeId for a
 *  berry-tree object event). */
export function GetObjectEventBerryTreeId(objectEventId: number): number {
  return gObjectEvents[objectEventId].trainerRange_berryTreeId ?? 0;
}

/** 1:1 decomp `GetObjectEventIdByPosition(u16 x, u16 y, u8 elevation)`
 *  (event_object_movement.c:2192-2207). Same as GetObjectEventIdByXY but
 *  also filters on `ObjectEventDoesElevationMatch`. */
export function GetObjectEventIdByPosition(
  x: number, y: number, elevation: number,
): number {
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    if (gObjectEvents[i].active) {
      if (gObjectEvents[i].currentCoordsX === x
          && gObjectEvents[i].currentCoordsY === y
          && ObjectEventDoesElevationMatch(gObjectEvents[i], elevation)) {
        return i;
      }
    }
  }
  return OBJECT_EVENTS_COUNT;
}

/** 1:1 decomp `AreElevationsCompatible(u8 a, u8 b)`
 *  (event_object_movement.c:7791-7800).
 *
 *  ```c
 *  if (a == ELEVATION_TRANSITION || b == ELEVATION_TRANSITION) return TRUE;
 *  if (a != b) return FALSE;
 *  return TRUE;
 *  ```
 *
 *  ELEVATION_TRANSITION (= 0) means "tile passable whatever the caller's
 *  elevation" — used for stairs/bridges transitions. */
export function AreElevationsCompatible(a: number, b: number): boolean {
  if (a === ELEVATION_TRANSITION || b === ELEVATION_TRANSITION) return true;
  if (a !== b) return false;
  return true;
}

/** 1:1 decomp `IsElevationMismatchAt(u8 elevation, s16 x, s16 y)`
 *  (event_object_movement.c:7707-7723).
 *
 *  ```c
 *  if (elevation == ELEVATION_TRANSITION) return FALSE;
 *  mapElevation = MapGridGetElevationAt(x, y);
 *  if (mapElevation == ELEVATION_TRANSITION || mapElevation == ELEVATION_MULTI_LEVEL)
 *      return FALSE;
 *  if (mapElevation != elevation) return TRUE;
 *  return FALSE;
 *  ```
 *
 *  x, y = INTERNAL coords (= already +MAP_OFFSET). Session 129 user bug fixed :
 *  tile in front of the truck hides elev=15 (MULTI_LEVEL) → skip check = passable. */
export function IsElevationMismatchAt(elevation: number, x: number, y: number): boolean {
  if (elevation === ELEVATION_TRANSITION) return false;
  const mapElevation = MapGridGetElevationAt(x, y);
  if (mapElevation === ELEVATION_TRANSITION || mapElevation === ELEVATION_MULTI_LEVEL) return false;
  if (mapElevation !== elevation) return true;
  return false;
}

/** 1:1 decomp `DoesObjectCollideWithObjectAt(struct ObjectEvent *objectEvent, s16 x, s16 y)`
 *  (event_object_movement.c:4724-4742).
 *
 *  ```c
 *  for (i = 0; i < OBJECT_EVENTS_COUNT; i++) {
 *      curObject = &gObjectEvents[i];
 *      if (curObject->active && curObject != objectEvent) {
 *          if ((curObject->currentCoords.x == x && curObject->currentCoords.y == y)
 *              || (curObject->previousCoords.x == x && curObject->previousCoords.y == y)) {
 *              if (AreElevationsCompatible(objectEvent->currentElevation, curObject->currentElevation))
 *                  return TRUE;
 *          }
 *      }
 *  }
 *  ```
 *
 *  Skip self via reference compare. Check `currentCoords` AND `previousCoords`
 *  → covers TARGET + SOURCE during a walk (= step-on race fix). */
export function DoesObjectCollideWithObjectAt(
  objectEvent: ObjectEvent, x: number, y: number,
): boolean {
  // x, y arrive as INTERNAL coords (= +MAP_OFFSET, decomp convention).
  // Post R3 refactor : `currentCoords` stored as INTERNAL → direct comparison,
  // strict 1:1 path identical to decomp event_object_movement.c:4734.
  for (const curObject of gObjectEvents) {
    if (!curObject.active || curObject === objectEvent) continue;
    if ((curObject.currentCoordsX === x && curObject.currentCoordsY === y)
        || (curObject.previousCoordsX === x && curObject.previousCoordsY === y)) {
      if (AreElevationsCompatible(objectEvent.currentElevation, curObject.currentElevation)) {
        return true;
      }
    }
  }
  return false;
}

/** Back-compat wrapper : isOtherNpcAt → DoesObjectCollideWithObjectAt strict
 *  1:1 signature. Used by `canWalk` for NPC movement validation. */
function isOtherNpcAt(x: number, y: number, excluding: ObjectEvent): boolean {
  return DoesObjectCollideWithObjectAt(excluding, x, y);
}

/** 1:1 decomp `GetCollisionAtCoords(struct ObjectEvent *objectEvent, s16 x, s16 y, u32 dir)`
 *  (event_object_movement.c:4658-4672).
 *
 *  ```c
 *  if (IsCoordOutsideObjectEventMovementRange(objectEvent, x, y))
 *      return COLLISION_OUTSIDE_RANGE;
 *  else if (MapGridGetCollisionAt(x, y) || GetMapBorderIdAt(x, y) == CONNECTION_INVALID
 *           || IsMetatileDirectionallyImpassable(objectEvent, x, y, direction))
 *      return COLLISION_IMPASSABLE;
 *  else if (objectEvent->trackedByCamera && !CanCameraMoveInDirection(direction))
 *      return COLLISION_IMPASSABLE;
 *  else if (IsElevationMismatchAt(objectEvent->currentElevation, x, y))
 *      return COLLISION_ELEVATION_MISMATCH;
 *  else if (DoesObjectCollideWithObjectAt(objectEvent, x, y))
 *      return COLLISION_OBJECT_EVENT;
 *  return COLLISION_NONE;
 *  ```
 *
 *  CONNECTION_INVALID = -1 (= map border edge). x, y = INTERNAL coords
 *  (= already +MAP_OFFSET). Our LOGICAL convention for gObjectEvents → the caller
 *  must add MAP_OFFSET before the call (= matches the decomp call sites). */
export function GetCollisionAtCoords(
  objectEvent: ObjectEvent, x: number, y: number, dir: number,
): number {
  const direction = dir;
  if (IsCoordOutsideObjectEventMovementRange(objectEvent, x, y))
    return COLLISION_OUTSIDE_RANGE;
  const targetBehavior = MapGridGetMetatileBehaviorAt(x, y);
  if (MapGridGetCollisionAt(x, y) !== 0
      || GetMapBorderIdAt(x, y) === -1
      || IsMetatileDirectionallyImpassable(
           objectEvent.currentMetatileBehavior, targetBehavior, direction))
    return COLLISION_IMPASSABLE;
  if (objectEvent.trackedByCamera && !CanCameraMoveInDirection(direction))
    return COLLISION_IMPASSABLE;
  if (IsElevationMismatchAt(objectEvent.currentElevation, x, y))
    return COLLISION_ELEVATION_MISMATCH;
  if (DoesObjectCollideWithObjectAt(objectEvent, x, y))
    return COLLISION_OBJECT_EVENT;
  return COLLISION_NONE;
}

/** 1:1 decomp `GetCollisionFlagsAtCoords(struct ObjectEvent *objectEvent, s16 x, s16 y, u8 direction)`
 *  (event_object_movement.c:4674-4687). Bitfield variant : checks ALL conditions
 *  and sets 1 bit per collision type (= used by trainer_see + other callers that
 *  want to know ALL the collision reasons, not just the 1st).
 *
 *  Bit i = (1 << (COLLISION_X - 1)). */
export function GetCollisionFlagsAtCoords(
  objectEvent: ObjectEvent, x: number, y: number, direction: number,
): number {
  let flags = 0;
  if (IsCoordOutsideObjectEventMovementRange(objectEvent, x, y))
    flags |= 1 << (COLLISION_OUTSIDE_RANGE - 1);
  const targetBehavior = MapGridGetMetatileBehaviorAt(x, y);
  if (MapGridGetCollisionAt(x, y) !== 0
      || GetMapBorderIdAt(x, y) === -1
      || IsMetatileDirectionallyImpassable(
           objectEvent.currentMetatileBehavior, targetBehavior, direction)
      || (objectEvent.trackedByCamera && !CanCameraMoveInDirection(direction)))
    flags |= 1 << (COLLISION_IMPASSABLE - 1);
  if (IsElevationMismatchAt(objectEvent.currentElevation, x, y))
    flags |= 1 << (COLLISION_ELEVATION_MISMATCH - 1);
  if (DoesObjectCollideWithObjectAt(objectEvent, x, y))
    flags |= 1 << (COLLISION_OBJECT_EVENT - 1);
  return flags;
}

/** 1:1 decomp `GetCollisionInDirection(struct ObjectEvent *objectEvent, u8 direction)`
 *  (event_object_movement.c:4650-4656). Computes the (x, y) target from
 *  currentCoords + direction, then calls `GetCollisionAtCoords`. */
export function GetCollisionInDirection(
  objectEvent: ObjectEvent, direction: number,
): number {
  const dx = DIR_TO_DX[direction] ?? 0;
  const dy = DIR_TO_DY[direction] ?? 0;
  const x = objectEvent.currentCoordsX + dx;
  const y = objectEvent.currentCoordsY + dy;
  return GetCollisionAtCoords(objectEvent, x, y, direction);
}

/** STRICT 1:1 decomp `sMovementTypeHasRange[]` (event_object_movement.c:307-349).
 *  Returns TRUE if the movement type must have a non-zero range (= walking
 *  NPCs : WANDER_*, WALK_*, WALK_SEQUENCE_*, COPY_PLAYER_*).
 *  FACE/LOOK_AROUND/ROTATE/etc. → no range.
 *
 *  WANDER_AROUND is in WANDER_ via startsWith. The 8 COPY_PLAYER_* must
 *  be listed explicitly (= not covered by the other startsWith checks). */
function movementTypeHasRange(movementType: string): boolean {
  if (!movementType) return false;
  if (movementType.startsWith('MOVEMENT_TYPE_WANDER_')) return true;
  if (movementType.startsWith('MOVEMENT_TYPE_WALK_')) return true;
  if (movementType === 'MOVEMENT_TYPE_WANDER_AROUND') return true;
  // 1:1 decomp event_object_movement.c:341-348 : all 8 COPY_PLAYER_* TRUE.
  if (movementType.startsWith('MOVEMENT_TYPE_COPY_PLAYER')) return true;
  return false;
}

/** 1:1 decomp `IsCoordOutsideObjectEventMovementRange(objectEvent, x, y)`
 *  (event_object_movement.c:4689). Returns TRUE if the target (x, y) is outside
 *  the movement range rectangle defined by initialCoords ± rangeX/rangeY.
 *
 *  The decomp uses this check to confine WANDER_AROUND /
 *  WANDER_UP_AND_DOWN / WALK_X NPCs to an area around their spawn. Without this
 *  check, NPCs drift indefinitely (= Opus audit §3.1 shortfall).
 *
 *  range.rangeX/rangeY = 0 means "no range" (= free NPC). */
function IsCoordOutsideObjectEventMovementRange(
  npc: ObjectEvent, x: number, y: number,
): boolean {
  // x, y arrive as INTERNAL coords. Post R3 refactor : `initialCoords` also
  // INTERNAL → direct comparison, 1:1 decomp event_object_movement.c:4691-4711.
  if (npc.movementRangeX !== 0) {
    const left = npc.initialCoordsX - npc.movementRangeX;
    const right = npc.initialCoordsX + npc.movementRangeX;
    if (left > x || right < x) return true;
  }
  if (npc.movementRangeY !== 0) {
    const top = npc.initialCoordsY - npc.movementRangeY;
    const bottom = npc.initialCoordsY + npc.movementRangeY;
    if (top > y || bottom < y) return true;
  }
  return false;
}

/** Check whether the NPC can walk in `direction` from its current position.
 *  STRICT 1:1 decomp : delegates to `GetCollisionInDirection` (=
 *  event_object_movement.c:4650-4656), which covers map collision +
 *  border + IsMetatileDirectionallyImpassable (ledges/walls) + camera
 *  tracking + elevation + DoesObjectCollideWithObjectAt (= player +
 *  other NPCs, currentCoords AND previousCoords for the step-on race). */
function canWalk(npc: ObjectEvent, direction: number): boolean {
  return GetCollisionInDirection(npc, direction) === COLLISION_NONE;
}

/** STRICT 1:1 decomp `FreezeObjectEvent(struct ObjectEvent *objectEvent)`
 *  (event_object_movement.c:8142-8156) :
 *    if (objectEvent->heldMovementActive || objectEvent->frozen) return TRUE;
 *    objectEvent->frozen = TRUE;
 *    objectEvent->spriteAnimPausedBackup = gSprites[id].animPaused;
 *    objectEvent->spriteAffineAnimPausedBackup = gSprites[id].affineAnimPaused;
 *    gSprites[id].animPaused = TRUE;
 *    gSprites[id].affineAnimPaused = TRUE;
 *    return FALSE;
 *
 *  Without this the sprite anim keeps cycling despite frozen → the NPC "walks
 *  forever" visually even in lockall. */
export function FreezeObjectEvent(npc: ObjectEvent): boolean {
  if (npc.heldMovementActive || npc.frozen) return true;
  npc.frozen = true;
  const rt = getRuntime();
  if (rt && npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      npc.spriteAnimPausedBackup = sprite.animPaused;
      npc.spriteAffineAnimPausedBackup = sprite.affineAnimPaused;
      sprite.animPaused = true;
      sprite.affineAnimPaused = true;
    }
  }
  return false;
}

/** STRICT 1:1 decomp `UnfreezeObjectEvent(struct ObjectEvent *objectEvent)`
 *  (event_object_movement.c:8175-8183) :
 *    if (objectEvent->active && objectEvent->frozen) {
 *        objectEvent->frozen = 0;
 *        gSprites[id].animPaused = objectEvent->spriteAnimPausedBackup;
 *        gSprites[id].affineAnimPaused = objectEvent->spriteAffineAnimPausedBackup;
 *    } */
export function UnfreezeObjectEvent(npc: ObjectEvent): void {
  if (!npc.active || !npc.frozen) return;
  npc.frozen = false;
  const rt = getRuntime();
  if (rt && npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.animPaused = npc.spriteAnimPausedBackup;
      sprite.affineAnimPaused = npc.spriteAffineAnimPausedBackup;
    }
  }
}

/** STRICT 1:1 decomp `UnfreezeObjectEvents` (event_object_movement.c:8185-8191) :
 *    for (i = 0; i < OBJECT_EVENTS_COUNT; i++)
 *        if (gObjectEvents[i].active)
 *            UnfreezeObjectEvent(&gObjectEvents[i]);
 */
export function UnfreezeObjectEvents(): void {
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    const npc = gObjectEvents[i];
    if (npc.active) UnfreezeObjectEvent(npc);
  }
}
/** Back-compat alias (= old non-decomp name). */
export const UnfreezeAllNpcs = UnfreezeObjectEvents;

/** STRICT 1:1 decomp event_object_movement.c:8159-8164 FreezeObjectEvents :
 *    for (i = 0; i < OBJECT_EVENTS_COUNT; i++)
 *        if (gObjectEvents[i].active && i != gPlayerAvatar.objectEventId)
 *            FreezeObjectEvent(&gObjectEvents[i]);
 *
 *  Sets frozen=true + pauses the sprite anim (= strict 1:1). Skips the player. */
export function FreezeObjectEvents(): void {
  const playerSlot = gPlayerAvatar.objectEventId;
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    const npc = gObjectEvents[i];
    if (npc.active && i !== playerSlot) {
      FreezeObjectEvent(npc);
    }
  }
}

/** STRICT 1:1 decomp event_object_movement.c:8167-8173 FreezeObjectEventsExceptOne :
 *    for (i = 0; i < OBJECT_EVENTS_COUNT; i++)
 *        if (i != objectEventId && gObjectEvents[i].active && i != gPlayerAvatar.objectEventId)
 *            FreezeObjectEvent(&gObjectEvents[i]);
 *
 *  Freezes everything EXCEPT the `objectEventId` slot (selected) and the player. */
export function FreezeObjectEventsExceptOne(objectEventId: number): void {
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    const npc = gObjectEvents[i];
    if (i !== objectEventId && npc.active && i !== gPlayerAvatar.objectEventId) {
      FreezeObjectEvent(npc);
    }
  }
}

/** 1:1 decomp `FreezeObjectEventsExceptTwo(objectEventId1, objectEventId2)`
 *  (event_object_movement.c:8175). Used by event_object_lock.c
 *  Task_FreezeObjectAndPlayer to freeze everything EXCEPT the approached trainer +
 *  the player (double battle : the 2 trainers stay free). */
export function FreezeObjectEventsExceptTwo(objectEventId1: number, objectEventId2: number): void {
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    if (i !== objectEventId1 && i !== objectEventId2
        && gObjectEvents[i].active && i !== gPlayerAvatar.objectEventId) {
      FreezeObjectEvent(gObjectEvents[i]);
    }
  }
}
// Phase 4.6 Opus audit §5 : back-compat globalThis + register field-globals.
(globalThis as Record<string, unknown>).__UnfreezeAllNpcs = UnfreezeAllNpcs;

// ─── Sprite frame update ────────────────────────────────────────────────────

/** Update the OAM sprite frame according to the NPC state (face vs walk anim).
 *  Exposed via globalThis __updateNpcSpriteFrame for interact (= player-avatar
 *  calls this after interact to force face-toward-player to be visible immediately). */
function updateNpcSpriteFrame(rt: DecompRuntime, npc: ObjectEvent): void {
  if (npc.spriteId < 0) return;
  // 32×32 NPCs (= Vigoroth movers) : 16 tiles per frame, 3 frames
  // consecutive in VRAM (face=base, walk1=base+16, walk2=base+32). No
  // direction switching (= the Vigoroth_CarryingBox sprite always shows
  // face down ; Vigoroth_FacingAway always face up). Approx 1:1 decomp
  // sAnim_Go* : walkFramesLeft >= 8 → walk1/walk2 (per walkAnimAlt) ; else face.
  if (npc.is32x32) {
    const sprite32 = rt.gSprites[npc.spriteId];
    if (!sprite32) return;
    const oam32 = rt.gba.oam[sprite32.oamIndex];
    let frame32 = 0;
    if (npc.walkFramesLeft > 0 && npc.walkFramesLeft >= 8) {
      frame32 = npc.walkAnimAlt === 0 ? 1 : 2;  // walk1 / walk2
    }
    oam32.tileId = npc.objTileBase + frame32 * 16;  // 16 tiles per 32x32 frame
    // hFlip per facingDirection. 1:1 decomp sAnim_GoEast reuses the frames
    // of sAnim_GoWest with .hFlip = TRUE (object_event_anims.h:229-236). For
    // Vigoroth_CarryingBox mt=WALK_LEFT_AND_RIGHT, facingDirection alternates
    // DIR_WEST/DIR_EAST → hFlip OFF/ON. Without this, the sprite stays facing WEST even
    // when walkDirection=EAST → user-flag "only looks to the left".
    const flip = npc.facingDirection === DIR_EAST;
    sprite32.hFlip = flip;
    oam32.flipH = flip;
    return;
  }
  // [M3-NPC M1] All non-32×32 NPCs : the OAM frame is rendered 100 % by the
  // decomp path. `sprite.anims` is ALWAYS wired (245/245 graphicsInfo have an
  // anim table — verified deterministically + 0 legacy hits over 57 NPCs/5 towns) → it is
  // AnimateSprite that drives `oam.tileNum` via the AnimCmds (1:1 decomp). The
  // MovementActions manage animNum/animCmdIndex (step start → SetStepAnimHandle
  // Alternation : GO_X + alternates cmdIdx 1↔2/3↔0, animPaused=FALSE ; step end →
  // animPaused=TRUE ; face_X → StartSpriteAnim(FACE_X)) ; wiring in
  // movement-system.ts (_tickWalk frame 0/end, _setFacing) + here (tickWanderAround/
  // tickLookAround). useSubsprites (truck) → rendered by syncSubspriteOam elsewhere.
  //
  // The legacy MANUAL rendering (NPC_SPRITE_FRAMES → oam.tileId recomputed every
  // frame) was DEAD code (`sprite.anims` never falsy in practice) and caused
  // the "levitating" pre-G6 bug (cmdIdx reset → no walk1↔walk2 alternation) → removed.
  // NPC_SPRITE_FRAMES + TILES_PER_FRAME_16x32 are still used for the starting
  // frame (= face) at CreateSprite. [M2/M3 : Vigoroth 32×32 + truck subsprites.]
}

(globalThis as Record<string, unknown>).__updateNpcSpriteFrame = (rt: DecompRuntime, npc: ObjectEvent) => updateNpcSpriteFrame(rt, npc);

// Phase 4.6 Opus audit §5 : register field-globals with type-safe helpers.
// Lets the internal call sites (player-avatar, scripts) look up the
// helpers without an `any` cast via globalThis.
_registerNpcHelpers(
  (rt, npc) => updateNpcSpriteFrame(rt as DecompRuntime, npc as ObjectEvent),
  UnfreezeAllNpcs,
);

// ─── G6 — STRICT 1:1 anim helpers for MovementType callbacks ────────────────
//
// Decomp source : event_object_movement.c + sprite.c
//   SetStepAnimHandleAlternation (4582-4598) : alternates animCmdIndex 1↔2 / 3↔0
//     per `sStepAnimTables[Standard].animPos = {1, 3, 0, 2}`. Gives the cycle
//     walk1↔neutral↔walk2↔neutral over 2 consecutive steps.
//   InitNpcForMovement (5081-5099) : sprite->animPaused = FALSE at step start.
//   UpdateMovementNormal (5116-5126) : sprite->animPaused = TRUE at step end.
//   FaceDirection (5048) : StartSpriteAnim(GetFaceDirectionAnimNum).

function _npcSetStepAnim(rt: DecompRuntime, npc: ObjectEvent, animNum: number): void {
  if (npc.spriteId < 0) return;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite || !sprite.anims) return;
  if (npc.inanimate) return;
  sprite.animNum = animNum;
  // 1:1 SetStepAnimHandleAlternation animPos = {1, 3, 0, 2}.
  if (sprite.animCmdIndex === 1) sprite.animCmdIndex = 2;
  else if (sprite.animCmdIndex === 3) sprite.animCmdIndex = 0;
  // SeekSpriteAnim : back up 1, ContinueAnim advances + applies the frame.
  SeekSpriteAnim(rt, sprite as never, sprite.animCmdIndex);
}

/** 1:1 decomp `SetStepAnimHandleAlternation(obj, sprite, animNum)` + `animPaused=FALSE`.
 *  animNum is explicit (= the anim of the desired SPEED : normal/fast/faster), not
 *  forced to the normal anim. Shared base for `_npcStartWalkAnim` (walk) and
 *  `_InitMoveInPlace` (walk-in-place fast/faster). */
function _npcStartStepAnimWithNum(rt: DecompRuntime, npc: ObjectEvent, animNum: number): void {
  if (npc.spriteId < 0) return;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite || !sprite.anims) return;
  if (npc.inanimate) return;
  sprite.animPaused = false;
  _npcSetStepAnim(rt, npc, animNum);
}

function _npcStartWalkAnim(rt: DecompRuntime, npc: ObjectEvent, dir: number): void {
  _npcStartStepAnimWithNum(rt, npc, GetMoveDirectionAnimNum(dir));
}

function _npcEndWalkAnim(rt: DecompRuntime, npc: ObjectEvent): void {
  if (npc.spriteId < 0) return;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite || !sprite.anims) return;
  // STRICT 1:1 decomp `UpdateMovementNormal` (event_object_movement.c:5116) end of step :
  //   sprite->animPaused = TRUE;  ← ONLY, does NOT touch animNum/animCmdIndex.
  // The walk anim [walk_a, face, walk_b, face] (GO anims) naturally ends on a FACE
  // cmd (odd index, one step = 16 frames = 2 cmds of 8) and `animCmdIndex` is PRESERVED → the
  // NEXT step (_npcSetStepAnim) reads this cmdIndex and alternates to walk_b → BOTH walk
  // frames play. The return to FACE at REST comes (1:1) from PlayerNotOnBikeNotMoving→
  // PlayerFaceDirection (player) / from the MovementType (NPC), NOT from a reset here (the old "H4.1"
  // reset to walk_a → walk_b never played = up/down walk regression, removed).
  sprite.animPaused = true;
}

function _npcSetFaceAnim(rt: DecompRuntime, npc: ObjectEvent): void {
  if (npc.spriteId < 0) return;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite || !sprite.anims) return;
  if (npc.inanimate) return;
  StartSpriteAnim(sprite as never, GetFaceDirectionAnimNum(npc.facingDirection));
}

// Exposed for movement-system.ts (= avoid an ESM cycle by going through globalThis).
(globalThis as Record<string, unknown>).__npcStartWalkAnim = _npcStartWalkAnim;
(globalThis as Record<string, unknown>).__npcEndWalkAnim = _npcEndWalkAnim;
(globalThis as Record<string, unknown>).__npcSetFaceAnim = _npcSetFaceAnim;

// ─── Movement state machines 1:1 decomp ─────────────────────────────────────

/** 1:1 decomp `MovementType_LookAround_Step*`. */
function tickLookAround(rt: DecompRuntime, npc: ObjectEvent, allowedDirections: ReadonlyArray<number>): void {
  switch (npc.movementStep) {
    case 0:
    case 1:
      // 1:1 decomp : step 0 → step 1 instantly, then pickRandomDelay + step 3.
      npc.movementDelay = pickRandomDelay();
      npc.movementStep = 3;
      break;
    case 3:
      if (npc.movementDelay > 0) {
        npc.movementDelay--;
      } else {
        npc.movementStep = 4;
      }
      break;
    case 4:
      npc.facingDirection = pickRandomDirection(allowedDirections);
      npc.movementStep = 1;
      // G6 — STRICT 1:1 FaceDirection (event_object_movement.c:5048) :
      // StartSpriteAnim(sprite, GetFaceDirectionAnimNum(direction)) to sync
      // animNum = FACE_X after a facing change.
      _npcSetFaceAnim(rt, npc);
      break;
  }
}

/** 1:1 decomp `MovementType_WanderAround_Step*`. */
function tickWanderAround(rt: DecompRuntime, npc: ObjectEvent, allowedDirections: ReadonlyArray<number>): void {
  switch (npc.movementStep) {
    case 0:
    case 1:
      // 1:1 decomp `MovementType_WanderAround_Step1` (event_object_movement.c:2573) :
      //   ObjectEventSetSingleMovement(GetFaceDirectionMovementAction(facingDirection))
      //   → MovementAction_FaceX_Step0 → FaceDirection (5048) :
      //     StartSpriteAnim(sprite, GetFaceDirectionAnimNum(direction))
      // G7+ fix : without this, the NPC stays with animNum=GO_X frozen on the
      // last walking frame (= user bug "NPC freezes on a walk frame").
      _npcSetFaceAnim(rt, npc);
      // 1:1 decomp : step 0 → step 1 instantly, then pickRandomDelay + step 3.
      npc.movementDelay = pickRandomDelay();
      npc.movementStep = 3;
      break;
    case 3:
      if (npc.movementDelay > 0) {
        npc.movementDelay--;
      } else {
        npc.movementStep = 4;
      }
      break;
    case 4: {
      const dir = pickRandomDirection(allowedDirections);
      npc.facingDirection = dir;
      if (!canWalk(npc, dir)) {
        npc.movementStep = 1;
      } else {
        // 1:1 decomp `InitNpcForMovement` (event_object_movement.c:5081) :
        // shift coords at the START of the walk → previous = source, current = target.
        const dx = DIR_TO_DX[dir] ?? 0;
        const dy = DIR_TO_DY[dir] ?? 0;
        ShiftObjectEventCoords(npc, npc.currentCoordsX + dx, npc.currentCoordsY + dy);
        npc.walkDirection = dir;
        npc.walkFramesLeft = 16;
        npc.movementStep = 6;
        // 1:1 decomp `InitNpcForMovement` (event_object_movement.c:5097) : the step sets
        // triggerGroundEffectsOnMove=TRUE → DoGroundEffects_OnBeginStep fires at step
        // start (= step-grass/reflections/etc.). Without this, a WANDER NPC NEVER
        // triggered a ground effect while walking (the inline state machine skips the flag
        // that the held-movement InitNpcForMovement path sets) → grass missing as soon as it
        // moves (user-reported).
        npc.triggerGroundEffectsOnMove = true;
        // G6 — STRICT 1:1 InitMovementNormal (event_object_movement.c:5101-5108) :
        // sprite->animPaused = FALSE + SetStepAnimHandleAlternation(GO_X) at
        // step start. Otherwise the NPC stays on the FACE_X anim → "slides" (= TWIN bug).
        _npcStartWalkAnim(rt, npc, dir);
      }
      break;
    }
    case 6: {
      // worldX/Y visual tick during the walk.
      const speedX = DIR_TO_DX[npc.walkDirection] ?? 0;
      const speedY = DIR_TO_DY[npc.walkDirection] ?? 0;
      npc.worldX += speedX;
      npc.worldY += speedY;
      npc.walkFramesLeft--;
      if (npc.walkFramesLeft === 0) {
        // 1:1 decomp `ShiftStillObjectEventCoords` (event_object_movement.c:5120) :
        // previous = current → NPC stable, no more collision on the SOURCE cell.
        ShiftStillObjectEventCoords(npc);
        npc.walkDirection = DIR_NONE;
        npc.walkAnimAlt = (npc.walkAnimAlt ^ 1) as 0 | 1;
        npc.movementStep = 1;
        // 1:1 decomp `UpdateMovementNormal` step end (event_object_movement.c:5120) :
        // triggerGroundEffectsOnStop=TRUE → DoGroundEffects_OnFinishStep fires at step
        // end (ripple/jump-landing/etc.).
        npc.triggerGroundEffectsOnStop = true;
        // G6 — STRICT 1:1 UpdateMovementNormal step end : animPaused = TRUE.
        _npcEndWalkAnim(rt, npc);
      }
      break;
    }
  }
  void rt;
}

/** 1:1 decomp `gClockwiseDirections` : DIR_SOUTH → WEST → NORTH → EAST → SOUTH...
 *  Indexed by current direction. Used by RotateClockwise. */
const NEXT_DIR_CW: Record<number, number> = {
  [DIR_SOUTH]: DIR_WEST,
  [DIR_WEST]: DIR_NORTH,
  [DIR_NORTH]: DIR_EAST,
  [DIR_EAST]: DIR_SOUTH,
};
const NEXT_DIR_CCW: Record<number, number> = {
  [DIR_SOUTH]: DIR_EAST,
  [DIR_EAST]: DIR_NORTH,
  [DIR_NORTH]: DIR_WEST,
  [DIR_WEST]: DIR_SOUTH,
};

// OPPOSITE_DIR migrated to direction-coords.ts (= single shared source).

/** 1:1 decomp `MovementType_RotateClockwise_Step*` (3726-3762) /
 *  `MovementType_RotateCounterclockwise_*` (similar).
 *  4 states : init, face dir, wait 48 frames, rotate to next. */
function tickRotate(rt: DecompRuntime, npc: ObjectEvent, clockwise: boolean): void {
  switch (npc.movementStep) {
    case 0:
    case 1:
      // 1:1 decomp : step 0 → step 1 instantly, then SetMovementDelay 48 + step 2.
      npc.movementDelay = 48;  // 1:1 decomp SetMovementDelay(sprite, 48)
      npc.movementStep = 2;
      break;
    case 2:
      // Wait delay.
      if (npc.movementDelay > 0) {
        npc.movementDelay--;
      } else {
        npc.movementStep = 3;
      }
      break;
    case 3: {
      // Rotate to next direction (clockwise or counterclockwise).
      const table = clockwise ? NEXT_DIR_CW : NEXT_DIR_CCW;
      npc.facingDirection = table[npc.facingDirection] ?? DIR_SOUTH;
      npc.movementStep = 1;
      // 1:1 decomp `MovementType_RotateCounterclockwise_Step3/Clockwise_Step3`
      // (event_object_movement.c) calls ObjectEventSetSingleMovement with
      // GetFaceDirectionMovementAction(newDir) → FaceDirection (5048) →
      // StartSpriteAnim(FACE_X).
      _npcSetFaceAnim(rt, npc);
      break;
    }
  }
}

/** 1:1 decomp `MovementType_WalkBackAndForth_Step*` (event_object_movement.c
 *  3766-3822). The NPC walks in `primaryDir` until it reaches the limit of
 *  `movementRange*` (= rangeX/rangeY), then turns around and comes back to
 *  `initialCoords`, repeat.
 *
 *  `directionSequenceIndex` (= `seq`) flags the current way :
 *    seq=0 → going outbound (primaryDir)
 *    seq=1 → returning to initial (OPPOSITE(primaryDir))
 *
 *  seq is only INCREMENTED on a `COLLISION_OUTSIDE_RANGE` in
 *  Step2 (= the NPC has reached the edge of the range). Step3 does NOT touch seq.
 *
 *  2026-05-21 session bug fixed : seq was incremented in Step3 as soon as the NPC
 *  moved 1 tile away from initialCoords → ping-pong 1 step E / 1 step W instead
 *  of range steps E / range steps W (= user-flag, the Vigoroth mover). */
function tickWalkBackAndForth(rt: DecompRuntime, npc: ObjectEvent, primaryDir: number): void {
  // 1:1 decomp : step 0 → step 1 → step 2 fall-through inline. We merge by
  // calling the step 1 logic (= set dir+facing) before case 2 when entering
  // from step <=1, then fall into the case 2 logic.
  if (npc.movementStep <= 1) {
    const dir = npc.directionSeqIdx === 0 ? primaryDir : (OPPOSITE_DIR[primaryDir] ?? primaryDir);
    npc.facingDirection = dir;
    npc.movementStep = 2;
    // 1:1 decomp `MovementType_WalkBackAndForth_Step1` (event_object_movement.c
    // :3766) calls FaceDirection (5048) → StartSpriteAnim(FACE_X). Without this,
    // the NPC freezes on a GO_X frame between 2 back-and-forth walks.
    _npcSetFaceAnim(rt, npc);
  }
  switch (npc.movementStep) {
    case 2: {
      // 1:1 decomp Step2 (3785-3811) :
      // 1. If seq && currentCoords == initialCoords → reset seq=0 + reverse
      //    movementDirection (= just got back to init, leaving outbound again).
      if (npc.directionSeqIdx !== 0
          && npc.currentCoordsX === npc.initialCoordsX
          && npc.currentCoordsY === npc.initialCoordsY) {
        npc.directionSeqIdx = 0;
        npc.facingDirection = OPPOSITE_DIR[npc.facingDirection] ?? npc.facingDirection;
      }
      // 2. Compute target cell + check COLLISION_OUTSIDE_RANGE first.
      //    If beyond range → seq++ + reverse dir + recompute target in the
      //    new direction (= 1:1 decomp calls GetCollisionInDirection again
      //    with the reversed dir in the SAME frame).
      let dir = npc.facingDirection;
      let dx = DIR_TO_DX[dir] ?? 0;
      let dy = DIR_TO_DY[dir] ?? 0;
      let tx = npc.currentCoordsX + dx;
      let ty = npc.currentCoordsY + dy;
      if (IsCoordOutsideObjectEventMovementRange(npc, tx, ty)) {
        npc.directionSeqIdx++;
        dir = OPPOSITE_DIR[dir] ?? dir;
        npc.facingDirection = dir;
        dx = DIR_TO_DX[dir] ?? 0;
        dy = DIR_TO_DY[dir] ?? 0;
        tx = npc.currentCoordsX + dx;
        ty = npc.currentCoordsY + dy;
      }
      // 3. If the chosen dir can walk (= wall/NPC/player check) → walk normal.
      //    Else (= wall or NPC) → walk-in-place via retry next tick (1:1 decomp
      //    movementActionId = GetWalkInPlaceNormalMovementAction).
      if (canWalk(npc, dir)) {
        // 1:1 decomp `InitNpcForMovement` : shift current/previous at the start.
        ShiftObjectEventCoords(npc, tx, ty);
        npc.walkDirection = dir;
        npc.walkFramesLeft = 16;
        npc.movementStep = 3;
        // 1:1 decomp `InitMovementNormal` : animPaused=FALSE + SetStepAnimHandleAlt.
        _npcStartWalkAnim(rt, npc, dir);
      } else {
        // Wall/NPC collision : no progress this frame, retry next.
        // Do NOT touch seq (1:1 decomp Step2 keeps the same direction when
        // the collision is not OUTSIDE_RANGE — the wall stays there).
        npc.movementStep = 1;
      }
      break;
    }
    case 3: {
      // Tick walk frames (= worldX/Y visual). 1:1 decomp Step3 does not touch
      // directionSequenceIndex (= the outbound→return transition is handled in
      // Step2 via COLLISION_OUTSIDE_RANGE).
      const speedX = DIR_TO_DX[npc.walkDirection] ?? 0;
      const speedY = DIR_TO_DY[npc.walkDirection] ?? 0;
      npc.worldX += speedX;
      npc.worldY += speedY;
      npc.walkFramesLeft--;
      if (npc.walkFramesLeft === 0) {
        // 1:1 decomp `ShiftStillObjectEventCoords` : previous = current.
        ShiftStillObjectEventCoords(npc);
        npc.walkDirection = DIR_NONE;
        npc.walkAnimAlt = (npc.walkAnimAlt ^ 1) as 0 | 1;
        npc.movementStep = 1;
        // 1:1 decomp `UpdateMovementNormal` step end : animPaused=TRUE.
        _npcEndWalkAnim(rt, npc);
      }
      break;
    }
  }
}

// ─── G12 — WALK_SEQUENCE STRICT 1:1 (24 patterns) ────────────────────────────
// Source : event_object_movement.c:3824-4020 + movement_type_func_tables.h:200-326
//
// 24 variants : the NPC walks a pattern of 4 fixed directions in a loop
// (= e.g. UP_RIGHT_LEFT_DOWN cycles DIR_NORTH → DIR_EAST → DIR_WEST → DIR_SOUTH).
// Decomp MovementType_WalkSequence_Step0/1/2 + MoveNextDirectionInSequence.

// 1:1 decomp `MovementType_WalkSequence*_Step1` mid-cycle guards
// (event_object_movement.c:3871-4155). Each WALK_SEQUENCE variant has a
// specific guard :
//   if (seqIdx == checkIdx && initialCoords.<axis> == currentCoords.<axis>)
//       seqIdx = targetIdx;
// Forces the jump to the next stage when the NPC has returned to its initial
// position on the specific axis. Used for patrol patterns
// where the NPC must pivot at certain positions.
type WalkSequenceGuard = { checkIdx: number; axis: 'x' | 'y'; targetIdx: number };
const WALK_SEQUENCE_GUARDS: Record<string, WalkSequenceGuard> = {
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_RIGHT_LEFT_DOWN': { checkIdx: 2, axis: 'x', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_LEFT_DOWN_UP': { checkIdx: 1, axis: 'x', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_UP_RIGHT_LEFT': { checkIdx: 1, axis: 'y', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_DOWN_UP_RIGHT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_LEFT_RIGHT_DOWN': { checkIdx: 2, axis: 'x', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_RIGHT_DOWN_UP': { checkIdx: 1, axis: 'x', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_UP_LEFT_RIGHT': { checkIdx: 1, axis: 'y', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_DOWN_UP_LEFT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_UP_DOWN_RIGHT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_DOWN_RIGHT_LEFT': { checkIdx: 1, axis: 'y', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_LEFT_UP_DOWN': { checkIdx: 1, axis: 'x', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_RIGHT_LEFT_UP': { checkIdx: 2, axis: 'x', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_UP_DOWN_LEFT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_DOWN_LEFT_RIGHT': { checkIdx: 1, axis: 'y', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_RIGHT_UP_DOWN': { checkIdx: 1, axis: 'x', targetIdx: 2 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_LEFT_RIGHT_UP': { checkIdx: 2, axis: 'x', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_LEFT_DOWN_RIGHT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_RIGHT_UP_LEFT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_DOWN_RIGHT_UP': { checkIdx: 2, axis: 'x', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_UP_LEFT_DOWN': { checkIdx: 2, axis: 'x', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_RIGHT_DOWN_LEFT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_LEFT_UP_RIGHT': { checkIdx: 2, axis: 'y', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_UP_RIGHT_DOWN': { checkIdx: 2, axis: 'x', targetIdx: 3 },
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_DOWN_LEFT_UP': { checkIdx: 2, axis: 'x', targetIdx: 3 },
};

const WALK_SEQUENCE_DIRECTIONS: Record<string, ReadonlyArray<number>> = {
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_RIGHT_LEFT_DOWN': [DIR_NORTH, DIR_EAST, DIR_WEST, DIR_SOUTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_LEFT_DOWN_UP': [DIR_EAST, DIR_WEST, DIR_SOUTH, DIR_NORTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_UP_RIGHT_LEFT': [DIR_SOUTH, DIR_NORTH, DIR_EAST, DIR_WEST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_DOWN_UP_RIGHT': [DIR_WEST, DIR_SOUTH, DIR_NORTH, DIR_EAST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_LEFT_RIGHT_DOWN': [DIR_NORTH, DIR_WEST, DIR_EAST, DIR_SOUTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_RIGHT_DOWN_UP': [DIR_WEST, DIR_EAST, DIR_SOUTH, DIR_NORTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_UP_LEFT_RIGHT': [DIR_SOUTH, DIR_NORTH, DIR_WEST, DIR_EAST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_DOWN_UP_LEFT': [DIR_EAST, DIR_SOUTH, DIR_NORTH, DIR_WEST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_UP_DOWN_RIGHT': [DIR_WEST, DIR_NORTH, DIR_SOUTH, DIR_EAST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_DOWN_RIGHT_LEFT': [DIR_NORTH, DIR_SOUTH, DIR_EAST, DIR_WEST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_LEFT_UP_DOWN': [DIR_EAST, DIR_WEST, DIR_NORTH, DIR_SOUTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_RIGHT_LEFT_UP': [DIR_SOUTH, DIR_EAST, DIR_WEST, DIR_NORTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_UP_DOWN_LEFT': [DIR_EAST, DIR_NORTH, DIR_SOUTH, DIR_WEST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_DOWN_LEFT_RIGHT': [DIR_NORTH, DIR_SOUTH, DIR_WEST, DIR_EAST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_RIGHT_UP_DOWN': [DIR_WEST, DIR_EAST, DIR_NORTH, DIR_SOUTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_LEFT_RIGHT_UP': [DIR_SOUTH, DIR_WEST, DIR_EAST, DIR_NORTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_LEFT_DOWN_RIGHT': [DIR_NORTH, DIR_WEST, DIR_SOUTH, DIR_EAST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_RIGHT_UP_LEFT': [DIR_SOUTH, DIR_EAST, DIR_NORTH, DIR_WEST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_DOWN_RIGHT_UP': [DIR_WEST, DIR_SOUTH, DIR_EAST, DIR_NORTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_UP_LEFT_DOWN': [DIR_EAST, DIR_NORTH, DIR_WEST, DIR_SOUTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_UP_RIGHT_DOWN_LEFT': [DIR_NORTH, DIR_EAST, DIR_SOUTH, DIR_WEST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_LEFT_UP_RIGHT': [DIR_SOUTH, DIR_WEST, DIR_NORTH, DIR_EAST],
  'MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_UP_RIGHT_DOWN': [DIR_WEST, DIR_NORTH, DIR_EAST, DIR_SOUTH],
  'MOVEMENT_TYPE_WALK_SEQUENCE_RIGHT_DOWN_LEFT_UP': [DIR_EAST, DIR_SOUTH, DIR_WEST, DIR_NORTH],
};

/** 1:1 decomp `MoveNextDirectionInSequence` (event_object_movement.c:3831)
 *  + MovementType_WalkSequence_Step0/1/2 + InitMovementNormal/UpdateMovementNormal.
 *
 *  Decomp pattern :
 *    Step0 : ClearObjectEventMovement + sTypeFuncId=1
 *    Step1 : MoveNextDirectionInSequence(route) :
 *      - if seqIdx==3 && currentCoords == initialCoords → seqIdx=0 (wrap)
 *      - SetObjectEventDirection(route[seqIdx])
 *      - If collision OUTSIDE_RANGE → seqIdx++ + retry
 *      - If any collision → walk_in_place anim
 *      - Else → walk_normal start
 *      - sTypeFuncId=2
 *    Step2 : ExecSingleMovementAction → when done sTypeFuncId=1 (loop)
 *
 *  Minor 1:1 DEBT : the 9 WALK_SEQUENCE variants each have an additional
 *  mid-cycle guard (e.g. `if (seqIdx == 2 && initialCoords.x == currentCoords.x)
 *  seqIdx = 3`) that forces the jump to a specific stage depending on the position.
 *  Our port skips these guards (= rare edge cases for NPCs in
 *  WALK_SEQUENCE_X that hit the border of their movement range). The main
 *  pattern stays correct. */
function tickWalkSequence(rt: DecompRuntime, npc: ObjectEvent, route: ReadonlyArray<number>, guard?: WalkSequenceGuard): void {
  // 1:1 decomp `MovementType_WalkSequence*_Step1` mid-cycle guards :
  //   if (seqIdx == checkIdx && initialCoords.<axis> == currentCoords.<axis>)
  //       seqIdx = targetIdx;
  // Forces the jump to the next stage when the NPC returns to initialCoords
  // on the specific axis. Variant-specific guard applied BEFORE MoveNextDirectionInSequence.
  if (guard) {
    const initial = guard.axis === 'x' ? npc.initialCoordsX : npc.initialCoordsY;
    const current = guard.axis === 'x' ? npc.currentCoordsX : npc.currentCoordsY;
    if (npc.directionSeqIdx === guard.checkIdx && initial === current) {
      npc.directionSeqIdx = guard.targetIdx;
    }
  }

  // 1:1 decomp `MovementType_WalkSequence_Step0` (3824) inline-collapsed :
  // ClearObjectEventMovement + sTypeFuncId=1 + return TRUE, which re-calls in
  // the same frame → switches straight to case 1.
  if (npc.movementStep === 0) npc.movementStep = 1;
  switch (npc.movementStep) {
    case 1: {
      // 1:1 decomp `MoveNextDirectionInSequence` (3831) + MovementType_WalkSequence
      // *_Step1 (= variant-specific).
      // Wrap check : if at the end of the cycle (seqIdx==3) and back at initial,
      // restart the cycle (seqIdx=0).
      if (npc.directionSeqIdx >= 3
          && npc.currentCoordsX === npc.initialCoordsX
          && npc.currentCoordsY === npc.initialCoordsY) {
        npc.directionSeqIdx = 0;
      }
      const idx = Math.min(npc.directionSeqIdx, route.length - 1);
      const dir = route[idx] ?? DIR_SOUTH;
      npc.facingDirection = dir;
      // OUT_OF_RANGE check : if beyond the movement range, advance seqIdx + retry.
      const dx = DIR_TO_DX[dir] ?? 0;
      const dy = DIR_TO_DY[dir] ?? 0;
      let tx = npc.currentCoordsX + dx;
      let ty = npc.currentCoordsY + dy;
      if (IsCoordOutsideObjectEventMovementRange(npc, tx, ty)) {
        npc.directionSeqIdx++;
        const newIdx = Math.min(npc.directionSeqIdx, route.length - 1);
        const newDir = route[newIdx] ?? DIR_SOUTH;
        npc.facingDirection = newDir;
        tx = npc.currentCoordsX + (DIR_TO_DX[newDir] ?? 0);
        ty = npc.currentCoordsY + (DIR_TO_DY[newDir] ?? 0);
      }
      if (canWalk(npc, npc.facingDirection)) {
        // Walk normal start (= 1:1 InitMovementNormal).
        ShiftObjectEventCoords(npc, tx, ty);
        npc.walkDirection = npc.facingDirection;
        npc.walkFramesLeft = 16;
        npc.movementStep = 2;
        _npcStartWalkAnim(rt, npc, npc.facingDirection);
      } else {
        // Wall collision : walk_in_place anim (= 1:1 GetWalkInPlaceNormalMovementAction).
        // Skip this frame, retry next.
        _npcSetFaceAnim(rt, npc);
        npc.movementStep = 1;
      }
      break;
    }
    case 2: {
      // 1:1 decomp `MovementType_WalkSequence_Step2` (3859) :
      // Exec walk step. When done, sTypeFuncId = 1 (loop).
      const speedX = DIR_TO_DX[npc.walkDirection] ?? 0;
      const speedY = DIR_TO_DY[npc.walkDirection] ?? 0;
      npc.worldX += speedX;
      npc.worldY += speedY;
      npc.walkFramesLeft--;
      if (npc.walkFramesLeft === 0) {
        ShiftStillObjectEventCoords(npc);
        npc.walkDirection = DIR_NONE;
        npc.walkAnimAlt = (npc.walkAnimAlt ^ 1) as 0 | 1;
        npc.directionSeqIdx = (npc.directionSeqIdx + 1) & 3;
        npc.movementStep = 1;
        _npcEndWalkAnim(rt, npc);
      }
      break;
    }
  }
}

// ─── BerryTreeGrowth state machine 1:1 decomp ────────────────────────────────
// Source : event_object_movement.c:3060-3182.

/** 1:1 decomp `BERRY_FLAG_SET_GFX` (event_object_movement.c:3071). */
const BERRY_FLAG_SET_GFX     = 1 << 0;
/** 1:1 decomp `BERRY_FLAG_SPARKLING` (event_object_movement.c:3072). */
const BERRY_FLAG_SPARKLING   = 1 << 1;
/** 1:1 decomp `BERRY_FLAG_JUST_PICKED` (event_object_movement.c:3073). */
const BERRY_FLAG_JUST_PICKED = 1 << 2;

/** 1:1 decomp BERRYTREEFUNC_* enum (event_object_movement.c:3060-3066). */
const BERRYTREEFUNC_NORMAL        = 0;
const BERRYTREEFUNC_MOVE          = 1;
const BERRYTREEFUNC_SPARKLE_START = 2;
const BERRYTREEFUNC_SPARKLE       = 3;
const BERRYTREEFUNC_SPARKLE_END   = 4;

/** 1:1 decomp `SetBerryTreeGraphics` (event_object_movement.c:1890). R3 SETTLED :
 *  delegates to the full LIVE swap `_applyBerryTreeStageGraphicsLive` (OAM size 16×16↔
 *  16×32 + pic table + per-stage palette + StartSpriteAnim, reuses objTileBase without
 *  VRAM realloc). Covers the in-game stage change (growth) AND the same-stage anim
 *  restart (sway). */
function setBerryTreeGraphics(rt: DecompRuntime, npc: ObjectEvent): void {
  _applyBerryTreeStageGraphicsLive(rt, npc);
}

/** 1:1 decomp `MovementType_BerryTreeGrowth_Normal` (event_object_movement.c:3093). */
function berryTreeNormal(rt: DecompRuntime, npc: ObjectEvent): boolean {
  // ClearObjectEventMovement (4486) : reset state.
  npc.singleMovementActive = false;
  npc.heldMovementActive = false;
  npc.heldMovementFinished = false;
  npc.movementActionId = 0xFF;
  npc.invisible = true;
  const berryStage = GetStageByBerryTreeId(npc.trainerRange_berryTreeId);
  if (berryStage === BERRY_STAGE_NO_BERRY) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite && !(npc.berryTreeFlags & BERRY_FLAG_JUST_PICKED) && sprite.animNum === BERRY_STAGE_FLOWERING) {
      // 1:1 decomp (event_object_movement.c:3102-3110) : flowering → empty plot without
      // picking → star sparkles + animNum = berryStage.
      _startBerryTreeGrowthSparkle(rt, npc);
      sprite.animNum = berryStage;
    }
    return false;
  }
  npc.invisible = false;
  const berryStageMinusOne = berryStage - 1;
  const sprite = rt.gSprites[npc.spriteId];
  if (sprite && sprite.animNum !== berryStageMinusOne) {
    // Stage changed → sparkle anim.
    npc.movementStep = BERRYTREEFUNC_SPARKLE_START;
    return true;
  }
  // Same stage → ObjectEventSetSingleMovement(MOVEMENT_ACTION_START_ANIM_IN_DIRECTION).
  // H1 DEBT : gMovementActionFuncs[MOVEMENT_ACTION_START_ANIM_IN_DIRECTION] dispatch.
  setBerryTreeGraphics(rt, npc);
  npc.movementStep = BERRYTREEFUNC_MOVE;
  return true;
}

/** 1:1 decomp `MovementType_BerryTreeGrowth_Move` (event_object_movement.c:3128). */
function berryTreeMove(rt: DecompRuntime, npc: ObjectEvent): boolean {
  // 1:1 decomp : if (ObjectEventExecSingleMovementAction) { sTypeFuncId = NORMAL; return TRUE; }
  // The current action is MOVEMENT_ACTION_START_ANIM_IN_DIRECTION (set in NORMAL),
  // whose WaitSpriteAnim step returns TRUE when `SpriteAnimEnded` (= sprite.animEnded).
  // → as long as the anim plays (= the 4-frame sAnim_BerryTreeStage{0..4} is running), we
  // STAY in MOVE. At the end (animEnded), back to NORMAL, which restarts setBerryTreeGraphics
  // (= StartSpriteAnim restart) → continuous loop = the berry tree's perpetual sway.
  //
  // ⚠️ Without this wait (old port that returned to NORMAL immediately),
  // setBerryTreeGraphics was called EVERY frame → reset animCmdIndex=0 →
  // sprite stuck on the 1st frame (bug "berry tree not animated").
  const sprite = rt.gSprites[npc.spriteId];
  if (sprite && sprite.anims && !sprite.animEnded) return false;  // anim in progress → stay in MOVE
  npc.movementStep = BERRYTREEFUNC_NORMAL;
  return true;
}

/** 1:1 decomp setup of gFieldEffectArguments + FieldEffectStart(FLDEFF_BERRY_TREE_GROWTH_
 *  SPARKLE) (event_object_movement.c:3104-3108 / 3145-3149) : args[0/1] = currentCoords
 *  (INTERNAL), [2] = subpriority-1, [3] = oam.priority. 1:1 path (dispatcher → FldEff
 *  migrated into game/field_effect_helpers.ts) ; FieldEffectStart already imported for the spine. */
function _startBerryTreeGrowthSparkle(rt: DecompRuntime, npc: ObjectEvent): void {
  const sprite = npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : null;
  const priority = sprite && sprite.oamIndex >= 0 ? (rt.gba.oam[sprite.oamIndex].priority ?? 2) : 2;
  const subpriority = sprite ? sprite.subpriority : 0;
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = (subpriority - 1) & 0xFF; // 1:1 sprite->subpriority - 1
  gFieldEffectArguments[3] = priority;
  FieldEffectStart(FLDEFF_BERRY_TREE_GROWTH_SPARKLE);
}

/** 1:1 decomp `MovementType_BerryTreeGrowth_SparkleStart` (event_object_movement.c:3139). */
function berryTreeSparkleStart(rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.singleMovementActive = true;
  npc.movementStep = BERRYTREEFUNC_SPARKLE;
  npc.berryTreeTimer = 0;
  npc.berryTreeFlags |= BERRY_FLAG_SPARKLING;
  // 1:1 decomp : FieldEffectStart(FLDEFF_BERRY_TREE_GROWTH_SPARKLE) (the star sparkles).
  _startBerryTreeGrowthSparkle(rt, npc);
  return true;
}

/** 1:1 decomp `MovementType_BerryTreeGrowth_Sparkle` (event_object_movement.c:3154). */
function berryTreeSparkle(rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.berryTreeTimer++;
  npc.invisible = ((npc.berryTreeTimer & 2) >> 1) === 1;
  const sprite = rt.gSprites[npc.spriteId];
  if (sprite) sprite.animPaused = true;
  if (npc.berryTreeTimer > 64) {
    setBerryTreeGraphics(rt, npc);
    npc.movementStep = BERRYTREEFUNC_SPARKLE_END;
    npc.berryTreeTimer = 0;
    return true;
  }
  return false;
}

/** 1:1 decomp `MovementType_BerryTreeGrowth_SparkleEnd` (event_object_movement.c:3170). */
function berryTreeSparkleEnd(rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.berryTreeTimer++;
  npc.invisible = ((npc.berryTreeTimer & 2) >> 1) === 1;
  const sprite = rt.gSprites[npc.spriteId];
  if (sprite) sprite.animPaused = true;
  if (npc.berryTreeTimer > 64) {
    npc.movementStep = BERRYTREEFUNC_NORMAL;
    npc.berryTreeFlags &= ~BERRY_FLAG_SPARKLING;
    return true;
  }
  return false;
}

/** 1:1 decomp `MovementType_BerryTreeGrowth` (event_object_movement.c:3075) +
 *  `ObjectEventCB2_BerryTree` (3087). Loop while callback returns TRUE. */
function tickBerryTreeGrowth(rt: DecompRuntime, npc: ObjectEvent): void {
  if (!(npc.berryTreeFlags & BERRY_FLAG_SET_GFX)) {
    setBerryTreeGraphics(rt, npc);
    npc.berryTreeFlags |= BERRY_FLAG_SET_GFX;
  }
  // UpdateObjectEventCurrentMovement loop : while callback returns TRUE, re-dispatch.
  // Safety bound 8 iterations (= the state machine only has 5 states, never more than 5 transitions/frame).
  for (let i = 0; i < 8; i++) {
    let cont = false;
    switch (npc.movementStep) {
      case BERRYTREEFUNC_NORMAL:        cont = berryTreeNormal(rt, npc); break;
      case BERRYTREEFUNC_MOVE:          cont = berryTreeMove(rt, npc); break;
      case BERRYTREEFUNC_SPARKLE_START: cont = berryTreeSparkleStart(rt, npc); break;
      case BERRYTREEFUNC_SPARKLE:       cont = berryTreeSparkle(rt, npc); break;
      case BERRYTREEFUNC_SPARKLE_END:   cont = berryTreeSparkleEnd(rt, npc); break;
      default: return;
    }
    if (!cont) break;
  }
}

/** Map MOVEMENT_TYPE_* string → state machine handler + allowed directions.
 *  Added in 4.4.c.2 : multi-direction look + multi-direction wander.
 *  Added in 4.4.f : ROTATE_*, WALK_*_AND_*, WALK_IN_PLACE_* (= face static),
 *  INVISIBLE (= sprite hidden). */
const MOVEMENT_HANDLERS: Record<string, { tick: 'look' | 'wander'; dirs: ReadonlyArray<number> }> = {
  // Wander (= roam around with all 4 directions)
  'MOVEMENT_TYPE_WANDER_AROUND': { tick: 'wander', dirs: gStandardDirections },
  'MOVEMENT_TYPE_WANDER_UP_AND_DOWN': { tick: 'wander', dirs: [DIR_SOUTH, DIR_NORTH] },
  'MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT': { tick: 'wander', dirs: [DIR_WEST, DIR_EAST] },
  // Look (= just turn without moving)
  'MOVEMENT_TYPE_LOOK_AROUND': { tick: 'look', dirs: gStandardDirections },
  'MOVEMENT_TYPE_FACE_DOWN_AND_UP': { tick: 'look', dirs: [DIR_SOUTH, DIR_NORTH] },
  'MOVEMENT_TYPE_FACE_LEFT_AND_RIGHT': { tick: 'look', dirs: [DIR_WEST, DIR_EAST] },
  'MOVEMENT_TYPE_FACE_UP_AND_LEFT': { tick: 'look', dirs: [DIR_NORTH, DIR_WEST] },
  'MOVEMENT_TYPE_FACE_UP_AND_RIGHT': { tick: 'look', dirs: [DIR_NORTH, DIR_EAST] },
  'MOVEMENT_TYPE_FACE_DOWN_AND_LEFT': { tick: 'look', dirs: [DIR_SOUTH, DIR_WEST] },
  'MOVEMENT_TYPE_FACE_DOWN_AND_RIGHT': { tick: 'look', dirs: [DIR_SOUTH, DIR_EAST] },
  'MOVEMENT_TYPE_FACE_DOWN_UP_AND_LEFT': { tick: 'look', dirs: [DIR_SOUTH, DIR_NORTH, DIR_WEST] },
  'MOVEMENT_TYPE_FACE_DOWN_UP_AND_RIGHT': { tick: 'look', dirs: [DIR_SOUTH, DIR_NORTH, DIR_EAST] },
  'MOVEMENT_TYPE_FACE_UP_RIGHT_AND_LEFT': { tick: 'look', dirs: [DIR_NORTH, DIR_EAST, DIR_WEST] },
  'MOVEMENT_TYPE_FACE_DOWN_RIGHT_AND_LEFT': { tick: 'look', dirs: [DIR_SOUTH, DIR_EAST, DIR_WEST] },
};

/** Movement type pattern matching for the non-LookAround/Wander types.
 *  Returns the handler to apply + parameters. The string-match approach avoids
 *  a huge map literal. */
// ═══════════════════════════════════════════════════════════════════════════
// MOVEMENT_TYPE_COPY_PLAYER* — STRICT 1:1 decomp event_object_movement.c
// (VIS-21, H1 debt) : the "twin" NPCs (the Detective's house, etc.) mirror
// the player's step (same / opposite / clockwise / counter-clockwise ± IN_GRASS).
//
// Decomp sources :
//   - MovementType_CopyPlayer_Step0/1/2 (:4159-4184)
//   - CopyablePlayerMovement_* (:4186-4341) + gCopyPlayerMovementFuncs
//     (data/object_events/movement_type_func_tables.h:390)
//   - MovementType_CopyPlayerInGrass_Step1 (:4346)
//   - GetPlayerDirectionForCopy + GetCopyDirection + sPlayerDirectionsForCopy +
//     sPlayerDirectionToCopyDirection (:1124-1178, :5004-5023)
//   - ObjectEventSetSingleMovement / ObjectEventExecSingleMovementAction /
//     ObjectEventMoveDestCoords / MoveCoordsInDirection (:4778-4870, :5030-5045)
//
// Engine adaptation (precedent cited) : the decomp executes the single action via
// gMovementActionFuncs[actionId][sActionFuncId] ; our engine already ports that
// table (gMovementActionFuncs, line ~6220) + the Walk/Jump/Slide Step callbacks
// (precedent : _execHeldMovementAction, TickObjectEventMovements:4315). So we dispatch
// on `npc.actionStep` (= sActionFuncId) exactly like _execHeldMovementAction.
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `sPlayerDirectionsForCopy[initDir-1][moveDir-1]`
 *  (event_object_movement.c:1124). Indexed [SOUTH,NORTH,WEST,EAST]. */
const sPlayerDirectionsForCopy: readonly (readonly number[])[] = [
  /* [DIR_SOUTH-1] */ [DIR_NORTH, DIR_SOUTH, DIR_EAST, DIR_WEST],
  /* [DIR_NORTH-1] */ [DIR_SOUTH, DIR_NORTH, DIR_WEST, DIR_EAST],
  /* [DIR_WEST-1]  */ [DIR_WEST, DIR_EAST, DIR_NORTH, DIR_SOUTH],
  /* [DIR_EAST-1]  */ [DIR_EAST, DIR_WEST, DIR_SOUTH, DIR_NORTH],
];

/** 1:1 decomp `sPlayerDirectionToCopyDirection[copyInitDir-1][dir-1]`
 *  (event_object_movement.c:1153). Row = the NPC's initial facing (derived from
 *  movementType via gInitialMovementTypeFacingDirections) :
 *    DIR_SOUTH → COPY_PLAYER_OPPOSITE ; DIR_NORTH → COPY_PLAYER ;
 *    DIR_WEST  → COPY_PLAYER_COUNTERCLOCKWISE ; DIR_EAST → COPY_PLAYER_CLOCKWISE. */
const sPlayerDirectionToCopyDirection: readonly (readonly number[])[] = [
  /* [DIR_SOUTH-1] OPPOSITE */ [DIR_NORTH, DIR_SOUTH, DIR_EAST, DIR_WEST],
  /* [DIR_NORTH-1] COPY     */ [DIR_SOUTH, DIR_NORTH, DIR_WEST, DIR_EAST],
  /* [DIR_WEST-1]  CCW      */ [DIR_EAST, DIR_WEST, DIR_SOUTH, DIR_NORTH],
  /* [DIR_EAST-1]  CW       */ [DIR_WEST, DIR_EAST, DIR_NORTH, DIR_SOUTH],
];

/** 1:1 decomp `GetPlayerDirectionForCopy` (event_object_movement.c:5004). */
function GetPlayerDirectionForCopy(initDir: number, moveDir: number): number {
  return sPlayerDirectionsForCopy[initDir - 1][moveDir - 1];
}

/** 1:1 decomp `GetCopyDirection` (event_object_movement.c:5012).
 *  copyInitDir  = the NPC's initial facing (gInitialMovementTypeFacingDirections).
 *  playerInitDir = the player's direction at the NPC's spawn (= directionSequenceIndex).
 *  playerMoveDir = direction of the player's current step. */
function GetCopyDirection(copyInitDir: number, playerInitDir: number, playerMoveDir: number): number {
  const _playerInitDir = playerInitDir & 0xFF;
  const _playerMoveDir = playerMoveDir & 0xFF;
  if (_playerInitDir === DIR_NONE || _playerMoveDir === DIR_NONE
    || _playerInitDir > DIR_EAST || _playerMoveDir > DIR_EAST)
    return DIR_NONE;
  const dir = GetPlayerDirectionForCopy(_playerInitDir, playerMoveDir);
  return sPlayerDirectionToCopyDirection[copyInitDir - 1][dir - 1];
}

/** 1:1 decomp `ObjectEventMoveDestCoords` (event_object_movement.c:4846). */
function ObjectEventMoveDestCoords(objectEvent: ObjectEvent, direction: number): { x: number; y: number } {
  return MoveCoords(direction & 0xFF, objectEvent.currentCoordsX, objectEvent.currentCoordsY);
}

/** 1:1 decomp `MoveCoordsInDirection` (event_object_movement.c:4778) : shifts
 *  (x,y) by (deltaX,deltaY) according to the sign of sDirectionToVectors[dir]. */
function MoveCoordsInDirection(dir: number, x: number, y: number, deltaX: number, deltaY: number): { x: number; y: number } {
  const direction = dir & 0xFF;
  const vx = DIR_TO_DX[direction] ?? 0;
  const vy = DIR_TO_DY[direction] ?? 0;
  let nx = x;
  let ny = y;
  if (vx > 0) nx += deltaX;
  if (vx < 0) nx -= deltaX;
  if (vy > 0) ny += deltaY;
  if (vy < 0) ny -= deltaY;
  return { x: nx, y: ny };
}

/** 1:1 decomp `ObjectEventSetSingleMovement` (event_object_movement.c:5043) :
 *    objectEvent->movementActionId = animId; sprite->sActionFuncId = 0;
 *  Our `npc.actionStep` = `sprite->sActionFuncId` (same as _execHeldMovementAction). */
function ObjectEventSetSingleMovement(npc: ObjectEvent, animId: number): void {
  npc.movementActionId = animId;
  npc.actionStep = 0;
}

/** 1:1 decomp `ObjectEventExecSingleMovementAction` (event_object_movement.c:5030) :
 *    if (gMovementActionFuncs[movementActionId][sActionFuncId](obj, sprite)) {
 *      movementActionId = MOVEMENT_ACTION_NONE; sActionFuncId = 0; return TRUE;
 *    }
 *    return FALSE; */
function ObjectEventExecSingleMovementAction(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const actionId = npc.movementActionId;
  if (actionId === MOVEMENT_ACTION_NONE || actionId < 0 || actionId >= gMovementActionFuncs.length) {
    npc.movementActionId = MOVEMENT_ACTION_NONE;
    npc.actionStep = 0;
    return true;
  }
  if (gMovementActionFuncs[actionId](rt, npc)) {
    npc.movementActionId = MOVEMENT_ACTION_NONE;
    npc.actionStep = 0;
    return true;
  }
  return false;
}

// tileCallback : null (COPY_PLAYER) or MetatileBehavior_IsPokeGrass (COPY_PLAYER_IN_GRASS).
type CopyTileCallback = ((mb: number) => boolean) | null;
type CopyablePlayerMovementFunc =
  (rt: DecompRuntime, npc: ObjectEvent, playerDirection: number, tileCallback: CopyTileCallback) => boolean;

/** 1:1 decomp `CopyablePlayerMovement_None` (event_object_movement.c:4186). */
function CopyablePlayerMovement_None(): boolean {
  return false;
}

/** 1:1 decomp `CopyablePlayerMovement_FaceDirection` (event_object_movement.c:4191). */
function CopyablePlayerMovement_FaceDirection(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number): boolean {
  void rt;
  ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(
    GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, playerDirection)));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `CopyablePlayerMovement_WalkNormal` (event_object_movement.c:4199). */
function CopyablePlayerMovement_WalkNormal(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number, tileCallback: CopyTileCallback): boolean {
  void rt;
  let direction = playerDirection;
  if (ObjectEventIsFarawayIslandMew(npc)) {
    direction = GetMewMoveDirection();
    if (direction === DIR_NONE) {
      direction = playerDirection;
      direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, direction);
      ObjectEventMoveDestCoords(npc, direction);
      ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(direction));
      npc.singleMovementActive = true;
      npc.movementStep = 2;
      return true;
    }
  } else {
    direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, direction);
  }
  const dest = ObjectEventMoveDestCoords(npc, direction);
  ObjectEventSetSingleMovement(npc, GetWalkNormalMovementAction(direction));
  if (GetCollisionAtCoords(npc, dest.x, dest.y, direction)
    || (tileCallback !== null && !tileCallback(MapGridGetMetatileBehaviorAt(dest.x, dest.y))))
    ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(direction));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `CopyablePlayerMovement_WalkFast` (event_object_movement.c:4235). */
function CopyablePlayerMovement_WalkFast(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number, tileCallback: CopyTileCallback): boolean {
  void rt;
  const direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, playerDirection);
  const dest = ObjectEventMoveDestCoords(npc, direction);
  ObjectEventSetSingleMovement(npc, GetWalkFastMovementAction(direction));
  if (GetCollisionAtCoords(npc, dest.x, dest.y, direction)
    || (tileCallback !== null && !tileCallback(MapGridGetMetatileBehaviorAt(dest.x, dest.y))))
    ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(direction));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `CopyablePlayerMovement_WalkFaster` (event_object_movement.c:4254). */
function CopyablePlayerMovement_WalkFaster(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number, tileCallback: CopyTileCallback): boolean {
  void rt;
  const direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, playerDirection);
  const dest = ObjectEventMoveDestCoords(npc, direction);
  ObjectEventSetSingleMovement(npc, GetWalkFasterMovementAction(direction));
  if (GetCollisionAtCoords(npc, dest.x, dest.y, direction)
    || (tileCallback !== null && !tileCallback(MapGridGetMetatileBehaviorAt(dest.x, dest.y))))
    ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(direction));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `CopyablePlayerMovement_Slide` (event_object_movement.c:4273). */
function CopyablePlayerMovement_Slide(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number, tileCallback: CopyTileCallback): boolean {
  void rt;
  const direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, playerDirection);
  const dest = ObjectEventMoveDestCoords(npc, direction);
  ObjectEventSetSingleMovement(npc, GetSlideMovementAction(direction));
  if (GetCollisionAtCoords(npc, dest.x, dest.y, direction)
    || (tileCallback !== null && !tileCallback(MapGridGetMetatileBehaviorAt(dest.x, dest.y))))
    ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(direction));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `CopyablePlayerMovement_JumpInPlace` (event_object_movement.c:4292). */
function CopyablePlayerMovement_JumpInPlace(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number): boolean {
  void rt;
  const direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, playerDirection);
  ObjectEventSetSingleMovement(npc, GetJumpInPlaceMovementAction(direction));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `CopyablePlayerMovement_Jump` (event_object_movement.c:4304). */
function CopyablePlayerMovement_Jump(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number, tileCallback: CopyTileCallback): boolean {
  void rt;
  const direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, playerDirection);
  const dest = ObjectEventMoveDestCoords(npc, direction);
  ObjectEventSetSingleMovement(npc, GetJumpMovementAction(direction));
  if (GetCollisionAtCoords(npc, dest.x, dest.y, direction)
    || (tileCallback !== null && !tileCallback(MapGridGetMetatileBehaviorAt(dest.x, dest.y))))
    ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(direction));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `CopyablePlayerMovement_Jump2` (event_object_movement.c:4323). */
function CopyablePlayerMovement_Jump2(rt: DecompRuntime, npc: ObjectEvent, playerDirection: number, tileCallback: CopyTileCallback): boolean {
  void rt;
  const direction = GetCopyDirection(movementTypeToInitialFacing(npc.movementType), npc.directionSeqIdx, playerDirection);
  const dest = MoveCoordsInDirection(direction, npc.currentCoordsX, npc.currentCoordsY, 2, 2);
  ObjectEventSetSingleMovement(npc, GetJump2MovementAction(direction));
  if (GetCollisionAtCoords(npc, dest.x, dest.y, direction)
    || (tileCallback !== null && !tileCallback(MapGridGetMetatileBehaviorAt(dest.x, dest.y))))
    ObjectEventSetSingleMovement(npc, GetFaceDirectionMovementAction(direction));
  npc.singleMovementActive = true;
  npc.movementStep = 2;
  return true;
}

/** 1:1 decomp `gCopyPlayerMovementFuncs[]`
 *  (data/object_events/movement_type_func_tables.h:390), indexed by COPY_MOVE_*. */
const gCopyPlayerMovementFuncs: readonly CopyablePlayerMovementFunc[] = [
  /* COPY_MOVE_NONE          */ CopyablePlayerMovement_None,
  /* COPY_MOVE_FACE          */ CopyablePlayerMovement_FaceDirection,
  /* COPY_MOVE_WALK          */ CopyablePlayerMovement_WalkNormal,
  /* COPY_MOVE_WALK_FAST     */ CopyablePlayerMovement_WalkFast,
  /* COPY_MOVE_WALK_FASTER   */ CopyablePlayerMovement_WalkFaster,
  /* COPY_MOVE_SLIDE         */ CopyablePlayerMovement_Slide,
  /* COPY_MOVE_JUMP_IN_PLACE */ CopyablePlayerMovement_JumpInPlace,
  /* COPY_MOVE_JUMP          */ CopyablePlayerMovement_Jump,
  /* COPY_MOVE_JUMP2         */ CopyablePlayerMovement_Jump2,
];

/** 1:1 decomp `MovementType_CopyPlayer_Step0/1/2` (event_object_movement.c:4159)
 *  + `MovementType_CopyPlayerInGrass_Step1` (:4346). The `movement_type_def` macro
 *  loops `while (funcTable[sTypeFuncId](obj, sprite));` → we replicate the loop.
 *  tileCallback = null (COPY_PLAYER) or MetatileBehavior_IsPokeGrass (IN_GRASS). */
function tickCopyPlayer(rt: DecompRuntime, npc: ObjectEvent, tileCallback: CopyTileCallback): void {
  // eslint-disable-next-line no-constant-condition
  for (;;) {
    let cont = false;
    switch (npc.movementStep) {
      case 0:
        // Step0 : ClearObjectEventMovement + init directionSequenceIndex.
        npc.singleMovementActive = false;
        npc.heldMovementActive = false;
        npc.heldMovementFinished = false;
        npc.movementActionId = MOVEMENT_ACTION_NONE;
        if (npc.directionSeqIdx === 0)
          npc.directionSeqIdx = GetPlayerFacingDirection();
        npc.movementStep = 1;
        cont = true;
        break;
      case 1: {
        // Step1 : only copy if the player is mid-step (not centered/still).
        const playerObj = gObjectEvents[gPlayerAvatar.objectEventId];
        if (playerObj.movementActionId === MOVEMENT_ACTION_NONE
          || gPlayerAvatar.tileTransitionState === T_TILE_CENTER) {
          cont = false;
          break;
        }
        const fn = gCopyPlayerMovementFuncs[PlayerGetCopyableMovement()];
        cont = fn ? fn(rt, npc, GetPlayerMovementDirection(), tileCallback) : false;
        break;
      }
      case 2:
        // Step2 : execute the single action set by the copyable fn ; at the end,
        // back to Step1 to copy the player's next step again.
        if (ObjectEventExecSingleMovementAction(rt, npc)) {
          npc.singleMovementActive = false;
          npc.movementStep = 1;
        }
        cont = false;
        break;
      default:
        cont = false;
        break;
    }
    if (!cont) break;
  }
}

function dispatchSpecialMovement(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const mt = npc.movementType;
  // ─── MOVEMENT_TYPE_FACE_DOWN/UP/LEFT/RIGHT (H5) ─────────────────────────────
  // strict 1:1 decomp `MovementType_FaceDirection_Step0/1/2`
  // (event_object_movement.c:3031-3055) :
  //   Step0 : ClearObjectEventMovement(obj, sprite);
  //           ObjectEventSetSingleMovement(GetFaceDirectionMovementAction(facingDirection));
  //           sprite->sTypeFuncId = 1;
  //           return TRUE;
  //   Step1 : if (ObjectEventExecSingleMovementAction(obj, sprite)) {
  //               sprite->sTypeFuncId = 2;
  //               return TRUE;
  //           }
  //           return FALSE;
  //   Step2 : objectEvent->singleMovementActive = FALSE;
  //           return FALSE;
  //
  // The FaceDirection action is instant (MovementAction_FaceDown/Up/Left/Right_Step0
  // only does StartSpriteAnim → return TRUE imm). Step0+Step1 collapse into
  // one frame, then Step2 idles indefinitely. sTypeFuncId = our npc.movementStep.
  //
  // Without the H1 (gMovementActionFuncs) refactor, we inline the FaceDirection action
  // directly via _npcSetFaceAnim (= StartSpriteAnim(GetFaceDirectionAnimNum)).
  if (mt === 'MOVEMENT_TYPE_FACE_DOWN'
   || mt === 'MOVEMENT_TYPE_FACE_UP'
   || mt === 'MOVEMENT_TYPE_FACE_LEFT'
   || mt === 'MOVEMENT_TYPE_FACE_RIGHT') {
    if (npc.movementStep === 0) {
      // Step0 : ClearObjectEventMovement (event_object_movement.c:4486) :
      //   singleMovementActive=FALSE + heldMovementActive=FALSE +
      //   heldMovementFinished=FALSE + movementActionId=MOVEMENT_ACTION_NONE +
      //   sTypeFuncId=0. Step0 then overwrites sTypeFuncId=1.
      npc.singleMovementActive = false;
      npc.heldMovementActive = false;
      npc.heldMovementFinished = false;
      npc.movementActionId = 0xFF;  // MOVEMENT_ACTION_NONE (= event_object_movement.h:265)
      // Step1 collapse : FaceDirection action instant → StartSpriteAnim FACE_X.
      _npcSetFaceAnim(rt, npc);
      // Step2 : singleMovementActive already FALSE via ClearObjectEventMovement.
      npc.movementStep = 2;
    }
    // Step2 idle : return FALSE in the decomp, return true in our TS to
    // signal "handled" to the dispatcher (= otherwise skip then re-tick = loop).
    return true;
  }
  // ROTATE_CLOCKWISE / COUNTERCLOCKWISE
  if (mt === 'MOVEMENT_TYPE_ROTATE_CLOCKWISE') {
    tickRotate(rt, npc, true);
    return true;
  }
  if (mt === 'MOVEMENT_TYPE_ROTATE_COUNTERCLOCKWISE') {
    tickRotate(rt, npc, false);
    return true;
  }
  // WALK_*_AND_* : extract the primary direction from the name (= DOWN_AND_UP, RIGHT_AND_LEFT, etc).
  if (mt.startsWith('MOVEMENT_TYPE_WALK_') && mt.includes('_AND_')) {
    let primaryDir = DIR_SOUTH;
    if (mt.includes('WALK_DOWN_AND_UP')) primaryDir = DIR_SOUTH;
    else if (mt.includes('WALK_UP_AND_DOWN')) primaryDir = DIR_NORTH;
    else if (mt.includes('WALK_LEFT_AND_RIGHT')) primaryDir = DIR_WEST;
    else if (mt.includes('WALK_RIGHT_AND_LEFT')) primaryDir = DIR_EAST;
    else return false;
    tickWalkBackAndForth(rt, npc, primaryDir);
    return true;
  }
  // WALK_IN_PLACE_* / WALK_SLOWLY_IN_PLACE_* / JOG_IN_PLACE_* / RUN_IN_PLACE_*
  // = static facing + "in place" walk anim cycle (= the sprite's legs move without
  //   moving the logical coords). 1:1 decomp `MovementType_WalkInPlace_Step0/1`
  //   (event_object_movement.c:4422 + MovementType_MoveInPlace_Step1:4413) :
  //     Step0: ClearObjectEventMovement + ObjectEventSetSingleMovement(
  //                GetWalkInPlaceNormalMovementAction(facing))
  //     Step1: ExecSingleMovementAction → when done, back to Step0 (= loop)
  //
  //   GetWalkInPlace*MovementAction(facing) returns the action ID that triggers
  //   the StartSpriteAnim(GetMoveDirectionAnimNum(facing)) anim with a duration
  //   of 16/32/8/4 frames (normal/slow/fast/faster). updateNpcSpriteFrame
  //   alternates between walk1/walk2 when walkFramesLeft >= 8.
  //
  //   User-flag bug : Vigoroth_FACING_AWAY (mt=WALK_IN_PLACE_UP) at MaysHouse_1F
  //   "doesn't move" = the static facing init was broken (DIR_SOUTH instead of
  //   DIR_NORTH), solved on the `_INITIAL_FACING_BY_MT` side. But the sprite also
  //   stayed STATIC (= never alternated walk1/walk2) for lack of an anim tick.
  if (mt.startsWith('MOVEMENT_TYPE_WALK_IN_PLACE_')
   || mt.startsWith('MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_')
   || mt.startsWith('MOVEMENT_TYPE_JOG_IN_PLACE_')
   || mt.startsWith('MOVEMENT_TYPE_RUN_IN_PLACE_')) {
    // 1:1 decomp duration : walk_in_place_normal=16, slow=32, fast=8, faster=4
    // (= event_object_movement.c:5732-5826 InitMoveInPlace, audit session 124).
    let duration = 16;
    if (mt.startsWith('MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_')) duration = 32;
    else if (mt.startsWith('MOVEMENT_TYPE_JOG_IN_PLACE_')) duration = 8;
    else if (mt.startsWith('MOVEMENT_TYPE_RUN_IN_PLACE_')) duration = 4;
    // 1:1 decomp `InitMoveInPlace` (event_object_movement.c:5704) at start :
    //   SetObjectEventDirection(direction);
    //   SetStepAnimHandleAlternation(animNum);   ← alternates walk1/walk2
    //   sprite->animPaused = FALSE;              ← enable anim cycle
    // Init the cycle on the first tick (= mimic Step0 ObjectEventSetSingleMovement).
    if (npc.walkFramesLeft === 0) {
      npc.walkFramesLeft = duration;
      npc.walkDirection = npc.facingDirection;
      // 1:1 decomp : each speed routes to ITS action → the anim of ITS speed
      // (MovementType_JogInPlace_Step0 → GetWalkInPlaceFastMovementAction →
      // InitMoveInPlace(GetMoveDirectionFastAnimNum), c:4440-4447). The former
      // _npcStartWalkAnim call set the NORMAL anim (8f/cmd) for ALL speeds →
      // with duration 8 (jog), cmd0 (8 ticks) expired EXACTLY at the re-seek of the next
      // cycle = perfect resonance, anim visually FROZEN (Birch/Zigzagoon
      // Route101 post-cinematic, proven by frame-by-frame probe).
      let animNum = GetMoveDirectionAnimNum(npc.facingDirection);
      if (mt.startsWith('MOVEMENT_TYPE_JOG_IN_PLACE_')) animNum = GetMoveDirectionFastAnimNum(npc.facingDirection);
      else if (mt.startsWith('MOVEMENT_TYPE_RUN_IN_PLACE_')) animNum = GetMoveDirectionFasterAnimNum(npc.facingDirection);
      _npcStartStepAnimWithNum(rt, npc, animNum);
    }
    npc.walkFramesLeft--;
    // 1:1 decomp `MovementAction_WalkInPlace_Step1` (5713) :
    //   if (--data[3] == 0) { sprite->animPaused = TRUE; return TRUE; }
    // Toggle walkAnimAlt + animPaused=TRUE when the duration expires. Next frame
    // re-inits the cycle via the walkFramesLeft==0 check.
    if (npc.walkFramesLeft === 0) {
      npc.walkAnimAlt = (npc.walkAnimAlt ^ 1) as 0 | 1;
      _npcEndWalkAnim(rt, npc);
    }
    return true;
  }
  // INVISIBLE : sprite hidden. Set npc.invisible.
  if (mt === 'MOVEMENT_TYPE_INVISIBLE') {
    npc.invisible = true;
    return true;
  }
  // ─── MOVEMENT_TYPE_BURIED (H3) ──────────────────────────────────────────────
  // strict 1:1 decomp `MovementType_Buried` (event_object_movement.c:4390-4411) :
  //   if (!sprite->data[7]) {
  //     gObjectEvents[sprite->sObjEventId].fixedPriority = TRUE;
  //     sprite->subspriteMode = SUBSPRITES_IGNORE_PRIORITY;
  //     sprite->oam.priority = 3;
  //     sprite->data[7]++;
  //   }
  //   UpdateObjectEventCurrentMovement(...);  // Buried_Step0 = ClearObjectEventMovement, idle.
  //
  // H3 DEBT cascade : subspriteMode = SUBSPRITES_IGNORE_PRIORITY (= our G14
  // subspriteMode is 'off' | 'on', not extended to IGNORE_PRIORITY).
  if (mt === 'MOVEMENT_TYPE_BURIED') {
    if (!npc.disguiseStarted) {
      npc.fixedPriority = true;
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite) {
          // 1:1 decomp `sprite->oam.priority = 3` (= behind tiles) via oamIndex.
          rt.gba.oam[sprite.oamIndex].priority = 3;
          // H3 DEBT : sprite->subspriteMode = SUBSPRITES_IGNORE_PRIORITY.
        }
      }
      npc.disguiseStarted = true;
    }
    // Buried_Step0 : ClearObjectEventMovement (4486) + return FALSE.
    npc.singleMovementActive = false;
    npc.heldMovementActive = false;
    npc.heldMovementFinished = false;
    npc.movementActionId = 0xFF;
    return true;
  }
  // ─── MOVEMENT_TYPE_BERRY_TREE_GROWTH (H2) ───────────────────────────────────
  // strict 1:1 decomp `MovementType_BerryTreeGrowth` (event_object_movement.c:3075)
  // + gMovementTypeFuncs_BerryTreeGrowth[5] (3060-3066) :
  //   BERRYTREEFUNC_NORMAL (0)        : check stage + decide grow/sparkle
  //   BERRYTREEFUNC_MOVE (1)          : exec sprite anim until done
  //   BERRYTREEFUNC_SPARKLE_START (2) : trigger FLDEFF_BERRY_TREE_GROWTH_SPARKLE
  //   BERRYTREEFUNC_SPARKLE (3)       : blink invisible 64 frames
  //   BERRYTREEFUNC_SPARKLE_END (4)   : blink invisible 64 frames + back to NORMAL
  //
  // sTypeFuncId = our npc.movementStep. sBerryTreeFlags = npc.berryTreeFlags.
  // sTimer = npc.berryTreeTimer.
  //
  // BERRY_FLAG_SET_GFX = (1<<0)  : sprite graphics initialized via SetBerryTreeGraphics.
  // BERRY_FLAG_SPARKLING = (1<<1) : sparkling anim in progress.
  // BERRY_FLAG_JUST_PICKED = (1<<2): berry just picked → skip sparkle.
  //
  // R3 DEBTS strict 1:1 cascade :
  //   - ObjectEventSetGraphicsId (1820) : palette swap + oam shape + images swap.
  //     Cascades to PatchObjectPalette + LoadSpecialObjectReflectionPalette +
  //     SetSpritePosToMapCoords + CameraObjectReset.
  //   - FieldEffectStart(FLDEFF_BERRY_TREE_GROWTH_SPARKLE) : H3 FieldEffect system.
  //   - ObjectEventSetSingleMovement(MOVEMENT_ACTION_START_ANIM_IN_DIRECTION) +
  //     ObjectEventExecSingleMovementAction : H1 gMovementActionFuncs[].
  //   - gBerryTreePicTablePointers + gBerryTreePaletteSlotTablePointers (43 entries
  //     × 9 image structs) : heavy data extraction, lazy port (= R3 debt).
  //
  // Partial port : state machine ported + visibility/animNum sync 1:1. The sprite
  // swap (= graphics_id EARLY→LATE stages) + sparkle FieldEffect = explicit stub.
  if (mt === 'MOVEMENT_TYPE_BERRY_TREE_GROWTH') {
    tickBerryTreeGrowth(rt, npc);
    return true;
  }
  // ─── MOVEMENT_TYPE_TREE_DISGUISE / MOUNTAIN_DISGUISE (H3) ───────────────────
  // strict 1:1 decomp `MovementType_TreeDisguise` (4354) / `MountainDisguise` (4375) :
  //   if (directionSequenceIndex == 0 ||
  //       (directionSequenceIndex == 1 && !sprite->data[7])) {
  //     ObjectEventGetLocalIdAndMap(obj, &gFieldEffectArguments[0..2]);
  //     fieldEffectSpriteId = FieldEffectStart(FLDEFF_TREE_DISGUISE / MOUNTAIN_DISGUISE);
  //     directionSequenceIndex = 1;
  //     sprite->data[7]++;
  //   }
  //   UpdateObjectEventCurrentMovement(..., MovementType_Disguise_Callback);
  //
  // MovementType_Disguise_Callback (4369) : ClearObjectEventMovement + return FALSE.
  //
  // H3 DEBT cascade : FieldEffect system (FLDEFF_TREE_DISGUISE / MOUNTAIN_DISGUISE).
  // Without it, the "disguised" sprite is not spawned on top of the NPC.
  if (mt === 'MOVEMENT_TYPE_TREE_DISGUISE'
   || mt === 'MOVEMENT_TYPE_MOUNTAIN_DISGUISE') {
    if (npc.directionSeqIdx === 0 || (npc.directionSeqIdx === 1 && !npc.disguiseStarted)) {
      // strict 1:1 decomp event_object_movement.c:4361-4364 :
      //   ObjectEventGetLocalIdAndMap(obj, &gFieldEffectArguments[0..2]);
      //   objectEvent->fieldEffectSpriteId = FieldEffectStart(FLDEFF_X_DISGUISE);
      gFieldEffectArguments[0] = npc.localId;
      gFieldEffectArguments[1] = npc.mapNum;
      gFieldEffectArguments[2] = npc.mapGroup;
      const effectId = (mt === 'MOVEMENT_TYPE_TREE_DISGUISE')
        ? FLDEFF_TREE_DISGUISE : FLDEFF_MOUNTAIN_DISGUISE;
      npc.fieldEffectSpriteId = FieldEffectStart(effectId);
      npc.directionSeqIdx = 1;
      npc.disguiseStarted = true;
    }
    // MovementType_Disguise_Callback : ClearObjectEventMovement + return FALSE.
    npc.singleMovementActive = false;
    npc.heldMovementActive = false;
    npc.heldMovementFinished = false;
    npc.movementActionId = 0xFF;
    return true;
  }
  // ─── MOVEMENT_TYPE_COPY_PLAYER* (VIS-21) ────────────────────────────────────
  // strict 1:1 decomp `MovementType_CopyPlayer_Step0/1/2` (:4159) +
  // `MovementType_CopyPlayerInGrass_Step1` (:4346). The NPC mirrors the player's
  // step (same / opposite / clockwise / counter-clockwise) via gCopyPlayerMovementFuncs
  // + GetCopyDirection. The full cascade (tables + copyable funcs + step
  // machine) is ported higher up in this file (the "MOVEMENT_TYPE_COPY_PLAYER*" block).
  // IN_GRASS variant : tileCallback = MetatileBehavior_IsPokeGrass (= only copies the
  // step if the target tile is grass, otherwise FaceDirection).
  if (mt.startsWith('MOVEMENT_TYPE_COPY_PLAYER')) {
    const tileCallback: CopyTileCallback = mt.endsWith('_IN_GRASS')
      ? MetatileBehavior_IsPokeGrass : null;
    tickCopyPlayer(rt, npc, tileCallback);
    return true;
  }
  // WALK_SLOWLY_IN_PLACE_* : facing static + slower in-place walk anim.
  // Debt : static face (= like WALK_IN_PLACE) ; the slowed in-place anim is still to be ported.
  if (mt.startsWith('MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_')) {
    return true;
  }
  // JOG_IN_PLACE_* : faster in-place anim. Debt : static face (in-place anim not ported).
  if (mt.startsWith('MOVEMENT_TYPE_JOG_IN_PLACE_')) {
    return true;
  }
  // WALK_SEQUENCE_* : the NPC walks a predefined pattern of 4 fixed directions
  // (= 24 variants, e.g. UP_RIGHT_LEFT_DOWN = DIR_NORTH→DIR_EAST→DIR_WEST→DIR_SOUTH).
  // 1:1 decomp `MovementType_WalkSequence_*` + `MoveNextDirectionInSequence`
  // (event_object_movement.c:3824-4020) + sequences tables (= 24 entries).
  if (mt.startsWith('MOVEMENT_TYPE_WALK_SEQUENCE_')) {
    const directions = WALK_SEQUENCE_DIRECTIONS[mt];
    if (directions) {
      tickWalkSequence(rt, npc, directions, WALK_SEQUENCE_GUARDS[mt]);
    }
    return true;
  }
  // RUN_IN_PLACE_* : run anim in place. Debt : treated like WALK_IN_PLACE (run anim not ported).
  if (mt.startsWith('MOVEMENT_TYPE_RUN_IN_PLACE_')) {
    return true;
  }
  // PLAYER_AVATAR : meta-type for the player. No NPC tick.
  if (mt === 'MOVEMENT_TYPE_PLAYER') {
    return true;
  }
  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
// SPINE GROUND EFFECTS — STRICT 1:1 decomp event_object_movement.c:7389-8140
//
// Dispatch system for overworld "ground effects" (grass rustle, sand kick,
// water splash/ripple, reflections, footprints, landing dust, hot
// springs…). On every object event update (UpdateObjectEventCurrentMovement),
// DoGroundEffects_OnSpawn (top) + OnBeginStep/OnFinishStep (bottom) compute a
// flag bitmask from the object's tile state (currentMetatileBehavior /
// previousMetatileBehavior + elevation), then dispatch to the GroundEffect_*
// via sGroundEffectFuncs[].
//
// Gating : OnSpawn/OnBeginStep fire on triggerGroundEffectsOnMove, OnFinishStep
// on triggerGroundEffectsOnStop — flags set by the MovementActions, ALREADY
// wired 1:1 (InitNpcForMovement:3068, UpdateMovementNormal:3120, InitJump:3657,
// UpdateJumpAnim:3718). BUGFIX is OFF in vanilla (include/config.h:53) → we port
// the branch without the OBJ_EVENT_ID_CAMERA guard.
//
// Architecture note : our NPC sprites live in rt.gSprites ; their OAM priority is
// in rt.gba.oam[sprite.oamIndex].priority (not a local sprite.oam). The coords
// currentCoordsX/Y are INTERNAL (+MAP_OFFSET), 1:1 decomp → MapGridGet* directly.
// ═══════════════════════════════════════════════════════════════════════════

// 1:1 decomp GROUND_EFFECT_FLAG_* (include/event_object_movement.h:53-72).
const GROUND_EFFECT_FLAG_TALL_GRASS_ON_SPAWN   = 1 << 0;
const GROUND_EFFECT_FLAG_TALL_GRASS_ON_MOVE    = 1 << 1;
const GROUND_EFFECT_FLAG_LONG_GRASS_ON_SPAWN   = 1 << 2;
const GROUND_EFFECT_FLAG_LONG_GRASS_ON_MOVE    = 1 << 3;
const GROUND_EFFECT_FLAG_WATER_REFLECTION      = 1 << 4;
const GROUND_EFFECT_FLAG_ICE_REFLECTION        = 1 << 5;
const GROUND_EFFECT_FLAG_SHALLOW_FLOWING_WATER = 1 << 6;
const GROUND_EFFECT_FLAG_SAND                  = 1 << 7;
const GROUND_EFFECT_FLAG_DEEP_SAND             = 1 << 8;
const GROUND_EFFECT_FLAG_RIPPLES               = 1 << 9;
const GROUND_EFFECT_FLAG_PUDDLE                = 1 << 10;
const GROUND_EFFECT_FLAG_SAND_PILE             = 1 << 11;
const GROUND_EFFECT_FLAG_LAND_IN_TALL_GRASS    = 1 << 12;
const GROUND_EFFECT_FLAG_LAND_IN_LONG_GRASS    = 1 << 13;
const GROUND_EFFECT_FLAG_LAND_IN_SHALLOW_WATER = 1 << 14;
const GROUND_EFFECT_FLAG_LAND_IN_DEEP_WATER    = 1 << 15;
const GROUND_EFFECT_FLAG_LAND_ON_NORMAL_GROUND = 1 << 16;
const GROUND_EFFECT_FLAG_SHORT_GRASS           = 1 << 17;
const GROUND_EFFECT_FLAG_HOT_SPRINGS           = 1 << 18;
const GROUND_EFFECT_FLAG_SEAWEED               = 1 << 19;

// 1:1 decomp `enum` REFL_TYPE_* (include/event_object_movement.h:45-48).
const REFL_TYPE_NONE  = 0;
const REFL_TYPE_ICE   = 1;
const REFL_TYPE_WATER = 2;

// 1:1 decomp `TRACKS_*` (object_event_graphics_info → tracks field).
const TRACKS_NONE      = 0;
const TRACKS_FOOT      = 1;
const TRACKS_BIKE_TIRE = 2;

// 1:1 decomp `sElevationToPriority` / `sElevationToSubspriteTableNum`
// (event_object_movement.c:7729-7735).
const sElevationToPriority           = [2, 2, 2, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 0, 0, 2];
const sElevationToSubspriteTableNum  = [1, 1, 1, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 0, 0, 1];
// 1:1 decomp `sElevationToSubpriority` (event_object_movement.c:7725).
const sElevationToSubpriority        = [115, 115, 83, 115, 83, 115, 83, 115, 83, 115, 83, 115, 83, 0, 0, 115];

/** 1:1 decomp `SetObjectSubpriorityByElevation` (event_object_movement.c:7773). Computes a
 *  sprite's subpriority from its SCREEN Y (= ASC sort, lower = in front). The decomp adds
 *  `gSpriteCoordOffsetY` because ALL its overworld sprites are world-positioned ; ours is
 *  opt-in (coordOffsetEnabled) → we ONLY add the offset for world sprites (grass)
 *  ; screen-positioned NPCs already have their screen Y. */
export function SetObjectSubpriorityByElevation(rt: DecompRuntime, elevation: number, sprite: DecompSprite, subpriority: number): void {
  const offY = sprite.coordOffsetEnabled ? rt.gSpriteCoordOffsetY : 0;
  const tmp2 = (sprite.y - sprite.centerToCornerVecY) + offY;
  const tmp3 = (16 - (((tmp2 + 8) & 0xFF) >> 4)) * 2;
  sprite.subpriority = (tmp3 + (sElevationToSubpriority[elevation] ?? 115) + subpriority) & 0xFF;
}

/** 1:1 decomp `ObjectEventUpdateSubpriority` (event_object_movement.c:7783). Sets the NPC
 *  sprite's Y-based subpriority (called at the end of UpdateObjectEventCurrentMovement).
 *  Without this our NPCs stayed fixed at 255 → the whole grass/effects z-order was broken. */
export function ObjectEventUpdateSubpriority(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (npc.fixedPriority) return;
  if (!sprite) return;
  SetObjectSubpriorityByElevation(rt, npc.previousElevation, sprite, 1);
}

// `UpdateGrassFieldEffectSubpriority` (field_effect_helpers.c:1662) relocated to the mirror
// game/field_effect_helpers.ts (= its .c). Called by Update{Tall,Long,Short}GrassFieldEffect.

/** 1:1 decomp `u8 ElevationToPriority(u8 elevation)` (event_object_movement.c:7754). */
export function ElevationToPriority(elevation: number): number {
  return sElevationToPriority[elevation] ?? 2;
}

/** 1:1 decomp `void ObjectEventUpdateElevation(struct ObjectEvent *)`
 *  (event_object_movement.c:7759). Recomputes current/previousElevation from the
 *  grid. ELEVATION_TRANSITION (0) = does not update previousElevation. */
export function ObjectEventUpdateElevation(npc: ObjectEvent): void {
  const curElevation = MapGridGetElevationAt(npc.currentCoordsX, npc.currentCoordsY);
  const prevElevation = MapGridGetElevationAt(npc.previousCoordsX, npc.previousCoordsY);
  if (curElevation === ELEVATION_MULTI_LEVEL || prevElevation === ELEVATION_MULTI_LEVEL) return;
  npc.currentElevation = curElevation;
  if (curElevation !== ELEVATION_TRANSITION && curElevation !== ELEVATION_MULTI_LEVEL)
    npc.previousElevation = curElevation;
}

/** 1:1 decomp `UpdateObjectEventElevationAndPriority` (event_object_movement.c:7737).
 *  Assigns sprite->oam.priority + subspriteTableNum according to previousElevation.
 *  Note : our renderer indexes the subsprites by SetSubspriteTables (fixed) +
 *  subspriteMode, not by subspriteTableNum → the subspriteTableNum assignment is
 *  structural/inert for non-split NPCs (elevation 0/3 → table 1). The
 *  OAM priority (rt.gba.oam[...]) is the effective value. */
function UpdateObjectEventElevationAndPriority(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (npc.fixedPriority) return;
  ObjectEventUpdateElevation(npc);
  if (sprite) {
    sprite.subspriteTableNum = sElevationToSubspriteTableNum[npc.previousElevation];
    if (sprite.oamIndex >= 0) rt.gba.oam[sprite.oamIndex].priority = sElevationToPriority[npc.previousElevation];
  }
}

/** 1:1 decomp `SetObjectEventSpriteOamTableForLongGrass` (event_object_movement.c:7690). */
function SetObjectEventSpriteOamTableForLongGrass(npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (npc.disableCoveringGroundEffects) return;
  if (!MetatileBehavior_IsLongGrass(npc.currentMetatileBehavior)) return;
  if (!MetatileBehavior_IsLongGrass(npc.previousMetatileBehavior)) return;
  if (!sprite) return;
  sprite.subspriteTableNum = 4;
  if (ElevationToPriority(npc.previousElevation) === 1) sprite.subspriteTableNum = 5;
}

/** 1:1 decomp `u8 GetReflectionTypeByMetatileBehavior(u32)` (event_object_movement.c:7654). */
function GetReflectionTypeByMetatileBehavior(behavior: number): number {
  if (MetatileBehavior_IsIce(behavior)) return REFL_TYPE_ICE;
  else if (MetatileBehavior_IsReflective(behavior)) return REFL_TYPE_WATER;
  else return REFL_TYPE_NONE;
}

// Graphics metadata (width/height/tracks) WITHOUT building the pic-table.
// `GetObjectEventGraphicsInfo(graphicsId, ...pics)` (defined at the bottom of this file ;
// factories in data/object_events/object_event_graphics_info.ts)
// builds the images eagerly (= subarray on the PNG buffers) ; calling it without
// buffers crashes (`ptr.subarray` on undefined). width/height/tracks are
// literals independent of the pics → we pass EMPTY buffers (subarray no-op) and
// memoize by graphicsId. The ground-effect spine ONLY consumes width/height
// (reflection scan) + tracks (footprints), never the images.
export interface GfxMeta {
  width: number; height: number; tracks: number;
  paletteSlot: number; paletteTag: number; reflectionPaletteTag: number;
  disableReflectionPaletteLoad: 0 | 1;
  shadowSize: number;  // 1:1 decomp `shadowSize:2` (0..3, SHADOW_SIZE_S/M/L/XL) — for FldEff_Shadow.
}
const _gfxMetaCache = new Map<string, GfxMeta>();
const _gfxMetaEmptyPic = new Uint8Array(0);
// The player's object-event slot stores a short graphicsId ('Brendan'/'May', cf.
// InitPlayerAvatar) that is NOT a key of the graphics-info registry. For the ground-effect
// spine (reflection : paletteSlot=PLAYER + height 32), we alias it to the player's real
// overworld record (= OBJ_EVENT_GFX_BRENDAN/MAY_NORMAL, which is what slot 0 carries in
// the decomp). The other states (bike/surf) = separate graphics-id workstream (not aliased here).
const _playerGfxAlias: Readonly<Record<string, string>> = {
  Brendan: 'OBJ_EVENT_GFX_BRENDAN_NORMAL',
  May: 'OBJ_EVENT_GFX_MAY_NORMAL',
};
export function _getGfxMeta(graphicsIdRaw: string): GfxMeta {
  const graphicsId = _playerGfxAlias[graphicsIdRaw] ?? graphicsIdRaw;
  let m = _gfxMetaCache.get(graphicsId);
  if (m) return m;
  // default if the factory requires real pics (= metadata unavailable).
  m = {
    width: 16, height: 16, tracks: TRACKS_NONE,
    paletteSlot: PALSLOT_NPC_1, paletteTag: OBJ_EVENT_PAL_TAG_NONE,
    reflectionPaletteTag: OBJ_EVENT_PAL_TAG_NONE, disableReflectionPaletteLoad: 0,
    shadowSize: 1,  // SHADOW_SIZE_M (decomp default).
  };
  try {
    const info = GetObjectEventGraphicsInfo(graphicsId, _gfxMetaEmptyPic, _gfxMetaEmptyPic, _gfxMetaEmptyPic, _gfxMetaEmptyPic);
    if (info) m = {
      width: info.width, height: info.height, tracks: info.tracks,
      paletteSlot: info.paletteSlot, paletteTag: info.paletteTag,
      reflectionPaletteTag: info.reflectionPaletteTag,
      disableReflectionPaletteLoad: info.disableReflectionPaletteLoad,
      shadowSize: info.shadowSize ?? 1,
    };
  } catch {
    // metadata unavailable (factory not purely literal) → defaults above.
  }
  _gfxMetaCache.set(graphicsId, m);
  return m;
}

/** 1:1 decomp `u8 ObjectEventGetNearbyReflectionType(struct ObjectEvent *)`
 *  (event_object_movement.c:7625). Scans the tiles under the object (its width)
 *  to find reflective water/ice. */
function ObjectEventGetNearbyReflectionType(npc: ObjectEvent): number {
  const info = _getGfxMeta(npc.graphicsId);
  const w = info.width;
  const h = info.height;
  const width = (w + 8) >> 4;   // ceil div by tile width
  const height = (h + 8) >> 4;
  const one = 1;
  const at = (x: number, y: number) => GetReflectionTypeByMetatileBehavior(MapGridGetMetatileBehaviorAt(x, y));
  for (let i = 0; i < height; i++) {
    let r = at(npc.currentCoordsX, npc.currentCoordsY + one + i);
    if (r !== REFL_TYPE_NONE) return r;
    r = at(npc.previousCoordsX, npc.previousCoordsY + one + i);
    if (r !== REFL_TYPE_NONE) return r;
    for (let j = 1; j < width; j++) {
      r = at(npc.currentCoordsX + j, npc.currentCoordsY + one + i); if (r !== REFL_TYPE_NONE) return r;
      r = at(npc.currentCoordsX - j, npc.currentCoordsY + one + i); if (r !== REFL_TYPE_NONE) return r;
      r = at(npc.previousCoordsX + j, npc.previousCoordsY + one + i); if (r !== REFL_TYPE_NONE) return r;
      r = at(npc.previousCoordsX - j, npc.previousCoordsY + one + i); if (r !== REFL_TYPE_NONE) return r;
    }
  }
  return REFL_TYPE_NONE;
}

// ─── Flag computation (1:1 decomp GetGroundEffectFlags_*, :7434-7617) ──────────
// Return-based variant (≡ decomp `u32 *flags` : each function returns the bits
// to OR, + mutates the npc state for the stateful "once" ones (Reflection/SandHeap/…)).

function GetGroundEffectFlags_Reflection(npc: ObjectEvent): number {
  const reflectionFlags = [GROUND_EFFECT_FLAG_ICE_REFLECTION, GROUND_EFFECT_FLAG_WATER_REFLECTION]; // [ICE-1], [WATER-1]
  const reflType = ObjectEventGetNearbyReflectionType(npc);
  if (reflType) {
    if (!npc.hasReflection) {           // decomp : hasReflection == 0
      npc.hasReflection = true;         // hasReflection++
      return reflectionFlags[reflType - 1];
    }
    return 0;
  }
  npc.hasReflection = false;
  return 0;
}

function GetGroundEffectFlags_TallGrassOnSpawn(npc: ObjectEvent): number {
  return MetatileBehavior_IsTallGrass(npc.currentMetatileBehavior) ? GROUND_EFFECT_FLAG_TALL_GRASS_ON_SPAWN : 0;
}
function GetGroundEffectFlags_TallGrassOnBeginStep(npc: ObjectEvent): number {
  return MetatileBehavior_IsTallGrass(npc.currentMetatileBehavior) ? GROUND_EFFECT_FLAG_TALL_GRASS_ON_MOVE : 0;
}
function GetGroundEffectFlags_LongGrassOnSpawn(npc: ObjectEvent): number {
  return MetatileBehavior_IsLongGrass(npc.currentMetatileBehavior) ? GROUND_EFFECT_FLAG_LONG_GRASS_ON_SPAWN : 0;
}
function GetGroundEffectFlags_LongGrassOnBeginStep(npc: ObjectEvent): number {
  return MetatileBehavior_IsLongGrass(npc.currentMetatileBehavior) ? GROUND_EFFECT_FLAG_LONG_GRASS_ON_MOVE : 0;
}

function GetGroundEffectFlags_Tracks(npc: ObjectEvent): number {
  if (MetatileBehavior_IsDeepSand(npc.previousMetatileBehavior))
    return GROUND_EFFECT_FLAG_DEEP_SAND;
  else if (MetatileBehavior_IsSandOrDeepSand(npc.previousMetatileBehavior)
           || MetatileBehavior_IsFootprints(npc.previousMetatileBehavior))
    return GROUND_EFFECT_FLAG_SAND;
  return 0;
}

function GetGroundEffectFlags_SandHeap(npc: ObjectEvent): number {
  if (MetatileBehavior_IsDeepSand(npc.currentMetatileBehavior)
      && MetatileBehavior_IsDeepSand(npc.previousMetatileBehavior)) {
    if (!npc.inSandPile) {
      npc.inSandPile = true;
      return GROUND_EFFECT_FLAG_SAND_PILE;
    }
    return 0;
  }
  npc.inSandPile = false;
  return 0;
}

function GetGroundEffectFlags_ShallowFlowingWater(npc: ObjectEvent): number {
  if ((MetatileBehavior_IsShallowFlowingWater(npc.currentMetatileBehavior)
       && MetatileBehavior_IsShallowFlowingWater(npc.previousMetatileBehavior))
      || (MetatileBehavior_IsPacifidlogLog(npc.currentMetatileBehavior)
          && MetatileBehavior_IsPacifidlogLog(npc.previousMetatileBehavior))) {
    if (!npc.inShallowFlowingWater) {
      npc.inShallowFlowingWater = true;
      return GROUND_EFFECT_FLAG_SHALLOW_FLOWING_WATER;
    }
    return 0;
  }
  npc.inShallowFlowingWater = false;
  return 0;
}

function GetGroundEffectFlags_Puddle(npc: ObjectEvent): number {
  return (MetatileBehavior_IsPuddle(npc.currentMetatileBehavior)
          && MetatileBehavior_IsPuddle(npc.previousMetatileBehavior)) ? GROUND_EFFECT_FLAG_PUDDLE : 0;
}

function GetGroundEffectFlags_Ripple(npc: ObjectEvent): number {
  return MetatileBehavior_HasRipples(npc.currentMetatileBehavior) ? GROUND_EFFECT_FLAG_RIPPLES : 0;
}

function GetGroundEffectFlags_ShortGrass(npc: ObjectEvent): number {
  if (MetatileBehavior_IsShortGrass(npc.currentMetatileBehavior)
      && MetatileBehavior_IsShortGrass(npc.previousMetatileBehavior)) {
    if (!npc.inShortGrass) {
      npc.inShortGrass = true;
      return GROUND_EFFECT_FLAG_SHORT_GRASS;
    }
    return 0;
  }
  npc.inShortGrass = false;
  return 0;
}

function GetGroundEffectFlags_HotSprings(npc: ObjectEvent): number {
  if (MetatileBehavior_IsHotSprings(npc.currentMetatileBehavior)
      && MetatileBehavior_IsHotSprings(npc.previousMetatileBehavior)) {
    if (!npc.inHotSprings) {
      npc.inHotSprings = true;
      return GROUND_EFFECT_FLAG_HOT_SPRINGS;
    }
    return 0;
  }
  npc.inHotSprings = false;
  return 0;
}

function GetGroundEffectFlags_Seaweed(npc: ObjectEvent): number {
  return MetatileBehavior_IsSeaweed(npc.currentMetatileBehavior) ? GROUND_EFFECT_FLAG_SEAWEED : 0;
}

function GetGroundEffectFlags_JumpLanding(npc: ObjectEvent): number {
  if (npc.landingJump && !npc.disableJumpLandingGroundEffect) {
    const metatileFuncs = [
      MetatileBehavior_IsTallGrass,
      MetatileBehavior_IsLongGrass,
      MetatileBehavior_IsPuddle,
      MetatileBehavior_IsSurfableWaterOrUnderwater,
      MetatileBehavior_IsShallowFlowingWater,
      MetatileBehavior_IsATile,
    ];
    const jumpLandingFlags = [
      GROUND_EFFECT_FLAG_LAND_IN_TALL_GRASS,
      GROUND_EFFECT_FLAG_LAND_IN_LONG_GRASS,
      GROUND_EFFECT_FLAG_LAND_IN_SHALLOW_WATER,
      GROUND_EFFECT_FLAG_LAND_IN_DEEP_WATER,
      GROUND_EFFECT_FLAG_LAND_IN_SHALLOW_WATER,
      GROUND_EFFECT_FLAG_LAND_ON_NORMAL_GROUND,
    ];
    for (let i = 0; i < metatileFuncs.length; i++) {
      if (metatileFuncs[i](npc.currentMetatileBehavior)) return jumpLandingFlags[i];
    }
  }
  return 0;
}

function GetAllGroundEffectFlags_OnSpawn(npc: ObjectEvent): number {
  ObjectEventUpdateMetatileBehaviors(npc);
  let flags = 0;
  flags |= GetGroundEffectFlags_Reflection(npc);
  flags |= GetGroundEffectFlags_TallGrassOnSpawn(npc);
  flags |= GetGroundEffectFlags_LongGrassOnSpawn(npc);
  flags |= GetGroundEffectFlags_SandHeap(npc);
  flags |= GetGroundEffectFlags_ShallowFlowingWater(npc);
  flags |= GetGroundEffectFlags_ShortGrass(npc);
  flags |= GetGroundEffectFlags_HotSprings(npc);
  return flags;
}

function GetAllGroundEffectFlags_OnBeginStep(npc: ObjectEvent): number {
  ObjectEventUpdateMetatileBehaviors(npc);
  let flags = 0;
  flags |= GetGroundEffectFlags_Reflection(npc);
  flags |= GetGroundEffectFlags_TallGrassOnBeginStep(npc);
  flags |= GetGroundEffectFlags_LongGrassOnBeginStep(npc);
  flags |= GetGroundEffectFlags_Tracks(npc);
  flags |= GetGroundEffectFlags_SandHeap(npc);
  flags |= GetGroundEffectFlags_ShallowFlowingWater(npc);
  flags |= GetGroundEffectFlags_Puddle(npc);
  flags |= GetGroundEffectFlags_ShortGrass(npc);
  flags |= GetGroundEffectFlags_HotSprings(npc);
  return flags;
}

function GetAllGroundEffectFlags_OnFinishStep(npc: ObjectEvent): number {
  ObjectEventUpdateMetatileBehaviors(npc);
  let flags = 0;
  flags |= GetGroundEffectFlags_ShallowFlowingWater(npc);
  flags |= GetGroundEffectFlags_SandHeap(npc);
  flags |= GetGroundEffectFlags_Puddle(npc);
  flags |= GetGroundEffectFlags_Ripple(npc);
  flags |= GetGroundEffectFlags_ShortGrass(npc);
  flags |= GetGroundEffectFlags_HotSprings(npc);
  flags |= GetGroundEffectFlags_Seaweed(npc);
  flags |= GetGroundEffectFlags_JumpLanding(npc);
  return flags;
}

// ─── StartFieldEffectForObjectEvent (1:1 event_object_movement.c:8764) ─────────
/** 1:1 decomp : ObjectEventGetLocalIdAndMap → gFieldEffectArguments[0..2], then
 *  FieldEffectStart(id). */
export function StartFieldEffectForObjectEvent(fieldEffectId: number, npc: ObjectEvent): number {
  gFieldEffectArguments[0] = npc.localId;
  gFieldEffectArguments[1] = npc.mapNum;
  gFieldEffectArguments[2] = npc.mapGroup;
  return FieldEffectStart(fieldEffectId);
}

/** 1:1 decomp `DoShadowFieldEffect(objectEvent)` (event_object_movement.c:8770). Called at
 *  the START of a jump (InitJumpRegular/InitAcroWheelieJump) : spawns the jump shadow once
 *  (guarded by hasShadow), despawn on landing (hasShadow=FALSE → UpdateShadowFieldEffect). */
export function DoShadowFieldEffect(npc: ObjectEvent): void {
  if (!npc.hasShadow) {
    npc.hasShadow = true;
    StartFieldEffectForObjectEvent(FLDEFF_SHADOW, npc);
  }
}

/** Visual sprite of an object event. 1:1 decomp = &gSprites[objectEvent->spriteId], BUT
 *  here the player slot (spriteId=-1) carries its sprite on gPlayerAvatar.spriteId →
 *  resolve through it. Used by the parent-bound effects (reflections, short grass). */
export function GetObjectEventMainSpriteId(npc: ObjectEvent): number {
  return npc && npc.isPlayer ? gPlayerAvatar.spriteId : (npc ? npc.spriteId : -1);
}

/** Height (pixels) of an object event's graphics, without crashing (memoized empty buffers). */
export function GetObjectEventGfxHeight(graphicsId: string): number {
  return _getGfxMeta(graphicsId).height;
}

// 1:1 decomp : args[6] = current map ((mapNum<<8)|mapGroup). Our web port simplifies
// the map identity in gSaveBlock1Ptr.location to mapNum/mapGroup=0 (load_save.ts).
function _currentMapLocationArg(): number {
  const loc = gSaveBlock1Ptr.location;
  return loc ? (((loc.mapNum & 0xFF) << 8) | (loc.mapGroup & 0xFF)) : 0;
}

function _oamPriority(rt: DecompRuntime, sprite: DecompSprite | undefined): number {
  return sprite && sprite.oamIndex >= 0 ? (rt.gba.oam[sprite.oamIndex].priority ?? 2) : 2;
}

// ─── Reflections (1:1 field_effect_helpers.c:47-163) ───────────────────────────────
// GEOMETRY ported 1:1 : mirror sprite (createCopySpriteAt) vflipped under the object,
// updated every frame by UpdateObjectReflectionSprite (= sprite.callback, runs
// via runSpriteCallbacks in the overworld). Triggered by the ground-effect spine
// (GroundEffect_Water/IceReflection ← hasReflection set by GetGroundEffectFlags_Reflection).
//
// TINTED PALETTE — 1:1 adaptation of the architecture mismatch :
//   Decomp : `InitObjectEventPalettes(reflType)` RESERVES 10 fixed OBJ slots (0-9) at map
//   init and preloads brendan/npc_1..4 + their reflections into them (gObjectEventPal_*Reflection,
//   = prebuilt bluish .pal). `SetUpReflection` then sets
//   reflectionSprite->oam.paletteNum = gReflectionEffectPaletteMap[mainSlot] (= the reserved
//   reflection slot), and `LoadObjectReflectionPalette` RE-patches that slot ONLY for the
//   player / special NPCs / high bridges (reflectionPaletteTag != NONE) ; a regular NPC
//   (reflectionPaletteTag == NONE) keeps the ALREADY preloaded npc_X_reflection palette.
//   Us : no reserved slots — dynamic alloc by tag. We model "the contents of the
//   reserved reflection slot" by explicitly loading the RIGHT reflection palette (generic
//   npc_X_reflection / brendan_reflection / special) via `LoadSpritePalette({data,tag})`
//   → dynamic bank, set on the reflection's OAM. That is exactly what the decomp's
//   pre-reservation would have put in the slot. The reflection .pal are preloaded (PreloadReflectionPalettes).
// sCurrentReflectionType (0-3) is VESTIGIAL in Emerald (the 4 columns of each
//   PairedPalettes are identical + sObjectPaletteTags0..3 identical) → we flatten it into
//   a tag→reflTag map (= column 0), 1:1 with the data.
// Water ripple DEBT (!stillReflection) : the decomp switches to affineMode NORMAL + ripple
//   matrix (oam.matrixNum 0/1) ; here a plain vflip (no wobble) as long as the affine ripple
//   matrices are not set.

// `bridgeReflectionVerticalOffsets[]` (field_effect_helpers.c:78) relocated to the mirror
// game/field_effect_helpers.ts (step 2 — it is a local of LoadObjectReflectionPalette).

/** 1:1 decomp `sPlayerReflectionPaletteSets[]` (event_object_movement.c:546) flattened
 *  (sCurrentReflectionType column, identical across all 4). player tag → reflection tag. */
const sPlayerReflectionPaletteSets: ReadonlyArray<readonly [number, number]> = [
  [OBJ_EVENT_PAL_TAG_BRENDAN, OBJ_EVENT_PAL_TAG_BRENDAN_REFLECTION],
  [OBJ_EVENT_PAL_TAG_MAY, OBJ_EVENT_PAL_TAG_MAY_REFLECTION],
  [OBJ_EVENT_PAL_TAG_PLAYER_UNDERWATER, OBJ_EVENT_PAL_TAG_PLAYER_UNDERWATER],
];

/** 1:1 decomp `sSpecialObjectReflectionPaletteSets[]` (event_object_movement.c:630)
 *  flattened. special tag → reflection tag (some reflect their OWN palette = no tint). */
const sSpecialObjectReflectionPaletteSets: ReadonlyArray<readonly [number, number]> = [
  [OBJ_EVENT_PAL_TAG_BRENDAN, OBJ_EVENT_PAL_TAG_BRENDAN_REFLECTION],
  [OBJ_EVENT_PAL_TAG_MAY, OBJ_EVENT_PAL_TAG_MAY_REFLECTION],
  [OBJ_EVENT_PAL_TAG_QUINTY_PLUMP, OBJ_EVENT_PAL_TAG_QUINTY_PLUMP_REFLECTION],
  [OBJ_EVENT_PAL_TAG_TRUCK, OBJ_EVENT_PAL_TAG_TRUCK],
  [OBJ_EVENT_PAL_TAG_VIGOROTH, OBJ_EVENT_PAL_TAG_VIGOROTH],
  [OBJ_EVENT_PAL_TAG_MOVING_BOX, OBJ_EVENT_PAL_TAG_MOVING_BOX],
  [OBJ_EVENT_PAL_TAG_CABLE_CAR, OBJ_EVENT_PAL_TAG_CABLE_CAR],
  [OBJ_EVENT_PAL_TAG_SSTIDAL, OBJ_EVENT_PAL_TAG_SSTIDAL],
  [OBJ_EVENT_PAL_TAG_KYOGRE, OBJ_EVENT_PAL_TAG_KYOGRE_REFLECTION],
  [OBJ_EVENT_PAL_TAG_GROUDON, OBJ_EVENT_PAL_TAG_GROUDON_REFLECTION],
  [OBJ_EVENT_PAL_TAG_NPC_3, OBJ_EVENT_PAL_TAG_NPC_3_REFLECTION], // Route 120 Kecleon bridge
  [OBJ_EVENT_PAL_TAG_SUBMARINE_SHADOW, OBJ_EVENT_PAL_TAG_SUBMARINE_SHADOW],
  [OBJ_EVENT_PAL_TAG_RED_LEAF, OBJ_EVENT_PAL_TAG_RED_LEAF],
];

/** Generic reflection tag for a regular NPC slot (= contents of the PALSLOT_NPC_X_
 *  REFLECTION slot preloaded by InitObjectEventPalettes via sObjectPaletteTagSets). */
export const _genericNpcReflectionTag: ReadonlyArray<number> = [
  0,                                  // PALSLOT_PLAYER (never generic)
  OBJ_EVENT_PAL_TAG_NPC_1_REFLECTION, // PALSLOT_NPC_1
  OBJ_EVENT_PAL_TAG_NPC_2_REFLECTION, // PALSLOT_NPC_2
  OBJ_EVENT_PAL_TAG_NPC_3_REFLECTION, // PALSLOT_NPC_3
  OBJ_EVENT_PAL_TAG_NPC_4_REFLECTION, // PALSLOT_NPC_4
];

/** Preloaded reflection .pal data (numeric tag → BGR555). Models the reflection slots
 *  reserved by `InitObjectEventPalettes` at map init. Source : prebuilt bluish decomp .pal. */
const _reflectionPalData = new Map<number, Uint16Array>();
const _reflectionPalUrls: ReadonlyArray<readonly [number, string]> = [
  [OBJ_EVENT_PAL_TAG_NPC_1_REFLECTION, '/decomp/em/object_events/palettes/npc_1_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_NPC_2_REFLECTION, '/decomp/em/object_events/palettes/npc_2_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_NPC_3_REFLECTION, '/decomp/em/object_events/palettes/npc_3_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_NPC_4_REFLECTION, '/decomp/em/object_events/palettes/npc_4_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_BRENDAN_REFLECTION, '/decomp/em/object_events/palettes/brendan_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_MAY_REFLECTION, '/decomp/em/object_events/palettes/may_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_BRIDGE_REFLECTION, '/decomp/em/object_events/palettes/bridge_reflection.pal'],
  // Tinted reflections of the special objects (sSpecialObjectReflectionPaletteSets). Preloaded
  // for 1:1 completeness (surf/dive/cable-car objects). The other table entries (TRUCK/VIGOROTH/
  // CABLE_CAR/SSTIDAL/SUBMARINE/RED_LEAF) reflect their OWN palette (already loaded by the
  // main one) → no dedicated reflection .pal to preload ; NPC_3_REFLECTION is already above.
  [OBJ_EVENT_PAL_TAG_QUINTY_PLUMP_REFLECTION, '/decomp/em/object_events/palettes/quinty_plump_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_KYOGRE_REFLECTION, '/decomp/em/object_events/palettes/kyogre_reflection.pal'],
  [OBJ_EVENT_PAL_TAG_GROUDON_REFLECTION, '/decomp/em/object_events/palettes/groudon_reflection.pal'],
];

/** Preloads the reflection .pal into `_reflectionPalData` (idempotent). Equivalent of
 *  `InitObjectEventPalettes` (event_object_movement.c:2532) : fills "the reflection slots".
 *  Called (awaited) at map init by SpawnObjectEventsOnMap, before the NPCs spawn. */
export async function PreloadReflectionPalettes(): Promise<void> {
  await Promise.all(_reflectionPalUrls.map(async ([tag, url]) => {
    if (_reflectionPalData.has(tag)) return;
    try { _reflectionPalData.set(tag, await loadGbaPal(url)); }
    catch (e) { console.warn(`[reflections] preload failed ${url}`, e); }
  }));
  // 1:1 decomp `InitObjectEventPalettes` (event_object_movement.c:2532) → `PatchObjectPaletteRange(
  // ..., PALSLOT_PLAYER, PALSLOT_NPC_4_REFLECTION + 1)` : puts the GENERIC reflection palettes in
  // their reserved FIXED OBJ slots (player→1, npc_1..4→6-9, via gReflectionEffectPaletteMap).
  // `UpdateObjectReflectionSprite` then points `oam.paletteNum = gReflectionEffectPaletteMap[mainSlot]`
  // at them. WITHOUT this patch, the reflection slots stayed EMPTY → the reflections fell back on a
  // dynamic alloc [12,16) (field-effect/weather slots) → wrong color (the "3 reflections, 3
  // colors" bug on water maps). The default slot 1 brendan_reflection is re-patched by gender at
  // player spawn (LoadPlayerObjectReflectionPalette), 1:1 sObjectPaletteTags0.
  const _reflectionSlotPatches: ReadonlyArray<readonly [number, number]> = [
    [gReflectionEffectPaletteMap[PALSLOT_PLAYER], OBJ_EVENT_PAL_TAG_BRENDAN_REFLECTION], // slot 1
    [gReflectionEffectPaletteMap[PALSLOT_NPC_1],  OBJ_EVENT_PAL_TAG_NPC_1_REFLECTION],   // slot 6
    [gReflectionEffectPaletteMap[PALSLOT_NPC_2],  OBJ_EVENT_PAL_TAG_NPC_2_REFLECTION],   // slot 7
    [gReflectionEffectPaletteMap[PALSLOT_NPC_3],  OBJ_EVENT_PAL_TAG_NPC_3_REFLECTION],   // slot 8
    [gReflectionEffectPaletteMap[PALSLOT_NPC_4],  OBJ_EVENT_PAL_TAG_NPC_4_REFLECTION],   // slot 9
  ];
  for (const [slot, tag] of _reflectionSlotPatches) {
    const data = _reflectionPalData.get(tag);
    if (data) PatchObjectEventPalette(data, slot, tag);
  }
}

/** 1:1 decomp `PatchObjectPalette(paletteTag, paletteSlot)` (event_object_movement.c:2043) —
 *  loads an object-event palette into its FIXED OBJ slot via LoadPalette (unfaded+faded
 *  buffers). The objects occupy slots [0, OBJ_PALSLOT_COUNT) ; combined with
 *  `FreeAndReserveObjectSpritePalettes` (gReservedSpritePaletteCount=12), this isolates [12,16) for
 *  weather / field effects / UI — TIMING-PROOF (the objects NEVER use AllocSpritePalette
 *  → the weather in [12,16) is never clobbered, even if the spawn loads async). Returns the slot. */
export function PatchObjectEventPalette(palData: Uint16Array, paletteSlot: number, markTag: number): number {
  LoadPalette(palData, OBJ_PLTT_ID(paletteSlot), 32); // PLTT_SIZE_4BPP = 16 colors × 2 bytes
  // MARKS the slot (sSpritePaletteTags) → AllocSpritePalette (weather / field effects) SKIPS it.
  // This is what makes the weather timing-proof : the object events occupy fixed MARKED OBJ
  // slots [0,11], the weather dynamically allocates a FREE (high) slot that the objects (fixed,
  // not going through AllocSpritePalette) will never take back — even if the spawn is async.
  sSpritePaletteTags[paletteSlot] = markTag & 0xFFFF;
  return paletteSlot;
}

/** 1:1 decomp `FreeAndReserveObjectSpritePalettes()` (event_object_movement.c:2008) : frees
 *  all OBJ palette slots + reserves [0, OBJ_PALSLOT_COUNT) for the object events (fixed
 *  slots). AllocSpritePalette (weather, field effects) then only allocates in [12,16).
 *  To call at map load BEFORE the object events spawn. */
export function FreeAndReserveObjectSpritePalettes(): void {
  FreeAllSpritePalettes();
  setReservedSpritePaletteCount(OBJ_PALSLOT_COUNT);
}

/** 1:1 decomp `PatchObjectPalette(reflTag, slot)` on the reflection side : patches the preloaded
 *  reflection .pal into its reserved FIXED OBJ slot (gReflectionEffectPaletteMap[mainSlot]) via
 *  PatchObjectEventPalette. Replaces the old dynamic alloc [12,16) (Change C — `_loadReflectionPaletteByTag` debt settled). */
export function _patchReflectionPaletteToSlot(reflTag: number, slot: number): void {
  if (!reflTag || reflTag === OBJ_EVENT_PAL_TAG_NONE) return;
  const data = _reflectionPalData.get(reflTag);
  if (data) PatchObjectEventPalette(data, slot, reflTag);
}

/** 1:1 decomp `LoadPlayerObjectReflectionPalette(tag, slot)` (event_object_movement.c:2073).
 *  PUBLIC. Looks up the player's tinted reflection tag (gender-correct : brendan/may_reflection)
 *  in `sPlayerReflectionPaletteSets` and patches it into the FIXED reflection slot `slot`. */
export function LoadPlayerObjectReflectionPalette(tag: number, slot: number): void {
  let reflTag = 0;
  for (const [t, rt] of sPlayerReflectionPaletteSets) if (t === tag) { reflTag = rt; break; }
  _patchReflectionPaletteToSlot(reflTag, slot);
}

/** 1:1 decomp `LoadSpecialObjectReflectionPalette(tag, slot)` (event_object_movement.c:2088).
 *  PUBLIC. Same for the special objects (`sSpecialObjectReflectionPaletteSets` ; some
 *  reflect their own palette = no tint) → patches the FIXED reflection slot `slot`. */
export function LoadSpecialObjectReflectionPalette(tag: number, slot: number): void {
  let reflTag = 0;
  for (const [t, rt] of sSpecialObjectReflectionPaletteSets) if (t === tag) { reflTag = rt; break; }
  _patchReflectionPaletteToSlot(reflTag, slot);
}

// ─── Reflection distortion = little waves (1:1 CreateReflectionEffectSprites) ────
// event_object_movement.c:1207 `CreateReflectionEffectSprites` creates 2 INVISIBLE sprites
// (FLDEFFOBJ_REFLECTION_DISTORTION) whose affine-anims continuously drive OAM matrices
// 0 and 1. WATER reflections (!stillReflection) switch to affineMode NORMAL + matrixNum
// 0/1 (UpdateObjectReflectionSprite) → they are transformed by these animated matrices =
// the horizontal ripple ("little waves"). We port a FOCUSED affine-anim engine
// for these 2 matrices (1:1 replica of ContinueAffineAnim/AffineAnimDelay/AffineAnimCmd_frame/
// _jump + ApplyAffineAnimFrame{Absolute,RelativeAndUpdateMatrix}, sprite.c:1067-1342) that
// writes gba.affineParams[0]/[1] via ObjAffineSet. Data : sAffineAnims_ReflectionDistortion
// (field_effect_objects.h:849-881).

type _ReflDistortFrame = { xScale: number; yScale: number; rotation: number; duration: number };
type _ReflDistortCmd = _ReflDistortFrame | { jump: number };
// Signed values (0xFF00=-256, 0xFFFF=-1, 0x100=256, 0x1=1). cmd0 = ABSOLUTE (base
// vflip / hflip+vflip via 180° rotation), then xScale oscillation ±4 (= the wobble), JUMP(1).
const _sAffineAnims_ReflectionDistortion: _ReflDistortCmd[][] = [
  [ // matrix 0 (no hflip → vflip only)
    { xScale: -256, yScale: 256, rotation: -128, duration: 0 },
    { xScale: 1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { xScale: -1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { xScale: -1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { xScale: 1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { jump: 1 },
  ],
  [ // matrix 1 (hflip + vflip)
    { xScale: 256, yScale: 256, rotation: -128, duration: 0 },
    { xScale: -1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { xScale: 1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { xScale: 1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { xScale: -1, yScale: 0, rotation: 0, duration: 4 },
    { xScale: 0, yScale: 0, rotation: 0, duration: 8 },
    { jump: 1 },
  ],
];
interface _ReflDistortState { animCmdIndex: number; delayCounter: number; xScale: number; yScale: number; rotation: number; }
const _reflDistortState: _ReflDistortState[] = [
  { animCmdIndex: 0, delayCounter: 0, xScale: 0x100, yScale: 0x100, rotation: 0 },
  { animCmdIndex: 0, delayCounter: 0, xScale: 0x100, yScale: 0x100, rotation: 0 },
];
let _reflDistortInited = false;

const _s16 = (v: number): number => (v << 16) >> 16;
/** 1:1 decomp `ConvertScaleParam` (sprite.c:1316) : SAFE_DIV(0x10000, scale). */
function _convertScaleParam(scale: number): number {
  return scale === 0 ? 0 : _s16((0x10000 / scale) | 0);
}
/** 1:1 decomp `ApplyAffineAnimFrameAbsolute` (sprite.c:1282). */
function _reflDistortApplyAbsolute(m: number, f: _ReflDistortFrame): void {
  const st = _reflDistortState[m];
  st.xScale = _s16(f.xScale);
  st.yScale = _s16(f.yScale);
  st.rotation = _s16(f.rotation) << 8;
}
/** 1:1 decomp `ApplyAffineAnimFrameRelativeAndUpdateMatrix` (sprite.c:1302) : accumulates
 *  scale/rotation, computes the matrix via ObjAffineSet, writes it into gba.affineParams[m]. */
function _reflDistortApplyRelative(rt: DecompRuntime, m: number, f: _ReflDistortFrame): void {
  const st = _reflDistortState[m];
  st.xScale = _s16(st.xScale + f.xScale);
  st.yScale = _s16(st.yScale + f.yScale);
  st.rotation = (st.rotation + (f.rotation << 8)) & ~0xFF;
  const matrix = { pa: 0, pb: 0, pc: 0, pd: 0 };
  ObjAffineSet({ xScale: _convertScaleParam(st.xScale), yScale: _convertScaleParam(st.yScale), rotation: st.rotation }, [matrix], 1, 2);
  SetOamMatrix(rt.gba, m, matrix.pa, matrix.pb, matrix.pc, matrix.pd);
}
const _DUMMY_FRAME: _ReflDistortFrame = { xScale: 0, yScale: 0, rotation: 0, duration: 0 };
/** 1:1 decomp `ApplyAffineAnimFrame` (sprite.c:1330) — returns the new delayCounter
 *  (= frameCmd.duration decremented if > 0, like the decomp mutation consumed afterwards). */
function _reflDistortApplyFrame(rt: DecompRuntime, m: number, f: _ReflDistortFrame): number {
  if (f.duration > 0) {
    _reflDistortApplyRelative(rt, m, f);
    return f.duration - 1;
  }
  _reflDistortApplyAbsolute(m, f);
  _reflDistortApplyRelative(rt, m, _DUMMY_FRAME);
  return 0;
}
/** 1:1 decomp `ContinueAffineAnim` (sprite.c:1084) for matrix m (FRAME + JUMP only). */
function _reflDistortTick(rt: DecompRuntime, m: number): void {
  const st = _reflDistortState[m];
  const anim = _sAffineAnims_ReflectionDistortion[m];
  if (st.delayCounter) {
    // AffineAnimDelay : decrements then applies the deltas of the current FRAME.
    st.delayCounter--;
    const cur = anim[st.animCmdIndex];
    if (!('jump' in cur)) _reflDistortApplyRelative(rt, m, cur);
  } else {
    st.animCmdIndex++;
    let cmd = anim[st.animCmdIndex];
    if ('jump' in cmd) {            // AffineAnimCmd_jump
      st.animCmdIndex = cmd.jump;
      cmd = anim[st.animCmdIndex];
    }
    if (!('jump' in cmd)) st.delayCounter = _reflDistortApplyFrame(rt, m, cmd);
  }
}

/** 1:1 decomp `CreateReflectionEffectSprites` (event_object_movement.c:1207). Starts the 2
 *  affine-anims (matrices 0/1) at their base frame. Called at map init (ResetObjectEvents). */
export function InitReflectionDistortion(rt: DecompRuntime): void {
  for (let m = 0; m < 2; m++) {
    _reflDistortState[m] = { animCmdIndex: 0, delayCounter: 0, xScale: 0x100, yScale: 0x100, rotation: 0 };
    const cmd0 = _sAffineAnims_ReflectionDistortion[m][0];
    // BeginAffineAnim : process cmd0 (ABSOLUTE, duration 0).
    if (!('jump' in cmd0)) _reflDistortState[m].delayCounter = _reflDistortApplyFrame(rt, m, cmd0);
  }
  _reserveReflectionMatrices();  // net 1:1 : the decomp's 2 reflection sprites hold matrices 0/1.
  _reflDistortInited = true;
}

/** 🩸 RESERVATION of matrices 0/1 in gOamMatrixAllocBitmap (engine fix 2026-06-29).
 *  In the decomp, `CreateReflectionEffectSprites` creates 2 REAL sprites that call
 *  `InitSpriteAffineAnim` → `AllocOamMatrix()` → their slots (0 and 1, allocated at map init)
 *  are MARKED in the alloc bitmap → any later `AllocOamMatrix` SKIPS them. Our
 *  focused engine (`_reflDistortTick`) writes slots 0/1 DIRECTLY without going through
 *  AllocOamMatrix → the allocator thought they were FREE → an affine sprite (e.g. the circle in
 *  starter_choose) got slot 1 and was overwritten by the reflection ripple (= ±1px jitter
 *  "the circle stretches left/right"). So we reserve the 2 slots HERE (idempotent, per
 *  frame → survives a ResetAffineAnimData that would reset the bitmap to 0 while the
 *  reflections are running) = the net effect of the decomp's 2 reflection sprites holding these matrices. */
function _reserveReflectionMatrices(): void {
  const g = globalThis as Record<string, unknown>;
  g.gOamMatrixAllocBitmap = (((g.gOamMatrixAllocBitmap as number) ?? 0) | 0b11) >>> 0;
}

/** Per-frame tick of the 2 distortion matrices. To call in the overworld loop BEFORE the
 *  rendering (the water reflections read gba.affineParams[0]/[1] via their affineParamIndex). */
export function UpdateReflectionDistortionMatrices(rt: DecompRuntime): void {
  if (!_reflDistortInited) InitReflectionDistortion(rt);
  _reserveReflectionMatrices();  // net 1:1 : matrices 0/1 owned by the reflections.
  _reflDistortTick(rt, 0);
  _reflDistortTick(rt, 1);
}

// ─── Reflections : SetUpReflection + GetReflectionVerticalOffset + UpdateObjectReflectionSprite
//   RELOCATED to the mirror game/field_effect_helpers.ts (field_effect_helpers.c:47-163).
//   SetUpReflection is imported (cf. top of the file) and called by the GroundEffect_
//   Water/IceReflection spine below. The PALETTE functions (LoadObjectReflectionPalette + sets)
//   + the affine distortion stay here for now (step 2 of the relocation). ──

// ─── DoRippleFieldEffect (1:1 event_object_movement.c:8779) ────────────────────
function DoRippleFieldEffect(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (!sprite) return;
  const h = _getGfxMeta(npc.graphicsId).height;
  // 1:1 decomp : args[0/1] = sprite->x, sprite->y + h/2 - 2 (the object's WORLD coords,
  // overworld sprites are world-positioned). Our NPCs are SCREEN-positioned (coordOffset
  // Enabled=false) → convert screen→world (remove gSpriteCoordOffset) so that the ripple
  // (coordOffsetEnabled=TRUE) lands in the right place and then follows the camera.
  const offX = sprite.coordOffsetEnabled ? 0 : rt.gSpriteCoordOffsetX;
  const offY = sprite.coordOffsetEnabled ? 0 : rt.gSpriteCoordOffsetY;
  gFieldEffectArguments[0] = sprite.x - offX;
  gFieldEffectArguments[1] = (sprite.y - offY) + (h >> 1) - 2;
  gFieldEffectArguments[2] = 151;  // subpriority
  gFieldEffectArguments[3] = 3;    // priority
  FieldEffectStart(FLDEFF_RIPPLE);
}

// ─── GroundEffect_* (1:1 event_object_movement.c:7802-8020) ────────────────────
function GroundEffect_SpawnOnTallGrass(npc: ObjectEvent, _sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = 2; // priority
  gFieldEffectArguments[4] = (npc.localId << 8) | npc.mapNum;
  gFieldEffectArguments[5] = npc.mapGroup;
  gFieldEffectArguments[6] = _currentMapLocationArg();
  gFieldEffectArguments[7] = 1; // skip to end of anim (spawn = static)
  FieldEffectStart(FLDEFF_TALL_GRASS);
}

function GroundEffect_StepOnTallGrass(npc: ObjectEvent, _sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = 2;
  gFieldEffectArguments[4] = (npc.localId << 8) | npc.mapNum;
  gFieldEffectArguments[5] = npc.mapGroup;
  gFieldEffectArguments[6] = _currentMapLocationArg();
  gFieldEffectArguments[7] = 0; // don't skip (step = rustle)
  FieldEffectStart(FLDEFF_TALL_GRASS);
}

function GroundEffect_SpawnOnLongGrass(npc: ObjectEvent, _sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = 2;
  gFieldEffectArguments[4] = (npc.localId << 8) | npc.mapNum;
  gFieldEffectArguments[5] = npc.mapGroup;
  gFieldEffectArguments[6] = _currentMapLocationArg();
  gFieldEffectArguments[7] = 1;
  FieldEffectStart(FLDEFF_LONG_GRASS);
}

function GroundEffect_StepOnLongGrass(npc: ObjectEvent, _sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = 2;
  gFieldEffectArguments[4] = (npc.localId << 8) | npc.mapNum;
  gFieldEffectArguments[5] = npc.mapGroup;
  gFieldEffectArguments[6] = _currentMapLocationArg();
  gFieldEffectArguments[7] = 0;
  FieldEffectStart(FLDEFF_LONG_GRASS);
}

function GroundEffect_WaterReflection(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  SetUpReflection(rt, npc, sprite, false);
}
function GroundEffect_IceReflection(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  SetUpReflection(rt, npc, sprite, true);
}

function GroundEffect_FlowingWater(npc: ObjectEvent): void {
  StartFieldEffectForObjectEvent(FLDEFF_FEET_IN_FLOWING_WATER, npc);
}

// 1:1 decomp `sGroundEffectTracksFuncs[]` (event_object_movement.c:7869).
const sGroundEffectTracksFuncs: ((npc: ObjectEvent, sprite: DecompSprite | undefined, isDeepSand: boolean) => void)[] = [];

function GroundEffect_SandTracks(npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  const tracks = _getGfxMeta(npc.graphicsId).tracks;
  sGroundEffectTracksFuncs[tracks]?.(npc, sprite, false);
}
function GroundEffect_DeepSandTracks(npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  const tracks = _getGfxMeta(npc.graphicsId).tracks;
  sGroundEffectTracksFuncs[tracks]?.(npc, sprite, true);
}

function DoTracksGroundEffect_None(_npc: ObjectEvent, _sprite: DecompSprite | undefined, _isDeepSand: boolean): void {
}
function DoTracksGroundEffect_Footprints(npc: ObjectEvent, _sprite: DecompSprite | undefined, isDeepSand: boolean): void {
  const sandFootprints = [FLDEFF_SAND_FOOTPRINTS, FLDEFF_DEEP_SAND_FOOTPRINTS];
  gFieldEffectArguments[0] = npc.previousCoordsX;
  gFieldEffectArguments[1] = npc.previousCoordsY;
  gFieldEffectArguments[2] = 149;
  gFieldEffectArguments[3] = 2;
  gFieldEffectArguments[4] = npc.facingDirection;
  FieldEffectStart(sandFootprints[isDeepSand ? 1 : 0]);
}
function DoTracksGroundEffect_BikeTireTracks(npc: ObjectEvent, _sprite: DecompSprite | undefined, _isDeepSand: boolean): void {
  // 1:1 decomp : track shape according to the transition (prevMoveDir → faceDir).
  const bikeTireTracks_Transitions = [
    [1, 2, 7, 8],
    [1, 2, 6, 5],
    [5, 8, 3, 4],
    [6, 7, 3, 4],
  ];
  if (npc.currentCoordsX !== npc.previousCoordsX || npc.currentCoordsY !== npc.previousCoordsY) {
    const row = bikeTireTracks_Transitions[npc.previousMovementDirection];
    gFieldEffectArguments[0] = npc.previousCoordsX;
    gFieldEffectArguments[1] = npc.previousCoordsY;
    gFieldEffectArguments[2] = 149;
    gFieldEffectArguments[3] = 2;
    gFieldEffectArguments[4] = row ? (row[npc.facingDirection - 5] ?? 0) : 0;
    FieldEffectStart(FLDEFF_BIKE_TIRE_TRACKS);
  }
}
sGroundEffectTracksFuncs[TRACKS_NONE]      = DoTracksGroundEffect_None;
sGroundEffectTracksFuncs[TRACKS_FOOT]      = DoTracksGroundEffect_Footprints;
sGroundEffectTracksFuncs[TRACKS_BIKE_TIRE] = DoTracksGroundEffect_BikeTireTracks;

function GroundEffect_Ripple(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  DoRippleFieldEffect(rt, npc, sprite);
}
function GroundEffect_StepOnPuddle(npc: ObjectEvent): void {
  StartFieldEffectForObjectEvent(FLDEFF_SPLASH, npc);
}
function GroundEffect_SandHeap(npc: ObjectEvent): void {
  StartFieldEffectForObjectEvent(FLDEFF_SAND_PILE, npc);
}

function GroundEffect_JumpOnTallGrass(npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = 2;
  FieldEffectStart(FLDEFF_JUMP_TALL_GRASS);
  // 1:1 decomp : if there is no tall-grass overlay already active on the tile, we spawn one.
  // FindTallGrassFieldEffectSpriteId not ported (our SpawnTallGrassEffect already
  // deduplicates per tile) → we launch the static spawn, which no-ops if duplicate.
  GroundEffect_SpawnOnTallGrass(npc, sprite);
}
function GroundEffect_JumpOnLongGrass(npc: ObjectEvent): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = 2;
  FieldEffectStart(FLDEFF_JUMP_LONG_GRASS);
}
function GroundEffect_JumpOnShallowWater(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = _oamPriority(rt, sprite);
  FieldEffectStart(FLDEFF_JUMP_SMALL_SPLASH);
}
function GroundEffect_JumpOnWater(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = _oamPriority(rt, sprite);
  FieldEffectStart(FLDEFF_JUMP_BIG_SPLASH);
}
function GroundEffect_JumpLandingDust(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  gFieldEffectArguments[2] = npc.previousElevation;
  gFieldEffectArguments[3] = _oamPriority(rt, sprite);
  FieldEffectStart(FLDEFF_DUST);
}
function GroundEffect_ShortGrass(npc: ObjectEvent): void {
  StartFieldEffectForObjectEvent(FLDEFF_SHORT_GRASS, npc);
}
function GroundEffect_HotSprings(npc: ObjectEvent): void {
  StartFieldEffectForObjectEvent(FLDEFF_HOT_SPRINGS_WATER, npc);
}
function GroundEffect_Seaweed(npc: ObjectEvent): void {
  gFieldEffectArguments[0] = npc.currentCoordsX;
  gFieldEffectArguments[1] = npc.currentCoordsY;
  FieldEffectStart(FLDEFF_BUBBLES);
}

// 1:1 decomp `sGroundEffectFuncs[]` (event_object_movement.c:8023). Indexed by the
// flag bit. Unified signature (rt, npc, sprite) ; the wrappers ignore what
// they don't need.
const sGroundEffectFuncs: ((rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined) => void)[] = [
  (_rt, npc, sprite) => GroundEffect_SpawnOnTallGrass(npc, sprite),   // TALL_GRASS_ON_SPAWN
  (_rt, npc, sprite) => GroundEffect_StepOnTallGrass(npc, sprite),    // TALL_GRASS_ON_MOVE
  (_rt, npc, sprite) => GroundEffect_SpawnOnLongGrass(npc, sprite),   // LONG_GRASS_ON_SPAWN
  (_rt, npc, sprite) => GroundEffect_StepOnLongGrass(npc, sprite),    // LONG_GRASS_ON_MOVE
  (rt, npc, sprite) => GroundEffect_WaterReflection(rt, npc, sprite), // WATER_REFLECTION
  (rt, npc, sprite) => GroundEffect_IceReflection(rt, npc, sprite),   // ICE_REFLECTION
  (_rt, npc) => GroundEffect_FlowingWater(npc),                       // SHALLOW_FLOWING_WATER
  (_rt, npc, sprite) => GroundEffect_SandTracks(npc, sprite),         // SAND
  (_rt, npc, sprite) => GroundEffect_DeepSandTracks(npc, sprite),     // DEEP_SAND
  (rt, npc, sprite) => GroundEffect_Ripple(rt, npc, sprite),          // RIPPLES
  (_rt, npc) => GroundEffect_StepOnPuddle(npc),                       // PUDDLE
  (_rt, npc) => GroundEffect_SandHeap(npc),                           // SAND_PILE
  (_rt, npc, sprite) => GroundEffect_JumpOnTallGrass(npc, sprite),    // LAND_IN_TALL_GRASS
  (_rt, npc) => GroundEffect_JumpOnLongGrass(npc),                    // LAND_IN_LONG_GRASS
  (rt, npc, sprite) => GroundEffect_JumpOnShallowWater(rt, npc, sprite), // LAND_IN_SHALLOW_WATER
  (rt, npc, sprite) => GroundEffect_JumpOnWater(rt, npc, sprite),     // LAND_IN_DEEP_WATER
  (rt, npc, sprite) => GroundEffect_JumpLandingDust(rt, npc, sprite), // LAND_ON_NORMAL_GROUND
  (_rt, npc) => GroundEffect_ShortGrass(npc),                         // SHORT_GRASS
  (_rt, npc) => GroundEffect_HotSprings(npc),                         // HOT_SPRINGS
  (_rt, npc) => GroundEffect_Seaweed(npc),                            // SEAWEED
];

function DoFlaggedGroundEffects(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined, flags: number): void {
  // 1:1 decomp : ObjectEventIsFarawayIslandMew guard not ported (Faraway Island =
  // step dependency, always false here) → no early return.
  for (let i = 0; i < sGroundEffectFuncs.length; i++, flags >>= 1) {
    if (flags & 1) sGroundEffectFuncs[i](rt, npc, sprite);
  }
}

function filters_out_some_ground_effects(npc: ObjectEvent, flags: number): number {
  if (npc.disableCoveringGroundEffects) {
    npc.inShortGrass = false;
    npc.inSandPile = false;
    npc.inShallowFlowingWater = false;
    npc.inHotSprings = false;
    flags &= ~(GROUND_EFFECT_FLAG_HOT_SPRINGS
             | GROUND_EFFECT_FLAG_SHORT_GRASS
             | GROUND_EFFECT_FLAG_SAND_PILE
             | GROUND_EFFECT_FLAG_SHALLOW_FLOWING_WATER
             | GROUND_EFFECT_FLAG_TALL_GRASS_ON_MOVE);
  }
  return flags;
}

function FilterOutStepOnPuddleGroundEffectIfJumping(npc: ObjectEvent, flags: number): number {
  if (npc.landingJump) flags &= ~GROUND_EFFECT_FLAG_PUDDLE;
  return flags;
}

/** 1:1 decomp `DoGroundEffects_OnSpawn` (event_object_movement.c:8080). */
export function DoGroundEffects_OnSpawn(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (npc.triggerGroundEffectsOnMove) {
    UpdateObjectEventElevationAndPriority(rt, npc, sprite);
    const flags = GetAllGroundEffectFlags_OnSpawn(npc);
    SetObjectEventSpriteOamTableForLongGrass(npc, sprite);
    DoFlaggedGroundEffects(rt, npc, sprite, flags);
    npc.triggerGroundEffectsOnMove = false;
    npc.disableCoveringGroundEffects = false;
  }
}

/** 1:1 decomp `DoGroundEffects_OnBeginStep` (event_object_movement.c:8100). */
export function DoGroundEffects_OnBeginStep(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (npc.triggerGroundEffectsOnMove) {
    UpdateObjectEventElevationAndPriority(rt, npc, sprite);
    let flags = GetAllGroundEffectFlags_OnBeginStep(npc);
    SetObjectEventSpriteOamTableForLongGrass(npc, sprite);
    flags = filters_out_some_ground_effects(npc, flags);
    DoFlaggedGroundEffects(rt, npc, sprite, flags);
    npc.triggerGroundEffectsOnMove = false;
    npc.disableCoveringGroundEffects = false;
  }
}

/** 1:1 decomp `DoGroundEffects_OnFinishStep` (event_object_movement.c:8121). */
export function DoGroundEffects_OnFinishStep(rt: DecompRuntime, npc: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (npc.triggerGroundEffectsOnStop) {
    UpdateObjectEventElevationAndPriority(rt, npc, sprite);
    let flags = GetAllGroundEffectFlags_OnFinishStep(npc);
    SetObjectEventSpriteOamTableForLongGrass(npc, sprite);
    flags = FilterOutStepOnPuddleGroundEffectIfJumping(npc, flags);
    DoFlaggedGroundEffects(rt, npc, sprite, flags);
    npc.triggerGroundEffectsOnStop = false;
    npc.landingJump = false;
  }
}

/** STRICT 1:1 decomp `TryEnableObjectEventAnim(objectEvent, sprite)`
 *  (event_object_movement.c:7335) : when `enableAnim` is set (e.g.
 *  `Fishing_GetRodOut` → fishing, some field moves), UNPAUSES the sprite anim +
 *  consumes the flag. WITHOUT this call, the special anim (fishing : take-out/put-away
 *  rod) stays `animPaused=TRUE` → `AnimateSprite` NEVER advances it → `animEnded`
 *  never set → zombie `Task_Fishing` stuck at `Fishing_PutRodAway` + field
 *  controls locked forever (= fishing rod regression). */
function TryEnableObjectEventAnim(objectEvent: ObjectEvent, sprite: DecompSprite | undefined): void {
  if (objectEvent.enableAnim && sprite) {
    sprite.animPaused = false;
    objectEvent.disableAnim = false;
    objectEvent.enableAnim = false;
  }
}

/** Tick each NPC according to its movementType. To call every frame. */
export function TickObjectEventMovements(rt: DecompRuntime): void {
  for (const npc of gObjectEvents) {
    if (!npc.active) continue;

    // STRICT 1:1 decomp `UpdateObjectEventCurrentMovement`
    // (event_object_movement.c:4929-4944) :
    //   DoGroundEffects_OnSpawn(objectEvent, sprite);
    //   TryEnableObjectEventAnim(objectEvent, sprite);
    //   if (ObjectEventIsHeldMovementActive(objectEvent))
    //       ObjectEventExecHeldMovementAction(objectEvent, sprite);
    //   else if (!objectEvent->frozen)
    //       while (callback(objectEvent, sprite));
    //   DoGroundEffects_OnBeginStep(objectEvent, sprite);
    //   DoGroundEffects_OnFinishStep(objectEvent, sprite);
    //   ...
    //
    // The `heldMovementActive` check is CRUCIAL : if scrcmd `faceplayer`,
    // `applymovement` etc. set heldMovementActive=TRUE via ObjectEventSetHeldMovement,
    // we exec that held movement INSTEAD OF the MovementType callback. Without this
    // dispatch, faceplayer on WANDER/LOOK NPCs does NOT turn visually
    // (= user G15 bug "outdoor NPCs don't turn around").
    //
    // GROUND EFFECTS : the player slot (isPlayer) NOW goes through the 1:1 spine
    // like the decomp (the player object event slot 0 goes through the same DoGroundEffects).
    // This gives it reflection / tall grass / ripples / shallow water / etc. via the
    // generic path. The player sets `triggerGroundEffectsOnMove` at step start
    // (player-avatar.ts PlayerStep) + maintains currentCoords/metatileBehavior → the spine
    // consumes it correctly. The ad-hoc tall-grass of player-avatar was REMOVED (the spine
    // does it). ONLY the jump landing dust stays ad-hoc in player-avatar : its decomp
    // trigger (`landingJump`) is not set by our bespoke jump → GetGroundEffectFlags_
    // JumpLanding does not fire for the player (no double).
    // The player has its visual sprite on gPlayerAvatar.spriteId (the slot has spriteId=-1) ;
    // the NPCs on npc.spriteId. ObjectEventUpdateSubpriority (1:1) runs for ALL.
    const sprite = npc.isPlayer
      ? (gPlayerAvatar.spriteId >= 0 ? rt.gSprites[gPlayerAvatar.spriteId] : undefined)
      : (npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : undefined);
    DoGroundEffects_OnSpawn(rt, npc, sprite);
    // 1:1 decomp UpdateObjectEventCurrentMovement (event_object_movement.c:4932) :
    // TryEnableObjectEventAnim right after DoGroundEffects_OnSpawn. Unpauses the special
    // anims (fishing) set via enableAnim. FIX for the fishing rod regression.
    TryEnableObjectEventAnim(npc, sprite);

    if (ObjectEventIsHeldMovementActive(npc)) {
      _execHeldMovementAction(rt, npc);
    } else if (!npc.frozen) {
      // Frozen NPCs (= in interaction, without an active heldMovement) skip their state machine,
      // but 1:1 decomp the DoGroundEffects still run (no-op if the triggers
      // are not set).
      const handler = MOVEMENT_HANDLERS[npc.movementType];
      if (handler) {
        if (handler.tick === 'look') {
          tickLookAround(rt, npc, handler.dirs);
        } else {
          tickWanderAround(rt, npc, handler.dirs);
        }
      } else {
        // Try special handlers (= ROTATE, WALK_*_AND_*, WALK_IN_PLACE_*, INVISIBLE).
        dispatchSpecialMovement(rt, npc);
        // Documented unsupported movement types : BERRY_TREE_GROWTH,
        // TREE/MOUNTAIN/SAND_DISGUISE, COPY_PLAYER_* (= subsystem-locked).
      }
    }

    DoGroundEffects_OnBeginStep(rt, npc, sprite);
    DoGroundEffects_OnFinishStep(rt, npc, sprite);
    // 1:1 decomp `UpdateObjectEventCurrentMovement` (event_object_movement.c:4943) :
    // ObjectEventUpdateSubpriority — sets the Y-based subpriority, for ALL object events
    // including the player (otherwise the avatar stays at 255 → the bump grass wraps badly).
    ObjectEventUpdateSubpriority(rt, npc, sprite);
  }
}

// ─── G15 — 1:1 STRICT heldMovement system (= ObjectEventExecHeldMovementAction) ──
//
// Decomp source : event_object_movement.c + data/object_events/movement_action_func_tables.h
//
// 1:1 decomp dispatch table `gMovementActionFuncs[]` (= 256 entries for
// each MOVEMENT_ACTION_X). Each entry is a Step0/1/2 callback.
// Critical actions ported (FACE_X, WALK_X, etc.) ; the others = no-op stubs
// that return done immediately (debt to port over the steps).

import {
  MOVEMENT_ACTION_FACE_DOWN, MOVEMENT_ACTION_FACE_UP,
  MOVEMENT_ACTION_FACE_LEFT, MOVEMENT_ACTION_FACE_RIGHT,
  MOVEMENT_ACTION_DELAY_1, MOVEMENT_ACTION_DELAY_2,
  MOVEMENT_ACTION_DELAY_4, MOVEMENT_ACTION_DELAY_8,
  MOVEMENT_ACTION_DELAY_16,
  MOVEMENT_ACTION_WALK_NORMAL_DOWN, MOVEMENT_ACTION_WALK_NORMAL_UP,
  MOVEMENT_ACTION_WALK_NORMAL_LEFT, MOVEMENT_ACTION_WALK_NORMAL_RIGHT,
  MOVEMENT_ACTION_WALK_SLOW_DOWN, MOVEMENT_ACTION_WALK_SLOW_UP,
  MOVEMENT_ACTION_WALK_SLOW_LEFT, MOVEMENT_ACTION_WALK_SLOW_RIGHT,
  MOVEMENT_ACTION_WALK_FAST_DOWN, MOVEMENT_ACTION_WALK_FAST_UP,
  MOVEMENT_ACTION_WALK_FAST_LEFT, MOVEMENT_ACTION_WALK_FAST_RIGHT,
  MOVEMENT_ACTION_WALK_FASTER_DOWN, MOVEMENT_ACTION_WALK_FASTER_UP,
  MOVEMENT_ACTION_WALK_FASTER_LEFT, MOVEMENT_ACTION_WALK_FASTER_RIGHT,
  MOVEMENT_ACTION_LOCK_FACING_DIRECTION, MOVEMENT_ACTION_UNLOCK_FACING_DIRECTION,
  MOVEMENT_ACTION_SET_INVISIBLE, MOVEMENT_ACTION_SET_VISIBLE,
  MOVEMENT_ACTION_ENABLE_JUMP_LANDING_GROUND_EFFECT,
  MOVEMENT_ACTION_DISABLE_JUMP_LANDING_GROUND_EFFECT,
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_DOWN, MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_UP,
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_LEFT, MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_RIGHT,
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_DOWN, MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_UP,
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_LEFT, MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_RIGHT,
  MOVEMENT_ACTION_WALK_IN_PLACE_FAST_DOWN, MOVEMENT_ACTION_WALK_IN_PLACE_FAST_UP,
  MOVEMENT_ACTION_WALK_IN_PLACE_FAST_LEFT, MOVEMENT_ACTION_WALK_IN_PLACE_FAST_RIGHT,
  MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_DOWN, MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_UP,
  MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_LEFT, MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_RIGHT,
  MOVEMENT_ACTION_SET_FIXED_PRIORITY, MOVEMENT_ACTION_CLEAR_FIXED_PRIORITY,
  MOVEMENT_ACTION_START_ANIM_IN_DIRECTION,
  MOVEMENT_ACTION_RIDE_WATER_CURRENT_DOWN, MOVEMENT_ACTION_RIDE_WATER_CURRENT_UP,
  MOVEMENT_ACTION_RIDE_WATER_CURRENT_LEFT, MOVEMENT_ACTION_RIDE_WATER_CURRENT_RIGHT,
  MOVEMENT_ACTION_SLIDE_DOWN, MOVEMENT_ACTION_SLIDE_UP,
  MOVEMENT_ACTION_SLIDE_LEFT, MOVEMENT_ACTION_SLIDE_RIGHT,
  MOVEMENT_ACTION_PLAYER_RUN_DOWN, MOVEMENT_ACTION_PLAYER_RUN_UP,
  MOVEMENT_ACTION_PLAYER_RUN_LEFT, MOVEMENT_ACTION_PLAYER_RUN_RIGHT,
  MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_UP_LEFT, MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_UP_RIGHT,
  MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_DOWN_LEFT, MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_DOWN_RIGHT,
  MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_UP_LEFT, MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_UP_RIGHT,
  MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_DOWN_LEFT, MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_DOWN_RIGHT,
  MOVEMENT_ACTION_DISABLE_ANIMATION, MOVEMENT_ACTION_RESTORE_ANIMATION,
  MOVEMENT_ACTION_HIDE_REFLECTION, MOVEMENT_ACTION_SHOW_REFLECTION,
  MOVEMENT_ACTION_FACE_ORIGINAL_DIRECTION,
  MOVEMENT_ACTION_FACE_PLAYER, MOVEMENT_ACTION_FACE_AWAY_PLAYER,
  MOVEMENT_ACTION_EMOTE_EXCLAMATION_MARK, MOVEMENT_ACTION_EMOTE_QUESTION_MARK,
  MOVEMENT_ACTION_EMOTE_HEART,
  MOVEMENT_ACTION_NURSE_JOY_BOW_DOWN,
  MOVEMENT_ACTION_ROCK_SMASH_BREAK, MOVEMENT_ACTION_CUT_TREE,
  MOVEMENT_ACTION_JUMP_DOWN, MOVEMENT_ACTION_JUMP_UP,
  MOVEMENT_ACTION_JUMP_LEFT, MOVEMENT_ACTION_JUMP_RIGHT,
  MOVEMENT_ACTION_JUMP_2_DOWN, MOVEMENT_ACTION_JUMP_2_UP,
  MOVEMENT_ACTION_JUMP_2_LEFT, MOVEMENT_ACTION_JUMP_2_RIGHT,
  MOVEMENT_ACTION_JUMP_IN_PLACE_DOWN, MOVEMENT_ACTION_JUMP_IN_PLACE_UP,
  MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT, MOVEMENT_ACTION_JUMP_IN_PLACE_RIGHT,
  MOVEMENT_ACTION_JUMP_SPECIAL_DOWN, MOVEMENT_ACTION_JUMP_SPECIAL_UP,
  MOVEMENT_ACTION_JUMP_SPECIAL_LEFT, MOVEMENT_ACTION_JUMP_SPECIAL_RIGHT,
  MOVEMENT_ACTION_JUMP_IN_PLACE_DOWN_UP, MOVEMENT_ACTION_JUMP_IN_PLACE_UP_DOWN,
  MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT_RIGHT, MOVEMENT_ACTION_JUMP_IN_PLACE_RIGHT_LEFT,
  MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_FACE_UP,
  MOVEMENT_ACTION_ACRO_WHEELIE_FACE_LEFT, MOVEMENT_ACTION_ACRO_WHEELIE_FACE_RIGHT,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_DOWN, MOVEMENT_ACTION_ACRO_POP_WHEELIE_UP,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_LEFT, MOVEMENT_ACTION_ACRO_POP_WHEELIE_RIGHT,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_DOWN, MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_UP,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_LEFT, MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_RIGHT,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_UP,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_LEFT, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_RIGHT,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_UP,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_LEFT, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_RIGHT,
  MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_UP,
  MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_LEFT, MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_RIGHT,
  MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_UP,
  MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_LEFT, MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_RIGHT,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_DOWN, MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_UP,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_LEFT, MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_RIGHT,
  MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_UP,
  MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_LEFT, MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_RIGHT,
  MOVEMENT_ACTION_INIT_AFFINE_ANIM, MOVEMENT_ACTION_CLEAR_AFFINE_ANIM,
  MOVEMENT_ACTION_LEVITATE, MOVEMENT_ACTION_STOP_LEVITATE,
  MOVEMENT_ACTION_STOP_LEVITATE_AT_TOP, MOVEMENT_ACTION_FIGURE_8,
  MOVEMENT_ACTION_WALK_DOWN_START_AFFINE, MOVEMENT_ACTION_WALK_DOWN_AFFINE,
  MOVEMENT_ACTION_REVEAL_TRAINER,
  MOVEMENT_ACTION_WALK_LEFT_AFFINE, MOVEMENT_ACTION_WALK_RIGHT_AFFINE,
  MOVEMENT_ACTION_FLY_UP, MOVEMENT_ACTION_FLY_DOWN,
  MOVEMENT_ACTION_LOCK_ANIM, MOVEMENT_ACTION_UNLOCK_ANIM,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_DOWN, MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_UP,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_LEFT, MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_RIGHT,
} from '../include/constants/event_object_movement';

/** 1:1 decomp `FaceDirection` (event_object_movement.c:5048-5057) :
 *    SetObjectEventDirection(objectEvent, direction);
 *    if (!objectEvent->inanimate) {
 *        StartSpriteAnim(sprite, GetFaceDirectionAnimNum(direction));
 *    } */
function _FaceDirection(rt: DecompRuntime, npc: ObjectEvent, dir: number): void {
  SetObjectEventDirection(npc, dir);
  _npcSetFaceAnim(rt, npc);
}

/** 1:1 decomp `MovementAction_FaceDown_Step0` + UP/LEFT/RIGHT variants.
 *  Each calls FaceDirection(dir) + return TRUE (= done in 1 step). */
function _MovementAction_FaceDown_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  _FaceDirection(rt, npc, DIR_SOUTH);
  return true;
}
function _MovementAction_FaceUp_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  _FaceDirection(rt, npc, DIR_NORTH);
  return true;
}
function _MovementAction_FaceLeft_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  _FaceDirection(rt, npc, DIR_WEST);
  return true;
}
function _MovementAction_FaceRight_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  _FaceDirection(rt, npc, DIR_EAST);
  return true;
}

/** 1:1 decomp `MovementAction_Delay_Step0` (event_object_movement.c:5168+) :
 *    sprite->sActionFuncId = 1;
 *    sprite->data[3] = N;  // 1/2/4/8/16
 *    return FALSE;
 *  Delay1/2/4/8/16 variants = just a different initial value of data[3]. */
function _MovementAction_Delay_Step0(_rt: DecompRuntime, npc: ObjectEvent, delay: number): boolean {
  npc.actionStep = 1;
  npc.actionTimer = delay;
  return false;
}

/** 1:1 decomp `MovementAction_Delay_Step1` (event_object_movement.c:5180) :
 *    if (--sprite->data[3] == 0) { sprite->sActionFuncId = 2; return TRUE; }
 *    return FALSE; */
function _MovementAction_Delay_Step1(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (--npc.actionTimer === 0) {
    npc.actionStep = 2;
    return true;
  }
  return false;
}

/** Factory for multi-step Delay actions (Step0 set timer + return Step1). */
function _makeDelayAction(delay: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) return _MovementAction_Delay_Step0(rt, npc, delay);
    return _MovementAction_Delay_Step1(rt, npc);
  };
}

/** 1:1 decomp `MOVE_SPEED_*` (event_object_movement.c:5092-5097) — strict enum.
 *  0=NORMAL, 1=FAST_1 (run/surf/slide), 2=FAST_2 (current/acro bike),
 *  3=FASTER (mach bike), 4=FASTEST.
 *  H3.1 cleanup : SLOWER slot removed (= does not exist in the decomp enum). WALK_SLOW
 *  uses a SEPARATE path via InitWalkSlow + UpdateWalkSlow (= strict 1:1 architecture). */
const MOVE_SPEED_NORMAL = 0;
const MOVE_SPEED_FAST_1 = 1;
const MOVE_SPEED_FAST_2 = 2;
const MOVE_SPEED_FASTER = 3;
const MOVE_SPEED_FASTEST = 4;
void MOVE_SPEED_FASTER; void MOVE_SPEED_FASTEST; void MOVE_SPEED_FAST_2;

/** 1:1 decomp `sStepTimes` (event_object_movement.c:8294) : frames-per-tile per speed.
 *  NORMAL=16, FAST_1=8, FAST_2=6, FASTER=4, FASTEST=2. */
const _sStepTimes = [16, 8, 6, 4, 2];

/** 1:1 decomp step patterns per speed (event_object_movement.c:8235-8284).
 *  Per-frame px increment : sStep1Funcs (= Step1 = 1px) × 16f for NORMAL,
 *  sStep2Funcs (= Step2 = 2px) × 8f for FAST_1, sStep3Funcs (= Step2/Step3 pattern
 *  totaling 16px) × 6f for FAST_2, sStep4Funcs (= Step4 = 4px) × 4f for FASTER,
 *  sStep8Funcs (= Step8 = 8px) × 2f for FASTEST.
 *  Total = 16 px per tile, sub-pixel exact.
 *  H3.1 cleanup : SLOWER slot removed (= does not exist in the decomp). WALK_SLOW
 *  uses a separate path InitWalkSlow + UpdateWalkSlow (= strict 1:1 architecture). */
const _sStepFuncTables: readonly (readonly number[])[] = [
  // NORMAL (16f × 1px = 16px)
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  // FAST_1 (8f × 2px = 16px)
  [2, 2, 2, 2, 2, 2, 2, 2],
  // FAST_2 (6f pattern Step2/Step3 = 16px total : 2+3+3+2+3+3=16)
  [2, 3, 3, 2, 3, 3],
  // FASTER (4f × 4px = 16px)
  [4, 4, 4, 4],
  // FASTEST (2f × 8px = 16px)
  [8, 8],
];

/** 1:1 decomp `InitNpcForMovement` (event_object_movement.c:5081-5092) :
 *    SetObjectEventDirection + MoveCoords + ShiftObjectEventCoords +
 *    SetSpriteDataForNormalStep (= sActionFuncId=1, sSpeed=speed, sTimer=0) +
 *    sprite->animPaused = FALSE + triggerGroundEffectsOnMove = TRUE.
 *
 *  Our TS : walkSpeed (= sSpeed) + actionTimer (= sTimer) + walkDirection.
 *  walkFramesLeft backward compatibility with the old MovementType callback code. */
function _InitNpcForMovement(rt: DecompRuntime, npc: ObjectEvent, dir: number, speed: number): void {
  const dx = DIR_TO_DX[dir] ?? 0;
  const dy = DIR_TO_DY[dir] ?? 0;
  SetObjectEventDirection(npc, dir);
  ShiftObjectEventCoords(npc, npc.currentCoordsX + dx, npc.currentCoordsY + dy);
  npc.walkDirection = dir;
  npc.walkSpeed = speed;
  const duration = _sStepTimes[speed] ?? 16;
  npc.walkFramesLeft = duration;
  npc.actionTimer = 0;  // sTimer
  npc.actionStep = 1;
  // H4.3 fix : strict 1:1 decomp InitNpcForMovement set triggerGroundEffectsOnMove=TRUE.
  npc.triggerGroundEffectsOnMove = true;
  // 1:1 decomp `InitMovementNormal` (event_object_movement.c:5101-5107) : the step anim depends
  // on MOVE_SPEED via `sDirectionAnimFuncsBySpeed[speed]` (exact table above). Fixes the
  // frozen pedaling (the normal anim did not cycle within a short step) AND the acro "too fast"
  // (FAST_2 → Fast, not Faster). Normal fallback for speeds outside the table (safety).
  const animFn = _sDirectionAnimFuncsBySpeed[speed] ?? GetMoveDirectionAnimNum;
  _npcStartStepAnimWithNum(rt, npc, animFn(npc.facingDirection));
}

/** 1:1 decomp `MovementAction_WalkNormalX_Step0` (event_object_movement.c:5278+) :
 *    InitMovementNormal(obj, sprite, DIR_X, MOVE_SPEED_NORMAL);
 *    return MovementAction_WalkNormalX_Step1(obj, sprite). */
function _MovementAction_WalkNormal_Step0(rt: DecompRuntime, npc: ObjectEvent, dir: number, speed: number): boolean {
  _InitNpcForMovement(rt, npc, dir, speed);
  return _MovementAction_WalkNormal_Step1(rt, npc);
}

/** 1:1 decomp `NpcTakeStep` (event_object_movement.c:8460) :
 *    if (sTimer >= sStepTimes[sSpeed]) return FALSE;
 *    sNpcStepFuncTables[sSpeed][sTimer](sprite, sDirection);
 *    sTimer++;
 *    if (sTimer < sStepTimes[sSpeed]) return FALSE;
 *    return TRUE;
 *
 *  Our TS : calls patterns via _sStepFuncTables[speed][timer] which gives the
 *  px increment for the frame. Cumulative total = 16 px per tile. */
function _NpcTakeStep(npc: ObjectEvent): boolean {
  const speed = npc.walkSpeed;
  const stepTime = _sStepTimes[speed] ?? 16;
  if (npc.actionTimer >= stepTime) return false;  // safety
  const pattern = _sStepFuncTables[speed];
  const px = pattern?.[npc.actionTimer] ?? 0;
  const dx = DIR_TO_DX[npc.walkDirection] ?? 0;
  const dy = DIR_TO_DY[npc.walkDirection] ?? 0;
  npc.worldX += dx * px;
  npc.worldY += dy * px;
  npc.actionTimer++;
  if (npc.actionTimer < stepTime) return false;
  return true;
}

/** 1:1 decomp `MovementAction_WalkNormalX_Step1` (event_object_movement.c:5284) :
 *    if (UpdateMovementNormal(obj, sprite)) {
 *      sprite->sActionFuncId = 2; return TRUE;
 *    }
 *    return FALSE;
 *
 *  UpdateMovementNormal (5116) : NpcTakeStep + ShiftStillObjectEventCoords +
 *  animPaused=TRUE when done. */
function _MovementAction_WalkNormal_Step1(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (_NpcTakeStep(npc)) {
    // 1:1 decomp `ShiftStillObjectEventCoords` (event_object_movement.c:2162) +
    // triggerGroundEffectsOnStop = TRUE + sprite->animPaused = TRUE.
    ShiftStillObjectEventCoords(npc);
    npc.walkAnimAlt = (npc.walkAnimAlt ^ 1) as 0 | 1;
    npc.walkFramesLeft = 0;
    // H4.3 fix : strict 1:1 decomp UpdateMovementNormal set triggerGroundEffectsOnStop=TRUE.
    npc.triggerGroundEffectsOnStop = true;
    npc.actionStep = 2;
    _npcEndWalkAnim(rt, npc);
    return true;
  }
  // Sync walkFramesLeft for MovementType callbacks compatibility.
  npc.walkFramesLeft = (_sStepTimes[npc.walkSpeed] ?? 16) - npc.actionTimer;
  return false;
}

/** Factory for multi-step Walk actions at a given speed. */
function _makeWalkAction(dir: number, speed: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) return _MovementAction_WalkNormal_Step0(rt, npc, dir, speed);
    return _MovementAction_WalkNormal_Step1(rt, npc);
  };
}

/** 1:1 decomp `MovementAction_PlayerRunDown_Step0` (event_object_movement.c:6020) :
 *    StartRunningAnim(objectEvent, sprite, DIR_SOUTH);
 *    return MovementAction_PlayerRunDown_Step1(objectEvent, sprite);
 *
 *  `StartRunningAnim` (5110) = InitNpcForMovement(MOVE_SPEED_FAST_1) +
 *  SetStepAnimHandleAlternation(GetRunningDirectionAnimNum(facingDirection)).
 *  Our `_InitNpcForMovement` already bundles the walk anim (= decomp InitMovementNormal) ;
 *  we then override it with the RUN anim (= ANIM_RUN_X, running frames 9-17) via
 *  `_npcSetStepAnim`. Step1 = `_MovementAction_WalkNormal_Step1` (= NpcTakeStep, identical
 *  to MovementAction_PlayerRunDown_Step1). Replaces the R3 debt (_makeWalkAction → walk anim).
 *  The distance/speed are identical to WALK_FAST (speed 1) ; only the running pic differs. */
function _makePlayerRunAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitNpcForMovement(rt, npc, dir, MOVE_SPEED_FAST_1);
      _npcSetStepAnim(rt, npc, GetRunningDirectionAnimNum(npc.facingDirection));
      return _MovementAction_WalkNormal_Step1(rt, npc);
    }
    return _MovementAction_WalkNormal_Step1(rt, npc);
  };
}

// ─── WALK_SLOW separate path strict 1:1 decomp ─────────────────────────────────
// Source : event_object_movement.c:5128-5160 (= path DISTINCT from
// InitMovementNormal + UpdateMovementNormal which uses NpcTakeStep + step
// pattern tables). The WalkSlow path uses UpdateWalkSlowAnim which shifts 1 px
// every 2 frames over 32 total frames = 16 px per tile, identical math but
// a separate architectural path for strict 1:1 conformance.

/** 1:1 decomp `SetWalkSlowSpriteData(sprite, direction)` (event_object_movement.c) :
 *    sprite->sDirection = direction;
 *    sprite->sTimer = 0;
 *    sprite->sNumSteps = 0; */
function _SetWalkSlowSpriteData(npc: ObjectEvent, direction: number): void {
  npc.walkDirection = direction;     // sDirection (data[3])
  npc.actionTimer = 0;                // sTimer (data[?])
  npc.walkSlowNumSteps = 0;           // sNumSteps
}

/** 1:1 decomp `InitNpcForWalkSlow(obj, sprite, direction)` (event_object_movement.c
 *  :5128) :
 *    x = currentCoords.x;
 *    y = currentCoords.y;
 *    SetObjectEventDirection(direction);
 *    MoveCoords(direction, &x, &y);
 *    ShiftObjectEventCoords(obj, x, y);
 *    SetWalkSlowSpriteData(sprite, direction);
 *    sprite->animPaused = FALSE;
 *    objectEvent->triggerGroundEffectsOnMove = TRUE;
 *    sprite->sActionFuncId = 1; */
function _InitNpcForWalkSlow(rt: DecompRuntime, npc: ObjectEvent, direction: number): void {
  const dx = DIR_TO_DX[direction] ?? 0;
  const dy = DIR_TO_DY[direction] ?? 0;
  SetObjectEventDirection(npc, direction);
  ShiftObjectEventCoords(npc, npc.currentCoordsX + dx, npc.currentCoordsY + dy);
  _SetWalkSlowSpriteData(npc, direction);
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.animPaused = false;
  }
  // H4.3 fix : strict 1:1 decomp InitNpcForWalkSlow set triggerGroundEffectsOnMove=TRUE.
  npc.triggerGroundEffectsOnMove = true;
  npc.actionStep = 1;
}

/** 1:1 decomp `InitWalkSlow(obj, sprite, direction)` (event_object_movement.c:5144) :
 *    InitNpcForWalkSlow(obj, sprite, direction);
 *    SetStepAnimHandleAlternation(obj, sprite, GetMoveDirectionAnimNum(facingDirection)); */
function _InitWalkSlow(rt: DecompRuntime, npc: ObjectEvent, direction: number): void {
  _InitNpcForWalkSlow(rt, npc, direction);
  // 1:1 decomp : SetStepAnimHandleAlternation = StartSpriteAnim with walk anim
  // + animPaused=FALSE (= _npcStartWalkAnim handles that via GetMoveDirectionAnimNum).
  _npcStartWalkAnim(rt, npc, npc.facingDirection);
}

/** 1:1 decomp `UpdateWalkSlowAnim(sprite)` (event_object_movement.c:5152) :
 *    if (!(sprite->sTimer & 1)) {
 *      Step1(sprite, sprite->sDirection);  // shift 1 px in direction
 *      sprite->sNumSteps++;
 *    }
 *    sprite->sTimer++;
 *    if (sprite->sNumSteps > 15) return TRUE;
 *    return FALSE;
 *
 *  Step1(sprite, dir) = sprite.x/y += sDirectionToVectors[dir].x/y * 1 (= 1 px). */
function _UpdateWalkSlowAnim(npc: ObjectEvent): boolean {
  if ((npc.actionTimer & 1) === 0) {
    // Step1 1:1 decomp : shift 1 px in direction.
    const dx = DIR_TO_DX[npc.walkDirection] ?? 0;
    const dy = DIR_TO_DY[npc.walkDirection] ?? 0;
    npc.worldX += dx;
    npc.worldY += dy;
    npc.walkSlowNumSteps++;
  }
  npc.actionTimer++;
  return npc.walkSlowNumSteps > 15;
}

/** 1:1 decomp `UpdateWalkSlow(obj, sprite)` (event_object_movement.c:5160) :
 *    if (UpdateWalkSlowAnim(sprite)) {
 *      ShiftStillObjectEventCoords(obj);
 *      objectEvent->triggerGroundEffectsOnStop = TRUE;
 *      sprite->animPaused = TRUE;
 *      return TRUE;
 *    }
 *    return FALSE; */
function _UpdateWalkSlow(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (_UpdateWalkSlowAnim(npc)) {
    ShiftStillObjectEventCoords(npc);
    npc.walkAnimAlt = (npc.walkAnimAlt ^ 1) as 0 | 1;
    // H4.3 fix : strict 1:1 decomp UpdateWalkSlow (5160) set triggerGroundEffectsOnStop=TRUE.
    npc.triggerGroundEffectsOnStop = true;
    _npcEndWalkAnim(rt, npc);
    return true;
  }
  return false;
}

/** Factory for MovementAction_WalkSlow_X strict 1:1 decomp separate path
 *  (= InitWalkSlow + UpdateWalkSlow). Different from _makeWalkAction which uses the
 *  InitMovementNormal + UpdateMovementNormal path. */
function _makeWalkSlowAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitWalkSlow(rt, npc, dir);
      // 1:1 decomp : Step0 chain to Step1.
      if (_UpdateWalkSlow(rt, npc)) {
        npc.actionStep = 2;
        return true;
      }
      return false;
    }
    // Step1 : UpdateWalkSlow check done.
    if (_UpdateWalkSlow(rt, npc)) {
      npc.actionStep = 2;
      return true;
    }
    return false;
  };
}

/** Factory for MovementAction_WalkDown(Start)Affine strict 1:1 :
 *    InitWalkSlow(DIR_SOUTH);
 *    sprite->affineAnimPaused = FALSE;
 *    StartSpriteAffineAnimIfDifferent(sprite, affineAnimId);
 *    return Step1;
 *  Step1 : UpdateWalkSlow + affineAnimPaused=TRUE when done. */
function _makeWalkDownAffineActionStrict(affineAnimId: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitWalkSlow(rt, npc, DIR_SOUTH);
      // H3.5 strict 1:1 : sprite.affineAnimPaused = FALSE +
      // ChangeSpriteAffineAnimIfDifferent(sprite, affineAnimId).
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite) sprite.affineAnimPaused = false;
      }
      _ChangeSpriteAffineAnimIfDifferent(rt, npc, affineAnimId);
      if (_UpdateWalkSlow(rt, npc)) {
        // H3.5 strict 1:1 : affineAnimPaused = TRUE when done.
        if (npc.spriteId >= 0) {
          const sprite = rt.gSprites[npc.spriteId];
          if (sprite) sprite.affineAnimPaused = true;
        }
        npc.actionStep = 2;
        return true;
      }
      return false;
    }
    if (_UpdateWalkSlow(rt, npc)) {
      // H3.5 strict 1:1 : affineAnimPaused = TRUE when done.
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite) sprite.affineAnimPaused = true;
      }
      npc.actionStep = 2;
      return true;
    }
    return false;
  };
}

/** 1:1 decomp `MovementAction_LockFacingDirection_Step0` (event_object_movement.c) :
 *    objectEvent->facingDirectionLocked = TRUE;
 *    sprite->sActionFuncId = 1; return TRUE; */
function _MovementAction_LockFacingDirection_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.facingDirectionLocked = true;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_UnlockFacingDirection_Step0` (event_object_movement.c) :
 *    objectEvent->facingDirectionLocked = FALSE;
 *    sprite->sActionFuncId = 1; return TRUE; */
function _MovementAction_UnlockFacingDirection_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.facingDirectionLocked = false;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_SetInvisible_Step0` :
 *    objectEvent->invisible = TRUE; sActionFuncId = 1; return TRUE; */
function _MovementAction_SetInvisible_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.invisible = true;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_SetVisible_Step0` :
 *    objectEvent->invisible = FALSE; sActionFuncId = 1; return TRUE; */
function _MovementAction_SetVisible_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.invisible = false;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_EnableJumpLandingGroundEffect_Step0` :
 *    objectEvent->disableJumpLandingGroundEffect = FALSE; sActionFuncId = 1; return TRUE; */
function _MovementAction_EnableJumpLandingGroundEffect_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.disableJumpLandingGroundEffect = false;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_DisableJumpLandingGroundEffect_Step0` :
 *    objectEvent->disableJumpLandingGroundEffect = TRUE; sActionFuncId = 1; return TRUE; */
function _MovementAction_DisableJumpLandingGroundEffect_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.disableJumpLandingGroundEffect = true;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `InitMoveInPlace` (event_object_movement.c:5704) :
 *    SetObjectEventDirection + SetStepAnimHandleAlternation(animNum) +
 *    sprite->animPaused = FALSE + sprite->sActionFuncId = 1 + data[3] = duration. */
function _InitMoveInPlace(rt: DecompRuntime, npc: ObjectEvent, dir: number, animNum: number, duration: number): void {
  SetObjectEventDirection(npc, dir);
  // STRICT 1:1 decomp `InitMoveInPlace` (event_object_movement.c:5704) :
  //   SetStepAnimHandleAlternation(obj, sprite, animNum) + sprite->animPaused = FALSE.
  // ⚠️ `animNum` comes from the CALLER according to the SPEED (normal / fast / faster) — NOT forced to
  // the normal anim. THIS is what advances the anim exactly 2 cmds over the duration :
  //   slow/normal = normal anim (8f/cmd) × 16-32f ; fast = fast anim (4f/cmd) × 8f ;
  //   faster = faster anim (2f/cmd) × 4f. → ALWAYS ends on the neutral cmd (= face frame).
  // Bug fixed : with the normal anim (8f/cmd) over 4-8 frames, the anim did not advance → the NPC
  // froze on the WALK frame (cmd0). That was the "NPC frozen while walking" in the mom greeting
  // (LittlerootTown_Movement_MomApproachPlayerAtTruck → walk_in_place_faster_left).
  _npcStartStepAnimWithNum(rt, npc, animNum);
  // 1:1 decomp :5709 `sprite->animPaused = FALSE` — THE line that makes the in-place
  // anim play : our NPC model is a permanently paused stop-motion (seek per step,
  // cf. _npcEndWalkAnim) and the seek chain ENDS with animPaused=true → without this
  // unpause, the global tick (rt.animateSprites, 1:1 OverworldBasic) never runs
  // the AnimCmds during the duration → "Birch doesn't run in place" (proven by live probe :
  // anim=11 cmd=1 paused=TRUE). Step1/_npcEndWalkAnim re-pauses at the end (1:1 :5719).
  if (npc.spriteId >= 0) {
    const _sIMP = rt.gSprites[npc.spriteId];
    if (_sIMP) _sIMP.animPaused = false;
  }
  npc.actionStep = 1;
  npc.actionTimer = duration;
}

/** 1:1 decomp `MovementAction_WalkInPlace_Step1` (event_object_movement.c:5713) :
 *    if (--sprite->data[3] == 0) {
 *      sActionFuncId = 2; sprite->animPaused = TRUE; return TRUE;
 *    }
 *    return FALSE; */
function _MovementAction_WalkInPlace_Step1(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (--npc.actionTimer === 0) {
    npc.actionStep = 2;
    _npcEndWalkAnim(rt, npc);
    return true;
  }
  return false;
}

/** STRICT 1:1 decomp `MovementAction_WalkInPlaceSlow_Step1` (event_object_movement.c:5724) :
 *    if (sprite->data[3] & 1) sprite->animDelayCounter++;
 *    return MovementAction_WalkInPlace_Step1(objectEvent, sprite);
 *  THIS is what distinguishes WALK_IN_PLACE_**SLOW** (wall collision bump) from the other in-place actions : on
 *  the frames where the duration counter (`data[3]` = our `actionTimer`) is ODD, we increment
 *  `animDelayCounter` BEFORE the anim tick (`animateSprites`, which decrements it) → net 0 this
 *  frame → the anim does not advance → the legs move at HALF the speed of the normal walk.
 *  Without this the bump played at walking speed (user bug "same speed when walking into the wall").
 *  ⚠️ check `& 1` BEFORE the decrement (the decrement is in _MovementAction_WalkInPlace_Step1). */
function _MovementAction_WalkInPlaceSlow_Step1(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.actionTimer & 1) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.animDelayCounter++;
  }
  return _MovementAction_WalkInPlace_Step1(rt, npc);
}

/** Factory for WalkInPlace actions (= animNum + duration according to SLOW/NORMAL/FAST/FASTER).
 *  1:1 decomp : each MovementAction_WalkInPlace{Slow,Normal,Fast,Faster}X_Step0 passes
 *  the anim of ITS speed to InitMoveInPlace (GetMoveDirection{,Fast,Faster}AnimNum). `slow=true`
 *  routes the tick to `_MovementAction_WalkInPlaceSlow_Step1` (1:1 slowdown of the wall bump). */
function _makeWalkInPlaceAction(dir: number, animNum: number, duration: number, slow = false): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitMoveInPlace(rt, npc, dir, animNum, duration);
    }
    // ⚠️ DO NOT advance the anim here. Scrolling through the AnimCmds during `data[3]` frames is done by
    // `AnimateSprites()` — 1:1 decomp overworld.c:1469 (`OverworldBasic`), and our port ALREADY HAS IT :
    // `MainCB2_Overworld` calls `rt.animateSprites()` in its AnimateSprites slot
    // (harness/scenes/OverworldScene.ts:840, AFTER TickObjectEventMovements = decomp order), which
    // delegates to `tickSpriteAnims` (src/sprite.ts:2098) → `AnimateSprite` for EVERY `inUse` sprite
    // that has an `.anims` table — object events included. Measured in game : the `animCmdIndex` /
    // `animDelayCounter` of the NPC sprites advance every frame without any movement action
    // running. THIS tick is what makes the walk visible (the pixels arrive via ApplyAnimFrame →
    // RequestSpriteFrameImageCopy → ProcessSpriteCopyRequests into OBJ VRAM ; an NPC's `oam.tileId`
    // never moves) ; `_npcSetStepAnim`/SeekSpriteAnim at Step0 only sets animNum + the
    // PHASE (alternation animPos {1,3,0,2}). A 2nd AnimateSprite here = 2 cmds consumed per frame :
    // walk_in_place_faster (anim 2f/cmd, duration 4) becomes 1 pose PER FRAME = 60 Hz strobe that the eye
    // averages into a static blur, and the `animDelayCounter++` of `MovementAction_WalkInPlaceSlow_Step1`
    // (event_object_movement.c:5724), calibrated to cancel EXACTLY ONE decrement per frame, no
    // longer slows the wall bump by half.
    return slow
      ? _MovementAction_WalkInPlaceSlow_Step1(rt, npc)
      : _MovementAction_WalkInPlace_Step1(rt, npc);
  };
}

/** 1:1 decomp `MovementAction_SetFixedPriority_Step0` :
 *    objectEvent->fixedPriority = TRUE; sActionFuncId = 1; return TRUE; */
function _MovementAction_SetFixedPriority_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.fixedPriority = true;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_ClearFixedPriority_Step0` :
 *    objectEvent->fixedPriority = FALSE; sActionFuncId = 1; return TRUE; */
function _MovementAction_ClearFixedPriority_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.fixedPriority = false;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_DisableAnimation_Step0` :
 *    objectEvent->inanimate = TRUE; sActionFuncId = 1; return TRUE; */
function _MovementAction_DisableAnimation_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.inanimate = true;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_RestoreAnimation_Step0` :
 *    objectEvent->inanimate = GetObjectEventGraphicsInfo(objectEvent->graphicsId)->inanimate;
 *    sActionFuncId = 1; return TRUE; */
function _MovementAction_RestoreAnimation_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  const graphicsInfo = GetObjectEventGraphicsInfo(npc.graphicsId);
  npc.inanimate = !!graphicsInfo?.inanimate;
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_HideReflection_Step0` :
 *    objectEvent->hideReflection = TRUE; return TRUE; */
function _MovementAction_HideReflection_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.hideReflection = true;
  return true;
}

/** 1:1 decomp `MovementAction_ShowReflection_Step0` :
 *    objectEvent->hideReflection = FALSE; return TRUE; */
function _MovementAction_ShowReflection_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  npc.hideReflection = false;
  return true;
}

/** 1:1 decomp `MovementAction_FaceOriginalDirection_Step0` :
 *    FaceDirection(obj, sprite, gInitialMovementTypeFacingDirections[movementType]);
 *    return TRUE;
 *  Our TS : movementTypeToInitialFacing(movementType) is equivalent to the table. */
function _MovementAction_FaceOriginalDirection_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  _FaceDirection(rt, npc, movementTypeToInitialFacing(npc.movementType));
  return true;
}

/** 1:1 decomp `GetDirectionToFace` (event_object_movement.c) :
 *    if (x > targetX) return DIR_WEST;
 *    if (x < targetX) return DIR_EAST;
 *    if (y > targetY) return DIR_NORTH;
 *    return DIR_SOUTH; */
function _GetDirectionToFace(x: number, y: number, targetX: number, targetY: number): number {
  if (x > targetX) return DIR_WEST;
  if (x < targetX) return DIR_EAST;
  if (y > targetY) return DIR_NORTH;
  return DIR_SOUTH;
}

/** 1:1 decomp `MovementAction_FacePlayer_Step0` (event_object_movement.c) :
 *    if (!TryGetObjectEventIdByLocalIdAndMap(LOCALID_PLAYER, 0, 0, &playerId))
 *      FaceDirection(obj, sprite, GetDirectionToFace(npc.x, npc.y, player.x, player.y));
 *    sActionFuncId = 1; return TRUE; */
function _MovementAction_FacePlayer_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  // Our TS : gObjectEvents[0] = player (= slot 0 player avatar convention).
  const playerNpc = gObjectEvents[gPlayerAvatar.objectEventId];
  if (playerNpc && playerNpc.active) {
    const dir = _GetDirectionToFace(npc.currentCoordsX, npc.currentCoordsY, playerNpc.currentCoordsX, playerNpc.currentCoordsY);
    _FaceDirection(rt, npc, dir);
  }
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_FaceAwayPlayer_Step0` :
 *    FaceDirection(obj, sprite, GetOppositeDirection(GetDirectionToFace(...))); */
function _MovementAction_FaceAwayPlayer_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const playerNpc = gObjectEvents[gPlayerAvatar.objectEventId];
  if (playerNpc && playerNpc.active) {
    const dirToPlayer = _GetDirectionToFace(npc.currentCoordsX, npc.currentCoordsY, playerNpc.currentCoordsX, playerNpc.currentCoordsY);
    const dirAway = OPPOSITE_DIR[dirToPlayer] ?? DIR_SOUTH;
    _FaceDirection(rt, npc, dirAway);
  }
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_EmoteExclamationMark_Step0` (event_object_movement.c:6479) :
 *    ObjectEventGetLocalIdAndMap(obj, &gFieldEffectArguments[0..2]);
 *    FieldEffectStart(FLDEFF_EXCLAMATION_MARK_ICON);
 *    sActionFuncId = 1; return TRUE;
 *
 *  Wire FieldEffectStart → dispatcher field-effect.ts → FldEff_ExclamationMarkIcon
 *  (game/trainer_see.ts, real callback SpriteCB_TrainerIcons). */
function _MovementAction_EmoteExclamationMark_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  gFieldEffectArguments[0] = npc.localId;
  gFieldEffectArguments[1] = npc.mapNum;
  gFieldEffectArguments[2] = npc.mapGroup;
  FieldEffectStart(FLDEFF_EXCLAMATION_MARK_ICON);
  npc.actionStep = 1;
  return true;
}

function _MovementAction_EmoteQuestionMark_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  gFieldEffectArguments[0] = npc.localId;
  gFieldEffectArguments[1] = npc.mapNum;
  gFieldEffectArguments[2] = npc.mapGroup;
  FieldEffectStart(FLDEFF_QUESTION_MARK_ICON);
  npc.actionStep = 1;
  return true;
}

function _MovementAction_EmoteHeart_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  gFieldEffectArguments[0] = npc.localId;
  gFieldEffectArguments[1] = npc.mapNum;
  gFieldEffectArguments[2] = npc.mapGroup;
  FieldEffectStart(FLDEFF_HEART_ICON);
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `ANIM_REMOVE_OBSTACLE = 1` (event_object_movement.h).
 *  Used by RockSmashBreak + CutTree for the obstacle destruction anim. */
const ANIM_REMOVE_OBSTACLE = 1;

/** 1:1 decomp `ANIM_STD_COUNT = 20` (event_object_movement.h:175). */
const ANIM_STD_COUNT = 20;

/** 1:1 decomp `ANIM_NURSE_BOW = ANIM_STD_COUNT + 0 = 20` (event_object_movement.h). */
const ANIM_NURSE_BOW = ANIM_STD_COUNT + 0;

/** 1:1 decomp ANIM_BUNNY_HOP_BACK_WHEEL_X (= ANIM_STD_COUNT + 0..3 = 20..23). */
const ANIM_BUNNY_HOP_BACK_WHEEL = [
  ANIM_STD_COUNT + 0,  // SOUTH
  ANIM_STD_COUNT + 1,  // NORTH
  ANIM_STD_COUNT + 2,  // WEST
  ANIM_STD_COUNT + 3,  // EAST
];
// (sAcroWheelieDirectionAnimNums : defined at the top of the file with the other
//  1:1 direction tables — the former local 5-entry duplicate, without diagonals, was
//  dissolved at the mirror unification.)

/** 1:1 decomp ANIM_STANDING_WHEELIE_BACK_WHEEL_X (= ANIM_STD_COUNT + 8..11). */
const sAcroEndWheelieDirectionAnimNums: readonly number[] = [
  ANIM_STD_COUNT + 8,
  ANIM_STD_COUNT + 8,
  ANIM_STD_COUNT + 9,
  ANIM_STD_COUNT + 10,
  ANIM_STD_COUNT + 11,
];

/** 1:1 decomp ANIM_MOVING_WHEELIE_X (= ANIM_STD_COUNT + 16..19). */
const sAcroWheeliePedalDirectionAnimNums: readonly number[] = [
  ANIM_STD_COUNT + 16,
  ANIM_STD_COUNT + 16,
  ANIM_STD_COUNT + 17,
  ANIM_STD_COUNT + 18,
  ANIM_STD_COUNT + 19,
];
void ANIM_BUNNY_HOP_BACK_WHEEL;

// STRICT 1:1 decomp `gMovementActionFuncs_NurseJoyBowDown[]` (movement_action_func_tables.h:1117) :
//   { MovementAction_NurseJoyBowDown_Step0, MovementAction_WaitSpriteAnim, MovementAction_PauseSpriteAnim }.
// ⚠️ BEFORE : a SINGLE func (Step0) restarted the anim EVERY frame without dispatching by actionStep →
// the decomp's `StartSpriteAnimInDirection` advances `sActionFuncId=1` (→ WaitSpriteAnim), our mono-step
// NEVER did → held never finished → `waitmovement 0` (EventScript_PkmnCenterNurse_ReturnPkmn, the nurse's
// BOW after healing) stuck → game FREEZE on leaving the Pokémon Center. SAME bug + SAME fix as
// CUT_TREE / ROCK_SMASH_BREAK. Also, the nurse sprite has its anim PAUSED by default (stationary NPC) →
// set `animPaused = false` at Step0 (otherwise the anim doesn't tick → animEnded never → WaitSpriteAnim loops).
//   Step0 : StartSpriteAnimInDirection(DIR_SOUTH, ANIM_NURSE_BOW) + animPaused=false ; actionStep=1.
//   Step1 : MovementAction_WaitSpriteAnim (at animEnded → actionStep=2).
//   Step2 : MovementAction_PauseSpriteAnim (animPaused=TRUE) → DONE.
function _MovementAction_NurseJoyBowDown(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const sprite = npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : null;
  if (npc.actionStep === 0) {
    // 1:1 decomp StartSpriteAnimInDirection(obj, sprite, DIR_SOUTH, ANIM_NURSE_BOW) (+ sActionFuncId=1).
    SetObjectEventDirection(npc, DIR_SOUTH);
    if (sprite && sprite.anims) { StartSpriteAnim(sprite as never, ANIM_NURSE_BOW); sprite.animPaused = false; }
    npc.actionStep = 1;
    return false;
  }
  if (npc.actionStep === 1) {
    // 1:1 decomp MovementAction_WaitSpriteAnim : waits for animEnded.
    if (!sprite || !sprite.anims || sprite.animEnded) npc.actionStep = 2;
    return false;
  }
  // 1:1 decomp MovementAction_PauseSpriteAnim : pauses the anim on the last frame → held finished.
  if (sprite) sprite.animPaused = true;
  return true;
}

// STRICT 1:1 decomp `gMovementActionFuncs_RockSmashBreak[]` (Step0/1/2) — the rock breaks/disappears.
// SAME pattern + SAME bug as CUT_TREE : before, a single func (Step0) restarted the anim every frame
// → infinite loop, held never finished → `waitmovement 0` (EventScript_SmashRock) stuck. Now
// multi-step dispatcher (Step0 start anim → Step1 WaitSpriteAnim + SetMovementDelay(32) → Step2 flicker
// invisible + WaitForMovementDelay → invisible + DONE).
function _MovementAction_RockSmashBreak(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const sprite = npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : null;
  if (npc.actionStep === 0) {
    if (sprite && sprite.anims) { StartSpriteAnim(sprite as never, ANIM_REMOVE_OBSTACLE); sprite.animPaused = false; }
    npc.actionStep = 1;
    return false;
  }
  if (npc.actionStep === 1) {
    if (!sprite || !sprite.anims || sprite.animEnded) {
      if (sprite) sprite.data[3] = 32;  // SetMovementDelay(32)
      npc.actionStep = 2;
    }
    return false;
  }
  npc.invisible = !npc.invisible;
  if (!sprite || --sprite.data[3] === 0) {
    npc.invisible = true;
    return true;
  }
  return false;
}

// STRICT 1:1 decomp `gMovementActionFuncs_CutTree[]` (Step0/1/2) — the cuttable tree falls/disappears.
// ⚠️ BEFORE : a SINGLE func (Step0) restarted the anim EVERY frame (set actionStep=1 without dispatching
// by actionStep) → infinite loop, held never finished → `waitmovement 0` (EventScript_CutTreeDown)
// stuck → the tree was never removed after Cut. Now multi-step dispatcher :
//   Step0 : SetAndStartSpriteAnim(ANIM_REMOVE_OBSTACLE) ; actionStep=1.
//   Step1 : WaitSpriteAnim (inanimate tree → anim ticked by the global system) ;
//           at animEnded : SetMovementDelay(32) (= sprite.data[3]) ; actionStep=2.
//   Step2 : invisible ^= TRUE (blinks) ; WaitForMovementDelay (--data[3]==0) → invisible=TRUE + DONE.
function _MovementAction_CutTree(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const sprite = npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : null;
  if (npc.actionStep === 0) {
    if (sprite && sprite.anims) { StartSpriteAnim(sprite as never, ANIM_REMOVE_OBSTACLE); sprite.animPaused = false; }
    npc.actionStep = 1;
    return false;
  }
  if (npc.actionStep === 1) {
    if (!sprite || !sprite.anims || sprite.animEnded) {
      if (sprite) sprite.data[3] = 32;  // SetMovementDelay(32)
      npc.actionStep = 2;
    }
    return false;
  }
  // Step2 : flicker + wait delay → invisible + complete.
  npc.invisible = !npc.invisible;
  if (!sprite || --sprite.data[3] === 0) {
    npc.invisible = true;
    return true;  // held movement complete → step_end → waitmovement done → removeobject
  }
  return false;
}

// ─── Jump physics strict 1:1 decomp ──────────────────────────────────────────
// Source : event_object_movement.c:8464 DoJumpSpriteMovement + 5427 InitJump
// + sJumpY_High/Low/Normal tables.

/** 1:1 decomp `JUMP_DISTANCE_*` (event_object_movement.c). */
const JUMP_DISTANCE_IN_PLACE = 0;
const JUMP_DISTANCE_NORMAL = 1;
const JUMP_DISTANCE_FAR = 2;

/** 1:1 decomp `JUMP_TYPE_*` (event_object_movement.c). */
const JUMP_TYPE_HIGH = 0;
const JUMP_TYPE_LOW = 1;
const JUMP_TYPE_NORMAL = 2;

/** 1:1 decomp `JUMP_HALFWAY` / `JUMP_FINISHED`. */
const JUMP_HALFWAY = 1;
const JUMP_FINISHED = 2;

/** 1:1 decomp `sJumpInitDisplacements` (movement_action_func_tables.h:709). */
const _sJumpInitDisplacements = [0, 1, 1];  // [IN_PLACE, NORMAL, FAR]
/** 1:1 decomp `sJumpDisplacements` (movement_action_func_tables.h:714). */
const _sJumpDisplacements = [0, 0, 1];  // [IN_PLACE, NORMAL, FAR]

/** 1:1 decomp `sJumpY_High` (event_object_movement.c). */
const _sJumpY_High: readonly number[] = [-4, -6, -8, -10, -11, -12, -12, -12, -11, -10, -9, -8, -6, -4, 0, 0];
/** 1:1 decomp `sJumpY_Low`. */
const _sJumpY_Low: readonly number[] = [0, -2, -3, -4, -5, -6, -6, -6, -5, -5, -4, -3, -2, 0, 0, 0];
/** 1:1 decomp `sJumpY_Normal`. */
const _sJumpY_Normal: readonly number[] = [-2, -4, -6, -8, -9, -10, -10, -10, -9, -8, -6, -5, -3, -2, 0, 0];

const _sJumpYTable: readonly (readonly number[])[] = [_sJumpY_High, _sJumpY_Low, _sJumpY_Normal];

/** Jump state per npc : direction, distance, type, timer. Stored on the npc
 *  via actionStep (sActionFuncId) + actionTimer (= sprite.data[6] sTimer) +
 *  walkDirection (= sDirection) + a new field jumpType/jumpDistance. */

/** 1:1 decomp `InitJump` (event_object_movement.c:5427) :
 *    SetObjectEventDirection + MoveCoords(distance) + ShiftCoords + SetJumpSpriteData
 *    + sActionFuncId=1 + animPaused=FALSE + triggerGroundEffectsOnMove=TRUE +
 *    disableCoveringGroundEffects=TRUE.
 *
 *  InitJumpRegular (5446) = InitJump + SetStepAnimHandleAlternation(GetMoveDirectionAnimNum)
 *  + DoShadowFieldEffect (= FieldEffect cascade ; skip H3 debt). */
function _InitJump(rt: DecompRuntime, npc: ObjectEvent, dir: number, distance: number, type: number): void {
  const initDist = _sJumpInitDisplacements[distance] ?? 0;
  const dx = (DIR_TO_DX[dir] ?? 0) * initDist;
  const dy = (DIR_TO_DY[dir] ?? 0) * initDist;
  SetObjectEventDirection(npc, dir);
  ShiftObjectEventCoords(npc, npc.currentCoordsX + dx, npc.currentCoordsY + dy);
  npc.walkDirection = dir;  // sDirection
  npc.jumpDistance = distance;
  npc.jumpType = type;
  npc.actionTimer = 0;  // sTimer
  npc.actionStep = 1;  // sActionFuncId
  // H4.3 fix : strict 1:1 decomp InitJump set triggerGroundEffectsOnMove +
  // disableCoveringGroundEffects = TRUE (event_object_movement.c:5442-5443).
  npc.triggerGroundEffectsOnMove = true;
  npc.disableCoveringGroundEffects = true;
  // 1:1 decomp `InitJumpRegular` (event_object_movement.c:5449) : the anim follows `facingDirection`,
  // NOT the jump direction. Crucial for the acro SIDE JUMP (facingDirectionLocked keeps the face
  // perpendicular while jumping sideways) — otherwise the sprite turned to the side.
  // (For a ledge jump facingDirection == dir → identical.)
  _npcStartWalkAnim(rt, npc, npc.facingDirection);
  // Visual : worldX/Y reflect previousCoords (= source position), npc walks toward dest.
  // Without a direct visual shift (= the parabolic y2 anim handles that).
}

/** 1:1 decomp `DoJumpSpriteMovement` (event_object_movement.c:8464). */
function _DoJumpSpriteMovement(rt: DecompRuntime, npc: ObjectEvent): number {
  const distanceToTime = [16, 16, 32];
  const distanceToShift = [0, 0, 1];
  const dist = npc.jumpDistance;
  const type = npc.jumpType;
  // Visual shift via worldX/Y for non-in-place jumps (= NPC moves progressively toward dest).
  // 1:1 decomp Step1(sprite, sDirection) translates sprite.x/y by 1px each step
  // for non-IN_PLACE jumps.
  if (dist !== JUMP_DISTANCE_IN_PLACE) {
    const dx = DIR_TO_DX[npc.walkDirection] ?? 0;
    const dy = DIR_TO_DY[npc.walkDirection] ?? 0;
    npc.worldX += dx;
    npc.worldY += dy;
  }
  // 1:1 decomp sprite->y2 = sJumpY[type][sTimer >> shift].
  const shift = distanceToShift[dist] ?? 0;
  const yIdx = Math.min(15, npc.actionTimer >> shift);
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.y2 = _sJumpYTable[type][yIdx] ?? 0;
  }
  npc.actionTimer++;
  const halfTime = (distanceToTime[dist] ?? 16) >> 1;
  if (npc.actionTimer === halfTime) return JUMP_HALFWAY;
  if (npc.actionTimer >= (distanceToTime[dist] ?? 16)) {
    if (npc.spriteId >= 0) {
      const sprite = rt.gSprites[npc.spriteId];
      if (sprite) sprite.y2 = 0;
    }
    return JUMP_FINISHED;
  }
  return 0;  // continuing
}

/** 1:1 decomp `UpdateJumpAnim` (event_object_movement.c:5455). */
function _UpdateJumpAnim(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const result = _DoJumpSpriteMovement(rt, npc);
  if (result === JUMP_HALFWAY) {
    const halfDist = _sJumpDisplacements[npc.jumpDistance] ?? 0;
    if (halfDist !== 0) {
      // Second shift coords for JUMP_2 / FAR.
      const dx = (DIR_TO_DX[npc.walkDirection] ?? 0) * halfDist;
      const dy = (DIR_TO_DY[npc.walkDirection] ?? 0) * halfDist;
      ShiftObjectEventCoords(npc, npc.currentCoordsX + dx, npc.currentCoordsY + dy);
      // H4.3 fix : strict 1:1 UpdateJumpAnim (5470-5471) set triggerGroundEffectsOnMove +
      // disableCoveringGroundEffects = TRUE at the halfway point.
      npc.triggerGroundEffectsOnMove = true;
      npc.disableCoveringGroundEffects = true;
    }
  } else if (result === JUMP_FINISHED) {
    ShiftStillObjectEventCoords(npc);
    // H4.3 fix : strict 1:1 UpdateJumpAnim (5476-5478) set triggerGroundEffectsOnStop +
    // landingJump = TRUE at the finish.
    npc.triggerGroundEffectsOnStop = true;
    npc.landingJump = true;
    return true;
  }
  return false;
}

/** Factory for MovementAction_Jump* with direction + distance + type. */
function _makeJumpAction(dir: number, distance: number, type: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitJump(rt, npc, dir, distance, type);
      // 1:1 decomp InitJumpRegular : DoShadowFieldEffect (jump shadow).
      DoShadowFieldEffect(npc);
      // Step0 returns the Step1 chain (1:1 decomp).
    }
    // Step1 : UpdateJumpAnim → JUMP_FINISHED set sActionFuncId = 2 + hasShadow = FALSE.
    if (_UpdateJumpAnim(rt, npc)) {
      npc.hasShadow = false;
      npc.actionStep = 2;
      _npcEndWalkAnim(rt, npc);
      return true;
    }
    return false;
  };
}

/** 1:1 decomp `DoJumpSpecialSpriteMovement` (event_object_movement.c:8497).
 *  distanceToTime doubled (32/32/64) + distanceToShift doubled (1/1/2).
 *  Visual shift only on even sTimer (= half speed). */
function _DoJumpSpecialSpriteMovement(rt: DecompRuntime, npc: ObjectEvent): number {
  const distanceToTime = [32, 32, 64];
  const distanceToShift = [1, 1, 2];
  const dist = npc.jumpDistance;
  const type = npc.jumpType;
  // Visual shift on even sTimer only (= slowed by 2 vs DoJumpSpriteMovement).
  if (dist !== JUMP_DISTANCE_IN_PLACE && (npc.actionTimer & 1) === 0) {
    const dx = DIR_TO_DX[npc.walkDirection] ?? 0;
    const dy = DIR_TO_DY[npc.walkDirection] ?? 0;
    npc.worldX += dx;
    npc.worldY += dy;
  }
  // 1:1 decomp sprite->y2 = sJumpY[type][sTimer >> shift].
  const shift = distanceToShift[dist] ?? 1;
  const yIdx = Math.min(15, npc.actionTimer >> shift);
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.y2 = _sJumpYTable[type][yIdx] ?? 0;
  }
  npc.actionTimer++;
  const halfTime = (distanceToTime[dist] ?? 32) >> 1;
  if (npc.actionTimer === halfTime) return JUMP_HALFWAY;
  if (npc.actionTimer >= (distanceToTime[dist] ?? 32)) {
    if (npc.spriteId >= 0) {
      const sprite = rt.gSprites[npc.spriteId];
      if (sprite) sprite.y2 = 0;
    }
    return JUMP_FINISHED;
  }
  return 0;
}

/** 1:1 decomp `UpdateJumpAnim` (= via DoJumpSpecialSpriteMovement callback). */
function _UpdateJumpSpecialAnim(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const result = _DoJumpSpecialSpriteMovement(rt, npc);
  if (result === JUMP_HALFWAY) {
    const halfDist = _sJumpDisplacements[npc.jumpDistance] ?? 0;
    if (halfDist !== 0) {
      const dx = (DIR_TO_DX[npc.walkDirection] ?? 0) * halfDist;
      const dy = (DIR_TO_DY[npc.walkDirection] ?? 0) * halfDist;
      ShiftObjectEventCoords(npc, npc.currentCoordsX + dx, npc.currentCoordsY + dy);
    }
  } else if (result === JUMP_FINISHED) {
    ShiftStillObjectEventCoords(npc);
    return true;
  }
  return false;
}

/** 1:1 decomp `InitJumpSpecial` (event_object_movement.c) :
 *    InitJump(obj, sprite, direction, JUMP_DISTANCE_NORMAL, JUMP_TYPE_HIGH);
 *    StartSpriteAnim(sprite, GetJumpSpecialDirectionAnimNum(direction));
 *
 *  R3 debt : GetJumpSpecialDirectionAnimNum (= ANIM_JUMP_SPECIAL_X). Our
 *  _InitJump uses _npcStartWalkAnim (= GetMoveDirectionAnimNum). For full strict
 *  1:1 we would need ANIM_JUMP_SPECIAL. */
function _makeJumpSpecialAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitJump(rt, npc, dir, JUMP_DISTANCE_NORMAL, JUMP_TYPE_HIGH);
    }
    if (_UpdateJumpSpecialAnim(rt, npc)) {
      npc.actionStep = 2;
      _npcEndWalkAnim(rt, npc);
      return true;
    }
    return false;
  };
}

/** 1:1 decomp `DoJumpInPlaceAnim` (event_object_movement.c) :
 *    switch (DoJumpAnimStep) {
 *      case JUMP_FINISHED: return TRUE;
 *      case JUMP_HALFWAY:
 *        SetObjectEventDirection(GetOppositeDirection(movementDirection));
 *        SetStepAnim(GetMoveDirectionAnimNum(facingDirection));
 *      default: return FALSE;
 *    } */
function _UpdateJumpInPlaceAnim(rt: DecompRuntime, npc: ObjectEvent): boolean {
  const result = _DoJumpSpriteMovement(rt, npc);
  if (result === JUMP_FINISHED) return true;
  if (result === JUMP_HALFWAY) {
    // Swap to opposite direction at the halfway point.
    SetObjectEventDirection(npc, OPPOSITE_DIR[npc.movementDirection] ?? DIR_SOUTH);
    _npcStartWalkAnim(rt, npc, npc.facingDirection);
  }
  return false;
}

/** Factory for JumpInPlaceX_Y (alternating direction at the halfway point). */
function _makeJumpInPlaceAlternatingAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitJump(rt, npc, dir, JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_NORMAL);
      // 1:1 decomp InitJumpRegular (in-place also uses InitJumpRegular) : DoShadowFieldEffect.
      DoShadowFieldEffect(npc);
    }
    if (_UpdateJumpInPlaceAnim(rt, npc)) {
      npc.hasShadow = false;
      npc.actionStep = 2;
      _npcEndWalkAnim(rt, npc);
      return true;
    }
    return false;
  };
}

/** 1:1 decomp `AcroWheelieFaceDirection` (event_object_movement.c) :
 *    SetObjectEventDirection(direction);
 *    ShiftStillObjectEventCoords;
 *    SetStepAnim(GetAcroWheeliePedalDirectionAnimNum(direction));
 *    sprite->animPaused = TRUE;
 *    sActionFuncId = 1; */
function _makeAcroWheelieFaceAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    SetObjectEventDirection(npc, dir);
    ShiftStillObjectEventCoords(npc);
    if (npc.spriteId >= 0) {
      const sprite = rt.gSprites[npc.spriteId];
      if (sprite && sprite.anims) {
        StartSpriteAnim(sprite as never, sAcroWheeliePedalDirectionAnimNums[dir] ?? 0);
        sprite.animPaused = true;
      }
    }
    npc.actionStep = 1;
    return true;
  };
}

/** 1:1 decomp table `gMovementActionFuncs_AcroPopWheelieX` = [Step0, WaitSpriteAnim, PauseSpriteAnim] :
 *    Step0: StartSpriteAnimInDirection(obj, sprite, dir, GetAcroWheelieDirectionAnimNum(dir)); return FALSE.
 *    Step1 (WaitSpriteAnim): waits for sprite->animEnded → advances. Step2 (PauseSpriteAnim): animPaused=TRUE; return TRUE.
 *  ⚠️ The decomp advances the anim via AnimateSprites() (global per-frame tick) ; our port does NOT tick
 *  the player sprite elsewhere (only the `inanimate` ones) → WaitSpriteAnim advances the anim HERE
 *  (AnimateSprite) so that the one-shot pop wheelie anim [frame,frame,end] plays and sets animEnded.
 *  Without this : action never finished → held stuck → TryInterrupt freezes the wheelie input (bfc stays 0). */
function _makeAcroPopWheelieAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    const sprite = npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : null;
    if (npc.actionStep === 0) {
      SetObjectEventDirection(npc, dir);
      // 1:1 decomp StartSpriteAnimInDirection→SetAndStartSpriteAnim : clear animPaused (otherwise the
      // inherited paused anim — e.g. from the PauseSpriteAnim idle wheelie — does not advance → WaitSpriteAnim freezes).
      if (sprite && sprite.anims) { StartSpriteAnim(sprite as never, sAcroWheelieDirectionAnimNums[dir] ?? 0); sprite.animPaused = false; }
      npc.actionStep = 1;
      return false;
    }
    if (npc.actionStep === 1) {  // WaitSpriteAnim
      if (sprite && sprite.anims) {
        AnimateSprite(rt, sprite as never);
        if (sprite.animEnded) npc.actionStep = 2;
      } else {
        npc.actionStep = 2;
      }
      return false;
    }
    if (sprite) sprite.animPaused = true;  // PauseSpriteAnim
    return true;
  };
}

/** 1:1 decomp table `gMovementActionFuncs_AcroEndWheelieFaceX` = [Step0, WaitSpriteAnim, PauseSpriteAnim].
 *  Same as pop wheelie : one-shot end-wheelie anim advanced here (our port does not tick the player elsewhere). */
function _makeAcroEndWheelieFaceAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    const sprite = npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : null;
    if (npc.actionStep === 0) {
      SetObjectEventDirection(npc, dir);
      // 1:1 SetAndStartSpriteAnim : clear animPaused (the idle wheelie set animPaused=TRUE).
      if (sprite && sprite.anims) { StartSpriteAnim(sprite as never, sAcroEndWheelieDirectionAnimNums[dir] ?? 0); sprite.animPaused = false; }
      npc.actionStep = 1;
      return false;
    }
    if (npc.actionStep === 1) {  // WaitSpriteAnim
      if (sprite && sprite.anims) {
        AnimateSprite(rt, sprite as never);
        if (sprite.animEnded) npc.actionStep = 2;
      } else {
        npc.actionStep = 2;
      }
      return false;
    }
    if (sprite) sprite.animPaused = true;  // PauseSpriteAnim
    return true;
  };
}

/** 1:1 decomp `InitAcroWheelieJump` (event_object_movement.c) :
 *    InitJump(obj, sprite, dir, distance, type);
 *    StartSpriteAnimIfDifferent(sprite, GetAcroWheelieDirectionAnimNum(dir));
 *    DoShadowFieldEffect(obj);
 *
 *  For strict 1:1, uses _InitJump (= already ported) + StartSpriteAnim with
 *  ANIM_BUNNY_HOP_BACK_WHEEL_X. */
function _makeAcroWheelieJumpAction(dir: number, distance: number, type: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitJump(rt, npc, dir, distance, type);
      // 1:1 decomp : StartSpriteAnim wheelie instead of walk anim.
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite && sprite.anims) {
          StartSpriteAnim(sprite as never, sAcroWheelieDirectionAnimNums[dir] ?? 0);
        }
      }
      // 1:1 decomp InitAcroWheelieJump : DoShadowFieldEffect (jump shadow).
      DoShadowFieldEffect(npc);
    }
    if (_UpdateJumpAnim(rt, npc)) {
      npc.hasShadow = false;
      npc.actionStep = 2;
      _npcEndWalkAnim(rt, npc);
      return true;
    }
    return false;
  };
}

/** 1:1 decomp `MovementAction_AcroWheelieInPlaceX_Step0` :
 *    InitMoveInPlace(obj, sprite, dir, GetAcroWheeliePedalDirectionAnimNum(dir), 8);
 *    return MovementAction_WalkInPlace_Step1; */
function _makeAcroWheelieInPlaceAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      // InitMoveInPlace with wheelie pedal anim instead of walk anim.
      SetObjectEventDirection(npc, dir);
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite && sprite.anims) {
          StartSpriteAnim(sprite as never, sAcroWheeliePedalDirectionAnimNums[dir] ?? 0);
        }
      }
      npc.actionStep = 1;
      npc.actionTimer = 8;  // 1:1 decomp duration 8.
    }
    return _MovementAction_WalkInPlace_Step1(rt, npc);
  };
}

/** 1:1 decomp `InitAcroPopWheelie` (event_object_movement.c) :
 *    InitNpcForMovement(obj, sprite, dir, speed);
 *    StartSpriteAnim(GetAcroWheelieDirectionAnimNum(facingDirection));
 *    SeekSpriteAnim(sprite, 0); */
function _makeAcroPopWheelieMoveAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitNpcForMovement(rt, npc, dir, MOVE_SPEED_FAST_1);
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite && sprite.anims) {
          // 1:1 decomp : StartSpriteAnim(wheelie back wheel) + SeekSpriteAnim(0).
          StartSpriteAnim(sprite as never, sAcroWheelieDirectionAnimNums[dir] ?? 0);
        }
      }
    }
    return _MovementAction_WalkNormal_Step1(rt, npc);
  };
}

/** 1:1 decomp `InitAcroWheelieMove` (event_object_movement.c) :
 *    InitNpcForMovement(obj, sprite, dir, speed);
 *    SetStepAnimHandleAlternation(GetAcroWheeliePedalDirectionAnimNum(facingDirection)); */
function _makeAcroWheelieMoveAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitNpcForMovement(rt, npc, dir, MOVE_SPEED_FAST_1);
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite && sprite.anims) {
          // 1:1 decomp : SetStepAnim(moving wheelie pedal).
          StartSpriteAnim(sprite as never, sAcroWheeliePedalDirectionAnimNums[dir] ?? 0);
        }
      }
    }
    return _MovementAction_WalkNormal_Step1(rt, npc);
  };
}

/** 1:1 decomp `ST_OAM_AFFINE_*` (gba/oam.h) : affineMode values. */
const ST_OAM_AFFINE_OFF    = 0;
const ST_OAM_AFFINE_NORMAL = 1;
const ST_OAM_AFFINE_DOUBLE = 3;
void ST_OAM_AFFINE_NORMAL;

/** 1:1 decomp `ChangeSpriteAffineAnimIfDifferent(sprite, affineAnimNum)` (sprite.c) :
 *    if (sprite->affineAnims[sprite->affineAnimNum] != sprite->affineAnims[affineAnimNum])
 *        ChangeSpriteAffineAnim(sprite, affineAnimNum);
 *
 *  Our TS : set affineAnimNum + reset cmd index. */
function _ChangeSpriteAffineAnimIfDifferent(rt: DecompRuntime, npc: ObjectEvent, affineAnimNum: number): void {
  if (npc.spriteId < 0) return;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite) return;
  if (sprite.affineAnimNum !== affineAnimNum) {
    sprite.affineAnimNum = affineAnimNum;
    sprite.affineAnimCmdIndex = 0;
    sprite.affineAnimBeginning = true;
    sprite.affineAnimDelayCounter = 0;
  }
}

/** 1:1 decomp `MovementAction_InitAffineAnim_Step0` (event_object_movement.c) :
 *    sprite->oam.affineMode = ST_OAM_AFFINE_DOUBLE;
 *    InitSpriteAffineAnim(sprite);
 *    sprite->affineAnimPaused = TRUE;
 *    sprite->subspriteMode = SUBSPRITES_OFF;
 *    return TRUE;
 *
 *  H3.5 fix : wire fields sprite.affineMode + affineAnimPaused + subspriteMode
 *  strict 1:1. Minor R3 DEBT : InitSpriteAffineAnim cascade (= matrix alloc
 *  GBA OAM), not critical for the state machine. */
function _MovementAction_InitAffineAnim_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.affineMode = ST_OAM_AFFINE_DOUBLE;
      sprite.affineAnimPaused = true;
      sprite.subspriteMode = 'off';
      // Minor R3 DEBT : InitSpriteAffineAnim matrix alloc (= AllocOamMatrix).
    }
  }
  return true;
}

/** 1:1 decomp `MovementAction_ClearAffineAnim_Step0` :
 *    FreeOamMatrix(sprite->oam.matrixNum);
 *    sprite->oam.affineMode = ST_OAM_AFFINE_OFF;
 *    CalcCenterToCornerVec(sprite, sprite->oam.shape, sprite->oam.size, sprite->oam.affineMode);
 *    return TRUE;
 *
 *  H3.5 fix : wire affineMode = OFF strict 1:1. Minor R3 DEBT : FreeOamMatrix
 *  + CalcCenterToCornerVec cascade. */
function _MovementAction_ClearAffineAnim_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.affineMode = ST_OAM_AFFINE_OFF;
      // R3 DEBT : FreeOamMatrix(matrixNum) + CalcCenterToCornerVec.
    }
  }
  return true;
}

// ─── LevitateMovementTask strict 1:1 port (H3.2) ────────────────────────────
// Source : event_object_movement.c:8897-8932 + ApplyLevitateMovement (8907).
// Task data structure :
//   data[0..1] = objEventId pointer (= our TS : just objEventId number)
//   data[2] = timer (counter)
//   data[3] = direction (initially 0xFFFF = -1 signed, toggle ±1)

interface _LevitateTaskState {
  objEventId: number;
  timer: number;       // task.data[2]
  direction: number;   // task.data[3] : -1 or +1
}

/** 1:1 decomp tasks levitate registry. Keyed by objEventId (= our TS proxy
 *  for the task ID, stored in npc.warpArrowSpriteId). */
const _sLevitateTasksByObjEventId: Map<number, _LevitateTaskState> = new Map();

/** 1:1 decomp `CreateLevitateMovementTask(objectEvent)` (event_object_movement.c:8897) :
 *    taskId = CreateTask(ApplyLevitateMovement, 0xFF);
 *    StoreWordInTwoHalfwords(&task->data[0], (u32)objectEvent);
 *    objectEvent->warpArrowSpriteId = taskId;
 *    task->data[3] = 0xFFFF;  // = -1 signed */
function _CreateLevitateMovementTask(npc: ObjectEvent): void {
  // Find objEventId via lookup in gObjectEvents.
  let objEventId = -1;
  for (let i = 0; i < gObjectEvents.length; i++) {
    if (gObjectEvents[i] === npc) { objEventId = i; break; }
  }
  if (objEventId < 0) return;
  _sLevitateTasksByObjEventId.set(objEventId, {
    objEventId,
    timer: 0,
    direction: -1,  // 0xFFFF = -1 signed
  });
  npc.warpArrowSpriteId = objEventId;  // = task ID proxy
}

/** 1:1 decomp `DestroyLevitateMovementTask(taskId)` (event_object_movement.c:8925) :
 *    DestroyTask(taskId). */
function _DestroyLevitateMovementTask(taskId: number): void {
  _sLevitateTasksByObjEventId.delete(taskId);
}

/** 1:1 decomp `ApplyLevitateMovement(taskId)` (event_object_movement.c:8907) :
 *    sprite = &gSprites[objectEvent->spriteId];
 *    if (!(task->data[2] & 3)) sprite->y2 += task->data[3];
 *    if (!(task->data[2] & 15)) task->data[3] = -task->data[3];
 *    task->data[2]++;
 *
 *  Called per-frame from `ApplyLevitateMovement_TickAll`. */
function _ApplyLevitateMovement(rt: DecompRuntime, state: _LevitateTaskState): void {
  const npc = gObjectEvents[state.objEventId];
  if (!npc || !npc.active) return;
  if (npc.spriteId < 0) return;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite) return;

  if ((state.timer & 3) === 0) sprite.y2 += state.direction;
  if ((state.timer & 15) === 0) state.direction = -state.direction;
  state.timer++;
}

/** Tick all active levitate tasks per-frame. To call from the scene tick
 *  loop (= OverworldScene). */
export function ApplyLevitateMovement_TickAll(rt: DecompRuntime): void {
  for (const state of _sLevitateTasksByObjEventId.values()) {
    _ApplyLevitateMovement(rt, state);
  }
}

/** Full reset of the levitate task registry — call on map switch / scene reset. */
export function ResetLevitateMovementTasks(): void {
  _sLevitateTasksByObjEventId.clear();
}

/** 1:1 decomp `MovementAction_Levitate_Step0` (event_object_movement.c:7292) :
 *    CreateLevitateMovementTask(objectEvent);
 *    sprite->sActionFuncId = 1;
 *    return TRUE; */
function _MovementAction_Levitate_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  _CreateLevitateMovementTask(npc);
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_StopLevitate_Step0` (event_object_movement.c:7299) :
 *    DestroyLevitateMovementTask(objectEvent->warpArrowSpriteId);
 *    sprite->y2 = 0;
 *    sActionFuncId = 1; return TRUE; */
function _MovementAction_StopLevitate_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  _DestroyLevitateMovementTask(npc.warpArrowSpriteId);
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.y2 = 0;
  }
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_StopLevitateAtTop_Step0` (event_object_movement.c:7307) :
 *    if (sprite->y2 == 0) {
 *        DestroyLevitateMovementTask(objectEvent->warpArrowSpriteId);
 *        sActionFuncId = 1; return TRUE;
 *    }
 *    return FALSE; */
function _MovementAction_StopLevitateAtTop_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite && sprite.y2 === 0) {
      _DestroyLevitateMovementTask(npc.warpArrowSpriteId);
      npc.actionStep = 1;
      return true;
    }
  }
  return false;
}

// ─── Figure8Anim strict 1:1 port (H3.3) ──────────────────────────────────────
// Source : event_object_movement.c:6810 InitFigure8Anim + 6816 DoFigure8Anim +
// 8349 sFigure8XOffsets[72] + 8361 sFigure8YOffsets[72] + 8383
// InitSpriteForFigure8Anim + 8389 AnimateSpriteInFigure8.

/** 1:1 decomp `FIGURE_8_LENGTH` = 72 (event_object_movement.c). */
const FIGURE_8_LENGTH = 72;

/** 1:1 decomp `sFigure8XOffsets[72]` (event_object_movement.c:8349). */
const _sFigure8XOffsets: readonly number[] = [
   1, 2, 2, 2, 2, 2, 2, 2,
   2, 2, 2, 1, 2, 2, 1, 2,
   2, 1, 2, 2, 1, 2, 1, 1,
   2, 1, 1, 2, 1, 1, 2, 1,
   1, 2, 1, 1, 1, 1, 1, 1,
   1, 1, 1, 1, 1, 1, 1, 1,
   0, 1, 1, 1, 0, 1, 1, 0,
   1, 0, 1, 0, 1, 0, 0, 0,
   0, 1, 0, 0, 0, 0, 0, 0,
];

/** 1:1 decomp `sFigure8YOffsets[72]` (event_object_movement.c:8361). */
const _sFigure8YOffsets: readonly number[] = [
   0,  0,  1,  0,  0,  1,  0,  0,
   1,  0,  1,  1,  0,  1,  1,  0,
   1,  1,  0,  1,  1,  0,  1,  1,
   0,  0,  1,  0,  0,  1,  0,  0,
   1,  0,  0,  0,  0,  0,  0,  0,
   0,  0,  0,  0,  0,  0,  0,  0,
   0,  0, -1,  0,  0, -1,  0,  0,
  -1,  0, -1, -1,  0, -1, -1,  0,
  -1, -1, -1, -1, -1, -1, -1, -2,
];

/** 1:1 decomp `InitSpriteForFigure8Anim` (event_object_movement.c:8383) :
 *    sprite->data[6] = 0;
 *    sprite->data[7] = 0; */
function _InitSpriteForFigure8Anim(npc: ObjectEvent): void {
  npc.figure8Idx = 0;
  npc.figure8Phase = 0;
}

/** 1:1 decomp `InitFigure8Anim` (event_object_movement.c:6810) :
 *    InitSpriteForFigure8Anim(sprite);
 *    sprite->animPaused = FALSE; */
function _InitFigure8Anim(rt: DecompRuntime, npc: ObjectEvent): void {
  _InitSpriteForFigure8Anim(npc);
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.animPaused = false;
  }
}

/** 1:1 decomp `AnimateSpriteInFigure8(sprite)` (event_object_movement.c:8389) :
 *    switch (sprite->data[7]) {  // = npc.figure8Phase
 *      case 0: sprite->x2 += GetFigure8XOffset(data[6]); y2 += GetFigure8YOffset(data[6]); break;
 *      case 1: sprite->x2 -= GetFigure8XOffset((FIGURE_8_LENGTH-1) - data[6]); y2 += GetFigure8YOffset(...); break;
 *      case 2: sprite->x2 -= GetFigure8XOffset(data[6]); y2 += GetFigure8YOffset(data[6]); break;
 *      case 3: sprite->x2 += GetFigure8XOffset((FIGURE_8_LENGTH-1) - data[6]); y2 += GetFigure8YOffset(...); break;
 *    }
 *    if (++data[6] == FIGURE_8_LENGTH) { data[6]=0; data[7]++; }
 *    if (data[7] == 4) { y2=0; x2=0; finished=TRUE; } */
function _AnimateSpriteInFigure8(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId < 0) return true;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite) return true;

  // x2 field — our DecompSprite has x2 (cf. decomp-runtime.ts).
  const idx = npc.figure8Idx;
  const idxReverse = (FIGURE_8_LENGTH - 1) - idx;
  switch (npc.figure8Phase) {
    case 0:
      sprite.x2 += _sFigure8XOffsets[idx] ?? 0;
      sprite.y2 += _sFigure8YOffsets[idx] ?? 0;
      break;
    case 1:
      sprite.x2 -= _sFigure8XOffsets[idxReverse] ?? 0;
      sprite.y2 += _sFigure8YOffsets[idxReverse] ?? 0;
      break;
    case 2:
      sprite.x2 -= _sFigure8XOffsets[idx] ?? 0;
      sprite.y2 += _sFigure8YOffsets[idx] ?? 0;
      break;
    case 3:
      sprite.x2 += _sFigure8XOffsets[idxReverse] ?? 0;
      sprite.y2 += _sFigure8YOffsets[idxReverse] ?? 0;
      break;
  }
  npc.figure8Idx++;
  if (npc.figure8Idx === FIGURE_8_LENGTH) {
    npc.figure8Idx = 0;
    npc.figure8Phase++;
  }
  if (npc.figure8Phase === 4) {
    sprite.x2 = 0;
    sprite.y2 = 0;
    return true;
  }
  return false;
}

/** 1:1 decomp `DoFigure8Anim` (event_object_movement.c:6816) :
 *    if (AnimateSpriteInFigure8) {
 *      ShiftStillObjectEventCoords + triggerGroundEffectsOnStop +
 *      sprite->animPaused = TRUE; return TRUE;
 *    }
 *    return FALSE; */
function _DoFigure8Anim(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (_AnimateSpriteInFigure8(rt, npc)) {
    ShiftStillObjectEventCoords(npc);
    if (npc.spriteId >= 0) {
      const sprite = rt.gSprites[npc.spriteId];
      if (sprite) sprite.animPaused = true;
    }
    return true;
  }
  return false;
}

/** 1:1 decomp `MovementAction_Figure8_Step0` (event_object_movement.c:6828) +
 *  Step1 (6835). Step0 init + chain to Step1. Step1 tick DoFigure8Anim. */
function _MovementAction_Figure8(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.actionStep === 0) {
    _InitFigure8Anim(rt, npc);
    npc.actionStep = 1;
  }
  if (_DoFigure8Anim(rt, npc)) {
    npc.actionStep = 2;
    return true;
  }
  return false;
}

// H3.1 : `_makeWalkDownAffineAction` removed (= used a MOVE_SPEED_SLOWER hack).
// Replaced by `_makeWalkDownAffineActionStrict` which uses the InitWalkSlow path
// with strict 1:1 architecture. Cf. defs above.

/** 1:1 decomp `MovementAction_RevealTrainer_Step0` (event_object_movement.c) :
 *    if (objectEvent->movementType == MOVEMENT_TYPE_BURIED) {
 *      SetBuriedTrainerMovement(objectEvent); return FALSE;
 *    }
 *    sActionFuncId = 1; return MovementAction_RevealTrainer_Step1.
 *
 *  Step1 : if (UpdateRevealDisguise) { sActionFuncId=2; return TRUE; }
 *  return FALSE.
 *
 *  H3 debt cascade : SetBuriedTrainerMovement + UpdateRevealDisguise +
 *  Disguise/Buried sub-systems. State machine partially ported. */
function _MovementAction_RevealTrainer_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  // 1:1 decomp `MovementAction_RevealTrainer_Step0` (event_object_movement.c:6503) :
  //   if (movementType == MOVEMENT_TYPE_BURIED) { SetBuriedTrainerMovement(obj); return FALSE; }
  //   if (movementType != TREE_DISGUISE && != MOUNTAIN_DISGUISE) { sActionFuncId=2; return TRUE; }
  //   StartRevealDisguise(obj); sActionFuncId=1; return MovementAction_RevealTrainer_Step1(...);
  if (npc.movementType === 'MOVEMENT_TYPE_BURIED') {
    // SetBuriedTrainerMovement lives in trainer_see.ts (module that owns the
    // TRSEE machine) → globalThis bridge to avoid the ESM cycle eom↔trainer_see.
    const g = globalThis as { __trainerSee?: { SetBuriedTrainerMovement?: (o: ObjectEvent) => void } };
    g.__trainerSee?.SetBuriedTrainerMovement?.(npc);
    return false;
  }
  if (npc.movementType !== 'MOVEMENT_TYPE_TREE_DISGUISE' && npc.movementType !== 'MOVEMENT_TYPE_MOUNTAIN_DISGUISE') {
    // NORMAL trainer path (route 102/103…) : instant reveal, action finished.
    npc.actionStep = 2;
    return true;
  }
  // DEBT : StartRevealDisguise/UpdateRevealDisguise (tree/mountain disguise
  // animation) not ported — the action ends here (the disguised trainer does not
  // have its reveal animation yet). Only concerns the rare disguised NPCs
  // (tree/mountain), not the normal trainer aggro.
  npc.actionStep = 2;
  return true;
}

/** 1:1 decomp `MovementAction_WalkLeftAffine_Step0` / `_WalkRightAffine_Step0` :
 *    InitMovementNormal(obj, sprite, DIR_WEST/EAST, MOVE_SPEED_FAST_1);
 *    sprite->affineAnimPaused = FALSE;
 *    ChangeSpriteAffineAnimIfDifferent(sprite, 2 or 3);
 *    return Step1; */
function _makeWalkAffineAction(dir: number, affineAnimId: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitNpcForMovement(rt, npc, dir, MOVE_SPEED_FAST_1);
      // H3.5 strict 1:1 : sprite.affineAnimPaused = FALSE +
      // ChangeSpriteAffineAnimIfDifferent(sprite, affineAnimId).
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite) sprite.affineAnimPaused = false;
      }
      _ChangeSpriteAffineAnimIfDifferent(rt, npc, affineAnimId);
    }
    return _MovementAction_WalkNormal_Step1(rt, npc);
  };
}

/** 1:1 decomp `DISPLAY_HEIGHT = 160` (gba/io_reg.h). */
const DISPLAY_HEIGHT = 160;

/** 1:1 decomp `MovementAction_FlyUp_Step0` :
 *    sprite->y2 = 0; sprite->sActionFuncId++; return FALSE; */
function _MovementAction_FlyUp_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.y2 = 0;
  }
  npc.actionStep = 1;
  return false;
}

/** 1:1 decomp `MovementAction_FlyUp_Step1` :
 *    sprite->y2 -= 8;
 *    if (sprite->y2 == -DISPLAY_HEIGHT) sActionFuncId++;
 *    return FALSE; */
function _MovementAction_FlyUp_Step1(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.y2 -= 8;
      if (sprite.y2 === -DISPLAY_HEIGHT) {
        npc.actionStep = 2;
      }
    }
  }
  return false;
}

/** 1:1 decomp `MovementAction_FlyDown_Step0` :
 *    sprite->y2 = -DISPLAY_HEIGHT; sActionFuncId++; return FALSE; */
function _MovementAction_FlyDown_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.y2 = -DISPLAY_HEIGHT;
  }
  npc.actionStep = 1;
  return false;
}

/** 1:1 decomp `MovementAction_FlyDown_Step1` :
 *    sprite->y2 += 8; if (!sprite->y2) sActionFuncId++; return FALSE; */
function _MovementAction_FlyDown_Step1(rt: DecompRuntime, npc: ObjectEvent): boolean {
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.y2 += 8;
      if (sprite.y2 === 0) {
        npc.actionStep = 2;
      }
    }
  }
  return false;
}

/** 1:1 decomp `MovementAction_Fly_Finish` :
 *    return TRUE (= action done sentinel). */
function _MovementAction_Fly_Finish(_rt: DecompRuntime, _npc: ObjectEvent): boolean {
  return true;
}

/** FlyUp factory combining Step0+Step1+Finish (= sActionFuncId dispatcher). */
function _makeFlyUpAction(): MovementActionFunc {
  return (rt, npc) => {
    switch (npc.actionStep) {
      case 0: return _MovementAction_FlyUp_Step0(rt, npc);
      case 1: return _MovementAction_FlyUp_Step1(rt, npc);
      default: return _MovementAction_Fly_Finish(rt, npc);
    }
  };
}

/** FlyDown factory combining Step0+Step1+Finish. */
function _makeFlyDownAction(): MovementActionFunc {
  return (rt, npc) => {
    switch (npc.actionStep) {
      case 0: return _MovementAction_FlyDown_Step0(rt, npc);
      case 1: return _MovementAction_FlyDown_Step1(rt, npc);
      default: return _MovementAction_Fly_Finish(rt, npc);
    }
  };
}

/** 1:1 decomp struct `sLockedAnimObjectEvents` (event_object_movement.c).
 *  Tracks localIds of NPCs having anim locked. AllocZeroed in LockAnim_Step0,
 *  freed when count=0 in UnlockAnim_Step0. */
const _sLockedAnimLocalIds: Set<number> = new Set();

/** 1:1 decomp `MovementAction_LockAnim_Step0` (event_object_movement.c) :
 *    Track localId in sLockedAnimObjectEvents + sActionFuncId = 1.
 *    Return TRUE. */
function _MovementAction_LockAnim_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  _sLockedAnimLocalIds.add(npc.localId);
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `MovementAction_UnlockAnim_Step0` (event_object_movement.c) :
 *    Remove localId from sLockedAnimObjectEvents + sActionFuncId = 1.
 *    Free sLockedAnimObjectEvents if count == 0. */
function _MovementAction_UnlockAnim_Step0(_rt: DecompRuntime, npc: ObjectEvent): boolean {
  _sLockedAnimLocalIds.delete(npc.localId);
  npc.actionStep = 1;
  return true;
}

/** 1:1 decomp `InitAcroEndWheelie` (event_object_movement.c) :
 *    InitNpcForMovement(obj, sprite, dir, speed);
 *    StartSpriteAnim(GetAcroEndWheelieDirectionAnimNum(facingDirection));
 *    SeekSpriteAnim(sprite, 0);
 *
 *  MovementAction_AcroEndWheelieMoveX_Step0 = InitAcroEndWheelie + Step1. */
function _makeAcroEndWheelieMoveAction(dir: number): MovementActionFunc {
  return (rt, npc) => {
    if (npc.actionStep === 0) {
      _InitNpcForMovement(rt, npc, dir, MOVE_SPEED_FAST_1);
      if (npc.spriteId >= 0) {
        const sprite = rt.gSprites[npc.spriteId];
        if (sprite && sprite.anims) {
          // 1:1 decomp : StartSpriteAnim(standing wheelie back wheel anim) + SeekSpriteAnim(0).
          StartSpriteAnim(sprite as never, sAcroEndWheelieDirectionAnimNums[dir] ?? 0);
        }
      }
    }
    return _MovementAction_WalkNormal_Step1(rt, npc);
  };
}

/** 1:1 decomp `MovementAction_StartAnimInDirection_Step0` (event_object_movement.c) :
 *    StartSpriteAnimInDirection(obj, sprite, movementDirection, sprite->animNum);
 *    return FALSE;
 *
 *  StartSpriteAnimInDirection (3958) : SetObjectEventDirection + StartSpriteAnim. */
function _MovementAction_StartAnimInDirection_Step0(rt: DecompRuntime, npc: ObjectEvent): boolean {
  // STRICT 1:1 decomp `gMovementActionFuncs_StartAnimInDirection[]` (movement_action_func_tables.h:990) :
  //   [0] MovementAction_StartAnimInDirection_Step0 (launches the current anim, sActionFuncId=1)
  //   [1] MovementAction_WaitSpriteAnim (waits for SpriteAnimEnded → sActionFuncId=2, return TRUE = FINISH)
  //   [2] MovementAction_PauseSpriteAnim
  // Our table flattens the sActionFuncIds into `npc.actionStep`. BEFORE (H1 DEBT) : only Step0 →
  // the held NEVER finished (heldMovementFinished stayed FALSE) → blocked e.g. the field-move
  // pose of the surf mount (SurfFieldEffect_ShowMon waits for ObjectEventCheckHeldMovementStatus).
  // ⚠️ The PLAYER's object-event slot has spriteId=-1 (its visual sprite is on gPlayerAvatar.spriteId,
  // cf. the special case of the TickObjectEventMovements tick). Without this same special case here, `sprite`=null
  // for the player → the pose anim never starts → `animEnded` never TRUE → held 57 never finished
  // (= the FLY/Surf field-move pose stayed stuck on the player).
  const sprite = npc.isPlayer
    ? (gPlayerAvatar.spriteId >= 0 ? rt.gSprites[gPlayerAvatar.spriteId] : null)
    : (npc.spriteId >= 0 ? rt.gSprites[npc.spriteId] : null);
  if (npc.actionStep === 0) {
    // 1:1 `StartSpriteAnimInDirection` (event_object_movement.c:6084) : SetAndStartSpriteAnim(animNum, 0)
    // (restarts the current anim from frame 0) + SetObjectEventDirection + sActionFuncId = 1.
    // `SetAndStartSpriteAnim` (event_object_movement.c:8549) does : animNum=animNum ; animPaused=FALSE ;
    // SeekSpriteAnim(0). The `animPaused = FALSE` is CRITICAL : `UpdateMovementNormal` (end of step) leaves
    // the sprite with `animPaused=TRUE` → without this clear, the pose anim never replays → `SpriteAnimEnded`
    // never TRUE → held never finished (e.g. surf mount field-move pose stuck after a walk).
    SetObjectEventDirection(npc, npc.movementDirection);
    if (sprite) {
      sprite.animPaused = false;
      sprite.animBeginning = true;
      sprite.animEnded = false;
      sprite.animCmdIndex = 0;
      sprite.animDelayCounter = 0;
    }
    npc.actionStep = 1;
    return false;
  }
  if (npc.actionStep === 1) {
    // 1:1 `MovementAction_WaitSpriteAnim` (event_object_movement.c:6097) : SpriteAnimEnded → finish.
    if (sprite && sprite.animEnded) {
      npc.actionStep = 2;
      return true;  // heldMovementFinished = TRUE
    }
    return false;
  }
  // 1:1 `MovementAction_PauseSpriteAnim` (sActionFuncId 2) — freezes the anim (held pose).
  if (sprite) sprite.animPaused = true;
  return false;
}

// ─── gMovementActionFuncs[256] dispatch table (H1) ──────────────────────────
// strict 1:1 decomp `gMovementActionFuncs_X` arrays (event_object_movement.c
// :5101+) + `MovementAction_X_StepN` callbacks. The decomp has a table of 256
// entries indexed by MOVEMENT_ACTION_*, each entry being an array of
// Step0/Step1/Step2 callback pointers. Our TS simplifies it into a single
// function per action that manages its state via npc.movementStep (= sActionFuncId).
//
// Dispatch source : `ObjectEventExecHeldMovementAction` (event_object_movement.c) :
//   bool8 ObjectEventExecHeldMovementAction(struct ObjectEvent *objectEvent, struct Sprite *sprite)
//   {
//       u8 actionId = ObjectEventGetHeldMovementActionId(objectEvent);
//       if (actionId != MOVEMENT_ACTION_NONE) {
//           if (gMovementActionFuncs_X[actionId][sprite->data[2]](objectEvent, sprite))
//               return TRUE;
//       }
//       return FALSE;
//   }
//
// Our infra : `gMovementActionFuncs[movementActionId]` returns the callback
// which can be multi-step (= tracked via npc.movementStep). When the action is done,
// the callback returns TRUE → set heldMovementFinished = TRUE.
//
// Port status (= 4/160 actions fully strictly ported) :
//   ✅ FACE_DOWN/UP/LEFT/RIGHT (G15)
//   ⏳ WALK_NORMAL/SLOW/FAST/FASTER_X (= string-based _tickWalk path remains active)
//   ⏳ JUMP/JUMP_2/JUMP_SPECIAL/JUMP_IN_PLACE_X
//   ⏳ DELAY_1/2/4/8/16
//   ⏳ ~150 other actions (LOCK_FACING, EXCLAIM_EMOTE, ROCK_SMASH_BREAK, etc.)
//
// Incremental migration : actions not yet ported via numeric dispatch
// return done=TRUE immediately (= safe no-op) ; the string-based _tickWalk
// applymovement system keeps handling most cases in parallel.

/** 1:1 decomp `MovementActionFunc` = bool8 (*)(struct ObjectEvent*, struct Sprite*).
 *  Returns TRUE when the action is done (= multi-step finished). */
type MovementActionFunc = (rt: DecompRuntime, npc: ObjectEvent) => boolean;

/** No-op sentinel : marks the action done imm to avoid a freeze + signals
 *  that the action is not (yet) ported strictly 1:1. */
const _movementActionNoOp: MovementActionFunc = (_rt, _npc) => true;

/** 1:1 decomp `gMovementActionFuncs[256]` array. Indexed by MOVEMENT_ACTION_*.
 *  Unported actions = `_movementActionNoOp` (= safe immediate done).
 *  H1.X debt : progressive migration to full strict 1:1 numeric dispatch
 *  (= ~160 actions to port, multi-batch). */
const gMovementActionFuncs: MovementActionFunc[] = new Array(256).fill(_movementActionNoOp);
// H1.1 : FACE_X actions (= already ported via G15).
gMovementActionFuncs[MOVEMENT_ACTION_FACE_DOWN]  = _MovementAction_FaceDown_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_FACE_UP]    = _MovementAction_FaceUp_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_FACE_LEFT]  = _MovementAction_FaceLeft_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_FACE_RIGHT] = _MovementAction_FaceRight_Step0;
// H1.2 : DELAY actions strict 1:1 decomp event_object_movement.c:5168-5185.
gMovementActionFuncs[MOVEMENT_ACTION_DELAY_1]  = _makeDelayAction(1);
gMovementActionFuncs[MOVEMENT_ACTION_DELAY_2]  = _makeDelayAction(2);
gMovementActionFuncs[MOVEMENT_ACTION_DELAY_4]  = _makeDelayAction(4);
gMovementActionFuncs[MOVEMENT_ACTION_DELAY_8]  = _makeDelayAction(8);
gMovementActionFuncs[MOVEMENT_ACTION_DELAY_16] = _makeDelayAction(16);
// H1.3 + H3.1 fix : WALK_NORMAL/FAST/FASTER actions strict 1:1 via
// InitMovementNormal path (= MOVE_SPEED_NORMAL=0, FAST_1=1, FAST_2=2,
// FASTER=3, FASTEST=4). WALK_SLOW_X SEPARATE path via InitWalkSlow + UpdateWalkSlow
// (= H3.1 architectural fix, no more speed=SLOWER=5 hack in MOVE_SPEED).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_DOWN]    = _makeWalkSlowAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_UP]      = _makeWalkSlowAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_LEFT]    = _makeWalkSlowAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_RIGHT]   = _makeWalkSlowAction(DIR_EAST);
// WALK_NORMAL = MOVE_SPEED_NORMAL (= 16 frames/tile = 1 px/frame).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_DOWN]  = _makeWalkAction(DIR_SOUTH, 0);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_UP]    = _makeWalkAction(DIR_NORTH, 0);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_LEFT]  = _makeWalkAction(DIR_WEST,  0);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_RIGHT] = _makeWalkAction(DIR_EAST,  0);
// WALK_FAST = MOVE_SPEED_FAST_1 (= 12 frames/tile).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FAST_DOWN]    = _makeWalkAction(DIR_SOUTH, 1);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FAST_UP]      = _makeWalkAction(DIR_NORTH, 1);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FAST_LEFT]    = _makeWalkAction(DIR_WEST,  1);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FAST_RIGHT]   = _makeWalkAction(DIR_EAST,  1);
// WALK_FASTER = MOVE_SPEED_FAST_2 (= 8 frames/tile).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FASTER_DOWN]  = _makeWalkAction(DIR_SOUTH, 2);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FASTER_UP]    = _makeWalkAction(DIR_NORTH, 2);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FASTER_LEFT]  = _makeWalkAction(DIR_WEST,  2);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_FASTER_RIGHT] = _makeWalkAction(DIR_EAST,  2);
// H1.4 : LOCK_FACING_DIRECTION / UNLOCK_FACING_DIRECTION (= scripted face lock).
gMovementActionFuncs[MOVEMENT_ACTION_LOCK_FACING_DIRECTION]   = _MovementAction_LockFacingDirection_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_UNLOCK_FACING_DIRECTION] = _MovementAction_UnlockFacingDirection_Step0;
// H1.5 : SET_INVISIBLE / SET_VISIBLE / ENABLE/DISABLE_JUMP_LANDING_GROUND_EFFECT.
gMovementActionFuncs[MOVEMENT_ACTION_SET_INVISIBLE] = _MovementAction_SetInvisible_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_SET_VISIBLE]   = _MovementAction_SetVisible_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_ENABLE_JUMP_LANDING_GROUND_EFFECT]  = _MovementAction_EnableJumpLandingGroundEffect_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_DISABLE_JUMP_LANDING_GROUND_EFFECT] = _MovementAction_DisableJumpLandingGroundEffect_Step0;
// H1.6 : WALK_IN_PLACE_SLOW/NORMAL/FAST/FASTER_X (16 actions, durations 32/16/8/4).
// 1:1 decomp `InitMoveInPlace` (event_object_movement.c:5704) + WalkInPlace_Step1 (5713).
// SLOW + NORMAL : NORMAL anim (GetMoveDirectionAnimNum, 8f/cmd). FAST : FAST anim (4f/cmd).
// FASTER : FASTER anim (2f/cmd). 1:1 decomp MovementAction_WalkInPlace{Slow,Normal,Fast,Faster}X_Step0.
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_DOWN]    = _makeWalkInPlaceAction(DIR_SOUTH, GetMoveDirectionAnimNum(DIR_SOUTH),       32, true);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_UP]      = _makeWalkInPlaceAction(DIR_NORTH, GetMoveDirectionAnimNum(DIR_NORTH),       32, true);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_LEFT]    = _makeWalkInPlaceAction(DIR_WEST,  GetMoveDirectionAnimNum(DIR_WEST),        32, true);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_RIGHT]   = _makeWalkInPlaceAction(DIR_EAST,  GetMoveDirectionAnimNum(DIR_EAST),        32, true);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_DOWN]  = _makeWalkInPlaceAction(DIR_SOUTH, GetMoveDirectionAnimNum(DIR_SOUTH),       16);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_UP]    = _makeWalkInPlaceAction(DIR_NORTH, GetMoveDirectionAnimNum(DIR_NORTH),       16);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_LEFT]  = _makeWalkInPlaceAction(DIR_WEST,  GetMoveDirectionAnimNum(DIR_WEST),        16);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_RIGHT] = _makeWalkInPlaceAction(DIR_EAST,  GetMoveDirectionAnimNum(DIR_EAST),        16);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FAST_DOWN]    = _makeWalkInPlaceAction(DIR_SOUTH, GetMoveDirectionFastAnimNum(DIR_SOUTH),    8);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FAST_UP]      = _makeWalkInPlaceAction(DIR_NORTH, GetMoveDirectionFastAnimNum(DIR_NORTH),    8);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FAST_LEFT]    = _makeWalkInPlaceAction(DIR_WEST,  GetMoveDirectionFastAnimNum(DIR_WEST),     8);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FAST_RIGHT]   = _makeWalkInPlaceAction(DIR_EAST,  GetMoveDirectionFastAnimNum(DIR_EAST),     8);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_DOWN]  = _makeWalkInPlaceAction(DIR_SOUTH, GetMoveDirectionFasterAnimNum(DIR_SOUTH),  4);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_UP]    = _makeWalkInPlaceAction(DIR_NORTH, GetMoveDirectionFasterAnimNum(DIR_NORTH),  4);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_LEFT]  = _makeWalkInPlaceAction(DIR_WEST,  GetMoveDirectionFasterAnimNum(DIR_WEST),   4);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_RIGHT] = _makeWalkInPlaceAction(DIR_EAST,  GetMoveDirectionFasterAnimNum(DIR_EAST),   4);
// H1.7 : SET_FIXED_PRIORITY / CLEAR_FIXED_PRIORITY / START_ANIM_IN_DIRECTION.
gMovementActionFuncs[MOVEMENT_ACTION_SET_FIXED_PRIORITY]      = _MovementAction_SetFixedPriority_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_CLEAR_FIXED_PRIORITY]    = _MovementAction_ClearFixedPriority_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_START_ANIM_IN_DIRECTION] = _MovementAction_StartAnimInDirection_Step0;
// H1.8 : RIDE_WATER_CURRENT_X (= speed FAST_2, 8 frames/tile).
// Source : MovementAction_RideWaterCurrentDown_Step0 (InitMovementNormal + MOVE_SPEED_FAST_2).
gMovementActionFuncs[MOVEMENT_ACTION_RIDE_WATER_CURRENT_DOWN]  = _makeWalkAction(DIR_SOUTH, 2);
gMovementActionFuncs[MOVEMENT_ACTION_RIDE_WATER_CURRENT_UP]    = _makeWalkAction(DIR_NORTH, 2);
gMovementActionFuncs[MOVEMENT_ACTION_RIDE_WATER_CURRENT_LEFT]  = _makeWalkAction(DIR_WEST,  2);
gMovementActionFuncs[MOVEMENT_ACTION_RIDE_WATER_CURRENT_RIGHT] = _makeWalkAction(DIR_EAST,  2);
// H1.8 : SLIDE_X (= speed FASTEST, 4 frames/tile, ice tiles).
// Source : MovementAction_SlideDown_Step0 (InitMovementNormal + MOVE_SPEED_FASTEST).
gMovementActionFuncs[MOVEMENT_ACTION_SLIDE_DOWN]  = _makeWalkAction(DIR_SOUTH, 4);
gMovementActionFuncs[MOVEMENT_ACTION_SLIDE_UP]    = _makeWalkAction(DIR_NORTH, 4);
gMovementActionFuncs[MOVEMENT_ACTION_SLIDE_LEFT]  = _makeWalkAction(DIR_WEST,  4);
gMovementActionFuncs[MOVEMENT_ACTION_SLIDE_RIGHT] = _makeWalkAction(DIR_EAST,  4);
// H1.9 : PLAYER_RUN_X (= speed FAST_1, 8 frames/tile, running) — 1:1 StartRunningAnim
// (GetRunningDirectionAnimNum = ANIM_RUN_X, frames running 9-17). Cf. _makePlayerRunAction.
gMovementActionFuncs[MOVEMENT_ACTION_PLAYER_RUN_DOWN]  = _makePlayerRunAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_PLAYER_RUN_UP]    = _makePlayerRunAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_PLAYER_RUN_LEFT]  = _makePlayerRunAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_PLAYER_RUN_RIGHT] = _makePlayerRunAction(DIR_EAST);
// H1.10 : WALK_NORMAL_DIAGONAL_X / WALK_SLOW_DIAGONAL_X (8 actions).
// Source : MovementAction_WalkNormalDiagonalUpLeft_Step0 (InitMovementNormal + DIR_NORTHWEST).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_UP_LEFT]    = _makeWalkAction(DIR_NORTHWEST, 0);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_UP_RIGHT]   = _makeWalkAction(DIR_NORTHEAST, 0);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_DOWN_LEFT]  = _makeWalkAction(DIR_SOUTHWEST, 0);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_NORMAL_DIAGONAL_DOWN_RIGHT] = _makeWalkAction(DIR_SOUTHEAST, 0);
// H3.1 fix : WALK_SLOW_DIAGONAL_X also use the InitWalkSlow path (= 1:1 decomp
// MovementAction_WalkSlowDiagonalX_Step0 → InitWalkSlow + UpdateWalkSlow).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_UP_LEFT]      = _makeWalkSlowAction(DIR_NORTHWEST);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_UP_RIGHT]     = _makeWalkSlowAction(DIR_NORTHEAST);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_DOWN_LEFT]    = _makeWalkSlowAction(DIR_SOUTHWEST);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_SLOW_DIAGONAL_DOWN_RIGHT]   = _makeWalkSlowAction(DIR_SOUTHEAST);
// H1.11 : DISABLE/RESTORE_ANIMATION + HIDE/SHOW_REFLECTION + FACE_ORIGINAL_DIRECTION.
gMovementActionFuncs[MOVEMENT_ACTION_DISABLE_ANIMATION]        = _MovementAction_DisableAnimation_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_RESTORE_ANIMATION]        = _MovementAction_RestoreAnimation_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_HIDE_REFLECTION]          = _MovementAction_HideReflection_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_SHOW_REFLECTION]          = _MovementAction_ShowReflection_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_FACE_ORIGINAL_DIRECTION]  = _MovementAction_FaceOriginalDirection_Step0;
// H1.12 : FACE_PLAYER / FACE_AWAY_PLAYER (= scripts use these actions instead
// of the faceplayer opcode in some cases).
gMovementActionFuncs[MOVEMENT_ACTION_FACE_PLAYER]      = _MovementAction_FacePlayer_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_FACE_AWAY_PLAYER] = _MovementAction_FaceAwayPlayer_Step0;
// H1.13 : EMOTE_X (= H3 debt cascade FieldEffect spawn emote sprite).
// State machine ported 1:1 (= returns TRUE imm, NPC not blocked) but the emote
// sprite visual is missing as long as FieldEffectStart(FLDEFF_X_ICON) is not ported.
gMovementActionFuncs[MOVEMENT_ACTION_EMOTE_EXCLAMATION_MARK] = _MovementAction_EmoteExclamationMark_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_EMOTE_QUESTION_MARK]   = _MovementAction_EmoteQuestionMark_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_EMOTE_HEART]           = _MovementAction_EmoteHeart_Step0;
// H1.14 : NURSE_JOY_BOW_DOWN + ROCK_SMASH_BREAK + CUT_TREE.
// All use StartSpriteAnim with a dedicated animNum (= ANIM_NURSE_BOW/REMOVE_OBSTACLE).
// R3 debt : SetAndStartSpriteAnim sub-anim frame param skipped (= brings the anim back
// to frame 0, which we do via the normal StartSpriteAnim).
gMovementActionFuncs[MOVEMENT_ACTION_NURSE_JOY_BOW_DOWN] = _MovementAction_NurseJoyBowDown;
gMovementActionFuncs[MOVEMENT_ACTION_ROCK_SMASH_BREAK]   = _MovementAction_RockSmashBreak;
gMovementActionFuncs[MOVEMENT_ACTION_CUT_TREE]           = _MovementAction_CutTree;
// H1.15 : JUMP_X (66-69) + JUMP_2_X (12-15) + JUMP_IN_PLACE_X (70-73) strict 1:1.
// Source : InitJump (5427) + DoJumpSpriteMovement (8464) + UpdateJumpAnim (5455)
// + sJumpY_High/Low/Normal tables.
// Jump normal (1 tile) = type NORMAL, distance NORMAL, 16 frames.
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_DOWN]  = _makeJumpAction(DIR_SOUTH, JUMP_DISTANCE_NORMAL, JUMP_TYPE_NORMAL);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_UP]    = _makeJumpAction(DIR_NORTH, JUMP_DISTANCE_NORMAL, JUMP_TYPE_NORMAL);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_LEFT]  = _makeJumpAction(DIR_WEST,  JUMP_DISTANCE_NORMAL, JUMP_TYPE_NORMAL);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_RIGHT] = _makeJumpAction(DIR_EAST,  JUMP_DISTANCE_NORMAL, JUMP_TYPE_NORMAL);
// Jump 2 (2 tiles ledge) = type HIGH, distance FAR, 32 frames.
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_2_DOWN]  = _makeJumpAction(DIR_SOUTH, JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_2_UP]    = _makeJumpAction(DIR_NORTH, JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_2_LEFT]  = _makeJumpAction(DIR_WEST,  JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_2_RIGHT] = _makeJumpAction(DIR_EAST,  JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
// Jump in place = type NORMAL, distance IN_PLACE (= 0 tiles), 16 frames.
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_DOWN]  = _makeJumpAction(DIR_SOUTH, JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_NORMAL);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_UP]    = _makeJumpAction(DIR_NORTH, JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_NORMAL);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT]  = _makeJumpAction(DIR_WEST,  JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_NORMAL);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_RIGHT] = _makeJumpAction(DIR_EAST,  JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_NORMAL);
// H1.16 : JUMP_SPECIAL_X (58-61) = NORMAL distance, HIGH type, doubled time (32f).
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_SPECIAL_DOWN]  = _makeJumpSpecialAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_SPECIAL_UP]    = _makeJumpSpecialAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_SPECIAL_LEFT]  = _makeJumpSpecialAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_SPECIAL_RIGHT] = _makeJumpSpecialAction(DIR_EAST);
// H1.17 : JUMP_IN_PLACE_X_Y (74-77) = jump in place + switch direction at the halfway point.
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_DOWN_UP]    = _makeJumpInPlaceAlternatingAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_UP_DOWN]    = _makeJumpInPlaceAlternatingAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT_RIGHT] = _makeJumpInPlaceAlternatingAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_JUMP_IN_PLACE_RIGHT_LEFT] = _makeJumpInPlaceAlternatingAction(DIR_EAST);
// H1.19 : ACRO_WHEELIE_FACE_X (100-103) / ACRO_POP_WHEELIE_X (104-107) /
// ACRO_END_WHEELIE_FACE_X (108-111). Bike wheelie state actions.
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN]      = _makeAcroWheelieFaceAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN + 1]  = _makeAcroWheelieFaceAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN + 2]  = _makeAcroWheelieFaceAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN + 3]  = _makeAcroWheelieFaceAction(DIR_EAST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_DOWN]       = _makeAcroPopWheelieAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_DOWN + 1]   = _makeAcroPopWheelieAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_DOWN + 2]   = _makeAcroPopWheelieAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_DOWN + 3]   = _makeAcroPopWheelieAction(DIR_EAST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_DOWN]     = _makeAcroEndWheelieFaceAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_DOWN + 1] = _makeAcroEndWheelieFaceAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_DOWN + 2] = _makeAcroEndWheelieFaceAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_DOWN + 3] = _makeAcroEndWheelieFaceAction(DIR_EAST);
// H1.20 : ACRO_WHEELIE_HOP_FACE_X (112-115) = wheelie jump IN_PLACE type LOW.
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_DOWN]     = _makeAcroWheelieJumpAction(DIR_SOUTH, JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_LOW);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_DOWN + 1] = _makeAcroWheelieJumpAction(DIR_NORTH, JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_LOW);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_DOWN + 2] = _makeAcroWheelieJumpAction(DIR_WEST,  JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_LOW);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_DOWN + 3] = _makeAcroWheelieJumpAction(DIR_EAST,  JUMP_DISTANCE_IN_PLACE, JUMP_TYPE_LOW);
// ACRO_WHEELIE_HOP_X (116-119) = wheelie jump NORMAL type LOW (1 tile hop).
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_DOWN]     = _makeAcroWheelieJumpAction(DIR_SOUTH, JUMP_DISTANCE_NORMAL, JUMP_TYPE_LOW);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_DOWN + 1] = _makeAcroWheelieJumpAction(DIR_NORTH, JUMP_DISTANCE_NORMAL, JUMP_TYPE_LOW);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_DOWN + 2] = _makeAcroWheelieJumpAction(DIR_WEST,  JUMP_DISTANCE_NORMAL, JUMP_TYPE_LOW);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_HOP_DOWN + 3] = _makeAcroWheelieJumpAction(DIR_EAST,  JUMP_DISTANCE_NORMAL, JUMP_TYPE_LOW);
// ACRO_WHEELIE_JUMP_X (120-123) = wheelie jump FAR type HIGH (2 tiles big jump).
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_DOWN]     = _makeAcroWheelieJumpAction(DIR_SOUTH, JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_DOWN + 1] = _makeAcroWheelieJumpAction(DIR_NORTH, JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_DOWN + 2] = _makeAcroWheelieJumpAction(DIR_WEST,  JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_DOWN + 3] = _makeAcroWheelieJumpAction(DIR_EAST,  JUMP_DISTANCE_FAR, JUMP_TYPE_HIGH);
// ACRO_WHEELIE_IN_PLACE_X (124-127) = wheelie in place anim (duration 8 frames).
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN]     = _makeAcroWheelieInPlaceAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN + 1] = _makeAcroWheelieInPlaceAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN + 2] = _makeAcroWheelieInPlaceAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN + 3] = _makeAcroWheelieInPlaceAction(DIR_EAST);
// H1.21 : ACRO_POP_WHEELIE_MOVE_X (128-131) = walk speed FAST_1 + wheelie back wheel anim.
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_DOWN]     = _makeAcroPopWheelieMoveAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_DOWN + 1] = _makeAcroPopWheelieMoveAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_DOWN + 2] = _makeAcroPopWheelieMoveAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_DOWN + 3] = _makeAcroPopWheelieMoveAction(DIR_EAST);
// ACRO_WHEELIE_MOVE_X (132-135) = walk speed FAST_1 + wheelie pedal anim.
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_DOWN]     = _makeAcroWheelieMoveAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_DOWN + 1] = _makeAcroWheelieMoveAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_DOWN + 2] = _makeAcroWheelieMoveAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_DOWN + 3] = _makeAcroWheelieMoveAction(DIR_EAST);
// H1.22 : INIT_AFFINE_ANIM (94) + CLEAR_AFFINE_ANIM (95). H3 debt sprite affine cascade.
gMovementActionFuncs[MOVEMENT_ACTION_INIT_AFFINE_ANIM]  = _MovementAction_InitAffineAnim_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_CLEAR_AFFINE_ANIM] = _MovementAction_ClearAffineAnim_Step0;
// H1.23 : LEVITATE (152) + STOP_LEVITATE (153) + STOP_LEVITATE_AT_TOP (154) + FIGURE_8 (155).
// State machine ported ; H3 debt cascade tasks (LevitateMovementTask, Figure8Anim).
gMovementActionFuncs[MOVEMENT_ACTION_LEVITATE]            = _MovementAction_Levitate_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_STOP_LEVITATE]       = _MovementAction_StopLevitate_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_STOP_LEVITATE_AT_TOP] = _MovementAction_StopLevitateAtTop_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_FIGURE_8]            = _MovementAction_Figure8;
// H1.24 + H3.1 fix : WALK_DOWN_START_AFFINE (98) + WALK_DOWN_AFFINE (99) +
// REVEAL_TRAINER (89). WALK_DOWN_AFFINE uses the InitWalkSlow path (= strict 1:1).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_DOWN_START_AFFINE] = _makeWalkDownAffineActionStrict(0);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_DOWN_AFFINE]      = _makeWalkDownAffineActionStrict(1);
gMovementActionFuncs[MOVEMENT_ACTION_REVEAL_TRAINER]        = _MovementAction_RevealTrainer_Step0;
// H1.25 : WALK_LEFT_AFFINE (150) + WALK_RIGHT_AFFINE (151) + FLY_UP (156) + FLY_DOWN (157).
gMovementActionFuncs[MOVEMENT_ACTION_WALK_LEFT_AFFINE]  = _makeWalkAffineAction(DIR_WEST, 2);
gMovementActionFuncs[MOVEMENT_ACTION_WALK_RIGHT_AFFINE] = _makeWalkAffineAction(DIR_EAST, 3);
gMovementActionFuncs[MOVEMENT_ACTION_FLY_UP]   = _makeFlyUpAction();
gMovementActionFuncs[MOVEMENT_ACTION_FLY_DOWN] = _makeFlyDownAction();
// H1.26 : LOCK_ANIM (148) + UNLOCK_ANIM (149).
gMovementActionFuncs[MOVEMENT_ACTION_LOCK_ANIM]   = _MovementAction_LockAnim_Step0;
gMovementActionFuncs[MOVEMENT_ACTION_UNLOCK_ANIM] = _MovementAction_UnlockAnim_Step0;
// H1.27 : ACRO_END_WHEELIE_MOVE_X (136-139) = walk speed FAST_1 + standing wheelie back wheel anim.
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_DOWN]     = _makeAcroEndWheelieMoveAction(DIR_SOUTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_DOWN + 1] = _makeAcroEndWheelieMoveAction(DIR_NORTH);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_DOWN + 2] = _makeAcroEndWheelieMoveAction(DIR_WEST);
gMovementActionFuncs[MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_DOWN + 3] = _makeAcroEndWheelieMoveAction(DIR_EAST);

// ─── dir → movement-action helpers (1:1 decomp `dirn_to_anim`) ───────────────
// Source : event_object_movement.c:933-975 (tables) + 4945-4964 (macro).
// Tables indexed by direction : [DIR_NONE, DIR_SOUTH, DIR_NORTH, DIR_WEST, DIR_EAST].
// The `dirn_to_anim` macro clamps `if (direction > DIR_EAST) direction = 0`.

/** 1:1 decomp `gFaceDirectionMovementActions[]` (event_object_movement.c:919). */
const gFaceDirectionMovementActions: readonly number[] = [
  MOVEMENT_ACTION_FACE_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_FACE_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_FACE_UP,     // DIR_NORTH
  MOVEMENT_ACTION_FACE_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_FACE_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetFaceDirectionMovementAction` (event_object_movement.c:4957, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_FACE_*. */
export function GetFaceDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gFaceDirectionMovementActions[dir];
}

/** 1:1 decomp `gWalkNormalMovementActions[]` (event_object_movement.c:933). */
const gWalkNormalMovementActions: readonly number[] = [
  MOVEMENT_ACTION_WALK_NORMAL_DOWN,  // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_WALK_NORMAL_DOWN,  // DIR_SOUTH
  MOVEMENT_ACTION_WALK_NORMAL_UP,    // DIR_NORTH
  MOVEMENT_ACTION_WALK_NORMAL_LEFT,  // DIR_WEST
  MOVEMENT_ACTION_WALK_NORMAL_RIGHT, // DIR_EAST
];

/** 1:1 decomp `gPlayerRunMovementActions[]` (event_object_movement.c:968). */
const gPlayerRunMovementActions: readonly number[] = [
  MOVEMENT_ACTION_PLAYER_RUN_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_PLAYER_RUN_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_PLAYER_RUN_UP,     // DIR_NORTH
  MOVEMENT_ACTION_PLAYER_RUN_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_PLAYER_RUN_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetWalkNormalMovementAction` (event_object_movement.c:4959, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_WALK_NORMAL_*. */
export function GetWalkNormalMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkNormalMovementActions[dir];
}

/** 1:1 decomp `gWalkSlowMovementActions[]` (event_object_movement.c). */
const gWalkSlowMovementActions: readonly number[] = [
  MOVEMENT_ACTION_WALK_SLOW_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_WALK_SLOW_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_WALK_SLOW_UP,     // DIR_NORTH
  MOVEMENT_ACTION_WALK_SLOW_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_WALK_SLOW_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetWalkSlowMovementAction` (event_object_movement.c:4958, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_WALK_SLOW_*. Used by the
 *  waterfall climb (`WaterfallFieldEffect_RideUp` : slow climb northward). */
export function GetWalkSlowMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkSlowMovementActions[dir];
}

/** 1:1 decomp `gWalkFastMovementActions[]` (event_object_movement.c). */
const gWalkFastMovementActions: readonly number[] = [
  MOVEMENT_ACTION_WALK_FAST_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_WALK_FAST_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_WALK_FAST_UP,     // DIR_NORTH
  MOVEMENT_ACTION_WALK_FAST_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_WALK_FAST_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetWalkFastMovementAction` (event_object_movement.c:4954, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_WALK_FAST_* (= surf speed,
 *  same speed as run). Used by `PlayerWalkFast` (SURFING branch of
 *  PlayerNotOnBikeMoving — surf = step dependency, ported 1:1). */
export function GetWalkFastMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkFastMovementActions[dir];
}

/** 1:1 decomp `gRideWaterCurrentMovementActions[]` (event_object_movement.c:947). */
const gRideWaterCurrentMovementActions: readonly number[] = [
  MOVEMENT_ACTION_RIDE_WATER_CURRENT_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_RIDE_WATER_CURRENT_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_RIDE_WATER_CURRENT_UP,     // DIR_NORTH
  MOVEMENT_ACTION_RIDE_WATER_CURRENT_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_RIDE_WATER_CURRENT_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetRideWaterCurrentMovementAction` (event_object_movement.c:4961, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_RIDE_WATER_CURRENT_* (= pushed by
 *  a water current while surfing, FASTER speed). Used by `PlayerRideWaterCurrent`
 *  (forced movement `ForcedMovement_Pushed*ByCurrent` — currents = surf, step
 *  dependency, ported 1:1). */
export function GetRideWaterCurrentMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gRideWaterCurrentMovementActions[dir];
}

/** 1:1 decomp `GetPlayerRunMovementAction` (event_object_movement.c:4964, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_PLAYER_RUN_*. */
export function GetPlayerRunMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gPlayerRunMovementActions[dir];
}

/** 1:1 decomp `gJump2MovementActions[]` (event_object_movement.c). */
const gJump2MovementActions: readonly number[] = [
  MOVEMENT_ACTION_JUMP_2_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_JUMP_2_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_JUMP_2_UP,     // DIR_NORTH
  MOVEMENT_ACTION_JUMP_2_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_JUMP_2_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetJump2MovementAction` (event_object_movement.c:4969, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_JUMP_2_* (= ledge hop,
 *  JUMP_DISTANCE_FAR/JUMP_TYPE_HIGH). Used by PlayerJumpLedge. */
export function GetJump2MovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gJump2MovementActions[dir];
}

/** 1:1 decomp `gJumpSpecialMovementActions[]` (event_object_movement.c:1003). */
const gJumpSpecialMovementActions: readonly number[] = [
  MOVEMENT_ACTION_JUMP_SPECIAL_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_JUMP_SPECIAL_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_JUMP_SPECIAL_UP,     // DIR_NORTH
  MOVEMENT_ACTION_JUMP_SPECIAL_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_JUMP_SPECIAL_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetJumpSpecialMovementAction` (event_object_movement.c:4969, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_JUMP_SPECIAL_* (= jump onto the surf blob,
 *  JUMP_DISTANCE_NORMAL/JUMP_TYPE_HIGH). Used by `SurfFieldEffect_JumpOnSurfBlob`.
 *  ⚠️ Do NOT confuse with the `decomp-bridge` version (real decomp numbering 0x60 ≠ our
 *  gMovementActionFuncs table where JUMP_SPECIAL_DOWN=58 ; cf. gotcha-movement-action-getter-dual-source). */
export function GetJumpSpecialMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gJumpSpecialMovementActions[dir];
}

/** 1:1 decomp `gWalkInPlaceFastMovementActions[]` (event_object_movement.c). */
const gWalkInPlaceFastMovementActions: readonly number[] = [
  MOVEMENT_ACTION_WALK_IN_PLACE_FAST_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_WALK_IN_PLACE_FAST_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_WALK_IN_PLACE_FAST_UP,     // DIR_NORTH
  MOVEMENT_ACTION_WALK_IN_PLACE_FAST_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_WALK_IN_PLACE_FAST_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetWalkInPlaceFastMovementAction` (event_object_movement.c, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_WALK_IN_PLACE_FAST_* (= turn
 *  in place, 8 frames). Used by PlayerTurnInPlace. */
export function GetWalkInPlaceFastMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkInPlaceFastMovementActions[dir];
}

/** 1:1 decomp `gWalkInPlaceFasterMovementActions[]` (event_object_movement.c:1031). */
const gWalkInPlaceFasterMovementActions: readonly number[] = [
  MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_UP,     // DIR_NORTH
  MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetWalkInPlaceFasterMovementAction` (event_object_movement.c:4973, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_* (= turn in
 *  place very fast, 4 frames). Used by LavaridgeGym1FWarpEffect_AshPuff. */
export function GetWalkInPlaceFasterMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkInPlaceFasterMovementActions[dir];
}

/** 1:1 decomp `gWalkInPlaceSlowMovementActions[]` (event_object_movement.c). */
const gWalkInPlaceSlowMovementActions: readonly number[] = [
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_UP,     // DIR_NORTH
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetWalkInPlaceSlowMovementAction` (event_object_movement.c, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_* (= collide
 *  bump, 32 frames). Used by PlayerNotOnBikeCollide. */
export function GetWalkInPlaceSlowMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkInPlaceSlowMovementActions[dir];
}

/** 1:1 decomp `gWalkInPlaceNormalMovementActions[]` (event_object_movement.c). */
const gWalkInPlaceNormalMovementActions: readonly number[] = [
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_UP,     // DIR_NORTH
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_RIGHT,  // DIR_EAST
];

/** 1:1 decomp `GetWalkInPlaceNormalMovementAction` (event_object_movement.c, via
 *  `dirn_to_anim`). Map direction → MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_* (= walk
 *  in place, 16 frames). Used by PlayerOnBikeCollide + PushBoulder_Move (Strength).
 *  ⚠️ Do NOT confuse with the `decomp-bridge` version (real decomp numbering
 *  ≠ our gMovementActionFuncs table → would return JUMP_LEFT=68). */
export function GetWalkInPlaceNormalMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkInPlaceNormalMovementActions[dir];
}

// ─── 1:1 decomp bike movement action getters (event_object_movement.c, via `dirn_to_anim`) ───
// 5-element tables indexed by direction (DIR_NONE=0/SOUTH=1/NORTH=2/WEST=3/EAST=4).
// Used by bike.c (game/bike.ts) + the Player*Wheelie* (player-avatar.ts).
// ⚠️ Do NOT confuse with the `decomp-bridge` versions (real decomp numbering).

/** 1:1 decomp `gWalkFasterMovementActions` (event_object_movement.c:954). */
const gWalkFasterMovementActions = [
  MOVEMENT_ACTION_WALK_FASTER_DOWN, MOVEMENT_ACTION_WALK_FASTER_DOWN,
  MOVEMENT_ACTION_WALK_FASTER_UP, MOVEMENT_ACTION_WALK_FASTER_LEFT, MOVEMENT_ACTION_WALK_FASTER_RIGHT,
];
/** 1:1 decomp `GetWalkFasterMovementAction` (mach bike speed 3). */
export function GetWalkFasterMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gWalkFasterMovementActions[dir];
}

/** 1:1 decomp `gJumpMovementActions` (event_object_movement.c:996). */
const gJumpMovementActions = [
  MOVEMENT_ACTION_JUMP_DOWN, MOVEMENT_ACTION_JUMP_DOWN,
  MOVEMENT_ACTION_JUMP_UP, MOVEMENT_ACTION_JUMP_LEFT, MOVEMENT_ACTION_JUMP_RIGHT,
];
/** 1:1 decomp `GetJumpMovementAction` (acro side jump). */
export function GetJumpMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gJumpMovementActions[dir];
}

// ─── Trainer movement type + template overrides (1:1 event_object_movement.c) ──

/** 1:1 decomp `gTrainerFacingDirectionMovementTypes[]` (event_object_movement.c:881).
 *  Indexed by direction → name of the MOVEMENT_TYPE_FACE_* (our `movementType` is a
 *  string ; the decomp stores the MOVEMENT_TYPE_FACE_DOWN/UP/LEFT/RIGHT number). */
const gTrainerFacingDirectionMovementTypes: readonly string[] = [
  'MOVEMENT_TYPE_FACE_DOWN',   // DIR_NONE
  'MOVEMENT_TYPE_FACE_DOWN',   // DIR_SOUTH
  'MOVEMENT_TYPE_FACE_UP',     // DIR_NORTH
  'MOVEMENT_TYPE_FACE_LEFT',   // DIR_WEST
  'MOVEMENT_TYPE_FACE_RIGHT',  // DIR_EAST
  'MOVEMENT_TYPE_FACE_DOWN',   // DIR_SOUTHWEST
  'MOVEMENT_TYPE_FACE_DOWN',   // DIR_SOUTHEAST
  'MOVEMENT_TYPE_FACE_UP',     // DIR_NORTHWEST
  'MOVEMENT_TYPE_FACE_UP',     // DIR_NORTHEAST
];

/** 1:1 decomp `GetTrainerFacingDirectionMovementType(direction)`
 *  (event_object_movement.c:4645). */
export function GetTrainerFacingDirectionMovementType(direction: number): string {
  return gTrainerFacingDirectionMovementTypes[direction] ?? 'MOVEMENT_TYPE_FACE_DOWN';
}

/** 1:1 decomp `SetTrainerMovementType(objectEvent, movementType)`
 *  (event_object_movement.c:4636).
 *  ```c
 *  objectEvent->movementType = movementType;
 *  objectEvent->directionSequenceIndex = 0;
 *  objectEvent->playerCopyableMovement = 0;
 *  gSprites[objectEvent->spriteId].callback = sMovementTypeCallbacks[movementType];
 *  gSprites[objectEvent->spriteId].sTypeFuncId = 0;
 *  ```
 *  Model adaptation : the web port does not dispatch movement types by sprite
 *  callback pointer (sMovementTypeCallbacks[]) but by string match of
 *  `npc.movementType` in `dispatchSpecialMovement` — so "reprogramming the
 *  callback" = setting `npc.movementType` + resetting the state machine (movementStep =
 *  sTypeFuncId). Identical behavior. */
export function SetTrainerMovementType(objectEvent: ObjectEvent, movementType: string): void {
  objectEvent.movementType = movementType;
  objectEvent.directionSeqIdx = 0;      // directionSequenceIndex
  objectEvent.playerCopyableMovement = 0;
  objectEvent.movementStep = 0;         // sTypeFuncId = 0
}

/** 1:1 decomp `GetBaseTemplateForObjectEvent(objectEvent)`
 *  (event_object_movement.c:2462). Returns the save-block template matching the
 *  localId on the current map, or null off the current map / not found. */
type SaveBlockObjectEventTemplate = (typeof gSaveBlock1Ptr.objectEventTemplates)[number];
function GetBaseTemplateForObjectEvent(objectEvent: ObjectEvent): SaveBlockObjectEventTemplate | null {
  const loc = gSaveBlock1Ptr.location;
  if (!loc || objectEvent.mapNum !== loc.mapNum || objectEvent.mapGroup !== loc.mapGroup) {
    return null;
  }
  const templates = gSaveBlock1Ptr.objectEventTemplates;
  for (let i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++) {
    const t = templates[i];
    if (t && objectEvent.localId === t.localId) return t;
  }
  return null;
}

/** 1:1 decomp `OverrideTemplateCoordsForObjectEvent(objectEvent)`
 *  (event_object_movement.c:2478). Persists the NPC's current position into its
 *  template (x/y in LOGICAL coords = current - MAP_OFFSET) → a trainer who
 *  walked toward the player stays at its new spot on map reload. */
export function OverrideTemplateCoordsForObjectEvent(objectEvent: ObjectEvent): void {
  const t = GetBaseTemplateForObjectEvent(objectEvent);
  if (t !== null) {
    t.x = objectEvent.currentCoordsX - MAP_OFFSET;
    t.y = objectEvent.currentCoordsY - MAP_OFFSET;
  }
}

/** 1:1 decomp `TryOverrideTemplateCoordsForObjectEvent(objectEvent, movementType)`
 *  (event_object_movement.c:2499). Persists the movement type into the template. */
export function TryOverrideTemplateCoordsForObjectEvent(objectEvent: ObjectEvent, movementType: string): void {
  const t = GetBaseTemplateForObjectEvent(objectEvent);
  if (t !== null) t.movementType = movementType;
}

/** 1:1 decomp `static void OverrideObjectEventTemplateScript(const struct ObjectEvent *objectEvent, const u8 *script)`
 *  (event_object_movement.c:2490-2497) :
 *      objectEventTemplate = GetBaseTemplateForObjectEvent(objectEvent);
 *      if (objectEventTemplate) objectEventTemplate->script = script;
 *  `script` = byte-VM string key ('SecretBase_EventScript_DollInteract'…).
 *  Port ADAPTATION : the decomp reads the TEMPLATE live at interaction time
 *  (GetObjectEventScriptPointerByObjectEventId). Our engine CACHES `scriptLabel`
 *  on the object event at spawn (event_object_movement.ts:7466/7793,
 *  `npc.scriptLabel = template.script`). InitSecretBaseDecorationSprites overrides
 *  AFTER the spawn → we also sync the live cache so that the A interaction
 *  (field_control_avatar.ts:787 reads `gObjectEvents[id].scriptLabel`) sees the new script. */
function OverrideObjectEventTemplateScript(objectEvent: ObjectEvent, script: string): void {
  const objectEventTemplate = GetBaseTemplateForObjectEvent(objectEvent);
  if (objectEventTemplate) objectEventTemplate.script = script;
  objectEvent.scriptLabel = script; // sync cache (see note above)
}

/** STRICT 1:1 decomp `void TryOverrideObjectEventTemplateCoords(u8 localId, u8 mapNum, u8 mapGroup)`
 *  (event_object_movement.c:2508-2513) :
 *      if (!TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup, &objectEventId))
 *          OverrideTemplateCoordsForObjectEvent(&gObjectEvents[objectEventId]);
 *  Persists the decoration's current position into its template (called by
 *  InitSecretBaseDecorationSprites after TryMoveObjectEventToMapCoords). */
export function TryOverrideObjectEventTemplateCoords(localId: number, mapNum: number, mapGroup: number): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (!notFound) OverrideTemplateCoordsForObjectEvent(gObjectEvents[objectEventId]);
}

/** STRICT 1:1 decomp `void OverrideSecretBaseDecorationSpriteScript(u8 localId, u8 mapNum, u8 mapGroup, u8 decorationCategory)`
 *  (event_object_movement.c:2515-2530) : resolves the decoration's object event by localId/map,
 *  then replaces its script with the doll / cushion interaction (Secret Base). Makes the
 *  DECORCAT_DOLL / DECORCAT_CUSHION decorations clickable (VIS-27). `TryGetObjectEventIdByLocalIdAndMap`
 *  returns FALSE (`notFound === false`) if found (= the decomp's `!`). DECORCAT_DOLL=6/CUSHION=7
 *  (include/constants/decorations.h, cf. decoration_inventory.ts). */
export function OverrideSecretBaseDecorationSpriteScript(localId: number, mapNum: number, mapGroup: number, decorationCategory: number): void {
  const { notFound, objectEventId } = TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (!notFound) {
    switch (decorationCategory) {
      case 6: // DECORCAT_DOLL
        OverrideObjectEventTemplateScript(gObjectEvents[objectEventId], 'SecretBase_EventScript_DollInteract');
        break;
      case 7: // DECORCAT_CUSHION
        OverrideObjectEventTemplateScript(gObjectEvents[objectEventId], 'SecretBase_EventScript_CushionInteract');
        break;
    }
  }
}

/** 1:1 decomp `gJumpInPlaceMovementActions[]` (event_object_movement.c:982). */
const gJumpInPlaceMovementActions: readonly number[] = [
  MOVEMENT_ACTION_JUMP_IN_PLACE_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_JUMP_IN_PLACE_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_JUMP_IN_PLACE_UP,     // DIR_NORTH
  MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_JUMP_IN_PLACE_RIGHT,  // DIR_EAST
];
/** 1:1 decomp `GetJumpInPlaceMovementAction` (event_object_movement.c:4966, via
 *  `dirn_to_anim`). Used by trainer_see.c JumpInPlaceBuriedTrainer. */
export function GetJumpInPlaceMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gJumpInPlaceMovementActions[dir];
}

/** 1:1 decomp `gSlideMovementActions` (event_object_movement.c:961). */
const gSlideMovementActions: readonly number[] = [
  MOVEMENT_ACTION_SLIDE_DOWN,   // DIR_NONE  → DOWN (default)
  MOVEMENT_ACTION_SLIDE_DOWN,   // DIR_SOUTH
  MOVEMENT_ACTION_SLIDE_UP,     // DIR_NORTH
  MOVEMENT_ACTION_SLIDE_LEFT,   // DIR_WEST
  MOVEMENT_ACTION_SLIDE_RIGHT,  // DIR_EAST
];
/** 1:1 decomp `GetSlideMovementAction` (event_object_movement.c:4963, via
 *  `dirn_to_anim`). Used by `CopyablePlayerMovement_Slide`. */
export function GetSlideMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gSlideMovementActions[dir];
}

/** 1:1 decomp `gJumpInPlaceTurnAroundMovementActions` (event_object_movement.c:989). */
const gJumpInPlaceTurnAroundMovementActions = [
  MOVEMENT_ACTION_JUMP_IN_PLACE_UP_DOWN, MOVEMENT_ACTION_JUMP_IN_PLACE_UP_DOWN,
  MOVEMENT_ACTION_JUMP_IN_PLACE_DOWN_UP, MOVEMENT_ACTION_JUMP_IN_PLACE_RIGHT_LEFT,
  MOVEMENT_ACTION_JUMP_IN_PLACE_LEFT_RIGHT,
];
/** 1:1 decomp `GetJumpInPlaceTurnAroundMovementAction` (acro turn jump). */
export function GetJumpInPlaceTurnAroundMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gJumpInPlaceTurnAroundMovementActions[dir];
}

/** 1:1 decomp `gAcroWheelieFaceDirectionMovementActions` (event_object_movement.c:1038). */
const gAcroWheelieFaceDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN,
  MOVEMENT_ACTION_ACRO_WHEELIE_FACE_UP, MOVEMENT_ACTION_ACRO_WHEELIE_FACE_LEFT,
  MOVEMENT_ACTION_ACRO_WHEELIE_FACE_RIGHT,
];
export function GetAcroWheelieFaceDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroWheelieFaceDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroPopWheelieFaceDirectionMovementActions` (event_object_movement.c:1045). */
const gAcroPopWheelieFaceDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_DOWN, MOVEMENT_ACTION_ACRO_POP_WHEELIE_DOWN,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_UP, MOVEMENT_ACTION_ACRO_POP_WHEELIE_LEFT,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_RIGHT,
];
export function GetAcroPopWheelieFaceDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroPopWheelieFaceDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroEndWheelieFaceDirectionMovementActions` (event_object_movement.c:1052). */
const gAcroEndWheelieFaceDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_DOWN, MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_DOWN,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_UP, MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_LEFT,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_RIGHT,
];
export function GetAcroEndWheelieFaceDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroEndWheelieFaceDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroWheelieHopFaceDirectionMovementActions` (event_object_movement.c:1059). */
const gAcroWheelieHopFaceDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_DOWN,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_UP, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_LEFT,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_FACE_RIGHT,
];
export function GetAcroWheelieHopFaceDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroWheelieHopFaceDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroWheelieHopDirectionMovementActions` (event_object_movement.c:1066). */
const gAcroWheelieHopDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_DOWN,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_UP, MOVEMENT_ACTION_ACRO_WHEELIE_HOP_LEFT,
  MOVEMENT_ACTION_ACRO_WHEELIE_HOP_RIGHT,
];
export function GetAcroWheelieHopDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroWheelieHopDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroWheelieJumpDirectionMovementActions` (event_object_movement.c:1073). */
const gAcroWheelieJumpDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_DOWN,
  MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_UP, MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_LEFT,
  MOVEMENT_ACTION_ACRO_WHEELIE_JUMP_RIGHT,
];
export function GetAcroWheelieJumpDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroWheelieJumpDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroWheelieInPlaceDirectionMovementActions` (event_object_movement.c:1080). */
const gAcroWheelieInPlaceDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN,
  MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_UP, MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_LEFT,
  MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_RIGHT,
];
export function GetAcroWheelieInPlaceDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroWheelieInPlaceDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroPopWheelieMoveDirectionMovementActions` (event_object_movement.c:1087). */
const gAcroPopWheelieMoveDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_DOWN, MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_DOWN,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_UP, MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_LEFT,
  MOVEMENT_ACTION_ACRO_POP_WHEELIE_MOVE_RIGHT,
];
export function GetAcroPopWheelieMoveDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroPopWheelieMoveDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroWheelieMoveDirectionMovementActions` (event_object_movement.c:1094). */
const gAcroWheelieMoveDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_DOWN,
  MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_UP, MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_LEFT,
  MOVEMENT_ACTION_ACRO_WHEELIE_MOVE_RIGHT,
];
export function GetAcroWheelieMoveDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroWheelieMoveDirectionMovementActions[dir];
}

/** 1:1 decomp `gAcroEndWheelieMoveDirectionMovementActions` (event_object_movement.c:1101). */
const gAcroEndWheelieMoveDirectionMovementActions = [
  MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_DOWN, MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_DOWN,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_UP, MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_LEFT,
  MOVEMENT_ACTION_ACRO_END_WHEELIE_MOVE_RIGHT,
];
export function GetAcroEndWheelieMoveDirectionMovementAction(dir: number): number {
  if (dir > DIR_EAST) dir = 0;
  return gAcroEndWheelieMoveDirectionMovementActions[dir];
}

/** 1:1 decomp `ObjectEventExecHeldMovementAction` (event_object_movement.c) :
 *  dispatch on movementActionId → gMovementActionFuncs[actionId](obj, sprite).
 *  When the action is done (= return TRUE), set heldMovementFinished = TRUE.
 *
 *  Our dispatch via array index is a strict 1:1 architecture vs an ad-hoc switch. */
function _execHeldMovementAction(rt: DecompRuntime, npc: ObjectEvent): void {
  if (npc.heldMovementFinished) return;  // already done, wait for clear
  const actionId = npc.movementActionId;
  if (actionId === 0xFF) {  // MOVEMENT_ACTION_NONE
    npc.heldMovementFinished = true;
    return;
  }
  if (actionId < 0 || actionId >= gMovementActionFuncs.length) {
    npc.heldMovementFinished = true;
    return;
  }
  const fn = gMovementActionFuncs[actionId];
  if (fn(rt, npc)) {
    npc.heldMovementFinished = true;
  }
}

// ─── Spawn ──────────────────────────────────────────────────────────────────

/** Index of the 1st image frame shown per stage (= 1st `ANIMCMD_FRAME` of
 *  `sAnim_BerryTreeStage{0..4}`, object_event_anims.h:564-600) :
 *    animNum 0 (PLANTED)   → frame 0  (DirtPile 16×16)
 *    animNum 1 (SPROUTED)  → frame 1  (Sprout   16×16)
 *    animNum 2 (TALLER)    → frame 3  (berry    16×32)
 *    animNum 3 (FLOWERING) → frame 5  (berry    16×32)
 *    animNum 4 (BERRIES)   → frame 7  (berry    16×32, ripe) */
const BERRY_TREE_FIRST_FRAME_BY_ANIM = [0, 1, 3, 5, 7] as const;

/** 1:1 decomp `gBerryTreePaletteSlotTablePointers[berryId]` (berry_tree_graphics_
 *  tables.h:471) — palette slot of the BERRY frames (TALLER/FLOWERING/BERRIES) per
 *  berryId. Values = PALSLOT_NPC_1..4 (= OBJ banks 2,3,4,5). The DirtPile (PLANTED)
 *  is ALWAYS slot 3 and the Sprout (SPROUTED) ALWAYS slot 4 (constant for all
 *  43 berries → not tabulated). All the berries of one slot share the SAME palette
 *  (decomp design, verified) → we cap at 4 banks. Order = gBerryTreePicTablePointers
 *  (0-based berryId : Cheri, Chesto, Pecha, Rawst, Aspear, Leppa, Oran, …). */
const gBerryTreeBerryPaletteSlot: readonly number[] = [
  /* 0 Cheri  */ 4, /* 1 Chesto */ 2, /* 2 Pecha  */ 4, /* 3 Rawst  */ 4,
  /* 4 Aspear */ 3, /* 5 Leppa  */ 3, /* 6 Oran   */ 2, /* 7 Persim */ 2,
  /* 8 Lum    */ 4, /* 9 Sitrus */ 4, /* 10 Figy  */ 3, /* 11 Wiki  */ 3,
  /* 12 Mago  */ 3, /* 13 Aguav */ 4, /* 14 Iapapa*/ 3, /* 15 Razz  */ 4,
  /* 16 Bluk  */ 4, /* 17 Nanab */ 3, /* 18 Wepear*/ 2, /* 19 Pinap */ 3,
  /* 20 Pomeg */ 3, /* 21 Kelpsy*/ 2, /* 22 Qualot*/ 2, /* 23 Hondew*/ 5,
  /* 24 Grepa */ 3, /* 25 Tamato*/ 2, /* 26 Cornn */ 2, /* 27 Magost*/ 3,
  /* 28 Rabuta*/ 4, /* 29 Nomel */ 3, /* 30 Spelon*/ 3, /* 31 Pamtre*/ 2,
  /* 32 Watmel*/ 4, /* 33 Durin */ 4, /* 34 Belue */ 5, /* 35 Liechi*/ 4,
  /* 36 Ganlon*/ 5, /* 37 Salac */ 4, /* 38 Petaya*/ 3, /* 39 Apicot*/ 3,
  /* 40 Lansat*/ 2, /* 41 Starf */ 2, /* 42 Enigma*/ 4,
];

interface BerryStageGfx {
  visible: boolean;
  animNum: number;
  width: number;
  height: number;
  picTable: ReturnType<(typeof gBerryTreePicTableBuilders)[number]['build']>;
  palData: Uint16Array;
  palTag: string;
  palSlot: number;
  firstFrame: number;
}

/** Resolves the graphics of a berry tree's CURRENT stage (= the "resolution" part of
 *  SetBerryTreeGraphics, event_object_movement.c:1897-1910) : stage → animNum, OAM
 *  size (EARLY 16×16 stages 1-2 / LATE 16×32 stages 3-5, cf gBerryTreeObjectEvent
 *  GraphicsIdTable = {EARLY,EARLY,LATE,LATE,LATE}), pic table (9 frames assembled from
 *  3 PNGs), PER-STAGE palette (dirt_pile/sprout/berry), initial frame. Returns null
 *  if the PNGs are not cached. Shared by the spawn (_setupBerryTreeSpriteGraphics)
 *  and the live swap (_applyBerryTreeStageGraphicsLive). */
function _resolveBerryTreeStageGfx(npc: ObjectEvent): BerryStageGfx | null {
  const berryTreeId = npc.trainerRange_berryTreeId;
  const berryStage = GetStageByBerryTreeId(berryTreeId);
  const visible = berryStage !== BERRY_STAGE_NO_BERRY;
  const berryType = GetBerryTypeByBerryTreeId(berryTreeId);
  let berryId = berryType - 1;
  if (berryId < 0 || berryId >= gBerryTreePicTableBuilders.length) berryId = 0;
  const gfx = gBerryTreePicTableBuilders[berryId];
  // 1:1 : berryStage-- before the table/anim lookup. Empty plot → animNum 0 (dirt).
  const animNum = visible ? berryStage - 1 : 0;
  const isLate = animNum >= 2;
  const [dirtPath, sproutPath, berryPath] = _berryTreePngPaths(berryTreeId);
  const dirtPng = _npcPngCache.get(dirtPath);
  const sproutPng = _npcPngCache.get(sproutPath);
  const berryPng = _npcPngCache.get(berryPath);
  if (!dirtPng || !sproutPng || !berryPng) return null;
  const dirt1d = pngTo1dObjLayoutAllFrames(dirtPng.charData, dirtPng.widthTiles, 16, 16);
  const sprout1d = pngTo1dObjLayoutAllFrames(sproutPng.charData, sproutPng.widthTiles, 16, 16);
  const berry1d = pngTo1dObjLayoutAllFrames(berryPng.charData, berryPng.widthTiles, 16, 32);
  const picTable = gfx.build(dirt1d, sprout1d, berry1d);
  // PER-SLOT palette — 1:1 decomp `sprite->oam.paletteNum = gBerryTreePaletteSlotTable
  // Pointers[berryId][stage]` (event_object_movement.c:1909). The decomp points the OAM to
  // 1 of the 4 shared NPC banks (PALSLOT_NPC_1..4 = slots 2,3,4,5). DirtPile → slot 3,
  // Sprout → slot 4 (constants), berry frames → slot per berry. sprout.png puts its leaves
  // at indices 8-10 (greens) ≠ slot-2 berry (blue) → distinct palettes per slot, but
  // all the berries of one slot SHARE the palette (verified) → tag per SLOT = MAX
  // 4 OBJ banks (avoids the "1 bank/berry" saturation). Actual bank number = first-free
  // (debt : differs from the fixed decomp slot, colors 1:1).
  const palSrc = animNum === 0 ? dirtPng : animNum === 1 ? sproutPng : berryPng;
  const palSlot = animNum === 0 ? 3 : animNum === 1 ? 4 : (gBerryTreeBerryPaletteSlot[berryId] ?? 2);
  return {
    visible, animNum, width: 16, height: isLate ? 32 : 16,
    picTable, palData: palSrc.palette as Uint16Array, palTag: `NPC_PAL_BERRY_SLOT_${palSlot}`, palSlot,
    firstFrame: BERRY_TREE_FIRST_FRAME_BY_ANIM[animNum] ?? 0,
  };
}

/** 1:1 decomp `SetBerryTreeGraphics` (event_object_movement.c:1890) — LIVE SWAP on the
 *  EXISTING sprite (reuses npc.objTileBase, NO VRAM reallocation, like the decomp which
 *  only re-points images/oam.paletteNum/StartSpriteAnim). Called on an in-game stage
 *  change (growth, via the BerryTreeGrowth state machine) AND in the same-stage
 *  loop (sway restart). Mutates : npc.invisible/paletteBank ; oam.shape/size (16×16↔
 *  16×32 on EARLY↔LATE transition) + paletteBank + tileId ; sprite.images/paletteBank/ctcv/
 *  y2/animNum ; copies the new stage's initial frame back into VRAM (objTileBase unchanged). */
function _applyBerryTreeStageGraphicsLive(rt: DecompRuntime, npc: ObjectEvent): void {
  // 1:1 decomp : objectEvent->invisible = sprite->invisible = TRUE ; set back to FALSE if stage.
  npc.invisible = true;
  if (npc.spriteId < 0) return;
  const sprite = rt.gSprites[npc.spriteId];
  if (!sprite) return;
  sprite.invisible = true;
  const g = _resolveBerryTreeStageGfx(npc);
  if (!g || !g.visible) return;
  // FIX PALSLOT : the berry's FIXED OBJ slot (palSlot ∈ [0,11], shared like the decomp), not
  // the dynamic allocator → the berry no longer takes a [12,16) slot reserved for the weather.
  const paletteBank = PatchObjectEventPalette(g.palData, g.palSlot, 0x1300 + g.palSlot);
  npc.invisible = false;
  sprite.invisible = false;
  // Copy the new stage's initial frame back into VRAM (objTileBase reused, no reallocation).
  rt.gba.objVram.set(g.picTable[g.firstFrame].data, npc.objTileBase * 32);
  npc.paletteBank = paletteBank;
  const oamTemplate = GetBaseOamForDimensions(g.width, g.height);
  const oamIndex = sprite.oamIndex;
  rt.gba.oam[oamIndex].shape = oamTemplate.shape;
  rt.gba.oam[oamIndex].size = oamTemplate.size;
  rt.gba.oam[oamIndex].paletteBank = paletteBank;
  rt.gba.oam[oamIndex].tileId = npc.objTileBase;
  rt.gba.oam[oamIndex].priority = oamTemplate.priority;
  // (the sprite's palette is carried by the OAM — oam.paletteBank above — as at spawn.)
  sprite.tileBase = npc.objTileBase;
  sprite.images = g.picTable;
  // 1:1 event_object_movement.c:1461-1464 (ctcv + offsets) — recomputed because the size
  // changes on the EARLY↔LATE transition (the tree grows upward, base anchored).
  sprite.centerToCornerVecX = -(g.width >> 1);
  sprite.centerToCornerVecY = -(g.height >> 1);
  sprite.y2 = 16 + sprite.centerToCornerVecY;
  // 1:1 SetBerryTreeGraphics : StartSpriteAnim(sprite, berryStage) (animNum).
  sprite.animNum = g.animNum;
  sprite.animBeginning = true;
  sprite.animEnded = false;
  sprite.animCmdIndex = 0;
  sprite.animDelayCounter = 0;
  sprite.animPaused = false;
}

/** 1:1 spawn of a berry tree object event. Mirror of `TrySpawnObjectEventTemplate`
 *  (event_object_movement.c:1478) + immediate resolution of `SetBerryTreeGraphics`
 *  (1890) to the current stage's state.
 *
 *  Special case vs the standard NPC flow :
 *   - the pic table (9 frames) is assembled at runtime from 3 separate PNGs
 *     (dirt_pile + sprout + berry) via the builder `gBerryTreePicTableBuilders[berryId]` ;
 *   - the OAM size depends on the stage (EARLY 16×16 stages 1-2 / LATE 16×32 stages 3-5,
 *     cf `gBerryTreeObjectEventGraphicsIdTable = {EARLY,EARLY,LATE,LATE,LATE}`) ;
 *   - the VRAM alloc = `graphicsInfo->size` (256 = 8 tiles, sprite.c:1488-1489 +
 *     CreateSpriteAt:566), NOT `images[0].size` (DirtPile = 4 tiles only).
 *
 *  The graphics swap ON a mid-game stage CHANGE (growth →
 *  ObjectEventSetGraphicsId reallocation) remains deferred (debt R3) : the initial
 *  berries are frozen (stopGrowth=TRUE), so the stage state is resolved once
 *  at spawn. `tickBerryTreeGrowth`/`setBerryTreeGraphics` keep on
 *  resynchronizing `animNum` every frame (no-op for a static tree). */
/** Creates (or recreates) the graphic SPRITE of a berry tree for an already
 *  initialized object event (npc.trainerRange_berryTreeId set). Shared by the initial spawn
 *  (_spawnBerryTreeFromTemplate) AND the respawn on return from a menu
 *  (SpawnObjectEventOnReturnToField, event_object_movement.c:1728).
 *
 *  1:1 decomp : SpawnObjectEventOnReturnToField recreates the sprite of EVERY active
 *  object event via its graphicsId, then the movement type re-runs SetBerryTreeGraphics
 *  (sprite.data[7]=0 on the new sprite) to re-apply the berry's pics.
 *  Our helper does both at once (berry pics of the berryType + stage frame).
 *  Without it, opening a menu (bag) then returning to the OW left the berry tree
 *  invisible (`_respawnNpcSpriteForReturnToField` → `catalog['OBJ_EVENT_GFX_BERRY_TREE']`
 *  = undefined → sprite never recreated).
 *
 *  Sets : npc.invisible/spriteId/objTileBase/objTileCount/paletteBank/inanimate/
 *  is16x16/is32x32/useSubsprites + sprite.images/anims/animNum. Does NOT touch the
 *  identity/position fields (= preserved on respawn). Returns false if the PNGs
 *  are not cached or if the tiles/palette alloc fails. */
function _setupBerryTreeSpriteGraphics(npc: ObjectEvent, rt: DecompRuntime): boolean {
  // ─── 1:1 SetBerryTreeGraphics graphics resolution — shared resolver ──────────
  // (stage → animNum, EARLY/LATE OAM size, 9-frame pic table, per-stage palette,
  //  initial frame). Shared with the live swap `_applyBerryTreeStageGraphicsLive`.
  const g = _resolveBerryTreeStageGfx(npc);
  if (!g) return false;  // PNGs (dirt/sprout/berry) not cached yet → caller retries.
  const { visible, animNum, width, height, picTable, palData, palSlot, firstFrame } = g;

  // 1:1 decomp : AllocSpriteTiles(graphicsInfo->size / TILE_SIZE_4BPP) = 256/32 = 8.
  // (gObjectEventGraphicsInfo_BerryTree{,EarlyStages,LateStages}.size = 256 = the
  // largest frame 16×32 ; enough for all the sprite's frames.)
  const objTileCount = 8;
  const objTileBase = AllocSpriteTiles(objTileCount);
  if (objTileBase < 0) return false;

  // FIX PALSLOT : the berry's FIXED OBJ slot (cf. _applyBerryTreeStageGraphicsLive) → outside [12,16).
  const paletteBank = PatchObjectEventPalette(palData, palSlot, 0x1300 + palSlot);

  // Copy the stage's initial frame into VRAM (= state before the anim runs).
  rt.gba.objVram.set(picTable[firstFrame].data, objTileBase * 32);

  // ─── Object event graphics fields (NOT identity/position) ───────────────────
  // 1:1 SetBerryTreeGraphics : invisible if BERRY_STAGE_NO_BERRY.
  npc.invisible = !visible;
  npc.objTileBase = objTileBase;
  npc.objTileCount = objTileCount;
  npc.paletteBank = paletteBank;
  // 1:1 decomp : inanimate=TRUE (gObjectEventGraphicsInfo_BerryTree). is16x16/
  // is32x32/useSubsprites = false → frame driven by the sprite anim system
  // (dynamic copy), not by the tileId cycle of updateNpcSpriteFrame.
  npc.inanimate = true;
  npc.is16x16 = false;
  npc.is32x32 = false;
  npc.useSubsprites = false;

  // ─── Sprite creation (1:1 images/dynamic-copy flow, cf _hasNewFlow) ─────────
  const oamTemplate = GetBaseOamForDimensions(width, height);
  const result = rt.CreateSpriteAtOam({
    tileId: objTileBase,
    paletteBank,
    x: 0, y: 0,
    shape: oamTemplate.shape, size: oamTemplate.size,
    priority: oamTemplate.priority,
    paletteMode: 0,
    affineMode: 0,
  });
  npc.spriteId = result.spriteId;
  const sprite = rt.gSprites[npc.spriteId];
  if (sprite) {
    sprite.tileBase = objTileBase;
    sprite.images = picTable;
    sprite.anims = sAnimTable_BerryTree as unknown as ReadonlyArray<ReadonlyArray<unknown>>;
    sprite.usingSheet = false;
    sprite.sheetTileStart = 0;
    // 1:1 event_object_movement.c:1461-1464 (ctcv + offsets).
    sprite.centerToCornerVecX = -(width >> 1);
    sprite.centerToCornerVecY = -(height >> 1);
    sprite.y2 = 16 + sprite.centerToCornerVecY;
    // 1:1 SetBerryTreeGraphics : StartSpriteAnim(sprite, berryStage) (animNum).
    if (visible) {
      sprite.animNum = animNum;
      sprite.animBeginning = true;
      sprite.animEnded = false;
      sprite.animCmdIndex = 0;
      sprite.animDelayCounter = 0;
    }
  }
  rt.gba.oam[result.oamIndex].flipH = false;
  rt.gba.oam[result.oamIndex].priority = oamTemplate.priority;
  return true;
}

function _spawnBerryTreeFromTemplate(
  template: ObjectEventTemplate,
  currentMapId: string,
  rt: DecompRuntime,
): boolean {
  // Hide flag (1:1 decomp TrySpawnObjectEvents : NPC hidden if flagId set).
  if (template.flagId && template.flagId !== '0' && FlagGet(template.flagId)) return false;

  // Dedup (1:1 GetAvailableObjectEventId) — identical to the standard flow.
  const existing = gObjectEvents.findIndex(o => {
    if (!o.active || o.mapId !== currentMapId) return false;
    if (template.localIdRaw && o.localIdRaw === template.localIdRaw) return true;
    if (!template.localIdRaw
        && o.initialCoordsX === template.x + MAP_OFFSET
        && o.initialCoordsY === template.y + MAP_OFFSET) return true;
    return false;
  });
  if (existing >= 0) return false;

  const slot = gObjectEvents.findIndex(o => !o.active);
  if (slot < 0) return false;

  // ─── Init ObjectEvent identity + position (1:1 InitObjectEventStateFromTemplate) ─
  const cam = GetCameraTopLeftCoords();
  const npc = gObjectEvents[slot];
  npc.active = true;
  npc.graphicsId = 'OBJ_EVENT_GFX_BERRY_TREE';
  npc.movementType = template.movementTypeRaw ?? '';
  npc.localId = template.localId;
  npc.localIdRaw = template.localIdRaw;
  npc.mapId = currentMapId;
  npc.scriptLabel = template.script ?? '';
  // CRITICAL : field never copied by the standard flow ; without this
  // GetStageByBerryTreeId always reads berryTrees[0]. Set BEFORE the graphics helper.
  npc.trainerRange_berryTreeId = template.trainerRange_berryTreeId;
  npc.currentCoordsX = template.x + MAP_OFFSET;
  npc.currentCoordsY = template.y + MAP_OFFSET;
  npc.previousCoordsX = template.x + MAP_OFFSET;
  npc.previousCoordsY = template.y + MAP_OFFSET;
  npc.facingDirection = movementTypeToInitialFacing(npc.movementType);
  npc.movementDirection = npc.facingDirection;
  npc.previousMovementDirection = npc.facingDirection;
  ObjectEventUpdateMetatileBehaviors(npc);
  // Position sprite 1:1 SetSpritePosToMapCoords (event_object_movement.c:4801).
  let dx = -gTotalCamera.pixelOffsetX - gFieldCamera.x;
  let dy = -gTotalCamera.pixelOffsetY - gFieldCamera.y;
  if (gFieldCamera.x > 0) dx += 16;
  if (gFieldCamera.x < 0) dx -= 16;
  if (gFieldCamera.y > 0) dy += 16;
  if (gFieldCamera.y < 0) dy -= 16;
  npc.worldX = (npc.currentCoordsX - cam.x) * 16 + 8 + dx;
  npc.worldY = (npc.currentCoordsY - cam.y) * 16 + dy;
  npc.movementStep = 0;
  npc.movementDelay = 0;
  npc.walkFramesLeft = 0;
  npc.walkDirection = DIR_NONE;
  npc.walkAnimAlt = 0;
  npc.frozen = false;
  npc.initialCoordsX = template.x + MAP_OFFSET;
  npc.initialCoordsY = template.y + MAP_OFFSET;
  npc.movementRangeX = template.movementRangeX;
  npc.movementRangeY = template.movementRangeY;
  if (movementTypeHasRange(npc.movementType)) {
    if (npc.movementRangeX === 0) npc.movementRangeX = 1;
    if (npc.movementRangeY === 0) npc.movementRangeY = 1;
  }
  npc.directionSeqIdx = 0;

  // ─── Graphics + sprite (helper shared with the return-from-menu respawn) ─────
  if (!_setupBerryTreeSpriteGraphics(npc, rt)) {
    npc.active = false;  // alloc/PNG failed → frees the slot
    return false;
  }
  console.log(`[object-events] spawn berry tree slot=${slot} treeId=${npc.trainerRange_berryTreeId} stage=${GetStageByBerryTreeId(npc.trainerRange_berryTreeId)} at (${template.x}, ${template.y}) visible=${!npc.invisible}`);
  return true;
}

/** Spawn 1 NPC from a template. SYNC : reads the PNG from _npcPngCache.
 *  Returns true if the spawn succeeded, false if skipped (= dedup hit, pool full,
 *  PNG not cached, non-standard graphics, etc).
 *
 *  Phase 4.8 Task 2 : extracted from SpawnObjectEventsOnMap so it can
 *  be called by the per-frame sync TrySpawnObjectEvents. */
function _spawnSingleNpcFromTemplate(
  template: ObjectEventTemplate,
  currentMapId: string,
  rt: DecompRuntime,
  catalog: Record<string, GraphicsInfo>,
): boolean {
  if (!template.graphicsIdRaw) return false;
  let graphicsKey = template.graphicsIdRaw;
  // 1:1 decomp `event_object_movement.c:820` :
  //   if (graphicsId >= OBJ_EVENT_GFX_VARS)
  //     graphicsId = VarGetObjectEventGraphicsId(graphicsId - OBJ_EVENT_GFX_VARS);
  // OBJ_EVENT_GFX_VAR_N (N=0..7) = placeholder graphics_id resolved at
  // runtime via VAR_OBJ_GFX_ID_N. Used by the rival NPCs (= opposite-gender
  // sprite) + Wally + other dynamic NPCs.
  const varMatch = graphicsKey.match(/^OBJ_EVENT_GFX_VAR_(\d+)$/);
  if (varMatch) {
    const n = Number(varMatch[1]);
    const varName = `VAR_OBJ_GFX_ID_${n}`;
    const gfxIdValue = VarGet(varName);
    if (gfxIdValue !== 0) {
      const resolved = _reverseDecompConstant(gfxIdValue, 'OBJ_EVENT_GFX_');
      if (resolved) {
        graphicsKey = resolved;
      } else {
        console.warn(`[object-events] OBJ_EVENT_GFX_VAR_${n} resolved to ${gfxIdValue} but no matching OBJ_EVENT_GFX_ const found, skip`);
        return false;
      }
    } else {
      // VAR_OBJ_GFX_ID_N = 0 (= not set by a script yet). Do not spawn —
      // the decomp would do the same (= blank/invisible sprite).
      return false;
    }
  }
  // Berry tree : special case (absent from the catalog, 3 separate PNGs assembled at
  // runtime per berryType + OAM size swap per stage). Dispatch
  // to the dedicated 1:1 decomp spawner (TrySpawnObjectEventTemplate +
  // SetBerryTreeGraphics, event_object_movement.c:1478 + 1890).
  if (graphicsKey === 'OBJ_EVENT_GFX_BERRY_TREE') {
    return _spawnBerryTreeFromTemplate(template, currentMapId, rt);
  }
  const graphics = catalog[graphicsKey];
  if (!graphics) return false;
  // 1:1 decomp `TrySpawnObjectEvents` (event_object_movement.c:1670) :
  //   if (... && !FlagGet(template->flagId)) TrySpawnObjectEventTemplate(...)
  // → an NPC with a set flag is HIDDEN. E.g. FLAG_HIDE_LITTLEROOT_TOWN_BIRCH
  // keeps Birch from appearing as long as he is hidden by the story.
  // template.flagId == "0" or "" → no flag (= always show).
  if (template.flagId && template.flagId !== '0' && FlagGet(template.flagId)) {
    return false;
  }
  // Phase 4.10 : multi-size NPC support :
  //   - 16×32 standard people sprites (= overworld_frame anim 9 frames).
  //   - 16×16 inanimate (= moving box, berry tree, egg, etc.).
  //   - 32×32 large Pokemon (= Vigoroth_Carrying_Box movers, Latios, etc.).
  //   - 48×48 truck (= subsprites 12 OAMs).
  // Session 123 : 32×32 added because the Vigoroth movers were silently skipped
  // → "the movers are missing (big Pokémon NPC sprite)" in BrendansHouse_1F.
  const is48x48 = graphics.frameWidth === 48 && graphics.frameHeight === 48;
  const is32x32 = graphics.frameWidth === 32 && graphics.frameHeight === 32;
  const is16x32 = graphics.frameWidth === 16 && graphics.frameHeight === 32;
  const is16x16 = graphics.frameWidth === 16 && graphics.frameHeight === 16;
  if (!is48x48 && !is32x32 && !is16x32 && !is16x16) return false;
  if (graphics.displayWidth !== graphics.frameWidth || graphics.displayHeight !== graphics.frameHeight) return false;

  // STRICT 1:1 decomp `GetAvailableObjectEventId` (event_object_movement.c:1263) :
  // dedup by (localId, mapId). If the template has a localId > 0 (= localId resolved
  // from a defined localIdRaw), we dedup BY LOCALID. Otherwise fall back to coords.
  //
  // Bug 2026-05-24 : dedup by coords alone created duplicates when
  // the overlay (saveblock setobjectxyperm) changes x/y → 2 MOMs spawned (= 1 at
  // the pristine mapHeader x=2 + 1 at the overlay x=4). Fix : dedup by localId first
  // (= 1:1 decomp), coords fallback for templates with localId=0 (= generic NPCs).
  const existing = gObjectEvents.findIndex(o => {
    if (!o.active || o.mapId !== currentMapId) return false;
    // Dedup by localIdRaw if defined (= 1:1 decomp localId).
    if (template.localIdRaw && o.localIdRaw === template.localIdRaw) return true;
    // Coords fallback for anonymous templates (localId=0, no localIdRaw).
    if (!template.localIdRaw
        && o.initialCoordsX === template.x + MAP_OFFSET
        && o.initialCoordsY === template.y + MAP_OFFSET) return true;
    return false;
  });
  if (existing >= 0) return false;

  const slot = gObjectEvents.findIndex(o => !o.active);
  if (slot < 0) return false;

  // SYNC : PNG from cache. If not cached, skip — the caller must have preloaded.
  const pngPath = `${BASE}/${graphics.png}`;
  const png = _npcPngCache.get(pngPath);
  if (!png) return false;

  // ─── C1.3 — STRICT 1:1 decomp flow unified (TrySpawnObjectEventTemplate) ───
  //
  // Pre-convert the row-major PNG → consecutive 1D OBJ frames (= decomp ROM format
  // gObjectEventPic_*). Without it the `subarray(N*sz, (N+1)*sz)` of the pic_table
  // factories mixes up the frames (= "2 stacked heads" bug).
  // 1:1 decomp : graphicsInfo (= source of the `images`) is resolved BEFORE
  // AllocSpriteTiles, because the alloc size depends on `images->size` (sprite.c:566).
  const _pic1dObj = pngTo1dObjLayoutAllFrames(
    png.charData, png.widthTiles, graphics.frameWidth, graphics.frameHeight,
  );
  // STRICT 1:1 decomp : some factories (= BrendanNormal/MayNormal/Rival
  // BrendanNormal/RivalMayNormal) expect 2 separate PNG buffers (= mixed
  // walking + running frames in sPicTable_X[18]). The secondary one is defined
  // in MULTI_PNG_SECONDARY_PATHS and preloaded by preloadNpcGraphicsForMap.
  // Convert the 2nd row-major PNG → 1D OBJ and pass it to the factory.
  const _factory = gObjectEventGraphicsInfoPointers[graphicsKey];
  const _numPicsExpected = _factory ? _factory.length : 1;
  const _picsArgs: Uint8Array[] = [_pic1dObj];
  if (_numPicsExpected > 1) {
    const secondaryRelPath = MULTI_PNG_SECONDARY_PATHS[graphicsKey];
    const secondaryPng = secondaryRelPath ? _npcPngCache.get(`${BASE}/${secondaryRelPath}`) : undefined;
    if (secondaryPng) {
      const sec1dObj = pngTo1dObjLayoutAllFrames(
        secondaryPng.charData, secondaryPng.widthTiles, graphics.frameWidth, graphics.frameHeight,
      );
      _picsArgs.push(sec1dObj);
    } else {
      // Fallback (= debt : 2nd PNG not loaded, duplicate the primary to avoid
      // an undefined subarray crash). Running frames will show the normal frames.
      console.warn(`[object-events] secondary PNG missing for ${graphicsKey} (path=${secondaryRelPath ?? 'undefined'})`);
      _picsArgs.push(_pic1dObj);
    }
  }
  const _graphicsInfo_1to1 = GetObjectEventGraphicsInfo(graphicsKey, ..._picsArgs);
  const _hasNewFlow = _graphicsInfo_1to1 && _graphicsInfo_1to1.images.length > 0;

  // STRICT 1:1 decomp sprite.c:562-575 `CreateSpriteAt` branch `if (tileTag == TAG_NONE)` :
  //   sprite->images = template->images;
  //   tileNum = AllocSpriteTiles(images->size / TILE_SIZE_4BPP);   // = ONE frame
  //   if (tileNum == -1) { ResetSprite(); return MAX_SPRITES; }
  //   sprite->usingSheet = FALSE;
  // NPCs have tileTag == TAG_NONE → AllocSpriteTiles from the general bitmap.
  // images/dynamic-copy flow (= _hasNewFlow) : we allocate EXACTLY the tiles
  // of ONE frame (= images[0].size / TILE_SIZE_4BPP). The current frame is
  // copied back into those same tiles (oam.tileId = objTileBase) by AnimateSprite →
  // RequestSpriteFrameImageCopy → ProcessSpriteCopyRequests (sprite-animation.ts).
  // Without it (= old shortcut TILES_PER_NPC=72/NPC) OBJ VRAM saturated on
  // crowded maps (= the warp arrow landed on tile 0 = player). The legacy
  // preloaded multi-frame sprites (is48x48/is32x32/is16x16/else branches) keep
  // TILES_PER_NPC (= migration debt : not yet ported to the images flow).
  const _objTileCount = (_hasNewFlow && _graphicsInfo_1to1 && _graphicsInfo_1to1.images[0])
    ? Math.ceil(_graphicsInfo_1to1.images[0].size / 32)   // TILE_SIZE_4BPP = 32 bytes
    : TILES_PER_NPC;
  const objTileBase = AllocSpriteTiles(_objTileCount);
  if (objTileBase < 0) return false;

  // STRICT 1:1 decomp event_object_movement.c:1577-1578 + 2014-2025 :
  //   if (spriteTemplate->paletteTag != TAG_NONE)
  //       LoadObjectEventPalette(spriteTemplate->paletteTag);
  // LoadObjectEventPalette → LoadSpritePaletteIfTagExists → LoadSpritePalette
  // (sprite.c:1589-1608) : dedup by the SHARED `paletteTag` (OBJ_EVENT_PAL_TAG_NPC_X).
  // FIX OBJ palette over-alloc : we used `NPC_PAL_<graphicsKey>` (= 1 slot PER
  // distinct graphics → 14-16 slots full → ZERO room for weather). The decomp shares 4
  // NPC palettes (npc_1..4) : N NPC_1 graphics → 1 single slot. So we dedup by the
  // REAL shared tag `_graphicsInfo_1to1.paletteTag` → ≤ ~12 object slots, [12,16) free
  // for the weather (cf. the decomp PALSLOT scheme, OBJ_PALSLOT_COUNT=12).
  // FIX PALSLOT over-alloc (root cause of the pink weather) : load the palette into the
  // graphics' FIXED OBJ slot (`paletteSlot` ∈ [0,11]) via PatchObjectEventPalette (direct
  // LoadPalette), instead of the dynamic allocator. Object events NEVER use AllocSpritePalette →
  // they never touch [12,16) (reserved for the weather by FreeAndReserveObjectSpritePalettes).
  // The graphics of one slot SHARE the palette (npc_1..4 ; asset-compatible, verified A/B).
  const _palSlot = _graphicsInfo_1to1?.paletteSlot ?? PALSLOT_NPC_1;
  const _palTag1to1 = _graphicsInfo_1to1?.paletteTag;
  const _markTag = typeof _palTag1to1 === 'number' && _palTag1to1 !== OBJ_EVENT_PAL_TAG_NONE
    ? _palTag1to1 : (0x1300 + _palSlot);
  const paletteBank = PatchObjectEventPalette(png.palette as Uint16Array, _palSlot, _markTag);

  if (_hasNewFlow && _graphicsInfo_1to1) {
    // Strict 1:1 flow : copy ONLY frame 0 into VRAM (= initial state).
    // AnimateSprite + RequestSpriteFrameImageCopy → ProcessSpriteCopyRequests
    // copies images[N].data back into the VRAM slot on every anim cmd.
    rt.gba.objVram.set(_graphicsInfo_1to1.images[0].data, objTileBase * 32);
  } else if (is48x48) {
    // 48×48 truck : 36 tiles row-major sequential (= matches sOamTable_48x48
    // tileOffsets 0, 4, 6, 10, ... 34). PNG layout : 6×6 tiles row-major.
    // Just copy the 36 tiles directly into OBJ VRAM at objTileBase.
    rt.gba.objVram.set(png.charData.subarray(0, 36 * 32), objTileBase * 32);
  } else if (is32x32) {
    // 32×32 large Pokemon (= Vigoroth movers, Latios, etc.).
    //
    // **Session 124 fix Bug 1** : the row-major PNG does NOT MATCH the OBJ 1D MAP
    // format. For a multi-frame PNG (= Vigoroth 5 horizontal 32x32
    // frames, 160x32 PNG = 20 tiles wide), copying `subarray(0, 16*32)` takes
    // the FIRST 16 row-major tiles of the PNG = 16 tiles of row 0 (= 4
    // partial frames horizontally) → garbage rendering.
    //
    // Fix : use pngTo1dObjLayoutSingleFrame (= reorganizes the 16 tiles of a
    // frame N into frame-local row-major).
    //
    // 1:1 decomp multi-frame anim (session 2026-05-20 user-flag Vigoroth) :
    // 1:1 decomp `sPicTable_Vigoroth*` (object_event_pic_tables.h:928-950) +
    // `sAnim_GoSouth/North/West/East` (object_event_anims.h:202-236) :
    //   - VIGOROTH_CARRYING_BOX : face=PNG[0], walk1=PNG[1], walk2=PNG[2]
    //     (= face down with box + 2 walk-down frames ; the hFlip toward east
    //      uses the same frames because the sprite stays facing DOWN).
    //   - VIGOROTH_FACING_AWAY : face=PNG[3], walk1=PNG[4], walk2=PNG[4]
    //     (= face up ; no distinct walk2 in the PNG, walk1 repeated on the
    //      walk1/walk2 sub-frames of sAnim_GoNorth → 2-frame oscillation).
    //   - other 32x32 (future) : face=0, walk1=1, walk2=2 (defaults).
    //
    // Load the 3 frames consecutively into VRAM at objTileBase so that
    // the is32x32 branch of updateNpcSpriteFrame can cycle oam.tileId between
    // objTileBase, objTileBase+16, objTileBase+32 (16 tiles per 32×32 frame).
    let faceFrame = 0;
    let walk1Frame = 1;
    let walk2Frame = 2;
    if (graphicsKey === 'OBJ_EVENT_GFX_VIGOROTH_FACING_AWAY') {
      faceFrame = 3;
      walk1Frame = 4;
      walk2Frame = 4;  // no distinct walk2 in the PNG
    }
    const faceTiles = pngTo1dObjLayoutSingleFrame(png.charData, faceFrame, png.widthTiles, 32, 32);
    const walk1Tiles = pngTo1dObjLayoutSingleFrame(png.charData, walk1Frame, png.widthTiles, 32, 32);
    const walk2Tiles = pngTo1dObjLayoutSingleFrame(png.charData, walk2Frame, png.widthTiles, 32, 32);
    rt.gba.objVram.set(faceTiles, objTileBase * 32);
    rt.gba.objVram.set(walk1Tiles, (objTileBase + 16) * 32);
    rt.gba.objVram.set(walk2Tiles, (objTileBase + 32) * 32);
  } else if (is16x16) {
    // 16×16 — may be inanimate (= moving box, berry, egg) OR animate (=
    // NINJA_BOY, kids 9-frame standard anim). Bug B3 2026-05-24 : the naive
    // row-major copy took the first 4 tiles of the PNG → frame 0 top-left,
    // frame 0 top-right, frame 1 top-left, frame 1 top-right (= "2 stacked
    // heads").
    //
    // Fix : load up to 9 consecutive frames into VRAM via
    // pngTo1dObjLayoutSingleFrame (= frame-local 1D OBJ layout). If the PNG
    // contains < 9 frames (= inanimate), we load what is available (the
    // sprite stays static via cfg.face=0).
    const numAvailFrames = Math.min(9, Math.floor(png.widthTiles / 2));
    for (let f = 0; f < numAvailFrames; f++) {
      const frameTiles = pngTo1dObjLayoutSingleFrame(png.charData, f, png.widthTiles, 16, 16);
      rt.gba.objVram.set(frameTiles, (objTileBase + f * 4) * 32);
    }
  } else {
    const numFrames = (png.widthTiles * png.heightTiles) / TILES_PER_FRAME_16x32;
    const reordered = pngTo1dObjLayout(png.charData, numFrames, png.widthTiles, 16, 32);
    rt.gba.objVram.set(reordered, objTileBase * 32);
  }
  // STRICT 1:1 decomp : AllocSpriteTiles (above) already marks the tiles
  // as allocated in `sSpriteTileAllocBitmap`. LoadSpritePalette (above)
  // already marks `sSpritePaletteTags[paletteBank]` + writes the palette via
  // DoLoadSpritePalette (sprite.c:1618-1621 = LoadPalette unfaded+faded buffers
  // at OBJ_PLTT_ID(slot)). No double write here.
  //
  // Web debt note : we loaded `png.palette` directly via LoadSpritePalette,
  // but the decomp would have passed an `OBJ_EVENT_PAL_TAG_<X>` from
  // `sObjectEventSpritePalettes[]` (= decomp data constant). We use a
  // string tag `NPC_PAL_${graphicsKey}` that is unique per graphicsKey →
  // functional equivalent for the tag system.

  const cam = GetCameraTopLeftCoords();
  const npc = gObjectEvents[slot];
  npc.active = true;
  // 1:1 decomp `InitObjectEventStateFromTemplate` (event_object_movement.c:1300-1301) :
  // active = TRUE; triggerGroundEffectsOnMove = TRUE. Without it, DoGroundEffects_OnSpawn
  // never fires for a static NPC → no reflection/grass-on-spawn near water/grass
  // (the flag is consumed on the 1st tick of TickObjectEventMovements, grid already loaded).
  npc.triggerGroundEffectsOnMove = true;
  // 1:1 reset of the ground-effect "once" flags (= ClearObjectEvent zeroes everything before
  // the set) : a reused slot can keep stale hasReflection/inX → would force
  // GetGroundEffectFlags_* to skip the re-trigger. Set back to false (post-ClearObjectEvent value).
  npc.hasReflection = false;
  npc.inShortGrass = false;
  npc.inShallowFlowingWater = false;
  npc.inSandPile = false;
  npc.inHotSprings = false;
  npc.disableCoveringGroundEffects = false;
  npc.invisible = false;
  npc.graphicsId = graphicsKey;
  npc.movementType = template.movementTypeRaw ?? '';
  npc.localId = template.localId;
  npc.localIdRaw = template.localIdRaw;  // Phase 4.10 : for movement-system applymovement.
  npc.mapId = currentMapId;  // Phase 4.8 : track map of origin for cross-border dedup.
  npc.scriptLabel = template.script ?? '';
  // 1:1 decomp `InitObjectEventStateFromTemplate` (event_object_movement.c:1330/1332) :
  //   objectEvent->trainerType = template->trainerType;
  //   objectEvent->trainerRange_berryTreeId = template->trainerRange_berryTreeId;
  // Required by trainer aggro (CheckForTrainersWantingBattle reads npc.trainerType) and by
  // the berry trees (the specialized berry-tree spawn already set it ; here = standard flow).
  npc.trainerType = template.trainerType;
  npc.trainerRange_berryTreeId = template.trainerRange_berryTreeId;
  // 1:1 decomp `InitObjectEventStateFromTemplate` (event_object_movement.c:1298-1312) :
  //   x = template->x + MAP_OFFSET;
  //   y = template->y + MAP_OFFSET;
  //   objectEvent->currentCoords.x = x;
  //   objectEvent->currentCoords.y = y;
  //   objectEvent->previousCoords.x = x;
  //   objectEvent->previousCoords.y = y;
  // Post R3 refactor : INTERNAL storage, strict 1:1 path identical to the decomp.
  npc.currentCoordsX = template.x + MAP_OFFSET;
  npc.currentCoordsY = template.y + MAP_OFFSET;
  npc.previousCoordsX = template.x + MAP_OFFSET;
  npc.previousCoordsY = template.y + MAP_OFFSET;
  npc.facingDirection = movementTypeToInitialFacing(npc.movementType);
  npc.movementDirection = npc.facingDirection;
  npc.previousMovementDirection = npc.facingDirection;
  // 1:1 decomp `GetAllGroundEffectFlags_OnSpawn` (event_object_movement.c:7389)
  // calls `ObjectEventUpdateMetatileBehaviors(objEvent)` at spawn to init the
  // `currentMetatileBehavior` + `previousMetatileBehavior` cached fields.
  ObjectEventUpdateMetatileBehaviors(npc);
  npc.objTileBase = objTileBase;
  npc.objTileCount = _objTileCount;
  npc.paletteBank = paletteBank;
  // Post R3 refactor : npc.currentCoords already INTERNAL (= template + MAP_OFFSET).
  const npcGBackupCol = npc.currentCoordsX;
  const npcGBackupRow = npc.currentCoordsY;
  // Phase 4.9 audit : 1:1 decomp `SetSpritePosToMapCoords` (event_object_movement.c:4801).
  //
  // ```c
  // s16 dx = -gTotalCameraPixelOffsetX - gFieldCamera.x;
  // s16 dy = -gTotalCameraPixelOffsetY - gFieldCamera.y;
  // if (gFieldCamera.x > 0) dx += 16;
  // if (gFieldCamera.x < 0) dx -= 16;
  // if (gFieldCamera.y > 0) dy += 16;
  // if (gFieldCamera.y < 0) dy -= 16;
  // *destX = ((mapX - pos.x) << 4) + dx;
  // *destY = ((mapY - pos.y) << 4) + dy;
  // ```
  //
  // The `+/- 16` when gFieldCamera.{x,y} is non-zero (= mid-step) snaps the spawned
  // sprite to the post-step position. Without it, NPCs spawned mid-step (= via the
  // orchestrator at tile boundary frame 0 where gFieldCamera.y = ±1 post-update)
  // drift by 16 px for the rest of the step (= "1 square too low/high" drift).
  //
  // Our convention (post-refactor) : cam.x/y = playerLogical (= 1:1 decomp pos).
  let dx = -gTotalCamera.pixelOffsetX - gFieldCamera.x;
  let dy = -gTotalCamera.pixelOffsetY - gFieldCamera.y;
  if (gFieldCamera.x > 0) dx += 16;
  if (gFieldCamera.x < 0) dx -= 16;
  if (gFieldCamera.y > 0) dy += 16;
  if (gFieldCamera.y < 0) dy -= 16;
  // 1:1 decomp `(mapX - pos.x) << 4 + dx` (event_object_movement.c:4801).
  // mapX = NPC's gBackup-frame coord. pos.x = LOGICAL.x player (= cam.x).
  // (npcGBackupCol - cam.x) = (template.x + 7 - LOGICAL.x_player) = "cols from view top-left".
  // Player drawn at view (7, 7) with BG_VOFS = 40 → screen y centered.
  npc.worldX = (npcGBackupCol - cam.x) * 16 + 8 + dx;
  npc.worldY = (npcGBackupRow - cam.y) * 16 + dy;
  npc.movementStep = 0;
  npc.movementDelay = 0;
  npc.walkFramesLeft = 0;
  npc.walkDirection = DIR_NONE;
  npc.walkAnimAlt = 0;
  npc.frozen = false;
  // Post R3 refactor : initialCoords INTERNAL (= +MAP_OFFSET) 1:1 decomp
  // event_object_movement.c:1307.
  npc.initialCoordsX = template.x + MAP_OFFSET;
  npc.initialCoordsY = template.y + MAP_OFFSET;
  npc.movementRangeX = template.movementRangeX;
  npc.movementRangeY = template.movementRangeY;
  // 1:1 decomp event_object_movement.c:1323-1328 — force range = 1 if 0 and
  // movementType ∈ sMovementTypeHasRange.
  if (movementTypeHasRange(npc.movementType)) {
    if (npc.movementRangeX === 0) npc.movementRangeX = 1;
    if (npc.movementRangeY === 0) npc.movementRangeY = 1;
  }
  npc.directionSeqIdx = 0;

  // STRICT 1:1 decomp event_object_movement.c:1487 :
  //   graphicsInfo = GetObjectEventGraphicsInfo(template->graphicsId);
  //   MakeSpriteTemplateFromObjectEventTemplate(template, &spriteTemplate, ...);
  //   spriteTemplate.oam = graphicsInfo->oam;  ← shape/size/priority source
  // At CreateSpriteAt : sprite->oam = *template->oam (= struct copy).
  //
  // Look up graphicsInfo in the 1:1-ported pointer table (= 245 factories in
  // data/object_events/object_event_graphics_info.ts). If found, use graphicsInfo.oam
  // (= authoritative decomp source). Otherwise fall back to GetBaseOamForDimensions
  // which derives from the PNG dimensions (= the dynamic OBJ_EVENT_GFX_VAR_* case).
  const graphicsInfo = _graphicsInfo_1to1;
  const oamTemplate = graphicsInfo?.oam ?? GetBaseOamForDimensions(graphics.frameWidth, graphics.frameHeight);

  // ─── C1.3 — STRICT 1:1 decomp CreateSprite unified ────────────────────────
  //
  // If graphicsInfo + images are available (= 245 patched entries), we
  // use the strict 1:1 decomp flow (event_object_movement.c:1418-1499) :
  //   CreateSprite(spriteTemplate) → sprite.images = graphicsInfo.images
  //   sprite.centerToCornerVecX = -(width >> 1);
  //   sprite.centerToCornerVecY = -(height >> 1);
  //   sprite.x += 8;
  //   sprite.y += 16 + ctcvY;
  //   StartSpriteAnim(sprite, GetFaceDirectionAnimNum(facing));
  if (_hasNewFlow && graphicsInfo) {
    const result = rt.CreateSpriteAtOam({
      tileId: objTileBase,
      paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: oamTemplate.priority,
      paletteMode: 0,
      affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.tileBase = objTileBase;
      // STRICT 1:1 decomp sprite.c:CreateSpriteAt — branch tileTag==TAG_NONE :
      //   sprite->images = template->images;
      //   sprite->usingSheet = FALSE;
      sprite.images = graphicsInfo.images;
      // 1:1 decomp `sprite->anims = template->anims` (sprite.c:544).
      sprite.anims = graphicsInfo.anims as ReadonlyArray<ReadonlyArray<unknown>> | null;
      sprite.usingSheet = false;
      sprite.sheetTileStart = 0;
      // 1:1 decomp event_object_movement.c:1461-1464 :
      //   sprite->centerToCornerVecX = -(graphicsInfo->width >> 1);
      //   sprite->centerToCornerVecY = -(graphicsInfo->height >> 1);
      //   sprite->x += 8;
      //   sprite->y += 16 + sprite->centerToCornerVecY;
      sprite.centerToCornerVecX = -(graphicsInfo.width >> 1);
      sprite.centerToCornerVecY = -(graphicsInfo.height >> 1);
      // sprite.x += 8 → we already have it via worldX = (col - cam.x) * 16 + 8 + dx.
      // sprite.y += 16 + ctcvY → we apply it via sprite.y2.
      sprite.y2 = 16 + sprite.centerToCornerVecY;
      // 1:1 decomp event_object_movement.c:1470-1471 :
      //   if (!objectEvent->inanimate)
      //       StartSpriteAnim(sprite, GetFaceDirectionAnimNum(facingDirection));
      if (!graphicsInfo.inanimate && sprite.anims && sprite.anims.length > 0) {
        sprite.animNum = GetFaceDirectionAnimNum(npc.facingDirection);
        sprite.animBeginning = true;
        sprite.animEnded = false;
        sprite.animCmdIndex = 0;
        sprite.animDelayCounter = 0;
      }
    }
    rt.gba.oam[result.oamIndex].flipH = false;
    rt.gba.oam[result.oamIndex].priority = oamTemplate.priority;
    // STRICT 1:1 decomp event_object_movement.c:1494-1496 :
    //   gSprites[..spriteId].images = graphicsInfo->images;
    //   if (subspriteTables)
    //       SetSubspriteTables(&gSprites[..].spriteId], subspriteTables);
    //
    // But : the decomp's `SetSubspriteTables` (sprite.c:1659-1664) does NOT hide the
    // primary OAM. It is the rendering that decides, per `subspriteTableNum`
    // (= sElevationToSubspriteTableNum[elevation]) AND `subspriteCount > 0`.
    //
    // Our TS `SetSubspriteTables(spriteId, subsprites)` hides the primary
    // unconditionally. So if we pass subspriteTables[0].subsprites
    // for a 16x32 (= empty `[]` placeholder), the primary is hidden + 0
    // child OAM → INVISIBLE NPC (bug G3 on Mom).
    //
    // Strict 1:1 decomp = ALL NPCs set up subspriteTables, and the
    // rendering picks subspriteTableNum via elevation. Our rendering
    // (= updateNpcSpriteFrame) ALREADY handles standard 16x16/16x32/32x32 NPCs
    // through the normal sprite system (= tile copy per anim frame). The TS
    // subsprite mode is only useful for the 48x48 truck (= 12 child OAMs that
    // compose the image visually).
    //
    // Decision : limit the SetSubspriteTables wiring to the strict 48x48 CASE, where
    // the decomp uses sOamTables_48x48 which has 6 entries, ALL identical,
    // pointing to the 12 subsprites of sOamTable_48x48 (= any subspriteTableNum
    // gives the same 48x48 result).
    //
    // AUDIT FIX G3 : G2 had passed subspriteTables[0] for ALL the NPCs →
    // 16x32 Mom hit `sOamTables_16x32[0] = { subspriteCount: 0, subsprites: [] }`
    // → primary hidden + 0 child → invisible. The 48x48 truck works because
    // sOamTables_48x48[0] = real 12 subsprites.
    if (is48x48) {
      const subspriteTablesData = graphicsInfo.subspriteTables as
        ReadonlyArray<{ subspriteCount: number; subsprites: ReadonlyArray<NamingSubsprite> }> | null;
      if (subspriteTablesData && subspriteTablesData.length > 0 && subspriteTablesData[0].subspriteCount > 0) {
        SetSubspriteTables(npc.spriteId, subspriteTablesData[0].subsprites);
        npc.useSubsprites = true;
      } else {
        npc.useSubsprites = false;
      }
    } else {
      npc.useSubsprites = false;
    }
    npc.is32x32 = false;
    npc.is16x16 = false;
    // STRICT 1:1 decomp event_object_movement.c:1469 :
    //   objectEvent->inanimate = graphicsInfo->inanimate;
    // Store the flag for updateNpcSpriteFrame, which skips the animNum sync when
    // inanimate (= sAnimTable_Inanimate has only 1 entry, index 0).
    npc.inanimate = graphicsInfo.inanimate === 1;
    console.log(`[object-events] spawn slot=${slot} ${graphicsKey} (1:1 flow) at (${npc.currentCoordsX - MAP_OFFSET}, ${npc.currentCoordsY - MAP_OFFSET}) animNum=${GetFaceDirectionAnimNum(npc.facingDirection)} inanimate=${npc.inanimate} useSubsprites=${npc.useSubsprites}`);
    return true;
  }

  if (is48x48) {
    // Primary sprite = logical placeholder for the subsprite system. Decomp
    // gObjectEventGraphicsInfo_Truck uses gObjectEventBaseOam_16x32 +
    // sOamTables_48x48 (= 12 child OAMs render the 48×48). shape/size from the
    // 16x32 base oam (= MAPPED by GetBaseOamForDimensions for 48x48 → 16x32).
    const result = rt.CreateSpriteAtOam({
      tileId: objTileBase,
      paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: oamTemplate.priority,
      paletteMode: 0,
      affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.tileBase = objTileBase;
    rt.gba.oam[result.oamIndex].flipH = false;
    // 1:1 decomp `SetSubspriteTables(sprite, sOamTables_48x48)` : allocates 12
    // child OAMs with offsets (-24, -24), ..., (8, 16) and tileOffsets 0, 4,
    // ..., 34. The primary OAM is hidden — the child OAMs render the 48×48.
    SetSubspriteTables(npc.spriteId, sOamTable_48x48);
    npc.useSubsprites = true;
  } else if (is16x16) {
    // 16×16 — kid sprite (= NINJA_BOY) or inanimate (= box, berry, egg). For
    // the 9-frame standard anim kids, the is16x16 branch of updateNpcSpriteFrame
    // cycles oam.tileId between face/walk1/walk2 per direction. For inanimate
    // (= PNG < 2 frames), the cycle stays on face frame 0.
    npc.is16x16 = true;
    // Session 124 fix Bug 3 : 1:1 decomp `UpdateObjectEventElevationAndPriority`
    // assigns priority + subspriteTableNum from the elevation :
    //   sprite->subspriteTableNum = sElevationToSubspriteTableNum[elevation];
    //   sprite->oam.priority = sElevationToPriority[elevation];
    // For crates elevation=8 → priority 1 + subsprite table 2 (= split into
    // 2 16x8 OAMs with priorities 2/3 → top half rendered above, bottom half
    // behind). Without the split, we render a single 16x16 priority 1 OAM → 1-pixel
    // artifact visible during the truck ride (= user feedback).
    const ELEV_PRIORITY      = [2,2,2,2,1,2,1,2,1,2,1,2,1,0,0,2];
    const ELEV_SUBSPRITE_NUM = [1,1,1,1,2,1,2,1,2,1,2,1,2,0,0,1];
    const inRange = template.elevation >= 0 && template.elevation < 16;
    const elevPriority = inRange ? ELEV_PRIORITY[template.elevation] : 2;
    const subspriteNum = inRange ? ELEV_SUBSPRITE_NUM[template.elevation] : 1;
    // STRICT 1:1 decomp : shape/size from the 16x16 base oam template (= equivalent
    // `graphicsInfo->oam = &gObjectEventBaseOam_16x16`). Priority overridden by
    // elevation (= 1:1 decomp UpdateObjectEventElevationAndPriority).
    const result = rt.CreateSpriteAtOam({
      tileId: objTileBase,
      paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: elevPriority,  // 1:1 decomp ELEV_PRIORITY override
      paletteMode: 0,
      affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.tileBase = objTileBase;
      // Fix B3 : for 16x16 NPCs (= kids NINJA_BOY etc.), shift Y by +8
      // so that the feet are at the bottom of the tile (= same convention as 16x32
      // sprites). Without this shift, 16x16 sprite ctcvY=-8 → feet at the middle of the tile
      // → "too high" user-flag.
      sprite.y2 = 8;
    }
    rt.gba.oam[result.oamIndex].flipH = false;
    // Apply the subsprite split if elevation→table 2 (= elevation 4,6,8,10,12).
    if (subspriteNum === 2) {
      SetSubspriteTables(npc.spriteId, sOamTable_16x16_2);
    }
  } else if (is32x32) {
    // 32×32 large Pokemon (= Vigoroth movers). Single OAM shape=0 size=2
    // (= 32×32). is32x32=true activates the dedicated branch in updateNpcSpriteFrame
    // (= cycles oam.tileId between 3 frames loaded consecutively into VRAM :
    // face=base, walk1=base+16, walk2=base+32). 1:1 decomp sAnim_Go* alternates
    // walk1/face/walk2/face over 32 frames (= 4 sub-frames × 8 ticks) — our
    // current approximation (M3-NPC M2 : to port onto AnimateSprite) : walkFramesLeft cycles 16 → 0, walkAnimAlt toggles to
    // alternate walk1/walk2. The is32x32 branch of updateNpcSpriteFrame maps :
    //   - walkFramesLeft >= 8 → walk1 (alt=0) or walk2 (alt=1)
    //   - walkFramesLeft < 8  → face
    // useSubsprites stays FALSE (= we want updateNpcSpriteFrame to run for
    // Vigoroth ; useSubsprites=true previously was a hack to skip the
    // invalid 16×32 frame layout that produced garbage).
    npc.useSubsprites = false;
    npc.is32x32 = true;
    // STRICT 1:1 decomp : shape/size from the 32x32 base oam template (= equivalent
    // `graphicsInfo->oam = &gObjectEventBaseOam_32x32`).
    const result = rt.CreateSpriteAtOam({
      tileId: objTileBase,
      paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: oamTemplate.priority,
      paletteMode: 0,
      affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.tileBase = objTileBase;
    rt.gba.oam[result.oamIndex].flipH = false;
  } else {
    npc.useSubsprites = false;
    const cfg = NPC_SPRITE_FRAMES[npc.facingDirection] ?? NPC_SPRITE_FRAMES[DIR_SOUTH];
    // STRICT 1:1 decomp default branch (NPC 16x32) : shape/size from the
    // 16x32 base oam template (= equivalent `graphicsInfo->oam = &gObjectEventBase
    // Oam_16x32` for MOM + most people NPCs). No hardcoded value
    // — everything comes from the 1:1 base template.
    const result = rt.CreateSpriteAtOam({
      tileId: objTileBase + cfg.face * TILES_PER_FRAME_16x32,
      paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: oamTemplate.priority,
      paletteMode: 0,
      affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.hFlip = cfg.hFlip;
    rt.gba.oam[result.oamIndex].flipH = cfg.hFlip;
  }

  console.log(`[object-events] spawn slot=${slot} ${graphicsKey} mt=${npc.movementType} at (${npc.currentCoordsX - MAP_OFFSET}, ${npc.currentCoordsY - MAP_OFFSET})`);
  return true;
}

/** Phase 4.8 Task 2 : Spawn ALL the NPC templates of the current map.
 *  Async because of the PNG preload (parallel). The spawn iteration itself is sync.
 *  STRICT 1:1 decomp `TrySpawnObjectEvents(0, 0)` at map init/warp (overworld.c
 *  :2159) → event_object_movement.c:1666 iterates `gSaveBlock1Ptr->object
 *  EventTemplates[i]` (= saveblock = ROM copy + setobjectxyperm overlay).
 *  No bounds check here — the decomp init spawns ALL templates without filtering
 *  (= the bounds check is for the per-frame TrySpawnObjectEvents).
 *
 *  A10 (2026-05-24) — migration to the saveblock directly : the saveblock is
 *  populated by LoadObjEventTemplatesFromHeader on map switch (= CpuCopy32 ROM
 *  → saveblock), then mutated by setobjectxyperm. Iterating the saveblock directly
 *  removes the need for an overlay merge (= 1 single source, strict 1:1). */
export async function SpawnObjectEventsOnMap(rt: DecompRuntime): Promise<void> {
  if (!gMapHeader) throw new Error('SpawnObjectEventsOnMap: gMapHeader is null');
  const currentMapId = gMapHeader.id;
  // STRICT 1:1 decomp event_object_movement.c:1666 : iterate the saveblock directly.
  const block1 = GetSaveBlock1();
  const templates = block1.objectEventTemplates.filter(
    (t: { mapId?: string }) => t.mapId === currentMapId,
  );
  if (templates.length === 0) {
    console.log('[object-events] no NPCs in this map (saveblock empty for ' + currentMapId + ')');
    return;
  }
  const catalog = await loadGraphicsCatalog();

  // 1:1 decomp `InitObjectEventPalettes` (event_object_movement.c:2532) : preload the
  // reflection palettes "into the reserved slots". Awaited BEFORE the spawn so that static
  // NPCs near water reflect tinted from the very first tick (spawn trigger). Idempotent.
  await PreloadReflectionPalettes();

  // PARALLEL preload (= removes the sequential await + matches the decomp's instant
  // spawn). Templates that reference a PNG missing after the preload are
  // logged (= via _spawnSingleNpcFromTemplate which checks cache).
  // The preload stays based on mapHeader (= logical structure map.json) because the
  // saveblock holds the same graphicsIds (= LoadObjEventTemplatesFromHeader
  // copies them identically except x/y mutated by setobjectxyperm).
  await preloadNpcGraphicsForMap(gMapHeader);

  // SYNC spawn iteration — saveblock IS the 1:1 source (= overlay already applied).
  for (const template of templates) {
    _spawnSingleNpcFromTemplate(template as never, currentMapId, rt, catalog);
  }
}

// ─── STRICT 1:1 decomp event_object_movement.c:1715-1796 ──────────────────
// SpawnObjectEventsOnReturnToField + SpawnObjectEventOnReturnToField :
// re-creates the OAM sprites of the ALREADY active NPCs (= preserve gObjectEvents[i]
// .currentCoords, graphicsId, etc.). Used by ReturnToFieldLocal on bag/
// menu close (= 1:1 decomp overworld.c:1961 ReturnToFieldLocal → ResumeMap
// → InitObjectEventsReturnToField).
//
// Difference with SpawnObjectEventsOnMap (= TrySpawnObjectEvents) :
// - SpawnObjectEventsOnMap iterates gMapHeader.events.objectEvents (= templates)
//   and spawns NEW NPCs at template.x/y (= initial map position).
// - SpawnObjectEventsOnReturnToField iterates gObjectEvents[i].active (= NPCs
//   already in memory) and just re-creates the visual sprites at their current
//   position (= preserve movements made during the game : applymovement,
//   etc.).
//
// On bag close (= ResetSpriteData cleared gSprites + OAMs), we must re-create
// the visual sprites BUT without touching gObjectEvents memory (= currentCoords,
// facing, etc. preserved).

/** 1:1 decomp `SpawnObjectEventOnReturnToField` (event_object_movement.c:1728-1797).
 *
 *  Re-creates the OAM sprite of an already active NPC (= gObjectEvents[id].active=true).
 *  Reads graphicsInfo via graphicsId, allocates tiles + palette, creates the OAM at the
 *  current position (= currentCoords, NOT template). Preserves npc fields.
 *
 *  The decomp uses SpriteTemplate + CreateSprite. Our simplified port reuses
 *  the branch logic of _spawnSingleNpcFromTemplate for the sprite creation, but
 *  takes the coords from npc.currentCoords. */
async function _respawnNpcSpriteForReturnToField(
  npc: ObjectEvent,
  rt: DecompRuntime,
  catalog: Record<string, GraphicsInfo>,
): Promise<boolean> {
  // Berry tree : special case (absent from the catalog, pics assembled per berry at
  // runtime). Recreate the sprite via the helper shared with the initial spawn. Without
  // it, return from a menu (bag) → catalog['OBJ_EVENT_GFX_BERRY_TREE'] = undefined →
  // sprite never recreated → invisible berry tree (1:1 decomp : SpawnObjectEvent
  // OnReturnToField recreates the sprite of ALL active object events).
  if (npc.graphicsId === 'OBJ_EVENT_GFX_BERRY_TREE') {
    return _setupBerryTreeSpriteGraphics(npc, rt);
  }
  const graphics = catalog[npc.graphicsId];
  if (!graphics) return false;

  // Detect type 1:1 decomp via dimensions (= equivalent graphicsInfo->oam lookup).
  const is48x48 = graphics.frameWidth === 48 && graphics.frameHeight === 48;
  const is32x32 = graphics.frameWidth === 32 && graphics.frameHeight === 32;
  const is16x32 = graphics.frameWidth === 16 && graphics.frameHeight === 32;
  const is16x16 = graphics.frameWidth === 16 && graphics.frameHeight === 16;
  if (!is48x48 && !is32x32 && !is16x32 && !is16x16) return false;

  // Load the PNG from cache (= preload at field boot).
  const pngPath = `${BASE}/${graphics.png}`;
  const png = _npcPngCache.get(pngPath);
  if (!png) return false;

  // ─── C8 — 1:1 STRICT flow unified (= match _spawnSingleNpcFromTemplate) ────
  //
  // Pre-convert the row-major PNG → consecutive 1D OBJ frames + lookup graphicsInfo via
  // the factory + wire sprite.images/anims. Without it, _respawnNpcSpriteForReturnToField
  // used the by-size LEGACY branch → sprite.anims=null → updateNpcSpriteFrame
  // legacy path → tileId cycle bug (= "PokeBall spins on itself" user-flag
  // after WallClock close).
  // 1:1 decomp : graphicsInfo resolved BEFORE AllocSpriteTiles (alloc size =
  // images->size / TILE_SIZE_4BPP, sprite.c:566).
  const _pic1dObj = pngTo1dObjLayoutAllFrames(
    png.charData, png.widthTiles, graphics.frameWidth, graphics.frameHeight,
  );
  const _factory = gObjectEventGraphicsInfoPointers[npc.graphicsId];
  const _numPicsExpected = _factory ? _factory.length : 1;
  const _picsArgs: Uint8Array[] = [_pic1dObj];
  if (_numPicsExpected > 1) {
    const secondaryRelPath = MULTI_PNG_SECONDARY_PATHS[npc.graphicsId];
    const secondaryPng = secondaryRelPath ? _npcPngCache.get(`${BASE}/${secondaryRelPath}`) : undefined;
    if (secondaryPng) {
      const sec1dObj = pngTo1dObjLayoutAllFrames(
        secondaryPng.charData, secondaryPng.widthTiles, graphics.frameWidth, graphics.frameHeight,
      );
      _picsArgs.push(sec1dObj);
    } else {
      _picsArgs.push(_pic1dObj);
    }
  }
  const _graphicsInfo_1to1 = GetObjectEventGraphicsInfo(npc.graphicsId, ..._picsArgs);
  const _hasNewFlow = _graphicsInfo_1to1 && _graphicsInfo_1to1.images.length > 0;

  // STRICT 1:1 decomp sprite.c:562-575 + 566 : AllocSpriteTiles(images->size /
  // TILE_SIZE_4BPP) = tiles of ONE frame for the images/dynamic-copy flow ;
  // TILES_PER_NPC for the legacy preloaded multi-frame (migration debt).
  const _objTileCount = (_hasNewFlow && _graphicsInfo_1to1 && _graphicsInfo_1to1.images[0])
    ? Math.ceil(_graphicsInfo_1to1.images[0].size / 32)   // TILE_SIZE_4BPP = 32 bytes
    : TILES_PER_NPC;
  const objTileBase = AllocSpriteTiles(_objTileCount);
  if (objTileBase < 0) return false;

  // FIX PALSLOT over-alloc : FIXED OBJ slot (paletteSlot) via PatchObjectEventPalette (cf. the
  // main spawn) — objects never touch [12,16) (reserved for weather). Return-to-field path.
  const _palSlot = _graphicsInfo_1to1?.paletteSlot ?? PALSLOT_NPC_1;
  const _palTag1to1 = _graphicsInfo_1to1?.paletteTag;
  const _markTag = typeof _palTag1to1 === 'number' && _palTag1to1 !== OBJ_EVENT_PAL_TAG_NONE
    ? _palTag1to1 : (0x1300 + _palSlot);
  const paletteBank = PatchObjectEventPalette(png.palette as Uint16Array, _palSlot, _markTag);

  if (_hasNewFlow && _graphicsInfo_1to1) {
    // Copy frame 0 in VRAM (= initial state).
    rt.gba.objVram.set(_graphicsInfo_1to1.images[0].data, objTileBase * 32);

    const oamTpl = _graphicsInfo_1to1.oam;
    const result = rt.CreateSpriteAtOam({
      tileId: objTileBase,
      paletteBank,
      x: 0, y: 0,
      shape: oamTpl.shape, size: oamTpl.size,
      priority: oamTpl.priority,
      paletteMode: 0,
      affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.tileBase = objTileBase;
      // Strict 1:1 wiring, decomp sprite.c:CreateSpriteAt + event_object_movement.c:1461-1471.
      sprite.images = _graphicsInfo_1to1.images;
      sprite.anims = _graphicsInfo_1to1.anims as ReadonlyArray<ReadonlyArray<unknown>> | null;
      sprite.usingSheet = false;
      sprite.sheetTileStart = 0;
      sprite.centerToCornerVecX = -(_graphicsInfo_1to1.width >> 1);
      sprite.centerToCornerVecY = -(_graphicsInfo_1to1.height >> 1);
      sprite.y2 = 16 + sprite.centerToCornerVecY;
      if (!_graphicsInfo_1to1.inanimate && sprite.anims && sprite.anims.length > 0) {
        sprite.animNum = GetFaceDirectionAnimNum(npc.facingDirection);
        sprite.animBeginning = true;
        sprite.animEnded = false;
        sprite.animCmdIndex = 0;
        sprite.animDelayCounter = 0;
      }
    }
    rt.gba.oam[result.oamIndex].flipH = false;
    rt.gba.oam[result.oamIndex].priority = oamTpl.priority;
    npc.useSubsprites = false;
    npc.is32x32 = false;
    npc.is16x16 = false;
    npc.inanimate = _graphicsInfo_1to1.inanimate === 1;
    npc.objTileBase = objTileBase;
    npc.objTileCount = _objTileCount;
    npc.paletteBank = paletteBank;
    return true;
  }

  // Copy tile data into VRAM (= equivalent of the decomp RequestSpriteFrameImageCopy on the
  // 1st frame, simplified to preload all the consecutive frames).
  if (is48x48) {
    rt.gba.objVram.set(png.charData.subarray(0, 36 * 32), objTileBase * 32);
  } else if (is32x32) {
    let faceFrame = 0;
    let walk1Frame = 1;
    let walk2Frame = 2;
    if (npc.graphicsId === 'OBJ_EVENT_GFX_VIGOROTH_FACING_AWAY') {
      faceFrame = 3; walk1Frame = 4; walk2Frame = 4;
    }
    const faceTiles = pngTo1dObjLayoutSingleFrame(png.charData, faceFrame, png.widthTiles, 32, 32);
    const walk1Tiles = pngTo1dObjLayoutSingleFrame(png.charData, walk1Frame, png.widthTiles, 32, 32);
    const walk2Tiles = pngTo1dObjLayoutSingleFrame(png.charData, walk2Frame, png.widthTiles, 32, 32);
    rt.gba.objVram.set(faceTiles, objTileBase * 32);
    rt.gba.objVram.set(walk1Tiles, (objTileBase + 16) * 32);
    rt.gba.objVram.set(walk2Tiles, (objTileBase + 32) * 32);
  } else if (is16x16) {
    const numTiles = png.widthTiles * png.heightTiles;
    rt.gba.objVram.set(png.charData.subarray(0, numTiles * 32), objTileBase * 32);
  } else {
    const numFrames = (png.widthTiles * png.heightTiles) / TILES_PER_FRAME_16x32;
    const reordered = pngTo1dObjLayout(png.charData, numFrames, png.widthTiles, 16, 32);
    rt.gba.objVram.set(reordered, objTileBase * 32);
  }
  const paletteSlot = 256 + paletteBank * 16;
  for (let i = 0; i < Math.min(16, png.palette.length); i++) {
    rt.gPlttBufferFaded.set(paletteSlot + i, png.palette[i]);
    rt.gPlttBufferUnfaded.set(paletteSlot + i, png.palette[i]);
  }

  // Lookup oam template via graphicsInfo (= 1:1 decomp record).
  const graphicsInfo = GetObjectEventGraphicsInfo(npc.graphicsId, png.charData);
  const oamTemplate = graphicsInfo?.oam ?? GetBaseOamForDimensions(graphics.frameWidth, graphics.frameHeight);

  // Create OAM sprite. STRICT 1:1 decomp branch per type.
  let result: { spriteId: number; oamIndex: number };
  if (is48x48) {
    result = rt.CreateSpriteAtOam({
      tileId: objTileBase, paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: oamTemplate.priority, paletteMode: 0, affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.tileBase = objTileBase;
    SetSubspriteTables(npc.spriteId, sOamTable_48x48);
    npc.useSubsprites = true;
  } else if (is16x16) {
    const ELEV_PRIORITY      = [2,2,2,2,1,2,1,2,1,2,1,2,1,0,0,2];
    const ELEV_SUBSPRITE_NUM = [1,1,1,1,2,1,2,1,2,1,2,1,2,0,0,1];
    const inRange = (npc as { elevation?: number }).elevation !== undefined &&
                    ((npc as { elevation?: number }).elevation ?? 0) >= 0 &&
                    ((npc as { elevation?: number }).elevation ?? 0) < 16;
    const elev = inRange ? ((npc as { elevation?: number }).elevation ?? 0) : 0;
    const elevPriority = inRange ? ELEV_PRIORITY[elev] : 2;
    const subspriteNum = inRange ? ELEV_SUBSPRITE_NUM[elev] : 1;
    result = rt.CreateSpriteAtOam({
      tileId: objTileBase, paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: elevPriority, paletteMode: 0, affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.tileBase = objTileBase;
    if (subspriteNum === 2) SetSubspriteTables(npc.spriteId, sOamTable_16x16_2);
  } else if (is32x32) {
    result = rt.CreateSpriteAtOam({
      tileId: objTileBase, paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: oamTemplate.priority, paletteMode: 0, affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.tileBase = objTileBase;
  } else {
    const cfg = NPC_SPRITE_FRAMES[npc.facingDirection] ?? NPC_SPRITE_FRAMES[DIR_SOUTH];
    result = rt.CreateSpriteAtOam({
      tileId: objTileBase + cfg.face * TILES_PER_FRAME_16x32,
      paletteBank,
      x: 0, y: 0,
      shape: oamTemplate.shape, size: oamTemplate.size,
      priority: oamTemplate.priority, paletteMode: 0, affineMode: 0,
    });
    npc.spriteId = result.spriteId;
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) sprite.hFlip = cfg.hFlip;
    rt.gba.oam[result.oamIndex].flipH = cfg.hFlip;
  }

  // 1:1 STRICT : update tile/palette fields for anim cycling later.
  npc.objTileBase = objTileBase;
  npc.objTileCount = _objTileCount;
  npc.paletteBank = paletteBank;
  return true;
}

/** Preloads the PNGs of a catalog graphicsId into `_npcPngCache` (so that
 *  `ObjectEventSetGraphicsId` can swap in SYNC, as the decomp assumes the gfx is already loaded).
 *  Used for the player STATE sprites (surfing/field_move/bike…) which are not auto-preloaded
 *  like the map's NPCs. */
export async function PreloadObjectEventGraphics(graphicsId: string): Promise<void> {
  const catalog = await loadGraphicsCatalog();
  const g = catalog[graphicsId];
  if (!g || !g.png) return;
  await loadNpcPng(`${BASE}/${g.png}`);
  const sec = MULTI_PNG_SECONDARY_PATHS[graphicsId];
  if (sec) await loadNpcPng(`${BASE}/${sec}`);
}

/** Port ADAPTATION (unification batch 17b) : prepares the FRAME-MAJOR pics + the
 *  palette of a PRELOADED graphicsId (PreloadObjectEventGraphics) for
 *  `CreateObjectGraphicsSprite`. Equivalent decomp role : the INCBIN
 *  `gObjectEventPic_*` (already frame-major in ROM, here row-major PNG →
 *  pngTo1dObjLayout) + `sObjectEventSpritePalettes` (the PNG's palette,
 *  registered under the graphicsInfo's paletteTag via LoadSpritePalette —
 *  debt documented on LoadObjectEventPalette). Returns null if the gfx
 *  is not preloaded (the caller SCREAMS, rule 3). */
export function PrepareObjectEventGraphics(graphicsId: string): Uint8Array[] | null {
  const g = _graphicsCatalog?.[graphicsId];
  if (!g || !g.png) return null;
  const repack = (path: string): Uint8Array | null => {
    const png = _npcPngCache.get(path);
    if (!png) return null;
    const frameW = g.frameWidth || 16, frameH = g.frameHeight || 32;
    const frames = Math.max(1, Math.floor((png.widthTiles * 8) / frameW) * Math.floor((png.heightTiles * 8) / frameH));
    return pngTo1dObjLayout(png.charData, frames, png.widthTiles, frameW, frameH);
  };
  const main = repack(`${BASE}/${g.png}`);
  if (!main) return null;
  const pics: Uint8Array[] = [main];
  const sec = MULTI_PNG_SECONDARY_PATHS[graphicsId];
  if (sec) {
    const secPic = repack(`${BASE}/${sec}`);
    if (secPic) pics.push(secPic);
  }
  // PNG palette under the graphicsInfo's paletteTag (= sObjectEventSpritePalettes).
  const info = GetObjectEventGraphicsInfo(graphicsId, ...pics);
  if (info && info.paletteTag !== TAG_NONE_EOM && _IndexOfSpritePaletteTag_EOM(info.paletteTag) === 0xFF) {
    const png = _npcPngCache.get(`${BASE}/${g.png}`);
    if (png) LoadSpritePalette_EOM({ tag: info.paletteTag, data: png.palette });
  }
  return pics;
}

// ─── GetBaseTemplateForObjectEvent — byte-VM adaptation (ex script-opcodes-helpers, batch 18) ──
import { GetCurrentMap as _GetCurrentMap_EOM } from './load_save';

/** ADAPTATION of 1:1 decomp `GetBaseTemplateForObjectEvent` (event_object_movement.c:2462,
 *  iterates `gSaveBlock1Ptr->objectEventTemplates` by localId) : our byte-VM scripts
 *  carry the localIdRaw STRING ('LOCALID_X') → match by localIdRaw first,
 *  numeric fallback (= the decomp match `template->localId == localId`). The saveblock
 *  is populated on map switch by `LoadObjEventTemplatesFromHeader`, then mutated by
 *  setobjectxyperm/setobjectmovementtype/copyobjectxytoperm. */
export function findTemplateByLocalId(arg: string): ObjectEventTemplate | null {
  if (!arg) return null;
  const currentMapId = gMapHeader?.id ?? _GetCurrentMap_EOM()?.name ?? '';
  const block1 = GetSaveBlock1();
  for (const t of block1.objectEventTemplates) {
    if ((t as { mapId?: string }).mapId !== currentMapId) continue;
    if ((t as { localIdRaw?: string }).localIdRaw === arg) return t as unknown as ObjectEventTemplate;
  }
  // Numeric fallback (= 1:1 decomp `TryOverrideObjectEventTemplateCoords` matches
  // by `template->localId == localId`) : required when the byte-VM passes `String(localId)`.
  const n = parseInt(arg, 10);
  if (!Number.isNaN(n)) {
    for (const t of block1.objectEventTemplates) {
      if ((t as { mapId?: string }).mapId !== currentMapId) continue;
      if ((t as { localId?: number }).localId === n) return t as unknown as ObjectEventTemplate;
    }
  }
  return null;
}

// ─── [M3 Deviation] Rendering snapshot of the player's NORMAL gfx (reserved combined sheet) ──
//
// The decomp `ObjectEventSetGraphicsId` simply re-points `sprite->images` to the ROM table of the
// new gfx (fixed VRAM slot per sprite + DMA per frame, NO reallocation). Our M3 architecture loads the
// player's NORMAL gfx as a RESERVED walking+running COMBINED SHEET (tiles 0..143, never
// freed) — not a dynamic-copy sprite. So that `ObjectEventSetGraphicsId(player, NORMAL)` (= back on
// foot : getting off surf/bike/...) restores that rendering, `InitPlayerAvatar` memorizes here the NORMAL
// state (images/anims/palette/oam) → `_restorePlayerNormalGfx` re-applies it without AllocSpriteTiles.
interface PlayerNormalGfxSnapshot {
  graphicsId: string;
  images: ReadonlyArray<{ data: Uint8Array; size: number }> | null;
  anims: ReadonlyArray<ReadonlyArray<unknown>> | null;
  palette: Uint16Array;
  tileBase: number;
  shape: 0 | 1 | 2;
  size: 0 | 1 | 2 | 3;
  priority: number;
  centerToCornerVecX: number;
  centerToCornerVecY: number;
  y2: number;
}
let _playerNormalGfxSnapshot: PlayerNormalGfxSnapshot | null = null;
/** Called by `InitPlayerAvatar` (player-avatar.ts) once the NORMAL player sprite is mounted. */
export function _setPlayerNormalGfxSnapshot(snap: PlayerNormalGfxSnapshot): void {
  _playerNormalGfxSnapshot = snap;
}

/** Restores the player's NORMAL rendering (reserved combined sheet) from the snapshot. First frees
 *  the current dynamic VRAM alloc (surfing/field-move), re-patches the NORMAL palette into PALSLOT_PLAYER
 *  (1:1 decomp `PatchObjectPalette` on the NORMAL gfx), then re-points images/anims/oam to the reserved
 *  tiles 0..143. The reserved sheet (objTileBase < reservedCount) is NEVER freed. */
function _restorePlayerNormalGfx(objectEvent: ObjectEvent, sprite: DecompSprite, oam: OamEntry): void {
  const snap = _playerNormalGfxSnapshot;
  if (!snap) return;
  // 1) Free the previous dynamic alloc (the reserved sheet has objTileBase < reservedCount).
  const reserved = getReservedSpriteTileCount();
  if (objectEvent.objTileBase >= reserved && objectEvent.objTileBase > 0 && objectEvent.objTileCount > 0)
    MarkObjTilesFree(objectEvent.objTileBase * 32, objectEvent.objTileCount * 32);
  // 2) Reload the NORMAL palette into PALSLOT_PLAYER (surfing rewrote this slot — same shared
  //    colors, but 1:1 decomp we re-patch). Tag = OBJ_EVENT_PAL_TAG_BRENDAN/MAY depending on the gfx.
  const palTag = snap.graphicsId === 'OBJ_EVENT_GFX_MAY_NORMAL' ? OBJ_EVENT_PAL_TAG_MAY : OBJ_EVENT_PAL_TAG_BRENDAN;
  const paletteBank = PatchObjectEventPalette(snap.palette, PALSLOT_PLAYER, palTag);
  // 3) Re-point the rendering to the reserved combined sheet (usingSheet=false + NORMAL images/anims).
  sprite.images = snap.images;
  sprite.anims = snap.anims;
  sprite.usingSheet = false;
  sprite.sheetTileStart = 0;
  sprite.tileBase = snap.tileBase;
  sprite.centerToCornerVecX = snap.centerToCornerVecX;
  sprite.centerToCornerVecY = snap.centerToCornerVecY;
  sprite.y2 = snap.y2;
  oam.shape = snap.shape;
  oam.size = snap.size;
  oam.tileId = snap.tileBase;
  oam.paletteBank = paletteBank;
  oam.priority = snap.priority;
  objectEvent.inanimate = false;
  objectEvent.graphicsId = snap.graphicsId;
  objectEvent.objTileBase = snap.tileBase;
  objectEvent.objTileCount = 0;
  objectEvent.paletteBank = paletteBank;
  // Re-init anim (current face direction — 1:1 spawn StartSpriteAnim(GetFaceDirectionAnimNum)).
  if (sprite.anims && sprite.anims.length > 0) {
    sprite.animNum = GetFaceDirectionAnimNum(objectEvent.facingDirection);
    sprite.animBeginning = true;
    sprite.animEnded = false;
    sprite.animCmdIndex = 0;
    sprite.animDelayCounter = 0;
    sprite.animPaused = false;
  }
  if (objectEvent.trackedByCamera) CameraObjectReset();
}

/** STRICT 1:1 decomp `ObjectEventSetGraphicsId(struct ObjectEvent *, u8 graphicsId)`
 *  (event_object_movement.c:1820) — LIVE SWAP of the gfx of an existing object event.
 *
 *  ```c
 *  graphicsInfo = GetObjectEventGraphicsInfo(graphicsId);
 *  sprite = &gSprites[objectEvent->spriteId];
 *  ... PatchObjectPalette(...) per paletteSlot ...
 *  sprite->oam.shape/size = graphicsInfo->oam->shape/size;
 *  sprite->images = graphicsInfo->images; sprite->anims = graphicsInfo->anims;
 *  sprite->oam.paletteNum = paletteSlot; objectEvent->inanimate = graphicsInfo->inanimate;
 *  objectEvent->graphicsId = graphicsId;
 *  SetSpritePosToMapCoords(...); ... centerToCornerVec ...
 *  if (objectEvent->trackedByCamera) CameraObjectReset();
 *  ```
 *
 *  Our port : reuses the shared gfx path (catalog → GetObjectEventGraphicsInfo →
 *  AllocSpriteTiles → VRAM copy → re-point sprite.images/anims/oam), like the NPC spawn +
 *  `_applyBerryTreeStageGraphicsLive`. The PNG must be preloaded (`PreloadObjectEventGraphics`).
 *  graphicsId = NAME of the decomp constant (our port's convention).
 *
 *  VRAM (M3 deviation) : we free the previous dynamic alloc before the new one (anti-leak), and the
 *  return to the player's NORMAL gfx RESTORES the reserved combined sheet (`_restorePlayerNormalGfx`)
 *  instead of allocating — the NORMAL sheet (tiles 0..143) is RESERVED, never freed. (free/restore debt SETTLED.) */
export function ObjectEventSetGraphicsId(objectEvent: ObjectEvent, graphicsId: string): void {
  const rt = getRuntime();
  if (objectEvent.spriteId < 0) return;
  const sprite = rt.gSprites[objectEvent.spriteId];
  if (!sprite) return;
  const oam = rt.gba.oam[sprite.oamIndex];

  // [M3 Deviation] Return to the player's NORMAL gfx = RESTORES the reserved combined sheet
  // (walking+running, tiles 0..143) instead of the dynamic-copy flow. Also frees the current surf/field-move
  // alloc → settles the keystone's VRAM free/restore debt. (Snapshot set by InitPlayerAvatar.)
  if (_playerNormalGfxSnapshot && objectEvent.isPlayer && graphicsId === _playerNormalGfxSnapshot.graphicsId) {
    _restorePlayerNormalGfx(objectEvent, sprite, oam);
    return;
  }

  const catalog = _graphicsCatalog;
  if (!catalog) { console.warn('[ObjectEventSetGraphicsId] catalog not loaded'); return; }
  const graphics = catalog[graphicsId];
  if (!graphics || !graphics.png) { console.warn('[ObjectEventSetGraphicsId] gfx absent from the catalog: ' + graphicsId); return; }
  const png = _npcPngCache.get(`${BASE}/${graphics.png}`);
  if (!png) { console.warn('[ObjectEventSetGraphicsId] PNG not preloaded (call PreloadObjectEventGraphics): ' + graphicsId); return; }

  // Build 1D-OBJ layout + graphicsInfo resolution (1:1 spawn flow).
  const pic1dObj = pngTo1dObjLayoutAllFrames(png.charData, png.widthTiles, graphics.frameWidth, graphics.frameHeight);
  const factory = gObjectEventGraphicsInfoPointers[graphicsId];
  const numPics = factory ? factory.length : 1;
  const picsArgs: Uint8Array[] = [pic1dObj];
  if (numPics > 1) {
    const secPath = MULTI_PNG_SECONDARY_PATHS[graphicsId];
    const secPng = secPath ? _npcPngCache.get(`${BASE}/${secPath}`) : undefined;
    picsArgs.push(secPng
      ? pngTo1dObjLayoutAllFrames(secPng.charData, secPng.widthTiles, graphics.frameWidth, graphics.frameHeight)
      : pic1dObj);
  }
  const graphicsInfo = GetObjectEventGraphicsInfo(graphicsId, ...picsArgs);
  if (!graphicsInfo || graphicsInfo.images.length === 0) { console.warn('[ObjectEventSetGraphicsId] empty graphicsInfo: ' + graphicsId); return; }

  // Free the previous dynamic VRAM alloc BEFORE the new one (avoids the leak on every swap, e.g.
  // NORMAL→FIELD_MOVE→SURFING). The player's reserved combined sheet (objTileBase < reservedCount)
  // is NEVER freed. The decomp has no such free (fixed VRAM slot per sprite + DMA per frame) — here
  // we manage OUR dynamic allocations (deliberate M3 deviation of the keystone).
  {
    const reserved = getReservedSpriteTileCount();
    if (objectEvent.objTileBase >= reserved && objectEvent.objTileBase > 0 && objectEvent.objTileCount > 0)
      MarkObjTilesFree(objectEvent.objTileBase * 32, objectEvent.objTileCount * 32);
  }

  // 1:1 decomp `AllocSpriteTiles(images->size / TILE_SIZE_4BPP)` (= ONE frame, dynamic-copy flow).
  const objTileCount = Math.ceil(graphicsInfo.images[0].size / 32);
  const objTileBase = AllocSpriteTiles(objTileCount);
  if (objTileBase < 0) { console.warn('[ObjectEventSetGraphicsId] AllocSpriteTiles failed'); return; }

  // Palette (1:1 decomp PatchObjectPalette per paletteSlot ; FIX PALSLOT : fixed slot).
  const palSlot = graphicsInfo.paletteSlot ?? PALSLOT_NPC_1;
  const palTag = typeof graphicsInfo.paletteTag === 'number' && graphicsInfo.paletteTag !== OBJ_EVENT_PAL_TAG_NONE
    ? graphicsInfo.paletteTag : (0x1300 + palSlot);
  const paletteBank = PatchObjectEventPalette(png.palette as Uint16Array, palSlot, palTag);

  // Copy frame 0 of the new gfx into VRAM.
  rt.gba.objVram.set(graphicsInfo.images[0].data, objTileBase * 32);

  // Repoint sprite + OAM (1:1 decomp : oam shape/size/paletteNum, images, anims, inanimate, graphicsId).
  oam.shape = graphicsInfo.oam.shape;
  oam.size = graphicsInfo.oam.size;
  oam.tileId = objTileBase;
  oam.paletteBank = paletteBank;
  oam.priority = graphicsInfo.oam.priority;
  sprite.tileBase = objTileBase;
  sprite.images = graphicsInfo.images;
  sprite.anims = graphicsInfo.anims as ReadonlyArray<ReadonlyArray<unknown>> | null;
  sprite.usingSheet = false;
  sprite.sheetTileStart = 0;
  objectEvent.inanimate = graphicsInfo.inanimate === 1;
  objectEvent.graphicsId = graphicsId;
  objectEvent.objTileBase = objTileBase;
  objectEvent.objTileCount = objTileCount;
  objectEvent.paletteBank = paletteBank;
  // centerToCornerVec + Y anchor (1:1 decomp lines 1851-1854 ; repositioning handled by the M3 spine).
  sprite.centerToCornerVecX = -(graphicsInfo.width >> 1);
  sprite.centerToCornerVecY = -(graphicsInfo.height >> 1);
  sprite.y2 = 16 + sprite.centerToCornerVecY;
  // Init anim (1:1 spawn : animNum = FaceDirection of the new gfx).
  if (!objectEvent.inanimate && sprite.anims && sprite.anims.length > 0) {
    sprite.animNum = GetFaceDirectionAnimNum(objectEvent.facingDirection);
    sprite.animBeginning = true;
    sprite.animEnded = false;
    sprite.animCmdIndex = 0;
    sprite.animDelayCounter = 0;
  }
  if (objectEvent.trackedByCamera) CameraObjectReset();
}

// Dev hooks (A/B keystone graphics-id swap). Cf. __updateNpcSpriteFrame.
(globalThis as Record<string, unknown>).__ObjectEventSetGraphicsId = ObjectEventSetGraphicsId;
(globalThis as Record<string, unknown>).__PreloadObjectEventGraphics = PreloadObjectEventGraphics;

/** 1:1 decomp `SpawnObjectEventsOnReturnToField(s16 x, s16 y)`
 *  (event_object_movement.c:1715-1726) :
 *
 *    ClearPlayerAvatarInfo();
 *    for (i = 0; i < OBJECT_EVENTS_COUNT; i++)
 *      if (gObjectEvents[i].active)
 *        SpawnObjectEventOnReturnToField(i, x, y);
 *    CreateReflectionEffectSprites();
 *
 *  Re-creates all the OAM sprites of the already active NPCs from their currentCoords.
 *  PRESERVES gObjectEvents memory (= post-script positions/facing intact). */
export async function SpawnObjectEventsOnReturnToField(rt: DecompRuntime, persistedPlayerGraphicsId?: string): Promise<void> {
  if (!_graphicsCatalog) return;
  const catalog = _graphicsCatalog;
  // 🐛 fix 2026-07-19 — THE cause of "Birch and the NPCs frozen at (0,0) on return from battle" :
  // `_objectEventsSuspended` is raised when a screen replaces the overworld CB2 (ChooseStarter of the
  // Birch tutorial, cf. :8868) and makes `UpdateObjectEvents` SKIP EVERYTHING (:8882) — sprites never
  // repositioned. Nobody lowered it on return : so the NPCs stayed frozen at their
  // creation position (0,0) for the whole game, and Birch never approached.
  // Here = THE field return point (1:1 `SpawnObjectEventsOnReturnToField`, event_object_
  // movement.c:1715, called by ReturnToFieldLocal) : the overworld CB2 has taken over again, so
  // the object events must come alive again. Symmetric with the suspend set when the screen started.
  _objectEventsSuspended = false;
  // STRICT 1:1 decomp event_object_movement.c:1719 ClearPlayerAvatarInfo().
  // Reset gPlayerAvatar fields (preserve objectEventId/spriteId for our architecture).
  const { ClearPlayerAvatarInfo, SetPlayerAvatarExtraStateTransition, gPlayerAvatar } = await import('./field_player_avatar');
  ClearPlayerAvatarInfo();
  // STRICT 1:1 decomp `SetPlayerAvatarObjectEventIdAndObjectId` (event_object_movement.c:1812)
  // called on the re-spawn of the player object event : re-establishes gPlayerAvatar.flags via
  // `SetPlayerAvatarExtraStateTransition(playerGfx, CONTROLLABLE)` (= STATE_of_the_gfx | CONTROLLABLE
  // = on foot ON_FOOT | CONTROLLABLE). Without it, ClearPlayerAvatarInfo left flags=0 (CONTROLLABLE
  // clear → forced movement armed from the 1st step instead of being suppressed for 1 cycle). Our
  // architecture preserves objectEventId/spriteId/gender → we call ONLY the transition part (1:1 flags).
  //
  // FIX (Bug 2a) — `persistedPlayerGraphicsId` : the graphicsId of the PERSISTED state (surf/underwater)
  // surviving the battle. Our InitPlayerAvatar (port-specific : recreates the reserved NORMAL sheet
  // + snapshot for our player sprite, a path the generic decomp does not have) is called BEFORE
  // this spawn and CLOBBERS gObjectEvents[slot].graphicsId to 'Brendan'/'May'. So the harness snapshots
  // the graphicsId BEFORE InitPlayerAvatar and passes it HERE → SetPlayerAvatarExtraStateTransition
  // re-derives SURFING/UNDERWATER (PlayerAvatarTransition_Surfing → ObjectEventSetGraphicsId(surf) swaps
  // the sprite + FieldEffectStart(FLDEFF_SURF_BLOB) recreates the blob). Fallback playerSlot.graphicsId
  // (= path where the harness passes nothing, e.g. on foot → ON_FOOT, behavior unchanged).
  {
    const playerSlot = gObjectEvents[gPlayerAvatar.objectEventId];
    const gfxForTransition = persistedPlayerGraphicsId ?? playerSlot?.graphicsId;
    if (playerSlot && gfxForTransition !== undefined)
      SetPlayerAvatarExtraStateTransition(gfxForTransition, 1 << 5 /* PLAYER_AVATAR_FLAG_CONTROLLABLE */);
  }
  // Remaining 1:1 decomp DEBT (event_object_movement.c:1715-1726) :
  //   - Player slot graphics re-spawn delegated to our architecture (InitPlayerAvatar) ; here we port
  //     only the flags part of SetPlayerAvatarObjectEventIdAndObjectId (above).
  //   - CreateReflectionEffectSprites() (= water reflection for NPCs) not
  //     ported (our port does not have the reflection sprite system).
  // STRICT 1:1 decomp (event_object_movement.c:1720) :
  //   for (i = 0; i < OBJECT_EVENTS_COUNT; i++) if (gObjectEvents[i].active) SpawnObjectEventOnReturnToField(i, x, y);
  // 🐛 fix 2026-07-19 : the old `for (const npc of gObjectEvents)` stopped at the FIRST missing
  // slot (sparse array → `npc.active` on undefined = TypeError) or at the first exception
  // of a respawn — the loop then died silently after the 1st NPC. The probe that revealed the
  // symptom : a SINGLE npc respawned on return from battle (a leftover), Birch and the bag never
  // processed → "Birch never comes toward me" + orphan sprites frozen at (0,0).
  // The decomp cannot throw : so we isolate EACH npc (a failure does not block the following ones).
  for (let _i = 0; _i < OBJECT_EVENTS_COUNT; _i++) {
    const npc = gObjectEvents[_i];
    if (!npc || !npc.active) continue;
    if (npc.isPlayer) continue;  // See DEBT above.
    try {
    const ok = await _respawnNpcSpriteForReturnToField(npc, rt, catalog);
    // Rule 3 : a failing respawn (missing asset) SCREAMS — otherwise the NPC vanishes silently.
    if (!ok) {
      console.error(`[returnToField] respawn FAILED for ${npc.graphicsId} (localId ${npc.localId}) `
        + `— sprite not recreated, NPC invisible`);
      continue;
    }
    // STRICT 1:1 decomp event_object_movement.c:1773 :
    //   GetMapCoordsFromSpritePos(x + objectEvent->currentCoords.x,
    //                              y + objectEvent->currentCoords.y,
    //                              &sprite->x, &sprite->y);
    // Recompute npc.worldX/Y from currentCoords (= LOGICAL = INTERNAL - MAP_
    // OFFSET) and the CURRENT camera state. Without it, the sprite stays at stale worldX/Y
    // (= values from before the bag opened) that may be outside the viewport
    // (user bug 2026-05-24 "MOM offset to the bottom-left after a bag cycle").
    const logicalX = npc.currentCoordsX - MAP_OFFSET;
    const logicalY = npc.currentCoordsY - MAP_OFFSET;
    SetObjectEventSpritePosToMapCoords(npc, logicalX, logicalY);
    } catch (e) {
      // 1:1 isolation : in the decomp none of these calls can fail ; here a missing
      // asset must NOT prevent the following NPCs from being respawned (bug 2026-07-19).
      console.error(`[returnToField] respawn of ${npc.graphicsId} (localId ${npc.localId}) THREW —`
        + ` the following NPCs are still processed :`, e);
    }
  }
}

/** 1:1 decomp `TrySpawnObjectEvent(u8 localId, u8 mapNum, u8 mapGroup)`
 *  (event_object_movement.c). Spawns ONE single NPC by localId — called by
 *  ScrCmd_addobject after ClearFlag. Does no bounds check (= the script
 *  is responsible for spawning at logical positions). */
export function TrySpawnObjectEvent(localIdRaw: string, rt: DecompRuntime): boolean {
  const mh = gMapHeader;
  if (!mh) return false;
  if (!_graphicsCatalog) return false;
  // STRICT 1:1 decomp `GetObjectEventTemplateByLocalIdAndMap` (event_object_movement.c:1647) :
  // for the CURRENT MAP, the template comes from `gSaveBlock1Ptr->objectEventTemplates`
  // (SAVEBLOCK copy mutated by setobjectxyperm), NOT from the ROM (gMapHeader.events). Without
  // it, `addobject` (ScrCmd_addobject) ignores the gender repositions — e.g.
  // `LittlerootTown_EventScript_MoveMomToMaysDoor` (OnTransition, state 2/♀) →
  // `setobjectxyperm LOCALID_LITTLEROOT_MOM, 14, 8` — and spawns the mother at the ROM coords
  // (5,8 = Brendan/♂ side), hence the mother off-screen when leaving the truck on May's side.
  //   The port splits ObjectEventTemplate into 2 types (fieldmap=ROM with localIdRaw ;
  // save-blocks with mapId, without localIdRaw). Rather than a cast, we read the ROM template
  // (correct type + localIdRaw) then OVERLAY the persisted saveblock coords
  // (x, y = what setobjectxy[perm] writes) → net equivalent of the decomp's saveblock template.
  const romTpl = (mh.events?.objectEvents ?? []).find(t => t.localIdRaw === localIdRaw);
  if (!romTpl) return false;
  const sav = GetSaveBlock1().objectEventTemplates.find(
    t => t.mapId === mh.id && t.localId === romTpl.localId,
  );
  const tpl = sav ? { ...romTpl, x: sav.x, y: sav.y } : romTpl;
  return _spawnSingleNpcFromTemplate(tpl, mh.id, rt, _graphicsCatalog);
}

/** 1:1 decomp `u8 SpawnSpecialObjectEvent(struct ObjectEventTemplate *objectEventTemplate)`
 *  (event_object_movement.c:1501-1508) :
 *  ```c
 *  u8 SpawnSpecialObjectEvent(struct ObjectEventTemplate *objectEventTemplate) {
 *      s16 cameraX, cameraY;
 *      GetObjectEventMovingCameraOffset(&cameraX, &cameraY);
 *      return TrySpawnObjectEventTemplate(objectEventTemplate,
 *                                         gSaveBlock1Ptr->location.mapNum,
 *                                         gSaveBlock1Ptr->location.mapGroup,
 *                                         cameraX, cameraY);
 *  }
 *  ```
 *  Our port : the 1:1 flow of `TrySpawnObjectEventTemplate` (sprite/tiles/palette alloc +
 *  `InitObjectEventStateFromTemplate`) is inlined in `_spawnSingleNpcFromTemplate`. We
 *  delegate to it (mapId string ≡ mapNum/mapGroup), then find the slot again by localId (the dedup
 *  guarantees uniqueness by localId on the current map) to return the objectEventId like
 *  the decomp. Returns `OBJECT_EVENTS_COUNT` on failure (= decomp sentinel).
 *
 *  Missing 1:1 wiring on the `_spawnSingleNpcFromTemplate` side : `objectEvent->mapNum/mapGroup`
 *  (decomp `InitObjectEventStateFromTemplate` event_object_movement.c:1305-1306, fed
 *  by the TrySpawnObjectEventTemplate args = `gSaveBlock1Ptr->location.mapNum/mapGroup`).
 *  We set them here → `RemoveObjectEventByLocalIdAndMap(localId, location.mapNum, location.
 *  mapGroup)` (RemoveCameraObject) does find the object event (match localId+mapNum+mapGroup,
 *  cf. GetObjectEventIdByLocalIdAndMap for localId 127 < LOCALID_PLAYER). */
export function SpawnSpecialObjectEvent(template: ObjectEventTemplate): number {
  if (!_graphicsCatalog || !gMapHeader) return OBJECT_EVENTS_COUNT;
  const currentMapId = gMapHeader.id;
  const rt = getRuntime();
  const ok = _spawnSingleNpcFromTemplate(template, currentMapId, rt, _graphicsCatalog);
  if (!ok) return OBJECT_EVENTS_COUNT;
  const idx = gObjectEvents.findIndex(
    o => o.active && o.mapId === currentMapId && o.localId === template.localId,
  );
  if (idx < 0) return OBJECT_EVENTS_COUNT;
  const npc = gObjectEvents[idx];
  // 1:1 decomp InitObjectEventStateFromTemplate:1305-1306 (via TrySpawnObjectEventTemplate args).
  npc.mapNum = gSaveBlock1Ptr.location.mapNum;
  npc.mapGroup = gSaveBlock1Ptr.location.mapGroup;
  // Place the sprite at its WORLD coord FROM the spawn (= 1:1 decomp : TrySetupObjectEventSprite
  // sets sprite->x/y via SetObjectEventSpritePosToMapCoords, event_object_movement.c:1456-1464 ;
  // cf. also the player spawn in field_player_avatar.ts which does `sprite.x = worldX`). Without it,
  // `_spawnSingleNpcFromTemplate` leaves sprite.x/y = 0 until the next UpdateObjectEvents
  // (invisible for an ordinary NPC) → but the CAMERA object event is immediately followed by
  // the CameraObject tracker (CameraObjectSetFollowedSpriteId) : the tracker snaps to x=0 then
  // sees a one-frame delta = worldX (~120 px) → camera JUMP at the start of every tracking shot.
  if (npc.spriteId >= 0) {
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.coordOffsetEnabled = true;
      sprite.x = npc.worldX + npc.visualOffsetX;
      sprite.y = npc.worldY + npc.visualOffsetY;
    }
  }
  return idx;
}

/** 1:1 decomp `u8 SpawnSpecialObjectEventParameterized(u8 graphicsId, u8 movementBehavior,
 *  u8 localId, s16 x, s16 y, u8 elevation)` (event_object_movement.c:1510-1528) :
 *  ```c
 *      struct ObjectEventTemplate objectEventTemplate;
 *      x -= MAP_OFFSET;
 *      y -= MAP_OFFSET;
 *      objectEventTemplate.localId = localId;
 *      objectEventTemplate.graphicsId = graphicsId;
 *      objectEventTemplate.kind = OBJ_KIND_NORMAL;
 *      objectEventTemplate.x = x; objectEventTemplate.y = y;
 *      objectEventTemplate.elevation = elevation;
 *      objectEventTemplate.movementType = movementBehavior;
 *      objectEventTemplate.movementRangeX = 0; objectEventTemplate.movementRangeY = 0;
 *      objectEventTemplate.trainerType = TRAINER_TYPE_NONE;
 *      objectEventTemplate.trainerRange_berryTreeId = 0;
 *      return SpawnSpecialObjectEvent(&objectEventTemplate);
 *  ```
 *  Port adaptation : `graphicsId`/`movementBehavior` are strings (OBJ_EVENT_GFX_* /
 *  MOVEMENT_TYPE_*) ; optional `localIdRaw` for the by-name `applymovement` resolution
 *  (movement-system `_resolveTarget` matches localIdRaw OR numeric localId). */
export function SpawnSpecialObjectEventParameterized(
  graphicsId: string, movementBehavior: string, localId: number,
  x: number, y: number, elevation: number, localIdRaw = '',
): number {
  const template: ObjectEventTemplate = {
    localId,
    localIdRaw,
    graphicsId: 0,
    graphicsIdRaw: graphicsId,
    kind: 0,                     // OBJ_KIND_NORMAL
    x: x - MAP_OFFSET,           // 1:1 decomp : x -= MAP_OFFSET
    y: y - MAP_OFFSET,
    elevation,
    movementType: 0,
    movementTypeRaw: movementBehavior,
    movementRangeX: 0,
    movementRangeY: 0,
    trainerType: 0,              // TRAINER_TYPE_NONE
    trainerRange_berryTreeId: 0,
    script: '',
    flagId: '0',
  };
  return SpawnSpecialObjectEvent(template);
}

/** 1:1 decomp `void RemoveObjectEventByLocalIdAndMap(u8 localId, u8 mapNum, u8 mapGroup)`
 *  (event_object_movement.c:1389-1397) :
 *    if (!TryGetObjectEventIdByLocalIdAndMap(...)) {
 *        FlagSet(GetObjectEventFlagIdByObjectEventId(objectEventId));
 *        RemoveObjectEvent(&gObjectEvents[objectEventId]);
 *    }
 *  Used by tv.c (Battle Tower lobby reporter). The despawn reuses the
 *  1:1 mechanics of RemoveObjectEventsOutsideView (sprite + tiles + active). */
export function RemoveObjectEventByLocalIdAndMap(localId: number, mapNum: number, mapGroup: number): void {
  const r = TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup);
  if (!r.notFound) {
    const npc = gObjectEvents[r.objectEventId];
    // GetObjectEventFlagIdByObjectEventId → template.flagId (event_object_movement.c:1408).
    const tpl = (gMapHeader?.events?.objectEvents ?? []).find(t => t.localId === npc.localId);
    if (tpl?.flagId && tpl.flagId !== '0') FlagSet(tpl.flagId);
    // RemoveObjectEvent : active=FALSE + destroy sprite (event_object_movement.c:1374).
    const rt = getRuntime();
    if (npc.spriteId >= 0) {
      const sprite = rt.gSprites[npc.spriteId];
      if (sprite) {
        sprite.inUse = false;
        rt.gba.oam[sprite.oamIndex].visible = false;
      }
      if (npc.objTileBase > 0) {
        MarkObjTilesFree(npc.objTileBase * 32, (npc.objTileCount > 0 ? npc.objTileCount : TILES_PER_NPC) * 32);
      }
    }
    npc.active = false;
    npc.spriteId = -1;
  }
}

/** STRICT 1:1 decomp `TrySpawnObjectEvents(s16 cameraX, s16 cameraY)`
 *  (event_object_movement.c:1645-1675). Per-frame or per-boundary-cross :
 *  iterates all the SAVEBLOCK NPC templates (= ROM copy + setobjectxyperm
 *  overlay), spawns those in bounds that are not already active (= dedup via
 *  localId).
 *
 *  Bounds 1:1 decomp :
 *    left   = pos.x - 2
 *    right  = pos.x + MAP_OFFSET_W + 2 = pos.x + 17
 *    top    = pos.y
 *    bottom = pos.y + MAP_OFFSET_H + 2 = pos.y + 16
 *  Compare with npcX = template.x + MAP_OFFSET, npcY = template.y + MAP_OFFSET.
 *  Rewritten in LOGICAL frame : template.x in [pos.x - 9, pos.x + 10],
 *  template.y in [pos.y - 7, pos.y + 9].
 *
 *  A10 (2026-05-24) — migration to the saveblock directly : strict 1:1 decomp
 *  line 1666 uses `gSaveBlock1Ptr->objectEventTemplates[i]`, NOT gMapHeader.
 *
 *  SYNC : assumes PNGs preloaded via preloadNpcGraphicsForMap. If not cached,
 *  _spawnSingleNpcFromTemplate returns false and the NPC is retried on the next
 *  frame (= quick no-op). */
export function TrySpawnObjectEvents(rt: DecompRuntime): void {
  if (!gMapHeader) return;
  if (!_graphicsCatalog) return;  // Catalog not loaded yet — caller missed init.
  const currentMapId = gMapHeader.id;
  // STRICT 1:1 decomp event_object_movement.c:1666.
  const block1 = GetSaveBlock1();
  const templates = block1.objectEventTemplates.filter(
    (t: { mapId?: string }) => t.mapId === currentMapId,
  );
  if (templates.length === 0) return;
  const catalog = _graphicsCatalog;

  // 1:1 decomp pos.x/y. Our convention : pos.x = playerLogical.x = gPlayerAvatar.x,
  // pos.y = playerLogical.y = gPlayerAvatar.y.
  const posX = gSaveBlock1Ptr.pos.x;
  const posY = gSaveBlock1Ptr.pos.y;
  const left = posX - 9;
  const right = posX + 10;
  const top = posY - 7;
  const bottom = posY + 9;

  for (const template of templates) {
    if (template.x < left || template.x > right) continue;
    if (template.y < top || template.y > bottom) continue;
    _spawnSingleNpcFromTemplate(template as never, currentMapId, rt, catalog);
  }
}

// ─── Re-anchor sprite pixel pos from logical coords (resume save) ───────────

/** 1:1 decomp `SetSpritePosToMapCoords` (event_object_movement.c:4801) line by line :
 *  ```c
 *  void SetSpritePosToMapCoords(s32 mapX, s32 mapY, s16 *destX, s16 *destY) {
 *      s16 dx = -gTotalCameraPixelOffsetX - gFieldCamera.x;
 *      s16 dy = -gTotalCameraPixelOffsetY - gFieldCamera.y;
 *      if (gFieldCamera.x > 0) dx += 0x10;
 *      if (gFieldCamera.x < 0) dx -= 0x10;
 *      if (gFieldCamera.y > 0) dy += 0x10;
 *      if (gFieldCamera.y < 0) dy -= 0x10;
 *      *destX = ((mapX - gSaveBlock1Ptr->pos.x) << 4) + dx;
 *      *destY = ((mapY - gSaveBlock1Ptr->pos.y) << 4) + dy;
 *  }
 *  ```
 *  mapX/Y = INTERNAL frame (= +MAP_OFFSET). Returns sprite pixel pos relative
 *  to screen top-left. */
function _SetSpritePosToMapCoords(mapX: number, mapY: number): { destX: number; destY: number } {
  let dx = -gTotalCamera.pixelOffsetX - gFieldCamera.x;
  let dy = -gTotalCamera.pixelOffsetY - gFieldCamera.y;
  if (gFieldCamera.x > 0) dx += 0x10;
  if (gFieldCamera.x < 0) dx -= 0x10;
  if (gFieldCamera.y > 0) dy += 0x10;
  if (gFieldCamera.y < 0) dy -= 0x10;
  const destX = ((mapX - gSaveBlock1Ptr.pos.x) << 4) + dx;
  const destY = ((mapY - gSaveBlock1Ptr.pos.y) << 4) + dy;
  return { destX, destY };
}

/** 1:1 decomp `SetObjectEventCoords` (event_object_movement.c) :
 *  ```c
 *  void SetObjectEventCoords(struct ObjectEvent *objectEvent, s16 x, s16 y) {
 *      objectEvent->previousCoords.x = objectEvent->currentCoords.x;
 *      objectEvent->previousCoords.y = objectEvent->currentCoords.y;
 *      objectEvent->currentCoords.x = x;
 *      objectEvent->currentCoords.y = y;
 *  }
 *  ```
 *  x, y = INTERNAL frame. */
function _SetObjectEventCoords(npc: ObjectEvent, x: number, y: number): void {
  npc.previousCoordsX = npc.currentCoordsX;
  npc.previousCoordsY = npc.currentCoordsY;
  npc.currentCoordsX = x;
  npc.currentCoordsY = y;
}

/** 1:1 decomp `MoveObjectEventToMapCoords` (event_object_movement.c:2133) line by line :
 *  ```c
 *  void MoveObjectEventToMapCoords(struct ObjectEvent *objectEvent, s16 x, s16 y) {
 *      struct Sprite *sprite = &gSprites[objectEvent->spriteId];
 *      const struct ObjectEventGraphicsInfo *graphicsInfo = GetObjectEventGraphicsInfo(objectEvent->graphicsId);
 *      SetObjectEventCoords(objectEvent, x, y);
 *      SetSpritePosToMapCoords(currentCoords.x, currentCoords.y, &sprite->x, &sprite->y);
 *      sprite->centerToCornerVecX = -(graphicsInfo->width >> 1);
 *      sprite->centerToCornerVecY = -(graphicsInfo->height >> 1);
 *      sprite->x += 8;
 *      sprite->y += 16 + sprite->centerToCornerVecY;
 *      ResetObjectEventFldEffData(objectEvent);
 *      if (objectEvent->trackedByCamera) CameraObjectReset();
 *  }
 *  ```
 *  Our TS : sprite.x/y = npc.worldX/worldY. centerToCornerVec stored on npc.
 *  x, y = INTERNAL frame (= +MAP_OFFSET, the caller does the add).
 *  trackedByCamera + CameraObjectReset : debt R3 (rarely used). */
export function MoveObjectEventToMapCoords(npc: ObjectEvent, x: number, y: number): void {
  _SetObjectEventCoords(npc, x, y);
  const { destX, destY } = _SetSpritePosToMapCoords(npc.currentCoordsX, npc.currentCoordsY);
  // 1:1 decomp line 2142 : sprite->x += 8; sprite->y += 16 + ctcvY;
  //
  // Our TS architecture : sprite.y2 already absorbs the `16 + ctcvY` at SPAWN
  // (= line 5125 `sprite.y2 = 16 + sprite.centerToCornerVecY`). So :
  //   sprite render position = worldY + sprite.y2
  //                          = worldY + (16 + ctcvY)
  // To match the decomp `sprite.y = destY + 16 + ctcvY`, we have 2 options :
  //   A) worldY = destY + 16 + ctcvY AND sprite.y2 = 0  ← exact 1:1 decomp
  //   B) worldY = destY AND sprite.y2 = 16 + ctcvY      ← legacy spawn architecture
  //
  // Choice B (= preserves compat with spawn template + load_save) : worldY = destY
  // directly, the `+ 16 + ctcvY` offset stays in sprite.y2 (= settled at spawn).
  // This avoids a regression on all the already-spawned NPCs.
  npc.worldX = destX + 8;
  npc.worldY = destY;
  // 1:1 decomp `ResetObjectEventFldEffData` (event_object_movement.c).
  npc.singleMovementActive = false;
  npc.triggerGroundEffectsOnMove = true;
  npc.triggerGroundEffectsOnStop = true;
  npc.disableCoveringGroundEffects = false;
  npc.landingJump = false;
  npc.facingDirectionLocked = false;
  // 1:1 decomp `ObjectEventClearHeldMovementIfActive` (event_object_movement.c).
  if (npc.heldMovementActive) {
    npc.heldMovementActive = false;
    npc.heldMovementFinished = false;
    npc.movementActionId = MOVEMENT_ACTION_NONE;
  }
  // 1:1 decomp event_object_movement.c:2143 : a teleport of a camera-tracked
  // object must re-snap the CameraObject's anchor (delta→0), otherwise CameraMove
  // "pulls" pos back toward the old anchor on the next frame (= Birch tutorial bug :
  // the player teleported to 6,13 came back to 5,12 — verdict wf_6b138a4f-02b).
  if (npc.trackedByCamera) {
    CameraObjectReset();
  }
  // Our TS : reset residual walk progression so that UpdateObjectEvents
  // draws it static at worldX/Y. Not in the decomp (= handled differently)
  // but needed for our tick model which caches walk state.
  npc.walkFramesLeft = 0;
  npc.walkDirection = DIR_NONE;
  npc.movementStep = 0;
  npc.visualOffsetX = 0;
  npc.visualOffsetY = 0;
}

/** 1:1 decomp `TryMoveObjectEventToMapCoords` (event_object_movement.c:2151) :
 *  ```c
 *  void TryMoveObjectEventToMapCoords(u8 localId, u8 mapNum, u8 mapGroup, s16 x, s16 y) {
 *      u8 objectEventId;
 *      if (!TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup, &objectEventId)) {
 *          x += MAP_OFFSET;
 *          y += MAP_OFFSET;
 *          MoveObjectEventToMapCoords(&gObjectEvents[objectEventId], x, y);
 *      }
 *  }
 *  ```
 *  Note : `TryGetObjectEventIdByLocalIdAndMap` returns FALSE (= 0) if found
 *  so `if (!...)` = if found. localId 0xFF (= LOCALID_PLAYER) → player slot.
 *  x, y arrive in LOGICAL (= script args) → +MAP_OFFSET inside. */
export function TryMoveObjectEventToMapCoords(localId: number, mapNum: number, mapGroup: number, x: number, y: number): void {
  // Find NPC by numeric localId + mapNum + mapGroup. LOCALID_PLAYER = 0xFF.
  let found: ObjectEvent | null = null;
  if (localId === 0xFF) {
    found = gObjectEvents[PLAYER_OBJECT_EVENT_SLOT] ?? null;
  } else {
    for (const npc of gObjectEvents) {
      if (!npc.active) continue;
      if (npc.localId === localId && npc.mapNum === mapNum && npc.mapGroup === mapGroup) {
        found = npc;
        break;
      }
    }
    // Fallback : if not found via mapNum+mapGroup (= our TS uses a mapId string),
    // match by localId+mapId match.
    if (!found) {
      for (const npc of gObjectEvents) {
        if (!npc.active) continue;
        if (npc.localId === localId) {
          found = npc;
          break;
        }
      }
    }
  }
  if (!found) return;
  MoveObjectEventToMapCoords(found, x + MAP_OFFSET, y + MAP_OFFSET);
}

/** Legacy wrapper : `SetObjectEventSpritePosToMapCoords` (TS shim).
 *  Wraps `MoveObjectEventToMapCoords` but accepts x, y in LOGICAL (= script API).
 *  Used by load_save (resume) + script-opcodes-movement (setobjectxy) + spawn. */
export function SetObjectEventSpritePosToMapCoords(npc: ObjectEvent, x: number, y: number): void {
  MoveObjectEventToMapCoords(npc, x + MAP_OFFSET, y + MAP_OFFSET);
}

// ─── Update sprite positions + frame each frame ────────────────────────────

/** Updates the sprite.x/y of the NPCs (object events) + their frame per facingDirection.
 *  Called every frame from MainCB2_Overworld AFTER TickObjectEventMovements.
 *
 *  [M3-C1] 1:1 decomp : every object event sprite is placed in WORLD coords
 *  (sprite.x/y = worldX/Y = the `sprite->x/y` set by SetSpritePosToMapCoords)
 *  with `coordOffsetEnabled = TRUE`. The runtime (UpdateOamCoords, sprite.c:347-356)
 *  adds gSpriteCoordOffsetX/Y = gTotalCameraPixelOffsetX - pan (field_camera.c:461)
 *  → all world sprites scroll together with the camera. Before (non-1:1
 *  hybrid) we baked `+ offX - pan` by hand here, outside the decomp path.
 *
 *  Architecture NOTE (M3 in progress) : the PLAYER stays screen-anchored for now
 *  (sprite.x=120, coordOffsetEnabled=FALSE, player-avatar.ts) with the
 *  pixelOffsetX/Y snap at step-end (band-aid). Those two fall in C2/C3/C4 when
 *  the player also moves to world coords + CameraObject (chantier-camera-M3). */
/** 1:1 decomp `ResetSpriteData()` equivalent : when a scene like ChooseStarter
 *  swaps the CB2 via SetMainCallback2(CB2_StarterChoose), the OW tick stops and the
 *  OW sprites are no longer rendered. Our inline TS keeps the OW scene active, so
 *  the NPCs' OAMs are re-shown every frame by UpdateObjectEvents. This flag
 *  emulates the decomp behavior : when TRUE, UpdateObjectEvents skips everything (= invisible
 *  sprites stay invisible, NPCs effectively hidden). Strict 1:1 cf.
 *  starter_choose.c:CB2_ChooseStarter which replaces the main callback. */
let _objectEventsSuspended = false;

export function setObjectEventsSuspended(suspended: boolean): void {
  _objectEventsSuspended = suspended;
}

export function UpdateObjectEvents(rt: DecompRuntime): void {
  if (_objectEventsSuspended) return;
  const cam = GetCameraTopLeftCoords();

  for (const npc of gObjectEvents) {
    if (!npc.active || npc.spriteId < 0) continue;
    const sprite = rt.gSprites[npc.spriteId];
    if (!sprite) continue;

    // Post R3 refactor : npc.currentCoords stored INTERNAL → use direct.
    const npcGBackupCol = npc.currentCoordsX;
    const npcGBackupRow = npc.currentCoordsY;
    const viewCol = npcGBackupCol - cam.x;
    const viewRow = npcGBackupRow - cam.y;
    if (viewCol < -2 || viewCol > 17 || viewRow < -2 || viewRow > 13) {
      sprite.invisible = true;
      continue;
    }
    // 1:1 decomp : we respect the `npc.invisible` flag set by script
    // (= `set_invisible` movement action, `hideobject` opcode, etc.).
    // Before : `sprite.invisible = false` forced every frame → overwrote
    // set_invisible → user feedback session 123 "the mother's sprite
    // does not disappear at the door" during LittlerootTown_Movement_MomEnterHouse.
    sprite.invisible = npc.invisible;

    // [M3-C1] 1:1 decomp : WORLD coords + coordOffsetEnabled. The runtime
    // (UpdateOamCoords, sprite.c:347-356) adds gSpriteCoordOffsetX/Y
    // (= gTotalCameraPixelOffsetX - pan, field_camera.c:461) → no more manual
    // `+ offX - pan` bake here (that was the non-1:1 hybrid). worldX/Y = the
    // decomp `sprite->x/y` set by SetSpritePosToMapCoords.
    // visualOffsetX/Y = decomp `sprite->x2/y2` (truck box bounce) — kept
    // folded into sprite.x/y (the NPCs' runtime sprite.x2/y2 stays 0).
    sprite.coordOffsetEnabled = true;
    sprite.x = npc.worldX + npc.visualOffsetX;
    sprite.y = npc.worldY + npc.visualOffsetY;

    // Update sprite frame every frame (= keeps tile + flipH in sync with
    // facingDirection, important for interact which changes facing instantly).
    updateNpcSpriteFrame(rt, npc);

    // 1:1 decomp `OverworldBasic` → `AnimateSprites()` (overworld.c:1467) : ticks
    // the anim of ALL sprites every frame. Our animated NPCs are driven by
    // the movement system (SeekSpriteAnim per step, which skips `inanimate`),
    // but the INANIMATE sprites with a free-running multi-frame anim (= ripe berry tree
    // oscillating frame 7↔8 via sAnim_BerryTreeStage4) are not ticked anywhere
    // → frozen. We advance them here (ContinueAnim → RequestSpriteFrameImageCopy).
    // Scoped to `inanimate` so as NOT to double-advance the animated NPCs (= conflict
    // with movement). Drain ProcessSpriteCopyRequests at the end of the loop.
    if (npc.inanimate && sprite.anims) {
      AnimateSprite(rt, sprite as never);
    }
  }
  // 1:1 decomp : ProcessSpriteCopyRequests drains the frame copy queue
  // (RequestSpriteFrameImageCopy → objVram) once after all the AnimateSprite calls.
  ProcessSpriteCopyRequests(rt);
}

/** 1:1 decomp `SetObjectEventSpritePosByLocalIdAndMap`
 *  (event_object_movement.c:1995-2006) :
 *  ```c
 *  void SetObjectEventSpritePosByLocalIdAndMap(u8 localId, u8 mapNum, u8 mapGroup, s16 x, s16 y) {
 *      u8 objectEventId;
 *      if (!TryGetObjectEventIdByLocalIdAndMap(localId, mapNum, mapGroup, &objectEventId)) {
 *          sprite = &gSprites[gObjectEvents[objectEventId].spriteId];
 *          sprite->x2 = x;
 *          sprite->y2 = y;
 *      }
 *  }
 *  ```
 *  Used by Task_Truck1/2 for box bouncing. Finds the NPC by localIdRaw
 *  + sets its visualOffsetX/Y (= our equivalent of sprite.x2/y2).
 *
 *  1:1 DEBT : the TS signature takes (localIdRaw, x, y) instead of
 *  (localId, mapNum, mapGroup, x, y). Our direct iteration over gObjectEvents
 *  replaces TryGetObjectEventIdByLocalIdAndMap (not ported in TS). Works
 *  for single-map call sites (= Task_Truck1/2 on ELM_LAB_FRONT). */
export function SetObjectEventSpritePosByLocalIdAndMap(
  localIdRaw: string,
  x: number,
  y: number,
): void {
  for (const npc of gObjectEvents) {
    if (npc.active && npc.localIdRaw === localIdRaw) {
      npc.visualOffsetX = x;
      npc.visualOffsetY = y;
      return;
    }
  }
}

export function DestroyAllObjectEvents(rt: DecompRuntime): void {
  for (const npc of gObjectEvents) {
    if (!npc.active) continue;
    if (npc.spriteId >= 0) {
      const sprite = rt.gSprites[npc.spriteId];
      if (sprite) {
        sprite.inUse = false;
        rt.gba.oam[sprite.oamIndex].visible = false;
      }
    }
    npc.active = false;
    npc.spriteId = -1;
  }
  resetObjectEventAllocations();
}

// ─── Phase 4.8 : seamless cross-border NPC handling (1:1 decomp) ─────────────

/** 1:1 decomp `UpdateObjectEventCoordsForCameraUpdate` (event_object_movement.c:2167-2190).
 *
 *  ```c
 *  void UpdateObjectEventCoordsForCameraUpdate(void) {
 *      if (gCamera.active) {
 *          dx = gCamera.x;
 *          dy = gCamera.y;
 *          for (each active NPC) {
 *              initialCoords -= (dx, dy);
 *              currentCoords -= (dx, dy);
 *              previousCoords -= (dx, dy);
 *          }
 *      }
 *  }
 *  ```
 *
 *  Phase 4.8 audit : signature change to be 1:1 decomp. Before, we
 *  passed dx/dy as parameters. Now we read gCamera.active/x/y (= set
 *  by CameraMove on cross-border, FALSE otherwise). A per-frame call is safe
 *  since it is a no-op when gCamera.active=FALSE. */
export function UpdateObjectEventCoordsForCameraUpdate(): void {
  if (!gCamera.active) return;
  const dx = gCamera.x;
  const dy = gCamera.y;
  for (const npc of gObjectEvents) {
    if (!npc.active) continue;
    npc.currentCoordsX -= dx;
    npc.currentCoordsY -= dy;
    npc.previousCoordsX -= dx;
    npc.previousCoordsY -= dy;
    npc.initialCoordsX -= dx;
    npc.initialCoordsY -= dy;
  }
}

/** 1:1 decomp `UpdateObjectEventsForCameraUpdate(s16 x, s16 y)` (event_object_movement.c:2217).
 *
 *  ```c
 *  void UpdateObjectEventsForCameraUpdate(s16 x, s16 y) {
 *      UpdateObjectEventCoordsForCameraUpdate();   // if gCamera.active
 *      TrySpawnObjectEvents(x, y);                  // bounds check + spawn
 *      RemoveObjectEventsOutsideView();              // out-of-bounds cleanup
 *  }
 *  ```
 *
 *  Called from CameraUpdate (field_camera.c:416) ONLY at the tile
 *  boundary (= deltaX/Y non-zero). This restriction to the tile boundary eliminates
 *  the mid-step capture drift we had with per-frame TrySpawn.
 *
 *  To call in CameraUpdate after CameraMove (= 1:1 decomp order). */
export function UpdateObjectEventsForCameraUpdate(rt: DecompRuntime, x: number, y: number): void {
  void x;  // the decomp passes deltaX/deltaY (= used as cameraX/Y in the TrySpawn signature)
  void y;
  UpdateObjectEventCoordsForCameraUpdate();
  TrySpawnObjectEvents(rt);
  RemoveObjectEventsOutsideView(rt);
}

// Register for the CameraUpdate orchestrator call via field-globals.
_registerUpdateObjectEventsForCameraUpdate((rt, dx, dy) => {
  UpdateObjectEventsForCameraUpdate(rt as DecompRuntime, dx, dy);
});

// ════════════════════════════════════════════════════════════════════════════
//  CameraObject (event_object_movement.c:2224-2330) — STRICT 1:1 port
//  "The CameraObject functions below are responsible for an invisible sprite
//    that follows the movements of a different sprite (normally the player's
//    sprite) and tracks x/y movement distances for the camera so it knows where
//    to move."
//  data macros (include/event_object_movement.h:75-78) :
//    sCamera_FollowSpriteId = data[0]
//    sCamera_State          = data[1]
//    sCamera_MoveX          = data[2]   (s16 — Int16Array handles the signed wrap)
//    sCamera_MoveY          = data[3]
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp enum (event_object_movement.c:207-211). */
const CAMERA_STATE_INIT = 0;
const CAMERA_STATE_MOVE = 1;
const CAMERA_STATE_FROZEN = 2;

/** 1:1 decomp `SpriteCB_CameraObject(struct Sprite *sprite)` (event_object_movement.c:2236).
 *  Dispatch `callbacks[sprite->sCamera_State](sprite)`. */
function SpriteCB_CameraObject(sprite: DecompSprite): void {
  sCameraObjectFuncs[sprite.data[1]]?.(sprite);
}

/** 1:1 decomp `CameraObject_Init(struct Sprite *sprite)` (event_object_movement.c:2244). */
function CameraObject_Init(sprite: DecompSprite): void {
  const rt = getRuntime();
  const follow = rt.gSprites[sprite.data[0]];
  if (!follow) return; // platform guard : followed sprite not created yet.
  sprite.x = follow.x;
  sprite.y = follow.y;
  sprite.invisible = true;
  sprite.data[1] = CAMERA_STATE_MOVE;
  CameraObject_UpdateMove(sprite);
}

/** 1:1 decomp `CameraObject_UpdateMove(struct Sprite *sprite)` (event_object_movement.c:2253). */
function CameraObject_UpdateMove(sprite: DecompSprite): void {
  const rt = getRuntime();
  const follow = rt.gSprites[sprite.data[0]];
  if (!follow) return;
  const x = follow.x;
  const y = follow.y;
  sprite.data[2] = x - sprite.x; // sCamera_MoveX (Int16Array → s16)
  sprite.data[3] = y - sprite.y; // sCamera_MoveY
  sprite.x = x;
  sprite.y = y;
}

/** 1:1 decomp `CameraObject_UpdateFrozen(struct Sprite *sprite)` (event_object_movement.c:2266).
 *  Keeps following the parent but produces NO camera movement. */
function CameraObject_UpdateFrozen(sprite: DecompSprite): void {
  const rt = getRuntime();
  const follow = rt.gSprites[sprite.data[0]];
  if (!follow) return;
  sprite.x = follow.x;
  sprite.y = follow.y;
  sprite.data[2] = 0;
  sprite.data[3] = 0;
}

/** 1:1 decomp `sCameraObjectFuncs[]` (event_object_movement.c:213-217). */
const sCameraObjectFuncs: ReadonlyArray<(sprite: DecompSprite) => void> = [
  CameraObject_Init,         // [CAMERA_STATE_INIT]
  CameraObject_UpdateMove,   // [CAMERA_STATE_MOVE]
  CameraObject_UpdateFrozen, // [CAMERA_STATE_FROZEN]
];

/** 1:1 decomp `AddCameraObject(u8 followSpriteId)` (event_object_movement.c:2227).
 *  CreateSprite(&sCameraSpriteTemplate, 0, 0, 4) — OAM dummy, invisible. */
export function AddCameraObject(followSpriteId: number): number {
  const rt = getRuntime();
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: 0, paletteBank: 0, x: 0, y: 0,
    shape: 0, size: 0, priority: 0,
    subpriority: 4,
  });
  if (spriteId === MAX_SPRITES) return MAX_SPRITES;
  const sprite = rt.gSprites[spriteId]!;
  sprite.invisible = true;
  sprite.callback = SpriteCB_CameraObject;
  sprite.data[0] = followSpriteId; // sCamera_FollowSpriteId
  return spriteId;
}

/** 1:1 decomp `FindCameraSprite(void)` (event_object_movement.c:2274). */
function FindCameraSprite(): DecompSprite | null {
  const rt = getRuntime();
  // 1:1 decomp : loop indexed over the MAX_SPRITES fixed slots (gSprites[i]).
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s !== undefined && s.inUse && s.callback === SpriteCB_CameraObject) return s;
  }
  return null;
}

/** 1:1 decomp `CameraObjectReset(void)` (event_object_movement.c:2286). */
export function CameraObjectReset(): void {
  const camera = FindCameraSprite();
  if (camera !== null) {
    camera.data[1] = CAMERA_STATE_INIT;
    // 1:1 decomp `camera->callback(camera)` — our runtime passes (sprite, rt).
    camera.callback!(camera, getRuntime());
  }
}

/** 1:1 decomp `CameraObjectSetFollowedSpriteId(u8 spriteId)` (event_object_movement.c:2296). */
export function CameraObjectSetFollowedSpriteId(spriteId: number): void {
  const camera = FindCameraSprite();
  if (camera !== null) {
    camera.data[0] = spriteId;
    CameraObjectReset();
  }
}

/** 1:1 decomp `UNUSED CameraObjectGetFollowedSpriteId(void)` (event_object_movement.c:2306). */
function CameraObjectGetFollowedSpriteId(): number {
  const camera = FindCameraSprite();
  if (camera === null) return MAX_SPRITES;
  return camera.data[0];
}
void CameraObjectGetFollowedSpriteId;

/** 1:1 decomp `CameraObjectFreeze(void)` (event_object_movement.c:2315). */
export function CameraObjectFreeze(): void {
  const camera = FindCameraSprite();
  if (camera !== null) camera.data[1] = CAMERA_STATE_FROZEN;
}

// Register the CameraObject helpers for field-camera.ts (anti-cycle via field-globals).
_registerCameraObjectHelpers(AddCameraObject, CameraObjectReset);

/** 1:1 decomp `RemoveObjectEventsOutsideView` (event_object_movement.c:1677).
 *  Removes NPCs whose currentCoords AND initialCoords are both outside view+
 *  buffer. NPCs crossing the border (= currentCoords in view via FillX)
 *  stay visible. To call per-frame from MainCB2 after UpdateObjectEvents.
 *
 *  Decomp bounds (pos LOGICAL frame) : [pos.x - 2, pos.x + 17], [pos.y, pos.y + 16].
 *  NPC.coords in gBackup (= template + MAP_OFFSET). The mixed-frame comparison
 *  gives in LOGICAL : NPC.template ∈ [pos.x - 9, pos.x + 10] × [pos.y - 7, pos.y + 9].
 *
 *  Our post-refactor impl : NPC.coords = template (pure LOGICAL). _camPos.x/y =
 *  pos.x/y (= 1:1 decomp gSaveBlock1Ptr->pos in LOGICAL).
 *  Equivalent bounds in LOGICAL :
 *    left = cam.x - 9, right = cam.x + 10.
 *    top = cam.y - 7, bottom = cam.y + 9. */
export function RemoveObjectEventsOutsideView(rt: DecompRuntime): void {
  if (!gMapHeader) return;
  // STRICT 1:1 decomp event_object_movement.c:1699-1713 RemoveObjectEventIfOutsideView :
  //   s16 left   = gSaveBlock1Ptr->pos.x - 2;
  //   s16 right  = gSaveBlock1Ptr->pos.x + 17;
  //   s16 top    = gSaveBlock1Ptr->pos.y;
  //   s16 bottom = gSaveBlock1Ptr->pos.y + 16;
  //   if (objectEvent->currentCoords.x >= left && objectEvent->currentCoords.x <= right ...)
  //
  // CRITICAL : the decomp deliberately mixes the frames. `gSaveBlock1Ptr->pos.x`
  // is in the LOGICAL frame (= cf. SetCameraFocusCoords fieldmap.c:794 `pos.x = x - MAP_OFFSET`).
  // But `objectEvent->currentCoords.x` is in the INTERNAL frame (= template.x + MAP_OFFSET).
  // → the effective bounds in the NPC INTERNAL frame are [pos.x - 2 + 7, pos.x + 17 + 7]
  //   in equivalent LOGICAL NPC.x ∈ [pos.x - 9, pos.x + 10] (= 19 tiles wide).
  //
  // AUDIT BUG FIX G4 (uncommitted regression) : the old code added
  // `+ MAP_OFFSET` to the bounds (= bug), which SHRINKS the effective zone :
  // [pos.x + 5, pos.x + 24] in LOGICAL → NPC 4 tiles left of the player removed.
  // → MOM at world (4, 5), player at (8, 3) : NPC.x INTERNAL 11 < left 15 = removed
  // whereas the decomp keeps MOM visible (= 11 >= 6 = TRUE).
  // Fix : use the bounds DIRECTLY as in the decomp.
  const posX = gSaveBlock1Ptr.pos.x;
  const posY = gSaveBlock1Ptr.pos.y;
  const left = posX - 2;
  const right = posX + 17;
  const top = posY;
  const bottom = posY + 16;

  for (const npc of gObjectEvents) {
    if (!npc.active || npc.spriteId < 0) continue;
    // STRICT 1:1 decomp 1693 : skip player (= never removed by this function).
    if (npc.isPlayer) continue;
    const inViewCurrent = npc.currentCoordsX >= left && npc.currentCoordsX <= right
      && npc.currentCoordsY >= top && npc.currentCoordsY <= bottom;
    const inViewInitial = npc.initialCoordsX >= left && npc.initialCoordsX <= right
      && npc.initialCoordsY >= top && npc.initialCoordsY <= bottom;
    if (inViewCurrent || inViewInitial) continue;
    // NPC outside view+buffer → remove.
    const sprite = rt.gSprites[npc.spriteId];
    if (sprite) {
      sprite.inUse = false;
      rt.gba.oam[sprite.oamIndex].visible = false;
    }
    // STRICT 1:1 decomp sprite.c:622-628 `DestroySprite` branch `if (!usingSheet)` :
    //   u16 tileEnd = (sprite->images->size / TILE_SIZE_4BPP) + sprite->oam.tileNum;
    //   for (i = sprite->oam.tileNum; i < tileEnd; i++) FREE_SPRITE_TILE(i);
    // Frees EXACTLY the number of allocated tiles (= npc.objTileCount). Palette
    // NOT freed individually (= 1:1 decomp, freed only via
    // FreeAllSpritePalettes at map switch / field boot).
    if (npc.objTileBase > 0) {
      MarkObjTilesFree(npc.objTileBase * 32, (npc.objTileCount > 0 ? npc.objTileCount : TILES_PER_NPC) * 32);
    }
    npc.active = false;
    npc.spriteId = -1;
  }
}

// ─── GetObjectEventGraphicsInfo 1:1 decomp event_object_movement.c:1538-1541 ─
/**
 *  1:1 decomp `GetObjectEventGraphicsInfo` (event_object_movement.c:1538-1541) :
 *    const struct ObjectEventGraphicsInfo *GetObjectEventGraphicsInfo(u16 graphicsId)
 *    {
 *        if (graphicsId >= OBJ_EVENT_GFX_VARS)
 *            graphicsId = VarGetObjectEventGraphicsId(graphicsId - OBJ_EVENT_GFX_VARS);
 *        if (graphicsId >= NUM_OBJ_EVENT_GFX)
 *            graphicsId = OBJ_EVENT_GFX_NINJA_BOY;
 *        return gObjectEventGraphicsInfoPointers[graphicsId];
 *    }
 *
 *  Our port takes string enums (= TS graphicsId), not a numeric u16.
 *  The callers pass the pics through an external dispatch (the pics are loaded
 *  async PNG → loadTileBin → Uint8Array).
 */
export function GetObjectEventGraphicsInfo(
  graphicsId: string,
  ...pics: Uint8Array[]
): ObjectEventGraphicsInfo | null {
  const factory = gObjectEventGraphicsInfoPointers[graphicsId];
  if (!factory) return null;
  return factory(...pics);
}

// ─── CreateObjectGraphicsSprite (1:1 EOM.c:1543-1591) — INERT, batch 17b ───────
// Transcribed this turn, wiring the consumers (naming_screen/easy_chat/virtual
// objects, today on the DIVERGENT mini-engine engine/field/
// object-event-graphics.ts) = rest of the batch. CLAUDE.md rule : a complete
// inert part > an improvised testable one.
import * as _EventObjectsNS from '../include/constants/event_objects';
import {
  IndexOfSpritePaletteTag as _IndexOfSpritePaletteTag_EOM,
  CreateSprite as CreateSprite_EOM,
  LoadSpritePalette as LoadSpritePalette_EOM,
  StartSpriteAnim as StartSpriteAnim_EOM,
} from './sprite';
import { TAG_NONE as TAG_NONE_EOM } from '../include/sprite';

/** Port ADAPTATION : reverse index OBJ_EVENT_GFX_* value → string key (the
 *  data/object_events are indexed by 'OBJ_EVENT_GFX_*' key, the scripts and
 *  field_player_avatar carry the decomp u16). Lazily built from the
 *  mirror header include/constants/event_objects. */
let _objEventGfxIdToKey: Map<number, string> | null = null;
export function ObjectEventGfxIdToKey(gfxId: number): string | undefined {
  if (!_objEventGfxIdToKey) {
    _objEventGfxIdToKey = new Map();
    for (const [k, v] of Object.entries(_EventObjectsNS)) {
      if (k.startsWith('OBJ_EVENT_GFX_') && typeof v === 'number' && !_objEventGfxIdToKey.has(v)) {
        _objEventGfxIdToKey.set(v, k);
      }
    }
  }
  return _objEventGfxIdToKey.get(gfxId);
}

/** 1:1 decomp `CopyObjectGraphicsInfoToSpriteTemplate` (EOM.c:1543-1556).
 *  Port adaptations : graphicsId = string key + `pics` (decompressed PNGs,
 *  consumed by the data factory to build `images` — the decomp reads the
 *  ROM in place) ; the `*subspriteTables` out-param becomes a return value. */
function CopyObjectGraphicsInfoToSpriteTemplate(
  graphicsId: string,
  callback: ((sprite: unknown) => void) | null,
  spriteTemplate: Record<string, unknown>,
  pics: Uint8Array[],
): { subspriteTables: unknown[] | null } {
  const graphicsInfo = GetObjectEventGraphicsInfo(graphicsId, ...pics);
  if (!graphicsInfo) {
    console.error(`[EOM] CopyObjectGraphicsInfoToSpriteTemplate : unknown graphicsId '${graphicsId}'`);
    return { subspriteTables: null };
  }
  spriteTemplate.tileTag = graphicsInfo.tileTag;
  spriteTemplate.paletteTag = graphicsInfo.paletteTag;
  spriteTemplate.oam = graphicsInfo.oam;
  spriteTemplate.anims = graphicsInfo.anims;
  spriteTemplate.images = graphicsInfo.images;
  spriteTemplate.affineAnims = graphicsInfo.affineAnims;
  spriteTemplate.callback = callback;
  return { subspriteTables: graphicsInfo.subspriteTables };
}

/** 1:1 decomp `LoadObjectEventPalette` (EOM.c:2014-2025, BUGFIX branch).
 *  ⚠️ Annotated DEBT : `sObjectEventSpritePalettes[]` (tag → .pal INCBIN table)
 *  is not ported — our NPC palettes come from the PNGs (loaded via
 *  LoadSpritePalette under the same tag by the preloader). Here : if the tag is
 *  already registered → no-op (= LoadSpritePaletteIfTagExists) ; otherwise we SCREAM
 *  (rule 3 : a failing asset gate does not stay silent). */
function LoadObjectEventPalette(paletteTag: number): void {
  if (_IndexOfSpritePaletteTag_EOM(paletteTag) !== 0xFF) return;  // already loaded
  console.error(`[EOM] LoadObjectEventPalette : tag 0x${paletteTag.toString(16)} missing — preload the palette (LoadSpritePalette) before CreateObjectGraphicsSprite`);
}

/** 1:1 decomp `CreateObjectGraphicsSprite` (EOM.c:1568-1591) :
 *    spriteTemplate = Alloc(...); CopyObjectGraphicsInfoToSpriteTemplate(...);
 *    if (paletteTag != TAG_NONE) LoadObjectEventPalette(paletteTag);
 *    spriteId = CreateSprite(spriteTemplate, x, y, subpriority); Free(...);
 *    if (spriteId != MAX_SPRITES && subspriteTables != NULL) {
 *        SetSubspriteTables(sprite, subspriteTables);
 *        sprite->subspriteMode = SUBSPRITES_IGNORE_PRIORITY;
 *    }
 *  Port adaptation : `pics` = decompressed PNGs of the graphics (async asset loaded
 *  by the caller, cf. GetObjectEventGraphicsInfo). graphicsId accepts the decomp
 *  u16 (resolved via ObjectEventGfxIdToKey) or the direct string key. */
export function CreateObjectGraphicsSprite(
  graphicsId: number | string,
  callback: ((sprite: unknown) => void) | null,
  x: number,
  y: number,
  subpriority: number,
  pics: Uint8Array[] = [],
): number {
  const key = typeof graphicsId === 'number' ? ObjectEventGfxIdToKey(graphicsId) : graphicsId;
  if (!key) {
    console.error(`[EOM] CreateObjectGraphicsSprite : gfxId 0x${(graphicsId as number).toString(16)} has no OBJ_EVENT_GFX_* key`);
    return -1;
  }
  const spriteTemplate: Record<string, unknown> = {};
  const { subspriteTables } = CopyObjectGraphicsInfoToSpriteTemplate(key, callback, spriteTemplate, pics);
  if (spriteTemplate.tileTag === undefined) return -1;  // unknown graphicsId (error already screamed)
  if (spriteTemplate.paletteTag !== TAG_NONE_EOM) {
    LoadObjectEventPalette(spriteTemplate.paletteTag as number);
  }
  const spriteId = CreateSprite_EOM(spriteTemplate, x, y, subpriority);
  if (spriteId >= 0 && spriteId < 64 && subspriteTables) {
    // The data (sOamTables_16x32…) = array of `SubspriteTable {subspriteCount,
    // subsprites}` indexed by subspriteTableNum (decomp) ; our SetSubspriteTables
    // (adaptation) takes the already resolved FLAT array of subsprites. 1:1 decomp
    // semantics : subspriteTableNum = 0 after CreateSprite, and sprite.c
    // AddSubspritesToOamBuffer renders NORMALLY when subspriteCount == 0
    // (table 0 of the sOamTables_* is the empty `{}` placeholder) → we set
    // the subsprites only if table 0 has some.
    const table0 = (subspriteTables as ReadonlyArray<{ subspriteCount: number; subsprites: unknown[] }>)[0];
    if (table0 && table0.subspriteCount > 0) {
      SetSubspriteTables(spriteId, table0.subsprites as Parameters<typeof SetSubspriteTables>[1]);
    }
    // sprite->subspriteMode = SUBSPRITES_IGNORE_PRIORITY : carried by SetSubspriteTables
    // on the port side (cf. its impl higher up in this file).
  }
  return spriteId;
}
// ─── GetBaseOamForDimensions (non-1:1 PORT helper) ──────────────────────────
/** Maps (frameWidth, frameHeight) → 1:1 decomp base OAM template.
 *  The decomp does NOT do this mapping (= each graphicsInfo references its
 *  explicit oam). Our port derives it from the JSON catalog, which does not
 *  contain the `oam` field — we infer it from the dimensions. It is a documented
 *  but functionally equivalent deviation (= same shape/size as
 *  the decomp graphicsInfos for the standard NPCs). Templates = base_oam.ts. */
export function GetBaseOamForDimensions(frameWidth: number, frameHeight: number): Readonly<OamData> {
  if (frameWidth === 8 && frameHeight === 8) return gObjectEventBaseOam_8x8;
  if (frameWidth === 16 && frameHeight === 8) return gObjectEventBaseOam_16x8;
  if (frameWidth === 16 && frameHeight === 16) return gObjectEventBaseOam_16x16;
  if (frameWidth === 32 && frameHeight === 8) return gObjectEventBaseOam_32x8;
  if (frameWidth === 64 && frameHeight === 32) return gObjectEventBaseOam_64x32;
  if (frameWidth === 16 && frameHeight === 32) return gObjectEventBaseOam_16x32;
  if (frameWidth === 32 && frameHeight === 32) return gObjectEventBaseOam_32x32;
  if (frameWidth === 64 && frameHeight === 64) return gObjectEventBaseOam_64x64;
  // 48x48 case (Truck) : uses subspriteTables + hidden 16x32 primary sprite.
  // The decomp uses gObjectEventBaseOam_16x32 for the primary (cf.
  // gObjectEventGraphicsInfo_Truck). Our port does the same.
  if (frameWidth === 48 && frameHeight === 48) return gObjectEventBaseOam_16x32;
  return gObjectEventBaseOam_16x32;  // fallback
}


// ─── Virtual objects 1:1 (event_object_movement.c CreateVirtualObject & co) ──
// Ex-engine/field/virtual-objects.ts (batch 14). Adaptation kept : sprites
// placed via CreateObjectGraphicsSprite (the 1:1 of THIS file since batch 17b —
// the mini-engine engine/field/object-event-graphics is DISSOLVED), not
// auto-camera-tracked (stationary cutscenes). _directionToAnimIdx_VO = the
// sFaceDirectionAnimNums table (defined higher up in THIS file) as a switch.
import { getRuntime as _getRuntime_VO } from '../harness/runtime/decomp-globals';
import { DestroySprite as _DestroySprite_VO } from './sprite';
import { gFieldCamera as _gFieldCamera_VO } from './field_camera';
import { DIR_SOUTH as _DIR_SOUTH_VO, DIR_NORTH as _DIR_NORTH_VO, DIR_WEST as _DIR_WEST_VO, DIR_EAST as _DIR_EAST_VO } from '../include/constants/global';

/** 1:1 decomp `sFaceDirectionAnimNums` (event_object_movement.c). */
function _directionToAnimIdx_VO(direction: number): number {
  // ANIM_STD_FACE_SOUTH = 0, NORTH = 1, WEST = 2, EAST = 3.
  switch (direction) {
    case _DIR_SOUTH_VO: return 0;
    case _DIR_NORTH_VO: return 1;
    case _DIR_WEST_VO: return 2;
    case _DIR_EAST_VO: return 3;
    default: return 0;
  }
}

// ─── Virtual object state ────────────────────────────────────────────────────

interface VirtualObject_VO {
  spriteId: number;
  graphicsId: number;
  mapX: number;
  mapY: number;
  elevation: number;
  direction: number;
}

const _gVirtualObjects_VO: Map<number, VirtualObject_VO> = new Map();

const TILE_SIZE_VO = 16;

/** Convert map tile coords → screen pixel coords using current camera offset.
 *  1:1 decomp `gSpriteCoordOffsetX/Y` = camera tile offset in pixels. */
function _mapToScreenX_VO(mapX: number): number {
  return (mapX - _gFieldCamera_VO.x) * TILE_SIZE_VO + TILE_SIZE_VO / 2;
}

function _mapToScreenY_VO(mapY: number): number {
  return (mapY - _gFieldCamera_VO.y) * TILE_SIZE_VO + TILE_SIZE_VO / 2;
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** 1:1 decomp `CreateVirtualObject` (event_object_movement.c) :
 *    spriteId = CreateSprite(template, x, y, 0) ;
 *    sprite->subspriteTableNum = elevation < 16 ? elevation : 0 ;
 *    StartSpriteAnim(sprite, sFacingDirection[direction]) ;
 *    sVirtualObjectIds[virtualObjId] = spriteId ;
 *  Async wrapper that handles the gfx load if not already loaded. */
export async function CreateVirtualObject(
  graphicsId: number,
  virtualObjId: number,
  mapX: number,
  mapY: number,
  elevation: number,
  direction: number,
): Promise<number> {
  const rt = _getRuntime_VO();
  if (!rt) return -1;
  // Cleanup existing vobj at this id (= 1:1 decomp behavior, re-create override).
  RemoveVirtualObject(virtualObjId);
  // Load gfx async if not already loaded (PNG assets, port adaptation).
  const gfxKey = ObjectEventGfxIdToKey(graphicsId);
  if (!gfxKey) {
    console.error(`[CreateVirtualObject] gfxId 0x${graphicsId.toString(16)} has no OBJ_EVENT_GFX_* key`);
    return -1;
  }
  await PreloadObjectEventGraphics(gfxKey);
  const pics = PrepareObjectEventGraphics(gfxKey);
  if (!pics) {
    console.error(`[CreateVirtualObject] assets not found for ${gfxKey}`);
    return -1;
  }
  const screenX = _mapToScreenX_VO(mapX);
  const screenY = _mapToScreenY_VO(mapY);
  const spriteId = CreateObjectGraphicsSprite(graphicsId, null, screenX, screenY, 2, pics);
  if (spriteId < 0) return -1;
  // 1:1 decomp CreateVirtualObject : StartSpriteAnim(sprite, sFaceDirectionAnimNums[direction])
  // — with the REAL sAnimTable_Standard (data), 0-3 = ANIM_STD_FACE_* (the ex mini-engine
  // played GO_* = walk in place, a divergence fixed by the dissolution).
  const animIdx = _directionToAnimIdx_VO(direction);
  const vobjSprite = rt.gSprites[spriteId];
  if (vobjSprite) StartSpriteAnim_EOM(vobjSprite as Parameters<typeof StartSpriteAnim_EOM>[0], animIdx);
  _gVirtualObjects_VO.set(virtualObjId, {
    spriteId, graphicsId, mapX, mapY, elevation, direction,
  });
  // Expose for debug
  (globalThis as Record<string, unknown>).gVirtualObjects = _gVirtualObjects_VO;
  return spriteId;
}

/** 1:1 decomp `TurnVirtualObject(virtualObjId, direction)` :
 *    spriteId = sVirtualObjectIds[virtualObjId] ;
 *    StartSpriteAnim(&gSprites[spriteId], sFacingDirection[direction]) ;
 */
export function TurnVirtualObject(virtualObjId: number, direction: number): void {
  const vobj = _gVirtualObjects_VO.get(virtualObjId);
  if (!vobj) return;
  vobj.direction = direction;
  const rt = _getRuntime_VO();
  if (!rt) return;
  const animIdx = _directionToAnimIdx_VO(direction);
  // 1:1 decomp StartSpriteAnim(&gSprites[spriteId], sFaceDirectionAnimNums[direction])
  // — the template's anim engine (sprite.anims, images path), cf. CreateVirtualObject.
  const spr = rt.gSprites[vobj.spriteId];
  if (spr) StartSpriteAnim_EOM(spr as Parameters<typeof StartSpriteAnim_EOM>[0], animIdx);
}

/** Remove a virtual object (= cleans up the sprite). Called at map switch or by the
 *  `removeobject` opcode if the vobj id matched. */
export function RemoveVirtualObject(virtualObjId: number): void {
  const vobj = _gVirtualObjects_VO.get(virtualObjId);
  if (!vobj) return;
  const rt = _getRuntime_VO();
  if (rt && vobj.spriteId >= 0) {
    _DestroySprite_VO(vobj.spriteId);
  }
  _gVirtualObjects_VO.delete(virtualObjId);
}

/** Clear all the vobjs. Called at map switch. */
export function ClearAllVirtualObjects(): void {
  for (const [id] of _gVirtualObjects_VO) {
    RemoveVirtualObject(id);
  }
}

// Auto-register on globalThis for script-opcodes.
(globalThis as { __virtualObjects?: Record<string, unknown> }).__virtualObjects = {
  CreateVirtualObject, TurnVirtualObject, RemoveVirtualObject, ClearAllVirtualObjects,
};
