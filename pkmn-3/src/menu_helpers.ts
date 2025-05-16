/**
 * menu_helpers.ts — 1:1 mirror of `decomp/src/menu_helpers.c` (self-contained subset:
 * list/cursor logic, L/R input + quantity, item checks).
 *
 * Shared subsystem (bag, PC, shop, party, list menus). This module is THE 1:1 home
 * file (↔ menu_helpers.c); the old engine files re-export.
 *
 * 1:1 pointer semantics: the decomp takes `u16 *`/`s16 *` (mutated in place).
 * JS has no pointers → `ListPos { scroll, cursor }` / `IntRef { value }` objects
 * mutated in place (= pattern already established, cf. list-menu.ts for `u16 *`).
 *
 * OUT OF SCOPE (boundaries, NOT debt):
 *  - HW (VRAM/OAM/BG regs, swap-line sprites, YesNo tasks, DisplayMessage…) =
 *    provided by engine; not ported here.
 *  - link/union (link.c/union_room.c) = single-player FR post-truck → inactive
 *    (conditions always false). Trade Center / Union Room maps unreachable.
 */
import { getRuntime, PlaySE } from '../harness/runtime/decomp-globals';
import { SE_SELECT } from '../include/constants/songs';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
// OPTIONS_BUTTON_MODE_LR = 1:1 `include/constants/global.h` (constant), imported
// from its decomp-data source, NOT from gba-menu-system (avoids the cycle menu→menu_helpers
// →gba-menu-system→menu, which broke init once menu.ts became foundational).
import { OPTIONS_BUTTON_MODE_LR } from '../include/constants/global';
import { ItemIsMail } from './mail_data';
// Yes/No with callbacks (menu_helpers.c:150-177). CreateYesNoMenu + Menu_ProcessInputNoWrapClearOnChoose
// live in the mirror `menu.ts` (foundational). menu.ts imports `menu_helpers-data` (data),
// NOT this file → no cycle. Runtime use (inside the fns) → no TDZ.
import {
  CreateYesNoMenu, Menu_ProcessInputNoWrapClearOnChoose,
  DrawDialogFrameWithCustomTileAndPalette, AddTextPrinterParameterized2,
} from './menu';
import { MENU_B_PRESSED } from '../include/menu';
import { RunTextPrinters, IsTextPrinterActive } from './text';
import { StringExpandPlaceholders, gStringVar4 } from '../include/string_util';
import { gTextFlags, TEXT_COLOR } from './text';
import type { WindowTemplate } from './window';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
// ─── Imports for the swap line subsystem (menu_helpers.c:393-453) ──────────
import { assetCache, LoadCompressedSpriteSheet, LoadSpritePalette } from '../harness/runtime/decomp-globals';
import { DestroySprite, IndexOfSpritePaletteTag, GetSpriteTileStartByTag, setSpriteAnims } from './sprite';
import { loadTileBin, loadGbaPal } from '../harness/gba/png-loader';
import { MAX_SPRITES } from '../include/sprite';

// ─── Constantes 1:1 ──────────────────────────────────────────────────────────

/** 1:1 decomp `include/menu_helpers.h:7-8`. */
export const MENU_L_PRESSED = 1;
export const MENU_R_PRESSED = 2;

// 1:1 decomp `include/gba/io_reg.h:703-713` (GBA key bits). To be consolidated in time
// into `src/game/include/gba/io_reg.ts` (HW layer); local here for now.
const DPAD_RIGHT = 0x0010;
const DPAD_LEFT = 0x0020;
const DPAD_UP = 0x0040;
const DPAD_DOWN = 0x0080;
const DPAD_ANY = DPAD_RIGHT | DPAD_LEFT | DPAD_UP | DPAD_DOWN;
const R_BUTTON = 0x0100;
const L_BUTTON = 0x0200;

/** 1:1 `#define ITEM_NONE 0` (constants/items.h). */
const ITEM_NONE = 0;

// ─── Input (1:1 JOY_NEW / JOY_REPEAT, global.h:134/137) ──────────────────────
// JOY_NEW(b)    = gMain.newKeys & b ; JOY_REPEAT(b) = gMain.newAndRepeatedKeys & b
// (TEST_BUTTON = `(field) & (button)`). Read from the runtime (= decomp gMain global).

