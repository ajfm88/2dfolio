/**
 * battle/script-interpreter.ts — 1:1 decomp `src/battle_script_commands.c`
 * bytecode interpreter.
 *
 * Source of truth (1:1 decomp):
 *   - `refs/pokeemeraude/src/battle_script_commands.c` (~10000 lines,
 *     249 Cmd_* opcodes)
 *   - `refs/pokeemeraude/include/constants/battle_script_commands.h`
 *     (= B_SCR_OP_* constants 0x00..0xF8)
 *   - `refs/pokeemeraude/asm/macros/battle_script.inc` (= macros)
 *   - `refs/pokeemeraude/data/battle_scripts_1.s` (~5000 lines
 *     scripts for each move + status flow)
 *   - `refs/pokeemeraude/data/battle_scripts_2.s` (~500 lines)
 *
 * Architecture:
 *   - BYTECODE = u8 array extracted by `compile-decomp-bytecode.mjs` (= 12243
 *     bytes, 3275 opcodes total, 619 labels). Source: `auto-asm-bytecode/data/
 *     battle_scripts_1-bytecode.ts` + `battle_scripts_2-bytecode.ts`.
 *   - `gBattleScriptCommandsTable[]` = jump table 256 entries → Cmd_X handler.
 *   - Each Cmd_X reads its args via ScriptContext + modifies state (= gBattleMons,
 *     gBattlerAttacker, gBattlerTarget, gMoveResultFlags, gBattleScripting, etc.).
 *
 * Battle context state (= globals in the decomp, struct in our port):
 *   - gBattleMons[4]: array of struct BattleMon (4 = max battlers: 2 single +
 *     2 partners in doubles).
 *   - gBattlerAttacker / gBattlerTarget: u8 index into gBattleMons[].
 *   - gCurrentMove : u16 move id (= MOVE_TACKLE etc.).
 *   - gMoveResultFlags : u8 bits (HIT_*, MISSED, IMMUNE, etc.).
 *   - gBattleScripting.dmg : u32 damage of the current attack.
 *   - gBattleScripting.statChanger : u8 stat id × 16 + direction (stat changes).
 *   - gBattleScripting.statAnimPlayed : bool.
 *   - gBattleControllerExecFlags: u32 bitmask of which battlers are currently
 *     animating (= waitstate polls this flag).
 *
 * The bytecode is pointed to by gBattleScriptsForMoveEffects (= start of BYTECODE), accessed
 * by offset. Each move effect (= EFFECT_HIT, EFFECT_BURN_HIT, EFFECT_DRAGON_RAGE,
 * etc., ~200 in total) has its own script that branches into the bytecode.
 *
 * Status (2026-06-05) — the bytecode is the REAL battle ENGINE:
 *   - Interpreter loop + 256-entry jump table (gBattleScriptCommandsTable): operational.
 *   - The Cmd_* opcodes are ported (battle-script-commands.ts + cmd-niveau-*); a COMPLETE
 *     battle (move → damage/crit/STAB/types/abilities/statuses/stat-changes → KO → EXP/level-up
 *     → end → back to OW) runs on it, verified 1:1. Gaps = niche effects + link/Frontier.
 *   - Path L reads this bytecode DIRECTLY; path V (battle-flow.ts, in-game) borrows it
 *     for damage via wire-bytecode-bridge.ts (flag __USE_BYTECODE_FOR_DAMAGE__, ON by default).
 *   ⚠️ The old text « ~30 opcodes, the rest stubs, battle-flow simplified formula » (session 132)
 *     was OUTDATED and misleading — corrected.
 */

import { Random } from '../../random';
import { tickBattleControllers } from '../../battle_controllers';
import {
  setCurrentActionFuncId, setMoveResultFlags, setActiveBattler,
  gBattleControllerExecFlags, gPauseCounterBattle, setPauseCounterBattle,
} from './state';
import { B_ACTION_TRY_FINISH } from './constants';
import { BATTLE_SCRIPTS_FOR_MOVE_EFFECTS } from '../decomp-data/auto-asm-bytecode/data/battle_scripts_1-jump-table';
import { OPCODE_NAMES, getOpcodeName } from './opcode-names';

// ─── Battle state types (1:1 decomp include/battle.h) ──────────────────────

/** 1:1 decomp `struct BattlePokemon` (battle.h). */
export interface BattleMon {
  species: number;
  attack: number;
  defense: number;
  speed: number;
  spAttack: number;
  spDefense: number;
  moves: number[];        // 4 moves
  hpIV: number; attackIV: number; defenseIV: number;
  speedIV: number; spAttackIV: number; spDefenseIV: number;
  isEgg: boolean; abilityNum: number;
  statStages: number[];   // STAT_ATK..STAT_EVASION (= 7 entries -6..+6)
  ability: number;
  type1: number; type2: number;
  pp: number[];           // 4 entries
  hp: number; level: number; friendship: number;
  maxHP: number;
  item: number;
  nickname: string;       // 10 bytes
  ppBonuses: number;
  otName: string;         // 7 bytes
  experience: number;
  personality: number;
  status1: number;        // STATUS1_* (poison/burn/etc.)
  status2: number;        // STATUS2_* (confusion/flinch/etc.)
  otId: number;
}

