// src/intro.ts — 1:1 mirror of `src/intro.c` (pokeemerald): Game Freak intro +
// legendary anims (Groudon/Kyogre/Rayquaza) + player bike scene (Flygon/Manectric/
// Torchic) + bubbles/sparkles/water-drops + CB2_InitCopyrightScreen* / scene tasks.
//
// Dissolved from the former `decomp-data/src/intro-callbacks-auto.ts` (@ts-nocheck,
// auto-transpiled) → relocated to its home file 1:1 + TYPED (relocate+retype, self-contained).
// Bare GBA constants (ex-globalThis) imported (io_reg/decomp-runtime/palette block).
/* eslint-disable */

import type { DecompRuntime, DecompSprite, DecompTask } from '../harness/runtime/decomp-runtime';
import {
  Sin, Cos, Q_8_8_TO_INT, SetOamMatrix, CalcCenterToCornerVec,
  ST_OAM_AFFINE_OFF, ST_OAM_AFFINE_NORMAL, ST_OAM_AFFINE_DOUBLE, ST_OAM_AFFINE_ERASE,
  ST_OAM_OBJ_NORMAL, ST_OAM_OBJ_BLEND, ST_OAM_OBJ_WINDOW,
  ST_OAM_4BPP, ST_OAM_8BPP,
  RGB, RGB_BLACK, RGB_WHITE, RGB_WHITEALPHA,
  PLTT_SIZEOF, PLTT_SIZE_4BPP, PLTT_SIZE_8BPP,
  OBJ_PLTT_ID_FADED, BG_PLTT_ID_FADED,
  BLDALPHA_BLEND, WIN_RANGE, GET_TRUE_SPRITE_INDEX, ANIM_SPRITES_START,
  gSineTable, PaletteBuffer, FreeAllSpritePalettes,
} from '../harness/runtime/decomp-helpers';
import { ResetSpriteData, DestroySprite, _CreateSpriteAtTemplate, ANIMCMD_FRAME, ANIMCMD_END, ANIMCMD_JUMP, type SpriteTemplate } from './sprite';
import { registerAffineAnim, registerAffineAnimTable } from './engine/decomp-impls/sprite-affine-extras';
// ─── intro.c #define constants 1:1 (ex-`decomp-data/intro-data`, auto-extracted
//     dissolved: home file 1:1 = the #defines of intro.c). ──
// Timeline (frames) of the intro movie — intro.c:147-172.
const TIMER_BIG_DROP_START = 76;
const TIMER_LOGO_APPEAR = 128;
const TIMER_LOGO_LETTERS_COLOR = 144;
const TIMER_BIG_DROP_FALLS = 251;
const TIMER_LOGO_BLEND_OUT = 256;
const TIMER_LOGO_DISAPPEAR = 272;
const TIMER_SMALL_DROP_1 = 368;
const TIMER_SMALL_DROP_2 = 384;
const TIMER_SPARKLES = 560;
const TIMER_FLYGON_SILHOUETTE_APPEAR = 832;
const TIMER_END_PAN_UP = 904;
const TIMER_END_SCENE_1 = 1007;
const TIMER_START_SCENE_2 = 1026;
const TIMER_MANECTRIC_ENTER = 1088;
const TIMER_PLAYER_DRIFT_BACK = 1109;
const TIMER_MANECTRIC_RUN_CIRCULAR = 1168;
const TIMER_PLAYER_MOVE_FORWARD = 1214;
const TIMER_TORCHIC_ENTER = 1224;
const TIMER_FLYGON_ENTER = 1394;
const TIMER_PLAYER_MOVE_BACKWARD = 1398;
const TIMER_PLAYER_HOLD_POSITION = 1576;
const TIMER_PLAYER_EXIT = 1727;
const TIMER_TORCHIC_SPEED_UP = 1735;
const TIMER_TORCHIC_EXIT = 1856;
const TIMER_END_SCENE_2 = 1946;
const TIMER_START_SCENE_3 = 2068;
// Local timers, scene 3 — intro.c:174-175.
const TIMER_POKEBALL_FADE = 28;
const TIMER_START_LEGENDARIES = 43;
// Counters — intro.c:503/823/1829/3172.
const NUM_BUBBLES_IN_SET = 6;          // intro.c:503
const NUM_GF_LETTERS = 9;              // intro.c:823 ("Game Freak")
const NARROW_HEIGHT = 32;              // intro.c:1829
const COLOR_CHANGES = 9;               // intro.c:3172 (steps of the letter colour change)
// ─── intro.c static const data tables (1:1 verbatim — ex-`_data-tables-flat`
//     dissolved: it was a lossy extraction that truncated the rows [][3] into
//     2-tuples → Groudon/Kyogre anim regression). Values 1:1 decomp intro.c. ──
// Letter enums (intro.c:782-798).
const GAMEFREAK_G = 0, GAMEFREAK_A = 1, GAMEFREAK_M = 2, GAMEFREAK_E = 3, GAMEFREAK_F = 4, GAMEFREAK_R = 5, GAMEFREAK_K = 6;
const PRESENTS_P = 0, PRESENTS_R = 1, PRESENTS_E = 2, PRESENTS_S = 3, PRESENTS_N = 4, PRESENTS_T = 5;
/** 1:1 decomp intro.c:824 `sGameFreakLetterData[NUM_GF_LETTERS][2]` (letter, x offset). */
const sGameFreakLetterData: ReadonlyArray<readonly [number, number]> = [
  [GAMEFREAK_G, -72], [GAMEFREAK_A, -56], [GAMEFREAK_M, -40], [GAMEFREAK_E, -24],
  [GAMEFREAK_F, 8], [GAMEFREAK_R, 24], [GAMEFREAK_E, 40], [GAMEFREAK_A, 56], [GAMEFREAK_K, 72],
];
/** 1:1 decomp intro.c:923 `sGameFreakLetterStartDelays[NUM_GF_LETTERS]`. */
const sGameFreakLetterStartDelays: readonly number[] = [0, 23, 23, 49, 62, 36, 36, 10, 10];
/** 1:1 decomp intro.c:880 `sGameFreakLettersMoveSpeed[NUM_GF_LETTERS]`. */
const sGameFreakLettersMoveSpeed: readonly number[] = [256, 192, 128, 64, 0, 64, 128, 192, 256];
/** 1:1 decomp intro.c:837 `sPresentsLetterData[][2]`. */
const sPresentsLetterData: ReadonlyArray<readonly [number, number]> = [
  [PRESENTS_P, -28], [PRESENTS_R, -20], [PRESENTS_E, -12], [PRESENTS_S, -4],
  [PRESENTS_E, 4], [PRESENTS_N, 12], [PRESENTS_T, 20], [PRESENTS_S, 28],
];
/** 1:1 decomp intro.c:259 `sSparkleCoords[][2]` (11 + terminator {0,0} = 12 ARRAY_COUNT). */
const sSparkleCoords: ReadonlyArray<readonly [number, number]> = [
  [124, 40], [102, 30], [77, 30], [54, 15], [148, 9], [63, 28],
  [93, 40], [148, 32], [173, 41], [94, 20], [208, 38], [0, 0],
];
/** 1:1 decomp intro.c:484 `s16 sGroudonRockData[][3]` (x, animNum, speed) — rows of 3! */
const sGroudonRockData: ReadonlyArray<readonly [number, number, number]> = [
  [104, 0, 0x0C0], [142, 3, 0x280], [83, 1, 0x180],
  [155, 0, 0x080], [56, 2, 0x200], [174, 1, 0x100],
];
/** 1:1 decomp intro.c:506 `s16 sKyogreBubbleData[NUM_BUBBLES_IN_SET * 2][3]` — rows of 3! */
const sKyogreBubbleData: ReadonlyArray<readonly [number, number, number]> = [
  // Set 1, Kyogre's body
  [66, 64, 1], [96, 96, 8], [128, 64, 1], [144, 48, 8], [160, 72, 1], [176, 96, 8],
  // Set 2, Kyogre's fins
  [96, 96, 4], [112, 104, 8], [128, 96, 4], [88, 32, 4], [104, 24, 8], [120, 32, 4],
];
// ─── intro.c sprite sheets / palettes 1:1 (ex-`sprite-system-flat`, auto aggregate
//     dissolved: these home-file 1:1 are intro.c). Format = the established repr. of the loaders
//     (data = gfx name, size hex, tag string), cf. hand-written in decomp-globals. ──
/** 1:1 decomp intro.c:210 `sSpriteSheet_Sparkle`. */
const sSpriteSheet_Sparkle: { data: string, size: number, tag: string | number } = {
  data: 'gIntroSparkle_Gfx', size: 0x400, tag: 'TAG_SPARKLE',
};
/** 1:1 decomp intro.c:215 `sSpritePalette_Sparkle` (Lightning palette reused). */
const sSpritePalette_Sparkle: ReadonlyArray<{ data: string, tag: string | number }> = [
  { data: 'gIntroLightning_Pal', tag: 'TAG_SPARKLE' },
];
/** 1:1 decomp intro.c:970 `sSpriteSheet_WaterDropsAndLogo`. */
const sSpriteSheet_WaterDropsAndLogo: { data: string, size: number, tag: string | number } = {
  data: 'sIntroDropsLogo_Gfx', size: 0x1400, tag: 'GFXTAG_DROPS_LOGO',
};
/** 1:1 decomp intro.c:975 `sSpriteSheet_FlygonSilhouette`. */
const sSpriteSheet_FlygonSilhouette: { data: string, size: number, tag: string | number } = {
  data: 'gIntroFlygonSilhouette_Gfx', size: 0x400, tag: 'TAG_FLYGON_SILHOUETTE',
};
/** 1:1 decomp intro.c:980 `sSpritePalettes_Intro1`. */
const sSpritePalettes_Intro1: ReadonlyArray<{ data: string, tag: string | number }> = [
  { data: 'sIntroDrops_Pal', tag: 'PALTAG_DROPS' },
  { data: 'sIntroLogo_Pal', tag: 'PALTAG_LOGO' },
  { data: 'sIntroFlygonSilhouette_Pal', tag: 'TAG_FLYGON_SILHOUETTE' },
];
import { gAncientPowerRockSpriteTemplate, CreateBicycleBgAnimationTask, CreateIntroBrendanSprite, CreateIntroFlygonSprite, CreateIntroMaySprite, CycleSceneryPalette, DmaClear16, INTRO3_RAW_PTR, LZ77UnCompVram, LZDecompressVram, LoadCompressedSpritePaletteUsingHeap, LoadCompressedSpriteSheet, LoadCompressedSpriteSheetUsingHeap, LoadIntroPart2Graphics, LoadPalette, LoadSpritePalette, LoadSpritePalettes, MALE, MUS_INTRO, MUS_INTRO_BATTLE, PanFadeAndZoomScreen, PlayCryInternal, PlaySE, SE_INTRO_BLAST, ScanlineEffect_InitWave, SetIntroPart2BgCnt, VRAM, getRuntime as _getRuntime, gBattleAnimPaletteTable, gBattleAnimPicTable, gIntro3Bg_Pal, gIntroCloudsSun_Tilemap, gIntroCloudsLeft_Tilemap, gIntroCloudsRight_Tilemap, gIntroClouds_Gfx, gIntroGameFreakTextFade_Pal, gIntroGroudonBg_Tilemap, gIntroGroudon_Gfx, gIntroGroudon_Tilemap, gIntroKyogreBg_Tilemap, gIntroKyogre_Gfx, gIntroKyogre_Tilemap, gIntroLegendBg_Gfx, gIntroRayquaza_Tilemap, gIntroRayquazaClouds_Tilemap, gIntroRayquaza_Gfx, gIntroRayquazaClouds_Gfx, gPlttBufferUnfaded, gSaveBlock2Ptr, gScanlineEffect, gTitleScreenAlphaBlend, BlendPalette, UpdatePaletteFade, m4aSongNumStart, sAnims_PlayerBicycle, sIntro1Bg0_Tilemap, sIntro1Bg1_Tilemap, sIntro1Bg2_Tilemap, sIntro1Bg3_Tilemap, sIntro1Bg_Gfx, sIntro1Bg_Pal, sIntroPokeball_Gfx, sIntroPokeball_Pal, sIntroPokeball_Tilemap, sSpritePalette_Bubbles, sSpritePalette_Lightning, sSpritePalette_RayquazaOrb, sSpritePalettes_RunningPokemon, sSpriteSheet_Bubbles, sSpriteSheet_Lightning, sSpriteSheet_RayquazaOrb, sSpriteSheet_RunningPokemon } from '../harness/runtime/decomp-globals';
import { gSpriteSheet_IntroBrendan, gSpriteSheet_IntroMay, gSpriteSheet_IntroBicycle, gSpriteSheet_IntroFlygon, gSpritePalettes_IntroPlayerFlygon } from './intro_credits_graphics';
// CB2_InitTitleScreen lives in src/title_screen.ts (ex-title_screen-callbacks-auto, dissolved).
import { CB2_InitTitleScreen } from './title_screen';
// GBA constants (ex-bare globalThis under @ts-nocheck) — home files io_reg / decomp-runtime / palette / defines.
import {
  BGCNT_16COLOR, BGCNT_256COLOR, BGCNT_AFF256x256, BGCNT_AFF512x512,
  BGCNT_TXT256x256, BGCNT_TXT256x512, BGCNT_TXT512x256,
  DISPCNT_BG0_ON, DISPCNT_BG1_ON, DISPCNT_BG2_ON, DISPCNT_BG_ALL_ON,
  DISPCNT_MODE_0, DISPCNT_MODE_1, DISPCNT_OBJ_1D_MAP, DISPCNT_OBJ_ON, DISPCNT_WIN0_ON,
  REG_OFFSET_BG0CNT, REG_OFFSET_BG0HOFS, REG_OFFSET_BG0VOFS,
  REG_OFFSET_BG1CNT, REG_OFFSET_BG1HOFS, REG_OFFSET_BG1VOFS,
  REG_OFFSET_BG2CNT, REG_OFFSET_BG2HOFS, REG_OFFSET_BG2VOFS,
  REG_OFFSET_BG3CNT, REG_OFFSET_BG3VOFS,
  REG_OFFSET_BLDALPHA, REG_OFFSET_BLDCNT, REG_OFFSET_BLDY, REG_OFFSET_DISPCNT,
  REG_OFFSET_WIN0H, REG_OFFSET_WIN0V, REG_OFFSET_WININ, REG_OFFSET_WINOUT,
} from '../include/gba/io_reg';
import {
  BGCNT_CHARBASE, BGCNT_PRIORITY, BGCNT_SCREENBASE, BG_CHAR_ADDR, BG_SCREEN_ADDR,
  BLDCNT_EFFECT_BLEND, BLDCNT_TGT1_BG0, BLDCNT_TGT1_BG1, BLDCNT_TGT1_BG2,
  BLDCNT_TGT2_BD, BLDCNT_TGT2_BG0, BLDCNT_TGT2_BG1, BLDCNT_TGT2_BG2, BLDCNT_TGT2_BG3,
  BLDCNT_TGT2_OBJ, DISPLAY_HEIGHT, DISPLAY_WIDTH,
} from '../harness/runtime/decomp-runtime';
import { BG_PLTT_ID } from './palette';
import { BG_SCREEN_SIZE } from '../include/gba/defines';
import { LoadGameSave, Save_ResetSaveCounters } from './save';
import { SetPokemonCryStereo } from './sound';
import { Random } from './random';
// Cold-boot init NOT ported: the 2 CB2 copyright ones of intro.ts (AfterBootup/AfterTitleScreen)
// are SUPERSEDED by the hand-written version in harness/boot/copyright-boot.ts (the live boot
// chain imports CB2_InitCopyrightScreen* FROM THERE, not from here). These cold init fns
// (heap / save-blocks) only live in these dead CB2s → ambient stubs (body kept
// 1:1 intro.c but never executed; also avoids the intro↔copyright-boot cycle).
declare function InitHeap(heap: unknown, size: number): void;
declare function SetSaveBlocksPointers(offset: number): void;
declare function GetSaveBlocksPointersBaseOffset(): number;
declare function Sav2_ClearSetDefault(): void;
declare function ResetMenuAndMonGlobals(): void;
declare function SetUpCopyrightScreen(): number;
declare const gHeap: unknown;

