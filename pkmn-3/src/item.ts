// src/item.ts — 1:1 home file for the decomp `src/item.c` (gItems accessors).
// Decycled from decomp-bridge.ts (spine-decycle, peripherals): these accessors
// read the items data table (data-tables.ts); the bridge was only a relay.
import {
  getItemName as _getItemName,
  getItem as _getItem,
  getItemDescriptionText as _getItemDesc,
  getItemKeyById as _getItemKeyById,
} from '../harness/runtime/data-tables';
import { resolveDecompConstant as _resolveDecompConstant } from '../harness/runtime/decomp-constants';
import { sTMHMMoves as _sTMHMMoves } from './data/party_menu';

/** items.json key of a numeric itemId (= the project's move-named model:
 *  "ITEM_TM_FOCUS_PUNCH" for TM01, "ITEM_HM_CUT" for HM01) — mirror of
 *  bag-pockets.slotItemId, which goes the other way. getItemKeyById does
 *  numeric → enum-numbered ("ITEM_TM01") via constants.items reverse;
 *  then we convert to move-named via sTMHMMoves (= items.json key).
 *  Without that, getItem("ITEM_TM01") misses (items.json only has "ITEM_TM_…").
 *  Exposed as `GetBagItemKey` for RemoveBagItem/AddBagItem/CheckBagHasItem
 *  which expect the items.json KEY (⚠️ the raw getItemKeyById returns
 *  "ITEM_TM01" → CheckBagHasItem misses → RemoveBagItem silent no-op). */
function _itemKeyForLookup(itemId: number): string {
  const enumKey = _getItemKeyById(itemId);
  if (enumKey.startsWith('ITEM_TM') && /^\d+$/.test(enumKey.slice(7))) {
    const tmIdx = parseInt(enumKey.slice(7), 10) - 1; // ITEM_TM01 → 0
    const move = _sTMHMMoves[tmIdx];
    if (move) return 'ITEM_TM_' + move.slice(5); // "MOVE_FOCUS_PUNCH" → "ITEM_TM_FOCUS_PUNCH"
  } else if (enumKey.startsWith('ITEM_HM') && /^\d+$/.test(enumKey.slice(7))) {
    const hmIdx = 50 + parseInt(enumKey.slice(7), 10) - 1; // ITEM_HM01 → 50
    const move = _sTMHMMoves[hmIdx];
    if (move) return 'ITEM_HM_' + move.slice(5);
  }
  return enumKey;
}

/** items.json key (= BAG key) of a numeric itemId — `_itemKeyForLookup`
 *  exposed (TM/HM enum-numbered → move-named). To use for RemoveBagItem/
 *  AddBagItem/CheckBagHasItem (lesson: CheckBagHasItem expects a KEY). */
export function GetBagItemKey(itemId: number): string {
  return _itemKeyForLookup(itemId);
}

/** 1:1 decomp `src/item.c:879 GetItemName(itemId)`:
 *    return gItems[SanitizeItemId(itemId)].name;
 *
 *  Our data table holds the English names. numeric itemId → itemKey via
 *  `_itemKeyForLookup` (= mirror of GetItemDescription, normalises TM/HM
 *  enum-numbered → move-named, handles the other items via getItemKeyById).
 *  The old `ITEM_${id}` matched NO items.json key → returned the raw enum
 *  string (= "13 is selected." instead of "POTION is selected."). */
export function GetItemName(itemId: number | string): string {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItemName(itemKey);
}

/** 1:1 decomp `src/item.c:905 GetItemDescription(itemId)`. BEFORE: `ITEM_${id}`
 *  produced "ITEM_331" → getItem misses (items.json keys = enum-name, not
 *  numeric stringified) → empty desc. For TM/HM: items.json uses
 *  move-named keys ("ITEM_TM_FOCUS_PUNCH") ≠ decomp enum ("ITEM_TM01") →
 *  conversion via _itemKeyForLookup (= mirror of slotItemId, 1:1-faithful). */
