/**
 * battle_anim_sound_tasks.ts — PARTIAL mirror of `src/battle_anim_sound_tasks.c`
 * (pokeemeraude decomp), goal T4 2026-06-11: the GROWL SoundTasks.
 *
 * Ported (net-effect — sensitive CRY infra, __playCry pattern validated):
 *   - SoundTask_PlayDoubleCry: the battler's cry (args[0]=ANIM_ATTACKER/TARGET,
 *     args[1]=DOUBLE_CRY_GROWL) x2 (the 2nd is ~+20 frames later) then destroy.
 *   - SoundTask_WaitForCry: ~30 frames (net: IsCryFinished) then destroy.
 */
import { registerAnimTasks } from './engine/battle/battle-anim-registry';
import { isStatusAnimActive } from './engine/battle/battle-sprites-data';

type AnimTask = { taskId: number; data: number[]; func?: (t: AnimTask) => void };

function _itf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _playCryOf(battler: number): void {
  const bs = (globalThis as Record<string, unknown>).__battleState as { gBattleMons?: Array<{ species?: number }> } | undefined;
  const species = bs?.gBattleMons?.[battler]?.species;
  const playCry = (globalThis as Record<string, unknown>).__playCry as ((sp: number, pan?: number) => void) | undefined;
  if (species && playCry) playCry(species);
}

function SoundTask_PlayDoubleCry(task: AnimTask): void {
  const args = _itf().getArgs?.() ?? [0, 0];
  const battler = args[0] === 1 ? (_itf().getTarget?.() ?? 1) : (_itf().getAttacker?.() ?? 0);
  task.data[0] = battler;
  task.data[7] = 0;
  _playCryOf(battler);
  task.func = SoundTask_PlayDoubleCry_Step;
}
/** 1:1 `SoundTask_PlayDoubleCry_Step` (battle_anim_sound_tasks.c:239) — net-effect
 *  cry infra (2nd cry at +20 frames, destroy at 24; the C's IsCryFinished wait
 *  is replaced by the fixed timing, __playCry convention validated). */
function SoundTask_PlayDoubleCry_Step(task: AnimTask): void {
  task.data[7]++;
  if (task.data[7] === 20) _playCryOf(task.data[0]);
  if (task.data[7] >= 24) _itf().DestroyAnimVisualTask?.(task.taskId);
}

function SoundTask_WaitForCry(task: AnimTask): void {
  task.data[7] = (task.data[7] ?? 0) + 1;
  if (task.data[7] >= 30) _itf().DestroyAnimVisualTask?.(task.taskId);
}

/** 1:1 net `SoundTask_PlayCryHighPitch`: the battler's cry (high pitch = soft debt
 *  of cry infra) then immediate destroy (one-shot). */
function SoundTask_PlayCryHighPitch(task: AnimTask): void {
  const args = _itf().getArgs?.() ?? [0];
  const battler = args[0] === 1 ? (_itf().getTarget?.() ?? 1) : (_itf().getAttacker?.() ?? 0);
  _playCryOf(battler);
  _itf().DestroyAnimVisualTask?.(task.taskId);
}

/** 1:1 `SoundTask_PlaySE1WithPanning` / `_PlaySE2WithPanning` (battle_anim_sound_tasks.c.c):
 *  one-shot SE with panning (panning = soft debt of the mono SE infra) — 47 uses. */
function SoundTask_PlaySE1WithPanning(task: AnimTask): void {
  const args = _itf().getArgs?.() ?? [0, 0];
  const playSE = (globalThis as Record<string, unknown>).__PlaySE as ((id: number) => void) | undefined;
  if (args[0]) playSE?.(args[0] | 0);
  _itf().DestroyAnimVisualTask?.(task.taskId);
}
function SoundTask_PlaySE2WithPanning(task: AnimTask): void {
  SoundTask_PlaySE1WithPanning(task);
}

