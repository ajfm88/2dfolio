/**
 * battle_script_commands.ts — 1:1 mirror of decomp `include/battle_script_commands.h`
 * (partial: HandleBattleWindow flags + YESNOBOX_X_Y).
 *
 * Moved in from `engine/battle/battle-window-frame.ts` + `engine/battle/constants.ts`
 * (mirror unification): in the decomp these constants live in the HEADER.
 */

// ─── Arguments for 'flags' in HandleBattleWindow (battle_script_commands.h:7-8) ──
export const WINDOW_CLEAR = 1 << 0;
export const WINDOW_BG1   = 1 << 7;

// ─── YESNOBOX_X_Y (battle_script_commands.h:11) ─────────────────────────────
// The decomp macro expands to `24, 8, 29, 13` (4 args xStart, yStart, xEnd, yEnd
// of HandleBattleWindow). 1:1 tuple to spread; the 4 separate names = TS adaptation
// (no C macro spread) for the call sites that prefer to name them.
export const YESNOBOX_X_Y: readonly [number, number, number, number] = [24, 8, 29, 13];
export const YESNOBOX_X_START = 24;
export const YESNOBOX_Y_START = 8;
export const YESNOBOX_X_END   = 29;
export const YESNOBOX_Y_END   = 13;

// ─── Additions (unification batch 7, 2026-07-10) — #defines that the old extractor skipped (1<<N/composites), moved in from engine/battle/constants.ts ───
export const SWITCH_IGNORE_ESCAPE_PREVENTION = 1 << 7;