export function GetItemDescription(itemId: number | string): string {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  const item = _getItem(itemKey);
  if (!item) return '';
  return _getItemDesc(item.descriptionLabel ?? '');
}

/** 1:1 decomp `src/item.c:910 GetItemImportance(itemId)`:
 *    return gItems[SanitizeItemId(itemId)].importance;
 *  Set to 1 for all the KEY ITEMS + the 8 HMs (= "unique items with infinite
 *  use" — no quantity shown, never discardable, can be
 *  registered to SELECT). items.json normalised via _itemKeyForLookup
 *  (= TM/HM enum-numbered → move-named, mirror of GetItemDescription). */
export function GetItemImportance(itemId: number | string): number {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItem(itemKey)?.importance ?? 0;
}

/** 1:1 decomp `src/item.c GetItemFieldFunc(itemId)`:
 *    return gItems[SanitizeItemId(itemId)].fieldUseFunc;
 *  Our TS returns the NAME of the handler (= string from items.json) — the
 *  dispatcher `ItemMenu_UseOutOfBattle` then routes to the TS impl. */
export function GetItemFieldFunc(itemId: number | string): string | null {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItem(itemKey)?.fieldUseFunc ?? null;
}

/** 1:1 decomp `src/item.c:941 GetItemBattleFunc(itemId)`:
 *    return gItems[SanitizeItemId(itemId)].battleUseFunc;
 *  EXACT mirror of `GetItemFieldFunc`: returns the NAME of the handler (string
 *  items.json = the `battleUseFunc` function pointer on the decomp side). The
 *  dispatcher `ItemMenu_UseInBattle` (item_menu.ts) routes this name to the TS impl
 *  (`ItemUseInBattle_*` of item_use.ts). null = no use in battle. */
export function GetItemBattleFunc(itemId: number | string): string | null {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItem(itemKey)?.battleUseFunc ?? null;
}

/** 1:1 decomp `src/item.c GetItemType(itemId)`:
 *    return gItems[SanitizeItemId(itemId)].type;
 *  Our TS returns the NAME of the type (= string `ITEM_USE_PARTY_MENU` etc.). */
export function GetItemType(itemId: number | string): string {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItem(itemKey)?.type ?? '';
}

/** 1:1 decomp `src/item.c GetItemSecondaryId(itemId)`. */
export function GetItemSecondaryId(itemId: number | string): string | null {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItem(itemKey)?.secondaryId ?? null;
}

/** 1:1 decomp `src/item.c GetItemPrice(itemId)`:
 *    return gItems[SanitizeItemId(itemId)].price;
 *  Base purchase price (the Poké Mart shifts it `>> IsPokeNewsActive(SLATEPORT)`).
 *  The data comes from items.json (`price`), mirror of `gItems[].price`. */
export function GetItemPrice(itemId: number | string): number {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItem(itemKey)?.price ?? 0;
}

/** 1:1 decomp `src/item.c GetItemPocket(itemId)`:
 *    return gItems[SanitizeItemId(itemId)].pocket;
 *  The decomp returns a u8 (enum POCKET_*); our data table stores the NAME
 *  ("POCKET_ITEMS", "POCKET_TM_HM"…) → we return the string (the shop compares
 *  `=== 'POCKET_TM_HM'` to display the move name of the TM/HM). */
export function GetItemPocket(itemId: number | string): string {
  const itemKey = typeof itemId === 'number' ? _itemKeyForLookup(itemId) : itemId;
  return _getItem(itemKey)?.pocket ?? '';
}

// ─── Hold effects 1:1 (item.c:895-905) — formerly `engine/battle/data/item-hold-effects` ──
// Equivalent `gItems[].holdEffect`/`holdEffectParam`: precomputed arrays
// indexed by u16 itemId (combat hot path — GetItemHoldEffect is called on
// every check of a held item), filled once at boot from items.json
// (= extracted data/items.h) by `loadItemHoldEffects` (harness/main.ts).

interface _RawItemHoldData {
  holdEffect?: string;
  holdEffectParam?: number;
}

