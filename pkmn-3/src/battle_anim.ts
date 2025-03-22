/**
 * src/battle_anim.ts — 1:1 mirror of battle_anim.c (1842 lines), PART interpreter+bridge.
 * CONSOLIDATION (2026-06-29): battle-anim-interpreter.ts (anim VM ScriptCmd_*) +
 * battle-anim-generated-bridge.ts (bridge for the generated scripts). 1:1 source: src/battle_anim.c.
 * ⚠️ battle-anim-registry.ts KEPT SEPARATE (leaf anti-cycle: _tasks/registerAnimTasks
 *    registered at top level by other modules → init-order, cf field_effect-active-list).
 * (battle_anim.h data = src/data/battle_anim.ts, distinct.)
 */
import { CreateSprite as _CreateSpriteByTemplate } from './sprite';
import { CreateTask, DestroyTask as _DestroyTaskRaw } from './task';
import { getRuntime, FreeSpriteTilesByTag } from '../harness/runtime/decomp-globals';
import { BeginHardwarePaletteFade, gPaletteFade } from './palette';
import { TASK_NONE } from '../include/task';
import { MAX_SPRITES } from '../harness/runtime/decomp-runtime';
import { FreeSpritePaletteByTag, sSpriteTileAllocBitmap, DestroySprite, AllocOamMatrix, FreeOamMatrix } from './sprite';
// Direct imports from sprite.ts (removal of __sprite, 2026-06-30).
import { GetSpriteTileStartByTag as _spr_GetSpriteTileStartByTag, sSpriteTileRangeTags as _spr_sSpriteTileRangeTags, sSpriteTileRanges as _spr_sSpriteTileRanges } from './sprite';
import { gBattlerAttacker, gBattlerTarget, gBattleTypeFlags, MAX_BATTLERS_COUNT } from './engine/battle/state';
import { GetBattlerPosition, B_POSITION_OPPONENT_LEFT, B_POSITION_PLAYER_RIGHT } from './engine/battle/util';
import { B_SIDE_PLAYER, B_SIDE_OPPONENT, BIT_SIDE, BIT_FLANK, BATTLE_TYPE_DOUBLE } from './engine/battle/constants';
import { BYTECODE as ANIM_BYTECODE, LABELS as ANIM_LABELS } from './engine/decomp-data/auto-asm-bytecode/data/battle_anim_scripts-bytecode';
import { G_BATTLE_ANIM_PIC_TABLE } from './data/battle_anim';
import { loadTileBin, loadIndexedPngStrict, loadGbaPal } from '../harness/gba/png-loader';
import { gBattleAnims_Moves as _TBL_MOVES, gBattleAnims_StatusConditions as _TBL_STATUS, gBattleAnims_General as _TBL_GENERAL, gBattleAnims_Special as _TBL_SPECIAL } from './engine/decomp-data/battle-anim-tables';
import { animSymbolName, lookupAnimTask, lookupAnimTemplate } from './engine/battle/battle-anim-registry';
import { BATTLE_ANIM_ANIMS, BATTLE_ANIM_ANIM_TABLES, BATTLE_ANIM_AFFINE_ANIMS, BATTLE_ANIM_AFFINE_TABLES, BATTLE_ANIM_TEMPLATES, BATTLE_ANIM_OAMS } from './engine/decomp-data/auto/src/battle-anim-sprites';
import { registerAffineAnim, registerAffineAnimTable } from './engine/decomp-impls/sprite-affine-extras';
import type { AnimSpriteTemplate } from './engine/battle/battle-anim-registry';

// ── from battle-anim-interpreter.ts ──────────────────────────────────────────
/**
 * battle-anim-interpreter.ts — Strict 1:1 port of decomp `src/battle_anim.c` (1842l).
 *
 * Source of truth: `refs/pokeemeraude/src/battle_anim.c`.
 *
 * Module manager for battle animation scripts (= per-move visual + audio anims).
 * Wires bytecode `battle_anim_scripts-bytecode.ts` (333 labels, 5000 ops) into the runtime.
 *
 * Structure:
 *   - EWRAM state vars (= C:92-114)
 *   - sScriptCmdTable[48] dispatch table (= C:118-168)
 *   - Init helpers : ClearBattleAnimationVars, LaunchBattleAnimation, DoMoveAnim
 *   - Runtime helpers : AddSpriteIndex, ClearSpriteIndex, BattleAnimAdjustPanning,
 *     CalculatePanIncrement, KeepPanInRange
 *   - Tick : RunAnimScriptCommand, WaitAnimFrameCount (= called per frame
 *     via gAnimScriptCallback)
 *   - 48 opcodes Cmd_* (= strict 1:1 decomp C:334-1841)
 *   - Sprite/BG helpers : MoveBattlerSpriteToBG, FlipBattlerBgTiles,
 *     ResetBattleAnimBg, RelocateBattleBgPal, LoadMoveBg, LoadDefaultBg
 *   - Tasks : Task_InitUpdateMonBg, Task_UpdateMonBg, Task_ClearMonBg,
 *     Task_ClearMonBgStatic, Task_FadeToBg, Task_PanFromInitialToTarget,
 *     Task_LoopAndPlaySE, Task_WaitAndPlaySE
 *
 * Cascade dependencies:
 *   - bytecode tables: `auto-asm-bytecode/data/battle_anim_scripts-bytecode.ts`
 *     (gBattleAnims_Moves table addresses).
 *   - Sprite system: CreateSpriteAndAnimate, GetBattlerSpriteCoord,
 *     GetBattlerSpriteSubpriority, gBattlerSpriteIds (= battle_anim_mons.c).
 *   - Task system: CreateTask, DestroyTask, gTasks (= runtime).
 *   - Audio: PlaySE12WithPanning, SE12PanpotControl (= sound.c).
 *   - Palette: BeginHardwarePaletteFade, gPaletteFade (= palette.c).
 *
 * Architectural divergences:
 *   - The decomp uses C pointer arithmetic (sBattleAnimScriptPtr++, T1_READ_16,
 *     T2_READ_32). Our TS: `_pc` (= byte offset into the BYTECODE Uint8Array).
 *   - sScriptCmdTable = function array of 48 entries indexed by opcode byte.
 *     Our TS: array of arrow functions, dispatch via `sScriptCmdTable[opcode]()`.
 *   - Battle anim BG tables (gBattleAnimBackgroundTable): asset extraction
 *     deferred — LoadMoveBg/LoadDefaultBg implementations stubbed until
 *     the tilemaps + palettes of the 27 BGs are extracted.
 *   - The bytecode bytes are stored in the Uint8Array `BYTECODE`; the script
 *     ADDRESSES are OFFSETS into this array (= replaces the C pointer with an offset).
 *     LABELS Record<string, number> holds the names `gBattleAnims_Moves`,
 *     `Move_TACKLE`, etc. Lookup via `LABELS.gBattleAnims_Moves`, then sub-table
 *     iteration via `T2_READ_32`, which becomes `read32(offset)`.
 */












// Anim pipeline DECOMP-DIRECT (2026-06-13): 1:1 table gBattleAnimPicTable +
// tested runtime decoders (the same colour chain as mons/balls).



// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS (= include/constants/battle_anim.h + battle_anim.c #defines)
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `#define ANIM_SPRITE_INDEX_COUNT 8` (battle_anim.c:26). */
const ANIM_SPRITE_INDEX_COUNT = 8;

/** 1:1 decomp `#define ANIM_ARGS_COUNT 8` (constants/battle_anim.h). */
export const ANIM_ARGS_COUNT = 8;

/** 1:1 decomp constants/battle_anim.h ANIM_ATTACKER / ANIM_TARGET. */
export const ANIM_ATTACKER = 0;
export const ANIM_TARGET = 1;
export const ANIM_ATK_PARTNER = 2;
export const ANIM_DEF_PARTNER = 3;

/** 1:1 decomp constants/battle_anim.h ANIMSPRITE_IS_TARGET. */
const ANIMSPRITE_IS_TARGET = 0x80;

/** Pan values (1:1 decomp constants/sound.h). */
export const SOUND_PAN_ATTACKER = -64;
export const SOUND_PAN_TARGET = 63;

/** BATTLE_PARTNER macro (= flank XOR). */
function BATTLE_PARTNER(id: number): number {
  return id ^ BIT_FLANK;
}

