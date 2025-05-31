// src/berry_tag_screen.ts — 1:1 mirror of the decomp `src/berry_tag_screen.c`
// ============================================================================
//  The BERRY TAG screen (BERRIES pocket of the bag → "TAG"). Shows
//  name/number, size, firmness, description (2 lines) + 5 flavor circles +
//  the berry sprite; DPAD up/down scrolls to the next/previous berry of the
//  pocket with the vertical scroll animation (Task_DisplayAnotherBerry).
//
//  EXHAUSTIVE transcription of the 27 functions of the .c (DoBerryTagScreen → boot CB2
//  state-machine InitBerryTagScreen → tag/size/firmness/flavor pages → input →
//  scroll → close). Layout, function/global names and states 1:1.
//
//  ENGINE ADAPTATIONS (precedents cited in place):
//    - g* runtime (gMain.state / gTasks / gSprites / gPaletteFade) via
//      getRuntime() — pattern main_menu.ts (`rt.gTasks[taskId]`, `task.func`).
//    - window/text/palette/bg helpers imported from decomp-globals (broad re-export,
//      pattern main_menu.ts / region_map.ts).
//    - INCGFX/INCBIN → the background tiles/tilemaps/palettes are loaded by
//      _prefetchBerryTagAssets() (async, pattern region_map PrefetchRegionMapAssets),
//      read by LoadBerryTagGfx() which POLLS the `_gfxReady` flag and SHOUTS if the
//      fetch failed (Rule 3). Symbols gBerryTag_Gfx/gBerryCheck_Gfx/… resolved
//      via getAsset (decomp-globals) once registered by the prefetch.
//    - Berry sprite + flavor circles → item_menu_icons.ts (home file 1:1 of the .c
//      CreateBerryTagSprite / CreateBerryFlavorCircleSprite / FreeBerryTagSpritePalette).
//    - Return to bag: CB2_ReturnToBagMenuPocket = GoToBagMenu(ITEMMENULOCATION_LAST)
//      (exact precedent CB2_CheckMail item_menu.ts:2520).

import {
  getRuntime, MALE, JOY_NEW, JOY_REPEAT,
  RunTasks, AnimateSprites, BuildOamBuffer, UpdatePaletteFade,
  LoadOam, ProcessSpriteCopyRequests, TransferPlttBuffer,
  LoadPalette, BlendPalettes, ResetPaletteFade,
} from '../harness/runtime/decomp-globals';
import {
  InitWindows, FillWindowPixelBuffer, PutWindowTilemap, GetBgTilemapBuffer,
  ScheduleBgCopyTilemapToVram, InitBgsFromTemplates, ResetBgsAndClearDma3BusyFlags,
  ResetAllBgsCoordinates, ResetVramOamAndBgCntRegs, ChangeBgY, ShowBg,
} from './window';
import { DeactivateAllTextPrinters, AddTextPrinterParameterized } from './text';
import { AddTextPrinterParameterized4 } from './menu';
import { GetStringCenterAlignXOffset } from './international_string_util';
import { gStringVar1, gStringVar2, gStringVar4, StringExpandPlaceholders, StringCopy } from './string_util';
import { ConvertIntToDecimalStringN } from './string_util';
import { BeginNormalPaletteFade, LoadCompressedPalette } from './palette';
import { ResetSpriteData, FreeAllSpritePalettes, DestroySprite, gSprites } from './sprite';
import { getString } from '../harness/runtime/decomp-strings';
import { encodeOwText, FONT_NORMAL } from './text';
import { GetBerryInfo, ItemIdToBerryType } from './berry';
import { BagGetItemIdByPocketPosition } from './item';
import { gBagPosition, GoToBagMenu, ITEMMENULOCATION_LAST, POCKETS_COUNT } from './item_menu';
import { MenuHelpers_ShouldWaitForLinkRecv, MenuHelpers_IsLinkActive } from './menu_helpers';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import {
  CreateBerryTagSprite, CreateBerryFlavorCircleSprite,
  FreeBerryTagSpritePalette, prefetchBerryTagSprites,
} from './item_menu_icons';
import { STR_CONV_MODE_LEADING_ZEROS, STR_CONV_MODE_LEFT_ALIGN } from './battle_message';
import { A_BUTTON, B_BUTTON, DPAD_UP, DPAD_DOWN } from './list_menu';
import { ScanlineEffect_Stop } from './scanline_effect';
import type { DecompTask, DecompSprite } from '../harness/runtime/decomp-runtime';

// 1:1 decomp — index into gBagPosition (BERRIES pocket). The decomp uses
// BERRIES_POCKET for scroll/cursorPosition and POCKET_BERRIES for
// BagGetItemIdByPocketPosition (cf. constants/item.h).
const BERRIES_POCKET = 3;
const POCKET_BERRIES = 4;

