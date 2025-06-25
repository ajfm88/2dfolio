/**
 * shop.ts — 1:1 mirror of `src/shop.c` (the Pokémart: Buy/Sell/Quit menu
 * + buy menu).
 *
 * Source of truth: `refs/pokeemeraude/src/shop.c`.
 *
 * ── DATA layer ──────────────────────────────────────────────────────────────
 * The `pokemart <Label>` opcode passes `CreatePokemartMenu` a pointer to a
 * `u16[]` array of items (the `.2byte ITEM_*` of a label in scripts.inc).
 * The script extractor dropped these `.2byte` → recovered into
 * `public/decomp/em/mart-lists.json`; `GetMartItemList(label)` resolves them.
 *
 * ── UI layer (2 levels, 1:1 decomp) ─────────────────────────────────────────
 *  1. Buy/Sell/Quit menu = OVERLAY on the overworld (CreateShopMenu).
 *     1:1 decomp: the decomp does NOT CB2-swap there (just a window).
 *     Ticked by TickShop (from MainCB2_Overworld).
 *  2. BUY menu = FULL-SCREEN SCENE (CB2-swap), 1:1 decomp CB2_InitBuyMenu:
 *     fade → reset BG/sprites → `gShopMenu` frame on BG1 + windows on BG0 →
 *     ListMenuInit + Task_BuyMenu (gTasks). Modeled on bag-screen.ts (CB2 swap
 *     proven). On close: fade + SetMainCallback2(return) rebuilds the OW +
 *     re-shows the shop menu. The script stays blocked (IsShopMenuOpen) until
 *     the shop is QUIT.
 *
 *  Increment 1 (this commit): frame + windows + list + purchase, BLACK BACKGROUND
 *  behind (the map redrawn by BuyMenuDrawMapGraphics = increment 2;
 *  item icon + MONEY label + scroll arrows = increment 3).
 */

import {
  AddWindow, RemoveWindow, DrawStdFrameWithCustomTileAndPalette,
  ClearStdWindowAndFrame, DrawDialogueFrame, ClearDialogWindowAndFrame,
  ClearWindowTilemap, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM,
  FillWindowPixelBuffer, PutWindowTilemap, CopyWindowToVram,
  InitWindows, ShowBg, HideBg, ScheduleBgCopyTilemapToVram,
  type WindowTemplate,
} from './window';
import { LoadUserWindowBorderGfx, LoadMessageBoxGfx } from './text_window';
import {
  MapGridGetMetatileIdAt, MapGridGetMetatileLayerTypeAt,
  NUM_METATILES_IN_PRIMARY, NUM_METATILES_TOTAL, NUM_TILES_PER_METATILE,
  METATILE_LAYER_TYPE_NORMAL, METATILE_LAYER_TYPE_COVERED, METATILE_LAYER_TYPE_SPLIT,
  gMapHeader,
} from './fieldmap';
import { GetStringRightAlignXOffset, CHAR_SPACER_STR } from './text';
import { AddTextPrinterParameterized3, DisplayItemMessageOnField } from './menu';
import { StringExpandPlaceholders, gStringVar4 } from '../include/string_util';
import { GetPlayerTextSpeedDelay } from './menu';
import { InitMenuInUpperLeftCornerNormal, Menu_ProcessInputNoWrap } from './menu';
import {
  getRuntime, PlaySE, LoadPalette, BlendPalettes,
  FreeAllSpritePalettes, ResetPaletteFade, ResetTasks, FreeSpriteTilesByTag,
} from '../harness/runtime/decomp-globals';
import { ResetSpriteData, FreeSpritePaletteByTag, DestroySprite, IndexOfSpritePaletteTag, GetSpriteTileStartByTag } from './sprite';
import { AddItemIconSprite, MAX_SPRITES, preloadItemIconAssets } from './item_icon';
import { assetCache, LoadCompressedSpriteSheet, LoadSpritePalette } from '../harness/runtime/decomp-globals';
import {
  ListMenuInit, ListMenu_ProcessInput, DestroyListMenuTask,
  type ListMenuTemplate, type ListMenuItem,
} from './list_menu';
import { GetItemName, GetItemPrice, GetItemPocket, GetItemDescription } from './item';
import { IsPokeNewsActive } from './tv';
import { POKENEWS_SLATEPORT } from '../include/constants/tv';
import { AddBagItem, CountTotalItemQuantityInBag } from './engine/bag/bag';
import { CB2_GoToSellMenu, _setSellMenuExitCallback } from './item_menu';
import { GetMoney, IsEnoughMoney, RemoveMoney, AddMoneyLabelObject, RemoveMoneyLabelObject, PreloadMoneyLabelAsset, PrintMoneyAmountInMoneyBoxWithBorder, PrintMoneyAmountInMoneyBox } from './money';
import { AdjustQuantityAccordingToDPadInput, CreateYesNoMenuWithCallbacks, DisplayMessageAndContinueTask, type IntRef, type YesNoFuncTable } from './menu_helpers';
import { IncrementGameStat, GetXYCoordsOneStepInFrontOfPlayer } from './field_player_avatar';
import { getString } from '../harness/runtime/decomp-strings';
import { setStringVar } from '../include/text';
import { FadeScreen, FADE_TO_BLACK, FADE_FROM_BLACK, IsWeatherNotFadingIn } from './field_weather';
import { FadeInFromBlack } from './field_screen_effect';
import { loadTileBin, loadTilemapBin, extractPngPlte } from '../harness/gba/png-loader';
import { CB2_ReturnToFieldLocal_Manual } from './overworld';
import { CreateTask, DestroyTask } from './task';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
import * as Songs from '../include/constants/songs';
import { A_BUTTON, B_BUTTON } from '../include/gba/io_reg';
import { TEXT_SKIP_DRAW } from '../include/text';
import { GAME_STAT_SHOPPED } from '../include/constants/game_stat';

// ─── Loading the mart table (decomp data) ───────────────────────────────
let sMartLists: Record<string, string[]> | null = null;

/** Loads `mart-lists.json` (once, at boot — fire-and-forget at the bottom of the
 *  file). The `pokemart` opcode only fires much later → table ready. */
export async function InitMartLists(): Promise<void> {
  if (sMartLists) return;
  try {
    const resp = await fetch('/decomp/em/mart-lists.json');
    if (!resp.ok) {
      console.error('[shop] fetch failed /decomp/em/mart-lists.json:', resp.status);
      sMartLists = {};
      return;
    }
    sMartLists = await resp.json();
    const n = Object.keys(sMartLists ?? {}).length;
    console.log(`[shop] loaded ${n} mart lists from /decomp/em/mart-lists.json`);
  } catch (e) {
    console.error('[shop] InitMartLists threw:', e);
    sMartLists = {};
  }
}

/** Resolves a Pokémart label to its array of item constants. 1:1
 *  decomp: this is the `u16 *itemsForSale` that `CreatePokemartMenu` receives. */
export function GetMartItemList(label: string): string[] {
  if (!sMartLists) return [];
  return sMartLists[label] ?? [];
}

// ─── Constants 1:1 decomp ───────────────────────────────────────────────────
const FONT_NORMAL = 1;
const FONT_NARROW = 7;

// ── Frames: TWO distinct contexts (confusing them = THE cause of the black frames) ──
// 1. OVERLAY Buy/Sell/Quit menu (in the OVERWORLD): 1:1 decomp CreateShopMenu →
//    SetStandardWindowBorderStyle = the std border ALREADY loaded by the field (tile 0x214,
//    palette 14, menu.c:25-27). We do NOT reload anything → we reuse the OW border. (Already works.)
const STD_FRAME_TILE = 0x214;
const STD_FRAME_PAL = 14;
// 2. Full-screen BUY-MENU: 1:1 decomp BuyMenuInitWindows (shop.c:751-752) loads TWO gfx:
//    LoadUserWindowBorderGfx(WIN_MONEY, 1,   BG_PLTT_ID(13)) → std frame (money/quantity/yes-no)
//      = tile 1,   palette 13.
//    LoadMessageBoxGfx     (WIN_MONEY, 0xA, BG_PLTT_ID(14)) → dialogue frame (WIN_MESSAGE)
//      = tile 0xA, palette 14.
//    Layout WITHOUT collision: std frame 1..9, dialogue frame 0xA..0x17, WIN_MONEY content at
//    0x1E (30). The old "teal money box" bug = generic DrawMoneyBox (baseBlock 0x8 =
//    tiles 8..27) which overlapped the dialogue frame gfx (0xA..0x17). WIN_MONEY (0x1E) fixes that.
const BUY_FRAME_TILE = 1;
const BUY_FRAME_PAL = 13;
const DLG_FRAME_TILE = 0xA;
const MSG_FRAME_PAL = 14;
const SHOP_WIN_PAL = 15;      // palette of the windows' CONTENT (= persisted OW textbox/dialogue).
const SHOP_MENU_PAL = 12;     // 1:1 decomp SHOP_MENU_PALETTE_ID: palette of the gShopMenu frame.
// 1:1 decomp `sShopBuyMenuTextColors[][3]` (shop.c:333): triplets [background, text, shadow].
// TEXT_COLOR_SET = COLORID_NORMAL (descriptions/quantity/message). COLORID_ITEM_LIST has background=0
// (transparent → lets the yellow panel show through): background=1 on the prices = the "white background" bug.
const TEXT_COLOR_SET: [number, number, number] = [1, 2, 3];   // COLORID_NORMAL
const COLORID_ITEM_LIST: [number, number, number] = [0, 2, 3];