registerAnimTasks({
  SoundTask_PlayDoubleCry: SoundTask_PlayDoubleCry as never,
  SoundTask_WaitForCry: SoundTask_WaitForCry as never,
  SoundTask_PlayCryHighPitch: SoundTask_PlayCryHighPitch as never,
  SoundTask_PlaySE1WithPanning: SoundTask_PlaySE1WithPanning as never,
  SoundTask_PlaySE2WithPanning: SoundTask_PlaySE2WithPanning as never,
});

// ═════════════════════════════════════════════════════════════════════════════
// STRICT MIRROR (goal 2026-06-11) — EXACT bodies of battle_anim_sound_tasks.c:
// SoundTask_LoopSEAdjustPanning (:78) + SoundTask_AdjustPanningVar (:370).
// Pan helpers 1:1 transcribed locally (battle_anim.c:1263-1346) as privates _
// (not in battle_anim_mons, not exposed by the __battleAnimInterpreter surface).
// ═════════════════════════════════════════════════════════════════════════════

/** 1:1 SOUND_PAN_ATTACKER / SOUND_PAN_TARGET (constants/battle_anim.h:324-325). */
const _SOUND_PAN_ATTACKER = -64;
const _SOUND_PAN_TARGET = 63;

/** Extended interpreter surface — `DestroyAnimSoundTask` optional (not yet
 *  exposed by `__battleAnimInterpreter`; see the note in the register block at the bottom). */
function _sndItf(): {
  getArgs?: () => number[];
  getAttacker?: () => number;
  getTarget?: () => number;
  DestroyAnimVisualTask?: (id: number) => void;
  DestroyAnimSoundTask?: (id: number) => void;
} {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}

/** 1:1 `PlaySE12WithPanning(songId, pan)` (sound.c) — repo pattern
 *  (battle_anim_effects_1.ts:739): mono __PlaySE, stereo pan not wired (soft debt). */
function _PlaySE12WithPanning(songId: number, _pan: number): void {
  const g = globalThis as { __PlaySE?: (id: number) => void };
  if (g.__PlaySE) g.__PlaySE(songId);
}

/** 1:1 `BattleAnimAdjustPanning(s8 pan)` (battle_anim.c:1263-1303).
 *  IsContest() = false (no contest in the port → contest branch omitted);
 *  statusAnimActive = backing 1:1 battle-sprites-data; GetBattlerSide = (b & 1). */
function _BattleAnimAdjustPanning(pan: number): number {
  const atk = _sndItf().getAttacker?.() ?? 0;
  const tgt = _sndItf().getTarget?.() ?? 1;
  if (isStatusAnimActive(atk)) {
    // C:1265-1271: !IsContest() && healthBoxesData[gBattleAnimAttacker].statusAnimActive
    if ((atk & 1) !== 0 /* GetBattlerSide(atk) != B_SIDE_PLAYER */) pan = _SOUND_PAN_TARGET;
    else pan = _SOUND_PAN_ATTACKER;
  } else if ((atk & 1) === 0 /* GetBattlerSide(atk) == B_SIDE_PLAYER */) {
    if ((tgt & 1) === 0 /* GetBattlerSide(tgt) == B_SIDE_PLAYER */) {
      if (pan === _SOUND_PAN_TARGET) pan = _SOUND_PAN_ATTACKER;
      else if (pan !== _SOUND_PAN_ATTACKER) pan *= -1;
    }
  } else if ((tgt & 1) === 1 /* GetBattlerSide(tgt) == B_SIDE_OPPONENT */) {
    if (pan === _SOUND_PAN_ATTACKER) pan = _SOUND_PAN_TARGET;
  } else {
    pan *= -1;
  }
  if (pan > _SOUND_PAN_TARGET) pan = _SOUND_PAN_TARGET;
  else if (pan < _SOUND_PAN_ATTACKER) pan = _SOUND_PAN_ATTACKER;
  return pan;
}

/** 1:1 `KeepPanInRange(s16 panArg, int oldPan)` (battle_anim.c:1322-1332):
 *  clamp [-64, 63] (oldPan unused in the C body, signature kept). */
