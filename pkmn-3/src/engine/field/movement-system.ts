/**
 * movement-system.ts — glue for the `applymovement` / `waitmovement` opcodes.
 *
 * ROLE: THIN bridge between the script opcode level (ScrCmd_applymovement /
 * ScrCmd_waitmovement) and the 1:1 decomp ScriptMovement subsystem
 * (`game/script_movement.ts`). Pipeline:
 *   movement label → sequence of action strings (`_resolveMovementLabel`)
 *   → numeric IDs MOVEMENT_ACTION_X (`ConvertMovementActionsToIds`)
 *   → enqueue (`ScriptMovement_StartObjectMovementScript`)
 *   → ticked by `ScriptMovement_MoveObjects` → `ObjectEventSetHeldMovement`
 *   → `gMovementActionFuncs[]` (the REAL decomp path, in `event_object_movement.ts`).
 *
 * Decomp source of truth:
 *   - `refs/pokeemeraude/src/script_movement.c`
 *     (ScriptMovement_StartObjectMovementScript / *_IsObjectMovementFinished)
 *   - `refs/pokeemeraude/src/scrcmd.c`
 *     (ScrCmd_applymovement / ScrCmd_waitmovement — which call the above)
 *
 * HISTORY (elimination 2026-06-18): this file hosted an in-house dispatcher
 * `_queues` (string → `_tickWalk`/`_tickJump`/`_setFacing`/… ~700 lines) used as a
 * FALLBACK when an action was not mappable OR ScriptMovement refused a slot.
 * It was an in-house DUPLICATE of the MovementAction Step funcs that already live in
 * `event_object_movement.ts` (`gMovementActionFuncs[]`). Verified DEAD at runtime:
 *   - intro truck step-off (3× real applymovement: PlayerStepOffTruck + MomExitHouse
 *     + MomApproachPlayerAtTruck, each followed by waitmovement 0) → 0 uses of the fallback.
 *   - exotic synthetic battery (slide/acro/emote/ride_water/walk_slow/walk_in_place
 *     + face_player/lock on the NPC side) → 0 uses of the fallback.
 * The map `_MOVEMENT_ACTION_NAME_TO_ID` (script_movement.ts) covers all the real decomp
 * actions; a ScriptMovement slot refusal is itself 1:1 (ScrCmd_applymovement
 * ignores the return → no-op, as in the ROM). The in-house fallback was therefore REMOVED:
 * 100% of the routing now goes through the decomp ScriptMovement path.
 */

import { gObjectEvents } from '../../event_object_movement';
import type { ObjectEvent } from '../../event_object_movement';
import { gPlayerAvatar } from '../../field_player_avatar';
import {
  ConvertMovementActionsToIds,
  ScriptMovement_StartObjectMovementScript,
  ScriptMovement_IsObjectMovementFinished,
} from '../../script_movement';
import { VarGet } from '../script/script-vars';

// ─── Movement label resolver ─────────────────────────────────────────────────

/** Hook for looking up the movement action sequence by label (e.g.
 *  'LittlerootTown_Movement_PlayerStepOffTruck' → ['jump_right', 'delay_16', ...]).
 *  Set by script-runtime when the map scripts load. */
let _resolveMovementLabel: ((label: string) => string[] | null) | null = null;

export function setMovementLabelResolver(fn: (label: string) => string[] | null): void {
  _resolveMovementLabel = fn;
}

// ─── Public API (applymovement / waitmovement) ───────────────────────────────

/** Enqueue movements for a target localId via ScriptMovement (1:1 decomp).
 *
 *  @param targetLocalId LOCALID_PLAYER, LOCALID_X, VAR_*, or a number.
 *  @param movementLabelOrActions Label (resolved via `_resolveMovementLabel`) OR
 *                                an array of action strings, resolved directly.
 *
 *  1:1 decomp `ScrCmd_applymovement` → `ScriptMovement_StartObjectMovementScript`:
 *  converts the action strings → numeric IDs, resolves the target → objEventId,
 *  enqueues on the ScriptMovement task. The `refused` return is ignored (the ROM does not
 *  use it — slot taken = no-op).
 */