// EWRAM_DATA vars local to the module scope (1:1 decomp .c + ES module shadow
// const binding to allow re-assignment). Auto-injected by post-transpile-patches.mjs.
let sIntroCharacterGender = 0;
let sFlygonYOffset = 0;
let gIntroCredits_MovingSceneryVBase = 0;
let gIntroCredits_MovingSceneryVOffset = 0;
let gIntroCredits_MovingSceneryState = 0;
// Constants resolved from decomp #defines / enums / TS data modules :
const ANIM_TAG_ROCKS = 10058;
const BGCNT_WRAP = 8192;
const BLDCNT_EFFECT_LIGHTEN = 128;
const CRY_MODE_NORMAL = 0;
const CRY_PRIORITY_NORMAL = 10;
// MANUAL FIX session 71: remove local stub — real PlayCryInternal already
// imported from decomp-globals (line ~58). The transpiler emits a stub for
// unresolved identifiers; here it shadowed the real function.
// (PlayCryInternal is in the imports block above.)
const DROP_ANIM_LOWER_HALF = 1;
const DROP_ANIM_REFLECTION = 2;
const DROP_ANIM_RIPPLE = 3;
const GENDER_COUNT = 2;
const HEAP_SIZE = 114688;
const INTROCRED_SCENERY_FROZEN = 2;
const MAX_SPRITES = 64;
const SAVE_NORMAL = 0;
const SAVE_STATUS_CORRUPT = 2;
const SAVE_STATUS_EMPTY = 0;
const SCANLINE_EFFECT_REG_BG1HOFS = 4;
const SCANLINE_EFFECT_REG_BG1VOFS = 6;
// SE_INTRO_BLAST imported from decomp-globals (= 103, songs.h)
const SPECIES_GROUDON = 405;
const SPECIES_KYOGRE = 404;
const TORCHIC_ANIM_RUN = 1;
const TORCHIC_ANIM_TRIP = 2;
const TORCHIC_ANIM_WALK = 0;
const VOLBEAT_ENTER = 1;
const VOLBEAT_EXIT = 7;
const VOLBEAT_FIGURE_8 = 6;
const VOLBEAT_INIT_FIGURE_8 = 5;
const VOLBEAT_WAIT_ENTER = 0;
const VOLBEAT_WAIT_STATE = 8;
const VOLBEAT_ZIP_BACKWARD = 2;
const VOLBEAT_ZIP_DOWN = 3;
const VOLBEAT_ZIP_FORWARD = 4;
const WININ_WIN0_ALL = 63;

export type SpriteCallback = (sprite: DecompSprite, rt: DecompRuntime) => void;
export type TaskCallback = (task: DecompTask, rt: DecompRuntime) => void;
export type CB2Callback = (rt: DecompRuntime) => void;

const _emptySprite: any = { data: new Array(16).fill(0), invisible: false, x: 0, y: 0, x2: 0, y2: 0, oamIndex: 0, spriteId: -1 };
const _emptyTask: any = { data: new Array(16).fill(0), func: null, taskId: -1 };
function _gs(rt: DecompRuntime, id: number): DecompSprite { return (rt.gSprites[id] as DecompSprite) ?? _emptySprite; }
function _gt(rt: DecompRuntime, id: number): DecompTask { return (rt.gTasks[id] as DecompTask) ?? _emptyTask; }
function _palView(buf: PaletteBuffer, base: number): ArrayLike<number> {
  return new Proxy({ length: 512 }, { get(t, k) { if (k === 'length') return 512; const i = Number(k); return Number.isFinite(i) ? buf.get(base + i) : undefined; } }) as ArrayLike<number>;
}

/** Source: intro.c → SpriteCB_Sparkle */
export const SpriteCB_Sparkle: SpriteCallback = (sprite, rt) => {
  if (++sprite.data[7] == 12)
          DestroySprite(sprite.spriteId);
};

/** Source: intro.c → SpriteCB_Volbeat */
export const SpriteCB_Volbeat: SpriteCallback = (sprite, rt) => {
  sprite.data[3] += 4;
      switch (sprite.data[0])
      {
      case VOLBEAT_WAIT_ENTER:
          if (++sprite.data[1] < 180)
              break;
          sprite.data[0]++;
           
      // falls through
      case VOLBEAT_ENTER:
          sprite.x -= 4;
          if (sprite.x == 60)
          {
              sprite.data[0] = VOLBEAT_WAIT_STATE;
              sprite.data[1] = 20;
              sprite.data[2] = VOLBEAT_ZIP_BACKWARD;
          }
          break;
      case VOLBEAT_ZIP_BACKWARD:
          sprite.x += 8;
          sprite.y -= 2;
          if (sprite.x == 124)
          {
              sprite.data[0] = VOLBEAT_WAIT_STATE;
              sprite.data[1] = 20;
              sprite.data[2] = VOLBEAT_ZIP_DOWN;
          }
          break;
      case VOLBEAT_ZIP_DOWN:
          sprite.y += 4;
          if (sprite.y == 80)
          {
              sprite.data[0] = VOLBEAT_WAIT_STATE;
              sprite.data[1] = 10;
              sprite.data[2] = VOLBEAT_ZIP_FORWARD;
          }
          break;
      case VOLBEAT_ZIP_FORWARD:
          sprite.x -= 8;
          sprite.y -= 2;
          if (sprite.x == 60)
          {
              sprite.data[0] = VOLBEAT_WAIT_STATE;
              sprite.data[1] = 10;
              sprite.data[2] = VOLBEAT_INIT_FIGURE_8;
          }
          break;
      case VOLBEAT_INIT_FIGURE_8:
          sprite.x += 60;
          sprite.data[4] = 0xC0;
          sprite.data[5] = 0x80;
          sprite.data[6] = 3;
          sprite.data[0]++;
           
      // falls through
      case VOLBEAT_FIGURE_8:
          sprite.x2 = Sin(sprite.data[4], 0x3C);
          sprite.y2 = Sin(sprite.data[5], 0x14);
          sprite.data[4] += 2;
          sprite.data[5] += 4;
          if ((sprite.data[4] & 0xFF) == 64)
          {
              sprite.hFlip = false;
              if (--sprite.data[6] == 0)
              {
                  sprite.x += sprite.x2;
                  sprite.x2 = 0;
                  sprite.data[0]++;
              }
          }
          break;
      case VOLBEAT_EXIT:
          sprite.x -= 2;
          sprite.y2 = Sin(sprite.data[5], 0x14);
          sprite.data[5] += 4;
          if (sprite.x < -16)
              DestroySprite(sprite.spriteId);
          break;
      case VOLBEAT_WAIT_STATE:
           
          sprite.y2 = Cos(sprite.data[3], 2);
          if (!--sprite.data[1])
              sprite.data[0] = sprite.data[2];
          break;
      }
};

/** Source: intro.c → SpriteCB_Torchic */
export const SpriteCB_Torchic: SpriteCallback = (sprite, rt) => {
  switch (sprite.data[0])
      {
      case 0:
          if (rt.gIntroFrameCounter == TIMER_TORCHIC_ENTER)
          {
              rt.StartSpriteAnim(sprite.spriteId, TORCHIC_ANIM_RUN);
              sprite.data[0]++;
          }
          break;
      case 1:
          if (rt.gIntroFrameCounter == TIMER_PLAYER_HOLD_POSITION)
          {
              rt.StartSpriteAnim(sprite.spriteId, TORCHIC_ANIM_WALK);
              sprite.data[0]++;
          }
          else
          {
              sprite.data[1] += 64;
              if (sprite.data[1] & 0xFF00)
              {
                  sprite.x--;
                  sprite.data[1] &= 0xFF;
              }
          }
          break;
      case 2:
          if (rt.gIntroFrameCounter != TIMER_TORCHIC_SPEED_UP)
          {
              sprite.data[1] += 32;
              if (sprite.data[1] & 0xFF00)
              {
                  sprite.x++;
                  sprite.data[1] &= 0xFF;
              }
          }
          else
          {
              rt.StartSpriteAnim(sprite.spriteId, TORCHIC_ANIM_RUN);
              sprite.data[0]++;
              sprite.data[2] = 80;
          }
          break;
      case 3:
          if (--sprite.data[2])
          {
              sprite.data[1] += 64;
              if (sprite.data[1] & 0xFF00)
              {
                  sprite.x--;
                  sprite.data[1] &= 0xFF;
              }
          }
          else
          {
              rt.StartSpriteAnim(sprite.spriteId, TORCHIC_ANIM_TRIP);
              sprite.data[0]++;
          }
          break;
      case 4:
          if (sprite.animEnded)
              sprite.x += 4;

          if (sprite.x > 336)
          {
              rt.StartSpriteAnim(sprite.spriteId, TORCHIC_ANIM_RUN);
              sprite.data[0]++;
          }
          break;
      case 5:
          if (rt.gIntroFrameCounter >= TIMER_TORCHIC_EXIT)
              sprite.x -= 2;
          break;
      }
};

/** Source: intro.c → SpriteCB_Manectric */
export const SpriteCB_Manectric: SpriteCallback = (sprite, rt) => {
  switch (sprite.data[0])
      {
      case 0:
          if (rt.gIntroFrameCounter == TIMER_MANECTRIC_ENTER)
              sprite.data[0]++;
          break;
      case 1:
          sprite.x -= 2;
          if (rt.gIntroFrameCounter != TIMER_MANECTRIC_RUN_CIRCULAR)
              break;

           
          sprite.y -= 12;
          sprite.data[1] = 0x80;
          sprite.data[2] = 0;
          sprite.data[0]++;
           
      // falls through
      case 2:
          if (sprite.x + sprite.x2 <= -32)
          {
               
              DestroySprite(sprite.spriteId);
          }
          else
          {
               
              if ((sprite.data[1] & 0xFF) < 64)
              {
                  sprite.x2 = Sin(sprite.data[1] & 0xFF, 16);  // 1:1 decomp intro.c:1698 Sin((u8)sSinIdx,16) — (u8) cast dropped
              }
              else
              {
                  if ((sprite.data[1] & 0xFF) == 64)
                      sprite.x -= 48;
                  sprite.x2 = Sin(sprite.data[1] & 0xFF, 64);  // 1:1 decomp intro.c:1704
              }
              sprite.data[1]++;
              sprite.y2 = Cos(sprite.data[2] & 0xFF, 12);  // 1:1 decomp intro.c:1707 Cos((u8)sCosIdx,12)
              sprite.data[2]++;
          }
          break;
      }
};

/** Source: intro.c → SpriteCB_GroudonRocks */
export const SpriteCB_GroudonRocks: SpriteCallback = (sprite, rt) => {
  sprite.data[7]++;
      if (sprite.data[7] % 2 == 0)
          sprite.y2 ^= 3;

      switch(sprite.data[0])
      {
      case 0:
           
          sprite.data[2] += sGroudonRockData[sprite.data[1]][2];
          sprite.y -= (sprite.data[2] & 0xFF00) >> 8;
          sprite.data[2] &= 0xFF;

           
          if (_gt(rt, sprite.data[5]).data[0] > 7)
              sprite.data[0]++;
          break;
      case 1:
           
          if (sprite.x < DISPLAY_WIDTH / 2)
              sprite.x -= 2;
          else
              sprite.x += 2;

          if (sprite.y < DISPLAY_HEIGHT / 2)
              sprite.y -= 2;
          else
              sprite.y += 2;
          break;
      }
};

/** Source: intro.c → SpriteCB_KyogreBubbles
 *  MANUAL FIX: transpiler scope tracking bug — sDelay should be data[6] (not data[2]).
 *  Decomp aliases at intro.c:2224-2228:
 *    sSinIdx=data[1], sBaseY=data[2], sTaskId=data[5], sDelay=data[6], sUnk=data[7].
 *  Without this fix, sDelay collides with sBaseY → bubbles bounce in place
 *  instead of floating up & getting destroyed during scene zoom. */
