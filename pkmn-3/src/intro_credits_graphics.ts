// src/intro_credits_graphics.ts — 1:1 mirror of `src/intro_credits_graphics.c`
// (pokeemerald): sprites/scenery shared by the intro + ending credits (Brendan/May/
// Flygon/bicycle, moving scenery clouds/trees/houses, BG bicycle anim).
//
// Dissolved from the former `decomp-data/src/intro_credits_graphics-callbacks-auto.ts`
// (@ts-nocheck) → relocated to its 1:1 home file + TYPED (relocate+retype).
// NB: the Create* (CreateIntroBrendanSprite/CreateBicycleBgAnimationTask/...) also have
// a hand-written version in decomp-globals.ts that the live intro uses
// (= these Create* here 1:1 but a duplicate to reconcile later); the SpriteCB_*
// credits are consumed by intro-host.
/* eslint-disable */

import type { DecompRuntime, DecompSprite, DecompTask } from '../harness/runtime/decomp-runtime';
import { DestroySprite, _CreateSpriteAtTemplate, ANIMCMD_FRAME, ANIMCMD_END, ANIMCMD_JUMP, type SpriteTemplate } from './sprite';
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
import {
  gIntroCredits_MovingSceneryState,
  gIntroCredits_MovingSceneryVBase,
  gIntroCredits_MovingSceneryVOffset,
} from '../harness/runtime/decomp-globals';
import {
  REG_OFFSET_BG1HOFS, REG_OFFSET_BG1VOFS, REG_OFFSET_BG2HOFS, REG_OFFSET_BG2VOFS,
  REG_OFFSET_BG3HOFS, REG_OFFSET_BG3VOFS,
} from '../include/gba/io_reg';
// Credits scenery data tables not ported (clouds/trees/houses) — used only
// by the credits Create*Sprites (the ending credits scene is not reachable in dev) -> ambient
// stubs. To port into `intro_credits_graphics-data` when the credits scene is done.
declare const sAnims_Clouds: any;
declare const sAnims_Trees: any;
declare const sAnims_HouseSilhouette: any;
declare const sSpriteMetadata_Clouds: any;
declare const sSpriteMetadata_Trees: any;
declare const sSpriteMetadata_HouseSilhouette: any;
// Constants resolved from decomp #defines / enums / TS data modules:
const INTROCRED_SCENERY_FROZEN = 2;
const INTROCRED_SCENERY_NORMAL = 0;

// ─── sprite sheets / palettes GLOBAL (g-prefix) 1:1, consumed by intro.c
//     (former `decomp-data/src/intro_credits_graphics-data`, auto aggregate dissolved:
//     home file 1:1 = intro_credits_graphics.c). Representation as established by the loaders. ──
/** 1:1 decomp intro_credits_graphics.c `gSpriteSheet_IntroBrendan`. */
export const gSpriteSheet_IntroBrendan: { data: string, size: number, tag: string | number } = {
  data: 'gIntroBrendan_Gfx', size: 0x2000, tag: 'TAG_BRENDAN',
};
/** 1:1 decomp intro_credits_graphics.c `gSpriteSheet_IntroMay`. */
export const gSpriteSheet_IntroMay: { data: string, size: number, tag: string | number } = {
  data: 'gIntroMay_Gfx', size: 0x2000, tag: 'TAG_MAY',
};
/** 1:1 decomp intro_credits_graphics.c `gSpriteSheet_IntroBicycle`. */
export const gSpriteSheet_IntroBicycle: { data: string, size: number, tag: string | number } = {
  data: 'sBicycle_Gfx', size: 0x1000, tag: 'TAG_BICYCLE',
};
/** 1:1 decomp intro_credits_graphics.c `gSpriteSheet_IntroFlygon`. */
export const gSpriteSheet_IntroFlygon: { data: string, size: number, tag: string | number } = {
  data: 'gIntroFlygon_Gfx', size: 0x1000, tag: 'TAG_FLYGON_LATIAS',
};
/** 1:1 decomp intro_credits_graphics.c `gSpritePalettes_IntroPlayerFlygon`. */
export const gSpritePalettes_IntroPlayerFlygon: ReadonlyArray<{ data: string, tag: string | number }> = [
  { data: 'gIntroPlayer_Pal', tag: 'TAG_BRENDAN' },
  { data: 'gIntroPlayer_Pal', tag: 'TAG_MAY' },
  { data: 'gIntroFlygon_Pal', tag: 'TAG_FLYGON_LATIOS' },
  { data: 'gIntroFlygon_Pal', tag: 'TAG_FLYGON_LATIAS' },
];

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