// menu.h : MENU_NOTHING_CHOSEN = -2, MENU_B_PRESSED = -1.
const MENU_NOTHING_CHOSEN = -2;
const MENU_B_PRESSED = -1;
// list_menu.h : LIST_NOTHING_CHOSEN = -1, LIST_CANCEL = -2.
const LIST_NOTHING_CHOSEN = -1;
const LIST_CANCEL = -2;
// 1:1 decomp shop.c:45 `#define MAX_ITEMS_SHOWN 8`.
const MAX_ITEMS_SHOWN = 8;
// 1:1 decomp item.h `#define MAX_BAG_ITEM_CAPACITY 99`.
const MAX_BAG_ITEM_CAPACITY = 99;

// 1:1 decomp shop.c enum MART_TYPE_* (shop.c:68).
const MART_TYPE_NORMAL = 0;
const MART_TYPE_DECOR = 1;
const MART_TYPE_DECOR2 = 2;
// 1:1 decomp shop.c:43 `#define TAG_ITEM_ICON_BASE 2110`.
const TAG_ITEM_ICON = 2110;

// ─── Window templates ────────────────────────────────────────────────────────
// Buy/Sell/Quit menu (overlay) — 1:1 sShopMenuWindowTemplates, width 8.
const WIN_SHOP_MENU: WindowTemplate = {
  bg: 0, tilemapLeft: 2, tilemapTop: 1, width: 8, height: 6, paletteNum: SHOP_WIN_PAL, baseBlock: 0x8,
};
// Buy screen (1:1 sShopBuyMenuWindowTemplates).
// WIN_MONEY = its OWN window (baseBlock 0x1E), unlinked from the overworld DrawMoneyBox
// (baseBlock 0x8). The idea "unlink everything from the textbox": each window of the
// buy-menu has its own baseBlock, none relies on another's gfx.
const WIN_MONEY: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 1, width: 10, height: 2, paletteNum: SHOP_WIN_PAL, baseBlock: 0x1E,
};
const WIN_ITEM_LIST: WindowTemplate = {
  bg: 0, tilemapLeft: 14, tilemapTop: 2, width: 15, height: 16, paletteNum: SHOP_WIN_PAL, baseBlock: 0x32,
};
const WIN_ITEM_DESCRIPTION: WindowTemplate = {
  bg: 0, tilemapLeft: 0, tilemapTop: 13, width: 14, height: 6, paletteNum: SHOP_WIN_PAL, baseBlock: 0x122,
};
const WIN_QUANTITY_IN_BAG: WindowTemplate = {
  bg: 0, tilemapLeft: 1, tilemapTop: 11, width: 12, height: 2, paletteNum: SHOP_WIN_PAL, baseBlock: 0x176,
};
const WIN_QUANTITY_PRICE: WindowTemplate = {
  bg: 0, tilemapLeft: 18, tilemapTop: 11, width: 10, height: 2, paletteNum: SHOP_WIN_PAL, baseBlock: 0x18E,
};
const WIN_MESSAGE: WindowTemplate = {
  bg: 0, tilemapLeft: 2, tilemapTop: 15, width: 27, height: 4, paletteNum: DLG_WINDOW_PALETTE_NUM, baseBlock: 0x1A2,
};
const WIN_YESNO: WindowTemplate = {
  bg: 0, tilemapLeft: 21, tilemapTop: 9, width: 5, height: 4, paletteNum: SHOP_WIN_PAL, baseBlock: 0x20E,
};

// ─── State (= sMartInfo + sShopData + substate machine) ──────────────────────
type ShopSubState =
  | 'shop_menu'          // Task_ShopMenu (overlay)
  | 'buy_goto'           // Task_GoToBuyOrSellMenu (waits for the fade → CB2 swap)
  | 'sell_goto'          // Task_GoToBuyOrSellMenu on the sell side (fade → CB2_GoToSellMenu)
  | 'handed_off'         // 1:1 decomp shop.c:457: Task_GoToBuyOrSellMenu has DestroyTask'd
                         //   after the CB2 swap. The outer-menu is INERT: the target CB2 (buy
                         //   full-screen / bag-sell) owns the screen. TickShop no longer re-ticks
                         //   it → forbids RE-OPENING the bag on the return to OW (see fix below).
  | 'buy_list'           // Task_BuyMenu (gTasks, full-screen)
  | 'buy_qty'            // Task_BuyHowManyDialogueHandleInput
  | 'buy_after_purchase'; // Task_ReturnToItemListAfterItemPurchase (waits for A/B)

let sShopOpen = false;
let sSubState: ShopSubState = 'shop_menu';
let sMartType = MART_TYPE_NORMAL;
let sItemList: string[] = [];          // 1:1 sMartInfo.itemList (item constants)
let sItemCount = 0;                    // 1:1 sMartInfo.itemCount

let sShopMenuWindowId = -1;
let sMoneyWindowId = -1;               // 1:1 WIN_MONEY (buy-menu, baseBlock 0x1E)
let sListWindowId = -1;
let sDescWindowId = -1;
let sBagQtyWindowId = -1;
let sPriceQtyWindowId = -1;
let sMessageWindowId = -1;
let sListTaskId = -1;
let sBuyTaskId = -1;                    // gTasks task of the buy menu
let sIconSpriteId = -1;                 // item icon sprite (single slot)

let sSelectedIndex = -1;
let sSelectedKey = '';
const sQuantity: IntRef = { value: 1 };
let sTotalCost = 0;
let sMaxQuantity = 0;

// gShopMenu frame assets (loaded once).
interface ShopAssets {
  frameTiles: Uint8Array; frameTilemap: Uint16Array; framePal: Uint16Array;
}
let sAssets: ShopAssets | null = null;
let sAssetsLoading = false;

// ─── BG layout of the buy screen (1:1 sShopBuyMenuBgTemplates) ──────────────────
// BG0 char2 map31 prio0 (windows) ; BG1 char0 map30 prio1 (gShopMenu frame) ;
// BG2/BG3 = redrawn map (increment 2, black for now).
const BUY_BG0_CHAR = 2, BUY_BG0_MAP = 31;
const BUY_BG1_CHAR = 0, BUY_BG1_MAP = 30;
// 1:1 decomp sShopBuyMenuBgTemplates: BG2 char0 map29, BG3 char0 map28. The three
// BGs (1/2/3) share charBase 0 = tiles of the FIELD tileset (primary 0..511,
// secondary 512..1023), reused by BuyMenuDrawMapBg to draw the map.
const BUY_BG2_CHAR = 0, BUY_BG2_MAP = 29;
const BUY_BG3_CHAR = 0, BUY_BG3_MAP = 28;
// 1:1 decomp: gShopMenu_Gfx decompressed at tile 0x3E3 (above the tileset tiles),
// and BuyMenuCopyMenuBgToBg1TilemapBuffer adds 0x3E3 to the frame tilemap entries.
const SHOP_MENU_BASE_TILE = 0x3E3;

// ─── Window helpers ────────────────────────────────────────────────────────
/** Std frame of the OVERLAY menu (overworld) — 1:1 SetStandardWindowBorderStyle: tile 0x214,
 *  palette 14, the border ALREADY loaded by the field. RESERVED for WIN_SHOP_MENU. */
function _addStdWindow(tmpl: WindowTemplate): number {
  const wid = AddWindow(tmpl);
  LoadUserWindowBorderGfx(0, STD_FRAME_TILE, STD_FRAME_PAL * 16);
  DrawStdFrameWithCustomTileAndPalette(wid, true, STD_FRAME_TILE, STD_FRAME_PAL);
  return wid;
}

/** Std frame of a BUY-MENU window — 1:1 decomp DrawStdFrameWithCustomTileAndPalette(wid,
 *  …, 1, 13) (quantity). The gfx (tile 1, palette 13) is preloaded once by
 *  `_buyMenuInitWindows` (≠ 0x214/14 of the overworld overlay menu). */
function _addBuyStdWindow(tmpl: WindowTemplate): number {
  const wid = AddWindow(tmpl);
  DrawStdFrameWithCustomTileAndPalette(wid, true, BUY_FRAME_TILE, BUY_FRAME_PAL);
  return wid;
}

function _removeWindow(idRef: () => number, set: (v: number) => void): void {
  const id = idRef();
  if (id >= 0) {
    ClearStdWindowAndFrame(id, true);
    RemoveWindow(id);
    set(-1);
  }
}

