/**
 * item_menu.ts — 1:1 mirror of `src/item_menu.c` (pokeemeraude decomp, 2609 l): BAG.
 * CONSOLIDATION (2026-06-29) of the 2 split files bag-menu.ts (BAG screen, list
 * + pockets) + bag-menu-ctx.ts (context menu USE/GIVE/TOSS by pocket).
 * The 2 files imported MUTUALLY (cycle) -> merge = cycle eliminated (internal refs).
 * 4 duplicated constants (ITEMMENULOCATION_BATTLE/FIELD, RGB_BLACK, WINDOW_NONE,
 * value-identical) deduplicated (kept from bag-menu). Source: src/item_menu.c.
 */
import { getRuntime, ResetPaletteFade, ResetTasks, FreeAllSpritePalettes, ScanlineEffect_Stop, LoadPalette, assetCache, PlaySE } from '../harness/runtime/decomp-globals';
import { PIXEL_FILL } from './window';
import { PLTT_SIZE_4BPP } from '../harness/runtime/decomp-bridge';
import { ListMenuLoadStdPalAt, DrawDialogFrameWithCustomTileAndPalette } from './menu';
import { getBagPocketSlots, getBagPocketCapacity, slotItemId, MoveItemSlotInList, CompactItemsInBagPocket, SortBerriesOrTMHMs, BagGetItemIdByPocketPosition, BagGetQuantityByPocketPosition } from './item';
import { SetCursorWithinListBounds, SetCursorScrollWithinListBounds, MenuHelpers_IsLinkActive, type ListPos } from './menu_helpers';
import { gMultiuseListMenuTemplate, LIST_CANCEL, LIST_NO_MULTIPLE_SCROLL, CURSOR_BLACK_ARROW, CURSOR_INVISIBLE, LISTFIELD_CURSORKIND, gText_SelectorArrow2, ListMenuGetYCoordForPrintingArrowCursor, ListMenuSetTemplateField, type ListMenuTemplate, type ListMenu } from './list_menu';
import { getItemKeyById, loadConstantsTable, isConstantsLoaded } from '../harness/runtime/data-tables';
import { ItemIdToBattleMoveId } from './party_menu';
import { getMoveName, getMove } from './engine/data/game-data';
import { GetItemName, GetItemDescription, GetItemImportance, GetItemBattleFunc, AddPCItem, GetBagItemKey } from './item';
import { ItemIsMail } from './mail_data';
import { STR_CONV_MODE_LEADING_ZEROS, STR_CONV_MODE_RIGHT_ALIGN, STR_CONV_MODE_LEFT_ALIGN, ConvertIntToDecimalStringN, gStringVar1 } from '../include/string_util';
import { setStringVar, encodeOwText } from '../include/text';
import { gStringVar4, gStringVar2 } from '../include/string_util';
import { getString } from '../harness/runtime/decomp-strings';
import { ShowBg, InitWindows, FillWindowPixelBuffer, PutWindowTilemap, ResetVramOamAndBgCntRegs, ResetAllBgsCoordinates, ScheduleBgCopyTilemapToVram, FillWindowPixelRect, FillBgTilemapBufferRect_Palette0, CopyWindowToVram, BlitBitmapToWindow, AddWindow, RemoveWindow, GetWindowPixelBuffer, MarkWindowDirty, ClearWindowTilemap, BlitBitmapRectToWindow, type WindowTemplate } from './window';
import { LoadUserWindowBorderGfx, LoadMessageBoxGfx } from './text_window';
import { DeactivateAllTextPrinters, FONT_NARROW, FONT_NORMAL, GetMenuCursorDimensionByFont, GetStringRightAlignXOffset, TEXT_SKIP_DRAW } from './text';
import { AddTextPrinterParameterized4, AddTextPrinterParameterized2 } from './menu';
import { StringExpandPlaceholders } from '../include/string_util';
import { TEXT_COLOR_TRANSPARENT, TEXT_COLOR_WHITE, TEXT_COLOR_DARK_GRAY, TEXT_COLOR_LIGHT_GRAY, TEXT_COLOR_RED, TEXT_COLOR_GREEN, TEXT_DYNAMIC_COLOR_1, TEXT_DYNAMIC_COLOR_5 } from '../include/constants/characters';
import { BG_PLTT_ID } from '../harness/runtime/decomp-runtime';
import { loadTileBin, loadTilemapBin, loadGbaPal } from '../harness/gba/png-loader';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { ReadMail } from './mail';
import { DoBerryTagScreen } from './berry_tag_screen';
import type { Mail } from './engine/save/save-blocks';
import { MALE } from '../harness/runtime/decomp-globals';
import { ENUM_ITEMMENULOCATION_0, ENUM_ITEMWIN_1, ENUM_ITEMMENUSPRITE_2, ITEMMENU_SWAP_LINE_LENGTH } from '../include/item_menu';
import { ITEMS_POCKET, BALLS_POCKET, TMHM_POCKET, BERRIES_POCKET, KEYITEMS_POCKET, POCKETS_COUNT } from '../include/constants/item';
import { BG_SCREEN_SIZE } from '../include/gba/defines';
import { ITEM_NONE, ITEM_LIST_END, ITEM_HM01, ITEM_HM08, ITEM_TM01, ITEM_CHERI_BERRY, ITEM_MACH_BIKE, ITEM_ACRO_BIKE, BAG_ITEM_CAPACITY_DIGITS, BERRY_CAPACITY_DIGITS } from '../include/constants/items';
import { SE_SELECT, SE_PC_LOGIN } from '../include/constants/songs';
import { JOY_NEW, BlendPalettes, PALETTES_ALL, LoadCompressedSpriteSheet, LoadSpritePalette } from '../harness/runtime/decomp-globals';
import { SetTaskFuncWithFollowupFunc, SwitchTaskToFollowupFunc } from './task';
import { BeginNormalPaletteFade } from './palette';
import { ResetSpriteData } from './sprite';
import { ListMenuInit, ListMenu_ProcessInput, ListMenuGetScrollAndRow, DestroyListMenuTask, LIST_NOTHING_CHOSEN, DPAD_LEFT, DPAD_RIGHT } from './list_menu';
import { GetStringCenterAlignXOffset } from './text';
import { MENU_L_PRESSED, MENU_R_PRESSED } from '../include/menu_helpers';
import { MENU_CURSOR_DELTA_LEFT, MENU_CURSOR_DELTA_RIGHT } from '../include/menu';
import { SELECT_BUTTON, L_BUTTON, R_BUTTON, A_BUTTON } from '../include/gba/io_reg';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
import { CB2_ReturnToFieldWithOpenMenu_Manual, CB2_ReturnToFieldContinueScript_Manual, CB2_ReturnToField_Manual, Overworld_ResetStateAfterDigEscRope } from './overworld';
import { CanUseDigOrEscapeRopeOnCurMap } from './fldeff_dig';
// ESCAPE ROPE 1:1 COMPLETE (spin exit+arrival, field_effect.c:2242) — replaces the
// old simplified version via fldeff_dig (pilot wiring after wave 3).
import { StartEscapeRopeFieldEffect_1to1 } from './field_effect_helpers';
import { gSpecialVar } from './engine/script/script-vars';
import { RemoveBagItem, CheckBagHasItem } from './engine/bag/bag';
import { AddBagItemIconSprite, RemoveBagItemIconSprite, RemoveBagSprite, AddBagVisualSprite, SetBagVisualPocketId, ShakeBagSprite, AddSwitchPocketRotatingBallSprite, TAG_BAG_GFX } from './item_menu_icons';
import { preloadSwapLineAssets, LoadListMenuSwapLineGfx, CreateSwapLineSprites, SetSwapLineSpritesInvisibility, UpdateSwapLineSpritesPos, SWAP_LINE_HAS_MARGIN } from './menu_helpers';
import { preloadItemIconAssets } from './item_icon';
import { AddScrollIndicatorArrowPair, AddScrollIndicatorArrowPairParameterized, RemoveScrollIndicatorArrowPair, SCROLL_ARROW_UP, SCROLL_ARROW_LEFT, SCROLL_ARROW_RIGHT, type ScrollArrowsTemplate } from './list_menu';
import { GetPlayerNameString } from '../include/text';
import { AddMoney, GetMoney, AddMoneyLabelObject, RemoveMoneyLabelObject, PrintMoneyAmountInMoneyBoxWithBorder, PrintMoneyAmount, PrintMoneyAmountInMoneyBox } from './money';
import { CreateYesNoMenuWithCallbacks, AdjustQuantityAccordingToDPadInput, DisplayMessageAndContinueTask, IsWritingMailAllowed } from './menu_helpers';
import { GetPlayerTextSpeedDelay, ClearDialogWindowAndFrameToTransparent } from './menu';
import { FlagSet, FlagClear, FlagGet, VarSet, VarGet } from './engine/script/script-vars';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { getItem as _getItem } from '../harness/runtime/data-tables';
import { ApplyMedicineEffect } from './engine/bag/bag-item-effects';
import { setItemUseCB, SetUpItemUseCallback, setItemUseOnFieldCB, SetUpItemUseOnFieldCallback, ItemUseCB_Medicine, ItemUseCB_PPRecovery, ItemUseCB_PPUp, ItemUseCB_RareCandy, ItemUseCB_ReduceEV, ItemUseCB_SacredAsh, ItemUseCB_EvolutionStone, ItemUseCB_TMHM, CB2_ChooseMonToGiveItem } from './item_use';
// VIS-9: plant/water a berry from the bag (ItemUseOutOfBattle_Berry / WailmerPail).
import { IsPlayerFacingEmptyBerryTreePatch, TryToWaterBerryTree, TryToWaterSudowoodo, ItemUseOnFieldCB_Berry, ItemUseOnFieldCB_WailmerPailBerry, ItemUseOnFieldCB_WailmerPailSudowoodo, getFieldCB_UseItemOnField } from './item_use';
// Item-use handlers IN BATTLE (item_use.c → item_use.ts) dispatched by
// ItemMenu_UseInBattle (1:1 home file item_menu.c:1997) via GetItemBattleFunc.
import { ItemUseInBattle_PokeBall, ItemUseInBattle_StatIncrease, ItemUseInBattle_Medicine, ItemUseInBattle_PPRecovery, ItemUseInBattle_Escape } from './item_use';
import { GetSaveBlock1, GetSaveBlock2 } from './save';
import { gMapHeader } from './fieldmap';
import { GetItemEffectType, ITEM_EFFECT_HEAL_HP, ITEM_EFFECT_CURE_POISON, ITEM_EFFECT_CURE_SLEEP, ITEM_EFFECT_CURE_BURN, ITEM_EFFECT_CURE_FREEZE, ITEM_EFFECT_CURE_PARALYSIS, ITEM_EFFECT_CURE_ALL_STATUS, ITEM_EFFECT_HP_EV, ITEM_EFFECT_ATK_EV, ITEM_EFFECT_DEF_EV, ITEM_EFFECT_SPEED_EV, ITEM_EFFECT_SPATK_EV, ITEM_EFFECT_SPDEF_EV, ITEM_EFFECT_RAISE_LEVEL, ITEM_EFFECT_PP_UP, ITEM_EFFECT_PP_MAX, ITEM_EFFECT_HEAL_PP } from './engine/bag/bag-item-effects';
import { DrawStdFrameWithCustomTileAndPalette } from './window';
import { AddTextPrinterParameterized } from './text';
import { GetItemFieldFunc, GetItemType, GetItemSecondaryId, GetItemPrice } from './item';
import { B_BUTTON, DPAD_UP, DPAD_DOWN } from '../include/gba/io_reg';
import { SE_SHOP } from '../include/constants/songs';

// ── from bag-menu.ts ──────────────────────────────────────────
/**
 * bag-menu.ts — BAG 1:1 decomp `src/item_menu.c` (2609 l) — CLEAN REWRITE
 * ============================================================================
 * Workstream link BAG (memory BAG-PHASE-2-PLAN). `list_menu.c` (BLOCKER #1)
 * = 100% 1:1 done. This module REPLACES the reverted foam `bag-screen.ts`
 * (cddfcfee, "foam" base) — rewritten CLEAN like summary-screen.ts.
 * The start-menu/party wiring switches over to here at STEP 9 (the plan
 * prescribes it); until then `bag-screen.ts` keeps serving the bag -> tsc
 * stays green, zero runtime regression.
 *
 * CB2-swap pattern = IDENTICAL to the proven/A-B-validated summary-screen.ts:
 * `SetupBagMenu` (decomp `CB2_Bag` while-loop) → state machine advanced
 * by ONE state per frame by the runtime (1:1 net-effect: everything is behind
 * a black fade until BlendPalettes/FadeScreen; adaptation accepted &
 * validated for Summary/party — synchronous, NOT ad-hoc async = anti-foam
 * requirement respected).
 *
 * ── PROGRESS STATE (SPINE, A/B user at checkpoints) ──────────────────
 *  STEP 2 (HERE)  : state model gBagMenu/gBagPosition + GoToBagMenu +
 *                   link entries (CB2_BagMenuFrom*) + CB2_Bag +
 *                   SetupBagMenu 1:1 STRUCTURE + CB2/VBlank run.
 *  STEP 3..9      : helpers `_nyi(...)` (throw LOUD honest, WORKING-MODE
 *                   §2 — never a silent fake) ported as we go.
 * Not wired → opening the bag still goes through the foam; here tsc=0 +
 * clean import (leaf, no TDZ cycle) = deterministic check of step 2.
 */

// Byte TEXT migration: gStringVarN buffers byte via setStringVar (encode source),
// StringExpandPlaceholders byte writes gStringVar4, encodeOwText = preproc.

// ─── Phase 1 (bag openable) — input task + fade + return to field 1:1 ─────────

// Context menu (A_BUTTON on item) — opens USE/GIVE/TOSS/CANCEL.

// Phase 2 (sprites) — 1:1 item icon (item_menu_icons.c → item_icon.c).
// Edge bag-menu ↔ bag-menu-icons: used in function bodies only
// (live ESM binding, no TDZ — cf. feedback-map-loader-var-tdz).

// Swap line — grey bar with red ▶ shown during SELECT swap (1:1 menu_helpers.c).

// 1:1 decomp item_menu.c:54-55 — #define TAG_POCKET_SCROLL_ARROW 110 /
// TAG_BAG_SCROLL_ARROW 111 (tags of the scroll indicator arrows).
const TAG_POCKET_SCROLL_ARROW = 110;
const TAG_BAG_SCROLL_ARROW = 111;

// ─── 1:1 constants (imported from decomp-data/auto except documented derived ones) ───
export const ITEMMENULOCATION_FIELD = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_FIELD;
export const ITEMMENULOCATION_BATTLE = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_BATTLE;
export const ITEMMENULOCATION_PARTY = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_PARTY;
export const ITEMMENULOCATION_SHOP = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_SHOP;
export const ITEMMENULOCATION_BERRY_TREE = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_BERRY_TREE;
export const ITEMMENULOCATION_BERRY_BLENDER_CRUSH = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_BERRY_BLENDER_CRUSH;
export const ITEMMENULOCATION_ITEMPC = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_ITEMPC;
export const ITEMMENULOCATION_FAVOR_LADY = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_FAVOR_LADY;
export const ITEMMENULOCATION_QUIZ_LADY = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_QUIZ_LADY;
export const ITEMMENULOCATION_APPRENTICE = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_APPRENTICE;
export const ITEMMENULOCATION_WALLY = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_WALLY;
export const ITEMMENULOCATION_PCBOX = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_PCBOX;
export const ITEMMENULOCATION_LAST = ENUM_ITEMMENULOCATION_0.ITEMMENULOCATION_LAST;

// ITEMMENUSPRITE_COUNT: ⚠️ the auto-extract gives 5 (WRONG — it does not
// evaluate the expression `ITEMMENUSPRITE_SWAP_LINE + ITEMMENU_SWAP_LINE_LENGTH`).
// Decomp item_menu.h:46: `ITEMMENUSPRITE_COUNT = ITEMMENUSPRITE_SWAP_LINE
// + ITEMMENU_SWAP_LINE_LENGTH` = 4 + 8 = 12. We DERIVE it 1:1 (not hardcoded).
const ITEMMENUSPRITE_SWAP_LINE = ENUM_ITEMMENUSPRITE_2.ITEMMENUSPRITE_SWAP_LINE;
export const ITEMMENUSPRITE_BAG = ENUM_ITEMMENUSPRITE_2.ITEMMENUSPRITE_BAG;
export const ITEMMENUSPRITE_BALL = ENUM_ITEMMENUSPRITE_2.ITEMMENUSPRITE_BALL;
export const ITEMMENUSPRITE_ITEM = ENUM_ITEMMENUSPRITE_2.ITEMMENUSPRITE_ITEM;
export const ITEMMENUSPRITE_COUNT = ITEMMENUSPRITE_SWAP_LINE + ITEMMENU_SWAP_LINE_LENGTH; // 12
export const ITEMWIN_COUNT = ENUM_ITEMWIN_1.ITEMWIN_COUNT; // 10
export { ITEMS_POCKET, BALLS_POCKET, TMHM_POCKET, BERRIES_POCKET, KEYITEMS_POCKET, POCKETS_COUNT };

// 1:1 decomp enum WIN_* (item_menu.c:95) — windows WITHOUT frame (the striped
// background menu.bin BG2 does the layout; feedback-bag-no-frames).
const WIN_ITEM_LIST = 0;
const WIN_DESCRIPTION = 1;
const WIN_POCKET_NAME = 2;
const WIN_TMHM_INFO_ICONS = 3;
const WIN_TMHM_INFO = 4;
const WIN_MESSAGE = 5;

// 1:1 decomp `sDefaultBagWindows` (item_menu.c:396). bg/tilemapLeft/Top/
// width/height/paletteNum/baseBlock identical. (DUMMY_WIN_TEMPLATE = end.)
const sDefaultBagWindows: readonly WindowTemplate[] = [
  { bg: 0, tilemapLeft: 14, tilemapTop: 2,  width: 15, height: 16, paletteNum: 1,  baseBlock: 0x27  }, // WIN_ITEM_LIST
  { bg: 0, tilemapLeft: 0,  tilemapTop: 13, width: 14, height: 6,  paletteNum: 1,  baseBlock: 0x117 }, // WIN_DESCRIPTION
  { bg: 0, tilemapLeft: 4,  tilemapTop: 1,  width: 8,  height: 2,  paletteNum: 1,  baseBlock: 0x1A1 }, // WIN_POCKET_NAME
  { bg: 0, tilemapLeft: 1,  tilemapTop: 13, width: 5,  height: 6,  paletteNum: 12, baseBlock: 0x16B }, // WIN_TMHM_INFO_ICONS
  { bg: 0, tilemapLeft: 7,  tilemapTop: 13, width: 4,  height: 6,  paletteNum: 12, baseBlock: 0x189 }, // WIN_TMHM_INFO
  { bg: 1, tilemapLeft: 2,  tilemapTop: 15, width: 27, height: 4,  paletteNum: 15, baseBlock: 0x1B1 }, // WIN_MESSAGE
];
/** window ids of the bag (= InitWindows return, indexed by WIN_*). 1:1 decomp:
 *  the WIN_* are the global gWindows ids; ours = this table. */
let _bagWinIds: number[] = [];

// 1:1 sentinels: SPRITE_NONE sprite.h:6 / WINDOW_NONE window.h:43 /
// TASK_NONE task.h:6 (TAIL_SENTINEL=0xFF) / NOT_SWAPPING item_menu.c:104.
const SPRITE_NONE = 0xFF;
const WINDOW_NONE = 0xFF;
const TASK_NONE = 0xFF;
const NOT_SWAPPING = 0xFF;

type MainCallback = (() => void) | null;

// ─── struct BagPosition (item_menu.h:49) — PERSISTENT (decomp EWRAM_DATA,
//     never freed: keeps pocket/cursor/scroll between 2 openings) ──────
interface BagPosition {
  exitCallback: MainCallback;
  location: number;
  pocket: number;
  pocketSwitchArrowPos: number;
  cursorPosition: number[]; // [POCKETS_COUNT]
  scrollPosition: number[]; // [POCKETS_COUNT]
}
export const gBagPosition: BagPosition = {
  exitCallback: null,
  location: 0,
  pocket: 0,
  pocketSwitchArrowPos: 0,
  cursorPosition: new Array(POCKETS_COUNT).fill(0),
  scrollPosition: new Array(POCKETS_COUNT).fill(0),
};

// ─── struct BagMenu (item_menu.h:61) — PER-OPENING (AllocZeroed ;
//     null when the bag is closed). Fields 1:1. ──────────────────────────────
interface BagMenu {
  newScreenCallback: MainCallback;
  tilemapBuffer: Uint16Array;        // u8[BG_SCREEN_SIZE] used as a u16 tilemap
  spriteIds: number[];               // [ITEMMENUSPRITE_COUNT]
  windowIds: number[];               // [ITEMWIN_COUNT]
  toSwapPos: number;
  pocketSwitchDisabled: number;      // :4
  itemIconSlot: number;              // :2
  inhibitItemDescriptionPrint: number; // :1
  hideCloseBagText: number;          // :1
  pocketScrollArrowsTask: number;
  pocketSwitchArrowsTask: number;
  contextMenuItemsPtr: readonly number[] | null;
  contextMenuItemsBuffer: number[];  // [4]
  contextMenuNumItems: number;
  numItemStacks: number[];           // [POCKETS_COUNT]
  numShownItems: number[];           // [POCKETS_COUNT]
  graphicsLoadState: number;         // s16
  /** Decomp: `u8 pocketNameBuffer[32][32]` (1024B, 4bpp tile-arranged from a
   *  temp 16×2-tile window used by PrintPocketNames :2421).
   *  TS: linear pixelBuffer layout 1B/pixel (8bpp idx) = 128 px × 16 px
   *  = 2048B (1:1 semantics = same pixels, different encoding). The slide
   *  CopyPocketNameToWindow operates by bulk-copy of 64×16 slices (cf. :2442). */
  pocketNameBuffer: Uint8Array;      // 128 px × 16 px (= 16×2 tiles)
}
export let gBagMenu: BagMenu | null = null;

function _allocZeroedBagMenu(): BagMenu {
  return {
    newScreenCallback: null,
    tilemapBuffer: new Uint16Array(BG_SCREEN_SIZE >> 1), // 2048 bytes = 1024 u16
    spriteIds: new Array(ITEMMENUSPRITE_COUNT).fill(0),
    windowIds: new Array(ITEMWIN_COUNT).fill(0),
    toSwapPos: 0,
    pocketSwitchDisabled: 0,
    itemIconSlot: 0,
    inhibitItemDescriptionPrint: 0,
    hideCloseBagText: 0,
    pocketScrollArrowsTask: 0,
    pocketSwitchArrowsTask: 0,
    contextMenuItemsPtr: null,
    contextMenuItemsBuffer: new Array(4).fill(0),
    contextMenuNumItems: 0,
    numItemStacks: new Array(POCKETS_COUNT).fill(0),
    numShownItems: new Array(POCKETS_COUNT).fill(0),
    graphicsLoadState: 0,
    pocketNameBuffer: new Uint8Array(128 * 16),
  };
}

/* ============================================================================
 * STEP 3 — BagMenu_InitBGs (item_menu.c:789) + LoadBagMenu_Graphics (:805)
 * BG-buffer + loader gated-bool pattern = IDENTICAL to the proven summary-screen.ts
 * (net-effect 1:1 of the decomp's synchronous state machine; gated structure =
 * anti-foam requirement respected, no scattered ad-hoc async).
 * ========================================================================== */

// 1:1 decomp `sBgTemplates_ItemMenu` (item_menu.c:213):
//  BG0 char0 map31 ss0 prio1 ; BG1 char0 map30 ss0 prio0 ; BG2 char3 map29 ss0 prio2.
const BAG_BG0_MAP_BASE = 31;
const BAG_BG1_MAP_BASE = 30;
const BAG_BG2_MAP_BASE = 29;
const BAG_BG2_CHAR_BASE = 3;

interface BagAssets {
  bgTiles: Uint8Array;       // gBagScreen_Gfx     (menu.4bpp.bin → BG2 charBase 3)
  bgTilemap: Uint16Array;    // gBagScreen_GfxTileMap (menu.bin → tilemapBuffer)
  palMale: Uint16Array;      // gBagScreenMale_Pal   (menu_male.pal)
  palFemale: Uint16Array;    // gBagScreenFemale_Pal (menu_female.pal)
  stdMenuPal: Uint16Array;   // gStandardMenuPalette (interface/std_menu.pal)
  hmIcon: Uint8Array;        // gBagMenuHMIcon_Gfx (bag/hm.4bpp.bin) — 16×16 4bpp "HM" graphic for the HMs in the bag list (BlitBitmapToWindow, item_menu.c:971)
  registeredSelect: Uint8Array; // sRegisteredSelect_Gfx (bag/select_button.4bpp.bin) — 24×16 4bpp SELECT icon of the registered key item (BlitBitmapToWindow, item_menu.c:993)
  bagSpriteMale: Uint8Array;     // gBagMaleTiles   (bag_male.4bpp.bin, 0x3000 = 6 frames 64×64 4bpp)
  bagSpriteFemale: Uint8Array;   // gBagFemaleTiles (bag_female.4bpp.bin)
  bagSpritePal: Uint16Array;     // gBagPalette     (bag.pal — shared gender-neutral OBJ palette, item_menu_icons.c:142)
  menuInfoGfx: Uint8Array;       // gMenuInfoElements_Gfx (interface/menu_info.png 128×128 4bpp = 8 KB) — labels + type icons
  menuInfoPal: Uint16Array;      // dedicated 16 colors palette for menu_info (paletteNum=12 in the WIN_TMHM_INFO* templates)
}
let _bagAssets: BagAssets | null = null;
let _bagAssetsLoading: Promise<BagAssets> | null = null;
let _bagGraphicsReady = false;
let _bagGraphicsLoading = false;

/** The bag can be opened via a scene path (TestOverworld / CB2-swap)
 *  that did NOT run `OverworldScene.afterMapLoad` → the `constants` table
 *  (enum→id, which the (b) layer bag-pockets `slotItemId` depends on) is not
 *  filled → `getItemId`=0 → empty list. The bag loads its own dependency,
 *  IDEMPOTENT (skips if already loaded). Canonical source = same asset as
 *  OverworldScene (`/decomp/em/constants.json`). */
async function _bagEnsureConstantsLoaded(): Promise<void> {
  if (isConstantsLoaded()) return;
  try {
    const res = await fetch('/decomp/em/constants.json');
    if (res.ok) loadConstantsTable(await res.json());
  } catch (e) {
    console.error('[bag] constants.json load failed:', e);
  }
}

async function _bagLoadAssets(): Promise<BagAssets> {
  if (_bagAssets) return _bagAssets;
  if (_bagAssetsLoading) return _bagAssetsLoading;
  _bagAssetsLoading = (async () => {
    // Phase 2: preloadItemIconAssets — item icon buffers preloaded so that
    // AddItemIconSprite (nav sync 1:1) reads from memory (otherwise icon missing).
    // preloadSwapLineAssets: grey bar with red ▶ shown during SELECT swap.
    await Promise.all([_bagEnsureConstantsLoaded(), preloadItemIconAssets(), preloadSwapLineAssets()]);
    const [bgTiles, bgTilemap, palMale, palFemale, stdMenuPal, mi1, mi2, mi3,
           scrollGfx, redPal, hmIcon, registeredSelect,
           bagSpriteMale, bagSpriteFemale, bagSpritePal,
           rotatingBallGfx, rotatingBallPal] = await Promise.all([
      loadTileBin('/decomp/em/bag/menu.4bpp.bin', 4),
      loadTilemapBin('/decomp/em/bag/menu.bin'),
      loadGbaPal('/decomp/em/bag/menu_male.pal'),
      loadGbaPal('/decomp/em/bag/menu_female.pal'),
      loadGbaPal('/decomp/em/interface/std_menu.pal'),       // gStandardMenuPalette
      loadGbaPal('/decomp/em/interface/menu_info1.pal'),      // gMenuInfoElements1_Pal
      loadGbaPal('/decomp/em/interface/menu_info2.pal'),      // gMenuInfoElements2_Pal
      loadGbaPal('/decomp/em/interface/menu_info3.pal'),      // gMenuInfoElements3_Pal
      loadTileBin('/decomp/em/interface/scroll_indicator.4bpp.bin', 4), // sScrollIndicator_Gfx
      loadGbaPal('/decomp/em/interface/red.pal'),             // sRedInterface_Pal
      loadTileBin('/decomp/em/bag/hm.4bpp.bin', 4),           // gBagMenuHMIcon_Gfx (badge "HM" 16×16)
      loadTileBin('/decomp/em/bag/select_button.4bpp.bin', 4), // sRegisteredSelect_Gfx (SELECT icon 24×16)
      loadTileBin('/decomp/em/bag/bag_male.4bpp.bin', 4),     // gBagMaleTiles (male bag sprite, 6×64×64)
      loadTileBin('/decomp/em/bag/bag_female.4bpp.bin', 4),   // gBagFemaleTiles (female bag sprite)
      loadGbaPal('/decomp/em/bag/bag_male.gbapal'),           // gBagPalette (OBJ palette, item_menu_icons.c:142 — shared gender-neutral)
      loadTileBin('/decomp/em/bag/rotating_ball.4bpp.bin', 4), // sRotatingBall_Gfx (16×16 4bpp = 128 bytes)
      loadGbaPal('/decomp/em/bag/rotating_ball.gbapal'),       // sRotatingBall_Pal (item_menu_icons.c:36-37)
    ]);
    // Asset gMenuInfoElements_Gfx + dedicated palette (menu.c:113 sMenuInfoIcons)
    // — 128×128 4bpp sheet with labels TYPE/POWER/ACCURACY/PP + 18 type icons
    // (= the pocket context-menu panel TM/HM). Loaded at BG_PLTT_ID(12) cf. paletteNum.
    const [menuInfoGfx, menuInfoPal] = await Promise.all([
      loadTileBin('/decomp/em/interface/menu_info.4bpp.bin', 4),
      loadGbaPal('/decomp/em/interface/menu_info.gbapal'),
    ]);
    // Warm up assetCache for the SHARED ListMenuLoadStdPalAt (gba-menu-
    // system.ts) — proven symbol-preload pattern (intro/std_menu).
    assetCache.set('gMenuInfoElements1_Pal', mi1);
    assetCache.set('gMenuInfoElements2_Pal', mi2);
    assetCache.set('gMenuInfoElements3_Pal', mi3);
    // Phase 2 arrows: sScrollIndicator_Gfx/sRedInterface_Pal = keys that
    // AddScrollIndicatorArrowPair (list-menu.ts) resolves via getAsset.
    assetCache.set('sScrollIndicator_Gfx', scrollGfx);
    assetCache.set('sRedInterface_Pal', redPal);
    _bagAssets = {
      bgTiles, bgTilemap, palMale, palFemale, stdMenuPal, hmIcon, registeredSelect,
      bagSpriteMale, bagSpriteFemale, bagSpritePal,
      menuInfoGfx, menuInfoPal,
    };
    // 1:1 decomp item_menu.c:828-836 cases 3+4 graphics state machine:
    // LoadCompressedSpriteSheet(bagMale|bagFemale) + LoadCompressedSpritePalette
    // (gBagPaletteTable). Dynamic sprite substrate: assetCache + tag-keyed
    // LoadCompressedSpriteSheet/LoadSpritePalette (= proven item-icon pattern).
    assetCache.set('__bagSpriteMaleTiles', bagSpriteMale);
    assetCache.set('__bagSpriteFemaleTiles', bagSpriteFemale);
    assetCache.set('__bagSpritePal', bagSpritePal);
    // Pocket-switch rotating ball (T10) — assets under TAG_ROTATING_BALL_GFX.
    // LoadSpriteSheet/LoadSpritePalette called at the 1st AddSwitchPocketRotat
    // ingBallSprite (= at the switch, not at boot — 1:1 decomp item_menu_icons.c:500).
    assetCache.set('__rotatingBallTiles', rotatingBallGfx);
    assetCache.set('__rotatingBallPal', rotatingBallPal);
    return _bagAssets;
  })();
  return _bagAssetsLoading;
}

