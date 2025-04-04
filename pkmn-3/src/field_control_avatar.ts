/**
 * field_control_avatar.ts — 1:1 decomp port `src/field_control_avatar.c`.
 *
 * Master dispatcher of the player actions (= input, interactions, warps, encounter,
 * coord/step scripts). This module defines:
 *
 *   - `struct FieldInput`: flags of the player actions detected per frame.
 *   - `FieldClearPlayerInput` / `FieldGetPlayerInput`: init + populate input
 *     from newKeys + heldKeys.
 *   - `ProcessPlayerFieldInput`: master dispatcher (= trainer engage → script
 *     OnFrame → step-based → wild encounter → arrow warp → A-button interact →
 *     door warp → dive → Start menu → Select item).
 *   - Warp helpers: `GetWarpEventAtMapPosition`, `GetWarpEventAtPosition`,
 *     `SetupWarp`, `TryStartWarpEventScript`, `TryArrowWarp`, `TryDoorWarp`.
 *   - Step helpers: `TryStartStepBasedScript`, `TryStartCoordEventScript`,
 *     `TryStartMiscWalkingScripts`, `TryStartStepCountScript`.
 *   - Interaction helpers: `TryStartInteractionScript` (via `GetInteraction
 *     Script` chain).
 *
 *  ⚠️ Our current impl dispatches these actions via `PlayerStep` (player-avatar.ts)
 *  + `MainCB2_Overworld` (OverworldScene.ts) directly. This refactor
 *  makes it possible to extract the strict 1:1 logic into a dedicated module instead of
 *  scattering it across files. The final wiring (= replacing the scattered dispatches
 *  with `ProcessPlayerFieldInput`) is progressive.
 */

import { gMapHeader, MapGridGetMetatileBehaviorAt, MAP_OFFSET, type WarpEvent, type BgEvent } from './fieldmap';
import {
  gPlayerAvatar,
  DIR_NORTH, DIR_SOUTH, DIR_EAST, DIR_WEST, MOVING,
  GetPlayerFacingDirection,
  PlayerGetElevation,
  PlayerGetDestCoords,
  GetXYCoordsOneStepInFrontOfPlayer,
  PartyHasMonWithSurf,
  IsPlayerFacingSurfableFishableWater,
  IsPlayerSurfingNorth,
  PLAYER_AVATAR_FLAG_FORCED_MOVE,
} from './field_player_avatar';
import { IncrementGameStat } from './field_player_avatar';
import { GAME_STAT_HATCHED_EGGS, GAME_STAT_STEPS } from '../include/constants/game_stat';
import { ShouldEggHatch } from './daycare';
import { IncrementRematchStepCounter } from './battle_setup';
// TryStartMatchCall: called via the globalThis.__matchCall bridge (set by match_call, pulled at
// boot by new_game/pokenav). The static import field_control_avatar→match_call would pull the big
// PokéNav subtree into the early init of field_control_avatar → ESM reordering → TDZ.
interface MatchCallBridge { TryStartMatchCall(): boolean }
function _tryStartMatchCall(): boolean {
  return (globalThis as { __matchCall?: MatchCallBridge })
    .__matchCall?.TryStartMatchCall() ?? false;
}
// CheckForTrainersWantingBattle: called via the globalThis.__trainerSee bridge (set by
// trainer_see, pulled at boot by field_effect). The static import field_control_avatar→
// trainer_see would pull the aggro subtree into the early init of field_control_avatar →
// ESM reordering → TDZ (DIR_SOUTH/MALE via decomp-globals).
interface TrainerSeeAggroBridge { CheckForTrainersWantingBattle(): boolean }
function _checkForTrainersWantingBattle(): boolean {
  return (globalThis as { __trainerSee?: TrainerSeeAggroBridge })
    .__trainerSee?.CheckForTrainersWantingBattle() ?? false;
}
import { FlagGet } from './engine/script/script-vars';
import { resolveDecompConstant } from '../harness/runtime/decomp-constants';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { gPlayerParty } from './engine/battle/party-storage';
// DoPoisonFieldEffect = poison damage per step (home 1:1 field_poison.ts). The import
// (named) also triggers the module's side effect: sets globalThis.__TryFieldPoisonWhiteOut
// (consumed by the TryFieldPoisonWhiteOut special, run from EventScript_FieldPoison).
import { DoPoisonFieldEffect } from './field_poison';
import {
  IsWarpMetatileBehavior,
  IsArrowWarpMetatileBehavior,
  MetatileBehavior_IsForcedMovementTile,
  MetatileBehavior_IsWarpDoor,
  MetatileBehavior_IsOpenSecretBaseDoor,
  MetatileBehavior_IsEscalator,
  MetatileBehavior_IsLavaridgeB1FWarp,
  MetatileBehavior_IsLavaridge1FWarp,
  MetatileBehavior_IsAquaHideoutWarp,
  MetatileBehavior_IsUnionRoomWarp,
  MetatileBehavior_IsMtPyreHole,
  MetatileBehavior_IsMossdeepGymWarp,
  MetatileBehavior_IsCounter,
  MetatileBehavior_IsPC,
  MetatileBehavior_IsPlayerFacingTVScreen,
  MetatileBehavior_IsClosedSootopolisDoor,
  MetatileBehavior_IsSkyPillarClosedDoor,
  MetatileBehavior_IsCableBoxResults1,
  MetatileBehavior_IsPokeblockFeeder,
  MetatileBehavior_IsTrickHousePuzzleDoor,
  MetatileBehavior_IsRegionMap,
  MetatileBehavior_IsRunningShoesManual,
  MetatileBehavior_IsPictureBookShelf,
  MetatileBehavior_IsBookShelf,
  MetatileBehavior_IsPokeCenterBookShelf,
  MetatileBehavior_IsVase,
  MetatileBehavior_IsTrashCan,
  MetatileBehavior_IsShopShelf,
  MetatileBehavior_IsBlueprint,
  MetatileBehavior_IsPlayerFacingWirelessBoxResults,
  MetatileBehavior_IsCableBoxResults2,
  MetatileBehavior_IsQuestionnaire,
  MetatileBehavior_IsTrainerHillTimer,
  MetatileBehavior_IsWaterfall,
  MetatileBehavior_IsDiveable,
  MetatileBehavior_IsUnableToEmerge,
  // getWarpKindFor (moved here from warp-system, unification batch 16):
  MetatileBehavior_IsNorthArrowWarp,
  MetatileBehavior_IsSouthArrowWarp,
  MetatileBehavior_IsEastArrowWarp,
  MetatileBehavior_IsWestArrowWarp,
  MetatileBehavior_IsCrackedFloorHole,
  MetatileBehavior_IsNonAnimDoor,
  MetatileBehavior_IsLadder,
} from './metatile_behavior';
// Mirror header (leaf): values 1:1 include/constants/metatile_behaviors.h.
import { MB_UP_ESCALATOR, MB_DOWN_ESCALATOR } from '../include/constants/metatile_behaviors';
import {
  gObjectEvents,
  OBJECT_EVENTS_COUNT,
  GetObjectEventIdByPosition,
  ELEVATION_TRANSITION,
} from './event_object_movement';
import { MapGridGetElevationAt } from './fieldmap';
import { LOCALID_PLAYER, LOCALID_NONE } from '../include/constants/event_objects';
import { gSpecialVar, gSelectedObjectEvent, VarGet, VarSet } from './engine/script/script-vars';
import { ScriptContext_SetupScript, TryRunCoordEventScript } from './script';
import { DIR_TO_DX, DIR_TO_DY } from './event_object_movement';
// ProcessPlayerFieldInput: warp dispatch via the pending-warp mechanism (overworld.ts,
// consumed by MainCB2_Overworld::getPendingWarp) + wild-encounter. overworld.ts
// imports this file only as TYPE-only (WarpKind) → no runtime ESM cycle.
import {
  setPendingWarp,
  SetDiveWarpDive,
  SetDiveWarpEmerge,
  DoDiveWarp,
  StoreInitialPlayerAvatarState,
} from './overworld';
import { CheckStandardWildEncounter, UpdateRepelCounter } from './wild_encounter';

// ─── State globals 1:1 decomp ───────────────────────────────────────────────

/** 1:1 decomp `static EWRAM_DATA u8 sWildEncounterImmunitySteps = 0`
 *  (field_control_avatar.c:38).
 *  Step counter for wild encounter immunity (= after a battle, ~6 steps
 *  without an encounter). */
