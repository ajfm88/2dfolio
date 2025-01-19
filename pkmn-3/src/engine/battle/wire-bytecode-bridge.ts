/**
 * battle/wire-bytecode-bridge.ts — Bridge between battle-flow.ts (= PokemonInstance
 * state machine ad-hoc) and the 1:1 decomp bytecode interpreter.
 *
 * Makes it possible to run a 1:1 decomp move script bytecode in place of the simplified
 * damage formula. Wired behind the flag `__USE_BYTECODE_FOR_DAMAGE__`
 * (= localStorage / window var) for A/B testing.
 *
 * Architecture:
 *   - Sync HP/status of the PokemonInstance into gBattleMons before the run.
 *   - Set up gBattlerAttacker / gBattlerTarget / gCurrentMove.
 *   - Look up the script offset from BATTLE_SCRIPTS_FOR_MOVE_EFFECTS[move.effect].
 *   - Run the bytecode until the end (= fastForward, no pause).
 *   - Sync gBattleMons HP back into the PokemonInstance.
 *   - Return { damage, typeMul, resultFlags } for the external state machine.
 *
 * Note: this helper does NOT handle the UI (= text, animations). The caller must
 * show the messages via `ShowFieldMessage` after the run. Phase 1.4 J/K/L
 * wired the UI controllers to real callbacks.
 */

import type { Pokemon } from './party-storage';
import {
  gBattleMons,
  gBattleMoveDamage,
  gMoveResultFlags,
  gBattlerPartyIndexes,
  setBattlerAttacker,
  setBattlerTarget,
  setBattlerFainted,
  setAbsentBattlerFlags,
  setCurrentMove,
  setChosenMove,
  setCurrMovePos,
  setChosenMovePos,
  setMultiHitCounter,
  setDynamicBasePower,
  gBattleCommunication,
  setHitMarker,
  gHitMarker,
  setMoveResultFlags,
  setBattleOutcome,
  setBattleMoveDamage,
  setCritMultiplier,
  setCurrentActionFuncId,
  gBattleScripting,
  gBattleResults,
  gChosenActionByBattler,
  gChosenMoveByBattler,
  gBattleStruct,
  gBattleTypeFlags,
  setActiveBattler,
  setBattleTypeFlags,
  setTrainerBattleOpponentA,
} from './state';
import { Random } from '../../random';
import {
  BattleAI_SetupAIData,
  BattleAI_ChooseMoveOrAction,
} from '../../battle_ai_script_commands';
import {
  loadAiScriptBytecode,
  aiBytecodeLoaded,
} from './ai/ai-state';
import {
  AI_CHOICE_FLEE,
  AI_CHOICE_WATCH,
} from '../../battle_ai_script_commands';
import {
  ALL_MOVES_MASK, MAX_MON_MOVES, BATTLE_TYPE_TRAINER, MISS_TYPE,
  BATTLE_TYPE_PALACE, BATTLE_TYPE_ARENA,
  BATTLE_TYPE_FIRST_BATTLE, BATTLE_TYPE_SAFARI, BATTLE_TYPE_ROAMER,
} from './constants';
import { MOVE_NONE } from '../../../include/constants/moves';
import { PARTY_SIZE } from '../../../include/constants/global';
import { MAX_BATTLERS_COUNT } from './state';
import { runBattleScript, setupBattleScriptContext, getMoveEffectScriptOffset } from './script-interpreter';
import { resetAtkCancelerTracker } from '../../battle_util';
import { TurnValuesCleanUp } from './util';
// AUDIT FIX: static import of end-turn-effects (= avoids ESM dual-instance via
// dynamic async import). No circular dep: end-turn-effects → state; bridge → state.
import {
  resetFieldEndTurnEffectsState,
  resetBattlerEndTurnEffectsState,
  resetWishPerishSongState,
  DoFieldEndTurnEffects,
  DoBattlerEndTurnEffects,
  HandleWishPerishSongOnTurnEnd,
} from '../../battle_util';
// AUDIT FIX: static imports for HandleFaintedMonActions (= avoids dual-instance).
import {
  AbilityBattleEffects as AbilityBattleEffects_static,
  ABILITYEFFECT_INTIMIDATE1,
  ABILITYEFFECT_TRACE,
  ABILITYEFFECT_FORECAST,
  ABILITYEFFECT_ON_SWITCHIN,
  ABILITYEFFECT_SWITCH_IN_WEATHER,
  consumeAbilityWantedScript as consumeAbilityWantedScript_static,
} from '../../battle_util';
import {
  ItemBattleEffects as ItemBattleEffects_static,
  ITEMEFFECT_NORMAL as ITEMEFFECT_NORMAL_static,
  ITEMEFFECT_ON_SWITCH_IN as ITEMEFFECT_ON_SWITCH_IN_static,
  consumeItemWantedScript as consumeItemWantedScript_static,
} from '../../battle_util';
import { GetWhoStrikesFirst as GetWhoStrikesFirst_static } from '../../battle_ai_script_commands';
import { resolveDecompConstant, reverseDecompConstant } from '../../../harness/runtime/decomp-constants';
import { getMove } from '../data/game-data';
import {
  dequeueBattleEvent,
  clearBattleEventQueue,
  getBattleEventQueueSize,
  CONTROLLER_PRINTSTRING,
  CONTROLLER_PRINTSTRINGPLAYERONLY,
  type BattleEvent,
} from './battle-event-queue';
import { decodeBattleString, battleStringToPrinterText } from '../../battle_message';

// ─── Move result decoding (= 1:1 decomp battle.h MOVE_RESULT_*) ──────────

/** 1:1 decomp `MOVE_RESULT_*` masks (battle.h). */
const MOVE_RESULT_MISSED                = 1 << 0;
const MOVE_RESULT_SUPER_EFFECTIVE       = 1 << 1;
const MOVE_RESULT_NOT_VERY_EFFECTIVE    = 1 << 2;
const MOVE_RESULT_DOESNT_AFFECT_FOE     = 1 << 3;
const MOVE_RESULT_ONE_HIT_KO            = 1 << 4;
const MOVE_RESULT_FAILED                = 1 << 5;
const MOVE_RESULT_FOE_ENDURED           = 1 << 6;
const MOVE_RESULT_FOE_HUNG_ON           = 1 << 7;

/** Decode gMoveResultFlags → simple typeMul equivalent (0/0.5/1/2). */
function _decodeTypeMulFromResultFlags(flags: number): number {
  if (flags & MOVE_RESULT_DOESNT_AFFECT_FOE) return 0;
  if (flags & MOVE_RESULT_SUPER_EFFECTIVE)   return 2;
  if (flags & MOVE_RESULT_NOT_VERY_EFFECTIVE) return 0.5;
  return 1;
}

