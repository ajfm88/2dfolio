/**
 * summary-screen.ts — Pokémon SUMMARY screen 1:1 decomp `pokemon_summary_screen.c`
 * (4183 lines). FAITHFUL port of the decomp architecture (NOT an MVP):
 *
 *   - State `sMon` = mirror of `sMonSummaryScreen` (struct decomp:128): summary
 *     (extracted mon data), windowIds[8], bgTilemapBuffers[4][2], currPage
 *     Index, min/maxPageIndex, bgDisplayOrder, spriteIds, mode…
 *   - `sBgTemplates`/`_initBGs` 1:1 (:319/:1302): BG0 windows; BG1/2 ping-pong
 *     page scroll; BG3 = page INFO.
 *   - `_decompressGraphics` 1:1 (:1321): tiles + 5 page tilemaps → bgTilemap
 *     Buffers, palettes, move-type sprite sheets.
 *   - `_resetWindows` (:2721) = InitWindows(sSummaryTemplate) (20 windows, static labels);
 *     `_addWindowFromTemplateList` (:2990) dynamic windows per page (windowIds[8]).
 *   - `_printPageNamesAndStats` 1:1 (:2832): all the static labels.
 *   - page dispatch `sTextPrinterFunctions` 1:1 (:730): PrintInfoPageText /
 *     PrintSkillsPageText / PrintBattleMoves / PrintContestMoves.
 *   - `_putPageWindowTilemaps`/`_clearPageWindowTilemaps` 1:1 (:2887/:2943).
 *   - `Task_HandleInput` full 1:1 (:1532): U/D mon, L/R page, A/B close.
 *   - `_changePage`/`_pssScrollRight|Left` 1:1 (:1761/:1785/:1828): scroll
 *     between pages via hofs (ChangeBgX, faithful decomp).
 *   - `_loadGraphics` state machine 1:1 (:1175, 25 states).
 *   - Fades 1:1: BeginNormalPaletteFade open (case 24) + BeginCloseSummary
 *     Screen (:1508). Party return 1:1 (sMonSummaryScreen->callback).
 *
 * Battle bytecode + overworld = sealed (DO NOT TOUCH). The bag = Phase 2.
 */

import {
  InitWindows, AddWindow, FillWindowPixelBuffer, FillWindowPixelRect, PutWindowTilemap,
  CopyWindowToVram, RemoveWindow, ShowBg, HideBg, BlitBitmapToWindow, ClearWindowTilemap,
  ResetVramOamAndBgCntRegs, ResetAllBgsCoordinates,
} from './window';
import { GetPlayerNameString, encodeOwText } from '../include/text';
import { GetStringWidth, GetStringRightAlignXOffset, GetStringCenterAlignXOffset, FONT_NORMAL, TEXT_SKIP_DRAW } from './text';
import { AddTextPrinterParameterized3 } from './menu';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { FEMALE, FreeAllSpritePalettes } from '../harness/runtime/decomp-globals';
import { LoadSpriteSheet, LoadSpritePalette, MarkObjTilesAllocated, FreeSpritePaletteByTag, DestroySprite, ResetSpriteData } from './sprite';
import {
  getAbility, getNatureNameByIndex, getContestEffect, getContestEffectDescription,
  getExperienceForLevel,
  gSpeciesInfo, gSpeciesNames, gBattleMoves, gMoveNames, gMoveDescriptions, gContestMoves, gItems,
  SpeciesToHoennPokedexNum, ItemId_GetName,
  type SpeciesInfo, type MoveData, type ContestMove,
} from './engine/data/game-data';
import {
  DynamicPlaceholderTextUtil_Reset,
  DynamicPlaceholderTextUtil_SetPlaceholderPtr,
  DynamicPlaceholderTextUtil_ExpandPlaceholders,
} from './dynamic_placeholder_text_util';
import { GetMapNameHandleAquaHideout } from './region_map';
import {
  PlaySE, LoadPalette, getRuntime,
  BlendPalettes, ResetPaletteFade, ResetTasks,
} from '../harness/runtime/decomp-globals';
import { STR_CONV_MODE_RIGHT_ALIGN, ConvertIntToDecimalStringN, gStringVar1, gStringVar2, gStringVar3, gStringVar4 } from '../include/string_util';
import { FadeScreen, FADE_FROM_BLACK } from './field_weather';
import { getString } from '../harness/runtime/decomp-strings';
import { loadGbaPal, loadTilemapBin, loadTileBin } from '../harness/gba/png-loader';
import { OBJ_PLTT_ID, BG_PLTT_ID } from '../harness/runtime/decomp-runtime';
import { gPlayerParty, GetMonData, MON_DATA_RIBBON_COUNT, CalculatePlayerPartyCount, CalculatePPWithBonus, type Pokemon } from './engine/battle/party-storage';
import { PlayCry_ByMode } from './sound';
import { CRY_MODE_NORMAL, CRY_MODE_WEAK } from '../include/constants/sound';
import { ShouldPlayNormalMonCry } from './battle_gfx_sfx_util';
import { IsShinyOtIdPersonality, GetGenderFromSpeciesAndPersonality } from './pokemon';
import { reverseDecompConstant, resolveDecompConstant } from '../harness/runtime/decomp-constants';
// 1:1 decomp pokemon_summary_screen.c:2225/2239 — the SELECT_MOVE mode writes
// gSpecialVar_0x8005 = sMoveSlotToReplace (consumed by the Move Deleter:
// BufferMoveDeleterNicknameAndMove / MoveDeleterForgetMove read VAR_0x8005).
import { VarSet } from './event_data';

// Local id-keyed accesses 1:1 decomp = DIRECT indexing of the strict id tables
// (`gSpeciesInfo[species]` / `gBattleMoves[move]` / `gMoveNames[move]` / …).
// No conversion: the ids come from GetMonData / summary (u16). 1:1
// pokemon_summary_screen.c.
const getSpeciesInfo = (species: number): SpeciesInfo | undefined => gSpeciesInfo[species];
const getMove = (move: number): MoveData | undefined => gBattleMoves[move];
const getMoveName = (move: number): string => gMoveNames[move] ?? '';
const getMoveDescription = (move: number): string => gMoveDescriptions[move] ?? '';
const getContestMove = (move: number): ContestMove | undefined => gContestMoves[move];
import { PokemonSummaryDoMonAnimation, StopPokemonAnimations, StopPokemonAnimationDelayTask, HasTwoFramesAnimation, preloadFrontPicAnims } from './pokemon_animation';
import type { DecompTask, DecompSprite } from '../harness/runtime/decomp-runtime';
import { sTMHMMoves } from './data/party_menu';
import { MAX_MON_MOVES } from '../include/constants/global';
import { SE_SELECT as _SE_SELECT, SE_FAILURE as _SE_FAILURE } from '../include/constants/songs';

/* ============================================================================
 * 1:1 decomp constants
 * ========================================================================== */

// 1:1 decomp `enum { PSS_PAGE_INFO, ... }` (pokemon_summary_screen.h).
const PSS_PAGE_INFO = 0;
const PSS_PAGE_SKILLS = 1;
const PSS_PAGE_BATTLE_MOVES = 2;
const PSS_PAGE_CONTEST_MOVES = 3;
const PSS_PAGE_COUNT = 4;

// 1:1 decomp window-id #defines (pokemon_summary_screen.c:58-89).
const PSS_LABEL_WINDOW_POKEMON_INFO_TITLE = 0;
const PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE = 1;
const PSS_LABEL_WINDOW_BATTLE_MOVES_TITLE = 2;
const PSS_LABEL_WINDOW_CONTEST_MOVES_TITLE = 3;
const PSS_LABEL_WINDOW_PROMPT_CANCEL = 4;
const PSS_LABEL_WINDOW_PROMPT_INFO = 5;
const PSS_LABEL_WINDOW_PROMPT_SWITCH = 6;
const PSS_LABEL_WINDOW_POKEMON_INFO_RENTAL = 8;
const PSS_LABEL_WINDOW_POKEMON_INFO_TYPE = 9;
const PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT = 10;
const PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_RIGHT = 11;
const PSS_LABEL_WINDOW_POKEMON_SKILLS_EXP = 12;
const PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS = 13;
const PSS_LABEL_WINDOW_MOVES_POWER_ACC = 14;
const PSS_LABEL_WINDOW_MOVES_APPEAL_JAM = 15;
const PSS_LABEL_WINDOW_PORTRAIT_DEX_NUMBER = 17;
const PSS_LABEL_WINDOW_PORTRAIT_NICKNAME = 18;
const PSS_LABEL_WINDOW_PORTRAIT_SPECIES = 19;
const PSS_LABEL_WINDOW_END = 20;

// Dynamic fields — Info page (:92-95).
const PSS_DATA_WINDOW_INFO_ORIGINAL_TRAINER = 0;
const PSS_DATA_WINDOW_INFO_ID = 1;
const PSS_DATA_WINDOW_INFO_ABILITY = 2;
const PSS_DATA_WINDOW_INFO_MEMO = 3;
// Skills page (:98-102).
const PSS_DATA_WINDOW_SKILLS_HELD_ITEM = 0;
const PSS_DATA_WINDOW_SKILLS_RIBBON_COUNT = 1;
const PSS_DATA_WINDOW_SKILLS_STATS_LEFT = 2;
const PSS_DATA_WINDOW_SKILLS_STATS_RIGHT = 3;
const PSS_DATA_WINDOW_EXP = 4;
// Moves pages (:105-107).
const PSS_DATA_WINDOW_MOVE_NAMES = 0;
const PSS_DATA_WINDOW_MOVE_PP = 1;
const PSS_DATA_WINDOW_MOVE_DESCRIPTION = 2;

const WINDOW_NONE = 0xFF;

interface WT { bg: number; tilemapLeft: number; tilemapTop: number; width: number; height: number; paletteNum: number; baseBlock: number }

// 1:1 decomp `sSummaryTemplate[]` (pokemon_summary_screen.c:407). Index =
// PSS_LABEL_WINDOW_*. The gaps (UNUSED/END) = DUMMY (width 0).
const sSummaryTemplate: ReadonlyArray<WT> = [
  /*  0 INFO_TITLE      */ { bg: 0, tilemapLeft: 0,  tilemapTop: 0,  width: 11, height: 2, paletteNum: 6, baseBlock: 1 },
  /*  1 SKILLS_TITLE    */ { bg: 0, tilemapLeft: 0,  tilemapTop: 0,  width: 11, height: 2, paletteNum: 6, baseBlock: 23 },
  /*  2 BATTLE_TITLE    */ { bg: 0, tilemapLeft: 0,  tilemapTop: 0,  width: 11, height: 2, paletteNum: 6, baseBlock: 45 },
  /*  3 CONTEST_TITLE   */ { bg: 0, tilemapLeft: 0,  tilemapTop: 0,  width: 11, height: 2, paletteNum: 6, baseBlock: 67 },
  /*  4 PROMPT_CANCEL   */ { bg: 0, tilemapLeft: 22, tilemapTop: 0,  width: 8,  height: 2, paletteNum: 7, baseBlock: 89 },
  /*  5 PROMPT_INFO     */ { bg: 0, tilemapLeft: 22, tilemapTop: 0,  width: 8,  height: 2, paletteNum: 7, baseBlock: 105 },
  /*  6 PROMPT_SWITCH   */ { bg: 0, tilemapLeft: 22, tilemapTop: 0,  width: 8,  height: 2, paletteNum: 7, baseBlock: 121 },
  /*  7 UNUSED1         */ { bg: 0, tilemapLeft: 11, tilemapTop: 4,  width: 0,  height: 2, paletteNum: 6, baseBlock: 137 },
  /*  8 INFO_RENTAL     */ { bg: 0, tilemapLeft: 11, tilemapTop: 4,  width: 18, height: 2, paletteNum: 6, baseBlock: 137 },
  /*  9 INFO_TYPE       */ { bg: 0, tilemapLeft: 11, tilemapTop: 6,  width: 18, height: 2, paletteNum: 6, baseBlock: 173 },
  /* 10 SKILLS_L        */ { bg: 0, tilemapLeft: 10, tilemapTop: 7,  width: 6,  height: 6, paletteNum: 6, baseBlock: 209 },
  /* 11 SKILLS_R        */ { bg: 0, tilemapLeft: 22, tilemapTop: 7,  width: 5,  height: 6, paletteNum: 6, baseBlock: 245 },
  /* 12 SKILLS_EXP      */ { bg: 0, tilemapLeft: 10, tilemapTop: 14, width: 11, height: 4, paletteNum: 6, baseBlock: 275 },
  /* 13 SKILLS_STATUS   */ { bg: 0, tilemapLeft: 0,  tilemapTop: 18, width: 6,  height: 2, paletteNum: 6, baseBlock: 319 },
  /* 14 MOVES_POWER_ACC */ { bg: 0, tilemapLeft: 1,  tilemapTop: 15, width: 9,  height: 4, paletteNum: 6, baseBlock: 331 },
  /* 15 MOVES_APPEAL_JAM*/ { bg: 0, tilemapLeft: 1,  tilemapTop: 15, width: 5,  height: 4, paletteNum: 6, baseBlock: 367 },
  /* 16 UNUSED2         */ { bg: 0, tilemapLeft: 22, tilemapTop: 4,  width: 0,  height: 2, paletteNum: 6, baseBlock: 387 },
  /* 17 PORTRAIT_DEX    */ { bg: 0, tilemapLeft: 1,  tilemapTop: 2,  width: 4,  height: 2, paletteNum: 7, baseBlock: 387 },
  /* 18 PORTRAIT_NICK   */ { bg: 0, tilemapLeft: 1,  tilemapTop: 12, width: 9,  height: 2, paletteNum: 6, baseBlock: 395 },
  /* 19 PORTRAIT_SPECIES*/ { bg: 0, tilemapLeft: 1,  tilemapTop: 14, width: 9,  height: 4, paletteNum: 6, baseBlock: 413 },
];

// 1:1 decomp `sPageInfoTemplate[]` (:591).
const sPageInfoTemplate: ReadonlyArray<WT> = [
  /* 0 OT     */ { bg: 0, tilemapLeft: 11, tilemapTop: 4,  width: 11, height: 2, paletteNum: 6, baseBlock: 449 },
  /* 1 ID     */ { bg: 0, tilemapLeft: 22, tilemapTop: 4,  width: 7,  height: 2, paletteNum: 6, baseBlock: 471 },
  /* 2 ABILITY*/ { bg: 0, tilemapLeft: 11, tilemapTop: 9,  width: 18, height: 4, paletteNum: 6, baseBlock: 485 },
  /* 3 MEMO   */ { bg: 0, tilemapLeft: 11, tilemapTop: 14, width: 18, height: 6, paletteNum: 6, baseBlock: 557 },
];
// 1:1 decomp `sPageSkillsTemplate[]` (:630).
const sPageSkillsTemplate: ReadonlyArray<WT> = [
  /* 0 HELD_ITEM */ { bg: 0, tilemapLeft: 10, tilemapTop: 4,  width: 10, height: 2, paletteNum: 6, baseBlock: 449 },
  /* 1 RIBBON    */ { bg: 0, tilemapLeft: 20, tilemapTop: 4,  width: 10, height: 2, paletteNum: 6, baseBlock: 469 },
  /* 2 STATS_L   */ { bg: 0, tilemapLeft: 16, tilemapTop: 7,  width: 6,  height: 6, paletteNum: 6, baseBlock: 489 },
  /* 3 STATS_R   */ { bg: 0, tilemapLeft: 27, tilemapTop: 7,  width: 3,  height: 6, paletteNum: 6, baseBlock: 525 },
  /* 4 EXP       */ { bg: 0, tilemapLeft: 24, tilemapTop: 14, width: 6,  height: 4, paletteNum: 6, baseBlock: 543 },
];
// 1:1 decomp `sPageMovesTemplate[]` (:678) — shared battle/contest.
const sPageMovesTemplate: ReadonlyArray<WT> = [
  /* 0 NAMES */ { bg: 0, tilemapLeft: 15, tilemapTop: 4,  width: 9,  height: 10, paletteNum: 6, baseBlock: 449 },
  /* 1 PP    */ { bg: 0, tilemapLeft: 24, tilemapTop: 4,  width: 6,  height: 10, paletteNum: 8, baseBlock: 539 },
  /* 2 DESC  */ { bg: 0, tilemapLeft: 10, tilemapTop: 15, width: 20, height: 4,  paletteNum: 6, baseBlock: 599 },
];

/** 1:1 decomp `sTextColors[][3]` (:708) — [bg,fg,shadow] palette indices. */
const sTextColors: ReadonlyArray<readonly number[]> = [
  [0, 1, 2], [0, 3, 4], [0, 5, 6], [0, 7, 8], [0, 9, 10], [0, 11, 12],
  [0, 13, 14], [0, 7, 8], [13, 15, 14], [0, 1, 2], [0, 3, 4], [0, 5, 6], [0, 7, 8],
];

/** 1:1 decomp include/constants/pokemon.h TYPE_* enum (sheet move_types order). */
const TYPE_ID: Record<string, number> = {
  TYPE_NORMAL: 0, TYPE_FIGHTING: 1, TYPE_FLYING: 2, TYPE_POISON: 3,
  TYPE_GROUND: 4, TYPE_ROCK: 5, TYPE_BUG: 6, TYPE_GHOST: 7, TYPE_STEEL: 8,
  TYPE_MYSTERY: 9, TYPE_FIRE: 10, TYPE_WATER: 11, TYPE_GRASS: 12,
  TYPE_ELECTRIC: 13, TYPE_PSYCHIC: 14, TYPE_ICE: 15, TYPE_DRAGON: 16,
  TYPE_DARK: 17,
};
const NUMBER_OF_MON_TYPES = 18;
// 1:1 decomp CONTEST_CATEGORY enum (include/constants/contest.h) → sheet idx.
const CONTEST_CATEGORY_ID: Record<string, number> = {
  CONTEST_CATEGORY_COOL: 0, CONTEST_CATEGORY_BEAUTY: 1, CONTEST_CATEGORY_CUTE: 2,
  CONTEST_CATEGORY_SMART: 3, CONTEST_CATEGORY_TOUGH: 4,
};
/** 1:1 decomp `sMoveTypeToOamPaletteNum[NUMBER_OF_MON_TYPES + CONTEST_
 *  CATEGORIES_COUNT]` (:907) — 18 types + 5 contest → OBJ pal slot 13/14/15. */
const sMoveTypeToOamPaletteNum: ReadonlyArray<number> = [
  13, 13, 14, 14, 13, 13, 15, 14, 13, 15, 13, 14, 15, 13, 14, 14, 15, 13, // types
  13, 14, 14, 15, 13, // COOL BEAUTY CUTE SMART TOUGH
];

/** 1:1 STRICT decomp `LoadSpriteSheet(sSpriteSheet_MoveTypes)`: tileStart
 *  dynamically allocated AFTER gReservedSpriteTileCount (= safe vs player). */
const TAG_TYPE_ICONS_GFX = 'SUMMARY_TYPE_ICONS_GFX';
let _typeIconTileStart = -1;
const TYPE_ICON_TILE_BASE = 0;            // legacy const (= replaced by _typeIconTileStart via LoadSpriteSheet)
/** 1:1 decomp `gMonFrontPicTable[]` = `gMonFrontPic_X` = anim_front.png
 *  (64×128 = 2 frames × 64 tiles). frame 0 = base..+63, frame 1 = base+64..
 *  +127 (StartSpriteAnim(.,1) → tileId += 64). 128 tiles reserved. */
const MON_PIC_TILE_BASE = 184;
const MON_PIC_FRAME_TILES = 64;           // 64×64 = 64 tiles / frame
const MON_PIC_BYTE_OFFSET = MON_PIC_TILE_BASE * 32;
/** 1:1 STRICT decomp `LoadSpritePalette`: slots dynamically allocated. */
const TAG_MON_PIC_PAL = 'SUMMARY_MON_PIC_PAL';
const TAG_STATUS_PAL = 'SUMMARY_STATUS_PAL';
const TAG_MARKINGS_PAL = 'SUMMARY_MARKINGS_PAL';
const TAG_BALL_PAL_SUMMARY = 'SUMMARY_BALL_PAL';
const TAG_MOVE_SELECTOR_PAL = 'SUMMARY_MOVE_SELECTOR_PAL';
let _monPicPalSlot = -1;
let _statusPalSlot = -1;
let _markingsPalSlot = -1;
let _ballPalSlot = -1;
let _moveSelectorPalSlot = -1;
const MON_PIC_PAL_SLOT = 1;
/** 1:1 decomp `sStatusIconsSpriteSheet` (gStatusGfx_Icons = graphics/
 *  interface/status_icons.png, 32×64 = 32 tiles). Sprite 32×8 (shape1 size1),
 *  frame = (ailment-1)*4 tiles (Poison=0/Para=4/Sleep=8/Frozen=12/Burn=16).
 *  OBJ tile 312+ (after mon-pic 2-frame 184..311). OBJ pal slot 2 (free). */
const STATUS_TILE_BASE = 312;
const STATUS_BYTE_OFFSET = STATUS_TILE_BASE * 32;
const STATUS_PAL_SLOT = 2;
/** 1:1 decomp `CreateMonMarkingAllCombosSprite` (mon_markings.c:570):
 *  sMonMarkings_Gfx (ui/interface/mon_markings.png, 32×128 = 64 tiles = 16
 *  combos × 4). Sprite 32×8 (sOamData_MarkingCombo shape1 size1), anim combo
 *  = StartSpriteAnim(MON_DATA_MARKINGS) → FRAME(combo*4). @(60,26) prio 1.
 *  Palette = sMarkings_Pal (summary_screen/markings.pal). OBJ tile 344+. */
const MARKINGS_TILE_BASE = 344;
const MARKINGS_BYTE_OFFSET = MARKINGS_TILE_BASE * 32;
const MARKINGS_PAL_SLOT = 3;
/** 1:1 decomp `CreateCaughtBallSprite` (:4069): gBallGfx_Poke (balls/
 *  poke.png 16×48 = 12 tiles, frame 0 = ball closed). ItemIdToBallId
 *  (battle_anim_throw.c:728) ITEM_POKE_BALL→BALL_POKE. Sprite 16×16
 *  (sBallOamData) @(16,136), callback dummy (static), oam.priority=3.
 *  OBJ tile 408+. (Our mons = ITEM_POKE_BALL 1:1 CreateBoxMon:2262.) */
const BALL_TILE_BASE = 408;
const BALL_BYTE_OFFSET = BALL_TILE_BASE * 32;
const BALL_PAL_SLOT = 4;
/** 1:1 decomp `sMoveSelectorSpriteSheet` (gSummaryMoveSelect_Gfx = graphics/
 *  summary_screen/move_select.png, 16×128 = 32 tiles 8×8, size 0x400). Sprite
 *  16×16 (sOamData_MoveSelector shape0 size1, 4 tiles). Frames anims
 *  Left/Right/Middle = ANIMCMD_FRAME tile 16/16+hFlip/20 ; SetMainMoveSelector
 *  Color(1) = 24/24+hFlip/28. OBJ tile 420+ (after ball 408..419). Pal slot 5
 *  (free). Loaded via .4bpp.bin + .gbapal (PLTE order, NOT LoadCompressed
 *  SpriteSheet: png-loader rebuilds the pal in order of appearance). */
const MOVE_SELECTOR_TILE_BASE = 420;
const MOVE_SELECTOR_BYTE_OFFSET = MOVE_SELECTOR_TILE_BASE * 32;
const MOVE_SELECTOR_PAL_SLOT = 5;
const MOVE_SELECTOR_SPRITES_COUNT = 10;

// ⚠️ ZERO HARDCODE (user: public/moddable project). ALL the strings
// come from `/decomp/em/strings.json` (extract-strings.mjs from
// strings.c + data/text) via `getString(label)` (decomp-strings.ts, loaded at
// boot). A modder who edits strings.c → re-extract → everything updates
// without touching the code. `_initSummaryStrings()` (called at CB2 init, after
// the boot loading of the strings) fills these `let` from getString().
let S_MEMO_NATURE_TEXT_COLOR = '';
let S_MEMO_MISC_TEXT_COLOR = '';
let S_STATS_LEFT_COLUMN_LAYOUT = '';
let S_STATS_RIGHT_COLUMN_LAYOUT = '';
let S_MOVES_PP_LAYOUT = '';
let GTEXT_X_NATURE_MET_AT_YZ = '';
let GTEXT_X_NATURE_HATCHED_AT_YZ = '';
let GTEXT_X_NATURE_MET_SOMEWHERE_AT = '';
let GTEXT_X_NATURE_HATCHED_SOMEWHERE_AT = '';
let gText_PkmnInfo = '';
let gText_PkmnSkills = '';
let gText_BattleMoves = '';
let gText_ContestMoves = '';
let gText_Cancel = '';     // "CANCEL" (slot 5 move-select)
let gText_Cancel2 = '';    // "CANCEL" (A/B button prompt)
let gText_HMMovesCantBeForgotten2 = '';  // "HM moves can't be\nforgotten now."
let gText_Info = '';
let gText_Switch = '';
let gText_RentalPkmn = '';
let gText_TypeSlash = '';
let gText_HP4 = '';
let gText_Attack3 = '';
let gText_Defense3 = '';
let gText_SpAtk4 = '';
let gText_SpDef4 = '';
let gText_Speed2 = '';
let gText_ExpPoints = '';
let gText_NextLv = '';
let gText_Status = '';
let gText_Power = '';
let gText_Accuracy2 = '';
let gText_Appeal = '';
let gText_Jam = '';
let gText_None = '';
let gText_OneDash = '';
let gText_TwoDashes = '';
let gText_ThreeDashes = '';
let gText_RibbonsVar1 = '';   // "RIBBONS: {STR_VAR_1}" (placeholder substituted)
let gText_EggNickname = '';
let gText_FiveMarks = '';
let gText_EggWillTakeALongTime = '';
let gText_EggWillTakeSomeTime = '';
let gText_EggWillHatchSoon = '';
let gText_EggAboutToHatch = '';
let gText_OddEggFoundByCouple = '';
let gText_OTSlash = '';
let gText_LevelSymbol = '';
let gText_NumberClear01 = '';
let gText_IDNumber2 = '';
let gText_MaleSymbol = '';
let gText_FemaleSymbol = '';
let _summaryStringsReady = false;

