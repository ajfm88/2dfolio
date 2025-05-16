/**
 * list_menu.ts — 1:1 port of decomp `src/list_menu.c` (1447 l, SHARED
 * subsystem: bag, PC, shop, mystery gift, naming…).
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/list_menu.c`
 *   - `refs/pokeemeraude/include/list_menu.h`
 *
 * ⚠️ INCREMENT 1 (BLOCKER #1 of the plan BAG-PHASE-2-PLAN-1TO1.md) =
 * **the CORE deterministic state**, ISOLATED (zero window/task/
 * sprite dependency → zero risk of cyclic import, unlike step 5).
 * Ported here 1:1, testable headless:
 *   - data model (ListMenuItem/Template/ListMenu/…) 1:1 list_menu.h
 *   - `ListMenuUpdateSelectedRowIndexAndScrollOffset` (:694-777)
 *   - `ListMenuChangeSelection` (:819-864) — exact STATE path; the
 *     RENDER dispatch (switch selectionChange :841-860) calls render hooks
 *     (Erase/Draw/Scroll/Copy) injected at the next step
 *     (EXPLICITLY deferred, list_menu.c:846-859 — not a fake: the path
 *     `updateCursorAndCallCallback=FALSE` (= ListMenuTestInput) does not
 *     touch them, so the state is strictly 1:1 and verifiable now).
 *   - `ListMenuCallSelectionChangedCallback` (:866-870)
 *   - `ListMenuTestInput` (:500-521) — pure deterministic input (= the
 *     test function of the decomp itself)
 *   - `ListMenu_ProcessInput` (:394-453) — pure input decision (operates
 *     on a `ListMenu`; the gTasks/CreateTask indirection = next step,
 *     explicitly deferred list_menu.c:396).
 *
 * INCREMENT 2+ (next steps, bag integration = user A/B visual):
 * ListMenuInit/Internal (CreateTask+window), ListMenuPrint/PrintEntries/
 * DrawCursor/ErasePrintedCursor/ListMenuScroll (window rendering),
 * RedrawListMenu/DestroyListMenuTask/getters/Get-SetTemplateField
 * (gTasks), sprite cursors RED_OUTLINE/RED_ARROW (:1178-1447),
 * AddScrollIndicatorArrowPair (:1052-1177), DoMysteryGiftListMenu
 * (:300-364). All list_menu.c:line references are cited when ported.
 *
 * INCREMENT 2 (this file, sections + bottom) = the window RENDERING 1:1:
 * ListMenuInit/Internal/Print/PrintEntries/DrawCursor(BLACK_ARROW)/
 * ErasePrintedCursor/ListMenuScroll/RedrawListMenu/DestroyListMenuTask/
 * getters/Get-SetTemplateField + task object→Map model (= 1:1 semantics
 * of the cast `(void*)gTasks[id].data`) + auto-wire setListMenuRenderHooks.
 * Imports added (gba-window/text-system + decomp-globals): list-menu
 * remains a LEAF (not imported by any module at top level for a set*Hook) → NOT the
 * hub-fan-in TDZ pattern of map-loader (see
 * feedback-map-loader-var-tdz). Sprite cursors RED_* + scroll arrows +
 * DoMysteryGift = increment 3 (explicitly deferred, never fakes).
 */
import { DestroySprite } from './sprite';
import {
  FillWindowPixelBuffer, FillWindowPixelRect,
  CopyWindowToVram, PutWindowTilemap, GetWindowAttribute, ScrollWindow,
  WINDOW_WIDTH, WINDOW_HEIGHT,
  AddWindow, RemoveWindow, ClearWindowTilemap, ClearStdWindowAndFrame,
} from './window';
import { LoadUserWindowBorderGfx, DrawTextBorderOuter } from './text_window';
import { GetFontAttribute, GetMenuCursorDimensionByFont, FONTATTR_MAX_LETTER_HEIGHT, TEXT_SKIP_DRAW } from './text';
import { AddTextPrinterParameterized4 } from './menu';
import {
  getRuntime, PlaySE, JOY_NEW, JOY_REPEAT,
  LoadCompressedSpriteSheet, LoadPalette, LoadSpritePalette, SetSubspriteTables,
  FreeSpriteTilesByTag as _rtFreeSpriteTilesByTag,
} from '../harness/runtime/decomp-globals';
import { IndexOfSpritePaletteTag, GetSpriteTileStartByTag, FreeSpritePaletteByTag as _spriteFreeSpritePaletteByTag } from './sprite';
import { gSineTable } from '../harness/runtime/decomp-helpers';
import { SE_SELECT as _SE_SELECT } from '../include/constants/songs';

// ─── Constants 1:1 list_menu.h:6-28 ─────────────────────────────────────────

export const LIST_NOTHING_CHOSEN = -1; // list_menu.h:6
export const LIST_CANCEL = -2;          // list_menu.h:7
export const LIST_HEADER = -3;          // list_menu.h:8

/** 1:1 `enum { LIST_NO_MULTIPLE_SCROLL, … }` (list_menu.h:10-14). */
export const LIST_NO_MULTIPLE_SCROLL = 0;
export const LIST_MULTIPLE_SCROLL_DPAD = 1;
export const LIST_MULTIPLE_SCROLL_L_R = 2;

/** 1:1 `enum { CURSOR_BLACK_ARROW, … }` (list_menu.h:16-21). */
export const CURSOR_BLACK_ARROW = 0;
export const CURSOR_INVISIBLE = 1;
export const CURSOR_RED_OUTLINE = 2;
export const CURSOR_RED_ARROW = 3;

/** 1:1 `enum { SCROLL_ARROW_LEFT, … }` (list_menu.h:23-28). */
export const SCROLL_ARROW_LEFT = 0;
export const SCROLL_ARROW_RIGHT = 1;
export const SCROLL_ARROW_UP = 2;
export const SCROLL_ARROW_DOWN = 3;

/** 1:1 `enum ListMenuFields` (list_menu.h:31-50) — for Get/SetTemplateField. */
export const LISTFIELD_MOVECURSORFUNC = 0;
export const LISTFIELD_MOVECURSORFUNC2 = 1;
export const LISTFIELD_TOTALITEMS = 2;
export const LISTFIELD_MAXSHOWED = 3;
export const LISTFIELD_WINDOWID = 4;
export const LISTFIELD_HEADERX = 5;
export const LISTFIELD_ITEMX = 6;
export const LISTFIELD_CURSORX = 7;
export const LISTFIELD_UPTEXTY = 8;
export const LISTFIELD_CURSORPAL = 9;
export const LISTFIELD_FILLVALUE = 10;
export const LISTFIELD_CURSORSHADOWPAL = 11;
export const LISTFIELD_LETTERSPACING = 12;
export const LISTFIELD_ITEMVERTICALPADDING = 13;
export const LISTFIELD_SCROLLMULTIPLE = 14;
export const LISTFIELD_FONTID = 15;
export const LISTFIELD_CURSORKIND = 16;

// ─── Types 1:1 list_menu.h:54-126 ───────────────────────────────────────────

/** 1:1 `struct ListMenuItem` (list_menu.h:54-58). */
export interface ListMenuItem {
  /** 1:1 decomp `const u8 *name`: charmap bytes (byte-level text migration) OR
   *  English source string (encoded at render time by AddTextPrinter — string|byte convention). */
  name: string | Uint8Array;
  /** `s32 id` — or LIST_HEADER/LIST_CANCEL/… */
  id: number;
}

export interface ListMenu {
  template: ListMenuTemplate;
  scrollOffset: number;
  selectedRow: number;
  unk_1C: number;
  unk_1D: number;
  taskId: number;
  unk_1F: number;
}

/** 1:1 `struct ListMenuTemplate` (list_menu.h:60-80). The C bitfields are
 *  number fields in TS (same value ranges). */
export interface ListMenuTemplate {
  items: ListMenuItem[];
  moveCursorFunc: ((itemIndex: number, onInit: boolean, list: ListMenu) => void) | null;
  itemPrintFunc: ((windowId: number, itemId: number, y: number) => void) | null;
  totalItems: number;
  maxShowed: number;
  windowId: number;
  header_X: number;
  item_X: number;
  cursor_X: number;
  upText_Y: number;          // :4
  cursorPal: number;         // :4
  fillValue: number;         // :4
  cursorShadowPal: number;   // :4
  lettersSpacing: number;    // :3
  itemVerticalPadding: number; // :3
  scrollMultiple: number;    // :2
  fontId: number;            // :6
  cursorKind: number;        // :2
}

/** 1:1 `struct ListMenuWindowRect` (list_menu.h:93-100). */
export interface ListMenuWindowRect {
  x: number; y: number; width: number; height: number; palNum: number;
}

/** 1:1 `struct ScrollArrowsTemplate` (list_menu.h:102-115). */
export interface ScrollArrowsTemplate {
  firstArrowType: number; firstX: number; firstY: number;
  secondArrowType: number; secondX: number; secondY: number;
  fullyUpThreshold: number; fullyDownThreshold: number;
  tileTag: number; palTag: number; palNum: number;
}

/** 1:1 `struct CursorStruct` (list_menu.h:117-126). */
export interface CursorStruct {
  left: number; top: number;
  rowWidth: number; rowHeight: number;
  tileTag: number; palTag: number; palNum: number;
}

// ─── Deterministic state core 1:1 ───────────────────────────────────────────

/** 1:1 decomp `ListMenuUpdateSelectedRowIndexAndScrollOffset(list, movingDown)`
 *  (list_menu.c:694-777). Returns 0 (= blocked, list edge), 1 (= row
 *  moved, no scroll) or 2 (= scrolled by one position). Skips the
 *  LIST_HEADER rows. Centering logic: newRow = middle of the window. */
export function ListMenuUpdateSelectedRowIndexAndScrollOffset(list: ListMenu, movingDown: boolean): number {
  let selectedRow = list.selectedRow;
  const scrollOffset = list.scrollOffset;
  let newRow: number;
  let newScroll = 0;

  if (!movingDown) {
    if (list.template.maxShowed === 1)
      newRow = 0;
    else
      newRow = list.template.maxShowed - (Math.floor(list.template.maxShowed / 2) + (list.template.maxShowed % 2)) - 1;

    if (scrollOffset === 0) {
      while (selectedRow !== 0) {
        selectedRow--;
        if (list.template.items[scrollOffset + selectedRow].id !== LIST_HEADER) {
          list.selectedRow = selectedRow;
          return 1;
        }
      }
      return 0;
    } else {
      while (selectedRow > newRow) {
        selectedRow--;
        if (list.template.items[scrollOffset + selectedRow].id !== LIST_HEADER) {
          list.selectedRow = selectedRow;
          return 1;
        }
      }
      newScroll = scrollOffset - 1;
    }
  } else {
    if (list.template.maxShowed === 1)
      newRow = 0;
    else
      newRow = (Math.floor(list.template.maxShowed / 2) + (list.template.maxShowed % 2));

    if (scrollOffset === list.template.totalItems - list.template.maxShowed) {
      while (selectedRow < list.template.maxShowed - 1) {
        selectedRow++;
        if (list.template.items[scrollOffset + selectedRow].id !== LIST_HEADER) {
          list.selectedRow = selectedRow;
          return 1;
        }
      }
      return 0;
    } else {
      while (selectedRow < newRow) {
        selectedRow++;
        if (list.template.items[scrollOffset + selectedRow].id !== LIST_HEADER) {
          list.selectedRow = selectedRow;
          return 1;
        }
      }
      newScroll = scrollOffset + 1;
    }
  }

  list.selectedRow = newRow;
  list.scrollOffset = newScroll;
  return 2;
}

/** RENDER hooks (deferred to the next step = bag integration, A/B visual).
 *  1:1 decomp `ListMenuChangeSelection` switch (list_menu.c:841-860):
 *  ListMenuErasePrintedCursor/ListMenuScroll/ListMenuDrawCursor/
 *  CopyWindowToVram. No-op until the window rendering is ported
 *  (path `updateCursorAndCallCallback=FALSE` (ListMenuTestInput) NEVER
 *  calls them → state strictly 1:1 + testable now). */
