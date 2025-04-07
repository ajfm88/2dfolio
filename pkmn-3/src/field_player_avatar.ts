/**
 * field_player_avatar.ts — overworld player avatar engine, 1:1 mirror of
 * `field_player_avatar.c`.
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/field_player_avatar.c`
 *     (PlayerStep + MovePlayerNotOnBike + ForcedMovement_* + leaf actions +
 *      DoPlayerAvatarTransition + surf/Strength/Task_Fishing)
 *   - `refs/pokeemeraude/include/global.fieldmap.h`
 *     (struct PlayerAvatar + enums NOT_MOVING/TURN_DIRECTION/MOVING)
 *   - `refs/pokeemeraude/src/event_object_movement.c`
 *     (step timings, sprite anim cycles)
 *
 * Layers ported 1:1 (detail: docs/FIELD-PLAYER-AVATAR-1TO1-PLAN.md):
 * input/movement (PlayerStep, TryInterruptObjectEventSpecialAnim,
 * MovePlayerNotOnBike), forced movement (ice/currents/slides/slopes),
 * state transitions (DoPlayerAvatarTransition), features (mounting/dismounting
 * surf, Strength boulder, full fishing, keystone ObjectEventSetGraphicsId).
 *
 * ⚠️ ACCEPTED M3 deviations (= why this file is NOT `#100% done` and
 * never will be): the player sprite is UNIFIED with the object-event slot
 * (positioned in world coords by UpdateObjectEvents, animated by the shared
 * system) instead of the GBA per-frame DMA. Localized harness adapters:
 * async VRAM loading (InitPlayerAvatar + pngTo1dObjLayout + snapshot/restore
 * gfx), sprite lifecycle (DestroyPlayerAvatar / SetPlayerVisibility).
 */
import type { DecompRuntime, DecompTask } from '../harness/runtime/decomp-runtime';
import { loadIndexedPngStrict, extractPngPlte } from '../harness/gba/png-loader';
import {
  MapGridGetCollisionAt,
  MapGridGetMetatileBehaviorAt,
  MapGridGetElevationAt,
  MAP_OFFSET,
} from './fieldmap';
import { MB_TALL_GRASS } from './engine/field/tilemap-loader';
import {
  type ObjectEvent,
  InitPlayerObjectEvent, PLAYER_OBJECT_EVENT_SLOT, SyncPlayerObjectEvent, gObjectEvents,
  ObjectEventSetHeldMovement,
  ObjectEventClearHeldMovementIfActive,
  ObjectEventClearHeldMovementIfFinished,
  ObjectEventClearHeldMovement,
  ObjectEventGetHeldMovementActionId,
  ObjectEventCheckHeldMovementStatus,
  ObjectEventForceSetHeldMovement,
  CameraObjectFreeze,
  CameraObjectReset,
  ObjectEventIsHeldMovementActive,
  ObjectEventIsMovementOverridden,
  GetFaceDirectionMovementAction,
  GetWalkSlowMovementAction,
  GetWalkNormalMovementAction,
  GetWalkFastMovementAction,
  GetRideWaterCurrentMovementAction,
  GetPlayerRunMovementAction,
  GetJump2MovementAction,
  GetJumpSpecialMovementAction,
  GetWalkInPlaceFastMovementAction,
  GetWalkInPlaceSlowMovementAction,
  GetWalkInPlaceNormalMovementAction,
  GetWalkFasterMovementAction,
  GetJumpInPlaceTurnAroundMovementAction,
  GetAcroWheelieFaceDirectionMovementAction,
  GetAcroPopWheelieFaceDirectionMovementAction,
  GetAcroEndWheelieFaceDirectionMovementAction,
  GetAcroWheelieHopFaceDirectionMovementAction,
  GetAcroWheelieHopDirectionMovementAction,
  GetAcroWheelieJumpDirectionMovementAction,
  GetAcroWheelieInPlaceDirectionMovementAction,
  GetAcroPopWheelieMoveDirectionMovementAction,
  GetAcroWheelieMoveDirectionMovementAction,
  GetAcroEndWheelieMoveDirectionMovementAction,
  ObjectEventSetGraphicsId,
  PreloadObjectEventGraphics,
  _setPlayerNormalGfxSnapshot,
  GetFishingDirectionAnimNum,
  GetFishingBiteDirectionAnimNum,
  GetFishingNoCatchDirectionAnimNum,
  ObjectEventTurn,
  FreezeObjectEvents,
  UnfreezeObjectEvents,
  GetCollisionAtCoords as _GetCollisionAtCoords,
  GetObjectEventIdByXY,
  GetObjectEventIdByPosition,
  SetObjectEventDirection,
  DoShadowFieldEffect,
  OBJECT_EVENTS_COUNT,
  ELEVATION_DEFAULT,
  IsMetatileDirectionallyImpassable,
} from './event_object_movement';
import {
  gFieldCamera,
  SetCameraTopLeftCoords,
  GetCameraTopLeftCoords,
  GetCameraPanX,
  GetCameraPanY,
  SetSpritePosToMapCoords,
  gTotalCamera,
} from './field_camera';
import {
  ArePlayerFieldControlsLocked,
  LockPlayerFieldControls,
  UnlockPlayerFieldControls,
} from './script';
// Surf music (stop): we DRIVE the existing playback, we do not modify the sound engine.
import { Overworld_ClearSavedMusic, Overworld_ChangeMusicToDefault } from './overworld';
import { FlagGet } from './engine/script/script-vars';
import { B_BUTTON } from '../include/gba/io_reg';
import { GetFaceDirectionAnimNum, GetAcroWheelieDirectionAnimNum } from './event_object_movement';
import {
  GetPlayerSpeed, Bike_UpdateBikeCounterSpeed, Bike_TryAcroBikeHistoryUpdate,
  BikeClearState, Bike_HandleBumpySlopeJump, MovePlayerOnBike, GetOnOffBike,
  IsPlayerNotUsingAcroBikeOnBumpySlope,
} from './bike';
// Re-export for the bag (bag-menu-ctx preloads the bike gfx via _playerAvatarMod before GetOnOffBike).
export { PreloadObjectEventGraphics };
import { build_sPicTable_BrendanNormal, build_sPicTable_MayNormal } from './data/object_events/object_event_pic_tables';
import { sAnimTable_BrendanMayNormal } from './data/object_events/object_event_anims';
import {
  COPY_MOVE_WALK, COPY_MOVE_FACE, COPY_MOVE_JUMP2,
  MOVEMENT_ACTION_FACE_RIGHT,
  MOVEMENT_ACTION_WALK_FAST_RIGHT,
  MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_DOWN,
  MOVEMENT_ACTION_DELAY_1, MOVEMENT_ACTION_DELAY_16,
  MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_DOWN, MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_RIGHT,
  MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN, MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_RIGHT,
  MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN, MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_RIGHT,
  ANIM_FIELD_MOVE,
} from '../include/constants/event_object_movement';
import { CreateTask, DestroyTask } from './task';
import { FindTaskIdByFunc, GetTask, getRuntime, FuncIsActiveTask } from '../harness/runtime/decomp-globals';
import { FieldEffectStart, gFieldEffectArguments, FLDEFF_DUST, FLDEFF_SURF_BLOB } from './field_effect';
import {
  SetSurfBlob_BobState, SetSurfBlob_PlayerOffset,
  preloadWarpArrowEffect,
  CreateWarpArrowSprite as _CreateWarpArrowSprite,
  ShowWarpArrowSprite as _ShowWarpArrowSprite,
  SetSpriteInvisible as _SetSpriteInvisible,
} from './field_effect_helpers';
import { gPlayerParty, GetMonData, GetMonAbility, MonKnowsMove, MON_DATA_SPECIES, MON_DATA_SANITY_IS_EGG } from './engine/battle/party-storage';
import { ABILITY_SUCTION_CUPS, ABILITY_STICKY_HOLD } from './engine/battle/constants';
import { MOVE_SURF } from '../include/constants/moves';
// ─── Fishing (Task_Fishing): battle + text/window + anim ───
import { DoesCurrentMapHaveFishingMons, FishingWildEncounter } from './wild_encounter';
import {
  AddWindow, ClearDialogWindowAndFrame, DrawDialogueFrame, FillWindowPixelBuffer,
  CopyWindowToVram, PutWindowTilemap, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM,
} from './window';
import { LoadMessageBoxGfx } from './text_window';
import { AddTextPrinterParameterized, RunTextPrinters, IsTextPrinterActive } from './text';
import { AddTextPrinterParameterized2 } from './menu';
import { getString } from '../harness/runtime/decomp-strings';
import { Random as _RandomFishing } from './random';
import { FONT_NORMAL } from '../include/text';
import { PIXEL_FILL } from './window';
import { TEXT_COLOR_WHITE, TEXT_COLOR_DARK_GRAY, TEXT_COLOR_LIGHT_GRAY } from '../include/constants/characters';
import { IsRunningDisallowed } from './bike';
import {
  MetatileBehavior_IsBumpySlope,
  MetatileBehavior_IsIsolatedVerticalRail,
  MetatileBehavior_IsIsolatedHorizontalRail,
  MetatileBehavior_IsVerticalRail,
  MetatileBehavior_IsHorizontalRail,
  MetatileBehavior_IsNonAnimDoor,
  // 1:1 decomp `sForcedMovementTestFuncs[]` (field_player_avatar.c:144) — step 3.
  MetatileBehavior_IsTrickHouseSlipperyFloor,
  MetatileBehavior_IsIce_2,
  MetatileBehavior_IsWalkSouth,
  MetatileBehavior_IsWalkNorth,
  MetatileBehavior_IsWalkWest,
  MetatileBehavior_IsWalkEast,
  MetatileBehavior_IsSouthwardCurrent,
  MetatileBehavior_IsNorthwardCurrent,
  MetatileBehavior_IsWestwardCurrent,
  MetatileBehavior_IsEastwardCurrent,
  MetatileBehavior_IsSlideSouth,
  MetatileBehavior_IsSlideNorth,
  MetatileBehavior_IsSlideWest,
  MetatileBehavior_IsSlideEast,
  MetatileBehavior_IsWaterfall,
  MetatileBehavior_IsSecretBaseJumpMat,
  MetatileBehavior_IsSecretBaseSpinMat,
  MetatileBehavior_IsMuddySlope,
  MetatileBehavior_IsSurfableFishableWater,
  MetatileBehavior_IsSurfableWaterOrUnderwater,
  MetatileBehavior_IsBridgeOverWaterNoEdge,
  MetatileBehavior_IsJumpSouth, MetatileBehavior_IsJumpNorth,
  MetatileBehavior_IsJumpWest, MetatileBehavior_IsJumpEast,
  // 1:1 decomp `sArrowWarpMetatileBehaviorChecks2[]` (field_player_avatar.c:294) — HideShowWarpArrow.
  MetatileBehavior_IsSouthArrowWarp, MetatileBehavior_IsNorthArrowWarp,
  MetatileBehavior_IsWestArrowWarp, MetatileBehavior_IsEastArrowWarp,
  // Arrow-warp check (decomp home = static field_control_avatar.c:767, transcribed here):
  IsArrowWarpMetatileBehavior,
} from './metatile_behavior';
import { CheckStandardWildEncounter } from './wild_encounter';
import {
  CheckForRotatingGatePuzzleCollision,
  CheckForRotatingGatePuzzleCollisionWithoutAnimation,
} from './rotating_gate';
import { PlaySE } from '../harness/runtime/decomp-globals';
import {
  LoadSpriteSheet, LoadSpritePalette,
  setReservedSpriteTileCount,
  setReservedSpritePaletteCount as setReservedSpritePaletteCount_helper,
  DestroySprite,
  sSpritePaletteTags, sSpriteTileRangeTags, sSpriteTileRanges, sSpriteTileAllocBitmap,
} from './sprite';
import { SE_WALL_HIT, SE_LEDGE, SE_BIKE_HOP } from '../include/constants/songs';
// getWarpKindFor: warp classifier (home field_control_avatar.ts since unification
// batch 16). The fca ↔ fpa cycle is benign: function declarations are hoisted, runtime call only.
import { getWarpKindFor } from './field_control_avatar';
import {
  DIR_NONE as _DIR_NONE,
  DIR_SOUTH as _DIR_SOUTH,
  DIR_NORTH as _DIR_NORTH,
  DIR_WEST as _DIR_WEST,
  DIR_EAST as _DIR_EAST,
} from '../include/global.fieldmap';
import { DIR_TO_DX, DIR_TO_DY, MoveCoords } from './event_object_movement';
// 1:1 decomp `include/constants/game_stat.h` enum values.
import { GAME_STAT_JUMPED_DOWN_LEDGES, NUM_USED_GAME_STATS, NUM_GAME_STATS } from '../include/constants/game_stat';
import {
  OBJ_EVENT_GFX_PUSHABLE_BOULDER,
  OBJ_EVENT_GFX_BRENDAN_NORMAL, OBJ_EVENT_GFX_BRENDAN_MACH_BIKE, OBJ_EVENT_GFX_BRENDAN_ACRO_BIKE,
  OBJ_EVENT_GFX_BRENDAN_SURFING, OBJ_EVENT_GFX_BRENDAN_UNDERWATER,
  OBJ_EVENT_GFX_MAY_NORMAL, OBJ_EVENT_GFX_MAY_MACH_BIKE, OBJ_EVENT_GFX_MAY_ACRO_BIKE,
  OBJ_EVENT_GFX_MAY_SURFING, OBJ_EVENT_GFX_MAY_UNDERWATER,
  // sRivalAvatarGfxIds (fpa.c:234, moved here in unification batch 17b):
  OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL, OBJ_EVENT_GFX_RIVAL_BRENDAN_MACH_BIKE,
  OBJ_EVENT_GFX_RIVAL_BRENDAN_ACRO_BIKE, OBJ_EVENT_GFX_RIVAL_BRENDAN_SURFING,
  OBJ_EVENT_GFX_RIVAL_BRENDAN_FIELD_MOVE,
  OBJ_EVENT_GFX_RIVAL_MAY_NORMAL, OBJ_EVENT_GFX_RIVAL_MAY_MACH_BIKE,
  OBJ_EVENT_GFX_RIVAL_MAY_ACRO_BIKE, OBJ_EVENT_GFX_RIVAL_MAY_SURFING,
  OBJ_EVENT_GFX_RIVAL_MAY_FIELD_MOVE,
  OBJ_EVENT_GFX_BRENDAN_FISHING, OBJ_EVENT_GFX_MAY_FISHING,
  OBJ_EVENT_GFX_BRENDAN_WATERING, OBJ_EVENT_GFX_MAY_WATERING,
} from '../include/constants/event_objects';
// 1:1 decomp field_player_avatar.c — #define NUM_ACRO_BIKE_COLLISIONS. (The rest
// of decomp-data/src/field_player_avatar-data.ts = an auto-generated scaffold imported by
// nobody — removed.)
const NUM_ACRO_BIKE_COLLISIONS = 5;
// 1:1 decomp `gSaveBlock1/2Ptr` (= EWRAM pointers, global.h:990). Single source
// in the Foundation module `save-block-state.ts` (= allows a direct import
// from player-avatar without pulling in the heavy gba-menu-system chain).
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
// ─── Constants 1:1 decomp ────────────────────────────────────────────────────

/** Direction enum re-exported from direction-coords (= single source).
 *  Kept here for back-compat with the existing call-sites. */
export const DIR_NONE  = _DIR_NONE;
export const DIR_SOUTH = _DIR_SOUTH;
export const DIR_NORTH = _DIR_NORTH;
export const DIR_WEST  = _DIR_WEST;
export const DIR_EAST  = _DIR_EAST;

/** 1:1 decomp `enum running states` (global.fieldmap.h:328-331). */
export const NOT_MOVING     = 0;
export const TURN_DIRECTION = 1;
export const MOVING         = 2;

/** 1:1 decomp `enum tile transition states` (global.fieldmap.h:336-340). */
export const T_NOT_MOVING      = 0;
export const T_TILE_TRANSITION = 1;
export const T_TILE_CENTER     = 2;

/** 1:1 decomp `MOVE_SPEED_NORMAL` = 16 frames per tile = walk speed.
 *  Our engine: speed 1 px/frame = 16 frames per metatile (= 16 px). */
const WALK_SPEED_PX_PER_FRAME = 1;

/** Sprite anim frames 1:1 decomp `object_event_anims.h`:
 *
 *  sAnim_FaceSouth: FRAME(0, 16)   // face = 0
 *  sAnim_FaceNorth: FRAME(1, 16)   // face = 1
 *  sAnim_FaceWest:  FRAME(2, 16)   // face = 2
 *  sAnim_FaceEast:  FRAME(2, 16, hFlip)  // face = 2 + flip
 *
 *  sAnim_GoSouth: FRAME(3,8) → FRAME(0,8) → FRAME(4,8) → FRAME(0,8)
 *  sAnim_GoNorth: FRAME(5,8) → FRAME(1,8) → FRAME(6,8) → FRAME(1,8)
 *  sAnim_GoWest:  FRAME(7,8) → FRAME(2,8) → FRAME(8,8) → FRAME(2,8)
 *  sAnim_GoEast:  same, with hFlip
 *
 *  PNG layout 9 frames:
 *    0=face_S, 1=face_N, 2=face_W,
 *    3=walk_S_a, 4=walk_S_b, 5=walk_N_a, 6=walk_N_b, 7=walk_W_a, 8=walk_W_b
 *
 *  Walk cycle: walk_a → face → walk_b → face (= NOT face first!).
 *  For a 16-frame step: walk (8 frames) → face (8 frames). */
const SPRITE_FRAMES = {
  [DIR_SOUTH]: { face: 0, walk1: 3, walk2: 4, hFlip: false },
  [DIR_NORTH]: { face: 1, walk1: 5, walk2: 6, hFlip: false },
  [DIR_WEST]:  { face: 2, walk1: 7, walk2: 8, hFlip: false },
  [DIR_EAST]:  { face: 2, walk1: 7, walk2: 8, hFlip: true },  // mirror west
} as const;

// ─── Player Avatar struct (= simplified gPlayerAvatar) ──────────────────────

interface PlayerAvatar {
  /** 1:1 decomp `gPlayerAvatar.flags` (= PLAYER_AVATAR_FLAG_* bitmask).
   *  Bit 0 = ON_FOOT, bit 1 = MACH_BIKE, bit 2 = ACRO_BIKE, bit 3 = SURFING,
   *  bit 4 = UNDERWATER, bit 5 = CONTROLLABLE, bit 6 = FORCED_MOVE, bit 7 = DASH. */
  flags: number;
  /** 1:1 decomp `gPlayerAvatar.transitionFlags`. Used during transitions
   *  between states (= e.g. surfing → walking transition). */
  transitionFlags: number;
  /** 1:1 decomp `gPlayerAvatar.objectEventId`. Index in gObjectEvents[] of the
   *  player ObjectEvent. Set at `InitPlayerAvatar` from the `SpawnSpecialObjectEvent`
   *  return value. Lets HideShowWarpArrow + ground effects + other decomp code
   *  read `gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior`
   *  etc. */
  objectEventId: number;
  /** 1:1 decomp `gPlayerAvatar.preventStep`. TRUE = block keypad input in
   *  PlayerStep (= used during scripted movements + warp transitions). */
  preventStep: boolean;
  /** 1:1 decomp gPlayerAvatar.runningState (NOT_MOVING / TURN_DIRECTION / MOVING). */
  runningState: number;
  /** 1:1 decomp gPlayerAvatar.tileTransitionState. */
  tileTransitionState: number;
  /** Frames remaining in the current step (= 0..15, decrements). 0 = no active step. */
  stepFramesLeft: number;
  /** Direction of the current step (used for cleanup). */
  stepDirection: number;
  /** Frames remaining in the current turn-in-place (= 8..0, decrements). 1:1 decomp
   *  `PlayerTurnInPlace` (= TURN_DIRECTION lasts 8 frames). Avoids a fast wiggle. */
  turnFramesLeft: number;
  /** 1:1 decomp `PlayerNotOnBikeCollide` → `WalkInPlaceSlow` (= 32 frames cycle).
   *  Slowed anim (sprite alternates walk_a/walk_b over 32 frames instead of 16) +
   *  no physical movement. SE_WALL_HIT played at each full cycle while the
   *  user holds the direction toward the wall. 0 = no collision in progress. */
  collideFramesLeft: number;
  /** 1:1 decomp `ObjectEventSetHeldMovement(MOVEMENT_ACTION_WALK_NORMAL_*)`
   *  used by Task_DoDoorWarp + Task_ExitDoor + Task_ExitNonAnimDoor to
   *  force the player to walk in a direction without keypad input.
   *
   *  Workflow: the scene sets forceMovement = DIR_X before the warp/exit task.
   *  PlayerStep (locked controls block) starts a step in this dir. Step done
   *  → forceMovement resets to DIR_NONE. The scene waits for forceMovement === DIR_NONE
   *  before moving on to the next step.
   *
   *  DIR_NONE (0) = no force. DIR_SOUTH/NORTH/etc. = force in this dir. */
  forceMovement: number;
  /** 1:1 decomp `ObjectEvent.currentElevation` (= bits 12-15 of the map block).
   *  Used by `IsElevationMismatchAt` to prevent the player from crossing
   *  from one elevation to another (= bridges). Set at map load via metatile bits
   *  + at step end via the target tile elevation. */
  currentElevation: number;
  /** Sprite ID in rt.gSprites. */
  spriteId: number;
  /** Walk anim: alternates walk1/walk2 on the next step. */
  walkAnimAlt: 0 | 1;
  /** Player gender ('MALE' = Brendan, 'FEMALE' = May). */
  gender: 'MALE' | 'FEMALE';
  /** 1:1 decomp `PLAYER_AVATAR_FLAG_DASH`. Set when the player runs via B held +
   *  FLAG_SYS_B_DASH set + IsRunningDisallowed=false (= field_player_avatar.c:641-647).
   *  Used by updateSpriteFrame (= dash anim) + step duration (= 8 frames instead of
   *  16) + movementSpeed (= 2× normal). */
  dashing: boolean;
  /** 1:1 decomp ledge jump anim (= MovementAction_Jump2_*). Frames count down
   *  from 32 → 0 (= JUMP_DISTANCE_FAR duration 32 frames). During this step, the sprite
   *  y2 offset follows the curve sJumpY_High[i/2] for the visual arc effect. */
  jumpFramesLeft: number;
  /** 1:1 decomp `gPlayerAvatar.acroBikeState`. 0=normal, 1=turning, 2=standing
   *  wheelie, 3=hopping wheelie. */
  acroBikeState: number;
  /** 1:1 decomp `gPlayerAvatar.newDirBackup`. Bike movement direction backup. */
  newDirBackup: number;
  /** 1:1 decomp `gPlayerAvatar.bikeFrameCounter`. */
  bikeFrameCounter: number;
  /** 1:1 decomp `gPlayerAvatar.bikeSpeed`. */
  bikeSpeed: number;
  /** 1:1 decomp `gPlayerAvatar.directionHistory`. Acro bike up/down/left/right
   *  history stored in each nibble of u32. */
  directionHistory: number;
  /** 1:1 decomp `gPlayerAvatar.abStartSelectHistory`. Same, but for A+B+Start+Select. */
  abStartSelectHistory: number;
  /** 1:1 decomp `gPlayerAvatar.dirTimerHistory[8]`. Acro bike timer history.
   *  Index 0 = active timer. Each update backs up [N] → [N+1]. */
  dirTimerHistory: number[];
  /** 1:1 decomp `gPlayerAvatar.abStartSelectTimerHistory[8]`. */
  abStartSelectTimerHistory: number[];
}

/** 1:1 decomp `EWRAM_DATA struct PlayerAvatar gPlayerAvatar` (global.fieldmap.h:374).
 *
 *  STRICT 1:1 NOTE — the decomp `struct PlayerAvatar` does NOT CONTAIN `x/y`
 *  (see global.fieldmap.h:342-362). In the decomp, the player position is
 *  stored in `gSaveBlock1Ptr->pos` (= Coords16, global.h:992) — a single source
 *  shared with `_camPos` (= field-camera.ts).
 *
 *  To preserve the existing TS call-sites (`gSaveBlock1Ptr.pos.x = ...`), `x` and
 *  `y` are implemented as getter/setter delegating to `gSaveBlock1Ptr.pos`.
 *  Eliminates the historic desync `cam.x ≠ player.x` user-flag 2026-05-22.
 *
 *  IMPORTANT: NEVER reassign `gSaveBlock1Ptr.pos = {...}` elsewhere, otherwise
 *  the `_camPos` alias (field-camera) becomes stale. Only mutate `.x` / `.y`. */
const _gPlayerAvatarBase = {
  flags: 0x21,  // 1:1 decomp PLAYER_AVATAR_FLAG_ON_FOOT (1<<0) | _CONTROLLABLE (1<<5)
  transitionFlags: 0,
  objectEventId: 0,  // 1:1 decomp: set at InitPlayerAvatar from the SpawnSpecialObjectEvent return value
  preventStep: false,
  runningState: NOT_MOVING,
  tileTransitionState: T_NOT_MOVING,
  stepFramesLeft: 0,
  stepDirection: DIR_NONE,
  turnFramesLeft: 0,
  collideFramesLeft: 0,
  forceMovement: DIR_NONE,
  currentElevation: 3,  // = neutral elevation (1:1 decomp default)
  spriteId: -1,
  walkAnimAlt: 0,
  gender: 'MALE' as 'MALE' | 'FEMALE',
  dashing: false,
  jumpFramesLeft: 0,
  acroBikeState: 0,
  newDirBackup: 0,
  bikeFrameCounter: 0,
  bikeSpeed: 0,
  directionHistory: 0,
  abStartSelectHistory: 0,
  dirTimerHistory: [0, 0, 0, 0, 0, 0, 0, 0],
  abStartSelectTimerHistory: [0, 0, 0, 0, 0, 0, 0, 0],
} as PlayerAvatar;