let sWildEncounterImmunitySteps = 0;

/** 1:1 decomp `static EWRAM_DATA u16 sPrevMetatileBehavior = 0`
 *  (field_control_avatar.c:39).
 *  Cache of the metatile behavior of the previous step. Used by `TryStartMiscWalking
 *  Scripts` to detect transitions (= entering tall grass → trigger script). */
let sPrevMetatileBehavior = 0;

// ─── struct FieldInput 1:1 decomp ───────────────────────────────────────────

/** 1:1 decomp `struct FieldInput` (include/field_control_avatar.h).
 *  Flags of the actions detected per frame. Set by `FieldGetPlayerInput` from
 *  newKeys/heldKeys + player state, read by `ProcessPlayerFieldInput`. */
export interface FieldInput {
  pressedAButton: boolean;
  checkStandardWildEncounter: boolean;
  pressedStartButton: boolean;
  pressedSelectButton: boolean;
  heldDirection: boolean;
  heldDirection2: boolean;
  tookStep: boolean;
  pressedBButton: boolean;
  /** 1:1 decomp 4 bits used by various features (= dive, dpad cancel, etc.) */
  input_field_1_0: boolean;
  input_field_1_1: boolean;
  input_field_1_2: boolean;
  input_field_1_3: boolean;
  /** D-pad direction: DIR_NORTH/SOUTH/WEST/EAST or 0 if no input. */
  dpadDirection: number;
}

/** 1:1 decomp `FieldClearPlayerInput` (field_control_avatar.c:72-87).
 *  Resets all flags to FALSE / 0. */
export function FieldClearPlayerInput(input: FieldInput): void {
  input.pressedAButton = false;
  input.checkStandardWildEncounter = false;
  input.pressedStartButton = false;
  input.pressedSelectButton = false;
  input.heldDirection = false;
  input.heldDirection2 = false;
  input.tookStep = false;
  input.pressedBButton = false;
  input.input_field_1_0 = false;
  input.input_field_1_1 = false;
  input.input_field_1_2 = false;
  input.input_field_1_3 = false;
  input.dpadDirection = 0;
}

// 1:1 decomp button bit masks (= include/gba/io_reg.h). Imported from
// decomp-data (= A8 audit).
import {
  START_BUTTON, SELECT_BUTTON, A_BUTTON, B_BUTTON,
  DPAD_RIGHT, DPAD_LEFT, DPAD_UP, DPAD_DOWN,
} from '../include/gba/io_reg';
import { ENUM_PLAYER_0 } from '../include/bike';
import { GetPlayerSpeed } from './bike';

// 1:1 decomp tileTransitionState values (= include/global.fieldmap.h).
const T_NOT_MOVING       = 0;
const T_TILE_TRANSITION  = 1;
const T_TILE_CENTER      = 2;

// 1:1 decomp PLAYER_SPEED_FASTEST (= bike.h enum).
export const PLAYER_SPEED_FASTEST = ENUM_PLAYER_0.PLAYER_SPEED_FASTEST;

/** 1:1 STRICT decomp `GetPlayerCurMetatileBehavior` (field_control_avatar.c:212-218):
 *    PlayerGetDestCoords(&x, &y);
 *    return MapGridGetMetatileBehaviorAt(x, y);
 *  Note: decomp ignores the `runningState` arg in the body (= leftover). */
function GetPlayerCurMetatileBehavior(_runningState: number): number {
  const pos = PlayerGetDestCoords();  // INTERNAL coords 1:1 decomp.
  return MapGridGetMetatileBehaviorAt(pos.x, pos.y);
}

// `GetPlayerSpeed` is a bike.c function → UNIQUE source in `game/bike.ts` (1:1,
// uses sMachBikeSpeeds for the mach bike). Imported for local use (FieldGetPlayerInput)
// + re-exported for the existing importers (field_tasks.ts) without changing their path.
export { GetPlayerSpeed };

/** 1:1 decomp `FieldGetPlayerInput` (field_control_avatar.c:89-132).
 *
 *  Populates the `input` flags from `newKeys` (= just-pressed) + `heldKeys` (=
 *  currently-held). Respects the player state:
 *    - If tileTransitionState != T_TILE_CENTER && != T_NOT_MOVING AND not in
 *      forced movement → skip input detection (= player mid-step in transition).
 *    - If PLAYER_SPEED_FASTEST (= acro bike max) → skip A/B/Start/Select.
 *    - heldDirection / heldDirection2 set if ANY dpad direction is held.
 *    - tookStep set if T_TILE_CENTER && MOVING + not forced.
 *    - checkStandardWildEncounter set if T_TILE_CENTER + not forced.
 *    - dpadDirection = the dpad direction (priority UP > DOWN > LEFT > RIGHT). */
export function FieldGetPlayerInput(input: FieldInput, newKeys: number, heldKeys: number): void {
  const tileTransitionState = gPlayerAvatar.tileTransitionState;
  const runningState = gPlayerAvatar.runningState;
  const forcedMove = MetatileBehavior_IsForcedMovementTile(
    GetPlayerCurMetatileBehavior(runningState));

  if ((tileTransitionState === T_TILE_CENTER && !forcedMove) || tileTransitionState === T_NOT_MOVING) {
    if (GetPlayerSpeed() !== PLAYER_SPEED_FASTEST) {
      if (newKeys & START_BUTTON)  input.pressedStartButton = true;
      if (newKeys & SELECT_BUTTON) input.pressedSelectButton = true;
      if (newKeys & A_BUTTON)      input.pressedAButton = true;
      if (newKeys & B_BUTTON)      input.pressedBButton = true;
    }
    if (heldKeys & (DPAD_UP | DPAD_DOWN | DPAD_LEFT | DPAD_RIGHT)) {
      input.heldDirection = true;
      input.heldDirection2 = true;
    }
  }

  if (!forcedMove) {
    if (tileTransitionState === T_TILE_CENTER && runningState === MOVING) {
      input.tookStep = true;
    }
    if (tileTransitionState === T_TILE_CENTER) {
      input.checkStandardWildEncounter = true;
    }
  }

  // dpadDirection priority: UP > DOWN > LEFT > RIGHT (= 1:1 decomp order).
  if (heldKeys & DPAD_UP)          input.dpadDirection = DIR_NORTH;
  else if (heldKeys & DPAD_DOWN)   input.dpadDirection = DIR_SOUTH;
  else if (heldKeys & DPAD_LEFT)   input.dpadDirection = DIR_WEST;
  else if (heldKeys & DPAD_RIGHT)  input.dpadDirection = DIR_EAST;
}

/** 1:1 STRICT decomp `ProcessPlayerFieldInput` (field_control_avatar.c:134). Master dispatcher
 *  of the input-consuming actions — runs BEFORE PlayerStep in `DoCB1_Overworld`, gated by
 *  `!ArePlayerFieldControlsLocked()`. Returns TRUE if an action consumed the input (the scene
 *  then calls `LockPlayerFieldControls()` + skips PlayerStep). The flags
 *  (tookStep/checkStandardWildEncounter/heldDirection/pressedAButton) are set by
 *  `FieldGetPlayerInput`, themselves gated by `tileTransitionState` (T_TILE_CENTER) → this is what
 *  makes the step-end events fire at the RIGHT moment (replaces the old trigger via
 *  `stepFramesLeft === 0` in PlayerStep).
 *
 *  ⚠️ The warp dispatch = 1:1 lookup `GetWarpEventAtMapPosition`/`SetupWarp` + classifier
 *  `getWarpKindFor` → `setPendingWarp` (pending-warp mechanism of overworld.ts, picked up by
 *  `MainCB2_Overworld::getPendingWarp`), NOT the `TryArrowWarp`/`TryStartWarpEventScript`
 *  wrappers of this file (never activated in-game — same lookup internally). `CheckForTrainersWantingBattle`
 *  = PORTED (P2.3, trainer aggro). Not yet ported (handled elsewhere or by a dedicated subsystem
 *  missing): `TryRunOnFrameMapScript` (called by the scene), start menu (`TickStartMenu`),
 *  select item, misc walking. */
