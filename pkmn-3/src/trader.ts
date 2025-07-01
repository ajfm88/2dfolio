/**
 * trader.ts — Strict 1:1 port (PARTIAL mirror) of `src/trader.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/trader.c`.
 *
 * Scope ported: the new-game SEEDING (`TraderSetup`, called by
 * `SetupTrader` → `SetMauvilleOldMan`) + `Trader_ResetFlag`. The decoration
 * trade menu (CreateAvailableDecorationsMenu and the Task_*
 * chain) = later workstream (coupled to the menu/decoration UI).
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { gGameLanguage } from './main';
import { NUM_TRADER_ITEMS } from '../include/constants/global';
import {
  DECOR_DUSKULL_DOLL, DECOR_BALL_CUSHION, DECOR_TIRE, DECOR_PRETTY_FLOWERS,
} from '../include/constants/decorations';

/** 1:1 decomp `sDefaultTraderNames[NUM_TRADER_ITEMS]` (trader.c:18-24) =
 *  gText_Tristan/Philip/Dennis/Roberto — ROM strings (pokeemerald strings.c:570-573,
 *  text quoted 1:1, not a derivable enum). */
const sDefaultTraderNames: readonly string[] = [
  'TRISTAN',  // gText_Tristan
  'PHILIP',   // gText_Philip
  'DENNIS',   // gText_Dennis
  'ROBERTO',  // gText_Roberto
];

/** 1:1 decomp `sDefaultTraderDecorations[NUM_TRADER_ITEMS]` (trader.c:26-32). */
const sDefaultTraderDecorations: readonly number[] = [
  DECOR_DUSKULL_DOLL,
  DECOR_BALL_CUSHION,
  DECOR_TIRE,
  DECOR_PRETTY_FLOWERS,
];

// 1:1 decomp constants/mauville_old_man.h:6 (importing mauville_old_man.ts here
// would create a cycle trader ↔ mauville_old_man — same value, same name).
const MAUVILLE_MAN_TRADER = 2;

/** 1:1 decomp `void TraderSetup(void)` (trader.c:34-48). */
export function TraderSetup(): void {
  const playerNames: string[] = [];
  const decorations: number[] = [];
  const language: number[] = [];
  for (let i = 0; i < NUM_TRADER_ITEMS; i++) {
    playerNames.push(sDefaultTraderNames[i]);          // 1:1 :44 StringCopy
    decorations.push(sDefaultTraderDecorations[i]);    // 1:1 :45
    language.push(gGameLanguage);                      // 1:1 :46 GAME_LANGUAGE
  }
  gSaveBlock1Ptr.oldMan = {
    id: MAUVILLE_MAN_TRADER,
    kind: 'trader',
    alreadyTraded: 0,   // 1:1 :40 trader->alreadyTraded = FALSE
    playerNames,
    decorations,
    language,
  };
}

/** 1:1 decomp `void Trader_ResetFlag(void)` (trader.c:50-54). */
export function Trader_ResetFlag(): void {
  const om = gSaveBlock1Ptr.oldMan;
  if (om && om.kind === 'trader') om.alreadyTraded = 0;
}
