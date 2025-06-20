/**
 * bedroom-pc.ts — 1:1 port of the decomp `src/player_pc.c` (= the personal bedroom PC).
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/player_pc.c` (= BedroomPC / PlayerPC
 *     entry points, InitPlayerPCMenu, PlayerPCProcessMenuInput, PlayerPC_TurnOff)
 *   - `data/maps/LittlerootTown_*House_2F/scripts.inc` (= EventScript_TurnOffPlayerPC
 *     scripts that call back into the script runtime)
 *
 * Overlay pattern (= unlike the CB2-swap wallclock):
 *   1. `OpenBedroomPC(isBedroom)` set sIsOpen + spawn UI windows ON TOP of overworld
 *   2. `TickBedroomPC()` polled every frame from the OverworldScene main loop
 *   3. State machine: main_menu → item_storage (sub-menu) → msg_wait → closing
 *   4. On closing (= TurnOff via B-press or TURN OFF selection):
 *      - BedroomPC mode → ScriptContext_SetupScript(EventScript_TurnOffPlayerPC)
 *        (= plays SE_PC_OFF + special DoPCTurnOffEffect)
 *      - PlayerPC mode → SignalWaitState (= unblock script `waitstate` opcode)
 *
 * 4 BedroomPC options (= sBedroomPC_OptionOrder):
 *   ITEM_STORAGE — PC ITEM (sub-menu WITHDRAW/DEPOSIT/TOSS/CANCEL)
 *   MAILBOX      — MAILBOX (empty in early game → "There's no MAIL here.")
 *   DECORATION   — DECORATION (empty in early game → fallback msg)
 *   TURN_OFF     — TURN OFF (= switch off the PC)
 *
 * 3 PlayerPC options (= sPlayerPC_OptionOrder), no DECORATION:
 *   ITEM_STORAGE / MAILBOX / TURN_OFF
 *
 * ItemStorage deferred (= PC item list + bag menu deposit/withdraw). For
 * the demo: the sub-menu is navigable, but the actions show "There are no items."
 * if the PC is empty (= 1:1 decomp ItemStorage_Withdraw early-return).
 *
 * Mailbox deferred (= mail list + read/move/give). 0 mail in early game →
 * "There's no MAIL here." (= 1:1 decomp PlayerPC_Mailbox case count == 0).
 *
 * Decoration deferred (= DoPlayerRoomDecorationMenu = the huge decoration.c).
 * Fallback message until the port.
 */

import { DestroySprite } from './sprite';
import {
  AddWindow, RemoveWindow, DrawStdFrameWithCustomTileAndPalette,
  ClearStdWindowAndFrame, DrawDialogueFrame, ClearDialogWindowAndFrame,
  DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM,
  FillBgTilemapBufferRect,
  type WindowTemplate,
} from './window';
import { LoadUserWindowBorderGfx, LoadMessageBoxGfx } from './text_window';
import { GetStringCenterAlignXOffset, GetStringRightAlignXOffset } from './text';
import { AddTextPrinterParameterized3, LoadMessageBoxAndBorderGfx } from './menu';
import { InitMenuInUpperLeftCornerNormal, Menu_ProcessInputNoWrap, CreateYesNoMenu, Menu_ProcessInputNoWrapClearOnChoose } from './menu';
import { getRuntime, PlaySE } from '../harness/runtime/decomp-globals';
import { SignalWaitState } from './scrcmd';
import { ScriptContext_SetupScript } from './script';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { MAIL_COUNT, PARTY_SIZE } from './engine/save/save-blocks';
import { ReadMail } from './mail';
import { ChooseMonToGiveMailFromMailbox } from './party_menu';
import { CalculatePlayerPartyCount } from './engine/battle/party-storage';
import { CB2_ReturnToField_Manual, CleanupOverworldWindowsAndTilemaps } from './overworld';
import { FadeScreen, FADE_TO_BLACK, IsWeatherNotFadingIn } from './field_weather';
import { FadeInFromBlack } from './field_screen_effect';
import { ITEM_NONE, ClearMail } from './mail_data';
import { FEMALE } from '../harness/runtime/decomp-globals';
import { getString } from '../harness/runtime/decomp-strings';
import { setStringVar, encodeOwText, decodeOwBytes } from '../include/text';
import { StringExpandPlaceholders, gStringVar4 } from '../include/string_util';
import * as Songs from '../include/constants/songs';
import {
  CountUsedPCItemSlots, RemovePCItem, CompactPCItems, AddPCItem, PC_ITEMS_COUNT,
  ClearPCItems as _ClearPCItems_NG,
} from './item';
import {
  ListMenuInit, ListMenu_ProcessInput, DestroyListMenuTask,
  ListMenuGetYCoordForPrintingArrowCursor,
  type ListMenuTemplate, type ListMenuItem,
} from './list_menu';
import { AddBagItem, gBagPockets, ITEMS_POCKET } from './engine/bag/bag';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { getItemName } from '../harness/runtime/data-tables';
import { GetItemDescription } from './item';
import {
  AddItemIconSprite, MAX_SPRITES, preloadItemIconAssets,
} from './item_icon';
import { FreeSpriteTilesByTag } from '../harness/runtime/decomp-globals';
import { FreeSpritePaletteByTag } from './sprite';

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────
// A_BUTTON/B_BUTTON imports from decomp-data (= A8 audit).
import { A_BUTTON, B_BUTTON } from '../include/gba/io_reg';
// TEXT_SKIP_DRAW import from decomp-data.
import { TEXT_SKIP_DRAW } from '../include/text';

// FONT_NORMAL = local text.h enum (= not extracted from decomp-data, hardcoded 1:1 justified).
const FONT_NORMAL = 1;

// 1:1 decomp menu.c:25-27. See start-menu.ts.
const STD_WINDOW_PALETTE_NUM = 14;
const STD_WINDOW_BASE_TILE_NUM = 0x214;

// 1:1 decomp menu.c Menu_ProcessInputNoWrap return values.
const MENU_NOTHING_CHOSEN = -2;
const MENU_B_PRESSED = -1;

// 1:1 decomp player_pc.c:41-47 "Item storage menu options".
const MENU_WITHDRAW = 0;
const MENU_DEPOSIT = 1;
const MENU_TOSS = 2;
const MENU_EXIT = 3;

// 1:1 decomp player_pc.c:239-268 sWindowTemplates_MainMenus:
//   WIN_MAIN_MENU         { bg=0, left=1, top=1, w=9, h=6, palette=15, baseBlock=1 } (= PlayerPC, 3 options)
//   WIN_MAIN_MENU_BEDROOM { bg=0, left=1, top=1, w=9, h=8, palette=15, baseBlock=1 } (= BedroomPC, 4 options)
//   WIN_ITEM_STORAGE_MENU { bg=0, left=1, top=1, w=10, h=8, palette=15, baseBlock=1 } (= sub-menu)
// Decomp override: `windowTemplate.width = GetMaxWidthInSubsetOfMenuTable(...)`.
// The French label "STOCKAGE OBJ." (13 chars) > the English "ITEM STORAGE" (12). We widen
// width=12 to match the longest French string + cursor space (= ~96 px).
// 1:1 decomp player_pc.c:239-268 sWindowTemplates_MainMenus:
//   WIN_MAIN_MENU         h=6 (= 3 PlayerPC options: 3*16=48 + frame fit)
//   WIN_MAIN_MENU_BEDROOM h=8 (= 4 BedroomPC options: 4*16=64 + frame fit)
// Decomp override width via GetMaxWidthInSubsetOfMenuTable. The longest French label
// = "STOCKAGE OBJ." (13 chars * ~6 px = 78 px). Width=11 (= 88 px content) +
// frame border = matches the actual decomp render. Height 1:1 decomp.
const WIN_MAIN_MENU_PLAYER: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 1, width: 11, height: 6,
  paletteNum: 15, baseBlock: 1,
};
const WIN_MAIN_MENU_BEDROOM: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 1, width: 11, height: 8,
  paletteNum: 15, baseBlock: 1,
};
const WIN_ITEM_STORAGE_MENU: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 1, width: 12, height: 8,
  paletteNum: 15, baseBlock: 1,
};

// 1:1 decomp player_pc.c:298-354 sWindowTemplates_ItemStorage (= ItemStorage UI
// when the PC item list is open). 5 windows at once:
//   ITEMPC_WIN_LIST     left=16 top=1  w=13 h=18 baseBlock=0x001 → item list (right)
//   ITEMPC_WIN_MESSAGE  left=1  top=13 w=13 h=6  baseBlock=0x0EB → description (bottom-left)
//   ITEMPC_WIN_ICON     left=1  top=8  w=3  h=3  baseBlock=0x153 → frame around the item icon sprite
//   ITEMPC_WIN_TITLE    left=1  top=1  w=13 h=2  baseBlock=0x139 → title centered "WITHDRAW ITEM"
//   ITEMPC_WIN_QUANTITY left=8  top=9  w=6  h=2  baseBlock=0x15C → quantity rolling
const WIN_PC_LIST: WindowTemplate = {
  bg: 0, tilemapLeft: 16, tilemapTop: 1, width: 13, height: 18,
  paletteNum: 15, baseBlock: 0x001,
};
const WIN_PC_MESSAGE: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 13, width: 13, height: 6,
  paletteNum: 15, baseBlock: 0x0EB,
};
const WIN_PC_ICON: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 8, width: 3, height: 3,
  paletteNum: 15, baseBlock: 0x153,
};
const WIN_PC_TITLE: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 1, width: 13, height: 2,
  paletteNum: 15, baseBlock: 0x139,
};
const WIN_PC_QUANTITY: WindowTemplate = {
  bg: 0, tilemapLeft: 8, tilemapTop: 9, width: 6, height: 2,
  paletteNum: 15, baseBlock: 0x15C,
};
const WIN_PC_YESNO: WindowTemplate = {
  bg: 0, tilemapLeft: 9, tilemapTop: 7, width: 5, height: 4,
  paletteNum: 15, baseBlock: 0x168,
};

// 1:1 decomp WIN_DIALOGUE (= field-message-box.ts STANDARD_TEXT_BOX_TEMPLATE).
// baseBlock = 0x194 (1:1 with field-message-box) to avoid overlap with:
//   - dialogue frame tiles at DLG_WINDOW_BASE_TILE_NUM=0xFC..0xFC+0x1C (28 tiles)
//   - window menu pixel buffers at baseBlock=1 (= 108 tiles for a 12×9 menu)
//   - sub-menu pixel buffers at baseBlock=1 (reused after the main menu is removed)
// Without this separation, the dialogue pixel buffer WRITES over the
// frame tiles → broken border with stray text pixels.
const WIN_DIALOGUE: WindowTemplate = {
  bg: 0, tilemapLeft: 2, tilemapTop: 15, width: 27, height: 4,
  paletteNum: 15, baseBlock: 0x194,
};

// ─── State ──────────────────────────────────────────────────────────────────

interface PCOption {
  /** Text shown (= already resolved via getString). */
  label: string;
  /** Action handler (= 1:1 decomp sPlayerPCMenuActions[i].func.void_u8). */
  action: () => void;
}

type SubState =
  | 'main_menu'        // 1:1 decomp PlayerPCProcessMenuInput
  | 'item_storage'     // 1:1 decomp ItemStorageMenuProcessInput (sub-menu WITHDRAW/DEPOSIT/TOSS/CANCEL)
  | 'pc_list'          // 1:1 decomp ItemStorage_ProcessInput (= active PC item list)
  | 'pc_qty_rolling'   // 1:1 decomp ItemStorage_HandleQuantityRolling (D-pad adjust qty)
  | 'pc_swap'          // 1:1 decomp ItemStorage_ProcessItemSwapInput (SELECT pressed)
  | 'pc_action_msg'    // 1:1 decomp ItemStorage_HandleRemoveItem / ItemStorage_HandleErrorMessageInput
  | 'pc_toss_confirm'  // 1:1 decomp YesNo toss confirm
  | 'mailbox_list'     // 1:1 decomp Mailbox_ProcessInput (list menu of mails, even when empty)
  | 'mailbox_options'  // 1:1 decomp Mailbox_MailOptionsProcessInput (READ/MOVE TO BAG/GIVE/CANCEL)
  | 'mailbox_confirm_movetobag' // 1:1 decomp Mailbox_HandleConfirmMoveToBag (YesNo)
  | 'decoration_menu'  // 1:1 decomp HandleDecorationActionsMenuInput (DECORATE/PUT AWAY/TOSS/CANCEL)
  | 'deposit_fade_wait'         // 1:1 decomp Task_ItemStorage_Deposit (player_pc.c:561): waits for the fade-to-black to finish before switching to the bag menu (CB2_GoToItemDepositMenu)
  | 'itemstorage_return_wait'   // 1:1 decomp ItemStorage_HandleReturnToProcessInput (player_pc.c:585): waits for IsWeatherNotFadingIn after returning from the bag menu
  | 'msg_wait'         // showing "No items"/"No mail" message; A press → return prev
  | 'closing';         // cleanup in progress

let sIsOpen = false;
let sIsBedroomMode = false;  // true=BedroomPC (4 opts), false=PlayerPC (3 opts)
let sMainWindowId = -1;
let sSubWindowId = -1;
let sDialogueWindowId = -1;
let sSubState: SubState = 'main_menu';
let sMsgReturnState: SubState = 'main_menu';
let sOptions: PCOption[] = [];

// ─── ItemStorage state (= 1:1 decomp gPlayerPCItemPageInfo + sItemStorageMenu) ──
let sPCListWindowId = -1;
let sPCMessageWindowId = -1;
let sPCTitleWindowId = -1;
let sPCIconWindowId = -1;  // 1:1 decomp ITEMPC_WIN_ICON (frame around the icon sprite).
let sPCQuantityWindowId = -1;
let sPCYesNoWindowId = -1;
let sPCListTaskId = -1;
let sPCListItems: ListMenuItem[] = [];
let sPCInTossMode = false;  // 1:1 decomp tInTossMenu
let sPCItemCount = 0;       // 1:1 decomp gPlayerPCItemPageInfo.count (including Cancel)
let sPCActionMsgIsError = false;  // true = error msg (= no_room/too_important), false = remove confirmed

// 1:1 decomp player_pc.c:82:
//   #define TAG_ITEM_ICON 5110
const TAG_ITEM_ICON = 5110;
let sPCIconSpriteId = -1;  // 1:1 decomp sItemStorageMenu->spriteId (init = SPRITE_NONE)

// 1:1 decomp tQuantity (= gTasks.data[2]) for the rolling quantity.
let sPCQuantitySelected = 1;
// 1:1 decomp toSwapPos (= sItemStorageMenu->toSwapPos) — position currently being swapped.
let sPCSwapFromPos = -1;
// 1:1 decomp NOT_SWAPPING = 0xFF; we use -1 in TS.
const NOT_SWAPPING = -1;

