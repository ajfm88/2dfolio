/**
 * decoration_inventory.ts — Strict 1:1 port of the decomp `src/decoration_inventory.c` (159 lines).
 *
 * Source of truth (= EXACT 1:1):
 *   - `refs/pokeemeraude/src/decoration_inventory.c` (159l)
 *   - `refs/pokeemeraude/include/decoration_inventory.h`
 *     `struct DecorationInventory { u8 *items; u8 size; };`
 *     `extern struct DecorationInventory gDecorationInventories[];`
 *   - `refs/pokeemeraude/include/decoration.h`
 *     `enum DecorationCategory { DECORCAT_DESK, ..., DECORCAT_COUNT };`
 *     `struct Decoration { u8 id; u8 name[16]; u8 permission; u8 shape;
 *                          u8 category; u16 price; const u8 *description;
 *                          const u16 *tiles; };`
 *     `extern const struct Decoration gDecorations[];`
 *   - `refs/pokeemeraude/include/constants/decorations.h`
 *     `DECOR_NONE = 0`, `NUM_DECORATIONS = DECOR_REGISTEEL_DOLL = 120`.
 *   - `refs/pokeemeraude/include/global.h:1033-1040` (SaveBlock1):
 *     `decorationDesks[10], decorationChairs[10], decorationPlants[10],
 *      decorationOrnaments[30], decorationMats[30], decorationPosters[10],
 *      decorationDolls[40], decorationCushions[10]`.
 *
 * Strict 1:1 pattern:
 *   - `gDecorationInventories[DECORCAT_COUNT]` is an EWRAM-style global array of
 *     `{ items, size }`. Initialized zero-filled at boot; wired by
 *     `SetDecorationInventoriesPointers()`.
 *   - `items` points directly to `gSaveBlock1Ptr->decoration*` (= a shared array
 *     reference, not a copy) — as in C with `u8 *items = ptr`.
 *     Any mutation `items[i] = X` writes into the SaveBlock1. 1:1 decomp.
 *   - All the functions (Add/Remove/Check/Condense/etc.) operate on
 *     `gDecorationInventories[category].items[i]`, never on
 *     `gSaveBlock1Ptr->decoration*` directly (= 1:1 decomp).
 *
 * 1:1 notes:
 *   - `gDecorations[]` table (= 121 entries in decomp `src/data/decoration/header.h`)
 *     is ported strictly 1:1 in `decoration-data.ts` (direct import below).
 *     Each entry has id/name/permission/shape/category/price/description/tiles.
 *     `description` and `tiles` = string identifiers (resolvable via getString /
 *     asset loader). See `decoration-data.ts` for details.
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { DECOR_NONE } from '../include/constants/decorations';
import {
  ENUM_DecorationCategory,
} from '../include/decoration';
import { gDecorations } from './data/decoration/header';
export { gDecorations };
export type { Decoration } from './data/decoration/header';

// ─── 1:1 decomp enum DecorationCategory (= decoration.h) ─────────────────────

export const DECORCAT_DESK = ENUM_DecorationCategory.DECORCAT_DESK;       // 0
export const DECORCAT_CHAIR = ENUM_DecorationCategory.DECORCAT_CHAIR;     // 1
export const DECORCAT_PLANT = ENUM_DecorationCategory.DECORCAT_PLANT;     // 2
export const DECORCAT_ORNAMENT = ENUM_DecorationCategory.DECORCAT_ORNAMENT; // 3
export const DECORCAT_MAT = ENUM_DecorationCategory.DECORCAT_MAT;         // 4
export const DECORCAT_POSTER = ENUM_DecorationCategory.DECORCAT_POSTER;   // 5
export const DECORCAT_DOLL = ENUM_DecorationCategory.DECORCAT_DOLL;       // 6
export const DECORCAT_CUSHION = ENUM_DecorationCategory.DECORCAT_CUSHION; // 7
export const DECORCAT_COUNT = ENUM_DecorationCategory.DECORCAT_COUNT;     // 8

// ─── 1:1 decomp `struct DecorationInventory` (decoration_inventory.h:4-8) ────

/** `struct DecorationInventory { u8 *items; u8 size; };`
 *  `items` = direct reference to the `gSaveBlock1Ptr->decoration*` array
 *  (= sharing a C pointer). In-place mutation visible in SaveBlock1. */
