/**
 * game/battle_util.ts — MIRROR (partial) of `src/battle_util.c` (pokeemeraude decomp).
 *
 * Contents (by chapter of the .c):
 *   - HandleAction_* (battle_util.c:78-650): UseMove (full), UseItem, Switch,
 *     Run, RunBattleScript, TryFinish, ActionFinished, NothingIsFainted +
 *     HandleFaintedMonActions. [former engine/battle/handle-action.ts]
 *   - TryRunFromBattle (battle_util.c:407-485) + IsRunningFromBattleImpossible
 *     (battle_main.c:4021-4084). [former engine/battle/try-run-from-battle.ts,
 *     mirror merge 2026-06-12]
 *
 * NOT YET HERE (still in engine/battle/, to be absorbed as the mirror grows):
 *   AbilityBattleEffects (ability-battle-effects.ts), ItemBattleEffects
 *   (item-battle-effects.ts), BattleScriptPushCursorAndCallback (battle_main.ts),
 *   the util.ts helpers, Safari/Wally HandleActions (backlog).
 *
 * Dispatch: the 1:1 table `sTurnActionsFuncsTable` (battle_main.c:536) lives in
 * battle_main.ts, which imports the HandleAction_* from here directly.
 */

import {
  gLastUsedItem,
  gBattleMons, gBattlerAttacker, setBattlerAttacker,
  gBattlerTarget, setBattlerTarget,
  gActiveBattler, setActiveBattler,
  gCurrentMove, setCurrentMove,
  gChosenMove, setChosenMove,
  gCurrMovePos, setCurrMovePos,
  gChosenMovePos, setChosenMovePos,
  gChosenMoveByBattler,
  gBattlerByTurnOrder, gCurrentTurnActionNumber,
  gBattleTypeFlags, gBattlersCount,
  gAbsentBattlerFlags,
  gBattleStruct, gBattleResults,
  setCritMultiplier, setMultiHitCounter, setMoveResultFlags,
  gHitMarker, setHitMarker,
  gBattleScripting,
  gBattleCommunication,
  gLockedMoves,
  gProtectStructs, gDisableStructs, gSpecialStatuses,
  gSideTimers,
  setCurrentActionFuncId,
  setLastUsedAbility,
  gActionSelectionCursor, gMoveSelectionCursor,
  gBattlerPartyIndexes,
  gBattleControllerExecFlags, setBattleControllerExecFlags,
  setBattlerFainted, setAbsentBattlerFlags,
} from './engine/battle/state';
import {
  gBattleTextBuff1 as _gBattleTextBuff1_HA,
  PREPARE_MON_NICK_BUFFER,
} from '../include/battle_message';
import {
  STATUS2_MULTIPLETURNS, STATUS2_RECHARGE,
  HITMARKER_NO_PPDEDUCT,
  MOVE_NONE, MOVE_STRUGGLE,
  MOVE_TARGET_SELECTED, MOVE_TARGET_USER, MOVE_TARGET_RANDOM,
  BATTLE_TYPE_DOUBLE, BATTLE_TYPE_PALACE, BATTLE_TYPE_ARENA, BATTLE_TYPE_SAFARI,
  BATTLE_TYPE_TWO_OPPONENTS, BATTLE_TYPE_INGAME_PARTNER, BATTLE_TYPE_MULTI, MULTI_PARTY_SIZE,
  GET_BATTLER_SIDE, B_SIDE_PLAYER,
  BATTLE_OPPOSITE,
  ABILITY_LIGHTNING_ROD,
  TYPE_ELECTRIC,
  NO_TARGET_OVERRIDE,
  B_ACTION_FINISHED, B_ACTION_EXEC_SCRIPT,
  MULTISTRING_CHOOSER,
  MISS_TYPE,
} from './engine/battle/constants';
import { gBitTable, BtlController_EmitPrintString } from './battle_controllers';
import {
  GetBattlerAtPosition, GetBattlerPosition,
  B_POSITION_PLAYER_LEFT, B_POSITION_PLAYER_RIGHT,
  B_POSITION_OPPONENT_LEFT, B_POSITION_OPPONENT_RIGHT,
} from './engine/battle/util';
import { RecordAbilityBattle } from './battle_ai_script_commands';
import { getBattleMove } from './data/battle_moves';
// 1:1 decomp battle_util.c:1942-1945 — HandleFaintedMonActions case 6 applies the
// switch-in effects (Intimidate/Trace/Forecast + items). Direct import (= no
// cycle: ability/item-battle-effects do not import handle-action); same pattern
// as end-turn-effects.ts.
// ─── AbilityBattleEffects (battle_util.c:2414-3200) — absorbed into the mirror 2026-06-13,
//     former engine/battle/ability-battle-effects.ts. New imports (the rest: gBattleMons,
//     Random, getBattleScriptOffset, getBattleMove, GetBattlerAtPosition/Position,
//     constants STATUS1/2/3/ABILITY/TYPE already present → reused). ───
import {
  gLastUsedAbility,
  gBattleWeather, setBattleWeather,
  gBattleResourcesFlags,
} from './engine/battle/state';
import {
  ABILITY_VOLT_ABSORB, ABILITY_WATER_ABSORB, ABILITY_FLASH_FIRE,
  ABILITY_IMMUNITY, ABILITY_OWN_TEMPO, ABILITY_LIMBER,
  ABILITY_WATER_VEIL, ABILITY_MAGMA_ARMOR, ABILITY_OBLIVIOUS,
  ABILITY_DRIZZLE, ABILITY_SAND_STREAM, ABILITY_DROUGHT, ABILITY_INTIMIDATE,
  ABILITY_TRACE, ABILITY_CLOUD_NINE, ABILITY_AIR_LOCK, ABILITY_FORECAST,
  ABILITY_RAIN_DISH, ABILITY_SHED_SKIN, ABILITY_SPEED_BOOST,
  ABILITY_SYNCHRONIZE,
  MOVE_EFFECT_TOXIC,
  ABILITY_COLOR_CHANGE, ABILITY_ROUGH_SKIN, ABILITY_EFFECT_SPORE,
  ABILITY_POISON_POINT, ABILITY_STATIC, ABILITY_FLAME_BODY, ABILITY_CUTE_CHARM,
  STATUS2_INFATUATED_WITH,
  MOVE_EFFECT_BURN, MOVE_EFFECT_PARALYSIS, MOVE_EFFECT_POISON,
  MOVE_EFFECT_AFFECTS_USER,
  MON_GENDERLESS,
  FLAG_MAKES_CONTACT,
  TYPE_WATER, TYPE_FIRE, TYPE_ICE, TYPE_NORMAL,
  B_WEATHER_HAIL,
  STATUS3_INTIMIDATE_POKES, STATUS3_TRACE,
  STATUS3_MUDSPORT, STATUS3_WATERSPORT,
  HITMARKER_STATUS_ABILITY_EFFECT,
  HITMARKER_SYNCHRONIZE_EFFECT,
  MOVE_EFFECT_CERTAIN,
  B_WEATHER_RAIN, B_WEATHER_RAIN_TEMPORARY, B_WEATHER_RAIN_PERMANENT,
  B_WEATHER_SANDSTORM, B_WEATHER_SANDSTORM_PERMANENT,
  B_WEATHER_SUN, B_WEATHER_SUN_PERMANENT,
  BIT_SIDE, BIT_FLANK,
} from './engine/battle/constants';
import { GetGenderFromSpeciesAndPersonality } from '../include/pokemon';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import {
  gBattleTextBuff1 as _gBattleTextBuff1_ABE,
  gBattleTextBuff2 as _gBattleTextBuff2_ABE,
  PREPARE_MON_NICK_WITH_PREFIX_BUFFER,
  PREPARE_ABILITY_BUFFER,
  PREPARE_TYPE_BUFFER,
  B_BUFF_EOS,
} from '../include/battle_message';
import { gBattlerPartyIndexes as _gBattlerPartyIndexes_ABE } from './engine/battle/state';
import { SPECIES_CASTFORM } from '../include/constants/species';
import { RecordAbilityBattle as _recordAbilityBattleFullABE } from './battle_ai_script_commands';
import {
  WEATHER_NONE, WEATHER_RAIN, WEATHER_RAIN_THUNDERSTORM,
  WEATHER_SANDSTORM, WEATHER_DROUGHT, WEATHER_DOWNPOUR,
} from '../include/constants/weather';
// ─── DoFieldEndTurnEffects/DoBattlerEndTurnEffects (battle_util.c:1168-2200) —
//     absorbed into the mirror 2026-06-13, former engine/battle/end-turn-effects.ts. New imports
//     (the rest reuses the earlier blocks; dedup driven by tsc). ───
import {
  gSideStatuses, gWishFutureKnock,
  gProtectStructs as gProtectStructsImport,
} from './engine/battle/state';
import {
  B_WEATHER_RAIN_DOWNPOUR,
  B_WEATHER_SANDSTORM_TEMPORARY,
  B_WEATHER_SUN_TEMPORARY,
  B_WEATHER_HAIL_TEMPORARY,
  SIDE_STATUS_REFLECT, SIDE_STATUS_LIGHTSCREEN, SIDE_STATUS_MIST, SIDE_STATUS_SAFEGUARD,
  STATUS1_TOXIC_TURN,
  STATUS2_CURSED, STATUS2_WRAPPED_TURN,
  STATUS2_LOCK_CONFUSE, STATUS2_LOCK_CONFUSE_TURN,
  STATUS2_UPROAR_TURN,
  STATUS3_LEECHSEED, STATUS3_LEECHSEED_BATTLER,
  STATUS3_ALWAYS_HITS, STATUS3_ALWAYS_HITS_TURN, STATUS3_CHARGED_UP,
  STATUS3_YAWN, STATUS3_YAWN_TURN, STATUS3_PERISH_SONG,
} from './engine/battle/constants';
import { gBattleTextBuff1, PREPARE_MOVE_BUFFER } from '../include/battle_message';
import {
  MOVE_REFLECT, MOVE_LIGHT_SCREEN, MOVE_MIST, MOVE_FUTURE_SIGHT,
} from '../include/constants/moves';
// ─── Helpers battle_util.c absorbed from util.ts (grab-bag, stage 2) ───
import {
  BS_TARGET, BS_ATTACKER, BS_EFFECT_BATTLER, BS_FAINTED,
  BS_ATTACKER_WITH_PARTNER, BS_FAINTED_LINK_MULTIPLE_1,
  BS_FAINTED_LINK_MULTIPLE_2, BS_BATTLER_0,
  BS_ATTACKER_SIDE, BS_NOT_ATTACKER_SIDE, BS_SCRIPTING,
  BS_PLAYER1, BS_OPPONENT1, BS_PLAYER2, BS_OPPONENT2,
  STATUS3_SEMI_INVULNERABLE,
} from './engine/battle/constants';
import { gEffectBattler, gBattlerFainted } from './engine/battle/state';
// ─── ItemBattleEffects (battle_util.c:3240-3800) — absorbed into the mirror 2026-06-13,
//     former engine/battle/item-battle-effects.ts. (setPotentialItemEffectBattler,
//     setLastUsedItem, gLastUsedItem, getBattleMove, Random, GET_BATTLER_SIDE,
//     B_SIDE_PLAYER, STATUS1/2_*, gPlayerParty/GetMonData, gBattlerPartyIndexes,
//     GetItemHoldEffect, MAX_MON_MOVES: already present here → reused.) ───
import { gBattleMoveDamage, setEffectBattler } from './engine/battle/state';
import {
  NUM_BATTLE_STATS, DEFAULT_STAT_STAGE,
  MOVE_EFFECT_BYTE, MOVE_EFFECT_FLINCH, MOVE_RESULT_NO_EFFECT,
  FLAG_KINGS_ROCK_AFFECTED, IGNORE_SHELL_BELL,
  STATUS1_BURN, STATUS1_POISON, STATUS1_TOXIC_POISON, STATUS1_TOXIC_COUNTER,
  STATUS2_FOCUS_ENERGY,
  STAT_ATK, STAT_DEF, STAT_SPEED, STAT_SPATK, STAT_SPDEF,
  MAX_STAT_STAGE, SET_STATCHANGER, NUM_STATS,
} from './engine/battle/constants';
import { GetItemHoldEffectParam } from './item';
import { GetFlavorRelationByPersonality } from './pokemon';
import {
  gEnemyParty, SetMonData, MON_DATA_MOVE1, MON_DATA_PP1,
} from './engine/battle/party-storage';
import {
  HOLD_EFFECT_RESTORE_HP, HOLD_EFFECT_RESTORE_PP,
  HOLD_EFFECT_CURE_PAR, HOLD_EFFECT_CURE_SLP, HOLD_EFFECT_CURE_PSN,
  HOLD_EFFECT_CURE_BRN, HOLD_EFFECT_CURE_FRZ,
  HOLD_EFFECT_CURE_CONFUSION, HOLD_EFFECT_CURE_STATUS, HOLD_EFFECT_CURE_ATTRACT,
  HOLD_EFFECT_CONFUSE_SPICY, HOLD_EFFECT_CONFUSE_DRY,
  HOLD_EFFECT_CONFUSE_SWEET, HOLD_EFFECT_CONFUSE_BITTER, HOLD_EFFECT_CONFUSE_SOUR,
  HOLD_EFFECT_ATTACK_UP, HOLD_EFFECT_DEFENSE_UP, HOLD_EFFECT_SPEED_UP,
  HOLD_EFFECT_SP_ATTACK_UP, HOLD_EFFECT_SP_DEFENSE_UP,
  HOLD_EFFECT_CRITICAL_UP, HOLD_EFFECT_RANDOM_STAT_UP,
  HOLD_EFFECT_RESTORE_STATS,
  HOLD_EFFECT_FLINCH, HOLD_EFFECT_DOUBLE_PRIZE,
  HOLD_EFFECT_LEFTOVERS, HOLD_EFFECT_SHELL_BELL,
} from '../include/constants/hold_effects';
import {
  gBattleTextBuff1 as _gBattleTextBuff1_IBE,
  gBattleTextBuff2 as _gBattleTextBuff2_IBE,
  PREPARE_STAT_BUFFER as _PREPARE_STAT_BUFFER_IBE,
  PREPARE_FLAVOR_BUFFER as _PREPARE_FLAVOR_BUFFER_IBE,
  PREPARE_MOVE_BUFFER as _PREPARE_MOVE_BUFFER_IBE,
  B_BUFF_PLACEHOLDER_BEGIN as _B_BUFF_BEGIN_IBE,
  B_BUFF_STRING as _B_BUFF_STRING_IBE,
  B_BUFF_EOS as _B_BUFF_EOS_IBE,
} from '../include/battle_message';
// 1:1 decomp battle_ai_switch_items.h (enums AI_ITEM_*/AI_HEAL_*/AI_X_*) + strings /
// anim for the AI branch of HandleAction_UseItem (battle_util.c:332-403).
import { ENUM_AI_0 as _ENUM_AI_0_HAUI, ENUM_AI_1 as _ENUM_AI_1_HAUI, ENUM_AI_2 as _ENUM_AI_2_HAUI } from '../include/battle_ai_switch_items';
import { B_MSG_STAT_ROSE_ITEM, B_MSG_USED_DIRE_HIT, B_MSG_SET_MIST } from '../include/constants/battle_string_ids';
import { STAT_ANIM_PLUS1 } from '../include/battle_anim';
import { CHAR_X } from '../include/constants/characters';
const {
  AI_ITEM_FULL_RESTORE, AI_ITEM_HEAL_HP, AI_ITEM_CURE_CONDITION,
  AI_ITEM_X_STAT, AI_ITEM_GUARD_SPEC,
} = _ENUM_AI_0_HAUI;
const {
  AI_HEAL_CONFUSION, AI_HEAL_PARALYSIS, AI_HEAL_FREEZE,
  AI_HEAL_BURN, AI_HEAL_POISON, AI_HEAL_SLEEP,
} = _ENUM_AI_1_HAUI;
const { AI_DIRE_HIT } = _ENUM_AI_2_HAUI;
import {
  getMoveEffectScriptOffset, getBattleScriptOffset,
  stepBattleScriptCommand, gBattleScriptContext,
} from './engine/battle/script-interpreter';
import type { BattleScriptContext } from './engine/battle/script-interpreter';
import { Random } from './random';
// Imports for CheckMoveLimitations/AreAllMovesUnusable (battle_util.c:1069,
// former engine/battle/move-limitations.ts, absorbed into the mirror 2026-06-13).
import { gLastMoves } from './engine/battle/state';
import {
  STATUS2_TORMENT, STATUS3_IMPRISONED_OTHERS, MOVE_UNAVAILABLE, MAX_MON_MOVES,
  HOLD_EFFECT_CHOICE_BAND, MOVE_LIMITATIONS_ALL, ALL_MOVES_MASK,
  MOVE_LIMITATION_ZEROMOVE, MOVE_LIMITATION_PP, MOVE_LIMITATION_DISABLED,
  MOVE_LIMITATION_TORMENTED, MOVE_LIMITATION_TAUNT, MOVE_LIMITATION_IMPRISON,
} from './engine/battle/constants';
// ─── IsMonDisobedient (battle_util.c:3890-4015) + helpers — absorbed into the mirror
//     2026-06-13, former engine/battle/disobedience.ts. (GetMoveTarget = _GetMoveTarget
//     local l.138, already the mirror of battle_util.c:3811 → no cross import.) ───
import { setCalledMove, setBattleMoveDamage } from './engine/battle/state';
import {
  BATTLE_TYPE_RECORDED_LINK, B_SIDE_OPPONENT,
  DISOBEDIENCE_OBEDIENT, DISOBEDIENCE_IGNORED, DISOBEDIENCE_OTHER,
  STATUS1_ANY, STATUS1_SLEEP, STATUS2_RAGE, STATUS2_UPROAR,
  MOVE_RAGE, MOVE_SNORE, MOVE_SLEEP_TALK, MOVE_POUND,
  NUM_LOAF_STRINGS,
  HITMARKER_DISOBEDIENT_MOVE, HITMARKER_UNABLE_TO_USE_MOVE,
  ABILITY_VITAL_SPIRIT, ABILITY_INSOMNIA,
} from './engine/battle/constants';
import { SPECIES_MEW, SPECIES_DEOXYS } from '../include/constants/species';
import { CalculateBaseDamage } from './pokemon';
import { gPlayerParty, GetMonData, MON_DATA_SPECIES, MON_DATA_HP, MON_DATA_IS_EGG, PARTY_SIZE } from './engine/battle/party-storage';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { FlagGet } from './engine/script/script-vars';
// ─── AtkCanceler_UnableToUseMove (battle_util.c:1985-2270) — absorbed into the mirror
//     2026-06-13, former engine/battle/atk-canceler.ts. (CalculateBaseDamage,
//     _GetMoveTarget local l.138, _GetImprisonedMovesCount l.1210,
//     _calculateConfusionDamage l.1323: already present here → reused.) ───
import { gBideDmg, gBideTarget, gMoveResultFlags } from './engine/battle/state';
import {
  STATUS1_FREEZE, STATUS1_PARALYSIS,
  STATUS2_DESTINY_BOND, STATUS2_NIGHTMARE, STATUS2_FLINCHED,
  STATUS2_INFATUATION, STATUS2_CONFUSION, STATUS2_CONFUSION_TURN,
  STATUS2_BIDE, STATUS2_BIDE_TURN,
  STATUS3_GRUDGE,
  HITMARKER_NO_ATTACKSTRING,
  B_MSG_WOKE_UP, B_MSG_WOKE_UP_UPROAR, B_MSG_LOAFING,
  B_MSG_DEFROSTED, B_MSG_DEFROSTED_BY_MOVE,
  MOVE_RESULT_MISSED,
  ABILITY_EARLY_BIRD, ABILITY_TRUANT, ABILITY_SOUNDPROOF,
  EFFECT_THAW_HIT, MOVE_BIDE,
} from './engine/battle/constants';
// (setPotentialItemEffectBattler + GetItemHoldEffect already imported further down in this file)

const B_MSG_INCAPABLE_OF_POWER = 4;  // 1:1 battle_string_ids.h:542 (AUDIT FIX: was 0). Battle Palace.

/** 1:1 stub `BATTLE_PARTNER(id)` — already defined in constants but we inline. */
function _BATTLE_PARTNER(id: number): number { return id ^ 2 /* BIT_FLANK */; }

/** 1:1 stub `GetBattlerTurnOrderNum(battler)` (battle_util.c). Returns the index
 *  i such that `gBattlerByTurnOrder[i] === battler`. */
function _GetBattlerTurnOrderNum(battler: number): number {
  for (let i = 0; i < gBattlersCount; i++) {
    if (gBattlerByTurnOrder[i] === battler) return i;
  }
  return 0;
}

// 1:1 decomp `RecordAbilityBattle` — wired via util.ts.
const _RecordAbilityBattle = RecordAbilityBattle;

/** 1:1 decomp battle_util.c: `gBattlerTarget = *(gBattleStruct->moveTarget + gBattlerAttacker)`
 *  (normal SELECTED move branch). The per-battler table `gBattleStruct.moveTarget[]`
 *  (state.ts:542) is set by the selection (SetActionsAndBattlersTurnOrder); the
 *  harness sets it too. ONLY affects path L (HandleAction_UseMove); path V
 *  jumps to the effect script without passing here. */
function _getMoveTargetForBattler(battler: number): number {
  return gBattleStruct.moveTarget[battler];
}

function _setMoveTargetForBattler(_battler: number, _target: number): void {
  // moveTarget array deferred. The target is set via gBattlerTarget.
  setBattlerTarget(_target);
}

/** 1:1 decomp `GetMoveTarget` (battle_util.c:3811). Re-exported from
 *  cmd-niveau-34 (= already ported). To avoid circular import, inlined here. */
function _GetMoveTarget(move: number, setTarget: number): number {
  let targetBattler = 0;
  let moveTarget: number;
  let side: number;

  if (setTarget !== NO_TARGET_OVERRIDE) {
    moveTarget = setTarget - 1;
  } else {
    moveTarget = getBattleMove(move).target;
  }

  switch (moveTarget) {
    case MOVE_TARGET_SELECTED: {
      side = BATTLE_OPPOSITE(GET_BATTLER_SIDE(gBattlerAttacker));
      if (gSideTimers[side].followmeTimer
          && gBattleMons[gSideTimers[side].followmeTarget].hp) {
        targetBattler = gSideTimers[side].followmeTarget;
      } else {
        side = GET_BATTLER_SIDE(gBattlerAttacker);
        let safetyIter = 0;
        do {
          targetBattler = Random() % gBattlersCount;
          safetyIter++;
        } while (
          (targetBattler === gBattlerAttacker
           || side === GET_BATTLER_SIDE(targetBattler)
           || (gAbsentBattlerFlags & (1 << targetBattler)))
          && safetyIter < 100
        );
      }
      break;
    }
    case MOVE_TARGET_USER:
      targetBattler = gBattlerAttacker;
      break;
    default:
      // MOVE_TARGET_BOTH, FOES_AND_ALLY, OPPONENTS_FIELD, RANDOM, etc.
      targetBattler = GetBattlerAtPosition(BATTLE_OPPOSITE(GET_BATTLER_SIDE(gBattlerAttacker)));
      if (gAbsentBattlerFlags & (1 << targetBattler)) {
        targetBattler ^= 2;
      }
      break;
  }
  return targetBattler;
}

/** 1:1 decomp `HandleAction_UseMove` (battle_util.c:78-292). */
export function HandleAction_UseMove(ctx?: BattleScriptContext): void {
  let var_ = 4;

  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);

  // ── PROBE #10 Surf ×2 (gated __probeSurf) — remove after diagnosis ──────────────
  // A 2nd entry for the SAME turnN/attacker = ghost re-run of the move action.
  if ((globalThis as Record<string, unknown>).__probeSurf) {
    const _p = gBattleStruct.chosenMovePositions?.[gBattlerAttacker];
    console.log('[probe:um] turnN=', gCurrentTurnActionNumber, '| attacker=', gBattlerAttacker,
      '| move=', gBattleMons[gBattlerAttacker]?.moves?.[_p ?? 0],
      '| curTarget=', gBattlerTarget, '| species=', gBattleMons[gBattlerAttacker]?.species,
      '\n' + (new Error().stack?.split('\n').slice(2, 8).join('\n') ?? '?'));
  }

  // Skip if absent.
  if (gBattleStruct.absentBattlerFlags & gBitTable[gBattlerAttacker]) {
    setCurrentActionFuncId(B_ACTION_FINISHED);
    return;
  }

  // Reset combat state (= 1:1 decomp).
  setCritMultiplier(1);
  gBattleScripting.dmgMultiplier = 1;
  gBattleStruct.atkCancelerTracker = 0;
  setMoveResultFlags(0);
  setMultiHitCounter(0);
  gBattleCommunication[MISS_TYPE] = 0;  // 1:1 decomp battle_util.c:96 (MISS_TYPE=6)

  // 1:1 decomp battle_util.c:99: `gCurrMovePos = gChosenMovePos = gBattleStruct->chosenMovePositions[attacker]`.
  // ESSENTIAL: without this line, gCurrMovePos stayed at 0 → ALL the branches
  // below (moves[gCurrMovePos]) used moves[0] → the player could NEVER
  // use a move other than slot 0 (selecting Leer in slot 1 played Pound in slot 0).
  // Bug hidden until now because harness/AI/tests always used slot 0.
  // chosenMovePositions[] is set by: in-game (battle-action-selection.ts:620 from
  // gBattleBufferB[2]), AI (ai-script-commands.ts:436-437), harness (battle-decomp-loop.ts:395).
  setCurrMovePos(gBattleStruct.chosenMovePositions[gBattlerAttacker]);
  setChosenMovePos(gBattleStruct.chosenMovePositions[gBattlerAttacker]);

  // Choose move 1:1 decomp.
  if (gProtectStructs[gBattlerAttacker].noValidMoves) {
    gProtectStructs[gBattlerAttacker].noValidMoves = 0;
    setCurrentMove(MOVE_STRUGGLE);
    setChosenMove(MOVE_STRUGGLE);
    setHitMarker(gHitMarker | HITMARKER_NO_PPDEDUCT);
    _setMoveTargetForBattler(gBattlerAttacker, _GetMoveTarget(MOVE_STRUGGLE, NO_TARGET_OVERRIDE));
  } else if (gBattleMons[gBattlerAttacker].status2 & STATUS2_MULTIPLETURNS
             || gBattleMons[gBattlerAttacker].status2 & STATUS2_RECHARGE) {
    setCurrentMove(gLockedMoves[gBattlerAttacker]);
    setChosenMove(gLockedMoves[gBattlerAttacker]);
  } else if (gDisableStructs[gBattlerAttacker].encoredMove !== MOVE_NONE
             && gDisableStructs[gBattlerAttacker].encoredMove === gBattleMons[gBattlerAttacker].moves[gDisableStructs[gBattlerAttacker].encoredMovePos]) {
    // Encore forces same move
    const encored = gDisableStructs[gBattlerAttacker].encoredMove;
    setCurrentMove(encored);
    setChosenMove(encored);
    setCurrMovePos(gDisableStructs[gBattlerAttacker].encoredMovePos);
    setChosenMovePos(gDisableStructs[gBattlerAttacker].encoredMovePos);
    _setMoveTargetForBattler(gBattlerAttacker, _GetMoveTarget(encored, NO_TARGET_OVERRIDE));
  } else if (gDisableStructs[gBattlerAttacker].encoredMove !== MOVE_NONE
             && gDisableStructs[gBattlerAttacker].encoredMove !== gBattleMons[gBattlerAttacker].moves[gDisableStructs[gBattlerAttacker].encoredMovePos]) {
    // Encored move was overwritten — reset
    setCurrMovePos(gDisableStructs[gBattlerAttacker].encoredMovePos);
    setChosenMovePos(gDisableStructs[gBattlerAttacker].encoredMovePos);
    const move = gBattleMons[gBattlerAttacker].moves[gCurrMovePos];
    setCurrentMove(move);
    setChosenMove(move);
    gDisableStructs[gBattlerAttacker].encoredMove = MOVE_NONE;
    gDisableStructs[gBattlerAttacker].encoredMovePos = 0;
    gDisableStructs[gBattlerAttacker].encoreTimer = 0;
    _setMoveTargetForBattler(gBattlerAttacker, _GetMoveTarget(move, NO_TARGET_OVERRIDE));
  } else if (gBattleMons[gBattlerAttacker].moves[gCurrMovePos] !== gChosenMoveByBattler[gBattlerAttacker]) {
    const move = gBattleMons[gBattlerAttacker].moves[gCurrMovePos];
    setCurrentMove(move);
    setChosenMove(move);
    _setMoveTargetForBattler(gBattlerAttacker, _GetMoveTarget(move, NO_TARGET_OVERRIDE));
  } else {
    const move = gBattleMons[gBattlerAttacker].moves[gCurrMovePos];
    setCurrentMove(move);
    setChosenMove(move);
  }

  if (gBattleMons[gBattlerAttacker].hp !== 0) {
    // 1:1 decomp `HandleAction_UseMove` (battle_util.c:165-175).
    if (GET_BATTLER_SIDE(gBattlerAttacker) === B_SIDE_PLAYER) {
      gBattleResults.lastUsedMovePlayer = gCurrentMove;
    } else {
      gBattleResults.lastUsedMoveOpponent = gCurrentMove;
    }
  }

  // Choose target.
  const side = BATTLE_OPPOSITE(GET_BATTLER_SIDE(gBattlerAttacker));
  if (gSideTimers[side].followmeTimer !== 0
      && getBattleMove(gCurrentMove).target === MOVE_TARGET_SELECTED
      && GET_BATTLER_SIDE(gBattlerAttacker) !== GET_BATTLER_SIDE(gSideTimers[side].followmeTarget)
      && gBattleMons[gSideTimers[side].followmeTarget].hp !== 0) {
    setBattlerTarget(gSideTimers[side].followmeTarget);
  } else if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE)
             && gSideTimers[side].followmeTimer === 0
             && (getBattleMove(gCurrentMove).power !== 0
                 || getBattleMove(gCurrentMove).target !== MOVE_TARGET_USER)
             && gBattleMons[_getMoveTargetForBattler(gBattlerAttacker)].ability !== ABILITY_LIGHTNING_ROD
             && getBattleMove(gCurrentMove).type === TYPE_ELECTRIC) {
    // Lightning Rod redirect double battle.
    const sideAtk = GET_BATTLER_SIDE(gBattlerAttacker);
    for (let active = 0; active < gBattlersCount; active++) {
      setActiveBattler(active);
      if (sideAtk !== GET_BATTLER_SIDE(active)
          && _getMoveTargetForBattler(gBattlerAttacker) !== active
          && gBattleMons[active].ability === ABILITY_LIGHTNING_ROD
          && _GetBattlerTurnOrderNum(active) < var_) {
        var_ = _GetBattlerTurnOrderNum(active);
      }
    }
    if (var_ === 4) {
      // No Lightning Rod found — pick the normal target.
      if (getBattleMove(gChosenMove).target & MOVE_TARGET_RANDOM) {
        if (GET_BATTLER_SIDE(gBattlerAttacker) === B_SIDE_PLAYER) {
          setBattlerTarget((Random() & 1)
            ? GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT)
            : GetBattlerAtPosition(B_POSITION_OPPONENT_RIGHT));
        } else {
          setBattlerTarget((Random() & 1)
            ? GetBattlerAtPosition(B_POSITION_PLAYER_LEFT)
            : GetBattlerAtPosition(B_POSITION_PLAYER_RIGHT));
        }
      } else {
        setBattlerTarget(_getMoveTargetForBattler(gBattlerAttacker));
      }
      // Absent battler redirect to partner.
      if (gAbsentBattlerFlags & gBitTable[gBattlerTarget]) {
        if (GET_BATTLER_SIDE(gBattlerAttacker) !== GET_BATTLER_SIDE(gBattlerTarget)) {
          setBattlerTarget(GetBattlerAtPosition(_BATTLE_PARTNER(GetBattlerPosition(gBattlerTarget))));
        } else {
          setBattlerTarget(GetBattlerAtPosition(BATTLE_OPPOSITE(GetBattlerPosition(gBattlerAttacker))));
          if (gAbsentBattlerFlags & gBitTable[gBattlerTarget]) {
            setBattlerTarget(GetBattlerAtPosition(_BATTLE_PARTNER(GetBattlerPosition(gBattlerTarget))));
          }
        }
      }
    } else {
      // Lightning Rod redirect active.
      setActiveBattler(gBattlerByTurnOrder[var_]);
      _RecordAbilityBattle(gActiveBattler, gBattleMons[gActiveBattler].ability);
      gSpecialStatuses[gActiveBattler].lightningRodRedirected = 1;
      setBattlerTarget(gActiveBattler);
    }
  } else if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE)
             && (getBattleMove(gChosenMove).target & MOVE_TARGET_RANDOM)) {
    if (GET_BATTLER_SIDE(gBattlerAttacker) === B_SIDE_PLAYER) {
      setBattlerTarget((Random() & 1)
        ? GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT)
        : GetBattlerAtPosition(B_POSITION_OPPONENT_RIGHT));
    } else {
      setBattlerTarget((Random() & 1)
        ? GetBattlerAtPosition(B_POSITION_PLAYER_LEFT)
        : GetBattlerAtPosition(B_POSITION_PLAYER_RIGHT));
    }
    if ((gAbsentBattlerFlags & gBitTable[gBattlerTarget])
        && GET_BATTLER_SIDE(gBattlerAttacker) !== GET_BATTLER_SIDE(gBattlerTarget)) {
      setBattlerTarget(GetBattlerAtPosition(_BATTLE_PARTNER(GetBattlerPosition(gBattlerTarget))));
    }
  } else {
    setBattlerTarget(_getMoveTargetForBattler(gBattlerAttacker));
    if (gAbsentBattlerFlags & gBitTable[gBattlerTarget]) {
      if (GET_BATTLER_SIDE(gBattlerAttacker) !== GET_BATTLER_SIDE(gBattlerTarget)) {
        setBattlerTarget(GetBattlerAtPosition(_BATTLE_PARTNER(GetBattlerPosition(gBattlerTarget))));
      } else {
        setBattlerTarget(GetBattlerAtPosition(BATTLE_OPPOSITE(GetBattlerPosition(gBattlerAttacker))));
        if (gAbsentBattlerFlags & gBitTable[gBattlerTarget]) {
          setBattlerTarget(GetBattlerAtPosition(_BATTLE_PARTNER(GetBattlerPosition(gBattlerTarget))));
        }
      }
    }
  }

  // Battle Palace fallback (= rare trainer Palace case).
  let scriptPtr = -1;
  if ((gBattleTypeFlags & BATTLE_TYPE_PALACE) && gProtectStructs[gBattlerAttacker].palaceUnableToUseMove) {
    if (gBattleMons[gBattlerAttacker].hp === 0) {
      setCurrentActionFuncId(B_ACTION_FINISHED);
      return;
    }
    // gPalaceSelectionBattleScripts Frontier deferred.
    gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_INCAPABLE_OF_POWER;
    scriptPtr = getBattleScriptOffset('BattleScript_MoveUsedLoafingAround');
  } else {
    // 1:1 decomp: `gBattlescriptCurrInstr = gBattleScriptsForMoveEffects[gBattleMoves[gCurrentMove].effect]`.
    const moveEffect = getBattleMove(gCurrentMove).effect;
    scriptPtr = getMoveEffectScriptOffset(moveEffect as number);
  }

  // Battle Arena: BattleArena_AddMindPoints. Battle Frontier deferred post-Phase 1.
  if (gBattleTypeFlags & BATTLE_TYPE_ARENA) {
    // BattleArena_AddMindPoints deferred.
    void setLastUsedAbility;
  }

  setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);

  // 1:1 decomp battle_util.c:285: `gBattlescriptCurrInstr = gBattleScriptsForMoveEffects[effect]`.
  // We set the scriptPtr on the persistent ctx (= the global gBattlescriptCurrInstr),
  // which HandleAction_RunBattleScript steps command by command (1×/frame,
  // gated on gBattleControllerExecFlags). Path V passes its own local ctx.
  const c = ctx ?? gBattleScriptContext;
  if (scriptPtr >= 0) {
    c.scriptPtr = scriptPtr;
  }
}