/** Fills the strings from the extracted decomp (strings.json via
 *  decomp-strings.ts, loaded at boot). 1:1, zero hardcode. Idempotent. */
function _initSummaryStrings(): void {
  S_MEMO_NATURE_TEXT_COLOR = getString('sMemoNatureTextColor');
  S_MEMO_MISC_TEXT_COLOR = getString('sMemoMiscTextColor');
  S_STATS_LEFT_COLUMN_LAYOUT = getString('sStatsLeftColumnLayout');
  S_STATS_RIGHT_COLUMN_LAYOUT = getString('sStatsRightColumnLayout');
  S_MOVES_PP_LAYOUT = getString('sMovesPPLayout');
  GTEXT_X_NATURE_MET_AT_YZ = getString('gText_XNatureMetAtYZ');
  GTEXT_X_NATURE_HATCHED_AT_YZ = getString('gText_XNatureHatchedAtYZ');
  GTEXT_X_NATURE_MET_SOMEWHERE_AT = getString('gText_XNatureMetSomewhereAt');
  GTEXT_X_NATURE_HATCHED_SOMEWHERE_AT = getString('gText_XNatureHatchedSomewhereAt');
  gText_PkmnInfo = getString('gText_PkmnInfo');
  gText_PkmnSkills = getString('gText_PkmnSkills');
  gText_BattleMoves = getString('gText_BattleMoves');
  gText_ContestMoves = getString('gText_ContestMoves');
  gText_Cancel = getString('gText_Cancel');
  gText_Cancel2 = getString('gText_Cancel2');
  gText_Info = getString('gText_Info');
  gText_Switch = getString('gText_Switch');
  gText_RentalPkmn = getString('gText_RentalPkmn');
  gText_TypeSlash = getString('gText_TypeSlash');
  gText_HP4 = getString('gText_HP4');
  gText_Attack3 = getString('gText_Attack3');
  gText_Defense3 = getString('gText_Defense3');
  gText_SpAtk4 = getString('gText_SpAtk4');
  gText_SpDef4 = getString('gText_SpDef4');
  gText_Speed2 = getString('gText_Speed2');
  gText_ExpPoints = getString('gText_ExpPoints');
  gText_NextLv = getString('gText_NextLv');
  gText_Status = getString('gText_Status');
  gText_Power = getString('gText_Power');
  gText_Accuracy2 = getString('gText_Accuracy2');
  gText_Appeal = getString('gText_Appeal');
  gText_Jam = getString('gText_Jam');
  gText_None = getString('gText_None');
  gText_OneDash = getString('gText_OneDash');
  gText_TwoDashes = getString('gText_TwoDashes');
  gText_ThreeDashes = getString('gText_ThreeDashes');
  gText_RibbonsVar1 = getString('gText_RibbonsVar1');
  gText_EggNickname = getString('gText_EggNickname');
  gText_FiveMarks = getString('gText_FiveMarks');
  gText_EggWillTakeALongTime = getString('gText_EggWillTakeALongTime');
  // 1:1 decomp strings.c:517. gText_HMMovesCantBeForgotten2 is in strings.json
  // (identical text) → direct getString, no more inline French fallback.
  gText_HMMovesCantBeForgotten2 = getString('gText_HMMovesCantBeForgotten2');
  gText_EggWillTakeSomeTime = getString('gText_EggWillTakeSomeTime');
  gText_EggWillHatchSoon = getString('gText_EggWillHatchSoon');
  gText_EggAboutToHatch = getString('gText_EggAboutToHatch');
  gText_OddEggFoundByCouple = getString('gText_OddEggFoundByCouple');
  gText_OTSlash = getString('gText_OTSlash');
  gText_LevelSymbol = getString('gText_LevelSymbol');
  gText_NumberClear01 = getString('gText_NumberClear01');
  gText_IDNumber2 = getString('gText_IDNumber2');
  gText_MaleSymbol = getString('gText_MaleSymbol');
  gText_FemaleSymbol = getString('gText_FemaleSymbol');
  _summaryStringsReady = true;
}

/** 1:1 decomp `sBgTemplates[]` (:319). */
const SUMMARY_WIN_MAP_BASE = 31;     // BG0
const SUMMARY_BG1_MAP_BASE = 27;     // BG1 (page scroll A)
const SUMMARY_BG2_MAP_BASE = 25;     // BG2 (page scroll B)
const SUMMARY_BG3_MAP_BASE = 29;     // BG3 (page INFO)
const SUMMARY_TILES_CHAR_BASE = 2;   // BG1/2/3 tiles

// 1:1 decomp BG_COORD_* (gba/bg.h).
const BG_COORD_SET = 0;
const BG_COORD_ADD = 1;
const BG_COORD_SUB = 2;

/* ============================================================================
 * State — mirror of `sMonSummaryScreen` (struct decomp:128)
 * ========================================================================== */

interface SummaryData {
  species: number;       // 1:1 PokeSummary.species (u16 id)
  species2: number;      // 1:1 PokeSummary.species2 (species, or SPECIES_EGG=0 if egg)
  exp: number;
  level: number;
  abilityNum: number;
  item: number;          // 1:1 PokeSummary.item (u16 id, 0 = ITEM_NONE)
  pid: number;           // personality
  isEgg: boolean;
  moves: number[];       // 1:1 PokeSummary.moves[4] (u16 ids, 0 = MOVE_NONE)
  pp: number[];          // 4 current pp
  ppMax: number[];       // 4 pp max
  currentHP: number; maxHP: number;
  atk: number; def: number; spatk: number; spdef: number; speed: number;
  friendship: number;
  OTGender: number;      // 0 male / 1 female
  nature: number;        // index 0..24
  OTName: string;
  OTID: number;
  ribbonCount: number;
  ailment: number;       // AILMENT_NONE=0 / 1..6
  metLocation: number;   // 1:1 PokeSummary.metLocation (u8 id; MAPSEC debt → 0)
  metLevel: number;      // 1:1 PokeSummary.metLevel (u8)
  pokeball: number;      // 1:1 MON_DATA_POKEBALL (id)
  markings: number;      // 1:1 MON_DATA_MARKINGS (0..15 bitfield)
}

interface SummaryState {
  callback: (() => void) | null;
  currentMon: Pokemon | null;
  summary: SummaryData;
  /** 1:1 decomp `bgTilemapBuffers[PSS_PAGE_COUNT][2][0x400]` = per page ONE
   *  CONTIGUOUS buffer of 0x800 u16 (screenSize=1, 64×32): SC0 = [0..0x3FF]
   *  (cols 0-31, decomp `[page][0]`); SC1 = [0x400..0x7FF] (cols 32-63,
   *  decomp `[page][1]`). INFO: SC0=info, SC1=infoEgg. SKILLS/BATTLE/CONTEST:
   *  SC1=content (revealed by scrolling hofs 0→256), SC0=empty. */
  bgTilemapBuffers: Uint16Array[];     // [PSS_PAGE_COUNT] (each 0x800 u16)
  mode: number;
  curMonIndex: number;
  maxMonIndex: number;
  currPageIndex: number;
  minPageIndex: number;
  maxPageIndex: number;
  bgDisplayOrder: number;
  windowIds: number[];                 // [8] (WINDOW_NONE = empty)
  switchCounter: number;
  /** 1:1 decomp `sMonSummaryScreen->firstMoveIndex` (u8 0..MAX_MON_MOVES) —
   *  move selection cursor (4 = CANCEL/new move slot). */
  firstMoveIndex: number;
  /** 1:1 decomp `sMonSummaryScreen->secondMoveIndex` — 2nd cursor (reorder). */
  secondMoveIndex: number;
  /** 1:1 decomp `sMonSummaryScreen->newMove` — MOVE_NONE in NORMAL mode
   *  (our party→SUMMARY flow; slot 5 shows "CANCEL"). 0 = MOVE_NONE. */
  newMove: number;
  /** 1:1 decomp `sMonSummaryScreen->lockMovesFlag` — FALSE in NORMAL mode
   *  (TRUE = context forbidding reorder, e.g. Battle Factory). */
  lockMovesFlag: boolean;
  /** 1:1 decomp `sMonSummaryScreen->lockMonFlag` — TRUE in SELECT_MOVE mode
   *  (forbids changing Pokémon with ▲▼ during the forget choice). */
  lockMonFlag: boolean;
}

// 1:1 decomp enum (include/pokemon_summary_screen.h:20-25):
//   SUMMARY_MODE_NORMAL=0, LOCK_MOVES=1, BOX=2, SELECT_MOVE=3.
const SUMMARY_MODE_NORMAL = 0;
const SUMMARY_MODE_SELECT_MOVE = 3;
// 1:1 decomp `MAX_MON_MOVES` (include/constants/global.h) — extracted in
// decomp-data global-data.ts. Replaces local hardcode = 4.

/** 1:1 decomp `sMoveSlotToReplace` (pokemon_summary_screen.c:160). Move slot
 *  to forget, chosen in SELECT_MOVE mode (0..3), or MAX_MON_MOVES (4) if
 *  cancelled. Read by `GetMoveSlotToReplace()` after closing. */
let _moveSlotToReplace = 0;

/** 1:1 decomp `GetMoveSlotToReplace(void)` (:2333). */
export function GetMoveSlotToReplace(): number {
  return _moveSlotToReplace;
}

/** Temp for Task_PrintBattleMoves case 6→7 (the decomp stores the move ID in
 *  data[1]; our moves are string enums → module-level temp). */
let _pbmPendingMove = 0;

function _emptySummary(): SummaryData {
  return {
    species: 0, species2: 0, exp: 0, level: 0, abilityNum: 0, item: 0, pid: 0,
    isEgg: false, moves: [0, 0, 0, 0], pp: [0, 0, 0, 0], ppMax: [0, 0, 0, 0],
    currentHP: 0, maxHP: 0, atk: 0, def: 0, spatk: 0, spdef: 0, speed: 0,
    friendship: 0, OTGender: 0, nature: 0, OTName: '', OTID: 0, ribbonCount: 0,
    ailment: 0, metLocation: 0, metLevel: 0,
    pokeball: 0, markings: 0,
  };
}

const sMon: SummaryState = {
  callback: null, currentMon: null, summary: _emptySummary(),
  bgTilemapBuffers: [], mode: SUMMARY_MODE_NORMAL, curMonIndex: 0, maxMonIndex: 0,
  currPageIndex: 0, minPageIndex: 0, maxPageIndex: 3, bgDisplayOrder: 0,
  windowIds: [WINDOW_NONE, WINDOW_NONE, WINDOW_NONE, WINDOW_NONE, WINDOW_NONE, WINDOW_NONE, WINDOW_NONE, WINDOW_NONE],
  switchCounter: 0,
  firstMoveIndex: 0, secondMoveIndex: 0, newMove: 0, lockMovesFlag: false, lockMonFlag: false,
};

let _isOpen = false;
let _phase: 'idle' | 'open' | 'fading_out' = 'idle';
let _inputTaskId = -1;
let _graphicsReady = false;
let _graphicsLoading = false;
let _cryPlayed = false;
let _typeSpriteIds: number[] = [];
let _monPicSpriteId = -1;
let _statusSpriteId = -1;
let _markingsSpriteId = -1;
let _ballSpriteId = -1;
/** Party list (UP/DOWN) — 1:1 decomp `monList.mons` (= gPlayerParty). */
let _monList: Pokemon[] = [];
/** 1:1 decomp `gLastViewedMonIndex` (pokemon_summary_screen.c:190) — set on
 *  close = curMonIndex. The party menu puts its cursor back there on return. */
let _lastViewedMonIndex = 0;

// 1:1 decomp `HOENN_DEX_COUNT` — bound for _speciesToPokedexNum (the id-indexed
// dex numbers live in game-data: sSpeciesToHoennPokedexNum / SpeciesToHoenn…).
let _hoennDexCount = 202;
let _hoennCountLoaded = false;

/* ============================================================================
 * Assets
 * ========================================================================== */

interface SummaryAssets {
  tiles: Uint8Array;
  pageInfoTilemap: Uint16Array;
  pageInfoEggTilemap: Uint16Array;
  pageSkillsTilemap: Uint16Array;
  pageBattleMovesTilemap: Uint16Array;
  pageContestMovesTilemap: Uint16Array;
  tilesPalette: Uint16Array;
  moveTypesTiles: Uint8Array;
  moveTypesPal: Uint16Array;
  aButtonTiles: Uint8Array;
  /** 1:1 decomp `gPPTextPalette` (graphics/battle_interface/text_pp.pal) —
   *  loaded at BG_PLTT_ID(8)+1; the MOVE_PP window is paletteNum 8 (otherwise
   *  PP rendered black = bug spotted by user). */
  ppTextPal: Uint16Array;
  /** 1:1 decomp `sMarkings_Pal` (summary_screen/markings.pal) — OBJ palette
   *  of the PC markings sprite (passed to CreateMonMarkingAllCombosSprite). */
  markingsPal: Uint16Array;
  /** 1:1 decomp `gBallGfx_Poke` (balls/poke.4bpp.bin, PLTT-indexed) +
   *  `gBallPal_Poke` (balls/poke.gbapal, EXACT PLTE order). Loaded
   *  separately (NOT LoadCompressedSpriteSheet, which rebuilds the palette
   *  in order of appearance → white rendered grey). */
  ballTiles: Uint8Array;
  ballPal: Uint16Array;
  /** 1:1 decomp `gSummaryMoveSelect_Gfx`+`_Pal` (move_select.png, PLTT-indexed
   *  → .4bpp.bin + .gbapal EXACT PLTE order, like the Poké Ball). */
  moveSelectTiles: Uint8Array;
  moveSelectPal: Uint16Array;
  /** 1:1 decomp `gSummaryScreen_MoveEffect_Battle_Tilemap` (effect_battle.bin,
   *  u16) = gfx of `sPowerAccSlidingWindow` (battle EFFECT, w10 h7). */
  effectBattleTilemap: Uint16Array;
  /** 1:1 decomp `gSummaryScreen_MoveEffect_Contest_Tilemap` (effect_contest
   *  .bin) = gfx of `sAppealJamSlidingWindow` (contest EFFECT, w10 h7). */
  effectContestTilemap: Uint16Array;
  /** 1:1 decomp `gSummaryScreen_MoveEffect_Cancel_Tilemap` (effect_cancel.bin)
   *  = slot "CANCEL"/5th move (TilemapFiveMovesDisplay). */
  effectCancelTilemap: Uint16Array;
  /** 1:1 decomp `sStatusTilemap` (summary_screen/status_tilemap.bin) = gfx of
   *  `sStatusSlidingWindow1/2` (STATUS window slide, w10 h2, top18/top50). */
  statusTilemap: Uint16Array;
}

let _assets: SummaryAssets | null = null;
let _assetsLoading: Promise<SummaryAssets> | null = null;

async function _loadAssets(): Promise<SummaryAssets> {
  if (_assets) return _assets;
  if (_assetsLoading) return _assetsLoading;
  _assetsLoading = (async () => {
    const [tiles, pInfo, pInfoEgg, pSkills, pBattle, pContest, tilesPal, mtTiles, mtPal, aBtn, ppPal, mkPal, blTiles, blPal,
      msTiles, msPal, effBat, effCon, effCan, statTm] =
      await Promise.all([
        loadTileBin('/decomp/em/summary_screen/tiles.png', 4),
        loadTilemapBin('/decomp/em/summary_screen/page_info.bin'),
        loadTilemapBin('/decomp/em/summary_screen/page_info_egg.bin'),
        loadTilemapBin('/decomp/em/summary_screen/page_skills.bin'),
        loadTilemapBin('/decomp/em/summary_screen/page_battle_moves.bin'),
        loadTilemapBin('/decomp/em/summary_screen/page_contest_moves.bin'),
        loadGbaPal('/decomp/em/summary_screen/tiles.pal'),
        loadTileBin('/decomp/em/types/move_types.png', 4),
        loadGbaPal('/decomp/em/types/move_types.gbapal'),
        loadTileBin('/decomp/em/summary_screen/a_button.png', 4),
        loadGbaPal('/decomp/em/battle_interface/text_pp.pal'),
        loadGbaPal('/decomp/em/summary_screen/markings.pal'),
        loadTileBin('/decomp/em/balls/poke.4bpp.bin', 4),
        loadGbaPal('/decomp/em/balls/poke.gbapal'),
        loadTileBin('/decomp/em/summary_screen/move_select.4bpp.bin', 4),
        loadGbaPal('/decomp/em/summary_screen/move_select.gbapal'),
        loadTilemapBin('/decomp/em/summary_screen/effect_battle.bin'),
        loadTilemapBin('/decomp/em/summary_screen/effect_contest.bin'),
        loadTilemapBin('/decomp/em/summary_screen/effect_cancel.bin'),
        loadTilemapBin('/decomp/em/summary_screen/status_tilemap.bin'),
      ]);
    _assets = {
      tiles, pageInfoTilemap: pInfo, pageInfoEggTilemap: pInfoEgg,
      pageSkillsTilemap: pSkills, pageBattleMovesTilemap: pBattle,
      pageContestMovesTilemap: pContest, tilesPalette: tilesPal,
      moveTypesTiles: mtTiles, moveTypesPal: mtPal, aButtonTiles: aBtn,
      ppTextPal: ppPal, markingsPal: mkPal, ballTiles: blTiles, ballPal: blPal,
      moveSelectTiles: msTiles, moveSelectPal: msPal,
      effectBattleTilemap: effBat, effectContestTilemap: effCon,
      effectCancelTilemap: effCan, statusTilemap: statTm,
    };
    return _assets;
  })();
  return _assetsLoading;
}

/* ============================================================================
 * BG buffer handling — faithful to the decomp model (WRAM buffer + VRAM copy)
 * adapted to our runtime (direct VRAM + hofs). 1:1 semantics:
 *   SetBgTilemapBuffer / ScheduleBgCopyTilemapToVram / ChangeBgX / SetBgAttribute
 * ========================================================================== */

/** Which page each BG (1,2,3) shows (1:1 decomp `SetBgTilemapBuffer`). */
const _bgBufRef: number[] = [0, 0, 0, 0];
/** 1:1 decomp `ChangeBgX` fixed-point (bg.c): x 32-bit, hofs = x>>8. */
const _bgX = [0, 0, 0, 0];

function _bgMapBase(bg: number): number {
  return bg === 1 ? SUMMARY_BG1_MAP_BASE : bg === 2 ? SUMMARY_BG2_MAP_BASE : SUMMARY_BG3_MAP_BASE;
}

/** 1:1 decomp `SetBgTilemapBuffer(bg, &bgTilemapBuffers[page][0])`. Our
 *  page buffer = 0x800 contiguous u16 (SC0+SC1) = the screenSize=1 tilemap. */
function _setBgTilemapBuffer(bg: number, page: number): void {
  _bgBufRef[bg] = page;
}
/** 1:1 decomp `GetBgTilemapBuffer(bg)` → linked page. */
function _getBgPage(bg: number): number {
  return _bgBufRef[bg];
}

/** 1:1 decomp `ScheduleBgCopyTilemapToVram(bg)` — copies the linked page
 *  buffer (0x800 u16 = SC0+SC1) to the VRAM mapBase of the BG (= bg.tilemap
 *  view, 2048 entries screenSize=1). */
function _scheduleBgCopy(bg: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (bg === 0) { /* BG0 = windows, handled by CopyWindowToVram */ return; }
  const buf = sMon.bgTilemapBuffers[_bgBufRef[bg]];
  if (!buf) return;
  const base = _bgMapBase(bg) * 0x800;
  const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  rt.gba.vram.set(bytes, base);              // 0x1000 bytes = SC0 + SC1
}

/** 1:1 decomp `ChangeBgX(bg, value, mode)` (bg.c). */
function _changeBgX(bg: number, value: number, mode: number): void {
  if (mode === BG_COORD_SET) _bgX[bg] = value;
  else if (mode === BG_COORD_ADD) _bgX[bg] += value;
  else if (mode === BG_COORD_SUB) _bgX[bg] -= value;
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.bg(bg as 0 | 1 | 2 | 3).config.hofs = (_bgX[bg] >> 8) & 0x1FF;
}

/** 1:1 decomp `SetBgAttribute(bg, BG_ATTR_PRIORITY, p)`. */
function _setBgPriority(bg: number, p: number): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.bg(bg as 0 | 1 | 2 | 3).config.priority = p;
}

/** 1:1 decomp `SetBgTilemapPalette(bg, x, y, w, h, pal)`: forces the palette
 *  nibble of the buffer's tiles in the rect (tile entry bits 12-15). */
function _setBgTilemapPalette(bg: number, x: number, y: number, w: number, h: number, pal: number): void {
  const buf = sMon.bgTilemapBuffers[_bgBufRef[bg]];
  if (!buf) return;
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      const i = row * 32 + col;
      if (i >= 0 && i < buf.length) buf[i] = (buf[i] & 0x0FFF) | ((pal & 0xF) << 12);
    }
  }
}

/* ============================================================================
 * 1:1 decomp `InitBGs` (:1302)
 * ========================================================================== */

function _initBGs(rt: ReturnType<typeof getRuntime>): void {
  if (!rt) return;
  // 1:1 decomp `ResetVramOamAndBgCntRegs()` (menu_helpers.c:94) — SHARED function
  // (gba-window-system) instead of the block copied inline.
  ResetVramOamAndBgCntRegs();

  // 1:1 sBgTemplates (:319). BG0 charBase0 mapBase31 prio0; BG1 charBase2
  // mapBase27 screenSize1 prio1; BG2 charBase2 mapBase25 ss1 prio2; BG3
  // charBase2 mapBase29 ss1 prio3.
  const cfg = (n: 0 | 1 | 2 | 3) => rt.gba.bg(n).config;
  const b0 = cfg(0);
  b0.charBaseIndex = 0; b0.mapBaseIndex = SUMMARY_WIN_MAP_BASE; b0.screenSize = 0;
  b0.paletteMode = 0; b0.priority = 0; b0.visible = true; b0.hofs = 0; b0.vofs = 0;
  const setPageBg = (n: 1 | 2 | 3, mapBase: number, prio: number) => {
    const c = cfg(n);
    c.charBaseIndex = SUMMARY_TILES_CHAR_BASE; c.mapBaseIndex = mapBase;
    c.screenSize = 1; c.paletteMode = 0; c.priority = prio; c.visible = true;
    c.hofs = 0; c.vofs = 0;
  };
  setPageBg(1, SUMMARY_BG1_MAP_BASE, 1);
  setPageBg(2, SUMMARY_BG2_MAP_BASE, 2);
  setPageBg(3, SUMMARY_BG3_MAP_BASE, 3);
  for (let i = 0; i < 4; i++) { _bgX[i] = 0; }

  // 1:1 InitBGs: SetBgTilemapBuffer(1, BATTLE_MOVES[0]); (2, SKILLS[0]);
  // (3, INFO[0]). ResetAllBgsCoordinates. ScheduleBgCopy 1/2/3.
  _setBgTilemapBuffer(1, PSS_PAGE_BATTLE_MOVES);
  _setBgTilemapBuffer(2, PSS_PAGE_SKILLS);
  _setBgTilemapBuffer(3, PSS_PAGE_INFO);
  // 1:1 decomp `ResetAllBgsCoordinates()` (menu_helpers.c:106) — SHARED fn.
  ResetAllBgsCoordinates();
  // DISPCNT: BG0-3 ON + OBJ ON + OBJ 1D map.
  rt.SetGpuReg(0x00, 0x1000 | 0x40 | 0x100 | 0x200 | 0x400 | 0x800);
  rt.SetGpuReg(0x50, 0); // BLDCNT = 0
  ShowBg(0); ShowBg(1); ShowBg(2); ShowBg(3);
}

/* ============================================================================
 * 1:1 decomp `DecompressGraphics` (:1321) + mon data extraction
 * ========================================================================== */

function _allocBgBuffers(): void {
  sMon.bgTilemapBuffers = [];
  for (let p = 0; p < PSS_PAGE_COUNT; p++) {
    sMon.bgTilemapBuffers.push(new Uint16Array(0x800)); // SC0 + SC1 contiguous
  }
}