function _joyNew(): number {
  const rt = getRuntime();
  return rt ? (rt.gMain.newKeys | 0) : 0;
}
function _joyRepeat(): number {
  const rt = getRuntime();
  if (!rt) return 0;
  const m = rt.gMain as unknown as { newAndRepeatedKeys?: number; newKeys: number };
  return (m.newAndRepeatedKeys ?? m.newKeys) | 0;
}

// ─── Mutable refs with 1:1 semantics (decomp pointers) ───────────────────────

/** Ref for `(u16 *scrollOffset, u16 *cursorPos)`. */
export interface ListPos { scroll: number; cursor: number; }
/** Ref for an `s16 *` (e.g. `*quantity`). */
export interface IntRef { value: number; }

// ─── Quantity (1:1 menu_helpers.c:180) ───────────────────────────────────────

/** 1:1 decomp `AdjustQuantityAccordingToDPadInput(s16 *quantity, u16 max)`.
 *  UP +1 (wrap→1), DOWN −1 (wrap→max), RIGHT +10 (clamp max), LEFT −10 (clamp 1).
 *  PlaySE(SE_SELECT) + returns TRUE if the value changed. `quantity.value` mutated. */
export function AdjustQuantityAccordingToDPadInput(quantity: IntRef, max: number): boolean {
  const valBefore = quantity.value;
  const dpad = _joyRepeat() & DPAD_ANY;

  if (dpad === DPAD_UP) {
    quantity.value++;
    if (quantity.value > max) quantity.value = 1;
  } else if (dpad === DPAD_DOWN) {
    quantity.value--;
    if (quantity.value <= 0) quantity.value = max;
  } else if (dpad === DPAD_RIGHT) {
    quantity.value += 10;
    if (quantity.value > max) quantity.value = max;
  } else if (dpad === DPAD_LEFT) {
    quantity.value -= 10;
    if (quantity.value <= 0) quantity.value = 1;
  } else {
    return false;
  }

  if (quantity.value === valBefore) return false;
  PlaySE(SE_SELECT);
  return true;
}

// ─── L/R keys (1:1 menu_helpers.c:252/265) ──────────────────────────────────

/** 1:1 decomp `GetLRKeysPressed(void)`: MENU_L/R_PRESSED if optionsButtonMode==LR. */
export function GetLRKeysPressed(): number {
  if ((gSaveBlock2Ptr.optionsButtonMode as number | undefined) === OPTIONS_BUTTON_MODE_LR) {
    const k = _joyNew();
    if (k & L_BUTTON) return MENU_L_PRESSED;
    if (k & R_BUTTON) return MENU_R_PRESSED;
  }
  return 0;
}

/** 1:1 decomp `GetLRKeysPressedAndHeld(void)`: same, but JOY_REPEAT (held). */
export function GetLRKeysPressedAndHeld(): number {
  if ((gSaveBlock2Ptr.optionsButtonMode as number | undefined) === OPTIONS_BUTTON_MODE_LR) {
    const k = _joyRepeat();
    if (k & L_BUTTON) return MENU_L_PRESSED;
    if (k & R_BUTTON) return MENU_R_PRESSED;
  }
  return 0;
}

// ─── Item checks (1:1 menu_helpers.c:278/290) ────────────────────────────────

/** 1:1 decomp `IsHoldingItemAllowed(u16 itemId)`: Enigma Berry forbidden in a
 *  link area (Trade Center / Union Room). Single-player FR → these conditions are
 *  always FALSE (link maps unreachable + InUnionRoom()=false) → the AND is
 *  false whatever the item → TRUE. */
export function IsHoldingItemAllowed(_itemId: number): boolean {
  return true;
}

/** 1:1 decomp `IsWritingMailAllowed(u16 itemId)`: forbids writing mail in a
 *  link area. Single-player → link inactive → TRUE (ItemIsMail kept for the
 *  fidelity of the condition). */
export function IsWritingMailAllowed(itemId: number): boolean {
  // (IsOverworldLinkActive() || InUnionRoom()) == false in single-player.
  if (false && ItemIsMail(itemId)) return false;
  return true;
}

// ─── Link (1:1 menu_helpers.c:298/314) — single-player → inactive ───────────

/** 1:1 decomp `MenuHelpers_IsLinkActive(void)`. Single-player FR → false
 *  (IsOverworldLinkActive() || gReceivedRemoteLinkPlayers==1 = false). */
export function MenuHelpers_IsLinkActive(): boolean {
  return false;
}