export const gPlayerAvatar: PlayerAvatar = _gPlayerAvatarBase;

/** 1:1 STRICT decomp `ClearPlayerAvatarInfo(void)` (field_player_avatar.c:1320-1323):
 *    memset(&gPlayerAvatar, 0, sizeof(struct PlayerAvatar));
 *
 *  FULL reset of the gPlayerAvatar fields. Called by SpawnObjectEventsOnReturnToField
 *  BEFORE re-spawning the NPCs (= 1:1 decomp event_object_movement.c:1719).
 *  The decomp re-inits gPlayerAvatar.objectEventId/spriteId via
 *  SetPlayerAvatarObjectEventIdAndObjectId in SpawnObjectEventOnReturnToField
 *  right after.
 *
 *  Our architecture: the player ObjectEvent slot 0 is preserved (= InitPlayerAvatar
 *  delegated to the ReturnToField scene call). So we call ClearPlayerAvatarInfo
 *  but SKIP the critical fields (objectEventId, spriteId) so we do not break
 *  our Phaser scene flow. */
export function ClearPlayerAvatarInfo(): void {
  // 1:1 decomp memset 0 — preserves the critical fields of our architecture.
  const savedObjectEventId = gPlayerAvatar.objectEventId;
  const savedSpriteId = gPlayerAvatar.spriteId;
  gPlayerAvatar.flags = 0;
  gPlayerAvatar.transitionFlags = 0;
  gPlayerAvatar.preventStep = false;
  gPlayerAvatar.runningState = NOT_MOVING;
  gPlayerAvatar.tileTransitionState = T_NOT_MOVING;
  gPlayerAvatar.stepFramesLeft = 0;
  gPlayerAvatar.stepDirection = DIR_NONE;
  gPlayerAvatar.turnFramesLeft = 0;
  gPlayerAvatar.collideFramesLeft = 0;
  gPlayerAvatar.forceMovement = DIR_NONE;
  gPlayerAvatar.currentElevation = 3;
  gPlayerAvatar.walkAnimAlt = 0;
  gPlayerAvatar.dashing = false;
  gPlayerAvatar.jumpFramesLeft = 0;
  gPlayerAvatar.acroBikeState = 0;
  gPlayerAvatar.newDirBackup = 0;
  gPlayerAvatar.bikeFrameCounter = 0;
  gPlayerAvatar.bikeSpeed = 0;
  gPlayerAvatar.directionHistory = 0;
  gPlayerAvatar.abStartSelectHistory = 0;
  gPlayerAvatar.dirTimerHistory = [0, 0, 0, 0, 0, 0, 0, 0];
  gPlayerAvatar.abStartSelectTimerHistory = [0, 0, 0, 0, 0, 0, 0, 0];
  // Preserve objectEventId/spriteId (= our architecture delegates re-init to InitPlayerAvatar).
  gPlayerAvatar.objectEventId = savedObjectEventId;
  gPlayerAvatar.spriteId = savedSpriteId;
}

// ─── 1:1 decomp helpers `field_player_avatar.c` ─────────────────────────────

/** 1:1 decomp `GetPlayerFacingDirection` (field_player_avatar.c:1165-1168):
 *    return gObjectEvents[gPlayerAvatar.objectEventId].facingDirection;
 *
 *  Our impl: reads from `gObjectEvents[playerSlot].facingDirection`, which is
 *  synced via `SyncPlayerObjectEvent` or at step start. If the player objectEvent
 *  is not yet initialised (= early boot), falls back to DIR_SOUTH (= safety; the decomp would
 *  hit undefined behaviour if objectEventId pointed to an inactive slot). */
export function GetPlayerFacingDirection(): number {
  const slot = gPlayerAvatar.objectEventId;
  const obj = gObjectEvents[slot];
  if (obj && obj.active && obj.isPlayer) return obj.facingDirection;
  return DIR_SOUTH;
}

/** 1:1 decomp `GetPlayerMovementDirection` (field_player_avatar.c:1170-1173):
 *    return gObjectEvents[gPlayerAvatar.objectEventId].movementDirection;
 *
 *  Differs from `GetPlayerFacingDirection`: movementDirection = the direction of
 *  the last movement action (= may differ from facing if facing is locked). */
export function GetPlayerMovementDirection(): number {
  const slot = gPlayerAvatar.objectEventId;
  const obj = gObjectEvents[slot];
  if (obj && obj.active && obj.isPlayer) return obj.movementDirection;
  return DIR_SOUTH;
}

/** 1:1 decomp `PlayerGetCopyableMovement` (field_player_avatar.c:939-942):
 *    return gObjectEvents[gPlayerAvatar.objectEventId].playerCopyableMovement;
 *
 *  Returns the COPY_MOVE_* set by `PlayerSetAnimId` (via PlayerSetCopyableMovement)
 *  for the player's last movement action. Indexes `gCopyPlayerMovementFuncs`
 *  so that the NPC MOVEMENT_TYPE_COPY_PLAYER* mirror the player's current step. */
export function PlayerGetCopyableMovement(): number {
  const slot = gPlayerAvatar.objectEventId;
  const obj = gObjectEvents[slot];
  if (obj && obj.active && obj.isPlayer) return obj.playerCopyableMovement;
  return 0;  // COPY_MOVE_NONE
}

/** 1:1 STRICT decomp `IsPlayerSurfingNorth` (field_player_avatar.c):
 *    if (GetPlayerMovementDirection() == DIR_NORTH && TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_SURFING))
 *        return TRUE;
 *    else
 *        return FALSE;
 *
 *  Gate for the HM Waterfall entry: you climb a waterfall only while surfing NORTH
 *  (facing the MB_WATERFALL tile). Used by `GetInteractedWaterScript`. */
export function IsPlayerSurfingNorth(): boolean {
  return GetPlayerMovementDirection() === DIR_NORTH
    && TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_SURFING) !== 0;
}

/** 1:1 decomp `PlayerGetElevation` (field_player_avatar.c:1175-1178).
 *
 *  Body decomp: `return gObjectEvents[gPlayerAvatar.objectEventId].previousElevation;`
 *
 *  Returns the PREVIOUS elevation (= before the current step). Used by
 *  `GetInFrontOfPlayerPosition` to decide whether the tile in front has the same elevation. */
export function PlayerGetElevation(): number {
  const slot = gPlayerAvatar.objectEventId;
  const obj = gObjectEvents[slot];
  if (obj && obj.active && obj.isPlayer) return obj.previousElevation;
  return gPlayerAvatar.currentElevation;
}

/** 1:1 decomp `PlayerGetDestCoords` (field_player_avatar.c:1124-1128).
 *
 *  Body decomp:
 *  ```c
 *  *x = gObjectEvents[gPlayerAvatar.objectEventId].currentCoords.x;
 *  *y = gObjectEvents[gPlayerAvatar.objectEventId].currentCoords.y;
 *  ```
 *
 *  Returns INTERNAL coords (= +MAP_OFFSET in the decomp). Post R3 refactor:
 *  our `currentCoordsX/Y` are also INTERNAL → the 1:1 strict path is identical. */
export function PlayerGetDestCoords(): { x: number; y: number } {
  const slot = gPlayerAvatar.objectEventId;
  const obj = gObjectEvents[slot];
  if (obj && obj.active && obj.isPlayer) {
    return { x: obj.currentCoordsX, y: obj.currentCoordsY };
  }
  // Fallback: pa.x/y LOGICAL → convert to INTERNAL.
  return { x: gSaveBlock1Ptr.pos.x + MAP_OFFSET, y: gSaveBlock1Ptr.pos.y + MAP_OFFSET };
}

/** 1:1 decomp `GetXYCoordsOneStepInFrontOfPlayer` (field_player_avatar.c:1117-1122):
 *    *x = gObjectEvents[gPlayerAvatar.objectEventId].currentCoords.x;
 *    *y = gObjectEvents[gPlayerAvatar.objectEventId].currentCoords.y;
 *    MoveCoords(GetPlayerFacingDirection(), x, y);
 *
 *  Returns the position 1 tile in front of the player (= in the direction of its facing).
 *  Used by `GetInFrontOfPlayerPosition` + `TryStartInteractionScript` for
 *  the A-button interact target. */
export function GetXYCoordsOneStepInFrontOfPlayer(): { x: number; y: number } {
  const pos = PlayerGetDestCoords();
  return MoveCoords(GetPlayerFacingDirection(), pos.x, pos.y);
}

/** 1:1 STRICT decomp `PartyHasMonWithSurf` (field_player_avatar.c:1280):
 *    if (!TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_SURFING))
 *        for (i = 0; i < PARTY_SIZE; i++) {
 *            if (GetMonData(&gPlayerParty[i], MON_DATA_SPECIES) == SPECIES_NONE) break;
 *            if (MonKnowsMove(&gPlayerParty[i], MOVE_SURF)) return TRUE;
 *        }
 *    return FALSE;
 *  Gate for the HM Surf entry (see GetInteractedWaterScript). */
export function PartyHasMonWithSurf(): boolean {
  if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING)) {
    for (let i = 0; i < 6; i++) {  // PARTY_SIZE
      if (!GetMonData(gPlayerParty[i], MON_DATA_SPECIES)) break;  // SPECIES_NONE = end of party
      if (MonKnowsMove(gPlayerParty[i], MOVE_SURF)) return true;
    }
  }
  return false;
}

/** 1:1 STRICT decomp `IsPlayerFacingSurfableFishableWater` (field_player_avatar.c:1305):
 *    p = &gObjectEvents[gPlayerAvatar.objectEventId]; x = p->currentCoords.x; y = p->currentCoords.y;
 *    MoveCoords(p->facingDirection, &x, &y);
 *    if (GetCollisionAtCoords(p, x, y, p->facingDirection) == COLLISION_ELEVATION_MISMATCH
 *     && PlayerGetElevation() == ELEVATION_DEFAULT
 *     && MetatileBehavior_IsSurfableFishableWater(MapGridGetMetatileBehaviorAt(x, y))) return TRUE;
 *    return FALSE; */
export function IsPlayerFacingSurfableFishableWater(): boolean {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  const { x, y } = MoveCoords(playerObjEvent.facingDirection, playerObjEvent.currentCoordsX, playerObjEvent.currentCoordsY);
  return _GetCollisionAtCoords(playerObjEvent, x, y, playerObjEvent.facingDirection) === COLLISION_ELEVATION_MISMATCH
    && PlayerGetElevation() === ELEVATION_DEFAULT
    && MetatileBehavior_IsSurfableFishableWater(MapGridGetMetatileBehaviorAt(x, y));
}

/** 1:1 STRICT decomp `GetPlayerAvatarSpriteId(void)` (field_player_avatar.c):
 *    return gPlayerAvatar.spriteId; */
export function GetPlayerAvatarSpriteId(): number {
  return gPlayerAvatar.spriteId;
}

// Dev hooks (A/B HM surf entry: the 2 gates of GetInteractedWaterScript).
(globalThis as Record<string, unknown>).__PartyHasMonWithSurf = PartyHasMonWithSurf;
(globalThis as Record<string, unknown>).__IsPlayerFacingSurfableFishableWater = IsPlayerFacingSurfableFishableWater;
(globalThis as Record<string, unknown>).__CanFish = () => CanFish();
// Read by the party menu (DisplayCantUseSurfMessage) without a static import (ESM anti-cycle).
(globalThis as Record<string, unknown>).__TestPlayerAvatarFlags = (f: number) => TestPlayerAvatarFlags(f);

/** 1:1 STRICT decomp `CanFish(void)` (item_use.c:236): can we fish where we are looking?
 *    GetXYCoordsOneStepInFrontOfPlayer(&x, &y); tileBehavior = MapGridGetMetatileBehaviorAt(x, y);
 *    if (IsWaterfall) return FALSE;
 *    if (UNDERWATER) return FALSE;
 *    if (!SURFING) { if (IsPlayerFacingSurfableFishableWater()) return TRUE; }
 *    else { if (IsSurfableWaterOrUnderwater && MapGridGetCollisionAt==0) return TRUE; if (IsBridgeOverWaterNoEdge) return TRUE; }
 *    return FALSE;
 *  Gate of `ItemUseOutOfBattle_Rod` (rod → StartFishing). */
export function CanFish(): boolean {
  const { x, y } = GetXYCoordsOneStepInFrontOfPlayer();
  const tileBehavior = MapGridGetMetatileBehaviorAt(x, y);
  if (MetatileBehavior_IsWaterfall(tileBehavior)) return false;
  if (gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_UNDERWATER) return false;
  if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING)) {
    if (IsPlayerFacingSurfableFishableWater()) return true;
  } else {
    if (MetatileBehavior_IsSurfableWaterOrUnderwater(tileBehavior) && MapGridGetCollisionAt(x, y) === 0) return true;
    if (MetatileBehavior_IsBridgeOverWaterNoEdge(tileBehavior)) return true;
  }
  return false;
}

// ─── OBJ VRAM allocation (= the player sprite occupies the first tiles) ──────────

/** Player sprite occupies OBJ tiles 0..143 (= 18 frames × 8 tiles).
 *  1:1 decomp `sPicTable_BrendanNormal[18]` (object_event_pic_tables.h:1):
 *    indices 0..8 = `gObjectEventPic_BrendanNormal` (= walking.png frames)
 *    indices 9..17 = `gObjectEventPic_BrendanRunning` (= running.png frames)
 *  Walking + running concatenated lets updateSpriteFrame use
 *  `frameIdx + (dashing ? 9 : 0)` as the offset = 1:1 sAnim_GoSouth vs sAnim_RunSouth
 *  point to the same SpriteFrameImage table.
 *
 *  Decomp uses dynamic spriteImageAlloc (= 8 VRAM tiles with a frame swap
 *  per-frame). Our impl preloads the 18 frames into VRAM (= 144 tiles) at boot
 *  to avoid the complexity of dynamic alloc. Functionally identical. */
const PLAYER_OBJ_TILE_START = 0;
const TILES_PER_FRAME = 8;  // 16x32 sprite = 2x4 tiles 4bpp
const NUM_WALK_FRAMES = 9;  // = 1:1 decomp gObjectEventPic_BrendanNormal frame count
const PLAYER_PALETTE_BANK = 0;

// ─── Async loader: sprite + palette ────────────────────────────────────────

/** Reorganises the PNG charData (= row-major by tile on an 18×4 grid) into an OBJ 1D
 *  layout (= 8 sequential tiles per sprite frame).
 *
 *  PNG layout: tiles 0..71 row-major (= row 0: tiles 0..17, row 1: tiles 18..35, etc.)
 *  Frame F (0..8) occupies PNG tile cols 2F, 2F+1 over 4 rows = 8 tiles:
 *    PNG tile indices: 2F, 2F+1, 18+2F, 19+2F, 36+2F, 37+2F, 54+2F, 55+2F
 *  OBJ 1D layout: frame F starts at OBJ tile (F*8). 8 sequential tiles. */
function pngTo1dObjLayout(pngCharData: Uint8Array, numFrames: number, pngWidthTiles: number): Uint8Array {
  const TILE_BYTES = 32;  // 4bpp 8x8
  const out = new Uint8Array(numFrames * TILES_PER_FRAME * TILE_BYTES);
  const FRAME_W_TILES = 2;
  const FRAME_H_TILES = 4;
  for (let f = 0; f < numFrames; f++) {
    for (let row = 0; row < FRAME_H_TILES; row++) {
      for (let col = 0; col < FRAME_W_TILES; col++) {
        // PNG tile index (row-major over 18 cols)
        const pngTileIdx = row * pngWidthTiles + (f * FRAME_W_TILES) + col;
        // OBJ 1D tile index within the frame
        const objTileIdx = f * TILES_PER_FRAME + row * FRAME_W_TILES + col;
        out.set(
          pngCharData.subarray(pngTileIdx * TILE_BYTES, (pngTileIdx + 1) * TILE_BYTES),
          objTileIdx * TILE_BYTES
        );
      }
    }
  }
  return out;
}

/** 1:1 decomp `InitPlayerAvatar(x, y, direction, gender)` (field_player_avatar.c:1364).
 *  Loads the walking.png sprite → OBJ VRAM, loads the palette → OBJ palette bank,
 *  creates the OAM sprite at the centre of the screen, inits the gPlayerAvatar struct.
 *
 *  @param mapX     Player position in map coord X (= 0-indexed)
 *  @param mapY     Player position in map coord Y
 *  @param direction Initial facing direction (DIR_*)
 *  @param gender   'MALE' = Brendan, 'FEMALE' = May
 *  @param rt       DecompRuntime (= for OAM allocation + palette)
 */
export async function InitPlayerAvatar(
  mapX: number, mapY: number, direction: number,
  gender: 'MALE' | 'FEMALE',
  rt: DecompRuntime,
): Promise<void> {
  // 1:1 decomp `InitPlayerAvatar` (field_player_avatar.c:1364-1394):
  // no write to `gSaveBlock1Ptr.pos.x/y/facing` (= these fields do NOT exist
  // in the decomp struct PlayerAvatar). The LOGICAL position is in
  // `gSaveBlock1Ptr->pos` (= updated by CameraMove + LoadSavedMapView).
  // The direction is set by `ObjectEventTurn(slot, direction)` post-spawn
  // (= decomp line 1386). Our `InitPlayerObjectEvent` below already sets
  // `slot.facingDirection = direction` at spawn (= 1:1 equivalent).
  gSaveBlock1Ptr.pos.x = mapX;
  gSaveBlock1Ptr.pos.y = mapY;
  gPlayerAvatar.runningState = NOT_MOVING;
  gPlayerAvatar.tileTransitionState = T_NOT_MOVING;
  // 1:1 decomp: `preventStep` is reset to FALSE at map-load by `ClearPlayerAvatarInfo`
  // (event_object_movement.c ResetObjectEvents). The port does not call ClearPlayerAvatarInfo
  // on inter-map warps → we reset it HERE, where InitPlayerAvatar already does the other
  // transient resets of ClearPlayerAvatarInfo (runningState/tileTransitionState/stepFramesLeft…).
  // Without this, a warp triggered while preventStep=TRUE (= HM Dive: DiveFieldEffect_Init sets it)
  // left the player FROZEN on arrival (ProcessPlayerFieldInput ran but PlayerStep
  // was blocked). Verified in-game: dive → underwater → surfacing, player movable again at both ends.
  gPlayerAvatar.preventStep = false;
  gPlayerAvatar.stepFramesLeft = 0;
  gPlayerAvatar.stepDirection = DIR_NONE;
  gPlayerAvatar.turnFramesLeft = 0;
  gPlayerAvatar.collideFramesLeft = 0;
  gPlayerAvatar.forceMovement = DIR_NONE;
  gPlayerAvatar.currentElevation = 3;  // reset to the neutral default elevation
  gPlayerAvatar.gender = gender;
  gPlayerAvatar.walkAnimAlt = 0;

  // 1:1 decomp `InitPlayerAvatar` (field_player_avatar.c:1382-1385):
  // ```c
  // objectEventId = SpawnSpecialObjectEvent(&playerObjEventTemplate);
  // objectEvent = &gObjectEvents[objectEventId];
  // objectEvent->isPlayer = TRUE;
  // ...
  // gPlayerAvatar.objectEventId = objectEventId;
  // ```
  // Our impl: reserves `gObjectEvents[PLAYER_OBJECT_EVENT_SLOT=0]` as the
  // fixed player slot. NPCs spawn (= via findIndex(!active)) naturally skip
  // this slot because `InitPlayerObjectEvent` sets `active=true`.
  //
  // This init MUST run before `SpawnObjectEventsOnMap` (= OverworldScene
  // l.836), otherwise NPCs spawn into slot 0 → overwrite the player.
  const playerGraphicsKey = gender === 'FEMALE' ? 'May' : 'Brendan';
  InitPlayerObjectEvent(mapX, mapY, direction, playerGraphicsKey);
  // 1:1 decomp `gPlayerAvatar.objectEventId = objectEventId` (= 0 here,
  // reserved slot). HideShowWarpArrow + other decomp helpers can now
  // read `gObjectEvents[gPlayerAvatar.objectEventId]` directly.
  gPlayerAvatar.objectEventId = PLAYER_OBJECT_EVENT_SLOT;

  // 1:1 decomp `sPicTable_BrendanNormal[18]`: load walking.png + running.png
  // in parallel, concatenate into a single VRAM block (= 18 frames). updateSpriteFrame
  // uses `frameIdx + (dashing ? 9 : 0)` as the offset.
  const name = gender === 'FEMALE' ? 'may' : 'brendan';
  const [walkingPng, runningPng] = await Promise.all([
    loadIndexedPngStrict(`/decomp/em/object_events/people/${name}/walking.png`, 4),
    loadIndexedPngStrict(`/decomp/em/object_events/people/${name}/running.png`, 4),
  ]);
  const walkingReordered = pngTo1dObjLayout(walkingPng.charData, NUM_WALK_FRAMES, walkingPng.widthTiles);
  const runningReordered = pngTo1dObjLayout(runningPng.charData, NUM_WALK_FRAMES, runningPng.widthTiles);
  // 1:1 decomp concatenation sPicTable[0..8 walking, 9..17 running].
  const combined = new Uint8Array(walkingReordered.length + runningReordered.length);
  combined.set(walkingReordered, 0);
  combined.set(runningReordered, walkingReordered.length);

  // 1:1 STRICT decomp pattern `ResetScreenForMapLoad` + `InitObjectEventsLocal`:
  //  1. ResetSpriteData (= clear all sprite sheets + tile alloc state)
  //  2. FreeAllSpritePalettes (= clear all OBJ palette tags)
  //  3. LoadSpriteSheet(player) + LoadSpritePalette(player) → allocates slot 0
  //  4. Set reserved counts to protect it
  //
  // CRITICAL: also clear the sSpriteTileAllocBitmap + sSpritePaletteTags arrays
  // (= 1:1 decomp EWRAM static storage). Without this, the AllocSpriteTiles bitmap scan
  // skips the previous "free" zone (= 0..143 if the bag had allocated) and allocates
  // the player at an offset ≠ 0 → OAM sprite tileId=0 reads the old bag sprite → BLACK.
  rt.freedSpriteTileRanges.length = 0;
  setReservedSpriteTileCount(0);
  setReservedSpritePaletteCount_helper(0);
  // 1:1 STRICT clear of the primary storage arrays + bitmap (= what the decomp ResetSpriteData
  // does via FreeSpriteTileRanges + AllocSpriteTiles(0) + FreeAllSpritePalettes).
  // DIRECT imports from sprite.ts (formerly `__sprite`) = primary arrays 1:1 decomp.
  sSpritePaletteTags.fill(0xFFFF);
  sSpriteTileRangeTags.fill(0xFFFF);
  sSpriteTileRanges.fill(0);
  sSpriteTileAllocBitmap.fill(0);
  // 1:1 decomp src/sprite.c:1486 LoadSpriteSheet: writes OBJ VRAM + tag marker.
  const tileStart = LoadSpriteSheet({
    data: combined, size: combined.length, tag: 'PLAYER_AVATAR_GFX',
  });
  if (tileStart !== PLAYER_OBJ_TILE_START) {
    console.error(`[InitPlayerAvatar] LoadSpriteSheet returned tileStart=${tileStart}, expected ${PLAYER_OBJ_TILE_START}`);
  }
  // 1:1 decomp src/sprite.c:1589 LoadSpritePalette: writes gPlttBufferUnfaded/Faded
  // + tag marker. walking + running share the same palette (= shared player).
  const palette = walkingPng.palette;
  void runningPng;  // identical palette
  const palSlot = LoadSpritePalette({ data: palette, tag: 'PLAYER_AVATAR_PAL' });
  if (palSlot !== PLAYER_PALETTE_BANK) {
    console.error(`[InitPlayerAvatar] LoadSpritePalette returned palSlot=${palSlot}, expected ${PLAYER_PALETTE_BANK}`);
  }
  // 1:1 STRICT decomp InitObjectEventPalettes: reserves the player zone (=
  // tiles + palette bank) so that the following UI menus allocate STRICTLY
  // after it. ResetSpriteData (= bag boot) resets these values to 0 → the bag overwrites them →
  // on close, loadAndInitMap → InitPlayerAvatar sets them again → full 1:1 cycle.
  setReservedSpriteTileCount(combined.length / 32);
  setReservedSpritePaletteCount_helper(palSlot + 1);
  // 1:1 decomp: do NOT flushTo inline here. The decomp `LoadSpritePalette` does not flush
  // either — it's `TransferPlttBuffer()` at the next VBlank that copies
  // gPlttBufferFaded → the PLTT register. Our auto-flushTo (decomp-runtime tickFixed)
  // does the same and respects `gPaletteFade.bufferTransferDisabled` → allows gating
  // the palette transfer during a warp load (= otherwise the player palette pushes the
  // NEW tileset colors into PaletteBanks → visible flash before fade-in).

  // Create OAM sprite at SCREEN CENTER. The visible player stays fixed at the centre
  // of the screen; the BG scroll gives the illusion of movement.
  //
  // ⚠️ cfg.x/y passed to CreateSpriteAtOam = sprite CENTER (= 1:1 decomp
  // sprite engine convention). syncSpritesToOam applies centerToCornerVec
  // (= -8, -16 for 16×32) every frame → final OAM x = center.x - 8,
  // OAM y = center.y - 16.
  //
  // 1:1 decomp convention: player drawn at view (7, 7) (= MAP_OFFSET, MAP_OFFSET).
  // BG_VOFS = sVerticalCameraPan + yPixelOffset + 8 = 32 + 0 + 8 = 40.
  // Player tile (= view row 7) world y = 7 * 16 = 112. Screen y = 112 - 40 = 72.
  // Sprite top at screen y = 72 (= matches the old convention's visible position).
  // Sprite center y = 72 + 16 = 88.
  const SCREEN_CENTER_X = 7 * 16 + 8;        // = 120 (view col 7 + mid-tile)
  const SCREEN_CENTER_Y = 6 * 16 + 16 - 40;  // = 72 (view row 7 top - BG_VOFS=40)
  const initialFrame = SPRITE_FRAMES[direction as keyof typeof SPRITE_FRAMES];

  const result = rt.CreateSpriteAtOam({
    tileId: PLAYER_OBJ_TILE_START + initialFrame.face * TILES_PER_FRAME,
    paletteBank: PLAYER_PALETTE_BANK,
    x: SCREEN_CENTER_X,
    y: SCREEN_CENTER_Y,
    shape: 2,    // tall
    size: 2,     // 16×32
    priority: 2, // between BG2 (priority 2) and BG3 (priority 3)
    paletteMode: 0,  // 4bpp
    affineMode: 0,
  });
  gPlayerAvatar.spriteId = result.spriteId;

  // ─── [M3] Unification of the player sprite ↔ object-event slot (true 1:1 decomp) ───
  // 1:1 decomp `InitPlayerAvatar` (field_player_avatar.c:1391):
  //   `gPlayerAvatar.spriteId = objectEvent->spriteId;`
  // = the player sprite IS the slot's sprite (gObjectEvents[objectEventId]). So we wire
  // `images`+`anims`+`usingSheet=FALSE` (= strict 1:1 flow CreateSprite/TrySetupObjectEventSprite)
  // and make the SLOT the owner (`slot.spriteId = gPlayerAvatar.spriteId`). From there:
  //   - `UpdateObjectEvents` positions the sprite (sprite.x=worldX) — like any NPC;
  //   - `tickSpriteAnims`→`AnimateSprite` animates via the MovementActions (held WalkNormal/PlayerRun/
  //     Jump2/WalkInPlace set by PlayerStep) + DMA frame→tiles 0-7;
  //   - the jump arc comes from `_DoJumpSpriteMovement` (sprite.y2), no more updateSpriteFrame.
  // The sprite keeps its preloaded VRAM (18 frames, tiles 0-143); AnimateSprite copies the
  // current frame into tiles 0-7 (tileBase=0) → oam.tileId stays 0. The VRAM/
  // palette reservation (bag/menu) is UNCHANGED.
  const playerImages = gender === 'FEMALE'
    ? build_sPicTable_MayNormal(walkingReordered, runningReordered)
    : build_sPicTable_BrendanNormal(walkingReordered, runningReordered);
  if (gPlayerAvatar.spriteId >= 0) {
    const sprite = rt.gSprites[gPlayerAvatar.spriteId];
    if (sprite) {
      // 1:1 decomp TrySetupObjectEventSprite : sprite->images = graphicsInfo->images ;
      // sprite->anims = template->anims ; usingSheet = FALSE.
      sprite.images = playerImages as unknown as typeof sprite.images;
      sprite.anims = sAnimTable_BrendanMayNormal as unknown as typeof sprite.anims;
      sprite.usingSheet = false;
      sprite.sheetTileStart = 0;
      sprite.tileBase = PLAYER_OBJ_TILE_START;
      // 1:1 decomp: centerToCornerVec from graphicsInfo (16×32 → -8,-16). Already set by
      // CreateSpriteAtOam (CalcCenterToCornerVec) but explicit for NPC parity.
      sprite.centerToCornerVecX = -(16 >> 1);
      sprite.centerToCornerVecY = -(32 >> 1);
      // 1:1 decomp event_object_movement.c:1470-1471 : StartSpriteAnim(GetFaceDirectionAnimNum).
      sprite.animNum = GetFaceDirectionAnimNum(direction);
      sprite.animBeginning = true;
      sprite.animEnded = false;
      sprite.animCmdIndex = 0;
      sprite.animDelayCounter = 0;
      sprite.animPaused = false;
      // oam.tileId = tileBase (= 0): AnimateSprite DMAs the current frame into tiles 0-7.
      rt.gba.oam[result.oamIndex].tileId = PLAYER_OBJ_TILE_START;
      // [M3 deviation] Snapshot of the NORMAL render state (reserved combined walking+running sheet)
      // so that `ObjectEventSetGraphicsId(player, NORMAL)` (= unmounting surf/bike/...) RESTORES the player
      // without reallocating (tiles 0..143 are reserved, never freed). 1:1 decomp: ObjectEventSetGraphicsId
      // repoints sprite->images to the gfx ROM table; here NORMAL = the combined sheet → repoint from this snapshot.
      _setPlayerNormalGfxSnapshot({
        graphicsId: GetPlayerAvatarGraphicsIdByStateIdAndGender(PLAYER_AVATAR_STATE_NORMAL, gender),
        images: sprite.images,
        anims: sprite.anims,
        palette: walkingPng.palette,
        tileBase: PLAYER_OBJ_TILE_START,
        shape: 2, size: 2,             // 16×32 (tall)
        priority: 2,
        centerToCornerVecX: -(16 >> 1),
        centerToCornerVecY: -(32 >> 1),
        y2: sprite.y2,
      });
    }
  }
  // 1:1 decomp `gPlayerAvatar.spriteId = objectEvent->spriteId` → here the slot OWNS the
  // sprite (reverse link). UpdateObjectEvents (skips if spriteId<0) now handles the player.
  gObjectEvents[gPlayerAvatar.objectEventId].spriteId = result.spriteId;

  // Set camera focus = player position. 1:1 decomp `gSaveBlock1Ptr->pos = (mapX, mapY)`
  // in LOGICAL coords. Player drawn at view (7, 7) (= MAP_OFFSET, MAP_OFFSET) with
  // BG_VOFS=40 (= sVerticalCameraPan=32 + 8) → visible window starts at metatile row 2.5,
  // player visible at row 4.5 (= centred). 1:1 decomp.
  SetCameraTopLeftCoords(mapX, mapY);

  // [M3-C2] Init player worldX/Y like an object event (1:1 decomp: the player
  // object event is placed by SetSpritePosToMapCoords at spawn, like any NPC).
  // The sprite then follows the camera via coordOffsetEnabled (updateSpriteFrame),
  // and worldX/Y advance by dx/dy on walk (movement system). NPC convention:
  // worldX = destX + 8 (half-tile), worldY = destY. At spawn (offX=0, fcX=0)
  // -> worldX=120, worldY=112 -> oam 112/56 = the same centred position.
  const playerSlot = gObjectEvents[gPlayerAvatar.objectEventId];
  if (playerSlot) {
    const sp = SetSpritePosToMapCoords(playerSlot.currentCoordsX, playerSlot.currentCoordsY);
    playerSlot.worldX = sp.x + 8;
    playerSlot.worldY = sp.y;
    // [M3-C3.2] Positions the SPRITE in world coords RIGHT AT spawn (1:1 decomp
    // event_object_movement.c:1850 `SetSpritePosToMapCoords(..., &sprite->x, &sprite->y)`),
    // BEFORE SetCameraToTrackPlayer creates the CameraObject. Without this, the sprite keeps
    // its creation y (= SCREEN_CENTER_Y=72, screen-anchored legacy) until the first
    // updateSpriteFrame, and CameraObject_Init aligns to this STALE value (72). When
    // updateSpriteFrame later corrects sprite.y=worldY (112), the CameraObject measures this
    // jump of +40 → the camera scrolls 40px → player 40px too high permanently
    // after each warp (bug oam.y=16 instead of 56). By setting sprite.x/y=worldX/Y here,
    // the CameraObject aligns to the right position from Init (delta=0, no lurch).
    const sprite = rt.gSprites[gPlayerAvatar.spriteId];
    if (sprite) {
      sprite.coordOffsetEnabled = true;
      sprite.x = playerSlot.worldX;
      sprite.y = playerSlot.worldY;
    }
  }
}