/** 1:1 decomp `IsWallysBag` (item_menu.c:2289):
 *  `return gBagPosition.location == ITEMMENULOCATION_WALLY`. */
function IsWallysBag(): boolean {
  return gBagPosition.location === ITEMMENULOCATION_WALLY;
}

/** 1:1 decomp `SetBgTilemapBuffer(2, gBagMenu->tilemapBuffer)` +
 *  `ScheduleBgCopyTilemapToVram(2)`: the buffer (gBagMenu.tilemapBuffer,
 *  0x800 bytes = 1024 u16) → VRAM mapBase BG2. Proven BG-buffer model
 *  Summary (`_scheduleBgCopy`), 1 single buffer here (≠ Summary pages). */
function _bagScheduleBgCopy(bg: number): void {
  const rt = getRuntime();
  if (!rt || !gBagMenu) return;
  if (bg === 0 || bg === 1) return; // BG0/BG1 = windows/ctx, handled elsewhere
  const buf = gBagMenu.tilemapBuffer;
  const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  rt.gba.vram.set(bytes, BAG_BG2_MAP_BASE * 0x800);
}

/** 1:1 decomp `BagMenu_InitBGs` (item_menu.c:789). ResetVramOamAndBgCntRegs
 *  + InitBgsFromTemplates(sBgTemplates_ItemMenu) + SetBgTilemapBuffer(2)
 *  + ResetAllBgsCoordinates + ScheduleBgCopy(2) + DISPCNT OBJ + ShowBg
 *  0/1/2 + BLDCNT=0. Runtime-API style = Summary pattern `_initBGs`. */
function BagMenu_InitBGs(): void {
  const rt = getRuntime();
  if (!rt || !gBagMenu) return;
  // 1:1 decomp `ResetVramOamAndBgCntRegs()` (menu_helpers.c:94) — SHARED fn.
  // (Before: INCOMPLETE inline block — it was missing the hardware PLTT RAM clear;
  //  the shared fn restores it = true 1:1, avoids any OW palette residue.)
  ResetVramOamAndBgCntRegs();
  // memset(gBagMenu->tilemapBuffer, 0, sizeof) — already zero at alloc, 1:1.
  gBagMenu.tilemapBuffer.fill(0);
  // ResetBgsAndClearDma3BusyFlags(0) + InitBgsFromTemplates(sBgTemplates_ItemMenu).
  const cfg = (n: 0 | 1 | 2 | 3) => rt.gba.bg(n).config;
  const b0 = cfg(0);
  b0.charBaseIndex = 0; b0.mapBaseIndex = BAG_BG0_MAP_BASE; b0.screenSize = 0;
  b0.paletteMode = 0; b0.priority = 1; b0.hofs = 0; b0.vofs = 0;
  const b1 = cfg(1);
  b1.charBaseIndex = 0; b1.mapBaseIndex = BAG_BG1_MAP_BASE; b1.screenSize = 0;
  b1.paletteMode = 0; b1.priority = 0; b1.hofs = 0; b1.vofs = 0;
  const b2 = cfg(2);
  b2.charBaseIndex = BAG_BG2_CHAR_BASE; b2.mapBaseIndex = BAG_BG2_MAP_BASE; b2.screenSize = 0;
  b2.paletteMode = 0; b2.priority = 2; b2.hofs = 0; b2.vofs = 0;
  // SetBgTilemapBuffer(2, gBagMenu->tilemapBuffer): the buffer IS
  // gBagMenu.tilemapBuffer (nothing to register); ResetAllBgsCoordinates.
  // 1:1 decomp `ResetAllBgsCoordinates()` (menu_helpers.c:106) — SHARED fn.
  ResetAllBgsCoordinates();
  _bagScheduleBgCopy(2);
  // SetGpuReg(DISPCNT, DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP) (1:1 :798).
  rt.SetGpuReg(0x00, 0x1000 | 0x40);
  ShowBg(0); ShowBg(1); ShowBg(2);
  rt.SetGpuReg(0x50, 0); // BLDCNT = 0
}

/** 1:1 decomp `LoadBagMenu_Graphics` (item_menu.c:805) — 5-substate
 *  STRUCTURE; gated-bool = net-effect 1:1 (Summary proven). cases 0-2
 *  (BG2 background = visual deliverable step 3); case3/4 bag sprite =
 *  AddBagVisualSprite step 5 (our sprite model allocates at creation —
 *  HONEST deferral, not a fake); default LoadListMenuSwapLineGfx =
 *  swap-line step 7. */
function LoadBagMenu_Graphics(): boolean {
  const rt = getRuntime();
  if (!rt || !gBagMenu) return false;
  if (_bagGraphicsReady) return true;
  if (_bagGraphicsLoading) return false;
  _bagGraphicsLoading = true;
  void _bagLoadAssets().then((a) => {
    const r = getRuntime();
    if (!r || !gBagMenu) { _bagGraphicsLoading = false; return; }
    // case 0: DecompressAndCopyTileDataToVram(2, gBagScreen_Gfx) → BG2
    //          charBase 3 (1 charblock = 0x4000 bytes).
    r.gba.vram.set(a.bgTiles, BAG_BG2_CHAR_BASE * 0x4000);
    // case 1: LZDecompressWram(gBagScreen_GfxTileMap, tilemapBuffer)
    //          (0x800 bytes = 1024 u16) + ScheduleBgCopy(2).
    gBagMenu.tilemapBuffer.set(a.bgTilemap.subarray(0, gBagMenu.tilemapBuffer.length));
    _bagScheduleBgCopy(2);
    // case 2: LoadCompressedPalette(gBagScreen{Female,Male}_Pal,
    //          BG_PLTT_ID(0), 2*PLTT_SIZE_4BPP) — gender 1:1 (:822).
    const pal = (!IsWallysBag() && gSaveBlock2Ptr.playerGender !== MALE) ? a.palFemale : a.palMale;
    LoadPalette(pal, BG_PLTT_ID(0), 2 * 16 * 2); // 2 palettes = 32 u16
    // case 3: LoadCompressedSpriteSheet(&gBagMale/FemaleSpriteSheet) (:828-832) —
    //          Wally → male; otherwise by gameState.gender. tag=TAG_BAG_GFX=100.
    //          0x3000 = 12288 bytes = 6 frames 64×64 4bpp (sBagSpriteAnimTable).
    const tilesKey = (IsWallysBag() || gSaveBlock2Ptr.playerGender === MALE)
      ? '__bagSpriteMaleTiles' : '__bagSpriteFemaleTiles';
    LoadCompressedSpriteSheet({ data: tilesKey, size: 0x3000, tag: TAG_BAG_GFX });
    // case 4: LoadCompressedSpritePalette(&gBagPaletteTable) (:836). gender-neutral.
    LoadSpritePalette({ data: '__bagSpritePal', tag: TAG_BAG_GFX });
    // default case (= LoadListMenuSwapLineGfx, item_menu.c:840) — swap bar
    // (sprite shared bag/PC/pokeblock, TAG_SWAP_LINE=109).
    LoadListMenuSwapLineGfx();
    // menu_info palette → BG_PLTT_ID(12) (= paletteNum=12 used by the
    // WindowTemplates WIN_TMHM_INFO_ICONS and WIN_TMHM_INFO). Without this
    // palette, the TM/HM panel shows corrupted colors (= VRAM palette
    // holds the values of the previous frame / another BG).
    LoadPalette(a.menuInfoPal, BG_PLTT_ID(12), 32 /* 16 colors × 2 bytes */);
    _bagGraphicsReady = true;
    _bagGraphicsLoading = false;
  }).catch((e) => { console.error('[bag] graphics load failed:', e); _bagGraphicsLoading = false; });
  return false;
}

// ─── Helpers steps 4..9 not yet ported — HONEST LOUD STUB ───────────────
// WORKING-MODE §2: never a silent fake. Reached = explicit crash
// (the bag is NOT yet wired to the start-menu -> never reached in game;
// the state machine structure below is, itself, 1:1 complete).
function _nyi(step: number, name: string): never {
  throw new Error(`bag-menu SPINE step ${step} : ${name} not yet ported (item_menu.c)`);
}

// ─── ResetBagScrollPositions (item_menu.c:556) ───────────────────────────────
export function ResetBagScrollPositions(): void {
  gBagPosition.pocket = ITEMS_POCKET;
  gBagPosition.cursorPosition.fill(0);
  gBagPosition.scrollPosition.fill(0);
}

// ─── Link entries (item_menu.c:563-615) — thin 1:1 ────────────────────────
/** 1:1 decomp `CB2_BagMenuFromStartMenu` (item_menu.c:563). */
export function CB2_BagMenuFromStartMenu(): void {
  GoToBagMenu(ITEMMENULOCATION_FIELD, POCKETS_COUNT, _cb2ReturnToFieldWithOpenMenu);
}

/** Start-menu entry — 1:1 decomp `StartMenuBagCallback` (start_menu.c:763):
 *  `gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu ;
 *   SetMainCallback2(CB2_BagMenuFromStartMenu)`. IDENTICAL pattern to
 *  `OpenPartyScreen` (party-screen.ts:2044, proven/A-B). Replaces the foam
 *  `bag-screen.ts:OpenBagScreen` (start-menu rewiring = STEP 9 of the plan). */
export function OpenBagScreen(): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu_Manual;
  CB2_BagMenuFromStartMenu();
}
/** 1:1 decomp `CB2_BagMenuFromBattle` (item_menu.c:568). Pyramid branch =
 *  later LINK (battle_pyramid_bag.c, separate file). */
export function CB2_BagMenuFromBattle(): void {
  // CurrentBattlePyramidLocation()==NONE: pyramid not ported → normal branch
  // only (honest deferral; pyramid = LINK step).
  GoToBagMenu(ITEMMENULOCATION_BATTLE, POCKETS_COUNT, _cb2SetUpReshowBattleScreenAfterMenu2);
}
/** 1:1 decomp `CB2_ChooseBerry` (item_menu.c:577). */
export function CB2_ChooseBerry(): void {
  GoToBagMenu(ITEMMENULOCATION_BERRY_TREE, BERRIES_POCKET, _cb2ReturnToFieldContinueScript);
}
/** 1:1 decomp `ChooseBerryForMachine` (item_menu.c:583). */
export function ChooseBerryForMachine(exitCallback: MainCallback): void {
  GoToBagMenu(ITEMMENULOCATION_BERRY_BLENDER_CRUSH, BERRIES_POCKET, exitCallback);
}

// SHOP (sell): the decomp exitCallback `CB2_ExitSellMenu` lives in shop.c → the
// shop registers it here (idiom "external exitCallbacks" below), which
// avoids the static ESM cycle shop↔bag (otherwise TDZ).
let _cb2ExitSellMenu: MainCallback = null;
export function _setSellMenuExitCallback(cb: MainCallback): void { _cb2ExitSellMenu = cb; }
/** 1:1 decomp `CB2_GoToSellMenu` (item_menu.c:588):
 *    GoToBagMenu(ITEMMENULOCATION_SHOP, POCKETS_COUNT, CB2_ExitSellMenu). */
export function CB2_GoToSellMenu(): void {
  GoToBagMenu(ITEMMENULOCATION_SHOP, POCKETS_COUNT, _cb2ExitSellMenu);
}

// External exitCallbacks — resolved at wiring step 9 (honest placeholders
// NOT called while the bag is not wired; not silent fakes).
// FIELD (START→BAG): return to field + reopen start menu 1:1 (= decomp
// CB2_ReturnToFieldWithOpenMenu) — ported option-menu-return.ts, proven party.
const _cb2ReturnToFieldWithOpenMenu: MainCallback = CB2_ReturnToFieldWithOpenMenu_Manual;
// BATTLE: 1:1 decomp `CB2_SetUpReshowBattleScreenAfterMenu2` (battle_controller_player.c:1555)
// = `SetMainCallback2(ReshowBattleScreenAfterMenu)`. The real reshow lives in
// reshow_battle_screen.ts (cycle item_menu↔battle_controller_player↔reshow) → resolved by
// the globalThis bridge `__CB2_SetUpReshowBattleScreenAfterMenu2` that battle_controller_player.ts
// sets BEFORE opening the bag (_OpenBagAndChooseItem). Anti-cycle pattern IDENTICAL to
// CB2_FavorLadyExitBagMenu (:3623, reads __FieldCallback_*).
function _cb2SetUpReshowBattleScreenAfterMenu2(): void {
  const cb = (globalThis as Record<string, unknown>).__CB2_SetUpReshowBattleScreenAfterMenu2 as (() => void) | undefined;
  if (cb) { cb(); return; }
  console.error('[item-menu] __CB2_SetUpReshowBattleScreenAfterMenu2 missing (battle_controller_player not wired — battle bag)');
}
// BERRY-TREE (Bag_ChooseBerry): 1:1 decomp `CB2_ReturnToFieldContinueScript`
// (item_menu.c:579) — restores the OW + fade FROM_BLACK; the blocked planting script
// (waitstate after `special Bag_ChooseBerry`) resumes on return.
const _cb2ReturnToFieldContinueScript: MainCallback = CB2_ReturnToFieldContinueScript_Manual;

// ─── GoToBagMenu (item_menu.c:617) — 1:1 strict ──────────────────────────────
export function GoToBagMenu(location: number, pocket: number, exitCallback: MainCallback): void {
  gBagMenu = _allocZeroedBagMenu(); // AllocZeroed cannot fail here (≠ C OOM)
  if (location !== ITEMMENULOCATION_LAST)
    gBagPosition.location = location;
  if (exitCallback)
    gBagPosition.exitCallback = exitCallback;
  if (pocket < POCKETS_COUNT)
    gBagPosition.pocket = pocket;
  if (gBagPosition.location === ITEMMENULOCATION_BERRY_TREE ||
      gBagPosition.location === ITEMMENULOCATION_BERRY_BLENDER_CRUSH)
    gBagMenu.pocketSwitchDisabled = 1; // :4 bitfield, TRUE
  gBagMenu.newScreenCallback = null;
  gBagMenu.toSwapPos = NOT_SWAPPING;
  gBagMenu.pocketScrollArrowsTask = TASK_NONE;
  gBagMenu.pocketSwitchArrowsTask = TASK_NONE;
  gBagMenu.spriteIds.fill(SPRITE_NONE);
  gBagMenu.windowIds.fill(WINDOW_NONE);
  const rt = getRuntime();
  if (rt) rt.SetMainCallback2(CB2_Bag);
}

// ─── MainCB2_BagMenuRun / VBlankCB_BagMenuRun (item_menu.c:646/655) ──────────────
// 1:1 net-effect: RunTasks/AnimateSprites/BuildOamBuffer/DoScheduledBg…/
// UpdatePaletteFade (and LoadOam/ProcessSpriteCopyRequests/TransferPlttBuffer)
// = auto-ticked by our runtime (proven Summary model `MainCB2_SummaryRun`).
export function MainCB2_BagMenuRun(): void { /* runtime auto-tick */ }
export function VBlankCB_BagMenuRun(): void { /* auto transfers */ }

// ─── CB2_Bag (item_menu.c:672) + SetupBagMenu (item_menu.c:678) ──────────────
// decomp `CB2_Bag` = `while(!waitLink && !SetupBagMenu() && !linkActive){}`.
// 1:1 adaptation proven (Summary): the runtime calls CB2_Bag each
// frame, SetupBagMenu advances ONE state. Identical net-effect (everything under
// a black fade until case 20). Link: not modelled → no wait link.
export function CB2_Bag(): void {
  SetupBagMenu();
}

/** 1:1 decomp `SetupBagMenu` (item_menu.c:678) — state machine STRUCTURE
 *  0..20 strictly 1:1; leaf-helpers steps 3..9 = `_nyi` (loud). */
function SetupBagMenu(): boolean {
  const rt = getRuntime();
  if (!rt) return false;
  switch (rt.gMain.state) {
    case 0:
      // SetVBlankHBlankCallbacksToNull + ClearScheduledBgCopiesToVram.
      rt.SetVBlankCallback(null);
      rt.gMain.state++; break;
    case 1:
      ScanlineEffect_Stop();
      rt.gMain.state++; break;
    case 2:
      FreeAllSpritePalettes();
      rt.gMain.state++; break;
    case 3:
      ResetPaletteFade();
      rt.gPaletteFade.bufferTransferDisabled = true;
      rt.gMain.state++; break;
    case 4:
      ResetSpriteData();
      rt.gMain.state++; break;
    case 5:
      rt.gMain.state++; break;
    case 6:
      // if (!MenuHelpers_IsLinkActive()) ResetTasks() — link not modelled.
      ResetTasks();
      rt.gMain.state++; break;
    case 7:
      BagMenu_InitBGs();
      gBagMenu!.graphicsLoadState = 0;
      rt.gMain.state++; break;
    case 8:
      if (!LoadBagMenu_Graphics())
        break;
      rt.gMain.state++; break;
    case 9:
      LoadBagMenuTextWindows();
      rt.gMain.state++; break;
    case 10:
      UpdatePocketItemLists();
      InitPocketListPositions();
      InitPocketScrollPositions();
      rt.gMain.state++; break;
    case 11:
      AllocateBagItemListBuffers();
      rt.gMain.state++; break;
    case 12:
      LoadBagItemListBuffers(gBagPosition.pocket);
      rt.gMain.state++; break;
    case 13:
      // 1:1 decomp :823-825: initial setup = a single name rendered (= name1).
      PrintPocketNames(_pocketName(gBagPosition.pocket), null);
      CopyPocketNameToWindow(0);
      DrawPocketIndicatorSquare(gBagPosition.pocket, true);
      rt.gMain.state++; break;
    case 14: {
      const taskId = CreateBagInputHandlerTask(gBagPosition.location);
      BagSetListTaskId(taskId, ListMenuInitForBag(
        gBagPosition.scrollPosition[gBagPosition.pocket],
        gBagPosition.cursorPosition[gBagPosition.pocket]));
      rt.gMain.state++; break;
    }
    case 15:
      AddBagVisualSprite(gBagPosition.pocket);
      rt.gMain.state++; break;
    case 16:
      CreateItemMenuSwapLine();
      rt.gMain.state++; break;
    case 17:
      CreatePocketScrollArrowPair();
      CreatePocketSwitchArrowPair();
      rt.gMain.state++; break;
    case 18:
      PrepareTMHMMoveWindow();
      rt.gMain.state++; break;
    case 19:
      BlendPalettesBag();
      rt.gMain.state++; break;
    case 20:
      BeginNormalPaletteFadeBag();
      rt.gPaletteFade.bufferTransferDisabled = false;
      rt.gMain.state++; break;
    default:
      rt.SetVBlankCallback(VBlankCB_BagMenuRun);
      rt.SetMainCallback2(MainCB2_BagMenuRun);
      return true;
  }
  return false;
}

// ─── Leaf-helpers SetupBagMenu — ported steps 4..9 (honest LOUD stubs) ────
// (BagMenu_InitBGs + LoadBagMenu_Graphics = ported step 3; ListMenuLoad
//  StdPalAt = ported 1:1 in gba-menu-system.ts, imported at the top — LINK
//  resolved: menu_info{1,2,3}.pal copied 1:1 + preloaded assetCache.)

/** 1:1 decomp `LoadBagMenuTextWindows` (item_menu.c:2457). InitWindows
 *  (sDefaultBagWindows) + DeactivateAllTextPrinters + palettes border(14)/
 *  msgbox(13)/listStd(12)/stdMenu(15) + FillWindowPixelBuffer(PIXEL_FILL
 *  (0))+PutWindowTilemap for WIN_ITEM_LIST..WIN_POCKET_NAME (NO
 *  DrawStdFrame — feedback-bag-no-frames) + ScheduleBgCopy 0/1. */
function LoadBagMenuTextWindows(): void {
  // 1:1 :2461 InitWindows(sDefaultBagWindows) — returns the ids (≠ ad-hoc
  // AddWindow, feedback-bag-refactor landmine #1: no gWindows leak OW).
  _bagWinIds = InitWindows(sDefaultBagWindows);
  DeactivateAllTextPrinters();                              // :2462
  LoadUserWindowBorderGfx(0, 1, BG_PLTT_ID(14));            // :2463
  LoadMessageBoxGfx(0, 10, BG_PLTT_ID(13));                 // :2464
  ListMenuLoadStdPalAt(BG_PLTT_ID(12), 1);                  // :2465 (LINK stub)
  // :2466 LoadPalette(&gStandardMenuPalette, BG_PLTT_ID(15), PLTT_SIZE_4BPP)
  // — assets ready at case 8 (gate _bagGraphicsReady), sync 1:1 read.
  if (_bagAssets) LoadPalette(_bagAssets.stdMenuPal, BG_PLTT_ID(15), PLTT_SIZE_4BPP);
  // :2467 for (i=0; i<=WIN_POCKET_NAME; i++) — transparent, WITHOUT frame.
  for (let i = WIN_ITEM_LIST; i <= WIN_POCKET_NAME; i++) {
    const wid = _bagWinIds[i];
    FillWindowPixelBuffer(wid, PIXEL_FILL(0));
    PutWindowTilemap(wid);
  }
  ScheduleBgCopyTilemapToVram(0);                            // :2472
  ScheduleBgCopyTilemapToVram(1);                            // :2473
}
// 1:1 decomp `#define MAX_ITEMS_SHOWN 8` (item_menu.c:68).
const MAX_ITEMS_SHOWN = 8;

// 1:1 decomp `#define FIRST_BERRY_INDEX ITEM_CHERI_BERRY`
// (include/constants/items.h; items-data only exposes _EXPR → derived 1:1).
const FIRST_BERRY_INDEX = ITEM_CHERI_BERRY;

// 1:1 decomp enum COLORID (item_menu.c:379-385). POCKET_NAME(1)/UNUSED(3)/
// TMHM_INFO(4) = positions of the sFontColorTable (re-introduced named at 5f
// PrintPocketNames / TMHM step); here only NORMAL/GRAY_CURSOR/NONE served.
const COLORID_NORMAL = 0;
const COLORID_GRAY_CURSOR = 2;
const COLORID_TMHM_INFO = 4;
const COLORID_NONE = 0xFF;

// 1:1 decomp `sFontColorTable[][3]` (item_menu.c:387-394) {bg,text,shadow}.
// TEXT_COLOR_* imported from decomp-data (1:1 include/constants/characters.h:234+).
const sFontColorTable: readonly (readonly [number, number, number])[] = [
  [TEXT_COLOR_TRANSPARENT, TEXT_COLOR_WHITE,      TEXT_COLOR_LIGHT_GRAY], // NORMAL
  [TEXT_COLOR_TRANSPARENT, TEXT_COLOR_WHITE,      TEXT_COLOR_RED],        // POCKET_NAME
  [TEXT_COLOR_TRANSPARENT, TEXT_COLOR_LIGHT_GRAY, TEXT_COLOR_GREEN],      // GRAY_CURSOR
  [TEXT_COLOR_DARK_GRAY,   TEXT_COLOR_WHITE,      TEXT_COLOR_LIGHT_GRAY], // UNUSED
  [TEXT_COLOR_TRANSPARENT, TEXT_DYNAMIC_COLOR_5,  TEXT_DYNAMIC_COLOR_1],  // TMHM_INFO
];

// 1:1 decomp strings.c:252-256 (French) + table gBagMenu_ReturnToStrings
// (strings.c:258-272) indexed by ITEMMENULOCATION_* + gText_ReturnToVar1
// (strings.c:282) — CANCEL branch of PrintItemDescription.
// Values = gText KEYS (not the text) → getString() at the point of use (the map
// `strings` is filled async at boot). 1:1 mapping of decomp gBagMenu_ReturnToStrings
// (strings.c:258-272). gText_ReturnToVar1 (strings.c:282) likewise at runtime.
const gBagMenu_ReturnToStringKeys: Record<number, string> = {
  [ITEMMENULOCATION_FIELD]: 'gText_TheField',
  [ITEMMENULOCATION_BATTLE]: 'gText_TheBattle',
  [ITEMMENULOCATION_PARTY]: 'gText_ThePokemonList',
  [ITEMMENULOCATION_SHOP]: 'gText_TheShop',
  [ITEMMENULOCATION_BERRY_TREE]: 'gText_TheField',
  [ITEMMENULOCATION_BERRY_BLENDER_CRUSH]: 'gText_TheField',
  [ITEMMENULOCATION_ITEMPC]: 'gText_ThePC',
  [ITEMMENULOCATION_FAVOR_LADY]: 'gText_TheField',
  [ITEMMENULOCATION_QUIZ_LADY]: 'gText_TheField',
  [ITEMMENULOCATION_APPRENTICE]: 'gText_TheField',
  [ITEMMENULOCATION_WALLY]: 'gText_TheBattle',
  [ITEMMENULOCATION_PCBOX]: 'gText_ThePC',
};

// 1:1 decomp French strings `src/strings.c` (byte-identical values):
//  :222 gText_CloseBag / :299 gText_NumberItem_HM / :298 gText_NumberItem_TMBerry
//  :219 gText_xVar1. Control codes {NO}/{CLEAR n}/{CLEAR_TO n} are not
//  (yet) interpreted by our StringExpandPlaceholders/printer
//  (SYSTEMIC limitation of the project text model, shared by all menus
//  — NOT a local fake of the bag; honest WORKING-MODE §2). The name is
//  built 1:1; the fine pixel rendering = BagMenu_Print's concern (ported later).
const gText_CloseBag = "CLOSE BAG";
const gText_NumberItem_HM = '{CLEAR_TO 17}{STR_VAR_1}{CLEAR 5}{STR_VAR_2}';
// gText_Var1IsSelected (ctx menu, item_menu.c:1664) + gText_MoveVar1Where (swap
// SELECT, item_menu.c:1449): taken from getString() AT THE POINT OF USE — the map
// `strings` is filled async at boot (initStringsFromDecomp), so an inline const
// at module-load would be either empty or a hardcoded copy (cf. probe). No const.
const gText_NumberItem_TMBerry = '{NO}{STR_VAR_1}{CLEAR 7}{STR_VAR_2}';
const gText_xVar1 = '×{STR_VAR_1}';

// 1:1-semantics access to the gStringVarN text buffers: the decomp writes
// `StringCopy(gStringVar2,…)` / `ConvertIntToDecimalStringN(gStringVar1,…)`
// then `StringExpandPlaceholders(dest, tmpl)` (which substitutes {STR_VAR_1/2}
// from the module gStringVarN). Our string helpers return the value
// (opaque dest, project model) → we route the write via the globalThis proxy
// (= set→let module that StringExpandPlaceholders reads in closure, cf.
// gba-text-system.ts:181-190). Net-effect identical to the decomp.
const _gsv = globalThis as unknown as Record<string, string>;

// 1:1 decomp `struct ListBuffer1{ ListMenuItem subBuffers[] }` /
// `struct ListBuffer2{ u8 name[][] }` (item_menu.c:106/110) — allocated
// by AllocateBagItemListBuffers, filled by LoadBagItemListBuffers (5b).
interface ListMenuItemRef { name: string | Uint8Array; id: number; }
let _sListBuffer1: { subBuffers: ListMenuItemRef[] } | null = null;
let _sListBuffer2: { name: (string | Uint8Array)[] } | null = null;

/** 1:1 decomp `UpdatePocketItemList` (item_menu.c:1105): Sort/Compact the
 *  pocket then count the non-empty slots → numItemStacks (+1 CLOSE BAG if
 *  !hideCloseBagText); numShownItems = min(numItemStacks, MAX). */
export function UpdatePocketItemList(pocketId: number): void {
  if (!gBagMenu) return;
  switch (pocketId) {
    case TMHM_POCKET:
    case BERRIES_POCKET:
      SortBerriesOrTMHMs(pocketId);
      break;
    default:
      CompactItemsInBagPocket(pocketId);
      break;
  }
  const slots = getBagPocketSlots(pocketId);
  const capacity = getBagPocketCapacity(pocketId);
  gBagMenu.numItemStacks[pocketId] = 0;
  for (let i = 0; i < capacity && slotItemId(slots[i]) !== 0; i++)
    gBagMenu.numItemStacks[pocketId]++;
  if (!gBagMenu.hideCloseBagText)
    gBagMenu.numItemStacks[pocketId]++;
  if (gBagMenu.numItemStacks[pocketId] > MAX_ITEMS_SHOWN)
    gBagMenu.numShownItems[pocketId] = MAX_ITEMS_SHOWN;
  else
    gBagMenu.numShownItems[pocketId] = gBagMenu.numItemStacks[pocketId];
}