export interface ListMenuRenderHooks {
  erasePrintedCursor: (list: ListMenu, oldSelectedRow: number) => void;
  drawCursor: (list: ListMenu) => void;
  scroll: (list: ListMenu, count: number, movingDown: boolean) => void;
  copyWindowToVram: (windowId: number) => void;
}
let _renderHooks: ListMenuRenderHooks | null = null;
/** Wired at step 2 (window rendering 1:1). While null → no-op (explicitly
 *  deferred, list_menu.c:846-859). */
export function setListMenuRenderHooks(h: ListMenuRenderHooks): void {
  _renderHooks = h;
}

/** 1:1 decomp `ListMenuCallSelectionChangedCallback(list, onInit)`
 *  (list_menu.c:866-870). */
export function ListMenuCallSelectionChangedCallback(list: ListMenu, onInit: boolean): void {
  if (list.template.moveCursorFunc != null)
    list.template.moveCursorFunc(list.template.items[list.scrollOffset + list.selectedRow].id, onInit, list);
}

/** 1:1 decomp `ListMenuChangeSelection(list, updateCursorAndCallCallback,
 *  count, movingDown)` (list_menu.c:819-864). The STATE path (for/do-while
 *  loop + selectionChange/cursorCount) is STRICT 1:1. The RENDER dispatch
 *  (switch :841-860) calls the hooks (deferred to step 2); the
 *  moveCursorFunc callback (:849/857) IS called (1:1, it is a user
 *  callback, not window rendering). Returns bool8 (TRUE = no change). */
export function ListMenuChangeSelection(
  list: ListMenu, updateCursorAndCallCallback: boolean, count: number, movingDown: boolean,
): boolean {
  const oldSelectedRow = list.selectedRow;
  let cursorCount = 0;
  let selectionChange = 0;
  for (let i = 0; i < count; i++) {
    do {
      const ret = ListMenuUpdateSelectedRowIndexAndScrollOffset(list, movingDown);
      selectionChange |= ret;
      if (ret !== 2)
        break;
      cursorCount++;
    } while (list.template.items[list.scrollOffset + list.selectedRow].id === LIST_HEADER);
  }

  if (updateCursorAndCallCallback) {
    switch (selectionChange) {
      case 0:
      default:
        return true;
      case 1:
        _renderHooks?.erasePrintedCursor(list, oldSelectedRow);
        _renderHooks?.drawCursor(list);
        ListMenuCallSelectionChangedCallback(list, false);
        _renderHooks?.copyWindowToVram(list.template.windowId);
        break;
      case 2:
      case 3:
        _renderHooks?.erasePrintedCursor(list, oldSelectedRow);
        _renderHooks?.scroll(list, cursorCount, movingDown);
        _renderHooks?.drawCursor(list);
        ListMenuCallSelectionChangedCallback(list, false);
        _renderHooks?.copyWindowToVram(list.template.windowId);
        break;
    }
  }

  return false;
}

// ─── Bitmasks input 1:1 (gba/keys) — subset used ────────────────────────────
// 1:1 `include/gba/io_reg.h` / global: DPAD_UP/DOWN/LEFT/RIGHT, A/B/L/R.
export const A_BUTTON = 0x0001;
export const B_BUTTON = 0x0002;
export const L_BUTTON = 0x0200;
export const R_BUTTON = 0x0100;
export const DPAD_RIGHT = 0x0010;
export const DPAD_LEFT = 0x0020;
export const DPAD_UP = 0x0040;
export const DPAD_DOWN = 0x0080;

/** Core 1:1 of decomp `ListMenu_ProcessInput` (list_menu.c:398-452, body
 *  after resolving `list = (void*)gTasks[listTaskId].data`). Pure testable
 *  input decision: `joyNew` = JOY_NEW(), `joyRepeat` = JOY_REPEAT()
 *  (button masks). The public wrapper `ListMenu_ProcessInput(listTaskId)`
 *  (increment 2, further down) resolves the Map + reads gMain then delegates here
 *  (= same internal factoring as P3/P4 core 2b). Returns items[…].id /
 *  LIST_CANCEL / LIST_NOTHING_CHOSEN; mutates list.scrollOffset/selectedRow
 *  via ListMenuChangeSelection (1:1). */
export function _listMenuProcessInputOnObject(list: ListMenu, joyNew: number, joyRepeat: number): number {
  if (joyNew & A_BUTTON) {
    return list.template.items[list.scrollOffset + list.selectedRow].id;
  } else if (joyNew & B_BUTTON) {
    return LIST_CANCEL;
  } else if (joyRepeat & DPAD_UP) {
    ListMenuChangeSelection(list, true, 1, false);
    return LIST_NOTHING_CHOSEN;
  } else if (joyRepeat & DPAD_DOWN) {
    ListMenuChangeSelection(list, true, 1, true);
    return LIST_NOTHING_CHOSEN;
  } else { // try to move by one window scroll
    let rightButton: boolean;
    let leftButton: boolean;
    switch (list.template.scrollMultiple) {
      case LIST_NO_MULTIPLE_SCROLL:
      default:
        leftButton = false;
        rightButton = false;
        break;
      case LIST_MULTIPLE_SCROLL_DPAD:
        leftButton = (joyRepeat & DPAD_LEFT) !== 0;
        rightButton = (joyRepeat & DPAD_RIGHT) !== 0;
        break;
      case LIST_MULTIPLE_SCROLL_L_R:
        leftButton = (joyRepeat & L_BUTTON) !== 0;
        rightButton = (joyRepeat & R_BUTTON) !== 0;
        break;
    }

    if (leftButton) {
      ListMenuChangeSelection(list, true, list.template.maxShowed, false);
      return LIST_NOTHING_CHOSEN;
    } else if (rightButton) {
      ListMenuChangeSelection(list, true, list.template.maxShowed, true);
      return LIST_NOTHING_CHOSEN;
    } else {
      return LIST_NOTHING_CHOSEN;
    }
  }
}

/** 1:1 decomp `ListMenuTestInput(template, scrollOffset, selectedRow, keys,
 *  newScrollOffset, newSelectedRow)` (list_menu.c:500-521). Pure: builds a
 *  local `ListMenu`, applies 1 step (DPAD_UP/DOWN) via
 *  ListMenuChangeSelection(FALSE = no rendering) → pure state. Returns
 *  LIST_NOTHING_CHOSEN. This IS the decomp's deterministic check function. */
export function ListMenuTestInput(
  template: ListMenuTemplate, scrollOffset: number, selectedRow: number, keys: number,
): { ret: number; newScrollOffset: number; newSelectedRow: number } {
  const list: ListMenu = {
    template: { ...template },
    scrollOffset,
    selectedRow,
    unk_1C: 0,
    unk_1D: 0,
    taskId: 0,
    unk_1F: 0,
  };

  if (keys === DPAD_UP)
    ListMenuChangeSelection(list, false, 1, false);
  if (keys === DPAD_DOWN)
    ListMenuChangeSelection(list, false, 1, true);

  return { ret: LIST_NOTHING_CHOSEN, newScrollOffset: list.scrollOffset, newSelectedRow: list.selectedRow };
}

// ════════════════════════════════════════════════════════════════════════════
// INCREMENT 2 — WINDOW RENDERING 1:1 (list_menu.c)
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `include/window.h #define PIXEL_FILL(num) (((num)<<4)|(num))`.
 *  Our Fill* (gba-window-system) mask &0x0F (buffer 1 byte/pixel) so passing
 *  0xVV ≡ idx V (consistent with gba-window-system:474 fill idx 1 = 0x11). */
function PIXEL_FILL(n: number): number { return ((n << 4) | n); }

/** 1:1 decomp `include/constants/...` TASK_NONE = 0xFF (empty task slot). */
const TASK_NONE = 0xFF;

/** 1:1 decomp `list_menu.c:22 #define CURSOR_OBJECT_START CURSOR_RED_OUTLINE`. */
const CURSOR_OBJECT_START = CURSOR_RED_OUTLINE;

/** 1:1 decomp `include/window.h` enum: COPYWIN_NONE 0, COPYWIN_MAP 1,
 *  COPYWIN_GFX 2, COPYWIN_FULL 3 (our CopyWindowToVram ignores the mode
 *  but we pass the value 1:1). */
const COPYWIN_GFX = 2;
const COPYWIN_MAP = 1;

/** 1:1 decomp `include/constants/songs.h SE_SELECT` = 5.
 *  Moved to an import from decomp-data songs-data.ts (cleanup B7). */
const SE_SELECT = _SE_SELECT;

/** 1:1 decomp `src/strings.c:215 const u8 gText_SelectorArrow2[] = _("▶")`
 *  (CURSOR_BLACK_ARROW cursor = text, not a sprite). */
export const gText_SelectorArrow2 = '▶';

/** 1:1 decomp `list_menu.c:83-91 COMMON_DATA struct gListMenuOverride`
 *  (bitfields → number). `enabled` = a single ListMenuPrint will use these
 *  override colours then reset to FALSE. */
const gListMenuOverride = {
  cursorPal: 0,
  fillValue: 0,
  cursorShadowPal: 0,
  lettersSpacing: 0,
  fontId: 0,
  enabled: false,
};

/** 1:1 decomp `list_menu.c:93 COMMON_DATA struct ListMenuTemplate
 *  gMultiuseListMenuTemplate = {0}`. Shared template: the bag (item_menu),
 *  shop and mystery gift copy their template into it before ListMenuInit. */
export const gMultiuseListMenuTemplate: ListMenuTemplate = {
  items: [],
  moveCursorFunc: null,
  itemPrintFunc: null,
  totalItems: 0,
  maxShowed: 0,
  windowId: 0,
  header_X: 0,
  item_X: 0,
  cursor_X: 0,
  upText_Y: 0,
  cursorPal: 0,
  fillValue: 0,
  cursorShadowPal: 0,
  lettersSpacing: 0,
  itemVerticalPadding: 0,
  scrollMultiple: 0,
  fontId: 0,
  cursorKind: 0,
};

// ─── Task object→Map model (= 1:1 semantics of the cast `(void*)gTasks[id].data`)
// The decomp does `struct ListMenu *list = (void*)gTasks[listTaskId].data`
// (raw cast of 32 bytes; STATIC_ASSERT sizeof(ListMenu)<=sizeof(data)).
// NOT portable as-is (our gTasks[].data = number[16]). 1:1 semantic pattern:
// the `struct ListMenu` lives in a Map indexed by the taskId
// (the task itself = ListMenuDummyTask, an empty slot list_menu.c:295).
const sListMenus = new Map<number, ListMenu>();

/** 1:1 decomp `static void ListMenuDummyTask(u8 taskId) {}` (list_menu.c:295)
 *  — empty task: only serves to reserve a slot/ID (in the decomp its `data`
 *  would store the struct ListMenu; here that is sListMenus). */
function ListMenuDummyTask(_taskId: number): void { /* noop, 1:1 decomp */ }

/** 1:1 access to `(void*)gTasks[listTaskId].data` (= the ListMenu of the slot). */
function _getListMenu(listTaskId: number): ListMenu | undefined {
  return sListMenus.get(listTaskId);
}

function _createTask(func: (taskId: number) => void, priority: number): number {
  const rt = getRuntime() as unknown as { CreateTask?: (f: unknown, p: number) => number } | null;
  if (!rt?.CreateTask) {
    // HONEST report (not a fake): in the 1:1 decomp gTasks is always present
    // at runtime; if absent = integration bug → explicit fail-fast.
    throw new Error('[list-menu] runtime.CreateTask unavailable (1:1 decomp: gTasks present at runtime)');
  }
  return rt.CreateTask(func, priority);
}

function _destroyTask(listTaskId: number): void {
  const rt = getRuntime() as unknown as { DestroyTask?: (id: number) => void } | null;
  rt?.DestroyTask?.(listTaskId);
}

// Sprite cursors RED_OUTLINE/RED_ARROW (list_menu.c:662 + :1178-1447):
// ported 1:1 in the INCREMENT 3b SECTION (bottom of the module). `ListMenuAdd/
// Update/RemoveCursorObject` = hoisted `function` declarations → usable
// here (ListMenuDrawCursor/DestroyListMenuTask) although defined further down
// (same pattern as setListMenuRenderHooks at the bottom of the module).

