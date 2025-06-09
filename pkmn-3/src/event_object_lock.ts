/**
 * event_object_lock.ts — 1:1 mirror of `src/event_object_lock.c` (209l).
 *
 * Source of truth: `refs/pokeemeraude/src/event_object_lock.c`.
 *
 * Script FREEZE system: freezes the player + the object events while a script
 * runs (opcodes `lock`/`lockall`/`release`/`releaseall`/`faceplayer`), then unfreezes them.
 *   - `lockall`   → FreezeObjects_WaitForPlayer + waits for IsFreezePlayerFinished.
 *   - `lock`      → FreezeObjects_WaitForPlayerAndSelected + waits for IsFreezeSelectedObjectAndPlayerFinished.
 *   - `release(all)` → ScriptUnfreezeObjectEvents.
 *   - `faceplayer` → Script_FacePlayer.
 *
 * REAL 1:1 freeze chain (bug fix "steps"): the player FINISHES the step in progress
 * (Task_FreezePlayer polls IsPlayerStandingStill), THEN `PlayerFreeze()` FORCES the held
 * FACE_X (neutral pose, feet together), and at the end `StopPlayerAvatar()` (npc_clear_strange_bits
 * + SetObjectEventDirection + bike) unblocks the script.
 *
 * DEFERRED (missing deps, cf. notes):
 *  - `FreezeForApproachingTrainers`/`Task_FreezeObjectAndPlayer`/`IsFreezeObjectAndPlayerFinished`
 *    (trainer aggro — GetChosenApproachingTrainerObjectEventId/trainer_see.c + gNoOfApproachingTrainers,
 *    workstream P2.3);
 *  - `UnionRoom_UnlockPlayerAndChatPartner` (Union Room / link not ported).
 */
// getSelectedNpc = helper shared by the opcodes (home file scrcmd.ts since batch 18 —
// scrcmd ↔ event_object_lock cycle, pre-existing, functions hoisted = harmless).
import { getSelectedNpc } from './scrcmd';
import { gSelectedObjectEvent } from './engine/script/script-vars';
import {
  FreezeObjectEvent, UnfreezeObjectEvent, ObjectEventClearHeldMovementIfFinished,
  ObjectEventClearHeldMovementIfActive, ObjectEventSetHeldMovement, gObjectEvents,
  FreezeObjectEvents, FreezeObjectEventsExceptOne,
  OPPOSITE_DIR,
} from './event_object_movement';
import {
  GetPlayerFacingDirection, gPlayerAvatar, PlayerFreeze, StopPlayerAvatar,
  DIR_SOUTH, DIR_NORTH, DIR_WEST, DIR_EAST,
  T_TILE_TRANSITION,
} from './field_player_avatar';
import { ScriptMovement_UnfreezeObjectEvents } from './script_movement';
import { CreateTask, DestroyTask } from './task';
import { FuncIsActiveTask, GetTask } from '../harness/runtime/decomp-globals';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
import {
  MOVEMENT_ACTION_FACE_DOWN, MOVEMENT_ACTION_FACE_UP, MOVEMENT_ACTION_FACE_LEFT, MOVEMENT_ACTION_FACE_RIGHT,
} from '../include/constants/event_object_movement';

/** 1:1 decomp `GetFaceDirectionMovementAction(dir)` (table): dir → MOVEMENT_ACTION_FACE_X. */
function faceAction(dir: number): number {
  switch (dir) {
    case DIR_SOUTH: return MOVEMENT_ACTION_FACE_DOWN;
    case DIR_NORTH: return MOVEMENT_ACTION_FACE_UP;
    case DIR_WEST:  return MOVEMENT_ACTION_FACE_LEFT;
    case DIR_EAST:  return MOVEMENT_ACTION_FACE_RIGHT;
    default:        return MOVEMENT_ACTION_FACE_DOWN;
  }
}

/** 1:1 decomp `IsPlayerStandingStill` (event_object_lock.c:11):
 *    return gPlayerAvatar.tileTransitionState != T_TILE_TRANSITION.
 *  Adaptation ASSUMED (+ gate `forceMovement === 0`, stand-in for the door-walk — DO NOT
 *  regress the doors). Body moved back from the former script-opcodes-helpers (batch 18):
 *  since the 1:1 rewrite of `PlayerStep`, the source of truth is
 *  `tileTransitionState`, maintained by `UpdatePlayerAvatarTransitionState` from
 *  the held — exactly what the decomp reads. T_TILE_TRANSITION covers
 *  walk/dash/turn/collide/ledge-jump (held active and not centered). */
export function IsPlayerStandingStill(): boolean {
  return gPlayerAvatar.tileTransitionState !== T_TILE_TRANSITION
      && gPlayerAvatar.forceMovement === 0;  // DIR_NONE
}

/** 1:1 decomp `Task_FreezePlayer` (event_object_lock.c:20):
 *    // Freeze player once their movement is finished
 *    if (IsPlayerStandingStill()) { PlayerFreeze(); DestroyTask(taskId); }
 *  ⚠️ Passed DIRECTLY to CreateTask (identity required by FuncIsActiveTask). */