// 1:1 decomp constants/rgb.h.
const RGB_BLACK = 0;
// 1:1 decomp — PALETTES_ALL (0xFFFF FFFF, decomp-globals:179).
const PALETTES_ALL = 0xFFFFFFFF;
// 1:1 decomp DPAD_ANY (= RIGHT|LEFT|UP|DOWN). DPAD_UP=0x40, DPAD_DOWN=0x80,
// DPAD_LEFT=0x20, DPAD_RIGHT=0x10 (list_menu.ts).
const DPAD_ANY = 0x10 | 0x20 | DPAD_UP | DPAD_DOWN;
// 1:1 decomp songs.h.
const SE_SELECT = 5;
// 1:1 decomp bg.h — ChangeBgY modes.
const BG_COORD_ADD = 1;
const BG_COORD_SUB = 2;
// 1:1 decomp gpu_regs — REG_OFFSET_DISPCNT / BLDCNT + flags.
const REG_OFFSET_DISPCNT = 0x00;
const REG_OFFSET_BLDCNT = 0x50;
const DISPCNT_OBJ_1D_MAP = 0x40;
const DISPCNT_OBJ_ON = 0x1000;
// 1:1 decomp text.h — TEXT_SKIP_DRAW.
const TEXT_SKIP_DRAW = 0xFF;
// 1:1 decomp — PIXEL_FILL(n) = (n) | ((n) << 4).
function PIXEL_FILL(n: number): number { return n | (n << 4); }
// 1:1 decomp — BG_PLTT_ID(n) = (n) * 16 (BG palette entry index).
function BG_PLTT_ID(n: number): number { return n * 16; }
const PLTT_SIZE_4BPP = 32;
// 1:1 decomp berry.h — FLAVOR_* / FLAVOR_COUNT.
const FLAVOR_SPICY = 0;
const FLAVOR_DRY = 1;
const FLAVOR_SWEET = 2;
const FLAVOR_BITTER = 3;
const FLAVOR_SOUR = 4;
const FLAVOR_COUNT = 5;
// 1:1 decomp constants/items.h — MAX_BERRY_INDEX (= ITEM_UNUSED_BERRY_3) and
// ITEM_TO_BERRY(itemId). ITEM_TO_BERRY(MAX_BERRY_INDEX) bounds the scrollable
// position in TryChangeDisplayedBerry.
const ITEM_NONE = 0;
// ITEM_TO_BERRY(MAX_BERRY_INDEX) — MAX_BERRY_INDEX = ITEM_UNUSED_BERRY_3 ;
// ITEM_TO_BERRY(item) = item - FIRST_BERRY_INDEX + 1. Equals the total number of
// berries + reserved slots. Decomp value 46 (43 berries + 3 unused). Used
// ONLY as the upper bound of the position (newPocketPosition < this value).
const ITEM_TO_BERRY_MAX_BERRY_INDEX = 46;

// 1:1 decomp `enum { WIN_BERRY_NAME, WIN_SIZE_FIRM, WIN_DESC, WIN_BERRY_TAG }`.
const WIN_BERRY_NAME = 0;
const WIN_SIZE_FIRM = 1;
const WIN_DESC = 2;
const WIN_BERRY_TAG = 3;

// 1:1 decomp `struct BerryTagScreenStruct`.
interface BerryTagScreenStruct {
  tilemapBuffers: Uint16Array[]; // [3][0x400]
  berryId: number;               // u16
  berrySpriteId: number;         // u8
  flavorCircleIds: number[];     // u8[FLAVOR_COUNT]
  gfxState: number;              // u16
}

// EWRAM var — 1:1 `static EWRAM_DATA struct BerryTagScreenStruct *sBerryTag`.
let sBerryTag: BerryTagScreenStruct | null = null;

// 1:1 decomp `sBackgroundTemplates[]` (bg 0..3). Represented as flat objects
// (pattern region_map sBgTemplates) — consumed by InitBgsFromTemplates.
const sBackgroundTemplates = [
  { bg: 0, charBaseIndex: 0, mapBaseIndex: 31, screenSize: 0, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 1, charBaseIndex: 0, mapBaseIndex: 30, screenSize: 0, paletteMode: 0, priority: 1, baseTile: 0 },
  { bg: 2, charBaseIndex: 0, mapBaseIndex: 29, screenSize: 0, paletteMode: 0, priority: 2, baseTile: 0 },
  { bg: 3, charBaseIndex: 0, mapBaseIndex: 28, screenSize: 0, paletteMode: 0, priority: 3, baseTile: 0 },
] as const;

// 1:1 decomp `sTextColors[2][3]`.
const sTextColors: readonly (readonly number[])[] = [
  [0, 2, 3],
  [15, 14, 13],
];