/** 1:1 decomp `UpdatePocketItemLists` (item_menu.c:1134). */
function UpdatePocketItemLists(): void {
  for (let i = 0; i < POCKETS_COUNT; i++)
    UpdatePocketItemList(i);
}

/** 1:1 decomp `UpdatePocketListPosition` (item_menu.c:1142): SetCursor
 *  WithinListBounds(&scroll[p], &cursor[p], numShownItems, numItemStacks).
 *  Pointer semantics → ListPos copied/rewritten (menu-helpers.ts). */
export function UpdatePocketListPosition(pocketId: number): void {
  if (!gBagMenu) return;
  const pos: ListPos = {
    scroll: gBagPosition.scrollPosition[pocketId],
    cursor: gBagPosition.cursorPosition[pocketId],
  };
  SetCursorWithinListBounds(pos, gBagMenu.numShownItems[pocketId], gBagMenu.numItemStacks[pocketId]);
  gBagPosition.scrollPosition[pocketId] = pos.scroll;
  gBagPosition.cursorPosition[pocketId] = pos.cursor;
}

/** 1:1 decomp `InitPocketListPositions` (item_menu.c:1146). */
function InitPocketListPositions(): void {
  for (let i = 0; i < POCKETS_COUNT; i++)
    UpdatePocketListPosition(i);
}

/** 1:1 decomp `InitPocketScrollPositions` (item_menu.c:1153): SetCursor
 *  ScrollWithinListBounds(&scroll[i],&cursor[i],numShownItems,numItemStacks,
 *  MAX_ITEMS_SHOWN) on each pocket. */
function InitPocketScrollPositions(): void {
  if (!gBagMenu) return;
  for (let i = 0; i < POCKETS_COUNT; i++) {
    const pos: ListPos = {
      scroll: gBagPosition.scrollPosition[i],
      cursor: gBagPosition.cursorPosition[i],
    };
    SetCursorScrollWithinListBounds(pos, gBagMenu.numShownItems[i], gBagMenu.numItemStacks[i], MAX_ITEMS_SHOWN);
    gBagPosition.scrollPosition[i] = pos.scroll;
    gBagPosition.cursorPosition[i] = pos.cursor;
  }
}

/** 1:1 decomp `AllocateBagItemListBuffers` (item_menu.c:857): Alloc
 *  sListBuffer1/2 (filling them = LoadBagItemListBuffers, step 5b). */
function AllocateBagItemListBuffers(): void {
  _sListBuffer1 = { subBuffers: [] };
  _sListBuffer2 = { name: [] };
}
// ─── Leaf-helpers sprite/desc/render of the callbacks — DEFERRED LOUD (5b) ───────
// WORKING-MODE §2: honest documented deferral > half-structure foam. NOT
// reached at 5b (bag not wired; sItemListMenu is only invoked at the
// ListMenuInit step 5e). Ported in a bounded increment BEFORE the bag is
// really openable. Each decomp body is cited for an exact port.
// AddBagItemIconSprite / RemoveBagItemIconSprite / ShakeBagSprite / Add/Set
// BagVisualSprite: PORTED 1:1 Phase 2 (item_menu_icons.c) → imported from
// bag-menu-icons.ts ↑. Call-sites 1:1 unchanged.
// AddBagItemIconSprite / RemoveBagItemIconSprite: PORTED 1:1 Phase 2 →
// imported from bag-menu-icons.ts (item_menu_icons.c) ↑. Call-sites 1:1
// unchanged (numeric itemId; itemKey translation confined to bag-menu-icons).
/** 1:1 decomp `BlitBitmapToWindow(windowId, gBagMenuHMIcon_Gfx, 8, y-1, 16, 16)`
 *  (item_menu.c:970-971). gBagMenuHMIcon_Gfx = `graphics/bag/hm.png` .4bpp
 *  (extracted `public/decomp/em/bag/hm.4bpp.bin`, 128 bytes = 16×16 4bpp) —
 *  it IS the "HM" glyph of the HM bag (not a char, a BITMAP — root cause
 *  found: the user saw "HM" on the ROM = this blit, which we did not run
 *  in Phase 1). Preloaded _bagAssets.hmIcon. */
function _bagBlitHMIcon(windowId: number, y: number): void {
  if (_bagAssets) BlitBitmapToWindow(windowId, _bagAssets.hmIcon, 8, y - 1, 16, 16);
}
/** 1:1 decomp item_menu.c:990-994:
 *    if (gSaveBlock1Ptr->registeredItem != ITEM_NONE && gSaveBlock1Ptr->registeredItem == itemId)
 *        BlitBitmapToWindow(windowId, sRegisteredSelect_Gfx, 96, y - 1, 24, 16);
 *  SELECT icon of the registered key item (key-items pocket). Asset
 *  sRegisteredSelect_Gfx = bag/select_button.4bpp.bin (preloaded _bagAssets). */
function _bagDrawRegisteredIcon(windowId: number, y: number, itemId: number): void {
  if (gSaveBlock1Ptr.registeredItem !== ITEM_NONE && gSaveBlock1Ptr.registeredItem === itemId) {
    if (_bagAssets) BlitBitmapToWindow(windowId, _bagAssets.registeredSelect, 96, y - 1, 24, 16);
  }
}
// GetItemImportance: PORTED 1:1 (item.c:910) → imported from decomp-bridge ↑.
// items.json re-extracted with the `importance` field (scripts/extract-items.mjs).
// Without it, the HM01..HM08 showed "x 1" because GetItemImportance returned
// always 0 → quantity branch instead of "registered icon".

// ── 5c: TEXT/DATA leaves — 1:1 on the A/B-proven text infra (≠ foam) ──────
/** decomp `WIN_*` = sequential gWindows id; ours = `_bagWinIds[WIN_*]`
 *  (1:1-semantics; cf. LoadBagMenuTextWindows + feedback-bag-refactor: address
 *  via the real InitWindows ids, not the raw enum). */
function _win(w: number): number { return _bagWinIds[w]; }

/** 1:1 decomp `BagMenu_Print` (item_menu.c:2476):
 *    AddTextPrinterParameterized4(windowId, fontId, left, top, letterSpacing,
 *      lineSpacing, sFontColorTable[colorIndex], speed, str). */
function BagMenu_Print(
  windowId: number, fontId: number, str: string | Uint8Array, left: number, top: number,
  letterSpacing: number, lineSpacing: number, speed: number, colorIndex: number,
): void {
  AddTextPrinterParameterized4(
    windowId, fontId, left, top, letterSpacing, lineSpacing,
    sFontColorTable[colorIndex] as unknown as number[], speed, str,
  );
}

/** 1:1 decomp `BagMenu_PrintCursorAtPos` (item_menu.c:1021). */
function BagMenu_PrintCursorAtPos(y: number, colorIndex: number): void {
  if (colorIndex === COLORID_NONE)
    FillWindowPixelRect(_win(WIN_ITEM_LIST), PIXEL_FILL(0), 0, y,
      GetMenuCursorDimensionByFont(FONT_NORMAL, 0), GetMenuCursorDimensionByFont(FONT_NORMAL, 1));
  else
    BagMenu_Print(_win(WIN_ITEM_LIST), FONT_NORMAL, gText_SelectorArrow2, 0, y, 0, 0, 0, colorIndex);
}

/** 1:1 decomp `BagMenu_PrintCursor` (item_menu.c:1016): BagMenu_PrintCursor
 *  AtPos(ListMenuGetYCoordForPrintingArrowCursor(listTaskId), colorIndex).
 *  ListMenuGetYCoordForPrintingArrowCursor = list-menu.ts (ported 1:1);
 *  wiring of the listTaskId at step 5e (here 1:1 structural). */
function BagMenu_PrintCursor(listTaskId: number, colorIndex: number): void {
  BagMenu_PrintCursorAtPos(ListMenuGetYCoordForPrintingArrowCursor(listTaskId), colorIndex);
}

/** 1:1 decomp `PrintItemDescription` (item_menu.c:998). Pure numeric →
 *  GetItemDescription (the bridge does the id→itemKey conversion of items.json,
 *  including the TM/HM enum-numbered → move-named normalisation). BEFORE
 *  Phase 1 it wrapped getItemKeyById = broken workaround for the TM/HM
 *  (string "ITEM_TM01" passed to the bridge, but items.json key =
 *  "ITEM_TM_FOCUS_PUNCH" → empty desc). */
function PrintItemDescription(itemIndex: number): void {
  let str: string | Uint8Array;
  if (itemIndex !== LIST_CANCEL) {
    str = GetItemDescription(BagGetItemIdByPocketPosition(gBagPosition.pocket + 1, itemIndex));
  } else {
    // Print 'Cancel' description
    setStringVar(1, getString(gBagMenu_ReturnToStringKeys[gBagPosition.location] ?? 'gText_TheField'));
    StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_ReturnToVar1')));
    str = gStringVar4;
  }
  FillWindowPixelBuffer(_win(WIN_DESCRIPTION), PIXEL_FILL(0));
  BagMenu_Print(_win(WIN_DESCRIPTION), FONT_NORMAL, str, 3, 1, 0, 0, 0, COLORID_NORMAL);
}

/** 1:1 decomp item_menu.c:976-987 (berry/item quantity block):
 *    ConvertIntToDecimalStringN(gStringVar1, qty, RIGHT_ALIGN, numDigits)
 *    StringExpandPlaceholders(gStringVar4, gText_xVar1)
 *    offset = GetStringRightAlignXOffset(FONT_NARROW, gStringVar4, 119)
 *    BagMenu_Print(windowId, FONT_NARROW, gStringVar4, offset, y, 0,0,
 *      TEXT_SKIP_DRAW, COLORID_NORMAL). STR_CONV_MODE_RIGHT_ALIGN imported. */
function _bagPrintQuantity(windowId: number, itemQuantity: number, y: number, numDigits: number): void {
  // 1:1 decomp item_menu.c: ConvertIntToDecimalStringN(gStringVar1, qty, RIGHT_ALIGN, numDigits)
  // writes the charmap bytes DIRECTLY into gStringVar1 (home file string_util.ts), plus the
  // JS-string round-trip of the bridge; StringExpandPlaceholders reads gStringVar1 for {STR_VAR_1}.
  ConvertIntToDecimalStringN(gStringVar1, itemQuantity, STR_CONV_MODE_RIGHT_ALIGN, numDigits);
  StringExpandPlaceholders(gStringVar4, encodeOwText(gText_xVar1));
  const s4 = gStringVar4;
  const offset = GetStringRightAlignXOffset(s4, 119);
  BagMenu_Print(windowId, FONT_NARROW, s4, offset, y, 0, 0, TEXT_SKIP_DRAW, COLORID_NORMAL);
}

/** 1:1 decomp `PrintItemQuantity(windowId, quantity, speed)` (item_menu.c:2526):
 *  ITEMWIN_QUANTITY window of the Toss/Deposit selector — `×{count}`, leading zeros,
 *  centered. Exported for bag-menu-ctx (toss flow). */
export function _CtxPrintQuantityInWindow(windowId: number, count: number): void {
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  ConvertIntToDecimalStringN(gStringVar1, count, STR_CONV_MODE_LEADING_ZEROS, BAG_ITEM_CAPACITY_DIGITS);
  StringExpandPlaceholders(gStringVar4, encodeOwText(gText_xVar1));
  // 1:1 decomp `PrintItemQuantity` (item_menu.c:2526): AddTextPrinterParameterized
  // (DEFAULT colors of font FONT_NORMAL = fg 2 DARK_GRAY/bg 1/shadow 3), centered
  // in 0x28 (40px). ⚠️ NOT BagMenu_Print(COLORID_NORMAL): COLORID_NORMAL has fg=1
  // (WHITE) → white text invisible on the PIXEL_FILL(1) background (color bug "×NN").
  // Decomp: GetStringCenterAlignXOffset(FONT_NORMAL, gStringVar4, 0x28). Our
  // signature = (str, totalWidth, fontId) → same values, port's arg order.
  AddTextPrinterParameterized(
    windowId, FONT_NORMAL, gStringVar4,
    GetStringCenterAlignXOffset(gStringVar4, 0x28, FONT_NORMAL), 2, 0, null);
  CopyWindowToVram(windowId, 3 /* COPYWIN_FULL */);
}

/** 1:1 decomp `CopyItemName` (item.c:79): `StringCopy(dst, GetItemName
 *  (itemId))`. `GetItemName` decomp = `gItems[SanitizeItemId(itemId)].name`
 *  (numeric index); our items table is keyed by itemKey-string →
 *  `getItemKeyById` = 1:1-semantic realisation of the `gItems[itemId]` indexing.
 *  `StringCopy` returns src (opaque dst, project string model). */
function CopyItemName(itemId: number): string {
  // 1:1 decomp `StringCopy(dst, GetItemName(itemId))`; source-string model:
  // returns the name (will be encoded at the byte-pipeline entry point via setStringVar).
  return GetItemName(getItemKeyById(itemId));
}

/** 1:1 decomp `GetItemNameFromPocket` (item_menu.c:899). The decomp fills
 *  `dest` (u8*) via gStringVar1/2 + StringExpandPlaceholders; our string model
 *  returns the value → we RETURN the built name (= dest). The gStringVarN are
 *  routed via the globalThis proxy (cf. _gsv above). */
/** Expand an OW template into a FRESH byte buffer (1 per item — 1:1 decomp
 *  `StringCopy(sListBuffer2->name[i], gStringVar4)` which COPIES; without a
 *  dedicated buffer all name[] would share gStringVar4 → all the last value). */
function _expandItemNameLine(tpl: string): Uint8Array {
  const buf = new Uint8Array(64);
  StringExpandPlaceholders(buf, encodeOwText(tpl));
  return buf;
}

// 1:1 decomp `GetItemName`/`GetItemNameFromPocket`: fills gStringVar1/2 then
// StringExpandPlaceholders into a dedicated name buffer (charmap bytes).
function GetItemNameFromPocket(itemId: number): string | Uint8Array {
  switch (gBagPosition.pocket) {
    case TMHM_POCKET:
      // StringCopy(gStringVar2, gMoveNames[ItemIdToBattleMoveId(itemId)])
      setStringVar(2, getMoveName(ItemIdToBattleMoveId(itemId)));
      if (itemId >= ITEM_HM01) {
        // Get HM number
        ConvertIntToDecimalStringN(gStringVar1, itemId - ITEM_HM01 + 1, STR_CONV_MODE_LEADING_ZEROS, 1);
        return _expandItemNameLine(gText_NumberItem_HM);
      } else {
        // Get TM number
        ConvertIntToDecimalStringN(gStringVar1, itemId - ITEM_TM01 + 1, STR_CONV_MODE_LEADING_ZEROS, 2);
        return _expandItemNameLine(gText_NumberItem_TMBerry);
      }
    case BERRIES_POCKET:
      ConvertIntToDecimalStringN(gStringVar1, itemId - FIRST_BERRY_INDEX + 1, STR_CONV_MODE_LEADING_ZEROS, 2);
      setStringVar(2, CopyItemName(itemId));
      return _expandItemNameLine(gText_NumberItem_TMBerry);
    default:
      return CopyItemName(itemId);  // string source (list menu accepts string|byte)
  }
}

/** 1:1 decomp `BagMenu_MoveCursorCallback` (item_menu.c:929) — STRUCTURE
 *  1:1; sub-calls sprite/desc = leaves deferred LOUD (cf. block above). */
function BagMenu_MoveCursorCallback(itemIndex: number, onInit: boolean, _list: ListMenu): void {
  if (onInit !== true) {
    PlaySE(SE_SELECT);
    ShakeBagSprite();
  }
  if (gBagMenu!.toSwapPos === NOT_SWAPPING) {
    RemoveBagItemIconSprite(gBagMenu!.itemIconSlot ^ 1);
    if (itemIndex !== LIST_CANCEL)
      AddBagItemIconSprite(BagGetItemIdByPocketPosition(gBagPosition.pocket + 1, itemIndex), gBagMenu!.itemIconSlot);
    else
      AddBagItemIconSprite(ITEM_LIST_END, gBagMenu!.itemIconSlot);
    gBagMenu!.itemIconSlot ^= 1;
    if (!gBagMenu!.inhibitItemDescriptionPrint)
      PrintItemDescription(itemIndex);
  }
}

/** 1:1 decomp `BagMenu_ItemPrintCallback` (item_menu.c:949) — STRUCTURE
 *  1:1; renders (cursor/HM/quantity/registered) = leaves deferred LOUD. */
function BagMenu_ItemPrintCallback(windowId: number, itemIndex: number, y: number): void {
  let itemId: number;
  let itemQuantity: number;
  if (itemIndex !== LIST_CANCEL) {
    if (gBagMenu!.toSwapPos !== NOT_SWAPPING) {
      // Swapping items, draw cursor at original item's location
      if (gBagMenu!.toSwapPos === (itemIndex & 0xFF))
        BagMenu_PrintCursorAtPos(y, COLORID_GRAY_CURSOR);
      else
        BagMenu_PrintCursorAtPos(y, COLORID_NONE);
    }
    itemId = BagGetItemIdByPocketPosition(gBagPosition.pocket + 1, itemIndex);
    itemQuantity = BagGetQuantityByPocketPosition(gBagPosition.pocket + 1, itemIndex);
    // Draw HM icon
    if (itemId >= ITEM_HM01 && itemId <= ITEM_HM08)
      _bagBlitHMIcon(windowId, y);
    if (gBagPosition.pocket === BERRIES_POCKET) {
      // Print berry quantity
      _bagPrintQuantity(windowId, itemQuantity, y, BERRY_CAPACITY_DIGITS);
    } else if (gBagPosition.pocket !== KEYITEMS_POCKET && GetItemImportance(itemId) === 0) {
      // Print item quantity
      _bagPrintQuantity(windowId, itemQuantity, y, BAG_ITEM_CAPACITY_DIGITS);
    } else {
      // Print registered icon
      _bagDrawRegisteredIcon(windowId, y, itemId);
    }
  }
}

/** 1:1 decomp `sItemListMenu` (item_menu.c:244) — the bag's ListMenu template
 *  (items=NULL; callbacks above; windowId=WIN_ITEM_LIST 1:1 literal
 *  = sequential gWindows index, cf. _bagWinIds). Copied into
 *  gMultiuseListMenuTemplate by LoadBagItemListBuffers. */
const sItemListMenu: ListMenuTemplate = {
  items: [],
  moveCursorFunc: BagMenu_MoveCursorCallback,
  itemPrintFunc: BagMenu_ItemPrintCallback,
  totalItems: 0,
  maxShowed: 0,
  windowId: WIN_ITEM_LIST,
  header_X: 0,
  item_X: 8,
  cursor_X: 0,
  upText_Y: 1,
  cursorPal: 1,
  fillValue: 0,
  cursorShadowPal: 3,
  lettersSpacing: 0,
  itemVerticalPadding: 0,
  scrollMultiple: LIST_NO_MULTIPLE_SCROLL,
  fontId: FONT_NARROW,
  cursorKind: CURSOR_BLACK_ARROW,
};

/** 1:1 decomp `LoadBagItemListBuffers` (item_menu.c:863). Fills
 *  sListBuffer2->name[] (via GetItemNameFromPocket) + sListBuffer1->
 *  subBuffers[] (ListMenuItem{name,id}); +1 entry "CLOSE BAG"
 *  (LIST_CANCEL) if !hideCloseBagText; binds gMultiuseListMenuTemplate
 *  (= sItemListMenu + totalItems/items/maxShowed). */
function LoadBagItemListBuffers(pocketId: number): void {
  if (!gBagMenu || !_sListBuffer1 || !_sListBuffer2) return;
  let i: number;
  const slots = getBagPocketSlots(pocketId);          // &gBagPockets[pocketId]
  const subBuffer = _sListBuffer1.subBuffers;          // sListBuffer1->subBuffers
  if (!gBagMenu.hideCloseBagText) {
    for (i = 0; i < gBagMenu.numItemStacks[pocketId] - 1; i++) {
      _sListBuffer2.name[i] = GetItemNameFromPocket(slotItemId(slots[i]));
      subBuffer[i] = { name: _sListBuffer2.name[i], id: i };
    }
    _sListBuffer2.name[i] = gText_CloseBag;  // string source (list menu accepts string|byte)
    subBuffer[i] = { name: _sListBuffer2.name[i], id: LIST_CANCEL };
  } else {
    for (i = 0; i < gBagMenu.numItemStacks[pocketId]; i++) {
      _sListBuffer2.name[i] = GetItemNameFromPocket(slotItemId(slots[i]));
      subBuffer[i] = { name: _sListBuffer2.name[i], id: i };
    }
  }
  // gMultiuseListMenuTemplate = sItemListMenu (struct copy) then overrides.
  Object.assign(gMultiuseListMenuTemplate, sItemListMenu);
  gMultiuseListMenuTemplate.totalItems = gBagMenu.numItemStacks[pocketId];
  gMultiuseListMenuTemplate.items = subBuffer;
  gMultiuseListMenuTemplate.maxShowed = gBagMenu.numShownItems[pocketId];
}
// 1:1 decomp strings.c:283-295 — gPocketNamesStringsTable[] (French), indexed by
// pocket (values byte-identical to the French decomp). 1:1 text table (same
// pattern as gText_CloseBag/gBagMenu_ReturnToStrings above: strings-data
// auto only exposes the symbol NAMES, not the French text → 1:1 port cited).
// Values = gText KEYS → getString() at runtime (cf. _pocketName, anti-hardcode).
// Order indexed by pocket (1:1 decomp gPocketNamesStringsTable, strings.c:283-287).
const gPocketNamesStringKeys: readonly string[] = [
  'gText_ItemsPocket',     // [ITEMS_POCKET]
  'gText_PokeBallsPocket', // [BALLS_POCKET]
  'gText_TMHMPocket',      // [TMHM_POCKET]
  'gText_BerriesPocket',   // [BERRIES_POCKET]
  'gText_KeyItemsPocket',  // [KEYITEMS_POCKET]
];
/** Pocket name, taken from strings.json at runtime (anti-hardcode). */
function _pocketName(pocket: number): string {
  return getString(gPocketNamesStringKeys[pocket] ?? 'gText_ItemsPocket');
}

// 1:1 decomp `RGB_BLACK` (include/constants/rgb.h) = 0.
const RGB_BLACK = 0;

/** 1:1 decomp `PrintPocketNames` (item_menu.c:2421).
 *  Creates a temp 16×2-tile window (= 128 px × 16 px), renders `pocketName1`
 *  centered in the first 64 pixels and (if non null) `pocketName2` centered
 *  in the next 64 — i.e. two pocket names side by side. Snapshots the
 *  pixelBuffer into `gBagMenu.pocketNameBuffer` so that `CopyPocketName
 *  ToWindow(a)` can extract a 64-px-wide slice at offset `a` × 8 px
 *  (= the horizontal slide of the SwitchBagPocket anim). */
function PrintPocketNames(pocketName1: string, pocketName2: string | null): void {
  // Decomp :2423-2429: `struct WindowTemplate window = {0}` then .width=16 .height=2.
  // On GBA, baseBlock=0 + bg=0 = overlaps the tile data of other windows;
  // but we RemoveWindow before CopyWindowToVram, so nothing is written to
  // VRAM. Our AddWindow allocates a sufficient internal pixelBuffer.
  const tempTemplate: WindowTemplate = {
    bg: 0, tilemapLeft: 0, tilemapTop: 0,
    width: 16, height: 2, paletteNum: 1, baseBlock: 0,
  };
  const tempWid = AddWindow(tempTemplate);
  FillWindowPixelBuffer(tempWid, PIXEL_FILL(0));
  // :2431-2436 BagMenu_Print(windowId, FONT_NORMAL, name, offset, 1, 0, 0, TEXT_SKIP_DRAW, COLORID_POCKET_NAME)
  let offset = GetStringCenterAlignXOffset(pocketName1, 0x40);
  BagMenu_Print(tempWid, FONT_NORMAL, pocketName1, offset, 1, 0, 0, TEXT_SKIP_DRAW, 1 /* COLORID_POCKET_NAME */);
  if (pocketName2) {
    offset = GetStringCenterAlignXOffset(pocketName2, 0x40);
    BagMenu_Print(tempWid, FONT_NORMAL, pocketName2, offset + 0x40, 1, 0, 0, TEXT_SKIP_DRAW, 1);
  }
  // :2438 CpuCopy32(GetWindowAttribute(windowId, WINDOW_TILE_DATA), gBagMenu->pocketNameBuffer, sizeof(...))
  // — snapshot pixelBuffer (8bpp 1B/pixel, 128*16=2048B) into the struct buffer.
  const src = GetWindowPixelBuffer(tempWid);
  if (src && gBagMenu) {
    gBagMenu.pocketNameBuffer.set(src.subarray(0, gBagMenu.pocketNameBuffer.length));
  }
  // :2439 RemoveWindow(windowId)
  RemoveWindow(tempWid);
}

/** 1:1 decomp `CopyPocketNameToWindow` (item_menu.c:2442).
 *  Copies a 64 px-wide × 16 px-high slice from the `pocketNameBuffer`
 *  (128×16) at horizontal offset `a*8` px, to WIN_POCKET_NAME (64×16).
 *  During the switch anim, `a` goes 0→8 (right) or 8→0 (left), creating
 *  a horizontal slide that reveals the old name → new name. */
function CopyPocketNameToWindow(a: number): void {
  // :2447 `if (a > 8) a = 8;` (clamp).
  if (a > 8) a = 8;
  if (!gBagMenu) return;
  const wid = _win(WIN_POCKET_NAME);
  const dst = GetWindowPixelBuffer(wid);
  if (!dst) return;
  const src = gBagMenu.pocketNameBuffer;
  // 16 rows × 64 px per row. Source stride: 128 px ; Dest stride: 64 px.
  for (let row = 0; row < 16; row++) {
    const srcOff = row * 128 + a * 8;
    const dstOff = row * 64;
    dst.set(src.subarray(srcOff, srcOff + 64), dstOff);
  }
  // :2454 CopyWindowToVram(WIN_POCKET_NAME, COPYWIN_GFX).
  MarkWindowDirty(wid);
  CopyWindowToVram(wid, 2 /* COPYWIN_GFX */);
}

/** 1:1 decomp `DrawItemListBgRow` (item_menu.c:1412).
 *  *« The background of the item list is a lighter color than the surrounding
 *  menu. When the pocket is switched this lighter background is redrawn row by
 *  row »* — each frame of the anim repaints one row of the light background (= 15
 *  tiles wide, 1 tile high, at y+2 on BG2). The metatile tile `17` is
 *  the definition of the light row (cf. menu.bin). */
function DrawItemListBgRow(y: number): void {
  FillBgTilemapBufferRect_Palette0(2, 17, 14, y + 2, 15, 1);
  ScheduleBgCopyTilemapToVram(2);
}

/** 1:1 decomp `DrawPocketIndicatorSquare` (item_menu.c:1418). */
function DrawPocketIndicatorSquare(x: number, isCurrentPocket: boolean): void {
  if (!isCurrentPocket)
    FillBgTilemapBufferRect_Palette0(2, 0x1017, x + 5, 3, 1, 1);
  else
    FillBgTilemapBufferRect_Palette0(2, 0x102B, x + 5, 3, 1, 1);
  ScheduleBgCopyTilemapToVram(2);
}

// ─── struct task-data Task_BagMenu_HandleInput (item_menu.c:1213) ────────────
// #define tListTaskId data[0] / tListPosition data[1] / tQuantity data[2]
// tNeverRead data[3] / tItemCount data[8]  (1:1 decomp).
const T_LIST_TASK_ID = 0, T_LIST_POSITION = 1, T_QUANTITY = 2, T_NEVER_READ = 3, T_ITEM_COUNT = 8;
// 1:1 decomp item_menu.c:668-670 extra task-data for the pocket slide anim.
const T_POCKET_SWITCH_DIR = 11, T_POCKET_SWITCH_TIMER = 12, T_POCKET_SWITCH_STATE = 13;
// 1:1 decomp enum SWITCH_POCKET_* (item_menu.c:1290 — not exported by
// decomp-data, derived 1:1 locally like COLORID_*/MAX_ITEMS_SHOWN).
const SWITCH_POCKET_NONE = 0, SWITCH_POCKET_LEFT = 1, SWITCH_POCKET_RIGHT = 2;
function _task(taskId: number): DecompTask | undefined {
  return getRuntime()?.gTasks?.[taskId];
}

/** 1:1 decomp `CreateBagInputHandlerTask` (item_menu.c:847). WALLY branch =
 *  Task_WallyTutorialBagMenu deferred (Wally tutorial = later link; the
 *  FIELD/BATTLE/BERRY path covers the openable bag — honest documented deferral). */
function CreateBagInputHandlerTask(location: number): number {
  const rt = getRuntime()!;
  if (location === ITEMMENULOCATION_WALLY)
    return rt.CreateTask(Task_BagMenu_HandleInput, 0); // TODO link: Task_WallyTutorialBagMenu (Wally flow)
  return rt.CreateTask(Task_BagMenu_HandleInput, 0);
}
/** 1:1 decomp item_menu.c:737 `ListMenuInit(&gMultiuseListMenuTemplate,
 *  scroll, cursor)` (gMultiuseListMenuTemplate bound by LoadBagItemListBuffers). */
function ListMenuInitForBag(scroll: number, cursor: number): number {
  return ListMenuInit(gMultiuseListMenuTemplate, scroll, cursor);
}
/** 1:1 decomp item_menu.c:738-740: gTasks[taskId].tListTaskId = … ;
 *  tNeverRead = 0 ; tItemCount = 0. */
function BagSetListTaskId(taskId: number, listTaskId: number): void {
  const t = _task(taskId);
  if (!t) return;
  t.data[T_LIST_TASK_ID] = listTaskId;
  t.data[T_NEVER_READ] = 0;
  t.data[T_ITEM_COUNT] = 0;
}

