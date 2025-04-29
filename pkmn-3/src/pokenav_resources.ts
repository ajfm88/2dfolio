// src/pokenav_resources.ts — 1:1 decomp `src/pokenav.c` : PokéNav resources (struct + substructs).
//
// LEAF module (no heavy deps): `gPokenavResources` + the SUBSTRUCTS system = the state per screen
// PokéNav. Each subscreen does `AllocSubstruct(POKENAV_SUBSTRUCT_X, size)` at the start and
// `GetSubstructPtr(POKENAV_SUBSTRUCT_X)` afterwards to find ITS state (persisting as long as
// the screen lives). Imported by pokenav.ts (orchestrator) + the subscreens (which stub today
// AllocSubstruct/GetSubstructPtr/FreePokenavSubstruct via __wireTodo = "sentinels").
//
// ENGINE ADAPTATION: the ROM does `Alloc(size)` (raw bytes) then casts to `struct Pokenav_X`.
// On the web side we allocate a JS OBJECT that the screen fills per field ; the `size` in bytes has no meaning
// and is ignored. The rest is 1:1.

/** 1:1 `struct PokenavResources` (pokenav.c:17-25). */
export interface PokenavResources {
  currentMenuCb1: (() => number) | null; // u32 (*currentMenuCb1)(void)
  currentMenuIndex: number;              // u32
  mode: number;                          // u16
  conditionSearchId: number;             // u16
  hasAnyRibbons: boolean;                // bool32
  substructPtrs: (Record<string, unknown> | null)[]; // void *substructPtrs[POKENAV_SUBSTRUCT_COUNT]
}

/** 1:1 end of enum `POKENAV_SUBSTRUCT_COUNT` (pokenav.h:93) — 19 substructs (0..18). */
export const POKENAV_SUBSTRUCT_COUNT = 19;

/** 1:1 `EWRAM_DATA struct PokenavResources *gPokenavResources = NULL;` (pokenav.c:207). */
export let gPokenavResources: PokenavResources | null = null;

/** Sets `gPokenavResources` (reassigning an `export let` is forbidden on import → goes through here).
 *  Called by CB2_InitPokeNav (= `gPokenavResources = Alloc(...)`). */
export function _setGPokenavResources(r: PokenavResources | null): void {
  gPokenavResources = r;
}

/** Creates a new `PokenavResources` (= `Alloc(sizeof(*gPokenavResources))`) ; the fields are
 *  then finalized 1:1 by InitPokenavResources (substructPtrs already NULL here). */
export function newPokenavResources(): PokenavResources {
  return {
    currentMenuCb1: null,
    currentMenuIndex: 0,
    mode: 0,
    conditionSearchId: 0,
    hasAnyRibbons: false,
    substructPtrs: new Array<Record<string, unknown> | null>(POKENAV_SUBSTRUCT_COUNT).fill(null),
  };
}

/** 1:1 decomp `void *AllocSubstruct(u32 index, u32 size)` (pokenav.c:547). `size` = bytes on the ROM side,
 *  ignored on the web side (we allocate an object that the subscreen fills). */
export function AllocSubstruct(index: number, _size: number): Record<string, unknown> {
  const sub: Record<string, unknown> = {};
  gPokenavResources!.substructPtrs[index] = sub;
  return sub;
}

/** 1:1 decomp `void *GetSubstructPtr(u32 index)` (pokenav.c:553). */
export function GetSubstructPtr(index: number): Record<string, unknown> | null {
  return gPokenavResources!.substructPtrs[index];
}

/** 1:1 decomp `void FreePokenavSubstruct(u32 index)` (pokenav.c:558) : `TRY_FREE_AND_SET_NULL`. */
export function FreePokenavSubstruct(index: number): void {
  gPokenavResources!.substructPtrs[index] = null;
}

// 1:1 include/pokenav.h:158,162 — item bounds of the condition search menu (local default, to be consolidated in include/).
const POKENAV_MENUITEM_CONDITION_SEARCH_COOL = 8;
const POKENAV_MENUITEM_CONDITION_SEARCH_TOUGH = 12;

/** 1:1 decomp `u32 GetPokenavMode(void)` (pokenav.c:563). */
export function GetPokenavMode(): number {
  return gPokenavResources!.mode;
}

/** 1:1 decomp `void SetPokenavMode(u16 mode)` (pokenav.c:568). */
export function SetPokenavMode(mode: number): void {
  gPokenavResources!.mode = mode;
}

/** 1:1 decomp `void SetSelectedConditionSearch(u32 cursorPos)` (pokenav.c:573). */
export function SetSelectedConditionSearch(cursorPos: number): void {
  let searchId = cursorPos;
  if (searchId > POKENAV_MENUITEM_CONDITION_SEARCH_TOUGH - POKENAV_MENUITEM_CONDITION_SEARCH_COOL)
    searchId = 0;
  gPokenavResources!.conditionSearchId = searchId;
}

/** 1:1 decomp `u32 GetSelectedConditionSearch(void)` (pokenav.c:582). */
export function GetSelectedConditionSearch(): number {
  return gPokenavResources!.conditionSearchId;
}

/** 1:1 decomp `bool32 CanViewRibbonsMenu(void)` (pokenav.c:587). */
export function CanViewRibbonsMenu(): boolean {
  return gPokenavResources!.hasAnyRibbons;
}
