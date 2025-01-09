/**
 * bag.ts — 5 pockets ItemSlot[] 1:1 STRICT decomp `src/item.c` + `include/constants/item.h`.
 *
 * Source of truth (= 1:1 EXACT):
 *   - `refs/pokeemeraude/src/item.c:21`:
 *     `EWRAM_DATA struct BagPocket gBagPockets[POCKETS_COUNT] = {0};`
 *   - `refs/pokeemeraude/src/item.c:61-77 SetBagItemsPointers`:
 *     wire `gBagPockets[i].itemSlots = gSaveBlock1Ptr->bagPocket_*` at LoadGameSave.
 *   - `refs/pokeemeraude/src/item.c:243-348 AddBagItem`:
 *     operates on `gBagPockets[pocket].itemSlots[i]` directly.
 *   - `refs/pokeemeraude/src/load_save.c:80`: calls
 *     `SetBagItemsPointers()` post-LoadGameSave.
 *   - `refs/pokeemeraude/include/constants/global.h:1012-1016`:
 *     SaveBlock1 holds 5 separate fields `bagPocket_Items, bagPocket_KeyItems,
 *     bagPocket_PokeBalls, bagPocket_TMHM, bagPocket_Berries`.
 *   - `refs/pokeemeraude/include/constants/item.h:12-17`:
 *     POCKET IDs (= ITEMS_POCKET=0, BALLS_POCKET=1, TMHM_POCKET=2,
 *     BERRIES_POCKET=3, KEYITEMS_POCKET=4, POCKETS_COUNT=5).
 *
 * Pattern 1:1 strict:
 *   - SaveBlock1 holds the 5 separate ItemSlot[] arrays (= the persisted
 *     storage source of the save).
 *   - `gBagPockets[5]` is an EWRAM-style global array with
 *     `{ itemSlots, capacity }` pointing at the SaveBlock1 arrays.
 *   - `SetBagItemsPointers()` is wired at boot + post-LoadGameSave.
 *   - All functions (AddBagItem, RemoveBagItem, etc.) operate on
 *     `gBagPockets[pocketId].itemSlots[i]`, never on `gSaveBlock1Ptr->bagPocket_*`
 *     directly (= 1:1 decomp).
 *
 * The pocket for an itemId comes from `getItem(itemKey).pocket` (= items.json,
 * extracted from items.h `.pocket = POCKET_X` by scripts/extract-items.mjs). We
 * convert the 'POCKET_X' string → pocketId number via `_pocketNameToId`.
 */
// Side-effect import: loads bagFix.ts (= technical ESM shim, just to
// preserve the eager ESM chain save-system → bag → bagFix, which is essential
// at boot. Without it, boot silently stalls after decomp-constants.
// Root cause not identified — investigation deferred. See bagFix.ts for
// the full details of the debt.
import '../bagFix';
import { gSaveBlock1Ptr } from '../save/save-block-state';
import { getItem } from '../../../harness/runtime/data-tables';
import {
  type ItemSlot,
  type BagPocket,
  emptyItemSlots,
  BAG_ITEMS_COUNT, BAG_POKEBALLS_COUNT, BAG_TMHM_COUNT, BAG_BERRIES_COUNT, BAG_KEYITEMS_COUNT,
  ITEMS_POCKET, BALLS_POCKET, TMHM_POCKET, BERRIES_POCKET, KEYITEMS_POCKET, POCKETS_COUNT,
} from './bag-types';

// Re-export types/constants for the existing callers (= compat).
export type { ItemSlot, Bag, BagPocket } from './bag-types';
export {
  emptyBag, migrateBag,
  BAG_ITEMS_COUNT, BAG_POKEBALLS_COUNT, BAG_TMHM_COUNT, BAG_BERRIES_COUNT, BAG_KEYITEMS_COUNT,
  ITEMS_POCKET, BALLS_POCKET, TMHM_POCKET, BERRIES_POCKET, KEYITEMS_POCKET, POCKETS_COUNT,
} from './bag-types';

// ─── 1:1 decomp `EWRAM_DATA struct BagPocket gBagPockets[POCKETS_COUNT]` ─────
// item.c:21. Zero-filled at boot, wired by SetBagItemsPointers().