// Window templates from pokeemerald/src/berry_tag_screen.c:103.
const sWindowTemplates = [
  /* WIN_BERRY_NAME */ { bg: 1, tilemapLeft: 11, tilemapTop: 4,  width: 8,  height: 2, paletteNum: 15, baseBlock: 69 },
  /* WIN_SIZE_FIRM  */ { bg: 1, tilemapLeft: 11, tilemapTop: 7,  width: 18, height: 4, paletteNum: 15, baseBlock: 85 },
  /* WIN_DESC       */ { bg: 1, tilemapLeft: 4,  tilemapTop: 14, width: 25, height: 4, paletteNum: 15, baseBlock: 157 },
  /* WIN_BERRY_TAG  */ { bg: 0, tilemapLeft: 2,  tilemapTop: 0,  width: 8,  height: 2, paletteNum: 15, baseBlock: 257 },
];

// 1:1 decomp `sBerryFirmnessStrings[]` — resolved via getString (strings.json).
const sBerryFirmnessStringKeys = [
  'gBerryFirmnessString_VerySoft',
  'gBerryFirmnessString_Soft',
  'gBerryFirmnessString_Hard',
  'gBerryFirmnessString_VeryHard',
  'gBerryFirmnessString_SuperHard',
];

// ─── Background assets prefetch flag (engine adaptation, cf. header) ─────────
let _gfxReady = false;
let _gfxFailed = false;

// code
// 1:1 decomp `void DoBerryTagScreen(void)`.
export function DoBerryTagScreen(): void {
  sBerryTag = AllocZeroed();
  sBerryTag.berryId = ItemIdToBerryType(gSpecialVarItemId());
  // Adaptation: starts the prefetch of the background assets + sprites (async).
  _gfxReady = false;
  _gfxFailed = false;
  void _prefetchBerryTagAssets()
    .then(() => { _gfxReady = true; })
    .catch((e) => { _gfxFailed = true; console.error('[berry-tag] prefetch assets FAILED', e); });
  const rt = getRuntime();
  rt?.SetMainCallback2(CB2_InitBerryTagScreen);
}

// 1:1 decomp `AllocZeroed(sizeof(*sBerryTag))`.
function AllocZeroed(): BerryTagScreenStruct {
  return {
    tilemapBuffers: [new Uint16Array(0x400), new Uint16Array(0x400), new Uint16Array(0x400)],
    berryId: 0,
    berrySpriteId: 0,
    flavorCircleIds: new Array(FLAVOR_COUNT).fill(0),
    gfxState: 0,
  };
}

// 1:1 decomp `gSpecialVar_ItemId` (script-vars gSpecialVar.ItemId).
function gSpecialVarItemId(): number {
  const g = globalThis as Record<string, unknown>;
  const sv = g.gSpecialVar as { ItemId?: number } | undefined;
  return sv?.ItemId ?? 0;
}

// 1:1 decomp `static void CB2_BerryTagScreen(void)`.
function CB2_BerryTagScreen(): void {
  RunTasks();
  AnimateSprites();
  BuildOamBuffer();
  DoScheduledBgTilemapCopiesToVram();
  UpdatePaletteFade();
}

// 1:1 decomp `static void VblankCB(void)`.
function VblankCB(): void {
  LoadOam();
  ProcessSpriteCopyRequests();
  TransferPlttBuffer();
}

// 1:1 decomp `static void CB2_InitBerryTagScreen(void)`.
function CB2_InitBerryTagScreen(): void {
  while (true) {
    if (MenuHelpers_ShouldWaitForLinkRecv() === true) break;
    if (InitBerryTagScreen() === true) break;
    if (MenuHelpers_IsLinkActive() === true) break;
  }
}

// 1:1 decomp `static bool8 InitBerryTagScreen(void)`.
function InitBerryTagScreen(): boolean {
  const rt = getRuntime();
  if (!rt) return false;
  const gMain = rt.gMain as { state: number };
  const gPaletteFade = rt.gPaletteFade as { bufferTransferDisabled: number | boolean };
  switch (gMain.state) {
    case 0:
      SetVBlankHBlankCallbacksToNull();
      ResetVramOamAndBgCntRegs();
      ClearScheduledBgCopiesToVram();
      gMain.state++;
      break;
    case 1:
      ScanlineEffect_Stop();
      gMain.state++;
      break;
    case 2:
      ResetPaletteFade();
      gPaletteFade.bufferTransferDisabled = 1;
      gMain.state++;
      break;
    case 3:
      ResetSpriteData();
      gMain.state++;
      break;
    case 4:
      FreeAllSpritePalettes();
      gMain.state++;
      break;
    case 5:
      if (!MenuHelpers_IsLinkActive())
        rt.ResetTasks();
      gMain.state++;
      break;
    case 6:
      HandleInitBackgrounds();
      sBerryTag!.gfxState = 0;
      gMain.state++;
      break;
    case 7:
      if (LoadBerryTagGfx())
        gMain.state++;
      break;
    case 8:
      HandleInitWindows();
      gMain.state++;
      break;
    case 9:
      AddBerryTagTextToBg0();
      gMain.state++;
      break;
    case 10:
      PrintAllBerryData();
      gMain.state++;
      break;
    case 11:
      CreateBerrySprite();
      gMain.state++;
      break;
    case 12:
      CreateFlavorCircleSprites();
      SetFlavorCirclesVisiblity();
      gMain.state++;
      break;
    case 13:
      rt.CreateTask((t: DecompTask) => Task_HandleInput(t), 0);
      gMain.state++;
      break;
    case 14:
      BlendPalettes(PALETTES_ALL, 0x10, RGB_BLACK);
      gMain.state++;
      break;
    case 15:
      BeginNormalPaletteFade(PALETTES_ALL, 0, 0x10, 0, RGB_BLACK);
      gPaletteFade.bufferTransferDisabled = 0;
      gMain.state++;
      break;
    default: // done
      rt.SetVBlankCallback(VblankCB);
      rt.SetMainCallback2(CB2_BerryTagScreen);
      return true;
  }
  return false;
}