export const SpriteCB_KyogreBubbles: SpriteCallback = (sprite, rt) => {
  switch(sprite.data[0])
      {
      case 0:
          if (sprite.data[6] == 0)
          {

              sprite.data[1] = (sprite.data[1] + 11) & 0xFF;
              sprite.x2 = Sin(sprite.data[1], 4);
              sprite.data[2] += 48;
              sprite.y2 = -(sprite.data[2] >> 8);
              if (sprite.animEnded)
                  DestroySprite(sprite.spriteId);
          }
          else if (--sprite.data[6] == 0)
          {

              rt.StartSpriteAnim(sprite.spriteId, 0);
              sprite.invisible = false;
          }



          if (_gt(rt, sprite.data[5]).data[0] > 11)
              sprite.data[0]++;
          break;
      case 1:
           
          if (sprite.x < DISPLAY_WIDTH / 2)
              sprite.x -= 3;
          else
              sprite.x += 3;

          if (sprite.y < DISPLAY_HEIGHT / 2)
              sprite.y -= 3;
          else
              sprite.y += 3;

          if (((sprite.y - 20) & 0xFFFF) > DISPLAY_HEIGHT - 20)  // 1:1 decomp intro.c:2317: (u16)(y-20). Cast dropped → the bubbles that rise (y<20→negative) were NEVER destroyed → they persisted on the lightning scene.
              DestroySprite(sprite.spriteId);
          break;
      }
};

/** Source: intro.c → SpriteCB_Lightning */
export const SpriteCB_Lightning: SpriteCallback = (sprite, rt) => {
  if (sprite.animEnded)
          sprite.invisible = true;

      switch(sprite.data[0])
      {
      case 0:
          sprite.data[1] = 0x1C2;
          sprite.data[0]++;
      // falls through
      case 1:
          rt.CpuCopy16(INTRO3_RAW_PTR(sprite.data[1]), 0, ((5) * 16) + 13, Math.floor((PLTT_SIZEOF(1) / 2)));
          sprite.data[1] += 2;
          if (sprite.data[1] != 0x1CE)
              break;
          sprite.data[1] = 0x1CC;
          sprite.data[2] = 4;
          sprite.data[0]++;
      // falls through
      case 2:
          if (--sprite.data[2] == 0)
          {
              sprite.data[2] = 4;
              rt.CpuCopy16(INTRO3_RAW_PTR(sprite.data[1]), 0, ((5) * 16) + 13, Math.floor((PLTT_SIZEOF(1) / 2)));
              sprite.data[1] -= 2;
              if (sprite.data[1] == 0x1C0)
                  DestroySprite(sprite.spriteId);
          }
          break;
      }
};

/** Source: intro.c → SpriteCB_WaterDrop_Ripple */
export const SpriteCB_WaterDrop_Ripple: SpriteCallback = (sprite, rt) => {
  let palNum = 0;

      if (sprite.data[2] >= 192)
      {
          if (sprite.data[3] != 0)
          {
              sprite.data[3]--;
          }
          else
          {
              sprite.invisible = false;
              SetOamMatrix(rt.gba, sprite.data[1], sprite.data[2], 0, 0, sprite.data[2]);sprite.data[2] = Math.trunc((sprite.data[2] * 95) / 100);palNum = Math.trunc((sprite.data[2] - 192) / 128) + 9;
              if (palNum > 15)
                  palNum = 15;
              rt.gba.oam[sprite.oamIndex].paletteBank = palNum;
          }
      }
      else
      {
          DestroySprite(sprite.spriteId);
      }
};

/** Source: intro.c → SpriteCB_WaterDropHalf */
export const SpriteCB_WaterDropHalf: SpriteCallback = (sprite, rt) => {
  if (_gs(rt, sprite.data[7]).data[7] != 0)
      {
          sprite.invisible = true;
          sprite.x += sprite.x2;
          sprite.y += sprite.y2;
          rt.StartSpriteAnim(sprite.spriteId, DROP_ANIM_RIPPLE);
          sprite.data[2] = 1024;
          sprite.data[3] = 8 * (sprite.data[1] & 3);
          sprite.callback = SpriteCB_WaterDrop_Ripple;
          rt.gba.oam[sprite.oamIndex].shape = 1;
          rt.gba.oam[sprite.oamIndex].size = 3;
          (() => { const _ctcv = CalcCenterToCornerVec(1, 3, 2); sprite.centerToCornerVecX = _ctcv.centerToCornerVecX; sprite.centerToCornerVecY = _ctcv.centerToCornerVecY; })();
      }
      else
      {
          sprite.x2 = _gs(rt, sprite.data[7]).x2;
          sprite.y2 = _gs(rt, sprite.data[7]).y2;
          sprite.x = _gs(rt, sprite.data[7]).x;
          sprite.y = _gs(rt, sprite.data[7]).y;
      }
};

/** Source: intro.c → SpriteCB_WaterDrop */
export const SpriteCB_WaterDrop: SpriteCallback = (sprite, rt) => {
  if (sprite.data[0] != 0)
          sprite.callback = SpriteCB_WaterDrop_Slide;
};

/** Source: intro.c → SpriteCB_WaterDrop_Slide */
export const SpriteCB_WaterDrop_Slide: SpriteCallback = (sprite, rt) => {
  if (sprite.x <= 116)
      {
          sprite.y += sprite.y2;
          sprite.y2 = 0;
          sprite.x += 4;
          sprite.x2 = -4;
          sprite.data[4] = 128;
          sprite.callback = SpriteCB_WaterDrop_ReachLeafEnd;
      }
      else
      {
          let data2 = 0;
          let data3 = 0;
          let data4 = 0;
          let sin1 = 0;
          let sin2 = 0;
          let sin3 = 0;
          let sin4 = 0;
          let var1 = 0;
          let var2 = 0;
          let var3 = 0;
          let var4 = 0;
          let temp = 0;

          data4 = sprite.data[4];
          sin1 = gSineTable(data4);
          sin2 = gSineTable((data4 + 64));
          sprite.data[4] += 2;sprite.y2 = Math.trunc(sin1 / 32);
          sprite.x--;
          if (sprite.x & 1)
              sprite.y++;temp = Math.trunc(-sin2 / 16);
          data2 = sprite.data[2];
          data3 = sprite.data[3];
          sin3 = gSineTable((temp - 16));
          sin4 = gSineTable((temp + 48));var1 = Math.trunc(sin4 * data2 / 256);
  var2 = Math.trunc(-sin3 * data3 / 256);
  var3 = Math.trunc(sin3 * data2 / 256);
  var4 = Math.trunc(sin4 * data3 / 256);
          SetOamMatrix(rt.gba, sprite.data[1], data2, 0, 0, data3);
          SetOamMatrix(rt.gba, sprite.data[1] + 1, var1, var3, var2, var4);
          SetOamMatrix(rt.gba, sprite.data[1] + 2, var1, var3, var2 * 2, var4 * 2);
      }
};

/** Source: intro.c → SpriteCB_WaterDrop_ReachLeafEnd */
export const SpriteCB_WaterDrop_ReachLeafEnd: SpriteCallback = (sprite, rt) => {
  SetOamMatrix(rt.gba, sprite.data[1], sprite.data[6] + 64, 0, 0, sprite.data[6] + 64);
      SetOamMatrix(rt.gba, sprite.data[1] + 1, sprite.data[6] + 64, 0, 0, sprite.data[6] + 64);
      SetOamMatrix(rt.gba, sprite.data[1] + 2, sprite.data[6] + 64, 0, 0, sprite.data[6] + 64);
      if (sprite.data[4] != MAX_SPRITES)
      {
          let sinIdx = 0;
          sprite.data[4] -= 8;
          sinIdx = sprite.data[4];sprite.x2 = Math.trunc(gSineTable((sinIdx + 64)) / 64);
  sprite.y2 = Math.trunc(gSineTable(sinIdx) / 64);
      }
      else
      {
          sprite.data[4] = 0;
          sprite.callback = SpriteCB_WaterDrop_DangleFromLeaf;
      }
};

/** Source: intro.c → SpriteCB_WaterDrop_DangleFromLeaf */
export const SpriteCB_WaterDrop_DangleFromLeaf: SpriteCallback = (sprite, rt) => {
  if (sprite.data[0] != 2)
      {
          let r2 = 0;

          sprite.data[4] += 8;r2 = Math.trunc(gSineTable(sprite.data[4]) / 16) + 64;sprite.x2 = Math.trunc(gSineTable((r2 + 64)) / 64);
  sprite.y2 = Math.trunc(gSineTable(r2) / 64);
      }
      else
      {
          sprite.callback = SpriteCB_WaterDrop_Fall;
      }
};

/** Source: intro.c → SpriteCB_WaterDrop_Fall */
export const SpriteCB_WaterDrop_Fall: SpriteCallback = (sprite, rt) => {
  if (sprite.y < sprite.data[5])
      {
          sprite.y += 4;
      }
      else
      {
          sprite.data[7] = 1;
          sprite.invisible = true;
          sprite.x += sprite.x2;
          sprite.y += sprite.y2;
          rt.StartSpriteAnim(sprite.spriteId, DROP_ANIM_RIPPLE);
          sprite.data[2] = 1024;
          sprite.data[3] = 8 * (sprite.data[1] & 3);
          sprite.callback = SpriteCB_WaterDrop_Ripple;
          rt.gba.oam[sprite.oamIndex].shape = 1;
          rt.gba.oam[sprite.oamIndex].size = 3;
          (() => { const _ctcv = CalcCenterToCornerVec(1, 3, 2); sprite.centerToCornerVecX = _ctcv.centerToCornerVecX; sprite.centerToCornerVecY = _ctcv.centerToCornerVecY; })();
      }
};

/** Source: intro.c → SpriteCB_WaterDropShort */
export const SpriteCB_WaterDropShort: SpriteCallback = (sprite, rt) => {
  if (sprite.y < sprite.data[5])
      {
          sprite.y += 4;
      }
      else
      {
          sprite.data[7] = 1;
          sprite.invisible = true;
          sprite.x += sprite.x2;
          sprite.y += sprite.y2;
          rt.StartSpriteAnim(sprite.spriteId, DROP_ANIM_RIPPLE);
          sprite.data[2] = 1024;
          sprite.data[3] = 8 * (sprite.data[1] & 3);
          sprite.callback = SpriteCB_WaterDrop_Ripple;
          rt.gba.oam[sprite.oamIndex].shape = 1;
          rt.gba.oam[sprite.oamIndex].size = 3;
          (() => { const _ctcv = CalcCenterToCornerVec(1, 3, 2); sprite.centerToCornerVecX = _ctcv.centerToCornerVecX; sprite.centerToCornerVecY = _ctcv.centerToCornerVecY; })();
      }
};

/** Source: intro.c → SpriteCB_PlayerOnBicycle */
export const SpriteCB_PlayerOnBicycle: SpriteCallback = (sprite, rt) => {
  switch (sprite.data[0])
      {
      case 0:
           
          if (sprite.animNum !== 0) rt.StartSpriteAnim(sprite.spriteId, 0);  // 1:1 StartSpriteAnimIfDifferent (otherwise resets to frame 0 every frame = frozen pedalling)
          sprite.x--;
          break;
      case 1:
           
          if (sprite.animNum !== 0) rt.StartSpriteAnim(sprite.spriteId, 0);  // 1:1 StartSpriteAnimIfDifferent
          if (rt.gIntroFrameCounter & 7)
              return;
          sprite.x++;
          break;
      case 2:
           
          if (sprite.x <= 120 || rt.gIntroFrameCounter & 7)
              sprite.x++;
          break;
      case 3:
           
          break;
      case 4:
           
          if (sprite.x > -32)
              sprite.x -= 2;
          break;
      }

      if (rt.gIntroFrameCounter & 7)
          return;

       
      if (sprite.y2 != 0)
      {
           
          sprite.y2 = 0;
      }
      else
      {
           
          switch (Random() & 3)  // 1:1 intro.c:3119 `Random() & 3`
          {
          case 0:
              sprite.y2 = -1;
              break;
          case 1:
              sprite.y2 = 1;
              break;
          case 2:
          case 3:
              sprite.y2 = 0;
              break;
          }
      }
};

/** Source: intro.c → SpriteCB_Flygon */
export const SpriteCB_Flygon: SpriteCallback = (sprite, rt) => {
  switch (sprite.data[0])
      {
      case 0:
          break;
      case 1:
          if (sprite.x2 + sprite.x < DISPLAY_WIDTH + 64)
              sprite.x2 += 8;
          else
              sprite.data[0] = 2;
          break;
      case 2:
          if (sprite.x2 + sprite.x > 120)
              sprite.x2 -= 1;
          else
              sprite.data[0] = 3;
          break;
      case 3:
          if (sprite.x2 > 0)
              sprite.x2 -= 2;
          break;
      }
      sprite.y2 = Sin(sprite.data[1], 8) - (globalThis as any).sFlygonYOffset;
      sprite.data[1] += 4;
};

/** Source: intro.c → SpriteCB_LogoLetter */
export const SpriteCB_LogoLetter: SpriteCallback = (sprite, rt) => {
  switch (sprite.data[0])
      {
      case 0:
          if (sprite.data[7] != 0)
          {
              sprite.data[7]--;
          }
          else
          {
               
              sprite.invisible = false;
              rt.StartSpriteAffineAnim(sprite.spriteId, 1);
              sprite.data[0]++;
          }
          break;
      case 1:
          if (rt.gIntroFrameCounter == TIMER_LOGO_LETTERS_COLOR)
          {
               
              sprite.data[0]++;
              sprite.data[7] = COLOR_CHANGES;
              sprite.data[3] = 2;
          }
          break;
      case 2:
           
          if (sprite.data[3] == 0)
          {
              sprite.data[3] = 2;
              if (sprite.data[7] != 0)
              {
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7], (256 + (1) * 16) + 15, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7] + 16, (256 + (1) * 16) + 4, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7] + 32, (256 + (1) * 16) + 10, Math.floor((PLTT_SIZEOF(1) / 2)));
                  sprite.data[7]--;
              }
              else
              {
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7], (256 + (1) * 16) + 15, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7] + 16, (256 + (1) * 16) + 4, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7] + 32, (256 + (1) * 16) + 10, Math.floor((PLTT_SIZEOF(1) / 2)));
                  sprite.data[0]++;
              }
          }
          else
          {
              sprite.data[3]--;
          }
          break;
      case 3:
           
          if (sprite.data[3] != 0)
          {
              sprite.data[3]--;
          }
          else
          {
              sprite.data[3] = 2;
              if (sprite.data[7] <= COLOR_CHANGES)
              {
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7], (256 + (1) * 16) + 15, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7] + 16, (256 + (1) * 16) + 4, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16((rt.getExtraPalette("gIntroGameFreakTextFade_Pal") ?? new Uint16Array(0)), sprite.data[7] + 32, (256 + (1) * 16) + 10, Math.floor((PLTT_SIZEOF(1) / 2)));
                  sprite.data[7]++;
              }
              else
              {
                  sprite.data[0]++;
              }
          }
          break;
      case 4:
          if (rt.gIntroFrameCounter == TIMER_LOGO_DISAPPEAR)
          {
               
              rt.StartSpriteAffineAnim(sprite.spriteId, 2);
              rt.gba.oam[sprite.oamIndex].objMode = ST_OAM_OBJ_BLEND;
              sprite.data[0]++;
          }
          break;
      case 5:
           
          sprite.data[3] += sGameFreakLettersMoveSpeed[sprite.data[2]];
          sprite.x2 = (sprite.data[3] & 0xFF00) >> 8;
          if (sprite.data[2] < 4)
          {
               
              let temp = sprite.x2;
              sprite.x2 = -temp;
          }
          if (sprite.affineAnimEnded)
              DestroySprite(sprite.spriteId);
          break;
      }
};