let _holdEffects: number[] = [];
let _holdEffectParams: number[] = [];
let _holdEffectsLoaded = false;

/** 1:1 decomp `u8 GetItemHoldEffect(u16 itemId)` (item.c:895):
 *    return gItems[SanitizeItemId(itemId)].holdEffect; */
export function GetItemHoldEffect(itemId: number): number {
  return _holdEffects[itemId] ?? 0;
}

/** 1:1 decomp `u8 GetItemHoldEffectParam(u16 itemId)` (item.c:~900):
 *    return gItems[SanitizeItemId(itemId)].holdEffectParam; */
export function GetItemHoldEffectParam(itemId: number): number {
  return _holdEffectParams[itemId] ?? 0;
}

/** Populates the holdEffect/holdEffectParam arrays from public/decomp/em/items.json
 *  (HOLD_EFFECT_* resolved via decomp-constants). Called at boot (harness/main.ts). */
export async function loadItemHoldEffects(): Promise<void> {
  if (_holdEffectsLoaded) return;
  try {
    const resp = await fetch('/decomp/em/items.json');
    if (!resp.ok) {
      console.warn(`[item-hold-effects] fetch failed: ${resp.status}`);
      return;
    }
    const raw = await resp.json() as Record<string, _RawItemHoldData>;
    const maxId = 378; // ITEM_ENIGMA_BERRY is one of the last ones, margin.
    _holdEffects = new Array(maxId).fill(0);
    _holdEffectParams = new Array(maxId).fill(0);
    for (const [itemName, data] of Object.entries(raw)) {
      const id = _resolveDecompConstant(itemName);
      if (typeof id !== 'number' || id < 0 || id >= maxId) continue;
      if (data.holdEffect) {
        const eff = _resolveDecompConstant(data.holdEffect);
        if (typeof eff === 'number') _holdEffects[id] = eff;
      }
      if (data.holdEffectParam !== undefined) {
        _holdEffectParams[id] = data.holdEffectParam;
      }
    }
    _holdEffectsLoaded = true;
    console.log(`[item-hold-effects] loaded ${Object.keys(raw).length} items`);
  } catch (e) {
    console.error('[item-hold-effects] load failed', e);
  }
}

/** Exposed for devtools. */
(globalThis as Record<string, unknown>).__itemHoldEffectsData = {
  get: (itemId: number) => ({
    holdEffect: GetItemHoldEffect(itemId),
    holdEffectParam: GetItemHoldEffectParam(itemId),
  }),
  isLoaded: () => _holdEffectsLoaded,
};

// ─── Bag pockets 1:1 (item.c:590-640) — formerly `engine/bag/bag-pockets.ts` ────
// 1:1 adapter `gBagPockets` (option (b), validated by the user): the decomp
// `struct BagPocket gBagPockets[5]` = `{ ItemSlot{u16 itemId,u16 quantity}
// itemSlots[]; u8 capacity }`. Our persistence (gSaveBlock1Ptr.bag, bag.ts)
// stores the pockets as `ItemSlot{itemKey:string, quantity}[]` ('' = empty).
// This section materialises the decomp shape: item_menu reads `itemSlots[i]` /
// `capacity` EXACTLY as the decomp does; the itemKey↔itemId translation is
// CONFINED here (slotItemId = the reverse of GetBagItemKey above).
// 1:1-sem assumed: `GetBagItemQuantity` de-XORs (encryptionKey); our model
// stores the quantity IN THE CLEAR (decided in bag.ts) → `_qty(slot) = slot.quantity`.
import { gBagPockets, ITEMS_POCKET } from './engine/bag/bag';
import { getItemId as _getItemId } from '../harness/runtime/data-tables';
import type { ItemSlot } from './engine/bag/bag';

/** decomp pocketId (0..4) → live `ItemSlot[]` array of the pocket. 1:1 strict
 *  `&gBagPockets[pocketId].itemSlots` (in-place mutations = persisted). */