export const gBagPockets: BagPocket[] = [
  { itemSlots: [], capacity: BAG_ITEMS_COUNT },
  { itemSlots: [], capacity: BAG_POKEBALLS_COUNT },
  { itemSlots: [], capacity: BAG_TMHM_COUNT },
  { itemSlots: [], capacity: BAG_BERRIES_COUNT },
  { itemSlots: [], capacity: BAG_KEYITEMS_COUNT },
];

// ─── 1:1 decomp `SetBagItemsPointers` (item.c:61-77) ─────────────────────────

/** 1:1 decomp `void SetBagItemsPointers(void)` (item.c:61):
 *    gBagPockets[ITEMS_POCKET].itemSlots = gSaveBlock1Ptr->bagPocket_Items;
 *    gBagPockets[ITEMS_POCKET].capacity = BAG_ITEMS_COUNT;
 *    ... same for the 4 other pockets ...
 *
 *  Called by `LoadGameSave` (load_save.c:80) after gSaveBlock1Ptr has been
 *  swapped to the freshly loaded block. Also called at boot init when
 *  gSaveBlock1Ptr is lazy-initialized via `GetSaveBlock1()` (= save-block-state.ts). */
export function SetBagItemsPointers(): void {
  // 1:1 decomp item.c:63-76 — wire the 5 pointers to the SaveBlock1 fields.
  gBagPockets[ITEMS_POCKET].itemSlots = gSaveBlock1Ptr.bagPocket_Items as ItemSlot[];
  gBagPockets[ITEMS_POCKET].capacity = BAG_ITEMS_COUNT;
  gBagPockets[KEYITEMS_POCKET].itemSlots = gSaveBlock1Ptr.bagPocket_KeyItems as ItemSlot[];
  gBagPockets[KEYITEMS_POCKET].capacity = BAG_KEYITEMS_COUNT;
  gBagPockets[BALLS_POCKET].itemSlots = gSaveBlock1Ptr.bagPocket_PokeBalls as ItemSlot[];
  gBagPockets[BALLS_POCKET].capacity = BAG_POKEBALLS_COUNT;
  gBagPockets[TMHM_POCKET].itemSlots = gSaveBlock1Ptr.bagPocket_TMHM as ItemSlot[];
  gBagPockets[TMHM_POCKET].capacity = BAG_TMHM_COUNT;
  gBagPockets[BERRIES_POCKET].itemSlots = gSaveBlock1Ptr.bagPocket_Berries as ItemSlot[];
  gBagPockets[BERRIES_POCKET].capacity = BAG_BERRIES_COUNT;
}

// ─── Migration backward-compat (old composite `block1.bag`) ──────────────

/** Migrates a SaveBlock1 loaded from localStorage: converts the old
 *  `block1.bag = { items, pokeBalls, tmHm, berries, keyItems }` composite into
 *  the 5 separate `bagPocket_*` fields (= 1:1 decomp global.h:1012-1016).
 *
 *  Called by `LoadGameSave` after `TryLoadSaveSlot`. Idempotent: if the
 *  separate fields already exist, no-op. */
export function migrateBlock1BagFormat(block1: unknown): unknown {
  if (!block1 || typeof block1 !== 'object') return block1;
  const b = block1 as Record<string, unknown>;
  const fixSlots = (cur: unknown, n: number): ItemSlot[] => {
    const inputArr = Array.isArray(cur) ? cur as Array<Partial<ItemSlot>> : [];
    const arr = inputArr.map(s => ({ itemKey: s?.itemKey ?? '', quantity: s?.quantity ?? 0 }));
    while (arr.length < n) arr.push({ itemKey: '', quantity: 0 });
    return arr.slice(0, n);
  };
  // Old format: block1.bag exists and the separate fields are absent → migrate.
  const hasOldFormat = !!b.bag && typeof b.bag === 'object';
  const hasNewFormat = !!b.bagPocket_Items && Array.isArray(b.bagPocket_Items);
  if (hasOldFormat && !hasNewFormat) {
    const oldBag = b.bag as Record<string, unknown>;
    b.bagPocket_Items = fixSlots(oldBag.items, BAG_ITEMS_COUNT);
    b.bagPocket_KeyItems = fixSlots(oldBag.keyItems, BAG_KEYITEMS_COUNT);
    b.bagPocket_PokeBalls = fixSlots(oldBag.pokeBalls, BAG_POKEBALLS_COUNT);
    b.bagPocket_TMHM = fixSlots(oldBag.tmHm, BAG_TMHM_COUNT);
    b.bagPocket_Berries = fixSlots(oldBag.berries, BAG_BERRIES_COUNT);
    delete b.bag;
    console.log('[bag] migrated old composite block1.bag → 5 separate bagPocket_* fields (1:1 decomp)');
  } else if (!hasNewFormat) {
    // Empty format (= fresh init): init the 5 separate fields.
    b.bagPocket_Items = fixSlots(null, BAG_ITEMS_COUNT);
    b.bagPocket_KeyItems = fixSlots(null, BAG_KEYITEMS_COUNT);
    b.bagPocket_PokeBalls = fixSlots(null, BAG_POKEBALLS_COUNT);
    b.bagPocket_TMHM = fixSlots(null, BAG_TMHM_COUNT);
    b.bagPocket_Berries = fixSlots(null, BAG_BERRIES_COUNT);
  } else {
    // New format present: just ensure capacity (in case of a partial save).
    b.bagPocket_Items = fixSlots(b.bagPocket_Items, BAG_ITEMS_COUNT);
    b.bagPocket_KeyItems = fixSlots(b.bagPocket_KeyItems, BAG_KEYITEMS_COUNT);
    b.bagPocket_PokeBalls = fixSlots(b.bagPocket_PokeBalls, BAG_POKEBALLS_COUNT);
    b.bagPocket_TMHM = fixSlots(b.bagPocket_TMHM, BAG_TMHM_COUNT);
    b.bagPocket_Berries = fixSlots(b.bagPocket_Berries, BAG_BERRIES_COUNT);
  }
  return b;
}