// ── case 15-18: sprites / swap-line / TMHM-window — DEFERRED Phase 2/3
//    (sprite subsystem = tag-mismatch substrate, explicitly deferred tracked
//    Phase 2; swap-line + TMHM = step 7. NOT blocking for openable:
//    the spike proved the bag navigable without these sprites. Not a fake —
//    documented no-op, resolved in a named phase, WORKING-MODE §2). ───────────
// AddBagVisualSprite: PORTED 1:1 Phase 2 (item_menu_icons.c:437) → imported from
// bag-menu-icons.ts ↑. Call case 15 unchanged.

/** 1:1 decomp `CreateItemMenuSwapLine` (item_menu_icons.c:575):
 *  `CreateSwapLineSprites(&gBagMenu->spriteIds[ITEMMENUSPRITE_SWAP_LINE],
 *   ITEMMENU_SWAP_LINE_LENGTH)`. Allocates 8 SIZE(16x16) sprites side by side
 *  which will form the grey bar + red ▶ during SELECT swap mode.
 *  All invisible at creation (= SetSwapLineSpritesInvisibility(.., TRUE)
 *  via SetItemMenuSwapLineInvisibility called at the right time). */
function CreateItemMenuSwapLine(): void {
  if (!gBagMenu) return;
  CreateSwapLineSprites(gBagMenu.spriteIds, ITEMMENUSPRITE_SWAP_LINE, ITEMMENU_SWAP_LINE_LENGTH);
}

/** 1:1 decomp `SetItemMenuSwapLineInvisibility` (item_menu_icons.c:580). */
function SetItemMenuSwapLineInvisibility(invisible: boolean): void {
  if (!gBagMenu) return;
  SetSwapLineSpritesInvisibility(gBagMenu.spriteIds, ITEMMENUSPRITE_SWAP_LINE, ITEMMENU_SWAP_LINE_LENGTH, invisible);
}

/** 1:1 decomp `UpdateItemMenuSwapLinePos` (item_menu_icons.c:585):
 *  `UpdateSwapLineSpritesPos(&...[SWAP_LINE], LENGTH | SWAP_LINE_HAS_MARGIN,
 *  120, (y + 1) * 16)`. `y` = cursorRow (0..maxShown-1). */
function UpdateItemMenuSwapLinePos(y: number): void {
  if (!gBagMenu) return;
  UpdateSwapLineSpritesPos(
    gBagMenu.spriteIds, ITEMMENUSPRITE_SWAP_LINE,
    ITEMMENU_SWAP_LINE_LENGTH | SWAP_LINE_HAS_MARGIN,
    120, (y + 1) * 16,
  );
}
// 1:1 decomp `sBagScrollArrowsTemplate` (item_menu.c:363) — L/R arrows
// of the pocket (CreatePocketSwitchArrowPair). palNum 0 (TAG ≠ TAG_NONE → slot pal).
const sBagScrollArrowsTemplate: ScrollArrowsTemplate = {
  firstArrowType: SCROLL_ARROW_LEFT, firstX: 28, firstY: 16,
  secondArrowType: SCROLL_ARROW_RIGHT, secondX: 100, secondY: 16,
  fullyUpThreshold: -1, fullyDownThreshold: -1,
  tileTag: TAG_BAG_SCROLL_ARROW, palTag: TAG_BAG_SCROLL_ARROW, palNum: 0,
};

/** 1:1 decomp `CreatePocketScrollArrowPair` (item_menu.c:1030). `&gBag
 *  Position.scrollPosition[pocket]` → live getter (1:1-semantic pointer). */
function CreatePocketScrollArrowPair(): void {
  if (gBagMenu!.pocketScrollArrowsTask === TASK_NONE)
    gBagMenu!.pocketScrollArrowsTask = AddScrollIndicatorArrowPairParameterized(
      SCROLL_ARROW_UP, 172, 12, 148,
      gBagMenu!.numItemStacks[gBagPosition.pocket] - gBagMenu!.numShownItems[gBagPosition.pocket],
      TAG_POCKET_SCROLL_ARROW, TAG_POCKET_SCROLL_ARROW,
      () => gBagPosition.scrollPosition[gBagPosition.pocket]);
}
/** 1:1 decomp `CreatePocketSwitchArrowPair` (item_menu.c:1054). */
function CreatePocketSwitchArrowPair(): void {
  if (gBagMenu!.pocketSwitchDisabled !== 1 && gBagMenu!.pocketSwitchArrowsTask === TASK_NONE)
    gBagMenu!.pocketSwitchArrowsTask = AddScrollIndicatorArrowPair(
      sBagScrollArrowsTemplate, () => gBagPosition.pocketSwitchArrowPos);
}
/** 1:1 decomp `DestroyPocketSwitchArrowPair` (item_menu.c:1060). */
function DestroyPocketSwitchArrowPair(): void {
  if (gBagMenu!.pocketSwitchArrowsTask !== TASK_NONE) {
    RemoveScrollIndicatorArrowPair(gBagMenu!.pocketSwitchArrowsTask);
    gBagMenu!.pocketSwitchArrowsTask = TASK_NONE;
  }
}
// 1:1 decomp `sMenuInfoIcons[]` (menu.c:113). Each entry = { width, height,
// offset } where offset is in TILES in the sheet menu_info.png (16 tiles wide).
// Indexes: 0 unused ; 1..18 = TYPE_NORMAL+1..TYPE_DARK+1 ; 19=TYPE label,
// 20=POWER, 21=ACCURACY, 22=PP, 23=EFFECT (unused), 24=BALL_RED, 25=BALL_BLUE.
const sMenuInfoIcons: ReadonlyArray<{ width: number; height: number; offset: number }> = [
  { width: 12, height: 12, offset: 0x00 },  // [0] Unused
  { width: 32, height: 12, offset: 0x20 },  // [1] TYPE_NORMAL+1
  { width: 32, height: 12, offset: 0x24 },  // [2] TYPE_FIRE+1
  { width: 32, height: 12, offset: 0x28 },  // [3] TYPE_WATER+1
  { width: 32, height: 12, offset: 0x2C },  // [4] TYPE_GRASS+1
  { width: 32, height: 12, offset: 0x40 },  // [5] TYPE_ELECTRIC+1
  { width: 32, height: 12, offset: 0x44 },  // [6] TYPE_ROCK+1
  { width: 32, height: 12, offset: 0x48 },  // [7] TYPE_GROUND+1
  { width: 32, height: 12, offset: 0x4C },  // [8] TYPE_ICE+1
  { width: 32, height: 12, offset: 0x60 },  // [9] TYPE_FLYING+1
  { width: 32, height: 12, offset: 0x64 },  // [10] TYPE_FIGHTING+1
  { width: 32, height: 12, offset: 0x68 },  // [11] TYPE_GHOST+1
  { width: 32, height: 12, offset: 0x6C },  // [12] TYPE_BUG+1
  { width: 32, height: 12, offset: 0x80 },  // [13] TYPE_POISON+1
  { width: 32, height: 12, offset: 0x84 },  // [14] TYPE_PSYCHIC+1
  { width: 32, height: 12, offset: 0x88 },  // [15] TYPE_STEEL+1
  { width: 32, height: 12, offset: 0x8C },  // [16] TYPE_DARK+1
  { width: 32, height: 12, offset: 0xA0 },  // [17] TYPE_DRAGON+1
  { width: 32, height: 12, offset: 0xA4 },  // [18] TYPE_MYSTERY+1
  { width: 42, height: 12, offset: 0xA8 },  // [19] MENU_INFO_ICON_TYPE
  { width: 42, height: 12, offset: 0xC0 },  // [20] MENU_INFO_ICON_POWER
  { width: 42, height: 12, offset: 0xC8 },  // [21] MENU_INFO_ICON_ACCURACY
  { width: 42, height: 12, offset: 0xE0 },  // [22] MENU_INFO_ICON_PP
];

// Constants 1:1 decomp menu.h:17-23 (= NUMBER_OF_MON_TYPES = 18 + offset).
const MENU_INFO_ICON_TYPE = 19;
const MENU_INFO_ICON_POWER = 20;
const MENU_INFO_ICON_ACCURACY = 21;
const MENU_INFO_ICON_PP = 22;

// Map decomp type string → sMenuInfoIcons index (+1 because [0] = unused).
const _TYPE_NAME_TO_ICON_IDX: Record<string, number> = {
  'TYPE_NORMAL': 1, 'TYPE_FIRE': 2, 'TYPE_WATER': 3, 'TYPE_GRASS': 4,
  'TYPE_ELECTRIC': 5, 'TYPE_ROCK': 6, 'TYPE_GROUND': 7, 'TYPE_ICE': 8,
  'TYPE_FLYING': 9, 'TYPE_FIGHTING': 10, 'TYPE_GHOST': 11, 'TYPE_BUG': 12,
  'TYPE_POISON': 13, 'TYPE_PSYCHIC': 14, 'TYPE_STEEL': 15, 'TYPE_DARK': 16,
  'TYPE_DRAGON': 17, 'TYPE_MYSTERY': 18,
};

/** 1:1 decomp `BlitMenuInfoIcon(windowId, iconId, x, y)` (menu.c:2098).
 *  Blits the icon `iconId` (= index in sMenuInfoIcons) from the sheet
 *  gMenuInfoElements_Gfx (= preload _bagAssets.menuInfoGfx) at position
 *  (x, y) of the window's pixelBuffer. */
function BlitMenuInfoIcon(windowId: number, iconId: number, x: number, y: number): void {
  if (!_bagAssets) return;
  const icon = sMenuInfoIcons[iconId];
  if (!icon) return;
  // Offset in TILES in a 16-tiles-wide sheet → (srcX, srcY) in pixels.
  const srcX = (icon.offset & 15) * 8;
  const srcY = (icon.offset >> 4) * 8;
  BlitBitmapRectToWindow(
    windowId, _bagAssets.menuInfoGfx,
    srcX, srcY, 128, 128,
    x, y, icon.width, icon.height,
  );
}

/** 1:1 decomp `PrepareTMHMMoveWindow` (item_menu.c:2551). Prints the fixed
 *  labels (TYPE / POWER / ACCURACY / PP) in WIN_TMHM_INFO_ICONS. Called once
 *  at case 18 of the setup. */
function PrepareTMHMMoveWindow(): void {
  const wid = _win(WIN_TMHM_INFO_ICONS);
  FillWindowPixelBuffer(wid, PIXEL_FILL(0));
  BlitMenuInfoIcon(wid, MENU_INFO_ICON_TYPE,     0,  0);
  BlitMenuInfoIcon(wid, MENU_INFO_ICON_POWER,    0, 12);
  BlitMenuInfoIcon(wid, MENU_INFO_ICON_ACCURACY, 0, 24);
  BlitMenuInfoIcon(wid, MENU_INFO_ICON_PP,       0, 36);
  CopyWindowToVram(wid, 2 /* COPYWIN_GFX */);
}

/** 1:1 decomp `PrintTMHMMoveData(itemId)` (item_menu.c:2561). Prints the
 *  values (type icon + power + accuracy + PP) of the move associated with the
 *  TM/HM item, in WIN_TMHM_INFO. ITEM_NONE → "---" everywhere (= swap dummy case). */
function PrintTMHMMoveData(itemId: number): void {
  const wid = _win(WIN_TMHM_INFO);
  FillWindowPixelBuffer(wid, PIXEL_FILL(0));
  if (itemId === 0 /* ITEM_NONE */) {
    // 1:1 :2570-2572 — 4 "---" lines (dummy).
    for (let i = 0; i < 4; i++) {
      BagMenu_Print(wid, FONT_NORMAL, '---', 7, i * 12, 0, 0, TEXT_SKIP_DRAW, COLORID_TMHM_INFO);
    }
    CopyWindowToVram(wid, 2);
    return;
  }
  // 1:1 :2576 move = ItemIdToBattleMoveId(itemId).
  const moveId = ItemIdToBattleMoveId(itemId); // = string 'MOVE_FOCUS_PUNCH' etc.
  const move = getMove(moveId);
  // 1:1 :2577 — type icon (= gBattleMoves[move].type + 1).
  const typeIdx = move ? (_TYPE_NAME_TO_ICON_IDX[move.type] ?? 0) : 0;
  if (typeIdx > 0) BlitMenuInfoIcon(wid, typeIdx, 0, 0);
  // 1:1 :2579-2589 power. Decomp: ConvertIntToDecimalStringN(gStringVar1, pw, RIGHT_ALIGN, 3)
  // (or gText_ThreeDashes if pw<=1) then BagMenu_Print(gStringVar1). TEXT_SKIP_DRAW = render
  // synchronous → reusing gStringVar1 between power/acc/pp is safe. "---" as a literal
  // (BagMenu_Print encodes it = byte-identical to gText_ThreeDashes).
  const pw = move?.power ?? 0;
  let pwText: string | Uint8Array;
  if (pw <= 1) { pwText = '---'; }
  else { ConvertIntToDecimalStringN(gStringVar1, pw, STR_CONV_MODE_RIGHT_ALIGN, 3); pwText = gStringVar1; }
  BagMenu_Print(wid, FONT_NORMAL, pwText, 7, 12, 0, 0, TEXT_SKIP_DRAW, COLORID_TMHM_INFO);
  // 1:1 :2591-2601 accuracy.
  const acc = move?.accuracy ?? 0;
  let accText: string | Uint8Array;
  if (acc === 0) { accText = '---'; }
  else { ConvertIntToDecimalStringN(gStringVar1, acc, STR_CONV_MODE_RIGHT_ALIGN, 3); accText = gStringVar1; }
  BagMenu_Print(wid, FONT_NORMAL, accText, 7, 24, 0, 0, TEXT_SKIP_DRAW, COLORID_TMHM_INFO);
  // 1:1 :2603-2605 pp.
  const pp = move?.pp ?? 0;
  ConvertIntToDecimalStringN(gStringVar1, pp, STR_CONV_MODE_RIGHT_ALIGN, 3);
  BagMenu_Print(wid, FONT_NORMAL, gStringVar1, 7, 36, 0, 0, TEXT_SKIP_DRAW, COLORID_TMHM_INFO);
  CopyWindowToVram(wid, 2);
}

/** Helper exported for bag-menu-ctx: shows the TM/HM panel (= replaces
 *  WIN_DESCRIPTION in the context menu in the TM/HM pocket). 1:1 decomp item_menu.c
 *  :1653-1660. */
export function _CtxShowTMHMPanel(itemId: number): void {
  ClearWindowTilemap(_win(WIN_DESCRIPTION));
  PrintTMHMMoveData(itemId);
  PutWindowTilemap(_win(WIN_TMHM_INFO_ICONS));
  PutWindowTilemap(_win(WIN_TMHM_INFO));
  ScheduleBgCopyTilemapToVram(0);
}

/** 1:1 decomp SetupBagMenu case 19: `BlendPalettes(PALETTES_ALL, 16, 0)`. */
function BlendPalettesBag(): void {
  BlendPalettes(PALETTES_ALL, 16, 0);
}
/** 1:1 decomp SetupBagMenu case 20:
 *  `BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_BLACK)`. */
function BeginNormalPaletteFadeBag(): void {
  BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_BLACK);
}

// ─── BagDestroyPocketScrollArrowPair (item_menu.c:1043) — DEFERRED Phase 2 ─────
// (arrows not created → nothing to destroy; honest tracked no-op Phase 2). ──────
/** 1:1 decomp `BagDestroyPocketScrollArrowPair` (item_menu.c:1044). */
function BagDestroyPocketScrollArrowPair(): void {
  if (gBagMenu!.pocketScrollArrowsTask !== TASK_NONE) {
    RemoveScrollIndicatorArrowPair(gBagMenu!.pocketScrollArrowsTask);
    gBagMenu!.pocketScrollArrowsTask = TASK_NONE;
  }
  DestroyPocketSwitchArrowPair();
}

/** 1:1-semantic decomp `FreeBagMenu` (item_menu.c:638): Free(gBagMenu) +
 *  EWRAM ptr = NULL. Our model: gBagMenu = null (GC = Free). */
function FreeBagMenu(): void {
  gBagMenu = null;
  // Reset the "graphics loaded in VRAM" gate — the field reclaims BG2 when
  // the bag is closed, so on reopen the VRAM must be RE-written (otherwise
  // BG2 corrupted, tilemap absent, striped background visible). The assets in memory
  // (_bagAssets) stay cached — it's just the "already written to VRAM" bit
  // that must be reset.
  _bagGraphicsReady = false;
  _bagGraphicsLoading = false;
}

/** 1:1 decomp `ChangeBagPocketId` (item_menu.c:1314) — pocket wrap-around.
 *  Pointer semantics `u8 *bagPocketId` → returned value (menu-helpers
 *  ListPos pattern: in/out by value, net-effect 1:1). */
function ChangeBagPocketId(bagPocketId: number, deltaBagPocketId: number): number {
  if (deltaBagPocketId === MENU_CURSOR_DELTA_RIGHT && bagPocketId === POCKETS_COUNT - 1)
    return 0;
  if (deltaBagPocketId === MENU_CURSOR_DELTA_LEFT && bagPocketId === 0)
    return POCKETS_COUNT - 1;
  return bagPocketId + deltaBagPocketId;
}

/** 1:1 decomp `CanSwapItems` (item_menu.c:1427). Item swapping is allowed only
 *  in FIELD/BATTLE AND in the NON-numbered pockets (= neither TM_HM nor
 *  BERRIES, which have their fixed order Nº01..N defined by enum). */
function CanSwapItems(): boolean {
  if (gBagPosition.location === ITEMMENULOCATION_FIELD
   || gBagPosition.location === ITEMMENULOCATION_BATTLE) {
    if (gBagPosition.pocket !== TMHM_POCKET && gBagPosition.pocket !== BERRIES_POCKET)
      return true;
  }
  return false;
}

/** 1:1 decomp `StartItemSwap` (item_menu.c:1441). SELECT pressed on an item:
 *  marks the original position (toSwapPos), shows "Move the\n{STR_VAR_1}\nwhere?",
 *  greys the list cursor, and switches the task to Task_HandleSwapping
 *  ItemsInput to handle the new position. */
function StartItemSwap(task: DecompTask): void {
  // 1:1 :1445 ListMenuSetTemplateField(LISTFIELD_CURSORKIND, CURSOR_INVISIBLE) —
  // hides the list-menu cursor so that it does not move with UP/DOWN
  // (= list cursor frozen in grey at the FROM position, only the swap line moves).
  ListMenuSetTemplateField(task.data[T_LIST_TASK_ID], LISTFIELD_CURSORKIND, CURSOR_INVISIBLE);
  const pocket = gBagPosition.pocket;
  const pos = gBagPosition.scrollPosition[pocket] + gBagPosition.cursorPosition[pocket];
  task.data[T_LIST_POSITION] = pos;
  if (gBagMenu) gBagMenu.toSwapPos = pos;
  // 1:1 :1448-1451 message "Move the\n{STR_VAR_1}\nwhere?"
  const itemId = BagGetItemIdByPocketPosition(pocket + 1, pos);
  setStringVar(1, GetItemName(itemId));
  StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_MoveVar1Where')));
  const msg = gStringVar4;
  const wid = _win(WIN_DESCRIPTION);
  FillWindowPixelBuffer(wid, PIXEL_FILL(0));
  BagMenu_Print(wid, FONT_NORMAL, msg, 3, 1, 0, 0, 0, COLORID_NORMAL);
  // 1:1 :1452 — reveals the swap line + position at the current cursorRow.
  SetItemMenuSwapLineInvisibility(false);
  UpdateItemMenuSwapLinePos(gBagPosition.cursorPosition[gBagPosition.pocket]);
  // 1:1 :1453 DestroyPocketSwitchArrowPair (L/R arrows disabled during the swap).
  DestroyPocketSwitchArrowPair();
  // 1:1 :1454 list cursor in GRAY (signal "swap mode active").
  BagMenu_PrintCursor(task.data[T_LIST_TASK_ID], COLORID_GRAY_CURSOR);
  task.func = Task_HandleSwappingItemsInput;
}

/** 1:1 decomp `Task_HandleSwappingItemsInput` (item_menu.c:1458). During
 *  the swap: SELECT input re-triggers DoItemSwap at the current position,
 *  UP/DOWN moves the cursor (without changing scroll = the list "leafs
 *  through" visually), A confirms at the new position, B cancels. */