/** Source: intro.c → SpriteCB_GameFreakLogo */
export const SpriteCB_GameFreakLogo: SpriteCallback = (sprite, rt) => {
  switch(sprite.data[0])
      {
      case 0:
          if (rt.gIntroFrameCounter == TIMER_LOGO_APPEAR)
          {
              sprite.invisible = false;
              sprite.data[0]++;
          }
          break;
      case 1:
          if (rt.gIntroFrameCounter == TIMER_LOGO_DISAPPEAR)
          {
               
              rt.StartSpriteAffineAnim(sprite.spriteId, 3);
              sprite.data[0]++;
          }
          break;
      case 2:
          if (sprite.affineAnimEnded)
              DestroySprite(sprite.spriteId);
          break;
      }
};

/** Source: intro.c → SpriteCB_FlygonSilhouette */
export const SpriteCB_FlygonSilhouette: SpriteCallback = (sprite, rt) => {
  sprite.data[7]++;

      if (sprite.data[0] != 0)
      {
          let sin = 0;
          let cos = 0;

          let a, b, c, d;
           
          sin = gSineTable(sprite.data[2]);
          cos = gSineTable((sprite.data[2] + 64));
           
          d = Q_8_8_TO_INT( cos * sprite.data[1]);
          c = Q_8_8_TO_INT(-sin * sprite.data[1]);
          b = Q_8_8_TO_INT( sin * sprite.data[1]);
          a = Q_8_8_TO_INT( cos * sprite.data[1]);

          SetOamMatrix(rt.gba, 1, a, b, c, d);
      }

      switch (sprite.data[0])
      {
      case 0:
      default:
          sprite.affineMode = ST_OAM_AFFINE_DOUBLE as 0 | 1 | 2 | 3;
          sprite.matrixNum = 1;
          (() => { const _ctcv = CalcCenterToCornerVec(1, 3, 3); sprite.centerToCornerVecX = _ctcv.centerToCornerVecX; sprite.centerToCornerVecY = _ctcv.centerToCornerVecY; })();
          sprite.invisible = false;
          sprite.data[0] = 1;
          sprite.data[1] = 128;
          sprite.data[2] = 0;
          sprite.data[3] = 0;
          break;
      case 1:
          sprite.x2 = -Sin(sprite.data[3], 140);
          sprite.y2 = -Sin(sprite.data[3], 120);
          sprite.data[1] += 7;
          sprite.data[3] += 3;
          if (sprite.x + sprite.x2 <= -16)
          {
              rt.gba.oam[sprite.oamIndex].priority = 3;
              sprite.data[0]++;
              sprite.x = 20;
              sprite.y = 40;
              sprite.data[1] = 512;
              sprite.data[2] = 0;
              sprite.data[3] = 16;
          }
          break;
      case 2:
          sprite.x2 = Sin(sprite.data[3], 34);
          sprite.y2 = -Cos(sprite.data[3], 60);
          sprite.data[1] += 2;
          if (sprite.data[7] % 5 == 0)
              sprite.data[3]++;
          break;
      }
};

/** Source: intro.c → SpriteCB_RayquazaOrb */
export const SpriteCB_RayquazaOrb: SpriteCallback = (sprite, rt) => {
  let foo = 0;
      switch (sprite.data[0])
      {
      case 0:
      default:
          sprite.invisible = false;
          sprite.affineMode = ST_OAM_AFFINE_DOUBLE as 0 | 1 | 2 | 3;
          sprite.matrixNum = 18;
          (() => { const _ctcv = CalcCenterToCornerVec(0, 3, 3); sprite.centerToCornerVecX = _ctcv.centerToCornerVecX; sprite.centerToCornerVecY = _ctcv.centerToCornerVecY; })();
          sprite.data[1] = 0;
          sprite.data[0] = 1;
           
      // falls through
      case 1:
          sprite.data[7]++;
          if (sprite.data[7] & 1)
          {
              sprite.invisible = true;
          }
          else
          {
              sprite.invisible = false;
              if (sprite.data[1] < 64)
                  sprite.data[1]++;
          }foo = Math.trunc(256 - gSineTable(sprite.data[1]) / 2);
          SetOamMatrix(rt.gba, 18, foo, 0, 0, foo);
          break;
      }
};

/** Source: intro.c → Task_Scene1_Load */
export const Task_Scene1_Load: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.SetVBlankCallback(VBlankCB);
      (globalThis as any).sIntroCharacterGender = ((Random()) % (GENDER_COUNT));  // 1:1 intro.c:1172 MOD(Random(), GENDER_COUNT)
      rt.IntroResetGpuRegs();
      rt.SetGpuReg(REG_OFFSET_BG3VOFS, 0);
      rt.SetGpuReg(REG_OFFSET_BG2VOFS, 80);
      rt.SetGpuReg(REG_OFFSET_BG1VOFS, 24);
      rt.SetGpuReg(REG_OFFSET_BG0VOFS, 40);
      LZ77UnCompVram(sIntro1Bg_Gfx, VRAM);
      LZ77UnCompVram(sIntro1Bg0_Tilemap, (BG_CHAR_ADDR(2)));
      DmaClear16(3, BG_SCREEN_ADDR(17), BG_SCREEN_SIZE);
      LZ77UnCompVram(sIntro1Bg1_Tilemap, (BG_SCREEN_ADDR(18)));
      DmaClear16(3, BG_SCREEN_ADDR(19), BG_SCREEN_SIZE);
      LZ77UnCompVram(sIntro1Bg2_Tilemap, (BG_SCREEN_ADDR(20)));
      DmaClear16(3, BG_SCREEN_ADDR(21), BG_SCREEN_SIZE);
      LZ77UnCompVram(sIntro1Bg3_Tilemap, (BG_SCREEN_ADDR(22)));
      DmaClear16(3, BG_SCREEN_ADDR(23), BG_SCREEN_SIZE);
      LoadPalette(sIntro1Bg_Pal, BG_PLTT_ID(0), ((sIntro1Bg_Pal)?.length ?? 32));
      rt.SetGpuReg(REG_OFFSET_BG3CNT, BGCNT_PRIORITY(3) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(22) | BGCNT_16COLOR | BGCNT_TXT256x512);
      rt.SetGpuReg(REG_OFFSET_BG2CNT, BGCNT_PRIORITY(2) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(20) | BGCNT_16COLOR | BGCNT_TXT256x512);
      rt.SetGpuReg(REG_OFFSET_BG1CNT, BGCNT_PRIORITY(1) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(18) | BGCNT_16COLOR | BGCNT_TXT256x512);
      rt.SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(0) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(16) | BGCNT_16COLOR | BGCNT_TXT256x512);
      LoadCompressedSpriteSheet(sSpriteSheet_WaterDropsAndLogo);
      LoadCompressedSpriteSheet(sSpriteSheet_FlygonSilhouette);
      LoadSpritePalettes(sSpritePalettes_Intro1 as unknown as { data: string; tag: string | number }[]);
      LoadCompressedSpriteSheet(sSpriteSheet_Sparkle);
      LoadSpritePalettes(sSpritePalette_Sparkle as unknown as { data: string; tag: string | number }[]);
      rt.CpuCopy16(_palView(rt.gPlttBufferUnfaded, (256 + (0) * 16)), 0, (256 + (15) * 16) + 0, Math.floor((PLTT_SIZEOF(16 - 0) / 2)));
      rt.CpuCopy16(_palView(rt.gPlttBufferUnfaded, (256 + (0) * 16)), 0, (256 + (14) * 16) + 1, Math.floor((PLTT_SIZEOF(16 - 1) / 2)) + 1);  
      rt.CpuCopy16(_palView(rt.gPlttBufferUnfaded, (256 + (0) * 16)), 0, (256 + (13) * 16) + 2, Math.floor((PLTT_SIZEOF(16 - 2) / 2)));
      rt.CpuCopy16(_palView(rt.gPlttBufferUnfaded, (256 + (0) * 16)), 0, (256 + (12) * 16) + 3, Math.floor((PLTT_SIZEOF(16 - 3) / 2)));
      rt.CpuCopy16(_palView(rt.gPlttBufferUnfaded, (256 + (0) * 16)), 0, (256 + (11) * 16) + 4, Math.floor((PLTT_SIZEOF(16 - 4) / 2)));
      rt.CpuCopy16(_palView(rt.gPlttBufferUnfaded, (256 + (0) * 16)), 0, (256 + (10) * 16) + 5, Math.floor((PLTT_SIZEOF(16 - 5) / 2)));
      rt.CpuCopy16(_palView(rt.gPlttBufferUnfaded, (256 + (0) * 16)), 0, (256 + (9) * 16) + 6, Math.floor((PLTT_SIZEOF(16 - 6) / 2)));
      CreateGameFreakLogoSprites(DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2, 0);
      task.data[0] = CreateWaterDrop(236, -14, 0x200, 1, 0x78, 0);
      task.func = (t) => Task_Scene1_FadeIn(t, rt);
};

/** Source: intro.c → Task_Scene1_FadeIn */
export const Task_Scene1_FadeIn: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 16, 0, "RGB_BLACK");
      rt.SetVBlankCallback(VBlankCB);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0 | DISPCNT_OBJ_1D_MAP | DISPCNT_BG_ALL_ON | DISPCNT_OBJ_ON);
      task.func = (t) => Task_Scene1_WaterDrops(t, rt);
      rt.gIntroFrameCounter = 0;
      m4aSongNumStart(MUS_INTRO);
      /* noop ResetSerial */;
};

/** Source: intro.c → Task_Scene1_WaterDrops */
export const Task_Scene1_WaterDrops: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (rt.gIntroFrameCounter == TIMER_BIG_DROP_START)
          _gs(rt, task.data[0]).data[0] = 1;

      if (rt.gIntroFrameCounter == TIMER_LOGO_APPEAR)
          rt.CreateTask((t) => Task_BlendLogoIn(t, rt), 0);

      if (rt.gIntroFrameCounter == TIMER_BIG_DROP_FALLS)
          _gs(rt, task.data[0]).data[0] = 2;

      if (rt.gIntroFrameCounter == TIMER_LOGO_BLEND_OUT)
          rt.CreateTask((t) => Task_BlendLogoOut(t, rt), 0);

      if (rt.gIntroFrameCounter == TIMER_SMALL_DROP_1)
          CreateWaterDrop(48, 0, 0x400, 5, 0x70, 1);

      if (rt.gIntroFrameCounter == TIMER_SMALL_DROP_2)
          CreateWaterDrop(200, 60, 0x400, 9, 0x80, 1);

      if (rt.gIntroFrameCounter == TIMER_SPARKLES)
          rt.CreateTask((t) => Task_CreateSparkles(t, rt), 0);

      if (rt.gIntroFrameCounter > TIMER_SPARKLES)
      {
          task.data[1] = 80;
          task.data[2] = 0;
          task.data[3] = 24;
          task.data[4] = 0;
          task.data[5] = 40;
          task.data[6] = 0;
          task.func = (t) => Task_Scene1_PanUp(t, rt);
      }
};

/** Source: intro.c → Task_CreateSparkles */
export const Task_CreateSparkles: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  const data = task.data;

      if (++data[7] & 1)
          data[3]++;

      switch (data[0])
      {
      case 0:
          const _sparkleIdx = data[4] % sSparkleCoords.length;
          _CreateSpriteAtTemplate(rt, sSpriteTemplate_Sparkle as unknown as SpriteTemplate,  sSparkleCoords[_sparkleIdx][0], sSparkleCoords[_sparkleIdx][1] + data[3], 0);
          data[0]++;
          data[6] = 12;
          data[4]++;
          break;
      case 1:
          if (--data[6] == 0)
              data[0] = 0;
          break;
      }

      if (data[3] > 60)
          rt.DestroyTask(taskId);
};

/** Source: intro.c → Task_Scene1_PanUp */
export const Task_Scene1_PanUp: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (rt.gIntroFrameCounter < TIMER_END_PAN_UP)
      {
          let offset = 0;

           
          offset = (task.data[1] << 16) + (task.data[2] & 0xFFFF);
          offset -= 0x6000;
          task.data[1] = offset >> 16;
          task.data[2] = offset;
          rt.SetGpuReg(REG_OFFSET_BG2VOFS, task.data[1]);

           
          offset = (task.data[3] << 16) + (task.data[4] & 0xFFFF);
          offset -= 0x8000;
          task.data[3] = offset >> 16;
          task.data[4] = offset;
          rt.SetGpuReg(REG_OFFSET_BG1VOFS, task.data[3]);

           
          offset = (task.data[5] << 16) + (task.data[6] & 0xFFFF);
          offset -= 0xC000;
          task.data[5] = offset >> 16;
          task.data[6] = offset;
          rt.SetGpuReg(REG_OFFSET_BG0VOFS, task.data[5]);

          if (rt.gIntroFrameCounter == TIMER_FLYGON_SILHOUETTE_APPEAR)
          {
               
              let spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_FlygonSilhouette as unknown as SpriteTemplate,  120, DISPLAY_HEIGHT, 10);
              _gs(rt, spriteId).invisible = true;
          }
      }
      else
      {
          if (rt.gIntroFrameCounter > TIMER_END_SCENE_1)
          {
               
              rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_WHITEALPHA");
              task.func = (t) => Task_Scene1_End(t, rt);
          }
      }
};