function _KeepPanInRange(panArg: number, _oldPan: number): number {
  let pan = (panArg << 16) >> 16; // s16
  if (pan > _SOUND_PAN_TARGET) pan = _SOUND_PAN_TARGET;
  else if (pan < _SOUND_PAN_ATTACKER) pan = _SOUND_PAN_ATTACKER;
  return pan;
}

/** 1:1 `CalculatePanIncrement(s16 source, s16 target, s16 increment)`
 *  (battle_anim.c:1334-1346): |increment| signed toward the target, 0 if equal. */
function _CalculatePanIncrement(sourcePan: number, targetPan: number, incrementPan: number): number {
  if (sourcePan < targetPan) return incrementPan < 0 ? -incrementPan : incrementPan;
  if (sourcePan > targetPan) return -(incrementPan < 0 ? -incrementPan : incrementPan);
  return 0;
}

/** 1:1 `SoundTask_LoopSEAdjustPanning` (battle_anim_sound_tasks.c:78): loops
 *  the SE args[0] every args[6] frames ×args[4] times, pan sliding from
 *  args[1] toward args[2] by step args[3] every args[5] frames. Created by
 *  `createsoundtask` (end = DestroyAnimSoundTask). data[12]=r9 → 1st play right
 *  on the immediate call (1:1 C:103 `gTasks[taskId].func(taskId)`). */
function SoundTask_LoopSEAdjustPanning(task: AnimTask): void {
  const args = _sndItf().getArgs?.() ?? [0, -64, 63, 4, 4, 0, 10];
  const songId = args[0] & 0xFFFF;              // u16 songId
  let targetPan = (args[2] << 24) >> 24;        // s8 targetPan
  let panIncrement = (args[3] << 24) >> 24;     // s8 panIncrement
  const r10 = args[4] & 0xFF;                   // u8 r10 — number of plays
  const r7 = args[5] & 0xFF;                    // u8 r7 — frames between pan steps
  const r9 = args[6] & 0xFF;                    // u8 r9 — frames between plays
  const sourcePan = _BattleAnimAdjustPanning((args[1] << 24) >> 24);

  targetPan = _BattleAnimAdjustPanning(targetPan);
  panIncrement = _CalculatePanIncrement(sourcePan, targetPan, panIncrement);

  task.data[0] = songId;
  task.data[1] = sourcePan;
  task.data[2] = targetPan;
  task.data[3] = panIncrement;
  task.data[4] = r10;
  task.data[5] = r7;
  task.data[6] = r9;
  task.data[10] = 0;
  task.data[11] = sourcePan;
  task.data[12] = r9;

  task.func = _SoundTask_LoopSEAdjustPanning_Step;
  task.func(task); // 1:1 C:103 — immediate call
}

/** 1:1 `SoundTask_LoopSEAdjustPanning_Step` (battle_anim_sound_tasks.c:106):
 *  periodic play (data[12] vs data[6]; `--data[4]==0` → destroy SOUND task)
 *  + pan slide (data[10] vs data[5]; data[11] += data[3], clamped). */
function _SoundTask_LoopSEAdjustPanning_Step(task: AnimTask): void {
  if (task.data[12]++ === task.data[6]) {
    task.data[12] = 0;
    _PlaySE12WithPanning(task.data[0], task.data[11]);
    if (--task.data[4] === 0) {
      // 1:1 DestroyAnimSoundTask (decrements gAnimSoundTaskCount). Not yet
      // exposed on the __battleAnimInterpreter surface → fallback
      // DestroyAnimVisualTask (same DestroyTask; visual decrement guarded >0)
      // so the task NEVER keeps looping the SE. To re-route when
      // Cmd_createsoundtask (0x1F) is wired to the registry on the interpreter side.
      const itf = _sndItf();
      (itf.DestroyAnimSoundTask ?? itf.DestroyAnimVisualTask)?.(task.taskId);
      return;
    }
  }

  if (task.data[10]++ === task.data[5]) {
    task.data[10] = 0;
    const dPan = task.data[3];    // C: u16 dPan = data[3]
    const oldPan = task.data[11]; // C: u16 oldPan = data[11]
    task.data[11] = ((dPan + oldPan) << 16) >> 16; // store s16 (≡ u16+u16 mod 2^16, 1:1)
    task.data[11] = _KeepPanInRange(task.data[11], oldPan);
  }
}

