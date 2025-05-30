// src/title_screen.ts — 1:1 mirror of `src/title_screen.c` (pokeemerald).
//
// Dissolved from the former `decomp-data/src/title_screen-callbacks-auto.ts` (@ts-nocheck,
// auto-transpiled) → relocated to its 1:1 home file + TYPED (relocate + retype; self-contained
// file: CB2_InitTitleScreen + Task_TitleScreenPhase* + SpriteCB_* +
// helpers CreatePressStartBanner/CreateCopyrightBanner). The bare GBA constants
// (resolved via globalThis under @ts-nocheck) are now imported (block
// io_reg/decomp-runtime/palette below).
/* eslint-disable */

import type { DecompRuntime, DecompSprite, DecompTask } from '../harness/runtime/decomp-runtime';
import { ResetSpriteData, DestroySprite, _CreateSpriteAtTemplate, ANIMCMD_FRAME, ANIMCMD_END, type SpriteTemplate } from './sprite';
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
// ─── title_screen.c #define constants 1:1 (ex-`decomp-data/title-screen-data`,
//     auto-extracted, dissolved: home file 1:1 = the #defines of title_screen.c). ──
const VERSION_BANNER_RIGHT_TILEOFFSET = 64;  // title_screen.c:32
const VERSION_BANNER_LEFT_X = 98;            // :33
const VERSION_BANNER_RIGHT_X = 162;          // :34
const VERSION_BANNER_Y = 2;                  // pokeemerald/src/title_screen.c:35
const VERSION_BANNER_Y_GOAL = 66;            // pokeemerald/src/title_screen.c:36
const START_BANNER_X = 128;                  // :39
const NUM_PRESS_START_FRAMES = 5;            // :268
const NUM_COPYRIGHT_FRAMES = 5;              // :269
const SHINE_SPEED = 4;                       // :464
import { CanResetRTC, DmaFill16, DmaFill32, EnableInterrupts, FadeOutBGM, INTR_FLAG_VBLANK, JOY_HELD, JOY_NEW, LZ77UnCompVram, LoadCompressedSpriteSheet, LoadPalette, LoadSpritePalette, OAM, OAM_SIZE, PLTT, PLTT_SIZE, PanFadeAndZoomScreen, REG_OFFSET_BG2X_H, REG_OFFSET_BG2X_L, REG_OFFSET_BG2Y_H, REG_OFFSET_BG2Y_L, ResetPaletteFade, ResetTasks, ScanlineEffect_InitWave, ScanlineEffect_Stop, StartPokemonLogoShine, TransferPlttBuffer, UpdateLegendaryMarkingColor, UpdatePaletteFade, VRAM, VRAM_SIZE, WININ_WIN0_BG_ALL, WININ_WIN0_OBJ, WININ_WIN1_BG_ALL, WININ_WIN1_OBJ, WINOUT_WIN01_BG_ALL, WINOUT_WIN01_OBJ, WINOUT_WINOBJ_ALL, getRuntime, gMPlayInfo_BGM, gMain, gTitleScreenAlphaBlend, gTitleScreenBgPalettes, gTitleScreenCloudsTilemap, gTitleScreenEmeraldVersionPal, gTitleScreenPokemonLogoGfx, gTitleScreenPokemonLogoTilemap, m4aMPlayAllStop, m4aSongNumStart, sSpritePalette_PressStart, sTitleScreenCloudsGfx, sTitleScreenRayquazaGfx, sTitleScreenRayquazaTilemap } from '../harness/runtime/decomp-globals';
// CB2_InitMainMenu merged into src/main_menu.ts (ex-main_menu-callbacks-auto, dissolved).
import { CB2_InitMainMenu } from './main_menu';
import { CB2_InitCopyrightScreenAfterTitleScreen } from '../harness/boot/copyright-boot';
// GBA constants (ex-bare globalThis under @ts-nocheck) — home files io_reg.h / decomp-runtime / palette.
import {
  BGCNT_16COLOR, BGCNT_256COLOR, BGCNT_AFF256x256, BGCNT_TXT256x256,
  DISPCNT_BG0_ON, DISPCNT_BG1_ON, DISPCNT_BG2_ON, DISPCNT_MODE_1,
  DISPCNT_OBJ_1D_MAP, DISPCNT_OBJ_ON, DISPCNT_WIN0_ON,
  REG_OFFSET_BG0CNT, REG_OFFSET_BG0HOFS, REG_OFFSET_BG0VOFS,
  REG_OFFSET_BG1CNT, REG_OFFSET_BG1HOFS, REG_OFFSET_BG1VOFS,
  REG_OFFSET_BG2CNT, REG_OFFSET_BG2HOFS, REG_OFFSET_BG2VOFS,
  REG_OFFSET_BLDALPHA, REG_OFFSET_BLDCNT, REG_OFFSET_BLDY, REG_OFFSET_DISPCNT,
  REG_OFFSET_WIN0H, REG_OFFSET_WIN0V, REG_OFFSET_WIN1H, REG_OFFSET_WIN1V,
  REG_OFFSET_WININ, REG_OFFSET_WINOUT,
} from '../include/gba/io_reg';
import {
  BGCNT_CHARBASE, BGCNT_PRIORITY, BGCNT_SCREENBASE, BG_CHAR_ADDR, BG_SCREEN_ADDR,
  BLDCNT_EFFECT_BLEND, BLDCNT_TGT1_BG1, BLDCNT_TGT1_BG2, BLDCNT_TGT1_OBJ,
  BLDCNT_TGT2_BD, BLDCNT_TGT2_BG0, DISPLAY_HEIGHT, DISPLAY_WIDTH,
} from '../harness/runtime/decomp-runtime';
import { BG_PLTT_ID, OBJ_PLTT_ID } from './palette';
// ─── title_screen.c sprite sheets 1:1 (ex-`sprite-system-flat`, auto-aggregate
//     dissolved: home file 1:1 = title_screen.c). Established repr. of the loaders. ──
/** 1:1 decomp title_screen.c:355 `sPokemonLogoShineSpriteSheet`. */
const sPokemonLogoShineSpriteSheet: { data: string, size: number, tag: string | number } = {
  data: 'sTitleScreenLogoShineGfx', size: 0x800, tag: 'TAG_LOGO_SHINE',
};
/** 1:1 decomp title_screen.c:189 `sSpriteSheet_EmeraldVersion`. */
const sSpriteSheet_EmeraldVersion: { data: string, size: number, tag: string | number } = {
  data: 'gTitleScreenEmeraldVersionGfx', size: 0x1000, tag: 'TAG_VERSION',
};
/** 1:1 decomp title_screen.c:297 `sSpriteSheet_PressStart`. */
const sSpriteSheet_PressStart: { data: string, size: number, tag: string | number } = {
  data: 'gTitleScreenPressStartGfx', size: 0x520, tag: 'TAG_PRESS_START_COPYRIGHT',
};
// Constants resolved from decomp #defines / enums / TS data modules :
const A_B_START_SELECT = 15;
const A_BUTTON = 1;
const BERRY_UPDATE_BUTTON_COMBO = 6;
const BLDCNT_EFFECT_LIGHTEN = 128;
const BLDCNT_TGT2_ALL = 16128;
const CLEAR_SAVE_BUTTON_COMBO = 70;
const DISPCNT_OBJWIN_ON = 32768;
const MUS_TITLE = 413;
const RESET_RTC_BUTTON_COMBO = 38;
const SCANLINE_EFFECT_REG_BG1HOFS = 4;
const SHINE_MODE_DOUBLE = 1;
const SHINE_MODE_SINGLE = 2;
const SHINE_MODE_SINGLE_NO_BG_COLOR = 0;
const START_BUTTON = 8;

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