/** 1:1 decomp `struct BattleScripting` — defined in `state.ts` (= BattleScripting).
 *  Avoids duplicating the interface; import from ./state if typing is needed. */

/** 1:1 decomp battle script context. */
export interface BattleScriptContext {
  scriptPtr: number;          // offset into BYTECODE
  scriptPtrStack: number[];   // call stack for `call` opcode (max 8 deep)
  comparisonResult: number;   // 0=lt, 1=eq, 2=gt after the last comparison
  dataPtr: number[];          // 4-entry pointer scratch (analogue of ctx->data in the decomp)
}

// ─── Bytecode storage ───────────────────────────────────────────────────────

let _BYTECODE: Uint8Array | null = null;
let _LABELS: Record<string, number> = {};
/** Length of battle_scripts_1 in the concatenated bytecode (= base of the offsets
 *  of scripts_2). The jump OPERANDS emitted by the generator in scripts_2
 *  are LOCAL _2 offsets (the loader only shifts the LABELS) -> relocated on the fly
 *  in the stepper (cf. stepBattleScriptCommand). */
let _scripts2Shift = 0;

/** Loads the battle script bytecode at boot. */
export async function loadBattleScriptBytecode(): Promise<void> {
  if (_BYTECODE) return;
  const mod1 = await import('../decomp-data/auto-asm-bytecode/data/battle_scripts_1-bytecode');
  const mod2 = await import('../decomp-data/auto-asm-bytecode/data/battle_scripts_2-bytecode');
  // Concatenate the two bytecode files. battle_scripts_2 offset shifts by len(scripts_1).
  const bytes1 = new Uint8Array(mod1.BYTECODE);
  const bytes2 = new Uint8Array(mod2.BYTECODE);
  const combined = new Uint8Array(bytes1.length + bytes2.length);
  combined.set(bytes1, 0);
  combined.set(bytes2, bytes1.length);
  _BYTECODE = combined;
  _scripts2Shift = bytes1.length;
  // Merge labels (= scripts_2 offsets are post-1).
  _LABELS = { ...mod1.LABELS };
  for (const [k, v] of Object.entries(mod2.LABELS)) {
    _LABELS[k] = v + bytes1.length;
  }
  console.log(`[battle/script-interpreter] loaded ${combined.length} bytes, ${Object.keys(_LABELS).length} labels`);
}

/** Resolves a label string → byte offset in BYTECODE. */
export function getBattleScriptOffset(label: string): number {
  return _LABELS[label] ?? -1;
}

/** 1:1 decomp `gBattleScriptsForMoveEffects[effect]` — resolves an effect id
 *  (= EFFECT_HIT..EFFECT_CAMOUFLAGE, 0..213) to its byte offset in
 *  BYTECODE. Returns -1 if effect is out-of-range or the label is not found.
 *
 *  Used by: metronome, mirrormove, callenvironmentattack,
 *  jumptocalledmove, presentdamagecalculation. */
export function getMoveEffectScriptOffset(effect: number): number {
  if (effect < 0 || effect >= BATTLE_SCRIPTS_FOR_MOVE_EFFECTS.length) return -1;
  const label = BATTLE_SCRIPTS_FOR_MOVE_EFFECTS[effect];
  return _LABELS[label] ?? -1;
}

// ─── Reader helpers (analogue of ScriptReadByte/Halfword/Word) ─────────────

/** Read u8 at ctx.scriptPtr + advance. */
export function readByte(ctx: BattleScriptContext): number {
  if (!_BYTECODE) return 0;
  const v = _BYTECODE[ctx.scriptPtr];
  ctx.scriptPtr++;
  return v;
}

/** Read u16 little-endian at ctx.scriptPtr + advance. */
export function readHalfword(ctx: BattleScriptContext): number {
  const lo = readByte(ctx);
  const hi = readByte(ctx);
  return lo | (hi << 8);
}

/** Read u32 little-endian at ctx.scriptPtr + advance. */
export function readWord(ctx: BattleScriptContext): number {
  const lo = readHalfword(ctx);
  const hi = readHalfword(ctx);
  return lo | (hi << 16);
}

// Keep aliases for internal use.
const _readByte = readByte;
const _readHalfword = readHalfword;
const _readWord = readWord;

// ─── Opcode handlers ────────────────────────────────────────────────────────

/** Handler returns TRUE if the script must pause (= wait for anim/UI), FALSE to
 *  continue immediately to the next opcode. */
export type BattleOpcodeHandler = (ctx: BattleScriptContext) => boolean;