/** 1:1 decomp `HandleAction_Switch` (battle_util.c:294-310). */
export function HandleAction_Switch(ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);
  // 1:1 decomp battle_util.c: gBattle_BG0_X/Y = 0 — BG scroll registers GBA
  // (= no-op on the web canvas; the scroll is driven by the renderer side).
  // gActionSelectionCursor / gMoveSelectionCursor reset on switch.
  gActionSelectionCursor[gBattlerAttacker] = 0;
  gMoveSelectionCursor[gBattlerAttacker] = 0;
  // 1:1 decomp battle_util.c: PREPARE_MON_NICK_BUFFER. battlerPartyIndexes
  // in the decomp = gBattleStruct->battlerPartyIndexes; our port uses
  // gBattlerPartyIndexes for the current party slot of each battler.
  PREPARE_MON_NICK_BUFFER(_gBattleTextBuff1_HA, gBattlerAttacker, gBattlerPartyIndexes[gBattlerAttacker]);
  gBattleScripting.battler = gBattlerAttacker;
  const off = getBattleScriptOffset('BattleScript_ActionSwitch');
  // ctx is undefined when called via the turn dispatch (sTurnActionsFuncsTable() without
  // arg) → falls back to the PERSISTENT ctx gBattleScriptContext (= the one that steps
  // HandleAction_RunBattleScript). Without this fallback the scriptPtr was NEVER set
  // → the mon did not swap, turn frozen at RunTurnActionsFunctions (switch loop bug #9).
  // Pattern `ctx ?? gBattleScriptContext` = handle-action.ts:357/482.
  const c = ctx ?? gBattleScriptContext;
  if (off >= 0) c.scriptPtr = off;
  setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
  // 1:1 decomp lines 308-309: increments playerSwitchesCounter (cap at 255 u8).
  if (gBattleResults.playerSwitchesCounter < 255) {
    gBattleResults.playerSwitchesCounter++;
  }
}

/** 1:1 decomp `HandleAction_UseItem` (battle_util.c:312+). partial port.
 *  Minimal wiring: set attacker + ClearFuryCutterDestinyBondGrudge.
 *  Phase 1.4: full item battle flow deferred (= read gBattleBufferB[1..2] for item ID,
 *  switch on effect, run item-use bytecode). */
export function HandleAction_UseItem(ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);
  setBattlerTarget(gBattlerAttacker);
  ClearFuryCutterDestinyBondGrudge(gBattlerAttacker);
  // 1:1 decomp battle_util.c:318: gLastUsedItem = bufferB[1] | bufferB[2]<<8
  // (already set 1:1 by STATE_WAIT_ACTION_CASE_CHOSEN -> setLastUsedItem).
  const item = gLastUsedItem;
  if (item > 0 && item <= 12 /* LAST_BALL = ITEM_PREMIER_BALL */) {
    // 1:1: gBattlescriptCurrInstr = gBattlescriptsForBallThrow[item] — the table
    // (battle_scripts_2.s:15) points to BattleScript_BallThrow for all the balls
    // (Safari = BattleScript_SafariBallThrow, item 5 in Safari only).
    const off = getBattleScriptOffset('BattleScript_BallThrow');
    // The C7 dispatcher (RunTurnActionsFunctions) calls the handlers WITHOUT ctx
    // -> 1:1 fallback to the PERSISTENT ctx (gBattleScriptContext), as
    // HandleEndTurn_BattleWon.
    const c = ctx ?? gBattleScriptContext;
    if (off >= 0 && c) {
      c.scriptPtr = off;
      setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
      return;
    }
  }
  // 1:1 decomp battle_util.c:324-330: POKE_DOLL(80)/FLUFFY_TAIL(81) ->
  // BattleScript_RunByUsingItem (guaranteed wild escape); other player items ->
  // BattleScript_PlayerUsesItem (message + finishaction; the medicine/X effect has
  // already been applied on the bag/party side 1:1).
  if (item === 80 || item === 81) {
    const off2 = getBattleScriptOffset('BattleScript_RunByUsingItem');
    const c2 = ctx ?? gBattleScriptContext;
    if (off2 >= 0 && c2) {
      c2.scriptPtr = off2;
      setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
      return;
    }
  } else if (GET_BATTLER_SIDE(gBattlerAttacker) === B_SIDE_PLAYER) {
    if (item > 0) {
      const off3 = getBattleScriptOffset('BattleScript_PlayerUsesItem');
      const c3 = ctx ?? gBattleScriptContext;
      if (off3 >= 0 && c3) {
        c3.scriptPtr = off3;
        setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
        return;
      }
    }
  } else {
    // 1:1 decomp battle_util.c:332-403 (trainer AI branch): gBattleScripting.battler,
    // MULTISTRING_CHOOSER by AI_itemType/AI_itemFlags (set by ShouldUseItem), then
    // gBattlescriptCurrInstr = gBattlescriptsForUsingItem[AI_itemType] (battle_scripts_2.s:31,
    // AI_ITEM_FULL_RESTORE=1 -> OpponentUsesHealItem etc.). This WAS THE debt "the trainer AI
    // never uses its potions": the opponent USE_ITEM action fell into
    // a silent B_ACTION_FINISHED, the item already consumed by ShouldUseItem was lost.
    gBattleScripting.battler = gBattlerAttacker;
    const half = gBattlerAttacker >> 1;
    switch (gBattleStruct.AI_itemType[half]) {
      case AI_ITEM_FULL_RESTORE:
      case AI_ITEM_HEAL_HP:
        break;
      case AI_ITEM_CURE_CONDITION:
        gBattleCommunication[MULTISTRING_CHOOSER] = AI_HEAL_CONFUSION;
        if (gBattleStruct.AI_itemFlags[half] & (1 << AI_HEAL_CONFUSION)) {
          if (gBattleStruct.AI_itemFlags[half] & ((1 << AI_HEAL_PARALYSIS) | (1 << AI_HEAL_FREEZE)
            | (1 << AI_HEAL_BURN) | (1 << AI_HEAL_POISON) | (1 << AI_HEAL_SLEEP))) {
            gBattleCommunication[MULTISTRING_CHOOSER] = AI_HEAL_SLEEP;
          }
        } else {
          // 1:1: first status found (there should only be one).
          while (!(gBattleStruct.AI_itemFlags[half] & 1)) {
            gBattleStruct.AI_itemFlags[half] >>= 1;
            gBattleCommunication[MULTISTRING_CHOOSER]++;
          }
        }
        break;
      case AI_ITEM_X_STAT:
        gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_STAT_ROSE_ITEM;
        if (gBattleStruct.AI_itemFlags[half] & (1 << AI_DIRE_HIT)) {
          gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_USED_DIRE_HIT;
        } else {
          _PREPARE_STAT_BUFFER_IBE(_gBattleTextBuff1_IBE, STAT_ATK);
          _PREPARE_STRING_BUFFER_IBE(_gBattleTextBuff2_IBE, CHAR_X);
          while (!(gBattleStruct.AI_itemFlags[half] & 1)) {
            gBattleStruct.AI_itemFlags[half] >>= 1;
            _gBattleTextBuff1_IBE[2]++;
          }
          gBattleScripting.animArg1 = _gBattleTextBuff1_IBE[2] + STAT_ANIM_PLUS1;
          gBattleScripting.animArg2 = 0;
        }
        break;
      case AI_ITEM_GUARD_SPEC:
        gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_SET_MIST;
        break;
    }
    const offAi = getBattleScriptOffset(GBATTLESCRIPTS_FOR_USING_ITEM[gBattleStruct.AI_itemType[half]]
      ?? 'BattleScript_PlayerUsesItem');
    const cAi = ctx ?? gBattleScriptContext;
    if (offAi >= 0 && cAi) {
      cAi.scriptPtr = offAi;
      setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
      return;
    }
  }
  setCurrentActionFuncId(B_ACTION_FINISHED);
}

/** 1:1 decomp `gBattlescriptsForUsingItem` (data/battle_scripts_2.s:31) — indexed
 *  by AI_itemType (AI_ITEM_FULL_RESTORE=1 ... AI_ITEM_GUARD_SPEC=5, 0 = player). */
const GBATTLESCRIPTS_FOR_USING_ITEM = [
  'BattleScript_PlayerUsesItem',
  'BattleScript_OpponentUsesHealItem',        // AI_ITEM_FULL_RESTORE
  'BattleScript_OpponentUsesHealItem',        // AI_ITEM_HEAL_HP
  'BattleScript_OpponentUsesStatusCureItem',  // AI_ITEM_CURE_CONDITION
  'BattleScript_OpponentUsesXItem',           // AI_ITEM_X_STAT
  'BattleScript_OpponentUsesGuardSpec',       // AI_ITEM_GUARD_SPEC
];

/** 1:1 decomp `HandleAction_Run` (battle_util.c:487-539). */
export function HandleAction_Run(ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);

  if (gBattleTypeFlags & (_BATTLE_TYPE_LINK_HAR | _BATTLE_TYPE_RECORDED_LINK_HAR)) {
    // 1:1 decomp lines 491-510: link battle run = all link battlers lose/win.
    setCurrentTurnActionNumberHAR(gBattlersCount);
    for (let i = 0; i < gBattlersCount; i++) {
      _setActiveBattlerHAR(i);
      if (GET_BATTLER_SIDE(i) === B_SIDE_PLAYER) {
        if (_gChosenActionByBattlerHAR[i] === _B_ACTION_RUN_HAR) {
          // OUTCOME_LOST = 2; combined with the existing outcome via OR.
          _setBattleOutcomeHAR(_gBattleOutcomeHAR | 2);
        }
      } else {
        if (_gChosenActionByBattlerHAR[i] === _B_ACTION_RUN_HAR) {
          // OUTCOME_WON = 1.
          _setBattleOutcomeHAR(_gBattleOutcomeHAR | 1);
        }
      }
    }
    // OUTCOME_LINK_BATTLE_RAN = 1 << 7 = 0x80.
    // Frontier deferred: gSaveBlock2Ptr.frontier.disableRecordBattle = TRUE (= Frontier post-Phase 1).
    return;
  }

  // Normal battle.
  if (GET_BATTLER_SIDE(gBattlerAttacker) === B_SIDE_PLAYER) {
    if (!TryRunFromBattle(gBattlerAttacker)) {
      // Failed to run away.
      ClearFuryCutterDestinyBondGrudge(gBattlerAttacker);
      gBattleCommunication[MULTISTRING_CHOOSER] = _B_MSG_CANT_ESCAPE_2_HAR;
      const off = _getBattleScriptOffsetHAR('BattleScript_PrintFailedToRunString');
      // 1:1 decomp `gBattlescriptCurrInstr = BattleScript_PrintFailedToRunString`:
      // the sTurnActionsFuncsTable calls WITHOUT ctx → fallback MANDATORY on
      // the persistent ctx (otherwise the script is never pointed to → B_ACTION_EXEC_SCRIPT
      // steps the old pointer = silent soft-lock at the menu, user-reported run bug).
      const c = ctx ?? gBattleScriptContext;
      if (c && off >= 0) c.scriptPtr = off;
      setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
    }
    // If TryRunFromBattle succeeded: it has already set gBattleOutcome = RAN +
    // gCurrentTurnActionNumber = gBattlersCount.
  } else {
    // Wild opponent tries to flee (= Roar / Whirlwind on the player).
    if (gBattleMons[gBattlerAttacker].status2 & (_STATUS2_WRAPPED_HAR | _STATUS2_ESCAPE_PREVENTION_HAR)) {
      gBattleCommunication[MULTISTRING_CHOOSER] = _B_MSG_ATTACKER_CANT_ESCAPE_HAR;
      const off = _getBattleScriptOffsetHAR('BattleScript_PrintFailedToRunString');
      // 1:1: same persistent ctx fallback (call without ctx from the actions table).
      const c = ctx ?? gBattleScriptContext;
      if (c && off >= 0) c.scriptPtr = off;
      setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
    } else {
      setCurrentTurnActionNumberHAR(gBattlersCount);
      _setBattleOutcomeHAR(6 /* B_OUTCOME_MON_FLED */);
    }
  }
}

// ─── SAFARI + WALLY actions (battle_util.c:550-637) — battle_util slice ×7 ──
// Reachability: Safari Zone + Wally tutorial outside the current demo (the boots
// DoSafariBattle/StartWallyTutorialBattle = noted debts); the handlers are
// the full 1:1 STRUCTURE, dispatched by sTurnActionsFuncsTable as soon as the
// game entries exist.

/** 1:1 `sPkblToEscapeFactor[5][3]` (battle_util.c:52-74) — rows = throw
 *  counter, columns = B_MSG_MON_CURIOUS(0)/ENTHRALLED(1)/IGNORED(2). */
const sPkblToEscapeFactor: ReadonlyArray<ReadonlyArray<number>> = [
  [0, 0, 0], [3, 5, 0], [2, 3, 0], [1, 2, 0], [1, 1, 0],
];
/** 1:1 `sGoNearCounterToCatchFactor[]` (battle_util.c:75). */
const sGoNearCounterToCatchFactor: readonly number[] = [4, 3, 2, 1];
/** 1:1 `sGoNearCounterToEscapeFactor[]` (battle_util.c:76). */
const sGoNearCounterToEscapeFactor: readonly number[] = [4, 4, 4, 4];

/** 1:1 EWRAM `gNumSafariBalls` (battle global) — decremented by the throw ;
 *  initialised (30) on entering the Safari Zone (safari boot = debt). */
export let gNumSafariBalls = 0;
export function setNumSafariBalls(v: number): void { gNumSafariBalls = v & 0xFF; }

/** 1:1 `MULTISTRING_CHOOSER` (battle.h) = gBattleCommunication[5]. */
const _MULTISTRING_CHOOSER_SAF = 5;
const _ITEM_SAFARI_BALL = 5;
/** 1:1 battle_string_ids.h:548-549. */
const _B_MSG_CREPT_CLOSER = 0, _B_MSG_CANT_GET_CLOSER = 1;

/** 1:1 decomp `HandleAction_SafariZoneBallThrow()` (battle_util.c:550-560).
 *  gBattle_BG0_X/Y=0: textbox scroll driven by the web renderer (cf.
 *  HandleAction_Switch, same no-op convention). */
export function HandleAction_SafariZoneBallThrow(ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);
  gNumSafariBalls--;
  _setLastUsedItemSAF(_ITEM_SAFARI_BALL);
  // 1:1 gBattlescriptsForBallThrow[ITEM_SAFARI_BALL] = BattleScript_SafariBallThrow
  // (battle_scripts_2.s:20).
  const off = getBattleScriptOffset('BattleScript_SafariBallThrow');
  const c = ctx ?? gBattleScriptContext;
  if (c && off >= 0) c.scriptPtr = off;
  setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
}

/** 1:1 decomp `HandleAction_ThrowPokeblock()` (battle_util.c:561-589).
 *  ⚠️ VANILLA QUIRK reproduced (no BUGFIX): `<` instead of `<=` →
 *  safariEscapeFactor can drop to 0 ("pokeblock throw glitch"). */
export function HandleAction_ThrowPokeblock(ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);
  gBattleCommunication[_MULTISTRING_CHOOSER_SAF] = (gBattleBufferB[gBattlerAttacker][1] ?? 1) - 1;
  _setLastUsedItemSAF(gBattleBufferB[gBattlerAttacker][2] ?? 0);

  if (gBattleResults.pokeblockThrows < 255) gBattleResults.pokeblockThrows++;
  const bs = gBattleStruct as { safariPkblThrowCounter?: number; safariEscapeFactor?: number };
  if ((bs.safariPkblThrowCounter ?? 0) < 3) bs.safariPkblThrowCounter = (bs.safariPkblThrowCounter ?? 0) + 1;
  if ((bs.safariEscapeFactor ?? 0) > 1) {
    const dec = sPkblToEscapeFactor[bs.safariPkblThrowCounter ?? 0][gBattleCommunication[_MULTISTRING_CHOOSER_SAF]] ?? 0;
    if ((bs.safariEscapeFactor ?? 0) < dec) bs.safariEscapeFactor = 1;
    else bs.safariEscapeFactor = (bs.safariEscapeFactor ?? 0) - dec;
  }

  // 1:1 gBattlescriptsForSafariActions[2] = BattleScript_ActionThrowPokeblock.
  const off = getBattleScriptOffset('BattleScript_ActionThrowPokeblock');
  const c = ctx ?? gBattleScriptContext;
  if (c && off >= 0) c.scriptPtr = off;
  setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
}

/** 1:1 decomp `HandleAction_GoNear()` (battle_util.c:590-616). */
export function HandleAction_GoNear(ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);
  const bs = gBattleStruct as { safariCatchFactor?: number; safariEscapeFactor?: number; safariGoNearCounter?: number };

  bs.safariCatchFactor = (bs.safariCatchFactor ?? 0) + (sGoNearCounterToCatchFactor[bs.safariGoNearCounter ?? 0] ?? 0);
  if (bs.safariCatchFactor > 20) bs.safariCatchFactor = 20;

  bs.safariEscapeFactor = (bs.safariEscapeFactor ?? 0) + (sGoNearCounterToEscapeFactor[bs.safariGoNearCounter ?? 0] ?? 0);
  if (bs.safariEscapeFactor > 20) bs.safariEscapeFactor = 20;

  if ((bs.safariGoNearCounter ?? 0) < 3) {
    bs.safariGoNearCounter = (bs.safariGoNearCounter ?? 0) + 1;
    gBattleCommunication[_MULTISTRING_CHOOSER_SAF] = _B_MSG_CREPT_CLOSER;
  } else {
    gBattleCommunication[_MULTISTRING_CHOOSER_SAF] = _B_MSG_CANT_GET_CLOSER;
  }
  // 1:1 gBattlescriptsForSafariActions[1] = BattleScript_ActionGetNear.
  const off = getBattleScriptOffset('BattleScript_ActionGetNear');
  const c = ctx ?? gBattleScriptContext;
  if (c && off >= 0) c.scriptPtr = off;
  setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
}

/** 1:1 decomp `HandleAction_SafariZoneRun()` (battle_util.c:617-624). */
export function HandleAction_SafariZoneRun(_ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);
  (globalThis as { __PlaySE?: (id: number) => void }).__PlaySE?.(17 /* SE_FLEE (songs.h:23) */);
  setCurrentTurnActionNumberHAR(gBattlersCount);
  _setBattleOutcomeHAR(4 /* B_OUTCOME_RAN */);
}

/** 1:1 decomp `HandleAction_WallyBallThrow()` (battle_util.c:625-637). */
export function HandleAction_WallyBallThrow(ctx?: BattleScriptContext): void {
  setBattlerAttacker(gBattlerByTurnOrder[gCurrentTurnActionNumber]);
  PREPARE_MON_NICK_BUFFER(_gBattleTextBuff1_HA, gBattlerAttacker, gBattlerPartyIndexes[gBattlerAttacker]);
  // 1:1 gBattlescriptsForSafariActions[3] = BattleScript_ActionWallyThrow.
  const off = getBattleScriptOffset('BattleScript_ActionWallyThrow');
  const c = ctx ?? gBattleScriptContext;
  if (c && off >= 0) c.scriptPtr = off;
  setCurrentActionFuncId(B_ACTION_EXEC_SCRIPT);
  gActionsByTurnOrder[1] = B_ACTION_FINISHED;
}

// ─── Mark* controller exec (battle_util.c:830-863) ──────────────────────────

/** 1:1 decomp `MarkAllBattlersForControllerExec()` (battle_util.c:830-845) —
 *  marked UNUSED in the .c (full nominal port, no decomp caller). */
export function MarkAllBattlersForControllerExec(): void {
  if (gBattleTypeFlags & _BATTLE_TYPE_LINK_HAR) {
    for (let i = 0; i < gBattlersCount; i++) {
      _orBattleControllerExecFlags(gBitTable[i] << (32 - 4 /* MAX_BATTLERS_COUNT */));
    }
  } else {
    for (let i = 0; i < gBattlersCount; i++) {
      _orBattleControllerExecFlags(gBitTable[i]);
    }
  }
}

/** 1:1 decomp `MarkBattlerReceivedLinkData(battlerId)` (battle_util.c:854-863) —
 *  link only: GetLinkPlayerCount()=0 outside link → only the clear-mask applies. */
export function MarkBattlerReceivedLinkData(battlerId: number): void {
  const linkPlayers = 0; // GetLinkPlayerCount() — link not ported (link debt).
  for (let i = 0; i < linkPlayers; i++) {
    _orBattleControllerExecFlags(gBitTable[battlerId] << (i << 2));
  }
  _andBattleControllerExecFlags(~((1 << 28) << battlerId));
}

// Local imports of HandleAction_Run. (TryRunFromBattle lives IN this file
// since the mirror merge — former try-run-from-battle.ts, section at the bottom.)
import { getBattleScriptOffset as _getBattleScriptOffsetHAR } from './engine/battle/script-interpreter';
import {
  setBattleOutcome as _setBattleOutcomeHAR,
  setCurrentTurnActionNumber as setCurrentTurnActionNumberHAR,
  gChosenActionByBattler as _gChosenActionByBattlerHAR,
  setActiveBattler as _setActiveBattlerHAR,
  gBattleOutcome as _gBattleOutcomeHAR,
  setLastUsedItem as _setLastUsedItemSAF,
  setBattleControllerExecFlags as _setBattleControllerExecFlagsSAF,
  gBattleControllerExecFlags as _gBattleControllerExecFlagsSAF,
  gActionsByTurnOrder,
} from './engine/battle/state';
import { gBattleBufferB } from './battle_controllers';

/** Helpers OR/AND on gBattleControllerExecFlags (Mark* 1:1). */
function _orBattleControllerExecFlags(mask: number): void {
  _setBattleControllerExecFlagsSAF((_gBattleControllerExecFlagsSAF | mask) >>> 0);
}
function _andBattleControllerExecFlags(mask: number): void {
  _setBattleControllerExecFlagsSAF((_gBattleControllerExecFlagsSAF & mask) >>> 0);
}
import {
  BATTLE_TYPE_LINK as _BATTLE_TYPE_LINK_HAR,
  BATTLE_TYPE_RECORDED_LINK as _BATTLE_TYPE_RECORDED_LINK_HAR,
  STATUS2_WRAPPED as _STATUS2_WRAPPED_HAR,
  STATUS2_ESCAPE_PREVENTION as _STATUS2_ESCAPE_PREVENTION_HAR,
} from './engine/battle/constants';

const _B_ACTION_RUN_HAR = 3;
// 1:1 decomp battle_string_ids.h:564-569 (index into gNoEscapeStringIds):
// CANT_ESCAPE=0, DONT_LEAVE_BIRCH=1, PREVENTS_ESCAPE=2, CANT_ESCAPE_2=3,
// ATTACKER_CANT_ESCAPE=4. (The former values 1/0 displayed the message
// PROF. BIRCH: Don't leave me like this! on a failed wild escape.)
const _B_MSG_CANT_ESCAPE_2_HAR = 3;
const _B_MSG_ATTACKER_CANT_ESCAPE_HAR = 4;

/** 1:1 decomp `HandleAction_RunBattleScript` (battle_util.c:3805-3809):
 *  `if (gBattleControllerExecFlags == 0) gBattleScriptingCommandsTable[*gBattlescriptCurrInstr]();`
 *
 *  Steps ONE command of the battle script per frame, and ONLY when no
 *  controller is running (text/anim/hp update finished). The pacing
 *  per-frame emerges: RunTurnActionsFunctions calls this 1×/frame; a
 *  blocking command (printstring/animation/datahpupdate) makes
 *  MarkBattlerForControllerExec → the flag blocks the next step; the controller
 *  func (ticked by BattleMainCB1) clears the flag when done → the step resumes. */
export function HandleAction_RunBattleScript(ctx?: BattleScriptContext): void {
  const c = ctx ?? gBattleScriptContext;
  if (gBattleControllerExecFlags === 0) {
    stepBattleScriptCommand(c);
  }
}