/** Loads gfx/tilemaps/palettes (1:1 DecompressGraphics, spread async). */
function _loadSummaryGraphicsCb2(rt: ReturnType<typeof getRuntime>): boolean {
  if (!rt) return false;
  if (_graphicsReady) return true;
  if (_graphicsLoading) return false;
  _graphicsLoading = true;
  void _loadAssets().then(async (a) => {
    const r = getRuntime();
    if (!r) { _graphicsLoading = false; return; }
    _allocBgBuffers();
    // case 0: tiles → BG charBase 2.
    r.gba.vram.set(a.tiles, SUMMARY_TILES_CHAR_BASE * 0x4000);
    // case 1-5: LZDecompressWram page tilemaps → bgTilemapBuffers. Decomp
    // `[page][0]` = SC0 (offset 0); `[page][1]` = SC1 (offset 0x400).
    // INFO: SC0=info, SC1=infoEgg. SKILLS/BATTLE/CONTEST: SC1=content.
    sMon.bgTilemapBuffers[PSS_PAGE_INFO].set(a.pageInfoTilemap.subarray(0, 0x400), 0);
    sMon.bgTilemapBuffers[PSS_PAGE_INFO].set(a.pageInfoEggTilemap.subarray(0, 0x400), 0x400);
    sMon.bgTilemapBuffers[PSS_PAGE_SKILLS].set(a.pageSkillsTilemap.subarray(0, 0x400), 0x400);
    sMon.bgTilemapBuffers[PSS_PAGE_BATTLE_MOVES].set(a.pageBattleMovesTilemap.subarray(0, 0x400), 0x400);
    sMon.bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES].set(a.pageContestMovesTilemap.subarray(0, 0x400), 0x400);
    // case 6: LoadCompressedPalette(gSummaryScreen_Pal, BG_PLTT_ID(0),
    // 8*PLTT_SIZE_4BPP) + LoadPalette(gPPTextPalette, BG_PLTT_ID(8)+1,
    // PLTT_SIZEOF(16-1)) — the 2nd = PP palette (MOVE_PP window paletteNum 8,
    // otherwise PP renders black). 8 pals = 128 colours.
    LoadPalette(a.tilesPalette, 0, 8 * 16 * 2);
    LoadPalette(a.ppTextPal, BG_PLTT_ID(8) + 1, 15 * 2);
    // case 7/12: sSpriteSheet_MoveTypes → OBJ VRAM; gMoveTypes_Pal → OBJ
    // pal slots 13/14/15 (3 pals).
    // 1:1 STRICT decomp `LoadSpriteSheet(sSpriteSheet_MoveTypes)` — tag system
    // allocates after the reserved player zone.
    _typeIconTileStart = LoadSpriteSheet({
      data: a.moveTypesTiles, size: a.moveTypesTiles.length, tag: TAG_TYPE_ICONS_GFX,
    });
    r.LoadPaletteObj(a.moveTypesPal, OBJ_PLTT_ID(13));
    // case 9/10: sStatusIconsSpriteSheet (gStatusGfx_Icons = status_icons
    // .png) → OBJ VRAM + sStatusIconsSpritePalette → OBJ pal slot 2.
    try {
      const st = await r.LoadCompressedSpriteSheet('/decomp/em/ui/interface/status_icons.png', STATUS_BYTE_OFFSET);
      _statusPalSlot = LoadSpritePalette({ data: st.palette, tag: TAG_STATUS_PAL });
    } catch (e) { console.error('[summary] status icons load failed:', e); }
    // 1:1 CreateMonMarkingAllCombosSprite: sMonMarkings_Gfx → OBJ VRAM,
    // palette = sMarkings_Pal (summary_screen/markings.pal, NOT the png pal).
    try {
      await r.LoadCompressedSpriteSheet('/decomp/em/ui/interface/mon_markings.png', MARKINGS_BYTE_OFFSET);
      _markingsPalSlot = LoadSpritePalette({ data: a.markingsPal, tag: TAG_MARKINGS_PAL });
    } catch (e) { console.error('[summary] markings load failed:', e); }
    // 1:1 CreateCaughtBallSprite: gBallGfx_Poke (poke.4bpp.bin, PLTT-indexed)
    // → OBJ VRAM + gBallPal_Poke (poke.gbapal, EXACT PLTE order) → OBJ pal.
    // NOT LoadCompressedSpriteSheet (rebuilds the palette in order of
    // appearance → mixed indices → white rendered grey = user bug).
    try {
      r.gba.objVram.set(a.ballTiles, BALL_TILE_BASE * 32);
      // 1:1 STRICT bitmap allocator sync.
      MarkObjTilesAllocated(BALL_TILE_BASE * 32, a.ballTiles.length);
      _ballPalSlot = LoadSpritePalette({ data: a.ballPal, tag: TAG_BALL_PAL_SUMMARY });
    } catch (e) { console.error('[summary] ball gfx load failed:', e); }
    // 1:1 decomp `sMoveSelectorSpriteSheet`/`sMoveSelectorSpritePal` (loaded
    // by CreateMoveSelectorSprites on first need; here we preload into OBJ
    // VRAM/pal — .4bpp.bin + .gbapal EXACT PLTE order, NOT LoadCompressed
    // SpriteSheet, like the Poké Ball).
    try {
      r.gba.objVram.set(a.moveSelectTiles, MOVE_SELECTOR_BYTE_OFFSET);
      // 1:1 STRICT bitmap allocator sync.
      MarkObjTilesAllocated(MOVE_SELECTOR_BYTE_OFFSET, a.moveSelectTiles.length);
      _moveSelectorPalSlot = LoadSpritePalette({ data: a.moveSelectPal, tag: TAG_MOVE_SELECTOR_PAL });
    } catch (e) { console.error('[summary] move-select gfx load failed:', e); }
    // 1:1 LoadMonGfxAndSprite (:3900): mon front pic → OBJ VRAM + palette.
    const mon = sMon.currentMon;
    if (mon) {
      // 1:1 LoadMonGfxAndSprite (:3900): gMonFrontPicTable[species2] =
      // anim_front.png 2 frames (front.png if egg / HasTwoFrames FALSE).
      await _loadMonFrontPic(r, mon);
    }
    await preloadFrontPicAnims();   // 2-frame AnimCmd sequences (front-pic-anims.json)
    if (!_hoennCountLoaded) {
      try {
        const dj = await fetch('/decomp/em/species-dex-numbers.json').then((rsp) => rsp.json());
        _hoennDexCount = dj.__HOENN_DEX_COUNT ?? 202;
      } catch (e) { console.error('[summary] species-dex-numbers load failed:', e); }
      _hoennCountLoaded = true;
    }
    _graphicsReady = true;
    _graphicsLoading = false;
  }).catch((e) => { console.error('[summary] graphics load failed:', e); _graphicsLoading = false; });
  return false;
}

/** 1:1 decomp `CalculatePPWithBonus(move, ppBonuses, moveIndex)` (pokemon.c) —
 *  basePP + basePP*20*bonus/100. bonus = 2 bits/slot in ppBonuses. */
function _calcPpWithBonus(move: number, ppBonuses: number, idx: number): number {
  return CalculatePPWithBonus(move, ppBonuses, idx);  // canonical 1:1 (party-storage)
}

/** 1:1 decomp `GetAilmentFromStatus(u32 status)` (party_menu.c:4694) — status1
 *  bitfield → AILMENT_* (NONE=0, PSN=1, PRZ=2, SLP=3, FRZ=4, BRN=5). Masks via
 *  resolveDecompConstant (STATUS1_* = expressions evaluated from battle-data). */
function _getAilmentFromStatus(status: number): number {
  const S = (n: string): number => resolveDecompConstant(n) ?? 0;
  if (status & (S('STATUS1_POISON') | S('STATUS1_TOXIC_POISON'))) return 1;
  if (status & S('STATUS1_PARALYSIS')) return 2;
  if (status & S('STATUS1_SLEEP')) return 3;
  if (status & S('STATUS1_FREEZE')) return 4;
  if (status & S('STATUS1_BURN')) return 5;
  return 0;
}

/** 1:1 decomp `CopyMonToSummaryStruct` + `ExtractMonDataToSummaryStruct`
 *  (:1386/:1400). Source = Pokemon (gPlayerParty). All via native fields /
 *  GetMonData; species/species2/moves/item = ids (u16) 1:1 PokeSummary. */
function _extractMonData(mon: Pokemon): void {
  const s = _emptySummary();
  s.species = mon.species;                          // MON_DATA_SPECIES
  s.species2 = mon.isEgg ? 0 : mon.species;         // MON_DATA_SPECIES_OR_EGG (SPECIES_EGG=0)
  s.level = mon.level;                              // MON_DATA_LEVEL
  s.pid = mon.personality >>> 0;                    // MON_DATA_PERSONALITY
  s.abilityNum = mon.abilityNum;                    // MON_DATA_ABILITY_NUM (1:1, plus pid&1)
  s.item = mon.heldItem;                            // MON_DATA_HELD_ITEM (id, 0 = ITEM_NONE)
  s.isEgg = !!mon.isEgg;                            // MON_DATA_IS_EGG
  s.nature = s.pid % 25;                            // GetNature = pid % NUM_NATURES
  s.currentHP = mon.hp; s.maxHP = mon.maxHP;        // MON_DATA_HP / MAX_HP
  s.atk = mon.attack; s.def = mon.defense;          // stats 1:1 CalculateMonStats (native fields)
  s.spatk = mon.spAttack; s.spdef = mon.spDefense; s.speed = mon.speed;
  s.OTName = mon.otName || GetPlayerNameString();  // MON_DATA_OT_NAME
  s.OTID = mon.otId >>> 0;                          // MON_DATA_OT_ID
  s.OTGender = mon.otGender;                        // MON_DATA_OT_GENDER
  s.metLocation = mon.metLocation;                  // MON_DATA_MET_LOCATION (MAPSEC debt)
  s.metLevel = mon.metLevel;                        // MON_DATA_MET_LEVEL
  s.pokeball = mon.pokeball;                        // MON_DATA_POKEBALL (id)
  s.markings = mon.markings;                        // MON_DATA_MARKINGS
  s.friendship = mon.friendship;                    // MON_DATA_FRIENDSHIP
  s.ribbonCount = GetMonData(mon, MON_DATA_RIBBON_COUNT) as number;  // 1:1 (instead of the hardcoded 0)
  s.ailment = _getAilmentFromStatus(mon.status >>> 0);              // MON_DATA_STATUS → ailment
  // moves + pp (ids 1:1); ppMax = CalculatePPWithBonus(move, ppBonuses, i).
  for (let i = 0; i < 4; i++) {
    const move = mon.moves[i];
    s.moves[i] = move;
    s.pp[i] = mon.pp[i];
    s.ppMax[i] = move ? _calcPpWithBonus(move, mon.ppBonuses, i) : 0;
  }
  // exp 1:1 (MON_DATA_EXP). Invariant CreateBoxMon: exp >= table[growth][L].
  const growth = gSpeciesInfo[mon.species]?.growthRate;
  const expForLevel = growth ? getExperienceForLevel(growth, mon.level) : 0;
  s.exp = Math.max(mon.experience >>> 0, expForLevel);
  sMon.summary = s;
}

/* ============================================================================
 * Windows — 1:1 ResetWindows / PrintTextOnWindow / AddWindowFromTemplateList
 * ========================================================================== */

/** Real runtime window id per template-id (sSummaryTemplate). */
let _labelWindowIds: number[] = [];

/** 1:1 decomp `ResetWindows` (:2721) — InitWindows(sSummaryTemplate). */
function _resetWindows(): void {
  _labelWindowIds = InitWindows(sSummaryTemplate as unknown as Parameters<typeof InitWindows>[0]);
  for (let i = 0; i < PSS_LABEL_WINDOW_END; i++) FillWindowPixelBuffer(i, 0);
  for (let i = 0; i < sMon.windowIds.length; i++) sMon.windowIds[i] = WINDOW_NONE;
}

/** 1:1 decomp `PrintTextOnWindow(wid,str,x,y,ls,colorId)` (:2733) =
 *  AddTextPrinterParameterized4(wid, FONT_NORMAL, x, y, 0, ls, sTextColors
 *  [colorId], 0, str). Our validated primitive = Param3 (default
 *  line-spacing, sufficient: validated A/B on the multi-line memo). */
function _printTextOnWindow(windowId: number, str: string | Uint8Array, x: number, y: number, _ls: number, colorId: number): void {
  if (windowId === WINDOW_NONE) return;
  AddTextPrinterParameterized3(windowId, FONT_NORMAL, x, y, sTextColors[colorId] ?? sTextColors[0], TEXT_SKIP_DRAW, str);
}

/** 1:1 decomp `AddWindowFromTemplateList` (:2990). */
function _addWindowFromTemplateList(template: ReadonlyArray<WT>, templateId: number): number {
  let wid = sMon.windowIds[templateId];
  if (wid === WINDOW_NONE) {
    wid = AddWindow(template[templateId] as Parameters<typeof AddWindow>[0]);
    FillWindowPixelBuffer(wid, 0);
    sMon.windowIds[templateId] = wid;
  }
  return wid;
}

/** 1:1 decomp `RemoveWindowByIndex` (:3001). */
function _removeWindowByIndex(windowIndex: number): void {
  const wid = sMon.windowIds[windowIndex];
  if (wid !== WINDOW_NONE) {
    try { ClearWindowTilemap(wid); RemoveWindow(wid); } catch { /* already removed */ }
    sMon.windowIds[windowIndex] = WINDOW_NONE;
  }
}

/** Helper: push tilemap window → VRAM (= PutWindowTilemap + CopyWindowToVram). */
function _flushWin(wid: number): void {
  if (wid === WINDOW_NONE) return;
  PutWindowTilemap(wid);
  CopyWindowToVram(wid, 3 /* COPYWIN_FULL */);
}

/** 1:1 decomp `LoadMonGfxAndSprite` (:3900): gMonFrontPicTable[species2] =
 *  `gMonFrontPic_X` = anim_front.png (64×128 = 2 frames, frame 1 = base+64
 *  tiles, played by StartSpriteAnim(.,1)). Egg → egg/front.png (oneFrame).
 *  castform/deoxys/spinda/unown (HasTwoFramesAnimation FALSE) → front.png
 *  1-frame. Fallback front.png if anim_front is absent. */
async function _loadMonFrontPic(
  r: NonNullable<ReturnType<typeof getRuntime>>, mon: Pokemon,
): Promise<void> {
  // 1:1 fix: LoadSpritePalette (decomp:1591) returns the existing slot WITHOUT reloading
  // the data if the tag already exists → when switching Pokémon in the summary, the slot
  // keeps the OLD palette (e.g. JIRACHI shown with TREECKO's palette; leaving and
  // re-entering fixed it). We free the tag first → LoadSpritePalette reloads the new
  // mon's data. No-op on the 1st load (tag absent). The sprite is re-created via _createMonSprite.
  FreeSpritePaletteByTag(TAG_MON_PIC_PAL);
  const isEgg = !!mon.isEgg;
  const speciesEnum = reverseDecompConstant(mon.species, 'SPECIES_') ?? 'SPECIES_NONE';
  const dexId = isEgg ? 'egg' : speciesEnum.replace('SPECIES_', '').toLowerCase();
  const twoFrame = !isEgg && HasTwoFramesAnimation(speciesEnum);
  const url = `/decomp/em/pokemon/${dexId}/${twoFrame ? 'anim_front' : 'front'}.png`;
  try {
    const ld = await r.LoadCompressedSpriteSheet(url, MON_PIC_BYTE_OFFSET);
    _monPicPalSlot = LoadSpritePalette({ data: ld.palette, tag: TAG_MON_PIC_PAL });
  } catch {
    try {                                       // anim_front absent → front.png 1-frame
      const ld = await r.LoadCompressedSpriteSheet(`/decomp/em/pokemon/${dexId}/front.png`, MON_PIC_BYTE_OFFSET);
      _monPicPalSlot = LoadSpritePalette({ data: ld.palette, tag: TAG_MON_PIC_PAL });
    } catch (e) { console.error('[summary] mon front pic load failed:', e); }
  }
}

/* ============================================================================
 * 1:1 decomp Pokédex num (SpeciesToPokedexNum :6364) — Hoenn (national off)
 * ========================================================================== */

function _speciesToPokedexNum(species: number): number {
  // 1:1 decomp SpeciesToHoennPokedexNum, capped at the Hoenn dex count (otherwise 0xFFFF).
  const h = SpeciesToHoennPokedexNum(species);
  return (h && h <= _hoennDexCount) ? h : 0xFFFF;
}

/* ============================================================================
 * 1:1 decomp `PrintMonInfo`/`PrintNotEggInfo` (:2738/:2750)
 * ========================================================================== */

function _setMonPicBackgroundPalette(isShiny: boolean): void {
  // 1:1 SetMonPicBackgroundPalette (:2627): SetBgTilemapPalette(3,1,4,8,8,
  // 0|5) + ScheduleBgCopy(3).
  _setBgTilemapPalette(3, 1, 4, 8, 8, isShiny ? 5 : 0);
  _scheduleBgCopy(3);
}

function _printNotEggInfo(): void {
  const sum = sMon.summary;
  const mon = sMon.currentMon;
  if (!mon) return;
  const isShiny = IsShinyOtIdPersonality(mon.otId, mon.personality);
  const gender = GetGenderFromSpeciesAndPersonality(mon.species, mon.personality);
  const dexNum = _speciesToPokedexNum(sum.species2);
  if (dexNum !== 0xFFFF) {
    // gText_NumberClear01 = "{NO}{CLEAR 1}" (strings.c:210) + dexNum 3-digit
    // leading zeros.
    // 1:1: StringCopy(gStringVar1, gText_NumberClear01) + ConvertInt 3-digit.
    const dexStr = gText_NumberClear01 + String(dexNum).padStart(3, '0');
    if (!isShiny) {
      _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_DEX_NUMBER, dexStr, 0, 1, 0, 1);
      _setMonPicBackgroundPalette(false);
    } else {
      _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_DEX_NUMBER, dexStr, 0, 1, 0, 7);
      _setMonPicBackgroundPalette(true);
    }
    _flushWin(PSS_LABEL_WINDOW_PORTRAIT_DEX_NUMBER);
  } else {
    ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_DEX_NUMBER);
    _setMonPicBackgroundPalette(isShiny);
  }
  // gText_LevelSymbol "N." + level (LEFT_ALIGN) @(24,17) color1, SPECIES win.
  // 1:1: StringCopy(gStringVar1, gText_LevelSymbol) + ConvertInt level.
  _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_SPECIES, gText_LevelSymbol + String(sum.level), 24, 17, 0, 1);
  // GetMonNickname @(0,1) color1, NICKNAME win.
  _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_NICKNAME, mon.nickname, 0, 1, 0, 1);
  // CHAR_SLASH + gSpeciesNames @(0,1) color1, SPECIES win.
  // 1:1: strArray[0]=CHAR_SLASH (charmap '/', a structural char, not a
  // translatable string); &strArray[1]=gSpeciesNames[species2] (= already
  // extracted via speciesName, zero hardcode).
  _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_SPECIES, '/' + (gSpeciesNames[sum.species] ?? ''), 0, 1, 0, 1);
  // 1:1 PrintGenderSymbol (:2805): except NIDORAN_M/F; ♂ color3 / ♀ color4
  // @(57,17).
  if (sum.species !== resolveDecompConstant('SPECIES_NIDORAN_M') && sum.species !== resolveDecompConstant('SPECIES_NIDORAN_F')) {
    if (gender === 0) _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_SPECIES, gText_MaleSymbol, 57, 17, 0, 3);
    else if (gender === 254) _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_SPECIES, gText_FemaleSymbol, 57, 17, 0, 4);
  }
  _flushWin(PSS_LABEL_WINDOW_PORTRAIT_NICKNAME);
  _flushWin(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
}

/** 1:1 decomp `PrintEggInfo` (:2796): nickname "EGG" (gText_EggNickname) @(0,1) color1;
 *  DEX_NUMBER + SPECIES windows ClearWindowTilemap (nothing). */
function _printEggInfo(): void {
  _printTextOnWindow(PSS_LABEL_WINDOW_PORTRAIT_NICKNAME, gText_EggNickname, 0, 1, 0, 1);
  _flushWin(PSS_LABEL_WINDOW_PORTRAIT_NICKNAME);
  ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_DEX_NUMBER);
  ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
}

/** 1:1 decomp `PrintMonInfo` (:2738). */
function _printMonInfo(): void {
  FillWindowPixelBuffer(PSS_LABEL_WINDOW_PORTRAIT_DEX_NUMBER, 0);
  FillWindowPixelBuffer(PSS_LABEL_WINDOW_PORTRAIT_NICKNAME, 0);
  FillWindowPixelBuffer(PSS_LABEL_WINDOW_PORTRAIT_SPECIES, 0);
  if (!sMon.summary.isEgg) _printNotEggInfo();
  else _printEggInfo();
  _scheduleBgCopy(0);
}

/* ============================================================================
 * 1:1 decomp `PrintPageNamesAndStats` (:2832) — static labels
 * ========================================================================== */

function _printAOrBButtonIcon(windowId: number, x: number): void {
  // 1:1 PrintAOrBButtonIcon(.,FALSE,x): sButtons_Gfx[0]=a_button.png 16×16.
  const a = _assets?.aButtonTiles;
  if (a && windowId !== WINDOW_NONE) BlitBitmapToWindow(windowId, a, x, 0, 16, 16);
}

function _printPageNamesAndStats(): void {
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_INFO_TITLE, gText_PkmnInfo, 2, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE, gText_PkmnSkills, 2, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_BATTLE_MOVES_TITLE, gText_BattleMoves, 2, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_CONTEST_MOVES_TITLE, gText_ContestMoves, 2, 1, 0, 1);

  let sx = GetStringRightAlignXOffset(gText_Cancel2, 62);
  let ix = Math.max(0, sx - 16);
  _printAOrBButtonIcon(PSS_LABEL_WINDOW_PROMPT_CANCEL, ix);
  _printTextOnWindow(PSS_LABEL_WINDOW_PROMPT_CANCEL, gText_Cancel2, sx, 1, 0, 0);

  sx = GetStringRightAlignXOffset(gText_Info, 62);
  ix = Math.max(0, sx - 16);
  _printAOrBButtonIcon(PSS_LABEL_WINDOW_PROMPT_INFO, ix);
  _printTextOnWindow(PSS_LABEL_WINDOW_PROMPT_INFO, gText_Info, sx, 1, 0, 0);

  sx = GetStringRightAlignXOffset(gText_Switch, 62);
  ix = Math.max(0, sx - 16);
  _printAOrBButtonIcon(PSS_LABEL_WINDOW_PROMPT_SWITCH, ix);
  _printTextOnWindow(PSS_LABEL_WINDOW_PROMPT_SWITCH, gText_Switch, sx, 1, 0, 0);

  // RENTAL: only Battle Factory/Tent (never our context) — 1:1.
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_INFO_RENTAL, gText_RentalPkmn, 0, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_INFO_TYPE, gText_TypeSlash, 0, 1, 0, 0);

  let stx = 6 + GetStringCenterAlignXOffset(gText_HP4, 42);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT, gText_HP4, stx, 1, 0, 1);
  stx = 6 + GetStringCenterAlignXOffset(gText_Attack3, 42);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT, gText_Attack3, stx, 17, 0, 1);
  stx = 6 + GetStringCenterAlignXOffset(gText_Defense3, 42);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT, gText_Defense3, stx, 33, 0, 1);
  stx = 2 + GetStringCenterAlignXOffset(gText_SpAtk4, 36);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_RIGHT, gText_SpAtk4, stx, 1, 0, 1);
  stx = 2 + GetStringCenterAlignXOffset(gText_SpDef4, 36);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_RIGHT, gText_SpDef4, stx, 17, 0, 1);
  stx = 2 + GetStringCenterAlignXOffset(gText_Speed2, 36);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_RIGHT, gText_Speed2, stx, 33, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_EXP, gText_ExpPoints, 6, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_EXP, gText_NextLv, 6, 17, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS, gText_Status, 2, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_MOVES_POWER_ACC, gText_Power, 0, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_MOVES_POWER_ACC, gText_Accuracy2, 0, 17, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM, gText_Appeal, 0, 1, 0, 1);
  _printTextOnWindow(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM, gText_Jam, 0, 17, 0, 1);
}

/* ============================================================================
 * 1:1 decomp INFO page (`PrintInfoPageText` :3028 + helpers :3078..3170)
 * ========================================================================== */

function _printMonOTName(): void {
  const wid = _addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_ORIGINAL_TRAINER);
  // 1:1: gText_OTSlash (= "OT/", extracted).
  _printTextOnWindow(wid, gText_OTSlash, 0, 1, 0, 1);
  const x = GetStringWidth(gText_OTSlash);
  // OTGender 0 → color5; otherwise color6.
  _printTextOnWindow(wid, sMon.summary.OTName, x, 1, 0, sMon.summary.OTGender === 0 ? 5 : 6);
}

function _printMonOTID(): void {
  // 1:1: ConvertIntToDecimalStringN(StringCopy(gStringVar1, gText_IDNumber2),
  // (u16)OTID, LEADING_ZEROS, 5). gText_IDNumber2 = "{NO}{ID}" (extracted).
  const idStr = gText_IDNumber2 + String(sMon.summary.OTID & 0xFFFF).padStart(5, '0');
  const x = GetStringRightAlignXOffset(idStr, 56);
  _printTextOnWindow(_addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_ID), idStr, x, 1, 0, 1);
}

function _resolveAbility(): { name: string; description: string } {
  const mon = sMon.currentMon;
  const sp = mon ? getSpeciesInfo(mon.species) : undefined;
  const abilities = sp?.abilities ?? [];
  const abilNum = sMon.summary.abilityNum;
  let abilityConst = abilities[abilNum] || abilities[0] || '';
  if (!abilityConst || abilityConst === 'ABILITY_NONE') abilityConst = abilities[0] || '';
  return abilityConst ? getAbility(abilityConst) : { name: '', description: '' };
}

function _printMonAbilityName(): void {
  _printTextOnWindow(_addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_ABILITY), _resolveAbility().name, 0, 1, 0, 1);
}
function _printMonAbilityDescription(): void {
  _printTextOnWindow(_addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_ABILITY), _resolveAbility().description, 0, 17, 0, 0);
}