/** 1:1 decomp `gBattleScriptingCommandsTable[]` (battle_script_commands.c).
 *  256 entries, 249 used (0x00..0xF8), rest = nop. */
const _commands: BattleOpcodeHandler[] = new Array(256).fill(null);

// ─── Opcode implementations 1:1 decomp ──────────────────────────────────────

/** 0x83 nop / unused slots → no-op + advance. */
function _Cmd_nop(_ctx: BattleScriptContext): boolean { return false; }

/** 0x28 goto : ScriptJump(ctx, ReadWord(ctx)). */
function _Cmd_goto(ctx: BattleScriptContext): boolean {
  const offset = _readWord(ctx);
  ctx.scriptPtr = offset;
  return false;
}

/** 0x41 call : ScriptCall(ctx, ReadWord(ctx)). */
function _Cmd_call(ctx: BattleScriptContext): boolean {
  const offset = _readWord(ctx);
  ctx.scriptPtrStack.push(ctx.scriptPtr);
  ctx.scriptPtr = offset;
  return false;
}

/** 0x3C return : ctx->scriptPtr = pop stack. */
function _Cmd_return(ctx: BattleScriptContext): boolean {
  const popped = ctx.scriptPtrStack.pop();
  if (popped === undefined) {
    // Underflow = script done.
    ctx.scriptPtr = -1;
    return true;
  }
  ctx.scriptPtr = popped;
  return false;
}

/** 0x3D end: 1:1 decomp `Cmd_end` (battle_script_commands.c:3953-3961) — end of the
 *  action script → switches `gCurrentActionFuncId = B_ACTION_TRY_FINISH`
 *  (= RunTurnActionsFunctions chains TryFinish → ActionFinished → next battler:
 *  this IS the EXEC_SCRIPT → TRY_FINISH transition of the decomp turn).
 *  `scriptPtr = -1` also for path V compat (while loop that stops on
 *  scriptPtr < 0; gCurrentActionFuncId is ignored there and reset on the next run).
 *  (BATTLE_TYPE_ARENA → BattleArena_AddSkillPoints deferred Frontier.) */
function _Cmd_end(ctx: BattleScriptContext): boolean {
  // EXEC_SCRIPT → TRY_FINISH transition: ONLY for path L (shared persistent ctx).
  // Path V (LOCAL ctx) reads gMoveResultFlags AFTER the loop to
  // decode typeMul/missed (wire-bytecode-bridge:354) → we must NOT reset it
  // here or path V regresses. Transition scaffolding (P6 removes path V).
  if (ctx === gBattleScriptContext) {
    setMoveResultFlags(0);
    setActiveBattler(0);
    setCurrentActionFuncId(B_ACTION_TRY_FINISH);
  }
  ctx.scriptPtr = -1;
  return true;
}

/** 0x3E end2: 1:1 decomp `Cmd_end2` (battle_script_commands.c:3963-3967) — like
 *  end but without resetting gMoveResultFlags. → B_ACTION_TRY_FINISH (path L only). */
function _Cmd_end2(ctx: BattleScriptContext): boolean {
  if (ctx === gBattleScriptContext) {
    setActiveBattler(0);
    setCurrentActionFuncId(B_ACTION_TRY_FINISH);
  }
  ctx.scriptPtr = -1;
  return true;
}

/** 0x3F end3 : alias of end (= certain selection scripts). */
function _Cmd_end3(ctx: BattleScriptContext): boolean {
  ctx.scriptPtr = -1;
  return true;
}

/** 0x39 pause: 1:1 decomp `Cmd_pause` (battle_script_commands.c:3917-3928) —
 *  waits until gBattleControllerExecFlags == 0, THEN counts `value` frames via
 *  gPauseCounterBattle before advancing (+3 = opcode + halfword). The stepper has
 *  already consumed the opcode (scriptPtr++) → "stay" = step scriptPtr back (same
 *  convention as the controller opcodes of battle-script-commands.ts). */
function _Cmd_pause(ctx: BattleScriptContext): boolean {
  if (gBattleControllerExecFlags !== 0) {
    ctx.scriptPtr--;          // re-runs the opcode on the next frame
    return false;
  }
  const value = _readHalfword(ctx);
  setPauseCounterBattle(gPauseCounterBattle + 1);
  if (gPauseCounterBattle >= value) {
    setPauseCounterBattle(0);
    return true;              // scriptPtr is already at opcode+3 (readHalfword)
  }
  ctx.scriptPtr -= 3;          // steps back onto the opcode (undoes ++ and halfword)
  return false;
}

/** 0x3A waitstate: 1:1 decomp `Cmd_waitstate` (battle_script_commands.c:3930-3934)
 *  — ONLY advances when gBattleControllerExecFlags == 0 (text/anim/hp update of the
 *  controller finished). It used to be an "always advance" stub → scripts chained into
 *  the next opcode while the controller was still working (races). */
