// #100% done — full 1:1 mirror of field_tasks.c (table sPerStepCallbacks 8/8 + the 3 tasks). Only the audio (UpdateAmbientCry/PlaySE) is skipped (project exception).
/**
 * field_tasks.ts — STRICT 1:1 port (MIRROR) of `src/field_tasks.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/field_tasks.c`.
 *
 * This file manages the overworld's "persistent tasks". Target of this module:
 * the per-step callback SUBSYSTEM (`sPerStepCallbacks` + `Task_RunPerStepCallback`
 * + `SetUpFieldTasks` + `ActivatePerStepCallback` + `ResetFieldTasksArgs`).
 *
 * Decomp model (≠ the old `step-callbacks.ts` kebab that called an
 * invented `DoPerStepCallback()` once per step):
 *   `SetUpFieldTasks()` creates ONE `Task_RunPerStepCallback` task (priority 80) that
 *   runs EVERY FRAME via `RunTasks()`. It dispatches `sPerStepCallbacks[tCallbackId]`.
 *   Each callback reads its state from `gTasks[taskId].data[]` and detects
 *   movement by comparing `PlayerGetDestCoords()` with its previous position.
 *   `ActivatePerStepCallback(id)` (= opcode `setstepcallback`) finds the task,
 *   zeroes its `data[]` and sets `tCallbackId = id`.
 *
 * Status of this port (staged, 1 callback = 1 commit with A/B on its map):
 *   ✅ dispatch infra + the 5 IN-FILE callbacks (real A/B verified on their map):
 *      `AshGrassPerStepCallback` (Route 113), `CrackedFloorPerStepCallback` (Sky
 *      Pillar), `SootopolisGymIcePerStepCallback` (Sootopolis Gym),
 *      `FortreeBridgePerStepCallback` (Fortree City), `PacifidlogBridgePerStepCallback`
 *      (Pacifidlog).
 *   ✅ `EndTruckSequence` (STEP_CB_TRUCK) wired from truck-cinematic.ts.
 *   ✅ `SecretBasePerStepCallback` (STEP_CB_SECRET_BASE) ported into secret_base.ts
 *      (+ its chain PopSecretBaseBalloon/ShatterSecretBaseBreakableDoor in fldeff_misc.ts).
 *      → TABLE sPerStepCallbacks 100% 1:1 (8/8 slots = real decomp functions).
 *   ✅ `Task_MuddySlope` (muddy slope anim) + `Task_RunTimeBasedEvents`
 *      (+ `RunTimeBasedEvents`, periodic tick of DoTimeBasedEvents; `UpdateAmbientCry`
 *      = AUDIO SKIP). → SetUpFieldTasks creates the 3 tasks 1:1.
 *   => field_tasks.c = FULL MIRROR (only the audio UpdateAmbientCry is omitted, like PlaySE).
 */

import { CreateTask } from './task';
import type { DecompTask } from '../harness/runtime/decomp-runtime';

import {
  FindTaskIdByFunc,
  FuncIsActiveTask,
  GetTaskData,
  gMain,
} from '../harness/runtime/decomp-globals';
import { TASK_NONE } from '../include/task';
import { PlayerGetDestCoords, PlayerGetElevation } from './field_player_avatar';
import { ArePlayerFieldControlsLocked } from './script';
import { DoTimeBasedEvents } from './clock';
import { MapGridGetMetatileBehaviorAt, MapGridGetMetatileIdAt, MapGridSetMetatileIdAt, MAP_OFFSET, gMapHeader, gCamera } from './fieldmap';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { CurrentMapDrawMetatileAt, GetCameraTopLeftCoords } from './field_camera';
import {
  MetatileBehavior_IsAshGrass,
  MetatileBehavior_IsCrackedFloor,
  MetatileBehavior_IsCrackedFloorHole,
  MetatileBehavior_IsThinIce,
  MetatileBehavior_IsCrackedIce,
  MetatileBehavior_IsFortreeBridge,
  MetatileBehavior_IsPacifidlogVerticalLogTop,
  MetatileBehavior_IsPacifidlogVerticalLogBottom,
  MetatileBehavior_IsPacifidlogHorizontalLogLeft,
  MetatileBehavior_IsPacifidlogHorizontalLogRight,
  MetatileBehavior_IsMuddySlope,
} from './metatile_behavior';
import { StartAshFieldEffect } from './field_effect_helpers';
import { CheckBagHasItem } from './engine/bag/bag';
import { GetPlayerSpeed, PLAYER_SPEED_FASTEST } from './field_control_avatar';
import { EndTruckSequence } from './field_special_scene';
import { SecretBasePerStepCallback } from './secret_base';
import { VarGet, VarSet } from './event_data';
import {
  METATILE_Fallarbor_AshGrass,
  METATILE_Fallarbor_NormalGrass,
  METATILE_Lavaridge_NormalGrass,
  METATILE_Cave_CrackedFloor,
  METATILE_Cave_CrackedFloor_Hole,
  METATILE_Pacifidlog_SkyPillar_CrackedFloor_Hole,
  METATILE_SootopolisGym_Ice_Cracked,
  METATILE_SootopolisGym_Ice_Broken,
  METATILE_Fortree_BridgeOverGrass_Raised,
  METATILE_Fortree_BridgeOverGrass_Lowered,
  METATILE_Fortree_BridgeOverTrees_Raised,
  METATILE_Fortree_BridgeOverTrees_Lowered,
  METATILE_Pacifidlog_HalfSubmergedLogs_VerticalTop,
  METATILE_Pacifidlog_HalfSubmergedLogs_VerticalBottom,
  METATILE_Pacifidlog_HalfSubmergedLogs_HorizontalLeft,
  METATILE_Pacifidlog_HalfSubmergedLogs_HorizontalRight,
  METATILE_Pacifidlog_SubmergedLogs_VerticalTop,
  METATILE_Pacifidlog_SubmergedLogs_VerticalBottom,
  METATILE_Pacifidlog_SubmergedLogs_HorizontalLeft,
  METATILE_Pacifidlog_SubmergedLogs_HorizontalRight,
  METATILE_Pacifidlog_FloatingLogs_VerticalTop,
  METATILE_Pacifidlog_FloatingLogs_VerticalBottom,
  METATILE_Pacifidlog_FloatingLogs_HorizontalLeft,
  METATILE_Pacifidlog_FloatingLogs_HorizontalRight,
  METATILE_General_MuddySlope_Frame0,
  METATILE_General_MuddySlope_Frame1,
  METATILE_General_MuddySlope_Frame2,
  METATILE_General_MuddySlope_Frame3,
} from '../include/constants/metatile_labels';
import {
  VAR_ASH_GATHER_COUNT,
  VAR_ICE_STEP_COUNT,
  VAR_TEMP_1, VAR_TEMP_2, VAR_TEMP_3, VAR_TEMP_4, VAR_TEMP_5,
  VAR_TEMP_6, VAR_TEMP_7, VAR_TEMP_8, VAR_TEMP_9, VAR_TEMP_A,
} from '../include/constants/vars';

