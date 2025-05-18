/**
 * start-menu.ts — Overworld Start menu 1:1 decomp `src/start_menu.c`.
 *
 * 7 items (= 1:1 decomp sStartMenuItems order):
 *   POKéDEX  — placeholder (= "Pokédex unavailable")
 *   POKéMON  — party menu (= empty list MVP if party.length === 0)
 *   BAG      — bag content view (= 5 pockets)
 *   {PLAYER} — trainer card (= name/gender/etc.)
 *   SAVE     — save flow (Yes/No → save → success dialog)
 *   OPTION   — placeholder (= "Options unavailable")
 *   EXIT     — close menu
 *
 * Triggered by START button (= 0x08, mapped to Enter/Space/B on keyboard).
 * Lock player input while the menu is open (= 1:1 decomp via
 * LockPlayerFieldControls).
 *
 * Decomp source of truth:
 *   - `src/start_menu.c` (CB2_StartMenu, BuildStartMenuActions, sStartMenuItems,
 *     SaveYesNoCallback / SaveConfirmInputCallback / SaveSuccessCallback)
 *   - `src/menu.c` (CreateYesNoMenu, Menu_ProcessInputNoWrapClearOnChoose)
 *   - `src/strings.c` (gText_MenuSave, gText_MenuOption, etc.)
 *
 * Architecture: multi-step state machine to handle the save flow + sub-menus.
 *   sub-state 'menu'         : main menu navigation
 *   sub-state 'msg_wait'     : showing dialog message (placeholder or success)
 *   sub-state 'save_confirm' : showing "Save?" dialog + Yes/No menu
 *   sub-state 'save_done'    : showing the "{PLAYER} saved the game." dialog post-save
 *
 * Reuse foundations :
 *   - gba-window-system : AddWindow + DrawStdFrameWithCustomTileAndPalette
 *   - gba-text-window : LoadUserWindowBorderGfx (= frame style user-selected)
 *   - gba-text-system : AddTextPrinterParameterized3
 *   - gba-menu-system : CreateYesNoMenu + Menu_ProcessInputNoWrapClearOnChoose
 *   - field-message-box : ShowFieldMessage / TickFieldMessageBox / HideFieldMessageBox
 *   - script-runtime : LockPlayerFieldControls
 *   - game-state : gameState.save() / gSaveBlock1Ptr.playerParty / gSaveBlock1Ptr.bag
 */

import {
  AddWindow, RemoveWindow, DrawStdFrameWithCustomTileAndPalette,
  ClearStdWindowAndFrame,
  DLG_WINDOW_BASE_TILE_NUM,
  type WindowTemplate,
} from './window';
import { LoadUserWindowBorderGfx, LoadMessageBoxGfx } from './text_window';
import { GetPlayerNameString, encodeOwText } from '../include/text';
import { AddTextPrinterParameterized3 } from './menu';
import { GetNationalPokedexCount, GetHoennPokedexCount } from './pokedex';
import { FLAG_GET_CAUGHT, FLAG_GET_SEEN } from '../include/pokedex';
// 1:1 STRICT decomp event_data.c:74-80 — real impl in engine/event-data.ts.
import { IsNationalPokedexEnabled } from './event_data';
// 1:1 decomp start_menu.c:584-587 ShowStartMenu: FreezeObjectEvents + PlayerFreeze + StopPlayerAvatar.
// (find-import-cycle.cjs checked: no path field_player_avatar/event_object_movement → start_menu.)
import { FreezeObjectEvents } from './event_object_movement';
import { PlayerFreeze, StopPlayerAvatar } from './field_player_avatar';
import { IsOverworldLinkActive } from './scrcmd_trainer';
import {
  LockPlayerFieldControls, UnlockPlayerFieldControls, ScriptContext_IsEnabled,
  ArePlayerFieldControlsLocked,
  getText,
} from './script';
import {
  ShowFieldMessage, IsFieldMessageBoxHidden, HideFieldMessageBox, GetFieldMessageBoxMode,
  FIELD_MESSAGE_BOX_HIDDEN,
} from './field_message_box';
// Byte TEXT migration: ShowFieldMessage takes bytes; we encode the source
// Literals via encodeOwText (= our preproc, strips `$`, appends EOS).
import { CreateYesNoMenu, Menu_ProcessInputNoWrapClearOnChoose, GetYesNoWindowId } from './menu';
import { PlaySE, getRuntime, gMain } from '../harness/runtime/decomp-globals';
import { SE_SELECT, SE_WIN_OPEN, SE_SAVE, SE_BOO } from '../include/constants/songs';
import { GAME_STAT_SAVED_GAME } from '../include/constants/game_stat';
import { HasValidSave } from './save';
import { bagContents } from './engine/bag/bag';
import { HideMapNamePopUpWindow } from './map_name_popup';
import { GetStringRightAlignXOffset } from './text';
import { gMapHeader } from './fieldmap';
import { getMapDisplayName } from './data/map-names';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { FlagGet } from './engine/script/script-vars';
// 1:1 decomp option_menu.c CB2_InitOptionMenu — via callbacks-auto state machine.
import { CB2_InitOptionMenu as _CB2_InitOptionMenu_callback } from './option_menu';
// The callback signature is (rt) => void; we adapt it to () => void for
// SetMainCallback2 (= our runtime uses no-arg callbacks).
// @body-parity-ok adapter; real port = state-machine option_menu.ts:697
const CB2_InitOptionMenu = (): void => { const rt = (globalThis as Record<string, unknown>).__rt as Parameters<typeof _CB2_InitOptionMenu_callback>[0]; _CB2_InitOptionMenu_callback(rt); };
import { CB2_ReturnToFieldWithOpenMenu_Manual } from './overworld';
import { preloadOptionMenuAssets } from './option_menu';
// BAG: rewired to the clean rewrite bag-menu.ts (= STEP 9 of the
// link plan; replaces the foam bag-screen.ts reverted in cddfcfee). Pattern
// IDENTICAL to OpenPartyScreen/pokemonAction (CB2-swap proven A/B).
import { OpenBagScreen } from './item_menu';
import { OpenPartyScreen } from './party_menu';
import { OpenTrainerCardScreen, TickTrainerCardScreen } from './trainer_card';
import { OpenPokedexFromStartMenu } from './pokedex';
import { getString } from '../harness/runtime/decomp-strings';
import { FadeScreen, FADE_TO_BLACK } from './field_weather';
// 1:1 decomp IsSEPlaying (sound.c:577) — direct import from decomp-globals
// to avoid the globalThis lookup that could resolve to the version
// auto-transpiled broken one (= sound-all-auto.ts:561, gMPlayInfo_SE1 undefined).
import { IsSEPlaying as _isSEPlaying } from '../harness/runtime/decomp-globals';

// ─── Types + state ───────────────────────────────────────────────────────────

interface MenuItem {
  /** Text displayed (= already resolved, no placeholder to expand). */
  label: string;
  /** Action handler. Return true if the menu should close afterwards. */
  onSelect: () => boolean;
}

