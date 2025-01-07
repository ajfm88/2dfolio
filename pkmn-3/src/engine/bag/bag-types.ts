/**
 * bag-types.ts — Pure foundation: types + constants + pure functions of the bag.
 *
 * Source of truth (= 1:1 EXACT):
 *   - `refs/pokeemeraude/include/constants/global.h`
 *     BAG_ITEMS_COUNT=30, BAG_POKEBALLS_COUNT=16, BAG_TMHM_COUNT=64,
 *     BAG_BERRIES_COUNT=46, BAG_KEYITEMS_COUNT=30.
 *
 * ⚠️ Foundation module: ZERO imports (= lets save-system /
 * save-blocks / bag.ts pull it in without an ESM cycle). The runtime functions (AddBagItem, etc.)
 * that need gSaveBlock1Ptr stay in `bag.ts`.
 */

/** 1:1 decomp `struct ItemSlot { u16 itemId; u16 quantity; }`. Empty itemKey = ITEM_NONE. */
export interface ItemSlot {
  itemKey: string;
  quantity: number;
}

/** 1:1 decomp `struct BagPocket` (= 5 instances in gBagPockets[]). */
export interface Bag {
  items: ItemSlot[];      // POCKET_ITEMS — 30 slots, max 99/slot
  pokeBalls: ItemSlot[];  // POCKET_POKE_BALLS — 16 slots, max 99/slot
  tmHm: ItemSlot[];       // POCKET_TM_HM — 64 slots, max 99/slot, no dup
  berries: ItemSlot[];    // POCKET_BERRIES — 46 slots, max 999/slot, no dup
  keyItems: ItemSlot[];   // POCKET_KEY_ITEMS — 30 slots, max 1/slot
}

// ─── Constants 1:1 decomp ────────────────────────────────────────────────────

export const BAG_ITEMS_COUNT = 30;
export const BAG_POKEBALLS_COUNT = 16;
export const BAG_TMHM_COUNT = 64;
export const BAG_BERRIES_COUNT = 46;
export const BAG_KEYITEMS_COUNT = 30;

/** 1:1 decomp `include/constants/item.h:12-17` pocket IDs. */
export const ITEMS_POCKET = 0;
export const BALLS_POCKET = 1;
export const TMHM_POCKET = 2;
export const BERRIES_POCKET = 3;
export const KEYITEMS_POCKET = 4;
export const POCKETS_COUNT = 5;

/** 1:1 decomp `struct BagPocket` (= item.h:21-24):
 *    struct BagPocket { struct ItemSlot *itemSlots; u8 capacity; };
 *  `gBagPockets[POCKETS_COUNT]` is a global EWRAM array pointing to the
 *  `gSaveBlock1Ptr->bagPocket_*` arrays. Wired by `SetBagItemsPointers()`. */
export interface BagPocket {
  itemSlots: ItemSlot[];
  capacity: number;
}

// ─── Foundation helpers ──────────────────────────────────────────────────────

/** Helper: creates an array of N empty ItemSlots. */
export function emptyItemSlots(n: number): ItemSlot[] {
  return Array.from({ length: n }, () => ({ itemKey: '', quantity: 0 }));
}

/** Builds an empty bag with the decomp capacities (= every slot itemKey:''). */
export function emptyBag(): Bag {
  return {
    items: emptyItemSlots(BAG_ITEMS_COUNT),
    pokeBalls: emptyItemSlots(BAG_POKEBALLS_COUNT),
    tmHm: emptyItemSlots(BAG_TMHM_COUNT),
    berries: emptyItemSlots(BAG_BERRIES_COUNT),
    keyItems: emptyItemSlots(BAG_KEYITEMS_COUNT),
  };
}

/** Migration: merges an existing (possibly old) bag with emptyBag(). */
export function migrateBag(existing: Partial<Bag> | undefined): Bag {
  const empty = emptyBag();
  if (!existing) return empty;
  const fix = (cur: ItemSlot[] | undefined, n: number): ItemSlot[] => {
    const arr = (cur ?? []).map(s => ({ itemKey: s.itemKey ?? '', quantity: s.quantity ?? 0 }));
    while (arr.length < n) arr.push({ itemKey: '', quantity: 0 });
    return arr.slice(0, n);
  };
  return {
    items: fix(existing.items, BAG_ITEMS_COUNT),
    pokeBalls: fix(existing.pokeBalls, BAG_POKEBALLS_COUNT),
    tmHm: fix(existing.tmHm, BAG_TMHM_COUNT),
    berries: fix(existing.berries, BAG_BERRIES_COUNT),
    keyItems: fix(existing.keyItems, BAG_KEYITEMS_COUNT),
  };
}
