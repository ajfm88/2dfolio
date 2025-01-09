/**
 * bagFix.ts — ESM SHIM module technique + getter `bag` debug compat.
 *
 * **NON-1:1 decomp**: the decomp has NO GameState class. It uses
 * `gSaveBlock1Ptr` + `gSaveBlock2Ptr` (globals) + helpers (FlagSet/VarSet/etc)
 * directly. **Engine code: 0 sites use a `gameState.X` class.**
 *
 * This module (= formerly `game-state.ts`, renamed `bagFix.ts` 2026-05-23) is kept
 * for TWO reasons:
 *   1. **Init ESM eager chain**: the `save-system → bag → bagFix` chain
 *      is essential at boot. Without bagFix.ts loading the chain
 *      of full 1:1 helpers, the `main.ts` top level never runs
 *      (= silent boot stall after decomp-constants loaded).
 *      Root cause: a subtle ESM cycle not identified in phaser → scenes →
 *      engine modules. **Investigation deferred**.
 *
 *   2. **Debug compat `window.gameState.bag`**: a composite virtual getter
 *      that exposes the 5 separate fields `gSaveBlock1Ptr.bagPocket_*` as
 *      an object `{ items, keyItems, pokeBalls, tmHm, berries }` for
 *      browser console inspection. The REAL bag = `gBagPockets[]` (1:1
 *      item.c); this getter is only a debug convenience.
 *
 * Investigation: session 2026-05-23 (= attempts at full removal →
 * reproducible boot stall; fix options = architectural refactor of the
 * scenes or a Vite resolver patch — all high risk, deferred).
 *
 * **1:1 helpers to use in the engine code (= zero dependence on this
 * module)**:
 *   - `gSaveBlock1Ptr` / `gSaveBlock2Ptr` (save-block-state.ts)
 *   - `FlagSet/FlagClear/FlagGet/VarSet/VarGet` (script-vars.ts)
 *   - `GetCurrentMap/SetCurrentMap` (load_save.ts)
 *   - `GetDynamicWarp/SetDynamicWarp` (overworld.ts)
 *   - `SaveGame/LoadGameSave/ResetSaveBlocks/HasValidSave` (save-system.ts)
 *   - `GiveMonToPlayer` (pokemon.ts)
 *   - `gBagPockets` + AddBagItem/RemoveBagItem/etc. (bag.ts) ← REAL bag
 *   - `SetObjEventTemplateCoords/GetObjEventTemplateCoords` (load_save.ts;
 *     1:1 overworld.c:490 — modifies `gSaveBlock1Ptr.objectEventTemplates[]`)
 *   - `FlagSet('__ITEM_BALL_TAKEN_<scriptLabel>')` (= 1:1 item ball
 *     respawn flag mechanism of the decomp item_ball scripts)
 */

// ─── Side-effect imports: preserve the ESM eager chain init ────────────────
// (formerly `./pokemon/pokemon` = old 2nd model, dissolved 2026-07-02 → the home
//  pokemon.c `src/pokemon.ts` takes over the eager-loading intent).
import '../pokemon';
import './bag/bag';
import '../save';
import '../load_save';
import './save/save-block-state';
import './script/script-vars';
// (formerly `./field/warp-system`: dissolved into src/overworld.ts — unification batch 16;
//  overworld is already in the main eager chain, nothing left to pull in here.)

import { gSaveBlock1Ptr } from './save/save-block-state';
import type { ItemSlot, Bag } from './bag/bag';

// ─── Debug compat: `window.gameState.bag` ──────────────────────────────────
//
// Composite virtual getter — exposes the 5 separate fields
// `gSaveBlock1Ptr.bagPocket_*` as an object `{ items, keyItems, pokeBalls,
// tmHm, berries }` 1:1 old API. For debug console only (= the code
// engine accesses gBagPockets[] directly).

if (typeof window !== 'undefined') {
  (window as unknown as { gameState: { readonly bag: Bag } }).gameState = {
    get bag(): Bag {
      const b1 = gSaveBlock1Ptr as unknown as Record<string, ItemSlot[]>;
      return {
        items: b1.bagPocket_Items ?? [],
        keyItems: b1.bagPocket_KeyItems ?? [],
        pokeBalls: b1.bagPocket_PokeBalls ?? [],
        tmHm: b1.bagPocket_TMHM ?? [],
        berries: b1.bagPocket_Berries ?? [],
      };
    },
  };
}
