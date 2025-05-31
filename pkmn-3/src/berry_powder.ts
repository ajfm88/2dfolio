/**
 * berry_powder.ts — Strict 1:1 port (PARTIAL mirror) of `src/berry_powder.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/berry_powder.c`.
 *
 * Scope ported: `SetBerryPowder` + `DecryptBerryPowder` (used by the
 * new-game seeding ResetMiniGamesRecords + the Berry Powder specials of the
 * registry). The Berry Crush minigame = link feature, later workstream.
 *
 * NB: the "powder" is XOR-ed with SB2.encryptionKey (GBA anti-cheat).
 * NewGameInitData sets encryptionKey = 0 and our port never re-encrypts
 * (ApplyNewEncryptionKey* not ported) → XOR 0 = identity in practice, but the
 * body stays the real one.
 */

import { gSaveBlock2Ptr } from './engine/save/save-block-state';

/** 1:1 decomp `u32 DecryptBerryPowder(u32 *powder)` (berry_powder.c:128-131). */
export function DecryptBerryPowder(powder: number): number {
  return (powder ^ (gSaveBlock2Ptr.encryptionKey ?? 0)) >>> 0;
}

/** 1:1 decomp `void SetBerryPowder(u32 *powder, u32 amount)` (berry_powder.c:133-136):
 *  *powder = amount ^ encryptionKey. The decomp's "pointer" always targets
 *  `gSaveBlock2Ptr->berryCrush.berryPowderAmount` (only site) → writes this field. */
export function SetBerryPowder(amount: number): void {
  gSaveBlock2Ptr.berryCrush.berryPowderAmount = (amount ^ (gSaveBlock2Ptr.encryptionKey ?? 0)) >>> 0;
}