type SubState =
  | 'menu'                  // main menu : nav + select
  | 'msg_wait'              // showing dialog ; wait for A/B → close dialog → return to menu
  | 'msg_close'             // showing dialog ; wait for A/B → close dialog AND close menu
  | 'save_confirm'          // showing "Save?" dialog ; once printer done → spawn Yes/No
  | 'save_yesno'            // Yes/No menu open ; wait input
  | 'save_overwrite_msg'    // showing "There is already a saved file. Is it okay to overwrite it?" dialog; printer done → spawn Yes/No
  | 'save_overwrite_yesno'  // Yes/No menu open for overwrite confirm
  | 'save_saving_msg'       // showing "SAVING…" ; printer done → gameState.save() + show "{PLAYER} saved the game."
  | 'save_done'             // showing "{PLAYER} saved the game." ; printer done → PlaySE(SE_SAVE) + wait SE done → close
  | 'save_error'            // 1:1 SaveErrorCallback : showing "ERREUR" ; PlaySE(SE_BOO) + wait timer + A → close
  | 'bag_screen'            // session 127 : bag UI open, drive via TickBagScreen
  | 'trainer_card_screen'   // session 127 : trainer card UI open
  | 'pokedex_screen'        // session 127 : pokédex UI open
  | 'fading_to_screen';     // 1:1 decomp HandleStartMenuInput: fade-to-black active,
                            // waits for !gPaletteFade.active then runs sPendingScreenAction

let sIsOpen = false;
let sWindowId = -1;
let sCursorPos = 0;
let sItems: MenuItem[] = [];
let sSubState: SubState = 'menu';
/** 1:1 decomp `HandleStartMenuInput`: action queue during the fade-to-black.
 *  Decomp sets `gMenuCallback = sStartMenuItems[i].func`; the callback is re-called
 *  every frame until `!gPaletteFade.active`. We capture the action here instead. */
let sPendingScreenAction: (() => void) | null = null;

// ─── Constants 1:1 decomp ────────────────────────────────────────────────────

// 1:1 decomp `include/constants/songs.h` SE_SELECT = 5, SE_WIN_OPEN = 6,
// SE_SAVE = 55. Migrated to imports from decomp-data songs-data.ts (cleanup B7).
// SE_SAVE is played by SaveSuccessCallback (start_menu.c:1116) after the
// message "{PLAYER} saved the game".
// 1:1 strict A8 audit: import GBA keys from decomp-data.
import {
  A_BUTTON, B_BUTTON, START_BUTTON, DPAD_UP, DPAD_DOWN,
} from '../include/gba/io_reg';

// 1:1 decomp menu.c:25-27:
//   #define STD_WINDOW_PALETTE_NUM 14   ← border palette (menu frame)
//   #define STD_WINDOW_BASE_TILE_NUM 0x214 ← VRAM base tile for the 16 frame tiles
// Palette 14 is loaded by LoadUserWindowBorderGfx (= styled according to
// gSaveBlock2Ptr->optionsWindowFrameType, default option = 0).
//
//   #define DLG_WINDOW_PALETTE_NUM 15   ← palette of the window pixel buffers
// windowTemplate.paletteNum = 15 means the text printer renders in std
// colors (= white bg index 1, black text index 2, gray shadow 3) on palette 15.
//
// Bug fix session 122: we used 13 everywhere, which matched the palette
// of the overworld HUD (= player sprite) → the menu rendered with the character colors.
const STD_WINDOW_PALETTE_NUM = 14;
const STD_WINDOW_BASE_TILE_NUM = 0x214;
const DLG_WINDOW_PALETTE_NUM  = 15;

// Window template Yes/No save dialog: 1:1 decomp menu.c:98-107 sYesNo_WindowTemplates.
const YESNO_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 0,
  tilemapLeft: 21,
  tilemapTop: 9,
  width: 5,
  height: 4,
  paletteNum: DLG_WINDOW_PALETTE_NUM,
  baseBlock: 0x125,        // 1:1 decomp menu.c:106
};

// 1:1 decomp menu.c:493 `AddWindowParameterized(0, 22, 1, 7, (numActions*2)+2, 15, 0x139)`.
function buildStartMenuTemplate(numItems: number): WindowTemplate {
  return {
    bg: 0,
    tilemapLeft: 22,
    tilemapTop: 1,
    width: 7,
    height: numItems * 2 + 2,  // 1:1 decomp: +2 for top/bottom border row
    paletteNum: DLG_WINDOW_PALETTE_NUM,
    baseBlock: 0x139,           // 1:1 decomp: pixel buffer baseBlock (before 0x214 std frame)
  };
}

const CURSOR_CHAR = '▶';
/** 1:1 decomp `InitMenuNormal(... left=0, top=9, cursorHeight=16, ...)`
 *  (start_menu.c:511 + menu.c:927). Cursor + text X=0/8 left, Y starts at
 *  9 (= top padding window) + index * 16 (= optionHeight). */
const CURSOR_X = 0;
const CURSOR_Y_TOP = 9;        // 1:1 decomp menu.c:927 InitMenuNormal `top` arg
const CURSOR_Y_PER_ROW = 16;

// 1:1 strict B7: import SE_SELECT/SE_WIN_OPEN directly from songs-data.
// Helpers _seSelect/_seWinOpen removed (= legacy defensive fallback).
const _seSelect = (): number => SE_SELECT;
const _seWinOpen = (): number => SE_WIN_OPEN;

function drawCursor(): void {
  if (sWindowId < 0) return;
  AddTextPrinterParameterized3(
    sWindowId, 1 /* FONT_NORMAL */,
    CURSOR_X, CURSOR_Y_TOP + sCursorPos * CURSOR_Y_PER_ROW,
    [1, 2, 3], 255 /* TEXT_SKIP_DRAW */, CURSOR_CHAR,
  );
}

// ─── Sub-menu actions ────────────────────────────────────────────────────────

function showMessageThenReturn(text: string): boolean {
  // Show dialog message; sub-state msg_wait → A/B returns to the menu.
  // text = readable source → encodeOwText (preproc: strips `$`, → bytes + EOS).
  ShowFieldMessage(encodeOwText(text));
  sSubState = 'msg_wait';
  return false;
}

function showMessageThenClose(text: string): boolean {
  // Show dialog message; sub-state msg_close → A/B closes the menu.
  ShowFieldMessage(encodeOwText(text));
  sSubState = 'msg_close';
  return false;
}

/** POKéDEX action: opens the real Pokédex UI (counters + stats).
 *  Session 127: replaces the `showMessageThenReturn` with pokedex-screen. */
function pokedexAction(): boolean {
  // 1:1 decomp `StartMenuPokedexCallback` (start_menu.c:639): NO internal guard here.
  // The guard « dex EMPTY → does not open » is in the input handler (_tickMainMenu,
  // 1:1 start_menu.c:610-613 `HandleStartMenuInput`), NOT in the callback. The option
  // POKéDEX is only added to the menu under FlagGet(FLAG_SYS_POKEDEX_GET) (buildItems l.551).
  // 1:1 decomp `StartMenuPokedexCallback` (start_menu.c:639): CB2 full-screen swap
  // (SetMainCallback2(CB2_OpenPokedex), return via gMain.savedCallback). Fade pattern
  // + sPendingScreenAction IDENTICAL to pokemonAction/party (CB2 swap proven).
  if (sWindowId >= 0) {
    ClearStdWindowAndFrame(sWindowId, true);
    RemoveWindow(sWindowId);
    sWindowId = -1;
  }
  FadeScreen(FADE_TO_BLACK, 0);
  sPendingScreenAction = () => OpenPokedexFromStartMenu();
  sSubState = 'fading_to_screen';
  return false;
}

/** POKéMON action: opens the real party UI with slots + moves + color-coded HP.
 *  Session 127: replaces the old `showMessageThenReturn` text with the party-screen. */
/** POKéMON action — 1:1 decomp `HandleStartMenuInput` + `StartMenuPokemonCallback`
 *  (start_menu.c:759) : FadeScreen(FADE_TO_BLACK, 0) + queue OpenPartyScreen.
 *  Pattern identical to the bag/trainer-card (= CB2 swap). */