/** Source: title_screen.c → SpriteCB_VersionBannerLeft */
export const SpriteCB_VersionBannerLeft: SpriteCallback = (sprite, rt) => {
  if (_gt(rt, sprite.data[1]).data[1])
      {
          // MANUAL FIX session 81: write sprite.objMode (= our source of truth,
          // syncSpritesToOam propagates). The direct write to rt.gba.oam[].objMode
          // was overwritten by the sync at the next frame → the EMERALD logo stayed in
          // OBJ_BLEND (semi-transparent instead of opaque).
          sprite.objMode = ST_OAM_OBJ_NORMAL as 0 | 1 | 2;
          rt.gba.oam[sprite.oamIndex].objMode = ST_OAM_OBJ_NORMAL;
          sprite.y = VERSION_BANNER_Y_GOAL;
      }
      else
      {
          if (sprite.y != VERSION_BANNER_Y_GOAL)
              sprite.y++;
          if (sprite.data[0] != 0)
              sprite.data[0]--;
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, gTitleScreenAlphaBlend[sprite.data[0]]);
      }
};

/** Source: title_screen.c → SpriteCB_VersionBannerRight */
export const SpriteCB_VersionBannerRight: SpriteCallback = (sprite, rt) => {
  if (_gt(rt, sprite.data[1]).data[1])
      {
          // MANUAL FIX session 81: cf SpriteCB_VersionBannerLeft.
          sprite.objMode = ST_OAM_OBJ_NORMAL as 0 | 1 | 2;
          rt.gba.oam[sprite.oamIndex].objMode = ST_OAM_OBJ_NORMAL;
          sprite.y = VERSION_BANNER_Y_GOAL;
      }
      else
      {
          if (sprite.y != VERSION_BANNER_Y_GOAL)
              sprite.y++;
      }
};