/** 1:1 decomp `MenuHelpers_ShouldWaitForLinkRecv(void)`. Single-player → false. */
export function MenuHelpers_ShouldWaitForLinkRecv(): boolean {
  return false;
}

// ─── Lists / cursor (1:1 menu_helpers.c:322/343/357) ─────────────────────────

/** 1:1 decomp `SetItemListPerPageCount(struct ItemSlot *slots, u8 slotsCount,
 *  u8 *pageItems, u8 *totalItems, u8 maxPerPage)`. Counts the non-empty slots
 *  (+1 for « CANCEL ») and clamps to maxPerPage. Returns `{ pageItems, totalItems }`
 *  (= the 2 out-params `u8 *`). */
export function SetItemListPerPageCount(
  slots: ReadonlyArray<{ itemId: number }>, slotsCount: number, maxPerPage: number,
): { pageItems: number; totalItems: number } {
  let totalItems = 0;
  for (let i = 0; i < slotsCount; i++) {
    if (slots[i] && slots[i].itemId !== ITEM_NONE) totalItems++;
  }
  totalItems++; // + 1 for « CANCEL »
  const pageItems = totalItems > maxPerPage ? maxPerPage : totalItems;
  return { pageItems, totalItems };
}

/** 1:1 decomp `SetCursorWithinListBounds(u16 *scrollOffset, u16 *cursorPos,
 *  u8 maxShownItems, u8 totalItems)`. Clamps scroll+cursor within [0, totalItems). */
export function SetCursorWithinListBounds(pos: ListPos, maxShownItems: number, totalItems: number): void {
  if (pos.scroll !== 0 && pos.scroll + maxShownItems > totalItems)
    pos.scroll = totalItems - maxShownItems;

  if (pos.scroll + pos.cursor >= totalItems) {
    if (totalItems === 0)
      pos.cursor = 0;
    else
      pos.cursor = totalItems - 1;
  }
}

/** 1:1 decomp `SetCursorScrollWithinListBounds(u16 *scrollOffset, u16 *cursorPos,
 *  u8 shownItems, u8 totalItems, u8 maxShownItems)`. Recentres the cursor to about the
 *  middle of the visible window (parity of maxShownItems = 2 branches, strictly 1:1). */
export function SetCursorScrollWithinListBounds(
  pos: ListPos, shownItems: number, totalItems: number, maxShownItems: number,
): void {
  let i: number;
  if (maxShownItems % 2 !== 0) {
    // Is cursor at least halfway down visible list
    if (pos.cursor >= Math.floor(maxShownItems / 2)) {
      for (i = 0; i < pos.cursor - Math.floor(maxShownItems / 2); i++) {
        // Stop if reached end of list
        if (pos.scroll + shownItems === totalItems) break;
        pos.cursor--;
        pos.scroll++;
      }
    }
  } else {
    // Is cursor at least halfway down visible list
    if (pos.cursor >= Math.floor(maxShownItems / 2) + 1) {
      for (i = 0; i <= pos.cursor - Math.floor(maxShownItems / 2); i++) {
        // Stop if reached end of list
        if (pos.scroll + shownItems === totalItems) break;
        pos.cursor--;
        pos.scroll++;
      }
    }
  }
}

// ─── Yes/No with callbacks (1:1 menu_helpers.c:150-177) ─────────────────────
// THE shared YES/NO primitive: ~10 decomp screens call it (shop, player_pc,
// item_menu, secret_base, decoration…). You give it a window + 2 callbacks → the calling
// task is rerouted (marker `gTasks[taskId].func`) to Task_CallYesOrNoCallback,
// which reads the choice and calls yesFunc/noFunc (which repoint the marker to what follows).
// Before: not ported → each screen re-wired a yes/no dispatch by hand.

/** 1:1 decomp `struct YesNoFuncTable` (menu.h): `{ TaskFunc yesFunc; TaskFunc noFunc }`.
 *  Our TaskFuncs receive the task OBJECT (runtime convention), not the `u8 taskId`. */
export interface YesNoFuncTable {
  yesFunc: (task: DecompTask) => void;
  noFunc: (task: DecompTask) => void;
}

/** 1:1 decomp `static struct YesNoFuncTable sYesNo` (menu_helpers.c:25). */
let sYesNo: YesNoFuncTable = { yesFunc: () => { /* noop */ }, noFunc: () => { /* noop */ } };

