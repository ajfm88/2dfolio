/**
 * include/menu_helpers.ts — 1:1 "header" surface of `decomp/include/menu_helpers.h`.
 * MENU_L/R_PRESSED constants + re-export of the public functions of the mirror implementation.
 */
// menu_helpers.h constants DEFINED HERE as literals (= leaf 1:1, absorbed
// 2026-06-29 from decomp-data/include/menu_helpers-data.ts). Leaf with NO dependency
// on src/menu_helpers → item_menu/menu can import them despite the cycle
// src/menu_helpers→menu→include/menu_helpers→src/menu_helpers. 🚩 WART dedup
// deferred (see include/text.ts): src/menu_helpers keeps its own copy (internal use
// by GetLRKeysPressed); values IDENTICAL (menu_helpers.h:7-8).
/** 1:1 decomp `#define MENU_L_PRESSED 1` (menu_helpers.h:7). */
export const MENU_L_PRESSED = 1;
/** 1:1 decomp `#define MENU_R_PRESSED 2` (menu_helpers.h:8). */
export const MENU_R_PRESSED = 2;

// menu_helpers.c functions (re-export from src/menu_helpers — AFTER the
// literals above, for the safe eval order if there is a cycle through the functions).
export {
  AdjustQuantityAccordingToDPadInput,
  GetLRKeysPressed, GetLRKeysPressedAndHeld,
  IsHoldingItemAllowed, IsWritingMailAllowed,
  MenuHelpers_IsLinkActive, MenuHelpers_ShouldWaitForLinkRecv,
  SetItemListPerPageCount, SetCursorWithinListBounds, SetCursorScrollWithinListBounds,
  type ListPos, type IntRef,
} from '../src/menu_helpers';