function Task_FreezePlayer(task: DecompTask): void {
  if (IsPlayerStandingStill()) {
    PlayerFreeze();
    DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `IsFreezePlayerFinished` (event_object_lock.c:29):
 *    if (FuncIsActiveTask(Task_FreezePlayer)) return FALSE;
 *    else { StopPlayerAvatar(); return TRUE; } */
export function IsFreezePlayerFinished(): boolean {
  if (FuncIsActiveTask(Task_FreezePlayer)) {
    return false;
  } else {
    StopPlayerAvatar();
    return true;
  }
}

/** 1:1 decomp `FreezeObjects_WaitForPlayer` (event_object_lock.c:43):
 *    FreezeObjectEvents(); CreateTask(Task_FreezePlayer, 80);
 *  → freezes ALL object events (except the player) immediately; the player is frozen once
 *  their step is finished (Task_FreezePlayer), the script waits via IsFreezePlayerFinished. */
export function FreezeObjects_WaitForPlayer(): void {
  FreezeObjectEvents();
  CreateTask(Task_FreezePlayer, 80);
}

// #define tPlayerFrozen data[0]
// #define tObjectFrozen data[1]

/** 1:1 decomp `Task_FreezeSelectedObjectAndPlayer` (event_object_lock.c:54):
 *    // Freeze selected object and player once their movement is finished
 *    if (!tPlayerFrozen && IsPlayerStandingStill() == TRUE) { PlayerFreeze(); tPlayerFrozen = TRUE; }
 *    if (!tObjectFrozen && !gObjectEvents[gSelectedObjectEvent].singleMovementActive)
 *        { FreezeObjectEvent(selected); tObjectFrozen = TRUE; }
 *    if (tPlayerFrozen && tObjectFrozen) DestroyTask(taskId);
 *  ⚠️ Passed DIRECTLY to CreateTask (identity required by FuncIsActiveTask). */
function Task_FreezeSelectedObjectAndPlayer(task: DecompTask): void {
  if (!task.data[0] && IsPlayerStandingStill() === true) {
    PlayerFreeze();
    task.data[0] = 1;  // tPlayerFrozen = TRUE
  }
  if (!task.data[1] && !gObjectEvents[gSelectedObjectEvent.index].singleMovementActive) {
    FreezeObjectEvent(gObjectEvents[gSelectedObjectEvent.index]);
    task.data[1] = 1;  // tObjectFrozen = TRUE
  }
  if (task.data[0] && task.data[1])
    DestroyTask(task.taskId);
}

/** 1:1 decomp `IsFreezeSelectedObjectAndPlayerFinished` (event_object_lock.c:72):
 *    if (FuncIsActiveTask(Task_FreezeSelectedObjectAndPlayer)) return FALSE;
 *    else { StopPlayerAvatar(); return TRUE; } */
export function IsFreezeSelectedObjectAndPlayerFinished(): boolean {
  if (FuncIsActiveTask(Task_FreezeSelectedObjectAndPlayer)) {
    return false;
  } else {
    StopPlayerAvatar();
    return true;
  }
}

/** 1:1 decomp `FreezeObjects_WaitForPlayerAndSelected` (event_object_lock.c:87):
 *    // Freeze all objects immediately except the selected object and the player.
 *    // The selected object and player are frozen once their movement is finished.
 *    FreezeObjectEventsExceptOne(gSelectedObjectEvent);
 *    taskId = CreateTask(Task_FreezeSelectedObjectAndPlayer, 80);
 *    if (!gObjectEvents[gSelectedObjectEvent].singleMovementActive)
 *        { FreezeObjectEvent(selected); gTasks[taskId].tObjectFrozen = TRUE; } */
export function FreezeObjects_WaitForPlayerAndSelected(): void {
  FreezeObjectEventsExceptOne(gSelectedObjectEvent.index);
  const taskId = CreateTask(Task_FreezeSelectedObjectAndPlayer, 80);
  if (!gObjectEvents[gSelectedObjectEvent.index].singleMovementActive) {
    FreezeObjectEvent(gObjectEvents[gSelectedObjectEvent.index]);
    const task = GetTask(taskId);
    if (task) task.data[1] = 1;  // gTasks[taskId].tObjectFrozen = TRUE
  }
}

/** 1:1 decomp `ScriptUnfreezeObjectEvents` (event_object_lock.c:99):
 *    playerObjectId = GetObjectEventIdByLocalIdAndMap(LOCALID_PLAYER, 0, 0);
 *    ObjectEventClearHeldMovementIfFinished(&gObjectEvents[playerObjectId]);
 *    ScriptMovement_UnfreezeObjectEvents();
 *    UnfreezeObjectEvents();
 *  → releases the player's held movement + unfreezes the movement scripts + unfreezes all objects.
 *  Adaptation: playerObjectId via gPlayerAvatar.objectEventId (= LOCALID_PLAYER slot). */
export function ScriptUnfreezeObjectEvents(): void {
  const player = gObjectEvents[gPlayerAvatar.objectEventId];
  if (player) ObjectEventClearHeldMovementIfFinished(player);
  ScriptMovement_UnfreezeObjectEvents();
  for (const npc of gObjectEvents) if (npc.active) UnfreezeObjectEvent(npc);
}

/** 1:1 decomp `Script_FacePlayer` (event_object_lock.c:119):
 *    ObjectEventFaceOppositeDirection(&gObjectEvents[gSelectedObjectEvent], gSpecialVar_Facing);
 *  → the selected NPC turns to face the player (= direction opposite the player's facing).
 *  Adaptation: `ObjectEventSetHeldMovement(npc, faceAction(opposite(playerFacing)))` (net equivalent). */
export function Script_FacePlayer(): void {
  const npc = getSelectedNpc();
  if (!npc) return;
  const opp = OPPOSITE_DIR[GetPlayerFacingDirection()] ?? DIR_SOUTH;
  ObjectEventSetHeldMovement(npc, faceAction(opp));
}

/** 1:1 decomp `Script_ClearHeldMovement` (event_object_lock.c:124):
 *    ObjectEventClearHeldMovementIfActive(&gObjectEvents[gSelectedObjectEvent]);
 *  Registered as a special in specials-registry.ts. */
export function Script_ClearHeldMovement(): void {
  ObjectEventClearHeldMovementIfActive(gObjectEvents[gSelectedObjectEvent.index]);
}