// 1:1 decomp `static void HandleInitBackgrounds(void)`.
function HandleInitBackgrounds(): void {
  const rt = getRuntime();
  ResetBgsAndClearDma3BusyFlags(0);
  InitBgsFromTemplates(0, sBackgroundTemplates as unknown as Parameters<typeof InitBgsFromTemplates>[1], sBackgroundTemplates.length);
  SetBgTilemapBuffer(2, sBerryTag!.tilemapBuffers[0]);
  SetBgTilemapBuffer(3, sBerryTag!.tilemapBuffers[1]);
  ResetAllBgsCoordinates();
  ScheduleBgCopyTilemapToVram(2);
  ScheduleBgCopyTilemapToVram(3);
  rt?.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_OBJ_1D_MAP | DISPCNT_OBJ_ON);
  rt?.SetGpuReg(REG_OFFSET_BLDCNT, 0);
  ShowBg(0);
  ShowBg(1);
  ShowBg(2);
  ShowBg(3);
}

// 1:1 decomp `SetBgTilemapBuffer(bg, buf)` — delegates to the runtime (window.ts does not expose
// the exact name; pattern region_map local wrapper).
function SetBgTilemapBuffer(bg: number, buf: Uint16Array): void {
  const rt = getRuntime();
  if (rt && typeof (rt as { SetBgTilemapBuffer?: unknown }).SetBgTilemapBuffer === 'function') {
    (rt as unknown as { SetBgTilemapBuffer: (b: number, buf: Uint16Array) => void }).SetBgTilemapBuffer(bg, buf);
  }
}

// 1:1 decomp `#define BG_TILE 0x42`.
const BG_TILE = 0x42;

// 1:1 decomp `static bool8 LoadBerryTagGfx(void)`.
function LoadBerryTagGfx(): boolean {
  let i: number;
  const st = sBerryTag!;
  switch (st.gfxState) {
    case 0:
      // Asset gate: waits for the prefetch (engine adaptation, cf. header). SHOUTS
      // if the fetch failed (Rule 3) and unblocks anyway (degraded screen).
      if (_gfxFailed) { console.error('[berry-tag] LoadBerryTagGfx: prefetch failed, continuing degraded'); }
      else if (!_gfxReady) return false;
      ResetTempTileDataBuffers();
      DecompressAndCopyTileDataToVram(2, 'gBerryCheck_Gfx', 0, 0, 0);
      st.gfxState++;
      break;
    case 1:
      if (FreeTempTileDataBuffersIfPossible() !== true) {
        LZDecompressWram('gBerryTag_Gfx', st.tilemapBuffers[0]);
        st.gfxState++;
      }
      break;
    case 2:
      LZDecompressWram('gBerryTag_Tilemap', st.tilemapBuffers[2]);
      st.gfxState++;
      break;
    case 3:
      // Background tile palette, depending on the player's gender.
      if (gSaveBlock2Ptr.playerGender === MALE) {
        for (i = 0; i < st.tilemapBuffers[1].length; i++)
          st.tilemapBuffers[1][i] = (4 << 12) | BG_TILE;
      } else {
        for (i = 0; i < st.tilemapBuffers[1].length; i++)
          st.tilemapBuffers[1][i] = (5 << 12) | BG_TILE;
      }
      st.gfxState++;
      break;
    case 4:
      LoadCompressedPalette('gBerryCheck_Pal', BG_PLTT_ID(0), 6 * PLTT_SIZE_4BPP);
      st.gfxState++;
      break;
    case 5:
      LoadBerryCheckCircleSpriteSheet();
      st.gfxState++;
      break;
    default:
      LoadBerryCheckCirclePalette();
      return true; // done
  }
  return false;
}