// ─── Pocket name (items.json) → pocketId (1:1 decomp) ──────────────────────

/** 1:1 decomp `enum Pocket` (item.h:11-18). Maps the 'POCKET_X' string
 *  (= items.json extract) → pocketId number (0..4). */
function _pocketNameToId(pocketName: string): number {
  switch (pocketName) {
    case 'POCKET_ITEMS': return ITEMS_POCKET;
    case 'POCKET_POKE_BALLS': return BALLS_POCKET;
    case 'POCKET_TM_HM': return TMHM_POCKET;
    case 'POCKET_BERRIES': return BERRIES_POCKET;
    case 'POCKET_KEY_ITEMS': return KEYITEMS_POCKET;
  }
  return -1;
}

/** For an itemKey, returns the pocketId (= ITEMS_POCKET..KEYITEMS_POCKET) or -1. */
function _getPocketIdForItem(itemKey: string): number {
  if (!itemKey) return -1;
  const item = getItem(itemKey);
  if (!item || !item.pocket || item.pocket === 'POCKET_NONE') return -1;
  return _pocketNameToId(item.pocket);
}

// ─── Constants 1:1 decomp `include/constants/items.h:14-15` ──────────────────

/** 1:1 decomp `MAX_BAG_ITEM_CAPACITY` (= 99). */
const MAX_BAG_ITEM_CAPACITY = 99;
/** 1:1 decomp `MAX_BERRY_CAPACITY` (= 999). */
const MAX_BERRY_CAPACITY = 999;

/** Max capacity of a slot: MAX_BERRY_CAPACITY (999) for berries,
 *  MAX_BAG_ITEM_CAPACITY (99) otherwise (= 1:1 items.h, cf. AddBagItem Pass 2). */
function _slotCapacity(pocketId: number): number {
  return pocketId === BERRIES_POCKET ? MAX_BERRY_CAPACITY : MAX_BAG_ITEM_CAPACITY;
}

// ─── 1:1 decomp API ──────────────────────────────────────────────────────────

/** 1:1 decomp `u16 CountTotalItemQuantityInBag(u16 itemId)` (item.c:676-689):
 *      struct BagPocket *bagPocket = &gBagPockets[GetItemPocket(itemId) - 1];
 *      for (i = 0; i < bagPocket->capacity; i++)
 *          if (bagPocket->itemSlots[i].itemId == itemId)
 *              ownedCount += GetBagItemQuantity(&bagPocket->itemSlots[i].quantity);
 *      return ownedCount;
 *  Sums the quantities of ALL slots holding the same item in its pocket (one
 *  item can occupy several slots, cf. AddBagItem Pass 2 — hence the total and
 *  not a single-slot read). The decomp single-slot accessor
 *  `static u16 GetBagItemQuantity(u16 *quantity)` (XOR decryption, item.c:26)
 *  reduces on our side to a direct read of `slot.quantity` (quantity in
 *  plain, encryptionKey = 0 — deviation already recorded; cf. BagGetQuantityByPocketPosition). */