/** 1:1 decomp `HandleAction_TryFinish` (battle_util.c:638-645). Calls
 *  HandleFaintedMonActions every frame; while TRUE (an EXP/faint script is
 *  running), we wait; when FALSE (the whole post-faint flow is done) →
 *  faintedActionsState=0 + gCurrentActionFuncId=B_ACTION_FINISHED. */
export function HandleAction_TryFinish(_ctx?: BattleScriptContext): void {
  if (!HandleFaintedMonActions()) {
    gBattleStruct.faintedActionsState = 0;
    setCurrentActionFuncId(B_ACTION_FINISHED);
  }
}

/** 1:1 decomp `FAINTED_ACTIONS_MAX_CASE` = 7 (battle_util.c). */
const _FAINTED_ACTIONS_MAX_CASE = 7;

/** `BattleScriptExecute(label)` via the globalThis hook (= avoids the cycle
 *  handle-action ↔ battle-main-functions; same pattern as turn-dispatch). */
function _BattleScriptExecuteHFM(label: string): void {
  const bm = (globalThis as Record<string, unknown>).__battleMainFunctions as
    { BattleScriptExecute?: (l: string) => void } | undefined;
  if (bm?.BattleScriptExecute) bm.BattleScriptExecute(label);
  else console.warn('[handle-action] BattleScriptExecute hook absent (battle-main-functions not loaded)');
}

/** 1:1 decomp `BattleScriptPushCursorAndCallback(label)` via the globalThis hook.
 *  Unlike BattleScriptExecute, it does NOT touch gCurrentActionFuncId — required
 *  for the switch-in abilities (Intimidate/Trace/Forecast) whose script ends
 *  with `end3`: their launcher must preserve the current action (B_ACTION_TRY_FINISH),
 *  otherwise on return under RunTurnActionsFunctions the action stays USE_MOVE=0 → ghost
 *  move (double bug "the replacement attacks on arrival"). Decomp ref
 *  battle_util.c:2993 (INTIMIDATE1) / :3046 (TRACE) / :2946 (FORECAST) via
 *  to be contrasted with BattleScriptExecute (:3184). */
function _BattleScriptPushCursorAndCallbackHFM(label: string): void {
  const bm = (globalThis as Record<string, unknown>).__battleMainFunctions as
    { BattleScriptPushCursorAndCallback?: (l: string) => void } | undefined;
  if (bm?.BattleScriptPushCursorAndCallback) bm.BattleScriptPushCursorAndCallback(label);
  else console.warn('[handle-action] BattleScriptPushCursorAndCallback hook absent');
}

/** 1:1 inline of the `HasNoMonsToSwitch` predicate: living mon (hp != 0), existing
 *  (species != SPECIES_NONE) and not an egg — same triple as Cmd_checkteamslost. */
function _monIsSwitchable(mon: Parameters<typeof GetMonData>[0]): boolean {
  return (GetMonData(mon, MON_DATA_HP) as number) !== 0
      && (GetMonData(mon, MON_DATA_SPECIES) as number) !== 0
      && !(GetMonData(mon, MON_DATA_IS_EGG) as number);
}

/** 1:1 STRICT decomp `HasNoMonsToSwitch(battler, partyIdBattlerOn1, partyIdBattlerOn2)`
 *  (battle_util.c:2262-2377). TRUE = NO switchable mon on `battler`'s side.
 *
 *  !DOUBLE → FALSE (:2268 — in single the question does not arise). In double, it EXCLUDES
 *  the 2 ON-FIELD mons (self + PARTNER, resolved from gBattlerPartyIndexes when
 *  the arg is the PARTY_SIZE sentinel) AND the mons already queued to be sent out
 *  (monToSwitchIntoId). Earlier ad-hoc re-implementations counted the partner's mon
 *  as available → party screen for a non-existent replacement (stray prompt/softlock).
 *  MULTI (link) = outside solo scope → throw. */
export function HasNoMonsToSwitch(
  battler: number, partyIdBattlerOn1: number, partyIdBattlerOn2: number,
): boolean {
  let playerId: number;
  let flankId: number;
  let party: typeof gPlayerParty;
  let i: number;

  // 1:1 :2268-2269
  if (!(gBattleTypeFlags & BATTLE_TYPE_DOUBLE)) return false;

  // 1:1 :2271-2287 (INGAME_PARTNER — multi battle with Steven, offline).
  if (gBattleTypeFlags & BATTLE_TYPE_INGAME_PARTNER) {
    party = GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER ? gPlayerParty : gEnemyParty;
    playerId = ((battler & BIT_FLANK) / 2) | 0;
    for (i = playerId * MULTI_PARTY_SIZE; i < playerId * MULTI_PARTY_SIZE + MULTI_PARTY_SIZE; i++) {
      if (_monIsSwitchable(party[i])) break;
    }
    return i === playerId * MULTI_PARTY_SIZE + MULTI_PARTY_SIZE;
  } else if (gBattleTypeFlags & BATTLE_TYPE_MULTI) {
    // 1:1 :2288-2326 (MULTI link) — GetBattlerMultiplayerId/GetLinkTrainerFlankId not
    // ported (link is outside solo scope). Must never be reached offline.
    throw new Error('[battle_util] HasNoMonsToSwitch: BATTLE_TYPE_MULTI (link) not ported (outside solo scope)');
  } else if ((gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS) && GET_BATTLER_SIDE(battler) === B_SIDE_OPPONENT) {
    // 1:1 :2328-2344 (TWO_OPPONENTS, opponent side).
    party = gEnemyParty;
    playerId = battler === 1 ? 0 : MULTI_PARTY_SIZE;
    for (i = playerId; i < playerId + MULTI_PARTY_SIZE; i++) {
      if (_monIsSwitchable(party[i])) break;
    }
    return i === playerId + 3;
  } else {
    // 1:1 :2346-2376 (standard double).
    if (GET_BATTLER_SIDE(battler) === B_SIDE_OPPONENT) {
      flankId = GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT);
      playerId = GetBattlerAtPosition(B_POSITION_OPPONENT_RIGHT);
      party = gEnemyParty;
    } else {
      flankId = GetBattlerAtPosition(B_POSITION_PLAYER_LEFT);
      playerId = GetBattlerAtPosition(B_POSITION_PLAYER_RIGHT);
      party = gPlayerParty;
    }

    // 1:1 :2361-2364: resolves the PARTY_SIZE sentinel to the ON-FIELD party slot.
    if (partyIdBattlerOn1 === PARTY_SIZE) partyIdBattlerOn1 = gBattlerPartyIndexes[flankId];
    if (partyIdBattlerOn2 === PARTY_SIZE) partyIdBattlerOn2 = gBattlerPartyIndexes[playerId];

    for (i = 0; i < PARTY_SIZE; i++) {
      // 1:1 :2366-2373 — the C quirk `playerId[gBattleStruct->monToSwitchIntoId]` =
      // `monToSwitchIntoId[playerId]` (commutative pointer arithmetic).
      if (_monIsSwitchable(party[i])
          && i !== partyIdBattlerOn1 && i !== partyIdBattlerOn2
          && i !== gBattleStruct.monToSwitchIntoId[flankId]
          && i !== gBattleStruct.monToSwitchIntoId[playerId]) break;
    }
    return i === PARTY_SIZE;
  }
}

/** 1:1 inline `OpponentSwitchInResetSentPokesToOpponentValue(battler)`
 *  (battle_util.c:915-932) — recompute gSentPokesToOpponent[flank]. */
function _OpponentSwitchInResetHFM(battler: number): void {
  if ((battler & 1) !== 1) return;  // GET_BATTLER_SIDE != B_SIDE_OPPONENT.
  const flank = (battler & 2) >>> 1;
  const sentPokes = (globalThis as { gSentPokesToOpponent?: number[] }).gSentPokesToOpponent;
  if (!sentPokes) return;
  let bits = 0;
  for (let i = 0; i < gBattlersCount; i += 2) {
    if (!(gAbsentBattlerFlags & gBitTable[i])) bits |= gBitTable[gBattlerPartyIndexes[i] ?? 0];
  }
  sentPokes[flank] = bits;
}

/** 1:1 decomp `HandleFaintedMonActions()` (battle_util.c:1877-1954). State machine
 *  `faintedActionsState` (0..7): EXP (GiveExp) → faint/"K.O." (HandleFaintedMon)
 *  → switch-in effects. Return TRUE when a script is launched (BattleScriptExecute
 *  switches gBattleMainFunc → the script runs per-frame; the function is
 *  called again by TryFinish on the next frame); FALSE when done (state == MAX). */
export function HandleFaintedMonActions(): boolean {
  if (gBattleTypeFlags & BATTLE_TYPE_SAFARI) return false;
  do {
    switch (gBattleStruct.faintedActionsState) {
      case 0:
        gBattleStruct.faintedActionsBattlerId = 0;
        gBattleStruct.faintedActionsState = 1;
        for (let i = 0; i < gBattlersCount; i++) {
          if ((gAbsentBattlerFlags & gBitTable[i]) && !HasNoMonsToSwitch(i, PARTY_SIZE, PARTY_SIZE)) {
            setAbsentBattlerFlags(gAbsentBattlerFlags & ~gBitTable[i]);
          }
        }
        // decomp = fall through to case 1; here break → the do-while re-enters
        // the switch with state=1 (= exact equivalent).
        break;
      case 1: {
        let launched = false;
        do {
          const b = gBattleStruct.faintedActionsBattlerId;
          setBattlerFainted(b);
          setBattlerTarget(b);
          const expBit = gBitTable[gBattlerPartyIndexes[b] ?? 0] ?? 1;
          if (gBattleMons[b].hp === 0
              && !(gBattleStruct.givenExpMons & expBit)
              && !(gAbsentBattlerFlags & gBitTable[b])) {
            _BattleScriptExecuteHFM('BattleScript_GiveExp');
            gBattleStruct.faintedActionsState = 2;
            launched = true;
            break;
          }
        } while (++gBattleStruct.faintedActionsBattlerId !== gBattlersCount);
        if (launched) return true;
        gBattleStruct.faintedActionsState = 3;
        break;
      }
      case 2:
        _OpponentSwitchInResetHFM(gBattleStruct.faintedActionsBattlerId);
        if (++gBattleStruct.faintedActionsBattlerId === gBattlersCount) gBattleStruct.faintedActionsState = 3;
        else gBattleStruct.faintedActionsState = 1;
        break;
      case 3:
        gBattleStruct.faintedActionsBattlerId = 0;
        gBattleStruct.faintedActionsState = 4;
        // decomp = fall through to case 4; break → do-while re-enters at state=4.
        break;
      case 4: {
        let launched = false;
        do {
          const b = gBattleStruct.faintedActionsBattlerId;
          setBattlerFainted(b);
          setBattlerTarget(b);
          if (gBattleMons[b].hp === 0 && !(gAbsentBattlerFlags & gBitTable[b])) {
            _BattleScriptExecuteHFM('BattleScript_HandleFaintedMon');
            gBattleStruct.faintedActionsState = 5;
            launched = true;
            break;
          }
        } while (++gBattleStruct.faintedActionsBattlerId !== gBattlersCount);
        if (launched) return true;
        gBattleStruct.faintedActionsState = 6;
        break;
      }
      case 5:
        if (++gBattleStruct.faintedActionsBattlerId === gBattlersCount) gBattleStruct.faintedActionsState = 6;
        else gBattleStruct.faintedActionsState = 4;
        break;
      case 6:
        // 1:1 decomp battle_util.c:1942-1947:
        //   if (AbilityBattleEffects(ABILITYEFFECT_INTIMIDATE1, 0,0,0,0)
        //    || AbilityBattleEffects(ABILITYEFFECT_TRACE, 0,0,0,0)
        //    || ItemBattleEffects(ITEMEFFECT_NORMAL, 0, TRUE)
        //    || AbilityBattleEffects(ABILITYEFFECT_FORECAST, 0,0,0,0))
        //       return TRUE;          // a switch-in script has been queued
        //   gBattleStruct->faintedActionsState++;   // → state 7
        //
        // In the decomp, AbilityBattleEffects/ItemBattleEffects queue the script
        // (BattleScriptPushCursorAndCallback) and return the effect != 0;
        // here our port delegates the execution to the caller: we consume the wanted label
        // (consume*WantedScript), then launch it via _BattleScriptExecuteHFM (=
        // the equivalent of the internal BattleScriptExecute). The `return true` reproduces
        // the `return TRUE` (= the caller calls again on the next frame).
        if (AbilityBattleEffects(ABILITYEFFECT_INTIMIDATE1, 0, 0, 0, 0) !== 0) {
          const label = consumeAbilityWantedScript();
          // 1:1 decomp battle_util.c:2993: INTIMIDATE1 launches via
          // BattleScriptPushCursorAndCallback (funcId preserved), script ends with end3.
          if (label) _BattleScriptPushCursorAndCallbackHFM(label);
          return true;
        }
        if (AbilityBattleEffects(ABILITYEFFECT_TRACE, 0, 0, 0, 0) !== 0) {
          const label = consumeAbilityWantedScript();
          // 1:1 decomp battle_util.c:3046: TRACE via BattleScriptPushCursorAndCallback (end3).
          if (label) _BattleScriptPushCursorAndCallbackHFM(label);
          return true;
        }
        if (ItemBattleEffects(ITEMEFFECT_NORMAL, 0, true) !== 0) {
          const label = consumeItemWantedScript();
          if (label) _BattleScriptExecuteHFM(label);
          return true;
        }
        if (AbilityBattleEffects(ABILITYEFFECT_FORECAST, 0, 0, 0, 0) !== 0) {
          const label = consumeAbilityWantedScript();
          // 1:1 decomp battle_util.c:2946: FORECAST via BattleScriptPushCursorAndCallback (end3).
          if (label) _BattleScriptPushCursorAndCallbackHFM(label);
          return true;
        }
        gBattleStruct.faintedActionsState++;
        break;
      case _FAINTED_ACTIONS_MAX_CASE:
        break;
    }
  } while (gBattleStruct.faintedActionsState !== _FAINTED_ACTIONS_MAX_CASE);
  return false;
}

const _HM_RESET_BITS =
  _HITMARKER_DESTINYBOND_HAF | _HITMARKER_IGNORE_SUBSTITUTE_HAF
  | _HITMARKER_ATTACKSTRING_PRINTED_HAF | _HITMARKER_NO_PPDEDUCT_HAF
  | _HITMARKER_STATUS_ABILITY_EFFECT_HAF | _HITMARKER_IGNORE_ON_AIR_HAF
  | _HITMARKER_IGNORE_UNDERGROUND_HAF | _HITMARKER_IGNORE_UNDERWATER_HAF
  | _HITMARKER_PASSIVE_HP_UPDATE_HAF | _HITMARKER_OBEYS_HAF
  | _HITMARKER_WAKE_UP_CLEAR_HAF | _HITMARKER_SYNCHRONIZE_EFFECT_HAF
  | _HITMARKER_CHARGING_HAF | _HITMARKER_NEVER_SET_HAF;

/** 1:1 decomp `HandleAction_NothingIsFainted` (battle_util.c:647-656). */
export function HandleAction_NothingIsFainted(_ctx?: BattleScriptContext): void {
  setCurrentTurnActionNumberHAR(_gCurrentTurnActionNumberHAF + 1);
  setCurrentActionFuncId(_gActionsByTurnOrderHAF[_gCurrentTurnActionNumberHAF]);
  setHitMarker(_gHitMarkerHAF & ~_HM_RESET_BITS);
}

/** 1:1 decomp `HandleAction_ActionFinished` (battle_util.c:658-684). */
export function HandleAction_ActionFinished(_ctx?: BattleScriptContext): void {
  // 1:1 decomp: monToSwitchIntoId[battlerByTurnOrder[current]] = PARTY_SIZE.
  _gBattleStructHAF.monToSwitchIntoId[_gBattlerByTurnOrderHAF[_gCurrentTurnActionNumberHAF]] = 6 /* PARTY_SIZE */;
  setCurrentTurnActionNumberHAR(_gCurrentTurnActionNumberHAF + 1);
  setCurrentActionFuncId(_gActionsByTurnOrderHAF[_gCurrentTurnActionNumberHAF]);
  _SpecialStatusesClearHAF();
  setHitMarker(_gHitMarkerHAF & ~_HM_RESET_BITS);

  setCurrentMove(0);
  setBattleMoveDamageHAR(0);
  setMoveResultFlags(0);
  gBattleScripting.animTurn = 0;
  gBattleScripting.animTargetsHit = 0;
  _gLastLandedMovesHAF[gBattlerAttacker] = 0;
  _gLastHitByTypeHAF[gBattlerAttacker] = 0;
  _gBattleStructHAF.dynamicMoveType = 0;
  setDynamicBasePowerHAR(0);
  gBattleScripting.moveendState = 0;
  gBattleCommunication[3] = 0;  // MOVE_EFFECT_BYTE
  gBattleCommunication[4] = 0;
  gBattleScripting.multihitMoveEffect = 0;
  // 1:1 decomp battle_util.c:683: gBattleResources->battleScriptsStack->size = 0.
  // Our equivalent = empty the call stack of the persistent ctx so that the turn
  // starts clean next (= avoids a scriptPtrStack leak between turns).
  gBattleScriptContext.scriptPtrStack.length = 0;
  gBattleScriptContext.comparisonResult = 0;
}

/** 1:1 decomp `SpecialStatusesClear()` (battle_util.c). Resets gSpecialStatuses
 *  for all battlers to blank. */
function _SpecialStatusesClearHAF(): void {
  for (let i = 0; i < gBattlersCount; i++) {
    const ss = _gSpecialStatusesHAF[i];
    ss.statLowered = 0;
    ss.lightningRodRedirected = 0;
    ss.restoredBattlerSprite = 0;
    ss.intimidatedMon = 0;
    ss.traced = 0;
    ss.ppNotAffectedByPressure = 0;
    ss.faintedHasReplacement = 0;
    ss.focusBanded = 0;
    ss.shellBellDmg = 0;
    ss.physicalDmg = 0;
    ss.specialDmg = 0;
    ss.physicalBattlerId = 0;
    ss.specialBattlerId = 0;
  }
}

// Imports HandleAction_TryFinish/NothingIsFainted/ActionFinished.
import {
  gBattleStruct as _gBattleStructHAF,
  gCurrentTurnActionNumber as _gCurrentTurnActionNumberHAF,
  gActionsByTurnOrder as _gActionsByTurnOrderHAF,
  gBattlerByTurnOrder as _gBattlerByTurnOrderHAF,
  gHitMarker as _gHitMarkerHAF,
  gLastLandedMoves as _gLastLandedMovesHAF,
  gLastHitByType as _gLastHitByTypeHAF,
  gSpecialStatuses as _gSpecialStatusesHAF,
  setBattleMoveDamage as setBattleMoveDamageHAR,
  setDynamicBasePower as setDynamicBasePowerHAR,
} from './engine/battle/state';
import {
  HITMARKER_DESTINYBOND as _HITMARKER_DESTINYBOND_HAF,
  HITMARKER_IGNORE_SUBSTITUTE as _HITMARKER_IGNORE_SUBSTITUTE_HAF,
  HITMARKER_ATTACKSTRING_PRINTED as _HITMARKER_ATTACKSTRING_PRINTED_HAF,
  HITMARKER_NO_PPDEDUCT as _HITMARKER_NO_PPDEDUCT_HAF,
  HITMARKER_STATUS_ABILITY_EFFECT as _HITMARKER_STATUS_ABILITY_EFFECT_HAF,
  HITMARKER_IGNORE_ON_AIR as _HITMARKER_IGNORE_ON_AIR_HAF,
  HITMARKER_IGNORE_UNDERGROUND as _HITMARKER_IGNORE_UNDERGROUND_HAF,
  HITMARKER_IGNORE_UNDERWATER as _HITMARKER_IGNORE_UNDERWATER_HAF,
  HITMARKER_PASSIVE_HP_UPDATE as _HITMARKER_PASSIVE_HP_UPDATE_HAF,
  HITMARKER_OBEYS as _HITMARKER_OBEYS_HAF,
  HITMARKER_WAKE_UP_CLEAR as _HITMARKER_WAKE_UP_CLEAR_HAF,
  HITMARKER_SYNCHRONIZE_EFFECT as _HITMARKER_SYNCHRONIZE_EFFECT_HAF,
  HITMARKER_CHARGING as _HITMARKER_CHARGING_HAF,
  HITMARKER_NEVER_SET as _HITMARKER_NEVER_SET_HAF,
} from './engine/battle/constants';

// NB: the 1:1 action dispatch table (`sTurnActionsFuncsTable`, battle_main.c:536) lives
// in battle-turn-dispatch.ts (= the port of battle_main.c, where RunTurnActionsFunctions also lives),
// which imports the HandleAction_* DIRECTLY (ESM imports). So we do NOT
// duplicate the table here, and we no longer expose a globalThis.__handleAction registry
// (the former `handleActionTable` + the registry were dead duplicates — removed, B6).

// ════════════════════════════════════════════════════════════════════════════
// TryRunFromBattle (battle_util.c:407-485) + IsRunningFromBattleImpossible
// (battle_main.c:4021-4084) — [mirror merge 2026-06-12, former try-run-from-battle.ts]
// ════════════════════════════════════════════════════════════════════════════
import {
  gStatuses3,
  setBattleOutcome, setCurrentTurnActionNumber,
  setLastUsedItem, setPotentialItemEffectBattler,
} from './engine/battle/state';
import {
  ABILITY_RUN_AWAY, ABILITY_SHADOW_TAG, ABILITY_ARENA_TRAP,
  ABILITY_LEVITATE, ABILITY_MAGNET_PULL,
  BATTLE_TYPE_FRONTIER, BATTLE_TYPE_TRAINER_HILL, BATTLE_TYPE_TRAINER,
  BATTLE_TYPE_LINK, BATTLE_TYPE_FIRST_BATTLE,
  B_OUTCOME_RAN,
  FLEE_ITEM, FLEE_ABILITY,
  PYRAMID_LOCATION_NONE,
  STATUS2_ESCAPE_PREVENTION, STATUS2_WRAPPED,
  STATUS3_ROOTED,
  TYPE_FLYING, TYPE_STEEL,
} from './engine/battle/constants';
import { HOLD_EFFECT_CAN_ALWAYS_RUN } from '../include/constants/hold_effects';
import { GetItemHoldEffect } from './item';
// ABILITYEFFECT_CHECK_FIELD_EXCEPT_BATTLER: defined locally (AbilityBattleEffects body absorbed).

// ─── BATTLE_RUN_* return codes (= constants/battle.h) ──────────────────────

/** 1:1 decomp `BATTLE_RUN_SUCCESS` (= 0). */
export const BATTLE_RUN_SUCCESS = 0;
/** 1:1 decomp `BATTLE_RUN_FORBIDDEN` (= 1). Status (Bind/etc.), First Battle
 *  (= "Don't be a coward!"); message direct. */
export const BATTLE_RUN_FORBIDDEN = 1;
/** 1:1 decomp `BATTLE_RUN_FAILURE` (= 2). Shadow Tag/Arena Trap/Magnet Pull
 *  block; message via gBattleCommunication[MULTISTRING_CHOOSER]. */
export const BATTLE_RUN_FAILURE = 2;

/** 1:1 decomp `B_MSG_*` indices (include/constants/battle_string_ids.h:565-569).
 *  These values index gNoEscapeStringIds[] (battle_message.c:900):
 *  [0]=CANTESCAPE, [1]=DONTLEAVEBIRCH, [2]=PREVENTSESCAPE. */
const B_MSG_CANT_ESCAPE = 0;
const B_MSG_DONT_LEAVE_BIRCH = 1;
const B_MSG_PREVENTS_ESCAPE = 2;

/** 1:1 decomp `CurrentBattlePyramidLocation()` (battle_pyramid.c). Returns
 *  PYRAMID_LOCATION_NONE when not in the Battle Pyramid. */
function CurrentBattlePyramidLocation(): number {
  return PYRAMID_LOCATION_NONE;
}

/** 1:1 decomp `GetPyramidRunMultiplier()` (battle_pyramid.c). Returns 100 by
 *  default (= rare outside the Frontier). */
function GetPyramidRunMultiplier(): number {
  return 100;
}

/** Helper: checks whether a battler is of the given type. */
function IS_BATTLER_OF_TYPE(battler: number, type: number): boolean {
  const mon = gBattleMons[battler];
  return mon.type1 === type || mon.type2 === type;
}

/** 1:1 decomp `IsRunningFromBattleImpossible()` (battle_main.c:4021-4084).
 *
 *  Checks whether the ACTIVE battler can flee the battle. Returns:
 *  - BATTLE_RUN_SUCCESS: escape allowed → caller calls TryRunFromBattle
 *  - BATTLE_RUN_FAILURE: opposing ability blocks (Shadow Tag/Arena Trap/
 *    Magnet Pull) → message via gBattleCommunication[MULTISTRING_CHOOSER]
 *  - BATTLE_RUN_FORBIDDEN: status/first battle blocks → direct message */
export function IsRunningFromBattleImpossible(): number {
  let holdEffect: number;
  let side: number;
  let i: number;

  // 1:1 decomp lines 4027-4030: check Enigma Berry vs normal hold effect.
  // Stub: assume a normal item (= ITEM_ENIGMA_BERRY not ported).
  holdEffect = GetItemHoldEffect(gBattleMons[gActiveBattler].item);

  setPotentialItemEffectBattler(gActiveBattler);

  if (holdEffect === HOLD_EFFECT_CAN_ALWAYS_RUN) return BATTLE_RUN_SUCCESS;
  if (gBattleTypeFlags & BATTLE_TYPE_LINK) return BATTLE_RUN_SUCCESS;
  if (gBattleMons[gActiveBattler].ability === ABILITY_RUN_AWAY) return BATTLE_RUN_SUCCESS;

  side = GET_BATTLER_SIDE(gActiveBattler);

  // 1:1 decomp lines 4043-4063: check opponents abilities Shadow Tag / Arena Trap.
  for (i = 0; i < gBattlersCount; i++) {
    if (side !== GET_BATTLER_SIDE(i)
        && gBattleMons[i].ability === ABILITY_SHADOW_TAG) {
      gBattleScripting.battler = i;
      setLastUsedAbility(gBattleMons[i].ability);
      gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_PREVENTS_ESCAPE;
      return BATTLE_RUN_FAILURE;
    }
    if (side !== GET_BATTLER_SIDE(i)
        && gBattleMons[gActiveBattler].ability !== ABILITY_LEVITATE
        && !IS_BATTLER_OF_TYPE(gActiveBattler, TYPE_FLYING)
        && gBattleMons[i].ability === ABILITY_ARENA_TRAP) {
      gBattleScripting.battler = i;
      setLastUsedAbility(gBattleMons[i].ability);
      gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_PREVENTS_ESCAPE;
      return BATTLE_RUN_FAILURE;
    }
  }

  // 1:1 decomp lines 4064-4071: Magnet Pull vs Steel-type check.
  const magnetPullCheck = AbilityBattleEffects(
    ABILITYEFFECT_CHECK_FIELD_EXCEPT_BATTLER, gActiveBattler,
    ABILITY_MAGNET_PULL, 0, 0,
  );
  if (magnetPullCheck !== 0 && IS_BATTLER_OF_TYPE(gActiveBattler, TYPE_STEEL)) {
    gBattleScripting.battler = magnetPullCheck - 1;
    setLastUsedAbility(gBattleMons[magnetPullCheck - 1].ability);
    gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_PREVENTS_ESCAPE;
    return BATTLE_RUN_FAILURE;
  }

  // 1:1 decomp lines 4072-4077: status check (Wrap/Bind/Mean Look/Spider Web).
  if ((gBattleMons[gActiveBattler].status2 & (STATUS2_ESCAPE_PREVENTION | STATUS2_WRAPPED))
      || (gStatuses3[gActiveBattler] & STATUS3_ROOTED)) {
    gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_CANT_ESCAPE;
    return BATTLE_RUN_FORBIDDEN;
  }

  // 1:1 decomp lines 4078-4082: BIRCH TUTORIAL ⇒ "Don't be a coward!" message.
  if (gBattleTypeFlags & BATTLE_TYPE_FIRST_BATTLE) {
    gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_DONT_LEAVE_BIRCH;
    return BATTLE_RUN_FORBIDDEN;
  }

  return BATTLE_RUN_SUCCESS;
}

/** 1:1 decomp `TryRunFromBattle(u8 battler)` (battle_util.c:407-485). */
export function TryRunFromBattle(battler: number): boolean {
  let effect = 0;
  let holdEffect: number;
  let pyramidMultiplier: number;
  let speedVar: number;

  // 1:1 decomp lines 414-417: Enigma Berry test (stub - assume normal item).
  holdEffect = GetItemHoldEffect(gBattleMons[battler].item);

  setPotentialItemEffectBattler(battler);

  if (holdEffect === HOLD_EFFECT_CAN_ALWAYS_RUN) {
    setLastUsedItem(gBattleMons[battler].item);
    gProtectStructs[battler].fleeType = FLEE_ITEM;
    effect++;
  } else if (gBattleMons[battler].ability === ABILITY_RUN_AWAY) {
    if (CurrentBattlePyramidLocation() !== PYRAMID_LOCATION_NONE) {
      gBattleStruct.runTries++;
      pyramidMultiplier = GetPyramidRunMultiplier();
      speedVar = Math.floor(
        (gBattleMons[battler].speed * pyramidMultiplier) /
        gBattleMons[BATTLE_OPPOSITE(battler)].speed
      ) + (gBattleStruct.runTries * 30);
      if (speedVar > (Random() & 0xFF)) {
        setLastUsedAbility(ABILITY_RUN_AWAY);
        gProtectStructs[battler].fleeType = FLEE_ABILITY;
        effect++;
      }
    } else {
      setLastUsedAbility(ABILITY_RUN_AWAY);
      gProtectStructs[battler].fleeType = FLEE_ABILITY;
      effect++;
    }
  } else if ((gBattleTypeFlags & (BATTLE_TYPE_FRONTIER | BATTLE_TYPE_TRAINER_HILL))
             && (gBattleTypeFlags & BATTLE_TYPE_TRAINER)) {
    effect++;
  } else {
    if (!(gBattleTypeFlags & BATTLE_TYPE_DOUBLE)) {
      if (CurrentBattlePyramidLocation() !== PYRAMID_LOCATION_NONE) {
        pyramidMultiplier = GetPyramidRunMultiplier();
        speedVar = Math.floor(
          (gBattleMons[battler].speed * pyramidMultiplier) /
          gBattleMons[BATTLE_OPPOSITE(battler)].speed
        ) + (gBattleStruct.runTries * 30);
        if (speedVar > (Random() & 0xFF)) effect++;
      } else if (gBattleMons[battler].speed < gBattleMons[BATTLE_OPPOSITE(battler)].speed) {
        speedVar = Math.floor(
          (gBattleMons[battler].speed * 128) /
          gBattleMons[BATTLE_OPPOSITE(battler)].speed
        ) + (gBattleStruct.runTries * 30);
        if (speedVar > (Random() & 0xFF)) effect++;
      } else {
        // same speed or faster
        effect++;
      }
    }

    gBattleStruct.runTries++;
  }

  if (effect !== 0) {
    setCurrentTurnActionNumber(gBattlersCount);
    setBattleOutcome(B_OUTCOME_RAN);
  }

  return effect !== 0;
}