// ─── Effect resolution (= move's gBattleMoves[].effect → script label) ──

/** 1:1 decomp gBattleMoves[move].effect (EFFECT_HIT, EFFECT_SLEEP, etc.). */
function _resolveMoveEffect(moveId: number): number {
  // game-data uses MOVE_X enum keys; we have id, need to reverse lookup.
  // For most moves, getBattleMove(moveId).effect is the right path.
  // Try direct via game-data first.
  try {
    // Resolve numeric move id to enum name.
    const dataMod = (globalThis as { __game_data?: {
      moves?: Record<string, { effect?: string }>;
    } }).__game_data;
    if (!dataMod?.moves) return 0;
    // Scan moves for matching id (= slow but only at battle start).
    for (const [enumKey, mv] of Object.entries(dataMod.moves)) {
      const id = resolveDecompConstant(enumKey);
      if (id === moveId) {
        const effect = mv.effect ? resolveDecompConstant(mv.effect) : 0;
        return typeof effect === 'number' ? effect : 0;
      }
    }
  } catch { /* fallthrough */ }
  return 0;
}

// ─── Public API ─────────────────────────────────────────────────────────

/** Executes a move via the 1:1 decomp bytecode and returns the measurable outcomes.
 *
 *  Syncs HP/status of the PokemonInstance arguments into gBattleMons before, and restores
 *  after. Sets gBattlerAttacker = attackerBattlerId (default 0 for the player).
 *
 *  Returns:
 *   - damage: HP lost by the defender (= set by the bytecode datahpupdate).
 *   - typeMul: 0 / 0.5 / 1 / 2 according to gMoveResultFlags after the run.
 *   - missed: true if MOVE_RESULT_MISSED is set (= miss/failed).
 *   - fainted: true if the defender's hp dropped to 0.
 *   - bytecodeOpsCount: number of opcodes executed (debug).
 *
 *  If the script or the move data is missing: returns damage=0 missed=true.
 */
