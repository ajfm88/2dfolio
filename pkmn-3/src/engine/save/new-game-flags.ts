/**
 * new-game-flags.ts — harness wrapper for the new-game seeding.
 *
 * HISTORY: this module hand-duplicated a subset of
 * `NewGameInitData` (new_game.c) — static array of the 159 setflags of
 * `EventScript_ResetAllMapFlags`, generated ResetAllBerries, trainerId, money,
 * PC items, Slateport City trends. The full mirror home (file) now exists:
 * `src/new_game.ts` (`NewGameInitData`, exact order new_game.c:149-207), and
 * `EventScript_ResetAllMapFlags` ACTUALLY runs in the byte-VM
 * (RunScriptImmediately — the bytecode image is loaded by the boot before
 * decideBootMode). The harness duplicates were removed.
 *
 * `NewGameInit` remains the entry point called by boot-mode.ts (3 sites).
 */

import { NewGameInitData } from '../../new_game';

/** Full seeding of a new game = 1:1 `NewGameInitData` (new_game.c:149). */
export function NewGameInit(): void {
  NewGameInitData();
  console.log('[new-game-flags] NewGameInitData 1:1 executed (new_game.c:149-207)');
}