export function ProcessPlayerFieldInput(input: FieldInput): boolean {
  gSpecialVar.LastTalked = LOCALID_NONE;
  gSelectedObjectEvent.index = 0;

  const playerDirection = GetPlayerFacingDirection();
  const position: MapPosition = { x: 0, y: 0, elevation: 0 };
  GetPlayerPosition(position);  // INTERNAL coords + elevation
  let metatileBehavior = MapGridGetMetatileBehaviorAt(position.x, position.y);

  // 1:1 decomp field_control_avatar.c:147: if (CheckForTrainersWantingBattle() == TRUE) return TRUE.
  // Trainer aggro (P2.3, trainer_see.c): a trainer in line of sight raises an exclamation mark, walks
  // up to the player, then engages. At the TOP of ProcessPlayerFieldInput, before tookStep.
  if (_checkForTrainersWantingBattle() === true) {
    return true;
  }

  // input->pressedBButton: 1:1 decomp `TrySetupDiveEmergeScript` (field_control_avatar.c:153) —
  // B underwater on an emergeable tile → surfaces. Placed EARLY (before tookStep), like the decomp.
  if (input.pressedBButton && TrySetupDiveEmergeScript()) {
    return true;
  }

  // input->tookStep: 1:1 decomp `TryStartStepBasedScript` (coord events + step-on warp).
  if (input.tookStep) {
    // 1:1 decomp field_control_avatar.c:157: first statement of the tookStep block, increments the
    // global step counter (= GAME_STAT_STEPS, read by the TV / the Match Phone). Was lost →
    // dead step counter. IncrementBirthIslandRockStepCount (c:158) = Southern Island, not ported.
    IncrementGameStat(GAME_STAT_STEPS);
    // `TryStartCoordEventScript(position)` — coord events (= truck SetIntroFlags). LOGICAL coords.
    if (TryRunCoordEventScript(position.x - MAP_OFFSET, position.y - MAP_OFFSET)) {
      return true;
    }
    // `TryStartWarpEventScript(position, mb)` — step-on warp (door/ladder/escalator/…), NOT arrow.
    // 1:1 lookup: warpEventId = GetWarpEventAtMapPosition(&gMapHeader, position) → SetupWarp.
    const stepWarpId = GetWarpEventAtMapPosition(gMapHeader, position);
    const stepWarp = stepWarpId !== -1 ? SetupWarp(gMapHeader, stepWarpId, position) : null;
    if (stepWarp) {
      const kind = getWarpKindFor(metatileBehavior);
      if (kind && kind !== 'arrow') {
        setPendingWarp(stepWarp, kind);
        return true;
      }
    }
    // 1:1 decomp `TryStartStepBasedScript`: TryStartStepCountScript (step counters for
    // rematch/friendship/poison) then UpdateRepelCounter (last link).
    if (TryStartStepCountScript(metatileBehavior)) return true;
    if (UpdateRepelCounter()) return true;
  }

  // input->checkStandardWildEncounter: 1:1 decomp `CheckStandardWildEncounter`.
  if (input.checkStandardWildEncounter && CheckStandardWildEncounter(metatileBehavior)) {
    return true;
  }

  // input->heldDirection && dpad == facing: 1:1 decomp `TryArrowWarp` (arrow warp, pre-step).
  if (input.heldDirection && input.dpadDirection === playerDirection) {
    if (IsArrowWarpMetatileBehavior(metatileBehavior, playerDirection)) {
      const arrowWarpId = GetWarpEventAtMapPosition(gMapHeader, position);
      const arrowWarp = arrowWarpId !== -1 ? SetupWarp(gMapHeader, arrowWarpId, position) : null;
      if (arrowWarp) {
        setPendingWarp(arrowWarp, 'arrow');
        return true;
      }
    }
  }

  // 1:1 decomp: from here on `position` = the tile IN FRONT OF the player (GetInFrontOfPlayerPosition).
  GetInFrontOfPlayerPosition(position);
  metatileBehavior = MapGridGetMetatileBehaviorAt(position.x, position.y);

  // input->pressedAButton: 1:1 decomp `TryStartInteractionScript` (NPC / sign / PC / …).
  if (input.pressedAButton && TryStartInteractionScript(position, metatileBehavior, playerDirection)) {
    return true;
  }

  // input->heldDirection2 && dpad == facing: 1:1 decomp `TryDoorWarp` (DIR_NORTH only).
  if (input.heldDirection2 && input.dpadDirection === playerDirection) {
    if (playerDirection === DIR_NORTH) {
      const kind = getWarpKindFor(metatileBehavior);
      if (kind === 'door') {
        const doorWarpId = GetWarpEventAtMapPosition(gMapHeader, position);
        const doorWarp = doorWarpId !== -1 ? SetupWarp(gMapHeader, doorWarpId, position) : null;
        if (doorWarp) {
          setPendingWarp(doorWarp, kind);
          return true;
        }
      }
    }
  }

  // input->pressedAButton: 1:1 decomp `TrySetupDiveDownScript` (field_control_avatar.c:180) —
  // A on deep diveable water (badge 7) → dives. Placed AFTER TryStartInteractionScript +
  // TryDoorWarp (decomp order), before the Start menu.
  if (input.pressedAButton && TrySetupDiveDownScript()) {
    return true;
  }

  // 1:1 decomp field_control_avatar.c:188: SELECT → uses the registered key item
  // (UseRegisteredKeyItemOnField). START (:182-186 ShowStartMenu) = handled by
  // TickStartMenu in the scene (accepted port deviation). Called via globalThis
  // (anti-cycle: field_control_avatar does not import item_menu).
  if (input.pressedSelectButton) {
    const useRegistered = (globalThis as Record<string, unknown>).__UseRegisteredKeyItemOnField as (() => boolean) | undefined;
    if (useRegistered && useRegistered()) return true;
  }

  return false;
}

// ─── Position helpers 1:1 decomp ────────────────────────────────────────────

/** 1:1 decomp `struct MapPosition` (= local helper struct).
 *  INTERNAL coords (= +MAP_OFFSET) + elevation. */
export interface MapPosition {
  x: number;
  y: number;
  elevation: number;
}

/** 1:1 decomp `GetPlayerPosition` (field_control_avatar.c:194-198).
 *
 *  Body decomp:
 *  ```c
 *  PlayerGetDestCoords(&position->x, &position->y);
 *  position->elevation = PlayerGetElevation();
 *  ```
 *
 *  Stores the player's current position (= INTERNAL coords) + elevation. */
export function GetPlayerPosition(position: MapPosition): void {
  const coords = PlayerGetDestCoords();
  // Post R3 refactor: PlayerGetDestCoords returns INTERNAL coords (= 1:1 decomp).
  position.x = coords.x;
  position.y = coords.y;
  position.elevation = PlayerGetElevation();
}

/** 1:1 STRICT decomp `GetInFrontOfPlayerPosition` (field_control_avatar.c:200-210):
 *    GetXYCoordsOneStepInFrontOfPlayer(&position->x, &position->y);
 *    PlayerGetDestCoords(&x, &y);
 *    if (MapGridGetElevationAt(x, y) != ELEVATION_TRANSITION)
 *        position->elevation = PlayerGetElevation();
 *    else
 *        position->elevation = ELEVATION_TRANSITION;
 *
 *  Stores the position 1 tile IN FRONT OF the player + elevation (= preserved if the player's
 *  source tile has ELEVATION_TRANSITION, otherwise = player previousElevation).
 *  Used for the A-button interaction + push-door check. */
export function GetInFrontOfPlayerPosition(position: MapPosition): void {
  const inFront = GetXYCoordsOneStepInFrontOfPlayer();
  position.x = inFront.x;
  position.y = inFront.y;
  // 1:1 STRICT: read elevation at the SOURCE tile (= player current pos).
  const src = PlayerGetDestCoords();
  if (MapGridGetElevationAt(src.x, src.y) !== ELEVATION_TRANSITION) {
    position.elevation = PlayerGetElevation();
  } else {
    position.elevation = ELEVATION_TRANSITION;
  }
}

// ─── Warp event lookup helpers 1:1 decomp ──────────────────────────────────

/** 1:1 STRICT decomp `GetWarpEventAtPosition` (field_control_avatar.c:860-875):
 *    for (i = 0; i < warpCount; i++) {
 *        if (warpEvent->x == x && warpEvent->y == y) {
 *            if (warpEvent->elevation == elevation || warpEvent->elevation == ELEVATION_TRANSITION)
 *                return i;
 *        }
 *    }
 *    return WARP_ID_NONE;
 */