/** 1:1 decomp `BuyMenuDisplayMessage` (shop.c:763):
 *  1:1 BuyMenuDisplayMessage (shop.c:763) via the SHARED PRIMITIVE
 *  DisplayMessageAndContinueTask (menu_helpers.ts): draws the dialogue frame (tile 0xA,
 *  pal 14), prints ANIMATED, and repoints the gTasks[sBuyTaskId].func marker to
 *  Task_ContinueTaskAfterMessagePrints. When the printer is done, the continuation is called:
 *  it RESTORES Task_BuyMenu (the dispatcher) then carries on. No more home-made _tickBuyMessage. */
function _displayMessage(text: string | Uint8Array, cont: (() => void) | null): void {
  if (sMessageWindowId < 0) sMessageWindowId = AddWindow(WIN_MESSAGE);
  LoadMessageBoxGfx(sMessageWindowId, DLG_FRAME_TILE, MSG_FRAME_PAL * 16);
  DisplayMessageAndContinueTask(sBuyTaskId, sMessageWindowId, DLG_FRAME_TILE, MSG_FRAME_PAL,
    FONT_NORMAL, GetPlayerTextSpeedDelay(), text, () => { _restoreBuyTaskFunc(); cont?.(); });
  // 1:1 decomp shop.c:766: flush the frame (BUFFER tilemap BG0 → VRAM).
  ScheduleBgCopyTilemapToVram(0);
}

function _clearMessage(): void {
  if (sMessageWindowId >= 0) {
    ClearDialogWindowAndFrame(sMessageWindowId, true);
    RemoveWindow(sMessageWindowId);
    sMessageWindowId = -1;
  }
}

// ─── Public lifecycle ────────────────────────────────────────────────────────
export function IsShopMenuOpen(): boolean {
  return sShopOpen;
}

/** 1:1 decomp `CreatePokemartMenu(itemsForSale)` (shop.c:1249). Script resumption is
 *  handled by `_runUIOverlay` (close → resume). */
export function OpenPokemart(itemList: string[]): void {
  if (sShopOpen) return;
  sShopOpen = true;
  void _loadShopAssets();        // preloads the frame (ready when Buy is picked)
  void preloadItemIconAssets();  // preloads the item icons (sprite synchronous afterwards)
  _setShopItemsForSale(itemList);
  ClearItemPurchases();          // 1:1 shop.c:1253
  _createShopMenu(MART_TYPE_NORMAL);
  console.log(`[shop] Pokémart opened (${sItemCount} items)`);
}

/** 1:1 decomp `ScrCmd_pokemart` net-effect (scrcmd.c:1886: CreatePokemartMenu(ptr) +
 *  ScriptContext_Stop): opens the Pokémart as an OVERLAY and returns the native script POLL
 *  (true = shop closed → script resumes). SINGLE source parsed + byte-VM (path A):
 *  the products label is resolved into an item list via GetMartItemList. */
export function doPokemart(productsLabel: string): () => boolean {
  const itemList = GetMartItemList(productsLabel);
  if (itemList.length === 0) console.warn(`[pokemart] '${productsLabel}' — item list empty (unknown label?)`);
  let opened = false;
  void Promise.resolve().then(() => { OpenPokemart(itemList); opened = true; });
  return () => { if (!opened) return false; return !IsShopMenuOpen(); };
}

/** Polled tick each frame from OverworldScene (= active overworld).
 *  Only handles the overlay menu (shop_menu) + the transition to the buy menu
 *  (buy_goto waits for the fade). The full-screen buy menu is ticked by Task_BuyMenu
 *  (gTasks) under its own CB2. */
export function TickShop(): void {
  if (!sShopOpen) return;
  const rt = getRuntime();
  if (!rt) return;
  switch (sSubState) {
    case 'shop_menu':  _tickShopMenu(); break;
    case 'buy_goto':   _tickGoToBuyMenu(); break;
    case 'sell_goto':  _tickGoToSellMenu(); break;
  }
}

// ─── SetShopItemsForSale (1:1 shop.c:378) ────────────────────────────────────
function _setShopItemsForSale(items: string[]): void {
  sItemList = items.slice();
  sItemCount = items.length;
}

// ─── CreateShopMenu (1:1 shop.c:340) — overlay ──────────────────────────────
function _createShopMenu(martType: number): void {
  sMartType = martType;
  // 1:1 decomp: CreateShopMenu does NOT reload ANY palette. Palette 15 (= window content)
  // is the one of the OW dialogue/textbox already in place (loaded by the field
  // message box). The old `LoadPalette(sStdMenuPal, 15)` OVERWROTE this palette 15 →
  // the field dialogue frame ("How may I serve you?", palette 15) turned
  // black = bug 1. We rely on the OW palette 15, exactly like the decomp.
  sShopMenuWindowId = _addStdWindow(WIN_SHOP_MENU);
  const labels = [getString('gText_ShopBuy'), getString('gText_ShopSell'), getString('gText_ShopQuit')];
  for (let i = 0; i < labels.length; i++) {
    AddTextPrinterParameterized3(sShopMenuWindowId, FONT_NORMAL, 8, 1 + i * 16, TEXT_COLOR_SET, TEXT_SKIP_DRAW, labels[i]);
  }
  InitMenuInUpperLeftCornerNormal(sShopMenuWindowId, labels.length, 0);
  CopyWindowToVram(sShopMenuWindowId, 3 /* COPYWIN_FULL */);
  sSubState = 'shop_menu';
}

// ─── Task_ShopMenu (1:1 shop.c:393) ──────────────────────────────────────────
function _tickShopMenu(): void {
  const sel = Menu_ProcessInputNoWrap();
  if (sel === MENU_NOTHING_CHOSEN) return;
  if (sel === MENU_B_PRESSED) {
    PlaySE(Songs.SE_SELECT);
    _handleShopMenuQuit();
    return;
  }
  PlaySE(Songs.SE_SELECT);
  switch (sel) {
    case 0: _handleShopMenuBuy(); break;
    case 1: _handleShopMenuSell(); break;
    case 2: _handleShopMenuQuit(); break;
  }
}

// ─── Task_HandleShopMenuBuy (1:1 shop.c:416) → fade then CB2-swap ───────────
function _handleShopMenuBuy(): void {
  _removeWindow(() => sShopMenuWindowId, v => (sShopMenuWindowId = v));
  // 1:1 decomp: FadeScreen(FADE_TO_BLACK, 0) then Task_GoToBuyOrSellMenu.
  FadeScreen(FADE_TO_BLACK, 0);
  sSubState = 'buy_goto';
}

// ─── Task_GoToBuyOrSellMenu (1:1 shop.c:452) ────────────────────────────────
function _tickGoToBuyMenu(): void {
  const rt = getRuntime();
  if (!rt) return;
  if (rt.gPaletteFade.active) return;
  // 1:1 decomp: SetMainCallback2(CB2_InitBuyMenu). The buy menu takes the screen.
  rt.gMain.state = 0;
  rt.SetMainCallback2(CB2_InitBuyMenu);
  // 1:1 decomp shop.c:457 `Task_GoToBuyOrSellMenu`: `DestroyTask(taskId)` AFTER the CB2 swap.
  // Our "task" = the sSubState tick of TickShop → "destroy" = go INERT, otherwise
  // TickShop re-fires this goto on the return to OW (buy: CB2_InitBuyMenu sets 'buy_list' again — harmless
  // here, but we keep 1:1 parity with the DestroyTask shared by buy/sell).
  sSubState = 'handed_off';
}

// ─── Task_HandleShopMenuSell (1:1 shop.c:425) → fade then CB2 swap to the bag ─
function _handleShopMenuSell(): void {
  _removeWindow(() => sShopMenuWindowId, v => (sShopMenuWindowId = v));
  // 1:1 decomp: tCallbackHi/Lo = CB2_GoToSellMenu; func = Task_GoToBuyOrSellMenu;
  // FadeScreen(FADE_TO_BLACK, 0).
  FadeScreen(FADE_TO_BLACK, 0);
  sSubState = 'sell_goto';
}

// ─── Task_GoToBuyOrSellMenu on the sell side (1:1 shop.c:452) ─────────────────────
function _tickGoToSellMenu(): void {
  const rt = getRuntime();
  if (!rt) return;
  if (rt.gPaletteFade.active) return;
  // 1:1 decomp: SetMainCallback2(CB2_GoToSellMenu) → GoToBagMenu(ITEMMENULOCATION_SHOP,
  // POCKETS_COUNT, CB2_ExitSellMenu). The bag takes the screen in sell mode.
  rt.gMain.state = 0;
  rt.SetMainCallback2(CB2_GoToSellMenu);
  // 1:1 decomp shop.c:457 `Task_GoToBuyOrSellMenu`: `DestroyTask(taskId)` AFTER the CB2 swap (one-shot
  // task). CB2_GoToSellMenu hands control to the BAG (item_menu module), which does NOT touch sSubState,
  // so without this sSubState would stay 'sell_goto' FOREVER. On the return to OW (B in the list → close →
  // CB2_ExitSellMenu → overworld), TickShop would see 'sell_goto' again and _tickGoToSellMenu would RE-OPEN
  // the bag as soon as gPaletteFade drops, BEFORE Task_ReturnToShopMenu displays "anything else?".
  // Symptom = "B does not close the bag" (it closes then reopens) + survives a forced B for 30 frames.
  sSubState = 'handed_off';
}