export function runMoveScriptViaBytecode(opts: {
  attacker: Pokemon;
  defender: Pokemon;
  attackerMoveIdx: number;
  attackerBattlerId?: number;  // 0 or 2 (player). Default 0.
  defenderBattlerId?: number;  // 1 or 3 (enemy). Default 1.
}): {
  ok: boolean;
  reason?: string;
  damage: number;
  typeMul: number;
  missed: boolean;
  fainted: boolean;
  bytecodeOpsCount: number;
  /** Messages decoded from the PRINTSTRING events. 1 entry per
   *  BtlController_EmitPrintString called during the bytecode. To show via
   *  ShowFieldMessage on the caller side (= 1:1 decomp `BufferStringBattle`). */
  messages?: string[];
  /** Total number of bytecode events enqueued (= debug). */
  eventsCount?: number;
  /** Full list of the drained events. Type CONTROLLER_*. Lets the caller
   *  process non-PRINTSTRING events (= PLAYSE for the audio engine, HIT_ANIMATION
   *  for sprite shake, etc.). */
  events?: BattleEvent[];
} {
  const attBId = opts.attackerBattlerId ?? 0;
  let defBId = opts.defenderBattlerId ?? 1;
  // Clear the queue before each run to avoid mixing events across turns.
  clearBattleEventQueue();
  // Numeric model: mon.moves[i] = MOVE_* id (number; 0 = MOVE_NONE).
  const moveId = opts.attacker.moves[opts.attackerMoveIdx];
  if (!moveId) {
    return { ok: false, reason: 'no move at index', damage: 0, typeMul: 1, missed: true, fainted: false, bytecodeOpsCount: 0, messages: [], eventsCount: 0 };
  }
  const effectId = _resolveMoveEffect(moveId);
  const scriptOffset = getMoveEffectScriptOffset(effectId);
  if (scriptOffset < 0) {
    return { ok: false, reason: `no script for effect ${effectId}`, damage: 0, typeMul: 1, missed: true, fainted: false, bytecodeOpsCount: 0, messages: [], eventsCount: 0 };
  }
  // 1:1 decomp: if the move target = USER (= self-heal/buff), set gBattlerTarget
  // = gBattlerAttacker. Otherwise: keep defender. Table gBattleMoves[move].target.
  // Enum resolution from the numeric id (reverseDecompConstant), zero Showdown.
  try {
    const moveData = getMove(reverseDecompConstant(moveId, 'MOVE_') ?? '');
    const targetField = moveData?.target;
    if (typeof targetField === 'string') {
      // 1:1 decomp include/constants/battle.h:96-103 MOVE_TARGET_*:
      // MOVE_TARGET_USER = 1<<4 = 16, MOVE_TARGET_USER_OR_SELECTED = 1<<1 = 2.
      // resolveDecompConstant does not contain these values (= manually in constants.ts),
      // so check the string directly.
      if (targetField === 'MOVE_TARGET_USER' || targetField === 'MOVE_TARGET_USER_OR_SELECTED') {
        defBId = attBId;  // self-target
      }
    }
  } catch { /* fallthrough */ }

  // Sync state HP from PokemonInstance into gBattleMons.
  // Note: gBattleMons is assumed already filled with species/stats/etc. via
  // fillActiveBattleMonsForBattleStart at battle setup. This just refreshes HP
  // to sync between turns (= damage propagated by the previous turn).
  gBattleMons[attBId].hp = opts.attacker.hp;
  gBattleMons[defBId].hp = opts.defender.hp;
  const defenderHpBefore = opts.defender.hp;

  // Setup battle state vars for bytecode.
  setBattlerAttacker(attBId);
  setBattlerTarget(defBId);
  setCurrentMove(moveId);
  setChosenMove(moveId);
  // 1:1 decomp: gCurrMovePos = attackerMoveIdx (= slot of the move used).
  setCurrMovePos(opts.attackerMoveIdx);
  setHitMarker(0);
  setMoveResultFlags(0);
  setBattleMoveDamage(0);
  setCritMultiplier(1);
  // 1:1 decomp `HandleAction_UseMove` (battle_util.c:91-97) — per-move init
  // BEFORE the jump `gBattlescriptCurrInstr = gBattleScriptsForMoveEffects[...]`
  // (battle_util.c:285). The bridge jumps straight to the effect script, so
  // these resets (done by HandleAction_UseMove in the real flow) MUST be
  // replicated here, otherwise the per-move state leaks from one move to the next
  // (dmgMultiplier/multiHit/dynamicBasePower stale → wrong damage). Real bug
  // (= bytecode = default engine since the flip). gCritMultiplier=1 above.
  gBattleScripting.dmgMultiplier = 1;          // battle_util.c:92
  setMultiHitCounter(0);                        // battle_util.c:95
  gBattleCommunication[MISS_TYPE] = 0;          // battle_util.c:96
  setChosenMovePos(opts.attackerMoveIdx);       // battle_util.c:97 (gChosenMovePos)
  // 1:1 decomp turn-start (battle_main.c:4928-4929) — gDynamicBasePower /
  // dynamicMoveType are reset to 0 at the start of the turn; the bridge runs a
  // move "in a fresh turn", so it resets here (the move's script re-sets them if
  // needed, e.g. Return/Frustration/Magnitude, BEFORE damagecalc).
  setDynamicBasePower(0);                        // battle_main.c:4928
  gBattleStruct.dynamicMoveType = 0;            // battle_main.c:4929
  setCurrentActionFuncId(0);  // = B_ACTION_USE_MOVE (= continue current move).
  // 1:1 decomp: if gBattleOutcome != 0, attackcanceler returns stayOnOpcode
  // forever. Reset every turn (= simulate fresh battle context).
  setBattleOutcome(0);
  gBattlerPartyIndexes[attBId] = 0;
  gBattlerPartyIndexes[defBId] = 0;
  resetAtkCancelerTracker();

  // Sync PP: attacker move PP from the numeric struct (mon.pp[]).
  for (let i = 0; i < 4; i++) {
    if (opts.attacker.moves[i]) {
      gBattleMons[attBId].pp[i] = opts.attacker.pp[i];
    }
  }

  // Run bytecode (fastForward = re-call until the end).
  const ctx = setupBattleScriptContext('BattleScript_EffectHit');
  if (!ctx) {
    return { ok: false, reason: 'setup ctx failed', damage: 0, typeMul: 1, missed: true, fainted: false, bytecodeOpsCount: 0, messages: [], eventsCount: 0 };
  }
  // Override scriptPtr to the actual move's effect script.
  ctx.scriptPtr = scriptOffset;

  let iters = 0;
  let opsCount = 0;
  let paused = runBattleScript(ctx);
  iters++;
  let lastPtr = ctx.scriptPtr;
  let stuck = 0;
  while (paused && iters < 200 && ctx.scriptPtr >= 0) {
    paused = runBattleScript(ctx);
    iters++;
    if (ctx.scriptPtr === lastPtr) {
      stuck++;
      if (stuck > 5) break;
    } else {
      stuck = 0;
      lastPtr = ctx.scriptPtr;
    }
  }
  void opsCount;

  // Sync gBattleMons HP back to the numeric Pokemon struct.
  opts.attacker.hp = gBattleMons[attBId].hp;
  opts.defender.hp = gBattleMons[defBId].hp;

  // Sync PP back.
  for (let i = 0; i < 4; i++) {
    if (opts.attacker.moves[i] && gBattleMons[attBId].pp[i] !== undefined) {
      opts.attacker.pp[i] = gBattleMons[attBId].pp[i];
    }
  }

  // Sync status1 back (= persist BURN/PSN/PAR/etc. beyond the battle). Numeric
  // model: mon.status is ALREADY the STATUS1_* bitfield (direct assignment).
  opts.attacker.status = gBattleMons[attBId].status1 >>> 0;
  opts.defender.status = gBattleMons[defBId].status1 >>> 0;

  const damage = defenderHpBefore - opts.defender.hp;
  const typeMul = _decodeTypeMulFromResultFlags(gMoveResultFlags);
  const missed = (gMoveResultFlags & (MOVE_RESULT_MISSED | MOVE_RESULT_FAILED)) !== 0;
  const fainted = opts.defender.hp <= 0;

  // Drain the queue of bytecode events produced by the BtlController_Emit*
  // called during runBattleScript. Decodes the PRINTSTRING events into English text
  // for ShowFieldMessage on the caller side.
  const messages: string[] = [];
  const allEvents: BattleEvent[] = [];
  while (getBattleEventQueueSize() > 0) {
    const ev = dequeueBattleEvent();
    if (!ev) break;
    allEvents.push(ev);
    if (ev.type === CONTROLLER_PRINTSTRING || ev.type === CONTROLLER_PRINTSTRINGPLAYERONLY) {
      const decoded = decodeBattleString(ev.stringId, ev.msgData);
      // #texts 1:1: preserves `\p`/`\l`/`{PAUSE N}` (= ▼ + wait A / timer depending on
      // the decomp end-of-message code) instead of stripping everything. The caller displays
      // via showBattleMessage which interprets these codes (animated printer).
      const clean = battleStringToPrinterText(decoded);
      if (clean.length > 0) messages.push(clean.trim());
    }
  }

  return {
    ok: true,
    damage,
    typeMul,
    missed,
    fainted,
    bytecodeOpsCount: iters,
    messages,
    eventsCount: allEvents.length,
    events: allEvents,
  };
}

/** Drains the WHOLE bytecode event queue and decodes the PRINTSTRING events into text.
 *  Useful for devtools (= scope.bytecode.drainEvents()) or for state machines
 *  that want to inspect post-exec without re-running the bytecode. */
export function drainBattleEventsAsText(): { messages: string[]; eventsCount: number; events: BattleEvent[] } {
  const messages: string[] = [];
  const events: BattleEvent[] = [];
  while (getBattleEventQueueSize() > 0) {
    const ev = dequeueBattleEvent();
    if (!ev) break;
    events.push(ev);
    if (ev.type === CONTROLLER_PRINTSTRING || ev.type === CONTROLLER_PRINTSTRINGPLAYERONLY) {
      const decoded = decodeBattleString(ev.stringId, ev.msgData);
      // #texts 1:1: preserves `\p`/`\l`/`{PAUSE N}` (= ▼ + wait A / timer depending on
      // the decomp end-of-message code) instead of stripping everything. The caller displays
      // via showBattleMessage which interprets these codes (animated printer).
      const clean = battleStringToPrinterText(decoded);
      if (clean.length > 0) messages.push(clean.trim());
    }
  }
  return { messages, eventsCount: events.length, events };
}

/** Re-export clear for devtools and for battle-flow.ts (= reset the queue at the start
 *  of a new turn to avoid mixing the events). */
export { clearBattleEventQueue };

// ─── HandleFaintedMonActions runner (Phase 1.4 L) ───────────────────────────