/** 1:1 `SoundTask_AdjustPanningVar` (battle_anim_sound_tasks.c:370): makes
 *  slide `gAnimCustomPanning` from args[0] toward args[1] by step args[2] every
 *  args[3] frames WITHOUT playing any sound — read by Confuse Ray / Will-O-Wisp.
 *  Created by `createvisualtask` (battle_anim_scripts.s:2056/8077/8086). */
function SoundTask_AdjustPanningVar(task: AnimTask): void {
  const args = _sndItf().getArgs?.() ?? [-64, 63, 2, 0];
  let targetPan = (args[1] << 24) >> 24;     // s8 targetPan
  let panIncrement = (args[2] << 24) >> 24;  // s8 panIncrement
  const r9 = args[3] & 0xFFFF;               // u16 r9 — frames between steps
  const sourcePan = _BattleAnimAdjustPanning((args[0] << 24) >> 24);

  targetPan = _BattleAnimAdjustPanning(targetPan);
  panIncrement = _CalculatePanIncrement(sourcePan, targetPan, panIncrement);

  task.data[1] = sourcePan;
  task.data[2] = targetPan;
  task.data[3] = panIncrement;
  task.data[5] = r9;
  task.data[10] = 0;
  task.data[11] = sourcePan;

  task.func = _SoundTask_AdjustPanningVar_Step;
  task.func(task); // 1:1 C:389 — immediate call
}

/** 1:1 `SoundTask_AdjustPanningVar_Step` (battle_anim_sound_tasks.c:391):
 *  periodic pan step, then `gAnimCustomPanning = data[11]`; destroy
 *  (visual) when data[11] == targetPan. Write channel =
 *  `globalThis.__gAnimCustomPanning`: the `let gAnimCustomPanning` export of
 *  battle-anim-interpreter cannot be assigned from here (ESM binding, file
 *  untouchable) — future readers (AnimConfuseRayBallBounce_Step1/2,
 *  battle_anim_ghost.ts:144) will read this channel. */
function _SoundTask_AdjustPanningVar_Step(task: AnimTask): void {
  const panIncrement = task.data[3] & 0xFFFF; // C: u16 panIncrement = data[3]

  if (task.data[10]++ === task.data[5]) {
    task.data[10] = 0;
    const oldPan = task.data[11];
    task.data[11] = ((panIncrement + oldPan) << 16) >> 16; // store s16 (wrap u16, 1:1)
    task.data[11] = _KeepPanInRange(task.data[11], oldPan);
  }

  (globalThis as Record<string, unknown>).__gAnimCustomPanning = task.data[11]; // gAnimCustomPanning = data[11]
  if (task.data[11] === task.data[2]) _sndItf().DestroyAnimVisualTask?.(task.taskId);
}

// Goal 2026-06-11: 1:1 pan-sliding tasks (exact bodies). NB dispatch:
// SoundTask_AdjustPanningVar goes through `createvisualtask` (0x03) → LIVE from
// this registration; SoundTask_LoopSEAdjustPanning is created by the
// scripts only via `createsoundtask` (0x1F), opcode not yet wired to the
// registry on the interpreter side → registered DORMANT, ready for wiring.
registerAnimTasks({
  SoundTask_LoopSEAdjustPanning: SoundTask_LoopSEAdjustPanning as never,
  SoundTask_AdjustPanningVar: SoundTask_AdjustPanningVar as never,
});