function _Cmd_waitstate(ctx: BattleScriptContext): boolean {
  if (gBattleControllerExecFlags !== 0) {
    ctx.scriptPtr--;          // re-runs the opcode on the next frame
    return false;
  }
  return true;
}

/** 0x29 jumpifbyte: 1:1 decomp Cmd_jumpifbyte (battle_script_commands.c).
 *  Compare byte at ptr vs value, jump if condition met. */
function _Cmd_jumpifbyte(ctx: BattleScriptContext): boolean {
  const _condition = _readByte(ctx);
  const _ptr = _readWord(ctx);
  const _value = _readByte(ctx);
  const _jumpPtr = _readWord(ctx);
  // Note: real byte compare via cmd-niveau-33 (= overrides this stub).
  return false;
}

/** 0x2E setbyte : write byte at ptr. */
function _Cmd_setbyte(ctx: BattleScriptContext): boolean {
  const _ptr = _readWord(ctx);
  const _value = _readByte(ctx);
  // Note: real write via cmd-niveau-33 (= overrides this stub).
  return false;
}

// ─── Stubs for the other ~239 opcodes ───────────────────────────────────────

/** Generic stub: log warn + advance (= no arg consumed, so the next opcode
 *  will only be interpreted correctly if the current opcode had no
 *  args. Opcodes with args must be implemented properly
 *  before this interpreter is used in gameplay).
 *
 *  Note: each of these opcodes is ported 1:1 decomp via cmd-niveau-*.ts (239 ports).
 *  Priority (= scripts used in early game):
 *    1. accuracycheck, critcalc, damagecalc, typecalc (= base moves)
 *    2. attackanimation, healthbarupdate, datahpupdate, resultmessage
 *    3. seteffectprimary, seteffectsecondary (= side effects)
 *    4. tryfaintmon, dofaintanimation, cleareffectsonfaint
 *    5. statbuffchange (= stat changes)
 *    6. jumpifstatus, jumpifability, jumpiftype, jumpifstat
 *    7. moveend (= cleanup post-move)
 *    8. switchindataupdate, switchinanim, switchineffects (= switching)
 */
function _Cmd_stub(name: string): BattleOpcodeHandler {
  return (_ctx: BattleScriptContext) => {
    // Note: we do NOT advance ctx.scriptPtr because we don't know how many args
    // the opcode consumes. The loop will be infinite if we are in active gameplay.
    // SAFE because this interpreter is only called via runBattleScript below,
    // which detects the stubs and returns TRUE (= pause). In practice, the tutorial
    // battle uses battle-flow.ts (= separate TS path, not bytecode).
    console.warn(`[battle/script-interpreter] stub opcode ${name} — not overridden by cmd-niveau-* (= rare)`);
    return true;
  };
}

// ─── Dispatch table init ────────────────────────────────────────────────────

/** Initialize the 256-entry dispatch table. Implemented opcodes are set;
 *  the stubs carry their 1:1 decomp name for debugging (from OPCODE_NAMES). */