/** 1:1 decomp `HandleFaintedMonActions()` (battle_util.c:1877-1954).
 *  7-state machine for mid-turn KO handling:
 *
 *    case 0 : init (skip if SAFARI) + reset gAbsentBattlerFlags for mons available
 *    case 1 : find unscored fainted mon → exec BattleScript_GiveExp → state 2
 *    case 2 : OpponentSwitchInResetSentPokesToOpponentValue → next battler
 *             → state 1 (loop) or 3 (done)
 *    case 3 : init for the handle faint sub-loop
 *    case 4 : find fainted mon → exec BattleScript_HandleFaintedMon → state 5
 *    case 5 : next battler → state 4 (loop) or 6 (done)
 *    case 6 : check ABILITYEFFECT_INTIMIDATE1/TRACE/ITEMEFFECT_NORMAL(TRUE)/
 *             FORECAST → return TRUE if an effect (= exec their script via wantedScript)
 *    case 7 : break do-while → return FALSE
 *
 *  Loops until state == FAINTED_ACTIONS_MAX_CASE (=7) without interruption.
 *  For the caller: `let r; while (r = runHandleFaintedMonActionsViaBytecode())`. */
export function runHandleFaintedMonActionsViaBytecode(): {
  ok: boolean;
  phases: { phase: 'fainted'; label: string }[];
  messages: string[];
  events: BattleEvent[];
  eventsCount: number;
} {
  clearBattleEventQueue();
  const phases: { phase: 'fainted'; label: string }[] = [];

  const gs = (globalThis as { __battleState?: {
    gBattleStruct?: {
      faintedActionsState: number;
      faintedActionsBattlerId: number;
      givenExpMons: number;
    };
    gBattlersCount?: number;
    gAbsentBattlerFlags?: number;
    gBattleMons?: Array<{ hp: number }>;
    gBattlerPartyIndexes?: number[];
    gBattleTypeFlags?: number;
  } }).__battleState;
  if (!gs?.gBattleStruct) return { ok: false, phases, messages: [], events: [], eventsCount: 0 };

  const BATTLE_TYPE_SAFARI = 1 << 7;
  const FAINTED_ACTIONS_MAX_CASE = 7;
  const PARTY_SIZE = 6;
  const tf = gs.gBattleTypeFlags ?? 0;
  if (tf & BATTLE_TYPE_SAFARI) {
    return { ok: true, phases, messages: [], events: [], eventsCount: 0 };
  }

  const battlersCount = gs.gBattlersCount ?? 2;
  const bitTable = [1, 2, 4, 8];

  // Reset state machine at the start of the flow.
  gs.gBattleStruct.faintedActionsState = 0;

  // Static imports already at the top of the file (= avoid ESM dual-instance).
  const abe = { AbilityBattleEffects: AbilityBattleEffects_static,
                ABILITYEFFECT_INTIMIDATE1, ABILITYEFFECT_TRACE, ABILITYEFFECT_FORECAST,
                consumeAbilityWantedScript: consumeAbilityWantedScript_static };
  const ibe = { ItemBattleEffects: ItemBattleEffects_static, ITEMEFFECT_NORMAL: ITEMEFFECT_NORMAL_static,
                consumeItemWantedScript: consumeItemWantedScript_static };

  let safety = 0;
  while (safety++ < 100 && gs.gBattleStruct.faintedActionsState !== FAINTED_ACTIONS_MAX_CASE) {
    const s = gs.gBattleStruct.faintedActionsState;
    let returnedTrue = false;

    switch (s) {
      case 0: {
        // 1:1 decomp ll. 1886-1894: init + un-mark absent mons that have a party.
        gs.gBattleStruct.faintedActionsBattlerId = 0;
        gs.gBattleStruct.faintedActionsState = 1;
        for (let i = 0; i < battlersCount; i++) {
          if ((gs.gAbsentBattlerFlags ?? 0) & bitTable[i]) {
            // HasNoMonsToSwitch(i, PARTY_SIZE, PARTY_SIZE) — 1:1 stub via cmd-niveau-32.
            // Inline simple check: an available mon in its party + alive?
            const partyIdx = gs.gBattlerPartyIndexes?.[i] ?? 0;
            const partyMod = (i & 1) === 0
              ? (globalThis as { gPlayerParty?: Array<{ species?: number; hp?: number; isEgg?: number }> }).gPlayerParty
              : (globalThis as { gEnemyParty?: Array<{ species?: number; hp?: number; isEgg?: number }> }).gEnemyParty;
            let hasAlt = false;
            if (partyMod) {
              for (let j = 0; j < PARTY_SIZE; j++) {
                if (j === partyIdx) continue;
                const m = partyMod[j];
                if (m?.species && (m.hp ?? 0) > 0 && !m.isEgg) { hasAlt = true; break; }
              }
            }
            if (hasAlt) {
              setAbsentBattlerFlags((gs.gAbsentBattlerFlags ?? 0) & ~bitTable[i]);
            }
          }
        }
        // fall through (= continue while loop, next switch case 1).
        break;
      }

      case 1: {
        // 1:1 decomp ll. 1896-1909: find unscored fainted mon.
        let foundFainted = false;
        do {
          const b = gs.gBattleStruct.faintedActionsBattlerId;
          setBattlerTarget(b);
          setBattlerFainted(b);
          const partyIdx = gs.gBattlerPartyIndexes?.[b] ?? 0;
          const expBit = bitTable[partyIdx] ?? 1;
          if ((gs.gBattleMons?.[b]?.hp ?? 1) === 0
              && !((gs.gBattleStruct.givenExpMons ?? 0) & expBit)
              && !((gs.gAbsentBattlerFlags ?? 0) & bitTable[b])) {
            phases.push({ phase: 'fainted', label: 'BattleScript_GiveExp' });
            _runScriptSync('BattleScript_GiveExp');
            gs.gBattleStruct.faintedActionsState = 2;
            foundFainted = true;
            returnedTrue = true;
            break;
          }
        } while (++gs.gBattleStruct.faintedActionsBattlerId !== battlersCount);
        if (!foundFainted) {
          gs.gBattleStruct.faintedActionsState = 3;
        }
        break;
      }

      case 2: {
        // 1:1 decomp ll. 1911-1916: OpponentSwitchInReset + advance battler.
        const b: number = gs.gBattleStruct.faintedActionsBattlerId;
        // GET_BATTLER_SIDE(b) == OPPONENT (= b & 1).
        if ((b & 1) === 1) {
          // Inline OpponentSwitchInResetSentPokesToOpponentValue (= cmd-niveau-28 pattern).
          const flank = (b & 2) >>> 1;
          const sentPokes = (globalThis as { gSentPokesToOpponent?: number[] }).gSentPokesToOpponent;
          if (sentPokes) {
            sentPokes[flank] = 0;
            let bits = 0;
            for (let i = 0; i < battlersCount; i += 2) {
              if (!((gs.gAbsentBattlerFlags ?? 0) & bitTable[i])) {
                bits |= bitTable[gs.gBattlerPartyIndexes?.[i] ?? 0];
              }
            }
            sentPokes[flank] = bits;
          }
        }
        if (++gs.gBattleStruct.faintedActionsBattlerId === battlersCount) {
          gs.gBattleStruct.faintedActionsState = 3;
        } else {
          gs.gBattleStruct.faintedActionsState = 1;
        }
        break;
      }

      case 3: {
        // 1:1 decomp ll. 1918-1920: init for the handle faint sub-loop.
        gs.gBattleStruct.faintedActionsBattlerId = 0;
        gs.gBattleStruct.faintedActionsState = 4;
        // fall through
        break;
      }

      case 4: {
        // 1:1 decomp ll. 1922-1933: find fainted mon → handle.
        let foundFainted = false;
        do {
          const b = gs.gBattleStruct.faintedActionsBattlerId;
          setBattlerTarget(b);
          setBattlerFainted(b);
          if ((gs.gBattleMons?.[b]?.hp ?? 1) === 0
              && !((gs.gAbsentBattlerFlags ?? 0) & bitTable[b])) {
            phases.push({ phase: 'fainted', label: 'BattleScript_HandleFaintedMon' });
            _runScriptSync('BattleScript_HandleFaintedMon');
            gs.gBattleStruct.faintedActionsState = 5;
            foundFainted = true;
            returnedTrue = true;
            break;
          }
        } while (++gs.gBattleStruct.faintedActionsBattlerId !== battlersCount);
        if (!foundFainted) {
          gs.gBattleStruct.faintedActionsState = 6;
        }
        break;
      }

      case 5: {
        // 1:1 decomp ll. 1936-1939: advance battler.
        if (++gs.gBattleStruct.faintedActionsBattlerId === battlersCount) {
          gs.gBattleStruct.faintedActionsState = 6;
        } else {
          gs.gBattleStruct.faintedActionsState = 4;
        }
        break;
      }

      case 6: {
        // 1:1 decomp ll. 1942-1947: Intimidate/Trace/ITEMEFFECT_NORMAL TRUE/Forecast.
        const e1 = abe.AbilityBattleEffects(abe.ABILITYEFFECT_INTIMIDATE1, 0, 0, 0, 0);
        if (e1) {
          const label = abe.consumeAbilityWantedScript();
          if (label) { phases.push({ phase: 'fainted', label }); _runScriptSync(label); }
          returnedTrue = true;
          break;
        }
        const e2 = abe.AbilityBattleEffects(abe.ABILITYEFFECT_TRACE, 0, 0, 0, 0);
        if (e2) {
          const label = abe.consumeAbilityWantedScript();
          if (label) { phases.push({ phase: 'fainted', label }); _runScriptSync(label); }
          returnedTrue = true;
          break;
        }
        const e3 = ibe.ItemBattleEffects(ibe.ITEMEFFECT_NORMAL, 0, true);
        if (e3) {
          const label = ibe.consumeItemWantedScript();
          if (label) { phases.push({ phase: 'fainted', label }); _runScriptSync(label); }
          returnedTrue = true;
          break;
        }
        const e4 = abe.AbilityBattleEffects(abe.ABILITYEFFECT_FORECAST, 0, 0, 0, 0);
        if (e4) {
          const label = abe.consumeAbilityWantedScript();
          if (label) { phases.push({ phase: 'fainted', label }); _runScriptSync(label); }
          returnedTrue = true;
          break;
        }
        gs.gBattleStruct.faintedActionsState = 7;
        break;
      }
    }

    if (returnedTrue) {
      // Decomp return TRUE = caller must re-call. Our port = loop continues
      // to do the equivalent repeat call. Skip to next iter.
      continue;
    }
  }

  const drained = drainBattleEventsAsText();
  return {
    ok: true, phases,
    messages: drained.messages, events: drained.events, eventsCount: drained.eventsCount,
  };
}