function pokemonAction(): boolean {
  // 1:1 decomp `StartMenuPokemonCallback` (start_menu.c:759): NO empty-party guard.
  // The POKéMON option is only added to the menu under `FlagGet(FLAG_SYS_POKEMON_GET)` (cf.
  // buildItems), and the game forbids depositing your last Pokémon → the party is never empty
  // here. The old guard « no POKéMON yet » was a dead improvisation (removed).
  FadeScreen(FADE_TO_BLACK, 0);
  sPendingScreenAction = () => OpenPartyScreen();
  sSubState = 'fading_to_screen';
  return false;
}

/** BAG action — 1:1 decomp `StartMenuBagCallback` (start_menu.c:763):
 *
 *    if (!gPaletteFade.active) {
 *        PlayRainStoppingSoundEffect();
 *        RemoveExtraStartMenuWindows();
 *        gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu;
 *        SetMainCallback2(CB2_BagMenuFromStartMenu);
 *        return TRUE;
 *    }
 *    return FALSE;
 *
 *  Session 129 refactor: proper 1:1 decomp CB2 scene swap. The OW stops
 *  ticking during the bag (= no more VRAM save/restore hacks / hook
 *  _syncSubspriteOam / setFieldCameraSuspended). The return goes through
 *  CB2_ReturnToFieldWithOpenMenu_Manual, which re-inits OW + reopens the start menu
 *  via FieldCB chain. Cf. bag-screen.ts CB2_InitBagMenu state machine. */
function bagAction(): boolean {
  // 1:1 decomp `HandleStartMenuInput` (start_menu.c:336):
  //     FadeScreen(FADE_TO_BLACK, 0);  // = BeginNormalPaletteFade(ALL, 0, 0, 16, RGB_BLACK)
  //     gMenuCallback = StartMenuBagCallback;
  //
  // Then `StartMenuBagCallback` waits for `!gPaletteFade.active` before
  // `SetMainCallback2(CB2_BagMenuFromStartMenu)`. Without this fade-out, the user
  // sees the NPCs/player vanish at state 4 ResetSpriteData BEFORE the
  // screen is black → "weird frame" feedback session 129.
  //
  // Our version: start fade-out + queue OpenBagScreen + wait in
  // _tickFadingToScreen until the fade finishes.
  // = equivalent to `FadeScreen(FADE_TO_BLACK, 0)` (= field_weather.c).
  FadeScreen(FADE_TO_BLACK, 0);
  sPendingScreenAction = () => OpenBagScreen();
  sSubState = 'fading_to_screen';
  return false;  // do not close start menu yet; wait for the fade to finish.
}

/** {PLAYER} action — 1:1 decomp `HandleStartMenuInput` + `StartMenuPlayerCallback`
 *  (start_menu.c:797-811) :
 *      FadeScreen(FADE_TO_BLACK, 0);
 *      gMenuCallback = StartMenuPlayerCallback;
 *
 *  Then `StartMenuPlayerCallback` waits for `!gPaletteFade.active` before
 *  `SetMainCallback2(CB2_TrainerCard)` via ShowPlayerTrainerCard.
 *
 *  Our version: pattern identical to the bag (= fade-to-black + queue
 *  OpenTrainerCardScreen + wait in _tickFadingToScreen). */
function playerCardAction(): boolean {
  FadeScreen(FADE_TO_BLACK, 0);
  sPendingScreenAction = () => OpenTrainerCardScreen();
  sSubState = 'fading_to_screen';
  return false;
}

/** 1:1 decomp start_menu.c:1332-1393 ShowSaveInfoWindow.
 *
 *  Window template 1:1 decomp start_menu.c:226-234 sSaveInfoWindowTemplate:
 *    bg=0, tilemapLeft=1, tilemapTop=1, width=14, height=10, paletteNum=15, baseBlock=8.
 *    height -= 2 if FLAG_SYS_POKEDEX_GET is not set.
 *
 *  Layout :
 *    - Region name (= "LITTLEROOT TOWN") at y=1 — TEXT_COLOR_GREEN
 *    - PLAYER + name (right-aligned x=0x70) at y=17 — color RED if Female, BLUE if Male
 *    - BADGES + count (right-aligned x=0x70) at y=33 — color RED/BLUE
 *    - POKéDEX + count (right-aligned x=0x70) at y=49 — only if FLAG_SYS_POKEDEX_GET
 *    - TIME + HH:MM (right-aligned x=0x70) at y=49/65 — color RED/BLUE
 *
 *  TEXT_DYNAMIC_COLOR enum (= 1:1 decomp characters.h):
 *    TEXT_COLOR_GREEN = 6, TEXT_COLOR_BLUE = 8, TEXT_COLOR_RED = 4. */
let sSaveInfoWindowId = -1;