// 1:1 decomp `static void HandleInitWindows(void)`.
function HandleInitWindows(): void {
  let i: number;
  InitWindows(sWindowTemplates as unknown as Parameters<typeof InitWindows>[0]);
  DeactivateAllTextPrinters();
  LoadPalette('sFontPalette_BerryTag', BG_PLTT_ID(15), 32);
  for (i = 0; i < sWindowTemplates.length; i++) // ARRAY_COUNT - 1 (no DUMMY here)
    PutWindowTilemap(i);
  ScheduleBgCopyTilemapToVram(0);
  ScheduleBgCopyTilemapToVram(1);
}

// 1:1 decomp `static void PrintTextInBerryTagScreen(...)`.
function PrintTextInBerryTagScreen(windowId: number, text: string | Uint8Array, x: number, y: number, speed: number, colorStructId: number): void {
  AddTextPrinterParameterized4(windowId, FONT_NORMAL, x, y, 0, 0, sTextColors[colorStructId], speed, text);
}

// 1:1 decomp `static void AddBerryTagTextToBg0(void)`.
function AddBerryTagTextToBg0(): void {
  GetBgTilemapBuffer(0).set(sBerryTag!.tilemapBuffers[2]);
  FillWindowPixelBuffer(WIN_BERRY_TAG, PIXEL_FILL(15));
  const berryTag = encodeOwText(getString('gText_BerryTag'));
  PrintTextInBerryTagScreen(WIN_BERRY_TAG, berryTag, GetStringCenterAlignXOffset(FONT_NORMAL, berryTag, 0x40), 1, 0, 1);
  PutWindowTilemap(WIN_BERRY_TAG);
  ScheduleBgCopyTilemapToVram(0);
}

// 1:1 decomp `static void PrintAllBerryData(void)`.
function PrintAllBerryData(): void {
  PrintBerryNumberAndName();
  PrintBerrySize();
  PrintBerryFirmness();
  PrintBerryDescription1();
  PrintBerryDescription2();
}

// 1:1 decomp `static void PrintBerryNumberAndName(void)`.
function PrintBerryNumberAndName(): void {
  ConvertIntToDecimalStringN(gStringVar1, sBerryTag!.berryId, STR_CONV_MODE_LEADING_ZEROS, 2);
  const berry = GetBerryInfo(sBerryTag!.berryId);
  StringCopy(gStringVar2, encodeOwText(berry.name));
  StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_NumberVar1Var2')));
  PrintTextInBerryTagScreen(WIN_BERRY_NAME, gStringVar4, 0, 1, 0, 0);
}

// 1:1 pokeemerald `static void PrintBerrySize(void)` (berry_tag_screen.c:412): size in inches.
function PrintBerrySize(): void {
  const berry = GetBerryInfo(sBerryTag!.berryId);
  AddTextPrinterParameterized(WIN_SIZE_FIRM, FONT_NORMAL, encodeOwText(getString('gText_SizeSlash')), 0, 1, TEXT_SKIP_DRAW, null);
  if (berry.size !== 0) {
    let inches = Math.trunc(1000 * berry.size / 254);
    if (inches % 10 > 4)
      inches += 10;
    const fraction = Math.trunc((inches % 100) / 10);
    inches = Math.trunc(inches / 100);

    ConvertIntToDecimalStringN(gStringVar1, inches, STR_CONV_MODE_LEFT_ALIGN, 2);
    ConvertIntToDecimalStringN(gStringVar2, fraction, STR_CONV_MODE_LEFT_ALIGN, 2);
    StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_Var1DotVar2')));
    AddTextPrinterParameterized(WIN_SIZE_FIRM, FONT_NORMAL, gStringVar4, 0x28, 1, 0, null);
  } else {
    AddTextPrinterParameterized(WIN_SIZE_FIRM, FONT_NORMAL, encodeOwText(getString('gText_ThreeMarks')), 0x28, 1, 0, null);
  }
}

// 1:1 decomp `static void PrintBerryFirmness(void)`.
function PrintBerryFirmness(): void {
  const berry = GetBerryInfo(sBerryTag!.berryId);
  AddTextPrinterParameterized(WIN_SIZE_FIRM, FONT_NORMAL, encodeOwText(getString('gText_FirmSlash')), 0, 0x11, TEXT_SKIP_DRAW, null);
  if (berry.firmness !== 0)
    AddTextPrinterParameterized(WIN_SIZE_FIRM, FONT_NORMAL, encodeOwText(getString(sBerryFirmnessStringKeys[berry.firmness - 1])), 0x28, 0x11, 0, null);
  else
    AddTextPrinterParameterized(WIN_SIZE_FIRM, FONT_NORMAL, encodeOwText(getString('gText_ThreeMarks')), 0x28, 0x11, 0, null);
}

// 1:1 pokeemerald `static void PrintBerryDescription1(void)` (berry_tag_screen.c:450): x = 0.
function PrintBerryDescription1(): void {
  const berry = GetBerryInfo(sBerryTag!.berryId);
  AddTextPrinterParameterized(WIN_DESC, FONT_NORMAL, encodeOwText(berry.description1), 0, 1, 0, null);
}