// ─── PHASE E2.B — real SpriteTemplate 1:1 decomp (title_screen.c:111-187) ──────
// Convergence: these objects replace the string-catalogue indirection +
// `rt.CreateSpriteFromTemplate('sVersionBanner…')`. CreateSprite (game/sprite.ts =
// 1:1 decomp `CreateSprite`) consumes the SpriteTemplate directly. tileTag/paletteTag =
// string 'TAG_VERSION' (substrate M3: the EmeraldVersion sheet is registered under this
// key, cf. _tagToU16/GetSpriteTileStartByTag). affineAnims=null = gDummySpriteAffineAnimTable.
// shape 1/size 3 = SPRITE_SHAPE/SPRITE_SIZE(64x32); paletteMode 1 = ST_OAM_8BPP.
const sVersionBannerLeftOamData = {
  shape: 1, size: 3, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 1, objMode: 0,
};
const sVersionBannerRightOamData = {
  shape: 1, size: 3, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 1, objMode: 0,
};
const sVersionBannerLeftAnimSequence = [ ANIMCMD_FRAME(0, 30), ANIMCMD_END ];
const sVersionBannerRightAnimSequence = [ ANIMCMD_FRAME(VERSION_BANNER_RIGHT_TILEOFFSET, 30), ANIMCMD_END ];
const sVersionBannerLeftAnimTable = [ sVersionBannerLeftAnimSequence ];
const sVersionBannerRightAnimTable = [ sVersionBannerRightAnimSequence ];
const sVersionBannerLeftSpriteTemplate = {
  tileTag: 'TAG_VERSION', paletteTag: 'TAG_VERSION',
  oam: sVersionBannerLeftOamData,
  anims: sVersionBannerLeftAnimTable,
  images: null,
  affineAnims: null,
  callback: SpriteCB_VersionBannerLeft,
};
const sVersionBannerRightSpriteTemplate = {
  tileTag: 'TAG_VERSION', paletteTag: 'TAG_VERSION',
  oam: sVersionBannerRightOamData,
  anims: sVersionBannerRightAnimTable,
  images: null,
  affineAnims: null,
  callback: SpriteCB_VersionBannerRight,
};

/** Source: title_screen.c → SpriteCB_PressStartCopyrightBanner */
export const SpriteCB_PressStartCopyrightBanner: SpriteCallback = (sprite, rt) => {
  if (sprite.data[0] == 1)
      {
           
          if (++sprite.data[1] & 16)
              sprite.invisible = false;
          else
              sprite.invisible = true;
      }
      else
      {
          sprite.invisible = false;
      }
};

