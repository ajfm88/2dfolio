// #100% done — complete mirror of time_events.c (10/10 functions). Note: WaitWeather/
// Task_WaitWeather ported for full fidelity (no caller on the port side yet).
/**
 * time_events.ts — 1:1 mirror of `src/time_events.c` (daily Mirage Island RNG).
 *
 * Source of truth: `refs/pokeemeraude/src/time_events.c`.
 *
 * Concept:
 *   Mirage Island (Pacifidlog / Route 130) appears on a given day if a POKéMON in
 *   the party has `personality & 0xFFFF == (mirageRnd >> 16)`. The `mirageRnd` value
 *   (u32, stored in two u16 vars VAR_MIRAGE_RND_H/L) is ADVANCED each day by
 *   `UpdateMirageRnd` (called from `UpdatePerDay`, clock.c) via an ISO C LCG.
 *   Without this daily advance, mirageRnd stays frozen → the island never
 *   appears/disappears according to the day (bug). `IsMirageIslandPresent` (the presence
 *   test) already lives in specials-registry and reads VAR_MIRAGE_RND_H — this module
 *   provides the advance.
 *
 *  FULL 1:1 consolidation (2026-06-26): the 10 functions of time_events.c now live
 *  HERE (their 1:1 home file). `IsMirageIslandPresent` /
 *  `UpdateShoalTideFlag` / `InitBirchState` were inline handlers in
 *  specials-registry → moved out as exports; the specials table REFERENCES them
 *  (= 1:1 decomp: gSpecials[] points to the time_events.c function).
 */

import { VarGet, VarSet, FlagSet, FlagClear } from './engine/script/script-vars';
import { Random } from './random';
import { ISO_RANDOMIZE2 } from '../include/random';
import { PARTY_SIZE } from '../include/constants/global';
import { gPlayerParty, GetMonData as _GetMonData, MON_DATA_SPECIES } from './engine/battle/party-storage';
import { gLocalTime, RtcCalcLocalTime } from './rtc';
import { GetLastUsedWarpMapType, IsMapTypeOutdoors } from './overworld';
import { IsWeatherChangeComplete } from './field_weather';
import { ScriptContext_Enable } from './script';
import { CreateTask, DestroyTask } from './task';
import type { DecompTask } from '../harness/runtime/decomp-runtime';

const VAR_MIRAGE_RND_H = 'VAR_MIRAGE_RND_H';  // 1:1 decomp vars.h:54 (0x4024).
const VAR_MIRAGE_RND_L = 'VAR_MIRAGE_RND_L';  // 1:1 decomp vars.h:55 (0x4025).

// ISO_RANDOMIZE2 (random.h:17 = `1103515245 * val + 12345`) imported from the canonical home file
// `include/random.ts` (dedup: the local copy was a duplicate of this macro).

/** 1:1 decomp `GetMirageRnd(void)` (time_events.c:12) :
 *    return (VarGet(VAR_MIRAGE_RND_H) << 16) | VarGet(VAR_MIRAGE_RND_L). */
function GetMirageRnd(): number {
  const hi = VarGet(VAR_MIRAGE_RND_H);
  const lo = VarGet(VAR_MIRAGE_RND_L);
  return ((hi << 16) | lo) >>> 0;
}

/** 1:1 decomp `SetMirageRnd(rnd)` (time_events.c:19) :
 *    VarSet(VAR_MIRAGE_RND_H, rnd >> 16) ; VarSet(VAR_MIRAGE_RND_L, rnd).
 *  The vars are u16 → we explicitly mask the high/low 16 bits. */
function SetMirageRnd(rnd: number): void {
  VarSet(VAR_MIRAGE_RND_H, (rnd >>> 16) & 0xFFFF);
  VarSet(VAR_MIRAGE_RND_L, rnd & 0xFFFF);
}

/** 1:1 decomp `InitMirageRnd(void)` (time_events.c:25, marked `// unused`) :
 *    SetMirageRnd((Random() << 16) | Random()). Ported for the file's fidelity. */