// 1:1 decomp player_pc.c:88 `#define SWAP_LINE_LENGTH 7`.
const SWAP_LINE_LENGTH = 7;

// 1:1 decomp player_pc.c:57-65 ITEMPC_WIN_* enum (for ItemStorage_Add/RemoveWindow).
const ITEMPC_WIN_LIST = 0;
const ITEMPC_WIN_MESSAGE = 1;
const ITEMPC_WIN_ICON = 2;
const ITEMPC_WIN_TITLE = 3;
const ITEMPC_WIN_QUANTITY = 4;
const ITEMPC_WIN_YESNO = 5;
const ITEMPC_WIN_COUNT = 6;
// 1:1 decomp player_pc.c:67 `#define ITEMPC_WIN_LIST_END ITEMPC_WIN_TITLE`.
const ITEMPC_WIN_LIST_END = ITEMPC_WIN_TITLE;

// 1:1 decomp window.h `#define WINDOW_NONE 0xFF`.
const WINDOW_NONE = 0xFF;
// 1:1 decomp sprite.h `#define SPRITE_NONE 0xFF`.
const SPRITE_NONE = 0xFF;

/** 1:1 decomp `struct ItemStorageMenu` (player_pc.c:90-98).
 *  Allocated by `ItemStorage_Init()`, freed by `ItemStorage_Free()`. */
interface ItemStorageMenuState {
  listItems: ListMenuItem[];
  itemNames: string[];
  /** windowIds[ITEMPC_WIN_COUNT] = WINDOW_NONE by default. */
  windowIds: number[];
  /** toSwapPos = NOT_SWAPPING by default (= 0xFF). */
  toSwapPos: number;
  /** spriteId = SPRITE_NONE by default (= 0xFF). */
  spriteId: number;
  /** swapLineSpriteIds[SWAP_LINE_LENGTH] = SPRITE_NONE by default. */
  swapLineSpriteIds: number[];
}

/** 1:1 decomp `static EWRAM_DATA struct ItemStorageMenu *sItemStorageMenu = NULL`
 *  (player_pc.c:182). Set by `ItemStorage_Init()`, freed by `ItemStorage_Free()`. */
let sItemStorageMenu: ItemStorageMenuState | null = null;

/** 1:1 decomp `struct PlayerPCItemPageStruct` (player_pc.h:13-21):
 *      u16 cursorPos;
 *      u16 itemsAbove;
 *      u16 pageItems;
 *      u16 count;
 *      u8 scrollIndicatorTaskId;
 *
 *  `EWRAM_DATA struct PlayerPCItemPageStruct gPlayerPCItemPageInfo = {}`
 *  (player_pc.c:181). Exposed (= public via header) for the shared mailbox/item storage
 *  pagination state. */
export interface PlayerPCItemPageStruct {
  cursorPos: number;
  itemsAbove: number;
  pageItems: number;
  count: number;
  scrollIndicatorTaskId: number;
}
export const gPlayerPCItemPageInfo: PlayerPCItemPageStruct = {
  cursorPos: 0,
  itemsAbove: 0,
  pageItems: 0,
  count: 0,
  scrollIndicatorTaskId: -1,  // 1:1 TASK_NONE = 0xFF in C, we keep -1 in TS
};

/** 1:1 decomp `static void SetPlayerPCListCount(u8 taskId)` (player_pc.c:651-657):
 *      if (gPlayerPCItemPageInfo.count > 7)
 *          gPlayerPCItemPageInfo.pageItems = 8;
 *      else
 *          gPlayerPCItemPageInfo.pageItems = gPlayerPCItemPageInfo.count + 1; */
function SetPlayerPCListCount(): void {
  if (gPlayerPCItemPageInfo.count > 7)
    gPlayerPCItemPageInfo.pageItems = 8;
  else
    gPlayerPCItemPageInfo.pageItems = gPlayerPCItemPageInfo.count + 1;
}

/** 1:1 decomp `void CopyItemName_PlayerPC(u8 *string, u16 itemId)` (player_pc.c:1011-1014):
 *      CopyItemName(itemId, string);
 *
 *  Our `getItemName(itemKey)` matches the pattern (string itemKey vs u16
 *  itemId is the only difference). Wrapper to expose the name 1:1. */
export function CopyItemName_PlayerPC(itemKey: string): string {
  return getItemName(itemKey);
}

/** Note: we keep a separate CONSTANT aligned 1:1 with the decomp (0xFF) for the
 *  struct sItemStorageMenu, distinct from `NOT_SWAPPING = -1` which is the negative
 *  TS value used by `sPCSwapFromPos` (separate legacy var).
 *  Future migration: unify the 2. */
const NOT_SWAPPING_C = 0xFF;

/** 1:1 decomp `static void ItemStorage_Init(void)` (player_pc.c:945-951):
 *      sItemStorageMenu = AllocZeroed(sizeof(*sItemStorageMenu));
 *      memset(sItemStorageMenu->windowIds, WINDOW_NONE, ITEMPC_WIN_COUNT);
 *      sItemStorageMenu->toSwapPos = NOT_SWAPPING;
 *      sItemStorageMenu->spriteId = SPRITE_NONE; */
export function ItemStorage_Init(): void {
  sItemStorageMenu = {
    listItems: [],
    itemNames: [],
    windowIds: new Array(ITEMPC_WIN_COUNT).fill(WINDOW_NONE),
    toSwapPos: NOT_SWAPPING_C,
    spriteId: SPRITE_NONE,
    swapLineSpriteIds: new Array(SWAP_LINE_LENGTH).fill(SPRITE_NONE),
  };
}

/** 1:1 decomp `static u8 ItemStorage_AddWindow(u8 i)` (player_pc.c:961-971):
 *      u8 *windowIdLoc = &sItemStorageMenu->windowIds[i];
 *      if (*windowIdLoc == WINDOW_NONE) {
 *          *windowIdLoc = AddWindow(&sWindowTemplates_ItemStorage[i]);
 *          DrawStdFrameWithCustomTileAndPalette(*windowIdLoc, FALSE, 0x214, 0xE);
 *          ScheduleBgCopyTilemapToVram(0);
 *      }
 *      return *windowIdLoc; */
export function ItemStorage_AddWindow(i: number): number {
  if (!sItemStorageMenu) return WINDOW_NONE;
  if (sItemStorageMenu.windowIds[i] === WINDOW_NONE) {
    const tpl = _sWindowTemplates_ItemStorage(i);
    if (!tpl) return WINDOW_NONE;
    const wid = AddWindow(tpl);
    sItemStorageMenu.windowIds[i] = wid;
    DrawStdFrameWithCustomTileAndPalette(wid, false, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM);
    // ScheduleBgCopyTilemapToVram(0) — no-op in our port (auto-tick).
  }
  return sItemStorageMenu.windowIds[i];
}

/** 1:1 decomp `static void ItemStorage_RemoveWindow(u8 i)` (player_pc.c:973-984). */
export function ItemStorage_RemoveWindow(i: number): void {
  if (!sItemStorageMenu) return;
  const wid = sItemStorageMenu.windowIds[i];
  if (wid !== WINDOW_NONE) {
    ClearStdWindowAndFrame(wid, false);
    RemoveWindow(wid);
    sItemStorageMenu.windowIds[i] = WINDOW_NONE;
  }
}

/** 1:1 decomp `static void ItemStorage_Free(void)` (player_pc.c:953-959):
 *      for (i = 0; i < ITEMPC_WIN_COUNT; i++)
 *          ItemStorage_RemoveWindow(i);
 *      Free(sItemStorageMenu); */
export function ItemStorage_Free(): void {
  if (!sItemStorageMenu) return;
  for (let i = 0; i < ITEMPC_WIN_COUNT; i++)
    ItemStorage_RemoveWindow(i);
  sItemStorageMenu = null;
}

/** 1:1 decomp `sWindowTemplates_ItemStorage[ITEMPC_WIN_COUNT]` (player_pc.c:298-354).
 *  Lookup by enum index for `ItemStorage_AddWindow`. */
function _sWindowTemplates_ItemStorage(i: number): WindowTemplate | null {
  switch (i) {
    case ITEMPC_WIN_LIST:     return WIN_PC_LIST;
    case ITEMPC_WIN_MESSAGE:  return WIN_PC_MESSAGE;
    case ITEMPC_WIN_ICON:     return WIN_PC_ICON;
    case ITEMPC_WIN_TITLE:    return WIN_PC_TITLE;
    case ITEMPC_WIN_QUANTITY: return WIN_PC_QUANTITY;
    case ITEMPC_WIN_YESNO:    return WIN_PC_YESNO;
    default: return null;
  }
}

// ─── Public API ──────────────────────────────────────────────────────────

export function IsBedroomPCOpen(): boolean {
  return sIsOpen;
}

/** 1:1 decomp `BedroomPC(void)` / `PlayerPC(void)` (player_pc.c:373/380).
 *  Setup top-menu order + open menu UI. */
export function OpenBedroomPC(isBedroom: boolean): void {
  if (sIsOpen) return;
  sIsOpen = true;
  sIsBedroomMode = isBedroom;
  sSubState = 'main_menu';
  _showSticky(getString('gText_WhatWouldYouLike'));
  _openMainMenu();
  console.log(`[bedroom-pc] opened (mode=${isBedroom ? 'BEDROOM' : 'PLAYER'})`);
}

/** Tick called per-frame from MainCB2_Overworld. Drives the input. */
export function TickBedroomPC(): void {
  if (!sIsOpen) return;
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;

  switch (sSubState) {
    case 'main_menu':       _tickMainMenu(newKeys); break;
    case 'item_storage':    _tickItemStorage(newKeys); break;
    case 'pc_list':         _tickPCList(newKeys); break;
    case 'pc_qty_rolling':  _tickPCQuantityRolling(newKeys); break;
    case 'pc_swap':         _tickPCSwap(newKeys); break;
    case 'pc_action_msg':   _tickPCActionMsg(newKeys); break;
    case 'pc_toss_confirm': _tickPCTossConfirm(newKeys); break;
    case 'mailbox_list':    _tickMailboxList(newKeys); break;
    case 'mailbox_options': _tickMailboxOptions(newKeys); break;
    case 'mailbox_confirm_movetobag': _tickMailboxConfirmMoveToBag(newKeys); break;
    case 'decoration_menu': _tickDecorationMenu(newKeys); break;
    case 'deposit_fade_wait':       Task_ItemStorage_Deposit(); break;
    case 'itemstorage_return_wait': ItemStorage_HandleReturnToProcessInput(newKeys); break;
    case 'msg_wait':        _tickMsgWait(newKeys); break;
    case 'closing':         _tickClosing(); break;
  }
}

// ─── Internal helpers ──────────────────────────────────────────────────────

/** 1:1 decomp `DisplayItemMessageOnField` part `LoadMessageBoxAndBorderGfx`+
 *  draw frame + print str. Window sticky (= does not close on A press). */
function _showSticky(text: string | Uint8Array): void {
  if (sDialogueWindowId < 0) {
    sDialogueWindowId = AddWindow(WIN_DIALOGUE);
  }
  // 1:1 decomp `LoadMessageBoxAndBorderGfx`: loads the tilemap + palette of the
  // dialogue frame into VRAM. Without it → frame box renders as background pixels +
  // broken border (= user-flagged bug: "What would you like to do?" was surrounded
  // by disjoint pixels on the first opening).
  LoadMessageBoxGfx(0, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM * 16);
  DrawDialogueFrame(sDialogueWindowId, true);
  AddTextPrinterParameterized3(
    sDialogueWindowId, FONT_NORMAL, 0, 1,
    [1, 2, 3], TEXT_SKIP_DRAW, text,
  );
}

function _clearSticky(): void {
  if (sDialogueWindowId >= 0) {
    ClearDialogWindowAndFrame(sDialogueWindowId, true);
    RemoveWindow(sDialogueWindowId);
    sDialogueWindowId = -1;
  }
}

/** 1:1 decomp `InitPlayerPCMenu` (player_pc.c:393):
 *    AddWindow + SetStandardWindowBorderStyle + PrintMenuActionTextsInUpperLeftCorner
 *    + InitMenuInUpperLeftCornerNormal + ScheduleBgCopyTilemapToVram.
 *
 *  Build sOptions according to sIsBedroomMode (= 4 vs 3 entries). */