function _showSaveInfoWindow(): void {
  const hasDex = FlagGet('FLAG_SYS_POKEDEX_GET');
  // 1:1 decomp: height -= 2 if no dex.
  const height = hasDex ? 10 : 8;
  const tmpl: WindowTemplate = {
    bg: 0, tilemapLeft: 1, tilemapTop: 1, width: 14, height,
    paletteNum: 15, baseBlock: 8,
  };
  sSaveInfoWindowId = AddWindow(tmpl);
  // 1:1 decomp DrawStdWindowFrame with STD_WINDOW_BASE_TILE_NUM=0x214, palette=14.
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  DrawStdFrameWithCustomTileAndPalette(sSaveInfoWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM);

  const sb2 = gSaveBlock2Ptr as Record<string, unknown>;
  const playerName = GetPlayerNameString() || 'PLAYER';
  const isFemale = (sb2.playerGender ?? 0) === 1;
  // 1:1 decomp: RED if Female, BLUE if Male.
  const TEXT_COLOR_RED = 4;
  const TEXT_COLOR_BLUE = 8;
  const TEXT_COLOR_GREEN = 6;
  const colorPlayer = isFemale ? TEXT_COLOR_RED : TEXT_COLOR_BLUE;
  // colorArray = [bgColor, fgColor, shadowColor]. fgColor = colorPlayer (= dynamic).
  const colorMain: readonly number[] = [1, colorPlayer, 3];
  const colorRegion: readonly number[] = [1, TEXT_COLOR_GREEN, 3];

  const FONT_NORMAL = 1;
  const TEXT_SKIP_DRAW = 255;

  // Region name — y=1.
  const regionName = getMapDisplayName(gMapHeader?.regionMapSectionId);
  AddTextPrinterParameterized3(sSaveInfoWindowId, FONT_NORMAL, 0, 1, colorRegion, TEXT_SKIP_DRAW, regionName);

  // 1:1 decomp `gText_SavingDontTurnOff` / `gText_PlayerSavedGame` use `gText_*`
  // for their labels (= strings.json). Our code uses `getString()` to
  // look up these gText_* and fall back to the literal if not in strings.json.
  // PLAYER + name — y=17. Decomp = `gText_ContinueMenuPlayer` (= "PLAYER").
  let yOffset = 17;
  AddTextPrinterParameterized3(sSaveInfoWindowId, FONT_NORMAL, 0, yOffset, colorMain, TEXT_SKIP_DRAW,
    getString('gText_ContinueMenuPlayer'));
  AddTextPrinterParameterized3(
    sSaveInfoWindowId, FONT_NORMAL,
    GetStringRightAlignXOffset(playerName, 0x70), yOffset,
    colorMain, TEXT_SKIP_DRAW, playerName,
  );

  // BADGES + count — y=33. Decomp = `gText_ContinueMenuBadges` (= "BADGES").
  yOffset += 16;
  AddTextPrinterParameterized3(sSaveInfoWindowId, FONT_NORMAL, 0, yOffset, colorMain, TEXT_SKIP_DRAW,
    getString('gText_ContinueMenuBadges'));
  let badgeCount = 0;
  for (const fname of ['FLAG_BADGE01_GET','FLAG_BADGE02_GET','FLAG_BADGE03_GET','FLAG_BADGE04_GET',
                        'FLAG_BADGE05_GET','FLAG_BADGE06_GET','FLAG_BADGE07_GET','FLAG_BADGE08_GET']) {
    if (FlagGet(fname)) badgeCount++;
  }
  const badgeStr = String(badgeCount);
  AddTextPrinterParameterized3(
    sSaveInfoWindowId, FONT_NORMAL,
    GetStringRightAlignXOffset(badgeStr, 0x70), yOffset,
    colorMain, TEXT_SKIP_DRAW, badgeStr,
  );

  // POKéDEX + count — y=49 (only if FLAG_SYS_POKEDEX_GET).
  // Decomp = `gText_ContinueMenuPokedex` (= "POKéDEX").
  if (hasDex) {
    yOffset += 16;
    AddTextPrinterParameterized3(sSaveInfoWindowId, FONT_NORMAL, 0, yOffset, colorMain, TEXT_SKIP_DRAW,
      getString('gText_ContinueMenuPokedex'));
    // 1:1 decomp menu.c:2122-2127 BufferSaveMenuText case SAVE_MENU_CAUGHT:
    //   if (IsNationalPokedexEnabled())
    //       string = GetNationalPokedexCount(FLAG_GET_CAUGHT);
    //   else
    //       string = GetHoennPokedexCount(FLAG_GET_CAUGHT);
    // Old: dexStr = '0' hardcoded. Now: real count via Pokédex
    // backbone (= pokedex-flags.ts GetSetPokedexFlag, already 1:1 validated).
    const dexCount = IsNationalPokedexEnabled()
      ? GetNationalPokedexCount(FLAG_GET_CAUGHT)
      : GetHoennPokedexCount(FLAG_GET_CAUGHT);
    const dexStr = String(dexCount);
    AddTextPrinterParameterized3(
      sSaveInfoWindowId, FONT_NORMAL,
      GetStringRightAlignXOffset(dexStr, 0x70), yOffset,
      colorMain, TEXT_SKIP_DRAW, dexStr,
    );
  }

  // TIME + HH:MM — y=49 (no dex) or 65 (with dex).
  // Decomp = `gText_ContinueMenuTime` (= "TIME").
  yOffset += 16;
  AddTextPrinterParameterized3(sSaveInfoWindowId, FONT_NORMAL, 0, yOffset, colorMain, TEXT_SKIP_DRAW,
    getString('gText_ContinueMenuTime'));
  const hours = Number(sb2.playTimeHours ?? 0);
  const minutes = Number(sb2.playTimeMinutes ?? 0);
  const timeStr = `${hours}:${String(minutes).padStart(2, '0')}`;
  AddTextPrinterParameterized3(
    sSaveInfoWindowId, FONT_NORMAL,
    GetStringRightAlignXOffset(timeStr, 0x70), yOffset,
    colorMain, TEXT_SKIP_DRAW, timeStr,
  );
}

function _removeSaveInfoWindow(): void {
  if (sSaveInfoWindowId < 0) return;
  ClearStdWindowAndFrame(sSaveInfoWindowId, true);
  RemoveWindow(sSaveInfoWindowId);
  sSaveInfoWindowId = -1;
}

/** SAVE action: 1:1 decomp start_menu.c:982 — ShowSaveInfoWindow + dialog
 *  "Would you like to save the game?" + Yes/No menu.
 *
 *  ⚠️ 1:1 decomp `SaveStartCallback` (start_menu.c:808) closes the start menu
 *  BEFORE showing the save info window. Otherwise the menu stays visible behind
 *  the dialog (= user-reported bug 2026-05-10). We hide the start menu window here
 *  but we keep sIsOpen=true so that `TickStartMenu` drives the save flow. */
function saveAction(): boolean {
  // Hide start menu window (= ClearStdWindowAndFrame + RemoveWindow), but
  // keep sIsOpen and sSubState to drive the save_confirm/yesno/done flow.
  if (sWindowId >= 0) {
    ClearStdWindowAndFrame(sWindowId, true);
    RemoveWindow(sWindowId);
    sWindowId = -1;
  }
  _showSaveInfoWindow();
  // 1:1 decomp gText_ConfirmSave (= save.inc:2). Hardcoded fallback if texts
  // not loaded (= edge case before _common.json fetched).
  const text = getText('gText_ConfirmSave') ?? encodeOwText("Would you like to save the game?");
  ShowFieldMessage(text);
  sSubState = 'save_confirm';
  return false;
}

/** OPTION action — 1:1 decomp `StartMenuOptionCallback` (start_menu.c:484):
 *
 *    if (!gPaletteFade.active) {
 *        PlayRainStoppingSoundEffect();
 *        RemoveExtraStartMenuWindows();
 *        CleanupOverworldWindowsAndTilemaps();
 *        SetMainCallback2(CB2_InitOptionMenu);
 *        gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu;
 *        return TRUE;
 *    }
 *
 *  We preload the option assets (= textWindow frames + sOptionMenuText_Pal),
 *  reset gMain.state to 0, set savedCallback = CB2_ReturnToFieldWithOpenMenu,
 *  then SetMainCallback2(CB2_InitOptionMenu), which takes over. */
function optionsAction(): boolean {
  // 1:1 decomp `HandleStartMenuInput` (start_menu.c:336) + `StartMenuOptionCallback`:
  //     FadeScreen(FADE_TO_BLACK, 0);  // = BeginNormalPaletteFade(ALL, 0, 0, 16, RGB_BLACK)
  //     gMenuCallback = StartMenuOptionCallback;
  //   StartMenuOptionCallback (start_menu.c:731-745) :
  //     if (!gPaletteFade.active) {
  //       PlayRainStoppingSoundEffect();
  //       RemoveExtraStartMenuWindows();
  //       CleanupOverworldWindowsAndTilemaps();
  //       SetMainCallback2(CB2_InitOptionMenu);
  //       gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu;
  //       return TRUE;
  //     }
  //     return FALSE;
  //
  // Our version: start fade-out + queue action + wait in _tickFadingToScreen.
  // Without a prior fade-to-black, we see the NPCs/player vanish at state
  // 2 of CB2_InitOptionMenu (ResetSpriteData) BEFORE the screen is black.
  // = equivalent to `FadeScreen(FADE_TO_BLACK, 0)` (= field_weather.c).
  FadeScreen(FADE_TO_BLACK, 0);
  sPendingScreenAction = () => {
    const rt = getRuntime();
    if (!rt) return;
    void preloadOptionMenuAssets().then(() => {
      gMain.state = 0;
      // 1:1 decomp gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu, but we
      // use our TS wrapper (option-menu-return.ts) because the auto-file
      // CB2_ReturnToFieldLocal is broken (the transpiler does not support the u8 *state
      // pointer arg). Our version reproduces the state machine 1:1 with
      // gMain.state mutable.
      gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu_Manual;
      rt.SetMainCallback2(CB2_InitOptionMenu);
    });
  };
  sSubState = 'fading_to_screen';
  return false;  // do not close start menu yet; wait for the fade to finish.
}

// ─── Build items list ────────────────────────────────────────────────────────

