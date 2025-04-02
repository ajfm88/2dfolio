/**
 * game/battle_setup.ts — PARTIAL MIRROR of `src/battle_setup.c` (decomp pokeemeraude).
 *
 * Slice T-A (single trainer flow, 2026-06-12):
 *   - EWRAM statics (:94-111) + 7 TrainerBattleParameter tables (:162-251).
 *   - TrainerBattleLoadArg8/16/32 (:969-982, nominal), SetU8/16/32/SetPtr (:1039-1057),
 *     TrainerBattleLoadArgs (:1059-1092) — adapted to the HIGH-LEVEL args of the transpiler
 *     (the decomp "pointers" = string labels; the byte-stream = the args array,
 *     1:1 structurally: same tables, same setters, same cursor).
 *   - BattleSetup_ConfigureTrainerBattle (:1103-1191) → returns the LABEL of the
 *     EventScript_* to jump to (transpiled trainer_battle.inc scripts present).
 *   - InitTrainerBattleVariables (:1018), SetMapVarsToTrainer (:1094),
 *     GetTrainerAFlag/GetTrainerBFlag (:984-992), IsPlayerDefeated (:994),
 *     ResetTrainerOpponentIds (:1012), GetTrainerBattleMode (:1230),
 *     SetBattledTrainersFlags (:1245), SetBattledTrainerFlag UNUSED (:1252 — debt),
 *     HasTrainerBeenFought/SetTrainerFlag/ClearTrainerFlag (:1257-1270),
 *     BattleSetup_GetScriptAddrAfterBattle (:1404),
 *     BattleSetup_GetTrainerPostBattleScript (:1412),
 *     ShowTrainerIntroSpeech (:1378, path outside Pyramid/Hill),
 *     ShowTrainerCantBattleSpeech (:1435), GetIntroSpeechOfApproachingTrainer,
 *     GetTrainerCantBattleSpeech, DoTrainerBattle (:459) + CB2_EndTrainerBattle (:1327).
 *
 * NOT HERE YET (debts T-B/T-C, see BACKLOG-TROUS-COMBAT.md):
 *   rematches (gRematchTable :260 + 18 fn :1546-1890), CB2_EndRematchBattle,
 *   BattleSetup_StartRematchBattle, ConfigureAndSetUpOneTrainerBattle (trainer_see),
 *   ConfigureTwoTrainersBattle/SetUpTwoTrainersBattle (2 approaches),
 *   GetTrainerFlagFromScriptPointer, Pyramid/Hill (frontier), gApproachingTrainerId
 *   (trainer_see not ported → the ==0 path everywhere).
 *
 * Real battle boot: BattleSetup_StartTrainerBattle (battle-setup-helpers.ts:290,
 * C5 validated) = BATTLE_TYPE_TRAINER + sTrainerADefeatSpeech + bootDecompBattleLoop
 * (CreateBattleStartTask + savedCallback back to the OW). DoTrainerBattle (:459) delegates.
 */

import {
  getText,
  getScriptImage, ScriptContext_SetupScript, LockPlayerFieldControls,
  type Opcode,
} from './script';
import { registerSpecial, makeByteVmTrainerArgSourceFromCursor } from './scrcmd';
import {
  TRAINER_ENCOUNTER_MUSIC_MALE, TRAINER_ENCOUNTER_MUSIC_FEMALE, TRAINER_ENCOUNTER_MUSIC_GIRL,
  TRAINER_ENCOUNTER_MUSIC_INTENSE, TRAINER_ENCOUNTER_MUSIC_COOL, TRAINER_ENCOUNTER_MUSIC_AQUA,
  TRAINER_ENCOUNTER_MUSIC_MAGMA, TRAINER_ENCOUNTER_MUSIC_SWIMMER, TRAINER_ENCOUNTER_MUSIC_TWINS,
  TRAINER_ENCOUNTER_MUSIC_ELITE_FOUR, TRAINER_ENCOUNTER_MUSIC_HIKER, TRAINER_ENCOUNTER_MUSIC_INTERVIEWER,
  TRAINER_ENCOUNTER_MUSIC_RICH,
} from '../include/constants/trainers';
import {
  MUS_ENCOUNTER_MALE, MUS_ENCOUNTER_FEMALE, MUS_ENCOUNTER_GIRL, MUS_ENCOUNTER_INTENSE,
  MUS_ENCOUNTER_COOL, MUS_ENCOUNTER_AQUA, MUS_ENCOUNTER_MAGMA, MUS_ENCOUNTER_SWIMMER,
  MUS_ENCOUNTER_TWINS, MUS_ENCOUNTER_ELITE_FOUR, MUS_ENCOUNTER_HIKER, MUS_ENCOUNTER_INTERVIEWER,
  MUS_ENCOUNTER_RICH, MUS_ENCOUNTER_SUSPICIOUS,
  // VIS-22: music of the legendary battles (BattleSetup_StartLegendaryBattle :513).
  MUS_VS_KYOGRE_GROUDON, MUS_VS_RAYQUAZA, MUS_VS_MEW, MUS_VS_REGI,
  MUS_RG_VS_DEOXYS, MUS_RG_VS_LEGEND,
} from '../include/constants/songs';
import { FlagSet, FlagClear, FlagGet, gSpecialVar, gSelectedObjectEvent } from './engine/script/script-vars';
import { parseValue } from './scrcmd';
import { ShowFieldMessage } from './field_message_box';
import { resolveTrainerNumId, ensureGTrainersLoaded } from './engine/battle/battle-trainer-data-bridge';
import {
  setTrainerBattleOpponentA, setTrainerBattleOpponentB, setBattleOutcome, gBattleOutcome,
} from './engine/battle/state';
import { IncrementGameStat, GetGameStat } from './field_player_avatar';
import { GAME_STAT_TOTAL_BATTLES, GAME_STAT_WILD_BATTLES, GAME_STAT_TRAINER_BATTLES } from '../include/constants/game_stat';
import { UpdateGymLeaderRematch } from './gym_leader_rematch';

// ─── Modes 1:1 decomp `include/battle_setup.h` (TRAINER_BATTLE_*) ───────────
export const TRAINER_BATTLE_SINGLE = 0;
export const TRAINER_BATTLE_CONTINUE_SCRIPT_NO_MUSIC = 1;
export const TRAINER_BATTLE_CONTINUE_SCRIPT = 2;
export const TRAINER_BATTLE_SINGLE_NO_INTRO_TEXT = 3;
export const TRAINER_BATTLE_DOUBLE = 4;
export const TRAINER_BATTLE_REMATCH = 5;
export const TRAINER_BATTLE_CONTINUE_SCRIPT_DOUBLE = 6;
export const TRAINER_BATTLE_REMATCH_DOUBLE = 7;
export const TRAINER_BATTLE_CONTINUE_SCRIPT_DOUBLE_NO_MUSIC = 8;
export const TRAINER_BATTLE_PYRAMID = 9;
export const TRAINER_BATTLE_SET_TRAINER_A = 10;
export const TRAINER_BATTLE_SET_TRAINER_B = 11;
export const TRAINER_BATTLE_HILL = 12;

/** 1:1 decomp `TRAINER_FLAGS_START` (constants/flags.h) = 0x500. */
const TRAINER_FLAGS_START = 1280;

// ─── Param types 1:1 decomp battle_setup.c:58-66 ────────────────────────────
const TRAINER_PARAM_LOAD_VAL_8BIT = 0;
const TRAINER_PARAM_LOAD_VAL_16BIT = 1;
const TRAINER_PARAM_LOAD_VAL_32BIT = 2;
const TRAINER_PARAM_CLEAR_VAL_8BIT = 3;
const TRAINER_PARAM_CLEAR_VAL_16BIT = 4;
const TRAINER_PARAM_CLEAR_VAL_32BIT = 5;
const TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR = 6;

// ─── Statics EWRAM 1:1 decomp battle_setup.c:94-111 ─────────────────────────
// The decomp's "u8*" for speech/script = string labels (high-level transpiler).
// sTrainerBattleEndScript = resume position of the map script (1:1: the address
// AFTER the args of the trainerbattle opcode, captured by LOAD_SCRIPT_RET_ADDR).
type ScriptPos = { opcodes: Opcode[]; idx: number };
// PARSED script context — trainer_see scaffolding LOCAL to this module (leftover of the
// parsed engine: makeStringArgSource captures the {opcodes, idx} position of the calling script). The
// 1:1 `ScriptContext` (byte-VM scriptPtr form) lives in script.ts; this one is distinct.
type ScriptContext = { scriptOpcodes: Opcode[] | null; scriptIdx: number };
/** Continuation pointer on the byte-VM side (global image cursor {buf, off}).
 *  sTrainerBattleEndScript / *BattleScriptRetAddr can hold THIS form (byte-VM)
 *  OR ScriptPos (parsed engine) OR string (label) — only one engine active at a time. */
type BvScriptPtr = { buf: Uint8Array; off: number };
type TrainerContinuation = string | ScriptPos | BvScriptPtr | null;
type TrainerVarKey =
  | 'sTrainerBattleMode' | 'gTrainerBattleOpponent_A' | 'gTrainerBattleOpponent_B'
  | 'sTrainerObjectEventLocalId'
  | 'sTrainerAIntroSpeech' | 'sTrainerBIntroSpeech'
  | 'sTrainerADefeatSpeech' | 'sTrainerBDefeatSpeech'
  | 'sTrainerVictorySpeech' | 'sTrainerCannotBattleSpeech'
  | 'sTrainerABattleScriptRetAddr' | 'sTrainerBBattleScriptRetAddr'
  | 'sTrainerBattleEndScript';

let sTrainerBattleMode = 0;
/** 1:1 decomp `gPartnerTrainerId` (battle_setup.c:97) — multi/partner, debt. */
export let gPartnerTrainerId = 0;
let sTrainerObjectEventLocalId = 0;
let sTrainerAIntroSpeech: string | null = null;
let sTrainerBIntroSpeech: string | null = null;
let sTrainerADefeatSpeech: string | null = null;
let sTrainerBDefeatSpeech: string | null = null;
let sTrainerVictorySpeech: string | null = null;
let sTrainerCannotBattleSpeech: string | null = null;
let sTrainerBattleEndScript: TrainerContinuation = null;
let sTrainerABattleScriptRetAddr: TrainerContinuation = null;
let sTrainerBBattleScriptRetAddr: TrainerContinuation = null;
let sShouldCheckTrainerBScript = false;
let sNoOfPossibleTrainerRetScripts = 0;
/** trainer_see bridge (owning module of gApproachingTrainers/gApproachingTrainerId/
 *  gNoOfApproachingTrainers/gWhichTrainerToFaceAfterBattle). Set by trainer_see at
 *  load time (import trainer_see→battle_setup; the reverse direction goes through this
 *  globalThis bridge to break the ESM cycle). */
interface TrainerSeeBridge {
  GetNoOfApproachingTrainers(): number;
  GetApproachingTrainerId(): number;
  GetApproachingTrainerObjectEventId(i: number): number;
  GetApproachingTrainerScriptOff(i: number): number;
  DidTrainerApproachPlayer(): boolean;
  SetWhichTrainerToFaceAfterBattle(v: number): void;
}
function _trainerSee(): TrainerSeeBridge | undefined {
  return (globalThis as { __trainerSee?: TrainerSeeBridge }).__trainerSee;
}
/** 1:1 decomp `gApproachingTrainerId` (trainer_see.c). Read via the bridge (0 until
 *  trainer_see has populated anything). */
function gApproachingTrainerId_(): number { return _trainerSee()?.GetApproachingTrainerId() ?? 0; }
/** 1:1 decomp `gNoOfApproachingTrainers` (trainer_see.c). */
function gNoOfApproachingTrainers_(): number { return _trainerSee()?.GetNoOfApproachingTrainers() ?? 0; }
/** 1:1 decomp `gWhichTrainerToFaceAfterBattle` (trainer_see.c:56 = owning module).
 *  battle_setup WRITES it (as the decomp does) via the bridge; trainer_see reads it in
 *  PlayerFaceTrainerAfterBattle. */
function setWhichTrainerToFaceAfterBattle_(v: number): void {
  _trainerSee()?.SetWhichTrainerToFaceAfterBattle(v);
}

/** Local mirror of gTrainerBattleOpponent_A (the canonical copy lives in state.ts via
 *  setTrainerBattleOpponentA — GetTrainerFlag of specials-registry reads it through
 *  __battleStateMutators). We keep a readable copy here for GetTrainerAFlag. */
let _trainerBattleOpponentA = 0;
/** Local mirror of gTrainerBattleOpponent_B (canonical = state.ts, written via
 *  setTrainerBattleOpponentB). Readable copy here for GetTrainerBFlag /
 *  SetBattledTrainersFlags — same scheme as _A (1:1: these 2 globals live
 *  together in battle_setup.c; the battle engine reads state.ts). */
let _trainerBattleOpponentB = 0;

// ─── SetU8/SetU16/SetU32/SetPtr 1:1 decomp :1039-1057 (varPtr → varKey) ─────
function SetU8(key: TrainerVarKey, value: number): void { _setVar(key, value & 0xFF); }
function SetU16(key: TrainerVarKey, value: number): void { _setVar(key, value & 0xFFFF); }
function SetU32(key: TrainerVarKey, value: number): void { _setVar(key, value >>> 0); }
function SetPtr(key: TrainerVarKey, value: TrainerContinuation): void { _setVar(key, value); }

function _setVar(key: TrainerVarKey, value: number | TrainerContinuation): void {
  switch (key) {
    case 'sTrainerBattleMode': sTrainerBattleMode = value as number; break;
    case 'gTrainerBattleOpponent_A':
      _trainerBattleOpponentA = value as number;
      setTrainerBattleOpponentA(value as number);
      break;
    case 'gTrainerBattleOpponent_B':
      _trainerBattleOpponentB = value as number;
      setTrainerBattleOpponentB(value as number);
      break;
    case 'sTrainerObjectEventLocalId': sTrainerObjectEventLocalId = value as number; break;
    case 'sTrainerAIntroSpeech': sTrainerAIntroSpeech = value as string | null; break;
    case 'sTrainerBIntroSpeech': sTrainerBIntroSpeech = value as string | null; break;
    case 'sTrainerADefeatSpeech': sTrainerADefeatSpeech = value as string | null; break;
    case 'sTrainerBDefeatSpeech': sTrainerBDefeatSpeech = value as string | null; break;
    case 'sTrainerVictorySpeech': sTrainerVictorySpeech = value as string | null; break;
    case 'sTrainerCannotBattleSpeech': sTrainerCannotBattleSpeech = value as string | null; break;
    case 'sTrainerABattleScriptRetAddr': sTrainerABattleScriptRetAddr = value as TrainerContinuation; break;
    case 'sTrainerBBattleScriptRetAddr': sTrainerBBattleScriptRetAddr = value as TrainerContinuation; break;
    case 'sTrainerBattleEndScript': sTrainerBattleEndScript = value as TrainerContinuation; break;
  }
}

// ─── Param tables 1:1 decomp battle_setup.c:162-251 (EXACT field order) ──
interface TrainerBattleParameter { varKey: TrainerVarKey; ptrType: number; }