// --- WAVE F82: SoundTask_PlayCryWithEcho(+Step) (battle_anim_sound_tasks.c.c) -----------
// Hyper Voice: the attacker's cry in ECHO_START mode, wait for the end,
// then the ECHO_END echo. Net-effect cry infra (__playCry pattern validated):
// state machine at the SAME timing, echo modes = soft debt (cry replayed).
function SoundTask_PlayCryWithEcho(task: AnimTask): void {
  task.data[14] = (_itf().getArgs?.() ?? [0])[0] | 0; // tLastCry
  task.data[0] = 0;
  task.func = SoundTask_PlayCryWithEcho_Step;
}
/** 1:1 `SoundTask_PlayCryWithEcho_Step` (battle_anim_sound_tasks.c:310) —
 *  net-effect cry infra (echo modes = soft debt, timing kept). */
function SoundTask_PlayCryWithEcho_Step(task: AnimTask): void {
  switch (task.data[0]) {
    case 2:
      _playCryOf(_itf().getAttacker?.() ?? 0); // CRY_MODE_ECHO_START (net)
      task.data[0]++;
      break;
    case 0: case 1: case 3: case 4:
      task.data[0]++;
      break;
    case 5:
      // IsCryPlaying() net: fixed 30-frame wait (SoundTask_WaitForCry pattern)
      if (++task.data[7] < 30) break;
      task.data[0]++;
      break;
    default:
      _playCryOf(_itf().getAttacker?.() ?? 0); // CRY_MODE_ECHO_END (net)
      _itf().DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
registerAnimTasks({ SoundTask_PlayCryWithEcho: SoundTask_PlayCryWithEcho as never });

// ─── SoundTask_FireBlast (battle_anim_sound_tasks.c:23-77) — Fire Blast ─────
// Loops the SE args[0] every 11 frames sliding the pan from the attacker
// toward the target (durations HARD-WIRED to the move, see decomp comment « effectively
// hardcoded to FIRE_BLAST ») for 111 frames, then the final SE args[1] ×2
// every 6 frames on the target → destroy SOUND task. Created by
// createsoundtask (0x1F, registry wired).

/** 1:1 `SoundTask_FireBlast` (battle_anim_sound_tasks.c:23). */
function SoundTask_FireBlast(task: AnimTask): void {
  const args = _sndItf().getArgs?.() ?? [0, 0];
  task.data[0] = args[0];
  task.data[1] = args[1];
  const pan1 = _BattleAnimAdjustPanning(_SOUND_PAN_ATTACKER);
  const pan2 = _BattleAnimAdjustPanning(_SOUND_PAN_TARGET);
  const panIncrement = _CalculatePanIncrement(pan1, pan2, 2);
  task.data[2] = pan1;
  task.data[3] = pan2;
  task.data[4] = panIncrement;
  task.data[10] = 10;
  task.func = SoundTask_FireBlast_Step1;
}

/** 1:1 `SoundTask_FireBlast_Step1` (battle_anim_sound_tasks.c:42). */
function SoundTask_FireBlast_Step1(task: AnimTask): void {
  let pan = (task.data[2] << 16) >> 16;        // s16 pan
  const panIncrement = (task.data[4] << 24) >> 24; // s8 panIncrement
  if (++task.data[11] === 111) {
    task.data[10] = 5;
    task.data[11] = 0;
    task.func = SoundTask_FireBlast_Step2;
  } else {
    if (++task.data[10] === 11) {
      task.data[10] = 0;
      _PlaySE12WithPanning(task.data[0], pan);
    }
    pan += panIncrement;
    task.data[2] = _KeepPanInRange(pan, panIncrement);
  }
}

/** 1:1 `SoundTask_FireBlast_Step2` (battle_anim_sound_tasks.c:64). */
function SoundTask_FireBlast_Step2(task: AnimTask): void {
  if (++task.data[10] === 6) {
    task.data[10] = 0;
    const pan = _BattleAnimAdjustPanning(_SOUND_PAN_TARGET);
    _PlaySE12WithPanning(task.data[1], pan);
    if (++task.data[11] === 2) {
      const itf = _sndItf();
      (itf.DestroyAnimSoundTask ?? itf.DestroyAnimVisualTask)?.(task.taskId);
    }
  }
}

registerAnimTasks({ SoundTask_FireBlast: SoundTask_FireBlast as never });