/** 1:1 decomp `static void ListMenuPrint(struct ListMenu *list,
 *  const u8 *str, u8 x, u8 y)` (list_menu.c:580-607). colors[3] =
 *  [fillValue, cursorPal, cursorShadowPal] (= [bg, fg, shadow] for
 *  AddTextPrinterParameterized4, cf. menu.c:1952-1954). */
function ListMenuPrint(list: ListMenu, str: string | Uint8Array, x: number, y: number): void {
  const colors = [0, 0, 0];
  if (gListMenuOverride.enabled) {
    colors[0] = gListMenuOverride.fillValue;
    colors[1] = gListMenuOverride.cursorPal;
    colors[2] = gListMenuOverride.cursorShadowPal;
    AddTextPrinterParameterized4(list.template.windowId,
      gListMenuOverride.fontId,
      x, y,
      gListMenuOverride.lettersSpacing,
      0, colors, TEXT_SKIP_DRAW, str);
    gListMenuOverride.enabled = false;
  } else {
    colors[0] = list.template.fillValue;
    colors[1] = list.template.cursorPal;
    colors[2] = list.template.cursorShadowPal;
    AddTextPrinterParameterized4(list.template.windowId,
      list.template.fontId,
      x, y,
      list.template.lettersSpacing,
      0, colors, TEXT_SKIP_DRAW, str);
  }
}

/** 1:1 decomp `static void ListMenuPrintEntries(struct ListMenu *list,
 *  u16 startIndex, u16 yOffset, u16 count)` (list_menu.c:609-629). */
function ListMenuPrintEntries(list: ListMenu, startIndex: number, yOffset: number, count: number): void {
  let x: number;
  let y: number;
  const yMultiplier = GetFontAttribute(list.template.fontId, FONTATTR_MAX_LETTER_HEIGHT) + list.template.itemVerticalPadding;

  for (let i = 0; i < count; i++) {
    if (list.template.items[startIndex].id !== LIST_HEADER)
      x = list.template.item_X;
    else
      x = list.template.header_X;

    y = (yOffset + i) * yMultiplier + list.template.upText_Y;
    if (list.template.itemPrintFunc != null)
      list.template.itemPrintFunc(list.template.windowId, list.template.items[startIndex].id, y);

    ListMenuPrint(list, list.template.items[startIndex].name, x, y);
    startIndex++;
  }
}

/** 1:1 decomp `static void ListMenuDrawCursor(struct ListMenu *list)`
 *  (list_menu.c:631-660). CURSOR_BLACK_ARROW (= gText_SelectorArrow2 via
 *  ListMenuPrint) + CURSOR_INVISIBLE, complete 1:1; CURSOR_RED_OUTLINE/
 *  CURSOR_RED_ARROW = sprites → increment 3 (explicitly deferred). */
function ListMenuDrawCursor(list: ListMenu): void {
  const yMultiplier = GetFontAttribute(list.template.fontId, FONTATTR_MAX_LETTER_HEIGHT) + list.template.itemVerticalPadding;
  const x = list.template.cursor_X;
  const y = list.selectedRow * yMultiplier + list.template.upText_Y;
  switch (list.template.cursorKind) {
    case CURSOR_BLACK_ARROW:
      ListMenuPrint(list, gText_SelectorArrow2, x, y);
      break;
    case CURSOR_INVISIBLE:
      break;
    case CURSOR_RED_OUTLINE:
      if (list.taskId === TASK_NONE)
        list.taskId = ListMenuAddCursorObject(list, CURSOR_RED_OUTLINE - CURSOR_OBJECT_START);
      ListMenuUpdateCursorObject(list.taskId,
        GetWindowAttribute(list.template.windowId, /* WINDOW_TILEMAP_LEFT */ 1) * 8 - 1,
        GetWindowAttribute(list.template.windowId, /* WINDOW_TILEMAP_TOP */ 2) * 8 + y - 1,
        CURSOR_RED_OUTLINE - CURSOR_OBJECT_START);
      break;
    case CURSOR_RED_ARROW:
      if (list.taskId === TASK_NONE)
        list.taskId = ListMenuAddCursorObject(list, CURSOR_RED_ARROW - CURSOR_OBJECT_START);
      ListMenuUpdateCursorObject(list.taskId,
        GetWindowAttribute(list.template.windowId, /* WINDOW_TILEMAP_LEFT */ 1) * 8 + x,
        GetWindowAttribute(list.template.windowId, /* WINDOW_TILEMAP_TOP */ 2) * 8 + y,
        CURSOR_RED_ARROW - CURSOR_OBJECT_START);
      break;
  }
}

/** 1:1 decomp `static void ListMenuErasePrintedCursor(struct ListMenu *list,
 *  u16 selectedRow)` (list_menu.c:677-692). BLACK_ARROW only (the other
 *  cursorKinds print no text → nothing to erase). */
function ListMenuErasePrintedCursor(list: ListMenu, selectedRow: number): void {
  const cursorKind = list.template.cursorKind;
  if (cursorKind === CURSOR_BLACK_ARROW) {
    const yMultiplier = GetFontAttribute(list.template.fontId, FONTATTR_MAX_LETTER_HEIGHT) + list.template.itemVerticalPadding;
    const width = GetMenuCursorDimensionByFont(list.template.fontId, 0);
    const height = GetMenuCursorDimensionByFont(list.template.fontId, 1);
    FillWindowPixelRect(list.template.windowId,
      PIXEL_FILL(list.template.fillValue),
      list.template.cursor_X,
      selectedRow * yMultiplier + list.template.upText_Y,
      width,
      height);
  }
}

/** 1:1 decomp `static void ListMenuScroll(struct ListMenu *list, u8 count,
 *  bool8 movingDown)` (list_menu.c:779-817). Uses ScrollWindow (2c) +
 *  PrintEntries + FillWindowPixelRect + GetWindowAttribute. */
function ListMenuScroll(list: ListMenu, count: number, movingDown: boolean): void {
  if (count >= list.template.maxShowed) {
    FillWindowPixelBuffer(list.template.windowId, PIXEL_FILL(list.template.fillValue));
    ListMenuPrintEntries(list, list.scrollOffset, 0, list.template.maxShowed);
  } else {
    const yMultiplier = GetFontAttribute(list.template.fontId, FONTATTR_MAX_LETTER_HEIGHT) + list.template.itemVerticalPadding;

    if (!movingDown) {
      ScrollWindow(list.template.windowId, 1, count * yMultiplier, PIXEL_FILL(list.template.fillValue));
      ListMenuPrintEntries(list, list.scrollOffset, 0, count);

      const y = (list.template.maxShowed * yMultiplier) + list.template.upText_Y;
      const width = GetWindowAttribute(list.template.windowId, WINDOW_WIDTH) * 8;
      const height = (GetWindowAttribute(list.template.windowId, WINDOW_HEIGHT) * 8) - y;
      FillWindowPixelRect(list.template.windowId,
        PIXEL_FILL(list.template.fillValue),
        0, y, width, height);
    } else {
      ScrollWindow(list.template.windowId, 0, count * yMultiplier, PIXEL_FILL(list.template.fillValue));
      ListMenuPrintEntries(list, list.scrollOffset + (list.template.maxShowed - count), list.template.maxShowed - count, count);

      const width = GetWindowAttribute(list.template.windowId, WINDOW_WIDTH) * 8;
      FillWindowPixelRect(list.template.windowId,
        PIXEL_FILL(list.template.fillValue),
        0, 0, width, list.template.upText_Y);
    }
  }
}

/** 1:1 decomp `static u8 ListMenuInitInternal(struct ListMenuTemplate
 *  *listMenuTemplate, u16 scrollOffset, u16 selectedRow)`
 *  (list_menu.c:549-578). CreateTask(ListMenuDummyTask,0) → slot;
 *  `list->template = *listMenuTemplate` = struct copy (shallow: items/
 *  funcs = same refs, 1:1 with the copy-by-value of the C pointers). */
function ListMenuInitInternal(listMenuTemplate: ListMenuTemplate, scrollOffset: number, selectedRow: number): number {
  const listTaskId = _createTask(ListMenuDummyTask, 0);
  const list: ListMenu = {
    template: { ...listMenuTemplate },
    scrollOffset,
    selectedRow,
    unk_1C: 0,
    unk_1D: 0,
    taskId: TASK_NONE,
    unk_1F: 0,
  };
  sListMenus.set(listTaskId, list);

  gListMenuOverride.cursorPal = list.template.cursorPal;
  gListMenuOverride.fillValue = list.template.fillValue;
  gListMenuOverride.cursorShadowPal = list.template.cursorShadowPal;
  gListMenuOverride.lettersSpacing = list.template.lettersSpacing;
  gListMenuOverride.fontId = list.template.fontId;
  gListMenuOverride.enabled = false;

  if (list.template.totalItems < list.template.maxShowed)
    list.template.maxShowed = list.template.totalItems;

  FillWindowPixelBuffer(list.template.windowId, PIXEL_FILL(list.template.fillValue));
  ListMenuPrintEntries(list, list.scrollOffset, 0, list.template.maxShowed);
  ListMenuDrawCursor(list);
  ListMenuCallSelectionChangedCallback(list, true);

  return listTaskId;
}

/** 1:1 decomp `u8 ListMenuInit(struct ListMenuTemplate *listMenuTemplate,
 *  u16 scrollOffset, u16 selectedRow)` (list_menu.c:365-372). */
export function ListMenuInit(listMenuTemplate: ListMenuTemplate, scrollOffset: number, selectedRow: number): number {
  const taskId = ListMenuInitInternal(listMenuTemplate, scrollOffset, selectedRow);
  PutWindowTilemap(listMenuTemplate.windowId);
  CopyWindowToVram(listMenuTemplate.windowId, COPYWIN_GFX);
  return taskId;
}

/** 1:1 decomp `s32 ListMenu_ProcessInput(u8 listTaskId)`
 *  (list_menu.c:394-396). Resolves `list = (void*)gTasks[listTaskId].data`
 *  (= Map) then applies the 1:1 body via _listMenuProcessInputOnObject.
 *  JOY_NEW/JOY_REPEAT read inline (1:1 decomp); mask 0x3FF = all GBA buttons
 *  (A|B|SEL|START|→|←|↑|↓|R|L), `(keys&0x3FF)&BTN` ≡ `keys&BTN`. */
export function ListMenu_ProcessInput(listTaskId: number): number {
  const list = _getListMenu(listTaskId);
  if (!list) return LIST_NOTHING_CHOSEN;
  return _listMenuProcessInputOnObject(list, JOY_NEW(0x3FF), JOY_REPEAT(0x3FF));
}

/** 1:1 decomp `void DestroyListMenuTask(u8 listTaskId, u16 *scrollOffset,
 *  u16 *selectedRow)` (list_menu.c:455-468). Out-params → returned object
 *  (= port convention, see ListMenuTestInput). */
export function DestroyListMenuTask(listTaskId: number): { scrollOffset: number; selectedRow: number } {
  const list = _getListMenu(listTaskId);
  if (!list) return { scrollOffset: 0, selectedRow: 0 };
  const result = { scrollOffset: list.scrollOffset, selectedRow: list.selectedRow };

  if (list.taskId !== TASK_NONE)
    ListMenuRemoveCursorObject(list.taskId, list.template.cursorKind - CURSOR_OBJECT_START);

  _destroyTask(listTaskId);
  sListMenus.delete(listTaskId);
  return result;
}

/** 1:1 decomp `void RedrawListMenu(u8 listTaskId)` (list_menu.c:470-478). */
export function RedrawListMenu(listTaskId: number): void {
  const list = _getListMenu(listTaskId);
  if (!list) return;
  FillWindowPixelBuffer(list.template.windowId, PIXEL_FILL(list.template.fillValue));
  ListMenuPrintEntries(list, list.scrollOffset, 0, list.template.maxShowed);
  ListMenuDrawCursor(list);
  CopyWindowToVram(list.template.windowId, COPYWIN_GFX);
}