/** Source: intro_credits_graphics.c → SpriteCB_MovingScenery */
export const SpriteCB_MovingScenery: SpriteCallback = (sprite, rt) => {
  let x = 0;
      let state = gIntroCredits_MovingSceneryState;

      if (state != INTROCRED_SCENERY_FROZEN)
      {
          switch (state)
          {
          default:  
              DestroySprite(sprite.spriteId);
              break;
          case INTROCRED_SCENERY_NORMAL:
              x = ((sprite.x << 16) | sprite.data[2]) + sprite.data[1];
              sprite.x = x >> 16;
              sprite.data[2] = x;
              if (sprite.x > 255)
                  sprite.x = -32;
              if (sprite.data[0])
                  sprite.y2 = -(gIntroCredits_MovingSceneryVBase + gIntroCredits_MovingSceneryVOffset);
              else
                  sprite.y2 = -gIntroCredits_MovingSceneryVBase;
              break;
          }
      }
};

/** Source: intro_credits_graphics.c → SpriteCB_Bicycle */
export const SpriteCB_Bicycle: SpriteCallback = (sprite, rt) => {
  sprite.invisible = _gs(rt, sprite.data[0]).invisible;
      sprite.x = _gs(rt, sprite.data[0]).x;
      sprite.y = _gs(rt, sprite.data[0]).y + 8;
      sprite.x2 = _gs(rt, sprite.data[0]).x2;
      sprite.y2 = _gs(rt, sprite.data[0]).y2;
};

/** Source: intro_credits_graphics.c → SpriteCB_FlygonRightHalf */
export const SpriteCB_FlygonRightHalf: SpriteCallback = (sprite, rt) => {
  sprite.invisible = _gs(rt, sprite.data[0]).invisible;
      sprite.y = _gs(rt, sprite.data[0]).y;
      sprite.x2 = _gs(rt, sprite.data[0]).x2;
      sprite.y2 = _gs(rt, sprite.data[0]).y2;
};

/** Source: intro_credits_graphics.c (failed: empty bodyC) */
export const SpriteCB_Player: SpriteCallback = (_sprite, _rt) => { /* empty 1:1 decomp */ };

/** 1:1 decomp intro_credits_graphics.c `SpriteCB_FlygonLeftHalf(sprite) {}` (empty body). */
export const SpriteCB_FlygonLeftHalf: SpriteCallback = (_sprite, _rt) => { /* empty 1:1 decomp */ };

