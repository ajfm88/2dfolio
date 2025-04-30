/**
 * pokenav.ts — UI SKELETON of the mirror of `src/pokenav.c` (pokeemeraude decomp).
 *
 * STATE (2026-07-04, final mandate): the menu OPENS from the start menu
 * (dedicated screen, title + main menu entries DISPLAYED, B = return to field
 * with the start menu reopened 1:1 CB2_ReturnToFieldWithOpenMenu). EVERYTHING ELSE
 * = TO FILL IN (Opus): pokenav.c is an ORCHESTRATOR (LoopedTask + subscreens
 * pokenav_main_menu.c / pokenav_region_map.c / pokenav_conditions*.c /
 * pokenav_match_call*.c / pokenav_ribbons*.c). Resumption structure:
 *   1. InitPokenavResources + gPokenavResources (struct :62-77 of the .c).
 *   2. Task_Pokenav state machine (:428-476) + GetCurrentMenuCB/LoopedTask (:527+).
 *   3. pokenav_main_menu.c: InitPokenavMainMenu (top banner + spinning icons).
 *   4. Subscreens by menuId (POKENAV_MENU_IDS, pokenav.h).
 * Acceptance test: start menu → POKéNAV (2nd entry). Callgraph:
 *   node scripts/audit-callgraph-closure.cjs --file pokenav.c
 */