/** 1:1 decomp `BuildNormalStartMenu()` (start_menu.c:315):
 *
 *    if (FlagGet(FLAG_SYS_POKEDEX_GET)) AddStartMenuAction(MENU_ACTION_POKEDEX);
 *    if (FlagGet(FLAG_SYS_POKEMON_GET)) AddStartMenuAction(MENU_ACTION_POKEMON);
 *    AddStartMenuAction(MENU_ACTION_BAG);
 *    if (FlagGet(FLAG_SYS_POKENAV_GET)) AddStartMenuAction(MENU_ACTION_POKENAV);
 *    AddStartMenuAction(MENU_ACTION_PLAYER);
 *    AddStartMenuAction(MENU_ACTION_SAVE);
 *    AddStartMenuAction(MENU_ACTION_OPTION);
 *    AddStartMenuAction(MENU_ACTION_EXIT);
 *
 *  So in early game (= in the truck, FLAG_SYS_POKEMON_GET and
 *  FLAG_SYS_POKEDEX_GET not set), the menu only shows:
 *    BAG, PLAYER, SAVE, OPTION, EXIT
 *
 *  Pokémon entry unlocked by the 1st starter catch (FLAG_SYS_POKEMON_GET).
 *  Pokédex entry unlocked by Prof. Birch (FLAG_SYS_POKEDEX_GET).
 *  PokéNav entry unlocked later (= post-Devon Goods, FLAG_SYS_POKENAV_GET). */
function buildItems(): MenuItem[] {
  // 1:1 decomp `BuildNormalStartMenu` + `sStartMenuItems`:
  //   Labels come from strings.json (= 1:1 decomp `src/strings.c`).
  //   getString() returns the label from strings.json:
  //     gText_MenuPokedex   = "POKéDEX"
  //     gText_MenuPokemon   = "POKéMON"
  //     gText_MenuBag       = "BAG"
  //     gText_MenuOption    = "OPTION"
  //     gText_MenuExit      = "EXIT"
  //     gText_MenuSave      = "SAVE"
  //   For PokéNav, the decomp uses `gText_MenuOptionPokenav` (= "POKéNAV").
  //   {PLAYER} (= trainer card entry) → decomp expands `gText_MenuPlayer` =
  //     "{PLAYER}" via StringExpandPlaceholders; we resolve it directly via
  //     (gSaveBlock2Ptr.playerName ?? 'UNDI') because our AddTextPrinter does not do the expansion.
  const items: MenuItem[] = [];
  if (FlagGet('FLAG_SYS_POKEDEX_GET')) {
    items.push({ label: getString('gText_MenuPokedex'), onSelect: pokedexAction });
  }
  if (FlagGet('FLAG_SYS_POKEMON_GET')) {
    items.push({ label: getString('gText_MenuPokemon'), onSelect: pokemonAction });
  }
  items.push({ label: getString('gText_MenuBag'), onSelect: bagAction });
  if (FlagGet('FLAG_SYS_POKENAV_GET')) {
    items.push({ label: getString('gText_MenuOptionPokenav'), onSelect: pokenavAction });
  }
  // {PLAYER} entry: decomp expands the placeholder, we resolve it directly (= player name
  // as is, EMPTY if no name — no 'UNDI' fallback. ?debug names the character 'UNDI'
  // via applyNoIntroPreset → SetPlayerName).
  items.push({ label: GetPlayerNameString(), onSelect: playerCardAction });
  items.push({ label: getString('gText_MenuSave'), onSelect: saveAction });
  items.push({ label: getString('gText_MenuOption'), onSelect: optionsAction });
  items.push({ label: getString('gText_MenuExit'), onSelect: () => true });
  return items;
}

/** 1:1 decomp `HandleStartMenuInput` (:623 `FadeScreen(FADE_TO_BLACK, 0)`) +
 *  `StartMenuPokeNavCallback` (start_menu.c:685) :
 *      if (!gPaletteFade.active) {
 *          PlayRainStoppingSoundEffect(); RemoveExtraStartMenuWindows();
 *          CleanupOverworldWindowsAndTilemaps();
 *          SetMainCallback2(CB2_InitPokeNav);  // = StartMenu_OpenPokenav()
 *      }
 *  The fade-to-black MUST finish BEFORE `CB2_InitPokeNav`. Otherwise the screen is still
 *  bright when `LoopedTask_InitPokenavMenu` (pokenav_main_menu.c:333) does
 *  `ShowBg(0)` (banner) → the banner "pops" bright BEFORE `PokenavFadeScreen`
 *  (FROM_BLACK) darkens it → FLASH frame 3 (user feedback). Pattern
 *  identical to the bag/party/pokédex (fade-to-black + sPendingScreenAction). */
function pokenavAction(): boolean {
  FadeScreen(FADE_TO_BLACK, 0);
  // Rule 3: .catch is MANDATORY — without it, a throw while loading pokenav.ts (e.g. stub
  // module-level) was swallowed silently (POKéNAV = no-op with no visible error).
  sPendingScreenAction = () => {
    void import('./pokenav').then((m) => m.StartMenu_OpenPokenav()).catch((e) => console.error('[start menu pokenav]', e));
  };
  sSubState = 'fading_to_screen';
  return false;  // do not close start menu yet; wait for the fade to finish (black screen).
}

/** Spawn the start menu's main window and draw it with items + cursor.
 *  1:1 decomp pattern of start_menu.c:CreateStartMenuTask + DrawStartMenu. */