// ─── PHASE E2.B — SpriteTemplate press-start/copyright 1:1 (title_screen.c:199-295) ──
// 5 segments 32x8 each for « PRESS START » (frames 0-4) + 5 for the copyright (5-9);
// each segment = one sprite with this template, its frame chosen by StartSpriteAnim(id, n).
// 4bpp (paletteMode 0); palette registered by tag (LoadSpritePalette) → paletteTag resolves
// the real slot. shape 1/size 1 = SPRITE_SHAPE/SIZE(32x8).
const sOamData_CopyrightBanner = {
  shape: 1, size: 1, priority: 0, paletteNum: 0, affineMode: 0, paletteMode: 0, objMode: 0,
};
const sAnim_PressStart_0 = [ ANIMCMD_FRAME(1, 4), ANIMCMD_END ];
const sAnim_PressStart_1 = [ ANIMCMD_FRAME(5, 4), ANIMCMD_END ];
const sAnim_PressStart_2 = [ ANIMCMD_FRAME(9, 4), ANIMCMD_END ];
const sAnim_PressStart_3 = [ ANIMCMD_FRAME(13, 4), ANIMCMD_END ];
const sAnim_PressStart_4 = [ ANIMCMD_FRAME(17, 4), ANIMCMD_END ];
const sAnim_Copyright_0 = [ ANIMCMD_FRAME(21, 4), ANIMCMD_END ];
const sAnim_Copyright_1 = [ ANIMCMD_FRAME(25, 4), ANIMCMD_END ];
const sAnim_Copyright_2 = [ ANIMCMD_FRAME(29, 4), ANIMCMD_END ];
const sAnim_Copyright_3 = [ ANIMCMD_FRAME(33, 4), ANIMCMD_END ];
const sAnim_Copyright_4 = [ ANIMCMD_FRAME(37, 4), ANIMCMD_END ];
const sStartCopyrightBannerAnimTable = [
  sAnim_PressStart_0, sAnim_PressStart_1, sAnim_PressStart_2, sAnim_PressStart_3, sAnim_PressStart_4,
  sAnim_Copyright_0, sAnim_Copyright_1, sAnim_Copyright_2, sAnim_Copyright_3, sAnim_Copyright_4,
];
const sStartCopyrightBannerSpriteTemplate = {
  tileTag: 'TAG_PRESS_START_COPYRIGHT', paletteTag: 'TAG_PRESS_START_COPYRIGHT',
  oam: sOamData_CopyrightBanner,
  anims: sStartCopyrightBannerAnimTable,
  images: null,
  affineAnims: null,
  callback: SpriteCB_PressStartCopyrightBanner,
};

/** Source: title_screen.c → SpriteCB_PokemonLogoShine */
export const SpriteCB_PokemonLogoShine: SpriteCallback = (sprite, rt) => {
  if (sprite.x < DISPLAY_WIDTH + 32)
      {
           
           
          if (sprite.data[0] != SHINE_MODE_SINGLE_NO_BG_COLOR)
          {
              let backgroundColor = 0;

              if (sprite.x < DISPLAY_WIDTH / 2)
              {
                   
                  if (sprite.data[1] < 31)
                      sprite.data[1]++;
                  if (sprite.data[1] < 31)
                      sprite.data[1]++;
              }
              else
              {
                   
                  if (sprite.data[1] != 0)
                      sprite.data[1]--;
                  if (sprite.data[1] != 0)
                      sprite.data[1]--;
              }

              backgroundColor = RGB(sprite.data[1], sprite.data[1], sprite.data[1]);

               
               
              if (sprite.x == DISPLAY_WIDTH / 2 + (3 * SHINE_SPEED)
               || sprite.x == DISPLAY_WIDTH / 2 + (4 * SHINE_SPEED)
               || sprite.x == DISPLAY_WIDTH / 2 + (5 * SHINE_SPEED)
               || sprite.x == DISPLAY_WIDTH / 2 + (6 * SHINE_SPEED))
                  rt.gPlttBufferFaded.set(0, RGB(24, 31, 12));
              else
                  rt.gPlttBufferFaded.set(0, backgroundColor);
          }

          sprite.x += SHINE_SPEED;
      }
      else
      {
           
          rt.gPlttBufferFaded.set(0, RGB_BLACK);
          DestroySprite(sprite.spriteId);
      }
};

/** Source: title_screen.c → SpriteCB_PokemonLogoShine_Fast */
export const SpriteCB_PokemonLogoShine_Fast: SpriteCallback = (sprite, rt) => {
  if (sprite.x < DISPLAY_WIDTH + 32)
          sprite.x += SHINE_SPEED * 2;
      else
          DestroySprite(sprite.spriteId);
};