export function GetWarpEventAtPosition(
  mapHeader: typeof gMapHeader,
  x: number, y: number, elevation: number,
): number {
  if (!mapHeader) return -1;
  const warps = mapHeader.events.warps as WarpEvent[];
  for (let i = 0; i < warps.length; i++) {
    const w = warps[i];
    if (w.x === x && w.y === y) {
      if (w.elevation === elevation || w.elevation === ELEVATION_TRANSITION) {
        return i;
      }
    }
  }
  return -1;
}

/** 1:1 decomp `GetWarpEventAtMapPosition` (field_control_avatar.c:783-786).
 *  Wraps `GetWarpEventAtPosition` while stripping MAP_OFFSET (= position.x is
 *  internal, the warp lookup expects logical). */
export function GetWarpEventAtMapPosition(
  mapHeader: typeof gMapHeader,
  position: MapPosition,
): number {
  return GetWarpEventAtPosition(
    mapHeader,
    position.x - MAP_OFFSET,
    position.y - MAP_OFFSET,
    position.elevation);
}

/** 1:1 decomp `SetupWarp` (field_control_avatar.c:788-831).
 *  Configures the destination warp from warpEventId. Decomp body:
 *  ```c
 *  warpEvent = &mapHeader.events->warps[warpEventId];
 *  if (warpEvent->mapNum == MAP_DYNAMIC) → SetWarpDestinationToDynamicWarp.
 *  else → SetWarpDestinationToMapWarp(warpEvent->mapGroup, ...);
 *  ```
 *  Our impl: returns the WarpEvent; the caller pushes it via `setPendingWarp`
 *  (pending-warp mechanism, overworld.ts). */
export function SetupWarp(
  mapHeader: typeof gMapHeader,
  warpEventId: number,
  position: MapPosition,
): WarpEvent | null {
  if (!mapHeader) return null;
  const warps = mapHeader.events.warps as WarpEvent[];
  if (warpEventId < 0 || warpEventId >= warps.length) return null;
  void position;
  return warps[warpEventId];
}

// ─── Warp dispatch helpers 1:1 decomp ──────────────────────────────────────

/** Warp type detected (moved here from engine/field/warp-system.ts, unification
 *  batch 16). Dispatched by executeWarp in the scene (harness).
 *  1:1 decomp branches in `TryStartWarpEventScript` (field_control_avatar.c:702)
 *  + `TryDoorWarp` (line 833) + `TryArrowWarp` (line 688).
 *
 *  Each kind corresponds to a `Do*Warp` of the decomp `field_screen_effect.c`:
 *    - door         → `DoDoorWarp` (= door open SE + anim + walk-up + warp).
 *    - step         → `DoWarp` (= step on non_anim door / water door / deep south).
 *    - ladder       → `DoWarp` (= no walk-down, preserves facing).
 *    - arrow        → `DoWarp` (= arrow direction match + held).
 *    - fall         → `DoFallWarp` (= cracked floor hole fall anim).
 *    - mt_pyre_hole → `ScriptContext_SetupScript(EventScript_FallDownHoleMtPyre)`
 *                     (= 1:1 decomp Mt Pyre fall via script, NOT DoFallWarp).
 *    - aqua_teleport→ `DoTeleportTileWarp` (= spin enter anim).
 *    - union_room   → `DoSpinExitWarp` (= union room spin exit).
 *    - escalator_up / escalator_down → `DoEscalatorWarp(metatileBehavior)`.
 *    - lavaridge_b1f→ `DoLavaridgeGymB1FWarp` (= fire pop anim).
 *    - lavaridge_1f → `DoLavaridgeGym1FWarp` (= hole drop anim).
 *    - mossdeep_gym → `DoMossdeepGymWarp` (= specific Mossdeep effect).
 *    - secret_base  → `WarpIntoSecretBase` (= push NORTH onto an open secret base).
 */
export type WarpKind =
  | 'door'         // MB_ANIMATED_DOOR (= TryDoorWarp push NORTH)
  | 'step'         // MB_NON_ANIMATED_DOOR / MB_WATER_DOOR / MB_DEEP_SOUTH_WARP (= TryStartWarpEventScript step)
  | 'ladder'       // MB_LADDER (= preserve facing)
  | 'arrow'        // MB_*_ARROW_WARP (= TryArrowWarp held direction match)
  | 'fall'         // MB_CRACKED_FLOOR_HOLE (= DoFallWarp post-cracked-floor step)
  | 'mt_pyre_hole' // MB_MT_PYRE_HOLE (= script EventScript_FallDownHoleMtPyre)
  | 'aqua_teleport'// MB_AQUA_HIDEOUT_WARP (= DoTeleportTileWarp spin enter)
  | 'union_room'   // MB_BRIDGE_OVER_OCEAN reused (= DoSpinExitWarp)
  | 'escalator_up' // MB_UP_ESCALATOR (= DoEscalatorWarp up direction)
  | 'escalator_down'// MB_DOWN_ESCALATOR (= DoEscalatorWarp down direction)
  | 'lavaridge_b1f'// MB_LAVARIDGE_GYM_B1F_WARP (= fire pop to F1)
  | 'lavaridge_1f' // MB_LAVARIDGE_GYM_1F_WARP (= hole drop to B1F)
  | 'mossdeep_gym' // MB_MOSSDEEP_GYM_WARP (= Mossdeep specific spin)
  | 'secret_base'  // IsOpenSecretBaseDoor (= push NORTH WarpIntoSecretBase)
  | 'fly';         // Task_UseFly (field_effect.c:1374) — arrival = FieldCallback_FlyIntoMap (the bird drops you off), no exit-task metatile

/** Classify the metatile into a WarpKind. 1:1 decomp dispatch order of
 *  `TryStartWarpEventScript` (field_control_avatar.c:702-749) + `TryDoorWarp`
 *  (line 833) + `TryArrowWarp` (line 688).
 *
 *  Important: the decomp dispatch order is SIGNIFICANT — some tiles
 *  can match several helpers (= e.g. a door tile also matches
 *  `IsWarpMetatileBehavior`, which includes `IsWarpDoor`). We return the FIRST
 *  match following the decomp order.
 *
 *  Returns null if not a warp. */
export function getWarpKindFor(behavior: number): WarpKind | null {
  // 1. Secret base door (= TryDoorWarp push NORTH branch decomp:839-843).
  //    First check because `IsOpenSecretBaseDoor` does not overlap with the others.
  if (MetatileBehavior_IsOpenSecretBaseDoor(behavior)) return 'secret_base';

  // 2. Door warp (= TryDoorWarp decomp:845-855, MB_ANIMATED_DOOR).
  if (MetatileBehavior_IsWarpDoor(behavior)) return 'door';

  // 3. Arrow warps (= TryArrowWarp decomp:688-700). Direction-specific, but
  //    the classifier here has no direction → returns the generic 'arrow',
  //    the caller checks IsArrowWarpMetatileBehavior(behavior, direction) before
  //    invoking.
  if (MetatileBehavior_IsNorthArrowWarp(behavior)
   || MetatileBehavior_IsSouthArrowWarp(behavior)
   || MetatileBehavior_IsEastArrowWarp(behavior)
   || MetatileBehavior_IsWestArrowWarp(behavior)) return 'arrow';

  // 4. Special warps (= TryStartWarpEventScript dispatch order 1:1).
  //    `IsEscalator` returned split UP/DOWN to allow the correct dispatch.
  if (behavior === MB_UP_ESCALATOR) return 'escalator_up';
  if (behavior === MB_DOWN_ESCALATOR) return 'escalator_down';
  if (MetatileBehavior_IsLavaridgeB1FWarp(behavior)) return 'lavaridge_b1f';
  if (MetatileBehavior_IsLavaridge1FWarp(behavior)) return 'lavaridge_1f';
  if (MetatileBehavior_IsAquaHideoutWarp(behavior)) return 'aqua_teleport';
  if (MetatileBehavior_IsUnionRoomWarp(behavior)) return 'union_room';
  if (MetatileBehavior_IsMtPyreHole(behavior)) return 'mt_pyre_hole';
  if (MetatileBehavior_IsMossdeepGymWarp(behavior)) return 'mossdeep_gym';

  // 5. Cracked floor hole (= fall warp, dispatch via player step). Not covered
  //    by the decomp's `IsWarpMetatileBehavior` (= handled by player collision).
  if (MetatileBehavior_IsCrackedFloorHole(behavior)) return 'fall';

  // 6. Non-anim door + ladder (= TryStartWarpEventScript fallback DoWarp).
  if (MetatileBehavior_IsNonAnimDoor(behavior)) return 'step';
  if (MetatileBehavior_IsLadder(behavior)) return 'ladder';

  return null;
}