/** 1:1 decomp `Task_CallYesOrNoCallback(taskId)` (menu_helpers.c:163): reads the choice
 *  (0=YES, 1/MENU_B_PRESSED=NO) and calls the matching callback. */
function Task_CallYesOrNoCallback(task: DecompTask): void {
  switch (Menu_ProcessInputNoWrapClearOnChoose()) {
    case 0:
      PlaySE(SE_SELECT);
      sYesNo.yesFunc(task);
      break;
    case 1:
    case MENU_B_PRESSED:
      PlaySE(SE_SELECT);
      sYesNo.noFunc(task);
      break;
  }
}

/** 1:1 decomp `DoYesNoFuncWithChoice(taskId, data)` (menu_helpers.c:150): sets the
 *  callbacks + reroutes the task (the YES/NO box is ALREADY shown). */
export function DoYesNoFuncWithChoice(taskId: number, data: YesNoFuncTable): void {
  sYesNo = data;
  const rt = getRuntime();
  if (rt) rt.gTasks[taskId].func = Task_CallYesOrNoCallback;
}

/** 1:1 decomp `CreateYesNoMenuWithCallbacks(taskId, template, unused1, unused2, unused3,
 *  tileStart, palette, yesNo)` (menu_helpers.c:156): creates the YES/NO box + sets the
 *  callbacks + reroutes the task to Task_CallYesOrNoCallback. */
export function CreateYesNoMenuWithCallbacks(
  taskId: number, template: WindowTemplate, _unused1: number, _unused2: number,
  _unused3: number, tileStart: number, palette: number, yesNo: YesNoFuncTable,
): void {
  CreateYesNoMenu(template, tileStart, palette, 0);
  sYesNo = yesNo;
  const rt = getRuntime();
  if (rt) rt.gTasks[taskId].func = Task_CallYesOrNoCallback;
}

// ─── Message with continuation (1:1 menu_helpers.c:124-148) ─────────────────
// THE shared primitive: « animated message + chains a task when the printer is done ».
// Repoints the marker `gTasks[taskId].func` to Task_ContinueTaskAfterMessagePrints which,
// each frame, ticks the printer; when done, calls taskFunc (which repoints the marker
// to what follows). Before: each screen re-coded this wait-printer-then-continue by hand.

/** 1:1 decomp `static u8 sMessageWindowId` / `static TaskFunc sMessageNextTask`. */
let sMessageWindowId = 0;
let sMessageNextTask: (task: DecompTask) => void = () => { /* noop */ };

/** 1:1 decomp `RunTextPrintersRetIsActive(textPrinterId)` (menu_helpers.c:138). */
export function RunTextPrintersRetIsActive(textPrinterId: number): boolean {
  RunTextPrinters();
  return IsTextPrinterActive(textPrinterId);
}

/** 1:1 decomp `Task_ContinueTaskAfterMessagePrints(taskId)` (menu_helpers.c:144). */
function Task_ContinueTaskAfterMessagePrints(task: DecompTask): void {
  if (!RunTextPrintersRetIsActive(sMessageWindowId))
    sMessageNextTask(task);
}

/** 1:1 decomp `DisplayMessageAndContinueTask(taskId, windowId, tileNum, paletteNum,
 *  fontId, textSpeed, string, taskFunc)` (menu_helpers.c:124): draws the dialogue frame + ANIMATED message
 *  (canABSpeedUpPrint) + repoints the marker to Task_ContinueTaskAfterMessagePrints. */
export function DisplayMessageAndContinueTask(
  taskId: number, windowId: number, tileNum: number, paletteNum: number,
  fontId: number, textSpeed: number, str: string | Uint8Array,
  taskFunc: (task: DecompTask) => void,
): void {
  sMessageWindowId = windowId;
  DrawDialogFrameWithCustomTileAndPalette(windowId, true, tileNum, paletteNum);
  // 1:1 : `if (string != gStringVar4) StringExpandPlaceholders(gStringVar4, string)`.
  if (str !== gStringVar4) StringExpandPlaceholders(gStringVar4, str);
  gTextFlags.canABSpeedUpPrint = true;
  AddTextPrinterParameterized2(windowId, fontId, gStringVar4, textSpeed, null,
    TEXT_COLOR.DARK_GRAY, TEXT_COLOR.WHITE, TEXT_COLOR.LIGHT_GRAY);
  sMessageNextTask = taskFunc;
  const rt = getRuntime();
  if (rt) rt.gTasks[taskId].func = Task_ContinueTaskAfterMessagePrints;
}