export function CountTotalItemQuantityInBag(itemKey: string): number {
  const pocketId = _getPocketIdForItem(itemKey);
  if (pocketId < 0) return 0;
  const bagPocket = gBagPockets[pocketId];
  let ownedCount = 0;
  for (let i = 0; i < bagPocket.capacity; i++) {
    const slot = bagPocket.itemSlots[i];
    if (slot && slot.itemKey === itemKey)
      ownedCount += slot.quantity;
  }
  return ownedCount;
}

/** 1:1 decomp `bool8 CheckBagHasItem(u16 itemId, u16 count)` (item.c:134-160):
 *  the decomp accumulates slot by slot with early-return; the boolean result
 *  is equivalent to « total of the slots >= count » → we delegate to the 1:1 counter. */
export function CheckBagHasItem(itemKey: string, count: number): boolean {
  return CountTotalItemQuantityInBag(itemKey) >= count;
}

/** 1:1 decomp `bool8 AddBagItem(u16 itemId, u16 count)` (item.c:243-348).
 *
 *  Algorithm:
 *    1. If TMHM/Berries pocket: check for an existing duplicate slot; otherwise walk
 *       the slots of the same itemId and fill up to the slot cap.
 *    2. If remaining > 0 after pass 1: allocate a new slot (= empty itemId).
 *    3. Return false if capacity is insufficient.
 *
 *  1:1 decomp ROLLBACK-SAFE (item.c:262-340): the decomp works on a COPY
 *  (`newItems = AllocZeroed` + memcpy), and only COMMITS (memcpy into itemSlots) ON
 *  SUCCESS. If the bag is full (failure), it `Free(newItems)` WITHOUT committing →
 *  the bag stays UNCHANGED (all-or-nothing atomicity). We reproduce that via a copy
 *  `work` + final commit. (Before: direct mutation → partial items stayed
 *  added even on failure = item loss/duplication in the edge case.) */
export function AddBagItem(itemKey: string, count: number): boolean {
  const pocketId = _getPocketIdForItem(itemKey);
  if (pocketId < 0) return false;
  const pocket = gBagPockets[pocketId];
  const slotCap = _slotCapacity(pocketId);
  const noDup = (pocketId === TMHM_POCKET || pocketId === BERRIES_POCKET);

  // 1:1 decomp: working copy (= newItems). All the changes are made on it;
  // we only commit to pocket.itemSlots on success (the `return false`s = rollback).
  const work = pocket.itemSlots.map(s => (s ? { itemKey: s.itemKey, quantity: s.quantity } : s));
  let remaining = count;

  // Pass 1: fill the existing slots of the same item (= 1:1 decomp ll.270-307).
  for (let i = 0; i < pocket.capacity; i++) {
    if (remaining === 0) break;
    const slot = work[i];
    if (!slot) continue;
    if (slot.itemKey === itemKey && slot.quantity > 0) {
      const room = slotCap - slot.quantity;
      if (room >= remaining) {
        slot.quantity += remaining;
        remaining = 0;
        break;
      } else {
        if (noDup) return false; // TM/HM + Berries cannot overflow (rollback: work not committed)
        slot.quantity = slotCap;
        remaining -= room;
      }
    }
  }

  // Pass 2: create new slots if some remains to be placed (= 1:1 decomp ll.310-336).
  if (remaining > 0) {
    for (let i = 0; i < pocket.capacity; i++) {
      if (remaining === 0) break;
      const slot = work[i];
      if (!slot) continue;
      if (!slot.itemKey || slot.quantity === 0) {
        slot.itemKey = itemKey;
        if (remaining > slotCap) {
          if (noDup) return false;
          slot.quantity = slotCap;
          remaining -= slotCap;
        } else {
          slot.quantity = remaining;
          remaining = 0;
          break;
        }
      }
    }
  }

  if (remaining > 0) return false; // bag full → NO commit (1:1 rollback, bag unchanged).

  // Success: commit the working copy (= 1:1 decomp `memcpy(itemPocket->itemSlots, newItems)`).
  for (let i = 0; i < pocket.capacity; i++) {
    const dst = pocket.itemSlots[i];
    const src = work[i];
    if (dst && src) { dst.itemKey = src.itemKey; dst.quantity = src.quantity; }
  }
  return true;
}