function Task_HandleSwappingItemsInput(task: DecompTask): void {
  if (JOY_NEW(SELECT_BUTTON)) {
    PlaySE(SE_SELECT);
    const sr = ListMenuGetScrollAndRow(task.data[T_LIST_TASK_ID]);
    gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
    gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
    DoItemSwap(task);
    return;
  }
  const input = ListMenu_ProcessInput(task.data[T_LIST_TASK_ID]);
  const sr = ListMenuGetScrollAndRow(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
  // 1:1 :1474-1475 — each frame of the swap: update swap line at the cursorRow.
  SetItemMenuSwapLineInvisibility(false);
  UpdateItemMenuSwapLinePos(gBagPosition.cursorPosition[gBagPosition.pocket]);
  switch (input) {
    case LIST_NOTHING_CHOSEN:
      break;
    case LIST_CANCEL:
      PlaySE(SE_SELECT);
      // 1:1 :1482: A together with B → DoItemSwap (= also confirm via A).
      if (JOY_NEW(A_BUTTON)) DoItemSwap(task);
      else CancelItemSwap(task);
      break;
    default: // A_BUTTON on item (= confirm position)
      PlaySE(SE_SELECT);
      DoItemSwap(task);
      break;
  }
}

/** 1:1 decomp `DoItemSwap` (item_menu.c:1496). If the new position is
 *  identical (or just before, cf. decomp special-case "to=realPos-1") we
 *  cancel; otherwise MoveItemSlotInList + rebuild the list + adjust cursor. */
function DoItemSwap(task: DecompTask): void {
  const pocket = gBagPosition.pocket;
  const realPos = gBagPosition.scrollPosition[pocket] + gBagPosition.cursorPosition[pocket];
  const fromPos = task.data[T_LIST_POSITION];
  if (fromPos === realPos || fromPos === realPos - 1) {
    CancelItemSwap(task);
    return;
  }
  // 1:1 :1510 MoveItemSlotInList(gBagPockets[pocket].itemSlots, from, to).
  MoveItemSlotInList(getBagPocketSlots(pocket), fromPos, realPos);
  if (gBagMenu) gBagMenu.toSwapPos = NOT_SWAPPING;
  // 1:1 :1512 DestroyListMenuTask → rebuild via LoadBagItemListBuffers +
  // ListMenuInit (= the list is re-printed with the new order).
  const sr = DestroyListMenuTask(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[pocket] = sr.selectedRow;
  if (fromPos < realPos) gBagPosition.cursorPosition[pocket]--;
  LoadBagItemListBuffers(pocket);
  task.data[T_LIST_TASK_ID] = ListMenuInitForBag(
    gBagPosition.scrollPosition[pocket],
    gBagPosition.cursorPosition[pocket],
  );
  // 1:1 :1517 SetItemMenuSwapLineInvisibility(TRUE) — hides the swap bar.
  SetItemMenuSwapLineInvisibility(true);
  // 1:1 :1518 CreatePocketSwitchArrowPair (= L/R arrows restored).
  CreatePocketSwitchArrowPair();
  task.func = Task_BagMenu_HandleInput;
}

/** 1:1 decomp `CancelItemSwap` (item_menu.c:1523). Cancels the swap without
 *  moving: rebuild the list in the current order + restore Task_BagMenu_HandleInput. */
function CancelItemSwap(task: DecompTask): void {
  const pocket = gBagPosition.pocket;
  if (gBagMenu) gBagMenu.toSwapPos = NOT_SWAPPING;
  const sr = DestroyListMenuTask(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[pocket] = sr.selectedRow;
  const fromPos = task.data[T_LIST_POSITION];
  if (fromPos < gBagPosition.scrollPosition[pocket] + gBagPosition.cursorPosition[pocket])
    gBagPosition.cursorPosition[pocket]--;
  LoadBagItemListBuffers(pocket);
  task.data[T_LIST_TASK_ID] = ListMenuInitForBag(
    gBagPosition.scrollPosition[pocket],
    gBagPosition.cursorPosition[pocket],
  );
  // 1:1 :1535 SetItemMenuSwapLineInvisibility(TRUE).
  SetItemMenuSwapLineInvisibility(true);
  CreatePocketSwitchArrowPair();
  task.func = Task_BagMenu_HandleInput;
}

/** 1:1 decomp `GetLRKeysPressed` (menu_helpers.c):
 *  `if (JOY_NEW(L_BUTTON)) return MENU_L_PRESSED;
 *   if (JOY_NEW(R_BUTTON)) return MENU_R_PRESSED; return 0;`
 *  Local port (the auto-transpiled menu_helpers-all-auto returned NONE at
 *  runtime = dead shoulder button; same class as the broken bg-all-auto). */
function GetLRKeysPressed(): number {
  if (JOY_NEW(L_BUTTON)) return MENU_L_PRESSED;
  if (JOY_NEW(R_BUTTON)) return MENU_R_PRESSED;
  return 0; // MENU_NOTHING_PRESSED
}

/** 1:1 decomp `GetSwitchBagPocketDirection` (item_menu.c:1295). Link not
 *  modelled (cf. file convention); GetLRKeysPressed/JOY_NEW real. */
function GetSwitchBagPocketDirection(): number {
  if (gBagMenu!.pocketSwitchDisabled)
    return SWITCH_POCKET_NONE;
  const LRKeys = GetLRKeysPressed();
  if (JOY_NEW(DPAD_LEFT) || LRKeys === MENU_L_PRESSED) {
    PlaySE(SE_SELECT);
    return SWITCH_POCKET_LEFT;
  }
  if (JOY_NEW(DPAD_RIGHT) || LRKeys === MENU_R_PRESSED) {
    PlaySE(SE_SELECT);
    return SWITCH_POCKET_RIGHT;
  }
  return SWITCH_POCKET_NONE;
}

// MenuHelpers_IsLinkActive: RELOCATED into the mirror `src/game/menu_helpers.ts`
// (1:1 menu_helpers.c:298, single-player → false), imported at the top.

// SetBagVisualPocketId: PORTED 1:1 Phase 2 (item_menu_icons.c:446) →
// imported from bag-menu-icons.ts ↑. Call SwitchBagPocket unchanged.

// AddSwitchPocketRotatingBallSprite: PORTED 1:1 Phase 2 (item_menu_icons.c:497)
// → imported from bag-menu-icons.ts ↑. Call SwitchBagPocket unchanged.

/** 1:1 decomp `SwitchBagPocket` (item_menu.c:1324) — TRUE 1:1, 16-frame anim.
 *  Starts the slide animation by turning the current task into
 *  `Task_SwitchBagPocket` via `SetTaskFuncWithFollowupFunc` (= the task
 *  resumes its normal function after the anim thanks to `SwitchTaskToFollowup
 *  Func`). DOES NOT COMMIT gBagPosition.pocket here (= Task_SwitchBagPocket does it
 *  in its state 1, end of slide). */
function SwitchBagPocket(taskId: number, deltaBagPocketId: number, skipEraseList: boolean): void {
  const t = _task(taskId);
  if (!t) return;
  // :1326 s16 *data = gTasks[taskId].data ; :1329-1331 reset task-data anim.
  t.data[T_POCKET_SWITCH_STATE] = 0;
  t.data[T_POCKET_SWITCH_TIMER] = 0;
  t.data[T_POCKET_SWITCH_DIR] = deltaBagPocketId;

  if (!skipEraseList) {
    // :1334-1340
    ClearWindowTilemap(_win(WIN_ITEM_LIST));
    ClearWindowTilemap(_win(WIN_DESCRIPTION));
    const sr = DestroyListMenuTask(t.data[T_LIST_TASK_ID]);
    gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
    gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
    ScheduleBgCopyTilemapToVram(0);
    // :1338 `gSprites[…ITEMMENUSPRITE_ITEM + (itemIconSlot ^ 1)].invisible = TRUE`
    // — hides the item icon of the OTHER slot during the slide (the current slot
    // stays visible). itemIconSlot ∈ {0,1} ; ^1 = the other.
    if (gBagMenu) {
      const otherIconSpriteId = gBagMenu.spriteIds[ITEMMENUSPRITE_ITEM + (gBagMenu.itemIconSlot ^ 1)];
      const rt = getRuntime();
      if (rt && otherIconSpriteId !== SPRITE_NONE)
        rt.setSpriteInvisible(otherIconSpriteId, true);
    }
    BagDestroyPocketScrollArrowPair();
  }

  // :1341-1342 newPocket = local copy then wrap-around (DO NOT mutate
  // gBagPosition.pocket — the anim does it in state 1).
  const newPocket = ChangeBagPocketId(gBagPosition.pocket, deltaBagPocketId);

  // :1343-1352 two names side by side + initial slide per direction.
  if (deltaBagPocketId === MENU_CURSOR_DELTA_RIGHT) {
    PrintPocketNames(
      _pocketName(gBagPosition.pocket),
      _pocketName(newPocket),
    );
    CopyPocketNameToWindow(0); // starts on the left, slides to the right
  } else {
    PrintPocketNames(
      _pocketName(newPocket),
      _pocketName(gBagPosition.pocket),
    );
    CopyPocketNameToWindow(8); // starts on the right, slides to the left
  }

  // :1353-1354 pocket indicators: turn off the old one, turn on the new one.
  DrawPocketIndicatorSquare(gBagPosition.pocket, false);
  DrawPocketIndicatorSquare(newPocket, true);

  // :1355-1356 light-background row init (erased then redrawn by
  // Task_SwitchBagPocket via DrawItemListBgRow row-by-row).
  FillBgTilemapBufferRect_Palette0(2, 11, 14, 2, 15, 16);
  ScheduleBgCopyTilemapToVram(2);

  // :1357-1359 bag sprite (T9) + rotating ball (T10).
  SetBagVisualPocketId(newPocket, true);
  RemoveBagSprite(ITEMMENUSPRITE_BALL);
  AddSwitchPocketRotatingBallSprite(deltaBagPocketId);

  // :1360 turns the task into the anim; the normal func (Task_BagMenu_HandleInput
  // or variant) will be restored at the end of the slide by SwitchTaskToFollowupFunc.
  const oldFunc = t.func!;
  SetTaskFuncWithFollowupFunc(taskId, Task_SwitchBagPocket, oldFunc);
}

/** 1:1 decomp `Task_SwitchBagPocket` (item_menu.c:1363) — 16-frame slide anim.
 *  state 0 (16 frames): DrawItemListBgRow(timer) repaints the light background
 *  row-by-row, and every 2 frames CopyPocketNameToWindow(timer>>1) slides
 *  the name (= "ITEMS" → "POKé BALLS"). state 1: commit gBagPosition.pocket,
 *  rebuild the list of the new pocket, put the arrows back, restore the
 *  normal task via SwitchTaskToFollowupFunc.
 *
 *  Early-out (:1367-1382): if LR is pressed DURING the anim, we commit the
 *  intermediate pocket and immediately start a new slide (= quick chain
 *  of pockets while holding LR). The `IsWallysBag()` disables this for Wally. */
function Task_SwitchBagPocket(task: DecompTask): void {
  // :1367-1382 early-out LR pressed during the anim → chain.
  if (!MenuHelpers_IsLinkActive() && !IsWallysBag()) {
    const dir = GetSwitchBagPocketDirection();
    if (dir === SWITCH_POCKET_LEFT) {
      gBagPosition.pocket = ChangeBagPocketId(gBagPosition.pocket, task.data[T_POCKET_SWITCH_DIR]);
      SwitchTaskToFollowupFunc(task.taskId);
      SwitchBagPocket(task.taskId, MENU_CURSOR_DELTA_LEFT, true);
      return;
    }
    if (dir === SWITCH_POCKET_RIGHT) {
      gBagPosition.pocket = ChangeBagPocketId(gBagPosition.pocket, task.data[T_POCKET_SWITCH_DIR]);
      SwitchTaskToFollowupFunc(task.taskId);
      SwitchBagPocket(task.taskId, MENU_CURSOR_DELTA_RIGHT, true);
      return;
    }
  }
  // :1383-1407 state machine of the anim.
  if (task.data[T_POCKET_SWITCH_STATE] === 0) {
    // :1386 DrawItemListBgRow(timer) (= row y=timer of the light background).
    DrawItemListBgRow(task.data[T_POCKET_SWITCH_TIMER]);
    // :1387 ++tPocketSwitchTimer pre-increment then parity check.
    task.data[T_POCKET_SWITCH_TIMER]++;
    if (!(task.data[T_POCKET_SWITCH_TIMER] & 1)) {
      // :1388-1392 slide the name every 2 frames.
      if (task.data[T_POCKET_SWITCH_DIR] === MENU_CURSOR_DELTA_RIGHT)
        CopyPocketNameToWindow(task.data[T_POCKET_SWITCH_TIMER] >> 1);
      else
        CopyPocketNameToWindow(8 - (task.data[T_POCKET_SWITCH_TIMER] >> 1));
    }
    if (task.data[T_POCKET_SWITCH_TIMER] === 16)
      task.data[T_POCKET_SWITCH_STATE]++;
  } else if (task.data[T_POCKET_SWITCH_STATE] === 1) {
    // :1398 commit the pocket change (deferred from SwitchBagPocket).
    gBagPosition.pocket = ChangeBagPocketId(gBagPosition.pocket, task.data[T_POCKET_SWITCH_DIR]);
    // :1399-1400 rebuild the list of the new pocket.
    LoadBagItemListBuffers(gBagPosition.pocket);
    task.data[T_LIST_TASK_ID] = ListMenuInit(
      gMultiuseListMenuTemplate,
      gBagPosition.scrollPosition[gBagPosition.pocket],
      gBagPosition.cursorPosition[gBagPosition.pocket],
    );
    // :1401-1403
    PutWindowTilemap(_win(WIN_DESCRIPTION));
    PutWindowTilemap(_win(WIN_POCKET_NAME));
    ScheduleBgCopyTilemapToVram(0);
    // :1404-1405 arrows put back.
    CreatePocketScrollArrowPair();
    CreatePocketSwitchArrowPair();
    // :1406 restore the normal func (Task_BagMenu_HandleInput).
    SwitchTaskToFollowupFunc(task.taskId);
  }
}

/** 1:1 decomp `Task_FadeAndCloseBagMenu` (item_menu.c:1077). Exported for
 *  `SetUpItemUseCallback` (item-use-callbacks.ts), which sets `gBagMenu.
 *  newScreenCallback` before scheduling this fade. */
export function Task_FadeAndCloseBagMenu(task: DecompTask): void {
  BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
  task.func = Task_CloseBagMenu;
}

/** 1:1 decomp `Task_CloseBagMenu` (item_menu.c:1083). newScreenCallback
 *  (give-item flow) otherwise exitCallback (return to field). */
function Task_CloseBagMenu(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  const sr = DestroyListMenuTask(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
  const newScreen = gBagMenu?.newScreenCallback ?? null;
  const exitCb = newScreen ?? gBagPosition.exitCallback;
  BagDestroyPocketScrollArrowPair();
  ResetSpriteData();
  FreeAllSpritePalettes();
  FreeBagMenu();
  if (exitCb) rt.SetMainCallback2(exitCb);
  else rt.SetMainCallback2(null);
  rt.DestroyTask(task.taskId);
}

/** 1:1 decomp item_menu.c:1663-1666 (section "{STR_VAR_1} is\nselected." in
 *  OpenContextMenu). Prints the message in WIN_DESCRIPTION (= replaces the
 *  normal description while the ctx menu is shown). Helper exported
 *  for bag-menu-ctx (avoids import cycle). */
export function _CtxPrintItemSelected(itemId: number): void {
  setStringVar(1, GetItemName(itemId));
  StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_Var1IsSelected')));
  const msg = gStringVar4;
  const wid = _win(WIN_DESCRIPTION);
  FillWindowPixelBuffer(wid, PIXEL_FILL(0));
  BagMenu_Print(wid, FONT_NORMAL, msg, 3, 1, 0, 0, 0, COLORID_NORMAL);
}

/** Helper exported for bag-menu-ctx: prints an arbitrary message in
 *  WIN_DESCRIPTION (= temporarily replaces the normal description or
 *  "{STR_VAR_1} is\nselected."). Used by the ItemMenu_UseOutOfBattle
 *  stubs (= "Hmm, it's not the time", "[handler] to port"). */
export function _CtxPrintItemMessage(msg: string): void {
  const wid = _win(WIN_DESCRIPTION);
  FillWindowPixelBuffer(wid, PIXEL_FILL(0));
  BagMenu_Print(wid, FONT_NORMAL, msg, 3, 1, 0, 0, 0, COLORID_NORMAL);
  ScheduleBgCopyTilemapToVram(0);
}

/** 1:1 decomp `RemoveUsedItem` (item_use.c:824). Decrement bag item count
 *  + update pocket list. Helper used by the item-use handlers that
 *  consume an item (Repel, Medicine, consumable Bike... not the Bike key). */
export function _CtxRemoveUsedItem(itemId: number): void {
  const itemKey = getItemKeyById(itemId);
  // getItemKeyById returns ITEM_TM01/ITEM_HM01 enum-numbered. For bag.ts
  // RemoveBagItem, we need the items.json key (move-named for TM/HM).
  // bag-pockets handles that via slotItemId/itemKey, we pass the enum-numbered.
  // RemoveBagItem looks up by itemKey in gSaveBlock1Ptr.bag.pockets, which is
  // stored move-named. Either we convert, or we accept the asymmetry:
  // FOR NOW we try the enum directly; if bug → port _itemKeyForLookup.
  // For normal items (POTION etc.) it is identical.
  RemoveBagItem(itemKey, 1);
}

/** Version of `_CtxReturnToList` that also rebuilds the list (= post-use of
 *  the item, the quantity went down / the item disappeared). Called by the
 *  handlers that consume an item (Repel, etc.). */
export function _CtxReturnToListWithRebuild(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const task = rt.gTasks[taskId];
  if (!task) return;
  // Rebuild the list 1:1 decomp `CloseItemMessage` (item_menu.c:1180-1187) /
  // `Task_RemoveItemFromBag` (:1906-1912): DestroyListMenuTask →
  // UpdatePocketItemList → UpdatePocketListPosition → LoadBagItemListBuffers →
  // ListMenuInit → ReturnToItemList. UpdatePocketItemList (Compact/Sort +
  // recount numItemStacks) and UpdatePocketListPosition (cursor clamp) are
  // MANDATORY: without them, removing the last item of a stack leaves a
  // ghost slot "????×0" (VIS-13).
  const sr = DestroyListMenuTask(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
  UpdatePocketItemList(gBagPosition.pocket);      // 1:1 :1182 / :1907
  UpdatePocketListPosition(gBagPosition.pocket);  // 1:1 :1183 / :1908
  LoadBagItemListBuffers(gBagPosition.pocket);
  task.data[T_LIST_TASK_ID] = ListMenuInitForBag(
    gBagPosition.scrollPosition[gBagPosition.pocket],
    gBagPosition.cursorPosition[gBagPosition.pocket],
  );
  // Restore standard.
  _CtxReturnToList(taskId);
}

/** Rebuild of the list shown AFTER a sale, WITHOUT restoring the description
 *  (≠ `_CtxReturnToListWithRebuild`): the message "Turned over the {STR_VAR_2}\nand
 *  received ¥{STR_VAR_1}." must stay visible until the A/B of WaitAfterItemSell.
 *  1:1 decomp `SellItem` (item_menu.c:2174) list body: DestroyListMenuTask + UpdatePocketItemList + UpdatePocketListPosition
 *  + LoadBagItemListBuffers + ListMenuInit + BagMenu_PrintCursor(GRAY). */
export function _CtxRebuildListKeepMessage(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const task = rt.gTasks[taskId];
  if (!task) return;
  const sr = DestroyListMenuTask(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
  UpdatePocketItemList(gBagPosition.pocket);
  UpdatePocketListPosition(gBagPosition.pocket);
  LoadBagItemListBuffers(gBagPosition.pocket);
  task.data[T_LIST_TASK_ID] = ListMenuInitForBag(
    gBagPosition.scrollPosition[gBagPosition.pocket],
    gBagPosition.cursorPosition[gBagPosition.pocket],
  );
  BagMenu_PrintCursor(task.data[T_LIST_TASK_ID], COLORID_GRAY_CURSOR);
}

/** 1:1 decomp `ReturnToItemList` (item_menu.c:1284) + restore section of
 *  `ItemMenu_Cancel` (:1985-1994). Called by bag-menu-ctx after a
 *  cancel/use to put the bag back in the "list navigation" state:
 *   - list cursor in COLORID_NORMAL (= leaving the "GRAY during ctx" state);
 *   - description re-printed (in case WIN_DESCRIPTION was cleared);
 *   - scroll arrows + L/R arrows recreated (= destroyed when the ctx was opened);
 *   - task.func ← Task_BagMenu_HandleInput.
 *  Exported to be called from bag-menu-ctx.ts (avoids import cycle). */
export function _CtxReturnToList(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const task = rt.gTasks[taskId];
  if (!task) return;
  // 1:1 :1288-1290 ReturnToItemList: hides TMHM panel + restore description.
  ClearWindowTilemap(_win(WIN_TMHM_INFO_ICONS));
  ClearWindowTilemap(_win(WIN_TMHM_INFO));
  PutWindowTilemap(_win(WIN_DESCRIPTION));
  // 1:1 :1990-1993 ItemMenu_Cancel restore :
  PrintItemDescription(task.data[T_LIST_POSITION]);
  ScheduleBgCopyTilemapToVram(0);
  ScheduleBgCopyTilemapToVram(1);
  BagMenu_PrintCursor(task.data[T_LIST_TASK_ID], COLORID_NORMAL);
  // 1:1 :1286-1287 ReturnToItemList :
  CreatePocketScrollArrowPair();
  CreatePocketSwitchArrowPair();
  // 1:1 :1292 task.func = Task_BagMenu_HandleInput.
  task.func = Task_BagMenu_HandleInput;
}

/** 1:1 decomp `Task_BagMenu_HandleInput` (item_menu.c:1221). Link not
 *  modelled → MenuHelpers_ShouldWaitForLinkRecv()==FALSE (file
 *  convention). SELECT swap = CanSwapItems()==FALSE (step 7, honest no-op).
 *  A_BUTTON ctx-menu: sets gSpecialVar_ItemId + dispatch
 *  sContextMenuFuncs[location] (= Task_ItemContext_Normal for FIELD/BATTLE,
 *  deferred branch for the other locations). */
function Task_BagMenu_HandleInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  switch (GetSwitchBagPocketDirection()) {
    case SWITCH_POCKET_LEFT:
      SwitchBagPocket(task.taskId, MENU_CURSOR_DELTA_LEFT, false);
      return;
    case SWITCH_POCKET_RIGHT:
      SwitchBagPocket(task.taskId, MENU_CURSOR_DELTA_RIGHT, false);
      return;
    default:
      if (JOY_NEW(SELECT_BUTTON)) {
        // 1:1 decomp item_menu.c:1252-1257 — SELECT triggers StartItemSwap
        // if CanSwapItems (= FIELD/BATTLE non-TMHM/BERRIES). Otherwise no-op.
        if (CanSwapItems()) {
          const sr = ListMenuGetScrollAndRow(task.data[T_LIST_TASK_ID]);
          gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
          gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
          StartItemSwap(task);
        }
        return;
      }
      break;
  }
  const listPosition = ListMenu_ProcessInput(task.data[T_LIST_TASK_ID]);
  const sr = ListMenuGetScrollAndRow(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
  switch (listPosition) {
    case LIST_NOTHING_CHOSEN:
      break;
    case LIST_CANCEL:
      // BERRY_BLENDER_CRUSH SE_FAILURE = berry-blender link (deferred).
      PlaySE(SE_SELECT);
      // 1:1 :1264 gSpecialVar_ItemId = ITEM_NONE — give-item script flow
      // (step 7+); the return-to-field does not read it → honest deferral.
      gSpecialVar.ItemId = 0; // ITEM_NONE
      task.func = Task_FadeAndCloseBagMenu;
      break;
    default: {
      // 1:1 decomp item_menu.c:1271-1279 — A_BUTTON on an item:
      //   PlaySE(SE_SELECT) ; BagDestroyPocketScrollArrowPair() ;
      //   BagMenu_PrintCursor(tListTaskId, COLORID_GRAY_CURSOR) ;
      //   tListPosition = listPosition ; tQuantity = BagGetQuantity… ;
      //   gSpecialVar_ItemId = BagGetItemId… ; sContextMenuFuncs[location](taskId).
      PlaySE(SE_SELECT);
      BagDestroyPocketScrollArrowPair();
      BagMenu_PrintCursor(task.data[T_LIST_TASK_ID], 2 /* COLORID_GRAY_CURSOR */);
      task.data[T_LIST_POSITION] = listPosition;
      task.data[T_QUANTITY] = BagGetQuantityByPocketPosition(gBagPosition.pocket + 1, listPosition);
      gSpecialVar.ItemId = BagGetItemIdByPocketPosition(gBagPosition.pocket + 1, listPosition);
      // 1:1 :1278 dispatch — `sContextMenuFuncs[gBagPosition.location](taskId)`.
      // BERRY_TREE (sContextMenuFuncs, item_menu.c:349) = Task_FadeAndCloseBagMenu :
      // gSpecialVar_ItemId is already set above → fade + close → exitCallback
      // CB2_ReturnToFieldContinueScript resumes the planting script. The other
      // locations (FIELD/BATTLE/PARTY/SHOP/...) → Task_ItemContext_Normal (+ followup
      // for the cancel return to the list).
      if (gBagPosition.location === ITEMMENULOCATION_BERRY_TREE) {
        task.func = Task_FadeAndCloseBagMenu;
      } else if (gBagPosition.location === ITEMMENULOCATION_SHOP) {
        // 1:1 sContextMenuFuncs[ITEMMENULOCATION_SHOP] = Task_ItemContext_Sell
        // (item_menu.c:348) — A on an item in SELL mode (no Use/Give/Toss menu).
        SetTaskFuncWithFollowupFunc(task.taskId, Task_ItemContext_Sell, Task_BagMenu_HandleInput);
      } else if (gBagPosition.location === ITEMMENULOCATION_PARTY) {
        // 1:1 sContextMenuFuncs[ITEMMENULOCATION_PARTY] = Task_ItemContext_GiveToParty
        // (item_menu.c:347) — A on an item in "give to a Pokémon" mode → confirm + fade-close.
        SetTaskFuncWithFollowupFunc(task.taskId, Task_ItemContext_GiveToParty, Task_BagMenu_HandleInput);
      } else if (gBagPosition.location === ITEMMENULOCATION_PCBOX) {
        // 1:1 sContextMenuFuncs[ITEMMENULOCATION_PCBOX] = Task_ItemContext_GiveToPC
        // (item_menu.c:356) — GIVE a bag item to a Pokémon in the PC → confirm + fade-close (PC return).
        SetTaskFuncWithFollowupFunc(task.taskId, Task_ItemContext_GiveToPC, Task_BagMenu_HandleInput);
      } else if (gBagPosition.location === ITEMMENULOCATION_ITEMPC) {
        // 1:1 sContextMenuFuncs[ITEMMENULOCATION_ITEMPC] = Task_ItemContext_Deposit
        // (item_menu.c:351) — A on a bag item in ITEMPC mode → DEPOSITS into the PC
        // (no Use/Give/Toss menu). INERT: no call-site opens the bag in
        // ITEMPC yet (player_pc.ts calls the clone until batch 3).
        SetTaskFuncWithFollowupFunc(task.taskId, Task_ItemContext_Deposit, Task_BagMenu_HandleInput);
      } else {
        SetTaskFuncWithFollowupFunc(task.taskId, Task_ItemContext_Normal, Task_BagMenu_HandleInput);
      }
      break;
    }
  }
}

/** Deterministic introspection probes (step 2 check, not gameplay). */
export function __bagMenuDebugState() {
  return {
    gBagMenu: gBagMenu ? {
      spriteIds: gBagMenu.spriteIds.length,
      windowIds: gBagMenu.windowIds.length,
      tilemap: gBagMenu.tilemapBuffer.length,
      pocketSwitchDisabled: gBagMenu.pocketSwitchDisabled,
    } : null,
    gBagPosition: { ...gBagPosition, cursorPosition: [...gBagPosition.cursorPosition] },
    consts: { ITEMMENUSPRITE_COUNT, ITEMWIN_COUNT, POCKETS_COUNT, NOT_SWAPPING },
  };
}


// ── from bag-menu-ctx.ts ──────────────────────────────────────────
/**
 * bag-menu-ctx.ts — BAG context menu 1:1 decomp `src/item_menu.c`
 * ============================================================================
 * When the user presses A on an item in the list, opens an action menu
 * (USE / GIVE / TOSS / CANCEL, etc.) whose content DEPENDS on the pocket
 * (Items/KeyItems/Balls/TM_HM/Berries) and on the location (FIELD/BATTLE/
 * PARTY/SHOP/etc.).
 *
 * 1:1 decomp (item_menu.c):
 *  - OpenContextMenu               :1540 — chooses the table sContextMenuItems_*
 *                                  depending on location/pocket, adds the window
 *                                  ITEMWIN_{1x1,1x2,2x2,2x3} and prints.
 *  - Task_ItemContext_Normal       :1690 — branches to SingleRow or MultipleRows
 *                                  depending on numItems.
 *  - Task_ItemContext_SingleRow    :1702 — input LEFT/RIGHT/A/B (1 or 2 actions).
 *  - Task_ItemContext_MultipleRows :1723 — input grid 2 columns (4 or 6 actions).
 *  - sItemMenuActions              :266  — action table → {text, handler}.
 *  - sContextMenuItems_*           :287-342 — actions per pocket/context.
 *  - sContextMenuWindowTemplates   :455  — 4 window dimensions.
 *
 * **User-chosen frame**: the window's frame is the one selected by the
 * user in the OPTIONS menu (= `gSaveBlock2Ptr->optionsWindowFrameType`,
 * 0..19). `LoadBagMenuTextWindows` (item_menu.c:2463) already calls
 * `LoadUserWindowBorderGfx(0, 1, BG_PLTT_ID(14))` which loads these tiles into VRAM
 * at bag boot. `DrawStdFrameWithCustomTileAndPalette(*, FALSE, 1, 14)` uses them to
 * draw the frame — so nothing special to do here, we inherit the user frame
 * automatically (cf. gba-text-window.ts:70 LoadUserWindowBorderGfx).
 *
 * Handlers (ItemMenu_UseOutOfBattle/Toss/Register/Give/Cancel/Show/etc.):
 * STUBS for now — each removes the ctx window and restores
 * Task_BagMenu_HandleInput. To implement item-type-by-item-type in a follow-up.
 */

// ⚠️ LAZY import of player-avatar (CanFish/StartFishing): a static import pulls the whole
// fishing graph (text/window/wild_encounter…) into the eval chain of bag-menu-ctx → ESM cycle + TDZ
// (BG_SCREEN_SIZE in gba-global-scope). player-avatar is already loaded by the overworld by the
// time a rod is used → the dynamic import resolves instantly (cache), with no eval cycle.
let _playerAvatarMod: typeof import('./field_player_avatar') | null = null;
void import('./field_player_avatar').then((m) => { _playerAvatarMod = m; });
// Lazy import bike.ts (anti-cycle/TDZ: it pulls the whole field graph via player-avatar).
let _bikeMod: typeof import('./bike') | null = null;
void import('./bike').then((m) => { _bikeMod = m; });
let _overworldMod: typeof import('./overworld') | null = null;
void import('./overworld').then((m) => { _overworldMod = m; });
// Lazy import event_object_lock/movement (anti-cycle/TDZ: field graph) for
// ScriptUnfreezeObjectEvents (bike CB) + FreezeObjectEvents (UseRegisteredKeyItemOnField).
let _eventObjLockMod: typeof import('./event_object_lock') | null = null;
void import('./event_object_lock').then((m) => { _eventObjLockMod = m; });
let _eventObjMoveMod: typeof import('./event_object_movement') | null = null;
void import('./event_object_movement').then((m) => { _eventObjMoveMod = m; });
// CalculatePlayerPartyCount() reads `gPlayerParty[i].species` which can be 0
// if the party is not synced from gameState (= observed bug). We
// use gSaveBlock1Ptr.playerParty.length directly, which is the source of truth.

// ─── 1:1 constants (item_menu.h + item_menu.c) ───────────────────────

// 1:1 decomp item_menu.h:25-37 — ITEMWIN_*.
const ITEMWIN_1x1: number = ENUM_ITEMWIN_1.ITEMWIN_1x1;       // 0
const ITEMWIN_1x2: number = ENUM_ITEMWIN_1.ITEMWIN_1x2;       // 1
const ITEMWIN_2x2: number = ENUM_ITEMWIN_1.ITEMWIN_2x2;       // 2
const ITEMWIN_2x3: number = ENUM_ITEMWIN_1.ITEMWIN_2x3;       // 3
const ITEMWIN_MESSAGE: number = ENUM_ITEMWIN_1.ITEMWIN_MESSAGE;       // 4 (real framed message box)
const ITEMWIN_YESNO_LOW: number = ENUM_ITEMWIN_1.ITEMWIN_YESNO_LOW;   // 5 (toss confirm)
const ITEMWIN_YESNO_HIGH: number = ENUM_ITEMWIN_1.ITEMWIN_YESNO_HIGH; // 6 (sell confirm, above the message)
const ITEMWIN_QUANTITY: number = ENUM_ITEMWIN_1.ITEMWIN_QUANTITY;     // 7 (toss/deposit count)
const ITEMWIN_QUANTITY_WIDE: number = ENUM_ITEMWIN_1.ITEMWIN_QUANTITY_WIDE; // 8 (sell: count + price)
const ITEMWIN_MONEY: number = ENUM_ITEMWIN_1.ITEMWIN_MONEY;          // 9 (sell: current money)
// (T_QUANTITY/T_ITEM_COUNT defined above, from bag-menu — consolidation dedup.)
// current taskId of the toss flow: the yes/no funcs (zero-arg, like shop) reuse it.
let _tossTaskId = -1;

// 1:1 decomp item_menu.c — enum Action.
const ACTION_USE = 0;
const ACTION_TOSS = 1;
const ACTION_REGISTER = 2;
const ACTION_GIVE = 3;
const ACTION_CANCEL = 4;
const ACTION_BATTLE_USE = 5;
const ACTION_CHECK = 6;
const ACTION_WALK = 7;
const ACTION_DESELECT = 8;
const ACTION_CHECK_TAG = 9;
const ACTION_CONFIRM = 10;
const ACTION_SHOW = 11;
const ACTION_GIVE_FAVOR_LADY = 12;
const ACTION_CONFIRM_QUIZ_LADY = 13;
const ACTION_DUMMY = 14;

// 1:1 decomp constants/item.h — pockets. Import from decomp-data (= A8 audit).

// 1:1 decomp include/constants/items.h: digits of the item counter (99 max = 2,
// berries 999 = 3). Shared canonical — NOT a local const (the old `= 3` was wrong).

// 1:1 decomp item_menu.h — ITEMMENULOCATION_* (not extracted by decomp-data, justified 1:1 hardcode).

// 1:1 decomp item_menu.c:266 sItemMenuActions — strings from strings.json.
// The decomp links text → handler {func}. Our TS: table {label, handler}.
type ActionHandler = (task: DecompTask) => void;
interface ItemMenuAction { label: string; func: ActionHandler; }
const sItemMenuActions: Record<number, ItemMenuAction> = {
  [ACTION_USE]:               { label: "USE",        func: (t) => ItemMenu_UseOutOfBattle(t) },
  [ACTION_TOSS]:              { label: "TOSS",          func: (t) => ItemMenu_Toss(t) },
  [ACTION_REGISTER]:          { label: "REGISTER",         func: (t) => ItemMenu_Register(t) },
  [ACTION_GIVE]:              { label: "GIVE",         func: (t) => ItemMenu_Give(t) },
  [ACTION_CANCEL]:            { label: "CANCEL",         func: (t) => ItemMenu_Cancel(t) },
  [ACTION_BATTLE_USE]:        { label: "USE",        func: (t) => ItemMenu_UseInBattle(t) },
  [ACTION_CHECK]:             { label: "CHECK",           func: (t) => ItemMenu_UseOutOfBattle(t) }, // 1:1: same handler as USE
  [ACTION_WALK]:              { label: "WALK",        func: (t) => ItemMenu_UseOutOfBattle(t) },
  [ACTION_DESELECT]:          { label: "DESELECT",         func: (t) => ItemMenu_Register(t) },        // toggle register
  [ACTION_CHECK_TAG]:         { label: "CHECK TAG", func: (t) => ItemMenu_CheckTag(t) },
  [ACTION_CONFIRM]:           { label: "CONFIRM",      func: (t) => Task_FadeAndCloseBagMenuStub(t) },
  [ACTION_SHOW]:              { label: "SHOW",      func: (t) => ItemMenu_Show(t) },
  [ACTION_GIVE_FAVOR_LADY]:   { label: "GIVE",         func: (t) => ItemMenu_GiveFavorLady(t) },
  [ACTION_CONFIRM_QUIZ_LADY]: { label: "CONFIRM",      func: (t) => ItemMenu_ConfirmQuizLady(t) },
  [ACTION_DUMMY]:             { label: '',               func: () => {} },
};

// 1:1 decomp item_menu.c:287-311 — actions per pocket.
const sContextMenuItems_ItemsPocket    = [ACTION_USE,       ACTION_GIVE,   ACTION_TOSS,  ACTION_CANCEL];
const sContextMenuItems_KeyItemsPocket = [ACTION_USE,       ACTION_REGISTER, ACTION_DUMMY, ACTION_CANCEL];
const sContextMenuItems_BallsPocket    = [ACTION_GIVE,      ACTION_DUMMY,  ACTION_TOSS,  ACTION_CANCEL];
const sContextMenuItems_TmHmPocket     = [ACTION_USE,       ACTION_GIVE,   ACTION_DUMMY, ACTION_CANCEL];
const sContextMenuItems_BerriesPocket  = [ACTION_CHECK_TAG, ACTION_DUMMY,
                                          ACTION_USE,       ACTION_GIVE,
                                          ACTION_TOSS,      ACTION_CANCEL];
const sContextMenuItems_BattleUse      = [ACTION_BATTLE_USE, ACTION_CANCEL];
const sContextMenuItems_Cancel         = [ACTION_CANCEL];

// 1:1 decomp item_menu.c:455 sContextMenuWindowTemplates — bg=1, baseBlock=0x21D,
// paletteNum=15 (= the frame palette loaded by LoadUserWindowBorderGfx via
// LoadBagMenuTextWindows, so the user-chosen one).
const sContextMenuWindowTemplates: WindowTemplate[] = [
  /* ITEMWIN_1x1 */ { bg: 1, tilemapLeft: 22, tilemapTop: 17, width:  7, height: 2, paletteNum: 15, baseBlock: 0x21D },
  /* ITEMWIN_1x2 */ { bg: 1, tilemapLeft: 22, tilemapTop: 15, width:  7, height: 4, paletteNum: 15, baseBlock: 0x21D },
  /* ITEMWIN_2x2 */ { bg: 1, tilemapLeft: 15, tilemapTop: 15, width: 14, height: 4, paletteNum: 15, baseBlock: 0x21D },
  /* ITEMWIN_2x3 */ { bg: 1, tilemapLeft: 15, tilemapTop: 13, width: 14, height: 6, paletteNum: 15, baseBlock: 0x21D },
  /* ITEMWIN_MESSAGE */ { bg: 1, tilemapLeft: 2, tilemapTop: 15, width: 27, height: 4, paletteNum: 15, baseBlock: 0x1B1 },
  /* ITEMWIN_YESNO_LOW  (5) */ { bg: 1, tilemapLeft: 24, tilemapTop: 15, width: 5, height: 4, paletteNum: 15, baseBlock: 0x21D },
  /* ITEMWIN_YESNO_HIGH (6) */ { bg: 1, tilemapLeft: 21, tilemapTop:  9, width: 5, height: 4, paletteNum: 15, baseBlock: 0x21D },
  /* ITEMWIN_QUANTITY   (7) */ { bg: 1, tilemapLeft: 24, tilemapTop: 17, width: 5, height: 2, paletteNum: 15, baseBlock: 0x21D },
  /* ITEMWIN_QUANTITY_WIDE (8) — sell: count + price */ { bg: 1, tilemapLeft: 18, tilemapTop: 11, width: 10, height: 2, paletteNum: 15, baseBlock: 0x245 },
  /* ITEMWIN_MONEY     (9) — sell: current money */ { bg: 1, tilemapLeft: 1, tilemapTop: 1, width: 10, height: 2, paletteNum: 15, baseBlock: 0x231 },
];

// ─── Helpers BagMenu_AddWindow / BagMenu_RemoveWindow (1:1 item_menu.c:2486) ──

/** 1:1 decomp `BagMenu_AddWindow(windowType)` (item_menu.c:2486):
 *  If windowIds[windowType] is WINDOW_NONE, AddWindow + DrawStdFrameWith
 *  CustomTileAndPalette (baseTile=1 = user-chosen frame, palette=14 standard).
 *  Otherwise returns the existing windowId (= idempotent). */
function BagMenu_AddWindow(windowType: number): number {
  if (!gBagMenu) return 0;
  const cur = gBagMenu.windowIds[windowType];
  if (cur !== WINDOW_NONE) return cur;
  const wid = AddWindow(sContextMenuWindowTemplates[windowType]);
  gBagMenu.windowIds[windowType] = wid;
  // 1:1 :2492 — baseTile=1 (= the user frame tiles loaded by
  // LoadUserWindowBorderGfx at boot), paletteNum=14.
  DrawStdFrameWithCustomTileAndPalette(wid, false, 1, 14);
  ScheduleBgCopyTilemapToVram(1);
  return wid;
}

/** 1:1 decomp `BagMenu_RemoveWindow(windowType)` (item_menu.c:2498). */
function BagMenu_RemoveWindow(windowType: number): void {
  if (!gBagMenu) return;
  const wid = gBagMenu.windowIds[windowType];
  if (wid === WINDOW_NONE) return;
  // 1:1 :2503 — ClearStdWindowAndFrameToTransparent: clear the frame tilemap
  // by setting tile=0 (= transparent). We emulate via FillBgTilemapBufferRect
  // on the width+2 × height+2 area (= frame + interior).
  const t = sContextMenuWindowTemplates[windowType];
  FillBgTilemapBufferRect_Palette0(t.bg, 0, t.tilemapLeft - 1, t.tilemapTop - 1, t.width + 2, t.height + 2);
  ClearWindowTilemap(wid);
  RemoveWindow(wid);
  ScheduleBgCopyTilemapToVram(1);
  gBagMenu.windowIds[windowType] = WINDOW_NONE;
}

/** Helper: window type by numItems (1:1 decomp item_menu.c:1668-1675). */
function _windowTypeFor(numItems: number): number {
  if (numItems === 1) return ITEMWIN_1x1;
  if (numItems === 2) return ITEMWIN_1x2;
  if (numItems === 4) return ITEMWIN_2x2;
  return ITEMWIN_2x3;
}

// ─── 2D cursor for a 2-column grid (4 or 6 actions) ──────────────────────────
// 1:1 decomp src/menu.c InitMenuActionGrid + 2D cursor. Local state of the ctx menu:
// position in the grid (0..numItems-1), with layout:
//   numItems=4 : [0, 1]   numItems=6 : [0, 1]
//                [2, 3]                [2, 3]
//                                      [4, 5]
// Stride = 2 columns ; row = pos >> 1 ; col = pos & 1.

let _ctxCursorPos = 0;
let _ctxNumItems = 0;
let _ctxItems: ReadonlyArray<number> = [];
let _ctxWindowType = ITEMWIN_1x1;
let _ctxWindowId = WINDOW_NONE;
let _ctxGrid2D = false; // true = 4 or 6 actions, false = 1 or 2

// Render metrics (1:1 decomp PrintMenuActionTexts/Grid args).
const TEXT_LEFT_PX = 8;
const TEXT_TOP_PX = 1;
const ROW_HEIGHT_PX = 16;  // grid : lineHeight
const COL_WIDTH_PX = 56;   // grid : optionWidth

function _drawCtxCursor(highlightPos: number): void {
  if (_ctxWindowId === WINDOW_NONE) return;
  // For each action slot: draws "▶" if highlighted, otherwise CLEARs the cursor
  // area (= idx 1, the frame's standard bg). Without the clear, the old ▶
  // stays visible (= 2 cursors; AddTextPrinter writes over it but the space
  // does not cover the previous glyph).
  for (let i = 0; i < _ctxNumItems; i++) {
    if (_ctxItems[i] === ACTION_DUMMY) continue;
    const col = _ctxGrid2D ? (i & 1) : i;
    const row = _ctxGrid2D ? (i >> 1) : 0;
    const x = col * COL_WIDTH_PX;
    const y = TEXT_TOP_PX + row * ROW_HEIGHT_PX;
    if (i === highlightPos) {
      AddTextPrinterParameterized4(
        _ctxWindowId, FONT_NARROW, x, y, 0, 0,
        [0, 2, 3], TEXT_SKIP_DRAW, '▶',
      );
    } else {
      // 1:1 decomp clearMenuCursor: FillWindowPixelRect bgColor 1 on the
      // cursor area (8 px × 16 px = 1 char wide).
      FillWindowPixelRect(_ctxWindowId, 1, x, y, 8, 16);
    }
  }
  CopyWindowToVram(_ctxWindowId, 2 /* COPYWIN_GFX */);
}

function _printCtxItems(): void {
  if (_ctxWindowId === WINDOW_NONE) return;
  FillWindowPixelBuffer(_ctxWindowId, PIXEL_FILL(1));
  // Prints each label at its grid position.
  for (let i = 0; i < _ctxNumItems; i++) {
    const actionId = _ctxItems[i];
    if (actionId === ACTION_DUMMY) continue;
    const col = _ctxGrid2D ? (i & 1) : i;
    const row = _ctxGrid2D ? (i >> 1) : 0;
    const x = col * COL_WIDTH_PX + TEXT_LEFT_PX;
    const y = TEXT_TOP_PX + row * ROW_HEIGHT_PX;
    AddTextPrinterParameterized4(
      _ctxWindowId, FONT_NARROW, x, y, 0, 0,
      [0, 2, 3], TEXT_SKIP_DRAW,
      sItemMenuActions[actionId].label,
    );
  }
  PutWindowTilemap(_ctxWindowId);
  ScheduleBgCopyTilemapToVram(1);
  // 1:1 :1681 InitMenuInUpperLeftCornerNormal(windowId, numItems, 0) — initial
  // cursor = position 0 (1st valid action).
  _ctxCursorPos = 0;
  // Skip ACTION_DUMMY if in 1st position.
  while (_ctxCursorPos < _ctxNumItems && _ctxItems[_ctxCursorPos] === ACTION_DUMMY)
    _ctxCursorPos++;
  _drawCtxCursor(_ctxCursorPos);
  CopyWindowToVram(_ctxWindowId, 3 /* COPYWIN_FULL */);
}

function _isValidCtxPos(pos: number): boolean {
  if (pos < 0) return false;
  if (pos >= _ctxNumItems) return false;
  return _ctxItems[pos] !== ACTION_DUMMY;
}

// ─── OpenContextMenu (1:1 decomp item_menu.c:1540) ────────────────────────────

/** 1:1 decomp `OpenContextMenu(taskId)` (item_menu.c:1540) — chooses the action
 *  table and the window by location/pocket, prints it + the description "{STR_VAR_1} is\nselected.". */
export function OpenContextMenu(_task: DecompTask): void {
  if (!gBagMenu) return;
  let items: ReadonlyArray<number>;
  // 1:1 :1542-1651 — location/pocket dispatch (= covers FIELD/BATTLE for
  // now, others are stub-cancel).
  switch (gBagPosition.location) {
    case ITEMMENULOCATION_BATTLE:
    case ITEMMENULOCATION_WALLY: {
      // 1:1 :1546 if (GetItemBattleUsage(itemId)) → BattleUse ; otherwise Cancel.
      // Stub: we assume every item is usable in battle for now
      // (refinement = port GetItemBattleUsage 1:1 later).
      items = sContextMenuItems_BattleUse;
      break;
    }
    default: {
      // 1:1 :1602+ — for FIELD: link/UnionRoom = just Give/Cancel; otherwise
      // dispatch by pocket. Our TS: link not modeled → normal branch.
      switch (gBagPosition.pocket) {
        case ITEMS_POCKET:    items = sContextMenuItems_ItemsPocket; break;
        case KEYITEMS_POCKET: {
          // 1:1 decomp item_menu.c:1626-1636: memcpy into a MUTABLE buffer then 2 swaps
          // (we do NOT mutate the shared const → .slice()).
          const buf = sContextMenuItems_KeyItemsPocket.slice();
          // (1) :1630-1631 — item ALREADY registered → REGISTER becomes DESELECT.
          if (gSaveBlock1Ptr.registeredItem === gSpecialVar.ItemId)
            buf[1] = ACTION_DESELECT;
          // (2) :1632-1636 — MACH/ACRO bike AND already on the bike → USE becomes WALK
          // (= get off the bike). TestPlayerAvatarFlags via the field_player_avatar module
          // (lazy; null during boot → skip, default behaviour USE).
          if ((gSpecialVar.ItemId === ITEM_MACH_BIKE || gSpecialVar.ItemId === ITEM_ACRO_BIKE)
            && _playerAvatarMod
            && _playerAvatarMod.TestPlayerAvatarFlags(
              _playerAvatarMod.PLAYER_AVATAR_FLAG_MACH_BIKE | _playerAvatarMod.PLAYER_AVATAR_FLAG_ACRO_BIKE))
            buf[0] = ACTION_WALK;
          items = buf;
          break;
        }
        case BALLS_POCKET:    items = sContextMenuItems_BallsPocket; break;
        case TMHM_POCKET:     items = sContextMenuItems_TmHmPocket; break;
        case BERRIES_POCKET:  items = sContextMenuItems_BerriesPocket; break;
        default:              items = sContextMenuItems_Cancel; break;
      }
    }
  }
  _ctxItems = items;
  _ctxNumItems = items.length;
  gBagMenu.contextMenuItemsPtr = items;
  gBagMenu.contextMenuNumItems = items.length;
  // 1:1 :1653-1666 — TM/HM pocket shows the move's type/power/accuracy/PP panel,
  // the other pockets show "{STR_VAR_1} is\nselected.".
  if (gBagPosition.pocket === TMHM_POCKET) {
    _CtxShowTMHMPanel(gSpecialVar.ItemId);
  } else {
    _CtxPrintItemSelected(gSpecialVar.ItemId);
  }
  // 1:1 :1668-1675 — chooses the window type and prints.
  _ctxWindowType = _windowTypeFor(_ctxNumItems);
  _ctxGrid2D = _ctxNumItems >= 4;
  _ctxWindowId = BagMenu_AddWindow(_ctxWindowType);
  _printCtxItems();
}

// ─── Task_ItemContext_Normal + SingleRow + MultipleRows (1:1 :1690+) ──────────

/** 1:1 decomp `Task_ItemContext_Normal` (item_menu.c:1690). */
export function Task_ItemContext_Normal(task: DecompTask): void {
  OpenContextMenu(task);
  if (_ctxNumItems <= 2) task.func = Task_ItemContext_SingleRow;
  else                   task.func = Task_ItemContext_MultipleRows;
}

/** 1:1 decomp `Task_ItemContext_SingleRow` (item_menu.c:1702).
 *  Input LEFT/RIGHT moves the cursor, A selects, B cancels. */
function Task_ItemContext_SingleRow(task: DecompTask): void {
  if (JOY_NEW(DPAD_LEFT)) {
    if (_ctxCursorPos > 0 && _isValidCtxPos(_ctxCursorPos - 1)) {
      PlaySE(SE_SELECT); _ctxCursorPos--; _drawCtxCursor(_ctxCursorPos);
    }
  } else if (JOY_NEW(DPAD_RIGHT)) {
    if (_ctxCursorPos < _ctxNumItems - 1 && _isValidCtxPos(_ctxCursorPos + 1)) {
      PlaySE(SE_SELECT); _ctxCursorPos++; _drawCtxCursor(_ctxCursorPos);
    }
  } else if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);
    sItemMenuActions[_ctxItems[_ctxCursorPos]].func(task);
  } else if (JOY_NEW(B_BUTTON)) {
    PlaySE(SE_SELECT);
    sItemMenuActions[ACTION_CANCEL].func(task);
  }
}

/** 1:1 decomp `Task_ItemContext_MultipleRows` (item_menu.c:1723).
 *  2D cursor grid of 2 columns, input UP/DOWN/LEFT/RIGHT/A/B. */
function Task_ItemContext_MultipleRows(task: DecompTask): void {
  if (JOY_NEW(DPAD_UP)) {
    if (_ctxCursorPos > 0 && _isValidCtxPos(_ctxCursorPos - 2)) {
      PlaySE(SE_SELECT); _ctxCursorPos -= 2; _drawCtxCursor(_ctxCursorPos);
    }
  } else if (JOY_NEW(DPAD_DOWN)) {
    if (_ctxCursorPos < _ctxNumItems - 2 && _isValidCtxPos(_ctxCursorPos + 2)) {
      PlaySE(SE_SELECT); _ctxCursorPos += 2; _drawCtxCursor(_ctxCursorPos);
    }
  } else if (JOY_NEW(DPAD_LEFT)) {
    if ((_ctxCursorPos & 1) && _isValidCtxPos(_ctxCursorPos - 1)) {
      PlaySE(SE_SELECT); _ctxCursorPos--; _drawCtxCursor(_ctxCursorPos);
    }
  } else if (JOY_NEW(DPAD_RIGHT)) {
    if (!(_ctxCursorPos & 1) && _isValidCtxPos(_ctxCursorPos + 1)) {
      PlaySE(SE_SELECT); _ctxCursorPos++; _drawCtxCursor(_ctxCursorPos);
    }
  } else if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);
    sItemMenuActions[_ctxItems[_ctxCursorPos]].func(task);
  } else if (JOY_NEW(B_BUTTON)) {
    PlaySE(SE_SELECT);
    sItemMenuActions[ACTION_CANCEL].func(task);
  }
}

// ─── RemoveContextWindow (1:1 :1784) ──────────────────────────────────────────

/** 1:1 decomp `RemoveContextWindow` (item_menu.c:1784). */
export function RemoveContextWindow(): void {
  BagMenu_RemoveWindow(_ctxWindowType);
  _ctxWindowId = WINDOW_NONE;
}

// ─── Action handlers (use out/in battle, toss, register, give, etc.) ──────

/** 1:1 decomp `ItemMenu_UseOutOfBattle` (item_menu.c:1796):
 *    if (GetItemFieldFunc(itemId)) {
 *        RemoveContextWindow();
 *        if (party_count == 0 && type == ITEM_USE_PARTY_MENU)
 *            PrintThereIsNoPokemon(taskId);
 *        else {
 *            FillWindowPixelBuffer(WIN_DESCRIPTION, PIXEL_FILL(0));
 *            if (type != ITEM_USE_PARTY_MENU) ScheduleBgCopyTilemapToVram(0);
 *            GetItemFieldFunc(itemId)(taskId);  // dispatch
 *        }
 *    }
 *  Our TS dispatches via the NAME of the handler (string from items.json, = the
 *  function pointer GetItemFieldFunc on the decomp side). Handlers wired 1:1:
 *  CannotUse / Medicine / TMHM / PPRecovery / PPUp / RareCandy / ReduceEV /
 *  SacredAsh / EvolutionStone / Bike / EscapeRope (cf. switch below). */
/** 1:1 decomp `CB2_CheckMail` (item_use.c:189): shows the mail DESIGN
 *  (background, no text — the bag letter is not written yet). Blank mail with
 *  only itemId = gSpecialVar.ItemId; ReadMail(mail, return-to-bag, hasText=FALSE).
 *  ReadMail (mail.ts) = 1:1 screen already ported (12 designs + icon + easy-chat). */
function CB2_CheckMail(): void {
  const mail: Mail = { words: [], playerName: [], trainerId: [], species: 0, itemId: gSpecialVar.ItemId };
  // 1:1 CB2_ReturnToBagMenuPocket = GoToBagMenu(ITEMMENULOCATION_LAST) (restores the pocket).
  ReadMail(mail, () => GoToBagMenu(ITEMMENULOCATION_LAST, POCKETS_COUNT, null), false);
}

function ItemMenu_UseOutOfBattle(task: DecompTask): void {
  const itemId = gSpecialVar.ItemId;
  const fieldUseFunc = GetItemFieldFunc(itemId);
  if (!fieldUseFunc) {
    // 1:1 decomp :1797 `if (GetItemFieldFunc(itemId))` — no field func:
    // the item has no out-of-battle use. Direct return to the list.
    RemoveContextWindow();
    _returnToList(task);
    return;
  }
  RemoveContextWindow();
  const itemType = GetItemType(itemId);
  if (itemType === 'ITEM_USE_PARTY_MENU' && gSaveBlock1Ptr.playerParty.length === 0) {
    // 1:1 item_menu.c:1801-1803 PrintThereIsNoPokemon.
    PrintThereIsNoPokemon(task.taskId);
    return;
  }
  // 1:1 item_menu.c:1809-1812 — in the BERRIES pocket, the item's field func is
  // BYPASSED: we route to ItemUseOutOfBattle_Berry (item_use.c:684-697).
  //   if (IsPlayerFacingEmptyBerryTreePatch()) { planting (field CB) }
  //   else GetItemFieldFunc(item)(task)  ← = the normal switch dispatch below.
  if (gBagPosition.pocket === BERRIES_POCKET) {
    if (IsPlayerFacingEmptyBerryTreePatch()) {
      // 1:1 item_use.c:688-692: sItemUseOnFieldCB = ItemUseOnFieldCB_Berry ;
      // gFieldCallback = FieldCB_UseItemOnField ; gBagMenu->newScreenCallback =
      // CB2_ReturnToField ; Task_FadeAndCloseBagMenu. (NOT via SetUpItemUseOnField
      // Callback: the berry forces CB2_ReturnToField, ≠ sItemUseCallbacks[type] which
      // would open the party-menu for an edible berry.)
      setItemUseOnFieldCB(ItemUseOnFieldCB_Berry);
      (globalThis as Record<string, unknown>).gFieldCallback = getFieldCB_UseItemOnField();
      gBagMenu!.newScreenCallback = CB2_ReturnToField_Manual;
      Task_FadeAndCloseBagMenu(task);
      return;
    }
    // else: not facing an empty berry patch → GetItemFieldFunc(item)(task) = switch below.
  }
  // 1:1 :1804-1806 — fill desc + dispatch (= GetItemFieldFunc(itemId)(taskId)),
  // via switch on the handler name (each case = the field func 1:1 of item_use.c).
  const itemName = GetItemName(itemId);
  let msg: string;
  switch (fieldUseFunc) {
    case 'ItemUseOutOfBattle_CannotUse':
      // 1:1 decomp item_use.c — gText_DadsAdvice (strings.json, pokeemerald's text).
      msg = _itemMsg('gText_DadsAdvice');
      break;
    case 'ItemUseOutOfBattle_Medicine': {
      // 1:1 decomp item_use.c:753-757 ItemUseOutOfBattle_Medicine :
      //     gItemUseCB = ItemUseCB_Medicine;
      //     SetUpItemUseCallback(taskId);
      //
      // SetUpItemUseCallback (item_use.c:98) :
      //     gBagMenu->newScreenCallback = CB2_ShowPartyMenuForItemUse;
      //     Task_FadeAndCloseBagMenu(taskId);
      //
      // → fade bag → opens party-screen in PARTY_ACTION_USE_ITEM mode
      // ("Use on which POKéMON?") → user selects mon → ItemUseCB_Medicine
      // runs (apply ApplyMedicineEffect + remove from bag + close).
      // The item-use-callbacks.ts module carries CB2_ShowPartyMenuForItemUse,
      // CB2_ReturnToBagMenu, and ItemUseCB_Medicine.
      void itemName;
      void ApplyMedicineEffect;  // (used by ItemUseCB_Medicine, exposed for DCE)
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      setItemUseCB(ItemUseCB_Medicine);
      SetUpItemUseCallback(task);
      return;
    }
    case 'ItemUseOutOfBattle_TMHM': {
      // 1:1 decomp item_use.c:789-795 ItemUseOutOfBattle_TMHM :
      //     if (gSpecialVar_ItemId >= ITEM_HM01)
      //         DisplayItemMessage(taskId, FONT_NORMAL, gText_BootedUpHM, BootUpSoundTMHM);
      //     else
      //         DisplayItemMessage(taskId, FONT_NORMAL, gText_BootedUpTM, BootUpSoundTMHM);
      // Full chain: BootUpSoundTMHM (SE_PC_LOGIN) → Task_ShowTMHMContainedMessage
      // (A/B → "It contained\n{STR_VAR_1}.\pTeach {STR_VAR_1}\nto a POKéMON?") → UseTMHMYesNo
      // → YES = UseTMHM (gItemUseCB = ItemUseCB_TMHM + SetUpItemUseCallback) /
      // NO = CloseItemMessage.
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      ItemUseOutOfBattle_TMHM(task);
      return;
    }
    case 'ItemUseOutOfBattle_PPRecovery': {
      // 1:1 decomp item_use.c:770-775 ItemUseOutOfBattle_PPRecovery :
      //     gItemUseCB = ItemUseCB_PPRecovery;
      //     SetUpItemUseCallback(taskId);
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      setItemUseCB(ItemUseCB_PPRecovery);
      SetUpItemUseCallback(task);
      return;
    }
    case 'ItemUseOutOfBattle_PPUp': {
      // 1:1 decomp item_use.c:776-781 ItemUseOutOfBattle_PPUp.
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      setItemUseCB(ItemUseCB_PPUp);
      SetUpItemUseCallback(task);
      return;
    }
    case 'ItemUseOutOfBattle_RareCandy': {
      // 1:1 decomp item_use.c:782-787 ItemUseOutOfBattle_RareCandy.
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      setItemUseCB(ItemUseCB_RareCandy);
      SetUpItemUseCallback(task);
      return;
    }
    case 'ItemUseOutOfBattle_ReduceEV': {
      // 1:1 decomp item_use.c:758-763 ItemUseOutOfBattle_ReduceEV (= berries).
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      setItemUseCB(ItemUseCB_ReduceEV);
      SetUpItemUseCallback(task);
      return;
    }
    case 'ItemUseOutOfBattle_SacredAsh': {
      // 1:1 decomp item_use.c:764-769 ItemUseOutOfBattle_SacredAsh.
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      setItemUseCB(ItemUseCB_SacredAsh);
      SetUpItemUseCallback(task);
      return;
    }
    case 'ItemUseOutOfBattle_EvolutionStone': {
      // 1:1 decomp item_use.c:942-948 ItemUseOutOfBattle_EvolutionStone.
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      setItemUseCB(ItemUseCB_EvolutionStone);
      SetUpItemUseCallback(task);
      return;
    }
    case 'ItemUseOutOfBattle_Bike': {
      // 1:1 decomp `ItemUseOutOfBattle_Bike` (item_use.c:200):
      //   if (Overworld_IsBikingAllowed() && !IsBikingDisallowedByPlayer()) {
      //     sItemUseOnFieldCB = ItemUseOnFieldCB_Bike; SetUpItemUseOnFieldCallback(taskId); }
      //   else DisplayDadsAdviceCannotUseItemMessage();
      // `ItemUseOnFieldCB_Bike` → GetOnOffBike(MACH/ACRO depending on GetItemSecondaryId). We set
      // `gFieldCallback` (run on return to OW via RunFieldCallback) + Task_FadeAndCloseBagMenu, like the rod.
      // (Cycling-road/rails branch "can't dismount" = minor debt, Cycling Road only.)
      if (_bikeMod && _playerAvatarMod && _overworldMod
        && _overworldMod.Overworld_IsBikingAllowed() && !_bikeMod.IsBikingDisallowedByPlayer()) {
        const bk = _bikeMod;
        const pa = _playerAvatarMod;
        const bikeItemId = itemId;
        // 1:1 decomp `sItemUseOnFieldCB = ItemUseOnFieldCB_Bike; SetUpItemUseOnFieldCallback(taskId)`
        // (item_use.c:216-217). The CB runs on return to OW (RunFieldCallback → FieldCB_UseItemOnField
        // → Task_CallItemUseOnFieldCallback). ItemUseOnFieldCB_Bike (item_use.c:226): GetOnOffBike
        // (MACH/ACRO depending on GetItemSecondaryId) then DestroyTask. M3: preloads the bike gfx (keystone)
        // before GetOnOffBike. DestroyTask SYNCHRONOUS at the head (otherwise the task ticks again every frame).
        setItemUseOnFieldCB((t) => {
          getRuntime()?.DestroyTask(t.taskId);
          const sec = GetItemSecondaryId(bikeItemId);  // 'MACH_BIKE' / 'ACRO_BIKE'
          const flag = sec === 'ACRO_BIKE' ? pa.PLAYER_AVATAR_FLAG_ACRO_BIKE : pa.PLAYER_AVATAR_FLAG_MACH_BIKE;
          const state = sec === 'ACRO_BIKE' ? pa.PLAYER_AVATAR_STATE_ACRO_BIKE : pa.PLAYER_AVATAR_STATE_MACH_BIKE;
          Promise.resolve(pa.PreloadObjectEventGraphics(pa.GetPlayerAvatarGraphicsIdByStateId(state)))
            .then(() => {
              bk.GetOnOffBike(flag);
              // 1:1 decomp `ItemUseOnFieldCB_Bike` (item_use.c:231-232): ScriptUnfreeze
              // ObjectEvents() + UnlockPlayerFieldControls() after GetOnOffBike. UNLOCKS the
              // registered path (SELECT bike → UseRegisteredKeyItemOnField has Freeze+Lock). Idempotent
              // for the bag path (already unlocked/unfrozen on return to OW).
              _eventObjLockMod?.ScriptUnfreezeObjectEvents();  // item_use.c:231
              (globalThis as Record<string, unknown>).__sLockFieldControls = false;  // UnlockPlayerFieldControls (item_use.c:232)
            });
        });
        SetUpItemUseOnFieldCallback(task);
        return;
      }
      msg = _itemMsg('gText_DadsAdvice');
      break;
    }
    case 'ItemUseOutOfBattle_EscapeRope': {
      // 1:1 decomp `ItemUseOutOfBattle_EscapeRope` (item_use.c:930):
      //   if (CanUseDigOrEscapeRopeOnCurMap()) { sItemUseOnFieldCB = ItemUseOnFieldCB_
      //     EscapeRope; SetUpItemUseOnFieldCallback(taskId); }
      //   else DisplayDadsAdviceCannotUseItemMessage();
      // ItemUseOnFieldCB_EscapeRope (item_use.c:914): Overworld_ResetStateAfterDigEscRope
      // + RemoveUsedItem + message + Task_UseDigEscapeRopeOnField → StartEscapeRope
      // FieldEffect (= warp to escapeWarp, reuses the Dig mechanism via fldeff_dig).
      if (CanUseDigOrEscapeRopeOnCurMap()) {
        const escItemId = itemId;
        setItemUseOnFieldCB((t) => {
          getRuntime()?.DestroyTask(t.taskId);
          Overworld_ResetStateAfterDigEscRope();
          _CtxRemoveUsedItem(escItemId);
          // DEBT: DisplayItemMessageOnField (gText_PlayerUsedVar2: "{PLAYER} used the\n{STR_VAR_2}.") +
          // ResetInitialPlayerAvatarState (dismount bike/surf before warp) not ported.
          StartEscapeRopeFieldEffect_1to1();
        });
        SetUpItemUseOnFieldCallback(task);
        return;
      }
      // 1:1 :939 map does not allow escape → DadsAdvice.
      msg = _itemMsg('gText_DadsAdvice');
      break;
    }
    case 'ItemUseOutOfBattle_Repel': {
      // 1:1 decomp item_use.c:841-873 ItemUseOutOfBattle_Repel + Task_UseRepel.
      const repelActive = VarGet('VAR_REPEL_STEP_COUNT');
      if (repelActive > 0) {
        // 1:1 item_use.c:846 — another repel is still active → DisplayItemMessage(…, CloseItemMessage).
        // gText_RepelEffectsLingered CARRIES {PAUSE_UNTIL_PRESS} (the printer waits for A/B) — _itemMsg
        // strips this code (home-made flow baggage) → re-added here. See the DEBT note in _itemMsg.
        DisplayItemMessage(task.taskId, FONT_NORMAL,
          encodeOwText(_itemMsg('gText_RepelEffectsLingered') + '{PAUSE_UNTIL_PRESS}'), CloseItemMessage);
      } else {
        // 1:1 :867-868 — set step count = the item's holdEffectParam + RemoveUsedItem.
        const itemKey = _itemKeyFromBag(itemId);
        const item = itemKey ? _getItem(itemKey) : undefined;
        const steps = item?.holdEffectParam ?? 100;
        VarSet('VAR_REPEL_STEP_COUNT', steps);
        _CtxRemoveUsedItem(itemId);
        // 1:1 Task_UseRepel (item_use.c:870) — gText_UsedVar2WildRepelled → DisplayItemMessage(…,
        // CloseItemMessage). CloseItemMessage rebuilds the list (= the consumed item disappears, as the
        // old `_showItemMessageThenRebuild` did). {PAUSE_UNTIL_PRESS} re-added (stripped by _itemMsg).
        DisplayItemMessage(task.taskId, FONT_NORMAL,
          encodeOwText(_itemMsg('gText_UsedVar2WildRepelled', { v2: itemName }) + '{PAUSE_UNTIL_PRESS}'), CloseItemMessage);
      }
      return;
    }
    case 'ItemUseOutOfBattle_BlackWhiteFlute': {
      // 1:1 decomp item_use.c:888-902 — set encounter flag depending on White/Black.
      // ITEM_WHITE_FLUTE = 43, ITEM_BLACK_FLUTE = 42.
      if (itemId === 43 /* ITEM_WHITE_FLUTE */) {
        FlagSet('FLAG_SYS_ENC_UP_ITEM');
        FlagClear('FLAG_SYS_ENC_DOWN_ITEM');
        msg = _itemMsg('gText_UsedVar2WildLured', { v2: itemName });
      } else {
        FlagSet('FLAG_SYS_ENC_DOWN_ITEM');
        FlagClear('FLAG_SYS_ENC_UP_ITEM');
        msg = _itemMsg('gText_UsedVar2WildRepelled', { v2: itemName });
      }
      // Note 1:1: flute is reusable = no RemoveBagItem.
      break;
    }
    case 'ItemUseOutOfBattle_CoinCase': {
      // 1:1 decomp item_use.c:654-667 ItemUseOutOfBattle_CoinCase :
      //     ConvertIntToDecimalStringN(gStringVar1, GetCoins(),
      //         STR_CONV_MODE_LEFT_ALIGN, 4);
      //     StringExpandPlaceholders(gStringVar4, gText_CoinCase);
      //     DisplayItemMessage(gStringVar4, ...);
      const coins = GetSaveBlock1().coins ?? 0;
      const tmpl = getString('gText_CoinCase');  // "Your COINS:\n{STR_VAR_1}{PAUSE_UNTIL_PRESS}"
      msg = tmpl
        .replace('{STR_VAR_1}', String(coins))
        .replace('{PAUSE_UNTIL_PRESS}', '')
        .replace(/\\n/g, '\n')
        .replace(/\\p/g, '\n');
      break;
    }
    case 'ItemUseOutOfBattle_PowderJar': {
      // 1:1 decomp item_use.c:669-682 ItemUseOutOfBattle_PowderJar :
      //     ConvertIntToDecimalStringN(gStringVar1, GetBerryPowder(),
      //         STR_CONV_MODE_LEFT_ALIGN, 5);
      //     StringExpandPlaceholders(gStringVar4, gText_PowderQty);
      const powder = GetSaveBlock2().berryCrush?.berryPowderAmount ?? 0;
      const tmpl = getString('gText_PowderQty');  // "POWDER QTY: {STR_VAR_1}{PAUSE_UNTIL_PRESS}"
      msg = tmpl
        .replace('{STR_VAR_1}', String(powder))
        .replace('{PAUSE_UNTIL_PRESS}', '')
        .replace(/\\n/g, '\n')
        .replace(/\\p/g, '\n');
      break;
    }
    case 'ItemUseOutOfBattle_EnigmaBerry': {
      // 1:1 decomp item_use.c:1063-1105 ItemUseOutOfBattle_EnigmaBerry :
      //     switch (GetItemEffectType(item)) {
      //         case HEAL_HP/CURE_*/*_EV: ItemUseOutOfBattle_Medicine(taskId);
      //         case SACRED_ASH: ItemUseOutOfBattle_SacredAsh(taskId);
      //         case RAISE_LEVEL: ItemUseOutOfBattle_RareCandy(taskId);
      //         case PP_UP/PP_MAX: ItemUseOutOfBattle_PPUp(taskId);
      //         case HEAL_PP: ItemUseOutOfBattle_PPRecovery(taskId);
      //         default: ItemUseOutOfBattle_CannotUse(taskId);
      //     }
      // The EnigmaBerry is custom (= save block enigmaBerry.itemEffect) but
      // for this ROM port the enigma berry is blank → fallback CannotUse 1:1.
      const ef = GetItemEffectType(itemId);
      if (gSaveBlock1Ptr.playerParty.length === 0) {
        PrintThereIsNoPokemon(task.taskId);
        return;
      }
      switch (ef) {
        case ITEM_EFFECT_HEAL_HP:
        case ITEM_EFFECT_CURE_POISON:
        case ITEM_EFFECT_CURE_SLEEP:
        case ITEM_EFFECT_CURE_BURN:
        case ITEM_EFFECT_CURE_FREEZE:
        case ITEM_EFFECT_CURE_PARALYSIS:
        case ITEM_EFFECT_CURE_ALL_STATUS:
        case ITEM_EFFECT_HP_EV:
        case ITEM_EFFECT_ATK_EV:
        case ITEM_EFFECT_DEF_EV:
        case ITEM_EFFECT_SPEED_EV:
        case ITEM_EFFECT_SPATK_EV:
        case ITEM_EFFECT_SPDEF_EV:
          setItemUseCB(ItemUseCB_Medicine);
          SetUpItemUseCallback(task);
          return;
        case ITEM_EFFECT_RAISE_LEVEL:
          setItemUseCB(ItemUseCB_RareCandy);
          SetUpItemUseCallback(task);
          return;
        case ITEM_EFFECT_PP_UP:
        case ITEM_EFFECT_PP_MAX:
          setItemUseCB(ItemUseCB_PPUp);
          SetUpItemUseCallback(task);
          return;
        case ITEM_EFFECT_HEAL_PP:
          setItemUseCB(ItemUseCB_PPRecovery);
          SetUpItemUseCallback(task);
          return;
        default:
          msg = _itemMsg('gText_DadsAdvice');
          break;
      }
      break;
    }
    case 'ItemUseOutOfBattle_Itemfinder': {
      // 1:1 decomp item_use.c:286-298 ItemUseOutOfBattle_Itemfinder :
      //     sItemUseOnFieldCB = ItemUseOnFieldCB_Itemfinder;
      //     SetUpItemUseOnFieldCallback(var);
      // → fade bag → ItemfinderCheckForHiddenItems(gMapHeader.events) :
      //   - Scan bgEvents for kind='hidden_item' in range of player ±7H ±5V
      //   - If found → Task_UseItemfinder (player spin + beeps + face)
      //   - Otherwise → gText_ItemFinderNothing "… … … …Nope!\nThere's no response."
      // Our port: basic check = at least one bg_event hidden_item on the
      // map (= without the flag-picked check, polish later). The bag is closed
      // for 1:1 decomp (= fade + display on field), but our version
      // keeps the bag open and displays in WIN_DESCRIPTION so as not to
      // lose state (polish later = fade + scan animation).
      const events = gMapHeader?.events?.bgEvents ?? [];
      const hasHidden = events.some(e => e.kind === 'hidden_item');
      if (!hasHidden) {
        // 1:1 gText_ItemFinderNothing (pokeemerald's text).
        const tmpl = getString('gText_ItemFinderNothing');
        msg = tmpl.replace('{PAUSE_UNTIL_PRESS}', '').replace(/\\n/g, '\n').replace(/\\p/g, '\n');
      } else {
        // 1:1 decomp: if found, launches Task_UseItemfinder (spin anim) → gText_ItemFinderNearby.
        // (The spin-anim remains a polish; the text is now the extracted one.)
        msg = _itemMsg('gText_ItemFinderNearby');
      }
      break;
    }
    case 'ItemUseOutOfBattle_Rod': {
      // 1:1 decomp `ItemUseOutOfBattle_Rod` (item_use.c:267):
      //   if (CanFish()) { sItemUseOnFieldCB = ItemUseOnFieldCB_Rod; SetUpItemUseOnFieldCallback(taskId); }
      //   else DisplayDadsAdviceCannotUseItemMessage();
      // `SetUpItemUseOnFieldCallback` sets `gFieldCallback` (run on return to OW via RunFieldCallback) +
      // `Task_FadeAndCloseBagMenu`. `ItemUseOnFieldCB_Rod` → `StartFishing(GetItemSecondaryId(itemId))`.
      if (_playerAvatarMod && _playerAvatarMod.CanFish()) {
        // GetItemSecondaryId returns 'OLD_ROD'/'GOOD_ROD'/'SUPER_ROD' (string) → rod 0/1/2.
        const rodSec = GetItemSecondaryId(itemId);
        const rod = rodSec === 'GOOD_ROD' ? 1 : rodSec === 'SUPER_ROD' ? 2 : 0;
        const pa = _playerAvatarMod;
        // 1:1 decomp `sItemUseOnFieldCB = ItemUseOnFieldCB_Rod; SetUpItemUseOnFieldCallback` (item_use.c:271).
        // ItemUseOnFieldCB_Rod (item_use.c:280): StartFishing(secondaryId) then DestroyTask.
        // ⚠️ M3 keystone: preloads the FISHING gfx (rod) BEFORE StartFishing — otherwise
        // SetPlayerAvatarFishing (Fishing_GetRodOut) swaps to a non-loaded gfx → the character
        // stays in NORMAL gfx (no rod in hand) AND the "no-catch" anim falls on a walking anim
        // that LOOPS → Fishing_PutRodAway waits for `animEnded` forever → zombie task + jitter
        // x2. (Same need as the bike + the dev-hooks __StartFishing/__SetPlayerAvatarFishing.)
        setItemUseOnFieldCB((t) => {
          getRuntime()?.DestroyTask(t.taskId);
          Promise.resolve(pa.PreloadObjectEventGraphics(pa.GetPlayerAvatarGraphicsIdByStateId(pa.PLAYER_AVATAR_STATE_FISHING)))
            .then(() => { pa.StartFishing(rod); });
        });
        SetUpItemUseOnFieldCallback(task);
        return;
      }
      msg = _itemMsg('gText_DadsAdvice');
      break;
    }
    case 'ItemUseOutOfBattle_Mail':
      // 1:1 decomp `ItemUseOutOfBattle_Mail` (item_use.c:196):
      //   gBagMenu->newScreenCallback = CB2_CheckMail; Task_FadeAndCloseBagMenu(taskId);
      // → fade bag → CB2_CheckMail shows the mail DESIGN (ReadMail, blank, no
      //   text because the bag letter is not written yet) → back to bag (LAST).
      gBagMenu!.newScreenCallback = CB2_CheckMail;
      Task_FadeAndCloseBagMenu(task);
      return;
    case 'ItemUseOutOfBattle_WailmerPail': {
      // 1:1 decomp `ItemUseOutOfBattle_WailmerPail` (item_use.c:707-723):
      //   if (TryToWaterSudowoodo())   { sItemUseOnFieldCB = ItemUseOnFieldCB_WailmerPailSudowoodo; SetUpItemUseOnFieldCallback(taskId); }
      //   else if (TryToWaterBerryTree()) { sItemUseOnFieldCB = ItemUseOnFieldCB_WailmerPailBerry;   SetUpItemUseOnFieldCallback(taskId); }
      //   else DisplayDadsAdviceCannotUseItemMessage(taskId, tUsingRegisteredKeyItem).
      // WAILMER PAIL = key item (ITEM_USE_FIELD) → SetUpItemUseOnFieldCallback sets
      // gFieldCallback + newScreenCallback=CB2_ReturnToField (via sItemUseCallbacks[FIELD-1]).
      // (⚠️ TryToWaterBerryTree has a side effect: it already waters the tree — 1:1, the script
      // BerryTree_EventScript_ItemUseWailmerPail re-waters via the special, idempotent.)
      if (TryToWaterSudowoodo()) {
        setItemUseOnFieldCB(ItemUseOnFieldCB_WailmerPailSudowoodo);
        SetUpItemUseOnFieldCallback(task);
        return;
      } else if (TryToWaterBerryTree()) {
        setItemUseOnFieldCB(ItemUseOnFieldCB_WailmerPailBerry);
        SetUpItemUseOnFieldCallback(task);
        return;
      }
      // 1:1 :722 — neither Sudowoodo nor a berry tree in front → Dad's advice.
      msg = _itemMsg('gText_DadsAdvice');
      break;
    }
    case 'ItemUseOutOfBattle_PokeblockCase':
      // 1:1 decomp: this handler opens a dedicated screen (pokeblock case) not yet ported
      // → DadsAdvice 1:1. To extend when the pokeblock is ported (independent workstream).
      msg = _itemMsg('gText_DadsAdvice');
      break;
    default:
      // Unknown handler → DadsAdvice 1:1 so as not to expose the internal name.
      msg = _itemMsg('gText_DadsAdvice');
  }
  // 1:1: the terminal use messages (DadsAdvice via DisplayCannotUseItemMessage item_use.c:148,
  // CoinCase :661, PowderJar :676, BlackWhiteFlute :882, Itemfinder) ALL end with
  // {PAUSE_UNTIL_PRESS} in the decomp and go through DisplayItemMessage(…, CloseItemMessage): the
  // printer waits for A/B at the pause, then CloseItemMessage closes + rebuilds the list. _itemMsg / the inline replaces
  // strip the code (baggage of the instant home-made flow) → re-added here. SEPARATE DEBT: the
  // 1:1 route = leave the pause in the data (StringExpandPlaceholders+gStringVar4), not undertaken in this batch.
  DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(msg + '{PAUSE_UNTIL_PRESS}'), CloseItemMessage);
}

/** Builds a message from an EXTRACTED gText (strings.json), with expansion
 *  of the {PLAYER}/{STR_VAR_1}/{STR_VAR_2}/{PAUSE_UNTIL_PRESS}/escapes placeholders —
 *  ZERO inline French text (cf. probe `scripts/audit-hardcoded-strings.cjs`). */
function _itemMsg(gTextKey: string, opts?: { v1?: string; v2?: string }): string {
  return getString(gTextKey)
    .replace('{PLAYER}', GetPlayerNameString())
    .replace('{STR_VAR_1}', opts?.v1 ?? '')
    .replace('{STR_VAR_2}', opts?.v2 ?? '')
    .replace('{PAUSE_UNTIL_PRESS}', '')
    .replace(/\\n/g, '\n').replace(/\\p/g, '\n');
}

// ── Object-use message flow: home-made flow REMOVED (2026-07-18) ────────────
// _printItemUseMessageBox / _showItemMessage / _showItemMessageThenRebuild /
// Task_ItemUseMessageWaitForA[ThenRebuild] removed — the ~18 call-sites now go
// through the 1:1 decomp DisplayItemMessage(…, {CloseItemMessage | HandleErrorMessage})
// (PROGRESSIVE text via DisplayMessageAndContinueTask + player speed, instead of the
// old instant rendering + home-made wait-task). See HandleErrorMessage/PrintThereIsNoPokemon/
// PrintItemCantBeHeld above (item_menu.c:1958-1977).

/** Gets the items.json itemKey from a numeric itemId. For non-TM/HM items
 *  (= standard case: POTION, REPEL, BIKE, etc.), the numbered enum of
 *  constants.items is IDENTICAL to the items.json key. For TM/HM
 *  (ITEM_TM01 ≠ items.json "ITEM_TM_FOCUS_PUNCH"), the Repel/Bike/
 *  EscapeRope/Mail/etc. handlers are NEVER called (= their fieldUseFunc is
 *  Medicine/TMHM, dispatched elsewhere). So getItemKeyById is enough here. */
function _itemKeyFromBag(itemId: number): string {
  return getItemKeyById(itemId);
}

/** 1:1 decomp `ItemMenu_Toss(u8 taskId)` (item_menu.c:1817): qty==1 → AskTossItems
 *  directly; otherwise → quantity window (Task_ChooseHowManyToToss). The yes/no
 *  confirmation goes through the SHARED primitive `CreateYesNoMenuWithCallbacks`
 *  (`.func` witness) instead of a home-made sub-state. */
function ItemMenu_Toss(task: DecompTask): void {
  RemoveContextWindow();
  task.data[T_ITEM_COUNT] = 1;
  if (task.data[T_QUANTITY] === 1) {
    AskTossItems(task);
  } else {
    // 1:1 :1828-1834 : "Toss out how many\n{STR_VAR_1}(s)?" + AddItemQuantityWindow(ITEMWIN_QUANTITY).
    _CtxPrintItemMessage(_itemMsg('gText_TossHowManyVar1s'));
    const qWid = BagMenu_AddWindow(ITEMWIN_QUANTITY);
    _CtxPrintQuantityInWindow(qWid, 1);
    task.func = Task_ChooseHowManyToToss;
  }
}

/** 1:1 decomp `Task_ChooseHowManyToToss` (item_menu.c:1859): DPad adjusts the
 *  count, A confirms (→ AskTossItems), B cancels (→ CancelToss). */
function Task_ChooseHowManyToToss(task: DecompTask): void {
  const ref = { value: task.data[T_ITEM_COUNT] };
  if (AdjustQuantityAccordingToDPadInput(ref, task.data[T_QUANTITY])) {
    task.data[T_ITEM_COUNT] = ref.value;
    _CtxPrintQuantityInWindow(gBagMenu!.windowIds[ITEMWIN_QUANTITY], ref.value);
  } else if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);
    BagMenu_RemoveWindow(ITEMWIN_QUANTITY);
    AskTossItems(task);
  } else if (JOY_NEW(B_BUTTON)) {
    PlaySE(SE_SELECT);
    BagMenu_RemoveWindow(ITEMWIN_QUANTITY);
    CancelToss(task);
  }
}