const _trainerMemoStr = new Uint8Array(160);
/** 1:1 decomp `BufferMonTrainerMemo` (:3116). Branch DoesMonOTMatchOwner ==
 *  TRUE: all our mons caught/offered solo (OT = player).
 *  BYTE-LEVEL (Stage 3): each JS-string placeholder (colour/nature/level/location)
 *  encoded via encodeOwText → buffer; ExpandPlaceholders substitutes into the encoded layout. */
function _bufferMonTrainerMemo(): void {
  const sum = sMon.summary;
  DynamicPlaceholderTextUtil_Reset();
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(0, encodeOwText(S_MEMO_NATURE_TEXT_COLOR));
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(1, encodeOwText(S_MEMO_MISC_TEXT_COLOR));
  // BufferNatureString: ph2 = gNatureNamePointers[nature], ph5 = "".
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(2, encodeOwText(getNatureNameByIndex(sum.nature)));
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(5, encodeOwText(''));
  // GetMetLevelString: level = metLevel; if 0 → EGG_HATCH_LEVEL(5).
  let dispLevel = sum.metLevel ?? 0;
  if (dispLevel === 0) dispLevel = 5;
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(3, encodeOwText(String(dispLevel)));
  const loc = sum.metLocation;
  const locReal = loc !== 0;  // MAPSEC_NONE = 0 (debt: id→MAPSEC not resolvable, see ledger)
  if (locReal) DynamicPlaceholderTextUtil_SetPlaceholderPtr(4, encodeOwText(GetMapNameHandleAquaHideout(null, reverseDecompConstant(loc, 'MAPSEC_') ?? '')));
  let text: string;
  if (sum.metLevel === 0) text = locReal ? GTEXT_X_NATURE_HATCHED_AT_YZ : GTEXT_X_NATURE_HATCHED_SOMEWHERE_AT;
  else text = locReal ? GTEXT_X_NATURE_MET_AT_YZ : GTEXT_X_NATURE_MET_SOMEWHERE_AT;
  DynamicPlaceholderTextUtil_ExpandPlaceholders(_trainerMemoStr, encodeOwText(text));
}
function _printMonTrainerMemo(): void {
  _printTextOnWindow(_addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_MEMO), _trainerMemoStr, 0, 1, 0, 0);
}

/** 1:1 decomp `PrintEggOTName` (:3241): "OT/" color1 + "?????" (5 marks)
 *  @(width,1) color1. */
function _printEggOTName(): void {
  const wid = _addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_ORIGINAL_TRAINER);
  const width = GetStringWidth(gText_OTSlash);
  _printTextOnWindow(wid, gText_OTSlash, 0, 1, 0, 1);
  _printTextOnWindow(wid, gText_FiveMarks, width, 1, 0, 1);
}
/** 1:1 decomp `PrintEggOTID` (:3249): gText_IDNumber2 + gText_FiveMarks
 *  right-align 56. */
function _printEggOTID(): void {
  const s = gText_IDNumber2 + gText_FiveMarks;
  const x = GetStringRightAlignXOffset(s, 56);
  _printTextOnWindow(_addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_ID), s, x, 1, 0, 1);
}
/** 1:1 decomp `PrintEggState` (:3258): ability window = hatching state
 *  by friendship (sanity→LongTime; ≤5 AboutToHatch; ≤10 HatchSoon;
 *  ≤40 SomeTime; otherwise LongTime) @(0,1) color0. */
function _printEggState(): void {
  const f = sMon.summary.friendship;
  let text: string;
  // summary.sanity (bad egg) not modelled (our eggs are valid) → friendship
  // branch 1:1.
  if (f <= 5) text = gText_EggAboutToHatch;
  else if (f <= 10) text = gText_EggWillHatchSoon;
  else if (f <= 40) text = gText_EggWillTakeSomeTime;
  else text = gText_EggWillTakeALongTime;
  _printTextOnWindow(_addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_ABILITY), text, 0, 1, 0, 0);
}
/** 1:1 decomp `PrintEggMemo` (:3277): normal egg (not sanity, not fateful,
 *  not trade, not special) → gText_OddEggFoundByCouple @(0,1) color0. */
function _printEggMemo(): void {
  _printTextOnWindow(_addWindowFromTemplateList(sPageInfoTemplate, PSS_DATA_WINDOW_INFO_MEMO), gText_OddEggFoundByCouple, 0, 1, 0, 0);
}

/** 1:1 decomp `PrintInfoPageText` (:3028). */
function _printInfoPageText(): void {
  if (sMon.summary.isEgg) {
    _printEggOTName();
    _printEggOTID();
    _printEggState();
    _printEggMemo();
    return;
  }
  _printMonOTName();
  _printMonOTID();
  _printMonAbilityName();
  _printMonAbilityDescription();
  _bufferMonTrainerMemo();
  _printMonTrainerMemo();
}

/* ============================================================================
 * 1:1 decomp SKILLS page (`PrintSkillsPageText` :3301 + helpers)
 * ========================================================================== */

function _itemName(item: number): string {
  // 1:1 decomp PrintHeldItemName (:3346): CopyItemName(item) = gItems[item].name
  // (= English name, items.json). 0 (ITEM_NONE) → gText_None.
  if (!item) return gText_None;
  return ItemId_GetName(item) || gText_None;
}

function _printHeldItemName(): void {
  const sum = sMon.summary;
  const text = sum.item === 0 ? gText_None : _itemName(sum.item);
  const x = GetStringCenterAlignXOffset(text, 72) + 6;
  _printTextOnWindow(_addWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_HELD_ITEM), text, x, 1, 0, 0);
}

function _printRibbonCount(): void {
  const sum = sMon.summary;
  let text: string;
  // 1:1: ConvertInt(gStringVar1, ribbonCount, RIGHT_ALIGN, 2);
  // StringExpandPlaceholders(gStringVar4, gText_RibbonsVar1) — {STR_VAR_1}
  // replaced by gStringVar1 (= count). gText_RibbonsVar1 extracted.
  if (sum.ribbonCount === 0) text = gText_None;
  else text = gText_RibbonsVar1.replace('{STR_VAR_1}', String(sum.ribbonCount).padStart(2, ' '));
  const x = GetStringCenterAlignXOffset(text, 70) + 6;
  _printTextOnWindow(_addWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_RIBBON_COUNT), text, x, 1, 0, 0);
}

/** 1:1 decomp `BufferLeftColumnStats` / `BufferRightColumnStats`
 *  (pokemon_summary_screen.c) — BYTE-LEVEL (Stage 3):
 *    ConvertIntToDecimalStringN writes into Uint8Array buffers, SetPlaceholderPtr
 *    stores these buffers, ExpandPlaceholders substitutes `[CHAR_DYNAMIC, n]` in the
 *    encoded layout (encodeOwText emits CHAR_DYNAMIC for the `{DYNAMIC n}` tokens).
 *  RIGHT_ALIGN pad LEFT = CHAR_SPACER (0x77, width of one FONT_NORMAL digit) →
 *  number columns right-aligned 1:1 ROM (≠ CHAR_SPACE 3 px = ~centred).
 *  `_left/_rightColStats` = dedicated buffers (instead of the gStringVar4 shared by the decomp,
 *  because left/right are buffered separately before printing). */
const _leftColStats: Uint8Array = new Uint8Array(64);
const _rightColStats: Uint8Array = new Uint8Array(64);
let _statsLeftLayoutBytes: Uint8Array | null = null;
let _statsRightLayoutBytes: Uint8Array | null = null;
let _movesPpLayoutBytes: Uint8Array | null = null;

function _bufferLeftColumnStats(): void {
  const s = sMon.summary;
  // 1:1 decomp: 4 buffers Alloc(8) (HP/maxHP width 3, atk/def width 7).
  const currentHPString = new Uint8Array(8);
  const maxHPString = new Uint8Array(8);
  const attackString = new Uint8Array(8);
  const defenseString = new Uint8Array(8);
  ConvertIntToDecimalStringN(currentHPString, s.currentHP, STR_CONV_MODE_RIGHT_ALIGN, 3);
  ConvertIntToDecimalStringN(maxHPString, s.maxHP, STR_CONV_MODE_RIGHT_ALIGN, 3);
  ConvertIntToDecimalStringN(attackString, s.atk, STR_CONV_MODE_RIGHT_ALIGN, 7);
  ConvertIntToDecimalStringN(defenseString, s.def, STR_CONV_MODE_RIGHT_ALIGN, 7);
  DynamicPlaceholderTextUtil_Reset();
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(0, currentHPString);
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(1, maxHPString);
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(2, attackString);
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(3, defenseString);
  if (_statsLeftLayoutBytes === null) _statsLeftLayoutBytes = encodeOwText(S_STATS_LEFT_COLUMN_LAYOUT);
  DynamicPlaceholderTextUtil_ExpandPlaceholders(_leftColStats, _statsLeftLayoutBytes);
}
function _printLeftColumnStats(): void {
  _printTextOnWindow(_addWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_LEFT), _leftColStats, 4, 1, 0, 0);
}
function _bufferRightColumnStats(): void {
  const s = sMon.summary;
  // 1:1 decomp: gStringVar1/2/3 used directly as placeholder buffers.
  ConvertIntToDecimalStringN(gStringVar1, s.spatk, STR_CONV_MODE_RIGHT_ALIGN, 3);
  ConvertIntToDecimalStringN(gStringVar2, s.spdef, STR_CONV_MODE_RIGHT_ALIGN, 3);
  ConvertIntToDecimalStringN(gStringVar3, s.speed, STR_CONV_MODE_RIGHT_ALIGN, 3);
  DynamicPlaceholderTextUtil_Reset();
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(0, gStringVar1);
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(1, gStringVar2);
  DynamicPlaceholderTextUtil_SetPlaceholderPtr(2, gStringVar3);
  if (_statsRightLayoutBytes === null) _statsRightLayoutBytes = encodeOwText(S_STATS_RIGHT_COLUMN_LAYOUT);
  DynamicPlaceholderTextUtil_ExpandPlaceholders(_rightColStats, _statsRightLayoutBytes);
}
function _printRightColumnStats(): void {
  _printTextOnWindow(_addWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_RIGHT), _rightColStats, 2, 1, 0, 0);
}

function _printExpPointsNextLevel(): void {
  const sum = sMon.summary;
  const wid = _addWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_EXP);
  let v1 = String(sum.exp).padStart(7, ' ');
  let x = GetStringRightAlignXOffset(v1, 42) + 2;
  _printTextOnWindow(wid, v1, x, 1, 0, 0);
  const sp = getSpeciesInfo(sum.species);
  let expToNext = 0;
  const MAX_LEVEL = 100;
  if (sum.level < MAX_LEVEL && sp) {
    expToNext = getExperienceForLevel(sp.growthRate, sum.level + 1) - sum.exp;
    if (expToNext < 0) expToNext = 0;
  }
  v1 = String(expToNext).padStart(6, ' ');
  x = GetStringRightAlignXOffset(v1, 42) + 2;
  _printTextOnWindow(wid, v1, x, 17, 0, 0);
}

/** 1:1 decomp `DrawExperienceProgressBar` (pokemon_summary_screen.c:2636-2675).
 *  8 tiles of EXP-to-next-level bar: 64 "ticks" spread over (8 tiles ×
 *  8 px). tile = 0x2062 + (ticks%8) for the partial tile, 0x206A if full.
 *  Writes to bgTilemapBuffers[SKILLS][1] @0x255 (= our flat offset
 *  0x400+0x255, SC1) then ScheduleBgCopy of the BG carrying SKILLS. */
function _drawExperienceProgressBar(): void {
  const sum = sMon.summary;
  const sp = getSpeciesInfo(sum.species);
  const MAX_LEVEL = 100;
  let ticks: number;
  if (sum.level < MAX_LEVEL && sp) {
    // 1:1 decomp :2645-2646: `u32 expBetweenLevels` / `u32 expSinceLastLevel`.
    // UNSIGNED 32-bit semantics: if summary->exp < table[level] (e.g. a debug mon
    // with exp=0 at N>1), expSinceLastLevel UNDERFLOWS → ~4.29e9 → huge ticks →
    // FULL bar (all 0x206A), like the ROM. (Signed JS subtraction → negative →
    // 0x2062+(neg%8) = wrong white tile = the observed bug.) `>>> 0`
    // = mandatory u32 cast for 1:1.
    const expBetween = (getExperienceForLevel(sp.growthRate, sum.level + 1) - getExperienceForLevel(sp.growthRate, sum.level)) >>> 0;
    const expSince = (sum.exp - getExperienceForLevel(sp.growthRate, sum.level)) >>> 0;
    ticks = expBetween !== 0 ? Math.floor((expSince * 64) / expBetween) : 0;
    if (ticks === 0 && expSince !== 0) ticks = 1;   // 1:1 :2652
  } else {
    ticks = 0;
  }
  const buf = sMon.bgTilemapBuffers[PSS_PAGE_SKILLS];
  if (!buf) return;
  const dst = 0x400 + 0x255;   // decomp [1][0x255]: SC1 = our offset 0x400
  for (let i = 0; i < 8; i++) {
    buf[dst + i] = ticks > 7 ? 0x206A : (0x2062 + (ticks % 8));
    ticks -= 8;
    if (ticks < 0) ticks = 0;
  }
  // 1:1 :2672: copies the BG currently carrying the SKILLS page (1 or 2).
  if (_getBgPage(1) === PSS_PAGE_SKILLS) _scheduleBgCopy(1);
  else _scheduleBgCopy(2);
}

/** 1:1 decomp `TryDrawExperienceProgressBar` (:1877). */
function _tryDrawExperienceProgressBar(): void {
  if (sMon.currPageIndex === PSS_PAGE_SKILLS) _drawExperienceProgressBar();
}

/** 1:1 decomp `PrintSkillsPageText` (:3301). */
function _printSkillsPageText(): void {
  _printHeldItemName();
  _printRibbonCount();
  _bufferLeftColumnStats();
  _printLeftColumnStats();
  _bufferRightColumnStats();
  _printRightColumnStats();
  _printExpPointsNextLevel();
}

/* ============================================================================
 * 1:1 decomp MOVES pages (`PrintBattleMoves` :3460 / `PrintContestMoves` :3595)
 * ========================================================================== */

/** 1:1 decomp `GetCurrentPpToMaxPpState` (pokemon.c): 0..3. */
function _getCurrentPpToMaxPpState(curPp: number, maxPp: number): number {
  if (maxPp === curPp) return 3;
  if (maxPp <= 2) {
    if (curPp > 1) return 2;
    return curPp;
  }
  if (maxPp <= 7) {
    if (curPp > 2) return 2;
    return curPp;
  }
  if (curPp === 0) return 0;
  if (curPp <= Math.floor(maxPp / 4)) return 1;
  if (curPp <= Math.floor(maxPp / 2)) return 2;
  return 3;
}

function _printMoveNameAndPP(moveIndex: number): void {
  const sum = sMon.summary;
  const moveNameWid = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_NAMES);
  const ppValueWid = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_PP);
  const move = sum.moves[moveIndex];
  let text: string | Uint8Array, ppState: number, x: number;
  if (move) {
    const md = getMove(move);
    const ppMax = sum.ppMax[moveIndex] || md?.pp || 0;
    _printTextOnWindow(moveNameWid, getMoveName(move), 0, moveIndex * 16 + 1, 0, 1);
    // 1:1 decomp BYTE-LEVEL: ConvertIntToDecimalStringN(gStringVar1/2, pp, RIGHT_ALIGN, 2)
    // (CHAR_SPACER, plus the padStart space), SetPlaceholderPtr(gStringVarN),
    // ExpandPlaceholders(gStringVar4, sMovesPPLayout) where {PP}=EXTRA_SYMBOL + {DYNAMIC n}.
    ConvertIntToDecimalStringN(gStringVar1, sum.pp[moveIndex], STR_CONV_MODE_RIGHT_ALIGN, 2);
    ConvertIntToDecimalStringN(gStringVar2, ppMax, STR_CONV_MODE_RIGHT_ALIGN, 2);
    DynamicPlaceholderTextUtil_Reset();
    DynamicPlaceholderTextUtil_SetPlaceholderPtr(0, gStringVar1);
    DynamicPlaceholderTextUtil_SetPlaceholderPtr(1, gStringVar2);
    if (_movesPpLayoutBytes === null) _movesPpLayoutBytes = encodeOwText(S_MOVES_PP_LAYOUT);
    DynamicPlaceholderTextUtil_ExpandPlaceholders(gStringVar4, _movesPpLayoutBytes);
    text = gStringVar4;
    ppState = _getCurrentPpToMaxPpState(sum.pp[moveIndex], ppMax) + 9;
    x = GetStringRightAlignXOffset(text, 44);
  } else {
    _printTextOnWindow(moveNameWid, gText_OneDash, 0, moveIndex * 16 + 1, 0, 1);
    text = gText_TwoDashes;
    ppState = 12;
    x = GetStringCenterAlignXOffset(text, 44);
  }
  _printTextOnWindow(ppValueWid, text, x, moveIndex * 16 + 1, 0, ppState);
}

function _printMovePowerAndAccuracy(move: number): void {
  // 1:1 decomp PrintMovePowerAndAccuracy (:3562). FillWindowPixelRect clears
  // the VALUES column (x53 w19 h32, = POWER rows y1 + ACCURACY y17) BEFORE
  // reprinting — otherwise the old value (previous move) bleeds under the
  // new one (bug "‑20‑" spotted at runtime: "40" of Pound under "20" of Absorb).
  const md = getMove(move);
  if (!md) return;
  FillWindowPixelRect(PSS_LABEL_WINDOW_MOVES_POWER_ACC, 0, 53, 0, 19, 32);
  let text = (md.power < 2) ? gText_ThreeDashes : String(md.power).padStart(3, ' ');
  _printTextOnWindow(PSS_LABEL_WINDOW_MOVES_POWER_ACC, text, 53, 1, 0, 0);
  text = (md.accuracy === 0) ? gText_ThreeDashes : String(md.accuracy).padStart(3, ' ');
  _printTextOnWindow(PSS_LABEL_WINDOW_MOVES_POWER_ACC, text, 53, 17, 0, 0);
}

function _printMoveDetails(move: number): void {
  const wid = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_DESCRIPTION);
  FillWindowPixelBuffer(wid, 0);
  if (move) {
    if (sMon.currPageIndex === PSS_PAGE_BATTLE_MOVES) {
      _printMovePowerAndAccuracy(move);
      _printTextOnWindow(wid, getMoveDescription(move), 6, 1, 0, 0);
    } else {
      // 1:1 decomp PrintMoveDetails (pokemon_summary_screen.c:3674): page
      // CONTEST → gContestEffectDescriptionPointers[gContestMoves[move]
      // .effect] (contest EFFECT description), NOT the battle description.
      const cm = getContestMove(move);
      _printTextOnWindow(wid, cm ? getContestEffectDescription(cm.effect) : '', 6, 1, 0, 0);
    }
    _flushWin(wid);
  } else {
    ClearWindowTilemap(wid);
  }
  _scheduleBgCopy(0);
}

/** 1:1 decomp `DrawContestMoveHearts` (:2678) — APPEAL/JAM hearts in the
 *  CONTEST_MOVES[1] tilemap. */
const TILE_EMPTY_APPEAL_HEART = 0x1039;
const TILE_FILLED_APPEAL_HEART = 0x103A;
const TILE_FILLED_JAM_HEART = 0x103C;
const TILE_EMPTY_JAM_HEART = 0x103D;
const MAX_CONTEST_MOVE_HEARTS = 8;
function _drawContestMoveHearts(move: number): void {
  // decomp `bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES][1]` = SC1 (offset 0x400).
  const buf = sMon.bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES];
  if (!buf || !move) return;
  const cm = getContestMove(move);
  if (!cm) return;
  // 1:1 decomp: appeal = gContestEffects[gContestMoves[move].effect].appeal;
  // if (appeal != 0xFF) appeal /= 10 (= number of hearts). (extract-contest-effects.)
  const eff = getContestEffect(cm.effect);
  let appeal = eff ? eff.appeal : 0xFF;
  let jam = eff ? eff.jam : 0xFF;
  if (appeal !== 0xFF) appeal = Math.floor(appeal / 10);
  for (let i = 0; i < MAX_CONTEST_MOVE_HEARTS; i++) {
    const idx = 0x400 + (Math.floor(i / 4) * 32) + (i & 3) + 0x1E6;
    buf[idx] = (appeal !== 0xFF && i < appeal) ? TILE_FILLED_APPEAL_HEART : TILE_EMPTY_APPEAL_HEART;
  }
  if (jam !== 0xFF) jam = Math.floor(jam / 10);
  for (let i = 0; i < MAX_CONTEST_MOVE_HEARTS; i++) {
    const idx = 0x400 + (Math.floor(i / 4) * 32) + (i & 3) + 0x226;
    buf[idx] = (jam !== 0xFF && i < jam) ? TILE_FILLED_JAM_HEART : TILE_EMPTY_JAM_HEART;
  }
}

/** 1:1 decomp `PrintBattleMoves` (:3460). SELECT_MOVE mode = + 5th line (new
 *  move or "CANCEL") + details of the pointed move. */
function _printBattleMoves(): void {
  _printMoveNameAndPP(0); _printMoveNameAndPP(1);
  _printMoveNameAndPP(2); _printMoveNameAndPP(3);
  if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) {
    _printNewMoveDetailsOrCancelText();
    if (sMon.firstMoveIndex === MAX_MON_MOVES) {
      if (sMon.newMove) _printMoveDetails(sMon.newMove);
    } else {
      _printMoveDetails(sMon.summary.moves[sMon.firstMoveIndex]);
    }
  }
}
/** 1:1 decomp `PrintContestMoves` (:3595) — NORMAL mode = just the 4 moves.
 *  The APPEAL/JAM hearts (`DrawContestMoveHearts`) are part of the
 *  sliding window APPEAL_JAM (contest EFFECT, rows SC1 13-19): the decomp only
 *  draws them in move-selection mode (Task_SlideAppealJamWindow /
 *  SetDefaultTilemaps moves-page branch). NORMAL mode (no move
 *  selected, A not programmed) → EFFECT hidden → NO hearts (1:1). */
function _printContestMoves(): void {
  _printMoveNameAndPP(0); _printMoveNameAndPP(1);
  _printMoveNameAndPP(2); _printMoveNameAndPP(3);
}

/* ============================================================================
 * Dispatch page-text 1:1 `sTextPrinterFunctions` (:730)
 * ========================================================================== */

const _textPrinterFunctions: Array<() => void> = [];
_textPrinterFunctions[PSS_PAGE_INFO] = _printInfoPageText;
_textPrinterFunctions[PSS_PAGE_SKILLS] = _printSkillsPageText;
_textPrinterFunctions[PSS_PAGE_BATTLE_MOVES] = _printBattleMoves;
_textPrinterFunctions[PSS_PAGE_CONTEST_MOVES] = _printContestMoves;

/** 1:1 decomp `PrintPageSpecificText` (:3012). */
function _printPageSpecificText(pageIndex: number): void {
  for (let i = 0; i < sMon.windowIds.length; i++) {
    if (sMon.windowIds[i] !== WINDOW_NONE) FillWindowPixelBuffer(sMon.windowIds[i], 0);
  }
  _textPrinterFunctions[pageIndex]?.();
}

/** 1:1 decomp `Task_PrintInfoPage` (:3048): 1 field/frame (data[0]: 0 =
 *  idle frame, then 1..6 fields, 7 = DestroyTask). Non-egg branch only
 *  (ChangePage unreachable for an egg = 1 page). */
function _taskPrintInfoPage(task: DecompTask): void {
  const rt = getRuntime();
  switch (task.data[0]) {
    case 1: _printMonOTName(); break;
    case 2: _printMonOTID(); break;
    case 3: _printMonAbilityName(); break;
    case 4: _printMonAbilityDescription(); break;
    case 5: _bufferMonTrainerMemo(); break;
    case 6: _printMonTrainerMemo(); break;
    case 7: rt?.DestroyTask(task.taskId); return;
  }
  task.data[0]++;
}
/** 1:1 decomp `Task_PrintSkillsPage` (:3312). */
function _taskPrintSkillsPage(task: DecompTask): void {
  const rt = getRuntime();
  switch (task.data[0]) {
    case 1: _printHeldItemName(); break;
    case 2: _printRibbonCount(); break;
    case 3: _bufferLeftColumnStats(); break;
    case 4: _printLeftColumnStats(); break;
    case 5: _bufferRightColumnStats(); break;
    case 6: _printRightColumnStats(); break;
    case 7: _printExpPointsNextLevel(); break;
    case 8: rt?.DestroyTask(task.taskId); return;
  }
  task.data[0]++;
}
/** 1:1 decomp `Task_PrintBattleMoves` (:3482). Cases 5-7 = SUMMARY_MODE_
 *  SELECT_MOVE only → no-op party→SUMMARY flow (mode ≠ SELECT_MOVE). */
function _taskPrintBattleMoves(task: DecompTask): void {
  const rt = getRuntime();
  switch (task.data[0]) {
    case 1: _printMoveNameAndPP(0); break;
    case 2: _printMoveNameAndPP(1); break;
    case 3: _printMoveNameAndPP(2); break;
    case 4: _printMoveNameAndPP(3); break;
    // 1:1 :3500-3518 — SELECT_MOVE: 5th line (new move/CANCEL) + details of the pointed move.
    case 5: if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) _printNewMoveDetailsOrCancelText(); break;
    case 6:
      if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) {
        _pbmPendingMove = sMon.firstMoveIndex === MAX_MON_MOVES ? sMon.newMove : sMon.summary.moves[sMon.firstMoveIndex];
      }
      break;
    case 7:
      if (sMon.mode === SUMMARY_MODE_SELECT_MOVE && (sMon.newMove || sMon.firstMoveIndex !== MAX_MON_MOVES)) {
        _printMoveDetails(_pbmPendingMove);
      }
      break;
    case 8: rt?.DestroyTask(task.taskId); return;
  }
  task.data[0]++;
}
/** 1:1 decomp `PrintContestMoveDescription(moveSlot)` (:3645-3659): the
 *  contest EFFECT description of the pointed move (gContestEffectDescription
 *  Pointers[gContestMoves[move].effect]) in the DESCRIPTION window. */