import {
  gMain, ResetBgsAndClearDma3BusyFlags, InitBgsFromTemplates, InitWindows,
  DeactivateAllTextPrinters, ShowBg, ResetPaletteFade, ResetTasks,
  FreeAllWindowBuffers, LoadPalette, FillWindowPixelBuffer, PutWindowTilemap,
  CopyWindowToVram, AddTextPrinterParameterized3, JOY_NEW,
  DmaClearLarge16, DmaClear16, VRAM, VRAM_SIZE,
} from '../harness/runtime/decomp-globals';
import { getRuntime } from '../harness/runtime/decomp-globals';
import { ResetSpriteData, FreeAllSpritePalettes } from './sprite';
import { B_BUTTON, REG_OFFSET_DISPCNT } from '../include/gba/io_reg';
import { BeginNormalPaletteFade } from './palette';
import { PokenavResources, POKENAV_SUBSTRUCT_COUNT, FreePokenavSubstruct, _setGPokenavResources, gPokenavResources, newPokenavResources } from './pokenav_resources';
import { CreateTask } from './task';
import { LoadOam, ProcessSpriteCopyRequests, TransferPlttBuffer } from '../harness/runtime/decomp-globals';
import { IsActiveMenuLoopTaskActive, InitPokenavMainMenu, PokenavMainMenuLoopedTaskIsActive, ShutdownPokenav, WaitForPokenavShutdownFade, SetActiveMenuLoopTasks, RunMainMenuLoopedTask } from './pokenav_main_menu';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
// ─── Table PokenavMenuCallbacks[15] (pokenav.c:52): the 59 callbacks of the 7 families of menus,
//     all already ported into the subscreens. 1:1 imports per file. ─────────────────────────
import { GetMenuHandlerCallback, FreeMenuHandlerSubstruct1, PokenavCallback_Init_ConditionMenu, PokenavCallback_Init_ConditionSearchMenu, PokenavCallback_Init_MainMenuCursorOnMap, PokenavCallback_Init_MainMenuCursorOnMatchCall, PokenavCallback_Init_MainMenuCursorOnRibbons } from './pokenav_menu_handler';
import { CreateMenuHandlerLoopedTask, FreeMenuHandlerSubstruct2, IsMenuHandlerLoopedTaskActive, OpenPokenavMenuInitial, OpenPokenavMenuNotInitial } from './pokenav_menu_handler_gfx';
import { CreateRegionMapLoopedTask, FreeRegionMapSubstruct1, FreeRegionMapSubstruct2, GetRegionMapCallback, IsRegionMapLoopedTaskActive, OpenPokenavRegionMap, PokenavCallback_Init_RegionMap, PrefetchPokenavRegionMapAssets } from './pokenav_region_map';
import { FreeConditionGraphMenuSubstruct1, GetConditionGraphMenuCallback, PokenavCallback_Init_ConditionGraph_Party, PokenavCallback_Init_ConditionGraph_Search } from './pokenav_conditions';
import { CreateConditionGraphMenuLoopedTask, FreeConditionGraphMenuSubstruct2, IsConditionGraphMenuLoopedTaskActive, OpenConditionGraphMenu, PrefetchConditionGraphAssets } from './pokenav_conditions_gfx';
import { CreateSearchResultsLoopedTask, FreeSearchResultSubstruct1, FreeSearchResultSubstruct2, GetConditionSearchResultsCallback, IsSearchResultLoopedTaskActive, OpenConditionSearchListFromGraph, OpenConditionSearchResults, PokenavCallback_Init_ConditionSearch, PokenavCallback_Init_ReturnToMonSearchList, PrefetchConditionSearchResultsAssets } from './pokenav_conditions_search_results';
import { PrefetchListArrowAssets } from './pokenav_list';
import { CreateMatchCallLoopedTask, FreeMatchCallSubstruct2, IsMatchCallLoopedTaskActive, OpenMatchCall, PrefetchMatchCallAssets } from './pokenav_match_call_gfx';
import { FreeMatchCallSubstruct1, GetMatchCallCallback, PokenavCallback_Init_MatchCall } from './pokenav_match_call_list';
import { CreateRibbonsMonListLoopedTask, FreeRibbonsMonList, FreeRibbonsMonMenu, GetRibbonsMonListCallback, IsRibbonsMonListLoopedTaskActive, OpenRibbonsMonList, OpenRibbonsMonListFromRibbonsSummary, PokenavCallback_Init_MonRibbonList, PokenavCallback_Init_RibbonsMonListFromSummary, PrefetchRibbonsListAssets } from './pokenav_ribbons_list';
import { CreateRibbonsSummaryLoopedTask, FreeRibbonsSummaryScreen1, FreeRibbonsSummaryScreen2, GetRibbonsSummaryMenuCallback, IsRibbonsSummaryLoopedTaskActive, OpenRibbonsSummaryMenu, PokenavCallback_Init_RibbonsSummaryMenu, PrefetchRibbonsSummaryAssets } from './pokenav_ribbons_summary';
import { gPlayerParty, GetMonData, PARTY_SIZE } from './engine/battle/party-storage';
import { MON_DATA_SANITY_HAS_SPECIES, MON_DATA_SANITY_IS_EGG, MON_DATA_RIBBON_COUNT } from '../include/pokemon';
import { TOTAL_BOXES_COUNT, IN_BOX_COUNT } from './engine/save/save-blocks';
import { CheckBoxMonSanityAt, GetBoxMonDataAt } from './pokemon_storage_system';
import { InitKeys } from '../harness/runtime/decomp-runtime';

/** 1:1 `struct PokenavCallbacks` (pokenav.c:27). bool32/u32 → number (permissive: the 59 ports
 *  vary between `boolean` and `number` for bool32). */
interface PokenavCallbacks {
  init: () => boolean | number;
  callback: () => number;
  open: () => boolean | number;
  createLoopTask: (state: number) => void;
  isLoopTaskActive: () => boolean | number;
  free1: () => void;
  free2: () => void;
}

/** 1:1 `const struct PokenavCallbacks PokenavMenuCallbacks[15]` (pokenav.c:52). Indexed by
 *  `menuId - POKENAV_MENU_IDS_START`; entries in the order of the POKENAV_* enum (0..14). */