/** Source: title_screen.c → Task_TitleScreenPhase1 */
export const Task_TitleScreenPhase1: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  if (JOY_NEW(A_B_START_SELECT) || task.data[1])
      {
          task.data[1] = 1;
          task.data[0] = 0;
      }

      if (task.data[0] != 0)
      {
          let frameNum = task.data[0];
          if (frameNum == 176)
              StartPokemonLogoShine(SHINE_MODE_DOUBLE);
          else if (frameNum == 64)
              StartPokemonLogoShine(SHINE_MODE_SINGLE);

          task.data[0]--;
      }
      else
      {
          let spriteId = 0;

          // MANUAL FIX session 81: 1:1 decomp title_screen.c:709 — DISPCNT
          // = BG2+OBJ only. The transpiler had expanded it to BG0+BG1+BG2+BG3
          // by mistake → Rayquaza (BG0) + Clouds (BG1) visible too early
          // during the descent of the EMERALD banner (= should be a black BG).
          rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_1 | DISPCNT_OBJ_1D_MAP | DISPCNT_BG2_ON | DISPCNT_OBJ_ON);
          rt.SetGpuReg(REG_OFFSET_WININ, 0);
          rt.SetGpuReg(REG_OFFSET_WINOUT, 0);
          rt.SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT1_OBJ | BLDCNT_EFFECT_BLEND | BLDCNT_TGT2_ALL);
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(16, 0));
          rt.SetGpuReg(REG_OFFSET_BLDY, 0);

           
          spriteId = _CreateSpriteAtTemplate(rt, sVersionBannerLeftSpriteTemplate as unknown as SpriteTemplate, VERSION_BANNER_LEFT_X, VERSION_BANNER_Y, 0);
          _gs(rt, spriteId).data[0] = ((gTitleScreenAlphaBlend)?.length ?? 0);
          _gs(rt, spriteId).data[1] = taskId;

           
          spriteId = _CreateSpriteAtTemplate(rt, sVersionBannerRightSpriteTemplate as unknown as SpriteTemplate, VERSION_BANNER_RIGHT_X, VERSION_BANNER_Y, 0);
          _gs(rt, spriteId).data[1] = taskId;

          task.data[0] = 144;
          task.func = (t) => Task_TitleScreenPhase2(t, rt);
      }
};

/** Source: title_screen.c → Task_TitleScreenPhase2 */
export const Task_TitleScreenPhase2: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  let yPos = 0;
       
      if (JOY_NEW(A_B_START_SELECT) || task.data[1])
      {
          task.data[1] = 1;
          task.data[0] = 0;
      }

      if (task.data[0] != 0)
      {
          task.data[0]--;
      }
      else
      {
          task.data[1] = 1;
          rt.SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT1_BG1 | BLDCNT_EFFECT_BLEND | BLDCNT_TGT2_BG0 | BLDCNT_TGT2_BD);
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, BLDALPHA_BLEND(6, 15));
          rt.SetGpuReg(REG_OFFSET_BLDY, 0);
          rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_1
                                      | DISPCNT_OBJ_1D_MAP
                                      | DISPCNT_BG0_ON
                                      | DISPCNT_BG1_ON
                                      | DISPCNT_BG2_ON
                                      | DISPCNT_OBJ_ON);
          CreatePressStartBanner(rt, START_BANNER_X, 108);
          CreateCopyrightBanner(rt, START_BANNER_X, 148);
          task.data[4] = 0;
          task.func = (t) => Task_TitleScreenPhase3(t, rt);
      }

      if (!(task.data[0] & 3) && task.data[2] != 0)
          task.data[2]++;
      if (!(task.data[0] & 1) && task.data[3] != 0)
          task.data[3]++;

      // Decomp: `u32 yPos` → multiplies as unsigned 32-bit. For data[3]=-32 → yPos
      // = 0xFFFFE000 (u32 cast). yPos/0x10000 (unsigned) = 0xFFFF (= sign-extend
      // for BG2Y_H 12-bit signed). In TS we force unsigned via `>>> 0`.
      yPos = (task.data[3] * 256) >>> 0;
      rt.SetGpuReg(REG_OFFSET_BG2Y_L, yPos & 0xFFFF);
      rt.SetGpuReg(REG_OFFSET_BG2Y_H, (yPos >>> 16) & 0xFFFF);

      task.data[5] = 15;  
      task.data[6] = 6;
};

