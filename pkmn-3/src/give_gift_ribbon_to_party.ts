/**
 * give_gift_ribbon_to_party.ts — 1:1 STRICT mirror of
 * `refs/pokeemeraude/src/give_gift_ribbon_to_party.c`.
 *
 * Gives a gift ribbon (MARINE..WORLD) to every non-egg Pokémon in the party,
 * stores the ribbon id in `gSaveBlock1Ptr->giftRibbons[index]`, and sets
 * `FLAG_SYS_RIBBON_GET` if at least one mon received it.
 *
 * Depends on the ribbon infrastructure ported in party-storage.ts (SetMonData cases 72-78).
 * NB: not yet called (the calling script is not ported) — explicit debt,
 *      the file lives in its 1:1 mirror as in the decomp.
 */

import {
  gPlayerParty, GetMonData, SetMonData, PARTY_SIZE,
  MON_DATA_SPECIES, MON_DATA_SANITY_IS_EGG,
  MON_DATA_MARINE_RIBBON, MON_DATA_LAND_RIBBON, MON_DATA_SKY_RIBBON,
  MON_DATA_COUNTRY_RIBBON, MON_DATA_NATIONAL_RIBBON, MON_DATA_EARTH_RIBBON,
  MON_DATA_WORLD_RIBBON,
} from './engine/battle/party-storage';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { FlagSet } from './engine/script/script-vars';

/** 1:1 decomp `GIFT_RIBBONS_COUNT` (include/constants/global.h). */
const GIFT_RIBBONS_COUNT = 11;
/** 1:1 decomp `MAX_GIFT_RIBBON` (include/constants/pokemon.h). */
const MAX_GIFT_RIBBON = 64;

/** 1:1 decomp `sGiftRibbonsMonDataIds[GIFT_RIBBONS_COUNT - 4]`
 *  (give_gift_ribbon_to_party.c:7-12) = the 7 MON_DATA of the gift ribbons. */
const sGiftRibbonsMonDataIds: number[] = [
  MON_DATA_MARINE_RIBBON, MON_DATA_LAND_RIBBON, MON_DATA_SKY_RIBBON,
  MON_DATA_COUNTRY_RIBBON, MON_DATA_NATIONAL_RIBBON, MON_DATA_EARTH_RIBBON,
  MON_DATA_WORLD_RIBBON,
];

/** 1:1 decomp `GiveGiftRibbonToParty(u8 index, u8 ribbonId)`
 *  (give_gift_ribbon_to_party.c:14-38). */
export function GiveGiftRibbonToParty(index: number, ribbonId: number): void {
  let gotRibbon = false;

  if (index < GIFT_RIBBONS_COUNT && ribbonId <= MAX_GIFT_RIBBON) {
    if (gSaveBlock1Ptr.giftRibbons) gSaveBlock1Ptr.giftRibbons[index] = ribbonId;
    for (let i = 0; i < PARTY_SIZE; i++) {
      const mon = gPlayerParty[i];
      // 1:1 decomp: species != 0 && not an egg.
      if (GetMonData(mon, MON_DATA_SPECIES) !== 0 && GetMonData(mon, MON_DATA_SANITY_IS_EGG) === 0) {
        // 1:1 decomp `SetMonData(mon, array[index], &data=1)`. (index >= 7 = over-read
        // on the decomp side; here undefined → safe no-op; the callers pass 0-6.)
        const dataId = sGiftRibbonsMonDataIds[index];
        if (dataId !== undefined) SetMonData(mon, dataId, 1);
        gotRibbon = true;
      }
    }
    if (gotRibbon) FlagSet('FLAG_SYS_RIBBON_GET');
  }
}