const PokenavMenuCallbacks: PokenavCallbacks[] = [
  // [0] POKENAV_MAIN_MENU
  { init: PokenavCallback_Init_MainMenuCursorOnMap, callback: GetMenuHandlerCallback, open: OpenPokenavMenuInitial, createLoopTask: CreateMenuHandlerLoopedTask, isLoopTaskActive: IsMenuHandlerLoopedTaskActive, free1: FreeMenuHandlerSubstruct1, free2: FreeMenuHandlerSubstruct2 },
  // [1] POKENAV_MAIN_MENU_CURSOR_ON_MAP
  { init: PokenavCallback_Init_MainMenuCursorOnMap, callback: GetMenuHandlerCallback, open: OpenPokenavMenuNotInitial, createLoopTask: CreateMenuHandlerLoopedTask, isLoopTaskActive: IsMenuHandlerLoopedTaskActive, free1: FreeMenuHandlerSubstruct1, free2: FreeMenuHandlerSubstruct2 },
  // [2] POKENAV_CONDITION_MENU
  { init: PokenavCallback_Init_ConditionMenu, callback: GetMenuHandlerCallback, open: OpenPokenavMenuNotInitial, createLoopTask: CreateMenuHandlerLoopedTask, isLoopTaskActive: IsMenuHandlerLoopedTaskActive, free1: FreeMenuHandlerSubstruct1, free2: FreeMenuHandlerSubstruct2 },
  // [3] POKENAV_CONDITION_SEARCH_MENU
  { init: PokenavCallback_Init_ConditionSearchMenu, callback: GetMenuHandlerCallback, open: OpenPokenavMenuNotInitial, createLoopTask: CreateMenuHandlerLoopedTask, isLoopTaskActive: IsMenuHandlerLoopedTaskActive, free1: FreeMenuHandlerSubstruct1, free2: FreeMenuHandlerSubstruct2 },
  // [4] POKENAV_MAIN_MENU_CURSOR_ON_MATCH_CALL
  { init: PokenavCallback_Init_MainMenuCursorOnMatchCall, callback: GetMenuHandlerCallback, open: OpenPokenavMenuNotInitial, createLoopTask: CreateMenuHandlerLoopedTask, isLoopTaskActive: IsMenuHandlerLoopedTaskActive, free1: FreeMenuHandlerSubstruct1, free2: FreeMenuHandlerSubstruct2 },
  // [5] POKENAV_MAIN_MENU_CURSOR_ON_RIBBONS
  { init: PokenavCallback_Init_MainMenuCursorOnRibbons, callback: GetMenuHandlerCallback, open: OpenPokenavMenuNotInitial, createLoopTask: CreateMenuHandlerLoopedTask, isLoopTaskActive: IsMenuHandlerLoopedTaskActive, free1: FreeMenuHandlerSubstruct1, free2: FreeMenuHandlerSubstruct2 },
  // [6] POKENAV_REGION_MAP
  { init: PokenavCallback_Init_RegionMap, callback: GetRegionMapCallback, open: OpenPokenavRegionMap, createLoopTask: CreateRegionMapLoopedTask, isLoopTaskActive: IsRegionMapLoopedTaskActive, free1: FreeRegionMapSubstruct1, free2: FreeRegionMapSubstruct2 },
  // [7] POKENAV_CONDITION_GRAPH_PARTY
  { init: PokenavCallback_Init_ConditionGraph_Party, callback: GetConditionGraphMenuCallback, open: OpenConditionGraphMenu, createLoopTask: CreateConditionGraphMenuLoopedTask, isLoopTaskActive: IsConditionGraphMenuLoopedTaskActive, free1: FreeConditionGraphMenuSubstruct1, free2: FreeConditionGraphMenuSubstruct2 },
  // [8] POKENAV_CONDITION_SEARCH_RESULTS
  { init: PokenavCallback_Init_ConditionSearch, callback: GetConditionSearchResultsCallback, open: OpenConditionSearchResults, createLoopTask: CreateSearchResultsLoopedTask, isLoopTaskActive: IsSearchResultLoopedTaskActive, free1: FreeSearchResultSubstruct1, free2: FreeSearchResultSubstruct2 },
  // [9] POKENAV_CONDITION_GRAPH_SEARCH
  { init: PokenavCallback_Init_ConditionGraph_Search, callback: GetConditionGraphMenuCallback, open: OpenConditionGraphMenu, createLoopTask: CreateConditionGraphMenuLoopedTask, isLoopTaskActive: IsConditionGraphMenuLoopedTaskActive, free1: FreeConditionGraphMenuSubstruct1, free2: FreeConditionGraphMenuSubstruct2 },
  // [10] POKENAV_RETURN_CONDITION_SEARCH
  { init: PokenavCallback_Init_ReturnToMonSearchList, callback: GetConditionSearchResultsCallback, open: OpenConditionSearchListFromGraph, createLoopTask: CreateSearchResultsLoopedTask, isLoopTaskActive: IsSearchResultLoopedTaskActive, free1: FreeSearchResultSubstruct1, free2: FreeSearchResultSubstruct2 },
  // [11] POKENAV_MATCH_CALL
  { init: PokenavCallback_Init_MatchCall, callback: GetMatchCallCallback, open: OpenMatchCall, createLoopTask: CreateMatchCallLoopedTask, isLoopTaskActive: IsMatchCallLoopedTaskActive, free1: FreeMatchCallSubstruct1, free2: FreeMatchCallSubstruct2 },
  // [12] POKENAV_RIBBONS_MON_LIST
  { init: PokenavCallback_Init_MonRibbonList, callback: GetRibbonsMonListCallback, open: OpenRibbonsMonList, createLoopTask: CreateRibbonsMonListLoopedTask, isLoopTaskActive: IsRibbonsMonListLoopedTaskActive, free1: FreeRibbonsMonList, free2: FreeRibbonsMonMenu },
  // [13] POKENAV_RIBBONS_SUMMARY_SCREEN
  { init: PokenavCallback_Init_RibbonsSummaryMenu, callback: GetRibbonsSummaryMenuCallback, open: OpenRibbonsSummaryMenu, createLoopTask: CreateRibbonsSummaryLoopedTask, isLoopTaskActive: IsRibbonsSummaryLoopedTaskActive, free1: FreeRibbonsSummaryScreen1, free2: FreeRibbonsSummaryScreen2 },
  // [14] POKENAV_RIBBONS_RETURN_TO_MON_LIST
  { init: PokenavCallback_Init_RibbonsMonListFromSummary, callback: GetRibbonsMonListCallback, open: OpenRibbonsMonListFromRibbonsSummary, createLoopTask: CreateRibbonsMonListLoopedTask, isLoopTaskActive: IsRibbonsMonListLoopedTaskActive, free1: FreeRibbonsMonList, free2: FreeRibbonsMonMenu },
];
void PokenavMenuCallbacks; // inert until SetActivePokenavMenu/Task_Pokenav use it (next cycle)