/** Source: title_screen.c → Task_TitleScreenPhase3 */
export const Task_TitleScreenPhase3: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  const newKeys = rt.gMain.newKeys;
  if ((JOY_NEW(A_BUTTON)) || (JOY_NEW(START_BUTTON)))
      {
          FadeOutBGM(4);
          rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_WHITEALPHA");
          rt.SetMainCallback2(CB2_GoToMainMenu);
      }
      else if (JOY_HELD(CLEAR_SAVE_BUTTON_COMBO) == CLEAR_SAVE_BUTTON_COMBO)
      {
          rt.SetMainCallback2(CB2_GoToClearSaveDataScreen);
      }
      else if (JOY_HELD(RESET_RTC_BUTTON_COMBO) == RESET_RTC_BUTTON_COMBO
        && CanResetRTC() == true)
      {
          FadeOutBGM(4);
          rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_BLACK");
          rt.SetMainCallback2(CB2_GoToResetRtcScreen);
      }
      else if (JOY_HELD(BERRY_UPDATE_BUTTON_COMBO) == BERRY_UPDATE_BUTTON_COMBO)
      {
          FadeOutBGM(4);
          rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_BLACK");
          rt.SetMainCallback2(CB2_GoToBerryFixScreen);
      }
      else
      {
          rt.SetGpuReg(REG_OFFSET_BG2Y_L, 0);
          rt.SetGpuReg(REG_OFFSET_BG2Y_H, 0);
          if (++task.data[0] & 1)
          {
              task.data[4]++;(globalThis as any).gBattle_BG1_Y = Math.trunc(task.data[4] / 2);
              (globalThis as any).gBattle_BG1_X = 0;
          }
          UpdateLegendaryMarkingColor(task.data[0]);
          if ((gMPlayInfo_BGM.status & 0xFFFF) == 0)
          {
              // 1:1 decomp title_screen.c:818-822 demo loop. The task is not
              // destroyed: the runtime no longer calls runTasks() during the CB2
              // transitions (= only the MainCB2* do), so Phase3 does not
              // retrigger after the SetMainCallback2 (= exact decomp match).
              rt.BeginNormalPaletteFade("PALETTES_ALL", 0, 0, 16, "RGB_WHITEALPHA");
              rt.SetMainCallback2(CB2_GoToCopyrightScreen);
          }
      }
};

/** Source: title_screen.c → MainCB2 */
export const MainCB2: CB2Callback = (_rt) => {
  // NOTE: In our architecture tickFixed already does runTasks + runSpriteCallbacks
  // + syncSpritesToOam + UpdatePaletteFade. The original GBA MainCB2 drives the
  // main loop; ours is centralized in DecompRuntime.tickFixed. Keep this no-op
  // to avoid double-execution when CB2_InitTitleScreen sets callback2 = MainCB2.
};

/** Source: title_screen.c → VBlankCB */
export const VBlankCB: () => void = () => {
    // ScanlineEffect_InitHBlankDmaTransfer(); // TODO Phase 3+
    // LoadOam(); // already done by syncSpritesToOam in tickFixed
    // ProcessSpriteCopyRequests(); // TODO Phase 3+
    TransferPlttBuffer();
    // 1:1 decomp title_screen.c:569 — makes the clouds (BG1) rise vertically
    // every 2 frames via tBg1Y/2 incremented in Phase 3.
    const bg1y = (globalThis as any).gBattle_BG1_Y ?? 0;
    getRuntime().SetGpuReg(0x16, bg1y & 0x1FF);  // REG_OFFSET_BG1VOFS = 0x016
};