function _initCommandsTable(): void {
  // Default ALL slots to stub-by-name. Real handlers below + cmd-niveau-N
  // installers will overwrite. _Cmd_stub uses OPCODE_NAMES for diagnostics.
  for (let i = 0; i < 256; i++) {
    const name = OPCODE_NAMES[i] ?? 'nop_unused';
    _commands[i] = _Cmd_stub(name);
  }
  // Actually implemented:
  _commands[0x28] = _Cmd_goto;
  // 0x29 jumpifbyte: installed by cmd-niveau-33 (= uses memory-map).
  // Note: _Cmd_jumpifbyte legacy removed: it blocked
  // jumpifbyte cMULTISTRING_CHOOSER etc. everywhere.
  // 0x2E setbyte: installed by cmd-niveau-33 (= uses memory-map). The legacy stub
  // local _Cmd_setbyte (= consumes args without writing) used to be installed here
  // but blocked setbyte gBattlerTarget=0 etc. → infinite loops Intimidate.
  _commands[0x39] = _Cmd_pause;
  _commands[0x3A] = _Cmd_waitstate;
  _commands[0x3C] = _Cmd_return;
  _commands[0x3D] = _Cmd_end;
  _commands[0x3E] = _Cmd_end2;
  _commands[0x3F] = _Cmd_end3;
  _commands[0x41] = _Cmd_call;
  _commands[0x83] = _Cmd_nop;
  // Legacy stub record kept dead for reference — OPCODE_NAMES above
  // is now the source of truth (1:1 decomp `gBattleScriptingCommandsTable`).
  void ({
    0x00: 'attackcanceler', 0x01: 'accuracycheck', 0x02: 'attackstring',
    0x03: 'ppreduce', 0x04: 'critcalc', 0x05: 'damagecalc', 0x06: 'typecalc',
    0x07: 'adjustnormaldamage', 0x08: 'adjustnormaldamage2',
    0x09: 'attackanimation', 0x0A: 'waitanimation', 0x0B: 'healthbarupdate',
    0x0C: 'datahpupdate', 0x0D: 'critmessage', 0x0E: 'effectivenesssound',
    0x0F: 'resultmessage', 0x10: 'printstring', 0x11: 'printselectionstring',
    0x12: 'waitmessage', 0x13: 'printfromtable',
    0x14: 'printselectionstringfromtable', 0x15: 'seteffectwithchance',
    0x16: 'seteffectprimary', 0x17: 'seteffectsecondary',
    0x18: 'clearstatusfromeffect', 0x19: 'tryfaintmon',
    0x1A: 'dofaintanimation', 0x1B: 'cleareffectsonfaint',
    0x1C: 'jumpifstatus', 0x1D: 'jumpifstatus2', 0x1E: 'jumpifability',
    0x1F: 'jumpifsideaffecting', 0x20: 'jumpifstat',
    0x21: 'jumpifstatus3condition', 0x22: 'jumpiftype', 0x23: 'getexp',
    0x24: 'checkteamslost', 0x25: 'movevaluescleanup', 0x26: 'setmultihit',
    0x27: 'decrementmultihit', 0x2A: 'jumpifhalfword',
    0x2B: 'jumpifword', 0x2C: 'jumpifarrayequal',
    0x2D: 'jumpifarraynotequal', 0x2F: 'addbyte', 0x30: 'subbyte',
    0x31: 'copyarray', 0x32: 'copyarraywithindex', 0x33: 'orbyte',
    0x34: 'orhalfword', 0x35: 'orword', 0x36: 'bicbyte',
    0x37: 'bichalfword', 0x38: 'bicword', 0x3B: 'healthbar_update',
    0x40: 'jumpifaffectedbyprotect', 0x42: 'jumpiftype2',
    0x43: 'jumpifabilitypresent', 0x44: 'endselectionscript',
    0x45: 'playanimation', 0x46: 'playanimation_var',
    0x47: 'setgraphicalstatchangevalues', 0x48: 'playstatchangeanimation',
    0x49: 'moveend', 0x4A: 'typecalc2', 0x4B: 'returnatktoball',
    0x4C: 'getswitchedmondata', 0x4D: 'switchindataupdate',
    0x4E: 'switchinanim', 0x4F: 'jumpifcantswitch',
    0x50: 'openpartyscreen', 0x51: 'switchhandleorder',
    0x52: 'switchineffects', 0x53: 'trainerslidein', 0x54: 'playse',
    0x55: 'fanfare', 0x56: 'playfaintcry', 0x57: 'endlinkbattle',
    0x58: 'returntoball', 0x59: 'handlelearnnewmove',
    0x5A: 'yesnoboxlearnmove', 0x5B: 'yesnoboxstoplearningmove',
    0x5C: 'hitanimation', 0x5D: 'getmoneyreward',
    0x5E: 'updatebattlermoves', 0x5F: 'swapattackerwithtarget',
    0x60: 'incrementgamestat', 0x61: 'drawpartystatussummary',
    0x62: 'hidepartystatussummary', 0x63: 'jumptocalledmove',
    0x64: 'statusanimation', 0x65: 'status2animation',
    0x66: 'chosenstatusanimation', 0x67: 'yesnobox',
    0x68: 'cancelallactions', 0x69: 'adjustsetdamage', 0x6A: 'removeitem',
    0x6B: 'atknameinbuff1', 0x6C: 'drawlvlupbox',
    0x6D: 'resetsentmonsvalue', 0x6E: 'setatktoplayer0',
    0x6F: 'makevisible', 0x70: 'recordlastability',
    0x71: 'buffermovetolearn', 0x72: 'jumpifplayerran',
    0x73: 'hpthresholds', 0x74: 'hpthresholds2',
    0x75: 'useitemonopponent', 0x76: 'various', 0x77: 'setprotectlike',
    0x78: 'tryexplosion', 0x79: 'setatkhptozero',
    0x7A: 'jumpifnexttargetvalid', 0x7B: 'tryhealhalfhealth',
    0x7C: 'trymirrormove', 0x7D: 'setrain', 0x7E: 'setreflect',
    0x7F: 'setseeded', 0x80: 'manipulatedamage', 0x81: 'trysetrest',
    0x82: 'jumpifnotfirstturn', 0x84: 'jumpifcantmakeasleep',
    0x85: 'stockpile', 0x86: 'stockpiletobasedamage',
    0x87: 'stockpiletohpheal', 0x88: 'negativedamage',
    0x89: 'statbuffchange', 0x8A: 'normalisebuffs', 0x8B: 'setbide',
    0x8C: 'confuseifrepeatingattackends', 0x8D: 'setmultihitcounter',
    0x8E: 'initmultihitstring', 0x8F: 'forcerandomswitch',
    0x90: 'tryconversiontypechange', 0x91: 'givepaydaymoney',
    0x92: 'setlightscreen', 0x93: 'tryko',
    0x94: 'damagetohalftargethp', 0x95: 'setsandstorm',
    0x96: 'weatherdamage', 0x97: 'tryinfatuating',
    0x98: 'updatestatusicon', 0x99: 'setmist', 0x9A: 'setfocusenergy',
    0x9B: 'transformdataexecution', 0x9C: 'setsubstitute',
    0x9D: 'mimicattackcopy', 0x9E: 'metronome', 0x9F: 'dmgtolevel',
    0xA0: 'psywavedamageeffect', 0xA1: 'counterdamagecalculator',
    0xA2: 'mirrorcoatdamagecalculator', 0xA3: 'disablelastusedattack',
    0xA4: 'trysetencore', 0xA5: 'painsplitdmgcalc',
    0xA6: 'settypetorandomresistance', 0xA7: 'setalwayshitflag',
    0xA8: 'copymovepermanently', 0xA9: 'trychoosesleeptalkmove',
    0xAA: 'setdestinybond', 0xAB: 'trysetdestinybondtohappen',
    0xAC: 'remaininghptopower', 0xAD: 'tryspiteppreduce',
    0xAE: 'healpartystatus', 0xAF: 'cursetarget',
    0xB0: 'trysetspikes', 0xB1: 'setforesight',
    0xB2: 'trysetperishsong', 0xB3: 'rolloutdamagecalculation',
    0xB4: 'jumpifconfusedandstatmaxed', 0xB5: 'furycuttercalc',
    0xB6: 'friendshiptodamagecalculation', 0xB7: 'presentdamagecalculation',
    0xB8: 'setsafeguard', 0xB9: 'magnitudedamagecalculation',
    0xBA: 'jumpifnopursuitswitchdmg', 0xBB: 'setsunny',
    0xBC: 'maxattackhalvehp', 0xBD: 'copyfoestats',
    0xBE: 'rapidspinfree', 0xBF: 'setdefensecurlbit',
    0xC0: 'recoverbasedonsunlight', 0xC1: 'hiddenpowercalc',
    0xC2: 'selectfirstvalidtarget', 0xC3: 'trysetfutureattack',
    0xC4: 'trydobeatup', 0xC5: 'setsemiinvulnerablebit',
    0xC6: 'clearsemiinvulnerablebit', 0xC7: 'setminimize',
    0xC8: 'sethail', 0xC9: 'trymemento', 0xCA: 'setforcedtarget',
    0xCB: 'setcharge', 0xCC: 'callenvironmentattack',
    0xCD: 'cureifburnedparalyzedorpoisoned', 0xCE: 'settorment',
    0xCF: 'jumpifnodamage', 0xD0: 'settaunt',
    0xD1: 'trysethelpinghand', 0xD2: 'tryswapitems',
    0xD3: 'trycopyability', 0xD4: 'trywish',
    0xD5: 'trysetroots', 0xD6: 'doubledamagedealtifdamaged',
    0xD7: 'setyawn', 0xD8: 'setdamagetohealthdifference',
    0xD9: 'scaledamagebyhealthratio', 0xDA: 'tryswapabilities',
    0xDB: 'tryimprison', 0xDC: 'trysetgrudge',
    0xDD: 'weightdamagecalculation', 0xDE: 'assistattackselect',
    0xDF: 'trysetmagiccoat', 0xE0: 'trysetsnatch',
    0xE1: 'trygetintimidatetarget', 0xE2: 'switchoutabilities',
    0xE3: 'jumpifhasnohp', 0xE4: 'getsecretpowereffect',
    0xE5: 'pickup', 0xE6: 'docastformchangeanimation',
    0xE7: 'trycastformdatachange', 0xE8: 'settypebasedhalvers',
    0xE9: 'setweatherballtype', 0xEA: 'tryrecycleitem',
    0xEB: 'settypetoenvironment', 0xEC: 'pursuitdoubles',
    0xED: 'snatchsetbattlers', 0xEE: 'removelightscreenreflect',
    0xEF: 'handleballthrow', 0xF0: 'givecaughtmon',
    0xF1: 'trysetcaughtmondexflags', 0xF2: 'displaydexinfo',
    0xF3: 'trygivecaughtmonnick', 0xF4: 'subattackerhpbydmg',
    0xF5: 'removeattackerstatus1', 0xF6: 'finishaction',
    0xF7: 'finishturn', 0xF8: 'trainerslideout',
  });

  // Installs all handlers via the central index `battle-script-commands.ts`.
  // The file documents the mapping cmd-niveau-X → decomp battle_script_commands.c opcodes.
  void import('../../battle_script_commands').then(({ installAllBattleScriptCommands }) => {
    void installAllBattleScriptCommands(_commands);
  });
}