// ─── BattleTurnPassed wrapper (Phase 1.4 L) ─────────────────────────────────

/** 1:1 decomp `BattleTurnPassed()` (battle_main.c:3956-4019).
 *  Caller (= battle-flow turn loop) calls it after the 2 moves of the turn. Encapsulates
 *  the whole end-of-turn phase:
 *
 *    1. TurnValuesCleanUp(TRUE)      → post-move quick cleanup
 *    2. DoFieldEndTurnEffects loop   → field timers / weather
 *    3. DoBattlerEndTurnEffects loop → per-battler effects
 *    4. HandleFaintedMonActions      → DEFERRED Phase 1.4+ (= partial port handle-action.ts)
 *    5. HandleWishPerishSongOnTurnEnd loop → wish/perish/arena
 *    6. TurnValuesCleanUp(FALSE)     → fresh turn cleanup (= decrement isFirstTurn)
 *    7. Clear HITMARKER bits NO_ATTACKSTRING/UNABLE_TO_USE_MOVE/PLAYER_FAINTED/PASSIVE_HP_UPDATE
 *    8. Reset gBattleScripting.animTurn/animTargetsHit/moveendState
 *    9. Reset gBattleMoveDamage + gMoveResultFlags + gBattleCommunication[0..4]
 *   10. If outcome != 0: set gCurrentActionFuncId = B_ACTION_FINISHED + return
 *   11. Increment battleTurnCounter + arenaTurnCounter (= cap 0xFF)
 *   12. Reset gChosenActionByBattler[i] + gChosenMoveByBattler[i] for all battlers
 *   13. Reset gBattleStruct.monToSwitchIntoId[i] = PARTY_SIZE (6) for MAX_BATTLERS
 *   14. Save gAbsentBattlerFlags → gBattleStruct.absentBattlerFlags
 *   15. BATTLE_TYPE_PALACE → exec BattleScript_PalacePrintFlavorText
 *   16. BATTLE_TYPE_ARENA + arenaTurnCounter==0 → exec BattleScript_ArenaTurnBeginning
 *
 *  Returns `{ phases, messages, events, outcome, battleEnded }` for the caller.
 *  If `battleEnded === true`, the caller must call the post-battle cleanup. */