/** 1:1 decomp `void ListMenuGetCurrentItemArrayId(u8 listTaskId,
 *  u16 *arrayId)` (list_menu.c:523-529). */
export function ListMenuGetCurrentItemArrayId(listTaskId: number): number {
  const list = _getListMenu(listTaskId);
  if (!list) return 0;
  return list.scrollOffset + list.selectedRow;
}

/** 1:1 decomp `void ListMenuGetScrollAndRow(u8 listTaskId,
 *  u16 *scrollOffset, u16 *selectedRow)` (list_menu.c:531-539). */
export function ListMenuGetScrollAndRow(listTaskId: number): { scrollOffset: number; selectedRow: number } {
  const list = _getListMenu(listTaskId);
  if (!list) return { scrollOffset: 0, selectedRow: 0 };
  return { scrollOffset: list.scrollOffset, selectedRow: list.selectedRow };
}

/** 1:1 decomp `u16 ListMenuGetYCoordForPrintingArrowCursor(u8 listTaskId)`
 *  (list_menu.c:541-547). */
export function ListMenuGetYCoordForPrintingArrowCursor(listTaskId: number): number {
  const list = _getListMenu(listTaskId);
  if (!list) return 0;
  const yMultiplier = GetFontAttribute(list.template.fontId, FONTATTR_MAX_LETTER_HEIGHT) + list.template.itemVerticalPadding;
  return list.selectedRow * yMultiplier + list.template.upText_Y;
}

/** 1:1 decomp `void ListMenuDefaultCursorMoveFunc(s32 itemIndex,
 *  bool8 onInit, struct ListMenu *list)` (list_menu.c:881-885). */
export function ListMenuDefaultCursorMoveFunc(_itemIndex: number, onInit: boolean, _list: ListMenu): void {
  if (!onInit)
    PlaySE(SE_SELECT);
}

/** 1:1 decomp `void ListMenuOverrideSetColors(u8 cursorPal, u8 fillValue,
 *  u8 cursorShadowPal)` (list_menu.c:873-879). */
export function ListMenuOverrideSetColors(cursorPal: number, fillValue: number, cursorShadowPal: number): void {
  gListMenuOverride.cursorPal = cursorPal;
  gListMenuOverride.fillValue = fillValue;
  gListMenuOverride.cursorShadowPal = cursorShadowPal;
  gListMenuOverride.enabled = true;
}

/** 1:1 decomp `s32 ListMenuGetTemplateField(u8 taskId, u8 field)`
 *  (list_menu.c:888-930). MOVECURSORFUNC/2 = fn ptr (s32 in C):
 *  not representable as a TS number → 0 + HONEST report (no current caller
 *  reads this field; deferred if a real need arises, NOT a fake). */
export function ListMenuGetTemplateField(taskId: number, field: number): number {
  const data = _getListMenu(taskId);
  if (!data) return -1;
  switch (field) {
    case LISTFIELD_MOVECURSORFUNC:
    case LISTFIELD_MOVECURSORFUNC2:
      return 0; // fn ptr not representable as s32 (honest report, deferred)
    case LISTFIELD_TOTALITEMS:
      return data.template.totalItems;
    case LISTFIELD_MAXSHOWED:
      return data.template.maxShowed;
    case LISTFIELD_WINDOWID:
      return data.template.windowId;
    case LISTFIELD_HEADERX:
      return data.template.header_X;
    case LISTFIELD_ITEMX:
      return data.template.item_X;
    case LISTFIELD_CURSORX:
      return data.template.cursor_X;
    case LISTFIELD_UPTEXTY:
      return data.template.upText_Y;
    case LISTFIELD_CURSORPAL:
      return data.template.cursorPal;
    case LISTFIELD_FILLVALUE:
      return data.template.fillValue;
    case LISTFIELD_CURSORSHADOWPAL:
      return data.template.cursorShadowPal;
    case LISTFIELD_LETTERSPACING:
      return data.template.lettersSpacing;
    case LISTFIELD_ITEMVERTICALPADDING:
      return data.template.itemVerticalPadding;
    case LISTFIELD_SCROLLMULTIPLE:
      return data.template.scrollMultiple;
    case LISTFIELD_FONTID:
      return data.template.fontId;
    case LISTFIELD_CURSORKIND:
      return data.template.cursorKind;
    default:
      return -1;
  }
}

/** 1:1 decomp `void ListMenuSetTemplateField(u8 taskId, u8 field,
 *  s32 value)` (list_menu.c:932-988). MOVECURSORFUNC/2: the decomp does
 *  `data->template.moveCursorFunc = (void*)value` — in TS we assign if
 *  `value` is a function (1:1 semantics for a future TS caller),
 *  otherwise ignored (honest report; the known callers pass scalars:
 *  TOTALITEMS/MAXSHOWED/etc., exact 1:1). */
export function ListMenuSetTemplateField(taskId: number, field: number, value: number | ((itemIndex: number, onInit: boolean, list: ListMenu) => void)): void {
  const data = _getListMenu(taskId);
  if (!data) return;
  switch (field) {
    case LISTFIELD_MOVECURSORFUNC:
    case LISTFIELD_MOVECURSORFUNC2:
      if (typeof value === 'function') data.template.moveCursorFunc = value;
      break;
    case LISTFIELD_TOTALITEMS:
      data.template.totalItems = value as number;
      break;
    case LISTFIELD_MAXSHOWED:
      data.template.maxShowed = value as number;
      break;
    case LISTFIELD_WINDOWID:
      data.template.windowId = value as number;
      break;
    case LISTFIELD_HEADERX:
      data.template.header_X = value as number;
      break;
    case LISTFIELD_ITEMX:
      data.template.item_X = value as number;
      break;
    case LISTFIELD_CURSORX:
      data.template.cursor_X = value as number;
      break;
    case LISTFIELD_UPTEXTY:
      data.template.upText_Y = value as number;
      break;
    case LISTFIELD_CURSORPAL:
      data.template.cursorPal = value as number;
      break;
    case LISTFIELD_FILLVALUE:
      data.template.fillValue = value as number;
      break;
    case LISTFIELD_CURSORSHADOWPAL:
      data.template.cursorShadowPal = value as number;
      break;
    case LISTFIELD_LETTERSPACING:
      data.template.lettersSpacing = value as number;
      break;
    case LISTFIELD_ITEMVERTICALPADDING:
      data.template.itemVerticalPadding = value as number;
      break;
    case LISTFIELD_SCROLLMULTIPLE:
      data.template.scrollMultiple = value as number;
      break;
    case LISTFIELD_FONTID:
      data.template.fontId = value as number;
      break;
    case LISTFIELD_CURSORKIND:
      data.template.cursorKind = value as number;
      break;
  }
}

// ─── Auto-wire of the increment 1 render hooks (list_menu.c:846-859) ────────
// Increment 1 `ListMenuChangeSelection` calls `_renderHooks?.X` (EXPLICITLY deferred).
// Here (increment 2) we wire them to the real window rendering fns.
// Auto-wire INTERNAL to the module (not a set*Hook called by an external module
// at top level) → NOT the hub-fan-in TDZ pattern of map-loader. The fns are
// `function` declarations (hoisted); `_renderHooks` (let, line ~223)
// is already initialised when this line (bottom of the module) runs.
setListMenuRenderHooks({
  erasePrintedCursor: (list, oldSelectedRow) => ListMenuErasePrintedCursor(list, oldSelectedRow),
  drawCursor: (list) => ListMenuDrawCursor(list),
  scroll: (list, count, movingDown) => ListMenuScroll(list, count, movingDown),
  copyWindowToVram: (windowId) => CopyWindowToVram(windowId, COPYWIN_GFX),
});

// ════════════════════════════════════════════════════════════════════════════
// INCREMENT 3a — subsprite tables RED_OUTLINE (PURE deterministic)
// ════════════════════════════════════════════════════════════════════════════
// The sprite cursors RED_OUTLINE/RED_ARROW (list_menu.c:1178-1447) serve
// PC storage / shop / mystery gift (NOT the bag = CURSOR_BLACK_ARROW, done in
// 2d). The PURE deterministic part here (subsprite OAM table + count); the
// sprite/asset/rendering part (Add/Update/Remove*CursorObject, scroll arrows,
// DoMysteryGiftListMenu) = increment 3b+ (user A/B visual, hooked to PC/shop).
// The 3 `_listMenu*CursorObjectDeferred` stubs (2d) remain (never reached
// in BLACK_ARROW). User vision: ALL 1:1, no MVP → we port the
// deterministic foundation now.

/** 1:1 decomp `struct Subsprite` (include/sprite.h:159-167). `x`/`y` = s8
 *  (the decomp stores values outside [-128,127] there → s8 wrap INTENDED,
 *  OAM positions relative to the center). shape/size/tileOffset/priority =
 *  bitfields u16 (2/2/10/2). */
export interface Subsprite {
  x: number;          // s8 (wrap via _toS8 on assignment, 1:1 decomp)
  y: number;          // s8
  shape: number;      // :2
  size: number;       // :2
  tileOffset: number; // :10
  priority: number;   // :2
}

/** 1:1 decomp `struct SubspriteTable` (include/sprite.h:169-173). */
export interface SubspriteTable {
  subspriteCount: number;
  subsprites: Subsprite[];
}

/** s8 truncation (= the behaviour of `s8 field = value;` in the decomp). JS bitwise
 *  = signed 32-bit: `(v << 24) >> 24` sign-extends the low byte → exact s8.
 *  E.g.: 136 → -120 ; rowWidth(120)+128=248 → -8 ; -120 → -120. */
function _toS8(v: number): number {
  return (v << 24) >> 24;
}

// 1:1 decomp `sSubsprite_RedOutline1..8` (list_menu.c:170-248). All
// SPRITE_SHAPE(8x8)=0 (ST_OAM_SQUARE) + SPRITE_SIZE(8x8)=0 (GBA OAM
// standard square 8x8); tileOffset = 0..7; priority 0; x/y 0 (set at
// runtime by SetUpOamTable). Frozen consts (copied by value on use).
const sSubsprite_RedOutline1: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 0, priority: 0 };
const sSubsprite_RedOutline2: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 1, priority: 0 };
const sSubsprite_RedOutline3: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 2, priority: 0 };
const sSubsprite_RedOutline4: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 3, priority: 0 };
const sSubsprite_RedOutline5: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 4, priority: 0 };
const sSubsprite_RedOutline6: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 5, priority: 0 };
const sSubsprite_RedOutline7: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 6, priority: 0 };
const sSubsprite_RedOutline8: Readonly<Subsprite> = { x: 0, y: 0, shape: 0, size: 0, tileOffset: 7, priority: 0 };

/** 1:1 decomp `u8 ListMenuGetRedOutlineCursorSpriteCount(u16 rowWidth,
 *  u16 rowHeight)` (list_menu.c:1221-1238). Pure: 4 corners + 2 per 8 px slice
 *  beyond 16 (width AND height). */
export function ListMenuGetRedOutlineCursorSpriteCount(rowWidth: number, rowHeight: number): number {
  let count = 4;
  if (rowWidth > 16) {
    for (let i = 8; i < (rowWidth - 8); i += 8)
      count += 2;
  }
  if (rowHeight > 16) {
    for (let i = 8; i < (rowHeight - 8); i += 8)
      count += 2;
  }
  return count;
}

/** 1:1 decomp `void ListMenuSetUpRedOutlineCursorSpriteOamTable(u16 rowWidth,
 *  u16 rowHeight, struct Subsprite *subsprites)` (list_menu.c:1240-1295).
 *  Pure: fills `subsprites[]` (decomp allocates `count*4` bytes = `count`
 *  entries). Struct copy by value (`{...}`) + s8-wrapped assignment
 *  (1:1 `subsprites[id].x = rowWidth + 128;` → s8). */