/** 1:1 decomp `bool8 CheckBagHasSpace(u16 itemId, u16 count)` (item.c:179-241).
 *
 *  Checks, without mutating, whether the bag can hold `count` items of type `itemKey`.
 *  Returns true if OK, false if there is not enough room. */
export function CheckBagHasSpace(itemKey: string, count: number): boolean {
  if (!itemKey) return false;
  const pocketId = _getPocketIdForItem(itemKey);
  if (pocketId < 0) return false;
  // 1:1 decomp :189-191: if (Pyramid bag mode) return CheckPyramidBagHasSpace.
  // Pyramid bag U-tier (Battle Pyramid subsystem) — skipped here. Debt R3 documented.
  const pocket = gBagPockets[pocketId];
  const slotCap = _slotCapacity(pocketId);
  const noDup = (pocketId === TMHM_POCKET || pocketId === BERRIES_POCKET);
  let remaining = count;
  // 1:1 :200-214: check space in the existing slots of the same item.
  for (let i = 0; i < pocket.capacity; i++) {
    const slot = pocket.itemSlots[i];
    if (!slot) continue;
    if (slot.itemKey === itemKey && slot.quantity > 0) {
      const ownedCount = slot.quantity;
      if (ownedCount + remaining <= slotCap) return true;
      if (noDup) return false;
      remaining -= (slotCap - ownedCount);
      if (remaining === 0) break;  // :212 (= should be return TRUE but matches decomp)
    }
  }
  // 1:1 :217-237: check space in the empty slots.
  if (remaining > 0) {
    for (let i = 0; i < pocket.capacity; i++) {
      const slot = pocket.itemSlots[i];
      if (!slot) continue;
      if (!slot.itemKey || slot.quantity === 0) {
        if (remaining > slotCap) {
          if (noDup) return false;
          remaining -= slotCap;
        } else {
          remaining = 0;
          break;
        }
      }
    }
    if (remaining > 0) return false;  // :237 bag full.
  }
  return true;
}

/** 1:1 decomp `bool8 RemoveBagItem(u16 itemId, u16 count)` (item.c:350-441). */
export function RemoveBagItem(itemKey: string, count: number): boolean {
  if (!CheckBagHasItem(itemKey, count)) return false;
  const pocketId = _getPocketIdForItem(itemKey);
  if (pocketId < 0) return false;
  const pocket = gBagPockets[pocketId];
  let remaining = count;
  for (let i = 0; i < pocket.capacity; i++) {
    if (remaining === 0) break;
    const slot = pocket.itemSlots[i];
    if (!slot) continue;
    if (slot.itemKey === itemKey && slot.quantity > 0) {
      const take = Math.min(slot.quantity, remaining);
      slot.quantity -= take;
      remaining -= take;
      if (slot.quantity === 0) slot.itemKey = '';
    }
  }
  return true;
}

/** DEV/DEBUG ONLY: enlarges all the pockets so that they can hold
 *  up to N slots each. Useful for `?debug`, which wants to display ALL the items
 *  of the game (= POCKET_ITEMS has 207 items but BAG_ITEMS_COUNT caps at 30).
 *
 *  ⚠️ NOT 1:1 decomp — reserved for debug mode. The ROM decomp uses the caps
 *  fixes BAG_*_COUNT. */
export function DEBUG_ExpandBagToFit(maxPerPocket = 256): void {
  for (let pocketId = 0; pocketId < POCKETS_COUNT; pocketId++) {
    const pocket = gBagPockets[pocketId];
    while (pocket.itemSlots.length < maxPerPocket) {
      pocket.itemSlots.push({ itemKey: '', quantity: 0 });
    }
    pocket.capacity = pocket.itemSlots.length;
  }
}

/** 1:1 decomp `void CompactItemsInBagPocket(struct BagPocket *pocket)`
 *  (item.c:606-618): remove gaps (= empty slots) by shifting the non-empty
 *  to the front. Preserves the order. */
function _compactPocket(pocket: BagPocket): void {
  const valid = pocket.itemSlots.filter(s => s && s.itemKey && s.quantity > 0);
  for (let i = 0; i < pocket.capacity; i++) {
    if (i < valid.length) {
      pocket.itemSlots[i].itemKey = valid[i].itemKey;
      pocket.itemSlots[i].quantity = valid[i].quantity;
    } else {
      pocket.itemSlots[i].itemKey = '';
      pocket.itemSlots[i].quantity = 0;
    }
  }
}