function _printContestMoveDescription(moveSlot: number): void {
  const move = (moveSlot === MAX_MON_MOVES) ? sMon.newMove : sMon.summary.moves[moveSlot];
  if (move) {
    const wid = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_DESCRIPTION);
    const cm = getContestMove(move);
    _printTextOnWindow(wid, cm ? getContestEffectDescription(cm.effect) : '', 6, 1, 0, 0);
    _flushWin(wid);
  }
}

/** 1:1 decomp `Task_PrintContestMoves` (:3609). Cases 5-6 = SELECT_MOVE only. */
function _taskPrintContestMoves(task: DecompTask): void {
  const rt = getRuntime();
  switch (task.data[0]) {
    case 1: _printMoveNameAndPP(0); break;
    case 2: _printMoveNameAndPP(1); break;
    case 3: _printMoveNameAndPP(2); break;
    case 4: _printMoveNameAndPP(3); break;
    // 1:1 :3627-3637 — SELECT_MOVE: 5th line (new move/CANCEL) then the
    // contest description of the pointed move. 🐛 fix 2026-07-02: case 6 was
    // empty → on a page change in forget mode, the DESCRIPTION kept the STALE
    // battle text of the other page (reported by user, ABSORB under FURY CUTTER).
    case 5: if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) _printNewMoveDetailsOrCancelText(); break;
    case 6:
      if (sMon.mode === SUMMARY_MODE_SELECT_MOVE && (sMon.newMove || sMon.firstMoveIndex !== MAX_MON_MOVES))
        _printContestMoveDescription(sMon.firstMoveIndex);
      break;
    case 7: rt?.DestroyTask(task.taskId); return;
  }
  task.data[0]++;
}
/** 1:1 decomp `sTextPrinterTasks[]` (:740-743). */
const _textPrinterTasks: Array<((t: DecompTask) => void) | undefined> = [];
_textPrinterTasks[PSS_PAGE_INFO] = _taskPrintInfoPage;
_textPrinterTasks[PSS_PAGE_SKILLS] = _taskPrintSkillsPage;
_textPrinterTasks[PSS_PAGE_BATTLE_MOVES] = _taskPrintBattleMoves;
_textPrinterTasks[PSS_PAGE_CONTEST_MOVES] = _taskPrintContestMoves;

/** 1:1 decomp `CreateTextPrinterTask(pageIndex)` (:3023):
 *  `CreateTask(sTextPrinterTasks[pageIndex], 16)`. Prints the page text
 *  1 field/frame IN PARALLEL with the scroll (≠ synchronous _printPageSpecificText
 *  = init/nav). Used ONLY by ChangePage (:1781). */
function _createTextPrinterTask(pageIndex: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const fn = _textPrinterTasks[pageIndex];
  if (fn) rt.CreateTask(fn, 16);
}

/* ============================================================================
 * 1:1 decomp `PutPageWindowTilemaps`/`ClearPageWindowTilemaps` (:2887/:2943)
 * ========================================================================== */

function _putPageWindowTilemaps(page: number): void {
  ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_INFO_TITLE);
  ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE);
  ClearWindowTilemap(PSS_LABEL_WINDOW_BATTLE_MOVES_TITLE);
  ClearWindowTilemap(PSS_LABEL_WINDOW_CONTEST_MOVES_TITLE);
  switch (page) {
    case PSS_PAGE_INFO:
      PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_INFO_TITLE);
      PutWindowTilemap(PSS_LABEL_WINDOW_PROMPT_CANCEL);
      PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_INFO_TYPE);
      break;
    case PSS_PAGE_SKILLS:
      PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE);
      PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT);
      PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_RIGHT);
      PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_EXP);
      break;
    case PSS_PAGE_BATTLE_MOVES:
      PutWindowTilemap(PSS_LABEL_WINDOW_BATTLE_MOVES_TITLE);
      // 1:1 .c:2913-2922 — SELECT_MOVE: the POWER/ACCURACY panel replaces the
      // INFO prompt (🐛 fix 2026-07-02: empty panel on a page change in
      // forget-move mode — reported by user).
      if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) {
        if (sMon.newMove || sMon.firstMoveIndex !== MAX_MON_MOVES)
          PutWindowTilemap(PSS_LABEL_WINDOW_MOVES_POWER_ACC);
      } else {
        PutWindowTilemap(PSS_LABEL_WINDOW_PROMPT_INFO);
      }
      break;
    case PSS_PAGE_CONTEST_MOVES:
      PutWindowTilemap(PSS_LABEL_WINDOW_CONTEST_MOVES_TITLE);
      // 1:1 .c:2924-2934 — SELECT_MOVE: the EFFECT panel (APPEAL/JAM).
      if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) {
        if (sMon.newMove || sMon.firstMoveIndex !== MAX_MON_MOVES)
          PutWindowTilemap(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM);
      } else {
        PutWindowTilemap(PSS_LABEL_WINDOW_PROMPT_INFO);
      }
      break;
  }
  for (let i = 0; i < sMon.windowIds.length; i++) {
    if (sMon.windowIds[i] !== WINDOW_NONE) PutWindowTilemap(sMon.windowIds[i]);
  }
  _scheduleBgCopy(0);
}

function _clearPageWindowTilemaps(page: number): void {
  switch (page) {
    case PSS_PAGE_INFO:
      ClearWindowTilemap(PSS_LABEL_WINDOW_PROMPT_CANCEL);
      ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_INFO_TYPE);
      break;
    case PSS_PAGE_SKILLS:
      ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT);
      ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_RIGHT);
      ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_EXP);
      break;
    case PSS_PAGE_BATTLE_MOVES:
      // 1:1 .c:2961-2972 — SELECT_MOVE: it is the POWER/ACCURACY panel
      // being removed (the INFO prompt is not set in this mode).
      if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) {
        if (sMon.newMove || sMon.firstMoveIndex !== MAX_MON_MOVES)
          ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_POWER_ACC);
      } else {
        ClearWindowTilemap(PSS_LABEL_WINDOW_PROMPT_INFO);
      }
      break;
    case PSS_PAGE_CONTEST_MOVES:
      // 1:1 .c:2973-2984 — SELECT_MOVE: EFFECT panel (APPEAL/JAM).
      if (sMon.mode === SUMMARY_MODE_SELECT_MOVE) {
        if (sMon.newMove || sMon.firstMoveIndex !== MAX_MON_MOVES)
          ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM);
      } else {
        ClearWindowTilemap(PSS_LABEL_WINDOW_PROMPT_INFO);
      }
      break;
  }
  for (let i = 0; i < sMon.windowIds.length; i++) _removeWindowByIndex(i);
  _scheduleBgCopy(0);
}

/* ============================================================================
 * 1:1 decomp `DrawPagination` (:2338) — the • • • • dots of the header (BG3)
 * ========================================================================== */

function _drawPagination(): void {
  const tilemap = new Uint16Array(8 * PSS_PAGE_COUNT);
  for (let i = 0; i < PSS_PAGE_COUNT; i++) {
    const j = i * 2;
    if (i < sMon.minPageIndex) {
      tilemap[j + 0] = 0x40; tilemap[j + 1] = 0x40;
      tilemap[j + 2 * PSS_PAGE_COUNT] = 0x50; tilemap[j + 2 * PSS_PAGE_COUNT + 1] = 0x50;
    } else if (i > sMon.maxPageIndex) {
      tilemap[j + 0] = 0x4A; tilemap[j + 1] = 0x4A;
      tilemap[j + 2 * PSS_PAGE_COUNT] = 0x5A; tilemap[j + 2 * PSS_PAGE_COUNT + 1] = 0x5A;
    } else if (i < sMon.currPageIndex) {
      tilemap[j + 0] = 0x46; tilemap[j + 1] = 0x47;
      tilemap[j + 2 * PSS_PAGE_COUNT] = 0x56; tilemap[j + 2 * PSS_PAGE_COUNT + 1] = 0x57;
    } else if (i === sMon.currPageIndex) {
      if (i !== sMon.maxPageIndex) {
        tilemap[j + 0] = 0x41; tilemap[j + 1] = 0x42;
        tilemap[j + 2 * PSS_PAGE_COUNT] = 0x51; tilemap[j + 2 * PSS_PAGE_COUNT + 1] = 0x52;
      } else {
        tilemap[j + 0] = 0x4B; tilemap[j + 1] = 0x4C;
        tilemap[j + 2 * PSS_PAGE_COUNT] = 0x5B; tilemap[j + 2 * PSS_PAGE_COUNT + 1] = 0x5C;
      }
    } else if (i !== sMon.maxPageIndex) {
      tilemap[j + 0] = 0x43; tilemap[j + 1] = 0x44;
      tilemap[j + 2 * PSS_PAGE_COUNT] = 0x53; tilemap[j + 2 * PSS_PAGE_COUNT + 1] = 0x54;
    } else {
      tilemap[j + 0] = 0x48; tilemap[j + 1] = 0x49;
      tilemap[j + 2 * PSS_PAGE_COUNT] = 0x58; tilemap[j + 2 * PSS_PAGE_COUNT + 1] = 0x59;
    }
  }
  // 1:1 CopyToBgTilemapBufferRect_ChangePalette(3, tilemap, 11, 0,
  // PSS_PAGE_COUNT*2, 2, 16) → CopyRectToBgTilemapBufferRect → CopyTileMap
  // Entry palette1=16,palette2=0,tileOffset=0 (bg.c:1178):
  //   var = (*dest & 0xFC00) + (palette2<<12) | ((*src + tileOffset) & 0x3FF)
  // = KEEPS the palette/flip bits of the existing tile (= page_info title bar,
  // palette 4) + replaces ONLY the tile index (low 10 bits).
  // (My old code overwrote the whole entry → palette 0 → dex dots
  // rendered dark/cyan = bug "wrong palette at the top" spotted by user.)
  const dst = sMon.bgTilemapBuffers[PSS_PAGE_INFO]; // BG3 = INFO, SC0 (di < 0x400)
  if (dst) {
    const w = PSS_PAGE_COUNT * 2;
    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const di = (0 + ty) * 32 + (11 + tx);
        if (di >= 0 && di < dst.length) {
          const src = tilemap[ty * 2 * PSS_PAGE_COUNT + tx];
          dst[di] = (dst[di] & 0xFC00) | (src & 0x3FF);
        }
      }
    }
  }
  _scheduleBgCopy(3);
}

/* ============================================================================
 * 1:1 decomp Sliding windows (EFFECT / STATUS) + Pokérus + SetDefaultTilemaps
 * ========================================================================== */

/** 1:1 decomp `CopyNColumnsToTilemap` (:2405), instant-HIDE case
 *  (visibleColumns == width → `if (width != visibleColumns)` FALSE → everything
 *  defaultTile, gfx ignored). Fills [top..top+h-1][left..left+w-1] of the page
 *  buffer (contiguous: top>31 → SC1) with defaultTile. = what
 *  `Position*SlidingWindow(0, 0xFF)` does (speed clamped to width). */
function _hideSlidingWindow(page: number, top: number, left: number, width: number, height: number, defaultTile: number): void {
  const buf = sMon.bgTilemapBuffers[page];
  if (!buf) return;
  for (let i = 0; i < height; i++) {
    for (let j = 0; j < width; j++) {
      const idx = (top + i) * 32 + left + j;
      if (idx >= 0 && idx < buf.length) buf[idx] = defaultTile;
    }
  }
}

// 1:1 decomp structs (pokemon_summary_screen.c:388-405).
const _SW_POWER_ACC = { page: PSS_PAGE_BATTLE_MOVES, top: 45, left: 0, w: 10, h: 7, def: 0 };
const _SW_APPEAL_JAM = { page: PSS_PAGE_CONTEST_MOVES, top: 45, left: 0, w: 10, h: 7, def: 0 };
const _SW_STATUS1 = { page: PSS_PAGE_INFO, top: 18, left: 0, w: 10, h: 2, def: 1 };
const _SW_STATUS2 = { page: PSS_PAGE_INFO, top: 50, left: 0, w: 10, h: 2, def: 1 };

/** 1:1 `PositionPowerAccSlidingWindow(0, 0xFF)` (:2434) — battle EFFECT hidden
 *  (NORMAL mode, no move selected = our case, A not programmed). */
function _hidePowerAccSlidingWindow(): void {
  _hideSlidingWindow(_SW_POWER_ACC.page, _SW_POWER_ACC.top, _SW_POWER_ACC.left, _SW_POWER_ACC.w, _SW_POWER_ACC.h, _SW_POWER_ACC.def);
}
/** 1:1 `PositionAppealJamSlidingWindow(0, 0xFF, 0)` (:2485) — contest EFFECT hidden. */
function _hideAppealJamSlidingWindow(): void {
  _hideSlidingWindow(_SW_APPEAL_JAM.page, _SW_APPEAL_JAM.top, _SW_APPEAL_JAM.left, _SW_APPEAL_JAM.w, _SW_APPEAL_JAM.h, _SW_APPEAL_JAM.def);
}
/** 1:1 `PositionStatusSlidingWindow(0, 0xFF)` (:2541) — STATUS window hidden
 *  (healthy mon AILMENT_NONE). sStatusSlidingWindow1 (top18) + 2 (top50). */
function _hideStatusSlidingWindow(): void {
  _hideSlidingWindow(_SW_STATUS1.page, _SW_STATUS1.top, _SW_STATUS1.left, _SW_STATUS1.w, _SW_STATUS1.h, _SW_STATUS1.def);
  _hideSlidingWindow(_SW_STATUS2.page, _SW_STATUS2.top, _SW_STATUS2.left, _SW_STATUS2.w, _SW_STATUS2.h, _SW_STATUS2.def);
}

/** 1:1 decomp `DrawPokerusCuredSymbol` (:2612): `!CheckPartyPokerus &&
 *  CheckPartyHasHadPokerus` → 0x2C (cured) else 0x81A. Our mons NEVER have
 *  Pokérus (no Pokérus system) → else branch → 0x81A at
 *  bgTilemapBuffers[INFO][0][0x223] AND [INFO][1][0x223] (= our buf 0x223 SC0 +
 *  0x400+0x223 SC1). Honest 1:1 (else = correct result without Pokérus). */
function _drawPokerusCuredSymbol(): void {
  const buf = sMon.bgTilemapBuffers[PSS_PAGE_INFO];
  if (!buf) return;
  buf[0x223] = 0x81A;          // [INFO][0][0x223] (SC0)
  buf[0x400 + 0x223] = 0x81A;  // [INFO][1][0x223] (SC1)
  _scheduleBgCopy(3);
}

/** 1:1 decomp `SetDefaultTilemaps` (:1474). Non-moves branch (INFO page) =
 *  party→summary. Moves-page branch (BATTLE_MOVES/CONTEST_MOVES) = direct opening
 *  of a move page (SELECT_MOVE mode / 0x5A): shows the 5-move display, puts
 *  BATTLE_MOVES on BG2 (hofs 256 = SC1 content) + CONTEST_MOVES on BG1,
 *  and hides the portrait/status windows. */
function _setDefaultTilemaps(): void {
  if (sMon.currPageIndex !== PSS_PAGE_BATTLE_MOVES && sMon.currPageIndex !== PSS_PAGE_CONTEST_MOVES) {
    _hidePowerAccSlidingWindow();
    _hideAppealJamSlidingWindow();
  } else {
    // 1:1 :1481-1491 — move pages branch.
    _drawContestMoveHearts(sMon.summary.moves[sMon.firstMoveIndex]);
    _tilemapFiveMovesDisplay(sMon.bgTilemapBuffers[PSS_PAGE_BATTLE_MOVES], 3, false);
    _tilemapFiveMovesDisplay(sMon.bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES], 1, false);
    _setBgTilemapBuffer(1, PSS_PAGE_CONTEST_MOVES);
    _setBgTilemapBuffer(2, PSS_PAGE_BATTLE_MOVES);
    _changeBgX(2, 0x10000, BG_COORD_ADD);   // BG2 hofs += 256 → shows SC1 (BATTLE_MOVES content)
    ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
    ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
    _scheduleBgCopy(1);
    _scheduleBgCopy(2);
  }
  // summary.ailment == AILMENT_NONE → hide status sliding window; otherwise
  // (non-moves page) PutWindowTilemap(SKILLS_STATUS) (= handled at skills render).
  if (sMon.summary.ailment === 0) {
    _hideStatusSlidingWindow();
  } else if (sMon.currPageIndex !== PSS_PAGE_BATTLE_MOVES && sMon.currPageIndex !== PSS_PAGE_CONTEST_MOVES) {
    PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
  }
  // 1:1 LimitEggSummaryPageDisplay (:2713): isEgg → ChangeBgX(3,0x10000,
  // SET) (BG3 hofs 256 → INFO SC1 = page_info_egg); otherwise hofs 0 (INFO SC0).
  _changeBgX(3, sMon.summary.isEgg ? 0x10000 : 0, BG_COORD_SET);
  _drawPokerusCuredSymbol();
  // The cleared BATTLE/CONTEST buffers will be copied to VRAM on scroll-in
  // (PssScroll*). INFO (BG3) copied by _drawPokerusCuredSymbol → _scheduleBgCopy(3).
}

/* ============================================================================
 * 1:1 decomp type icons (`SetTypeSpritePosAndPal` :3807 + Set*Icons)
 * ========================================================================== */

/** 1:1 decomp `CreateMoveTypeIcons` (:3794) — called ONCE at init
 *  (state machine case 16, :1250). Creates TYPE_ICON_SPRITE_COUNT (= MAX_MON_
 *  MOVES+1 = 5) PERSISTENT type-icon sprites, all invisible. They
 *  live for the whole summary: `SetTypeIcons` only RE-POINTS them
 *  (never destroys/recreates).
 *
 *  ROOT CAUSE of the bug "the ????? type of the egg jumps when navigating" (A/B
 *  2026-05-19): the old model destroyed the type sprites in SYNC in
 *  `_changeSummaryPokemon` then recreated them in ASYNC in the `.then`
 *  (after `await _loadAssets/_loadMonFrontPic`). When navigating, the `.then`s
 *  overlapped → OAM allocation race: the type sprite (oam0) got clobbered by
 *  the mon-pic (tileId 184) → "?????" invisible/unstable.
 *  The decomp = PERSISTENT sprites + synchronous `Task_ChangeSummaryMon` =
 *  no race, no gap. */
const TYPE_ICON_SPRITE_COUNT = 5;            // 1:1 MAX_MON_MOVES + 1 (:110)
function _createMoveTypeIcons(): void {
  const rt = getRuntime();
  if (!rt) return;
  if (_typeSpriteIds.length === TYPE_ICON_SPRITE_COUNT) return; // idempotent (1:1 :3800)
  _destroyTypeSprites();
  for (let i = 0; i < TYPE_ICON_SPRITE_COUNT; i++) {
    const spr = rt.CreateSpriteAtOam({
      x: 0, y: 0, shape: 1, size: 2,           // sOamData_MoveTypes : 32×16
      tileId: _typeIconTileStart,              // 1:1 STRICT allocated by LoadSpriteSheet
      paletteBank: 13,
      priority: 1,                             // sOamData_MoveTypes.priority=1 (:769)
      subpriority: 2,                          // 1:1 CreateSprite(.,.,.,2) (:3801)
    });
    _typeSpriteIds.push(spr.spriteId);
    if (spr.spriteId >= 0) rt.setSpriteInvisible(spr.spriteId, true); // 1:1 :3803
  }
}

/** Destroys the type sprites (ONLY when the summary closes —
 *  `_freeSummary`). NOT during navigation (persistent sprites 1:1). */
function _destroyTypeSprites(): void {
  const rt = getRuntime();
  for (const sid of _typeSpriteIds) { try { DestroySprite(sid); } catch { /* already */ } }
  _typeSpriteIds = [];
}

/** 1:1 decomp `SetSpriteInvisibility(u8 spriteArrayId, bool8 invisible)`
 *  (:3759): acts on the PERSISTENT sprite at index arrIdx. */
function _setTypeSpriteInvisible(arrIdx: number, invisible: boolean): void {
  const rt = getRuntime();
  const id = _typeSpriteIds[arrIdx];
  if (!rt || id === undefined || id < 0) return;
  rt.setSpriteInvisible(id, invisible);
}

/** 1:1 decomp `SetTypeSpritePosAndPal(typeId, x, y, spriteArrayId)` (:3807):
 *  RE-POINTS the persistent sprite arrIdx — StartSpriteAnim(typeId) = tileId
 *  ANIMCMD_FRAME(typeId*8), oam.paletteNum, x+16/y+8, invisible FALSE.
 *  NO creation (sprites created 1× by `_createMoveTypeIcons`). */
function _setTypeSpritePosAndPal(typeId: number, x: number, y: number, arrIdx: number): void {
  const rt = getRuntime();
  const id = _typeSpriteIds[arrIdx];
  if (!rt || id === undefined || id < 0) return;
  const spr = rt.gSprites[id];
  if (!spr) return;
  const oam = rt.gba.oam[spr.oamIndex];
  if (oam) {
    oam.tileId = _typeIconTileStart + typeId * 8;            // 1:1 StartSpriteAnim(sprite,typeId)
    oam.paletteBank = sMoveTypeToOamPaletteNum[typeId] ?? 13; // 1:1 sprite->oam.paletteNum
  }
  spr.x = x + 16;                                             // 1:1 sprite->x = x + 16
  spr.y = y + 8;                                              // 1:1 sprite->y = y + 8
  rt.setSpriteInvisible(id, false);                           // 1:1 SetSpriteInvisibility(.,FALSE)
}

/** 1:1 decomp `SetMonTypeIcons` (:3817). */
function _setMonTypeIcons(): void {
  if (sMon.summary.isEgg) {
    // egg → single TYPE_MYSTERY icon ("?????") @(120,48), slot 1 hidden.
    _setTypeSpritePosAndPal(TYPE_ID.TYPE_MYSTERY, 120, 48, 0);
    _setTypeSpriteInvisible(1, true);
    return;
  }
  const sp = getSpeciesInfo(sMon.summary.species);
  const types = sp?.types ?? [];
  const t0 = TYPE_ID[types[0] ?? ''] ?? 0;
  const t1 = TYPE_ID[types[1] ?? ''] ?? t0;
  _setTypeSpritePosAndPal(t0, 120, 48, 0);
  if (t0 !== t1) { _setTypeSpritePosAndPal(t1, 160, 48, 1); }
  else { _setTypeSpriteInvisible(1, true); }
}

/** 1:1 decomp `SetMoveTypeIcons` (:3840). */
function _setMoveTypeIcons(): void {
  const sum = sMon.summary;
  for (let i = 0; i < 4; i++) {
    const mv = sum.moves[i];
    if (mv) {
      const md = getMove(mv);
      const tid = TYPE_ID[md?.type ?? ''] ?? 0;
      _setTypeSpritePosAndPal(tid, 85, 32 + i * 16, i);
    } else {
      _setTypeSpriteInvisible(i, true);          // 1:1 SetSpriteInvisibility(i,TRUE) :3849
    }
  }
}

/** 1:1 decomp `SetContestMoveTypeIcons` (:3853). */
function _setContestMoveTypeIcons(): void {
  const sum = sMon.summary;
  for (let i = 0; i < 4; i++) {
    const mv = sum.moves[i];
    if (mv) {
      const cm = getContestMove(mv);
      const cat = CONTEST_CATEGORY_ID[cm?.contestCategory ?? ''] ?? 0;
      _setTypeSpritePosAndPal(NUMBER_OF_MON_TYPES + cat, 85, 32 + i * 16, i);
    } else {
      _setTypeSpriteInvisible(i, true);          // 1:1 :3862
    }
  }
}

/** 1:1 decomp `HidePageSpecificSprites` (:3764): hides all the type sprites.
 *  Called on PAGE change (decomp `ChangePage` :1782). */
function _hidePageSpecificSprites(): void {
  for (let i = 0; i < _typeSpriteIds.length; i++) _setTypeSpriteInvisible(i, true);
}

/** 1:1 decomp `SetTypeIcons` (:3776) — dispatch by page. RE-POINTS the
 *  persistent sprites (NO destroy/recreate = no more OAM race). */
function _setTypeIcons(): void {
  if (_typeSpriteIds.length === 0) _createMoveTypeIcons(); // safety if init was skipped
  switch (sMon.currPageIndex) {
    case PSS_PAGE_INFO: _setMonTypeIcons(); break;
    // 1:1 .c:3783-3790: move pages = icons of the 4 moves + the NEW MOVE one
    // (🐛 fix 2026-07-02: the type icon of the 5th line — FURY CUTTER — disappeared
    // after a page change in select-move mode, reported by user).
    case PSS_PAGE_BATTLE_MOVES: _setMoveTypeIcons(); _setNewMoveTypeIcon(); break;
    case PSS_PAGE_CONTEST_MOVES: _setContestMoveTypeIcons(); _setNewMoveTypeIcon(); break;
    // SKILLS = no type icons (hidden by _hidePageSpecificSprites).
  }
}

/* ============================================================================
 * 1:1 decomp mon sprite (`CreateMonSprite` :3975 + cry + anim)
 * ========================================================================== */