/** Helper IsDoubleBattle (1:1 decomp battle_util.c). */
function IsDoubleBattle(): boolean {
  return (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0;
}

/** GetBattlerSide (1:1 decomp battle_anim_mons.c). */
function GetBattlerSide(battler: number): number {
  return GetBattlerPosition(battler) & BIT_SIDE;
}

/** 1:1 decomp `IsContest()` (battle_anim.c:1102-1108):
 *  return !gMain.inBattle. Our TS: we have no contest mode, returns false. */
function IsContest(): boolean {
  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
// EWRAM STATE (= battle_anim.c:92-114)
// ═══════════════════════════════════════════════════════════════════════════

/** Helper: safe lookup of a task entry via the runtime gTasks Map. */
/** Accepts a taskId NUMBER or the DecompTask OBJECT (the runtime tick calls fn(taskObject) —
 *  T4: the anim-tasks received the object, _gTasks(object) -> DUMMY -> state
 *  machine frozen -> waitbgfadein blocked forever). */
function _taskIdOf(x: number | { taskId?: number }): number {
  return typeof x === 'number' ? x : (x?.taskId ?? -1);
}
function _gTasks(taskId: number | { taskId?: number; data?: unknown }): { data: Int16Array | number[]; func: ((id: number) => void) | null } {
  if (typeof taskId === 'object' && taskId && (taskId as { data?: unknown }).data) {
    return taskId as unknown as { data: Int16Array | number[]; func: ((id: number) => void) | null };
  }
  const rt = getRuntime();
  if (!rt) return _DUMMY_TASK;
  const t = rt.gTasks?.[_taskIdOf(taskId)];
  return (t ?? _DUMMY_TASK) as unknown as { data: Int16Array | number[]; func: ((id: number) => void) | null };
}
function DestroyTask(taskId: number | { taskId?: number }): void {
  _DestroyTaskRaw(_taskIdOf(taskId));
}
const _DUMMY_TASK = { data: new Int16Array(16) as Int16Array | number[], func: null };

/** Bytecode PC (= sBattleAnimScriptPtr; in C: pointer, in TS: byte offset). */
let _pc = 0;

/** Return address for Cmd_call/Cmd_return (= sBattleAnimScriptRetAddr). */
let _retAddr = 0;

/** Active script callback: RunAnimScriptCommand or WaitAnimFrameCount.
 *  1:1 decomp `void (*gAnimScriptCallback)(void)`. */
export let gAnimScriptCallback: (() => void) | null = null;

/** Frame counter for delays (= sAnimFramesToWait). s8 in the decomp. */
let sAnimFramesToWait = 0;

/** Active flag (= gAnimScriptActive). */
export let gAnimScriptActive = false;
// Sprites created by the CURRENT SCRIPT (purged at termination — safeguard:
// the decomp requires the anim sprites dead before `end` via waitforvisualfinish;
// a survivor = anomaly, slot/callback overwritten -> orphan OAM, particle bug).
const _scriptSpriteIds: Array<{ id: number; ref: unknown }> = [];

/** Active visual task counter (= gAnimVisualTaskCount). */
export let gAnimVisualTaskCount = 0;

/** Active sound task counter (= gAnimSoundTaskCount). */
export let gAnimSoundTaskCount = 0;

/** Disable struct pointer for bind-target tracking. Not wired for now. */
export let gAnimDisableStructPtr: unknown | null = null;

/** Anim damage value (= gAnimMoveDmg, passed via script). */
export let gAnimMoveDmg = 0;

/** Anim move power (= gAnimMovePower). */
export let gAnimMovePower = 0;

/** Tracking of the 8 sprite indices allocated during this anim (= sAnimSpriteIndexArray).
 *  Init to 0xFFFF (sentinel = free), populated by AddSpriteIndex. */
const sAnimSpriteIndexArray = new Uint16Array(ANIM_SPRITE_INDEX_COUNT);

/** Anim friendship (passed to evolution Cmd_choosetwoturnanim). */
export let gAnimFriendship = 0;

/** Weather move anim (= gWeatherMoveAnim). */
export let gWeatherMoveAnim = 0;




const _ANIM_NAME_TABLES: Record<string, ReadonlyArray<string>> = {
  gBattleAnims_Moves: _TBL_MOVES,
  gBattleAnims_StatusConditions: _TBL_STATUS,
  gBattleAnims_General: _TBL_GENERAL,
  gBattleAnims_Special: _TBL_SPECIAL,
};

/** Anim args array passed via Cmd_setarg + Cmd_createsprite (= gBattleAnimArgs).
 *  ⚠ VANILLA QUIRK (2026-06-12): the C array has ANIM_ARGS_COUNT=8 but
 *  AnimTask_IsPowerOver99 (.c:736) writes gBattleAnimArgs[15] and the
 *  Magnitude script reads `jumpargeq 15, ...` (.s:3321) — a STABLE EWRAM
 *  overflow of the ROM (index 15 aliases the memory that follows, write then
 *  read of the same slot).
 *  An Int16Array(8) IGNORED the write → args[15] undefined → both
 *  jumpargeq failed → Magnitude ended in 1 frame with no shake. Size 16
 *  = identical net behaviour (the ClearBattleAnimationVars reset only covers
 *  0..7, like the ROM). */
export const gBattleAnimArgs = new Int16Array(16);

/** Sound anim frame counter (= sSoundAnimFramesToWait, used by Cmd_end + Cmd_waitsound). */
let sSoundAnimFramesToWait = 0;

/** Mon BG anim task IDs (= sMonAnimTaskIdArray[2]). 0xFF = TASK_NONE. */
const sMonAnimTaskIdArray: number[] = [TASK_NONE, TASK_NONE];

/** Move turn counter (= gAnimMoveTurn, used by Cmd_choosetwoturnanim/jumpifmoveturn). */
export let gAnimMoveTurn = 0;

/** BG fade state machine (= sAnimBackgroundFadeState).
 *  0 = idle, 1 = fade-out started, 2 = fade-out done loading BG, 3 = fade-in done. */
let sAnimBackgroundFadeState = 0;

/** Move index (= sAnimMoveIndex, set in LaunchBattleAnimation but unused). */
let sAnimMoveIndex = 0;

/** Attacker battler index (= gBattleAnimAttacker). */
export let gBattleAnimAttacker = 0;

/** Target battler index (= gBattleAnimTarget). */
export let gBattleAnimTarget = 0;

/** Battler species cache for anims (= gAnimBattlerSpecies[MAX_BATTLERS_COUNT]). */
export const gAnimBattlerSpecies = new Uint16Array(MAX_BATTLERS_COUNT);

/** Custom panning override (= gAnimCustomPanning). */
export let gAnimCustomPanning = 0;

// ═══════════════════════════════════════════════════════════════════════════
// BYTECODE READ HELPERS (= T1_READ_16, T2_READ_32, T2_READ_PTR macros)
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `T1_READ_16`: little-endian u16 read at PC offset.
 *  T1 = aligned access (= valid on all platforms). */
function read16(off: number): number {
  return ANIM_BYTECODE[off] | (ANIM_BYTECODE[off + 1] << 8);
}

/** 1:1 decomp `T2_READ_32`: little-endian u32 read at PC offset.
 *  T2 = unaligned-safe access. Ours is always little-endian. */
function read32(off: number): number {
  return (ANIM_BYTECODE[off]
    | (ANIM_BYTECODE[off + 1] << 8)
    | (ANIM_BYTECODE[off + 2] << 16)
    | (ANIM_BYTECODE[off + 3] << 24)) >>> 0;
}

/** 1:1 decomp `T2_READ_PTR`: u32 read as a pointer. In TS = offset
 *  into BYTECODE. The asm→bytecode compiler resolves the labels into offsets. */
function readPtr(off: number): number {
  return read32(off);
}

/** Read u8 byte. */
function read8(off: number): number {
  return ANIM_BYTECODE[off];
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS: Sprite Index tracking + Wait callback
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `AddSpriteIndex(u16 index)` (battle_anim.c:285-297).
 *  Track sprite gfx index in the first-free slot of sAnimSpriteIndexArray.
 *  0xFFFF = free. */
function AddSpriteIndex(index: number): void {
  for (let i = 0; i < ANIM_SPRITE_INDEX_COUNT; i++) {
    if (sAnimSpriteIndexArray[i] === 0xFFFF) {
      sAnimSpriteIndexArray[i] = index;
      return;
    }
  }
}

/** 1:1 decomp `ClearSpriteIndex(u16 index)` (battle_anim.c:299-311).
 *  Remove sprite gfx index from the tracking array. */
function ClearSpriteIndex(index: number): void {
  for (let i = 0; i < ANIM_SPRITE_INDEX_COUNT; i++) {
    if (sAnimSpriteIndexArray[i] === index) {
      sAnimSpriteIndexArray[i] = 0xFFFF;
      return;
    }
  }
}

/** 1:1 decomp `WaitAnimFrameCount` (battle_anim.c:313-324).
 *  Decrement frame counter, re-enable RunAnimScriptCommand when expired. */
function WaitAnimFrameCount(): void {
  if (sAnimFramesToWait <= 0) {
    gAnimScriptCallback = RunAnimScriptCommand;
    sAnimFramesToWait = 0;
  } else {
    sAnimFramesToWait--;
  }
}

/** 1:1 decomp `RunAnimScriptCommand` (battle_anim.c:326-332).
 *  Loop: dispatch on sScriptCmdTable[opcode] while not in a wait state. */
function RunAnimScriptCommand(): void {
  // 1:1 strict decomp: do-while. + bounds safeguard (T4): a PC outside the
  // buffer (unresolved offset/jump marker) ended in a crash-loop every
  // frame -> end the script CLEANLY (the anim stops, the turn continues).
  do {
    if (_pc < 0 || _pc >= ANIM_BYTECODE.length) {
      console.warn(`[battle-anim] PC out of bounds (${_pc}/${ANIM_BYTECODE.length}) — script terminated (debt).`);
      gAnimScriptActive = false;
      _purgeScriptSprites();
      sAnimFramesToWait = 0;
      return;
    }
    const opcode = ANIM_BYTECODE[_pc];
    const fn = sScriptCmdTable[opcode];
    if (!fn) {
      console.warn(`[battle-anim] unknown opcode 0x${(opcode ?? -1).toString(16)} @ PC ${_pc} — script terminated (debt).`);
      gAnimScriptActive = false;
      _purgeScriptSprites();
      sAnimFramesToWait = 0;
      return;
    }
    fn();
  } while (sAnimFramesToWait === 0 && gAnimScriptActive);
}

// ═══════════════════════════════════════════════════════════════════════════
// PUBLIC API : ClearBattleAnimationVars + LaunchBattleAnimation + DoMoveAnim
// ═══════════════════════════════════════════════════════════════════════════

/** Restores the visual state of the BATTLERS sprites (x2/y2/flips) — after an
 *  anim cut off by the safeguard, the mon must NEVER stay displaced. */
function _restoreBattlerSprites(): void {
  const rt = getRuntime();
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as {
    getBattlerMonSpriteId?: (b: number) => number;
  } | undefined;
  if (!rt || !co?.getBattlerMonSpriteId) return;
  for (let b = 0; b < 4; b++) {
    const id = co.getBattlerMonSpriteId(b);
    if (id === undefined || id < 0) continue;
    const sp = rt.gSprites?.[id] as { x2?: number; y2?: number; hFlip?: boolean; vFlip?: boolean } | undefined;
    if (sp) { sp.x2 = 0; sp.y2 = 0; sp.hFlip = false; sp.vFlip = false; }
    // NO blind ResetSpriteRotScale: on a healthy mon it toggled the
    // affine/double-size -> DISPLACED POSITION (user feedback: "position
    // problem after Wailord's affine anim"). Only the AnimTasks that call
    // PrepareBattlerSpriteForRotScale should Reset (they already do).
  }
}

/** Purges the sprites of the finished script that are still alive (anomaly -> destroy).
 *  Legitimate sprites are dead before `end` (waitforvisualfinish 1:1). */
function _purgeScriptSprites(): void {
  const rt = getRuntime();
  if (rt) {
    for (const e of _scriptSpriteIds) {
      const sp = rt.gSprites?.[e.id];
      // IDENTITY required: the id may be recycled by a SYSTEM sprite
      // (healthbox re-render during the anim) — destroying by bare id destroyed
      // the healthbox (paid for 2026-06-11). We only purge OUR object.
      if (sp && (sp as unknown) === e.ref && (sp as { inUse?: boolean }).inUse !== false) {
        try { DestroySprite(e.id); } catch { /* already dead */ }
      }
    }
  }
  _scriptSpriteIds.length = 0;
}

/** 1:1 decomp `ClearBattleAnimationVars` (battle_anim.c:170-199).
 *  Full reset of the battle anim state. Called between anims to make sure
 *  no leak happens. */
export function ClearBattleAnimationVars(): void {
  sAnimFramesToWait = 0;
  gAnimScriptActive = false;
  _purgeScriptSprites();
  gAnimVisualTaskCount = 0;
  gAnimSoundTaskCount = 0;
  gAnimDisableStructPtr = null;
  gAnimMoveDmg = 0;
  gAnimMovePower = 0;
  gAnimFriendship = 0;

  for (let i = 0; i < ANIM_SPRITE_INDEX_COUNT; i++) {
    sAnimSpriteIndexArray[i] = 0xFFFF;
  }
  for (let i = 0; i < ANIM_ARGS_COUNT; i++) {
    gBattleAnimArgs[i] = 0;
  }

  sMonAnimTaskIdArray[0] = TASK_NONE;
  sMonAnimTaskIdArray[1] = TASK_NONE;
  gAnimMoveTurn = 0;
  sAnimBackgroundFadeState = 0;
  sAnimMoveIndex = 0;
  gBattleAnimAttacker = 0;
  gBattleAnimTarget = 0;
  gAnimCustomPanning = 0;
}

/** 1:1 decomp `DoMoveAnim(u16 move)` (battle_anim.c:201-206).
 *  Wrap LaunchBattleAnimation: init attacker/target from current state,
 *  lookup script via gBattleAnims_Moves[move]. */
export function DoMoveAnim(move: number): void {
  gBattleAnimAttacker = gBattlerAttacker;
  gBattleAnimTarget = gBattlerTarget;
  LaunchBattleAnimation('gBattleAnims_Moves', move, true);
}

/** Resolve table address → script address for move/anim tableId.
 *  In decomp: `animsTable[tableId]` (= array of 4-byte pointers, each).
 *  In TS: table label → base offset, then +tableId*4 → 32-bit script offset. */
function _resolveAnimScript(tableLabel: string, tableId: number): number {
  // T4: the POINTER tables (.4byte) are NOT compiled into the bytecode (data
  // omitted) -> the old read32(base+id*4) read the START of the stream as a
  // table = garbage (root cause of the "0/415 anims").
  // Resolution via NAME TABLES (battle-anim-tables.ts, 1:1 .s) -> offset.
  const table = _ANIM_NAME_TABLES[tableLabel];
  if (!table) {
    console.warn(`[battle-anim] table label "${tableLabel}" not found`);
    return -1;
  }
  const name = table[tableId];
  if (!name) {
    console.warn(`[battle-anim] ${tableLabel}[${tableId}] outside table (len=${table.length})`);
    return -1;
  }
  const off = ANIM_LABELS[name];
  if (off === undefined) {
    console.warn(`[battle-anim] label "${name}" missing from bytecode`);
    return -1;
  }
  return off;
}

/** 1:1 decomp `LaunchBattleAnimation(animsTable, tableId, isMoveAnim)` (battle_anim.c:208-264).
 *
 *  Starts a battle anim from a table label + index. For MOVE anims,
 *  uses the 'gBattleAnims_Moves' table. For status/general anims, other tables.
 *
 *  If isMoveAnim AND the move is in gMovesWithQuietBGM, lowers the BGM volume
 *  to 128/256 (= half). */
export function LaunchBattleAnimation(
  animsTableLabel: string,
  tableId: number,
  isMoveAnim: boolean,
): void {
  const scriptOffset = _resolveAnimScript(animsTableLabel, tableId);
  if (scriptOffset < 0 || scriptOffset >= ANIM_BYTECODE.length) {
    console.warn(`[battle-anim] script offset out of range for ${animsTableLabel}[${tableId}] = ${scriptOffset}`);
    gAnimScriptActive = false;
    return;
  }

  // 1:1 decomp C:212-228: init species cache for visible battlers.
  if (!IsContest()) {
    // InitPrioritiesForVisibleBattlers + UpdateOamPriorityInAllHealthboxes deferred
    // (= already handled by our battle-flow; not critical for the anim runner).
    // 1:1 LaunchBattleAnimation: gAnimBattlerSpecies[i] filled for EACH
    // battler (the decomp reads the parties; gBattleMons[i].species = the same
    // value for the active battlers — fill re-wired 2026-06-11, it was
    // commented out → all species-based Y elevations were zero =
    // wrong anim positions, user feedback).
    {
      const bs = (globalThis as { __battleState?: { gBattleMons?: Array<{ species?: number }>; gBattlersCount?: number } }).__battleState;
      const n = bs?.gBattlersCount ?? 2;
      for (let i = 0; i < n && i < MAX_BATTLERS_COUNT; i++) {
        gAnimBattlerSpecies[i] = bs?.gBattleMons?.[i]?.species ?? 0;
      }
      // 1:1 LaunchBattleAnimation: gAnimDisableStructPtr = &gDisableStructs[gBattlerAttacker]
      // (FuryCutter/Rollout/IceBall rely on it — F29).
      const ds = (globalThis as { __battleState?: { gDisableStructs?: unknown[] } }).__battleState?.gDisableStructs;
      gAnimDisableStructPtr = ds?.[gBattleAnimAttacker] ?? null;
    }
  }

  // 1:1 decomp C:230-233: sAnimMoveIndex tracking.
  if (!isMoveAnim) sAnimMoveIndex = 0;
  else sAnimMoveIndex = tableId;

  // 1:1 decomp C:235-236: reset args.
  for (let i = 0; i < ANIM_ARGS_COUNT; i++) gBattleAnimArgs[i] = 0;

  // 1:1 decomp C:238-243: init script pointer + callback.
  sMonAnimTaskIdArray[0] = TASK_NONE;
  sMonAnimTaskIdArray[1] = TASK_NONE;
  _pc = scriptOffset;
  gAnimScriptActive = true;
  _snapshotAnimPalettes();
  sAnimFramesToWait = 0;
  gAnimScriptCallback = RunAnimScriptCommand;

  // 1:1 decomp C:245-246: reset sprite index array.
  for (let i = 0; i < ANIM_SPRITE_INDEX_COUNT; i++) {
    sAnimSpriteIndexArray[i] = 0xFFFF;
  }

  // 1:1 decomp C:248-258: quiet BGM check for noisy moves (SING/PERISH_SONG/etc.).
  // Our TS: volume control via m4a wrapper, deferred (= not critical for anim).
  if (isMoveAnim) {
    // gMovesWithQuietBGM[] terminator 0xFFFF.
    // For now skip — BGM volume control deferred until the full m4a wiring.
  }

  // 1:1 decomp C:260-263: reset window mask registers.
  const rt = getRuntime();
  if (rt) {
    rt.SetGpuReg(0x40, 0); // WIN0H
    rt.SetGpuReg(0x44, 0); // WIN0V
    rt.SetGpuReg(0x42, 0); // WIN1H
    rt.SetGpuReg(0x46, 0); // WIN1V
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PUBLIC API : DestroyAnimSprite / DestroyAnimVisualTask / DestroyAnimSoundTask
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `DestroyAnimSprite(struct Sprite *sprite)` (battle_anim.c:266-271).
 *  Free OAM matrix + destroy sprite + decrement visual task count. */
export function DestroyAnimSprite(spriteOrId: number | object): void {
  const rt = getRuntime();
  if (!rt) return;
  // FIX user 2026-06-11 ("the animations stay stuck on the scene"):
  // the registry callbacks pass the sprite OBJECT; the id-only version did
  // gSprites[object]=undefined -> DestroySprite(object)=SILENT no-op ->
  // the anim sprites stayed on screen. Accepts object|id (_gTasks pattern).
  let spriteId = typeof spriteOrId === 'number' ? spriteOrId : -1;
  if (spriteId < 0 && rt.gSprites) {
    const direct = (spriteOrId as { spriteId?: number }).spriteId;
    if (direct !== undefined && direct >= 0) spriteId = direct;
    else {
      for (let sid = 0; sid < MAX_SPRITES; sid++) {
        const sp = rt.gSprites[sid];
        if (sp === undefined) continue;
        if ((sp as unknown) === spriteOrId) { spriteId = sid; break; }
      }
    }
  }
  if (spriteId < 0) return;
  const sprite = rt.gSprites[spriteId];
  if (sprite && sprite.matrixNum !== 0) {
    FreeOamMatrix(sprite.matrixNum);
  }
  try { DestroySprite(spriteId); } catch (e) { void e; }
  // NO gSprites.delete: the runtime keeps the slot until reallocation
  // (1:1 decomp — the delete broke the composite healthbox, user fix 2026-06-11).
  if (gAnimVisualTaskCount > 0) gAnimVisualTaskCount--;
}

/** 1:1 decomp `DestroyAnimVisualTask(u8 taskId)` (battle_anim.c:273-277). */
export function DestroyAnimVisualTask(taskId: number): void {
  DestroyTask(taskId);
  if (gAnimVisualTaskCount > 0) gAnimVisualTaskCount--;
}

/** 1:1 decomp `DestroyAnimSoundTask(u8 taskId)` (battle_anim.c:279-283). */
export function DestroyAnimSoundTask(taskId: number): void {
  DestroyTask(taskId);
  if (gAnimSoundTaskCount > 0) gAnimSoundTaskCount--;
}

// ═══════════════════════════════════════════════════════════════════════════
// PANNING HELPERS (= battle_anim.c:1263-1346)
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `BattleAnimAdjustPanning(s8 pan)` (battle_anim.c:1263-1303).
 *  Adapts panning by the side of the attacker/target + contest. */
export function BattleAnimAdjustPanning(pan: number): number {
  // healthBoxesData[gBattleAnimAttacker].statusAnimActive check deferred (= statusAnimActive
  // flag tracking not wired). For now: takes the default path.
  if (IsContest()) {
    if (gBattleAnimAttacker !== gBattleAnimTarget || gBattleAnimAttacker !== 2 || pan !== SOUND_PAN_TARGET) {
      pan *= -1;
    }
  } else if (GetBattlerSide(gBattleAnimAttacker) === B_SIDE_PLAYER) {
    if (GetBattlerSide(gBattleAnimTarget) === B_SIDE_PLAYER) {
      if (pan === SOUND_PAN_TARGET) pan = SOUND_PAN_ATTACKER;
      else if (pan !== SOUND_PAN_ATTACKER) pan *= -1;
    }
  } else if (GetBattlerSide(gBattleAnimTarget) === B_SIDE_OPPONENT) {
    if (pan === SOUND_PAN_ATTACKER) pan = SOUND_PAN_TARGET;
  } else {
    pan *= -1;
  }
  if (pan > SOUND_PAN_TARGET) pan = SOUND_PAN_TARGET;
  else if (pan < SOUND_PAN_ATTACKER) pan = SOUND_PAN_ATTACKER;
  return pan;
}

/** 1:1 decomp `BattleAnimAdjustPanning2(s8 pan)` (battle_anim.c:1305-1320). */
export function BattleAnimAdjustPanning2(pan: number): number {
  if (GetBattlerSide(gBattleAnimAttacker) !== B_SIDE_PLAYER || IsContest()) {
    pan = -pan;
  }
  return pan;
}

/** 1:1 decomp `KeepPanInRange(s16 panArg, int oldPan)` (battle_anim.c:1322-1332). */
export function KeepPanInRange(panArg: number, _oldPan: number): number {
  let pan = panArg;
  if (pan > SOUND_PAN_TARGET) pan = SOUND_PAN_TARGET;
  else if (pan < SOUND_PAN_ATTACKER) pan = SOUND_PAN_ATTACKER;
  return pan;
}

/** 1:1 decomp `CalculatePanIncrement(s16 source, s16 target, s16 increment)` (battle_anim.c:1334-1346). */
export function CalculatePanIncrement(sourcePan: number, targetPan: number, incrementPan: number): number {
  if (sourcePan < targetPan) return (incrementPan < 0 ? -incrementPan : incrementPan);
  if (sourcePan > targetPan) return -(incrementPan < 0 ? -incrementPan : incrementPan);
  return 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// AUDIO WRAPPERS
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `PlaySE12WithPanning(songId, pan)`. Wraps our PlaySE. */
function PlaySE12WithPanning(songId: number, _pan: number): void {
  // Panning effect deferred (= our PlaySE has no stereo panning wired).
  void import('../harness/runtime/decomp-globals').then(({ PlaySE }) => PlaySE(songId));
}

/** 1:1 decomp `SE12PanpotControl(pan)`. Adjust panning of active SE channel. */
function SE12PanpotControl(_pan: number): void {
  // Deferred: not wired until m4a panning is wired.
}

/** 1:1 decomp `IsSEPlaying()`. */
function IsSEPlaying(): boolean {
  // Wrapper: we check the audio state if available, otherwise false (= lets Cmd_end
  // progress without blocking on SE).
  return false;
}

/** 1:1 decomp `m4aMPlayStop(&gMPlayInfo_SEx)`. */
function m4aMPlayStop_SE(): void {
  // Deferred — not critical for the runner.
}

/** 1:1 decomp `m4aMPlayVolumeControl(&gMPlayInfo_BGM, TRACKS_ALL, vol)`. */
function m4aMPlayVolumeControl_BGM(_vol: number): void {
  // Volume control deferred.
}

// ═══════════════════════════════════════════════════════════════════════════
// BG ANIM HELPERS (= battle_anim.c:668-810)
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `IsBattlerSpriteVisible(u8 battler)` (battle_anim.c:649-666). */
export function IsBattlerSpriteVisible(_battler: number): boolean {
  // gBattleSpritesDataPtr access deferred — return true by default
  // (= lets the monbg/clearmonbg opcodes work).
  return true;
}

/** 1:1 decomp `MoveBattlerSpriteToBG(battler, toBG_2, setSpriteInvisible)` (battle_anim.c:668-749).
 *  Move battler sprite to BG1 or BG2 to allow affine BG anims
 *  during the attack. Complex: needs DMA tile copy + palette relocate + BG offsets.
 *  Implementation deferred (= not critical for a basic anim runner). */
const _monbgActive = [false, false, false]; // index 1/2 = BGs active via monbg
export function MoveBattlerSpriteToBG(battler: number, toBG_2: boolean, setSpriteInvisible: boolean): void {
  // 1:1 battle_anim.c:668 (single, non-contest) — THE REAL monbg system
  // (workstream Phase 1b, 2026-06-11): copies the mon's SPRITE into BG VRAM
  // (64 OBJ tiles -> BG tiles + 8x8 tilemap + OBJ->BG palette slot 8/9),
  // positions the BG scroll to overlay the copy, hides the sprite if
  // requested. DrawBattlerOnBg (battle_intro.c:587) inline.
  const rt = getRuntime();
  if (!rt) return;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
  const sid = co?.getBattlerMonSpriteId?.(battler);
  if (sid === undefined || sid === 0xFF) return;
  const sprite = rt.gSprites[sid];
  if (!sprite) return;
  const oam = (rt as unknown as { gba: { oam: Array<{ tileId: number }> } }).gba.oam[sprite.oamIndex];
  const gba = (rt as unknown as { gba: { bg: (i: number) => { vram: Uint8Array; tilemap: Uint16Array; config: { charBaseIndex: number } }; objVram: Uint8Array } }).gba;
  const bgId = toBG_2 ? 2 : 1;
  const bg = gba.bg(bgId);
  // CHARBASE FIRST (the root of the "sawtooth" 2026-06-11: bg1 was
  // at charBase 0 at the time of the write -> the view pointed AT THE TEXTBOX
  // CHARBLOCK and the mon's 64 tiles overwrote the frame!). The C uses
  // dedicated addresses (BG_SCREEN_ADDR(8)); we use: charblock 1 (0x4000+),
  // outside textbox(0)/terrain(2). The view (dynamic getter) follows.
  bg.config.charBaseIndex = 1;
  const tilesOffsetBytes = toBG_2 ? 0x1000 : 0;
  // 1:1 RequestDma3Fill(0, BG_SCREEN_ADDR(8|12), 0x2000, 1) + CpuFill16(0,
  // bgTiles(+0x1000), 0x1000) (battle_anim.c:684/689 | :724/727): clear 256
  // tiles of the anim charblock BEFORE the copy — the mon only occupies 64, so
  // tiles 64+ become GUARANTEED EMPTY (engine-gaps audit 2026-06-13:
  // RequestDma3Fill did not exist → never cleared).
  bg.vram.fill(0, tilesOffsetBytes, tilesOffsetBytes + 0x2000);
  // the mon's 64 OBJ tiles (BG_SCREEN_SIZE=0x800 bytes 1:1)
  const monTile = oam?.tileId ?? 0;
  const src = gba.objVram.subarray(monTile * 32, monTile * 32 + 0x800);
  bg.vram.set(src, tilesOffsetBytes);
  const paletteId = toBG_2 ? 9 : 8;
  const baseTile = tilesOffsetBytes >> 5;
  // 1:1 RequestDma3Fill(0xFF, BG_SCREEN_ADDR(28), 0x1000, 0) + CpuFill16(0xFF,
  // bgTilemap, 0x800) (:685/690 — BG2: fill 0, :725/728): ALL the entries
  // of the tilemap point to an EMPTY tile. Vanilla: 0xFFFF = tile 1023, empty by
  // ROM layout; our layout (mon at tiles 0+ of charblock 1) → the empty entry
  // points to local tile 64 (cleared by the fill above), same net effect.
  // ⚠ The old fill(0) pointed to TILE 0 OF THE COPIED MON → 8x8 pattern repeated
  // full screen during EACH monbg (the "checkerboard" of the user's screenshots).
  bg.tilemap.fill(((baseTile + 64) & 0x3FF) | (15 << 12));
  // 8x8 tilemap at (0,0): increasing offset | palette<<12 (DrawBattlerOnBg)
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      bg.tilemap[i * 32 + j] = ((baseTile + i * 8 + j) & 0x3FF) | (paletteId << 12);
    }
  }
  // 1:1 LoadPalette(&gPlttBufferUnfaded[OBJ_PLTT_ID(battler)], BG_PLTT_ID(8|9))
  // + CpuCopy32 → HW (battle_anim.c:709-710/744-745): the SOURCE is the REAL OBJ
  // palette slot of the mon sprite (OBJ_PLTT_ID(battler) only holds on GBA where
  // slot==battler — here our slots do NOT follow the battlers, lesson
  // _monPalNum), copied from UNFADED to Unfaded AND Faded BG (the old
  // Faded→Faded copy froze any fade in progress in the BG copy).
  const palSrc = 256 + (((oam as unknown as { paletteBank?: number })?.paletteBank) ?? battler) * 16;
  const pu = (rt as unknown as { gPlttBufferUnfaded?: { get?: (i: number) => number; set?: (i: number, v: number) => void } }).gPlttBufferUnfaded;
  const pf = (rt as unknown as { gPlttBufferFaded?: { get?: (i: number) => number; set?: (i: number, v: number) => void } }).gPlttBufferFaded;
  if (pu?.get && pu.set && pf?.set) {
    for (let k = 0; k < 16; k++) {
      const c = pu.get(palSrc + k);
      pu.set(paletteId * 16 + k, c);
      pf.set(paletteId * 16 + k, c);
    }
  }
  // scroll: overlay the copy on the sprite (gBattle_BGn via accessors)
  const g = globalThis as Record<string, unknown>;
  const bgX = (-(sprite.x + sprite.x2) + 0x20) & 0xFFFF;
  const bgY = (-(sprite.y + sprite.y2) + 0x20) & 0xFFFF;
  if (toBG_2) { g.gBattle_BG2_X = bgX; g.gBattle_BG2_Y = bgY; }
  else { g.gBattle_BG1_X = bgX; g.gBattle_BG1_Y = bgY; }
  // BG1/BG2 are HIDDEN in battle on our side (post-intro): show + attributes
  // 1:1 (SetAnimBgAttribute PRIORITY=2, SCREEN_SIZE=1).
  const cfg = (rt as unknown as { gba: { bg: (i: number) => { config: { visible: boolean; priority: number; screenSize: number; hofs: number; vofs: number } } } }).gba.bg(bgId).config;
  cfg.visible = true;
  cfg.priority = 2;
  cfg.screenSize = 1;
  _monbgActive[bgId] = true;
  if (setSpriteInvisible) (sprite as { invisible?: boolean }).invisible = true;
}

/** 1:1 decomp `ResetBattleAnimBg(bool8 toBG2)` (battle_anim.c:794-811).
 *  Clear BG1 or BG2 + reset scroll offsets. */
export function ResetBattleAnimBg(toBG2: boolean): void {
  // 1:1 (net): dismantles the monbg copy of the targeted BG — same cleanup as
  // Cmd_clearmonbg (empty tilemap + BG hidden + scroll 0 + tracker).
  const rt = getRuntime();
  const gba = (rt as unknown as { gba?: { bg: (i: number) => { tilemap: Uint16Array; config: { visible: boolean } } } } | null)?.gba;
  const bgId = toBG2 ? 2 : 1;
  if (!_monbgActive[bgId]) return;
  const bg = gba?.bg(bgId);
  if (bg) { bg.tilemap.fill(0); bg.config.visible = false; }
  _monbgActive[bgId] = false;
  const g = globalThis as Record<string, unknown>;
  if (bgId === 1) { g.gBattle_BG1_X = 0; g.gBattle_BG1_Y = 0; }
  else { g.gBattle_BG2_X = 0; g.gBattle_BG2_Y = 0; }
}

/** 1:1 decomp `LoadMoveBg(u16 bgId)` (battle_anim.c:1185-1207).
 *  Decompresses + loads BG tilemap/tiles/palette from gBattleAnimBackgroundTable[bgId]. */
// ─── BG ANIM helpers by SYMBOL (workstream BG step 3) ──────────────────────
// 1:1 GetBattleAnimBg1Data + AnimLoadCompressedBgGfx/Tilemap + ClearBattleAnimBg
// — they load into THE ANIM BG1 (charblock 1, mapBase 28: the monbg conventions).
let _animBgSymbols: Record<string, string> | null = null;
const _animBgSymCache = new Map<string, Uint8Array>();
function _ensureAnimBgSymbols(): void {
  if (_animBgSymbols) return;
  void fetch('/decomp/em/battle_anims/anim-bg-symbols.json')
    .then((r) => r.json())
    .then((j: Record<string, string>) => {
      _animBgSymbols = j;
      for (const f of Object.values(j)) {
        if (_animBgSymCache.has(f)) continue;
        void fetch('/decomp/em/battle_anims/backgrounds/' + f)
          .then((r) => r.arrayBuffer())
          .then((b) => { _animBgSymCache.set(f, new Uint8Array(b)); })
          .catch(() => {});
      }
    })
    .catch(() => {});
}
_ensureAnimBgSymbols();
function _bgSymData(symbol: string): Uint8Array | undefined {
  const f = _animBgSymbols?.[symbol];
  return f ? _animBgSymCache.get(f) : undefined;
}
/** 1:1 (net) `GetBattleAnimBg1Data`: { bgId 1, paletteId 8, tilesOffset 0 }. */
export function GetBattleAnimBg1Data(): { bgId: number; paletteId: number; tilesOffset: number } {
  return { bgId: 1, paletteId: 8, tilesOffset: 0 };
}
/** 1:1 `AnimLoadCompressedBgGfx(bgId, symbol, tilesOffset)` — tiles → charblock. */
export function AnimLoadCompressedBgGfx(bgId: number, symbol: string, tilesOffset: number): void {
  const rt = getRuntime();
  const data = _bgSymData(symbol);
  if (!rt || !data) return;
  const gba = (rt as unknown as { gba: { bg: (i: number) => { vram: Uint8Array; config: { charBaseIndex: number; visible: boolean; priority: number; screenSize: number } } } }).gba;
  const bg = gba.bg(bgId);
  bg.config.charBaseIndex = 1; // the ANIM charblock (monbg conventions — NEVER the textbox)
  bg.vram.set(data.subarray(0, Math.min(data.length, bg.vram.length - tilesOffset * 32)), tilesOffset * 32);
}
/** 1:1 `AnimLoadCompressedBgTilemap(bgId, symbol)` — tilemap u16. */
export function AnimLoadCompressedBgTilemap(bgId: number, symbol: string): void {
  const rt = getRuntime();
  const data = _bgSymData(symbol);
  if (!rt || !data) return;
  const gba = (rt as unknown as { gba: { bg: (i: number) => { tilemap: Uint16Array; config: { visible: boolean; priority: number } } } }).gba;
  const bg = gba.bg(bgId);
  const m16 = new Uint16Array(data.buffer, data.byteOffset, data.byteLength >> 1);
  bg.tilemap.set(m16.subarray(0, Math.min(m16.length, bg.tilemap.length)), 0);
  bg.config.visible = true;
  bg.config.priority = 1;
  _monbgActive[bgId] = true; // the standard clear will dismantle it
}
/** 1:1 `LoadAnimBgPalette(symbol, paletteId)` (LoadCompressedPalette BG). */
export function LoadAnimBgPalette(symbol: string, paletteId: number): void {
  const rt = getRuntime();
  const data = _bgSymData(symbol);
  if (!rt || !data) return;
  const pf = (rt as unknown as { gPlttBufferFaded?: { set?: (i: number, v: number) => void } }).gPlttBufferFaded;
  const p16 = new Uint16Array(data.buffer, data.byteOffset, data.byteLength >> 1);
  if (pf?.set) for (let i = 0; i < 16 && i < p16.length; i++) pf.set(paletteId * 16 + i, p16[i]);
}
/** 1:1 `ClearBattleAnimBg(bgId)` — empty + hide. */
export function ClearBattleAnimBg(bgId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const gba = (rt as unknown as { gba: { bg: (i: number) => { tilemap: Uint16Array; config: { visible: boolean } } } }).gba;
  const bg = gba.bg(bgId);
  bg.tilemap.fill(0);
  bg.config.visible = false;
  _monbgActive[bgId] = false;
}

// ─── REAL LoadMoveBg (workstream BG step 2, 2026-06-11) ──────────────────────
// 1:1 battle_anim.c:1185 (non-contest): tilemap → BG_SCREEN_ADDR(26) (=
// mapBase 26 = THE TERRAIN BG3 TILEMAP), image → BG_CHAR_ADDR(2) (charBase
// 2 = the terrain's tiles), palette → BG_PLTT_ID(2). The anim background REPLACES
// the terrain; restorebg (bgId -1) reloads the scenery via DrawMainBattleBackground.
let _animBgManifest: Record<string, { name: string; image: string; pal: string; tilemap: string }> | null = null;
const _animBgCache = new Map<string, Uint8Array>();
function _ensureAnimBgManifest(): void {
  if (_animBgManifest) return;
  void fetch('/decomp/em/battle_anims/anim-bg-manifest.json')
    .then((r) => r.json())
    .then((j: Record<string, { name: string; image: string; pal: string; tilemap: string }>) => {
      _animBgManifest = j;
      // FULL preload of the 27 (≈ a few hundred KB — like the 289 sprites)
      for (const e of Object.values(j)) {
        for (const f of [e.image, e.pal, e.tilemap]) {
          if (_animBgCache.has(f)) continue;
          void fetch('/decomp/em/battle_anims/backgrounds/' + f)
            .then((r) => r.arrayBuffer())
            .then((b) => { _animBgCache.set(f, new Uint8Array(b)); })
            .catch(() => {});
        }
      }
    })
    .catch((e) => console.warn('[battle-anim] manifest BG failed', e));
}
_ensureAnimBgManifest();
function LoadMoveBg(bgId: number): void {
  const entry = _animBgManifest?.[String(bgId)];
  const rt = getRuntime();
  if (!entry || !rt) return;
  const img = _animBgCache.get(entry.image);
  const pal = _animBgCache.get(entry.pal);
  const map = _animBgCache.get(entry.tilemap);
  const gba = (rt as unknown as { gba: { bg: (i: number) => { vram: Uint8Array; tilemap: Uint16Array } } }).gba;
  const bg3 = gba.bg(3);
  if (img) bg3.vram.set(img.subarray(0, Math.min(img.length, bg3.vram.length)), 0);
  if (map) {
    const m16 = new Uint16Array(map.buffer, map.byteOffset, map.byteLength >> 1);
    bg3.tilemap.set(m16.subarray(0, Math.min(m16.length, bg3.tilemap.length)), 0);
    // User bug 2026-06-12 "the Extreme Speed background goes from sky to EMPTY to sky":
    // the anim tilemaps have 1024 entries (32×32, 1 screenblock) but the BG3
    // battle is screenSize 1 (512×256 = 2 screenblocks) → SB1 (columns
    // 32-63) kept the old/empty content and the horizontal slide went through it.
    // The anim backgrounds are repeating patterns → duplicate SB0 into SB1
    // (= the effect of the hardware 256 wrap that the ROM gets on screen).
    if (m16.length === 1024 && bg3.tilemap.length >= 2048) {
      bg3.tilemap.set(m16, 1024);
    }
  }
  if (pal) {
    const pf = (rt as unknown as { gPlttBufferFaded?: { set?: (i: number, v: number) => void } }).gPlttBufferFaded;
    const p16 = new Uint16Array(pal.buffer, pal.byteOffset, pal.byteLength >> 1);
    if (pf?.set) for (let i = 0; i < 16 && i < p16.length; i++) pf.set(2 * 16 + i, p16[i]); // BG_PLTT_ID(2)
  }
}

/** 1:1 decomp `LoadDefaultBg()` (battle_anim.c:1209-1215).
 *  Restore default battle BG (= DrawMainBattleBackground or LoadContestBgAfterMoveAnim). */
function LoadDefaultBg(): void {
  // 1:1 DrawMainBattleBackground: reloads THE TERRAIN (workstream BG step 2).
  // loadBattleTerrain is async (assets cached after boot → nearly sync).
  const g = globalThis as Record<string, unknown>;
  const env = ((g.__battleState as { gBattleEnvironment?: number } | undefined)?.gBattleEnvironment
    ?? (g.__forceBattleEnvironment as number | undefined) ?? 0);
  const bb = g.__battleBg as { loadBattleTerrain?: (e: number) => Promise<void> } | undefined;
  if (bb?.loadBattleTerrain) { void bb.loadBattleTerrain(env); return; }
  void import('./battle_bg').then((m) => (m as { loadBattleTerrain?: (e: number) => Promise<void> }).loadBattleTerrain?.(env)).catch(() => {});
}

// ═══════════════════════════════════════════════════════════════════════════
// TASK CALLBACKS (= helpers tasks defined in battle_anim.c)
// ═══════════════════════════════════════════════════════════════════════════

/** Stub task helper: for anim_bg tasks (Task_InitUpdateMonBg, etc.).
 *  Wraps our runtime tasks system. */

/** 1:1 decomp `Task_FadeToBg(u8 taskId)` (battle_anim.c:1148-1183).
 *  State machine 4-state for fade-out/load/fade-in BG cycle. */
function Task_FadeToBg(taskId: number): void {
  const task = _gTasks(taskId);
  if (!task) return;
  const data = task.data;
  // 1:1 decomp tBackgroundId = data[0], tState = data[10].
  if (data[10] === 0) {
    // 1:1 decomp `BeginHardwarePaletteFade(0xE8, 0, 0, 16, 0)` (fade-out).
    _beginHardwarePaletteFade(0xE8, 0, 0, 16, 0);
    data[10]++;
    return;
  }
  if (_paletteFadeActive()) return;
  if (data[10] === 1) {
    data[10]++;
    sAnimBackgroundFadeState = 2;
  } else if (data[10] === 2) {
    const bgId = data[0] | ((data[0] & 0x8000) ? 0xFFFF0000 : 0);  // s16 sign-extend
    if (bgId === -1) LoadDefaultBg();
    else LoadMoveBg(bgId);
    _beginHardwarePaletteFade(0xE8, 0, 16, 0, 1);
    data[10]++;
    return;
  }
  if (_paletteFadeActive()) return;
  if (data[10] === 3) {
    DestroyTask(taskId);
    sAnimBackgroundFadeState = 0;
  }
}

/** 1:1 decomp `Task_PanFromInitialToTarget(u8 taskId)` (battle_anim.c:1408-1448).
 *  Pan SE channel from initial pan to target, with framewait increment. */
function Task_PanFromInitialToTarget(taskId: number): void {
  const task = _gTasks(taskId);
  if (!task) return;
  const data = task.data;
  // tInitialPan=data[0], tTargetPan=data[1], tIncrementPan=data[2],
  // tFramesToWait=data[3], tCurrentPan=data[4], tFrameCounter=data[8].
  let destroyTask = false;
  if (data[8]++ >= data[3]) {
    data[8] = 0;
    const initial = data[0];
    const target = data[1];
    const increment = data[2];
    const current = data[4];
    let pan = current + increment;
    data[4] = pan;
    if (increment === 0) destroyTask = true;
    else if (initial < target) { if (pan >= target) destroyTask = true; }
    else { if (pan <= target) destroyTask = true; }
    if (destroyTask) {
      pan = target;
      DestroyTask(taskId);
      if (gAnimSoundTaskCount > 0) gAnimSoundTaskCount--;
    }
    SE12PanpotControl(pan);
  }
}

/** 1:1 decomp `Task_LoopAndPlaySE(u8 taskId)` (battle_anim.c:1547-1566).
 *  Loop: play SE every N frames, M times. */
function Task_LoopAndPlaySE(taskId: number): void {
  const task = _gTasks(taskId);
  if (!task) return;
  const data = task.data;
  // tSongId=data[0], tPanning=data[1], tFramesToWait=data[2],
  // tNumberOfPlays=data[3], tFrameCounter=data[8].
  if (data[8]++ >= data[2]) {
    data[8] = 0;
    const songId = data[0];
    const panning = data[1];
    const numPlays = --data[3];
    PlaySE12WithPanning(songId, panning);
    if (numPlays === 0) {
      DestroyTask(taskId);
      if (gAnimSoundTaskCount > 0) gAnimSoundTaskCount--;
    }
  }
}

/** 1:1 decomp `Task_WaitAndPlaySE(u8 taskId)` (battle_anim.c:1600-1608).
 *  Wait N frames then play SE once. */
function Task_WaitAndPlaySE(taskId: number): void {
  const task = _gTasks(taskId);
  if (!task) return;
  const data = task.data;
  if (data[2]-- <= 0) {
    PlaySE12WithPanning(data[0], data[1]);
    DestroyTask(taskId);
    if (gAnimSoundTaskCount > 0) gAnimSoundTaskCount--;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PALETTE FADE STUB WRAPPERS (= cascade to our runtime)
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `BeginHardwarePaletteFade(blendCnt, delay, y, targetY, shouldResetBlendRegisters)`
 *  (called by Task_FadeToBg, battle_anim.c:1148-1183). Removal of the no-op stopgap:
 *  delegates to the REAL engine function (src/palette.ts:472). The HARDWARE_FADE mode is
 *  now ticked by UpdatePaletteFade (decomp-runtime), which writes BLDCNT/BLDY → the
 *  compositor darkens the screen (real fade of the background change in the move anims,
 *  same route as the battle reshow already validated). */
function _beginHardwarePaletteFade(blendCnt: number, delay: number, y: number, targetY: number, shouldResetBlendRegisters: number): void {
  BeginHardwarePaletteFade(blendCnt, delay, y, targetY, shouldResetBlendRegisters);
}

/** 1:1 decomp `gPaletteFade.active`. Removal of the hard-coded `return false` stopgap. */
function _paletteFadeActive(): boolean {
  return !!gPaletteFade.active;
}

// ═══════════════════════════════════════════════════════════════════════════
// 48 OPCODES (= battle_anim.c:334-1841)
// ═══════════════════════════════════════════════════════════════════════════

/** 0x00 Cmd_loadspritegfx (battle_anim.c:334-346).
 *  Load sprite gfx + palette via tag = `gBattleAnimPicTable[GET_TRUE_SPRITE_INDEX(index)]`.
 *  Wait 1 frame then re-enter run loop. */
function Cmd_loadspritegfx(): void {
  _pc++;
  const index = read16(_pc);
  // 1:1 GET_TRUE_SPRITE_INDEX(i) = i - ANIM_SPRITES_START (10000) — the bytecode
  // encodes the ABSOLUTE TAG (ANIM_TAG_X = 10000+idx). The old `& 0x7FFF` removed
  // NOTHING and then we ADDED 10000 -> nonexistent tag 20xxx -> sheet
  // never loaded (the GREEN SQUARES of Water Gun, user 2026-06-11) AND
  // never freed (unload symmetrically wrong -> VRAM leak across turns).
  const trueIndex = index >= 10000 ? index - 10000 : (index & 0x7FFF);
  // 1:1: Load by TAG (= gBattleAnimPicTable[idx], tag = 10000 + idx) via the
  // template registry (C0 goal 2026-06-11: the load comes from the OPCODE,
  // not only from the createsprite).
  _loadAnimSheetByTag(10000 + trueIndex);
  _vtrace({ op: 'load', tag: 10000 + trueIndex, tileStart: _spr_GetSpriteTileStartByTag(10000 + trueIndex) });
  AddSpriteIndex(trueIndex);
  _pc += 2;
  // 1:1 decomp: gAnimFramesToWait=1 + WaitAnimFrameCount — the decomp load is
  // SYNCHRONOUS (ROM mapped), 1 frame is enough. BATCH 2 (substrate ADAPTATION, Rule 3):
  // _loadAnimSheetByTag is ASYNC (fetch/cache) → wait until the sheet is
  // ACTUALLY in VRAM before the next createsprite is born on tile 0
  // (= "solid blocks" tile-0, reported after a cache flush). Gate =
  // GetSpriteTileStartByTag(tag) !== 0xFFFF; a LOUD safeguard ~300f (never
  // freeze, same contract as Cmd_waitforvisualfinish@600).
  _pendingGfxTag = 10000 + trueIndex;
  _gfxLoadWaitFrames = 0;
  sAnimFramesToWait = 1;
  gAnimScriptCallback = WaitAnimGfxLoad;
}
/** BATCH 2: waits for the VRAM load of the sheet from the last loadspritegfx (our
 *  loader is ASYNC, ≠ ROM synchronous). Same contract as WaitAnimFrameCount:
 *  as soon as ready (or safeguard timeout), hands control back to RunAnimScriptCommand. */
let _pendingGfxTag = 0;
let _gfxLoadWaitFrames = 0;
function WaitAnimGfxLoad(): void {
  if (_spr_GetSpriteTileStartByTag(_pendingGfxTag) !== 0xFFFF) {
    gAnimScriptCallback = RunAnimScriptCommand;
    sAnimFramesToWait = 0;
    _gfxLoadWaitFrames = 0;
  } else if (++_gfxLoadWaitFrames > 300) {
    console.error('[battle-anim] loadspritegfx: tag ' + _pendingGfxTag + ' NEVER in VRAM after 300f (missing asset?) — continuing (safeguard, never freeze).');
    gAnimScriptCallback = RunAnimScriptCommand;
    sAnimFramesToWait = 0;
    _gfxLoadWaitFrames = 0;
  }
  // otherwise: stay on WaitAnimGfxLoad, re-poll the next frame.
}
/** tileStart of the tag (sprite.tileBase — AnimateSprite computes tileBase+frame). */
function _resolveTileBase(tag: number): number {
  const dg = (globalThis as Record<string, unknown>).__decompGlobals as { GetSpriteTileStartByTag?: (t: number) => number } | undefined;
  const v = dg?.GetSpriteTileStartByTag?.(tag);
  return (v !== undefined && v !== 0xFFFF) ? v : 0;
}

// PHASE 0bis (roadmap): THE GENERIC LOADER by tag — anim-gfx-manifest.json
// (289 generated entries: tag → {bin, pal, size}). Loads the sheet+palette of
// ANY tag without a manual loader. Fallback: the old template.load path.
let _animGfxManifest: Record<string, { bin: string; pal: string; size: number; realBytes?: number; tagValue: number }> | null = null;
let _animGfxByValue: Map<number, { bin: string; pal: string; size: number; realBytes?: number }> | null = null;
let _manifestLoading = false;
function _ensureAnimGfxManifest(): void {
  if (_animGfxManifest || _manifestLoading) return;
  _manifestLoading = true;
  void fetch('/decomp/em/battle_anims/anim-gfx-manifest.json')
    .then((r) => r.json())
    .then((j: Record<string, { bin: string; pal: string; size: number; tagValue: number }>) => {
      _animGfxManifest = j;
      _animGfxByValue = new Map();
      for (const e of Object.values(j)) _animGfxByValue.set(e.tagValue, e);
    })
    .catch((e) => { console.warn('[battle-anim] manifest gfx failed', e); _manifestLoading = false; });
}
_ensureAnimGfxManifest();
const _loadedTags = new Set<number>();
/** Marks the tile ranges of the LIVE sprites in the alloc bitmap —
 *  the fixed ones (mons, healthbox@320-447) do not mark the bitmap themselves ->
 *  the allocator gave their ranges to the anim sheets (the "shards" = box VRAM
 *  tiles overwritten by mud_sand, probe 2026-06-11). Idempotent. */
// Exposed globally (wave F77 C0-root): CreateSpriteInline (decomp-runtime)
// calls it BEFORE any inline alloc — otherwise the allocs ≥64 tiles (mon peaks
// of the Role Play/Transform anims) fall back to first-fit 0 = HEALTHBOX ZONE.
(globalThis as Record<string, unknown>).__markLiveSpriteTiles = (): void => { _markLiveSpriteTiles(); };
function _markLiveSpriteTiles(): void {
  const rt = getRuntime();
  const bmp = sSpriteTileAllocBitmap;
  if (!rt || !bmp) return;
  for (let i = 0; i < MAX_SPRITES; i++) {
    const s = rt.gSprites[i];
    if (s === undefined) continue;
    if (!s.inUse) continue;
    const oam = rt.gba.oam[s.oamIndex];
    if (!oam) continue;
    const tile = oam.tileId ?? 0;
    const size = (oam as { size?: number }).size ?? 0;
    const shape = (oam as { shape?: number }).shape ?? 0;
    const count = shape === 0 ? [1, 4, 16, 64][size] : [2, 8, 16, 32][size];
    for (let n = tile; n < tile + count && n < 1024; n++) {
      bmp[n >> 3] |= (1 << (n & 7));
    }
  }
  // + THE RANGES by NON-anim tag (healthbox 4916x, balls...): their sheets
  // exceed the displayed tiles (box = 128 tiles, sprites only show
  // 32 of them — impact@512 overwrote the non-displayed frames, 2026-06-11).
  // Primary arrays (direct imports from sprite.ts, formerly `__sprite`).
  const rTags = _spr_sSpriteTileRangeTags, rRanges = _spr_sSpriteTileRanges;
  if (rTags && rRanges) {
    for (let i = 0; i < rTags.length; i++) {
      const tg = rTags[i];
      if (tg === 0xFFFF || (tg >= 10000 && tg < 20000)) continue; // anims managed by free/load
      const rs = rRanges[i * 2], rc = rRanges[i * 2 + 1];
      for (let n = rs; n < rs + rc && n < 1024; n++) {
        bmp[n >> 3] |= (1 << (n & 7));
      }
    }
  }
}
function _loadAnimSheetByTag(tag: number): void {
  _markLiveSpriteTiles();
  // ── DECOMP-DIRECT PATH (user directive 2026-06-13: "use the decomp's
  // palettes — the problem is us, not the decomp"): the 1:1 table
  // gBattleAnimPicTable/PaletteTable (by POSITION) + sources
  // png/.pal copied AS-IS (sprites-src/), decoded AT RUNTIME by the
  // game's proven decoders (png-loader = the same colour chain as the
  // mons/balls — end of the intermediate .gbapal files with divergent conventions:
  // hit.gbapal rendered CYAN, mist pink…). The historical manifest stays as
  // fallback for the duration of the transition.
  const pic = G_BATTLE_ANIM_PIC_TABLE[tag];
  if (pic) {
    const dg = (globalThis as Record<string, unknown>).__decompGlobals as {
      GetSpriteTileStartByTag?: (t: number) => number;
      LoadCompressedSpriteSheetUsingHeap?: (s: unknown) => void;
      LoadCompressedSpritePaletteUsingHeap?: (s: unknown) => void;
    } | undefined;
    if (dg?.GetSpriteTileStartByTag?.(tag) !== 0xFFFF) return; // already in VRAM
    const gfxKey = 'gAnimGfxTag_' + tag;
    const palKey = 'gAnimPalTag_' + tag;
    const cache = (globalThis as Record<string, unknown>).__assetCache as Map<string, unknown> | undefined;
    const doLoad = (): void => {
      _markLiveSpriteTiles();
      dg?.LoadCompressedSpriteSheetUsingHeap?.({ data: gfxKey, size: pic.size, tag });
      if (cache?.has(palKey)) dg?.LoadCompressedSpritePaletteUsingHeap?.({ data: palKey, tag });
    };
    if (cache?.has(gfxKey)) { doLoad(); return; }
    const SRC = '/decomp/em/battle_anims/sprites-src/';
    // DYNAMIC import of png-loader: this module's static imports dangled
    // in the graph instance (Vite double-instance, cf. T4 trap)
    // — the dynamic one resolves the same instance as the evals/decomp-loop.
    void import('../harness/gba/png-loader').then((pl) => Promise.all([
      Promise.all(pic.gfx.map((f) => pl.loadTileBin(SRC + f, 4))),
      pic.pal
        ? (pic.pal.endsWith('.pal')
            ? pl.loadGbaPal(SRC + pic.pal)
            : pl.loadIndexedPngStrict(SRC + pic.pal, 4).then((p) => p.palette))
        : Promise.resolve(null),
    ])).then(([parts, pal]) => {
      // concat (gfx multi-png .mk, e.g. spark = spark_0+spark_1) then truncates/
      // pads to size = the exact bytes loaded by the ROM (LZ77 decompressed).
      let total = 0;
      for (const p of parts) total += p.length;
      let bin = new Uint8Array(Math.max(total, pic.size));
      let off = 0;
      for (const p of parts) { bin.set(p, off); off += p.length; }
      if (bin.length > pic.size) bin = bin.subarray(0, pic.size);
      cache?.set(gfxKey, bin);
      if (pal) cache?.set(palKey, pal);
      doLoad();
    }).catch((e) => console.warn('[battle-anim] decomp-direct fetch failed tag ' + tag, e));
    return;
  }
  const entry = _animGfxByValue?.get(tag);
  if (entry) {
    const dg = (globalThis as Record<string, unknown>).__decompGlobals as {
      GetSpriteTileStartByTag?: (t: number) => number;
      LoadCompressedSpriteSheetUsingHeap?: (s: unknown) => void;
      LoadCompressedSpritePaletteUsingHeap?: (s: unknown) => void;
    } | undefined;
    if (dg?.GetSpriteTileStartByTag?.(tag) !== 0xFFFF) return; // already in VRAM
    const gfxKey = 'gAnimGfxTag_' + tag;
    const palKey = 'gAnimPalTag_' + tag;
    const cache = (globalThis as Record<string, unknown>).__assetCache as Map<string, unknown> | undefined;
    const doLoad = (): void => {
      // ATOMIC: mark the live ones JUST before the alloc (marking at the
      // call + alloc on fetch return = race — the CUT shards on the box).
      _markLiveSpriteTiles();
      // realBytes (the REAL size of the .bin), NOT entry.size (the decomp table):
      // a bigger bin OVERFLOWED the alloc and rewrote the following tiles
      // (the CUT shards on the box, 2026-06-11).
      dg?.LoadCompressedSpriteSheetUsingHeap?.({ data: gfxKey, size: (entry.realBytes ?? entry.size), tag });
      dg?.LoadCompressedSpritePaletteUsingHeap?.({ data: palKey, tag });
    };
    if (cache?.has(gfxKey)) { doLoad(); return; }
    // async fetch of the bins -> retries the load on return (the anim waits 1 frame
    // at the 1:1 loadspritegfx, and the sheets are re-resolved by tag at createsprite)
    void Promise.all([
      fetch('/decomp/em/battle_anims/sprites/' + entry.bin).then((r) => r.arrayBuffer()),
      fetch('/decomp/em/battle_anims/sprites/' + entry.pal).then((r) => r.arrayBuffer()),
    ]).then(([gb, pb]) => {
      cache?.set(gfxKey, new Uint8Array(gb));
      const pal16 = new Uint16Array(pb);
      cache?.set(palKey, pal16);
      doLoad();
    }).catch((e) => console.warn('[battle-anim] gfx fetch failed tag ' + tag, e));
    return;
  }
  // fallback: the old path (manual templates with load())
  const reg = (globalThis as Record<string, unknown>).__battleAnimRegistryStore as {
    templates?: Map<string, { tileTag?: number; load?: () => void }>;
  } | undefined;
  if (!reg?.templates) return;
  for (const tpl of reg.templates.values()) {
    if (tpl.tileTag === tag && tpl.load) { _markLiveSpriteTiles(); try { tpl.load(); } catch { /* asset */ } return; }
  }
}
void _loadedTags;

/** 0x01 Cmd_unloadspritegfx (battle_anim.c:348-358).
 *  Free sprite tiles + palette by tag. */
function Cmd_unloadspritegfx(): void {
  _pc++;
  const index = read16(_pc);
  // 1:1 GET_TRUE_SPRITE_INDEX (cf. Cmd_loadspritegfx — same absolute tag fix).
  const trueIndex = index >= 10000 ? index - 10000 : (index & 0x7FFF);
  // 1:1 battle_anim.c:348-358: Free tiles + palette by TAG (C0: VRAM is
  // FREED at the end of the anim -> the 415 moves scale without accumulating).
  FreeSpriteTilesByTag(10000 + trueIndex);
  // re-mark the occupied ones: the free unmarks tiles that LIVE sprites
  // (healthbox off-bitmap) still use (root of the VRAM shards 2026-06-11)
  _markLiveSpriteTiles();
  FreeSpritePaletteByTag(10000 + trueIndex);
  ClearSpriteIndex(trueIndex);
  _pc += 2;
}

/** 0x02 Cmd_createsprite (battle_anim.c:360-412).
 *  Reads template ptr (u32) + argVar (u8 ANIMSPRITE_IS_TARGET | subprio) + argCount + args[N].
 *  Creates sprite via CreateSpriteAndAnimate. */
function Cmd_createsprite(): void {
  _pc++;
  const templatePtr = read32(_pc);
  void templatePtr;  // Template ptr resolution deferred — sprite templates table not extracted.
  _pc += 4;
  let argVar = read8(_pc);
  _pc++;
  const argsCount = read8(_pc);
  _pc++;
  for (let i = 0; i < argsCount; i++) {
    gBattleAnimArgs[i] = read16(_pc) << 16 >> 16;  // s16 sign extend
    _pc += 2;
  }
  let subpriority: number;
  if (argVar & ANIMSPRITE_IS_TARGET) {
    argVar ^= ANIMSPRITE_IS_TARGET;
    if (argVar >= 64) argVar -= 64;
    else argVar = -argVar;
    subpriority = _getBattlerSpriteSubpriority(gBattleAnimTarget) + (argVar << 24 >> 24);  // s8
  } else {
    if (argVar >= 64) argVar -= 64;
    else argVar = -argVar;
    subpriority = _getBattlerSpriteSubpriority(gBattleAnimAttacker) + (argVar << 24 >> 24);
  }
  if (subpriority < 3) subpriority = 3;

  // T4 registry: nominal marker -> registered TS template.
  const tplName = animSymbolName(templatePtr);
  const tpl = tplName ? lookupAnimTemplate(tplName) : undefined;
  if (!tpl) _vtrace({ op: 'sprite', name: tplName ?? ('0x' + (templatePtr >>> 0).toString(16)), resolved: false });
  if (tpl) {
    const rt = getRuntime();
    if (rt) {
      // 1:1 CreateSpriteAndAnimate(template, coord(target,X_2), coord(target,Y_PIC_OFFSET), subprio).
      const x = _battlerCoordT4(gBattleAnimTarget, 2);
      const y = _battlerCoordT4(gBattleAnimTarget, 3);
      let spriteId = -1;
      if (tpl.tileTag > 0) {
        // Template WITH TAGS (real gfx): loads the sheet/palette (pattern
        // LoadBallGfx) then SYSTEM CreateSprite (resolution by tag).
        _markLiveSpriteTiles(); // BEFORE the synchronous alloc (VRAM shards: impact@320 on the box)
        tpl.load?.();
        const sysTpl = {
          tileTag: tpl.tileTag, paletteTag: tpl.paletteTag,
          oam: tpl.oam ?? { shape: 0, size: 2 },
          callback: tpl.callback as never,
        };
        spriteId = _CreateSpriteByTemplate(sysTpl as never, x, y, subpriority);
      } else {
        // Invisible CONTROLLER sprite (tileTag 0 — lunge & co).
        spriteId = _CreateSpriteByTemplate({ oam: { shape: 0, size: 1, priority: 1 }, images: [] } as never, x, y, subpriority) ?? -1;
      }
      _vtrace({ op: 'sprite', name: tplName, resolved: true, spriteId, tileTag: tpl.tileTag, cb: (tpl.callback as { name?: string } | undefined)?.name ?? 'none' });
      if (spriteId >= 0) {
        const sp = rt.gSprites?.[spriteId] as { data?: number[]; callback?: unknown; invisible?: boolean; spriteId?: number } | undefined;
        if (sp) {
          sp.data = sp.data ?? [0, 0, 0, 0, 0, 0, 0, 0];
          sp.spriteId = spriteId;
          // CANARY (root debt 2026-06-11): catch the callback OVERWRITER
          // of the anim sprites (the sprites frozen in mid-flight — Mud-Slap shards
          // on the healthbox). Active if __animCallbackCanary = true (devtool).
          if ((globalThis as Record<string, unknown>).__animCallbackCanary) {
            let _cb = (sp as { callback: unknown }).callback;
            try {
              Object.defineProperty(sp, 'callback', {
                configurable: true,
                get() { return _cb; },
                set(v: unknown) {
                  const name = (v as { name?: string } | null)?.name ?? String(v);
                  if (v === null || /Dummy/i.test(name)) {
                    const nl = String.fromCharCode(10);
                    console.warn('[CANARY] sprite anim #' + spriteId + ' callback OVERWRITTEN by ' + name + nl + (new Error().stack ?? '').split(nl).slice(2, 6).join(nl));
                  }
                  _cb = v;
                },
              });
            } catch { /* already defined */ }
          }
          // 1:1 battle_anim.c:406-410: CreateSpriteAndAnimate positions EVERY
          // sprite at (TARGET.X_2, TARGET.Y_PIC_OFFSET) — the IS_TARGET flag ONLY
          // serves the subpriority. The callbacks then apply relative
          // OFFSETS (+=). (Fix for fang-move/projectile targeting, 2026-06-11.)
          {
            const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
            const rtg = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x?: number; y?: number; x2?: number; y2?: number } | undefined> } | undefined;
            const tgtId = co?.getBattlerMonSpriteId?.(gBattleAnimTarget);
            const tgtSp = tgtId !== undefined && tgtId >= 0 ? rtg?.gSprites?.[tgtId] : undefined;
            if (tgtSp) {
              (sp as { x: number; y: number }).x = (tgtSp.x ?? 120) + (tgtSp.x2 ?? 0);
              (sp as { x: number; y: number }).y = (tgtSp.y ?? 80) + (tgtSp.y2 ?? 0);
            }
          }
          _scriptSpriteIds.push({ id: spriteId, ref: sp as unknown });
          (sp as { callback: unknown }).callback = tpl.callback;
          if (tpl.tileTag === 0) sp.invisible = true;  // controller sprite 1:1
          // 1:1 TABLE ENGINE (user refocus 2026-06-11): the template
          // carries its REAL ANIMCMD tables -> hook AnimateSprite
          // (sprite.c:901, ticks every sprite with .anims): anims + tileBase.
          if (tpl.anims && tpl.tileTag && tpl.tileTag > 0) {
            const spA = sp as unknown as {
              anims: ReadonlyArray<ReadonlyArray<unknown>> | null; tileBase: number;
              animNum: number; animCmdIndex: number; animDelayCounter: number;
              animBeginning: boolean; animEnded: boolean;
            };
            spA.anims = tpl.anims;
            spA.tileBase = _resolveTileBase(tpl.tileTag);
            spA.animNum = 0;
            spA.animCmdIndex = 0;
            spA.animDelayCounter = 0;
            spA.animBeginning = true;
            spA.animEnded = false;
          }
          // During AFFINE 1:1: the template carries the NAME of its
          // AFFINEANIMCMD table (extras registry) -> BeginAffineAnim/Continue ticks
          // exactly like the cartridge (deltas, durations, rotations).
          if (tpl.affineAnims && tpl.tileTag && tpl.tileTag > 0) {
            const spF = sp as unknown as {
              affineAnimsTableName: string | null; affineMode: number;
              affineAnimBeginning: boolean; affineAnimEnded: boolean; affineAnimNum: number;
              matrixNum: number;
            };
            spF.affineAnimsTableName = tpl.affineAnims;
            // BATCH 1: honour the template's REAL affineMode (OAM decomp:
            // AFFINE_OFF/NORMAL/DOUBLE → 0/1/3). The old hard-coded `= 1`
            // clipped the ~46 AFFINE_DOUBLE sprites into their SIMPLE box (Acid
            // "purple square", etc.). The hitsplats are AFFINE_NORMAL(1) → the
            // `?? 1` keeps their rendering (no regression). The compositor reads
            // sprite.affineMode and doubles the bbox if 3 (compositor.ts:668).
            spF.affineMode = tpl.oam?.affineMode ?? 1;
            // ...AND in the OAM (the source of truth): the reverse sync of the
            // ticker (sprite-engine-impl:363) OVERWROTE sprite.affineMode with
            // the OAM(0) on the next tick -> never ticked again -> affineAnimEnded
            // never set -> ALL the hitsplats ended at the 600f safeguard
            // (the root of the f~607 signature of the sweep, 2026-06-11 evening).
            {
              const rtO = (globalThis as Record<string, unknown>).__rt as { gba?: { oam?: Array<{ affineMode?: number }> } } | undefined;
              const oamE = rtO?.gba?.oam?.[(sp as { oamIndex?: number }).oamIndex ?? -1];
              if (oamE) oamE.affineMode = tpl.oam?.affineMode ?? 1;
            }
            // 1:1 InitSpriteAffineAnim -> AllocOamMatrix: ITS OWN matrix.
            // Without the alloc, matrixNum=0 = THE OPPONENT MON'S MATRIX -> the anim
            // overwrote the Wailord's matrix = mon displaced/deformed (user feedback
            // x2 2026-06-11). BATCH 1: the tileTag path of CreateSprite
            // (_CreateSpriteAtTemplate) ALREADY allocates the matrix when
            // oam.affineMode != 0 (+ CalcCenterToCornerVec doubled for DOUBLE) →
            // REUSE it, otherwise a DOUBLE alloc = leak of the 32 OAM slots.
            if (!spF.matrixNum || spF.matrixNum <= 0) {
              const m = AllocOamMatrix();
              if (m !== undefined && m >= 0) spF.matrixNum = m;
            }
            spF.affineAnimNum = 0;
            spF.affineAnimBeginning = true;
            spF.affineAnimEnded = false;
          }
          // ++ BEFORE calling the callback (1:1 net: in C the callback runs on the
          // NEXT tick, the ++ always comes first; a callback that destroys
          // immediately (safeguards) did --(clamped 0) then ++ = GHOST
          // counter -> waitforvisualfinish 600f (BodySlam & co, 2026-06-11).
          gAnimVisualTaskCount++;
          tpl.callback(sp);
        }
      }
    }
    return;
  }
  void subpriority;
  _warnOnceDebt('createsprite:' + (tplName ?? ('0x' + (templatePtr >>> 0).toString(16))));
}

/** Screen coord of the battler (X_2=2 / Y_PIC_OFFSET=3) via the real sprite. */
function _battlerCoordT4(battler: number, coordType: number): number {
  const rt = getRuntime();
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as {
    getBattlerMonSpriteId?: (b: number) => number;
  } | undefined;
  const id = co?.getBattlerMonSpriteId?.(battler) ?? -1;
  const sp = rt?.gSprites?.[id] as { x?: number; y?: number } | undefined;
  if (!sp) return coordType === 2 ? 120 : 80;
  return (coordType === 2 ? sp.x : sp.y) ?? 80;
}

/** 0x03 Cmd_createvisualtask (battle_anim.c:414-442).
 *  Read task func ptr + priority + argCount + args, create task, call immediately. */
function Cmd_createvisualtask(): void {
  _pc++;
  const taskFuncPtr = read32(_pc);
  _pc += 4;
  const taskPriority = read8(_pc);
  _pc++;
  const numArgs = read8(_pc);
  _pc++;
  for (let i = 0; i < numArgs; i++) {
    gBattleAnimArgs[i] = read16(_pc) << 16 >> 16;
    _pc += 2;
  }
  // T4 registry: nominal marker -> registered TS AnimTask.
  const taskName = animSymbolName(taskFuncPtr);
  const taskFn = taskName ? lookupAnimTask(taskName) : undefined;
  if (taskFn) {
    const rt = getRuntime();
    if (rt) {
      const tid = rt.CreateTask(taskFn as never, taskPriority);
      // 1:1 battle_anim.c: `taskFunc(taskId);` IMMEDIATE — the args are still
      // fresh. Without it, the task read gBattleAnimArgs ON THE 1ST TICK, AFTER
      // the following script opcodes had REWRITTEN them (root of the corrupt data
      // : target=4126(colour), delay=40… — user qualification
      // 2026-06-11, probe BodySlam/SolarBeam).
      // ++ BEFORE the immediate call: the C does (CreateTask, func(), ++) with a
      // u8 counter that WRAPS (a task that destroys itself INSIDE func() does 0-- =255
      // then ++ =0 net). Our counter clamps at 0 -> the C order left a
      // ghost at 1 -> EVERY following move went to the safeguard (BodySlam 1357f).
      gAnimVisualTaskCount++;
      const tobj = rt.gTasks?.[tid];
      if (tobj) (taskFn as (t: unknown) => void)(tobj);
      _vtrace({ op: 'task', name: taskName, resolved: true });
    }
    return;
  }
  _vtrace({ op: 'task', name: taskName ?? ('0x' + (taskFuncPtr >>> 0).toString(16)), resolved: false });
  // Not registered: NO increment (nothing would decrement it -> soft-lock
  // waitforvisualfinish). Clean skip = the anim ends (registry debt).
  void taskPriority;
  _warnOnceDebt('createvisualtask:' + (taskName ?? ('0x' + (taskFuncPtr >>> 0).toString(16))));
}

const _debtWarned = new Set<string>();
// ─── FIDELITY VERIFY MODE (1:1 move-by-move qualification, user 2026-06-11) ──
// __animVerifyMode = true → each key opcode pushes its outcome into __animTrace.
function _vtrace(e: Record<string, unknown>): void {
  const g = globalThis as Record<string, unknown>;
  if (!g.__animVerifyMode) return;
  (g.__animTrace as unknown[] ?? (g.__animTrace = [])) && (g.__animTrace as unknown[]).push(e);
}
function _warnOnceDebt(what: string): void {
  if (_debtWarned.has(what)) return;
  _debtWarned.add(what);
  console.warn(`[battle-anim] ${what}: unresolved (T4 registry debt) — spawn skipped, the anim ends without this visual.`);
}

/** 0x04 Cmd_delay (battle_anim.c:444-452).
 *  Wait N frames. If N=0 → wait -1 (= 1 frame). */
function Cmd_delay(): void {
  _pc++;
  sAnimFramesToWait = read8(_pc) << 24 >> 24;  // s8
  if (sAnimFramesToWait === 0) sAnimFramesToWait = -1;
  _pc++;
  gAnimScriptCallback = WaitAnimFrameCount;
}

/** 0x05 Cmd_waitforvisualfinish (battle_anim.c:454-466).
 *  Block until gAnimVisualTaskCount == 0. */
let _waitVisualFrames = 0;
function Cmd_waitforvisualfinish(): void {
  if (gAnimVisualTaskCount === 0) {
    _pc++;
    sAnimFramesToWait = 0;
    _waitVisualFrames = 0;
  } else if (++_waitVisualFrames > 600) {
    // GENERAL SAFEGUARD (2026-06-11): a RESOLVED visual task that is stuck
    // (polluted args / step that does not converge) froze the script forever
    // (seen: MEGA_PUNCH/CUT/SLAM timeout\@900, visualTaskCount=1). The decomp
    // does not need it (healthy tasks); we do -> we force the end of the wait,
    // the script continues toward end (and the identity purge cleans up).
    console.warn('[battle-anim] waitforvisualfinish > 600 frames (taskCount=' + gAnimVisualTaskCount + ') — forcing continuation (safeguard).');
    gAnimVisualTaskCount = 0;
    // RESTORATION of the battlers (user feedback 2026-06-11: "moves
    // displace MY pokemon"): the movement task killed in mid-flight
    // left the mon displaced/flipped FOREVER. We reset x2/y2/flips/scale.
    _restoreBattlerSprites();
    _pc++;
    sAnimFramesToWait = 0;
    _waitVisualFrames = 0;
  } else {
    sAnimFramesToWait = 1;
  }
}

/** 0x06 Cmd_nop / 0x07 Cmd_nop2 (battle_anim.c:468-474). */
function Cmd_nop(): void { _pc++; }
function Cmd_nop2(): void { _pc++; }

/** 0x08 Cmd_end (battle_anim.c:476-528).
 *  Finalize anim: wait sprites/sounds, free sprite tiles/palettes, reset BGM,
 *  set gAnimScriptActive = FALSE. */
let _endGuardFrames = 0;
function Cmd_end(): void {
  // 1:1 decomp C:482-488: block while tasks remain.
  if (gAnimVisualTaskCount !== 0 || gAnimSoundTaskCount !== 0
   || sMonAnimTaskIdArray[0] !== TASK_NONE || sMonAnimTaskIdArray[1] !== TASK_NONE) {
    // SAFEGUARD (2026-06-11): Endeavor & co finish with `end` WITHOUT
    // waitforvisualfinish — an orphan counter (splat wait-affine) blocked
    // FOREVER here (the safeguard only existed on waitforvisualfinish).
    if (++_endGuardFrames > 600) {
      console.warn(`[battle-anim] Cmd_end > 600 frames (visual=${gAnimVisualTaskCount} sound=${gAnimSoundTaskCount}) — forced (safeguard).`);
      _endGuardFrames = 0;
      gAnimVisualTaskCount = 0;
      gAnimSoundTaskCount = 0;
      sMonAnimTaskIdArray[0] = TASK_NONE;
      sMonAnimTaskIdArray[1] = TASK_NONE;
      _purgeScriptSprites();
      // falls through to the rest of the end (frees + inactive)
    } else {
      sSoundAnimFramesToWait = 0;
      sAnimFramesToWait = 1;
      return;
    }
  }
  _endGuardFrames = 0;

  // 1:1 decomp C:491-503: wait for SE finish, halt after 90 frames.
  if (IsSEPlaying()) {
    if (++sSoundAnimFramesToWait <= 90) {
      sAnimFramesToWait = 1;
      return;
    } else {
      m4aMPlayStop_SE();
    }
  }
  sSoundAnimFramesToWait = 0;

  // 1:1 decomp C:508-516: free remaining sprite tiles/palettes (C0: the
  // Free by REAL tag now — VRAM is freed at EVERY end of anim).
  for (let i = 0; i < ANIM_SPRITE_INDEX_COUNT; i++) {
    if (sAnimSpriteIndexArray[i] !== 0xFFFF) {
      FreeSpriteTilesByTag(10000 + sAnimSpriteIndexArray[i]);
      FreeSpritePaletteByTag(10000 + sAnimSpriteIndexArray[i]);
      sAnimSpriteIndexArray[i] = 0xFFFF;
      _markLiveSpriteTiles(); // re-mark the occupied ones after the free (VRAM shards)
    }
  }

  // 1:1 decomp C:520-526: restore BGM + InitPrioritiesForVisibleBattlers +
  // UpdateOamPriorityInAllHealthboxes. Mark inactive.
  m4aMPlayVolumeControl_BGM(256);
  gAnimScriptActive = false;
  _restoreAnimPalettes();
  // THE PURGE on the NORMAL end path (the hole for the leftovers: it was
  // only wired to the safeguards — the star/fang sprites stuck in wait-affine
  // survived Cmd_end, user feedback 2026-06-11).
  _purgeScriptSprites();
}

/** 0x09 Cmd_playse (battle_anim.c:530-535). */
function Cmd_playse(): void {
  _pc++;
  const songId = read16(_pc);
  void import('../harness/runtime/decomp-globals').then(({ PlaySE }) => PlaySE(songId));
  _pc += 2;
}

/** 0x0A Cmd_monbg (battle_anim.c:591-647).
 *  Move designated battler to BG1/BG2 for anim BG effects. */
function Cmd_monbg(): void {
  _pc++;
  const animBattler = read8(_pc);
  // Bit ANIM_TARGET set → use target, else attacker.
  let battler = (animBattler & 1) ? gBattleAnimTarget : gBattleAnimAttacker;

  if (IsBattlerSpriteVisible(battler)) {
    const position = GetBattlerPosition(battler);
    const toBG_2 = !(position === B_POSITION_OPPONENT_LEFT || position === B_POSITION_PLAYER_RIGHT || IsContest());
    MoveBattlerSpriteToBG(battler, toBG_2, false);
    const taskId = CreateTask(Task_InitUpdateMonBg, 10);
    gAnimVisualTaskCount++;
    if (taskId !== TASK_NONE) {
      _gTasks(taskId).data[0] = battler;  // tBattlerId
      _gTasks(taskId).data[1] = toBG_2 ? 1 : 0;  // tInBg2
      _gTasks(taskId).data[2] = 1;  // tActive
      _gTasks(taskId).data[3] = 0;  // tIsPartner
    }
  }

  // Move partner too.
  battler ^= BIT_FLANK;
  if (IsBattlerSpriteVisible(battler)) {
    const position = GetBattlerPosition(battler);
    const toBG_2 = !(position === B_POSITION_OPPONENT_LEFT || position === B_POSITION_PLAYER_RIGHT || IsContest());
    MoveBattlerSpriteToBG(battler, toBG_2, false);
    const taskId = CreateTask(Task_InitUpdateMonBg, 10);
    gAnimVisualTaskCount++;
    if (taskId !== TASK_NONE) {
      _gTasks(taskId).data[0] = battler;
      _gTasks(taskId).data[1] = toBG_2 ? 1 : 0;
      _gTasks(taskId).data[2] = 1;
      _gTasks(taskId).data[3] = 1;  // isPartner
    }
  }

  _pc++;
  sAnimFramesToWait = 1;
  gAnimScriptCallback = WaitAnimFrameCount;
}

/** Task_InitUpdateMonBg + Task_UpdateMonBg: track sprite movement + sync BG offset. */
const _sMonAnimTaskIdArray: number[] = [TASK_NONE, TASK_NONE]; // 1:1 sMonAnimTaskIdArray
function _monSpriteOf(battler: number): { x: number; y: number; x2: number; y2: number; invisible?: boolean } | undefined {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
  const sid = co?.getBattlerMonSpriteId?.(battler);
  return sid !== undefined && sid !== 0xFF ? getRuntime()?.gSprites[sid] as never : undefined;
}
/** 1:1 battle_anim.c Task_InitUpdateMonBg: hides the SPRITE (only the BG copy
 *  shows) + launches Task_UpdateMonBg, which RE-ALIGNS the BG scroll to the position
 *  of the sprite EVERY FRAME — without it, the copy stays FIXED during the shakes
 *  (ShakeMon2 of Water Gun & co) and a DOUBLE of the mon appears at ±1px
 *  (user bug 2026-06-11: "a wailord hidden under wailord during the hit"). */
function Task_InitUpdateMonBg(taskId: number): void {
  const t = _gTasks(taskId);
  const battler = t.data[0];      // tBattlerId
  const inBg2 = t.data[1] !== 0;  // tInBg2
  const active = t.data[2] !== 0; // tActive
  const isPartner = t.data[3];    // tIsPartner
  const sprite = _monSpriteOf(battler);
  if (sprite) sprite.invisible = true;
  if (!active || !sprite) { DestroyAnimVisualTask(taskId); return; }
  const updateTaskId = CreateTask(Task_UpdateMonBg, 10);
  if (updateTaskId !== TASK_NONE) {
    const u = _gTasks(updateTaskId);
    const g = globalThis as Record<string, unknown>;
    u.data[0] = battler;                          // t2_BattlerId
    u.data[1] = inBg2 ? 1 : 0;                    // t2_InBg2
    u.data[2] = sprite.x + sprite.x2;             // t2_SpriteX
    u.data[3] = sprite.y + sprite.y2;             // t2_SpriteY
    u.data[4] = (inBg2 ? (g.gBattle_BG2_X as number) : (g.gBattle_BG1_X as number)) ?? 0; // t2_BgX
    u.data[5] = (inBg2 ? (g.gBattle_BG2_Y as number) : (g.gBattle_BG1_Y as number)) ?? 0; // t2_BgY
    _sMonAnimTaskIdArray[isPartner] = updateTaskId;
  }
  DestroyAnimVisualTask(taskId);
}
/** 1:1 battle_anim.c:813 Task_UpdateMonBg: the BG copy FOLLOWS the sprite. */
function Task_UpdateMonBg(taskId: number): void {
  const t = _gTasks(taskId);
  const battler = t.data[0];
  const inBg2 = t.data[1] !== 0;
  const sprite = _monSpriteOf(battler);
  if (!sprite) return;
  const dx = t.data[2] - (sprite.x + sprite.x2);
  const dy = t.data[3] - (sprite.y + sprite.y2);
  const g = globalThis as Record<string, unknown>;
  if (!inBg2) {
    g.gBattle_BG1_X = (dx + t.data[4]) & 0xFFFF;
    g.gBattle_BG1_Y = (dy + t.data[5]) & 0xFFFF;
  } else {
    g.gBattle_BG2_X = (dx + t.data[4]) & 0xFFFF;
    g.gBattle_BG2_Y = (dy + t.data[5]) & 0xFFFF;
  }
  // 1:1: OBJ -> BG palette re-copied every frame (follows the blends)
  const pf = (getRuntime() as unknown as { gPlttBufferFaded?: { get?: (i: number) => number; set?: (i: number, v: number) => void } } | null)?.gPlttBufferFaded;
  if (pf?.get && pf.set) {
    const palId = inBg2 ? 9 : 8;
    for (let k = 0; k < 16; k++) pf.set(palId * 16 + k, pf.get(256 + battler * 16 + k));
  }
}

/** 0x0B Cmd_clearmonbg (battle_anim.c:852-883).
 *  Restore battler sprite from BG, destroy update task. */
function Cmd_clearmonbg(): void {
  _pc++;
  let animBattlerId = read8(_pc);
  if (animBattlerId === ANIM_ATTACKER) animBattlerId = ANIM_ATK_PARTNER;
  else if (animBattlerId === ANIM_TARGET) animBattlerId = ANIM_DEF_PARTNER;
  const battler = (animBattlerId === ANIM_ATTACKER || animBattlerId === ANIM_ATK_PARTNER) ? gBattleAnimAttacker : gBattleAnimTarget;
  // 1:1 Task_ClearMonBg: re-show the sprites hidden by monbg, empty the anim BG + scroll.
  {
    const rt = getRuntime();
    // 1:1 decomp Cmd_clearmonbg (battle_anim.c:871-874): restores the sprite of `battler` AND,
    // in doubles, the PARTNER's — Cmd_monbg (:625-642) hides BOTH mons of the side (each
    // via MoveBattlerSpriteToBG + Task_InitUpdateMonBg which sets _sMonAnimTaskIdArray[0]/[1]).
    // The port only restored `battler` → the partner (e.g. TREECKO when CHANSEY attacks in
    // doubles) stayed INVISIBLE (user bug 2026-07-13, confirmed by probe: battler 0 invisible=true).
    if (_sMonAnimTaskIdArray[0] !== TASK_NONE) { const s = _monSpriteOf(battler); if (s) s.invisible = false; }
    if (animBattlerId > 1 && _sMonAnimTaskIdArray[1] !== TASK_NONE) { const s = _monSpriteOf(BATTLE_PARTNER(battler)); if (s) s.invisible = false; }
    // 1:1 Task_ClearMonBg: destroy the active Task_UpdateMonBg tasks (otherwise they
    // keep overwriting the BG scroll after the dismantling)
    for (let i = 0; i < 2; i++) {
      if (_sMonAnimTaskIdArray[i] !== TASK_NONE) {
        rt?.DestroyTask?.(_sMonAnimTaskIdArray[i]);
        _sMonAnimTaskIdArray[i] = TASK_NONE;
      }
    }
    const gba = (rt as unknown as { gba?: { bg: (i: number) => { tilemap: Uint16Array; config: { visible: boolean } } } } | null)?.gba;
    const g = globalThis as Record<string, unknown>;
    for (const bgId of [1, 2]) {
      // ONLY touch the BGs really active via monbg (blindly touching BG2
      // corrupted the menu area — zero tilemap + garbage tile 0,
      // the "sawtooth" of the screenshot 2026-06-11).
      if (!_monbgActive[bgId]) continue;
      const bg = gba?.bg(bgId);
      if (bg) { bg.tilemap.fill(0); bg.config.visible = false; }
      _monbgActive[bgId] = false;
      if (bgId === 1) { g.gBattle_BG1_X = 0; g.gBattle_BG1_Y = 0; }
      else { g.gBattle_BG2_X = 0; g.gBattle_BG2_Y = 0; }
    }
  }
  _pc++;
}

/** 0x0C Cmd_setalpha (battle_anim.c:1015-1024). */
function Cmd_setalpha(): void {
  _pc++;
  const half1 = read8(_pc); _pc++;
  const half2 = read8(_pc) << 8; _pc++;
  const rt = getRuntime();
  if (rt) {
    rt.SetGpuReg(0x50, 0x40 | 0x3F00);  // BLDCNT = EFFECT_BLEND | TGT2_ALL
    rt.SetGpuReg(0x52, half1 | half2);  // BLDALPHA
  }
}

/** 0x0D Cmd_blendoff (battle_anim.c:1036-1041). */
function Cmd_blendoff(): void {
  _pc++;
  const rt = getRuntime();
  if (rt) {
    rt.SetGpuReg(0x50, 0);  // BLDCNT
    rt.SetGpuReg(0x52, 0);  // BLDALPHA
  }
}

/** 0x0E Cmd_call (battle_anim.c:1043-1048). */
function Cmd_call(): void {
  _pc++;
  _retAddr = _pc + 4;
  _pc = readPtr(_pc);
}

/** 0x0F Cmd_return (battle_anim.c:1050-1053). */
function Cmd_return(): void {
  _pc = _retAddr;
}

/** 0x10 Cmd_setarg (battle_anim.c:1055-1071). */
function Cmd_setarg(): void {
  const addr = _pc;
  _pc++;
  const argId = read8(_pc);
  _pc++;
  const value = read16(_pc) << 16 >> 16;
  _pc = addr + 4;
  gBattleAnimArgs[argId] = value;
}

/** 0x11 Cmd_choosetwoturnanim (battle_anim.c:1073-1079).
 *  Two-turn moves (= SOLAR_BEAM/RAZOR_WIND/etc.): turn 0 = charge anim, turn 1 = attack anim. */
function Cmd_choosetwoturnanim(): void {
  _pc++;
  if (gAnimMoveTurn & 1) _pc += 4;
  _pc = readPtr(_pc);
}

/** 0x12 Cmd_jumpifmoveturn (battle_anim.c:1081-1092). */
function Cmd_jumpifmoveturn(): void {
  _pc++;
  const toCheck = read8(_pc);
  _pc++;
  if (toCheck === gAnimMoveTurn) _pc = readPtr(_pc);
  else _pc += 4;
}

/** 0x13 Cmd_goto (battle_anim.c:1094-1098). */
function Cmd_goto(): void {
  _pc++;
  _pc = readPtr(_pc);
}

/** 0x14 Cmd_fadetobg (battle_anim.c:1113-1124). */
function Cmd_fadetobg(): void {
  _pc++;
  const backgroundId = read8(_pc) << 24 >> 24;  // s8 for -1 sentinel
  _pc++;
  const taskId = CreateTask(Task_FadeToBg, 5);
  if (taskId !== TASK_NONE) _gTasks(taskId).data[0] = backgroundId;
  sAnimBackgroundFadeState = 1;
}

/** 0x15 Cmd_restorebg (battle_anim.c:1217-1225). */
function Cmd_restorebg(): void {
  _pc++;
  const taskId = CreateTask(Task_FadeToBg, 5);
  if (taskId !== TASK_NONE) _gTasks(taskId).data[0] = -1;  // sentinel for "default BG"
  sAnimBackgroundFadeState = 1;
}

/** 0x16 Cmd_waitbgfadeout (battle_anim.c:1230-1241). */
function Cmd_waitbgfadeout(): void {
  if (sAnimBackgroundFadeState === 2) {
    _pc++;
    sAnimFramesToWait = 0;
  } else {
    sAnimFramesToWait = 1;
  }
}

/** 0x17 Cmd_waitbgfadein (battle_anim.c:1243-1254). */
function Cmd_waitbgfadein(): void {
  if (sAnimBackgroundFadeState === 0) {
    _pc++;
    sAnimFramesToWait = 0;
  } else {
    sAnimFramesToWait = 1;
  }
}

/** 0x18 Cmd_changebg (battle_anim.c:1256-1261). */
function Cmd_changebg(): void {
  _pc++;
  LoadMoveBg(read8(_pc));
  _pc++;
}

/** 0x19 Cmd_playsewithpan (battle_anim.c:1348-1358). */
function Cmd_playsewithpan(): void {
  _pc++;
  const songId = read16(_pc);
  const pan = read8(_pc + 2) << 24 >> 24;  // s8
  PlaySE12WithPanning(songId, BattleAnimAdjustPanning(pan));
  _pc += 3;
}

/** 0x1A Cmd_setpan (battle_anim.c:1360-1368). */
function Cmd_setpan(): void {
  _pc++;
  const pan = read8(_pc) << 24 >> 24;
  SE12PanpotControl(BattleAnimAdjustPanning(pan));
  _pc++;
}

/** 0x1B Cmd_panse (battle_anim.c:1377-1406). */
function Cmd_panse(): void {
  _pc++;
  const songNum = read16(_pc);
  const currentPanArg = read8(_pc + 2) << 24 >> 24;
  const targetPanArg = read8(_pc + 3) << 24 >> 24;
  const incrementPanArg = read8(_pc + 4) << 24 >> 24;
  const framesToWait = read8(_pc + 5);

  const currentPan = BattleAnimAdjustPanning(currentPanArg);
  const targetPan = BattleAnimAdjustPanning(targetPanArg);
  const incrementPan = CalculatePanIncrement(currentPan, targetPan, incrementPanArg);

  const taskId = CreateTask(Task_PanFromInitialToTarget, 1);
  if (taskId !== TASK_NONE) {
    const d = _gTasks(taskId).data;
    d[0] = currentPan; d[1] = targetPan; d[2] = incrementPan;
    d[3] = framesToWait; d[4] = currentPan;
  }
  PlaySE12WithPanning(songNum, currentPan);
  gAnimSoundTaskCount++;
  _pc += 6;
}

/** 0x1C Cmd_loopsewithpan (battle_anim.c:1521-1545). */
function Cmd_loopsewithpan(): void {
  _pc++;
  const songId = read16(_pc);
  const panningArg = read8(_pc + 2) << 24 >> 24;
  const framesToWait = read8(_pc + 3);
  const numberOfPlays = read8(_pc + 4);
  const panning = BattleAnimAdjustPanning(panningArg);
  const taskId = CreateTask(Task_LoopAndPlaySE, 1);
  if (taskId !== TASK_NONE) {
    const d = _gTasks(taskId).data;
    d[0] = songId; d[1] = panning; d[2] = framesToWait;
    d[3] = numberOfPlays; d[8] = framesToWait;
    // Decomp calls the task func immediately to trigger the first play.
    Task_LoopAndPlaySE(taskId);
  }
  gAnimSoundTaskCount++;
  _pc += 5;
}

/** 0x1D Cmd_waitplaysewithpan (battle_anim.c:1578-1598). */
function Cmd_waitplaysewithpan(): void {
  _pc++;
  const songId = read16(_pc);
  const panningArg = read8(_pc + 2) << 24 >> 24;
  const framesToWait = read8(_pc + 3);
  const panning = BattleAnimAdjustPanning(panningArg);
  const taskId = CreateTask(Task_WaitAndPlaySE, 1);
  if (taskId !== TASK_NONE) {
    const d = _gTasks(taskId).data;
    d[0] = songId; d[1] = panning; d[2] = framesToWait;
  }
  gAnimSoundTaskCount++;
  _pc += 4;
}

/** 0x1E Cmd_setbldcnt (battle_anim.c:1026-1034). */
function Cmd_setbldcnt(): void {
  _pc++;
  const half1 = read8(_pc); _pc++;
  const half2 = read8(_pc) << 8; _pc++;
  const rt = getRuntime();
  if (rt) rt.SetGpuReg(0x50, half1 | half2);
}

/** 0x1F Cmd_createsoundtask (battle_anim.c:1614-1633). */
function Cmd_createsoundtask(): void {
  _pc++;
  const funcPtr = read32(_pc);
  _pc += 4;
  const numArgs = read8(_pc);
  _pc++;
  for (let i = 0; i < numArgs; i++) {
    gBattleAnimArgs[i] = read16(_pc) << 16 >> 16;
    _pc += 2;
  }
  // 1:1 battle_anim.c:1616-1633 via the registry (same pattern as
  // Cmd_createvisualtask — fix 2026-06-11: the increment WITHOUT a task was THE
  // blocker of the 15 red moves of the sweep, the counter never came back down).
  const fnName = animSymbolName(funcPtr);
  const fn = fnName ? lookupAnimTask(fnName) : undefined;
  if (fn) {
    const rt = getRuntime();
    if (rt) {
      const tid = rt.CreateTask(fn as never, 1);
      // 1:1: IMMEDIATE call (args fresh — cf. Cmd_createvisualtask).
      gAnimSoundTaskCount++; // ++ BEFORE the call (see visualtask: the u8 wrap of the C)
      const tobj = rt.gTasks?.[tid];
      if (tobj) (fn as (t: unknown) => void)(tobj);
    }
    return;
  }
  // Not registered: NO increment (clean skip, registry debt).
  _warnOnceDebt('createsoundtask:' + (fnName ?? ('0x' + (funcPtr >>> 0).toString(16))));
}

/** 0x20 Cmd_waitsound (battle_anim.c:1635-1661). */
function Cmd_waitsound(): void {
  if (gAnimSoundTaskCount !== 0) {
    sSoundAnimFramesToWait = 0;
    sAnimFramesToWait = 1;
  } else if (IsSEPlaying()) {
    if (++sSoundAnimFramesToWait > 90) {
      m4aMPlayStop_SE();
      sSoundAnimFramesToWait = 0;
    } else {
      sAnimFramesToWait = 1;
    }
  } else {
    sSoundAnimFramesToWait = 0;
    _pc++;
    sAnimFramesToWait = 0;
  }
}

/** 0x21 Cmd_jumpargeq (battle_anim.c:1663-1676). */
function Cmd_jumpargeq(): void {
  _pc++;
  const argId = read8(_pc);
  const valueToCheck = read16(_pc + 1) << 16 >> 16;
  if (valueToCheck === gBattleAnimArgs[argId]) _pc = readPtr(_pc + 3);
  else _pc += 7;
}

/** 0x22 Cmd_monbg_static (battle_anim.c:914-958).
 *  Same as Cmd_monbg but without Task_UpdateMonBg (= static positioning). */
function Cmd_monbg_static(): void {
  _pc++;
  let animBattlerId = read8(_pc);
  if (animBattlerId === ANIM_ATTACKER) animBattlerId = ANIM_ATK_PARTNER;
  else if (animBattlerId === ANIM_TARGET) animBattlerId = ANIM_DEF_PARTNER;
  let battler = (animBattlerId === ANIM_ATTACKER || animBattlerId === ANIM_ATK_PARTNER) ? gBattleAnimAttacker : gBattleAnimTarget;
  if (IsBattlerSpriteVisible(battler)) {
    const position = GetBattlerPosition(battler);
    const toBG_2 = !(position === B_POSITION_OPPONENT_LEFT || position === B_POSITION_PLAYER_RIGHT || IsContest());
    MoveBattlerSpriteToBG(battler, toBG_2, false);
  }
  battler ^= BIT_FLANK;
  if (animBattlerId > 1 && IsBattlerSpriteVisible(battler)) {
    const position = GetBattlerPosition(battler);
    const toBG_2 = !(position === B_POSITION_OPPONENT_LEFT || position === B_POSITION_PLAYER_RIGHT || IsContest());
    MoveBattlerSpriteToBG(battler, toBG_2, false);
  }
  _pc++;
}

/** 0x23 Cmd_clearmonbg_static (battle_anim.c:960-991). */
function Cmd_clearmonbg_static(): void {
  _pc++;
  let animBattlerId = read8(_pc);
  if (animBattlerId === ANIM_ATTACKER) animBattlerId = ANIM_ATK_PARTNER;
  else if (animBattlerId === ANIM_TARGET) animBattlerId = ANIM_DEF_PARTNER;
  const battler = (animBattlerId === ANIM_ATTACKER || animBattlerId === ANIM_ATK_PARTNER) ? gBattleAnimAttacker : gBattleAnimTarget;
  // 1:1 Task_ClearMonBgStatic (battle_anim.c:885-906, net single): re-show
  // the sprite + ResetBattleAnimBg (empty tilemap + BG hidden + scroll 0). It WAS
  // a STUB → the monbg_static copy of Dig stayed displayed at (40,0) after the
  // clear (the floating "Treecko head", BG2 probes 2026-06-12).
  {
    const rt = getRuntime();
    // 1:1 decomp Cmd_clearmonbg_static (battle_anim.c:979-982): restores the sprite of `battler`
    // AND, in doubles, the PARTNER's (Cmd_monbg_static hides both) — the port only restored
    // `battler` (same bug as Cmd_clearmonbg, cf. d53dd8377). IsBattlerSpriteVisible guard as in
    // the decomp (stub-true on the port side → always restores; enough to stop losing the partner).
    if (IsBattlerSpriteVisible(battler)) { const s = _monSpriteOf(battler); if (s) s.invisible = false; }
    if (animBattlerId > 1 && IsBattlerSpriteVisible(BATTLE_PARTNER(battler))) { const s = _monSpriteOf(BATTLE_PARTNER(battler)); if (s) s.invisible = false; }
    const gba = (rt as unknown as { gba?: { bg: (i: number) => { tilemap: Uint16Array; config: { visible: boolean } } } } | null)?.gba;
    const g = globalThis as Record<string, unknown>;
    for (const bgId of [1, 2]) {
      if (!_monbgActive[bgId]) continue;
      const bg = gba?.bg(bgId);
      if (bg) { bg.tilemap.fill(0); bg.config.visible = false; }
      _monbgActive[bgId] = false;
      if (bgId === 1) { g.gBattle_BG1_X = 0; g.gBattle_BG1_Y = 0; }
      else { g.gBattle_BG2_X = 0; g.gBattle_BG2_Y = 0; }
    }
  }
  _pc++;
}

/** 0x24 Cmd_jumpifcontest (battle_anim.c:1678-1685). */
function Cmd_jumpifcontest(): void {
  _pc++;
  if (IsContest()) _pc = readPtr(_pc);
  else _pc += 4;
}

/** 0x25 Cmd_fadetobgfromset (battle_anim.c:1126-1146). */
function Cmd_fadetobgfromset(): void {
  _pc++;
  const bg1 = read8(_pc);
  const bg2 = read8(_pc + 1);
  const bg3 = read8(_pc + 2);
  _pc += 3;
  const taskId = CreateTask(Task_FadeToBg, 5);
  if (taskId !== TASK_NONE) {
    if (IsContest()) _gTasks(taskId).data[0] = bg3;
    else if (GetBattlerSide(gBattleAnimTarget) === B_SIDE_PLAYER) _gTasks(taskId).data[0] = bg2;
    else _gTasks(taskId).data[0] = bg1;
  }
  sAnimBackgroundFadeState = 1;
}

/** 0x26 Cmd_panse_adjustnone (battle_anim.c:1450-1475).
 *  Pan SE without panning adjustment (= raw values passed). */
function Cmd_panse_adjustnone(): void {
  _pc++;
  const songId = read16(_pc);
  const currentPan = read8(_pc + 2) << 24 >> 24;
  const targetPan = read8(_pc + 3) << 24 >> 24;
  const incrementPan = read8(_pc + 4) << 24 >> 24;
  const framesToWait = read8(_pc + 5);
  const taskId = CreateTask(Task_PanFromInitialToTarget, 1);
  if (taskId !== TASK_NONE) {
    const d = _gTasks(taskId).data;
    d[0] = currentPan; d[1] = targetPan; d[2] = incrementPan;
    d[3] = framesToWait; d[4] = currentPan;
  }
  PlaySE12WithPanning(songId, currentPan);
  gAnimSoundTaskCount++;
  _pc += 6;
}

/** 0x27 Cmd_panse_adjustall (battle_anim.c:1477-1506).
 *  Pan SE with adjustment2 applied to all pan params. */
function Cmd_panse_adjustall(): void {
  _pc++;
  const songId = read16(_pc);
  const currentPanArg = read8(_pc + 2) << 24 >> 24;
  const targetPanArg = read8(_pc + 3) << 24 >> 24;
  const incrementPanArg = read8(_pc + 4) << 24 >> 24;
  const framesToWait = read8(_pc + 5);
  const currentPan = BattleAnimAdjustPanning2(currentPanArg);
  const targetPan = BattleAnimAdjustPanning2(targetPanArg);
  const incrementPan = BattleAnimAdjustPanning2(incrementPanArg);
  const taskId = CreateTask(Task_PanFromInitialToTarget, 1);
  if (taskId !== TASK_NONE) {
    const d = _gTasks(taskId).data;
    d[0] = currentPan; d[1] = targetPan; d[2] = incrementPan;
    d[3] = framesToWait; d[4] = currentPan;
  }
  PlaySE12WithPanning(songId, currentPan);
  gAnimSoundTaskCount++;
  _pc += 6;
}

/** 0x28 Cmd_splitbgprio (battle_anim.c:1687-1708). */
function Cmd_splitbgprio(): void {
  const wantedBattler = read8(_pc + 1);
  _pc += 2;
  const battler = (wantedBattler !== ANIM_ATTACKER) ? gBattleAnimTarget : gBattleAnimAttacker;
  const position = GetBattlerPosition(battler);
  if (!IsContest() && (position === 0 /* PLAYER_LEFT */ || position === 3 /* OPPONENT_RIGHT */)) {
    _setAnimBgAttribute(1, 'priority', 1);
    _setAnimBgAttribute(2, 'priority', 2);
  }
}

/** 0x29 Cmd_splitbgprio_all (battle_anim.c:1710-1718). */
function Cmd_splitbgprio_all(): void {
  _pc++;
  if (!IsContest()) {
    _setAnimBgAttribute(1, 'priority', 1);
    _setAnimBgAttribute(2, 'priority', 2);
  }
}

/** 0x2A Cmd_splitbgprio_foes (battle_anim.c:1720-1745). */
function Cmd_splitbgprio_foes(): void {
  const wantedBattler = read8(_pc + 1);
  _pc += 2;
  if (GetBattlerSide(gBattleAnimAttacker) !== GetBattlerSide(gBattleAnimTarget)) {
    const battler = (wantedBattler !== ANIM_ATTACKER) ? gBattleAnimTarget : gBattleAnimAttacker;
    const position = GetBattlerPosition(battler);
    if (!IsContest() && (position === 0 || position === 3)) {
      _setAnimBgAttribute(1, 'priority', 1);
      _setAnimBgAttribute(2, 'priority', 2);
    }
  }
}

/** 0x2B Cmd_invisible (battle_anim.c:1747-1756). */
function Cmd_invisible(): void {
  const spriteId = _getAnimBattlerSpriteId(read8(_pc + 1));
  if (spriteId >= 0) {
    const rt = getRuntime();
    if (rt) {
      const s = rt.gSprites[spriteId];
      if (s) s.invisible = true;
    }
  }
  _pc += 2;
}

/** 0x2C Cmd_visible (battle_anim.c:1758-1767). */
function Cmd_visible(): void {
  const spriteId = _getAnimBattlerSpriteId(read8(_pc + 1));
  if (spriteId >= 0) {
    const rt = getRuntime();
    if (rt) {
      const s = rt.gSprites[spriteId];
      if (s) s.invisible = false;
    }
  }
  _pc += 2;
}

/** 0x2D Cmd_teamattack_moveback (battle_anim.c:1770-1805). */
function Cmd_teamattack_moveback(): void {
  const wantedBattler = read8(_pc + 1);
  _pc += 2;
  // Double battle only — cascade deferred.
  void wantedBattler;
}

/** 0x2E Cmd_teamattack_movefwd (battle_anim.c:1807-1834). */
function Cmd_teamattack_movefwd(): void {
  const wantedBattler = read8(_pc + 1);
  _pc += 2;
  void wantedBattler;
}

/** 0x2F Cmd_stopsound (battle_anim.c:1836-1841). */
function Cmd_stopsound(): void {
  m4aMPlayStop_SE();
  _pc++;
}

// ═══════════════════════════════════════════════════════════════════════════
// SPRITE/BG HELPER STUBS (cascade deferred)
// ═══════════════════════════════════════════════════════════════════════════

/** Stub: GetBattlerSpriteSubpriority (battle_anim_mons.c).
 *  Cascade deferred — returns 30 (default subpriority). */
function _getBattlerSpriteSubpriority(_battler: number): number {
  return 30;
}

/** Stub: GetAnimBattlerSpriteId (battle_anim_mons.c).
 *  Returns the spriteId of the battler from gBattlerSpriteIds[]. */
function _getAnimBattlerSpriteId(_animBattlerId: number): number {
  // Cascade deferred — gBattlerSpriteIds[] not fully wired.
  return -1;
}

/** Stub: SetAnimBgAttribute (bg.c). */
function _setAnimBgAttribute(_bg: number, _attr: string, _value: number): void {
  // Deferred — battle anim BG priority manipulation.
}

// ═══════════════════════════════════════════════════════════════════════════
// DISPATCH TABLE (= sScriptCmdTable[48] battle_anim.c:118-168)
// ═══════════════════════════════════════════════════════════════════════════

const sScriptCmdTable: ReadonlyArray<(() => void)> = [
  Cmd_loadspritegfx,        // 0x00
  Cmd_unloadspritegfx,      // 0x01
  Cmd_createsprite,         // 0x02
  Cmd_createvisualtask,     // 0x03
  Cmd_delay,                // 0x04
  Cmd_waitforvisualfinish,  // 0x05
  Cmd_nop,                  // 0x06
  Cmd_nop2,                 // 0x07
  Cmd_end,                  // 0x08
  Cmd_playse,               // 0x09
  Cmd_monbg,                // 0x0A
  Cmd_clearmonbg,           // 0x0B
  Cmd_setalpha,             // 0x0C
  Cmd_blendoff,             // 0x0D
  Cmd_call,                 // 0x0E
  Cmd_return,               // 0x0F
  Cmd_setarg,               // 0x10
  Cmd_choosetwoturnanim,    // 0x11
  Cmd_jumpifmoveturn,       // 0x12
  Cmd_goto,                 // 0x13
  Cmd_fadetobg,             // 0x14
  Cmd_restorebg,            // 0x15
  Cmd_waitbgfadeout,        // 0x16
  Cmd_waitbgfadein,         // 0x17
  Cmd_changebg,             // 0x18
  Cmd_playsewithpan,        // 0x19
  Cmd_setpan,               // 0x1A
  Cmd_panse,                // 0x1B
  Cmd_loopsewithpan,        // 0x1C
  Cmd_waitplaysewithpan,    // 0x1D
  Cmd_setbldcnt,            // 0x1E
  Cmd_createsoundtask,      // 0x1F
  Cmd_waitsound,            // 0x20
  Cmd_jumpargeq,            // 0x21
  Cmd_monbg_static,         // 0x22
  Cmd_clearmonbg_static,    // 0x23
  Cmd_jumpifcontest,        // 0x24
  Cmd_fadetobgfromset,      // 0x25
  Cmd_panse_adjustnone,     // 0x26
  Cmd_panse_adjustall,      // 0x27
  Cmd_splitbgprio,          // 0x28
  Cmd_splitbgprio_all,      // 0x29
  Cmd_splitbgprio_foes,     // 0x2A
  Cmd_invisible,            // 0x2B
  Cmd_visible,              // 0x2C
  Cmd_teamattack_moveback,  // 0x2D
  Cmd_teamattack_movefwd,   // 0x2E
  Cmd_stopsound,            // 0x2F
];

// ═══════════════════════════════════════════════════════════════════════════
// PUBLIC TICK API (= called per frame by battle-flow.ts state ANIM_PLAY)
// ═══════════════════════════════════════════════════════════════════════════

/** Tick the active battle anim script. Call per frame when gAnimScriptActive.
 *  1:1 decomp: main loop calls gAnimScriptCallback() each frame. */
export function TickBattleAnim(): void {
  if (!gAnimScriptActive || !gAnimScriptCallback) return;
  gAnimScriptCallback();
}

/** Public state getters for battle-flow.ts. */
export function IsAnimRunning(): boolean { return gAnimScriptActive; }
export function GetAnimFramesToWait(): number { return sAnimFramesToWait; }
export function GetCurrentPC(): number { return _pc; }
export function GetVisualTaskCount(): number { return gAnimVisualTaskCount; }
export function GetSoundTaskCount(): number { return gAnimSoundTaskCount; }

// Exposed sentinel value (= ANIM_BYTECODE buffer size for external bounds checks).
export const ANIM_BYTECODE_SIZE = ANIM_BYTECODE.length;

/** 1:1 decomp InitAndLaunchSpecialAnimation prologue (battle_gfx_sfx_util.c):
 *  gBattleAnimAttacker = atk; gBattleAnimTarget = def. Updates the `let`
 *  variables AND the globalThis surface (exposed by VALUE, otherwise a snapshot frozen at 0). */
export function SetAnimBattlers(atk: number, def: number): void {
  gBattleAnimAttacker = atk;
  gBattleAnimTarget = def;
  const surf = (globalThis as Record<string, unknown>).__battleAnim as Record<string, unknown> | undefined;
  if (surf) { surf.gBattleAnimAttacker = atk; surf.gBattleAnimTarget = def; }
}

// Devtools exposure: traces the anims (= devtools K7).
(globalThis as Record<string, unknown>).__battleAnim = {
  IsAnimRunning, GetCurrentPC, GetAnimFramesToWait,
  GetVisualTaskCount, GetSoundTaskCount,
  gBattleAnimArgs, gBattleAnimAttacker, gBattleAnimTarget,
  LaunchBattleAnimation, DoMoveAnim, ClearBattleAnimationVars,
  SetAnimBattlers,
};

// ─── Accessors for the STATUS anims (battle_anim_status_effects.ts) ────
// (T3 — PURE additions at the end of the module, zero behaviour change.)
// SNAPSHOT palettes per anim (user rainbow safety net 2026-06-11): Unfaded is an
// alias of Faded in this runtime -> we capture the 512 u16 at LAUNCH and
// restore BG1-3 + OBJ at the end/safeguard (cut blends no longer accumulate).
let _palSnapshot: Uint16Array | null = null;
export function _snapshotAnimPalettes(): void {
  const rt = getRuntime() as unknown as { gPlttBufferFaded?: { subarray?: (a: number, b: number) => Uint16Array } } | null;
  const buf = rt?.gPlttBufferFaded as unknown as Uint16Array | undefined;
  if (buf?.length) _palSnapshot = buf.slice(0, 512);
}
export function _restoreAnimPalettes(): void {
  const rt = getRuntime() as unknown as { gPlttBufferFaded?: Uint16Array } | null;
  const buf = rt?.gPlttBufferFaded;
  if (buf && _palSnapshot) {
    buf.set(_palSnapshot.subarray(16, 64), 16);     // BG 1-3
    buf.set(_palSnapshot.subarray(256, 512), 256);  // OBJ
  }
}

export function setBattleAnimAttackerTarget(attacker: number, target: number): void {
  gBattleAnimAttacker = attacker;
  gBattleAnimTarget = target;
}
export function isAnimScriptActive(): boolean { return gAnimScriptActive; }
/** Tick one frame of the anim script (1:1: `gAnimScriptCallback()`). */
export function tickAnimScript(): void {
  if (gAnimScriptCallback) gAnimScriptCallback();
}

// Lazy surface for the AnimTask mirrors (ESM anti-cycle: battle_anim_mon_movement
// does NOT statically import this module -> pokeball TDZ avoided).
(globalThis as Record<string, unknown>).__battleAnimInterpreter = {
  // devtool waves: the internal state to diagnose an anim soft-lock.
  getDebugState: () => ({ pc: _pc, visualTaskCount: gAnimVisualTaskCount, active: gAnimScriptActive, cbName: (gAnimScriptCallback as { name?: string } | null)?.name ?? null }),
  getArgs: () => gBattleAnimArgs,
  getDisableStruct: () => gAnimDisableStructPtr,
  beginHardwarePaletteFade: (b: number, d: number, y: number, t: number, r: number) => _beginHardwarePaletteFade(b, d, y, t, r),
  paletteFadeActive: () => _paletteFadeActive(),
  // 1:1 "background task" pattern (SetPsychicBackground/FadeScreenToWhite… :
  // gAnimVisualTaskCount-- at init — the task does not block waitforvisualfinish)
  decVisualTaskCount: () => { if (gAnimVisualTaskCount > 0) gAnimVisualTaskCount--; },
  // 1:1 inverse (tasks created BY a task, e.g. WaterSpoutRain → HorizontalShake ×2)
  incVisualTaskCount: () => { gAnimVisualTaskCount = (gAnimVisualTaskCount + 1) & 0xFF; },
  getAttacker: () => gBattleAnimAttacker,
  getTarget: () => gBattleAnimTarget,
  getAnimMoveDmg: () => gAnimMoveDmg,
  getAnimMovePower: () => gAnimMovePower,
  getAnimFriendship: () => gAnimFriendship,
  // 1:1 gAnimMoveTurn (battle_anim.c:108, u8): set by the CONTROLLERS
  // (HandleMoveAnimation, bufA[3]) BEFORE DoMoveAnim; read by
  // Cmd_choosetwoturnanim/jumpifmoveturn + AnimArmThrustHit & co.
  // DEAD WIRE #7 (2026-06-12): the controller wrote __gAnimMoveTurn
  // (globalThis) that NOBODY read, while this module read its
  // local gAnimMoveTurn that NOBODY wrote → Sky Attack always played
  // the "charge" branch.
  getAnimMoveTurn: () => gAnimMoveTurn,
  setAnimMoveTurn: (v: number) => { gAnimMoveTurn = v & 0xFF; },
  // Same dead wire for power/dmg/friendship: the locals (read by
  // AnimTask_IsPowerOver99/Frustration/Return via the getters above)
  // had NO writer — the controllers only set the
  // __gAnimMove* globalThis. 1:1 setters (bufA, cf. HandleMoveAnimation).
  setAnimMovePower: (v: number) => { gAnimMovePower = v & 0xFFFF; },
  setAnimMoveDmg: (v: number) => { gAnimMoveDmg = v | 0; },
  setAnimFriendship: (v: number) => { gAnimFriendship = v & 0xFF; },
  DestroyAnimVisualTask, DestroyAnimSprite, DestroyAnimSoundTask,
  DoMoveAnim, tickAnimScript, isAnimScriptActive, setBattleAnimAttackerTarget,
  // HARD CLEANUP post-timeout (sweep cascades): zero the full anim state.
  forceFinishAnim: () => {
    gAnimVisualTaskCount = 0;
    gAnimSoundTaskCount = 0;
    sMonAnimTaskIdArray[0] = TASK_NONE;
    sMonAnimTaskIdArray[1] = TASK_NONE;
    sAnimFramesToWait = 0;
    sSoundAnimFramesToWait = 0;
    gAnimScriptActive = false;
    _purgeScriptSprites();
    // SAFETY NETS post-cut (user feedback 2026-06-11 "epileptic rainbow" +
    // "Wailord badly placed"): a blend/slide cut mid-way left
    // (a) residual tints accumulated in gPlttBufferFaded,
    // (b) residual x2 on the battlers. Restoring = copying Unfaded->Faded
    // (BG 1-3 + OBJ) + x2=0 on the battlers (y2 = the idle bob, we do not touch it).
    try {
      const rt = getRuntime() as unknown as {
        gPlttBufferUnfaded?: Uint16Array; gPlttBufferFaded?: Uint16Array;
        gSprites?: Array<{ x2: number; inUse?: boolean; callback?: { name?: string } | null } | undefined>;
      } | null;
      _restoreAnimPalettes(); // snapshot from Launch (Unfaded = alias of Faded here)
      if (rt?.gSprites) {
        for (let i = 0; i < MAX_SPRITES; i++) {
          const sp = rt.gSprites[i];
          if (sp === undefined) continue;
          const n = sp.callback?.name ?? '';
          if (sp.inUse && /HealthBox|MonFromBall|CallbackDummy/i.test(n)) sp.x2 = 0;
        }
      }
    } catch { /* best effort */ }
  },
};


// ── from battle-anim-generated-bridge.ts ──────────────────────────────────────────
/**
 * battle-anim-generated-bridge.ts — PHASE 1a roadmap anims 1:1 (2026-06-11).
 *
 * Plugs the GENERATED DATA (battle-anim-sprites.ts: 226 AnimCmd +
 * 185 AffineAnimCmd + 387 SpriteTemplates + 74 OAM, extracted from the decomp
 * by scripts/extract-battle-anim-sprites.mjs — zero copying) into the
 * existing engines:
 *   - the AffineAnims/Tables → sprite-affine-extras registry (BeginAffineAnim
 *     1:1 ticks them).
 *   - lookupGeneratedTemplate(name): builds an AnimSpriteTemplate on the fly
 *     from the generated data: tileTag = ANIM_TAG value (manifest Phase 0bis),
 *     oam = resolved BATTLE_ANIM_OAMS, anims = AnimCmd tables (runtime format),
 *     affineAnims = table name (extras registry), callback = RESOLVED BY NAME
 *     in the registry of ported TS callbacks (the ONLY manual part).
 *
 * The registry (lookupAnimTemplate) falls back to this bridge when the template
 * is not registered manually → the 387 templates become available; those whose
 * callback is not yet ported = warn-once fallback (the wave request list).
 */




// ─── 1) The generated affines → the extras registry (once) ────────────────
let _affinesRegistered = false;
function _ensureAffinesRegistered(): void {
  if (_affinesRegistered) return;
  _affinesRegistered = true;
  for (const [name, anim] of Object.entries(BATTLE_ANIM_AFFINE_ANIMS)) {
    // terminator JUMP:n / LOOP:n → END (net effect) (the extras engine only handles END;
    // the affine jump/loop are rare, soft debt traced by the warning below)
    const term = (anim as { terminator: string }).terminator;
    const a = anim as unknown as { frames: Array<{ xScale: number; yScale: number; rotation: number; duration: number }> };
    registerAffineAnim(name, {
      frames: a.frames,
      terminator: term.startsWith('JUMP') || term.startsWith('LOOP') ? 'END' : term,
    } as never);
  }
  for (const [name, refs] of Object.entries(BATTLE_ANIM_AFFINE_TABLES)) {
    registerAffineAnimTable(name, { affineAnims: refs as readonly string[] } as never);
  }
}

// ─── 2) The tag manifest (Phase 0bis): name ANIM_TAG_X → value ─────────
let _tagValues: Record<string, number> | null = null;
let _tagFetchStarted = false;
function _ensureTagValues(): void {
  if (_tagValues || _tagFetchStarted) return;
  _tagFetchStarted = true;
  void fetch('/decomp/em/battle_anims/anim-gfx-manifest.json')
    .then((r) => r.json())
    .then((j: Record<string, { tagValue: number }>) => {
      _tagValues = {};
      for (const [tag, e] of Object.entries(j)) _tagValues[tag] = e.tagValue;
    })
    .catch((e) => console.warn('[anim-bridge] manifest tags failed', e));
}
_ensureTagValues();

// ─── 3) The CALLBACK registry by C name (the only manual part) ───────
type AnimCallbackFn = (sprite: unknown) => void;
const _callbacks: Map<string, AnimCallbackFn> =
  ((globalThis as Record<string, unknown>).__animCallbackRegistry as Map<string, AnimCallbackFn>) ?? new Map();
(globalThis as Record<string, unknown>).__animCallbackRegistry = _callbacks;

/** Registers ported TS callbacks under their exact C name (AnimXxx). */
export function registerAnimCallbacks(map: Record<string, AnimCallbackFn>): void {
  for (const [k, v] of Object.entries(map)) _callbacks.set(k, v);
}

const _warned = new Set<string>();

// ─── 4) lookupGeneratedTemplate ──────────────────────────────────────────────
export function lookupGeneratedTemplate(name: string): AnimSpriteTemplate | undefined {
  return _resolveGeneratedTemplate(name, true);
}
/** TAGS-ONLY variant (wave F73): returns the data of the generated template
 *  WITHOUT requiring its C callback to be ported/registered. For the C-only spawns
 *  of the AnimTasks (Hail, Eruption, RainDrop…): the site sets its own
 *  local 1:1 callback and only needs tileTag/oam/anims. The
 *  createsprite path (lookupGeneratedTemplate) still requires the callback. */
export function lookupGeneratedTemplateTags(name: string): AnimSpriteTemplate | undefined {
  return _resolveGeneratedTemplate(name, false);
}
function _resolveGeneratedTemplate(name: string, requireCallback: boolean): AnimSpriteTemplate | undefined {
  const g = (BATTLE_ANIM_TEMPLATES as Record<string, {
    tileTag: string | null; paletteTag: string | null; oam: string | null;
    anims: string | null; affineAnims: string | null; callback: string | null;
  }>)[name];
  if (!g) return undefined;
  _ensureAffinesRegistered();
  // tileTag: ANIM_TAG_X → value (manifest); 0 if controller template (tag 0/NULL)
  let tileTag = 0;
  if (g.tileTag && g.tileTag.startsWith('ANIM_TAG_')) {
    const v = _tagValues?.[g.tileTag];
    if (v === undefined) {
      if (!_warned.has(name)) { _warned.add(name); console.warn(`[anim-bridge] ${name}: tag ${g.tileTag} unknown to the manifest`); }
      return undefined;
    }
    tileTag = v;
  }
  // callback by name (the wave request list if missing)
  const cb = g.callback ? _callbacks.get(g.callback) : undefined;
  if (!cb && requireCallback) {
    if (g.callback && !_warned.has(name)) {
      _warned.add(name);
      console.warn(`[anim-bridge] ${name}: callback ${g.callback} not ported (wave to come) — fallback.`);
    }
    return undefined;
  }
  // OAM resolved — objMode 1:1 (OBJMODE AUDIT 2026-06-12: the string
  // "ST_OAM_OBJ_BLEND/WINDOW" was extracted but thrown away → opaque anims).
  const oam = g.oam ? (BATTLE_ANIM_OAMS as Record<string, { shape: number | null; size: number | null; objMode?: string; affineMode?: string }>)[g.oam] : undefined;
  const objMode = oam?.objMode === 'ST_OAM_OBJ_BLEND' ? 1 : oam?.objMode === 'ST_OAM_OBJ_WINDOW' ? 2 : 0;
  // BATCH 1: affineMode 1:1 (ST_OAM_AFFINE_OFF/NORMAL/DOUBLE → 0/1/3). The string
  // was extracted (BATTLE_ANIM_OAMS) but THROWN AWAY → the ~46 templates
  // AFFINE_DOUBLE were born in a SIMPLE box = CLIPPED rotozoomed sprite (Acid
  // "purple square", etc.). Passed to CreateSprite via sysTpl.oam (the OAM is born in the
  // right mode: matrix allocated + CalcCenterToCornerVec doubled for DOUBLE) and
  // honoured by the affine block of the interpreter. Compositor: reads sprite.affineMode.
  const affineMode = oam?.affineMode === 'ST_OAM_AFFINE_DOUBLE' ? 3 : oam?.affineMode === 'ST_OAM_AFFINE_NORMAL' ? 1 : 0;
  // anims: the ref table → the AnimCmd tables (runtime format already)
  let anims: ReadonlyArray<ReadonlyArray<unknown>> | undefined;
  if (g.anims && g.anims !== 'gDummySpriteAnimTable') {
    let refs = (BATTLE_ANIM_ANIM_TABLES as Record<string, readonly string[]>)[g.anims];
    // BATCH 3: anims `&sAnims_Table[N]` (C `.anims = &table[N]` = pointer to the N-th
    // element → table that STARTS at index N). 8 moves use it (STOMP,
    // ROLLING/LOW_KICK, ACID droplet, SLUDGE_BOMB, CROSS_CHOP, TWISTER,
    // WEATHER_BALL). Without it `refs` stayed undefined → sprite frozen on anim 0.
    if (!refs) {
      const m = g.anims.match(/^&(\w+)\[(\d+)\]$/);
      const base = m ? (BATTLE_ANIM_ANIM_TABLES as Record<string, readonly string[]>)[m[1]] : undefined;
      if (m && base) refs = base.slice(Number(m[2]));
    }
    if (refs) {
      anims = refs
        .map((r) => (BATTLE_ANIM_ANIMS as Record<string, ReadonlyArray<unknown>>)[r])
        .filter((a): a is ReadonlyArray<unknown> => !!a);
    }
  }
  const tpl: AnimSpriteTemplate = {
    name,
    tileTag,
    paletteTag: tileTag,
    callback: (cb ?? null) as never,
    oam: oam && oam.shape !== null && oam.size !== null
      ? { shape: oam.shape as 0 | 1 | 2, size: oam.size as 0 | 1 | 2 | 3, objMode: objMode as 0 | 1 | 2, affineMode: affineMode as 0 | 1 | 3 }
      : { shape: 0, size: 2 },
    ...(anims && anims.length ? { anims } : {}),
    ...(g.affineAnims && g.affineAnims !== 'gDummySpriteAffineAnimTable' ? { affineAnims: g.affineAnims } : {}),
  };
  return tpl;
}

// Anti-cycle surface: the registry resolves the generated data via globalThis.
(globalThis as Record<string, unknown>).__animGeneratedBridge = { lookupGeneratedTemplate, lookupGeneratedTemplateTags };