// ─── CB2_ExitSellMenu (1:1 shop.c:434) — return to OW + re-show the shop menu ──
/** 1:1 decomp `CB2_ExitSellMenu` (shop.c:434):
 *    gFieldCallback = MapPostLoadHook_ReturnToShopMenu; SetMainCallback2(CB2_ReturnToField).
 *  The hook (run by RunFieldCallback on the return to OW) fades in then creates Task_ReturnToShopMenu,
 *  which displays "Anything else?"
 *  before re-showing the Buy/Sell/Quit menu. */
export function CB2_ExitSellMenu(): void {
  const rt = getRuntime();
  if (!rt) return;
  (globalThis as Record<string, unknown>).gFieldCallback = MapPostLoadHook_ReturnToShopMenu;
  rt.gMain.state = 0;
  rt.SetMainCallback2(CB2_ReturnToFieldLocal_Manual);
}
// Registers the exitCallback on the bag side (the bag cannot import shop = ESM cycle).
_setSellMenuExitCallback(CB2_ExitSellMenu);

// ─── Task_HandleShopMenuQuit (1:1 shop.c:440) ───────────────────────────────
function _handleShopMenuQuit(): void {
  _closeShop();
}

function _closeShop(): void {
  _removeWindow(() => sShopMenuWindowId, v => (sShopMenuWindowId = v));
  _clearMessage();
  sShopOpen = false;  // → _runUIOverlay detects the close, the script resumes
  console.log('[shop] Pokémart closed');
}

// ════════════════════════════════════════════════════════════════════════════
//  FULL-SCREEN BUY MENU (CB2-swap, 1:1 CB2_InitBuyMenu)
// ════════════════════════════════════════════════════════════════════════════

/** Loads the gShopMenu frame (tiles + tilemap + palette) once. */
async function _loadShopAssets(): Promise<void> {
  if (sAssets || sAssetsLoading) return;
  sAssetsLoading = true;
  try {
    const [frameTiles, frameTilemap, framePal] = await Promise.all([
      loadTileBin('/decomp/em/shop/menu.png', 4),
      loadTilemapBin('/decomp/em/shop/menu.bin'),
      extractPngPlte('/decomp/em/shop/menu.png'),
    ]);
    sAssets = {
      frameTiles, frameTilemap, framePal: framePal ?? new Uint16Array(16),
    };
    void PreloadMoneyLabelAsset(); // MONEY label (money.ts) — preloads money.png for shop+bag
    console.log(`[shop] gShopMenu frame loaded (${frameTiles.length}B tiles, ${frameTilemap.length} entries)`);
  } catch (e) {
    console.error('[shop] failed to load gShopMenu frame:', e);
  } finally {
    sAssetsLoading = false;
  }
}

/** 1:1 decomp `CB2_InitBuyMenu` (shop.c:501) — state machine. Ticked by the
 *  runtime (callback2 active) until the swap to MainCB2_BuyMenuRun. */
function CB2_InitBuyMenu(): void {
  const rt = getRuntime();
  if (!rt) return;
  switch (rt.gMain.state) {
    case 0:
      // 1:1 decomp CB2_InitBuyMenu case 1 (FreeTempTileDataBuffersIfPossible):
      // WAIT for the gShopMenu frame to be loaded (async fetch) before
      // initialising the BGs — otherwise _loadShopFrameToVram runs on sAssets=null
      // → black frame. (Our asset pipeline = fetch, not ROM DMA.)
      if (!sAssets) { void _loadShopAssets(); return; }
      // 1:1 decomp: SetVBlankHBlankCallbacksToNull + reset OAM/scanline/palette/
      // sprites/tasks + alloc sShopData + BuyMenuBuildListMenuTemplate.
      rt.SetVBlankCallback(null);
      FreeAllSpritePalettes();
      ResetPaletteFade();
      rt.gPaletteFade.bufferTransferDisabled = true;
      ResetSpriteData();
      ResetTasks();
      _initBuyMenuBgs(rt);
      _buyMenuInitWindows();
      _loadShopFrameToVram(rt);
      rt.gMain.state++;
      break;
    case 1:
      rt.gMain.state++;
      break;
    default: {
      // 1:1 decomp: BuyMenuDrawGraphics + ListMenuInit + CreateTask(Task_BuyMenu)
      // + BlendPalettes + BeginNormalPaletteFade + SetMainCallback2(CB2_BuyMenu).
      _buyMenuDrawGraphics();
      _buildBuyList();
      sBuyTaskId = CreateTask(Task_BuyMenu, 8);
      BlendPalettes(0xFFFFFFFF, 16, 0);
      FadeScreen(FADE_FROM_BLACK, 0);
      rt.gPaletteFade.bufferTransferDisabled = false;
      rt.SetVBlankCallback(VBlankCB_BuyMenu);
      rt.SetMainCallback2(MainCB2_BuyMenuRun);
      sSubState = 'buy_list';
      break;
    }
  }
}

// 1:1 net-effect: runtime auto-tick (RunTasks/AnimateSprites/BuildOam/
// UpdatePaletteFade + transfers). Naming markers.
function MainCB2_BuyMenuRun(): void { /* runtime auto-tick */ }
function VBlankCB_BuyMenu(): void { /* auto transfers */ }

/** 1:1 decomp `BuyMenuInitBgs` (shop.c:717) — reset + BG config (modeled on
 *  bag-screen _initBagBgs: direct rt.gba manipulation). */
function _initBuyMenuBgs(rt: ReturnType<typeof getRuntime>): void {
  if (!rt) return;
  // 1:1 decomp BuyMenuInitBgs: ResetBgsAndClearDma3 + InitBgsFromTemplates.
  // ⚠️ The decomp does NOT clear the VRAM nor the BG palettes: the FIELD tileset
  // (char base 0, tiles 0..1023) and its palettes (banks 0..12) PERSIST from
  // the overworld → BuyMenuDrawMapBg reuses these tiles+colours to draw the
  // map behind the menu. So we preserve 0x0000..0x7FFF (tiles) + the palettes,
  // and only clear what the menu redraws (tilemaps of the 4 BGs + char base 2).
  rt.SetGpuReg(0x00, 0);
  rt.SetGpuReg(0x08, 0); rt.SetGpuReg(0x0A, 0); rt.SetGpuReg(0x0C, 0); rt.SetGpuReg(0x0E, 0);
  // OAM reset (1:1 CpuFastFill(0, OAM) — ResetSpriteData already done in CB2 case 0).
  for (let i = 0; i < rt.gba.oam.length; i++) {
    const oam = rt.gba.oam[i];
    oam.visible = false; oam.x = 0; oam.y = 0; oam.tileId = 0; oam.paletteBank = 0; oam.affineMode = 0;
  }
  // InitBgsFromTemplates(0, sShopBuyMenuBgTemplates, 4): the 4 BGs.
  const cfg = (i: 0 | 1 | 2 | 3, char: number, map: number, pri: number) => {
    const c = rt.gba.bg(i).config;
    c.charBaseIndex = char; c.mapBaseIndex = map; c.screenSize = 0;
    c.paletteMode = 0; c.priority = pri; c.visible = true; c.hofs = 0; c.vofs = 0;
  };
  cfg(0, BUY_BG0_CHAR, BUY_BG0_MAP, 0);
  cfg(1, BUY_BG1_CHAR, BUY_BG1_MAP, 1);
  cfg(2, BUY_BG2_CHAR, BUY_BG2_MAP, 2);
  cfg(3, BUY_BG3_CHAR, BUY_BG3_MAP, 3);
  // 1:1 FillBgTilemapBufferRect_Palette0(0..3): clear the 4 tilemaps (mapBase),
  // NOT the tiles. + char base 2 (BG0 tiles = windows/text, redrawn).
  const clearRegion = (off: number, len: number) => { for (let k = 0; k < len; k++) rt.gba.vram[off + k] = 0; };
  clearRegion(BUY_BG0_MAP * 0x800, 0x800);
  clearRegion(BUY_BG1_MAP * 0x800, 0x800);
  clearRegion(BUY_BG2_MAP * 0x800, 0x800);
  clearRegion(BUY_BG3_MAP * 0x800, 0x800);
  clearRegion(2 * 0x4000, 0x4000);  // char base 2 (BG0 tiles)
  rt.SetGpuReg(0x10, 0); rt.SetGpuReg(0x12, 0);
  rt.SetGpuReg(0x14, 0); rt.SetGpuReg(0x16, 0);
  rt.SetGpuReg(0x18, 0); rt.SetGpuReg(0x1A, 0);
  rt.SetGpuReg(0x1C, 0); rt.SetGpuReg(0x1E, 0);
  // DISPCNT : OBJ_ON | OBJ_1D_MAP | BG0..3_ON.
  rt.SetGpuReg(0x00, 0x1000 | 0x40 | 0x100 | 0x200 | 0x400 | 0x800);
  rt.SetGpuReg(0x50, 0);
  ShowBg(0); ShowBg(1); ShowBg(2); ShowBg(3);
}

