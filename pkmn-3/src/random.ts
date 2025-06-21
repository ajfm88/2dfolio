/**
 * random.ts — 1:1 mirror of `decomp/src/random.c`.
 *
 * Gen-3 Emerald RNG. Source of truth (NEVER DIVERGE):
 *   refs/pokeemeraude/src/random.c (+ include/random.h)
 *
 * Emerald RNG bug reproduced 1:1: the ROM does NOT call SeedRngWithRtc
 * (wrapped in `#ifdef BUGFIX`) → gRngValue starts at 0 (COMMON_DATA). All
 * draws (shiny/IV/EV/encounters/lottery) start from the same seed at every boot.
 * (User: « I want it 1:1, glitch included. »)
 *
 * gRngValue/gRng2Value are `COMMON_DATA u32` (globals) in the decomp; here
 * they are module-private (all access goes through Random/SeedRng — faithful to the behaviour).
 * A global exposure (extern) to add if a consumer reads gRngValue directly.
 */

import { ISO_RANDOMIZE1 } from '../include/random';

// 1:1 decomp random.c:8-9 — COMMON_DATA u32 gRngValue/gRng2Value = 0.
let gRngValue = 0;
let gRng2Value = 0;
// 1:1 decomp random.c:4-5 — EWRAM_DATA static u8 sUnknown / u32 sRandCount = 0.
let sUnknown = 0;
let sRandCount = 0;

// 1:1 decomp random.c:11 — u16 Random(void).
export function Random(): number {
  gRngValue = ISO_RANDOMIZE1(gRngValue);
  sRandCount++;
  return (gRngValue >>> 16) & 0xFFFF;
}

// 1:1 decomp random.c:18 — void SeedRng(u16 seed).
export function SeedRng(seed: number): void {
  gRngValue = seed & 0xFFFF;
  sUnknown = 0;
}

// 1:1 decomp random.c:24 — void SeedRng2(u16 seed).
export function SeedRng2(seed: number): void {
  gRng2Value = seed & 0xFFFF;
}

// 1:1 decomp random.c:29 — u16 Random2(void). Uses ISO_RANDOMIZE1 (not _2 — 1:1).
export function Random2(): number {
  gRng2Value = ISO_RANDOMIZE1(gRng2Value);
  return (gRng2Value >>> 16) & 0xFFFF;
}

// ─── Debug (non-decomp; read-only view of the state for the console/tests) ──────
export function _rngDebug(): { gRngValue: number; gRng2Value: number; sRandCount: number } {
  return { gRngValue, gRng2Value, sRandCount };
}
export function _rngReset(): void {
  gRngValue = 0; gRng2Value = 0; sUnknown = 0; sRandCount = 0;
}

// Dev exposure (read-only view of the RNG state for the console/deterministic probes).
(globalThis as Record<string, unknown>).__rngDebug = _rngDebug;