// ─── dirToCameraSpeed (helper HARNESS, ex-direction-coords) ──────────────────
// Engine adaptation (no decomp counterpart — the GBA scrolls via the BG regs):
// camera delta 1 px/frame for a direction. Consumed by PlayerStep +
// ExitTask walks. Moved here (sole consumer) during the mirror unification.
function dirToCameraSpeed(direction: number): { x: number; y: number } {
  return {
    x: DIR_TO_DX[direction] ?? 0,
    y: DIR_TO_DY[direction] ?? 0,
  };
}

// [M3] The player sprite render is UNIFIED with its object-event slot (see
// InitPlayerAvatar): position by UpdateObjectEvents, anim/tile by AnimateSprite
// (MovementActions), jump arc by _DoJumpSpriteMovement. The old manual render
// (updateSpriteFrame + GetHeldMovementVisual bridge + local sJumpY_High curve) is
// removed — the sprite animates like any NPC.

// [M3-C3.2c] The AdvancePlayerSpriteWorldPos bridge is REMOVED. Forced movement
// (door warp) now goes through a held WALK_NORMAL (PlayerStep forced path →
// ObjectEventSetHeldMovement, 1:1 decomp Task_ExitDoor/Task_DoDoorWarp) → worldX/Y
// advanced by _NpcTakeStep in TickObjectEventMovements → the CameraObject follows. No
// inline player movement or camera driver remains: worldX is the single source.

// ─── Collision check ────────────────────────────────────────────────────────

/** Alias for `MoveCoords` from the direction-coords module (= back-compat). */
const moveCoords = MoveCoords;

/** Collision constants, 1:1 decomp `enum Collision` (global.fieldmap.h:309-323).
 *  Strict 1:1 values — re-declared locally to avoid an ESM cycle with
 *  object-events (= player-avatar ↔ object-events import each other). */
const COLLISION_NONE                       = 0;
const COLLISION_IMPASSABLE                 = 2;
const COLLISION_ELEVATION_MISMATCH         = 3;
const COLLISION_OBJECT_EVENT               = 4;
const COLLISION_STOP_SURFING               = 5;
export const COLLISION_LEDGE_JUMP          = 6;
const COLLISION_PUSHED_BOULDER             = 7;
const COLLISION_ROTATING_GATE              = 8;
const COLLISION_WHEELIE_HOP                = 9;
const COLLISION_ISOLATED_VERTICAL_RAIL     = 10;
const COLLISION_ISOLATED_HORIZONTAL_RAIL   = 11;
const COLLISION_VERTICAL_RAIL              = 12;
const COLLISION_HORIZONTAL_RAIL            = 13;

/** 1:1 decomp `PLAYER_AVATAR_FLAG_*` (global.fieldmap.h:288-295). Bitmask of the
 *  player state, read/written by the movement state machine (npc_clear_strange_bits clears
 *  DASH at the start of each step, PlayerNotOnBikeMoving sets DASH, etc.).
 *  DEFINED in include/global.fieldmap.ts (their 1:1 home = the header, a leaf module
 *  for anti-TDZ — the boot crashed: overworld.ts:1397 consumes ON_FOOT at
 *  top level during the ESM cycle overworld⇄field_player_avatar). Compat re-export. */
import {
  PLAYER_AVATAR_FLAG_ON_FOOT, PLAYER_AVATAR_FLAG_MACH_BIKE, PLAYER_AVATAR_FLAG_ACRO_BIKE,
  PLAYER_AVATAR_FLAG_SURFING, PLAYER_AVATAR_FLAG_UNDERWATER, PLAYER_AVATAR_FLAG_CONTROLLABLE,
  PLAYER_AVATAR_FLAG_FORCED_MOVE, PLAYER_AVATAR_FLAG_DASH,
} from '../include/global.fieldmap';
export {
  PLAYER_AVATAR_FLAG_ON_FOOT, PLAYER_AVATAR_FLAG_MACH_BIKE, PLAYER_AVATAR_FLAG_ACRO_BIKE,
  PLAYER_AVATAR_FLAG_SURFING, PLAYER_AVATAR_FLAG_UNDERWATER,
  PLAYER_AVATAR_FLAG_FORCED_MOVE, PLAYER_AVATAR_FLAG_DASH,
};

/** 1:1 decomp `enum` (bike.h:21-24). `PLAYER_SPEED_FASTEST = 4` (STANDING=0, NORMAL=1,
 *  FAST=2, FASTER=3, FASTEST=4). Read by `ForcedMovement_MuddySlope`: on foot GetPlayerSpeed
 *  returns NORMAL(1) < FASTEST(4) → slides; only the mach bike at full speed reaches FASTEST. */
const PLAYER_SPEED_FASTEST = 4;

// 1:1 decomp `OBJ_EVENT_GFX_PUSHABLE_BOULDER = 87` (include/constants/event_objects.h:99).
// Moved to an import from decomp-data event_objects-data.ts (cleanup B7).

// 1:1 decomp `NUM_ACRO_BIKE_COLLISIONS = 5` (field_player_avatar.c:34).
// Moved to an import from decomp-data field_player_avatar-data.ts (cleanup B7).

/** 1:1 decomp `sAcroBikeTrickMetatiles[NUM_ACRO_BIKE_COLLISIONS]`
 *  (field_player_avatar.c:197-204). Functions applied to the metatileBehavior
 *  to detect the Acro Bike trick tiles (= bumpy slope + rails). */
const sAcroBikeTrickMetatiles: Array<(mb: number) => boolean> = [
  MetatileBehavior_IsBumpySlope,
  MetatileBehavior_IsIsolatedVerticalRail,
  MetatileBehavior_IsIsolatedHorizontalRail,
  MetatileBehavior_IsVerticalRail,
  MetatileBehavior_IsHorizontalRail,
];

/** 1:1 decomp `sAcroBikeTrickCollisionTypes[NUM_ACRO_BIKE_COLLISIONS]`
 *  (field_player_avatar.c:206-212). Collision codes matching the tables
 *  metatiles above. Used by `CheckAcroBikeCollision` to override the
 *  collision returned by GetCollisionAtCoords. */
const sAcroBikeTrickCollisionTypes: number[] = [
  COLLISION_WHEELIE_HOP,
  COLLISION_ISOLATED_VERTICAL_RAIL,
  COLLISION_ISOLATED_HORIZONTAL_RAIL,
  COLLISION_VERTICAL_RAIL,
  COLLISION_HORIZONTAL_RAIL,
];

// ─── 1:1 decomp `field_player_avatar.c` /* Surf */ — dismount from surf (StopSurfing) ─────────
// Triggered by `CanStopSurfing` (ELEVATION_MISMATCH collision facing land, while surfing):
// the player JUMPS off the blob (special jump) onto land → gfx swap SURFING→NORMAL → the blob disappears.
// `BOB_JUST_MON` = the blob now only bobs the Pokémon (the player detaches from it).

/** 1:1 decomp `BOB_JUST_MON` (field_effect_helpers.c — enum sBobbingState). Local const (the source
 *  module does not export it; ESM cycle → we do not import the value, only the function at runtime). */
const BOB_JUST_MON = 2;

/** 1:1 STRICT decomp `CreateStopSurfingTask(u8 direction)` (field_player_avatar.c:1630):
 *    LockPlayerFieldControls(); Overworld_ClearSavedMusic(); Overworld_ChangeMusicToDefault();
 *    gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_SURFING; gPlayerAvatar.flags |= PLAYER_AVATAR_FLAG_ON_FOOT;
 *    gPlayerAvatar.preventStep = TRUE; taskId = CreateTask(Task_StopSurfingInit, 0xFF);
 *    gTasks[taskId].data[0] = direction; Task_StopSurfingInit(taskId);
 *  We DRIVE the existing playback (no change to the sound engine). */
function CreateStopSurfingTask(direction: number): void {
  LockPlayerFieldControls();
  // 1:1 decomp field_player_avatar.c:1635-1636: Overworld_ClearSavedMusic() +
  // Overworld_ChangeMusicToDefault() → unconditionally falls back to the map's music
  // (GetCurrLocationDefaultMusic), IGNORING the SURFING flag (still set at this point).
  // ⚠️ DO NOT put Overworld_PlaySpecialMapMusic back here: the SURFING flag is only cleared on the
  // next line, so PlaySpecialMapMusic would re-select MUS_SURF → the surf music persists.
  Overworld_ClearSavedMusic();
  Overworld_ChangeMusicToDefault();
  gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_SURFING;
  gPlayerAvatar.flags |= PLAYER_AVATAR_FLAG_ON_FOOT;
  gPlayerAvatar.preventStep = true;
  const taskId = CreateTask(Task_StopSurfingInit, 0xFF);
  const task = GetTask(taskId);
  if (!task) return;
  task.data[0] = direction;
  Task_StopSurfingInit(task);  // 1:1 synchronous immediate call
}

/** 1:1 STRICT decomp `Task_StopSurfingInit(u8 taskId)` (field_player_avatar.c:1645): waits for the end
 *  of any overriding movement, sets the blob to BOB_JUST_MON, launches the player's JUMP off the blob
 *  (special jump in `direction`), then switches to `Task_WaitStopSurfing`. */
function Task_StopSurfingInit(task: DecompTask): void {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (ObjectEventIsMovementOverridden(playerObjEvent)) {
    if (!ObjectEventClearHeldMovementIfFinished(playerObjEvent))
      return;
  }
  SetSurfBlob_BobState(getRuntime(), playerObjEvent.fieldEffectSpriteId, BOB_JUST_MON);
  ObjectEventSetHeldMovement(playerObjEvent, GetJumpSpecialMovementAction(task.data[0] & 0xFF));
  task.func = Task_WaitStopSurfing;
}

/** 1:1 STRICT decomp `Task_WaitStopSurfing(u8 taskId)` (field_player_avatar.c:1659): when the jump
 *  is finished → gfx swap to NORMAL (restores the reserved combined sheet), sets the face direction,
 *  preventStep=FALSE, unlocks, DESTROYS the blob's sprite, and (BUGFIX) re-arms the ground effects. */
function Task_WaitStopSurfing(task: DecompTask): void {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (ObjectEventClearHeldMovementIfFinished(playerObjEvent)) {
    ObjectEventSetGraphicsId(playerObjEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_NORMAL));
    ObjectEventSetHeldMovement(playerObjEvent, GetFaceDirectionMovementAction(playerObjEvent.facingDirection));
    gPlayerAvatar.preventStep = false;
    UnlockPlayerFieldControls();
    DestroySprite(playerObjEvent.fieldEffectSpriteId);
    // #ifdef BUGFIX: without this, walking in grass after surfing, the player appears ABOVE
    // the grass instead of IN it → we re-arm triggerGroundEffectsOnMove.
    playerObjEvent.triggerGroundEffectsOnMove = true;
    DestroyTask(task.taskId);
  }
}

// Dev hook (A/B surf dismount: force-triggers from the console after a forced mount).
(globalThis as Record<string, unknown>).__CreateStopSurfingTask = CreateStopSurfingTask;

// Bike dev hooks (A/B: mount/dismount from the console). 'mach' (default) | 'acro'.
(globalThis as Record<string, unknown>).__GetOnOffBike = async (kind: string = 'mach') => {
  const flag = kind === 'acro' ? PLAYER_AVATAR_FLAG_ACRO_BIKE : PLAYER_AVATAR_FLAG_MACH_BIKE;
  const state = kind === 'acro' ? PLAYER_AVATAR_STATE_ACRO_BIKE : PLAYER_AVATAR_STATE_MACH_BIKE;
  // preloads the bike gfx before the swap (keystone), only at MOUNT (dismount restores NORMAL).
  if (!(gPlayerAvatar.flags & (PLAYER_AVATAR_FLAG_MACH_BIKE | PLAYER_AVATAR_FLAG_ACRO_BIKE)))
    await PreloadObjectEventGraphics(GetPlayerAvatarGraphicsIdByStateId(state));
  GetOnOffBike(flag);
  return 'flags=0x' + gPlayerAvatar.flags.toString(16) + ' bikeSpeed=' + gPlayerAvatar.bikeSpeed
    + ' bikeFrameCounter=' + gPlayerAvatar.bikeFrameCounter + ' acroState=' + gPlayerAvatar.acroBikeState;
};

// ─── 1:1 decomp `field_player_avatar.c` /* Strength */ — boulder pushing (HM Strength) ──
// tState = data[0], tBoulderObjId = data[1], tDirection = data[2].
// Triggered by `TryPushBoulder` (OBJECT_EVENT collision on an OBJ_EVENT_GFX_PUSHABLE_BOULDER
// with FLAG_SYS_USE_STRENGTH) → the player walks in place while the boulder slides one
// tile (held WalkSlow) + a dust cloud (FLDEFF_DUST).

/** 1:1 STRICT decomp `PushBoulder_Start` (field_player_avatar.c:1473). Lock + preventStep. */
function PushBoulder_Start(task: DecompTask, _player: ObjectEvent, _boulder: ObjectEvent): boolean {
  LockPlayerFieldControls();
  gPlayerAvatar.preventStep = true;
  task.data[0]++;  // tState++
  return false;
}

/** 1:1 STRICT decomp `PushBoulder_Move` (field_player_avatar.c:1481). When the player AND the boulder
 *  stop moving: sets the player's held (WalkInPlaceNormal) + the boulder's (WalkSlow), launches
 *  FLDEFF_DUST on the boulder. (PlaySE(SE_M_STRENGTH) = audio → skip.) */
function PushBoulder_Move(task: DecompTask, player: ObjectEvent, boulder: ObjectEvent): boolean {
  if (ObjectEventIsHeldMovementActive(player))
    ObjectEventClearHeldMovementIfFinished(player);
  if (ObjectEventIsHeldMovementActive(boulder))
    ObjectEventClearHeldMovementIfFinished(boulder);

  if (!ObjectEventIsMovementOverridden(player)
   && !ObjectEventIsMovementOverridden(boulder)) {
    ObjectEventClearHeldMovementIfFinished(player);
    ObjectEventClearHeldMovementIfFinished(boulder);
    ObjectEventSetHeldMovement(player, GetWalkInPlaceNormalMovementAction(task.data[2] & 0xFF));
    ObjectEventSetHeldMovement(boulder, GetWalkSlowMovementAction(task.data[2] & 0xFF));
    // 1:1 decomp: FLDEFF_DUST on the boulder (args INTERNAL = currentCoords + elevation + priority OAM).
    const rt = getRuntime();
    const bSprite = boulder.spriteId >= 0 ? rt.gSprites[boulder.spriteId] : null;
    const priority = bSprite && bSprite.oamIndex >= 0 ? (rt.gba.oam[bSprite.oamIndex].priority ?? 2) : 2;
    gFieldEffectArguments[0] = boulder.currentCoordsX;
    gFieldEffectArguments[1] = boulder.currentCoordsY;
    gFieldEffectArguments[2] = boulder.previousElevation;
    gFieldEffectArguments[3] = priority;
    FieldEffectStart(FLDEFF_DUST);
    // PlaySE(SE_M_STRENGTH) — audio (skip, strict 1:1: we do not touch the sound).
    task.data[0]++;  // tState++
  }
  return false;
}

/** 1:1 STRICT decomp `PushBoulder_End` (field_player_avatar.c:1507). When both helds are
 *  finished: clear, preventStep=FALSE, unlock, destroy the task. */
function PushBoulder_End(task: DecompTask, player: ObjectEvent, boulder: ObjectEvent): boolean {
  void task;
  if (ObjectEventCheckHeldMovementStatus(player)
   && ObjectEventCheckHeldMovementStatus(boulder)) {
    ObjectEventClearHeldMovementIfFinished(player);
    ObjectEventClearHeldMovementIfFinished(boulder);
    gPlayerAvatar.preventStep = false;
    UnlockPlayerFieldControls();
    DestroyTask(FindTaskIdByFunc(Task_PushBoulder));
  }
  return false;
}

/** 1:1 STRICT decomp `sPushBoulderFuncs[]` (field_player_avatar.c:302). */
const sPushBoulderFuncs: ReadonlyArray<(task: DecompTask, player: ObjectEvent, boulder: ObjectEvent) => boolean> = [
  PushBoulder_Start,
  PushBoulder_Move,
  PushBoulder_End,
];

/** 1:1 STRICT decomp `Task_PushBoulder` (field_player_avatar.c:1465):
 *    while (sPushBoulderFuncs[tState](&task, &player, &boulder));
 *  Ticked every frame by the runtime; loops the step funcs while they return TRUE
 *  (here all return FALSE → 1 step/frame). */
function Task_PushBoulder(task: DecompTask): void {
  const player = gObjectEvents[gPlayerAvatar.objectEventId];
  const boulder = gObjectEvents[task.data[1]];  // tBoulderObjId
  while (sPushBoulderFuncs[task.data[0]](task, player, boulder));
}

/** 1:1 STRICT decomp `StartStrengthAnim(u8 objectEventId, u8 direction)` (field_player_avatar.c:1456):
 *    taskId = CreateTask(Task_PushBoulder, 0xFF); gTasks[taskId].data[1]=objId; data[2]=dir;
 *    Task_PushBoulder(taskId);  // 1st synchronous call (state 0 = PushBoulder_Start) */
function StartStrengthAnim(objectEventId: number, direction: number): void {
  const taskId = CreateTask(Task_PushBoulder, 0xFF);
  const task = GetTask(taskId);
  if (!task) return;
  task.data[1] = objectEventId;  // tBoulderObjId
  task.data[2] = direction;      // tDirection
  Task_PushBoulder(task);        // 1:1 synchronous immediate call
}

