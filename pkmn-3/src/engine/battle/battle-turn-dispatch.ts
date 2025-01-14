/**
 * COMPAT SHIM — the turn-dispatch section is PHYSICALLY CONSOLIDATED in
 * `src/game/battle_main.ts` (C4, 2026-06-10 — original decomp file:
 * battle_main.c:536-567 + :2645-2662 + :4906-4958). Named re-export.
 * Importers kept: battle-decomp-loop, battle-flow,
 * battle-script-commands, handle-action. To be removed with path V.
 */
export {
  CheckFocusPunch_ClearVarsBeforeTurnStarts, RunTurnActionsFunctions,
  TryCorrectShedinjaLanguage, GetBattleWindowTemplatePixelWidth,
} from '../../battle_main';
