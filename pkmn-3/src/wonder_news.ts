/**
 * wonder_news.ts — Port 1:1 STRICT (PARTIAL MIRROR) of `src/wonder_news.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/wonder_news.c`.
 *
 * Ported scope: `WonderNews_Reset` (called by the new-game seeding via
 * ClearMysteryGift → ClearSavedWonderNewsMetadata). The rest (WonderNews_
 * IncrementStepCounter/TryGetReward — e-card/Mystery Gift link feature)
 * = exempt link, later workstream.
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { VarSet } from './engine/script/script-vars';

// 1:1 decomp include/wonder_news.h:5 (enum) — WONDER_NEWS_NONE = 0.
const WONDER_NEWS_NONE = 0;

/** 1:1 decomp `void WonderNews_Reset(void)` (wonder_news.c:42-51). */
export function WonderNews_Reset(): void {
  const data = gSaveBlock1Ptr.mysteryGift.newsMetadata;
  data.newsType = WONDER_NEWS_NONE;
  data.sentRewardCounter = 0;
  data.rewardCounter = 0;
  data.berry = 0;
  VarSet('VAR_WONDER_NEWS_STEP_COUNTER', 0);
}
