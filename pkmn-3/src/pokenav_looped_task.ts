// src/pokenav_looped_task.ts — 1:1 decomp `src/pokenav.c`: LoopedTask system (PokéNav L1 base).
//
// LEAF module: imports ONLY task.ts + the link check → no import cycle. Will be imported by
// pokenav.ts (Task_Pokenav orchestrator) AND by the PokéNav subscreens (which stub today
// CreateLoopedTask/IsLoopedTaskActive via __wireTodo = the "sentinels" to rewire).
//
// A "LoopedTask" = a small cooperative state-machine: on each tick the fn receives the current
// state (data[0]) and returns an LT_* action (advance/pause/finish/set-state). Task_RunLoopedTask
// is the real engine task that drives it.
//
// ── ENGINE ADAPTATIONS (documented; the rest is strict 1:1) ─────────────────
//  1. The runtime calls a task func with the task OBJECT (`t.func(t)`, decomp-runtime.ts:1741),
//     not with `taskId`. So Task_RunLoopedTask receives `task` and extracts `task.taskId`
//     (instead of the decomp signature `(u8 taskId)`). Passed NAMED to CreateTask → stored by
//     reference (verified live: `gTasks[id].func === the fn`) → `.func ===` works.
//  2. The decomp pushes the POINTER of the `loopedTask` fn via SetWordTaskArg(taskId,1,(u32)fn),
//     read back by GetWordTaskArg. On the web a function is not an integer → we store the real fn
//     in a Map keyed by taskId (same principle as the runtime's SetTaskFuncWithFollowupFunc).
import { gTasks, CreateTask, DestroyTask } from './task';
import { IsOverworldLinkActive } from './scrcmd_trainer';
import type { DecompTask } from '../harness/runtime/decomp-runtime';

/** 1:1: signature of a LoopedTask (receives the state, returns an LT_* action). */
export type LoopedTask = (state: number) => number;

// Return values of LoopedTasks (1:1 include/pokenav.h:58-63).
export const LT_INC_AND_PAUSE = 0;
export const LT_INC_AND_CONTINUE = 1;
export const LT_PAUSE = 2;
export const LT_CONTINUE = 3;
export const LT_FINISH = 4;
/** 1:1 `#define LT_SET_STATE(newState) (newState + 5)` (pokenav.h:63). */
export const LT_SET_STATE = (newState: number): number => newState + 5;

// 1:1 macros (pokenav.c:11-15).
const LOOPED_TASK_DECODE_STATE = (action: number): number => action - 5;
const LOOPED_TASK_ID = (primary: number, secondary: number): number => (((secondary << 16) | primary) >>> 0);
const LOOPED_TASK_PRIMARY_ID = (taskId: number): number => taskId & 0xFFFF;
const LOOPED_TASK_SECONDARY_ID = (taskId: number): number => taskId >>> 16;

/** 1:1 `NUM_TASKS`: size of gTasks. */
const NUM_TASKS = 16;

/** 1:1 `EWRAM_DATA u8 gNextLoopedTaskId = 0;` (pokenav.c:206). */
let gNextLoopedTaskId = 0;

/** ADAPTATION 2: the real loopedTask fn, keyed by taskId (≠ the pointer packed into data[1]). */
const _loopedTaskFns = new Map<number, LoopedTask>();

/** 1:1 `Overworld_IsRecvQueueAtMax()` — link queue saturated; solo = link inactive → never. */
function Overworld_IsRecvQueueAtMax(): boolean { return false; }

/** ENGINE GUARD (Rule 3): a LT stuck in LT_PAUSE for hundreds of frames =
 *  a silent gate (bug paid 2×: region map + A-on-mon of the search results —
 *  the screen freezes WITHOUT a throw and the diagnosis costs a session). We SCREAM the name + the state
 *  every 600 frames (dedup by taskId, reset as soon as the LT progresses). */
const _ltPauseStreak = new Map<number, { frames: number; lastState: number }>();