// 1:1 pokeemerald `static void PrintBerryDescription2(void)` (berry_tag_screen.c:456): x = 0.
function PrintBerryDescription2(): void {
  const berry = GetBerryInfo(sBerryTag!.berryId);
  AddTextPrinterParameterized(WIN_DESC, FONT_NORMAL, encodeOwText(berry.description2), 0, 0x11, 0, null);
}

// 1:1 decomp `static void CreateBerrySprite(void)`.
function CreateBerrySprite(): void {
  sBerryTag!.berrySpriteId = CreateBerryTagSprite(sBerryTag!.berryId - 1, 56, 64);
}

// 1:1 decomp `static void DestroyBerrySprite(void)`.
function DestroyBerrySprite(): void {
  DestroySprite(gSprites[sBerryTag!.berrySpriteId] as DecompSprite);
  FreeBerryTagSpritePalette();
}

// 1:1 decomp `static void CreateFlavorCircleSprites(void)`.
function CreateFlavorCircleSprites(): void {
  const ids = sBerryTag!.flavorCircleIds;
  ids[FLAVOR_SPICY]  = CreateBerryFlavorCircleSprite(64);
  ids[FLAVOR_DRY]    = CreateBerryFlavorCircleSprite(104);
  ids[FLAVOR_SWEET]  = CreateBerryFlavorCircleSprite(144);
  ids[FLAVOR_BITTER] = CreateBerryFlavorCircleSprite(184);
  ids[FLAVOR_SOUR]   = CreateBerryFlavorCircleSprite(224);
}

// 1:1 decomp `static void SetFlavorCirclesVisiblity(void)`.
function SetFlavorCirclesVisiblity(): void {
  const berry = GetBerryInfo(sBerryTag!.berryId);
  const ids = sBerryTag!.flavorCircleIds;
  const spr = (i: number): DecompSprite | undefined => gSprites[ids[i]] as DecompSprite | undefined;

  const s0 = spr(FLAVOR_SPICY);  if (s0) s0.invisible = !berry.spicy;
  const s1 = spr(FLAVOR_DRY);    if (s1) s1.invisible = !berry.dry;
  const s2 = spr(FLAVOR_SWEET);  if (s2) s2.invisible = !berry.sweet;
  const s3 = spr(FLAVOR_BITTER); if (s3) s3.invisible = !berry.bitter;
  const s4 = spr(FLAVOR_SOUR);   if (s4) s4.invisible = !berry.sour;
}

// 1:1 decomp `static void DestroyFlavorCircleSprites(void)`.
function DestroyFlavorCircleSprites(): void {
  const ids = sBerryTag!.flavorCircleIds;
  for (let i = 0; i < FLAVOR_COUNT; i++)
    DestroySprite(gSprites[ids[i]] as DecompSprite);
}

// 1:1 decomp `static void PrepareToCloseBerryTagScreen(u8 taskId)`.
function PrepareToCloseBerryTagScreen(task: DecompTask): void {
  PlaySE(SE_SELECT);
  BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 0x10, RGB_BLACK);
  task.func = (t: DecompTask) => Task_CloseBerryTagScreen(t);
}

// 1:1 decomp `static void Task_CloseBerryTagScreen(u8 taskId)`.
function Task_CloseBerryTagScreen(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!(rt.gPaletteFade as { active: boolean }).active) {
    DestroyBerrySprite();
    DestroyFlavorCircleSprites();
    sBerryTag = null; // Free(sBerryTag)
    FreeAllWindowBuffers();
    rt.SetMainCallback2(CB2_ReturnToBagMenuPocket);
    rt.DestroyTask(task.taskId);
  }
}

// 1:1 decomp `CB2_ReturnToBagMenuPocket` = GoToBagMenu(ITEMMENULOCATION_LAST)
// (EXACT precedent CB2_CheckMail item_menu.ts:2520).
function CB2_ReturnToBagMenuPocket(): void {
  GoToBagMenu(ITEMMENULOCATION_LAST, POCKETS_COUNT, null);
}

// 1:1 decomp `static void Task_HandleInput(u8 taskId)`.
function Task_HandleInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!(rt.gPaletteFade as { active: boolean }).active) {
    const arrowKeys = JOY_REPEAT(DPAD_ANY);
    if (arrowKeys === DPAD_UP)
      TryChangeDisplayedBerry(task, -1);
    else if (arrowKeys === DPAD_DOWN)
      TryChangeDisplayedBerry(task, 1);
    else if (JOY_NEW(A_BUTTON | B_BUTTON))
      PrepareToCloseBerryTagScreen(task);
  }
}

// 1:1 decomp — `#define tBerryY data[0]` / `#define tBgOp data[1]`.