export function InitMirageRnd(): void {
  SetMirageRnd((((Random() << 16) | Random()) >>> 0));
}

/** 1:1 decomp `UpdateMirageRnd(days)` (time_events.c:31) : advances the mirage value
 *  by `days` steps of the ISO_RANDOMIZE2 LCG, then stores it back. Called by UpdatePerDay
 *  (clock.c) at each day change. */
export function UpdateMirageRnd(days: number): void {
  let rnd = GetMirageRnd();
  while (days) {
    rnd = ISO_RANDOMIZE2(rnd);
    days--;
  }
  SetMirageRnd(rnd);
}

/** 1:1 decomp `IsMirageIslandPresent(void)` (time_events.c:42-52) :
 *  Mirage Island appears if a mon in the party has `(personality & 0xFFFF) == (mirageRnd >> 16)`. */
export function IsMirageIslandPresent(): number {
  const rnd = GetMirageRnd() >>> 16;   // u16 rnd = GetMirageRnd() >> 16
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = gPlayerParty[i];
    if ((_GetMonData(mon, MON_DATA_SPECIES) as number) && (mon.personality & 0xFFFF) === rnd)
      return 1;   // TRUE
  }
  return 0;       // FALSE
}

/** 1:1 decomp `UpdateShoalTideFlag(void)` (time_events.c:54-92) : Shoal Cave tide
 *  (low 03:00-08:00 + 15:00-20:00, otherwise high), only on outdoors maps. */
export function UpdateShoalTideFlag(): void {
  // 1:1 decomp `static const u8 tide[24]`.
  const tide: readonly number[] = [1,1,1,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,1,1,1];
  if (IsMapTypeOutdoors(GetLastUsedWarpMapType())) {
    RtcCalcLocalTime();
    if (tide[gLocalTime.hours]) FlagSet('FLAG_SYS_SHOAL_TIDE');
    else FlagClear('FLAG_SYS_SHOAL_TIDE');
  }
}

/** 1:1 decomp `Task_WaitWeather(u8 taskId)` (time_events.c:94-101, static). */
function Task_WaitWeather(task: DecompTask): void {
  if (IsWeatherChangeComplete()) {
    ScriptContext_Enable();
    DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `WaitWeather(void)` (time_events.c:103-106). */
export function WaitWeather(): void {
  CreateTask(Task_WaitWeather, 80);
}

const VAR_BIRCH_STATE = 'VAR_BIRCH_STATE';  // 1:1 decomp vars.h:93 (0x4049).

/** 1:1 decomp `InitBirchState(void)` (time_events.c:108-111) :
 *    *GetVarPointer(VAR_BIRCH_STATE) = 0; (port: VarSet is equivalent to the deref). */
export function InitBirchState(): void {
  VarSet(VAR_BIRCH_STATE, 0);
}

/** 1:1 decomp `UpdateBirchState(days)` (time_events.c:113) :
 *    u16 *state = GetVarPointer(VAR_BIRCH_STATE);
 *    *state += days; *state %= 7;
 *  Advances the Birch state by `days` (mod 7). Read by `prof_birch.inc` → determines where
 *  Prof. Birch is that day (lab / Route 101 / Route 103). Called by UpdatePerDay (clock.c).
 *  `*state += days` is u16 (wraps) → masks `& 0xFFFF` before the mod for fidelity.
 *  (`InitBirchState` = special already ported elsewhere.) */
export function UpdateBirchState(days: number): void {
  const state = ((VarGet(VAR_BIRCH_STATE) + days) & 0xFFFF) % 7;
  VarSet(VAR_BIRCH_STATE, state);
}

// Dev exposure (= runtime test / deterministic probe), no effect on the game.
// Modeled on field_message_box ("Exposed for debugging / scripts").
{
  const _g = globalThis as Record<string, unknown>;
  _g.UpdateMirageRnd = UpdateMirageRnd;
  _g.__GetMirageRnd = GetMirageRnd;
  _g.__SetMirageRnd = SetMirageRnd;
  _g.UpdateBirchState = UpdateBirchState;
}