/** 1:1 decomp `BuyMenuDecompressBgGraphics` + `BuyMenuCopyMenuBgToBg1Tilemap
 *  Buffer` (shop.c:740/936): frame tiles in VRAM (BG1 char) + tilemap on
 *  BG1 with palette SHOP_MENU_PAL, + frame palette in slot 12. */
function _loadShopFrameToVram(rt: ReturnType<typeof getRuntime>): void {
  if (!rt || !sAssets) return;
  // 1:1 BuyMenuDecompressBgGraphics (shop.c:740): DecompressAndCopyTileDataToVram(1,
  // gShopMenu_Gfx, 0x3A0, 0x3E3, 0) → frame tiles at tile 0x3E3, JUST above
  // the field tileset tiles (0..0x3E2) that we preserve for the background map.
  // The frame tilemap is overlaid later by _buyMenuCopyMenuBgToBg1 (after the
  // map), exactly like the decomp (BuyMenuDrawGraphics: map first, frame after).
  const charOff = SHOP_MENU_BASE_TILE * 32;
  const maxBytes = Math.max(0, 0x8000 - charOff);
  rt.gba.vram.set(sAssets.frameTiles.subarray(0, Math.min(sAssets.frameTiles.length, maxBytes)), charOff);
  // Frame palette → BG slot 12 (1:1 LoadCompressedPalette(gShopMenu_Pal, BG_PLTT_ID(12))).
  LoadPalette(sAssets.framePal, SHOP_MENU_PAL * 16, sAssets.framePal.length * 2);
}

// ─── 1:1 decomp BuyMenuDrawMapGraphics (shop.c:781-848) ─────────────────────
// The map around the player (15×10 metatiles) is drawn behind the menu by
// reusing the field tileset tiles (char base 0, persisted from the
// overworld). Decomp buffer mapping → our BGs (SetBgTilemapBuffer 717-723):
// buf[1]=BG1, buf[3]=BG2, buf[2]=BG3. The layer routing is identical to
// field_camera DrawMetatile (NORMAL: bottom→BG2/top→BG1 ; COVERED: bottom→BG3/top→BG2 ;
// SPLIT: bottom→BG3/top→BG1).

/** 1:1 decomp `BuyMenuDrawMapMetatileLayer` (shop.c:841): writes a 2×2 metatile
 *  (4 tiles) into a BG's tilemap at position `off` (top-left, 32-wide grid). */
function _drawMapMetatileLayer(bgIdx: 0 | 1 | 2 | 3, off: number, src: Uint16Array, srcOff: number): void {
  const rt = getRuntime(); if (!rt) return;
  const tm = rt.gba.bg(bgIdx).tilemap;
  tm[off] = src[srcOff] | 0;
  tm[off + 1] = src[srcOff + 1] | 0;
  tm[off + 32] = src[srcOff + 2] | 0;
  tm[off + 33] = src[srcOff + 3] | 0;
}

/** 1:1 decomp `BuyMenuDrawMapMetatile` (shop.c:819). */
function _drawMapMetatile(x: number, y: number, src: Uint16Array, srcOff: number, layerType: number): void {
  const off = x * 2 + y * 64;
  switch (layerType) {
    case METATILE_LAYER_TYPE_NORMAL:
      _drawMapMetatileLayer(2, off, src, srcOff);      // bottom → BG2 (buf[3])
      _drawMapMetatileLayer(1, off, src, srcOff + 4);  // top → BG1 (buf[1])
      break;
    case METATILE_LAYER_TYPE_COVERED:
      _drawMapMetatileLayer(3, off, src, srcOff);      // bottom → BG3 (buf[2])
      _drawMapMetatileLayer(2, off, src, srcOff + 4);  // top → BG2 (buf[3])
      break;
    case METATILE_LAYER_TYPE_SPLIT:
      _drawMapMetatileLayer(3, off, src, srcOff);      // bottom → BG3 (buf[2])
      _drawMapMetatileLayer(1, off, src, srcOff + 4);  // top → BG1 (buf[1])
      break;
  }
}

/** 1:1 decomp `BuyMenuCheckForOverlapWithMenuBg` (shop.c:949): true if the
 *  metatile (x,y) of the gShopMenu frame is EMPTY → we draw the real layerType;
 *  otherwise (under the frame) we force COVERED (map pushed into the back BGs). */
function _checkOverlapWithMenuBg(x: number, y: number): boolean {
  if (!sAssets) return true;
  const tm = sAssets.frameTilemap;
  const o = x * 2 + y * 64;
  return tm[o] === 0 && tm[o + 32] === 0 && tm[o + 1] === 0 && tm[o + 33] === 0;
}

/** 1:1 decomp `BuyMenuDrawMapBg` (shop.c:788): draws the 15×10 metatile map
 *  centred on (player+1 step in front)-4 into the BG1/2/3 tilemaps. */
function _buyMenuDrawMapBg(): void {
  const mapLayout = gMapHeader?.mapLayout;
  if (!mapLayout) return;
  const f = GetXYCoordsOneStepInFrontOfPlayer();
  const x0 = f.x - 4, y0 = f.y - 4;
  for (let j = 0; j < 10; j++) {
    for (let i = 0; i < 15; i++) {
      let metatile = MapGridGetMetatileIdAt(x0 + i, y0 + j);
      if (metatile >= NUM_METATILES_TOTAL) metatile = 0;
      const layerType = _checkOverlapWithMenuBg(i, j)
        ? MapGridGetMetatileLayerTypeAt(x0 + i, y0 + j)
        : METATILE_LAYER_TYPE_COVERED;
      let src: Uint16Array, srcOff: number;
      if (metatile < NUM_METATILES_IN_PRIMARY) {
        src = mapLayout.primaryTileset.metatiles;
        srcOff = metatile * NUM_TILES_PER_METATILE;
      } else {
        src = mapLayout.secondaryTileset.metatiles;
        srcOff = (metatile - NUM_METATILES_IN_PRIMARY) * NUM_TILES_PER_METATILE;
      }
      _drawMapMetatile(i, j, src, srcOff, layerType);
    }
  }
}

/** 1:1 decomp `BuyMenuCopyMenuBgToBg1TilemapBuffer` (shop.c:936): overlays the gShopMenu frame
 *  on BG1, palette SHOP_MENU_PAL + base tile 0x3E3 (entries 0 = visible map). */
function _buyMenuCopyMenuBgToBg1(): void {
  const rt = getRuntime(); if (!rt || !sAssets) return;
  const tm = rt.gba.bg(1).tilemap;
  const src = sAssets.frameTilemap;
  for (let i = 0; i < src.length && i < tm.length; i++) {
    if (src[i] !== 0) tm[i] = (src[i] + ((SHOP_MENU_PAL << 12) | SHOP_MENU_BASE_TILE)) & 0xFFFF;
  }
}

/** 1:1 decomp `BuyMenuInitWindows` (shop.c:747):
 *    InitWindows(sShopBuyMenuWindowTemplates);
 *    DeactivateAllTextPrinters();
 *    LoadUserWindowBorderGfx(WIN_MONEY, 1,   BG_PLTT_ID(13));   → std frame  tile 1,   pal 13
 *    LoadMessageBoxGfx     (WIN_MONEY, 0xA, BG_PLTT_ID(14));    → dialogue frame 0xA,  pal 14
 *    PutWindowTilemap(WIN_MONEY); PutWindowTilemap(WIN_ITEM_LIST); PutWindowTilemap(WIN_ITEM_DESCRIPTION);
 *  WIN_MONEY is included in InitWindows (baseBlock 0x1E = ITS OWN window, unlinked); the
 *  quantity/message/yes-no windows are AddWindow'd on demand (same decomp baseBlocks). */
function _buyMenuInitWindows(): void {
  const ids = InitWindows([WIN_MONEY, WIN_ITEM_LIST, WIN_ITEM_DESCRIPTION]);
  sMoneyWindowId = ids[0];
  sListWindowId = ids[1];
  sDescWindowId = ids[2];
  // 1:1: the std frame gfx (tile 1, pal 13) AND the dialogue frame gfx (tile 0xA, pal 14)
  // loaded ONCE here. All buy-menu windows reuse them — zero collision.
  LoadUserWindowBorderGfx(sMoneyWindowId, BUY_FRAME_TILE, BUY_FRAME_PAL * 16);
  LoadMessageBoxGfx(sMoneyWindowId, DLG_FRAME_TILE, MSG_FRAME_PAL * 16);
  PutWindowTilemap(sMoneyWindowId);
  FillWindowPixelBuffer(sListWindowId, 0x00); PutWindowTilemap(sListWindowId);
  FillWindowPixelBuffer(sDescWindowId, 0x00); PutWindowTilemap(sDescWindowId);
}

/** 1:1 decomp `BuyMenuDrawGraphics` (shop.c:769): map + frame + MONEY label + money box
 *  (on ITS OWN window WIN_MONEY, tile 1/pal 13) + schedule copies. */