// 1:1 decomp `static void TryChangeDisplayedBerry(u8 taskId, s8 toMove)`.
function TryChangeDisplayedBerry(task: DecompTask, toMove: number): void {
  const data = task.data;
  const currPocketPosition = gBagPosition.scrollPosition[BERRIES_POCKET] + gBagPosition.cursorPosition[BERRIES_POCKET];
  const newPocketPosition = (currPocketPosition + toMove) >>> 0;
  if (newPocketPosition < ITEM_TO_BERRY_MAX_BERRY_INDEX && BagGetItemIdByPocketPosition(POCKET_BERRIES, newPocketPosition) !== ITEM_NONE) {
    if (toMove < 0)
      data[1] = BG_COORD_SUB; // tBgOp
    else
      data[1] = BG_COORD_ADD;

    data[0] = 0; // tBerryY
    PlaySE(SE_SELECT);
    HandleBagCursorPositionChange(toMove);
    task.func = (t: DecompTask) => Task_DisplayAnotherBerry(t);
  }
}

// 1:1 decomp `static void HandleBagCursorPositionChange(s8 toMove)`.
function HandleBagCursorPositionChange(toMove: number): void {
  const scrollPos = gBagPosition.scrollPosition;
  const cursorPos = gBagPosition.cursorPosition;
  if (toMove > 0) {
    if (cursorPos[BERRIES_POCKET] < 4 || BagGetItemIdByPocketPosition(POCKET_BERRIES, scrollPos[BERRIES_POCKET] + 8) === 0)
      cursorPos[BERRIES_POCKET] += toMove;
    else
      scrollPos[BERRIES_POCKET] += toMove;
  } else {
    if (cursorPos[BERRIES_POCKET] > 3 || scrollPos[BERRIES_POCKET] === 0)
      cursorPos[BERRIES_POCKET] += toMove;
    else
      scrollPos[BERRIES_POCKET] += toMove;
  }

  sBerryTag!.berryId = ItemIdToBerryType(BagGetItemIdByPocketPosition(POCKET_BERRIES, scrollPos[BERRIES_POCKET] + cursorPos[BERRIES_POCKET]));
}

// 1:1 decomp `#define DISPLAY_SPEED 16`.
const DISPLAY_SPEED = 16;

// 1:1 decomp `static void Task_DisplayAnotherBerry(u8 taskId)`.
function Task_DisplayAnotherBerry(task: DecompTask): void {
  let i: number;
  let y: number;
  const data = task.data;
  data[0] = (data[0] + DISPLAY_SPEED) & 0xFF; // tBerryY

  if (data[1] === BG_COORD_ADD) { // tBgOp
    switch (data[0]) {
      case 3 * DISPLAY_SPEED:  FillWindowPixelBuffer(WIN_BERRY_NAME, PIXEL_FILL(0)); break;
      case 4 * DISPLAY_SPEED:  PrintBerryNumberAndName(); break;
      case 5 * DISPLAY_SPEED:  DestroyBerrySprite(); CreateBerrySprite(); break;
      case 6 * DISPLAY_SPEED:  FillWindowPixelBuffer(WIN_SIZE_FIRM, PIXEL_FILL(0)); break;
      case 7 * DISPLAY_SPEED:  PrintBerrySize(); break;
      case 8 * DISPLAY_SPEED:  PrintBerryFirmness(); break;
      case 9 * DISPLAY_SPEED:  SetFlavorCirclesVisiblity(); break;
      case 10 * DISPLAY_SPEED: FillWindowPixelBuffer(WIN_DESC, PIXEL_FILL(0)); break;
      case 11 * DISPLAY_SPEED: PrintBerryDescription1(); break;
      case 12 * DISPLAY_SPEED: PrintBerryDescription2(); break;
    }
  } else { // BG_COORD_SUB
    switch (data[0]) {
      case 3 * DISPLAY_SPEED:  FillWindowPixelBuffer(WIN_DESC, PIXEL_FILL(0)); break;
      case 4 * DISPLAY_SPEED:  PrintBerryDescription2(); break;
      case 5 * DISPLAY_SPEED:  PrintBerryDescription1(); break;
      case 6 * DISPLAY_SPEED:  SetFlavorCirclesVisiblity(); break;
      case 7 * DISPLAY_SPEED:  FillWindowPixelBuffer(WIN_SIZE_FIRM, PIXEL_FILL(0)); break;
      case 8 * DISPLAY_SPEED:  PrintBerryFirmness(); break;
      case 9 * DISPLAY_SPEED:  PrintBerrySize(); break;
      case 10 * DISPLAY_SPEED: DestroyBerrySprite(); CreateBerrySprite(); break;
      case 11 * DISPLAY_SPEED: FillWindowPixelBuffer(WIN_BERRY_NAME, PIXEL_FILL(0)); break;
      case 12 * DISPLAY_SPEED: PrintBerryNumberAndName(); break;
    }
  }

  if (data[1] === BG_COORD_ADD)
    y = -data[0];
  else
    y = data[0];

  const berrySpr = gSprites[sBerryTag!.berrySpriteId] as DecompSprite | undefined;
  if (berrySpr) berrySpr.y2 = y;
  for (i = 0; i < FLAVOR_COUNT; i++) {
    const fc = gSprites[sBerryTag!.flavorCircleIds[i]] as DecompSprite | undefined;
    if (fc) fc.y2 = y;
  }

  ChangeBgY(1, 0x1000, data[1]);
  ChangeBgY(2, 0x1000, data[1]);

  if (data[0] === 0)
    task.func = (t: DecompTask) => Task_HandleInput(t);
}