// ─── CheckMoveLimitations + AreAllMovesUnusable (battle_util.c:1069-1151) ──────
//     [former engine/battle/move-limitations.ts, absorbed into the mirror 2026-06-13]

/** 1:1 decomp `GetImprisonedMovesCount(battlerId, move)` (battle_util.c:1129-1151).
 *  Counts how many opponents have Imprison + this move. State lookup via globalThis
 *  (__battleState) = ESM anti-cycle, as in the original move-limitations.ts. */
function _GetImprisonedMovesCount(battlerId: number, move: number): number {
  let imprisonedMoves = 0;
  const stateMod = (globalThis as { __battleState?: { gBattlersCount?: number; gStatuses3?: number[]; gBattleMons?: { moves: number[] }[] } }).__battleState;
  const battlersCount = stateMod?.gBattlersCount ?? 2;
  const statuses3 = stateMod?.gStatuses3;
  const battleMons = stateMod?.gBattleMons;
  if (!statuses3 || !battleMons) return 0;
  // 1:1 decomp `GetBattlerSide(id)` = id & BIT_SIDE = id & 1.
  const battlerSide = battlerId & 1;
  for (let i = 0; i < battlersCount; i++) {
    if (battlerSide !== (i & 1) && (statuses3[i] & STATUS3_IMPRISONED_OTHERS)) {
      for (let j = 0; j < MAX_MON_MOVES; j++) {
        if (move === battleMons[i].moves[j]) { imprisonedMoves++; break; }
      }
    }
  }
  return imprisonedMoves;
}

/** Canonical 1:1 export of `GetImprisonedMovesCount` (battle_util.c:1129) for the
 *  external call sites (TrySetCantSelectMoveBattleScript, battle_main.ts). Delegates
 *  to the local `_GetImprisonedMovesCount` (absorbed from move-limitations.ts). */
export function GetImprisonedMovesCount(battlerId: number, move: number): number {
  return _GetImprisonedMovesCount(battlerId, move);
}

/** 1:1 decomp `CheckMoveLimitations(battlerId, unusableMoves, check)` (battle_util.c:1069).
 *  Debt: ITEM_ENIGMA_BERRY path (Frontier) skipped → GetItemHoldEffect direct. */
export function CheckMoveLimitations(battlerId: number, unusableMoves: number, check: number): number {
  const holdEffect = GetItemHoldEffect(gBattleMons[battlerId].item);
  setPotentialItemEffectBattler(battlerId);

  for (let i = 0; i < MAX_MON_MOVES; i++) {
    const move = gBattleMons[battlerId].moves[i];
    // No move
    if (move === MOVE_NONE && (check & MOVE_LIMITATION_ZEROMOVE)) unusableMoves |= gBitTable[i];
    // No PP
    if (gBattleMons[battlerId].pp[i] === 0 && (check & MOVE_LIMITATION_PP)) unusableMoves |= gBitTable[i];
    // Disable
    if (move === gDisableStructs[battlerId].disabledMove && (check & MOVE_LIMITATION_DISABLED)) unusableMoves |= gBitTable[i];
    // Torment
    if (move === gLastMoves[battlerId] && (check & MOVE_LIMITATION_TORMENTED)
        && (gBattleMons[battlerId].status2 & STATUS2_TORMENT)) unusableMoves |= gBitTable[i];
    // Taunt
    if (gDisableStructs[battlerId].tauntTimer && (check & MOVE_LIMITATION_TAUNT)
        && getBattleMove(move).power === 0) unusableMoves |= gBitTable[i];
    // Imprison
    if (_GetImprisonedMovesCount(battlerId, move) && (check & MOVE_LIMITATION_IMPRISON)) unusableMoves |= gBitTable[i];
    // Encore
    if (gDisableStructs[battlerId].encoreTimer && gDisableStructs[battlerId].encoredMove !== move) unusableMoves |= gBitTable[i];
    // Choice Band
    if (holdEffect === HOLD_EFFECT_CHOICE_BAND
        && gBattleStruct.choicedMove[battlerId] !== MOVE_NONE
        && gBattleStruct.choicedMove[battlerId] !== MOVE_UNAVAILABLE
        && gBattleStruct.choicedMove[battlerId] !== move) unusableMoves |= gBitTable[i];
  }
  return unusableMoves;
}

/** 1:1 decomp `AreAllMovesUnusable()` (battle_util.c:1112-1127).
 *  Debt: gSelectionBattleScripts[NoMovesLeft] deferred (UI selection). */
export function AreAllMovesUnusable(): boolean {
  const unusable = CheckMoveLimitations(gActiveBattler, 0, MOVE_LIMITATIONS_ALL);
  if (unusable === ALL_MOVES_MASK) {
    gProtectStructs[gActiveBattler].noValidMoves = 1;
    return true;
  } else {
    gProtectStructs[gActiveBattler].noValidMoves = 0;
    return false;
  }
}

// ─── K14b wire — self-registration on globalThis (convention, cf ability-battle-
//     effects:985). The path L action-selection calls IsRunningFromBattleImpossible
//     when choosing RUN (battle_main.c:4322-4351) via this hook (avoids the ESM cycle).
(globalThis as { IsRunningFromBattleImpossible?: () => number }).IsRunningFromBattleImpossible = IsRunningFromBattleImpossible;

// ════════════════════════════════════════════════════════════════════════════
// IsMonDisobedient (battle_util.c:3890-4015) — disobedience check for mons
// outsiders exceeding the obedience level that matches the badges.
// [mirror merge 2026-06-13, former engine/battle/disobedience.ts]
// ════════════════════════════════════════════════════════════════════════════

const _DIS_FLAG_BADGE02_GET = 'FLAG_BADGE02_GET';
const _DIS_FLAG_BADGE04_GET = 'FLAG_BADGE04_GET';
const _DIS_FLAG_BADGE06_GET = 'FLAG_BADGE06_GET';
const _DIS_FLAG_BADGE08_GET = 'FLAG_BADGE08_GET';

const _DIS_MOD = (a: number, b: number): number => ((a % b) + b) % b;

/** 1:1 decomp `IsBattlerModernFatefulEncounter(battler)` (battle_util.c:3890-3898).
 *  Web port: MON_DATA_MODERN_FATEFUL_ENCOUNTER deferred (no anti-cheat) → always
 *  true (= only an illegal Mew/Deoxys would return false). */
function _IsBattlerModernFatefulEncounter(battler: number): boolean {
  if (GET_BATTLER_SIDE(battler) === B_SIDE_OPPONENT) return true;
  const partyIdx = gBattlerPartyIndexes[battler];
  if (!gPlayerParty[partyIdx]) return true;
  const species = GetMonData(gPlayerParty[partyIdx], MON_DATA_SPECIES) as number;
  if (species !== SPECIES_MEW && species !== SPECIES_DEOXYS) return true;
  // MON_DATA_MODERN_FATEFUL_ENCOUNTER deferred (= not relevant to the web port).
  return true;
}

/** 1:1 decomp `IsOtherTrainer(u32 otId, u8 *otName)` (pokemon.c): true if TID OR
 *  OT name differs from the player's. Phase 1 single-tutorial: assume name match if TID
 *  match. */
function _IsOtherTrainer(otId: number, _otName: string): boolean {
  const playerTID = (gSaveBlock2Ptr.playerTrainerId ?? 0) >>> 0;
  if (playerTID !== (otId >>> 0)) return true;
  return false;
}

/** 1:1 decomp `FlagGet(flag)` — wired via script-vars (gameState.hasFlag). */
function _FlagGet(flagId: string): boolean {
  return FlagGet(flagId);
}

/** 1:1 decomp `CalculateBaseDamage(self, self, MOVE_POUND, 0, 40, 0, self, self)`
 *  (battle_util.c:4000) = self-hit 40-power typeless via the REAL CalculateBaseDamage
 *  (burn-halving + badge boost), not a simplified formula. */
function _calculateConfusionDamage(battler: number): number {
  return CalculateBaseDamage(
    gBattleMons[battler], gBattleMons[battler], MOVE_POUND, 0, 40, 0, battler, battler,
  ).damage;
}

export interface DisobedienceResult {
  /** 0 = OBEDIENT, 1 = IGNORED (= block all action), 2 = OTHER (= random thing). */
  retval: number;
  /** BattleScript label to jump to if not obedient. */
  jumpLabel: string | null;
}

/** 1:1 decomp `IsMonDisobedient()` (battle_util.c:3900-4015). */
export function IsMonDisobedient(_ctx: BattleScriptContext): DisobedienceResult {
  let obedienceLevel = 0;

  // 1:1 decomp: early-out checks.
  if (gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK)) {
    return { retval: DISOBEDIENCE_OBEDIENT, jumpLabel: null };
  }
  if (GET_BATTLER_SIDE(gBattlerAttacker) === B_SIDE_OPPONENT) {
    return { retval: DISOBEDIENCE_OBEDIENT, jumpLabel: null };
  }

  // 1:1 decomp: IsBattlerModernFatefulEncounter = only false if illegal Mew/Deoxys.
  if (_IsBattlerModernFatefulEncounter(gBattlerAttacker)) {
    // Frontier paths deferred: INGAME_PARTNER / FRONTIER / RECORDED / IsOtherTrainer.
    const mon = gBattleMons[gBattlerAttacker];
    if (!_IsOtherTrainer(mon.otId ?? 0, mon.otName ?? '')) {
      return { retval: DISOBEDIENCE_OBEDIENT, jumpLabel: null };
    }
    if (_FlagGet(_DIS_FLAG_BADGE08_GET)) {
      return { retval: DISOBEDIENCE_OBEDIENT, jumpLabel: null };
    }

    obedienceLevel = 10;
    if (_FlagGet(_DIS_FLAG_BADGE02_GET)) obedienceLevel = 30;
    if (_FlagGet(_DIS_FLAG_BADGE04_GET)) obedienceLevel = 50;
    if (_FlagGet(_DIS_FLAG_BADGE06_GET)) obedienceLevel = 70;
  }

  if (gBattleMons[gBattlerAttacker].level <= obedienceLevel) {
    return { retval: DISOBEDIENCE_OBEDIENT, jumpLabel: null };
  }

  // First roll: test whether the mon obeys despite its level being too high.
  let rnd = Random() & 255;
  let calc = ((gBattleMons[gBattlerAttacker].level + obedienceLevel) * rnd) >>> 8;
  if (calc < obedienceLevel) {
    return { retval: DISOBEDIENCE_OBEDIENT, jumpLabel: null };
  }

  // Not obedient — break Rage if active.
  if (gCurrentMove === MOVE_RAGE) {
    gBattleMons[gBattlerAttacker].status2 &= ~STATUS2_RAGE;
  }

  // Sleep + Snore/SleepTalk → ignored
  if ((gBattleMons[gBattlerAttacker].status1 & STATUS1_SLEEP)
      && (gCurrentMove === MOVE_SNORE || gCurrentMove === MOVE_SLEEP_TALK)) {
    return {
      retval: DISOBEDIENCE_IGNORED,
      jumpLabel: 'BattleScript_IgnoresWhileAsleep',
    };
  }

  // Second roll: type of disobedience.
  rnd = Random() & 255;
  calc = ((gBattleMons[gBattlerAttacker].level + obedienceLevel) * rnd) >>> 8;
  if (calc < obedienceLevel) {
    // Random move or loaf if all moves are unavailable.
    const limitations = CheckMoveLimitations(gBattlerAttacker, 1 << gCurrMovePos, MOVE_LIMITATIONS_ALL);
    if (limitations === ALL_MOVES_MASK) {
      gBattleCommunication[MULTISTRING_CHOOSER] = _DIS_MOD(Random(), NUM_LOAF_STRINGS);
      return {
        retval: DISOBEDIENCE_IGNORED,
        jumpLabel: 'BattleScript_MoveUsedLoafingAround',
      };
    } else {
      // Random pick of another move (1:1 decomp battle_util.c: do/while without guard —
      // always terminates because this else-branch guarantees limitations != ALL_MOVES_MASK,
      // so at least one move slot is free).
      do {
        const idx = _DIS_MOD(Random(), MAX_MON_MOVES);
        setCurrMovePos(idx);
        setChosenMovePos(idx);
      } while ((1 << gCurrMovePos) & limitations);

      const calledMove = gBattleMons[gBattlerAttacker].moves[gCurrMovePos];
      setCalledMove(calledMove);
      // 1:1 decomp: gBattlerTarget = GetMoveTarget(calledMove, NO_TARGET_OVERRIDE).
      setBattlerTarget(_GetMoveTarget(calledMove, NO_TARGET_OVERRIDE));
      setHitMarker(gHitMarker | HITMARKER_DISOBEDIENT_MOVE);
      return {
        retval: DISOBEDIENCE_OTHER,
        jumpLabel: 'BattleScript_IgnoresAndUsesRandomMove',
      };
    }
  } else {
    // Sleep / self-hit / loaf.
    obedienceLevel = gBattleMons[gBattlerAttacker].level - obedienceLevel;
    calc = Random() & 255;
    if (calc < obedienceLevel
        && !(gBattleMons[gBattlerAttacker].status1 & STATUS1_ANY)
        && gBattleMons[gBattlerAttacker].ability !== ABILITY_VITAL_SPIRIT
        && gBattleMons[gBattlerAttacker].ability !== ABILITY_INSOMNIA) {
      // Try to fall asleep.
      let i;
      for (i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].status2 & STATUS2_UPROAR) break;
      }
      if (i === gBattlersCount) {
        return {
          retval: DISOBEDIENCE_IGNORED,
          jumpLabel: 'BattleScript_IgnoresAndFallsAsleep',
        };
      }
    }
    calc -= obedienceLevel;
    if (calc < obedienceLevel) {
      // Self-hit confusion-style damage.
      setBattleMoveDamage(_calculateConfusionDamage(gBattlerAttacker));
      setBattlerTarget(gBattlerAttacker);
      setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
      return {
        retval: DISOBEDIENCE_OTHER,
        jumpLabel: 'BattleScript_IgnoresAndHitsItself',
      };
    } else {
      gBattleCommunication[MULTISTRING_CHOOSER] = _DIS_MOD(Random(), NUM_LOAF_STRINGS);
      return {
        retval: DISOBEDIENCE_IGNORED,
        jumpLabel: 'BattleScript_MoveUsedLoafingAround',
      };
    }
  }
}

/** Glue helper for Cmd_attackcanceler (= bridge of the restructured return from
 *  IsMonDisobedient to the ctx interpreter model; dissolved into Cmd_attackcanceler
 *  once battle_script_commands.c is migrated). */
export function applyDisobedienceCheck(ctx: BattleScriptContext, opcodeStartPtr: number): boolean {
  const result = IsMonDisobedient(ctx);
  if (result.retval === DISOBEDIENCE_OBEDIENT) return false;

  // Push cursor + jump (= 1:1 decomp pattern).
  if (result.jumpLabel) {
    ctx.scriptPtrStack.push(opcodeStartPtr);
    const off = getBattleScriptOffset(result.jumpLabel);
    if (off >= 0) ctx.scriptPtr = off;
  }
  return true;
}

// ════════════════════════════════════════════════════════════════════════════
// AtkCanceler_UnableToUseMove (battle_util.c:1985-2270) — status checks at the start
// of each move (sleep/freeze/paralysis/confusion/flinch/attract/truant/disable/
// taunt/imprison/bide/thaw). State machine gBattleStruct.atkCancelerTracker 0..14.
// [mirror merge 2026-06-13, former engine/battle/atk-canceler.ts]
// ════════════════════════════════════════════════════════════════════════════

// ─── CANCELER_* enum (battle_util.c:1966-1983) — 1:1 decomp ──────────────
export const CANCELER_FLAGS      = 0;
export const CANCELER_ASLEEP     = 1;
export const CANCELER_FROZEN     = 2;
export const CANCELER_TRUANT     = 3;
export const CANCELER_RECHARGE   = 4;
export const CANCELER_FLINCH     = 5;
export const CANCELER_DISABLED   = 6;
export const CANCELER_TAUNTED    = 7;
export const CANCELER_IMPRISONED = 8;
export const CANCELER_CONFUSED   = 9;
export const CANCELER_PARALYZED  = 10;
export const CANCELER_IN_LOVE    = 11;
export const CANCELER_BIDE       = 12;
export const CANCELER_THAW       = 13;
export const CANCELER_END        = 14;

/** 1:1 decomp `UproarWakeUpCheck(battler)` (battle_script_commands.c:6804-6829).
 *  Checks whether a battler with STATUS2_UPROAR is in the battle. Wakes up the mon
 *  sleeping (= battler param) unless Soundproof. */
function _UproarWakeUpCheck(battler: number): boolean {
  const B_MSG_CANT_SLEEP_UPROAR = 0;
  const B_MSG_UPROAR_KEPT_AWAKE = 1;
  let i: number;
  for (i = 0; i < gBattlersCount; i++) {
    if (!(gBattleMons[i].status2 & STATUS2_UPROAR)
        || gBattleMons[battler].ability === ABILITY_SOUNDPROOF) {
      continue;
    }
    gBattleScripting.battler = i;
    // 1:1 decomp battle_script_commands.c:6815: sentinel 0xFF = "target not
    // set yet by a previous move targeting".
    if (gBattlerTarget === 0xFF) {
      setBattlerTarget(i);
    } else if (gBattlerTarget === i) {
      gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_CANT_SLEEP_UPROAR;
    } else {
      gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_UPROAR_KEPT_AWAKE;
    }
    break;
  }
  return i !== gBattlersCount;
}

/** 1:1 decomp `CountTrailingZeroBits(value)` (util.c). Position of the LSB set.
 *  For STATUS2_INFATUATION: 0x10000 (bit 16) → return 0. */
function _CountTrailingZeroBits(value: number): number {
  if (value === 0) return 0;
  let count = 0;
  while ((value & 1) === 0) {
    count++;
    value >>>= 1;
  }
  return count;
}

export interface AtkCancelerResult {
  /** 0=move proceeds, 1=cancelled BS jump set, 2=cancelled + status1 sync needed. */
  effect: number;
  /** BattleScript label to jump to (= if effect != 0). */
  jumpLabel: string | null;
  /** If true, the caller must `ctx.scriptPtrStack.push(opcodeStartPtr)` before jump
   *  (= BattleScriptPushCursor in the decomp). */
  pushCursor: boolean;
}