// ─── 1:1 decomp constants/field_tasks.h (STEP_CB_* 0..7) ────────────────────
export const STEP_CB_DUMMY = 0;
export const STEP_CB_ASH = 1;
export const STEP_CB_FORTREE_BRIDGE = 2;
export const STEP_CB_PACIFIDLOG_BRIDGE = 3;
export const STEP_CB_SOOTOPOLIS_ICE = 4;
export const STEP_CB_TRUCK = 5;
export const STEP_CB_SECRET_BASE = 6;
export const STEP_CB_CRACKED_FLOOR = 7;

// 1:1 decomp `NUM_TASK_DATA` (task.h) = size of gTasks[].data (= Int16Array(16)).
const NUM_TASK_DATA = 16;

// ─── 1:1 decomp `sPerStepCallbacks[]` (field_tasks.c:59-69) ─────────────────
// TaskFunc table indexed by STEP_CB_*. Slots not yet ported point
// to DummyPerStepCallback (documented placeholder) until their dedicated commit.
const sPerStepCallbacks: ReadonlyArray<(task: DecompTask) => void> = [
  /* [STEP_CB_DUMMY]             */ DummyPerStepCallback,
  /* [STEP_CB_ASH]               */ AshGrassPerStepCallback,
  /* [STEP_CB_FORTREE_BRIDGE]    */ FortreeBridgePerStepCallback,
  /* [STEP_CB_PACIFIDLOG_BRIDGE] */ PacifidlogBridgePerStepCallback,
  /* [STEP_CB_SOOTOPOLIS_ICE]    */ SootopolisGymIcePerStepCallback,
  /* [STEP_CB_TRUCK]             */ EndTruckSequence,  // field_special_scene.c (truck-cinematic.ts)
  /* [STEP_CB_SECRET_BASE]       */ SecretBasePerStepCallback,  // secret_base.c (secret_base.ts)
  /* [STEP_CB_CRACKED_FLOOR]     */ CrackedFloorPerStepCallback,
];

// 1:1 adapter: the decomp `CurrentMapDrawMetatileAt(x, y)` reads the
// `sFieldCameraOffset` global; our 4-arg signature takes the camera position
// explicitly (= GetCameraTopLeftCoords()).
function _drawMapMetatileAt(x: number, y: number): void {
  const cam = GetCameraTopLeftCoords();
  CurrentMapDrawMetatileAt(cam.x, cam.y, x, y);
}

// ─── 1:1 decomp `Task_RunPerStepCallback` (field_tasks.c:138-142) ───────────
// #define tCallbackId data[0]
//   int idx = gTasks[taskId].tCallbackId;
//   sPerStepCallbacks[idx](taskId);
// Note: our runtime passes the task OBJECT (not the taskId); we dispatch with it.
function Task_RunPerStepCallback(task: DecompTask): void {
  const idx = task.data[0]; // tCallbackId
  sPerStepCallbacks[idx](task);
}

// ─── 1:1 decomp `SetUpFieldTasks(void)` (field_tasks.c:181-194) ─────────────
export function SetUpFieldTasks(): void {
  if (!FuncIsActiveTask(Task_RunPerStepCallback)) {
    const taskId = CreateTask(Task_RunPerStepCallback, 80);
    const data = GetTaskData(taskId);
    if (data) data[0] = STEP_CB_DUMMY; // tCallbackId
  }

  // 1:1 decomp `if (!FuncIsActiveTask(Task_MuddySlope)) CreateTask(Task_MuddySlope, 80);`
  if (!FuncIsActiveTask(Task_MuddySlope)) CreateTask(Task_MuddySlope, 80);

  // 1:1 decomp `if (!FuncIsActiveTask(Task_RunTimeBasedEvents)) CreateTask(..., 80);`
  if (!FuncIsActiveTask(Task_RunTimeBasedEvents)) CreateTask(Task_RunTimeBasedEvents, 80);
}

// ─── 1:1 decomp `ActivatePerStepCallback(u8 callbackId)` (field_tasks.c:196-212) ──
export function ActivatePerStepCallback(callbackId: number): void {
  const taskId = FindTaskIdByFunc(Task_RunPerStepCallback);
  if (taskId !== TASK_NONE) {
    const data = GetTaskData(taskId);
    if (!data) return;
    for (let i = 0; i < NUM_TASK_DATA; i++) data[i] = 0;
    if (callbackId >= sPerStepCallbacks.length) data[0] = STEP_CB_DUMMY; // tCallbackId
    else data[0] = callbackId; // tCallbackId
  }
}

