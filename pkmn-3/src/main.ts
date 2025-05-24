/**
 * main.ts — 1:1 mirror of `decomp/src/main.c` (PARTIAL).
 *
 * ⚠️ INCREMENTAL PORT: only the subset `SeedRngAndSetTrainerId` /
 * `GetGeneratedTrainerIdLower` (+ `sTrainerId`) is ported for now — it
 * came from a transitional shim (`engine/system/random.ts`) where it was
 * "kept in transit" for lack of a `main.c` home file. That home file now exists.
 * The rest of main.c (AgbMain, the main loop, the VBlank/HBlank
 * handlers, gMain) is covered on the harness side (`harness/main.ts` bootstrap +
 * `harness/runtime` for gMain); to be reconciled later over the course of the marathon.
 *
 * NB: the Phaser/Vite bootstrap (cache-bust, register scenes) is `harness/main.ts`
 * (home-made glue, NOT main.c) — this file is the pure decomp mirror.
 */
import { SeedRng } from './random';
import { LANGUAGE_ENGLISH } from '../include/constants/global';
import { getRuntime } from '../harness/runtime/decomp-globals';

/** 1:1 decomp main.c — `void SetMainCallback2(MainCallback callback)`.
 *  Delegates to the runtime substrate (CB2 scene swap). Home file 1:1: the
 *  mirror/transpiled modules import FROM HERE (same file as the decomp). */
export function SetMainCallback2(callback: ((...args: unknown[]) => void) | null): void {
  getRuntime().SetMainCallback2(callback as never);
}

/** 1:1 decomp main.c — `void SetVBlankCallback(IntrCallback callback)`. */
export function SetVBlankCallback(callback: (() => void) | null): void {
  getRuntime().SetVBlankCallback(callback);
}

// ─── 1:1 decomp main.c:72 — static u16 sTrainerId. ───────────────────────────
let sTrainerId = 0;

/** 1:1 decomp main.c — `EWRAM_DATA u8 gGameLanguage = GAME_LANGUAGE`.
 *  GAME_LANGUAGE = (LANGUAGE_ENGLISH) = 2 (pokeemerald include/constants/global.h:30). */
export const gGameLanguage = LANGUAGE_ENGLISH;

/**
 * Simulates `REG_TM1CNT_L` (GBA timer 1, 16 bits) read by SeedRngAndSetTrainerId:
 * a monotonic counter XOR-ed with `performance.now()` at boot. Deterministic per
 * session; trainerId reproducible for the same boot flow. (Platform bridge —
 * no hardware timer on the web; the ONLY substitution, the rest 1:1.)
 */
let _tm1Counter = 0x12345 & 0xffff;
function _readSimulatedTM1CntL(): number {
  _tm1Counter = (_tm1Counter + 1) & 0xffff;
  if (typeof performance !== 'undefined' && performance.now) {
    _tm1Counter = (_tm1Counter ^ Math.floor(performance.now())) & 0xffff;
  }
  return _tm1Counter;
}

/** 1:1 decomp main.c:201 — void SeedRngAndSetTrainerId(void). */
export function SeedRngAndSetTrainerId(): void {
  const val = _readSimulatedTM1CntL();
  SeedRng(val);
  sTrainerId = val;
}

/** 1:1 decomp main.c:209 — u16 GetGeneratedTrainerIdLower(void). */
export function GetGeneratedTrainerIdLower(): number {
  return sTrainerId;
}

// ─── 1:1 main.c:433 ClearPokemonCrySongs (m4a sound wiring) ───────────────────
import { gSoundMemory as _gSoundMemory_CRY } from './m4a_1';
import { CRYSONG_RAM_OFF as _CRYSONG_RAM_OFF } from './m4a';
import { CRYSONG_SIZE as _CRYSONG_SIZE, MAX_POKEMON_CRIES as _MAX_POKEMON_CRIES } from '../include/gba/m4a_internal';

/** 1:1 decomp `void ClearPokemonCrySongs(void)` (main.c:433-436):
 *  CpuFill16(0, gPokemonCrySongs, MAX_POKEMON_CRIES * sizeof(struct PokemonCrySong)).
 *  gPokemonCrySongs lives in the audio RAM of gSoundMemory (CRYSONG_RAM_OFF). */
export function ClearPokemonCrySongs(): void {
  _gSoundMemory_CRY.fill(0, _CRYSONG_RAM_OFF, _CRYSONG_RAM_OFF + _MAX_POKEMON_CRIES * _CRYSONG_SIZE);
}

// ─── 1:1 main.c:70 gPcmDmaCounter (m4a sound wiring) ──────────────────────────
/** 1:1 decomp `COMMON_DATA s8 gPcmDmaCounter` — copy of
 *  gSoundInfo.pcmDmaCounter taken by VBlankIntr (main.c:353) BEFORE
 *  m4aSoundMain, read by BufferCryWaveformSegment (pokedex_cry_screen.c:359). */
export let gPcmDmaCounter = 0;
export function setGPcmDmaCounter(v: number): void {
  gPcmDmaCounter = (v << 24) >> 24;
}