export function applyMovement(targetLocalId: string, movementLabelOrActions: string | string[]): void {
  let actions: string[] | null = null;
  if (Array.isArray(movementLabelOrActions)) {
    actions = movementLabelOrActions;
  } else if (_resolveMovementLabel) {
    actions = _resolveMovementLabel(movementLabelOrActions);
  }
  if (!actions || actions.length === 0) {
    console.warn(`[movement-system] applyMovement: label ${movementLabelOrActions} unresolved or empty`);
    return;
  }

  const target = _resolveTarget(targetLocalId);
  if (!target) return;
  const objEventId = target.isPlayer
    ? gPlayerAvatar.objectEventId
    : (target.npc ? gObjectEvents.indexOf(target.npc) : -1);
  if (objEventId < 0) return;

  const script = ConvertMovementActionsToIds(actions);
  if (script === null) {
    // Action not mapped in `_MOVEMENT_ACTION_NAME_TO_ID`: surface the 1:1 gap
    // instead of hiding it (the historical in-house fallback is removed).
    console.warn(`[movement-system] applyMovement: actions not mappable ${JSON.stringify(actions)}`);
    return;
  }
  // 1:1 signature restored (localId, mapNum, mapGroup) — we go back through
  // the identity of the resolved object event (special localIds included).
  const npc = gObjectEvents[objEventId];
  ScriptMovement_StartObjectMovementScript(npc.localId, npc.mapNum, npc.mapGroup, script);
}

/** True if the ScriptMovement queue for targetLocalId is done (= no-op if absent). */
export function isMovementDone(targetLocalId: string): boolean {
  const target = _resolveTarget(targetLocalId);
  if (!target) return true;
  const objEventId = target.isPlayer
    ? gPlayerAvatar.objectEventId
    : (target.npc ? gObjectEvents.indexOf(target.npc) : -1);
  if (objEventId < 0) return true;
  const npc = gObjectEvents[objEventId];
  return ScriptMovement_IsObjectMovementFinished(npc.localId, npc.mapNum, npc.mapGroup);
}

/** True if ALL ScriptMovement queues are done. Used by `waitmovement 0`. */
export function isAllMovementsDone(): boolean {
  for (let i = 0; i < gObjectEvents.length; i++) {
    const npc = gObjectEvents[i];
    if (!npc || !npc.active) continue;
    if (!ScriptMovement_IsObjectMovementFinished(npc.localId, npc.mapNum, npc.mapGroup)) return false;
  }
  return true;
}

// ─── Target resolver ─────────────────────────────────────────────────────────

interface MovementTarget {
  isPlayer: boolean;
  npc?: ObjectEvent;
}

function _resolveTarget(key: string): MovementTarget | null {
  if (key === 'PLAYER' || key === 'LOCALID_PLAYER' || key === '255') return { isPlayer: true };
  // 1:1 decomp: if VAR_*, read the value (= a number that matches localId).
  if (key.startsWith('VAR_')) {
    const n = VarGet(key);
    // 255 = LOCALID_PLAYER (= 1:1 decomp).
    if (n === 255) return { isPlayer: true };
    for (const npc of gObjectEvents) {
      if (npc.active && npc.localId === n) return { isPlayer: false, npc };
    }
    return null;
  }
  // Find NPC by localIdRaw match (= LOCALID_X string).
  for (const npc of gObjectEvents) {
    if (!npc.active) continue;
    if (npc.localIdRaw === key) return { isPlayer: false, npc };
  }
  // Fallback: match by numeric localId if key is a number.
  const n = parseInt(key, 10);
  if (!Number.isNaN(n)) {
    for (const npc of gObjectEvents) {
      if (npc.active && npc.localId === n) return { isPlayer: false, npc };
    }
  }
  return null;
}