// ═════════════════════════════════════════════════════════════════════════════
// Swap line sprites — 1:1 decomp `src/menu_helpers.c:393-453` (+ anims :47-69,
// TAG_SWAP_LINE :20). Horizontal grey bar with a red ▶ arrow on the left,
// shown while the user reorders items (bag SELECT swap, PC item
// storage, Pokéblock). 8 sprites SIZE(16x16) side by side:
//  - sprite[0]   : anim 0 = red ▶ (sAnim_SwapLine_RightArrow, tile 0)
//  - sprite[1+]  : anim 1 = grey bar (sAnim_SwapLine_Line, tile 4)
// Assets: `graphics/interface/swap_line.png` 4bpp 0x100 bytes (8 tiles).
// ═════════════════════════════════════════════════════════════════════════════

// 1:1 decomp menu_helpers.c:20 — TAG_SWAP_LINE 109.
const TAG_SWAP_LINE = 109;
// 1:1 decomp menu_helpers.h:10 — bit flag settable on `count` to shift
// the last sprite (= list side with a right margin).
export const SWAP_LINE_HAS_MARGIN = 1 << 7;

const SWAP_LINE_SPRITE_NONE = 0xFF;

// 1:1 decomp menu_helpers.c:47-69 — anims of the swap line sprite.
const ANIM_TABLE_NAME = 'sAnims_SwapLine';
const ANIM_RIGHT_ARROW = 0; // sAnim_SwapLine_RightArrow : ANIMCMD_FRAME(0, 0)
const ANIM_LINE        = 1; // sAnim_SwapLine_Line       : ANIMCMD_FRAME(4, 0)
// ANIM_LEFT_ARROW (= 2, hFlip=TRUE) unused by the bag — defined for PC
// item storage, which uses StartSpriteAnim(..., 2). Can be enabled later.

let _swapLineAnimsRegistered = false;
function _registerSwapLineAnimsIfNeeded(): void {
  if (_swapLineAnimsRegistered) return;
  const rt = getRuntime() as unknown as {
    registerExtraAnim: (n: string, def: { frames: ReadonlyArray<{ tileNum: number; duration: number }>; terminator: 'END' | 'JUMP'; jumpTo?: number }) => void;
    registerExtraAnimTable: (n: string, t: { anims: ReadonlyArray<string> }) => void;
  } | null;
  if (!rt) return;
  _swapLineAnimsRegistered = true;
  rt.registerExtraAnim('sAnim_SwapLine_RightArrow', {
    frames: [{ tileNum: 0, duration: 0 }],
    terminator: 'END',
  });
  rt.registerExtraAnim('sAnim_SwapLine_Line', {
    frames: [{ tileNum: 4, duration: 0 }],
    terminator: 'END',
  });
  rt.registerExtraAnimTable(ANIM_TABLE_NAME, {
    anims: ['sAnim_SwapLine_RightArrow', 'sAnim_SwapLine_Line'],
  });
}

/** Preloads the assets into assetCache (= keys `__swapLineTiles` / Pal).
 *  Call once at setup of a scene that uses the swap line. */
export async function preloadSwapLineAssets(): Promise<void> {
  if (assetCache.has('__swapLineTiles') && assetCache.has('__swapLinePal')) return;
  try {
    const [tiles, pal] = await Promise.all([
      loadTileBin('/decomp/em/interface/swap_line.4bpp.bin', 4),
      loadGbaPal('/decomp/em/interface/swap_line.gbapal'),
    ]);
    assetCache.set('__swapLineTiles', tiles);
    assetCache.set('__swapLinePal', pal);
  } catch (e) {
    console.warn('[swap-line] preload failed', e);
  }
}

/** 1:1 decomp `LoadListMenuSwapLineGfx` (menu_helpers.c:393).
 *  LoadCompressedSpriteSheet + LoadCompressedSpritePalette for TAG_SWAP_LINE.
 *  Call once after preloadSwapLineAssets, before CreateSwapLineSprites. */
export function LoadListMenuSwapLineGfx(): void {
  LoadCompressedSpriteSheet({ data: '__swapLineTiles', size: 0x100, tag: TAG_SWAP_LINE });
  LoadSpritePalette({ data: '__swapLinePal', tag: TAG_SWAP_LINE });
}