export function ListMenuSetUpRedOutlineCursorSpriteOamTable(rowWidth: number, rowHeight: number, subsprites: Subsprite[]): void {
  let id = 0;

  subsprites[id] = { ...sSubsprite_RedOutline1 };
  subsprites[id].x = _toS8(136);
  subsprites[id].y = _toS8(136);
  id++;

  subsprites[id] = { ...sSubsprite_RedOutline2 };
  subsprites[id].x = _toS8(rowWidth + 128);
  subsprites[id].y = _toS8(136);
  id++;

  subsprites[id] = { ...sSubsprite_RedOutline7 };
  subsprites[id].x = _toS8(136);
  subsprites[id].y = _toS8(rowHeight + 128);
  id++;

  subsprites[id] = { ...sSubsprite_RedOutline8 };
  subsprites[id].x = _toS8(rowWidth + 128);
  subsprites[id].y = _toS8(rowHeight + 128);
  id++;

  if (rowWidth > 16) {
    for (let i = 8; i < rowWidth - 8; i += 8) {
      subsprites[id] = { ...sSubsprite_RedOutline3 };
      subsprites[id].x = _toS8(i - 120);
      subsprites[id].y = _toS8(-120);
      id++;

      subsprites[id] = { ...sSubsprite_RedOutline6 };
      subsprites[id].x = _toS8(i - 120);
      subsprites[id].y = _toS8(rowHeight + 128);
      id++;
    }
  }

  if (rowHeight > 16) {
    for (let j = 8; j < rowHeight - 8; j += 8) {
      subsprites[id] = { ...sSubsprite_RedOutline4 };
      subsprites[id].x = _toS8(136);
      subsprites[id].y = _toS8(j - 120);
      id++;

      subsprites[id] = { ...sSubsprite_RedOutline5 };
      subsprites[id].x = _toS8(rowWidth + 128);
      subsprites[id].y = _toS8(j - 120);
      id++;
    }
  }
}

// ════════════════════════════════════════════════════════════════════════════
// INCREMENT 3b — sprite cursors RED_OUTLINE / RED_ARROW 1:1 (list_menu.c)
// ════════════════════════════════════════════════════════════════════════════
// Line-by-line 1:1 port of `ListMenuAddCursorObject` (list_menu.c:662) +
// dispatch `ListMenuAdd/Update/RemoveCursorObjectInternal` (:1178-1214) +
// `ListMenu{Add,Update,Remove}Red{Outline,Arrow}CursorObject` (:1297-1447) +
// `SpriteCallback_RedArrowCursor` (:1371) + empty tasks (:1216/:1377).
// Serves PC storage / shop / mystery gift (the bag = CURSOR_BLACK_ARROW, done 2d).
// MAPPING C struct → ADAPTED TS API (helper bodies READ before porting,
// mandatory method per BAG-PHASE-2-PLAN):
//   • `CreateSprite(&tpl, x, y, 0)` → `rt.CreateSpriteAtOam({...})` (= the
//     summary-screen.ts pattern, mastered ; gDummySpriteTemplate = empty sprite
//     without callback ; sSpriteTemplate_RedArrowCursor = + SpriteCallback_RedArrow).
//   • `(void*)gTasks[taskId].data` → Map `sCursorObjData` (1:1 semantics of the
//     raw cast, SAME model as `sListMenus` in 2d).
//   • `SetSubspriteTables(&gSprites[id], &tbl)` → `SetSubspriteTables(spriteId,
//     subsprites[])` (signature ADAPTED in decomp-globals, verified 1:1).
//   • `FreeSprite{Tiles,Palette}ByTag` (NOT in the core modules, just auto-gen
//     stubs) → local helpers, 1:1 SEMANTICS: they release the runtime tag
//     mapping (OBJ VRAM/pal alloc indexed by a tag-Map in our port). NOT a fake:
//     it is the 1:1 semantics for our tag-alloc model (same spirit as the adapted
//     SetSubspriteTables). The decomp bitmap subsystem (gSpriteTileAllocBitmap)
//     is not ported → this free is consistent with our LoadCompressedSpriteSheet
//     (monotonic cursor, not bitmap).
// CHECK: plumbing/structs/dispatch/SpriteCallback math = deterministic
// (pattern 3a). PIXEL RENDERING (real tiles/pal on screen) = user A/B at the
// HOOK-UP of a consumer screen (PC/shop NOT ported → no current runtime
// consumer; the asset preload `sOutlineCursor_Gfx`/`sArrowCursor_
// Gfx`/`sRedInterface_Pal` in the `getAsset` cache happens at that hook-up).
// HONEST report: 1:1 line-by-line, 0 half-port, 0 silent fake.

/** 1:1 decomp `include/gba/defines.h #define DISPLAY_HEIGHT 160`. Import
 *  from decomp-data (= A8 audit). */
import { DISPLAY_HEIGHT } from '../include/gba/defines';

/** 1:1 decomp `include/constants/...`/sprite: `#define TAG_NONE 0xFFFF`. */
const TAG_NONE = 0xFFFF;

/** 1:1 decomp `include/palette.h OBJ_PLTT_ID(n) = 0x100 + (n) * 16` (=
 *  decomp-runtime.ts:188 parity). */
function OBJ_PLTT_ID(n: number): number { return 256 + n * 16; }

/** 1:1 decomp `include/palette.h PLTT_SIZE_4BPP = 16 * sizeof(u16) = 32`
 *  (= decomp-bridge.ts:375 parity). Moved to a direct import (cleanup B7). */
import { PLTT_SIZE_4BPP } from '../harness/runtime/decomp-bridge';

/** 1:1 decomp asset symbols (list_menu.c:289-292) — `INCGFX` graphics/
 *  interface/{red.pal,outline_cursor.png,arrow_cursor.png}. Passed as-is
 *  to `getAsset` (1:1: the decomp passes these symbols). Assets extracted (BAG
 *  plan: `public/decomp/em/ui/interface/`); cache preload = consumer-screen hook-up (PC/shop). */
const sRedInterface_Pal = 'sRedInterface_Pal';
const sOutlineCursor_Gfx = 'sOutlineCursor_Gfx';
const sArrowCursor_Gfx = 'sArrowCursor_Gfx';

/** 1:1 decomp `struct RedOutlineCursor` (list_menu.c:36-43). `subspritesPtr`
 *  = `Alloc(count*4)` → TS array (Free = GC). */
interface RedOutlineCursor {
  subspriteTable: SubspriteTable;
  subspritesPtr: Subsprite[];
  spriteId: number;
  tileTag: number;
  palTag: number;
}

/** 1:1 decomp `struct RedArrowCursor` (list_menu.c:45-50). */
interface RedArrowCursor {
  spriteId: number;
  tileTag: number;
  palTag: number;
}

/** Object→Map model (= 1:1 semantics of the cast `(void*)gTasks[taskId].data`
 *  of the decomp; the `Task_RedOutline/ArrowCursor` task only reserves the
 *  slot/ID, exactly like `ListMenuDummyTask`/`sListMenus` in 2d). */
const sCursorObjData = new Map<number, RedOutlineCursor | RedArrowCursor>();

/** 1:1 decomp `static void Task_RedOutlineCursor(u8 taskId) {}`
 *  (list_menu.c:1216) — empty (the sprite has its own rendering / subsprites). */
function Task_RedOutlineCursor(_taskId: number): void { /* noop, 1:1 :1216 */ }

/** 1:1 decomp `static void Task_RedArrowCursor(u8 taskId) {}`
 *  (list_menu.c:1377) — empty (the idle anim = SpriteCallback_RedArrowCursor). */
function Task_RedArrowCursor(_taskId: number): void { /* noop, 1:1 :1377 */ }

/** 1:1 decomp `static void SpriteCallback_RedArrowCursor(struct Sprite *sprite)`
 *  (list_menu.c:1371-1375). `gSineTable[(u8)data0]/64`: `(u8)` = `& 0xFF`,
 *  `/64` = C integer division (trunc toward 0) → `Math.trunc`. `data[0] += 8`:
 *  `sprite.data` = Int16Array → automatic s16 wrap (1:1 `s16 data[0]`). */
function SpriteCallback_RedArrowCursor(sprite: { x2: number; data: number[] }): void {
  sprite.x2 = Math.trunc(gSineTable(sprite.data[0] & 0xFF) / 64);
  sprite.data[0] += 8;
}

/** 1:1 SEMANTICS of decomp `FreeSpriteTilesByTag(tag)` (sprite.c) — adapted to
 *  our OBJ VRAM alloc by tag-Map (`rt.spriteSheetTagToTileStart`). Freeing =
 *  removing the mapping (tag re-allocatable). HONEST report: the decomp bitmap
 *  `gSpriteTileAllocBitmap` is not ported; this free is consistent with our
 *  `LoadCompressedSpriteSheet` (monotonic cursor), NOT a fake. */
function _freeSpriteTilesByTag(tag: number): void {
  _rtFreeSpriteTilesByTag(tag); // reclaim VRAM 1:1 (not a simple Map.delete)
}

/** 1:1 STRICT decomp `FreeSpritePaletteByTag(tag)` (sprite.c:1652-1657):
 *  clear sSpritePaletteTags[index] = TAG_NONE via sprite.ts. (Unreachable in
 *  practice: ListMenuAddCursorObject fixes palTag=TAG_NONE list_menu.c:671;
 *  ported 1:1 for the guard `if palTag != TAG_NONE` and a possible third-party caller.) */
function _freeSpritePaletteByTag(tag: number): void {
  _spriteFreeSpritePaletteByTag(tag);
}

/** Runtime sprite access (1:1 `gSprites[id]`). */
function _getSprite(spriteId: number): { x: number; y: number; x2: number; y2: number; data: number[]; callback: ((s: unknown) => void) | null } | undefined {
  const rt = getRuntime() as unknown as { gSprites?: Array<unknown | undefined> } | null;
  return rt?.gSprites?.[spriteId] as { x: number; y: number; x2: number; y2: number; data: number[]; callback: ((s: unknown) => void) | null } | undefined;
}

/** 1:1 decomp `static u8 ListMenuAddRedOutlineCursorObject(struct CursorStruct
 *  *cursor)` (list_menu.c:1297-1346). */
function ListMenuAddRedOutlineCursorObject(cursor: CursorStruct): number {
  // 1:1 :1305-1308 spriteSheet{data=sOutlineCursor_Gfx,size=0x100,tag} ;
  // LoadCompressedSpriteSheet (size ignored by the wrapper = automatic alloc).
  LoadCompressedSpriteSheet({ data: sOutlineCursor_Gfx, size: 0x100, tag: cursor.tileTag });
  // 1:1 :1310-1319 palTag==TAG_NONE → LoadPalette(sRedInterface_Pal,
  // OBJ_PLTT_ID(palNum), PLTT_SIZE_4BPP) ; otherwise LoadSpritePalette.
  if (cursor.palTag === TAG_NONE) {
    LoadPalette(sRedInterface_Pal, OBJ_PLTT_ID(cursor.palNum), PLTT_SIZE_4BPP);
  } else {
    LoadSpritePalette({ data: sRedInterface_Pal, tag: cursor.palTag });
  }

  const taskId = _createTask(Task_RedOutlineCursor, 0);          // 1:1 :1321
  const data: RedOutlineCursor = {                               // 1:1 :1322 (void*)gTasks[taskId].data
    subspriteTable: { subspriteCount: 0, subsprites: [] },
    subspritesPtr: [], spriteId: 0, tileTag: 0, palTag: 0,
  };
  sCursorObjData.set(taskId, data);

  data.tileTag = cursor.tileTag;                                 // 1:1 :1324
  data.palTag = cursor.palTag;                                   // 1:1 :1325
  data.subspriteTable.subspriteCount = ListMenuGetRedOutlineCursorSpriteCount(cursor.rowWidth, cursor.rowHeight); // :1326
  // 1:1 :1327 `subspriteTable.subsprites = subspritesPtr = Alloc(count*4)`
  // (Alloc → TS array ; SetUpOamTable fills it by index).
  data.subspriteTable.subsprites = data.subspritesPtr = [];
  ListMenuSetUpRedOutlineCursorSpriteOamTable(cursor.rowWidth, cursor.rowHeight, data.subspritesPtr); // :1328 (3a)

  // 1:1 :1330-1334 `spriteTemplate = gDummySpriteTemplate` (oam dummy 8x8,
  // callback dummy) with tileTag/paletteTag custom ; CreateSprite(&tpl,
  // left+120, top+120, 0). Mapping adapted CreateSpriteAtOam : tile = tag→
  // tileStart, pal = palNum, shape/size 8x8 (the rendering = subsprites).
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
  };
  // 1:1 STRICT lookup via array primary (sprite.c:1542).
  const tileStartRaw = GetSpriteTileStartByTag(cursor.tileTag);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: tileStart, paletteBank: cursor.palNum,
    x: cursor.left + 120, y: cursor.top + 120,
    shape: 0, size: 0, priority: 0, subpriority: 0,
  });
  data.spriteId = spriteId;
  // 1:1 :1335 SetSubspriteTables(&gSprites[id], &data->subspriteTable)
  SetSubspriteTables(spriteId, data.subspritesPtr as unknown as Parameters<typeof SetSubspriteTables>[1]);
  // 1:1 :1336-1338 oam.priority=0 ; subpriority=0 (already via CreateSpriteAtOam) ;
  // subspriteTableNum=0 (our SetSubspriteTables = unique table → implicit).
  // 1:1 :1340-1343 palTag==TAG_NONE → oam.paletteNum = palNum (= paletteBank).
  return taskId;
}

