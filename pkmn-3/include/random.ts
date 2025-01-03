/**
 * include/random.ts — 1:1 mirror of `decomp/include/random.h`.
 *
 * "Header" surface of the random module: the macros defined in the .h
 * (ISO_RANDOMIZE1/2, Random32) + re-export of the public functions of the implementation
 * (`../random.ts` = random.c). A `#include "random.h"` on the decomp side =
 * `import { … } from '@game/include/random'` on the mirror side.
 *
 * Convention note: the small cycle include/random ↔ random (the implementation imports the
 * macro ISO_RANDOMIZE1 from here; here we re-export Random for Random32) is BENIGN: it only
 * exchanges functions, no top-level code → no ESM init deadlock (unlike the rtc case).
 * It is the standard .h/.c pattern of the mirror.
 */

import { Random, Random2, SeedRng, SeedRng2 } from '../src/random';

// 1:1 decomp random.h:16 — `#define ISO_RANDOMIZE1(val) (1103515245 * (val) + 24691)`.
// Math.imul = exact u32 multiplication; `>>> 0` = cast to unsigned 32-bit.
export function ISO_RANDOMIZE1(val: number): number {
  return (Math.imul(1103515245, val) + 24691) >>> 0;
}

// 1:1 decomp random.h:17 — `#define ISO_RANDOMIZE2(val) (1103515245 * (val) + 12345)`.
export function ISO_RANDOMIZE2(val: number): number {
  return (Math.imul(1103515245, val) + 12345) >>> 0;
}

// 1:1 decomp random.h:12 — `#define Random32() (Random() | (Random() << 16))`.
// Order matters: low 16 bits = 1st Random(), high 16 = 2nd.
export function Random32(): number {
  return (Random() | (Random() << 16)) >>> 0;
}

export { Random, Random2, SeedRng, SeedRng2 };