/** 1:1 decomp `TryArrowWarp` (field_control_avatar.c:688-700).
 *
 *  Body decomp:
 *  ```c
 *  static bool8 TryArrowWarp(struct MapPosition *position, u16 mb, u8 dir) {
 *      s8 warpEventId = GetWarpEventAtMapPosition(&gMapHeader, position);
 *      if (IsArrowWarpMetatileBehavior(mb, dir) == TRUE && warpEventId != WARP_ID_NONE) {
 *          StoreInitialPlayerAvatarState();
 *          SetupWarp(&gMapHeader, warpEventId, position);
 *          DoWarp();
 *          return TRUE;
 *      }
 *      return FALSE;
 *  }
 *  ```
 *
 *  Returns TRUE if an arrow warp was triggered (= TileX direction match + warp event
 *  present). The caller must then execute DoWarp (= via setPendingWarp). */
export function TryArrowWarp(
  position: MapPosition,
  metatileBehavior: number,
  direction: number,
): WarpEvent | null {
  const warpEventId = GetWarpEventAtMapPosition(gMapHeader, position);
  if (IsArrowWarpMetatileBehavior(metatileBehavior, direction) && warpEventId !== -1) {
    // 1:1 decomp: StoreInitialPlayerAvatarState() — saved for ContinueGame
    // (= return to the previous position if the fade fails).
    // SetupWarp(&gMapHeader, warpEventId, position) → DoWarp().
    // Our impl: returns the WarpEvent to use, the caller invokes setPendingWarp.
    return SetupWarp(gMapHeader, warpEventId, position);
  }
  return null;
}

/** 1:1 decomp `TryStartWarpEventScript` (field_control_avatar.c:702-749).
 *
 *  Body decomp: checks whether the tile under the player has a warp behavior + a warp event
 *  present, then dispatches by type (Escalator / Lavaridge / Aqua / Union
 *  Room / Mt Pyre Hole / Mossdeep Gym / DoWarp default).
 *
 *  Returns the WarpEvent + kind if triggered, null otherwise. The caller dispatches.
 */
export function TryStartWarpEventScript(
  position: MapPosition,
  metatileBehavior: number,
): { warp: WarpEvent; specialDispatch: string | null } | null {
  const warpEventId = GetWarpEventAtMapPosition(gMapHeader, position);
  if (warpEventId !== -1 && IsWarpMetatileBehavior(metatileBehavior)) {
    const warp = SetupWarp(gMapHeader, warpEventId, position);
    if (!warp) return null;
    // 1:1 decomp: StoreInitialPlayerAvatarState() here.
    // Dispatch by kind (= decomp order preserved).
    let specialDispatch: string | null = null;
    if (MetatileBehavior_IsEscalator(metatileBehavior)) {
      specialDispatch = 'DoEscalatorWarp';
    } else if (MetatileBehavior_IsLavaridgeB1FWarp(metatileBehavior)) {
      specialDispatch = 'DoLavaridgeGymB1FWarp';
    } else if (MetatileBehavior_IsLavaridge1FWarp(metatileBehavior)) {
      specialDispatch = 'DoLavaridgeGym1FWarp';
    } else if (MetatileBehavior_IsAquaHideoutWarp(metatileBehavior)) {
      specialDispatch = 'DoTeleportTileWarp';
    } else if (MetatileBehavior_IsUnionRoomWarp(metatileBehavior)) {
      specialDispatch = 'DoSpinExitWarp';
    } else if (MetatileBehavior_IsMtPyreHole(metatileBehavior)) {
      // 1:1 decomp: runs the script `EventScript_FallDownHoleMtPyre` directly
      // (= not a basic DoWarp).
      specialDispatch = 'ScriptContext_SetupScript:EventScript_FallDownHoleMtPyre';
    } else if (MetatileBehavior_IsMossdeepGymWarp(metatileBehavior)) {
      specialDispatch = 'DoMossdeepGymWarp';
    }
    return { warp, specialDispatch };
  }
  return null;
}

/** 1:1 decomp `TryDoorWarp` (field_control_avatar.c:833-858).
 *
 *  Body decomp:
 *  ```c
 *  static bool8 TryDoorWarp(struct MapPosition *position, u16 mb, u8 dir) {
 *      if (direction == DIR_NORTH) {
 *          if (MetatileBehavior_IsOpenSecretBaseDoor(mb) == TRUE) {
 *              WarpIntoSecretBase(position, gMapHeader.events);
 *              return TRUE;
 *          }
 *          if (MetatileBehavior_IsWarpDoor(mb) == TRUE) {
 *              warpEventId = GetWarpEventAtMapPosition(&gMapHeader, position);
 *              if (warpEventId != WARP_ID_NONE && IsWarpMetatileBehavior(mb)) {
 *                  StoreInitialPlayerAvatarState();
 *                  SetupWarp(&gMapHeader, warpEventId, position);
 *                  DoDoorWarp();
 *                  return TRUE;
 *              }
 *          }
 *      }
 *      return FALSE;
 *  }
 *  ```
 *
 *  Returns { warp, isSecretBase } if a door warp was triggered. The caller dispatches
 *  based on `isSecretBase` (= WarpIntoSecretBase vs DoDoorWarp). */
export function TryDoorWarp(
  position: MapPosition,
  metatileBehavior: number,
  direction: number,
): { warp: WarpEvent; isSecretBase: boolean } | null {
  if (direction !== DIR_NORTH) return null;
  // Secret base door = 7 spot OPEN variants. WarpIntoSecretBase has its own
  // destination resolution logic (= via secret_base.c).
  if (MetatileBehavior_IsOpenSecretBaseDoor(metatileBehavior)) {
    // 1:1 decomp: WarpIntoSecretBase(position, gMapHeader.events).
    // Our impl: returns a placeholder for the scene to dispatch.
    return { warp: { x: position.x - MAP_OFFSET, y: position.y - MAP_OFFSET,
                     elevation: position.elevation, destMap: '', warpId: 0 } as WarpEvent,
             isSecretBase: true };
  }
  if (MetatileBehavior_IsWarpDoor(metatileBehavior)) {
    const warpEventId = GetWarpEventAtMapPosition(gMapHeader, position);
    if (warpEventId !== -1 && IsWarpMetatileBehavior(metatileBehavior)) {
      const warp = SetupWarp(gMapHeader, warpEventId, position);
      if (warp) {
        return { warp, isSecretBase: false };
      }
    }
  }
  return null;
}

// ─── Interaction script helpers 1:1 decomp ─────────────────────────────────

/** 1:1 decomp `GetBackgroundEventAtPosition(struct MapHeader *, u16 x, u16 y, u8 elevation)`
 *  (field_control_avatar.c — used by GetInteractedBackgroundEventScript).
 *
 *  Body decomp: iterates over `mapHeader->events->bgEvents` and strictly matches
 *  `(x, y)` + `(bg.elevation == elevation || bg.elevation == 0)`.
 *
 *  IMPORTANT: x/y are expected in **LOGICAL** coords (= after stripping MAP_OFFSET). */
export function GetBackgroundEventAtPosition(
  mapHeader: typeof gMapHeader,
  x: number, y: number, elevation: number,
): BgEvent | null {
  if (!mapHeader) return null;
  const bgEvents = mapHeader.events.bgEvents as BgEvent[];
  for (const bg of bgEvents) {
    if (bg.x !== x || bg.y !== y) continue;
    if (bg.elevation !== elevation && bg.elevation !== 0) continue;
    return bg;
  }
  return null;
}

/** 1:1 decomp `GetInteractedObjectEventScript` (field_control_avatar.c:286-314).
 *
 *  ```c
 *  objectEventId = GetObjectEventIdByPosition(position->x, position->y, position->elevation);
 *  if (objectEventId == OBJECT_EVENTS_COUNT || gObjectEvents[objectEventId].localId == LOCALID_PLAYER) {
 *      if (MetatileBehavior_IsCounter(metatileBehavior) != TRUE) return NULL;
 *      objectEventId = GetObjectEventIdByPosition(position->x + dx, position->y + dy, position->elevation);
 *      if (objectEventId == OBJECT_EVENTS_COUNT || gObjectEvents[objectEventId].localId == LOCALID_PLAYER) return NULL;
 *  }
 *  gSelectedObjectEvent = objectEventId;
 *  gSpecialVar_LastTalked = gObjectEvents[objectEventId].localId;
 *  gSpecialVar_Facing = direction;
 *  ... GetRamScript filter ...
 *  return script;
 *  ```
 *
 *  Position in INTERNAL coords (= matches `currentCoordsX/Y` INTERNAL post-R3). */