/** 1:1 decomp `IncrementGameStat(u8 index)` (overworld.c:433-445).
 *
 *  ```c
 *  if (index < NUM_USED_GAME_STATS) {
 *      u32 statVal = GetGameStat(index);
 *      if (statVal < 0xFFFFFF) statVal++;
 *      else statVal = 0xFFFFFF;
 *      SetGameStat(index, statVal);
 *  }
 *  ```
 *
 *  NUM_USED_GAME_STATS = 52 (= game_stat.h:57). gSaveBlock1Ptr.gameStats[]
 *  is XOR'd with gSaveBlock2Ptr.encryptionKey (= save protection).
 *  Cap 0xFFFFFF (16M) because the counter is 24-bit in the save format.
 *  ⚠️ 1:1 DEBT (placement): IncrementGameStat/GetGameStat/SetGameStat live in the
 *  decomp in overworld.c (≈l.433-459) → to be relocated into game/overworld.ts.
 *  DEFERRED: an importer is field_weather_effect.ts (UpdateRainCounter), a file
 *  that must NOT be committed → relocating would break the committed build until we have
 *  handled that file. Exported here (temporary home) in the meantime. */
export function IncrementGameStat(index: number): void {
  if (index < NUM_USED_GAME_STATS) {
    let statVal = GetGameStat(index);
    if (statVal < 0xFFFFFF) statVal++;
    else statVal = 0xFFFFFF;
    SetGameStat(index, statVal);
  }
}

/** 1:1 decomp `GetGameStat(u8 index)` (overworld.c:447-453). */
export function GetGameStat(index: number): number {
  if (index >= NUM_USED_GAME_STATS) return 0;
  const stats = (gSaveBlock1Ptr.gameStats as number[]) || [];
  const key = (gSaveBlock2Ptr.encryptionKey as number) | 0;
  return (stats[index] | 0) ^ key;
}

/** 1:1 decomp `SetGameStat(u8 index, u32 value)` (overworld.c:455-459). */
export function SetGameStat(index: number, value: number): void {
  if (index < NUM_USED_GAME_STATS) {
    const stats = (gSaveBlock1Ptr.gameStats as number[]) || [];
    const key = (gSaveBlock2Ptr.encryptionKey as number) | 0;
    stats[index] = (value | 0) ^ key;
  }
}

/** 1:1 decomp `void ResetGameStats(void)` (overworld.c:425-431): the 64 stats
 *  to zero (new-game seeding). Same placement debt as Get/SetGameStat above
 *  (decomp = overworld.c). NUM_GAME_STATS = 64 (constants/game_stat.h:58). */
export function ResetGameStats(): void {
  for (let i = 0; i < NUM_GAME_STATS; i++) SetGameStat(i, 0);
}

// ─── 1:1 decomp `CheckForObjectEventCollision` subsystems ──────────────────

/** 1:1 decomp `CanStopSurfing(s16 x, s16 y, u8 direction)`
 *  (field_player_avatar.c:712-725).
 *
 *  ```c
 *  if ((gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING)
 *      && MapGridGetElevationAt(x, y) == ELEVATION_DEFAULT
 *      && GetObjectEventIdByPosition(x, y, ELEVATION_DEFAULT) == OBJECT_EVENTS_COUNT)
 *  {
 *      CreateStopSurfingTask(direction);
 *      return TRUE;
 *  }
 *  return FALSE;
 *  ```
 *
 *  If the player is surfing + the target tile is land (ELEVATION_DEFAULT=3) + no NPC on it
 *  → start the surf-exit task. Return TRUE to signal the override COLLISION_ELEVATION
 *  _MISMATCH → COLLISION_STOP_SURFING. */
function CanStopSurfing(x: number, y: number, direction: number): boolean {
  if ((gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING)
      && MapGridGetElevationAt(x, y) === ELEVATION_DEFAULT
      && GetObjectEventIdByPosition(x, y, ELEVATION_DEFAULT) === OBJECT_EVENTS_COUNT) {
    CreateStopSurfingTask(direction);
    return true;
  }
  return false;
}

/** 1:1 decomp `TryPushBoulder(s16 x, s16 y, u8 direction)`
 *  (field_player_avatar.c:735-755).
 *
 *  ```c
 *  if (FlagGet(FLAG_SYS_USE_STRENGTH)) {
 *      u8 objectEventId = GetObjectEventIdByXY(x, y);
 *      if (objectEventId != OBJECT_EVENTS_COUNT
 *          && gObjectEvents[objectEventId].graphicsId == OBJ_EVENT_GFX_PUSHABLE_BOULDER) {
 *          // compute target = boulder pos + direction.
 *          MoveCoords(direction, &x, &y);
 *          if (GetCollisionAtCoords(boulderObj, x, y, direction) == COLLISION_NONE
 *              && !MetatileBehavior_IsNonAnimDoor(MapGridGetMetatileBehaviorAt(x, y))) {
 *              StartStrengthAnim(objectEventId, direction);
 *              return TRUE;
 *          }
 *      }
 *  }
 *  return FALSE;
 *  ```
 *
 *  If the player has used HM Strength + the target tile is a boulder + the boulder can move
 *  in the direction → start the push anim. Return TRUE to override
 *  COLLISION_OBJECT_EVENT → COLLISION_PUSHED_BOULDER.
 *
 *  x, y = INTERNAL coords (= +MAP_OFFSET already). */
function TryPushBoulder(x: number, y: number, direction: number): boolean {
  if (FlagGet('FLAG_SYS_USE_STRENGTH')) {
    const objectEventId = GetObjectEventIdByXY(x, y);
    // 1:1 decomp `gObjectEvents[objectEventId].graphicsId == OBJ_EVENT_GFX_PUSHABLE_BOULDER`.
    // Our port stores an NPC's `graphicsId` as the NAME of the decomp constant (= graphicsIdRaw
    // of the template), not the numeric u8 → we compare by name (same convention as the check
    // `=== 'OBJ_EVENT_GFX_BERRY_TREE'` elsewhere). The old `String(87)` comparison was a
    // latent bug (never reached because StartStrengthAnim was stubbed).
    if (objectEventId !== OBJECT_EVENTS_COUNT
        && gObjectEvents[objectEventId].graphicsId === 'OBJ_EVENT_GFX_PUSHABLE_BOULDER') {
      void OBJ_EVENT_GFX_PUSHABLE_BOULDER;  // (numeric constant = doc of the decomp identity)
      // 1:1 decomp: boulder pos + direction = new target.
      const bx = gObjectEvents[objectEventId].currentCoordsX;
      const by = gObjectEvents[objectEventId].currentCoordsY;
      const { x: newX, y: newY } = moveCoords(direction, bx, by);
      if (_GetCollisionAtCoords(gObjectEvents[objectEventId], newX, newY, direction) === COLLISION_NONE
          && !MetatileBehavior_IsNonAnimDoor(MapGridGetMetatileBehaviorAt(newX, newY))) {
        StartStrengthAnim(objectEventId, direction);
        return true;
      }
    }
  }
  return false;
}

/** 1:1 decomp `CheckAcroBikeCollision(s16 x, s16 y, u8 metatileBehavior, u8 *collision)`
 *  (field_player_avatar.c:757-769).
 *
 *  ```c
 *  for (i = 0; i < NUM_ACRO_BIKE_COLLISIONS; i++) {
 *      if (sAcroBikeTrickMetatiles[i](metatileBehavior)) {
 *          *collision = sAcroBikeTrickCollisionTypes[i];
 *          return;
 *      }
 *  }
 *  ```
 *
 *  If the target tile is an Acro Bike trick (bumpy slope / rail), override the
 *  collision with COLLISION_WHEELIE_HOP / VERTICAL_RAIL / etc. Otherwise no-op.
 *
 *  C-pattern `u8 *collision` modified in-place → TS returns the new collision
 *  (= the caller assigns `collision = CheckAcroBikeCollision(...)`). */
function CheckAcroBikeCollision(
  _x: number, _y: number, metatileBehavior: number, collision: number,
): number {
  for (let i = 0; i < NUM_ACRO_BIKE_COLLISIONS; i++) {
    if (sAcroBikeTrickMetatiles[i](metatileBehavior)) {
      return sAcroBikeTrickCollisionTypes[i];
    }
  }
  return collision;
}

// ─── 1:1 decomp `CheckForObjectEventCollision` (main dispatcher) ───────────

/** 1:1 decomp `CheckForObjectEventCollision(struct ObjectEvent *objectEvent, s16 x, s16 y, u8 direction, u8 metatileBehavior)`
 *  (field_player_avatar.c:676-697).
 *
 *  ```c
 *  u8 collision = GetCollisionAtCoords(objectEvent, x, y, direction);
 *  if (collision == COLLISION_ELEVATION_MISMATCH && CanStopSurfing(x, y, direction))
 *      return COLLISION_STOP_SURFING;
 *  if (ShouldJumpLedge(x, y, direction)) {
 *      IncrementGameStat(GAME_STAT_JUMPED_DOWN_LEDGES);
 *      return COLLISION_LEDGE_JUMP;
 *  }
 *  if (collision == COLLISION_OBJECT_EVENT && TryPushBoulder(x, y, direction))
 *      return COLLISION_PUSHED_BOULDER;
 *  if (collision == COLLISION_NONE) {
 *      if (CheckForRotatingGatePuzzleCollision(direction, x, y))
 *          return COLLISION_ROTATING_GATE;
 *      CheckAcroBikeCollision(x, y, metatileBehavior, &collision);
 *  }
 *  return collision;
 *  ```
 *
 *  ShouldJumpLedge uses our ported helper, which takes `targetBehavior` instead of
 *  `(x, y, direction)`. Functionally equivalent to the decomp override.
 *
 *  x, y = INTERNAL coords (= +MAP_OFFSET already). */
export function CheckForObjectEventCollision(
  objectEvent: Parameters<typeof _GetCollisionAtCoords>[0],
  x: number, y: number, direction: number, metatileBehavior: number,
): number {
  let collision = _GetCollisionAtCoords(objectEvent, x, y, direction);
  if (collision === COLLISION_ELEVATION_MISMATCH && CanStopSurfing(x, y, direction))
    return COLLISION_STOP_SURFING;
  if (ShouldJumpLedge(metatileBehavior, direction)) {
    IncrementGameStat(GAME_STAT_JUMPED_DOWN_LEDGES);
    return COLLISION_LEDGE_JUMP;
  }
  if (collision === COLLISION_OBJECT_EVENT && TryPushBoulder(x, y, direction))
    return COLLISION_PUSHED_BOULDER;
  if (collision === COLLISION_NONE) {
    if (CheckForRotatingGatePuzzleCollision(direction, x, y))
      return COLLISION_ROTATING_GATE;
    collision = CheckAcroBikeCollision(x, y, metatileBehavior, collision);
  }
  return collision;
}

/** 1:1 decomp `CheckForObjectEventStaticCollision(struct ObjectEvent *objectEvent, s16 x, s16 y, u8 direction, u8 metatileBehavior)`
 *  (field_player_avatar.c:699-710). "static" variant: no side-effects
 *  (= no StartStrengthAnim, no CreateStopSurfingTask). Used by the
 *  trainer line-of-sight check. */
export function CheckForObjectEventStaticCollision(
  objectEvent: Parameters<typeof _GetCollisionAtCoords>[0],
  x: number, y: number, direction: number, metatileBehavior: number,
): number {
  let collision = _GetCollisionAtCoords(objectEvent, x, y, direction);
  if (collision === COLLISION_NONE) {
    if (CheckForRotatingGatePuzzleCollisionWithoutAnimation(direction, x, y))
      return COLLISION_ROTATING_GATE;
    collision = CheckAcroBikeCollision(x, y, metatileBehavior, collision);
  }
  return collision;
}

/** 1:1 decomp `CheckForPlayerAvatarCollision(u8 direction)`
 *  (field_player_avatar.c:654-663).
 *
 *  ```c
 *  s16 x, y;
 *  struct ObjectEvent *playerObjEvent = &gObjectEvents[gPlayerAvatar.objectEventId];
 *  x = playerObjEvent->currentCoords.x;
 *  y = playerObjEvent->currentCoords.y;
 *  MoveCoords(direction, &x, &y);
 *  return CheckForObjectEventCollision(playerObjEvent, x, y, direction,
 *                                       MapGridGetMetatileBehaviorAt(x, y));
 *  ```
 *
 *  After the R3 refactor: `gObjectEvents[playerSlot].currentCoords` is INTERNAL
 *  (= +MAP_OFFSET, 1:1 decomp). Passed directly to GetCollisionAtCoords + helpers.
 *  Inline fallback if slot 0 is not initialised: uses pa.x/y (LOGICAL) → convert. */
export function CheckForPlayerAvatarCollision(direction: number): number {
  // Dev-only noclip (= the dev menu's " key toggles it; cf. DebugOverlayScene) — hook NOT in the decomp.
  // Bypasses all checks → the player walks through walls/NPCs/ledges/elevation. Placed here
  // (and not in a wrapper) because `PlayerNotOnBikeMoving` calls `CheckForPlayerAvatarCollision`
  // directly (1:1 decomp). Does NOT affect the "static" variant (the bump does not exist in noclip).
  if ((globalThis as unknown as { __devNoclip?: boolean }).__devNoclip) {
    return COLLISION_NONE;
  }
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  const useSlot = playerObjEvent && playerObjEvent.active && playerObjEvent.isPlayer;
  let sx: number, sy: number;  // INTERNAL coords (1:1 decomp).
  let obj: Parameters<typeof _GetCollisionAtCoords>[0];
  if (useSlot) {
    sx = playerObjEvent.currentCoordsX;
    sy = playerObjEvent.currentCoordsY;
    obj = playerObjEvent;
  } else {
    // Fallback: convert pa.x/y (LOGICAL) → INTERNAL to stay 1:1 decomp.
    sx = gSaveBlock1Ptr.pos.x + MAP_OFFSET;
    sy = gSaveBlock1Ptr.pos.y + MAP_OFFSET;
    const playerBehavior = MapGridGetMetatileBehaviorAt(sx, sy);
    obj = {
      active: false, trackedByCamera: false,
      currentMetatileBehavior: playerBehavior,
      currentElevation: gPlayerAvatar.currentElevation,
      currentCoordsX: sx, currentCoordsY: sy,
      previousCoordsX: sx, previousCoordsY: sy,
      movementRangeX: 0, movementRangeY: 0,
      initialCoordsX: sx, initialCoordsY: sy,
    } as unknown as Parameters<typeof _GetCollisionAtCoords>[0];
  }
  const { x: tx, y: ty } = moveCoords(direction, sx, sy);
  const metatileBehavior = MapGridGetMetatileBehaviorAt(tx, ty);
  return CheckForObjectEventCollision(obj, tx, ty, direction, metatileBehavior);
}

/** 1:1 decomp `CheckForPlayerAvatarStaticCollision(u8 direction)`
 *  (field_player_avatar.c:665-674). "static" variant: no side-effects.
 *  After the R3 refactor: slot 0 currentCoords INTERNAL, 1:1 decomp direct path. */
export function CheckForPlayerAvatarStaticCollision(direction: number): number {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  const useSlot = playerObjEvent && playerObjEvent.active && playerObjEvent.isPlayer;
  let sx: number, sy: number;
  let obj: Parameters<typeof _GetCollisionAtCoords>[0];
  if (useSlot) {
    sx = playerObjEvent.currentCoordsX;
    sy = playerObjEvent.currentCoordsY;
    obj = playerObjEvent;
  } else {
    sx = gSaveBlock1Ptr.pos.x + MAP_OFFSET;
    sy = gSaveBlock1Ptr.pos.y + MAP_OFFSET;
    const playerBehavior = MapGridGetMetatileBehaviorAt(sx, sy);
    obj = {
      active: false, trackedByCamera: false,
      currentMetatileBehavior: playerBehavior,
      currentElevation: gPlayerAvatar.currentElevation,
      currentCoordsX: sx, currentCoordsY: sy,
      previousCoordsX: sx, previousCoordsY: sy,
      movementRangeX: 0, movementRangeY: 0,
      initialCoordsX: sx, initialCoordsY: sy,
    } as unknown as Parameters<typeof _GetCollisionAtCoords>[0];
  }
  const { x: tx, y: ty } = moveCoords(direction, sx, sy);
  const metatileBehavior = MapGridGetMetatileBehaviorAt(tx, ty);
  return CheckForObjectEventStaticCollision(obj, tx, ty, direction, metatileBehavior);
}

/** 1:1 STRICT decomp `PlayCollisionSoundIfNotFacingWarp(direction)`
 *  (field_player_avatar.c:1098-1115):
 *    metatileBehavior = gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior;
 *    if (!sArrowWarpMetatileBehaviorChecks[direction-1](metatileBehavior)) {
 *        if (direction == DIR_NORTH) {
 *            PlayerGetDestCoords(&x, &y);
 *            MoveCoords(direction, &x, &y);
 *            if (IsWarpDoor(MapGridGetMetatileBehaviorAt(x, y))) return;
 *        }
 *        PlaySE(SE_WALL_HIT);
 *    }
 */
function PlayCollisionSoundIfNotFacingWarp(direction: number): void {
  // 1:1 STRICT decomp: uses the cached `currentMetatileBehavior` of the player slot.
  const slot = gObjectEvents[gPlayerAvatar.objectEventId];
  const useSlot = slot && slot.active && slot.isPlayer;
  const playerBehavior = useSlot
    ? slot.currentMetatileBehavior
    : MapGridGetMetatileBehaviorAt(gSaveBlock1Ptr.pos.x + MAP_OFFSET, gSaveBlock1Ptr.pos.y + MAP_OFFSET);
  // 1:1 decomp `sArrowWarpMetatileBehaviorChecks[direction-1]` (field_player_avatar.c:226).
  if (IsArrowWarpMetatileBehavior(playerBehavior, direction)) return;
  // 1:1 decomp: check the warp door to the north only.
  if (direction === DIR_NORTH) {
    const pos = PlayerGetDestCoords();  // INTERNAL coords (= 1:1 decomp).
    const { x: tx, y: ty } = MoveCoords(direction, pos.x, pos.y);
    if (getWarpKindFor(MapGridGetMetatileBehaviorAt(tx, ty)) === 'door') return;
  }
  PlaySE(SE_WALL_HIT);
}

// ─── 1:1 decomp `ShouldJumpLedge` (field_player_avatar.c:727) ───────────────
// (Moved from the former `metatile-behavior-helpers.ts`; its true decomp home.)
/** Lookup ledge (jump) direction → check function. Indexed by direction-1. */
const sJumpFuncs: ReadonlyArray<(b: number) => boolean> = [
  MetatileBehavior_IsJumpSouth, MetatileBehavior_IsJumpNorth,
  MetatileBehavior_IsJumpWest, MetatileBehavior_IsJumpEast,
];
/** 1:1 decomp `ShouldJumpLedge` (field_player_avatar.c:727). TRUE if the target tile
 *  = MB_JUMP_X and direction = X (= ledge drop). direction = DIR_SOUTH/NORTH/WEST/EAST. */
function ShouldJumpLedge(targetBehavior: number, direction: number): boolean {
  const idx = direction - 1;
  if (idx < 0 || idx >= 4) return false;
  return sJumpFuncs[idx](targetBehavior);
}

/** 1:1 STRICT decomp `ShouldJumpLedge(x, y, direction)` (field_player_avatar.c:727-733):
 *    if (GetLedgeJumpDirection(x, y, direction) != DIR_NONE) return TRUE;
 *  Returns TRUE if the target tile = MB_JUMP_X and direction = X (= ledge drop).
 *  Public helper for PlayerNotOnBikeMoving, which checks ShouldJumpLedge BEFORE
 *  CheckForPlayerAvatarCollision so the jump anim can play (otherwise the tile
 *  would be blocked by MapGridGetCollisionAt = 1). */
function checkLedgeJump(direction: number): boolean {
  const pos = PlayerGetDestCoords();  // INTERNAL coords 1:1 decomp.
  const { x: tx, y: ty } = MoveCoords(direction, pos.x, pos.y);
  const targetBehavior = MapGridGetMetatileBehaviorAt(tx, ty);
  return ShouldJumpLedge(targetBehavior, direction);
}

// ─── PlayerStep state machine ────────────────────────────────────────────────

/** GBA keys → direction (priority order down/up/left/right, 1:1 decomp
 *  `GetPlayerMovementDirection`). Local helper (ex-direction-coords, the sole
 *  consumer here). GBA keys: DOWN=0x80, UP=0x40, LEFT=0x20, RIGHT=0x10. */
function getInputDirection(heldKeys: number): number {
  if (heldKeys & 0x80) return _DIR_SOUTH;
  if (heldKeys & 0x40) return _DIR_NORTH;
  if (heldKeys & 0x20) return _DIR_WEST;
  if (heldKeys & 0x10) return _DIR_EAST;
  return _DIR_NONE;
}

/** 1:1 decomp `PlayerStep(direction, newKeys, heldKeys)` (field_player_avatar.c:332).
 *  Called once per frame from the overworld main loop. Drives the whole
 *  logic: input → state machine → camera + sprite update.
 *
 *  @param heldKeys  Keys currently held
 *  @param newKeys   Keys that were just pressed (= rising edge)
 *  @param rt        DecompRuntime
 */
/** GBA A button mask. 1:1 decomp `A_BUTTON` (gba/io_reg.h). Imported from
 *  decomp-data (= A8 audit). */
import { A_BUTTON } from '../include/gba/io_reg';

// ─── 1:1 decomp `field_player_avatar.c` — leaf action functions ────────
// [player INPUT work, step 1a] These wrappers ARE the decomp call graph for
// setting the player's held movement. `PlayerStep` (below) calls them instead of
// an inline `ObjectEventSetHeldMovement(GetXxx)` (1:1 call graph). See
// docs/FIELD-PLAYER-AVATAR-1TO1-PLAN.md + [[next-chantier-field-player-avatar]].
//
// ⚠️ Step 1a: `PlayerSetAnimId` GUARDS on `!PlayerIsAnimActive()` (strict 1:1, does NOT
// clear). The clear of the held that is "finished but still active" comes from `TryInterruptObjectEventSpecialAnim`
// in the decomp; not yet ported → PlayerStep keeps an explicit `ObjectEventClearHeldMovementIfActive`
// before these calls (stand-in for TryInterrupt's clear, removed in step 1b).

/** 1:1 decomp `PlayerSetCopyableMovement` (field_player_avatar.c:934). */
function PlayerSetCopyableMovement(movement: number): void {
  gObjectEvents[gPlayerAvatar.objectEventId].playerCopyableMovement = movement;
}

/** 1:1 decomp `PlayerIsAnimActive` (field_player_avatar.c:1052). */
function PlayerIsAnimActive(): boolean {
  return ObjectEventIsMovementOverridden(gObjectEvents[gPlayerAvatar.objectEventId]);
}

/** 1:1 decomp `PlayerCheckIfAnimFinishedOrInactive` (field_player_avatar.c:931):
 *    return ObjectEventCheckHeldMovementStatus(&gObjectEvents[player]);
 *  Returns the raw status (0 = active & not finished, 1 = finished, 16 = not active). */
function PlayerCheckIfAnimFinishedOrInactive(): number {
  return ObjectEventCheckHeldMovementStatus(gObjectEvents[gPlayerAvatar.objectEventId]);
}

/** 1:1 decomp `PlayerAnimIsMultiFrameStationary` (field_player_avatar.c:902):
 *  true if the movementActionId is a multi-frame stationary anim (face,
 *  delays, walk-in-place, acro wheelie/in-place) — as opposed to a real step
 *  that translates. Used to distinguish "centred on the tile" (T_TILE_CENTER) from a
 *  "step in progress" (T_TILE_TRANSITION) in UpdatePlayerAvatarTransitionState. */
function PlayerAnimIsMultiFrameStationary(): boolean {
  const movementActionId = gObjectEvents[gPlayerAvatar.objectEventId].movementActionId;
  if (movementActionId <= MOVEMENT_ACTION_FACE_RIGHT
   || (movementActionId >= MOVEMENT_ACTION_DELAY_1 && movementActionId <= MOVEMENT_ACTION_DELAY_16)
   || (movementActionId >= MOVEMENT_ACTION_WALK_IN_PLACE_SLOW_DOWN && movementActionId <= MOVEMENT_ACTION_WALK_IN_PLACE_FASTER_RIGHT)
   || (movementActionId >= MOVEMENT_ACTION_ACRO_WHEELIE_FACE_DOWN && movementActionId <= MOVEMENT_ACTION_ACRO_END_WHEELIE_FACE_RIGHT)
   || (movementActionId >= MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_DOWN && movementActionId <= MOVEMENT_ACTION_ACRO_WHEELIE_IN_PLACE_RIGHT))
    return true;
  return false;
}

/** 1:1 decomp `PlayerAnimIsMultiFrameStationaryAndStateNotTurning` (field_player_avatar.c:916). */
function PlayerAnimIsMultiFrameStationaryAndStateNotTurning(): boolean {
  return PlayerAnimIsMultiFrameStationary() && gPlayerAvatar.runningState !== TURN_DIRECTION;
}

/** 1:1 decomp `PlayerForceSetHeldMovement` (field_player_avatar.c:944):
 *    ObjectEventForceSetHeldMovement(&gObjectEvents[gPlayerAvatar.objectEventId], movementActionId); */
function PlayerForceSetHeldMovement(movementActionId: number): void {
  ObjectEventForceSetHeldMovement(gObjectEvents[gPlayerAvatar.objectEventId], movementActionId);
}

/** 1:1 decomp `PlayerSetAnimId` (field_player_avatar.c:949):
 *    if (!PlayerIsAnimActive()) { PlayerSetCopyableMovement(c); ObjectEventSetHeldMovement(player, id); } */
export function PlayerSetAnimId(movementActionId: number, copyableMovement: number): void {
  if (!PlayerIsAnimActive()) {
    PlayerSetCopyableMovement(copyableMovement);
    ObjectEventSetHeldMovement(gObjectEvents[gPlayerAvatar.objectEventId], movementActionId);
  }
}