export function getBagPocketSlots(pocketId: number): ItemSlot[] {
  const idx = (pocketId >= 0 && pocketId < 5) ? pocketId : ITEMS_POCKET;
  return gBagPockets[idx].itemSlots;
}

/** capacity 1:1 `gBagPockets[pocketId].capacity`. */
export function getBagPocketCapacity(pocketId: number): number {
  return getBagPocketSlots(pocketId).length;
}

/** Canonical 1:1 itemId of a slot (`slot->itemId`). '' → ITEM_NONE(0).
 *  TM/HM move-named (`ITEM_TM_FOCUS_PUNCH`) → numbered enum via the 1:1 order of
 *  sTMHMMoves (50 TMs then 8 HMs) → canonical itemId. */
export function slotItemId(slot: ItemSlot): number {
  const k = slot.itemKey;
  if (!k) return 0;
  if (k.startsWith('ITEM_TM_') || k.startsWith('ITEM_HM_')) {
    const moveKey = 'MOVE_' + k.slice(8); // after "ITEM_TM_" / "ITEM_HM_"
    const idx = _sTMHMMoves.indexOf(moveKey);
    if (idx >= 0) {
      const numbered = idx < 50
        ? `ITEM_TM${String(idx + 1).padStart(2, '0')}`
        : `ITEM_HM${String(idx - 50 + 1).padStart(2, '0')}`;
      return _getItemId(numbered);
    }
  }
  return _getItemId(k);
}

/** 1:1-sem `GetBagItemQuantity(&slot.quantity)` (quantity in the clear). */
function _qty(slot: ItemSlot): number {
  return slot.quantity;
}

/** 1:1 decomp `MoveItemSlotInList(itemSlots, from, to)` (item.c:640):
 *  save firstSlot; if to>from → to-- then shift left; otherwise shift right;
 *  slots[to]=firstSlot. Used by item_menu / player_pc (SELECT swap). */
export function MoveItemSlotInList(slots: ItemSlot[], from: number, to_: number): void {
  let to = to_;
  if (from === to) return;
  const firstSlot: ItemSlot = { itemKey: slots[from].itemKey, quantity: slots[from].quantity };
  if (to > from) {
    to--;
    for (let i = from; i < to; i++) {
      slots[i].itemKey = slots[i + 1].itemKey;
      slots[i].quantity = slots[i + 1].quantity;
    }
  } else {
    for (let i = from; i > to; i--) {
      slots[i].itemKey = slots[i - 1].itemKey;
      slots[i].quantity = slots[i - 1].quantity;
    }
  }
  slots[to].itemKey = firstSlot.itemKey;
  slots[to].quantity = firstSlot.quantity;
}

/** 1:1 decomp `SwapItemSlots` (item.c:600): SWAP(*a,*b,temp). */
function SwapItemSlots(slots: ItemSlot[], a: number, b: number): void {
  const tKey = slots[a].itemKey, tQty = slots[a].quantity;
  slots[a].itemKey = slots[b].itemKey; slots[a].quantity = slots[b].quantity;
  slots[b].itemKey = tKey; slots[b].quantity = tQty;
}

/** 1:1 decomp `CompactItemsInBagPocket` (item.c:606-618): empty slots moved to the end
 *  of the pocket (exact O(n²) bubble). */
export function CompactItemsInBagPocket(pocketId: number): void {
  const slots = getBagPocketSlots(pocketId);
  const capacity = slots.length;
  let i: number, j: number;
  for (i = 0; i < capacity - 1; i++) {
    for (j = i + 1; j < capacity; j++) {
      if (_qty(slots[i]) === 0)
        SwapItemSlots(slots, i, j);
    }
  }
}

/** 1:1 decomp `SortBerriesOrTMHMs` (item.c:620-638): sort by ascending itemId
 *  the non-empty slots + empty ones at the end (exact O(n²) selection). */
