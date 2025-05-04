/**
 * scrcmd_flash.ts — shared "flash" logic (setflashlevel) path A.
 *
 * Decomp home = overworld.c (SetFlashLevel). The ANIMATION (`animateflash`) now goes
 * through the real `AnimateFlash` (field_screen_effect.ts → WIN0 scanline effect),
 * no longer through the former workaround `makeAnimateFlashPoll` (removed along with harness/gba/flash-mask.ts).
 *
 * Source of truth (flash level) = `gSaveBlock1Ptr->flashLevel`, read by
 * `GetFlashLevel()` (field_screen_effect.ts / overworld.c:988) — the one used by
 * `InitCurrentFlashLevelScanlineEffect` (map load) and `AnimateFlash`.
 */
import { gSaveBlock1Ptr } from './engine/save/save-block-state';

/** 1:1 decomp `gMaxFlashLevel = ARRAY_COUNT(sFlashLevelToRadius) - 1 = 8` (field_screen_effect.c:54). */
export const gMaxFlashLevel = 8;

/** 1:1 decomp `void SetFlashLevel(s32 flashLevel)` (overworld.c:981):
 *    if (flashLevel < 0 || flashLevel > gMaxFlashLevel) flashLevel = 0;
 *    gSaveBlock1Ptr->flashLevel = flashLevel; */
export function SetFlashLevel(flashLevel: number): void {
  if (flashLevel < 0 || flashLevel > gMaxFlashLevel) flashLevel = 0;
  gSaveBlock1Ptr.flashLevel = flashLevel & 0xF;
}

// Exposed for SetDefaultFlashLevel (overworld.ts) without a static import (anti-cycle ESM).
(globalThis as Record<string, unknown>).__SetFlashLevel = SetFlashLevel;
