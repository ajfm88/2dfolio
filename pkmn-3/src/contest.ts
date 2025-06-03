/**
 * contest.ts — Strict 1:1 port (PARTIAL mirror) of `src/contest.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/contest.c`
 *                  + `src/data/contest_opponents.h` (gDefaultContestWinners).
 *
 * Scope ported: the new-game SEEDING (`ResetLinkContestBoolean`,
 * `ClearContestWinnerPicsInContestHall`, `ResetContestLinkResults` +
 * `gDefaultContestWinners`). The contests themselves = Tier 4.
 */

import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { CONTEST_CATEGORIES_COUNT, CONTESTANT_COUNT } from '../include/constants/global';
import {
  SPECIES_ELECTRIKE, SPECIES_TROPIUS, SPECIES_XATU, SPECIES_PLUSLE,
  SPECIES_SHUPPET, SPECIES_ZANGOOSE, SPECIES_LOUDRED, SPECIES_DELCATTY,
} from '../include/constants/species';
import type { ContestWinner } from './engine/save/save-blocks';

// 1:1 decomp constants/contest.h:15-19 + :47.
const CONTEST_RANK_NORMAL = 0;
const CONTEST_RANK_SUPER = 1;
const CONTEST_RANK_HYPER = 2;
const CONTEST_RANK_MASTER = 3;
/** 1:1 `(CONTEST_WINNER_MUSEUM_COOL - 1)` = 8 (constants/contest.h:47). */
export const MUSEUM_CONTEST_WINNERS_START = 8;

// 1:1 decomp data/contest_opponents.h:142 + constants/global.h:86.
const CONTEST_AI_TRAINER_ID = 0xFFFF;
const CONTEST_CATEGORY_COOL = 0;
const CONTEST_CATEGORY_BEAUTY = 1;
const CONTEST_CATEGORY_CUTE = 2;
const CONTEST_CATEGORY_SMART = 3;
const CONTEST_CATEGORY_TOUGH = 4;

/** 1:1 decomp `EWRAM_DATA u32 gLinkContestFlags` (contest.c). */
export let gLinkContestFlags = 0;

/** 1:1 decomp `void ResetLinkContestBoolean(void)` (contest.c:1000-1003). */
export function ResetLinkContestBoolean(): void {
  gLinkContestFlags = 0;
}

/** 1:1 decomp `gDefaultContestWinners[]` (data/contest_opponents.h:144-215):
 *  the 8 default paintings of the contest hall (6 shown + 2 unused).
 *  FR ROM names (FR build of the decomp, text quoted 1:1). Species resolved
 *  from constants/species.h. */
const gDefaultContestWinners: readonly ContestWinner[] = [
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_ELECTRIKE, contestCategory: CONTEST_CATEGORY_CUTE,   monName: 'ELECTER',  trainerName: 'EZRA',    contestRank: CONTEST_RANK_NORMAL }, // [CONTEST_WINNER_HALL_1]
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_TROPIUS,   contestCategory: CONTEST_CATEGORY_COOL,   monName: 'TROPO',   trainerName: 'ALLAN', contestRank: CONTEST_RANK_HYPER },  // [CONTEST_WINNER_HALL_2]
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_XATU,      contestCategory: CONTEST_CATEGORY_BEAUTY, monName: 'TUXA',    trainerName: 'JULIET',   contestRank: CONTEST_RANK_NORMAL }, // [CONTEST_WINNER_HALL_3]
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_PLUSLE,    contestCategory: CONTEST_CATEGORY_TOUGH,  monName: 'PULSE',   trainerName: 'BAILY',   contestRank: CONTEST_RANK_MASTER }, // [CONTEST_WINNER_HALL_4]
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_SHUPPET,   contestCategory: CONTEST_CATEGORY_SMART,  monName: 'SHUPUP',  trainerName: 'MELANY', contestRank: CONTEST_RANK_SUPER },  // [CONTEST_WINNER_HALL_5]
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_ZANGOOSE,  contestCategory: CONTEST_CATEGORY_COOL,   monName: 'GOOZAN', trainerName: 'HANA',    contestRank: CONTEST_RANK_HYPER },  // [CONTEST_WINNER_HALL_6]
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_LOUDRED,   contestCategory: CONTEST_CATEGORY_BEAUTY, monName: 'LOUDED',  trainerName: 'BRYANT',    contestRank: CONTEST_RANK_HYPER },  // [CONTEST_WINNER_HALL_UNUSED_1]
  { personality: 0, trainerId: CONTEST_AI_TRAINER_ID, species: SPECIES_DELCATTY,  contestCategory: CONTEST_CATEGORY_CUTE,   monName: 'KITSY',   trainerName: 'OMAR',    contestRank: CONTEST_RANK_MASTER }, // [CONTEST_WINNER_HALL_UNUSED_2]
];

/** 1:1 decomp `void ClearContestWinnerPicsInContestHall(void)` (contest.c:5630-5636):
 *  resets the 8 default arrays (indices 0..MUSEUM_CONTEST_WINNERS_START-1). */
export function ClearContestWinnerPicsInContestHall(): void {
  for (let i = 0; i < MUSEUM_CONTEST_WINNERS_START; i++) {
    gSaveBlock1Ptr.contestWinners[i] = { ...gDefaultContestWinners[i] };
  }
}

/** 1:1 decomp `void ResetContestLinkResults(void)` (contest.c:5512-5520). */
export function ResetContestLinkResults(): void {
  for (let i = 0; i < CONTEST_CATEGORIES_COUNT; i++)
    for (let j = 0; j < CONTESTANT_COUNT; j++)
      gSaveBlock2Ptr.contestLinkResults[i][j] = 0;
}