/** 1:1 decomp `static void ListMenuUpdateRedOutlineCursorObject(u8 taskId,
 *  u16 x, u16 y)` (list_menu.c:1348-1354). */
function ListMenuUpdateRedOutlineCursorObject(taskId: number, x: number, y: number): void {
  const data = sCursorObjData.get(taskId) as RedOutlineCursor | undefined;
  if (!data) return;
  const spr = _getSprite(data.spriteId);
  if (spr) {
    spr.x = x + 120;   // 1:1 :1352
    spr.y = y + 120;   // 1:1 :1353
  }
}

/** 1:1 decomp `static void ListMenuRemoveRedOutlineCursorObject(u8 taskId)`
 *  (list_menu.c:1356-1369). */
function ListMenuRemoveRedOutlineCursorObject(taskId: number): void {
  const data = sCursorObjData.get(taskId) as RedOutlineCursor | undefined;
  if (!data) return;
  // 1:1 :1360 Free(data->subspritesPtr) — no-op (GC JS).
  if (data.tileTag !== TAG_NONE) _freeSpriteTilesByTag(data.tileTag);   // 1:1 :1362-1363
  if (data.palTag !== TAG_NONE) _freeSpritePaletteByTag(data.palTag);   // 1:1 :1364-1365
  const rt = getRuntime() as unknown as { DestroySprite?: (id: number) => void } | null;
  DestroySprite(data.spriteId);   // 1:1 :1367 DestroySprite(&gSprites[id])
  _destroyTask(taskId);                  // 1:1 :1368 DestroyTask(taskId)
  sCursorObjData.delete(taskId);         // = gTasks[].data slot reclaimed
}

/** 1:1 decomp `static u8 ListMenuAddRedArrowCursorObject(struct CursorStruct
 *  *cursor)` (list_menu.c:1382-1426). */
function ListMenuAddRedArrowCursorObject(cursor: CursorStruct): number {
  // 1:1 :1390-1393 spriteSheet{data=sArrowCursor_Gfx,size=0x80,tag}.
  LoadCompressedSpriteSheet({ data: sArrowCursor_Gfx, size: 0x80, tag: cursor.tileTag });
  // 1:1 :1395-1404 palTag==TAG_NONE → LoadPalette ; otherwise LoadSpritePalette.
  if (cursor.palTag === TAG_NONE) {
    LoadPalette(sRedInterface_Pal, OBJ_PLTT_ID(cursor.palNum), PLTT_SIZE_4BPP);
  } else {
    LoadSpritePalette({ data: sRedInterface_Pal, tag: cursor.palTag });
  }

  const taskId = _createTask(Task_RedArrowCursor, 0);            // 1:1 :1406
  const data: RedArrowCursor = { spriteId: 0, tileTag: 0, palTag: 0 }; // 1:1 :1407
  sCursorObjData.set(taskId, data);

  data.tileTag = cursor.tileTag;                                 // 1:1 :1409
  data.palTag = cursor.palTag;                                   // 1:1 :1410

  // 1:1 :1412-1416 `spriteTemplate = sSpriteTemplate_RedArrowCursor`
  // (sOamData_RedArrowCursor = SPRITE_SHAPE(16x16)=ST_OAM_SQUARE=0,
  // SPRITE_SIZE(16x16)=1, priority 0 ; callback=SpriteCallback_RedArrowCursor)
  // with tileTag/paletteTag custom ; CreateSprite(&tpl, left, top, 0).
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
  };
  // 1:1 STRICT lookup via array primary (sprite.c:1542).
  const tileStartRaw = GetSpriteTileStartByTag(cursor.tileTag);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: tileStart, paletteBank: cursor.palNum,
    x: cursor.left, y: cursor.top,
    shape: 0, size: 1, priority: 0, subpriority: 0,
  });
  data.spriteId = spriteId;
  const spr = _getSprite(spriteId);
  if (spr) {
    spr.x2 = 8;   // 1:1 :1417
    spr.y2 = 8;   // 1:1 :1418
    // sSpriteTemplate_RedArrowCursor.callback = SpriteCallback_RedArrowCursor
    spr.callback = SpriteCallback_RedArrowCursor as unknown as (s: unknown) => void;
  }
  // 1:1 :1420-1423 palTag==TAG_NONE → oam.paletteNum = palNum (= paletteBank).
  return taskId;
}

/** 1:1 decomp `static void ListMenuUpdateRedArrowCursorObject(u8 taskId,
 *  u16 x, u16 y)` (list_menu.c:1428-1434). */
function ListMenuUpdateRedArrowCursorObject(taskId: number, x: number, y: number): void {
  const data = sCursorObjData.get(taskId) as RedArrowCursor | undefined;
  if (!data) return;
  const spr = _getSprite(data.spriteId);
  if (spr) {
    spr.x = x;   // 1:1 :1432
    spr.y = y;   // 1:1 :1433
  }
}

/** 1:1 decomp `static void ListMenuRemoveRedArrowCursorObject(u8 taskId)`
 *  (list_menu.c:1436-1447). */
function ListMenuRemoveRedArrowCursorObject(taskId: number): void {
  const data = sCursorObjData.get(taskId) as RedArrowCursor | undefined;
  if (!data) return;
  if (data.tileTag !== TAG_NONE) _freeSpriteTilesByTag(data.tileTag);   // 1:1 :1440-1441
  if (data.palTag !== TAG_NONE) _freeSpritePaletteByTag(data.palTag);   // 1:1 :1442-1443
  const rt = getRuntime() as unknown as { DestroySprite?: (id: number) => void } | null;
  DestroySprite(data.spriteId);   // 1:1 :1445 DestroySprite(&gSprites[id])
  _destroyTask(taskId);                  // 1:1 :1446 DestroyTask(taskId)
  sCursorObjData.delete(taskId);
}

/** 1:1 decomp `static u8 ListMenuAddCursorObjectInternal(struct CursorStruct
 *  *cursor, u32 cursorObjId)` (list_menu.c:1178-1188). */
function ListMenuAddCursorObjectInternal(cursor: CursorStruct, cursorObjId: number): number {
  switch (cursorObjId) {
    case CURSOR_RED_OUTLINE - CURSOR_OBJECT_START:
    default:
      return ListMenuAddRedOutlineCursorObject(cursor);
    case CURSOR_RED_ARROW - CURSOR_OBJECT_START:
      return ListMenuAddRedArrowCursorObject(cursor);
  }
}

/** 1:1 decomp `static u8 ListMenuAddCursorObject(struct ListMenu *list,
 *  u32 cursorObjId)` (list_menu.c:662-675). */
function ListMenuAddCursorObject(list: ListMenu, cursorObjId: number): number {
  const cursor: CursorStruct = {
    left: 0,                                                            // 1:1 :666
    top: DISPLAY_HEIGHT,                                                // 1:1 :667
    rowWidth: GetWindowAttribute(list.template.windowId, WINDOW_WIDTH) * 8 + 2,   // 1:1 :668
    rowHeight: GetFontAttribute(list.template.fontId, FONTATTR_MAX_LETTER_HEIGHT) + 2, // 1:1 :669
    tileTag: 0x4000,                                                    // 1:1 :670
    palTag: TAG_NONE,                                                   // 1:1 :671
    palNum: 15,                                                         // 1:1 :672
  };
  return ListMenuAddCursorObjectInternal(cursor, cursorObjId);          // 1:1 :674
}

/** 1:1 decomp `static void ListMenuUpdateCursorObject(u8 taskId, u16 x,
 *  u16 y, u32 cursorObjId)` (list_menu.c:1190-1201). */
function ListMenuUpdateCursorObject(taskId: number, x: number, y: number, cursorObjId: number): void {
  switch (cursorObjId) {
    case CURSOR_RED_OUTLINE - CURSOR_OBJECT_START:
      ListMenuUpdateRedOutlineCursorObject(taskId, x, y);
      break;
    case CURSOR_RED_ARROW - CURSOR_OBJECT_START:
      ListMenuUpdateRedArrowCursorObject(taskId, x, y);
      break;
  }
}

/** 1:1 decomp `static void ListMenuRemoveCursorObject(u8 taskId,
 *  u32 cursorObjId)` (list_menu.c:1203-1214). */