// ─── 1:1 decomp `ResetFieldTasksArgs(void)` (field_tasks.c:214-230) ─────────
// Resets the ambient-cry args of Task_RunTimeBasedEvents. This task being deferred
// (audio), FindTaskIdByFunc returns TASK_NONE → no-op for now. Structure
// kept 1:1; the reset of the ambient-cry data will be wired with the port of
// Task_RunTimeBasedEvents.
export function ResetFieldTasksArgs(): void {
  // 1:1: the decomp reads gTasks[FindTaskIdByFunc(Task_RunPerStepCallback)].data
  // but does not use it (dead code). We keep the intent without the effect.
  void FindTaskIdByFunc(Task_RunPerStepCallback);

  // 1:1 decomp: resets the ambient-cry args of Task_RunTimeBasedEvents.
  const taskId = FindTaskIdByFunc(Task_RunTimeBasedEvents);
  if (taskId !== TASK_NONE) {
    const data = GetTaskData(taskId);
    if (data) {
      data[1] = 0; // tAmbientCryState
      data[2] = 0; // tAmbientCryDelay
    }
  }
}

// ─── 1:1 decomp `DummyPerStepCallback(u8 taskId)` (field_tasks.c:235-238) ───
function DummyPerStepCallback(_task: DecompTask): void {
  // no-op (= STEP_CB_DUMMY, default).
}

// ─── 1:1 decomp `AshGrassPerStepCallback(u8 taskId)` (field_tasks.c:748-777) ──
// #define tPrevX data[1]
// #define tPrevY data[2]
// Removes the ash from the ash-grass the player steps on (reveals the tile + spawns
// FldEff_Ash) and collects the ash into the Soot Sack if present.
function AshGrassPerStepCallback(task: DecompTask): void {
  const data = task.data;
  const { x, y } = PlayerGetDestCoords();

  // End if player hasn't moved.
  if (x === data[1] && y === data[2]) return; // tPrevX / tPrevY

  data[1] = x; // tPrevX
  data[2] = y; // tPrevY
  if (MetatileBehavior_IsAshGrass(MapGridGetMetatileBehaviorAt(x, y))) {
    // Remove ash from grass.
    if (MapGridGetMetatileIdAt(x, y) === METATILE_Fallarbor_AshGrass)
      StartAshFieldEffect(x, y, METATILE_Fallarbor_NormalGrass, 4);
    else
      StartAshFieldEffect(x, y, METATILE_Lavaridge_NormalGrass, 4);

    // Try to gather ash.
    // 1:1 decomp : `ashGatherCount = GetVarPointer(VAR_ASH_GATHER_COUNT);
    //               if (*ashGatherCount < 9999) (*ashGatherCount)++;`
    // GetVarPointer (event_data.c) → semantic equivalent of VarGet/VarSet.
    if (CheckBagHasItem('ITEM_SOOT_SACK', 1)) {
      const ashGatherCount = VarGet(VAR_ASH_GATHER_COUNT);
      if (ashGatherCount < 9999) VarSet(VAR_ASH_GATHER_COUNT, ashGatherCount + 1);
    }
  }
}

// ─── 1:1 decomp `SetCrackedFloorHoleMetatile(s16 x, s16 y)` (field_tasks.c:785-790) ──
// Uses the constants of gTileset_Cave, but the other tilesets used with the callback
// CrackedFloorPerStepCallback reuse the same numbers (gTileset_MirageTower…).
function SetCrackedFloorHoleMetatile(x: number, y: number): void {
  const metatileId = MapGridGetMetatileIdAt(x, y) === METATILE_Cave_CrackedFloor
    ? METATILE_Cave_CrackedFloor_Hole
    : METATILE_Pacifidlog_SkyPillar_CrackedFloor_Hole;
  MapGridSetMetatileIdAt(x, y, metatileId);
  const cam = GetCameraTopLeftCoords();
  CurrentMapDrawMetatileAt(cam.x, cam.y, x, y);
}

