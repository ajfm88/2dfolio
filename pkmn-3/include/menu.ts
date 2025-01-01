/**
 * include/menu.ts — 1:1 "header" surface of `decomp/include/menu.h` (partial).
 * menu.h constants DEFINED HERE as literals + re-export of the ported functions.
 */

// ─── menu.h #define constants (DEFINED HERE = leaf 1:1, absorbed 2026-06-29 from
// decomp-data/include/menu-data.ts). Literals with NO dependency on src/menu → item_menu/menu/
// menu_helpers can import them despite the src/menu↔consumers cycle (before:
// they read the menu-data leaf ON PURPOSE, anti-cycle). 🚩 WART dedup deferred (see
// include/text.ts): src/menu may keep its internal copies; values 1:1 with menu.h.
/** 1:1 decomp `#define MENU_NOTHING_CHOSEN -2` (menu.h). */
export const MENU_NOTHING_CHOSEN = -2;
/** 1:1 decomp `#define MENU_B_PRESSED -1` (menu.h). */
export const MENU_B_PRESSED = -1;
/** 1:1 decomp `#define MENU_CURSOR_DELTA_*` (menu.h). */
export const MENU_CURSOR_DELTA_NONE = 0;
export const MENU_CURSOR_DELTA_UP = -1;
export const MENU_CURSOR_DELTA_DOWN = 1;
export const MENU_CURSOR_DELTA_LEFT = -1;
export const MENU_CURSOR_DELTA_RIGHT = 1;

// ─── DLG_WINDOW_* 1:1 (include/menu.h:9-10) — hotfix TDZ field_message_box ──
// (read at top level by FRAME_PALETTE_FLAT_IDX; literals HERE = safe init in a cycle)
export const DLG_WINDOW_PALETTE_NUM = 15;
export const DLG_WINDOW_BASE_TILE_NUM = 0x200;

// menu.c functions (re-export from src/menu — AFTER the literals, for the safe eval order).
export {
  GetPlayerTextSpeed, GetPlayerTextSpeedDelay, RunTextPrintersAndIsPrinter0Active,
} from '../src/menu';