function _createMonSprite(): void {
  const rt = getRuntime();
  const mon = sMon.currentMon;
  if (!rt || !mon) return;
  const spr = rt.CreateSpriteAtOam({
    x: 40, y: 64, shape: 0, size: 3,           // 1:1 CreateSprite(.,40,64,5) 64×64
    tileId: MON_PIC_TILE_BASE, paletteBank: _monPicPalSlot,
    priority: 0, subpriority: 5,
  });
  _monPicSpriteId = spr.spriteId;
  // 1:1 CreateMonSprite (:3986): hFlip = !IsMonSpriteNotFlipped (= !noFlip).
  const noFlip = getSpeciesInfo(mon.species)?.noFlip ?? false;
  const o = rt.gSprites[spr.spriteId];
  if (o) {
    o.hFlip = !noFlip;
    // 1:1 SpriteCB_Pokemon (:4000): sprite->data[1] = IsMonSpriteNotFlipped
    // (= sDontFlip, read by HandleSetAffineData/TryFlipX of the intro anim).
    o.data[1] = noFlip ? 1 : 0;
    // 1:1 CreateMonSprite :3982-3983: data[2]=0; callback=SpriteCB_Pokemon.
    // The cry+anim trigger ONLY via this callback (gate !fade &&
    // data[2]!=1) — no more manual _playMonCryOnce call (1:1 decomp timing).
    o.data[2] = 0;
    o.callback = (_spriteCB_Pokemon as unknown as typeof o.callback);
  }
}

/** 1:1 decomp `SpriteCB_Pokemon` (pokemon_summary_screen.c:3994-4004):
 *  per-frame callback of the mon-pic sprite; triggers cry + anim ONCE,
 *  gated by `!gPaletteFade.active && sprite->data[2] != 1`. data[2] is set to 1
 *  during the change's redraw window (Task_ChangeSummaryMon case 8
 *  → case 12) to SUPPRESS the trigger, reset to 0 afterwards. `_playMonCry
 *  Once` (guard _cryPlayed) guarantees the "once"; for a "delayed" mon
 *  (JIRACHI) PokemonSummaryDoMonAnimation replaces the callback (MonAnim
 *  DummySpriteCallback) so SpriteCB_Pokemon stops, 1:1 clean. */
function _spriteCB_Pokemon(sprite: { data: number[] }): void {
  const rt = getRuntime();
  if (!rt) return;
  if (!rt.gPaletteFade.active && sprite.data[2] !== 1) {
    _playMonCryOnce();
  }
}

/** 1:1 decomp `CreateSetStatusSprite` (:4079): status sprite (PSN/PAR/SLP/
 *  FRZ/BRN…) @(64,152), 32×8 (sOamData_StatusCondition shape1 size1 prio3).
 *  statusAnim = GetMonAilment; if !=0 → frame (ailment-1)*4 visible, otherwise
 *  invisible (= healthy mons, common case, 1:1 correct = no icon). */
function _createSetStatusSprite(): void {
  const rt = getRuntime();
  if (!rt) return;
  const ailment = sMon.summary.ailment;
  if (ailment === 0) {                       // SetSpriteInvisibility(TRUE)
    if (_statusSpriteId >= 0) { try { DestroySprite(_statusSpriteId); } catch { /* */ } _statusSpriteId = -1; }
    return;
  }
  const spr = rt.CreateSpriteAtOam({
    x: 64, y: 152, shape: 1, size: 1,         // 1:1 CreateSprite(.,64,152,0) 32×8
    tileId: STATUS_TILE_BASE + (ailment - 1) * 4, // StartSpriteAnim(ailment-1) = FRAME((ailment-1)*4)
    paletteBank: _statusPalSlot,
    priority: 3,                              // sOamData_StatusCondition.priority
    subpriority: 0,
  });
  _statusSpriteId = spr.spriteId;
}

/** 1:1 decomp `CreateMonMarkingsSprite` (:4048) → `CreateMonMarkingAll
 *  CombosSprite` (mon_markings.c:570): sprite 32×8 (sOamData_MarkingCombo
 *  shape1 size1), StartSpriteAnim(MON_DATA_MARKINGS) = FRAME(combo*4),
 *  @(60,26) oam.priority=1. markings=0 (our mons, no PC box toggles) =
 *  combo AllOff = 4 empty forms (= ROM, see TORCHIC). */
function _createMonMarkingsSprite(): void {
  const rt = getRuntime();
  if (!rt) return;
  const combo = sMon.summary.markings & 0xF; // NUM_MON_MARKINGS=4 → 0..15
  const spr = rt.CreateSpriteAtOam({
    x: 60, y: 26, shape: 1, size: 1,           // 1:1 sprite->x=60 y=26, 32×8
    tileId: MARKINGS_TILE_BASE + combo * 4,    // StartSpriteAnim(combo)=FRAME(combo*4)
    paletteBank: _markingsPalSlot,
    priority: 1,                               // sMonSummaryScreen->markingsSprite->oam.priority = 1
    subpriority: 0,
  });
  _markingsSpriteId = spr.spriteId;
}

/** 1:1 decomp `CreateCaughtBallSprite` (:4069): ball = ItemIdToBallId(MON_
 *  DATA_POKEBALL); CreateSprite(&gBallSpriteTemplates[ball], 16, 136, 0);
 *  callback=Dummy (static, not the throw anim); oam.priority=3. Sprite 16×16
 *  (sBallOamData), frame 0 (ball closed). Our mons = ITEM_POKE_BALL →
 *  BALL_POKE (1:1 ItemIdToBallId default + CreateBoxMon:2262). */
function _createCaughtBallSprite(): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 ItemIdToBallId: only BALL_POKE supported (our mons = ITEM_POKE_BALL;
  // other balls = gfx not loaded → honest deferral, but unreachable because
  // createPokemonInstance force ITEM_POKE_BALL 1:1 CreateBoxMon).
  const spr = rt.CreateSpriteAtOam({
    x: 16, y: 136, shape: 0, size: 1,          // 1:1 CreateSprite(.,16,136,0) 16×16
    tileId: BALL_TILE_BASE,                    // frame 0 (sBallAnimSeq0 = FRAME(0), callback dummy)
    paletteBank: _ballPalSlot,
    priority: 3,                               // oam.priority = 3 (CreateCaughtBallSprite)
    subpriority: 0,
  });
  _ballSpriteId = spr.spriteId;
}

/** 1:1 decomp `SpriteCB_Pokemon` (:3994): `if (!gPaletteFade.active &&
 *  data[2]!=1) { data[1]=IsMonSpriteNotFlipped; PlayMonCry();
 *  PokemonSummaryDoMonAnimation(sprite, species, isEgg); }`. Called once
 *  at state 'open' (post fade-in = !gPaletteFade.active). The full affine
 *  intro anim is ported 1:1 (mon-summary-anim.ts, 151
 *  Anim_* + framework ObjAffineSet/HandleSetAffineData/sAnims). */
function _playMonCryOnce(): void {
  if (_cryPlayed || !sMon.currentMon) return;
  _cryPlayed = true;
  const isEgg = sMon.summary.isEgg;
  // 1:1 decomp `PlayMonCry` (pokemon_summary_screen.c:3963): `if (!summary
  // ->isEgg) PlayCry...`. An egg does NOT play the mon's cry inside.
  if (!isEgg) {
    // 1:1 pokemon_summary_screen.c:3968-3971: PlayCry_ByMode(species2, 0, NORMAL/WEAK).
    if (ShouldPlayNormalMonCry(sMon.currentMon) === true)
      PlayCry_ByMode(sMon.summary.species2, 0, CRY_MODE_NORMAL);
    else
      PlayCry_ByMode(sMon.summary.species2, 0, CRY_MODE_WEAK);
  }
  // PokemonSummaryDoMonAnimation: species2 = SPECIES_EGG if egg (sprite =
  // egg/front.png); oneFrame = isEgg (skip StartSpriteAnim 2nd frame).
  const rt = getRuntime();
  const monSpr = rt && _monPicSpriteId >= 0 ? rt.gSprites[_monPicSpriteId] : null;
  if (monSpr) {
    const speciesEnum = isEgg ? 'SPECIES_EGG' : (reverseDecompConstant(sMon.summary.species, 'SPECIES_') ?? 'SPECIES_NONE');
    try { PokemonSummaryDoMonAnimation(monSpr, speciesEnum, isEgg, MON_PIC_TILE_BASE, MON_PIC_FRAME_TILES); }
    catch (e) { console.error('[summary] mon anim failed:', e); }
  }
}

/* ============================================================================
 * Navigation 1:1 (`ChangePage`/`PssScroll*`/`ChangeSummaryPokemon`)
 * ========================================================================== */

let _scrollData = { d0: 0, d1: 0 };

/** 1:1 decomp `PssScrollRight` (:1785). */
function _taskPssScrollRight(task: DecompTask): void {
  if (_scrollData.d0 === 0) {
    if (sMon.bgDisplayOrder === 0) {
      _scrollData.d1 = 1;
      _setBgPriority(1, 1); _setBgPriority(2, 2);
      _scheduleBgCopy(1);
    } else {
      _scrollData.d1 = 2;
      _setBgPriority(2, 1); _setBgPriority(1, 2);
      _scheduleBgCopy(2);
    }
    _changeBgX(_scrollData.d1, 0, BG_COORD_SET);
    _setBgTilemapBuffer(_scrollData.d1, sMon.currPageIndex);
    _scheduleBgCopy(_scrollData.d1);
    ShowBg(1); ShowBg(2);
  }
  _changeBgX(_scrollData.d1, 0x2000, BG_COORD_ADD);
  _scrollData.d0 += 32;
  if (_scrollData.d0 > 0xFF) {
    // PssScrollRightEnd.
    sMon.bgDisplayOrder ^= 1;
    _scrollData.d1 = 0; _scrollData.d0 = 0;
    _drawPagination();
    _putPageWindowTilemaps(sMon.currPageIndex);
    _setTypeIcons();
    _tryDrawExperienceProgressBar();   // 1:1 PssScroll{Right,Left}End :1824/:1873
    const rt = getRuntime();
    rt?.DestroyTask(task.taskId);
    _scrollTaskId = -1;
    _resumeInput();
  }
}

/** 1:1 decomp `PssScrollLeft` (:1828). */
function _taskPssScrollLeft(task: DecompTask): void {
  if (_scrollData.d0 === 0) {
    if (sMon.bgDisplayOrder === 0) _scrollData.d1 = 2;
    else _scrollData.d1 = 1;
    _changeBgX(_scrollData.d1, 0x10000, BG_COORD_SET);
  }
  _changeBgX(_scrollData.d1, 0x2000, BG_COORD_SUB);
  _scrollData.d0 += 32;
  if (_scrollData.d0 > 0xFF) {
    // PssScrollLeftEnd. ⚠️ Decomp: `ScheduleBgCopyTilemapToVram(2|1)`
    // (= d1, since d1=2 if order0 else 1) is DEFERRED → the copy runs
    // at vblank AFTER the `SetBgTilemapBuffer(d1, …)` below → copies the
    // NEW buffer. Our `_scheduleBgCopy` is IMMEDIATE → it MUST be called
    // AFTER `_setBgTilemapBuffer` (otherwise BG d1 keeps the old buffer
    // in VRAM = bug: contest page shown on the skills slot).
    if (sMon.bgDisplayOrder === 0) {
      _setBgPriority(1, 1); _setBgPriority(2, 2);
    } else {
      _setBgPriority(2, 1); _setBgPriority(1, 2);
    }
    if (sMon.currPageIndex > 1) {
      _setBgTilemapBuffer(_scrollData.d1, sMon.currPageIndex - 1);
      _changeBgX(_scrollData.d1, 0x10000, BG_COORD_SET);
    }
    _scheduleBgCopy(_scrollData.d1); // 1:1 clean decomp (copy deferred post-SetBgTilemapBuffer)
    ShowBg(1); ShowBg(2);
    sMon.bgDisplayOrder ^= 1;
    _scrollData.d1 = 0; _scrollData.d0 = 0;
    _drawPagination();
    _putPageWindowTilemaps(sMon.currPageIndex);
    _setTypeIcons();
    _tryDrawExperienceProgressBar();   // 1:1 PssScroll{Right,Left}End :1824/:1873
    const rt = getRuntime();
    rt?.DestroyTask(task.taskId);
    _scrollTaskId = -1;
    _resumeInput();
  }
}

let _scrollTaskId = -1;

/** 1:1 decomp `ChangePage` (:1761). */
function _changePage(delta: number): void {
  if (sMon.summary.isEgg) return;
  if (delta === -1 && sMon.currPageIndex === sMon.minPageIndex) return;
  if (delta === 1 && sMon.currPageIndex === sMon.maxPageIndex) return;
  PlaySE(5 /* SE_SELECT */);
  _clearPageWindowTilemaps(sMon.currPageIndex);
  sMon.currPageIndex += delta;
  _scrollData = { d0: 0, d1: 0 };
  // Pause input during the scroll, as in the decomp (SetTaskFuncWithFollowupFunc).
  if (_inputTaskId >= 0) { const rt = getRuntime(); rt?.DestroyTask(_inputTaskId); _inputTaskId = -1; }
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp ChangePage :1781: CreateTextPrinterTask (a deferred task that
  // prints 1 field/frame IN PARALLEL with the scroll), NOT a synchronous print.
  _createTextPrinterTask(sMon.currPageIndex);
  _hidePageSpecificSprites();   // 1:1 decomp ChangePage :1782 (hides type icons)
  if (delta === 1) _scrollTaskId = rt.CreateTask(_taskPssScrollRight, 0);
  else _scrollTaskId = rt.CreateTask(_taskPssScrollLeft, 0);
}

function _resumeInput(): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp: ChangePage uses SetTaskFuncWithFollowupFunc(PssScroll, currentFunc)
  // → the scroll-end RESTORES the CURRENT input handler (followup). In SELECT_MOVE,
  // the current handler is Task_HandleReplaceMoveInput (move forgetting), NOT
  // Task_Summary_HandleInput (NORMAL page/mon navigation). Without this, changing
  // page (◄►) in SELECT_MOVE mode switched back to NORMAL mode → ▼ changes Pokémon
  // and A enters move reordering (user bug 2026-06-01).
  if (_inputTaskId < 0) {
    _inputTaskId = sMon.mode === SUMMARY_MODE_SELECT_MOVE
      ? rt.CreateTask(Task_HandleReplaceMoveInput, 0)
      : rt.CreateTask(Task_Summary_HandleInput, 0);
  }
}

/** 1:1 decomp `ChangeSummaryPokemon` (:1578) + `Task_ChangeSummaryMon` (:1628)
 *  (party mode, single battle). */
function _changeSummaryPokemon(delta: number): void {
  // 1:1 AdvanceMonIndex (:1696). INFO page: strict bounds (eggs
  // selectable). Non-INFO pages: a loop that SKIPS eggs (an egg
  // has no skills/moves pages).
  let idx: number;
  if (sMon.currPageIndex === PSS_PAGE_INFO) {
    if (delta === -1 && sMon.curMonIndex === 0) return;
    if (delta === 1 && sMon.curMonIndex >= sMon.maxMonIndex) return;
    idx = sMon.curMonIndex + delta;
  } else {
    idx = sMon.curMonIndex;
    do {
      idx += delta;
      if (idx < 0 || idx > sMon.maxMonIndex) return;
    } while (_monList[idx]?.isEgg);
  }
  const next = _monList[idx];
  if (!next) return;
  PlaySE(5 /* SE_SELECT */);
  sMon.curMonIndex = idx;
  sMon.currentMon = next;
  const rt = getRuntime();
  // 1:1 decomp: Task_ChangeSummaryMon REPLACES the input task's func
  // (:1621-1623) → input is BLOCKED for the whole change (return to
  // Task_HandleInput only at the `default` case :1685-1690). Without this, quick
  // ↑/↓ presses re-enter _changeSummaryPokemon and run 2 async chains (.then)
  // → sprite/data of the wrong mon. Exact mirror of what _changePage already
  // does (:1929). _resumeInput() at the end of .then/.catch.
  if (_inputTaskId >= 0) { rt?.DestroyTask(_inputTaskId); _inputTaskId = -1; }
  // 1:1 Task_ChangeSummaryMon (:1628): case 0 StopCryAndClearCrySongs() +
  // case 1 SummaryScreen_DestroyAnimDelayTask() BEFORE DestroySpriteAndFree
  // Resources(MON). Our mon-pic anim = module-level tasks (_animDelayTaskId
  // / _frameAnimTaskId in mon-summary-anim.ts) that do NOT die with the
  // sprite (≠ decomp StartSpriteAnim, which is sprite-bound). Without stopping
  // them before replacing the sprite, a "delayed" mon's delay task (e.g. JIRACHI)
  // fires StartMonSummaryAnimation on the recycled sprite → the anim continues on
  // the EGG (A/B bug 2026-05-19). StopPokemonAnimations = dummy callback +
  // _stopMonFrameAnim + StopPokemonAnimationDelayTask + palette restore
  // (1:1-clean decomp StopPokemonAnimations :4030 + case 1 :1638). The cry
  // (case 0 StopCryAndClearCrySongs) is NOT touched: project rule, BGM/SE
  // left intact; the reported bug is the visual anim.
  _cryPlayed = false;
  // 1:1 decomp ChangeSummaryPokemon :1614-1620: if the LEFT mon has a
  // status (ailment != NONE), slide-OUT (cover) the STATUS window + clear
  // window + scheduleBgCopy(0). (Status sprite hidden ≈ our destroy below.)
  // Uses the OLD sMon.summary (before _extractMonData).
  if (sMon.summary.ailment !== 0) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
    _scheduleBgCopy(0);
    _positionStatusSlidingWindow(0, 2);   // 1:1 :1619 (slide-out, speed +2)
  }
  if (_monPicSpriteId >= 0) {
    const oldMon = rt?.gSprites[_monPicSpriteId];
    if (oldMon) { try { StopPokemonAnimations(oldMon); } catch { /* */ } }
    try { DestroySprite(_monPicSpriteId); } catch { /* */ } _monPicSpriteId = -1;
  }
  if (_statusSpriteId >= 0) { try { DestroySprite(_statusSpriteId); } catch { /* */ } _statusSpriteId = -1; }
  if (_markingsSpriteId >= 0) { try { DestroySprite(_markingsSpriteId); } catch { /* */ } _markingsSpriteId = -1; }
  if (_ballSpriteId >= 0) { try { DestroySprite(_ballSpriteId); } catch { /* */ } _ballSpriteId = -1; }
  _extractMonData(next);
  _graphicsReady = false; _graphicsLoading = false;
  // Reload the front pic of the new mon, then re-render.
  void _loadAssets().then(async () => {
    const r = getRuntime();
    if (!r) return;
    await _loadMonFrontPic(r, next);   // 1:1 anim_front.png 2 frames
    _graphicsReady = true;
    _clearPageWindowTilemaps(sMon.currPageIndex);
    _printMonInfo();
    _printPageSpecificText(sMon.currPageIndex);
    // 1:1 Task_ChangeSummaryMon case 11: LimitEggSummaryPageDisplay (BG3
    // hofs 256 = page_info_egg if egg, otherwise 0).
    _changeBgX(3, sMon.summary.isEgg ? 0x10000 : 0, BG_COORD_SET);
    _scheduleBgCopy(3);
    _putPageWindowTilemaps(sMon.currPageIndex);
    _setTypeIcons();
    _createMonSprite();
    // 1:1 Task_ChangeSummaryMon case 8 :1668: gSprites[MON].data[2]=1 —
    // SUPPRESSES the cry/anim trigger of SpriteCB_Pokemon during the redraw.
    { const ms = r.gSprites[_monPicSpriteId]; if (ms) ms.data[2] = 1; }
    _tryDrawExperienceProgressBar();   // 1:1 Task_ChangeSummaryMon case 8 :1669
    _createMonMarkingsSprite();
    _createCaughtBallSprite();
    // 1:1 Task_ChangeSummaryMon case 7 :1659-1660: if the NEW mon has a
    // status → slide-IN (uncover); its end (speed<0) calls _createSet
    // StatusSprite + PutWindowTilemap (1:1 _taskSlideStatusWindow :2573).
    // Otherwise (healthy mon) → _createSetStatusSprite directly (= clear, no icon).
    if (sMon.summary.ailment !== 0) _positionStatusSlidingWindow(10, -2);
    else _createSetStatusSprite();
    // 1:1 Task_ChangeSummaryMon case 12 :1683: gSprites[MON].data[2]=0 —
    // RELEASES the gate; SpriteCB_Pokemon will trigger cry+anim once as soon as
    // !gPaletteFade.active (no more manual _playMonCryOnce call).
    { const ms = r.gSprites[_monPicSpriteId]; if (ms) ms.data[2] = 0; }
    // 1:1 decomp Task_ChangeSummaryMon default case :1685-1690: return to
    // Task_HandleInput ONLY when `!FuncIsActiveTask(Task_Slide
    // StatusWindow)` — it is a POLL EVERY FRAME, not a one-shot. Covers
    // all cases (slide-out alone = data[0]>0, slide-in = data[0]<0, both,
    // neither). The previous one-shot only resumed on slide-IN → if you left
    // a mon with a status for a healthy one (slide-OUT only), the input was
    // NEVER recreated = FREEZE (regression).
    _waitSlideThenResumeInput();
  }).catch(() => { _resumeInput(); });
}

/** 1:1 decomp Task_ChangeSummaryMon default case :1685-1690: poll every
 *  frame `!FuncIsActiveTask(Task_SlideStatusWindow)` → recreates the input task
 *  (return to Task_HandleInput), then destroys itself. Never a freeze. */
function _waitSlideThenResumeInput(): void {
  const rt = getRuntime();
  if (!rt || _slideStatusTaskId < 0) { _resumeInput(); return; }
  rt.CreateTask(((t: DecompTask) => {
    if (_slideStatusTaskId < 0) {
      _resumeInput();
      getRuntime()?.DestroyTask(t.taskId);
    }
  }) as unknown as (t: DecompTask) => void, 0);
}

/* ============================================================================
 * 1:1 decomp MOVE SELECTION (A button on BATTLE/CONTEST MOVES pages) —
 * pokemon_summary_screen.c. Coherent block: animated EFFECT sliding window +
 * 10-sprite cursor + PrintMoveDetails + reorder + B/CANCEL return.
 * ========================================================================== */

// 1:1 decomp `include/constants/songs.h` SE_SELECT = 5, SE_FAILURE = 32.
// Moved to imports from decomp-data songs-data.ts (cleanup B7).
const SE_SELECT = _SE_SELECT;
const SE_FAILURE = _SE_FAILURE;

/** 1:1 decomp `struct SlidingWindow` (pokemon_summary_screen.c:359). gfx =
 *  u16 tilemap (effect_battle/contest.bin); defaultTile fills outside the gfx. */
interface SlidingWindow {
  gfx: Uint16Array; defaultTile: number;
  width: number; height: number; left: number; top: number;
}
/** 1:1 decomp `sPowerAccSlidingWindow` (:388): battle EFFECT, w10 h7, top45
 *  (→ SC1 of the contiguous page buffer, as `bgTilemapBuffers[BATTLE_MOVES][0]`
 *  indexed (top+i)*32 exceeds SC0). */
function _swPowerAcc(): SlidingWindow | null {
  if (!_assets) return null;
  return { gfx: _assets.effectBattleTilemap, defaultTile: 0, width: 10, height: 7, left: 0, top: 45 };
}
/** 1:1 decomp `sAppealJamSlidingWindow` (:397): contest EFFECT. */
function _swAppealJam(): SlidingWindow | null {
  if (!_assets) return null;
  return { gfx: _assets.effectContestTilemap, defaultTile: 0, width: 10, height: 7, left: 0, top: 45 };
}
/** 1:1 decomp `sStatusSlidingWindow1` (:370): gfx=sStatusTilemap, def=1,
 *  10×2, left0, top18. (Cover of the STATUS window, INFO page, contiguous →
 *  top50 reaches SC1.) */
function _swStatus1(): SlidingWindow | null {
  if (!_assets) return null;
  return { gfx: _assets.statusTilemap, defaultTile: 1, width: 10, height: 2, left: 0, top: 18 };
}
/** 1:1 decomp `sStatusSlidingWindow2` (:379): same, top50. */
function _swStatus2(): SlidingWindow | null {
  if (!_assets) return null;
  return { gfx: _assets.statusTilemap, defaultTile: 1, width: 10, height: 2, left: 0, top: 50 };
}
let _slideStatusTaskId = -1;

/** 1:1 decomp `PositionStatusSlidingWindow(visibleColumns, speed)` (:2541). */
function _positionStatusSlidingWindow(visibleColumns: number, speed: number): void {
  const sw1 = _swStatus1(); const sw2 = _swStatus2();
  if (!sw1 || !sw2) return;
  if (speed > sw1.width) speed = sw1.width;
  if (speed === 0 || speed === sw1.width) {
    // 1:1 :2547-2548: instant branch — passes `speed` (NOT visibleColumns).
    _copyNColumnsToTilemap(sw1, sMon.bgTilemapBuffers[PSS_PAGE_INFO], speed, false);
    _copyNColumnsToTilemap(sw2, sMon.bgTilemapBuffers[PSS_PAGE_INFO], speed, false);
  } else {
    const rt = getRuntime();
    if (!rt) return;
    if (_slideStatusTaskId < 0 || !rt.gTasks[_slideStatusTaskId]?.isActive) {
      _slideStatusTaskId = rt.CreateTask(_taskSlideStatusWindow, 8);
    }
    const t = rt.gTasks[_slideStatusTaskId];
    if (t) { t.data[0] = speed; t.data[1] = visibleColumns; }  // tScrollingSpeed / tVisibleColumns
  }
}