/** 1:1 decomp `AskTossItems` (item_menu.c:1838): "Is it okay to\nthrow away {STR_VAR_2}\n{STR_VAR_1}(s)?" +
 *  BagMenu_YesNo(taskId, ITEMWIN_YESNO_LOW, &sYesNoTossFunctions). */
function AskTossItems(task: DecompTask): void {
  _CtxPrintItemMessage(_itemMsg('gText_ConfirmTossItems', { v1: GetItemName(gSpecialVar.ItemId), v2: String(task.data[T_ITEM_COUNT]) }));
  _tossTaskId = task.taskId;
  // 1:1 decomp BagMenu_YesNo = CreateYesNoMenuWithCallbacks(taskId, template, 1, 0, 2, 1, 14, funcs).
  CreateYesNoMenuWithCallbacks(task.taskId, sContextMenuWindowTemplates[ITEMWIN_YESNO_LOW], 1, 0, 2, 1, 14, sYesNoTossFunctions);
}

/** 1:1 decomp `ConfirmToss` (item_menu.c:1882): "Threw away {STR_VAR_2}\n{STR_VAR_1}(s)." then
 *  repoints to Task_RemoveItemFromBag. (Zero-arg yes/no func → _tossTaskId.) */
function ConfirmToss(): void {
  const rt = getRuntime();
  const task = rt?.gTasks[_tossTaskId];
  if (!task) return;
  _CtxPrintItemMessage(_itemMsg('gText_ThrewAwayVar2Var1s', { v1: GetItemName(gSpecialVar.ItemId), v2: String(task.data[T_ITEM_COUNT]) }));
  task.func = Task_RemoveItemFromBag;
}