// 1:1 decomp pokenav.h POKENAV_MENU_* (main menu entries, base).
// Static labels (the gText_Pokenav* are not in decomp-strings (harness) —
// to be replaced by the real strings when the subscreens are ported).
const sMainMenuLabels = ['HOENN MAP', 'CONDITION', 'MATCH CALL', 'RIBBONS', 'SWITCH OFF'];

const WIN_TITLE = 0;
const WIN_MENU = 1;

let _active = false;

/** 1:1 decomp `void CB2_InitPokeNav(void)` (pokenav.c:315): allocates gPokenavResources, initializes it,
 *  creates Task_Pokenav (the state-machine that drives InitPokenavMainMenu → banner/icons) and installs
 *  the callbacks. ENGINE ADAPTATION: `Alloc(sizeof(*gPokenavResources))` = `newPokenavResources()`
 *  (never null in TS → the failure branch stays 1:1 but unreachable); return to field = dynamic import
 *  of overworld (avoids the cycle); CreateTask via the 1:1 object-task adapter. */
export function CB2_InitPokeNav(): void {
  const rt = getRuntime();
  if (!rt) return;
  _setGPokenavResources(newPokenavResources());
  if (gPokenavResources == null) {
    void import('./overworld').then((m) => {
      const cb = m.CB2_ReturnToFieldWithOpenMenu_Manual as (() => void) | undefined;
      if (cb) rt.SetMainCallback2(cb as never);
    }).catch((e) => console.error('[pokenav CB2_InitPokeNav alloc-fail]', e));
  } else {
    InitPokenavResources(gPokenavResources);
    // ENGINE ADAPTATION: preloads the assets/data of the submenus (idempotent) —
    // the decomp has everything in ROM; starting the fetches during the opening fade
    // brings the transitions down to ~0.2 s GBA (instead of visible async gates).
    PrefetchMatchCallAssets();
    PrefetchListArrowAssets();
    PrefetchPokenavRegionMapAssets();
    PrefetchConditionGraphAssets();
    PrefetchConditionSearchResultsAssets();
    PrefetchRibbonsListAssets();
    PrefetchRibbonsSummaryAssets();
    ResetTasks();
    rt.SetVBlankCallback(null);
    CreateTask((t: DecompTask) => Task_Pokenav(t), 0);
    rt.SetMainCallback2(CB2_Pokenav as never);
    rt.SetVBlankCallback(VBlankCB_Pokenav as never);
    _active = true;
  }
}

