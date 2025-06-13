/**
 * link_rfu_3.ts — Port 1:1 STRICT (partial MIRROR) of `src/link_rfu_3.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/link_rfu_3.c`.
 *
 * Scope ported: `WipeTrainerNameRecords` (new-game seeding). The rest of the
 * file = RFU stack (GBA wireless adapter) — hardware link, exempt
 * ([[hardware-non-1to1-exemptions]]).
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';

/** 1:1 decomp `void WipeTrainerNameRecords(void)` (link_rfu_3.c:976-985). */
export function WipeTrainerNameRecords(): void {
  for (let i = 0; i < gSaveBlock1Ptr.trainerNameRecords.length; i++) {
    gSaveBlock1Ptr.trainerNameRecords[i].trainerId = 0;
    gSaveBlock1Ptr.trainerNameRecords[i].trainerName = '';  // 1:1 CpuFill16(0, …)
  }
}