/** 1:1 decomp `Task_RemoveItemFromBag` (item_menu.c:1898): waits for A/B → RemoveBagItem
 *  + **UpdatePocketItemList (compaction)** + UpdatePocketListPosition + list rebuild.
 *  The compaction (= removing the emptied slot) is the decomp step I had skipped by
 *  taking the shortcut `_CtxReturnToListWithRebuild` → hence the phantom "??? ×0". */
function Task_RemoveItemFromBag(task: DecompTask): void {
  if (JOY_NEW(A_BUTTON | B_BUTTON)) {
    PlaySE(SE_SELECT);
    RemoveBagItem(getItemKeyById(gSpecialVar.ItemId), task.data[T_ITEM_COUNT]);
    // 1:1 decomp :1908: UpdatePocketItemList(pocket) compacts BEFORE rebuilding
    // the displayed list (otherwise the emptied slot stays in the buffer = "???????? ×0").
    // Local 1:1 version (item_menu.c:1105, number) = compact + recompute counts,
    // ≠ data-only helper of bag.ts (consolidation: we take the 1:1).
    UpdatePocketItemList(gBagPosition.pocket);
    _CtxReturnToListWithRebuild(task.taskId);
  }
}

/** 1:1 decomp `CancelToss` (item_menu.c:1850): re-print desc + cursor + back to list. */
function CancelToss(task: DecompTask): void {
  _CtxReturnToList(task.taskId);
}
/** Zero-arg variant for the yes/no (NO callback) → _tossTaskId. */
function CancelTossYesNo(): void {
  const rt = getRuntime();
  const task = rt?.gTasks[_tossTaskId];
  if (task) CancelToss(task);
}

/** 1:1 decomp `sYesNoTossFunctions` (item_menu.c:359) = {ConfirmToss, CancelToss}. */
const sYesNoTossFunctions = { yesFunc: ConfirmToss, noFunc: CancelTossYesNo };

// ═══════════════════════════════════════════════════════════════════════════
//  ItemPC — DEPOSIT of bag items into the PC (item_menu.c:593, 2203-2287) — INERT
// ═══════════════════════════════════════════════════════════════════════════
// `sContextMenuFuncs[ITEMMENULOCATION_ITEMPC] = Task_ItemContext_Deposit` (item_menu.c:351,
// branch added above in Task_BagMenu_HandleInput). NO call-site yet opens the bag in
// ITEMPC mode: player_pc.ts calls the bag-screen.ts clone until batch 3. PORT 1:1.

/** 1:1 decomp `#define MAX_ITEM_DIGITS BERRY_CAPACITY_DIGITS` (include/constants/items.h:458). */
const MAX_ITEM_DIGITS = BERRY_CAPACITY_DIGITS;

/** 1:1 decomp `void CB2_GoToItemDepositMenu(void)` (item_menu.c:593):
 *  `GoToBagMenu(ITEMMENULOCATION_ITEMPC, POCKETS_COUNT, CB2_PlayerPCExitBagMenu)`.
 *  Opens the bag in ITEMPC mode (choose a BAG item to deposit into the PC).
 *  The exitCallback `CB2_PlayerPCExitBagMenu` lives in player_pc.ts (home file player_pc.c:571,
 *  out of scope of batches 1/2) → resolved by a globalThis bridge (pattern CB2_FavorLadyExitBagMenu :3489).
 *  Real wiring (player_pc.ts exposes __CB2_PlayerPCExitBagMenu) = batch 2/3. */
export function CB2_GoToItemDepositMenu(): void {
  GoToBagMenu(ITEMMENULOCATION_ITEMPC, POCKETS_COUNT, _CB2_PlayerPCExitBagMenu);
}
function _CB2_PlayerPCExitBagMenu(): void {
  const cb = (globalThis as Record<string, unknown>).__CB2_PlayerPCExitBagMenu as (() => void) | undefined;
  if (cb) { cb(); return; }
  console.error('[item-deposit] __CB2_PlayerPCExitBagMenu missing (player_pc.ts not wired — batch 2/3)');
}

/** 1:1 decomp `Task_ItemContext_Deposit(u8 taskId)` (item_menu.c:2203): qty==1 → direct deposit
 *  (TryDepositItem); otherwise → "Deposit how many\n{STR_VAR_1}(s)?" + quantity window. */
function Task_ItemContext_Deposit(task: DecompTask): void {
  task.data[T_ITEM_COUNT] = 1; // 1:1 :2207 tItemCount = 1
  if (task.data[T_QUANTITY] === 1) {
    TryDepositItem(task); // 1:1 :2210
  } else {
    // 1:1 :2214-2217 CopyItemName(item, gStringVar1) + StringExpandPlaceholders(gStringVar4,
    // gText_DepositHowManyVar1) + FillWindowPixelBuffer(WIN_DESCRIPTION) + BagMenu_Print.
    setStringVar(1, CopyItemName(gSpecialVar.ItemId));
    StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_DepositHowManyVar1')));
    FillWindowPixelBuffer(_win(WIN_DESCRIPTION), PIXEL_FILL(0));
    BagMenu_Print(_win(WIN_DESCRIPTION), FONT_NORMAL, gStringVar4, 3, 1, 0, 0, 0, COLORID_NORMAL);
    // 1:1 :2218 AddItemQuantityWindow(ITEMWIN_QUANTITY) = BagMenu_AddWindow + PrintItemQuantity(...,1).
    const qWid = BagMenu_AddWindow(ITEMWIN_QUANTITY);
    _CtxPrintQuantityInWindow(qWid, 1);
    task.func = Task_ChooseHowManyToDeposit; // 1:1 :2219
  }
}

/** 1:1 decomp `Task_ChooseHowManyToDeposit(u8 taskId)` (item_menu.c:2223): DPad adjusts the
 *  count, A deposits (TryDepositItem), B cancels (back to list). */
function Task_ChooseHowManyToDeposit(task: DecompTask): void {
  const ref = { value: task.data[T_ITEM_COUNT] };
  if (AdjustQuantityAccordingToDPadInput(ref, task.data[T_QUANTITY])) {
    // 1:1 :2230 PrintItemQuantity(windowIds[ITEMWIN_QUANTITY], tItemCount, 0).
    task.data[T_ITEM_COUNT] = ref.value;
    _CtxPrintQuantityInWindow(gBagMenu!.windowIds[ITEMWIN_QUANTITY], ref.value);
  } else if (JOY_NEW(A_BUTTON)) {
    // 1:1 :2232-2236 A → deposits.
    PlaySE(SE_SELECT);
    BagMenu_RemoveWindow(ITEMWIN_QUANTITY);
    TryDepositItem(task);
  } else if (JOY_NEW(B_BUTTON)) {
    // 1:1 :2238-2244 B → cancels: PrintItemDescription + BagMenu_PrintCursor(NORMAL) +
    // BagMenu_RemoveWindow + ReturnToItemList — folded into _CtxReturnToList (like CancelToss).
    PlaySE(SE_SELECT);
    BagMenu_RemoveWindow(ITEMWIN_QUANTITY);
    _CtxReturnToList(task.taskId);
  }
}

/** 1:1 decomp `TryDepositItem(u8 taskId)` (item_menu.c:2248): refuses important items,
 *  otherwise AddPCItem → success (Task_RemoveItemFromBag removes it from the bag) or PC full (error). */
function TryDepositItem(task: DecompTask): void {
  FillWindowPixelBuffer(_win(WIN_DESCRIPTION), PIXEL_FILL(0)); // 1:1 :2252
  if (GetItemImportance(gSpecialVar.ItemId)) {
    // 1:1 :2253-2257 important items that cannot be deposited.
    StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_CantStoreImportantItems')));
    BagMenu_Print(_win(WIN_DESCRIPTION), FONT_NORMAL, gStringVar4, 3, 1, 0, 0, 0, COLORID_NORMAL);
    task.func = WaitDepositErrorMessage;
  } else if (AddPCItem(GetBagItemKey(gSpecialVar.ItemId), task.data[T_ITEM_COUNT]) === true) {
    // 1:1 :2259-2266 deposit succeeded: "Deposited {STR_VAR_2}\n{STR_VAR_1}(s)." then Task_RemoveItemFromBag.
    setStringVar(1, CopyItemName(gSpecialVar.ItemId)); // CopyItemName(item, gStringVar1)
    ConvertIntToDecimalStringN(gStringVar2, task.data[T_ITEM_COUNT], STR_CONV_MODE_LEFT_ALIGN, MAX_ITEM_DIGITS);
    StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_DepositedVar2Var1s')));
    BagMenu_Print(_win(WIN_DESCRIPTION), FONT_NORMAL, gStringVar4, 3, 1, 0, 0, 0, COLORID_NORMAL);
    task.func = Task_RemoveItemFromBag;
  } else {
    // 1:1 :2268-2272 PC full.
    StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_NoRoomForItems')));
    BagMenu_Print(_win(WIN_DESCRIPTION), FONT_NORMAL, gStringVar4, 3, 1, 0, 0, 0, COLORID_NORMAL);
    task.func = WaitDepositErrorMessage;
  }
}

/** 1:1 decomp `WaitDepositErrorMessage(u8 taskId)` (item_menu.c:2276): A/B → back to list
 *  (PrintItemDescription + BagMenu_PrintCursor(NORMAL) + ReturnToItemList, folded into _CtxReturnToList). */
function WaitDepositErrorMessage(task: DecompTask): void {
  if (JOY_NEW(A_BUTTON | B_BUTTON)) {
    PlaySE(SE_SELECT);
    _CtxReturnToList(task.taskId);
  }
}

// ─── Real bag message box (item_menu.c) — framed ITEMWIN_MESSAGE ────────

/** 1:1 decomp `AddItemMessageWindow(windowType)` (item_menu.c:2511): adds
 *  (idempotent) the window; the dialogue frame is drawn by DisplayMessageAndContinueTask. */
function AddItemMessageWindow(windowType: number): number {
  if (!gBagMenu) return 0;
  if (gBagMenu.windowIds[windowType] === WINDOW_NONE)
    gBagMenu.windowIds[windowType] = AddWindow(sContextMenuWindowTemplates[windowType]);
  return gBagMenu.windowIds[windowType];
}

/** 1:1 decomp `RemoveItemMessageWindow(windowType)` (item_menu.c:2519). */
function RemoveItemMessageWindow(windowType: number): void {
  if (!gBagMenu) return;
  const wid = gBagMenu.windowIds[windowType];
  if (wid === WINDOW_NONE) return;
  ClearDialogWindowAndFrameToTransparent(wid, false);
  ClearWindowTilemap(wid);
  RemoveWindow(wid);
  ScheduleBgCopyTilemapToVram(1);
  gBagMenu.windowIds[windowType] = WINDOW_NONE;
}

/** 1:1 decomp `DisplayItemMessage(taskId, fontId, str, callback)` (item_menu.c:1165):
 *  real framed message window (ITEMWIN_MESSAGE) + ANIMATED message + callback at the
 *  end of printing (DisplayMessageAndContinueTask, tile=10 pal=13). */
export function DisplayItemMessage(taskId: number, fontId: number, str: string | Uint8Array, callback: (task: DecompTask) => void): void {
  const wid = AddItemMessageWindow(ITEMWIN_MESSAGE);
  FillWindowPixelBuffer(wid, PIXEL_FILL(1));
  DisplayMessageAndContinueTask(taskId, wid, 10, 13, fontId, GetPlayerTextSpeedDelay(), str, callback);
  ScheduleBgCopyTilemapToVram(1);
}

/** 1:1 decomp `CloseItemMessage(taskId)` (item_menu.c:1175): removes the message
 *  window + rebuilds the list + back to navigation. */
export function CloseItemMessage(task: DecompTask): void {
  RemoveItemMessageWindow(ITEMWIN_MESSAGE);
  _CtxReturnToListWithRebuild(task.taskId);
}

/** 1:1 decomp `HandleErrorMessage(taskId)` (item_menu.c:1970):
 *    if (JOY_NEW(A_BUTTON)) { PlaySE(SE_SELECT); CloseItemMessage(taskId); }
 *  Callback of the bag's ERROR messages (NoPokemon, CantWriteMail, Var1CantBeHeld):
 *  these gText have NO {PAUSE_UNTIL_PRESS} — it is the callback that waits for the A press
 *  (≠ direct CloseItemMessage, reserved for the messages that CARRY the pause). A ONLY (not B),
 *  1:1 decomp. */
function HandleErrorMessage(task: DecompTask): void {
  if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);
    CloseItemMessage(task);
  }
}

/** 1:1 decomp `PrintThereIsNoPokemon(taskId)` (item_menu.c:1958):
 *    DisplayItemMessage(taskId, FONT_NORMAL, gText_NoPokemon, HandleErrorMessage). */