// ─── 1:1 decomp `CrackedFloorPerStepCallback(u8 taskId)` (field_tasks.c:801-842) ──
// #define tPrevX       data[2]
// #define tPrevY       data[3]
// #define tFloor1Delay data[4]
// #define tFloor1X     data[5]
// #define tFloor1Y     data[6]
// #define tFloor2Delay data[7]
// #define tFloor2X     data[8]
// #define tFloor2Y     data[9]
// Breaks cracked floors (cracked floor → hole) after a delay; tracks up to 2
// tiles in parallel. VAR_ICE_STEP_COUNT does "double duty" (reused here).
function CrackedFloorPerStepCallback(task: DecompTask): void {
  const data = task.data;
  const { x, y } = PlayerGetDestCoords();
  const behavior = MapGridGetMetatileBehaviorAt(x, y);

  // Update up to 2 previous cracked floor spaces.
  if (data[4] !== 0 && (--data[4]) === 0) SetCrackedFloorHoleMetatile(data[5], data[6]); // tFloor1*
  if (data[7] !== 0 && (--data[7]) === 0) SetCrackedFloorHoleMetatile(data[8], data[9]); // tFloor2*

  if (MetatileBehavior_IsCrackedFloorHole(behavior))
    VarSet(VAR_ICE_STEP_COUNT, 0); // this var does double duty

  // End if player hasn't moved.
  if (x === data[2] && y === data[3]) return; // tPrevX / tPrevY

  data[2] = x; // tPrevX
  data[3] = y; // tPrevY
  if (MetatileBehavior_IsCrackedFloor(behavior)) {
    if (GetPlayerSpeed() !== PLAYER_SPEED_FASTEST)
      VarSet(VAR_ICE_STEP_COUNT, 0); // this var does double duty

    if (data[4] === 0) { // tFloor1Delay
      data[4] = 3;
      data[5] = x; // tFloor1X
      data[6] = y; // tFloor1Y
    } else if (data[7] === 0) { // tFloor2Delay
      data[7] = 3;
      data[8] = x; // tFloor2X
      data[9] = y; // tFloor2Y
    }
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Sootopolis Gym — ice puzzle (field_tasks.c:599-736)
// ════════════════════════════════════════════════════════════════════════════

// Boundaries of the ice puzzle in Sootopolis Gym (field_tasks.c:600-606).
const ICE_PUZZLE_L = 3;
const ICE_PUZZLE_R = 13;
const ICE_PUZZLE_T = 6;
const ICE_PUZZLE_B = 19;
const ICE_PUZZLE_WIDTH = ICE_PUZZLE_R - ICE_PUZZLE_L + 1;  // 11
const ICE_PUZZLE_HEIGHT = ICE_PUZZLE_B - ICE_PUZZLE_T + 1; // 14

// 1:1 decomp `sSootopolisGymIceRowVars[]` (field_tasks.c:106-134). Each element
// corresponds to a ROW y of Sootopolis Gym 1F. The rows with ice have a
// VAR_TEMP_* that tracks the steps (1 bit per x from the left edge). Breaks if the
// puzzle is more than 16 tiles wide.
const sSootopolisGymIceRowVars: ReadonlyArray<number> = [
  0, 0, 0, 0, 0, 0,
  VAR_TEMP_1, VAR_TEMP_2, VAR_TEMP_3, VAR_TEMP_4,
  0, 0,
  VAR_TEMP_5, VAR_TEMP_6, VAR_TEMP_7,
  0, 0,
  VAR_TEMP_8, VAR_TEMP_9, VAR_TEMP_A,
  0, 0, 0, 0, 0, 0,
];

// 1:1 decomp `CoordInIcePuzzleRegion(s16 x, s16 y)` (field_tasks.c:608-616).
// `(u16)(coord - min) < extent` = unsigned range check (emulated via & 0xFFFF).
function CoordInIcePuzzleRegion(x: number, y: number): boolean {
  return (((x - ICE_PUZZLE_L) & 0xFFFF) < ICE_PUZZLE_WIDTH
       && ((y - ICE_PUZZLE_T) & 0xFFFF) < ICE_PUZZLE_HEIGHT
       && sSootopolisGymIceRowVars[y] !== 0);
}

// 1:1 decomp `MarkIcePuzzleCoordVisited(s16 x, s16 y)` (field_tasks.c:618-622).
// `*GetVarPointer(var) |= bit` → VarGet/VarSet (GetVarPointer of the bridge throws).
function MarkIcePuzzleCoordVisited(x: number, y: number): void {
  if (CoordInIcePuzzleRegion(x, y)) {
    const varId = sSootopolisGymIceRowVars[y];
    VarSet(varId, VarGet(varId) | (1 << (x - ICE_PUZZLE_L)));
  }
}

// 1:1 decomp `IsIcePuzzleCoordVisited(s16 x, s16 y)` (field_tasks.c:624-635).
function IsIcePuzzleCoordVisited(x: number, y: number): boolean {
  if (!CoordInIcePuzzleRegion(x, y)) return false;
  const v = VarGet(sSootopolisGymIceRowVars[y]);
  return (v & (1 << (x - ICE_PUZZLE_L))) !== 0;
}

// 1:1 decomp `SetSootopolisGymCrackedIceMetatiles(void)` (field_tasks.c:637-650).
// Restores the cracked ice tiles already visited when the gym loads.
export function SetSootopolisGymCrackedIceMetatiles(): void {
  if (!gMapHeader?.mapLayout) return;
  const width = gMapHeader.mapLayout.width;
  const height = gMapHeader.mapLayout.height;
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (IsIcePuzzleCoordVisited(x, y))
        MapGridSetMetatileIdAt(x + MAP_OFFSET, y + MAP_OFFSET, METATILE_SootopolisGym_Ice_Cracked);
    }
  }
}