/** Source: intro.c → Task_Scene1_End */
export const Task_Scene1_End: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (rt.gIntroFrameCounter > TIMER_START_SCENE_2)
          task.func = (t) => Task_Scene2_Load(t, rt);
};

/** Source: intro.c → Task_Scene2_Load */
export const Task_Scene2_Load: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.IntroResetGpuRegs();
      rt.SetVBlankCallback(VBlankCB);
      ResetSpriteData();
      FreeAllSpritePalettes();
      (globalThis as any).gIntroCredits_MovingSceneryVBase = 0;
      (globalThis as any).gIntroCredits_MovingSceneryVOffset = 0;
      (globalThis as any).sFlygonYOffset = 0;
      LoadIntroPart2Graphics(1);
      task.func = (t) => Task_Scene2_CreateSprites(t, rt);
};

/** Source: intro.c → Task_Scene2_CreateSprites */
export const Task_Scene2_CreateSprites: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  let spriteId = 0;

       
      if ((globalThis as any).sIntroCharacterGender == MALE)
          LoadCompressedSpriteSheet(gSpriteSheet_IntroBrendan);
      else
          LoadCompressedSpriteSheet(gSpriteSheet_IntroMay);

      LoadCompressedSpriteSheet(gSpriteSheet_IntroBicycle);
      LoadCompressedSpriteSheet(gSpriteSheet_IntroFlygon);

       
      for (spriteId = 0; spriteId < ((sSpriteSheet_RunningPokemon)?.length ?? 0) - 1; spriteId++)
          LoadCompressedSpriteSheet(sSpriteSheet_RunningPokemon[spriteId]);

      LoadSpritePalettes(gSpritePalettes_IntroPlayerFlygon as unknown as { data: string; tag: string | number }[]);
      LoadSpritePalettes(sSpritePalettes_RunningPokemon as unknown as { data: string; tag: string | number }[]);

       
      _CreateSpriteAtTemplate(rt, sSpriteTemplate_Manectric as unknown as SpriteTemplate,  DISPLAY_WIDTH + 32, 128, 0);
      _CreateSpriteAtTemplate(rt, sSpriteTemplate_Torchic as unknown as SpriteTemplate,  DISPLAY_WIDTH + 48, 110, 1);

      if ((globalThis as any).sIntroCharacterGender == MALE)
          spriteId = CreateIntroBrendanSprite(DISPLAY_WIDTH + 32, 100);
      else
          spriteId = CreateIntroMaySprite(DISPLAY_WIDTH + 32, 100);

      rt.setSpriteCallback(spriteId, SpriteCB_PlayerOnBicycle);
      _gs(rt, spriteId).anims = sAnims_PlayerBicycle;
      task.data[1] = spriteId;
      _CreateSpriteAtTemplate(rt, sSpriteTemplate_Volbeat as unknown as SpriteTemplate,  DISPLAY_WIDTH + 32, 80, 4);
      spriteId = CreateIntroFlygonSprite(-64, 60);
      rt.setSpriteCallback(spriteId, SpriteCB_Flygon);
      task.data[2] = spriteId;

       
      rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 16, 0, "RGB_WHITEALPHA");
      rt.SetVBlankCallback(VBlankCB);
      task.data[0] = CreateBicycleBgAnimationTask(1, 0x4000, 0x400, 0x10);
      SetIntroPart2BgCnt(1);
      task.func = (t) => Task_Scene2_BikeRide(t, rt);
};

/** Source: intro.c → Task_Scene2_BikeRide */
export const Task_Scene2_BikeRide: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  let offset = 0;

      if (rt.gIntroFrameCounter == TIMER_TORCHIC_EXIT)
      {
           
          (globalThis as any).gIntroCredits_MovingSceneryState = INTROCRED_SCENERY_FROZEN;
          rt.DestroyTask(task.data[0]);
      }

      if (rt.gIntroFrameCounter > TIMER_END_SCENE_2)
      {
           
          rt.BeginNormalPaletteFade("PALETTES_ALL", 8, 0, 16, "RGB_WHITEALPHA");
          task.func = (t) => Task_Scene2_End(t, rt);
      }

       
       
      if (rt.gIntroFrameCounter == TIMER_PLAYER_DRIFT_BACK)
          _gs(rt, task.data[1]).data[0] = 1;
      if (rt.gIntroFrameCounter == TIMER_PLAYER_MOVE_FORWARD)
          _gs(rt, task.data[1]).data[0] = 0;
      if (rt.gIntroFrameCounter == TIMER_FLYGON_ENTER)
          _gs(rt, task.data[2]).data[0] = 1;
      if (rt.gIntroFrameCounter == TIMER_PLAYER_MOVE_BACKWARD)
          _gs(rt, task.data[1]).data[0] = 2;
      if (rt.gIntroFrameCounter == TIMER_PLAYER_HOLD_POSITION)
          _gs(rt, task.data[1]).data[0] = 3;
      if (rt.gIntroFrameCounter == TIMER_PLAYER_EXIT)
          _gs(rt, task.data[1]).data[0] = 4;

       
      offset = Sin(task.data[3] >> 2 & 0x7F, 48);
      (globalThis as any).sFlygonYOffset = offset;
      if (task.data[3] < 512)
          task.data[3]++;

       
      CycleSceneryPalette(0);
};

/** Source: intro.c → Task_Scene2_End */
export const Task_Scene2_End: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (rt.gIntroFrameCounter > TIMER_START_SCENE_3)
          task.func = (t) => Task_Scene3_Load(t, rt);
};

/** Source: intro.c → Task_Scene3_Load */
export const Task_Scene3_Load: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.IntroResetGpuRegs();
      LZ77UnCompVram(sIntroPokeball_Gfx, VRAM);
      LZ77UnCompVram(sIntroPokeball_Tilemap, (BG_CHAR_ADDR(1)));
      LoadPalette(sIntroPokeball_Pal, BG_PLTT_ID(0), ((sIntroPokeball_Pal)?.length ?? 32));
      task.data[0] = 0;
      task.data[1] = 0;
      task.data[2] = 0;
      task.data[3] = 0;
      PanFadeAndZoomScreen(DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2, 0, 0);
      ResetSpriteData();
      FreeAllSpritePalettes();
      rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 16, 0, "RGB_WHITEALPHA");
      rt.SetGpuReg(REG_OFFSET_BG2CNT, BGCNT_PRIORITY(3) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(8) | BGCNT_256COLOR | BGCNT_AFF256x256);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_1 | DISPCNT_OBJ_1D_MAP | DISPCNT_BG2_ON | DISPCNT_OBJ_ON);
      task.func = (t) => Task_Scene3_SpinPokeball(t, rt);
      rt.gIntroFrameCounter = 0;
      m4aSongNumStart(MUS_INTRO_BATTLE);
};

/** Source: intro.c → Task_Scene3_SpinPokeball */
export const Task_Scene3_SpinPokeball: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  task.data[0] += 0x400;

      if (task.data[1] <= 0x6BF)
      {
          task.data[1] += task.data[2];
          task.data[2] += 2;
      }
      else
      {
          task.func = (t) => Task_Scene3_WaitGroudon(t, rt);
      }

      PanFadeAndZoomScreen(DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2, ((task.data[1]) === 0 ? 0 : ((0x10000) / (task.data[1])) | 0), task.data[0]);

      if (rt.gIntroFrameCounter == TIMER_POKEBALL_FADE)
          rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_WHITEALPHA");
};

/** Source: intro.c → Task_Scene3_WaitGroudon */
export const Task_Scene3_WaitGroudon: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (rt.gIntroFrameCounter > TIMER_START_LEGENDARIES)
          task.func = (t) => Task_Scene3_LoadGroudon(t, rt);
};

/** Source: intro.c → Task_Scene3_LoadGroudon */
export const Task_Scene3_LoadGroudon: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (!rt.gPaletteFade.active)
      {
          rt.IntroResetGpuRegs();
          ResetSpriteData();
          FreeAllSpritePalettes();
          (globalThis as any).gReservedSpritePaletteCount = 8;
          LZDecompressVram(gIntroGroudon_Gfx, VRAM);
          LZDecompressVram(gIntroGroudon_Tilemap, (BG_CHAR_ADDR(3)));
          LZDecompressVram(gIntroLegendBg_Gfx, (BG_CHAR_ADDR(1)));
          LZDecompressVram(gIntroGroudonBg_Tilemap, (BG_SCREEN_ADDR(28)));
          LoadCompressedSpriteSheetUsingHeap(gBattleAnimPicTable[GET_TRUE_SPRITE_INDEX(ANIM_TAG_ROCKS)]);
          LoadCompressedSpritePaletteUsingHeap(gBattleAnimPaletteTable[GET_TRUE_SPRITE_INDEX(ANIM_TAG_ROCKS)]);
          // 1:1 decomp `CpuCopy16(gIntro3Bg_Pal, gPlttBufferUnfaded, sizeof(gIntro3Bg_Pal))`.
          // sizeof = byte count, CpuCopy16 divides by 2 = u16 entries. gIntro3Bg_Pal asset = 256 colors (= 512 bytes / 2 = 256 entries).
          // The transpiler read `.length` of the symbol-name string (13 chars) → count=6 → palette truncated.
          {
            const _pal = rt.getExtraPalette("gIntro3Bg_Pal") ?? new Uint16Array(0);
            rt.CpuCopy16(_pal, 0, 0, _pal.length);
          }
          task.func = (t) => Task_Scene3_InitGroudonBg(t, rt);
      }
};

/** Source: intro.c → Task_Scene3_InitGroudonBg */
export const Task_Scene3_InitGroudonBg: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.SetGpuReg(REG_OFFSET_WIN0H, DISPLAY_WIDTH);
      rt.SetGpuReg(REG_OFFSET_WIN0V, DISPLAY_HEIGHT);
      rt.SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_ALL);
      rt.SetGpuReg(REG_OFFSET_WINOUT, 0);
      rt.SetGpuReg(REG_OFFSET_BG2CNT, BGCNT_PRIORITY(0)
                                 | BGCNT_CHARBASE(0)
                                 | BGCNT_SCREENBASE(24)
                                 | BGCNT_256COLOR
                                 | BGCNT_WRAP
                                 | BGCNT_AFF512x512);
      rt.SetGpuReg(REG_OFFSET_BG1CNT, BGCNT_PRIORITY(1)
                                 | BGCNT_CHARBASE(1)
                                 | BGCNT_SCREENBASE(28)
                                 | BGCNT_16COLOR
                                 | BGCNT_TXT256x256);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_1
                                  | DISPCNT_OBJ_1D_MAP
                                  | DISPCNT_BG1_ON
                                  | DISPCNT_BG2_ON
                                  | DISPCNT_OBJ_ON
                                  | DISPCNT_WIN0_ON);
      rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 16, 0, "RGB_WHITEALPHA");
      task.data[0] = 0;
      task.data[1] = 0xFFA0;
      task.data[2] = 0xFF51;
      task.data[3] = 0x100;
      PanFadeAndZoomScreen(task.data[1], task.data[2], task.data[3], 0);
      task.func = (t) => Task_Scene3_NarrowWindow(t, rt);
};

/** Source: intro.c → Task_Scene3_NarrowWindow */
export const Task_Scene3_NarrowWindow: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (task.data[0] != NARROW_HEIGHT)
      {
          task.data[0] += 4;
          rt.SetGpuReg(REG_OFFSET_WIN0V, (task.data[0] * 256) - (task.data[0] - DISPLAY_HEIGHT));
      }
      else
      {
          rt.SetGpuReg(REG_OFFSET_WIN0V, WIN_RANGE(NARROW_HEIGHT, DISPLAY_HEIGHT - NARROW_HEIGHT));
          task.func = (t) => Task_Scene3_EndNarrowWindow(t, rt);
      }
};

/** Source: intro.c → Task_Scene3_EndNarrowWindow */
export const Task_Scene3_EndNarrowWindow: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  task.func = (t) => Task_Scene3_StartGroudon(t, rt);
};

/** Source: intro.c → Task_Scene3_StartGroudon */
export const Task_Scene3_StartGroudon: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  task.data[0] = 0;
      task.func = (t) => Task_Scene3_Groudon(t, rt);
      ScanlineEffect_InitWave(0, DISPLAY_HEIGHT, 4, 4, 1, SCANLINE_EFFECT_REG_BG1HOFS, false);
};

/** Source: intro.c → Task_Scene3_Groudon */
export const Task_Scene3_Groudon: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  const data = task.data;

      data[5]++;
      if ((data[0] >= 1 && data[0] <= 7) && data[5] % 2 == 0)
          data[4] ^= 3;
      PanFadeAndZoomScreen(data[1], data[2] + data[4], data[3], 0);
      switch (data[0])
      {
      case 0:
          data[1] += 16;
          if (data[1] == 160)
          {
              data[0]++;
              data[6] = 2;
              data[7] = 0x1E2;
              CreateGroudonRockSprites(taskId);
          }
          break;
      case 1:
          if (--data[6] == 0)
          {
              data[6] = 2;
              rt.CpuCopy16(INTRO3_RAW_PTR(data[7]), 0, ((1) * 16) + 15, Math.floor((PLTT_SIZEOF(1) / 2)));
              data[7] += 2;
              if (data[7] == 0x1EC)
                  data[0]++;
          }
          break;
      case 2:
          if (--data[6] == 0)
          {
              data[6] = 2;
              data[0]++;
          }
          break;
      case 3:
          if (--data[6] == 0)
          {
              data[6] = 2;
              rt.CpuCopy16(INTRO3_RAW_PTR(data[7]), 0, ((1) * 16) + 15, Math.floor((PLTT_SIZEOF(1) / 2)));
              data[7] -= 2;
              if (data[7] == 0x1E0)
              {
                  data[6] = 8;
                  data[0]++;
              }
          }
          break;
      case 4:
          if (--data[6] == 0)
          {
              data[1] = -96;
              data[2] = 169;
              data[6] = 3;
              data[0]++;
          }
          break;
      case 5:
          if (--data[6] == 0)
          {
              data[1] = 80;
              data[2] = 41;
              data[6] = 16;
              PlayCryInternal(SPECIES_GROUDON, 0, 100, CRY_PRIORITY_NORMAL, CRY_MODE_NORMAL);
              data[0]++;
          }
          break;
      case 6:
          if (--data[6] == 0)
          {
              data[1] = 80;
              data[2] = 40;
              data[0]++;
          }
          break;
      case 7:
          data[1] += 4;
          data[2] += 4;
          data[6] += 0x666;
          data[3] = Sin((data[6] & 0xFF00) >> 8, 64) + 256;
          if (data[1] == 120)
          {
              rt.BeginNormalPaletteFade("PALETTES_ALL & ~1", 3, 0, 16, "RGB_WHITE");
              data[3] = 256;
              data[4] = 0;
              data[0]++;
          }
          break;
      case 8:
          if (data[3])
              data[3] -= 8;
          else
              data[0]++;
          break;
      case 9:
          if (!rt.gPaletteFade.active)
          {
              task.func = (t) => Task_Scene3_LoadKyogre(t, rt);
              gScanlineEffect.state = 3;
          }
          break;
      }
};