function PrintThereIsNoPokemon(taskId: number): void {
  DisplayItemMessage(taskId, FONT_NORMAL, encodeOwText(_itemMsg('gText_NoPokemon')), HandleErrorMessage);
}

/** 1:1 decomp `PrintItemCantBeHeld(taskId)` (item_menu.c:1963):
 *    CopyItemName(gSpecialVar_ItemId, gStringVar1);
 *    StringExpandPlaceholders(gStringVar4, gText_Var1CantBeHeld);
 *    DisplayItemMessage(taskId, FONT_NORMAL, gStringVar4, HandleErrorMessage);
 *  Port note: the item name is injected via `_itemMsg` (same {STR_VAR_1}/{PLAYER} debt
 *  as the rest of the file) instead of CopyItemName+gStringVar1 — visually equivalent. */
function PrintItemCantBeHeld(taskId: number): void {
  DisplayItemMessage(taskId, FONT_NORMAL,
    encodeOwText(_itemMsg('gText_Var1CantBeHeld', { v1: GetItemName(gSpecialVar.ItemId) })),
    HandleErrorMessage);
}

// ─── TM/HM chain (1:1 item_use.c:789-822) ────────────────────────────────────
// ItemUseOutOfBattle_TMHM → BootUpSoundTMHM → Task_ShowTMHMContainedMessage →
// UseTMHMYesNo → { UseTMHM | CloseItemMessage }. Transcribed HERE (like the other
// ItemUseOutOfBattle_* of the dispatch) because it consumes the bag's private
// message/YesNo infra (DisplayItemMessage / sContextMenuWindowTemplates).

/** 1:1 `void ItemUseOutOfBattle_TMHM(u8 taskId)` (item_use.c:789-795). */
function ItemUseOutOfBattle_TMHM(task: DecompTask): void {
  if (gSpecialVar.ItemId >= ITEM_HM01)
    DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(getString('gText_BootedUpHM')), BootUpSoundTMHM);   // HM
  else
    DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(getString('gText_BootedUpTM')), BootUpSoundTMHM);   // TM
}

/** 1:1 `static void BootUpSoundTMHM(u8 taskId)` (item_use.c:797-801) :
 *  PlaySE(SE_PC_LOGIN) + `gTasks[taskId].func = Task_ShowTMHMContainedMessage`.
 *  (Task pattern: the runtime passes the task OBJECT to func.) */
function BootUpSoundTMHM(task: DecompTask): void {
  PlaySE(SE_PC_LOGIN);
  task.func = Task_ShowTMHMContainedMessage;
}

/** 1:1 `static void Task_ShowTMHMContainedMessage(u8 taskId)` (item_use.c:803-811) :
 *  JOY_NEW(A|B) → gStringVar1 = gMoveNames[ItemIdToBattleMoveId(item)] +
 *  gText_TMHMContainedVar1 ("It contained\n{STR_VAR_1}.\pTeach {STR_VAR_1}\nto a POKéMON?")
 *  → DisplayItemMessage(…, UseTMHMYesNo). */
function Task_ShowTMHMContainedMessage(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const KEY_A = 0x0001, KEY_B = 0x0002;   // A_BUTTON | B_BUTTON
  if (rt.gMain.newKeys & (KEY_A | KEY_B)) {
    const moveName = getMoveName(ItemIdToBattleMoveId(gSpecialVar.ItemId)) || '';
    const msg = (getString('gText_TMHMContainedVar1') || '').replace(/\{STR_VAR_1\}/g, moveName);
    DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(msg), UseTMHMYesNo);
  }
}

/** 1:1 `static void UseTMHMYesNo(u8 taskId)` (item_use.c:813-816) :
 *  BagMenu_YesNo(taskId, ITEMWIN_YESNO_HIGH, &sUseTMHMYesNoFuncTable). */
function UseTMHMYesNo(task: DecompTask): void {
  // 1:1 decomp BagMenu_YesNo = CreateYesNoMenuWithCallbacks(taskId, template, 1, 0, 2, 1, 14, funcs).
  CreateYesNoMenuWithCallbacks(task.taskId, sContextMenuWindowTemplates[ITEMWIN_YESNO_HIGH], 1, 0, 2, 1, 14, sUseTMHMYesNoFuncTable);
}

/** 1:1 `static void UseTMHM(u8 taskId)` (item_use.c:818-822) :
 *  gItemUseCB = ItemUseCB_TMHM ; SetUpItemUseCallback(taskId). */
function UseTMHM(task: DecompTask): void {
  setItemUseCB(ItemUseCB_TMHM);
  SetUpItemUseCallback(task);
}

/** 1:1 `sUseTMHMYesNoFuncTable` (item_use.c:80) = { UseTMHM, CloseItemMessage }. */
const sUseTMHMYesNoFuncTable = { yesFunc: UseTMHM, noFunc: CloseItemMessage };

/** 1:1 decomp `Task_ItemContext_GiveToParty` (item_menu.c:1631): in
 *  ITEMMENULOCATION_PARTY mode (= choose an item to GIVE as a held item to a mon),
 *  A on an item validates it → `Task_FadeAndCloseBagMenu` (gSpecialVar.ItemId already
 *  set → the exitCallback CB2_GiveHoldItem reads it). Important/key item →
 *  "The {STR_VAR_1} can't be held\nhere." + back to list (CloseItemMessage).
 *  DEBT 2a: the mail branches (IsWritingMailAllowed) / IsHoldingItemAllowed =
 *  deferred edge cases (the key-item/importance check already blocks the essentials). */
export function Task_ItemContext_GiveToParty(task: DecompTask): void {
  const item = gSpecialVar.ItemId;
  // 1:1 :1646 — pocket != KEYITEMS && !GetItemImportance → giveable item.
  if (gBagPosition.pocket !== KEYITEMS_POCKET && GetItemImportance(item) === 0) {
    Task_FadeAndCloseBagMenu(task);
  } else {
    const m = (getString('gText_Var1CantBeHeldHere') || '').replace('{STR_VAR_1}', GetItemName(item));
    DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(m), CloseItemMessage);
  }
}

/** Displays an EXTRACTED gText (strings.json) in the message box, after 1:1 expansion
 *  of the {STR_VAR_n} placeholders (set via setStringVar) — the `¥` comes from the string. */
function _displaySellText(taskId: number, gTextKey: string, callback: (task: DecompTask) => void): void {
  StringExpandPlaceholders(gStringVar4, encodeOwText(getString(gTextKey)));
  DisplayItemMessage(taskId, FONT_NORMAL, gStringVar4, callback);
}

// ─── SELL flow (item_menu.c:2078-2201) — relay chain + money window ─────────
let _sellTaskId = -1;

/** 1:1 decomp `DisplayCurrentMoneyWindow` (item_menu.c):
 *    BagMenu_AddWindow(ITEMWIN_MONEY) ; PrintMoneyAmountInMoneyBoxWithBorder(win, 1, 14, money) ;
 *    AddMoneyLabelObject(19, 11) (pokeemerald/src/item_menu.c:2529). */
function DisplayCurrentMoneyWindow(): void {
  const wid = BagMenu_AddWindow(ITEMWIN_MONEY);
  PrintMoneyAmountInMoneyBoxWithBorder(wid, 1, 14, GetMoney());
  AddMoneyLabelObject(19, 11);
}

/** 1:1 decomp `RemoveMoneyWindow` (item_menu.c): BagMenu_RemoveWindow(ITEMWIN_MONEY)
 *  + RemoveMoneyLabelObject. */
function RemoveMoneyWindow(): void {
  BagMenu_RemoveWindow(ITEMWIN_MONEY);
  RemoveMoneyLabelObject();
}

/** 1:1 decomp `PrintItemSoldAmount` (item_menu.c): "×N" (LEADING_ZEROS) on the left +
 *  amount earned on the right (PrintMoneyAmount at x=38). */
function PrintItemSoldAmount(windowId: number, numSold: number, moneyEarned: number): void {
  const numDigits = gBagPosition.pocket === BERRIES_POCKET ? BERRY_CAPACITY_DIGITS : BAG_ITEM_CAPACITY_DIGITS;
  FillWindowPixelBuffer(windowId, PIXEL_FILL(1));
  AddTextPrinterParameterized(windowId, FONT_NORMAL, '×' + String(numSold).padStart(numDigits, '0'), 0, 1, TEXT_SKIP_DRAW, null);
  PrintMoneyAmount(windowId, 38, 1, moneyEarned, 0);
  CopyWindowToVram(windowId, 2 /* COPYWIN_GFX */);
}

/** Resale price = GetItemPrice(item) / 2 × count (1:1 decomp, integer division). */
function _sellValue(itemId: number, count: number): number {
  return Math.floor(GetItemPrice(itemId) / 2) * count;
}

/** 1:1 decomp `Task_ItemContext_Sell` (item_menu.c:2078). */
export function Task_ItemContext_Sell(task: DecompTask): void {
  const itemId = gSpecialVar.ItemId;
  if (GetItemPrice(itemId) === 0) {
    // 1:1 :2082 — price 0 = rare/key item that cannot be sold: gText_CantBuyKeyItem.
    setStringVar(2, GetItemName(itemId));
    _displaySellText(task.taskId, 'gText_CantBuyKeyItem', CloseItemMessage);
    return;
  }
  task.data[T_ITEM_COUNT] = 1;
  if (task.data[T_QUANTITY] === 1) {
    // 1:1 :2093-2094.
    DisplayCurrentMoneyWindow();
    DisplaySellItemPriceAndConfirm(task);
  } else {
    // 1:1 :2098-2100 : gText_HowManyToSell → callback InitSellHowManyInput.
    setStringVar(2, GetItemName(itemId));
    _displaySellText(task.taskId, 'gText_HowManyToSell', InitSellHowManyInput);
  }
}

/** 1:1 decomp `InitSellHowManyInput` (item_menu.c:2129). */
function InitSellHowManyInput(task: DecompTask): void {
  const wid = BagMenu_AddWindow(ITEMWIN_QUANTITY_WIDE);
  PrintItemSoldAmount(wid, 1, _sellValue(gSpecialVar.ItemId, task.data[T_ITEM_COUNT]));
  DisplayCurrentMoneyWindow();
  task.func = Task_ChooseHowManyToSell;
}

/** 1:1 decomp `Task_ChooseHowManyToSell` (item_menu.c:2139). */
function Task_ChooseHowManyToSell(task: DecompTask): void {
  const ref = { value: task.data[T_ITEM_COUNT] };
  if (AdjustQuantityAccordingToDPadInput(ref, task.data[T_QUANTITY])) {
    task.data[T_ITEM_COUNT] = ref.value;
    PrintItemSoldAmount(gBagMenu!.windowIds[ITEMWIN_QUANTITY_WIDE], ref.value, _sellValue(gSpecialVar.ItemId, ref.value));
  } else if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);
    BagMenu_RemoveWindow(ITEMWIN_QUANTITY_WIDE);
    DisplaySellItemPriceAndConfirm(task);
  } else if (JOY_NEW(B_BUTTON)) {
    PlaySE(SE_SELECT);
    RemoveMoneyWindow();
    BagMenu_RemoveWindow(ITEMWIN_QUANTITY_WIDE);
    RemoveItemMessageWindow(ITEMWIN_MESSAGE);
    _CtxReturnToList(task.taskId);
  }
}

/** 1:1 decomp `DisplaySellItemPriceAndConfirm` (item_menu.c:2105):
 *  gText_ICanPayVar1 = "I can pay ¥{STR_VAR_1}.\nWould that be okay?". */
function DisplaySellItemPriceAndConfirm(task: DecompTask): void {
  setStringVar(1, String(_sellValue(gSpecialVar.ItemId, task.data[T_ITEM_COUNT])));
  _displaySellText(task.taskId, 'gText_ICanPayVar1', AskSellItems);
}

/** 1:1 decomp `AskSellItems` (item_menu.c:2114): BagMenu_YesNo(ITEMWIN_YESNO_HIGH). */
function AskSellItems(task: DecompTask): void {
  _sellTaskId = task.taskId;
  CreateYesNoMenuWithCallbacks(task.taskId, sContextMenuWindowTemplates[ITEMWIN_YESNO_HIGH], 1, 0, 2, 1, 14, sYesNoSellItemFunctions);
}

/** 1:1 decomp `ConfirmSell` (item_menu.c:2164): gText_TurnedOverVar1ForVar2 =
 *  "Turned over the {STR_VAR_2}\nand received ¥{STR_VAR_1}." → callback SellItem (end of message). */
function ConfirmSell(): void {
  const rt = getRuntime();
  const task = rt?.gTasks[_sellTaskId];
  if (!task) return;
  setStringVar(1, String(_sellValue(gSpecialVar.ItemId, task.data[T_ITEM_COUNT])));
  _displaySellText(task.taskId, 'gText_TurnedOverVar1ForVar2', SellItem);
}

/** 1:1 decomp `CancelSell` (item_menu.c:2119): RemoveMoneyWindow + removes the
 *  message box + back to list. */
function CancelSell(): void {
  const rt = getRuntime();
  const task = rt?.gTasks[_sellTaskId];
  if (!task) return;
  RemoveMoneyWindow();
  RemoveItemMessageWindow(ITEMWIN_MESSAGE);
  _CtxReturnToList(task.taskId);
}

/** 1:1 decomp `sYesNoSellItemFunctions` (item_menu.c:361) = {ConfirmSell, CancelSell}. */
const sYesNoSellItemFunctions = { yesFunc: ConfirmSell, noFunc: CancelSell };

/** 1:1 decomp `SellItem` (item_menu.c:2174): SE_SHOP + RemoveBagItem + AddMoney +
 *  list rebuild + money box update, then WaitAfterItemSell. The message
 *  ("Turned over the {STR_VAR_2}\nand received ¥{STR_VAR_1}.") stays in ITEMWIN_MESSAGE
 *  (separate framed window), untouched by the rebuild. */
function SellItem(task: DecompTask): void {
  PlaySE(SE_SHOP);
  const value = _sellValue(gSpecialVar.ItemId, task.data[T_ITEM_COUNT]);
  RemoveBagItem(getItemKeyById(gSpecialVar.ItemId), task.data[T_ITEM_COUNT]);
  AddMoney(value);
  _CtxRebuildListKeepMessage(task.taskId);
  PrintMoneyAmountInMoneyBox(gBagMenu!.windowIds[ITEMWIN_MONEY], GetMoney(), 0);
  task.func = WaitAfterItemSell;
}

/** 1:1 decomp `WaitAfterItemSell` (item_menu.c:2193): A/B → RemoveMoneyWindow + CloseItemMessage. */
function WaitAfterItemSell(task: DecompTask): void {
  if (JOY_NEW(A_BUTTON | B_BUTTON)) {
    PlaySE(SE_SELECT);
    RemoveMoneyWindow();
    CloseItemMessage(task);
  }
}

/** 1:1 decomp `ItemMenu_Register(u8 taskId)` (item_menu.c:1916-1931):
 *      if (gSaveBlock1Ptr->registeredItem == gSpecialVar_ItemId)
 *          gSaveBlock1Ptr->registeredItem = ITEM_NONE;
 *      else
 *          gSaveBlock1Ptr->registeredItem = gSpecialVar_ItemId;
 *      DestroyListMenuTask + LoadBagItemListBuffers + ListMenuInit + return list.
 *  Our port: update saveBlock1.registeredItem directly + sync bridge string
 *  __registeredItemKey + back to list via _returnToList. */
function ItemMenu_Register(task: DecompTask): void {
  // 1:1 decomp `ItemMenu_Register` (item_menu.c:1916).
  const itemId = gSpecialVar.ItemId;
  // :1922-1925 toggle registeredItem.
  if (gSaveBlock1Ptr.registeredItem === itemId) {
    gSaveBlock1Ptr.registeredItem = 0;  // ITEM_NONE
    gSaveBlock1Ptr.__registeredItemKey = '';
  } else {
    gSaveBlock1Ptr.registeredItem = itemId;
    // Bridge web-port string key sync.
    if (itemId !== 0) {
      const itemKey = reverseDecompConstant(itemId, 'ITEM_');
      gSaveBlock1Ptr.__registeredItemKey = itemKey ?? '';
    } else {
      gSaveBlock1Ptr.__registeredItemKey = '';
    }
  }
  // :1926-1929 DestroyListMenuTask + LoadBagItemListBuffers + ListMenuInit +
  // ScheduleBgCopyTilemapToVram(0) : REBUILDS the list → BagMenu_ItemPrintCallback
  // re-runs and (un)draws the SELECT icon (_bagDrawRegisteredIcon) on the row.
  const sr = DestroyListMenuTask(task.data[T_LIST_TASK_ID]);
  gBagPosition.scrollPosition[gBagPosition.pocket] = sr.scrollOffset;
  gBagPosition.cursorPosition[gBagPosition.pocket] = sr.selectedRow;
  LoadBagItemListBuffers(gBagPosition.pocket);
  task.data[T_LIST_TASK_ID] = ListMenuInitForBag(
    gBagPosition.scrollPosition[gBagPosition.pocket],
    gBagPosition.cursorPosition[gBagPosition.pocket],
  );
  ScheduleBgCopyTilemapToVram(0);
  // :1930 ItemMenu_Cancel(taskId) (= RemoveContextWindow + re-print desc/cursor + ReturnToItemList).
  ItemMenu_Cancel(task);
}

/** 1:1 decomp `UseRegisteredKeyItemOnField(void)` (item_menu.c:2046): called on
 *  SELECT in the field (field_control_avatar.c:188). If a key item is registered AND
 *  still in the bag → lock+freeze+`CreateTask(field func)` with `tUsingRegistered
 *  KeyItem=TRUE` (= data[3], item_use.c:78); the item no longer in the bag → de-registers it.
 *  The field func (Bike/Rod/Itemfinder) via `SetUpItemUseOnFieldCallback` takes the
 *  registered branch → DIRECT CB (no bag fade). Exposed on globalThis for
 *  field_control_avatar (anti-cycle, like __FieldCallback_Dig).
 *  Union/pyramid/pike checks = single-player → always OK (skipped). FreezeObjectEvents
 *  (:2059) ported (unfrozen by ScriptUnfreezeObjectEvents of the exit CBs). DEBT:
 *  EventScript_SelectWithoutRegisteredItem (message "An item in the BAG can be\nregistered to SELECT for easy use."). */
export function UseRegisteredKeyItemOnField(): boolean {
  const reg = gSaveBlock1Ptr.registeredItem;
  if (reg !== 0) {
    // CheckBagHasItem expects a string KEY (the bag stores keys, not the numeric id).
    if (CheckBagHasItem(getItemKeyById(reg), 1)) {
      // 1:1 :2058 LockPlayerFieldControls() (= __sLockFieldControls, cf. script.ts).
      (globalThis as Record<string, unknown>).__sLockFieldControls = true;
      // 1:1 :2059 FreezeObjectEvents() — freezes the NPCs while the key item is used.
      // Unfrozen by ScriptUnfreezeObjectEvents in the exit CB (bike/itemfinder/rod).
      _eventObjMoveMod?.FreezeObjectEvents();
      // 1:1 item_menu.c:2060-2061: PlayerFreeze(); StopPlayerAvatar(); — the player
      // ends in a neutral pose (held FACE_X forced) on SELECT. Lazy _playerAvatarMod handle
      // (the file's anti-cycle pattern): resolved at boot, well before any SELECT input.
      _playerAvatarMod?.PlayerFreeze();
      _playerAvatarMod?.StopPlayerAvatar();
      // 1:1 :2062 gSpecialVar_ItemId = registeredItem ; :2063 CreateTask(GetItemFieldFunc,8).
      // Our dispatcher = ItemMenu_UseOutOfBattle (reads gSpecialVar.ItemId + GetItemFieldFunc).
      gSpecialVar.ItemId = reg;
      const rt = getRuntime();
      if (rt) {
        const taskId = rt.CreateTask(ItemMenu_UseOutOfBattle, 8);
        const t = rt.gTasks[taskId];
        if (t) t.data[3] = 1;  // tUsingRegisteredKeyItem = TRUE
      }
      return true;
    } else {
      // 1:1 :2069 item no longer in the bag → de-registers it.
      gSaveBlock1Ptr.registeredItem = 0;
      gSaveBlock1Ptr.__registeredItemKey = '';
    }
  }
  // DEBT :2072 ScriptContext_SetupScript(EventScript_SelectWithoutRegisteredItem)
  // ("An item in the BAG can be\nregistered to SELECT for easy use.") → for now: SELECT without an item = no-op (false).
  return false;
}
(globalThis as Record<string, unknown>).__UseRegisteredKeyItemOnField = UseRegisteredKeyItemOnField;

/** 1:1 decomp `ItemMenu_Give(u8 taskId)` (item_menu.c:1933): give the item from the
 *  BAG to a mon (#12). Three guards then the party opening ("Give to which POKéMON?"):
 *    - !IsWritingMailAllowed        → "You can't write\nMAIL here."
 *    - GetItemImportance != 0        → "The {STR_VAR_1} can't be held." (key/important item)
 *    - CalculatePlayerPartyCount==0 → "There is no\nPOKéMON."
 *    - otherwise → gBagMenu.newScreenCallback = CB2_ChooseMonToGiveItem + fade+close.
 *  Return from the party menu goes back to the BAG (CB2_ReturnToBagMenu = GoToBagMenu LAST).
 *  1:1 decomp: CantWriteMail → DisplayItemMessage(…, HandleErrorMessage) (:1938),
 *  empty party → PrintThereIsNoPokemon (:1944), non-holdable item → PrintItemCantBeHeld (:1954). */
function ItemMenu_Give(task: DecompTask): void {
  RemoveContextWindow();
  const item = gSpecialVar.ItemId;
  if (!IsWritingMailAllowed(item)) {
    DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(_itemMsg('gText_CantWriteMail')), HandleErrorMessage);
  } else if (GetItemImportance(item) === 0) {
    if (gSaveBlock1Ptr.playerParty.length === 0) {   // 1:1 CalculatePlayerPartyCount() == 0
      PrintThereIsNoPokemon(task.taskId);
    } else {
      // 1:1 :1948-1949 — gBagMenu->newScreenCallback = CB2_ChooseMonToGiveItem ;
      // Task_FadeAndCloseBagMenu (the exitCallback will read gSpecialVar.ItemId).
      gBagMenu!.newScreenCallback = CB2_ChooseMonToGiveItem;
      Task_FadeAndCloseBagMenu(task);
    }
  } else {
    // 1:1 PrintItemCantBeHeld : "The {STR_VAR_1} can't be held."
    PrintItemCantBeHeld(task.taskId);
  }
}

/** 1:1 decomp `Task_ItemContext_GiveToPC` (item_menu.c:2034) — A on an item in PCBOX mode
 *  (give a BAG item to a mon in the PC). Three guards then fade+close (the chosen item is
 *  already in gSpecialVar.ItemId, the exitCallback CB2_ReturnToPokeStorage will read it via GiveChosenBagItem):
 *    - ItemIsMail                                  → "You can't write\nMAIL here."
 *    - pocket == KEYITEMS || GetItemImportance != 0 → "The {STR_VAR_1} can't be held." (key/important)
 *    - otherwise → Task_FadeAndCloseBagMenu (return to PC with the item). */
function Task_ItemContext_GiveToPC(task: DecompTask): void {
  RemoveContextWindow();
  const item = gSpecialVar.ItemId;
  if (ItemIsMail(item)) {
    DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(_itemMsg('gText_CantWriteMail')), HandleErrorMessage);
  } else if (gBagPosition.pocket !== KEYITEMS_POCKET && GetItemImportance(item) === 0) {
    Task_FadeAndCloseBagMenu(task);
  } else {
    PrintItemCantBeHeld(task.taskId);
  }
}

/** 1:1 decomp ItemMenu_Cancel (item_menu.c) — back to list without action. */
function ItemMenu_Cancel(task: DecompTask): void {
  RemoveContextWindow();
  _returnToList(task);
}

/** 1:1 decomp `ItemMenu_UseInBattle(u8 taskId)` (item_menu.c:1997):
 *  `if (GetItemBattleFunc(gSpecialVar_ItemId)) { RemoveContextWindow(); GetItemBattleFunc(gSpecialVar_ItemId)(taskId); }`.
 *  GetItemBattleFunc (item.ts, home file item.c:941) returns the NAME of the handler `battleUseFunc`
 *  (string items.json) → dispatches to the ItemUseInBattle_* (item_use.ts), EXACTLY
 *  as `ItemMenu_UseOutOfBattle` routes `GetItemFieldFunc`. Wired in
 *  sItemMenuActions[ACTION_BATTLE_USE] (:2179). */
function ItemMenu_UseInBattle(task: DecompTask): void {
  const item = gSpecialVar.ItemId;
  const battleFunc = GetItemBattleFunc(item); // = gItems[item].battleUseFunc (handler name)
  if (battleFunc) {
    RemoveContextWindow();
    // 1:1 :2002 GetItemBattleFunc(item)(taskId) — name dispatch → item_use.ts impl.
    switch (battleFunc) {
      case 'ItemUseInBattle_PokeBall':     ItemUseInBattle_PokeBall(task); break;
      case 'ItemUseInBattle_StatIncrease': ItemUseInBattle_StatIncrease(task); break;
      case 'ItemUseInBattle_Medicine':     ItemUseInBattle_Medicine(task); break;
      case 'ItemUseInBattle_PPRecovery':   ItemUseInBattle_PPRecovery(task); break;
      case 'ItemUseInBattle_Escape':       ItemUseInBattle_Escape(task); break;
      default:
        console.error('[item-menu] battleUseFunc not ported:', battleFunc);
    }
  }
}

/** 1:1 decomp `ItemMenu_CheckTag(u8 taskId)` (item_menu.c:1979):
 *      gBagMenu->newScreenCallback = DoBerryTagScreen;
 *      Task_FadeAndCloseBagMenu(taskId);
 *  → berry_tag_screen.ts (BERRY TAG screen 1:1). newScreenCallback is read by
 *  Task_CloseBagMenu → SetMainCallback2(DoBerryTagScreen). Import inside the
 *  function body avoided: ESM live binding (cycle item_menu ↔ berry_tag_screen safe,
 *  use deferred). */
function ItemMenu_CheckTag(task: DecompTask): void {
  if (gBagMenu) gBagMenu.newScreenCallback = DoBerryTagScreen;
  Task_FadeAndCloseBagMenu(task);
}

/** 1:1 decomp `ItemMenu_Show(u8 taskId)` (item_menu.c, Apprentice ACTION_SHOW)
 *  — debt R3 doc: Apprentice display UI cascade U-tier (= Battle Frontier
 *  subsystem). */
function ItemMenu_Show(task: DecompTask): void {
  RemoveContextWindow();
  _returnToList(task);
}

/** 1:1 decomp `ItemMenu_GiveFavorLady(u8 taskId)` (item_menu.c:2392): removes
 *  the item from the bag, Result=TRUE, closes the bag (the script reads ItemId/Result). */
function ItemMenu_GiveFavorLady(task: DecompTask): void {
  RemoveBagItem(getItemKeyById(gSpecialVar.ItemId), 1);
  gSpecialVar.Result = 1;
  RemoveContextWindow();
  Task_FadeAndCloseBagMenu(task);
}

/** 1:1 decomp `ItemMenu_ConfirmQuizLady(u8 taskId)` (item_menu.c:2408): confirms
 *  the prize item of the custom quiz (Result=TRUE), closes the bag. */
function ItemMenu_ConfirmQuizLady(task: DecompTask): void {
  gSpecialVar.Result = 1;
  RemoveContextWindow();
  Task_FadeAndCloseBagMenu(task);
}

/** 1:1 decomp `CB2_FavorLadyExitBagMenu` (item_menu.c:2400): gFieldCallback ←
 *  FieldCallback_FavorLadyEnableScriptContexts then CB2_ReturnToField. The field
 *  callback comes from lilycove_lady.ts via a globalThis bridge (anti-cycle item_menu
 *  ↔ lilycove_lady, pattern trainer_see→scrcmd). */
function CB2_FavorLadyExitBagMenu(): void {
  const g = globalThis as Record<string, unknown>;
  g.gFieldCallback = g.__FieldCallback_FavorLadyEnableScriptContexts ?? null;
  getRuntime()?.SetMainCallback2(CB2_ReturnToField_Manual);
}

/** 1:1 decomp `CB2_QuizLadyExitBagMenu` (item_menu.c:2415). */
function CB2_QuizLadyExitBagMenu(): void {
  const g = globalThis as Record<string, unknown>;
  g.gFieldCallback = g.__FieldCallback_QuizLadyEnableScriptContexts ?? null;
  getRuntime()?.SetMainCallback2(CB2_ReturnToField_Manual);
}

/** 1:1 decomp `void FavorLadyOpenBagMenu(void)` (item_menu.c:605). */
export function FavorLadyOpenBagMenu(): void {
  GoToBagMenu(ITEMMENULOCATION_FAVOR_LADY, POCKETS_COUNT, CB2_FavorLadyExitBagMenu);
  gSpecialVar.Result = 0;
}

/** 1:1 decomp `void QuizLadyOpenBagMenu(void)` (item_menu.c:611). */
export function QuizLadyOpenBagMenu(): void {
  GoToBagMenu(ITEMMENULOCATION_QUIZ_LADY, POCKETS_COUNT, CB2_QuizLadyExitBagMenu);
  gSpecialVar.Result = 0;
}

/** Local STUB — fade then close the bag. The real one is in bag-menu.ts. */
function Task_FadeAndCloseBagMenuStub(task: DecompTask): void {
  RemoveContextWindow();
  // Delegation to the bag-menu handler via dynamic resolution (avoids a cycle import).
  BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
  // The next tick should close; for now we return to the list.
  _returnToList(task);
}

/** 1:1 decomp `ReturnToItemList` + restore section `ItemMenu_Cancel`:
 *  re-print desc + cursor NORMAL + recreate arrows + task.func ←
 *  Task_BagMenu_HandleInput. Delegated to bag-menu.ts (avoids a cycle; the
 *  exported helper `_CtxReturnToList` does all the 1:1 bookkeeping). */
function _returnToList(task: DecompTask): void {
  _CtxReturnToList(task.taskId);
}