// ─── OAM / anims / templates GLOBAL 1:1 (former SPRITE_* registries of the engine, rewritten
//     1:1 direct-ref). Home file = intro_credits_graphics.c. Consumed by CreateIntro*Sprite
//     via `_CreateSpriteAtTemplate` (OBJECT path, replaces `rt.CreateSpriteFromTemplate('sX')`).
//     NB: sSpriteTemplate_MovingScenery (oam/anims gDummy*, credits scene) stays on the
//     by-name path for now (not reachable in intro). ──
/** 1:1 decomp intro_credits_graphics.c `sOamData_Player` (64x64). */
const sOamData_Player: SpriteTemplate['oam'] = { shape: 0, size: 3, priority: 1 };
/** 1:1 decomp `sOamData_Bicycle` (64x32). */
const sOamData_Bicycle: SpriteTemplate['oam'] = { shape: 1, size: 3, priority: 1 };
/** 1:1 decomp `sOamData_Flygon` (64x64). */
const sOamData_Flygon: SpriteTemplate['oam'] = { shape: 0, size: 3, priority: 1 };
// Player anims (intro_credits_graphics.c) — tileNum = offset into the player sheet.
const sAnim_Player_Slow = [ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(64, 8), ANIMCMD_FRAME(128, 8), ANIMCMD_FRAME(192, 8), ANIMCMD_JUMP(0)];
const sAnim_Player_Fast = [ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(64, 4), ANIMCMD_FRAME(128, 4), ANIMCMD_FRAME(192, 4), ANIMCMD_JUMP(0)];
const sAnim_Player_LookBack = [ANIMCMD_FRAME(256, 4), ANIMCMD_FRAME(320, 4), ANIMCMD_FRAME(384, 4), ANIMCMD_END];
const sAnim_Player_LookForward = [ANIMCMD_FRAME(384, 30), ANIMCMD_FRAME(320, 30), ANIMCMD_FRAME(256, 30), ANIMCMD_FRAME(256, 30), ANIMCMD_END];
const sAnim_Bicycle = [ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(32, 8), ANIMCMD_FRAME(64, 8), ANIMCMD_FRAME(96, 8), ANIMCMD_JUMP(0)];
const sAnim_FlygonLeft = [ANIMCMD_FRAME(0, 16), ANIMCMD_END];
const sAnim_FlygonRight = [ANIMCMD_FRAME(64, 16), ANIMCMD_END];
/** 1:1 `sAnims_Player[]` (Slow/Fast/LookBack/LookForward). */
const sAnims_Player: ReadonlyArray<ReadonlyArray<unknown>> = [sAnim_Player_Slow, sAnim_Player_Fast, sAnim_Player_LookBack, sAnim_Player_LookForward];
/** 1:1 `sAnims_Bicycle[]`. */
const sAnims_Bicycle: ReadonlyArray<ReadonlyArray<unknown>> = [sAnim_Bicycle];
/** 1:1 `sAnims_Flygon[]` (Left/Right). */
const sAnims_Flygon: ReadonlyArray<ReadonlyArray<unknown>> = [sAnim_FlygonLeft, sAnim_FlygonRight];
/** 1:1 `sSpriteTemplate_Brendan`. */
const sSpriteTemplate_Brendan: SpriteTemplate = { tileTag: 'TAG_BRENDAN', paletteTag: 'TAG_BRENDAN', oam: sOamData_Player, anims: sAnims_Player, affineAnims: 'gDummySpriteAffineAnimTable', callback: SpriteCB_Player };
/** 1:1 `sSpriteTemplate_BrendanBicycle`. */
const sSpriteTemplate_BrendanBicycle: SpriteTemplate = { tileTag: 'TAG_BICYCLE', paletteTag: 'TAG_BRENDAN', oam: sOamData_Bicycle, anims: sAnims_Bicycle, affineAnims: 'gDummySpriteAffineAnimTable', callback: SpriteCB_Bicycle };
/** 1:1 `sSpriteTemplate_May`. */
const sSpriteTemplate_May: SpriteTemplate = { tileTag: 'TAG_MAY', paletteTag: 'TAG_MAY', oam: sOamData_Player, anims: sAnims_Player, affineAnims: 'gDummySpriteAffineAnimTable', callback: SpriteCB_Player };
/** 1:1 `sSpriteTemplate_MayBicycle`. */
const sSpriteTemplate_MayBicycle: SpriteTemplate = { tileTag: 'TAG_BICYCLE', paletteTag: 'TAG_MAY', oam: sOamData_Bicycle, anims: sAnims_Bicycle, affineAnims: 'gDummySpriteAffineAnimTable', callback: SpriteCB_Bicycle };
/** 1:1 `sSpriteTemplate_FlygonLatias`. */
const sSpriteTemplate_FlygonLatias: SpriteTemplate = { tileTag: 'TAG_FLYGON_LATIAS', paletteTag: 'TAG_FLYGON_LATIAS', oam: sOamData_Flygon, anims: sAnims_Flygon, affineAnims: 'gDummySpriteAffineAnimTable', callback: SpriteCB_FlygonLeftHalf };
/** 1:1 `sSpriteTemplate_FlygonLatios`. */
const sSpriteTemplate_FlygonLatios: SpriteTemplate = { tileTag: 'TAG_FLYGON_LATIOS', paletteTag: 'TAG_FLYGON_LATIOS', oam: sOamData_Flygon, anims: sAnims_Flygon, affineAnims: 'gDummySpriteAffineAnimTable', callback: SpriteCB_FlygonLeftHalf };