_initCommandsTable();

// ─── Devtools : dispatch stats + tracing + lastBug ─────────────────────────
//
// Lets us measure which opcodes are called in real gameplay + trace each
// dispatch + catch any handler throw for inspection in the devtools.

/** Counts per opcode name. Reset via resetDispatchStats(). */
const _dispatchStats: Record<string, number> = {};
let _totalDispatches = 0;
let _tracing = false;
let _traceMax = 200;
let _traceCount = 0;
let _lastBug: {
  opcode: number;
  opcodeName: string;
  scriptPtr: number;
  error: string;
  stack?: string;
  at: number;
} | null = null;
/** Last N opcodes executed (= ring buffer for post-mortem). */
const _recentOpcodes: { opcode: number; name: string; scriptPtr: number }[] = [];
const _RECENT_MAX = 100;

export function getDispatchStats(): { byName: Record<string, number>; total: number } {
  return { byName: { ..._dispatchStats }, total: _totalDispatches };
}

export function resetDispatchStats(): void {
  for (const k of Object.keys(_dispatchStats)) delete _dispatchStats[k];
  _totalDispatches = 0;
  _recentOpcodes.length = 0;
}

export function setTracing(on: boolean, max = 200): void {
  _tracing = on;
  _traceMax = max;
  _traceCount = 0;
  if (on) console.log(`[battle/script-interpreter] tracing ON (max ${max} opcodes)`);
}

