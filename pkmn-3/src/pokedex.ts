/**
 * pokedex.ts — POKéDEX 1:1 decomp `src/pokedex.c` (5605 lines) — CLEAN REWRITE.
 * ============================================================================
 * Replaces the overlay stub `engine/ui/pokedex-screen.ts` with the REAL full-screen
 * CB2 screen of the decomp. Work split into MILESTONES A/B (the user's eye validates each):
 *
 *  MILESTONE 1a (HERE): CB2 substrate (CB2_OpenPokedex → CB2_Pokedex) + rendering of the BACKGROUND
 *                   (menu frame BG3 + list/underlay/start-menu tilemaps + palette)
 *                   + InitWindows + B to close + start-menu wiring (CB2 swap).
 *  MILESTONE 1b       : list of mons (dex no. + caught ball + name) — CreatePokedexList,
 *                   CreateMonListEntry.
 *  MILESTONE 1c       : mon sprite + interface sprites (cursor, scrollbar, counters)
 *                   — CreateInterfaceSprites, CreateMonSpritesAtPos.
 *  MILESTONE 1d       : scroll (TryDoPokedexScroll / UpdateDexListScroll).
 *  MILESTONE 2+       : info screen, area, cry, size, search.
 *
 * CB2-swap pattern IDENTICAL to the proven bag menu: `SetMainCallback2(fn)` reset
 * gMain.state=0 ; the runtime ticks fn every frame ; a setup state machine advances
 * ONE state/frame ; at the end → SetMainCallback2(MainCB2_PokedexRun) (empty body =
 * the runtime does RunTasks/AnimateSprites/BuildOamBuffer/UpdatePaletteFade).
 *
 * Stubs of the following milestones = documented HONEST no-ops (never a silent fake,
 * WORKING-MODE §2) — the background must display on its own (deliverable A/B of milestone 1a).
 */
import {
  getRuntime, ResetPaletteFade, ResetTasks, FreeAllSpritePalettes,
  ScanlineEffect_Stop, LoadPalette, PlaySE, IsSEPlaying,
  LoadCompressedSpriteSheet, LoadSpritePalettes, assetCache,
} from '../harness/runtime/decomp-globals';
import {
  ResetSpriteData, setReservedSpritePaletteCount,
  CreateSprite, DestroySprite, SetOamMatrix,
  ANIMCMD_FRAME, ANIMCMD_END, type SpriteTemplate,
} from './sprite';
import { gSineTable } from './trig';
import type { DecompSprite } from '../harness/runtime/decomp-runtime';
import { BeginNormalPaletteFade } from './palette';
import { DeactivateAllTextPrinters } from './text';
import {
  ShowBg, HideBg, InitWindows, InitBgsFromTemplates, ResetBgsAndClearDma3BusyFlags,
  CopyToBgTilemapBuffer, CopyBgTilemapBufferToVram, GetBgTilemapBuffer, PutWindowTilemap,
  CopyWindowToVram, FreeAllWindowBuffers, FillWindowPixelRect, FillWindowPixelBuffer, BlitBitmapToWindow,
  ResetVramOamAndBgCntRegs,
  type WindowTemplate, type BgTemplate,
} from './window';
import { FONT_NARROW, TEXT_SKIP_DRAW } from './text';
import { AddTextPrinterParameterized4 } from './menu';
import { TEXT_COLOR_TRANSPARENT, TEXT_COLOR_LIGHT_GRAY, TEXT_COLOR_DARK_GRAY, TEXT_DYNAMIC_COLOR_6 } from '../include/constants/characters';
import { BG_PLTT_ID, type DecompTask } from '../harness/runtime/decomp-runtime';
import { loadTileBin, loadTilemapBin, loadGbaPal, loadIndexedPngRawIndices, loadIndexedPngStrict } from '../harness/gba/png-loader';
import { CreateMonPicSprite_Affine, MON_PIC_AFFINE_FRONT, _registerMonPicSubstrate } from './trainer_pokemon_sprites';
import { CopyMonCategoryText, GetStringCenterAlignXOffset } from './international_string_util';
import { CopyToWindowPixelBuffer } from './window';
import { getString } from '../harness/runtime/decomp-strings';
import { gPokedexEntries } from './data/pokemon/pokedex_entries';
import { FONT_NORMAL } from '../include/text';
import { EOS, CHAR_SPACER, CHAR_0, CHAR_PERIOD, CHAR_SPACE, CHAR_SGL_QUOTE_RIGHT, CHAR_DBL_QUOTE_RIGHT, CHAR_l, CHAR_b, CHAR_s, EXT_CTRL_CODE_BEGIN, EXT_CTRL_CODE_CLEAR_TO } from '../include/constants/characters';
import { encodeOwText, GetPlayerNameString } from './text';
import { ShowPokedexAreaScreen } from './pokedex_area_screen';
import {
  LoadCryWaveformWindow, LoadCryMeter, UpdateCryWaveformWindow, CryScreenPlayButton,
  IsCryPlaying, FreeCryScreen, setDexCryScreenState,
} from './pokedex_cry_screen';
import { m4aMPlayStop, m4aMPlayContinue, gMPlayInfo_BGM } from './m4a';
import { PlayCry_Normal, PlayCry_NormalNoDucking } from './sound';
import { CRY_VOLUME_RS, CRY_PRIORITY_NORMAL } from '../include/constants/sound';
import { CB2_ReturnToFieldWithOpenMenu_Manual } from './overworld';
// (GetSetPokedexFlag / Get*PokedexCount / GetPokedexHeightWeight : defined in
//  end of file — moved here from the former pokedex-flags.ts, whose .c = pokedex.c.)
import { NationalToHoennOrder, HoennToNationalOrder, NationalPokedexNumToSpecies } from './pokemon';
import { HOENN_DEX_COUNT, NATIONAL_DEX_COUNT } from '../include/pokedex';
import { gSpeciesNames, getSpeciesInfo } from './engine/data/game-data';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { DisableNationalPokedex, IsNationalPokedexEnabled } from './event_data';
import { GetOverworldTextboxPalettePtr } from './text_window';
import {
  gPokedexOrder_Alphabetical, gPokedexOrder_Weight, gPokedexOrder_Height,
} from './data/pokedex_orders';
import {
  SE_PC_OFF, SE_DEX_SCROLL, SE_DEX_PAGE, SE_PIN, SE_FAILURE, SE_SELECT,
  SE_PC_LOGIN, SE_BALL, SE_DEX_SEARCH, SE_SUCCESS, SE_TRUCK_DOOR,
} from '../include/constants/songs';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';

// ─── Constants 1:1 (pokedex.h / pokedex.c) ──────────────────────────────────
// 1:1 enum pages (pokedex.c:32-42) : MAIN/INFO/SEARCH/SEARCH_RESULTS/UNK/AREA/CRY/SIZE.
const PAGE_MAIN = 0;
const PAGE_INFO = 1;
const PAGE_SEARCH_RESULTS = 3;
const PAGE_AREA = 5;
const PAGE_CRY = 6;
const PAGE_SIZE = 7;

// DEX_MODE_* : import include/pokedex (mirror header), see the end of the imports.
const ORDER_NUMERICAL = 0;
const ORDER_ALPHABETICAL = 1;
const ORDER_HEAVIEST = 2;
const ORDER_LIGHTEST = 3;
const ORDER_TALLEST = 4;
const ORDER_SMALLEST = 5;
const PAGE_SEARCH = 2;
// 1:1 enum screens (pokedex.c:44) — AREA FIRST = 0 (selectedScreen default, pokedex.c:1637).
const AREA_SCREEN = 0;
const CRY_SCREEN = 1;
const SIZE_SCREEN = 2;
const CANCEL_SCREEN = 3;
const SCREEN_COUNT = 4;
// FLAG_GET_* : import include/pokedex (mirror header).
import { DEX_MODE_HOENN, DEX_MODE_NATIONAL, FLAG_GET_SEEN, FLAG_GET_CAUGHT } from '../include/pokedex';

// Info screen (MILESTONE 2). MON_PAGE = target position of the mon on the info screen (pokedex.c:115).
const MON_PAGE_X = 48;
const MON_PAGE_Y = 56;
// Window indices of the info screen (1:1 enum WIN_INFO/WIN_FOOTPRINT/WIN_CRY_WAVE/WIN_VU_METER).
const WIN_INFO = 0;
const WIN_FOOTPRINT = 1;
const WIN_CRY_WAVE = 2;
const WIN_VU_METER = 3;
// REG offsets HOFS/VOFS (io_reg.h) — for ResetOtherVideoRegisters.
const REG_OFFSET_BG0HOFS = 0x10;
const REG_OFFSET_BG0VOFS = 0x12;
const REG_OFFSET_BG1HOFS = 0x14;
const REG_OFFSET_BG1VOFS = 0x16;
const REG_OFFSET_BG2HOFS = 0x18;
const REG_OFFSET_BG3HOFS = 0x1c;
const REG_OFFSET_BG3VOFS = 0x1e;
// Info-screen DISPCNT (pokedex.c:3324) : OBJ_1D_MAP(0x40) | OBJ_ON(0x1000) (no OBJWIN).
const DISPCNT_INFO = 0x40 | 0x1000;
// DISPCNT BGx_ON / OBJ_ON bits for ResetOtherVideoRegisters (regBits).
const DISPCNT_BG0_ON = 0x100, DISPCNT_BG1_ON = 0x200, DISPCNT_BG2_ON = 0x400, DISPCNT_BG3_ON = 0x800, DISPCNT_OBJ_ON = 0x1000;

// GBA REG offsets (io_reg.h) — hex for SetGpuReg (bag model).
const REG_OFFSET_DISPCNT = 0x00;
const REG_OFFSET_BG2VOFS = 0x1a;
const REG_OFFSET_WININ = 0x48;
const REG_OFFSET_WINOUT = 0x4a;
const REG_OFFSET_WIN0H = 0x40;
const REG_OFFSET_WIN0V = 0x44;
const REG_OFFSET_WIN1H = 0x42;
const REG_OFFSET_WIN1V = 0x46;
const REG_OFFSET_BLDCNT = 0x50;
const REG_OFFSET_BLDALPHA = 0x52;
const REG_OFFSET_BLDY = 0x54;
// DISPCNT bits : MODE_0(0) | OBJ_1D_MAP(0x40) | OBJ_ON(0x1000) | OBJWIN_ON(0x8000).
const DISPCNT_POKEDEX = 0x40 | 0x1000 | 0x8000;
// WININ_WIN0_ALL(0x3F) | WININ_WIN1_ALL(0x3F00) ; WINOUT_WIN01_ALL(0x3F) |
// WINOBJ BG0(0x100)|BG2(0x400)|BG3(0x800)|OBJ(0x1000) (pokedex.c:2133-2134).
const WININ_POKEDEX = 0x3f | 0x3f00;
const WINOUT_POKEDEX = 0x3f | 0x100 | 0x400 | 0x800 | 0x1000;
const RGB_BLACK = 0x0000;
const PALETTES_ALL = 0xffffffff;

const ASSET = '/decomp/em/pokedex';

// ─── 1:1 decomp `sPokedex_BgTemplate` (pokedex.c:806) ────────────────────────
const sPokedex_BgTemplate: BgTemplate[] = [
  { bg: 0, charBaseIndex: 0, mapBaseIndex: 12, screenSize: 0, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 1, charBaseIndex: 0, mapBaseIndex: 13, screenSize: 0, paletteMode: 0, priority: 1, baseTile: 0 },
  { bg: 2, charBaseIndex: 2, mapBaseIndex: 14, screenSize: 0, paletteMode: 0, priority: 2, baseTile: 0 },
  { bg: 3, charBaseIndex: 0, mapBaseIndex: 15, screenSize: 0, paletteMode: 0, priority: 3, baseTile: 0 },
];

// ─── 1:1 decomp `sPokemonList_WindowTemplate` (pokedex.c) ─────────────────────
const sPokemonList_WindowTemplate: WindowTemplate[] = [
  { bg: 2, tilemapLeft: 0, tilemapTop: 0, width: 32, height: 32, paletteNum: 0, baseBlock: 1 },
];

// ─── 1:1 decomp `sInfoScreen_BgTemplate` (pokedex.c:871) ──────────────────────
// BG0 = WIN_CRY_WAVE (cry, milestone 3) ; BG1 = selection bar ; BG2 = WIN_INFO/FOOTPRINT ;
// BG3 = info-screen frame (info_screen.bin on the menu tiles, charBase 0).
const sInfoScreen_BgTemplate: BgTemplate[] = [
  { bg: 0, charBaseIndex: 2, mapBaseIndex: 12, screenSize: 0, paletteMode: 0, priority: 3, baseTile: 0 },
  { bg: 1, charBaseIndex: 0, mapBaseIndex: 13, screenSize: 0, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 2, charBaseIndex: 2, mapBaseIndex: 14, screenSize: 0, paletteMode: 0, priority: 1, baseTile: 0 },
  { bg: 3, charBaseIndex: 0, mapBaseIndex: 15, screenSize: 0, paletteMode: 0, priority: 2, baseTile: 0 },
];

// ─── 1:1 decomp `sInfoScreen_WindowTemplates` (pokedex.c:911) ─────────────────
const sInfoScreen_WindowTemplates: WindowTemplate[] = [
  /* WIN_INFO     */ { bg: 2, tilemapLeft: 0,  tilemapTop: 0,  width: 32, height: 20, paletteNum: 0,  baseBlock: 1 },
  /* WIN_FOOTPRINT*/ { bg: 2, tilemapLeft: 25, tilemapTop: 8,  width: 2,  height: 2,  paletteNum: 15, baseBlock: 641 },
  /* WIN_CRY_WAVE */ { bg: 0, tilemapLeft: 0,  tilemapTop: 12, width: 32, height: 7,  paletteNum: 8,  baseBlock: 645 },
  /* WIN_VU_METER */ { bg: 2, tilemapLeft: 18, tilemapTop: 3,  width: 10, height: 8,  paletteNum: 9,  baseBlock: 869 },
];

// ─── struct PokedexView (fields needed by milestones 1a-1d ; mirror pokedex.h) ──
interface PokedexListItem { dexNum: number; seen: boolean; owned: boolean }
interface PokedexView {
  dexMode: number;
  dexOrder: number;
  currentPage: number;
  currentPageBackup: number;
  isSearchResults: boolean;
  selectedPokemon: number;
  selectedPokemonBackup: number;
  dexModeBackup: number;
  dexOrderBackup: number;
  pokeBallRotationBackup: number;
  selectedScreen: number;
  screenSwitchState: number;   // 1:1 pokedex.h (dispatch between info/area/cry/size screens)
  pokeBallRotation: number;
  seenCount: number;
  ownCount: number;
  initialVOffset: number;
  menuY: number;
  menuIsOpen: boolean;
  menuCursorPos: number;
  pokedexList: PokedexListItem[];
  pokemonListCount: number;
  listVOffset: number;
  listMovingVOffset: number;
  monSpriteIds: number[];        // 1:1 monSpriteIds[MAX_MONS_ON_SCREEN]
  selectedMonSpriteId: number;   // 1:1 selectedMonSpriteId
  // 1:1 scroll state (pokedex.h struct PokedexView).
  scrollTimer: number;
  maxScrollTimer: number;
  scrollMonIncrement: number;
  scrollDirection: number;
  scrollSpeed: number;
  pokeBallRotationStep: number;
}
let sPokedexView: PokedexView | null = null;
let sLastSelectedPokemon = 0;
// 1:1 decomp `ResetPokedexScrollPositions`/`ResetPokedex` (pokedex.c:1540/1516) : set
// sPokeBallRotation = POKEBALL_ROTATION_TOP (64). ResetPokedex is wired into
// NewGameInitData (new_game.ts) ; static init = same value for the other boots.
let sPokeBallRotation = 64; // POKEBALL_ROTATION_TOP

// 1:1 decomp `ResetPokedexView` (fields 1a ; the rest = following milestones).
function ResetPokedexView(v: PokedexView): void {
  v.dexMode = DEX_MODE_HOENN;
  v.dexOrder = ORDER_NUMERICAL;
  v.currentPage = PAGE_MAIN;
  v.currentPageBackup = PAGE_MAIN;
  v.isSearchResults = false;
  v.selectedPokemon = 0;
  v.selectedPokemonBackup = 0;
  v.dexModeBackup = DEX_MODE_HOENN;
  v.dexOrderBackup = ORDER_NUMERICAL;
  v.pokeBallRotationBackup = 0;
  v.selectedScreen = AREA_SCREEN;
  v.screenSwitchState = 0;
  v.pokeBallRotation = 0;
  v.seenCount = 0;
  v.ownCount = 0;
  v.initialVOffset = 0;
  v.menuY = 0;
  v.menuIsOpen = false;
  v.menuCursorPos = 0;
  // 1:1 decomp ResetPokedexView : pokedexList[NATIONAL_DEX_COUNT] dexNum=0xFFFF, +1 sentinel.
  v.pokedexList = [];
  for (let i = 0; i < NATIONAL_DEX_COUNT; i++) v.pokedexList[i] = { dexNum: 0xffff, seen: false, owned: false };
  v.pokedexList[NATIONAL_DEX_COUNT] = { dexNum: 0, seen: false, owned: false };
  v.pokemonListCount = 0;
  v.listVOffset = 0;
  v.listMovingVOffset = 0;
  v.monSpriteIds = [0xffff, 0xffff, 0xffff, 0xffff];   // MAX_MONS_ON_SCREEN = 4
  v.selectedMonSpriteId = 0xffff;
  v.scrollTimer = 0;
  v.maxScrollTimer = 0;
  v.scrollMonIncrement = 0;
  v.scrollDirection = 0;
  v.scrollSpeed = 0;
  v.pokeBallRotationStep = 0;
}

// Seen/Owned counters = GetHoennPokedexCount (pokedex-flags.ts, already ported 1:1).
// (Displayed in MILESTONE 1c via SpriteCB_SeenOwnInfo ; computed here from 1a.)

// ─── BG assets (loaded once, idempotent) ────────────────────────────────
interface PokedexAssets {
  menuTiles: Uint8Array;          // gPokedexMenu_Gfx (menu.4bpp.bin → BG3 charBase 0)
  listTilemap: Uint16Array;       // gPokedexList_Tilemap (list.bin → BG1)
  underlayTilemap: Uint16Array;   // gPokedexListUnderlay_Tilemap (list_underlay.bin → BG3)
  startMenuTilemap: Uint16Array;  // gPokedexStartMenuMain_Tilemap (start_menu_main.bin → BG0 @0x280)
  bgHoennPal: Uint16Array;        // gPokedexBgHoenn_Pal (bg_hoenn.pal)
  caughtBall: Uint8Array;         // sCaughtBall_Gfx (caught_ball.4bpp.bin, 8×16 caught-ball icon)
  interfaceTiles: Uint8Array;     // gPokedexInterface_Gfx (interface.4bpp.bin, interface sprites)
  infoScreenTilemap: Uint16Array;        // gPokedexInfoScreen_Tilemap (info_screen.bin → BG3, info screen)
  screenSelectBarMainTilemap: Uint16Array; // gPokedexScreenSelectBarMain_Tilemap (screen_select_bar_main.bin → BG1)
  sizeScreenTilemap: Uint16Array;          // gPokedexSizeScreen_Tilemap (size_screen.bin → BG3, SIZE screen)
  screenSelectBarSubmenuTilemap: Uint16Array; // gPokedexScreenSelectBarSubmenu_Tilemap (CRY/SIZE/BACK)
  sizeSilhouettePal: Uint16Array;          // sSizeScreenSilhouette_Pal (purple silhouettes)
  cryScreenTilemap: Uint16Array;           // gPokedexCryScreen_Tilemap (cry_screen.bin, CRY frame)
  // ─── Milestone 4: search / National ───
  searchMenuTiles: Uint8Array;             // gPokedexSearchMenu_Gfx (search_menu.4bpp.bin → BG3 charBase 0)
  searchMenuPal: Uint16Array;              // gPokedexSearchMenu_Pal (search_menu.pal, 4 banks)
  searchHoennTilemap: Uint16Array;         // gPokedexSearchMenuHoenn_Tilemap
  searchNationalTilemap: Uint16Array;      // gPokedexSearchMenuNational_Tilemap
  searchResultsBgPal: Uint16Array;         // gPokedexSearchResults_Pal (search_results_bg.pal)
  bgNationalPal: Uint16Array;              // gPokedexBgNational_Pal (bg_national.pal)
  startMenuSearchResultsTilemap: Uint16Array; // gPokedexStartMenuSearchResults_Tilemap
}
let _assets: PokedexAssets | null = null;
let _assetsLoading: Promise<PokedexAssets> | null = null;
function _loadAssets(): Promise<PokedexAssets> {
  if (_assets) return Promise.resolve(_assets);
  if (_assetsLoading) return _assetsLoading;
  _assetsLoading = (async () => {
    const [menuTiles, listTilemap, underlayTilemap, startMenuTilemap, bgHoennPal, caughtBall, interfaceTiles, infoScreenTilemap, screenSelectBarMainTilemap, sizeScreenTilemap, screenSelectBarSubmenuTilemap, sizeSilhouettePal, cryScreenTilemap, searchMenuTiles, searchMenuPal, searchHoennTilemap, searchNationalTilemap, searchResultsBgPal, bgNationalPal, startMenuSearchResultsTilemap] = await Promise.all([
      loadTileBin(`${ASSET}/menu.png`, 4),          // sibling menu.4bpp.bin (raw indices)
      loadTilemapBin(`${ASSET}/list.bin`),
      loadTilemapBin(`${ASSET}/list_underlay.bin`),
      loadTilemapBin(`${ASSET}/start_menu_main.bin`),
      loadGbaPal(`${ASSET}/bg_hoenn.pal`),
      loadTileBin(`${ASSET}/caught_ball.png`, 4),    // sibling caught_ball.4bpp.bin
      loadTileBin(`${ASSET}/interface.png`, 4),      // sibling interface.4bpp.bin (sprites)
      loadTilemapBin(`${ASSET}/info_screen.bin`),    // gPokedexInfoScreen_Tilemap (info-screen frame)
      loadTilemapBin(`${ASSET}/screen_select_bar_main.bin`), // bottom selection bar of the info screen
      loadTilemapBin(`${ASSET}/size_screen.bin`),    // gPokedexSizeScreen_Tilemap (SIZE frame)
      loadTilemapBin(`${ASSET}/screen_select_bar_submenu.bin`), // CRY/SIZE/BACK bar
      loadGbaPal(`${ASSET}/size_silhouette.pal`),    // sSizeScreenSilhouette_Pal
      loadTilemapBin(`${ASSET}/cry_screen.bin`),     // gPokedexCryScreen_Tilemap (CRY frame)
      loadTileBin(`${ASSET}/search_menu.png`, 4),    // sibling search_menu.4bpp.bin
      loadGbaPal(`${ASSET}/search_menu.pal`),
      loadTilemapBin(`${ASSET}/search_menu_hoenn.bin`),
      loadTilemapBin(`${ASSET}/search_menu_national.bin`),
      loadGbaPal(`${ASSET}/search_results_bg.pal`),
      loadGbaPal(`${ASSET}/bg_national.pal`),
      loadTilemapBin(`${ASSET}/start_menu_search_results.bin`),
    ]);
    _assets = { menuTiles, listTilemap, underlayTilemap, startMenuTilemap, bgHoennPal, caughtBall, interfaceTiles, infoScreenTilemap, screenSelectBarMainTilemap, sizeScreenTilemap, screenSelectBarSubmenuTilemap, sizeSilhouettePal, cryScreenTilemap, searchMenuTiles, searchMenuPal, searchHoennTilemap, searchNationalTilemap, searchResultsBgPal, bgNationalPal, startMenuSearchResultsTilemap };
    // assetCache keyed for LoadCompressedSpriteSheet/LoadSpritePalettes (interface sprites, TAG 4096).
    assetCache.set('gPokedexInterface_Gfx', interfaceTiles);
    assetCache.set('gPokedexBgHoenn_Pal', bgHoennPal);
    return _assets;
  })();
  return _assetsLoading;
}

// ─── Mon list (MILESTONE 1b) ───────────────────────────────────────────────
// const LIST_SCROLL_STEP = 16;   // MILESTONE 1d (scroll Up/Down)

// 1:1 decomp `CreatePokedexList` (pokedex.c:2190) — 6 orders + National mode.
function CreatePokedexList(dexMode: number, order: number): void {
  if (!sPokedexView) return;
  const v = sPokedexView;
  v.pokemonListCount = 0;

  let dexCount: number;
  let isHoennDex: boolean;
  switch (dexMode) {
    default:
    case DEX_MODE_HOENN:
      dexCount = HOENN_DEX_COUNT;
      isHoennDex = true;
      break;
    case DEX_MODE_NATIONAL:
      if (IsNationalPokedexEnabled()) {
        dexCount = NATIONAL_DEX_COUNT;
        isHoennDex = false;
      } else {
        dexCount = HOENN_DEX_COUNT;
        isHoennDex = true;
      }
      break;
  }

  switch (order) {
    case ORDER_NUMERICAL:
      if (isHoennDex) {
        for (let i = 0; i < dexCount; i++) {
          const dexNum = HoennToNationalOrder(i + 1);
          v.pokedexList[i].dexNum = dexNum;
          v.pokedexList[i].seen = GetSetPokedexFlag(dexNum, FLAG_GET_SEEN) !== 0;
          v.pokedexList[i].owned = GetSetPokedexFlag(dexNum, FLAG_GET_CAUGHT) !== 0;
          if (v.pokedexList[i].seen) v.pokemonListCount = i + 1;
        }
      } else {
        // 1:1 : the national list STARTS at the first seen mon (r10 = "already reached a seen one").
        let r5 = 0, r10 = 0;
        for (let i = 0; i < dexCount; i++) {
          const dexNum = i + 1;
          if (GetSetPokedexFlag(dexNum, FLAG_GET_SEEN)) r10 = 1;
          if (r10) {
            v.pokedexList[r5].dexNum = dexNum;
            v.pokedexList[r5].seen = GetSetPokedexFlag(dexNum, FLAG_GET_SEEN) !== 0;
            v.pokedexList[r5].owned = GetSetPokedexFlag(dexNum, FLAG_GET_CAUGHT) !== 0;
            if (v.pokedexList[r5].seen) v.pokemonListCount = r5 + 1;
            r5++;
          }
        }
      }
      break;
    case ORDER_ALPHABETICAL:
      for (let i = 0; i < gPokedexOrder_Alphabetical.length /* NUM_SPECIES - 1 */; i++) {
        const dexNum = gPokedexOrder_Alphabetical[i];
        if (NationalToHoennOrder(dexNum) <= dexCount && GetSetPokedexFlag(dexNum, FLAG_GET_SEEN)) {
          v.pokedexList[v.pokemonListCount].dexNum = dexNum;
          v.pokedexList[v.pokemonListCount].seen = true;
          v.pokedexList[v.pokemonListCount].owned = GetSetPokedexFlag(dexNum, FLAG_GET_CAUGHT) !== 0;
          v.pokemonListCount++;
        }
      }
      break;
    case ORDER_HEAVIEST:
      for (let i = NATIONAL_DEX_COUNT - 1; i >= 0; i--) {
        const dexNum = gPokedexOrder_Weight[i];
        if (NationalToHoennOrder(dexNum) <= dexCount && GetSetPokedexFlag(dexNum, FLAG_GET_CAUGHT)) {
          v.pokedexList[v.pokemonListCount].dexNum = dexNum;
          v.pokedexList[v.pokemonListCount].seen = true;
          v.pokedexList[v.pokemonListCount].owned = true;
          v.pokemonListCount++;
        }
      }
      break;
    case ORDER_LIGHTEST:
      for (let i = 0; i < NATIONAL_DEX_COUNT; i++) {
        const dexNum = gPokedexOrder_Weight[i];
        if (NationalToHoennOrder(dexNum) <= dexCount && GetSetPokedexFlag(dexNum, FLAG_GET_CAUGHT)) {
          v.pokedexList[v.pokemonListCount].dexNum = dexNum;
          v.pokedexList[v.pokemonListCount].seen = true;
          v.pokedexList[v.pokemonListCount].owned = true;
          v.pokemonListCount++;
        }
      }
      break;
    case ORDER_TALLEST:
      for (let i = NATIONAL_DEX_COUNT - 1; i >= 0; i--) {
        const dexNum = gPokedexOrder_Height[i];
        if (NationalToHoennOrder(dexNum) <= dexCount && GetSetPokedexFlag(dexNum, FLAG_GET_CAUGHT)) {
          v.pokedexList[v.pokemonListCount].dexNum = dexNum;
          v.pokedexList[v.pokemonListCount].seen = true;
          v.pokedexList[v.pokemonListCount].owned = true;
          v.pokemonListCount++;
        }
      }
      break;
    case ORDER_SMALLEST:
      for (let i = 0; i < NATIONAL_DEX_COUNT; i++) {
        const dexNum = gPokedexOrder_Height[i];
        if (NationalToHoennOrder(dexNum) <= dexCount && GetSetPokedexFlag(dexNum, FLAG_GET_CAUGHT)) {
          v.pokedexList[v.pokemonListCount].dexNum = dexNum;
          v.pokedexList[v.pokemonListCount].seen = true;
          v.pokedexList[v.pokemonListCount].owned = true;
          v.pokemonListCount++;
        }
      }
      break;
  }

  // 1:1 decomp pokedex.c:2328-2333 : clears (dexNum=0xFFFF) all entries beyond it.
  for (let i = v.pokemonListCount; i < NATIONAL_DEX_COUNT; i++) {
    v.pokedexList[i].dexNum = 0xffff;
    v.pokedexList[i].seen = false;
    v.pokedexList[i].owned = false;
  }
}