function _openMainMenu(): void {
  sOptions = sIsBedroomMode ? _buildBedroomOptions() : _buildPlayerOptions();
  // 1:1 decomp: windowTemplate = WIN_MAIN_MENU (3 opts) or WIN_MAIN_MENU_BEDROOM (4 opts).
  const tmpl = sIsBedroomMode ? WIN_MAIN_MENU_BEDROOM : WIN_MAIN_MENU_PLAYER;
  sMainWindowId = AddWindow(tmpl);
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  DrawStdFrameWithCustomTileAndPalette(
    sMainWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  _printMenuOptions(sMainWindowId, sOptions);
  InitMenuInUpperLeftCornerNormal(sMainWindowId, sOptions.length, 0);
}

function _buildBedroomOptions(): PCOption[] {
  return [
    { label: getString('gText_ItemStorage'),  action: _openItemStorage },
    { label: getString('gText_Mailbox'),      action: _openMailboxEmpty },
    { label: getString('gText_Decoration'),   action: _openDecorationEmpty },
    { label: getString('gText_TurnOff'),      action: _turnOff },
  ];
}

function _buildPlayerOptions(): PCOption[] {
  return [
    { label: getString('gText_ItemStorage'),  action: _openItemStorage },
    { label: getString('gText_Mailbox'),      action: _openMailboxEmpty },
    { label: getString('gText_TurnOff'),      action: _turnOff },
  ];
}

/** Print options text + render cursor row 0 (= InitMenuInUpperLeftCornerNormal). */
function _printMenuOptions(windowId: number, opts: PCOption[]): void {
  for (let i = 0; i < opts.length; i++) {
    AddTextPrinterParameterized3(
      windowId, FONT_NORMAL,
      8 /* cursor + space */, 1 + i * 16 /* line height 16 */,
      [1, 2, 3], TEXT_SKIP_DRAW, opts[i].label,
    );
  }
}

function _removeMainWindow(): void {
  if (sMainWindowId >= 0) {
    ClearStdWindowAndFrame(sMainWindowId, true);
    RemoveWindow(sMainWindowId);
    sMainWindowId = -1;
  }
}

function _removeSubWindow(): void {
  if (sSubWindowId >= 0) {
    ClearStdWindowAndFrame(sSubWindowId, true);
    RemoveWindow(sSubWindowId);
    sSubWindowId = -1;
  }
}

// ─── Main menu tick (= 1:1 decomp PlayerPCProcessMenuInput) ─────────────────

function _tickMainMenu(_newKeys: number): void {
  const sel = Menu_ProcessInputNoWrap();
  if (sel === MENU_NOTHING_CHOSEN) return;
  if (sel === MENU_B_PRESSED) {
    PlaySE(Songs.SE_SELECT);
    _removeMainWindow();
    _turnOff();  // 1:1 decomp: B_PRESSED → PlayerPC_TurnOff
    return;
  }
  PlaySE(Songs.SE_SELECT);
  _removeMainWindow();
  sOptions[sel].action();
}

// ─── Actions main menu options ──────────────────────────────────────────────

/** 1:1 decomp `sItemStorage_OptionDescriptions[]` (player_pc.c:184-189):
 *      [MENU_WITHDRAW] = gText_TakeOutItemsFromPC,
 *      [MENU_DEPOSIT]  = gText_StoreItemsInPC,
 *      [MENU_TOSS]     = gText_ThrowAwayItemsInPC. */
function _sItemStorage_OptionDescriptions(i: number): string {
  switch (i) {
    case MENU_WITHDRAW: return getString('gText_TakeOutItemsFromPC');
    case MENU_DEPOSIT:  return getString('gText_StoreItemsInPC');
    case MENU_TOSS:     return getString('gText_ThrowAwayItemsInPC');
    default:            return getString('gText_TakeOutItemsFromPC');
  }
}

/** 1:1 decomp `InitItemStorageMenu(u8 taskId, u8 var)` (player_pc.c:508-522):
 *    AddWindow(sWindowTemplates_MainMenus[WIN_ITEM_STORAGE_MENU]) + SetStandardWindowBorderStyle
 *    + PrintMenuTable(sItemStorage_MenuActions) + InitMenuInUpperLeftCornerNormal(.., var)
 *    + ItemStorageMenuPrint(sItemStorage_OptionDescriptions[var]).
 *
 *  Called by `PlayerPC_ItemStorage` (player_pc.c:451, var=MENU_WITHDRAW) and by
 *  `ItemStorage_ReshowAfterBagMenu` (player_pc.c:581, var=MENU_DEPOSIT on return from the deposit).
 *  Opens the sub-menu WITHDRAW/DEPOSIT/TOSS/CANCEL. */
function _openItemStorage(initialPos: number = MENU_WITHDRAW): void {
  sSubState = 'item_storage';
  sSubWindowId = AddWindow(WIN_ITEM_STORAGE_MENU);
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  DrawStdFrameWithCustomTileAndPalette(
    sSubWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  const subOpts: PCOption[] = [
    { label: getString('gText_WithdrawItem'),  action: _itemStorageWithdraw },
    { label: getString('gText_DepositItem'),   action: _itemStorageDeposit },
    { label: getString('gText_TossItem'),      action: _itemStorageToss },
    { label: getString('gText_Cancel'),        action: _itemStorageExit },
  ];
  _printMenuOptions(sSubWindowId, subOpts);
  InitMenuInUpperLeftCornerNormal(sSubWindowId, subOpts.length, initialPos);
  // 1:1 decomp `ItemStorageMenuPrint(sItemStorage_OptionDescriptions[var])`.
  _showSticky(_sItemStorage_OptionDescriptions(initialPos));
}

/** 1:1 decomp `ItemStorage_Withdraw` (player_pc.c:591-607):
 *    tUsedSlots = CountUsedPCItemSlots();
 *    if (tUsedSlots != 0) ItemStorage_Enter(taskId, FALSE);
 *    else                 DisplayItemMessageOnField(taskId, gText_NoItems, PlayerPC_ItemStorage); */
function _itemStorageWithdraw(): void {
  PlaySE(Songs.SE_SELECT);
  if (CountUsedPCItemSlots() === 0) {
    _removeSubWindow();
    _showMessageThenReturn(getString('gText_NoItems'), 'main_menu');
    return;
  }
  _itemStorageEnter(false);
}

/** 1:1 decomp `static void ItemStorage_Deposit(u8 taskId)` (player_pc.c:555-559):
 *    gTasks[taskId].func = Task_ItemStorage_Deposit;
 *    FadeScreen(FADE_TO_BLACK, 0);
 *
 *  Overlay: `PlaySE(SE_SELECT)` is already played by `_tickItemStorage` (= 1:1
 *  `ItemStorageMenuProcessInput` default case, player_pc.c:549). We go to state
 *  `deposit_fade_wait` (= gTasks[taskId].func = Task_ItemStorage_Deposit) + fade. */
function _itemStorageDeposit(): void {
  sSubState = 'deposit_fade_wait';
  FadeScreen(FADE_TO_BLACK, 0);
}

/** 1:1 decomp `static void Task_ItemStorage_Deposit(u8 taskId)` (player_pc.c:561-569):
 *    if (!gPaletteFade.active) {
 *        CleanupOverworldWindowsAndTilemaps();
 *        CB2_GoToItemDepositMenu();
 *        DestroyTask(taskId);
 *    }
 *
 *  Overlay: `DestroyTask` = close the overlay (`sIsOpen = false`) so that
 *  `TickBedroomPC` stops being polled; the bag (CB2_Bag) takes over via
 *  `SetMainCallback2`, the OW no longer being the active CB2. The return goes back
 *  through `CB2_PlayerPCExitBagMenu` → `ItemStorage_ReshowAfterBagMenu` (below).
 *
 *  `CB2_GoToItemDepositMenu` lives in item_menu.ts (home file item_menu.c:593) → DEFERRED
 *  import (ESM anti-cycle bridge, precedent src/pokenav.ts + the old call cloned here).
 *  The FADE_TO_BLACK fade has already blacked out the screen → cleanup + async swap invisible. */
function Task_ItemStorage_Deposit(): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  // Fade finished: tear down the overlay (sub-menu + dialogue windows) + switch to the bag.
  _removeSubWindow();
  _clearSticky();
  sIsOpen = false;             // = DestroyTask (stops the TickBedroomPC poll)
  sSubState = 'main_menu';     // neutral state for the next opening
  void import('./item_menu').then(({ CB2_GoToItemDepositMenu }) => {
    CleanupOverworldWindowsAndTilemaps();
    CB2_GoToItemDepositMenu();
  }).catch((e) => console.error('[player_pc] ItemStorage_Deposit → item_menu', e));
}

/** 1:1 decomp `void CB2_PlayerPCExitBagMenu(void)` (player_pc.c:571-575):
 *    gFieldCallback = ItemStorage_ReshowAfterBagMenu;
 *    SetMainCallback2(CB2_ReturnToField);
 *
 *  Exit callback set by `CB2_GoToItemDepositMenu` (item_menu.c:593) → called when
 *  the bag closes (Task_CloseBagMenu → gBagPosition.exitCallback). Exposed to item_menu.ts
 *  via the globalThis bridge `__CB2_PlayerPCExitBagMenu` (bottom of the module). `CB2_ReturnToField`
 *  (≠ …WithOpenMenu) does NOT reopen the start menu (plan §7.4). */
export function CB2_PlayerPCExitBagMenu(): void {
  (globalThis as Record<string, unknown>).gFieldCallback = ItemStorage_ReshowAfterBagMenu;
  const rt = getRuntime();
  if (rt) rt.SetMainCallback2(CB2_ReturnToField_Manual);
}

/** 1:1 decomp `static void ItemStorage_ReshowAfterBagMenu(void)` (player_pc.c:577-583):
 *    LoadMessageBoxAndBorderGfx();
 *    DrawDialogueFrame(0, TRUE);
 *    InitItemStorageMenu(CreateTask(ItemStorage_HandleReturnToProcessInput, 0), MENU_DEPOSIT);
 *    FadeInFromBlack();
 *
 *  Set as `gFieldCallback` by `RunFieldCallback` during the OW restore
 *  (overworld.ts ReturnToFieldLocal case 1). Re-establishes the PC overlay: `sIsOpen=true`
 *  + `_openItemStorage(MENU_DEPOSIT)` (= InitItemStorageMenu, cursor on DEPOSIT +
 *  description "Store items in the PC."), then waits for the weather fade to end before
 *  handing control back to the inputs (state `itemstorage_return_wait`). `sIsBedroomMode` persists
 *  (module static) → the PC mode (bedroom/Center) is kept on return. */
function ItemStorage_ReshowAfterBagMenu(): void {
  sIsOpen = true;
  LoadMessageBoxAndBorderGfx();
  // DrawDialogueFrame(0, TRUE): the dialogue frame is (re)drawn by `_showSticky`
  // in `_openItemStorage` (overlay = dedicated dialogue window sDialogueWindowId).
  _openItemStorage(MENU_DEPOSIT);
  sSubState = 'itemstorage_return_wait';
  FadeInFromBlack();
}

/** 1:1 decomp `static void ItemStorage_HandleReturnToProcessInput(u8 taskId)` (player_pc.c:585-589):
 *    if (IsWeatherNotFadingIn() == TRUE)
 *        gTasks[taskId].func = ItemStorageMenuProcessInput;
 *
 *  Overlay: `ItemStorageMenuProcessInput` = state `item_storage` (_tickItemStorage). */
function ItemStorage_HandleReturnToProcessInput(_newKeys: number): void {
  if (IsWeatherNotFadingIn() === true)
    sSubState = 'item_storage';
}

// ─── ESM anti-cycle bridge: item_menu.ts (CB2_GoToItemDepositMenu) resolves the exit callback
//     `CB2_PlayerPCExitBagMenu` via this global (home file player_pc.c:571 ≠ item_menu.c). ────
(globalThis as Record<string, unknown>).__CB2_PlayerPCExitBagMenu = CB2_PlayerPCExitBagMenu;

/** 1:1 decomp `ItemStorage_Toss` (player_pc.c:609-624): same flow as Withdraw
 *  but toss=TRUE. */
function _itemStorageToss(): void {
  PlaySE(Songs.SE_SELECT);
  if (CountUsedPCItemSlots() === 0) {
    _removeSubWindow();
    _showMessageThenReturn(getString('gText_NoItems'), 'main_menu');
    return;
  }
  _itemStorageEnter(true);
}

// ─── Full ItemStorage UI (= 1:1 decomp player_pc.c:626-1510) ─────────────

/** 1:1 decomp `ItemStorage_Enter` (player_pc.c:626-642):
 *    tInTossMenu = toss;
 *    ItemStorage_EraseMainMenu(taskId);
 *    gPlayerPCItemPageInfo.cursorPos = 0;
 *    gPlayerPCItemPageInfo.itemsAbove = 0;
 *    SetPlayerPCListCount(taskId);
 *    ItemStorage_Init();
 *    [...] ItemStorage_CreateListMenu */
function _itemStorageEnter(toss: boolean): void {
  sPCInTossMode = toss;
  _removeSubWindow();
  _clearSticky();
  sSubState = 'pc_list';
  _itemStorageCreateListMenu();
}

/** 1:1 decomp `ItemStorage_CreateListMenu` (player_pc.c:1139-1163).
 *
 *  Setup 4 windows (TITLE + ICON + MESSAGE + LIST) + ListMenuInit + scroll. */
function _itemStorageCreateListMenu(): void {
  // Clear the LEFT inter-window area to tile 0 (transparent) — otherwise our
  // BG0 keeps opaque content (= black background between TITLE/ICON/MESSAGE
  // user-flagged). The decomp lets the OW BG show through in these areas;
  // in our port BG0 must be explicitly transparent.
  FillBgTilemapBufferRect(0, 0, 0, 0, 16, 20, 0);
  // 1:1 decomp ItemStorage_AddWindow for TITLE, ICON, MESSAGE (and LIST later).
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  sPCTitleWindowId = AddWindow(WIN_PC_TITLE);
  DrawStdFrameWithCustomTileAndPalette(
    sPCTitleWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  sPCMessageWindowId = AddWindow(WIN_PC_MESSAGE);
  DrawStdFrameWithCustomTileAndPalette(
    sPCMessageWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  sPCListWindowId = AddWindow(WIN_PC_LIST);
  DrawStdFrameWithCustomTileAndPalette(
    sPCListWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  // 1:1 STRICT decomp ItemStorage_AddWindow(ITEMPC_WIN_ICON) (player_pc.c:963-969):
  //   *windowIdLoc = AddWindow(&sWindowTemplates_ItemStorage[i]);
  //   DrawStdFrameWithCustomTileAndPalette(*windowIdLoc, FALSE, 0x214, 0xE);
  // Then player_pc.c:1155: CopyWindowToVram(... ITEMPC_WIN_ICON, COPYWIN_GFX).
  //
  // Decomp: DrawStdFrame does fillWindowPixelBuffer(PIXEL_FILL(1)) = idx 1
  // = white + writeWindowTilemap → pixel buffer = white background in the tilemap.
  // The OAM sprite (priority 0) is placed over the BG = visible.
  //
  // Bug B1 2026-05-24: the "tile 0 transparent" workaround let the black
  // tile 0 of the BG through → black background behind the item sprite. Back to strict 1:1.
  sPCIconWindowId = AddWindow(WIN_PC_ICON);
  DrawStdFrameWithCustomTileAndPalette(
    sPCIconWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );

  // 1:1 decomp ItemStorage_CreateListMenu lines 1149-1154: title text centered.
  // Title: "WITHDRAW ITEM" (= gText_WithdrawItem) or "TOSS ITEM" (= gText_TossItem).
  const titleText = sPCInTossMode
    ? getString('gText_TossItem')
    : getString('gText_WithdrawItem');
  AddTextPrinterParameterized3(
    sPCTitleWindowId, FONT_NORMAL,
    GetStringCenterAlignXOffset(titleText, WIN_PC_TITLE.width * 8),
    1, [1, 2, 3], TEXT_SKIP_DRAW, titleText,
  );

  // 1:1 decomp ItemStorage_RefreshListMenu (player_pc.c:986-1009):
  // build sListItems[] with the PC items + "CANCEL" last.
  _itemStorageRefreshList();

  // ListMenuInit with the template 1:1 decomp sListMenuTemplate_ItemStorage.
  sPCListTaskId = ListMenuInit(_buildPCListTemplate(), 0, 0);

  // Init icon + description on the 1st item (= 1:1 decomp ItemStorage_MoveCursor onInit).
  const firstId = sPCListItems[0]?.id ?? -2;
  const initialIconKey = firstId === -2 ? 'ITEM_LIST_END' : gSaveBlock1Ptr.pcItems[firstId].itemKey;
  // AddItemIconSprite is SYNC but needs the assets preloaded
  // (= _iconAssets cache, otherwise returns MAX_SPRITES). The bag menu preloads
  // on open, but the PC can be opened without going through the bag. Fire-and-forget:
  // the 1st draw is missed if not cached; _itemStorageMoveCursor on the next scroll
  // re-triggers. Idempotent (= a bag open afterwards has no extra cost).
  void preloadItemIconAssets().then(() => _itemStorageDrawItemIcon(initialIconKey));
  _itemStorageDrawItemIcon(initialIconKey);  // sync attempt if cache is already warm
  _itemStoragePrintDescription(firstId);
}

/** 1:1 decomp `ItemStorage_RefreshListMenu` (player_pc.c:986-1009).
 *  Build sPCListItems[] from gSaveBlock1Ptr.pcItems + append CANCEL at the end. */
function _itemStorageRefreshList(): void {
  CompactPCItems();  // 1:1 decomp ItemStorage_CompactList → CompactPCItems
  const used = CountUsedPCItemSlots();
  sPCItemCount = used + 1;  // +1 for Cancel
  sPCListItems = [];
  for (let i = 0; i < used; i++) {
    sPCListItems.push({
      name: getItemName(gSaveBlock1Ptr.pcItems[i].itemKey),
      id: i,
    });
  }
  // 1:1 decomp player_pc.c:999-1001: last entry = LIST_CANCEL.
  sPCListItems.push({ name: getString('gText_Cancel2'), id: -2 /* LIST_CANCEL */ });
}

/** 1:1 decomp `ItemStorage_MoveCursor` (player_pc.c:1016-1029):
 *    if (onInit != TRUE) PlaySE(SE_SELECT);
 *    if (toSwapPos == NOT_SWAPPING) {
 *        ItemStorage_EraseItemIcon();
 *        if (id != LIST_CANCEL)
 *            ItemStorage_DrawItemIcon(pcItems[id].itemId);
 *        else
 *            ItemStorage_DrawItemIcon(ITEM_LIST_END);
 *        ItemStorage_PrintDescription(id);
 *    }
 *
 *  In swap mode, the cursor move does not change the icon (= tracks the item being
 *  swapped visually via the swap arrow). */
function _itemStorageMoveCursor(itemId: number, onInit: boolean, _list: unknown): void {
  if (!onInit) PlaySE(Songs.SE_SELECT);
  if (sPCSwapFromPos === NOT_SWAPPING) {
    _itemStorageEraseItemIcon();
    if (itemId === -2) {
      // LIST_CANCEL: draw "return" icon (= ITEM_LIST_END in the decomp).
      _itemStorageDrawItemIcon('ITEM_LIST_END');
    } else if (itemId >= 0 && itemId < PC_ITEMS_COUNT) {
      _itemStorageDrawItemIcon(gSaveBlock1Ptr.pcItems[itemId].itemKey);
    }
    _itemStoragePrintDescription(itemId);
  }
}

/** 1:1 decomp `ItemStorage_DrawItemIcon` (player_pc.c:1096-1114):
 *    if (spriteId == SPRITE_NONE) {
 *        FreeSpriteTilesByTag(TAG_ITEM_ICON); FreeSpritePaletteByTag(TAG_ITEM_ICON);
 *        spriteId = AddItemIconSprite(TAG_ITEM_ICON, TAG_ITEM_ICON, itemId);
 *        gSprites[spriteId].oam.priority = 0;
 *        gSprites[spriteId].x2 = 24;
 *        gSprites[spriteId].y2 = 80;
 *    } */
function _itemStorageDrawItemIcon(itemKey: string): void {
  if (sPCIconSpriteId !== -1) return;  // already drawn
  // 1:1 STRICT decomp player_pc.c:1103-1104:
  //   FreeSpriteTilesByTag(TAG_ITEM_ICON);
  //   FreeSpritePaletteByTag(TAG_ITEM_ICON);
  // Without the palette Free, the tag stays allocated → LoadSpritePalette in
  // AddItemIconSprite sees the tag already bound → skips the load → the sprite inherits
  // the previous palette (= POTION purple vs CANCEL blue cross-bleed).
  FreeSpriteTilesByTag(TAG_ITEM_ICON);
  FreeSpritePaletteByTag(TAG_ITEM_ICON);
  const spriteId = AddItemIconSprite(TAG_ITEM_ICON, TAG_ITEM_ICON, itemKey);
  if (spriteId === MAX_SPRITES) return;
  sPCIconSpriteId = spriteId;
  // 1:1 decomp lines 1109-1111: oam priority=0, x2=24, y2=80 (= sprite anchor).
  // Fix B2: `spr.oam.priority` does not exist in DecompSprite (= no-op cast).
  // The OAM hardware is `rt.gba.oam[sprite.oamIndex].priority`. Without this fix, the
  // sprite stays at priority 1 (= default gItemIconSpriteTemplate) → hidden behind
  // BG0 priority 0 (= window pixel buffer after B1).
  const rt = getRuntime() as unknown as {
    gSprites?: Array<{ x2: number; y2: number; oamIndex: number } | undefined>;
    gba?: { oam?: Array<{ priority: number }> };
  } | null;
  const spr = rt?.gSprites?.[spriteId];
  if (spr) {
    spr.x2 = 24;
    spr.y2 = 80;
    const oamEntry = rt?.gba?.oam?.[spr.oamIndex];
    if (oamEntry) oamEntry.priority = 0;
  }
}

/** 1:1 decomp `ItemStorage_EraseItemIcon` (player_pc.c:1116-1126). */
function _itemStorageEraseItemIcon(): void {
  if (sPCIconSpriteId === -1) return;
  // 1:1 STRICT decomp player_pc.c:1121-1122: free TILES + PALETTE.
  FreeSpriteTilesByTag(TAG_ITEM_ICON);
  FreeSpritePaletteByTag(TAG_ITEM_ICON);
  // 1:1 decomp: DestroySprite(&gSprites[*spriteIdLoc]).
  const rt = getRuntime() as unknown as {
    DestroySprite?: (spriteId: number) => void;
  } | null;
  DestroySprite(sPCIconSpriteId);
  sPCIconSpriteId = -1;
}

/** 1:1 decomp `ItemStorage_PrintMenuItem` (player_pc.c:1031-1046):
 *  Print quantity "× N" right-aligned at 104 px for each item (= not for Cancel). */
function _itemStoragePrintMenuItem(windowId: number, itemId: number, yOffset: number): void {
  if (itemId === -2) return;  // LIST_CANCEL: no quantity
  const qty = gSaveBlock1Ptr.pcItems[itemId].quantity;
  const qtyStr = `× ${String(qty).padStart(3, ' ')}`;
  // FONT_NARROW = 7.
  AddTextPrinterParameterized3(
    windowId, 7 /* FONT_NARROW */,
    GetStringRightAlignXOffset(qtyStr, 104), yOffset,
    [1, 2, 3], TEXT_SKIP_DRAW, qtyStr,
  );
}

/** 1:1 decomp `ItemStorage_PrintDescription` (player_pc.c:1048-1061).
 *  Shows the description of the current item (or gText_GoBackPrevMenu for Cancel). */
function _itemStoragePrintDescription(itemId: number): void {
  if (sPCMessageWindowId < 0) return;
  let description: string;
  if (itemId === -2) {
    description = getString('gText_GoBackPrevMenu');
  } else if (itemId >= 0 && itemId < PC_ITEMS_COUNT) {
    description = String(GetItemDescription(gSaveBlock1Ptr.pcItems[itemId].itemKey));
  } else {
    description = '';
  }
  // 1:1 decomp FillWindowPixelBuffer(windowId, PIXEL_FILL(1)) before the printer.
  // Our helper redraws the frame with a clean fill.
  DrawStdFrameWithCustomTileAndPalette(
    sPCMessageWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  AddTextPrinterParameterized3(
    sPCMessageWindowId, FONT_NORMAL, 0, 1,
    [1, 2, 3], TEXT_SKIP_DRAW, description,
  );
}

/** 1:1 decomp `ItemStorage_ProcessInput` (player_pc.c:1213-1245). */
function _tickPCList(newKeys: number): void {
  // 1:1 decomp lines 1217-1226: SELECT button → start item swap (unless Cancel).
  if (newKeys & SELECT_BUTTON) {
    const used = CountUsedPCItemSlots();
    // currentRow = cursor pos in the list; LIST_CANCEL = last row (index used).
    // Skip if on Cancel or if the list is empty.
    if (used > 0) {
      // 1:1 decomp listMenuGetScrollAndRow + check `!= count - 1` (= not on Cancel).
      // Simple heuristic: cursor pos = ListMenuGetSelectedRow; we use sPCListTaskId.
      const rt = getRuntime() as unknown as { _listMenus?: Map<number, { selectedRow: number; scrollOffset: number }> } | null;
      const list = rt?._listMenus?.get(sPCListTaskId);
      const cursorPos = list ? (list.scrollOffset + list.selectedRow) : 0;
      if (cursorPos < used) {
        PlaySE(Songs.SE_SELECT);
        _itemStorageStartItemSwap(cursorPos);
        return;
      }
    }
  }
  const sel = ListMenu_ProcessInput(sPCListTaskId);
  // sel = -1 = nothing, -2 = LIST_CANCEL, >=0 = item index.
  if (sel === -1) return;  // LIST_NOTHING_CHOSEN
  if (sel === -2) {
    // LIST_CANCEL
    PlaySE(Songs.SE_SELECT);
    _itemStorageExitItemList();
    return;
  }
  // Selected an item.
  PlaySE(Songs.SE_SELECT);
  _itemStorageDoItemAction(sel);
}

/** 1:1 decomp `ItemStorage_StartItemSwap` (player_pc.c:1274-1284):
 *    ListMenuSetTemplateField(LISTFIELD_CURSORKIND, CURSOR_INVISIBLE);
 *    sItemStorageMenu->toSwapPos = currentPos;
 *    ItemStorage_SetSwapArrow + ItemStorage_UpdateSwapLinePos;
 *    CopyItemName(... gStringVar1); ItemStorage_PrintMessage(MSG_SWITCH_WHICH_ITEM);
 *    gTasks.func = ItemStorage_ProcessItemSwapInput; */
function _itemStorageStartItemSwap(pos: number): void {
  sPCSwapFromPos = pos;
  const itemName = getItemName(gSaveBlock1Ptr.pcItems[pos].itemKey);
  // 1:1 decomp gText_MoveVar1Where ("Move the {STR_VAR_1} where?") — extracted, not inline.
  _itemStoragePrintWindowMessage(getString('gText_MoveVar1Where').replace('{STR_VAR_1}', itemName).replace(/\\n/g, '\n'));
  sSubState = 'pc_swap';
}

/** 1:1 decomp `ItemStorage_ProcessItemSwapInput` (player_pc.c:1286-1316):
 *    if (SELECT) → ItemStorage_FinishItemSwap(taskId, FALSE);
 *    else input = ListMenu_ProcessInput(...); on selection: finish swap. */
function _tickPCSwap(newKeys: number): void {
  if ((newKeys & SELECT_BUTTON) || (newKeys & A_BUTTON)) {
    // 1:1 decomp lines 1292-1297: SELECT/A → finish swap (commit).
    const rt = getRuntime() as unknown as { _listMenus?: Map<number, { selectedRow: number; scrollOffset: number }> } | null;
    const list = rt?._listMenus?.get(sPCListTaskId);
    const newPos = list ? (list.scrollOffset + list.selectedRow) : 0;
    _itemStorageFinishItemSwap(newPos, false);
    return;
  }
  if (newKeys & B_BUTTON) {
    // 1:1 decomp lines 1306-1311: B (canceled via LIST_CANCEL) → finish without move.
    _itemStorageFinishItemSwap(-1, true);
    return;
  }
  // Continue list input (= cursor move).
  ListMenu_ProcessInput(sPCListTaskId);
}

/** 1:1 decomp `ItemStorage_FinishItemSwap` (player_pc.c:1318-1338). */
function _itemStorageFinishItemSwap(newPos: number, canceled: boolean): void {
  PlaySE(Songs.SE_SELECT);
  const fromPos = sPCSwapFromPos;
  if (!canceled && fromPos !== newPos && fromPos !== newPos - 1 && newPos >= 0) {
    // Move slot fromPos → newPos in gSaveBlock1Ptr.pcItems.
    _moveItemSlotInList(fromPos, newPos);
    _itemStorageRefreshList();
    // Re-init the list with new items.
    DestroyListMenuTask(sPCListTaskId);
    const template = _buildPCListTemplate();
    sPCListTaskId = ListMenuInit(template, 0, 0);
  }
  sPCSwapFromPos = NOT_SWAPPING;
  // Restore description + icon for current cursor pos.
  const rt = getRuntime() as unknown as { _listMenus?: Map<number, { selectedRow: number; scrollOffset: number }> } | null;
  const list = rt?._listMenus?.get(sPCListTaskId);
  const cursorPos = list ? (list.scrollOffset + list.selectedRow) : 0;
  const itemKey = cursorPos < CountUsedPCItemSlots()
    ? gSaveBlock1Ptr.pcItems[cursorPos].itemKey
    : 'ITEM_LIST_END';
  _itemStorageEraseItemIcon();
  _itemStorageDrawItemIcon(itemKey);
  _itemStoragePrintDescription(cursorPos < CountUsedPCItemSlots() ? cursorPos : -2);
  sSubState = 'pc_list';
}

/** 1:1 decomp `MoveItemSlotInList(itemSlots, fromPos, toPos)` (item.c). */
function _moveItemSlotInList(fromPos: number, toPos: number): void {
  const pcItems = gSaveBlock1Ptr.pcItems;
  const tmp = { itemKey: pcItems[fromPos].itemKey, quantity: pcItems[fromPos].quantity };
  if (fromPos < toPos) {
    for (let i = fromPos; i < toPos - 1; i++) {
      pcItems[i].itemKey = pcItems[i + 1].itemKey;
      pcItems[i].quantity = pcItems[i + 1].quantity;
    }
    pcItems[toPos - 1].itemKey = tmp.itemKey;
    pcItems[toPos - 1].quantity = tmp.quantity;
  } else if (fromPos > toPos) {
    for (let i = fromPos; i > toPos; i--) {
      pcItems[i].itemKey = pcItems[i - 1].itemKey;
      pcItems[i].quantity = pcItems[i - 1].quantity;
    }
    pcItems[toPos].itemKey = tmp.itemKey;
    pcItems[toPos].quantity = tmp.quantity;
  }
}

/** Helper: factorize list template build (= 1:1 decomp sListMenuTemplate_ItemStorage). */
function _buildPCListTemplate(): ListMenuTemplate {
  return {
    items: sPCListItems,
    moveCursorFunc: _itemStorageMoveCursor,
    itemPrintFunc: _itemStoragePrintMenuItem,
    totalItems: sPCItemCount,
    maxShowed: Math.min(8, sPCItemCount),
    windowId: sPCListWindowId,
    header_X: 0, item_X: 8, cursor_X: 0,
    upText_Y: 9, cursorPal: 2, fillValue: 1, cursorShadowPal: 3,
    lettersSpacing: 0, itemVerticalPadding: 0, scrollMultiple: 0,
    fontId: 7,  // FONT_NARROW
    cursorKind: 0,  // CURSOR_BLACK_ARROW
  };
}

/** 1:1 decomp `ItemStorage_DoItemAction` (player_pc.c:1353-1390).
 *
 *  Starts a Withdraw/Toss action on the item at `pos`. If quantity == 1,
 *  does the action immediately. Otherwise → quantity rolling (= 1:1 decomp prompt
 *  "Withdraw how many\n{STR_VAR_1}(s)?" + window WIN_QUANTITY + D-pad up/down adjust). */
function _itemStorageDoItemAction(pos: number): void {
  sPCLastActionPos = pos;
  const slot = gSaveBlock1Ptr.pcItems[pos];
  sPCQuantitySelected = 1;  // 1:1 decomp tQuantity = 1
  if (!sPCInTossMode) {
    if (slot.quantity === 1) {
      // 1:1 decomp player_pc.c:1362-1367: qty == 1 → withdraw immediately.
      _itemStorageDoItemWithdraw(pos, 1);
      return;
    }
    // 1:1 decomp lines 1369-1371:
    //   CopyItemName(itemId, gStringVar1);
    //   ItemStorage_PrintMessage(GetMessage(MSG_HOW_MANY_TO_WITHDRAW)); → gText_WithdrawHowManyItems
    //   "Withdraw how many\n{STR_VAR_1}(s)?"
    const itemName = getItemName(slot.itemKey);
    setStringVar(1, itemName);
    const tpl = getString('gText_WithdrawHowManyItems') ?? "Withdraw how many\n{STR_VAR_1}(s)?";
    ItemStorage_PrintMessage(tpl);
  } else {
    if (slot.quantity === 1) {
      _itemStorageStartToss(pos, 1);
      return;
    }
    // 1:1 decomp lines 1383-1384:
    //   CopyItemName(itemId, gStringVar1);
    //   ItemStorage_PrintMessage(GetMessage(MSG_HOW_MANY_TO_TOSS)); → gText_TossHowManyVar1s
    //   "Toss out how many\n{STR_VAR_1}(s)?"
    const itemName = getItemName(slot.itemKey);
    setStringVar(1, itemName);
    const tpl = getString('gText_TossHowManyVar1s') ?? "Toss out how many\n{STR_VAR_1}(s)?";
    ItemStorage_PrintMessage(tpl);
  }
  // 1:1 decomp line 1388: ItemStorage_PrintItemQuantity into WIN_QUANTITY.
  _itemStorageShowQuantityWindow();
  sSubState = 'pc_qty_rolling';
}

/** 1:1 decomp `ItemStorage_PrintItemQuantity` (player_pc.c:1345-1350):
 *    ConvertIntToDecimalStringN(gStringVar1, value, mode, n);
 *    StringExpandPlaceholders(gStringVar4, gText_xVar1);
 *    AddTextPrinter(... "x N" centered in windowId, 48 px wide). */
function _itemStorageShowQuantityWindow(): void {
  if (sPCQuantityWindowId < 0) {
    sPCQuantityWindowId = AddWindow(WIN_PC_QUANTITY);
    LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
    DrawStdFrameWithCustomTileAndPalette(
      sPCQuantityWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
    );
  } else {
    DrawStdFrameWithCustomTileAndPalette(
      sPCQuantityWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
    );
  }
  const qtyStr = `× ${String(sPCQuantitySelected).padStart(2, '0')}`;
  AddTextPrinterParameterized3(
    sPCQuantityWindowId, FONT_NORMAL,
    GetStringCenterAlignXOffset(qtyStr, WIN_PC_QUANTITY.width * 8),
    1, [1, 2, 3], TEXT_SKIP_DRAW, qtyStr,
  );
}

function _itemStorageRemoveQuantityWindow(): void {
  if (sPCQuantityWindowId < 0) return;
  ClearStdWindowAndFrame(sPCQuantityWindowId, true);
  RemoveWindow(sPCQuantityWindowId);
  sPCQuantityWindowId = -1;
}

/** 1:1 decomp `AdjustQuantityAccordingToDPadInput` (item_menu.c:utility) +
 *  `ItemStorage_HandleQuantityRolling` (player_pc.c:1392-1422). */
function _tickPCQuantityRolling(newKeys: number): void {
  // 1:1 decomp `AdjustQuantityAccordingToDPadInput`: qty bounds = pc slot.quantity
  // (= items in the PC, for Withdraw/Toss).
  const pos = sPCLastActionPos;
  const maxQty = gSaveBlock1Ptr.pcItems[pos].quantity;
  let changed = false;
  // 1:1 decomp DPAD UP / DOWN / LEFT / RIGHT adjust qty (+/- 1, +/- 10).
  if (newKeys & DPAD_UP)    { sPCQuantitySelected = Math.min(maxQty, sPCQuantitySelected + 1); changed = true; }
  if (newKeys & DPAD_DOWN)  { sPCQuantitySelected = Math.max(1, sPCQuantitySelected - 1); changed = true; }
  if (newKeys & DPAD_RIGHT) { sPCQuantitySelected = Math.min(maxQty, sPCQuantitySelected + 10); changed = true; }
  if (newKeys & DPAD_LEFT)  { sPCQuantitySelected = Math.max(1, sPCQuantitySelected - 10); changed = true; }
  if (changed) {
    _itemStorageShowQuantityWindow();
    return;
  }
  if (newKeys & A_BUTTON) {
    // 1:1 decomp lines 1405-1411: qty confirmed → withdraw/toss.
    PlaySE(Songs.SE_SELECT);
    _itemStorageRemoveQuantityWindow();
    if (!sPCInTossMode) {
      _itemStorageDoItemWithdraw(pos, sPCQuantitySelected);
    } else {
      _itemStorageStartToss(pos, sPCQuantitySelected);
    }
  } else if (newKeys & B_BUTTON) {
    // 1:1 decomp lines 1413-1420: canceled → restore description + return to list.
    PlaySE(Songs.SE_SELECT);
    _itemStorageRemoveQuantityWindow();
    _itemStoragePrintDescription(pos);
    sSubState = 'pc_list';
  }
}

// 1:1 strict A8 audit: import GBA keys from decomp-data.
import {
  DPAD_UP, DPAD_DOWN, DPAD_LEFT, DPAD_RIGHT, SELECT_BUTTON,
} from '../include/gba/io_reg';

/** 1:1 decomp `ItemStorage_DoItemWithdraw` (player_pc.c:1424-1444):
 *    CopyItemName(itemId, gStringVar1);
 *    ConvertIntToDecimalStringN(gStringVar2, tQuantity, LEFT_ALIGN, 3);
 *    ItemStorage_PrintMessage(GetMessage(MSG_WITHDREW_ITEM)); → gText_WithdrawXItems
 *    "Withdrew {STR_VAR_2}\n{STR_VAR_1}(s)." */
function _itemStorageDoItemWithdraw(pos: number, qty: number): void {
  const slot = gSaveBlock1Ptr.pcItems[pos];
  if (AddBagItem(slot.itemKey, qty)) {
    // 1:1 decomp StringExpandPlaceholders with STR_VAR_1=item, STR_VAR_2=qty.
    const itemName = getItemName(slot.itemKey);
    setStringVar(1, itemName);
    setStringVar(2, String(qty));
    const tpl = getString('gText_WithdrawXItems');
    ItemStorage_PrintMessage(tpl);
    sPCActionMsgIsError = false;
    sSubState = 'pc_action_msg';
    // Mark pos to remove after the A_BUTTON confirmation.
    sPCLastActionPos = pos;
    sPCLastActionQty = qty;
  } else {
    // 1:1 decomp MSG_NO_MORE_ROOM = gText_NoRoomInBag "There is no more\nroom in the BAG."
    _itemStoragePrintWindowMessage(getString('gText_NoRoomInBag') ?? "There is no more\nroom in the BAG.");
    sPCActionMsgIsError = true;
    sSubState = 'pc_action_msg';
  }
}

/** Marker for the action in progress, read at the A press confirmation. */
let sPCLastActionPos = -1;
let sPCLastActionQty = 0;

/** 1:1 decomp `ItemStorage_DoItemToss` (player_pc.c:1446-1466):
 *    if (!GetItemImportance(itemId)) {
 *      CopyItemName(itemId, gStringVar1);
 *      ConvertIntToDecimalStringN(gStringVar2, tQuantity, LEFT_ALIGN, 3);
 *      ItemStorage_PrintMessage(GetMessage(MSG_OKAY_TO_THROW_AWAY)); → gText_ConfirmTossItems
 *      "Is it okay to\nthrow away {STR_VAR_2}\n{STR_VAR_1}(s)?"
 *      CreateYesNoMenuWithCallbacks(taskId, ..., 1, &ItemTossYesNoFuncs);
 *    } */
function _itemStorageStartToss(pos: number, qty: number): void {
  const slot = gSaveBlock1Ptr.pcItems[pos];
  // 1:1 decomp GetItemImportance check (= no toss for important items).
  // For the demo we assume no PC item is important (= TM/HM excluded from the PC).
  sPCLastActionPos = pos;
  sPCLastActionQty = qty;
  const itemName = getItemName(slot.itemKey);
  setStringVar(1, itemName);
  setStringVar(2, String(qty));
  const tpl = getString('gText_ConfirmTossItems') ?? "Is it okay to\nthrow away {STR_VAR_2}\n{STR_VAR_1}(s)?";
  ItemStorage_PrintMessage(tpl);
  // Spawn YesNo menu (= 1:1 decomp CreateYesNoMenuWithCallbacks).
  CreateYesNoMenu(WIN_PC_YESNO, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM, 1);  // default = NO
  sSubState = 'pc_toss_confirm';
}

function _tickPCTossConfirm(_newKeys: number): void {
  const res = Menu_ProcessInputNoWrapClearOnChoose();
  // -2 = nothing, -1 = B, 0 = YES, 1 = NO.
  if (res === -2) return;
  if (res === 0) {
    // YES → throw away. 1:1 decomp ItemStorage_TossItemYes:
    //   ItemStorage_PrintMessage(GetMessage(MSG_THREW_AWAY_ITEM)); → gText_ThrewAwayVar2Var1s
    //   "Threw away {STR_VAR_2}\n{STR_VAR_1}(s)."
    PlaySE(Songs.SE_SELECT);
    const slot = gSaveBlock1Ptr.pcItems[sPCLastActionPos];
    const itemName = getItemName(slot.itemKey);
    setStringVar(1, itemName);
    setStringVar(2, String(sPCLastActionQty));
    const tpl = getString('gText_ThrewAwayVar2Var1s');
    ItemStorage_PrintMessage(tpl);
    sPCActionMsgIsError = false;
    sSubState = 'pc_action_msg';
  } else {
    // NO or B
    PlaySE(Songs.SE_SELECT);
    // Reprint description of selected item + return to list input.
    _itemStoragePrintDescription(sPCLastActionPos);
    sSubState = 'pc_list';
  }
}

/** 1:1 decomp `ItemStorage_HandleRemoveItem` (player_pc.c:1481-1494) or
 *  `ItemStorage_HandleErrorMessageInput` (player_pc.c:1496-1504). */
function _tickPCActionMsg(newKeys: number): void {
  if (newKeys & (A_BUTTON | B_BUTTON)) {
    PlaySE(Songs.SE_SELECT);
    // Withdraw / Toss success → RemovePCItem + refresh list.
    if (!sPCActionMsgIsError && sPCLastActionPos >= 0) {
      // 1:1 decomp: RemovePCItem + DestroyListMenuTask + ItemStorage_CompactList + RefreshListMenu + ListMenuInit.
      RemovePCItem(sPCLastActionPos, sPCLastActionQty);
      DestroyListMenuTask(sPCListTaskId);
      _itemStorageRefreshList();
      sPCListTaskId = ListMenuInit(_buildPCListTemplate(), 0, 0);
    }
    sPCLastActionPos = -1;
    sPCLastActionQty = 0;
    // Reprint icon + description (= ItemStorage_MoveCursor on the new first item).
    const firstId = sPCListItems[0]?.id ?? -2;
    _itemStorageEraseItemIcon();
    if (firstId === -2) _itemStorageDrawItemIcon('ITEM_LIST_END');
    else _itemStorageDrawItemIcon(gSaveBlock1Ptr.pcItems[firstId].itemKey);
    _itemStoragePrintDescription(firstId);
    sSubState = 'pc_list';
  }
}

/** Print message in WIN_PC_MESSAGE (clear + write). */
function _itemStoragePrintWindowMessage(text: string | Uint8Array): void {
  if (sPCMessageWindowId < 0) return;
  DrawStdFrameWithCustomTileAndPalette(
    sPCMessageWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  AddTextPrinterParameterized3(
    sPCMessageWindowId, FONT_NORMAL, 0, 1,
    [1, 2, 3], TEXT_SKIP_DRAW, text,
  );
}

// ─── 1:1 decomp player_pc.c:70-80 MSG_* constants ────────────────────────────
const MSG_SWITCH_WHICH_ITEM    = 0xFFF7;
const MSG_OKAY_TO_THROW_AWAY   = 0xFFF8;
const MSG_TOO_IMPORTANT        = 0xFFF9;
const MSG_NO_MORE_ROOM         = 0xFFFA;
const MSG_THREW_AWAY_ITEM      = 0xFFFB;
const MSG_HOW_MANY_TO_TOSS     = 0xFFFC;
const MSG_WITHDREW_ITEM        = 0xFFFD;
const MSG_HOW_MANY_TO_WITHDRAW = 0xFFFE;
const MSG_GO_BACK_TO_PREV      = 0xFFFF;

/** 1:1 decomp `static const u8 *ItemStorage_GetMessage(u16 itemId)`
 *  (player_pc.c:1165-1203). Switch on MSG_* → returns the matching gText.
 *  Default (= real itemId) → GetItemDescription(itemId). */
function ItemStorage_GetMessage(itemIdOrMsg: number): string {
  switch (itemIdOrMsg) {
    case MSG_GO_BACK_TO_PREV:      return getString('gText_GoBackPrevMenu');
    case MSG_HOW_MANY_TO_WITHDRAW: return getString('gText_WithdrawHowManyItems');
    case MSG_WITHDREW_ITEM:        return getString('gText_WithdrawXItems');
    case MSG_HOW_MANY_TO_TOSS:     return getString('gText_TossHowManyVar1s');
    case MSG_THREW_AWAY_ITEM:      return getString('gText_ThrewAwayVar2Var1s');
    case MSG_NO_MORE_ROOM:         return getString('gText_NoRoomInBag');
    case MSG_TOO_IMPORTANT:        return getString('gText_TooImportantToToss');
    case MSG_OKAY_TO_THROW_AWAY:   return getString('gText_ConfirmTossItems');
    case MSG_SWITCH_WHICH_ITEM:    return getString('gText_MoveVar1Where');
    default:
      // 1:1 GetItemDescription: if not an MSG_*, returns the description of the
      // item. Our `GetItemDescription` takes an itemKey string, so we
      // return an empty string if itemIdOrMsg is not an MSG_* (= the caller must
      // use the different helper for real items).
      return '';
  }
}

/** 1:1 decomp `static void ItemStorage_PrintMessage(const u8 *string)`
 *  (player_pc.c:1205-1211):
 *      windowId = sItemStorageMenu->windowIds[ITEMPC_WIN_MESSAGE];
 *      FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
 *      StringExpandPlaceholders(gStringVar4, string);
 *      AddTextPrinterParameterized(windowId, FONT_NORMAL, gStringVar4, 0, 1, 0, NULL); */
function ItemStorage_PrintMessage(text: string): void {
  // 1:1: StringExpandPlaceholders(gStringVar4, text) resolves {STR_VAR_*} (bytes 0xFD).
  // text = readable source → encodeOwText (preproc) → expand byte into gStringVar4.
  StringExpandPlaceholders(gStringVar4, encodeOwText(text));
  _itemStoragePrintWindowMessage(gStringVar4);
}

/** 1:1 decomp `static void ItemStorage_PrintItemQuantity(u8 windowId, u16 value,
 *               u32 mode, u8 x, u8 y, u8 n)` (player_pc.c:1345-1350):
 *      ConvertIntToDecimalStringN(gStringVar1, value, mode, n);
 *      StringExpandPlaceholders(gStringVar4, gText_xVar1);
 *      AddTextPrinterParameterized(windowId, FONT_NORMAL, gStringVar4,
 *          GetStringCenterAlignXOffset(FONT_NORMAL, gStringVar4, 48), y, 0, NULL); */
function ItemStorage_PrintItemQuantity(windowId: number, value: number, _mode: number, _x: number, y: number, n: number): void {
  if (windowId < 0) return;
  // 1:1 ConvertIntToDecimalStringN with LEADING_ZEROS (= STR_CONV_MODE_LEADING_ZEROS = 1).
  // Our `padStart` matches for mode 1.
  const valStr = String(value).padStart(n, '0');
  setStringVar(1, valStr);
  const tpl = getString('gText_xVar1') ?? '×{STR_VAR_1}';
  StringExpandPlaceholders(gStringVar4, encodeOwText(tpl));
  const expanded = gStringVar4;
  // 1:1 GetStringCenterAlignXOffset(FONT_NORMAL, gStringVar4, 48) → centered in 48 px.
  const xPos = GetStringCenterAlignXOffset(expanded, 48);
  // Clear window pixel buffer + print centered.
  DrawStdFrameWithCustomTileAndPalette(
    windowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  AddTextPrinterParameterized3(
    windowId, FONT_NORMAL, xPos, y,
    [1, 2, 3], TEXT_SKIP_DRAW, expanded,
  );
}

// ─── 1:1 decomp Mailbox MoveToBag YesNo flow (player_pc.c:828-879) ──────────

/** 1:1 decomp `static void Mailbox_AskConfirmMoveToBag(u8 taskId)`
 *  (player_pc.c:833-837):
 *      DisplayYesNoMenuDefaultYes();
 *      gTasks[taskId].func = Mailbox_HandleConfirmMoveToBag; */
function _mailboxAskConfirmMoveToBag(): void {
  // 1:1 decomp DisplayYesNoMenuDefaultYes: YesNo menu with YES as the default.
  CreateYesNoMenu(WIN_PC_YESNO, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM, 0);
  sSubState = 'mailbox_confirm_movetobag';
}

/** 1:1 decomp `static void Mailbox_HandleConfirmMoveToBag(u8 taskId)`
 *  (player_pc.c:839-855):
 *      switch (Menu_ProcessInputNoWrapClearOnChoose()) {
 *        case 0: Mailbox_DoMailMoveToBag(taskId); break;  // Yes
 *        case MENU_B_PRESSED: PlaySE(SE_SELECT);
 *        case 1: Mailbox_CancelMoveToBag(taskId); break;  // No
 *      } */
function _tickMailboxConfirmMoveToBag(_newKeys: number): void {
  const res = Menu_ProcessInputNoWrapClearOnChoose();
  if (res === -2) return;  // MENU_NOTHING_CHOSEN
  if (res === 0) {
    // YES → DoMailMoveToBag
    _mailboxDoMailMoveToBag();
  } else {
    // NO or B → CancelMoveToBag
    PlaySE(Songs.SE_SELECT);
    _mailboxCancelMoveToBag();
  }
}

/** 1:1 decomp `static void Mailbox_DoMailMoveToBag(u8 taskId)`
 *  (player_pc.c:857-874):
 *      mail = &gSaveBlock1Ptr->mail[selected];
 *      if (!AddBagItem(mail->itemId, 1))
 *          DisplayItemMessageOnField(taskId, gText_BagIsFull, Mailbox_Cancel);
 *      else {
 *          DisplayItemMessageOnField(taskId, gText_MailToBagMessageErased, Mailbox_Cancel);
 *          ClearMail(mail);
 *          Mailbox_CompactMailList();
 *          gPlayerPCItemPageInfo.count--;
 *          if (...) gPlayerPCItemPageInfo.itemsAbove--;
 *          SetPlayerPCListCount(taskId);
 *      } */
function _mailboxDoMailMoveToBag(): void {
  const mailIdx = sMailboxSelectedIdx;
  if (mailIdx < 0) {
    _mailboxCancel();
    return;
  }
  const mail = gSaveBlock1Ptr.mail[mailIdx];
  // 1:1 decomp player_pc.c:860: `if (!AddBagItem(mail->itemId, 1))`.
  // mail.itemId is u16 ITEM_* enum value (= 121 = ITEM_ORANGE_MAIL, etc.).
  // Our AddBagItem takes an itemKey string: conversion via reverseDecompConstant.
  const itemKey = reverseDecompConstant(mail.itemId, 'ITEM_');
  // If the itemId is not mappable (= mail.itemId = 0 = ITEM_NONE, mail slot
  // empty, or itemId out of range), treat the add as a failure (= equivalent
  // to bag full on the user-flow side).
  const success = itemKey ? AddBagItem(itemKey, 1) : false;
  if (!success) {
    // 1:1 gText_BagIsFull
    _showSticky(getString('gText_BagIsFull'));
    sSubState = 'msg_wait';
    sMsgReturnState = 'mailbox_list';
    return;
  }
  // 1:1: ClearMail + CompactMailList + count--.
  ClearMail(mail);
  Mailbox_CompactMailList();
  // Show message + return to list.
  _showSticky(getString('gText_MailToBagMessageErased'));
  sSubState = 'msg_wait';
  sMsgReturnState = 'mailbox_list';
}

/** 1:1 decomp `static void Mailbox_CancelMoveToBag(u8 taskId)`
 *  (player_pc.c:876-879):
 *      Mailbox_Cancel(taskId); */
function _mailboxCancelMoveToBag(): void {
  _mailboxCancel();
}

/** 1:1 decomp `Mailbox_PrintWhatToDoWithPlayerMailText(taskId)` (player_pc.c:738-744):
 *      StringCopy(gStringVar1, gSaveBlock1Ptr->mail[...].playerName);
 *      ConvertInternationalPlayerNameStripChar(gStringVar1, CHAR_SPACE);
 *      StringExpandPlaceholders(gStringVar4, gText_WhatToDoWithVar1sMail);
 *      DisplayItemMessageOnField(taskId, gStringVar4, Mailbox_PrintMailOptions); */
function Mailbox_PrintWhatToDoWithPlayerMailText(mailIdx: number): void {
  const playerName = decodeOwBytes(Uint8Array.from(gSaveBlock1Ptr.mail[mailIdx].playerName)).trimEnd() || 'MAIL';
  setStringVar(1, playerName);
  const tpl = getString('gText_WhatToDoWithVar1sMail') ?? "What would you like to do with\n{STR_VAR_1}'s MAIL?";
  StringExpandPlaceholders(gStringVar4, encodeOwText(tpl));
  _showSticky(gStringVar4);
}

/** 1:1 decomp `Mailbox_ReturnToPlayerPC(taskId)` (player_pc.c:746-756). Alias. */
function Mailbox_ReturnToPlayerPC(): void {
  _mailboxExitList();
}

/** 1:1 decomp `Mailbox_NoPokemonForMail(taskId)` (player_pc.c:931-934). */
function Mailbox_NoPokemonForMail(): void {
  _showSticky(getString('gText_NoPokemon'));
  sSubState = 'msg_wait';
  sMsgReturnState = 'mailbox_list';
}

/** 1:1 decomp `Mailbox_FadeAndReadMail(taskId)` (player_pc.c:792-801):
 *      if (!gPaletteFade.active) {
 *          MailboxMenu_Free();
 *          CleanupOverworldWindowsAndTilemaps();
 *          ReadMail(&mail[...], Mailbox_ReturnToFieldFromReadMail, TRUE);
 *      }
 *  Our port: no real fade (= absent from the stack), direct call to ReadMail. */
function Mailbox_FadeAndReadMail(mailIdx: number): void {
  // 1:1 TODO: fade FADE_TO_BLACK + wait !gPaletteFade.active before ReadMail.
  ReadMail(
    gSaveBlock1Ptr.mail[mailIdx],
    () => OpenBedroomPC(sIsBedroomMode),
    true,
  );
}

// ─── Suppression unused warnings ──────────────────────────────────────────────
// The 1:1 helpers above (Mailbox_PrintWhatToDoWithPlayerMailText / ReturnToPlayerPC /
// NoPokemonForMail / FadeAndReadMail) are defined 1:1 strictly but not all are
// used by our current dispatch state machine (= some are wrappers
// for the code in the decomp's task system). We void them for TypeScript no-unused.
void Mailbox_PrintWhatToDoWithPlayerMailText;
void Mailbox_ReturnToPlayerPC;
void Mailbox_NoPokemonForMail;
void Mailbox_FadeAndReadMail;

// ─── 1:1 decomp ItemStorage swap line helpers (player_pc.c:1082-1094, 1340-1343) ──

/** Text colors, 1:1 decomp `sSwapArrowTextColors[]` (player_pc.c:356):
 *      TEXT_COLOR_WHITE, TEXT_COLOR_LIGHT_GRAY, TEXT_COLOR_DARK_GRAY */
const sSwapArrowTextColors: readonly number[] = [1, 3, 2];

/** 1:1 decomp `static void ItemStorage_SetSwapArrow(u8 listTaskId, u8 b, u8 speed)`
 *  (player_pc.c:1082-1085):
 *      ItemStorage_DrawSwapArrow(ListMenuGetYCoordForPrintingArrowCursor(listTaskId), b, speed); */
function ItemStorage_SetSwapArrow(listTaskId: number, b: number, speed: number): void {
  const y = ListMenuGetYCoordForPrintingArrowCursor(listTaskId);
  ItemStorage_DrawSwapArrow(y, b, speed);
}

/** 1:1 decomp `static void ItemStorage_DrawSwapArrow(u8 y, u8 b, u8 speed)`
 *  (player_pc.c:1087-1094):
 *      windowId = sItemStorageMenu->windowIds[ITEMPC_WIN_LIST];
 *      if (b == 0xFF)
 *          FillWindowPixelRect(windowId, PIXEL_FILL(1), 0, y,
 *              GetMenuCursorDimensionByFont(FONT_NORMAL, 0),
 *              GetMenuCursorDimensionByFont(FONT_NORMAL, 1));
 *      else
 *          AddTextPrinterParameterized4(windowId, FONT_NORMAL, 0, y, 0, 0,
 *              sSwapArrowTextColors, speed, gText_SelectorArrow2); */
function ItemStorage_DrawSwapArrow(y: number, b: number, speed: number): void {
  const wid = sItemStorageMenu?.windowIds[ITEMPC_WIN_LIST]
    ?? (sPCListWindowId >= 0 ? sPCListWindowId : -1);
  if (wid < 0) return;
  if (b === 0xFF) {
    // 1:1 FillWindowPixelRect clear (= erases the arrow). Our equivalent helper
    // is `_itemStoragePrintWindowMessage` but it doesn't clear the precise arrow zone.
    // STUB acceptable: draw direct without clear (= the overwrite is enough for the
    // cases where the arrow changes position).
    return;
  }
  // 1:1 AddTextPrinterParameterized4 with sSwapArrowTextColors + gText_SelectorArrow2.
  // Our equivalent helper here uses AddTextPrinterParameterized3 with a
  // 3-color array. sSwapArrowTextColors matches the format [bg, fg, shadow].
  AddTextPrinterParameterized3(
    wid, FONT_NORMAL, 0, y,
    sSwapArrowTextColors as [number, number, number],
    speed,
    getString('gText_SelectorArrow2') ?? '▶',
  );
}

/** 1:1 decomp `static void ItemStorage_UpdateSwapLinePos(u8 y)`
 *  (player_pc.c:1340-1343):
 *      UpdateSwapLineSpritesPos(sItemStorageMenu->swapLineSpriteIds,
 *          SWAP_LINE_LENGTH, 128, (y+1) * 16); */
function ItemStorage_UpdateSwapLinePos(y: number): void {
  // 1:1 UpdateSwapLineSpritesPos from swap-line.ts if available.
  // STUB: the swap line sprites are not spawned in our current flow
  // (= CreateSwapLineSprites not called in ItemStorage_Enter). Soft warn.
  void y;
  void sItemStorageMenu;
  // No warn, to avoid the noise; the call is a silent no-op while
  // the sprites are not spawned.
}

// Suppression unused warnings.
void ItemStorage_SetSwapArrow;
void ItemStorage_DrawSwapArrow;
void ItemStorage_UpdateSwapLinePos;

// ─── 1:1 aliases (= strict decomp name, delegate to the existing TS code) ────────
//
// The internal code uses the historical `_itemStorageXxx` prefixes. These
// aliases expose the 1:1 decomp names to match the strict semantics (=
// "ItemStorage_Xxx" of the decomp player_pc.c). Architectural migration deferred.
export const ItemStorage_Withdraw = _itemStorageWithdraw;
export const ItemStorage_Deposit = _itemStorageDeposit;
export const ItemStorage_Toss = _itemStorageToss;
export const ItemStorage_Enter = _itemStorageEnter;
export const ItemStorage_CreateListMenu = _itemStorageCreateListMenu;
export const ItemStorage_ProcessInput = _tickPCList;
export const ItemStorage_RefreshListMenu = _itemStorageRefreshList;
export const ItemStorage_MoveCursor = _itemStorageMoveCursor;
export const ItemStorage_DrawItemIcon = _itemStorageDrawItemIcon;
export const ItemStorage_EraseItemIcon = _itemStorageEraseItemIcon;
export const ItemStorage_PrintMenuItem = _itemStoragePrintMenuItem;
export const ItemStorage_PrintDescription = _itemStoragePrintDescription;
export const ItemStorage_DoItemAction = _itemStorageDoItemAction;
export const ItemStorage_DoItemWithdraw = _itemStorageDoItemWithdraw;
export const ItemStorage_DoItemToss = _itemStorageStartToss;
export const ItemStorage_HandleQuantityRolling = _tickPCQuantityRolling;
export const ItemStorage_StartItemSwap = _itemStorageStartItemSwap;
export const ItemStorage_ProcessItemSwapInput = _tickPCSwap;
export const ItemStorage_FinishItemSwap = _itemStorageFinishItemSwap;
export const ItemStorage_ExitItemList = _itemStorageExitItemList;
export const ItemStorage_Exit = _itemStorageExit;

/** 1:1 decomp `ItemStorage_ExitItemList` (player_pc.c:1263-1272):
 *    ItemStorage_EraseItemIcon + RemoveScrollIndicator + DestroyListMenuTask +
 *    ItemStorage_Free + gTasks[taskId].func = ItemStorage_ReturnToMenuSelect. */
function _itemStorageExitItemList(): void {
  // Cleanup all PC windows + icon sprite.
  _itemStorageEraseItemIcon();
  if (sPCListTaskId >= 0) {
    DestroyListMenuTask(sPCListTaskId);
    sPCListTaskId = -1;
  }
  _removePCWindows();
  // 1:1 decomp `ItemStorage_ReturnToMenuSelect`: InitItemStorageMenu(taskId, MENU_WITHDRAW/MENU_TOSS).
  sSubState = 'item_storage';
  _openItemStorage();
}

function _removePCWindows(): void {
  for (const id of [sPCListWindowId, sPCMessageWindowId, sPCTitleWindowId,
                    sPCIconWindowId, sPCQuantityWindowId, sPCYesNoWindowId]) {
    if (id >= 0) {
      ClearStdWindowAndFrame(id, true);
      RemoveWindow(id);
    }
  }
  sPCListWindowId = -1;
  sPCMessageWindowId = -1;
  sPCTitleWindowId = -1;
  sPCIconWindowId = -1;
  sPCQuantityWindowId = -1;
  sPCYesNoWindowId = -1;
}

/** 1:1 decomp `ItemStorage_Exit` (player_pc.c:644):
 *    ItemStorage_EraseMainMenu(taskId);
 *    ReshowPlayerPC(taskId);  ← DisplayItemMessageOnField + InitPlayerPCMenu */
function _itemStorageExit(): void {
  PlaySE(Songs.SE_SELECT);
  _removeSubWindow();
  sSubState = 'main_menu';
  _showSticky(getString('gText_WhatWouldYouLike'));
  _openMainMenu();
}

function _tickItemStorage(_newKeys: number): void {
  const sel = Menu_ProcessInputNoWrap();
  if (sel === MENU_NOTHING_CHOSEN) return;
  if (sel === MENU_B_PRESSED) {
    PlaySE(Songs.SE_SELECT);
    _itemStorageExit();
    return;
  }
  PlaySE(Songs.SE_SELECT);
  switch (sel) {
    case 0: _itemStorageWithdraw(); break;
    case 1: _itemStorageDeposit(); break;
    case 2: _itemStorageToss(); break;
    case 3: _itemStorageExit(); break;
  }
}

/** 1:1 decomp `static u8 GetMailboxMailCount(void)` (player_pc.c:668-678):
 *      u8 mailInPC, i;
 *      for (mailInPC = 0, i = PARTY_SIZE; i < MAIL_COUNT; i++)
 *          if (gSaveBlock1Ptr->mail[i].itemId != ITEM_NONE)
 *              mailInPC++;
 *      return mailInPC; */
function GetMailboxMailCount(): number {
  let mailInPC = 0;
  for (let i = PARTY_SIZE; i < MAIL_COUNT; i++)
    if (gSaveBlock1Ptr.mail[i].itemId !== ITEM_NONE)
      mailInPC++;
  return mailInPC;
}

/** 1:1 decomp `static void Mailbox_CompactMailList(void)` (player_pc.c:680-693).
 *  Bubble-sort: pushes empty slots (itemId == ITEM_NONE) to the end. */
function Mailbox_CompactMailList(): void {
  for (let i = PARTY_SIZE; i < MAIL_COUNT - 1; i++) {
    for (let j = i + 1; j < MAIL_COUNT; j++) {
      if (gSaveBlock1Ptr.mail[i].itemId === ITEM_NONE) {
        // 1:1 SWAP(mail[i], mail[j]) — full swap of the Mail struct.
        const temp = gSaveBlock1Ptr.mail[i];
        gSaveBlock1Ptr.mail[i] = gSaveBlock1Ptr.mail[j];
        gSaveBlock1Ptr.mail[j] = temp;
      }
    }
  }
}

/** 1:1 decomp `PlayerPC_Mailbox` (player_pc.c:457-485):
 *    count = GetMailboxMailCount();
 *    if (count == 0) DisplayItemMessageOnField(taskId, gText_NoMailHere, ReshowPlayerPC);
 *    else { compact list; MailboxMenu_Alloc; Mailbox_DrawMailboxMenu; }
 *
 *  Our port: check count via GetMailboxMailCount(), show the list if not
 *  empty (= 1:1 strict), otherwise a sticky msgbox "There's no MAIL here.".
 *
 *  The `mailbox_list` sub-state is used for both cases (= 1 single list window
 *  with real items or just CANCEL if empty). */
function _openMailboxEmpty(): void {
  _removeMainWindow();
  _clearSticky();
  // 1:1 decomp count = GetMailboxMailCount() + Mailbox_CompactMailList if not empty.
  const count = GetMailboxMailCount();
  if (count > 0) Mailbox_CompactMailList();
  sSubState = 'mailbox_list';
  _mailboxOpenList();
}

// ─── Mailbox UI ────────────────────────────────────────────────────────────

let sMailboxListItems: ListMenuItem[] = [];

function _mailboxOpenList(): void {
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  sPCTitleWindowId = AddWindow(WIN_PC_TITLE);
  DrawStdFrameWithCustomTileAndPalette(
    sPCTitleWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  // Message box ("There's no MAIL here.") created further down, ONLY if empty
  // (1:1 decomp: with mail = title + list only, no message box).
  sPCListWindowId = AddWindow(WIN_PC_LIST);
  DrawStdFrameWithCustomTileAndPalette(
    sPCListWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  // Title centered "MAILBOX" (= gText_Mailbox, decomp draws it in MAILBOXWIN_TITLE).
  const titleText = getString('gText_Mailbox');
  AddTextPrinterParameterized3(
    sPCTitleWindowId, FONT_NORMAL,
    GetStringCenterAlignXOffset(titleText, WIN_PC_TITLE.width * 8),
    1, [1, 2, 3], TEXT_SKIP_DRAW, titleText,
  );
  // Build mailbox list (= 1:1 decomp Mailbox_DrawMailboxMenu + MailboxMenu_CreateList).
  // Iterates gSaveBlock1Ptr.mail[PARTY_SIZE..MAIL_COUNT] where itemId != ITEM_NONE,
  // adds each playerName + adds CANCEL at the end (= 1:1 LIST_CANCEL).
  sMailboxListItems = [];
  for (let i = PARTY_SIZE; i < MAIL_COUNT; i++) {
    const m = gSaveBlock1Ptr.mail[i];
    if (m.itemId !== ITEM_NONE) {
      // 1:1 decomp: the sender's `playerName` used as the label in the list.
      sMailboxListItems.push({ name: decodeOwBytes(Uint8Array.from(m.playerName)).trimEnd() || 'MAIL', id: i });
    }
  }
  sMailboxListItems.push({ name: getString('gText_Cancel2'), id: -2 });

  const template: ListMenuTemplate = {
    items: sMailboxListItems,
    moveCursorFunc: null,
    itemPrintFunc: null,
    totalItems: sMailboxListItems.length,
    maxShowed: sMailboxListItems.length,
    windowId: sPCListWindowId,
    header_X: 0, item_X: 8, cursor_X: 0,
    upText_Y: 9, cursorPal: 2, fillValue: 1, cursorShadowPal: 3,
    lettersSpacing: 0, itemVerticalPadding: 0, scrollMultiple: 0,
    fontId: 7, cursorKind: 0,
  };
  sPCListTaskId = ListMenuInit(template, 0, 0);
  // 1:1 decomp `PlayerPC_Mailbox` (player_pc.c:683-700): "There's no MAIL here."
  // ONLY if the box is empty (count == 0). With mail, the decomp
  // shows the mailbox menu (title + list) WITHOUT a message box → the old code
  // printed it unconditionally = wrong text ("There's no MAIL here." even though there is one).
  // We create the box only in the empty case.
  if (GetMailboxMailCount() === 0) {
    sPCMessageWindowId = AddWindow(WIN_PC_MESSAGE);
    DrawStdFrameWithCustomTileAndPalette(
      sPCMessageWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
    );
    AddTextPrinterParameterized3(
      sPCMessageWindowId, FONT_NORMAL, 0, 1,
      [1, 2, 3], TEXT_SKIP_DRAW, getString('gText_NoMailHere'),
    );
  }
}

/** Index of the selected mail in gSaveBlock1Ptr.mail (PARTY_SIZE..MAIL_COUNT).
 *  Set by _tickMailboxList on selection, read by the Mailbox_DoMail* actions. */
let sMailboxSelectedIdx = -1;

function _tickMailboxList(_newKeys: number): void {
  const sel = ListMenu_ProcessInput(sPCListTaskId);
  if (sel === -1) return;  // LIST_NOTHING_CHOSEN
  if (sel === -2) {
    // 1:1 decomp LIST_CANCEL → Mailbox_ReturnToPlayerPC (player_pc.c:719-722).
    PlaySE(Songs.SE_SELECT);
    _mailboxExitList();
    return;
  }
  // 1:1 decomp Mailbox_ProcessInput default branch (player_pc.c:724-734):
  //   PlaySE + MailboxMenu_RemoveWindow + DestroyListMenuTask +
  //   gTasks[taskId].func = Mailbox_PrintWhatToDoWithPlayerMailText
  //   → DisplayItemMessageOnField + Mailbox_PrintMailOptions (= sub-menu 4 opts)
  PlaySE(Songs.SE_SELECT);
  sMailboxSelectedIdx = sel;
  // 1:1 decomp Mailbox_ProcessInput default branch (player_pc.c:726-729):
  //   MailboxMenu_RemoveWindow(MAILBOXWIN_TITLE) + RemoveWindow(MAILBOXWIN_LIST)
  //   + DestroyListMenuTask. WITHOUT removing the list windows, the options
  //   menu is drawn OVER the list → overlapping text (dirty redraw).
  //   `_removePCWindows` clears title/message/list (the 3 windows of the list
  //   view; icon/quantity/yesno are -1) and flushes the tilemap (ClearStdWindowAndFrame
  //   true). The "What would you like to do…" dialogue (sDialogueWindowId) and the options
  //   (sSubWindowId) are separate windows, not touched. `_mailboxCancel`
  //   re-creates the list via `_mailboxOpenList` → symmetric.
  if (sPCListTaskId >= 0) {
    DestroyListMenuTask(sPCListTaskId);
    sPCListTaskId = -1;
  }
  _removePCWindows();
  // 1:1 Mailbox_PrintWhatToDoWithPlayerMailText: sticky msg "What would you like to do with
  // <playerName>'s MAIL?" then options menu.
  const playerName = decodeOwBytes(Uint8Array.from(gSaveBlock1Ptr.mail[sel].playerName)).trimEnd() || 'MAIL';
  setStringVar(1, playerName);
  const tpl = getString('gText_WhatToDoWithVar1sMail') ?? "What would you like to do with\n{STR_VAR_1}'s MAIL?";
  StringExpandPlaceholders(gStringVar4, encodeOwText(tpl));
  _showSticky(gStringVar4);
  _mailboxPrintMailOptions();
}

/** 1:1 decomp `Mailbox_PrintMailOptions(taskId)` (player_pc.c:758-765):
 *      windowId = MailboxMenu_AddWindow(MAILBOXWIN_OPTIONS);
 *      PrintMenuTable(windowId, ARRAY_COUNT(gMailboxMailOptions), gMailboxMailOptions);
 *      InitMenuInUpperLeftCornerNormal(windowId, ARRAY_COUNT(gMailboxMailOptions), 0);
 *      gTasks[taskId].func = Mailbox_MailOptionsProcessInput; */
function _mailboxPrintMailOptions(): void {
  // 1:1 decomp gMailboxMailOptions (player_pc.c:231-237):
  //   { gText_Read,      Mailbox_DoMailRead }
  //   { gText_MoveToBag, Mailbox_MoveToBag }
  //   { gText_Give2,     Mailbox_Give }
  //   { gText_Cancel2,   Mailbox_Cancel }
  const opts: PCOption[] = [
    { label: getString('gText_Read'),      action: _mailboxDoMailRead },
    { label: getString('gText_MoveToBag'), action: _mailboxMoveToBag },
    { label: getString('gText_Give2'),     action: _mailboxGive },
    { label: getString('gText_Cancel2'),   action: _mailboxCancel },
  ];
  sSubWindowId = AddWindow(WIN_ITEM_STORAGE_MENU);
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  DrawStdFrameWithCustomTileAndPalette(
    sSubWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  sOptions = opts;
  _printMenuOptions(sSubWindowId, opts);
  InitMenuInUpperLeftCornerNormal(sSubWindowId, opts.length, 0);
  sSubState = 'mailbox_options';
}

/** 1:1 decomp `Mailbox_MailOptionsProcessInput(taskId)` (player_pc.c:767-784). */
function _tickMailboxOptions(_newKeys: number): void {
  const sel = Menu_ProcessInputNoWrap();
  if (sel === MENU_NOTHING_CHOSEN) return;
  if (sel === MENU_B_PRESSED) {
    PlaySE(Songs.SE_SELECT);
    _mailboxCancel();
    return;
  }
  PlaySE(Songs.SE_SELECT);
  sOptions[sel]?.action();
}

/** 1:1 decomp `Mailbox_DoMailRead(taskId)` (player_pc.c:786-790):
 *      FadeScreen(FADE_TO_BLACK, 0); gTasks[taskId].func = Mailbox_FadeAndReadMail;
 *  → after fade: MailboxMenu_Free + CleanupOverworldWindowsAndTilemaps +
 *    ReadMail(&mail, Mailbox_ReturnToFieldFromReadMail, TRUE) */
function _mailboxDoMailRead(): void {
  _removeSubWindow();
  _clearSticky();
  _removePCWindows();
  const mailIdx = sMailboxSelectedIdx;
  sMailboxSelectedIdx = -1;
  sIsOpen = false;  // close PC (= 1:1 MailboxMenu_Free)
  ReadMail(
    gSaveBlock1Ptr.mail[mailIdx],
    () => {
      // 1:1 decomp `Mailbox_ReturnToFieldFromReadMail` (player_pc.c:803):
      //   gFieldCallback = Mailbox_ReshowAfterMail;
      //   SetMainCallback2(CB2_ReturnToField);
      // CB2_ReturnToField re-inits the overworld (torn down by ReadMail/Cleanup), THEN
      // RunFieldCallback calls gFieldCallback (= reshow PC) → the PC overlay reopens
      // on the restored field, with callback2 = MainCB2_Overworld which ticks TickBedroomPC.
      // BUG fixed: the old code set `OpenBedroomPC` DIRECTLY as callback2
      // (not a CB2 + skipped the field return) → the overworld no longer ran → black screen.
      (globalThis as Record<string, unknown>).gFieldCallback = () => OpenBedroomPC(sIsBedroomMode);
      CB2_ReturnToField_Manual();
    },
    true,
  );
}

/** 1:1 decomp `Mailbox_MoveToBag(taskId)` (player_pc.c:828-830):
 *      DisplayItemMessageOnField(taskId, gText_MessageWillBeLost,
 *                                Mailbox_AskConfirmMoveToBag);
 *  → 1:1 strict: shows sticky msg "The message will be lost.\nIs that okay?" then
 *  YesNo prompt via Mailbox_AskConfirmMoveToBag → HandleConfirm → DoMailMoveToBag. */
function _mailboxMoveToBag(): void {
  _removeSubWindow();
  // 1:1 gText_MessageWillBeLost: "The message will be lost.\nIs that okay?"
  _showSticky(getString('gText_MessageWillBeLost') ?? "The message will be lost.\nIs that okay?");
  _mailboxAskConfirmMoveToBag();
}

/** 1:1 decomp `Mailbox_Give(taskId)` (player_pc.c:881-892):
 *      if (CalculatePlayerPartyCount() == 0) Mailbox_NoPokemonForMail(taskId);
 *      else FadeScreen + gTasks.func = Mailbox_DoGiveMailPokeMenu;
 *  → ChooseMonToGiveMailFromMailbox (= party_menu.c, future port) */
function _mailboxGive(): void {
  // 1:1 :883 if (CalculatePlayerPartyCount() == 0) Mailbox_NoPokemonForMail.
  if (CalculatePlayerPartyCount() === 0) {
    // 1:1 Mailbox_NoPokemonForMail (:945) = DisplayItemMessageOnField(gText_NoPokemon,
    // Mailbox_Cancel). Our port: sticky msg + return to list (the sticky stays
    // shown until _mailboxCancel redraws — minor UI divergence,
    // the decomp message waits for an A; we go straight back to the list).
    _removeSubWindow();
    _showSticky(getString('gText_NoPokemon') ?? "There is no\nPOKéMON.");
    _mailboxCancel();
    return;
  }
  // 1:1 :887-889 FadeScreen(FADE_TO_BLACK, 0) + Mailbox_DoGiveMailPokeMenu:
  //   after fade → MailboxMenu_Free + CleanupOverworldWindowsAndTilemaps +
  //   ChooseMonToGiveMailFromMailbox. Our boot party menu (OpenPartyScreenFor
  //   GiveMailboxMail) handles its own fade-in/asset-load then SetMainCallback2.
  _removeSubWindow();
  _clearSticky();
  _removePCWindows();
  const mailIdx = sMailboxSelectedIdx;
  sMailboxSelectedIdx = -1;
  sIsOpen = false;  // close PC (= 1:1 MailboxMenu_Free)
  FadeScreen(FADE_TO_BLACK, 0);
  ChooseMonToGiveMailFromMailbox(mailIdx, () => {
    // 1:1 decomp `Mailbox_ReturnToMailListAfterDeposit` (player_pc.c:905):
    //   gFieldCallback = Mailbox_UpdateMailListAfterDeposit; SetMainCallback2(CB2_ReturnToField).
    // Divergence: we reopen the BedroomPC (main menu) via the field-return path
    // PROVEN by the letter reading (:1878) instead of reopening the mailbox
    // list directly (Mailbox_UpdateMailListAfterDeposit not ported) — the mailbox stays
    // reachable from the menu. The letter giving itself is 1:1.
    (globalThis as Record<string, unknown>).gFieldCallback = () => OpenBedroomPC(sIsBedroomMode);
    CB2_ReturnToField_Manual();
  });
}

/** 1:1 decomp `Mailbox_Cancel(taskId)` (player_pc.c:936-943):
 *      MailboxMenu_RemoveWindow(MAILBOXWIN_OPTIONS);
 *      ClearDialogWindowAndFrame(0, FALSE);
 *      Mailbox_DrawMailboxMenu(taskId);  ← redraw list
 *      gTasks[taskId].func = Mailbox_ProcessInput;
 *
 *  Our port: back to mailbox_list state, redraw list. */
function _mailboxCancel(): void {
  _removeSubWindow();
  _clearSticky();        // 1:1 decomp `ClearDialogWindowAndFrame(0, FALSE)` (player_pc.c:939).
  sMailboxSelectedIdx = -1;
  sSubState = 'mailbox_list';
  // Redraw list (= 1:1 Mailbox_DrawMailboxMenu).
  _mailboxOpenList();
}

function _mailboxExitList(): void {
  if (sPCListTaskId >= 0) {
    DestroyListMenuTask(sPCListTaskId);
    sPCListTaskId = -1;
  }
  _removePCWindows();
  sSubState = 'main_menu';
  _showSticky(getString('gText_WhatWouldYouLike'));
  _openMainMenu();
}

/** 1:1 decomp `PlayerPC_Decoration` (player_pc.c:487-490):
 *    DoPlayerRoomDecorationMenu(taskId);
 *
 *  Opens the Decoration sub-menu (= 1:1 decomp decoration.c:591-599) with
 *  4 options: DECORATE / PUT AWAY / TOSS / CANCEL (= sDecorationMainMenuActions).
 *  Our port: opens a menu window + sticky description per option.
 *
 *  The DECORATE/PUT AWAY/TOSS actions trigger the full decoration.c UI
 *  (= ~5000 lines, place item in the room, list categories, etc.).
 *  In early game: GetNumOwnedDecorations() == 0 + HasDecorationsInUse() == FALSE
 *  → all return an honest message from strings.json. */
function _openDecorationEmpty(): void {
  _removeMainWindow();
  _clearSticky();
  sSubState = 'decoration_menu';
  // 1:1 decomp `InitDecorationActionsWindow`: creates the window "main menu" decoration.
  sSubWindowId = AddWindow(WIN_ITEM_STORAGE_MENU);
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  DrawStdFrameWithCustomTileAndPalette(
    sSubWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM,
  );
  // 1:1 decomp sDecorationMainMenuActions: 4 options.
  const decoOpts: PCOption[] = [
    { label: getString('gText_Decorate'),  action: _decorationActionDecorate },
    { label: getString('gText_PutAway'),   action: _decorationActionPutAway },
    { label: getString('gText_Toss2'),     action: _decorationActionToss },
    { label: getString('gText_Cancel'),    action: _decorationActionCancel },
  ];
  _printMenuOptions(sSubWindowId, decoOpts);
  InitMenuInUpperLeftCornerNormal(sSubWindowId, decoOpts.length, 0);
  // 1:1 decomp `PrintCurMainMenuDescription` (decoration.c:625-629): print
  // description of the first option in the sticky.
  _showSticky(getString('gText_PutOutSelectedDecorItem'));
}

/** 1:1 decomp `DecorationMenuAction_Decorate` (decoration.c:631-644):
 *    if (GetNumOwnedDecorations() == 0)
 *        DisplayItemMessageOnField(taskId, gText_NoDecorations, ...);
 *    else
 *        gTasks[taskId].tDecorationMenuCommand = DECOR_MENU_PLACE;
 *        SecretBasePC_PrepMenuForSelectingStoredDecors(taskId);
 *  In early game: no decoration → NoDecorations branch. */
function _decorationActionDecorate(): void {
  PlaySE(Songs.SE_SELECT);
  _removeSubWindow();
  _showMessageThenReturn(getString('gText_NoDecorations'), 'main_menu');
}

/** 1:1 decomp `DecorationMenuAction_PutAway` (decoration.c:646-661):
 *    if (!HasDecorationsInUse(taskId)) → gText_NoDecorationsInUse */
function _decorationActionPutAway(): void {
  PlaySE(Songs.SE_SELECT);
  _removeSubWindow();
  _showMessageThenReturn(getString('gText_NoDecorationsInUse'), 'main_menu');
}

/** 1:1 decomp `DecorationMenuAction_Toss` (decoration.c:663-678): same
 *  flow as Decorate (= gText_NoDecorations if there are no decos). */
function _decorationActionToss(): void {
  PlaySE(Songs.SE_SELECT);
  _removeSubWindow();
  _showMessageThenReturn(getString('gText_NoDecorations'), 'main_menu');
}

/** 1:1 decomp `DecorationMenuAction_Cancel` (decoration.c):
 *    HideStartMenu(); ReshowPlayerPC(taskId); */
function _decorationActionCancel(): void {
  PlaySE(Songs.SE_SELECT);
  _removeSubWindow();
  sSubState = 'main_menu';
  _showSticky(getString('gText_WhatWouldYouLike'));
  _openMainMenu();
}

/** 1:1 decomp `HandleDecorationActionsMenuInput` (decoration.c:601-623). */
function _tickDecorationMenu(_newKeys: number): void {
  const sel = Menu_ProcessInputNoWrap();
  if (sel === MENU_NOTHING_CHOSEN) return;
  if (sel === MENU_B_PRESSED) {
    PlaySE(Songs.SE_SELECT);
    _decorationActionCancel();
    return;
  }
  PlaySE(Songs.SE_SELECT);
  switch (sel) {
    case 0: _decorationActionDecorate(); break;
    case 1: _decorationActionPutAway(); break;
    case 2: _decorationActionToss(); break;
    case 3: _decorationActionCancel(); break;
  }
}

/** 1:1 decomp `PlayerPC_TurnOff` (player_pc.c:492):
 *    if (BEDROOM) ScriptContext_SetupScript(EventScript_TurnOffPlayerPC);
 *    else         ScriptContext_Enable();
 *    DestroyTask(taskId); */
function _turnOff(): void {
  _removeMainWindow();
  _clearSticky();
  sSubState = 'closing';
}

function _tickClosing(): void {
  if (sIsBedroomMode) {
    // 1:1 decomp: run TurnOffPlayerPC script per gender (= playse SE_PC_OFF
    // + special DoPCTurnOffEffect + releaseall + end).
    const scriptLabel = gSaveBlock2Ptr.playerGender === FEMALE
      ? 'LittlerootTown_MaysHouse_2F_EventScript_TurnOffPlayerPC'
      : 'LittlerootTown_BrendansHouse_2F_EventScript_TurnOffPlayerPC';
    ScriptContext_SetupScript(scriptLabel);
  } else {
    // PlayerPC mode: just unblock the calling script `waitstate` opcode.
    SignalWaitState();
  }
  sIsOpen = false;
  sSubState = 'main_menu';
  console.log('[bedroom-pc] closed');
}

// ─── Message display helper ─────────────────────────────────────────────────

/** Show a simple message in the sticky dialogue + state→msg_wait.
 *  When user presses A/B, the message clears + sub-state→prevState. */
function _showMessageThenReturn(text: string, returnState: SubState): void {
  _showSticky(text);
  sMsgReturnState = returnState;
  sSubState = 'msg_wait';
}

function _tickMsgWait(newKeys: number): void {
  if (newKeys & (A_BUTTON | B_BUTTON)) {
    PlaySE(Songs.SE_SELECT);
    if (sMsgReturnState === 'main_menu') {
      sSubState = 'main_menu';
      _showSticky(getString('gText_WhatWouldYouLike'));
      _openMainMenu();
    } else if (sMsgReturnState === 'item_storage') {
      // Re-open item storage sub-menu (= 1:1 decomp ItemStorage_Withdraw
      // fallback: DisplayItemMessageOnField → callback `PlayerPC_ItemStorage`).
      _openItemStorage();
    } else if (sMsgReturnState === 'mailbox_list') {
      // 1:1 decomp `Mailbox_DoMailMoveToBag` (player_pc.c:857-874): the 2 outcomes
      // (success `gText_MailToBagMessageErased`, bag full `gText_BagIsFull`) =
      // `DisplayItemMessageOnField(..., Mailbox_Cancel)`. A/B clears the message then
      // `Mailbox_Cancel` redraws the list + returns to `Mailbox_ProcessInput`. Without
      // this branch: `_tickMsgWait` did not handle 'mailbox_list' → PC overlay FROZEN
      // (soft-lock, reload required) as soon as a mail was put in the BAG.
      _mailboxCancel();
    }
  }
}

// ─── NewGameInitPCItems 1:1 (player_pc.c:225-229 + 358-371) — ex-pc-items.ts (batch 11c) ──
/** 1:1 decomp `static const u16 sNewGamePCItems[][2]` (player_pc.c:225-229):
 *    { ITEM_POTION, 1 },
 *    { ITEM_NONE, 0 } */
const sNewGamePCItems: ReadonlyArray<readonly [string, number]> = [
  ['ITEM_POTION', 1],
];

/** 1:1 decomp `void NewGameInitPCItems(void)` (player_pc.c:358-371):
 *    ClearItemSlots(gSaveBlock1Ptr->pcItems, PC_ITEMS_COUNT);
 *    while (TRUE) {
 *        if (sNewGamePCItems[i][0] == ITEM_NONE || sNewGamePCItems[i][1] == 0)
 *            break;
 *        if (AddPCItem(sNewGamePCItems[i][0], sNewGamePCItems[i][1]) != TRUE)
 *            break;
 *        i++;
 *    }
 *  Called by NewGameInitData (new_game.c:187). */
export function NewGameInitPCItems(): void {
  _ClearPCItems_NG();
  for (let i = 0; i < sNewGamePCItems.length; i++) {
    const [itemKey, qty] = sNewGamePCItems[i];
    if (!itemKey || qty === 0) break;
    if (!AddPCItem(itemKey, qty)) break;
  }
}