function _spawnMenuWindow(): void {
  const tmpl = buildStartMenuTemplate(sItems.length);
  sWindowId = AddWindow(tmpl);
  // 1:1 decomp `LoadMessageBoxAndBorderGfx()` (menu.c:210-214) which loads:
  //   LoadMessageBoxGfx(0, DLG_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(15))
  //   LoadUserWindowBorderGfx_(0, STD_WINDOW_BASE_TILE_NUM, BG_PLTT_ID(14))
  // Without it, palette 15 is black or 14 is stale. Cf. _redrawMenu.
  LoadMessageBoxGfx(0, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM * 16);
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  DrawStdFrameWithCustomTileAndPalette(sWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM);
  for (let i = 0; i < sItems.length; i++) {
    AddTextPrinterParameterized3(
      sWindowId, 1 /* FONT_NORMAL */,
      8, CURSOR_Y_TOP + i * CURSOR_Y_PER_ROW,
      [1, 2, 3], 255 /* TEXT_SKIP_DRAW */, sItems[i].label,
    );
  }
  drawCursor();
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function IsStartMenuOpen(): boolean {
  return sIsOpen;
}

export function OpenStartMenu(): void {
  if (sIsOpen) return;
  // Bug fix session 122: if the map-name popup is still visible (= player
  // pressed Start within the popup's 2.7s window), we must dismiss it
  // BEFORE opening the start menu. Otherwise the frame tiles 0x21D..0x223 of the
  // popup and our std frame (0x214..0x223) overlap → visual glitch.
  // 1:1 decomp pattern: start_menu.c waits for the popup to finish
  // (= via gFieldStateFlags or ScriptContext locked); here we just force
  // the popup unload before opening.
  HideMapNamePopUpWindow();
  sItems = buildItems();
  // 1:1 decomp `sStartMenuCursorPos` (start_menu.c:83) — EWRAM_DATA static u8,
  // never reset between opens. The cursor is read/written by InitStartMenuStep
  // case 5 : `sStartMenuCursorPos = InitMenuNormal(..., sStartMenuCursorPos)`.
  // When the user navigates UP/DOWN, sStartMenuCursorPos updates; when they
  // close it (selection or EXIT), the value PERSISTS. On the next open,
  // the cursor resumes at exactly the same position.
  // User-flag 2026-05-20: "the real game remembers where we were in the menu".
  // Clamp to items.length-1 in case the menu has fewer items (= early game
  // without Pokédex/Pokémon → 5 items instead of 8).
  if (sCursorPos >= sItems.length) sCursorPos = sItems.length - 1;
  if (sCursorPos < 0) sCursorPos = 0;
  sSubState = 'menu';
  _spawnMenuWindow();
  LockPlayerFieldControls();
  // 1:1 decomp src/start_menu.c:581 ShowStartMenu:
  //   if (!IsOverworldLinkActive()) {
  //     FreezeObjectEvents();
  //     PlayerFreeze();
  //     StopPlayerAvatar();
  //   }
  // Freeze ALL NPCs immediately (= mid-step if needed). THEN the player:
  // PlayerFreeze() FORCES the held FACE_X (neutral pose, feet together — the START press can
  // only arrive between two steps, tileTransitionState ∈ {T_TILE_CENTER, T_NOT_MOVING})
  // and StopPlayerAvatar() clears the strange bits + resets the direction (+ bike).
  // User report: "pressing the START button freezes all the NPCs in this
  // menu AND its sub-menus, even mid-step."
  if (!IsOverworldLinkActive()) {
    FreezeObjectEvents();
    PlayerFreeze();
    StopPlayerAvatar();
  }
  sIsOpen = true;
  // 1:1 decomp: PlaySE(SE_WIN_OPEN) is played in `field_control_avatar.c:184`
  // on field START press, BEFORE ShowStartMenu(). `ShowStartMenu` itself
  // (start_menu.c:581-591) plays NO SE. So PlaySE is played ONLY at the
  // initial field START press, NOT when the menu reopens after a submenu
  // (= FieldCB_ReturnToFieldStartMenu chain that calls sm.open() silently).
  // User-flag 2026-05-20: "Going back from a sub-menu of the start menu
  // replays the SE while the menu is already open" — fix: PlaySE
  // moved to the caller, TickStartMenu START button branch.
  console.log('[start-menu] opened');
}

export function CloseStartMenu(): void {
  if (!sIsOpen) return;
  if (sWindowId >= 0) {
    ClearStdWindowAndFrame(sWindowId, true);
    RemoveWindow(sWindowId);
    sWindowId = -1;
  }
  // Cleanup any open Yes/No menu (= if the user pressed B on save_confirm).
  const ynId = GetYesNoWindowId();
  if (ynId >= 0) {
    ClearStdWindowAndFrame(ynId, true);
    RemoveWindow(ynId);
  }
  // Cleanup SaveInfoWindow if still open (= safety net).
  _removeSaveInfoWindow();
  // Cleanup any open dialog.
  if (!IsFieldMessageBoxHidden()) HideFieldMessageBox();
  UnlockPlayerFieldControls();
  // 1:1 inverse of FreezeObjectEvents on open: all NPCs resume their
  // normal movement when the menu closes. The player has already had UnlockPlayerFieldControls
  // so their inputs resume.
  void import('./event_object_movement').then(({ UnfreezeAllNpcs }) => UnfreezeAllNpcs());
  sIsOpen = false;
  sSubState = 'menu';
  console.log('[start-menu] closed');
}

function _redrawMenu(): void {
  if (sWindowId < 0) return;
  // Re-load the 2 palettes 1:1 decomp `LoadMessageBoxAndBorderGfx` in case
  // a post-action dialog overwrote palette 14/15 (= e.g. after save_done).
  LoadMessageBoxGfx(0, DLG_WINDOW_BASE_TILE_NUM, DLG_WINDOW_PALETTE_NUM * 16);
  LoadUserWindowBorderGfx(0, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM * 16);
  DrawStdFrameWithCustomTileAndPalette(sWindowId, true, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM);
  for (let i = 0; i < sItems.length; i++) {
    AddTextPrinterParameterized3(
      sWindowId, 1 /* FONT_NORMAL */,
      8, CURSOR_Y_TOP + i * CURSOR_Y_PER_ROW,
      [1, 2, 3], 255 /* TEXT_SKIP_DRAW */, sItems[i].label,
    );
  }
  drawCursor();
}

/** Tick called per-frame from MainCB2_Overworld.
 *  Multi-step state machine to handle the save flow + sub-menus. */
export function TickStartMenu(): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;

  if (!sIsOpen) {
    if (newKeys & START_BUTTON) {
      if (ScriptContext_IsEnabled()) return;
      // 1:1 decomp `ShowStartMenuCallback` (start_menu.c) — check
      // `ArePlayerFieldControlsLocked()` BEFORE opening. Without it, the user
      // can press START during the Truck cinematic / scripted lock (= bug
      // user-flag: "When the truck is driving, the start menu can be opened").
      // The global pattern: every field input consumer must check the
      // lock to respect the "removal of player control".
      if (ArePlayerFieldControlsLocked()) return;
      if (!IsFieldMessageBoxHidden()) return;
      // 1:1 decomp `field_control_avatar.c:182-187`:
      //     if (input->pressedStartButton) {
      //         PlaySE(SE_WIN_OPEN);
      //         ShowStartMenu();
      //         return TRUE;
      //     }
      // The SE is played HERE, in the caller, NOT in ShowStartMenu itself.
      PlaySE(_seWinOpen());
      OpenStartMenu();
    }
    return;
  }

  // Sub-state dispatch.
  switch (sSubState) {
    case 'menu':
      _tickMainMenu(newKeys);
      break;
    case 'msg_wait':
    case 'msg_close':
      _tickMessageWait(newKeys);
      break;
    case 'save_confirm':
      _tickSaveConfirm(newKeys);
      break;
    case 'save_yesno':
      _tickSaveYesNo();
      break;
    case 'save_overwrite_msg':
      _tickSaveOverwriteMsg(newKeys);
      break;
    case 'save_overwrite_yesno':
      _tickSaveOverwriteYesNo();
      break;
    case 'save_saving_msg':
      _tickSaveSavingMsg();
      break;
    case 'save_done':
      _tickSaveDone(newKeys);
      break;
    case 'save_error':
      _tickSaveError(newKeys);
      break;
    case 'bag_screen':
      // Session 129 refactor: 'bag_screen' substate obsolete. The bag is
      // now a standalone CB2 (= MainCB2_BagMenuRun). TickStartMenu does not
      // run during the bag (= MainCB2_Overworld is swapped out).
      // This branch is unreachable but kept as a sentinel for safety.
      console.warn('[start-menu] bag_screen substate reached after CB2 refactor — should be unreachable');
      sSubState = 'menu';
      _spawnMenuWindow();
      break;
    // (BATCH 9 party: the 'party_screen' state + TickPartyScreen REMOVED — the party
    // menu has its own CB2 (CB2_InitPartyMenu/MainCB2_PartyMenuRun), the state
    // was no longer ever set.)
    case 'trainer_card_screen':
      TickTrainerCardScreen(newKeys);
      break;
    case 'fading_to_screen':
      _tickFadingToScreen();
      break;
  }
}

/** 1:1 decomp `StartMenuBagCallback` (start_menu.c:763):
 *      if (!gPaletteFade.active) {
 *          PlayRainStoppingSoundEffect();
 *          RemoveExtraStartMenuWindows();
 *          CleanupOverworldWindowsAndTilemaps();
 *          SetMainCallback2(CB2_BagMenuFromStartMenu);
 *          return TRUE;
 *      }
 *      return FALSE;
 *
 *  Waits for the fade-to-black started by bagAction to finish, then runs
 *  the action queue (= OpenBagScreen, which swaps CB2). The `SetMainCallback2` happens
 *  with the screen already black → the user does not see the ResetSpriteData sprite wipe. */