// 1:1 decomp `PrintMonDexNumAndName` (pokedex.c) : colors [TRANSPARENT, DYNAMIC_6, LIGHT_GRAY].
function PrintMonDexNumAndName(windowId: number, fontId: number, str: string, left: number, top: number): void {
  const color: [number, number, number] = [TEXT_COLOR_TRANSPARENT, TEXT_DYNAMIC_COLOR_6, TEXT_COLOR_LIGHT_GRAY];
  AddTextPrinterParameterized4(windowId, fontId, left * 8, top * 8 + 1, 0, 0, color, TEXT_SKIP_DRAW, str);
}

// 1:1 decomp `CreateMonDexNum` (pokedex.c:2436) : "{NO}" + 3-digit dex no. (Hoenn).
function CreateMonDexNum(entryNum: number, left: number, top: number): void {
  if (!sPokedexView) return;
  let dexNum = sPokedexView.pokedexList[entryNum].dexNum;
  if (sPokedexView.dexMode === DEX_MODE_HOENN) dexNum = NationalToHoennOrder(dexNum);
  PrintMonDexNumAndName(0, FONT_NARROW, '{NO}' + String(dexNum % 1000).padStart(3, '0'), left, top);
}

// 1:1 decomp `CreateCaughtBall` (pokedex.c:2451) : ball icon if owned, otherwise empty.
function CreateCaughtBall(owned: boolean, x: number, y: number): void {
  if (owned && _assets) BlitBitmapToWindow(0, _assets.caughtBall, x * 8, y * 8, 8, 16);
  else FillWindowPixelRect(0, 0, x * 8, y * 8, 8, 16);
}

// 1:1 decomp `CreateMonName` (pokedex.c:2459) : species name or "----------" (not seen).
function CreateMonName(num: number, left: number, top: number): void {
  const species = NationalPokedexNumToSpecies(num);
  const str = species ? (gSpeciesNames[species] ?? '----------') : '----------';
  PrintMonDexNumAndName(0, FONT_NARROW, str, left, top);
}

// 1:1 decomp `ClearMonListEntry` (pokedex.c:2472).
function ClearMonListEntry(x: number, y: number): void {
  FillWindowPixelRect(0, 0, x * 8, y * 8, 0x60, 16);
}

// 1:1 decomp `CreateMonListEntry` (pokedex.c:2347) — case 0 (Initial: 11 lines centred on b),
// case 1 (Up: 1 line at the top at listVOffset), case 2 (Down: 1 line at the bottom at (listVOffset+10)%16).
function CreateMonListEntry(position: number, b: number, _ignored: number): void {
  if (!sPokedexView) return;
  const v = sPokedexView;
  let entryNum: number;
  switch (position) {
    case 0:
    default:
      entryNum = b - 5;
      for (let i = 0; i <= 10; i++) {
        if (entryNum < 0 || entryNum >= NATIONAL_DEX_COUNT || v.pokedexList[entryNum].dexNum === 0xffff) {
          ClearMonListEntry(17, i * 2);
        } else {
          ClearMonListEntry(17, i * 2);
          if (v.pokedexList[entryNum].seen) {
            CreateMonDexNum(entryNum, 0x12, i * 2);
            CreateCaughtBall(v.pokedexList[entryNum].owned, 0x11, i * 2);
            CreateMonName(v.pokedexList[entryNum].dexNum, 0x16, i * 2);
          } else {
            CreateMonDexNum(entryNum, 0x12, i * 2);
            CreateCaughtBall(false, 0x11, i * 2);
            CreateMonName(0, 0x16, i * 2);
          }
        }
        entryNum++;
      }
      break;
    case 1: // Up
      entryNum = b - 5;
      if (entryNum < 0 || entryNum >= NATIONAL_DEX_COUNT || v.pokedexList[entryNum].dexNum === 0xffff) {
        ClearMonListEntry(17, v.listVOffset * 2);
      } else {
        ClearMonListEntry(17, v.listVOffset * 2);
        if (v.pokedexList[entryNum].seen) {
          CreateMonDexNum(entryNum, 18, v.listVOffset * 2);
          CreateCaughtBall(v.pokedexList[entryNum].owned, 0x11, v.listVOffset * 2);
          CreateMonName(v.pokedexList[entryNum].dexNum, 0x16, v.listVOffset * 2);
        } else {
          CreateMonDexNum(entryNum, 18, v.listVOffset * 2);
          CreateCaughtBall(false, 17, v.listVOffset * 2);
          CreateMonName(0, 0x16, v.listVOffset * 2);
        }
      }
      break;
    case 2: { // Down
      entryNum = b + 5;
      let vOffset = v.listVOffset + 10;
      if (vOffset >= LIST_SCROLL_STEP) vOffset -= LIST_SCROLL_STEP;
      if (entryNum < 0 || entryNum >= NATIONAL_DEX_COUNT || v.pokedexList[entryNum].dexNum === 0xffff) {
        ClearMonListEntry(17, vOffset * 2);
      } else {
        ClearMonListEntry(17, vOffset * 2);
        if (v.pokedexList[entryNum].seen) {
          CreateMonDexNum(entryNum, 18, vOffset * 2);
          CreateCaughtBall(v.pokedexList[entryNum].owned, 0x11, vOffset * 2);
          CreateMonName(v.pokedexList[entryNum].dexNum, 0x16, vOffset * 2);
        } else {
          CreateMonDexNum(entryNum, 18, vOffset * 2);
          CreateCaughtBall(false, 0x11, vOffset * 2);
          CreateMonName(0, 0x16, vOffset * 2);
        }
      }
      break;
    }
  }
  CopyWindowToVram(0, 2 /* COPYWIN_GFX */);
}

// ─── Mon sprites (MILESTONE 1c-mon) ──────────────────────────────────────────
const MAX_MONS_ON_SCREEN = 4;       // 1:1 pokedex.h
// 1:1 pokedex.c: list scroll.
const LIST_SCROLL_STEP = 16;                       // pokedex.c:109
const POKEBALL_ROTATION_TOP = 64;                  // pokedex.c:111
const POKEBALL_ROTATION_BOTTOM = POKEBALL_ROTATION_TOP - 16; // pokedex.c:112 = 48

/** 1:1 decomp `void ResetPokedexScrollPositions(void)` (pokedex.c:1540-1544).
 *  Called by new_game.c (ResetMenuAndMonGlobals) + event_data.c
 *  (EnableNationalPokedex). Exposed on globalThis for event_data (foundational)
 *  which must NOT import this heavy module (= cycle/weight ; __rtc pattern). */
export function ResetPokedexScrollPositions(): void {
  sLastSelectedPokemon = 0;
  sPokeBallRotation = POKEBALL_ROTATION_TOP;
}
(globalThis as { __resetPokedexScrollPositions?: () => void }).__resetPokedexScrollPositions = ResetPokedexScrollPositions;

/** 1:1 decomp `u8 gUnusedPokedexU8` (pokedex.c — global UNUSED, 0 readers ;
 *  reset to 0 by ResetPokedex below AND ClearPokedexFlags (new_game.c:101,
 *  which cannot assign an imported ESM binding — same effect, both
 *  write 0). */
let gUnusedPokedexU8 = 0;

/** 1:1 decomp `void ResetPokedex(void)` (pokedex.c:1516-1538) : new-game
 *  seeding of SaveBlock2.pokedex (Hoenn mode, national off, seen/owned flags
 *  to zero). Called by NewGameInitData (new_game.c:158). */
export function ResetPokedex(): void {
  sLastSelectedPokemon = 0;
  sPokeBallRotation = POKEBALL_ROTATION_TOP;
  gUnusedPokedexU8 = 0;
  gSaveBlock2Ptr.pokedex.mode = DEX_MODE_HOENN;
  gSaveBlock2Ptr.pokedex.order = 0;
  gSaveBlock2Ptr.pokedex.nationalMagic = 0;
  gSaveBlock2Ptr.pokedex.unknown2 = 0;
  gSaveBlock2Ptr.pokedex.unownPersonality = 0;
  gSaveBlock2Ptr.pokedex.spindaPersonality = 0;
  gSaveBlock2Ptr.pokedex.unknown3 = 0;
  DisableNationalPokedex();
  for (let i = 0; i < gSaveBlock2Ptr.pokedex.owned.length; i++) {   // NUM_DEX_FLAG_BYTES
    gSaveBlock2Ptr.pokedex.owned[i] = 0;
    gSaveBlock2Ptr.pokedex.seen[i] = 0;
    gSaveBlock1Ptr.seen1[i] = 0;
    gSaveBlock1Ptr.seen2[i] = 0;
  }
}
const sScrollMonIncrements = [4, 8, 16, 32, 32];   // pokedex.c:803
const sScrollTimers = [8, 4, 2, 1, 1];             // pokedex.c:804
// OBJ tiles of the mon pics : the interface sheet occupies 0..255 (verified deterministic:
// GetSpriteTileStartByTag(4096)=0). We place the pics above, 128 tiles/mon
// (anim_front = 2 frames × 64). 4 slots = 256..767, < 1024 (OBJ VRAM size).
const DEX_MON_TILE_BASE = 256;
const DEX_MON_TILE_STRIDE = 128;

// 1:1 macro `SAFE_DIV(a, b)` (= (b)==0 ? 0 : (a)/(b)), integer division.
function SAFE_DIV(a: number, b: number): number {
  return b === 0 ? 0 : Math.trunc(a / b);
}

// 1:1 decomp `GetPokemonSpriteToDisplay(species)` (pokedex.c:2756). `species` = INDEX
// in pokedexList (not a species). Returns 0xFFFF (invalid), the national no. (seen),
// or 0 (unseen = "?" silhouette). ⚠️ arg handled as u16 (selectedMon-1 = -1 → 0xFFFF).
function GetPokemonSpriteToDisplay(species: number): number {
  if (!sPokedexView) return 0xffff;
  species = species & 0xffff;
  if (species >= NATIONAL_DEX_COUNT || sPokedexView.pokedexList[species].dexNum === 0xffff)
    return 0xffff;
  if (sPokedexView.pokedexList[species].seen)
    return sPokedexView.pokedexList[species].dexNum;
  return 0;
}

// The port has NO generic `CreateMonPicSprite_HandleDeoxys` (= machinery
// trainer_pokemon_sprites.c image-based). We follow the mon-pic mechanism PROVEN in the port
// (summary-screen) : `rt.LoadCompressedSpriteSheet(url, byteOffset)` loads the front pic
// into OBJ VRAM + returns the palette. Since the dex shows 3 mons SIMULTANEOUSLY (≠ summary, which
// shows 1), we preload async (gate state-machine) into 3 VRAM regions + 3 distinct
// OBJ palette slots (slot = monId, 1:1 paletteSlot=i of the decomp ; reservedCount=8
// protects 0..7). Species 0 (unseen) → the "?" pic (question_mark/circled, = gMonFrontPic_
// CircledQuestionMark of the decomp for SPECIES_NONE).
function _dexMonPicFolder(species: number): string {
  if (species === 0) return 'question_mark/circled';
  const enumName = reverseDecompConstant(species, 'SPECIES_') ?? 'SPECIES_NONE';
  return enumName.replace('SPECIES_', '').toLowerCase();
}

// Loads the mon's pic async into its slot (tiles DEX_MON_TILE_BASE+slot*STRIDE + palette
// OBJ slot). Called by CreatePokedexMonSprite on EVERY creation (init / scroll / page jump):
// the sprite is created right away ; the pic arrives a few frames later (hidden by the fade
// at init ; on scroll the mon enters from off-screen, data5=±64, invisible until -64<data5<64).
// `_dexMonPicLoadsPending` lets the init state machine WAIT for the initial pics before
// displaying (screen still black) ; on scroll we don't wait.
let _dexMonPicLoadsPending = 0;
let _dexInitSpritesDone = false;

function _loadDexMonPicIntoSlot(
  rt: NonNullable<ReturnType<typeof getRuntime>>, slot: number, species: number,
): void {
  const folder = _dexMonPicFolder(species);
  const byteOffset = (DEX_MON_TILE_BASE + slot * DEX_MON_TILE_STRIDE) * 32; // 32 bytes / tile
  _dexMonPicLoadsPending++;
  void (async () => {
    let pal: Uint16Array | null = null;
    try {
      const ld = await rt.LoadCompressedSpriteSheet(`/decomp/em/pokemon/${folder}/anim_front.png`, byteOffset);
      pal = ld.palette;
    } catch {
      try {                              // anim_front absent → front.png (1 frame)
        const ld = await rt.LoadCompressedSpriteSheet(`/decomp/em/pokemon/${folder}/front.png`, byteOffset);
        pal = ld.palette;
      } catch (e) { console.error('[pokedex] front pic load failed:', folder, e); }
    }
    // 1:1 LoadPicPaletteByTagOrSlot(TAG_NONE) : palette of the mon → OBJ slot. gPlttBuffer flat
    // OBJ idx = 0x100 + slot*16 (16 colors = 32 bytes). SIZE screen: the C overwrites the
    // real palette with the silhouette AFTER the synchronous create — our pic arriving
    // ASYNC (after the silhouette set in case 6), we set the silhouette directly.
    if (sPokedexView?.currentPage === PAGE_SIZE && _assets) {
      LoadPalette(_assets.sizeSilhouettePal.subarray(0, 16), 0x100 + slot * 16, 32);
    } else if (pal) {
      LoadPalette(pal.subarray(0, 16), 0x100 + slot * 16, 32);
    }
  })().finally(() => { _dexMonPicLoadsPending--; });
}

// 1:1 decomp `CreatePokedexMonSprite(num, x, y)` (pokedex.c:2766) : finds the 1st slot
// free monSpriteIds `i`, creates the mon's affine sprite, affineMode=NORMAL/priority=3,
// data[0]=0/data[1]=i/data[2]=species. The port creates via CreateSpriteAtOam pointing the pic
// preloaded at DEX_MON_TILE_BASE + i*STRIDE (OBJ palette slot i = decomp paletteSlot).
function CreatePokedexMonSprite(num: number, x: number, y: number): number {
  if (!sPokedexView) return 0xffff;
  const rt = getRuntime();
  if (!rt) return 0xffff;
  for (let i = 0; i < MAX_MONS_ON_SCREEN; i++) {
    if (sPokedexView.monSpriteIds[i] === 0xffff) {
      const species = NationalPokedexNumToSpecies(num) & 0xffff;
      const tileBase = DEX_MON_TILE_BASE + i * DEX_MON_TILE_STRIDE;
      const { spriteId } = rt.CreateSpriteAtOam({
        tileId: tileBase, paletteBank: i, x, y,
        shape: 0, size: 3,                          // 64×64
        priority: 3,                                // 1:1 oam.priority = 3
        affineMode: 1, affineParamIndex: i + 1,     // ST_OAM_AFFINE_NORMAL, matrixNum = i+1
        // 1:1 trainer_pokemon_sprites.c:197 CreateSprite(..., 0) : subpriority 0 = the mon
        // goes IN FRONT of the interface sprites (subpriority 1). Without it (default 255), the
        // SEEN/OWNED digits faded to black were drawn ON the mon during the transition ("bars").
        subpriority: 0,
      });
      const s = rt.gSprites[spriteId];
      if (s) {
        s.affineMode = 1;
        s.matrixNum = i + 1;
        // identity matrix at create (the CB overwrites it on frame 1 — avoids any glitch).
        SetOamMatrix(i + 1, 0x100, 0, 0, 0x100);
        s.data[0] = 0;
        s.data[1] = i;
        s.data[2] = species;
      }
      // Loads the mon's pic into this slot (async ; see _loadDexMonPicIntoSlot). In the decomp
      // CreateMonSpriteFromNationalDexNumber decompresses the pic SYNCHRONOUSLY — the port
      // only has the async loader, hence this deferred load (substrate).
      _loadDexMonPicIntoSlot(rt, i, species);
      sPokedexView.monSpriteIds[i] = spriteId;
      return spriteId;
    }
  }
  return 0xffff;
}

// 1:1 decomp `SpriteCB_PokedexListMonSprite` (pokedex.c:3054) : flattens the mon into
// perspective (y2 = gSineTable[data5]·76/256, affine vertical scale = 0x10000 /
// gSineTable[data5+64]) ; visible if -64<data5<64 ; destroyed outside PAGE_MAIN/RESULTS or
// off the screen.
function SpriteCB_PokedexListMonSprite(sprite: DecompSprite): void {
  if (!sPokedexView) return;
  const monId = sprite.data[1];
  if (sPokedexView.currentPage !== PAGE_MAIN && sPokedexView.currentPage !== PAGE_SEARCH_RESULTS) {
    _freeDexMonSprite(monId);
  } else {
    sprite.y2 = Math.trunc(gSineTable[sprite.data[5] & 0xff] * 76 / 256);
    let varv = SAFE_DIV(0x10000, gSineTable[sprite.data[5] + 64]);
    if (varv > 0xffff) varv = 0xffff;
    SetOamMatrix(sprite.data[1] + 1, 0x100, 0, 0, varv);
    sprite.matrixNum = monId + 1;
    if (sprite.data[5] > -64 && sprite.data[5] < 64) {
      sprite.invisible = false;
      sprite.data[0] = 1;
    } else {
      sprite.invisible = true;
    }
    if ((sprite.data[5] <= -64 || sprite.data[5] >= 64) && sprite.data[0] !== 0) {
      _freeDexMonSprite(monId);
    }
  }
}

// decomp : FreeAndDestroyMonPicSprite (frees the sSpritePics image-based slot). The port
// loads the pics by VRAM region (not via sSpritePics) → DestroySprite is enough ; the
// tiles/palettes are reset at the next ResetSpriteData (reopening of the dex).
function _freeDexMonSprite(monId: number): void {
  if (!sPokedexView) return;
  const id = sPokedexView.monSpriteIds[monId];
  if (id !== 0xffff && id !== undefined) {
    DestroySprite(id);
    sPokedexView.monSpriteIds[monId] = 0xffff;
  }
}

// 1:1 decomp `CreateMonSpritesAtPos` (pokedex.c:2478) : top/mid/bottom mon sprites
// (data[5]=-32/0/32) via GetPokemonSpriteToDisplay + CreatePokedexMonSprite, then the list
// text (CreateMonListEntry). The pics are preloaded (async) by _preloadDexMonPics.
function CreateMonSpritesAtPos(selectedMon: number, ignored: number): void {
  if (!sPokedexView) return;
  const rt = getRuntime();
  for (let i = 0; i < MAX_MONS_ON_SCREEN; i++) sPokedexView.monSpriteIds[i] = 0xffff;
  sPokedexView.selectedMonSpriteId = 0xffff;

  let dexNum: number;
  let spriteId: number;
  // top (selectedMon-1)
  dexNum = GetPokemonSpriteToDisplay(selectedMon - 1);
  if (dexNum !== 0xffff) {
    spriteId = CreatePokedexMonSprite(dexNum, 0x60, 0x50);
    const s = rt && rt.gSprites[spriteId];
    if (s) { s.callback = SpriteCB_PokedexListMonSprite as unknown as typeof s.callback; s.data[5] = -32; }
  }
  // mid (selectedMon)
  dexNum = GetPokemonSpriteToDisplay(selectedMon);
  if (dexNum !== 0xffff) {
    spriteId = CreatePokedexMonSprite(dexNum, 0x60, 0x50);
    const s = rt && rt.gSprites[spriteId];
    if (s) { s.callback = SpriteCB_PokedexListMonSprite as unknown as typeof s.callback; s.data[5] = 0; }
  }
  // bottom (selectedMon+1)
  dexNum = GetPokemonSpriteToDisplay(selectedMon + 1);
  if (dexNum !== 0xffff) {
    spriteId = CreatePokedexMonSprite(dexNum, 0x60, 0x50);
    const s = rt && rt.gSprites[spriteId];
    if (s) { s.callback = SpriteCB_PokedexListMonSprite as unknown as typeof s.callback; s.data[5] = 32; }
  }

  CreateMonListEntry(0, selectedMon, ignored);
  if (rt) rt.SetGpuReg(REG_OFFSET_BG2VOFS, sPokedexView.initialVOffset);
  sPokedexView.listVOffset = 0;
  sPokedexView.listMovingVOffset = 0;
}

// ─── List scroll (MILESTONE 1d) ──────────────────────────────────────────
const DPAD_UP = 0x40, DPAD_DOWN = 0x80, DPAD_LEFT = 0x20, DPAD_RIGHT = 0x10;

// 1:1 decomp `GetNextPosition` (pokedex.c:4568) : ±1 bounded (cases 2/3 = loop, unused).
function GetNextPosition(direction: number, position: number, min: number, max: number): number {
  switch (direction) {
    case 1: if (position > min) position--; break;                  // Up/Left
    case 0: if (position < max) position++; break;                  // Down/Right
    case 3: position = position > min ? position - 1 : max; break;  // Up/Left loop (unused)
    case 2: position = position < max ? position + 1 : min; break;  // Down/Right loop (unused)
  }
  return position;
}

// 1:1 decomp `ClearMonSprites` (pokedex.c:2741) : destroys all the mon's sprites.
function ClearMonSprites(): void {
  if (!sPokedexView) return;
  for (let i = 0; i < MAX_MONS_ON_SCREEN; i++) {
    if (sPokedexView.monSpriteIds[i] !== 0xffff) _freeDexMonSprite(i);
  }
}

// 1:1 decomp `CreateScrollingPokemonSprite` (pokedex.c:2566) : creates the ENTERING mon sprite
// (top → data5=-64, bottom → data5=64) + advances the circular listVOffset (0..15).
function CreateScrollingPokemonSprite(direction: number, selectedMon: number): void {
  if (!sPokedexView) return;
  const v = sPokedexView;
  const rt = getRuntime();
  v.listMovingVOffset = v.listVOffset;
  let dexNum: number, spriteId: number;
  switch (direction) {
    case 1: // up
      dexNum = GetPokemonSpriteToDisplay(selectedMon - 1);
      if (dexNum !== 0xffff) {
        spriteId = CreatePokedexMonSprite(dexNum, 0x60, 0x50);
        const s = rt && rt.gSprites[spriteId];
        if (s) { s.callback = SpriteCB_PokedexListMonSprite as unknown as typeof s.callback; s.data[5] = -64; }
      }
      if (v.listVOffset > 0) v.listVOffset--;
      else v.listVOffset = LIST_SCROLL_STEP - 1;
      break;
    case 2: // down
      dexNum = GetPokemonSpriteToDisplay(selectedMon + 1);
      if (dexNum !== 0xffff) {
        spriteId = CreatePokedexMonSprite(dexNum, 0x60, 0x50);
        const s = rt && rt.gSprites[spriteId];
        if (s) { s.callback = SpriteCB_PokedexListMonSprite as unknown as typeof s.callback; s.data[5] = 64; }
      }
      if (v.listVOffset < LIST_SCROLL_STEP - 1) v.listVOffset++;
      else v.listVOffset = 0;
      break;
  }
}

// 1:1 decomp `UpdateDexListScroll` (pokedex.c:2526) : animates the scroll over scrollTimer frames
// (BG2VOFS + sliding of the mon sprites via data5 + Pokéball rotation). TRUE when finished.
function UpdateDexListScroll(direction: number, monMoveIncrement: number, scrollTimerMax: number): boolean {
  if (!sPokedexView) return true;
  const v = sPokedexView;
  const rt = getRuntime();
  if (!rt) return true;
  if (v.scrollTimer) {
    v.scrollTimer--;
    let step: number;
    switch (direction) {
      case 1: // Up
        for (let i = 0; i < MAX_MONS_ON_SCREEN; i++) {
          if (v.monSpriteIds[i] !== 0xffff) { const s = rt.gSprites[v.monSpriteIds[i]]; if (s) s.data[5] += monMoveIncrement; }
        }
        step = Math.trunc(LIST_SCROLL_STEP * (scrollTimerMax - v.scrollTimer) / scrollTimerMax);
        rt.SetGpuReg(REG_OFFSET_BG2VOFS, v.initialVOffset + v.listMovingVOffset * LIST_SCROLL_STEP - step);
        v.pokeBallRotation -= v.pokeBallRotationStep;
        break;
      case 2: // Down
        for (let i = 0; i < MAX_MONS_ON_SCREEN; i++) {
          if (v.monSpriteIds[i] !== 0xffff) { const s = rt.gSprites[v.monSpriteIds[i]]; if (s) s.data[5] -= monMoveIncrement; }
        }
        step = Math.trunc(LIST_SCROLL_STEP * (scrollTimerMax - v.scrollTimer) / scrollTimerMax);
        rt.SetGpuReg(REG_OFFSET_BG2VOFS, v.initialVOffset + v.listMovingVOffset * LIST_SCROLL_STEP + step);
        v.pokeBallRotation += v.pokeBallRotationStep;
        break;
    }
    return false;
  } else {
    rt.SetGpuReg(REG_OFFSET_BG2VOFS, v.initialVOffset + v.listVOffset * LIST_SCROLL_STEP);
    return true;
  }
}