/** 1:1 decomp `PlayerWalkNormal` (field_player_avatar.c:958). */
export function PlayerWalkNormal(direction: number): void {
  PlayerSetAnimId(GetWalkNormalMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerRun` (field_player_avatar.c:978). */
function PlayerRun(direction: number): void {
  PlayerSetAnimId(GetPlayerRunMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerNotOnBikeCollide` (field_player_avatar.c:994):
 *    PlayCollisionSoundIfNotFacingWarp(dir); PlayerSetAnimId(GetWalkInPlaceSlow..., COPY_MOVE_WALK); */
function PlayerNotOnBikeCollide(direction: number): void {
  PlayCollisionSoundIfNotFacingWarp(direction);
  PlayerSetAnimId(GetWalkInPlaceSlowMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerTurnInPlace` (field_player_avatar.c:1010). */
export function PlayerTurnInPlace(direction: number): void {
  PlayerSetAnimId(GetWalkInPlaceFastMovementAction(direction), COPY_MOVE_FACE);
}

/** 1:1 decomp `PlayerJumpLedge` (field_player_avatar.c:1015):
 *    PlaySE(SE_LEDGE); PlayerSetAnimId(GetJump2MovementAction(dir), COPY_MOVE_JUMP2); */
export function PlayerJumpLedge(direction: number): void {
  PlaySE(SE_LEDGE);
  PlayerSetAnimId(GetJump2MovementAction(direction), COPY_MOVE_JUMP2);
}

/** 1:1 decomp `PlayerFreeze` (field_player_avatar.c:1022):
 *    // Stop player on current facing direction once they're done moving and if they're
 *    // not currently Acro Biking on bumpy slope
 *    if (gPlayerAvatar.tileTransitionState == T_TILE_CENTER || gPlayerAvatar.tileTransitionState == T_NOT_MOVING)
 *        if (IsPlayerNotUsingAcroBikeOnBumpySlope())
 *            PlayerForceSetHeldMovement(GetFaceDirectionMovementAction(facingDirection));
 *  → FORCES the FACE_X held (neutral feet-together pose) once the step is finished. */
export function PlayerFreeze(): void {
  if (gPlayerAvatar.tileTransitionState === T_TILE_CENTER || gPlayerAvatar.tileTransitionState === T_NOT_MOVING) {
    if (IsPlayerNotUsingAcroBikeOnBumpySlope())
      PlayerForceSetHeldMovement(GetFaceDirectionMovementAction(gObjectEvents[gPlayerAvatar.objectEventId].facingDirection));
  }
}

/** 1:1 decomp `PlayerFaceDirection` (field_player_avatar.c:1007):
 *    PlayerSetAnimId(GetFaceDirectionMovementAction(direction), COPY_MOVE_FACE); */
export function PlayerFaceDirection(direction: number): void {
  PlayerSetAnimId(GetFaceDirectionMovementAction(direction), COPY_MOVE_FACE);
}

/** 1:1 STRICT decomp `PlayerNotOnBikeNotMoving` (field_player_avatar.c:598):
 *    static void PlayerNotOnBikeNotMoving(u8 direction, u16 heldKeys) {
 *        PlayerFaceDirection(GetPlayerFacingDirection());
 *    }
 *  Called each frame when the player is stopped (input DIR_NONE) → re-sets a held
 *  FACE (stationary) → the sprite returns to the facing frame of its direction. The FACE held
 *  finished in the previous frame is cleared by `TryInterruptObjectEventSpecialAnim`
 *  (→ ObjectEventClearHeldMovementIfFinished) BEFORE this call in PlayerStep, which opens
 *  the `!PlayerIsAnimActive()` guard of PlayerSetAnimId to re-set it. */
function PlayerNotOnBikeNotMoving(_direction: number, _heldKeys: number): void {
  PlayerFaceDirection(GetPlayerFacingDirection());
}

/** 1:1 decomp `UpdatePlayerAvatarTransitionState` (field_player_avatar.c:884).
 *
 *  Derives `gPlayerAvatar.tileTransitionState` from the held-movement state of the player
 *  slot — called each frame at the HEAD of `DoCB1_Overworld` (overworld.c:1442),
 *  BEFORE `FieldGetPlayerInput`/`PlayerStep`. It is THE unique 1:1 writer of
 *  tileTransitionState: T_NOT_MOVING (no anim active), T_TILE_TRANSITION
 *  (a step that translates, in progress), T_TILE_CENTER (centred on the tile, 1 frame —
 *  this is the value `FieldGetPlayerInput` waits for to read input at
 *  tile boundaries). Replaces the raw sets scattered through PlayerStep. */
export function UpdatePlayerAvatarTransitionState(): void {
  gPlayerAvatar.tileTransitionState = T_NOT_MOVING;
  if (PlayerIsAnimActive()) {
    if (!PlayerCheckIfAnimFinishedOrInactive()) {
      if (!PlayerAnimIsMultiFrameStationary())
        gPlayerAvatar.tileTransitionState = T_TILE_TRANSITION;
    } else {
      if (!PlayerAnimIsMultiFrameStationaryAndStateNotTurning())
        gPlayerAvatar.tileTransitionState = T_TILE_CENTER;
    }
  }
}

// ─── 1:1 decomp `field_player_avatar.c` — on-foot movement state machine (step 1b-iii) ──
// Replaces the HOME-BUILT counter machine (stepFramesLeft/turnFramesLeft/
// collideFramesLeft) with the PURE decomp call graph. The step ADVANCES via the held movement
// (TickObjectEventMovements, independent of PlayerStep); the GATE is
// `TryInterruptObjectEventSpecialAnim` (clears the finished held → opens the gate at the end of the step);
// input→action goes through `MovePlayerNotOnBike`. Warps/encounters/coords/interactions
// were MOVED OUT of PlayerStep → `ProcessPlayerFieldInput` (field-control-avatar.ts, step 2),
// gated by `tileTransitionState` (T_TILE_CENTER). See docs/FIELD-PLAYER-AVATAR-1TO1-PLAN.md.

/** 1:1 decomp `PlayerWalkFast` (field_player_avatar.c:968):
 *    PlayerSetAnimId(GetWalkFastMovementAction(direction), COPY_MOVE_WALK);
 *  Surf speed (= same as run). SURFING branch of `PlayerNotOnBikeMoving` AND moveFunc of
 *  `ForcedMovement_Slip`/`ForcedMovement_Slide*` (ice/slides — reached on foot). Wired 1:1. */
export function PlayerWalkFast(direction: number): void {
  PlayerSetAnimId(GetWalkFastMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerRideWaterCurrent` (field_player_avatar.c:968):
 *    PlayerSetAnimId(GetRideWaterCurrentMovementAction(direction), COPY_MOVE_WALK);
 *  moveFunc of `ForcedMovement_Pushed*ByCurrent` (water currents). Activates when the
 *  player surfs on a *Current tile — surf is ported at step 5; this path is
 *  wired 1:1 and operational as soon as SURFING comes into play. */
export function PlayerRideWaterCurrent(direction: number): void {
  PlayerSetAnimId(GetRideWaterCurrentMovementAction(direction), COPY_MOVE_WALK);
}

// `GetPlayerSpeed` / `Bike_UpdateBikeCounterSpeed` / `Bike_TryAcroBikeHistoryUpdate` are
// functions of bike.c → they now live in `game/bike.ts` (single 1:1 source). Imported
// above. (The correct `GetPlayerSpeed` uses sMachBikeSpeeds[bikeFrameCounter] ∈ {NORMAL,
// FAST, FASTEST} for the mach bike, FASTER for the acro — vs the old FAST approximation.)

/** 1:1 decomp `PlayerWalkFaster` (field_player_avatar.c:973) — mach bike max speed. */
export function PlayerWalkFaster(direction: number): void {
  PlayerSetAnimId(GetWalkFasterMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerOnBikeCollide` (field_player_avatar.c:983):
 *    PlayCollisionSoundIfNotFacingWarp(dir); PlayerSetAnimId(GetWalkInPlaceNormal..., COPY_MOVE_WALK); */
export function PlayerOnBikeCollide(direction: number): void {
  PlayCollisionSoundIfNotFacingWarp(direction);
  PlayerSetAnimId(GetWalkInPlaceNormalMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerOnBikeCollideWithFarawayIslandMew` (field_player_avatar.c:989). */
export function PlayerOnBikeCollideWithFarawayIslandMew(direction: number): void {
  PlayerSetAnimId(GetWalkInPlaceNormalMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `IsPlayerCollidingWithFarawayIslandMew` (faraway_island.c). Faraway Island
 *  (the fleeing Mew) is not ported → always FALSE (= never this special collision case). */
export function IsPlayerCollidingWithFarawayIslandMew(_direction: number): boolean {
  return false;
}

// ─── 1:1 decomp `field_player_avatar.c` — Player* wheelie (acro bike) ──────────
// Each function sets a wheelie held movement via PlayerSetAnimId(GetAcro*MovementAction(dir)).
// The Acro movement actions (step funcs + anims) are already in event_object_movement.ts.

/** 1:1 decomp `PlayerIdleWheelie` (field_player_avatar.c:1032) — idle wheelie. */
export function PlayerIdleWheelie(direction: number): void {
  PlayerSetAnimId(GetAcroWheelieFaceDirectionMovementAction(direction), COPY_MOVE_FACE);
}

/** 1:1 decomp `PlayerStartWheelie` (field_player_avatar.c:1038) — normal → wheelie. */
export function PlayerStartWheelie(direction: number): void {
  PlayerSetAnimId(GetAcroPopWheelieFaceDirectionMovementAction(direction), COPY_MOVE_FACE);
}

/** 1:1 decomp `PlayerEndWheelie` (field_player_avatar.c:1044) — wheelie → normal. */
export function PlayerEndWheelie(direction: number): void {
  PlayerSetAnimId(GetAcroEndWheelieFaceDirectionMovementAction(direction), COPY_MOVE_FACE);
}

/** 1:1 decomp `PlayerStandingHoppingWheelie` (field_player_avatar.c:1050) — bunny hop in place. */
export function PlayerStandingHoppingWheelie(direction: number): void {
  PlaySE(SE_BIKE_HOP);
  PlayerSetAnimId(GetAcroWheelieHopFaceDirectionMovementAction(direction), COPY_MOVE_FACE);
}

/** 1:1 decomp `PlayerMovingHoppingWheelie` (field_player_avatar.c:1057) — wheelie hop while moving. */
export function PlayerMovingHoppingWheelie(direction: number): void {
  PlaySE(SE_BIKE_HOP);
  PlayerSetAnimId(GetAcroWheelieHopDirectionMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerLedgeHoppingWheelie` (field_player_avatar.c:1064) — ledge jump in wheelie. */
export function PlayerLedgeHoppingWheelie(direction: number): void {
  PlaySE(SE_BIKE_HOP);
  PlayerSetAnimId(GetAcroWheelieJumpDirectionMovementAction(direction), COPY_MOVE_JUMP2);
}

/** 1:1 decomp `PlayerAcroTurnJump` (field_player_avatar.c:1071) — turn jump (jumping half-turn). */
export function PlayerAcroTurnJump(direction: number): void {
  PlaySE(SE_BIKE_HOP);
  PlayerSetAnimId(GetJumpInPlaceTurnAroundMovementAction(direction), COPY_MOVE_FACE);
}

/** 1:1 decomp `PlayerWheelieInPlace` (field_player_avatar.c:1077) — wheelie in place (wall). */
export function PlayerWheelieInPlace(direction: number): void {
  PlaySE(SE_WALL_HIT);
  PlayerSetAnimId(GetAcroWheelieInPlaceDirectionMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerPopWheelieWhileMoving` (field_player_avatar.c:1083) — pop the wheelie while rolling. */
export function PlayerPopWheelieWhileMoving(direction: number): void {
  PlayerSetAnimId(GetAcroPopWheelieMoveDirectionMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerWheelieMove` (field_player_avatar.c:1088) — roll in wheelie. */
export function PlayerWheelieMove(direction: number): void {
  PlayerSetAnimId(GetAcroWheelieMoveDirectionMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerEndWheelieWhileMoving` (field_player_avatar.c:1093) — lower the wheelie while rolling. */
export function PlayerEndWheelieWhileMoving(direction: number): void {
  PlayerSetAnimId(GetAcroEndWheelieMoveDirectionMovementAction(direction), COPY_MOVE_WALK);
}

/** 1:1 decomp `PlayerUseAcroBikeOnBumpySlope` (field_player_avatar.c:1415) — sets the acro gfx
 *  + wheelie anim (bumpy slope mount). */
export function PlayerUseAcroBikeOnBumpySlope(direction: number): void {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  ObjectEventSetGraphicsId(playerObjEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_ACRO_BIKE));
  const rt = getRuntime();
  rt.StartSpriteAnim(gPlayerAvatar.spriteId, GetAcroWheelieDirectionAnimNum(direction));
  rt.SeekSpriteAnim(gPlayerAvatar.spriteId, 1);
}

// ─── 1:1 decomp `field_player_avatar.c` — PLAYER STATE TRANSITION (step 4) ───
// State machine of the player avatar (on foot / mach bike / acro bike / surf / dive).
// `transitionFlags` (set by SetPlayerAvatarTransitionFlags / SetPlayerAvatarExtraStateTransition)
// is consumed bit-by-bit by DoPlayerAvatarTransition → sPlayerAvatarTransitionFuncs[i].
// ⚠️ The GRAPHICS transitions (Normal gfx, bike/surf/underwater) call
// `ObjectEventSetGraphicsId`/`ObjectEventTurn`/`FieldEffectStart` = the graphics-id subsystem +
// surf/bike (step 5, NOT yet ported). Here we port the FLAGS part (SetPlayerAvatarStateMask) +
// ReturnToField (CONTROLLABLE), which have NO graphics dependency; the gfx part is elided
// for the ON FOOT case, where it is idempotent (the player already has the Normal gfx + the right facing —
// proof: slot preserved), and explicitly staged for the bike/surf states.

/** 1:1 decomp `enum PLAYER_AVATAR_STATE_*` (global.fieldmap.h) — index of sPlayerAvatarTransitionFuncs. */
export const PLAYER_AVATAR_STATE_NORMAL     = 0;
export const PLAYER_AVATAR_STATE_MACH_BIKE  = 1;
export const PLAYER_AVATAR_STATE_ACRO_BIKE  = 2;
export const PLAYER_AVATAR_STATE_SURFING = 3;
const PLAYER_AVATAR_STATE_UNDERWATER = 4;
const PLAYER_AVATAR_STATE_FIELD_MOVE = 5;
export const PLAYER_AVATAR_STATE_FISHING    = 6;
const PLAYER_AVATAR_STATE_WATERING   = 7;

/** 1:1 STRICT decomp `sRivalAvatarGfxIds[][GENDER_COUNT]` (field_player_avatar.c:234) —
 *  real u8 values (include/constants/event_objects). Moved from the mini-engine
 *  engine/field/object-event-graphics.ts (unification batch 17b, which only had
 *  NORMAL with INVENTED ids 0xF8/0xF9). Consumed by the naming screen
 *  (NamingScreen_CreatePlayerIcon → CreateObjectGraphicsSprite, EOM). */
const sRivalAvatarGfxIds: ReadonlyArray<readonly [number, number]> = [
  /* PLAYER_AVATAR_STATE_NORMAL     */ [OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL,     OBJ_EVENT_GFX_RIVAL_MAY_NORMAL],
  /* PLAYER_AVATAR_STATE_MACH_BIKE  */ [OBJ_EVENT_GFX_RIVAL_BRENDAN_MACH_BIKE,  OBJ_EVENT_GFX_RIVAL_MAY_MACH_BIKE],
  /* PLAYER_AVATAR_STATE_ACRO_BIKE  */ [OBJ_EVENT_GFX_RIVAL_BRENDAN_ACRO_BIKE,  OBJ_EVENT_GFX_RIVAL_MAY_ACRO_BIKE],
  /* PLAYER_AVATAR_STATE_SURFING    */ [OBJ_EVENT_GFX_RIVAL_BRENDAN_SURFING,    OBJ_EVENT_GFX_RIVAL_MAY_SURFING],
  /* PLAYER_AVATAR_STATE_UNDERWATER */ [OBJ_EVENT_GFX_BRENDAN_UNDERWATER,       OBJ_EVENT_GFX_MAY_UNDERWATER],
  /* PLAYER_AVATAR_STATE_FIELD_MOVE */ [OBJ_EVENT_GFX_RIVAL_BRENDAN_FIELD_MOVE, OBJ_EVENT_GFX_RIVAL_MAY_FIELD_MOVE],
  /* PLAYER_AVATAR_STATE_FISHING    */ [OBJ_EVENT_GFX_BRENDAN_FISHING,          OBJ_EVENT_GFX_MAY_FISHING],
  /* PLAYER_AVATAR_STATE_WATERING   */ [OBJ_EVENT_GFX_BRENDAN_WATERING,         OBJ_EVENT_GFX_MAY_WATERING],
];

/** 1:1 STRICT decomp `GetRivalAvatarGraphicsIdByStateIdAndGender` (field_player_avatar.c:1219):
 *    return sRivalAvatarGfxIds[state][gender];
 *  gender = u8 decomp (0 = MALE, 1 = FEMALE). */
export function GetRivalAvatarGraphicsIdByStateIdAndGender(state: number, gender: number): number {
  return sRivalAvatarGfxIds[state][gender];
}

/** 1:1 STRICT decomp `sPlayerAvatarGfxToStateFlag[GENDER_COUNT][5]` (field_player_avatar.c:270).
 *  Map graphicsId → state flag. Indexed by gender (our `gPlayerAvatar.gender` = string). */
const sPlayerAvatarGfxToStateFlag: Record<'MALE' | 'FEMALE', ReadonlyArray<{ graphicsId: number; playerFlag: number }>> = {
  MALE: [
    { graphicsId: OBJ_EVENT_GFX_BRENDAN_NORMAL,     playerFlag: PLAYER_AVATAR_FLAG_ON_FOOT },
    { graphicsId: OBJ_EVENT_GFX_BRENDAN_MACH_BIKE,  playerFlag: PLAYER_AVATAR_FLAG_MACH_BIKE },
    { graphicsId: OBJ_EVENT_GFX_BRENDAN_ACRO_BIKE,  playerFlag: PLAYER_AVATAR_FLAG_ACRO_BIKE },
    { graphicsId: OBJ_EVENT_GFX_BRENDAN_SURFING,    playerFlag: PLAYER_AVATAR_FLAG_SURFING },
    { graphicsId: OBJ_EVENT_GFX_BRENDAN_UNDERWATER, playerFlag: PLAYER_AVATAR_FLAG_UNDERWATER },
  ],
  FEMALE: [
    { graphicsId: OBJ_EVENT_GFX_MAY_NORMAL,         playerFlag: PLAYER_AVATAR_FLAG_ON_FOOT },
    { graphicsId: OBJ_EVENT_GFX_MAY_MACH_BIKE,      playerFlag: PLAYER_AVATAR_FLAG_MACH_BIKE },
    { graphicsId: OBJ_EVENT_GFX_MAY_ACRO_BIKE,      playerFlag: PLAYER_AVATAR_FLAG_ACRO_BIKE },
    { graphicsId: OBJ_EVENT_GFX_MAY_SURFING,        playerFlag: PLAYER_AVATAR_FLAG_SURFING },
    { graphicsId: OBJ_EVENT_GFX_MAY_UNDERWATER,     playerFlag: PLAYER_AVATAR_FLAG_UNDERWATER },
  ],
};

/** 1:1 STRICT decomp `GetPlayerAvatarStateTransitionByGraphicsId` (field_player_avatar.c:1331).
 *  Looks up the state flag for a graphicsId; DEFAULT `PLAYER_AVATAR_FLAG_ON_FOOT` if not found
 *  (= our player slot has an aliased non-numeric gfx → falls back to the default = correct on foot). */
function GetPlayerAvatarStateTransitionByGraphicsId(graphicsId: number | string, gender: 'MALE' | 'FEMALE'): number {
  const table = sPlayerAvatarGfxToStateFlag[gender];
  // Numeric comparison, 1:1 decomp (u8) — useful if a caller passes the real numeric id.
  for (let i = 0; i < table.length; i++) {
    if (table[i].graphicsId === graphicsId)
      return table[i].playerFlag;
  }
  // FIX (Bug 2a) — the port's player slot stores graphicsId as the STRING NAME of the decomp constant
  // (e.g. 'OBJ_EVENT_GFX_BRENDAN_SURFING', set by ObjectEventSetGraphicsId during a surf/underwater/bike
  // transition), whereas the decomp table is indexed by u8 → the numeric comparison
  // above ALWAYS missed (string ≠ number) and fell through to ON_FOOT. So we recover the state
  // via `sPlayerAvatarGfxIds` (PARALLEL STRING table, index = STATE) for the 5 mounted states
  // (NORMAL..UNDERWATER, parallel to `table`). Without this mapping, SetPlayerAvatarExtraStateTransition
  // on return from battle/menu NEVER re-derived SURFING/UNDERWATER → surf lost (blob not recreated).
  // The port's NORMAL gfx ('Brendan'/'May', not listed) correctly falls back to the ON_FOOT default.
  if (typeof graphicsId === 'string') {
    const names = sPlayerAvatarGfxIds[gender];
    for (let i = 0; i < table.length; i++) {
      if (names[i] === graphicsId)
        return table[i].playerFlag;
    }
  }
  return PLAYER_AVATAR_FLAG_ON_FOOT;
}

/** 1:1 STRICT decomp `sPlayerAvatarGfxIds[][GENDER_COUNT]` (field_player_avatar.c:246).
 *  Map (player state, gender) → graphicsId. The decomp uses the numeric u8; our port
 *  identifies a gfx by the NAME of the decomp constant (= key of the object-event-graphics.json catalogue
 *  AND value of `ObjectEvent.graphicsId`). The catalogue DOES contain the player-state sprites
 *  (`OBJ_EVENT_GFX_BRENDAN_SURFING` → people/brendan/surfing.png, etc.) → `ObjectEventSetGraphicsId`
 *  loads them through the shared gfx path (only NORMAL = special case = combined walking+running sheet). */
const sPlayerAvatarGfxIds: Record<'MALE' | 'FEMALE', readonly string[]> = {
  // index = PLAYER_AVATAR_STATE_* (NORMAL..WATERING)
  MALE: [
    'OBJ_EVENT_GFX_BRENDAN_NORMAL',     // STATE_NORMAL
    'OBJ_EVENT_GFX_BRENDAN_MACH_BIKE',  // STATE_MACH_BIKE
    'OBJ_EVENT_GFX_BRENDAN_ACRO_BIKE',  // STATE_ACRO_BIKE
    'OBJ_EVENT_GFX_BRENDAN_SURFING',    // STATE_SURFING
    'OBJ_EVENT_GFX_BRENDAN_UNDERWATER', // STATE_UNDERWATER
    'OBJ_EVENT_GFX_BRENDAN_FIELD_MOVE', // STATE_FIELD_MOVE
    'OBJ_EVENT_GFX_BRENDAN_FISHING',    // STATE_FISHING
    'OBJ_EVENT_GFX_BRENDAN_WATERING',   // STATE_WATERING
  ],
  FEMALE: [
    'OBJ_EVENT_GFX_MAY_NORMAL',
    'OBJ_EVENT_GFX_MAY_MACH_BIKE',
    'OBJ_EVENT_GFX_MAY_ACRO_BIKE',
    'OBJ_EVENT_GFX_MAY_SURFING',
    'OBJ_EVENT_GFX_MAY_UNDERWATER',
    'OBJ_EVENT_GFX_MAY_FIELD_MOVE',
    'OBJ_EVENT_GFX_MAY_FISHING',
    'OBJ_EVENT_GFX_MAY_WATERING',
  ],
};

/** 1:1 STRICT decomp `GetPlayerAvatarGraphicsIdByStateIdAndGender` (field_player_avatar.c:1224):
 *    return sPlayerAvatarGfxIds[state][gender]; */
export function GetPlayerAvatarGraphicsIdByStateIdAndGender(state: number, gender: 'MALE' | 'FEMALE'): string {
  return sPlayerAvatarGfxIds[gender][state];
}

/** 1:1 STRICT decomp `GetPlayerAvatarGraphicsIdByStateId` (field_player_avatar.c:1239):
 *    return GetPlayerAvatarGraphicsIdByStateIdAndGender(state, gPlayerAvatar.gender); */
export function GetPlayerAvatarGraphicsIdByStateId(state: number): string {
  return GetPlayerAvatarGraphicsIdByStateIdAndGender(state, gPlayerAvatar.gender);
}

/** 1:1 STRICT decomp `GetPlayerAvatarGraphicsIdByCurrentState` (field_player_avatar.c:1244):
 *    for (i) if (sPlayerAvatarGfxToStateFlag[gender][i].playerFlag & flags) return graphicsId; return 0;
 *  The gfx matching the player's CURRENT state (according to its flags). Used to RESTORE the
 *  sprite after a field-move pose (`CreateFieldMoveTask` → Task_DoFieldMove_WaitForMon).
 *  Port: `sPlayerAvatarGfxToStateFlag` and `sPlayerAvatarGfxIds` are PARALLEL (index i = STATE i)
 *  → we return the string NAME `sPlayerAvatarGfxIds[gender][i]` (port convention) instead of the u8. */
export function GetPlayerAvatarGraphicsIdByCurrentState(): string {
  const flags = gPlayerAvatar.flags;
  const flagTable = sPlayerAvatarGfxToStateFlag[gPlayerAvatar.gender];
  for (let i = 0; i < flagTable.length; i++) {
    if (flagTable[i].playerFlag & flags) {
      return sPlayerAvatarGfxIds[gPlayerAvatar.gender][i];
    }
  }
  return sPlayerAvatarGfxIds[gPlayerAvatar.gender][0];  // 1:1 decomp return 0 = gfx NORMAL
}

/** 1:1 STRICT decomp `SetPlayerAvatarFieldMove` (field_player_avatar.c:1403):
 *    ObjectEventSetGraphicsId(player, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FIELD_MOVE));
 *    StartSpriteAnim(&gSprites[gPlayerAvatar.spriteId], ANIM_FIELD_MOVE);
 *  Swaps the player sprite to the "field move" pose (hand raised) + starts the pose anim.
 *  Used by `SurfFieldEffect_FieldMovePose` (and the other HM field moves). The FIELD_MOVE gfx
 *  must be preloaded (`PreloadObjectEventGraphics`). */
export function SetPlayerAvatarFieldMove(): void {
  ObjectEventSetGraphicsId(gObjectEvents[gPlayerAvatar.objectEventId], GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FIELD_MOVE));
  // 1:1 decomp `StartSpriteAnim(&gSprites[gPlayerAvatar.spriteId], ANIM_FIELD_MOVE)` — the runtime API
  // by id delegates to the 1:1 strict `StartSpriteAnim` of sprite-animation (decomp-runtime.ts:2256).
  getRuntime().StartSpriteAnim(gPlayerAvatar.spriteId, ANIM_FIELD_MOVE);
}

/** 1:1 STRICT decomp `SetPlayerAvatarFishing(u8 direction)` (field_player_avatar.c:1409):
 *    ObjectEventSetGraphicsId(player, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FISHING));
 *    StartSpriteAnim(&gSprites[gPlayerAvatar.spriteId], GetFishingDirectionAnimNum(direction));
 *  Swaps the player sprite to the "fishing" gfx (BRENDAN/MAY_FISHING) + starts the "take out rod" anim
 *  (ANIM_TAKE_OUT_ROD_* depending on the direction). The FISHING gfx must be preloaded (PreloadObjectEventGraphics).
 *  Used by `Fishing_GetRodOut` (state 1 of Task_Fishing). */
function SetPlayerAvatarFishing(direction: number): void {
  ObjectEventSetGraphicsId(gObjectEvents[gPlayerAvatar.objectEventId], GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FISHING));
  getRuntime().StartSpriteAnim(gPlayerAvatar.spriteId, GetFishingDirectionAnimNum(direction));
}

// Dev hook (A/B fishing: preloads the FISHING gfx + forces the "take out rod" pose).
(globalThis as Record<string, unknown>).__SetPlayerAvatarFishing = async (dir = 1) => {
  await PreloadObjectEventGraphics(GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FISHING));
  SetPlayerAvatarFishing(dir);
  return 'fishing pose ' + dir;
};

// ════════════════════════════════════════════════════════════════════════════════════════════
// 1:1 STRICT decomp `field_player_avatar.c` /* Fishing */ — StartFishing + Task_Fishing (16 states)
// Triggered by `ItemUseOutOfBattle_Rod` (bag) → `StartFishing(rod)`. Takes out the rod (FISHING gfx via
// keystone), dot minigame (dialogue window), bite check (DoesCurrentMapHaveFishingMons),
// then `FishingWildEncounter` (battle) or "Not even a nibble…". Data macros 1:1 (field_player_avatar.c:1678).
// ════════════════════════════════════════════════════════════════════════════════════════════

// Data macros — typed access to task.data (number[]).
const T_FISH_STEP = 0;            // tStep
const T_FISH_FRAME_COUNTER = 1;   // tFrameCounter
const T_FISH_NUM_DOTS = 2;        // tNumDots
const T_FISH_DOTS_REQUIRED = 3;   // tDotsRequired
const T_FISH_ROUNDS_PLAYED = 12;  // tRoundsPlayed
const T_FISH_MIN_ROUNDS = 13;     // tMinRoundsRequired
const T_FISH_ROD = 15;            // tFishingRod
// tPlayerGfxId (data[14]) = u8 in the decomp, but our player graphicsId is a STRING → stored
// in a module var (a single player, one fishing session at a time).
let sFishingPlayerGfxId = '';

// states skipped directly (field_player_avatar.c:1688).
const FISHING_START_ROUND = 3, FISHING_GOT_BITE = 6, FISHING_ON_HOOK = 9;
const FISHING_NO_BITE = 11, FISHING_GOT_AWAY = 12, FISHING_SHOW_RESULT = 13;

// Fishing dialogue window (= window 0 decomp). Standard text box template (cf. field-message-box).
const sFishingTextBoxTemplate = {
  bg: 0, tilemapLeft: 2, tilemapTop: 15, width: 27, height: 4, paletteNum: 15, baseBlock: 0x194,
} as const;
let sFishingWindowId = -1;

/** 1:1 decomp `LoadMessageBoxAndFrameGfx(0, TRUE)` (Fishing_InitDots): loads the tiles/palette of the
 *  message box + draws the dialogue frame on the fishing window. */
function _fishingLoadMessageBoxAndFrameGfx(): void {
  if (sFishingWindowId < 0) sFishingWindowId = AddWindow(sFishingTextBoxTemplate);
  LoadMessageBoxGfx(sFishingWindowId, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM * 16);
  DrawDialogueFrame(sFishingWindowId, true);
}

/** 1:1 STRICT decomp `AlignFishingAnimationFrames(void)` (field_player_avatar.c:2028): advances the
 *  fishing anim of the player sprite (sole driver during fishing — the spine only animates the `inanimate` ones) and
 *  sets the x2/y2 offset for the current frame (`.type` = imageValue of the AnimCmd: 1/2/3 → x2=±8,
 *  5 → y2=-8, 10/11 → y2=8). */
function AlignFishingAnimationFrames(): void {
  const rt = getRuntime();
  const playerSprite = gPlayerAvatar.spriteId >= 0 ? rt.gSprites[gPlayerAvatar.spriteId] : null;
  if (!playerSprite) return;
  rt.AnimateSprite(gPlayerAvatar.spriteId);
  playerSprite.x2 = 0;
  playerSprite.y2 = 0;
  // `.type` 1:1: frame → imageValue, end → -1 (union AnimCmd decomp).
  const anims = playerSprite.anims;
  const cmdType = (i: number): number => {
    const cmd = anims && anims[playerSprite.animNum] ? (anims[playerSprite.animNum] as ReadonlyArray<{ kind?: string; imageValue?: number }>)[i] : undefined;
    if (!cmd) return -1;
    if (cmd.kind === 'end') return -1;
    if (cmd.kind === 'frame') return cmd.imageValue ?? 0;
    return cmd.kind === 'jump' ? -2 : -3;
  };
  let animCmdIndex = playerSprite.animCmdIndex;
  if (cmdType(animCmdIndex) === -1) {
    animCmdIndex--;
  } else {
    playerSprite.animDelayCounter++;
    if (cmdType(animCmdIndex) === -1)
      animCmdIndex--;
  }
  const animType = cmdType(animCmdIndex);
  if (animType === 1 || animType === 2 || animType === 3) {
    playerSprite.x2 = 8;
    if (GetPlayerFacingDirection() === 3)  // DIR_WEST
      playerSprite.x2 = -8;
  }
  if (animType === 5)
    playerSprite.y2 = -8;
  if (animType === 10 || animType === 11)
    playerSprite.y2 = 8;
  if (gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING)
    SetSurfBlob_PlayerOffset(rt, gObjectEvents[gPlayerAvatar.objectEventId].fieldEffectSpriteId, true, playerSprite.y2);
}

/** 1:1 STRICT decomp `void StartFishing(u8 rod)` (field_player_avatar.c:1715). */
export function StartFishing(rod: number): void {
  const taskId = CreateTask(Task_Fishing, 0xFF);
  const task = GetTask(taskId);
  if (!task) return;
  task.data[T_FISH_ROD] = rod;
  Task_Fishing(task);  // 1:1 synchronous immediate call
}

/** 1:1 STRICT decomp `Task_Fishing(u8 taskId)` (field_player_avatar.c:1723):
 *    while (sFishingStateFuncs[tStep](&gTasks[taskId])) ;
 *  + tick the text once per frame: the decomp relies on the global `RunTextPrinters()` of the
 *  overworld loop (which OUR overworld does not tick) → we tick it here (fishing scope, identical effect). */
function Task_Fishing(task: DecompTask): void {
  if (sFishingWindowId >= 0) {
    RunTextPrinters();
    CopyWindowToVram(sFishingWindowId, 2);  // COPYWIN_GFX
  }
  while (sFishingStateFuncs[task.data[T_FISH_STEP]](task));
}

function Fishing_Init(task: DecompTask): boolean {
  LockPlayerFieldControls();
  gPlayerAvatar.preventStep = true;
  task.data[T_FISH_STEP]++;
  return false;
}

function Fishing_GetRodOut(task: DecompTask): boolean {
  // 1:1 minRounds1/minRounds2 (field_player_avatar.c:1740): OLD/GOOD/SUPER.
  const minRounds1 = [1, 1, 1];          // [OLD, GOOD, SUPER]
  const minRounds2 = [1, 3, 6];
  const rod = task.data[T_FISH_ROD];
  task.data[T_FISH_ROUNDS_PLAYED] = 0;
  task.data[T_FISH_MIN_ROUNDS] = minRounds1[rod] + (_RandomFishing() % minRounds2[rod]);
  // tPlayerGfxId = the player's graphicsId before fishing (restored at the end by ObjectEventSetGraphicsId).
  // ⚠️ Port deviation: the NORMAL player slot carries the alias 'Brendan'/'May' (not the catalogue name), which
  // the keystone cannot restore → we normalise it to the state's NORMAL gfx. (Surf/bike keep
  // their real catalogue name, restorable as-is.)
  let gfxBefore = gObjectEvents[gPlayerAvatar.objectEventId].graphicsId;
  if (gfxBefore === 'Brendan' || gfxBefore === 'May')
    gfxBefore = GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_NORMAL);
  sFishingPlayerGfxId = gfxBefore;
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  ObjectEventClearHeldMovementIfActive(playerObjEvent);
  playerObjEvent.enableAnim = true;
  SetPlayerAvatarFishing(playerObjEvent.facingDirection);
  task.data[T_FISH_STEP]++;
  return false;
}

function Fishing_WaitBeforeDots(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  // waits 1 second
  task.data[T_FISH_FRAME_COUNTER]++;
  if (task.data[T_FISH_FRAME_COUNTER] >= 60)
    task.data[T_FISH_STEP]++;
  return false;
}

function Fishing_InitDots(task: DecompTask): boolean {
  _fishingLoadMessageBoxAndFrameGfx();  // 1:1 LoadMessageBoxAndFrameGfx(0, TRUE)
  task.data[T_FISH_STEP]++;
  task.data[T_FISH_FRAME_COUNTER] = 0;
  task.data[T_FISH_NUM_DOTS] = 0;
  let randVal = _RandomFishing();
  randVal %= 10;
  task.data[T_FISH_DOTS_REQUIRED] = randVal + 1;
  if (task.data[T_FISH_ROUNDS_PLAYED] === 0)
    task.data[T_FISH_DOTS_REQUIRED] = randVal + 4;
  if (task.data[T_FISH_DOTS_REQUIRED] >= 10)
    task.data[T_FISH_DOTS_REQUIRED] = 10;
  return true;
}

function Fishing_ShowDots(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  task.data[T_FISH_FRAME_COUNTER]++;
  if (getRuntime().gMain.newKeys & A_BUTTON) {
    task.data[T_FISH_STEP] = FISHING_NO_BITE;
    if (task.data[T_FISH_ROUNDS_PLAYED] !== 0)
      task.data[T_FISH_STEP] = FISHING_GOT_AWAY;
    return true;
  } else {
    if (task.data[T_FISH_FRAME_COUNTER] >= 20) {
      task.data[T_FISH_FRAME_COUNTER] = 0;
      if (task.data[T_FISH_NUM_DOTS] >= task.data[T_FISH_DOTS_REQUIRED]) {
        task.data[T_FISH_STEP]++;
        if (task.data[T_FISH_ROUNDS_PLAYED] !== 0)
          task.data[T_FISH_STEP]++;
        task.data[T_FISH_ROUNDS_PLAYED]++;
      } else {
        // 1:1 AddTextPrinterParameterized(0, FONT_NORMAL, dot, numDots*8, 1, 0, NULL) — a dot "·".
        AddTextPrinterParameterized(sFishingWindowId, FONT_NORMAL, '·', task.data[T_FISH_NUM_DOTS] * 8, 1, 0, null);
        task.data[T_FISH_NUM_DOTS]++;
      }
    }
    return false;
  }
}

function Fishing_CheckForBite(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  task.data[T_FISH_STEP]++;
  let bite = false;
  if (!DoesCurrentMapHaveFishingMons()) {
    task.data[T_FISH_STEP] = FISHING_NO_BITE;
  } else {
    // 1:1 decomp: if the lead Pokémon (non-egg) has Suction Cups / Sticky Hold,
    // Random()%100 > 14 (≈85%) forces the bite (skips the normal 50/50).
    if (!GetMonData(gPlayerParty[0], MON_DATA_SANITY_IS_EGG)) {
      const ability = GetMonAbility(gPlayerParty[0]);
      if (ability === ABILITY_SUCTION_CUPS || ability === ABILITY_STICKY_HOLD) {
        if (_RandomFishing() % 100 > 14)
          bite = true;
      }
    }
    if (!bite) {
      if (_RandomFishing() & 1)
        task.data[T_FISH_STEP] = FISHING_NO_BITE;
      else
        bite = true;
    }
    if (bite === true)
      getRuntime().StartSpriteAnim(gPlayerAvatar.spriteId, GetFishingBiteDirectionAnimNum(GetPlayerFacingDirection()));
  }
  return true;
}

function Fishing_GotBite(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  // 1:1 AddTextPrinterParameterized(0, FONT_NORMAL, gText_OhABite, 0, 17, 0, NULL).
  AddTextPrinterParameterized(sFishingWindowId, FONT_NORMAL, getString('gText_OhABite'), 0, 17, 0, null);
  task.data[T_FISH_STEP]++;
  task.data[T_FISH_FRAME_COUNTER] = 0;
  return false;
}

function Fishing_WaitForA(task: DecompTask): boolean {
  // 1:1 reelTimeouts: OLD 36 / GOOD 33 / SUPER 30.
  const reelTimeouts = [36, 33, 30];
  AlignFishingAnimationFrames();
  task.data[T_FISH_FRAME_COUNTER]++;
  if (task.data[T_FISH_FRAME_COUNTER] >= reelTimeouts[task.data[T_FISH_ROD]])
    task.data[T_FISH_STEP] = FISHING_GOT_AWAY;
  else if (getRuntime().gMain.newKeys & A_BUTTON)
    task.data[T_FISH_STEP]++;
  return false;
}

function Fishing_CheckMoreDots(task: DecompTask): boolean {
  // 1:1 moreDotsChance[rod][round]: OLD {0,0} / GOOD {40,10} / SUPER {70,30}.
  const moreDotsChance = [[0, 0], [40, 10], [70, 30]];
  AlignFishingAnimationFrames();
  task.data[T_FISH_STEP]++;
  if (task.data[T_FISH_ROUNDS_PLAYED] < task.data[T_FISH_MIN_ROUNDS]) {
    task.data[T_FISH_STEP] = FISHING_START_ROUND;
  } else if (task.data[T_FISH_ROUNDS_PLAYED] < 2) {
    const probability = _RandomFishing() % 100;
    if (moreDotsChance[task.data[T_FISH_ROD]][task.data[T_FISH_ROUNDS_PLAYED]] > probability)
      task.data[T_FISH_STEP] = FISHING_START_ROUND;
  }
  return false;
}

function Fishing_MonOnHook(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  FillWindowPixelBuffer(sFishingWindowId, PIXEL_FILL(1));
  AddTextPrinterParameterized2(sFishingWindowId, FONT_NORMAL, getString('gText_PokemonOnHook'), 1, null,
    TEXT_COLOR_DARK_GRAY, TEXT_COLOR_WHITE, TEXT_COLOR_LIGHT_GRAY);
  task.data[T_FISH_STEP]++;
  task.data[T_FISH_FRAME_COUNTER] = 0;
  return false;
}

function Fishing_StartEncounter(task: DecompTask): boolean {
  if (task.data[T_FISH_FRAME_COUNTER] === 0)
    AlignFishingAnimationFrames();
  RunTextPrinters();
  if (task.data[T_FISH_FRAME_COUNTER] === 0) {
    if (!IsTextPrinterActive(sFishingWindowId)) {
      const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
      ObjectEventSetGraphicsId(playerObjEvent, sFishingPlayerGfxId);
      ObjectEventTurn(playerObjEvent, playerObjEvent.movementDirection);
      if (gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING)
        SetSurfBlob_PlayerOffset(getRuntime(), playerObjEvent.fieldEffectSpriteId, false, 0);
      const sp = getRuntime().gSprites[gPlayerAvatar.spriteId];
      if (sp) { sp.x2 = 0; sp.y2 = 0; }
      ClearDialogWindowAndFrame(sFishingWindowId, true);
      task.data[T_FISH_FRAME_COUNTER]++;
      return false;
    }
  }
  if (task.data[T_FISH_FRAME_COUNTER] !== 0) {
    gPlayerAvatar.preventStep = false;
    UnlockPlayerFieldControls();
    FishingWildEncounter(task.data[T_FISH_ROD]);
    // RecordFishingAttemptForTV(TRUE) — TV, R3 debt (skip).
    DestroyTask(FindTaskIdByFunc(Task_Fishing));
  }
  return false;
}

function Fishing_NotEvenNibble(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  getRuntime().StartSpriteAnim(gPlayerAvatar.spriteId, GetFishingNoCatchDirectionAnimNum(GetPlayerFacingDirection()));
  FillWindowPixelBuffer(sFishingWindowId, PIXEL_FILL(1));
  AddTextPrinterParameterized2(sFishingWindowId, FONT_NORMAL, getString('gText_NotEvenANibble'), 1, null,
    TEXT_COLOR_DARK_GRAY, TEXT_COLOR_WHITE, TEXT_COLOR_LIGHT_GRAY);
  task.data[T_FISH_STEP] = FISHING_SHOW_RESULT;
  return true;
}

function Fishing_GotAway(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  getRuntime().StartSpriteAnim(gPlayerAvatar.spriteId, GetFishingNoCatchDirectionAnimNum(GetPlayerFacingDirection()));
  FillWindowPixelBuffer(sFishingWindowId, PIXEL_FILL(1));
  AddTextPrinterParameterized2(sFishingWindowId, FONT_NORMAL, getString('gText_ItGotAway'), 1, null,
    TEXT_COLOR_DARK_GRAY, TEXT_COLOR_WHITE, TEXT_COLOR_LIGHT_GRAY);
  task.data[T_FISH_STEP]++;
  return true;
}

function Fishing_NoMon(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  task.data[T_FISH_STEP]++;
  return false;
}

function Fishing_PutRodAway(task: DecompTask): boolean {
  AlignFishingAnimationFrames();
  const sp = getRuntime().gSprites[gPlayerAvatar.spriteId];
  if (sp && sp.animEnded) {
    const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    ObjectEventSetGraphicsId(playerObjEvent, sFishingPlayerGfxId);
    ObjectEventTurn(playerObjEvent, playerObjEvent.movementDirection);
    if (gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING)
      SetSurfBlob_PlayerOffset(getRuntime(), playerObjEvent.fieldEffectSpriteId, false, 0);
    sp.x2 = 0; sp.y2 = 0;
    task.data[T_FISH_STEP]++;
  }
  return false;
}

function Fishing_EndNoMon(task: DecompTask): boolean {
  void task;
  RunTextPrinters();
  if (!IsTextPrinterActive(sFishingWindowId)) {
    gPlayerAvatar.preventStep = false;
    UnlockPlayerFieldControls();
    UnfreezeObjectEvents();
    ClearDialogWindowAndFrame(sFishingWindowId, true);
    // RecordFishingAttemptForTV(FALSE) — TV, R3 debt (skip).
    DestroyTask(FindTaskIdByFunc(Task_Fishing));
  }
  return false;
}

/** 1:1 STRICT decomp `sFishingStateFuncs[]` (field_player_avatar.c:1695). */
const sFishingStateFuncs: ReadonlyArray<(task: DecompTask) => boolean> = [
  Fishing_Init,
  Fishing_GetRodOut,
  Fishing_WaitBeforeDots,
  Fishing_InitDots,       // FISHING_START_ROUND
  Fishing_ShowDots,
  Fishing_CheckForBite,
  Fishing_GotBite,        // FISHING_GOT_BITE
  Fishing_WaitForA,
  Fishing_CheckMoreDots,
  Fishing_MonOnHook,      // FISHING_ON_HOOK
  Fishing_StartEncounter,
  Fishing_NotEvenNibble,  // FISHING_NO_BITE
  Fishing_GotAway,        // FISHING_GOT_AWAY
  Fishing_NoMon,          // FISHING_SHOW_RESULT
  Fishing_PutRodAway,
  Fishing_EndNoMon,
];

// Dev hook (A/B fishing: forces StartFishing after preloading the rod gfx).
(globalThis as Record<string, unknown>).__StartFishing = async (rod = 2) => {
  await PreloadObjectEventGraphics(GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_FISHING));
  StartFishing(rod);
  return 'StartFishing rod=' + rod;
};

/** 1:1 STRICT decomp `TestPlayerAvatarFlags` (field_player_avatar.c:1330):
 *    return gPlayerAvatar.flags & flags; */
export function TestPlayerAvatarFlags(flags: number): number {
  return gPlayerAvatar.flags & flags;
}

/** 1:1 STRICT decomp `SetPlayerAvatarStateMask` (field_player_avatar.c:1325):
 *    flags &= (DASH | FORCED_MOVE | CONTROLLABLE); flags |= flags_param;
 *  Preserves the 3 cross-cutting bits (dash/forced/controllable), resets the STATE bits
 *  (ON_FOOT/MACH/ACRO/SURF/UNDERWATER), sets the new state. */
export function SetPlayerAvatarStateMask(flags: number): void {
  gPlayerAvatar.flags &= (PLAYER_AVATAR_FLAG_DASH | PLAYER_AVATAR_FLAG_FORCED_MOVE | PLAYER_AVATAR_FLAG_CONTROLLABLE);
  gPlayerAvatar.flags |= flags;
}

/** 1:1 STRICT decomp `SetPlayerAvatarTransitionFlags` (field_player_avatar.c:805):
 *    gPlayerAvatar.transitionFlags |= transitionFlags; DoPlayerAvatarTransition(); */
export function SetPlayerAvatarTransitionFlags(transitionFlags: number): void {
  gPlayerAvatar.transitionFlags |= transitionFlags;
  DoPlayerAvatarTransition();
}

/** 1:1 STRICT decomp `SetPlayerAvatarExtraStateTransition` (field_player_avatar.c:1356):
 *    stateFlag = GetPlayerAvatarStateTransitionByGraphicsId(graphicsId, gender);
 *    transitionFlags |= stateFlag | transitionFlag; DoPlayerAvatarTransition();
 *  Called by `SetPlayerAvatarObjectEventIdAndObjectId` at the spawn of the player object event
 *  (= at map load / ReturnToField) with transitionFlag=CONTROLLABLE → re-establishes
 *  flags = gfx STATE | CONTROLLABLE (on foot: ON_FOOT | CONTROLLABLE). */
export function SetPlayerAvatarExtraStateTransition(graphicsId: number | string, transitionFlag: number): void {
  const stateFlag = GetPlayerAvatarStateTransitionByGraphicsId(graphicsId, gPlayerAvatar.gender);
  gPlayerAvatar.transitionFlags |= stateFlag | transitionFlag;
  DoPlayerAvatarTransition();
}

/** 1:1 STRICT decomp `PlayerAvatarTransition_Normal` (field_player_avatar.c:832):
 *    ObjectEventSetGraphicsId(Normal) + ObjectEventTurn(movementDir) + StateMask(ON_FOOT).
 *  The gfx part RESTORES the reserved NORMAL sheet (keystone `_restorePlayerNormalGfx`, idempotent
 *  on foot) — essential for the bike/surf DISMOUNT (return on foot via SetPlayerAvatarTransitionFlags(ON_FOOT)). */
function PlayerAvatarTransition_Normal(objEvent: ObjectEvent): void {
  ObjectEventSetGraphicsId(objEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_NORMAL));
  ObjectEventTurn(objEvent, objEvent.movementDirection);
  SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_ON_FOOT);
}

/** 1:1 STRICT decomp `PlayerAvatarTransition_MachBike` (fpa.c:839):
 *    ObjectEventSetGraphicsId(MachBike) + ObjectEventTurn + StateMask(MACH_BIKE) + BikeClearState(0,0). */
function PlayerAvatarTransition_MachBike(objEvent: ObjectEvent): void {
  ObjectEventSetGraphicsId(objEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_MACH_BIKE));
  ObjectEventTurn(objEvent, objEvent.movementDirection);
  SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_MACH_BIKE);
  BikeClearState(0, 0);
}

/** 1:1 STRICT decomp `PlayerAvatarTransition_AcroBike` (fpa.c:847):
 *    ObjectEventSetGraphicsId(AcroBike) + ObjectEventTurn + StateMask(ACRO_BIKE) + BikeClearState(0,0)
 *    + Bike_HandleBumpySlopeJump(). */
function PlayerAvatarTransition_AcroBike(objEvent: ObjectEvent): void {
  ObjectEventSetGraphicsId(objEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_ACRO_BIKE));
  ObjectEventTurn(objEvent, objEvent.movementDirection);
  SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_ACRO_BIKE);
  BikeClearState(0, 0);
  Bike_HandleBumpySlopeJump();
}

