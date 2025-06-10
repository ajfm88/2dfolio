/**
 * frontier_util.ts — STRICT 1:1 port (PARTIAL mirror) of `src/frontier_util.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/frontier_util.c`.
 *
 * Ported scope: `ClearRankingHallRecords` (new-game seeding). The rest
 * (challenge status, real records, Frontier specials) = Battle Frontier
 * stage 4.
 */

import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { CopyTrainerId } from './new_game';
import { HALL_FACILITIES_COUNT, TRAINER_ID_LENGTH } from '../include/constants/global';
import {
  FRONTIER_MODE_COUNT, FRONTIER_MODE_MULTIS, FRONTIER_MODE_SINGLES,
  CHALLENGE_STATUS_SAVING,
} from '../include/constants/battle_frontier';

// 1:1 decomp constants/global.h:73/:78.
const HALL_RECORDS_COUNT = 3;
const FRONTIER_LVL_MODE_COUNT = 2;

/** 1:1 decomp `enum { FRONTIER_LVL_50, FRONTIER_LVL_OPEN, FRONTIER_LVL_TENT }`
 *  (constants/battle_frontier.h) → FRONTIER_LVL_TENT = 2 (= upper bound of the
 *  winStreak loops, numerically = FRONTIER_LVL_MODE_COUNT). */
const FRONTIER_LVL_TENT = 2;

/** 1:1 decomp `void ClearRankingHallRecords(void)` (frontier_util.c:2388-2425).
 *  Decomp note: "UB: Passing 0 as a pointer instead of a pointer holding a
 *  value of 0" — the UBFIX branch passes an id of 4 zeros; same result. */
export function ClearRankingHallRecords(): void {
  const emptyId = new Array(TRAINER_ID_LENGTH).fill(0);
  for (let i = 0; i < HALL_FACILITIES_COUNT; i++) {
    for (let j = 0; j < FRONTIER_LVL_MODE_COUNT; j++) {
      for (let k = 0; k < HALL_RECORDS_COUNT; k++) {
        const rec = gSaveBlock2Ptr.hallRecords1P[i][j][k];
        CopyTrainerId(rec.id, emptyId);
        rec.name = '';   // 1:1 name[0] = EOS
        rec.winStreak = 0;
      }
    }
  }
  for (let j = 0; j < FRONTIER_LVL_MODE_COUNT; j++) {
    for (let k = 0; k < HALL_RECORDS_COUNT; k++) {
      const rec = gSaveBlock2Ptr.hallRecords2P[j][k];
      CopyTrainerId(rec.id1, emptyId);
      CopyTrainerId(rec.id2, emptyId);
      rec.name1 = '';
      rec.name2 = '';
      rec.winStreak = 0;
    }
  }
}

/** 1:1 decomp `void ResetWinStreaks(void)` (frontier_util.c:1781-1807). Resets to
 *  zero all the Battle Frontier win streaks + the active flags, and switches the
 *  challengeStatus to SAVING if it was non-zero. Called by CB2_ContinueSavedGame
 *  only if `gSaveFileStatus == SAVE_STATUS_ERROR` (corrupt save). */
export function ResetWinStreaks(): void {
  const frontier = gSaveBlock2Ptr.frontier;
  frontier.winStreakActiveFlags = 0;
  for (let battleMode = 0; battleMode < FRONTIER_MODE_COUNT; battleMode++) {
    for (let lvlMode = 0; lvlMode < FRONTIER_LVL_TENT; lvlMode++) {
      frontier.towerWinStreaks[battleMode][lvlMode] = 0;
      if (battleMode < FRONTIER_MODE_MULTIS) {
        frontier.domeWinStreaks[battleMode][lvlMode] = 0;
        frontier.palaceWinStreaks[battleMode][lvlMode] = 0;
        frontier.factoryWinStreaks[battleMode][lvlMode] = 0;
      }
      if (battleMode === FRONTIER_MODE_SINGLES) {
        frontier.arenaWinStreaks[lvlMode] = 0;
        frontier.pikeWinStreaks[lvlMode] = 0;
        frontier.pyramidWinStreaks[lvlMode] = 0;
      }
    }
  }
  if (frontier.challengeStatus !== 0)
    frontier.challengeStatus = CHALLENGE_STATUS_SAVING;
}
