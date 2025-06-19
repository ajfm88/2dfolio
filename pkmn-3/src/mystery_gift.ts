/**
 * mystery_gift.ts — STRICT 1:1 port (PARTIAL mirror) of `src/mystery_gift.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/mystery_gift.c`.
 *
 * Ported scope: the new-game SEEDING (`ClearMysteryGift` +
 * `ClearSavedWonderNewsMetadata` + `GetSavedWonderNewsMetadata`). The real
 * Wonder Card/News (validation, e-card receipt) = link/e-Reader feature,
 * exempt, later workstream.
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { emptyMysteryGift } from './engine/save/save-blocks';
import type { WonderNewsMetadata } from './engine/save/save-blocks';
import { WonderNews_Reset } from './wonder_news';
import { InitQuestionnaireWords } from './easy_chat';

/** 1:1 decomp `struct WonderNewsMetadata *GetSavedWonderNewsMetadata(void)`
 *  (mystery_gift.c:49-52). */
export function GetSavedWonderNewsMetadata(): WonderNewsMetadata {
  return gSaveBlock1Ptr.mysteryGift.newsMetadata;
}

/** 1:1 decomp `static void ClearSavedWonderNewsMetadata(void)` (mystery_gift.c:109-113):
 *  CpuFill32(0, GetSavedWonderNewsMetadata(), sizeof) + WonderNews_Reset().
 *  (The decomp itself notes: « Clear is redundant, WonderNews_Reset would be
 *  sufficient » — WonderNews_Reset rewrites the 4 fields.) */
function ClearSavedWonderNewsMetadata(): void {
  const data = GetSavedWonderNewsMetadata();
  data.newsType = 0;
  data.sentRewardCounter = 0;
  data.rewardCounter = 0;
  data.berry = 0;
  WonderNews_Reset();
}

/** 1:1 decomp `void ClearMysteryGift(void)` (mystery_gift.c:27-32):
 *  CpuFill32(0, &gSaveBlock1Ptr->mysteryGift, sizeof) → here: REPLACES
 *  the struct with the zero factory (emptyMysteryGift), then the 2 seedings. */
export function ClearMysteryGift(): void {
  gSaveBlock1Ptr.mysteryGift = emptyMysteryGift();
  ClearSavedWonderNewsMetadata();
  InitQuestionnaireWords();
}