/** 1:1 STRICT decomp `PlayerAvatarTransition_Surfing` (fpa.c:856):
 *    ObjectEventSetGraphicsId(Surfing) ; ObjectEventTurn(movementDir) ; StateMask(SURFING) ;
 *    gFieldEffectArguments[0..2] = coords + objectEventId ; fieldEffectSpriteId =
 *    FieldEffectStart(FLDEFF_SURF_BLOB) ; SetSurfBlob_BobState(BOB_PLAYER_AND_MON).
 *  Recreates the MOUNT sprite (surf blob) when the avatar is put back on surf by the transition
 *  machine (return from battle / OW refresh / warp emerging from underwater). The blob helpers live in
 *  field_effect_helpers.ts → globalThis bridges (ESM anti-cycle). SetSurfBlob_BobState (port) takes
 *  `rt` → the bridge injects it. The normal MOUNT blob goes through SurfFieldEffect_JumpOnSurfBlob
 *  (unchanged): this function only runs via SetPlayerAvatarTransitionFlags/…ExtraState. */
function PlayerAvatarTransition_Surfing(objEvent: ObjectEvent): void {
  ObjectEventSetGraphicsId(objEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_SURFING));
  ObjectEventTurn(objEvent, objEvent.movementDirection);
  SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_SURFING);
  gFieldEffectArguments[0] = objEvent.currentCoordsX;
  gFieldEffectArguments[1] = objEvent.currentCoordsY;
  gFieldEffectArguments[2] = gPlayerAvatar.objectEventId;
  const spriteId = FieldEffectStart(FLDEFF_SURF_BLOB);
  objEvent.fieldEffectSpriteId = spriteId;
  ((globalThis as Record<string, unknown>).__SetSurfBlob_BobState as ((id: number, state: number) => void) | undefined)?.(spriteId, 1 /* BOB_PLAYER_AND_MON */);
}