export function SortBerriesOrTMHMs(pocketId: number): void {
  const slots = getBagPocketSlots(pocketId);
  const capacity = slots.length;
  let i: number, j: number;
  for (i = 0; i < capacity - 1; i++) {
    for (j = i + 1; j < capacity; j++) {
      if (_qty(slots[i]) !== 0) {
        if (_qty(slots[j]) === 0)
          continue;
        if (slotItemId(slots[i]) <= slotItemId(slots[j]))
          continue;
      }
      SwapItemSlots(slots, i, j);
    }
  }
}

/** 1:1 decomp `BagGetItemIdByPocketPosition` (item.c:590):
 *  `return gBagPockets[pocketId - 1].itemSlots[pocketPos].itemId;`. */
export function BagGetItemIdByPocketPosition(pocketId: number, pocketPos: number): number {
  return slotItemId(getBagPocketSlots(pocketId - 1)[pocketPos]);
}

/** 1:1 decomp `BagGetQuantityByPocketPosition` (item.c:595). */
export function BagGetQuantityByPocketPosition(pocketId: number, pocketPos: number): number {
  return _qty(getBagPocketSlots(pocketId - 1)[pocketPos]);
}


// ─── PC items 1:1 (item.c:443-558) — formerly engine/pokemon/pc-items.ts (batch 11c) ──
// gSaveBlock1Ptr->pcItems: 50 slots, max 999/slot, flat (no pockets),
// quantity in the clear. itemKey string = ITEM_NONE when ''.
import { gSaveBlock1Ptr as _gSaveBlock1Ptr_PCI } from './engine/save/save-block-state';

/** 1:1 decomp `include/constants/global.h:PC_ITEMS_COUNT`. */
export const PC_ITEMS_COUNT = 50;

/** 1:1 decomp `include/constants/items.h:MAX_PC_ITEM_CAPACITY`. */
export const MAX_PC_ITEM_CAPACITY = 999;

/** 1:1 decomp `static u16 GetPCItemQuantity(u16 *quantity)`. No XOR for the PC. */
function _getPCItemQuantity(slot: ItemSlot): number {
  return slot.quantity;
}

/** 1:1 decomp `static void SetPCItemQuantity(u16 *quantity, u16 newValue)`. */
function _setPCItemQuantity(slot: ItemSlot, value: number): void {
  slot.quantity = value;
}

/** 1:1 decomp `static s32 FindFreePCItemSlot(void)` (item.c:454-464):
 *    for (i = 0; i < PC_ITEMS_COUNT; i++)
 *        if (_gSaveBlock1Ptr_PCI->pcItems[i].itemId == ITEM_NONE)
 *            return i;
 *    return -1;
 */
function _findFreePCItemSlot(): number {
  const pcItems = _gSaveBlock1Ptr_PCI.pcItems;
  for (let i = 0; i < PC_ITEMS_COUNT; i++) {
    if (!pcItems[i].itemKey) return i;
  }
  return -1;
}

/** 1:1 decomp `u8 CountUsedPCItemSlots(void)` (item.c:466-477). */
export function CountUsedPCItemSlots(): number {
  const pcItems = _gSaveBlock1Ptr_PCI.pcItems;
  let used = 0;
  for (let i = 0; i < PC_ITEMS_COUNT; i++) {
    if (pcItems[i].itemKey) used++;
  }
  return used;
}

/** 1:1 decomp `bool8 CheckPCHasItem(u16 itemId, u16 count)` (item.c:479-489). */
export function CheckPCHasItem(itemKey: string, count: number): boolean {
  const pcItems = _gSaveBlock1Ptr_PCI.pcItems;
  for (let i = 0; i < PC_ITEMS_COUNT; i++) {
    if (pcItems[i].itemKey === itemKey && _getPCItemQuantity(pcItems[i]) >= count) {
      return true;
    }
  }
  return false;
}