/** 1:1 decomp `Task_SlideStatusWindow` (:2558). isOpeningToTheLeft=FALSE.
 *  Slide-in finished (speed<0) → CreateSetStatusSprite + PutWindowTilemap. */
function _taskSlideStatusWindow(task: DecompTask): void {
  const sw1 = _swStatus1(); const sw2 = _swStatus2();
  if (!sw1 || !sw2) return;
  const data = task.data;
  data[1] += data[0];
  if (data[1] < 0) data[1] = 0;
  else if (data[1] > sw1.width) data[1] = sw1.width;
  _copyNColumnsToTilemap(sw1, sMon.bgTilemapBuffers[PSS_PAGE_INFO], data[1], false);
  _copyNColumnsToTilemap(sw2, sMon.bgTilemapBuffers[PSS_PAGE_INFO], data[1], false);
  _scheduleBgCopy(3);                                  // 1:1 :2568 ScheduleBgCopy(3)
  if (data[1] <= 0 || data[1] >= sw1.width) {
    if (data[0] < 0) {                                 // slide-IN finished
      _createSetStatusSprite();                        // 1:1 :2573
      PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
      _scheduleBgCopy(0);
      // (1:1 decomp Task_SlideStatusWindow :2570-2576: does NOT resume
      // the input — it is the default-case poll _waitSlideThenResumeInput
      // that does it when _slideStatusTaskId goes back to -1 below.)
    }
    const rt = getRuntime();
    rt?.DestroyTask(task.taskId);
    _slideStatusTaskId = -1;
  }
}

/** 1:1 decomp `CopyNColumnsToTilemap` (:2405). alloced[width*height] filled with
 *  defaultTile; if width!=visibleColumns copies (width-visibleColumns) cols
 *  of gfx (left/right per isOpeningToTheLeft); then blits into destBuf
 *  (contiguous page 0x800 u16; (top+i)*32+left reaches SC1 for top>31). */
function _copyNColumnsToTilemap(sw: SlidingWindow, destBuf: Uint16Array, visibleColumns: number, isOpeningToTheLeft: boolean): void {
  const w = sw.width, h = sw.height;
  const alloced = new Uint16Array(w * h);
  alloced.fill(sw.defaultTile);
  if (w !== visibleColumns) {
    if (!isOpeningToTheLeft) {
      for (let i = 0; i < h; i++)
        for (let c = 0; c < w - visibleColumns; c++)
          alloced[w * i + c] = sw.gfx[visibleColumns + w * i + c] ?? sw.defaultTile;
    } else {
      for (let i = 0; i < h; i++)
        for (let c = 0; c < w - visibleColumns; c++)
          alloced[visibleColumns + w * i + c] = sw.gfx[w * i + c] ?? sw.defaultTile;
    }
  }
  for (let i = 0; i < h; i++)
    for (let c = 0; c < w; c++) {
      const di = (sw.top + i) * 32 + sw.left + c;
      if (di >= 0 && di < destBuf.length) destBuf[di] = alloced[w * i + c];
    }
}

// 1:1 decomp `#define tScrollingSpeed data[0] / tVisibleColumns data[1] /
// tMove data[2]` (:2430). FindTaskIdByFunc → module trackers (TASK_NONE=-1).
let _slidePowerAccTaskId = -1;
let _slideAppealJamTaskId = -1;

/** 1:1 decomp `PositionPowerAccSlidingWindow` (:2434). */
function _positionPowerAccSlidingWindow(visibleColumns: number, speed: number): void {
  const sw = _swPowerAcc();
  if (!sw) return;
  if (speed > sw.width) speed = sw.width;
  if (speed === 0 || speed === sw.width) {
    _copyNColumnsToTilemap(sw, sMon.bgTilemapBuffers[PSS_PAGE_BATTLE_MOVES], speed, true);
  } else {
    const rt = getRuntime();
    if (!rt) return;
    if (_slidePowerAccTaskId < 0 || !rt.gTasks[_slidePowerAccTaskId]?.isActive) {
      _slidePowerAccTaskId = rt.CreateTask(_taskSlidePowerAccWindow, 8);
    }
    const t = rt.gTasks[_slidePowerAccTaskId];
    if (t) { t.data[0] = speed; t.data[1] = visibleColumns; }
  }
}

/** 1:1 decomp `Task_SlidePowerAccWindow` (:2452). */
function _taskSlidePowerAccWindow(task: DecompTask): void {
  const sw = _swPowerAcc();
  if (!sw) return;
  const data = task.data;
  data[1] += data[0];
  if (data[1] < 0) data[1] = 0;
  else if (data[1] > sw.width) data[1] = sw.width;
  _copyNColumnsToTilemap(sw, sMon.bgTilemapBuffers[PSS_PAGE_BATTLE_MOVES], data[1], true);
  if (data[1] <= 0 || data[1] >= sw.width) {
    if (data[0] < 0) {
      if (sMon.currPageIndex === PSS_PAGE_BATTLE_MOVES) PutWindowTilemap(PSS_LABEL_WINDOW_MOVES_POWER_ACC);
    } else {
      if (_statusSpriteId >= 0) PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
      PutWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
    }
    _scheduleBgCopy(0);
    const rt = getRuntime();
    rt?.DestroyTask(task.taskId);
    _slidePowerAccTaskId = -1;
  }
  _scheduleBgCopy(1);
  _scheduleBgCopy(2);
}

/** 1:1 decomp `PositionAppealJamSlidingWindow` (:2485). */
function _positionAppealJamSlidingWindow(visibleColumns: number, speed: number, move: number): void {
  const sw = _swAppealJam();
  if (!sw) return;
  if (speed > sw.width) speed = sw.width;
  if (speed === 0 || speed === sw.width) {
    _copyNColumnsToTilemap(sw, sMon.bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES], speed, true);
  } else {
    const rt = getRuntime();
    if (!rt) return;
    if (_slideAppealJamTaskId < 0 || !rt.gTasks[_slideAppealJamTaskId]?.isActive) {
      _slideAppealJamTaskId = rt.CreateTask(_taskSlideAppealJamWindow, 8);
    }
    const t = rt.gTasks[_slideAppealJamTaskId];
    // decomp tMove = data[2]: move (id u16); we keep the current move module-side
    // for the redraw of the hearts at the end of the slide.
    if (t) { t.data[0] = speed; t.data[1] = visibleColumns; }
    _slideAppealJamMove = move;
  }
}
let _slideAppealJamMove = 0;

/** 1:1 decomp `Task_SlideAppealJamWindow` (:2505). */
function _taskSlideAppealJamWindow(task: DecompTask): void {
  const sw = _swAppealJam();
  if (!sw) return;
  const data = task.data;
  data[1] += data[0];
  if (data[1] < 0) data[1] = 0;
  else if (data[1] > sw.width) data[1] = sw.width;
  _copyNColumnsToTilemap(sw, sMon.bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES], data[1], true);
  if (data[1] <= 0 || data[1] >= sw.width) {
    if (data[0] < 0) {
      // decomp `FuncIsActiveTask(PssScrollRight) == 0` ≈ no scroll in progress.
      if (sMon.currPageIndex === PSS_PAGE_CONTEST_MOVES && _scrollTaskId < 0)
        PutWindowTilemap(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM);
      _drawContestMoveHearts(_slideAppealJamMove);
    } else {
      if (_statusSpriteId >= 0) PutWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
      PutWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
    }
    _scheduleBgCopy(0);
    const rt = getRuntime();
    rt?.DestroyTask(task.taskId);
    _slideAppealJamTaskId = -1;
  }
  _scheduleBgCopy(1);
  _scheduleBgCopy(2);
}

/* ---- 1:1 decomp move cursor (10 sprites) ------------------------------- */

const SEL1 = 0;                 // ≙ SPRITE_ARR_ID_MOVE_SELECTOR1
const SEL2 = 1;                 // ≙ SPRITE_ARR_ID_MOVE_SELECTOR2
let _moveSel1Ids: number[] = [];
let _moveSel2Ids: number[] = [];

/** 1:1 decomp `sSpriteAnimTable_MoveSelector` (:990): anim→(tileFrame,hFlip).
 *  4 Left FRAME(16); 5 Right FRAME(16)+hFlip; 6 Middle FRAME(20);
 *  7 FRAME(24); 8 FRAME(24)+hFlip; 9 FRAME(28). (0-3 unused.) */
function _moveSelectorAnimToTile(anim: number): { tile: number; hFlip: boolean } {
  switch (anim) {
    case 4: return { tile: 16, hFlip: false };
    case 5: return { tile: 16, hFlip: true };
    case 6: return { tile: 20, hFlip: false };
    case 7: return { tile: 24, hFlip: false };
    case 8: return { tile: 24, hFlip: true };
    case 9: return { tile: 28, hFlip: false };
    default: return { tile: 16, hFlip: false };
  }
}
/** Applies anim (= decomp StartSpriteAnim): tileId + hFlip + data[2]=anim. */
function _applyMoveSelectorAnim(spriteId: number, anim: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const spr = rt.gSprites[spriteId];
  if (!spr) return;
  const { tile, hFlip } = _moveSelectorAnimToTile(anim);
  rt.gba.oam[spr.oamIndex].tileId = MOVE_SELECTOR_TILE_BASE + tile;
  spr.hFlip = hFlip;
  spr.data[2] = anim;
}

/** 1:1 decomp `SpriteCB_MoveSelector` (:4127). */
function _spriteCBMoveSelector(spr: DecompSprite): void {
  const anim = spr.data[2];
  if (anim > 3 && anim < 7) {                  // anims 4/5/6 = blinking
    spr.data[1] = (spr.data[1] + 1) & 0x1F;
    spr.invisible = spr.data[1] > 24;
  } else {
    spr.data[1] = 0;
    spr.invisible = false;
  }
  if (spr.data[0] === SEL1) spr.y2 = sMon.firstMoveIndex * 16;
  else spr.y2 = sMon.secondMoveIndex * 16;
}

/** 1:1 decomp `CreateMoveSelectorSprites` (:4099). */
function _createMoveSelectorSprites(idArrayStart: number): void {
  const rt = getRuntime();
  if (!rt) return;
  if (sMon.currPageIndex < PSS_PAGE_BATTLE_MOVES) return;
  const subpriority = (idArrayStart === SEL1) ? 1 : 0;
  const ids: number[] = [];
  for (let i = 0; i < MOVE_SELECTOR_SPRITES_COUNT; i++) {
    const s = rt.CreateSpriteAtOam({
      x: i * 16 + 89, y: 40, shape: 0, size: 1,   // 1:1 CreateSprite(.,i*16+89,40,subp) 16×16
      tileId: MOVE_SELECTOR_TILE_BASE + 16, paletteBank: _moveSelectorPalSlot,
      priority: 1, subpriority,                    // sOamData_MoveSelector.priority=1
    });
    if (s.spriteId < 0) continue;
    const anim = (i === 0) ? 4 : (i === 9) ? 5 : 6; // left / right / middle
    _applyMoveSelectorAnim(s.spriteId, anim);
    const spr = rt.gSprites[s.spriteId];
    if (spr) {
      spr.callback = (sp) => _spriteCBMoveSelector(sp);
      spr.data[0] = idArrayStart;
      spr.data[1] = 0;
    }
    ids.push(s.spriteId);
  }
  if (idArrayStart === SEL1) _moveSel1Ids = ids; else _moveSel2Ids = ids;
}

/** 1:1 decomp `DestroyMoveSelectorSprites` (:4149). */
function _destroyMoveSelectorSprites(firstArrayId: number): void {
  const rt = getRuntime();
  const ids = (firstArrayId === SEL1) ? _moveSel1Ids : _moveSel2Ids;
  for (const id of ids) { try { DestroySprite(id); } catch { /* already */ } }
  if (firstArrayId === SEL1) _moveSel1Ids = []; else _moveSel2Ids = [];
}

/** 1:1 decomp `SetMainMoveSelectorColor` (:4156): which*3 → anims (4/5/6) or
 *  (7/8/9). Only acts on SELECTOR1. */
function _setMainMoveSelectorColor(which: number): void {
  const base = which * 3;
  for (let i = 0; i < _moveSel1Ids.length; i++) {
    const anim = (i === 0) ? base + 4 : (i === 9) ? base + 5 : base + 6;
    _applyMoveSelectorAnim(_moveSel1Ids[i], anim);
  }
}

/** 1:1 decomp `KeepMoveSelectorVisible` (:4173) — stops the idle blinking. */
function _keepMoveSelectorVisible(firstSpriteId: number): void {
  const rt = getRuntime();
  const ids = (firstSpriteId === SEL1) ? _moveSel1Ids : _moveSel2Ids;
  for (const id of ids) {
    const spr = rt?.gSprites[id];
    if (spr) { spr.data[1] = 0; spr.invisible = false; }
  }
}

/* ---- 1:1 decomp move-select texts/tilemaps ----------------------------- */

/** 1:1 decomp `TilemapFiveMovesDisplay` (:2586) — slot "CANCEL"/5th move
 *  (gSummaryScreen_MoveEffect_Cancel_Tilemap, dst = contiguous page, id 0x56A). */
function _tilemapFiveMovesDisplay(dst: Uint16Array, palette: number, remove: boolean): void {
  if (!_assets || !dst) return;
  const cancel = _assets.effectCancelTilemap;
  const pal = palette * 0x1000;
  const id = 0x56A;
  if (!remove) {
    for (let i = 0; i < 20; i++) {
      dst[id + i] = (cancel[i] ?? 0) + pal;
      dst[id + i + 0x20] = (cancel[i] ?? 0) + pal;
      dst[id + i + 0x40] = (cancel[i + 20] ?? 0) + pal;
    }
  } else {
    for (let i = 0; i < 20; i++) {
      dst[id + i] = (cancel[i + 20] ?? 0) + pal;
      dst[id + i + 0x20] = (cancel[i + 40] ?? 0) + pal;
      dst[id + i + 0x40] = (cancel[i + 40] ?? 0) + pal;
    }
  }
}

/** 1:1 decomp `PrintNewMoveDetailsOrCancelText` (:3686). newMove==MOVE_NONE
 *  (our NORMAL flow) → "CANCEL" in the NAMES window (y=65, 5th line). */
function _printNewMoveDetailsOrCancelText(): void {
  const wid1 = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_NAMES);
  const wid2 = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_PP);
  if (!sMon.newMove) {
    _printTextOnWindow(wid1, gText_Cancel, 0, 65, 0, 1);
  } else {
    const move = sMon.newMove;
    if (sMon.currPageIndex === PSS_PAGE_BATTLE_MOVES)
      _printTextOnWindow(wid1, getMoveName(move), 0, 65, 0, 6);
    else
      _printTextOnWindow(wid1, getMoveName(move), 0, 65, 0, 5);
    const md = getMove(move);
    // 1:1 decomp BYTE-LEVEL: ConvertInt(gStringVar1, move.pp, RIGHT_ALIGN, 2); both
    // placeholders = gStringVar1 (cur=max=pp of the new move); ExpandPlaceholders(gStringVar4).
    ConvertIntToDecimalStringN(gStringVar1, md?.pp ?? 0, STR_CONV_MODE_RIGHT_ALIGN, 2);
    DynamicPlaceholderTextUtil_Reset();
    DynamicPlaceholderTextUtil_SetPlaceholderPtr(0, gStringVar1);
    DynamicPlaceholderTextUtil_SetPlaceholderPtr(1, gStringVar1);
    if (_movesPpLayoutBytes === null) _movesPpLayoutBytes = encodeOwText(S_MOVES_PP_LAYOUT);
    DynamicPlaceholderTextUtil_ExpandPlaceholders(gStringVar4, _movesPpLayoutBytes);
    _printTextOnWindow(wid2, gStringVar4, GetStringRightAlignXOffset(gStringVar4, 44), 65, 0, 12);
  }
}

/** 1:1 decomp `SetNewMoveTypeIcon` (:3866) — persistent type sprite index 4
 *  (SPRITE_ARR_ID_TYPE + 4). newMove==MOVE_NONE → slot 4 invisible. */
function _setNewMoveTypeIcon(): void {
  if (!sMon.newMove) { _setTypeSpriteInvisible(4, true); return; }  // 1:1 :3870
  const md = getMove(sMon.newMove);
  if (sMon.currPageIndex === PSS_PAGE_BATTLE_MOVES) {
    const tid = TYPE_ID[md?.type ?? ''] ?? 0;
    _setTypeSpritePosAndPal(tid, 85, 96, 4);                         // 1:1 :3875
  } else {
    const cm = getContestMove(sMon.newMove);
    const cat = CONTEST_CATEGORY_ID[cm?.contestCategory ?? ''] ?? 0;
    _setTypeSpritePosAndPal(NUMBER_OF_MON_TYPES + cat, 85, 96, 4);   // 1:1 :3877
  }
}

/** 1:1 decomp `AddAndFillMoveNamesWindow` (:3713) — clear line 5 (y66).
 *  Decomp: "This function seems to have no effect." (ported faithfully). */
function _addAndFillMoveNamesWindow(): void {
  const wid = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_NAMES);
  FillWindowPixelRect(wid, 0, 0, 66, 72, 16);
  CopyWindowToVram(wid, 2 /* COPYWIN_GFX */);
}

/** 1:1 decomp `SwapMovesNamesPP` (:3720). */
function _swapMovesNamesPP(i1: number, i2: number): void {
  const wid1 = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_NAMES);
  const wid2 = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_PP);
  FillWindowPixelRect(wid1, 0, 0, i1 * 16, 72, 16);
  FillWindowPixelRect(wid1, 0, 0, i2 * 16, 72, 16);
  FillWindowPixelRect(wid2, 0, 0, i1 * 16, 48, 16);
  FillWindowPixelRect(wid2, 0, 0, i2 * 16, 48, 16);
  _printMoveNameAndPP(i1);
  _printMoveNameAndPP(i2);
}

/** 1:1 decomp `SwapMovesTypeSprites` (:3881). PERSISTENT type sprites:
 *  after swapping the summary data, we RE-POINT the 4 icons (= visually identical
 *  result to the decomp's animNum/pal swap). NO destroy. */
function _swapMovesTypeSprites(_i1: number, _i2: number): void {
  if (sMon.currPageIndex === PSS_PAGE_BATTLE_MOVES) _setMoveTypeIcons();
  else _setContestMoveTypeIcons();
}

/* ---- 1:1 decomp move-selection state machine ------------------------ */

/** 1:1 decomp `SwitchToMoveSelection` (:1883). */
function _switchToMoveSelection(task: DecompTask): void {
  sMon.firstMoveIndex = 0;
  const move = sMon.summary.moves[sMon.firstMoveIndex];
  ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
  if (_statusSpriteId >= 0) ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
  _positionPowerAccSlidingWindow(9, -3);
  _positionAppealJamSlidingWindow(9, -3, move);
  if (!sMon.lockMovesFlag) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_PROMPT_INFO);
    PutWindowTilemap(PSS_LABEL_WINDOW_PROMPT_SWITCH);
  }
  _tilemapFiveMovesDisplay(sMon.bgTilemapBuffers[PSS_PAGE_BATTLE_MOVES], 3, false);
  _tilemapFiveMovesDisplay(sMon.bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES], 1, false);
  _printMoveDetails(move);
  _printNewMoveDetailsOrCancelText();
  _setNewMoveTypeIcon();
  _scheduleBgCopy(0); _scheduleBgCopy(1); _scheduleBgCopy(2);
  _createMoveSelectorSprites(SEL1);
  task.func = Task_HandleInput_MoveSelect;
}

/** 1:1 decomp `HasMoreThanOneMove` (:1953). */
function _hasMoreThanOneMove(): boolean {
  for (let i = 1; i < MAX_MON_MOVES; i++)
    if (sMon.summary.moves[i]) return true;
  return false;
}

/** 1:1 decomp `Task_HandleInput_MoveSelect` (:1911). */
function Task_HandleInput_MoveSelect(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002, KEY_UP = 0x0040, KEY_DOWN = 0x0080;
  if (newKeys & KEY_UP) {
    task.data[0] = 4;
    _changeSelectedMove(task, -1, 'first');
  } else if (newKeys & KEY_DOWN) {
    task.data[0] = 4;
    _changeSelectedMove(task, 1, 'first');
  } else if (newKeys & KEY_A) {
    if (sMon.lockMovesFlag || (!sMon.newMove && sMon.firstMoveIndex === MAX_MON_MOVES)) {
      PlaySE(SE_SELECT);
      _closeMoveSelectMode(task);
    } else if (_hasMoreThanOneMove()) {
      PlaySE(SE_SELECT);
      _switchToMovePositionSwitchMode(task);
    } else {
      PlaySE(SE_FAILURE);
    }
  } else if (newKeys & KEY_B) {
    PlaySE(SE_SELECT);
    _closeMoveSelectMode(task);
  }
}

/** 1:1 decomp `ChangeSelectedMove` (:1964). which = &firstMoveIndex |
 *  &secondMoveIndex. taskData = task.data (data[0]=max bound, data[1]=flag). */
function _changeSelectedMove(task: DecompTask, direction: number, which: 'first' | 'second'): void {
  PlaySE(SE_SELECT);
  const moveIndexOld = (which === 'first') ? sMon.firstMoveIndex : sMon.secondMoveIndex;
  let newMoveIndex = moveIndexOld;
  let move = 0;
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    newMoveIndex += direction;
    if (newMoveIndex > task.data[0]) newMoveIndex = 0;
    else if (newMoveIndex < 0) newMoveIndex = task.data[0];
    if (newMoveIndex === MAX_MON_MOVES) { move = sMon.newMove; break; }
    move = sMon.summary.moves[newMoveIndex];
    if (move) break;
  }
  _drawContestMoveHearts(move);
  _scheduleBgCopy(1);
  _scheduleBgCopy(2);
  _printMoveDetails(move);
  if ((moveIndexOld === MAX_MON_MOVES && !sMon.newMove) || task.data[1] === 1) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
    if (_statusSpriteId >= 0) ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
    _scheduleBgCopy(0);
    _positionPowerAccSlidingWindow(9, -3);
    _positionAppealJamSlidingWindow(9, -3, move);
  }
  if (moveIndexOld !== MAX_MON_MOVES && newMoveIndex === MAX_MON_MOVES && !sMon.newMove) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_POWER_ACC);
    ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM);
    _scheduleBgCopy(0);
    _positionPowerAccSlidingWindow(0, 3);
    _positionAppealJamSlidingWindow(0, 3, 0);
  }
  if (which === 'first') sMon.firstMoveIndex = newMoveIndex;
  else sMon.secondMoveIndex = newMoveIndex;
  if (which === 'first') _keepMoveSelectorVisible(SEL1);
  else _keepMoveSelectorVisible(SEL2);
}

/** 1:1 decomp `CloseMoveSelectMode` (:2021). */
function _closeMoveSelectMode(task: DecompTask): void {
  _destroyMoveSelectorSprites(SEL1);
  ClearWindowTilemap(PSS_LABEL_WINDOW_PROMPT_SWITCH);
  PutWindowTilemap(PSS_LABEL_WINDOW_PROMPT_INFO);
  _printMoveDetails(0);
  _tilemapFiveMovesDisplay(sMon.bgTilemapBuffers[PSS_PAGE_BATTLE_MOVES], 3, true);
  _tilemapFiveMovesDisplay(sMon.bgTilemapBuffers[PSS_PAGE_CONTEST_MOVES], 1, true);
  _addAndFillMoveNamesWindow();
  if (sMon.firstMoveIndex !== MAX_MON_MOVES) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_POWER_ACC);
    ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM);
    _positionPowerAccSlidingWindow(0, 3);
    _positionAppealJamSlidingWindow(0, 3, 0);
  }
  _scheduleBgCopy(0); _scheduleBgCopy(1); _scheduleBgCopy(2);
  task.func = Task_Summary_HandleInput;
}

/** 1:1 decomp `SwitchToMovePositionSwitchMode` (:2043). */
function _switchToMovePositionSwitchMode(task: DecompTask): void {
  sMon.secondMoveIndex = sMon.firstMoveIndex;
  _setMainMoveSelectorColor(1);
  _createMoveSelectorSprites(SEL2);
  task.func = Task_HandleInput_MovePositionSwitch;
}

/** 1:1 decomp `Task_HandleInput_MovePositionSwitch` (:2051). */
function Task_HandleInput_MovePositionSwitch(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002, KEY_UP = 0x0040, KEY_DOWN = 0x0080;
  if (newKeys & KEY_UP) {
    task.data[0] = 3;
    _changeSelectedMove(task, -1, 'second');
  } else if (newKeys & KEY_DOWN) {
    task.data[0] = 3;
    _changeSelectedMove(task, 1, 'second');
  } else if (newKeys & KEY_A) {
    if (sMon.firstMoveIndex === sMon.secondMoveIndex) _exitMovePositionSwitchMode(task, false);
    else _exitMovePositionSwitchMode(task, true);
  } else if (newKeys & KEY_B) {
    _exitMovePositionSwitchMode(task, false);
  }
}

/** 1:1 decomp `ExitMovePositionSwitchMode` (:2081). */
function _exitMovePositionSwitchMode(task: DecompTask, swapMoves: boolean): void {
  PlaySE(SE_SELECT);
  _setMainMoveSelectorColor(0);
  _destroyMoveSelectorSprites(SEL2);
  if (swapMoves) {
    if (sMon.currentMon) _swapMonMoves(sMon.currentMon, sMon.firstMoveIndex, sMon.secondMoveIndex);
    _swapMovesNamesPP(sMon.firstMoveIndex, sMon.secondMoveIndex);
    _swapMovesTypeSprites(sMon.firstMoveIndex, sMon.secondMoveIndex);
    sMon.firstMoveIndex = sMon.secondMoveIndex;
  }
  const move = sMon.summary.moves[sMon.firstMoveIndex];
  _printMoveDetails(move);
  _drawContestMoveHearts(move);
  _scheduleBgCopy(1);
  _scheduleBgCopy(2);
  task.func = Task_HandleInput_MoveSelect;
}

