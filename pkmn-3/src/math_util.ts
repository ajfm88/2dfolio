/**
 * math_util.ts — 1:1 mirror of `decomp/src/math_util.c` (+ include/math_util.h).
 *
 * Fixed-point helpers. 1:1 STRICT details reproduced:
 *  - C INTEGER division (`/` on s32/s64) = truncation TOWARD ZERO → `Math.trunc`
 *    (NOT `Math.floor`, which would round toward -∞ for negatives).
 *  - `s16` returns = signed 16-bit truncation → `(v << 16) >> 16`.
 *  - 32-bit variants: intermediate `s64` in the decomp → BigInt in JS (otherwise
 *    `x*y` > 2^53 loses precision); `s32` return via `BigInt.asIntN(32, …)`.
 *  - Inv* have NO y==0 guard in the decomp (UB) → we do not add one (1:1).
 */

// 1:1 decomp math_util.c:3 — s16 MathUtil_Mul16(s16 x, s16 y).
export function MathUtil_Mul16(x: number, y: number): number {
  let result = x;
  result *= y;
  result = Math.trunc(result / 256);
  return (result << 16) >> 16;
}

// 1:1 decomp math_util.c:13 — s16 MathUtil_Mul16Shift(u8 s, s16 x, s16 y).
export function MathUtil_Mul16Shift(s: number, x: number, y: number): number {
  let result = x;
  result *= y;
  result = Math.trunc(result / (1 << s));
  return (result << 16) >> 16;
}

// 1:1 decomp math_util.c:23 — s32 MathUtil_Mul32(s32 x, s32 y). s64 intermediate.
export function MathUtil_Mul32(x: number, y: number): number {
  const result = (BigInt(x) * BigInt(y)) / 256n;
  return Number(BigInt.asIntN(32, result));
}

// 1:1 decomp math_util.c:33 — s16 MathUtil_Div16(s16 x, s16 y).
export function MathUtil_Div16(x: number, y: number): number {
  if (y === 0) return 0;
  return (Math.trunc((x << 8) / y) << 16) >> 16;
}

// 1:1 decomp math_util.c:42 — s16 MathUtil_Div16Shift(u8 s, s16 x, s16 y).
export function MathUtil_Div16Shift(s: number, x: number, y: number): number {
  if (y === 0) return 0;
  return (Math.trunc((x << s) / y) << 16) >> 16;
}

// 1:1 decomp math_util.c:51 — s32 MathUtil_Div32(s32 x, s32 y). s64 intermediate.
export function MathUtil_Div32(x: number, y: number): number {
  if (y === 0) return 0;
  const _x = BigInt(x) * 256n;
  return Number(BigInt.asIntN(32, _x / BigInt(y)));
}

// 1:1 decomp math_util.c:64 — s16 MathUtil_Inv16(s16 y). (no y==0 guard, 1:1.)
export function MathUtil_Inv16(y: number): number {
  const x = 0x10000;
  return (Math.trunc(x / y) << 16) >> 16;
}

// 1:1 decomp math_util.c:72 — s16 MathUtil_Inv16Shift(u8 s, s16 y).
export function MathUtil_Inv16Shift(s: number, y: number): number {
  const x = 0x100 << s;
  return (Math.trunc(x / y) << 16) >> 16;
}

// 1:1 decomp math_util.c:80 — s32 MathUtil_Inv32(s32 y). s64 intermediate.
export function MathUtil_Inv32(y: number): number {
  const x = 0x10000n;
  return Number(BigInt.asIntN(32, x / BigInt(y)));
}
