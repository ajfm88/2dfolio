/**
 * fldeff_teleport.ts — Port of `src/fldeff_teleport.c` (TM/HM move Teleport).
 *
 * Source of truth: refs/pokeemeraude/src/fldeff_teleport.c
 *                  + field_effect.c:2356 (Task_TeleportWarpOut / TeleportWarpIn).
 *
 * ⚠️ WARP CORE (simplified, user decision 2026-06-17): the move warps to the
 * last heal location (lastHealLocation) with a fade. The 1:1 spin-out /
 * spin-in ANIMATION (the character spins on itself and rises off screen, then
 * comes back down spinning) = FOLLOW-UP: it manipulates `sprite->y` directly,
 * which conflicts with the UNIFIED M3 player sprite rendering (positioned in
 * world coords by UpdateObjectEvents), and requires integrating the post-warp
 * `gFieldCallback` into executeWarp. Here we deliver a WORKING teleport; the
 * spin will come separately.
 *
 * `SetUpFieldMove_Teleport` (map-type check) + the YES/NO confirmation are in
 * party-screen.ts. `FieldCallback_Teleport` (gPostMenuFieldCallback) is exposed
 * below (__FieldCallback_Teleport, ESM cycle guard).
 */

import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import { Overworld_ResetStateAfterTeleport } from './overworld';
import { setPendingWarp } from './overworld';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { GetHealLocationByName } from './heal_location';
import { FieldEffectActiveListRemove } from './field_effect';
import { FadeScreen, FADE_TO_BLACK } from './field_weather';

/** 1:1 decomp `FLDEFF_USE_TELEPORT = 63` (include/constants/field_effects.h). */
const FLDEFF_USE_TELEPORT = 63;

/** Warp core (simplified) of `FldEff_UseTeleport` (fldeff_teleport.c:34) +
 *  `StartTeleportFieldEffect` (`SetWarpDestinationToLastHealLocation` + WarpIntoMap):
 *  warp to `gSaveBlock1Ptr->lastHealLocation`. The spin-out (Task_TeleportWarpOut)
 *  is REPLACED by a simple FADE_TO_BLACK (≈ WarpFadeOutScreen) → followed by the warp.
 *  The connection warp = `setPendingWarp({destMap, x, y}, 'step')` (= __devGotoMap,
 *  proven by DIVE). */
export function FldEff_UseTeleport(_rt: DecompRuntime): number {
  FieldEffectActiveListRemove(FLDEFF_USE_TELEPORT);
  // The port stores the heal location as a STRING ID (gSaveBlock1Ptr.respawnLocation,
  // set by `setrespawn`) instead of lastHealLocation.{mapGroup,mapNum} (decomp).
  // We resolve it via the heal_location table → (map, x, y).
  const respawn = (gSaveBlock1Ptr as { respawnLocation?: string }).respawnLocation;
  const heal = GetHealLocationByName(respawn);
  if (heal) {
    // ≈ WarpFadeOutScreen (FADE_TO_BLACK); the 1:1 spin-out = follow-up.
    FadeScreen(FADE_TO_BLACK, 0);
    setPendingWarp(
      { destMap: heal.map, x: heal.x, y: heal.y, elevation: 0, warpId: -1 },
      'step',
    );
  } else {
    console.warn('[FldEff_UseTeleport] no respawnLocation resolved:', respawn);
  }
  return 0;  // FALSE
}

/** 1:1 decomp `FieldCallback_Teleport(void)` (fldeff_teleport.c:24):
 *      Overworld_ResetStateAfterTeleport();
 *      FieldEffectStart(FLDEFF_USE_TELEPORT);
 *      gFieldEffectArguments[0] = GetCursorSelectionMonId();   // show-mon no-op (set by the menu)
 *  Set as `gPostMenuFieldCallback` by SetUpFieldMove_Teleport (party menu). */
export function FieldCallback_Teleport(): void {
  Overworld_ResetStateAfterTeleport();
  const start = (globalThis as Record<string, unknown>).FieldEffectStart as ((id: number) => void) | undefined;
  start?.(FLDEFF_USE_TELEPORT);
}

// Exposed for party-screen (SetUpFieldMove_Teleport) without a static import (ESM cycle guard).
(globalThis as Record<string, unknown>).__FieldCallback_Teleport = FieldCallback_Teleport;