/** Source: title_screen.c → CB2_InitTitleScreen */
export const CB2_InitTitleScreen: CB2Callback = (rt) => {
  switch (gMain.state)
      {
      default:
      case 0:
          rt.SetVBlankCallback(VBlankCB);
          rt.SetGpuReg(REG_OFFSET_BLDCNT, 0);
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
          rt.SetGpuReg(REG_OFFSET_BLDY, 0);
          /* deref-write skipped: (PLTT) = */ void 0 ;// RGB_WHITE;
          rt.SetGpuReg(REG_OFFSET_DISPCNT, 0);
          rt.SetGpuReg(REG_OFFSET_BG2CNT, 0);
          rt.SetGpuReg(REG_OFFSET_BG1CNT, 0);
          rt.SetGpuReg(REG_OFFSET_BG0CNT, 0);
          rt.SetGpuReg(REG_OFFSET_BG2HOFS, 0);
          rt.SetGpuReg(REG_OFFSET_BG2VOFS, 0);
          rt.SetGpuReg(REG_OFFSET_BG1HOFS, 0);
          rt.SetGpuReg(REG_OFFSET_BG1VOFS, 0);
          rt.SetGpuReg(REG_OFFSET_BG0HOFS, 0);
          rt.SetGpuReg(REG_OFFSET_BG0VOFS, 0);
          DmaFill16(3, 0, VRAM, VRAM_SIZE);
          DmaFill32(3, 0, OAM, OAM_SIZE);
          DmaFill16(3, 0, (PLTT + 2), PLTT_SIZE - 2);
          ResetPaletteFade();
          gMain.state = 1;
          break;
      case 1:
           
          LZ77UnCompVram(gTitleScreenPokemonLogoGfx, (BG_CHAR_ADDR(0)));
          LZ77UnCompVram(gTitleScreenPokemonLogoTilemap, (BG_SCREEN_ADDR(9)));
          LoadPalette(gTitleScreenBgPalettes, BG_PLTT_ID(0), 15 * PLTT_SIZE_4BPP);
           
          LZ77UnCompVram(sTitleScreenRayquazaGfx, (BG_CHAR_ADDR(2)));
          LZ77UnCompVram(sTitleScreenRayquazaTilemap, (BG_SCREEN_ADDR(26)));
           
          LZ77UnCompVram(sTitleScreenCloudsGfx, (BG_CHAR_ADDR(3)));
          LZ77UnCompVram(gTitleScreenCloudsTilemap, (BG_SCREEN_ADDR(27)));
          ScanlineEffect_Stop();
          ResetTasks();
          ResetSpriteData();
          FreeAllSpritePalettes();
          (globalThis as any).gReservedSpritePaletteCount = 9;
          LoadCompressedSpriteSheet(sSpriteSheet_EmeraldVersion);
          LoadCompressedSpriteSheet(sSpriteSheet_PressStart);
          LoadCompressedSpriteSheet(sPokemonLogoShineSpriteSheet);
          LoadPalette(gTitleScreenEmeraldVersionPal, OBJ_PLTT_ID(0), PLTT_SIZE_4BPP);
          LoadSpritePalette(sSpritePalette_PressStart[0]);
          gMain.state = 2;
          break;
      case 2:
      {
          let taskId = rt.CreateTask((t) => Task_TitleScreenPhase1(t, rt), 0);
          const task = rt.gTasks[taskId]!;
          task.data[0] = 256;
          task.data[1] = 0;
          task.data[2] = -16;
          task.data[3] = -32;
          gMain.state = 3;
          break;
      }
      case 3:
          rt.BeginNormalPaletteFade("PALETTES_ALL", 1, 16, 0, "RGB_WHITEALPHA");
          rt.SetVBlankCallback(VBlankCB);
          gMain.state = 4;
          break;
      case 4:
          PanFadeAndZoomScreen(DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2, 0x100, 0);
          rt.SetGpuReg(REG_OFFSET_BG2X_L, -29 * 256);
          rt.SetGpuReg(REG_OFFSET_BG2X_H, -1);
          rt.SetGpuReg(REG_OFFSET_BG2Y_L, -32 * 256);
          rt.SetGpuReg(REG_OFFSET_BG2Y_H, -1);
          rt.SetGpuReg(REG_OFFSET_WIN0H, 0);
          rt.SetGpuReg(REG_OFFSET_WIN0V, 0);
          rt.SetGpuReg(REG_OFFSET_WIN1H, 0);
          rt.SetGpuReg(REG_OFFSET_WIN1V, 0);
          rt.SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_BG_ALL | WININ_WIN0_OBJ | WININ_WIN1_BG_ALL | WININ_WIN1_OBJ);
          rt.SetGpuReg(REG_OFFSET_WINOUT, WINOUT_WIN01_BG_ALL | WINOUT_WIN01_OBJ | WINOUT_WINOBJ_ALL);
          rt.SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT1_BG2 | BLDCNT_EFFECT_LIGHTEN);
          rt.SetGpuReg(REG_OFFSET_BLDALPHA, 0);
          rt.SetGpuReg(REG_OFFSET_BLDY, 12);
          rt.SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(3) | BGCNT_CHARBASE(2) | BGCNT_SCREENBASE(26) | BGCNT_16COLOR | BGCNT_TXT256x256);
          rt.SetGpuReg(REG_OFFSET_BG1CNT, BGCNT_PRIORITY(2) | BGCNT_CHARBASE(3) | BGCNT_SCREENBASE(27) | BGCNT_16COLOR | BGCNT_TXT256x256);
          rt.SetGpuReg(REG_OFFSET_BG2CNT, BGCNT_PRIORITY(1) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(9) | BGCNT_256COLOR | BGCNT_AFF256x256);
          EnableInterrupts(INTR_FLAG_VBLANK);
          rt.SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_1
                                      | DISPCNT_OBJ_1D_MAP
                                      | DISPCNT_BG2_ON
                                      | DISPCNT_OBJ_ON
                                      | DISPCNT_WIN0_ON
                                      | DISPCNT_OBJWIN_ON);
          m4aSongNumStart(MUS_TITLE);
          gMain.state = 5;
          break;
      case 5:
          if (!UpdatePaletteFade())
          {
              StartPokemonLogoShine(SHINE_MODE_SINGLE_NO_BG_COLOR);
              ScanlineEffect_InitWave(0, DISPLAY_HEIGHT, 4, 4, 0, SCANLINE_EFFECT_REG_BG1HOFS, true);
              rt.SetMainCallback2(MainCB2);
          }
          break;
      }
};