/** Source: intro.c → Task_Scene3_LoadKyogre */
export const Task_Scene3_LoadKyogre: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  ResetSpriteData();
      LZDecompressVram(gIntroKyogre_Gfx, VRAM);
      LZDecompressVram(gIntroKyogre_Tilemap, (BG_CHAR_ADDR(3)));
      LZDecompressVram(gIntroKyogreBg_Tilemap, (BG_SCREEN_ADDR(28)));
      LoadCompressedSpriteSheet(sSpriteSheet_Bubbles);
      LoadSpritePalette(sSpritePalette_Bubbles);
      rt.BeginNormalPaletteFade("PALETTES_ALL & ~1", 0, 16, 0, "RGB_WHITEALPHA");
      task.func = (t) => Task_Scene3_Kyogre(t, rt);
      task.data[0] = 0;
      task.data[1] = 336;
      task.data[2] = 80;
      task.data[6] = 16;
      task.data[3] = 256;
      PanFadeAndZoomScreen(task.data[1], task.data[2], task.data[3], 0);
      ScanlineEffect_InitWave(0, DISPLAY_HEIGHT, 4, 4, 1, SCANLINE_EFFECT_REG_BG1VOFS, false);
};

/** Source: intro.c → Task_Scene3_Kyogre */
export const Task_Scene3_Kyogre: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  const data = task.data;

      PanFadeAndZoomScreen(data[1], data[2], data[3], 0);

      switch (data[0])
      {
      case 0:
          if (--data[6] != 0)
              break;
          data[0]++;
      // falls through
      case 1:
          data[6] += 4;
          task.data[1] = 344 - Sin(data[6], 0x100);
          task.data[2] = 84 - Cos(data[6], 0x40);
          if (data[6] == 64)
          {
              data[6] = 0x19;
              data[7] = 1;
              data[0]++;
              CreateKyogreBubbleSprites_Body(0);
          }
          break;
      case 2:
          if (--data[6] == 0)
          {
              task.data[1] += 256;
              task.data[2] -= 258;
              data[6] = 8;
              data[0]++;
              CreateKyogreBubbleSprites_Body(0);
              CreateKyogreBubbleSprites_Fins();
          }
          break;
      case 3:
          if (--data[6] == 0)
          {
              task.data[1] -= 256;
              task.data[2] += 258;
              data[6] = 8;
              data[0]++;
          }
          break;
      case 4:
          if (--data[6] == 0)
          {
              task.data[2] -= 252;
              data[6] = 8;
              data[0]++;
          }
          break;
      case 5:
          if (--data[6] == 0)
          {
              task.data[2] += 252;
              if (data[7] != 0)
              {
                  data[6] = 12;
                  data[7]--;
                  data[0] = 2;
              }
              else
              {
                  data[6] = 1;
                  data[0]++;
                  PlayCryInternal(SPECIES_KYOGRE, 0, 120, CRY_PRIORITY_NORMAL, CRY_MODE_NORMAL);
              }
          }
          break;
      case 6:
          if (--data[6] == 0)
          {
              data[6] = 4;
              data[7] = 0x1EA;
              data[0]++;
          }
          break;
      case 7:
          if (--data[6] == 0)
          {
              data[6] = 4;
              rt.CpuCopy16(INTRO3_RAW_PTR(data[7]), 0, ((2) * 16) + 15, Math.floor((PLTT_SIZEOF(1) / 2)));
              data[7] -= 2;
              if (data[7] == 0x1E0)
                  data[0]++;
          }
          break;
      case 8:
          if (--data[6] == 0)
          {
              data[6] = 4;
              data[7] = 0x1E2;
              data[0]++;
          }
          break;
      case 9:
          if (--data[6] == 0)
          {
              data[6] = 4;
              rt.CpuCopy16(INTRO3_RAW_PTR(data[7]), 0, ((2) * 16) + 15, Math.floor((PLTT_SIZEOF(1) / 2)));
              data[7] += 2;
              if (data[7] == 0x1EE)
              {
                  data[6] = 16;
                  data[0]++;
              }
          }
          break;
      case 10:
          if (--data[6] == 0)
          {
              data[6] = 0;
              data[0]++;
              CreateKyogreBubbleSprites_Body(taskId);
          }
          break;
      case 11:
          data[6] += 4;
          data[3] -= 8;
          task.data[1] = Sin(data[6], 0x3C) + 88;
          if (data[6] == 64)
          {
              rt.BeginNormalPaletteFade("PALETTES_ALL & ~1", 3, 0, 16, "RGB_WHITE");
              data[0]++;
          }
          break;
      case 12:
          data[6] += 4;
          data[3] -= 8;
          task.data[1] = Sin(data[6], 0x14) + 128;
          if (data[6] == 128)
              data[0]++;
          break;
      case 13:
          if (!rt.gPaletteFade.active)
          {
              task.func = (t) => Task_Scene3_LoadClouds1(t, rt);
              gScanlineEffect.state = 3;
          }
          break;
      }
};

/** Source: intro.c → Task_Scene3_LoadClouds1 */
export const Task_Scene3_LoadClouds1: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT1_BG0
                                 | BLDCNT_TGT1_BG1
                                 | BLDCNT_TGT1_BG2
                                 | BLDCNT_EFFECT_LIGHTEN);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(31, 31));
      rt.SetGpuReg(REG_OFFSET_BLDY, 31);
      rt.SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(0)
                                 | BGCNT_CHARBASE(0)
                                 | BGCNT_SCREENBASE(24)
                                 | BGCNT_16COLOR
                                 | BGCNT_TXT512x256);
      rt.SetGpuReg(REG_OFFSET_BG1CNT, BGCNT_PRIORITY(0)
                                 | BGCNT_CHARBASE(1)
                                 | BGCNT_SCREENBASE(26)
                                 | BGCNT_16COLOR
                                 | BGCNT_TXT512x256);
      rt.SetGpuReg(REG_OFFSET_BG2CNT, BGCNT_PRIORITY(2)
                                 | BGCNT_CHARBASE(1)
                                 | BGCNT_SCREENBASE(28)
                                 | BGCNT_16COLOR
                                 | BGCNT_TXT256x256);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0
                                  | DISPCNT_OBJ_1D_MAP
                                  | DISPCNT_BG0_ON
                                  | DISPCNT_BG1_ON
                                  | DISPCNT_BG2_ON
                                  | DISPCNT_OBJ_ON
                                  | DISPCNT_WIN0_ON);
      rt.SetGpuReg(REG_OFFSET_BG0HOFS, 80);
      rt.SetGpuReg(REG_OFFSET_BG0VOFS, 0);
      rt.SetGpuReg(REG_OFFSET_BG1HOFS, -80);
      rt.SetGpuReg(REG_OFFSET_BG1VOFS, 0);
      rt.SetGpuReg(REG_OFFSET_BG2HOFS, 0);
      rt.SetGpuReg(REG_OFFSET_BG2VOFS, 0);
      LZDecompressVram(gIntroClouds_Gfx, VRAM);
      LZDecompressVram(gIntroClouds_Gfx, (BG_CHAR_ADDR(1)));
      LZDecompressVram(gIntroCloudsSun_Tilemap, (BG_SCREEN_ADDR(28)));
      task.func = (t) => Task_Scene3_LoadClouds2(t, rt);
};

/** Source: intro.c → Task_Scene3_LoadClouds2 */
export const Task_Scene3_LoadClouds2: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  LZDecompressVram(gIntroCloudsLeft_Tilemap, (BG_CHAR_ADDR(3)));
      LZDecompressVram(gIntroCloudsRight_Tilemap, (BG_SCREEN_ADDR(26)));
      task.func = (t) => Task_Scene3_InitClouds(t, rt);
};

/** Source: intro.c → Task_Scene3_InitClouds */
export const Task_Scene3_InitClouds: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
      rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      rt.SetGpuReg(REG_OFFSET_BLDY, 0);
      task.func = (t) => Task_Scene3_Clouds(t, rt);
      task.data[0] = 0;
      task.data[6] = 16;
};

/** Source: intro.c → Task_Scene3_Clouds */
export const Task_Scene3_Clouds: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  const data = task.data;

       
      rt.SetGpuReg(REG_OFFSET_BG0HOFS, (data[6] >> 8));
      rt.SetGpuReg(REG_OFFSET_BG1HOFS, -(data[6] >> 8));

      switch (data[0])
      {
      case 0:
           
           
          if (--data[6] == 0)
          {
               
              rt.BeginNormalPaletteFade("PALETTES_ALL & ~1", 0, 16, 0, "RGB_WHITEALPHA");
              data[6] = 80 << 8;
              data[0]++;
          }
          break;
      case 1:
           
          if (data[6] == 40 << 8)
              rt.BeginNormalPaletteFade(0xFFFE, 3, 0, 16, 10569);

           
          if (data[6] != 0)
              data[6] -= 128;
          else if (!rt.gPaletteFade.active)
              task.func = (t) => Task_Scene3_LoadLightning(t, rt);
          break;
      }
};

/** Source: intro.c → Task_Scene3_LoadLightning */
export const Task_Scene3_LoadLightning: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  LZDecompressVram(gIntroRayquaza_Tilemap, (BG_SCREEN_ADDR(28)));
      LZDecompressVram(gIntroRayquazaClouds_Tilemap, (BG_CHAR_ADDR(3)));
      LZDecompressVram(gIntroRayquaza_Gfx, (BG_CHAR_ADDR(1)));
      LZDecompressVram(gIntroRayquazaClouds_Gfx, VRAM);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0
                                  | DISPCNT_OBJ_1D_MAP
                                  | DISPCNT_BG0_ON
                                  | DISPCNT_BG2_ON
                                  | DISPCNT_OBJ_ON
                                  | DISPCNT_WIN0_ON);
      task.func = (t) => Task_Scene3_Lightning(t, rt);
      task.data[0] = 0;
      task.data[6] = 1;
      task.data[7] = 0;
      LoadCompressedSpriteSheetUsingHeap(sSpriteSheet_Lightning);
      LoadSpritePalettes(sSpritePalette_Lightning as unknown as { data: string; tag: string | number }[]);
};

/** Source: intro.c → Task_Scene3_Lightning */
export const Task_Scene3_Lightning: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  const data = task.data;
      let spriteId = 0;

      switch (data[0])
      {
      case 0:
          if (--data[6] == 0)
          {
               
              _CreateSpriteAtTemplate(rt, sSpriteTemplate_Lightning as unknown as SpriteTemplate,  200, 48, 0);
              spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Lightning as unknown as SpriteTemplate,  200, 80, 1);
              rt.StartSpriteAnim(spriteId, 1);
              spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Lightning as unknown as SpriteTemplate,  200, 112, 2);
              rt.StartSpriteAnim(spriteId, 2);
              data[0]++;
              data[6] = 72;
          }
          break;
      case 1:
          if (--data[6] == 0)
          {
               
              _CreateSpriteAtTemplate(rt, sSpriteTemplate_Lightning as unknown as SpriteTemplate,  40, 48, 0);
              spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Lightning as unknown as SpriteTemplate,  40, 80, 1);
              rt.StartSpriteAnim(spriteId, 1);
              spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Lightning as unknown as SpriteTemplate,  40, 112, 2);
              rt.StartSpriteAnim(spriteId, 2);
              data[0]++;
              data[6] = 48;
          }
          break;
      case 2:
          if (--data[6] == 0)
              task.func = (t) => Task_Scene3_LoadRayquazaAttack(t, rt);
          break;
      }
};

/** Source: intro.c → Task_Scene3_LoadRayquazaAttack */
export const Task_Scene3_LoadRayquazaAttack: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  let attackTaskId = 0;

      LoadCompressedSpriteSheet(sSpriteSheet_RayquazaOrb);
      LoadSpritePalettes(sSpritePalette_RayquazaOrb as unknown as { data: string; tag: string | number }[]);
      rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0
                                  | DISPCNT_OBJ_1D_MAP
                                  | DISPCNT_BG0_ON
                                  | DISPCNT_BG2_ON
                                  | DISPCNT_OBJ_ON
                                  | DISPCNT_WIN0_ON);
      task.func = (t) => Task_Scene3_Rayquaza(t, rt);
      rt.BeginNormalPaletteFade(0xFFDE, 0, 16, 0, 10569);
      task.data[0] = 0;
      task.data[1] = 0xA8;
      task.data[2] = -0x10;
      task.data[3] = -0x88;
      task.data[4] = -0x10;
      attackTaskId = rt.CreateTask((t) => Task_RayquazaAttack(t, rt), 0);
      _gt(rt, attackTaskId).data[4] = taskId;
};

/** Source: intro.c → Task_Scene3_Rayquaza */
export const Task_Scene3_Rayquaza: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  const data = task.data;

      if (data[7] % 2 == 0)
          data[6] ^= 2;

      data[7]++;

      switch(data[0])
      {
      case 0:
          if ((data[7] & 1) != 0)
          {
              data[1] -= 2;
              data[2]++;
              data[3] += 2;
              data[4]++;
          }
          if (data[1] == 0x68)
          {
              data[0]++;
              data[5] = 1;
          }
          break;
      case 1:
          data[0]++;
          data[5] = 4;
          break;
      case 2:
          data[1] += 4;
          data[2] -= 2;
          data[3] -= 4;
          data[4] -= 2;
          if (!rt.gPaletteFade.active)
          {
              data[5] = 0x8C;
              data[0]++;
          }
          break;
      case 3:
          if (--data[5] == 0)
              task.func = (t) => Task_EndIntroMovie(t, rt);
          break;
      }
};