/** 1:1 decomp `SwapMonMoves` (:2115) — swap MON_DATA_MOVEx + PPx + the 2 bits
 *  ppBonuses of the slot, on the NATIVE Pokemon (gPlayerParty = persistent, no more
 *  view → the reorder is no longer lost), then the display summary struct. */
function _swapMonMoves(mon: Pokemon, i1: number, i2: number): void {
  const sum = sMon.summary;
  const m1 = mon.moves[i1]; mon.moves[i1] = mon.moves[i2]; mon.moves[i2] = m1;
  const p1 = mon.pp[i1]; mon.pp[i1] = mon.pp[i2]; mon.pp[i2] = p1;
  const mask = 3;                                  // 2 bits ppBonuses / slot
  const b1 = (mon.ppBonuses >> (2 * i1)) & mask;
  const b2 = (mon.ppBonuses >> (2 * i2)) & mask;
  mon.ppBonuses = (mon.ppBonuses & ~((mask << (2 * i1)) | (mask << (2 * i2))))
    | (b2 << (2 * i1)) | (b1 << (2 * i2));
  const sm = sum.moves[i1]; sum.moves[i1] = sum.moves[i2]; sum.moves[i2] = sm;
  const sp = sum.pp[i1]; sum.pp[i1] = sum.pp[i2]; sum.pp[i2] = sp;
  const spm = sum.ppMax[i1]; sum.ppMax[i1] = sum.ppMax[i2]; sum.ppMax[i2] = spm;
}

/* ---- 1:1 decomp SELECT_MOVE mode: forget a move (learn-move) ----- */

/** 1:1 decomp `IsMoveHm` (party_menu.c:4694) — the last 8 entries of
 *  sTMHMMoves (NUM_HIDDEN_MACHINES) are HM moves (HM01-08). */
function _isMoveHm(move: number): boolean {
  const NUM_HIDDEN_MACHINES = 8;
  for (let i = 0; i < NUM_HIDDEN_MACHINES; i++) {
    const hm = sTMHMMoves[sTMHMMoves.length - NUM_HIDDEN_MACHINES + i];
    if ((resolveDecompConstant(hm) ?? -1) === move) return true;
  }
  return false;
}

/** 1:1 decomp `CanReplaceMove` (:2246) — FALSE only if pointing at an existing
 *  move (≠ new-move slot) that is an HM move. */
function _canReplaceMove(): boolean {
  return sMon.firstMoveIndex === MAX_MON_MOVES
    || !sMon.newMove
    || !_isMoveHm(sMon.summary.moves[sMon.firstMoveIndex]);
}

/** 1:1 decomp `PrintHMMovesCantBeForgotten` (:3735). */
function _printHMMovesCantBeForgotten(): void {
  const wid = _addWindowFromTemplateList(sPageMovesTemplate, PSS_DATA_WINDOW_MOVE_DESCRIPTION);
  FillWindowPixelBuffer(wid, 0 /* PIXEL_FILL(0) */);
  _printTextOnWindow(wid, gText_HMMovesCantBeForgotten2, 6, 1, 0, 0);
}

/** 1:1 decomp `ShowCantForgetHMsWindow` (:2256). */
function _showCantForgetHMsWindow(task: DecompTask): void {
  ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_POWER_ACC);
  ClearWindowTilemap(PSS_LABEL_WINDOW_MOVES_APPEAL_JAM);
  _scheduleBgCopy(0);
  _positionPowerAccSlidingWindow(0, 3);
  _positionAppealJamSlidingWindow(0, 3, 0);
  _printHMMovesCantBeForgotten();
  task.func = Task_HandleInputCantForgetHMsMoves;
}

/** 1:1 decomp `Task_SetHandleReplaceMoveInput` (:2185). */
function Task_SetHandleReplaceMoveInput(task: DecompTask): void {
  _setNewMoveTypeIcon();
  _createMoveSelectorSprites(SEL1);
  task.func = Task_HandleReplaceMoveInput;
}

/** 1:1 decomp `Task_HandleReplaceMoveInput` (:2192). ▲▼ navigates (new-move slot
 *  included), ◄► changes page, A = forget (if not HM) → close + sMoveSlotToReplace,
 *  B = cancel → sMoveSlotToReplace = MAX_MON_MOVES + close. */
function Task_HandleReplaceMoveInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002, KEY_R = 0x0100, KEY_L = 0x0200;
  const KEY_UP = 0x0040, KEY_DOWN = 0x0080, KEY_LEFT = 0x0020, KEY_RIGHT = 0x0010;
  if (newKeys & KEY_UP) {
    task.data[0] = 4;
    _changeSelectedMove(task, -1, 'first');
  } else if (newKeys & KEY_DOWN) {
    task.data[0] = 4;
    _changeSelectedMove(task, 1, 'first');
  } else if (newKeys & (KEY_LEFT | KEY_L)) {
    _changePage(-1);
  } else if (newKeys & (KEY_RIGHT | KEY_R)) {
    _changePage(1);
  } else if (newKeys & KEY_A) {
    if (_canReplaceMove()) {
      PlaySE(SE_SELECT);
      // 1:1: StopPokemonAnimations is done by _beginCloseSummaryScreen.
      _moveSlotToReplace = sMon.firstMoveIndex;
      VarSet(0x8005, _moveSlotToReplace);  // 1:1 :2225 gSpecialVar_0x8005 = sMoveSlotToReplace
      _beginCloseSummaryScreen();
    } else {
      PlaySE(SE_FAILURE);
      _showCantForgetHMsWindow(task);
    }
  } else if (newKeys & KEY_B) {
    PlaySE(SE_SELECT);
    _moveSlotToReplace = MAX_MON_MOVES;
    VarSet(0x8005, _moveSlotToReplace);  // 1:1 :2239 gSpecialVar_0x8005 = MAX_MON_MOVES (cancelled)
    _beginCloseSummaryScreen();
  }
}

/** 1:1 decomp `Task_HandleInputCantForgetHMsMoves` (:2268). Redraws the
 *  power/acc window when leaving the "HM moves can't be forgotten" message and
 *  returns to Task_HandleReplaceMoveInput. (Our power/acc slide is synchronous →
 *  no FuncIsActiveTask(Task_SlidePowerAccWindow) guard.) */
function Task_HandleInputCantForgetHMsMoves(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002, KEY_R = 0x0100, KEY_L = 0x0200;
  const KEY_UP = 0x0040, KEY_DOWN = 0x0080, KEY_LEFT = 0x0020, KEY_RIGHT = 0x0010;
  if (newKeys & KEY_UP) {
    task.data[1] = 1; task.data[0] = 4;
    _changeSelectedMove(task, -1, 'first');
    task.data[1] = 0;
    task.func = Task_HandleReplaceMoveInput;
  } else if (newKeys & KEY_DOWN) {
    task.data[1] = 1; task.data[0] = 4;
    _changeSelectedMove(task, 1, 'first');
    task.data[1] = 0;
    task.func = Task_HandleReplaceMoveInput;
  } else if ((newKeys & (KEY_LEFT | KEY_L)) && sMon.currPageIndex !== PSS_PAGE_BATTLE_MOVES) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
    if (_statusSpriteId >= 0) ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
    const move = sMon.summary.moves[sMon.firstMoveIndex];
    task.func = Task_HandleReplaceMoveInput;
    _changePage(-1);
    _positionPowerAccSlidingWindow(9, -2);
    _positionAppealJamSlidingWindow(9, -2, move);
  } else if ((newKeys & (KEY_RIGHT | KEY_R)) && sMon.currPageIndex !== PSS_PAGE_CONTEST_MOVES) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
    if (_statusSpriteId >= 0) ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
    const move = sMon.summary.moves[sMon.firstMoveIndex];
    task.func = Task_HandleReplaceMoveInput;
    _changePage(1);
    _positionPowerAccSlidingWindow(9, -2);
    _positionAppealJamSlidingWindow(9, -2, move);
  } else if (newKeys & (KEY_A | KEY_B)) {
    ClearWindowTilemap(PSS_LABEL_WINDOW_PORTRAIT_SPECIES);
    if (_statusSpriteId >= 0) ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATUS);
    const move = sMon.summary.moves[sMon.firstMoveIndex];
    _printMoveDetails(move);
    _scheduleBgCopy(0);
    _positionPowerAccSlidingWindow(9, -3);
    _positionAppealJamSlidingWindow(9, -3, move);
    task.func = Task_HandleReplaceMoveInput;
  }
}

/** 1:1 decomp `ShowSelectMovePokemonSummaryScreen` (:1142). Opens the summary in
 *  SELECT_MOVE mode on the BATTLE_MOVES page, with `newMove` as the 5th move. */
export function ShowSelectMovePokemonSummaryScreen(
  monList: Pokemon[], monIndex: number, maxMonIndex: number,
  callback: (() => void) | null, newMove: string,
): void {
  if (_isOpen) return;
  // Transitional boundary: monList = views; we work on gPlayerParty.
  void monList;
  _monList = gPlayerParty;
  sMon.curMonIndex = monIndex;
  sMon.maxMonIndex = maxMonIndex;
  sMon.currentMon = gPlayerParty[monIndex] ?? null;
  // 1:1 :1126-1130 — SELECT_MOVE: pages BATTLE_MOVES..CONTEST_MOVES, lockMonFlag.
  sMon.mode = SUMMARY_MODE_SELECT_MOVE;
  sMon.minPageIndex = PSS_PAGE_BATTLE_MOVES;
  sMon.maxPageIndex = PSS_PAGE_CONTEST_MOVES;
  sMon.currPageIndex = PSS_PAGE_BATTLE_MOVES;
  sMon.bgDisplayOrder = 0;
  sMon.lockMonFlag = true;
  sMon.lockMovesFlag = false;
  sMon.firstMoveIndex = 0;
  sMon.secondMoveIndex = 0;
  sMon.newMove = newMove ? (resolveDecompConstant(newMove) ?? 0) : 0;
  sMon.callback = callback ?? null;
  _moveSlotToReplace = 0;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    rt.SetMainCallback2(CB2_InitSummaryScreen);
  }).catch((e) => { console.error('[summary] select-move preload failed', e); });
}

/* ============================================================================
 * 1:1 decomp `Task_HandleInput` (:1532) + close
 * ========================================================================== */

function Task_Summary_HandleInput(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt) return;
  if (_phase !== 'open') return;
  if (rt.gPaletteFade.active) return;
  const newKeys = rt.gMain.newKeys;
  const KEY_A = 0x0001, KEY_B = 0x0002, KEY_R = 0x0100, KEY_L = 0x0200;
  const KEY_UP = 0x0040, KEY_DOWN = 0x0080, KEY_LEFT = 0x0020, KEY_RIGHT = 0x0010;
  if (newKeys & KEY_UP) {
    _changeSummaryPokemon(-1);
  } else if (newKeys & KEY_DOWN) {
    _changeSummaryPokemon(1);
  } else if (newKeys & (KEY_LEFT | KEY_L)) {
    _changePage(-1);
  } else if (newKeys & (KEY_RIGHT | KEY_R)) {
    _changePage(1);
  } else if (newKeys & KEY_A) {
    // 1:1 decomp Task_HandleInput (:1552): A on SKILLS = nothing; INFO =
    // close; BATTLE/CONTEST_MOVES = SwitchToMoveSelection.
    if (sMon.currPageIndex !== PSS_PAGE_SKILLS) {
      if (sMon.currPageIndex === PSS_PAGE_INFO) {
        PlaySE(SE_SELECT);
        _beginCloseSummaryScreen();
      } else {
        PlaySE(SE_SELECT);
        _switchToMoveSelection(task);
      }
    }
  } else if (newKeys & KEY_B) {
    PlaySE(SE_SELECT);
    _beginCloseSummaryScreen();
  }
}

/** 1:1 decomp `BeginCloseSummaryScreen` (:1508): BeginNormalPaletteFade
 *  (PALETTES_ALL,0,0,16,RGB_BLACK) then CloseSummaryScreen. */
function _beginCloseSummaryScreen(): void {
  if (!_isOpen || _phase === 'fading_out') return;
  _phase = 'fading_out';
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 Task_HandleInput (:1558/:1571): StopPokemonAnimations before the
  // close (freezes the sprite + restores the OBJ palette of the glow).
  if (_monPicSpriteId >= 0) {
    const ms = rt.gSprites[_monPicSpriteId];
    if (ms) { try { StopPokemonAnimations(ms); } catch { /* */ } }
  }
  if (_inputTaskId >= 0) { rt.DestroyTask(_inputTaskId); _inputTaskId = -1; }
  if (_scrollTaskId >= 0) { try { rt.DestroyTask(_scrollTaskId); } catch { /* */ } _scrollTaskId = -1; }
  FadeScreen(1 /* FADE_TO_BLACK */, 0);
  rt.CreateTask(Task_CloseSummary, 0);
}

function Task_CloseSummary(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  // 1:1 CloseSummaryScreen (:1514-1519): gLastViewedMonIndex =
  // sMonSummaryScreen->curMonIndex; SetMainCallback2(sMonSummaryScreen->
  // callback) (= back to the party menu, cursor on the viewed mon) + cleanup.
  _lastViewedMonIndex = sMon.curMonIndex;
  // 1:1 CloseSummaryScreen :1520 `SummaryScreen_DestroyAnimDelayTask()` —
  // UNCONDITIONAL (≠ our _beginCloseSummaryScreen, which only stops the anim
  // if _monPicSpriteId exists). Guarantees 0 orphan anim delay task
  // leaking onto the next screen (close on egg / edge).
  StopPokemonAnimationDelayTask();
  const cb = sMon.callback;
  _freeSummary();
  // 1:1 STRICT decomp pokemon_summary_screen.c:1521-1522 — AFTER SetMainCallback2,
  // BEFORE FreeSummaryScreen. Without these two calls, the summary tags (mon pic,
  // type icons, ball, markings, move selectors, status icons) stay allocated
  // in sSpriteTileRangeTags + sSpritePaletteTags after closing → leak
  // (= AllocSpriteTiles skip ranges + stale bitmap will overwrite OW sprites on the
  // next warp).
  ResetSpriteData();
  FreeAllSpritePalettes();
  if (cb) cb();
  else rt.SetMainCallback2(rt.gMain.savedCallback ?? null);
  rt.DestroyTask(task.taskId);
}

function _freeSummary(): void {
  for (const wid of _labelWindowIds) { try { RemoveWindow(wid); } catch { /* */ } }
  _labelWindowIds = [];
  for (let i = 0; i < sMon.windowIds.length; i++) sMon.windowIds[i] = WINDOW_NONE;
  const rt = getRuntime();
  _destroyTypeSprites();
  if (_monPicSpriteId >= 0) { try { DestroySprite(_monPicSpriteId); } catch { /* */ } _monPicSpriteId = -1; }
  if (_statusSpriteId >= 0) { try { DestroySprite(_statusSpriteId); } catch { /* */ } _statusSpriteId = -1; }
  if (_markingsSpriteId >= 0) { try { DestroySprite(_markingsSpriteId); } catch { /* */ } _markingsSpriteId = -1; }
  if (_ballSpriteId >= 0) { try { DestroySprite(_ballSpriteId); } catch { /* */ } _ballSpriteId = -1; }
  // Move-select: cursor sprites + EFFECT sliding tasks (if closed during
  // selection — avoids orphan tasks reading a freed buffer).
  _destroyMoveSelectorSprites(SEL1);
  _destroyMoveSelectorSprites(SEL2);
  if (_slidePowerAccTaskId >= 0) { try { rt?.DestroyTask(_slidePowerAccTaskId); } catch { /* */ } _slidePowerAccTaskId = -1; }
  if (_slideAppealJamTaskId >= 0) { try { rt?.DestroyTask(_slideAppealJamTaskId); } catch { /* */ } _slideAppealJamTaskId = -1; }
  sMon.firstMoveIndex = 0; sMon.secondMoveIndex = 0;
  _cryPlayed = false;
  _isOpen = false;
  _phase = 'idle';
  _currentReset();
}

function _currentReset(): void {
  sMon.currentMon = null;
  sMon.currPageIndex = 0;
  sMon.bgDisplayOrder = 0;
  _graphicsReady = false;
  _graphicsLoading = false;
  _scrollTaskId = -1;
}

/* ============================================================================
 * CB2 init — 1:1 decomp `LoadGraphics` (:1175, 25 states) / `CB2_Init…` (:1170)
 * ========================================================================== */

export function VBlankCB_SummaryRun(): void { /* transfers are automatic */ }
export function MainCB2_SummaryRun(): void { /* tasks/fade tick is automatic */ }

export function CB2_InitSummaryScreen(): void {
  const rt = getRuntime();
  if (!rt) return;
  switch (rt.gMain.state) {
    case 0:
      rt.SetVBlankCallback(null);
      _initSummaryStrings(); // strings.json (loaded at boot) → vars, zero hardcode
      rt.gMain.state++; break;
    case 1: rt.gMain.state++; break;
    case 2:
      ResetPaletteFade();
      rt.gPaletteFade.bufferTransferDisabled = true;
      rt.gMain.state++; break;
    case 3: ResetSpriteData(); rt.gMain.state++; break;
    case 4: FreeAllSpritePalettes(); rt.gMain.state++; break;   // 1:1 :1199 (was missing → mon/ball/markings black: OBJ slots reserved by the previous screen never freed)
    case 5:
      _initBGs(rt);
      sMon.switchCounter = 0;
      _graphicsReady = false; _graphicsLoading = false;
      rt.gMain.state++; break;
    case 6:
      if (!_loadSummaryGraphicsCb2(rt)) break;
      rt.gMain.state++; break;
    case 7:
      _resetWindows();
      rt.gMain.state++; break;
    case 8:
      _drawPagination();
      rt.gMain.state++; break;
    case 9:
      // CopyMonToSummaryStruct + ExtractMonDataToSummaryStruct.
      if (sMon.currentMon) _extractMonData(sMon.currentMon);
      rt.gMain.state++; break;
    case 10: rt.gMain.state++; break;
    case 11:
      _printMonInfo();
      rt.gMain.state++; break;
    case 12:
      _printPageNamesAndStats();
      rt.gMain.state++; break;
    case 13:
      _printPageSpecificText(sMon.currPageIndex);
      rt.gMain.state++; break;
    case 14:
      // 1:1 SetDefaultTilemaps (:1474): hides battle/contest EFFECT +
      // STATUS (healthy mon) + pokérus symbol + BG3 hofs 0 (non-egg).
      _setDefaultTilemaps();
      rt.gMain.state++; break;
    case 15:
      _putPageWindowTilemaps(sMon.currPageIndex);
      rt.gMain.state++; break;
    case 16:
      _createMoveTypeIcons();   // 1:1 decomp case 16 :1250 — PERSISTENT type sprites
      rt.gMain.state++; break;
    case 17:
      _createMonSprite();
      rt.gMain.state++; break;
    case 18:
      _createMonMarkingsSprite();       // 1:1 CreateMonMarkingsSprite (:4048)
      rt.gMain.state++; break;
    case 19:
      _createCaughtBallSprite();        // 1:1 CreateCaughtBallSprite (:4069)
      rt.gMain.state++; break;
    case 20:
      _createSetStatusSprite();         // 1:1 CreateSetStatusSprite (:4079)
      rt.gMain.state++; break;
    case 21:
      _setTypeIcons();
      rt.gMain.state++; break;
    case 22:
      // 1:1 decomp :1279-1282: SELECT_MOVE → Task_SetHandleReplaceMoveInput
      // (new-move type icon + cursor sprites + Task_HandleReplaceMoveInput);
      // otherwise the normal page input handler.
      _inputTaskId = sMon.mode === SUMMARY_MODE_SELECT_MOVE
        ? rt.CreateTask(Task_SetHandleReplaceMoveInput, 0)
        : rt.CreateTask(Task_Summary_HandleInput, 0);
      rt.gMain.state++; break;
    case 23:
      BlendPalettes(0xFFFFFFFF, 16, 0);
      rt.gMain.state++; break;
    case 24:
      // 1:1 BeginNormalPaletteFade(PALETTES_ALL,0,16,0,RGB_BLACK) (fade-in).
      FadeScreen(FADE_FROM_BLACK, 0);
      rt.gPaletteFade.bufferTransferDisabled = false;
      PlaySE(6);
      rt.gMain.state++; break;
    default:
      rt.SetVBlankCallback(VBlankCB_SummaryRun);
      rt.SetMainCallback2(MainCB2_SummaryRun);
      _isOpen = true;
      _phase = 'open';
      // 1:1 decomp: the cry+anim are NOT started by the init state machine —
      // it is SpriteCB_Pokemon (callback of the mon-pic sprite, set by
      // _createMonSprite) that triggers them once, as soon as the fade-in ends
      // (!gPaletteFade.active && data[2]!=1). No manual call here any more.
      return;
  }
}

/* ============================================================================
 * Public API
 * ========================================================================== */

export function IsSummaryScreenOpen(): boolean {
  return _isOpen;
}

/** 1:1 decomp `gLastViewedMonIndex` — index of the last mon viewed (party cursor
 *  on return, 1:1 CB2_ReturnToPartyMenuFromSummaryScreen). */
export function GetSummaryLastMonIndex(): number {
  return _lastViewedMonIndex;
}

/** 1:1 decomp `ShowPokemonSummaryScreen` (party_menu.c via CursorCb_Summary).
 *  callback = back to party menu (sMonSummaryScreen->callback). */
export function OpenSummaryScreen(mon: Pokemon, callback?: () => void,
    opts?: { monList?: Pokemon[]; startIndex?: number; maxIndex?: number; mode?: number }): void {
  if (_isOpen) return;
  // 1:1 decomp ShowPokemonSummaryScreen(PSS_MODE_NORMAL, gPlayerParty, slotId, …).
  _monList = opts?.monList ?? gPlayerParty;
  const idx = opts?.startIndex ?? _monList.indexOf(mon);
  sMon.curMonIndex = idx >= 0 ? idx : 0;
  sMon.maxMonIndex = opts?.maxIndex ?? Math.max(0, CalculatePlayerPartyCount() - 1);
  sMon.currentMon = mon;
  sMon.currPageIndex = PSS_PAGE_INFO;
  sMon.minPageIndex = PSS_PAGE_INFO;
  sMon.maxPageIndex = PSS_PAGE_CONTEST_MOVES;
  sMon.bgDisplayOrder = 0;
  sMon.mode = opts?.mode ?? SUMMARY_MODE_NORMAL;
  // 1:1 decomp: party→SUMMARY flow = NORMAL mode → no new move,
  // reorder allowed (lockMovesFlag FALSE), cursors reset.
  sMon.newMove = 0;
  sMon.lockMovesFlag = false;
  sMon.firstMoveIndex = 0;
  sMon.secondMoveIndex = 0;
  sMon.callback = callback ?? null;
  void _loadAssets().then(() => {
    const rt = getRuntime();
    if (!rt) return;
    rt.gMain.state = 0;
    if (!sMon.callback && rt.gMain.savedCallback) {
      // fallback: if there is no explicit callback, keep the current savedCallback.
    }
    rt.SetMainCallback2(CB2_InitSummaryScreen);
  }).catch((e) => { console.error('[summary] preload failed', e); });
}

export function CloseSummaryScreen(): void {
  _beginCloseSummaryScreen();
}

// Debug-only (P3-M): deterministic check of the pure-ids extraction. Extracts a
// gPlayerParty slot → returns sMon.summary (species/moves/item = ids).
(globalThis as Record<string, unknown>).__summaryDebugExtract = (slot: number): SummaryData => {
  _extractMonData(gPlayerParty[slot]);
  return sMon.summary;
};

/** Debug-only: snapshot of the scroll/BG state to diagnose desync. */
export function __summaryDebugState(): Record<string, unknown> {
  const rt = getRuntime();
  const bgCfg = (n: number) => {
    const c = rt?.gba.bg(n as 0 | 1 | 2 | 3).config;
    return c ? { hofs: c.hofs, prio: c.priority, mapBase: c.mapBaseIndex, vis: c.visible } : null;
  };
  return {
    currPageIndex: sMon.currPageIndex, bgDisplayOrder: sMon.bgDisplayOrder,
    mode: sMon.mode, newMove: sMon.newMove, firstMoveIndex: sMon.firstMoveIndex, lockMonFlag: sMon.lockMonFlag,
    bgBufRef: [..._bgBufRef], bgX: [..._bgX], scrollData: { ..._scrollData },
    scrollTaskId: _scrollTaskId, inputTaskId: _inputTaskId, phase: _phase,
    windowIds: [...sMon.windowIds],
    bg1: bgCfg(1), bg2: bgCfg(2), bg3: bgCfg(3),
  };
}

// Expose to globalThis for debug.
{
  const _g: Record<string, unknown> = {
    CB2_InitSummaryScreen, OpenSummaryScreen, CloseSummaryScreen, IsSummaryScreenOpen,
    GetSummaryLastMonIndex, __summaryDebugState,
    ShowSelectMovePokemonSummaryScreen, GetMoveSlotToReplace,
  };
  for (const [k, v] of Object.entries(_g)) {
    if (typeof (globalThis as Record<string, unknown>)[k] === 'undefined') {
      (globalThis as Record<string, unknown>)[k] = v;
    }
  }
}
