/**
 * battle/util.ts — helpers shared between opcodes.
 *
 * Source of truth (1:1 decomp):
 *   - `refs/pokeemeraude/src/battle_util.c`
 *   - `refs/pokeemeraude/src/battle_main.c`
 *   - `refs/pokeemeraude/src/battle_anim_mons.c:859` (GetBattlerAtPosition)
 *
 * Helpers exposed:
 *   - `getBattlerForBattleScript(arg)` 1:1 decomp (full BS_* enum)
 *   - `GetBattlerAtPosition(position)` 1:1 decomp (search gBattlerPositions[])
 *   - `FaintClearSetData()` full 1:1 decomp (= skip the gProtectStructs/gBattleStruct/
 *     gBattleResources fields, rarely used for Phase 1)
 */

import {
  gBattleMons, gBattlerAttacker, gBattlerTarget, gEffectBattler,
  gBattlerFainted, gBattleScripting, gStatuses3, gLastMoves,
  gLastLandedMoves, gLastResultingMoves, gLastHitBy, gLastHitByType,
  gLastPrintedMoves,
  gActiveBattler, gDisableStructs, gProtectStructs,
  gBattleStruct, gBattlersCount, gCurrentMove,
  gActionSelectionCursor, gMoveSelectionCursor,
  gBattleResourcesFlags,
} from './state';
import { getSpeciesTypes } from '../../data/pokemon/species_info';
import { STATUS2_DESTINY_BOND, STATUS3_GRUDGE } from './constants';
import {
  STATUS2_MULTIPLETURNS, STATUS2_UPROAR, STATUS2_BIDE, STATUS2_LOCK_CONFUSE,
  STATUS3_SEMI_INVULNERABLE,
  STATUS2_ESCAPE_PREVENTION, STATUS2_WRAPPED,
  STATUS2_INFATUATION,
  GET_BATTLER_SIDE,
  ABILITY_CLOUD_NINE, ABILITY_AIR_LOCK,
} from './constants';
import {
  BS_TARGET, BS_ATTACKER, BS_EFFECT_BATTLER, BS_FAINTED,
  BS_ATTACKER_WITH_PARTNER, BS_FAINTED_LINK_MULTIPLE_1,
  BS_FAINTED_LINK_MULTIPLE_2, BS_BATTLER_0,
  BS_ATTACKER_SIDE, BS_NOT_ATTACKER_SIDE, BS_SCRIPTING,
  BS_PLAYER1, BS_OPPONENT1, BS_PLAYER2, BS_OPPONENT2,
  NUM_BATTLE_STATS, DEFAULT_STAT_STAGE, MOVE_NONE,
} from './constants';

// ─── B_POSITION_* + gBattlerPositions + GetBattlerAtPosition/Position : MOVED
//     to the mirror src/game/battle_anim_mons.ts (battle_anim_mons.c:858-859,
//     split of the util grab-bag 2026-06-13). Import (local use: getBattlerFor-
//     BattleScript, GetDefaultMoveTarget) + re-export (compat, 14 importers). ──
import {
  B_POSITION_PLAYER_LEFT, B_POSITION_OPPONENT_LEFT,
  B_POSITION_PLAYER_RIGHT, B_POSITION_OPPONENT_RIGHT,
  gBattlerPositions, GetBattlerAtPosition, GetBattlerPosition,
} from '../../battle_anim_mons';
export {
  B_POSITION_PLAYER_LEFT, B_POSITION_OPPONENT_LEFT,
  B_POSITION_PLAYER_RIGHT, B_POSITION_OPPONENT_RIGHT,
  gBattlerPositions, GetBattlerAtPosition, GetBattlerPosition,
};

// ─── getBattlerForBattleScript : MOVED to the mirror game/battle_util.ts
//     (battle_util.c, split of the util grab-bag stage 2, 2026-06-13). ──

// ─── FaintClearSetData (battle_main.c:3264-3360) — 1:1 decomp ───────────

/** 1:1 decomp `FaintClearSetData()` (battle_main.c:3264-3360). Resets
 *  ALL the battle states of a fainted battler. Called by Cmd_tryfaintmon /
 *  Cmd_handlefaintswitch after the faint is confirmed.
 *
 *  Notes (= UI / AI tracking, deferred to Phase 1.4):
 *  - gActionSelectionCursor[], gMoveSelectionCursor[] (= UI cursor state).
 *  - gBattleResources->flags->flags[] (= AI/script flags tracker, ~256 flags).
 *  - ClearBattlerMoveHistory (= per-battler AI move tracking).
 *
 *  The rest is strict 1:1.
 */
// ─── FaintClearSetData — MOVED to the mirror src/game/battle_main.ts
//     (battle_main.c:3270-3355, consolidation C2 2026-06-10). Compat re-export. ──
export { FaintClearSetData } from '../../battle_main';

// ─── CancelMultiTurnMoves : MOVED to the mirror game/battle_util.ts
//     (battle_util.c:864, split of the util grab-bag stage 2, 2026-06-13). ──

// ─── GetScaledHPFraction — MOVED to the mirror src/game/battle_interface.ts
//     (battle_interface.c:2517, consolidation C4 2026-06-09). Compat re-export. ──
export { GetScaledHPFraction } from '../../battle_interface';

// ─── ClearFuryCutterDestinyBondGrudge : MOVED to the mirror game/battle_util.ts
//     (battle_util.c:3798-3803, split of the util grab-bag stage 2, 2026-06-13). ──

// ─── BATTLE_HISTORY (battle_ai_script_commands.c:618-661) — UNIFIED: the store
//     gBattleHistory + RecordAbilityBattle/RecordItemEffectBattle/ClearBattler*History/
//     RecordLastUsedMoveByTarget live in game/battle_ai_script_commands.ts (store
//     read by the AI). The _battleHistory duplicated here was dead (Part B, c979c57a) →
//     removed 2026-06-13. PressurePPLose (battle_util.c:740, live) → game/battle_util.ts.

// ─── GetDefaultMoveTarget : MOVED to the mirror game/pokemon.ts
//     (pokemon.c:3422-3446, split of the util grab-bag, 2026-06-13). ──

// ─── WEATHER_HAS_EFFECT : MOVED to the mirror game/battle_util.ts
//     (battle_util.h:47, split of the util grab-bag stage 2, 2026-06-13). ──

// ─── TurnValuesCleanUp (battle_main.c:4857-4892) — 1:1 decomp ──────────────

// ─── TurnValuesCleanUp — MOVED to the mirror src/game/battle_main.ts
//     (battle_main.c:4857-4892, consolidation C2 2026-06-10). Compat re-export. ──
export { TurnValuesCleanUp } from '../../battle_main';