/** Source: intro.c → MainCB2_EndIntro */
export const MainCB2_EndIntro: CB2Callback = (rt) => {
  if (!UpdatePaletteFade())
    rt.SetMainCallback2(CB2_InitTitleScreen);
};

export const Task_EndIntroMovie: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  rt.DestroyTask(taskId);
  rt.SetMainCallback2(MainCB2_EndIntro);
};

/** Source: intro.c → Task_RayquazaAttack */
export const Task_RayquazaAttack: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  let spriteId = 0;
      const data = task.data;
      data[2]++;

      switch(data[0])
      {
      case 0:
          if ((data[2] & 1) != 0)
          {
              rt.CpuCopy16(INTRO3_RAW_PTR(0x1A2 + data[1] * 2), 0, ((5) * 16) + 14, Math.floor((PLTT_SIZEOF(1) / 2)));
              data[1]++;
          }
          if (data[1] == 6)
          {
              data[0]++;
              data[1] = 0;
              data[3] = 10;
          }
          break;
      case 1:
          if (data[3] == 0)
          {
              if ((data[2] & 1) != 0)
              {
                  rt.CpuCopy16(INTRO3_RAW_PTR(0x1A2 + data[1] * 2), 0, ((5) * 16) + 8, Math.floor((PLTT_SIZEOF(1) / 2)));
                  data[1]++;
              }
              if (data[1] == 6)
              {
                  data[0]++;
                  data[3] = 10;
              }
          }
          else
          {
              data[3]--;
          }
          break;
      case 2:
          if (data[3] == 0)
          {
              if ((data[2] & 1) != 0)
              {
                  rt.CpuCopy16(INTRO3_RAW_PTR(0x182 + data[1] * 2), 0, ((5) * 16) + 12, Math.floor((PLTT_SIZEOF(1) / 2)));
                  data[1]++;
              }
              if (data[1] == 6)
              {
                  spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_RayquazaOrb as unknown as SpriteTemplate,  120, 88, 15);
                  // MANUAL FIX session 71: decomp = PlaySE(SE_INTRO_BLAST), not m4aSongNumStart.
                  PlaySE(SE_INTRO_BLAST);
                  _gs(rt, spriteId).invisible = true;
                  _gs(rt, spriteId).data[3] = data[4];
                  data[0]++;
                  data[3] = 16;
              }
          }
          else
          {
              data[3]--;
          }
          break;
      case 3:
          if ((data[2] & 1) != 0)
          {
              if (--data[3] != 0)
              {
                  BlendPalette(BG_PLTT_ID(5), 16, data[3], RGB(9, 10, 10));
                  rt.CpuCopy16(INTRO3_RAW_PTR(428), 0, ((5) * 16) + 14, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16(INTRO3_RAW_PTR(428), 0, ((5) * 16) + 8, Math.floor((PLTT_SIZEOF(1) / 2)));
                  rt.CpuCopy16(INTRO3_RAW_PTR(396), 0, ((5) * 16) + 12, Math.floor((PLTT_SIZEOF(1) / 2)));
              }
              else
              {
                  data[0]++;
                  data[3] = 53;
              }
          }
          break;
      case 4:
          if (--data[3] == 0)
          {
              rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_WHITE");
              data[0]++;
          }
          break;
      case 5:
          if (!rt.gPaletteFade.active)
              rt.DestroyTask(taskId);
          break;
      }
};

/** Source: intro.c → Task_BlendLogoIn */
export const Task_BlendLogoIn: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  switch (task.data[0])
      {
      case 0:
      default:
          rt.SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_EFFECT_BLEND
                                     | BLDCNT_TGT2_BG0
                                     | BLDCNT_TGT2_BG1
                                     | BLDCNT_TGT2_BG2
                                     | BLDCNT_TGT2_BG3
                                     | BLDCNT_TGT2_OBJ
                                     | BLDCNT_TGT2_BD);
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, gTitleScreenAlphaBlend[31]);
          rt.SetGpuReg(REG_OFFSET_BLDY, 0);
          task.data[1] = ((gTitleScreenAlphaBlend)?.length ?? 0);
          task.data[0]++;
          break;
      case 1:
          if (task.data[1] != 0)
          {
              let tmp = 0;

              task.data[1]--;tmp = Math.trunc(task.data[1] / 2);
              rt.SetGpuReg(REG_OFFSET_BLDALPHA, gTitleScreenAlphaBlend[tmp]);
          }
          else
          {
              rt.SetGpuReg(REG_OFFSET_BLDALPHA, gTitleScreenAlphaBlend[0]);task.data[1] = Math.trunc(((gTitleScreenAlphaBlend)?.length ?? 0) / 4);
              task.data[0]++;
          }
          break;
      case 2:
          rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
          rt.SetGpuReg(REG_OFFSET_BLDY, 0);
          rt.DestroyTask(taskId);
          break;
      }
};

/** Source: intro.c → Task_BlendLogoOut */
export const Task_BlendLogoOut: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  switch (task.data[0])
      {
      case 0:
      default:
          rt.SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_EFFECT_BLEND
                                     | BLDCNT_TGT2_BG0
                                     | BLDCNT_TGT2_BG1
                                     | BLDCNT_TGT2_BG2
                                     | BLDCNT_TGT2_BG3
                                     | BLDCNT_TGT2_OBJ
                                     | BLDCNT_TGT2_BD);
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, gTitleScreenAlphaBlend[0]);
          rt.SetGpuReg(REG_OFFSET_BLDY, 0);
          task.data[1] = 0;
          task.data[0]++;
          break;
      case 1:
          if (task.data[1] < ((gTitleScreenAlphaBlend)?.length ?? 0) - 2)
          {
              let tmp = 0;

              task.data[1]++;tmp = Math.trunc(task.data[1] / 2);
              rt.SetGpuReg(REG_OFFSET_BLDALPHA, gTitleScreenAlphaBlend[tmp]);
          }
          else
          {
              rt.SetGpuReg(REG_OFFSET_BLDALPHA, gTitleScreenAlphaBlend[31]);task.data[1] = Math.trunc(((gTitleScreenAlphaBlend)?.length ?? 0) / 4);
              task.data[0]++;
          }
          break;
      case 2:
          if (task.data[1] != 0)
          {
              task.data[1]--;
          }
          else
          {
              rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
              rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
              rt.SetGpuReg(REG_OFFSET_BLDY, 0);
              rt.DestroyTask(taskId);
          }
          break;
      }
};

/** Source: intro.c → CB2_InitCopyrightScreenAfterBootup */
export const CB2_InitCopyrightScreenAfterBootup: CB2Callback = (rt) => {
  if (!SetUpCopyrightScreen())
      {
          SetSaveBlocksPointers(GetSaveBlocksPointersBaseOffset());
          ResetMenuAndMonGlobals();
          Save_ResetSaveCounters();
          (LoadGameSave as unknown as (m: number) => void)(SAVE_NORMAL);
          if ((globalThis as any).gSaveFileStatus == SAVE_STATUS_EMPTY || (globalThis as any).gSaveFileStatus == SAVE_STATUS_CORRUPT)
              Sav2_ClearSetDefault();
          SetPokemonCryStereo(gSaveBlock2Ptr.optionsSound);
          InitHeap(gHeap, HEAP_SIZE);
      }
};

/** Source: intro.c → CB2_InitCopyrightScreenAfterTitleScreen */
export const CB2_InitCopyrightScreenAfterTitleScreen: CB2Callback = (rt) => {
  SetUpCopyrightScreen();
};

/** Source: intro.c → CreateGroudonRockSprites (helper) */
export function CreateGroudonRockSprites(taskId: number): number {
  const rt = _getRuntime();
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let i = 0;
      let spriteId = 0;

      for (i = 0; i < ((sGroudonRockData)?.length ?? 0); i++)
      {
          spriteId = _CreateSpriteAtTemplate(rt, gAncientPowerRockSpriteTemplate, sGroudonRockData[i][0], DISPLAY_HEIGHT, i);
          rt.setSpriteCallback(spriteId, SpriteCB_GroudonRocks);
          rt.gba.oam[_gs(rt, spriteId).oamIndex].priority = 0;
          _gs(rt, spriteId).data[1] = i;
          _gs(rt, spriteId).data[5] = taskId;
          rt.StartSpriteAnim(spriteId, sGroudonRockData[i][1]);
      }
  return -1;
}

/** Source: intro.c → CreateKyogreBubbleSprites_Body (helper)
 *  MANUAL FIX: sDelay alias = data[6] (not data[2]). See SpriteCB_KyogreBubbles note. */
export function CreateKyogreBubbleSprites_Body(taskId: number): number {
  const rt = _getRuntime();
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let i = 0;
      let spriteId = 0;

      for (i = 0; i < NUM_BUBBLES_IN_SET; i++)
      {
          spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Bubbles as unknown as SpriteTemplate,
                                  sKyogreBubbleData[i][0],
                                  sKyogreBubbleData[i][1],
                                  i);
          _gs(rt, spriteId).invisible = true;
          _gs(rt, spriteId).data[5] = taskId;
          _gs(rt, spriteId).data[6] = sKyogreBubbleData[i][2];
          _gs(rt, spriteId).data[7] = 64;
      }
  return -1;
}

/** Source: intro.c → CreateKyogreBubbleSprites_Fins (helper)
 *  MANUAL FIX: sDelay alias = data[6] (not data[2]). See SpriteCB_KyogreBubbles note.
 *  Note: decomp default build (no BUGFIX) uses sKyogreBubbleData[i][2] (the "wrong"
 *  delay set per the comment), so we keep that. */
export function CreateKyogreBubbleSprites_Fins(): number {
  const rt = _getRuntime();
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let i = 0;
      let spriteId = 0;

      for (i = 0; i < NUM_BUBBLES_IN_SET; i++)
      {
          spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Bubbles as unknown as SpriteTemplate,
                                  sKyogreBubbleData[i + NUM_BUBBLES_IN_SET][0],
                                  sKyogreBubbleData[i + NUM_BUBBLES_IN_SET][1],
                                  i);
          _gs(rt, spriteId).invisible = true;
          _gs(rt, spriteId).data[6] = sKyogreBubbleData[i][2];
          _gs(rt, spriteId).data[7] = 64;
      }
  return -1;
}

/** Source: intro.c → CreateWaterDrop (helper) */
export function CreateWaterDrop(x: number, y: number, c: number, d: number, e: number, fallImmediately: number): number {
  const rt = _getRuntime();
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let spriteId = 0;
      let oldSpriteId = 0;

       
      spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_WaterDrop as unknown as SpriteTemplate,  x, y, 1);
      _gs(rt, spriteId).data[0] = 0;
      _gs(rt, spriteId).data[7] = 0;
      _gs(rt, spriteId).data[1] = d;
      _gs(rt, spriteId).data[2] = c;
      _gs(rt, spriteId).data[3] = c;
      _gs(rt, spriteId).data[5] = e;
      _gs(rt, spriteId).data[6] = c;
      _gs(rt, spriteId).affineMode = ST_OAM_AFFINE_DOUBLE as 0 | 1 | 2 | 3;
      _gs(rt, spriteId).matrixNum = d;
      (() => { const _ctcv = CalcCenterToCornerVec(0, 2, 2); _gs(rt, spriteId).centerToCornerVecX = _ctcv.centerToCornerVecX; _gs(rt, spriteId).centerToCornerVecY = _ctcv.centerToCornerVecY; })();
      rt.StartSpriteAnim(spriteId, DROP_ANIM_REFLECTION);
      if (!fallImmediately)
          rt.setSpriteCallback(spriteId, SpriteCB_WaterDrop);  
      else
          rt.setSpriteCallback(spriteId, SpriteCB_WaterDropShort);  
      oldSpriteId = spriteId;

       
       
      spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_WaterDrop as unknown as SpriteTemplate,  x, y, 1);
      _gs(rt, spriteId).data[7] = oldSpriteId;
      _gs(rt, spriteId).data[1] = d + 1;
      _gs(rt, spriteId).affineMode = ST_OAM_AFFINE_DOUBLE as 0 | 1 | 2 | 3;
      _gs(rt, spriteId).matrixNum = d + 1;
      (() => { const _ctcv = CalcCenterToCornerVec(0, 2, 2); _gs(rt, spriteId).centerToCornerVecX = _ctcv.centerToCornerVecX; _gs(rt, spriteId).centerToCornerVecY = _ctcv.centerToCornerVecY; })();
      rt.setSpriteCallback(spriteId, SpriteCB_WaterDropHalf);

       
      spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_WaterDrop as unknown as SpriteTemplate,  x, y, 1);
      _gs(rt, spriteId).data[7] = oldSpriteId;
      _gs(rt, spriteId).data[1] = d + 2;
      rt.StartSpriteAnim(spriteId, DROP_ANIM_LOWER_HALF);
      _gs(rt, spriteId).affineMode = ST_OAM_AFFINE_DOUBLE as 0 | 1 | 2 | 3;
      _gs(rt, spriteId).matrixNum = d + 2;
      (() => { const _ctcv = CalcCenterToCornerVec(0, 2, 2); _gs(rt, spriteId).centerToCornerVecX = _ctcv.centerToCornerVecX; _gs(rt, spriteId).centerToCornerVecY = _ctcv.centerToCornerVecY; })();
      rt.setSpriteCallback(spriteId, SpriteCB_WaterDropHalf);

      SetOamMatrix(rt.gba, d, c + 32, 0, 0, c + 32);
      SetOamMatrix(rt.gba, d + 1, c + 32, 0, 0, c + 32);
      SetOamMatrix(rt.gba, d + 2, c + 32, 0, 0, 2 * (c + 32));

      return oldSpriteId;
  return -1;
}

/** Source: intro.c → CreateGameFreakLogoSprites (helper) */
export function CreateGameFreakLogoSprites(x: number, y: number, unused: number): number {
  const rt = _getRuntime();
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let i = 0;
      let spriteId = 0;

       
      for (i = 0; i < NUM_GF_LETTERS; i++)
      {
          spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_GameFreakLetter as unknown as SpriteTemplate,  sGameFreakLetterData[i][1] + x, y - 4, 0);
          _gs(rt, spriteId).data[0] = 0;
          _gs(rt, spriteId).data[7] = sGameFreakLetterStartDelays[i];
          _gs(rt, spriteId).data[2] = i;
          _gs(rt, spriteId).invisible = true;
          _gs(rt, spriteId).matrixNum = i + 12;
          rt.StartSpriteAnim(spriteId, sGameFreakLetterData[i][0]);
          rt.StartSpriteAffineAnim(spriteId, 0);
      }

       
      spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_GameFreakLogo as unknown as SpriteTemplate,  120, y - 6, 0);
      _gs(rt, spriteId).data[0] = 0;
      _gs(rt, spriteId).invisible = true;
      _gs(rt, spriteId).matrixNum = i + 12;
      rt.StartSpriteAffineAnim(spriteId, 1);

      return spriteId;
  return -1;
}

