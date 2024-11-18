/**
 * rng-debug.ts — RNG console tools (`window.rng`) + debug wrappers.
 *
 * HOME-MADE GLUE (no decomp equivalent): extracted from the transitional shim
 * `engine/system/random.ts` when it was removed. Delegates to the mirror
 * `src/random.ts` (random.c) + `include/random.ts` (random.h). Imported once
 * at boot (harness/main.ts) to register `window.rng`, and by
 * battle-devtools for the deterministic RNG probes.
 */
import { Random, Random2, SeedRng, SeedRng2, _rngDebug, _rngReset } from '../../src/random';
import { Random32 } from '../../include/random';

export function _debugGetRngValue(): number { return _rngDebug().gRngValue; }
export function _debugGetRng2Value(): number { return _rngDebug().gRng2Value; }
export function _debugGetRandCount(): number { return _rngDebug().sRandCount; }
export function _debugResetRng(): void { _rngReset(); }

// ─── Expose debug console (= window.rng) ─────────────────────────────────────
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).rng = {
    Random, Random2, Random32, SeedRng, SeedRng2,
    value: _debugGetRngValue, value2: _debugGetRng2Value,
    count: _debugGetRandCount, reset: _debugResetRng,
  };
}
