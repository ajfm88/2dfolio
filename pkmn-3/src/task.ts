// src/task.ts — 1:1 home file of decomp `src/task.c` (task API, no-rt).
// Decycled from decomp-bridge.ts (spine-decycle, Phase G). NB: the SCHEDULER
// (gTasks, insertion by priority) lives on the runtime substrate (DecompRuntime);
// these functions are the public 1:1-named API (decomp signature without `rt`), which
// injects the runtime via getRuntime(). The 1:1 port of the scheduler itself
// (task.c linked list vs runtime Map) is a separate workstream (cf. memory).
import { getRuntime } from '../harness/runtime/decomp-globals';
import { runtimeProxy } from '../harness/runtime/runtime-proxy';
import type { DecompTask } from '../harness/runtime/decomp-runtime';

/** 1:1 decomp `gTasks[NUM_TASKS]` (task.c:12) — lazy proxy to the runtime state
 *  (rt.gTasks). Lets the mirror/transpiled code write
 *  `gTasks[taskId].data[0]` exactly as the decomp does. */
export const gTasks = runtimeProxy<DecompTask[]>('gTasks');

/** 1:1 decomp `src/task.c:27 CreateTask(func, priority)` — allocates a task slot. */
export function CreateTask(func: any, priority: number): number {
  return getRuntime().CreateTask(func, priority);
}

/** 1:1 decomp `src/task.c:84 DestroyTask(taskId)` — frees a task slot. */
export function DestroyTask(taskId: number): void {
  getRuntime().DestroyTask(taskId);
}

/** 1:1 decomp `src/task.c:139 SetTaskFuncWithFollowupFunc(taskId, func, followupFunc)`.
 *  Reroutes the task to `func`, remembering `followupFunc` for a future
 *  `SwitchTaskToFollowupFunc(taskId)` (dedicated impl., 1:1 semantics on the runtime:
 *  no broken pointer→s16 cast). */
export function SetTaskFuncWithFollowupFunc(taskId: number, func: any, followupFunc: any): void {
  getRuntime().SetTaskFuncWithFollowupFunc(taskId, func, followupFunc);
}

/** 1:1 decomp `src/task.c:148 SwitchTaskToFollowupFunc(taskId)`.
 *  Restores the task to the remembered `followupFunc`. */
export function SwitchTaskToFollowupFunc(taskId: number): void {
  getRuntime().SwitchTaskToFollowupFunc(taskId);
}

/** 1:1 decomp `NUM_TASK_DATA` (include/global.h): gTasks[].data[16]. */
const NUM_TASK_DATA = 16;

/** 1:1 decomp `src/task.c:189 SetWordTaskArg(taskId, dataElem, value)` — stores a
 *  u32 across 2 consecutive data[] slots (low 16 bits, then high 16 bits; each slot
 *  is an s16 → we truncate). Used by the mirror/transpiled port to push a 32-bit
 *  argument (palette masks, etc.). ⚠️ NOT suitable for function pointers
 *  (LoopedTask): on the web a function is not an integer → dedicated runtime
 *  adaptation (cf. SetTaskFuncWithFollowupFunc). */
export function SetWordTaskArg(taskId: number, dataElem: number, value: number): void {
  if (dataElem < NUM_TASK_DATA - 1) {
    gTasks[taskId].data[dataElem] = value & 0xFFFF;
    gTasks[taskId].data[dataElem + 1] = (value >>> 16) & 0xFFFF;
  }
}

/** 1:1 decomp `src/task.c:198 GetWordTaskArg(taskId, dataElem)` — reads back the u32
 *  pushed by SetWordTaskArg: `(u16)data[dataElem] | (data[dataElem+1] << 16)`. */
export function GetWordTaskArg(taskId: number, dataElem: number): number {
  if (dataElem < NUM_TASK_DATA - 1) {
    return ((gTasks[taskId].data[dataElem] & 0xFFFF) | ((gTasks[taskId].data[dataElem + 1] & 0xFFFF) << 16)) >>> 0;
  }
  return 0;
}