export function GetInteractedObjectEventScript(
  position: MapPosition, metatileBehavior: number, direction: number,
): string | null {
  let objectEventId = GetObjectEventIdByPosition(position.x, position.y, position.elevation);
  if (objectEventId === OBJECT_EVENTS_COUNT
      || gObjectEvents[objectEventId].localId === LOCALID_PLAYER) {
    if (!MetatileBehavior_IsCounter(metatileBehavior)) return null;
    const dx = DIR_TO_DX[direction] ?? 0;
    const dy = DIR_TO_DY[direction] ?? 0;
    objectEventId = GetObjectEventIdByPosition(position.x + dx, position.y + dy, position.elevation);
    if (objectEventId === OBJECT_EVENTS_COUNT
        || gObjectEvents[objectEventId].localId === LOCALID_PLAYER) return null;
  }
  gSelectedObjectEvent.index = objectEventId;
  gSpecialVar.LastTalked = gObjectEvents[objectEventId].localId;
  // 1:1 decomp `gSpecialVar_Facing = direction` (field_control_avatar.c:305).
  gSpecialVar.Facing = direction;
  // DEBT: Trainer Hill branch not ported (Trainer Hill subsystem absent).
  const script = gObjectEvents[objectEventId].scriptLabel;
  // 1:1 decomp: GetObjectEventScriptPointerByObjectEventId can return NULL (object event WITHOUT
  // a script — e.g. a Strength boulder pushed by collision). The decomp would then return NULL → GetInteractionScript
  // falls through to bg/metatile/water → no interaction, no lock. Our port stringifies the null pointer
  // as '0x0' (a TRUTHY string): we catch these forms ('0x0'/'0'/'0x00000000') as NULL, otherwise
  // TryStartInteractionScript locks without any script running to release it → FREEZE (AUDIT-CS-PC bug 2).
  if (!script || script === '0x0' || script === '0' || script === '0x00000000') return null;
  // GetRamScript filter skip — no dynamic RAM scripts in our port.
  return script;
}

/** 1:1 decomp `GetInteractedBackgroundEventScript` (field_control_avatar.c:316-365).
 *
 *  Body decomp: `position->x - MAP_OFFSET, position->y - MAP_OFFSET` → stripped
 *  to compare with bg events stored in LOGICAL coords.
 *
 *  Dispatch by `bgEvent.kind`:
 *    - BG_EVENT_PLAYER_FACING_ANY: return script.
 *    - BG_EVENT_PLAYER_FACING_NORTH/SOUTH/EAST/WEST: return script if the direction matches.
 *    - BG_EVENT_HIDDEN_ITEM: check FLAG_HIDDEN_ITEMS_START + EventScript_HiddenItemScript.
 *    - BG_EVENT_SECRET_BASE: secret base entrance check.
 *  If the script is empty → return `EventScript_TestSignpostMsg` ("There's nothing here."). */
export function GetInteractedBackgroundEventScript(
  position: MapPosition, _metatileBehavior: number, direction: number,
): string | null {
  const bgEvent = GetBackgroundEventAtPosition(
    gMapHeader, position.x - MAP_OFFSET, position.y - MAP_OFFSET, position.elevation);
  if (!bgEvent) return null;
  // Hidden item dispatch (= kind 'hidden_item' in our data, BG_EVENT_HIDDEN_ITEM decomp).
  // 1:1 STRICT decomp field_control_avatar.c:348-353:
  //   gSpecialVar_0x8004 = ((u32)bgUnion.script >> 16) + FLAG_HIDDEN_ITEMS_START;  // flag against re-pickup
  //   gSpecialVar_0x8005 = (u32)bgUnion.script;                                     // hidden item
  //   if (FlagGet(gSpecialVar_0x8004) == TRUE) return NULL;                         // already picked up → nothing
  //   return EventScript_HiddenItemScript;
  // Model: the decomp packs flag/item into bgUnion.script; our JSON provides them NAMED
  // (bgEvent.hiddenItemFlag / hiddenItemId) → we resolve them to numeric ids to set the special vars.
  if (bgEvent.kind === 'hidden_item') {
    const flagName = bgEvent.hiddenItemFlag ?? '';
    VarSet('VAR_0x8004', resolveDecompConstant(flagName) ?? 0);
    VarSet('VAR_0x8005', resolveDecompConstant(bgEvent.hiddenItemId ?? '') ?? 0);
    if (FlagGet(flagName)) return null;
    return 'EventScript_HiddenItemScript';
  }
  // DEBT: secret base entrance (kind 'secret_base') not ported (secret base subsystem).
  if (bgEvent.kind === 'secret_base') {
    return null;
  }
  // Standard sign: dispatch by playerFacingDir.
  const pfd = bgEvent.playerFacingDir;
  if (pfd === 'BG_EVENT_PLAYER_FACING_NORTH' && direction !== DIR_NORTH) return null;
  if (pfd === 'BG_EVENT_PLAYER_FACING_SOUTH' && direction !== DIR_SOUTH) return null;
  if (pfd === 'BG_EVENT_PLAYER_FACING_EAST'  && direction !== DIR_EAST)  return null;
  if (pfd === 'BG_EVENT_PLAYER_FACING_WEST'  && direction !== DIR_WEST)  return null;
  if (!bgEvent.script) {
    return 'EventScript_TestSignpostMsg';
  }
  return bgEvent.script;
}

/** 1:1 decomp `GetInteractedMetatileScript` (field_control_avatar.c:367-446).
 *
 *  Looks up a global EventScript_* according to the metatile behavior in front of the player.
 *  Check order is strictly 1:1 with the decomp.
 *
 *  DEBT: secret base + decoration metatiles not ported (secret base subsystem). */
export function GetInteractedMetatileScript(
  _position: MapPosition, metatileBehavior: number, direction: number,
): string | null {
  if (MetatileBehavior_IsPlayerFacingTVScreen(metatileBehavior, direction))
    return 'EventScript_TV';
  if (MetatileBehavior_IsPC(metatileBehavior))
    return 'EventScript_PC';
  if (MetatileBehavior_IsClosedSootopolisDoor(metatileBehavior))
    return 'EventScript_ClosedSootopolisDoor';
  if (MetatileBehavior_IsSkyPillarClosedDoor(metatileBehavior))
    return 'SkyPillar_Outside_EventScript_ClosedDoor';
  if (MetatileBehavior_IsCableBoxResults1(metatileBehavior))
    return 'EventScript_CableBoxResults';
  if (MetatileBehavior_IsPokeblockFeeder(metatileBehavior))
    return 'EventScript_PokeBlockFeeder';
  if (MetatileBehavior_IsTrickHousePuzzleDoor(metatileBehavior))
    return 'Route110_TrickHousePuzzle_EventScript_Door';
  if (MetatileBehavior_IsRegionMap(metatileBehavior))
    return 'EventScript_RegionMap';
  if (MetatileBehavior_IsRunningShoesManual(metatileBehavior))
    return 'EventScript_RunningShoesManual';
  if (MetatileBehavior_IsPictureBookShelf(metatileBehavior))
    return 'EventScript_PictureBookShelf';
  if (MetatileBehavior_IsBookShelf(metatileBehavior))
    return 'EventScript_BookShelf';
  if (MetatileBehavior_IsPokeCenterBookShelf(metatileBehavior))
    return 'EventScript_PokemonCenterBookShelf';
  if (MetatileBehavior_IsVase(metatileBehavior))
    return 'EventScript_Vase';
  if (MetatileBehavior_IsTrashCan(metatileBehavior))
    return 'EventScript_EmptyTrashCan';
  if (MetatileBehavior_IsShopShelf(metatileBehavior))
    return 'EventScript_ShopShelf';
  if (MetatileBehavior_IsBlueprint(metatileBehavior))
    return 'EventScript_Blueprint';
  if (MetatileBehavior_IsPlayerFacingWirelessBoxResults(metatileBehavior, direction))
    return 'EventScript_WirelessBoxResults';
  if (MetatileBehavior_IsCableBoxResults2(metatileBehavior, direction))
    return 'EventScript_CableBoxResults';
  if (MetatileBehavior_IsQuestionnaire(metatileBehavior))
    return 'EventScript_Questionnaire';
  if (MetatileBehavior_IsTrainerHillTimer(metatileBehavior))
    return 'EventScript_TrainerHillTimer';
  return null;
}

