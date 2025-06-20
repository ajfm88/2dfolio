/**
 * play_time.ts — 1:1 decomp `src/play_time.c`.
 *
 * The decomp tracks play time via 4 fields in gSaveBlock2:
 *   - playTimeHours / playTimeMinutes / playTimeSeconds / playTimeVBlanks
 *
 * The counter is ticked at each VBlank by `PlayTimeCounter_Update` (=
 * called by the AgbMain loop in main.c). When vBlanks reaches 60 (= 1 sec
 * @ 60Hz), it increments seconds. When seconds reaches 60, it increments minutes.
 * Etc. Capped at playTimeHours = 999 (= max display).
 *
 * Session 126 audit (post-test by user) BUG: before this module, our runtime
 * NEVER called PlayTimeCounter_Update → PLAY TIME stayed at "0:00"
 * forever. The decomp has an auto file `play_time-all-auto.ts` but
 * @ts-nocheck + depends on `STOPPED/RUNNING` constants not ported → manual port
 * here.
 *
 * Source of truth: `refs/pokeemeraude/src/play_time.c`.
 */

import { GetSaveBlock2 } from './save';

const STOPPED = 0;
const RUNNING = 1;
const MAXED_OUT = 2;

let _state = STOPPED;

/** 1:1 decomp `PlayTimeCounter_Reset` (play_time.c:11):
 *    sPlayTimeCounterState = STOPPED;
 *    block2.playTimeHours = 0; minutes = 0; seconds = 0; vBlanks = 0;
 *  Called by NewGameInitData + at new game. */
export function PlayTimeCounter_Reset(): void {
  _state = STOPPED;
  const b2 = GetSaveBlock2() as {
    playTimeHours?: number; playTimeMinutes?: number;
    playTimeSeconds?: number; playTimeVBlanks?: number;
  };
  b2.playTimeHours = 0;
  b2.playTimeMinutes = 0;
  b2.playTimeSeconds = 0;
  b2.playTimeVBlanks = 0;
}

/** 1:1 decomp `PlayTimeCounter_Start` (play_time.c:21):
 *    sPlayTimeCounterState = RUNNING;
 *    if (block2.playTimeHours > 999) PlayTimeCounter_SetToMax();
 *  Called at overworld boot (= CB2_Overworld) + post-warp. */
export function PlayTimeCounter_Start(): void {
  _state = RUNNING;
  const b2 = GetSaveBlock2() as { playTimeHours?: number };
  if ((b2.playTimeHours ?? 0) > 999) {
    PlayTimeCounter_SetToMax();
  }
}

/** 1:1 decomp `PlayTimeCounter_Stop` (play_time.c:30):
 *    sPlayTimeCounterState = STOPPED;
 *  Called during non-overworld CB2s (= title screen, save menu, battle). */
export function PlayTimeCounter_Stop(): void {
  if (_state !== MAXED_OUT) _state = STOPPED;
}

/** 1:1 decomp `PlayTimeCounter_SetToMax` (play_time.c:65):
 *    sPlayTimeCounterState = MAXED_OUT;
 *    block2.playTimeHours = 999; minutes = 59; seconds = 59; vBlanks = 59;
 *  Called when 999h is exceeded. Frozen. */
export function PlayTimeCounter_SetToMax(): void {
  _state = MAXED_OUT;
  const b2 = GetSaveBlock2() as {
    playTimeHours?: number; playTimeMinutes?: number;
    playTimeSeconds?: number; playTimeVBlanks?: number;
  };
  b2.playTimeHours = 999;
  b2.playTimeMinutes = 59;
  b2.playTimeSeconds = 59;
  b2.playTimeVBlanks = 59;
}

/** 1:1 decomp `PlayTimeCounter_Update` (play_time.c:34):
 *    if (state != RUNNING) return;
 *    block2.playTimeVBlanks++;
 *    if (vBlanks >= 60) { vBlanks = 0; seconds++; }
 *    if (seconds >= 60) { seconds = 0; minutes++; }
 *    if (minutes >= 60) { minutes = 0; hours++; }
 *    if (hours > 999) PlayTimeCounter_SetToMax();
 *
 *  Called each VBlank (= 60Hz) by the AgbMain loop (= main.c:181). Our
 *  equivalent: called by `decomp-runtime.ts:tickFixed` every logic frame. */
export function PlayTimeCounter_Update(): void {
  if (_state !== RUNNING) return;
  const b2 = GetSaveBlock2() as {
    playTimeHours: number; playTimeMinutes: number;
    playTimeSeconds: number; playTimeVBlanks: number;
  };
  b2.playTimeVBlanks++;
  if (b2.playTimeVBlanks >= 60) {
    b2.playTimeVBlanks = 0;
    b2.playTimeSeconds++;
    if (b2.playTimeSeconds >= 60) {
      b2.playTimeSeconds = 0;
      b2.playTimeMinutes++;
      if (b2.playTimeMinutes >= 60) {
        b2.playTimeMinutes = 0;
        b2.playTimeHours++;
        if (b2.playTimeHours > 999) PlayTimeCounter_SetToMax();
      }
    }
  }
}

/** Dev/debug: get current state. */
export function getPlayTimeCounterState(): number {
  return _state;
}