/** 1:1 decomp `Task_RunLoopedTask(taskId)` (pokenav.c:251). Receives the task object (adaptation 1). */
export function Task_RunLoopedTask(task: DecompTask): void {
  const taskId = task.taskId;
  const loopedTask = _loopedTaskFns.get(taskId);
  if (!loopedTask) {
    // ENGINE GUARD (Rule 3): missing fn = ghost task that would stay "active" forever
    // (IsLoopedTaskActive → true) and would freeze the calling state machine WITHOUT
    // the slightest signal. We SCREAM + kill it (the silent no-op froze the screen).
    console.error(`[LoopedTask] fn MISSING for taskId=${taskId} (data[3]=${task.data[3]}) — ghost task destroyed [see _loopedTaskFns]`);
    DestroyTask(taskId);
    return;
  }
  // 1:1: `bool32 exitLoop = FALSE; while (!exitLoop)` — exitLoop is NEVER set to true
  // (decomp leftover) → loop that only exits via return / DestroyTask.
  // DEV ADAPTATION (engine guard): on GBA a LoopedTask that returns LT_CONTINUE/LT_SET_STATE
  // without converging freezes the console; here we THROW with the name to diagnose (Rule 3:
  // never a silent block). 100k iterations in ONE frame = always a bug.
  let _iter = 0;
  for (;;) {
    if (++_iter > 100_000) {
      const msg = `[LoopedTask] infinite loop detected: ${loopedTask.name || '(anonymous)'} state=${task.data[0]}`;
      console.error(msg);
      _loopedTaskFns.delete(taskId); DestroyTask(taskId);
      throw new Error(msg);
    }
    const action = loopedTask(task.data[0]);
    switch (action) {
      case LT_INC_AND_CONTINUE: task.data[0]++; break;
      case LT_INC_AND_PAUSE: task.data[0]++; _ltPauseStreak.delete(taskId); return;
      case LT_FINISH: _loopedTaskFns.delete(taskId); _ltPauseStreak.delete(taskId); DestroyTask(taskId); return;
      case LT_CONTINUE: break;
      case LT_PAUSE: {
        // LT_PAUSE guard, forever (cf. _ltPauseStreak): counts the consecutive frames
        // paused ON THE SAME state; screams every 600 (≈10 s) with the NAME.
        const st = _ltPauseStreak.get(taskId);
        if (!st || st.lastState !== task.data[0]) {
          _ltPauseStreak.set(taskId, { frames: 1, lastState: task.data[0] });
        } else if (++st.frames % 600 === 0) {
          console.error(`[LoopedTask] ${loopedTask.name || '(anonymous)'} in LT_PAUSE for ${st.frames} frames at state=${task.data[0]} — gate probably stuck`);
        }
        return;
      }
      default: task.data[0] = LOOPED_TASK_DECODE_STATE(action); break; // LT_SET_STATE
    }
  }
}

/** 1:1 decomp `Task_RunLoopedTask_LinkMode` (pokenav.c:284) — each "Continue" pauses. */
export function Task_RunLoopedTask_LinkMode(task: DecompTask): void {
  if (Overworld_IsRecvQueueAtMax()) return;
  const taskId = task.taskId;
  const loopedTask = _loopedTaskFns.get(taskId);
  if (!loopedTask) return;
  const action = loopedTask(task.data[0]);
  switch (action) {
    case LT_INC_AND_PAUSE:
    case LT_INC_AND_CONTINUE: task.data[0]++; break;
    case LT_FINISH: _loopedTaskFns.delete(taskId); DestroyTask(taskId); break;
    case LT_PAUSE:
    case LT_CONTINUE: break;
    default: task.data[0] = LOOPED_TASK_DECODE_STATE(action); break;
  }
}

/** 1:1 decomp `CreateLoopedTask(loopedTask, priority)` (pokenav.c:210). */
export function CreateLoopedTask(loopedTask: LoopedTask, priority: number): number {
  // ENGINE GUARD (Rule 3): creating an LT with a falsy fn = ghost task (the screen freezes).
  // Captured AT THE SOURCE with stack — the downstream point (Task_RunLoopedTask) no longer sees the caller.
  if (!loopedTask) console.error('[LoopedTask] CreateLoopedTask(fn FALSY) — table[funcId] undefined ? stack :', new Error().stack);
  let taskId: number;
  if (!IsOverworldLinkActive())
    taskId = CreateTask(Task_RunLoopedTask, priority);
  else
    taskId = CreateTask(Task_RunLoopedTask_LinkMode, priority);

  _loopedTaskFns.set(taskId, loopedTask); // ADAPTATION 2 (≠ SetWordTaskArg(taskId, 1, (u32)fn))

  gTasks[taskId].data[3] = gNextLoopedTaskId;
  return LOOPED_TASK_ID(taskId, gNextLoopedTaskId++);
}

/** 1:1 decomp `IsLoopedTaskActive(taskId)` (pokenav.c:225). */
export function IsLoopedTaskActive(taskId: number): boolean {
  const primaryId = LOOPED_TASK_PRIMARY_ID(taskId);
  const secondaryId = LOOPED_TASK_SECONDARY_ID(taskId);
  const t = gTasks[primaryId];
  return !!(t && t.isActive
    && (t.func === Task_RunLoopedTask || t.func === Task_RunLoopedTask_LinkMode)
    && t.data[3] === secondaryId);
}

/** 1:1 decomp `FuncIsActiveLoopedTask(func)` (pokenav.c:238). */
export function FuncIsActiveLoopedTask(func: LoopedTask): boolean {
  for (let i = 0; i < NUM_TASKS; i++) {
    const t = gTasks[i];
    if (t && t.isActive
      && (t.func === Task_RunLoopedTask || t.func === Task_RunLoopedTask_LinkMode)
      && _loopedTaskFns.get(i) === func) // ADAPTATION 2 (≠ GetWordTaskArg(i, 1))
      return true;
  }
  return false;
}