export interface DecorationInventory {
  items: number[];
  size: number;
}

// ─── 1:1 decomp `EWRAM_DATA struct DecorationInventory gDecorationInventories[DECORCAT_COUNT]` ──
// decoration_inventory.c:6. Initialized zero-filled at boot (items=[], size=0),
// wired by `SetDecorationInventoriesPointers()` (= equivalent to the pointer-init
// after LoadGameSave in C).

export const gDecorationInventories: DecorationInventory[] = (() => {
  const arr: DecorationInventory[] = [];
  for (let i = 0; i < DECORCAT_COUNT; i++) {
    arr.push({ items: [], size: 0 });
  }
  return arr;
})();

// `gDecorations[]` is exported from `decoration-data.ts` (re-exported at the top
// of this file to keep consumers compatible).

// ─── Internal helpers 1:1 ────────────────────────────────────────────────────
//
// 1:1 decomp macro `SET_DECOR_INV(i, ptr)` (decoration_inventory.c:8-11):
//    gDecorationInventories[i].items = ptr;
//    gDecorationInventories[i].size = ARRAY_COUNT(ptr);
// In TS: assigns the SaveBlock1 array reference directly (= pointer sharing).

function _SET_DECOR_INV(i: number, ptr: number[]): void {
  gDecorationInventories[i].items = ptr;
  gDecorationInventories[i].size = ptr.length;
}

// ─── Forward-decl 1:1 decomp `InitDecorationContextItems` ────────────────────
// decoration.c (NOT yet ported). When the port arrives, import + call.
// For now: no-op stub, marked TODO.
// 1:1 TODO : import InitDecorationContextItems from decoration.c when ported.

function InitDecorationContextItems(): void {
  // No-op until decoration.c is ported.
}

// ─── 1:1 decomp public API ───────────────────────────────────────────────────

/** 1:1 decomp `SetDecorationInventoriesPointers` (decoration_inventory.c:13-24).
 *  Wires each `gDecorationInventories[category].items` to the matching SaveBlock1 array.
 *  Called after LoadGameSave / at boot. */
export function SetDecorationInventoriesPointers(): void {
  _SET_DECOR_INV(DECORCAT_DESK,     gSaveBlock1Ptr.decorationDesks as number[]);
  _SET_DECOR_INV(DECORCAT_CHAIR,    gSaveBlock1Ptr.decorationChairs as number[]);
  _SET_DECOR_INV(DECORCAT_PLANT,    gSaveBlock1Ptr.decorationPlants as number[]);
  _SET_DECOR_INV(DECORCAT_ORNAMENT, gSaveBlock1Ptr.decorationOrnaments as number[]);
  _SET_DECOR_INV(DECORCAT_MAT,      gSaveBlock1Ptr.decorationMats as number[]);
  _SET_DECOR_INV(DECORCAT_POSTER,   gSaveBlock1Ptr.decorationPosters as number[]);
  _SET_DECOR_INV(DECORCAT_DOLL,     gSaveBlock1Ptr.decorationDolls as number[]);
  _SET_DECOR_INV(DECORCAT_CUSHION,  gSaveBlock1Ptr.decorationCushions as number[]);
  InitDecorationContextItems();
}

/** 1:1 decomp `static void ClearDecorationInventory(u8 category)`
 *  (decoration_inventory.c:26-31). Resets one category to DECOR_NONE. */
function ClearDecorationInventory(category: number): void {
  let i: number;
  for (i = 0; i < gDecorationInventories[category].size; i++)
    gDecorationInventories[category].items[i] = DECOR_NONE;
}

/** 1:1 decomp `ClearDecorationInventories` (decoration_inventory.c:33-38).
 *  Resets all 8 categories. */
export function ClearDecorationInventories(): void {
  let category: number;
  for (category = 0; category < DECORCAT_COUNT; category++)
    ClearDecorationInventory(category);
}

/** 1:1 decomp `GetFirstEmptyDecorSlot` (decoration_inventory.c:40-50).
 *  Returns the first empty slot (= DECOR_NONE) in the category, or -1. */