/** 1:1 decomp `static void CB2_Pokenav(void)` (pokenav.c:417). */
export function CB2_Pokenav(): void {
  const rt = getRuntime();
  if (!rt || !_active) return;
  rt.runTasks?.();
  rt.animateSprites?.();
  rt.buildOamBuffer?.();
  rt.UpdatePaletteFade?.();
}

/** 1:1 decomp `static void VBlankCB_Pokenav(void)` (pokenav.c:425). */
export function VBlankCB_Pokenav(): void {
  LoadOam();
  ProcessSpriteCopyRequests();
  TransferPlttBuffer();
}

/** 1:1 decomp `void SetVBlankCallback_(IntrCallback callback)` (pokenav.c:537-540) —
 *  SetVBlankCallback wrapper exposed to the subscreens (conditions_gfx, menu_handler_gfx,
 *  region_map install their custom VBlank through here). */
export function SetVBlankCallback_(callback: (() => void) | null): void {
  getRuntime()?.SetVBlankCallback(callback as never);
}

/** 1:1 decomp `void SetPokenavVBlankCallback(void)` (pokenav.c:542) = SetVBlankCallback(VBlankCB_Pokenav).
 *  Called by the subscreens/glow (menu_handler_gfx, conditions_gfx, region_map) to restore the
 *  PokéNav VBlank after a scanline effect. */
export function SetPokenavVBlankCallback(): void {
  getRuntime()?.SetVBlankCallback(VBlankCB_Pokenav as never);
}

/** Start menu wiring (replaces the fallback message). */
export function StartMenu_OpenPokenav(): void {
  const rt = getRuntime();
  if (rt) rt.SetMainCallback2(CB2_InitPokeNav as never);
}

// ─── Resource lifecycle (pokenav.c) — 1:1 transcription (inert while the real
//     CB2_InitPokeNav/Task_Pokenav does not yet call InitPokenavResources) ──────────

/** 1:1 decomp pokenav.h:67 `POKENAV_MODE_NORMAL` (PokéNav opened from the Start menu). */
const POKENAV_MODE_NORMAL = 0;

/** 1:1 decomp `static bool32 AnyMonHasRibbon(void)` (pokenav.c:388): does a mon (party or PC
 *  box) carry at least one ribbon? (`as number` = repo convention for GetMonData). */
