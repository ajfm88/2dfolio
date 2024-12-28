/**
 * include/global.ts — 1:1 mirror of `decomp/include/global.h` (header surface).
 *
 * INCREMENTAL PORT: only the macros already needed are ported.
 */

/** 1:1 decomp `#define HIHALF(n) (((n) & 0xFFFF0000) >> 16)` (global.h:106). */
export function HIHALF(n: number): number {
  return (n & 0xFFFF0000) >>> 16;
}

/** 1:1 decomp `#define LOHALF(n) ((n) & 0xFFFF)` (global.h:109). */
export function LOHALF(n: number): number {
  return n & 0xFFFF;
}