/** 1:1 decomp `CreateSwapLineSprites` (menu_helpers.c:399).
 *  Allocates N sprites SIZE(16x16) at positions (i*16, 0), with anim 1 except the
 *  1st (anim 0 = red ▶), all invisible on creation.
 *  `baseIdx` simulates the decomp's pointer arithmetic: `&spriteIds[baseIdx]`
 *  → writes into spriteIds[baseIdx + i] (= 1:1 slot semantics in gBagMenu
 *  .spriteIds[ITEMMENUSPRITE_SWAP_LINE..]). */
export function CreateSwapLineSprites(spriteIds: number[], baseIdx: number, count: number): void {
  _registerSwapLineAnimsIfNeeded();
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
    setSpriteInvisible: (id: number, invisible: boolean) => void;
  } | null;
  if (!rt) return;
  // 1:1 STRICT lookups via array primary (sprite.c:1542 + :1637).
  const tileStartRaw = GetSpriteTileStartByTag(TAG_SWAP_LINE);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const palBankRaw = IndexOfSpritePaletteTag(TAG_SWAP_LINE);
  const palBank = palBankRaw === 0xFF ? 0 : palBankRaw;
  for (let i = 0; i < count; i++) {
    const r = rt.CreateSpriteAtOam({
      tileId: tileStart, paletteBank: palBank,
      x: i * 16, y: 0, shape: 0, size: 1, priority: 0, subpriority: 0,
    });
    spriteIds[baseIdx + i] = r.spriteId;
    if (r.spriteId === MAX_SPRITES) continue;
    // 1:1 :406-407 — i != 0 → StartSpriteAnim(.., 1) = anim Line.
    // i == 0 → stays on anim 0 (RightArrow = ▶).
    // CONVERGENCE 1:1: sprite.anims (inline) instead of spriteAnimStates (legacy), sheet model.
    setSpriteAnims(getRuntime(), spriteIds[baseIdx + i], ANIM_TABLE_NAME, i === 0 ? ANIM_RIGHT_ARROW : ANIM_LINE, tileStart);
    if (i !== 0) getRuntime().StartSpriteAnim(spriteIds[baseIdx + i], ANIM_LINE);
    // 1:1 :409 — invisible on creation.
    rt.setSpriteInvisible(spriteIds[baseIdx + i], true);
  }
}

/** 1:1 decomp `DestroySwapLineSprites` (menu_helpers.c:413). */
export function DestroySwapLineSprites(spriteIds: number[], baseIdx: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const id = spriteIds[baseIdx + i];
    if (id !== SWAP_LINE_SPRITE_NONE && id !== MAX_SPRITES) {
      DestroySprite(id);
      spriteIds[baseIdx + i] = SWAP_LINE_SPRITE_NONE;
    }
  }
}

/** 1:1 decomp `SetSwapLineSpritesInvisibility` (menu_helpers.c:426). */
export function SetSwapLineSpritesInvisibility(spriteIds: number[], baseIdx: number, count: number, invisible: boolean): void {
  const rt = getRuntime();
  if (!rt) return;
  const n = count & ~SWAP_LINE_HAS_MARGIN;
  for (let i = 0; i < n; i++) {
    const id = spriteIds[baseIdx + i];
    if (id !== SWAP_LINE_SPRITE_NONE && id !== MAX_SPRITES) {
      rt.setSpriteInvisible(id, invisible);
    }
  }
}

/** 1:1 decomp `UpdateSwapLineSpritesPos` (menu_helpers.c:434).
 *  `count` may be OR'd with SWAP_LINE_HAS_MARGIN (= 0x80) → the LAST sprite
 *  is positioned at `x - 8` instead of `x` (= stays in the right margin).
 *  sprite.x2 = additive, sprite.y = absolute (+1 px for pixel alignment with the decomp). */
export function UpdateSwapLineSpritesPos(spriteIds: number[], baseIdx: number, count: number, x: number, y: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const hasMargin = (count & SWAP_LINE_HAS_MARGIN) !== 0;
  const n = count & ~SWAP_LINE_HAS_MARGIN;
  for (let i = 0; i < n; i++) {
    const spr = rt.gSprites[spriteIds[baseIdx + i]];
    if (!spr) continue;
    // 1:1 :446-449 — last sprite with margin → x-8; otherwise x.
    spr.x2 = (i === n - 1 && hasMargin) ? x - 8 : x;
    spr.y = 1 + y; // 1:1 :451.
  }
}