export function AnyMonHasRibbon(): boolean {
  for (let i = 0; i < PARTY_SIZE; i++) {
    if ((GetMonData(gPlayerParty[i], MON_DATA_SANITY_HAS_SPECIES) as number)
      && !(GetMonData(gPlayerParty[i], MON_DATA_SANITY_IS_EGG) as number)
      && (GetMonData(gPlayerParty[i], MON_DATA_RIBBON_COUNT) as number) !== 0) {
      return true;
    }
  }

  for (let j = 0; j < TOTAL_BOXES_COUNT; j++) {
    for (let i = 0; i < IN_BOX_COUNT; i++) {
      if (CheckBoxMonSanityAt(j, i)
        && GetBoxMonDataAt(j, i, MON_DATA_RIBBON_COUNT) !== 0) {
        return true;
      }
    }
  }

  return false;
}

/** 1:1 decomp `static void InitPokenavResources(struct PokenavResources *resources)` (pokenav.c:375). */
export function InitPokenavResources(resources: PokenavResources): void {
  for (let i = 0; i < POKENAV_SUBSTRUCT_COUNT; i++)
    resources.substructPtrs[i] = null;

  resources.mode = POKENAV_MODE_NORMAL;
  resources.currentMenuIndex = 0;
  resources.hasAnyRibbons = AnyMonHasRibbon();
  resources.currentMenuCb1 = null;
}

/** 1:1 decomp `static void FreePokenavResources(void)` (pokenav.c:364): frees the substructs +
 *  `FREE_AND_SET_NULL(gPokenavResources)` (= `_setGPokenavResources(null)`) + `InitKeys()`. */
export function FreePokenavResources(): void {
  for (let i = 0; i < POKENAV_SUBSTRUCT_COUNT; i++)
    FreePokenavSubstruct(i);

  _setGPokenavResources(null);
  // ENGINE ADAPTATION: the port passes `rt` to InitKeys (cf. CB2_InitPokeNav:44, scenes InitKeys(this.rt)).
  const rt = getRuntime();
  if (rt) InitKeys(rt);
}

/** 1:1 decomp `static u32 IsActiveMenuLoopTaskActive_(void)` (pokenav.c:522): wrapper
 *  over `IsActiveMenuLoopTaskActive` (pokenav_main_menu.c). */
export function IsActiveMenuLoopTaskActive_(): number {
  return IsActiveMenuLoopTaskActive();
}

/** 1:1 decomp `static u32 GetCurrentMenuCB(void)` (pokenav.c:527): calls the callback of the
 *  current menu (`currentMenuCb1`, set by SetActivePokenavMenu — inert until ported). */
export function GetCurrentMenuCB(): number {
  return gPokenavResources!.currentMenuCb1!();
}

/** 1:1 decomp `static void InitKeys_(void)` (pokenav.c:532). ENGINE ADAPTATION: `rt` via getRuntime. */
export function InitKeys_(): void {
  const rt = getRuntime();
  if (rt) InitKeys(rt);
}

/** 1:1 `#define POKENAV_MENU_IDS_START 100000` (pokenav.h:116) + `POKENAV_MAIN_MENU` (:119). */
const POKENAV_MENU_IDS_START = 100000;
const POKENAV_MAIN_MENU = POKENAV_MENU_IDS_START;
/** 1:1 `#define POKENAV_MENU_FUNC_EXIT -1` (pokenav.h:269). */
const POKENAV_MENU_FUNC_EXIT = -1;

/** 1:1 decomp `static bool32 SetActivePokenavMenu(u32 menuId)` (pokenav.c:506): activates the menu
 *  `menuId` (init → open → sets the loop tasks + current callback). Returns false if init/open fails. */