function _buyMenuDrawGraphics(): void {
  _buyMenuDrawMapBg();          // 1:1 BuyMenuDrawMapGraphics: the map behind the menu
  _buyMenuCopyMenuBgToBg1();    // 1:1 BuyMenuCopyMenuBgToBg1TilemapBuffer: frame on top
  AddMoneyLabelObject(19, 11);  // 1:1 pokeemerald/src/shop.c:773 AddMoneyLabelObject(19, 11) — money.ts
  // 1:1 shop.c:774 : PrintMoneyAmountInMoneyBoxWithBorder(WIN_MONEY, 1, 13, GetMoney(...)).
  FillWindowPixelBuffer(sMoneyWindowId, 0x00);
  PrintMoneyAmountInMoneyBoxWithBorder(sMoneyWindowId, BUY_FRAME_TILE, BUY_FRAME_PAL, GetMoney());
  CopyWindowToVram(sMoneyWindowId, 3 /* COPYWIN_FULL */);
  ScheduleBgCopyTilemapToVram(0);
  ScheduleBgCopyTilemapToVram(1);
  ScheduleBgCopyTilemapToVram(2);
  ScheduleBgCopyTilemapToVram(3);
}

// AddMoneyLabelObject / RemoveMoneyLabelObject = ported 1:1 in money.ts (= money.c).

// ─── BuyMenuBuildListMenuTemplate (1:1 shop.c:556) ──────────────────────────
function _buildBuyList(): void {
  sListTaskId = ListMenuInit(_buildBuyListTemplate(), 0, 0);
}

function _buildBuyListTemplate(): ListMenuTemplate {
  const items: ListMenuItem[] = [];
  for (let i = 0; i < sItemCount; i++) {
    items.push({ name: GetItemName(sItemList[i]), id: i });
  }
  items.push({ name: getString('gText_Cancel2') ?? "CANCEL", id: LIST_CANCEL });
  const total = sItemCount + 1;
  return {
    items,
    moveCursorFunc: _buyMenuMoveCursor,
    itemPrintFunc: _buyMenuPrintPriceInList,
    totalItems: total,
    maxShowed: Math.min(MAX_ITEMS_SHOWN, total),
    windowId: sListWindowId,
    header_X: 0, item_X: 8, cursor_X: 0,
    // fillValue 0 (transparent): the gShopMenu frame (BG1) provides the yellow panel
    // behind the list — 1:1 decomp sShopBuyMenuListTemplate.
    upText_Y: 1, cursorPal: 2, fillValue: 0, cursorShadowPal: 3,
    lettersSpacing: 0, itemVerticalPadding: 0, scrollMultiple: 0,
    fontId: FONT_NARROW, cursorKind: 0,
  };
}

// ─── BuyMenuPrintItemDescriptionAndShowItemIcon (1:1 shop.c:591) ────────────
function _buyMenuMoveCursor(index: number, onInit: boolean, _list: unknown): void {
  if (!onInit) PlaySE(Songs.SE_SELECT);
  // 1:1 decomp BuyMenuAddItemIcon: icon of the selected item (ITEM_LIST_END
  // for CANCEL → "back" icon). Single slot (vs 2-slots decomp; pattern
  // player_pc proven).
  _drawBuyMenuItemIcon(index === LIST_CANCEL ? 'ITEM_LIST_END' : sItemList[index]);
  const description = index === LIST_CANCEL
    ? (getString('gText_QuitShopping') ?? '')
    : GetItemDescription(sItemList[index]);
  FillWindowPixelBuffer(sDescWindowId, 0x00);
  AddTextPrinterParameterized3(sDescWindowId, FONT_NORMAL, 3, 1, TEXT_COLOR_SET, TEXT_SKIP_DRAW, description);
}

/** 1:1 decomp `BuyMenuAddItemIcon` (shop.c:680): icon sprite at x2=24, y2=88,
 *  priority 0. Single slot (free + re-add on each cursor move). */
function _drawBuyMenuItemIcon(itemKey: string): void {
  _removeBuyMenuItemIcon();
  const spriteId = AddItemIconSprite(TAG_ITEM_ICON, TAG_ITEM_ICON, itemKey);
  if (spriteId === MAX_SPRITES) return;
  sIconSpriteId = spriteId;
  const rt = getRuntime() as unknown as {
    gSprites?: Array<{ x2: number; y2: number; oamIndex: number } | undefined>;
    gba?: { oam?: Array<{ priority: number }> };
  } | null;
  const spr = rt?.gSprites?.[spriteId];
  if (spr) {
    spr.x2 = 24; spr.y2 = 88;  // 1:1 decomp shop.c:693-694
    const o = rt?.gba?.oam?.[spr.oamIndex];
    // 1:1: the decomp does NOT force the priority (leaves the icon BELOW the BG0 windows).
    // Priority 1 = above the map (BG1/2/3) but BELOW BG0 → the "IN BAG:" window
    // (WIN_QUANTITY_IN_BAG, top=11 = right under the icon) covers the icon. (was 0
    // = icon IN FRONT of the windows = overlapped the BAG box, user bug.)
    if (o) o.priority = 1;
  }
}

/** 1:1 decomp `BuyMenuRemoveItemIcon` (shop.c:705). */
function _removeBuyMenuItemIcon(): void {
  if (sIconSpriteId < 0) return;
  FreeSpriteTilesByTag(TAG_ITEM_ICON);
  FreeSpritePaletteByTag(TAG_ITEM_ICON);
  DestroySprite(sIconSpriteId);
  sIconSpriteId = -1;
}

// ─── BuyMenuPrintPriceInList (1:1 shop.c:620) ───────────────────────────────
function _buyMenuPrintPriceInList(windowId: number, index: number, y: number): void {
  if (index === LIST_CANCEL) return;
  // 1:1 shop.c:630: GetItemPrice(itemId) >> IsPokeNewsActive(POKENEWS_SLATEPORT)
  // (PokéNews Slateport discount = price halved while the news is active).
  const price = GetItemPrice(sItemList[index]) >> (IsPokeNewsActive(POKENEWS_SLATEPORT) ? 1 : 0);
  setStringVar(1, String(price));
  StringExpandPlaceholders(gStringVar4, getString('gText_PokedollarVar1') ?? "¥{STR_VAR_1}");
  const x = GetStringRightAlignXOffset(gStringVar4, 120, FONT_NARROW);
  // 1:1 decomp shop.c:645: sShopBuyMenuTextColors[COLORID_ITEM_LIST] (background 0 transparent),
  // NOT COLORID_NORMAL (background 1 = the "prices on white background" bug).
  AddTextPrinterParameterized3(windowId, FONT_NARROW, x, y, COLORID_ITEM_LIST, TEXT_SKIP_DRAW, gStringVar4);
}

// ─── Task_BuyMenu (1:1 shop.c:964) — gTasks task, dispatch of the substates ────
function Task_BuyMenu(_task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (rt.gPaletteFade.active) return;
  const newKeys = rt.gMain.newKeys as number;
  switch (sSubState) {
    case 'buy_list':           _tickBuyMenu(); break;
    case 'buy_qty':            _tickBuyQuantity(newKeys); break;
    case 'buy_after_purchase': _tickAfterItemPurchase(newKeys); break;
  }
}

function _tickBuyMenu(): void {
  const sel = ListMenu_ProcessInput(sListTaskId);
  if (sel === LIST_NOTHING_CHOSEN) return;
  if (sel === LIST_CANCEL) {
    PlaySE(Songs.SE_SELECT);
    _exitBuyMenu();
    return;
  }
  PlaySE(Songs.SE_SELECT);
  sSelectedIndex = sel;
  sSelectedKey = sItemList[sel];
  // 1:1 shop.c:984: ClearWindowTilemap(WIN_ITEM_DESCRIPTION) — hides the description (the
  // message will take the bottom). Restored by _buyReturnToItemList. (Scroll arrows + grey cursor
  // = not ported, outside the 5 bugs.)
  if (sDescWindowId >= 0) ClearWindowTilemap(sDescWindowId);
  // 1:1 shop.c:989: GetItemPrice(itemId) >> IsPokeNewsActive(POKENEWS_SLATEPORT).
  sTotalCost = GetItemPrice(sSelectedKey) >> (IsPokeNewsActive(POKENEWS_SLATEPORT) ? 1 : 0);
  if (!IsEnoughMoney(sTotalCost)) {
    _displayMessage(getString('gText_YouDontHaveMoney'), _buyReturnToItemList);
    return;
  }
  setStringVar(1, GetItemName(sSelectedKey));
  const tpl = (GetItemPocket(sSelectedKey) === 'POCKET_TM_HM')
    ? getString('gText_Var1CertainlyHowMany2')
    : getString('gText_Var1CertainlyHowMany');
  StringExpandPlaceholders(gStringVar4, tpl);
  // 1:1 shop.c:1009: BuyMenuDisplayMessage(gText_Var1CertainlyHowMany, Task_BuyHowManyDialogueInit).
  // The message ANIMATES; when it is done, the continuation draws the quantity windows (the
  // message STAYS = that is the "stickiness", not a special case).
  _displayMessage(gStringVar4, _buyHowManyDialogueInit);
}