// 1:1 decomp `TryDoPokedexScroll` (pokedex.c:2604) : D-pad up/down = smooth scroll,
// left/right = jump of 7 ; updates selectedPokemon + the scroll state.
function TryDoPokedexScroll(selectedMon: number, ignored: number): number {
  if (!sPokedexView) return selectedMon;
  const v = sPokedexView;
  const rt = getRuntime();
  if (!rt) return selectedMon;
  const held = rt.gMain.heldKeys;
  const neu = rt.gMain.newKeys;
  let scrollDir = 0;
  let startingPos: number;

  if ((held & DPAD_UP) && selectedMon > 0) {
    scrollDir = 1;
    selectedMon = GetNextPosition(1, selectedMon, 0, v.pokemonListCount - 1);
    CreateScrollingPokemonSprite(1, selectedMon);
    CreateMonListEntry(1, selectedMon, ignored);
    PlaySE(SE_DEX_SCROLL);
  } else if ((held & DPAD_DOWN) && selectedMon < v.pokemonListCount - 1) {
    scrollDir = 2;
    selectedMon = GetNextPosition(0, selectedMon, 0, v.pokemonListCount - 1);
    CreateScrollingPokemonSprite(2, selectedMon);
    CreateMonListEntry(2, selectedMon, ignored);
    PlaySE(SE_DEX_SCROLL);
  } else if ((neu & DPAD_LEFT) && selectedMon > 0) {
    startingPos = selectedMon;
    for (let i = 0; i < 7; i++) selectedMon = GetNextPosition(1, selectedMon, 0, v.pokemonListCount - 1);
    v.pokeBallRotation += 16 * (selectedMon - startingPos);
    ClearMonSprites();
    CreateMonSpritesAtPos(selectedMon, 0xe);
    PlaySE(SE_DEX_PAGE);
  } else if ((neu & DPAD_RIGHT) && selectedMon < v.pokemonListCount - 1) {
    startingPos = selectedMon;
    for (let i = 0; i < 7; i++) selectedMon = GetNextPosition(0, selectedMon, 0, v.pokemonListCount - 1);
    v.pokeBallRotation += 16 * (selectedMon - startingPos);
    ClearMonSprites();
    CreateMonSpritesAtPos(selectedMon, 0xe);
    PlaySE(SE_DEX_PAGE);
  }

  if (scrollDir === 0) {
    v.scrollSpeed = 0;     // left/right snap, or no input : no smooth scroll
    return selectedMon;
  }
  const k = Math.trunc(v.scrollSpeed / 4);
  v.scrollMonIncrement = sScrollMonIncrements[k];
  v.scrollTimer = sScrollTimers[k];
  v.maxScrollTimer = sScrollTimers[k];
  v.scrollDirection = scrollDir;
  v.pokeBallRotationStep = Math.trunc(v.scrollMonIncrement / 2);
  UpdateDexListScroll(v.scrollDirection, v.scrollMonIncrement, v.maxScrollTimer);
  if (v.scrollSpeed < 12) v.scrollSpeed++;
  return selectedMon;
}

// 1:1 decomp `Task_WaitForScroll` (pokedex.c:1735) : advances the scroll, returns to input at the end.
function Task_WaitForScroll(task: DecompTask): void {
  if (!sPokedexView) return;
  if (UpdateDexListScroll(sPokedexView.scrollDirection, sPokedexView.scrollMonIncrement, sPokedexView.maxScrollTimer))
    task.func = Task_HandlePokedexInput;
}

// 1:1 decomp `UpdateSelectedMonSpriteId` (pokedex.c:2670) : the centered sprite (x2==0 && y2==0).
function UpdateSelectedMonSpriteId(): void {
  if (!sPokedexView) return;
  const rt = getRuntime();
  if (!rt) return;
  for (let i = 0; i < MAX_MONS_ON_SCREEN; i++) {
    const spriteId = sPokedexView.monSpriteIds[i];
    const s = rt.gSprites[spriteId];
    if (s && s.x2 === 0 && s.y2 === 0 && spriteId !== 0xffff) sPokedexView.selectedMonSpriteId = spriteId;
  }
}

// ─── Interface sprites (MILESTONE 1c) ─────────────────────────────────────────
const DISPLAY_HEIGHT = 160;
const TAG_DEX_INTERFACE = 4096; // tile+pal tag of all interface sprites (pokedex.c:689)
const ST_OAM_AFFINE_NORMAL = 1; // sprite.h ST_OAM_AFFINE_NORMAL

// Templates 1:1 decomp (oam shape/size : 32x32=sh0/sz2, 64x32=sh1/sz3, 8x16=sh2/sz0).
// 1:1 sRotatingPokeBallSpriteTemplate (pokedex.c:724) — OBJ_WINDOW, anim frame 16.
const sRotatingPokeBallSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 0, size: 2, priority: 1, objMode: 2 /* OBJ_WINDOW */, affineMode: 0 },
  anims: [[ANIMCMD_FRAME(16, 30), ANIMCMD_END]],
  affineAnims: null, callback: SpriteCB_RotatingPokeBall,
};
// 1:1 sSeenOwnTextSpriteTemplate (pokedex.c:735) — labels SEEN/OWNED, anims SeenText(64)/OwnText(96).
const sSeenOwnTextSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 1, size: 3, priority: 0, objMode: 0, affineMode: 0 },
  anims: [[ANIMCMD_FRAME(64, 30), ANIMCMD_END], [ANIMCMD_FRAME(96, 30), ANIMCMD_END]],
  affineAnims: null, callback: SpriteCB_SeenOwnInfo,
};
// 1:1 sHoennDexSeenOwnNumberSpriteTemplate (pokedex.c:757) — digits 0..9 (frames 128..146, +2).
const sHoennDexSeenOwnNumberSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 2, size: 0, priority: 0, objMode: 0, affineMode: 0 },
  anims: Array.from({ length: 10 }, (_, d) => [ANIMCMD_FRAME(128 + d * 2, 30), ANIMCMD_END]),
  affineAnims: null, callback: SpriteCB_SeenOwnInfo,
};
// 1:1 sHoennNationalTextSpriteTemplate (pokedex.c:746) — labels HOENN(160)/NATIONAL(168), 32x16.
const sHoennNationalTextSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 1, size: 2, priority: 0, objMode: 0, affineMode: 0 },
  anims: [[ANIMCMD_FRAME(160, 30), ANIMCMD_END], [ANIMCMD_FRAME(168, 30), ANIMCMD_END]],
  affineAnims: null, callback: SpriteCB_SeenOwnInfo,
};
// 1:1 sNationalDexSeenOwnNumberSpriteTemplate (pokedex.c:768) — digits 0..9 (frames 176..194, +2).
const sNationalDexSeenOwnNumberSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 2, size: 0, priority: 0, objMode: 0, affineMode: 0 },
  anims: Array.from({ length: 10 }, (_, d) => [ANIMCMD_FRAME(176 + d * 2, 30), ANIMCMD_END]),
  affineAnims: null, callback: SpriteCB_SeenOwnInfo,
};
// 1:1 sDexListStartMenuCursorSpriteTemplate (pokedex.c:779) — START menu cursor (8x16, frame 4).
const sDexListStartMenuCursorSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 2, size: 0, priority: 0, objMode: 0, affineMode: 0 },
  anims: [[ANIMCMD_FRAME(4, 30), ANIMCMD_END]],
  affineAnims: null, callback: SpriteCB_DexListStartMenuCursor,
};
// 1:1 sScrollArrowSpriteTemplate (pokedex.c:702) — up/down scroll arrows (16x8, frame 1).
// The decomp has only 1 anim (frame 1) and flips the DOWN arrow via `sprite->vFlip = TRUE`
// (pokedex.c:2800), combined by SetSpriteOamFlipBits (sprite.c:1246 : oam = animFlip ^ sprite->vFlip).
// The port's sprite substrate does NOT implement this XOR (SetSpriteOamFlipBits overwrites sprite.vFlip
// on every anim frame) → a manual vFlip is lost. Until this substrate fix (cross-cutting,
// multi-context A/B required), we get the SAME visual via the flip carried by the AnimCmd (anim 1),
// the port's proven flip path. anim 0 = normal arrow, anim 1 = vFlipped (down).
const sScrollArrowSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 1, size: 0, priority: 0, objMode: 0, affineMode: 0 },
  anims: [
    [ANIMCMD_FRAME(1, 30), ANIMCMD_END],
    [ANIMCMD_FRAME(1, 30, { vFlip: true }), ANIMCMD_END],
  ],
  affineAnims: null, callback: SpriteCB_ScrollArrow,
};
// 1:1 sScrollBarSpriteTemplate (pokedex.c:691) — scroll cursor (8x8, frame 3).
const sScrollBarSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 0, size: 0, priority: 1, objMode: 0, affineMode: 0 },
  anims: [[ANIMCMD_FRAME(3, 30), ANIMCMD_END]],
  affineAnims: null, callback: SpriteCB_Scrollbar,
};
// 1:1 sInterfaceTextSpriteTemplate (pokedex.c:713) — interface labels (32x16).
// anims : 0=START(48) 1=SEARCH(40) 2=SELECT(32) 3=MENU(56).
// English has 4 anims (pokeemerald pokedex.c:623-629); the French fifth label is gone.
const sInterfaceTextSpriteTemplate: SpriteTemplate = {
  tileTag: TAG_DEX_INTERFACE, paletteTag: TAG_DEX_INTERFACE,
  oam: { shape: 1, size: 2, priority: 0, objMode: 0, affineMode: 0 },
  anims: [
    [ANIMCMD_FRAME(48, 30), ANIMCMD_END],  // 0 sSpriteAnim_StartButton
    [ANIMCMD_FRAME(40, 30), ANIMCMD_END],  // 1 sSpriteAnim_SearchText
    [ANIMCMD_FRAME(32, 30), ANIMCMD_END],  // 2 sSpriteAnim_SelectButton
    [ANIMCMD_FRAME(56, 30), ANIMCMD_END],  // 3 sSpriteAnim_MenuText
  ],
  affineAnims: null, callback: SpriteCB_DexListInterfaceText,
};

// 1:1 decomp `SpriteCB_RotatingPokeBall` (pokedex.c) : turns the affine matrix (data[0]=30/31)
// via gSineTable[pokeBallRotation+data[1]] + x2/y2 orbit (radius 40). data[1]=0/128 (2 balls 180°).
function SpriteCB_RotatingPokeBall(sprite: DecompSprite): void {
  if (!sPokedexView) return;
  if (sPokedexView.currentPage !== PAGE_MAIN && sPokedexView.currentPage !== PAGE_SEARCH_RESULTS) {
    DestroySprite(sprite.spriteId);
    return;
  }
  let val = (sPokedexView.pokeBallRotation + sprite.data[1]) & 0xff;
  let r3 = gSineTable[val];
  let r0 = gSineTable[val + 64];
  SetOamMatrix(sprite.data[0], r0, r3, -r3, r0);
  val = (sPokedexView.pokeBallRotation + sprite.data[1] + 64) & 0xff;
  r3 = gSineTable[val];
  r0 = gSineTable[val + 64];
  sprite.x2 = Math.trunc((r0 * 40) / 256);
  sprite.y2 = Math.trunc((r3 * 40) / 256);
}

// 1:1 decomp `SpriteCB_SeenOwnInfo` (pokedex.c) : destroys the sprite if we leave PAGE_MAIN.
function SpriteCB_SeenOwnInfo(sprite: DecompSprite): void {
  if (sPokedexView && sPokedexView.currentPage !== PAGE_MAIN) DestroySprite(sprite.spriteId);
}

// 1:1 decomp `SpriteCB_Scrollbar` (pokedex.c:3091) : the cursor follows the position in the list.
function SpriteCB_Scrollbar(sprite: DecompSprite): void {
  if (!sPokedexView) return;
  if (sPokedexView.currentPage !== PAGE_MAIN && sPokedexView.currentPage !== PAGE_SEARCH_RESULTS) {
    DestroySprite(sprite.spriteId);
  } else {
    // List with 1 entry (search with a single result): the C divides by zero —
    // __divsi3(0,0) agbcc returns 0 → cursor at the top. In JS 0/0 = NaN (cursor
    // rendered anywhere, "OOB" verdict A/B) → explicit guard = same ROM result.
    const denom = sPokedexView.pokemonListCount - 1;
    sprite.y2 = denom > 0 ? Math.trunc((sPokedexView.selectedPokemon * 120) / denom) : 0;
  }
}

// 1:1 decomp `SpriteCB_ScrollArrow` (pokedex.c:3099) : up/down arrow that pulses (gSineTable),
// hidden at the list ends or when the START menu is open. sIsDownArrow = data[1].
function SpriteCB_ScrollArrow(sprite: DecompSprite): void {
  if (!sPokedexView) return;
  if (sPokedexView.currentPage !== PAGE_MAIN && sPokedexView.currentPage !== PAGE_SEARCH_RESULTS) {
    DestroySprite(sprite.spriteId);
    return;
  }
  let r0: number;
  if (sprite.data[1] /* sIsDownArrow */) {
    sprite.invisible = sPokedexView.selectedPokemon === sPokedexView.pokemonListCount - 1;
    r0 = sprite.data[2] & 0xff;
  } else {
    sprite.invisible = sPokedexView.selectedPokemon === 0;
    r0 = (sprite.data[2] - 128) & 0xff;
  }
  sprite.y2 = Math.trunc(gSineTable[r0] / 64);
  sprite.data[2] = (sprite.data[2] + 8) & 0xffff;
  if (sPokedexView.menuIsOpen === false && sPokedexView.menuY === 0 && sprite.invisible === false)
    sprite.invisible = false;
  else
    sprite.invisible = true;
}

// 1:1 decomp `SpriteCB_DexListInterfaceText` (pokedex.c:3134) : destroys the label outside PAGE_MAIN/RESULTS.
function SpriteCB_DexListInterfaceText(sprite: DecompSprite): void {
  if (!sPokedexView) return;
  if (sPokedexView.currentPage !== PAGE_MAIN && sPokedexView.currentPage !== PAGE_SEARCH_RESULTS)
    DestroySprite(sprite.spriteId);
}

// 1:1 decomp `SpriteCB_DexListStartMenuCursor` (pokedex.c:3165) : visible + oscillating
// when the START menu is deployed (menuY = 80 main / 96 results), follows menuCursorPos.
function SpriteCB_DexListStartMenuCursor(sprite: DecompSprite): void {
  if (!sPokedexView) return;
  if (sPokedexView.currentPage !== PAGE_MAIN && sPokedexView.currentPage !== PAGE_SEARCH_RESULTS) {
    DestroySprite(sprite.spriteId);
    return;
  }
  const r1 = sPokedexView.currentPage === PAGE_MAIN ? 80 : 96;
  if (sPokedexView.menuIsOpen && sPokedexView.menuY === r1) {
    sprite.invisible = false;
    sprite.y2 = sPokedexView.menuCursorPos * 16;
    sprite.x2 = Math.trunc(gSineTable[sprite.data[2] & 0xff] / 64);
    sprite.data[2] = (sprite.data[2] + 8) & 0xffff;
  } else {
    sprite.invisible = true;
  }
}

// 1:1 decomp `CreateInterfaceSprites` (pokedex.c:2790) — MILESTONE 1c : affine Pokéball + counters
// SEEN/OWNED (Hoenn). [Scroll arrows / scrollbar / START-MENU-SELECT-SEARCH labels / National
// = following sub-steps ; mon sprite = CreateMonSpritesAtPos milestone 1c-mon.]
function CreateInterfaceSprites(page: number): void {
  if (!sPokedexView) return;
  const rt = getRuntime();
  if (!rt) return;

  // sprite access helpers (gSprites[id] is | undefined).
  const anim = (id: number, n: number) => rt.StartSpriteAnim(id, n);
  const hide = (id: number) => { const s = rt.gSprites[id]; if (s) s.invisible = true; };

  let id = 0;

  // ─── Up/down scroll arrows (1:1 pokedex.c:2796-2800) ───
  id = CreateSprite(sScrollArrowSpriteTemplate, 184, 4, 0);
  { const s = rt.gSprites[id]; if (s) s.data[1] = 0; }                       // sIsDownArrow = FALSE
  id = CreateSprite(sScrollArrowSpriteTemplate, 184, DISPLAY_HEIGHT - 4, 0);
  { const s = rt.gSprites[id]; if (s) s.data[1] = 1; }                       // sIsDownArrow = TRUE
  // decomp : gSprites[id].vFlip = TRUE (pokedex.c:2800). The port's substrate does not combine the
  // manual vFlip with the anim → we flip via anim 1 (see sScrollArrowSpriteTemplate).
  anim(id, 1);

  // ─── Scroll cursor / scrollbar (1:1 pokedex.c:2802) ───
  CreateSprite(sScrollBarSpriteTemplate, 230, 20, 0);

  // ─── Interface labels START/MENU/SELECT/SEARCH (1:1 pokedex.c:2804-2818) ───
  CreateSprite(sInterfaceTextSpriteTemplate, 16, 120, 0);                    // START (anim 0)
  anim(CreateSprite(sInterfaceTextSpriteTemplate, 48, 120, 0), 3);          // MENU
  id = CreateSprite(sInterfaceTextSpriteTemplate, 16, DISPLAY_HEIGHT - 16, 0); // SELECT
  anim(id, 2);
  { const s = rt.gSprites[id]; if (s) s.data[2] = 0x80; }
  anim(CreateSprite(sInterfaceTextSpriteTemplate, 48, DISPLAY_HEIGHT - 16, 0), 1); // RECHERCHE

  // 1:1 decomp pokedex.c:2820-2830 : 2 affine OBJ-window masks (rotating Pokéball). Created for
  // PAGE_MAIN AND PAGE_SEARCH_RESULTS (not gated). matrixNum 30/31 (fixed slots), data[1]=0/128
  // (2 holes orbiting at 180°). SpriteCB_RotatingPokeBall turns via pokeBallRotation (animated on scroll).
  id = CreateSprite(sRotatingPokeBallSpriteTemplate, 0, DISPLAY_HEIGHT / 2, 2);
  { const s = rt.gSprites[id]; if (s) { s.affineMode = 1; s.matrixNum = 30; s.data[0] = 30; s.data[1] = 0; } }
  id = CreateSprite(sRotatingPokeBallSpriteTemplate, 0, DISPLAY_HEIGHT / 2, 2);
  { const s = rt.gSprites[id]; if (s) { s.affineMode = 1; s.matrixNum = 31; s.data[0] = 31; s.data[1] = 128; } }

  // 1:1 helper: 3 digits (hundreds/tens/units) with masking of the leading zeros.
  const drawCount = (template: SpriteTemplate, value: number, x0: number, y: number, dx: number): void => {
    let drawNextDigit = false;
    let sid = CreateSprite(template, x0, y, 1);
    let digitNum = Math.floor(value / 100);
    anim(sid, digitNum);
    if (digitNum !== 0) drawNextDigit = true; else hide(sid);
    sid = CreateSprite(template, x0 + dx, y, 1);
    digitNum = Math.floor((value % 100) / 10);
    if (digitNum !== 0 || drawNextDigit) anim(sid, digitNum); else hide(sid);
    sid = CreateSprite(template, x0 + dx * 2, y, 1);
    anim(sid, (value % 100) % 10);
  };

  if (page === PAGE_MAIN) {
    if (!IsNationalPokedexEnabled()) {
      // SEEN / OWN labels + Hoenn counters (1:1 pokedex.c:2836-2888).
      CreateSprite(sSeenOwnTextSpriteTemplate, 32, 40, 1);
      anim(CreateSprite(sSeenOwnTextSpriteTemplate, 32, 72, 1), 1);
      drawCount(sHoennDexSeenOwnNumberSpriteTemplate, sPokedexView.seenCount, 24, 48, 8);
      drawCount(sHoennDexSeenOwnNumberSpriteTemplate, sPokedexView.ownCount, 24, 80, 8);
    } else {
      // National (1:1 pokedex.c:2891-3008) : labels VUS/PRIS + HOENN/NATIONAL ×2 +
      // 4 counters (seen Hoenn/National, owned Hoenn/National).
      CreateSprite(sSeenOwnTextSpriteTemplate, 32, 40, 1);
      anim(CreateSprite(sSeenOwnTextSpriteTemplate, 32, 76, 1), 1);
      CreateSprite(sHoennNationalTextSpriteTemplate, 17, 45, 1);
      anim(CreateSprite(sHoennNationalTextSpriteTemplate, 17, 55, 1), 1);
      CreateSprite(sHoennNationalTextSpriteTemplate, 17, 81, 1);
      anim(CreateSprite(sHoennNationalTextSpriteTemplate, 17, 91, 1), 1);
      drawCount(sNationalDexSeenOwnNumberSpriteTemplate, GetHoennPokedexCount(FLAG_GET_SEEN), 40, 45, 8);
      drawCount(sNationalDexSeenOwnNumberSpriteTemplate, sPokedexView.seenCount, 40, 55, 8);
      drawCount(sNationalDexSeenOwnNumberSpriteTemplate, GetHoennPokedexCount(FLAG_GET_CAUGHT), 40, 81, 8);
      drawCount(sNationalDexSeenOwnNumberSpriteTemplate, sPokedexView.ownCount, 40, 91, 8);
    }
    id = CreateSprite(sDexListStartMenuCursorSpriteTemplate, 136, 96, 1);
    hide(id);
  } else {
    // PAGE_SEARCH_RESULTS (1:1 pokedex.c:3012-3016).
    id = CreateSprite(sDexListStartMenuCursorSpriteTemplate, 136, 80, 1);
    hide(id);
  }
}

// ════════════════════════════════════════════════════════════════════════════
// CB2_OpenPokedex (pokedex.c:1604) — multi-state init
// ════════════════════════════════════════════════════════════════════════════
export function CB2_OpenPokedex(): void {
  const rt = getRuntime();
  if (!rt) return;
  switch (rt.gMain.state) {
    case 0:
    default:
      rt.SetVBlankCallback(null);
      // ResetOtherVideoRegisters(0) + clear VRAM/OAM/PLTT (= ResetVramOamAndBgCntRegs).
      ResetVramOamAndBgCntRegs();
      rt.gMain.state = 1;
      break;
    case 1:
      ScanlineEffect_Stop();
      ResetTasks();
      ResetSpriteData();
      ResetPaletteFade();
      FreeAllSpritePalettes();
      setReservedSpritePaletteCount(8);
      rt.gMain.state++;
      break;
    case 2: {
      const v: PokedexView = {} as PokedexView;
      ResetPokedexView(v);
      sPokedexView = v;
      _dexInitSpritesDone = false;    // re-create + reload the mon pics on each opening
      rt.CreateTask(Task_OpenPokedexMainPage, 0);
      // 1:1 pokedex.c:1631-1648 : dexMode/order from gSaveBlock2Ptr->pokedex.
      v.dexMode = _savePokedex().mode;
      if (!IsNationalPokedexEnabled()) v.dexMode = DEX_MODE_HOENN;
      v.dexOrder = _savePokedex().order;
      v.selectedPokemon = sLastSelectedPokemon;
      v.pokeBallRotation = sPokeBallRotation;
      v.selectedScreen = AREA_SCREEN;
      if (!IsNationalPokedexEnabled()) {
        v.seenCount = GetHoennPokedexCount(FLAG_GET_SEEN);
        v.ownCount = GetHoennPokedexCount(FLAG_GET_CAUGHT);
      } else {
        v.seenCount = GetNationalPokedexCount(FLAG_GET_SEEN);
        v.ownCount = GetNationalPokedexCount(FLAG_GET_CAUGHT);
      }
      v.initialVOffset = 8;
      rt.gMain.state++;
      break;
    }
    case 3:
      rt.SetVBlankCallback(VBlankCB_Pokedex);
      rt.SetMainCallback2(MainCB2_PokedexRun);
      if (sPokedexView) CreatePokedexList(sPokedexView.dexMode, sPokedexView.dexOrder);
      break;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// CB2_Pokedex (pokedex.c:1661) = RunTasks/AnimateSprites/BuildOamBuffer/
// UpdatePaletteFade → empty body "runtime auto-tick" (bag/summary model).
// ════════════════════════════════════════════════════════════════════════════
export function MainCB2_PokedexRun(): void { /* runtime auto-tick */ }
export function VBlankCB_Pokedex(): void { /* automatic transfers */ }

// ─── Task_OpenPokedexMainPage (pokedex.c:1669) ───────────────────────────────
function Task_OpenPokedexMainPage(task: DecompTask): void {
  if (!sPokedexView) return;
  sPokedexView.isSearchResults = false;
  if (LoadPokedexListPage(PAGE_MAIN))
    task.func = Task_HandlePokedexInput;
}

// ─── Task_HandlePokedexInput (pokedex.c:1678) — MILESTONE 1a : B closes ───────────
// (A/START/SELECT/scroll = jalons 1b-1d.)
function Task_HandlePokedexInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, sPokedexView.menuY);   // 1:1 decomp pokedex.c:1680 (BG0, start-menu slide)
  if (sPokedexView.menuY) {
    sPokedexView.menuY -= 8;
    return;
  }
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002, SELECT_BUTTON = 0x0004, START_BUTTON = 0x0008;
  if ((rt.gMain.newKeys & A_BUTTON) && sPokedexView.pokedexList[sPokedexView.selectedPokemon].seen) {
    // 1:1 decomp pokedex.c:1688-1696.
    UpdateSelectedMonSpriteId();
    const monSprite = rt.gSprites[sPokedexView.selectedMonSpriteId];
    // the mon's oam.paletteNum = its OBJ slot = data[1] (monId) in the port (see CreatePokedexMonSprite).
    const palSlot = monSprite ? monSprite.data[1] : 0;
    BeginNormalPaletteFade((~(1 << (palSlot + 16))) >>> 0, 0, 0, 0x10, RGB_BLACK);
    if (monSprite) monSprite.callback = SpriteCB_MoveMonForInfoScreen as unknown as typeof monSprite.callback;
    task.func = Task_OpenInfoScreenAfterMonMovement;
    PlaySE(SE_PIN);
    FreeWindowAndBgBuffers();
  } else if (rt.gMain.newKeys & START_BUTTON) {
    // 1:1 pokedex.c:1697-1704 : opens the list's START menu (slide BG0).
    sPokedexView.menuY = 0;
    sPokedexView.menuIsOpen = true;
    sPokedexView.menuCursorPos = 0;
    task.func = Task_HandlePokedexStartMenuInput;
    PlaySE(SE_SELECT);
  } else if (rt.gMain.newKeys & SELECT_BUTTON) {
    // 1:1 pokedex.c:1705-1717 : SELECT → menu RECHERCHE.
    PlaySE(SE_SELECT);
    BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
    task.data[0] = LoadSearchMenu();
    sPokedexView.screenSwitchState = 0;
    sPokedexView.pokeBallRotationBackup = sPokedexView.pokeBallRotation;
    sPokedexView.selectedPokemonBackup = sPokedexView.selectedPokemon;
    sPokedexView.dexModeBackup = sPokedexView.dexMode;
    sPokedexView.dexOrderBackup = sPokedexView.dexOrder;
    task.func = Task_WaitForExitSearch;
    PlaySE(SE_PC_LOGIN);
    FreeWindowAndBgBuffers();
  } else if (rt.gMain.newKeys & B_BUTTON) {
    BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
    task.func = Task_ClosePokedex;
    PlaySE(SE_PC_OFF);
  } else {
    // 1:1 decomp D-pad branch (pokedex.c:1727-1730) : list scroll.
    sPokedexView.selectedPokemon = TryDoPokedexScroll(sPokedexView.selectedPokemon, 0xe);
    if (sPokedexView.scrollTimer) task.func = Task_WaitForScroll;
  }
}