/** 1:1 decomp `GetInteractionScript` (field_control_avatar.c:240-259).
 *
 *  Chain: ObjectEventScript → BackgroundEventScript → MetatileScript → WaterScript.
 *  Returns the first non-NULL. WaterScript (Surf/Cascade) = ported, see GetInteractedWaterScript. */
export function GetInteractionScript(
  position: MapPosition, metatileBehavior: number, direction: number,
): string | null {
  let script = GetInteractedObjectEventScript(position, metatileBehavior, direction);
  if (script !== null) return script;
  script = GetInteractedBackgroundEventScript(position, metatileBehavior, direction);
  if (script !== null) return script;
  script = GetInteractedMetatileScript(position, metatileBehavior, direction);
  if (script !== null) return script;
  script = GetInteractedWaterScript(position, metatileBehavior, direction);
  if (script !== null) return script;
  return null;
}

/** 1:1 STRICT decomp `GetInteractedWaterScript` (field_control_avatar.c:448):
 *    if (FlagGet(FLAG_BADGE05_GET) && PartyHasMonWithSurf() && IsPlayerFacingSurfableFishableWater())
 *        return EventScript_UseSurf;
 *    if (MetatileBehavior_IsWaterfall(metatileBehavior)) {
 *        if (FlagGet(FLAG_BADGE08_GET) && IsPlayerSurfingNorth())
 *            return EventScript_UseWaterfall;
 *        else
 *            return EventScript_CannotUseWaterfall;
 *    }
 *    return NULL;
 *  HM Surf entry: A facing surfable water (badge 5 + a mon knows Surf) → UseSurf.
 *  HM Waterfall entry: A facing an MB_WATERFALL tile while surfing NORTH (badge 8) → UseWaterfall
 *  (checkpartymove → msgbox YES/NO → dofieldeffect FLDEFF_USE_WATERFALL → climbs). Otherwise (no badge 8
 *  or not surfing north) → CannotUseWaterfall (lockall + "A wall of water crashes down…"). `position` = unused1. */
function GetInteractedWaterScript(
  _position: MapPosition, metatileBehavior: number, _direction: number,
): string | null {
  if (FlagGet('FLAG_BADGE05_GET') && PartyHasMonWithSurf() && IsPlayerFacingSurfableFishableWater())
    return 'EventScript_UseSurf';

  if (MetatileBehavior_IsWaterfall(metatileBehavior)) {
    if (FlagGet('FLAG_BADGE08_GET') && IsPlayerSurfingNorth())
      return 'EventScript_UseWaterfall';
    else
      return 'EventScript_CannotUseWaterfall';
  }
  return null;
}

/** 1:1 decomp `TryStartInteractionScript` (field_control_avatar.c:220-238).
 *
 *  If the script is non-NULL → PlaySE(SE_SELECT) (except PC variants) + ScriptContext_SetupScript.
 *  Our impl skips the explicit PlaySE (= the user asked for no touch to BGM/SE). */
export function TryStartInteractionScript(
  position: MapPosition, metatileBehavior: number, direction: number,
): boolean {
  const script = GetInteractionScript(position, metatileBehavior, direction);
  if (!script) return false;
  console.log(`[field-control] interaction script → '${script}' at INTERNAL=(${position.x},${position.y}) dir=${direction} mb=0x${metatileBehavior.toString(16)}`);
  ScriptContext_SetupScript(script);
  return true;
}

// ─── Dive (HM Dive) 1:1 decomp field_control_avatar.c:940-983 ─────────────
// ⚠️ The port stores `gMapHeader.mapType` as the NAME string of the decomp constant
// (= json.map_type, e.g. "MAP_TYPE_UNDERWATER") → we compare against the string (a difference
// in data representation, not an approximation of the logic).

/** 1:1 STRICT decomp `TryDoDiveWarp(struct MapPosition *position, u16 metatileBehavior)`
 *  (field_control_avatar.c:940):
 *    if (UNDERWATER && !IsUnableToEmerge) { if SetDiveWarpEmerge → Store + DoDiveWarp + SE; return TRUE }
 *    else if (IsDiveable) { if SetDiveWarpDive → Store + DoDiveWarp + SE; return TRUE }
 *    return FALSE;
 *  Called by `DiveFieldEffect_TryWarp` (Task_UseDive) → executes the warp.
 *  `position` = the player's INTERNAL coords; SetDiveWarp* wants LOCAL (− MAP_OFFSET).
 *  FIX (Bug 2b/3b): `StoreInitialPlayerAvatarState()` is NOW wired (1:1 field_control_avatar.c:
 *  946/957) — records the mounted state (surf/underwater) BEFORE the warp so that GetInitialPlayerAvatar
 *  State re-applies it on arrival (dive → underwater; surfacing → surf). PlaySE(SE_M_DIVE) skipped (audio). */
export function TryDoDiveWarp(position: MapPosition, metatileBehavior: number): boolean {
  if (gMapHeader?.mapType === 'MAP_TYPE_UNDERWATER' && !MetatileBehavior_IsUnableToEmerge(metatileBehavior)) {
    if (SetDiveWarpEmerge(position.x - MAP_OFFSET, position.y - MAP_OFFSET)) {
      StoreInitialPlayerAvatarState();
      DoDiveWarp();
      return true;
    }
  } else if (MetatileBehavior_IsDiveable(metatileBehavior) === true) {
    if (SetDiveWarpDive(position.x - MAP_OFFSET, position.y - MAP_OFFSET)) {
      StoreInitialPlayerAvatarState();
      DoDiveWarp();
      return true;
    }
  }
  return false;
}

/** 1:1 STRICT decomp `TrySetDiveWarp(void)` (field_control_avatar.c:965):
 *    PlayerGetDestCoords(&x, &y); metatileBehavior = MapGridGetMetatileBehaviorAt(x, y);
 *    if (UNDERWATER && !IsUnableToEmerge) { if SetDiveWarpEmerge(x-OFF, y-OFF) return 1; }
 *    else if (IsDiveable) { if SetDiveWarpDive(x-OFF, y-OFF) return 2; }
 *    return 0;
 *  Sets the Dive warp destination (without triggering it) + returns 1 (emerge) / 2 (dive) / 0 (nothing).
 *  The player is ON the tile (current coords), not in front. */
export function TrySetDiveWarp(): number {
  const coords = PlayerGetDestCoords();  // INTERNAL
  const metatileBehavior = MapGridGetMetatileBehaviorAt(coords.x, coords.y);
  if (gMapHeader?.mapType === 'MAP_TYPE_UNDERWATER' && !MetatileBehavior_IsUnableToEmerge(metatileBehavior)) {
    if (SetDiveWarpEmerge(coords.x - MAP_OFFSET, coords.y - MAP_OFFSET) === true) return 1;
  } else if (MetatileBehavior_IsDiveable(metatileBehavior) === true) {
    if (SetDiveWarpDive(coords.x - MAP_OFFSET, coords.y - MAP_OFFSET) === true) return 2;
  }
  return 0;
}

/** 1:1 STRICT decomp `TrySetupDiveDownScript(void)` (field_control_avatar.c:463):
 *    if (FlagGet(FLAG_BADGE07_GET) && TrySetDiveWarp() == 2) { ScriptContext_SetupScript(EventScript_UseDive); return TRUE; }
 *    return FALSE;
 *  HM Dive DESCENT entry: A on deep diveable water (badge 7) → EventScript_UseDive
 *  (checkpartymove MOVE_DIVE → msgbox YES/NO → dofieldeffect FLDEFF_USE_DIVE → warp underwater). */
function TrySetupDiveDownScript(): boolean {
  if (FlagGet('FLAG_BADGE07_GET') && TrySetDiveWarp() === 2) {
    ScriptContext_SetupScript('EventScript_UseDive');
    return true;
  }
  return false;
}

/** 1:1 STRICT decomp `TrySetupDiveEmergeScript(void)` (field_control_avatar.c:473):
 *    if (FlagGet(FLAG_BADGE07_GET) && gMapHeader.mapType == MAP_TYPE_UNDERWATER && TrySetDiveWarp() == 1) {
 *        ScriptContext_SetupScript(EventScript_UseDiveUnderwater); return TRUE; }
 *    return FALSE;
 *  HM Dive EMERGE entry: B underwater on an emergeable tile (badge 7) → surfaces. */