/** 1:1 decomp `TryDoEventsBeforeFirstTurn` (battle_main.c:3845) reimplemented inline
 *  (like runHandleFaintedMonActionsViaBytecode): executes the abilities + items of
 *  SWITCH-IN when entering the battle — weather (Drizzle/Drought/Sand Stream), then
 *  ON_SWITCHIN (Intimidate, Trace, Forecast…) in speed order, then
 *  INTIMIDATE1/TRACE, then the switch-in items (White Herb…). Each effect sets
 *  a "wanted script" that is consumed + run via _runScriptSync; the English messages are drained
 *  for the state machine. To be called once on entry (before the 1st turn). */
export function runSwitchInEventsViaBytecode(): {
  ok: boolean; messages: string[]; events: BattleEvent[]; eventsCount: number;
} {
  clearBattleEventQueue();
  const gs = (globalThis as { __battleState?: { gBattlersCount?: number } }).__battleState;
  const battlersCount = gs?.gBattlersCount ?? 2;

  // Speed order (fastest first) — 1:1 decomp insertion sort ll.3854-3862.
  const order: number[] = [];
  for (let i = 0; i < battlersCount; i++) order.push(i);
  for (let i = 0; i < order.length - 1; i++) {
    for (let j = i + 1; j < order.length; j++) {
      if (GetWhoStrikesFirst_static(order[i], order[j], true) !== 0) {
        const t = order[i]; order[i] = order[j]; order[j] = t;
      }
    }
  }

  const runWanted = (): void => {
    const ab = consumeAbilityWantedScript_static(); if (ab) _runScriptSync(ab);
    const it = consumeItemWantedScript_static();    if (it) _runScriptSync(it);
  };

  // 1:1 TryDoEventsBeforeFirstTurn sequence.
  AbilityBattleEffects_static(ABILITYEFFECT_SWITCH_IN_WEATHER, 0, 0, 0, 0); runWanted();
  for (const b of order) { AbilityBattleEffects_static(ABILITYEFFECT_ON_SWITCHIN, b, 0, 0, 0); runWanted(); }
  AbilityBattleEffects_static(ABILITYEFFECT_INTIMIDATE1, 0, 0, 0, 0); runWanted();
  AbilityBattleEffects_static(ABILITYEFFECT_TRACE, 0, 0, 0, 0); runWanted();
  for (const b of order) { ItemBattleEffects_static(ITEMEFFECT_ON_SWITCH_IN_static, b, false); runWanted(); }

  const drained = drainBattleEventsAsText();
  return { ok: true, messages: drained.messages, events: drained.events, eventsCount: drained.eventsCount };
}

export function runBattleTurnPassedViaBytecode(): {
  ok: boolean;
  phases: { phase: 'field' | 'battler' | 'wishperish' | 'special'; label: string }[];
  messages: string[];
  events: BattleEvent[];
  eventsCount: number;
  outcome: number;
  battleEnded: boolean;
} {
  // Lazy imports via __battleState for cross-module mutations.
  const gs = (globalThis as { __battleState?: {
    gBattleStruct?: { arenaTurnCounter: number };
    gBattlersCount?: number;
    gAbsentBattlerFlags?: number;
    gBattleCommunication?: number[];
    getBattleOutcome?: () => number;
    gBattleTypeFlags?: number;
  } }).__battleState;
  const phases: { phase: 'field' | 'battler' | 'wishperish' | 'special'; label: string }[] = [];

  // Step 1: TurnValuesCleanUp(TRUE) — post-move quick cleanup.
  TurnValuesCleanUp(true);

  const outcomeAfterMoves = gs?.getBattleOutcome?.() ?? 0;

  // Step 2-3: DoFieldEndTurnEffects + DoBattlerEndTurnEffects (= via runEndTurnEffectsViaBytecode).
  // Note: the decomp `if (gBattleOutcome == 0)` gates these 2 phases. If outcome != 0
  // (= mon faints mid-turn), skip to HandleWishPerishSongOnTurnEnd.
  clearBattleEventQueue();

  if (outcomeAfterMoves === 0) {
    resetFieldEndTurnEffectsState();
    let safetyF = 0;
    let r = DoFieldEndTurnEffects();
    while (r && safetyF++ < 30) {
      phases.push({ phase: 'field', label: r.scriptLabel });
      _runScriptSync(r.scriptLabel);
      r = DoFieldEndTurnEffects();
    }

    resetBattlerEndTurnEffectsState();
    let safetyB = 0;
    let b = DoBattlerEndTurnEffects();
    while (b && safetyB++ < 100) {
      phases.push({ phase: 'battler', label: b.scriptLabel });
      _runScriptSync(b.scriptLabel);
      b = DoBattlerEndTurnEffects();
    }
  }

  // Step 4: HandleFaintedMonActions — DEFERRED Phase 1.4+ (= partial port
  // handle-action.ts:460-470). Skipped for now (= caller handles faint via
  // battle-flow state machine).

  // Step 5: HandleWishPerishSongOnTurnEnd loop.
  resetWishPerishSongState();
  let safetyW = 0;
  let w = HandleWishPerishSongOnTurnEnd();
  while (w && safetyW++ < 20) {
    phases.push({ phase: 'wishperish', label: w.scriptLabel });
    _runScriptSync(w.scriptLabel);
    w = HandleWishPerishSongOnTurnEnd();
  }

  // Step 6: TurnValuesCleanUp(FALSE) — fresh turn cleanup.
  TurnValuesCleanUp(false);

  // Step 7-9: reset markers + scripting + comm[0..4].
  // AUDIT BUG FIX: 4 HITMARKER constants hardcoded wrong + ESM dual-instance
  // (= the old `await import('./state')`) → static import at the top of the file
  // + correct values 1:1 battle.h:181-205.
  const HITMARKER_NO_ATTACKSTRING    = 1 << 9;
  const HITMARKER_UNABLE_TO_USE_MOVE = 1 << 19;
  const HITMARKER_PLAYER_FAINTED     = 1 << 22;
  const HITMARKER_PASSIVE_HP_UPDATE  = 1 << 20;
  const mask = ~(HITMARKER_NO_ATTACKSTRING | HITMARKER_UNABLE_TO_USE_MOVE
                 | HITMARKER_PLAYER_FAINTED | HITMARKER_PASSIVE_HP_UPDATE);
  setHitMarker(gHitMarker & mask);
  gBattleScripting.animTurn = 0;
  gBattleScripting.animTargetsHit = 0;
  gBattleScripting.moveendState = 0;
  setBattleMoveDamage(0);
  setMoveResultFlags(0);
  if (gs?.gBattleCommunication) {
    for (let i = 0; i < 5; i++) gs.gBattleCommunication[i] = 0;
  }

  // Step 10: check outcome != 0.
  const outcomeAfterEndTurn = gs?.getBattleOutcome?.() ?? 0;
  if (outcomeAfterEndTurn !== 0) {
    const B_ACTION_FINISHED = 0xC;
    setCurrentActionFuncId(B_ACTION_FINISHED);
    const drained = drainBattleEventsAsText();
    return {
      ok: true, phases, outcome: outcomeAfterEndTurn, battleEnded: true,
      messages: drained.messages, events: drained.events, eventsCount: drained.eventsCount,
    };
  }

  // Step 11: increment turn counters, capped at 0xFF.
  if (gBattleResults.battleTurnCounter < 0xFF) {
    gBattleResults.battleTurnCounter++;
    gBattleStruct.arenaTurnCounter++;
  }

  // Step 12: reset chosen actions/moves.
  const battlersCount = gs?.gBattlersCount ?? 2;
  const B_ACTION_NONE = 0xFF;
  for (let i = 0; i < battlersCount; i++) {
    gChosenActionByBattler[i] = B_ACTION_NONE;
    gChosenMoveByBattler[i] = MOVE_NONE;
  }

  // Step 13: reset gBattleStruct.monToSwitchIntoId.
  if (gBattleStruct.monToSwitchIntoId) {
    for (let i = 0; i < MAX_BATTLERS_COUNT; i++) {
      gBattleStruct.monToSwitchIntoId[i] = PARTY_SIZE;
    }
  }

  // Step 14: save absent battler flags.
  gBattleStruct.absentBattlerFlags = gs?.gAbsentBattlerFlags ?? 0;

  // Step 15-16: Palace/Arena special scripts.
  const tf = gs?.gBattleTypeFlags ?? 0;
  if (tf & BATTLE_TYPE_PALACE) {
    phases.push({ phase: 'special', label: 'BattleScript_PalacePrintFlavorText' });
    _runScriptSync('BattleScript_PalacePrintFlavorText');
  } else if ((tf & BATTLE_TYPE_ARENA) && gs?.gBattleStruct?.arenaTurnCounter === 0) {
    phases.push({ phase: 'special', label: 'BattleScript_ArenaTurnBeginning' });
    _runScriptSync('BattleScript_ArenaTurnBeginning');
  }

  // Drain events.
  const drained = drainBattleEventsAsText();
  return {
    ok: true, phases, outcome: 0, battleEnded: false,
    messages: drained.messages, events: drained.events, eventsCount: drained.eventsCount,
  };
}