/** Source: intro_credits_graphics.c → Task_BicycleBgAnimation */
export const Task_BicycleBgAnimation: TaskCallback = (task, rt) => {
  const taskId = task.taskId;
  let bg1Speed = 0;
      let bg2Speed = 0;
      let bg3Speed = 0;
      let offset = 0;

       
      bg1Speed = task.data[1];
      if (bg1Speed != 0)
      {
          offset = (task.data[2] << 16) + (task.data[3] & 0xFFFF);
          offset -= bg1Speed << 4;
          task.data[2] = offset >> 16;
          task.data[3] = offset;
          rt.SetGpuReg(REG_OFFSET_BG1HOFS, task.data[2]);
          rt.SetGpuReg(REG_OFFSET_BG1VOFS, gIntroCredits_MovingSceneryVBase + gIntroCredits_MovingSceneryVOffset);
      }

       
      bg2Speed = task.data[4];
      if (bg2Speed != 0)
      {
          offset = (task.data[5] << 16) + (task.data[6] & 0xFFFF);
          offset -= bg2Speed << 4;
          task.data[5] = offset >> 16;
          task.data[6] = offset;
          rt.SetGpuReg(REG_OFFSET_BG2HOFS, task.data[5]);
          if (task.data[0] != 0)
              rt.SetGpuReg(REG_OFFSET_BG2VOFS, gIntroCredits_MovingSceneryVBase + gIntroCredits_MovingSceneryVOffset);
          else
              rt.SetGpuReg(REG_OFFSET_BG2VOFS, gIntroCredits_MovingSceneryVBase);
      }

       
      bg3Speed = task.data[7];
      if (bg3Speed != 0)
      {
          offset = (task.data[8] << 16) + (task.data[9] & 0xFFFF);
          offset -= bg3Speed << 4;
          task.data[8] = offset >> 16;
          task.data[9] = offset;
          rt.SetGpuReg(REG_OFFSET_BG3HOFS, task.data[8]);
          rt.SetGpuReg(REG_OFFSET_BG3VOFS, gIntroCredits_MovingSceneryVBase);
      }
};

/** Source: intro_credits_graphics.c → CreateBicycleBgAnimationTask (helper) */
export function CreateBicycleBgAnimationTask(rt: DecompRuntime, mode: number, bg1Speed: number, bg2Speed: number, bg3Speed: number): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let taskId = rt.CreateTask((t) => Task_BicycleBgAnimation(t, rt), 0);

      task.data[0] = mode;
      task.data[1] = bg1Speed;
      task.data[2] = 0;
      task.data[3] = 0;
      task.data[4] = bg2Speed;
      task.data[5] = 0;
      task.data[6] = 0;
      task.data[7] = bg3Speed;
      task.data[8] = 8;
      task.data[9] = 0;
      Task_BicycleBgAnimation(_gt(rt, taskId), rt);
      return taskId;
  return -1;
}

/** 1:1 `sSpriteTemplate_MovingScenery` (intro_credits_graphics.c) — DIRECT object (dissolution
 *  decomp-data: no more registry lookup). oam/anims = dummy (8x8) because OVERWRITTEN after creation
 *  by metadata[i].shape/size + the anims param (cf. loop below). tileTag = TAG_MOVING_SCENERY. */
const sSpriteTemplate_MovingScenery: SpriteTemplate = {
  tileTag: 'TAG_MOVING_SCENERY', oam: { shape: 0, size: 0, priority: 3 },
  anims: null, affineAnims: null, callback: SpriteCB_MovingScenery,
};