export function SetActivePokenavMenu(menuId: number): boolean {
  const index = menuId - POKENAV_MENU_IDS_START;

  InitKeys_();
  if (!PokenavMenuCallbacks[index].init())
    return false;
  if (!PokenavMenuCallbacks[index].open())
    return false;

  SetActiveMenuLoopTasks(PokenavMenuCallbacks[index].createLoopTask, PokenavMenuCallbacks[index].isLoopTaskActive);
  gPokenavResources!.currentMenuCb1 = PokenavMenuCallbacks[index].callback;
  gPokenavResources!.currentMenuIndex = index;
  return true;
}

/** 1:1 decomp `static void Task_Pokenav(u8 taskId)` (pokenav.c:434): the main state machine
 *  (`tState` = `data[0]`). ENGINE ADAPTATION: task = object (`task.data`); return to field = dynamic import
 *  of overworld (avoids the pokenav↔overworld cycle, same pattern as CB2_Pokenav). INERT
 *  while the real CB2_InitPokeNav does not do `CreateTask(Task_Pokenav)`. */
export function Task_Pokenav(task: DecompTask): void {
  let menuId: number;
  const data = task.data;

  switch (data[0]) {
  case 0:
    InitPokenavMainMenu();
    data[0] = 1;
    break;
  case 1:
    // Wait for LoopedTask_InitPokenavMenu to finish
    if (PokenavMainMenuLoopedTaskIsActive())
      break;
    SetActivePokenavMenu(POKENAV_MAIN_MENU);
    data[0] = 4;
    break;
  case 2:
    if (IsActiveMenuLoopTaskActive())
      break;
    data[0] = 3;
    // fallthrough 1:1 (no break after case 2 in the decomp)
  case 3:
    menuId = GetCurrentMenuCB();
    if (menuId === POKENAV_MENU_FUNC_EXIT) {
      ShutdownPokenav();
      data[0] = 5;
    } else if (menuId >= POKENAV_MENU_IDS_START) {
      PokenavMenuCallbacks[gPokenavResources!.currentMenuIndex].free2();
      PokenavMenuCallbacks[gPokenavResources!.currentMenuIndex].free1();
      if (SetActivePokenavMenu(menuId)) {
        data[0] = 4;
      } else {
        ShutdownPokenav();
        data[0] = 5;
      }
    } else if (menuId !== 0) {
      RunMainMenuLoopedTask(menuId);
      if (IsActiveMenuLoopTaskActive())
        data[0] = 2;
    }
    break;
  case 4:
    if (!IsActiveMenuLoopTaskActive_())
      data[0] = 3;
    break;
  case 5:
    if (!WaitForPokenavShutdownFade()) {
      const calledFromScript = (gPokenavResources!.mode !== POKENAV_MODE_NORMAL);

      FreeMenuHandlerSubstruct1();
      FreePokenavResources();
      const rt = getRuntime();
      void import('./overworld').then((m) => {
        const cb = calledFromScript ? m.CB2_ReturnToFieldContinueScript_Manual : m.CB2_ReturnToFieldWithOpenMenu_Manual;
        if (rt && cb) rt.SetMainCallback2(cb as never);
      }).catch((e) => console.error('[pokenav Task_Pokenav return-field]', e));
    }
    break;
  }
}

// ─── TO PORT (Opus) — 1:1 pokenav.c names ────
// The real CB2_InitPokeNav (:315: creates gPokenavResources via InitPokenavResources +
// CreateTask(Task_Pokenav) + gfx) replacing the skeleton — BLOCKED by the gfx/asset stubs
// of InitPokenavMainMenu (pokenav_main_menu.c: DecompressAndCopyTileDataToVram, gPokenavHeader_*).
// Real CB2_Pokenav/VBlankCB_Pokenav (:417/:425).
// pokenav_main_menu.c ENTIRE (banner/icons) · pokenav_menu_handler_1/2.c (navigation) ·
// subscreens region_map/conditions/match_call/ribbons. JOY_NEW/dpad: cf. option_menu.ts.
void JOY_NEW;