// 1:1 decomp `SootopolisGymIcePerStepCallback(u8 taskId)` (field_tasks.c:652-736).
// #define tState data[1]
// #define tPrevX data[2]
// #define tPrevY data[3]
// #define tIceX  data[4]
// #define tIceY  data[5]
// #define tDelay data[6]
// Thin ice → cracked (after delay 4) → broken (after delay 4). PlaySE SKIP (audio).
function SootopolisGymIcePerStepCallback(task: DecompTask): void {
  const data = task.data;
  switch (data[1]) { // tState
    case 0: {
      const { x, y } = PlayerGetDestCoords();
      data[2] = x; // tPrevX
      data[3] = y; // tPrevY
      data[1] = 1; // tState
      break;
    }
    case 1: {
      const { x, y } = PlayerGetDestCoords();
      // End if player hasn't moved.
      if (x === data[2] && y === data[3]) return; // tPrevX / tPrevY
      data[2] = x;
      data[3] = y;
      const tileBehavior = MapGridGetMetatileBehaviorAt(x, y);
      if (MetatileBehavior_IsThinIce(tileBehavior)) {
        // Thin ice, set it to cracked ice.
        VarSet(VAR_ICE_STEP_COUNT, VarGet(VAR_ICE_STEP_COUNT) + 1);
        data[6] = 4; // tDelay
        data[1] = 2; // tState
        data[4] = x; // tIceX
        data[5] = y; // tIceY
      } else if (MetatileBehavior_IsCrackedIce(tileBehavior)) {
        // Cracked ice, set it to broken ice.
        VarSet(VAR_ICE_STEP_COUNT, 0);
        data[6] = 4; // tDelay
        data[1] = 3; // tState
        data[4] = x;
        data[5] = y;
      }
      break;
    }
    case 2: {
      if (data[6] !== 0) { // tDelay
        data[6]--;
      } else {
        // Crack ice.
        const x = data[4], y = data[5]; // tIceX / tIceY
        // PlaySE(SE_ICE_CRACK) — SKIP audio (1:1 contract).
        MapGridSetMetatileIdAt(x, y, METATILE_SootopolisGym_Ice_Cracked);
        const cam = GetCameraTopLeftCoords();
        CurrentMapDrawMetatileAt(cam.x, cam.y, x, y);
        MarkIcePuzzleCoordVisited(x - MAP_OFFSET, y - MAP_OFFSET);
        data[1] = 1; // tState
      }
      break;
    }
    case 3: {
      if (data[6] !== 0) { // tDelay
        data[6]--;
      } else {
        // Break ice.
        const x = data[4], y = data[5];
        // PlaySE(SE_ICE_BREAK) — SKIP audio (1:1 contract).
        MapGridSetMetatileIdAt(x, y, METATILE_SootopolisGym_Ice_Broken);
        const cam = GetCameraTopLeftCoords();
        CurrentMapDrawMetatileAt(cam.x, cam.y, x, y);
        data[1] = 1; // tState
      }
      break;
    }
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Fortree City — log bridges that lower (field_tasks.c:449-590)
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp `TryLowerFortreeBridge(s16 x, s16 y)` (field_tasks.c:449-464).
// Only lowers if the player's elevation is even (= on the bridge, not under it).
function TryLowerFortreeBridge(x: number, y: number): void {
  const elevation = PlayerGetElevation();
  if ((elevation & 1) === 0) {
    switch (MapGridGetMetatileIdAt(x, y)) {
      case METATILE_Fortree_BridgeOverGrass_Raised:
        MapGridSetMetatileIdAt(x, y, METATILE_Fortree_BridgeOverGrass_Lowered);
        break;
      case METATILE_Fortree_BridgeOverTrees_Raised:
        MapGridSetMetatileIdAt(x, y, METATILE_Fortree_BridgeOverTrees_Lowered);
        break;
    }
  }
}

// 1:1 decomp `TryRaiseFortreeBridge(s16 x, s16 y)` (field_tasks.c:466-481).
function TryRaiseFortreeBridge(x: number, y: number): void {
  const elevation = PlayerGetElevation();
  if ((elevation & 1) === 0) {
    switch (MapGridGetMetatileIdAt(x, y)) {
      case METATILE_Fortree_BridgeOverGrass_Lowered:
        MapGridSetMetatileIdAt(x, y, METATILE_Fortree_BridgeOverGrass_Raised);
        break;
      case METATILE_Fortree_BridgeOverTrees_Lowered:
        MapGridSetMetatileIdAt(x, y, METATILE_Fortree_BridgeOverTrees_Raised);
        break;
    }
  }
}

// 1:1 decomp `FortreeBridgePerStepCallback` case 2 (field_tasks.c:564-588).
// Extracted into a helper: the decomp falls through (fallthrough) from case 1 to case 2
// to run this body ONCE in the same frame → we call it explicitly
// (TS forbids non-empty fallthrough). tBounceTime = data[6], tOldBridge* = data[4]/[5].
function _fortreeBridgeBounce(data: number[]): void {
  data[6]--; // tBounceTime
  const prevX = data[4]; // tOldBridgeX
  const prevY = data[5]; // tOldBridgeY
  // 1:1 decomp switch(tBounceTime % 7) with fallthrough:
  //   case 0 → draw only ; case 4 → lower+draw+raise ; others → nothing.
  switch (data[6] % 7) {
    case 0:
      _drawMapMetatileAt(prevX, prevY);
      break;
    case 4:
      // Bounce bridge section that player has stepped off of.
      TryLowerFortreeBridge(prevX, prevY);
      _drawMapMetatileAt(prevX, prevY);
      TryRaiseFortreeBridge(prevX, prevY);
      break;
    default:
      break;
  }
  if (data[6] === 0) data[1] = 1; // tState
}

// 1:1 decomp `FortreeBridgePerStepCallback(u8 taskId)` (field_tasks.c:490-590).
// #define tState      data[1]
// #define tPrevX      data[2]
// #define tPrevY      data[3]
// #define tOldBridgeX data[4]
// #define tOldBridgeY data[5]
// #define tBounceTime data[6]
// Lowers the bridge section just stepped on, raises the previous one, then plays a bounce
// (state 2). ⚠️ NON-BUGFIX path (config.h: `//#define BUGFIX` commented out = ROM):
// `if (isFortreeBridgePrev)` alone → the sections do not lower when entering
// from anything other than a bridge (original quirk replicated).
function FortreeBridgePerStepCallback(task: DecompTask): void {
  const data = task.data;
  const { x, y } = PlayerGetDestCoords();
  switch (data[1]) { // tState
    default:
      break;
    case 0:
      data[2] = x; // tPrevX
      data[3] = y; // tPrevY
      // If already on the bridge when the callback is activated, lower it right away.
      if (MetatileBehavior_IsFortreeBridge(MapGridGetMetatileBehaviorAt(x, y))) {
        TryLowerFortreeBridge(x, y);
        _drawMapMetatileAt(x, y);
      }
      data[1] = 1; // tState
      break;
    case 1: {
      const prevX = data[2]; // tPrevX
      const prevY = data[3]; // tPrevY
      // Skip if player hasn't moved.
      if (x === prevX && y === prevY) break;

      // isFortreeBridgeCur is only read by the PlaySE(SE_BRIDGE_WALK) gate — SKIP audio.
      const isFortreeBridgePrev = MetatileBehavior_IsFortreeBridge(MapGridGetMetatileBehaviorAt(prevX, prevY));

      // 1:1 decomp: `elevation`/`onBridgeElevation` only serve the gate
      // PlaySE(SE_BRIDGE_WALK) → calculation omitted (audio out of scope).

      // Non-BUGFIX (ROM): `if (isFortreeBridgePrev)`.
      if (isFortreeBridgePrev) {
        // Raise old bridge.
        TryRaiseFortreeBridge(prevX, prevY);
        _drawMapMetatileAt(prevX, prevY);
        // Lower new bridge.
        TryLowerFortreeBridge(x, y);
        _drawMapMetatileAt(x, y);
      }

      data[4] = prevX; // tOldBridgeX
      data[5] = prevY; // tOldBridgeY
      data[2] = x; // tPrevX
      data[3] = y; // tPrevY
      if (!isFortreeBridgePrev) break;

      data[6] = 16; // tBounceTime
      data[1] = 2;  // tState
      // 1:1 decomp: fallthrough to case 2 (runs the bounce once).
      _fortreeBridgeBounce(data);
      break;
    }
    case 2:
      _fortreeBridgeBounce(data);
      break;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Pacifidlog Town — log bridges that sink (field_tasks.c:240-447)
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp `struct PacifidlogMetatileOffsets` (field_tasks.c:44-49).
interface PacifidlogMetatileOffsets { x: number; y: number; metatileId: number; }

// 1:1 decomp: each table = 4 pairs (8 entries). A pair = the 2 metatiles
// of a log + their relative position. The 4 pairs:
//   0: player on the TOP of a vertical log
//   1: player on the BOTTOM of a vertical log
//   2: player on the LEFT of a horizontal log
//   3: player on the RIGHT of a horizontal log
// (the element at offset 0,0 = the one the player stands on.)
const sHalfSubmergedBridgeMetatileOffsets: ReadonlyArray<PacifidlogMetatileOffsets> = [
  { x: 0, y: 0, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_VerticalTop }, { x: 0, y: 1, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_VerticalBottom },
  { x: 0, y: -1, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_VerticalTop }, { x: 0, y: 0, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_VerticalBottom },
  { x: 0, y: 0, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_HorizontalLeft }, { x: 1, y: 0, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_HorizontalRight },
  { x: -1, y: 0, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_HorizontalLeft }, { x: 0, y: 0, metatileId: METATILE_Pacifidlog_HalfSubmergedLogs_HorizontalRight },
];

const sFullySubmergedBridgeMetatileOffsets: ReadonlyArray<PacifidlogMetatileOffsets> = [
  { x: 0, y: 0, metatileId: METATILE_Pacifidlog_SubmergedLogs_VerticalTop }, { x: 0, y: 1, metatileId: METATILE_Pacifidlog_SubmergedLogs_VerticalBottom },
  { x: 0, y: -1, metatileId: METATILE_Pacifidlog_SubmergedLogs_VerticalTop }, { x: 0, y: 0, metatileId: METATILE_Pacifidlog_SubmergedLogs_VerticalBottom },
  { x: 0, y: 0, metatileId: METATILE_Pacifidlog_SubmergedLogs_HorizontalLeft }, { x: 1, y: 0, metatileId: METATILE_Pacifidlog_SubmergedLogs_HorizontalRight },
  { x: -1, y: 0, metatileId: METATILE_Pacifidlog_SubmergedLogs_HorizontalLeft }, { x: 0, y: 0, metatileId: METATILE_Pacifidlog_SubmergedLogs_HorizontalRight },
];

const sFloatingBridgeMetatileOffsets: ReadonlyArray<PacifidlogMetatileOffsets> = [
  { x: 0, y: 0, metatileId: METATILE_Pacifidlog_FloatingLogs_VerticalTop }, { x: 0, y: 1, metatileId: METATILE_Pacifidlog_FloatingLogs_VerticalBottom },
  { x: 0, y: -1, metatileId: METATILE_Pacifidlog_FloatingLogs_VerticalTop }, { x: 0, y: 0, metatileId: METATILE_Pacifidlog_FloatingLogs_VerticalBottom },
  { x: 0, y: 0, metatileId: METATILE_Pacifidlog_FloatingLogs_HorizontalLeft }, { x: 1, y: 0, metatileId: METATILE_Pacifidlog_FloatingLogs_HorizontalRight },
  { x: -1, y: 0, metatileId: METATILE_Pacifidlog_FloatingLogs_HorizontalLeft }, { x: 0, y: 0, metatileId: METATILE_Pacifidlog_FloatingLogs_HorizontalRight },
];

// 1:1 decomp `GetPacifidlogBridgeMetatileOffsets` (field_tasks.c:240-252).
// Returns the BASE INDEX of the pair (0/2/4/6) depending on the log type, or -1
// (= NULL decomp, position is not a log).
function GetPacifidlogBridgeMetatileOffsets(metatileBehavior: number): number {
  if (MetatileBehavior_IsPacifidlogVerticalLogTop(metatileBehavior)) return 0 * 2;
  else if (MetatileBehavior_IsPacifidlogVerticalLogBottom(metatileBehavior)) return 1 * 2;
  else if (MetatileBehavior_IsPacifidlogHorizontalLogLeft(metatileBehavior)) return 2 * 2;
  else if (MetatileBehavior_IsPacifidlogHorizontalLogRight(metatileBehavior)) return 3 * 2;
  else return -1;
}

// 1:1 decomp `TrySetPacifidlogBridgeMetatiles` (field_tasks.c:254-270).
function TrySetPacifidlogBridgeMetatiles(
  table: ReadonlyArray<PacifidlogMetatileOffsets>, x: number, y: number, redrawMap: boolean,
): void {
  const base = GetPacifidlogBridgeMetatileOffsets(MapGridGetMetatileBehaviorAt(x, y));
  // If base < 0, position is not a log (set nothing).
  if (base >= 0) {
    const o0 = table[base], o1 = table[base + 1];
    MapGridSetMetatileIdAt(x + o0.x, y + o0.y, o0.metatileId);
    if (redrawMap) _drawMapMetatileAt(x + o0.x, y + o0.y);
    MapGridSetMetatileIdAt(x + o1.x, y + o1.y, o1.metatileId);
    if (redrawMap) _drawMapMetatileAt(x + o1.x, y + o1.y);
  }
}

// 1:1 decomp TrySetLogBridge{HalfSubmerged,FullySubmerged,Floating} (field_tasks.c:272-285).
function TrySetLogBridgeHalfSubmerged(x: number, y: number, redrawMap: boolean): void {
  TrySetPacifidlogBridgeMetatiles(sHalfSubmergedBridgeMetatileOffsets, x, y, redrawMap);
}
function TrySetLogBridgeFullySubmerged(x: number, y: number, redrawMap: boolean): void {
  TrySetPacifidlogBridgeMetatiles(sFullySubmergedBridgeMetatileOffsets, x, y, redrawMap);
}
function TrySetLogBridgeFloating(x: number, y: number, redrawMap: boolean): void {
  TrySetPacifidlogBridgeMetatiles(sFloatingBridgeMetatileOffsets, x, y, redrawMap);
}

// 1:1 decomp `ShouldRaisePacifidlogLogs` (field_tasks.c:287-320). FALSE if the player
// moved from one end of the log to the other (the log stays submerged).
function ShouldRaisePacifidlogLogs(newX: number, newY: number, oldX: number, oldY: number): boolean {
  const oldBehavior = MapGridGetMetatileBehaviorAt(oldX, oldY);
  if (MetatileBehavior_IsPacifidlogVerticalLogTop(oldBehavior)) {
    if (newY > oldY) return false;
  } else if (MetatileBehavior_IsPacifidlogVerticalLogBottom(oldBehavior)) {
    if (newY < oldY) return false;
  } else if (MetatileBehavior_IsPacifidlogHorizontalLogLeft(oldBehavior)) {
    if (newX > oldX) return false;
  } else if (MetatileBehavior_IsPacifidlogHorizontalLogRight(oldBehavior)) {
    if (newX < oldX) return false;
  }
  return true;
}

// 1:1 decomp `ShouldSinkPacifidlogLogs` (field_tasks.c:328-357).
function ShouldSinkPacifidlogLogs(newX: number, newY: number, oldX: number, oldY: number): boolean {
  const newBehavior = MapGridGetMetatileBehaviorAt(newX, newY);
  if (MetatileBehavior_IsPacifidlogVerticalLogTop(newBehavior)) {
    if (newY < oldY) return false;
  } else if (MetatileBehavior_IsPacifidlogVerticalLogBottom(newBehavior)) {
    if (newY > oldY) return false;
  } else if (MetatileBehavior_IsPacifidlogHorizontalLogLeft(newBehavior)) {
    if (newX < oldX) return false;
  } else if (MetatileBehavior_IsPacifidlogHorizontalLogRight(newBehavior)) {
    if (newX > oldX) return false;
  }
  return true;
}

// 1:1 decomp `PacifidlogBridgePerStepCallback(u8 taskId)` (field_tasks.c:366-440).
// #define tState    data[1]
// #define tPrevX    data[2]
// #define tPrevY    data[3]
// #define tToRaiseX data[4]
// #define tToRaiseY data[5]
// #define tDelay    data[6]
// The log stepped on sinks; the previous one rises back to the surface (with a delay).
function PacifidlogBridgePerStepCallback(task: DecompTask): void {
  const data = task.data;
  const { x, y } = PlayerGetDestCoords();
  switch (data[1]) { // tState
    case 0:
      data[2] = x; // tPrevX
      data[3] = y; // tPrevY
      // If the player is already on a log at activation, sink it right away.
      TrySetLogBridgeFullySubmerged(x, y, true);
      data[1] = 1; // tState
      break;
    case 1: {
      // Skip if player hasn't moved.
      if (x === data[2] && y === data[3]) return; // tPrevX / tPrevY

      if (ShouldRaisePacifidlogLogs(x, y, data[2], data[3])) {
        // Previous position is not the other end of a current log → rises (surface).
        // The floating metatile is queued (set without draw); unnecessary since state 2
        // handles it entirely, but 1:1 decomp.
        TrySetLogBridgeHalfSubmerged(data[2], data[3], true);
        TrySetLogBridgeFloating(data[2], data[3], false);
        data[4] = data[2]; // tToRaiseX = tPrevX
        data[5] = data[3]; // tToRaiseY = tPrevY
        data[1] = 2; // tState
        data[6] = 8; // tDelay
      } else {
        // Moved but stays on the same bridge section → stays submerged.
        data[4] = -1; // tToRaiseX
        data[5] = -1; // tToRaiseY
      }

      if (ShouldSinkPacifidlogLogs(x, y, data[2], data[3])) {
        // Current position is not the other end of a previous log → sinks (sinking).
        TrySetLogBridgeHalfSubmerged(x, y, true);
        data[1] = 2; // tState
        data[6] = 8; // tDelay
      }

      data[2] = x; // tPrevX
      data[3] = y; // tPrevY

      // 1:1 decomp: `if (IsPacifidlogLog(beh)) PlaySE(SE_PUDDLE)` — audio gate
      // only → omitted (audio out of scope).
      break;
    }
    case 2:
      if ((--data[6]) === 0) { // tDelay
        // If the current position is a log, sink it completely.
        TrySetLogBridgeFullySubmerged(x, y, true);
        // Previous position is not the other end of a current log → rises.
        if (data[4] !== -1 && data[5] !== -1) // tToRaiseX / tToRaiseY
          TrySetLogBridgeFloating(data[4], data[5], true);
        data[1] = 1; // tState
      }
      break;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Muddy slopes — metatile anim as you pass (field_tasks.c:853-957)
// ════════════════════════════════════════════════════════════════════════════
// #define tMapId data[0]
// #define tState data[1]
// #define tPrevX data[2]
// #define tPrevY data[3]
// data[4..15] = up to 4 slopes being animated, in triplets (time, x, y).
const SLOPE_TIME = 0;
const SLOPE_X = 1;
const SLOPE_Y = 2;
const SLOPE_DATA_SIZE = 3;
const SLOPE_DATA_START = 4;
const SLOPE_DATA_END = 3 * SLOPE_DATA_SIZE + SLOPE_DATA_START; // 13

// 1:1 decomp `sMuddySlopeMetatiles[]` (field_tasks.c:870-875). Order: 0,3,2,1.
const sMuddySlopeMetatiles: ReadonlyArray<number> = [
  METATILE_General_MuddySlope_Frame0,
  METATILE_General_MuddySlope_Frame3,
  METATILE_General_MuddySlope_Frame2,
  METATILE_General_MuddySlope_Frame1,
];

const SLOPE_ANIM_TIME = 32;
const SLOPE_ANIM_STEP_TIME = (SLOPE_ANIM_TIME / sMuddySlopeMetatiles.length) | 0; // 8

// 1:1 decomp `SetMuddySlopeMetatile(s16 *data, s16 x, s16 y)` (field_tasks.c:880-891).
// The decomp passes `&data[i + SLOPE_TIME]` → we pass (data, timeIdx) instead.
function SetMuddySlopeMetatile(data: number[], timeIdx: number, x: number, y: number): void {
  let metatileId: number;
  if ((--data[timeIdx]) === 0)
    metatileId = METATILE_General_MuddySlope_Frame0;
  else
    metatileId = sMuddySlopeMetatiles[(data[timeIdx] / SLOPE_ANIM_STEP_TIME) | 0];

  MapGridSetMetatileIdAt(x, y, metatileId);
  _drawMapMetatileAt(x, y);
  // 1:1 decomp: immediately puts Frame0 back into the grid (the anim is only drawn).
  MapGridSetMetatileIdAt(x, y, METATILE_General_MuddySlope_Frame0);
}

// 1:1 decomp `Task_MuddySlope(u8 taskId)` (field_tasks.c:893-957).
function Task_MuddySlope(task: DecompTask): void {
  const data = task.data;
  const { x, y } = PlayerGetDestCoords();
  const mapId = ((gSaveBlock1Ptr.location?.mapGroup ?? 0) << 8) | (gSaveBlock1Ptr.location?.mapNum ?? 0);
  switch (data[1]) { // tState
    case 0:
      data[0] = mapId; // tMapId
      data[2] = x; // tPrevX
      data[3] = y; // tPrevY
      data[1] = 1; // tState
      data[SLOPE_DATA_START + 0 * SLOPE_DATA_SIZE] = 0; // tSlopeAnimTime(0) = data[4]
      data[SLOPE_DATA_START + 1 * SLOPE_DATA_SIZE] = 0; // data[7]
      data[SLOPE_DATA_START + 2 * SLOPE_DATA_SIZE] = 0; // data[10]
      data[SLOPE_DATA_START + 3 * SLOPE_DATA_SIZE] = 0; // data[13]
      break;
    case 1:
      // Skip if player hasn't moved.
      if (data[2] === x && data[3] === y) break; // tPrevX / tPrevY
      data[2] = x;
      data[3] = y;
      if (MetatileBehavior_IsMuddySlope(MapGridGetMetatileBehaviorAt(x, y))) {
        for (let i = SLOPE_DATA_START; i <= SLOPE_DATA_END; i += SLOPE_DATA_SIZE) {
          if (data[i] === 0) {
            data[i + SLOPE_TIME] = SLOPE_ANIM_TIME;
            data[i + SLOPE_X] = x;
            data[i + SLOPE_Y] = y;
            break;
          }
        }
      }
      break;
  }

  let cameraOffsetX: number, cameraOffsetY: number;
  if (gCamera.active && mapId !== data[0]) { // tMapId
    data[0] = mapId;
    cameraOffsetX = gCamera.x;
    cameraOffsetY = gCamera.y;
  } else {
    cameraOffsetX = 0;
    cameraOffsetY = 0;
  }

  for (let i = SLOPE_DATA_START; i <= SLOPE_DATA_END; i += SLOPE_DATA_SIZE) {
    if (data[i + SLOPE_TIME]) {
      data[i + SLOPE_X] -= cameraOffsetX;
      data[i + SLOPE_Y] -= cameraOffsetY;
      SetMuddySlopeMetatile(data, i + SLOPE_TIME, data[i + SLOPE_X], data[i + SLOPE_Y]);
    }
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Time-based events (field_tasks.c:144-177)
// ════════════════════════════════════════════════════════════════════════════
// #define tState           data[0]
// #define tAmbientCryState data[1]
// #define tAmbientCryDelay data[2]
const TIME_UPDATE_INTERVAL = 1 << 12;

// 1:1 decomp `RunTimeBasedEvents(s16 *data)` (field_tasks.c:150-166). Calls
// DoTimeBasedEvents when bit 12 of gMain.vblankCounter1 goes to 1 (≈ every
// 4096 frames). The state machine avoids re-triggering while the bit stays
// high.
function RunTimeBasedEvents(data: number[]): void {
  switch (data[0]) { // tState
    case 0:
      if (gMain.vblankCounter1 & TIME_UPDATE_INTERVAL) {
        DoTimeBasedEvents();
        data[0]++;
      }
      break;
    case 1:
      if (!(gMain.vblankCounter1 & TIME_UPDATE_INTERVAL))
        data[0]--;
      break;
  }
}

// 1:1 decomp `Task_RunTimeBasedEvents(u8 taskId)` (field_tasks.c:168-177).
// Periodic tick of DoTimeBasedEvents (berry growth / RTC) as long as the player
// controls are not locked. `DoTimeBasedEvents` is ALSO called at map-load
// (1:1) — both triggers coexist in the decomp (DoTimeBasedEvents is
// idempotent: it acts on the elapsed RTC time, not on the number of calls).
function Task_RunTimeBasedEvents(task: DecompTask): void {
  if (!ArePlayerFieldControlsLocked()) {
    RunTimeBasedEvents(task.data);
    // 1:1 : `UpdateAmbientCry(&tAmbientCryState, &tAmbientCryDelay)` — AUDIO
    // (ambient Pokémon cries) SKIP (out of scope). data[1]/data[2] vestigial.
  }
}
