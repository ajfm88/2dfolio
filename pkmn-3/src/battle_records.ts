/**
 * battle_records.ts — STRICT 1:1 port (PARTIAL mirror) of `src/battle_records.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/battle_records.c`.
 *
 * Ported scope: the new-game SEEDING (`ClearPlayerLinkBattleRecords` +
 * `ClearLinkBattleRecord(s)`). The Trainer Card / record link screen (Update*,
 * ShowLinkBattleRecords) = link feature, later workstream.
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { SetGameStat } from './field_player_avatar';
import {
  GAME_STAT_LINK_BATTLE_WINS, GAME_STAT_LINK_BATTLE_LOSSES, GAME_STAT_LINK_BATTLE_DRAWS,
} from '../include/constants/game_stat';
import type { LinkBattleRecord } from './engine/save/save-blocks';

// 1:1 decomp global.h:726.
const LINK_B_RECORDS_COUNT = 5;

/** 1:1 decomp `static void ClearLinkBattleRecord(struct LinkBattleRecord *record)`
 *  (battle_records.c:91-99). */
function ClearLinkBattleRecord(record: LinkBattleRecord): void {
  record.name = '';   // 1:1 :94 name[0] = EOS (CpuFill16 0 on the whole struct)
  record.trainerId = 0;
  record.wins = 0;
  record.losses = 0;
  record.draws = 0;
}

/** 1:1 decomp `static void ClearLinkBattleRecords(struct LinkBattleRecord *records)`
 *  (battle_records.c:101-112). */
function ClearLinkBattleRecords(records: LinkBattleRecord[]): void {
  for (let i = 0; i < LINK_B_RECORDS_COUNT; i++) {
    ClearLinkBattleRecord(records[i]);
  }
  SetGameStat(GAME_STAT_LINK_BATTLE_WINS, 0);
  SetGameStat(GAME_STAT_LINK_BATTLE_LOSSES, 0);
  SetGameStat(GAME_STAT_LINK_BATTLE_DRAWS, 0);
}

/** 1:1 decomp `void ClearPlayerLinkBattleRecords(void)` (battle_records.c:223-226). */
export function ClearPlayerLinkBattleRecords(): void {
  ClearLinkBattleRecords(gSaveBlock1Ptr.linkBattleRecords.entries);
}
