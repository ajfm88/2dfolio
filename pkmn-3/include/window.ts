/**
 * include/window.ts — 1:1 mirror of `include/window.h` (header constants/types).
 *
 * Source of truth: `refs/pokeemeraude/include/window.h`.
 *
 * LEAF with no imports (anti-cycle/TDZ, pattern batch 17a): top-level data of
 * modules caught in an ESM cycle (e.g. sStandardBattleWindowTemplates in
 * battle_bg.ts, in the cycle window → decomp-globals → … → battle_bg → window)
 * must read their header constants from a leaf that is always evaluated first.
 *
 * The window.c FUNCTIONS (InitWindows, AddWindow, …) stay in `src/window.ts`,
 * which also re-exports these header symbols (compatibility for existing importers).
 * Also staying in src/window.ts (a future tidy-up, if needed): the attribute enums
 * WINDOW_BG..WINDOW_TILE_DATA (window.h:8-17), COPYWIN_* (window.h:20-25) and
 * WINDOW_NONE (window.h:43) — numeric consts historically housed there.
 */

/** 1:1 decomp window.h:6 `#define PIXEL_FILL(num) ((num) | ((num) << 4))` —
 *  4bpp fill byte (same palette index in the high and low nibble). */
export function PIXEL_FILL(num: number): number { return (num | (num << 4)) & 0xFF; }

/** 1:1 decomp `struct WindowTemplate` (window.h:27-36). */
export interface WindowTemplate {
  bg: number;
  tilemapLeft: number;
  tilemapTop: number;
  width: number;
  height: number;
  paletteNum: number;
  baseBlock: number;
}

/** 1:1 decomp window.h:38-41 `DUMMY_WIN_TEMPLATE` = `{ .bg = 0xFF }` (the rest = 0).
 *  End-of-array sentinel for templates: InitWindows stops allocating at the first
 *  template with `bg == 0xFF`. */
export const DUMMY_WIN_TEMPLATE: WindowTemplate = {
  bg: 0xFF, tilemapLeft: 0, tilemapTop: 0, width: 0, height: 0, paletteNum: 0, baseBlock: 0,
};