const sOrdinaryBattleParams: TrainerBattleParameter[] = [
  { varKey: 'sTrainerBattleMode',           ptrType: TRAINER_PARAM_LOAD_VAL_8BIT },
  { varKey: 'gTrainerBattleOpponent_A',     ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerObjectEventLocalId',   ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerAIntroSpeech',         ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerADefeatSpeech',        ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerVictorySpeech',        ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerCannotBattleSpeech',   ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerABattleScriptRetAddr', ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerBattleEndScript',      ptrType: TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR },
];

const sContinueScriptBattleParams: TrainerBattleParameter[] = [
  { varKey: 'sTrainerBattleMode',           ptrType: TRAINER_PARAM_LOAD_VAL_8BIT },
  { varKey: 'gTrainerBattleOpponent_A',     ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerObjectEventLocalId',   ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerAIntroSpeech',         ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerADefeatSpeech',        ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerVictorySpeech',        ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerCannotBattleSpeech',   ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerABattleScriptRetAddr', ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerBattleEndScript',      ptrType: TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR },
];

const sDoubleBattleParams: TrainerBattleParameter[] = [
  { varKey: 'sTrainerBattleMode',           ptrType: TRAINER_PARAM_LOAD_VAL_8BIT },
  { varKey: 'gTrainerBattleOpponent_A',     ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerObjectEventLocalId',   ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerAIntroSpeech',         ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerADefeatSpeech',        ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerVictorySpeech',        ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerCannotBattleSpeech',   ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerABattleScriptRetAddr', ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerBattleEndScript',      ptrType: TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR },
];

const sOrdinaryNoIntroBattleParams: TrainerBattleParameter[] = [
  { varKey: 'sTrainerBattleMode',           ptrType: TRAINER_PARAM_LOAD_VAL_8BIT },
  { varKey: 'gTrainerBattleOpponent_A',     ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerObjectEventLocalId',   ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerAIntroSpeech',         ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerADefeatSpeech',        ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerVictorySpeech',        ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerCannotBattleSpeech',   ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerABattleScriptRetAddr', ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerBattleEndScript',      ptrType: TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR },
];

const sContinueScriptDoubleBattleParams: TrainerBattleParameter[] = [
  { varKey: 'sTrainerBattleMode',           ptrType: TRAINER_PARAM_LOAD_VAL_8BIT },
  { varKey: 'gTrainerBattleOpponent_A',     ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerObjectEventLocalId',   ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerAIntroSpeech',         ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerADefeatSpeech',        ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerVictorySpeech',        ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerCannotBattleSpeech',   ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerABattleScriptRetAddr', ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerBattleEndScript',      ptrType: TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR },
];

const sTrainerBOrdinaryBattleParams: TrainerBattleParameter[] = [
  { varKey: 'sTrainerBattleMode',           ptrType: TRAINER_PARAM_LOAD_VAL_8BIT },
  { varKey: 'gTrainerBattleOpponent_B',     ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerObjectEventLocalId',   ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerBIntroSpeech',         ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerBDefeatSpeech',        ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerVictorySpeech',        ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerCannotBattleSpeech',   ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerBBattleScriptRetAddr', ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerBattleEndScript',      ptrType: TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR },
];

const sTrainerBContinueScriptBattleParams: TrainerBattleParameter[] = [
  { varKey: 'sTrainerBattleMode',           ptrType: TRAINER_PARAM_LOAD_VAL_8BIT },
  { varKey: 'gTrainerBattleOpponent_B',     ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerObjectEventLocalId',   ptrType: TRAINER_PARAM_LOAD_VAL_16BIT },
  { varKey: 'sTrainerBIntroSpeech',         ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerBDefeatSpeech',        ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerVictorySpeech',        ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerCannotBattleSpeech',   ptrType: TRAINER_PARAM_CLEAR_VAL_32BIT },
  { varKey: 'sTrainerBBattleScriptRetAddr', ptrType: TRAINER_PARAM_LOAD_VAL_32BIT },
  { varKey: 'sTrainerBattleEndScript',      ptrType: TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR },
];

// ─── High-level args: numeric value vs string label ────────────────────

/** trainerbattle args source (path A): abstracts the args flow so that the PARSED ENGINE
 *  (string[]) AND the BYTE-VM (binary cursor) share the SAME byType tables
 *  + the SAME mode switch. u8/u16 consume a value; ptr32 = speech (label) or
 *  ret-addr-script (continuation) depending on the key; retAddr captures the resume point without consuming. */
export interface TrainerArgSource {
  u8(): number;
  u16(key: TrainerVarKey): number;
  ptr32(key: TrainerVarKey): TrainerContinuation;
  retAddr(): TrainerContinuation;
}

/** 1:1 decomp `TrainerBattleLoadArgs(specs, data)` (battle_setup.c:1059-1092).
 *  LOAD_* consumes a value from the source, CLEAR_* does not consume one,
 *  LOAD_SCRIPT_RET_ADDR captures the resume position, then RETURN. */
function TrainerBattleLoadArgs(specs: TrainerBattleParameter[], src: TrainerArgSource): void {
  for (const spec of specs) {
    switch (spec.ptrType) {
      case TRAINER_PARAM_LOAD_VAL_8BIT:  SetU8(spec.varKey, src.u8() & 0xFF); break;
      case TRAINER_PARAM_LOAD_VAL_16BIT: SetU16(spec.varKey, src.u16(spec.varKey)); break;
      case TRAINER_PARAM_LOAD_VAL_32BIT: SetPtr(spec.varKey, src.ptr32(spec.varKey)); break;
      case TRAINER_PARAM_CLEAR_VAL_8BIT:  SetU8(spec.varKey, 0); break;
      case TRAINER_PARAM_CLEAR_VAL_16BIT: SetU16(spec.varKey, 0); break;
      case TRAINER_PARAM_CLEAR_VAL_32BIT: SetPtr(spec.varKey, null); break;
      case TRAINER_PARAM_LOAD_SCRIPT_RET_ADDR: SetPtr(spec.varKey, src.retAddr()); return;
    }
  }
}

/** string[] source (parsed engine) — 1:1 of the old behaviour (resolveTrainerNumId
 *  for the opponent, string labels for the ptrs, {opcodes,idx} for the resume). */
function makeStringArgSource(args: string[], ctx: ScriptContext): TrainerArgSource {
  let i = 0;
  return {
    u8: () => parseValue(args[i++] ?? '0') & 0xFF,
    u16: (key) => (key === 'gTrainerBattleOpponent_A' || key === 'gTrainerBattleOpponent_B')
      ? resolveTrainerNumId(args[i++] ?? '0') & 0xFFFF
      : parseValue(args[i++] ?? '0') & 0xFFFF,
    ptr32: () => { const a = args[i++]; return a && a !== '0' && a !== 'NULL' ? a : null; },
    retAddr: () => (ctx.scriptOpcodes ? { opcodes: ctx.scriptOpcodes, idx: ctx.scriptIdx } : null),
  };
}

// ─── Helpers 1:1 ─────────────────────────────────────────────────────────────

/** 1:1 decomp `GetTrainerAFlag()` (battle_setup.c:984). */
function GetTrainerAFlag(): number { return TRAINER_FLAGS_START + _trainerBattleOpponentA; }
/** 1:1 decomp `GetTrainerBFlag()` (battle_setup.c:989). */
export function GetTrainerBFlag(): number { return TRAINER_FLAGS_START + _trainerBattleOpponentB; }

/** 1:1 decomp `IsPlayerDefeated(battleOutcome)` (battle_setup.c:994-1010). */
export function IsPlayerDefeated(battleOutcome: number): boolean {
  switch (battleOutcome) {
    case 2: /* B_OUTCOME_LOST */
    case 3: /* B_OUTCOME_DREW */
      return true;
    default:
      return false;
  }
}

/** 1:1 decomp `ResetTrainerOpponentIds()` (battle_setup.c:1012). */
export function ResetTrainerOpponentIds(): void {
  _setVar('gTrainerBattleOpponent_A', 0);
  _setVar('gTrainerBattleOpponent_B', 0);
}

/** 1:1 decomp `InitTrainerBattleVariables()` (battle_setup.c:1018-1037). */
function InitTrainerBattleVariables(): void {
  sTrainerBattleMode = 0;
  if (gApproachingTrainerId_() === 0) {
    sTrainerAIntroSpeech = null;
    sTrainerADefeatSpeech = null;
    sTrainerABattleScriptRetAddr = null;
  } else {
    sTrainerBIntroSpeech = null;
    sTrainerBDefeatSpeech = null;
    sTrainerBBattleScriptRetAddr = null;
  }
  sTrainerObjectEventLocalId = 0;
  sTrainerVictorySpeech = null;
  sTrainerCannotBattleSpeech = null;
  sTrainerBattleEndScript = null;
}

/** 1:1 decomp `SetMapVarsToTrainer()` (battle_setup.c:1094-1101).
 *  gSelectedObjectEvent (= GetObjectEventIdByLocalIdAndMap): debt — the
 *  talk-direct flow already sets LastTalked; we only overwrite if a localId is given. */
function SetMapVarsToTrainer(): void {
  if (sTrainerObjectEventLocalId !== 0) {
    gSpecialVar.LastTalked = sTrainerObjectEventLocalId;
  }
}

/** 1:1 decomp `BattleSetup_ConfigureTrainerBattle(data)` (battle_setup.c:1103-1191).
 *  `data` = high-level args (generic form [mode, trainer, localId, ptr1…]).
 *  Returns the LABEL of the EventScript_* to run (or null for SET_TRAINER_A/B).
 *  @body-parity-ok wrapper to configureTrainerBattleCore (:389), full mode switch */
export function BattleSetup_ConfigureTrainerBattle(args: string[], ctx: ScriptContext): string | null {
  return configureTrainerBattleCore(parseValue(args[0] ?? '0') & 0xFF, makeStringArgSource(args, ctx));
}

/** Core 1:1 `BattleSetup_ConfigureTrainerBattle` (battle_setup.c:1103) — PATH A:
 *  takes the MODE (already peeked) + a TrainerArgSource (parsed string[] OR byte-VM cursor).
 *  Returns the LABEL of the EventScript_* to run (or null for SET_TRAINER_A/B). */
export function configureTrainerBattleCore(mode: number, src: TrainerArgSource): string | null {
  InitTrainerBattleVariables();
  sTrainerBattleMode = mode;

  // Preload: gTrainers/parties (async) ready before dotrainerbattle.
  void ensureGTrainersLoaded().catch(() => { /* warn at boot if it fails */ });

  switch (sTrainerBattleMode) {
    case TRAINER_BATTLE_SINGLE_NO_INTRO_TEXT:
      TrainerBattleLoadArgs(sOrdinaryNoIntroBattleParams, src);
      return 'EventScript_DoNoIntroTrainerBattle';
    case TRAINER_BATTLE_DOUBLE:
      TrainerBattleLoadArgs(sDoubleBattleParams, src);
      SetMapVarsToTrainer();
      return 'EventScript_TryDoDoubleTrainerBattle';
    case TRAINER_BATTLE_CONTINUE_SCRIPT:
      if (gApproachingTrainerId_() === 0) {
        TrainerBattleLoadArgs(sContinueScriptBattleParams, src);
        SetMapVarsToTrainer();
      } else {
        TrainerBattleLoadArgs(sTrainerBContinueScriptBattleParams, src);
      }
      return 'EventScript_TryDoNormalTrainerBattle';
    case TRAINER_BATTLE_CONTINUE_SCRIPT_NO_MUSIC:
      TrainerBattleLoadArgs(sContinueScriptBattleParams, src);
      SetMapVarsToTrainer();
      return 'EventScript_TryDoNormalTrainerBattle';
    case TRAINER_BATTLE_CONTINUE_SCRIPT_DOUBLE:
    case TRAINER_BATTLE_CONTINUE_SCRIPT_DOUBLE_NO_MUSIC:
      TrainerBattleLoadArgs(sContinueScriptDoubleBattleParams, src);
      SetMapVarsToTrainer();
      return 'EventScript_TryDoDoubleTrainerBattle';
    case TRAINER_BATTLE_REMATCH_DOUBLE:
      TrainerBattleLoadArgs(sDoubleBattleParams, src);
      SetMapVarsToTrainer();
      // 1:1 :1140 gTrainerBattleOpponent_A = GetRematchTrainerId(gTrainerBattleOpponent_A).
      _setVar('gTrainerBattleOpponent_A', GetRematchTrainerId(_trainerBattleOpponentA));
      return 'EventScript_TryDoDoubleRematchBattle';
    case TRAINER_BATTLE_REMATCH:
      TrainerBattleLoadArgs(sOrdinaryBattleParams, src);
      SetMapVarsToTrainer();
      // 1:1 :1145 gTrainerBattleOpponent_A = GetRematchTrainerId(gTrainerBattleOpponent_A).
      _setVar('gTrainerBattleOpponent_A', GetRematchTrainerId(_trainerBattleOpponentA));
      return 'EventScript_TryDoRematchBattle';
    case TRAINER_BATTLE_SET_TRAINER_A:
      TrainerBattleLoadArgs(sOrdinaryBattleParams, src);
      return null;
    case TRAINER_BATTLE_SET_TRAINER_B:
      TrainerBattleLoadArgs(sTrainerBOrdinaryBattleParams, src);
      return null;
    // TRAINER_BATTLE_PYRAMID / TRAINER_BATTLE_HILL: frontier, debt T-C (:1147-1178).
    default:
      if (gApproachingTrainerId_() === 0) {
        TrainerBattleLoadArgs(sOrdinaryBattleParams, src);
        SetMapVarsToTrainer();
      } else {
        TrainerBattleLoadArgs(sTrainerBOrdinaryBattleParams, src);
      }
      return 'EventScript_TryDoNormalTrainerBattle';
  }
}

/** 1:1 decomp `GetTrainerBattleMode()` (battle_setup.c:1230). */
export function GetTrainerBattleMode(): number { return sTrainerBattleMode; }

/** 1:1 decomp `SetBattledTrainersFlags()` (battle_setup.c:1245-1250). */
export function SetBattledTrainersFlags(): void {
  if (_trainerBattleOpponentB !== 0) FlagSet(GetTrainerBFlag());
  FlagSet(GetTrainerAFlag());
}
// NOT PORTED (intentional): `SetBattledTrainerFlag` (battle_setup.c:1252) is
// marked UNUSED in the decomp (outside the call graph).

/** 1:1 decomp `HasTrainerBeenFought(trainerId)` (battle_setup.c:1257). */
export function HasTrainerBeenFought(trainerId: number): boolean {
  return !!FlagGet(TRAINER_FLAGS_START + trainerId);
}
/** 1:1 decomp `SetTrainerFlag(trainerId)` (battle_setup.c:1262). */
export function SetTrainerFlag(trainerId: number): void {
  FlagSet(TRAINER_FLAGS_START + trainerId);
}
/** 1:1 decomp `ClearTrainerFlag(trainerId)` (battle_setup.c:1267) :
 *    `FlagClear(TRAINER_FLAGS_START + trainerId);`
 *  FIX: used a `__FlagClear` hook that was NEVER wired → silent `if (fc)` no-op
 *  (the trainer flag was never cleared, unlike SetTrainerFlag which works via FlagSet).
 *  FlagClear is now imported (same module as FlagSet), consistent + 1:1. */
export function ClearTrainerFlag(trainerId: number): void {
  FlagClear(TRAINER_FLAGS_START + trainerId);
}

/** 1:1 decomp `static void TryUpdateGymLeaderRematchFromWild(void)` (battle_setup.c:956-960). */
export function TryUpdateGymLeaderRematchFromWild(): void {
  if (GetGameStat(GAME_STAT_WILD_BATTLES) % 60 === 0)
    UpdateGymLeaderRematch();
}

/** Stats+rematch hook for wild battles (1:1 battle_setup.c:415-418/:495-498:
 *  IncrementGameStat TOTAL/WILD + TryUpdateGymLeaderRematchFromWild). globalThis
 *  bridge: battle-setup-helpers/wild_encounter cannot import battle_setup
 *  (scrcmd ⇄ battle_setup cycle, see lesson P2.3).
 *  IncrementDailyWildBattles = 1:1 :417 (TV debt settled). */
export function WildBattleStatsHook(): void {
  IncrementGameStat(GAME_STAT_TOTAL_BATTLES);
  IncrementGameStat(GAME_STAT_WILD_BATTLES);
  IncrementDailyWildBattles();
  TryUpdateGymLeaderRematchFromWild();
}
(globalThis as Record<string, unknown>).__WildBattleStatsHook = WildBattleStatsHook;

/** 1:1 decomp `static void TryUpdateGymLeaderRematchFromTrainer(void)` (battle_setup.c:962-966). */
export function TryUpdateGymLeaderRematchFromTrainer(): void {
  if (GetGameStat(GAME_STAT_TRAINER_BATTLES) % 20 === 0)
    UpdateGymLeaderRematch();
}

/** 1:1 decomp `DoTrainerBattle()` (battle_setup.c:459-465):
 *  CreateBattleStartTask(GetTrainerBattleTransition(), 0) + stats + rematch update.
 *  Our port: BattleSetup_StartTrainerBattle (battle-setup-helpers.ts:290, C5
 *  validated) = BATTLE_TYPE_TRAINER + sTrainerADefeatSpeech + bootDecompBattleLoop
 *  (transition + savedCallback back to the OW). Stats + rematch paid 1:1 (:462-464). */
export function DoTrainerBattle(): void {
  BattleSetup_StartTrainerBattle(sTrainerADefeatSpeech ?? undefined);
  IncrementGameStat(GAME_STAT_TOTAL_BATTLES);
  IncrementGameStat(GAME_STAT_TRAINER_BATTLES);
  TryUpdateGymLeaderRematchFromTrainer();
}

/** 1:1 decomp `CB2_EndTrainerBattle()` (battle_setup.c:1327-1349) — the
 *  POST-battle part on the flags/match-call side. The OW return + WhiteOut (defeated) are
 *  handled by the boot's savedCallback (battle-decomp-loop.ts:471-519, net-effect
 *  C4 committed); here we apply the rest 1:1: victory (outside SECRET_BASE) →
 *  RegisterTrainerInMatchCall (debt T-B) + SetBattledTrainersFlags. */
export function CB2_EndTrainerBattle(): void {
  if (!IsPlayerDefeated(gBattleOutcome)) {
    // 1:1 :1345-1346 RegisterTrainerInMatchCall + SetBattledTrainersFlags.
    RegisterTrainerInMatchCall();
    SetBattledTrainersFlags();
  }
}

// ─── Speeches (battle_setup.c:1378-1438 + :1496-1540) ───────────────────────

/** 1:1 decomp `ReturnEmptyStringIfNull(string)` (battle_setup.c:1501-1508):
 *  NULL → gText_EmptyString2 (the caller shows an empty msgbox, no skip). */
function ReturnEmptyStringIfNull(label: string | null): string {
  return label === null ? 'gText_EmptyString2' : label;
}

/** 1:1 decomp `GetIntroSpeechOfApproachingTrainer()` (battle_setup.c:1509-1515) —
 *  outside trainer_see (=0): speech A. (B = 2 approaching trainers, trainer_see debt.) */
function GetIntroSpeechOfApproachingTrainer(): string {
  return gApproachingTrainerId_() === 0
    ? ReturnEmptyStringIfNull(sTrainerAIntroSpeech)
    : ReturnEmptyStringIfNull(sTrainerBIntroSpeech);
}

/** 1:1 decomp `GetTrainerCantBattleSpeech()` (battle_setup.c:1536 area). */
function GetTrainerCantBattleSpeech(): string | null {
  return sTrainerCannotBattleSpeech;
}

/** 1:1 decomp `ShowTrainerIntroSpeech()` (battle_setup.c:1378-1402, path outside
 *  Pyramid/Hill): ShowFieldMessage(GetIntroSpeechOfApproachingTrainer()). */
export function ShowTrainerIntroSpeech(): void {
  const label = GetIntroSpeechOfApproachingTrainer();
  const bytes = label ? getText(label) : undefined;
  if (bytes) ShowFieldMessage(bytes);
}

/** 1:1 decomp `ShowTrainerCantBattleSpeech()` (battle_setup.c:1435-1438). */
export function ShowTrainerCantBattleSpeech(): void {
  const label = GetTrainerCantBattleSpeech();
  const bytes = label ? getText(label) : undefined;
  if (bytes) ShowFieldMessage(bytes);
}

// ─── Post-battle scripts (battle_setup.c:1404-1433) ─────────────────────────

/** 1:1 decomp `BattleSetup_GetScriptAddrAfterBattle()` (battle_setup.c:1404-1410).
 *  Returns the resume POSITION of the map script (sTrainerBattleEndScript);
 *  fallback EventScript_TestSignpostMsg (label). */
export function BattleSetup_GetScriptAddrAfterBattle(): string | ScriptPos | BvScriptPtr {
  if (sTrainerBattleEndScript !== null) return sTrainerBattleEndScript;
  return 'EventScript_TestSignpostMsg';
}

/** 1:1 decomp `BattleSetup_GetTrainerPostBattleScript()` (battle_setup.c:1412-1433). */
export function BattleSetup_GetTrainerPostBattleScript(): string | ScriptPos | BvScriptPtr {
  if (sShouldCheckTrainerBScript) {
    sShouldCheckTrainerBScript = false;
    if (sTrainerBBattleScriptRetAddr !== null) {
      setWhichTrainerToFaceAfterBattle_(1);
      return sTrainerBBattleScriptRetAddr;
    }
  } else {
    if (sTrainerABattleScriptRetAddr !== null) {
      setWhichTrainerToFaceAfterBattle_(0);
      return sTrainerABattleScriptRetAddr;
    }
  }
  return 'EventScript_TryGetTrainerScript';
}

/** The 1:1 part of `BattleSetup_StartTrainerBattle` (battle_setup.c:1313-1316) that
 *  our boot (helpers) does not cover: reset of the trainer_see counters. Called
 *  by the dotrainerbattle opcode before the boot. */
export function _prepareTrainerBattleStart(): void {
  sNoOfPossibleTrainerRetScripts = gNoOfApproachingTrainers_();
  void sNoOfPossibleTrainerRetScripts;
  sShouldCheckTrainerBScript = false;
  setWhichTrainerToFaceAfterBattle_(0);
}

// ─── Trainer battle launch (path A, shared with the byte-VM) ────────────

/** PATH A: shared trainer battle launch. Launches DoTrainerBattle (async, after
 *  ensureGTrainersLoaded) and returns the native poll (true = battle over + CB2_EndTrainerBattle
 *  applied). The byte-VM wraps it in its SetupNativeScript (see scrcmd_bytevm.ts). */
export function startTrainerBattleAndGetPoll(): () => boolean {
  setBattleOutcome(0);
  _prepareTrainerBattleStart();
  let booted = false;
  void ensureGTrainersLoaded().then(() => {
    DoTrainerBattle();
    booted = true;
  }).catch((e) => {
    console.warn('[battle_setup] gTrainers failed — trainer battle cancelled', e);
    booted = true;
  });
  return () => {
    if (!booted) return false;
    const inB = (globalThis as { __rt?: { gMain?: { inBattle?: boolean } } }).__rt?.gMain?.inBattle ?? false;
    if (inB || gBattleOutcome === 0) return false;
    CB2_EndTrainerBattle();
    return true;  // resumes the script (EventScript_DoTrainerBattle continues)
  };
}

// (parsed handlers ScrCmd_dotrainerbattle/gotopostbattlescript/gotobeatenscript
//  removed in the byte-VM clean-up — the byte-VM has its own in scrcmd_bytevm.ts; the
//  shared accessors BattleSetup_GetTrainerPostBattleScript / GetScriptAddrAfterBattle
//  remain, read by the byte-VM.)

// ─── T-C: trainer approach (callers = trainer_see.c, not ported) ───────────

/** Reads `gObjectEvents[id].localId` via the globalThis bridge (avoids a direct import
 *  event_object_movement → battle_setup, reserved for the talk flow). */
function _objectEventLocalId(id: number): number {
  const arr = (globalThis as { __gObjectEvents?: Array<{ localId: number }> }).__gObjectEvents;
  return arr?.[id]?.localId ?? id;
}

/** Binary cursor over the script image positioned on the `trainerbattle` opcode
 *  of a trainer (= the decomp ROM pointer `trainerScript`). `+1` skips the opcode
 *  to reach the mode (= the decomp `trainerScript + 1` that BattleSetup_ConfigureTrainerBattle
 *  receives). Offset -1 (script absent) → empty source → mode 0. */
function _configureTrainerBattleFromScriptOffset(scriptOff: number): string | null {
  const img = getScriptImage();
  if (scriptOff < 0) return configureTrainerBattleCore(0, makeByteVmTrainerArgSourceFromCursor({ buf: img, off: img.length }));
  const mode = img[scriptOff + 1]; // peek mode (= *(trainerScript + 1))
  // Cursor on the args: AFTER the mode byte (LoadArgs consumes mode via u8() first).
  return configureTrainerBattleCore(mode, makeByteVmTrainerArgSourceFromCursor({ buf: img, off: scriptOff + 1 }));
}

/** 1:1 decomp `ConfigureAndSetUpOneTrainerBattle(trainerObjEventId, trainerScript)`
 *  (battle_setup.c:1193-1200). Byte-VM form: `trainerScript` = offset of the
 *  `trainerbattle` opcode in the image. Configures the battle + arms EventScript_StartTrainerApproach
 *  + locks the field controls (= the trainer approaches, then engages). */
export function ConfigureAndSetUpOneTrainerBattle(trainerObjEventId: number, scriptOff: number): void {
  gSelectedObjectEvent.index = trainerObjEventId;
  gSpecialVar.LastTalked = _objectEventLocalId(trainerObjEventId);
  _configureTrainerBattleFromScriptOffset(scriptOff);
  ScriptContext_SetupScript('EventScript_StartTrainerApproach');
  LockPlayerFieldControls();
}

/** 1:1 decomp `ConfigureTwoTrainersBattle(trainerObjEventId, trainerScript)`
 *  (battle_setup.c:1202-1208). Byte-VM form (image offset). */
export function ConfigureTwoTrainersBattle(trainerObjEventId: number, scriptOff: number): void {
  gSelectedObjectEvent.index = trainerObjEventId;
  gSpecialVar.LastTalked = _objectEventLocalId(trainerObjEventId);
  _configureTrainerBattleFromScriptOffset(scriptOff);
}

/** 1:1 decomp `SetUpTwoTrainersBattle()` (battle_setup.c:1209-1214):
 *  ScriptContext_SetupScript(EventScript_StartTrainerApproach) + lock. */
export function SetUpTwoTrainersBattle(): void {
  ScriptContext_SetupScript('EventScript_StartTrainerApproach');
  LockPlayerFieldControls();
}

// Anti-cycle bridge (P2.3): trainer_see calls these 4 aggro setups at RUNTIME only.
// The static import trainer_see→battle_setup pulled the whole battle/shop/mail subtree into
// the early init of decomp-globals (via field_effect→trainer_see) → cascading TDZ
// (MALE, RGB_WHITE…). battle_setup stays loaded at boot (field_control_avatar imports it),
// so this bridge is set before any runtime call. Arrows → hoisted fns.
(globalThis as Record<string, unknown>).__battleSetupAggro = {
  ResetTrainerOpponentIds: () => ResetTrainerOpponentIds(),
  ConfigureAndSetUpOneTrainerBattle: (o: number, s: number) => ConfigureAndSetUpOneTrainerBattle(o, s),
  ConfigureTwoTrainersBattle: (o: number, s: number) => ConfigureTwoTrainersBattle(o, s),
  SetUpTwoTrainersBattle: () => SetUpTwoTrainersBattle(),
};

/** 1:1 decomp `GetTrainerFlagFromScriptPointer(data)` (battle_setup.c:1215-1223):
 *  `TrainerBattleLoadArg16(data + 2)` = trainer u16 at off+2 (opcode+mode) → defeated flag.
 *  Byte-VM form (image offset). */
export function GetTrainerFlagFromScriptPointer(scriptOff: number): boolean {
  if (scriptOff < 0) return false;
  const img = getScriptImage();
  const flag = (img[scriptOff + 2] | (img[scriptOff + 3] << 8)) & 0xFFFF;
  return FlagGet(TRAINER_FLAGS_START + flag);
}

/** 1:1 decomp `PlayTrainerEncounterMusic(void)` (battle_setup.c:1440). Routes the
 *  encounter music according to `GetTrainerEncounterMusicId` (= the trainer's encounterMusic_gender &
 *  0x7F). PlayNewMapMusic via the globalThis bridge (sound.ts). */
export function PlayTrainerEncounterMusic(): void {
  const trainerId = gApproachingTrainerId_() === 0 ? _trainerBattleOpponentA : _trainerBattleOpponentB;

  if (sTrainerBattleMode !== TRAINER_BATTLE_CONTINUE_SCRIPT_NO_MUSIC
   && sTrainerBattleMode !== TRAINER_BATTLE_CONTINUE_SCRIPT_DOUBLE_NO_MUSIC) {
    let music: number;
    switch (_GetTrainerEncounterMusicId(trainerId)) {
      case TRAINER_ENCOUNTER_MUSIC_MALE:        music = MUS_ENCOUNTER_MALE; break;
      case TRAINER_ENCOUNTER_MUSIC_FEMALE:      music = MUS_ENCOUNTER_FEMALE; break;
      case TRAINER_ENCOUNTER_MUSIC_GIRL:        music = MUS_ENCOUNTER_GIRL; break;
      case TRAINER_ENCOUNTER_MUSIC_INTENSE:     music = MUS_ENCOUNTER_INTENSE; break;
      case TRAINER_ENCOUNTER_MUSIC_COOL:        music = MUS_ENCOUNTER_COOL; break;
      case TRAINER_ENCOUNTER_MUSIC_AQUA:        music = MUS_ENCOUNTER_AQUA; break;
      case TRAINER_ENCOUNTER_MUSIC_MAGMA:       music = MUS_ENCOUNTER_MAGMA; break;
      case TRAINER_ENCOUNTER_MUSIC_SWIMMER:     music = MUS_ENCOUNTER_SWIMMER; break;
      case TRAINER_ENCOUNTER_MUSIC_TWINS:       music = MUS_ENCOUNTER_TWINS; break;
      case TRAINER_ENCOUNTER_MUSIC_ELITE_FOUR:  music = MUS_ENCOUNTER_ELITE_FOUR; break;
      case TRAINER_ENCOUNTER_MUSIC_HIKER:       music = MUS_ENCOUNTER_HIKER; break;
      case TRAINER_ENCOUNTER_MUSIC_INTERVIEWER: music = MUS_ENCOUNTER_INTERVIEWER; break;
      case TRAINER_ENCOUNTER_MUSIC_RICH:        music = MUS_ENCOUNTER_RICH; break;
      default:                                  music = MUS_ENCOUNTER_SUSPICIOUS;
    }
    const g = globalThis as { PlayNewMapMusic?: (songNum: number) => void };
    g.PlayNewMapMusic?.(music);
  }
}

/** 1:1 decomp `GetTrainerEncounterMusicId(trainerId)` (pokemon.c:5855) = the branch
 *  `TRAINER_ENCOUNTER_MUSIC(trainerId)` = `gTrainers[id].encounterMusic_gender & 0x7F`
 *  (outside Pyramid/Hill). Reads __gTrainers (battle-trainer-data-bridge).
 *  ⚠️ DEPENDENCY: the bridge currently only populates the gender bit (0x80) of
 *  encounterMusic_gender, not the music id (bits 0-6) → returns 0 (MALE) for everyone
 *  until the bridge maps the encounterMusic string → id. The routing
 *  above is 1:1; the exact value will follow once the bridge is enriched. */
function _GetTrainerEncounterMusicId(trainerId: number): number {
  const t = (globalThis as { __gTrainers?: Record<number, { encounterMusic_gender: number }> }).__gTrainers?.[trainerId];
  return (t?.encounterMusic_gender ?? 0) & 0x7F;
}

// ═════════════════════════════════════════════════════════════════════════════
// T-B REMATCHES — 1:1 battle_setup.c:253-346 (table) + :1351-1376 + :1546-1890.
// Vanilla trigger: per-step IncrementRematchStepCounter (overworld.c) +
// TryUpdateRandomTrainerRematches on map load → trainerRematches[i]>0
// → TRAINER_BATTLE_REMATCH scripts (specialvar IsTrainerReadyForRematch +
// special BattleSetup_StartRematchBattle). The functions and the table are
// ported IN FULL; the 2 OW hooks are exported (per-step/map-load wiring
// = noted OW debt — without them the rematches never arm, like a game
// without badge 5: correct path, gate closed).
// ═════════════════════════════════════════════════════════════════════════════

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { MAX_REMATCH_ENTRIES } from './engine/save/save-blocks';
import { Random } from './random';
import { ENUM_REMATCH_0 } from '../include/constants/rematches';
import { TRAINER_REGISTERED_FLAGS_START } from '../include/constants/flags';
import { MAP_CONSTANTS, MAP_GROUP, MAP_NUM } from '../include/constants/map_groups';

/** 1:1 `REMATCHES_COUNT` (include/battle_setup.h:6). */
const REMATCHES_COUNT = 5;
/** 1:1 `REMATCH_TABLE_ENTRIES` (constants/rematches.h). */
const REMATCH_TABLE_ENTRIES = 78;
/** 1:1 `REMATCH_SPECIAL_TRAINER_START = REMATCH_WALLY_VR` (rematches.h). */
const REMATCH_SPECIAL_TRAINER_START = ENUM_REMATCH_0.REMATCH_WALLY_VR;
/** 1:1 `REMATCH_ELITE_FOUR_ENTRIES = REMATCH_SIDNEY` (rematches.h). */
const REMATCH_ELITE_FOUR_ENTRIES = ENUM_REMATCH_0.REMATCH_SIDNEY;
const REMATCH_WALLY_VR = ENUM_REMATCH_0.REMATCH_WALLY_VR;
/** 1:1 `STEP_COUNTER_MAX` (battle_setup.c:1795). */
const STEP_COUNTER_MAX = 255;

/** 1:1 `sBadgeFlags[NUM_BADGES]` (battle_setup.c:342-346). */
const sBadgeFlags: readonly string[] = [
  'FLAG_BADGE01_GET', 'FLAG_BADGE02_GET', 'FLAG_BADGE03_GET', 'FLAG_BADGE04_GET',
  'FLAG_BADGE05_GET', 'FLAG_BADGE06_GET', 'FLAG_BADGE07_GET', 'FLAG_BADGE08_GET',
];

/** 1:1 `struct RematchTrainer` (include/battle_setup.h) — decomp labels,
 *  resolved lazily to numbers (_rematchTable). */
interface RematchTrainerEntry { trainerIds: readonly string[]; map: string }

/** 1:1 `gRematchTable[REMATCH_TABLE_ENTRIES]` (battle_setup.c:260-339) —
 *  extracted by scripts/extract-rematch-table.cjs (78 entries verified). */
export const gRematchTable: readonly RematchTrainerEntry[] = [
  /* [REMATCH_ROSE] */ { trainerIds: ['TRAINER_ROSE_1', 'TRAINER_ROSE_2', 'TRAINER_ROSE_3', 'TRAINER_ROSE_4', 'TRAINER_ROSE_5'], map: 'MAP_ROUTE118' },
  /* [REMATCH_ANDRES] */ { trainerIds: ['TRAINER_ANDRES_1', 'TRAINER_ANDRES_2', 'TRAINER_ANDRES_3', 'TRAINER_ANDRES_4', 'TRAINER_ANDRES_5'], map: 'MAP_ROUTE105' },
  /* [REMATCH_DUSTY] */ { trainerIds: ['TRAINER_DUSTY_1', 'TRAINER_DUSTY_2', 'TRAINER_DUSTY_3', 'TRAINER_DUSTY_4', 'TRAINER_DUSTY_5'], map: 'MAP_ROUTE111' },
  /* [REMATCH_LOLA] */ { trainerIds: ['TRAINER_LOLA_1', 'TRAINER_LOLA_2', 'TRAINER_LOLA_3', 'TRAINER_LOLA_4', 'TRAINER_LOLA_5'], map: 'MAP_ROUTE109' },
  /* [REMATCH_RICKY] */ { trainerIds: ['TRAINER_RICKY_1', 'TRAINER_RICKY_2', 'TRAINER_RICKY_3', 'TRAINER_RICKY_4', 'TRAINER_RICKY_5'], map: 'MAP_ROUTE109' },
  /* [REMATCH_LILA_AND_ROY] */ { trainerIds: ['TRAINER_LILA_AND_ROY_1', 'TRAINER_LILA_AND_ROY_2', 'TRAINER_LILA_AND_ROY_3', 'TRAINER_LILA_AND_ROY_4', 'TRAINER_LILA_AND_ROY_5'], map: 'MAP_ROUTE124' },
  /* [REMATCH_CRISTIN] */ { trainerIds: ['TRAINER_CRISTIN_1', 'TRAINER_CRISTIN_2', 'TRAINER_CRISTIN_3', 'TRAINER_CRISTIN_4', 'TRAINER_CRISTIN_5'], map: 'MAP_ROUTE121' },
  /* [REMATCH_BROOKE] */ { trainerIds: ['TRAINER_BROOKE_1', 'TRAINER_BROOKE_2', 'TRAINER_BROOKE_3', 'TRAINER_BROOKE_4', 'TRAINER_BROOKE_5'], map: 'MAP_ROUTE111' },
  /* [REMATCH_WILTON] */ { trainerIds: ['TRAINER_WILTON_1', 'TRAINER_WILTON_2', 'TRAINER_WILTON_3', 'TRAINER_WILTON_4', 'TRAINER_WILTON_5'], map: 'MAP_ROUTE111' },
  /* [REMATCH_VALERIE] */ { trainerIds: ['TRAINER_VALERIE_1', 'TRAINER_VALERIE_2', 'TRAINER_VALERIE_3', 'TRAINER_VALERIE_4', 'TRAINER_VALERIE_5'], map: 'MAP_MT_PYRE_6F' },
  /* [REMATCH_CINDY] */ { trainerIds: ['TRAINER_CINDY_1', 'TRAINER_CINDY_3', 'TRAINER_CINDY_4', 'TRAINER_CINDY_5', 'TRAINER_CINDY_6'], map: 'MAP_ROUTE104' },
  /* [REMATCH_THALIA] */ { trainerIds: ['TRAINER_THALIA_1', 'TRAINER_THALIA_2', 'TRAINER_THALIA_3', 'TRAINER_THALIA_4', 'TRAINER_THALIA_5'], map: 'MAP_ABANDONED_SHIP_ROOMS_1F' },
  /* [REMATCH_JESSICA] */ { trainerIds: ['TRAINER_JESSICA_1', 'TRAINER_JESSICA_2', 'TRAINER_JESSICA_3', 'TRAINER_JESSICA_4', 'TRAINER_JESSICA_5'], map: 'MAP_ROUTE121' },
  /* [REMATCH_WINSTON] */ { trainerIds: ['TRAINER_WINSTON_1', 'TRAINER_WINSTON_2', 'TRAINER_WINSTON_3', 'TRAINER_WINSTON_4', 'TRAINER_WINSTON_5'], map: 'MAP_ROUTE104' },
  /* [REMATCH_STEVE] */ { trainerIds: ['TRAINER_STEVE_1', 'TRAINER_STEVE_2', 'TRAINER_STEVE_3', 'TRAINER_STEVE_4', 'TRAINER_STEVE_5'], map: 'MAP_ROUTE114' },
  /* [REMATCH_TONY] */ { trainerIds: ['TRAINER_TONY_1', 'TRAINER_TONY_2', 'TRAINER_TONY_3', 'TRAINER_TONY_4', 'TRAINER_TONY_5'], map: 'MAP_ROUTE107' },
  /* [REMATCH_NOB] */ { trainerIds: ['TRAINER_NOB_1', 'TRAINER_NOB_2', 'TRAINER_NOB_3', 'TRAINER_NOB_4', 'TRAINER_NOB_5'], map: 'MAP_ROUTE115' },
  /* [REMATCH_KOJI] */ { trainerIds: ['TRAINER_KOJI_1', 'TRAINER_KOJI_2', 'TRAINER_KOJI_3', 'TRAINER_KOJI_4', 'TRAINER_KOJI_5'], map: 'MAP_ROUTE127' },
  /* [REMATCH_FERNANDO] */ { trainerIds: ['TRAINER_FERNANDO_1', 'TRAINER_FERNANDO_2', 'TRAINER_FERNANDO_3', 'TRAINER_FERNANDO_4', 'TRAINER_FERNANDO_5'], map: 'MAP_ROUTE123' },
  /* [REMATCH_DALTON] */ { trainerIds: ['TRAINER_DALTON_1', 'TRAINER_DALTON_2', 'TRAINER_DALTON_3', 'TRAINER_DALTON_4', 'TRAINER_DALTON_5'], map: 'MAP_ROUTE118' },
  /* [REMATCH_BERNIE] */ { trainerIds: ['TRAINER_BERNIE_1', 'TRAINER_BERNIE_2', 'TRAINER_BERNIE_3', 'TRAINER_BERNIE_4', 'TRAINER_BERNIE_5'], map: 'MAP_ROUTE114' },
  /* [REMATCH_ETHAN] */ { trainerIds: ['TRAINER_ETHAN_1', 'TRAINER_ETHAN_2', 'TRAINER_ETHAN_3', 'TRAINER_ETHAN_4', 'TRAINER_ETHAN_5'], map: 'MAP_JAGGED_PASS' },
  /* [REMATCH_JOHN_AND_JAY] */ { trainerIds: ['TRAINER_JOHN_AND_JAY_1', 'TRAINER_JOHN_AND_JAY_2', 'TRAINER_JOHN_AND_JAY_3', 'TRAINER_JOHN_AND_JAY_4', 'TRAINER_JOHN_AND_JAY_5'], map: 'MAP_METEOR_FALLS_1F_2R' },
  /* [REMATCH_JEFFREY] */ { trainerIds: ['TRAINER_JEFFREY_1', 'TRAINER_JEFFREY_2', 'TRAINER_JEFFREY_3', 'TRAINER_JEFFREY_4', 'TRAINER_JEFFREY_5'], map: 'MAP_ROUTE120' },
  /* [REMATCH_CAMERON] */ { trainerIds: ['TRAINER_CAMERON_1', 'TRAINER_CAMERON_2', 'TRAINER_CAMERON_3', 'TRAINER_CAMERON_4', 'TRAINER_CAMERON_5'], map: 'MAP_ROUTE123' },
  /* [REMATCH_JACKI] */ { trainerIds: ['TRAINER_JACKI_1', 'TRAINER_JACKI_2', 'TRAINER_JACKI_3', 'TRAINER_JACKI_4', 'TRAINER_JACKI_5'], map: 'MAP_ROUTE123' },
  /* [REMATCH_WALTER] */ { trainerIds: ['TRAINER_WALTER_1', 'TRAINER_WALTER_2', 'TRAINER_WALTER_3', 'TRAINER_WALTER_4', 'TRAINER_WALTER_5'], map: 'MAP_ROUTE121' },
  /* [REMATCH_KAREN] */ { trainerIds: ['TRAINER_KAREN_1', 'TRAINER_KAREN_2', 'TRAINER_KAREN_3', 'TRAINER_KAREN_4', 'TRAINER_KAREN_5'], map: 'MAP_ROUTE116' },
  /* [REMATCH_JERRY] */ { trainerIds: ['TRAINER_JERRY_1', 'TRAINER_JERRY_2', 'TRAINER_JERRY_3', 'TRAINER_JERRY_4', 'TRAINER_JERRY_5'], map: 'MAP_ROUTE116' },
  /* [REMATCH_ANNA_AND_MEG] */ { trainerIds: ['TRAINER_ANNA_AND_MEG_1', 'TRAINER_ANNA_AND_MEG_2', 'TRAINER_ANNA_AND_MEG_3', 'TRAINER_ANNA_AND_MEG_4', 'TRAINER_ANNA_AND_MEG_5'], map: 'MAP_ROUTE117' },
  /* [REMATCH_ISABEL] */ { trainerIds: ['TRAINER_ISABEL_1', 'TRAINER_ISABEL_2', 'TRAINER_ISABEL_3', 'TRAINER_ISABEL_4', 'TRAINER_ISABEL_5'], map: 'MAP_ROUTE110' },
  /* [REMATCH_MIGUEL] */ { trainerIds: ['TRAINER_MIGUEL_1', 'TRAINER_MIGUEL_2', 'TRAINER_MIGUEL_3', 'TRAINER_MIGUEL_4', 'TRAINER_MIGUEL_5'], map: 'MAP_ROUTE103' },
  /* [REMATCH_TIMOTHY] */ { trainerIds: ['TRAINER_TIMOTHY_1', 'TRAINER_TIMOTHY_2', 'TRAINER_TIMOTHY_3', 'TRAINER_TIMOTHY_4', 'TRAINER_TIMOTHY_5'], map: 'MAP_ROUTE115' },
  /* [REMATCH_SHELBY] */ { trainerIds: ['TRAINER_SHELBY_1', 'TRAINER_SHELBY_2', 'TRAINER_SHELBY_3', 'TRAINER_SHELBY_4', 'TRAINER_SHELBY_5'], map: 'MAP_MT_CHIMNEY' },
  /* [REMATCH_CALVIN] */ { trainerIds: ['TRAINER_CALVIN_1', 'TRAINER_CALVIN_2', 'TRAINER_CALVIN_3', 'TRAINER_CALVIN_4', 'TRAINER_CALVIN_5'], map: 'MAP_ROUTE102' },
  /* [REMATCH_ELLIOT] */ { trainerIds: ['TRAINER_ELLIOT_1', 'TRAINER_ELLIOT_2', 'TRAINER_ELLIOT_3', 'TRAINER_ELLIOT_4', 'TRAINER_ELLIOT_5'], map: 'MAP_ROUTE106' },
  /* [REMATCH_ISAIAH] */ { trainerIds: ['TRAINER_ISAIAH_1', 'TRAINER_ISAIAH_2', 'TRAINER_ISAIAH_3', 'TRAINER_ISAIAH_4', 'TRAINER_ISAIAH_5'], map: 'MAP_ROUTE128' },
  /* [REMATCH_MARIA] */ { trainerIds: ['TRAINER_MARIA_1', 'TRAINER_MARIA_2', 'TRAINER_MARIA_3', 'TRAINER_MARIA_4', 'TRAINER_MARIA_5'], map: 'MAP_ROUTE117' },
  /* [REMATCH_ABIGAIL] */ { trainerIds: ['TRAINER_ABIGAIL_1', 'TRAINER_ABIGAIL_2', 'TRAINER_ABIGAIL_3', 'TRAINER_ABIGAIL_4', 'TRAINER_ABIGAIL_5'], map: 'MAP_ROUTE110' },
  /* [REMATCH_DYLAN] */ { trainerIds: ['TRAINER_DYLAN_1', 'TRAINER_DYLAN_2', 'TRAINER_DYLAN_3', 'TRAINER_DYLAN_4', 'TRAINER_DYLAN_5'], map: 'MAP_ROUTE117' },
  /* [REMATCH_KATELYN] */ { trainerIds: ['TRAINER_KATELYN_1', 'TRAINER_KATELYN_2', 'TRAINER_KATELYN_3', 'TRAINER_KATELYN_4', 'TRAINER_KATELYN_5'], map: 'MAP_ROUTE128' },
  /* [REMATCH_BENJAMIN] */ { trainerIds: ['TRAINER_BENJAMIN_1', 'TRAINER_BENJAMIN_2', 'TRAINER_BENJAMIN_3', 'TRAINER_BENJAMIN_4', 'TRAINER_BENJAMIN_5'], map: 'MAP_ROUTE110' },
  /* [REMATCH_PABLO] */ { trainerIds: ['TRAINER_PABLO_1', 'TRAINER_PABLO_2', 'TRAINER_PABLO_3', 'TRAINER_PABLO_4', 'TRAINER_PABLO_5'], map: 'MAP_ROUTE126' },
  /* [REMATCH_NICOLAS] */ { trainerIds: ['TRAINER_NICOLAS_1', 'TRAINER_NICOLAS_2', 'TRAINER_NICOLAS_3', 'TRAINER_NICOLAS_4', 'TRAINER_NICOLAS_5'], map: 'MAP_METEOR_FALLS_1F_2R' },
  /* [REMATCH_ROBERT] */ { trainerIds: ['TRAINER_ROBERT_1', 'TRAINER_ROBERT_2', 'TRAINER_ROBERT_3', 'TRAINER_ROBERT_4', 'TRAINER_ROBERT_5'], map: 'MAP_ROUTE120' },
  /* [REMATCH_LAO] */ { trainerIds: ['TRAINER_LAO_1', 'TRAINER_LAO_2', 'TRAINER_LAO_3', 'TRAINER_LAO_4', 'TRAINER_LAO_5'], map: 'MAP_ROUTE113' },
  /* [REMATCH_CYNDY] */ { trainerIds: ['TRAINER_CYNDY_1', 'TRAINER_CYNDY_2', 'TRAINER_CYNDY_3', 'TRAINER_CYNDY_4', 'TRAINER_CYNDY_5'], map: 'MAP_ROUTE115' },
  /* [REMATCH_MADELINE] */ { trainerIds: ['TRAINER_MADELINE_1', 'TRAINER_MADELINE_2', 'TRAINER_MADELINE_3', 'TRAINER_MADELINE_4', 'TRAINER_MADELINE_5'], map: 'MAP_ROUTE113' },
  /* [REMATCH_JENNY] */ { trainerIds: ['TRAINER_JENNY_1', 'TRAINER_JENNY_2', 'TRAINER_JENNY_3', 'TRAINER_JENNY_4', 'TRAINER_JENNY_5'], map: 'MAP_ROUTE124' },
  /* [REMATCH_DIANA] */ { trainerIds: ['TRAINER_DIANA_1', 'TRAINER_DIANA_2', 'TRAINER_DIANA_3', 'TRAINER_DIANA_4', 'TRAINER_DIANA_5'], map: 'MAP_JAGGED_PASS' },
  /* [REMATCH_AMY_AND_LIV] */ { trainerIds: ['TRAINER_AMY_AND_LIV_1', 'TRAINER_AMY_AND_LIV_2', 'TRAINER_AMY_AND_LIV_4', 'TRAINER_AMY_AND_LIV_5', 'TRAINER_AMY_AND_LIV_6'], map: 'MAP_ROUTE103' },
  /* [REMATCH_ERNEST] */ { trainerIds: ['TRAINER_ERNEST_1', 'TRAINER_ERNEST_2', 'TRAINER_ERNEST_3', 'TRAINER_ERNEST_4', 'TRAINER_ERNEST_5'], map: 'MAP_ROUTE125' },
  /* [REMATCH_CORY] */ { trainerIds: ['TRAINER_CORY_1', 'TRAINER_CORY_2', 'TRAINER_CORY_3', 'TRAINER_CORY_4', 'TRAINER_CORY_5'], map: 'MAP_ROUTE108' },
  /* [REMATCH_EDWIN] */ { trainerIds: ['TRAINER_EDWIN_1', 'TRAINER_EDWIN_2', 'TRAINER_EDWIN_3', 'TRAINER_EDWIN_4', 'TRAINER_EDWIN_5'], map: 'MAP_ROUTE110' },
  /* [REMATCH_LYDIA] */ { trainerIds: ['TRAINER_LYDIA_1', 'TRAINER_LYDIA_2', 'TRAINER_LYDIA_3', 'TRAINER_LYDIA_4', 'TRAINER_LYDIA_5'], map: 'MAP_ROUTE117' },
  /* [REMATCH_ISAAC] */ { trainerIds: ['TRAINER_ISAAC_1', 'TRAINER_ISAAC_2', 'TRAINER_ISAAC_3', 'TRAINER_ISAAC_4', 'TRAINER_ISAAC_5'], map: 'MAP_ROUTE117' },
  /* [REMATCH_GABRIELLE] */ { trainerIds: ['TRAINER_GABRIELLE_1', 'TRAINER_GABRIELLE_2', 'TRAINER_GABRIELLE_3', 'TRAINER_GABRIELLE_4', 'TRAINER_GABRIELLE_5'], map: 'MAP_MT_PYRE_3F' },
  /* [REMATCH_CATHERINE] */ { trainerIds: ['TRAINER_CATHERINE_1', 'TRAINER_CATHERINE_2', 'TRAINER_CATHERINE_3', 'TRAINER_CATHERINE_4', 'TRAINER_CATHERINE_5'], map: 'MAP_ROUTE119' },
  /* [REMATCH_JACKSON] */ { trainerIds: ['TRAINER_JACKSON_1', 'TRAINER_JACKSON_2', 'TRAINER_JACKSON_3', 'TRAINER_JACKSON_4', 'TRAINER_JACKSON_5'], map: 'MAP_ROUTE119' },
  /* [REMATCH_HALEY] */ { trainerIds: ['TRAINER_HALEY_1', 'TRAINER_HALEY_2', 'TRAINER_HALEY_3', 'TRAINER_HALEY_4', 'TRAINER_HALEY_5'], map: 'MAP_ROUTE104' },
  /* [REMATCH_JAMES] */ { trainerIds: ['TRAINER_JAMES_1', 'TRAINER_JAMES_2', 'TRAINER_JAMES_3', 'TRAINER_JAMES_4', 'TRAINER_JAMES_5'], map: 'MAP_PETALBURG_WOODS' },
  /* [REMATCH_TRENT] */ { trainerIds: ['TRAINER_TRENT_1', 'TRAINER_TRENT_2', 'TRAINER_TRENT_3', 'TRAINER_TRENT_4', 'TRAINER_TRENT_5'], map: 'MAP_ROUTE112' },
  /* [REMATCH_SAWYER] */ { trainerIds: ['TRAINER_SAWYER_1', 'TRAINER_SAWYER_2', 'TRAINER_SAWYER_3', 'TRAINER_SAWYER_4', 'TRAINER_SAWYER_5'], map: 'MAP_MT_CHIMNEY' },
  /* [REMATCH_KIRA_AND_DAN] */ { trainerIds: ['TRAINER_KIRA_AND_DAN_1', 'TRAINER_KIRA_AND_DAN_2', 'TRAINER_KIRA_AND_DAN_3', 'TRAINER_KIRA_AND_DAN_4', 'TRAINER_KIRA_AND_DAN_5'], map: 'MAP_ABANDONED_SHIP_ROOMS2_1F' },
  /* [REMATCH_WALLY_VR] */ { trainerIds: ['TRAINER_WALLY_VR_2', 'TRAINER_WALLY_VR_3', 'TRAINER_WALLY_VR_4', 'TRAINER_WALLY_VR_5', 'TRAINER_WALLY_VR_5'], map: 'MAP_VICTORY_ROAD_1F' },
  /* [REMATCH_ROXANNE] */ { trainerIds: ['TRAINER_ROXANNE_1', 'TRAINER_ROXANNE_2', 'TRAINER_ROXANNE_3', 'TRAINER_ROXANNE_4', 'TRAINER_ROXANNE_5'], map: 'MAP_RUSTBORO_CITY' },
  /* [REMATCH_BRAWLY] */ { trainerIds: ['TRAINER_BRAWLY_1', 'TRAINER_BRAWLY_2', 'TRAINER_BRAWLY_3', 'TRAINER_BRAWLY_4', 'TRAINER_BRAWLY_5'], map: 'MAP_DEWFORD_TOWN' },
  /* [REMATCH_WATTSON] */ { trainerIds: ['TRAINER_WATTSON_1', 'TRAINER_WATTSON_2', 'TRAINER_WATTSON_3', 'TRAINER_WATTSON_4', 'TRAINER_WATTSON_5'], map: 'MAP_MAUVILLE_CITY' },
  /* [REMATCH_FLANNERY] */ { trainerIds: ['TRAINER_FLANNERY_1', 'TRAINER_FLANNERY_2', 'TRAINER_FLANNERY_3', 'TRAINER_FLANNERY_4', 'TRAINER_FLANNERY_5'], map: 'MAP_LAVARIDGE_TOWN' },
  /* [REMATCH_NORMAN] */ { trainerIds: ['TRAINER_NORMAN_1', 'TRAINER_NORMAN_2', 'TRAINER_NORMAN_3', 'TRAINER_NORMAN_4', 'TRAINER_NORMAN_5'], map: 'MAP_PETALBURG_CITY' },
  /* [REMATCH_WINONA] */ { trainerIds: ['TRAINER_WINONA_1', 'TRAINER_WINONA_2', 'TRAINER_WINONA_3', 'TRAINER_WINONA_4', 'TRAINER_WINONA_5'], map: 'MAP_FORTREE_CITY' },
  /* [REMATCH_TATE_AND_LIZA] */ { trainerIds: ['TRAINER_TATE_AND_LIZA_1', 'TRAINER_TATE_AND_LIZA_2', 'TRAINER_TATE_AND_LIZA_3', 'TRAINER_TATE_AND_LIZA_4', 'TRAINER_TATE_AND_LIZA_5'], map: 'MAP_MOSSDEEP_CITY' },
  /* [REMATCH_JUAN] */ { trainerIds: ['TRAINER_JUAN_1', 'TRAINER_JUAN_2', 'TRAINER_JUAN_3', 'TRAINER_JUAN_4', 'TRAINER_JUAN_5'], map: 'MAP_SOOTOPOLIS_CITY' },
  /* [REMATCH_SIDNEY] */ { trainerIds: ['TRAINER_SIDNEY', 'TRAINER_SIDNEY', 'TRAINER_SIDNEY', 'TRAINER_SIDNEY', 'TRAINER_SIDNEY'], map: 'MAP_EVER_GRANDE_CITY' },
  /* [REMATCH_PHOEBE] */ { trainerIds: ['TRAINER_PHOEBE', 'TRAINER_PHOEBE', 'TRAINER_PHOEBE', 'TRAINER_PHOEBE', 'TRAINER_PHOEBE'], map: 'MAP_EVER_GRANDE_CITY' },
  /* [REMATCH_GLACIA] */ { trainerIds: ['TRAINER_GLACIA', 'TRAINER_GLACIA', 'TRAINER_GLACIA', 'TRAINER_GLACIA', 'TRAINER_GLACIA'], map: 'MAP_EVER_GRANDE_CITY' },
  /* [REMATCH_DRAKE] */ { trainerIds: ['TRAINER_DRAKE', 'TRAINER_DRAKE', 'TRAINER_DRAKE', 'TRAINER_DRAKE', 'TRAINER_DRAKE'], map: 'MAP_EVER_GRANDE_CITY' },
  /* [REMATCH_WALLACE] */ { trainerIds: ['TRAINER_WALLACE', 'TRAINER_WALLACE', 'TRAINER_WALLACE', 'TRAINER_WALLACE', 'TRAINER_WALLACE'], map: 'MAP_EVER_GRANDE_CITY' },
];

/** Entry resolved to numbers (trainerIds via resolveTrainerNumId, map via
 *  MAP_CONSTANTS → group/num 1:1 MAP_GROUP/MAP_NUM). Exported for the other
 *  consumers of gRematchTable (gym_leader_rematch.ts). */
interface ResolvedRematch { trainerIds: number[]; mapGroup: number; mapNum: number }
let _rematchResolvedCache: ResolvedRematch[] | null = null;
export function _rematchTable(): ResolvedRematch[] {
  if (_rematchResolvedCache) return _rematchResolvedCache;
  _rematchResolvedCache = gRematchTable.map((e) => {
    const mapConst = MAP_CONSTANTS[e.map] ?? 0xFFFF;
    return {
      trainerIds: e.trainerIds.map((t) => resolveTrainerNumId(t) & 0xFFFF),
      mapGroup: MAP_GROUP(mapConst),
      mapNum: MAP_NUM(mapConst),
    };
  });
  return _rematchResolvedCache;
}

/** 1:1 decomp `FirstBattleTrainerIdToRematchTableId(table, trainerId)` (:1546-1558). */
function FirstBattleTrainerIdToRematchTableId(table: ResolvedRematch[], trainerId: number): number {
  for (let i = 0; i < REMATCH_TABLE_ENTRIES; i++) {
    if (table[i].trainerIds[0] === trainerId) return i;
  }
  return -1;
}

/** 1:1 decomp `TrainerIdToRematchTableId(table, trainerId)` (:1559-1577). */
function TrainerIdToRematchTableId(table: ResolvedRematch[], trainerId: number): number {
  for (let i = 0; i < REMATCH_TABLE_ENTRIES; i++) {
    for (let j = 0; j < REMATCHES_COUNT; j++) {
      if (table[i].trainerIds[j] === 0) break;
      if (table[i].trainerIds[j] === trainerId) return i;
    }
  }
  return -1;
}

/** 1:1 decomp `IsRematchForbidden(rematchTableId)` (:1578-1587) — Elite Four
 *  always forbidden; Wally VR as long as FLAG_DEFEATED_WALLY_VICTORY_ROAD=0. */
function IsRematchForbidden(rematchTableId: number): boolean {
  if (rematchTableId >= REMATCH_ELITE_FOUR_ENTRIES) return true;
  if (rematchTableId === REMATCH_WALLY_VR) return !FlagGet('FLAG_DEFEATED_WALLY_VICTORY_ROAD');
  return false;
}

/** 1:1 decomp `SetRematchIdForTrainer(table, tableId)` (:1588-1604) — vanilla
 *  quirk: i exits the loop at the 1st unbeaten team (or id 0), and it is THIS
 *  i (1..5) that gets stored. */
function SetRematchIdForTrainer(table: ResolvedRematch[], tableId: number): void {
  let i = 1;
  for (; i < REMATCHES_COUNT; i++) {
    const trainerId = table[tableId].trainerIds[i];
    if (trainerId === 0) break;
    if (!HasTrainerBeenFought(trainerId)) break;
  }
  gSaveBlock1Ptr.trainerRematches[tableId] = i;
}

/** 1:1 decomp `UpdateRandomTrainerRematches(table, mapGroup, mapNum)` (:1605-1630).
 *  Vanilla quirk: `<= REMATCH_SPECIAL_TRAINER_START` (includes Wally VR) and
 *  `(Random() % 100) <= 30` = 31 % chance. */
function UpdateRandomTrainerRematches(table: ResolvedRematch[], mapGroup: number, mapNum: number): boolean {
  let ret = false;
  for (let i = 0; i <= REMATCH_SPECIAL_TRAINER_START; i++) {
    if (table[i].mapGroup === mapGroup && table[i].mapNum === mapNum && !IsRematchForbidden(i)) {
      if (gSaveBlock1Ptr.trainerRematches[i] !== 0) {
        ret = true;
      } else if (FlagGet(TRAINER_REGISTERED_FLAGS_START + i) && (Random() % 100) <= 30) {
        SetRematchIdForTrainer(table, i);
        ret = true;
      }
    }
  }
  return ret;
}

/** 1:1 decomp `UpdateRematchIfDefeated(rematchTableId)` (:1631-1636). */
export function UpdateRematchIfDefeated(rematchTableId: number): void {
  if (HasTrainerBeenFought(_rematchTable()[rematchTableId].trainerIds[0])) {
    SetRematchIdForTrainer(_rematchTable(), rematchTableId);
  }
}

/** 1:1 decomp `DoesSomeoneWantRematchIn_(table, mapGroup, mapNum)` (:1637-1649). */
function DoesSomeoneWantRematchIn_(table: ResolvedRematch[], mapGroup: number, mapNum: number): boolean {
  for (let i = 0; i < REMATCH_TABLE_ENTRIES; i++) {
    if (table[i].mapGroup === mapGroup && table[i].mapNum === mapNum && gSaveBlock1Ptr.trainerRematches[i] !== 0) return true;
  }
  return false;
}

/** 1:1 decomp `IsRematchTrainerIn_(table, mapGroup, mapNum)` (:1650-1662). */
function IsRematchTrainerIn_(table: ResolvedRematch[], mapGroup: number, mapNum: number): boolean {
  for (let i = 0; i < REMATCH_TABLE_ENTRIES; i++) {
    if (table[i].mapGroup === mapGroup && table[i].mapNum === mapNum) return true;
  }
  return false;
}

/** 1:1 decomp `IsFirstTrainerIdReadyForRematch(table, firstBattleTrainerId)` (:1664-1675). */
function IsFirstTrainerIdReadyForRematch(table: ResolvedRematch[], firstBattleTrainerId: number): boolean {
  const tableId = FirstBattleTrainerIdToRematchTableId(table, firstBattleTrainerId);
  if (tableId === -1) return false;
  if (tableId >= MAX_REMATCH_ENTRIES) return false;
  if (gSaveBlock1Ptr.trainerRematches[tableId] === 0) return false;
  return true;
}

/** 1:1 decomp `IsTrainerReadyForRematch_(table, trainerId)` (:1677-1690). */
function IsTrainerReadyForRematch_(table: ResolvedRematch[], trainerId: number): boolean {
  const tableId = TrainerIdToRematchTableId(table, trainerId);
  if (tableId === -1) return false;
  if (tableId >= MAX_REMATCH_ENTRIES) return false;
  if (gSaveBlock1Ptr.trainerRematches[tableId] === 0) return false;
  return true;
}

/** 1:1 decomp `GetRematchTrainerIdFromTable(table, firstBattleTrainerId)` (:1691-1711) —
 *  vanilla quirk: returns FALSE (=0) if there is no entry. */
function GetRematchTrainerIdFromTable(table: ResolvedRematch[], firstBattleTrainerId: number): number {
  const tableId = FirstBattleTrainerIdToRematchTableId(table, firstBattleTrainerId);
  if (tableId === -1) return 0;
  const trainerEntry = table[tableId];
  for (let i = 1; i < REMATCHES_COUNT; i++) {
    if (trainerEntry.trainerIds[i] === 0) return trainerEntry.trainerIds[i - 1];
    if (!HasTrainerBeenFought(trainerEntry.trainerIds[i])) return trainerEntry.trainerIds[i];
  }
  return trainerEntry.trainerIds[REMATCHES_COUNT - 1];
}

/** 1:1 decomp `GetLastBeatenRematchTrainerIdFromTable(table, firstBattleTrainerId)`
 *  (:1712-1732) — differs from the previous one: also returns ids[i-1] when ids[i]
 *  is NOT beaten. */
function GetLastBeatenRematchTrainerIdFromTable(table: ResolvedRematch[], firstBattleTrainerId: number): number {
  const tableId = FirstBattleTrainerIdToRematchTableId(table, firstBattleTrainerId);
  if (tableId === -1) return 0;
  const trainerEntry = table[tableId];
  for (let i = 1; i < REMATCHES_COUNT; i++) {
    if (trainerEntry.trainerIds[i] === 0) return trainerEntry.trainerIds[i - 1];
    if (!HasTrainerBeenFought(trainerEntry.trainerIds[i])) return trainerEntry.trainerIds[i - 1];
  }
  return trainerEntry.trainerIds[REMATCHES_COUNT - 1];
}

/** 1:1 decomp `ClearTrainerWantRematchState(table, firstBattleTrainerId)` (:1733-1740). */
function ClearTrainerWantRematchState(table: ResolvedRematch[], firstBattleTrainerId: number): void {
  const tableId = TrainerIdToRematchTableId(table, firstBattleTrainerId);
  if (tableId !== -1) gSaveBlock1Ptr.trainerRematches[tableId] = 0;
}

/** 1:1 decomp `GetTrainerMatchCallFlag(trainerId)` (:1741-1753). */
function GetTrainerMatchCallFlag(trainerId: number): number {
  const table = _rematchTable();
  for (let i = 0; i < REMATCH_TABLE_ENTRIES; i++) {
    if (table[i].trainerIds[0] === trainerId) return TRAINER_REGISTERED_FLAGS_START + i;
  }
  return 0xFFFF;
}

/** 1:1 decomp `RegisterTrainerInMatchCall()` (:1754-1763). */
function RegisterTrainerInMatchCall(): void {
  if (FlagGet('FLAG_HAS_MATCH_CALL')) {
    const matchCallFlagId = GetTrainerMatchCallFlag(_trainerBattleOpponentA);
    if (matchCallFlagId !== 0xFFFF) FlagSet(matchCallFlagId);
  }
}

/** 1:1 decomp `WasSecondRematchWon(table, firstBattleTrainerId)` (:1765-1774). */
function WasSecondRematchWon(table: ResolvedRematch[], firstBattleTrainerId: number): boolean {
  const tableId = FirstBattleTrainerIdToRematchTableId(table, firstBattleTrainerId);
  if (tableId === -1) return false;
  if (!HasTrainerBeenFought(table[tableId].trainerIds[1])) return false;
  return true;
}

/** 1:1 decomp `HasAtLeastFiveBadges()` (:1776-1793). */
function HasAtLeastFiveBadges(): boolean {
  let count = 0;
  for (let i = 0; i < sBadgeFlags.length; i++) {
    if (FlagGet(sBadgeFlags[i])) {
      if (++count >= 5) return true;
    }
  }
  return false;
}

/** 1:1 decomp `IncrementRematchStepCounter()` (:1797-1807). Decomp caller =
 *  overworld.c per-step — OW hook exported (per-step wiring debt). */
export function IncrementRematchStepCounter(): void {
  if (HasAtLeastFiveBadges()) {
    if (gSaveBlock1Ptr.trainerRematchStepCounter >= STEP_COUNTER_MAX) {
      gSaveBlock1Ptr.trainerRematchStepCounter = STEP_COUNTER_MAX;
    } else {
      gSaveBlock1Ptr.trainerRematchStepCounter++;
    }
  }
}

/** 1:1 decomp `IsRematchStepCounterMaxed()` (:1805-1812). */
function IsRematchStepCounterMaxed(): boolean {
  return HasAtLeastFiveBadges() && gSaveBlock1Ptr.trainerRematchStepCounter >= STEP_COUNTER_MAX;
}

/** 1:1 decomp `TryUpdateRandomTrainerRematches(mapGroup, mapNum)` (:1813-1818).
 *  Decomp caller = overworld.c on map load — OW hook exported. */
export function TryUpdateRandomTrainerRematches(mapGroup: number, mapNum: number): void {
  if (IsRematchStepCounterMaxed() && UpdateRandomTrainerRematches(_rematchTable(), mapGroup, mapNum)) {
    gSaveBlock1Ptr.trainerRematchStepCounter = 0;
  }
}

/** 1:1 decomp `DoesSomeoneWantRematchIn(mapGroup, mapNum)` (:1819-1823). */
export function DoesSomeoneWantRematchIn(mapGroup: number, mapNum: number): boolean {
  return DoesSomeoneWantRematchIn_(_rematchTable(), mapGroup, mapNum);
}

/** 1:1 decomp `IsRematchTrainerIn(mapGroup, mapNum)` (:1824-1828). */
export function IsRematchTrainerIn(mapGroup: number, mapNum: number): boolean {
  return IsRematchTrainerIn_(_rematchTable(), mapGroup, mapNum);
}

/** 1:1 decomp `GetRematchTrainerId(trainerId)` (:1829-1833). */
function GetRematchTrainerId(trainerId: number): number {
  return GetRematchTrainerIdFromTable(_rematchTable(), trainerId);
}

/** 1:1 decomp `GetLastBeatenRematchTrainerId(trainerId)` (:1834-1838) —
 *  consumed by match_call.c (Pokénav). */
export function GetLastBeatenRematchTrainerId(trainerId: number): number {
  return GetLastBeatenRematchTrainerIdFromTable(_rematchTable(), trainerId);
}

/** 1:1 decomp `ShouldTryRematchBattle()` (:1840-1846). */
export function ShouldTryRematchBattle(): boolean {
  if (IsFirstTrainerIdReadyForRematch(_rematchTable(), _trainerBattleOpponentA)) return true;
  return WasSecondRematchWon(_rematchTable(), _trainerBattleOpponentA);
}

/** 1:1 decomp `IsTrainerReadyForRematch()` (:1848-1851). */
export function IsTrainerReadyForRematch(): boolean {
  return IsTrainerReadyForRematch_(_rematchTable(), _trainerBattleOpponentA);
}

/** 1:1 decomp `HandleRematchVarsOnBattleEnd()` (:1852-1857) — vanilla quirk:
 *  SetBattledTrainersFlags is called HERE even though CB2_EndRematchBattle has
 *  ALREADY called it just before (flags set twice, no effect — reproduced). */
function HandleRematchVarsOnBattleEnd(): void {
  ClearTrainerWantRematchState(_rematchTable(), _trainerBattleOpponentA);
  SetBattledTrainersFlags();
}

/** 1:1 decomp `ShouldTryGetTrainerScript()` (:1859-1872). */
export function ShouldTryGetTrainerScript(): void {
  if (sNoOfPossibleTrainerRetScripts > 1) {
    sNoOfPossibleTrainerRetScripts = 0;
    sShouldCheckTrainerBScript = true;
    gSpecialVar.Result = 1;
  } else {
    sShouldCheckTrainerBScript = false;
    gSpecialVar.Result = 0;
  }
}

/** 1:1 decomp `CountBattledRematchTeams(trainerId)` (:1873-1890) — consumed
 *  by match_call.c. Vanilla quirk: trainerId indexes the TABLE (not a trainer). */
export function CountBattledRematchTeams(trainerId: number): number {
  const table = _rematchTable();
  if (!HasTrainerBeenFought(table[trainerId].trainerIds[0])) return 0;
  let i = 1;
  for (; i < REMATCHES_COUNT; i++) {
    if (table[trainerId].trainerIds[i] === 0) break;
    if (!HasTrainerBeenFought(table[trainerId].trainerIds[i])) break;
  }
  return i;
}

/** 1:1 decomp `CB2_EndRematchBattle()` (battle_setup.c:1351-1369) — like
 *  CB2_EndTrainerBattle, the OW-return/WhiteOut part lives in the boot's savedCallback;
 *  here the rest 1:1: victory → match call + flags + rematch vars. */
export function CB2_EndRematchBattle(): void {
  if (!IsPlayerDefeated(gBattleOutcome)) {
    RegisterTrainerInMatchCall();
    SetBattledTrainersFlags();
    HandleRematchVarsOnBattleEnd();
  }
}

/** 1:1 decomp `BattleSetup_StartRematchBattle()` (battle_setup.c:1371-1376):
 *  BATTLE_TYPE_TRAINER + savedCallback=CB2_EndRematchBattle + DoTrainerBattle +
 *  ScriptContext_Stop. Our equivalent of Stop = the returned poll (consumed
 *  by the `special` opcode interception → SetupNativeScript, which suspends the
 *  script and resumes it at the end of the battle — 1:1 ContinueScript). */
export function _bootRematchBattleForScript(): () => boolean {
  setBattleOutcome(0);
  _prepareTrainerBattleStart();
  let booted = false;
  void ensureGTrainersLoaded().then(() => {
    DoTrainerBattle();
    booted = true;
  }).catch((e) => {
    console.warn('[battle_setup] gTrainers failed — rematch cancelled', e);
    booted = true;
  });
  return () => {
    if (!booted) return false;
    const inB = (globalThis as { __rt?: { gMain?: { inBattle?: boolean } } }).__rt?.gMain?.inBattle ?? false;
    if (inB || gBattleOutcome === 0) return false;
    CB2_EndRematchBattle();
    return true;
  };
}

// ─── Specials 1:1 (replace the stubs of specials-registry) ───────────────

registerSpecial('GetTrainerBattleMode', () => GetTrainerBattleMode());
registerSpecial('ShowTrainerIntroSpeech', () => { ShowTrainerIntroSpeech(); });
registerSpecial('ShowTrainerCantBattleSpeech', () => { ShowTrainerCantBattleSpeech(); });
// 1:1 battle_setup.c:1440 PlayTrainerEncounterMusic — ported (song-table routing).
registerSpecial('PlayTrainerEncounterMusic', () => { PlayTrainerEncounterMusic(); });
// 1:1 trainer_see.c:666 TryPrepareSecondApproachingTrainer — ported (trainer_see.ts),
// routed via the globalThis bridge (ESM cycle trainer_see↔battle_setup).
registerSpecial('TryPrepareSecondApproachingTrainer', () => {
  (globalThis as { __trainerSee?: { TryPrepareSecondApproachingTrainer?: () => void } })
    .__trainerSee?.TryPrepareSecondApproachingTrainer?.();
  return 0;
});
// T-B rematches (replace the `() => 0` stubs of specials-registry).
registerSpecial('IsTrainerReadyForRematch', () => (IsTrainerReadyForRematch() ? 1 : 0));
registerSpecial('ShouldTryRematchBattle', () => (ShouldTryRematchBattle() ? 1 : 0));
registerSpecial('ShouldTryGetTrainerScript', () => { ShouldTryGetTrainerScript(); });
// `BattleSetup_StartRematchBattle` = intercepted by the `special` opcode
// (script-opcodes-special.ts) because it must SUSPEND the script (ScriptContext_Stop)
// → consumes _bootRematchBattleForScript() via the __battleSetup surface.

// Devtools/debug. (__runEventScript = run a map script by label, for
// the A/B of the trainer flow without walking up to the NPC.)
import { RunScriptImmediately as _RunScriptImmediately } from './script';
import { IncrementDailyWildBattles } from './tv';
(globalThis as Record<string, unknown>).__runEventScript = (label: string): void => _RunScriptImmediately(label);
(globalThis as Record<string, unknown>).__battleSetup = {
  BattleSetup_ConfigureTrainerBattle, GetTrainerBattleMode, HasTrainerBeenFought,
  SetBattledTrainersFlags, BattleSetup_GetTrainerPostBattleScript,
  // T-C trainer approach (trainer_see callers = debt).
  ConfigureTwoTrainersBattle, SetUpTwoTrainersBattle, GetTrainerFlagFromScriptPointer,
  // T-B rematches (consumed by the special opcode interception + match_call + OW hooks).
  _bootRematchBattleForScript, IsTrainerReadyForRematch, ShouldTryRematchBattle,
  DoesSomeoneWantRematchIn, IsRematchTrainerIn, GetLastBeatenRematchTrainerId,
  CountBattledRematchTeams, UpdateRematchIfDefeated,
  IncrementRematchStepCounter, TryUpdateRandomTrainerRematches,
  get sTrainerBattleMode() { return sTrainerBattleMode; },
  get sTrainerAIntroSpeech() { return sTrainerAIntroSpeech; },
  get sTrainerADefeatSpeech() { return sTrainerADefeatSpeech; },
  get sTrainerABattleScriptRetAddr() { return sTrainerABattleScriptRetAddr; },
  get sTrainerBattleEndScript() { return sTrainerBattleEndScript; },
  get opponentA() { return _trainerBattleOpponentA; },
};


// ─── Ex-engine/battle/battle-setup-helpers.ts (unification batch 8b) ──────────
// All of this block = battle_setup.c 1:1 (CreateScriptedWildMon :243, StartScripted
// WildBattle :489, CB2_StartFirstBattle :930, StartTrainerBattle :1272,
// GetTrainerALoseText :1517, GetEnvironmentId :636, transitions :696-861).
import { setBattleTypeFlags as _setBattleTypeFlags_BSH } from './engine/battle/state';
import {
  BATTLE_TYPE_FIRST_BATTLE as _BATTLE_TYPE_FIRST_BATTLE_BSH,
  BATTLE_TYPE_TRAINER as _BATTLE_TYPE_TRAINER_BSH,
  // VIS-14: double battle "two trainers who spot you" (battle_setup.c:1274-1275).
  BATTLE_TYPE_DOUBLE as _BATTLE_TYPE_DOUBLE_BSH,
  BATTLE_TYPE_TWO_OPPONENTS as _BATTLE_TYPE_TWO_OPPONENTS_BSH,
  // VIS-24: Wally catch tutorial (battle_setup.c:483).
  BATTLE_TYPE_WALLY_TUTORIAL as _BATTLE_TYPE_WALLY_TUTORIAL_BSH,
  // VIS-22: flags of the legendary/roamer battles (battle_setup.c:421-600).
  BATTLE_TYPE_ROAMER as _BATTLE_TYPE_ROAMER_BSH,
  BATTLE_TYPE_LEGENDARY as _BATTLE_TYPE_LEGENDARY_BSH,
  BATTLE_TYPE_KYOGRE_GROUDON as _BATTLE_TYPE_KYOGRE_GROUDON_BSH,
  BATTLE_TYPE_REGI as _BATTLE_TYPE_REGI_BSH,
  BATTLE_TYPE_GROUDON as _BATTLE_TYPE_GROUDON_BSH,
  BATTLE_TYPE_KYOGRE as _BATTLE_TYPE_KYOGRE_BSH,
  BATTLE_TYPE_RAYQUAZA as _BATTLE_TYPE_RAYQUAZA_BSH,
} from '../include/battle';
import {
  MON_DATA_SPECIES as _MON_DATA_SPECIES_BSH,
} from '../include/pokemon';
import {
  SPECIES_GROUDON as _SPECIES_GROUDON_BSH, SPECIES_KYOGRE as _SPECIES_KYOGRE_BSH,
  SPECIES_RAYQUAZA as _SPECIES_RAYQUAZA_BSH, SPECIES_DEOXYS as _SPECIES_DEOXYS_BSH,
  SPECIES_LUGIA as _SPECIES_LUGIA_BSH, SPECIES_HO_OH as _SPECIES_HO_OH_BSH,
  SPECIES_MEW as _SPECIES_MEW_BSH, SPECIES_REGIROCK as _SPECIES_REGIROCK_BSH,
  SPECIES_REGICE as _SPECIES_REGICE_BSH, SPECIES_REGISTEEL as _SPECIES_REGISTEEL_BSH,
  SPECIES_RALTS as _SPECIES_RALTS_BSH,
} from '../include/constants/species';
// VIS-24: CreateMaleMon (pokemon.c:2350) — deps of the Wally tutorial.
import { GetGenderFromSpeciesAndPersonality as _GetGenderFromSpeciesAndPersonality_BSH } from './pokemon';
import { Random32 as _Random32_BSH } from '../include/random';
import { MON_MALE as _MON_MALE_BSH, OT_ID_PRESET as _OT_ID_PRESET_BSH } from '../include/constants/pokemon';
import {
  MetatileBehavior_IsTallGrass as _MB_IsTallGrass_BSH,
  MetatileBehavior_IsLongGrass as _MB_IsLongGrass_BSH,
  MetatileBehavior_IsSandOrDeepSand as _MB_IsSandOrDeepSand_BSH,
  MetatileBehavior_IsIndoorEncounter as _MB_IsIndoorEncounter_BSH,
  MetatileBehavior_IsSurfableWaterOrUnderwater as _MB_IsSurfableWaterOrUnderwater_BSH,
  MetatileBehavior_IsDeepOrOceanWater as _MB_IsDeepOrOceanWater_BSH,
  MetatileBehavior_IsMountain as _MB_IsMountain_BSH,
  MetatileBehavior_GetBridgeType as _MB_GetBridgeType_BSH,
  MetatileBehavior_IsBridgeOverWater as _MB_IsBridgeOverWater_BSH,
} from './metatile_behavior';
import { TestPlayerAvatarFlags as _TestPlayerAvatarFlags_BSH } from './field_player_avatar';
import { PLAYER_AVATAR_FLAG_SURFING as _PLAYER_AVATAR_FLAG_SURFING_BSH } from '../include/global.fieldmap';
import { GetSavedWeather as _GetSavedWeather_BSH } from './field_weather_effect';
import { WEATHER_SANDSTORM as _WEATHER_SANDSTORM_BSH } from '../include/constants/weather';
import {
  GetMonData as _GetMonData_BSH, SetMonData as _SetMonData_BSH,
  createEmptyPokemon as _createEmptyPokemon_BSH, CreateMon as _CreateMon_BSH,
  gPlayerParty as _gPlayerParty_BSH, gEnemyParty as _gEnemyParty_BSH,
  PARTY_SIZE as _PARTY_SIZE_BSH, setupEnemyPartyForBattle as _setupEnemyPartyForBattle_BSH,
} from './engine/battle/party-storage';
import { resolveDecompConstant as _resolveDecompConstant_BSH } from '../harness/runtime/decomp-constants';
import { bootDecompBattleLoop as _bootDecompBattleLoop_BSH } from './engine/battle/battle-decomp-loop';
import { StringExpandPlaceholders as _StringExpandPlaceholders_BSH } from './string_util';
import { getText as _getText_BSH } from './script';
import { ENUM_B_1 as _B_TRANSITION_BSH } from '../include/battle_transition';

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

// (SPECIES_ZIGZAGOON imported from the leaf species-data above = 288. The old
//  local hardcode `= 287` was WRONG: 287 = SPECIES_MIGHTYENA → the Birch tutorial
//  spawned a Mightyena instead of a Zigzagoon. Decomp species.h:294 = 288.)

/** 1:1 decomp `OT_ID_PLAYER_ID` = 0 (= uses gSaveBlock2Ptr->playerTrainerId). */
const OT_ID_PLAYER_ID = 0;

/** 1:1 decomp `USE_RANDOM_IVS` (pokemon.c) = MAX_PER_STAT_IVS + 1 = 32. */
const USE_RANDOM_IVS = 32;

/** 1:1 decomp `BATTLE_ENVIRONMENT_*` (constants/battle.h). */
export const BATTLE_ENVIRONMENT_GRASS = 0;
export const BATTLE_ENVIRONMENT_LONG_GRASS = 1;
export const BATTLE_ENVIRONMENT_SAND = 2;
export const BATTLE_ENVIRONMENT_UNDERWATER = 3;
export const BATTLE_ENVIRONMENT_WATER = 4;
export const BATTLE_ENVIRONMENT_POND = 5;
export const BATTLE_ENVIRONMENT_MOUNTAIN = 6;
export const BATTLE_ENVIRONMENT_CAVE = 7;
export const BATTLE_ENVIRONMENT_BUILDING = 8;
export const BATTLE_ENVIRONMENT_PLAIN = 9;

/** 1:1 decomp `MAP_TYPE_*` (constants/map_types.h). */
const MAP_TYPE_TOWN = 1;
const MAP_TYPE_CITY = 2;
const MAP_TYPE_ROUTE = 3;
const MAP_TYPE_UNDERGROUND = 4;
const MAP_TYPE_UNDERWATER = 5;
const MAP_TYPE_OCEAN_ROUTE = 6;
const MAP_TYPE_UNKNOWN = 7;
const MAP_TYPE_INDOOR = 8;
const MAP_TYPE_SECRET_BASE = 9;

/** 1:1 decomp `MON_DATA_HELD_ITEM` = 22. */
const MON_DATA_HELD_ITEM = 22;

// ─── Scripted wild battle (battle_setup.c + scrcmd.c) — DORMANT (path V removal) ──
// Strict 1:1 port of the scripted-wild entries of path L. DORMANT: not yet
// wired to the setwildbattle/dowildbattle opcodes (the flip + A/B = next step,
// see [[voie-v-suppression-plan]] GAP-3). Additive → 0 regression.

/** 1:1 decomp `CreateScriptedWildMon(u16 species, u8 level, u16 item)` (battle_setup.c).
 *  ZeroEnemyPartyMons + CreateMon(&_gEnemyParty_BSH[0], species, level, USE_RANDOM_IVS,...) +
 *  (if item) SetMonData(MON_DATA_HELD_ITEM, item). Our port: `setupEnemyPartyForBattle`
 *  zeroes gEnemyParty then fills slot 0 with a FULL mon (createPokemonInstance =
 *  CreateMon 1:1, real stats/moves/IVs — NOT the simplified _CreateMon of Birch).
 *  Called by ScrCmd_setwildbattle (scrcmd.c:1869). */
export function CreateScriptedWildMon(species: number, level: number, item: number): void {
  // 1:1 decomp: ZeroEnemyPartyMons + CreateMon(&_gEnemyParty_BSH[0], species, level, USE_RANDOM_IVS,
  // FALSE, 0, OT_ID_PLAYER_ID, 0) + (if item) SetMonData(MON_DATA_HELD_ITEM, item). species/item
  // are already NUMERIC (u16) → direct numeric CreateMon, no more PokemonInstance detour.
  const mon = _createEmptyPokemon_BSH();
  _CreateMon_BSH(mon, species, level, 32 /* USE_RANDOM_IVS */, false, 0, 0 /* OT_ID_PLAYER_ID */, 0);
  if (item) _SetMonData_BSH(mon, MON_DATA_HELD_ITEM, item);
  _setupEnemyPartyForBattle_BSH([mon]);
}

/** 1:1 decomp `BattleSetup_StartScriptedWildBattle(void)` (battle_setup.c:489-499).
 *  LockPlayerFieldControls + `gMain.savedCallback = CB2_EndScriptedWildBattle` +
 *  `gBattleTypeFlags = 0` + `CreateBattleStartTask(GetWildBattleTransition(), 0)` +
 *  IncrementGameStat(TOTAL/WILD) + IncrementDailyWildBattles + TryUpdateGymLeaderRematchFromWild.
 *  Our port: `_bootDecompBattleLoop_BSH(true)` = CreateBattleStartTask (entry transition)
 *  + PlayBattleBGM + swap CB2_InitBattle + OW return (= equivalent of the savedCallback). The
 *  script CONTINUATION (CB2_EndScriptedWildBattle → CB2_ReturnToFieldContinueScript) is
 *  handled by the `SetupNativeScript` poll of the ScrCmd_dowildbattle caller (which resumes the
 *  script when the battle scene hands control back), 1:1 with the `ScriptContext_Stop()` of scrcmd.c:1882.
 *  Called by ScrCmd_dowildbattle (scrcmd.c:1879). _gEnemyParty_BSH[0] already set by CreateScriptedWildMon. */
export function BattleSetup_StartScriptedWildBattle(): void {
  // 1:1 decomp line 493: `gBattleTypeFlags = 0` (overwrite — pure scripted wild battle).
  _setBattleTypeFlags_BSH(0);
  // 1:1 decomp line 494: CreateBattleStartTask(GetWildBattleTransition(), 0) + (line 407 model)
  // gMain.savedCallback = OW return. _bootDecompBattleLoop_BSH(true) wraps both (1:1 CreateWildMon).
  _bootDecompBattleLoop_BSH(true);
  // 1:1 lines 495-498: TOTAL/WILD stats + TryUpdateGymLeaderRematchFromWild — globalThis
  // bridge set by battle_setup.ts (scrcmd ⇄ battle_setup cycle forbidden).
  // (IncrementDailyWildBattles = TV wave debt.)
  ((globalThis as Record<string, unknown>).__WildBattleStatsHook as (() => void) | undefined)?.();
}

// ─── Legendary / roamer battles (battle_setup.c:421-600) — VIS-22 1:1 ──────
// Line-by-line transcription of BattleSetup_StartRoamerBattle (:421),
// BattleSetup_StartLatiBattle (:501), BattleSetup_StartLegendaryBattle (:513),
// StartGroudonKyogreBattle (:552), StartRegiBattle (:569). Each fn = 1:1:
// specific gBattleTypeFlags + `CreateBattleStartTask(transition, song)`. The body of
// CreateBattleStartTask + Task_BattleStart + PlayMapChosenOrBattleBGM(song) is substituted by
// `_bootDecompBattleLoop_BSH(true, { transition, song })` (SAME
// substitution as BattleSetup_StartTrainerBattle / DoSpecialTrainerBattle Steven:
// bootDecompBattleLoop sets the entry transition + PlayBattleBGM + savedCallback
// OW return = CB2_EndScriptedWildBattle). gEnemyParty[0] is set UPSTREAM by
// `setwildbattle SPECIES_X, level` (ScrCmd_setwildbattle → CreateScriptedWildMon).
// LockPlayerFieldControls (decomp :515…): the script already holds the field lock (as
// BattleSetup_StartScriptedWildBattle above, which also omits it) → not called again.

/** 1:1 decomp `VERSION_RUBY` = 2 / `VERSION_EMERALD` = 3 (global.h:9-10). */
const VERSION_RUBY = 2;
const VERSION_EMERALD = 3;

/** 1:1 decomp `void BattleSetup_StartRoamerBattle(void)` (battle_setup.c:421-434).
 *  gBattleTypeFlags = BATTLE_TYPE_ROAMER + CreateBattleStartTask(GetWildBattleTransition(), 0).
 *  ⚠️ INERT: the roamer system (CreateRoamerMonObject which populates gEnemyParty from
 *  gSaveBlock1Ptr->roamer) is NOT ported (post-League; roamer.ts = partial seeding) and
 *  NO special wires this fn (the roamer battle starts from field code not ported).
 *  Transcribed for 1:1 completeness; without a valid roamer gEnemyParty it stays dormant. */
export function BattleSetup_StartRoamerBattle(): void {
  _setBattleTypeFlags_BSH(_BATTLE_TYPE_ROAMER_BSH >>> 0);
  _bootDecompBattleLoop_BSH(true, { transition: GetWildBattleTransition(), song: 0 });
  WildBattleStatsHook();
}

/** 1:1 decomp `void BattleSetup_StartLatiBattle(void)` (battle_setup.c:501-511).
 *  gBattleTypeFlags = BATTLE_TYPE_LEGENDARY + CreateBattleStartTask(GetWildBattleTransition(), 0).
 *  song = 0 → GetBattleBGM() = MUS_VS_WILD (BATTLE_TYPE_LEGENDARY alone is NOT detected
 *  by GetBattleBGM, only KYOGRE_GROUDON/REGI are — 1:1). Latias/Latios roaming. */
export function BattleSetup_StartLatiBattle(): void {
  _setBattleTypeFlags_BSH(_BATTLE_TYPE_LEGENDARY_BSH >>> 0);
  _bootDecompBattleLoop_BSH(true, { transition: GetWildBattleTransition(), song: 0 });
  WildBattleStatsHook();
}

/** 1:1 decomp `void BattleSetup_StartLegendaryBattle(void)` (battle_setup.c:513-550):
 *  gBattleTypeFlags = BATTLE_TYPE_LEGENDARY, then switch(GetMonData(gEnemyParty[0], SPECIES)):
 *  Groudon/Kyogre/Rayquaza set a dedicated flag + their own transition/music; Deoxys/Lugia/
 *  Ho-Oh/Mew = transition+music without a flag. Wired by `special BattleSetup_StartLegendaryBattle`
 *  (Groudon/Rayquaza: TerraCave_End, SkyPillar_Top). */
export function BattleSetup_StartLegendaryBattle(): void {
  let flags = _BATTLE_TYPE_LEGENDARY_BSH >>> 0;
  let transition: number;
  let song: number;

  switch (_GetMonData_BSH(_gEnemyParty_BSH[0], _MON_DATA_SPECIES_BSH) as number) {
    default:
    case _SPECIES_GROUDON_BSH:
      flags |= _BATTLE_TYPE_GROUDON_BSH;
      transition = _B_TRANSITION_BSH.B_TRANSITION_GROUDON;
      song = MUS_VS_KYOGRE_GROUDON;
      break;
    case _SPECIES_KYOGRE_BSH:
      flags |= _BATTLE_TYPE_KYOGRE_BSH;
      transition = _B_TRANSITION_BSH.B_TRANSITION_KYOGRE;
      song = MUS_VS_KYOGRE_GROUDON;
      break;
    case _SPECIES_RAYQUAZA_BSH:
      flags |= _BATTLE_TYPE_RAYQUAZA_BSH;
      transition = _B_TRANSITION_BSH.B_TRANSITION_RAYQUAZA;
      song = MUS_VS_RAYQUAZA;
      break;
    case _SPECIES_DEOXYS_BSH:
      transition = _B_TRANSITION_BSH.B_TRANSITION_BLUR;
      song = MUS_RG_VS_DEOXYS;
      break;
    case _SPECIES_LUGIA_BSH:
    case _SPECIES_HO_OH_BSH:
      transition = _B_TRANSITION_BSH.B_TRANSITION_BLUR;
      song = MUS_RG_VS_LEGEND;
      break;
    case _SPECIES_MEW_BSH:
      transition = _B_TRANSITION_BSH.B_TRANSITION_GRID_SQUARES;
      song = MUS_VS_MEW;
      break;
  }

  // 1:1: gBattleTypeFlags is set (with the species flag) BEFORE CreateBattleStartTask
  // (bootDecompBattleLoop reads gBattleTypeFlags for the intro/BGM).
  _setBattleTypeFlags_BSH(flags >>> 0);
  _bootDecompBattleLoop_BSH(true, { transition, song });
  WildBattleStatsHook();
}

/** 1:1 decomp `void StartGroudonKyogreBattle(void)` (battle_setup.c:552-567):
 *  gBattleTypeFlags = BATTLE_TYPE_LEGENDARY | BATTLE_TYPE_KYOGRE_GROUDON, transition
 *  ANGLED_WIPES (RUBY/Groudon) or RIPPLE (Emerald/Kyogre), music MUS_VS_KYOGRE_GROUDON.
 *  Wired by `special StartGroudonKyogreBattle`. gGameVersion (globalThis) = EMERALD (3)
 *  here → RIPPLE branch. */
export function StartGroudonKyogreBattle(): void {
  _setBattleTypeFlags_BSH((_BATTLE_TYPE_LEGENDARY_BSH | _BATTLE_TYPE_KYOGRE_GROUDON_BSH) >>> 0);

  const gGameVersion = ((globalThis as { gGameVersion?: number }).gGameVersion) ?? VERSION_EMERALD;
  let transition: number;
  if (gGameVersion === VERSION_RUBY)
    transition = _B_TRANSITION_BSH.B_TRANSITION_ANGLED_WIPES; // GROUDON
  else
    transition = _B_TRANSITION_BSH.B_TRANSITION_RIPPLE; // KYOGRE

  _bootDecompBattleLoop_BSH(true, { transition, song: MUS_VS_KYOGRE_GROUDON });
  WildBattleStatsHook();
}

/** 1:1 decomp `void StartRegiBattle(void)` (battle_setup.c:569-600):
 *  gBattleTypeFlags = BATTLE_TYPE_LEGENDARY | BATTLE_TYPE_REGI, transition by species
 *  (REGIROCK/REGICE/REGISTEEL, default GRID_SQUARES), music MUS_VS_REGI.
 *  Wired by `special StartRegiBattle` (IslandCave/DesertRuins/AncientTomb). */
export function StartRegiBattle(): void {
  _setBattleTypeFlags_BSH((_BATTLE_TYPE_LEGENDARY_BSH | _BATTLE_TYPE_REGI_BSH) >>> 0);

  const species = _GetMonData_BSH(_gEnemyParty_BSH[0], _MON_DATA_SPECIES_BSH) as number;
  let transitionId: number;
  switch (species) {
    case _SPECIES_REGIROCK_BSH:
      transitionId = _B_TRANSITION_BSH.B_TRANSITION_REGIROCK;
      break;
    case _SPECIES_REGICE_BSH:
      transitionId = _B_TRANSITION_BSH.B_TRANSITION_REGICE;
      break;
    case _SPECIES_REGISTEEL_BSH:
      transitionId = _B_TRANSITION_BSH.B_TRANSITION_REGISTEEL;
      break;
    default:
      transitionId = _B_TRANSITION_BSH.B_TRANSITION_GRID_SQUARES;
      break;
  }
  _bootDecompBattleLoop_BSH(true, { transition: transitionId, song: MUS_VS_REGI });
  WildBattleStatsHook();
}

// Wiring of the specials 1:1 (replace the `() => 0` stubs of specials-registry.ts).
// Model = DoSpecialTrainerBattle Steven (plain special that boots via bootDecompBattleLoop):
// the `waitstate` of the macro `special … waitstate=1` is released by
// ReturnToFieldFromBattleOrMenu when the battle returns (1:1 CB2_EndScriptedWildBattle →
// CB2_ReturnToFieldContinueScriptPlayMapMusic → ScriptContext_Enable).
registerSpecial('BattleSetup_StartLegendaryBattle', () => { BattleSetup_StartLegendaryBattle(); });
registerSpecial('StartGroudonKyogreBattle', () => { StartGroudonKyogreBattle(); });
registerSpecial('StartRegiBattle', () => { StartRegiBattle(); });
registerSpecial('BattleSetup_StartLatiBattle', () => { BattleSetup_StartLatiBattle(); });

/** 1:1 decomp `CB2_StartFirstBattle` (battle_setup.c:930-948) — entry of the 1st battle
 *  (Birch tutorial, Zigzagoon Lv2). `gBattleTypeFlags = BATTLE_TYPE_FIRST_BATTLE` +
 *  `gMain.savedCallback = CB2_EndFirstBattle` + `SetMainCallback2(CB2_InitBattle)`.
 *  The Zigzagoon enemy is spawned by SetUpBattleVarsAndBirchZigzagoon (called in the boot
 *  CB2_InitBattleInternal, FIRST_BATTLE gate). Our port: setBattleTypeFlags +
 *  _bootDecompBattleLoop_BSH(true) (= CreateBattleStartTask + swap CB2_InitBattle + OW return).
 *  Replaces path V `startBirchTutorialBattle` (path V removal). 1:1 DEBT: the
 *  decomp transition is B_TRANSITION_BLUR (CB2_GiveStarter); bootDecompBattleLoop falls
 *  back to SLICE (not all visual transitions are ported). */
export function StartFirstBattle(): void {
  _setBattleTypeFlags_BSH(_BATTLE_TYPE_FIRST_BATTLE_BSH >>> 0);
  _bootDecompBattleLoop_BSH(true);
}

/** 1:1 decomp `void CreateMaleMon(struct Pokemon *mon, u16 species, u8 level)` (pokemon.c:2350).
 *  do { otId=Random32(); personality=Random32(); } while (gender != MON_MALE);
 *  CreateMon(mon, species, level, USE_RANDOM_IVS, TRUE, personality, OT_ID_PRESET, otId).
 *  VIS-24 adaptation: CreateMaleMon belongs to pokemon.c but is not yet ported there
 *  (pokemon.ts); transcribed here (SOLE caller = StartWallyTutorialBattle) rather than
 *  opening pokemon.ts (outside the agent's scope). Returns the full mon (createEmptyPokemon +
 *  CreateMon 1:1, like CreateScriptedWildMon above). */
function _CreateMaleMon_BSH(species: number, level: number): ReturnType<typeof _createEmptyPokemon_BSH> {
  const mon = _createEmptyPokemon_BSH();
  let otId: number;
  let personality: number;
  do {
    otId = _Random32_BSH();
    personality = _Random32_BSH();
  } while (_GetGenderFromSpeciesAndPersonality_BSH(species, personality) !== _MON_MALE_BSH);
  // USE_RANDOM_IVS = MAX_PER_STAT_IVS + 1 = 32 (see CreateScriptedWildMon above).
  _CreateMon_BSH(mon, species, level, 32, true, personality >>> 0, _OT_ID_PRESET_BSH, otId >>> 0);
  return mon;
}

/** 1:1 decomp `void StartWallyTutorialBattle(void)` (battle_setup.c:480-487) — the battle where
 *  Wally catches a Ralts (capture demo, Petalburg). CreateMaleMon(&gEnemyParty[0],
 *  SPECIES_RALTS, 5) + LockPlayerFieldControls + `gMain.savedCallback =
 *  CB2_ReturnToFieldContinueScriptPlayMapMusic` + `gBattleTypeFlags = BATTLE_TYPE_WALLY_TUTORIAL`
 *  + CreateBattleStartTask(B_TRANSITION_SLICE, 0). Our port: the male Lv5 Ralts is placed
 *  in gEnemyParty[0] via setupEnemyPartyForBattle (SAME substitution as CreateScriptedWildMon:
 *  the decomp writes &gEnemyParty[0] directly). `_bootDecompBattleLoop_BSH(true, {transition,
 *  song})` = CreateBattleStartTask (transition SLICE, song 0) + savedCallback OW-continue-
 *  script return (= CB2_ReturnToFieldContinueScriptPlayMapMusic, SAME substitution as
 *  BattleSetup_StartScriptedWildBattle). LockPlayerFieldControls: the script already holds the
 *  field lock (omitted like BattleSetup_StartScriptedWildBattle). Wired by `special
 *  StartWallyTutorialBattle` (below). ⚠️ STAYS 1:1: the Wally battle controller
 *  (SetControllerToWally / battle_controller_wally.c) is NOT ported (player fallback,
 *  battle_controllers.ts:443) → the demo plays but Wally is not driven automatically
 *  (separate workstream L, flagged). */
export function StartWallyTutorialBattle(): void {
  const ralts = _CreateMaleMon_BSH(_SPECIES_RALTS_BSH, 5);
  _setupEnemyPartyForBattle_BSH([ralts]);
  _setBattleTypeFlags_BSH(_BATTLE_TYPE_WALLY_TUTORIAL_BSH >>> 0);
  _bootDecompBattleLoop_BSH(true, { transition: _B_TRANSITION_BSH.B_TRANSITION_SLICE, song: 0 });
}
// 1:1 wiring of the special (replaces the no-op stub of specials-registry.ts:776 — this one
// MUST be removed/commented by the owner of specials-registry.ts to guarantee that
// this registration wins, cf. convention « ported 1:1 … REMOVED from the stub-loop » ;
// registerSpecial = last-write-wins, the load order of the 2 modules is not guaranteed).
registerSpecial('StartWallyTutorialBattle', () => { StartWallyTutorialBattle(); });

/** 1:1 decomp `BattleSetup_StartTrainerBattle` (battle_setup.c:1272-1325) — single, outside
 *  frontier/hill. `gBattleTypeFlags = BATTLE_TYPE_TRAINER` + `gMain.savedCallback =
 *  CB2_EndTrainerBattle` + `DoTrainerBattle` (459 = CreateBattleStartTask(GetTrainerBattleTransition,0))
 *  + `ScriptContext_Stop`. Path L: `gTrainerBattleOpponent_A` already set by the caller;
 *  `CreateNPCTrainerParty` is called AT INIT (CB2_InitBattleInternal, battle_main.ts:836) →
 *  populates gEnemyParty. `_bootDecompBattleLoop_BSH(true)` = CreateBattleStartTask + swap CB2_InitBattle
 *  + OW return. 1:1 DEBT: IncrementGameStat(TOTAL/TRAINER_BATTLES) + TryUpdateGymLeaderRematchFromTrainer
 *  (stats) + GetTrainerBattleTransition (specific transition → SLICE fallback) — not ported. */
// 1:1 decomp battle_setup.c:102 (EWRAM `sTrainerADefeatSpeech`) — lose_text of the macro
// trainerbattle (charmap bytes, already encoded). NULL -> "" (gText_EmptyString2).
// Adaptation: the LABEL (string of the trainerbattle macro) lives in
// sTrainerADefeatSpeech (:121, TrainerBattleLoadArgs system); HERE = the charmap BYTES
// resolved at start (decomp: a single `const u8 *` var, merge = debt).
let sTrainerADefeatSpeechBytes: Uint8Array | null = null;
export function setTrainerADefeatSpeech(s: Uint8Array | null): void { sTrainerADefeatSpeechBytes = s; }
export function getTrainerADefeatSpeech(): Uint8Array | null { return sTrainerADefeatSpeechBytes; }

/** 1:1 decomp `GetTrainerALoseText` (battle_setup.c:1517-1528, outside SECRET_BASE which path L does not handle):
 *  `string = sTrainerADefeatSpeech; StringExpandPlaceholders(gStringVar4, string); return gStringVar4;`
 *  ⚠️ StringExpandPlaceholders WRITES into `out` and RETURNS the ADVANCED pointer (not the buffer) ->
 *  we return `out` (= gStringVar4), not the call's return value. */
export function GetTrainerALoseText(): Uint8Array {
  const out = new Uint8Array(256);
  _StringExpandPlaceholders_BSH(out, sTrainerADefeatSpeechBytes ?? new Uint8Array([0xFF]));
  return out;
}

// 1:1 decomp battle_setup.c:103 (EWRAM `sTrainerBDefeatSpeech`) — lose_text of the 2nd trainer of a
// 2-opponent battle (gTrainerBattleOpponent_B). Same adaptation as A: the LABEL lives in
// sTrainerBDefeatSpeech (:125, TrainerBattleLoadArgs), HERE = the charmap BYTES resolved at start.
let sTrainerBDefeatSpeechBytes: Uint8Array | null = null;
export function setTrainerBDefeatSpeech(s: Uint8Array | null): void { sTrainerBDefeatSpeechBytes = s; }
export function getTrainerBDefeatSpeech(): Uint8Array | null { return sTrainerBDefeatSpeechBytes; }

/** 1:1 decomp `GetTrainerBLoseText` (battle_setup.c:1530-1534):
 *  `StringExpandPlaceholders(gStringVar4, ReturnEmptyStringIfNull(sTrainerBDefeatSpeech)); return gStringVar4;`
 *  (no SECRET_BASE branch, unlike A). */
export function GetTrainerBLoseText(): Uint8Array {
  const out = new Uint8Array(256);
  _StringExpandPlaceholders_BSH(out, sTrainerBDefeatSpeechBytes ?? new Uint8Array([0xFF]));
  return out;
}

export function BattleSetup_StartTrainerBattle(defeatTextLabel?: string): void {
  // 1:1 battle_setup.c:1274-1277: two trainers who spot the player together
  // (gNoOfApproachingTrainers == 2) → double battle 2v2 (DOUBLE | TWO_OPPONENTS | TRAINER),
  // otherwise single (TRAINER). gNoOfApproachingTrainers is still not reset here: the
  // decomp reset (:1314) is ported by _prepareTrainerBattleStart, called AFTER the read by the
  // caller (startTrainerBattleAndGetPoll copies first into sNoOfPossibleTrainerRetScripts without
  // resetting to 0), so the value read stays the right one. gEnemyParty of both trainers (A + B)
  // is populated by CreateNPCTrainerParty at battle init (2v2 engine, doubles workstream).
  // Frontier (pyramid/hill: ZeroMonData/FillFrontierTrainersParties + BATTLE_TYPE_PYRAMID/
  // TRAINER_HILL, :1278-1310) OUTSIDE solo → not ported (debt, see the header comment).
  if (gNoOfApproachingTrainers_() === 2)
    _setBattleTypeFlags_BSH((_BATTLE_TYPE_DOUBLE_BSH | _BATTLE_TYPE_TWO_OPPONENTS_BSH | _BATTLE_TYPE_TRAINER_BSH) >>> 0);
  else
    _setBattleTypeFlags_BSH(_BATTLE_TYPE_TRAINER_BSH >>> 0);
  // 1:1 battle_setup.c:168 (TrainerBattleLoadArgs loads sTrainerADefeatSpeech from the lose_text
  // of the macro). getText(label) = charmap bytes, undefined if absent -> null.
  setTrainerADefeatSpeech(defeatTextLabel ? (_getText_BSH(defeatTextLabel) ?? null) : null);
  // 1:1 battle_setup.c:181/233: TrainerBattleLoadArgs ALSO loads sTrainerBDefeatSpeech (lose_text
  // of the 2nd trainer) for a 2-opponent battle. Resolved here LABEL→bytes (same path as A), consumed
  // by GetTrainerBLoseText (B_TXT_TRAINER2_LOSE_TEXT). Absent/single → null → empty string.
  setTrainerBDefeatSpeech(sTrainerBDefeatSpeech ? (_getText_BSH(sTrainerBDefeatSpeech) ?? null) : null);
  _bootDecompBattleLoop_BSH(true);
}

// ─── BattleSetup_GetEnvironmentId (battle_setup.c:636) ─────────────────────

/** E1 wire 1:1 strict: `PlayerGetDestCoords` (field_player_avatar.c) reads
 *  gObjectEvents[playerObjId].currentCoords (= INTERNAL coords with MAP_OFFSET).
 *  Lazy lookup via globalThis.__gObjectEvents to avoid an ESM cycle with
 *  player-avatar/object-events (= field hubs). */
function _PlayerGetDestCoords(): { x: number; y: number } {
  const oes = (globalThis as { __gObjectEvents?: Array<{ active?: boolean; isPlayer?: boolean; currentCoordsX?: number; currentCoordsY?: number }> }).__gObjectEvents;
  if (oes) {
    // gObjectEvents[0] = player in single. Looks for the 1st active isPlayer for robustness.
    for (const oe of oes) {
      if (oe?.active && oe.isPlayer) {
        return { x: oe.currentCoordsX ?? 0, y: oe.currentCoordsY ?? 0 };
      }
    }
    // Fallback to slot 0.
    const p = oes[0];
    if (p) return { x: p.currentCoordsX ?? 0, y: p.currentCoordsY ?? 0 };
  }
  return { x: 0, y: 0 };
}

/** E1 wire: `MapGridGetMetatileBehaviorAt(x, y)` (map-loader.ts:1721) exposed as a
 *  global. Takes INTERNAL coords. */
function _MapGridGetMetatileBehaviorAt(x: number, y: number): number {
  const fn = (globalThis as { MapGridGetMetatileBehaviorAt?: (x: number, y: number) => number }).MapGridGetMetatileBehaviorAt;
  return fn ? fn(x, y) : 0;
}

/** E1 wire: `gMapHeader.mapType` (= STRING "MAP_TYPE_ROUTE" in our port)
 *  → number 1:1 decomp enum. */
const _MAP_TYPE_STR_TO_NUM: Record<string, number> = {
  MAP_TYPE_TOWN: MAP_TYPE_TOWN, MAP_TYPE_CITY: MAP_TYPE_CITY,
  MAP_TYPE_ROUTE: MAP_TYPE_ROUTE, MAP_TYPE_UNDERGROUND: MAP_TYPE_UNDERGROUND,
  MAP_TYPE_UNDERWATER: MAP_TYPE_UNDERWATER, MAP_TYPE_OCEAN_ROUTE: MAP_TYPE_OCEAN_ROUTE,
  MAP_TYPE_UNKNOWN: MAP_TYPE_UNKNOWN, MAP_TYPE_INDOOR: MAP_TYPE_INDOOR,
  MAP_TYPE_SECRET_BASE: MAP_TYPE_SECRET_BASE,
};
function _getMapType(): number {
  const mh = (globalThis as { gMapHeader?: { mapType?: number | string } }).gMapHeader;
  const mt = mh?.mapType;
  if (typeof mt === 'number') return mt;
  if (typeof mt === 'string') return _MAP_TYPE_STR_TO_NUM[mt] ?? MAP_TYPE_TOWN;
  return MAP_TYPE_TOWN;
}

/** 1:1 decomp `BattleSetup_GetEnvironmentId()` (battle_setup.c:636-).
 *  Returns the BATTLE_ENVIRONMENT_* from metatile behavior + map type. */
export function BattleSetup_GetEnvironmentId(): number {
  const { x, y } = _PlayerGetDestCoords();
  const tileBehavior = _MapGridGetMetatileBehaviorAt(x, y);

  if (_MB_IsTallGrass_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_GRASS;
  if (_MB_IsLongGrass_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_LONG_GRASS;
  if (_MB_IsSandOrDeepSand_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_SAND;

  const mapType = _getMapType();
  switch (mapType) {
    case MAP_TYPE_TOWN:
    case MAP_TYPE_CITY:
    case MAP_TYPE_ROUTE:
      break;
    case MAP_TYPE_UNDERGROUND:
      if (_MB_IsIndoorEncounter_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_BUILDING;
      if (_MB_IsSurfableWaterOrUnderwater_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_POND;
      return BATTLE_ENVIRONMENT_CAVE;
    case MAP_TYPE_INDOOR:
    case MAP_TYPE_SECRET_BASE:
      return BATTLE_ENVIRONMENT_BUILDING;
    case MAP_TYPE_UNDERWATER:
      return BATTLE_ENVIRONMENT_UNDERWATER;
    case MAP_TYPE_OCEAN_ROUTE:
      if (_MB_IsSurfableWaterOrUnderwater_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_WATER;
      return BATTLE_ENVIRONMENT_PLAIN;
  }

  if (_MB_IsDeepOrOceanWater_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_WATER;
  if (_MB_IsSurfableWaterOrUnderwater_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_POND;
  if (_MB_IsMountain_BSH(tileBehavior)) return BATTLE_ENVIRONMENT_MOUNTAIN;
  // 1:1 decomp battle_setup.c:680-693 (missing branch = POUS-6, wrong background
  // on surf-bridge / Route 113 ash / sandstorm).
  if (_TestPlayerAvatarFlags_BSH(_PLAYER_AVATAR_FLAG_SURFING_BSH)) {
    // Is BRIDGE_TYPE_POND_*? (BRIDGE_TYPE_OCEAN = 0, see metatile_behavior.c).
    const BRIDGE_TYPE_OCEAN = 0;
    if (_MB_GetBridgeType_BSH(tileBehavior) !== BRIDGE_TYPE_OCEAN)
      return BATTLE_ENVIRONMENT_POND;
    if (_MB_IsBridgeOverWater_BSH(tileBehavior) === true)
      return BATTLE_ENVIRONMENT_WATER;
  }
  // 1:1 : `gSaveBlock1Ptr->location.mapGroup/mapNum == MAP_GROUP/NUM(MAP_ROUTE113)`.
  if (gSaveBlock1Ptr.location.mapGroup === MAP_GROUP(MAP_CONSTANTS.MAP_ROUTE113)
   && gSaveBlock1Ptr.location.mapNum === MAP_NUM(MAP_CONSTANTS.MAP_ROUTE113))
    return BATTLE_ENVIRONMENT_SAND;
  if (_GetSavedWeather_BSH() === _WEATHER_SANDSTORM_BSH)
    return BATTLE_ENVIRONMENT_SAND;

  return BATTLE_ENVIRONMENT_PLAIN;
}

// ─── Battle transition selection (battle_setup.c:696-861) ─────────────
//
// 1:1 strict. The decomp picks the TYPE of transition (B_TRANSITION_*) to pass to
// `CreateBattleStartTask(transition, song)` according to: zone type (normal/cave/flash/
// water) × difficulty (enemy weaker than the player? table[0] : table[1]).
// The executor (battle-decomp-loop.ts `_makeBattleStartTransitionCB2`) consumes the ID
// and falls back gracefully to SLICE for the transitions not yet implemented
// (= 100% of the non-SLICE = VISUAL/A/B workstream). Here = the deterministic LOGIC "each case".

/** 1:1 decomp `MON_DATA_SPECIES_OR_EGG` (pokemon.h enum) = 65. */
const MON_DATA_SPECIES_OR_EGG = 65;
/** 1:1 decomp `MON_DATA_HP` = 39. */
const MON_DATA_HP = 39;
/** 1:1 decomp `MON_DATA_LEVEL` = 56. */
const MON_DATA_LEVEL = 56;
/** 1:1 decomp `SPECIES_NONE` = 0 / `SPECIES_EGG` = 412. */
const SPECIES_NONE = 0;
const SPECIES_EGG = 412;

// 1:1 decomp battle_setup.c:51-56 — anonymous file-local enum (transition type
// → index into sBattleTransitionTable_*).
const TRANSITION_TYPE_NORMAL = 0;
const TRANSITION_TYPE_CAVE = 1;
const TRANSITION_TYPE_FLASH = 2;
const TRANSITION_TYPE_WATER = 3;

/** 1:1 decomp `sBattleTransitionTable_Wild[][2]` (battle_setup.c:114-120). The 1st
 *  transition is used if the enemy's level is LOWER than the player's, otherwise the 2nd.
 *  (static const array — not auto-extracted; transcribed 1:1 with ENUM_B_1 constants.) */
const sBattleTransitionTable_Wild: Record<number, [number, number]> = {
  [TRANSITION_TYPE_NORMAL]: [_B_TRANSITION_BSH.B_TRANSITION_SLICE,          _B_TRANSITION_BSH.B_TRANSITION_WHITE_BARS_FADE],
  [TRANSITION_TYPE_CAVE]:   [_B_TRANSITION_BSH.B_TRANSITION_CLOCKWISE_WIPE, _B_TRANSITION_BSH.B_TRANSITION_GRID_SQUARES],
  [TRANSITION_TYPE_FLASH]:  [_B_TRANSITION_BSH.B_TRANSITION_BLUR,           _B_TRANSITION_BSH.B_TRANSITION_GRID_SQUARES],
  [TRANSITION_TYPE_WATER]:  [_B_TRANSITION_BSH.B_TRANSITION_WAVE,           _B_TRANSITION_BSH.B_TRANSITION_RIPPLE],
};

/** 1:1 decomp `GetFlashLevel()` (overworld.c:988): `return gSaveBlock1Ptr->flashLevel`.
 *  FIX (Bug 5): DIRECT read of the source of truth `gSaveBlock1Ptr.flashLevel` (set by
 *  SetDefaultFlashLevel/SetFlashLevel on map load) instead of `globalThis.GetFlashLevel` — this
 *  bridge was NOT always armed on path L (field_screen_effect not loaded) → fallback 0 → a
 *  cave with Flash missed the FLASH transition and fell to NORMAL (white WHITE_BARS_FADE).
 *  `gSaveBlock1Ptr` is always available (imported above, singleton) → no more fallback. */
function _GetFlashLevel(): number {
  return gSaveBlock1Ptr.flashLevel & 0xF;
}

/** 1:1 decomp `GetBattleTransitionTypeByMap()` (battle_setup.c:696-719). */
export function GetBattleTransitionTypeByMap(): number {
  const { x, y } = _PlayerGetDestCoords();
  const tileBehavior = _MapGridGetMetatileBehaviorAt(x, y);

  if (_GetFlashLevel()) return TRANSITION_TYPE_FLASH;
  if (_MB_IsSurfableWaterOrUnderwater_BSH(tileBehavior)) return TRANSITION_TYPE_WATER;

  const mapType = _getMapType();
  let result: number;
  switch (mapType) {
    case MAP_TYPE_UNDERGROUND: result = TRANSITION_TYPE_CAVE;   break;
    case MAP_TYPE_UNDERWATER:  result = TRANSITION_TYPE_WATER;  break;
    default:                   result = TRANSITION_TYPE_NORMAL; break;
  }
  // FIX (Bug 5) — HOWLING guard: NORMAL (→ WHITE_BARS_FADE white) while the current header
  // is a cave/underground/underwater = the mapType was resolved wrongly (stale/unloaded header at
  // the time of the encounter, or unrecognised string → fallback MAP_TYPE_TOWN of `_getMapType`). We
  // report it to the lead with all the values to re-diagnose if the transition turns white again.
  if (result === TRANSITION_TYPE_NORMAL) {
    const rawMt = (globalThis as { gMapHeader?: { mapType?: number | string } }).gMapHeader?.mapType;
    if (rawMt === 'MAP_TYPE_UNDERGROUND' || rawMt === MAP_TYPE_UNDERGROUND
      || rawMt === 'MAP_TYPE_UNDERWATER' || rawMt === MAP_TYPE_UNDERWATER) {
      console.error('[battle_setup] GetBattleTransitionTypeByMap=NORMAL (white transition) while '
        + 'gMapHeader.mapType=' + String(rawMt) + ' (cave/underwater) — resolved mapType=' + mapType
        + ', flashLevel=' + _GetFlashLevel() + ', tileBehavior=0x' + tileBehavior.toString(16));
    }
  }
  return result;
}

/** 1:1 decomp `GetSumOfPlayerPartyLevel(numMons)` (battle_setup.c:721-738). Sums
 *  the levels of the first `numMons` player mons that are not eggs and not fainted. */
export function GetSumOfPlayerPartyLevel(numMons: number): number {
  let sum = 0;
  let remaining = numMons;
  for (let i = 0; i < _PARTY_SIZE_BSH; i++) {
    const mon = _gPlayerParty_BSH[i] as never;
    const species = _GetMonData_BSH(mon, MON_DATA_SPECIES_OR_EGG) as number;
    if (species !== SPECIES_EGG && species !== SPECIES_NONE && (_GetMonData_BSH(mon, MON_DATA_HP) as number) !== 0) {
      sum += _GetMonData_BSH(mon, MON_DATA_LEVEL) as number;
      if (--remaining === 0) break;
    }
  }
  return sum;
}

/** 1:1 decomp `GetWildBattleTransition()` (battle_setup.c:790-810). Returns the
 *  `B_TRANSITION_*` for a wild encounter according to zone × level.
 *  (`CurrentBattlePyramidLocation()` branch omitted: Pyramid = Battle Frontier out of
 *  scope → always equivalent to PYRAMID_LOCATION_NONE.) */
export function GetWildBattleTransition(): number {
  const transitionType = GetBattleTransitionTypeByMap();
  const enemyLevel = _GetMonData_BSH(_gEnemyParty_BSH[0] as never, MON_DATA_LEVEL) as number;
  const playerLevel = GetSumOfPlayerPartyLevel(1);

  const row = sBattleTransitionTable_Wild[transitionType] ?? sBattleTransitionTable_Wild[TRANSITION_TYPE_NORMAL];
  return (enemyLevel < playerLevel) ? row[0] : row[1];
}

/** 1:1 decomp `sBattleTransitionTable_Trainer[][2]` (battle_setup.c:121-127).
 *  ⚠️ Values by ENUM (the initial literals had 3 errors: 10≠ANGLED_
 *  WIPES(11), 6≠GRID_SQUARES(10), 7≠RIPPLE(6) — hardcode lesson paid again). */
const sBattleTransitionTable_Trainer: ReadonlyArray<readonly [number, number]> = [
  /* NORMAL */ [_B_TRANSITION_BSH.B_TRANSITION_POKEBALLS_TRAIL, _B_TRANSITION_BSH.B_TRANSITION_ANGLED_WIPES],
  /* CAVE   */ [_B_TRANSITION_BSH.B_TRANSITION_SHUFFLE, _B_TRANSITION_BSH.B_TRANSITION_BIG_POKEBALL],
  /* FLASH  */ [_B_TRANSITION_BSH.B_TRANSITION_BLUR, _B_TRANSITION_BSH.B_TRANSITION_GRID_SQUARES],
  /* WATER  */ [_B_TRANSITION_BSH.B_TRANSITION_SWIRL, _B_TRANSITION_BSH.B_TRANSITION_RIPPLE],
];

/** 1:1 decomp `GetSumOfEnemyPartyLevel(opponentId, numMons)` (battle_setup.c:740-788,
 *  normal trainer branch — frontier omitted). Reads the levels of gTrainers[id].party
 *  (the 4 unions share the level field). */
export function GetSumOfEnemyPartyLevel(opponentId: number, numMons: number): number {
  const trainers = (globalThis as { __gTrainers?: Record<number, { party?: unknown }> }).__gTrainers;
  const t = trainers?.[opponentId];
  if (!t?.party) return 0;
  // Two possible shapes: the JSON bridge exposes `party` as a direct ARRAY
  // (JsonTrainerMember[], battle-trainer-data-bridge.ts:47); the decomp struct shape
  // (TrainerPartyData) has the 4 unions. (The 1st attempt only read the unions → 0 → the trainer
  // transition always fell on row[0].)
  type _Mon = { lvl?: number; level?: number };
  const p = t.party as Record<string, _Mon[]> | _Mon[];
  const arr: _Mon[] = Array.isArray(p)
    ? p
    : (p.NoItemDefaultMoves ?? p.NoItemCustomMoves ?? p.ItemDefaultMoves ?? p.ItemCustomMoves ?? []);
  let sum = 0;
  // 1:1 .c struct: the field is called `lvl` (TrainerMonNoItemDefaultMoves) —
  // `level` as fallback (raw JSON shape of the bridge).
  for (let i = 0; i < Math.min(numMons, arr.length); i++) sum += arr[i]?.lvl ?? arr[i]?.level ?? 0;
  return sum;
}

/** 1:1 decomp `GetTrainerBattleTransition()` (battle_setup.c:812-862).
 *  SECRET_BASE / Elite Four / Champion / Magma / Aqua branches included
 *  (classes resolved by constant — unreachable in the demo, still exact). */
export function GetTrainerBattleTransition(): number {
  const g = globalThis as {
    __battleSetup?: { opponentA?: number };
    __gTrainers?: Record<number, { trainerClass?: number; doubleBattle?: boolean }>;
  };
  const opponentA = g.__battleSetup?.opponentA ?? 0;
  const t = g.__gTrainers?.[opponentA];
  const cls = t?.trainerClass ?? -1;
  const C = (name: string): number => (_resolveDecompConstant_BSH(name) as number | undefined) ?? -2;
  // ⚠️ Values by ENUM — the initial literals were ALL shifted
  // (SIDNEY 13≠12, CHAMPION 17≠16, AQUA 11(!)=ANGLED_WIPES, MAGMA 12=SIDNEY).
  if (cls === C('TRAINER_CLASS_ELITE_FOUR')) {
    if (opponentA === C('TRAINER_SIDNEY')) return _B_TRANSITION_BSH.B_TRANSITION_SIDNEY;
    if (opponentA === C('TRAINER_PHOEBE')) return _B_TRANSITION_BSH.B_TRANSITION_PHOEBE;
    if (opponentA === C('TRAINER_GLACIA')) return _B_TRANSITION_BSH.B_TRANSITION_GLACIA;
    if (opponentA === C('TRAINER_DRAKE')) return _B_TRANSITION_BSH.B_TRANSITION_DRAKE;
    return _B_TRANSITION_BSH.B_TRANSITION_CHAMPION;
  }
  if (cls === C('TRAINER_CLASS_CHAMPION')) return _B_TRANSITION_BSH.B_TRANSITION_CHAMPION;
  if (cls === C('TRAINER_CLASS_TEAM_MAGMA') || cls === C('TRAINER_CLASS_MAGMA_LEADER') || cls === C('TRAINER_CLASS_MAGMA_ADMIN')) return _B_TRANSITION_BSH.B_TRANSITION_MAGMA;
  if (cls === C('TRAINER_CLASS_TEAM_AQUA') || cls === C('TRAINER_CLASS_AQUA_LEADER') || cls === C('TRAINER_CLASS_AQUA_ADMIN')) return _B_TRANSITION_BSH.B_TRANSITION_AQUA;
  const minPartyCount = t?.doubleBattle ? 2 : 1;
  const transitionType = GetBattleTransitionTypeByMap();
  const enemyLevel = GetSumOfEnemyPartyLevel(opponentA, minPartyCount);
  const playerLevel = GetSumOfPlayerPartyLevel(minPartyCount);
  const row = sBattleTransitionTable_Trainer[transitionType] ?? sBattleTransitionTable_Trainer[0];
  return (enemyLevel < playerLevel) ? row[0] : row[1];
}

// ─── Devtools expose ───────────────────────────────────────────────────────

Object.assign(((globalThis as Record<string, unknown>).__battleSetupHelpers ??= {}) as object, {
  BattleSetup_GetEnvironmentId,
  BATTLE_ENVIRONMENT_GRASS, BATTLE_ENVIRONMENT_LONG_GRASS,
  BATTLE_ENVIRONMENT_SAND, BATTLE_ENVIRONMENT_UNDERWATER,
  BATTLE_ENVIRONMENT_WATER, BATTLE_ENVIRONMENT_POND,
  BATTLE_ENVIRONMENT_MOUNTAIN, BATTLE_ENVIRONMENT_CAVE,
  BATTLE_ENVIRONMENT_BUILDING, BATTLE_ENVIRONMENT_PLAIN,
  // Transition selection (Phase 4) — exposed for deterministic harness verification.
  GetWildBattleTransition, GetBattleTransitionTypeByMap, GetSumOfPlayerPartyLevel,
  GetTrainerBattleTransition, GetSumOfEnemyPartyLevel,
});

void MAP_TYPE_UNKNOWN;