/** 1:1 STRICT decomp `PlayerAvatarTransition_Underwater` (fpa.c:871):
 *    ObjectEventSetGraphicsId(Underwater) ; ObjectEventTurn(movementDir) ; StateMask(UNDERWATER) ;
 *    fieldEffectSpriteId = StartUnderwaterSurfBlobBobbing(objEvent->spriteId).
 *  Puts the avatar back in the DIVE (underwater) state when the transition machine is played on
 *  arrival at a MAP_TYPE_UNDERWATER map. StartUnderwaterSurfBlobBobbing lives in
 *  field_effect_helpers.ts → globalThis bridge (ESM anti-cycle). */
function PlayerAvatarTransition_Underwater(objEvent: ObjectEvent): void {
  ObjectEventSetGraphicsId(objEvent, GetPlayerAvatarGraphicsIdByStateId(PLAYER_AVATAR_STATE_UNDERWATER));
  ObjectEventTurn(objEvent, objEvent.movementDirection);
  SetPlayerAvatarStateMask(PLAYER_AVATAR_FLAG_UNDERWATER);
  const start = (globalThis as Record<string, unknown>).__StartUnderwaterSurfBlobBobbing as ((spriteId: number) => number) | undefined;
  if (start) objEvent.fieldEffectSpriteId = start(objEvent.spriteId);
}

/** 1:1 STRICT decomp `PlayerAvatarTransition_ReturnToField` (field_player_avatar.c:879):
 *    gPlayerAvatar.flags |= PLAYER_AVATAR_FLAG_CONTROLLABLE;
 *  Re-set CONTROLLABLE (= clears the forced movement for the first cycle after a transition /
 *  a map load). NO graphics dependency → ported in full. */
function PlayerAvatarTransition_ReturnToField(_objEvent: ObjectEvent): void {
  gPlayerAvatar.flags |= PLAYER_AVATAR_FLAG_CONTROLLABLE;
}

/** 1:1 STRICT decomp `PlayerAvatarTransition_Dummy` (field_player_avatar.c:827) — fishing/watering, no-op. */
function PlayerAvatarTransition_Dummy(_objEvent: ObjectEvent): void {
  // no-op (decomp)
}

/** 1:1 STRICT decomp `sPlayerAvatarTransitionFuncs[]` (field_player_avatar.c:214).
 *  Indexed by PLAYER_AVATAR_STATE_* (= bit position in transitionFlags). */
const sPlayerAvatarTransitionFuncs: ReadonlyArray<(objEvent: ObjectEvent) => void> = [
  PlayerAvatarTransition_Normal,        // [PLAYER_AVATAR_STATE_NORMAL]
  PlayerAvatarTransition_MachBike,      // [PLAYER_AVATAR_STATE_MACH_BIKE]
  PlayerAvatarTransition_AcroBike,      // [PLAYER_AVATAR_STATE_ACRO_BIKE]
  PlayerAvatarTransition_Surfing,       // [PLAYER_AVATAR_STATE_SURFING]
  PlayerAvatarTransition_Underwater,    // [PLAYER_AVATAR_STATE_UNDERWATER]
  PlayerAvatarTransition_ReturnToField, // [PLAYER_AVATAR_STATE_FIELD_MOVE]
  PlayerAvatarTransition_Dummy,         // [PLAYER_AVATAR_STATE_FISHING]
  PlayerAvatarTransition_Dummy,         // [PLAYER_AVATAR_STATE_WATERING]
];

/** 1:1 STRICT decomp `DoPlayerAvatarTransition` (field_player_avatar.c:811).
 *  Consumes `transitionFlags` bit-by-bit: for each set bit i, runs
 *  sPlayerAvatarTransitionFuncs[i] (state i), then resets transitionFlags to 0.
 *  Called each frame at the head of PlayerStep (no-op if transitionFlags==0). */
function DoPlayerAvatarTransition(): void {
  let flags = gPlayerAvatar.transitionFlags;
  if (flags !== 0) {
    for (let i = 0; i < sPlayerAvatarTransitionFuncs.length; i++, flags >>= 1) {
      if (flags & 1)
        sPlayerAvatarTransitionFuncs[i](gObjectEvents[gPlayerAvatar.objectEventId]);
    }
    gPlayerAvatar.transitionFlags = 0;
  }
}

// ─── 1:1 decomp `field_player_avatar.c` — FORCED MOVEMENT (step 3) ───────────
// Movement imposed by the terrain: ice (Slip), forced-walk tiles (Walk*),
// water currents (Pushed*ByCurrent), slides (Slide*), muddy slope (MuddySlope),
// secret base mats (MatJump/MatSpin). Gated by PLAYER_AVATAR_FLAG_CONTROLLABLE:
// after the 1st step, `PlayerAllowForcedMovementIfMovingSameDirection` clears CONTROLLABLE,
// which ARMS the forced movement check on each following tile (re-setting CONTROLLABLE =
// clears a cycle, via PlayerAvatarTransition_ReturnToField — step 4).

/** 1:1 STRICT decomp `ForcedMovement_None` (field_player_avatar.c:429).
 *  Leaves the forced state (FORCED_MOVE): re-enables the anim + unlocks the face. return FALSE
 *  (= 0 → PlayerStep proceeds with normal input). Also called by `CancelPlayerForcedMovement`. */
function ForcedMovement_None(): number {
  if (gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_FORCED_MOVE) {
    const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
    playerObjEvent.facingDirectionLocked = false;
    playerObjEvent.enableAnim = true;
    SetObjectEventDirection(playerObjEvent, playerObjEvent.facingDirection);
    gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_FORCED_MOVE;
  }
  return 0;  // FALSE
}

/** 1:1 STRICT decomp `DoForcedMovement` (field_player_avatar.c:443).
 *  Set FORCED_MOVE, test the collision in `direction`: collision NONE → moveFunc(dir) +
 *  runningState=MOVING + return TRUE; collision < STOP_SURFING (wall) → ForcedMovement_None +
 *  return FALSE (= blocked); otherwise (LEDGE_JUMP→PlayerJumpLedge, etc.) → MOVING + return TRUE. */
function DoForcedMovement(direction: number, moveFunc: (dir: number) => void): number {
  const playerAvatar = gPlayerAvatar;
  const collision = CheckForPlayerAvatarCollision(direction);

  playerAvatar.flags |= PLAYER_AVATAR_FLAG_FORCED_MOVE;
  if (collision) {
    ForcedMovement_None();
    if (collision < COLLISION_STOP_SURFING) {
      return 0;  // FALSE — wall: forced movement blocked.
    } else {
      if (collision === COLLISION_LEDGE_JUMP)
        PlayerJumpLedge(direction);
      playerAvatar.flags |= PLAYER_AVATAR_FLAG_FORCED_MOVE;
      playerAvatar.runningState = MOVING;
      return 1;  // TRUE
    }
  } else {
    playerAvatar.runningState = MOVING;
    moveFunc(direction);
    return 1;  // TRUE
  }
}

/** 1:1 STRICT decomp `DoForcedMovementInCurrentDirection` (field_player_avatar.c:473).
 *  disableAnim=TRUE (the walk anim is frozen → slides without moving the legs), then
 *  DoForcedMovement in the current `movementDirection`. Used by `ForcedMovement_Slip`. */
function DoForcedMovementInCurrentDirection(moveFunc: (dir: number) => void): number {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  playerObjEvent.disableAnim = true;
  return DoForcedMovement(playerObjEvent.movementDirection, moveFunc);
}

/** 1:1 STRICT decomp `ForcedMovement_Slip` (field_player_avatar.c:481) — ice: slides fast
 *  in the current direction, anim frozen. */
function ForcedMovement_Slip(): number {
  return DoForcedMovementInCurrentDirection(PlayerWalkFast);
}

/** 1:1 STRICT decomp `ForcedMovement_Walk*` (field_player_avatar.c:486-504) — forced-walk tiles
 *  (escalator-like): normal walking in an imposed direction. */
function ForcedMovement_WalkSouth(): number { return DoForcedMovement(DIR_SOUTH, PlayerWalkNormal); }
function ForcedMovement_WalkNorth(): number { return DoForcedMovement(DIR_NORTH, PlayerWalkNormal); }
function ForcedMovement_WalkWest(): number  { return DoForcedMovement(DIR_WEST,  PlayerWalkNormal); }
function ForcedMovement_WalkEast(): number  { return DoForcedMovement(DIR_EAST,  PlayerWalkNormal); }

/** 1:1 STRICT decomp `ForcedMovement_Pushed*ByCurrent` (field_player_avatar.c:506-524) —
 *  water currents (while surfing): pushed fast (RideWaterCurrent) in the current's direction. */
function ForcedMovement_PushedSouthByCurrent(): number { return DoForcedMovement(DIR_SOUTH, PlayerRideWaterCurrent); }
function ForcedMovement_PushedNorthByCurrent(): number { return DoForcedMovement(DIR_NORTH, PlayerRideWaterCurrent); }
function ForcedMovement_PushedWestByCurrent(): number  { return DoForcedMovement(DIR_WEST,  PlayerRideWaterCurrent); }
function ForcedMovement_PushedEastByCurrent(): number  { return DoForcedMovement(DIR_EAST,  PlayerRideWaterCurrent); }

/** 1:1 STRICT decomp `ForcedMovement_Slide` (field_player_avatar.c:526) — slides (ice puzzles):
 *  disableAnim + facingDirectionLocked (slides without turning or animating), imposed direction. */
function ForcedMovement_Slide(direction: number, moveFunc: (dir: number) => void): number {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  playerObjEvent.disableAnim = true;
  playerObjEvent.facingDirectionLocked = true;
  return DoForcedMovement(direction, moveFunc);
}

function ForcedMovement_SlideSouth(): number { return ForcedMovement_Slide(DIR_SOUTH, PlayerWalkFast); }
function ForcedMovement_SlideNorth(): number { return ForcedMovement_Slide(DIR_NORTH, PlayerWalkFast); }
function ForcedMovement_SlideWest(): number  { return ForcedMovement_Slide(DIR_WEST,  PlayerWalkFast); }
function ForcedMovement_SlideEast(): number  { return ForcedMovement_Slide(DIR_EAST,  PlayerWalkFast); }

/** 1:1 STRICT decomp `ForcedMovement_MatJump`/`ForcedMovement_MatSpin` (field_player_avatar.c:555).
 *  Jump/spin mats of the secret bases. The task machine (`DoPlayerMatJump`/
 *  `DoPlayerMatSpin`) is the SECRET BASE feature (step 5); the test (IsSecretBaseJumpMat/
 *  SpinMat) is wired 1:1 in the table → the dispatch activates as soon as step 5 brings the
 *  tasks. return TRUE (= forced movement triggered). */
function ForcedMovement_MatJump(): number { DoPlayerMatJump(); return 1; }
function ForcedMovement_MatSpin(): number { DoPlayerMatSpin(); return 1; }

/** 1:1 STRICT decomp `ForcedMovement_MuddySlope` (field_player_avatar.c:567) — muddy slope:
 *  if we are not climbing (movementDirection != NORTH) OR we are not at FASTEST speed (mach
 *  bike) → we are pushed back SOUTH (slides down). On foot GetPlayerSpeed=NORMAL<FASTEST
 *  → always pushed back. Otherwise (mach bike at full throttle northward) → FALSE (we get over it). */
function ForcedMovement_MuddySlope(): number {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (playerObjEvent.movementDirection !== DIR_NORTH || GetPlayerSpeed() < PLAYER_SPEED_FASTEST) {
    Bike_UpdateBikeCounterSpeed(0);
    playerObjEvent.facingDirectionLocked = true;
    return DoForcedMovement(DIR_SOUTH, PlayerWalkFast);
  } else {
    return 0;  // FALSE
  }
}

/** 1:1 STRICT decomp `sForcedMovementTestFuncs[NUM_FORCED_MOVEMENTS]` (field_player_avatar.c:144).
 *  Index i: if the test passes, `GetForcedMovementByMetatileBehavior` returns i+1. */
const sForcedMovementTestFuncs: ReadonlyArray<(mb: number) => boolean> = [
  MetatileBehavior_IsTrickHouseSlipperyFloor,
  MetatileBehavior_IsIce_2,
  MetatileBehavior_IsWalkSouth,
  MetatileBehavior_IsWalkNorth,
  MetatileBehavior_IsWalkWest,
  MetatileBehavior_IsWalkEast,
  MetatileBehavior_IsSouthwardCurrent,
  MetatileBehavior_IsNorthwardCurrent,
  MetatileBehavior_IsWestwardCurrent,
  MetatileBehavior_IsEastwardCurrent,
  MetatileBehavior_IsSlideSouth,
  MetatileBehavior_IsSlideNorth,
  MetatileBehavior_IsSlideWest,
  MetatileBehavior_IsSlideEast,
  MetatileBehavior_IsWaterfall,
  MetatileBehavior_IsSecretBaseJumpMat,
  MetatileBehavior_IsSecretBaseSpinMat,
  MetatileBehavior_IsMuddySlope,
];

/** 1:1 STRICT decomp `sForcedMovementFuncs[NUM_FORCED_MOVEMENTS + 1]` (field_player_avatar.c:167).
 *  Index 0 = ForcedMovement_None; index i+1 = handler of test i. Decomp note: TrickHouse +
 *  Ice_2 share ForcedMovement_Slip, Waterfall shares ForcedMovement_PushedSouthByCurrent. */
const sForcedMovementFuncs: ReadonlyArray<() => number> = [
  ForcedMovement_None,
  ForcedMovement_Slip,                    // TrickHouseSlipperyFloor
  ForcedMovement_Slip,                    // Ice_2
  ForcedMovement_WalkSouth,
  ForcedMovement_WalkNorth,
  ForcedMovement_WalkWest,
  ForcedMovement_WalkEast,
  ForcedMovement_PushedSouthByCurrent,
  ForcedMovement_PushedNorthByCurrent,
  ForcedMovement_PushedWestByCurrent,
  ForcedMovement_PushedEastByCurrent,
  ForcedMovement_SlideSouth,
  ForcedMovement_SlideNorth,
  ForcedMovement_SlideWest,
  ForcedMovement_SlideEast,
  ForcedMovement_PushedSouthByCurrent,    // Waterfall
  ForcedMovement_MatJump,
  ForcedMovement_MatSpin,
  ForcedMovement_MuddySlope,
];

/** 1:1 STRICT decomp `GetForcedMovementByMetatileBehavior` (field_player_avatar.c:412).
 *  ONLY if CONTROLLABLE is CLEAR (= forced movement armed after the 1st step): scans the
 *  18 tests against the player's `currentMetatileBehavior`, returns i+1 on the first match, else 0. */
function GetForcedMovementByMetatileBehavior(): number {
  if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_CONTROLLABLE)) {
    const metatileBehavior = gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior;
    for (let i = 0; i < sForcedMovementTestFuncs.length; i++) {
      if (sForcedMovementTestFuncs[i](metatileBehavior))
        return i + 1;
    }
  }
  return 0;
}

/** 1:1 STRICT decomp `TryDoMetatileBehaviorForcedMovement` (field_player_avatar.c:407):
 *    return sForcedMovementFuncs[GetForcedMovementByMetatileBehavior()]();
 *  Called by PlayerStep BEFORE the keyboard input: if non-zero (forced movement triggered),
 *  PlayerStep SKIPS MovePlayerAvatarUsingKeypadInput (the terrain has priority). */
function TryDoMetatileBehaviorForcedMovement(): number {
  return sForcedMovementFuncs[GetForcedMovementByMetatileBehavior()]();
}

/** 1:1 STRICT decomp `DoPlayerMatJump` (field_player_avatar.c:1527) — jump mats of secret
 *  bases. Task machine (CreateTask + sPlayerAvatarSecretBaseMatJump) = SECRET
 *  BASE feature, ported at step 5. The IsSecretBaseJumpMat test is wired → activates at step 5. */
function DoPlayerMatJump(): void {
  // step 5 (secret base — task DoPlayerAvatarSecretBaseMatJump) — not yet ported.
}

/** 1:1 STRICT decomp `DoPlayerMatSpin` (field_player_avatar.c:1559) — spin mats of
 *  secret bases. 5-step task machine = SECRET BASE feature, ported at step 5. */
function DoPlayerMatSpin(): void {
  // step 5 (secret base — task PlayerAvatar_DoSecretBaseMatSpin) — not yet ported.
}

// ═══════════════════════════════════════════════════════════════════════════
// Warp spin (DoPlayerSpinEntrance/Exit) — 1:1 decomp field_player_avatar.c:2063-2226.
// The player spins on the spot (facing cycle S→W→E→N via face-direction held
// movements) while rising (exit, leaves the screen) / descending (entrance, lands
// back on the ground). Used by the "spin" warps (Teleport, special rooms).
// Task data (1:1 #define :2077-2085): [0]=tState [1]=tSpinDelayTimer [2]=tSpeed
// [3]=tCurY [4]=tDestY [5]=tStartDir [6]=tPriority [7]=tSubpriority [8]=tGroundTimer.
//
// ⚠️ PORT IN PROGRESS — NOT YET WIRED TO A WARP (dormant functions). Status:
//   ✅ 1:1 logic + tasks ticked (signature `(task: DecompTask)`).
//   ✅ vertical arc adapted for M3: the decomp manipulates `sprite->y` but our player sprite
//      is resynced every frame by UpdateObjectEvents (slot→sprite) → we go through
//      `sprite.y2` (additive offset, like _tickJump). A/B: y2 -117→0. ✔
//   ❌ M3 DEBT: the ROTATION (face cycle via `ObjectEventForceSetHeldMovement`)
//      does NOT rotate — the player's forced held movement is never EXECUTED
//      (only `ScriptMovement_MoveObjects` ticks held movements, by registration;
//      the decomp runs them via the general object-event tick). To resolve:
//      execute the player's forced held movement every frame (a reusable M3 fix for
//      other player-movement features) → THEN wire to EventScript_UseTeleport
//      + spin warps (MB_*), A/B on spin tiles.
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `sSpinStartFacingDir` (field_player_avatar.c) — DIR_NONE by default. */
let sSpinStartFacingDir = DIR_NONE;

/** 1:1 decomp `SetSpinStartFacingDir` (field_player_avatar.c:2063). */
export function SetSpinStartFacingDir(direction: number): void {
  sSpinStartFacingDir = direction;
}

/** 1:1 decomp `GetSpinStartFacingDir` (field_player_avatar.c:2068). */
function GetSpinStartFacingDir(): number {
  if (sSpinStartFacingDir === DIR_NONE) return DIR_SOUTH;
  return sSpinStartFacingDir;
}

/** 1:1 decomp `sSpinDirections[]` (field_player_avatar.c:2150). */
const sSpinDirections: ReadonlyArray<number> = [DIR_SOUTH, DIR_WEST, DIR_EAST, DIR_NORTH, DIR_SOUTH];

/** 1:1 decomp `TrySpinPlayerForWarp` (field_player_avatar.c:2215). Every 8 frames,
 *  advances the facing one step in sSpinDirections (face-direction held movement) →
 *  the "spin" effect. `data[delayIdx]` = &tSpinDelayTimer. Returns the current/new facing. */
function TrySpinPlayerForWarp(object: ObjectEvent, data: number[], delayIdx: number): number {
  if (data[delayIdx] < 8 && ++data[delayIdx] < 8)
    return object.facingDirection;
  if (!ObjectEventCheckHeldMovementStatus(object))
    return object.facingDirection;
  ObjectEventForceSetHeldMovement(object, GetFaceDirectionMovementAction(sSpinDirections[object.facingDirection]));
  data[delayIdx] = 0;
  return sSpinDirections[object.facingDirection];
}

/** 1:1 decomp `Task_DoPlayerSpinExit` (field_player_avatar.c:2087) — spin while rising off screen. */
function Task_DoPlayerSpinExit(task: DecompTask): void {
  const rt = getRuntime();
  const object = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!object) return;
  const sprite = rt.gSprites[object.spriteId];
  if (!sprite) return;
  const oam = rt.gba.oam[sprite.oamIndex];
  const data = task.data;
  // case 0 (Init) — 1:1 decomp: fallthrough to case 1 (same frame).
  if (data[0] === 0) {
    if (!ObjectEventClearHeldMovementIfFinished(object)) return;
    SetSpinStartFacingDir(object.facingDirection);
    data[1] = 0;
    data[2] = 1;
    data[3] = ((sprite.y + sprite.y2) & 0xFFFF) << 4;
    data[4] = sprite.y;  // [M3] base resting y (cf. y2 note below)
    sprite.y2 = 0;
    CameraObjectFreeze();
    object.fixedPriority = true;
    oam.priority = 0;
    sprite.subpriority = 0;
    sprite.subspriteMode = 'off';  // SUBSPRITES_OFF
    data[0] = 1;
  }
  switch (data[0]) {
    case 1:  // Spin while rising
      TrySpinPlayerForWarp(object, data, 1);
      data[3] -= data[2];
      data[2] += 3;
      // [M3] sprite.y is resynced every frame by UpdateObjectEvents (slot→sprite) →
      // we apply the vertical arc via sprite.y2 (additive offset that survives, like
      // _tickJump). data[4] = base resting y; the decomp's absolute arc = data[3]>>4.
      sprite.y2 = (data[3] >> 4) - data[4];
      if ((data[3] >> 4) + (gTotalCamera.pixelOffsetY | 0) < -32)
        data[0] = 2;
      break;
    case 2:
      DestroyTask(task.taskId);
      break;
  }
}

/** 1:1 decomp `Task_DoPlayerSpinEntrance` (field_player_avatar.c:2152) — spin while falling back to the ground. */
function Task_DoPlayerSpinEntrance(task: DecompTask): void {
  const rt = getRuntime();
  const object = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!object) return;
  const sprite = rt.gSprites[object.spriteId];
  if (!sprite) return;
  const oam = rt.gba.oam[sprite.oamIndex];
  const data = task.data;
  // case 0 (Init) — 1:1 decomp: fallthrough to case 1 (same frame).
  if (data[0] === 0) {
    // 1:1 decomp: the starting facing is never set for this warp type,
    // so the player always comes out facing SOUTH (ROM behaviour, possibly intended).
    data[5] = GetSpinStartFacingDir();
    ObjectEventForceSetHeldMovement(object, GetFaceDirectionMovementAction(sSpinDirections[data[5]]));
    data[1] = 0;
    data[2] = 116;
    data[4] = sprite.y;
    data[6] = oam.priority ?? 2;
    data[7] = sprite.subpriority;
    data[3] = -(((sprite.y2 & 0xFFFF)) + 32) * 16;
    sprite.y2 = 0;
    CameraObjectFreeze();
    object.fixedPriority = true;
    oam.priority = 1;
    sprite.subpriority = 0;
    sprite.subspriteMode = 'off';
    data[0] = 1;
  }
  switch (data[0]) {
    case 1:  // Spin while descending
      TrySpinPlayerForWarp(object, data, 1);
      data[3] += data[2];
      data[2] -= 3;
      if (data[2] < 4) data[2] = 4;
      // [M3] vertical arc via sprite.y2 (sprite.y resynced by UpdateObjectEvents);
      // data[4] = tDestY = base resting y. y2 = decomp absolute arc - base.
      sprite.y2 = (data[3] >> 4) - data[4];
      if ((data[3] >> 4) >= data[4]) {
        sprite.y2 = 0;
        data[8] = 0;
        data[0]++;
      }
      break;
    case 2:  // Spin on ground
      TrySpinPlayerForWarp(object, data, 1);
      if (++data[8] > 8) data[0]++;
      break;
    case 3:  // Spin until facing original direction
      if (data[5] === TrySpinPlayerForWarp(object, data, 1)) {
        object.fixedPriority = false;
        oam.priority = data[6];
        sprite.subpriority = data[7];
        CameraObjectReset();
        DestroyTask(task.taskId);
      }
      break;
  }
}

/** 1:1 decomp `DoPlayerSpinEntrance` (field_player_avatar.c:2130). */
export function DoPlayerSpinEntrance(): void {
  const task = GetTask(CreateTask(Task_DoPlayerSpinEntrance, 0));
  if (task) Task_DoPlayerSpinEntrance(task);
}