function _tickFadingToScreen(): void {
  const rt = getRuntime();
  if (!rt) return;
  if (rt.gPaletteFade.active) return;  // = `if (!gPaletteFade.active)` inverted
  const action = sPendingScreenAction;
  sPendingScreenAction = null;
  if (action) action();
  CloseStartMenu();  // = `DestroyStartMenu` post-callback return TRUE
}

function _tickMainMenu(newKeys: number): void {
  if (newKeys & B_BUTTON) {
    PlaySE(_seSelect());
    CloseStartMenu();
    return;
  }
  if (newKeys & START_BUTTON) {
    PlaySE(_seSelect());
    CloseStartMenu();
    return;
  }
  if (newKeys & A_BUTTON) {
    PlaySE(_seSelect());
    const item = sItems[sCursorPos];
    if (item) {
      // 1:1 decomp start_menu.c:610-613: if the option = Pokédex and the dex is EMPTY
      // (GetNationalPokedexCount(FLAG_GET_SEEN) == 0 — e.g. dex obtained by cheating without
      // any encounters), the selection SE is played but the dex does NOT OPEN
      // (`return FALSE` without setting the callback or starting the fade).
      if (item.onSelect === pokedexAction && GetNationalPokedexCount(FLAG_GET_SEEN) === 0) {
        return;
      }
      const shouldClose = item.onSelect();
      if (shouldClose) CloseStartMenu();
    }
    return;
  }
  if (newKeys & DPAD_UP) {
    if (sCursorPos > 0) {
      sCursorPos--;
      _redrawMenu();
      PlaySE(_seSelect());
    }
  }
  if (newKeys & DPAD_DOWN) {
    if (sCursorPos < sItems.length - 1) {
      sCursorPos++;
      _redrawMenu();
      PlaySE(_seSelect());
    }
  }
}

function _tickMessageWait(newKeys: number): void {
  // Wait for dialog printer to finish (= mode HIDDEN), THEN A/B close.
  const dialogDone = GetFieldMessageBoxMode() === FIELD_MESSAGE_BOX_HIDDEN;
  if (!dialogDone) return; // Still printing.
  if (newKeys & (A_BUTTON | B_BUTTON)) {
    HideFieldMessageBox();
    if (sSubState === 'msg_close') {
      CloseStartMenu();
    } else {
      sSubState = 'menu';
      _redrawMenu();
    }
  }
}

function _tickSaveConfirm(newKeys: number): void {
  // Wait for "Would you like to save the game?" printer done, THEN show Yes/No menu.
  const dialogDone = GetFieldMessageBoxMode() === FIELD_MESSAGE_BOX_HIDDEN;
  if (!dialogDone) return;
  // Spawn Yes/No menu if not already done.
  if (GetYesNoWindowId() < 0) {
    CreateYesNoMenu(YESNO_WINDOW_TEMPLATE, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM, 0);
    sSubState = 'save_yesno';
    return;
  }
  void newKeys;
}

function _tickSaveYesNo(): void {
  // Menu_ProcessInputNoWrapClearOnChoose returns:
  //   0 = YES selected (= save)
  //   1 = NO selected (= cancel)
  //  -1 = B pressed (= cancel)
  //  -2 = still processing
  const result = Menu_ProcessInputNoWrapClearOnChoose();
  if (result === -2) return;
  if (result === 0) {
    // YES → check if a save already exists → if so, ask for confirmation
    // to overwrite (= 1:1 decomp `SaveFileExistsCallback` start_menu.c:1034
    // which shows "There is already a saved file. Is it okay to overwrite it?")
    if (HasValidSave()) {
      HideFieldMessageBox();
      // 1:1 decomp gText_AlreadySavedFile (= save.inc:5-7).
      const text = getText('gText_AlreadySavedFile')
        ?? encodeOwText(getString('gText_AlreadySavedFile'));
      ShowFieldMessage(text);
      sSubState = 'save_overwrite_msg';
    } else {
      // No existing save → save directly.
      _doSave();
    }
  } else {
    // NO or B → cancel save, fully close start menu (= 1:1 decomp
    // `SaveDialogCB_Cancel` clears the save info window + closes the start menu, return
    // to the overworld. No return to the start menu).
    _removeSaveInfoWindow();
    HideFieldMessageBox();
    CloseStartMenu();
  }
}

function _tickSaveOverwriteMsg(newKeys: number): void {
  // Wait for "There is already a saved file..." printer done, THEN show Yes/No menu.
  const dialogDone = GetFieldMessageBoxMode() === FIELD_MESSAGE_BOX_HIDDEN;
  if (!dialogDone) return;
  if (GetYesNoWindowId() < 0) {
    CreateYesNoMenu(YESNO_WINDOW_TEMPLATE, STD_WINDOW_BASE_TILE_NUM, STD_WINDOW_PALETTE_NUM, 0);
    sSubState = 'save_overwrite_yesno';
    return;
  }
  void newKeys;
}

function _tickSaveOverwriteYesNo(): void {
  const result = Menu_ProcessInputNoWrapClearOnChoose();
  if (result === -2) return;
  if (result === 0) {
    // YES → save over the existing one.
    _doSave();
  } else {
    // NO or B → cancel save, fully close start menu.
    _removeSaveInfoWindow();
    HideFieldMessageBox();
    CloseStartMenu();
  }
}

/** Starts the save flow of 1:1 decomp `SaveSavingMessageCallback` (start_menu.c:1080):
 *  1. ShowSaveMessage(gText_SavingDontTurnOff = "SAVING…\nDON'T TURN OFF THE POWER.")
 *  2. → _tickSaveSavingMsg waits for printer done, then TrySavingData + show gText_PlayerSavedGame
 *  3. → _tickSaveDone waits for printer done, then PlaySE(SE_SAVE) + wait SE done + close. */
function _doSave(): void {
  HideFieldMessageBox();
  // 1:1 decomp gText_SavingDontTurnOff (= save.inc).
  const text = getText('gText_SavingDontTurnOff')
    ?? encodeOwText(getString('gText_SavingDontTurnOff'));
  ShowFieldMessage(text);
  sSubState = 'save_saving_msg';
}

// ─── Save flow 1:1 decomp `start_menu.c:884-1134` ──────────────────────────
//
// Decomp architecture pattern:
//   - `RunSaveCallback` (l.884-894) gates ALL callbacks by:
//       if (RunTextPrintersAndIsPrinter0Active() == TRUE) return SAVE_IN_PROGRESS;
//     = no callback runs while the field message box text printer
//     has not finished typing.
//   - `SaveDoSaveCallback` (l.1086-1109) : TrySavingData → ShowSaveMessage(
//     gText_PlayerSavedGame, SaveSuccessCallback) → SaveStartTimer (= 60).
//   - `SaveSuccessCallback` (l.1112-1121) : PlaySE(SE_SAVE) + switch callback
//     to SaveReturnSuccessCallback.
//   - `SaveReturnSuccessCallback` (l.1123-1134) :
//       if (!IsSEPlaying() && SaveSuccesTimer()) HideSaveInfoWindow + SUCCESS;
//   - `SaveSuccesTimer` (l.947-960) :
//       sSaveDialogTimer--;
//       if (JOY_HELD(A_BUTTON)) { PlaySE(SE_SELECT); return TRUE; }
//       if (sSaveDialogTimer == 0) return TRUE;
//       return FALSE;
//
// Web adaptation: replaces `RunTextPrintersAndIsPrinter0Active` with
// `GetFieldMessageBoxMode() === FIELD_MESSAGE_BOX_HIDDEN` (= our field
// message box state machine sets HIDDEN as soon as `IsTextPrinterActive(sWindowId)
// false`, cf. field-message-box.ts:185-188). Pattern already used in
// _tickSaveConfirm (= proof that it works to gate post-typing).
let _saveDoneSeStarted = false;
let _saveErrorSeStarted = false;  // 1:1 SaveErrorCallback: PlaySE(SE_BOO) only once
let _saveTimer = 0;  // 1:1 decomp sSaveDialogTimer (start_menu.c:89, u8)
// Web adaptation: TrySavingData is async here (SaveGame() → Promise<boolean>) whereas
// the decomp is synchronous. We latch the result to hook SaveSuccess/SaveError once
// resolved (the sync byte-VM cannot read a boolean from a microtask in the same turn).
let _saveInProgress = false;
let _saveStatusResolved = false;
let _saveStatusOk = false;