// 1:1 decomp `Task_HandlePokedexStartMenuInput` (pokedex.c:1741) : START menu of the
// list (BACK TO LIST / TOP / END / CLOSE), BG0 slides up to menuY=80.
function Task_HandlePokedexStartMenuInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, sPokedexView.menuY);
  if (sPokedexView.menuY !== 80) {
    sPokedexView.menuY += 8;
    return;
  }
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002, START_BUTTON = 0x0008;
  if (rt.gMain.newKeys & A_BUTTON) {
    switch (sPokedexView.menuCursorPos) {
      case 0: // BACK TO LIST
      default:
        rt.gMain.newKeys |= START_BUTTON;   // 1:1 : forces the menu closed
        break;
      case 1: // TOP OF LIST
        sPokedexView.selectedPokemon = 0;
        sPokedexView.pokeBallRotation = 64; // POKEBALL_ROTATION_TOP
        ClearMonSprites();
        CreateMonSpritesAtPos(sPokedexView.selectedPokemon, 0xe);
        rt.gMain.newKeys |= START_BUTTON;
        break;
      case 2: // END OF LIST
        sPokedexView.selectedPokemon = sPokedexView.pokemonListCount - 1;
        sPokedexView.pokeBallRotation = sPokedexView.pokemonListCount * 16 + 48; // POKEBALL_ROTATION_BOTTOM (64-16)
        ClearMonSprites();
        CreateMonSpritesAtPos(sPokedexView.selectedPokemon, 0xe);
        rt.gMain.newKeys |= START_BUTTON;
        break;
      case 3: // CLOSE POKéDEX
        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
        task.func = Task_ClosePokedex;
        PlaySE(SE_PC_OFF);
        break;
    }
  }
  if (rt.gMain.newKeys & (START_BUTTON | B_BUTTON)) {
    sPokedexView.menuIsOpen = false;
    task.func = Task_HandlePokedexInput;
    PlaySE(SE_SELECT);
  } else if ((rt.gMain.newAndRepeatedKeys & DPAD_UP) && sPokedexView.menuCursorPos !== 0) {
    sPokedexView.menuCursorPos--;
    PlaySE(SE_SELECT);
  } else if ((rt.gMain.newAndRepeatedKeys & DPAD_DOWN) && sPokedexView.menuCursorPos < 3) {
    sPokedexView.menuCursorPos++;
    PlaySE(SE_SELECT);
  }
}

// 1:1 gSaveBlock2Ptr->pokedex.{mode,order} — field created on the fly in our save
// (the C has it hard-coded in SaveBlock2 ; the port's JSON save tolerates the addition).
function _savePokedex(): { mode: number; order: number } {
  const s2 = gSaveBlock2Ptr as unknown as { pokedex?: { mode: number; order: number } };
  s2.pokedex ??= { mode: DEX_MODE_HOENN, order: ORDER_NUMERICAL };
  return s2.pokedex;
}

// ─── Task_ClosePokedex (pokedex.c) ───────────────────────────────────────────
function Task_ClosePokedex(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (rt.gPaletteFade.active) return;
  // 1:1 pokedex.c:1861-1864 : persists mode/order in the save.
  if (sPokedexView) {
    const sp = _savePokedex();
    sp.mode = IsNationalPokedexEnabled() ? sPokedexView.dexMode : DEX_MODE_HOENN;
    sp.order = sPokedexView.dexOrder;
  }
  sLastSelectedPokemon = sPokedexView ? sPokedexView.selectedPokemon : 0;
  sPokeBallRotation = sPokedexView ? sPokedexView.pokeBallRotation : 0;
  FreeWindowAndBgBuffers();
  rt.SetMainCallback2(rt.gMain.savedCallback ?? CB2_ReturnToFieldWithOpenMenu_Manual);
  rt.DestroyTask(task.taskId);
  sPokedexView = null;
  _isOpen = false;
}

// ════════════════════════════════════════════════════════════════════════════
// INFO SCREEN (MILESTONE 2a) — opening : mon transition → frame + bar + cry.
// (PrintMonInfo text + footprint = MILESTONE 2b ; sub-screens AREA/CRY/SIZE = MILESTONE 3.)
// ════════════════════════════════════════════════════════════════════════════
let sPokedexListItem: PokedexListItem | null = null;

// 1:1 decomp `SpriteCB_MoveMonForInfoScreen` (pokedex.c:3030) : cuts the affine, slides the
// mon 1px/frame toward MON_PAGE, then hands over to EndMove.
function SpriteCB_MoveMonForInfoScreen(sprite: DecompSprite, rt: NonNullable<ReturnType<typeof getRuntime>>): void {
  rt.gba.oam[sprite.oamIndex].priority = 0;   // 1:1 oam.priority = 0
  sprite.affineMode = 0;                        // ST_OAM_AFFINE_OFF
  sprite.x2 = 0;
  sprite.y2 = 0;
  if (sprite.x !== MON_PAGE_X || sprite.y !== MON_PAGE_Y) {
    if (sprite.x > MON_PAGE_X) sprite.x--;
    if (sprite.x < MON_PAGE_X) sprite.x++;
    if (sprite.y > MON_PAGE_Y) sprite.y--;
    if (sprite.y < MON_PAGE_Y) sprite.y++;
  } else {
    sprite.callback = SpriteCB_EndMoveMonForInfoScreen as unknown as typeof sprite.callback;
  }
}

// 1:1 decomp `SpriteCB_EndMoveMonForInfoScreen` (pokedex.c:3019) : nothing to do (mon arrived).
function SpriteCB_EndMoveMonForInfoScreen(_sprite: DecompSprite): void { /* mon in place */ }

// 1:1 decomp `Task_OpenInfoScreenAfterMonMovement` (pokedex.c:1803) : waits for the mon to arrive
// at MON_PAGE, then loads the info screen. (currentPageBackup = search restore = milestone 4.)
function Task_OpenInfoScreenAfterMonMovement(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  const s = rt.gSprites[sPokedexView.selectedMonSpriteId];
  if (s && s.x === MON_PAGE_X && s.y === MON_PAGE_Y) {
    task.data[0] = LoadInfoScreen(sPokedexView.pokedexList[sPokedexView.selectedPokemon], sPokedexView.selectedMonSpriteId);
    task.func = Task_WaitForExitInfoScreen;
  }
}

// 1:1 decomp `IsInfoScreenScrolling` (pokedex.c:3230) : the info screen is "at rest" if
// !tScrolling AND its handler is the input (otherwise a transition/scroll is in progress).
function IsInfoScreenScrolling(taskId: number): boolean {
  const rt = getRuntime();
  if (!rt) return true;
  const t = rt.gTasks[taskId];
  if (!t.data[0] /* tScrolling */ && t.func === Task_HandleInfoScreenInput) return false;
  return true;
}

// 1:1 decomp `StartInfoScreenScroll` (pokedex.c:3238) : arms the reload of the info screen
// on the new mon (the fade + Task_LoadInfoScreenWaitForFade follow on the info-screen side).
function StartInfoScreenScroll(item: PokedexListItem, taskId: number): number {
  const rt = getRuntime();
  if (!rt) return taskId;
  sPokedexListItem = item;
  _loadFootprint(item.dexNum);   // footprint preload of the new mon (gate case 1)
  const t = rt.gTasks[taskId];
  t.data[0] = 1;   // tScrolling = TRUE
  t.data[1] = 0;   // tMonSpriteDone = FALSE (re-create the sprite in case 5)
  t.data[2] = 0;   // tBgLoaded = FALSE
  t.data[3] = 0;   // tSkipCry = FALSE (the new mon's cry plays)
  return taskId;
}

// 1:1 decomp `TryDoInfoScreenScroll` (pokedex.c:2683) : D-pad up/down on the info screen =
// previous/next SEEN mon (skips the unseen ones) ; turns the Pokéball (∓16).
function TryDoInfoScreenScroll(): boolean {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return false;
  let selectedPokemon = sPokedexView.selectedPokemon;
  if ((rt.gMain.newKeys & DPAD_UP) && selectedPokemon) {
    let nextPokemon = selectedPokemon;
    while (nextPokemon !== 0) {
      nextPokemon = GetNextPosition(1, nextPokemon, 0, sPokedexView.pokemonListCount - 1);
      if (sPokedexView.pokedexList[nextPokemon].seen) {
        selectedPokemon = nextPokemon;
        break;
      }
    }
    if (sPokedexView.selectedPokemon === selectedPokemon) {
      return false;
    } else {
      sPokedexView.selectedPokemon = selectedPokemon;
      sPokedexView.pokeBallRotation -= 16;
      return true;
    }
  } else if ((rt.gMain.newKeys & DPAD_DOWN) && selectedPokemon < sPokedexView.pokemonListCount - 1) {
    let nextPokemon = selectedPokemon;
    while (nextPokemon < sPokedexView.pokemonListCount - 1) {
      nextPokemon = GetNextPosition(0, nextPokemon, 0, sPokedexView.pokemonListCount - 1);
      if (sPokedexView.pokedexList[nextPokemon].seen) {
        selectedPokemon = nextPokemon;
        break;
      }
    }
    if (sPokedexView.selectedPokemon === selectedPokemon) {
      return false;
    } else {
      sPokedexView.selectedPokemon = selectedPokemon;
      sPokedexView.pokeBallRotation += 16;
      return true;
    }
  }
  return false;
}

// 1:1 decomp `Task_WaitForExitInfoScreen` (pokedex.c:1813) : watches the info screen ; D-pad
// up/down at rest → StartInfoScreenScroll (info screen of the next/previous mon) ; at its end
// → back to the list.
function Task_WaitForExitInfoScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (rt.gTasks[task.data[0]].isActive) {
    if (sPokedexView.currentPage === PAGE_INFO && !IsInfoScreenScrolling(task.data[0]) && TryDoInfoScreenScroll())
      StartInfoScreenScroll(sPokedexView.pokedexList[sPokedexView.selectedPokemon], task.data[0]);
  } else {
    sLastSelectedPokemon = sPokedexView.selectedPokemon;
    sPokeBallRotation = sPokedexView.pokeBallRotation;
    _dexInitSpritesDone = false;   // re-create list + mon pics on return (port's async gate)
    task.func = Task_OpenPokedexMainPage;
  }
}

// 1:1 decomp `LoadInfoScreen` (pokedex.c:3206) : creates Task_LoadInfoScreen + BG/window init.
function LoadInfoScreen(item: PokedexListItem, monSpriteId: number): number {
  const rt = getRuntime();
  if (!rt) return 0;
  sPokedexListItem = item;
  _loadFootprint(item.dexNum);   // async preload of the footprint PNG (gate case 1)
  const taskId = rt.CreateTask(Task_LoadInfoScreen, 0);
  const t = rt.gTasks[taskId];
  t.data[0] = 0;            // tScrolling = FALSE
  t.data[1] = 1;            // tMonSpriteDone = TRUE (the sprite comes from the list)
  t.data[2] = 0;            // tBgLoaded = FALSE
  t.data[3] = 0;            // tSkipCry = FALSE
  t.data[4] = monSpriteId;  // tMonSpriteId
  t.data[5] = 0xffff;       // tTrainerSpriteId = SPRITE_NONE
  ResetBgsAndClearDma3BusyFlags(0);
  InitBgsFromTemplates(0, sInfoScreen_BgTemplate, sInfoScreen_BgTemplate.length);
  // 1:1 decomp : SetBgTilemapBuffer(n, AllocZeroed(BG_SCREEN_SIZE)) ×4 — the info screen starts
  // on ZERO tilemaps. Our tilemap buffers are intrinsic to the runtime (shared
  // between screens) → exact equivalent: zero them (otherwise the leftovers of the LIST — panel
  // yellow list_underlay under the select bar 32×3 — show through : seam at x=128 seen in 2b).
  for (const n of [0, 1, 2, 3] as const) rt.gba.bg(n).tilemap.fill(0);
  InitWindows(sInfoScreen_WindowTemplates);
  DeactivateAllTextPrinters();
  // gMain.state is 0 here (LoadPokedexListPage case 6 reset it to 0 ; nothing has touched it
  // since) — Task_LoadInfoScreen therefore indeed starts on case 0 (1:1 decomp invariant).
  return taskId;
}

// ─── MILESTONE 2b : info-screen texts + footprint ───────────────────────────────

// 1:1 decomp `PrintInfoScreenText` (pokedex.c:3189) : colors [TRANSPARENT,
// DYNAMIC_6, LIGHT_GRAY], FONT_NORMAL, TEXT_SKIP_DRAW, window WIN_INFO (0).
function PrintInfoScreenText(str: string | Uint8Array, left: number, top: number): void {
  const color: [number, number, number] = [TEXT_COLOR_TRANSPARENT, TEXT_DYNAMIC_COLOR_6, TEXT_COLOR_LIGHT_GRAY];
  AddTextPrinterParameterized4(0, FONT_NORMAL, left, top, 0, 0, color, TEXT_SKIP_DRAW, str);
}

// 1:1 decomp `PrintInfoSubMenuText` (pokedex.c:4423) — same colors, windowId param.
function PrintInfoSubMenuText(windowId: number, str: string | Uint8Array, left: number, top: number): void {
  const color: [number, number, number] = [TEXT_COLOR_TRANSPARENT, TEXT_DYNAMIC_COLOR_6, TEXT_COLOR_LIGHT_GRAY];
  AddTextPrinterParameterized4(windowId, FONT_NORMAL, left, top, 0, 0, color, TEXT_SKIP_DRAW, str);
}

// 1:1 pokeemerald `PrintDecimalNum` (pokeemerald/src/pokedex.c:4544; UNUSED in English, nothing calls it): "12.3"
// with leading zeros replaced by CHAR_SPACER, composed in charmap BYTES.
function PrintDecimalNum(windowId: number, num: number, left: number, top: number): void {
  const str = new Uint8Array(6);
  let outputted = false;
  let result = Math.trunc(num / 1000);
  if (result === 0) {
    str[0] = CHAR_SPACER;
    outputted = false;
  } else {
    str[0] = CHAR_0 + result;
    outputted = true;
  }
  result = Math.trunc((num % 1000) / 100);
  if (result === 0 && !outputted) {
    str[1] = CHAR_SPACER;
    outputted = false;
  } else {
    str[1] = CHAR_0 + result;
    outputted = true;
  }
  str[2] = CHAR_0 + Math.trunc(((num % 1000) % 100) / 10);
  str[3] = CHAR_PERIOD;             // CHAR_DEC_SEPARATOR (pokeemerald config.h:41, English; pokedex.c:4575)
  str[4] = CHAR_0 + ((num % 1000) % 100) % 10;
  str[5] = EOS;
  PrintInfoSubMenuText(windowId, str, left, top);
}

// 1:1 pokeemerald `PrintMonHeight` (pokedex.c:4154): feet and inches, e.g. 2'04".
function PrintMonHeight(height: number, left: number, top: number): void {
  const buffer = new Uint8Array(16);
  let i = 0;

  let inches = Math.trunc((height * 10000) / 254);
  if (inches % 10 >= 5)
    inches += 10;
  const feet = Math.trunc(inches / 120);
  inches = Math.trunc((inches - (feet * 120)) / 10);

  buffer[i++] = EXT_CTRL_CODE_BEGIN;
  buffer[i++] = EXT_CTRL_CODE_CLEAR_TO;
  if (Math.trunc(feet / 10) === 0) {
    buffer[i++] = 18;
    buffer[i++] = feet + CHAR_0;
  } else {
    buffer[i++] = 12;
    buffer[i++] = Math.trunc(feet / 10) + CHAR_0;
    buffer[i++] = (feet % 10) + CHAR_0;
  }
  buffer[i++] = CHAR_SGL_QUOTE_RIGHT;
  buffer[i++] = Math.trunc(inches / 10) + CHAR_0;
  buffer[i++] = (inches % 10) + CHAR_0;
  buffer[i++] = CHAR_DBL_QUOTE_RIGHT;
  buffer[i++] = EOS;
  PrintInfoScreenText(buffer, left, top);
}

// 1:1 pokeemerald `PrintMonWeight` (pokedex.c:4187): pounds with one decimal, e.g. 11.0 lbs.
function PrintMonWeight(weight: number, left: number, top: number): void {
  const buffer = new Uint8Array(16);
  let output: boolean;
  let i: number;
  let lbs = Math.trunc((weight * 100000) / 4536);

  if (lbs % 10 >= 5)
    lbs += 10;
  i = 0;
  output = false;

  if ((buffer[i] = Math.trunc(lbs / 100000) + CHAR_0) === CHAR_0 && !output) {
    buffer[i++] = CHAR_SPACER;
  } else {
    output = true;
    i++;
  }

  lbs %= 100000;
  if ((buffer[i] = Math.trunc(lbs / 10000) + CHAR_0) === CHAR_0 && !output) {
    buffer[i++] = CHAR_SPACER;
  } else {
    output = true;
    i++;
  }

  lbs %= 10000;
  if ((buffer[i] = Math.trunc(lbs / 1000) + CHAR_0) === CHAR_0 && !output) {
    buffer[i++] = CHAR_SPACER;
  } else {
    output = true;
    i++;
  }

  lbs %= 1000;
  buffer[i++] = Math.trunc(lbs / 100) + CHAR_0;
  lbs %= 100;
  buffer[i++] = CHAR_PERIOD;
  buffer[i++] = Math.trunc(lbs / 10) + CHAR_0;
  buffer[i++] = CHAR_SPACE;
  buffer[i++] = CHAR_l;
  buffer[i++] = CHAR_b;
  buffer[i++] = CHAR_s;
  buffer[i++] = CHAR_PERIOD;
  buffer[i++] = EOS;
  PrintInfoScreenText(buffer, left, top);
}

// Description: decomp `gPokedexEntries[num].description` → pointer to
// g<Species>PokedexText (data/pokemon/pokedex_text.h) — in our copy strings.json has
// all 388 g*PokedexText ; species → global name resolution (SPECIES_MR_MIME →
// gMrMimePokedexText : CamelCase of the segments).
function _pokedexDescription(num: number): string {
  const species = NationalPokedexNumToSpecies(num);
  const enumName = reverseDecompConstant(species, 'SPECIES_')?.replace(/^SPECIES_/, '');
  if (!enumName) return '';
  const camel = enumName.split('_').map((s) => s.charAt(0) + s.slice(1).toLowerCase()).join('');
  return getString(`g${camel}PokedexText`);
}

// 1:1 decomp `PrintMonInfo(u32 num, u32 value, u32 owned, u32 newEntry)` (pokedex.c:4119).
// value = bool national-dex-enabled (0 → n° Hoenn). English: imperial height/weight, category
// suffixed with POKéMON (CopyMonCategoryText).
function PrintMonInfo(num: number, value: number, owned: number, newEntry: number): void {
  if (newEntry)
    PrintInfoScreenText(getString('gText_PokedexRegistration'),
      GetStringCenterAlignXOffset(FONT_NORMAL, getString('gText_PokedexRegistration'), 240 /* DISPLAY_WIDTH */), 0);
  if (value === 0)
    value = NationalToHoennOrder(num);
  else
    value = num;
  // StringCopy(str, gText_NumberClear01="{NO}{CLEAR 1}") + ConvertIntToDecimalStringN(LEADING_ZEROS, 3)
  const str = getString('gText_NumberClear01') + String(value % 1000).padStart(3, '0');
  PrintInfoScreenText(str, 0x60, 0x19);
  const natNum = NationalPokedexNumToSpecies(num);
  const name: string = natNum ? (gSpeciesNames[natNum] ?? '----------') : '----------';  // sText_TenDashes2
  PrintInfoScreenText(name, 0x84, 0x19);
  let category: string | Uint8Array;
  if (owned) {
    const str2 = new Uint8Array(32);
    CopyMonCategoryText(num, str2);
    category = str2;
  } else {
    category = getString('gText_5MarksPokemon');
  }
  PrintInfoScreenText(category, 0x64, 0x29);
  PrintInfoScreenText(getString('gText_HTHeight'), 0x60, 0x39);
  PrintInfoScreenText(getString('gText_WTWeight'), 0x60, 0x49);
  if (owned) {
    PrintMonHeight(gPokedexEntries[num].height, 0x81, 0x39);
    PrintMonWeight(gPokedexEntries[num].weight, 0x81, 0x49);
  } else {
    PrintInfoScreenText(getString('gText_UnkHeight'), 0x81, 0x39);
    PrintInfoScreenText(getString('gText_UnkWeight'), 0x81, 0x49);
  }
  const description = owned ? _pokedexDescription(num) : '';  // sExpandedPlaceholder_PokedexDescription = empty
  PrintInfoScreenText(description, GetStringCenterAlignXOffset(FONT_NORMAL, description, 240), 95);
}

// ─── Empreinte (DrawFootprint, pokedex.c:4531) ───────────────────────────────
// Decomp : gMonFootprintTable[species] = 32 bytes 1BPP (4 tiles 8x8, bit N = pixel N).
// In our copy: public/decomp/em/pokemon/<species>/footprint.png (16×16 indexed 1-bit) →
// raw indices → 1bpp buffer in tile order, preloaded async (gate case 1).
const FOOTPRINT_COLOR_IDX = 2;
const NUM_FOOTPRINT_TILES = 4;
const TILE_SIZE_1BPP = 8;
let _footprint1bpp: Uint8Array | null = null;
let _footprintForDexNum = -1;
let _footprintReady = false;

function _loadFootprint(dexNum: number): void {
  _footprintReady = false;
  _footprint1bpp = null;
  _footprintForDexNum = dexNum;
  const species = NationalPokedexNumToSpecies(dexNum);
  const folder = (reverseDecompConstant(species, 'SPECIES_') ?? 'SPECIES_NONE').replace(/^SPECIES_/, '').toLowerCase();
  void loadIndexedPngRawIndices(`/decomp/em/pokemon/${folder}/footprint.png`)
    .then((png: { indices: Uint8Array; widthPx: number }) => {
      if (_footprintForDexNum !== dexNum) return;   // info screen already changed
      // pixels (16×16, index 0/1) → 32 bytes 1bpp in tile order (bit N = pixel N, LSB=left).
      const out = new Uint8Array(TILE_SIZE_1BPP * NUM_FOOTPRINT_TILES);
      for (let t = 0; t < NUM_FOOTPRINT_TILES; t++) {
        const tx = (t % 2) * 8, ty = Math.trunc(t / 2) * 8;
        for (let row = 0; row < 8; row++) {
          let b = 0;
          for (let px = 0; px < 8; px++) {
            if (png.indices[(ty + row) * 16 + tx + px]) b |= 1 << px;
          }
          out[t * 8 + row] = b;
        }
      }
      _footprint1bpp = out;
      _footprintReady = true;
    })
    .catch(() => { _footprint1bpp = null; _footprintReady = true; /* no footprint (species without asset) */ });
}

// 1:1 decomp `DrawFootprint(u8 windowId, u16 dexNum)` (pokedex.c:4531) : 1BPP → 4BPP
// (FOOTPRINT_COLOR_IDX=2 on window palette 15) → CopyToWindowPixelBuffer.
function DrawFootprint(windowId: number, _dexNum: number): void {
  const footprint4bpp = new Uint8Array(32 * NUM_FOOTPRINT_TILES);
  const footprintGfx = _footprint1bpp;
  if (footprintGfx) {
    let tileIdx = 0;
    for (let i = 0; i < TILE_SIZE_1BPP * NUM_FOOTPRINT_TILES; i++) {
      const footprint1bpp = footprintGfx[i];
      for (let j = 0; j < 4; j++) {
        let tile = 0;
        if (footprint1bpp & (1 << (2 * j))) tile |= FOOTPRINT_COLOR_IDX;
        if (footprint1bpp & (2 << (2 * j))) tile |= FOOTPRINT_COLOR_IDX << 4;
        footprint4bpp[tileIdx] = tile;
        tileIdx++;
      }
    }
  }
  CopyToWindowPixelBuffer(windowId, footprint4bpp, footprint4bpp.length, 0);
}

// 1:1 decomp `Task_LoadInfoScreen` (pokedex.c:3248) — state-machine 0..10. The mon =
// sprite reused from the list ; DrawFootprint gates on the async preload of the PNG.
function Task_LoadInfoScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView || !sPokedexListItem || !_assets) return;
  switch (rt.gMain.state) {
    case 0:
    default:
      if (!rt.gPaletteFade.active) {
        sPokedexView.currentPage = PAGE_INFO;
        rt.SetVBlankCallback(null);    // 1:1 save+null ; we restore VBlankCB_Pokedex in case 6
        let r2 = 0;
        if (task.data[1]) r2 += DISPCNT_OBJ_ON;   // keep the OBJ = the mon's sprite survives
        if (task.data[2]) r2 |= DISPCNT_BG1_ON;
        ResetOtherVideoRegisters(r2);
        rt.gMain.state = 1;
      }
      break;
    case 1:
      if (!_footprintReady) break;   // async gate: footprint PNG (started in LoadInfoScreen)
      // 1:1 DecompressAndLoadBgGfxUsingHeap(3, gPokedexMenu_Gfx) → tiles menu @ charBase 0.
      rt.gba.vram.set(_assets.menuTiles, 0);
      CopyToBgTilemapBuffer(3, _assets.infoScreenTilemap, 0, 0);
      FillWindowPixelBuffer(WIN_INFO, 0);
      PutWindowTilemap(WIN_INFO);
      PutWindowTilemap(WIN_FOOTPRINT);
      DrawFootprint(WIN_FOOTPRINT, sPokedexListItem.dexNum);
      CopyWindowToVram(WIN_FOOTPRINT, 2 /* COPYWIN_GFX */);
      rt.gMain.state++;
      break;
    case 2:
      LoadScreenSelectBarMain(0xd);
      HighlightScreenSelectBarItem(sPokedexView.selectedScreen, 0xd);
      LoadPokedexBgPalette(sPokedexView.isSearchResults);
      rt.gMain.state++;
      break;
    case 3:
      rt.gMain.state++;
      break;
    case 4: {
      // 1:1 : PrintMonInfo(dexNum, national?, owned, 0) + palette BG3 grayed if not owned
      // (copy of the BG0 palette offsets 1..15 → BG3 : the frame loses its "owned" colors).
      PrintMonInfo(sPokedexListItem.dexNum, sPokedexView.dexMode === DEX_MODE_HOENN ? 0 : 1, sPokedexListItem.owned ? 1 : 0, 0);
      if (!sPokedexListItem.owned) {
        const buf = new Uint16Array(15);
        for (let i = 0; i < 15; i++) buf[i] = rt.gPlttBufferUnfaded.get(BG_PLTT_ID(0) + 1 + i);
        LoadPalette(buf, BG_PLTT_ID(3) + 1, 15 * 2);
      }
      CopyWindowToVram(WIN_INFO, 3 /* COPYWIN_FULL */);
      CopyBgTilemapBufferToVram(1);
      CopyBgTilemapBufferToVram(2);
      CopyBgTilemapBufferToVram(3);
      rt.gMain.state++;
      break;
    }
    case 5:
      // 1:1 : !tMonSpriteDone (scroll WITHIN the info screen) → creates the new mon's sprite at
      // MON_PAGE (the pic loads async during the black screen, like the list), priority 0.
      if (!task.data[1]) {
        const spriteId = CreatePokedexMonSprite(sPokedexListItem.dexNum, MON_PAGE_X, MON_PAGE_Y);
        task.data[4] = spriteId;
        const ms = rt.gSprites[spriteId];
        if (ms) {
          SetOamMatrix(ms.data[1] + 1, 0x100, 0, 0, 0x100);  // identity (no list CB)
          const oamIdx = (ms as unknown as { oamIndex?: number }).oamIndex;
          if (oamIdx !== undefined && rt.gba.oam[oamIdx]) rt.gba.oam[oamIdx].priority = 0;
        }
      }
      rt.gMain.state++;
      break;
    case 6: {
      let preservedPalettes = 0;
      if (task.data[2]) preservedPalettes = 0x14;
      if (task.data[1]) {
        const ms = rt.gSprites[task.data[4]];
        if (ms) preservedPalettes |= (1 << (ms.data[1] + 16));   // ms.data[1] = slot OBJ = oam.paletteNum
      }
      BeginNormalPaletteFade((~preservedPalettes) >>> 0, 0, 16, 0, RGB_BLACK);   // fade IN
      rt.SetVBlankCallback(VBlankCB_Pokedex);
      rt.gMain.state++;
      break;
    }
    case 7:
      rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 0);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_INFO);
      HideBg(0);
      ShowBg(1);
      ShowBg(2);
      ShowBg(3);
      rt.gMain.state++;
      break;
    case 8:
      if (!rt.gPaletteFade.active) {
        rt.gMain.state++;
        if (!task.data[3]) {
          // 1:1 pokedex.c:3337-3338 : StopCryAndClearCrySongs (debt) +
          // PlayCry_NormalNoDucking(species, 0, CRY_VOLUME_RS, CRY_PRIORITY_NORMAL).
          PlayCry_NormalNoDucking(NationalPokedexNumToSpecies(sPokedexListItem.dexNum), 0, CRY_VOLUME_RS, CRY_PRIORITY_NORMAL);
        } else {
          rt.gMain.state++;
        }
      }
      break;
    case 9:
      // 1:1 IsCryPlayingOrClearCrySongs : the port's cry is async/fire-and-forget → we advance.
      rt.gMain.state++;
      break;
    case 10:
      task.data[0] = 0;   // tScrolling = FALSE
      task.data[1] = 0;   // tMonSpriteDone = FALSE (reload on the next pass)
      task.data[2] = 1;   // tBgLoaded = TRUE
      task.data[3] = 1;   // tSkipCry = TRUE
      task.func = Task_HandleInfoScreenInput;
      rt.gMain.state = 0;
      break;
  }
}