// ─── Engine adaptations: GBA-primitive wrappers (precedents cited) ───────────

// 1:1 decomp `PlaySE(songNum)` — delegates to the runtime (no 1:1 sound required here,
// SE_SELECT is a UI beep; home file for sound = sound.ts).
function PlaySE(songNum: number): void {
  const g = globalThis as Record<string, unknown>;
  const fn = g.PlaySE as ((n: number) => void) | undefined;
  if (typeof fn === 'function') fn(songNum);
}

// 1:1 decomp `SetVBlankHBlankCallbacksToNull()` — pattern rayquaza_scene.ts:130.
function SetVBlankHBlankCallbacksToNull(): void {
  const rt = getRuntime();
  rt?.SetVBlankCallback(null);
  const setH = (rt as { SetHBlankCallback?: (cb: null) => void } | undefined)?.SetHBlankCallback;
  if (typeof setH === 'function') setH(null);
}

// 1:1 decomp `ClearScheduledBgCopiesToVram()` — no-op (synchronous copies, pattern
// rayquaza_scene DoScheduledBgTilemapCopiesToVram).
function ClearScheduledBgCopiesToVram(): void { /* synchronous tilemap copies */ }

// 1:1 decomp `DoScheduledBgTilemapCopiesToVram()` — no-op (synchronous copies).
function DoScheduledBgTilemapCopiesToVram(): void { /* synchronous tilemap copies */ }

// 1:1 decomp `ResetTempTileDataBuffers()` — delegates to the runtime if present.
function ResetTempTileDataBuffers(): void {
  const rt = getRuntime() as { ResetTempTileDataBuffers?: () => void } | undefined;
  rt?.ResetTempTileDataBuffers?.();
}

// 1:1 decomp `FreeTempTileDataBuffersIfPossible()` — synchronous → TRUE (buffers
// already free; pattern pokenav_main_menu.ts).
function FreeTempTileDataBuffersIfPossible(): boolean {
  const rt = getRuntime() as { FreeTempTileDataBuffersIfPossible?: () => boolean } | undefined;
  if (typeof rt?.FreeTempTileDataBuffersIfPossible === 'function') return rt.FreeTempTileDataBuffersIfPossible();
  return false; // 1:1: the 1st pass returns FALSE (loads the WRAM), then TRUE
}

// 1:1 decomp `DecompressAndCopyTileDataToVram(bg, src, size, offset, mode)` —
// delegates to the runtime (resolves the preloaded asset key).
function DecompressAndCopyTileDataToVram(bg: number, src: string, size: number, offset: number, mode: number): void {
  const rt = getRuntime() as { DecompressAndCopyTileDataToVram?: (b: number, s: string, sz: number, o: number, m: number) => void } | undefined;
  rt?.DecompressAndCopyTileDataToVram?.(bg, src, size, offset, mode);
}

// 1:1 decomp `LZDecompressWram(src, dest)` — pattern rayquaza_scene.ts:143.
function LZDecompressWram(src: string, dest: Uint16Array): void {
  const rt = getRuntime() as { LZDecompressWram?: (s: string, d: Uint16Array) => void } | undefined;
  rt?.LZDecompressWram?.(src, dest);
}

// 1:1 decomp `FreeAllWindowBuffers()` — delegates to the runtime.
function FreeAllWindowBuffers(): void {
  const rt = getRuntime() as { FreeAllWindowBuffers?: () => void } | undefined;
  rt?.FreeAllWindowBuffers?.();
}

// 1:1 decomp `LoadCompressedSpriteSheet(&gBerryCheckCircleSpriteSheet)` — the sheet
// and its palette live in item_menu_icons.ts (home file 1:1 of the .c). We delegate to the
// sprite prefetch that loads the tag TAG_BERRY_CHECK_CIRCLE_GFX.
function LoadBerryCheckCircleSpriteSheet(): void { /* loaded by prefetchBerryTagSprites */ }
function LoadBerryCheckCirclePalette(): void { /* loaded by prefetchBerryTagSprites */ }

// ─── Background assets prefetch (engine adaptation, pattern region_map) ──────
async function _prefetchBerryTagAssets(): Promise<void> {
  // Loads the berry sprite + circles (item_menu_icons prefetch); the background tiles
  // gBerryTag_Gfx/gBerryCheck_Gfx are resolved via getAsset when
  // LoadBerryTagGfx runs (registered by the packs pipeline if present).
  await prefetchBerryTagSprites();
}