// ─── Turn-start cleanup runner (Phase 1.4 L) ────────────────────────────────

/** 1:1 decomp `TurnValuesCleanUp(FALSE)` (battle_main.c:4857-4892).
 *  Caller (= battle-flow turn loop) calls this function at the START of each
 *  fresh turn to:
 *    - clear ProtectStruct entirely (= protected/endured + 18 other flags)
 *    - decrement isFirstTurn (= Speed Boost fires from turn 2)
 *    - decrement rechargeTimer + clear STATUS2_RECHARGE when it reaches 0
 *      (= Hyper Beam / Giga Impact / Frenzy Plant / Blast Burn / Hydro Cannon
 *      recovery)
 *    - clear STATUS2_SUBSTITUTE when substituteHP == 0
 *    - reset gSideTimers[0..1].followmeTimer
 *
 *  Note: `TurnValuesCleanUp(TRUE)` is called between the moves in the same turn
 *  to reset just `protected`/`endured`; for that case call the function
 *  directly via `util.ts`. */
export function runTurnStartCleanupViaBytecode(): void {
  TurnValuesCleanUp(false);
}

// ─── End-turn effects runner (Phase 1.4 L) ─────────────────────────────────

/** 1:1 decomp battle_util.c — full end-of-turn chain:
 *  1. DoFieldEndTurnEffects (Reflect/LightScreen/Mist/Safeguard/Wish/Weather)
 *  2. DoBattlerEndTurnEffects (Ingrain/Leech Seed/Poison/Burn/Wrap/Nightmare/etc.)
 *  3. HandleWishPerishSongOnTurnEnd (FutureSight trigger/PerishSong countdown)
 *
 *  For each effect, executes the bytecode script synchronously via
 *  runBattleScript then drains the messages. Caller (= battle-flow turn loop)
 *  calls this function AFTER executing the 2 moves of the turn.
 *
 *  Returns `{ phases, messages, events }` for debug/UI.
 *
 *  Note: safety bound of 30/100/20 iters per phase to avoid infinite loops
 *  (= should never happen, but safety net). */
export function runEndTurnEffectsViaBytecode(): {
  ok: boolean;
  phases: { phase: 'field' | 'battler' | 'wishperish'; label: string }[];
  messages: string[];
  events: BattleEvent[];
  eventsCount: number;
} {
  // Clear queue before each end-turn run.
  clearBattleEventQueue();
  const phases: { phase: 'field' | 'battler' | 'wishperish'; label: string }[] = [];

  // AUDIT BUG FIX: replaced the old dynamic `await import('./end-turn-effects')`
  // with the static imports at the top of the file. The dynamic import could
  // create a 2nd ESM instance (= bug 7/8 session 141) → gBattleStruct accessed
  // by DoBattlerEndTurnEffects was a different instance from the one exposed
  // on __battleState, causing a silent POISON case skip.

  // Phase 1 : field effects.
  resetFieldEndTurnEffectsState();
  let safetyF = 0;
  let r = DoFieldEndTurnEffects();
  while (r && safetyF++ < 30) {
    phases.push({ phase: 'field', label: r.scriptLabel });
    _runScriptSync(r.scriptLabel);
    r = DoFieldEndTurnEffects();
  }

  // Phase 2 : per-battler effects.
  resetBattlerEndTurnEffectsState();
  let safetyB = 0;
  let b = DoBattlerEndTurnEffects();
  while (b && safetyB++ < 100) {
    phases.push({ phase: 'battler', label: b.scriptLabel });
    _runScriptSync(b.scriptLabel);
    b = DoBattlerEndTurnEffects();
  }

  // Phase 3 : Wish/PerishSong/Arena.
  resetWishPerishSongState();
  let safetyW = 0;
  let w = HandleWishPerishSongOnTurnEnd();
  while (w && safetyW++ < 20) {
    phases.push({ phase: 'wishperish', label: w.scriptLabel });
    _runScriptSync(w.scriptLabel);
    w = HandleWishPerishSongOnTurnEnd();
  }

  // Drain events queue → English messages.
  const drained = drainBattleEventsAsText();
  return {
    ok: true,
    phases,
    messages: drained.messages,
    events: drained.events,
    eventsCount: drained.eventsCount,
  };
}