// 1:1 decomp `ResetOtherVideoRegisters` (pokedex.c:4384), adapted to the port's substrate: the
// config BG (charBase/mapBase/priority) lives in `gba.bg(n).config` (set by
// InitBgsFromTemplates in LoadInfoScreen), NOT in the raw BGxCNT register (which
// `applyBgCnt` PARSES it → a SetGpuReg(BGxCNT,0) would overwrite the config). So we reproduce
// the NET EFFECT (offsets reset to 0 + layer masked + OBJ reinit) without touching BGxCNT. OBJ
// kept if DISPCNT_OBJ_ON ∈ regBits (= the mon's sprite survives).
function ResetOtherVideoRegisters(regBits: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!(regBits & DISPCNT_BG0_ON)) { HideBg(0); rt.SetGpuReg(REG_OFFSET_BG0HOFS, 0); rt.SetGpuReg(REG_OFFSET_BG0VOFS, 0); }
  if (!(regBits & DISPCNT_BG1_ON)) { HideBg(1); rt.SetGpuReg(REG_OFFSET_BG1HOFS, 0); rt.SetGpuReg(REG_OFFSET_BG1VOFS, 0); }
  if (!(regBits & DISPCNT_BG2_ON)) { HideBg(2); rt.SetGpuReg(REG_OFFSET_BG2HOFS, 0); rt.SetGpuReg(REG_OFFSET_BG2VOFS, 0); }
  if (!(regBits & DISPCNT_BG3_ON)) { HideBg(3); rt.SetGpuReg(REG_OFFSET_BG3HOFS, 0); rt.SetGpuReg(REG_OFFSET_BG3VOFS, 0); }
  if (!(regBits & DISPCNT_OBJ_ON)) { ResetSpriteData(); FreeAllSpritePalettes(); setReservedSpritePaletteCount(8); }
}

// 1:1 decomp `LoadScreenSelectBarMain` (pokedex.c:3887) : selection bar on BG1.
function LoadScreenSelectBarMain(_unused: number): void {
  if (!_assets) return;
  CopyToBgTilemapBuffer(1, _assets.screenSelectBarMainTilemap, 0, 0);
}

// 1:1 decomp `LoadScreenSelectBarSubmenu` (pokedex.c:3892) : CRY/SIZE/BACK bar.
function LoadScreenSelectBarSubmenu(_unused: number): void {
  if (!_assets) return;
  CopyToBgTilemapBuffer(1, _assets.screenSelectBarSubmenuTilemap, 0, 0);
}

// 1:1 decomp `HighlightSubmenuScreenSelectBarItem` (pokedex.c:3924) : items 0-3, the
// selected OR item 3 (BACK, always active) in palette 0x2000, otherwise 0x4000.
function HighlightSubmenuScreenSelectBarItem(a: number, _unused: number): void {
  const ptr = GetBgTilemapBuffer(1);
  for (let i = 0; i < 4; i++) {
    const row = i * 7 + 1;
    const newPalette = (i === a || i === 3) ? 0x2000 : 0x4000;
    for (let j = 0; j < 7; j++) {
      ptr[row + j] = (ptr[row + j] % 0x1000) | newPalette;
      ptr[row + j + 0x20] = (ptr[row + j + 0x20] % 0x1000) | newPalette;
    }
  }
  CopyBgTilemapBufferToVram(1);
}

// ─── SIZE screen (SIZE_SCREEN, pokedex.c:3744) ──────────────────────────────
// Trainer/mon silhouettes compared (affine scale trainerScale/pokemonScale of
// gPokedexEntries, purple silhouette palette replacing the real one).

// Trainer pic (Brendan/May front) — same async mechanism as the dex's mon pics,
// dedicated VRAM slot 4 (tiles 768+) + OBJ palette bank 4 (< reservedCount 8).
const DEX_TRAINER_SLOT = 4;
function _loadDexTrainerPic(rt: NonNullable<ReturnType<typeof getRuntime>>): void {
  const folder = (gSaveBlock2Ptr.playerGender ?? 0) === 0 ? 'brendan' : 'may';
  const byteOffset = (DEX_MON_TILE_BASE + DEX_TRAINER_SLOT * DEX_MON_TILE_STRIDE) * 32;
  void rt.LoadCompressedSpriteSheet(`/decomp/em/trainers/front_pics/${folder}.png`, byteOffset)
    .catch((e: unknown) => console.error('[pokedex] trainer pic load failed:', folder, e));
}

// 1:1 decomp `CreateSizeScreenTrainerPic(picId, x, y, palSlot)` (pokedex.c:4611) =
// CreateTrainerPicSprite 64×64 — port: sprite on the preloaded trainer VRAM slot.
function CreateSizeScreenTrainerPic(_picId: number, x: number, y: number, _palSlot: number): number {
  const rt = getRuntime();
  if (!rt) return 0xffff;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: DEX_MON_TILE_BASE + DEX_TRAINER_SLOT * DEX_MON_TILE_STRIDE,
    paletteBank: DEX_TRAINER_SLOT, x, y,
    shape: 0, size: 3, priority: 0,
    affineMode: 1, affineParamIndex: 1,          // matrixNum 1 (set also below)
    subpriority: 0,                              // 1:1 trainer_pokemon_sprites.c CreateSprite(..., 0)
  });
  return spriteId;
}

// ─── CRY screen (CRY_SCREEN, pokedex.c:3552 + pokedex_cry_screen.ts) ──────────

// 1:1 decomp `PrintCryScreenSpeciesName` (pokedex.c:4444) : species name
// (or "-----" if species 0), WIN_INFO window.
function PrintCryScreenSpeciesName(windowId: number, num: number, left: number, top: number): void {
  const species = NationalPokedexNumToSpecies(num);
  const str = species ? (gSpeciesNames[species] ?? '-----') : '-----';
  PrintInfoSubMenuText(windowId, str, left, top);
}

// 1:1 decomp `LoadPlayArrowPalette` (pokedex.c:3734) : the "play" arrow of the
// frame changes to green (BG palette color 5, slot 13) depending on the playback in progress.
function LoadPlayArrowPalette(cryPlaying: boolean): void {
  // RGB(18,28,0) / RGB(15,21,0) (gba 5:5:5).
  const color = cryPlaying ? (18 | (28 << 5)) : (15 | (21 << 5));
  LoadPalette(Uint16Array.of(color), BG_PLTT_ID(5) + 13, 2);
}

// 1:1 decomp `Task_LoadCryScreen` (pokedex.c:3552) — state-machine 0..10.
function Task_LoadCryScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView || !sPokedexListItem || !_assets) return;
  switch (rt.gMain.state) {
    case 0:
    default:
      if (!rt.gPaletteFade.active) {
        m4aMPlayStop(gMPlayInfo_BGM);   // 1:1 sound.c pauseBgm
        sPokedexView.currentPage = PAGE_CRY;
        rt.SetVBlankCallback(null);
        ResetOtherVideoRegisters(DISPCNT_BG1_ON);
        sPokedexView.selectedScreen = CRY_SCREEN;
        rt.gMain.state = 1;
      }
      break;
    case 1:
      rt.gba.vram.set(_assets.menuTiles, 0);
      CopyToBgTilemapBuffer(3, _assets.cryScreenTilemap, 0, 0);
      FillWindowPixelBuffer(WIN_INFO, 0);
      PutWindowTilemap(WIN_INFO);
      PutWindowTilemap(WIN_VU_METER);
      PutWindowTilemap(WIN_CRY_WAVE);
      rt.gMain.state++;
      break;
    case 2:
      LoadScreenSelectBarSubmenu(0xd);
      HighlightSubmenuScreenSelectBarItem(1, 0xd);
      LoadPokedexBgPalette(sPokedexView.isSearchResults);
      rt.gMain.state++;
      break;
    case 3:
      ResetPaletteFade();
      rt.gMain.state++;
      break;
    case 4:
      PrintInfoScreenText(getString('gText_CryOf'), 82, 33);
      PrintCryScreenSpeciesName(0, sPokedexListItem.dexNum, 82, 49);
      rt.gMain.state++;
      break;
    case 5: {
      const spriteId = CreatePokedexMonSprite(sPokedexListItem.dexNum, MON_PAGE_X, MON_PAGE_Y);
      task.data[4] = spriteId;
      const ms = rt.gSprites[spriteId];
      if (ms) {
        SetOamMatrix(ms.data[1] + 1, 0x100, 0, 0, 0x100);
        const oamIdx = (ms as unknown as { oamIndex?: number }).oamIndex;
        if (oamIdx !== undefined && rt.gba.oam[oamIdx]) rt.gba.oam[oamIdx].priority = 0;
      }
      setDexCryScreenState(0);
      rt.gMain.state++;
      break;
    }
    case 6:
      if (LoadCryWaveformWindow({ unk0: 0x4020, unk2: 31, paletteNo: 8, yPos: 30, xPos: 12 }, WIN_CRY_WAVE)) {
        rt.gMain.state++;
        setDexCryScreenState(0);
      }
      break;
    case 7:
      if (LoadCryMeter({ unk0: 0, paletteNo: 9, xPos: 18, yPos: 3 }, WIN_VU_METER)) {
        rt.gMain.state++;
      }
      CopyWindowToVram(WIN_VU_METER, 2 /* COPYWIN_GFX */);
      CopyWindowToVram(WIN_INFO, 3 /* COPYWIN_FULL */);
      CopyBgTilemapBufferToVram(0);
      CopyBgTilemapBufferToVram(1);
      CopyBgTilemapBufferToVram(2);
      CopyBgTilemapBufferToVram(3);
      break;
    case 8:
      BeginNormalPaletteFade((~0x14) >>> 0, 0, 0x10, 0, RGB_BLACK);
      rt.SetVBlankCallback(VBlankCB_Pokedex);
      rt.gMain.state++;
      break;
    case 9:
      rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 0);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_INFO);
      ShowBg(0);
      ShowBg(1);
      ShowBg(2);
      ShowBg(3);
      rt.gMain.state++;
      break;
    case 10:
      sPokedexView.screenSwitchState = 0;
      rt.gMain.state = 0;
      task.func = Task_HandleCryScreenInput;
      break;
  }
}

// 1:1 decomp `Task_HandleCryScreenInput` (pokedex.c:3655).
function Task_HandleCryScreenInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView || !sPokedexListItem) return;
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002;
  UpdateCryWaveformWindow(WIN_CRY_WAVE);
  LoadPlayArrowPalette(IsCryPlaying());
  if (rt.gMain.newKeys & A_BUTTON) {
    LoadPlayArrowPalette(true);
    CryScreenPlayButton(NationalPokedexNumToSpecies(sPokedexListItem.dexNum));
    return;
  } else if (!rt.gPaletteFade.active) {
    if (rt.gMain.newKeys & B_BUTTON) {
      BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 0x10, RGB_BLACK);
      m4aMPlayContinue(gMPlayInfo_BGM);   // m4aMPlayContinue(&gMPlayInfo_BGM)
      sPokedexView.screenSwitchState = 1;
      task.func = Task_SwitchScreensFromCryScreen;
      PlaySE(SE_PC_OFF);
      return;
    }
    if (rt.gMain.newKeys & DPAD_LEFT) {
      BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 0x10, RGB_BLACK);
      m4aMPlayContinue(gMPlayInfo_BGM);
      sPokedexView.screenSwitchState = 2;
      task.func = Task_SwitchScreensFromCryScreen;
      PlaySE(SE_DEX_PAGE);
      return;
    }
    if (rt.gMain.newKeys & DPAD_RIGHT) {
      if (!sPokedexListItem.owned) {
        PlaySE(SE_FAILURE);
      } else {
        BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 0x10, RGB_BLACK);
        m4aMPlayContinue(gMPlayInfo_BGM);
        sPokedexView.screenSwitchState = 3;
        task.func = Task_SwitchScreensFromCryScreen;
        PlaySE(SE_DEX_PAGE);
      }
      return;
    }
  }
}

// 1:1 decomp `Task_SwitchScreensFromCryScreen` (pokedex.c:3712).
function Task_SwitchScreensFromCryScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (!rt.gPaletteFade.active) {
    FreeCryScreen();
    _freeInfoMonSprite(task.data[4]);
    task.data[4] = 0xffff;
    task.data[1] = 0;
    switch (sPokedexView.screenSwitchState) {
      default:
      case 1:
        task.func = Task_LoadInfoScreen;
        break;
      case 2:
        task.func = Task_LoadAreaScreen;
        break;
      case 3:
        task.func = Task_LoadSizeScreen;
        break;
    }
  }
}

// 1:1 decomp `Task_LoadSizeScreen` (pokedex.c:3744) — state-machine 0..9.
function Task_LoadSizeScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView || !sPokedexListItem || !_assets) return;
  switch (rt.gMain.state) {
    case 0:
    default:
      if (!rt.gPaletteFade.active) {
        sPokedexView.currentPage = PAGE_SIZE;
        rt.SetVBlankCallback(null);
        ResetOtherVideoRegisters(DISPCNT_BG1_ON);
        sPokedexView.selectedScreen = SIZE_SCREEN;
        _loadDexTrainerPic(rt);       // async preload (the black fade covers it)
        rt.gMain.state = 1;
      }
      break;
    case 1:
      rt.gba.vram.set(_assets.menuTiles, 0);
      CopyToBgTilemapBuffer(3, _assets.sizeScreenTilemap, 0, 0);
      FillWindowPixelBuffer(WIN_INFO, 0);
      PutWindowTilemap(WIN_INFO);
      rt.gMain.state++;
      break;
    case 2:
      LoadScreenSelectBarSubmenu(0xd);
      HighlightSubmenuScreenSelectBarItem(2, 0xd);
      LoadPokedexBgPalette(sPokedexView.isSearchResults);
      rt.gMain.state++;
      break;
    case 3: {
      // StringCopy(gText_SizeComparedTo) + StringAppend(playerName), centered y=121.
      const str = getString('gText_SizeComparedTo') + GetPlayerNameString();
      PrintInfoScreenText(str, GetStringCenterAlignXOffset(FONT_NORMAL, str, 240), 121);
      rt.gMain.state++;
      break;
    }
    case 4:
      ResetPaletteFade();
      rt.gMain.state++;
      break;
    case 5: {
      // Trainer silhouette at (152,56) : matrix 1 = trainerScale, y2 = trainerOffset.
      const entry = gPokedexEntries[sPokedexListItem.dexNum];
      const spriteId = CreateSizeScreenTrainerPic(0, 152, 56, 0);
      const s = rt.gSprites[spriteId];
      if (s) {
        s.affineMode = 1;
        s.matrixNum = 1;
        s.y2 = entry.trainerOffset;
      }
      SetOamMatrix(1, entry.trainerScale, 0, 0, entry.trainerScale);
      LoadPalette(_assets.sizeSilhouettePal.subarray(0, 16), 0x100 + DEX_TRAINER_SLOT * 16, 32);
      task.data[5] = spriteId;   // tTrainerSpriteId
      rt.gMain.state++;
      break;
    }
    case 6: {
      // Mon silhouette at (88,56) : matrix 2 = pokemonScale, y2 = pokemonOffset.
      const entry = gPokedexEntries[sPokedexListItem.dexNum];
      const spriteId = CreatePokedexMonSprite(sPokedexListItem.dexNum, 88, 56);
      const s = rt.gSprites[spriteId];
      if (s) {
        s.matrixNum = 2;         // 1:1 oam.matrixNum = 2 (overwrites the slot+1 of the create)
        s.y2 = entry.pokemonOffset;
        const oamIdx = (s as unknown as { oamIndex?: number }).oamIndex;
        if (oamIdx !== undefined && rt.gba.oam[oamIdx]) rt.gba.oam[oamIdx].priority = 0;
        LoadPalette(_assets.sizeSilhouettePal.subarray(0, 16), 0x100 + s.data[1] * 16, 32);
      }
      SetOamMatrix(2, entry.pokemonScale, 0, 0, entry.pokemonScale);
      task.data[4] = spriteId;   // tMonSpriteId
      CopyWindowToVram(WIN_INFO, 3 /* COPYWIN_FULL */);
      CopyBgTilemapBufferToVram(1);
      CopyBgTilemapBufferToVram(2);
      CopyBgTilemapBufferToVram(3);
      rt.gMain.state++;
      break;
    }
    case 7:
      BeginNormalPaletteFade((~0x14) >>> 0, 0, 0x10, 0, RGB_BLACK);
      rt.SetVBlankCallback(VBlankCB_Pokedex);
      rt.gMain.state++;
      break;
    case 8:
      rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 0);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_INFO);
      HideBg(0);
      ShowBg(1);
      ShowBg(2);
      ShowBg(3);
      rt.gMain.state++;
      break;
    case 9:
      if (!rt.gPaletteFade.active) {
        sPokedexView.screenSwitchState = 0;
        rt.gMain.state = 0;
        task.func = Task_HandleSizeScreenInput;
      }
      break;
  }
}

// 1:1 decomp `Task_HandleSizeScreenInput` (pokedex.c:3843) : B or LEFT → exit.
function Task_HandleSizeScreenInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  const B_BUTTON = 0x0002;
  if (rt.gMain.newKeys & B_BUTTON) {
    BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 0x10, RGB_BLACK);
    sPokedexView.screenSwitchState = 1;
    task.func = Task_SwitchScreensFromSizeScreen;
    PlaySE(SE_PC_OFF);
  } else if (rt.gMain.newKeys & DPAD_LEFT) {
    BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 0x10, RGB_BLACK);
    sPokedexView.screenSwitchState = 2;
    task.func = Task_SwitchScreensFromSizeScreen;
    PlaySE(SE_DEX_PAGE);
  }
}

// 1:1 decomp `Task_SwitchScreensFromSizeScreen` (pokedex.c:3862) : frees the 2 sprites,
// info screen return (1) or CRY screen (2, debt → info screen in the meantime).
function Task_SwitchScreensFromSizeScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (!rt.gPaletteFade.active) {
    _freeInfoMonSprite(task.data[4]);
    if (task.data[5] !== 0xffff && task.data[5] !== undefined) {
      try { DestroySprite(task.data[5]); } catch { /* already destroyed */ }
      task.data[5] = 0xffff;
    }
    task.data[4] = 0xffff;
    task.data[1] = 0;   // tMonSpriteDone = FALSE → the info screen re-creates its sprite
    switch (sPokedexView.screenSwitchState) {
      case 2:
        task.func = Task_LoadCryScreen;
        break;
      case 1:
      default:
        task.func = Task_LoadInfoScreen;
        break;
    }
  }
}

// 1:1 decomp `HighlightScreenSelectBarItem` (pokedex.c:3897) : highlights the selected item
// (palette 0x2000) vs the others (0x4000) by patching the palette bits of the BG1 tiles.
function HighlightScreenSelectBarItem(selectedScreen: number, _unused: number): void {
  const ptr = GetBgTilemapBuffer(1);
  for (let i = 0; i < SCREEN_COUNT; i++) {
    const row = i * 7 + 1;
    const newPalette = (i === selectedScreen) ? 0x2000 : 0x4000;
    for (let j = 0; j < 7; j++) {
      ptr[row + j] = (ptr[row + j] % 0x1000) | newPalette;
      ptr[row + j + 0x20] = (ptr[row + j + 0x20] % 0x1000) | newPalette;
    }
  }
  CopyBgTilemapBufferToVram(1);
}

// 1:1 decomp `Task_HandleInfoScreenInput` (pokedex.c:3380). MILESTONE 2a : B (exit), D-pad L/R
// (bar navigation), A on CANCEL (exit). A on AREA/CRY/SIZE → MILESTONE 3 (sub-screens).
function Task_HandleInfoScreenInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002;
  if (task.data[0]) {
    // 1:1 tScrolling : black fade then reload of the info screen (new mon).
    BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
    task.func = Task_LoadInfoScreenWaitForFade;
    PlaySE(SE_DEX_SCROLL);
    return;
  }
  if (rt.gMain.newKeys & B_BUTTON) {
    BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
    task.func = Task_ExitInfoScreen;
    PlaySE(SE_PC_OFF);
    return;
  }
  if (rt.gMain.newKeys & A_BUTTON) {
    switch (sPokedexView.selectedScreen) {
      case AREA_SCREEN:
        BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 16, RGB_BLACK);
        sPokedexView.screenSwitchState = 1;
        task.func = Task_SwitchScreensFromInfoScreen;
        PlaySE(SE_PIN);
        break;
      case CRY_SCREEN:
        BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 0x10, RGB_BLACK);
        sPokedexView.screenSwitchState = 2;
        task.func = Task_SwitchScreensFromInfoScreen;
        PlaySE(SE_PIN);
        break;
      case SIZE_SCREEN:
        if (!sPokedexListItem?.owned) {
          PlaySE(SE_FAILURE);
        } else {
          BeginNormalPaletteFade((~0x14) >>> 0, 0, 0, 0x10, RGB_BLACK);
          sPokedexView.screenSwitchState = 3;
          task.func = Task_SwitchScreensFromInfoScreen;
          PlaySE(SE_PIN);
        }
        break;
      case CANCEL_SCREEN:
        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
        task.func = Task_ExitInfoScreen;
        PlaySE(SE_PC_OFF);
        break;
    }
    return;
  }
  // (L/R-button via optionsButtonMode = milestone 3 ; D-pad left/right is enough in 2a.)
  if ((rt.gMain.newKeys & DPAD_LEFT) && sPokedexView.selectedScreen > 0) {
    sPokedexView.selectedScreen--;
    HighlightScreenSelectBarItem(sPokedexView.selectedScreen, 0xd);
    PlaySE(SE_DEX_PAGE);
    return;
  }
  if ((rt.gMain.newKeys & DPAD_RIGHT) && sPokedexView.selectedScreen < CANCEL_SCREEN) {
    sPokedexView.selectedScreen++;
    HighlightScreenSelectBarItem(sPokedexView.selectedScreen, 0xd);
    PlaySE(SE_DEX_PAGE);
    return;
  }
}

// 1:1 decomp `Task_SwitchScreensFromInfoScreen` (pokedex.c:3455) : frees the sprite of the
// mon, then dispatches by screenSwitchState (1=AREA, 2=CRY, 3=SIZE). AREA/CRY = debts
// (pokedex_area_screen.c / pokedex_cry_screen.c) → info screen return in the meantime, no freeze.
function Task_SwitchScreensFromInfoScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (!rt.gPaletteFade.active) {
    _freeInfoMonSprite(task.data[4]);
    task.data[4] = 0xffff;
    task.data[1] = 0;   // the info-screen return re-creates the sprite (case 5 !tMonSpriteDone)
    switch (sPokedexView.screenSwitchState) {
      case 3:
        task.func = Task_LoadSizeScreen;
        break;
      case 2:
        task.func = Task_LoadCryScreen;
        break;
      case 1:
      default:
        task.func = Task_LoadAreaScreen;
        break;
    }
  }
}

// 1:1 decomp `Task_LoadAreaScreen` (pokedex.c:3494) : submenu bar + delegation to
// pokedex_area_screen.ts (ShowPokedexAreaScreen), which hands control back via screenSwitchState.
function Task_LoadAreaScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView || !sPokedexListItem || !_assets) return;
  switch (rt.gMain.state) {
    case 0:
    default:
      if (!rt.gPaletteFade.active) {
        sPokedexView.currentPage = PAGE_AREA;
        rt.SetVBlankCallback(null);
        ResetOtherVideoRegisters(DISPCNT_BG1_ON);
        sPokedexView.selectedScreen = AREA_SCREEN;
        rt.gMain.state = 1;
      }
      break;
    case 1:
      LoadScreenSelectBarSubmenu(0xd);
      HighlightSubmenuScreenSelectBarItem(0, 0xd);
      LoadPokedexBgPalette(sPokedexView.isSearchResults);
      // SetGpuReg(BG1CNT, priority 0) — our BG1 keeps its template config (pri 1
      // → 0 to go in front of the map).
      rt.gba.bg(1).config.priority = 0;
      rt.gMain.state++;
      break;
    case 2:
      ShowPokedexAreaScreen(NationalPokedexNumToSpecies(sPokedexListItem.dexNum), {
        set: (v: number) => { if (sPokedexView) sPokedexView.screenSwitchState = v; },
      });
      rt.SetVBlankCallback(VBlankCB_Pokedex);
      sPokedexView.screenSwitchState = 0;
      rt.gMain.state = 0;
      task.func = Task_WaitForAreaScreenInput;
      break;
  }
}

// 1:1 decomp `Task_WaitForAreaScreenInput` (pokedex.c:3527).
function Task_WaitForAreaScreenInput(task: DecompTask): void {
  if (!sPokedexView) return;
  if (sPokedexView.screenSwitchState !== 0)
    task.func = Task_SwitchScreensFromAreaScreen;
}

// 1:1 decomp `Task_SwitchScreensFromAreaScreen` (pokedex.c:3534) : info screen return (1)
// or CRY screen (2, debt → info screen in the meantime). Restores the BG1 template priority.
function Task_SwitchScreensFromAreaScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (!rt.gPaletteFade.active) {
    rt.gba.bg(1).config.priority = 1;
    task.data[1] = 0;   // tMonSpriteDone = FALSE → the info screen re-creates its sprite
    task.data[4] = 0xffff;
    switch (sPokedexView.screenSwitchState) {
      case 2:
        task.func = Task_LoadCryScreen;
        break;
      case 1:
      default:
        task.func = Task_LoadInfoScreen;
        break;
    }
  }
}

// 1:1 decomp `Task_LoadInfoScreenWaitForFade` (pokedex.c:3477) : fade finished → frees the
// current mon's sprite and relaunches Task_LoadInfoScreen (info screen of the new mon).
function Task_LoadInfoScreenWaitForFade(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!rt.gPaletteFade.active) {
    _freeInfoMonSprite(task.data[4]);
    task.data[4] = 0xffff;
    task.func = Task_LoadInfoScreen;
  }
}

// 1:1 decomp `Task_ExitInfoScreen` (pokedex.c:3484) : frees the mon sprite + buffers, destroys the task.
function Task_ExitInfoScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (rt.gPaletteFade.active) return;
  _freeInfoMonSprite(task.data[4]);
  FreeInfoScreenWindowAndBgBuffers();
  rt.DestroyTask(task.taskId);
}

