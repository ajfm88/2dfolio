/**
 * COMPAT SHIM — the turn-helpers section is PHYSICALLY CONSOLIDATED in
 * `src/game/battle_main.ts` (C3, 2026-06-10 — original decomp file:
 * battle_main.c:4086-4855). Named re-export (not export *). Importers
 * kept: battle-action-selection, battle-flow, battle-script-commands.
 * To be removed when path V is deleted.
 */
export {
  SwitchPartyOrder, AllAtActionConfirmed, UpdateBattlerPartyOrdersOnSwitch,
  SwapTurnOrder, SetActionsAndBattlersTurnOrder,
} from '../../battle_main';