/** 1:1 decomp `bool8 AddPCItem(u16 itemId, u16 count)` (item.c:491-546).
 *
 *  Algorithm:
 *    1. Temporary copy of the pcItems (= newItems)
 *    2. For each slot holding this itemId: add count up to MAX_PC_ITEM_CAPACITY,
 *       overflow into the next slot
 *    3. If count > 0 afterwards, find an empty slot and put the remaining into it
 *    4. If no empty slot → return FALSE (= failure)
 *    5. Commit the temporary copy to pcItems and return TRUE
 *
 *  Our port uses itemKey (string) instead of u16 itemId. Empty string = ITEM_NONE.
 */
export function AddPCItem(itemKey: string, count: number): boolean {
  // 1:1 decomp: AllocZeroed + memcpy to stage the change. In TS we stage
  // in a local array + commit at the end.
  const newItems: ItemSlot[] = _gSaveBlock1Ptr_PCI.pcItems.map((s: ItemSlot) => ({
    itemKey: s.itemKey,
    quantity: s.quantity,
  }));

  // Use any item slots that already contain this item.
  for (let i = 0; i < PC_ITEMS_COUNT; i++) {
    if (newItems[i].itemKey === itemKey) {
      const ownedCount = _getPCItemQuantity(newItems[i]);
      if (ownedCount + count <= MAX_PC_ITEM_CAPACITY) {
        _setPCItemQuantity(newItems[i], ownedCount + count);
        _commitPCItems(newItems);
        return true;
      }
      count += ownedCount - MAX_PC_ITEM_CAPACITY;
      _setPCItemQuantity(newItems[i], MAX_PC_ITEM_CAPACITY);
      if (count === 0) {
        _commitPCItems(newItems);
        return true;
      }
    }
  }

  // Put any remaining items into a new item slot.
  if (count > 0) {
    // Find via newItems (= stage), not via gameState (= before commit).
    let freeSlot = -1;
    for (let i = 0; i < PC_ITEMS_COUNT; i++) {
      if (!newItems[i].itemKey) { freeSlot = i; break; }
    }
    if (freeSlot === -1) {
      // 1:1 decomp: Free(newItems) + return FALSE — no free slot.
      return false;
    }
    newItems[freeSlot].itemKey = itemKey;
    _setPCItemQuantity(newItems[freeSlot], count);
  }

  _commitPCItems(newItems);
  return true;
}

/** 1:1 decomp `void RemovePCItem(u8 index, u16 count)` (item.c:548-556). */
export function RemovePCItem(index: number, count: number): void {
  const pcItems = _gSaveBlock1Ptr_PCI.pcItems;
  pcItems[index].quantity -= count;
  if (pcItems[index].quantity === 0) {
    pcItems[index].itemKey = '';  // = ITEM_NONE
    CompactPCItems();
  }
}

/** 1:1 decomp `void CompactPCItems(void)` (item.c:558-575). Compacts the slots
 *  by pushing the ITEM_NONE ones to the end. */
export function CompactPCItems(): void {
  const pcItems = _gSaveBlock1Ptr_PCI.pcItems;
  for (let i = 0; i < PC_ITEMS_COUNT - 1; i++) {
    for (let j = i + 1; j < PC_ITEMS_COUNT; j++) {
      if (!pcItems[i].itemKey) {
        const temp = pcItems[i];
        pcItems[i] = pcItems[j];
        pcItems[j] = temp;
      }
    }
  }
}

/** 1:1 decomp `void ClearItemSlots(struct ItemSlot *itemSlots, u8 itemCount)`
 *  (item.c:443-452). */
export function ClearPCItems(): void {
  const pcItems = _gSaveBlock1Ptr_PCI.pcItems;
  for (let i = 0; i < PC_ITEMS_COUNT; i++) {
    pcItems[i].itemKey = '';
    pcItems[i].quantity = 0;
  }
}

/** Internal helper: commit staging array → _gSaveBlock1Ptr_PCI.pcItems. */
function _commitPCItems(newItems: ItemSlot[]): void {
  const pcItems = _gSaveBlock1Ptr_PCI.pcItems;
  for (let i = 0; i < PC_ITEMS_COUNT; i++) {
    pcItems[i].itemKey = newItems[i].itemKey;
    pcItems[i].quantity = newItems[i].quantity;
  }
}