// decomp FreeAndDestroyMonPicSprite : frees the image-based slot. Port = DestroySprite +
// freeing the monSpriteIds slot (data[1]) so that CreatePokedexMonSprite (info-screen scroll
// ...) finds a free slot again. Tiles/palette reset at the next ResetSpriteData.
function _freeInfoMonSprite(spriteId: number): void {
  const rt = getRuntime();
  if (spriteId !== 0xffff && spriteId !== undefined) {
    const s = rt?.gSprites[spriteId];
    const slot = s?.data[1];
    try { DestroySprite(spriteId); } catch { /* already destroyed */ }
    if (sPokedexView && slot !== undefined && sPokedexView.monSpriteIds[slot] === spriteId)
      sPokedexView.monSpriteIds[slot] = 0xffff;
  }
}

// 1:1 decomp `FreeInfoScreenWindowAndBgBuffers` (pokedex.c:3361) : FreeAllWindowBuffers + free
// of the BG tilemap buffers (intrinsic to the runtime → only FreeAllWindowBuffers needed).
function FreeInfoScreenWindowAndBgBuffers(): void {
  FreeAllWindowBuffers();
}

// ─── LoadPokedexListPage (pokedex.c:2066) — BG render (milestone 1a) ──────────────
function LoadPokedexListPage(page: number): boolean {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return false;
  switch (rt.gMain.state) {
    case 0:
    default: {
      if (rt.gPaletteFade.active) return false;
      // Async assets (BG + interface sheet): wait for them to be ready BEFORE rendering —
      // otherwise CreateInterfaceSprites (case 1) would run without the sheet loaded. (In the ROM decomp
      // everything is synchronous ; here we gate it properly.)
      if (!_assets) { void _loadAssets(); return false; }
      rt.SetVBlankCallback(null);
      sPokedexView.currentPage = page;
      rt.SetGpuReg(REG_OFFSET_BG2VOFS, sPokedexView.initialVOffset);
      ResetBgsAndClearDma3BusyFlags(0);
      InitBgsFromTemplates(0, sPokedex_BgTemplate, sPokedex_BgTemplate.length);
      // 1:1 SetBgTilemapBuffer(n, AllocZeroed(BG_SCREEN_SIZE)) ×4 : fresh ZERO buffers.
      // Our BG buffers are intrinsic/shared → fill(0) required, otherwise the tilemap
      // of the previous sub-screen survives (e.g. CRY waveform window rows 13-19 on BG0
      // = list-bottom corruption on return from the info screen, verdict A/B).
      for (const n of [0, 1, 2, 3] as const) rt.gba.bg(n).tilemap.fill(0);
      // 1:1 DecompressAndLoadBgGfxUsingHeap(3, gPokedexMenu_Gfx) → BG3 charBase 0 + tilemaps.
      rt.gba.vram.set(_assets.menuTiles, 0 * 0x4000);
      CopyToBgTilemapBuffer(1, _assets.listTilemap, 0, 0);
      CopyToBgTilemapBuffer(3, _assets.underlayTilemap, 0, 0);
      // 1:1 : menu START main (4 items) or search-results (5 items, + BACK TO POKÉDEX).
      CopyToBgTilemapBuffer(0, page === PAGE_MAIN ? _assets.startMenuTilemap : _assets.startMenuSearchResultsTilemap, 0, 0x280);
      CopyBgTilemapBufferToVram(0);
      CopyBgTilemapBufferToVram(1);
      CopyBgTilemapBufferToVram(2);
      CopyBgTilemapBufferToVram(3);
      ResetPaletteFade();
      sPokedexView.isSearchResults = page !== PAGE_MAIN;
      LoadPokedexBgPalette(sPokedexView.isSearchResults);
      InitWindows(sPokemonList_WindowTemplate);
      DeactivateAllTextPrinters();
      PutWindowTilemap(0);
      CopyWindowToVram(0, 3 /* COPYWIN_FULL */);
      rt.gMain.state = 1;
      return false;
    }
    case 1:
      ResetSpriteData();
      FreeAllSpritePalettes();
      setReservedSpritePaletteCount(8);
      // 1:1 LoadCompressedSpriteSheet(sInterfaceSpriteSheet) + LoadSpritePalettes(sInterfaceSpritePalette).
      LoadCompressedSpriteSheet({ data: 'gPokedexInterface_Gfx', size: 0x2000, tag: TAG_DEX_INTERFACE });
      LoadSpritePalettes([{ data: 'gPokedexBgHoenn_Pal', tag: TAG_DEX_INTERFACE }]);
      CreateInterfaceSprites(page);
      rt.gMain.state++;
      return false;
    case 2:
      rt.gMain.state++;
      return false;
    case 3:
      // Creates the list + the mon sprites ONCE (CreatePokedexMonSprite starts the
      // async load of each pic), then WAITS for the initial pics to be ready
      // (screen still black) before going on to the fade-in — otherwise the first frames = pics not
      // loaded. In the ROM decomp everything is synchronous ; this gate replaces that synchrony.
      if (!_dexInitSpritesDone) {
        if (page === PAGE_MAIN) CreatePokedexList(sPokedexView.dexMode, sPokedexView.dexOrder);
        CreateMonSpritesAtPos(sPokedexView.selectedPokemon, 0xe);
        _dexInitSpritesDone = true;
      }
      if (_dexMonPicLoadsPending > 0) return false;
      sPokedexView.menuIsOpen = false;
      sPokedexView.menuY = 0;
      rt.gMain.state++;
      return false;
    case 4:
      BeginNormalPaletteFade(PALETTES_ALL, 0, 0x10, 0, RGB_BLACK);
      rt.SetVBlankCallback(VBlankCB_Pokedex);
      rt.gMain.state++;
      return false;
    case 5:
      rt.SetGpuReg(REG_OFFSET_WININ, WININ_POKEDEX);
      rt.SetGpuReg(REG_OFFSET_WINOUT, WINOUT_POKEDEX);
      rt.SetGpuReg(REG_OFFSET_WIN0H, 0);
      rt.SetGpuReg(REG_OFFSET_WIN0V, 0);
      rt.SetGpuReg(REG_OFFSET_WIN1H, 0);
      rt.SetGpuReg(REG_OFFSET_WIN1V, 0);
      rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 0);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_POKEDEX);
      ShowBg(0); ShowBg(1); ShowBg(2); ShowBg(3);
      rt.gMain.state++;
      return false;
    case 6:
      if (!rt.gPaletteFade.active) {
        rt.gMain.state = 0;
        return true;
      }
      return false;
  }
}
let _bgReady = false;

// ─── LoadPokedexBgPalette (pokedex.c:2160) — Hoenn (1a) ──────────────────────
function LoadPokedexBgPalette(isSearchResults: boolean): void {
  if (!_assets) {
    // Palette loaded with the assets ; if not ready yet, re-applies on ready.
    void _loadAssets().then(() => LoadPokedexBgPalette(isSearchResults));
    return;
  }
  // 1:1 pokedex.c:2160 : results → gPokedexSearchResults_Pal ; otherwise Hoenn/National
  // depending on IsNationalPokedexEnabled. +1 = 6*16-1 colors starting at index 1.
  if (isSearchResults)
    LoadPalette(_assets.searchResultsBgPal.subarray(1), BG_PLTT_ID(0) + 1, (6 * 16 - 1) * 2);
  else if (!IsNationalPokedexEnabled())
    LoadPalette(_assets.bgHoennPal.subarray(1), BG_PLTT_ID(0) + 1, (6 * 16 - 1) * 2);
  else
    LoadPalette(_assets.bgNationalPal.subarray(1), BG_PLTT_ID(0) + 1, (6 * 16 - 1) * 2);
  // LoadPalette(GetOverworldTextboxPalettePtr(), BG_PLTT_ID(15), PLTT_SIZE_4BPP).
  const textboxPal = GetOverworldTextboxPalettePtr();
  if (textboxPal) LoadPalette(textboxPal.subarray(0, 16), BG_PLTT_ID(15), 32);
}

// ─── FreeWindowAndBgBuffers (pokedex.c:2171) ─────────────────────────────────
function FreeWindowAndBgBuffers(): void {
  FreeAllWindowBuffers();
  // The BG tilemap buffers are intrinsic to the runtime (no manual alloc) → nothing to free.
}

// ════════════════════════════════════════════════════════════════════════════
// MILESTONE 4 — SEARCH / SORT / NATIONAL (mirror 1:1 pokedex.c:4624-5605)
// ════════════════════════════════════════════════════════════════════════════

// 1:1 enums (pokedex.c:60-108).
const SEARCH_TOPBAR_SEARCH = 0;
const SEARCH_TOPBAR_SHIFT = 1;
const SEARCH_TOPBAR_CANCEL = 2;
const SEARCH_NAME = 0;
const SEARCH_COLOR = 1;
const SEARCH_TYPE_LEFT = 2;
const SEARCH_TYPE_RIGHT = 3;
const SEARCH_ORDER = 4;
const SEARCH_MODE = 5;
const SEARCH_OK = 6;
const SEARCH_COUNT = 7;
const MAX_SEARCH_PARAM_ON_SCREEN = 6;
const MAX_SEARCH_PARAM_CURSOR_POS = MAX_SEARCH_PARAM_ON_SCREEN - 1;
const TYPE_NONE = 255;

// 1:1 gTypeNames (include/data/text/type_names.h).
const gTypeNames: readonly string[] = ['NORMAL', 'FIGHT', 'FLYING', 'POISON', 'GROUND', 'ROCK', 'BUG',
  'GHOST', 'STEEL', '???', 'FIRE', 'WATER', 'GRASS', 'ELECTR', 'PSYCHC',
  'ICE', 'DRAGON', 'DARK'];
// 1:1 include/constants/pokemon.h : TYPE_*/BODY_COLOR_* → indices (gSpeciesInfo stores the string enums).
const _TYPE_INDEX: Record<string, number> = { TYPE_NORMAL: 0, TYPE_FIGHTING: 1, TYPE_FLYING: 2, TYPE_POISON: 3, TYPE_GROUND: 4, TYPE_ROCK: 5, TYPE_BUG: 6, TYPE_GHOST: 7, TYPE_STEEL: 8, TYPE_MYSTERY: 9, TYPE_FIRE: 10, TYPE_WATER: 11, TYPE_GRASS: 12, TYPE_ELECTRIC: 13, TYPE_PSYCHIC: 14, TYPE_ICE: 15, TYPE_DRAGON: 16, TYPE_DARK: 17 };
const _BODY_COLOR_INDEX: Record<string, number> = { BODY_COLOR_RED: 0, BODY_COLOR_BLUE: 1, BODY_COLOR_YELLOW: 2, BODY_COLOR_GREEN: 3, BODY_COLOR_BLACK: 4, BODY_COLOR_BROWN: 5, BODY_COLOR_PURPLE: 6, BODY_COLOR_GRAY: 7, BODY_COLOR_WHITE: 8, BODY_COLOR_PINK: 9 };

// 1:1 sLetterSearchRanges (pokedex.c:1008) — JS adaptation : LETTER ranges (the C
// compares the charmap bytes CHAR_A..; our gSpeciesNames are strings, an FR name
// starting with an out-of-range character (accent) matches no group = ROM).
const sLetterSearchRanges: readonly (readonly [string, number])[] = [
  ['', 0], ['A', 3], ['D', 3], ['G', 3], ['J', 3], ['M', 3], ['P', 3], ['S', 3], ['V', 3], ['Y', 2],
];
function _letterInRange(letter: string, range: number): boolean {
  const [start, count] = sLetterSearchRanges[range];
  if (!start) return false;
  const up = letter.charCodeAt(0) - start.charCodeAt(0);
  const lo = letter.charCodeAt(0) - start.toLowerCase().charCodeAt(0);
  return (up >= 0 && up < count) || (lo >= 0 && lo < count);
}

// 1:1 sSearchMenuTopBarItems (pokedex.c:1030) — descriptions = gText keys (resolved at print).
const sSearchMenuTopBarItems = [
  { description: 'gText_SearchForPkmnBasedOnParameters', highlightX: 0, highlightY: 0, highlightWidth: 5 },
  { description: 'gText_SwitchPokedexListings', highlightX: 6, highlightY: 0, highlightWidth: 5 },
  { description: 'gText_ReturnToPokedex', highlightX: 12, highlightY: 0, highlightWidth: 5 },
] as const;

// 1:1 sSearchMenuItems (pokedex.c:1055).
const sSearchMenuItems = [
  /* NAME       */ { description: 'gText_ListByFirstLetter', titleBgX: 0, titleBgY: 2, titleBgWidth: 5, selectionBgX: 5, selectionBgY: 2, selectionBgWidth: 12 },
  /* COLOR      */ { description: 'gText_ListByBodyColor', titleBgX: 0, titleBgY: 4, titleBgWidth: 5, selectionBgX: 5, selectionBgY: 4, selectionBgWidth: 12 },
  /* TYPE_LEFT  */ { description: 'gText_ListByType', titleBgX: 0, titleBgY: 6, titleBgWidth: 5, selectionBgX: 5, selectionBgY: 6, selectionBgWidth: 6 },
  /* TYPE_RIGHT */ { description: 'gText_ListByType', titleBgX: 0, titleBgY: 6, titleBgWidth: 5, selectionBgX: 11, selectionBgY: 6, selectionBgWidth: 6 },
  /* ORDER      */ { description: 'gText_SelectPokedexListingMode', titleBgX: 0, titleBgY: 8, titleBgWidth: 5, selectionBgX: 5, selectionBgY: 8, selectionBgWidth: 12 },
  /* MODE       */ { description: 'gText_SelectPokedexMode', titleBgX: 0, titleBgY: 10, titleBgWidth: 5, selectionBgX: 5, selectionBgY: 10, selectionBgWidth: 12 },
  /* OK         */ { description: 'gText_ExecuteSearchSwitch', titleBgX: 0, titleBgY: 12, titleBgWidth: 5, selectionBgX: 0, selectionBgY: 0, selectionBgWidth: 0 },
] as const;

// 1:1 the 4 movement maps [Left, Right, Up, Down] (pokedex.c:1130-1341).
const X = 0xff;
const sSearchMovementMap_SearchNatDex: readonly (readonly number[])[] = [
  /* NAME       */ [X, X, X, SEARCH_COLOR],
  /* COLOR      */ [X, X, SEARCH_NAME, SEARCH_TYPE_LEFT],
  /* TYPE_LEFT  */ [X, SEARCH_TYPE_RIGHT, SEARCH_COLOR, SEARCH_ORDER],
  /* TYPE_RIGHT */ [SEARCH_TYPE_LEFT, X, SEARCH_COLOR, SEARCH_ORDER],
  /* ORDER      */ [X, X, SEARCH_TYPE_LEFT, SEARCH_MODE],
  /* MODE       */ [X, X, SEARCH_ORDER, SEARCH_OK],
  /* OK         */ [X, X, SEARCH_MODE, X],
];
const sSearchMovementMap_ShiftNatDex: readonly (readonly number[])[] = [
  [X, X, X, X], [X, X, X, X], [X, X, X, X], [X, X, X, X],
  /* ORDER */ [X, X, X, SEARCH_MODE],
  /* MODE  */ [X, X, SEARCH_ORDER, SEARCH_OK],
  /* OK    */ [X, X, SEARCH_MODE, X],
];
const sSearchMovementMap_SearchHoennDex: readonly (readonly number[])[] = [
  [X, X, X, SEARCH_COLOR],
  [X, X, SEARCH_NAME, SEARCH_TYPE_LEFT],
  [X, SEARCH_TYPE_RIGHT, SEARCH_COLOR, SEARCH_ORDER],
  [SEARCH_TYPE_LEFT, X, SEARCH_COLOR, SEARCH_ORDER],
  /* ORDER */ [X, X, SEARCH_TYPE_LEFT, SEARCH_OK],
  /* MODE  */ [X, X, X, X],
  /* OK    */ [X, X, SEARCH_ORDER, X],
];
const sSearchMovementMap_ShiftHoennDex: readonly (readonly number[])[] = [
  [X, X, X, X], [X, X, X, X], [X, X, X, X], [X, X, X, X],
  /* ORDER */ [X, X, X, SEARCH_OK],
  /* MODE  */ [X, X, X, X],
  /* OK    */ [X, X, SEARCH_ORDER, X],
];

// 1:1 SearchOptionText tables (pokedex.c:1343-1413) — title/description = gText keys or
// literal (types) ; sentinel {null} = terminator of the C.
interface SearchOptionText { description: string | null; title: string | null }
const sDexModeOptions: SearchOptionText[] = [
  { description: 'gText_DexHoennDescription', title: 'gText_DexHoennTitle' },
  { description: 'gText_DexNatDescription', title: 'gText_DexNatTitle' },
  { description: null, title: null },
];
const sDexOrderOptions: SearchOptionText[] = [
  { description: 'gText_DexSortNumericalDescription', title: 'gText_DexSortNumericalTitle' },
  { description: 'gText_DexSortAtoZDescription', title: 'gText_DexSortAtoZTitle' },
  { description: 'gText_DexSortHeaviestDescription', title: 'gText_DexSortHeaviestTitle' },
  { description: 'gText_DexSortLightestDescription', title: 'gText_DexSortLightestTitle' },
  { description: 'gText_DexSortTallestDescription', title: 'gText_DexSortTallestTitle' },
  { description: 'gText_DexSortSmallestDescription', title: 'gText_DexSortSmallestTitle' },
  { description: null, title: null },
];
const sDexSearchNameOptions: SearchOptionText[] = [
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchDontSpecify' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaABC' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaDEF' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaGHI' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaJKL' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaMNO' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaPQR' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaSTU' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaVWX' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchAlphaYZ' },
  { description: null, title: null },
];
const sDexSearchColorOptions: SearchOptionText[] = [
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchDontSpecify' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorRed' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorBlue' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorYellow' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorGreen' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorBlack' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorBrown' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorPurple' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorGray' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorWhite' },
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchColorPink' },
  { description: null, title: null },
];
// Types : titles = literals (the C refers to gTypeNames directly) — prefix '=' :
// internal marker "literal, not a gText key" (see _searchText).
const sDexSearchTypeOptions: SearchOptionText[] = [
  { description: 'gText_DexEmptyString', title: 'gText_DexSearchTypeNone' },
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17].map((t) => ({ description: 'gText_DexEmptyString', title: '=' + gTypeNames[t] })),
  { description: null, title: null },
];
const sPokedexModes: readonly number[] = [DEX_MODE_HOENN, DEX_MODE_NATIONAL];
const sOrderOptions: readonly number[] = [ORDER_NUMERICAL, ORDER_ALPHABETICAL, ORDER_HEAVIEST, ORDER_LIGHTEST, ORDER_TALLEST, ORDER_SMALLEST];
const sDexSearchTypeIds: readonly number[] = [TYPE_NONE, 0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17];

// 1:1 sSearchOptions (pokedex.c:1450) : {texts, taskDataCursorPos, taskDataScrollOffset, numOptions}.
const sSearchOptions = [
  /* NAME       */ { texts: sDexSearchNameOptions, taskDataCursorPos: 6, taskDataScrollOffset: 7, numOptions: sDexSearchNameOptions.length - 1 },
  /* COLOR      */ { texts: sDexSearchColorOptions, taskDataCursorPos: 8, taskDataScrollOffset: 9, numOptions: sDexSearchColorOptions.length - 1 },
  /* TYPE_LEFT  */ { texts: sDexSearchTypeOptions, taskDataCursorPos: 10, taskDataScrollOffset: 11, numOptions: sDexSearchTypeOptions.length - 1 },
  /* TYPE_RIGHT */ { texts: sDexSearchTypeOptions, taskDataCursorPos: 12, taskDataScrollOffset: 13, numOptions: sDexSearchTypeOptions.length - 1 },
  /* ORDER      */ { texts: sDexOrderOptions, taskDataCursorPos: 4, taskDataScrollOffset: 5, numOptions: sDexOrderOptions.length - 1 },
  /* MODE       */ { texts: sDexModeOptions, taskDataCursorPos: 2, taskDataScrollOffset: 3, numOptions: sDexModeOptions.length - 1 },
] as const;

// 1:1 sSearchMenu_BgTemplate (pokedex.c:1460) + sSearchMenu_WindowTemplate (pokedex.c:1500).
const sSearchMenu_BgTemplate: BgTemplate[] = [
  { bg: 0, charBaseIndex: 2, mapBaseIndex: 12, screenSize: 0, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 1, charBaseIndex: 0, mapBaseIndex: 13, screenSize: 0, paletteMode: 0, priority: 1, baseTile: 0 },
  { bg: 2, charBaseIndex: 2, mapBaseIndex: 14, screenSize: 0, paletteMode: 0, priority: 2, baseTile: 0 },
  { bg: 3, charBaseIndex: 0, mapBaseIndex: 15, screenSize: 0, paletteMode: 0, priority: 3, baseTile: 0 },
];
const sSearchMenu_WindowTemplate: WindowTemplate[] = [
  { bg: 2, tilemapLeft: 0, tilemapTop: 0, width: 32, height: 20, paletteNum: 0, baseBlock: 1 },
];
let _searchWindowId = 0;

// ─── DoPokedexSearch (pokedex.c:4624) ────────────────────────────────────────
function DoPokedexSearch(dexMode: number, order: number, abcGroup: number, bodyColor: number, type1: number, type2: number): number {
  if (!sPokedexView) return 0;
  const v = sPokedexView;
  CreatePokedexList(dexMode, order);

  let resultsCount = 0;
  for (let i = 0; i < NATIONAL_DEX_COUNT; i++) {
    if (v.pokedexList[i].seen) {
      v.pokedexList[resultsCount] = { ...v.pokedexList[i] };
      resultsCount++;
    }
  }
  v.pokemonListCount = resultsCount;

  // Filter by first letter of the name.
  if (abcGroup !== 0xff) {
    resultsCount = 0;
    for (let i = 0; i < v.pokemonListCount; i++) {
      const species = NationalPokedexNumToSpecies(v.pokedexList[i].dexNum);
      const firstLetter = (gSpeciesNames[species] ?? '')[0] ?? '';
      if (firstLetter && _letterInRange(firstLetter, abcGroup)) {
        v.pokedexList[resultsCount] = { ...v.pokedexList[i] };
        resultsCount++;
      }
    }
    v.pokemonListCount = resultsCount;
  }

  // Filter by body color.
  if (bodyColor !== 0xff) {
    resultsCount = 0;
    for (let i = 0; i < v.pokemonListCount; i++) {
      const species = NationalPokedexNumToSpecies(v.pokedexList[i].dexNum);
      const info = getSpeciesInfo(reverseDecompConstant(species, 'SPECIES_') ?? '');
      if (info && bodyColor === (_BODY_COLOR_INDEX[info.bodyColor] ?? -1)) {
        v.pokedexList[resultsCount] = { ...v.pokedexList[i] };
        resultsCount++;
      }
    }
    v.pokemonListCount = resultsCount;
  }

  // Filter by type(s) — 1:1 : keeps only the OWNED ones.
  if (type1 !== TYPE_NONE || type2 !== TYPE_NONE) {
    if (type1 === TYPE_NONE) { type1 = type2; type2 = TYPE_NONE; }
    resultsCount = 0;
    for (let i = 0; i < v.pokemonListCount; i++) {
      if (!v.pokedexList[i].owned) continue;
      const species = NationalPokedexNumToSpecies(v.pokedexList[i].dexNum);
      const info = getSpeciesInfo(reverseDecompConstant(species, 'SPECIES_') ?? '');
      if (!info) continue;
      const t0 = _TYPE_INDEX[info.types[0]] ?? -1;
      const t1 = _TYPE_INDEX[info.types[1]] ?? -1;
      const match = type2 === TYPE_NONE
        ? (t0 === type1 || t1 === type1)
        : ((t0 === type1 && t1 === type2) || (t0 === type2 && t1 === type1));
      if (match) {
        v.pokedexList[resultsCount] = { ...v.pokedexList[i] };
        resultsCount++;
      }
    }
    v.pokemonListCount = resultsCount;
  }

  if (v.pokemonListCount !== 0) {
    for (let i = v.pokemonListCount; i < NATIONAL_DEX_COUNT; i++) {
      v.pokedexList[i].dexNum = 0xffff;
      v.pokedexList[i].seen = false;
      v.pokedexList[i].owned = false;
    }
  }
  return resultsCount;
}

// ─── LoadSearchMenu (pokedex.c:4738) ─────────────────────────────────────────
function LoadSearchMenu(): number {
  const rt = getRuntime();
  if (!rt) return 0;
  return rt.CreateTask(Task_LoadSearchMenu, 0);
}

// _searchText : resolves a gText key OR a literal (prefix '=' : types).
function _searchText(key: string | null): string {
  if (!key) return '';
  return key.startsWith('=') ? key.slice(1) : getString(key);
}

// 1:1 PrintSearchText (pokedex.c:4744) : colors [TRANSPARENT, DYNAMIC_6, DARK_GRAY].
function PrintSearchText(str: string, x: number, y: number): void {
  const color: [number, number, number] = [TEXT_COLOR_TRANSPARENT, TEXT_DYNAMIC_COLOR_6, TEXT_COLOR_DARK_GRAY];
  AddTextPrinterParameterized4(_searchWindowId, FONT_NORMAL, x, y, 0, 0, color, TEXT_SKIP_DRAW, str);
}

function ClearSearchMenuRect(x: number, y: number, width: number, height: number): void {
  FillWindowPixelRect(_searchWindowId, 0, x, y, width, height);
}

// Task data (pokedex.c:1432-1447) : tTopBarItem=0, tMenuItem=1, cursor/scroll per option
// (see sSearchOptions), tCursorPos=14, tScrollOffset=15.

// ─── Task_LoadSearchMenu (pokedex.c:4776) ────────────────────────────────────
function Task_LoadSearchMenu(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView || !_assets) return;
  switch (rt.gMain.state) {
    default:
    case 0:
      if (rt.gPaletteFade.active) return;
      sPokedexView.currentPage = PAGE_SEARCH;
      ResetBgsAndClearDma3BusyFlags(0);
      InitBgsFromTemplates(0, sSearchMenu_BgTemplate, sSearchMenu_BgTemplate.length);
      // 1:1 SetBgTilemapBuffer(n, AllocZeroed) ×4 → fresh ZERO buffers (A/B lesson).
      for (const n of [0, 1, 2, 3] as const) rt.gba.bg(n).tilemap.fill(0);
      {
        const ids = InitWindows(sSearchMenu_WindowTemplate);
        _searchWindowId = ids[0] ?? 0;
      }
      DeactivateAllTextPrinters();
      PutWindowTilemap(_searchWindowId);
      // DecompressAndLoadBgGfxUsingHeap(3, gPokedexSearchMenu_Gfx, 0x2000, 0, 0) → charBase 0.
      rt.gba.vram.set(_assets.searchMenuTiles, 0 * 0x4000);
      CopyToBgTilemapBuffer(3, !IsNationalPokedexEnabled() ? _assets.searchHoennTilemap : _assets.searchNationalTilemap, 0, 0);
      LoadPalette(_assets.searchMenuPal.subarray(1), BG_PLTT_ID(0) + 1, (4 * 16 - 1) * 2);
      rt.gMain.state = 1;
      break;
    case 1:
      LoadCompressedSpriteSheet({ data: 'gPokedexInterface_Gfx', size: 0x2000, tag: TAG_DEX_INTERFACE });
      LoadSpritePalettes([{ data: 'gPokedexBgHoenn_Pal', tag: TAG_DEX_INTERFACE }]);
      CreateSearchParameterScrollArrows(task.taskId);
      for (let i = 0; i < 16; i++) task.data[i] = 0;
      SetDefaultSearchModeAndOrder(task.taskId);
      HighlightSelectedSearchTopBarItem(SEARCH_TOPBAR_SEARCH);
      PrintSelectedSearchParameters(task.taskId);
      CopyWindowToVram(_searchWindowId, 3 /* COPYWIN_FULL */);
      CopyBgTilemapBufferToVram(1);
      CopyBgTilemapBufferToVram(2);
      CopyBgTilemapBufferToVram(3);
      rt.gMain.state++;
      break;
    case 2:
      BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_BLACK);
      rt.gMain.state++;
      break;
    case 3:
      rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 0);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, 0x40 | 0x1000 /* OBJ_1D_MAP | OBJ_ON */);
      HideBg(0);
      ShowBg(1);
      ShowBg(2);
      ShowBg(3);
      rt.gMain.state++;
      break;
    case 4:
      if (!rt.gPaletteFade.active) {
        task.func = Task_SwitchToSearchMenuTopBar;
        rt.gMain.state = 0;
      }
      break;
  }
}