// ─── Task_BuyHowManyDialogueInit (1:1 shop.c:1030) — continuation of the message ─
function _buyHowManyDialogueInit(): void {
  // 1:1 shop.c:1034: u16 quantityInBag = CountTotalItemQuantityInBag(tItemId);
  const quantityInBag = CountTotalItemQuantityInBag(sSelectedKey);
  // 1:1 shop.c:1037: DrawStdFrameWithCustomTileAndPalette(WIN_QUANTITY_IN_BAG, FALSE, 1, 13).
  sBagQtyWindowId = _addBuyStdWindow(WIN_QUANTITY_IN_BAG);
  // 1:1 decomp shop.c:1038: ConvertIntToDecimalStringN(STR_CONV_MODE_RIGHT_ALIGN,
  // MAX_ITEM_DIGITS+1=4) → number right-aligned with CHAR_SPACER padding. "IN BAG:    4".
  setStringVar(1, String(quantityInBag).padStart(4, CHAR_SPACER_STR));
  StringExpandPlaceholders(gStringVar4, getString('gText_InBagVar1'));
  AddTextPrinterParameterized3(sBagQtyWindowId, FONT_NORMAL, 0, 1, TEXT_COLOR_SET, TEXT_SKIP_DRAW, gStringVar4);
  sQuantity.value = 1;
  // 1:1 shop.c:1042: DrawStdFrameWithCustomTileAndPalette(WIN_QUANTITY_PRICE, FALSE, 1, 13).
  sPriceQtyWindowId = _addBuyStdWindow(WIN_QUANTITY_PRICE);
  // 1:1 shop.c:1046: maxQuantity = GetMoney() / sShopData->totalCost — totalCost is
  // already the unit price, PokéNews-discounted, set at select (shop.c:989).
  sMaxQuantity = Math.min(Math.floor(GetMoney() / sTotalCost), MAX_BAG_ITEM_CAPACITY);
  _buyMenuPrintItemQuantityAndPrice();
  ScheduleBgCopyTilemapToVram(0);  // 1:1 shop.c:1044: flush the quantity frames.
  sSubState = 'buy_qty';
}

function _buyMenuPrintItemQuantityAndPrice(): void {
  FillWindowPixelBuffer(sPriceQtyWindowId, 0x11);
  // 1:1 decomp shop.c:1188: ConvertIntToDecimalStringN(STR_CONV_MODE_LEADING_ZEROS,
  // BAG_ITEM_CAPACITY_DIGITS=2) → "01" (not "1").
  setStringVar(1, String(sQuantity.value).padStart(2, '0'));
  StringExpandPlaceholders(gStringVar4, getString('gText_xVar1') ?? '×{STR_VAR_1}');
  AddTextPrinterParameterized3(sPriceQtyWindowId, FONT_NORMAL, 0, 1, TEXT_COLOR_SET, TEXT_SKIP_DRAW, gStringVar4);
  setStringVar(1, String(sTotalCost));
  StringExpandPlaceholders(gStringVar4, getString('gText_PokedollarVar1') ?? "¥{STR_VAR_1}");
  const x = GetStringRightAlignXOffset(gStringVar4, 78, FONT_NORMAL);
  AddTextPrinterParameterized3(sPriceQtyWindowId, FONT_NORMAL, x, 1, TEXT_COLOR_SET, TEXT_SKIP_DRAW, gStringVar4);
}

// ─── Task_BuyHowManyDialogueHandleInput (1:1 shop.c:1056) ───────────────────
function _tickBuyQuantity(newKeys: number): void {
  if (AdjustQuantityAccordingToDPadInput(sQuantity, sMaxQuantity)) {
    // 1:1 shop.c:1062: (GetItemPrice(tItemId) >> IsPokeNewsActive(POKENEWS_SLATEPORT)) * tItemCount.
    sTotalCost = (GetItemPrice(sSelectedKey) >> (IsPokeNewsActive(POKENEWS_SLATEPORT) ? 1 : 0)) * sQuantity.value;
    _buyMenuPrintItemQuantityAndPrice();
    return;
  }
  if (newKeys & A_BUTTON) {
    PlaySE(Songs.SE_SELECT);
    _removeWindow(() => sPriceQtyWindowId, v => (sPriceQtyWindowId = v));
    _removeWindow(() => sBagQtyWindowId, v => (sBagQtyWindowId = v));
    if (sListWindowId >= 0) PutWindowTilemap(sListWindowId);  // 1:1 shop.c:1074
    setStringVar(1, GetItemName(sSelectedKey));
    setStringVar(2, String(sQuantity.value));
    setStringVar(3, String(sTotalCost));
    StringExpandPlaceholders(gStringVar4, getString('gText_Var1AndYouWantedVar2'));
    // 1:1 shop.c:1078: BuyMenuDisplayMessage(gText_Var1AndYouWantedVar2, BuyMenuConfirmPurchase).
    _displayMessage(gStringVar4, _buyMenuConfirmPurchase);
    return;
  }
  if (newKeys & B_BUTTON) {
    PlaySE(Songs.SE_SELECT);
    _removeWindow(() => sPriceQtyWindowId, v => (sPriceQtyWindowId = v));
    _removeWindow(() => sBagQtyWindowId, v => (sBagQtyWindowId = v));
    _buyReturnToItemList();
  }
}

// ─── BuyMenuConfirmPurchase (1:1 shop.c:1092) — via the shared primitive ────
// 1:1 decomp `sShopPurchaseYesNoFuncs = { BuyMenuTryMakePurchase, BuyMenuReturnToItemList }`.
// Our callbacks FIRST RESTORE the marker `gTasks[sBuyTaskId].func = Task_BuyMenu` (which
// CreateYesNoMenuWithCallbacks had repointed to Task_CallYesOrNoCallback), then carry on
// (the rest sets the substate). This is the 1:1 marker hand-off — no more home-made yes/no dispatch.
const sShopPurchaseYesNoFuncs: YesNoFuncTable = {
  yesFunc: () => { _restoreBuyTaskFunc(); _buyMenuTryMakePurchase(); },
  noFunc:  () => { _restoreBuyTaskFunc(); _buyReturnToItemList(); },
};

function _restoreBuyTaskFunc(): void {
  const rt = getRuntime();
  if (rt && sBuyTaskId >= 0) rt.gTasks[sBuyTaskId].func = Task_BuyMenu;
}

function _buyMenuConfirmPurchase(): void {
  // 1:1 shop.c:1092: CreateYesNoMenuWithCallbacks(taskId, &template, 1,0,0, 1, 13, funcs).
  // The primitive creates the YES/NO box + repoints gTasks[sBuyTaskId].func to
  // Task_CallYesOrNoCallback (= the yes/no handles itself, no more 'buy_confirm' substate).
  CreateYesNoMenuWithCallbacks(sBuyTaskId, WIN_YESNO, 1, 0, 0, BUY_FRAME_TILE, BUY_FRAME_PAL, sShopPurchaseYesNoFuncs);
}

// ─── purchase history (Smart Shopper TV) ──────────────────────────────────

/** 1:1 decomp `EWRAM_DATA struct ItemSlot gMartPurchaseHistory[SMARTSHOPPER_NUM_ITEMS]`
 *  (shop.c:113) — purchases of the current mart session, read by the TV show Smart
 *  Shopper (tv.c SmartShopper_BeforeInterview). itemId = item key ('ITEM_X') or 0. */
export const gMartPurchaseHistory: Array<{ itemId: string | number; quantity: number }> =
  Array.from({ length: 3 /* SMARTSHOPPER_NUM_ITEMS */ }, () => ({ itemId: 0, quantity: 0 }));
let sPurchaseHistoryId = 0;

/** 1:1 decomp `ClearItemPurchases` (shop.c:1211). */
function ClearItemPurchases(): void {
  sPurchaseHistoryId = 0;
  for (const s of gMartPurchaseHistory) { s.itemId = 0; s.quantity = 0; }
}

/** 1:1 decomp `RecordItemPurchase(taskId)` (shop.c:1217) — tItemId/tItemCount =
 *  our sSelectedKey/sQuantity (task data → module state, shop.ts adaptation). */
function RecordItemPurchase(): void {
  for (let i = 0; i < gMartPurchaseHistory.length; i++) {
    if (gMartPurchaseHistory[i].itemId === sSelectedKey && gMartPurchaseHistory[i].quantity !== 0) {
      if (gMartPurchaseHistory[i].quantity + sQuantity.value > 255)
        gMartPurchaseHistory[i].quantity = 255;
      else
        gMartPurchaseHistory[i].quantity += sQuantity.value;
      return;
    }
  }
  if (sPurchaseHistoryId < gMartPurchaseHistory.length) {
    gMartPurchaseHistory[sPurchaseHistoryId].itemId = sSelectedKey;
    gMartPurchaseHistory[sPurchaseHistoryId].quantity = sQuantity.value;
    sPurchaseHistoryId++;
  }
}

