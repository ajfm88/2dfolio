/**
 * include/text.ts — 1:1 mirror (PARTIAL) of `decomp/include/text.h`.
 *
 * Re-export of our source→bytes preprocessor (analogous to `_("…")`) + of the relocated
 * text.h surface (WAVE 2): FontIds, FONTATTR_*, TEXT_SKIP_DRAW,
 * GetFontAttribute/GetMenuCursorDimensionByFont. The rest (RENDER_STATE_*,
 * struct TextPrinter, RenderText…) will be absorbed as text.c is relocated.
 * See docs/TEXT-DATA-1TO1-MIGRATION-PLAN.md.
 */
export { encodeOwTextSource, encodeOwText, isOwCharmapReady, decodeOwBytes } from '../src/text';

// Bridge gStringVar / playerName (relocated from engine/system/string-buffers).
export {
  setStringVar, getStringVar, clearStringVars,
  GetPlayerName, GetPlayerNameString, SetPlayerName,
} from '../src/text';

// ─── text.h — constants DEFINED HERE (leaf 1:1, = include/text.h) ───────────
// This file IS the 1:1 home of these #define/enum (before: re-export from
// src/text.ts; absorbed here 2026-06-29 from decomp-data/include/text-data.ts).
// Literals = no dependency on src/text → leaf WITHOUT cycle (string_util can
// import them despite the src/text↔string_util cycle). 🚩 WART (dedup deferred):
// src/text.ts TEMPORARILY keeps its own copies of these consts (8 files
// import them directly from './text' mixed in with functions); the dedup = src/text
// imports from here, but that forms the src/text↔include/text cycle (to do/verify
// separately, cycle-safe). IDENTICAL values (1:1 text.h) → zero runtime divergence.

/** 1:1 decomp `include/text.h:10-21` enum FontIds. */
export const FONT_SMALL = 0;
export const FONT_NORMAL = 1;
export const FONT_SHORT = 2;
export const FONT_SHORT_COPY_1 = 3;
export const FONT_SHORT_COPY_2 = 4;
export const FONT_SHORT_COPY_3 = 5;
export const FONT_BRAILLE = 6;
export const FONT_NARROW = 7;
export const FONT_SMALL_NARROW = 8;
export const FONT_BOLD = 9;
/** 1:1 decomp `#define TEXT_SKIP_DRAW 0xFF` (text.h:8). */
export const TEXT_SKIP_DRAW = 0xFF;
/** 1:1 decomp `include/text.h:42-51` enum (attributeId of GetFontAttribute). */
export const FONTATTR_MAX_LETTER_WIDTH = 0;
export const FONTATTR_MAX_LETTER_HEIGHT = 1;
export const FONTATTR_LETTER_SPACING = 2;
export const FONTATTR_LINE_SPACING = 3;
export const FONTATTR_UNKNOWN = 4;
export const FONTATTR_COLOR_FOREGROUND = 5;
export const FONTATTR_COLOR_BACKGROUND = 6;
export const FONTATTR_COLOR_SHADOW = 7;

// text.c functions (re-export from src/text — AFTER the literals above
// so the eval order stays safe if a cycle forms through the functions).
export {
  GetFontAttribute, GetMenuCursorDimensionByFont,
  GetStringWidth, GetStringRightAlignXOffset, GetStringCenterAlignXOffset,
} from '../src/text';
export type { FontInfo } from '../src/text';