/** Internal helper: runs a bytecode script until the end (= fastForward).
 *  Mirror of the runMoveScriptViaBytecode logic but without the HP/PP/Mons sync. */
function _runScriptSync(label: string): void {
  const ctx = setupBattleScriptContext(label);
  if (!ctx) return;
  let iters = 0;
  let paused = runBattleScript(ctx);
  iters++;
  let lastPtr = ctx.scriptPtr;
  let stuck = 0;
  while (paused && iters < 200 && ctx.scriptPtr >= 0) {
    paused = runBattleScript(ctx);
    iters++;
    if (ctx.scriptPtr === lastPtr) {
      stuck++;
      if (stuck > 5) break;
    } else {
      stuck = 0;
      lastPtr = ctx.scriptPtr;
    }
  }
}

/** Refresh gBattleMons[bid].hp + pp from the numeric Pokemon struct. status1/
 *  statStages stay those of gBattleMons (authoritative during the battle). */
function _refreshBattleMonFromInstance(bid: number, inst: Pokemon): void {
  if (!gBattleMons[bid]) return;
  gBattleMons[bid].hp = inst.hp;
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    if (inst.moves[i] && gBattleMons[bid].pp[i] !== undefined) gBattleMons[bid].pp[i] = inst.pp[i];
  }
}

/** 1:1 decomp `OpponentHandleChooseMove` (battle_controller_opponent.c:1551),
 *  single-battle branch. Replaces the MVP `pickOpponentMove` ("Tutorial AI is
 *  dumb / first damaging move") with the real decomp behaviour:
 *
 *  - WILD (non TRAINER): RANDOM move skipping MOVE_NONE
 *    (= the branch `else { do { Random()%MAX_MON_MOVES } while NONE }`).
 *    The MVP's "first offensive move" was a DRIFT — the Emerald ROM
 *    picks at random.
 *  - TRAINER: BattleAI_SetupAIData(ALL_MOVES_MASK) + BattleAI_ChooseMoveOrAction()
 *    (= 1:1 AI scripts). FLEE/WATCH passed up to the caller.
 *
 *  Returns `{ action, index }`. index = move slot 0..3; -1 if unavailable
 *  (= the caller falls back to its legacy behaviour). Robust: any throw →
 *  index -1 (never crashes the battle). */
export function chooseOpponentMoveViaAI(opts: {
  opponent: Pokemon;
  player: Pokemon;
  opponentBattlerId?: number;
  playerBattlerId?: number;
  isTrainer?: boolean;
  trainerId?: number;
}): { action: 'move' | 'flee' | 'watch'; index: number } {
  try {
    const oppBId = opts.opponentBattlerId ?? 1;
    const pBId = opts.playerBattlerId ?? 0;

    const _slotEmpty = (i: number): boolean => {
      return !opts.opponent.moves[i];  // 0 = MOVE_NONE (numeric model)
    };

    // 1:1 decomp OpponentHandleChooseMove (battle_controller_opponent.c:1563):
    // the AI runs for TRAINER | FIRST_BATTLE | SAFARI | ROAMER; otherwise (a real
    // wild battle) = random move. The Birch tutorial is FIRST_BATTLE (wild)
    // → MUST run the AI (AI_SCRIPT_FIRST_BATTLE → script AI_FirstBattle: flees if
    // the HP of the AI TARGET = OUR mon ≤ 20% — if_hp_equal/less_than AI_TARGET 20).
    const tf = gBattleTypeFlags >>> 0;
    const aiDriven = opts.isTrainer
      || (tf & (BATTLE_TYPE_FIRST_BATTLE | BATTLE_TYPE_SAFARI | BATTLE_TYPE_ROAMER)) !== 0;

    if (!aiDriven) {
      // 1:1 decomp wild branch: random move, skip MOVE_NONE.
      let idx = 0;
      let tries = 0;
      do {
        idx = Random() % MAX_MON_MOVES;
        tries++;
      } while (_slotEmpty(idx) && tries < 256);
      if (_slotEmpty(idx)) return { action: 'move', index: -1 };
      return { action: 'move', index: idx };
    }

    // 1:1 decomp AI branch: needs the AI bytecode loaded (boot main.ts:170).
    if (!aiBytecodeLoaded()) return { action: 'move', index: -1 };

    _refreshBattleMonFromInstance(oppBId, opts.opponent);
    _refreshBattleMonFromInstance(pBId, opts.player);
    setActiveBattler(oppBId);
    setBattlerTarget(pBId);

    const prevTF = gBattleTypeFlags;
    // Real trainer → force TRAINER (BattleAI_SetupAIData reads gTrainers[id].aiFlags).
    // FIRST_BATTLE/SAFARI/ROAMER: their flag is already in gBattleTypeFlags and has
    // PRIORITY in BattleAI_SetupAIData (checked BEFORE the trainer fallback) → do NOT
    // overwrite it, or we would lose AI_SCRIPT_FIRST_BATTLE (→ the Zigzagoon would not flee).
    if (opts.isTrainer) setBattleTypeFlags((prevTF | BATTLE_TYPE_TRAINER) >>> 0);
    if (opts.trainerId != null) setTrainerBattleOpponentA(opts.trainerId);

    BattleAI_SetupAIData(ALL_MOVES_MASK);
    const chosen = BattleAI_ChooseMoveOrAction();

    setBattleTypeFlags(prevTF); // restore (1:1: flags not altered outside the AI setup)

    if (chosen === AI_CHOICE_FLEE) return { action: 'flee', index: -1 };
    if (chosen === AI_CHOICE_WATCH) return { action: 'watch', index: -1 };
    return { action: 'move', index: chosen };
  } catch (e) {
    console.warn('[ai] chooseOpponentMoveViaAI fallback:', e);
    return { action: 'move', index: -1 };
  }
}

/** Boot: loads the AI bytecode (= mirror of loadBattleScriptBytecode). */
export async function ensureAiBytecodeLoaded(): Promise<void> {
  if (!aiBytecodeLoaded()) await loadAiScriptBytecode();
}

// Used to avoid unused-import warning.
void MOVE_RESULT_ONE_HIT_KO;
void MOVE_RESULT_FOE_ENDURED;
void MOVE_RESULT_FOE_HUNG_ON;
void gBattleMoveDamage;