// ─── BuyMenuTryMakePurchase (1:1 shop.c:1097) — YES callback of the yes/no ───────
function _buyMenuTryMakePurchase(): void {
  if (sListWindowId >= 0) PutWindowTilemap(sListWindowId);  // 1:1 shop.c:1101
  if (AddBagItem(sSelectedKey, sQuantity.value)) {
    // 1:1: BuyMenuDisplayMessage(gText_HereYouGoThankYou, BuyMenuSubtractMoney). The money is
    // removed AFTER the printing of "Here you go! Thank you very much." (= continuation = SE_SHOP cha-ching).
    _displayMessage(getString('gText_HereYouGoThankYou'), _buyMenuSubtractMoney);
    RecordItemPurchase();  // 1:1 shop.c:1108
  } else {
    _displayMessage(getString('gText_NoMoreRoomForThis'), _buyReturnToItemList);
  }
}

// ─── BuyMenuSubtractMoney (1:1 shop.c:1131) — continuation of "Here you go!" ─────
function _buyMenuSubtractMoney(): void {
  IncrementGameStat(GAME_STAT_SHOPPED);
  RemoveMoney(sTotalCost);
  PlaySE(Songs.SE_SHOP);
  // 1:1 shop.c:1136: PrintMoneyAmountInMoneyBox(WIN_MONEY, GetMoney(...), 0) — WITHOUT
  // FillWindowPixelBuffer (the decomp does not put one). The money field is fixed-width (6+¥) and
  // the text printer repaints ITS background; the rest of the interior (white, set by the frame at the
  // initial draw) stays intact. A FillWindowPixelBuffer(0) here made the part of the box not covered
  // by the digits transparent (invisible) (regression spotted at the money update).
  PrintMoneyAmountInMoneyBox(sMoneyWindowId, GetMoney(), 0);
  CopyWindowToVram(sMoneyWindowId, 2 /* COPYWIN_GFX */);
  // 1:1: gTasks[taskId].func = Task_ReturnToItemListAfterItemPurchase (waits for A/B).
  sSubState = 'buy_after_purchase';
}

// ─── Task_ReturnToItemListAfterItemPurchase (1:1 shop.c:1144) ───────────────
function _tickAfterItemPurchase(newKeys: number): void {
  if (!(newKeys & (A_BUTTON | B_BUTTON))) return;
  PlaySE(Songs.SE_SELECT);
  // 1:1: buying 10+ Poké Balls → a free Premier Ball.
  if (sSelectedKey === 'ITEM_POKE_BALL' && sQuantity.value >= 10 && AddBagItem('ITEM_PREMIER_BALL', 1)) {
    _displayMessage(getString('gText_ThrowInPremierBall'), _buyReturnToItemList);
  } else {
    _buyReturnToItemList();
  }
}

// ─── BuyMenuReturnToItemList (1:1 shop.c:1169) ──────────────────────────────
function _buyReturnToItemList(): void {
  // 1:1 decomp BuyMenuReturnToItemList (shop.c:1169): re-shows the list AND the
  // DESCRIPTION, covered by the message / the buy screen ("IN BAG:"). Without the
  // PutWindowTilemap(WIN_ITEM_DESCRIPTION), the description disappeared after a
  // round trip (user bug: "the item info is missing").
  _clearMessage();
  if (sListWindowId >= 0) PutWindowTilemap(sListWindowId);
  if (sDescWindowId >= 0) PutWindowTilemap(sDescWindowId);
  ScheduleBgCopyTilemapToVram(0);
  sSubState = 'buy_list';
}

// ─── ExitBuyMenu (1:1 shop.c:1193) → fade + return to OW + re-show shop menu ─
function _exitBuyMenu(): void {
  FadeScreen(FADE_TO_BLACK, 0);
  // Task_ExitBuyMenu waits for the fade then cleanup + return to OW. Task_BuyMenu is destroyed
  // below → the substate becomes inert until the shop menu is re-opened (no need to park).
  const rt = getRuntime();
  if (!rt) return;
  // Replaces Task_BuyMenu with a fade-wait task.
  if (sBuyTaskId >= 0) { DestroyTask(sBuyTaskId); sBuyTaskId = -1; }
  sBuyTaskId = CreateTask(Task_ExitBuyMenu, 8);
}

function Task_ExitBuyMenu(_task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (rt.gPaletteFade.active) return;
  // Cleanup buy menu windows + list + icon + MONEY label + money box (WIN_MONEY).
  if (sListTaskId >= 0) { DestroyListMenuTask(sListTaskId); sListTaskId = -1; }
  _removeBuyMenuItemIcon();
  RemoveMoneyLabelObject();
  _removeWindow(() => sMoneyWindowId, v => (sMoneyWindowId = v));
  _removeWindow(() => sListWindowId, v => (sListWindowId = v));
  _removeWindow(() => sDescWindowId, v => (sDescWindowId = v));
  _removeWindow(() => sBagQtyWindowId, v => (sBagQtyWindowId = v));
  _removeWindow(() => sPriceQtyWindowId, v => (sPriceQtyWindowId = v));
  _clearMessage();
  if (sBuyTaskId >= 0) { DestroyTask(sBuyTaskId); sBuyTaskId = -1; }
  // 1:1 decomp `ExitBuyMenu`/`Task_ExitBuyMenu` (shop.c:1193/1200):
  // gFieldCallback = MapPostLoadHook_ReturnToShopMenu; SetMainCallback2(CB2_ReturnToField).
  // Rebuilds the OW, then the hook (fade-in + Task_ReturnToShopMenu) displays "Is there anything
  // else I can help you with?" BEFORE re-showing the shop menu. sShopOpen stays true → the
  // script stays blocked.
  (globalThis as Record<string, unknown>).gFieldCallback = MapPostLoadHook_ReturnToShopMenu;
  rt.gMain.state = 0;
  rt.SetMainCallback2(CB2_ReturnToFieldLocal_Manual);
}

// ─── MapPostLoadHook_ReturnToShopMenu (1:1 shop.c:462) ──────────────────────
/** 1:1 decomp `MapPostLoadHook_ReturnToShopMenu` (shop.c:462): set as gFieldCallback
 *  by CB2_ExitSellMenu / Task_ExitBuyMenu, run by RunFieldCallback on the return to OW.
 *  Fades in from black then creates the task Task_ReturnToShopMenu. Port pattern gFieldCallback →
 *  CreateTask (the runtime passes the DecompTask OBJECT → wrap t.taskId; precedent
 *  decoration.ts FieldCB_InitDecorationItemsWindow:1809). */
function MapPostLoadHook_ReturnToShopMenu(): void {
  FadeInFromBlack();
  CreateTask((t: DecompTask) => Task_ReturnToShopMenu(t.taskId), 8);
}

// ─── Task_ReturnToShopMenu (1:1 shop.c:468) — after return to the field ───────
/** 1:1 decomp `Task_ReturnToShopMenu(taskId)` (shop.c:468): gate IsWeatherNotFadingIn, then
 *  displays the exit message via the REAL DisplayItemMessageOnField (window 0), continuation
 *  = ShowShopMenuAfterExitingBuyOrSellMenu. Decor shop DECOR2 → "Can I help you with anything else?";
 *  otherwise (Pokémart) → "Is there anything else I can help you with?". */
function Task_ReturnToShopMenu(taskId: number): void {
  if (IsWeatherNotFadingIn() === true) {
    if (sMartType === MART_TYPE_DECOR2)
      DisplayItemMessageOnField(taskId, getString('gText_CanIHelpWithAnythingElse'), (t) => ShowShopMenuAfterExitingBuyOrSellMenu(t.taskId));
    else
      DisplayItemMessageOnField(taskId, getString('gText_AnythingElseICanHelp'), (t) => ShowShopMenuAfterExitingBuyOrSellMenu(t.taskId));
  }
}

// ─── ShowShopMenuAfterExitingBuyOrSellMenu (1:1 shop.c:479) ─────────────────
/** 1:1 decomp `ShowShopMenuAfterExitingBuyOrSellMenu(taskId)` (shop.c:479): re-creates the
 *  Buy/Sell/Quit menu (CreateShopMenu = _createShopMenu) then destroys the task. */
function ShowShopMenuAfterExitingBuyOrSellMenu(taskId: number): void {
  _createShopMenu(sMartType);
  DestroyTask(taskId);
}


// ─── Dev exposure (deterministic probe) ─────────────────────────────────────
{
  const _g = globalThis as Record<string, unknown>;
  _g.__GetMartItemList = GetMartItemList;
  _g.__InitMartLists = InitMartLists;
  _g.__shopState = () => ({ open: sShopOpen, sub: sSubState, count: sItemCount, sel: sSelectedKey, qty: sQuantity.value, cost: sTotalCost });
  _g.__OpenPokemart = OpenPokemart; // debug hook (= __shopState): open a Mart at runtime to test buy/sell
}

// 1:1 net-effect: preloads the table on import (= boot via scrcmd.ts).
void InitMartLists();