/** 1:1 decomp `IsPlayerSpinEntranceActive` (field_player_avatar.c:2135). */
export function IsPlayerSpinEntranceActive(): boolean {
  return FuncIsActiveTask(Task_DoPlayerSpinEntrance);
}

/** 1:1 decomp `DoPlayerSpinExit` (field_player_avatar.c:2140). */
export function DoPlayerSpinExit(): void {
  const task = GetTask(CreateTask(Task_DoPlayerSpinExit, 0));
  if (task) Task_DoPlayerSpinExit(task);
}

/** 1:1 decomp `IsPlayerSpinExitActive` (field_player_avatar.c:2145). */
export function IsPlayerSpinExitActive(): boolean {
  return FuncIsActiveTask(Task_DoPlayerSpinExit);
}

/** 1:1 STRICT decomp `CancelPlayerForcedMovement` (field_player_avatar.c:1201):
 *    ForcedMovement_None();
 *  Leaves the forced state (used by scripts/warps). */
export function CancelPlayerForcedMovement(): void {
  ForcedMovement_None();
}

/** 1:1 decomp `StopPlayerAvatar` (field_player_avatar.c:1206):
 *    playerObjEvent = &gObjectEvents[gPlayerAvatar.objectEventId];
 *    npc_clear_strange_bits(playerObjEvent);
 *    SetObjectEventDirection(playerObjEvent, playerObjEvent->facingDirection);
 *    if (TestPlayerAvatarFlags(MACH_BIKE | ACRO_BIKE)) { Bike_HandleBumpySlopeJump(); Bike_UpdateBikeCounterSpeed(0); } */
export function StopPlayerAvatar(): void {
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];

  npc_clear_strange_bits(playerObjEvent);
  SetObjectEventDirection(playerObjEvent, playerObjEvent.facingDirection);
  if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_MACH_BIKE | PLAYER_AVATAR_FLAG_ACRO_BIKE)) {
    Bike_HandleBumpySlopeJump();
    Bike_UpdateBikeCounterSpeed(0);
  }
}

/** 1:1 STRICT decomp `TryInterruptObjectEventSpecialAnim` (field_player_avatar.c:355).
 *  THE GATE of PlayerStep (replaces the home-built counters). If a held movement is in progress AND
 *  NOT finished → return TRUE (PlayerStep does NOTHING this frame; the step advances on its own via
 *  TickObjectEventMovements). `ObjectEventClearHeldMovementIfFinished` clears the held when it is
 *  FINISHED and returns truthy → the `&&` short-circuits → return FALSE → gate open: THAT is
 *  what opens the gate at the end of the step (and lets PlayerSetAnimId re-set via its guard
 *  `!PlayerIsAnimActive()`). Interruptible exception: WALK_IN_PLACE_SLOW (collide bump, id ∈
 *  ]WALK_FAST_RIGHT, WALK_IN_PLACE_NORMAL_DOWN[ = 0x19..0x1C) → if the direction changes or
 *  the wall has disappeared (static collision NONE), we interrupt the bump (clear + return FALSE). */
function TryInterruptObjectEventSpecialAnim(playerObjEvent: ObjectEvent, direction: number): number {
  if (ObjectEventIsMovementOverridden(playerObjEvent)
   && !ObjectEventClearHeldMovementIfFinished(playerObjEvent)) {
    const heldMovementActionId = ObjectEventGetHeldMovementActionId(playerObjEvent);
    if (heldMovementActionId > MOVEMENT_ACTION_WALK_FAST_RIGHT
     && heldMovementActionId < MOVEMENT_ACTION_WALK_IN_PLACE_NORMAL_DOWN) {
      if (direction === DIR_NONE) {
        return 1;  // TRUE
      }
      if (playerObjEvent.movementDirection !== direction) {
        ObjectEventClearHeldMovement(playerObjEvent);
        return 0;  // FALSE
      }
      if (CheckForPlayerAvatarStaticCollision(direction) === COLLISION_NONE) {
        ObjectEventClearHeldMovement(playerObjEvent);
        return 0;  // FALSE
      }
    }
    return 1;  // TRUE — gate: held in progress → PlayerStep does nothing this frame.
  }
  return 0;  // FALSE — held finished (cleared) OR none → proceed.
}

/** 1:1 STRICT decomp `npc_clear_strange_bits` (field_player_avatar.c:380):
 *    objEvent->inanimate = FALSE; objEvent->disableAnim = FALSE;
 *    objEvent->facingDirectionLocked = FALSE; gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_DASH; */
function npc_clear_strange_bits(objEvent: ObjectEvent): void {
  objEvent.inanimate = false;
  objEvent.disableAnim = false;
  objEvent.facingDirectionLocked = false;
  gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_DASH;
  gPlayerAvatar.dashing = false;  // mirror of DASH for GetPlayerSpeed (re-set by PlayerNotOnBikeMoving).
}

/** 1:1 STRICT decomp `MovePlayerAvatarUsingKeypadInput` (field_player_avatar.c:559):
 *    if (flags & (MACH_BIKE | ACRO_BIKE)) MovePlayerOnBike(...); else MovePlayerNotOnBike(...); */
function MovePlayerAvatarUsingKeypadInput(direction: number, newKeys: number, heldKeys: number): void {
  if (gPlayerAvatar.flags & (PLAYER_AVATAR_FLAG_MACH_BIKE | PLAYER_AVATAR_FLAG_ACRO_BIKE))
    MovePlayerOnBike(direction, newKeys, heldKeys);
  else
    MovePlayerNotOnBike(direction, heldKeys);
}

/** 1:1 STRICT decomp `PlayerAllowForcedMovementIfMovingSameDirection` (field_player_avatar.c:570):
 *    if (gPlayerAvatar.runningState == MOVING) gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_CONTROLLABLE; */
function PlayerAllowForcedMovementIfMovingSameDirection(): void {
  if (gPlayerAvatar.runningState === MOVING) {
    gPlayerAvatar.flags &= ~PLAYER_AVATAR_FLAG_CONTROLLABLE;
  }
}

/** 1:1 STRICT decomp `CheckMovementInputNotOnBike` (field_player_avatar.c:589):
 *  WRITES gPlayerAvatar.runningState AND returns it. DIR_NONE → NOT_MOVING;
 *  dir != GetPlayerMovementDirection() && runningState != MOVING → TURN_DIRECTION; else MOVING. */
function CheckMovementInputNotOnBike(direction: number): number {
  if (direction === DIR_NONE) {
    return gPlayerAvatar.runningState = NOT_MOVING;
  } else if (direction !== GetPlayerMovementDirection() && gPlayerAvatar.runningState !== MOVING) {
    return gPlayerAvatar.runningState = TURN_DIRECTION;
  } else {
    return gPlayerAvatar.runningState = MOVING;
  }
}

/** 1:1 STRICT decomp `PlayerNotOnBikeTurningInPlace` (field_player_avatar.c:603):
 *    PlayerTurnInPlace(direction); */
function PlayerNotOnBikeTurningInPlace(direction: number, _heldKeys: number): void {
  PlayerTurnInPlace(direction);
}

/** 1:1 STRICT decomp `PlayerNotOnBikeMoving` (field_player_avatar.c:608).
 *  collision = CheckForPlayerAvatarCollision(dir); LEDGE_JUMP→PlayerJumpLedge; (faraway Mew
 *  skip); otherwise `(u8)(collision - COLLISION_STOP_SURFING) > 3`→PlayerNotOnBikeCollide;
 *  SURFING→PlayerWalkFast; (B & FLAG_SYS_B_DASH & !IsRunningDisallowed)→PlayerRun+DASH;
 *  else→PlayerWalkNormal. ⚠️ The `> 3` is u8 arithmetic (wraparound): for a normal wall
 *  (collision 2 or 4), `(2-5)&0xFF = 253 > 3` → bump; for 5/6/7/8 (stop-surf/ledge/boulder/
 *  rotating-gate) → no bump (handled elsewhere). The `& 0xFF` mirrors the u8 decomp. */
function PlayerNotOnBikeMoving(direction: number, heldKeys: number): void {
  const collision = CheckForPlayerAvatarCollision(direction);

  if (collision) {
    if (collision === COLLISION_LEDGE_JUMP) {
      PlayerJumpLedge(direction);
      return;
    } else {
      // Faraway Island Mew (special fleeing collision) — ported with Faraway Island; no-op elsewhere.
      const adjustedCollision = (collision - COLLISION_STOP_SURFING) & 0xFF;
      if (adjustedCollision > 3) {
        PlayerNotOnBikeCollide(direction);
      }
      return;
    }
  }

  if (gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_SURFING) {
    // same speed as run
    PlayerWalkFast(direction);
    return;
  }

  if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_UNDERWATER)
   && (heldKeys & B_BUTTON) && FlagGet('FLAG_SYS_B_DASH')
   && !IsRunningDisallowed(gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior)) {
    PlayerRun(direction);
    gPlayerAvatar.flags |= PLAYER_AVATAR_FLAG_DASH;
    gPlayerAvatar.dashing = true;  // DASH mirror for GetPlayerSpeed.
    return;
  } else {
    PlayerWalkNormal(direction);
  }
}

/** 1:1 STRICT decomp `sPlayerNotOnBikeFuncs[]` (field_player_avatar.c) — indexed by
 *  the return of `CheckMovementInputNotOnBike` (NOT_MOVING/TURN_DIRECTION/MOVING). */
const sPlayerNotOnBikeFuncs: ReadonlyArray<(direction: number, heldKeys: number) => void> = [
  PlayerNotOnBikeNotMoving,       // [NOT_MOVING]
  PlayerNotOnBikeTurningInPlace,  // [TURN_DIRECTION]
  PlayerNotOnBikeMoving,          // [MOVING]
];

/** 1:1 STRICT decomp `MovePlayerNotOnBike` (field_player_avatar.c:583):
 *    sPlayerNotOnBikeFuncs[CheckMovementInputNotOnBike(direction)](direction, heldKeys); */
function MovePlayerNotOnBike(direction: number, heldKeys: number): void {
  sPlayerNotOnBikeFuncs[CheckMovementInputNotOnBike(direction)](direction, heldKeys);
}

/** 1:1 STRICT decomp `PlayerStep` (field_player_avatar.c:332). Pure MOVEMENT state machine:
 *  no warp/encounter/coord/interaction here (they live in ProcessPlayerFieldInput, which
 *  runs BEFORE PlayerStep in DoCB1_Overworld). `direction` = inputStruct.dpadDirection. */
export function PlayerStep(direction: number, newKeys: number, heldKeys: number): void {
  if (gPlayerAvatar.spriteId < 0) return;

  // 1:1 decomp `field_player_avatar.c:PlayerAvatarTransition_*`: if controls
  // are locked (= a script is running, dialogue open, etc.), no input. The
  // sprite stays NOT_MOVING until UnlockPlayerFieldControls is
  // called by release/releaseall. If the player was mid-step, let
  // the step finish (= tile-bound) then freeze.
  if (ArePlayerFieldControlsLocked()) {
    // Phase 4.6: forceMovement priority. 1:1 decomp `Task_DoDoorWarp` /
    // `Task_ExitDoor` / `Task_ExitNonAnimDoor` which call `ObjectEventSetHeldMovement`
    // to walk the player UP/DOWN automatically before/after the warp. If there is no
    // active step + forceMovement set → start a step in that direction.
    // ⚠️ Gate = `stepFramesLeft === 0` (= no step IN PROGRESS), NOT `runningState !== MOVING`.
    // BUG carried into the port (2026-06-21): if we turn toward a door EXACTLY when a sideways step ends, the
    // step ends (stepFramesLeft→0) but runningState stays MOVING (the reset had not happened
    // before the door-warp lock engaged). With the old proxy `runningState !== MOVING`, branch
    // 1 (start the forced step) NEVER fired → forceMovement never consumed nor cleared
    // → the door-warp task polls forceMovement===DIR_NONE forever → player FROZEN. `stepFramesLeft
    // === 0` is the real discriminant of "no step in progress" (the normal case rs=NOT_MOVING works
    // the same way: sfl is 0 there). Repro: walk left → press up toward the Pokémon Center door.
    if (gPlayerAvatar.forceMovement !== DIR_NONE && gPlayerAvatar.stepFramesLeft === 0) {
      // 1:1 decomp: facing via SetObjectEventDirection (= single source slot).
      SetObjectEventDirection(gObjectEvents[gPlayerAvatar.objectEventId], gPlayerAvatar.forceMovement);
      gPlayerAvatar.runningState = MOVING;
      // tileTransitionState derived 1:1 by UpdatePlayerAvatarTransitionState (from the held).
      gPlayerAvatar.stepFramesLeft = 16;
      gPlayerAvatar.stepDirection = gPlayerAvatar.forceMovement;
      // [M3-C3.2c] 1:1 decomp `Task_ExitDoor` case 1 (field_screen_effect.c:338) /
      // `Task_ExitNonAnimDoor` case 1 (386): the forced walk advances worldX/Y via a
      // held WALK_NORMAL (ObjectEventSetHeldMovement), executed by TickObjectEventMovements
      // → _NpcTakeStep → the CameraObject follows. Replaces the old manual camera driver
      // (dead: overwritten by CameraUpdateCallback) + the AdvancePlayerSpriteWorldPos bridge
      // (removed). gPlayerAvatar.stepFramesLeft (above) stays to render the walk anim
      // (player sprite decoupled from the slot → updateSpriteFrame reads gPlayerAvatar).
      {
        const fmSlot = gObjectEvents[gPlayerAvatar.objectEventId];
        if (fmSlot && fmSlot.active && fmSlot.isPlayer) {
          ObjectEventClearHeldMovementIfActive(fmSlot);
          ObjectEventSetHeldMovement(fmSlot, GetWalkNormalMovementAction(gPlayerAvatar.forceMovement));
        }
      }
    } else if (gPlayerAvatar.runningState === MOVING && gPlayerAvatar.stepFramesLeft > 0) {
      // Finish current step (= 1:1 decomp player can't be locked mid-step,
      // OR a step forced via forceMovement that just started above).
      gPlayerAvatar.stepFramesLeft--;
      if (gPlayerAvatar.stepFramesLeft === 0) {
        // 1:1 STRICT decomp `field_player_avatar.c`: PlayerStep NEVER touches
        // `gSaveBlock1Ptr->pos`. Only `CameraMove` (= fieldmap.c:649) mutates
        // pos via CameraUpdate at the tile boundary. At this point, pos = post-step
        // since CameraMove has already been called during the frames of the step.
        gPlayerAvatar.runningState = NOT_MOVING;
        // tileTransitionState derived 1:1 by UpdatePlayerAvatarTransitionState (from the held).
        gPlayerAvatar.stepDirection = DIR_NONE;
        gPlayerAvatar.walkAnimAlt = (gPlayerAvatar.walkAnimAlt ^ 1) as 0 | 1;
        // Clear forceMovement after the step is done → the scene waits for this for the next phase.
        gPlayerAvatar.forceMovement = DIR_NONE;
      }
    } else if (
      gPlayerAvatar.forceMovement === DIR_NONE
      && gObjectEvents[gPlayerAvatar.objectEventId]
      && ObjectEventIsHeldMovementActive(gObjectEvents[gPlayerAvatar.objectEventId])
      && !gObjectEvents[gPlayerAvatar.objectEventId].heldMovementFinished
    ) {
      // [M3-C3.4] Scripted movement active on the player slot (1:1 script_movement.c):
      // the position advances via TickObjectEventMovements (held movement) → the CameraObject
      // follows the sprite. We mirror "moving" onto gPlayerAvatar to skip the
      // defensive cam↔player check of MainCB2_Overworld (which only targets the desync when stopped:
      // runningState=NOT_MOVING). The walk/jump anim is rendered by updateSpriteFrame
      // (reads GetHeldMovementVisual of the slot). A held that is finished-but-not-cleared (door warp
      // finished, or a transition frame between 2 actions) does not match (heldMovementFinished).
      gPlayerAvatar.runningState = MOVING;
      gPlayerAvatar.collideFramesLeft = 0;
    } else if (gPlayerAvatar.forceMovement === DIR_NONE) {
      // No step + no force + no scripted movement → freeze player.
      gPlayerAvatar.runningState = NOT_MOVING;
      gPlayerAvatar.collideFramesLeft = 0;  // = no bump anim during lock
    }
    return;
  }

  // [step 1b-iii] PURE on-foot movement state machine (1:1 decomp field_player_avatar.c:332).
  // The step advances via the held movement (TickObjectEventMovements, independent); the gate =
  // TryInterruptObjectEventSpecialAnim (clears the finished held → opens the gate at the end of the step).
  // No warp/encounter/coord/interaction here: they live in ProcessPlayerFieldInput
  // (field-control-avatar.ts), which runs BEFORE PlayerStep in DoCB1_Overworld, gated by
  // tileTransitionState. The stepFramesLeft/turnFramesLeft/collideFramesLeft counters are no longer
  // used on this path (the lock branch above keeps them for the forced door-walk).
  const playerObjEvent = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!playerObjEvent || !playerObjEvent.active || !playerObjEvent.isPlayer) return;
  // HideShowWarpArrow(playerObjEvent): driven by the scene (OverworldScene), status quo.
  if (gPlayerAvatar.preventStep === false) {
    Bike_TryAcroBikeHistoryUpdate(newKeys, heldKeys);
    if (TryInterruptObjectEventSpecialAnim(playerObjEvent, direction) === 0) {
      npc_clear_strange_bits(playerObjEvent);
      DoPlayerAvatarTransition();
      if (TryDoMetatileBehaviorForcedMovement() === 0) {
        MovePlayerAvatarUsingKeypadInput(direction, newKeys, heldKeys);
        PlayerAllowForcedMovementIfMovingSameDirection();
      }
    }
  }
}

/** Resets the player avatar (= OAM + state cleanup). Called on a map switch.
 *  Phase 4.6 (warps) will wire this up. */
export function DestroyPlayerAvatar(rt: DecompRuntime): void {
  if (gPlayerAvatar.spriteId < 0) return;
  const sprite = rt.gSprites[gPlayerAvatar.spriteId];
  if (sprite) {
    rt.gba.oam[sprite.oamIndex].visible = false;
    sprite.inUse = false;
  }
  // [M3] The player slot OWNS the sprite (unified) → also clear its link so as not to
  // leave a destroyed spriteId (otherwise destroyAllNpcSprites/UpdateObjectEvents would read it back).
  const playerSlot = gObjectEvents[gPlayerAvatar.objectEventId];
  if (playerSlot) playerSlot.spriteId = -1;
  gPlayerAvatar.spriteId = -1;
  gPlayerAvatar.runningState = NOT_MOVING;
  gPlayerAvatar.stepFramesLeft = 0;
}

/** 1:1 STRICT decomp `SetPlayerInvisibility(bool8 invisible)` (field_player_avatar.c):
 *    gObjectEvents[gPlayerAvatar.objectEventId].invisible = invisible;
 *
 *  Used by Task_DoDoorWarp (hide the player INSIDE the door before it closes)
 *  and Task_ExitDoor / Task_ExitNonAnimDoor (hide during the fade-in). Called with `false`
 *  (= invisible) before the close/fade, `true` right after, just before the forceMovement walk.
 *
 *  ⚠️ FIX: we set the flag of the object-event SLOT, NOT the sprite directly. Since
 *  the M3 unification, the player sprite belongs to the slot and `UpdateObjectEvents`
 *  resyncs `slot.invisible → sprite.invisible` EVERY frame. The old
 *  `rt.setSpriteInvisible(...)` was therefore overwritten on the next frame (slot.invisible
 *  stayed false) → the player sprite REAPPEARED while the door closed
 *  ("it does not disappear when the door opens"). Setting the slot = 1:1 + the sync handles it. */
export function SetPlayerVisibility(_rt: DecompRuntime, visible: boolean): void {
  const slot = gObjectEvents[gPlayerAvatar.objectEventId];
  if (!slot) return;
  slot.invisible = !visible;
}

// ═══════════════════════════════════════════════════════════════════════════
// Warp arrow driver `HideShowWarpArrow` — 1:1 decomp field_player_avatar.c:1428
// (formerly engine/field/field-effect-arrow.ts, merged here = its real .c). The FldEff
// arrow (CreateWarpArrowSprite:175/ShowWarpArrowSprite:193/SetSpriteInvisible:188)
// live in field_effect_helpers.c (imported with aliases); the predicates
// MetatileBehavior_Is*ArrowWarp in metatile_behavior.c (imported).
// ═══════════════════════════════════════════════════════════════════════════

const MAX_SPRITES = 64;

/** spriteId of the arrow (1:1 decomp: objectEvent->warpArrowSpriteId; our driver
 *  keeps it as a module-global, created at map load). MAX_SPRITES = none. */
let _arrowSpriteId = MAX_SPRITES;

// Reset hook: cleared at ResetSpriteData (1:1 decomp: all sprite.inUse=FALSE).
// Our external _arrowSpriteId has no such automatic propagation → without this hook, after
// a reset (bag/menu/warp) it stays STALE and a DestroyWarpArrowSprite would overwrite an
// OTHER sprite (slot reused by a respawned NPC). See the "half of mom" bug (informal name).
(() => {
  const g = globalThis as Record<string, unknown>;
  const callbacks = (g.__spriteResetCallbacks as Array<() => void> | undefined) ?? [];
  callbacks.push(() => { _arrowSpriteId = MAX_SPRITES; });
  g.__spriteResetCallbacks = callbacks;
})();

/** Debug helper exposed on globalThis (devtools console). */
export function getArrowState(): { spriteId: number } | null {
  return _arrowSpriteId === MAX_SPRITES ? null : { spriteId: _arrowSpriteId };
}
(globalThis as Record<string, unknown>).getArrowState = getArrowState;

/** 1:1 decomp `CreateWarpArrowSprite` (field_effect_helpers.c:175) — wrapper: preloads
 *  the asset (platform concern) then creates the sprite via the mirror. To call at map load. */
export async function CreateWarpArrowSprite(rt: DecompRuntime): Promise<number> {
  if (_arrowSpriteId !== MAX_SPRITES) DestroyWarpArrowSprite(rt);
  await preloadWarpArrowEffect(rt);
  _arrowSpriteId = _CreateWarpArrowSprite(rt);
  return _arrowSpriteId;
}

/** Cleanup on map switch (= 1:1 DestroyWarpArrowSprite). */
export function DestroyWarpArrowSprite(rt: DecompRuntime): void {
  if (_arrowSpriteId === MAX_SPRITES) return;
  const sprite = rt.gSprites[_arrowSpriteId];
  if (sprite) {
    rt.gba.oam[sprite.oamIndex].visible = false;
    sprite.inUse = false;
  }
  _arrowSpriteId = MAX_SPRITES;
}

/** Direction → check fn 1:1 decomp `sArrowWarpMetatileBehaviorChecks2`
 *  (field_player_avatar.c:294-300). */
const ARROW_CHECKS: Record<number, (b: number) => boolean> = {
  [_DIR_SOUTH]: MetatileBehavior_IsSouthArrowWarp,
  [_DIR_NORTH]: MetatileBehavior_IsNorthArrowWarp,
  [_DIR_WEST]:  MetatileBehavior_IsWestArrowWarp,
  [_DIR_EAST]:  MetatileBehavior_IsEastArrowWarp,
};

/** 1:1 decomp `HideShowWarpArrow` (field_player_avatar.c:1428). Wrapper coords/dir
 *  taken separately (= our current OverworldScene; playerX/Y LOGICAL → INTERNAL). */
export function HideShowWarpArrow(
  rt: DecompRuntime, playerX: number, playerY: number, movementDir: number,
): void {
  if (_arrowSpriteId === MAX_SPRITES) return;
  const internalX = playerX + MAP_OFFSET;
  const internalY = playerY + MAP_OFFSET;
  const metatileBehavior = MapGridGetMetatileBehaviorAt(internalX, internalY);
  // 1:1 decomp loop: test each dir; if the tile has the ARROW_WARP behavior matching
  // this dir AND movementDirection == this dir → show arrow on the adjacent tile.
  for (const dir of [_DIR_SOUTH, _DIR_NORTH, _DIR_WEST, _DIR_EAST]) {
    if (ARROW_CHECKS[dir]!(metatileBehavior) && dir === movementDir) {
      const target = MoveCoords(dir, internalX, internalY);
      _ShowWarpArrowSprite(rt, _arrowSpriteId, dir, target.x, target.y);
      return;
    }
  }
  _SetSpriteInvisible(rt, _arrowSpriteId);
}

/** 1:1 STRICT decomp signature `HideShowWarpArrow(struct ObjectEvent *objectEvent)`
 *  (field_player_avatar.c:1428). Reads currentMetatileBehavior + movementDirection +
 *  currentCoords directly (INTERNAL). */
export function HideShowWarpArrowFromObjectEvent(
  rt: DecompRuntime,
  objectEvent: {
    currentCoordsX: number;
    currentCoordsY: number;
    currentMetatileBehavior: number;
    movementDirection: number;
    active: boolean;
    isPlayer: boolean;
  },
): void {
  if (_arrowSpriteId === MAX_SPRITES) return;
  if (!objectEvent.active || !objectEvent.isPlayer) {
    _SetSpriteInvisible(rt, _arrowSpriteId);
    return;
  }
  const metatileBehavior = objectEvent.currentMetatileBehavior;
  const internalX = objectEvent.currentCoordsX;
  const internalY = objectEvent.currentCoordsY;
  for (const dir of [_DIR_SOUTH, _DIR_NORTH, _DIR_WEST, _DIR_EAST]) {
    if (ARROW_CHECKS[dir]!(metatileBehavior) && dir === objectEvent.movementDirection) {
      const target = MoveCoords(dir, internalX, internalY);
      _ShowWarpArrowSprite(rt, _arrowSpriteId, dir, target.x, target.y);
      return;
    }
  }
  _SetSpriteInvisible(rt, _arrowSpriteId);
}