export function getLastBug(): typeof _lastBug {
  return _lastBug;
}

export function clearLastBug(): void {
  _lastBug = null;
}

export function getRecentOpcodes(): typeof _recentOpcodes {
  return _recentOpcodes.slice();
}

// ─── Public API ─────────────────────────────────────────────────────────────

/** Runs the battle script until end or pause. Returns TRUE if paused (= re-call
 *  next frame), FALSE if done. */
export function runBattleScript(ctx: BattleScriptContext): boolean {
  if (!_BYTECODE) {
    console.warn('[battle/script-interpreter] BYTECODE not loaded — call loadBattleScriptBytecode first');
    return false;
  }
  if (ctx.scriptPtr < 0 || ctx.scriptPtr >= _BYTECODE.length) return false;
  let iterations = 0;
  const MAX = 10000;
  while (iterations++ < MAX) {
    if (ctx.scriptPtr < 0 || ctx.scriptPtr >= _BYTECODE.length) return false;
    const opcode = _BYTECODE[ctx.scriptPtr];
    const ptrBefore = ctx.scriptPtr;
    ctx.scriptPtr++;
    const handler = _commands[opcode];
    if (!handler) {
      console.warn(`[battle/script-interpreter] no handler for opcode 0x${opcode.toString(16)}`);
      return false;
    }
    const name = getOpcodeName(opcode);
    // Devtools tracking : stats + tracing + ring buffer.
    _dispatchStats[name] = (_dispatchStats[name] ?? 0) + 1;
    _totalDispatches++;
    _recentOpcodes.push({ opcode, name, scriptPtr: ptrBefore });
    if (_recentOpcodes.length > _RECENT_MAX) _recentOpcodes.shift();
    if (_tracing && _traceCount < _traceMax) {
      console.log(`[bytecode] @0x${ptrBefore.toString(16).padStart(4, '0')} 0x${opcode.toString(16).padStart(2, '0')} ${name}`);
      _traceCount++;
    }
    // Catch handler throws to expose them in the devtools (= lastBug).
    let paused = false;
    try {
      paused = handler(ctx);
    } catch (e) {
      const err = e as Error;
      _lastBug = {
        opcode,
        opcodeName: name,
        scriptPtr: ptrBefore,
        error: err.message ?? String(e),
        stack: err.stack,
        at: Date.now(),
      };
      console.error(`[battle/script-interpreter] handler '${name}' threw at @0x${ptrBefore.toString(16)} :`, err);
      return false;
    }
    // Session 134 — between each opcode, tick the controllers (= clear
    // exec flags). Simulates async controllers finishing instantly.
    // Phase 1.4: remove when real controllers are wired to the UI framework.
    tickBattleControllers();
    if (paused) {
      return true;
    }
  }
  console.warn(`[battle/script-interpreter] hit MAX ${MAX} iterations — runaway script?`);
  return false;
}

/** 1:1 decomp: the PERSISTENT battle script context (= the equivalent of the
 *  globals `gBattlescriptCurrInstr` + `gBattleResources->battleScriptsStack`).
 *  Singleton shared by path L (decomp battle loop): `HandleAction_UseMove`
 *  sets `scriptPtr`, `HandleAction_RunBattleScript` steps one command per frame.
 *  Path V (`runMoveScriptViaBytecode`) creates LOCAL ctxs and does NOT touch
 *  this singleton → 0 regression. */
export const gBattleScriptContext: BattleScriptContext = {
  scriptPtr: -1,
  scriptPtrStack: [],
  comparisonResult: 0,
  dataPtr: [0, 0, 0, 0],
};