function FreeSearchWindowAndBgBuffers(): void {
  FreeAllWindowBuffers();
  // Intrinsic tilemap buffers (no manual alloc) → nothing to free.
}

// ─── Top bar (pokedex.c:4867) ────────────────────────────────────────────────
function Task_SwitchToSearchMenuTopBar(task: DecompTask): void {
  HighlightSelectedSearchTopBarItem(task.data[0]);
  PrintSelectedSearchParameters(task.taskId);
  CopyWindowToVram(_searchWindowId, 2 /* COPYWIN_GFX */);
  CopyBgTilemapBufferToVram(3);
  task.func = Task_HandleSearchTopBarInput;
}

function Task_HandleSearchTopBarInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002;
  if (rt.gMain.newKeys & B_BUTTON) {
    PlaySE(SE_PC_OFF);
    task.func = Task_ExitSearch;
    return;
  }
  if (rt.gMain.newKeys & A_BUTTON) {
    switch (task.data[0]) {
      case SEARCH_TOPBAR_SEARCH:
        PlaySE(SE_PIN);
        task.data[1] = SEARCH_NAME;
        task.func = Task_SwitchToSearchMenu;
        break;
      case SEARCH_TOPBAR_SHIFT:
        PlaySE(SE_PIN);
        task.data[1] = SEARCH_ORDER;
        task.func = Task_SwitchToSearchMenu;
        break;
      case SEARCH_TOPBAR_CANCEL:
        PlaySE(SE_PC_OFF);
        task.func = Task_ExitSearch;
        break;
    }
    return;
  }
  if ((rt.gMain.newKeys & DPAD_LEFT) && task.data[0] > SEARCH_TOPBAR_SEARCH) {
    PlaySE(SE_DEX_PAGE);
    task.data[0]--;
    HighlightSelectedSearchTopBarItem(task.data[0]);
    CopyWindowToVram(_searchWindowId, 2);
    CopyBgTilemapBufferToVram(3);
  }
  if ((rt.gMain.newKeys & DPAD_RIGHT) && task.data[0] < SEARCH_TOPBAR_CANCEL) {
    PlaySE(SE_DEX_PAGE);
    task.data[0]++;
    HighlightSelectedSearchTopBarItem(task.data[0]);
    CopyWindowToVram(_searchWindowId, 2);
    CopyBgTilemapBufferToVram(3);
  }
}

// ─── Main search menu (pokedex.c:4922) ────────────────────────────
function Task_SwitchToSearchMenu(task: DecompTask): void {
  HighlightSelectedSearchMenuItem(task.data[0], task.data[1]);
  PrintSelectedSearchParameters(task.taskId);
  CopyWindowToVram(_searchWindowId, 2);
  CopyBgTilemapBufferToVram(3);
  task.func = Task_HandleSearchMenuInput;
}

function Task_HandleSearchMenuInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002;
  let movementMap: readonly (readonly number[])[];
  if (task.data[0] !== SEARCH_TOPBAR_SEARCH)
    movementMap = !IsNationalPokedexEnabled() ? sSearchMovementMap_ShiftHoennDex : sSearchMovementMap_ShiftNatDex;
  else
    movementMap = !IsNationalPokedexEnabled() ? sSearchMovementMap_SearchHoennDex : sSearchMovementMap_SearchNatDex;

  if (rt.gMain.newKeys & B_BUTTON) {
    PlaySE(SE_BALL);
    SetDefaultSearchModeAndOrder(task.taskId);
    task.func = Task_SwitchToSearchMenuTopBar;
    return;
  }
  if (rt.gMain.newKeys & A_BUTTON) {
    if (task.data[1] === SEARCH_OK) {
      if (task.data[0] !== SEARCH_TOPBAR_SEARCH) {
        // SHIFT : applies mode/order and exits (the list reloads with it).
        sPokeBallRotation = 64; // POKEBALL_ROTATION_TOP
        sPokedexView.pokeBallRotationBackup = 64;
        sLastSelectedPokemon = 0;
        sPokedexView.selectedPokemonBackup = 0;
        const sp = _savePokedex();
        sp.mode = GetSearchModeSelection(task.taskId, SEARCH_MODE);
        if (!IsNationalPokedexEnabled()) sp.mode = DEX_MODE_HOENN;
        sPokedexView.dexModeBackup = sp.mode;
        sp.order = GetSearchModeSelection(task.taskId, SEARCH_ORDER);
        sPokedexView.dexOrderBackup = sp.order;
        PlaySE(SE_PC_OFF);
        task.func = Task_ExitSearch;
      } else {
        EraseAndPrintSearchTextBox(getString('gText_SearchingPleaseWait'));
        task.func = Task_StartPokedexSearch;
        PlaySE(SE_DEX_SEARCH);
        CopyWindowToVram(_searchWindowId, 2);
      }
    } else {
      PlaySE(SE_PIN);
      task.func = Task_SelectSearchMenuItem;
    }
    return;
  }

  const move = (dir: number): void => {
    PlaySE(SE_SELECT);
    task.data[1] = movementMap[task.data[1]][dir];
    HighlightSelectedSearchMenuItem(task.data[0], task.data[1]);
    CopyWindowToVram(_searchWindowId, 2);
    CopyBgTilemapBufferToVram(3);
  };
  if ((rt.gMain.newKeys & DPAD_LEFT) && movementMap[task.data[1]][0] !== 0xff) move(0);
  if ((rt.gMain.newKeys & DPAD_RIGHT) && movementMap[task.data[1]][1] !== 0xff) move(1);
  if ((rt.gMain.newKeys & DPAD_UP) && movementMap[task.data[1]][2] !== 0xff) move(2);
  if ((rt.gMain.newKeys & DPAD_DOWN) && movementMap[task.data[1]][3] !== 0xff) move(3);
}

// ─── Launching the search (pokedex.c:5027) ──────────────────────────────
function Task_StartPokedexSearch(task: DecompTask): void {
  const dexMode = GetSearchModeSelection(task.taskId, SEARCH_MODE);
  const order = GetSearchModeSelection(task.taskId, SEARCH_ORDER);
  const abcGroup = GetSearchModeSelection(task.taskId, SEARCH_NAME);
  const bodyColor = GetSearchModeSelection(task.taskId, SEARCH_COLOR);
  const type1 = GetSearchModeSelection(task.taskId, SEARCH_TYPE_LEFT);
  const type2 = GetSearchModeSelection(task.taskId, SEARCH_TYPE_RIGHT);
  DoPokedexSearch(dexMode, order, abcGroup, bodyColor, type1, type2);
  task.func = Task_WaitAndCompleteSearch;
}

function Task_WaitAndCompleteSearch(task: DecompTask): void {
  if (!sPokedexView) return;
  if (!IsSEPlaying()) {
    if (sPokedexView.pokemonListCount !== 0) {
      PlaySE(SE_SUCCESS);
      EraseAndPrintSearchTextBox(getString('gText_SearchCompleted'));
    } else {
      PlaySE(SE_FAILURE);
      EraseAndPrintSearchTextBox(getString('gText_NoMatchingPkmnWereFound'));
    }
    task.func = Task_SearchCompleteWaitForInput;
    CopyWindowToVram(_searchWindowId, 2);
  }
}

function Task_SearchCompleteWaitForInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (rt.gMain.newKeys & 0x0001 /* A */) {
    if (sPokedexView.pokemonListCount !== 0) {
      // Back to the list with the results.
      sPokedexView.screenSwitchState = 1;
      sPokedexView.dexMode = GetSearchModeSelection(task.taskId, SEARCH_MODE);
      sPokedexView.dexOrder = GetSearchModeSelection(task.taskId, SEARCH_ORDER);
      task.func = Task_ExitSearch;
      PlaySE(SE_PC_OFF);
    } else {
      task.func = Task_SwitchToSearchMenu;
      PlaySE(SE_BALL);
    }
  }
}

// ─── Selecting a parameter (right column) (pokedex.c:5081) ───────────
function Task_SelectSearchMenuItem(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  DrawOrEraseSearchParameterBox(false);
  const menuItem = task.data[1];
  const cursorPos = task.data[sSearchOptions[menuItem].taskDataCursorPos];
  const scrollOffset = task.data[sSearchOptions[menuItem].taskDataScrollOffset];
  task.data[14] = cursorPos;
  task.data[15] = scrollOffset;
  PrintSearchParameterText(task.taskId);
  PrintSelectorArrow(cursorPos);
  task.func = Task_HandleSearchParameterInput;
  CopyWindowToVram(_searchWindowId, 2);
  CopyBgTilemapBufferToVram(3);
}

function Task_HandleSearchParameterInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002;
  const menuItem = task.data[1];
  const texts = sSearchOptions[menuItem].texts;
  const cpIdx = sSearchOptions[menuItem].taskDataCursorPos;
  const soIdx = sSearchOptions[menuItem].taskDataScrollOffset;
  const maxOption = sSearchOptions[menuItem].numOptions - 1;
  if (rt.gMain.newKeys & A_BUTTON) {
    PlaySE(SE_PIN);
    ClearSearchParameterBoxText();
    DrawOrEraseSearchParameterBox(true);
    task.func = Task_SwitchToSearchMenu;
    CopyWindowToVram(_searchWindowId, 2);
    CopyBgTilemapBufferToVram(3);
    return;
  }
  if (rt.gMain.newKeys & B_BUTTON) {
    PlaySE(SE_BALL);
    ClearSearchParameterBoxText();
    DrawOrEraseSearchParameterBox(true);
    task.data[cpIdx] = task.data[14];
    task.data[soIdx] = task.data[15];
    task.func = Task_SwitchToSearchMenu;
    CopyWindowToVram(_searchWindowId, 2);
    CopyBgTilemapBufferToVram(3);
    return;
  }
  let moved = false;
  if (rt.gMain.newAndRepeatedKeys & DPAD_UP) {
    if (task.data[cpIdx] !== 0) {
      EraseSelectorArrow(task.data[cpIdx]);
      task.data[cpIdx]--;
      PrintSelectorArrow(task.data[cpIdx]);
      moved = true;
    } else if (task.data[soIdx] !== 0) {
      task.data[soIdx]--;
      PrintSearchParameterText(task.taskId);
      PrintSelectorArrow(task.data[cpIdx]);
      moved = true;
    }
    if (moved) {
      PlaySE(SE_SELECT);
      EraseAndPrintSearchTextBox(_searchText(texts[task.data[cpIdx] + task.data[soIdx]].description));
      CopyWindowToVram(_searchWindowId, 2);
    }
    return;
  }
  if (rt.gMain.newAndRepeatedKeys & DPAD_DOWN) {
    if (task.data[cpIdx] < MAX_SEARCH_PARAM_CURSOR_POS && task.data[cpIdx] < maxOption) {
      EraseSelectorArrow(task.data[cpIdx]);
      task.data[cpIdx]++;
      PrintSelectorArrow(task.data[cpIdx]);
      moved = true;
    } else if (maxOption > MAX_SEARCH_PARAM_CURSOR_POS && task.data[soIdx] < maxOption - MAX_SEARCH_PARAM_CURSOR_POS) {
      task.data[soIdx]++;
      PrintSearchParameterText(task.taskId);
      PrintSelectorArrow(5);
      moved = true;
    }
    if (moved) {
      PlaySE(SE_SELECT);
      EraseAndPrintSearchTextBox(_searchText(texts[task.data[cpIdx] + task.data[soIdx]].description));
      CopyWindowToVram(_searchWindowId, 2);
    }
    return;
  }
}

// ─── Exiting the search (pokedex.c:5196) ─────────────────────────────────
function Task_ExitSearch(task: DecompTask): void {
  BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
  task.func = Task_ExitSearchWaitForFade;
}

function Task_ExitSearchWaitForFade(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!rt.gPaletteFade.active) {
    FreeSearchWindowAndBgBuffers();
    rt.DestroyTask(task.taskId);
  }
}

// ─── Highlights (tilemap BG3, bits palette) (pokedex.c:5210) ─────────────────
function SetSearchRectHighlight(flags: number, x: number, y: number, width: number): void {
  const buf = GetBgTilemapBuffer(3);
  if (!buf) return;
  for (let i = 0; i < width; i++) {
    for (const dy of [0, 1]) {
      const idx = (y + dy) * 32 + x + i;
      buf[idx] = (buf[idx] & 0x0fff) | (flags << 12);
    }
  }
}

const SEARCH_TOPBAR_COUNT = 3;
const SEARCH_BG_TYPE_TITLE = SEARCH_COUNT + SEARCH_TOPBAR_COUNT;

function DrawSearchMenuItemBgHighlight(searchBg: number, unselected: boolean, disabled: boolean): void {
  const highlightFlags = (unselected ? 1 : 0) | ((disabled ? 1 : 0) << 1);
  switch (searchBg) {
    case SEARCH_TOPBAR_SEARCH:
    case SEARCH_TOPBAR_SHIFT:
    case SEARCH_TOPBAR_CANCEL: {
      const it = sSearchMenuTopBarItems[searchBg];
      SetSearchRectHighlight(highlightFlags, it.highlightX, it.highlightY, it.highlightWidth);
      break;
    }
    case SEARCH_NAME + SEARCH_TOPBAR_COUNT:
    case SEARCH_COLOR + SEARCH_TOPBAR_COUNT:
    case SEARCH_ORDER + SEARCH_TOPBAR_COUNT:
    case SEARCH_MODE + SEARCH_TOPBAR_COUNT: {
      const it = sSearchMenuItems[searchBg - SEARCH_TOPBAR_COUNT];
      SetSearchRectHighlight(highlightFlags, it.titleBgX, it.titleBgY, it.titleBgWidth);
      SetSearchRectHighlight(highlightFlags, it.selectionBgX, it.selectionBgY, it.selectionBgWidth);
      break;
    }
    case SEARCH_TYPE_LEFT + SEARCH_TOPBAR_COUNT:
    case SEARCH_TYPE_RIGHT + SEARCH_TOPBAR_COUNT: {
      const it = sSearchMenuItems[searchBg - SEARCH_TOPBAR_COUNT];
      SetSearchRectHighlight(highlightFlags, it.selectionBgX, it.selectionBgY, it.selectionBgWidth);
      break;
    }
    case SEARCH_BG_TYPE_TITLE: {
      const it = sSearchMenuItems[SEARCH_TYPE_LEFT];
      SetSearchRectHighlight(highlightFlags, it.titleBgX, it.titleBgY, it.titleBgWidth);
      break;
    }
    case SEARCH_OK + SEARCH_TOPBAR_COUNT: {
      const it = sSearchMenuItems[SEARCH_OK];
      if (!IsNationalPokedexEnabled())
        SetSearchRectHighlight(highlightFlags, it.titleBgX, it.titleBgY - 2, it.titleBgWidth);
      else
        SetSearchRectHighlight(highlightFlags, it.titleBgX, it.titleBgY, it.titleBgWidth);
      break;
    }
  }
}

function SetInitialSearchMenuBgHighlights(topBarItem: number): void {
  const B = SEARCH_TOPBAR_COUNT;
  switch (topBarItem) {
    case SEARCH_TOPBAR_SEARCH:
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_SEARCH, false, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_SHIFT, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_CANCEL, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_NAME + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_COLOR + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_BG_TYPE_TITLE, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_LEFT + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_RIGHT + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_ORDER + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_MODE + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_OK + B, true, false);
      break;
    case SEARCH_TOPBAR_SHIFT:
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_SEARCH, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_SHIFT, false, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_CANCEL, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_NAME + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_COLOR + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_BG_TYPE_TITLE, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_LEFT + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_RIGHT + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_ORDER + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_MODE + B, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_OK + B, true, false);
      break;
    case SEARCH_TOPBAR_CANCEL:
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_SEARCH, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_SHIFT, true, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TOPBAR_CANCEL, false, false);
      DrawSearchMenuItemBgHighlight(SEARCH_NAME + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_COLOR + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_BG_TYPE_TITLE, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_LEFT + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_RIGHT + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_ORDER + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_MODE + B, true, true);
      DrawSearchMenuItemBgHighlight(SEARCH_OK + B, true, true);
      break;
  }
}

function HighlightSelectedSearchTopBarItem(topBarItem: number): void {
  SetInitialSearchMenuBgHighlights(topBarItem);
  EraseAndPrintSearchTextBox(_searchText(sSearchMenuTopBarItems[topBarItem].description));
}

function HighlightSelectedSearchMenuItem(topBarItem: number, menuItem: number): void {
  SetInitialSearchMenuBgHighlights(topBarItem);
  const B = SEARCH_TOPBAR_COUNT;
  switch (menuItem) {
    case SEARCH_NAME:
      DrawSearchMenuItemBgHighlight(SEARCH_NAME + B, false, false);
      break;
    case SEARCH_COLOR:
      DrawSearchMenuItemBgHighlight(SEARCH_COLOR + B, false, false);
      break;
    case SEARCH_TYPE_LEFT:
      DrawSearchMenuItemBgHighlight(SEARCH_BG_TYPE_TITLE, false, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_LEFT + B, false, false);
      break;
    case SEARCH_TYPE_RIGHT:
      DrawSearchMenuItemBgHighlight(SEARCH_BG_TYPE_TITLE, false, false);
      DrawSearchMenuItemBgHighlight(SEARCH_TYPE_RIGHT + B, false, false);
      break;
    case SEARCH_ORDER:
      DrawSearchMenuItemBgHighlight(SEARCH_ORDER + B, false, false);
      break;
    case SEARCH_MODE:
      DrawSearchMenuItemBgHighlight(SEARCH_MODE + B, false, false);
      break;
    case SEARCH_OK:
      DrawSearchMenuItemBgHighlight(SEARCH_OK + B, false, false);
      break;
  }
  EraseAndPrintSearchTextBox(_searchText(sSearchMenuItems[menuItem].description));
}

// 1:1 PrintSelectedSearchParameters (pokedex.c:5356).
function PrintSelectedSearchParameters(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const t = rt.gTasks[taskId];
  ClearSearchMenuRect(40, 16, 96, 80);
  let id = t.data[6] + t.data[7];
  PrintSearchText(_searchText(sDexSearchNameOptions[id].title), 0x2d, 0x11);
  id = t.data[8] + t.data[9];
  PrintSearchText(_searchText(sDexSearchColorOptions[id].title), 0x2d, 0x21);
  id = t.data[10] + t.data[11];
  PrintSearchText(_searchText(sDexSearchTypeOptions[id].title), 0x2d, 0x31);
  id = t.data[12] + t.data[13];
  PrintSearchText(_searchText(sDexSearchTypeOptions[id].title), 0x5d, 0x31);
  id = t.data[4] + t.data[5];
  PrintSearchText(_searchText(sDexOrderOptions[id].title), 0x2d, 0x41);
  if (IsNationalPokedexEnabled()) {
    id = t.data[2] + t.data[3];
    PrintSearchText(_searchText(sDexModeOptions[id].title), 0x2d, 0x51);
  }
}

// 1:1 DrawOrEraseSearchParameterBox (pokedex.c:5385) : frame tilemap BG3 cols 17-30.
function DrawOrEraseSearchParameterBox(erase: boolean): void {
  const buf = GetBgTilemapBuffer(3);
  if (!buf) return;
  if (!erase) {
    buf[0x11] = 0xc0b;
    for (let i = 0x12; i < 0x1f; i++) buf[i] = 0x80d;
    for (let j = 1; j < 13; j++) {
      buf[0x11 + j * 32] = 0x40a;
      for (let i = 0x12; i < 0x1f; i++) buf[j * 32 + i] = 2;
    }
    buf[0x1b1] = 0x40b;
    for (let i = 0x12; i < 0x1f; i++) buf[0x1a0 + i] = 0xd;
  } else {
    for (let j = 0; j < 14; j++) {
      for (let i = 0x11; i < 0x1e; i++) buf[j * 32 + i] = 0x4f;
    }
  }
}

// 1:1 PrintSearchParameterText (pokedex.c:5420).
function PrintSearchParameterText(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const t = rt.gTasks[taskId];
  const menuItem = t.data[1];
  const texts = sSearchOptions[menuItem].texts;
  const cursorPos = t.data[sSearchOptions[menuItem].taskDataCursorPos];
  const scrollOffset = t.data[sSearchOptions[menuItem].taskDataScrollOffset];
  ClearSearchParameterBoxText();
  for (let i = 0, j = scrollOffset; i < MAX_SEARCH_PARAM_ON_SCREEN && texts[j].title !== null; i++, j++)
    PrintSearchParameterTitle(i, _searchText(texts[j].title));
  EraseAndPrintSearchTextBox(_searchText(texts[cursorPos + scrollOffset].description));
}

// 1:1 GetSearchModeSelection (pokedex.c:5436).
function GetSearchModeSelection(taskId: number, option: number): number {
  const rt = getRuntime();
  if (!rt) return 0;
  const t = rt.gTasks[taskId];
  const id = t.data[sSearchOptions[option].taskDataCursorPos] + t.data[sSearchOptions[option].taskDataScrollOffset];
  switch (option) {
    default:
      return 0;
    case SEARCH_MODE:
      return sPokedexModes[id];
    case SEARCH_ORDER:
      return sOrderOptions[id];
    case SEARCH_NAME:
      return id === 0 ? 0xff : id;
    case SEARCH_COLOR:
      return id === 0 ? 0xff : id - 1;
    case SEARCH_TYPE_LEFT:
    case SEARCH_TYPE_RIGHT:
      return sDexSearchTypeIds[id];
  }
}

// 1:1 SetDefaultSearchModeAndOrder (pokedex.c:5465).
function SetDefaultSearchModeAndOrder(taskId: number): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  const t = rt.gTasks[taskId];
  t.data[2] = sPokedexView.dexModeBackup === DEX_MODE_NATIONAL ? DEX_MODE_NATIONAL : DEX_MODE_HOENN;   // tCursorPos_Mode
  const o = sPokedexView.dexOrderBackup;
  t.data[4] = (o >= ORDER_NUMERICAL && o <= ORDER_SMALLEST) ? o : ORDER_NUMERICAL;                     // tCursorPos_Order
}

function SearchParamCantScrollUp(taskId: number): boolean {
  const rt = getRuntime();
  if (!rt) return true;
  const t = rt.gTasks[taskId];
  const menuItem = t.data[1];
  const scrollOffset = t.data[sSearchOptions[menuItem].taskDataScrollOffset];
  const lastOption = sSearchOptions[menuItem].numOptions - 1;
  return !(lastOption > MAX_SEARCH_PARAM_CURSOR_POS && scrollOffset !== 0);
}

function SearchParamCantScrollDown(taskId: number): boolean {
  const rt = getRuntime();
  if (!rt) return true;
  const t = rt.gTasks[taskId];
  const menuItem = t.data[1];
  const scrollOffset = t.data[sSearchOptions[menuItem].taskDataScrollOffset];
  const lastOption = sSearchOptions[menuItem].numOptions - 1;
  return !(lastOption > MAX_SEARCH_PARAM_CURSOR_POS && scrollOffset < lastOption - MAX_SEARCH_PARAM_CURSOR_POS);
}

// 1:1 SpriteCB_SearchParameterScrollArrow (pokedex.c:5527) : visible during the scroll
// of a parameter only, oscillation gSineTable/128. data[0]=taskId, data[1]=isDown.
function SpriteCB_SearchParameterScrollArrow(sprite: DecompSprite): void {
  const rt = getRuntime();
  if (!rt) return;
  const tk = rt.gTasks[sprite.data[0]];
  if (tk && tk.isActive && tk.func === Task_HandleSearchParameterInput) {
    if (sprite.data[1] /* isDownArrow */)
      sprite.invisible = SearchParamCantScrollDown(sprite.data[0]);
    else
      sprite.invisible = SearchParamCantScrollUp(sprite.data[0]);
    const val = (sprite.data[2] + sprite.data[1] * 128) & 0xff;
    sprite.y2 = Math.trunc(gSineTable[val] / 128);
    sprite.data[2] = (sprite.data[2] + 8) & 0xffff;
  } else {
    sprite.invisible = true;
  }
}

// 1:1 CreateSearchParameterScrollArrows (pokedex.c:5556).
function CreateSearchParameterScrollArrows(taskId: number): void {
  const rt = getRuntime();
  if (!rt) return;
  let id = CreateSprite(sScrollArrowSpriteTemplate, 184, 4, 0);
  { const s = rt.gSprites[id]; if (s) { s.data[0] = taskId; s.data[1] = 0; s.callback = SpriteCB_SearchParameterScrollArrow as unknown as typeof s.callback; } }
  id = CreateSprite(sScrollArrowSpriteTemplate, 184, 108, 0);
  { const s = rt.gSprites[id]; if (s) { s.data[0] = taskId; s.data[1] = 1; s.callback = SpriteCB_SearchParameterScrollArrow as unknown as typeof s.callback; } }
  rt.StartSpriteAnim(id, 1);   // vFlip via anim 1 (port's flip adaptation, cf. sScrollArrowSpriteTemplate)
}

// 1:1 text helpers (pokedex.c:5581-5605).
function EraseAndPrintSearchTextBox(str: string): void {
  ClearSearchMenuRect(8, 120, 224, 32);
  PrintSearchText(str, 8, 121);
}

function EraseSelectorArrow(y: number): void {
  ClearSearchMenuRect(144, y * 16 + 8, 8, 16);
}

function PrintSelectorArrow(y: number): void {
  PrintSearchText(getString('gText_SelectorArrow'), 144, y * 16 + 9);
}

function PrintSearchParameterTitle(y: number, str: string): void {
  PrintSearchText(str, 152, y * 16 + 9);
}

function ClearSearchParameterBoxText(): void {
  ClearSearchMenuRect(144, 8, 96, 96);
}

// ─── Back from search → main list or results (pokedex.c:1830) ─
function Task_WaitForExitSearch(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (!rt.gTasks[task.data[0]].isActive) {
    ClearMonSprites();
    if (sPokedexView.screenSwitchState !== 0) {
      // The search produced results.
      sPokedexView.selectedPokemon = 0;
      sPokedexView.pokeBallRotation = 64; // POKEBALL_ROTATION_TOP
      _dexInitSpritesDone = false;
      task.func = Task_OpenSearchResults;
    } else {
      // Cancelled : restores the previous state.
      sPokedexView.pokeBallRotation = sPokedexView.pokeBallRotationBackup;
      sPokedexView.selectedPokemon = sPokedexView.selectedPokemonBackup;
      sPokedexView.dexMode = sPokedexView.dexModeBackup;
      if (!IsNationalPokedexEnabled()) sPokedexView.dexMode = DEX_MODE_HOENN;
      sPokedexView.dexOrder = sPokedexView.dexOrderBackup;
      _dexInitSpritesDone = false;
      task.func = Task_OpenPokedexMainPage;
    }
  }
}