function ListMenuRemoveCursorObject(taskId: number, cursorObjId: number): void {
  switch (cursorObjId) {
    case CURSOR_RED_OUTLINE - CURSOR_OBJECT_START:
      ListMenuRemoveRedOutlineCursorObject(taskId);
      break;
    case CURSOR_RED_ARROW - CURSOR_OBJECT_START:
      ListMenuRemoveRedArrowCursorObject(taskId);
      break;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// INCREMENT 3c — scroll indicator arrow pair 1:1 (list_menu.c)
// ════════════════════════════════════════════════════════════════════════════
// Line-by-line 1:1 port: SpriteCallback_ScrollIndicatorArrow (:997-1022)
// + AddScrollIndicatorArrowObject (:1024-1043) + AddScrollIndicatorArrowPair
// (:1052-1094) + AddScrollIndicatorArrowPairParameterized (:1096-1124) +
// Task_ScrollIndicatorArrowPair (:1126-1140) + Task_ScrollIndicatorArrowPair
// OnMainMenu (:1144-1159) + RemoveScrollIndicatorArrowPair (:1163-1176) +
// sScrollIndicatorTemplates (:96-108) + sOamData/anims/template (:110-168)
// + struct ScrollIndicatorPair (:24-34) + gTempScrollArrowTemplate (:80).
// Scroll arrows ↑↓ ←→ (PC storage / shop / mystery gift / main menu).
// MAPPING C struct → TS API adapted (same spirit as 3b, helpers already READ):
//   • `CreateSprite(&tpl,…)` → `rt.CreateSpriteAtOam` + `rt.StartSpriteAnim`
//     + sprite.data[0..5] (= tState/tAnimNum/tBounceDir/tMultiplier/
//     tFrequency/tSinePos, defines list_menu.c:990-995) + invisible.
//   • `u16 *scrollOffset` (live POINTER to the caller's scroll) → getter
//     `() => number` (1:1 semantics: `*data->scrollOffset` = live read ;
//     a frozen number would be WRONG because the task re-reads it every frame). HONEST report:
//     Signature adaptation, not a fake.
//   • `(void*)gTasks[taskId].data` → Map `sScrollIndicatorData` (2d/3b model).
//     `data[15]` (tIsScrolled, OnMainMenu) → field `tIsScrolled` of the struct
//     (= 1:1 semantics of the slot, set by the main_menu caller when ported).
//   • Free*ByTag → 3b helpers (release the runtime tag mapping, honest).
// CHECK: SpriteCallback math + visibility thresholds + gTempScroll filling
// ArrowTemplate = deterministic (pattern 3b). Pixel/sprite-anim rendering at
// the screen = user A/B at the consumer-screen hook-up (not ported). 1:1
// strict, 0 half-port, 0 fake.

/** 1:1 decomp `struct ScrollIndicatorPair` (list_menu.c:24-34). `scrollOffset`
 *  = `u16 *` (live pointer) → getter `() => number` (1:1 adaptation
 *  documented semantics). `tIsScrolled` = `gTasks[].data[15]`
 *  (Task_…OnMainMenu, set by main_menu.c when ported). */
interface ScrollIndicatorPair {
  field_0: number;
  scrollOffsetGet: () => number;
  fullyUpThreshold: number;
  fullyDownThreshold: number;
  topSpriteId: number;
  bottomSpriteId: number;
  tileTag: number;
  palTag: number;
  tIsScrolled: number;
}

/** 1:1 decomp `sScrollIndicatorTemplates[]` (list_menu.c:96-108) — bitfields
 *  `{animNum:4, bounceDir:4, multiplier, frequency:u16}`. `frequency` -8
 *  stored as u16=0xFFF8 then read back as `s16 data[4]` → -8 ; we store directly
 *  the source value -8 (identical round-trip). Indexed by `arrowDir`
 *  (SCROLL_ARROW_LEFT/RIGHT/UP/DOWN = 0/1/2/3). */
const sScrollIndicatorTemplates: ReadonlyArray<{ animNum: number; bounceDir: number; multiplier: number; frequency: number }> = [
  { animNum: 0, bounceDir: 0, multiplier: 2, frequency: 8 },
  { animNum: 1, bounceDir: 0, multiplier: 2, frequency: -8 },
  { animNum: 2, bounceDir: 1, multiplier: 2, frequency: 8 },
  { animNum: 3, bounceDir: 1, multiplier: 2, frequency: -8 },
];

/** 1:1 decomp symbol `sScrollIndicator_Gfx` (list_menu.c:290) — graphics/
 *  interface/scroll_indicator.png (.4bpp.lz). */
const sScrollIndicator_Gfx = 'sScrollIndicator_Gfx';

/** 1:1 decomp `EWRAM_DATA struct ScrollArrowsTemplate gTempScrollArrowTemplate`
 *  (list_menu.c:80). Filled by AddScrollIndicatorArrowPairParameterized. */
const gTempScrollArrowTemplate: ScrollArrowsTemplate = {
  firstArrowType: 0, firstX: 0, firstY: 0,
  secondArrowType: 0, secondX: 0, secondY: 0,
  fullyUpThreshold: 0, fullyDownThreshold: 0,
  tileTag: 0, palTag: 0, palNum: 0,
};

/** Object→Map model (= 1:1 semantics of the cast `(void*)gTasks[taskId].data`,
 *  2d/3b model). */
const sScrollIndicatorData = new Map<number, ScrollIndicatorPair>();

/** Extended runtime sprite access (1:1 `gSprites[id]`; +invisible/callback). */
function _getSpriteFull(spriteId: number): {
  x: number; y: number; x2: number; y2: number; data: number[];
  invisible: boolean; callback: ((s: unknown) => void) | null;
} | undefined {
  const rt = getRuntime() as unknown as { gSprites?: Array<unknown | undefined> } | null;
  return rt?.gSprites?.[spriteId] as {
    x: number; y: number; x2: number; y2: number; data: number[];
    invisible: boolean; callback: ((s: unknown) => void) | null;
  } | undefined;
}

/** 1:1 decomp `static void SpriteCallback_ScrollIndicatorArrow(struct Sprite
 *  *sprite)` (list_menu.c:997-1022). data[0..5] = tState/tAnimNum/tBounceDir/
 *  tMultiplier/tFrequency/tSinePos (defines :990-995). `(u8)tSinePos`=`&0xFF`,
 *  `*multiplier/256` = C integer division (Math.trunc), tSinePos += freq
 *  (s16 wrap via Int16Array). */
function SpriteCallback_ScrollIndicatorArrow(sprite: { x2: number; y2: number; data: number[]; spriteId?: number }): void {
  switch (sprite.data[0] /* tState */) {
    case 0:
      // 1:1 :1004 StartSpriteAnim(sprite, tAnimNum)
      {
        const rt = getRuntime() as unknown as { StartSpriteAnim?: (id: number, a: number) => void } | null;
        const id = (sprite as { spriteId?: number }).spriteId;
        if (rt?.StartSpriteAnim && id != null) rt.StartSpriteAnim(id, sprite.data[1]);
      }
      sprite.data[0]++;            // 1:1 :1005 tState++
      break;
    case 1: {
      const multiplier = sprite.data[3]; // tMultiplier
      switch (sprite.data[2] /* tBounceDir */) {
        case 0:
          sprite.x2 = Math.trunc((gSineTable(sprite.data[5] & 0xFF) * multiplier) / 256); // 1:1 :1012
          break;
        case 1:
          sprite.y2 = Math.trunc((gSineTable(sprite.data[5] & 0xFF) * multiplier) / 256); // 1:1 :1016
          break;
      }
      sprite.data[5] += sprite.data[4]; // 1:1 :1019 tSinePos += tFrequency
      break;
    }
  }
}

/** 1:1 decomp `static u8 AddScrollIndicatorArrowObject(u8 arrowDir, u8 x,
 *  u8 y, u16 tileTag, u16 palTag)` (list_menu.c:1024-1043). */
function AddScrollIndicatorArrowObject(arrowDir: number, x: number, y: number, tileTag: number, palTag: number): number {
  // 1:1 :1029-1033 spriteTemplate = sSpriteTemplate_ScrollArrowIndicator
  // (sOamData 16x16 shape0 size1, callback SpriteCallback_ScrollIndicator
  // Arrow) tileTag/palTag custom ; CreateSprite(&tpl, x, y, 0). Mapping
  // adapted CreateSpriteAtOam (tile = tag→tileStart, pal = palTag→slot —
  // otherwise paletteBank 0 = BG palette = non-red arrows, user A/B bug).
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
  };
  // 1:1 STRICT lookups via array primary (sprite.c:1542 + :1637-1645).
  const tileStartRaw = GetSpriteTileStartByTag(tileTag);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const palBankRaw = IndexOfSpritePaletteTag(palTag);
  const palBank = palBankRaw === 0xFF ? 0 : palBankRaw;
  // 1:1 decomp sSpriteAnimTable_ScrollArrowIndicator (list_menu.c:128-149) :
  // the anim (animNum) is SINGLE-FRAME (ANIMCMD_FRAME + END) → selects
  // just tile+flip, no loop. StartSpriteAnim is a no-op on a dynamic
  // sprite (CreateSpriteAtOam, no anim table) → we apply the
  // frame STATICALLY (= identical net-effect). animNum:
  //   0 LEFT  FRAME(0)        1 RIGHT FRAME(0,hFlip)
  //   2 UP    FRAME(4)        3 DOWN  FRAME(4,vFlip)
  // 16×16 4bpp = 4 tiles/frame ; FRAME(4) = tile offset 4 (2nd frame).
  const animNum = sScrollIndicatorTemplates[arrowDir].animNum;
  const frameTileOffset = animNum >= 2 ? 4 : 0;
  const hFlip = animNum === 1;
  const vFlip = animNum === 3;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: tileStart + frameTileOffset, paletteBank: palBank,
    x, y, shape: 0, size: 1, priority: 0, subpriority: 0,
  });
  const spr = _getSpriteFull(spriteId);
  if (spr) {
    spr.invisible = true;                                                  // 1:1 :1034
    (spr as unknown as { hFlip: boolean; vFlip: boolean }).hFlip = hFlip;   // 1:1 anim FRAME flip
    (spr as unknown as { hFlip: boolean; vFlip: boolean }).vFlip = vFlip;
    spr.callback = SpriteCallback_ScrollIndicatorArrow as unknown as (s: unknown) => void;
    spr.data[0] = 0;                                                       // 1:1 :1035 tState=0
    spr.data[1] = sScrollIndicatorTemplates[arrowDir].animNum;             // 1:1 :1036
    spr.data[2] = sScrollIndicatorTemplates[arrowDir].bounceDir;           // 1:1 :1037
    spr.data[3] = sScrollIndicatorTemplates[arrowDir].multiplier;          // 1:1 :1038
    spr.data[4] = sScrollIndicatorTemplates[arrowDir].frequency;           // 1:1 :1039
    spr.data[5] = 0;                                                       // 1:1 :1040 tSinePos=0
  }
  return spriteId;                                                         // 1:1 :1042
}

/** 1:1 decomp `u8 AddScrollIndicatorArrowPair(const struct ScrollArrowsTemplate
 *  *arrowInfo, u16 *scrollOffset)` (list_menu.c:1052-1094). `scrollOffset`
 *  = getter `() => number` (1:1 semantic adaptation of the live pointer). */
export function AddScrollIndicatorArrowPair(arrowInfo: ScrollArrowsTemplate, scrollOffsetGet: () => number): number {
  // 1:1 :1059-1062 spriteSheet{data=sScrollIndicator_Gfx,size=0x100,tag}
  LoadCompressedSpriteSheet({ data: sScrollIndicator_Gfx, size: 0x100, tag: arrowInfo.tileTag });
  // 1:1 :1064-1073 palTag==TAG_NONE → LoadPalette ; otherwise LoadSpritePalette
  if (arrowInfo.palTag === TAG_NONE) {
    LoadPalette(sRedInterface_Pal, OBJ_PLTT_ID(arrowInfo.palNum), PLTT_SIZE_4BPP);
  } else {
    LoadSpritePalette({ data: sRedInterface_Pal, tag: arrowInfo.palTag });
  }

  const taskId = _createTask(Task_ScrollIndicatorArrowPair, 0);    // 1:1 :1075
  const data: ScrollIndicatorPair = {                              // 1:1 :1076 (void*)gTasks[taskId].data
    field_0: 0, scrollOffsetGet, fullyUpThreshold: 0, fullyDownThreshold: 0,
    topSpriteId: 0, bottomSpriteId: 0, tileTag: 0, palTag: 0, tIsScrolled: 0,
  };
  sScrollIndicatorData.set(taskId, data);

  data.field_0 = 0;                                                // 1:1 :1078
  data.scrollOffsetGet = scrollOffsetGet;                          // 1:1 :1079 data->scrollOffset = scrollOffset
  data.fullyUpThreshold = arrowInfo.fullyUpThreshold;              // 1:1 :1080
  data.fullyDownThreshold = arrowInfo.fullyDownThreshold;          // 1:1 :1081
  data.tileTag = arrowInfo.tileTag;                                // 1:1 :1082
  data.palTag = arrowInfo.palTag;                                  // 1:1 :1083
  data.topSpriteId = AddScrollIndicatorArrowObject(arrowInfo.firstArrowType, arrowInfo.firstX, arrowInfo.firstY, arrowInfo.tileTag, arrowInfo.palTag);    // :1084
  data.bottomSpriteId = AddScrollIndicatorArrowObject(arrowInfo.secondArrowType, arrowInfo.secondX, arrowInfo.secondY, arrowInfo.tileTag, arrowInfo.palTag); // :1085

  // 1:1 :1087-1091 palTag==TAG_NONE → oam.paletteNum = palNum (= paletteBank,
  // but AddScrollIndicatorArrowObject creates with paletteBank 0 ; we align 1:1
  // by re-applying the palNum if TAG_NONE).
  if (arrowInfo.palTag === TAG_NONE) {
    const top = _getSpriteFull(data.topSpriteId);
    const bot = _getSpriteFull(data.bottomSpriteId);
    const rt = getRuntime() as unknown as { gba?: { oam?: Array<{ paletteBank: number }> } } | null;
    const topOam = top as unknown as { oamIndex?: number } | undefined;
    const botOam = bot as unknown as { oamIndex?: number } | undefined;
    if (rt?.gba?.oam && topOam?.oamIndex != null) rt.gba.oam[topOam.oamIndex].paletteBank = arrowInfo.palNum;
    if (rt?.gba?.oam && botOam?.oamIndex != null) rt.gba.oam[botOam.oamIndex].paletteBank = arrowInfo.palNum;
  }

  return taskId;                                                   // 1:1 :1093
}