/** Path L (decomp): executes ONE single command of the battle script
 *  (= 1:1 `gBattleScriptingCommandsTable[*gBattlescriptCurrInstr]()`,
 *  battle_util.c:3808), WITHOUT a loop AND WITHOUT `tickBattleControllers`.
 *
 *  Per-frame pacing and controller completion are handled by
 *  `HandleAction_RunBattleScript` (gated on `gBattleControllerExecFlags`,
 *  called 1×/frame by RunTurnActionsFunctions) + the controller funcs ticked
 *  by BattleMainCB1. This is the OPPOSITE of `runBattleScript` (path V), which runs
 *  in a burst + clears the flags between each opcode. */
export function stepBattleScriptCommand(ctx: BattleScriptContext): void {
  if (!_BYTECODE) {
    console.warn('[battle/script-interpreter] BYTECODE not loaded — call loadBattleScriptBytecode first');
    return;
  }
  if (ctx.scriptPtr < 0 || ctx.scriptPtr >= _BYTECODE.length) return;
  const opcode = _BYTECODE[ctx.scriptPtr];
  const ptrBefore = ctx.scriptPtr;
  ctx.scriptPtr++;
  const handler = _commands[opcode];
  if (!handler) {
    console.warn(`[battle/script-interpreter] no handler for opcode 0x${opcode.toString(16)}`);
    return;
  }
  const name = getOpcodeName(opcode);
  // Devtools tracking: same stats/trace/ring buffer as runBattleScript.
  _dispatchStats[name] = (_dispatchStats[name] ?? 0) + 1;
  _totalDispatches++;
  _recentOpcodes.push({ opcode, name, scriptPtr: ptrBefore });
  if (_recentOpcodes.length > _RECENT_MAX) _recentOpcodes.shift();
  if (_tracing && _traceCount < _traceMax) {
    console.log(`[bytecode-L] @0x${ptrBefore.toString(16).padStart(4, '0')} 0x${opcode.toString(16).padStart(2, '0')} ${name}`);
    _traceCount++;
  }
  try {
    handler(ctx);
  } catch (e) {
    const err = e as Error;
    _lastBug = {
      opcode,
      opcodeName: name,
      scriptPtr: ptrBefore,
      error: err.message ?? String(e),
      stack: err.stack,
      at: Date.now(),
    };
    console.error(`[battle/script-interpreter] handler '${name}' threw at @0x${ptrBefore.toString(16)} :`, err);
  }
  // RELOC scripts_2: an opcode executing in the _2 zone (ptrBefore >= shift) that sets
  // a scriptPtr < shift jumped to a non-shifted LOCAL _2 OPERAND (the
  // generator emits no cross-file reloc; VERIFIED: no _2 script
  // references a _1 label) -> re-base. Fix for the post-capture soft-lock
  // (trygivecaughtmonnick jump 90 -> garbage scripts_1[90] -> fabricated ptr).
  if (_scripts2Shift > 0 && ptrBefore >= _scripts2Shift
      && ctx.scriptPtr >= 0 && ctx.scriptPtr < _scripts2Shift) {
    ctx.scriptPtr += _scripts2Shift;
  }
}

/** Get all labels (= available scripts), optional filter by prefix. */
export function getAllLabels(prefix?: string): string[] {
  const all = Object.keys(_LABELS);
  if (!prefix) return all.sort();
  return all.filter(l => l.startsWith(prefix)).sort();
}

/** Sets up a new context to execute a script at a given label. */
export function setupBattleScriptContext(label: string): BattleScriptContext | null {
  const offset = getBattleScriptOffset(label);
  if (offset < 0) {
    console.warn(`[battle/script-interpreter] label '${label}' not found`);
    return null;
  }
  return {
    scriptPtr: offset,
    scriptPtrStack: [],
    comparisonResult: 0,
    dataPtr: [0, 0, 0, 0],
  };
}

// ─── Wire globalThis for battle-action-selection.ts (selection-script runner) ──
// 1:1 decomp: STATE_SELECTION_SCRIPT executes `gBattleScriptingCommandsTable[op]()` on
// gBattlescriptCurrInstr. Path L action-selection needs stepBattleScriptCommand
// + gBattleScriptContext + getBattleScriptOffset, but cannot import them (ESM cycle
// via battle-script-commands). Wire globalThis (convention, cf ability-battle-effects:985).
(globalThis as { __scriptInterp?: { stepBattleScriptCommand: (ctx: BattleScriptContext) => void; gBattleScriptContext: BattleScriptContext; getBattleScriptOffset: (label: string) => number } }).__scriptInterp = {
  stepBattleScriptCommand,
  gBattleScriptContext,
  getBattleScriptOffset,
};

// ─── Exports for use ────────────────────────────────────────────────────────

/** Random helper exposed for the opcodes that roll (= critcalc, damagecalc rng). */
export { Random };

/** The global bytecode (lazy loaded). Not exported directly because it is private to the module. */
export function getBattleScriptBytecode(): Uint8Array | null {
  return _BYTECODE;
}
