/**
 * party-screen.ts — Pokémon screen (= party menu) 1:1 decomp `src/party_menu.c`.
 *
 * Architecture: CB2 swap (= same pattern as bag-screen / trainer-card-screen).
 * The OW stops ticking during the screen. Return via `gMain.savedCallback =
 * CB2_ReturnToFieldWithOpenMenu_Manual`.
 *
 * BG layout 1:1 decomp `sPartyMenuBgTemplates` (party_menu.h:1):
 *   - BG0 charBase=0 mapBase=31 priority=1 → text windows (= slots + msg)
 *   - BG1 charBase=0 mapBase=30 priority=2 → reserved (= cursor/decoration)
 *   - BG2 charBase=0 mapBase=28 priority=0 screenSize=1 → bg.bin background
 *
 * Window templates 1:1 decomp `sSinglePartyMenuWindowTemplate` (party_menu.h:123):
 *   - Slot 0 (= big left)  : (1, 3), 10×7, palette 3, baseBlock 0x63
 *   - Slot 1..5 (= right)  : (12, 1+3*N), 18×3, palette 4..8, baseBlock 0xA9+
 *   - WIN_MSG (= bottom)   : bg=2, (1, 15), 28×4, palette 14, baseBlock 0x1DF
 *
 * State (the screen is now complete 1:1 for the base game — the old
 * list « MVP / polish to come » is OBSOLETE):
 *   - 6 slots: nickname/Lv/HP + HP bar (green/yellow/red) + gender ♂/♀ +
 *     status icon (PSN/PAR/BRN…) + held item icon + animated OAM icon
 *   - Bottom dialog + CANCEL button; cursor highlight (palette swap per slot)
 *   - Action menu (SUMMARY / ITEM / SWITCH / GIVE / CANCEL + HM moves)
 *   - Item flow (Medicine/PP/RareCandy/EV/SacredAsh/TMHM/EvolutionStone),
 *     level-up + replace-move, stats box, evolution (level-up AND stone)
 *   - Rest not ported = subsystems outside the base game: Battle Frontier
 *     (Pyramid bag), PSS/contest, union room, move-tutor (gTutorMoves).
 */

import {
  InitWindows, AddWindow, FillWindowPixelBuffer, FillWindowPixelRect,
  PutWindowTilemap, CopyWindowToVram, ClearWindowTilemap,
  BlitBitmapToWindow,
  DrawStdFrameWithCustomTileAndPalette, ClearStdWindowAndFrame,
  RemoveWindow, ShowBg, HideBg, ResetVramOamAndBgCntRegs, ResetAllBgsCoordinates,
  GetWindowAttribute, WINDOW_TILEMAP_LEFT, WINDOW_TILEMAP_TOP,
  WINDOW_WIDTH, WINDOW_HEIGHT,
  CopyToBufferFromBgTilemap, CopyRectToBgTilemapBufferRect,
  FillBgTilemapBufferRect_Palette0, ScheduleBgCopyTilemapToVram,
  type WindowTemplate,
} from './window';
import { LoadUserWindowBorderGfx, preloadTextWindowFrames } from './text_window';
import {
  CreateYesNoMenu, Menu_ProcessInputNoWrapClearOnChoose,
  AddTextPrinterParameterized2, GetPlayerTextSpeedDelay,
  Menu_ProcessInput, Menu_GetCursorPos, InitMenuInUpperLeftCornerNormal,
} from './menu';
import { MENU_NOTHING_CHOSEN, MENU_B_PRESSED } from '../include/menu';
import { AddTextPrinterParameterized } from './text';
import { getItemEffectBytes } from './data/pokemon/item_effects';
import { ITEM4_HEAL_PP_ONE } from '../include/constants/item_effects';
import { ITEM_POTION, ITEM_ENIGMA_BERRY } from '../include/constants/items';
import {
  GetItemEffectType, ITEM_EFFECT_HEAL_PP, ITEM_EFFECT_PP_UP, ITEM_EFFECT_PP_MAX,
} from './engine/bag/bag-item-effects';
import { gTextFlags, IsTextPrinterActive } from './text';
import { encodeOwText } from './text';
import { DrawLevelUpWindowPg1, DrawLevelUpWindowPg2 } from './menu_specialized';
import { GetStringCenterAlignXOffset } from './text';
import { AddTextPrinterParameterized3 } from './menu';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { SwitchPartyMonSlots, gPlayerParty, CalculatePlayerPartyCount, type Pokemon } from './engine/battle/party-storage';
import { ItemIsMail, GiveMailToMonByItemId, TakeMailFromMon, MAIL_NONE, GiveMailToMon, ClearMail } from './mail_data';
import { DoEasyChatScreen, easyChatGfxReady } from './easy_chat';
// 1:1 decomp include/constants/easy_chat.h.
const EASY_CHAT_TYPE_MAIL = 4;
const EASY_CHAT_PERSON_DISPLAY_NONE = 3;
import { AddBagItem, RemoveBagItem } from './engine/bag/bag';
import { PokemonUseItemEffects } from './engine/bag/bag-item-effects';
import { GetItemName, GetItemPocket, GetBagItemKey } from './item';
import { GoToBagMenu, ITEMMENULOCATION_PARTY, ITEMMENULOCATION_LAST, POCKETS_COUNT } from './item_menu';
import { resolveDecompConstant, reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { gMoveNames } from './engine/data/game-data';
// Rare Candy learn/evolution (1:1 party_menu.c:5047-5133, Tier 2.1 step 4):
// home (file) pokemon.ts (MonTryLearningNewMove/GetEvolutionTargetSpecies) + scene.
import {
  MonTryLearningNewMove, GetEvolutionTargetSpecies, RemoveMonPPBonus, SetMonMoveSlot,
  CanMonLearnTMHM, GiveMoveToMon, MonKnowsMove, AdjustFriendship,
  GetMonData, SetMonData, gPPUpGetMask, GetNumberOfRelearnableMoves, gPlayerPartyCount,
} from './pokemon';
import {
  MON_DATA_MOVE1, MON_DATA_PP1, MON_DATA_PP_BONUSES,
} from '../include/pokemon';
// 1:1 decomp party_menu.c:4688 ItemIdToBattleMoveId + its table sTMHMMoves
// (relocated into the pure leaf engine/pokemon/tmhm-moves.ts, see the header there).
import { sTMHMMoves as _sTMHMMoves_TM } from './data/party_menu';
import { ITEM_TM01 as _ITEM_TM01_TM } from '../include/constants/items';
import { ITEM_TM01, ITEM_HM01 } from '../include/constants/items';
import { FRIENDSHIP_EVENT_LEARN_TMHM, MON_HAS_MAX_MOVES } from '../include/constants/pokemon';
import { BeginEvolutionScene, SetCB2AfterEvolution } from './evolution_scene';
import { gMoveToLearn } from './engine/battle/state';
import { PlayFanfare } from '../harness/runtime/decomp-globals';
import { LoadSpritePalette, MarkObjTilesAllocated, ReserveSpritePaletteSlot, FreeSpritePaletteByTag, FreeAllSpritePalettes, ResetSpriteData } from './sprite';
import { GetGenderFromSpeciesAndPersonality } from '../include/pokemon';
import { MON_MALE, MON_FEMALE } from '../include/constants/pokemon';
import { PARTY_SIZE } from '../include/constants/global';
import {
  PlaySE, LoadPalette, getRuntime, OBJ_PLTT_ID,
  BlendPalettes, ResetPaletteFade, ResetTasks, gMain,
  PlayFanfareByFanfareNum, WaitFanfare, FillPalBufferBlack,
} from '../harness/runtime/decomp-globals';
import { FlagGet, gSpecialVar } from './engine/script/script-vars';
import { MUS_LEVEL_UP, SE_FAILURE, SE_USE_ITEM } from '../include/constants/songs';
import { FANFARE_LEVEL_UP } from '../include/constants/sound';
import { GetMapNameGeneric } from './region_map';
import { STR_CONV_MODE_RIGHT_ALIGN, ConvertIntToDecimalStringN, gStringVar1, gStringVar2, StringCopy } from '../include/string_util';
import { CHAR_SLASH, EOS } from '../include/constants/characters';
import { CB2_ReturnToFieldWithOpenMenu_Manual, CB2_ReturnToField_Manual } from './overworld';
import { FadeScreen, FADE_FROM_BLACK } from './field_weather';
import { loadIndexedPngStrict, loadGbaPal, loadTilemapBin, loadTileBin } from '../harness/gba/png-loader';
import {
  OpenSummaryScreen, GetSummaryLastMonIndex,
  ShowSelectMovePokemonSummaryScreen, GetMoveSlotToReplace,
} from './pokemon_summary_screen';
// 1:1 decomp `MoveDeleterChooseMoveToForget` (party_menu.c:6341): gFieldCallback
// = FieldCB_ContinueScriptHandleMusic after ShowPokemonSummaryScreen(SELECT_MOVE).
import { FieldCB_ContinueScriptHandleMusic } from './field_screen_effect';
import { getString } from '../harness/runtime/decomp-strings';
import { MON_ICON_PALETTE_INDICES } from './pokemon_icon';
import type { DecompTask, CB2Callback } from '../harness/runtime/decomp-runtime';

// FONT_NORMAL/SMALL = text.h enum FontIds local (= not extracted to decomp-data,
// hardcode 1:1 strict, justified).
const FONT_NORMAL = 1;
const FONT_SMALL = 0;  // 1:1 decomp party_menu uses FONT_SMALL for nickname/level/HP
// 1:1 strict A8 audit: import from decomp-data.
import { TEXT_SKIP_DRAW } from '../include/text';
import {
  PARTY_ACTION_CHOOSE_MON, PARTY_ACTION_USE_ITEM, PARTY_ACTION_GIVE_ITEM,
  PARTY_ACTION_GIVE_MAILBOX_MAIL,
  PARTY_ACTION_SWITCH, PARTY_ACTION_SWITCHING, PARTY_ACTION_SEND_OUT,
  PARTY_ACTION_SOFTBOILED, PARTY_ACTION_CANT_SWITCH, PARTY_ACTION_ABILITY_PREVENTS,
  PARTY_MENU_TYPE_FIELD, PARTY_MENU_TYPE_IN_BATTLE, PARTY_MENU_TYPE_DAYCARE,
  PARTY_MENU_TYPE_MOVE_RELEARNER, PARTY_MENU_TYPE_CHOOSE_MON, PARTY_ACTION_CHOOSE_AND_CLOSE,
  PARTY_NOTHING_CHOSEN,
} from '../include/constants/party_menu';
// DAYCARE mode (ChooseMonForDaycare/BufferMonSelection, party_menu.c:6197-6231):
// return to the script-driven field (gFieldCallback2 = CB2_FadeFromPartyMenu).
import { IsWeatherNotFadingIn } from './field_weather';
import { UnlockPlayerFieldControls, ScriptContext_Enable } from './script';
import { VarSet, VarGet } from './event_data';
/** 1:1 decomp `LoadUserWindowBorderGfx(0, 0x4F, BG_PLTT_ID(13))` (party_menu.c:2096).
 *  baseTile=0x4F, paletteNum=13. */
const STD_FRAME_TILE = 0x4F;
const STD_FRAME_PAL = 13;
/** 1:1 decomp `sFontColorTable[0]` (party_menu.h:115):
 *  [BG=TRANSPARENT, FG=LIGHT_GRAY, SHADOW=DARK_GRAY] = [0, 3, 2]. */
const COLOR_TEXT: [number, number, number] = [0, 3, 2];
const COLOR_HP: [number, number, number] = [0, 3, 2];
/** 1:1 decomp `sFontColorTable[2]` (party_menu.h:117) gender symbol:
 *  [TRANSPARENT, TEXT_DYNAMIC_COLOR_2 (=0xB), TEXT_DYNAMIC_COLOR_3 (=0xC)].
 *  The dynamic colors at positions 11/12 in the sub-pal are patched
 *  at runtime by gender via sGenderMalePalIds [59,60] (red ♂) or
 *  sGenderFemalePalIds [75,76] (blue ♀) — see _loadGenderColors. */
const COLOR_GENDER: [number, number, number] = [0, 0xB, 0xC];
/** 1:1 decomp `sFontColorTable[3]` (party_menu.h:118) selection actions:
 *  [WHITE, DARK_GRAY, LIGHT_GRAY] = [1, 2, 3]. */
const COLOR_ACTION_SELECTION: [number, number, number] = [1, 2, 3];
/** 1:1 decomp `sFontColorTable[4]` (party_menu.h:119) HM moves (field moves):
 *  [WHITE, BLUE, LIGHT_BLUE] = [1, 8, 9] → BLUE text (FLY/SURF/CUT… in blue). */
const COLOR_ACTION_FIELD_MOVE: [number, number, number] = [1, 8, 9];
const sGenderMalePalIds   = [59, 60];
const sGenderFemalePalIds = [75, 76];

/** 1:1 decomp `#define PARTY_PAL_*` (party_menu.c:150). */
const PARTY_PAL_SELECTED    = 1 << 0;
const PARTY_PAL_FAINTED     = 1 << 1;
const PARTY_PAL_TO_SWITCH   = 1 << 2;
const PARTY_PAL_MULTI_ALT   = 1 << 3;
const PARTY_PAL_SWITCHING   = 1 << 4;
const PARTY_PAL_TO_SOFTBOIL = 1 << 5;
const PARTY_PAL_NO_MON      = 1 << 6;

/** 1:1 decomp palette offset arrays (party_menu.h:574..596).
 *  *PalIds = indices into the global bg.pal (176 entries) to copy into the window slot's sub-pal.
 *  *PalOffsets = target positions in the sub-pal (0-15). */
const sPartyBoxPalOffsets1     = [4, 5, 6];
const sPartyBoxPalOffsets2     = [1, 7, 8];
const sPartyBoxNoMonPalOffsets = [1, 11, 12];

const sPartyBoxEmptySlotPalIds1       = [52, 53, 54];
const sPartyBoxEmptySlotPalIds2       = [49, 55, 56];
const sPartyBoxCurrSelectionPalIds1   = [116, 117, 118];
const sPartyBoxCurrSelectionPalIds2   = [97, 103, 104];
const sPartyBoxFaintedPalIds1         = [84, 85, 86];
const sPartyBoxFaintedPalIds2         = [81, 87, 88];
const sPartyBoxCurrSelectionFaintedPalIds = [148, 149, 150];
const sPartyBoxSelectedForActionPalIds1   = [100, 101, 102];
const sPartyBoxSelectedForActionPalIds2   = [161, 167, 168];
const sPartyBoxMultiPalIds1               = [68, 69, 70];
const sPartyBoxMultiPalIds2               = [65, 71, 72];
const sPartyBoxCurrSelectionMultiPalIds   = [132, 133, 134];
const sPartyBoxNoMonPalIds                = [17, 27, 28];

/** 1:1 decomp `gMonIconPaletteIndices[]` (pokemon_icon.c:468):
 *  Full table, 440 entries Gen 1-3, in pokemon-icon-palettes.ts. */
// MON_ICON_PALETTE_INDICES imported below from pokemon-icon-palettes.ts.

/** 1:1 decomp HP bar palette ids (party_menu.h:573, 581-583). */
const sHPBarPalOffsets    = [9, 10];
const sHPBarGreenPalIds   = [57, 58];
const sHPBarYellowPalIds  = [73, 74];
const sHPBarRedPalIds     = [89, 90];

/** 1:1 decomp `sPartyBoxInfoRects` dimensions[20-22] = HP bar position
 *  (x, y, width). PARTY_BOX_LEFT_COLUMN (slot 0): (24, 35, 48).
 *  PARTY_BOX_RIGHT_COLUMN (slots 1-5): (88, 10, 48). */
const HP_BAR_RECT_LEFT:  [number, number, number] = [24, 35, 48];
const HP_BAR_RECT_RIGHT: [number, number, number] = [88, 10, 48];

/** 1:1 decomp `sPartyMenuBgTemplates` (party_menu.h:1):
 *  BG0 mapBase=31 priority=1 → windows (= slot frames + text + msg)
 *  BG1 mapBase=30 priority=2 → bg.bin background (= yellow stripes decor)
 *  BG2 mapBase=28 priority=0 screenSize=1 → empty overlay (= lets BG0+BG1 show through)
 *
 *  ⚠️ `AllocPartyMenuBg` (party_menu.c:719) does `SetBgTilemapBuffer(1, ...)`
 *  and `AllocPartyMenuBgGfx` (party_menu.c:744) does `LZDecompressWram(gPartyMenuBg_Tilemap, buf)` →
 *  bg.bin goes to BG1, not BG2. */
const PARTY_TILES_CHAR_BASE = 0;
const PARTY_WIN_MAP_BASE = 31;     // BG0 windows
const PARTY_BG_MAP_BASE = 30;      // BG1 bg.bin
const PARTY_OVERLAY_MAP_BASE = 28; // BG2 empty

/** OAM offsets. */
const ICON_OBJ_PAL_BASE = 5;       // palette 5..10 (= 1 bank per slot, 6 slots)
/** Tags to RESERVE the 6 icon banks (ICON_OBJ_PAL_BASE..+5) in the OBJ palette allocator.
 *  The icons load DIRECTLY into these fixed banks (LoadPaletteObj)
 *  without going through LoadSpritePalette → the allocator thinks they are free and takes from them
 *  for pokeball/status/helditem → palette collision (corrupted icons). We reserve
 *  these banks at case 13 + free them at teardown. */
const TAG_ICON_PAL_RESERVE = 0x7E10;
const ICON_OBJ_TILE_OFFSET = 0;    // OBJ VRAM offset 0 = base for icons
/** 1:1 STRICT decomp `LoadSpritePalette(sPokeballPalette)`: dynamic slot. */
let _pokeballPalSlot = -1;
const TAG_POKEBALL_PAL = 'PARTY_POKEBALL_PAL';
/** 1:1 decomp pokemon_icon.png 32×64 = 2 frames stacked vertically.
 *  Each frame 32×32 = 16 tiles 4bpp. We reserve 32 tiles per slot (= 6 slots
 *  × 32 = 192 tiles VRAM, fits before POKEBALL_TILE_BASE=256). */
const ICON_TILES_PER_FRAME = 16;
const ICON_TILES_PER_SLOT  = 32;  // 2 frames × 16 tiles

/** 1:1 decomp `sSinglePartyMenuWindowTemplate` (party_menu.h:123):
 *  Each slot has a unique paletteNum + baseBlock for color variation per row. */
const SLOT_WINDOW_TEMPLATES: WindowTemplate[] = [
  { bg: 0, tilemapLeft: 1,  tilemapTop: 3,  width: 10, height: 7, paletteNum: 3, baseBlock: 0x63  },  // mon 1 big
  { bg: 0, tilemapLeft: 12, tilemapTop: 1,  width: 18, height: 3, paletteNum: 4, baseBlock: 0xA9  },  // mon 2
  { bg: 0, tilemapLeft: 12, tilemapTop: 4,  width: 18, height: 3, paletteNum: 5, baseBlock: 0xDF  },  // mon 3
  { bg: 0, tilemapLeft: 12, tilemapTop: 7,  width: 18, height: 3, paletteNum: 6, baseBlock: 0x115 },  // mon 4
  { bg: 0, tilemapLeft: 12, tilemapTop: 10, width: 18, height: 3, paletteNum: 7, baseBlock: 0x14B },  // mon 5
  { bg: 0, tilemapLeft: 12, tilemapTop: 13, width: 18, height: 3, paletteNum: 8, baseBlock: 0x181 },  // mon 6
];

/** 1:1 decomp `sDefaultPartyMsgWindowTemplate` (party_menu.h:419):
 *  bg=2, (1, 17), 21×2, paletteNum=15, baseBlock=0x24F. — PARTY_MSG_CHOOSE_MON. */
const MSG_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 2, tilemapLeft: 1, tilemapTop: 17, width: 21, height: 2, paletteNum: 15, baseBlock: 0x24F,
};
/** 1:1 decomp `sDoWhatWithMonMsgWindowTemplate` (party_menu.h:430):
 *  bg=2, (1, 17), 16×2, paletteNum=15, baseBlock=0x279. — PARTY_MSG_DO_WHAT_WITH_MON.
 *  Width=16 (= shorter) so it does not overlap the action menu at tile 19+. */
const DO_WHAT_WITH_MON_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 2, tilemapLeft: 1, tilemapTop: 17, width: 16, height: 2, paletteNum: 15, baseBlock: 0x279,
};

/** 1:1 decomp `sWhichMoveMsgWindowTemplate` (party_menu.h:463):
 *  bg=2, (1, 17), 16×2, paletteNum=15, baseBlock=0x299. — PARTY_MSG_RESTORE_WHICH_MOVE /
 *  PARTY_MSG_BOOST_PP_WHICH_MOVE (message « Restore which move? » / « Boost PP of which move? »
 *  shown BELOW the move list while choosing a move). */
const WHICH_MOVE_MSG_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 2, tilemapLeft: 1, tilemapTop: 17, width: 16, height: 2, paletteNum: 15, baseBlock: 0x299,
};

/** 1:1 decomp `sSinglePartyMenuWindowTemplate[WIN_MSG]` (party_menu.h:180-187):
 *  bg=2, (1, 15), 28×4, paletteNum=14, baseBlock=0x1DF. — WIN_MSG = the one that
 *  PrintMessage uses for gText_PkmnHPRestoredByVar2/Cured/etc. Height 4
 *  tiles = 32 px = 2 FONT_NORMAL lines (= allows the `\n` of the FR decomp). */
const ITEM_USED_MSG_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 2, tilemapLeft: 1, tilemapTop: 15, width: 28, height: 4, paletteNum: 14, baseBlock: 0x1DF,
};

/** 1:1 decomp `sLevelUpStatsWindowTemplate` (data/party_menu.h:529-538):
 *  bg=2, (19, 1), 10×11, paletteNum=14, baseBlock=0x2E9. — the stats box
 *  on the RIGHT of the screen, shown at level-up via Rare Candy. */
const LEVEL_UP_STATS_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 2, tilemapLeft: 19, tilemapTop: 1, width: 10, height: 11, paletteNum: 14, baseBlock: 0x2E9,
};

/** 1:1 decomp `sCancelButtonWindowTemplate` (pokeemeraude FR party_menu.h:386):
 *  Window "CANCEL" to the right of the CANCEL pokeball OAM. */
const CANCEL_BUTTON_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 0, tilemapLeft: 24, tilemapTop: 17, width: 6, height: 2, paletteNum: 3, baseBlock: 0x1C7,
};

/** Pokémon icon sprite coords 1:1 decomp `sPartyMenuSpriteCoords[PARTY_LAYOUT_SINGLE]`
 *  (party_menu.h:68) — each slot has 4 pairs (x, y):
 *    [0,1] = Pokémon icon
 *    [2,3] = held item
 *    [4,5] = status condition
 *    [6,7] = menu Poké Ball (= mini pokeball above, on the left of the slot) */
const ICON_COORDS: Array<[number, number]> = [
  [16,  40],  // slot 0 icon (big left)
  [104, 18],  // slot 1
  [104, 42],  // slot 2
  [104, 66],  // slot 3
  [104, 90],  // slot 4
  [104, 114], // slot 5
];
const POKEBALL_COORDS: Array<[number, number]> = [
  [ 16, 34],  // slot 0
  [102, 25],  // slot 1
  [102, 49],  // slot 2
  [102, 73],  // slot 3
  [102, 97],  // slot 4
  [102, 121], // slot 5
];
/** 1:1 decomp `sPartyMenuSpriteCoords[PARTY_LAYOUT_SINGLE][slot][4,5]`
 *  (data/party_menu.h:72-77) = coords of the status condition sprite. */
const STATUS_COORDS: Array<[number, number]> = [
  [ 50,  52], // slot 0 (big box, left)
  [136,  27], // slot 1
  [136,  51], // slot 2
  [136,  75], // slot 3
  [136,  99], // slot 4
  [136, 123], // slot 5
];
/** OBJ VRAM/pal of the status sprite. Free between icons (tiles 0-191) and
 *  pokeball (256). status_icons.png = 32 tiles, sprite 32×8 (shape1 size1),
 *  frame = (ailment-1)*4 (1:1 sSpriteAnim_Status* data/party_menu.h:1015+). */
const PARTY_STATUS_TILE_BASE = 192;
/** 1:1 STRICT decomp `LoadSpritePalette`: dynamically allocated slot. */
let _partyStatusPalSlot = -1;
const TAG_PARTY_STATUS_PAL = 'PARTY_STATUS_PAL';
let _statusOamBySlot: number[] = [-1, -1, -1, -1, -1, -1];

/** 1:1 decomp `sPartyMenuSpriteCoords[PARTY_LAYOUT_SINGLE][slot][2,3]`
 *  (data/party_menu.h:72-77) = coords of the held item sprite (8×8). */
const ITEM_COORDS: Array<[number, number]> = [
  [ 20,  50], // slot 0
  [108,  28], // slot 1
  [108,  52], // slot 2
  [108,  76], // slot 3
  [108, 100], // slot 4
  [108, 124], // slot 5
];
/** OBJ VRAM/pal held item: hold_icons.png = 2 tiles (8×8), anim0=item /
 *  anim1=mail (1:1 sSpriteAnim_HeldItem/HeldMail data/party_menu.h:821-836).
 *  Free between status (192-223) and pokeball (256). */
const PARTY_HELDITEM_TILE_BASE = 224;
/** 1:1 STRICT decomp `LoadSpritePalette`: dynamically allocated slot. */
let _partyHeldItemPalSlot = -1;
const TAG_PARTY_HELDITEM_PAL = 'PARTY_HELDITEM_PAL';
let _itemOamBySlot: number[] = [-1, -1, -1, -1, -1, -1];

interface PartyAssets {
  bgTiles: Uint8Array;
  bgTilemap: Uint16Array;
  bgPalette: Uint16Array;
  /** 1:1 decomp `sSlotTilemap_Main` (party_menu.h:565):
   *  70 bytes u8, stride=10, layout 10×7 (= window slot 0 size). */
  slotMainTilemap: Uint8Array;
  /** 1:1 decomp `sSlotTilemap_Wide` (party_menu.h:567):
   *  54 bytes u8, stride=18, layout 18×3 (= window slots 1-5 size). */
  slotWideTilemap: Uint8Array;
  /** 1:1 decomp `sSlotTilemap_WideEmpty` (party_menu.h:569):
   *  Used by `DrawEmptySlot` for slots with no Pokémon. */
  slotWideEmptyTilemap: Uint8Array;
  /** 1:1 decomp `sSlotTilemap_MainNoHP`/`_WideNoHP` (party_menu.h:566/568):
   *  variant WITHOUT the "HP" label/HP bar — used for EGGS (blitFunc
   *  (.,hideHP=TRUE) in DisplayPartyPokemonData:876). */
  slotMainNoHpTilemap: Uint8Array;
  slotWideNoHpTilemap: Uint8Array;
  // Pokémon icons: loaded lazy per slot below.
}

let _isOpen = false;
let _phase: 'idle' | 'open' | 'action_menu' | 'fading_out' | 'switching' | 'item_used_msg' | 'hp_anim'
  | 'levelup_pg1' | 'levelup_pg2' | 'levelup_learn' | 'field_move_err' | 'field_move_cancel' | 'softboiled_msg'
  | 'fieldmove_yesno' | 'helditem_msg' | 'switch_items_yesno'
  | 'levelup_learn_next' | 'levelup_learned_fanfare' | 'levelup_learned_msg'
  | 'levelup_replace_msg' | 'replace_yesno' | 'which_move_msg' | 'learnmove_return'
  | 'which_move_input'
  | 'forgot_move_msg' | 'stop_learning_msg' | 'stop_learning_yesno' | 'move_not_learned_msg' = 'idle';

/** 1:1 `ItemUseCB_PPRecovery`/`ItemUseCB_PPUp` (party_menu.c:4610/4680): selector
 *  PARTY_MSG_RESTORE_WHICH_MOVE (Ether/Elixir single-move) vs PARTY_MSG_BOOST_PP_WHICH_MOVE
 *  (PP UP / PP MAX). The port derives the message via `_phase==='which_move_input'` in
 *  `_drawMsg` (windowId[1]) → this flag tells the two texts apart (the equivalent of the stringId
 *  decomp passed to DisplayPartyMenuStdMessage). */
let _whichMoveMsgBoost = false;

/** Message to show after an item is used (= 1:1 decomp DisplayPartyMenuMessage
 *  called from ItemUseCB_*: "X's HP was restored...", "X was cured of its
 *  poisoning", "It won't have any effect.", etc.). The phase switches to `'item_used_msg'`,
 *  draws the msg in WIN_MSG, and on the next A_BUTTON → ClosePartyScreen to
 *  bag (via savedCallback = CB2_ReturnToBagMenu). */
let _itemUsedMsgText: string | null = null;

/** Level-up stats box state (Rare Candy). 1:1 decomp:
 *  `sPartyMenuInternal->data` stores the stats BEFORE (slots 0-5) / AFTER (6-11)
 *  + `data[12]` = windowId. Here as module vars. `_lvlUpStatsBefore/After` are
 *  STAT_-indexed ([HP,ATK,DEF,SPEED,SPATK,SPDEF]) = order of BufferMonStatsToTaskData /
 *  GetMonLevelUpWindowStats. */
let _lvlUpStatsWinId = -1;
let _lvlUpStatsBefore: number[] = [];
let _lvlUpStatsAfter: number[] = [];

/** 1:1 decomp `PartyMenuModifyHP` state (party_menu.c:5455). The decomp uses
 *  the task's data slots; here we store them in module vars. */
let _hpAnimSlot = -1;
let _hpAnimDirection = 0;  // +1 (heal) or -1 (damage)
let _hpAnimRemaining = 0;  // delta countdown
let _hpAnimOnDone: (() => void) | null = null;
let _hpAnimFrameCounter = 0;  // to throttle (= 1 HP per 2 frames, typical).
/** Action menu state: sub-cursor pos + spawned window id. 1:1 decomp
 *  sPartyMenuInternal->actions / numActions / windowId[0]. */
let _actionCursor = 0;
let _actionWindowId = -1;
let _actionList: number[] = [];  // MENU_SUMMARY=0, MENU_ITEM=3, MENU_CANCEL1=2 (= our order)
// 1:1 decomp: tells the mon's action menu (PARTY_MSG_DO_WHAT_WITH_MON) apart from the
// item submenu opened by CursorCb_Item (ACTIONS_ITEM, PARTY_MSG_DO_WHAT_WITH_ITEM).
let _actionSubMenu: 'mon' | 'item' = 'mon';
// State of the GIVE round-trip (CursorCb_Give → bag → CB2_GiveHoldItem): preserved across
// the close/reopen of the party menu (the teardown resets _slotId=0 ;
// GoToBagMenu overwrites savedCallback). 1:1 decomp = gPartyMenu.slotId/exitCallback.
let _giveHoldItemSlot = -1;
let _giveReturnCb: CB2Callback | null = null;
let _pendingGiveMessage: string | null = null;
// Held item swap (2b): the mon already holds an item → Yes/No prompt.
let _giveOldItem = 0;          // sPartyMenuItemId (item already held)
let _giveNewItem = 0;          // gSpecialVar_ItemId persisted for the swap after reopen
let _pendingSwitchPrompt = false;
// GIVE-FROM-BAG (#12): give an item from the BAG to a mon (bag→party). Entry =
// CB2_ChooseMonToGiveItem (mode PARTY_ACTION_GIVE_ITEM). Difference from GIVE
// (party→bag): the CONTINUATION after the message (X received / swapped / mail error)
// CLOSES the party menu → back to the BAG (phase 'item_used_msg'), instead of returning to the
// mon choice (phase 'helditem_msg'). `_giveFromBag` routes the shared handlers.
let _giveFromBag = false;
let _partyBagItem = 0;         // 1:1 decomp gPartyMenu.bagItem (item chosen in the bag)
/** 1:1 decomp `sPartyMenuInternal->exitCallback` — exit callback that is
 *  TRANSIENT, consumed ONCE in Task_ClosePartyMenuAndSetCB2
 *  (party_menu.c:1238). Distinct from `gPartyMenu.exitCallback` (= our
 *  `gMain.savedCallback`, the ULTIMATE exit to the field). Set by
 *  `CursorCb_Summary` (SUMMARY) = CB2_ShowPokemonSummaryScreen. */
let _partyTransientExitCb: (() => void) | null = null;
// ─── Replace-move (level-up/TM) — 1:1 party_menu.c:4815-4953 (debt #8 SETTLED
// 2026-07-02). Round-trip party → summary select-move → party.
/** 1:1 `gPartyMenu.data1` (:5120): the move being learned — survives the
 *  summary round-trip (gMoveToLearn may be overwritten in the meantime). */
let _learnMoveData1 = 0;
/** 1:1 `gPartyMenu.learnMoveState` (:5056): 1 = level-up chain (Rare Candy —
 *  continues with Task_TryLearningNextMove), 0 = TM/HM (closes the party menu afterwards). */
let _learnMoveState = 0;
// Slot + ULTIMATE exit callback saved BEFORE the teardown (same trap as
// _giveHoldItemSlot: _freePartyMenu resets _slotId, the summary overwrites savedCallback).
let _learnMoveSlot = -1;
let _learnMoveReturnCb: CB2Callback | null = null;
// Reopen after the summary: consumed by CB2_InitPartyMenu (the pendings branch).
let _pendingLearnMoveReturn = false;
// One-shot guard: ShowSelectMovePokemonSummaryScreen is ASYNC (the decomp is
// synchronous) → the transient CB2 is called again each frame until the handoff.
let _showForgetSummaryPending = false;
/** Mon targeted by CB2_ShowPokemonSummaryScreen (= `gPlayerParty[
 *  gPartyMenu.slotId]`) + one-shot guard: the decomp `ShowPokemonSummaryScreen`
 *  is synchronous, our `OpenSummaryScreen` is async (_loadAssets) so this CB2
 *  is called again each frame until SetMainCallback2(CB2_InitSummaryScreen). */
let _summaryTargetMon: Pokemon | null = null;
let _showSummaryPending = false;
/** 1:1 decomp `CB2_ReturnToPartyMenuFromSummaryScreen` (party_menu.c:2790):
 *  re-init with `Task_TryCreateSelectionWindow` + `PARTY_MSG_DO_WHAT_WITH_MON`
 *  = the selection window (SUMMARY/ITEM/CANCEL) reopens on the mon just viewed. */
let _reopenActionMenuAfterInit = false;
let _assets: PartyAssets | null = null;
let _assetsLoading: Promise<PartyAssets> | null = null;
let _slotWindowIds: number[] = [];
let _msgWid = -1;
let _cancelButtonWid = -1;
let _inputTaskId = -1;
let _bounceTaskId = -1;
/** Indexed by slot index (0..5). -1 = no mon in this slot. */
let _iconOamBySlot: number[] = [-1, -1, -1, -1, -1, -1];
let _iconBaseY: number[] = [0, 0, 0, 0, 0, 0];
/** 1:1 decomp `menuBox->pokeballSpriteId` per slot (= CreatePartyMonPokeballSprite). */
let _pokeballOamBySlot: number[] = [-1, -1, -1, -1, -1, -1];
let _cancelButtonOamId = -1;
/** Per-slot icon anim state, 1:1 decomp (sprite fields `animDelayCounter`,
 *  `animCmdIndex`, `animNum`) + the « callback mode » set by AnimateSelected
 *  PartyIcon: 0 = SpriteCB_UpdatePartyMonIcon (not selected, frame only,
 *  keeps the x2/y2 offset), 1 = SpriteCB_BouncePartyMonIcon (selected,
 *  y2 bounce). animNum stays 0 in the party menu (sAnim_0 duration 6): party_menu.c
 *  NEVER calls StartSpriteAnim on monSpriteId (CreateMonIcon default). */
let _iconAnimDelay: number[] = [0, 0, 0, 0, 0, 0];
let _iconAnimCmdIdx: number[] = [0, 0, 0, 0, 0, 0];
let _iconAnimNum: number[] = [0, 0, 0, 0, 0, 0];
let _iconMode: number[] = [0, 0, 0, 0, 0, 0];
/** 1:1 decomp `gPartyMenu.slotId` (= currently highlighted slot).
 *  Values: 0..5 (mons), 6 = Confirm (unused single layout), 7 = Cancel button. */
let _slotId = 0;
let _lastSelectedSlot = 0;

/** 1:1 decomp `gPartyMenu.action` (party_menu.h) — subset used here.
 *  PARTY_ACTION_CHOOSE_MON = default ; PARTY_ACTION_SWITCH = we choose the
 *  2nd mon for the swap (SWITCH option) ; SWITCHING = slide anim in
 *  progress (step 2). */
// 1:1 decomp constants/party_menu.h:67-77 — imported from decomp-data at the top
// (= PARTY_ACTION_CHOOSE_MON/USE_ITEM/SWITCH/SWITCHING + rest of the enum).
let _partyAction: number = PARTY_ACTION_CHOOSE_MON;
/** 1:1 decomp `gPartyMenu.menuType` (party_menu.h) — subset used:
 *  FIELD (default) and DAYCARE (daycare deposit, InitPartyMenu type 6). PERSISTS across
 *  close/reopen (1:1: the decomp never resets it at teardown — the
 *  daycare summary round-trip reads it back) ; set by each entry point. */
let _menuType: number = PARTY_MENU_TYPE_FIELD;
/** 1:1 decomp `gPartyMenu.slotId` PERSISTED after close: the decomp does not reset
 *  gPartyMenu at teardown, and the daycare specials (GetSelectedMonNicknameAndSpecies,
 *  StoreSelectedPokemonInDaycare) read GetCursorSelectionMonId AFTER the menu closes.
 *  Our _freePartyMenu resets _slotId=0 (adaptation) → captured here. */
let _cursorSelectionMonId = 0;
// (BATCH 7: _battleSwitchActiveSlot/_battleSwitchAllowCancel REMOVED — the block
// « mon already active » and the refusal to cancel = TrySwitchInPokemon/HandleChooseMonCancel
// 1:1, plus guards at selection.)
/** FIELD id of the active mon (gBattlerPartyIndexes[battler], debug trace) + flag
 *  « battle order set » (closeBattleOrder at ClosePartyScreen). */
let _battleSwitchActivePartyId = -1;
let _battleOrderApplied = false;
/** 1:1 decomp `gPartyMenu.slotId2` (= 1st mon remembered for the swap). */
let _slotId2 = 0;
let _graphicsReady = false;
let _graphicsLoading = false;
let _windowsReady = false;
let _windowsLoading = false;

async function _loadAssets(): Promise<PartyAssets> {
  if (_assets) return _assets;
  if (_assetsLoading) return _assetsLoading;
  _assetsLoading = (async () => {
    // 1:1 decomp `LoadCompressedPalette(gPartyMenuBg_Pal, BG_PLTT_ID(0),
    // 11 * PLTT_SIZE_4BPP)` (party_menu.c:749): load 11 sub-palettes (= 176
    // entries). The bg.gbapal extracted by extract-all-tile-bins.mjs contains
    // the 11 sub-palettes (= 352 bytes). loadIndexedPngStrict returns only
    // the PNG PLTE chunk (= 16 entries, first sub-pal only) → palette 1+
    // stay empty → bg.bin entries paletteNum=1..10 render BLACK.
    const fetchU8 = async (url: string): Promise<Uint8Array> => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`fetch failed ${url} → ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    };
    const [bgTilesRaw, bgTilemapBin, bgPalFull, slotMain, slotWide, slotWideEmpty, slotMainNoHp, slotWideNoHp] = await Promise.all([
      loadTileBin('/decomp/em/party_menu/bg.png', 4),
      loadTilemapBin('/decomp/em/party_menu/bg.bin'),
      // 1:1 FR decomp `gPartyMenuBg_Pal` = bg.pal JASC text 176 entries
      // (= 11 sub-palettes). The PNG PLTE chunk only contains 16 entries
      // (= sub-pal 0 only) — see the loadIndexedPngStrict doc for the pattern.
      loadGbaPal('/decomp/em/party_menu/bg.pal'),
      // 1:1 decomp `sSlotTilemap_Main/_Wide/_WideEmpty` (party_menu.h:565-569).
      // Stride encoded in `BlitBitmapToPartyWindow_LeftColumn` (= width arg).
      fetchU8('/decomp/em/party_menu/slot_main.bin'),
      fetchU8('/decomp/em/party_menu/slot_wide.bin'),
      fetchU8('/decomp/em/party_menu/slot_wide_empty.bin'),
      fetchU8('/decomp/em/party_menu/slot_main_no_hp.bin'),
      fetchU8('/decomp/em/party_menu/slot_wide_no_hp.bin'),
    ]);
    _assets = {
      bgTiles: bgTilesRaw,
      bgTilemap: bgTilemapBin,
      bgPalette: bgPalFull,  // 176 entries = palettes 0..10
      slotMainTilemap: slotMain,
      slotWideTilemap: slotWide,
      slotWideEmptyTilemap: slotWideEmpty,
      slotMainNoHpTilemap: slotMainNoHp,
      slotWideNoHpTilemap: slotWideNoHp,
    };
    return _assets;
  })();
  return _assetsLoading;
}

/** 1:1 decomp `InitBgs` party_menu.c:715. */
function _initPartyBgs(rt: ReturnType<typeof getRuntime>): void {
  if (!rt) return;
  // 1:1 decomp `ResetVramOamAndBgCntRegs()` (menu_helpers.c:94) — SHARED fn.
  ResetVramOamAndBgCntRegs();
  // 1:1 decomp BG templates (= party_menu.h:1).
  const bg0c = rt.gba.bg(0).config;
  bg0c.charBaseIndex = PARTY_TILES_CHAR_BASE; bg0c.mapBaseIndex = PARTY_WIN_MAP_BASE;
  bg0c.screenSize = 0; bg0c.paletteMode = 0; bg0c.priority = 1; bg0c.visible = true;
  bg0c.hofs = 0; bg0c.vofs = 0;
  const bg1c = rt.gba.bg(1).config;
  bg1c.charBaseIndex = PARTY_TILES_CHAR_BASE; bg1c.mapBaseIndex = PARTY_BG_MAP_BASE;
  bg1c.screenSize = 0; bg1c.paletteMode = 0; bg1c.priority = 2; bg1c.visible = true;
  bg1c.hofs = 0; bg1c.vofs = 0;
  const bg2c = rt.gba.bg(2).config;
  bg2c.charBaseIndex = PARTY_TILES_CHAR_BASE; bg2c.mapBaseIndex = PARTY_OVERLAY_MAP_BASE;
  bg2c.screenSize = 0; bg2c.paletteMode = 0; bg2c.priority = 0; bg2c.visible = true;
  bg2c.hofs = 0; bg2c.vofs = 0;
  rt.gba.bg(3).config.visible = false;
  // 1:1 decomp `ResetAllBgsCoordinates()` (menu_helpers.c:106) — SHARED fn.
  ResetAllBgsCoordinates();
  rt.SetGpuReg(0x00, 0x1000 | 0x40 | 0x100 | 0x200 | 0x400);
  rt.SetGpuReg(0x50, 0);
  ShowBg(0); ShowBg(1); ShowBg(2); HideBg(3);
}

function _loadPartyGraphicsCb2(rt: ReturnType<typeof getRuntime>): boolean {
  if (!rt) return false;
  if (_graphicsReady) return true;
  if (_graphicsLoading) return false;
  _graphicsLoading = true;
  void _loadAssets().then((assets) => {
    const r = getRuntime();
    if (!r) { _graphicsLoading = false; return; }
    // Load tiles at charBase=0.
    const charOff = PARTY_TILES_CHAR_BASE * 0x4000;
    r.gba.vram.set(assets.bgTiles, charOff);
    // 1:1 decomp `LZDecompressWram(gPartyMenuBg_Tilemap, sPartyBgTilemapBuffer)` +
    // `SetBgTilemapBuffer(1, ...)` (party_menu.c:719,744): bg.bin goes to BG1
    // mapBase=30, NOT BG2 mapBase=28. BG2 stays empty (= lets BG0+BG1 show through).
    const bgMapOff = PARTY_BG_MAP_BASE * 0x800;
    const bgBytes = new Uint8Array(
      assets.bgTilemap.buffer, assets.bgTilemap.byteOffset, assets.bgTilemap.byteLength,
    );
    r.gba.vram.set(bgBytes, bgMapOff);
    // 1:1 decomp `LoadCompressedPalette(gPartyMenuBg_Pal, BG_PLTT_ID(0),
    // 11 * PLTT_SIZE_4BPP)` (party_menu.c:749) — load 11 sub-palettes (= 176 entries).
    LoadPalette(assets.bgPalette, 0, assets.bgPalette.length * 2);
    // 1:1 decomp `PartyPaletteBufferCopy(palNum)` (party_menu.c:779): COPIES
    // palette 3 (= the "base" sub-pal of slot 0 big) to palettes 4..8 (=
    // the wide slots 1-5). WITHOUT this step, palettes 4-8 use the sub-pals
    // 4-8 of bg.pal (= different/pink colors) instead of the same
    // base sub-pal as slot 0. Called for palNum=4..8 sequentially.
    for (let palNum = 4; palNum <= 8; palNum++) {
      const src = new Uint16Array(16);
      for (let k = 0; k < 16; k++) src[k] = assets.bgPalette[3 * 16 + k];
      LoadPalette(src, palNum * 16, 32);
    }
    _graphicsReady = true;
    _graphicsLoading = false;
  }).catch((e) => {
    // BLOQ-1 fail-open: _loadAssets caches a REJECTED promise (_assetsLoading
    // never cleared) → without that, case 8 retries the same rejected promise every frame,
    // _graphicsReady never true = party menu frozen forever. We mark ready (menu
    // degraded, no BG gfx but navigable) instead of freezing. Rule 3: this SCREAMS.
    console.error('[party-screen] graphics load failed — party menu degraded WITHOUT freeze', e);
    _graphicsReady = true;
    _graphicsLoading = false;
  });
  return false;
}

async function _loadPartyWindowsCb2(rt: ReturnType<typeof getRuntime>): Promise<void> {
  if (!rt) return;
  // InitWindows for 6 slots + cancel button (= persistent). The _msgWid is
  // created dynamically by `_drawMsg` (= 1:1 decomp DisplayPartyMenuStdMessage
  // which removes+adds the window at each stringId change).
  const ids = InitWindows([...SLOT_WINDOW_TEMPLATES, CANCEL_BUTTON_WINDOW_TEMPLATE]);
  _slotWindowIds = ids.slice(0, 6);
  _msgWid = -1;  // = WINDOW_NONE, created by _drawMsg
  _cancelButtonWid = ids[6];
  // 1:1 decomp `InitPartyMenuWindows` (party_menu.c:2094-2098):
  //   LoadUserWindowBorderGfx(0, 0x4F, BG_PLTT_ID(13));
  //   LoadPalette(GetOverworldTextboxPalettePtr(), BG_PLTT_ID(14), PLTT_SIZE_4BPP);
  //   LoadPalette(gStandardMenuPalette, BG_PLTT_ID(15), PLTT_SIZE_4BPP);
  // 1:1 decomp `LoadUserWindowBorderGfx(0, 0x4F, BG_PLTT_ID(13))` (:2096):
  // loads the window frame CHOSEN BY THE PLAYER in the OPTIONS menu
  // (gameState.options.windowFrameType = gSaveBlock2->optionsWindowFrameType),
  // NOT a hardcoded frame. The old code force-loaded `1.png` (fixed style)
  // → on entering the party menu, the message frame went back to the default style
  // instead of the user's style (bug A/B: fixed by opening/closing a
  // profile, because _openActionMenu calls the real LoadUserWindowBorderGfx).
  // preloadTextWindowFrames first (idempotent): in ?debug the preload
  // BirchRuntimeScene is skipped → assetCache empty otherwise (= pal 13 black).
  // Exactly the same call as _openActionMenu (which does work).
  await preloadTextWindowFrames();
  LoadUserWindowBorderGfx(0, STD_FRAME_TILE, STD_FRAME_PAL * 16);  // 1:1 BG_PLTT_ID(13)
  const stdMenuPal = await loadGbaPal('/decomp/em/interface/std_menu.pal');
  LoadPalette(stdMenuPal, 15 * 16, 32);
  // 1:1 decomp BG_PLTT_ID(14) = overworld textbox palette (= action menu BG).
  // Without it, palette 14 = black → action window BG black instead of grey/white.
  // For MVP: use std_menu palette (= same as pal 15 = white/grey). The decomp
  // uses GetOverworldTextboxPalettePtr(), which depends on the user's frame style.
  LoadPalette(stdMenuPal, 14 * 16, 32);
  // Initial fill transparent + put tilemap.
  for (const wid of _slotWindowIds) {
    FillWindowPixelBuffer(wid, 0x00);
    PutWindowTilemap(wid);
  }
  // _msgWid created dynamically by _drawMsg (= different template depending on msg).
}

/** 1:1 decomp `BlitBitmapToPartyWindow` (party_menu.c:2150).
 *  Stamps a u8 tilemap (each entry = tile index into bg.png char data) into
 *  the window pixel buffer via a lookup of raw 4bpp tiles from `assets.bgTiles`.
 *  The decomp pattern:
 *    pixels = AllocZeroed(height * width * 32);
 *    for (i, j) : CpuCopy16(GetPartyMenuBgTile(b[x+j + (y+i)*stride]), &pixels[(i*width + j)*32], 32)
 *    BlitBitmapToWindow(wid, pixels, x*8, y*8, width*8, height*8)
 */
function BlitBitmapToPartyWindow(
  windowId: number,
  tilemap: Uint8Array, stride: number,
  rx: number, ry: number, rw: number, rh: number,
): void {
  if (!_assets) return;
  const pixels = new Uint8Array(rw * rh * 32);
  for (let i = 0; i < rh; i++) {
    for (let j = 0; j < rw; j++) {
      const tileIdx = tilemap[(rx + j) + (ry + i) * stride];
      const srcOff = tileIdx * 32;
      pixels.set(_assets.bgTiles.subarray(srcOff, srcOff + 32), (i * rw + j) * 32);
    }
  }
  BlitBitmapToWindow(windowId, pixels, rx * 8, ry * 8, rw * 8, rh * 8, rw * 8);
}

/** 1:1 decomp `BlitBitmapToPartyWindow_LeftColumn` (party_menu.c:2167):
 *  blitFunc of the slot 0 box (left column). width/height=0 → default 10×7.
 *  hideHP → sSlotTilemap_MainNoHP variant (= egg box without the HP area). */
function BlitBitmapToPartyWindow_LeftColumn(windowId: number, x: number, y: number, width: number, height: number, hideHP: boolean): void {
  if (!_assets) return;
  if (width === 0 && height === 0) { width = 10; height = 7; }
  if (hideHP === false)
    BlitBitmapToPartyWindow(windowId, _assets.slotMainTilemap, 10, x, y, width, height);
  else
    BlitBitmapToPartyWindow(windowId, _assets.slotMainNoHpTilemap, 10, x, y, width, height);
}

/** 1:1 decomp `BlitBitmapToPartyWindow_RightColumn` (party_menu.c:2180):
 *  blitFunc of the slots 1-5 boxes (right column). width/height=0 → default 18×3. */
function BlitBitmapToPartyWindow_RightColumn(windowId: number, x: number, y: number, width: number, height: number, hideHP: boolean): void {
  if (!_assets) return;
  if (width === 0 && height === 0) { width = 18; height = 3; }
  if (hideHP === false)
    BlitBitmapToPartyWindow(windowId, _assets.slotWideTilemap, 18, x, y, width, height);
  else
    BlitBitmapToPartyWindow(windowId, _assets.slotWideNoHpTilemap, 18, x, y, width, height);
}

/** 1:1 decomp `DrawEmptySlot` (party_menu.c:2193):
 *  BlitBitmapToPartyWindow(windowId, sSlotTilemap_WideEmpty, 18, 0, 0, 18, 3). */
function DrawEmptySlot(windowId: number): void {
  if (!_assets) return;
  BlitBitmapToPartyWindow(windowId, _assets.slotWideEmptyTilemap, 18, 0, 0, 18, 3);
}

/** Port DEVIATION: in the decomp the blitFunc (LeftColumn slot 0 / RightColumn slots
 *  1-5) is called INSIDE DisplayPartyPokemonData (:876/881) and DrawEmptySlot
 *  in RenderPartyMenuBox (:841). The port factors these calls out here (the pair
 *  `_drawSlotFrame + _drawSlot` = DisplayPartyPokemonData). This dispatcher
 *  selects the blitFunc / DrawEmptySlot by slot + state (occupied/egg/empty),
 *  exactly as `infoRects->blitFunc(.,hideHP)` + the species==NONE check. */
function _drawSlotFrame(slotIdx: number): void {
  if (!_assets) return;
  const wid = _slotWindowIds[slotIdx];
  if (wid === undefined) return;
  const mon = _slotMon(slotIdx);
  // 1:1 decomp DisplayPartyPokemonData (:876): an EGG blits the variant
  // NoHP (hideHP=TRUE) = box WITHOUT the "HP" label/bar.
  const isEgg = !!mon?.isEgg;
  if (slotIdx === 0) {
    // Slot 0 = blitFunc LeftColumn (1:1 sPartyMenuBoxes[0].infoRects = LEFT_COLUMN).
    BlitBitmapToPartyWindow_LeftColumn(wid, 0, 0, 0, 0, isEgg);
  } else if (!mon) {
    // Empty slot 1-5: 1:1 RenderPartyMenuBox species==NONE → DrawEmptySlot (:841).
    DrawEmptySlot(wid);
  } else {
    // Slots 1-5 occupied: blitFunc RightColumn (hideHP=isEgg).
    BlitBitmapToPartyWindow_RightColumn(wid, 0, 0, 0, 0, isEgg);
  }
}

/** 1:1 decomp `DisplayPartyPokemonHP(hp, …)` (party_menu.c:2367):
 *    strOut = ConvertIntToDecimalStringN(gStringVar1, hp, STR_CONV_MODE_RIGHT_ALIGN, 3);
 *    strOut[0] = CHAR_SLASH; strOut[1] = EOS;  →  renders "{hp}/".
 *  The LEFT padding of RIGHT_ALIGN is CHAR_SPACER (0x77, FONT_SMALL width 5px
 *  = width of one digit, gFontSmallLatinGlyphWidths fonts.c:48) → the number is
 *  rendered monospaced 5px, so the final "/" ALWAYS falls at x = HPx + 15 (= x of the
 *  "/" of MaxHP) whatever the number of digits → the 2 "/" coincide → ONLY 1 slash
 *  visible, 1:1 ROM. ConvertIntToDecimalStringN writes the charmap bytes DIRECTLY
 *  into gStringVar1 (home (file) 1:1 string_util.ts, plus the JS-string bridge).
 *  TEXT_SKIP_DRAW = instant synchronous rendering (text.ts:955) → reusing
 *  gStringVar1 between HP and MaxHP is safe (no deferred aliasing). */
function DisplayPartyPokemonHP(wid: number, x: number, y: number, hp: number): void {
  const strOut = ConvertIntToDecimalStringN(gStringVar1, hp, STR_CONV_MODE_RIGHT_ALIGN, 3);
  strOut[0] = CHAR_SLASH;
  strOut[1] = EOS;
  AddTextPrinterParameterized3(wid, FONT_SMALL, x, y, COLOR_HP, TEXT_SKIP_DRAW, gStringVar1);
}

/** 1:1 decomp `DisplayPartyPokemonMaxHP(maxhp, …)` (party_menu.c:2388):
 *    ConvertIntToDecimalStringN(gStringVar2, maxhp, RIGHT_ALIGN, 3);
 *    StringCopy(gStringVar1, gText_Slash); StringAppend(gStringVar1, gStringVar2);  →  "/{maxhp}".
 *  `gText_Slash` ("/") not yet ported → we write CHAR_SLASH, then ConvertInt into
 *  gStringVar1.subarray(1): byte-for-byte identical to "/{maxhp}". */
function DisplayPartyPokemonMaxHP(wid: number, x: number, y: number, maxhp: number): void {
  gStringVar1[0] = CHAR_SLASH;
  ConvertIntToDecimalStringN(gStringVar1.subarray(1), maxhp, STR_CONV_MODE_RIGHT_ALIGN, 3);
  AddTextPrinterParameterized3(wid, FONT_SMALL, x, y, COLOR_HP, TEXT_SKIP_DRAW, gStringVar1);
}

/** 1:1 decomp `DisplayPartyPokemonNickname` (party_menu.c:2287): renders the nickname
 *  (GetMonNickname → an egg gives gText_EggNickname "EGG") at the coords
 *  sPartyBoxInfoRects[col].dimensions[0,1]. Port DEVIATION: coords hardcoded per
 *  column (slot 0 = LEFT_COLUMN (24,11) / slots 1-5 = RIGHT_COLUMN (22,3)) instead
 *  of the infoRects table ; the `c` parameter (blitFunc-erase when c==1)
 *  is not ported (the port's callers all pass c=0). */
function DisplayPartyPokemonNickname(mon: Pokemon, slotIdx: number): void {
  const wid = _slotWindowIds[slotIdx];
  if (wid === undefined) return;
  // 1:1 GetMonNickname: an egg → gText_EggNickname ("EGG", strings.c:21).
  const nickname = mon.isEgg ? getString('gText_EggNickname') : mon.nickname;
  const [x, y] = slotIdx === 0 ? [24, 11] : [22, 3];
  AddTextPrinterParameterized3(wid, FONT_SMALL, x, y, COLOR_TEXT, TEXT_SKIP_DRAW, nickname);
}

/** 1:1 decomp `DisplayPartyPokemonLevel` (party_menu.c:2315): "{LV}{level}"
 *  (gText_LevelSymbol + level) at coords dimensions[4,5]. Port DEVIATION: hardcoded
 *  coords (slot 0 (32,20) / slots 1-5 (30,12)), literal `{LV}` symbol
 *  (pokeemerald strings.c:208 `gText_LevelSymbol` = "{LV}"). */
function DisplayPartyPokemonLevel(mon: Pokemon, slotIdx: number): void {
  const wid = _slotWindowIds[slotIdx];
  if (wid === undefined) return;
  const [x, y] = slotIdx === 0 ? [32, 20] : [30, 12];
  AddTextPrinterParameterized3(wid, FONT_SMALL, x, y, COLOR_TEXT, TEXT_SKIP_DRAW, `{LV}${mon.level}`);
}

/** 1:1 decomp `DisplayPartyPokemonLevelCheck` (party_menu.c:2300): the LEVEL
 *  is drawn ONLY if ailment ∈ {AILMENT_NONE(0), AILMENT_PKRS(6)}. Any other
 *  status (PSN/PAR/SLP/FRZ/BRN) or K.O. (HP=0=FNT) → no level, leaving the
 *  room for the 32×8 status icon. (c=0 in the port → no blitFunc-erase.) */
function DisplayPartyPokemonLevelCheck(mon: Pokemon, slotIdx: number): void {
  const ailment = _ailmentFromStatus(mon);
  if (ailment === 0 || ailment === 6) DisplayPartyPokemonLevel(mon, slotIdx);
}

/** 1:1 decomp `DisplayPartyPokemonGender` (party_menu.c:2333): loads the 2
 *  genderMale/Female colors at positions TEXT_DYNAMIC_COLOR_2/3 (0xB/0xC) of
 *  the slot's sub-pal, then renders the "♂"/"♀" symbol (COLOR_GENDER=[0,0xB,0xC])
 *  at coords dimensions[8,9]. Port DEVIATION: coords hardcoded (slot 0 (64,20) /
 *  slots 1-5 (62,12)) ; the Nidoran-M/F check whose nickname == species name
 *  (party_menu.c:2339, which removes the symbol) is NOT ported → gender always
 *  shown. Loading palette 0xB/0xC is disjoint from COLOR_TEXT/HP=[0,3,2]
 *  (nickname/level/HP) → the load↔render order of the other fields does not matter. */
function DisplayPartyPokemonGender(mon: Pokemon, slotIdx: number): void {
  const wid = _slotWindowIds[slotIdx];
  if (wid === undefined) return;
  const g = GetGenderFromSpeciesAndPersonality(mon.species, mon.personality);
  const gSym: 'M' | 'F' | null = g === MON_MALE ? 'M' : g === MON_FEMALE ? 'F' : null;
  if (!gSym) return;  // MON_GENDERLESS → no case in the decomp switch
  const slotPalNum = SLOT_WINDOW_TEMPLATES[slotIdx]?.paletteNum ?? 3;
  _loadGenderColors(slotPalNum, gSym === 'M');
  const [x, y] = slotIdx === 0 ? [64, 20] : [62, 12];
  AddTextPrinterParameterized3(wid, FONT_SMALL, x, y, COLOR_GENDER, TEXT_SKIP_DRAW, gSym === 'M' ? '♂' : '♀');
}

/** Port DEVIATION: the decomp does NOT have this sub-helper — the DisplayPartyPokemon* are
 *  called inline in DisplayPartyPokemonData (:872). The port factors them out here
 *  (the « data » half of DisplayPartyPokemonData, shared with _drawSlotFrame
 *  via the pair `_drawSlotFrame + _drawSlot` = DisplayPartyPokemonData). Also adds
 *  the status/held-item sprite refresh for the slot (SetPartyMonAilmentGfx +
 *  UpdatePartyMonHeldItemSprite) and the species==NONE check of RenderPartyMenuBox
 *  (:839) via `!mon`. The order of the DisplayPartyPokemon* = 1:1 DisplayPartyPokemonData
 *  else-branch (:881-887): Nickname, LevelCheck, Gender, HP, MaxHP, HPBar. */
function _drawSlot(slotIdx: number): void {
  if (_slotWindowIds[slotIdx] === undefined) return;
  const wid = _slotWindowIds[slotIdx];
  const mon = _slotMon(slotIdx);
  // Refresh status icon + held item of the slot (slot-pinned sprites).
  _updatePartyMonAilmentGfx(slotIdx);
  _updatePartyMonHeldItem(slotIdx);
  if (!mon) {
    // 1:1 RenderPartyMenuBox species==NONE (:839): empty slot, no text.
    CopyWindowToVram(wid, 3);
    return;
  }
  // 1:1 decomp DisplayPartyPokemonData (:872): an EGG shows ONLY the nickname
  // (blitFunc(.,TRUE) has blanked the level/gender/HP areas).
  if (mon.isEgg) {
    DisplayPartyPokemonNickname(mon, slotIdx);
    CopyWindowToVram(wid, 3);
    return;
  }
  DisplayPartyPokemonNickname(mon, slotIdx);
  DisplayPartyPokemonLevelCheck(mon, slotIdx);
  DisplayPartyPokemonGender(mon, slotIdx);
  if (slotIdx === 0) {
    // sPartyBoxInfoRects[PARTY_BOX_LEFT_COLUMN]: HP (38,37), MaxHP (53,37).
    DisplayPartyPokemonHP(wid, 38, 37, mon.hp);
    DisplayPartyPokemonMaxHP(wid, 53, 37, mon.maxHP);
  } else {
    // sPartyBoxInfoRects[PARTY_BOX_RIGHT_COLUMN]: HP (102,12), MaxHP (117,12).
    DisplayPartyPokemonHP(wid, 102, 12, mon.hp);
    DisplayPartyPokemonMaxHP(wid, 117, 12, mon.maxHP);
  }
  DisplayPartyPokemonHPBar(slotIdx, mon);
  CopyWindowToVram(wid, 3);
}

function _drawAllSlots(): void {
  // 1:1 decomp order: blit frame first, then text overlay (= AddTextPrinter
  // writes into the same window pixel buffer, on top of the frame).
  for (let i = 0; i < 6; i++) {
    _drawSlotFrame(i);
    _drawSlot(i);
  }
}

/** 1:1 decomp `GetHPBarLevel(hp, maxhp)` (battle_interface.c:2527).
 *  Returns 'GREEN' / 'YELLOW' / 'RED' / 'EMPTY' / 'FULL' depending on the fraction. */
function _getHpBarLevel(hp: number, maxhp: number): 'FULL' | 'GREEN' | 'YELLOW' | 'RED' | 'EMPTY' {
  if (hp === maxhp) return 'FULL';
  const fraction = hp / maxhp;
  if (fraction > 0.5) return 'GREEN';
  if (fraction > 0.2) return 'YELLOW';
  if (fraction > 0) return 'RED';
  return 'EMPTY';
}

/** 1:1 decomp `DisplayPartyPokemonHPBar` (party_menu.c:2402):
 *  - Load palette colors at positions [9, 10] with sHPBar(Green/Yellow/Red)PalIds
 *  - FillWindowPixelRect with palette idx 9 (top row 1px) + 10 (bottom 2 rows)
 *  - For the empty part, fill with idx 0x0D and 0x02 (= alternating
 *    fill pattern of the decomp). */
function DisplayPartyPokemonHPBar(slotIdx: number, mon: Pokemon): void {
  if (!_assets) return;
  const wid = _slotWindowIds[slotIdx];
  if (wid === undefined) return;
  const slotPalNum = SLOT_WINDOW_TEMPLATES[slotIdx]?.paletteNum;
  if (slotPalNum === undefined) return;

  // Load HP bar palette colors by level.
  const level = _getHpBarLevel(mon.hp, mon.maxHP);
  const palIds =
    (level === 'FULL' || level === 'GREEN') ? sHPBarGreenPalIds
    : level === 'YELLOW' ? sHPBarYellowPalIds
    : sHPBarRedPalIds;
  for (let i = 0; i < 2; i++) {
    const src = new Uint16Array(1);
    src[0] = _assets.bgPalette[palIds[i]];
    LoadPalette(src, slotPalNum * 16 + sHPBarPalOffsets[i], 2);
  }

  // HP bar position: (x, y, w) depending on slot layout.
  const [x, y, w] = slotIdx === 0 ? HP_BAR_RECT_LEFT : HP_BAR_RECT_RIGHT;
  // 1:1 decomp GetScaledHPFraction: ratio * width rounded.
  const hpFraction = Math.floor((mon.hp / mon.maxHP) * w);

  // 1:1 decomp FillWindowPixelRect (party_menu.c:2402):
  //   row 1 (top, 1 px) = sHPBarPalOffsets[1] (= idx 10 = DARK color)
  //   row 2-3 (bottom, 2 px) = sHPBarPalOffsets[0] (= idx 9 = LIGHT color)
  // The visual inversion (DARK top / LIGHT bottom) gives the shading effect of the
  // ROM. DO NOT swap these two args — that is what makes the bar 1:1 decomp.
  FillWindowPixelRect(wid, sHPBarPalOffsets[1], x, y,     hpFraction, 1);
  FillWindowPixelRect(wid, sHPBarPalOffsets[0], x, y + 1, hpFraction, 2);
  // Empty part alternating fill 0x0D (top, dark) + 0x02 (bottom, light).
  if (hpFraction !== w) {
    FillWindowPixelRect(wid, 0x0D, x + hpFraction, y,     w - hpFraction, 1);
    FillWindowPixelRect(wid, 0x02, x + hpFraction, y + 1, w - hpFraction, 2);
  }
}

/** 1:1 decomp swap gender colors at positions TEXT_DYNAMIC_COLOR_2 (=0xB)
 *  and TEXT_DYNAMIC_COLOR_3 (=0xC) in the slot's sub-pal. Before rendering
 *  the ♂/♀ symbol, the decomp writes `bgPalette[sGenderMale/FemalePalIds[i]]`
 *  to these positions, then renders with color triple [0, 0xB, 0xC]. */
function _loadGenderColors(slotPalNum: number, isMale: boolean): void {
  if (!_assets) return;
  const ids = isMale ? sGenderMalePalIds : sGenderFemalePalIds;
  for (let i = 0; i < 2; i++) {
    const src = new Uint16Array(1);
    src[0] = _assets.bgPalette[ids[i]];
    // Position in the sub-pal = 0xB + i (= TEXT_DYNAMIC_COLOR_2 + offset).
    LoadPalette(src, slotPalNum * 16 + 0xB + i, 2);
  }
}

/** 1:1 decomp `LOAD_PARTY_BOX_PAL` macro (party_menu.c:2198):
 *  For each (palId, palOffset) in the 3-element arrays, copies 1 RGB15 color
 *  from `bgPalette[palId]` (= snapshot of the 11 sub-pals via PartyMenuInternal->palBuffer)
 *  to the window slot's sub-pal at position `palOffset + BG_PLTT_ID(slot_pal_num)`. */
function _loadPartyBoxPalSet(slotPalNum: number, palIds: readonly number[], palOffsets: readonly number[]): void {
  if (!_assets) return;
  for (let i = 0; i < 3; i++) {
    const src = new Uint16Array(1);
    src[0] = _assets.bgPalette[palIds[i]];
    LoadPalette(src, slotPalNum * 16 + palOffsets[i], 2);
  }
}

/** 1:1 decomp `LoadPartyBoxPalette` (party_menu.c:2205):
 *  Selects the palette set by palFlags + applies 6 color swaps (2 sets of 3). */
function _loadPartyBoxPalette(slotIdx: number, palFlags: number): void {
  // Slot palette num = paletteNum of the window template (= 3 for slot 0, 4-8 for slots 1-5).
  const slotPalNum = SLOT_WINDOW_TEMPLATES[slotIdx]?.paletteNum;
  if (slotPalNum === undefined) return;
  if (palFlags & PARTY_PAL_NO_MON) {
    _loadPartyBoxPalSet(slotPalNum, sPartyBoxNoMonPalIds, sPartyBoxNoMonPalOffsets);
    return;
  }
  if (palFlags & PARTY_PAL_TO_SOFTBOIL) {
    _loadPartyBoxPalSet(slotPalNum, sPartyBoxSelectedForActionPalIds1, sPartyBoxPalOffsets1);
    if (palFlags & PARTY_PAL_SELECTED)
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionPalIds2, sPartyBoxPalOffsets2);
    else
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxSelectedForActionPalIds2, sPartyBoxPalOffsets2);
    return;
  }
  if (palFlags & PARTY_PAL_SWITCHING) {
    _loadPartyBoxPalSet(slotPalNum, sPartyBoxSelectedForActionPalIds1, sPartyBoxPalOffsets1);
    _loadPartyBoxPalSet(slotPalNum, sPartyBoxSelectedForActionPalIds2, sPartyBoxPalOffsets2);
    return;
  }
  if (palFlags & PARTY_PAL_TO_SWITCH) {
    _loadPartyBoxPalSet(slotPalNum, sPartyBoxSelectedForActionPalIds1, sPartyBoxPalOffsets1);
    if (palFlags & PARTY_PAL_SELECTED)
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionPalIds2, sPartyBoxPalOffsets2);
    else
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxSelectedForActionPalIds2, sPartyBoxPalOffsets2);
    return;
  }
  if (palFlags & PARTY_PAL_FAINTED) {
    if (palFlags & PARTY_PAL_SELECTED) {
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionFaintedPalIds, sPartyBoxPalOffsets1);
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionPalIds2, sPartyBoxPalOffsets2);
    } else {
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxFaintedPalIds1, sPartyBoxPalOffsets1);
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxFaintedPalIds2, sPartyBoxPalOffsets2);
    }
    return;
  }
  if (palFlags & PARTY_PAL_MULTI_ALT) {
    if (palFlags & PARTY_PAL_SELECTED) {
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionMultiPalIds, sPartyBoxPalOffsets1);
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionPalIds2, sPartyBoxPalOffsets2);
    } else {
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxMultiPalIds1, sPartyBoxPalOffsets1);
      _loadPartyBoxPalSet(slotPalNum, sPartyBoxMultiPalIds2, sPartyBoxPalOffsets2);
    }
    return;
  }
  if (palFlags & PARTY_PAL_SELECTED) {
    _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionPalIds1, sPartyBoxPalOffsets1);
    _loadPartyBoxPalSet(slotPalNum, sPartyBoxCurrSelectionPalIds2, sPartyBoxPalOffsets2);
    return;
  }
  // Default (= non-selected mon slot).
  _loadPartyBoxPalSet(slotPalNum, sPartyBoxEmptySlotPalIds1, sPartyBoxPalOffsets1);
  _loadPartyBoxPalSet(slotPalNum, sPartyBoxEmptySlotPalIds2, sPartyBoxPalOffsets2);
}

/** 1:1 decomp `GetPartyBoxPaletteFlags` (party_menu.c:1165).
 *  For our MVP single-layout without switching/softboil, just SELECTED + FAINTED. */
function _getPartyBoxPaletteFlags(slotIdx: number, animNum: number): number {
  let palFlags = 0;
  if (animNum === 1) palFlags |= PARTY_PAL_SELECTED;
  const mon = _slotMon(slotIdx);
  if (mon && mon.hp === 0) palFlags |= PARTY_PAL_FAINTED;
  return palFlags;
}

/** 1:1 decomp `AnimatePartySlot` (party_menu.c:1120).
 *  animNum=0 = not selected (default), animNum=1 = selected (cursor here).
 *  For the mon slots, the decomp also calls:
 *    AnimateSelectedPartyIcon(monSpriteId, animNum)
 *    PartyMenuStartSpriteAnim(pokeballSpriteId, animNum) ← pokeball Closed/Open */
function AnimatePartySlot(slotIdx: number, animNum: number): void {
  const PARTY_SIZE = 6, CANCEL = PARTY_SIZE + 1;
  if (slotIdx < PARTY_SIZE) {
    const mon = _slotMon(slotIdx);
    if (mon) {
      // 1:1 decomp AnimatePartySlot (party_menu.c:1129-1131) EXACT order:
      //   LoadPartyBoxPalette(...) ; AnimateSelectedPartyIcon(monSpriteId,
      //   animNum) ; PartyMenuStartSpriteAnim(pokeballSpriteId, animNum).
      _loadPartyBoxPalette(slotIdx, _getPartyBoxPaletteFlags(slotIdx, animNum));
      // The MISSING ANIM (bug #1): selected/non-selected icon offset.
      _animateSelectedPartyIcon(slotIdx, animNum);
      // 1:1 decomp `PartyMenuStartSpriteAnim(pokeballSpriteId, animNum)`:
      // animNum=0 → Closed (tile 256), animNum=1 → Open (tile 272).
      const rt = getRuntime();
      const pkId = _pokeballOamBySlot[slotIdx];
      if (rt && pkId >= 0) {
        const spr = rt.gSprites[pkId];
        if (spr) {
          const oam = rt.gba.oam[spr.oamIndex];
          if (oam) {
            const POKEBALL_TILE_BASE = 256;
            oam.tileId = POKEBALL_TILE_BASE + (animNum === 1 ? 16 : 0);
          }
        }
      }
    } else {
      // 1:1 decomp `LoadPartyBoxPalette(box, PARTY_PAL_NO_MON)` (party_menu.c:842)
      // for an empty slot → palette swap sPartyBoxNoMonPalIds at positions
      // sPartyBoxNoMonPalOffsets [1, 11, 12] (= olive-green tint matching the BG).
      _loadPartyBoxPalette(slotIdx, PARTY_PAL_NO_MON);
    }
    return;
  }
  if (slotIdx === CANCEL) {
    // Cancel button OAM frame swap: animNum=0 → frame Closed, animNum=1 → frame Open.
    // 1:1 decomp PartyMenuStartSpriteAnim. Frame 0 = tile 0..15, frame 1 = tile 16..31.
    const rt = getRuntime();
    if (!rt || _cancelButtonOamId < 0) return;
    const spr = rt.gSprites[_cancelButtonOamId];
    if (!spr) return;
    const oam = rt.gba.oam[spr.oamIndex];
    if (!oam) return;
    const POKEBALL_TILE_BASE = 256;
    oam.tileId = POKEBALL_TILE_BASE + (animNum === 1 ? 16 : 0);
  }
}

/** 1:1 decomp `CreateCancelConfirmWindows(chooseHalf=false)` (party_menu.c:2101).
 *  In single layout: spawn sCancelButtonWindowTemplate + render gText_Cancel
 *  (= "CANCEL") centered FONT_SMALL + offset 3 pixels. */
function _drawCancelButtonWindow(): void {
  if (_cancelButtonWid < 0) return;
  FillWindowPixelBuffer(_cancelButtonWid, 0x00);
  const txt = getString('gText_Cancel');  // "CANCEL"
  // 1:1 decomp: mainOffset = GetStringCenterAlignXOffset(FONT_SMALL, gText_Cancel, 48) + 3
  // ⚠️ Our GetStringWidth uses FONT_NORMAL (= chars wider than FONT_SMALL).
  // For 1:1 ROM "CANCEL" FONT_SMALL ≈ 30px → mainOffset = (48-30)/2 = 9 + 3 = 12.
  // Hardcode 12 to match the pixel position of the ROM.
  const mainOffset = 12;
  // sFontColorTable[0] = [TRANSPARENT, LIGHT_GRAY, DARK_GRAY] = [0, 3, 2]
  AddTextPrinterParameterized3(
    _cancelButtonWid, FONT_SMALL, mainOffset, 1,
    [0, 3, 2] as [number, number, number],
    TEXT_SKIP_DRAW, txt,
  );
  PutWindowTilemap(_cancelButtonWid);
  CopyWindowToVram(_cancelButtonWid, 3);
}

/** 1:1 decomp `DisplayPartyMenuStdMessage` (party_menu.c:2459):
 *  Remove existing msg window, add NEW window with appropriate template
 *  by stringId. Different templates for CHOOSE_MON vs DO_WHAT_WITH_MON
 *  (= different widths so they do not overlap the action menu). */
// ─── Rare Candy: learn move + evolution (1:1 party_menu.c:5047-5133) ────────

/** 1:1 shared dispatch Task_TryLearnNewMoves (:5057) / Task_TryLearningNextMove
 *  (:5079): case 0 → PartyMenuTryEvolution ; MON_HAS_MAX_MOVES → DisplayMonNeeds
 *  ToReplaceMove ; default → DisplayMonLearnedMove. (MON_ALREADY_KNOWS_MOVE is
 *  handled by the calling phases — distinct behaviours :5066/:5088.) */
function _dispatchLearnMoveResult(learnMove: number): void {
  if (learnMove === 0 /* MOVE_NONE */) { PartyMenuTryEvolution(); return; }
  if (learnMove === 0xFFFF /* MON_HAS_MAX_MOVES */) { DisplayMonNeedsToReplaceMove(); return; }
  DisplayMonLearnedMove(learnMove);
}

/** 1:1 `DisplayMonLearnedMove(taskId, move)` (party_menu.c:5124-5133):
 *  gStringVar1=nickname, gStringVar2=gMoveNames[move], gText_PkmnLearnedMove3
 *  (« {mon} learned {move}! ») → Task_DoLearnedMoveFanfareAfterText. */
function DisplayMonLearnedMove(move: number): void {
  const mon = _party()[_slotId];
  _itemUsedMsgText = _preparePartyMsg(getString('gText_PkmnLearnedMove3') || '',
    mon?.nickname ?? '', gMoveNames[move] ?? '');
  _phase = 'levelup_learned_fanfare';
  _drawMsg();
}

/** 1:1 `DisplayMonNeedsToReplaceMove(taskId)` (party_menu.c:5113-5122) — the
 *  COMPLETE decomp message (3 pages `\p` handled natively by the printer: A
 *  advances each page with the ▼), then Task_ReplaceMoveYesNo (phase
 *  'levelup_replace_msg': the YesNo shows as soon as the printer is idle).
 *  `moveOverride` = gPartyMenu.data1 for the redisplay after a refusal to stop
 *  (.c:4941-4944) ; default = gMoveToLearn (:5116). */
function DisplayMonNeedsToReplaceMove(moveOverride?: number): void {
  const mon = _party()[_slotId];
  const move = moveOverride ?? gMoveToLearn;
  _itemUsedMsgText = _preparePartyMsg(getString('gText_PkmnNeedsToReplaceMove') || '',
    mon?.nickname ?? '', gMoveNames[move] ?? '');
  _learnMoveData1 = move;  // 1:1 :5120 gPartyMenu.data1 = gMoveToLearn
  _phase = 'levelup_replace_msg';  // = Task_ReplaceMoveYesNo (:4815)
  _drawMsg();
}

// ─── Full replace-move flow (1:1 party_menu.c:4815-4953) — debt #8 settled ──

/** 1:1 `Task_ShowSummaryScreenToForgetMove` (:4841-4848) + `CB2_ShowSummaryScreen
 *  ToForgetMove` (:4850-4853): closes the party (fade) then opens the summary in
 *  mode SELECT_MOVE. The transient CB2 is called again each frame while the
 *  summary (async) has not taken over → one-shot guard. */
function CB2_ShowSummaryScreenToForgetMove(): void {
  if (_showForgetSummaryPending) return;
  _showForgetSummaryPending = true;
  ShowSelectMovePokemonSummaryScreen(gPlayerParty, _learnMoveSlot,
    CalculatePlayerPartyCount() - 1, CB2_ReturnToPartyMenuWhileLearningMove,
    reverseDecompConstant(_learnMoveData1, 'MOVE_') ?? '');
}

/** 1:1 `CB2_ReturnToPartyMenuWhileLearningMove` (:4855-4858):
 *  InitPartyMenu(FIELD, SINGLE, CHOOSE_MON, TRUE, PARTY_MSG_NONE,
 *  Task_ReturnToPartyMenuWhileLearningMove, gPartyMenu.exitCallback).
 *  Reopen pattern _reopenPartyMenuCore ; the continuation (dispatch by
 *  GetMoveSlotToReplace) = phase 'learnmove_return', consumed after the fade. */
function CB2_ReturnToPartyMenuWhileLearningMove(): void {
  _showForgetSummaryPending = false;
  _pendingLearnMoveReturn = true;
  _slotId = _learnMoveSlot >= 0 ? _learnMoveSlot : 0;
  _menuType = PARTY_MENU_TYPE_FIELD;  // learning TM/level-up = field flow
  _partyAction = PARTY_ACTION_CHOOSE_MON;
  const returnCb = _learnMoveReturnCb;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = returnCb ?? null;   // gPartyMenu.exitCallback restored
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => { console.error('[party-screen] reopen learn-move failed', e); });
}

/** 1:1 `DisplayPartyMenuForgotMoveMessage` (:4871-4880): gText_12PoofForgotMove
 *  (« 1, 2, and… Poof! \p X forgot how to use Y. \p And…{PAUSE_UNTIL_PRESS} »)
 *  — COMPLETE text to the printer (native pauses/pages) ; at the end →
 *  Task_PartyMenuReplaceMove (phase 'forgot_move_msg'). */
function DisplayPartyMenuForgotMoveMessage(): void {
  const mon = _party()[_slotId];
  const forgotten = mon?.moves?.[GetMoveSlotToReplace()] ?? 0;
  _itemUsedMsgText = _preparePartyMsg(getString('gText_12PoofForgotMove') || '',
    mon?.nickname ?? '', gMoveNames[forgotten] ?? '');
  _phase = 'forgot_move_msg';
  _drawMsg();
}

// NB: the former helper `_taskPartyMenuReplaceMove` (body of Task_PartyMenuReplaceMove
// without the printer gate) was merged into `Task_PartyMenuReplaceMove` (BATCH 5).

/** 1:1 `Task_LearnedMove` (:4769-4787): `move[1]` = gPartyMenu.learnMoveState
 *  (field adjacent to data1 in the struct, see comment .c:4731) — if 0 =
 *  TM/HM path → AdjustFriendship(LEARN_TMHM) + RemoveBagItem(TM). Then
 *  gText_PkmnLearnedMove3 + fanfare (same phases as DisplayMonLearnedMove). */
function Task_LearnedMove(): void {
  if (_learnMoveState === 0) {
    // 1:1 :4775-4780 (TM/HM path = ItemUseCB_TMHM):
    //   AdjustFriendship(mon, FRIENDSHIP_EVENT_LEARN_TMHM);
    //   if (item < ITEM_HM01) RemoveBagItem(item, 1);   // TM consumed, HM never
    const mon = _party()[_slotId];
    const item = (gSpecialVar.ItemId as number) | 0;   // gSpecialVar_ItemId
    if (mon) AdjustFriendship(mon, FRIENDSHIP_EVENT_LEARN_TMHM);
    // ⚠️ BAG move-named key ("ITEM_TM_TOXIC") via GetBagItemKey — getItemKeyById
    // would return "ITEM_TM06" (enum) → RemoveBagItem silent no-op.
    if (item < ITEM_HM01) RemoveBagItem(GetBagItemKey(item), 1);
  }
  DisplayMonLearnedMove(_learnMoveData1);
}

// ─── ItemUseCB_TMHM (party_menu.c:4733-4767) + prerequisites — 1:1 ───────────────

/** 1:1 decomp party_menu.c:163 — result enum of `CanMonLearnTMTutor`. */
const CANNOT_LEARN_MOVE = 1, ALREADY_KNOWS_MOVE = 2, CANNOT_LEARN_MOVE_IS_EGG = 3;

/** 1:1 STRICT decomp `static u8 CanMonLearnTMTutor(struct Pokemon *mon, u16 item,
 *  u8 tutor)` (party_menu.c:2033). TM/HM branch (item >= ITEM_TM01) complete ;
 *  move-tutor branch (gTutorMoves/sTutorLearnsets) = a distinct mechanism not
 *  ported, with no wired caller → fail-fast boundary guard (never reached via
 *  ItemUseCB_TMHM: item always >= ITEM_TM01). */
function CanMonLearnTMTutor(mon: Pokemon, item: number, tutor: number): number {
  if (mon.isEgg) return CANNOT_LEARN_MOVE_IS_EGG;   // GetMonData(MON_DATA_IS_EGG)
  let move: number;
  if (item >= ITEM_TM01) {
    if (!CanMonLearnTMHM(mon, item - ITEM_TM01)) return CANNOT_LEARN_MOVE;
    move = resolveDecompConstant(ItemIdToBattleMoveId(item)) ?? 0;
  } else {
    void tutor;
    throw new Error('CanMonLearnTMTutor: move-tutor branch not ported (gTutorMoves)');
  }
  return MonKnowsMove(mon, move) ? ALREADY_KNOWS_MOVE : 0 /* CAN_LEARN_MOVE */;
}

/** 1:1 `DisplayLearnMoveMessageAndClose(taskId, str)` (:4725-4729):
 *  DisplayLearnMoveMessage(str) (gStringVar1=nick, gStringVar2=move) then
 *  `func = Task_ClosePartyMenuAfterText` (= phase 'item_used_msg': closes as soon as
 *  the printer is idle — the A that lifts {PAUSE_UNTIL_PRESS} is consumed
 *  by the pause itself). */
function _displayLearnMoveMessageAndClose(strKey: string, var1?: string, var2?: string): void {
  _itemUsedMsgText = _preparePartyMsg(getString(strKey) || '', var1, var2);
  _phase = 'item_used_msg';
  _drawMsg();
}

/** 1:1 `void ItemUseCB_TMHM(u8 taskId, TaskFunc task)` (party_menu.c:4733-4767) :
 *  ```c
 *  PlaySE(SE_SELECT);
 *  mon = &gPlayerParty[gPartyMenu.slotId];
 *  move = &gPartyMenu.data1;                       // move[1] = learnMoveState
 *  item = gSpecialVar_ItemId;
 *  GetMonNickname(mon, gStringVar1);
 *  move[0] = ItemIdToBattleMoveId(item);
 *  StringCopy(gStringVar2, gMoveNames[move[0]]);
 *  move[1] = 0;
 *  switch (CanMonLearnTMTutor(mon, item, 0)) {
 *  case CANNOT_LEARN_MOVE:  DisplayLearnMoveMessageAndClose(gText_PkmnCantLearnMove); return;
 *  case ALREADY_KNOWS_MOVE: DisplayLearnMoveMessageAndClose(gText_PkmnAlreadyKnows);  return;
 *  }
 *  if (GiveMoveToMon(mon, move[0]) != MON_HAS_MAX_MOVES) gTasks[taskId].func = Task_LearnedMove;
 *  else { DisplayLearnMoveMessage(gText_PkmnNeedsToReplaceMove); gTasks[taskId].func = Task_ReplaceMoveYesNo; }
 *  ```
 *  Reuses the level-up replace-move machinery (debt #8): phases
 *  'levelup_replace_msg' → YesNo → summary select-move → Task_PartyMenuReplaceMove
 *  → Task_LearnedMove (which consumes the TM via learnMoveState==0). The egg case
 *  (CANNOT_LEARN_MOVE_IS_EGG) is filtered upstream 1:1 (IsSelectedMonNotEgg,
 *  HandleChooseMonSelection :1310). Called via gItemUseCB (globalThis). */
export function ItemUseCB_TMHM(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void taskId; void _returnTask;
  PlaySE(5);                                          // 1:1 :4739 PlaySE(SE_SELECT)
  const mon = _party()[_slotId];                      // &gPlayerParty[gPartyMenu.slotId]
  if (!mon) return;                                   // (empty slot — never via USE_ITEM 1:1)
  const item = (gSpecialVar.ItemId as number) | 0;    // gSpecialVar_ItemId
  const move0 = resolveDecompConstant(ItemIdToBattleMoveId(item)) ?? 0;  // move[0]
  _learnMoveData1 = move0;                            // gPartyMenu.data1
  _learnMoveState = 0;                                // move[1] = 0 (TM/HM path)
  const nick = mon.nickname;                          // gStringVar1
  const moveName = gMoveNames[move0] ?? '';           // gStringVar2 = gMoveNames[move[0]]

  switch (CanMonLearnTMTutor(mon, item, 0)) {         // 1:1 :4748
    case CANNOT_LEARN_MOVE:
      _displayLearnMoveMessageAndClose('gText_PkmnCantLearnMove', nick, moveName);  // :4751
      return;
    case ALREADY_KNOWS_MOVE:
      _displayLearnMoveMessageAndClose('gText_PkmnAlreadyKnows', nick, moveName);   // :4754
      return;
  }

  if (GiveMoveToMon(mon, move0) !== MON_HAS_MAX_MOVES) {
    Task_LearnedMove();                               // 1:1 :4760 func = Task_LearnedMove
  } else {
    // 1:1 :4764-4765 DisplayLearnMoveMessage(gText_PkmnNeedsToReplaceMove) +
    // func = Task_ReplaceMoveYesNo (= DisplayMonNeedsToReplaceMove sets data1 +
    // the phase 'levelup_replace_msg').
    DisplayMonNeedsToReplaceMove(move0);
  }
}

/** 1:1 `ItemUseCB_EvolutionStone` (party_menu.c:5232) :
 *  ```c
 *  PlaySE(SE_SELECT);
 *  gCB2_AfterEvolution = gPartyMenu.exitCallback;
 *  if (ExecuteTableBasedItemEffect_(gPartyMenu.slotId, gSpecialVar_ItemId, 0)) {  // TRUE = no effect
 *      gPartyMenuUseExitCallback = FALSE;
 *      DisplayPartyMenuMessage(gText_WontHaveEffect, TRUE);
 *      ScheduleBgCopyTilemapToVram(2);
 *      gTasks[taskId].func = task;
 *  } else {  // effect applied → PokemonUseItemEffects started BeginEvolutionScene
 *      RemoveBagItem(gSpecialVar_ItemId, 1);
 *      FreePartyPointers();
 *  }
 *  ```
 *  ExecuteTableBasedItemEffect_ = PokemonUseItemEffects(mon, item, slotId, 0, FALSE).
 *  The case ITEM4_EVO_STONE (bag-item-effects.ts:616) calls GetEvolutionTargetSpecies
 *  (EVO_MODE_ITEM_USE) + BeginEvolutionScene → gCB2_AfterEvolution MUST be set BEFORE
 *  the effect (read at the end of the scene). Ported HERE (party_menu.c home) + re-export item_use.ts
 *  (like ItemUseCB_TMHM). Teardown success = mirror of PartyMenuTryEvolution (level-up). */
export function ItemUseCB_EvolutionStone(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void taskId; void _returnTask;
  const rt = getRuntime();
  PlaySE(5);                                          // 1:1 :5234 PlaySE(SE_SELECT)
  const mon = _party()[_slotId];                      // &gPlayerParty[gPartyMenu.slotId]
  if (!mon) return;
  const item = (gSpecialVar.ItemId as number) | 0;    // gSpecialVar_ItemId
  // 1:1 :5235 gCB2_AfterEvolution = gPartyMenu.exitCallback (set BEFORE the effect:
  // the PokemonUseItemEffects case EVO_STONE calls BeginEvolutionScene, which reads it).
  const exitCb = rt.gMain.savedCallback as (() => void) | null;
  SetCB2AfterEvolution(exitCb ?? null);
  // 1:1 :5236 ExecuteTableBasedItemEffect_ = PokemonUseItemEffects(mon, item, slotId, 0, FALSE).
  const result = PokemonUseItemEffects(mon, item, _slotId, 0, false);
  if (result.cannotUse) {                             // 1:1 TRUE = no effect
    // 1:1 :5238-5241 DisplayPartyMenuMessage(gText_WontHaveEffect, TRUE) → stays in the menu.
    ShowPartyMenuItemMessage(_preparePartyMsg(getString('gText_WontHaveEffect') || ''));
  } else {
    // 1:1 :5245-5246: the scene started (BeginEvolutionScene in PokemonUseItemEffects).
    RemoveBagItem(GetBagItemKey(item), 1);            // 1:1 RemoveBagItem(item, 1)
    // 1:1 FreePartyPointers: party module teardown (= PartyMenuTryEvolution level-up).
    if (_inputTaskId >= 0) { rt.DestroyTask(_inputTaskId); _inputTaskId = -1; }
    _freePartyMenu();
    _isOpen = false;
    _phase = 'idle';
  }
}

// ─── PP items (Ether/Elixir/PP UP/PP MAX) — 1:1 party_menu.c:4572-4685 ─────
// VIS-12: the single-move flow (HEAL_PP_ONE / PP_UP / PP_MAX) must ask WHICH
// move via ShowMoveSelectWindow + Task_HandleWhichMoveInput, NOT touch move 0.
// windowId[0] = _actionWindowId (move list) ; windowId[1] = _msgWid (message
// « Restore which move? », handled by _drawMsg via _phase==='which_move_input').

/** 1:1 `ShowMoveSelectWindow(u8 slot)` (party_menu.c:4572-4588): creates the window
 *  SELECTWINDOW_MOVES (= _actionWindowId), prints the 4 move names, then
 *  InitMenuInUpperLeftCornerNormal(windowId, moveCount, 0) = cursor ▶ at the top. */
function ShowMoveSelectWindow(slot: number): void {
  const fontId = FONT_NORMAL;
  let moveCount = 0;
  const windowId = DisplaySelectionWindow(SELECTWINDOW_MOVES);  // 1:1 :4577 → windowId[0]
  const mon = _party()[slot];
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    // 1:1 :4581-4584 move = GetMonData(MON_DATA_MOVE1 + i) ; AddTextPrinterParameterized(.., 8, i*16+1, TEXT_SKIP_DRAW).
    const move = mon ? (GetMonData(mon, MON_DATA_MOVE1 + i) as number) : 0;
    AddTextPrinterParameterized(windowId, fontId, gMoveNames[move] ?? '', 8, i * 16 + 1, TEXT_SKIP_DRAW, null);
    if (move !== 0 /* MOVE_NONE */) moveCount++;
  }
  InitMenuInUpperLeftCornerNormal(windowId, moveCount, 0);  // 1:1 :4586
  ScheduleBgCopyTilemapToVram(2);                           // 1:1 :4587
}

/** 1:1 `Task_HandleWhichMoveInput(u8 taskId)` (party_menu.c:4591-4608): Menu_ProcessInput
 *  on the move list. B → ReturnToUseOnWhichMon ; selection → removes the message
 *  windowId[1], then SetSelectedMoveForPPItem. */
function Task_HandleWhichMoveInput(taskId: number): void {
  const input = Menu_ProcessInput();                       // 1:1 :4593
  if (input !== MENU_NOTHING_CHOSEN) {
    if (input === MENU_B_PRESSED) {
      PlaySE(5);  // 1:1 :4600 PlaySE(SE_SELECT)
      ReturnToUseOnWhichMon(taskId);
    } else {
      // 1:1 :4605 PartyMenuRemoveWindow(&windowId[1]): removes the message « Restore which move? ».
      if (_msgWid >= 0) {
        ClearStdWindowAndFrame(_msgWid, false);
        CopyWindowToVram(_msgWid, 3);
        RemoveWindow(_msgWid);
        _msgWid = -1;
      }
      SetSelectedMoveForPPItem(taskId);
    }
  }
}

/** 1:1 `SetSelectedMoveForPPItem(u8 taskId)` (party_menu.c:4636-4641) :
 *  PartyMenuRemoveWindow(&windowId[0]) ; gPartyMenu.data1 = Menu_GetCursorPos() ; TryUsePPItem. */
function SetSelectedMoveForPPItem(taskId: number): void {
  _removeActionWindow();                 // 1:1 :4638 PartyMenuRemoveWindow(&windowId[0])
  _learnMoveData1 = Menu_GetCursorPos(); // 1:1 :4639 gPartyMenu.data1 = Menu_GetCursorPos()
  TryUsePPItem(taskId);                  // 1:1 :4640
}

/** 1:1 `ReturnToUseOnWhichMon(u8 taskId)` (party_menu.c:4643-4649): return to the mon choice
 *  (func = Task_HandleChooseMonInput → _phase='open'), exitCallback = NULL, removes
 *  windowId[0], redisplays PARTY_MSG_USE_ON_WHICH_MON. */
function ReturnToUseOnWhichMon(taskId: number): void {
  _phase = 'open';                       // 1:1 :4645 func = Task_HandleChooseMonInput
  _partyTransientExitCb = null;          // 1:1 :4646 sPartyMenuInternal->exitCallback = NULL
  _removeActionWindow();                 // 1:1 :4647 PartyMenuRemoveWindow(&windowId[0])
  _drawMsg();                            // 1:1 :4648 DisplayPartyMenuStdMessage(PARTY_MSG_USE_ON_WHICH_MON)
  void taskId;
}

/** 1:1 `TryUsePPItem(u8 taskId)` (party_menu.c:4649-4678): applies the PP effect to the
 *  move data1 (= chosen slot). No effect → « It won't have any effect. » ; otherwise
 *  consumes the item + message « PP was restored. » / « {move}'s PP increased. ». */
function TryUsePPItem(taskId: number): void {
  const moveSlot = _learnMoveData1;                        // 1:1 s16 *moveSlot = &gPartyMenu.data1
  const item = (gSpecialVar.ItemId as number) | 0;         // gSpecialVar_ItemId
  const mon = _party()[_slotId];
  if (!mon) { ClosePartyScreen(); return; }
  // 1:1 :4657 ExecuteTableBasedItemEffect_(slotId, item, moveSlot) = PokemonUseItemEffects(mon, item, slotId, moveSlot, FALSE).
  const result = PokemonUseItemEffects(mon, item, _slotId, moveSlot, false);
  if (result.cannotUse) {
    // 1:1 :4659-4664 no effect.
    gPartyMenuUseExitCallback = false;
    PlaySE(5);  // SE_SELECT
    _itemUsedMsgText = _preparePartyMsg(getString('gText_WontHaveEffect') || '');
    _phase = 'item_used_msg';                              // = func = Task_ClosePartyMenuAfterText
    _drawMsg();
  } else {
    // 1:1 :4667-4677 effect applied.
    gPartyMenuUseExitCallback = true;
    PlaySE(SE_USE_ITEM);
    RemoveBagItem(GetBagItemKey(item), 1);                 // 1:1 :4671 RemoveBagItem(item, 1)
    const move = GetMonData(mon, MON_DATA_MOVE1 + moveSlot) as number;
    // 1:1 :4673-4674 StringCopy(gStringVar1, gMoveNames[move]) ; GetMedicineItemEffectMessage(item).
    _itemUsedMsgText = _getPPItemEffectMessage(item, gMoveNames[move] ?? '');
    _phase = 'item_used_msg';                              // = func = Task_ClosePartyMenuAfterText
    _drawMsg();
  }
  void taskId;
}

/** 1:1 `GetMedicineItemEffectMessage(item)` (party_menu.c:4485-4570) — PP branches.
 *  gStringVar1 = the move name (StringCopy in TryUsePPItem :4673). gText_PPWasRestored
 *  « PP was restored. » (HEAL_PP) / gText_MovesPPIncreased « {STR_VAR_1}'s PP increased. »
 *  (PP_UP/PP_MAX). The other branches (status/EV/HP) never occur on this
 *  PP path → gText_WontHaveEffect by default. */
function _getPPItemEffectMessage(item: number, moveName: string): string {
  switch (GetItemEffectType(item)) {
    case ITEM_EFFECT_PP_UP:
    case ITEM_EFFECT_PP_MAX:
      return _preparePartyMsg(getString('gText_MovesPPIncreased') || '', moveName);
    case ITEM_EFFECT_HEAL_PP:
      return _preparePartyMsg(getString('gText_PPWasRestored') || '', moveName);
    default:
      return _preparePartyMsg(getString('gText_WontHaveEffect') || '', moveName);
  }
}

/** 1:1 `void ItemUseCB_PPRecovery(u8 taskId, TaskFunc task)` (party_menu.c:4610-4632):
 *  Ether/Elixir. If the item restores ONE move (ITEM4_HEAL_PP_ONE) → ask which
 *  (message + ShowMoveSelectWindow + Task_HandleWhichMoveInput) ; otherwise (all the
 *  moves, e.g. Max Elixir) → data1=0 + TryUsePPItem directly. */
export function ItemUseCB_PPRecovery(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void _returnTask;
  const item = (gSpecialVar.ItemId as number) | 0;         // 1:1 :4613 gSpecialVar_ItemId
  // 1:1 :4615-4618 effect = (item==ENIGMA_BERRY) ? enigmaBerry.itemEffect : gItemEffectTable[item-ITEM_POTION].
  const effect = item === ITEM_ENIGMA_BERRY
    ? (gSaveBlock1Ptr.enigmaBerry?.itemEffect ?? [])
    : (getItemEffectBytes(item) ?? []);
  void ITEM_POTION;  // 1:1: the ITEM_POTION offset is built into getItemEffectBytes.
  if (!((effect[4] ?? 0) & ITEM4_HEAL_PP_ONE)) {
    // 1:1 :4621-4622 all moves → data1=0 + TryUsePPItem.
    _learnMoveData1 = 0;                                   // gPartyMenu.data1 = 0
    TryUsePPItem(taskId);
  } else {
    // 1:1 :4625-4630 a single move → selector.
    PlaySE(5);  // SE_SELECT
    _whichMoveMsgBoost = false;                            // PARTY_MSG_RESTORE_WHICH_MOVE
    _phase = 'which_move_input';
    _drawMsg();                                            // 1:1 :4628 DisplayPartyMenuStdMessage(PARTY_MSG_RESTORE_WHICH_MOVE)
    ShowMoveSelectWindow(_slotId);                         // 1:1 :4629 (gPartyMenu.slotId)
    // 1:1 :4630 func = Task_HandleWhichMoveInput (driven by _phase='which_move_input').
  }
}

/** 1:1 `void ItemUseCB_PPUp(u8 taskId, TaskFunc task)` (party_menu.c:4680-4686):
 *  PP UP / PP MAX — always choose the move (message BOOST_PP_WHICH_MOVE +
 *  ShowMoveSelectWindow + Task_HandleWhichMoveInput). */
export function ItemUseCB_PPUp(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void _returnTask; void taskId;
  PlaySE(5);  // 1:1 :4682 PlaySE(SE_SELECT)
  _whichMoveMsgBoost = true;                               // PARTY_MSG_BOOST_PP_WHICH_MOVE
  _phase = 'which_move_input';
  _drawMsg();                                              // 1:1 :4683 DisplayPartyMenuStdMessage(PARTY_MSG_BOOST_PP_WHICH_MOVE)
  ShowMoveSelectWindow(_slotId);                           // 1:1 :4684 (gPartyMenu.slotId)
  // 1:1 :4685 func = Task_HandleWhichMoveInput (driven by _phase='which_move_input').
}

/** 1:1 `StopLearningMovePrompt` (:4897-4904): « Stop trying to teach {move}? »
 *  then `Task_StopLearningMoveYesNo` (:4906-4913) waits for the end of the printer
 *  before showing the YesNo (phase 'stop_learning_msg' → 'stop_learning_yesno'). */
function StopLearningMovePrompt(): void {
  _itemUsedMsgText = _preparePartyMsg(getString('gText_StopLearningMove2') || '',
    undefined, gMoveNames[_learnMoveData1] ?? '');
  _phase = 'stop_learning_msg';
  _drawMsg();
}

/** 1:1 `PartyMenuTryEvolution(taskId)` (party_menu.c:5095-5111) :
 *  ```c
 *  u16 targetSpecies = GetEvolutionTargetSpecies(mon, EVO_MODE_NORMAL, ITEM_NONE);
 *  if (targetSpecies != SPECIES_NONE) {
 *      FreePartyPointers();
 *      gCB2_AfterEvolution = gPartyMenu.exitCallback;  // = our gMain.savedCallback
 *      BeginEvolutionScene(mon, targetSpecies, TRUE, gPartyMenu.slotId);
 *      DestroyTask(taskId);
 *  } else {
 *      gTasks[taskId].func = Task_ClosePartyMenuAfterText;
 *  }
 *  ```
 *  ≙ FreePartyPointers+DestroyTask: frees the party module state (windows/OAM
 *  disappear during the fade of Task_BeginEvolutionScene — the scene then re-inits
 *  ALL of the video: ResetSpriteData/ResetTasks/battleInitVideo). */
function PartyMenuTryEvolution(): void {
  const rt = getRuntime();
  const mon = _party()[_slotId];
  const targetSpecies = mon ? GetEvolutionTargetSpecies(mon, 0 /* EVO_MODE_NORMAL */, 0 /* ITEM_NONE */) : 0;
  if (targetSpecies !== 0 /* SPECIES_NONE */ && mon) {
    if (_inputTaskId >= 0) { rt.DestroyTask(_inputTaskId); _inputTaskId = -1; }
    const exitCb = rt.gMain.savedCallback as (() => void) | null;  // 1:1 gPartyMenu.exitCallback
    _freePartyMenu();
    _isOpen = false;
    _phase = 'idle';
    SetCB2AfterEvolution(exitCb ?? null);
    BeginEvolutionScene(mon, targetSpecies, true, _slotId);
  } else {
    ClosePartyScreen();  // 1:1 Task_ClosePartyMenuAfterText
  }
}

function _drawMsg(): void {
  // 1:1 decomp `if (*windowPtr != WINDOW_NONE) PartyMenuRemoveWindow(windowPtr);`
  // PartyMenuRemoveWindow → ClearStdWindowAndFrameToTransparent + RemoveWindow.
  // Without the clear, the frame border + previous text stay visible in VRAM.
  if (_msgWid >= 0) {
    ClearStdWindowAndFrame(_msgWid, false);
    CopyWindowToVram(_msgWid, 3);
    RemoveWindow(_msgWid);
    _msgWid = -1;
  }
  // 1:1 decomp ShouldUseChooseMonText: count alive mons.
  const party = _party();
  let numAlive = 0;
  for (const m of party) {
    if (m && m.hp > 0) numAlive++;
    if (numAlive > 1) break;
  }
  const useChooseMon = numAlive > 1;
  // 1:1 decomp switch on stringId: DO_WHAT_WITH_MON or CHOOSE_MON.
  let msg: string;
  let template: WindowTemplate;
  if (_phase === 'action_menu') {
    // 1:1 decomp: the item submenu (CursorCb_Item → ACTIONS_ITEM) shows
    // PARTY_MSG_DO_WHAT_WITH_ITEM ("Do what with an item?") ; otherwise the mon
    // action menu shows PARTY_MSG_DO_WHAT_WITH_MON ("Do what with this {PKMN}?").
    msg = getString(_actionSubMenu === 'item' ? 'gText_DoWhatWithItem' : 'gText_DoWhatWithPokemon');
    template = DO_WHAT_WITH_MON_WINDOW_TEMPLATE;
  } else if (_phase === 'which_move_input') {
    // 1:1 decomp DisplayPartyMenuStdMessage(PARTY_MSG_RESTORE_WHICH_MOVE :4628 /
    //   PARTY_MSG_BOOST_PP_WHICH_MOVE :4683) — message BELOW the move list
    //   (windowId[1]) while choosing a move for Ether/Elixir/PP UP/MAX.
    //   gText_RestoreWhichMove = « Restore which move? » ; gText_BoostPp = « Boost PP of which move? ».
    msg = getString(_whichMoveMsgBoost ? 'gText_BoostPP' : 'gText_RestoreWhichMove');
    template = WHICH_MOVE_MSG_WINDOW_TEMPLATE;
  } else if (_partyAction === PARTY_ACTION_SWITCH) {
    // 1:1 decomp DisplayPartyMenuStdMessage(PARTY_MSG_MOVE_TO_WHERE)
    // (party_menu.c:2803 ; party_menu.h:603 → gText_MoveToWhere ;
    //  strings.c:431 = "Move to where?"). Same window family as CHOOSE_MON.
    msg = getString('gText_MoveToWhere');
    template = MSG_WINDOW_TEMPLATE;
  } else if ((_phase === 'item_used_msg' || _phase === 'levelup_pg1'
      || _phase === 'levelup_pg2' || _phase === 'levelup_learn'
      || _phase === 'levelup_learn_next' || _phase === 'levelup_learned_fanfare'
      || _phase === 'levelup_learned_msg' || _phase === 'levelup_replace_msg'
      || _phase === 'replace_yesno' || _phase === 'which_move_msg'
      || _phase === 'forgot_move_msg' || _phase === 'stop_learning_msg'
      || _phase === 'stop_learning_yesno' || _phase === 'move_not_learned_msg'
      || _phase === 'field_move_err' || _phase === 'field_move_cancel' || _phase === 'softboiled_msg'
      || _phase === 'fieldmove_yesno' || _phase === 'helditem_msg'
      || _phase === 'switch_items_yesno') && _itemUsedMsgText) {
    // 1:1 decomp DisplayPartyMenuMessage → PrintMessage(text) (party_menu.c:
    // 1706/2566) — uses WIN_MSG = sSinglePartyMenuWindowTemplate[6]
    // (party_menu.h:180-187) = 28×4 tiles (= 2 FONT_NORMAL lines). It is
    // NOT the CHOOSE_MON window (= 21×2). The `\n` of the FR decomp for
    // gText_PkmnHPRestoredByVar2 takes the 2nd line. The levelup_* phases
    // keep this same message ("X was elevated to Lv. N.Y") shown below the box.
    msg = _itemUsedMsgText;
    template = ITEM_USED_MSG_WINDOW_TEMPLATE;
  } else if (_partyAction === PARTY_ACTION_GIVE_ITEM) {
    // 1:1 decomp DisplayPartyMenuStdMessage(PARTY_MSG_GIVE_TO_WHICH_MON)
    // (party_menu.c:5362 ; gText_GiveToWhichPokemon = "Give to which POKéMON?").
    // Window family CHOOSE_MON (= give-from-bag, #12).
    msg = getString('gText_GiveToWhichPokemon');
    template = MSG_WINDOW_TEMPLATE;
  } else if (_partyAction === PARTY_ACTION_USE_ITEM || _partyAction === PARTY_ACTION_SOFTBOILED) {
    // 1:1 decomp CB2_ShowPartyMenuForItemUse (party_menu.c:4264-4269):
    //   GetPocketByItemId(item) == POCKET_TM_HM → PARTY_MSG_TEACH_WHICH_MON
    //   ("Teach which POKéMON?") ; otherwise PARTY_MSG_USE_ON_WHICH_MON
    //   ("Use on which POKéMON?"). Window family CHOOSE_MON.
    // SOFTBOILED (Softboiled): choice of the receiver of the HP transfer.
    msg = (_partyAction === PARTY_ACTION_USE_ITEM
        && GetItemPocket((gSpecialVar.ItemId as number) | 0) === 'POCKET_TM_HM')
      ? getString('gText_TeachWhichPokemon')
      : getString('gText_UseOnWhichPokemon');
    template = MSG_WINDOW_TEMPLATE;
  } else if (_menuType === PARTY_MENU_TYPE_DAYCARE) {
    // 1:1 decomp ChooseMonForDaycare (party_menu.c:6199): PARTY_MSG_CHOOSE_MON_2
    // = gText_ChoosePokemon2 (« Choose a POKéMON. » — static variant, without the
    // switch ShouldUseChooseMonText of PARTY_MSG_CHOOSE_MON). Also redisplayed by
    // CursorCb_Cancel1 in daycare mode (party_menu.c:3067-3070).
    msg = getString('gText_ChoosePokemon2');
    template = MSG_WINDOW_TEMPLATE;
  } else {
    msg = useChooseMon ? getString('gText_ChoosePokemon') : getString('gText_ChoosePokemonCancel');
    template = MSG_WINDOW_TEMPLATE;
  }
  _msgWid = AddWindow(template);
  // 1:1 decomp `DrawStdFrameWithCustomTileAndPalette(*windowPtr, FALSE, 0x4F, 13)`.
  DrawStdFrameWithCustomTileAndPalette(_msgWid, false, 0x4F, 13);
  // 1:1 decomp: the messages « Can't use that here. » / « You're already SURFING. » etc.
  // (phase 'field_move_cancel') go through DisplayPartyMenuStdMessage (party_menu.c:
  // 2459-2501, AddTextPrinterParameterized speed=0) → INSTANT, NOT through the animated
  // printer DisplayPartyMenuMessage. (The badge-missing 'field_move_err' stays animated =
  // DisplayPartyMenuMessage(..., TRUE) with {PAUSE_UNTIL_PRESS}.)
  if (_phase === 'field_move_cancel') {
    AddTextPrinterParameterized3(_msgWid, FONT_NORMAL, 0, 1, [1, 2, 3], TEXT_SKIP_DRAW, msg);
  } else if (template === ITEM_USED_MSG_WINDOW_TEMPLATE && _itemUsedMsgText) {
    // 1:1 decomp `PrintMessage` (party_menu.c:2566-2571) — the ACTION MESSAGES
    // (level-up/learn/replace/item-used) scroll at the player's speed with A/B
    // speed-up + ▼ on the pauses (the printer handles \p/{PAUSE_UNTIL_PRESS}
    // natively). Tick = global RunTextPrinters (runOneFrame ; the decomp ticks
    // via Task_PrintAndWaitForText → RunTextPrintersRetIsActive, same cadence).
    // 🐛 fix 2026-07-02 (verdict A/B « instant texts + missing ▼ ») :
    // before, EVERYTHING went through TEXT_SKIP_DRAW.
    gTextFlags.canABSpeedUpPrint = true;   // 1:1 :2569
    gTextFlags.useAlternateDownArrow = false;
    AddTextPrinterParameterized2(_msgWid, FONT_NORMAL, msg, GetPlayerTextSpeedDelay(), null,
      2 /* TEXT_COLOR_DARK_GRAY */, 1 /* TEXT_COLOR_WHITE */, 3 /* TEXT_COLOR_LIGHT_GRAY */);
  } else {
    // 1:1 decomp `DisplayPartyMenuStdMessage` (party_menu.c:2459-2501) — the
    // static PROMPTS (« Choose a POKéMON. », « Use on which POKéMON? »)
    // also show as one block on the ROM (AddTextPrinterParameterized speed=0).
    AddTextPrinterParameterized3(_msgWid, FONT_NORMAL, 0, 1, [1, 2, 3], TEXT_SKIP_DRAW, msg);
  }
  CopyWindowToVram(_msgWid, 3);
}

/** 1:1 decomp `IsPartyMenuTextPrinterActive` (party_menu.c:1731) =
 *  FuncIsActiveTask(Task_PrintAndWaitForText). Adaptation: our tick is
 *  global (runOneFrame) — the .c task only serves to tick + close the window
 *  (the clear is handled by the next _drawMsg) → equivalent = WIN_MSG printer
 *  active. */
function _isPartyMenuTextPrinterActive(): boolean {
  return _msgWid >= 0 && IsTextPrinterActive(_msgWid);
}

/** Prepares a party message text for the PRINTER (≠ the old full strip):
 *  keeps \p/\l/\n (native prompts) + {PAUSE_UNTIL_PRESS}/{PAUSE n}/{WAIT_SE}
 *  + {PLAY_SE X}/{PLAY_BGM X} (the `encodeStringForFont` encoder emits the control
 *  code + u16 LE, the renderer plays the SE/BGM — encoder debt settled), expands
 *  only STR_VAR_1/2 (= StringExpandPlaceholders). */
function _preparePartyMsg(raw: string, var1?: string, var2?: string): string {
  return raw
    .replace(/\{STR_VAR_1\}/g, var1 ?? '')
    .replace(/\{STR_VAR_2\}/g, var2 ?? '');
}

/** 1:1 decomp `CreatePartyMonPokeballSprite(mon, menuBox)` (party_menu.c:4122):
 *  if species != SPECIES_NONE → menuBox->pokeballSpriteId = CreateSprite(
 *  &sSpriteTemplate_MenuPokeball, spriteCoords[6], spriteCoords[7], 8).
 *  Mini-pokeball OAM 32×32 ; reuses tiles + palette of the CANCEL pokeball
 *  (= sSpriteTemplate_MenuPokeball, TAG_POKEBALL shared). */
function CreatePartyMonPokeballSprite(slot: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const mon = _slotMon(slot);
  if (!mon) return;
  const POKEBALL_TILE_BASE = 256;
  const [x, y] = POKEBALL_COORDS[slot];
  const spr = rt.CreateSpriteAtOam({
    x, y,
    shape: 0, size: 2,  // SPRITE_SHAPE(32x32) + SPRITE_SIZE(32x32)
    tileId: POKEBALL_TILE_BASE,  // frame 0 (Closed)
    paletteBank: _pokeballPalSlot,
    // 1:1 decomp CreatePartyMonPokeballSprite uses default OAM priority=1
    // (= sSpriteTemplate_MenuPokeball template) + subpriority=8 from
    // CreateSprite(..., x, y, 8) arg. Icon subpriority=1 → icon RENDERED
    // IN FRONT of the pokeball (= ROM behavior, mini-pokeball partly behind icon).
    priority: 1,
    subpriority: 8,
  });
  _pokeballOamBySlot[slot] = spr.spriteId;
}

/** Port DEVIATION: the decomp creates the 4 sprites of a slot together (CreatePartyMon
 *  Sprites :1058, driver CreatePartyMonSpritesLoop) ; the port groups by TYPE
 *  to load the gfx async by type. This driver calls CreatePartyMonPokeball
 *  Sprite for each slot. */
function _spawnSlotPokeballOams(): void {
  _pokeballOamBySlot = [-1, -1, -1, -1, -1, -1];
  for (let i = 0; i < 6; i++) CreatePartyMonPokeballSprite(i);
}

/** Load pokeball tiles + palette to OBJ VRAM (= shared by CANCEL + slot pokeballs). */
async function _loadPokeballGfx(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  const tiles = await loadTileBin('/decomp/em/party_menu/pokeball.png', 4);
  const pal = await loadGbaPal('/decomp/em/party_menu/pokeball.gbapal');
  const POKEBALL_TILE_BASE = 256;
  rt.gba.objVram.set(tiles.slice(0, 32 * 32), POKEBALL_TILE_BASE * 32);
  // 1:1 STRICT bitmap allocator sync: mark tiles allocated (= otherwise AllocSpriteTiles
  // may re-assign them to another sheet → visual overwrite).
  MarkObjTilesAllocated(POKEBALL_TILE_BASE * 32, 32 * 32);
  // 1:1 STRICT decomp `LoadSpritePalette`: dynamically allocated slot.
  _pokeballPalSlot = LoadSpritePalette({ data: pal, tag: TAG_POKEBALL_PAL });
}

/** 1:1 decomp `LoadPartyMenuAilmentGfx` (party_menu.c:4223): loads
 *  `gStatusGfx_Icons`/`gStatusPal_Icons` (= status_icons.png, 32 tiles).
 *  Same asset as the summary screen (`_createSetStatusSprite`). */
async function _loadStatusIconsGfx(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  const st = await rt.LoadCompressedSpriteSheet('/decomp/em/ui/interface/status_icons.png', PARTY_STATUS_TILE_BASE * 32);
  _partyStatusPalSlot = LoadSpritePalette({ data: st.palette, tag: TAG_PARTY_STATUS_PAL });
}

/** 1:1 decomp `CreatePartyMonStatusSprite(mon, menuBox)` (party_menu.c:4184):
 *  if species != SPECIES_NONE → menuBox->statusSpriteId = CreateSprite(
 *  &sSpriteTemplate_StatusIcons, spriteCoords[4], spriteCoords[5], 0) +
 *  SetPartyMonAilmentGfx. sOamData_StatusCondition = 32×8 (shape1 size1).
 *  Port DEVIATION: created invisible ; visibility/frame via the separate refresh
 *  `_updatePartyMonAilmentGfx` (= SetPartyMonAilmentGfx→UpdatePartyMonAilmentGfx). */
function CreatePartyMonStatusSprite(slot: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const mon = _slotMon(slot);
  if (!mon) return;
  const [x, y] = STATUS_COORDS[slot];
  const spr = rt.CreateSpriteAtOam({
    x, y,
    shape: 1, size: 1,                       // sOamData_StatusCondition 32×8
    tileId: PARTY_STATUS_TILE_BASE,
    paletteBank: _partyStatusPalSlot,
    priority: 1, subpriority: 0,
  });
  _statusOamBySlot[slot] = spr.spriteId;
  rt.setSpriteInvisible(spr.spriteId, true); // 1:1 default: hidden as long as there is no ailment
}

/** Port DEVIATION: driver by TYPE (cf. CreatePartyMonPokeballSprite) — calls
 *  CreatePartyMonStatusSprite for each slot. */
function _spawnStatusOams(): void {
  _statusOamBySlot = [-1, -1, -1, -1, -1, -1];
  for (let i = 0; i < 6; i++) CreatePartyMonStatusSprite(i);
}

/** 1:1 decomp `GetMonAilment` (party_menu.c:1924-1936) → AILMENT_* :
 *    HP==0 → AILMENT_FNT(7)  (:1928, PRIORITY)
 *    status → PSN/TOX=1, PAR=2, SLP=3, FRZ=4, BRN=5
 *    Pokérus → AILMENT_PKRS(6)  (not modelled here → NONE, honest)
 *    otherwise AILMENT_NONE(0). */
/** The slot's native mon if OCCUPIED (species != SPECIES_NONE), otherwise undefined
 *  — 1:1 decomp (iterate PARTY_SIZE + check MON_DATA_SPECIES). Mimics the null
 *  of the old views to preserve the `if (!mon)` guards. */
function _slotMon(i: number): Pokemon | undefined {
  const m = gPlayerParty[i];
  return (m && m.species !== 0) ? m : undefined;
}
/** Party array of 6 slots: native Pokemon if occupied, otherwise undefined (= views). */
function _party(): (Pokemon | undefined)[] {
  return gPlayerParty.map((m) => (m && m.species !== 0 ? m : undefined));
}

function _ailmentFromStatus(mon: Pokemon | undefined): number {
  if (!mon) return 0;
  if (mon.hp === 0) return 7;                    // 1:1 :1928 AILMENT_FNT
  // 1:1 decomp GetAilmentFromStatus (party_menu.c): status1 bitfield → AILMENT_*.
  const st = mon.status >>> 0;
  const S = (n: string): number => resolveDecompConstant(n) ?? 0;
  if (st & (S('STATUS1_POISON') | S('STATUS1_TOXIC_POISON'))) return 1;
  if (st & S('STATUS1_PARALYSIS')) return 2;
  if (st & S('STATUS1_SLEEP')) return 3;
  if (st & S('STATUS1_FREEZE')) return 4;
  if (st & S('STATUS1_BURN')) return 5;
  return 0;                                     // 1:1 :1930-1935 (Pokérus n/a → NONE)
}

// Debug-only (P3): dump of the party slots (deterministic check of the migration
// pure ids: count via CalculatePlayerPartyCount + native gPlayerParty read).
(globalThis as Record<string, unknown>).__partyDebugDump = () => ({
  count: CalculatePlayerPartyCount(),
  slots: _party().map((m, i) => (m
    ? { slot: i, species: m.species, hp: `${m.hp}/${m.maxHP}`, lvl: m.level, ail: _ailmentFromStatus(m), egg: !!m.isEgg, item: m.heldItem }
    : null)),
});

/** 1:1 decomp `SetPartyMonAilmentGfx`→`UpdatePartyMonAilmentGfx`
 *  (party_menu.c:4203-4221): AILMENT_NONE/PKRS → sprite invisible ;
 *  otherwise `StartSpriteAnim(sprite, ailment-1)` (frame (ailment-1)*4) +
 *  visible. Status slot-pinned (derived from gSaveBlock1Ptr.playerParty[slot].status). */
function _updatePartyMonAilmentGfx(slot: number): void {
  const rt = getRuntime();
  const id = _statusOamBySlot[slot];
  if (!rt || id === undefined || id < 0) return;
  const spr = rt.gSprites[id];
  if (!spr) return;
  const mon = _slotMon(slot);
  const ailment = _ailmentFromStatus(mon);
  if (ailment === 0 || ailment === 6) {         // 1:1 :4212-4213 AILMENT_NONE/PKRS → invisible
    rt.setSpriteInvisible(id, true);
    return;
  }
  // 1:1 :4217 StartSpriteAnim(sprite, ailment-1) → frame (ailment-1)*4
  // (PSN0/PAR4/SLP8/FRZ12/BRN16/FNT24 ; ailment FNT=7 → (7-1)*4=24).
  const oam = rt.gba.oam[spr.oamIndex];
  if (oam) oam.tileId = PARTY_STATUS_TILE_BASE + (ailment - 1) * 4;
  rt.setSpriteInvisible(id, false);
}

/** 1:1 decomp `LoadHeldItemIcons` (party_menu.c:4061): hold_icons.png
 *  (2 tiles 8×8 : frame0=item, frame1=mail). */
async function _loadHeldItemGfx(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  const tiles = await loadTileBin('/decomp/em/party_menu/hold_icons.png', 4);
  const pal = await loadGbaPal('/decomp/em/party_menu/hold_icons.gbapal');
  rt.gba.objVram.set(tiles.slice(0, 2 * 32), PARTY_HELDITEM_TILE_BASE * 32);
  // 1:1 STRICT bitmap allocator sync.
  MarkObjTilesAllocated(PARTY_HELDITEM_TILE_BASE * 32, 2 * 32);
  _partyHeldItemPalSlot = LoadSpritePalette({ data: pal, tag: TAG_PARTY_HELDITEM_PAL });
}

/** 1:1 decomp `CreatePartyMonHeldItemSprite(mon, menuBox)` (party_menu.c:4021):
 *  if species != SPECIES_NONE → menuBox->itemSpriteId = CreateSprite(
 *  &sSpriteTemplate_HeldItem, spriteCoords[2], spriteCoords[3], 0) +
 *  UpdatePartyMonHeldItemSprite. 8×8 sOamData_HeldItem priority=1. Port DEVIATION:
 *  created invisible ; frame/visibility via the separate refresh `_updatePartyMonHeldItem`. */
function CreatePartyMonHeldItemSprite(slot: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const mon = _slotMon(slot);
  if (!mon) return;
  const [x, y] = ITEM_COORDS[slot];
  const spr = rt.CreateSpriteAtOam({
    x, y,
    shape: 0, size: 0,                       // sOamData_HeldItem 8×8
    tileId: PARTY_HELDITEM_TILE_BASE,
    paletteBank: _partyHeldItemPalSlot,
    priority: 1, subpriority: 0,
  });
  _itemOamBySlot[slot] = spr.spriteId;
  rt.setSpriteInvisible(spr.spriteId, true);
}

/** Port DEVIATION: driver by TYPE (cf. CreatePartyMonPokeballSprite) — calls
 *  CreatePartyMonHeldItemSprite for each slot. */
function _spawnHeldItemOams(): void {
  _itemOamBySlot = [-1, -1, -1, -1, -1, -1];
  for (let i = 0; i < 6; i++) CreatePartyMonHeldItemSprite(i);
}

/** 1:1 decomp `UpdatePartyMonHeldItemSprite`→`ShowOrHideHeldItemSprite`
 *  (party_menu.c:4040-4059): ITEM_NONE → invisible ; otherwise ItemIsMail →
 *  StartSpriteAnim(1) (tile+1), otherwise StartSpriteAnim(0) (tile+0) + visible.
 *  (Mail not modelled here → always frame0 item, honest 1:1.) */
function _updatePartyMonHeldItem(slot: number): void {
  const rt = getRuntime();
  const id = _itemOamBySlot[slot];
  if (!rt || id === undefined || id < 0) return;
  const spr = rt.gSprites[id];
  if (!spr) return;
  const mon = _slotMon(slot);
  const item = mon?.heldItem;
  if (!item) {                                   // ITEM_NONE → invisible
    rt.setSpriteInvisible(id, true);
    return;
  }
  const oam = rt.gba.oam[spr.oamIndex];
  if (oam) oam.tileId = PARTY_HELDITEM_TILE_BASE; // frame0 = item (mail n/a → 0)
  rt.setSpriteInvisible(id, false);
}

/** Spawn the "CANCEL" cancel button OAM (= big pokeball with engraved text)
 *  1:1 decomp `CreatePokeballButtonSprite(198, 148)` (party_menu.c:4138)
 *  → sprite 32×32 sSpriteTemplate_MenuPokeball, priority=2. */
async function _spawnCancelButtonOam(): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  try {
    await _loadPokeballGfx();
    const POKEBALL_TILE_BASE = 256;
    // 1:1 decomp `CreateSprite(template, 198, 148, 8)` then
    // `gSprites[spriteId].oam.priority = 2` (party_menu.c:4142).
    const spr = rt.CreateSpriteAtOam({
      x: 198, y: 148,
      shape: 0, size: 2,  // SPRITE_SHAPE(32x32) + SPRITE_SIZE(32x32)
      tileId: POKEBALL_TILE_BASE,
      paletteBank: _pokeballPalSlot,
      priority: 2,
    });
    _cancelButtonOamId = spr.spriteId;
  } catch (e) {
    console.warn('[party-screen] cancel button load failed:', e);
  }
}

/** 1:1 decomp `CreatePartyMonIconSprite(mon, menuBox, slot)` (party_menu.c:3937):
 *  species2 = MON_DATA_SPECIES_OR_EGG → SPECIES_EGG if egg → gMonIconTable[
 *  SPECIES_EGG] = the EGG icon (not the species icon inside). Port DEVIATION:
 *  ASYNC (loads icon.png + the slot's icon palette on the fly) and applies
 *  the initial anim state HERE (reset + UpdateMonIconFrame + selection offset),
 *  because the spawn may finish AFTER the case 14 AnimatePartySlot. */
async function CreatePartyMonIconSprite(slot: number): Promise<void> {
  const rt = getRuntime();
  if (!rt) return;
  const mon = _slotMon(slot);
  if (!mon) return;
  const speciesEnum = reverseDecompConstant(mon.species, 'SPECIES_') ?? 'SPECIES_NONE';
  const dexId = mon.isEgg ? 'egg' : speciesEnum.replace(/^SPECIES_/, '').toLowerCase();
  const iconPalSpecies = mon.isEgg ? 'SPECIES_EGG' : speciesEnum;
  try {
    const iconPng = await loadIndexedPngStrict(`/decomp/em/pokemon/${dexId}/icon.png`, 4);
    // 1:1 decomp pokemon_icon.png = 32×64 sheet, vertical stack of 2 anim frames
    // 32×32. One frame = 4×4 tiles = 16 tiles = 512 bytes 4bpp.
    // Loads BOTH frames (= 32 tiles = 1024 bytes) for the idle anim toggle.
    const BYTES_PER_FRAME = ICON_TILES_PER_FRAME * 32;  // 512
    const BYTES_PER_SLOT  = ICON_TILES_PER_SLOT  * 32;  // 1024
    const slotTileBase = ICON_OBJ_TILE_OFFSET / 32 + slot * ICON_TILES_PER_SLOT;
    const slotByteOffset = slotTileBase * 32;
    // Frames stored contiguously: tiles [slotTileBase..+15] = frame 0,
    //   [slotTileBase+16..+31] = frame 1.
    rt.gba.objVram.set(iconPng.charData.slice(0, BYTES_PER_SLOT), slotByteOffset);
    // 1:1 STRICT bitmap allocator sync : mark icon tiles allocated.
    MarkObjTilesAllocated(slotByteOffset, BYTES_PER_SLOT);
    void BYTES_PER_FRAME;
    // 1:1 decomp `LoadMonIconPalette(species)`: lookup gMonIconPaletteIndices
    // to get the index 0/1/2, then load `gMonIconPalettes[index]` (= one of
    // 3 palettes shared between species). Not normal.pal (= front sprite
    // palette, DIFFERENT from icon palette).
    const palIdx = MON_ICON_PALETTE_INDICES[iconPalSpecies] ?? 0;
    const iconPal = await loadGbaPal(`/decomp/em/pokemon/icon_palettes/icon_palette_${palIdx}.pal`);
    const palBank = ICON_OBJ_PAL_BASE + slot;
    rt.LoadPaletteObj(iconPal, OBJ_PLTT_ID(palBank));
    // 1:1 decomp `CreateMonIconSprite(template, x, y, ...)` (= sprite center
    // coords in pixels). Our `CreateSpriteAtOam` engine applies
    // CalcCenterToCornerVec INTERNALLY via the sprite.centerToCornerVec stored
    // at create. Pass the DECOMP coords directly (= sprite center).
    const [x, y] = ICON_COORDS[slot];
    const oamY = y;
    const spr = rt.CreateSpriteAtOam({
      x, y,
      shape: 0, size: 2,  // SPRITE_SHAPE(32x32) + SPRITE_SIZE(32x32)
      tileId: slotTileBase,
      paletteBank: palBank,
      // 1:1 decomp `CreatePartyMonIconSpriteParameterized(..., priority=1)`
      // + CreateMonIcon subpriority=1 → icon IN FRONT of the pokeball
      // (subpriority=8). Lower subpriority = front in OAM rendering.
      priority: 1,
      subpriority: 1,
    });
    _iconOamBySlot[slot] = spr.spriteId;
    _iconBaseY[slot] = oamY;
    // 1:1 decomp: CreateMonIconSprite calls UpdateMonIconFrame once
    // (pokemon_icon.c:1046 → sets frame 0, delay 6, animCmdIndex 1) THEN the
    // CB2 init does AnimatePartySlot(slot, 0/1). Since our spawn is async
    // (it may finish AFTER case 14), we apply the initial state HERE: reset
    // anim + frame 0 + selection/deselection offset on the right slot.
    _iconAnimDelay[slot] = 0; _iconAnimCmdIdx[slot] = 0; _iconAnimNum[slot] = 0;
    _updateMonIconFrame(slot);
    _animateSelectedPartyIcon(slot, slot === _slotId ? 1 : 0);
  } catch (e) {
    console.warn(`[party-screen] icon load failed for ${dexId}:`, e);
  }
}

/** Port DEVIATION: driver by TYPE (cf. CreatePartyMonPokeballSprite) — calls
 *  CreatePartyMonIconSprite (async, sequential) for each slot. */
async function _spawnIconOams(): Promise<void> {
  _iconOamBySlot = [-1, -1, -1, -1, -1, -1];
  _iconBaseY = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6; i++) await CreatePartyMonIconSprite(i);
}

function _freePartyMenu(): void {
  const rt = getRuntime();
  // 1:1 fix: free the OBJ palette banks reserved for the icons (cf. case 13)
  // → the allocator can reuse them for the next screen.
  for (let b = 0; b < 6; b++) FreeSpritePaletteByTag(TAG_ICON_PAL_RESERVE + b);
  const freeOam = (id: number) => {
    if (!rt || id < 0) return;
    const spr = rt.gSprites[id];
    if (spr) { spr.inUse = false; const oam = rt.gba.oam[spr.oamIndex]; if (oam) oam.visible = false; }
    rt.gSprites[id] = undefined;
  };
  for (const id of _iconOamBySlot) freeOam(id);
  _iconOamBySlot = [-1, -1, -1, -1, -1, -1];
  _iconBaseY = [0, 0, 0, 0, 0, 0];
  for (const id of _pokeballOamBySlot) freeOam(id);
  _pokeballOamBySlot = [-1, -1, -1, -1, -1, -1];
  for (const id of _statusOamBySlot) freeOam(id);
  _statusOamBySlot = [-1, -1, -1, -1, -1, -1];
  for (const id of _itemOamBySlot) freeOam(id);
  _itemOamBySlot = [-1, -1, -1, -1, -1, -1];
  freeOam(_cancelButtonOamId);
  _cancelButtonOamId = -1;
  if (rt && _bounceTaskId >= 0) {
    rt.DestroyTask(_bounceTaskId);
    _bounceTaskId = -1;
  }
  for (const wid of _slotWindowIds) if (wid >= 0) RemoveWindow(wid);
  _slotWindowIds = [];
  if (_msgWid >= 0) { RemoveWindow(_msgWid); _msgWid = -1; }
  if (_cancelButtonWid >= 0) { RemoveWindow(_cancelButtonWid); _cancelButtonWid = -1; }
  if (_actionWindowId >= 0) { RemoveWindow(_actionWindowId); _actionWindowId = -1; }
  _actionList = [];
  _actionCursor = 0;
  _isOpen = false;
  _phase = 'idle';
  // 1:1: the decomp does NOT reset gPartyMenu.slotId at teardown — the daycare
  // specials read it AFTER the close (GetCursorSelectionMonId). We capture
  // before the reset (adaptation _slotId=0, cf. _cursorSelectionMonId).
  _cursorSelectionMonId = _slotId;
  _slotId = 0;
  _lastSelectedSlot = 0;
  _graphicsReady = false;
  _graphicsLoading = false;
  _windowsReady = false;
  _windowsLoading = false;
}

function Task_FadeAndClosePartyMenu(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  FadeScreen(1 /* FADE_TO_BLACK */, 0);
  task.func = Task_ClosePartyMenu;
}

function Task_ClosePartyMenu(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  _freePartyMenu();
  // 1:1 decomp `Task_ClosePartyMenuAndSetCB2` (party_menu.c:1231-1245):
  //   if (sPartyMenuInternal->exitCallback != NULL)
  //       SetMainCallback2(sPartyMenuInternal->exitCallback);   ← transient
  //   else
  //       SetMainCallback2(gPartyMenu.exitCallback);            ← ultimate (field)
  // The transient callback (= SUMMARY → CB2_ShowPokemonSummaryScreen) is
  // consumed ONCE. Exiting the summary from the party SEQUENTIALLY
  // (party fully freed → CB2 handoff) removes the async race that let
  // a close task survive → CB2_ReturnToFieldWithOpenMenu = OW+START
  // (bug #4) / CB2 stomp mid-summary (bug #3).
  const transient = _partyTransientExitCb;
  _partyTransientExitCb = null;
  _inBattleItemUse = false;  // item-battle flag consumed (use OR cancel)
  const exitCb = transient ?? rt.gMain.savedCallback;
  if (exitCb) rt.SetMainCallback2(exitCb);
  else rt.SetMainCallback2(null);
  // 1:1 STRICT decomp party_menu.c:1243 — AFTER SetMainCallback2, BEFORE
  // FreePartyPointers. Without it, the party tags (icon/status/pokeball/helditem)
  // stay allocated in sSpriteTileRangeTags + sSpritePaletteTags → a progressive
  // leak after each party/OW cycle. NOTE: the decomp does NOT call
  // FreeAllSpritePalettes here (party keeps its palettes), only Bag frees them.
  ResetSpriteData();
  rt.DestroyTask(task.taskId);
  _inputTaskId = -1;
}

// 1:1 decomp MENU_DIR_* (menu.h) + GBA buttons returned by PartyMenuButtonHandler.
const MENU_DIR_UP = -1, MENU_DIR_DOWN = 1, MENU_DIR_LEFT = -2, MENU_DIR_RIGHT = 2;
const A_BUTTON = 0x0001, B_BUTTON = 0x0002, START_BUTTON = 0x0008;

/** 1:1 decomp `s8 *slotPtr`: access (get/set) to the current slot. See
 *  GetCurrentPartySlotPtr for the port semantics (cursor = always `_slotId`). */
interface PartySlotPtr {
  get(): number;
  set(v: number): void;
}

/** 1:1 decomp `UpdatePartySelectionSingleLayout` (party_menu.c:1523).
 *  Single layout (= our case): slotId values 0..5 (mons), 7 (Cancel).
 *  Confirm (slot 6) + the `chooseHalf` sub-branches = non-solo (double layout /
 *  frontier) → omitted (solo behaviour unchanged). */
function UpdatePartySelectionSingleLayout(slotPtr: PartySlotPtr, dir: number): void {
  const partyCount = CalculatePlayerPartyCount();
  const CANCEL = PARTY_SIZE + 1;  // = 7
  let s = slotPtr.get();
  switch (dir) {
    case MENU_DIR_UP:
      if (s === 0) s = CANCEL;
      else if (s === CANCEL) s = partyCount - 1;
      else s--;
      break;
    case MENU_DIR_DOWN:
      if (s === CANCEL) s = 0;
      else if (s === partyCount - 1) s = CANCEL;
      else s++;
      break;
    case MENU_DIR_RIGHT:
      if (partyCount !== 1 && s === 0) {
        s = _lastSelectedSlot === 0 ? 1 : _lastSelectedSlot;
      }
      break;
    case MENU_DIR_LEFT:
      if (s !== 0 && s !== PARTY_SIZE && s !== CANCEL) {
        _lastSelectedSlot = s;
        s = 0;
      }
      break;
  }
  slotPtr.set(s);
}

/** 1:1 decomp `UpdateCurrentPartySelection` (party_menu.c:1505): routes
 *  single/double layout then, if the slot moved, PlaySE(SE_SELECT) +
 *  AnimatePartySlot(old, 0) + AnimatePartySlot(new, 1). Port = single only;
 *  UpdatePartySelectionDoubleLayout (:1588) = out of scope (double layout). */
function UpdateCurrentPartySelection(slotPtr: PartySlotPtr, dir: number): void {
  const newSlotId = slotPtr.get();          // 1:1 :1507 s8 newSlotId = *slotPtr;
  // 1:1 :1510-1513 SINGLE layout → UpdatePartySelectionSingleLayout ; otherwise
  //   UpdatePartySelectionDoubleLayout (non-solo, not ported).
  UpdatePartySelectionSingleLayout(slotPtr, dir);
  if (slotPtr.get() !== newSlotId) {        // 1:1 :1515
    PlaySE(5);                              // 1:1 :1517 SE_SELECT
    AnimatePartySlot(newSlotId, 0);         // 1:1 :1518
    AnimatePartySlot(slotPtr.get(), 1);     // 1:1 :1519
  }
}

/** 1:1 decomp `PartyMenuButtonHandler` (party_menu.c:1455). Reads
 *  gMain.newAndRepeatedKeys (DPAD/L/R) + JOY_NEW (A/B/START). Returns
 *  START_BUTTON / A_BUTTON / B_BUTTON / 0. */
function PartyMenuButtonHandler(slotPtr: PartySlotPtr): number {
  const rt = getRuntime();
  if (!rt) return 0;
  const CANCEL = PARTY_SIZE + 1;
  const newRepKeys = rt.gMain.newAndRepeatedKeys ?? rt.gMain.newKeys;
  const newKeys = rt.gMain.newKeys;
  const KEY_L = 0x0200, KEY_R = 0x0100;
  const DPAD_UP = 0x40, DPAD_DOWN = 0x80, DPAD_LEFT = 0x20, DPAD_RIGHT = 0x10;
  let dir = 0;
  switch (newRepKeys & (DPAD_UP | DPAD_DOWN | DPAD_LEFT | DPAD_RIGHT)) {
    case DPAD_UP:    dir = MENU_DIR_UP;    break;
    case DPAD_DOWN:  dir = MENU_DIR_DOWN;  break;
    case DPAD_LEFT:  dir = MENU_DIR_LEFT;  break;
    case DPAD_RIGHT: dir = MENU_DIR_RIGHT; break;
  }
  // 1:1 :1473-1486 `default` (no DPAD) → GetLRKeysPressedAndHeld :
  //   L_PRESSED → MENU_DIR_UP, R_PRESSED → MENU_DIR_DOWN.
  if (dir === 0) {
    if (newRepKeys & KEY_L) dir = MENU_DIR_UP;
    else if (newRepKeys & KEY_R) dir = MENU_DIR_DOWN;
  }
  if (newKeys & START_BUTTON) return START_BUTTON;   // 1:1 :1489
  if (dir !== 0) {
    UpdateCurrentPartySelection(slotPtr, dir);       // 1:1 :1494
    return 0;                                         // 1:1 :1495
  }
  // 1:1 :1499-1500 A on Cancel (slot 7) = handled as B (close).
  if ((newKeys & A_BUTTON) && slotPtr.get() === CANCEL) return B_BUTTON;
  return newKeys & (A_BUTTON | B_BUTTON);             // 1:1 :1502
}

/** 1:1 decomp `GetCurrentPartySlotPtr` (party_menu.c:1284). Decomp: returns
 *  &slotId2 if action == SWITCH || SOFTBOILED, otherwise &slotId.
 *
 *  ⚠️ Port DIVERGENCE (already documented party_menu.ts:3405-3407 / :3442 / :3497):
 *  the port SWAPS the slotId/slotId2 roles. Decomp: slotId = the FIXED mon (1st chosen
 *  / softboiled giver), slotId2 = the MOVING cursor in SWITCH/SOFTBOILED. Port:
 *  `_slotId` = the MOVING cursor in ALL modes, `_slotId2` = the fixed mon. So the
 *  port equivalent of the "pointer to the current slot" (= the cursor) is ALWAYS
 *  `_slotId`. Returning `_slotId2` for SWITCH (literal copy) would invert the
 *  navigation and break CursorCb_Switch / _switchSelectedMons /
 *  _finishTwoMonAction (untouchable in this batch). Reconciliation = a batch
 *  re-transcribing SWITCH/SOFTBOILED to the decomp roles; current behaviour preserved (batch 4 contract). */
function GetCurrentPartySlotPtr(): PartySlotPtr {
  return {
    get: () => _slotId,
    set: (v: number) => { _slotId = v; },
  };
}

/** 1:1 decomp `Task_HandleChooseMonInput` (party_menu.c:1259). Dispatch of the
 *  choose-mon input: A → HandleChooseMonSelection, B → HandleChooseMonCancel, START →
 *  (chooseHalf) MoveCursorToConfirm (non-solo).
 *
 *  Port DIVERGENCE: the decomp gates on `!gPaletteFade.active &&
 *  MenuHelpers_ShouldWaitForLinkRecv() != TRUE` (:1261); the port does not gate
 *  (the 'open' input already ran each frame — current behaviour preserved). */
function Task_HandleChooseMonInput(taskId: number): void {
  const slotPtr = GetCurrentPartySlotPtr();        // 1:1 :1263
  switch (PartyMenuButtonHandler(slotPtr)) {       // 1:1 :1265
    case A_BUTTON:                                  // 1:1 :1267 (selected mon)
      HandleChooseMonSelection(taskId, slotPtr);   // 1:1 :1268
      break;
    case B_BUTTON:                                  // 1:1 :1270 (Cancel / press B)
      HandleChooseMonCancel(taskId, slotPtr);      // 1:1 :1271
      break;
    case START_BUTTON:                             // 1:1 :1273
      // 1:1 :1274-1278 if (chooseHalf) { PlaySE(SE_SELECT); MoveCursorToConfirm(); }
      //   chooseHalf = non-solo (frontier/contest, never single layout) → no-op.
      break;
  }
}

/** 1:1 decomp `IsSelectedMonNotEgg` (party_menu.c:1368): egg → PlaySE(SE_FAILURE)
 *  + FALSE ; otherwise TRUE. Port: takes the dereferenced slot index (= *slotPtr).
 *  Port adaptation: empty slot (mon absent from the array) → FALSE WITHOUT SE (the
 *  JS party array may have holes ; the decomp assumes a fixed gPlayerParty[6]). */
function IsSelectedMonNotEgg(slot: number): boolean {
  const mon = _party()[slot];
  if (!mon) return false;                                // empty slot → silent skip (port adaptation)
  if (mon.isEgg) { PlaySE(SE_FAILURE); return false; }   // 1:1 :1370-1374
  return true;                                           // 1:1 :1375
}

/** 1:1 decomp `HandleChooseMonSelection` (party_menu.c:1292). *slotPtr == PARTY_SIZE
 *  (Confirm) → gPartyMenu.task (non-solo single) ; otherwise switch(action). Each case
 *  = the A dispatch MOVED VERBATIM from Task_PartyMenu_HandleInput (the globalThis
 *  battle bridges are KEPT as they are — batch 7 will replace them). */
function HandleChooseMonSelection(taskId: number, slotPtr: PartySlotPtr): void {
  const CANCEL = PARTY_SIZE + 1;  // = 7
  if (slotPtr.get() === PARTY_SIZE) {
    // 1:1 :1294 Confirm (slot 6) → gPartyMenu.task(taskId). Solo single layout
    //   never reaches Confirm (chooseHalf/double only) → port no-op.
    return;
  }
  switch (_partyAction) {
    case PARTY_ACTION_SOFTBOILED: {
      // 1:1 :1302-1307 (decomp: IsSelectedMonNotEgg + PartyMenuRemoveWindow before
      //   Task_TryUseSoftboiledOnPartyMon). Port VERBATIM: calls the softboiled
      //   sub-task directly (the inline egg check is missing on the port side — DIVERGENCE).
      Task_TryUseSoftboiledOnPartyMon();
      break;
    }
    case PARTY_ACTION_USE_ITEM: {
      // 1:1 :1309-1317
      const slot = slotPtr.get();
      if (slot === CANCEL) {
        // A on CANCEL is already mapped to B by PartyMenuButtonHandler → defensive
        //   path (the decomp handles Confirm via *slotPtr==PARTY_SIZE → gPartyMenu.task).
        PlaySE(5);
        ClosePartyScreen();
        return;
      }
      if (!IsSelectedMonNotEgg(slot)) return;   // 1:1 :1310
      // 1:1 :1312-1313 (link that CONSUMES THE TURN in battle): in IN_BATTLE,
      //   exitCallback = CB2_SetUpExitToBattleScreen → the bag only reopens on a
      //   B cancel (otherwise a free heal).
      if (_inBattleItemUse) _partyTransientExitCb = _CB2_SetUpExitToBattleScreen;
      const cb = (globalThis as Record<string, unknown>).gItemUseCB as
        | ((taskId: number, returnTask: ((task: DecompTask) => void) | null) => void)
        | null
        | undefined;
      if (typeof cb === 'function') {
        cb(taskId, null);  // 1:1 :1316 gItemUseCB(taskId, Task_ClosePartyMenuAfterText)
      }
      break;
    }
    case PARTY_ACTION_GIVE_ITEM: {
      // 1:1 :1335-1342 (decomp shares GIVE_ITEM / GIVE_PC_ITEM ; port = GIVE_ITEM).
      const slot = slotPtr.get();
      if (slot === CANCEL) {
        PlaySE(5);
        ClosePartyScreen();          // → CB2_ReturnToBagMenu (savedCallback)
        return;
      }
      if (!IsSelectedMonNotEgg(slot)) return;   // 1:1 :1337
      PlaySE(5);                                 // 1:1 :1340 SE_SELECT
      TryGiveItemOrMailToSelectedMon();          // 1:1 :1341
      break;
    }
    case PARTY_ACTION_GIVE_MAILBOX_MAIL: {
      // 1:1 :1349-1355 (Task_HandleChooseMonInput case GIVE_MAILBOX_MAIL) :
      //   if (slot == CANCEL) close ; else PlaySE(SE_SELECT) + TryGiveMailToSelectedMon.
      const slot = slotPtr.get();
      if (slot === CANCEL) {
        PlaySE(5);
        ClosePartyScreen();          // → savedCallback = return to the mailbox
        return;
      }
      if (!IsSelectedMonNotEgg(slot)) return;
      PlaySE(5);
      TryGiveMailToSelectedMon();
      break;
    }
    // (BATCH 7) PARTY_ACTION_SEND_OUT / CHOOSE_MON battle: NOT cases of the decomp
    // switch (:1300) → default = Task_TryCreateSelectionWindow → in-battle action
    // menu (SEND OUT / SHIFT via GetPartyMenuActionsTypeInBattle) → CursorCb_SendMon.
    case PARTY_ACTION_SWITCH: {
      // 1:1 :1344-1347 PlaySE(SE_SELECT) + SwitchSelectedMons.
      PlaySE(5);
      _switchSelectedMons();
      break;
    }
    case PARTY_ACTION_CHOOSE_AND_CLOSE: {
      // 1:1 :1348-1351 PlaySE(SE_SELECT) + Task_ClosePartyMenu. Mode « choose a
      //   mon then close » (Move Deleter ChoosePartyMon / Move Relearner
      //   ChooseMonForMoveRelearner). The chosen slot is read AFTER the close by
      //   the exit CB (BufferMonSelection / CB2_ChooseMonForMoveRelearner) via
      //   GetCursorSelectionMonId (persists _cursorSelectionMonId, cf. _freePartyMenu).
      PlaySE(5);
      ClosePartyScreen();  // = Task_ClosePartyMenu(taskId) → savedCallback (exitCallback)
      break;
    }
    default: {
      // 1:1 :1358-1363 default / ABILITY_PREVENTS / SWITCHING → PlaySE(SE_SELECT) +
      //   Task_TryCreateSelectionWindow (opens the action menu SUMMARY/ITEM/CANCEL).
      PlaySE(5);
      Task_TryCreateSelectionWindow(taskId);
      break;
    }
  }
}

/** 1:1 decomp `HandleChooseMonCancel` (party_menu.c:1378). B dispatch by action,
 *  SE PER CASE 1:1 (BATCH 7): SEND_OUT → SE_FAILURE (the forced replacement after
 *  a KO is NOT cancelled) ; others → SE_SELECT. The VOLUNTARY battle switch =
 *  PARTY_ACTION_CHOOSE_MON → default → close (gPartyMenuUseExitCallback stays
 *  FALSE → WaitForMonSelection emits PARTY_SIZE = no switch). The `taskId`
 *  parameter is there for signature fidelity (decomp → Task_ClosePartyMenu):
 *  the port closes via ClosePartyScreen (module). */
function HandleChooseMonCancel(taskId: number, slotPtr: PartySlotPtr): void {
  void taskId;
  switch (_partyAction) {
    case PARTY_ACTION_SEND_OUT:
      PlaySE(SE_FAILURE);    // 1:1 :1383 — B refused (forced choice after a KO)
      break;
    case PARTY_ACTION_SWITCH:
    case PARTY_ACTION_SOFTBOILED:
      // 1:1 :1385-1389 PlaySE(SE_SELECT) + FinishTwoMonAction. Port: SWITCH →
      //   _finishTwoMonAction ; SOFTBOILED → Task_FinishSoftboiled (port variant).
      PlaySE(5);                            // 1:1 :1386 SE_SELECT
      if (_partyAction === PARTY_ACTION_SOFTBOILED) Task_FinishSoftboiled();
      else _finishTwoMonAction();
      break;
    default:
      // 1:1 :1394-1404 default: PlaySE(SE_SELECT) + DisplayCancelChooseMonYesNo
      //   (CONTEST/CHOOSE_HALF = non-solo, never TRUE) → gSpecialVar_0x8004 =
      //   *slotPtr = PARTY_SIZE+1 + Task_ClosePartyMenu. Port: only DAYCARE writes
      //   the var (BufferMonSelection reads gSpecialVar_0x8004 → PARTY_NOTHING_CHOSEN) ;
      //   USE_ITEM/CHOOSE_MON (field OR voluntary battle) = B → ClosePartyScreen
      //   (savedCallback = bag / overworld / reshow battle).
      PlaySE(5);                            // 1:1 :1395 SE_SELECT
      if (_menuType === PARTY_MENU_TYPE_DAYCARE) {
        VarSet(0x8004, PARTY_SIZE + 1);   // 1:1 :1399 gSpecialVar_0x8004 = PARTY_SIZE+1
        slotPtr.set(PARTY_SIZE + 1);      // 1:1 :1401 *slotPtr = PARTY_SIZE + 1
      }
      ClosePartyScreen();                 // 1:1 :1402 Task_ClosePartyMenu
      break;
  }
}

/** 1:1 decomp `sMonIconAnims` (pokemon_icon.c:941-983). Each AnimCmd =
 *  FRAME(img,dur) ; `jump:0` = ANIMCMD_JUMP(0) (= frame.imageValue -2 → loop to
 *  animCmdIndex=0). None uses ANIMCMD_END (-1). Party menu is ALWAYS
 *  sAnim_0 (idx 0) because party_menu.c never calls StartSpriteAnim on the
 *  monSpriteId (CreateMonIcon leaves animNum=0). */
type _IconAnimCmd = { img: number; dur: number } | { jump: 0 } | { end: true };
const sMonIconAnims: _IconAnimCmd[][] = [
  [{ img: 0, dur: 6 },  { img: 1, dur: 6 },  { jump: 0 }], // sAnim_0
  [{ img: 0, dur: 8 },  { img: 1, dur: 8 },  { jump: 0 }], // sAnim_1
  [{ img: 0, dur: 14 }, { img: 1, dur: 14 }, { jump: 0 }], // sAnim_2
  [{ img: 0, dur: 22 }, { img: 1, dur: 22 }, { jump: 0 }], // sAnim_3
  [{ img: 0, dur: 29 }, { img: 0, dur: 29 }, { jump: 0 }], // sAnim_4 (frame 0 repeated)
];

/** Sets the visible frame of the slot icon (= RequestSpriteCopy of the decomp:
 *  we just swap oam.tileId between frame 0 (base) and frame 1 (base+16)). */
function _setIconFrame(slot: number, img: number): void {
  const rt = getRuntime(); if (!rt) return;
  const id = _iconOamBySlot[slot]; if (id < 0) return;
  const spr = rt.gSprites[id]; if (!spr) return;
  const oam = rt.gba.oam[spr.oamIndex]; if (!oam) return;
  const slotTileBase = ICON_OBJ_TILE_OFFSET / 32 + slot * ICON_TILES_PER_SLOT;
  oam.tileId = slotTileBase + img * ICON_TILES_PER_FRAME;
}

/** 1:1 decomp `UpdateMonIconFrame(struct Sprite *sprite)` (pokemon_icon.c:1235).
 *  Returns `result` = animCmdIndex post-increment when a frame is set,
 *  otherwise 0 (wait / JUMP). */
function _updateMonIconFrame(slot: number): number {
  let result = 0;
  if (_iconAnimDelay[slot] === 0) {
    const anim = sMonIconAnims[_iconAnimNum[slot]];
    const cmd = anim[_iconAnimCmdIdx[slot]];
    if ('end' in cmd) {
      // frame == -1 (ANIMCMD_END) : break (never in the party = 1:1 safety).
    } else if ('jump' in cmd) {
      // frame == -2 (ANIMCMD_JUMP(0)) : sprite->animCmdIndex = 0.
      _iconAnimCmdIdx[slot] = 0;
    } else {
      // default: RequestSpriteCopy (= sets the frame) ; reset delay ;
      // animCmdIndex++ ; result = animCmdIndex.
      _setIconFrame(slot, cmd.img);
      _iconAnimDelay[slot] = cmd.dur & 0xFF;
      _iconAnimCmdIdx[slot]++;
      result = _iconAnimCmdIdx[slot];
    }
  } else {
    _iconAnimDelay[slot]--;
  }
  return result;
}

/** 1:1 decomp `AnimateSelectedPartyIcon(u8 spriteId, u8 animNum)`
 *  (party_menu.c:3978):
 *
 *      gSprites[spriteId].data[0] = 0;
 *      if (animNum == 0) {                         // not selected
 *          if (gSprites[spriteId].x == 16) { x2 = 0;  y2 = -4; }  // slot 0 (big left box)
 *          else                            { x2 = -4; y2 = 0;  }  // slots 1-5 (right column)
 *          callback = SpriteCB_UpdatePartyMonIcon; // frame only, keeps the offset
 *      } else {                                    // selected
 *          x2 = 0; y2 = 0;
 *          callback = SpriteCB_BouncePartyMonIcon; // y2 bounce
 *      }
 *
 *  IT WAS THE MISSING ANIM (bug #1): our icons stayed permanently at the
 *  SELECTED position (x2=0). The unselected offset (x2=-4 right column /
 *  y2=-4 left box) was never applied → "offset all the time" vs ROM where
 *  only the selected slot returns to the base position + bounces. */
function _animateSelectedPartyIcon(slot: number, animNum: number): void {
  const rt = getRuntime(); if (!rt) return;
  const id = _iconOamBySlot[slot]; if (id < 0) return;
  const spr = rt.gSprites[id]; if (!spr) return;
  if (spr.data) spr.data[0] = 0; // 1:1 gSprites[spriteId].data[0] = 0;
  if (animNum === 0) {
    if (spr.x === 16) { spr.x2 = 0;  spr.y2 = -4; } // slot 0 = big left box
    else              { spr.x2 = -4; spr.y2 = 0;  } // slots 1-5 = right column
    _iconMode[slot] = 0; // SpriteCB_UpdatePartyMonIcon
  } else {
    spr.x2 = 0; spr.y2 = 0;
    _iconMode[slot] = 1; // SpriteCB_BouncePartyMonIcon
  }
}

/** Per-frame driver of the party icon callbacks. 1:1 decomp: each icon has its
 *  `sprite->callback` (SpriteCB_BouncePartyMonIcon OR SpriteCB_UpdateParty
 *  MonIcon) run each frame; we dispatch via `_iconMode[slot]` (same
 *  effect: 1 tick/frame). SpriteCB_BouncePartyMonIcon (party_menu.c:4003):
 *    animCmd = UpdateMonIconFrame(sprite);
 *    if (animCmd != 0) sprite->y2 = (animCmd & 1) ? -3 : 1;
 *  SpriteCB_UpdatePartyMonIcon (:4016): UpdateMonIconFrame(sprite) alone
 *  (the x2/y2 offset set by AnimateSelectedPartyIcon is kept). */
function Task_PartyMenu_BounceIcon(_task: DecompTask): void {
  if (!_isOpen) return;
  if (_phase !== 'open' && _phase !== 'action_menu') return;
  const rt = getRuntime();
  if (!rt) return;
  for (let i = 0; i < 6; i++) {
    if (_iconOamBySlot[i] < 0) continue;
    const animCmd = _updateMonIconFrame(i);
    if (_iconMode[i] === 1 && animCmd !== 0) {
      const spr = rt.gSprites[_iconOamBySlot[i]];
      if (spr) spr.y2 = (animCmd & 1) ? -3 : 1;
    }
  }
}

/** 1:1 decomp `DisplaySelectionWindow` SELECTWINDOW_ACTIONS (party_menu.c:2533):
 *    bg=2, tilemapLeft=19, tilemapTop=(19 - numActions*2), width=10,
 *    height=(numActions*2), paletteNum=14, baseBlock=0x2E9.
 *  Spawns the action window on the right + cursor at (cursorDimension, 1 + i*16).
 *  Strings 1:1 decomp (pokeemerald EN):
 *    MENU_SUMMARY (= "SUMMARY") - gText_Summary5
 *    MENU_ITEM    (= "ITEM")    - gText_Item
 *    MENU_CANCEL1 (= "CANCEL")  - gText_Cancel2 */
/** 1:1 decomp action keys (party_menu.c:76-97) — MENU_* enum values (EXACT order). */
const MENU_SUMMARY      = 0;
const MENU_SWITCH       = 1;  // = "SWITCH" (gText_Switch2)
const MENU_CANCEL1      = 2;
const MENU_ITEM         = 3;
const MENU_GIVE         = 4;
const MENU_TAKE_ITEM    = 5;
const MENU_MAIL         = 6;
const MENU_TAKE_MAIL    = 7;
const MENU_READ         = 8;
const MENU_CANCEL2      = 9;
const MENU_SHIFT        = 10;  // battle (SHIFT) — CursorCb_SendMon, batch 7
const MENU_SEND_OUT     = 11;  // battle (SEND OUT) — CursorCb_SendMon, batch 7
const MENU_ENTER        = 12;  // chooseHalf (ENTER) — non-solo
const MENU_NO_ENTRY     = 13;  // chooseHalf (NO ENTRY) — non-solo
const MENU_STORE        = 14;  // = "STORE" (gText_Store) — daycare (ACTIONS_STORE)
const MENU_REGISTER     = 15;  // union room (REGISTER) — non-solo
const MENU_TRADE1       = 16;  // union room (TRADE) — non-solo
const MENU_TRADE2       = 17;  // union room (TRADE) — non-solo
const MENU_TOSS         = 18;  // = "TOSS" (gMenuText_Toss) — toss held item, batch 10
const MENU_FIELD_MOVES  = 19;

/** 1:1 decomp `sFieldMoves[]` (data/party_menu.h:745-764). Our format:
 *  canonical "kebab" ids = MOVE_X → "x" lowercase no-underscore (= pokemon.ts:241). */
const sFieldMoves: readonly string[] = [
  'cut',          // FIELD_MOVE_CUT (= MOVE_CUT)
  'flash',        // FIELD_MOVE_FLASH
  'rocksmash',    // FIELD_MOVE_ROCK_SMASH
  'strength',     // FIELD_MOVE_STRENGTH
  'surf',         // FIELD_MOVE_SURF
  'fly',          // FIELD_MOVE_FLY
  'dive',         // FIELD_MOVE_DIVE
  'waterfall',    // FIELD_MOVE_WATERFALL
  'teleport',     // FIELD_MOVE_TELEPORT
  'dig',          // FIELD_MOVE_DIG
  'secretpower',  // FIELD_MOVE_SECRET_POWER
  'milkdrink',    // FIELD_MOVE_MILK_DRINK
  'softboiled',   // FIELD_MOVE_SOFT_BOILED
  'sweetscent',   // FIELD_MOVE_SWEET_SCENT
];

/** 1:1 decomp `struct { const u8 *text; TaskFunc func; } sCursorOptions[]`
 *  (data/party_menu.h:654-693). `text` = lazy thunk (getString / gMoveNames —
 *  the strings are loaded at boot, resolved at render, as the decomp's `const u8 *`
 *  points at the ROM data). `func` = the transcribed CursorCb_*, or `null` if the
 *  callback is not ported (non-solo / later batch) → the dispatch WARNs
 *  (precedent: src/battle_transition.ts null entries + warn). */
interface CursorOption {
  text: () => string;
  func: ((taskId: number) => void) | null;
}
const sCursorOptions: Record<number, CursorOption> = {
  [MENU_SUMMARY]:   { text: () => getString('gText_Summary5'), func: CursorCb_Summary },   // gText_Summary5 = "SUMMARY"
  [MENU_SWITCH]:    { text: () => getString('gText_Switch2'),  func: CursorCb_Switch },    // gText_Switch2 = "SWITCH"
  [MENU_CANCEL1]:   { text: () => getString('gText_Cancel2'),  func: CursorCb_Cancel1 },   // gText_Cancel2 = "CANCEL"
  [MENU_ITEM]:      { text: () => getString('gText_Item'),     func: CursorCb_Item },       // gText_Item = "ITEM"
  [MENU_GIVE]:      { text: () => getString('gMenuText_Give'), func: CursorCb_Give },       // gMenuText_Give = "GIVE"
  [MENU_TAKE_ITEM]: { text: () => getString('gText_Take'),     func: CursorCb_TakeItem },   // gText_Take = "TAKE" (≠ former FR "PRENDRE")
  [MENU_MAIL]:      { text: () => getString('gText_Mail'),     func: CursorCb_Mail },        // gText_Mail = "MAIL" (FR ROM "LETTRE" ≠ former hardcode "MAIL") — DEBT R3 (stub)
  [MENU_TAKE_MAIL]: { text: () => getString('gText_Take2'),    func: null },                 // CursorCb_TakeMail — debt R3 (mail from party not ported)
  [MENU_READ]:      { text: () => getString('gText_Read2'),    func: null },                 // CursorCb_Read — debt R3 (mail from party not ported)
  [MENU_CANCEL2]:   { text: () => getString('gText_Cancel2'),  func: CursorCb_Cancel2 },    // gText_Cancel2 = "CANCEL"
  [MENU_SHIFT]:     { text: () => getString('gText_Shift'),    func: CursorCb_SendMon },     // 1:1 table :690
  [MENU_SEND_OUT]:  { text: () => getString('gText_SendOut'),  func: CursorCb_SendMon },     // 1:1 table :691
  [MENU_ENTER]:     { text: () => getString('gText_Enter'),    func: null },                 // CursorCb_Enter — chooseHalf (non-solo)
  [MENU_NO_ENTRY]:  { text: () => getString('gText_NoEntry'),  func: null },                 // CursorCb_NoEntry — chooseHalf (non-solo)
  [MENU_STORE]:     { text: () => getString('gText_Store'),    func: CursorCb_Store },       // gText_Store = "STORE"
  [MENU_REGISTER]:  { text: () => getString('gText_Register'), func: null },                 // CursorCb_Register — union room (non-solo)
  [MENU_TRADE1]:    { text: () => getString('gText_Trade4'),   func: null },                 // CursorCb_Trade1 — union room (non-solo)
  [MENU_TRADE2]:    { text: () => getString('gText_Trade4'),   func: null },                 // CursorCb_Trade2 — union room (non-solo)
  [MENU_TOSS]:      { text: () => getString('gMenuText_Toss'), func: null },                 // CursorCb_Toss — toss the held item (batch 10)
};
// 1:1 decomp sCursorOptions[MENU_FIELD_MOVES + FIELD_MOVE_X] = {gMoveNames[MOVE_X],
// CursorCb_FieldMove} (data/party_menu.h:679-692). Generated from sFieldMoves[] (same
// data source): the NAME comes from gMoveNames (via _fieldMoveName), the func = CursorCb_FieldMove
// (already ported). The action >= MENU_FIELD_MOVES encodes the field move (fieldMove = action - MENU_FIELD_MOVES).
for (let _fm = 0; _fm < sFieldMoves.length; _fm++) {
  const _action = MENU_FIELD_MOVES + _fm;
  sCursorOptions[_action] = {
    text: () => _fieldMoveName(_action - MENU_FIELD_MOVES),
    func: (taskId: number) => CursorCb_FieldMove(getRuntime(), _action),
  };
}

/** 1:1 decomp action-list IDs (party_menu.c:100-115) — index sPartyMenuActions[]. */
const ACTIONS_NONE          = 0;
const ACTIONS_SWITCH        = 1;
const ACTIONS_SHIFT         = 2;
const ACTIONS_SEND_OUT      = 3;
const ACTIONS_ENTER         = 4;
const ACTIONS_NO_ENTRY      = 5;
const ACTIONS_STORE         = 6;
const ACTIONS_SUMMARY_ONLY  = 7;
const ACTIONS_ITEM          = 8;
const ACTIONS_MAIL          = 9;
const ACTIONS_REGISTER      = 10;
const ACTIONS_TRADE         = 11;
const ACTIONS_SPIN_TRADE    = 12;
const ACTIONS_TAKEITEM_TOSS = 13;

// 1:1 decomp sPartyMenuAction_* (data/party_menu.h:695-707).
const sPartyMenuAction_SummarySwitchCancel  = [MENU_SUMMARY, MENU_SWITCH, MENU_CANCEL1];
const sPartyMenuAction_ShiftSummaryCancel   = [MENU_SHIFT, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_SendOutSummaryCancel = [MENU_SEND_OUT, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_SummaryCancel        = [MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_EnterSummaryCancel   = [MENU_ENTER, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_NoEntrySummaryCancel = [MENU_NO_ENTRY, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_StoreSummaryCancel   = [MENU_STORE, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_GiveTakeItemCancel   = [MENU_GIVE, MENU_TAKE_ITEM, MENU_CANCEL2];
const sPartyMenuAction_ReadTakeMailCancel   = [MENU_READ, MENU_TAKE_MAIL, MENU_CANCEL2];
const sPartyMenuAction_RegisterSummaryCancel = [MENU_REGISTER, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_TradeSummaryCancel1  = [MENU_TRADE1, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_TradeSummaryCancel2  = [MENU_TRADE2, MENU_SUMMARY, MENU_CANCEL1];
const sPartyMenuAction_TakeItemTossCancel   = [MENU_TAKE_ITEM, MENU_TOSS, MENU_CANCEL1];

/** 1:1 decomp `sPartyMenuActions[]` (data/party_menu.h:709). CONSUMED (batch 3) by
 *  `SetPartyMonSelectionActions` (action != ACTIONS_NONE → copy of the table). */
const sPartyMenuActions: Record<number, readonly number[] | null> = {
  [ACTIONS_NONE]:          null,
  [ACTIONS_SWITCH]:        sPartyMenuAction_SummarySwitchCancel,
  [ACTIONS_SHIFT]:         sPartyMenuAction_ShiftSummaryCancel,
  [ACTIONS_SEND_OUT]:      sPartyMenuAction_SendOutSummaryCancel,
  [ACTIONS_ENTER]:         sPartyMenuAction_EnterSummaryCancel,
  [ACTIONS_NO_ENTRY]:      sPartyMenuAction_NoEntrySummaryCancel,
  [ACTIONS_STORE]:         sPartyMenuAction_StoreSummaryCancel,
  [ACTIONS_SUMMARY_ONLY]:  sPartyMenuAction_SummaryCancel,
  [ACTIONS_ITEM]:          sPartyMenuAction_GiveTakeItemCancel,
  [ACTIONS_MAIL]:          sPartyMenuAction_ReadTakeMailCancel,
  [ACTIONS_REGISTER]:      sPartyMenuAction_RegisterSummaryCancel,
  [ACTIONS_TRADE]:         sPartyMenuAction_TradeSummaryCancel1,
  [ACTIONS_SPIN_TRADE]:    sPartyMenuAction_TradeSummaryCancel2,
  [ACTIONS_TAKEITEM_TOSS]: sPartyMenuAction_TakeItemTossCancel,
};

/** 1:1 decomp `sPartyMenuActionCounts[]` (data/party_menu.h:727). CONSUMED (batch 3) by
 *  `SetPartyMonSelectionActions` (numActions = counts[action]). */
const sPartyMenuActionCounts: Record<number, number> = {
  [ACTIONS_NONE]:          0,
  [ACTIONS_SWITCH]:        sPartyMenuAction_SummarySwitchCancel.length,
  [ACTIONS_SHIFT]:         sPartyMenuAction_ShiftSummaryCancel.length,
  [ACTIONS_SEND_OUT]:      sPartyMenuAction_SendOutSummaryCancel.length,
  [ACTIONS_ENTER]:         sPartyMenuAction_EnterSummaryCancel.length,
  [ACTIONS_NO_ENTRY]:      sPartyMenuAction_NoEntrySummaryCancel.length,
  [ACTIONS_STORE]:         sPartyMenuAction_StoreSummaryCancel.length,
  [ACTIONS_SUMMARY_ONLY]:  sPartyMenuAction_SummaryCancel.length,
  [ACTIONS_ITEM]:          sPartyMenuAction_GiveTakeItemCancel.length,
  [ACTIONS_MAIL]:          sPartyMenuAction_ReadTakeMailCancel.length,
  [ACTIONS_REGISTER]:      sPartyMenuAction_RegisterSummaryCancel.length,
  [ACTIONS_TRADE]:         sPartyMenuAction_TradeSummaryCancel1.length,
  [ACTIONS_SPIN_TRADE]:    sPartyMenuAction_TradeSummaryCancel2.length,
  [ACTIONS_TAKEITEM_TOSS]: sPartyMenuAction_TakeItemTossCancel.length,
};

/** 1:1 decomp `sFieldMoves[]` (data/party_menu.h:745) = the MOVE_* of each field move,
 *  SAME ORDER as the `sFieldMoves` kebab above. The displayed NAME comes from `gMoveNames[move]`
 *  (1:1 decomp: `DisplaySelectionWindow` → `StringCopy(.., gMoveNames[move])`), NOT from a
 *  hard-coded FR table — that one drifted (ROCK SLIDE instead of ROCK SMASH, SECRET POWER,
 *  MILK DRINK/SOFTBOILED/SWEET SCENT wrong).
 *  gMoveNames = canonical source (move-names.json). */
const sFieldMoveMoveConstants: readonly string[] = [
  'MOVE_CUT', 'MOVE_FLASH', 'MOVE_ROCK_SMASH', 'MOVE_STRENGTH',
  'MOVE_SURF', 'MOVE_FLY', 'MOVE_DIVE', 'MOVE_WATERFALL',
  'MOVE_TELEPORT', 'MOVE_DIG', 'MOVE_SECRET_POWER', 'MOVE_MILK_DRINK',
  'MOVE_SOFT_BOILED', 'MOVE_SWEET_SCENT',
];

/** Name of a field move (index j) via `gMoveNames[move]` — 1:1 decomp. */
function _fieldMoveName(j: number): string {
  const moveId = resolveDecompConstant(sFieldMoveMoveConstants[j] ?? '') ?? 0;
  return gMoveNames[moveId] ?? '';
}

/** Re-render action menu contents (= called on open + after cursor move).
 *  The cursor "▶" is blitted in front of the selected item. 1:1 decomp pattern
 *  Menu_MoveCursor + InitMenuInUpperLeftCorner. */
function _renderActionMenuContents(): void {
  if (_actionWindowId < 0) return;
  // 1:1 decomp DisplaySelectionWindow (party_menu.c:2533):
  //   DrawStdFrameWithCustomTileAndPalette(wid, FALSE, 0x4F, 13) AFTER AddWindow.
  // ⚠️ DrawStdFrame must be called BEFORE FillWindowPixelBuffer + PutWindowTilemap
  // otherwise the frame border does not appear (= visual bug: menu without a frame).
  DrawStdFrameWithCustomTileAndPalette(_actionWindowId, false, 0x4F, 13);

  const numActions = _actionList.length;
  FillWindowPixelBuffer(_actionWindowId, 0x11);  // = palette idx 1 (= white bg)
  PutWindowTilemap(_actionWindowId);
  for (let i = 0; i < numActions; i++) {
    // 1:1 decomp party_menu.c:2556: `if (action >= MENU_FIELD_MOVES) → font color 4`.
    // Our render keeps the same font, but resolves the move name from
    // FIELD_MOVE_NAMES_FR[j] where j = action - MENU_FIELD_MOVES.
    const actionKey = _actionList[i];
    // 1:1 decomp DisplaySelectionWindow (party_menu.c:2557):
    //   AddTextPrinterParameterized4(.., sCursorOptions[actions[i]].text)
    // The label comes from the sCursorOptions table (getString / gMoveNames), no longer from a
    // home-made FR Record: the correct ROM values replace the old hardcode
    // (gText_Take="TAKE" ≠ former FR "PRENDRE" ; gText_Mail="MAIL", FR ROM "LETTRE" ≠ "MAIL").
    const str = sCursorOptions[actionKey]?.text() ?? '';
    const isSelected = i === _actionCursor;
    // Cursor arrow ▶ in front of the selected item at x=0, text at x=8 (= cursorDim).
    if (isSelected) {
      AddTextPrinterParameterized3(
        _actionWindowId, FONT_NORMAL, 0, i * 16 + 1,
        [1, 2, 3] as [number, number, number],
        TEXT_SKIP_DRAW, '▶',
      );
    }
    // 1:1 decomp party_menu.c:2556: fontColorsId = (action >= MENU_FIELD_MOVES) ? 4 : 3.
    // → HM moves (FLY/SURF/CUT…) in BLUE (sFontColorTable[4]), normal actions
    // (SUMMARY/ITEM/SWITCH/GIVE/CANCEL) in grey (sFontColorTable[3]).
    const actionColor = actionKey >= MENU_FIELD_MOVES ? COLOR_ACTION_FIELD_MOVE : COLOR_ACTION_SELECTION;
    AddTextPrinterParameterized3(
      _actionWindowId, FONT_NORMAL, 8, i * 16 + 1,
      actionColor,
      TEXT_SKIP_DRAW, str,
    );
  }
  CopyWindowToVram(_actionWindowId, 3);
}

// ─── BATCH 3 : action list + 1:1 selection window (party_menu.c:2524-2738) ───
// Replaces the old inline _openActionMenu/_spawnActionWindow with the decomp functions.
// Consumes the sPartyMenuActions[]/sPartyMenuActionCounts[] tables (batch 2) + sCursorOptions[].

/** 1:1 decomp SELECTWINDOW_* (include/constants/party_menu.h:129-132). */
const SELECTWINDOW_ACTIONS = 0;
const SELECTWINDOW_ITEM     = 1;
const SELECTWINDOW_MAIL     = 2;
const SELECTWINDOW_MOVES    = 3;

/** 1:1 decomp MAX_MON_MOVES (include/constants/pokemon.h). */
const MAX_MON_MOVES = 4;

/** 1:1 decomp `sItemGiveTakeWindowTemplate` (data/party_menu.h:485). */
const sItemGiveTakeWindowTemplate: WindowTemplate = {
  bg: 2, tilemapLeft: 23, tilemapTop: 13, width: 6, height: 6, paletteNum: 14, baseBlock: 0x39D,
};
/** 1:1 decomp `sMailReadTakeWindowTemplate` (data/party_menu.h:496). */
const sMailReadTakeWindowTemplate: WindowTemplate = {
  bg: 2, tilemapLeft: 21, tilemapTop: 13, width: 8, height: 6, paletteNum: 14, baseBlock: 0x39D,
};
/** 1:1 decomp `sMoveSelectWindowTemplate` (data/party_menu.h:507). */
const sMoveSelectWindowTemplate: WindowTemplate = {
  bg: 2, tilemapLeft: 19, tilemapTop: 11, width: 10, height: 8, paletteNum: 14, baseBlock: 0x2E9,
};

/** 1:1 decomp `AppendToList` (util.c): `list[(*pos)++] = value`. Port: the counter
 *  `numActions` = `list.length` (the array grows; no separate counter). */
function AppendToList(list: number[], value: number): void {
  list.push(value);
}

/** 1:1 decomp `InMultiPartnerRoom` (field_specials.c:1663): TRUE only in the Multi
 *  Partner Room (frontier Battle Tower multi). Non-solo → always FALSE in the ported party
 *  flows (frontier unreachable). Local shim = avoids a top-level frontier import (risk of a
 *  mega-cycle ESM/TDZ, CLAUDE.md R3). */
function InMultiPartnerRoom(): boolean {
  return false;
}

/** 1:1 decomp `InBattlePike` (battle_pike.c:1326): TRUE in a Battle Pike room
 *  (frontier). The real `InBattlePike` lives in battle_pike.ts; local shim here (FALSE in solo)
 *  to avoid the top-level import (risk of a mega-cycle ESM/TDZ, CLAUDE.md R3). */
function InBattlePike(): boolean {
  return false;
}

/** 1:1 decomp `DisplaySelectionWindow` (party_menu.c:2524): creates the selection window
 *  (template by windowType), loads/draws the frame, prints the actions. The RENDER of the
 *  content (text + cursor ▶) stays `_renderActionMenuContents` (manual cursor re-render by
 *  Task_HandleSelectionMenuInput, unchanged in batch 2). Returns the window id. */
function DisplaySelectionWindow(windowType: number): number {
  let windowTemplate: WindowTemplate;
  const numActions = _actionList.length;   // = sPartyMenuInternal->numActions
  switch (windowType) {
    case SELECTWINDOW_ACTIONS:
      // 1:1 :2534 SetWindowTemplateFields(bg2, left19, top=19-numActions*2, w10, h=numActions*2, pal14, base0x2E9).
      windowTemplate = { bg: 2, tilemapLeft: 19, tilemapTop: 19 - numActions * 2, width: 10, height: numActions * 2, paletteNum: 14, baseBlock: 0x2E9 };
      break;
    case SELECTWINDOW_ITEM:
      windowTemplate = { ...sItemGiveTakeWindowTemplate };
      break;
    case SELECTWINDOW_MAIL:
      windowTemplate = { ...sMailReadTakeWindowTemplate };
      break;
    default: // SELECTWINDOW_MOVES
      windowTemplate = { ...sMoveSelectWindowTemplate };
      break;
  }
  // 1:1 :2547-2548 : windowId[0] = AddWindow(&window) ; DrawStdFrameWithCustomTileAndPalette.
  //   AddWindow (NOT InitWindows, which wipes everything = black screen). LoadUserWindowBorderGfx
  //   loads the frame tiles 0x4F/pal13 before the 1st DrawStdFrame (done in
  //   _renderActionMenuContents) — otherwise a menu without a frame.
  _actionWindowId = AddWindow(windowTemplate);
  LoadUserWindowBorderGfx(0, 0x4F, 13 * 16);
  if (windowType === SELECTWINDOW_MOVES) {
    // 1:1 :2549-2550 : SELECTWINDOW_MOVES → just the frame, no text (early return).
    DrawStdFrameWithCustomTileAndPalette(_actionWindowId, false, 0x4F, 13);
    return _actionWindowId;
  }
  // 1:1 :2554-2560 : prints each action (font color 4 if field move, else 3) +
  //   InitMenuInUpperLeftCorner(.., 0, ..) = cursor at the top. Port: _renderActionMenuContents
  //   draws frame + text (sCursorOptions[actions[i]].text) + cursor ▶ ; cursor reset to 0.
  _actionCursor = 0;
  _renderActionMenuContents();
  ScheduleBgCopyTilemapToVram(2);   // 1:1 :2561
  return _actionWindowId;
}

/** 1:1 decomp `SetPartyMonFieldSelectionActions` (party_menu.c:2607): action list of the
 *  field menu — SUMMARY, then 1 entry per field move of the mon, then (outside Battle Pike)
 *  SWITCH if ≥2 mons + MAIL/ITEM, then CANCEL1. Writes `_actionList` (= sPartyMenuInternal->actions,
 *  length = numActions). */
function SetPartyMonFieldSelectionActions(mons: Pokemon[], slotId: number): void {
  // 1:1 :2611-2612 : numActions=0 ; AppendToList(MENU_SUMMARY).
  _actionList = [];
  AppendToList(_actionList, MENU_SUMMARY);
  const mon = mons[slotId];
  // 1:1 :2615-2625 : for each move of the mon, if present in sFieldMoves[] → MENU_FIELD_MOVES+j.
  //   Representation adaptation: move id (u16) → kebab id to match the kebab sFieldMoves (= how
  //   the rest of the port compares moves, cf. pokemon.ts:241 ; the kebab sFieldMoves has 14
  //   entries = decomp j=0..FIELD_MOVES_COUNT-1, without the terminal sentinel).
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    const move = mon.moves[i];   // GetMonData(&mons[slotId], i + MON_DATA_MOVE1)
    if (!move) continue;
    const moveEnum = reverseDecompConstant(move, 'MOVE_');
    if (!moveEnum) continue;
    const moveDexId = moveEnum.replace(/^MOVE_/, '').toLowerCase().replace(/_/g, '');
    for (let j = 0; j < sFieldMoves.length; j++) {
      if (moveDexId === sFieldMoves[j]) {
        AppendToList(_actionList, MENU_FIELD_MOVES + j);
        break;
      }
    }
  }
  // 1:1 :2627-2635 : outside Battle Pike, SWITCH (if mons[1] != SPECIES_NONE) + MAIL/ITEM.
  if (!InBattlePike()) {
    if (mons[1].species !== 0) AppendToList(_actionList, MENU_SWITCH);   // party[1] != SPECIES_NONE (SWITCH)
    if (ItemIsMail(mon.heldItem)) AppendToList(_actionList, MENU_MAIL);   // MON_DATA_HELD_ITEM
    else AppendToList(_actionList, MENU_ITEM);
  }
  AppendToList(_actionList, MENU_CANCEL1);
}

/** 1:1 decomp `SetPartyMonSelectionActions` (party_menu.c:2591): ACTIONS_NONE → field
 *  list (SetPartyMonFieldSelectionActions) ; otherwise copy of sPartyMenuActions[action] (batch 2).
 *  Writes `_actionList` (= sPartyMenuInternal->actions, length = numActions). */
function SetPartyMonSelectionActions(mons: Pokemon[], slotId: number, action: number): void {
  if (action === ACTIONS_NONE) {
    SetPartyMonFieldSelectionActions(mons, slotId);
  } else {
    // 1:1 :2601-2603 : numActions = counts[action] ; actions[i] = sPartyMenuActions[action][i].
    const src = sPartyMenuActions[action] ?? [];
    const count = sPartyMenuActionCounts[action] ?? 0;
    _actionList = [];
    for (let i = 0; i < count; i++) AppendToList(_actionList, src[i]);
  }
}

/** 1:1 decomp `GetPartyMenuActionsType` (party_menu.c:2639): action-list type according to
 *  gPartyMenu.menuType (= _menuType). Solo-reachable cases ported; battle/frontier/union-room/
 *  chooseHalf left as comments (outside the solo flows — the port keeps _menuType =
 *  PARTY_MENU_TYPE_FIELD outside daycare, cf. OpenPartyScreenForItemUse/ForBattleSwitch, batch 7). */
function GetPartyMenuActionsType(mon: Pokemon): number {
  let actionType: number;
  switch (_menuType) {
    case PARTY_MENU_TYPE_FIELD:
      // 1:1 :2646 : multi-partner (non-solo → false) OR egg → ACTIONS_SWITCH ; otherwise
      // ACTIONS_NONE (list populated by SetPartyMonFieldSelectionActions).
      if (InMultiPartnerRoom() === true || mon.isEgg) actionType = ACTIONS_SWITCH;
      else actionType = ACTIONS_NONE;
      break;
    case PARTY_MENU_TYPE_IN_BATTLE:
      // 1:1 :2651 : battle → ACTIONS_SEND_OUT / ACTIONS_SHIFT / ACTIONS_SUMMARY_ONLY.
      actionType = GetPartyMenuActionsTypeInBattle(mon);
      break;
    // case PARTY_MENU_TYPE_CHOOSE_HALF: … (frontier chooseHalf — non-solo)
    case PARTY_MENU_TYPE_DAYCARE:
      // 1:1 :2669 : egg → ACTIONS_SUMMARY_ONLY ; otherwise ACTIONS_STORE.
      actionType = mon.isEgg ? ACTIONS_SUMMARY_ONLY : ACTIONS_STORE;
      break;
    // case PARTY_MENU_TYPE_UNION_ROOM_REGISTER: ACTIONS_REGISTER;         (non-solo)
    // case PARTY_MENU_TYPE_UNION_ROOM_TRADE:    ACTIONS_TRADE;            (non-solo)
    // case PARTY_MENU_TYPE_SPIN_TRADE:          ACTIONS_SPIN_TRADE;       (non-solo)
    // case PARTY_MENU_TYPE_STORE_PYRAMID_HELD_ITEMS: ACTIONS_TAKEITEM_TOSS; (frontier — non-solo)
    // The others (CONTEST/CHOOSE_MON/MULTI_SHOWCASE/MOVE_RELEARNER/MINIGAME) exit
    // immediately on selection → no action list (default ACTIONS_NONE).
    default:
      actionType = ACTIONS_NONE;
      break;
  }
  return actionType;
}

/** 1:1 decomp `CreateSelectionWindow` (party_menu.c:2696): (re)builds the action menu of the
 *  current mon. Solo: always the menuType != STORE_PYRAMID_HELD_ITEMS branch → returns TRUE
 *  (window created). The pyramid branch (FALSE → Task_UpdateHeldItemSprite) is non-solo. */
function CreateSelectionWindow(taskId: number): boolean {
  void taskId;   // 1:1: taskId is only used by the pyramid branch (non-solo, not ported).
  const mon = gPlayerParty[_slotId];   // &gPlayerParty[gPartyMenu.slotId]
  // 1:1 :2701 GetMonNickname(mon, gStringVar1) : nick buffer — not needed here, the port's
  //   PARTY_MSG_DO_WHAT_WITH_MON message (gText_DoWhatWithPokemon) is static (no {STR_VAR_1}).
  // 1:1 :2702 PartyMenuRemoveWindow(&windowId[1]) : removes the old message window BEFORE
  //   drawing the menu — the order is CRITICAL: the CHOOSE_MON msgbox (21 tiles + frame →
  //   clear up to x=23) overlaps the action menu (x≥19) ; removing it AFTER
  //   DisplaySelectionWindow punched a hole in the bottom-left corner of the menu (user bug 2026-07-17).
  if (_msgWid >= 0) {
    ClearStdWindowAndFrame(_msgWid, false);
    CopyWindowToVram(_msgWid, 3);
    RemoveWindow(_msgWid);
    _msgWid = -1;
  }
  // 1:1 :2703-2708 solo branch (menuType != PARTY_MENU_TYPE_STORE_PYRAMID_HELD_ITEMS) :
  SetPartyMonSelectionActions(gPlayerParty, _slotId, GetPartyMenuActionsType(mon));
  _actionSubMenu = 'mon';
  _phase = 'action_menu';
  DisplaySelectionWindow(SELECTWINDOW_ACTIONS);
  _drawMsg();   // = DisplayPartyMenuStdMessage(PARTY_MSG_DO_WHAT_WITH_MON)
  return true;
}

/** 1:1 decomp `Task_TryCreateSelectionWindow` (party_menu.c:2731): creates the window then hands
 *  over to Task_HandleSelectionMenuInput. Port: `data[0]=0xFF` (cursor sentinel) +
 *  `func = Task_HandleSelectionMenuInput` are taken over by `_phase='action_menu'` (set by
 *  CreateSelectionWindow ; Task_PartyMenu_HandleInput branches to Task_HandleSelectionMenuInput). */
function Task_TryCreateSelectionWindow(taskId: number): void {
  CreateSelectionWindow(taskId);
}

/** Entry point of the action menu (A on a mon) — thin wrapper 1:1:
 *  `HandleChooseMonSelection` default (party_menu.c:1361) = `PlaySE(SE_SELECT)` +
 *  `Task_TryCreateSelectionWindow`. Also called on return from the summary (Task_TryCreateSelectionWindow,
 *  party_menu.c:2794) and by CursorCb_Cancel2 (party_menu.c:3489) with playSe=false: the SE is
 *  already played by the dispatch / not replayed on reopen. */
function _openActionMenu(rt: ReturnType<typeof getRuntime>, playSe = true): void {
  if (!rt) return;
  if (playSe) PlaySE(5);   // SE_SELECT
  Task_TryCreateSelectionWindow(_inputTaskId >= 0 ? _inputTaskId : 0);
}

// ─── ITEM submenu (CursorCb_Item cascade) — 1:1 decomp party_menu.c ───────
// ACTIONS_ITEM = {MENU_GIVE, MENU_TAKE_ITEM, MENU_CANCEL2} (GIVE/TAKE/CANCEL).
// TAKE + CANCEL ported here ; GIVE (bag-give CB2 cascade) = next batch.

/** Removes the window of the item submenu (1:1 PartyMenuRemoveWindow ×2). */
function _removeActionWindow(): void {
  if (_actionWindowId >= 0) {
    ClearStdWindowAndFrame(_actionWindowId, false);
    CopyWindowToVram(_actionWindowId, 3);
    RemoveWindow(_actionWindowId);
    _actionWindowId = -1;
  }
}

/** 1:1 decomp `CursorCb_Item` (party_menu.c:3074): replaces the mon action menu
 *  with the ACTIONS_ITEM item submenu + DO_WHAT_WITH_ITEM message.
 *  SE_SELECT already played by the dispatch. */
// NB signature: the CursorCb_* take `taskId: number` (1:1 TaskFunc decomp) even when the
// port does not use it — the state lives in the module globals (_slotId/_actionList…),
// not in gTasks[taskId].data. `noUnusedParameters` is off → unused param = tsc OK.
function CursorCb_Item(taskId: number): void {
  // 1:1 :3077-3078 PartyMenuRemoveWindow(windowId[0]) + windowId[1]: removes the selection
  //   window (the message window is removed+redrawn by _drawMsg).
  _removeActionWindow();
  // 1:1 :3079 SetPartyMonSelectionActions(gPlayerParty, slotId, ACTIONS_ITEM) → batch 2
  //   sPartyMenuActions[ACTIONS_ITEM] = {MENU_GIVE, MENU_TAKE_ITEM, MENU_CANCEL2} (GIVE/TAKE/CANCEL).
  SetPartyMonSelectionActions(gPlayerParty, _slotId, ACTIONS_ITEM);
  _actionSubMenu = 'item';
  _phase = 'action_menu';
  // 1:1 :3080 DisplaySelectionWindow(SELECTWINDOW_ITEM) : ⚠️ window at left23/w6/base0x39D
  //   (≠ the old render that reused the ACTIONS template left19/w10) — follows the DECOMP.
  DisplaySelectionWindow(SELECTWINDOW_ITEM);
  // 1:1 :3081 DisplayPartyMenuStdMessage(PARTY_MSG_DO_WHAT_WITH_ITEM) (subMenu 'item').
  _drawMsg();
}

/** 1:1 decomp `TryTakeMonItem` (party_menu.c:1813): removes the held item to the
 *  bag. Returns 0 (holds nothing) / 1 (bag full) / 2 (taken). */
function TryTakeMonItem(mon: Pokemon): number {
  const item = mon.heldItem;
  if (!item) return 0;                                          // ITEM_NONE
  if (AddBagItem(GetBagItemKey(item), 1) === false) return 1;  // bag full (BAG key, cf. GetBagItemKey)
  mon.heldItem = 0;                                             // SetMonData(HELD_ITEM, ITEM_NONE)
  return 2;
}

/** 1:1 decomp `CursorCb_TakeItem` (party_menu.c:3273): TAKE the held item →
 *  bag + message per result, then refresh the icon + back to choose-mon.
 *  SE_SELECT already played by the dispatch. */
function CursorCb_TakeItem(taskId: number): void {
  const mon = _slotMon(_slotId);
  if (!mon) return;
  const item = mon.heldItem;  // captured BEFORE TryTakeMonItem (1:1: item read first)
  _removeActionWindow();
  let msg: string;
  switch (TryTakeMonItem(mon)) {
    case 0:  // 1:1 :3284 holds nothing → gText_PkmnNotHolding ("{nick} isn't holding anything.")
      // 1:1 FULL decomp text (final {PAUSE_UNTIL_PRESS} rendered by the printer).
      msg = _preparePartyMsg(getString('gText_PkmnNotHolding') || '', mon.nickname);
      break;
    case 1:  // 1:1 :3289 bag full → BufferBagFullCantTakeItemMessage
      msg = _preparePartyMsg(getString('gText_BagFullCouldNotRemoveItem') || '');
      break;
    default: // 2 = taken → DisplayTookHeldItemMessage ("Received the {item} from {nick}.")
      msg = _preparePartyMsg(getString('gText_ReceivedItemFromPkmn') || '',
        mon.nickname, GetItemName(item));
      break;
  }
  // 1:1 decomp Task_UpdateHeldItemSprite: refresh the held-item icon of the slot
  // (= disappears if the item was taken).
  _updatePartyMonHeldItem(_slotId);
  _itemUsedMsgText = msg;
  _actionList = [];
  _actionCursor = 0;
  _actionSubMenu = 'mon';
  _phase = 'helditem_msg';
  _drawMsg();
}

/** 1:1 decomp `CursorCb_Cancel2` (party_menu.c:3482): CANCEL of the item submenu
 *  → rebuilds the mon action menu (GetPartyMenuActionsType = ACTIONS_NONE →
 *  field actions). SE_SELECT already played by the dispatch (→ playSe=false). */
function CursorCb_Cancel2(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  _removeActionWindow();
  _openActionMenu(rt, false);
}

/** 1:1 decomp `CursorCb_Give` (party_menu.c:3086): exitCallback =
 *  CB2_SelectBagItemToGive (opens the bag in "give to a mon" mode) + close.
 *  DEBT (next batch): the bag-give cascade (CB2_SelectBagItemToGive →
 *  GoToBagMenu(ITEMMENULOCATION_PARTY) → CB2_GiveHoldItem → GiveItemToMon)
 *  requires the CB2 handoff party↔bag in give mode. Stays on the submenu while
 *  waiting for this wire. */
function CursorCb_Give(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp `CursorCb_Give` (party_menu.c:3086): exitCallback = CB2_SelectBagItemToGive,
  // Task_ClosePartyMenu. We PERSIST the receiving slot + the field-return savedCallback
  // (the teardown resets _slotId=0 ; GoToBagMenu will overwrite savedCallback).
  _giveHoldItemSlot = _slotId;
  _giveReturnCb = rt.gMain.savedCallback ?? null;
  _removeActionWindow();
  _partyTransientExitCb = CB2_SelectBagItemToGive;
  ClosePartyScreen();  // = Task_ClosePartyMenu (close handoff → CB2_SelectBagItemToGive)
}

/** 1:1 decomp `CB2_SelectBagItemToGive` (party_menu.c:3093): opens the bag in
 *  "give to a mon" mode (ITEMMENULOCATION_PARTY) with exitCallback = CB2_GiveHoldItem. */
function CB2_SelectBagItemToGive(): void {
  GoToBagMenu(ITEMMENULOCATION_PARTY, POCKETS_COUNT, CB2_GiveHoldItem);
}

/** 1:1 decomp `CB2_GiveHoldItem` (party_menu.c:3100): return from the bag. Reads
 *  gSpecialVar.ItemId (chosen item). 0 = cancelled → reopen choose-mon. Otherwise gives
 *  the item (GiveItemToMon + RemoveBagItem) then reopen + message "X was given the Y to hold."
 *  DEBT 2b: already-holding (Task_SwitchHoldItemsPrompt) / mail = deferred. */
function CB2_GiveHoldItem(): void {
  const rt = getRuntime();
  if (!rt) return;
  const item = (gSpecialVar.ItemId as number) | 0;
  const slot = _giveHoldItemSlot;
  const mon = slot >= 0 ? gPlayerParty[slot] : undefined;
  if (item === 0 || !mon || mon.species === 0) {
    _reopenPartyForGive(null);              // cancelled / invalid → reopen without giving
    return;
  }
  if (mon.heldItem !== 0) {
    // 1:1 :3111 already-holding → reopen + Task_SwitchHoldItemsPrompt (swap Yes/No).
    _giveOldItem = mon.heldItem;   // sPartyMenuItemId
    _giveNewItem = item;            // gSpecialVar_ItemId
    _reopenPartyForSwitch();
    return;
  }
  // 1:1 Task_GiveHoldItem (party_menu.c:3133): GiveItemToMon + DisplayGaveHeldItem
  // Message + RemoveBagItem.
  GiveItemToMon(mon, item);
  RemoveBagItem(GetBagItemKey(item), 1);  // BAG key (TM/HM enum-numbered → move-named)
  const msg = _preparePartyMsg(getString('gText_PkmnWasGivenItem') || '',
    mon.nickname, GetItemName(item));
  _reopenPartyForGive(msg);
}

/** 1:1 decomp `GiveItemToMon` (party_menu.c:1799): mail → GiveMailToMonByItemId
 *  (allocates the mail slot, fails if full → return) ; then SetMonData(HELD_ITEM). */
function GiveItemToMon(mon: Pokemon, item: number): void {
  if (ItemIsMail(item)) {
    if (GiveMailToMonByItemId(mon, item) === MAIL_NONE) return;  // mail bag full → give up
  }
  mon.heldItem = item;
}

/** Reopens the party menu after the bag round-trip (1:1 decomp `InitPartyMenu(
 *  KEEP_PARTY_LAYOUT, …, Task_GiveHoldItem, gPartyMenu.exitCallback)`). Restores the
 *  receiving slot + the field-return savedCallback. `msg` (≠ null) = message
 *  "X was given the Y to hold." shown on reopen via the 'helditem_msg' phase. Same
 *  reopen pattern as `OpenPartyScreenForItemUse`. */
function _reopenPartyMenuCore(): void {
  _slotId = _giveHoldItemSlot >= 0 ? _giveHoldItemSlot : 0;
  _menuType = PARTY_MENU_TYPE_FIELD;  // GIVE round-trip = field flow only
  _partyAction = PARTY_ACTION_CHOOSE_MON;
  _giveHoldItemSlot = -1;
  const returnCb = _giveReturnCb;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = returnCb ?? null;
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => { console.error('[party-screen] reopen-give preload failed', e); });
}

/** Reopen + message "X was given the Y to hold." (1:1 Task_GiveHoldItem). */
function _reopenPartyForGive(msg: string | null): void {
  _pendingGiveMessage = msg;
  _reopenPartyMenuCore();
}

/** Reopen + swap prompt (1:1 Task_SwitchHoldItemsPrompt — the mon already holds an item). */
function _reopenPartyForSwitch(): void {
  _pendingSwitchPrompt = true;
  _reopenPartyMenuCore();
}

/** 1:1 decomp `Task_SwitchHoldItemsPrompt`→`Task_SwitchItemsYesNo` (party_menu.c:3146):
 *  DisplayAlreadyHoldingItemSwitchMessage("X is already holding one Y. Would you like to switch the two items?")
 *  + PartyMenuDisplayYesNoMenu. */
function _showSwitchHoldItemsPrompt(): void {
  const mon = gPlayerParty[_slotId];
  _itemUsedMsgText = (getString('gText_PkmnAlreadyHoldingItemSwitch') || '')
    .replace('{STR_VAR_1}', mon?.nickname ?? '')
    .replace('{STR_VAR_2}', GetItemName(_giveOldItem))
    .replace(/\\p/g, ' ').replace(/\{[^}]*\}/g, '').replace(/\\n/g, '\n');
  _phase = 'switch_items_yesno';
  _drawMsg();
  PartyMenuDisplayYesNoMenu();
}

// ═══════════════════════════════════════════════════════════════════════════
// GIVE-FROM-BAG (#12) — give a BAG item to a mon (bag→party).
// 1:1 decomp party_menu.c:5359-5528. Entry from item_menu.c:ItemMenu_Give
// (gBagMenu->newScreenCallback = CB2_ChooseMonToGiveItem ; Task_FadeAndCloseBagMenu).
// REUSES the GIVE infra (GiveItemToMon, _showSwitchHoldItemsPrompt, phase
// 'switch_items_yesno') ; only the CONTINUATION changes: close→bag via the shared
// phase 'item_used_msg' (instead of back to choose-mon), routed by _giveFromBag.
// ═══════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `CB2_ChooseMonToGiveItem` (party_menu.c:5359):
 *    InitPartyMenu(FIELD, SINGLE, PARTY_ACTION_GIVE_ITEM, FALSE,
 *                  PARTY_MSG_GIVE_TO_WHICH_MON, Task_HandleChooseMonInput, CB2_ReturnToBagMenu);
 *    gPartyMenu.bagItem = gSpecialVar_ItemId;
 *  (Battle Pyramid bag not ported → always CB2_ReturnToBagMenu.) */
export function CB2_ChooseMonToGiveItem(): void {
  _partyBagItem = (gSpecialVar.ItemId as number) | 0;   // 1:1 gPartyMenu.bagItem
  OpenPartyScreenForGiveItem(CB2_ReturnToBagMenu);
}

/** Opens the party menu in GIVE_ITEM mode (« Give to which POKéMON? »). Same
 *  pattern as OpenPartyScreenForItemUse but PARTY_ACTION_GIVE_ITEM + the
 *  _giveFromBag flag (routes the continuation to close→bag). */
function OpenPartyScreenForGiveItem(returnBagCb: CB2Callback): void {
  if (_isOpen) return;
  _partyAction = PARTY_ACTION_GIVE_ITEM;
  _giveFromBag = true;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = returnBagCb;
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => { console.error('[party-screen] give-item preload failed', e); });
}

// ─── MAIL gift from the MAILBOX (player_pc.c Mailbox_Give) ─────
// 1:1 decomp `ChooseMonToGiveMailFromMailbox` (party_menu.c:5540) + TryGiveMail
// ToSelectedMon (:5545). Index of the mail = slot gSaveBlock1Ptr.mail[PARTY_SIZE
// + mailboxIndex] ; the decomp derives it from gPlayerPCItemPageInfo (itemsAbove +
// PARTY_SIZE + cursorPos). Adaptation: the mailbox index is passed by player_pc.ts
// (bridge) because our MAILBOX has its own selection.
let _mailboxGiveIndex = 0;

/** 1:1 decomp `void ChooseMonToGiveMailFromMailbox(void)` (party_menu.c:5540):
 *    InitPartyMenu(FIELD, SINGLE, PARTY_ACTION_GIVE_MAILBOX_MAIL, FALSE,
 *                  PARTY_MSG_GIVE_TO_WHICH_MON, Task_HandleChooseMonInput,
 *                  Mailbox_ReturnToMailListAfterDeposit);
 *  `mailboxIndex` = index of the mail in the mailbox (0-based) ; `returnCb` =
 *  Mailbox_ReturnToMailListAfterDeposit (player_pc.ts, reopens the mailbox). */
export function ChooseMonToGiveMailFromMailbox(mailboxIndex: number, returnCb: CB2Callback): void {
  _mailboxGiveIndex = mailboxIndex | 0;
  OpenPartyScreenForGiveMailboxMail(returnCb);
}

/** Opens the party menu in GIVE_MAILBOX_MAIL mode (« Give to which POKéMON? »),
 *  savedCallback = returnCb (return to mailbox). Same scaffolding as GIVE_ITEM but
 *  action GIVE_MAILBOX_MAIL (the selection dispatch routes → TryGiveMailToSelectedMon). */
function OpenPartyScreenForGiveMailboxMail(returnCb: CB2Callback): void {
  if (_isOpen) return;
  _partyAction = PARTY_ACTION_GIVE_MAILBOX_MAIL;
  _giveFromBag = false;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = returnCb;
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => { console.error('[party-screen] give-mailbox-mail preload failed', e); });
}

/** 1:1 decomp `static void TryGiveMailToSelectedMon(u8 taskId)` (party_menu.c:5545):
 *    mail = &gSaveBlock1Ptr->mail[itemsAbove + PARTY_SIZE + cursorPos];
 *    if (GetMonData(mon, MON_DATA_HELD_ITEM) != ITEM_NONE)
 *        DisplayPartyMenuMessage(gText_PkmnHoldingItemCantHoldMail, TRUE);
 *    else { GiveMailToMon(mon, mail); ClearMail(mail);
 *           DisplayPartyMenuMessage(gText_MailTransferredFromMailbox, TRUE); }
 *    → Task_UpdateHeldItemSpriteAndClosePartyMenu (= phase 'item_used_msg' :
 *      A/B closes the party menu → savedCallback = return to mailbox). */
function TryGiveMailToSelectedMon(): void {
  const mon = gPlayerParty[_slotId];
  if (!mon) return;
  const mail = gSaveBlock1Ptr.mail[PARTY_SIZE + _mailboxGiveIndex]; // mailbox slot (6 + idx)
  if (mon.heldItem !== 0) {
    // 1:1 :5551 gText_PkmnHoldingItemCantHoldMail — the mon already holds an item.
    _itemUsedMsgText = _preparePartyMsg(getString('gText_PkmnHoldingItemCantHoldMail') || '');
  } else {
    // 1:1 :5555-5557 GiveMailToMon + ClearMail + transfer message.
    if (mail) { GiveMailToMon(mon, mail); ClearMail(mail); }
    _updatePartyMonHeldItem(_slotId);  // 1:1 ScheduleBgCopyTilemapToVram + refresh sprite
    _itemUsedMsgText = _preparePartyMsg(getString('gText_MailTransferredFromMailbox') || '');
  }
  _phase = 'item_used_msg';
  _drawMsg();
}

/** 1:1 decomp `CB2_ReturnToBagMenu` (party_menu.c:4276):
 *    GoToBagMenu(ITEMMENULOCATION_LAST, POCKETS_COUNT, NULL);
 *  (LAST = restores the bag pocket/cursor as they were.) */
function CB2_ReturnToBagMenu(): void {
  GoToBagMenu(ITEMMENULOCATION_LAST, POCKETS_COUNT, null);
}

/** 1:1 decomp `TryGiveItemOrMailToSelectedMon` (party_menu.c:5366), called on A
 *  on a mon in GIVE_ITEM mode. Depending on the item ALREADY held by the mon:
 *    - none           → GiveItemOrMailToSelectedMon (gives directly).
 *    - a MAIL          → DisplayItemMustBeRemovedFirstMessage (refusal).
 *    - another item   → swap prompt (phase 'switch_items_yesno'). */
function TryGiveItemOrMailToSelectedMon(): void {
  const mon = gPlayerParty[_slotId];
  const held = mon ? mon.heldItem : 0;    // 1:1 sPartyMenuItemId = MON_DATA_HELD_ITEM
  _giveOldItem = held;
  if (held === 0) {
    GiveItemOrMailToSelectedMon();
  } else if (ItemIsMail(held)) {
    DisplayItemMustBeRemovedFirstMessage();
  } else {
    // 1:1 :5379 DisplayAlreadyHoldingItemSwitchMessage + Task_SwitchItemsFromBagYesNo.
    _giveNewItem = _partyBagItem;
    _showSwitchHoldItemsPrompt();   // phase 'switch_items_yesno' (continuation via _giveFromBag).
  }
}

/** 1:1 decomp `GiveItemOrMailToSelectedMon` (party_menu.c:5384): MAIL → remove from
 *  the bag + close the party menu toward CB2_WriteMailToGiveMonFromBag (opens the writing
 *  easy-chat) ; otherwise → GiveItemToSelectedMon. */
function GiveItemOrMailToSelectedMon(): void {
  if (ItemIsMail(_partyBagItem)) {
    RemoveItemToGiveFromBag(_partyBagItem);
    _partyTransientExitCb = CB2_WriteMailToGiveMonFromBag;
    ClosePartyScreen();  // = Task_ClosePartyMenu (handoff → CB2_WriteMailToGiveMonFromBag)
  } else {
    GiveItemToSelectedMon();
  }
}

/** 1:1 decomp `RemoveItemToGiveFromBag` (party_menu.c:5522): GIVE_PC_ITEM never
 *  reached (unused) → RemoveBagItem. */
function RemoveItemToGiveFromBag(item: number): void {
  RemoveBagItem(GetBagItemKey(item), 1);  // BAG key (TM/HM enum-numbered → move-named)
}

/** 1:1 decomp `ReturnGiveItemToBagOrPC` (party_menu.c:5532): GIVE_ITEM → AddBagItem. */
function ReturnGiveItemToBagOrPC(item: number): boolean {
  return AddBagItem(GetBagItemKey(item), 1);  // BAG key (TM/HM enum-numbered → move-named)
}

// Gate state for opening the easy-chat from CB2_WriteMailToGiveMonFromBag
// (web adaptation: async gfx loading before the synchronous init of DoEasyChatScreen).
let _mailWriteGateState = 0;

/** 1:1 decomp `CB2_WriteMailToGiveMonFromBag` (party_menu.c:5423): gives the mail
 *  to the mon (allocates the mail slot) then DoEasyChatScreen(MAIL, mail.words, return).
 *  Gate: we wait for the easy-chat gfx preload before the sync init (otherwise freeze). */
function CB2_WriteMailToGiveMonFromBag(): void {
  const mon = gPlayerParty[_slotId];
  if (!mon) return;
  if (_mailWriteGateState === 0) {
    GiveItemToMon(mon, _partyBagItem);            // allocates mon.mail (slot)
    _mailWriteGateState = 1;
    const mailId = mon.mail;                       // GetMonData(MON_DATA_MAIL)
    void easyChatGfxReady().then(() => {
      _mailWriteGateState = 0;
      DoEasyChatScreen(
        EASY_CHAT_TYPE_MAIL,
        gSaveBlock1Ptr.mail[mailId].words,
        CB2_ReturnToPartyOrBagMenuFromWritingMail,
        EASY_CHAT_PERSON_DISPLAY_NONE,
      );
    });
  }
  // state 1: gfx loading → we wait (this CB2 re-fires until the DoEasyChatScreen swap).
}

/** 1:1 decomp `CB2_ReturnToPartyOrBagMenuFromWritingMail` (party_menu.c:5436):
 *  cancelled (Result==0) → take the mail back from the mon + return it to the bag + back to the bag ;
 *  written → reopen the party menu + message "X was given the MAIL to hold.". */
function CB2_ReturnToPartyOrBagMenuFromWritingMail(): void {
  const mon = gPlayerParty[_slotId];
  if (!mon) return;
  const item = mon.heldItem;  // GetMonData(MON_DATA_HELD_ITEM) = the mail given
  if (gSpecialVar.Result === 0) {
    // Writing cancelled: take the mail back, put it back in the bag.
    TakeMailFromMon(mon);
    mon.heldItem = _giveOldItem;  // SetMonData(HELD_ITEM, sPartyMenuItemId = old item)
    if (_giveOldItem !== 0) RemoveBagItem(GetBagItemKey(_giveOldItem), 1);  // BAG key
    ReturnGiveItemToBagOrPC(item);  // returns the mail to the bag
    const rt = getRuntime();
    rt?.SetMainCallback2((_giveReturnCb ?? null) as never);
  } else {
    // Mail written: reopen the party + message "X was given the MAIL to hold." (1:1
    // Task_DisplayGaveMailFromBagMessage → DisplayGaveHeldItemMessage, sPartyMenuItemId=0).
    const mon2 = gPlayerParty[_slotId];
    const msg = _preparePartyMsg(getString('gText_PkmnWasGivenItem') || '',
      mon2?.nickname ?? '', GetItemName(_partyBagItem));
    _reopenPartyForGive(msg);
  }
}

/** 1:1 decomp `GiveItemToSelectedMon` (party_menu.c:5398): DisplayGaveHeldItem
 *  Message("X was given the Y to hold.") + GiveItemToMon + RemoveBagItem → close→bag. */
function GiveItemToSelectedMon(): void {
  const mon = gPlayerParty[_slotId];
  const item = _partyBagItem;
  if (!mon) return;
  // 1:1 DisplayGaveHeldItemMessage (gText_PkmnWasGivenItem = "X was given the Y to hold.").
  _itemUsedMsgText = _preparePartyMsg(getString('gText_PkmnWasGivenItem') || '',
    mon.nickname, GetItemName(item));
  GiveItemToMon(mon, item);
  RemoveBagItem(GetBagItemKey(item), 1);  // BAG key (TM/HM enum-numbered → move-named)
  _updatePartyMonHeldItem(_slotId);   // 1:1 UpdatePartyMonHeldItemSprite
  _phase = 'item_used_msg';           // A/B → Task_UpdateHeldItemSpriteAndClosePartyMenu (close→bag).
  _drawMsg();
}

/** 1:1 decomp `DisplayItemMustBeRemovedFirstMessage` (party_menu.c:5515):
 *    "MAIL must be removed before holding an item." → close→bag. */
function DisplayItemMustBeRemovedFirstMessage(): void {
  _itemUsedMsgText = _preparePartyMsg(getString('gText_RemoveMailBeforeItem') || '');
  _phase = 'item_used_msg';
  _drawMsg();
}

/** 1:1 decomp `CursorCb_Cancel1` (party_menu.c:3062-3072): closes the action menu
 *  and returns to the mon choice.
 *    PlaySE(SE_SELECT);                                     ← played by the dispatch
 *    PartyMenuRemoveWindow(&windowId[0]);   → _actionWindowId (selection window)
 *    PartyMenuRemoveWindow(&windowId[1]);   → message window (handled by _drawMsg)
 *    if (DAYCARE) DisplayPartyMenuStdMessage(CHOOSE_MON_2) else (CHOOSE_MON);  → _drawMsg
 *    gTasks[taskId].func = Task_HandleChooseMonInput;       → _phase = 'open'
 *  (_drawMsg handles the DAYCARE variant = gText_ChoosePokemon2, cf. party_menu.ts:1417.) */
function CursorCb_Cancel1(taskId: number): void {
  if (_actionWindowId >= 0) {
    // 1:1 decomp PartyMenuRemoveWindow: clear frame border before remove.
    ClearStdWindowAndFrame(_actionWindowId, false);
    CopyWindowToVram(_actionWindowId, 3);
    RemoveWindow(_actionWindowId);
    _actionWindowId = -1;
  }
  _actionList = [];
  _actionCursor = 0;
  _phase = 'open';
  // Re-render dialog with "Choose a POKéMON." after closing the action menu.
  _drawMsg();
}

// ─── SWITCH option: swap of 2 mons (1:1 decomp party_menu.c) ──────────
// INCREMENT 1: 1:1 data/SE/flow layer (CursorCb_Switch + SwitchSelectedMons
// + SwitchPartyMon + FinishTwoMonAction). The slide anim (Task_SlideSelectedSlots
// *) = INCREMENT 2: here the swap is applied immediately (final state
// IDENTICAL to the decomp, without the sliding transition). NOT a half-port: the
// decomp itself separates SwitchPartyMon (data) from the Task_Slide* (visual).

/** 1:1 decomp `CursorCb_Switch` (party_menu.c:2797-2807). SE_SELECT already
 *  played on A press in Task_HandleSelectionMenuInput (= PlaySE 1:1). */
function CursorCb_Switch(taskId: number): void {
  _partyAction = PARTY_ACTION_SWITCH;
  // 1:1 PartyMenuRemoveWindow(selection) + PartyMenuRemoveWindow(doWhat):
  // our action window (+ msg window via _drawMsg which removes the old one).
  if (_actionWindowId >= 0) {
    ClearStdWindowAndFrame(_actionWindowId, false);
    CopyWindowToVram(_actionWindowId, 3);
    RemoveWindow(_actionWindowId);
    _actionWindowId = -1;
  }
  _actionList = [];
  _actionCursor = 0;
  _phase = 'open';
  AnimatePartySlot(_slotId, 1);          // 1:1 :2804
  _slotId2 = _slotId;                    // 1:1 :2805 (1st mon remembered)
  _drawMsg();                            // 1:1 DisplayPartyMenuStdMessage(MOVE_TO_WHERE)
}

/** 1:1 decomp `SwitchMenuBoxSprites` (party_menu.c:2995-3014): swaps the
 *  2 sprite ids AND their x/y/x2/y2 (the sprites visually follow the data
 *  swap). Adapted to our 2-sprites/box model (pokeball + icon) ;
 *  item/status are rendered in the slot window (redrawn by _drawSlot). */
function _switchMenuBoxSprites(arr: number[], i: number, j: number): void {
  const rt = getRuntime();
  const a = arr[i], b = arr[j];
  arr[i] = b; arr[j] = a;
  if (!rt) return;
  const sa = rt.gSprites[arr[i]];   // = ex-b
  const sb = rt.gSprites[arr[j]];   // = ex-a
  if (!sa || !sb) return;
  const x1 = sa.x, y1 = sa.y, x2 = sa.x2, y2 = sa.y2;
  sa.x = sb.x; sa.y = sb.y; sa.x2 = sb.x2; sa.y2 = sb.y2;
  sb.x = x1; sb.y = y1; sb.x2 = x2; sb.y2 = y2;
}

/** 1:1-NET decomp `SwitchMenuBoxSprites(&menuBoxes[0]->monSpriteId,
 *  &menuBoxes[1]->monSpriteId)` (party_menu.c:3033). Decomp: the icon sprite
 *  OWNS its graphic (CreateMonIcon allocates its own tiles) → swapping the
 *  ids moves the icon WITH the mon. OUR model: the icon is SLOT-PINNED —
 *  `_updateMonIconFrame(slot)` forces `oam.tileId =
 *  slot*ICON_TILES_PER_SLOT` on EACH frame (party-screen.ts:1182-1183) and the
 *  objVram graphic + the obj palette are loaded at an offset indexed by
 *  SLOT (:980/:992). So swapping the sprite ids moves NOTHING (re-pinned to the
 *  slot the next instant). The NET equivalent of the decomp swap = swapping the
 *  icon's SLOT-OWNED state: the slot's objVram tiles + obj palette +
 *  anim counters. (Bug A/B 2026-05-19: without it, "the sprite doesn't change,
 *  the palette does" — the icon stayed frozen at the slot.) */
function _switchSlotIconGraphics(s1: number, s2: number): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1) Tiles objVram : ICON_TILES_PER_SLOT*32 = 1024 bytes / slot.
  const BYTES_PER_SLOT = ICON_TILES_PER_SLOT * 32;
  const off1 = (ICON_OBJ_TILE_OFFSET / 32 + s1 * ICON_TILES_PER_SLOT) * 32;
  const off2 = (ICON_OBJ_TILE_OFFSET / 32 + s2 * ICON_TILES_PER_SLOT) * 32;
  const vram = rt.gba.objVram;
  const tmp1 = new Uint8Array(BYTES_PER_SLOT);
  const tmp2 = new Uint8Array(BYTES_PER_SLOT);
  for (let k = 0; k < BYTES_PER_SLOT; k++) { tmp1[k] = vram[off1 + k]; tmp2[k] = vram[off2 + k]; }
  for (let k = 0; k < BYTES_PER_SLOT; k++) { vram[off1 + k] = tmp2[k]; vram[off2 + k] = tmp1[k]; }
  // 2) OBJ palette of the slot (bank ICON_OBJ_PAL_BASE+slot, 16 entries u16 @
  //    gPlttBuffer[256 + bank*16]). Swap Unfaded AND Faded (1:1 LoadPalette).
  const p1 = 256 + (ICON_OBJ_PAL_BASE + s1) * 16;
  const p2 = 256 + (ICON_OBJ_PAL_BASE + s2) * 16;
  for (const buf of [rt.gPlttBufferUnfaded, rt.gPlttBufferFaded]) {
    for (let i = 0; i < 16; i++) {
      const a = buf.get(p1 + i);
      buf.set(p1 + i, buf.get(p2 + i));
      buf.set(p2 + i, a);
    }
  }
  // 3) Idle anim counters of the slot (follow the mon → consistent frame).
  const swap = (arr: number[]) => { const t = arr[s1]; arr[s1] = arr[s2]; arr[s2] = t; };
  swap(_iconAnimDelay); swap(_iconAnimCmdIdx);
}

/** 1:1 decomp `SwitchPartyMon` (party_menu.c:3016-3035): swap mon1 ↔ mon2
 *  in gPlayerParty (= gSaveBlock1Ptr.playerParty) + SwitchMenuBoxSprites (pokeball +
 *  icon ; item/status = window, redrawn). */
function SwitchPartyMon(): void {
  // 1:1 decomp SwitchPartyMon (party_menu.c:3025-3030): swaps the CONTENT of the 2
  // gPlayerParty slots (the SOURCE). The block1.playerParty facade (views over the
  // slot objects) reflects the swap automatically.
  SwitchPartyMonSlots(_slotId, _slotId2);
  _switchMenuBoxSprites(_pokeballOamBySlot, _slotId, _slotId2);  // 1:1 :3031
  // ROOT CAUSE (bug A/B 2026-05-19): the decomp does
  // `SwitchMenuBoxSprites(&menuBoxes[0]->monSpriteId, &menuBoxes[1]->
  // monSpriteId)` (party_menu.c:3033) because there the sprite OWNS its
  // graphic. In OUR port the icon is SLOT-PINNED: `_setIconFrame(slot)`
  // (party-screen.ts:1177-1184) forces `oam.tileId = slot*ICON_TILES_PER_
  // SLOT` on EACH frame for `_iconOamBySlot[slot]` → the icon shown at a
  // slot = ALWAYS objVram[slot region], whatever sprite is there. So swapping
  // the sprite ids (`_switchMenuBoxSprites(_iconOamBySlot,…)`) does NOT move the
  // graphic (re-pinned to the slot the next instant) AND corrupts the per-slot
  // positions. The 1:1-NET equivalent = swapping ONLY the slot-owned state (objVram
  // tiles + obj palette + anim counters), WITHOUT touching the sprite ids/positions.
  _switchSlotIconGraphics(_slotId, _slotId2);
  // _iconMode (selected slot) is re-applied by AnimatePartySlot
  // in FinishTwoMonAction ; _iconAnimNum stays 0 in the party (sAnim_0,
  // party_menu.c never StartSpriteAnim on the monSpriteId).
}

/** 1:1 decomp `FinishTwoMonAction` (party_menu.c:3038-3047). */
function _finishTwoMonAction(): void {
  _partyAction = PARTY_ACTION_CHOOSE_MON;     // 1:1 :3041
  AnimatePartySlot(_slotId, 0);               // 1:1 :3042
  _slotId = _slotId2;                         // 1:1 :3043
  AnimatePartySlot(_slotId2, 1);              // 1:1 :3044
  _phase = 'open';
  _drawMsg();                                 // 1:1 DisplayPartyMenuStdMessage(CHOOSE_MON)
}

// ─── INCREMENT 2: 1:1 slide anim (party_menu.c:2809-2993) ──────────────────
// The decomp does NOT swap instantly: it (1) captures the BG tilemap region of the
// 2 boxes into buffers, (2) ClearWindowTilemap, (3) slides the boxes off screen
// (shifted tilemap + sprites x2+=dir*8) frame by frame, (4) at mid-course
// SwitchPartyMon + DisplayPartyPokemonData×2 (= content swapped) + re-capture,
// (5) slides the boxes back, (6) FinishTwoMonAction. Our box = window
// composed in bg.tilemap (PutWindowTilemap at init) → 1:1 net model.

// 1:1 decomp slide state `tSlot*` (party_menu.c:2809-2820, task data).
let _sSlot1Buf: Uint16Array | null = null;
let _sSlot2Buf: Uint16Array | null = null;
let _t1Left = 0, _t1Top = 0, _t1W = 0, _t1H = 0;
let _t2Left = 0, _t2Top = 0, _t2W = 0, _t2H = 0;
let _t1Off = 0, _t2Off = 0, _t1Dir = 0, _t2Dir = 0;
/** current task func during `_phase==='switching'` (= gTasks[].func of the
 *  decomp which alternates SwitchSelectedMons→SlideOffscreen→SlideOnscreen). */
let _slideTaskFn: (() => void) | null = null;

/** 1:1 decomp `DisplayPartyPokemonData` (party_menu.c:872-889): blitFunc box
 *  (NoHP variant if egg, = ERASES the area) THEN the text printers. Our
 *  exact equivalent = _drawSlotFrame + _drawSlot (pair documented in _drawAllSlots
 *  :604). Without the frame: old non-erased text + stale egg variant. */
function DisplayPartyPokemonData(slot: number): void {
  _drawSlotFrame(slot);
  _drawSlot(slot);
}

/** 1:1 decomp `TryMovePartySlot(x, width, *leftMove, *newX, *newWidth)`
 *  (party_menu.c:2869-2893): clips the slot rect to the screen bounds [0,31].
 *  Returns null = FALSE (slot entirely off screen). */
function _tryMovePartySlot(x: number, width: number): { leftMove: number; newX: number; newWidth: number } | null {
  if (x + width < 0) return null;
  if (x > 31) return null;
  if (x < 0) return { leftMove: -x, newX: 0, newWidth: width + x };
  return { leftMove: 0, newX: x, newWidth: (x + width > 31) ? 32 - x : width };
}

/** 1:1 decomp `MoveAndBufferPartySlot` (party_menu.c:2895-2905): erases the current
 *  footprint (FillBgTilemapBufferRect_Palette0) then re-stamps the captured
 *  buffer at the next position (x+dir) via CopyRectToBgTilemapBufferRect
 *  (palette1=17 = verbatim copy of the entries). */
function _moveAndBufferPartySlot(rectSrc: Uint16Array, x: number, y: number, width: number, height: number, dir: number): void {
  const r = _tryMovePartySlot(x, width);
  if (!r) return;
  FillBgTilemapBufferRect_Palette0(0, 0, r.newX, y, r.newWidth, height);
  const r2 = _tryMovePartySlot(x + dir, width);
  if (r2) {
    CopyRectToBgTilemapBufferRect(0, rectSrc, r2.leftMove, 0, width, height, r2.newX, y, r2.newWidth, height, 17, 0, 0);
  }
}

/** 1:1 decomp `MovePartyMenuBoxSprites` (party_menu.c:2907-2913): shifts the box's
 *  sprites by `offset*8` px (x2). Decomp = 4 sprites ; our model = 4 sprites
 *  (pokeball + icon + status + held item) = 1:1 net. */
function _movePartyMenuBoxSprites(slot: number, offset: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const pk = rt.gSprites[_pokeballOamBySlot[slot]];
  const ic = rt.gSprites[_iconOamBySlot[slot]];
  const st = rt.gSprites[_statusOamBySlot[slot]];
  const it = rt.gSprites[_itemOamBySlot[slot]];
  if (pk) pk.x2 += offset * 8;
  if (ic) ic.x2 += offset * 8;
  if (st) st.x2 += offset * 8;   // 1:1 :2912 statusSpriteId.x2 += offset*8
  if (it) it.x2 += offset * 8;   // 1:1 :2910 itemSpriteId.x2 += offset*8
}

/** 1:1 decomp `SlidePartyMenuBoxSpritesOneStep` (party_menu.c:2915-2923). */
function _slidePartyMenuBoxSpritesOneStep(): void {
  if (_t1Dir !== 0) _movePartyMenuBoxSprites(_slotId, _t1Dir);
  if (_t2Dir !== 0) _movePartyMenuBoxSprites(_slotId2, _t2Dir);
}

/** 1:1 decomp `SlidePartyMenuBoxOneStep` (party_menu.c:2925-2934). */
function _slidePartyMenuBoxOneStep(): void {
  if (_t1Dir !== 0 && _sSlot1Buf) _moveAndBufferPartySlot(_sSlot1Buf, _t1Left + _t1Off, _t1Top, _t1W, _t1H, _t1Dir);
  if (_t2Dir !== 0 && _sSlot2Buf) _moveAndBufferPartySlot(_sSlot2Buf, _t2Left + _t2Off, _t2Top, _t2W, _t2H, _t2Dir);
  ScheduleBgCopyTilemapToVram(0);
}

/** 1:1 decomp `Task_SlideSelectedSlotsOffscreen` (party_menu.c:2936-2964). Port
 *  DEVIATION: the current task func is carried by `_slideTaskFn` (= gTasks[taskId].func
 *  of the decomp) instead of gTasks[taskId].func ; no-arg signature (slide state in
 *  module-scope `_t*`). */
function Task_SlideSelectedSlotsOffscreen(): void {
  _slidePartyMenuBoxOneStep();
  _slidePartyMenuBoxSpritesOneStep();
  _t1Off += _t1Dir;
  _t2Off += _t2Dir;
  // 1:1 decomp :2939 `u16 slidingSlotPositions[2]` — UNSIGNED semantics: the
  // left box (width 10, dir -1) UNDERFLOWS (1+(-N) → ~0xFFFF) so > 33 = TRUE:
  // THIS is how the decomp detects its exit to the left.
  // The & 0xFFFF mask is REQUIRED (otherwise -N stays negative, never > 33).
  const p0 = (_t1Left + _t1Off) & 0xFFFF;
  const p1 = (_t2Left + _t2Off) & 0xFFFF;
  if (p0 > 33 && p1 > 33) {
    _t1Dir *= -1;
    _t2Dir *= -1;
    SwitchPartyMon();
    DisplayPartyPokemonData(_slotId);
    DisplayPartyPokemonData(_slotId2);
    PutWindowTilemap(_slotWindowIds[_slotId]);
    PutWindowTilemap(_slotWindowIds[_slotId2]);
    if (_sSlot1Buf) CopyToBufferFromBgTilemap(0, _sSlot1Buf, _t1Left, _t1Top, _t1W, _t1H);
    if (_sSlot2Buf) CopyToBufferFromBgTilemap(0, _sSlot2Buf, _t2Left, _t2Top, _t2W, _t2H);
    ClearWindowTilemap(_slotWindowIds[_slotId]);
    ClearWindowTilemap(_slotWindowIds[_slotId2]);
    _slideTaskFn = Task_SlideSelectedSlotsOnscreen;
  }
}

/** 1:1 decomp `Task_SlideSelectedSlotsOnscreen` (party_menu.c:2966-2993). Port
 *  DEVIATION: task func carried by `_slideTaskFn` ; no-arg signature (slide state in
 *  module-scope `_t*`). */
function Task_SlideSelectedSlotsOnscreen(): void {
  _slidePartyMenuBoxOneStep();
  _slidePartyMenuBoxSpritesOneStep();
  if (_t1Dir === 0 && _t2Dir === 0) {
    PutWindowTilemap(_slotWindowIds[_slotId]);
    PutWindowTilemap(_slotWindowIds[_slotId2]);
    ScheduleBgCopyTilemapToVram(0);
    _sSlot1Buf = null;            // 1:1 Free(sSlot1TilemapBuffer)
    _sSlot2Buf = null;            // 1:1 Free(sSlot2TilemapBuffer)
    _slideTaskFn = null;
    _finishTwoMonAction();        // resets _phase='open', _partyAction=CHOOSE_MON
  } else {
    _t1Off += _t1Dir;
    _t2Off += _t2Dir;
    if (_t1Off === 0) _t1Dir = 0;
    if (_t2Off === 0) _t2Dir = 0;
  }
}

/** 1:1 decomp `SwitchSelectedMons` (party_menu.c:2822-2866). Same slot →
 *  FinishTwoMonAction (cancels, :2827-2830). Otherwise: setup buffers + tilemap
 *  capture + ClearWindowTilemap + PARTY_ACTION_SWITCHING + AnimatePartySlot×2
 *  + 1st SlidePartyMenuBoxOneStep, then task → SlideSelectedSlotsOffscreen. */
function _switchSelectedMons(): void {
  if (_slotId2 === _slotId) {
    _finishTwoMonAction();
    return;
  }
  const w0 = _slotWindowIds[_slotId];
  _t1Left = GetWindowAttribute(w0, WINDOW_TILEMAP_LEFT);
  _t1Top  = GetWindowAttribute(w0, WINDOW_TILEMAP_TOP);
  _t1W    = GetWindowAttribute(w0, WINDOW_WIDTH);
  _t1H    = GetWindowAttribute(w0, WINDOW_HEIGHT);
  _t1Off = 0;
  _t1Dir = (_t1W === 10) ? -1 : 1;   // 1:1 :2840 (left box wide 10 → -1)
  const w1 = _slotWindowIds[_slotId2];
  _t2Left = GetWindowAttribute(w1, WINDOW_TILEMAP_LEFT);
  _t2Top  = GetWindowAttribute(w1, WINDOW_TILEMAP_TOP);
  _t2W    = GetWindowAttribute(w1, WINDOW_WIDTH);
  _t2H    = GetWindowAttribute(w1, WINDOW_HEIGHT);
  _t2Off = 0;
  _t2Dir = (_t2W === 10) ? -1 : 1;
  // 1:1 :2854 Alloc(width * (height<<1)) = width*height u16 entries.
  _sSlot1Buf = new Uint16Array(_t1W * _t1H);
  _sSlot2Buf = new Uint16Array(_t2W * _t2H);
  CopyToBufferFromBgTilemap(0, _sSlot1Buf, _t1Left, _t1Top, _t1W, _t1H);
  CopyToBufferFromBgTilemap(0, _sSlot2Buf, _t2Left, _t2Top, _t2W, _t2H);
  ClearWindowTilemap(w0);
  ClearWindowTilemap(w1);
  _partyAction = PARTY_ACTION_SWITCHING;
  AnimatePartySlot(_slotId, 1);
  AnimatePartySlot(_slotId2, 1);
  _slidePartyMenuBoxOneStep();
  _phase = 'switching';
  _slideTaskFn = Task_SlideSelectedSlotsOffscreen;
}

// ─── Field moves party-menu (1:1 decomp party_menu.c:3702+) ──────────────────
// Party-menu entry of the field moves (CursorCb_FieldMove). Completes the entries
// by INTERACTION (A on the object) already done (Surf/Waterfall/Dive/Strength/Cut/
// Rock Smash): here we cover Fly/Flash (no interaction entry) + the out-of-battle
// moves (Teleport/Dig/Sweet Scent/Softboiled/Secret Power), and the HM menu duplicate.
//
// ⚠️ ESM TRAP: this UI module does NOT import the big field modules
// (player-avatar/field-effect) → a static import = TDZ at boot. The field
// helpers are called via globalThis (already exposed): __PartyHasMonWithSurf,
// __IsPlayerFacingSurfableFishableWater, FieldEffectStart, gFieldEffectArguments.

/** 1:1 decomp enum FieldMove (include/constants/party_menu.h) — SAME order as
 *  sFieldMoves/sFieldMoveMoveConstants. */
const FIELD_MOVE_CUT          = 0;
const FIELD_MOVE_FLASH        = 1;
const FIELD_MOVE_ROCK_SMASH   = 2;
const FIELD_MOVE_STRENGTH     = 3;
const FIELD_MOVE_SURF         = 4;
const FIELD_MOVE_FLY          = 5;
const FIELD_MOVE_DIVE         = 6;
const FIELD_MOVE_WATERFALL    = 7;
const FIELD_MOVE_TELEPORT     = 8;
const FIELD_MOVE_DIG          = 9;
// (SECRET_POWER=10 — wired in as its port progresses.)
const FIELD_MOVE_MILK_DRINK   = 11;
const FIELD_MOVE_SOFT_BOILED  = 12;
const FIELD_MOVE_SWEET_SCENT  = 13;

/** 1:1 decomp `FLDEFF_*` (field_effect.h) — local consts (pattern
 *  "FLDEFF_* local per module" anti-cycle ESM field-effect). */
const FLDEFF_USE_SURF = 9;
const FLDEFF_USE_WATERFALL = 43;
const FLDEFF_USE_DIVE = 44;
const FLDEFF_SWEET_SCENT = 51;

/** 1:1 decomp `GetCursorSelectionMonId(void)` (party_menu.c:6221) = gPartyMenu.slotId.
 *  Menu closed → PERSISTED value (the decomp does not reset gPartyMenu ; the daycare
 *  specials GetSelectedMonNicknameAndSpecies/StoreSelectedPokemonInDaycare read
 *  the slot AFTER the close). Exported + globalThis bridge (daycare.ts — ESM cycle
 *  party_menu → overworld → script_pokemon_util → daycare). */
export function GetCursorSelectionMonId(): number {
  return _isOpen ? _slotId : _cursorSelectionMonId;
}
// Anti-cycle bridge: Fly (field_effect_helpers, StartFlyOutThenWarp) reads the mon that knows FLY.
(globalThis as Record<string, unknown>).__getCursorSelectionMonId = GetCursorSelectionMonId;

/** 1:1 decomp `GetFieldMoveMonSpecies(void)` (party_menu.c:3833):
 *      return GetMonData(&gPlayerParty[gPartyMenu.slotId], MON_DATA_SPECIES); */
function GetFieldMoveMonSpecies(): number {
  return _slotMon(_slotId)?.species ?? 0;
}

/** Sets `gFieldEffectArguments[i]` (= the array read by the FieldEffectStart
 *  dispatcher, exposed on globalThis by script-opcodes-fieldeffect.ts). */
function _setFieldEffectArgument(i: number, value: number): void {
  const args = (globalThis as Record<string, unknown>).gFieldEffectArguments as number[] | undefined;
  if (args) args[i] = value;
}

/** 1:1 decomp `FieldCallback_Surf(void)` (party_menu.c:3852):
 *      gFieldEffectArguments[0] = GetCursorSelectionMonId();
 *      FieldEffectStart(FLDEFF_USE_SURF); */
function FieldCallback_Surf(): void {
  _setFieldEffectArgument(0, GetCursorSelectionMonId());
  const start = (globalThis as Record<string, unknown>).FieldEffectStart as ((id: number) => void) | undefined;
  start?.(FLDEFF_USE_SURF);
}

/** 1:1 decomp `FieldCallback_Waterfall(void)` (party_menu.c:3890):
 *      gFieldEffectArguments[0] = GetCursorSelectionMonId();
 *      FieldEffectStart(FLDEFF_USE_WATERFALL); */
function FieldCallback_Waterfall(): void {
  _setFieldEffectArgument(0, GetCursorSelectionMonId());
  const start = (globalThis as Record<string, unknown>).FieldEffectStart as ((id: number) => void) | undefined;
  start?.(FLDEFF_USE_WATERFALL);
}

/** 1:1 decomp `FieldCallback_Dive(void)` (party_menu.c:3910):
 *      gFieldEffectArguments[0] = GetCursorSelectionMonId();
 *      FieldEffectStart(FLDEFF_USE_DIVE); */
function FieldCallback_Dive(): void {
  _setFieldEffectArgument(0, GetCursorSelectionMonId());
  const start = (globalThis as Record<string, unknown>).FieldEffectStart as ((id: number) => void) | undefined;
  start?.(FLDEFF_USE_DIVE);
}

/** 1:1 decomp `SetUpFieldMove_Surf(void)` (party_menu.c:3858):
 *      if (PartyHasMonWithSurf() && IsPlayerFacingSurfableFishableWater()) {
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_Surf;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  Field helpers called via globalThis (anti-cycle ESM). */
function SetUpFieldMove_Surf(): boolean {
  const g = globalThis as Record<string, unknown>;
  const hasSurf = (g.__PartyHasMonWithSurf as (() => boolean) | undefined)?.() ?? false;
  const facing = (g.__IsPlayerFacingSurfableFishableWater as (() => boolean) | undefined)?.() ?? false;
  if (hasSurf && facing) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = FieldCallback_Surf;
    return true;
  }
  return false;
}

/** 1:1 decomp `SetUpFieldMove_Strength(void)` (fldeff_strength.c:18-28):
 *      if (CheckObjectGraphicsInFrontOfPlayer(OBJ_EVENT_GFX_PUSHABLE_BOULDER) == TRUE) {
 *          gSpecialVar_Result = GetCursorSelectionMonId();
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_Strength;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  Helpers via globalThis (anti-cycle ESM, Surf/Flash pattern). */
function SetUpFieldMove_Strength(): boolean {
  const g = globalThis as Record<string, unknown>;
  const check = g.__CheckObjectGraphicsInFrontOfPlayer as ((gfx: string) => boolean) | undefined;
  if (check?.('OBJ_EVENT_GFX_PUSHABLE_BOULDER') === true) {
    VarSet(0x800D /* gSpecialVar_Result */, GetCursorSelectionMonId());
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = g.__FieldCallback_Strength as (() => void) | undefined;
    return true;
  }
  return false;
}

/** 1:1 decomp `SetUpFieldMove_RockSmash(void)` (fldeff_rocksmash.c:121-142):
 *      if (ShouldDoBrailleRegirockEffect()) { ... }               // braille debt (architectural exemption)
 *      else if (CheckObjectGraphicsInFrontOfPlayer(OBJ_EVENT_GFX_BREAKABLE_ROCK) == TRUE) {
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_RockSmash;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  The Regirock braille branch (golem tombs, the ROCK SMASH opening in Emerald) is an
 *  ARCHITECTURAL EXEMPTION (central emulated braille text engine, cf. Flash which skips the same
 *  way via ShouldDoBrailleRegisteelEffect). Helpers via globalThis (anti-cycle ESM, Strength/Flash pattern).
 *  Unlike Strength, NO gSpecialVar_Result is set here (1:1). */
function SetUpFieldMove_RockSmash(): boolean {
  const g = globalThis as Record<string, unknown>;
  const check = g.__CheckObjectGraphicsInFrontOfPlayer as ((gfx: string) => boolean) | undefined;
  if (check?.('OBJ_EVENT_GFX_BREAKABLE_ROCK') === true) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = g.__FieldCallback_RockSmash as (() => void) | undefined;
    return true;
  }
  return false;
}

/** 1:1 decomp `SetUpFieldMove_Flash(void)` (fldeff_flash.c:73):
 *      if (ShouldDoBrailleRegisteelEffect()) { ... }              // debt (Registeel tomb)
 *      else if (gMapHeader.cave == TRUE && !FlagGet(FLAG_SYS_USE_FLASH)) {
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_Flash;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  FieldCallback_Flash lives in game/fldeff_flash.ts (exposed as __FieldCallback_Flash,
 *  anti-cycle ESM). gMapHeader.cave = json.requires_flash. */
function SetUpFieldMove_Flash(): boolean {
  const g = globalThis as Record<string, unknown>;
  const hdr = g.gMapHeader as { cave?: boolean } | null | undefined;
  if (hdr?.cave === true && !FlagGet('FLAG_SYS_USE_FLASH')) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = g.__FieldCallback_Flash as (() => void) | undefined;
    return true;
  }
  return false;
}

/** 1:1 decomp `SetUpFieldMove_Teleport(void)` (fldeff_teleport.c:13):
 *      if (Overworld_MapTypeAllowsTeleportAndFly(gMapHeader.mapType)) {
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_Teleport;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  mapType allows = ROUTE/TOWN/OCEAN_ROUTE/CITY (= outdoor). FieldCallback_Teleport
 *  lives in game/fldeff_teleport.ts (exposed as __FieldCallback_Teleport, anti-cycle). */
function SetUpFieldMove_Teleport(): boolean {
  const g = globalThis as Record<string, unknown>;
  const hdr = g.gMapHeader as { mapType?: string } | null | undefined;
  const mt = hdr?.mapType;
  const allows = mt === 'MAP_TYPE_ROUTE' || mt === 'MAP_TYPE_TOWN'
    || mt === 'MAP_TYPE_OCEAN_ROUTE' || mt === 'MAP_TYPE_CITY';
  if (allows) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = g.__FieldCallback_Teleport as (() => void) | undefined;
    return true;
  }
  return false;
}

/** 1:1 decomp `SetUpFieldMove_Fly(void)` (region_map.c):
 *      if (Overworld_MapTypeAllowsTeleportAndFly(gMapHeader.mapType) == TRUE) return TRUE;
 *      return FALSE;
 *  Same map-type gate as Teleport (outdoor). On YES, the default case of CursorCb_FieldMove
 *  closes the menu → field return → `gPostMenuFieldCallback = FieldCallback_Fly` opens the
 *  region map in FLY mode (game/fldeff_fly.ts, exposed as __FieldCallback_Fly, anti-cycle ESM).
 *  ⚠️ port DEVIATION: the decomp sets `gPartyMenu.exitCallback = CB2_OpenFlyMap` (CB2 swap) ;
 *  our region map is an OVERLAY above the OW → we go through gPostMenuFieldCallback
 *  (like Teleport) which opens the overlay on field return. Identical result (Fly map shown). */
/** 1:1 decomp `SetUpFieldMove_Fly` (party_menu.c:3877-3883): CHECK ONLY
 *  (Overworld_MapTypeAllowsTeleportAndFly). The decomp sets NO callback here —
 *  the FIELD_MOVE_FLY case of the dispatch (:3752-3755) closes the party DIRECTLY toward
 *  CB2_OpenFlyMap (consolidation item 5: the old gPostMenuFieldCallback →
 *  __FieldCallback_Fly / OpenRegionMap('FLY') route is dissolved). */
function SetUpFieldMove_Fly(): boolean {
  const g = globalThis as Record<string, unknown>;
  const hdr = g.gMapHeader as { mapType?: string } | null | undefined;
  const mt = hdr?.mapType;
  return mt === 'MAP_TYPE_ROUTE' || mt === 'MAP_TYPE_TOWN'
    || mt === 'MAP_TYPE_OCEAN_ROUTE' || mt === 'MAP_TYPE_CITY';
}

/** 1:1 decomp `SetUpFieldMove_Waterfall(void)` (party_menu.c:3896):
 *      s16 x, y;
 *      GetXYCoordsOneStepInFrontOfPlayer(&x, &y);
 *      if (MetatileBehavior_IsWaterfall(MapGridGetMetatileBehaviorAt(x, y)) == TRUE
 *          && IsPlayerSurfingNorth() == TRUE) {
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_Waterfall;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  Field helpers bridged on globalThis by field_control_avatar.ts (anti-cycle ESM,
 *  Surf/Strength pattern). FLDEFF_USE_WATERFALL ported (field_effect_helpers.ts:1280). */
function SetUpFieldMove_Waterfall(): boolean {
  const g = globalThis as Record<string, unknown>;
  const getXY = g.__GetXYCoordsOneStepInFrontOfPlayer as (() => { x: number; y: number }) | undefined;
  const behaviorAt = g.__MapGridGetMetatileBehaviorAt as ((x: number, y: number) => number) | undefined;
  const isWaterfall = g.__MetatileBehavior_IsWaterfall as ((mb: number) => boolean) | undefined;
  const surfingNorth = g.__IsPlayerSurfingNorth as (() => boolean) | undefined;
  const p = getXY?.();
  if (p && isWaterfall?.(behaviorAt?.(p.x, p.y) ?? -1) === true && surfingNorth?.() === true) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = FieldCallback_Waterfall;
    return true;
  }
  return false;
}

/** 1:1 decomp `SetUpFieldMove_Dive(void)` (party_menu.c:3916):
 *      gFieldEffectArguments[1] = TrySetDiveWarp();
 *      if (gFieldEffectArguments[1] != 0) {
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_Dive;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  TrySetDiveWarp bridged on globalThis by field_control_avatar.ts (anti-cycle ESM).
 *  FLDEFF_USE_DIVE ported (field_effect_helpers.ts:1376). */
function SetUpFieldMove_Dive(): boolean {
  const g = globalThis as Record<string, unknown>;
  const trySetDive = g.__TrySetDiveWarp as (() => number) | undefined;
  const arg1 = trySetDive?.() ?? 0;
  _setFieldEffectArgument(1, arg1);
  if (arg1 !== 0) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = FieldCallback_Dive;
    return true;
  }
  return false;
}

/** 1:1 decomp `sPartyMenuYesNoWindowTemplate` (party_menu.h:518): Yes/No box
 *  at (21,9), 5×4, bg2, pal14. */
const PARTY_YESNO_WINDOW_TEMPLATE: WindowTemplate = {
  bg: 2, tilemapLeft: 21, tilemapTop: 9, width: 5, height: 4, paletteNum: 14, baseBlock: 0x2E9,
};

/** 1:1 decomp `PartyMenuDisplayYesNoMenu` (party_menu.c:2573):
 *    CreateYesNoMenu(&sPartyMenuYesNoWindowTemplate, 0x4F, 13, 0). */
function PartyMenuDisplayYesNoMenu(): void {
  CreateYesNoMenu(PARTY_YESNO_WINDOW_TEMPLATE, 0x4F, 13, 0);
}

/** 1:1 decomp `DisplayFieldMoveExitAreaMessage` (party_menu.c:3782): shows the
 *  message (« Want to return to the healing spot used last in {STR_VAR_1}? ») then the Yes/No
 *  box. The port's printer is instant → we create the box directly. Phase
 *  'fieldmove_yesno' → tick Menu_ProcessInputNoWrapClearOnChoose. */
function _displayFieldMoveExitAreaMessage(stringKey: string, var1?: string): void {
  let raw = getString(stringKey) || '';
  if (var1 != null) raw = raw.replace('{STR_VAR_1}', var1);
  _itemUsedMsgText = raw.replace(/\{[^}]*\}/g, '').replace(/\\n/g, '\n');
  _phase = 'fieldmove_yesno';
  _drawMsg();
  PartyMenuDisplayYesNoMenu();
}

/** 1:1 decomp `SetUpFieldMove_Dig(void)` (fldeff_dig.c:17):
 *      if (CanUseDigOrEscapeRopeOnCurMap()) {   // = gMapHeader.allowEscaping (item_use.c)
 *          gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *          gPostMenuFieldCallback = FieldCallback_Dig;
 *          return TRUE;
 *      }
 *      return FALSE;
 *  FieldCallback_Dig lives in game/fldeff_dig.ts (exposed as __FieldCallback_Dig). */
function SetUpFieldMove_Dig(): boolean {
  const g = globalThis as Record<string, unknown>;
  const hdr = g.gMapHeader as { allowEscaping?: boolean } | null | undefined;
  if (hdr?.allowEscaping === true) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    g.gPostMenuFieldCallback = g.__FieldCallback_Dig as (() => void) | undefined;
    return true;
  }
  return false;
}

/** Display name of the escape place (escapeWarp) for the Dig message. The port stores
 *  `__escapeWarp = {mapName, x, y}` (mapName without the MAP_ prefix) → we convert it to
 *  `MAPSEC_*` and resolve via GetMapNameGeneric (= map-names.json). 1:1 decomp:
 *  GetMapNameGeneric(gStringVar1, mapHeader->regionMapSectionId) of the escapeWarp.
 *  (For a dungeon-entrance town, MAP_X ↔ MAPSEC_X — exact ; exotic cases
 *  → empty-name fallback.) */
function _escapeDestFriendlyName(): string {
  const esc = (globalThis as Record<string, unknown>).__escapeWarp as { mapName?: string } | undefined;
  const mapName = esc?.mapName ?? '';
  if (!mapName) return '';
  const mapsec = `MAPSEC_${mapName.replace(/^MAP_/, '')}`;
  return GetMapNameGeneric(null, mapsec) || '';
}

/** 1:1 decomp `FieldCallback_SweetScent(void)` (fldeff_sweetscent.c:33):
 *      FieldEffectStart(FLDEFF_SWEET_SCENT);
 *      gFieldEffectArguments[0] = GetCursorSelectionMonId();
 *  (the decomp order sets the argument AFTER the start — harmless quirk, replicated.) */
function FieldCallback_SweetScent(): void {
  const start = (globalThis as Record<string, unknown>).FieldEffectStart as ((id: number) => void) | undefined;
  start?.(FLDEFF_SWEET_SCENT);
  _setFieldEffectArgument(0, GetCursorSelectionMonId());
}

/** 1:1 decomp `SetUpFieldMove_SweetScent(void)` (fldeff_sweetscent.c:26):
 *      gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
 *      gPostMenuFieldCallback = FieldCallback_SweetScent;
 *      return TRUE;
 *  Sweet Scent is always usable (no map/badge condition). */
function SetUpFieldMove_SweetScent(): boolean {
  const g = globalThis as Record<string, unknown>;
  g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
  g.gPostMenuFieldCallback = FieldCallback_SweetScent;
  return true;
}

// ─── Heal / SOFTBOILED (Soft-Boiled / Milk Drink) — HP transfer within the party ────
// 1:1 decomp fldeff_softboiled.c + party_menu.c (HandleChooseMonSelection case
// PARTY_ACTION_SOFTBOILED). Entirely internal to the party menu: the selected mon
// (= _slotId2, the GIVER) gives maxHP/5 HP to another mon chosen with the
// cursor (= _slotId, the RECEIVER). Port cursor convention: the cursor moves
// _slotId (receiver), _slotId2 stays fixed (giver) — like the SWITCH mode.

/** HP amount transferred (= giver maxHP/5), shared between the -HP step (giver)
 *  and +HP (receiver). 1:1 decomp: both PartyMenuModifyHP use maxHP[slotId]/5. */
let _softboiledAmount = 0;
/** Continuation after ack (A/B) of a softboiled message (phase 'softboiled_msg'). */
let _softboiledMsgOnAck: (() => void) | null = null;

/** Shows a softboiled message (placeholders already resolved) then waits for A/B
 *  → runs `onAck`. */
function _displaySoftboiledMessage(text: string, onAck: () => void): void {
  _itemUsedMsgText = text;
  _softboiledMsgOnAck = onAck;
  _phase = 'softboiled_msg';
  _drawMsg();
}

/** 1:1 decomp `SetUpFieldMove_SoftBoiled(void)` (fldeff_softboiled.c:18):
 *      maxHp = MAX_HP(user); hp = HP(user);
 *      return (hp > maxHp / 5);   // enough HP to give */
function SetUpFieldMove_SoftBoiled(): boolean {
  const mon = _slotMon(_slotId);
  if (!mon) return false;
  return mon.hp > Math.floor(mon.maxHP / 5);
}

/** 1:1 decomp `ChooseMonForSoftboiled(u8 taskId)` (fldeff_softboiled.c:33):
 *      gPartyMenu.action = PARTY_ACTION_SOFTBOILED;
 *      gPartyMenu.slotId2 = gPartyMenu.slotId;          // remembers the GIVER
 *      AnimatePartySlot(GetCursorSelectionMonId(), 1);
 *      DisplayPartyMenuStdMessage(PARTY_MSG_USE_ON_WHICH_MON);
 *      gTasks[taskId].func = Task_HandleChooseMonInput;  // re-choose mon
 *  The action window was already removed by CursorCb_FieldMove. */
function ChooseMonForSoftboiled(): void {
  _partyAction = PARTY_ACTION_SOFTBOILED;
  _slotId2 = _slotId;               // 1:1: slotId2 = GIVER (port: cursor = _slotId)
  AnimatePartySlot(_slotId, 1);
  _actionList = [];
  _actionCursor = 0;
  _phase = 'open';
  _drawMsg();                       // "Use on which POKéMON?" (cf. _drawMsg)
}

/** 1:1 decomp `Task_FinishSoftboiled` (fldeff_softboiled.c:80): reset action,
 *  cursor returns to the giver, CHOOSE_MON message, re-choose. */
function Task_FinishSoftboiled(): void {
  _partyAction = PARTY_ACTION_CHOOSE_MON;
  AnimatePartySlot(_slotId, 0);
  _slotId = _slotId2;               // 1:1 :88 slotId = slotId2 (back to the giver)
  AnimatePartySlot(_slotId, 1);
  _phase = 'open';
  _drawMsg();
}

/** 1:1 decomp `Task_DisplayHPRestoredMessage` (fldeff_softboiled.c:71):
 *      GetMonNickname(recipient, gStringVar1);
 *      StringExpandPlaceholders(gStringVar4, gText_PkmnHPRestoredByVar2);
 *      DisplayPartyMenuMessage(...); -> Task_FinishSoftboiled */
function Task_DisplayHPRestoredMessage(): void {
  const recipient = _slotMon(_slotId);
  const nick = recipient?.nickname ?? '';
  const raw = getString('gText_PkmnHPRestoredByVar2') || '';
  const msg = raw
    .replace('{STR_VAR_1}', nick)
    .replace('{STR_VAR_2}', String(_softboiledAmount))
    .replace(/\{[^}]*\}/g, '')
    .replace(/\\n/g, '\n');
  _displaySoftboiledMessage(msg, Task_FinishSoftboiled);
}

/** 1:1 decomp `Task_SoftboiledRestoreHealth` (fldeff_softboiled.c:64):
 *      PlaySE(SE_USE_ITEM);   // audio skip
 *      PartyMenuModifyHP(taskId, slotId2 [receiver], +1, maxHP[slotId]/5, Task_DisplayHPRestoredMessage); */
function Task_SoftboiledRestoreHealth(): void {
  const recipient = _slotMon(_slotId);   // port: cursor = receiver
  if (!recipient) { Task_DisplayHPRestoredMessage(); return; }
  const newHp = Math.min(recipient.hp + _softboiledAmount, recipient.maxHP);
  PartyMenuAnimateHP(_slotId, recipient.hp, newHp, Task_DisplayHPRestoredMessage);
}

/** 1:1 decomp `CantUseSoftboiledOnMon` (fldeff_softboiled.c:111):
 *      DisplayPartyMenuMessage(gText_CantBeUsedOnPkmn); -> Task_ChooseNewMonForSoftboiled
 *  (= re-displays "Use on which POKéMON?" and stays in SOFTBOILED mode). */
function CantUseSoftboiledOnMon(): void {
  const raw = getString('gText_CantBeUsedOnPkmn') || '';
  const msg = raw.replace(/\{[^}]*\}/g, '').replace(/\\n/g, '\n');
  _displaySoftboiledMessage(msg, () => { _phase = 'open'; _drawMsg(); });
}

/** 1:1 decomp `Task_TryUseSoftboiledOnPartyMon(u8 taskId)` (fldeff_softboiled.c:42).
 *  user = slotId (decomp) = _slotId2 (port, GIVER) ; recipient = slotId2 (decomp)
 *  = _slotId (port, cursor/RECEIVER). Validation: receiver KO / == giver /
 *  already at max → CantUse ; otherwise -HP giver then +HP receiver. */
function Task_TryUseSoftboiledOnPartyMon(): void {
  const userId = _slotId2;        // GIVER
  const recipientId = _slotId;    // RECEIVER (cursor)
  const user = _slotMon(userId);
  const recipient = _slotMon(recipientId);
  if (!user || !recipient) { CantUseSoftboiledOnMon(); return; }
  if (recipient.hp === 0 || userId === recipientId || recipient.maxHP === recipient.hp) {
    CantUseSoftboiledOnMon();
    return;
  }
  // PlaySE(SE_USE_ITEM) : skip (audio rule). amount = giver maxHP/5.
  _softboiledAmount = Math.floor(user.maxHP / 5);
  const userNewHp = Math.max(user.hp - _softboiledAmount, 0);
  // -HP giver first, then +HP receiver (1:1 chain via callbacks).
  PartyMenuAnimateHP(userId, user.hp, userNewHp, Task_SoftboiledRestoreHealth);
}

/** 1:1 decomp `Task_FieldMoveWaitForFade(u8 taskId)` (party_menu.c:3823):
 *      if (IsWeatherNotFadingIn() == TRUE) {
 *          gFieldEffectArguments[0] = GetFieldMoveMonSpecies();
 *          gPostMenuFieldCallback();
 *          DestroyTask(taskId);
 *      }
 *  Port: waits for the end of the palette fade (launched by FieldCallback_PrepareFadeInFromMenu)
 *  then runs the post-callback (= the field effect). */
function Task_FieldMoveWaitForFade(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  _setFieldEffectArgument(0, GetFieldMoveMonSpecies());
  const g = globalThis as Record<string, unknown>;
  const post = g.gPostMenuFieldCallback as (() => void) | undefined;
  g.gPostMenuFieldCallback = null;
  post?.();
  rt.DestroyTask(task.taskId);
}

/** 1:1 decomp `bool8 FieldCallback_PrepareFadeInFromMenu(void)` (party_menu.c:3816):
 *      FadeInFromBlack();
 *      CreateTask(Task_FieldMoveWaitForFade, 8);
 *      return TRUE;
 *  Called via gFieldCallback2 by RunFieldCallback_Manual (case 2 of the field return).
 *  The party close did FADE_TO_BLACK → we light back up (FROM_BLACK, anti-flash
 *  pattern of FieldCB_ReturnToFieldStartMenu) then wait for the end of the fade. */
function FieldCallback_PrepareFadeInFromMenu(): boolean {
  FillPalBufferBlack();
  FadeScreen(FADE_FROM_BLACK, 0);
  getRuntime().CreateTask(Task_FieldMoveWaitForFade, 8);
  return true;
}

/** 1:1 decomp `SetUpFieldMove_Cut(void)` (fldeff_cut.c:138) — anti-cycle ESM wrapper: the body
 *  (grass scan 3×3/5×5 + tree-in-front check + sHyperCutTiles fill) lives in game/fldeff_cut.ts
 *  (`__SetUpFieldMove_Cut`, which sets `gPostMenuFieldCallback = FieldCallback_CutTree|CutGrass`). On TRUE
 *  we set `gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu` (same pattern as Strength/Flash). */
function SetUpFieldMove_Cut(): boolean {
  const g = globalThis as Record<string, unknown>;
  const fn = g.__SetUpFieldMove_Cut as (() => boolean) | undefined;
  if (fn?.() === true) {
    g.gFieldCallback2 = FieldCallback_PrepareFadeInFromMenu;
    return true;
  }
  return false;
}

/** 1:1 decomp `sFieldMoveCursorCallbacks[FIELD_MOVES_COUNT]` (data/party_menu.h:770).
 *  {fieldMoveFunc, msgId}. msgId = string key gText_* (≈ PARTY_MSG_*). A missing entry
 *  (fieldMoveFunc NULL) = field move not yet ported to the menu → early
 *  return in CursorCb_FieldMove (1:1 with `fieldMoveFunc == NULL`). */
interface FieldMoveCursorCallback {
  fieldMoveFunc: (() => boolean) | null;
  msgId: string;
}
const sFieldMoveCursorCallbacks: Record<number, FieldMoveCursorCallback> = {
  [FIELD_MOVE_CUT]:         { fieldMoveFunc: SetUpFieldMove_Cut,        msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_ROCK_SMASH]:  { fieldMoveFunc: SetUpFieldMove_RockSmash,  msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_STRENGTH]:    { fieldMoveFunc: SetUpFieldMove_Strength,   msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_FLASH]:       { fieldMoveFunc: SetUpFieldMove_Flash,      msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_SURF]:        { fieldMoveFunc: SetUpFieldMove_Surf,       msgId: 'gText_CantSurfHere' },
  [FIELD_MOVE_WATERFALL]:   { fieldMoveFunc: SetUpFieldMove_Waterfall,  msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_DIVE]:        { fieldMoveFunc: SetUpFieldMove_Dive,       msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_TELEPORT]:    { fieldMoveFunc: SetUpFieldMove_Teleport,   msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_FLY]:         { fieldMoveFunc: SetUpFieldMove_Fly,        msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_DIG]:         { fieldMoveFunc: SetUpFieldMove_Dig,        msgId: 'gText_CantUseHere' },
  [FIELD_MOVE_MILK_DRINK]:  { fieldMoveFunc: SetUpFieldMove_SoftBoiled, msgId: 'gText_NotEnoughHp' },
  [FIELD_MOVE_SOFT_BOILED]: { fieldMoveFunc: SetUpFieldMove_SoftBoiled, msgId: 'gText_NotEnoughHp' },
  [FIELD_MOVE_SWEET_SCENT]: { fieldMoveFunc: SetUpFieldMove_SweetScent, msgId: 'gText_CantUseHere' },
};

/** Shows a field-move error message in WIN_MSG then waits for A/B to RETURN
 *  to the mon choice (≈ decomp Task_ReturnToChooseMonAfterText /
 *  Task_CancelAfterAorBPress — does NOT close the menu, unlike
 *  item_used_msg). Strips the {…} placeholders (PAUSE_UNTIL_PRESS, etc.). */
function _displayFieldMoveErrorMessage(stringKey: string, cancelOnPress = false): void {
  // 1:1 FULL decomp text. Two distinct decomp continuations:
  //   - missing badge (gText_CantUseUntilNewBadge, WITH {PAUSE_UNTIL_PRESS}) →
  //     Task_ReturnToChooseMonAfterText (:1745) = phase 'field_move_err' (closes
  //     as soon as the printer is idle — the A is consumed by the pause) ;
  //   - "Can't use that here." etc. (STD messages WITHOUT pause, party_menu.c:3774-3777)
  //     → Task_CancelAfterAorBPress (:3838) = phase 'field_move_cancel' (waits
  //     for an A/B press → CursorCb_Cancel1 = back to mon choice).
  _itemUsedMsgText = _preparePartyMsg(getString(stringKey) || '');
  _phase = cancelOnPress ? 'field_move_cancel' : 'field_move_err';
  _drawMsg();
}

/** 1:1 decomp `void CursorCb_FieldMove(u8 taskId)` (party_menu.c:3702). Replaces
 *  the "debt R3" stub. `action` = _actionList[_actionCursor] (>= MENU_FIELD_MOVES).
 *  Link/union-room branch skipped (port = single-player). Special switch cases
 *  (TELEPORT/DIG/FLY/SOFT_BOILED) added with their respective SetUpFieldMove. */
function CursorCb_FieldMove(rt: ReturnType<typeof getRuntime>, action: number): void {
  if (!rt) return;
  const fieldMove = action - MENU_FIELD_MOVES;
  // PlaySE(SE_SELECT) already played by Task_HandleSelectionMenuInput on press A.
  const cb = sFieldMoveCursorCallbacks[fieldMove];
  if (!cb || !cb.fieldMoveFunc) {
    // 1:1 decomp: fieldMoveFunc == NULL → return (move not yet ported to the menu).
    console.log(`[party-screen] FIELD_MOVE[${fieldMove}=${_fieldMoveName(fieldMove) || '?'}] no menu entry (interaction-only for now)`);
    return;
  }
  // 1:1 decomp: PartyMenuRemoveWindow(windowId[0]) + windowId[1] — closes
  // the action window "Do what" before continuing.
  if (_actionWindowId >= 0) {
    ClearStdWindowAndFrame(_actionWindowId, false);
    CopyWindowToVram(_actionWindowId, 3);
    RemoveWindow(_actionWindowId);
    _actionWindowId = -1;
  }
  // 1:1 decomp: badge gate. All field moves before WATERFALL are HMs.
  // FlagGet(FLAG_BADGE01_GET + fieldMove) — consecutive badges → we resolve
  // FLAG_BADGE0{n}_GET by name (n = fieldMove+1, ∈ [1,8]).
  if (fieldMove <= FIELD_MOVE_WATERFALL && FlagGet(`FLAG_BADGE0${fieldMove + 1}_GET`) !== true) {
    _displayFieldMoveErrorMessage('gText_CantUseUntilNewBadge');
    return;
  }
  if (cb.fieldMoveFunc() === true) {
    switch (fieldMove) {
      case FIELD_MOVE_MILK_DRINK:
      case FIELD_MOVE_SOFT_BOILED:
        // 1:1 decomp: ChooseMonForSoftboiled(taskId) — stays IN the menu
        // (receiver choice + HP transfer), no close/field return.
        ChooseMonForSoftboiled();
        break;
      case FIELD_MOVE_TELEPORT:
        // 1:1 decomp: « Want to return to the healing spot used last in {STR_VAR_1}? » + Yes/No.
        // (The decomp also buffers the map name via GetMapNameGeneric but
        // gText_ReturnToHealingSpot does NOT use it → skipped.) On YES → field return
        // → FieldCallback_Teleport → warp to lastHealLocation.
        _displayFieldMoveExitAreaMessage('gText_ReturnToHealingSpot');
        break;
      case FIELD_MOVE_DIG:
        // 1:1 decomp: « Want to escape from here and return to {STR_VAR_1}? » ({STR_VAR_1} =
        // display name of the escape place) + Yes/No. On YES → FieldCallback_Dig → escapeWarp warp.
        _displayFieldMoveExitAreaMessage('gText_EscapeFromHere', _escapeDestFriendlyName());
        break;
      case FIELD_MOVE_FLY:
        // 1:1 :3752-3755 : gPartyMenu.exitCallback = CB2_OpenFlyMap;
        // Task_ClosePartyMenu — the party closes DIRECTLY toward the fly map 1:1
        // (region_map.ts). Dynamic import (_OpenBagAndChooseItem pattern:
        // the static edge party_menu→region_map would be a TDZ cycle); the close
        // starts in the then (1 frame, imperceptible — precedent: bag batch 5).
        void import('./region_map').then((rm) => {
          _partyTransientExitCb = rm.CB2_OpenFlyMap;
          ClosePartyScreen();
        }).catch((e) => console.error('[party_menu] FLY → CB2_OpenFlyMap', e));
        break;
      default:
        // 1:1 decomp: gPartyMenu.exitCallback = CB2_ReturnToField; Task_ClosePartyMenu.
        // The field return (Local, NOT WithOpenMenu) runs gFieldCallback2 =
        // FieldCallback_PrepareFadeInFromMenu → the effect. Routed via _partyTransientExitCb.
        _partyTransientExitCb = CB2_ReturnToField_Manual;
        ClosePartyScreen();
        break;
    }
  } else {
    // 1:1 decomp: can't use field move → dedicated message + back to choose-mon.
    switch (fieldMove) {
      case FIELD_MOVE_SURF: {
        // 1:1 decomp DisplayCantUseSurfMessage (party_menu.c:3869) :
        //   if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_SURFING)) ALREADY_SURFING
        //   else CANT_SURF_HERE.  (PLAYER_AVATAR_FLAG_SURFING = 1<<3 = 8.)
        const testFlags = (globalThis as Record<string, unknown>).__TestPlayerAvatarFlags as ((f: number) => number) | undefined;
        _displayFieldMoveErrorMessage(
          (testFlags?.(8) ?? 0) !== 0 ? 'gText_AlreadySurfing' : 'gText_CantSurfHere', true);
        break;
      }
      case FIELD_MOVE_FLASH:
        // 1:1 decomp DisplayCantUseFlashMessage (party_menu.c:3844) :
        //   if (FlagGet(FLAG_SYS_USE_FLASH)) ALREADY_IN_USE  else CANT_USE_HERE.
        _displayFieldMoveErrorMessage(
          FlagGet('FLAG_SYS_USE_FLASH') ? 'gText_InUseAlready_PM' : 'gText_CantUseHere', true);
        break;
      default:
        // 1:1 :3774-3777 DisplayPartyMenuStdMessage(msgId) + Task_CancelAfterAorBPress.
        _displayFieldMoveErrorMessage(cb.msgId, true);
        break;
    }
  }
}

/** 1:1 decomp `CursorCb_Summary` (party_menu.c:2770-2775):
 *    PlaySE(SE_SELECT);                                      ← played by the dispatch
 *    sPartyMenuInternal->exitCallback = CB2_ShowPokemonSummaryScreen;
 *    Task_ClosePartyMenu(taskId);   // party fade-out THEN CB2 handoff
 *  The party menu closes ENTIRELY (fade gated → _freePartyMenu → SetMainCallback2)
 *  BEFORE the summary initialises = sequential handoff identical to the decomp (removes the race
 *  where OpenSummaryScreen was called while the party menu was still alive →
 *  CB2_ReturnToFieldWithOpenMenu OW+START bug #4, or CB2 stomp crash fade bug #3). */
function CursorCb_Summary(taskId: number): void {
  const mon = _slotMon(_slotId);
  if (mon) {
    _summaryTargetMon = mon;
    _showSummaryPending = false;
    _partyTransientExitCb = CB2_ShowPokemonSummaryScreen_Manual;
    ClosePartyScreen();  // = Task_ClosePartyMenu (fade + sequential handoff)
  } else {
    // Port guard: empty slot (never reached — the action menu opens on a valid mon).
    CursorCb_Cancel1(taskId);
  }
}

/** 1:1 decomp `CursorCb_Store` (party_menu.c:3587-3591): daycare (STORE).
 *    PlaySE(SE_SELECT);            ← played by the dispatch
 *    Task_ClosePartyMenu(taskId);  → exitCallback = BufferMonSelection
 *  (the chosen slot is captured by _freePartyMenu → _cursorSelectionMonId). */
function CursorCb_Store(taskId: number): void {
  ClosePartyScreen();
}

/** DEBT R3 — MAIL from the party not ported. 1:1 decomp `CursorCb_Mail`
 *  (party_menu.c:3369): cascade SetPartyMonSelectionActions(ACTIONS_MAIL) +
 *  DisplaySelectionWindow(SELECTWINDOW_MAIL) → READ/TAKE sub-menu (CursorCb_Read /
 *  CursorCb_TakeMail). Requires the ReadMail screen + the equivalent bag-add flow (batch 10).
 *  Stub: closes the action menu → back to mon choice (current behaviour kept). */
function CursorCb_Mail(taskId: number): void {
  console.log('[party-screen] MAIL → debt R3 (CursorCb_Mail cascade not ported)');
  CursorCb_Cancel1(taskId);
}

/** 1:1 decomp dispatch `sCursorOptions[actions[input]].func(taskId)`
 *  (party_menu.c:2760/2764). `func == null` = non-solo CursorCb not ported
 *  (battle / union-room / chooseHalf / toss / mail sub-menu) → WARN without crash
 *  (precedent: src/battle_transition.ts, null entries + warn). */
function _dispatchCursorOption(action: number, taskId: number): void {
  const opt = sCursorOptions[action];
  if (opt && opt.func) {
    opt.func(taskId);
  } else {
    console.error(`[party_menu] CursorCb not ported: action=${action}`);
  }
}

/** 1:1 decomp `Task_HandleSelectionMenuInput` (party_menu.c:2740-2768). The port's
 *  input read is kept (DPAD/A/B read from gMain), but the dispatch now goes through the
 *  table `sCursorOptions[_actionList[input]].func(taskId)`:
 *    - A (default decomp:2762-2765) → func of the selected action ;
 *    - B (MENU_B_PRESSED decomp:2757-2761) → func of the LAST action (= CANCEL).
 *  SE_SELECT played here on press (port convention: the CursorCb_* do not replay it —
 *  cf. comments "SE_SELECT already played by the dispatch"). */
function Task_HandleSelectionMenuInput(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;
  const newRepKeys = rt.gMain.newAndRepeatedKeys ?? newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002;
  const DPAD_UP = 0x40, DPAD_DOWN = 0x80;
  if (newRepKeys & DPAD_UP) {
    if (_actionCursor > 0) { _actionCursor--; PlaySE(5); _renderActionMenuContents(); }
  } else if (newRepKeys & DPAD_DOWN) {
    if (_actionCursor < _actionList.length - 1) { _actionCursor++; PlaySE(5); _renderActionMenuContents(); }
  } else if (newKeys & KEY_A) {
    // 1:1 decomp default (party_menu.c:2762-2765): dispatch of the selected action.
    PlaySE(5);
    _dispatchCursorOption(_actionList[_actionCursor], taskId);
  } else if (newKeys & KEY_B) {
    // 1:1 decomp MENU_B_PRESSED (party_menu.c:2757-2761): dispatch of the LAST
    // action (actions[numActions - 1]) = CANCEL1 (mon menu) or CANCEL2 (item sub-menu).
    // Port DEVIATION FIXED: the old port ALWAYS closed the action menu back to mon choice ;
    // the decomp makes B return from the item sub-menu to the mon action menu (via CursorCb_Cancel2).
    PlaySE(5);
    _dispatchCursorOption(_actionList[_actionList.length - 1], taskId);
  }
}

// ─── BATCH 5: leaf Task_* level-up / learn-move (party_menu.c:4789-5093) ────
// 1:1 extraction of the level-up/learn `_phase` branches of the mega-handler into the
// real decomp task funcs. The `_phase` skeleton (internal transitions) STAYS
// until the final batch ; each `_phase = 'X'` carries the decomp annotation
// `= gTasks[taskId].func = Task_Y (:LINE)`. `taskId` kept (1:1 signature)
// even when unused (the port drives state via `_phase`, not gTasks[taskId]).

/** 1:1 `Task_DisplayLevelUpStatsPg1` (party_menu.c:5009-5017). Port DEVIATION: the
 *  single decomp condition `WaitFanfare(FALSE) && IsPartyMenuTextPrinterActive()
 *  != TRUE && (A||B)` is split (early-return if the printer is active, then WaitFanfare &&
 *  A/B) — identical result. */
function Task_DisplayLevelUpStatsPg1(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (_isPartyMenuTextPrinterActive()) return;         // 1:1 :5011 (half of the gate)
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002;
  if (WaitFanfare(false) && (newKeys & (KEY_A | KEY_B))) {
    PlaySE(5);                                          // 1:1 :5013 PlaySE(SE_SELECT)
    DisplayLevelUpStatsPg1();                           // 1:1 :5014 box + page 1 (deltas)
    _phase = 'levelup_pg2';  // = gTasks[taskId].func = Task_DisplayLevelUpStatsPg2 (:5015)
  }
  void taskId;
}

/** 1:1 `Task_DisplayLevelUpStatsPg2` (party_menu.c:5019-5027). */
function Task_DisplayLevelUpStatsPg2(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002;
  if (newKeys & (KEY_A | KEY_B)) {                     // 1:1 :5021 (A||B)
    PlaySE(5);                                          // 1:1 :5023 PlaySE(SE_SELECT)
    DisplayLevelUpStatsPg2();                           // 1:1 :5024 page 2 (totals)
    _phase = 'levelup_learn';  // = gTasks[taskId].func = Task_TryLearnNewMoves (:5025)
  }
  void taskId;
}

/** 1:1 `Task_TryLearnNewMoves` (party_menu.c:5048-5073) : WaitFanfare(FALSE) &&
 *  (A||B) → RemoveLevelUpStatsWindow + MonTryLearningNewMove(mon, TRUE) + dispatch.
 *  Port DEVIATION: the common switch (case 0 / MON_HAS_MAX_MOVES / default) is
 *  factored into `_dispatchLearnMoveResult` (the decomp inlines it in EACH
 *  Task_Try*) ; MON_ALREADY_KNOWS_MOVE handled here (behaviours differ between
 *  :5066 and :5088). */
function Task_TryLearnNewMoves(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002;
  if (WaitFanfare(false) && (newKeys & (KEY_A | KEY_B))) {
    PlaySE(5);  // Port DEVIATION: PlaySE(SE_SELECT) ADDED (absent from the decomp :5048-5073)
    RemoveLevelUpStatsWindow();                         // 1:1 :5054
    _itemUsedMsgText = null;
    const monLearn = _party()[_slotId];
    const learnMove = monLearn ? MonTryLearningNewMove(monLearn, true) : 0;  // 1:1 :5055
    _learnMoveState = 1;                                // 1:1 :5056 gPartyMenu.learnMoveState = 1
    if (learnMove === 0xFFFE /* MON_ALREADY_KNOWS_MOVE */) {
      _phase = 'levelup_learn_next';  // = gTasks[taskId].func = Task_TryLearningNextMove (:5066)
    } else {
      _dispatchLearnMoveResult(learnMove);             // 1:1 :5060/:5063/:5069
    }
  }
  void taskId;
}

/** 1:1 `Task_TryLearningNextMove` (party_menu.c:5075-5093) — runs every frame ;
 *  MON_ALREADY_KNOWS_MOVE → return (loops, :5088). */
function Task_TryLearningNextMove(taskId: number): void {
  const monNext = _party()[_slotId];
  const result = monNext ? MonTryLearningNewMove(monNext, false) : 0;  // 1:1 :5077
  if (result === 0xFFFE /* MON_ALREADY_KNOWS_MOVE */) return;          // 1:1 :5087-5088
  _dispatchLearnMoveResult(result);                                    // 1:1 :5082/:5085/:5090
  void taskId;
}

/** 1:1 `Task_DoLearnedMoveFanfareAfterText` (party_menu.c:4789-4796): waits for the
 *  END of the scrolling (« {STR_VAR_1} learned {STR_VAR_2}! ») then PlayFanfare(MUS_LEVEL_UP). */
function Task_DoLearnedMoveFanfareAfterText(taskId: number): void {
  if (_isPartyMenuTextPrinterActive()) return;         // 1:1 :4791
  PlayFanfare(MUS_LEVEL_UP);                            // 1:1 :4793
  _phase = 'levelup_learned_msg';  // = gTasks[taskId].func = Task_LearnNextMoveOrClosePartyMenu (:4794)
  void taskId;
}

/** 1:1 `Task_LearnNextMoveOrClosePartyMenu` (party_menu.c:4798-4812): fanfare
 *  finished + A/B → learnMoveState==1 → Task_TryLearningNextMove ; otherwise (TM/HM) →
 *  close. Port DEVIATIONS: (a) WaitFanfare(FALSE) ≈ IsFanfareTaskInactive() ; (b)
 *  PlaySE(SE_SELECT) added (absent from the decomp here) ; (c) learnMoveState==2 « never
 *  occurs » → gSpecialVar_Result=TRUE omitted ; (d) transition deferred by 1 frame
 *  (`_phase` instead of the direct call Task_TryLearningNextMove(taskId)). */
function Task_LearnNextMoveOrClosePartyMenu(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002;
  if (WaitFanfare(false) && (newKeys & (KEY_A | KEY_B))) {  // 1:1 :4800 IsFanfareTaskInactive && (A||B)
    PlaySE(5);
    _itemUsedMsgText = null;
    if (_learnMoveState === 1) _phase = 'levelup_learn_next';  // = Task_TryLearningNextMove (:4804)
    else ClosePartyScreen();                                   // = Task_ClosePartyMenu (:4810)
  }
  void taskId;
}

/** 1:1 `Task_ReplaceMoveYesNo` (party_menu.c:4815-4822): the printer handles the 3
 *  \p pages natively ; at the end of the text, puts the YesNo on top. */
function Task_ReplaceMoveYesNo(taskId: number): void {
  if (_isPartyMenuTextPrinterActive()) return;         // 1:1 :4817
  PartyMenuDisplayYesNoMenu();                          // 1:1 :4819
  _phase = 'replace_yesno';  // = gTasks[taskId].func = Task_HandleReplaceMoveYesNoInput (:4820)
  void taskId;
}

/** 1:1 `Task_HandleReplaceMoveYesNoInput` (party_menu.c:4824-4839). */
function Task_HandleReplaceMoveYesNoInput(taskId: number): void {
  const res = Menu_ProcessInputNoWrapClearOnChoose();  // 0=YES 1=NO -1=B -2=nothing
  if (res === 0) {                                     // 1:1 :4828 (YES)
    // YES → « Which move should be forgotten?{PAUSE_UNTIL_PRESS} » then summary.
    _itemUsedMsgText = _preparePartyMsg(getString('gText_WhichMoveToForget') || '');  // 1:1 :4829
    _phase = 'which_move_msg';  // = gTasks[taskId].func = Task_ShowSummaryScreenToForgetMove (:4830)
    _drawMsg();
  } else if (res === 1 || res === -1) {                // 1:1 :4832-4835 (NO/B)
    if (res === -1) PlaySE(5);  // 1:1 MENU_B_PRESSED → PlaySE(SE_SELECT), fallthrough
    StopLearningMovePrompt();                           // 1:1 :4836
  }
  void taskId;
}

/** 1:1 `Task_ShowSummaryScreenToForgetMove` (party_menu.c:4841-4848): waits for the
 *  end of the printer (the A that acknowledges {PAUSE_UNTIL_PRESS} is consumed by the
 *  pause) → sPartyMenuInternal->exitCallback = CB2_ShowSummaryScreenToForgetMove
 *  + Task_ClosePartyMenu (fade + teardown). */
function Task_ShowSummaryScreenToForgetMove(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (_isPartyMenuTextPrinterActive()) return;         // 1:1 :4843
  _learnMoveSlot = _slotId;                             // gPartyMenu.slotId kept (summary async)
  _learnMoveReturnCb = rt.gMain.savedCallback ?? null; // gPartyMenu.exitCallback kept
  _partyTransientExitCb = CB2_ShowSummaryScreenToForgetMove;  // 1:1 :4845 exitCallback = CB2_...
  _itemUsedMsgText = null;
  ClosePartyScreen();                                  // 1:1 :4846 Task_ClosePartyMenu
  void taskId;
}

/** 1:1 `Task_ReturnToPartyMenuWhileLearningMove` (party_menu.c:4860-4869): after
 *  the entry fade, dispatches according to the choice made in the summary select-move. */
function Task_ReturnToPartyMenuWhileLearningMove(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!rt.gPaletteFade.active) {                       // 1:1 :4862
    if (GetMoveSlotToReplace() !== 4 /* MAX_MON_MOVES */)  // 1:1 :4864
      DisplayPartyMenuForgotMoveMessage();             // 1:1 :4865
    else
      StopLearningMovePrompt();                         // 1:1 :4867
  }
  void taskId;
}

/** 1:1 `Task_PartyMenuReplaceMove` (party_menu.c:4882-4895): at the end of the text
 *  gText_12PoofForgotMove → RemoveMonPPBonus + SetMonMoveSlot(data1, slot) then
 *  Task_LearnedMove. (Merges the former helper `_taskPartyMenuReplaceMove` + the printer
 *  gate that lived in the `forgot_move_msg` branch.) */
function Task_PartyMenuReplaceMove(taskId: number): void {
  if (_isPartyMenuTextPrinterActive()) return;         // 1:1 :4887
  const mon = _party()[_slotId];                       // 1:1 :4889
  if (mon) {
    RemoveMonPPBonus(mon, GetMoveSlotToReplace());              // 1:1 :4890
    SetMonMoveSlot(mon, _learnMoveData1, GetMoveSlotToReplace());  // 1:1 :4892 (move = gPartyMenu.data1)
  }
  Task_LearnedMove();                                  // 1:1 :4893
  void taskId;
}

/** 1:1 `Task_StopLearningMoveYesNo` (party_menu.c:4906-4913): waits for the end of the
 *  text « Stop trying to teach {move}? » then puts the YesNo on top. */
function Task_StopLearningMoveYesNo(taskId: number): void {
  if (_isPartyMenuTextPrinterActive()) return;         // 1:1 :4908
  PartyMenuDisplayYesNoMenu();                          // 1:1 :4910
  _phase = 'stop_learning_yesno';  // = gTasks[taskId].func = Task_HandleStopLearningMoveYesNoInput (:4911)
  void taskId;
}

/** 1:1 `Task_HandleStopLearningMoveYesNoInput` (party_menu.c:4915-4947). Port
 *  DEVIATION: the decomp branches HERE to Task_TryLearningNextMoveAfterText
 *  (learnMoveState==1, :4928) vs Task_ClosePartyMenuAfterText (:4934) when it
 *  displays gText_MoveNotLearned ; the port always sets 'move_not_learned_msg'
 *  and decides at the end of the text (identical result — learnMoveState is
 *  frozen). The NO/B re-display uses DisplayMonNeedsToReplaceMove (≙ DisplayLearnMove
 *  Message(gText_PkmnNeedsToReplaceMove) + func=Task_ReplaceMoveYesNo, :4941-4944). */
function Task_HandleStopLearningMoveYesNoInput(taskId: number): void {
  const res = Menu_ProcessInputNoWrapClearOnChoose();
  if (res === 0) {                                     // 1:1 :4921 (YES = stop)
    const monStop = _party()[_slotId];
    _itemUsedMsgText = _preparePartyMsg(getString('gText_MoveNotLearned') || '',   // 1:1 :4922-4925
      monStop?.nickname ?? '', gMoveNames[_learnMoveData1] ?? '');
    _phase = 'move_not_learned_msg';  // = gTasks[taskId].func = Task_TryLearningNextMoveAfterText (:4928) / Task_ClosePartyMenuAfterText (:4934)
    _drawMsg();
  } else if (res === 1 || res === -1) {                // 1:1 :4937-4940 (NO/B)
    if (res === -1) PlaySE(5);  // 1:1 MENU_B_PRESSED → PlaySE(SE_SELECT), fallthrough
    DisplayMonNeedsToReplaceMove(_learnMoveData1);     // 1:1 :4941-4944
  }
  void taskId;
}

/** 1:1 `Task_TryLearningNextMoveAfterText` (party_menu.c:4949-4953): waits for the
 *  end of the printer then Task_TryLearningNextMove. Port DEVIATION: ALSO includes the
 *  Task_ClosePartyMenuAfterText branch (learnMoveState!=1 → close) that the decomp
 *  branches to upstream (cf. Task_HandleStopLearningMoveYesNoInput). */
function Task_TryLearningNextMoveAfterText(taskId: number): void {
  if (_isPartyMenuTextPrinterActive()) return;         // 1:1 :4951
  _itemUsedMsgText = null;
  if (_learnMoveState === 1) _phase = 'levelup_learn_next';  // = Task_TryLearningNextMove (:4952)
  else ClosePartyScreen();                                   // = Task_ClosePartyMenuAfterText
  void taskId;
}

// ─── BATCH 6: leaf Task_* message / yes-no / field-move sub-states ─────────
// 1:1 extraction of the REMAINING `_phase` branches of the mega-handler. Each inline
// body is moved VERBATIM (behaviour STRICTLY unchanged) to its decomp task func ;
// `taskId` kept (1:1 signature) even when the port drives via `_phase` / module-scope.
// Port-vs-decomp divergences KEPT + annotated as Port DEVIATION.
// (`switching`/`hp_anim`/`action_menu` are already delegations via renames +
// BATCH 2 ; `softboiled_msg` stays in the mega-handler — see the comment there.)

/** 1:1 `Task_ClosePartyMenuAfterText` (party_menu.c:4472-4480): waits for the end of the
 *  printer then closes the menu. NO extra press: the A that lifts the final
 *  {PAUSE_UNTIL_PRESS} of the message is consumed by the printer's pause.
 *  Port DEVIATION: the logic `if (gPartyMenuUseExitCallback == FALSE)
 *  sPartyMenuInternal->exitCallback = NULL` + Task_ClosePartyMenu (:4476-4478) is
 *  encapsulated in ClosePartyScreen ; `_itemUsedMsgText = null` = port cleanup of the
 *  message buffer. */
function Task_ClosePartyMenuAfterText(taskId: number): void {
  if (_isPartyMenuTextPrinterActive()) return;   // 1:1 :4474
  _itemUsedMsgText = null;
  ClosePartyScreen();                            // 1:1 :4476-4478 (exitCallback + Task_ClosePartyMenu)
  void taskId;
}

/** 1:1 `Task_ReturnToChooseMonAfterText` (party_menu.c:1745-1761): at the end of the
 *  printer, clears WIN_MSG then RETURNS to mon choice (does NOT close the menu).
 *  Shared by `field_move_err` (missing badge / can't-use: CursorCb_FieldMove already
 *  removed the action window) AND `helditem_msg`. The final {PAUSE_UNTIL_PRESS} is
 *  lifted INSIDE the printer by the player's A → no extra press here.
 *  Port DEVIATIONS: (a) the link branch `Task_WaitForLinkAndReturnToChooseMon`
 *  (:1751-1754) is non-solo (never active) ; (b) ClearStdWindowAndFrameToTransparent
 *  + ClearWindowTilemap(WIN_MSG) + DisplayPartyMenuStdMessage(CHOOSE_MON) +
 *  func=Task_HandleChooseMonInput (:1749/:1757-1758) = reset action list +
 *  `_phase='open'` + _drawMsg ; (c) for `helditem_msg` the decomp is
 *  Task_UpdateHeldItemSprite (:3255) whose HEAD (UpdatePartyMonHeldItemSprite,
 *  :3261) is done at the transition site (`_updatePartyMonHeldItem`, ~:2770 /
 *  switch_items_yesno) ; the TAIL (:3269 Task_ReturnToChooseMonAfterText) = this
 *  leaf. */
function Task_ReturnToChooseMonAfterText(taskId: number): void {
  if (_isPartyMenuTextPrinterActive()) return;   // 1:1 :1747
  _itemUsedMsgText = null;
  _actionList = [];
  _actionCursor = 0;
  _actionSubMenu = 'mon';
  _phase = 'open';                               // = gTasks[taskId].func = Task_HandleChooseMonInput (:1758)
  _drawMsg();                                    // 1:1 :1757 DisplayPartyMenuStdMessage(CHOOSE_MON)
  void taskId;
}

/** 1:1 `Task_CancelAfterAorBPress` (party_menu.c:3838-3842): `if (JOY_NEW(A) ||
 *  JOY_NEW(B)) CursorCb_Cancel1(taskId)`. Field-move messages « Can't use that here. »
 *  etc. WITHOUT {PAUSE_UNTIL_PRESS} → waits for an A/B press then CursorCb_Cancel1
 *  (party_menu.c:3062: PlaySE(SE_SELECT) + PartyMenuRemoveWindow×2 +
 *  DisplayPartyMenuStdMessage(CHOOSE_MON) + func=Task_HandleChooseMonInput).
 *  Port DEVIATIONS: (a) printer gate ADDED (the decomp Task_CancelAfterAorBPress has NO
 *  IsPartyMenuTextPrinterActive — harmless: by the time of the press the printer is
 *  done) ; (b) CursorCb_Cancel1 inlined (reset action list + `_phase='open'` +
 *  _drawMsg) ; the DAYCARE variant (CHOOSE_MON_2, :3067-3068) is non-solo. */
function Task_CancelAfterAorBPress(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (_isPartyMenuTextPrinterActive()) return;   // Port DEVIATION: gate ADDED (absent :3838-3842)
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002;
  if (newKeys & (KEY_A | KEY_B)) {               // 1:1 :3840 JOY_NEW(A_BUTTON) || JOY_NEW(B_BUTTON)
    PlaySE(5);  // 1:1 :3064 CursorCb_Cancel1 PlaySE(SE_SELECT)
    _itemUsedMsgText = null;
    _actionList = [];
    _actionCursor = 0;
    _actionSubMenu = 'mon';
    _phase = 'open';                             // = gTasks[taskId].func = Task_HandleChooseMonInput (:3071)
    _drawMsg();                                  // 1:1 :3070 DisplayPartyMenuStdMessage(CHOOSE_MON)
  }
  void taskId;
}

/** 1:1 `Task_HandleFieldMoveExitAreaYesNoInput` (party_menu.c:3797-3814): Yes/No of the
 *  field-move exit-area (Teleport « Want to return to the healing spot used last in {STR_VAR_1}? » / Dig).
 *    case 0 (YES)  : exitCallback = CB2_ReturnToField ; Task_ClosePartyMenu.
 *    case 1/B (NO): gFieldCallback2=NULL; gPostMenuFieldCallback=NULL; back to mon choice.
 *  Port DEVIATIONS: (a) YES → `_partyTransientExitCb = CB2_ReturnToField_Manual` (≙
 *  gPartyMenu.exitCallback = CB2_ReturnToField) + ClosePartyScreen (≙ Task_ClosePartyMenu) ;
 *  (b) NO/B → the decomp calls Task_ReturnToChooseMonAfterText(taskId) (:3811) but
 *  the port INLINES the mon-choice return WITHOUT the printer gate and WITHOUT `_actionSubMenu='mon'`
 *  (behaviour kept verbatim — divergence NOT fixed). */
function Task_HandleFieldMoveExitAreaYesNoInput(taskId: number): void {
  const res = Menu_ProcessInputNoWrapClearOnChoose();  // -2 nothing, -1 B, 0 YES, 1 NO
  if (res === 0) {
    _itemUsedMsgText = null;
    _partyTransientExitCb = CB2_ReturnToField_Manual;  // 1:1 :3802 exitCallback = CB2_ReturnToField
    ClosePartyScreen();                                // 1:1 :3803 Task_ClosePartyMenu
  } else if (res === 1 || res === -1) {
    PlaySE(5);  // 1:1 :3806 MENU_B_PRESSED → PlaySE(SE_SELECT), fallthrough
    _itemUsedMsgText = null;
    const g = globalThis as Record<string, unknown>;
    g.gFieldCallback2 = null;                          // 1:1 :3809 gFieldCallback2 = NULL
    g.gPostMenuFieldCallback = null;                   // 1:1 :3810 gPostMenuFieldCallback = NULL
    _actionList = [];
    _actionCursor = 0;
    _phase = 'open';  // Port DEVIATION: Task_ReturnToChooseMonAfterText (:3811) inlined WITHOUT gate/_actionSubMenu
    _drawMsg();
  }
  void taskId;
}

/** 1:1 `Task_HandleSwitchItemsYesNoInput` (party_menu.c:3163-3199): Yes/No
 *  « Would you like to switch the two items? ». YES → RemoveBagItem(new) ; if no room to
 *  return the old one → rollback + « The BAG is full. » (:3171) ; otherwise GiveItemToMon(new) +
 *  « The {STR_VAR_2} was taken and replaced with the {STR_VAR_1}. » (:3186). NO/B → keeps the item (:3195).
 *  Port DEVIATION: ALSO includes the variant Task_HandleSwitchItemsFromBagYesNoInput
 *  (party_menu.c:5478-5513) via `_giveFromBag` — the two differ only in the continuation
 *  Task_* (GIVE party→bag = Task_UpdateHeldItemSprite/'helditem_msg' vs GIVE-FROM-BAG =
 *  Task_UpdateHeldItemSpriteAndClosePartyMenu/'item_used_msg'). BAG keys go through
 *  GetBagItemKey (TM/HM enum-numbered → move-named). Mail (ItemIsMail, :3179/:5494)
 *  is out of scope for this port (Task_WriteMailToGiveMon*). */
function Task_HandleSwitchItemsYesNoInput(taskId: number): void {
  const res = Menu_ProcessInputNoWrapClearOnChoose();  // 0=YES 1=NO -1=B
  if (res === 0) {
    const mon = gPlayerParty[_slotId];
    RemoveBagItem(GetBagItemKey(_giveNewItem), 1);  // BAG key (TM/HM enum-numbered → move-named)
    if (AddBagItem(GetBagItemKey(_giveOldItem), 1) === false) {
      // 1:1 :3171 no room to return the old one → rollback (re-add new to the bag).
      AddBagItem(GetBagItemKey(_giveNewItem), 1);
      _itemUsedMsgText = _preparePartyMsg(getString('gText_BagFullCouldNotRemoveItem') || '');
    } else if (mon) {
      // 1:1 :3186 swap: gives the new one, message « The {STR_VAR_2} was taken and replaced with the {STR_VAR_1}. »
      GiveItemToMon(mon, _giveNewItem);
      _updatePartyMonHeldItem(_slotId);
      _itemUsedMsgText = _preparePartyMsg(getString('gText_SwitchedPkmnItem') || '',
        GetItemName(_giveNewItem), GetItemName(_giveOldItem));
    }
    // Continuation: GIVE (party→bag) returns to mon choice (phase 'helditem_msg') ;
    // GIVE-FROM-BAG (#12) closes → BAG (phase 'item_used_msg' = close→savedCallback).
    // 1:1: Task_HandleSwitchItemsYesNoInput (3186) vs Task_HandleSwitchItemsFromBag
    // YesNoInput (5501) differ only in the continuation Task_*.
    _phase = _giveFromBag ? 'item_used_msg' : 'helditem_msg';
    _drawMsg();
  } else if (res === 1 || res === -1) {
    // 1:1 :3199 NO/B → keeps the item. GIVE: Task_ReturnToChooseMonAfterText → the
    // message "Would you like to switch the two items?" has NO {PAUSE_UNTIL_PRESS} → returns
    // IMMEDIATELY to mon choice (WITHOUT waiting for A/B). GIVE-FROM-BAG (#12): 1:1
    // Task_HandleSwitchItemsFromBagYesNoInput case 1 → Task_UpdateHeldItemSpriteAnd
    // ClosePartyMenu = closes directly → BAG.
    PlaySE(5);  // 1:1 MENU_B_PRESSED replays SE_SELECT
    _itemUsedMsgText = null;
    if (_giveFromBag) {
      ClosePartyScreen();          // → CB2_ReturnToBagMenu (savedCallback)
    } else {
      _actionList = [];
      _actionCursor = 0;
      _phase = 'open';
      _drawMsg();  // → "Choose a POKéMON."
    }
  }
  void taskId;
}

/** Input handler 1:1 decomp `Task_HandleChooseMonInput` (party_menu.c:1260):
 *    A → if cancel slot: close, else: action menu (SUMMARY/ITEM/CANCEL)
 *    B → close
 *    START → MoveCursorToConfirm (= no-op if not chooseHalf)
 *    DPAD → cursor nav */
function Task_PartyMenu_HandleInput(_task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp: during PARTY_ACTION_SWITCHING the decomp's task func IS
  // Task_SlideSelectedSlotsOffscreen/Onscreen (not the input handler) → input
  // ignored, only the slide anim is ticked. (party_menu.c:2864/2962)
  if (_phase === 'switching') { _slideTaskFn?.(); return; }
  // Action-menu sub-state: 1:1 the decomp task func would be Task_HandleSelectionMenuInput
  // (party_menu.c:2740) ; here the _phase stays (batches 4-6 will kill the state machine).
  if (_phase === 'action_menu') { Task_HandleSelectionMenuInput(_task.taskId); return; }
  // Move-choice sub-state (Ether/Elixir/PP UP/PP MAX single-move): 1:1 decomp
  // Task_HandleWhichMoveInput (party_menu.c:4591) — Menu_ProcessInput on the move list.
  if (_phase === 'which_move_input') { Task_HandleWhichMoveInput(_task.taskId); return; }
  // hp_anim sub-state: 1:1 decomp Task_PartyMenuModifyHP (party_menu.c:1839).
  if (_phase === 'hp_anim') { Task_PartyMenuModifyHP(_task.taskId); return; }
  // Item-used message sub-state: 1:1 decomp Task_ClosePartyMenuAfterText (party_menu.c:4472).
  if (_phase === 'item_used_msg') { Task_ClosePartyMenuAfterText(_task.taskId); return; }
  // Field-move message sub-states (badge/can't-use = Task_ReturnToChooseMonAfterText
  // :1745) and held-item (Task_UpdateHeldItemSprite :3255, tail = Task_ReturnTo
  // ChooseMonAfterText): A/B → back to mon choice (does NOT close the menu).
  if (_phase === 'field_move_err' || _phase === 'helditem_msg') { Task_ReturnToChooseMonAfterText(_task.taskId); return; }
  // Field-move message sub-state without pause: 1:1 decomp Task_CancelAfterAorBPress (party_menu.c:3838).
  if (_phase === 'field_move_cancel') { Task_CancelAfterAorBPress(_task.taskId); return; }
  // Softboiled message sub-state (HP restored / unusable): A/B → continuation
  // (Task_FinishSoftboiled or receiver re-choice). 1:1 decomp Task_FinishSoftboiled /
  // Task_ChooseNewMonForSoftboiled (which wait for !IsPartyMenuTextPrinterActive ;
  // our msg = {PAUSE_UNTIL_PRESS} → ack by A/B).
  if (_phase === 'softboiled_msg') {
    if (_isPartyMenuTextPrinterActive()) return;  // 1:1 printer gate (cf item_used_msg)
    const newKeys = rt.gMain.newKeys;
    const KEY_A = 0x0001, KEY_B = 0x0002;
    if (newKeys & (KEY_A | KEY_B)) {
      PlaySE(5);  // SE_SELECT
      _itemUsedMsgText = null;
      const cb = _softboiledMsgOnAck; _softboiledMsgOnAck = null;
      cb?.();
    }
    return;
  }
  // Yes/No field-move exit-area sub-state: 1:1 Task_HandleFieldMoveExitAreaYesNoInput (party_menu.c:3797).
  if (_phase === 'fieldmove_yesno') { Task_HandleFieldMoveExitAreaYesNoInput(_task.taskId); return; }
  // Yes/No item-swap sub-state: 1:1 Task_HandleSwitchItemsYesNoInput (party_menu.c:3163).
  if (_phase === 'switch_items_yesno') { Task_HandleSwitchItemsYesNoInput(_task.taskId); return; }
  // Level-up / learn-move sub-states — 1:1 decomp: each `_phase` delegates to its
  // leaf task func (BATCH 5). The `_phase` skeleton (transitions) stays until the
  // final batch ; the 1:1 bodies live in the Task_* above (party_menu.c:4789-5093).
  if (_phase === 'levelup_pg1') { Task_DisplayLevelUpStatsPg1(_task.taskId); return; }
  if (_phase === 'levelup_pg2') { Task_DisplayLevelUpStatsPg2(_task.taskId); return; }
  if (_phase === 'levelup_learn') { Task_TryLearnNewMoves(_task.taskId); return; }
  if (_phase === 'levelup_learn_next') { Task_TryLearningNextMove(_task.taskId); return; }
  if (_phase === 'levelup_learned_fanfare') { Task_DoLearnedMoveFanfareAfterText(_task.taskId); return; }
  if (_phase === 'levelup_learned_msg') { Task_LearnNextMoveOrClosePartyMenu(_task.taskId); return; }
  if (_phase === 'levelup_replace_msg') { Task_ReplaceMoveYesNo(_task.taskId); return; }
  if (_phase === 'replace_yesno') { Task_HandleReplaceMoveYesNoInput(_task.taskId); return; }
  if (_phase === 'which_move_msg') { Task_ShowSummaryScreenToForgetMove(_task.taskId); return; }
  if (_phase === 'learnmove_return') { Task_ReturnToPartyMenuWhileLearningMove(_task.taskId); return; }
  if (_phase === 'forgot_move_msg') { Task_PartyMenuReplaceMove(_task.taskId); return; }
  if (_phase === 'stop_learning_msg') { Task_StopLearningMoveYesNo(_task.taskId); return; }
  if (_phase === 'stop_learning_yesno') { Task_HandleStopLearningMoveYesNoInput(_task.taskId); return; }
  if (_phase === 'move_not_learned_msg') { Task_TryLearningNextMoveAfterText(_task.taskId); return; }
  if (_phase !== 'open') return;
  // 1:1 decomp: in phase 'open', the decomp's task func IS
  // Task_HandleChooseMonInput (party_menu.c:1259). Batch 4 = extraction: the choose-mon
  // dispatch (A/B/START) now lives in Task_HandleChooseMonInput /
  // HandleChooseMonSelection / HandleChooseMonCancel / PartyMenuButtonHandler /
  // GetCurrentPartySlotPtr / IsSelectedMonNotEgg (above).
  Task_HandleChooseMonInput(_task.taskId);
}

export function VBlankCB_PartyMenuRun(): void { /* automatic transfers */ }
export function MainCB2_PartyMenuRun(): void { /* tasks/fade tick auto via runtime */ }

export function CB2_InitPartyMenu(): void {
  const rt = getRuntime();
  if (!rt) return;
  switch (rt.gMain.state) {
    case 0: rt.SetVBlankCallback(null); rt.gMain.state++; break;
    case 1: rt.gMain.state++; break;
    case 2: rt.gMain.state++; break;
    case 3:
      ResetPaletteFade();
      rt.gPaletteFade.bufferTransferDisabled = true;
      rt.gMain.state++; break;
    case 4:
      ResetSpriteData();
      // 1:1 decomp `ShowPartyMenu` case 4 (party_menu.c:584): FreeAllSpritePalettes().
      // Without it, the overworld's OBJ palette tags (weather×2 + GENERAL_0/1 in [12,16))
      // stayed marked → LoadSpritePalette(pokeball/status/helditem) returned 0xFF →
      // paletteBank=255 → pokeball/SEND OUT/big-icon BLACK. (The bag already did it;
      // the OW re-establishes its palettes on return via CB2_ReturnToField.) [[diag-glitches-2026-06-18]]
      FreeAllSpritePalettes();
      rt.gMain.state++; break;
    case 5: rt.gMain.state++; break;
    case 6: ResetTasks(); rt.gMain.state++; break;
    case 7:
      _initPartyBgs(rt);
      _graphicsReady = false; _graphicsLoading = false;
      _windowsReady = false; _windowsLoading = false;
      rt.gMain.state++; break;
    case 8:
      if (!_loadPartyGraphicsCb2(rt)) break;
      rt.gMain.state++; break;
    case 9:
      if (!_windowsReady) {
        if (!_windowsLoading) {
          _windowsLoading = true;
          void _loadPartyWindowsCb2(rt).then(() => {
            _windowsReady = true;
            _windowsLoading = false;
          }).catch((e) => {
            // BLOQ-1 fail-open + Rule 3: without .catch, a failure (preloadTextWindowFrames /
            // loadGbaPal) left _windowsLoading=true forever → case 9 frozen for good.
            // InitWindows already set the window structure ; we advance in degraded mode.
            console.error('[party-screen] windows load failed — party menu degraded WITHOUT freeze', e);
            _windowsReady = true;
            _windowsLoading = false;
          });
        }
        break;
      }
      rt.gMain.state++; break;
    case 10: _phase = 'open'; rt.gMain.state++; break;
    case 11: _drawAllSlots(); _drawMsg(); _drawCancelButtonWindow(); rt.gMain.state++; break;
    case 12:
      _inputTaskId = rt.CreateTask(Task_PartyMenu_HandleInput, 0);
      // 1:1 decomp: reset icon anim state per slot (animDelayCounter /
      // animCmdIndex / animNum=0 sAnim_0 / mode). AnimatePartySlot (case 14)
      // will then set the mode + selected/deselected offset.
      _iconAnimDelay = [0, 0, 0, 0, 0, 0];
      _iconAnimCmdIdx = [0, 0, 0, 0, 0, 0];
      _iconAnimNum = [0, 0, 0, 0, 0, 0];
      _iconMode = [0, 0, 0, 0, 0, 0];
      _bounceTaskId = rt.CreateTask(Task_PartyMenu_BounceIcon, 1);
      rt.gMain.state++; break;
    case 13:
      // 1:1 fix (party screen icon palette bug): SYNCHRONOUSLY reserve the icon OBJ
      // palette banks (ICON_OBJ_PAL_BASE..+5) BEFORE the async LoadSpritePalette
      // (pokeball/status/helditem). The icons load DIRECTLY (LoadPaletteObj) into these
      // fixed banks ; without this reservation the allocator thinks they are free and
      // takes them for the pokeball/status (depending on the earlier OW/bag state) → palette
      // collision (icons corrupted, repaired by going through a summary which reallocates).
      for (let b = 0; b < 6; b++) ReserveSpritePaletteSlot(ICON_OBJ_PAL_BASE + b, TAG_ICON_PAL_RESERVE + b);
      // Spawn icon OAMs + cancel button + slot pokeballs async, advance immediately.
      void _spawnIconOams();
      // Sequence: _spawnCancelButtonOam loads tiles → then _spawnSlotPokeballOams reuses them.
      void _spawnCancelButtonOam().then(() => { _spawnSlotPokeballOams(); });
      // 1:1 decomp LoadPartyMenuAilmentGfx + statusSpriteId per box +
      // SetPartyMonAilmentGfx (party_menu.c:4188-4205).
      void _loadStatusIconsGfx().then(() => {
        _spawnStatusOams();
        for (let i = 0; i < 6; i++) _updatePartyMonAilmentGfx(i);
      });
      // 1:1 decomp LoadHeldItemIcons + itemSpriteId per box + Update
      // PartyMonHeldItemSprite (party_menu.c:4021-4063).
      void _loadHeldItemGfx().then(() => {
        _spawnHeldItemOams();
        for (let i = 0; i < 6; i++) _updatePartyMonHeldItem(i);
      });
      rt.gMain.state++; break;
    case 14:
      // 1:1 decomp `AnimatePartySlot(gPartyMenu.slotId, 1)` (party_menu.c:1116):
      // initial highlight of slot 0 + default unselected for the other mons.
      for (let i = 0; i < 6; i++) AnimatePartySlot(i, 0);
      AnimatePartySlot(_slotId, 1);
      rt.gMain.state++; break;
    case 15: rt.gMain.state++; break;
    case 16: rt.gMain.state++; break;
    case 17: rt.gMain.state++; break;
    case 18: rt.gMain.state++; break;
    case 19:
      BlendPalettes(0xFFFFFFFF, 16, 0);
      rt.gMain.state++; break;
    case 20:
      FadeScreen(FADE_FROM_BLACK, 0);
      rt.gPaletteFade.bufferTransferDisabled = false;
      PlaySE(6);
      rt.gMain.state++; break;
    default:
      rt.SetVBlankCallback(VBlankCB_PartyMenuRun);
      rt.SetMainCallback2(MainCB2_PartyMenuRun);
      _isOpen = true;
      // 1:1 decomp CB2_ReturnToPartyMenuFromSummaryScreen → Task_TryCreate
      // SelectionWindow (party_menu.c:2731) → CreateSelectionWindow : on return
      // from the summary, the selection window re-opens on the mon just viewed.
      // playSe=false : the SE_SELECT was played at CursorCb_Summary (entry),
      // CreateSelectionWindow does not replay it.
      if (_reopenActionMenuAfterInit) {
        _reopenActionMenuAfterInit = false;
        _openActionMenu(rt, false);
      } else if (_pendingGiveMessage) {
        // 1:1 decomp: after reopen (CB2_GiveHoldItem → Task_GiveHoldItem), the message
        // « {STR_VAR_1} was given the {STR_VAR_2} to hold. » (DisplayGaveHeldItemMessage)
        // shows INSIDE the party menu → A/B back to mon choice (phase 'helditem_msg', shared with TAKE).
        _itemUsedMsgText = _pendingGiveMessage;
        _pendingGiveMessage = null;
        _phase = 'helditem_msg';
        _drawMsg();
      } else if (_pendingSwitchPrompt) {
        // 1:1: mon already holds an item → Yes/No swap prompt on reopen.
        _pendingSwitchPrompt = false;
        _showSwitchHoldItemsPrompt();
      } else if (_pendingLearnMoveReturn) {
        // 1:1 Task_ReturnToPartyMenuWhileLearningMove (:4860): return from the summary
        // select-move — the dispatch (chosen slot vs cancelled) waits for the end of the fade.
        _pendingLearnMoveReturn = false;
        _phase = 'learnmove_return';
      }
      return;
  }
}

export function IsPartyScreenOpen(): boolean {
  return _isOpen;
}

export function OpenPartyScreen(_onCloseLegacy?: () => void): void {
  if (_isOpen) return;
  void _onCloseLegacy;
  // 1:1 decomp `CB2_PartyMenuFromStartMenu` (party_menu.c:5354):
  //   InitPartyMenu(PARTY_MENU_TYPE_FIELD, PARTY_LAYOUT_SINGLE,
  //                 PARTY_ACTION_CHOOSE_MON, FALSE, PARTY_MSG_CHOOSE_MON,
  //                 Task_HandleChooseMonInput, CB2_ReturnToFieldWithOpenMenu);
  _menuType = PARTY_MENU_TYPE_FIELD;
  _partyAction = PARTY_ACTION_CHOOSE_MON;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu_Manual;
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => {
    console.error('[party-screen] preload failed', e);
  });
}

// ─── DAYCARE mode (daycare deposit) — 1:1 party_menu.c:6197-6231 ───────────────

/** 1:1 decomp `void ChooseMonForDaycare(void)` (party_menu.c:6197-6200):
 *  ```c
 *  InitPartyMenu(PARTY_MENU_TYPE_DAYCARE, PARTY_LAYOUT_SINGLE, PARTY_ACTION_CHOOSE_MON,
 *      FALSE, PARTY_MSG_CHOOSE_MON_2, Task_HandleChooseMonInput, BufferMonSelection);
 *  ```
 *  keepCursorPos=FALSE → slotId=0. exitCallback (= gMain.savedCallback in our port)
 *  = BufferMonSelection. Called by ChooseSendDaycareMon (daycare.ts) via the
 *  globalThis bridge (ESM cycle party_menu → overworld → script_pokemon_util → daycare). */
export function ChooseMonForDaycare(): void {
  if (_isOpen) return;
  _menuType = PARTY_MENU_TYPE_DAYCARE;
  _partyAction = PARTY_ACTION_CHOOSE_MON;
  _slotId = 0;  // keepCursorPos = FALSE
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = BufferMonSelection;  // gPartyMenu.exitCallback
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => {
    console.error('[party-screen] daycare preload failed', e);
  });
}

/** 1:1 decomp `static void BufferMonSelection(void)` (party_menu.c:6208-6215):
 *  ```c
 *  gSpecialVar_0x8004 = GetCursorSelectionMonId();
 *  if (gSpecialVar_0x8004 >= PARTY_SIZE) gSpecialVar_0x8004 = PARTY_NOTHING_CHOSEN;
 *  gFieldCallback2 = CB2_FadeFromPartyMenu;
 *  SetMainCallback2(CB2_ReturnToField);
 *  ```
 *  Runs as CB2 (exitCallback) after the party menu teardown. */
function BufferMonSelection(): void {
  let monId = GetCursorSelectionMonId();
  if (monId >= PARTY_SIZE) monId = PARTY_NOTHING_CHOSEN;
  VarSet(0x8004, monId);  // gSpecialVar_0x8004
  (globalThis as Record<string, unknown>).gFieldCallback2 = CB2_FadeFromPartyMenu;
  getRuntime().SetMainCallback2(CB2_ReturnToField_Manual);
}

/** 1:1 decomp `bool8 CB2_FadeFromPartyMenu(void)` (party_menu.c:6217-6222):
 *  FadeInFromBlack() + CreateTask(Task_PartyMenuWaitForFade, 10) ; return TRUE.
 *  Runs via gFieldCallback2 (RunFieldCallback_Manual, field-return case 2).
 *  FillPalBufferBlack BEFORE the fade = established anti-flash pattern
 *  (FieldCallback_PrepareFadeInFromMenu above). */
function CB2_FadeFromPartyMenu(): boolean {
  FillPalBufferBlack();
  FadeScreen(FADE_FROM_BLACK, 0);  // = FadeInFromBlack()
  getRuntime().CreateTask(Task_PartyMenuWaitForFade, 10);
  return true;
}

/** 1:1 decomp `static void Task_PartyMenuWaitForFade(u8 taskId)` (party_menu.c:6224-6231):
 *  ```c
 *  if (IsWeatherNotFadingIn()) {
 *      DestroyTask(taskId);
 *      UnlockPlayerFieldControls();
 *      ScriptContext_Enable();
 *  }
 *  ```
 *  + SignalWaitState (port: the `waitstate` opcode of the byte-VM — appended after
 *  `special ChooseSendDaycareMon`, def_special waitstate=1 — waits for the latch). */
function Task_PartyMenuWaitForFade(task: DecompTask): void {
  if (IsWeatherNotFadingIn()) {
    getRuntime().DestroyTask(task.taskId);
    UnlockPlayerFieldControls();
    ScriptContext_Enable();
    ((globalThis as Record<string, unknown>).__SignalWaitState as (() => void) | undefined)?.();
  }
}

// ─── Move Deleter + Move Relearner ─────────
//     1:1 party_menu.c:6262-6376. PARTY_ACTION_CHOOSE_AND_CLOSE modes: open the
//     party screen, choose a mon, close ; the slot is read back by the exit CB
//     (BufferMonSelection already ported, or CB2_ChooseMonForMoveRelearner below).
//     The opening follows the ChooseMonForDaycare precedent (async _loadAssets →
//     savedCallback = exitCallback → SetMainCallback2(CB2_InitPartyMenu)) ; the decomp
//     LockPlayerFieldControls + FadeScreen(FADE_TO_BLACK) is absorbed by this path
//     (the return re-lights via CB2_FadeFromPartyMenu, cf. daycare).

/** 1:1 decomp `void ChoosePartyMon(void)` (party_menu.c:6262-6267) + its
 *  `Task_ChoosePartyMon` (:6269-6277):
 *  ```c
 *  InitPartyMenu(PARTY_MENU_TYPE_CHOOSE_MON, PARTY_LAYOUT_SINGLE,
 *      PARTY_ACTION_CHOOSE_AND_CLOSE, FALSE, PARTY_MSG_CHOOSE_MON,
 *      Task_HandleChooseMonInput, BufferMonSelection);
 *  ```
 *  exitCallback = BufferMonSelection (already ported → gSpecialVar_0x8004 = slot). Used
 *  by the Move Deleter (LilycoveCity_MoveDeletersHouse) to choose the mon. */
export function ChoosePartyMon(): void {
  if (_isOpen) return;
  _menuType = PARTY_MENU_TYPE_CHOOSE_MON;
  _partyAction = PARTY_ACTION_CHOOSE_AND_CLOSE;
  _slotId = 0;  // keepCursorPos = FALSE
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = BufferMonSelection;  // gPartyMenu.exitCallback
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => {
    console.error('[party-screen] ChoosePartyMon preload failed', e);
  });
}

/** 1:1 decomp `void ChooseMonForMoveRelearner(void)` (party_menu.c:6279-6284) +
 *  `Task_ChooseMonForMoveRelearner` (:6286-6294):
 *  ```c
 *  InitPartyMenu(PARTY_MENU_TYPE_MOVE_RELEARNER, PARTY_LAYOUT_SINGLE,
 *      PARTY_ACTION_CHOOSE_AND_CLOSE, FALSE, PARTY_MSG_CHOOSE_MON,
 *      Task_HandleChooseMonInput, CB2_ChooseMonForMoveRelearner);
 *  ```
 *  exitCallback = CB2_ChooseMonForMoveRelearner. Move Relearner
 *  (FallarborTown_MoveRelearnersHouse). Port DEVIATION: the per-slot rendering
 *  DisplayPartyPokemonDataForRelearner (ABLE_2/NOT_ABLE_2) is not wired (CHOOSE_AND_CLOSE
 *  mode = no action menu ; cosmetic — debt flagged). */
export function ChooseMonForMoveRelearner(): void {
  if (_isOpen) return;
  _menuType = PARTY_MENU_TYPE_MOVE_RELEARNER;
  _partyAction = PARTY_ACTION_CHOOSE_AND_CLOSE;
  _slotId = 0;  // keepCursorPos = FALSE
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = CB2_ChooseMonForMoveRelearner;  // gPartyMenu.exitCallback
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => {
    console.error('[party-screen] ChooseMonForMoveRelearner preload failed', e);
  });
}

/** 1:1 decomp `static void CB2_ChooseMonForMoveRelearner(void)` (party_menu.c:6296-6305):
 *  ```c
 *  gSpecialVar_0x8004 = GetCursorSelectionMonId();
 *  if (gSpecialVar_0x8004 >= PARTY_SIZE) gSpecialVar_0x8004 = PARTY_NOTHING_CHOSEN;
 *  else gSpecialVar_0x8005 = GetNumberOfRelearnableMoves(&gPlayerParty[gSpecialVar_0x8004]);
 *  gFieldCallback2 = CB2_FadeFromPartyMenu;
 *  SetMainCallback2(CB2_ReturnToField);
 *  ```
 *  Runs as exitCallback after the teardown (cf. BufferMonSelection). The script
 *  TeachMoveRelearnerMove (move_relearner.ts) reads VAR_0x8004/0x8005 back. */
function CB2_ChooseMonForMoveRelearner(): void {
  let monId = GetCursorSelectionMonId();
  if (monId >= PARTY_SIZE) {
    monId = PARTY_NOTHING_CHOSEN;
    VarSet(0x8004, monId);  // gSpecialVar_0x8004
  } else {
    VarSet(0x8004, monId);  // gSpecialVar_0x8004
    const mon = gPlayerParty[monId];
    // gSpecialVar_0x8005 = GetNumberOfRelearnableMoves(&gPlayerParty[monId])
    VarSet(0x8005, mon ? GetNumberOfRelearnableMoves(mon) : 0);
  }
  (globalThis as Record<string, unknown>).gFieldCallback2 = CB2_FadeFromPartyMenu;
  getRuntime().SetMainCallback2(CB2_ReturnToField_Manual);
}

/** 1:1 decomp `void MoveDeleterChooseMoveToForget(void)` (party_menu.c:6341-6345):
 *  ```c
 *  ShowPokemonSummaryScreen(SUMMARY_MODE_SELECT_MOVE, gPlayerParty,
 *      gSpecialVar_0x8004, gPlayerPartyCount - 1, CB2_ReturnToField);
 *  gFieldCallback = FieldCB_ContinueScriptHandleMusic;
 *  ```
 *  Opens the summary in select-move mode (« Which move should be forgotten? ») (newMove = MOVE_NONE).
 *  On close, the summary writes gSpecialVar_0x8005 = chosen slot (or MAX_MON_MOVES
 *  if cancelled), cf. pokemon_summary_screen.ts (:2225/:2239). Port: the summary's
 *  SELECT_MOVE mode is ShowSelectMovePokemonSummaryScreen (precedent move_relearner.ts:555). */
export function MoveDeleterChooseMoveToForget(): void {
  ShowSelectMovePokemonSummaryScreen(
    gPlayerParty, VarGet(0x8004), gPlayerPartyCount - 1,
    CB2_ReturnToField_Manual, 'MOVE_NONE',
  );
  (globalThis as Record<string, unknown>).gFieldCallback = FieldCB_ContinueScriptHandleMusic;
}

/** 1:1 decomp `void BufferMoveDeleterNicknameAndMove(void)` (party_menu.c:6359-6366):
 *  ```c
 *  struct Pokemon *mon = &gPlayerParty[gSpecialVar_0x8004];
 *  u16 move = GetMonData(mon, MON_DATA_MOVE1 + gSpecialVar_0x8005);
 *  GetMonNickname(mon, gStringVar1);
 *  StringCopy(gStringVar2, gMoveNames[move]);
 *  ```
 *  Buffers nickname (gStringVar1) + move name (gStringVar2) for the Move Deleter's
 *  message. GetMonNickname → an egg gives gText_EggNickname (cf.
 *  DisplayPartyPokemonNickname). Charmap boundary: encodeOwText (precedent
 *  evolution_scene.ts:459 / move_relearner.ts:514). */
export function BufferMoveDeleterNicknameAndMove(): void {
  const mon = gPlayerParty[VarGet(0x8004)];
  if (!mon) return;
  const move = GetMonData(mon, MON_DATA_MOVE1 + VarGet(0x8005)) as number;
  // GetMonNickname(mon, gStringVar1) — egg → gText_EggNickname ("EGG").
  StringCopy(gStringVar1, encodeOwText(mon.isEgg ? getString('gText_EggNickname') : mon.nickname));
  StringCopy(gStringVar2, encodeOwText(gMoveNames[move] ?? ''));
}

/** 1:1 decomp `void MoveDeleterForgetMove(void)` (party_menu.c:6368-6376):
 *  ```c
 *  SetMonMoveSlot(&gPlayerParty[gSpecialVar_0x8004], MOVE_NONE, gSpecialVar_0x8005);
 *  RemoveMonPPBonus(&gPlayerParty[gSpecialVar_0x8004], gSpecialVar_0x8005);
 *  for (i = gSpecialVar_0x8005; i < MAX_MON_MOVES - 1; i++)
 *      ShiftMoveSlot(&gPlayerParty[gSpecialVar_0x8004], i, i + 1);
 *  ```
 *  Erases the move at slot 0x8005 then compacts the following slots. */
export function MoveDeleterForgetMove(): void {
  const mon = gPlayerParty[VarGet(0x8004)];
  if (!mon) return;
  const slot = VarGet(0x8005);
  SetMonMoveSlot(mon, 0 /* MOVE_NONE */, slot);
  RemoveMonPPBonus(mon, slot);
  for (let i = slot; i < 4 - 1; i++)  // MAX_MON_MOVES - 1
    ShiftMoveSlot(mon, i, i + 1);
}

/** 1:1 decomp `static void ShiftMoveSlot(struct Pokemon *mon, u8 slotTo, u8 slotFrom)`
 *  (party_menu.c:6378-6398): swaps the moves + PP + the 2 PP-Up bits of the
 *  slots `slotTo`/`slotFrom` (compaction after erasure). gPPUpGetMask[i] = 2-bit mask
 *  of slot i (pokemon.ts). */
function ShiftMoveSlot(mon: Pokemon, slotTo: number, slotFrom: number): void {
  const move1 = GetMonData(mon, MON_DATA_MOVE1 + slotTo) as number;
  const move0 = GetMonData(mon, MON_DATA_MOVE1 + slotFrom) as number;
  const pp1 = GetMonData(mon, MON_DATA_PP1 + slotTo) as number;
  const pp0 = GetMonData(mon, MON_DATA_PP1 + slotFrom) as number;
  let ppBonuses = GetMonData(mon, MON_DATA_PP_BONUSES) as number;
  const ppBonusMask1 = gPPUpGetMask[slotTo];
  const ppBonusMove1 = (ppBonuses & ppBonusMask1) >> (slotTo * 2);
  const ppBonusMask2 = gPPUpGetMask[slotFrom];
  const ppBonusMove2 = (ppBonuses & ppBonusMask2) >> (slotFrom * 2);
  ppBonuses &= ~ppBonusMask1;
  ppBonuses &= ~ppBonusMask2;
  ppBonuses |= (ppBonusMove1 << (slotFrom * 2)) + (ppBonusMove2 << (slotTo * 2));
  SetMonData(mon, MON_DATA_MOVE1 + slotTo, move0);
  SetMonData(mon, MON_DATA_MOVE1 + slotFrom, move1);
  SetMonData(mon, MON_DATA_PP1 + slotTo, pp0);
  SetMonData(mon, MON_DATA_PP1 + slotFrom, pp1);
  SetMonData(mon, MON_DATA_PP_BONUSES, ppBonuses);
}

/** 1:1 decomp `CB2_ShowPartyMenuForItemUse` (party_menu.c:4225-4274) — party menu
 *  entry in item-use mode (= user picks a target mon for Medicine,
 *  TM/HM, EvolutionStone, etc.). The decomp:
 *
 *      InitPartyMenu(PARTY_MENU_TYPE_FIELD, PARTY_LAYOUT_SINGLE,
 *                    PARTY_ACTION_USE_ITEM, TRUE, PARTY_MSG_USE_ON_WHICH_MON,
 *                    Task_HandleChooseMonInput, CB2_ReturnToBagMenu);
 *
 *  Our TS: OpenPartyScreen async (preload assets) → set state BEFORE the
 *  switch CB2. `gItemUseCB` must have been assigned by `SetUpItemUseCallback`
 *  BEFORE this call (= decomp item_use.c:755 + 98 flow). The supplied
 *  `returnBagCb` is assigned to `gMain.savedCallback` (= CB2_ReturnToBagMenu).
 *
 *  The decomp also dispatches a special case ITEM_EFFECT_SACRED_ASH (= auto-
 *  select first KO'd mon + task=Task_SetSacredAshCB). Not ported (Sacred Ash
 *  = DadsAdvice fallback currently). */
export function OpenPartyScreenForItemUse(returnBagCb: () => void): void {
  if (_isOpen) return;
  _menuType = PARTY_MENU_TYPE_FIELD;
  _partyAction = PARTY_ACTION_USE_ITEM;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = returnBagCb;
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => {
    console.error('[party-screen] preload failed', e);
  });
}

/** 1:1 decomp `ChooseMonForInBattleItem(void)` (party_menu.c:5781):
 *    InitPartyMenu(PARTY_MENU_TYPE_IN_BATTLE, GetPartyLayoutFromBattleType(),
 *                  PARTY_ACTION_USE_ITEM, FALSE, PARTY_MSG_USE_ON_WHICH_MON,
 *                  Task_HandleChooseMonInput, CB2_ReturnToBagMenu);
 *    ReshowBattleScreenDummy(); UpdatePartyToBattleOrder();
 *
 *  Opens the party screen to choose the target mon for an item used IN BATTLE
 *  (Medicine / PPRecovery). Set on `gBagMenu->newScreenCallback` by
 *  `ItemUseInBattle_ShowPartyMenu` (item_use.c:1012) → the bag closes TOWARD the
 *  party menu ; the return goes via `CB2_ReturnToBagMenu` (savedCallback) which
 *  re-opens the bag, which closes toward the battle reshow.
 *
 *  Reuses `OpenPartyScreenForItemUse(CB2_ReturnToBagMenu)` = SAME InitPartyMenu
 *  (PARTY_ACTION_USE_ITEM, PARTY_MSG_USE_ON_WHICH_MON, Task_HandleChooseMonInput,
 *  CB2_ReturnToBagMenu) as the FIELD path. Divergences already recorded (same as
 *  `OpenPartyScreenForBattleSwitch`): PARTY_MENU_TYPE_FIELD/LAYOUT_SINGLE instead of
 *  IN_BATTLE/GetPartyLayoutFromBattleType (the port does not branch on the battle type) ;
 *  `ReshowBattleScreenDummy` = empty decomp body (no-op) ; `UpdatePartyToBattleOrder`
 *  (battle-order reindex) is only required for multi/double send-out — in single battle the
 *  target = chosen slot 1:1 (gPlayerParty not reordered outside a switch). Resolved via the
 *  globalThis bridge `__ChooseMonForInBattleItem` (set further down) to avoid the
 *  item_use↔party_menu cycle. */
export function ChooseMonForInBattleItem(): void {
  _inBattleItemUse = true;  // = gPartyMenu.menuType = PARTY_MENU_TYPE_IN_BATTLE (split-out structs)
  OpenPartyScreenForItemUse(CB2_ReturnToBagMenu);
}

/** = `gPartyMenu.menuType == PARTY_MENU_TYPE_IN_BATTLE` for THE in-battle item flow
 *  (the port does not yet have the gPartyMenu struct — equivalent transient flag,
 *  set by ChooseMonForInBattleItem, reset on party close). */
let _inBattleItemUse = false;

/** 1:1 decomp `CB2_SetUpExitToBattleScreen` (party_menu.c:6119):
 *  `SetMainCallback2(CB2_SetUpReshowBattleScreenAfterMenu)`. Resolved via the reshow
 *  bridge `__CB2_SetUpReshowBattleScreenAfterMenu2` — set by `_OpenBagAndChooseItem`
 *  (battle_controller_player.ts) BEFORE the battle bag opens, so guaranteed present when
 *  this flow runs. */
function _CB2_SetUpExitToBattleScreen(): void {
  const cb = (globalThis as Record<string, unknown>).__CB2_SetUpReshowBattleScreenAfterMenu2 as (() => void) | undefined;
  if (cb) { cb(); return; }
  console.error('[party_menu] __CB2_SetUpReshowBattleScreenAfterMenu2 missing (exit item-combat → reshow)');
}

// ─── BATCH 7: in-battle switch 1:1 (party_menu.c:3505/5788/5800) ─────────────────

/** 1:1 decomp `gPartyMenuUseExitCallback` (extern bool8): TRUE = the party closes
 *  following an EFFECTIVE choice (switch validated / item used) ; FALSE = cancellation.
 *  Read by `WaitForMonSelection` (battle_controller_player) on return from the reshow. */
export let gPartyMenuUseExitCallback = false;
/** 1:1 decomp `gSelectedMonPartyId` (extern u8): FIELD id of the mon chosen at the switch. */
export let gSelectedMonPartyId = 0;
/** = gStringVar4 buffered by TrySwitchInPokemon (error message) for CursorCb_SendMon. */
let _switchInMsg: string | null = null;

/** Shape of the __battlePartyOrder bridge (battle_main.ts) used by the switch flow —
 *  the 1:1 building blocks live there (= the `extern`s of the .c ; static import = TDZ edge). */
interface BattlePartyOrderBridge {
  openBattleOrder(activePartyId: number): number;
  closeBattleOrder(): void;
  GetPartyIdFromBattleSlot(slot: number): number;
  GetPartyIdFromBattlePartyId(battlePartyId: number): number;
  SwitchPartyMonSlots(slot: number, slot2: number): void;
  SwapPartyPokemon(a: number, b: number): void;
  switchInDeps(): {
    battlersCount: number; partyIndexes: number[]; sides: number[];
    battlerInMenuId: number; prevSelectedPartySlot: number;
  };
}
function _battlePartyOrderBridge(): BattlePartyOrderBridge | null {
  return ((globalThis as Record<string, unknown>).__battlePartyOrder as BattlePartyOrderBridge | undefined) ?? null;
}

/** 1:1 `GetPartyMenuActionsTypeInBattle` (party_menu.c:5788-5798):
 *  party[1] not empty && mon not an egg → SEND_OUT if action==PARTY_ACTION_SEND_OUT,
 *  otherwise SHIFT (excluding BATTLE_TYPE_ARENA — Frontier, non-solo) ; otherwise SUMMARY_ONLY. */
function GetPartyMenuActionsTypeInBattle(mon: Pokemon): number {
  const second = _party()[1];
  if ((second?.species ?? 0) !== 0 && !mon.isEgg) {   // 1:1 :5790
    if (_partyAction === PARTY_ACTION_SEND_OUT) return ACTIONS_SEND_OUT;  // 1:1 :5792
    return ACTIONS_SHIFT;   // 1:1 :5794 (!(gBattleTypeFlags & BATTLE_TYPE_ARENA) — single battle)
  }
  return ACTIONS_SUMMARY_ONLY;                        // 1:1 :5797
}

/** 1:1 `TrySwitchInPokemon` (party_menu.c:5800-5857), single-battle branch (the multi
 *  partner block :5806-5811 is non-solo: IsMultiBattle() = FALSE).
 *  Failure → buffers the message (= gStringVar4) in `_switchInMsg` and returns
 *  false ; success → gSelectedMonPartyId + gPartyMenuUseExitCallback + battle-order swap
 *  + physical swap (battle_main building blocks via the bridge). */
function TrySwitchInPokemon(): boolean {
  const slot = _slotId;                        // 1:1 :5802 GetCursorSelectionMonId()
  const mon = _party()[slot];
  const po = _battlePartyOrderBridge();
  // 1:1 :5813-5818: mon KO → « {STR_VAR_1} has no energy left to battle! »
  if (!mon || (mon.hp ?? 0) === 0) {
    _switchInMsg = _preparePartyMsg(getString('gText_PkmnHasNoEnergy') || '', mon?.nickname ?? '');
    return false;
  }
  if (!po) { console.error('[party_menu] TrySwitchInPokemon: __battlePartyOrder bridge missing'); return false; }
  const deps = po.switchInDeps();
  // 1:1 :5819-5827: mon already on the field → « {STR_VAR_1} is already in battle! »
  for (let i = 0; i < deps.battlersCount; i++) {
    if (deps.sides[i] === 0 /* B_SIDE_PLAYER */ && po.GetPartyIdFromBattleSlot(slot) === deps.partyIndexes[i]) {
      _switchInMsg = _preparePartyMsg(getString('gText_PkmnAlreadyInBattle') || '', mon.nickname ?? '');
      return false;
    }
  }
  // 1:1 :5828-5832: egg → « An EGG can't battle! »
  if (mon.isEgg) {
    _switchInMsg = _preparePartyMsg(getString('gText_EggCantBattle') || '');
    return false;
  }
  // 1:1 :5833-5837: already selected this turn (doubles) → « {STR_VAR_1} has already been selected. »
  if (po.GetPartyIdFromBattleSlot(slot) === deps.prevSelectedPartySlot) {
    _switchInMsg = _preparePartyMsg(getString('gText_PkmnAlreadySelected') || '', mon.nickname ?? '');
    return false;
  }
  // 1:1 :5838-5842: PARTY_ACTION_ABILITY_PREVENTS → SetMonPreventsSwitchingString()
  // (pokemon.c:6618). DEBT battle_message (placeholders {B_*} unresolved — like
  // the X-items flavor): raw ROM text until the battle_message port.
  if (_partyAction === PARTY_ACTION_ABILITY_PREVENTS) {
    _switchInMsg = _preparePartyMsg(getString('gText_PkmnsXPreventsSwitching') || '');
    return false;
  }
  // 1:1 :5843-5849: PARTY_ACTION_CANT_SWITCH → « {STR_VAR_1} can't be switched out! » ({STR_VAR_1} = current battler)
  if (_partyAction === PARTY_ACTION_CANT_SWITCH) {
    const curNick = _party()[po.GetPartyIdFromBattlePartyId(deps.partyIndexes[deps.battlerInMenuId] ?? 0)]?.nickname ?? '';
    _switchInMsg = _preparePartyMsg(getString('gText_PkmnCantSwitchOut') || '', curNick);
    return false;
  }
  // 1:1 :5851-5856: success.
  gSelectedMonPartyId = po.GetPartyIdFromBattleSlot(slot);                       // 1:1 :5851
  gPartyMenuUseExitCallback = true;                                              // 1:1 :5852
  const newSlot = po.GetPartyIdFromBattlePartyId(deps.partyIndexes[deps.battlerInMenuId] ?? 0);  // 1:1 :5853
  po.SwitchPartyMonSlots(newSlot, slot);                                         // 1:1 :5854
  po.SwapPartyPokemon(newSlot, slot);                                            // 1:1 :5855
  return true;
}

/** 1:1 `CursorCb_SendMon` (party_menu.c:3505-3520): PlaySE + removes the action menu
 *  (windowId[0]) ; TrySwitchInPokemon TRUE → Task_ClosePartyMenu (the in-battle exit
 *  = reshow via savedCallback) ; FALSE → removes the msgbox (windowId[1]),
 *  shows gStringVar4 (= _switchInMsg) and Task_ReturnToChooseMonAfterText. */
function CursorCb_SendMon(taskId: number): void {
  PlaySE(5);                                   // 1:1 :3507 SE_SELECT
  if (_actionWindowId >= 0) {                  // 1:1 :3508 PartyMenuRemoveWindow(&windowId[0])
    ClearStdWindowAndFrame(_actionWindowId, false);
    CopyWindowToVram(_actionWindowId, 3);
    RemoveWindow(_actionWindowId);
    _actionWindowId = -1;
  }
  _actionList = [];
  _actionCursor = 0;
  if (TrySwitchInPokemon()) {
    ClosePartyScreen();                        // 1:1 :3511 Task_ClosePartyMenu
  } else {
    // 1:1 :3515-3517: gStringVar4 = error message buffered by TrySwitchInPokemon.
    if (_msgWid >= 0) {                        // 1:1 PartyMenuRemoveWindow(&windowId[1])
      ClearStdWindowAndFrame(_msgWid, false);
      CopyWindowToVram(_msgWid, 3);
      RemoveWindow(_msgWid);
      _msgWid = -1;
    }
    _itemUsedMsgText = _switchInMsg;
    _switchInMsg = null;
    _actionSubMenu = 'mon';
    _phase = 'field_move_err';  // = gTasks[taskId].func = Task_ReturnToChooseMonAfterText (:3517)
    _drawMsg();
  }
  void taskId;
}

/** Step 4 (battle): opens the party screen for the switch. 1:1 decomp
 *  `OpenPartyMenuInBattle(partyAction)` (party_menu.c:5774) →
 *  `InitPartyMenu(PARTY_MENU_TYPE_IN_BATTLE, GetPartyLayoutFromBattleType(),
 *  partyAction, FALSE, PARTY_MSG_CHOOSE_MON, Task_HandleChooseMonInput,
 *  CB2_SetUpReshowBattleScreenAfterMenu)` + ReshowBattleScreenDummy (no-op)
 *  + UpdatePartyToBattleOrder.
 *
 *  - `returnCb` = exitCallback (= CB2_SetUpReshowBattleScreenAfterMenu).
 *  - `opts.activeSlot` = gBattlerPartyIndexes[battler] (FIELD id of the active one).
 *  - `opts.caseId` = partyAction 1:1 (bufferA[1]&0xF) : 0 = CHOOSE_MON (voluntary
 *    switch, B cancels), 1 = SEND_OUT (forced KO, B → SE_FAILURE),
 *    2 = CANT_SWITCH / 4 = ABILITY_PREVENTS (TrySwitchInPokemon shows the error).
 *
 *  The result is read by WaitForMonSelection via the 1:1 globals
 *  `gPartyMenuUseExitCallback` / `gSelectedMonPartyId` (live-binding exports). */
export function OpenPartyScreenForBattleSwitch(
  returnCb: () => void,
  opts: { activeSlot: number; caseId: number },
): void {
  if (_isOpen) return;
  _menuType = PARTY_MENU_TYPE_IN_BATTLE;   // 1:1 :5776 PARTY_MENU_TYPE_IN_BATTLE
  _partyAction = opts.caseId;              // 1:1 :5776 partyAction = caseId (bufferA[1]&0xF)
  gPartyMenuUseExitCallback = false;       // 1:1 InitPartyMenu (reset transient)
  gSelectedMonPartyId = 0;
  _switchInMsg = null;
  // 1:1 :5778 UpdatePartyToBattleOrder: the menu lives in BATTLE ORDER — gPlayerParty
  // physically reordered (the ACTIVE one at displayed slot 0) and RESTORED on close
  // (closeBattleOrder in ClosePartyScreen). opts.activeSlot = FIELD id.
  const po = _battlePartyOrderBridge();
  _battleSwitchActivePartyId = opts.activeSlot;
  if (po) {
    po.openBattleOrder(opts.activeSlot);
    _battleOrderApplied = true;
  }
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.gMain.savedCallback = returnCb;
    rt.SetMainCallback2(CB2_InitPartyMenu);
  }).catch((e) => {
    console.error('[party-screen] battle-switch preload failed', e);
  });
}

/** Current slot (= gPartyMenu.slotId) — exposed for ItemUseCB_Medicine etc. */
export function GetPartyScreenSlotId(): number {
  return _slotId;
}

/** Shows a message in the party-screen WIN_MSG (= 1:1 decomp
 *  `DisplayPartyMenuMessage(text, TRUE)` party_menu.c:4423/4447/etc.) then
 *  waits for the A_BUTTON ack press. On A_BUTTON → ClosePartyScreen → return
 *  via savedCallback (= CB2_ReturnToBagMenu). */
export function ShowPartyMenuItemMessage(text: string): void {
  _itemUsedMsgText = text;
  _phase = 'item_used_msg';
  _drawMsg();
}

// ─── Level-up stats box (Rare Candy) — 1:1 party_menu.c ──

/** 1:1 decomp `CreateLevelUpStatsWindow` (party_menu.c:2578):
 *  AddWindow(sLevelUpStatsWindowTemplate) + DrawStdFrameWithCustomTileAndPalette. */
function CreateLevelUpStatsWindow(): number {
  _lvlUpStatsWinId = AddWindow(LEVEL_UP_STATS_WINDOW_TEMPLATE);
  DrawStdFrameWithCustomTileAndPalette(_lvlUpStatsWinId, false, 0x4F, 13);
  return _lvlUpStatsWinId;
}

/** 1:1 decomp `RemoveLevelUpStatsWindow` (party_menu.c:2585): ClearWindowTilemap
 *  + PartyMenuRemoveWindow(&windowId). 🐛 fix 2026-07-02: PartyMenuRemoveWindow
 *  (party_menu.c:2570) ALSO does ClearStdWindowAndFrameToTransparent — without it,
 *  the std FRAME (which overflows by 1 tile around the window) stayed displayed as an
 *  empty box after the Rare Candy (reported by user; same pattern as _drawMsg). */
function RemoveLevelUpStatsWindow(): void {
  if (_lvlUpStatsWinId < 0) return;
  ClearStdWindowAndFrame(_lvlUpStatsWinId, false);
  CopyWindowToVram(_lvlUpStatsWinId, 3);
  ClearWindowTilemap(_lvlUpStatsWinId);
  RemoveWindow(_lvlUpStatsWinId);   // 1:1 PartyMenuRemoveWindow
  _lvlUpStatsWinId = -1;
  ScheduleBgCopyTilemapToVram(2);   // pushes the clear → the box disappears.
}

/** 1:1 decomp `DisplayLevelUpStatsPg1` (party_menu.c:5029): creates the box +
 *  DrawLevelUpWindowPg1(win, before, after, WHITE, DARK_GRAY, LIGHT_GRAY) +
 *  CopyWindowToVram + ScheduleBgCopyTilemapToVram(2). Page 1 = deltas (+/-N). */
function DisplayLevelUpStatsPg1(): void {
  const win = CreateLevelUpStatsWindow();
  // 1:1 :5034 party colours = TEXT_COLOR_WHITE(1)/DARK_GRAY(2)/LIGHT_GRAY(3).
  DrawLevelUpWindowPg1(win, _lvlUpStatsBefore, _lvlUpStatsAfter, 1, 2, 3);
  // Port: COPYWIN_FULL(3) (= as in _drawMsg) pushes gfx+tilemap together (the
  // decomp does GFX(2) + ScheduleBgCopy ; displayed result identical).
  CopyWindowToVram(win, 3);
  ScheduleBgCopyTilemapToVram(2);
}

/** 1:1 decomp `DisplayLevelUpStatsPg2` (party_menu.c:5039): DrawLevelUpWindowPg2
 *  (win, after, WHITE, DARK_GRAY, LIGHT_GRAY). Page 2 = new totals. */
function DisplayLevelUpStatsPg2(): void {
  if (_lvlUpStatsWinId < 0) return;
  DrawLevelUpWindowPg2(_lvlUpStatsWinId, _lvlUpStatsAfter, 1, 2, 3);
  CopyWindowToVram(_lvlUpStatsWinId, 3);
  ScheduleBgCopyTilemapToVram(2);
}

/** Starts the level-up stats box sequence (= tail of `ItemUseCB_RareCandy`,
 *  party_menu.c:4982-4992: PlayFanfareByFanfareNum(FANFARE_LEVEL_UP) +
 *  DisplayPartyMenuMessage("{STR_VAR_1} was elevated to Lv. {STR_VAR_2}.") + func=Task_DisplayLevelUpStatsPg1).
 *  `statsBefore`/`statsAfter` = STAT_-indexed stats BEFORE/AFTER the level-up
 *  (cf. GetMonLevelUpWindowStats). The caller has ALREADY applied the effect + removed
 *  the item from the bag + refreshed the party slot. */
export function ShowLevelUpStatsBox(
  statsBefore: number[],
  statsAfter: number[],
  msg: string,
): void {
  _lvlUpStatsBefore = statsBefore;
  _lvlUpStatsAfter = statsAfter;
  // 1:1 :4984 PlayFanfareByFanfareNum(FANFARE_LEVEL_UP) — sFanfares index (=0),
  // NOT the songNum MUS_LEVEL_UP (sFanfares[MUS_LEVEL_UP] = undefined → crash).
  PlayFanfareByFanfareNum(FANFARE_LEVEL_UP);
  // 1:1 :4990 DisplayPartyMenuMessage("{STR_VAR_1} was elevated to Lv. {STR_VAR_2}.", TRUE) → WIN_MSG.
  _itemUsedMsgText = msg;
  // 1:1 :4992 func = Task_DisplayLevelUpStatsPg1 (waits for the fanfare to end + A/B).
  _phase = 'levelup_pg1';
  _drawMsg();
}

/** 1:1-semantic `DisplayPartyPokemonHPCheck/MaxHPCheck/HPBarCheck + SetPartyMon
 *  AilmentGfx` (party_menu.c:4440-4442) — redraws slot N to reflect the mon's
 *  current state (HP changed + status cleared by item use).
 *  Called after a Medicine item use so the user sees the HP delta +
 *  the status icon updated INSIDE the party box (= before the message). */
export function RefreshPartySlot(slotIdx: number): void {
  if (slotIdx < 0 || slotIdx >= 6) return;
  // 1:1 decomp: redraw frame first (= clear pixel buffer slot), THEN text
  // on top. Without the frame reset, AddTextPrinter stacks on top of the old
  // text (= observed bug "previous HP under new HP").
  _drawSlotFrame(slotIdx);
  _drawSlot(slotIdx);
}

/** 1:1 decomp `PartyMenuModifyHP(taskId, slot, direction, delta, callback)`
 *  (party_menu.c:5455). Animates the HP bar frame-by-frame from oldHp to targetHp
 *  via `direction` (+1 heal / -1 damage). On each tick: increments
 *  `mon.hp` + redraws the slot. At the end (delta reached): calls
 *  `onDone()`.
 *
 *  The caller (ItemUseCB_Medicine) must have ALREADY applied the effect (=
 *  mon.hp = newHp post-heal). This function temporarily reverses
 *  to start the anim from oldHp, then increments up to newHp.
 *
 *  `onDone` is typically `() => ShowPartyMenuItemMessage(msg)` (= 1:1
 *  decomp Task_DisplayHPRestoredMessage chained). */
export function PartyMenuAnimateHP(
  slotIdx: number,
  oldHp: number,
  newHp: number,
  onDone: () => void,
): void {
  const party = _party();
  const mon = party[slotIdx];
  if (!mon) { onDone(); return; }
  const delta = newHp - oldHp;
  if (delta === 0) { onDone(); return; }
  // Reverse to oldHp to start the anim.
  mon.hp = oldHp;
  _hpAnimSlot = slotIdx;
  _hpAnimDirection = delta > 0 ? 1 : -1;
  _hpAnimRemaining = Math.abs(delta);
  _hpAnimOnDone = onDone;
  _hpAnimFrameCounter = 0;
  _phase = 'hp_anim';
  // Initial frame at oldHp: redraw frame first (= clear pixel buffer
  // slot) THEN text on top. Without the frame reset, AddTextPrinter stacks
  // on top of the old text (bug "20/20" stays visible while HP=5).
  _drawSlotFrame(slotIdx);
  _drawSlot(slotIdx);
}

/** 1:1 decomp `Task_PartyMenuModifyHP` (party_menu.c:1839-1856): task func that
 *  ticks the HP bar frame-by-frame (called by Task_PartyMenu_HandleInput during
 *  `_phase==='hp_anim'`). Port DEVIATIONS: (a) the state lives in module-scope
 *  (`_hpAnimSlot/_hpAnimDirection/_hpAnimRemaining`) instead of gTasks[taskId].data
 *  (tHP/tHPIncrement/tHPToAdd/tPartyId) → `taskId` unused ; (b) the end condition
 *  is `_hpAnimRemaining <= 0` (the decomp = `tHPToAdd==0 || tHP==0 ||
 *  tHP==tMaxHP` — equivalent clamps, the target is already clamped to [0,maxHP] by
 *  the caller) ; (c) the "HP recovered" buffer (ConvertIntToDecimalStringN
 *  gStringVar2, :1852) is computed separately (`_softboiledAmount`) ; (d)
 *  SwitchTaskToFollowupFunc → callback `_hpAnimOnDone`. */
function Task_PartyMenuModifyHP(taskId: number): void {
  // 1:1 decomp PartyMenuModifyHP (party_menu.c:1839): ticks every frame
  // (= 60Hz / GBA) with 1 HP/frame fixed. The ROM's perceived "smoothness"
  // comes from the HP bar REDRAW at 60Hz which visually interpolates between the jumps.
  // ticksPerHp=1 = ROM-exact. For Pokemon with a small maxHp (= few pixels
  // per HP), the anim is fast but visually smooth thanks to 16ms/tick.
  _hpAnimFrameCounter++;
  const ticksPerHp = 1;  // 1:1 decomp = 1 HP/frame.
  if (_hpAnimFrameCounter < ticksPerHp) return;
  _hpAnimFrameCounter = 0;
  const party = _party();
  const mon = party[_hpAnimSlot];
  if (!mon) {
    // Mon vanished during the anim → cancel + onDone.
    const cb = _hpAnimOnDone; _hpAnimOnDone = null;
    cb?.();
    return;
  }
  mon.hp += _hpAnimDirection;
  _hpAnimRemaining--;
  // 1:1 decomp :1846-1847 DisplayPartyPokemonHPCheck + HPBarCheck —
  // redraw HP bar + text. Our RefreshPartySlot (= _drawSlotFrame +
  // _drawSlot) clears the pixel buffer before text → no stacking.
  RefreshPartySlot(_hpAnimSlot);
  if (_hpAnimRemaining <= 0) {
    const cb = _hpAnimOnDone; _hpAnimOnDone = null;
    _hpAnimSlot = -1;
    cb?.();  // 1:1 :1854 SwitchTaskToFollowupFunc(taskId)
  }
  void taskId;
}

/** 1:1 decomp `CB2_ShowPokemonSummaryScreen` (party_menu.c:2777):
 *
 *      ShowPokemonSummaryScreen(SUMMARY_MODE_NORMAL, gPlayerParty,
 *          gPartyMenu.slotId, gPlayerPartyCount - 1,
 *          CB2_ReturnToPartyMenuFromSummaryScreen);
 *
 *  The decomp is SYNCHRONOUS (ShowPokemonSummaryScreen → SetMainCallback2 in
 *  the same frame). Our `OpenSummaryScreen` is async (_loadAssets), so this
 *  CB2 is re-called each frame until the internal SetMainCallback2(CB2_InitSummaryScreen)
 *  → one-shot guard `_showSummaryPending`. */
export function CB2_ShowPokemonSummaryScreen_Manual(): void {
  if (_showSummaryPending) return;
  _showSummaryPending = true;
  const mon = _summaryTargetMon;
  _summaryTargetMon = null;
  if (mon) OpenSummaryScreen(mon, CB2_ReturnToPartyMenuFromSummary);
}

/** 1:1 decomp `CB2_ReturnToPartyMenuFromSummaryScreen` (party_menu.c:2790):
 *
 *      gPaletteFade.bufferTransferDisabled = TRUE;
 *      gPartyMenu.slotId = gLastViewedMonIndex;
 *      InitPartyMenu(gPartyMenu.menuType, KEEP_PARTY_LAYOUT, gPartyMenu.action,
 *          TRUE, PARTY_MSG_DO_WHAT_WITH_MON, Task_TryCreateSelectionWindow,
 *          gPartyMenu.exitCallback);
 *
 *  → re-init of the party menu, cursor (= slotId) on the mon last viewed
 *  (`gLastViewedMonIndex`), AND the selection window (SUMMARY/ITEM/CANCEL)
 *  RE-OPENS on this mon (Task_TryCreateSelectionWindow + PARTY_MSG_DO_WHAT
 *  _WITH_MON). We do NOT touch gMain.savedCallback (= gPartyMenu.exitCallback
 *  preserved: B from the party returns to the original opener = start menu). */
export function CB2_ReturnToPartyMenuFromSummary(): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gPaletteFade.bufferTransferDisabled = true;  // 1:1 decomp :2792
  // The summary overwrote the visual state (VRAM/sprites/windows) → we force a
  // full re-init of the party menu (readiness flags reset). _freePartyMenu
  // was NOT called → _slotId is settable directly (1:1 slot = mon just viewed).
  _isOpen = false;
  _phase = 'idle';
  _graphicsReady = false; _graphicsLoading = false;
  _windowsReady = false; _windowsLoading = false;
  _showSummaryPending = false;
  _slotId = GetSummaryLastMonIndex();  // 1:1 gPartyMenu.slotId = gLastViewedMonIndex
  // 1:1 decomp: Task_TryCreateSelectionWindow → the action window
  // (SUMMARY/ITEM/CANCEL) re-opens on the mon just viewed (PARTY_MSG_DO_WHAT_WITH_MON).
  _reopenActionMenuAfterInit = true;
  rt.gMain.state = 0;
  rt.SetMainCallback2(CB2_InitPartyMenu);
}

export function ClosePartyScreen(): void {
  if (!_isOpen || _phase === 'fading_out') return;
  _giveFromBag = false;   // #12: the give-from-bag session ends on close.
  // 1:1 UpdatePartyToFieldOrder (party_menu.c): EVERY exit from the battle menu
  // (choice OR B cancellation) restores the FIELD order of gPlayerParty + persists
  // the nibbles (battlerPartyOrders) for the next opening.
  if (_battleOrderApplied) {
    const po = (globalThis as Record<string, unknown>).__battlePartyOrder as {
      closeBattleOrder?: () => void;
    } | undefined;
    po?.closeBattleOrder?.();
    _battleOrderApplied = false;
  }
  _phase = 'fading_out';
  const rt = getRuntime();
  if (!rt) return;
  if (_inputTaskId >= 0) {
    rt.DestroyTask(_inputTaskId);
    _inputTaskId = -1;
  }
  rt.CreateTask(Task_FadeAndClosePartyMenu, 0);
}

// (BATCH 9: TickPartyScreen REMOVED — empty stub, the start-menu 'party_screen'
// state that called it was never set anymore.)

// Expose to globalThis.
{
  const _g: Record<string, unknown> = {
    CB2_InitPartyMenu, MainCB2_PartyMenuRun, VBlankCB_PartyMenuRun,
    Task_FadeAndClosePartyMenu, Task_ClosePartyMenu,
    OpenPartyScreen, OpenPartyScreenForItemUse, ClosePartyScreen,
    IsPartyScreenOpen, GetPartyScreenSlotId, ShowPartyMenuItemMessage,
    RefreshPartySlot, PartyMenuAnimateHP,
  };
  for (const [k, v] of Object.entries(_g)) {
    if (typeof (globalThis as Record<string, unknown>)[k] === 'undefined') {
      (globalThis as Record<string, unknown>)[k] = v;
    }
  }
}
// Daycare bridges (daycare.ts — ESM cycle party_menu → overworld →
// script_pokemon_util → daycare, verified scripts/find-import-cycle.cjs):
// set by the OWNING module (party_menu.c is the home of both fns).
(globalThis as Record<string, unknown>).__ChooseMonForDaycare = ChooseMonForDaycare;
(globalThis as Record<string, unknown>).__GetCursorSelectionMonId = GetCursorSelectionMonId;
// Anti-cycle bridge item_use→party_menu: `ItemUseInBattle_ShowPartyMenu` (item_use.ts)
// sets `gBagMenu.newScreenCallback = _ChooseMonForInBattleItem` which resolves this
// (party_menu.c = home of ChooseMonForInBattleItem).
(globalThis as Record<string, unknown>).__ChooseMonForInBattleItem = ChooseMonForInBattleItem;

// ─── ItemIdToBattleMoveId 1:1 (party_menu.c:4688) — former tmhm-moves.ts (batch 10) ──
/** 1:1 decomp `party_menu.c:4688`:
 *    u16 ItemIdToBattleMoveId(u16 item) {
 *      u16 tmNumber = item - ITEM_TM01;
 *      return sTMHMMoves[tmNumber];
 *    }
 *  Returns the move enum identifier ("MOVE_X") 1:1-semantic (cf. header) ;
 *  `gMoveNames[...]` on the caller side = `getMoveName(thisResult)`. */
export function ItemIdToBattleMoveId(item: number): string {
  const tmNumber = item - _ITEM_TM01_TM;
  return _sTMHMMoves_TM[tmNumber];
}