function TrySetupDiveEmergeScript(): boolean {
  if (FlagGet('FLAG_BADGE07_GET') && gMapHeader?.mapType === 'MAP_TYPE_UNDERWATER' && TrySetDiveWarp() === 1) {
    ScriptContext_SetupScript('EventScript_UseDiveUnderwater');
    return true;
  }
  return false;
}

// ─── Step counter helpers 1:1 decomp ───────────────────────────────────────

/** 1:1 STRICT decomp `UpdateFriendshipStepCounter` (field_control_avatar.c:614-630):
 *    u16 *ptr = GetVarPointer(VAR_FRIENDSHIP_STEP_COUNTER);
 *    (*ptr)++;
 *    (*ptr) %= 128;
 *    if (*ptr == 0) {
 *        struct Pokemon *mon = gPlayerParty;
 *        for (i = 0; i < PARTY_SIZE; i++) {
 *            AdjustFriendship(mon, FRIENDSHIP_EVENT_WALKING);
 *            mon++;
 *        }
 *    }
 */
export function UpdateFriendshipStepCounter(): void {
  // 1:1 decomp GetVarPointer + increment + modulo.
  const counter = ((VarGet('VAR_FRIENDSHIP_STEP_COUNTER') + 1) & 0xFFFF) % 128;
  VarSet('VAR_FRIENDSHIP_STEP_COUNTER', counter);
  if (counter === 0) {
    // 1:1 decomp: for each mon in the party, AdjustFriendship(mon, FRIENDSHIP_EVENT_WALKING).
    void import('./engine/battle/party-storage').then(({ AdjustFriendship }) => {
      const party = gPlayerParty;
      const FRIENDSHIP_EVENT_WALKING = 5;  // 1:1 decomp include/constants/pokemon.h:179.
      for (let i = 0; i < 6 /* PARTY_SIZE */; i++) {
        const mon = party[i];
        // 1:1 decomp: AdjustFriendship early-returns if species == SPECIES_EGG. Our
        // PokemonInstance (egg) has `isEgg` — NOT `species===412`, and `mon.species` is
        // undefined on the instance → AdjustFriendship does NOT detect the egg → it would gain
        // friendship while walking, which would CORRUPT its hatch counter
        // (friendship = hatch counter for an egg, see pokemon.ts:105). We skip eggs
        // here = strict 1:1 equivalent of the decomp's egg early-return.
        // 1:1: AdjustFriendship early-returns if species==SPECIES_EGG; our eggs =
        // real species + isEgg flag → we skip explicitly (1:1 equivalent).
        if (mon && mon.species !== 0 && !mon.isEgg) {
          AdjustFriendship(mon, FRIENDSHIP_EVENT_WALKING);
        }
      }
    });
  }
}

/** 1:1 STRICT decomp `UpdatePoisonStepCounter` (field_control_avatar.c:637-660):
 *    if (gMapHeader.mapType != MAP_TYPE_SECRET_BASE) {
 *        ptr = GetVarPointer(VAR_POISON_STEP_COUNTER);
 *        (*ptr)++;
 *        (*ptr) %= 4;
 *        if (*ptr == 0) {
 *            switch (DoPoisonFieldEffect()) {
 *            case FLDPSN_NONE: return FALSE;
 *            case FLDPSN_PSN:  return FALSE;
 *            case FLDPSN_FNT:  return TRUE;
 *            }
 *        }
 *    }
 *    return FALSE;
 *
 *  The HP damage itself = `DoPoisonFieldEffect` (home 1:1 field_poison.ts):
 *  decrements the poisoned mons, returns FLDPSN_FNT/PSN/NONE.
 *
 *  ✅ WIRED: called via TryStartStepCountScript (wired in the tookStep block =
 *  field_control_avatar.c:537). DoPoisonFieldEffect iterates gPlayerParty (the numeric
 *  Pokemon SOURCE). On FLDPSN_FNT → EventScript_FieldPoison → special
 *  TryFieldPoisonWhiteOut (message + white-out, field_poison.ts). */
export function UpdatePoisonStepCounter(): boolean {
  // 1:1 decomp: skip for Secret Base. In our port `mapType` = STRING
  // "MAP_TYPE_SECRET_BASE" (= json.map_type); we compare against the string, the numeric
  // enum 9 was dead at runtime (SYS-2: poison ran inside the Bases).
  const MAP_TYPE_SECRET_BASE = 9;  // 1:1 decomp include/constants/map_types.h:13.
  const mt = (gMapHeader as unknown as { mapType?: string | number } | undefined)?.mapType;
  if (mt === 'MAP_TYPE_SECRET_BASE' || mt === MAP_TYPE_SECRET_BASE) {
    return false;
  }
  const counter = ((VarGet('VAR_POISON_STEP_COUNTER') + 1) & 0xFFFF) % 4;
  VarSet('VAR_POISON_STEP_COUNTER', counter);
  if (counter === 0) {
    // 1:1 decomp: switch (DoPoisonFieldEffect()).
    switch (DoPoisonFieldEffect()) {
      case 0 /* FLDPSN_NONE */: return false;
      case 1 /* FLDPSN_PSN */:  return false;
      case 2 /* FLDPSN_FNT */:  return true;
    }
  }
  return false;
}

/** 1:1 decomp `TryStartStepCountScript` (field_control_avatar.c:565-630), ported
 *  subset: Rematch + Friendship + Poison + egg hatching step counters. (InUnionRoom,
 *  UpdateFarawayIslandStepCounter, AbnormalWeather, Match Call
 *  Wally/Scott/Roxanne/Rayquaza calls, Safari, SS Tidal = subsystems not ported,
 *  omitted.) Returns TRUE if a step script started (poison white-out, hatching). */
function TryStartStepCountScript(metatileBehavior: number): boolean {
  IncrementRematchStepCounter();
  UpdateFriendshipStepCounter();
  if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_FORCED_MOVE)
      && !MetatileBehavior_IsForcedMovementTile(metatileBehavior)) {
    if (UpdatePoisonStepCounter()) {
      ScriptContext_SetupScript('EventScript_FieldPoison');
      return true;
    }
    // 1:1 decomp :554-559.
    if (ShouldEggHatch()) {
      IncrementGameStat(GAME_STAT_HATCHED_EGGS);
      ScriptContext_SetupScript('EventScript_EggHatch');
      return true;
    }
  }
  // 1:1 decomp field_control_avatar.c:604: TryStartMatchCall (Match Call calls triggered while
  // walking), OUTSIDE the forced-move guard (decomp position = after Safari/SSTidal, before return).
  // Was lost → no Match Phone call while walking. globalThis bridge (anti-cycle/TDZ).
  if (_tryStartMatchCall()) return true;
  return false;
}

/** 1:1 decomp `sWildEncounterImmunitySteps` getter for scripts. */
export function GetWildEncounterImmunitySteps(): number {
  return sWildEncounterImmunitySteps;
}
export function ResetWildEncounterImmunitySteps(): void {
  sWildEncounterImmunitySteps = 0;
}
export function IncrementWildEncounterImmunitySteps(): void {
  if (sWildEncounterImmunitySteps < 0xFF) sWildEncounterImmunitySteps++;
}

/** Get/set the sPrevMetatileBehavior cache. */
export function GetPrevMetatileBehavior(): number { return sPrevMetatileBehavior; }
export function SetPrevMetatileBehavior(v: number): void { sPrevMetatileBehavior = v; }

// globalThis bridges (ESM anti-cycle, pattern field_player_avatar.ts:596 __PartyHasMonWithSurf)
// consumed by party_menu.ts sFieldMoveCursorCallbacks (SetUpFieldMove_Waterfall / _Dive).
// This module already imports/defines all these symbols → the natural single home.
(globalThis as Record<string, unknown>).__GetXYCoordsOneStepInFrontOfPlayer = GetXYCoordsOneStepInFrontOfPlayer;
(globalThis as Record<string, unknown>).__IsPlayerSurfingNorth = IsPlayerSurfingNorth;
(globalThis as Record<string, unknown>).__MetatileBehavior_IsWaterfall = MetatileBehavior_IsWaterfall;
(globalThis as Record<string, unknown>).__MapGridGetMetatileBehaviorAt = MapGridGetMetatileBehaviorAt;
(globalThis as Record<string, unknown>).__TrySetDiveWarp = TrySetDiveWarp;