/** Source: title_screen.c → CB2_GoToMainMenu */
export const CB2_GoToMainMenu: CB2Callback = (rt) => {
  if (!UpdatePaletteFade())
          rt.SetMainCallback2(CB2_InitMainMenu);
};

/** Source: title_screen.c → CB2_GoToCopyrightScreen */
export const CB2_GoToCopyrightScreen: CB2Callback = (rt) => {
  if (!UpdatePaletteFade())
          // MANUAL FIX session 81: 1:1 decomp title_screen.c:832-836.
          rt.SetMainCallback2(CB2_InitCopyrightScreenAfterTitleScreen);
};

/** Source: title_screen.c → CB2_GoToClearSaveDataScreen */
export const CB2_GoToClearSaveDataScreen: CB2Callback = (rt) => {
  if (!UpdatePaletteFade()) {
          // 1:1 decomp: SetMainCallback2(CB2_InitClearSaveDataScreen). Debug screen
          // (rare clear-save button combo) NOT ported → no-op stopgap.
  }
};

/** Source: title_screen.c → CB2_GoToResetRtcScreen */
export const CB2_GoToResetRtcScreen: CB2Callback = (rt) => {
  if (!UpdatePaletteFade()) {
          // 1:1 decomp: SetMainCallback2(CB2_InitResetRtcScreen). Debug screen
          // (rare reset-RTC button combo) NOT ported → no-op stopgap.
  }
};

/** Source: title_screen.c → CB2_GoToBerryFixScreen */
export const CB2_GoToBerryFixScreen: CB2Callback = (rt) => {
  if (!UpdatePaletteFade())
      {
          m4aMPlayAllStop();
          /* TODO scene transition: SetMainCallback2(CB2_InitBerryFixProgram) */;
      }
};

/** Source: title_screen.c → CreatePressStartBanner (helper) */
export function CreatePressStartBanner(rt: DecompRuntime, x: number, y: number): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let i = 0;
      let spriteId = 0;

      x -= 64;
      for (i = 0; i < NUM_PRESS_START_FRAMES; i++, x += 32)
      {
          spriteId = _CreateSpriteAtTemplate(rt, sStartCopyrightBannerSpriteTemplate as unknown as SpriteTemplate, x, y, 0);
          rt.StartSpriteAnim(spriteId, i);
          _gs(rt, spriteId).data[0] = 1;
      }
  return -1;
}

/** Source: title_screen.c → CreateCopyrightBanner (helper) */
export function CreateCopyrightBanner(rt: DecompRuntime, x: number, y: number): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let i = 0;
      let spriteId = 0;

      x -= 64;
      for (i = 0; i < NUM_COPYRIGHT_FRAMES; i++, x += 32)
      {
          spriteId = _CreateSpriteAtTemplate(rt, sStartCopyrightBannerSpriteTemplate as unknown as SpriteTemplate, x, y, 0);
          rt.StartSpriteAnim(spriteId, i + NUM_PRESS_START_FRAMES);
      }
  return -1;
}