/** 1:1 decomp `AtkCanceler_UnableToUseMove()` (battle_util.c:1985-2270). */
export function AtkCanceler_UnableToUseMove(_ctx: BattleScriptContext): AtkCancelerResult {
  let effect = 0;
  let jumpLabel: string | null = null;
  let pushCursor = false;
  let bideDmgLocal = 0;

  let iterations = 0;
  const MAX_ITER = 64;

  while (iterations++ < MAX_ITER && gBattleStruct.atkCancelerTracker !== CANCELER_END && effect === 0) {
    switch (gBattleStruct.atkCancelerTracker) {
      case CANCELER_FLAGS:
        // 1:1 decomp: clear DESTINY_BOND + STATUS3_GRUDGE.
        gBattleMons[gBattlerAttacker].status2 &= ~STATUS2_DESTINY_BOND;
        gStatuses3[gBattlerAttacker] &= ~STATUS3_GRUDGE;
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_ASLEEP:
        if (gBattleMons[gBattlerAttacker].status1 & STATUS1_SLEEP) {
          if (_UproarWakeUpCheck(gBattlerAttacker)) {
            gBattleMons[gBattlerAttacker].status1 &= ~STATUS1_SLEEP;
            gBattleMons[gBattlerAttacker].status2 &= ~STATUS2_NIGHTMARE;
            pushCursor = true;
            gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_WOKE_UP_UPROAR;
            jumpLabel = 'BattleScript_MoveUsedWokeUp';
            effect = 2;
          } else {
            // 1:1 decomp: Early Bird ability → 2x sleep counter decrement.
            const toSub = gBattleMons[gBattlerAttacker].ability === ABILITY_EARLY_BIRD ? 2 : 1;
            if ((gBattleMons[gBattlerAttacker].status1 & STATUS1_SLEEP) < toSub) {
              gBattleMons[gBattlerAttacker].status1 &= ~STATUS1_SLEEP;
            } else {
              gBattleMons[gBattlerAttacker].status1 -= toSub;
            }
            if (gBattleMons[gBattlerAttacker].status1 & STATUS1_SLEEP) {
              // Still asleep
              if (gCurrentMove !== MOVE_SNORE && gCurrentMove !== MOVE_SLEEP_TALK) {
                jumpLabel = 'BattleScript_MoveUsedIsAsleep';
                setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
                effect = 2;
              }
            } else {
              // Just woke up
              gBattleMons[gBattlerAttacker].status2 &= ~STATUS2_NIGHTMARE;
              pushCursor = true;
              gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_WOKE_UP;
              jumpLabel = 'BattleScript_MoveUsedWokeUp';
              effect = 2;
            }
          }
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_FROZEN:
        if (gBattleMons[gBattlerAttacker].status1 & STATUS1_FREEZE) {
          if (Random() % 5) {
            // 1:1 decomp: 80% chance stay frozen.
            if (getBattleMove(gCurrentMove).effect !== EFFECT_THAW_HIT) {
              jumpLabel = 'BattleScript_MoveUsedIsFrozen';
              setHitMarker(gHitMarker | HITMARKER_NO_ATTACKSTRING);
            } else {
              // EFFECT_THAW_HIT = unfreeze via move effect happens in CANCELER_THAW.
              gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
              break;
            }
          } else {
            // 20% chance unfreeze.
            gBattleMons[gBattlerAttacker].status1 &= ~STATUS1_FREEZE;
            pushCursor = true;
            jumpLabel = 'BattleScript_MoveUsedUnfroze';
            gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_DEFROSTED;
          }
          effect = 2;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_TRUANT:
        if (gBattleMons[gBattlerAttacker].ability === ABILITY_TRUANT
            && gDisableStructs[gBattlerAttacker].truantCounter) {
          // 1:1 decomp: CancelMultiTurnMoves + Loafing.
          _CancelMultiTurnMoves(gBattlerAttacker);
          setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
          gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_LOAFING;
          jumpLabel = 'BattleScript_MoveUsedLoafingAround';
          setMoveResultFlags(gMoveResultFlags | MOVE_RESULT_MISSED);
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_RECHARGE:
        if (gBattleMons[gBattlerAttacker].status2 & STATUS2_RECHARGE) {
          gBattleMons[gBattlerAttacker].status2 &= ~STATUS2_RECHARGE;
          gDisableStructs[gBattlerAttacker].rechargeTimer = 0;
          _CancelMultiTurnMoves(gBattlerAttacker);
          jumpLabel = 'BattleScript_MoveUsedMustRecharge';
          setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_FLINCH:
        if (gBattleMons[gBattlerAttacker].status2 & STATUS2_FLINCHED) {
          gBattleMons[gBattlerAttacker].status2 &= ~STATUS2_FLINCHED;
          gProtectStructs[gBattlerAttacker].flinchImmobility = 1;
          _CancelMultiTurnMoves(gBattlerAttacker);
          jumpLabel = 'BattleScript_MoveUsedFlinched';
          setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_DISABLED:
        if (gDisableStructs[gBattlerAttacker].disabledMove === gCurrentMove
            && gDisableStructs[gBattlerAttacker].disabledMove !== 0 /* MOVE_NONE */) {
          gProtectStructs[gBattlerAttacker].usedDisabledMove = 1;
          gBattleScripting.battler = gBattlerAttacker;
          _CancelMultiTurnMoves(gBattlerAttacker);
          jumpLabel = 'BattleScript_MoveUsedIsDisabled';
          setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_TAUNTED:
        if (gDisableStructs[gBattlerAttacker].tauntTimer
            && getBattleMove(gCurrentMove).power === 0) {
          gProtectStructs[gBattlerAttacker].usedTauntedMove = 1;
          _CancelMultiTurnMoves(gBattlerAttacker);
          jumpLabel = 'BattleScript_MoveUsedIsTaunted';
          setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_IMPRISONED:
        if (_GetImprisonedMovesCount(gBattlerAttacker, gCurrentMove)) {
          gProtectStructs[gBattlerAttacker].usedImprisonedMove = 1;
          _CancelMultiTurnMoves(gBattlerAttacker);
          jumpLabel = 'BattleScript_MoveUsedIsImprisoned';
          setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_CONFUSED:
        if (gBattleMons[gBattlerAttacker].status2 & STATUS2_CONFUSION) {
          // 1:1 decomp: decrement confusion counter via STATUS2_CONFUSION_TURN(1).
          gBattleMons[gBattlerAttacker].status2 -= STATUS2_CONFUSION_TURN(1);
          if (gBattleMons[gBattlerAttacker].status2 & STATUS2_CONFUSION) {
            // Still confused
            if (Random() & 1) {
              // No confusion damage this turn — pre-push BattleScript.
              gBattleCommunication[MULTISTRING_CHOOSER] = 0;  // FALSE
              pushCursor = true;
            } else {
              // Confusion self-hit
              gBattleCommunication[MULTISTRING_CHOOSER] = 1;  // TRUE
              setBattlerTarget(gBattlerAttacker);
              setBattleMoveDamage(_calculateConfusionDamage(gBattlerAttacker));
              gProtectStructs[gBattlerAttacker].confusionSelfDmg = 1;
              setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
            }
            jumpLabel = 'BattleScript_MoveUsedIsConfused';
          } else {
            // Snapped out of confusion
            pushCursor = true;
            jumpLabel = 'BattleScript_MoveUsedIsConfusedNoMore';
          }
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_PARALYZED:
        // 1:1 decomp Em: `CancelMultiTurnMoves` removed (= bug fix Em vs RS).
        if ((gBattleMons[gBattlerAttacker].status1 & STATUS1_PARALYSIS)
            && (Random() % 4) === 0) {
          gProtectStructs[gBattlerAttacker].prlzImmobility = 1;
          jumpLabel = 'BattleScript_MoveUsedIsParalyzed';
          setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_IN_LOVE:
        if (gBattleMons[gBattlerAttacker].status2 & STATUS2_INFATUATION) {
          // 1:1 decomp: battler ID stored in bits 16-23 of status2.
          gBattleScripting.battler = _CountTrailingZeroBits(
            (gBattleMons[gBattlerAttacker].status2 & STATUS2_INFATUATION) >>> 0x10
          );
          if (Random() & 1) {
            pushCursor = true;
          } else {
            // 1:1 decomp: BattleScriptPush(BattleScript_MoveUsedIsInLoveCantAttack)
            // (= STACKED, not the main jump). Our port: we signal the caller.
            // The caller must do 2 pushes: opcodeStartPtr + InLoveCantAttack.
            jumpLabel = 'BattleScript_MoveUsedIsInLove__withCantAttack';  // sentinel
            setHitMarker(gHitMarker | HITMARKER_UNABLE_TO_USE_MOVE);
            gProtectStructs[gBattlerAttacker].loveImmobility = 1;
            _CancelMultiTurnMoves(gBattlerAttacker);
          }
          if (jumpLabel !== 'BattleScript_MoveUsedIsInLove__withCantAttack') {
            jumpLabel = 'BattleScript_MoveUsedIsInLove';
          }
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_BIDE:
        if (gBattleMons[gBattlerAttacker].status2 & STATUS2_BIDE) {
          gBattleMons[gBattlerAttacker].status2 -= STATUS2_BIDE_TURN(1);
          if (gBattleMons[gBattlerAttacker].status2 & STATUS2_BIDE) {
            jumpLabel = 'BattleScript_BideStoringEnergy';
          } else {
            // Bide release
            if (gBideDmg[gBattlerAttacker]) {
              setCurrentMove(MOVE_BIDE);
              bideDmgLocal = gBideDmg[gBattlerAttacker] * 2;
              gBattleScripting.bideDmg = bideDmgLocal;
              setBattlerTarget(gBideTarget[gBattlerAttacker]);
              if (gAbsentBattlerFlags & (1 << gBattlerTarget)) {
                // 1:1 decomp battle_util.c AtkCanceler CANCELER_BIDE:
                // `gBattlerTarget = GetMoveTarget(MOVE_BIDE, MOVE_TARGET_SELECTED + 1);`
                // = repick target alive (= rare case Bide vs fainted target).
                setBattlerTarget(_GetMoveTarget(MOVE_BIDE, MOVE_TARGET_SELECTED + 1));
              }
              jumpLabel = 'BattleScript_BideAttack';
            } else {
              jumpLabel = 'BattleScript_BideNoEnergyToAttack';
            }
          }
          effect = 1;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_THAW:
        if (gBattleMons[gBattlerAttacker].status1 & STATUS1_FREEZE) {
          if (getBattleMove(gCurrentMove).effect === EFFECT_THAW_HIT) {
            gBattleMons[gBattlerAttacker].status1 &= ~STATUS1_FREEZE;
            pushCursor = true;
            jumpLabel = 'BattleScript_MoveUsedUnfroze';
            gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_DEFROSTED_BY_MOVE;
          }
          effect = 2;
        }
        gBattleStruct.atkCancelerTracker = gBattleStruct.atkCancelerTracker + 1;
        break;

      case CANCELER_END:
        break;
    }
  }

  // 1:1 decomp: `if (effect == 2)` → emit SetMonData REQUEST_STATUS_BATTLE.
  // Our port: signal the caller via `effect=2`. EmitSetMonData status1 sync
  // wired via batch C bridge.
  return { effect, jumpLabel, pushCursor };
}

/** 1:1 decomp `CancelMultiTurnMoves(battler)` (battle_util.c:864-875). */
function _CancelMultiTurnMoves(battler: number): void {
  // 1:1 decomp battle.h:132,135,137,139,178.
  const STATUS2_MULTIPLETURNS = 1 << 12;             // 0x1000 (= 1<<12)
  const STATUS2_LOCK_CONFUSE  = (1 << 10) | (1 << 11); // 0xC00
  const STATUS2_UPROAR_LOCAL  = (1 << 4) | (1 << 5) | (1 << 6); // 0x70
  const STATUS2_BIDE_LOCAL    = (1 << 8) | (1 << 9); // 0x300
  // 1:1 decomp: STATUS3_SEMI_INVULNERABLE = ON_AIR(1<<6) | UNDERGROUND(1<<7) | UNDERWATER(1<<18)
  const STATUS3_SEMI_INVULNERABLE_LOCAL = (1 << 6) | (1 << 7) | (1 << 18); // 0x400C0
  gBattleMons[battler].status2 &= ~STATUS2_MULTIPLETURNS;
  gBattleMons[battler].status2 &= ~STATUS2_LOCK_CONFUSE;
  gBattleMons[battler].status2 &= ~STATUS2_UPROAR_LOCAL;
  gBattleMons[battler].status2 &= ~STATUS2_BIDE_LOCAL;
  gStatuses3[battler] &= ~STATUS3_SEMI_INVULNERABLE_LOCAL;
  gDisableStructs[battler].rolloutTimer = 0;
  gDisableStructs[battler].furyCutterCounter = 0;
}

/** Glue helper for Cmd_attackcanceler: wires AtkCanceler into the script flow
 *  (= bridge of the restructured return to the ctx interpreter model; dissolved
 *  into Cmd_attackcanceler once battle_script_commands.c is migrated). Returns
 *  true if the caller must return immediately (= AtkCanceler set the jump). */
export function applyAtkCanceler(ctx: BattleScriptContext, opcodeStartPtr: number): boolean {
  const result = AtkCanceler_UnableToUseMove(ctx);
  if (result.effect === 0) return false;  // continue normally

  if (result.pushCursor) {
    ctx.scriptPtrStack.push(opcodeStartPtr);
  }
  if (result.jumpLabel) {
    // Handle sentinel for CANCELER_IN_LOVE with double push.
    if (result.jumpLabel === 'BattleScript_MoveUsedIsInLove__withCantAttack') {
      const offCantAttack = getBattleScriptOffset('BattleScript_MoveUsedIsInLoveCantAttack');
      const offInLove = getBattleScriptOffset('BattleScript_MoveUsedIsInLove');
      if (offCantAttack >= 0) ctx.scriptPtrStack.push(offCantAttack);
      if (offInLove >= 0) ctx.scriptPtr = offInLove;
    } else {
      const off = getBattleScriptOffset(result.jumpLabel);
      if (off >= 0) ctx.scriptPtr = off;
    }
  }
  return true;
}

/** Resets the tracker for a new move. Called by battle setup between 2 attacks. */
export function resetAtkCancelerTracker(): void {
  gBattleStruct.atkCancelerTracker = 0;
}

// ════════════════════════════════════════════════════════════════════════════
// ItemBattleEffects (battle_util.c:3240-3800) — effects of items held in battle
// (berries cure/heal/stat-up, Leftovers, Kings Rock flinch, Shell Bell, White Herb).
// [mirror merge 2026-06-13, former engine/battle/item-battle-effects.ts]
// ════════════════════════════════════════════════════════════════════════════

// ─── ITEMEFFECT_* enum (= 1:1 decomp battle_util.h:41-47) ────────────────
export const ITEMEFFECT_ON_SWITCH_IN          = 0;
export const ITEMEFFECT_NORMAL                = 1;
export const ITEMEFFECT_DUMMY                 = 2;
export const ITEMEFFECT_MOVE_END              = 3;
export const ITEMEFFECT_KINGSROCK_SHELLBELL   = 4;

// ─── ITEM_* return codes 1:1 decomp ──────────────────────────────────────
const ITEM_NO_EFFECT     = 0;
const ITEM_STATS_CHANGE  = 1;
const ITEM_HP_CHANGE     = 2;
const ITEM_STATUS_CHANGE = 3;
const ITEM_EFFECT_OTHER  = 4;

// 1:1 decomp battle_string_ids.h.
const STRINGID_STATSHARPLY = 209;
const STRINGID_STATROSE    = 210;

// ─── Helpers: status1 masks ─────────────────────────────────────────────
const STATUS1_PSN_ANY = STATUS1_POISON | STATUS1_TOXIC_POISON;

const ITEM_ENIGMA_BERRY = 175; // ITEM_ENIGMA_BERRY = 175 in the decomp.

/** 1:1 decomp battle_util.c:3417 — PREPARE_STRING_BUFFER(gBattleTextBuff2, STRINGID_X). */
function _PREPARE_STRING_BUFFER_IBE(buf: Uint8Array, stringId: number): void {
  buf[0] = _B_BUFF_BEGIN_IBE;
  buf[1] = _B_BUFF_STRING_IBE;
  buf[2] = stringId & 0xFF;
  buf[3] = (stringId >> 8) & 0xFF;
  buf[4] = _B_BUFF_EOS_IBE;
}

/** 1:1 decomp `StringCopy(gBattleTextBuff1, gStatusConditionString_XJpn)`.
 *  Our port writes the status name directly as ASCII (lowercase English: poison/sleep/paralysis/burn/ice/confusion/love), not the JPN bytes. Used by CURE_ATTRACT/CURE_STATUS. */
function _writeStatusToBuffIBE(buf: Uint8Array, status1: number, status2: number): void {
  let s = '';
  if (status1 & (STATUS1_POISON | STATUS1_TOXIC_POISON)) s = 'poison';
  else if (status1 & STATUS1_SLEEP) s = 'sleep';
  else if (status1 & STATUS1_PARALYSIS) s = 'paralysis';
  else if (status1 & STATUS1_BURN) s = 'burn';
  else if (status1 & STATUS1_FREEZE) s = 'ice';
  else if (status2 & STATUS2_CONFUSION) s = 'confusion';
  else if (status2 & STATUS2_INFATUATION) s = 'love';
  for (let i = 0; i < buf.length; i++) buf[i] = 0;
  for (let i = 0; i < s.length && i < buf.length - 1; i++) {
    buf[i] = s.charCodeAt(i) & 0xFF;
  }
  buf[Math.min(s.length, buf.length - 1)] = _B_BUFF_EOS_IBE;
}

/** Module-local global for the wanted script label. Caller via consumeItemWantedScript(). */
let _lastWantedScriptLabel: string | null = null;

export function consumeItemWantedScript(): string | null {
  const v = _lastWantedScriptLabel;
  _lastWantedScriptLabel = null;
  return v;
}

/** Module-local stub `gBattleStruct->moneyMultiplier`. */
let _moneyMultiplier = 1;
export function getMoneyMultiplier(): number { return _moneyMultiplier; }
export function setMoneyMultiplier(v: number) { _moneyMultiplier = v; }

/** 1:1 decomp `ItemBattleEffects(u8 caseID, u8 battlerId, bool8 moveTurn)`.
 *  Returns ITEM_NO_EFFECT (=0) or ITEM_STATS_CHANGE (=1). */
export function ItemBattleEffects(caseID: number, battlerId: number, moveTurn: boolean): number {
  let effect = ITEM_NO_EFFECT;

  setLastUsedItem(gBattleMons[battlerId].item);
  const battlerHoldEffect = gLastUsedItem === ITEM_ENIGMA_BERRY
    ? 0 /* gEnigmaBerries not ported */
    : GetItemHoldEffect(gLastUsedItem);

  const atkItem = gBattleMons[gBattlerAttacker].item;
  const atkHoldEffect = atkItem === ITEM_ENIGMA_BERRY ? 0 : GetItemHoldEffect(atkItem);
  const atkHoldEffectParam = atkItem === ITEM_ENIGMA_BERRY ? 0 : GetItemHoldEffectParam(atkItem);

  // 1:1 decomp: defItem variables are UNUSED (comment decomp:3273), skip.

  switch (caseID) {
    case ITEMEFFECT_ON_SWITCH_IN: {
      // 1:1 decomp battle_util.c:3288-3313.
      switch (battlerHoldEffect) {
        case HOLD_EFFECT_DOUBLE_PRIZE:
          if (GET_BATTLER_SIDE(battlerId) === B_SIDE_PLAYER) {
            setMoneyMultiplier(2);
          }
          break;
        case HOLD_EFFECT_RESTORE_STATS:
          for (let i = 0; i < NUM_BATTLE_STATS; i++) {
            if (gBattleMons[battlerId].statStages[i] < DEFAULT_STAT_STAGE) {
              gBattleMons[battlerId].statStages[i] = DEFAULT_STAT_STAGE;
              effect = ITEM_STATS_CHANGE;
            }
          }
          if (effect !== ITEM_NO_EFFECT) {
            gBattleScripting.battler = battlerId;
            setPotentialItemEffectBattler(battlerId);
            setActiveBattler(battlerId);
            setBattlerAttacker(battlerId);
            _lastWantedScriptLabel = 'BattleScript_WhiteHerbEnd2';
          }
          break;
      }
      break;
    }

    case ITEMEFFECT_DUMMY:
      // 1:1 decomp battle_util.c:3606 — no-op.
      break;

    case ITEMEFFECT_KINGSROCK_SHELLBELL: {
      // 1:1 decomp battle_util.c:3752-3800.
      if (gBattleMoveDamage) {
        switch (atkHoldEffect) {
          case HOLD_EFFECT_FLINCH:
            if (!(gMoveResultFlags & MOVE_RESULT_NO_EFFECT)
                && (gSpecialStatuses[gBattlerTarget].physicalDmg !== 0
                    || gSpecialStatuses[gBattlerTarget].specialDmg !== 0) /* TARGET_TURN_DAMAGED */
                && (Random() % 100) < atkHoldEffectParam
                && (getBattleMove(gCurrentMove).flags & FLAG_KINGS_ROCK_AFFECTED)
                && gBattleMons[gBattlerTarget].hp) {
              gBattleCommunication[MOVE_EFFECT_BYTE] = MOVE_EFFECT_FLINCH;
              // 1:1 decomp: BattleScriptPushCursor() + SetMoveEffect(FALSE, 0) + BattleScriptPop()
              // (= push/pop paired = no-op on the script pointer). The caller wires SetMoveEffect
              // via the bytecode interpreter; we signal via the wantedScript sentinel.
              _lastWantedScriptLabel = '__KINGS_ROCK_FLINCH_QUEUED';
              effect = ITEM_STATS_CHANGE;
            }
            break;
          case HOLD_EFFECT_SHELL_BELL:
            if (!(gMoveResultFlags & MOVE_RESULT_NO_EFFECT)
                && gSpecialStatuses[gBattlerTarget].shellBellDmg !== 0
                && gSpecialStatuses[gBattlerTarget].shellBellDmg !== IGNORE_SHELL_BELL
                && gBattlerAttacker !== gBattlerTarget
                && gBattleMons[gBattlerAttacker].hp !== gBattleMons[gBattlerAttacker].maxHP
                && gBattleMons[gBattlerAttacker].hp !== 0) {
              setLastUsedItem(atkItem);
              setPotentialItemEffectBattler(gBattlerAttacker);
              gBattleScripting.battler = gBattlerAttacker;
              let dmg = Math.floor(gSpecialStatuses[gBattlerTarget].shellBellDmg / atkHoldEffectParam) * -1;
              if (dmg === 0) dmg = -1;
              setBattleMoveDamage(dmg);
              gSpecialStatuses[gBattlerTarget].shellBellDmg = 0;
              _lastWantedScriptLabel = 'BattleScript_ItemHealHP_Ret';
              effect = ITEM_STATS_CHANGE;
            }
            break;
        }
      }
      break;
    }

    case ITEMEFFECT_NORMAL: {
      // 1:1 decomp battle_util.c:3314-3605 — berry triggers.
      if (gBattleMons[battlerId].hp) {
        const battlerHoldEffectParam = gLastUsedItem === ITEM_ENIGMA_BERRY
          ? 0 : GetItemHoldEffectParam(gLastUsedItem);
        switch (battlerHoldEffect) {
          case HOLD_EFFECT_RESTORE_PP:
            // 1:1 decomp battle_util.c:3330-3365 (Leppa Berry).
            if (!moveTurn) {
              const mon = GET_BATTLER_SIDE(battlerId) === B_SIDE_PLAYER
                ? gPlayerParty[gBattlerPartyIndexes[battlerId]]
                : gEnemyParty[gBattlerPartyIndexes[battlerId]];
              let foundIdx = -1;
              let foundMove = 0;
              let foundPp = 0;
              for (let i = 0; i < MAX_MON_MOVES; i++) {
                const m = GetMonData(mon, MON_DATA_MOVE1 + i) as number;
                const pp = GetMonData(mon, MON_DATA_PP1 + i) as number;
                if (m && pp === 0) {
                  foundIdx = i;
                  foundMove = m;
                  foundPp = pp;
                  break;
                }
              }
              if (foundIdx !== -1) {
                // 1:1 decomp: CalculatePPWithBonus for max PP. Stub: getBattleMove(move).pp.
                const maxPP = getBattleMove(foundMove).pp;
                let newPp = foundPp + battlerHoldEffectParam;
                if (newPp > maxPP) newPp = maxPP;
                _PREPARE_MOVE_BUFFER_IBE(_gBattleTextBuff1_IBE, foundMove);
                SetMonData(mon, MON_DATA_PP1 + foundIdx, newPp);
                gBattleMons[battlerId].pp[foundIdx] = newPp;
                _lastWantedScriptLabel = 'BattleScript_BerryPPHealEnd2';
                effect = 3 /* ITEM_PP_CHANGE */;
              }
            }
            break;
          case HOLD_EFFECT_RESTORE_HP:
            // 1:1 decomp battle_util.c:3319-3329 (Berry HP restore).
            if (gBattleMons[battlerId].hp <= gBattleMons[battlerId].maxHP / 2 && !moveTurn) {
              let dmg = battlerHoldEffectParam;
              if (gBattleMons[battlerId].hp + dmg > gBattleMons[battlerId].maxHP) {
                dmg = gBattleMons[battlerId].maxHP - gBattleMons[battlerId].hp;
              }
              setBattleMoveDamage(-dmg);
              _lastWantedScriptLabel = 'BattleScript_ItemHealHP_RemoveItem';
              effect = ITEM_HP_CHANGE;
            }
            break;
          case HOLD_EFFECT_RESTORE_STATS:
            for (let i = 0; i < NUM_BATTLE_STATS; i++) {
              if (gBattleMons[battlerId].statStages[i] < DEFAULT_STAT_STAGE) {
                gBattleMons[battlerId].statStages[i] = DEFAULT_STAT_STAGE;
                effect = ITEM_STATS_CHANGE;
              }
            }
            if (effect !== ITEM_NO_EFFECT) {
              gBattleScripting.battler = battlerId;
              setPotentialItemEffectBattler(battlerId);
              setActiveBattler(battlerId);
              setBattlerAttacker(battlerId);
              _lastWantedScriptLabel = 'BattleScript_WhiteHerbEnd2';
            }
            break;
          case HOLD_EFFECT_CONFUSE_SPICY:
          case HOLD_EFFECT_CONFUSE_DRY:
          case HOLD_EFFECT_CONFUSE_SWEET:
          case HOLD_EFFECT_CONFUSE_BITTER:
          case HOLD_EFFECT_CONFUSE_SOUR: {
            // 1:1 decomp TRY_EAT_CONFUSE_BERRY(flavor) macro (battle_util.c:3210).
            const _flavorOf = (heff: number): number =>
              heff - HOLD_EFFECT_CONFUSE_SPICY;
            if (gBattleMons[battlerId].hp <= Math.floor(gBattleMons[battlerId].maxHP / 2) && !moveTurn) {
              const flavor = _flavorOf(battlerHoldEffect);
              _PREPARE_FLAVOR_BUFFER_IBE(_gBattleTextBuff1_IBE, flavor);
              let dmg = Math.floor(gBattleMons[battlerId].maxHP / battlerHoldEffectParam);
              if (dmg === 0) dmg = 1;
              if (gBattleMons[battlerId].hp + dmg > gBattleMons[battlerId].maxHP) {
                dmg = gBattleMons[battlerId].maxHP - gBattleMons[battlerId].hp;
              }
              setBattleMoveDamage(-dmg);
              const relation = GetFlavorRelationByPersonality(gBattleMons[battlerId].personality, flavor);
              if (relation < 0) {
                _lastWantedScriptLabel = 'BattleScript_BerryConfuseHealEnd2';
              } else {
                _lastWantedScriptLabel = 'BattleScript_ItemHealHP_RemoveItem';
              }
              effect = ITEM_HP_CHANGE;
            }
            break;
          }
          case HOLD_EFFECT_LEFTOVERS:
            if (gBattleMons[battlerId].hp < gBattleMons[battlerId].maxHP && !moveTurn) {
              let dmg = Math.floor(gBattleMons[battlerId].maxHP / 16);
              if (dmg === 0) dmg = 1;
              if (gBattleMons[battlerId].hp + dmg > gBattleMons[battlerId].maxHP) {
                dmg = gBattleMons[battlerId].maxHP - gBattleMons[battlerId].hp;
              }
              setBattleMoveDamage(-dmg);
              _lastWantedScriptLabel = 'BattleScript_ItemHealHP_End2';
              effect = ITEM_HP_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_PAR:
            if (gBattleMons[battlerId].status1 & STATUS1_PARALYSIS) {
              gBattleMons[battlerId].status1 &= ~STATUS1_PARALYSIS;
              _lastWantedScriptLabel = 'BattleScript_BerryCurePrlzEnd2';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_PSN:
            if (gBattleMons[battlerId].status1 & STATUS1_PSN_ANY) {
              gBattleMons[battlerId].status1 &= ~(STATUS1_PSN_ANY | STATUS1_TOXIC_COUNTER);
              _lastWantedScriptLabel = 'BattleScript_BerryCurePsnEnd2';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_BRN:
            if (gBattleMons[battlerId].status1 & STATUS1_BURN) {
              gBattleMons[battlerId].status1 &= ~STATUS1_BURN;
              _lastWantedScriptLabel = 'BattleScript_BerryCureBrnEnd2';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_FRZ:
            if (gBattleMons[battlerId].status1 & STATUS1_FREEZE) {
              gBattleMons[battlerId].status1 &= ~STATUS1_FREEZE;
              _lastWantedScriptLabel = 'BattleScript_BerryCureFrzEnd2';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_SLP:
            if (gBattleMons[battlerId].status1 & STATUS1_SLEEP) {
              gBattleMons[battlerId].status1 &= ~STATUS1_SLEEP;
              gBattleMons[battlerId].status2 &= ~STATUS2_NIGHTMARE;
              _lastWantedScriptLabel = 'BattleScript_BerryCureSlpEnd2';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_CONFUSION:
            if (gBattleMons[battlerId].status2 & STATUS2_CONFUSION) {
              gBattleMons[battlerId].status2 &= ~STATUS2_CONFUSION;
              _lastWantedScriptLabel = 'BattleScript_BerryCureConfusionEnd2';
              effect = ITEM_EFFECT_OTHER;
            }
            break;
          case HOLD_EFFECT_CURE_ATTRACT:
            if (gBattleMons[battlerId].status2 & STATUS2_INFATUATION) {
              // 1:1 decomp battle_util.c (Mental Herb) — StringCopy(LoveJpn).
              _writeStatusToBuffIBE(
                _gBattleTextBuff1_IBE,
                gBattleMons[battlerId].status1,
                gBattleMons[battlerId].status2,
              );
              gBattleMons[battlerId].status2 &= ~STATUS2_INFATUATION;
              _lastWantedScriptLabel = 'BattleScript_BerryCureChosenStatusEnd2';
              effect = ITEM_EFFECT_OTHER;
            }
            break;
          case HOLD_EFFECT_CURE_STATUS:
            // 1:1 decomp partial: clear all status1 + STATUS2_CONFUSION.
            if ((gBattleMons[battlerId].status1 & STATUS1_ANY)
                || (gBattleMons[battlerId].status2 & STATUS2_CONFUSION)) {
              _writeStatusToBuffIBE(
                _gBattleTextBuff1_IBE,
                gBattleMons[battlerId].status1,
                gBattleMons[battlerId].status2,
              );
              gBattleMons[battlerId].status2 &= ~STATUS2_NIGHTMARE;
              gBattleMons[battlerId].status1 = 0;
              gBattleMons[battlerId].status2 &= ~STATUS2_CONFUSION;
              _lastWantedScriptLabel = 'BattleScript_BerryCureChosenStatusEnd2';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
        }
        // ─── Stat-up berries (= TRY_EAT_STAT_UP_BERRY macro inline) ──────
        const _tryStatUpBerry = (stat: number): boolean => {
          if (gBattleMons[battlerId].hp <= Math.floor(gBattleMons[battlerId].maxHP / battlerHoldEffectParam)
              && !moveTurn
              && gBattleMons[battlerId].statStages[stat] < MAX_STAT_STAGE) {
            // 1:1 decomp battle_util.c:3231 TRY_EAT_STAT_UP_BERRY macro.
            _PREPARE_STAT_BUFFER_IBE(_gBattleTextBuff1_IBE, stat);
            setEffectBattler(battlerId);
            gBattleScripting.statChanger = SET_STATCHANGER(stat, 1, false);
            gBattleScripting.animArg1 = 14 /* STAT_ANIM_PLUS1 */ + stat;
            gBattleScripting.animArg2 = 0;
            _lastWantedScriptLabel = 'BattleScript_BerryStatRaiseEnd2';
            effect = ITEM_STATS_CHANGE;
            return true;
          }
          return false;
        };
        switch (battlerHoldEffect) {
          case HOLD_EFFECT_ATTACK_UP:
            // 1:1 decomp battle_util.c:3412-3424 — special Attack berry version (buff2 STATROSE).
            if (gBattleMons[battlerId].hp <= Math.floor(gBattleMons[battlerId].maxHP / battlerHoldEffectParam)
                && !moveTurn
                && gBattleMons[battlerId].statStages[STAT_ATK] < MAX_STAT_STAGE) {
              _PREPARE_STAT_BUFFER_IBE(_gBattleTextBuff1_IBE, STAT_ATK);
              _PREPARE_STRING_BUFFER_IBE(_gBattleTextBuff2_IBE, STRINGID_STATROSE);
              setEffectBattler(battlerId);
              gBattleScripting.statChanger = SET_STATCHANGER(STAT_ATK, 1, false);
              gBattleScripting.animArg1 = 14 /* STAT_ANIM_PLUS1 */ + STAT_ATK;
              gBattleScripting.animArg2 = 0;
              _lastWantedScriptLabel = 'BattleScript_BerryStatRaiseEnd2';
              effect = ITEM_STATS_CHANGE;
            }
            break;
          case HOLD_EFFECT_DEFENSE_UP:    _tryStatUpBerry(STAT_DEF);   break;
          case HOLD_EFFECT_SPEED_UP:      _tryStatUpBerry(STAT_SPEED); break;
          case HOLD_EFFECT_SP_ATTACK_UP:  _tryStatUpBerry(STAT_SPATK); break;
          case HOLD_EFFECT_SP_DEFENSE_UP: _tryStatUpBerry(STAT_SPDEF); break;
          case HOLD_EFFECT_CRITICAL_UP:
            if (gBattleMons[battlerId].hp <= Math.floor(gBattleMons[battlerId].maxHP / battlerHoldEffectParam)
                && !moveTurn
                && !(gBattleMons[battlerId].status2 & STATUS2_FOCUS_ENERGY)) {
              gBattleMons[battlerId].status2 |= STATUS2_FOCUS_ENERGY;
              _lastWantedScriptLabel = 'BattleScript_BerryFocusEnergyEnd2';
              effect = ITEM_EFFECT_OTHER;
            }
            break;
          case HOLD_EFFECT_RANDOM_STAT_UP:
            // 1:1 decomp battle_util.c:3447-3481: Starf berry.
            if (!moveTurn
                && gBattleMons[battlerId].hp <= Math.floor(gBattleMons[battlerId].maxHP / battlerHoldEffectParam)) {
              let i = 0;
              for (; i < NUM_STATS - 1; i++) {
                if (gBattleMons[battlerId].statStages[STAT_ATK + i] < MAX_STAT_STAGE) break;
              }
              if (i !== NUM_STATS - 1) {
                do {
                  i = Random() % (NUM_STATS - 1);
                } while (gBattleMons[battlerId].statStages[STAT_ATK + i] === MAX_STAT_STAGE);
                _PREPARE_STAT_BUFFER_IBE(_gBattleTextBuff1_IBE, i + 1);
                _gBattleTextBuff2_IBE[0] = _B_BUFF_BEGIN_IBE;
                _gBattleTextBuff2_IBE[1] = _B_BUFF_STRING_IBE;
                _gBattleTextBuff2_IBE[2] = STRINGID_STATSHARPLY & 0xFF;
                _gBattleTextBuff2_IBE[3] = (STRINGID_STATSHARPLY >> 8) & 0xFF;
                _gBattleTextBuff2_IBE[4] = _B_BUFF_STRING_IBE;
                _gBattleTextBuff2_IBE[5] = STRINGID_STATROSE & 0xFF;
                _gBattleTextBuff2_IBE[6] = (STRINGID_STATROSE >> 8) & 0xFF;
                _gBattleTextBuff2_IBE[7] = _B_BUFF_EOS_IBE;
                setEffectBattler(battlerId);
                gBattleScripting.statChanger = SET_STATCHANGER(i + 1, 2, false);
                gBattleScripting.animArg1 = 38 /* STAT_ANIM_PLUS2 */ + (i + 1);
                gBattleScripting.animArg2 = 0;
                _lastWantedScriptLabel = 'BattleScript_BerryStatRaiseEnd2';
                effect = ITEM_STATS_CHANGE;
              }
            }
            break;
        }
      }
      break;
    }

    case ITEMEFFECT_MOVE_END: {
      // 1:1 decomp battle_util.c:3608-3751 — berry cures post-move (iterate battlers).
      for (let bId = 0; bId < gBattlersCount; bId++) {
        const item = gBattleMons[bId].item;
        const heff = item === ITEM_ENIGMA_BERRY ? 0 : GetItemHoldEffect(item);
        setLastUsedItem(item);
        switch (heff) {
          case HOLD_EFFECT_CURE_PAR:
            if (gBattleMons[bId].status1 & STATUS1_PARALYSIS) {
              gBattleMons[bId].status1 &= ~STATUS1_PARALYSIS;
              _lastWantedScriptLabel = 'BattleScript_BerryCureParRet';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_PSN:
            if (gBattleMons[bId].status1 & STATUS1_PSN_ANY) {
              gBattleMons[bId].status1 &= ~(STATUS1_PSN_ANY | STATUS1_TOXIC_COUNTER);
              _lastWantedScriptLabel = 'BattleScript_BerryCurePsnRet';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_BRN:
            if (gBattleMons[bId].status1 & STATUS1_BURN) {
              gBattleMons[bId].status1 &= ~STATUS1_BURN;
              _lastWantedScriptLabel = 'BattleScript_BerryCureBrnRet';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_FRZ:
            if (gBattleMons[bId].status1 & STATUS1_FREEZE) {
              gBattleMons[bId].status1 &= ~STATUS1_FREEZE;
              _lastWantedScriptLabel = 'BattleScript_BerryCureFrzRet';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_SLP:
            if (gBattleMons[bId].status1 & STATUS1_SLEEP) {
              gBattleMons[bId].status1 &= ~STATUS1_SLEEP;
              gBattleMons[bId].status2 &= ~STATUS2_NIGHTMARE;
              _lastWantedScriptLabel = 'BattleScript_BerryCureSlpRet';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_CURE_CONFUSION:
            if (gBattleMons[bId].status2 & STATUS2_CONFUSION) {
              gBattleMons[bId].status2 &= ~STATUS2_CONFUSION;
              _lastWantedScriptLabel = 'BattleScript_BerryCureConfusionRet';
              effect = ITEM_EFFECT_OTHER;
            }
            break;
          case HOLD_EFFECT_CURE_ATTRACT:
            if (gBattleMons[bId].status2 & STATUS2_INFATUATION) {
              // 1:1 decomp battle_util.c:3683 (Mental Herb) — StringCopy LoveJpn.
              _writeStatusToBuffIBE(
                _gBattleTextBuff1_IBE,
                gBattleMons[bId].status1,
                gBattleMons[bId].status2,
              );
              gBattleMons[bId].status2 &= ~STATUS2_INFATUATION;
              gBattleCommunication[5 /* MULTISTRING_CHOOSER */] = 0 /* B_MSG_CURED_PROBLEM */;
              _lastWantedScriptLabel = 'BattleScript_BerryCureChosenStatusRet';
              effect = ITEM_EFFECT_OTHER;
            }
            break;
          case HOLD_EFFECT_CURE_STATUS:
            if ((gBattleMons[bId].status1 & STATUS1_ANY)
                || (gBattleMons[bId].status2 & STATUS2_CONFUSION)) {
              // 1:1 decomp battle_util.c:3691-3713 (Lum Berry) — status name via _writeStatusToBuffIBE.
              _writeStatusToBuffIBE(
                _gBattleTextBuff1_IBE,
                gBattleMons[bId].status1,
                gBattleMons[bId].status2,
              );
              gBattleMons[bId].status1 = 0;
              gBattleMons[bId].status2 &= ~(STATUS2_CONFUSION | STATUS2_NIGHTMARE);
              gBattleCommunication[5] = 0 /* B_MSG_CURED_PROBLEM */;
              _lastWantedScriptLabel = 'BattleScript_BerryCureChosenStatusRet';
              effect = ITEM_STATUS_CHANGE;
            }
            break;
          case HOLD_EFFECT_RESTORE_STATS:
            for (let i = 0; i < NUM_BATTLE_STATS; i++) {
              if (gBattleMons[bId].statStages[i] < DEFAULT_STAT_STAGE) {
                gBattleMons[bId].statStages[i] = DEFAULT_STAT_STAGE;
                effect = ITEM_STATS_CHANGE;
              }
            }
            if (effect !== ITEM_NO_EFFECT) {
              gBattleScripting.battler = bId;
              setPotentialItemEffectBattler(bId);
              setActiveBattler(bId);
              setBattlerAttacker(bId);
              _lastWantedScriptLabel = 'BattleScript_WhiteHerbRet';
            }
            break;
        }
        if (effect !== ITEM_NO_EFFECT) {
          gBattleScripting.battler = bId;
          break;
        }
      }
      break;
    }

    default:
      break;
  }

  return effect;
}

// ════════════════════════════════════════════════════════════════════════════
// AbilityBattleEffects (battle_util.c:2414-3200) — core of the ability checks in
// battle (Soundproof/Absorb/Immunity/Intimidate/Trace/Forecast/Synchronize/
// weather abilities/field sports/Castform morph).
// [mirror merge 2026-06-13, former engine/battle/ability-battle-effects.ts]
// NB: _lastWantedScriptLabel renamed to _lastWantedScriptLabel_ABE (item collision).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `StringCopy(gBattleTextBuff1, gStatusConditionString_XJpn)`.
 *  The decomp keeps the JPN bytes (= "どく" / "ねむり" / etc.); for our
 *  port we write the status name directly as ASCII bytes (lowercase English: poison/sleep/paralysis/burn/ice/confusion/love; consumed
 *  by {B_BUFF1} in the pokeemerald message "... cured its {B_BUFF1} problem!"). */
function _writeStatusToBuff(buf: Uint8Array, status1: number, status2: number): void {
  let s = '';
  if (status1 & (STATUS1_POISON | STATUS1_TOXIC_POISON)) s = 'poison';
  else if (status1 & STATUS1_SLEEP) s = 'sleep';
  else if (status1 & STATUS1_PARALYSIS) s = 'paralysis';
  else if (status1 & STATUS1_BURN) s = 'burn';
  else if (status1 & STATUS1_FREEZE) s = 'ice';
  else if (status2 & STATUS2_CONFUSION) s = 'confusion';
  else if (status2 & STATUS2_INFATUATION) s = 'love';
  for (let i = 0; i < buf.length; i++) buf[i] = 0;
  for (let i = 0; i < s.length && i < buf.length - 1; i++) {
    buf[i] = s.charCodeAt(i) & 0xFF;
  }
  buf[Math.min(s.length, buf.length - 1)] = B_BUFF_EOS;
}

// ─── ABILITYEFFECT_* enum (= 1:1 decomp battle_util.h:12-34) ──────────────

export const ABILITYEFFECT_ON_SWITCHIN = 0;
export const ABILITYEFFECT_ENDTURN = 1;
export const ABILITYEFFECT_MOVES_BLOCK = 2;
export const ABILITYEFFECT_ABSORBING = 3;
export const ABILITYEFFECT_ON_DAMAGE = 4;
export const ABILITYEFFECT_IMMUNITY = 5;
export const ABILITYEFFECT_FORECAST = 6;
export const ABILITYEFFECT_SYNCHRONIZE = 7;
export const ABILITYEFFECT_ATK_SYNCHRONIZE = 8;
export const ABILITYEFFECT_INTIMIDATE1 = 9;
export const ABILITYEFFECT_INTIMIDATE2 = 10;
export const ABILITYEFFECT_TRACE = 11;
export const ABILITYEFFECT_CHECK_OTHER_SIDE = 12;
export const ABILITYEFFECT_CHECK_BATTLER_SIDE = 13;
export const ABILITYEFFECT_FIELD_SPORT = 14;
export const ABILITYEFFECT_CHECK_FIELD_EXCEPT_BATTLER = 15;
export const ABILITYEFFECT_COUNT_OTHER_SIDE = 16;
export const ABILITYEFFECT_COUNT_BATTLER_SIDE = 17;
export const ABILITYEFFECT_COUNT_ON_FIELD = 18;
export const ABILITYEFFECT_CHECK_ON_FIELD = 19;
export const ABILITYEFFECT_MUD_SPORT = 253;
export const ABILITYEFFECT_WATER_SPORT = 254;
export const ABILITYEFFECT_SWITCH_IN_WEATHER = 255;

// ─── CASTFORM_* enum (constants/battle.h) ────────────────────────────────
// SPECIES_CASTFORM imported from decomp-data (= strict 1:1, not hardcoded).

// CASTFORM_NORMAL/FIRE/WATER/ICE = constants/battle.h enum (= 0..3). Not
// extracted into decomp-data — local hardcodes justified as strict 1:1.
const CASTFORM_NORMAL = 0;
const CASTFORM_FIRE = 1;
const CASTFORM_WATER = 2;
const CASTFORM_ICE = 3;

/** 1:1 decomp `CastformDataTypeChange(battler)` (battle_util.c:2379-2412).
 *  Castform morph by weather + ABILITY_FORECAST. Returns formId+1 if
 *  change, 0 if no change. Exported for reuse by cmd-niveau-25. */
export function _castformDataTypeChange(battler: number): number {
  let formChange = 0;
  if (gBattleMons[battler].species !== SPECIES_CASTFORM
      || gBattleMons[battler].ability !== ABILITY_FORECAST
      || gBattleMons[battler].hp === 0) {
    return 0;
  }
  const isNormalType = IS_BATTLER_OF_TYPE(battler, TYPE_NORMAL);
  const isFireType = IS_BATTLER_OF_TYPE(battler, TYPE_FIRE);
  const isWaterType = IS_BATTLER_OF_TYPE(battler, TYPE_WATER);
  const isIceType = IS_BATTLER_OF_TYPE(battler, TYPE_ICE);

  if (!WEATHER_HAS_EFFECT() && !isNormalType) {
    gBattleMons[battler].type1 = TYPE_NORMAL;
    gBattleMons[battler].type2 = 0;
    return CASTFORM_NORMAL + 1;
  }
  if (!WEATHER_HAS_EFFECT()) return 0;

  if (!(gBattleWeather & (B_WEATHER_RAIN | B_WEATHER_SUN | B_WEATHER_HAIL)) && !isNormalType) {
    gBattleMons[battler].type1 = 0; gBattleMons[battler].type2 = 0;
    formChange = CASTFORM_NORMAL + 1;
  }
  if ((gBattleWeather & B_WEATHER_SUN) && !isFireType) {
    gBattleMons[battler].type1 = TYPE_FIRE; gBattleMons[battler].type2 = TYPE_FIRE;
    formChange = CASTFORM_FIRE + 1;
  }
  if ((gBattleWeather & B_WEATHER_RAIN) && !isWaterType) {
    gBattleMons[battler].type1 = TYPE_WATER; gBattleMons[battler].type2 = TYPE_WATER;
    formChange = CASTFORM_WATER + 1;
  }
  if ((gBattleWeather & B_WEATHER_HAIL) && !isIceType) {
    // 1:1 decomp battle_util.c:2407-2410: SET_BATTLER_TYPE(battler, TYPE_ICE)
    // = type1 = type2 = TYPE_ICE.
    // AUDIT BUG FIX: was type2 = 4 (= TYPE_FIGHTING) instead of TYPE_ICE.
    gBattleMons[battler].type1 = TYPE_ICE; gBattleMons[battler].type2 = TYPE_ICE;
    formChange = CASTFORM_ICE + 1;
  }
  return formChange;
}

// ─── sSoundMovesTable (battle_util.c:688) ────────────────────────────────

/** 1:1 decomp `sSoundMovesTable[]`. List of the "sound" moves blocked by
 *  Soundproof. Ends with SOUND_MOVES_END (= 0xFFFF). */
const SOUND_MOVES_END = 0xFFFF;
const sSoundMovesTable: number[] = [
  45  /* MOVE_GROWL */,   // AUDIT BUG FIX (final): was 44 (= MOVE_BITE !) → 45 (MOVE_GROWL).
  46  /* MOVE_ROAR */,
  47  /* MOVE_SING */,
  48  /* MOVE_SUPERSONIC */,
  103 /* MOVE_SCREECH */,
  173 /* MOVE_SNORE */,
  253 /* MOVE_UPROAR */,
  319 /* MOVE_METAL_SOUND */,
  320 /* MOVE_GRASS_WHISTLE */,
  304 /* MOVE_HYPER_VOICE */,
  SOUND_MOVES_END,
];

// ─── Helpers ────────────────────────────────────────────────────────────────

/** 1:1 decomp `GET_MOVE_TYPE(move, moveType)` macro. */
function _getMoveType(move: number): number {
  return getBattleMove(move).type;
}

// 1:1 decomp `RecordAbilityBattle` — wired via util.ts (= AI tracking).
function _recordAbilityBattle(battler: number, ability: number): void {
  _recordAbilityBattleFullABE(battler, ability);
}

// ─── Overworld WEATHER_* (constants/weather.h) — 1:1 decomp ─────────────────
// strict 1:1 A8 audit: imported from decomp-data instead of hardcoded.

import { GetCurrentWeather as _GetCurrentWeatherOW } from './field_weather';

/** 1:1 decomp `GetCurrentWeather(void)` (field_weather.c:1032) = `gWeatherPtr->currWeather`.
 *  AUDIT FIX: the former stub returned WEATHER_NONE → battles NEVER inherited
 *  the overworld weather (desert Route 111 = sandstorm, Route 119/120/123 = permanent
 *  rain). The overworld weather system does drive `currWeather` (field_weather.ts:413/
 *  420/445), so we bridge to the real function. No cycle: field_weather imports
 *  nothing from battle_util/battle_main. */
function _getCurrentWeather(): number {
  return _GetCurrentWeatherOW();
}

/** 1:1 decomp `RESOURCE_FLAG_FLASH_FIRE` (battle.h:68). */
const RESOURCE_FLAG_FLASH_FIRE = 1 << 0;

// B_MSG_* indices.
const B_MSG_FLASH_FIRE_BOOST = 0;
const B_MSG_FLASH_FIRE_NO_BOOST = 1;
const MULTISTRING_CHOOSER_IDX = 5;

// ─── Main fn ────────────────────────────────────────────────────────────────

/** 1:1 decomp `AbilityBattleEffects(u8 caseID, u8 battler, u8 ability,
 *  u8 special, u16 moveArg)`. Returns effect (0 = nothing, >0 = effect happened). */
export function AbilityBattleEffects(
  caseID: number,
  battlerArg: number,
  ability: number,
  special: number,
  moveArg: number,
): number {
  let effect = 0;
  let battler = battlerArg;

  if (gBattleTypeFlags & BATTLE_TYPE_SAFARI) return 0;

  if (special) {
    setLastUsedAbility(special);
  } else {
    setLastUsedAbility(gBattleMons[battler].ability);
  }

  const move = moveArg !== 0 ? moveArg : gCurrentMove;
  const moveType = _getMoveType(move);

  switch (caseID) {
    case ABILITYEFFECT_ON_SWITCHIN: {
      // 1:1 decomp battle_util.c:2468-2583.
      if (gBattlerAttacker >= gBattlersCount) {
        setBattlerAttacker(battler);
      }
      switch (gLastUsedAbility) {
        case ABILITYEFFECT_SWITCH_IN_WEATHER:
          // 1:1 decomp battle_util.c:2473-2514.
          // BATTLE_TYPE_RECORDED = 1 << 24 — recorded battle replay, on skip
          // overworld weather propagation. Our port: no recorded battle.
          if (!(gBattleTypeFlags & (1 << 24) /* BATTLE_TYPE_RECORDED */)) {
            const overworldWeather = _getCurrentWeather();
            switch (overworldWeather) {
              case WEATHER_RAIN:
              case WEATHER_RAIN_THUNDERSTORM:
              case WEATHER_DOWNPOUR:
                if (!(gBattleWeather & B_WEATHER_RAIN)) {
                  setBattleWeather(B_WEATHER_RAIN_TEMPORARY | B_WEATHER_RAIN_PERMANENT);
                  // 1:1 decomp battle_anim.h:367: B_ANIM_RAIN_CONTINUES = 10.
                  // AUDIT BUG FIX: was 9 → 10.
                  gBattleScripting.animArg1 = 10;
                  gBattleScripting.battler = battler;
                  effect++;
                }
                break;
              case WEATHER_SANDSTORM:
                if (!(gBattleWeather & B_WEATHER_SANDSTORM)) {
                  setBattleWeather(B_WEATHER_SANDSTORM);
                  // 1:1 decomp battle_anim.h:369: B_ANIM_SANDSTORM_CONTINUES = 12.
                  // AUDIT BUG FIX: was 11 → 12.
                  gBattleScripting.animArg1 = 12 /* B_ANIM_SANDSTORM_CONTINUES */;
                  gBattleScripting.battler = battler;
                  effect++;
                }
                break;
              case WEATHER_DROUGHT:
                if (!(gBattleWeather & B_WEATHER_SUN)) {
                  setBattleWeather(B_WEATHER_SUN);
                  // 1:1 decomp battle_anim.h:368: B_ANIM_SUN_CONTINUES = 11.
                  // AUDIT BUG FIX: was 12 → 11.
                  gBattleScripting.animArg1 = 11 /* B_ANIM_SUN_CONTINUES */;
                  gBattleScripting.battler = battler;
                  effect++;
                }
                break;
            }
          }
          if (effect !== 0) {
            gBattleCommunication[5 /* MULTISTRING_CHOOSER */] = _getCurrentWeather();
            _lastWantedScriptLabel_ABE = 'BattleScript_OverworldWeatherStarts';
          }
          break;
        case ABILITY_DRIZZLE:
          if (!(gBattleWeather & B_WEATHER_RAIN_PERMANENT)) {
            setBattleWeather(B_WEATHER_RAIN_PERMANENT | B_WEATHER_RAIN_TEMPORARY);
            _lastWantedScriptLabel_ABE = 'BattleScript_DrizzleActivates';
            gBattleScripting.battler = battler;
            effect++;
          }
          break;
        case ABILITY_SAND_STREAM:
          if (!(gBattleWeather & B_WEATHER_SANDSTORM_PERMANENT)) {
            setBattleWeather(B_WEATHER_SANDSTORM);
            _lastWantedScriptLabel_ABE = 'BattleScript_SandstreamActivates';
            gBattleScripting.battler = battler;
            effect++;
          }
          break;
        case ABILITY_DROUGHT:
          if (!(gBattleWeather & B_WEATHER_SUN_PERMANENT)) {
            setBattleWeather(B_WEATHER_SUN);
            _lastWantedScriptLabel_ABE = 'BattleScript_DroughtActivates';
            gBattleScripting.battler = battler;
            effect++;
          }
          break;
        case ABILITY_INTIMIDATE:
          if (!gSpecialStatuses[battler].intimidatedMon) {
            gStatuses3[battler] |= STATUS3_INTIMIDATE_POKES;
            gSpecialStatuses[battler].intimidatedMon = 1;
          }
          break;
        case ABILITY_FORECAST: {
          // 1:1 decomp battle_util.c:2549-2557.
          const eff = _castformDataTypeChange(battler);
          if (eff !== 0) {
            _lastWantedScriptLabel_ABE = 'BattleScript_CastformChange';
            gBattleScripting.battler = battler;
            gBattleStruct.formToChangeInto = eff - 1;
            effect++;
          }
          break;
        }
        case ABILITY_TRACE:
          if (!gSpecialStatuses[battler].traced) {
            gStatuses3[battler] |= STATUS3_TRACE;
            gSpecialStatuses[battler].traced = 1;
          }
          break;
        case ABILITY_CLOUD_NINE:
        case ABILITY_AIR_LOCK: {
          // 1:1 decomp battle_util.c:2565-2580.
          // Cloud Nine / Air Lock removes weather effects → all Castform
          // revert. The first Castform found triggers the script.
          for (let target1 = 0; target1 < gBattlersCount; target1++) {
            const eff = _castformDataTypeChange(target1);
            if (eff !== 0) {
              _lastWantedScriptLabel_ABE = 'BattleScript_CastformChange';
              gBattleScripting.battler = target1;
              gBattleStruct.formToChangeInto = eff - 1;
              effect++;
              break;
            }
          }
          break;
        }
      }
      break;
    }

    case ABILITYEFFECT_ENDTURN: {
      // 1:1 decomp battle_util.c:2584-2641.
      if (gBattleMons[battler].hp !== 0) {
        setBattlerAttacker(battler);
        switch (gLastUsedAbility) {
          case ABILITY_RAIN_DISH:
            if (WEATHER_HAS_EFFECT() && (gBattleWeather & B_WEATHER_RAIN)
                && gBattleMons[battler].maxHP > gBattleMons[battler].hp) {
              _lastWantedScriptLabel_ABE = 'BattleScript_RainDishActivates';
              let dmg = Math.floor(gBattleMons[battler].maxHP / 16);
              if (dmg === 0) dmg = 1;
              setBattleMoveDamage(-dmg);
              effect++;
            }
            break;
          case ABILITY_SHED_SKIN:
            if ((gBattleMons[battler].status1 & STATUS1_ANY) && (Random() % 3) === 0) {
              // 1:1 decomp battle_util.c:2606-2615 — StringCopy status name
              // into buff1 BEFORE clearing the status, for {B_BUFF1} in the message.
              _writeStatusToBuff(
                _gBattleTextBuff1_ABE,
                gBattleMons[battler].status1,
                gBattleMons[battler].status2,
              );
              gBattleMons[battler].status1 = 0;
              gBattleMons[battler].status2 &= ~STATUS2_NIGHTMARE;
              gBattleScripting.battler = battler;
              // gActiveBattler = battler (= caller side).
              _lastWantedScriptLabel_ABE = 'BattleScript_ShedSkinActivates';
              effect++;
            }
            break;
          case ABILITY_SPEED_BOOST:
            if (gBattleMons[battler].statStages[STAT_SPEED] < MAX_STAT_STAGE
                && gDisableStructs[battler].isFirstTurn !== 2) {
              gBattleMons[battler].statStages[STAT_SPEED]++;
              gBattleScripting.animArg1 = 14 /* STAT_ANIM_PLUS1 */ + STAT_SPEED;
              gBattleScripting.animArg2 = 0;
              _lastWantedScriptLabel_ABE = 'BattleScript_SpeedBoostActivates';
              gBattleScripting.battler = battler;
              effect++;
            }
            break;
          case ABILITY_TRUANT:
            gDisableStructs[gBattlerAttacker].truantCounter ^= 1;
            break;
        }
      }
      break;
    }

    case ABILITYEFFECT_MOVES_BLOCK: {
      // 1:1 decomp Soundproof block (battle_util.c:2642-2658).
      if (gLastUsedAbility === ABILITY_SOUNDPROOF) {
        let i = 0;
        for (; sSoundMovesTable[i] !== SOUND_MOVES_END; i++) {
          if (sSoundMovesTable[i] === move) break;
        }
        if (sSoundMovesTable[i] !== SOUND_MOVES_END) {
          if (gBattleMons[gBattlerAttacker].status2 & STATUS2_MULTIPLETURNS) {
            setHitMarker(gHitMarker | HITMARKER_NO_PPDEDUCT);
          }
          // 1:1: gBattlescriptCurrInstr = BattleScript_SoundproofProtected.
          // The caller reuses gLastUsedAbility / effect to apply it.
          // Our return: effect = 1. The caller will set the ptr.
          const _off = getBattleScriptOffset('BattleScript_SoundproofProtected');
          // The caller must consume the return effect=1 and set scriptPtr.
          // For compat with other call sites that directly set scriptPtr
          // here, we store the wanted label in a shared variable.
          _lastWantedScriptLabel_ABE = 'BattleScript_SoundproofProtected';
          void _off;
          effect = 1;
        }
      }
      break;
    }

    case ABILITYEFFECT_ABSORBING: {
      // 1:1 decomp Volt/Water Absorb + Flash Fire (battle_util.c:2659-2731).
      if (move) {
        switch (gLastUsedAbility) {
          case ABILITY_VOLT_ABSORB:
            if (moveType === TYPE_ELECTRIC && getBattleMove(move).power !== 0) {
              _lastWantedScriptLabel_ABE = gProtectStructs[gBattlerAttacker].notFirstStrike
                ? 'BattleScript_MoveHPDrain'
                : 'BattleScript_MoveHPDrain_PPLoss';
              effect = 1;
            }
            break;
          case ABILITY_WATER_ABSORB:
            if (moveType === TYPE_WATER && getBattleMove(move).power !== 0) {
              _lastWantedScriptLabel_ABE = gProtectStructs[gBattlerAttacker].notFirstStrike
                ? 'BattleScript_MoveHPDrain'
                : 'BattleScript_MoveHPDrain_PPLoss';
              effect = 1;
            }
            break;
          case ABILITY_FLASH_FIRE:
            if (moveType === TYPE_FIRE && !(gBattleMons[battler].status1 & STATUS1_FREEZE)) {
              if (!(gBattleResourcesFlags[battler] & RESOURCE_FLAG_FLASH_FIRE)) {
                gBattleCommunication[MULTISTRING_CHOOSER_IDX] = B_MSG_FLASH_FIRE_BOOST;
                _lastWantedScriptLabel_ABE = gProtectStructs[gBattlerAttacker].notFirstStrike
                  ? 'BattleScript_FlashFireBoost'
                  : 'BattleScript_FlashFireBoost_PPLoss';
                gBattleResourcesFlags[battler] |= RESOURCE_FLAG_FLASH_FIRE;
                effect = 2;
              } else {
                gBattleCommunication[MULTISTRING_CHOOSER_IDX] = B_MSG_FLASH_FIRE_NO_BOOST;
                _lastWantedScriptLabel_ABE = gProtectStructs[gBattlerAttacker].notFirstStrike
                  ? 'BattleScript_FlashFireBoost'
                  : 'BattleScript_FlashFireBoost_PPLoss';
                effect = 2;
              }
            }
            break;
        }
        // 1:1: effect = 1 (= absorb) → HP heal MaxHP/4, except maxHP == hp.
        if (effect === 1) {
          if (gBattleMons[battler].maxHP === gBattleMons[battler].hp) {
            _lastWantedScriptLabel_ABE = gProtectStructs[gBattlerAttacker].notFirstStrike
              ? 'BattleScript_MonMadeMoveUseless'
              : 'BattleScript_MonMadeMoveUseless_PPLoss';
          } else {
            let dmg = Math.floor(gBattleMons[battler].maxHP / 4);
            if (dmg === 0) dmg = 1;
            setBattleMoveDamage(-dmg);
          }
        }
      }
      break;
    }

    case ABILITYEFFECT_IMMUNITY: {
      // 1:1 decomp battle_util.c:2856-2937.
      for (battler = 0; battler < gBattlersCount; battler++) {
        let localEffect = 0;
        switch (gBattleMons[battler].ability) {
          case ABILITY_IMMUNITY:
            if (gBattleMons[battler].status1 & (STATUS1_POISON | STATUS1_TOXIC_POISON)) {
              localEffect = 1;
            }
            break;
          case ABILITY_OWN_TEMPO:
            if (gBattleMons[battler].status2 & STATUS2_CONFUSION) {
              localEffect = 2;
            }
            break;
          case ABILITY_LIMBER:
            if (gBattleMons[battler].status1 & STATUS1_PARALYSIS) {
              localEffect = 1;
            }
            break;
          case ABILITY_INSOMNIA:
          case ABILITY_VITAL_SPIRIT:
            if (gBattleMons[battler].status1 & STATUS1_SLEEP) {
              gBattleMons[battler].status2 &= ~STATUS2_NIGHTMARE;
              localEffect = 1;
            }
            break;
          case ABILITY_WATER_VEIL:
            if (gBattleMons[battler].status1 & STATUS1_BURN) {
              localEffect = 1;
            }
            break;
          case ABILITY_MAGMA_ARMOR:
            if (gBattleMons[battler].status1 & STATUS1_FREEZE) {
              localEffect = 1;
            }
            break;
          case ABILITY_OBLIVIOUS:
            if (gBattleMons[battler].status2 & STATUS2_INFATUATION) {
              localEffect = 3;
            }
            break;
        }
        if (localEffect !== 0) {
          // 1:1 decomp battle_util.c:2864-2908 — StringCopy status name BEFORE
          // clear, for {B_BUFF1} in the pokeemerald message (sText_PkmnsXCuredYProblem: "... cured its {B_BUFF1} problem!").
          _writeStatusToBuff(
            _gBattleTextBuff1_ABE,
            gBattleMons[battler].status1,
            gBattleMons[battler].status2,
          );
          switch (localEffect) {
            case 1:
              gBattleMons[battler].status1 = 0;
              break;
            case 2:
              gBattleMons[battler].status2 &= ~STATUS2_CONFUSION;
              break;
            case 3:
              gBattleMons[battler].status2 &= ~STATUS2_INFATUATION;
              break;
          }
          _lastWantedScriptLabel_ABE = 'BattleScript_AbilityCuredStatus';
          gBattleScripting.battler = battler;
          // gActiveBattler = battler; (= caller side)
          void gActiveBattler;
          return localEffect;
        }
      }
      break;
    }

    case ABILITYEFFECT_CHECK_ON_FIELD: {
      // 1:1 decomp battle_util.c:3123-3132.
      for (let i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].ability === ability && gBattleMons[i].hp !== 0) {
          setLastUsedAbility(ability);
          effect = i + 1;
        }
      }
      break;
    }

    case ABILITYEFFECT_CHECK_FIELD_EXCEPT_BATTLER: {
      // 1:1 decomp battle_util.c:3133-3142.
      for (let i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].ability === ability && i !== battler) {
          setLastUsedAbility(ability);
          effect = i + 1;
        }
      }
      break;
    }

    case ABILITYEFFECT_CHECK_BATTLER_SIDE: {
      const side = GET_BATTLER_SIDE(battler);
      for (let i = 0; i < gBattlersCount; i++) {
        if (GET_BATTLER_SIDE(i) === side && gBattleMons[i].ability === ability) {
          setLastUsedAbility(ability);
          effect = i + 1;
        }
      }
      break;
    }

    case ABILITYEFFECT_CHECK_OTHER_SIDE: {
      const side = GET_BATTLER_SIDE(battler);
      for (let i = 0; i < gBattlersCount; i++) {
        if (GET_BATTLER_SIDE(i) !== side && gBattleMons[i].ability === ability) {
          setLastUsedAbility(ability);
          effect = i + 1;
        }
      }
      break;
    }

    case ABILITYEFFECT_COUNT_OTHER_SIDE: {
      const side = GET_BATTLER_SIDE(battler);
      for (let i = 0; i < gBattlersCount; i++) {
        if (GET_BATTLER_SIDE(i) !== side && gBattleMons[i].ability === ability) {
          effect++;
        }
      }
      break;
    }

    case ABILITYEFFECT_COUNT_BATTLER_SIDE: {
      const side = GET_BATTLER_SIDE(battler);
      for (let i = 0; i < gBattlersCount; i++) {
        if (GET_BATTLER_SIDE(i) === side && gBattleMons[i].ability === ability) {
          effect++;
        }
      }
      break;
    }

    case ABILITYEFFECT_COUNT_ON_FIELD: {
      for (let i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].ability === ability && i !== battler) {
          effect++;
        }
      }
      break;
    }

    case ABILITYEFFECT_ON_DAMAGE: {
      // 1:1 decomp battle_util.c:2732-2855 (Contact abilities + Color Change).
      // Inline helpers for TARGET_TURN_DAMAGED + FLAG_MAKES_CONTACT check.
      const targetTurnDamaged = (gSpecialStatuses[gBattlerTarget].physicalDmg !== 0
        || gSpecialStatuses[gBattlerTarget].specialDmg !== 0);
      const makesContact = (getBattleMove(move).flags & FLAG_MAKES_CONTACT) !== 0;
      const noEffect = (gMoveResultFlags & MOVE_RESULT_NO_EFFECT) !== 0;
      const attackerAlive = gBattleMons[gBattlerAttacker].hp !== 0;
      const notConfusionSelfDmg = !gProtectStructs[gBattlerAttacker].confusionSelfDmg;

      switch (gLastUsedAbility) {
        case ABILITY_COLOR_CHANGE:
          if (!noEffect && move !== MOVE_STRUGGLE
              && getBattleMove(move).power !== 0
              && targetTurnDamaged
              && !IS_BATTLER_OF_TYPE(battler, moveType)
              && gBattleMons[battler].hp !== 0) {
            // SET_BATTLER_TYPE(battler, moveType) — both types set to moveType.
            gBattleMons[battler].type1 = moveType;
            gBattleMons[battler].type2 = moveType;
            // 1:1 decomp battle_util.c:2744.
            PREPARE_TYPE_BUFFER(_gBattleTextBuff1_ABE, moveType);
            _lastWantedScriptLabel_ABE = 'BattleScript_ColorChangeActivates';
            effect++;
          }
          break;
        case ABILITY_ROUGH_SKIN:
          if (!noEffect && attackerAlive && notConfusionSelfDmg
              && targetTurnDamaged && makesContact) {
            let dmg = Math.floor(gBattleMons[gBattlerAttacker].maxHP / 16);
            if (dmg === 0) dmg = 1;
            setBattleMoveDamage(dmg);
            _lastWantedScriptLabel_ABE = 'BattleScript_RoughSkinActivates';
            effect++;
          }
          break;
        case ABILITY_EFFECT_SPORE:
          if (!noEffect && attackerAlive && notConfusionSelfDmg
              && targetTurnDamaged && makesContact
              && (Random() % 10) === 0) {
            // 1:1 decomp: pick Sleep/Poison/Burn at random, swap Burn → Paralysis.
            let r: number;
            do { r = Random() & 3; } while (r === 0);
            if (r === MOVE_EFFECT_BURN) r += (MOVE_EFFECT_PARALYSIS - MOVE_EFFECT_BURN);
            gBattleCommunication[MOVE_EFFECT_BYTE] = r | MOVE_EFFECT_AFFECTS_USER;
            _lastWantedScriptLabel_ABE = 'BattleScript_ApplySecondaryEffect';
            setHitMarker(gHitMarker | HITMARKER_STATUS_ABILITY_EFFECT);
            effect++;
          }
          break;
        case ABILITY_POISON_POINT:
          if (!noEffect && attackerAlive && notConfusionSelfDmg
              && targetTurnDamaged && makesContact
              && (Random() % 3) === 0) {
            gBattleCommunication[MOVE_EFFECT_BYTE] = MOVE_EFFECT_AFFECTS_USER | MOVE_EFFECT_POISON;
            _lastWantedScriptLabel_ABE = 'BattleScript_ApplySecondaryEffect';
            setHitMarker(gHitMarker | HITMARKER_STATUS_ABILITY_EFFECT);
            effect++;
          }
          break;
        case ABILITY_STATIC:
          if (!noEffect && attackerAlive && notConfusionSelfDmg
              && targetTurnDamaged && makesContact
              && (Random() % 3) === 0) {
            gBattleCommunication[MOVE_EFFECT_BYTE] = MOVE_EFFECT_AFFECTS_USER | MOVE_EFFECT_PARALYSIS;
            _lastWantedScriptLabel_ABE = 'BattleScript_ApplySecondaryEffect';
            setHitMarker(gHitMarker | HITMARKER_STATUS_ABILITY_EFFECT);
            effect++;
          }
          break;
        case ABILITY_FLAME_BODY:
          if (!noEffect && attackerAlive && notConfusionSelfDmg
              && makesContact && targetTurnDamaged
              && (Random() % 3) === 0) {
            gBattleCommunication[MOVE_EFFECT_BYTE] = MOVE_EFFECT_AFFECTS_USER | MOVE_EFFECT_BURN;
            _lastWantedScriptLabel_ABE = 'BattleScript_ApplySecondaryEffect';
            setHitMarker(gHitMarker | HITMARKER_STATUS_ABILITY_EFFECT);
            effect++;
          }
          break;
        case ABILITY_CUTE_CHARM: {
          // 1:1 decomp battle_util.c:2834-2853: GetGenderFromSpeciesAndPersonality
          // called directly with the numeric species (no enum round-trip).
          const atkGender = GetGenderFromSpeciesAndPersonality(
            gBattleMons[gBattlerAttacker].species,
            gBattleMons[gBattlerAttacker].personality,
          );
          const tgtGender = GetGenderFromSpeciesAndPersonality(
            gBattleMons[gBattlerTarget].species,
            gBattleMons[gBattlerTarget].personality,
          );
          if (!noEffect && attackerAlive && notConfusionSelfDmg && makesContact
              && targetTurnDamaged && gBattleMons[gBattlerTarget].hp !== 0
              && (Random() % 3) === 0
              && gBattleMons[gBattlerAttacker].ability !== ABILITY_OBLIVIOUS
              && atkGender !== tgtGender
              && !(gBattleMons[gBattlerAttacker].status2 & STATUS2_INFATUATION)
              && atkGender !== MON_GENDERLESS
              && tgtGender !== MON_GENDERLESS) {
            gBattleMons[gBattlerAttacker].status2 |= STATUS2_INFATUATED_WITH(gBattlerTarget);
            _lastWantedScriptLabel_ABE = 'BattleScript_CuteCharmActivates';
            effect++;
          }
          break;
        }
      }
      break;
    }

    case ABILITYEFFECT_INTIMIDATE1: {
      // 1:1 decomp battle_util.c:2986-2999.
      for (let i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].ability === ABILITY_INTIMIDATE
            && (gStatuses3[i] & STATUS3_INTIMIDATE_POKES)) {
          setLastUsedAbility(ABILITY_INTIMIDATE);
          gStatuses3[i] &= ~STATUS3_INTIMIDATE_POKES;
          _lastWantedScriptLabel_ABE = 'BattleScript_IntimidateActivatesEnd3';
          gBattleStruct.intimidateBattler = i;
          effect++;
          break;
        }
      }
      break;
    }

    case ABILITYEFFECT_INTIMIDATE2: {
      // 1:1 decomp battle_util.c:3057-3070.
      for (let i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].ability === ABILITY_INTIMIDATE
            && (gStatuses3[i] & STATUS3_INTIMIDATE_POKES)) {
          setLastUsedAbility(ABILITY_INTIMIDATE);
          gStatuses3[i] &= ~STATUS3_INTIMIDATE_POKES;
          _lastWantedScriptLabel_ABE = 'BattleScript_IntimidateActivates';
          gBattleStruct.intimidateBattler = i;
          effect++;
        }
      }
      break;
    }

    case ABILITYEFFECT_FIELD_SPORT: {
      // 1:1 decomp battle_util.c:3094-3122.
      switch (gLastUsedAbility) {
        case ABILITYEFFECT_MUD_SPORT:
          for (let i = 0; i < gBattlersCount; i++) {
            if (gStatuses3[i] & STATUS3_MUDSPORT) effect = i + 1;
          }
          break;
        case ABILITYEFFECT_WATER_SPORT:
          for (let i = 0; i < gBattlersCount; i++) {
            if (gStatuses3[i] & STATUS3_WATERSPORT) effect = i + 1;
          }
          break;
        default:
          for (let i = 0; i < gBattlersCount; i++) {
            if (gBattleMons[i].ability === ability) {
              setLastUsedAbility(ability);
              effect = i + 1;
            }
          }
          break;
      }
      break;
    }

    case ABILITYEFFECT_SYNCHRONIZE: {
      // 1:1 decomp battle_util.c:2954-2968.
      if (gLastUsedAbility === ABILITY_SYNCHRONIZE
          && (gHitMarker & HITMARKER_SYNCHRONIZE_EFFECT)) {
        setHitMarker(gHitMarker & ~HITMARKER_SYNCHRONIZE_EFFECT);
        let smeff = gBattleStruct.synchronizeMoveEffect & ~(MOVE_EFFECT_AFFECTS_USER | MOVE_EFFECT_CERTAIN);
        if (smeff === MOVE_EFFECT_TOXIC) smeff = MOVE_EFFECT_POISON;
        gBattleStruct.synchronizeMoveEffect = smeff;
        gBattleCommunication[MOVE_EFFECT_BYTE] = smeff + MOVE_EFFECT_AFFECTS_USER;
        gBattleScripting.battler = gBattlerTarget;
        _lastWantedScriptLabel_ABE = 'BattleScript_SynchronizeActivates';
        setHitMarker(gHitMarker | HITMARKER_STATUS_ABILITY_EFFECT);
        effect++;
      }
      break;
    }

    case ABILITYEFFECT_TRACE: {
      // 1:1 decomp battle_util.c:3000-3055.
      for (let i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].ability === ABILITY_TRACE && (gStatuses3[i] & STATUS3_TRACE)) {
          const side = BATTLE_OPPOSITE(GetBattlerPosition(i)) & BIT_SIDE;
          const target1 = GetBattlerAtPosition(side);
          const target2 = GetBattlerAtPosition(side + BIT_FLANK);
          if (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) {
            if (gBattleMons[target1].ability !== 0 && gBattleMons[target1].hp !== 0
                && gBattleMons[target2].ability !== 0 && gBattleMons[target2].hp !== 0) {
              const pick = GetBattlerAtPosition(((Random() & 1) * 2) | side);
              setActiveBattler(pick);
              gBattleMons[i].ability = gBattleMons[pick].ability;
              setLastUsedAbility(gBattleMons[pick].ability);
              effect++;
            } else if (gBattleMons[target1].ability !== 0 && gBattleMons[target1].hp !== 0) {
              setActiveBattler(target1);
              gBattleMons[i].ability = gBattleMons[target1].ability;
              setLastUsedAbility(gBattleMons[target1].ability);
              effect++;
            } else if (gBattleMons[target2].ability !== 0 && gBattleMons[target2].hp !== 0) {
              setActiveBattler(target2);
              gBattleMons[i].ability = gBattleMons[target2].ability;
              setLastUsedAbility(gBattleMons[target2].ability);
              effect++;
            }
          } else {
            setActiveBattler(target1);
            if (gBattleMons[target1].ability && gBattleMons[target1].hp) {
              gBattleMons[i].ability = gBattleMons[target1].ability;
              setLastUsedAbility(gBattleMons[target1].ability);
              effect++;
            }
          }
          if (effect !== 0) {
            _lastWantedScriptLabel_ABE = 'BattleScript_TraceActivates';
            gStatuses3[i] &= ~STATUS3_TRACE;
            gBattleScripting.battler = i;
            // 1:1 decomp battle_util.c (ABILITYEFFECT_TRACE).
            PREPARE_MON_NICK_WITH_PREFIX_BUFFER(_gBattleTextBuff1_ABE, gActiveBattler, _gBattlerPartyIndexes_ABE[gActiveBattler]);
            PREPARE_ABILITY_BUFFER(_gBattleTextBuff2_ABE, gLastUsedAbility);
            break;
          }
        }
      }
      break;
    }

    case ABILITYEFFECT_ATK_SYNCHRONIZE: {
      // 1:1 decomp battle_util.c:2970-2984.
      if (gLastUsedAbility === ABILITY_SYNCHRONIZE
          && (gHitMarker & HITMARKER_SYNCHRONIZE_EFFECT)) {
        setHitMarker(gHitMarker & ~HITMARKER_SYNCHRONIZE_EFFECT);
        let smeff = gBattleStruct.synchronizeMoveEffect & ~(MOVE_EFFECT_AFFECTS_USER | MOVE_EFFECT_CERTAIN);
        if (smeff === MOVE_EFFECT_TOXIC) smeff = MOVE_EFFECT_POISON;
        gBattleStruct.synchronizeMoveEffect = smeff;
        gBattleCommunication[MOVE_EFFECT_BYTE] = smeff;
        gBattleScripting.battler = gBattlerAttacker;
        _lastWantedScriptLabel_ABE = 'BattleScript_SynchronizeActivates';
        setHitMarker(gHitMarker | HITMARKER_STATUS_ABILITY_EFFECT);
        effect++;
      }
      break;
    }

    case ABILITYEFFECT_FORECAST: {
      // 1:1 decomp battle_util.c:2938-2953.
      for (let i = 0; i < gBattlersCount; i++) {
        if (gBattleMons[i].ability === ABILITY_FORECAST) {
          const eff = _castformDataTypeChange(i);
          if (eff !== 0) {
            _lastWantedScriptLabel_ABE = 'BattleScript_CastformChange';
            gBattleScripting.battler = i;
            gBattleStruct.formToChangeInto = eff - 1;
            return eff;
          }
        }
      }
      break;
    }

    default:
      break;
  }

  // Silence unused warnings.
  void gBattlerAttacker; void gBattlerTarget; void gBattleMoveDamage;

  return effect;
}

/** The script label that AbilityBattleEffects wants to jump to. The caller must
 *  read it and set ctx.scriptPtr. Reset to null at the start of each call.
 *
 *  Note: not ideal vs the decomp, which mutates gBattlescriptCurrInstr directly;
 *  here we delegate to the caller to stay compatible with our dispatch
 *  loop. */
let _lastWantedScriptLabel_ABE: string | null = null;

/** Gets and resets the wanted label (= used by the caller after AbilityBattleEffects). */
export function consumeAbilityWantedScript(): string | null {
  const v = _lastWantedScriptLabel_ABE;
  _lastWantedScriptLabel_ABE = null;
  return v;
}

// Exposes AbilityBattleEffects via globalThis so damage-calc.ts and
// other modules can avoid a circular import. Set at module load.
(globalThis as { __abilityBattleEffectsCheck?: typeof AbilityBattleEffects }).__abilityBattleEffectsCheck = AbilityBattleEffects;
// Exposes the RESOURCE_FLAG_FLASH_FIRE constant for reading on the caller side (=damage-calc).
(globalThis as { __RESOURCE_FLAG_FLASH_FIRE?: number }).__RESOURCE_FLAG_FLASH_FIRE = RESOURCE_FLAG_FLASH_FIRE;

// ════════════════════════════════════════════════════════════════════════════
// DoFieldEndTurnEffects (battle_util.c:1168-1421) + DoBattlerEndTurnEffects
// (battle_util.c:1447-2200) + HandleWishPerishSongOnTurnEnd — end-of-turn effects
// (weather, Reflect/LightScreen/Mist/Safeguard, Wish, poison/burn tick, LeechSeed,
// Wrap, Curse, Nightmare, Yawn, Ingrain, abilities/items end-turn).
// [mirror merge 2026-06-13, former engine/battle/end-turn-effects.ts]
// NB: _UproarWakeUpCheck renamed to _UproarWakeUpCheckETT (atk-canceler collision).
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp battle_string_ids.h:445-447 + 450-451.
const B_MSG_RAIN_CONTINUES = 0;
const B_MSG_DOWNPOUR_CONTINUES = 1;
const B_MSG_RAIN_STOPPED = 2;
const B_MSG_SANDSTORM = 0;
const B_MSG_HAIL = 1;

// 1:1 decomp `B_ANIM_SANDSTORM_CONTINUES = 12, B_ANIM_HAIL_CONTINUES = 13`
// (auto-data battle_anim-data.ts).
const B_ANIM_SANDSTORM_CONTINUES = 12;
const B_ANIM_HAIL_CONTINUES = 13;

// 1:1 decomp battle_util.c:1153-1166 — ENDTURN_X enum.
const ENDTURN_ORDER         = 0;
const ENDTURN_REFLECT       = 1;
const ENDTURN_LIGHT_SCREEN  = 2;
const ENDTURN_MIST          = 3;
const ENDTURN_SAFEGUARD     = 4;
const ENDTURN_WISH          = 5;
const ENDTURN_RAIN          = 6;
const ENDTURN_SANDSTORM     = 7;
const ENDTURN_SUN           = 8;
const ENDTURN_HAIL          = 9;
const ENDTURN_FIELD_COUNT   = 10;

/** Result of a call to `DoFieldEndTurnEffects`:
 *  - `null`: done (= all ENDTURN_X consumed), the turn loop can advance
 *  - `{ scriptLabel }`: script to execute, then call DoFieldEndTurnEffects again */
export type EndTurnFieldResult = null | { scriptLabel: string };

/** 1:1 decomp `GetWhoStrikesFirst(battler1, battler2, ignoreChosenMoves)`
 *  (battle_util.c). Stub: returns the battler with higher speed.
 *  Phase 1.4 path L extension: full port with Trick Room / Quick Claw / etc. */
function _GetWhoStrikesFirst(b1: number, b2: number, _ignoreChosen: boolean): boolean {
  // Returns TRUE if b2 strikes first (= mon1 needs swap).
  const s1 = gBattleMons[b1]?.speed ?? 0;
  const s2 = gBattleMons[b2]?.speed ?? 0;
  return s2 > s1;
}

/** 1:1 decomp `SwapTurnOrder(i, j)` (battle_util.c). */
function _SwapTurnOrder(i: number, j: number): void {
  const tmp = gBattlerByTurnOrder[i];
  gBattlerByTurnOrder[i] = gBattlerByTurnOrder[j];
  gBattlerByTurnOrder[j] = tmp;
}

/** 1:1 decomp `DoFieldEndTurnEffects()` (battle_util.c:1168-1421).
 *
 *  Process: iterate ENDTURN_X cases via gBattleStruct.turnCountersTracker
 *  until an effect is found (= script to execute) OR finish (= ENDTURN_FIELD_COUNT).
 *
 *  Returns:
 *    - null: all ENDTURN_X consumed, the turn loop can advance
 *    - { scriptLabel }: the caller must execute the script, then call again.
 *
 *  For the caller: `let r; while (r = DoFieldEndTurnEffects()) runBattleScript(r.scriptLabel);` */
export function DoFieldEndTurnEffects(): EndTurnFieldResult {
  // 1:1 decomp battle_util.c:1173-1178: init gBattlerAttacker/Target to the first
  // non-absent battler.
  let attacker = 0;
  while (attacker < gBattlersCount && (gAbsentBattlerFlags & gBitTable[attacker])) {
    attacker++;
  }
  setBattlerAttacker(attacker);
  let target = 0;
  while (target < gBattlersCount && (gAbsentBattlerFlags & gBitTable[target])) {
    target++;
  }
  setBattlerTarget(target);

  // 1:1 decomp `do { ... } while (effect == 0);` — loop until an effect is found.
  let safety = 0;
  while (safety++ < 50) {
    let effect = 0;
    let scriptLabel: string | null = null;

    switch (gBattleStruct.turnCountersTracker) {
      case ENDTURN_ORDER: {
        // 1:1 decomp lines 1186-1206: init gBattlerByTurnOrder + speed sort + fallthrough.
        for (let i = 0; i < gBattlersCount; i++) {
          gBattlerByTurnOrder[i] = i;
        }
        for (let i = 0; i < gBattlersCount - 1; i++) {
          for (let j = i + 1; j < gBattlersCount; j++) {
            if (_GetWhoStrikesFirst(gBattlerByTurnOrder[i], gBattlerByTurnOrder[j], false)) {
              _SwapTurnOrder(i, j);
            }
          }
        }
        gBattleStruct.turnCountersTracker++;
        gBattleStruct.turnSideTracker = 0;
        // fall through (= continue do-while; the switch is ENDTURN_REFLECT on the next iteration).
        continue;
      }

      case ENDTURN_REFLECT: {
        // 1:1 decomp lines 1208-1232.
        while (gBattleStruct.turnSideTracker < 2) {
          const side = gBattleStruct.turnSideTracker;
          const battler = gSideTimers[side].reflectBattlerId;
          setActiveBattler(battler);
          setBattlerAttacker(battler);
          if (gSideStatuses[side] & SIDE_STATUS_REFLECT) {
            if (--gSideTimers[side].reflectTimer === 0) {
              gSideStatuses[side] &= ~SIDE_STATUS_REFLECT;
              PREPARE_MOVE_BUFFER(gBattleTextBuff1, MOVE_REFLECT);
              scriptLabel = 'BattleScript_SideStatusWoreOff';
              effect++;
            }
          }
          gBattleStruct.turnSideTracker++;
          if (effect !== 0) break;
        }
        if (effect === 0) {
          gBattleStruct.turnCountersTracker++;
          gBattleStruct.turnSideTracker = 0;
        }
        break;
      }

      case ENDTURN_LIGHT_SCREEN: {
        // 1:1 decomp lines 1233-1258.
        while (gBattleStruct.turnSideTracker < 2) {
          const side = gBattleStruct.turnSideTracker;
          const battler = gSideTimers[side].lightscreenBattlerId;
          setActiveBattler(battler);
          setBattlerAttacker(battler);
          if (gSideStatuses[side] & SIDE_STATUS_LIGHTSCREEN) {
            if (--gSideTimers[side].lightscreenTimer === 0) {
              gSideStatuses[side] &= ~SIDE_STATUS_LIGHTSCREEN;
              gBattleCommunication[MULTISTRING_CHOOSER] = side;
              PREPARE_MOVE_BUFFER(gBattleTextBuff1, MOVE_LIGHT_SCREEN);
              scriptLabel = 'BattleScript_SideStatusWoreOff';
              effect++;
            }
          }
          gBattleStruct.turnSideTracker++;
          if (effect !== 0) break;
        }
        if (effect === 0) {
          gBattleStruct.turnCountersTracker++;
          gBattleStruct.turnSideTracker = 0;
        }
        break;
      }

      case ENDTURN_MIST: {
        // 1:1 decomp lines 1259-1281.
        while (gBattleStruct.turnSideTracker < 2) {
          const side = gBattleStruct.turnSideTracker;
          const battler = gSideTimers[side].mistBattlerId;
          setActiveBattler(battler);
          setBattlerAttacker(battler);
          if (gSideTimers[side].mistTimer !== 0 && --gSideTimers[side].mistTimer === 0) {
            gSideStatuses[side] &= ~SIDE_STATUS_MIST;
            gBattleCommunication[MULTISTRING_CHOOSER] = side;
            PREPARE_MOVE_BUFFER(gBattleTextBuff1, MOVE_MIST);
            scriptLabel = 'BattleScript_SideStatusWoreOff';
            effect++;
          }
          gBattleStruct.turnSideTracker++;
          if (effect !== 0) break;
        }
        if (effect === 0) {
          gBattleStruct.turnCountersTracker++;
          gBattleStruct.turnSideTracker = 0;
        }
        break;
      }

      case ENDTURN_SAFEGUARD: {
        // 1:1 decomp lines 1282-1305.
        while (gBattleStruct.turnSideTracker < 2) {
          const side = gBattleStruct.turnSideTracker;
          const battler = gSideTimers[side].safeguardBattlerId;
          setActiveBattler(battler);
          setBattlerAttacker(battler);
          if (gSideStatuses[side] & SIDE_STATUS_SAFEGUARD) {
            if (--gSideTimers[side].safeguardTimer === 0) {
              gSideStatuses[side] &= ~SIDE_STATUS_SAFEGUARD;
              scriptLabel = 'BattleScript_SafeguardEnds';
              effect++;
            }
          }
          gBattleStruct.turnSideTracker++;
          if (effect !== 0) break;
        }
        if (effect === 0) {
          gBattleStruct.turnCountersTracker++;
          gBattleStruct.turnSideTracker = 0;
        }
        break;
      }

      case ENDTURN_WISH: {
        // 1:1 decomp lines 1306-1326.
        while (gBattleStruct.turnSideTracker < gBattlersCount) {
          const active = gBattlerByTurnOrder[gBattleStruct.turnSideTracker];
          setActiveBattler(active);
          if (gWishFutureKnock.wishCounter[active] !== 0
              && --gWishFutureKnock.wishCounter[active] === 0
              && gBattleMons[active].hp !== 0) {
            setBattlerTarget(active);
            scriptLabel = 'BattleScript_WishComesTrue';
            effect++;
          }
          gBattleStruct.turnSideTracker++;
          if (effect !== 0) break;
        }
        if (effect === 0) {
          gBattleStruct.turnCountersTracker++;
        }
        break;
      }

      case ENDTURN_RAIN: {
        // 1:1 decomp lines 1327-1356.
        if (gBattleWeather & B_WEATHER_RAIN) {
          if (!(gBattleWeather & B_WEATHER_RAIN_PERMANENT)) {
            if (--gWishFutureKnock.weatherDuration === 0) {
              setBattleWeather(gBattleWeather & ~B_WEATHER_RAIN_TEMPORARY & ~B_WEATHER_RAIN_DOWNPOUR);
              gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_RAIN_STOPPED;
            } else if (gBattleWeather & B_WEATHER_RAIN_DOWNPOUR) {
              gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_DOWNPOUR_CONTINUES;
            } else {
              gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_RAIN_CONTINUES;
            }
          } else if (gBattleWeather & B_WEATHER_RAIN_DOWNPOUR) {
            gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_DOWNPOUR_CONTINUES;
          } else {
            gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_RAIN_CONTINUES;
          }
          scriptLabel = 'BattleScript_RainContinuesOrEnds';
          effect++;
        }
        gBattleStruct.turnCountersTracker++;
        break;
      }

      case ENDTURN_SANDSTORM: {
        // 1:1 decomp lines 1357-1376.
        if (gBattleWeather & B_WEATHER_SANDSTORM) {
          if (!(gBattleWeather & B_WEATHER_SANDSTORM_PERMANENT)
              && --gWishFutureKnock.weatherDuration === 0) {
            setBattleWeather(gBattleWeather & ~B_WEATHER_SANDSTORM_TEMPORARY);
            scriptLabel = 'BattleScript_SandStormHailEnds';
          } else {
            scriptLabel = 'BattleScript_DamagingWeatherContinues';
          }
          gBattleScripting.animArg1 = B_ANIM_SANDSTORM_CONTINUES;
          gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_SANDSTORM;
          effect++;
        }
        gBattleStruct.turnCountersTracker++;
        break;
      }

      case ENDTURN_SUN: {
        // 1:1 decomp lines 1377-1394.
        if (gBattleWeather & B_WEATHER_SUN) {
          if (!(gBattleWeather & B_WEATHER_SUN_PERMANENT)
              && --gWishFutureKnock.weatherDuration === 0) {
            setBattleWeather(gBattleWeather & ~B_WEATHER_SUN_TEMPORARY);
            scriptLabel = 'BattleScript_SunlightFaded';
          } else {
            scriptLabel = 'BattleScript_SunlightContinues';
          }
          effect++;
        }
        gBattleStruct.turnCountersTracker++;
        break;
      }

      case ENDTURN_HAIL: {
        // 1:1 decomp lines 1395-1414.
        if (gBattleWeather & B_WEATHER_HAIL) {
          if (--gWishFutureKnock.weatherDuration === 0) {
            setBattleWeather(gBattleWeather & ~B_WEATHER_HAIL_TEMPORARY);
            scriptLabel = 'BattleScript_SandStormHailEnds';
          } else {
            scriptLabel = 'BattleScript_DamagingWeatherContinues';
          }
          gBattleScripting.animArg1 = B_ANIM_HAIL_CONTINUES;
          gBattleCommunication[MULTISTRING_CHOOSER] = B_MSG_HAIL;
          effect++;
        }
        gBattleStruct.turnCountersTracker++;
        break;
      }

      case ENDTURN_FIELD_COUNT: {
        // 1:1 decomp lines 1415-1417: finish marker.
        effect++;
        // Return null to signal that the field phase is over.
        // (The decomp returns `gBattleMainFunc != BattleTurnPassed`, which is TRUE
        // once all the effects have been processed. We: null = done.)
        return null;
      }

      default:
        // Safety: reset and finish.
        gBattleStruct.turnCountersTracker = 0;
        gBattleStruct.turnSideTracker = 0;
        return null;
    }

    // If we have a script label, return it for execution by the caller.
    if (scriptLabel) return { scriptLabel };
    // Otherwise (= effect = 0 AND no label), continue the do-while for the next case.
  }
  // Safety bailout (= should not happen).
  return null;
}

/** Resets the `DoFieldEndTurnEffects` state machine at the start of a new turn.
 *  Called by the turn loop before starting the end-of-turn phase. */
export function resetFieldEndTurnEffectsState(): void {
  gBattleStruct.turnCountersTracker = 0;
  gBattleStruct.turnSideTracker = 0;
}

// ─── DoBattlerEndTurnEffects (battle_util.c:1447-1766) ─────────────────────

// 1:1 decomp battle_util.c:1423-1445 — ENDTURN_X per-battler enum.
const ENDTURN_INGRAIN     = 0;
const ENDTURN_ABILITIES   = 1;
const ENDTURN_ITEMS1      = 2;
const ENDTURN_LEECH_SEED  = 3;
const ENDTURN_POISON      = 4;
const ENDTURN_BAD_POISON  = 5;
const ENDTURN_BURN        = 6;
const ENDTURN_NIGHTMARES  = 7;
const ENDTURN_CURSE       = 8;
const ENDTURN_WRAP        = 9;
const ENDTURN_UPROAR      = 10;
const ENDTURN_THRASH      = 11;
const ENDTURN_DISABLE     = 12;
const ENDTURN_ENCORE      = 13;
const ENDTURN_LOCK_ON     = 14;
const ENDTURN_CHARGE      = 15;
const ENDTURN_TAUNT       = 16;
const ENDTURN_YAWN        = 17;
const ENDTURN_ITEMS2      = 18;
const ENDTURN_BATTLER_COUNT = 19;

// 1:1 decomp battle.h status1/2/3 bit masks. AUDIT BUG FIX: 10+ constants
// hardcoded were WRONG (= different from constants.ts). Now imported directly.

// gStatuses3 + other globals (= lazy via globalThis to avoid circular deps).
// 1:1 decomp battle.h:182, 201.
// AUDIT BUG FIX: was 1<<13 / 1<<12 (= wrong, the correct bit was never set/cleared).
const HITMARKER_GRUDGE        = 1 << 24;
const HITMARKER_IGNORE_BIDE   = 1 << 5;

/** Extended type for DoBattlerEndTurnEffects: returns `null` when done,
 *  `{ scriptLabel }` to execute a script, or `{ scriptLabel, retVal: 2 }` to
 *  flag the UPROAR special case (= do not increment turnEffectsTracker). */
export type EndTurnBattlerResult = null | { scriptLabel: string; uproarWoke?: boolean };

/** Stub `UproarWakeUpCheck(battler)` — Phase 1.4 path L extension. */
function _UproarWakeUpCheckETT(_battler: number): boolean {
  // 1:1 decomp battle_util.c — checks whether STATUS2_UPROAR is active on another battler
  // without Soundproof. Returns TRUE if so (= blocks the sleep).
  for (let i = 0; i < gBattlersCount; i++) {
    if (gBattleMons[i].status2 & STATUS2_UPROAR) return true;
  }
  return false;
}

/** 1:1 decomp `WasUnableToUseMove(battler)` (battle_util.c:877-891). */
function _WasUnableToUseMoveETT(battler: number): boolean {
  const p = gProtectStructsImport[battler];
  if (!p) return false;
  return Boolean(
    p.prlzImmobility || p.targetNotAffected || p.usedImprisonedMove
    || p.loveImmobility || p.usedDisabledMove || p.usedTauntedMove
    || p.flag2Unknown || p.flinchImmobility || p.confusionSelfDmg
  );
}

/** 1:1 decomp `CancelMultiTurnMoves(battler)` (battle_util.c:864-875).
 *  AUDIT BUG FIX: 2 wrong hardcoded constants:
 *    - STATUS2_BIDE 0x00100000 → 0x300 (= (1<<8)|(1<<9), battle.h:135)
 *    - STATUS3_SEMI_INVULNERABLE 0x10 → 0x400C0 (= ON_AIR|UNDERGROUND|UNDERWATER,
 *      battle.h:178). */
function _CancelMultiTurnMovesETT(battler: number): void {
  gBattleMons[battler].status2 &= ~STATUS2_MULTIPLETURNS;
  gBattleMons[battler].status2 &= ~STATUS2_LOCK_CONFUSE;
  gBattleMons[battler].status2 &= ~STATUS2_UPROAR;
  gBattleMons[battler].status2 &= ~0x300 /* STATUS2_BIDE (1<<8)|(1<<9) */;
  gStatuses3[battler] &= ~STATUS3_ROOTED;
  gStatuses3[battler] &= ~0x400C0 /* STATUS3_SEMI_INVULNERABLE ON_AIR|UNDERGROUND|UNDERWATER */;
}


/** 1:1 decomp `DoBattlerEndTurnEffects()` (battle_util.c:1447-1766).
 *  Per-battler end-of-turn state machine. Iterate gBattlerByTurnOrder ×
 *  ENDTURN_BATTLER_COUNT cases until an effect is found (= script to execute).
 *
 *  Returns:
 *    - null: all battler×effect consumed, done
 *    - { scriptLabel }: script to execute, then call again
 *    - { scriptLabel, uproarWoke: true }: UPROAR special case (= do not
 *      increment the tracker, re-iterate the same battler/case). */
export function DoBattlerEndTurnEffects(): EndTurnBattlerResult {
  // 1:1 decomp line 1451: set marker GRUDGE + IGNORE_BIDE for the whole turn.
  setHitMarker(gHitMarker | HITMARKER_GRUDGE | HITMARKER_IGNORE_BIDE);

  let safety = 0;
  while (safety++ < 500) {
    if (gBattleStruct.turnEffectsBattlerId >= gBattlersCount
        || gBattleStruct.turnEffectsTracker > ENDTURN_BATTLER_COUNT) {
      // 1:1 decomp lines 1764-1765: clear markers + return 0.
      setHitMarker(gHitMarker & ~HITMARKER_GRUDGE & ~HITMARKER_IGNORE_BIDE);
      return null;
    }

    const active = gBattlerByTurnOrder[gBattleStruct.turnEffectsBattlerId];
    setActiveBattler(active);
    setBattlerAttacker(active);

    if (gAbsentBattlerFlags & gBitTable[active]) {
      gBattleStruct.turnEffectsBattlerId++;
      continue;
    }

    let effect = 0;
    let scriptLabel: string | null = null;

    switch (gBattleStruct.turnEffectsTracker) {
      case ENDTURN_INGRAIN: {
        if ((gStatuses3[active] & STATUS3_ROOTED)
            && gBattleMons[active].hp !== gBattleMons[active].maxHP
            && gBattleMons[active].hp !== 0) {
          let dmg = Math.floor(gBattleMons[active].maxHP / 16);
          if (dmg === 0) dmg = 1;
          setBattleMoveDamage(-dmg);
          scriptLabel = 'BattleScript_IngrainTurnHeal';
          effect++;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_ABILITIES: {
        // 1:1 decomp battle_util.c:1477-1481 — delegates to
        // AbilityBattleEffects(ABILITYEFFECT_ENDTURN, gActiveBattler, 0, 0, 0).
        const e = AbilityBattleEffects(ABILITYEFFECT_ENDTURN, active, 0, 0, 0);
        if (e !== 0) {
          const label = consumeAbilityWantedScript();
          if (label) {
            scriptLabel = label;
            effect++;
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_ITEMS1: {
        // 1:1 decomp battle_util.c:1483-1487 — delegates to
        // ItemBattleEffects(ITEMEFFECT_NORMAL, gActiveBattler, FALSE).
        const e = ItemBattleEffects(ITEMEFFECT_NORMAL, active, false);
        if (e !== 0) {
          const label = consumeItemWantedScript();
          if (label) {
            scriptLabel = label;
            effect++;
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_ITEMS2: {
        // 1:1 decomp battle_util.c:1751-1754 — delegates to
        // ItemBattleEffects(ITEMEFFECT_NORMAL, gActiveBattler, TRUE).
        const e = ItemBattleEffects(ITEMEFFECT_NORMAL, active, true);
        if (e !== 0) {
          const label = consumeItemWantedScript();
          if (label) {
            scriptLabel = label;
            effect++;
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_LEECH_SEED: {
        if ((gStatuses3[active] & STATUS3_LEECHSEED)
            && gBattleMons[gStatuses3[active] & STATUS3_LEECHSEED_BATTLER].hp !== 0
            && gBattleMons[active].hp !== 0) {
          const receiver = gStatuses3[active] & STATUS3_LEECHSEED_BATTLER;
          setBattlerTarget(receiver);
          let dmg = Math.floor(gBattleMons[active].maxHP / 8);
          if (dmg === 0) dmg = 1;
          setBattleMoveDamage(dmg);
          gBattleScripting.animArg1 = receiver;
          gBattleScripting.animArg2 = gBattlerAttacker;
          scriptLabel = 'BattleScript_LeechSeedTurnDrain';
          effect++;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_POISON: {
        if ((gBattleMons[active].status1 & STATUS1_POISON) && gBattleMons[active].hp !== 0) {
          let dmg = Math.floor(gBattleMons[active].maxHP / 8);
          if (dmg === 0) dmg = 1;
          setBattleMoveDamage(dmg);
          scriptLabel = 'BattleScript_PoisonTurnDmg';
          effect++;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_BAD_POISON: {
        if ((gBattleMons[active].status1 & STATUS1_TOXIC_POISON) && gBattleMons[active].hp !== 0) {
          let dmg = Math.floor(gBattleMons[active].maxHP / 16);
          if (dmg === 0) dmg = 1;
          // 1:1 decomp: increment toxic counter unless == 15.
          if ((gBattleMons[active].status1 & STATUS1_TOXIC_COUNTER) !== STATUS1_TOXIC_TURN(15)) {
            gBattleMons[active].status1 += STATUS1_TOXIC_TURN(1);
          }
          dmg *= (gBattleMons[active].status1 & STATUS1_TOXIC_COUNTER) >> 8;
          setBattleMoveDamage(dmg);
          scriptLabel = 'BattleScript_PoisonTurnDmg';
          effect++;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_BURN: {
        if ((gBattleMons[active].status1 & STATUS1_BURN) && gBattleMons[active].hp !== 0) {
          let dmg = Math.floor(gBattleMons[active].maxHP / 8);
          if (dmg === 0) dmg = 1;
          setBattleMoveDamage(dmg);
          scriptLabel = 'BattleScript_BurnTurnDmg';
          effect++;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_NIGHTMARES: {
        if ((gBattleMons[active].status2 & STATUS2_NIGHTMARE) && gBattleMons[active].hp !== 0) {
          if (gBattleMons[active].status1 & STATUS1_SLEEP) {
            let dmg = Math.floor(gBattleMons[active].maxHP / 4);
            if (dmg === 0) dmg = 1;
            setBattleMoveDamage(dmg);
            scriptLabel = 'BattleScript_NightmareTurnDmg';
            effect++;
          } else {
            // 1:1 decomp: R/S bug fix — clear nightmare if awake.
            gBattleMons[active].status2 &= ~STATUS2_NIGHTMARE;
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_CURSE: {
        if ((gBattleMons[active].status2 & STATUS2_CURSED) && gBattleMons[active].hp !== 0) {
          let dmg = Math.floor(gBattleMons[active].maxHP / 4);
          if (dmg === 0) dmg = 1;
          setBattleMoveDamage(dmg);
          scriptLabel = 'BattleScript_CurseTurnDmg';
          effect++;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_WRAP: {
        if ((gBattleMons[active].status2 & STATUS2_WRAPPED) && gBattleMons[active].hp !== 0) {
          gBattleMons[active].status2 -= STATUS2_WRAPPED_TURN(1);
          const wrapMoveLow = gBattleStruct.wrappedMove[active * 2 + 0];
          const wrapMoveHigh = gBattleStruct.wrappedMove[active * 2 + 1];
          if (gBattleMons[active].status2 & STATUS2_WRAPPED) {
            // Still wrapped, damage.
            gBattleScripting.animArg1 = wrapMoveLow;
            gBattleScripting.animArg2 = wrapMoveHigh;
            gBattleTextBuff1[0] = 0xFD /* B_BUFF_PLACEHOLDER_BEGIN */;
            gBattleTextBuff1[1] = 2 /* B_BUFF_MOVE */;
            gBattleTextBuff1[2] = wrapMoveLow;
            gBattleTextBuff1[3] = wrapMoveHigh;
            gBattleTextBuff1[4] = 0xFF /* EOS */;
            scriptLabel = 'BattleScript_WrapTurnDmg';
            let dmg = Math.floor(gBattleMons[active].maxHP / 16);
            if (dmg === 0) dmg = 1;
            setBattleMoveDamage(dmg);
          } else {
            // Broke free.
            gBattleTextBuff1[0] = 0xFD;
            gBattleTextBuff1[1] = 2;
            gBattleTextBuff1[2] = wrapMoveLow;
            gBattleTextBuff1[3] = wrapMoveHigh;
            gBattleTextBuff1[4] = 0xFF;
            scriptLabel = 'BattleScript_WrapEnds';
          }
          effect++;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_UPROAR: {
        // 1:1 decomp lines 1608-1656: Uproar — wake up sleeping mons + countdown.
        if (gBattleMons[active].status2 & STATUS2_UPROAR) {
          // Step 1: check if any battler is sleeping (and not Soundproof) → wake.
          let wokeBattler = -1;
          for (let b = 0; b < gBattlersCount; b++) {
            if ((gBattleMons[b].status1 & STATUS1_SLEEP)
                && gBattleMons[b].ability !== 43 /* ABILITY_SOUNDPROOF */) {
              gBattleMons[b].status1 &= ~STATUS1_SLEEP;
              gBattleMons[b].status2 &= ~STATUS2_NIGHTMARE;
              gBattleCommunication[MULTISTRING_CHOOSER] = 1;
              wokeBattler = b;
              break;
            }
          }
          if (wokeBattler !== -1) {
            // 1:1 decomp: exec MonWokeUpInUproar + do not increment tracker (= retry case).
            scriptLabel = 'BattleScript_MonWokeUpInUproar';
            // gBattleStruct.turnEffectsTracker stays the same → re-iter UPROAR on the next call.
            return { scriptLabel, uproarWoke: true };
          }
          // Step 2: decrement timer.
          gBattleMons[active].status2 -= STATUS2_UPROAR_TURN(1);
          if (_WasUnableToUseMoveETT(active)) {
            _CancelMultiTurnMovesETT(active);
            gBattleCommunication[MULTISTRING_CHOOSER] = 1 /* B_MSG_UPROAR_ENDS */;
          } else if (gBattleMons[active].status2 & STATUS2_UPROAR) {
            gBattleCommunication[MULTISTRING_CHOOSER] = 0 /* B_MSG_UPROAR_CONTINUES */;
            gBattleMons[active].status2 |= STATUS2_MULTIPLETURNS;
          } else {
            gBattleCommunication[MULTISTRING_CHOOSER] = 1 /* B_MSG_UPROAR_ENDS */;
            _CancelMultiTurnMovesETT(active);
          }
          scriptLabel = 'BattleScript_PrintUproarOverTurns';
          effect = 1;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_THRASH: {
        if (gBattleMons[active].status2 & STATUS2_LOCK_CONFUSE) {
          gBattleMons[active].status2 -= STATUS2_LOCK_CONFUSE_TURN(1);
          if (_WasUnableToUseMoveETT(active)) {
            _CancelMultiTurnMovesETT(active);
          } else if (!(gBattleMons[active].status2 & STATUS2_LOCK_CONFUSE)
                     && (gBattleMons[active].status2 & STATUS2_MULTIPLETURNS)) {
            gBattleMons[active].status2 &= ~STATUS2_MULTIPLETURNS;
            if (!(gBattleMons[active].status2 & STATUS2_CONFUSION)) {
              // 1:1 decomp battle_util.c:1669-1672 + battle_script_commands.c:2533-2546.
              // SetMoveEffect(TRUE, 0) with MOVE_EFFECT_CONFUSION → apply inline:
              // - If ability OWN_TEMPO or already CONFUSION: skip.
              // - Otherwise: status2 |= CONFUSION_TURN((Random()%4)+2) = 2-5 turns bits 0-2.
              const ABILITY_OWN_TEMPO = 20;
              if (gBattleMons[active].ability !== ABILITY_OWN_TEMPO) {
                const confTurns = ((Math.floor(Math.random() * 0x10000) % 4) + 2);
                gBattleMons[active].status2 |= confTurns; // bits 0-2.
                if (gBattleMons[active].status2 & STATUS2_CONFUSION) {
                  scriptLabel = 'BattleScript_ThrashConfuses';
                  effect++;
                }
              }
            }
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_DISABLE: {
        if (gDisableStructs[active].disableTimer !== 0) {
          let i = 0;
          for (; i < 4 /* MAX_MON_MOVES */; i++) {
            if (gDisableStructs[active].disabledMove === gBattleMons[active].moves[i]) break;
          }
          if (i === 4) {
            // Mon no longer has the disabled move.
            gDisableStructs[active].disabledMove = 0 /* MOVE_NONE */;
            gDisableStructs[active].disableTimer = 0;
          } else if (--gDisableStructs[active].disableTimer === 0) {
            gDisableStructs[active].disabledMove = 0;
            scriptLabel = 'BattleScript_DisabledNoMore';
            effect++;
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_ENCORE: {
        if (gDisableStructs[active].encoreTimer !== 0) {
          if (gBattleMons[active].moves[gDisableStructs[active].encoredMovePos]
              !== gDisableStructs[active].encoredMove) {
            gDisableStructs[active].encoredMove = 0;
            gDisableStructs[active].encoreTimer = 0;
          } else if (--gDisableStructs[active].encoreTimer === 0
                     || gBattleMons[active].pp[gDisableStructs[active].encoredMovePos] === 0) {
            gDisableStructs[active].encoredMove = 0;
            gDisableStructs[active].encoreTimer = 0;
            scriptLabel = 'BattleScript_EncoredNoMore';
            effect++;
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_LOCK_ON: {
        if (gStatuses3[active] & STATUS3_ALWAYS_HITS) {
          gStatuses3[active] -= STATUS3_ALWAYS_HITS_TURN(1);
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_CHARGE: {
        if (gDisableStructs[active].chargeTimer && --gDisableStructs[active].chargeTimer === 0) {
          gStatuses3[active] &= ~STATUS3_CHARGED_UP;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_TAUNT: {
        if (gDisableStructs[active].tauntTimer) {
          gDisableStructs[active].tauntTimer--;
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_YAWN: {
        if (gStatuses3[active] & STATUS3_YAWN) {
          gStatuses3[active] -= STATUS3_YAWN_TURN(1);
          if (!(gStatuses3[active] & STATUS3_YAWN)
              && !(gBattleMons[active].status1 & STATUS1_ANY)
              && gBattleMons[active].ability !== 72 /* ABILITY_VITAL_SPIRIT */
              && gBattleMons[active].ability !== 15 /* ABILITY_INSOMNIA */
              && !_UproarWakeUpCheckETT(active)) {
            _CancelMultiTurnMovesETT(active);
            // 1:1 decomp: STATUS1_SLEEP_TURN((Random() & 3) + 2) — 2-5 turns sleep.
            const sleepTurns = ((Math.floor(Math.random() * 0x10000) & 3) + 2);
            gBattleMons[active].status1 |= sleepTurns;
            scriptLabel = 'BattleScript_YawnMakesAsleep';
            effect++;
          }
        }
        gBattleStruct.turnEffectsTracker++;
        break;
      }

      case ENDTURN_BATTLER_COUNT: {
        // 1:1 decomp lines 1755-1758: finish marker — reset tracker + advance battler.
        gBattleStruct.turnEffectsTracker = 0;
        gBattleStruct.turnEffectsBattlerId++;
        break;
      }

      default:
        // Safety.
        gBattleStruct.turnEffectsTracker = 0;
        gBattleStruct.turnEffectsBattlerId++;
        break;
    }

    if (effect !== 0 && scriptLabel) {
      return { scriptLabel };
    }
  }
  // Safety bailout.
  setHitMarker(gHitMarker & ~HITMARKER_GRUDGE & ~HITMARKER_IGNORE_BIDE);
  return null;
}

/** Resets the `DoBattlerEndTurnEffects` state machine at the start of a new turn. */
export function resetBattlerEndTurnEffectsState(): void {
  gBattleStruct.turnEffectsTracker = 0;
  gBattleStruct.turnEffectsBattlerId = 0;
}

// ─── HandleWishPerishSongOnTurnEnd (battle_util.c:1768-1872) ───────────────

/** 1:1 decomp `HandleWishPerishSongOnTurnEnd()` (battle_util.c:1768).
 *  3-state machine: FutureSight trigger → PerishSong tick → Arena judgment.
 *
 *  Returns:
 *    - null: done, the turn loop can advance
 *    - { scriptLabel }: execute the script, then call again. */
export function HandleWishPerishSongOnTurnEnd(): EndTurnFieldResult {
  setHitMarker(gHitMarker | HITMARKER_GRUDGE | HITMARKER_IGNORE_BIDE);

  let safety = 0;
  while (safety++ < 50) {
    switch (gBattleStruct.wishPerishSongState) {
      case 0: {
        // 1:1 decomp lines 1775-1815: FutureSight / Doom Desire trigger.
        while (gBattleStruct.wishPerishSongBattlerId < gBattlersCount) {
          const active = gBattleStruct.wishPerishSongBattlerId;
          setActiveBattler(active);
          if (gAbsentBattlerFlags & gBitTable[active]) {
            gBattleStruct.wishPerishSongBattlerId++;
            continue;
          }
          gBattleStruct.wishPerishSongBattlerId++;
          if (gWishFutureKnock.futureSightCounter[active] !== 0
              && --gWishFutureKnock.futureSightCounter[active] === 0
              && gBattleMons[active].hp !== 0) {
            const fsMove = gWishFutureKnock.futureSightMove[active];
            const B_MSG_FUTURE_SIGHT = 0;
            const B_MSG_DOOM_DESIRE = 1;
            gBattleCommunication[MULTISTRING_CHOOSER] = (fsMove === MOVE_FUTURE_SIGHT)
              ? B_MSG_FUTURE_SIGHT : B_MSG_DOOM_DESIRE;
            PREPARE_MOVE_BUFFER(gBattleTextBuff1, fsMove);
            setBattlerTarget(active);
            setBattlerAttacker(gWishFutureKnock.futureSightAttacker[active]);
            setBattleMoveDamage(gWishFutureKnock.futureSightDmg[active]);
            // gSpecialStatuses[target].shellBellDmg = IGNORE_SHELL_BELL (= sentinel
            // which disables the Shell Bell drain for this hit).
            // AUDIT BUG FIX: was -0x80000000 (= signed int32 min) → 0xFFFF
            // (= battle.h:61 + constants.ts:906).
            const IGNORE_SHELL_BELL = 0xFFFF;
            gSpecialStatuses[active].shellBellDmg = IGNORE_SHELL_BELL;
            // 1:1 decomp lines 1802-1806: if the partner is also at 0 (= double battle),
            // clear SIDE_STATUS_FUTUREATTACK for the target side.
            // BATTLE_PARTNER(b) = b ^ 2 (= flip side bit).
            const partner = active ^ 2;
            // 1:1 decomp battle.h:214: SIDE_STATUS_FUTUREATTACK = 1 << 6.
            // AUDIT BUG FIX: was 1 << 3 (= SIDE_STATUS_X4-ish bit) → 1 << 6.
            const SIDE_STATUS_FUTUREATTACK = 1 << 6;
            if (gWishFutureKnock.futureSightCounter[active] === 0
                && (partner >= gBattlersCount
                    || gWishFutureKnock.futureSightCounter[partner] === 0)) {
              const targetSide = active & 1; // GET_BATTLER_SIDE = battler & 1
              gSideStatuses[targetSide] &= ~SIDE_STATUS_FUTUREATTACK;
            }
            return { scriptLabel: 'BattleScript_MonTookFutureAttack' };
          }
        }
        gBattleStruct.wishPerishSongState = 1;
        gBattleStruct.wishPerishSongBattlerId = 0;
        // fall through → continue the loop for case 1.
        continue;
      }

      case 1: {
        // 1:1 decomp lines 1818-1843: PerishSong countdown.
        while (gBattleStruct.wishPerishSongBattlerId < gBattlersCount) {
          const active = gBattlerByTurnOrder[gBattleStruct.wishPerishSongBattlerId];
          setActiveBattler(active);
          setBattlerAttacker(active);
          if (gAbsentBattlerFlags & gBitTable[active]) {
            gBattleStruct.wishPerishSongBattlerId++;
            continue;
          }
          gBattleStruct.wishPerishSongBattlerId++;
          if (gStatuses3[active] & STATUS3_PERISH_SONG) {
            // 1:1 decomp: PREPARE_BYTE_NUMBER_BUFFER(gBattleTextBuff1, 1, perishSongTimer).
            gBattleTextBuff1[0] = 0xFD /* B_BUFF_PLACEHOLDER_BEGIN */;
            gBattleTextBuff1[1] = 1 /* B_BUFF_NUMBER */;
            gBattleTextBuff1[2] = 1; // byteCount
            gBattleTextBuff1[3] = 1; // maxDigits
            gBattleTextBuff1[4] = gDisableStructs[active].perishSongTimer;
            gBattleTextBuff1[5] = 0xFF /* EOS */;
            let scriptLabel: string;
            if (gDisableStructs[active].perishSongTimer === 0) {
              gStatuses3[active] &= ~STATUS3_PERISH_SONG;
              setBattleMoveDamage(gBattleMons[active].hp);
              scriptLabel = 'BattleScript_PerishSongTakesLife';
            } else {
              gDisableStructs[active].perishSongTimer--;
              scriptLabel = 'BattleScript_PerishSongCountGoesDown';
            }
            return { scriptLabel };
          }
        }
        gBattleStruct.wishPerishSongState = 2;
        gBattleStruct.wishPerishSongBattlerId = 0;
        continue;
      }

      case 2: {
        // 1:1 decomp lines 1852-1866: Arena judgment (= Battle Frontier Arena).
        // Skip for wild/trainer normal battles (= BATTLE_TYPE_ARENA not set).
        if ((gBattleTypeFlags & BATTLE_TYPE_ARENA)
            && gBattleStruct.arenaTurnCounter === 2
            && gBattleMons[0].hp !== 0 && gBattleMons[1].hp !== 0) {
          // 1:1 decomp lines 1859-1864: cancel multi-turn moves + judgment.
          _CancelMultiTurnMovesETT(0);
          _CancelMultiTurnMovesETT(1);
          gBattleStruct.wishPerishSongState++;
          return { scriptLabel: 'BattleScript_ArenaDoJudgment' };
        }
        setHitMarker(gHitMarker & ~HITMARKER_GRUDGE & ~HITMARKER_IGNORE_BIDE);
        return null;
      }

      default:
        setHitMarker(gHitMarker & ~HITMARKER_GRUDGE & ~HITMARKER_IGNORE_BIDE);
        return null;
    }
  }
  setHitMarker(gHitMarker & ~HITMARKER_GRUDGE & ~HITMARKER_IGNORE_BIDE);
  return null;
}

/** Resets the `HandleWishPerishSongOnTurnEnd` state machine at the start of a turn. */
export function resetWishPerishSongState(): void {
  gBattleStruct.wishPerishSongState = 0;
  gBattleStruct.wishPerishSongBattlerId = 0;
}

// Suppress unused warnings.
void gBattleMoveDamage;
void gBattlerAttacker;

// ════════════════════════════════════════════════════════════════════════════
// Helpers battle_util.c absorbed from former engine/battle/util.ts (grab-bag split
// 2026-06-13, stage 2). getBattlerForBattleScript / CancelMultiTurnMoves (public) /
// ClearFuryCutterDestinyBondGrudge / WEATHER_HAS_EFFECT (real).
// NB: battle_util already has _CancelMultiTurnMoves (private atk) + _CancelMultiTurnMovesETT
//      (end-turn); consolidation toward these public versions = TODO (check
//      bit-values before rewiring). The stub `_WEATHER_HAS_EFFECT=true` was
//      removed: all call sites (Castform, Rain Dish, freeze-in-sun check) now call
//      the real `WEATHER_HAS_EFFECT()` (= !CloudNine && !AirLock on field).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `GetBattlerForBattleScript(u8 arg)` (battle_util.c). */
export function getBattlerForBattleScript(caseId: number): number {
  switch (caseId) {
    case BS_TARGET:                  return gBattlerTarget;
    case BS_ATTACKER:                return gBattlerAttacker;
    case BS_EFFECT_BATTLER:          return gEffectBattler;
    case BS_BATTLER_0:               return 0;
    case BS_SCRIPTING:               return gBattleScripting.battler;
    case BS_FAINTED:                 return gBattlerFainted;
    case BS_FAINTED_LINK_MULTIPLE_1: return gBattlerFainted;
    case BS_ATTACKER_WITH_PARTNER:
    case BS_FAINTED_LINK_MULTIPLE_2:
    case BS_ATTACKER_SIDE:
    case BS_NOT_ATTACKER_SIDE:
    case BS_PLAYER1:
      return GetBattlerAtPosition(B_POSITION_PLAYER_LEFT);
    case BS_OPPONENT1:
      return GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT);
    case BS_PLAYER2:
      return GetBattlerAtPosition(B_POSITION_PLAYER_RIGHT);
    case BS_OPPONENT2:
      return GetBattlerAtPosition(B_POSITION_OPPONENT_RIGHT);
    default:
      return 0;
  }
}

/** 1:1 decomp `CancelMultiTurnMoves(u8 battler)` (battle_util.c:864). */
export function CancelMultiTurnMoves(battler: number): void {
  gBattleMons[battler].status2 &= ~STATUS2_MULTIPLETURNS;
  gBattleMons[battler].status2 &= ~STATUS2_LOCK_CONFUSE;
  gBattleMons[battler].status2 &= ~STATUS2_UPROAR;
  gBattleMons[battler].status2 &= ~STATUS2_BIDE;
  gStatuses3[battler] &= ~STATUS3_SEMI_INVULNERABLE;
  gDisableStructs[battler].rolloutTimer = 0;
  gDisableStructs[battler].furyCutterCounter = 0;
}

/** 1:1 decomp `ClearFuryCutterDestinyBondGrudge(battlerId)` (battle_util.c:3798-3803). */
export function ClearFuryCutterDestinyBondGrudge(battlerId: number): void {
  gDisableStructs[battlerId].furyCutterCounter = 0;
  gBattleMons[battlerId].status2 &= ~STATUS2_DESTINY_BOND;
  gStatuses3[battlerId] &= ~STATUS3_GRUDGE;
}

/** 1:1 decomp `WEATHER_HAS_EFFECT` macro (battle_util.h:47) :
 *  `(!ABILITY_ON_FIELD(ABILITY_CLOUD_NINE) && !ABILITY_ON_FIELD(ABILITY_AIR_LOCK))`. */
export function WEATHER_HAS_EFFECT(): boolean {
  for (let i = 0; i < gBattlersCount; i++) {
    const mon = gBattleMons[i];
    if (!mon) continue;
    if ((mon.ability === ABILITY_CLOUD_NINE
         || mon.ability === ABILITY_AIR_LOCK)
        && mon.hp > 0) {
      return false;
    }
  }
  return true;
}

/** 1:1 decomp `PressurePPLose(u8 target, u8 attacker, u16 move)` (battle_util.c:740).
 *  If target has ABILITY_PRESSURE → attacker loses 1 extra PP on this move.
 *  (Relocated from engine/battle/util.ts when the dead BATTLE_HISTORY block was removed,
 *  2026-06-13; its real .c is battle_util.c. Called by the atk-canceler
 *  Magic Coat/Snatch via PressurePPLoseAtkCanceler.) Our BattleMon.pp[] is written
 *  directly + persisted to the party via Emit batch C. */
export function PressurePPLose(target: number, attacker: number, move: number): void {
  if (gBattleMons[target].ability !== 46 /* ABILITY_PRESSURE */) return;

  let moveIndex: number;
  for (moveIndex = 0; moveIndex < 4 /* MAX_MON_MOVES */; moveIndex++) {
    if (gBattleMons[attacker].moves[moveIndex] === move) break;
  }
  if (moveIndex === 4) return;

  if (gBattleMons[attacker].pp[moveIndex] !== 0) {
    gBattleMons[attacker].pp[moveIndex]--;
  }
}

// ═══ Helpers controller-exec / script-stack / string (battle_util.c) — moved
//     from the grab-bag engine/battle/battle-controllers.ts to their mirror
//     1:1 (battle_util.c), 2026-06-13. No cycle (battle-controllers imports
//     nothing from game/). ═══

/** 1:1 decomp `MarkBattlerForControllerExec(battlerId)` (battle_util.c). Set bit
 *  battlerId in gBattleControllerExecFlags (link shift 28 = offline, not impl.). */
export function MarkBattlerForControllerExec(battlerId: number): void {
  setBattleControllerExecFlags(gBattleControllerExecFlags | gBitTable[battlerId]);
}

/** 1:1 decomp `PrepareStringBattle(stringId, battler)` (battle_util.c). */
export function PrepareStringBattle(stringId: number, battler: number): void {
  setActiveBattler(battler);
  BtlController_EmitPrintString(0 /* B_COMM_TO_CONTROLLER */, stringId);
  MarkBattlerForControllerExec(battler);
}

/** 1:1 decomp `BattleScriptPush(bsPtr)` (battle_util.c). Pushes the return offset
 *  (decomp gBattleResources->...->ptr[]; our port = ctx.scriptPtrStack). */
export function BattleScriptPush(ctx: BattleScriptContext, bsPtr: number): void {
  ctx.scriptPtrStack.push(bsPtr);
}

/** 1:1 decomp `BattleScriptPop()` (battle_util.c). Pops the return offset. */
export function BattleScriptPop(ctx: BattleScriptContext): number {
  const v = ctx.scriptPtrStack.pop();
  return v === undefined ? -1 : v;
}