// ─── Search results screen (pokedex.c:1874) ───────────────────────
function Task_OpenSearchResults(task: DecompTask): void {
  if (!sPokedexView) return;
  sPokedexView.isSearchResults = true;
  if (LoadPokedexListPage(PAGE_SEARCH_RESULTS))
    task.func = Task_HandleSearchResultsInput;
}

function Task_HandleSearchResultsInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, sPokedexView.menuY);
  if (sPokedexView.menuY) {
    sPokedexView.menuY -= 8;
    return;
  }
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002, SELECT_BUTTON = 0x0004, START_BUTTON = 0x0008;
  if ((rt.gMain.newKeys & A_BUTTON) && sPokedexView.pokedexList[sPokedexView.selectedPokemon].seen) {
    UpdateSelectedMonSpriteId();
    const monSprite = rt.gSprites[sPokedexView.selectedMonSpriteId];
    const palSlot = monSprite ? monSprite.data[1] : 0;
    if (monSprite) monSprite.callback = SpriteCB_MoveMonForInfoScreen as unknown as typeof monSprite.callback;
    BeginNormalPaletteFade((~(1 << (palSlot + 16))) >>> 0, 0, 0, 0x10, RGB_BLACK);
    task.func = Task_OpenSearchResultsInfoScreenAfterMonMovement;
    PlaySE(SE_PIN);
    FreeWindowAndBgBuffers();
  } else if (rt.gMain.newKeys & START_BUTTON) {
    sPokedexView.menuY = 0;
    sPokedexView.menuIsOpen = true;
    sPokedexView.menuCursorPos = 0;
    task.func = Task_HandleSearchResultsStartMenuInput;
    PlaySE(SE_SELECT);
  } else if (rt.gMain.newKeys & SELECT_BUTTON) {
    BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
    task.data[0] = LoadSearchMenu();
    sPokedexView.screenSwitchState = 0;
    task.func = Task_WaitForExitSearch;
    PlaySE(SE_PC_LOGIN);
    FreeWindowAndBgBuffers();
  } else if (rt.gMain.newKeys & B_BUTTON) {
    BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
    task.func = Task_ReturnToPokedexFromSearchResults;
    PlaySE(SE_PC_OFF);
  } else {
    sPokedexView.selectedPokemon = TryDoPokedexScroll(sPokedexView.selectedPokemon, 0xe);
    if (sPokedexView.scrollTimer) task.func = Task_WaitForSearchResultsScroll;
  }
}

function Task_WaitForSearchResultsScroll(task: DecompTask): void {
  if (!sPokedexView) return;
  if (UpdateDexListScroll(sPokedexView.scrollDirection, sPokedexView.scrollMonIncrement, sPokedexView.maxScrollTimer))
    task.func = Task_HandleSearchResultsInput;
}

function Task_HandleSearchResultsStartMenuInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, sPokedexView.menuY);
  if (sPokedexView.menuY !== 96) {
    sPokedexView.menuY += 8;
    return;
  }
  const A_BUTTON = 0x0001, B_BUTTON = 0x0002, START_BUTTON = 0x0008;
  if (rt.gMain.newKeys & A_BUTTON) {
    switch (sPokedexView.menuCursorPos) {
      case 0: // BACK TO LIST
      default:
        rt.gMain.newKeys |= START_BUTTON;
        break;
      case 1: // TOP OF LIST
        sPokedexView.selectedPokemon = 0;
        sPokedexView.pokeBallRotation = 64;
        ClearMonSprites();
        CreateMonSpritesAtPos(sPokedexView.selectedPokemon, 0xe);
        rt.gMain.newKeys |= START_BUTTON;
        break;
      case 2: // END OF LIST
        sPokedexView.selectedPokemon = sPokedexView.pokemonListCount - 1;
        sPokedexView.pokeBallRotation = sPokedexView.pokemonListCount * 16 + 48;
        ClearMonSprites();
        CreateMonSpritesAtPos(sPokedexView.selectedPokemon, 0xe);
        rt.gMain.newKeys |= START_BUTTON;
        break;
      case 3: // BACK TO POKéDEX
        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
        task.func = Task_ReturnToPokedexFromSearchResults;
        PlaySE(SE_TRUCK_DOOR);
        break;
      case 4: // CLOSE POKéDEX
        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
        task.func = Task_ClosePokedexFromSearchResultsStartMenu;
        PlaySE(SE_PC_OFF);
        break;
    }
  }
  if (rt.gMain.newKeys & (START_BUTTON | B_BUTTON)) {
    sPokedexView.menuIsOpen = false;
    task.func = Task_HandleSearchResultsInput;
    PlaySE(SE_SELECT);
  } else if ((rt.gMain.newAndRepeatedKeys & DPAD_UP) && sPokedexView.menuCursorPos) {
    sPokedexView.menuCursorPos--;
    PlaySE(SE_SELECT);
  } else if ((rt.gMain.newAndRepeatedKeys & DPAD_DOWN) && sPokedexView.menuCursorPos < 4) {
    sPokedexView.menuCursorPos++;
    PlaySE(SE_SELECT);
  }
}

function Task_OpenSearchResultsInfoScreenAfterMonMovement(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  const s = rt.gSprites[sPokedexView.selectedMonSpriteId];
  if (s && s.x === MON_PAGE_X && s.y === MON_PAGE_Y) {
    sPokedexView.currentPageBackup = sPokedexView.currentPage;
    task.data[0] = LoadInfoScreen(sPokedexView.pokedexList[sPokedexView.selectedPokemon], sPokedexView.selectedMonSpriteId);
    sPokedexView.selectedMonSpriteId = 0xffff;   // 1:1 : -1
    task.func = Task_WaitForExitSearchResultsInfoScreen;
  }
}

function Task_WaitForExitSearchResultsInfoScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (rt.gTasks[task.data[0]].isActive) {
    if (sPokedexView.currentPage === PAGE_INFO && !IsInfoScreenScrolling(task.data[0]) && TryDoInfoScreenScroll())
      StartInfoScreenScroll(sPokedexView.pokedexList[sPokedexView.selectedPokemon], task.data[0]);
  } else {
    // Exit : back to the results.
    _dexInitSpritesDone = false;
    task.func = Task_OpenSearchResults;
  }
}

function Task_ReturnToPokedexFromSearchResults(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (!rt.gPaletteFade.active) {
    sPokedexView.pokeBallRotation = sPokedexView.pokeBallRotationBackup;
    sPokedexView.selectedPokemon = sPokedexView.selectedPokemonBackup;
    sPokedexView.dexMode = sPokedexView.dexModeBackup;
    if (!IsNationalPokedexEnabled()) sPokedexView.dexMode = DEX_MODE_HOENN;
    sPokedexView.dexOrder = sPokedexView.dexOrderBackup;
    _dexInitSpritesDone = false;
    task.func = Task_OpenPokedexMainPage;
    ClearMonSprites();
    FreeWindowAndBgBuffers();
  }
}

function Task_ClosePokedexFromSearchResultsStartMenu(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !sPokedexView) return;
  if (!rt.gPaletteFade.active) {
    sPokedexView.pokeBallRotation = sPokedexView.pokeBallRotationBackup;
    sPokedexView.selectedPokemon = sPokedexView.selectedPokemonBackup;
    sPokedexView.dexMode = sPokedexView.dexModeBackup;
    if (!IsNationalPokedexEnabled()) sPokedexView.dexMode = DEX_MODE_HOENN;
    sPokedexView.dexOrder = sPokedexView.dexOrderBackup;
    task.func = Task_ClosePokedex;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Entry — start menu wiring (1:1 StartMenuPokedexCallback : CB2 swap).
// ════════════════════════════════════════════════════════════════════════════
let _isOpen = false;
export function IsPokedexScreenOpen(): boolean { return _isOpen; }

/** Opens the Pokédex on full-screen CB2 (replaces the overlay).
 *  1:1 decomp `StartMenuPokedexCallback` (start_menu.c:639) : SetMainCallback2(
 *  CB2_OpenPokedex), return via gMain.savedCallback. */
export function OpenPokedexFromStartMenu(): void {
  const rt = getRuntime();
  if (!rt) return;
  _isOpen = true;
  _bgReady = false;
  rt.gMain.savedCallback = CB2_ReturnToFieldWithOpenMenu_Manual;
  rt.SetMainCallback2(CB2_OpenPokedex);
}

// ════════════════════════════════════════════════════════════════════════════
// "New species registered" page after capture (pokedex.c:3940-4118).
// Called DURING battle (Cmd_displaydexinfo 0xF2) : task above
// BattleMainCB2 (the CB2 does not change) — the screen mounts over the battle
// video, then the Cmd rebuilds the battle video on exit.
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp `sNewEntryInfoScreen_BgTemplate` (pokedex.c:956).
const sNewEntryInfoScreen_BgTemplate: BgTemplate[] = [
  { bg: 2, charBaseIndex: 2, mapBaseIndex: 14, screenSize: 0, paletteMode: 0, priority: 2, baseTile: 0 },
  { bg: 3, charBaseIndex: 1, mapBaseIndex: 15, screenSize: 0, paletteMode: 0, priority: 3, baseTile: 0 },
];
// 1:1 decomp `sNewEntryInfoScreen_WindowTemplates` (pokedex.c:978) — same ids
// WIN_INFO(0)/WIN_FOOTPRINT(1) as the info screen.
const sNewEntryInfoScreen_WindowTemplates: WindowTemplate[] = [
  /* WIN_INFO      */ { bg: 2, tilemapLeft: 0,  tilemapTop: 0, width: 32, height: 20, paletteNum: 0,  baseBlock: 1 },
  /* WIN_FOOTPRINT */ { bg: 2, tilemapLeft: 25, tilemapTop: 8, width: 2,  height: 2,  paletteNum: 15, baseBlock: 641 },
];

/** = gPokedexVBlankCB (pokedex.c) : battle VBlank saved during the page. */
let _newEntrySavedVBlankCB: (() => void) | null = null;
let _newEntryMonPicPending = 0;
let _newEntryMonPal: Uint16Array | null = null;

// Async preload of the mon pic (the C decompresses the ROM synchronously) —
// feeds the sync substrate of CreateMonPicSprite_Affine ; gate at case 4.
function _preloadNewEntryMonPic(dexNum: number): void {
  const species = NationalPokedexNumToSpecies(dexNum);
  const enumName = reverseDecompConstant(species, 'SPECIES_') ?? 'SPECIES_NONE';
  const folder = enumName.replace('SPECIES_', '').toLowerCase();
  _newEntryMonPicPending++;
  void (async () => {
    try {
      const [front, pal] = await Promise.all([
        loadIndexedPngStrict(`/decomp/em/pokemon/${folder}/front.png`, 4),
        loadGbaPal(`/decomp/em/pokemon/${folder}/normal.pal`),
      ]);
      _newEntryMonPal = pal.subarray(0, 16);
      _registerMonPicSubstrate(enumName, front.charData, _newEntryMonPal);
    } catch (e) { console.warn('[pokedex] new-entry mon pic preload failed', enumName, e); }
  })().finally(() => { _newEntryMonPicPending--; });
}

/** 1:1 decomp `CreateMonSpriteFromNationalDexNumber(nationalNum, x, y, paletteSlot)`
 *  (pokedex.c) : NationalPokedexNumToSpecies → CreateMonPicSprite_HandleDeoxys(
 *  species, SHINY_ODDS, 0, TRUE=MON_PIC_AFFINE_FRONT, x, y, paletteSlot, TAG_NONE). */
export function CreateMonSpriteFromNationalDexNumber(dexNum: number, x: number, y: number, paletteSlot: number): number {
  const species = NationalPokedexNumToSpecies(dexNum);
  const enumName = reverseDecompConstant(species, 'SPECIES_') ?? 'SPECIES_NONE';
  return CreateMonPicSprite_Affine(enumName, 8 /* SHINY_ODDS */, 0, MON_PIC_AFFINE_FRONT, x, y, paletteSlot, 0xFFFF /* TAG_NONE */);
}

// #define tState data[0] · tDexNum data[1] · tPalTimer data[2] · tMonSpriteId data[3]
// · tOtIdLo/Hi data[12]/[13] · tPersonalityLo/Hi data[14]/[15] (pokedex.c:3953).

/** 1:1 decomp `DisplayCaughtMonDexPage(dexNum, otId, personality)` (pokedex.c:3961). */
export function DisplayCaughtMonDexPage(dexNum: number, otId: number, personality: number): number {
  const rt = getRuntime();
  if (!rt) return 0;
  const taskId = rt.CreateTask(Task_DisplayCaughtMonDexPage, 0);
  const t = rt.gTasks[taskId];
  t.data[0] = 0;
  t.data[1] = dexNum;
  t.data[12] = otId & 0xffff;
  t.data[13] = (otId >>> 16) & 0xffff;
  t.data[14] = personality & 0xffff;
  t.data[15] = (personality >>> 16) & 0xffff;
  // Async preloads of the port (the C reads the ROM synchronously) : dex assets +
  // footprint (gates case 1) + mon pic (gate case 4).
  if (!_assets) void _loadAssets();
  _loadFootprint(dexNum);
  _preloadNewEntryMonPic(dexNum);
  return taskId;
}

/** 1:1 decomp `Task_DisplayCaughtMonDexPage` (pokedex.c:3974) — states 0..6. */
function Task_DisplayCaughtMonDexPage(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const dexNum = task.data[1];
  switch (task.data[0]) {
    case 0:
    default:
      if (!rt.gPaletteFade.active) {
        // 1:1 : gPokedexVBlankCB = gMain.vblankCallback ; SetVBlankCallback(NULL).
        _newEntrySavedVBlankCB = (rt.gMain.vblankCallback as (() => void) | null) ?? null;
        rt.SetVBlankCallback(null);
        // OBJ absent from the mask → ResetSpriteData + FreeAllSpritePalettes : the sprites
        // of the battle die here (1:1 ROM : no more healthbox during/after the page).
        ResetOtherVideoRegisters(DISPCNT_BG0_ON);
        ResetBgsAndClearDma3BusyFlags(0);
        InitBgsFromTemplates(0, sNewEntryInfoScreen_BgTemplate, sNewEntryInfoScreen_BgTemplate.length);
        // 1:1 SetBgTilemapBuffer(3/2, AllocZeroed(BG_SCREEN_SIZE)) : FRESH
        // ZERO tilemaps (our buffers are intrinsic/shared → equivalent = fill(0)).
        rt.gba.bg(2).tilemap.fill(0);
        rt.gba.bg(3).tilemap.fill(0);
        InitWindows(sNewEntryInfoScreen_WindowTemplates);
        DeactivateAllTextPrinters();
        task.data[0] = 1;
      }
      break;
    case 1:
      if (!_assets || !_footprintReady) break;   // port's async gates
      // 1:1 DecompressAndLoadBgGfxUsingHeap(3, gPokedexMenu_Gfx, 0x2000, 0, 0) —
      // BG3 charBaseIndex=1 → tiles at VRAM 0x4000.
      rt.gba.vram.set(_assets.menuTiles, 0x4000);
      CopyToBgTilemapBuffer(3, _assets.infoScreenTilemap, 0, 0);
      FillWindowPixelBuffer(WIN_INFO, 0 /* PIXEL_FILL(0) */);
      PutWindowTilemap(WIN_INFO);
      PutWindowTilemap(WIN_FOOTPRINT);
      DrawFootprint(WIN_FOOTPRINT, dexNum);
      CopyWindowToVram(WIN_FOOTPRINT, 2 /* COPYWIN_GFX */);
      // 1:1 ResetPaletteFade() : fade already inactive here (the Cmd waited for the end of the
      // fade-out before creating the task) — nothing to clean up here.
      LoadPokedexBgPalette(false);
      task.data[0]++;
      break;
    case 2:
      task.data[0]++;
      break;
    case 3:
      // 1:1 : PrintMonInfo(dexNum, IsNationalPokedexEnabled(), owned=1, newEntry=1).
      PrintMonInfo(dexNum, IsNationalPokedexEnabled() ? 1 : 0, 1, 1);
      CopyWindowToVram(WIN_INFO, 3 /* COPYWIN_FULL */);
      CopyBgTilemapBufferToVram(2);
      CopyBgTilemapBufferToVram(3);
      task.data[0]++;
      break;
    case 4: {
      if (_newEntryMonPicPending > 0) break;   // gate async pic (sync substrate next)
      const spriteId = CreateMonSpriteFromNationalDexNumber(dexNum, MON_PAGE_X, MON_PAGE_Y, 0);
      if (spriteId !== 0xFFFF) {
        const s = rt.gSprites[spriteId];
        const oamIdx = (s as unknown as { oamIndex?: number })?.oamIndex;
        if (oamIdx !== undefined && rt.gba.oam[oamIdx]) rt.gba.oam[oamIdx].priority = 0;
      }
      BeginNormalPaletteFade(0xFFFFFFFF, 0, 16, 0, RGB_BLACK);   // fade IN
      rt.SetVBlankCallback(_newEntrySavedVBlankCB);
      task.data[3] = spriteId;
      task.data[0]++;
      break;
    }
    case 5:
      rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 0);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, 0x1040 /* DISPCNT_OBJ_1D_MAP | DISPCNT_OBJ_ON */);
      ShowBg(2);
      ShowBg(3);
      task.data[0]++;
      break;
    case 6:
      if (!rt.gPaletteFade.active) {
        // 1:1 pokedex.c:4039 : PlayCry_Normal(NationalPokedexNumToSpecies(dexNum), 0).
        PlayCry_Normal(NationalPokedexNumToSpecies(dexNum), 0);
        task.data[2] = 0;
        task.func = Task_HandleCaughtMonPageInput;
      }
      break;
  }
}

/** 1:1 decomp `Task_HandleCaughtMonPageInput` (pokedex.c:4048) : A/B → fade out
 *  BG-only + the mon SLIDES toward the center (it stays displayed for the yes/no nickname,
 *  1:1) ; otherwise flicker of the "caught" color (BG3 palette 1..7, alternating
 *  every 16 frames). */
function Task_HandleCaughtMonPageInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || !_assets) return;
  if (rt.gMain.newKeys & 0x0003 /* A_BUTTON | B_BUTTON */) {
    BeginNormalPaletteFade(0x0000FFFF /* PALETTES_BG */, 0, 0, 16, RGB_BLACK);
    const s = rt.gSprites[task.data[3]];
    if (s) s.callback = SpriteCB_SlideCaughtMonToCenter as unknown as typeof s.callback;
    task.func = Task_ExitCaughtMonPage;
  } else if (++task.data[2] & 16) {
    LoadPalette(_assets.bgHoennPal.subarray(1, 8), BG_PLTT_ID(3) + 1, 14 /* PLTT_SIZEOF(7) */);
  } else {
    LoadPalette(_assets.bgHoennPal.subarray(49, 56), BG_PLTT_ID(3) + 1, 14);
  }
}

/** 1:1 decomp `Task_ExitCaughtMonPage` (pokedex.c:4067). */
function Task_ExitCaughtMonPage(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!rt.gPaletteFade.active) {
    rt.SetGpuReg(REG_OFFSET_DISPCNT, 0x1040 /* DISPCNT_OBJ_1D_MAP | DISPCNT_OBJ_ON */);
    FreeAllWindowBuffers();
    // (Free(GetBgTilemapBuffer(2/3)) : intrinsic buffers in our copy — nothing to free.)
    // 1:1 : LoadCompressedPalette(GetMonSpritePalFromSpeciesAndPersonality(…),
    // OBJ_PLTT_ID(paletteNum)) — restores the mon's palette (unfaded+faded) after the
    // BG-only fade, the sprite stays displayed at the center during the yes/no nickname.
    const s = rt.gSprites[task.data[3]];
    const oamIdx = (s as unknown as { oamIndex?: number })?.oamIndex;
    if (s && oamIdx !== undefined && _newEntryMonPal) {
      const palNum = rt.gba.oam[oamIdx]?.paletteBank ?? 0;
      LoadPalette(_newEntryMonPal, 0x100 + palNum * 16, 32);
    }
    rt.DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `SpriteCB_SlideCaughtMonToCenter` (pokedex.c:4102). */
function SpriteCB_SlideCaughtMonToCenter(sprite: DecompSprite): void {
  if (sprite.x < 120 /* DISPLAY_WIDTH/2 */) sprite.x += 2;
  if (sprite.x > 120) sprite.x -= 2;
  if (sprite.y < 80 /* DISPLAY_HEIGHT/2 */) sprite.y += 1;
  if (sprite.y > 80) sprite.y -= 1;
}


// ─── seen/caught core 1:1 (pokedex.c:4194-4329) ─────────────────────────────
// Moved here from the former `engine/ui/pokedex-flags.ts` (mirror unification) : these
// functions live in pokedex.c. Bitfield `gSaveBlock2.pokedex.{seen,owned}`
// + redundancy `gSaveBlock1.{seen1,seen2}` (triple write 1:1).
import { GetSaveBlock1 as _GetSaveBlock1_DEX, GetSaveBlock2 as _GetSaveBlock2_DEX } from './save';
import {
  FLAG_GET_SEEN as _FLAG_GET_SEEN_DEX, FLAG_GET_CAUGHT as _FLAG_GET_CAUGHT_DEX,
  FLAG_SET_SEEN as _FLAG_SET_SEEN_DEX, FLAG_SET_CAUGHT as _FLAG_SET_CAUGHT_DEX,
  NATIONAL_DEX_COUNT as _NATIONAL_DEX_COUNT_DEX, KANTO_DEX_COUNT as _KANTO_DEX_COUNT_DEX,
  HOENN_DEX_COUNT as _HOENN_DEX_COUNT_DEX,
} from '../include/pokedex';
import { HoennToNationalOrder as _HoennToNationalOrder_DEX } from './pokemon';

/** 1:1 decomp `s8 GetSetPokedexFlag(u16 nationalDexNo, u8 caseID)` (pokedex.c:4207-4263).
 *  `nationalDexNo--` BEFORE index/bit (off-by-one 1:1). GET : cross-check
 *  anti-cheat (mismatch → clear ALL + 0, DO NOT simplify). SET_SEEN :
 *  triple write seen/seen1/seen2 ; SET_CAUGHT : owned only. */
export function GetSetPokedexFlag(nationalDexNo: number, caseID: number): number {
  let retVal = 0;

  nationalDexNo--;                       // 1:1 :4214
  const index = (nationalDexNo / 8) | 0; // 1:1 :4215 (integer u16 division)
  const bit = nationalDexNo % 8;         // 1:1 :4216
  const mask = 1 << bit;                 // 1:1 :4217

  const sb2 = _GetSaveBlock2_DEX();
  const sb1 = _GetSaveBlock1_DEX();
  const seen = sb2.pokedex.seen;
  const owned = sb2.pokedex.owned;
  const seen1 = sb1.seen1;
  const seen2 = sb1.seen2;

  switch (caseID) {
    case _FLAG_GET_SEEN_DEX: // 1:1 :4221-4235
      if (seen[index] & mask) {
        if ((seen[index] & mask) === (seen1[index] & mask)
          && (seen[index] & mask) === (seen2[index] & mask)) {
          retVal = 1;
        } else {
          seen[index] &= ~mask;
          seen1[index] &= ~mask;
          seen2[index] &= ~mask;
          retVal = 0;
        }
      }
      break;
    case _FLAG_GET_CAUGHT_DEX: // 1:1 :4236-4252
      if (owned[index] & mask) {
        if ((owned[index] & mask) === (seen[index] & mask)
          && (owned[index] & mask) === (seen1[index] & mask)
          && (owned[index] & mask) === (seen2[index] & mask)) {
          retVal = 1;
        } else {
          owned[index] &= ~mask;
          seen[index] &= ~mask;
          seen1[index] &= ~mask;
          seen2[index] &= ~mask;
          retVal = 0;
        }
      }
      break;
    case _FLAG_SET_SEEN_DEX: // 1:1 :4253-4257
      seen[index] |= mask;
      seen1[index] |= mask;
      seen2[index] |= mask;
      break;
    case _FLAG_SET_CAUGHT_DEX: // 1:1 :4258-4260
      owned[index] |= mask;
      break;
  }
  return retVal;
}

/** 1:1 decomp `u16 GetNationalPokedexCount(u8 caseID)` (pokedex.c:4265-4285). */
export function GetNationalPokedexCount(caseID: number): number {
  let count = 0;
  for (let i = 0; i < _NATIONAL_DEX_COUNT_DEX; i++) {
    switch (caseID) {
      case _FLAG_GET_SEEN_DEX:
        if (GetSetPokedexFlag(i + 1, _FLAG_GET_SEEN_DEX)) count++;
        break;
      case _FLAG_GET_CAUGHT_DEX:
        if (GetSetPokedexFlag(i + 1, _FLAG_GET_CAUGHT_DEX)) count++;
        break;
    }
  }
  return count;
}

/** 1:1 decomp `u16 GetHoennPokedexCount(u8 caseID)` (pokedex.c:4287-4307). */
export function GetHoennPokedexCount(caseID: number): number {
  let count = 0;
  for (let i = 0; i < _HOENN_DEX_COUNT_DEX; i++) {
    switch (caseID) {
      case _FLAG_GET_SEEN_DEX:
        if (GetSetPokedexFlag(_HoennToNationalOrder_DEX(i + 1), _FLAG_GET_SEEN_DEX)) count++;
        break;
      case _FLAG_GET_CAUGHT_DEX:
        if (GetSetPokedexFlag(_HoennToNationalOrder_DEX(i + 1), _FLAG_GET_CAUGHT_DEX)) count++;
        break;
    }
  }
  return count;
}

/** 1:1 decomp `u16 GetKantoPokedexCount(u8 caseID)` (pokedex.c:4309-4329). */
export function GetKantoPokedexCount(caseID: number): number {
  let count = 0;
  for (let i = 0; i < _KANTO_DEX_COUNT_DEX; i++) {
    switch (caseID) {
      case _FLAG_GET_SEEN_DEX:
        if (GetSetPokedexFlag(i + 1, _FLAG_GET_SEEN_DEX)) count++;
        break;
      case _FLAG_GET_CAUGHT_DEX:
        if (GetSetPokedexFlag(i + 1, _FLAG_GET_CAUGHT_DEX)) count++;
        break;
    }
  }
  return count;
}

/** 1:1 decomp `u16 GetPokedexHeightWeight(u16 dexNum, u8 data)` (pokedex.c:4194-4205).
 *  data 0=height (decimeters), 1=weight (hectograms) ; default → 1. */
export function GetPokedexHeightWeight(dexNum: number, data: number): number {
  switch (data) {
    case 0: // height
      return gPokedexEntries[dexNum].height;
    case 1: // weight
      return gPokedexEntries[dexNum].weight;
    default:
      return 1;
  }
}

// Lazy bridge for the byte-VM specials (HasAllHoennMons / ScriptGetPokedexInfo,
// specials-registry reads `globalThis.__game_pokedex` to avoid an ESM cycle).
// 🐛 This bridge was set by NOBODY (specials silently no-op) —
// fixed at unification : set here when the pokedex.ts mirror loads.
import { IsNationalPokedexEnabled as _IsNatDexEnabled_DEX } from './event_data';
(globalThis as Record<string, unknown>).__game_pokedex = {
  HOENN_DEX_COUNT: _HOENN_DEX_COUNT_DEX,
  NATIONAL_DEX_COUNT: _NATIONAL_DEX_COUNT_DEX,
  HoennToNationalOrder: _HoennToNationalOrder_DEX,
  GetSetPokedexFlag,
  GetHoennPokedexCount,
  GetNationalPokedexCount,
  IsNationalPokedexEnabled: _IsNatDexEnabled_DEX,
};
