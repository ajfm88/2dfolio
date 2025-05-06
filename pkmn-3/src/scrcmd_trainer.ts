/**
 * scrcmd_trainer.ts — shared logic (path A) for the trainer-approach opcodes
 * `selectapproachingtrainer` / `lockfortrainer` (scrcmd.c:2186-2208).
 *
 * P2.3 trainer aggro: this module ports 1:1 the FREEZE chain of event_object_lock.c
 * (FreezeForApproachingTrainers / Task_FreezeObjectAndPlayer / IsFreezeObjectAndPlayerFinished)
 * — placed here (and not in event_object_lock.ts) because the P2.3 workstream is confined to this
 * file; identical semantics.
 *
 * `GetCurrentApproachingTrainerObjectEventId` now routes to trainer_see.ts (the module
 * that owns gApproachingTrainers), via the globalThis.__trainerSee bridge (the ESM cycle
 * scrcmd_trainer↔trainer_see is avoided — trainer_see does not import this module).
 */

import {
  gObjectEvents, FreezeObjectEvent, FreezeObjectEventsExceptOne, FreezeObjectEventsExceptTwo,
} from './event_object_movement';
import { PlayerFreeze, StopPlayerAvatar } from './field_player_avatar';
import { IsPlayerStandingStill } from './event_object_lock';
import { CreateTask, DestroyTask } from './task';
import { FuncIsActiveTask, getRuntime } from '../harness/runtime/decomp-globals';
import type { DecompTask } from '../harness/runtime/decomp-runtime';

/** trainer_see bridge (set by trainer_see.ts at load). */
interface TrainerSeeBridge {
  GetNoOfApproachingTrainers?: () => number;
  GetCurrentApproachingTrainerObjectEventId?: () => number;
  GetChosenApproachingTrainerObjectEventId?: (arrayId: number) => number;
}
function _trainerSee(): TrainerSeeBridge | undefined {
  return (globalThis as { __trainerSee?: TrainerSeeBridge }).__trainerSee;
}

/** 1:1 decomp `gApproachingTrainers[gApproachingTrainerId].objectEventId`
 *  (trainer_see.c:770, GetCurrentApproachingTrainerObjectEventId). Routes to
 *  trainer_see (P2.3); 0 before any population. */
export function GetCurrentApproachingTrainerObjectEventId(): number {
  return _trainerSee()?.GetCurrentApproachingTrainerObjectEventId?.() ?? 0;
}
/** Compat (former setter — now unused, trainer_see is the source of truth). */
export function SetCurrentApproachingTrainerObjectEventId(_id: number): void { /* no-op */ }

/** 1:1 decomp `GetChosenApproachingTrainerObjectEventId(arrayId)` (trainer_see.c:784). */
function GetChosenApproachingTrainerObjectEventId(arrayId: number): number {
  return _trainerSee()?.GetChosenApproachingTrainerObjectEventId?.(arrayId) ?? 0;
}
/** 1:1 decomp `gNoOfApproachingTrainers` (trainer_see.c). */
function gNoOfApproachingTrainers(): number {
  return _trainerSee()?.GetNoOfApproachingTrainers?.() ?? 0;
}

/** 1:1 decomp `IsOverworldLinkActive` (overworld.c): TRUE if Union Room (link
 *  battle). Web port: no link mode → always FALSE. */
export function IsOverworldLinkActive(): boolean {
  return false;
}

// ─── FreezeForApproachingTrainers chain (1:1 event_object_lock.c:151-204) ──────
// task data[] : tPlayerFrozen=data[0] tObjectFrozen=data[1] tObjectId=data[2]

/** 1:1 decomp `Task_FreezeObjectAndPlayer` (event_object_lock.c:130). Passed
 *  DIRECTLY to CreateTask (identity required by FuncIsActiveTask). */
function Task_FreezeObjectAndPlayer(task: DecompTask): void {
  const objectEventId = task.data[2]; // tObjectId

  if (!task.data[0] /* tPlayerFrozen */ && IsPlayerStandingStill() === true) {
    PlayerFreeze();
    task.data[0] = 1;
  }
  if (!task.data[1] /* tObjectFrozen */ && !gObjectEvents[objectEventId]?.singleMovementActive) {
    FreezeObjectEvent(gObjectEvents[objectEventId]);
    task.data[1] = 1;
  }
  if (task.data[0] && task.data[1]) {
    DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `FreezeForApproachingTrainers(void)` (event_object_lock.c:151). */
function FreezeForApproachingTrainers(): void {
  const trainerObjectId1 = GetChosenApproachingTrainerObjectEventId(0);

  if (gNoOfApproachingTrainers() === 2) {
    // Get second trainer, freeze all other objects
    const trainerObjectId2 = GetChosenApproachingTrainerObjectEventId(1);
    FreezeObjectEventsExceptTwo(trainerObjectId1, trainerObjectId2);

    // Start task to freeze trainer 1 (and player) after movement
    let taskId = CreateTask(Task_FreezeObjectAndPlayer, 80);
    getRuntime().gTasks[taskId].data[2] = trainerObjectId1; // tObjectId
    if (!gObjectEvents[trainerObjectId1]?.singleMovementActive) {
      FreezeObjectEvent(gObjectEvents[trainerObjectId1]);
      getRuntime().gTasks[taskId].data[1] = 1; // tObjectFrozen
    }

    // Start task to freeze trainer 2 after movement
    taskId = CreateTask(Task_FreezeObjectAndPlayer, 81);
    getRuntime().gTasks[taskId].data[2] = trainerObjectId2;
    if (!gObjectEvents[trainerObjectId2]?.singleMovementActive) {
      FreezeObjectEvent(gObjectEvents[trainerObjectId2]);
      getRuntime().gTasks[taskId].data[1] = 1;
    }
  } else {
    FreezeObjectEventsExceptOne(trainerObjectId1);
    const taskId = CreateTask(Task_FreezeObjectAndPlayer, 80);
    getRuntime().gTasks[taskId].data[2] = trainerObjectId1;
    if (!gObjectEvents[trainerObjectId1]?.singleMovementActive) {
      FreezeObjectEvent(gObjectEvents[trainerObjectId1]);
      getRuntime().gTasks[taskId].data[1] = 1;
    }
  }
}

/** 1:1 decomp `IsFreezeObjectAndPlayerFinished(void)` (event_object_lock.c:192). */
function IsFreezeObjectAndPlayerFinished(): boolean {
  if (FuncIsActiveTask(Task_FreezeObjectAndPlayer)) {
    return false;
  } else {
    StopPlayerAvatar();
    return true;
  }
}

/** Shared logic of `ScrCmd_lockfortrainer` (scrcmd.c:2192-2208), 1:1:
 *    if (IsOverworldLinkActive()) return FALSE;
 *    if (gObjectEvents[gSelectedObjectEvent].active) {
 *      FreezeForApproachingTrainers();
 *      SetupNativeScript(ctx, IsFreezeObjectAndPlayerFinished);
 *    }
 *    return TRUE;
 *  Returns: `null` → link active (handler returns false); otherwise the poll
 *  (handler does SetupNativeScript + returns true). When the NPC is inactive, the
 *  decomp returns TRUE without a native script → we return a poll that ends
 *  immediately (= the script resumes on the next frame, observable behaviour). */
export function doLockForTrainer(selectedIndex: number): (() => boolean) | null {
  if (IsOverworldLinkActive()) return null;
  const npc = gObjectEvents[selectedIndex];
  if (!npc || !npc.active) return () => true; // 1:1: return TRUE without native script
  FreezeForApproachingTrainers();
  return IsFreezeObjectAndPlayerFinished;
}