/** 1:1 decomp `void SortBerriesOrTMHMs(struct BagPocket *bagPocket)`
 *  (item.c:620-638): sort by ascending itemId + remove gaps.
 *  Our items.json is in definition order, so we sort by itemKey
 *  alphabetically (= proxy for the decomp itemId). */
function _sortPocketByItemId(pocket: BagPocket): void {
  const valid = pocket.itemSlots.filter(s => s && s.itemKey && s.quantity > 0);
  valid.sort((a, b) => a.itemKey.localeCompare(b.itemKey));
  for (let i = 0; i < pocket.capacity; i++) {
    if (i < valid.length) {
      pocket.itemSlots[i].itemKey = valid[i].itemKey;
      pocket.itemSlots[i].quantity = valid[i].quantity;
    } else {
      pocket.itemSlots[i].itemKey = '';
      pocket.itemSlots[i].quantity = 0;
    }
  }
}

/** 1:1 decomp `void SortAndCompactBagPocket(u8 pocketId)` (item_menu.c).
 *  Called after each change (= AddBagItem / RemoveBagItem / DoItemSwap)
 *  to normalize the pocket. TMHM + Berries → sort by itemId. Others → compact
 *  (remove gaps). */
export function UpdatePocketItemList(pocketKey: 'items' | 'pokeBalls' | 'tmHm' | 'berries' | 'keyItems'): void {
  let pocketId: number;
  switch (pocketKey) {
    case 'items': pocketId = ITEMS_POCKET; break;
    case 'pokeBalls': pocketId = BALLS_POCKET; break;
    case 'tmHm': pocketId = TMHM_POCKET; break;
    case 'berries': pocketId = BERRIES_POCKET; break;
    case 'keyItems': pocketId = KEYITEMS_POCKET; break;
    default: return;
  }
  const pocket = gBagPockets[pocketId];
  if (pocketId === TMHM_POCKET || pocketId === BERRIES_POCKET) _sortPocketByItemId(pocket);
  else _compactPocket(pocket);
}

/** 1:1 decomp `ClearBag()` (item.c): full reset to empty.
 *  Iterates the 5 pockets via gBagPockets, sets all the slots to empty. */
export function ClearBag(): void {
  for (let pocketId = 0; pocketId < POCKETS_COUNT; pocketId++) {
    const pocket = gBagPockets[pocketId];
    for (let i = 0; i < pocket.capacity; i++) {
      if (pocket.itemSlots[i]) {
        pocket.itemSlots[i].itemKey = '';
        pocket.itemSlots[i].quantity = 0;
      }
    }
  }
}

/** Debug helper: lists the non-empty slots across all pockets. */
export function bagContents(): Array<{ pocket: string; itemKey: string; quantity: number }> {
  const result: Array<{ pocket: string; itemKey: string; quantity: number }> = [];
  const pocketNames = ['POCKET_ITEMS', 'POCKET_POKE_BALLS', 'POCKET_TM_HM', 'POCKET_BERRIES', 'POCKET_KEY_ITEMS'];
  for (let pocketId = 0; pocketId < POCKETS_COUNT; pocketId++) {
    const pocket = gBagPockets[pocketId];
    for (let i = 0; i < pocket.capacity; i++) {
      const slot = pocket.itemSlots[i];
      if (slot && slot.itemKey && slot.quantity > 0) {
        result.push({ pocket: pocketNames[pocketId], itemKey: slot.itemKey, quantity: slot.quantity });
      }
    }
  }
  return result;
}

// ─── Debug exposure (= window.bag) ──────────────────────────────────────────
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).bag = {
    add: AddBagItem,
    remove: RemoveBagItem,
    has: CheckBagHasItem,
    qty: CountTotalItemQuantityInBag,
    list: bagContents,
    clear: ClearBag,
  };
}

// Note: we avoid an `emptyItemSlots` unused warning because it is re-exported here without
// internal use (= used in save-blocks.ts emptySaveBlock1).
void emptyItemSlots;

// ─── Early init: wire gBagPockets at top level (= 1:1 decomp boot) ─────
//
// `GetSaveBlock1()` lazy-init via emptySaveBlock1, which already contains the 5
// separate bagPocket_* fields. SetBagItemsPointers wires them to gBagPockets.
// Also called by LoadGameSave + ResetSaveBlocks (= save-system.ts) after
// each swap.
SetBagItemsPointers();