export function GetFirstEmptyDecorSlot(category: number): number {
  let i: number;
  for (i = 0; i < gDecorationInventories[category].size; i++) {
    if (gDecorationInventories[category].items[i] === DECOR_NONE)
      return i;
  }
  return -1;
}

/** 1:1 decomp `CheckHasDecoration` (decoration_inventory.c:52-65).
 *  TRUE if the decoration is already in the inventory of its category. */
export function CheckHasDecoration(decor: number): boolean {
  let i: number;
  let category: number;

  category = gDecorations[decor].category;
  for (i = 0; i < gDecorationInventories[category].size; i++) {
    if (gDecorationInventories[category].items[i] === decor)
      return true;
  }
  return false;
}

/** 1:1 decomp `DecorationAdd` (decoration_inventory.c:67-80).
 *  Adds the decoration to the first empty slot. FALSE if DECOR_NONE or full. */
export function DecorationAdd(decor: number): boolean {
  let category: number;
  let idx: number;

  if (decor === DECOR_NONE)
    return false;
  category = gDecorations[decor].category;
  idx = GetFirstEmptyDecorSlot(category);
  if (idx === -1)
    return false;
  gDecorationInventories[category].items[idx] = decor;
  return true;
}

/** 1:1 decomp `DecorationCheckSpace` (decoration_inventory.c:82-89).
 *  TRUE if there is a free slot in the decoration's category. */
export function DecorationCheckSpace(decor: number): boolean {
  if (decor === DECOR_NONE)
    return false;
  if (GetFirstEmptyDecorSlot(gDecorations[decor].category) === -1)
    return false;
  return true;
}

/** 1:1 decomp `DecorationRemove` (decoration_inventory.c:91-112).
 *  Finds + removes the decoration, then CondenseDecorationsInCategory.
 *  Returns 1 if found+removed, 0 otherwise (= the decomp's s8 ret). */
export function DecorationRemove(decor: number): number {
  let i: number;
  let category: number;

  i = 0;
  if (decor === DECOR_NONE)
    return 0;

  for (i = 0; i < gDecorationInventories[gDecorations[decor].category].size; i++) {
    category = gDecorations[decor].category;
    if (gDecorationInventories[category].items[i] === decor) {
      gDecorationInventories[category].items[i] = DECOR_NONE;
      CondenseDecorationsInCategory(category);
      return 1;
    }
  }

  return 0;
}

/** 1:1 decomp `CondenseDecorationsInCategory` (decoration_inventory.c:114-132).
 *  Insertion-style sort: non-DECOR_NONE items moved to the front, sorted ascending.
 *  Algorithm = O(n²) bubble-style, 1:1 with the decomp. */
export function CondenseDecorationsInCategory(category: number): void {
  let i: number;
  let j: number;
  let tmp: number;

  for (i = 0; i < gDecorationInventories[category].size; i++) {
    for (j = i + 1; j < gDecorationInventories[category].size; j++) {
      if (gDecorationInventories[category].items[j] !== DECOR_NONE
        && (gDecorationInventories[category].items[i] === DECOR_NONE
          || gDecorationInventories[category].items[i] > gDecorationInventories[category].items[j])) {
        tmp = gDecorationInventories[category].items[i];
        gDecorationInventories[category].items[i] = gDecorationInventories[category].items[j];
        gDecorationInventories[category].items[j] = tmp;
      }
    }
  }
}

/** 1:1 decomp `GetNumOwnedDecorationsInCategory` (decoration_inventory.c:134-147).
 *  Counts the non-DECOR_NONE slots in the category. */
export function GetNumOwnedDecorationsInCategory(category: number): number {
  let i: number;
  let ct: number;

  ct = 0;
  for (i = 0; i < gDecorationInventories[category].size; i++) {
    if (gDecorationInventories[category].items[i] !== DECOR_NONE)
      ct++;
  }

  return ct;
}

/** 1:1 decomp `GetNumOwnedDecorations` (decoration_inventory.c:149-159).
 *  Sum of the count of each category. */
export function GetNumOwnedDecorations(): number {
  let category: number;
  let count: number;

  count = 0;
  for (category = 0; category < DECORCAT_COUNT; category++)
    count += GetNumOwnedDecorationsInCategory(category);

  return count;
}