/** 1:1 decomp `SaveDoSaveCallback` (start_menu.c:1086-1109). Gated by
 *  `RunSaveCallback`'s `IsTextPrinterActive(0)` check = equivalent to
 *  our field message box mode === HIDDEN. */
function _tickSaveSavingMsg(): void {
  // Gate 1:1 RunSaveCallback : wait printer done.
  if (GetFieldMessageBoxMode() !== FIELD_MESSAGE_BOX_HIDDEN) return;
  // 1:1 SaveDoSaveCallback: `IncrementGameStat(GAME_STAT_SAVED_GAME)` THEN `TrySavingData`
  // (the incremented counter MUST be written → before the SRAM write). Our TrySavingData
  // is wrapped in async SaveGame() → we launch it once, latch the boolean, then
  // hook SaveSuccess/SaveError (1:1 `saveStatus == SAVE_STATUS_OK ? ... : ...`).
  if (!_saveInProgress && !_saveStatusResolved) {
    _saveInProgress = true;
    void (async () => {
      let ok = false;
      try {
        const { IncrementGameStat } = await import('./field_player_avatar');
        IncrementGameStat(GAME_STAT_SAVED_GAME);
        const { SaveGame } = await import('./save');
        ok = await SaveGame();
      } catch (e) {
        console.error('[start_menu] SaveGame failed:', e);
        ok = false;
      }
      _saveStatusOk = ok;
      _saveStatusResolved = true;
      _saveInProgress = false;
    })();
    return;
  }
  if (!_saveStatusResolved) return;  // save still in progress (waits for the microtask)
  // Resolved → 1:1 branch `saveStatus` + `SaveStartTimer()` (= sSaveDialogTimer = 60).
  _saveTimer = 60;
  if (_saveStatusOk) {
    // ShowSaveMessage(gText_PlayerSavedGame, SaveSuccessCallback).
    const text = getText('gText_PlayerSavedGame') ?? encodeOwText(getString('gText_PlayerSavedGame'));
    ShowFieldMessage(text);
    _saveDoneSeStarted = false;
    sSubState = 'save_done';
  } else {
    // ShowSaveMessage(gText_SaveError, SaveErrorCallback).
    const text = getText('gText_SaveError') ?? encodeOwText(getString('gText_SaveError'));
    ShowFieldMessage(text);
    _saveErrorSeStarted = false;
    sSubState = 'save_error';
  }
  _saveStatusResolved = false;  // reset for the next save
}

/** 1:1 decomp `SaveSuccessCallback` + `SaveReturnSuccessCallback` +
 *  `SaveSuccesTimer` (start_menu.c:1112-1134, 947-960). */
function _tickSaveDone(newKeys: number): void {
  void newKeys;
  // Gate 1:1 RunSaveCallback : printer 0 not active = field message box mode HIDDEN.
  if (GetFieldMessageBoxMode() !== FIELD_MESSAGE_BOX_HIDDEN) return;
  // Step 1: `SaveSuccessCallback` — PlaySE(SE_SAVE) once when the printer is done.
  if (!_saveDoneSeStarted) {
    void import('../harness/runtime/decomp-globals').then(({ PlaySE }) => PlaySE(SE_SAVE));
    _saveDoneSeStarted = true;
    return;  // decomp switches the callback to SaveReturnSuccessCallback; we wait for the next frame.
  }
  // Step 2: `SaveReturnSuccessCallback` — wait `!IsSEPlaying() && SaveSuccesTimer()`.
  // 1:1 SaveSuccesTimer decomp: decrement timer u8 wrap, JOY_HELD(A) → PlaySE
  // (SE_SELECT) + TRUE, timer === 0 → TRUE.
  //
  // ⚠️ DIVERGENCE user-flag 2026-05-20 (intentional):
  //   1. Clamp timer to 0 instead of u8 wrap. The wrap (= 0 → 255) adds +255
  //      wait frames if SE_SAVE takes more than 60 frames to finish → window
  //      "takes far too long to disappear". Decomp 1:1 has the same quirk
  //      but it is rarely triggered because the GBA SE_SAVE is short (~30 frames).
  //      Our native SE_SAVE may differ slightly in duration → wrap theoretically visible.
  //   2. Removes the JOY_HELD(A) PlaySE(SE_SELECT) + skip. User-flag:
  //      "controls must be locked during the pause on purpose".
  //      The anti-corruption pause must be SILENT and non-skippable.
  //      Decomp 1:1 plays SE_SELECT every frame A is held — audio spam +
  //      bypasses the safety. The user prefers a strict block.
  if (_saveTimer > 0) _saveTimer--;
  if (_saveTimer !== 0) return;
  if (_isSEPlaying()) return;
  // Both TRUE → HideSaveInfoWindow + SAVE_SUCCESS → close start menu.
  _removeSaveInfoWindow();
  HideFieldMessageBox();
  _saveDoneSeStarted = false;
  _saveTimer = 0;
  CloseStartMenu();
}

/** 1:1 decomp `SaveErrorCallback` + `SaveReturnErrorCallback` + `SaveErrorTimer`
 *  (start_menu.c:1136-1158, 964-976). Save failure branch: SE_BOO + wait
 *  for the timer THEN A acknowledgment, then closing the menu (SaveCallback :828-829:
 *  SAVE_SUCCESS and SAVE_ERROR both close the menu). */
function _tickSaveError(newKeys: number): void {
  // Gate 1:1 RunSaveCallback : printer 0 not active = field message box mode HIDDEN.
  if (GetFieldMessageBoxMode() !== FIELD_MESSAGE_BOX_HIDDEN) return;
  // Step 1: `SaveErrorCallback` — PlaySE(SE_BOO) once when the printer is done, then
  // switch the callback to SaveReturnErrorCallback.
  if (!_saveErrorSeStarted) {
    void import('../harness/runtime/decomp-globals').then(({ PlaySE }) => PlaySE(SE_BOO));
    _saveErrorSeStarted = true;
    return;
  }
  // Step 2: `SaveReturnErrorCallback` — wait `SaveErrorTimer()`. 1:1 SaveErrorTimer:
  // `if (sSaveDialogTimer != 0) sSaveDialogTimer-- ; else if (JOY_HELD(A_BUTTON)) return TRUE`.
  // = waits for the timer to run out THEN an A press to acknowledge the error.
  if (_saveTimer !== 0) { _saveTimer--; return; }
  if (!(newKeys & A_BUTTON)) return;
  // → HideSaveInfoWindow + SAVE_ERROR → close start menu.
  _removeSaveInfoWindow();
  HideFieldMessageBox();
  _saveErrorSeStarted = false;
  _saveTimer = 0;
  CloseStartMenu();
}

// ─── Debug exposure ─────────────────────────────────────────────────────────
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).startMenu = {
    open: OpenStartMenu,
    close: CloseStartMenu,
    isOpen: IsStartMenuOpen,
  };
}