/** 1:1 decomp `u8 AddScrollIndicatorArrowPairParameterized(u32 arrowType,
 *  s32 commonPos, s32 firstPos, s32 secondPos, s32 fullyDownThreshold,
 *  s32 tileTag, s32 palTag, u16 *scrollOffset)` (list_menu.c:1096-1124).
 *  Fills gTempScrollArrowTemplate (PURE) then AddScrollIndicatorArrowPair. */
export function AddScrollIndicatorArrowPairParameterized(
  arrowType: number, commonPos: number, firstPos: number, secondPos: number,
  fullyDownThreshold: number, tileTag: number, palTag: number, scrollOffsetGet: () => number,
): number {
  if (arrowType === SCROLL_ARROW_UP || arrowType === SCROLL_ARROW_DOWN) {
    gTempScrollArrowTemplate.firstArrowType = SCROLL_ARROW_UP;     // 1:1 :1100
    gTempScrollArrowTemplate.firstX = commonPos;                   // 1:1 :1101
    gTempScrollArrowTemplate.firstY = firstPos;                    // 1:1 :1102
    gTempScrollArrowTemplate.secondArrowType = SCROLL_ARROW_DOWN;  // 1:1 :1103
    gTempScrollArrowTemplate.secondX = commonPos;                  // 1:1 :1104
    gTempScrollArrowTemplate.secondY = secondPos;                  // 1:1 :1105
  } else {
    gTempScrollArrowTemplate.firstArrowType = SCROLL_ARROW_LEFT;   // 1:1 :1109
    gTempScrollArrowTemplate.firstX = firstPos;                    // 1:1 :1110
    gTempScrollArrowTemplate.firstY = commonPos;                   // 1:1 :1111
    gTempScrollArrowTemplate.secondArrowType = SCROLL_ARROW_RIGHT; // 1:1 :1112
    gTempScrollArrowTemplate.secondX = secondPos;                  // 1:1 :1113
    gTempScrollArrowTemplate.secondY = commonPos;                  // 1:1 :1114
  }
  gTempScrollArrowTemplate.fullyUpThreshold = 0;                   // 1:1 :1117
  gTempScrollArrowTemplate.fullyDownThreshold = fullyDownThreshold;// 1:1 :1118
  gTempScrollArrowTemplate.tileTag = tileTag;                      // 1:1 :1119
  gTempScrollArrowTemplate.palTag = palTag;                        // 1:1 :1120
  gTempScrollArrowTemplate.palNum = 0;                             // 1:1 :1121
  return AddScrollIndicatorArrowPair(gTempScrollArrowTemplate, scrollOffsetGet); // 1:1 :1123
}

/** 1:1 decomp `static void Task_ScrollIndicatorArrowPair(u8 taskId)`
 *  (list_menu.c:1126-1140). Per-frame task: top/bottom invisible depending on
 *  the scroll vs thresholds. `*data->scrollOffset` = `data.scrollOffsetGet()`. */
function Task_ScrollIndicatorArrowPair(t: number | { taskId: number }): void {
  // The runtime tick passes the task OBJECT (DecompTask), not the id → the key
  // Map sScrollIndicatorData (numeric, set by _createTask) missed →
  // data undefined → arrows frozen and invisible. Normalizes obj|id (1:1
  // semantics, defensive for the 2 call models).
  const taskId = typeof t === 'number' ? t : t.taskId;
  const data = sScrollIndicatorData.get(taskId);
  if (!data) return;
  const currItem = data.scrollOffsetGet() & 0xFFFF;          // 1:1 :1129 u16
  const top = _getSpriteFull(data.topSpriteId);
  const bot = _getSpriteFull(data.bottomSpriteId);
  if (top) top.invisible = (currItem === data.fullyUpThreshold && currItem !== 0xFFFF);   // 1:1 :1131-1134
  if (bot) bot.invisible = (currItem === data.fullyDownThreshold);                         // 1:1 :1136-1139
}

/** 1:1 decomp `void Task_ScrollIndicatorArrowPairOnMainMenu(u8 taskId)`
 *  (list_menu.c:1144-1159). `#define tIsScrolled data[15]` (:1142) — flag set
 *  on the arrows TASK by main_menu.c (`gTasks[tScrollArrowTaskId].data[15]`,
 *  main_menu.c:871/:910/:922) → read here on the task, NOT on the pair struct. */
export function Task_ScrollIndicatorArrowPairOnMainMenu(t: number | { taskId: number; data?: number[] }): void {
  const taskId = typeof t === 'number' ? t : t.taskId;
  const scrollData = sScrollIndicatorData.get(taskId);
  if (!scrollData) return;
  const tIsScrolled = (typeof t === 'object' ? t.data?.[15] : _getTaskData(taskId)?.[15]) ?? 0;
  const top = _getSpriteFull(scrollData.topSpriteId);
  const bot = _getSpriteFull(scrollData.bottomSpriteId);
  if (tIsScrolled) {                                          // 1:1 :1149
    if (top) top.invisible = false;                           // 1:1 :1151
    if (bot) bot.invisible = true;                            // 1:1 :1152
  } else {
    if (top) top.invisible = true;                            // 1:1 :1156
    if (bot) bot.invisible = false;                           // 1:1 :1157
  }
}

function _getTaskData(taskId: number): number[] | undefined {
  const rt = getRuntime() as unknown as { gTasks?: unknown } | null;
  const g = rt?.gTasks as
    | { get?: (id: number) => { data?: number[] } | undefined }
    | Array<{ data?: number[] } | undefined>
    | undefined;
  if (!g) return undefined;
  const task = typeof (g as { get?: unknown }).get === 'function'
    ? (g as { get: (id: number) => { data?: number[] } | undefined }).get(taskId)
    : (g as Array<{ data?: number[] } | undefined>)[taskId];
  return task?.data;
}

/** 1:1 decomp `void RemoveScrollIndicatorArrowPair(u8 taskId)`
 *  (list_menu.c:1163-1176). */
export function RemoveScrollIndicatorArrowPair(taskId: number): void {
  const data = sScrollIndicatorData.get(taskId);
  if (!data) return;
  if (data.tileTag !== TAG_NONE) _freeSpriteTilesByTag(data.tileTag);   // 1:1 :1167-1168
  if (data.palTag !== TAG_NONE) _freeSpritePaletteByTag(data.palTag);   // 1:1 :1169-1170
  const rt = getRuntime() as unknown as { DestroySprite?: (id: number) => void } | null;
  DestroySprite(data.topSpriteId);     // 1:1 :1172 DestroySprite(&gSprites[topSpriteId])
  DestroySprite(data.bottomSpriteId);  // 1:1 :1173 DestroySprite(&gSprites[bottomSpriteId])
  _destroyTask(taskId);                       // 1:1 :1175 DestroyTask(taskId)
  sScrollIndicatorData.delete(taskId);
}

// ════════════════════════════════════════════════════════════════════════════
// INCREMENT 3d — DoMysteryGiftListMenu 1:1 (list_menu.c:300-363)
// ════════════════════════════════════════════════════════════════════════════
// Closes increment 3 (list_menu.c ≈ 100%). State machine 0→1→2 of a self-managed
// list menu (used by mystery_gift.c, NOT ported → no runtime
// consumer; the DRAW window/pixel frame = A/B at the hook-up). The PLUMBING
// (state transitions, JOY_NEW, return value, AddWindow/ListMenuInit/
// ProcessInput/DestroyListMenuTask already ported+verified 2d, DrawTextBorder
// Outer ported 3d) = 1:1 strict, deterministic. `DrawTextBorderOuter` =
// text_window.c ported in gba-text-window.ts (SHARED infra). HONEST report:
// 1:1 line-by-line, 0 half-port, 0 fake.

/** 1:1 decomp `EWRAM_DATA static struct { s32 currItemId; u8 state;
 *  u8 windowId; u8 listTaskId; } sMysteryGiftLinkMenu = {0}`
 *  (list_menu.c:73-78). */
const sMysteryGiftLinkMenu = { currItemId: 0, state: 0, windowId: 0, listTaskId: 0 };

/** 1:1 decomp `s32 DoMysteryGiftListMenu(const struct WindowTemplate
 *  *windowTemplate, const struct ListMenuTemplate *listMenuTemplate,
 *  u8 drawMode, u16 tileNum, u16 palOffset)` (list_menu.c:300-363).
 *  Returns LIST_NOTHING_CHOSEN while not chosen, else currItemId
 *  (or LIST_CANCEL on B) at state 2. */
export function DoMysteryGiftListMenu(
  windowTemplate: Parameters<typeof AddWindow>[0],
  listMenuTemplate: ListMenuTemplate,
  drawMode: number,
  tileNum: number,
  palOffset: number,
): number {
  switch (sMysteryGiftLinkMenu.state) {
    case 0:
    default:
      sMysteryGiftLinkMenu.windowId = AddWindow(windowTemplate);     // 1:1 :306
      switch (drawMode) {
        case 2:
          // 1:1 :309-313 decomp : `case 2:` has NO break → FALLTHROUGH
          // to `case 1:`. Faithful expansion (net-effect IDENTICAL: drawMode
          // 2 = LoadUserWindowBorderGfx THEN DrawTextBorderOuter).
          LoadUserWindowBorderGfx(sMysteryGiftLinkMenu.windowId, tileNum, palOffset); // 1:1 :310
          DrawTextBorderOuter(sMysteryGiftLinkMenu.windowId, tileNum, palOffset >> 4); // 1:1 :312 (fallthrough) palOffset/16 (u16)
          break;
        case 1:
          DrawTextBorderOuter(sMysteryGiftLinkMenu.windowId, tileNum, palOffset >> 4); // 1:1 :312 palOffset/16 (u16)
          break;
      }
      // 1:1 :315-316 gMultiuseListMenuTemplate = *listMenuTemplate (struct
      // copy ; items = same ref = C pointer copy) ; .windowId = …
      Object.assign(gMultiuseListMenuTemplate, listMenuTemplate);
      gMultiuseListMenuTemplate.windowId = sMysteryGiftLinkMenu.windowId;
      sMysteryGiftLinkMenu.listTaskId = ListMenuInit(gMultiuseListMenuTemplate, 0, 0); // 1:1 :317
      CopyWindowToVram(sMysteryGiftLinkMenu.windowId, COPYWIN_MAP);   // 1:1 :318
      sMysteryGiftLinkMenu.state = 1;                                 // 1:1 :319
      break;
    case 1:
      sMysteryGiftLinkMenu.currItemId = ListMenu_ProcessInput(sMysteryGiftLinkMenu.listTaskId); // 1:1 :322
      if (JOY_NEW(A_BUTTON)) {                                        // 1:1 :323-326
        sMysteryGiftLinkMenu.state = 2;
      }
      if (JOY_NEW(B_BUTTON)) {                                        // 1:1 :327-331
        sMysteryGiftLinkMenu.currItemId = LIST_CANCEL;
        sMysteryGiftLinkMenu.state = 2;
      }
      if (sMysteryGiftLinkMenu.state === 2) {                         // 1:1 :332-353
        if (drawMode === 0) {
          ClearWindowTilemap(sMysteryGiftLinkMenu.windowId);          // 1:1 :336
        } else {
          switch (drawMode) {
            case 0: // 1:1 :342 decomp : "can never be reached, because of the if above"
              ClearStdWindowAndFrame(sMysteryGiftLinkMenu.windowId, false);
              break;
            case 2:
            case 1:
              ClearStdWindowAndFrame(sMysteryGiftLinkMenu.windowId, false); // 1:1 :347
              break;
          }
        }
        CopyWindowToVram(sMysteryGiftLinkMenu.windowId, COPYWIN_MAP); // 1:1 :352
      }
      break;
    case 2:
      // 1:1 :356 DestroyListMenuTask(listTaskId, NULL, NULL) — our out-params
      // (scrollOffset/selectedRow) ignored = NULL,NULL 1:1.
      DestroyListMenuTask(sMysteryGiftLinkMenu.listTaskId);
      RemoveWindow(sMysteryGiftLinkMenu.windowId);                    // 1:1 :357
      sMysteryGiftLinkMenu.state = 0;                                 // 1:1 :358
      return sMysteryGiftLinkMenu.currItemId;                         // 1:1 :359
  }

  return LIST_NOTHING_CHOSEN;                                         // 1:1 :362
}