/** Source: intro_credits_graphics.c → CreateMovingScenerySprites (helper) */
export function CreateMovingScenerySprites(rt: DecompRuntime, hasVerticalMove: number, metadata: any, anims: any, numSprites: number): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let i = 0;

      for(i = 0; i < numSprites; i++)
      {
          let sprite = _CreateSpriteAtTemplate(rt, sSpriteTemplate_MovingScenery, metadata[i].x, metadata[i].y, metadata[i].subpriority);
          (() => { const _ctcv = CalcCenterToCornerVec(0, 0, 0); _gs(rt, sprite).centerToCornerVecX = _ctcv.centerToCornerVecX; _gs(rt, sprite).centerToCornerVecY = _ctcv.centerToCornerVecY; })();
          rt.gba.oam[_gs(rt, sprite).oamIndex].priority = 3;
          rt.gba.oam[_gs(rt, sprite).oamIndex].shape = metadata[i].shape;
          rt.gba.oam[_gs(rt, sprite).oamIndex].size = metadata[i].size;
          rt.gba.oam[_gs(rt, sprite).oamIndex].paletteBank = 0;
          _gs(rt, sprite).anims = anims;
          rt.StartSpriteAnim(sprite, metadata[i].animNum);
          _gs(rt, sprite).data[0] = hasVerticalMove;
          _gs(rt, sprite).data[1] = metadata[i].xOff;
          _gs(rt, sprite).data[2] = 0;
      }
  return -1;
}

/** Source: intro_credits_graphics.c → CreateCloudSprites (helper) */
export function CreateCloudSprites(rt: DecompRuntime): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  CreateMovingScenerySprites(rt, 0, sSpriteMetadata_Clouds, sAnims_Clouds, 9);
  return -1;
}

/** Source: intro_credits_graphics.c → CreateTreeSprites (helper) */
export function CreateTreeSprites(rt: DecompRuntime): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  CreateMovingScenerySprites(rt, 1, sSpriteMetadata_Trees, sAnims_Trees, 12);
  return -1;
}

/** Source: intro_credits_graphics.c → CreateHouseSprites (helper) */
export function CreateHouseSprites(rt: DecompRuntime): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  CreateMovingScenerySprites(rt, 1, sSpriteMetadata_HouseSilhouette, sAnims_HouseSilhouette, 6);
  return -1;
}

/** Source: intro_credits_graphics.c → CreateIntroBrendanSprite (helper) */
export function CreateIntroBrendanSprite(rt: DecompRuntime, x: number, y: number): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let playerSpriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Brendan, x, y, 2);
      let bicycleSpriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_BrendanBicycle, x, y + 8, 3);
      _gs(rt, bicycleSpriteId).data[0] = playerSpriteId;
      return playerSpriteId;
  return -1;
}

/** Source: intro_credits_graphics.c → CreateIntroMaySprite (helper) */
export function CreateIntroMaySprite(rt: DecompRuntime, x: number, y: number): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let playerSpriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_May, x, y, 2);
      let bicycleSpriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_MayBicycle, x, y + 8, 3);
      _gs(rt, bicycleSpriteId).data[0] = playerSpriteId;
      return playerSpriteId;
  return -1;
}

/** Source: intro_credits_graphics.c → CreateIntroFlygonSprite (helper) */
export function CreateIntroFlygonSprite(rt: DecompRuntime, x: number, y: number): number {
  let sprite: any = _emptySprite;
  let task: any = _emptyTask;
  let leftSpriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_FlygonLatias, x - 32, y, 5);
      let rightSpriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_FlygonLatias, x + 32, y, 6);
      _gs(rt, rightSpriteId).data[0] = leftSpriteId;
      rt.StartSpriteAnim(rightSpriteId, 1);
      _gs(rt, rightSpriteId).callback = SpriteCB_FlygonRightHalf;
      return leftSpriteId;
  return -1;
}
