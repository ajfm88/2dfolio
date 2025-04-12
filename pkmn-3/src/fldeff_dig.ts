/**
 * fldeff_dig.ts — Port of `src/fldeff_dig.c` (TM/HM Dig / move Dig outside battle).
 *
 * Source of truth: refs/pokeemeraude/src/fldeff_dig.c
 *
 * ⚠️ WARP CORE (simplified, same decision as Teleport): the move warps to the
 * `escapeWarp` (entrance of the current dungeon) with a fade. The 1:1 digging
 * ANIMATION (`Task_UseDigEscapeRopeOnField`: the character digs downward) =
 * FOLLOW-UP (direct manipulation of the player sprite, entangled with the M3
 * rendering, like the Teleport spin).
 *
 * `SetUpFieldMove_Dig` (= CanUseDigOrEscapeRopeOnCurMap = gMapHeader.allowEscaping)
 * + the YES/NO "Want to escape from here and return to {STR_VAR_1}?" are in
 * party-screen.ts. `FieldCallback_Dig` (gPostMenuFieldCallback) is exposed
 * below (__FieldCallback_Dig, ESM cycle guard).
 */

import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import { Overworld_ResetStateAfterDigEscRope } from './overworld';
import { setPendingWarp } from './overworld';
import { FieldEffectActiveListRemove } from './field_effect';
import { FadeScreen, FADE_TO_BLACK } from './field_weather';
import { gMapHeader } from './fieldmap';

/** 1:1 decomp `FLDEFF_USE_DIG = 38` (include/constants/field_effects.h). */
const FLDEFF_USE_DIG = 38;

/** SHARED warp core Dig/EscapeRope (simplified, same decision as Teleport): fade
 *  + warp to the `escapeWarp` (entrance of the current dungeon, set by `setescapewarp`).
 *  The port stores it in `globalThis.__escapeWarp` ({mapName WITHOUT the MAP_ prefix, x, y}).
 *  The 1:1 spin/digging (Task_*WarpOut state machine) = rendering follow-up. */
function _warpToEscapeWarp(): void {
  const esc = (globalThis as Record<string, unknown>).__escapeWarp as
    { mapName?: string; x?: number; y?: number } | undefined;
  if (esc && esc.mapName) {
    const destMap = esc.mapName.startsWith('MAP_') ? esc.mapName : `MAP_${esc.mapName}`;
    // ≈ WarpFadeOutScreen (FADE_TO_BLACK).
    FadeScreen(FADE_TO_BLACK, 0);
    setPendingWarp(
      { destMap, x: esc.x ?? 0, y: esc.y ?? 0, elevation: 0, warpId: -1 },
      'step',
    );
  } else {
    console.warn('[escapeWarp] no escapeWarp set (setescapewarp)');
  }
}

/** 1:1 decomp `FldEff_UseDig` (fldeff_dig.c:38) → warp to escapeWarp. */
export function FldEff_UseDig(_rt: DecompRuntime): number {
  FieldEffectActiveListRemove(FLDEFF_USE_DIG);
  _warpToEscapeWarp();
  return 0;  // FALSE
}

/** 1:1 decomp `CanUseDigOrEscapeRopeOnCurMap` (item_use.c:922):
 *      return gMapHeader.allowEscaping; */
export function CanUseDigOrEscapeRopeOnCurMap(): boolean {
  return gMapHeader?.allowEscaping === true;
}

/** 1:1 decomp `StartEscapeRopeFieldEffect` (field_effect.c:2242) — simplified (the player's
 *  spin + WarpFadeOut = state machine Task_EscapeRopeWarpOut, rendering follow-up M3
 *  like the Dig digging): LockPlayerFieldControls + warp to __escapeWarp.
 *  DEBT: FreezeObjectEvents + the spin animation. */
export function StartEscapeRopeFieldEffect(): void {
  (globalThis as Record<string, unknown>).__sLockFieldControls = true;  // LockPlayerFieldControls
  _warpToEscapeWarp();
}

/** 1:1 decomp `FieldCallback_Dig(void)` (fldeff_dig.c:28):
 *      Overworld_ResetStateAfterDigEscRope();
 *      FieldEffectStart(FLDEFF_USE_DIG);
 *      gFieldEffectArguments[0] = GetCursorSelectionMonId();   // show-mon no-op
 *  Set as `gPostMenuFieldCallback` by SetUpFieldMove_Dig (party menu). */
export function FieldCallback_Dig(): void {
  Overworld_ResetStateAfterDigEscRope();
  const start = (globalThis as Record<string, unknown>).FieldEffectStart as ((id: number) => void) | undefined;
  start?.(FLDEFF_USE_DIG);
}

// Exposed for party-screen (SetUpFieldMove_Dig) without a static import (ESM cycle guard).
(globalThis as Record<string, unknown>).__FieldCallback_Dig = FieldCallback_Dig;