/** ⚠️ Generic patch (post-transpile-patches.mjs) — VBlankCB no-op.
 *  Our runtime calls TransferPlttBuffer automatically if vblankCallback is non-null,
 *  so the scene-side VBlankCB is essentially a "transfer ON" marker. */
const VBlankCB: () => void = () => { /* no-op */ };

// ─── PHASE E2.B — SpriteTemplate intro 1:1 (src/intro.c) ─────────────────────
// Real SpriteTemplate objects consumed by _CreateSpriteAtTemplate(rt, &template, …) game-form,
// replacing the string-catalogue resolution (rt.CreateSpriteFromTemplate('sX')).
// = strict mirror of the decomp `CreateSprite(&sSpriteTemplate_X, …)`.
//  • tileTag/paletteTag = STRINGS = keys under which the intro sheets/palettes are
//    registered (cf. SPRITE_TEMPLATES catalogue; a number would not match — cf. the boulder trap).
//  • oam: shape/size from SPRITE_SHAPE/SPRITE_SIZE, 4bpp→paletteMode 0,
//    affineMode ST_OAM_AFFINE_{OFF=0,DOUBLE=3}, objMode ST_OAM_OBJ_{NORMAL=0,BLEND=1}.
//  • affineAnims: NAME of M3 table ('sAffineAnims_GameFreak') or null (=gDummySpriteAffineAnimTable).
// Defined at the end of the module = all the SpriteCB_* and constants already in scope (zero TDZ);
// the call sites (task/callback bodies) resolve at runtime.

// intro.c:220 — sOamData_Sparkle (16x16, 4bpp, priority 1)
const sOamData_Sparkle = { shape: 0, size: 1, priority: 1, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_Sparkle = [ ANIMCMD_FRAME(0, 2), ANIMCMD_FRAME(4, 2), ANIMCMD_FRAME(8, 2), ANIMCMD_FRAME(12, 2), ANIMCMD_FRAME(16, 2), ANIMCMD_JUMP(0) ];
const sAnims_Sparkle = [ sAnim_Sparkle ];
const sSpriteTemplate_Sparkle = {
  tileTag: 'TAG_SPARKLE', paletteTag: 'TAG_SPARKLE',
  oam: sOamData_Sparkle, anims: sAnims_Sparkle, images: null, affineAnims: null, callback: SpriteCB_Sparkle,
};

// intro.c:288 — sOamData_Volbeat (32x32, 4bpp, priority 1)
const sOamData_Volbeat = { shape: 0, size: 2, priority: 1, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_Volbeat = [ ANIMCMD_FRAME(0, 2), ANIMCMD_FRAME(16, 2), ANIMCMD_JUMP(0) ];
const sAnims_Volbeat = [ sAnim_Volbeat ];
const sSpriteTemplate_Volbeat = {
  tileTag: 'TAG_VOLBEAT', paletteTag: 'TAG_VOLBEAT',
  oam: sOamData_Volbeat, anims: sAnims_Volbeat, images: null, affineAnims: null, callback: SpriteCB_Volbeat,
};

// intro.c:324 — sOamData_Torchic (32x32, 4bpp, priority 1)
const sOamData_Torchic = { shape: 0, size: 2, priority: 1, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_Torchic_Walk = [ ANIMCMD_FRAME(0, 5), ANIMCMD_FRAME(16, 5), ANIMCMD_FRAME(32, 5), ANIMCMD_FRAME(16, 5), ANIMCMD_JUMP(0) ];
const sAnim_Torchic_Run = [ ANIMCMD_FRAME(0, 3), ANIMCMD_FRAME(16, 3), ANIMCMD_FRAME(32, 3), ANIMCMD_FRAME(16, 3), ANIMCMD_JUMP(0) ];
const sAnim_Torchic_Trip = [ ANIMCMD_FRAME(48, 4), ANIMCMD_FRAME(64, 6), ANIMCMD_FRAME(80, 0), ANIMCMD_END ];
const sAnims_Torchic = [ sAnim_Torchic_Walk, sAnim_Torchic_Run, sAnim_Torchic_Trip ];
const sSpriteTemplate_Torchic = {
  tileTag: 'TAG_TORCHIC', paletteTag: 'TAG_TORCHIC',
  oam: sOamData_Torchic, anims: sAnims_Torchic, images: null, affineAnims: null, callback: SpriteCB_Torchic,
};

// intro.c:384 — sOamData_Manectric (64x64, 4bpp, priority 1)
const sOamData_Manectric = { shape: 0, size: 3, priority: 1, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_Manectric = [ ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(64, 4), ANIMCMD_FRAME(128, 4), ANIMCMD_FRAME(192, 4), ANIMCMD_JUMP(0) ];
const sAnims_Manectric = [ sAnim_Manectric ];
const sSpriteTemplate_Manectric = {
  tileTag: 'TAG_MANECTRIC', paletteTag: 'TAG_MANECTRIC',
  oam: sOamData_Manectric, anims: sAnims_Manectric, images: null, affineAnims: null, callback: SpriteCB_Manectric,
};

// intro.c:432 — sOamData_Lightning (32x32, 4bpp, priority 0)
const sOamData_Lightning = { shape: 0, size: 2, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_Lightning_Top = [ ANIMCMD_FRAME(0, 2), ANIMCMD_FRAME(48, 2), ANIMCMD_END ];
const sAnim_Lightning_Middle = [ ANIMCMD_FRAME(16, 2), ANIMCMD_FRAME(64, 2), ANIMCMD_END ];
const sAnim_Lightning_Bottom = [ ANIMCMD_FRAME(32, 2), ANIMCMD_FRAME(80, 2), ANIMCMD_END ];
const sAnims_Lightning = [ sAnim_Lightning_Top, sAnim_Lightning_Middle, sAnim_Lightning_Bottom ];
const sSpriteTemplate_Lightning = {
  tileTag: 'TAG_LIGHTNING', paletteTag: 'TAG_LIGHTNING',
  oam: sOamData_Lightning, anims: sAnims_Lightning, images: null, affineAnims: null, callback: SpriteCB_Lightning,
};

// intro.c:523 — sOamData_Bubbles (16x32, 4bpp, priority 0)
const sOamData_Bubbles = { shape: 2, size: 2, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_Bubbles = [ ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(8, 4), ANIMCMD_FRAME(16, 4), ANIMCMD_FRAME(24, 4), ANIMCMD_FRAME(32, 4), ANIMCMD_END ];
const sAnims_Bubbles = [ sAnim_Bubbles ];
const sSpriteTemplate_Bubbles = {
  tileTag: 'TAG_BUBBLES', paletteTag: 'TAG_BUBBLES',
  oam: sOamData_Bubbles, anims: sAnims_Bubbles, images: null, affineAnims: null, callback: SpriteCB_KyogreBubbles,
};

// intro.c:562 — sOamData_WaterDrop (32x32, 4bpp, priority 0) ; 4 anims (upper/lower/reflection/ripple)
const sOamData_WaterDrop = { shape: 0, size: 2, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_WaterDrop_UpperHalf = [ ANIMCMD_FRAME(16, 8), ANIMCMD_END ];
const sAnim_WaterDrop_LowerHalf = [ ANIMCMD_FRAME(24, 8), ANIMCMD_END ];
const sAnim_WaterDrop_Reflection = [ ANIMCMD_FRAME(0, 8), ANIMCMD_END ];
const sAnim_WaterDrop_Ripple = [ ANIMCMD_FRAME(48, 8), ANIMCMD_END ];
const sAnims_WaterDrop = [ sAnim_WaterDrop_UpperHalf, sAnim_WaterDrop_LowerHalf, sAnim_WaterDrop_Reflection, sAnim_WaterDrop_Ripple ];
const sSpriteTemplate_WaterDrop = {
  tileTag: 'GFXTAG_DROPS_LOGO', paletteTag: 'PALTAG_DROPS',
  oam: sOamData_WaterDrop, anims: sAnims_WaterDrop, images: null, affineAnims: null, callback: SpriteCB_WaterDrop,
};

// intro.c — affine anims of the GameFreak logo (sAffineAnims_GameFreak). Relocated from the auto
// registry in sprite-system.ts to the EXTRA registry (decomp-data dissolution: sprite-system.ts
// loses SPRITE_AFFINE_ANIMS/TABLES). getAffineAnim('sAffineAnims_GameFreak') reads them here.
registerAffineAnim('sAffineAnim_GameFreak_Small', { frames: [{ xScale: 128, yScale: 128, rotation: 0, duration: 0 }], terminator: 'END' });
registerAffineAnim('sAffineAnim_GameFreak_GrowAndShrink', { frames: [{ xScale: 128, yScale: 128, rotation: 0, duration: 0 }, { xScale: 16, yScale: 16, rotation: 0, duration: 16 }, { xScale: -16, yScale: -16, rotation: 0, duration: 8 }], terminator: 'END' });
registerAffineAnim('sAffineAnim_GameFreak_GrowBig', { frames: [{ xScale: 256, yScale: 256, rotation: 0, duration: 0 }, { xScale: 8, yScale: 8, rotation: 0, duration: 48 }], terminator: 'END' });
registerAffineAnim('sAffineAnim_GameFreak_GrowMedium', { frames: [{ xScale: 256, yScale: 256, rotation: 0, duration: 0 }, { xScale: 2, yScale: 2, rotation: 0, duration: 48 }], terminator: 'END' });
registerAffineAnimTable('sAffineAnims_GameFreak', { affineAnims: ['sAffineAnim_GameFreak_Small', 'sAffineAnim_GameFreak_GrowAndShrink', 'sAffineAnim_GameFreak_GrowBig', 'sAffineAnim_GameFreak_GrowMedium'] });

// intro.c:664 — sOamData_GameFreakLetter (16x16, 4bpp, AFFINE_DOUBLE, priority 0) ; 7 anims G/A/M/E/F/R/K
const sOamData_GameFreakLetter = { shape: 0, size: 1, priority: 0, paletteNum: 0, affineMode: 3, paletteMode: 0, objMode: 0 };
const sAnim_GameFreakLetter_G = [ ANIMCMD_FRAME(80, 8), ANIMCMD_END ];
const sAnim_GameFreakLetter_A = [ ANIMCMD_FRAME(84, 8), ANIMCMD_END ];
const sAnim_GameFreakLetter_M = [ ANIMCMD_FRAME(88, 8), ANIMCMD_END ];
const sAnim_GameFreakLetter_E = [ ANIMCMD_FRAME(92, 8), ANIMCMD_END ];
const sAnim_GameFreakLetter_F = [ ANIMCMD_FRAME(96, 8), ANIMCMD_END ];
const sAnim_GameFreakLetter_R = [ ANIMCMD_FRAME(100, 8), ANIMCMD_END ];
const sAnim_GameFreakLetter_K = [ ANIMCMD_FRAME(104, 8), ANIMCMD_END ];
const sAnims_GameFreakLetter = [
  sAnim_GameFreakLetter_G, sAnim_GameFreakLetter_A, sAnim_GameFreakLetter_M, sAnim_GameFreakLetter_E,
  sAnim_GameFreakLetter_F, sAnim_GameFreakLetter_R, sAnim_GameFreakLetter_K,
];
const sSpriteTemplate_GameFreakLetter = {
  tileTag: 'GFXTAG_DROPS_LOGO', paletteTag: 'PALTAG_LOGO',
  oam: sOamData_GameFreakLetter, anims: sAnims_GameFreakLetter, images: null,
  affineAnims: 'sAffineAnims_GameFreak', callback: SpriteCB_LogoLetter,
};

// intro.c:696 — sOamData_GameFreakLogo (32x64, 4bpp, AFFINE_DOUBLE, OBJ_BLEND, priority 0)
const sOamData_GameFreakLogo = { shape: 2, size: 3, priority: 0, paletteNum: 0, affineMode: 3, paletteMode: 0, objMode: 1 };
const sAnim_GameFreakLogo = [ ANIMCMD_FRAME(128, 8), ANIMCMD_END ];
const sAnims_GameFreakLogo = [ sAnim_GameFreakLogo ];
const sSpriteTemplate_GameFreakLogo = {
  tileTag: 'GFXTAG_DROPS_LOGO', paletteTag: 'PALTAG_LOGO',
  oam: sOamData_GameFreakLogo, anims: sAnims_GameFreakLogo, images: null,
  affineAnims: 'sAffineAnims_GameFreak', callback: SpriteCB_GameFreakLogo,
};

// intro.c:935 — sOamData_FlygonSilhouette (64x32, 4bpp, priority 0)
const sOamData_FlygonSilhouette = { shape: 1, size: 3, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_FlygonSilhouette = [ ANIMCMD_FRAME(0, 10), ANIMCMD_JUMP(0) ];
const sAnims_FlygonSilhouette = [ sAnim_FlygonSilhouette ];
const sSpriteTemplate_FlygonSilhouette = {
  tileTag: 'TAG_FLYGON_SILHOUETTE', paletteTag: 'TAG_FLYGON_SILHOUETTE',
  oam: sOamData_FlygonSilhouette, anims: sAnims_FlygonSilhouette, images: null, affineAnims: null, callback: SpriteCB_FlygonSilhouette,
};

// intro.c:987 — sOamData_RayquazaOrb (64x64, 4bpp, priority 0)
const sOamData_RayquazaOrb = { shape: 0, size: 3, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0 };
const sAnim_RayquazaOrb = [ ANIMCMD_FRAME(16, 8), ANIMCMD_END ];
const sAnims_RayquazaOrb = [ sAnim_RayquazaOrb ];
const sSpriteTemplate_RayquazaOrb = {
  tileTag: 'TAG_RAYQUAZA_ORB', paletteTag: 'TAG_RAYQUAZA_ORB',
  oam: sOamData_RayquazaOrb, anims: sAnims_RayquazaOrb, images: null, affineAnims: null, callback: SpriteCB_RayquazaOrb,
};
