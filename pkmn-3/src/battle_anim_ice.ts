/**
 * battle_anim_ice.ts — PARTIAL mirror of `src/battle_anim_ice.c`
 * (decomp pokeemeraude), massive port 2026-06-11.
 *
 * Callbacks ported 1:1 (+ private static steps):
 *   - AnimIcePunchSwirlingParticle (:592) — swirling Ice Punch crystals
 *   - AnimIceBeamParticle          (:610) — Ice Beam ray particles
 *   - AnimIceEffectParticle        (:631) + AnimFlickerIceEffectParticle (:651)
 *   - AnimSwirlingSnowball         (:666) + _Step1 (:723) + _Step2 (:742) + _End (:766)
 *   - InitSwirlingFogAnim          (:904) + AnimSwirlingFogAnim (:972) — Mist/Smog
 *   - InitIceBallAnim             (:1538) + AnimThrowIceBall (:1563) — Ice Ball
 *   - InitIceBallParticle         (:1574) + AnimIceBallParticle (:1593)
 *
 * battle_anim_mons.c helpers absent from src/game/battle_anim_mons.ts →
 * transcribed locally (_ prefix, same bodies, line references):
 *   _TranslateSpriteInGrowingCircle (:468), _RunStoredCallbackWhenAffineAnimEnds
 *   (:729), _RunStoredCallbackWhenAnimEnds (:735), _InitAnimFastLinearTranslation
 *   (:1171), _AnimFastTranslateLinear (:1208), _AnimFastTranslateLinearWaitEnd
 *   (:1237), _InitAnimFastLinearTranslationWithSpeed (:1244),
 *   _InitAnimFastLinearTranslationWithSpeedAndPos (:1251),
 *   _GetBattlerSpriteBGPriority (:2063), _SetAverageBattlerPositions (:2289).
 *
 * Documented adaptations (soft debts):
 *   - gAnimDisableStructPtr (decomp: the attacker's DisableStruct copied into
 *     gBattleBufferA[..][16] by the controllers) → gDisableStructs[attacker]
 *     (same source data on the TS side).
 *   - GetAnimBgAttribute(N, BG_ANIM_PRIORITY) → constants 1 (BG1) / 2 (BG2),
 *     those the runtime's anim setup (_setAnimBgAttribute) sets = vanilla.
 *   - sprite->oam.priority / oam.tileNum → raw OAM write via oamIndex
 *     (precedent: battle_anim_effects_3.ts).
 *   - IsContest() = false (no contests in this runtime).
 */

import { CreateSprite } from './sprite';
import { registerAnimCallbacks } from './battle_anim';
import { DestroySprite } from './sprite';
// DIRECT imports from sprite.ts (removal of __sprite, 2026-06-30).
import { GetSpriteTileStartByTag as _spr_GetSpriteTileStartByTag, IndexOfSpritePaletteTag as _spr_IndexOfSpritePaletteTag } from './sprite';
import { getRuntime } from '../harness/runtime/decomp-globals';
import {
  GetBattlerSpriteCoord,
  InitSpritePosToAnimAttacker,
  InitSpritePosToAnimTarget,
  StartAnimLinearTranslation,
  InitAnimLinearTranslation,
  AnimTranslateLinear,
  InitAnimArcTranslation,
  TranslateAnimHorizontalArc,
  StoreSpriteCallbackInData6,
  SetCallbackToStoredInData6,
  DestroySpriteAndMatrix,
  TranslateAnimSpriteToTargetMonLocation,
  BATTLER_COORD_X,
  BATTLER_COORD_Y,
  BATTLER_COORD_X_2,
  BATTLER_COORD_Y_PIC_OFFSET,
} from './battle_anim_mons';
import { Sin, Cos } from './trig';
import { Random2 } from './random';
import { gBattleTypeFlags, gDisableStructs } from './engine/battle/state';
import { BATTLE_TYPE_DOUBLE, BIT_FLANK } from './engine/battle/constants';
import { GetBattlerPosition, B_POSITION_PLAYER_LEFT, B_POSITION_OPPONENT_RIGHT } from './engine/battle/util';

type _VSprite = { data: number[]; x: number; y: number; x2: number; y2: number; invisible?: boolean; callback: unknown };
function _vItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}

/** Reinterprets the low 16 bits as signed s16 (= decomp's (s16) cast). */
function _s16(v: number): number {
  return (v << 16) >> 16;
}

/** Named wrapper: DestroyAnimSprite storable in data6 (the decomp passes the function pointer). */
function _DestroyAnimSpriteCb(sprite: _VSprite): void {
  _vItf().DestroyAnimSprite?.(sprite);
}

/** IsDoubleBattle helper (1:1 decomp battle_util): gBattleTypeFlags & BATTLE_TYPE_DOUBLE. */
function _IsDoubleBattle(): boolean {
  return (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0;
}

/** StartSpriteAnim (repo pattern): sets animNum/animBeginning on the sprite's table. */
function _StartSpriteAnim(sprite: _VSprite, n: number): void {
  const spA = sprite as { anims?: unknown; animNum?: number; animBeginning?: boolean; animEnded?: boolean };
  if (spA.anims && n >= 0) {
    spA.animNum = n;
    spA.animBeginning = true;
    spA.animEnded = false;
  }
}

/** StartSpriteAffineAnim (repo pattern): sets affineAnimNum/affineAnimBeginning. */
function _StartSpriteAffineAnim(sprite: _VSprite, n: number): void {
  const spF = sprite as { affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  spF.affineAnimNum = n;
  spF.affineAnimBeginning = true;
  spF.affineAnimEnded = false;
}

/** Writes the OBJ priority into the raw OAM (= decomp sprite->oam.priority). */
function _setSpriteOamPriority(sprite: _VSprite, priority: number): void {
  const oamIndex = (sprite as { oamIndex?: number }).oamIndex;
  if (oamIndex === undefined) return;
  const rt = (globalThis as Record<string, unknown>).__rt as { gba?: { oam?: Array<{ priority?: number }> } } | undefined;
  const oam = rt?.gba?.oam?.[oamIndex];
  if (oam) oam.priority = priority & 3;
}

/** Shifts the base tile in the raw OAM (= decomp sprite->oam.tileNum += n).
 *  Repo precedent: battle_anim_effects_3.ts (_applyNoiseFrame). */
function _addSpriteOamTileNum(sprite: _VSprite, n: number): void {
  const oamIndex = (sprite as { oamIndex?: number }).oamIndex;
  if (oamIndex === undefined) return;
  const rt = (globalThis as Record<string, unknown>).__rt as { gba?: { oam?: Array<{ tileId?: number }> } } | undefined;
  const oam = rt?.gba?.oam?.[oamIndex];
  if (oam && oam.tileId !== undefined) oam.tileId += n;
}

// ─── battle_anim_mons.c helpers transcribed locally ───────────────────────

/** 1:1 `TranslateSpriteInGrowingCircle` (battle_anim_mons.c:468): circle whose
 *  amplitude evolves. data[0]=circle position, data[1]=amplitude, data[2]=circle
 *  speed, data[3]=duration, data[4]=amplitude speed, data[5]=amplitude delta. */
function _TranslateSpriteInGrowingCircle(sprite: _VSprite): void {
  if (sprite.data[3]) {
    sprite.x2 = Sin(sprite.data[0] & 0xFF, (_s16(sprite.data[5]) >> 8) + _s16(sprite.data[1]));
    sprite.y2 = Cos(sprite.data[0] & 0xFF, (_s16(sprite.data[5]) >> 8) + _s16(sprite.data[1]));
    sprite.data[0] += sprite.data[2];
    sprite.data[5] = _s16(sprite.data[5] + sprite.data[4]);
    if (sprite.data[0] >= 0x100) sprite.data[0] -= 0x100;
    else if (sprite.data[0] < 0) sprite.data[0] += 0x100;
    sprite.data[3]--;
  } else {
    SetCallbackToStoredInData6(sprite as never);
  }
}

/** 1:1 `RunStoredCallbackWhenAffineAnimEnds` (battle_anim_mons.c:729).
 *  Adaptation: no affine table → ended immediately (runtime convention). */
function _RunStoredCallbackWhenAffineAnimEnds(sprite: _VSprite): void {
  const spF = sprite as { affineAnimEnded?: boolean; affineAnimsTableName?: string | null };
  if (spF.affineAnimEnded || !spF.affineAnimsTableName) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `RunStoredCallbackWhenAnimEnds` (battle_anim_mons.c:735).
 *  Adaptation: no anims table → ended immediately (anti-leak, same convention). */
function _RunStoredCallbackWhenAnimEnds(sprite: _VSprite): void {
  const spA = sprite as { animEnded?: boolean; anims?: unknown };
  if (spA.animEnded || spA.anims === undefined) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `InitAnimFastLinearTranslation` (battle_anim_mons.c:1171): deltas
 *  fixed-point x16 (u16, bit 0 = sign), data[1]/data[2]=deltas, data[3]=data[4]=0. */
function _InitAnimFastLinearTranslation(sprite: _VSprite): void {
  const xDiff = _s16(sprite.data[2]) - _s16(sprite.data[1]);
  const yDiff = _s16(sprite.data[4]) - _s16(sprite.data[3]);
  const xSign = xDiff < 0;
  const ySign = yDiff < 0;
  let x2 = (Math.abs(xDiff) << 4) & 0xFFFF;
  let y2 = (Math.abs(yDiff) << 4) & 0xFFFF;
  // C: u16 /= s16 (integer division; data[0]=0 → decomp UB, here |0 → 0).
  x2 = (x2 / _s16(sprite.data[0])) | 0;
  y2 = (y2 / _s16(sprite.data[0])) | 0;
  if (xSign) x2 |= 1;
  else x2 &= ~1;
  if (ySign) y2 |= 1;
  else y2 &= ~1;
  sprite.data[1] = x2 & 0xFFFF;
  sprite.data[2] = y2 & 0xFFFF;
  sprite.data[4] = 0;
  sprite.data[3] = 0;
}

/** 1:1 `AnimFastTranslateLinear` (battle_anim_mons.c:1208): advances one
 *  fixed-point x16 step; TRUE when data[0] (frames remaining) is exhausted. */
function _AnimFastTranslateLinear(sprite: _VSprite): boolean {
  if (!sprite.data[0]) return true;
  const v1 = sprite.data[1] & 0xFFFF;
  const v2 = sprite.data[2] & 0xFFFF;
  let x = sprite.data[3] & 0xFFFF;
  let y = sprite.data[4] & 0xFFFF;
  x = (x + v1) & 0xFFFF;
  y = (y + v2) & 0xFFFF;
  if (v1 & 1) sprite.x2 = -(x >> 4);
  else sprite.x2 = x >> 4;
  if (v2 & 1) sprite.y2 = -(y >> 4);
  else sprite.y2 = y >> 4;
  sprite.data[3] = x;
  sprite.data[4] = y;
  sprite.data[0]--;
  return false;
}

/** 1:1 `AnimFastTranslateLinearWaitEnd` (battle_anim_mons.c:1237). */
function _AnimFastTranslateLinearWaitEnd(sprite: _VSprite): void {
  if (_AnimFastTranslateLinear(sprite)) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `InitAnimFastLinearTranslationWithSpeed` (battle_anim_mons.c:1244):
 *  data[0] = speed → duration derived from the X distance. */
function _InitAnimFastLinearTranslationWithSpeed(sprite: _VSprite): void {
  const xDiff = Math.abs(_s16(sprite.data[2]) - _s16(sprite.data[1])) << 4;
  sprite.data[0] = (xDiff / _s16(sprite.data[0])) | 0;
  _InitAnimFastLinearTranslation(sprite);
}

/** 1:1 `InitAnimFastLinearTranslationWithSpeedAndPos` (battle_anim_mons.c:1251). */
function _InitAnimFastLinearTranslationWithSpeedAndPos(sprite: _VSprite): void {
  sprite.data[1] = sprite.x;
  sprite.data[3] = sprite.y;
  _InitAnimFastLinearTranslationWithSpeed(sprite);
  sprite.callback = _AnimFastTranslateLinearWaitEnd;
  _AnimFastTranslateLinearWaitEnd(sprite);
}

/** 1:1 `GetBattlerSpriteBGPriority` (battle_anim_mons.c:2063).
 *  IsContest()=false; GetAnimBgAttribute(2/1, BG_ANIM_PRIORITY) → 2/1 (values
 *  set by the runtime's anim setup = vanilla battle). */
function _GetBattlerSpriteBGPriority(battler: number): number {
  const position = GetBattlerPosition(battler);
  if (position === B_POSITION_PLAYER_LEFT || position === B_POSITION_OPPONENT_RIGHT)
    return 2; // GetAnimBgAttribute(2, BG_ANIM_PRIORITY)
  else
    return 1; // GetAnimBgAttribute(1, BG_ANIM_PRIORITY)
}

/** 1:1 `SetAverageBattlerPositions` (battle_anim_mons.c:2289) — C out-params
 *  (&x,&y) → return [x, y]. Average of battler+partner as a double, otherwise battler. */
function _SetAverageBattlerPositions(battler: number, respectMonPicOffsets: boolean): [number, number] {
  const xCoordType = !respectMonPicOffsets ? BATTLER_COORD_X : BATTLER_COORD_X_2;
  const yCoordType = !respectMonPicOffsets ? BATTLER_COORD_Y : BATTLER_COORD_Y_PIC_OFFSET;
  const battlerX = GetBattlerSpriteCoord(battler, xCoordType);
  const battlerY = GetBattlerSpriteCoord(battler, yCoordType);
  let partnerX: number;
  let partnerY: number;
  if (_IsDoubleBattle()) { // && !IsContest() (always true here)
    partnerX = GetBattlerSpriteCoord(battler ^ BIT_FLANK, xCoordType); // BATTLE_PARTNER
    partnerY = GetBattlerSpriteCoord(battler ^ BIT_FLANK, yCoordType);
  } else {
    partnerX = battlerX;
    partnerY = battlerY;
  }
  return [((battlerX + partnerX) / 2) | 0, ((battlerY + partnerY) / 2) | 0];
}

// ─── Callbacks of battle_anim_ice.c ─────────────────────────────────────────────

/** 1:1 `AnimIcePunchSwirlingParticle` (battle_anim_ice.c:592): swirling
 *  Ice Punch crystals. arg 0 = initial angle (0-256); circle r=60 that
 *  shrinks (amplitude speed -512), 30 frames, then destroy. */
function AnimIcePunchSwirlingParticle(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  sprite.invisible = false;
  sprite.data[0] = args[0] | 0;
  sprite.data[1] = 60;
  sprite.data[2] = 9;
  sprite.data[3] = 30;
  sprite.data[4] = -512;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteCb as never);
  sprite.callback = _TranslateSpriteInGrowingCircle;
  _TranslateSpriteInGrowingCircle(sprite);
}

/** 1:1 `AnimIceBeamParticle` (battle_anim_ice.c:610): particle of the Ice
 *  Beam ray. args [x, y, targetX, targetY, duration]; linear translation attacker
 *  → target (X offset mirrored by side), then destroy. */
function AnimIceBeamParticle(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;
  sprite.invisible = false;
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
  if ((attacker & 1) !== 0) // GetBattlerSide(attacker) != B_SIDE_PLAYER
    sprite.data[2] -= args[2];
  else
    sprite.data[2] += args[2];
  sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET) + args[3];
  sprite.data[0] = args[4] | 0;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteCb as never);
  sprite.callback = StartAnimLinearTranslation;
}

/** 1:1 `AnimIceEffectParticle` (battle_anim_ice.c:631): impact crystal (Ice
 *  Punch/Beam, Tri Attack, Blizzard, Powder Snow…). args [x, y, averagePos?];
 *  affine scale-in, then flicker 20 frames and destroy. */
function AnimIceEffectParticle(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;
  sprite.invisible = false;
  if ((args[2] | 0) === 0) {
    InitSpritePosToAnimTarget(sprite as never, true);
  } else {
    const [ax, ay] = _SetAverageBattlerPositions(target, true);
    sprite.x = ax;
    sprite.y = ay;
    if ((attacker & 1) !== 0) // GetBattlerSide(attacker) != B_SIDE_PLAYER
      args[0] = -args[0]; // 1:1: mutation of gBattleAnimArgs[0]
    sprite.x += args[0];
    sprite.y += args[1];
  }
  StoreSpriteCallbackInData6(sprite as never, _AnimFlickerIceEffectParticle as never);
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
}

/** 1:1 `AnimFlickerIceEffectParticle` (battle_anim_ice.c:651): blinks
 *  (invisible ^= 1) 20 frames, then DestroySpriteAndMatrix. */
function _AnimFlickerIceEffectParticle(sprite: _VSprite): void {
  sprite.invisible = !sprite.invisible;
  sprite.data[0] += 1;
  if (sprite.data[0] === 20) DestroySpriteAndMatrix(sprite as never);
}

/** 1:1 `AnimSwirlingSnowball` (battle_anim_ice.c:666): small snowballs
 *  of Blizzard/Icy Wind. args [x, y, targetX, targetY, speed, multiTargets?].
 *  Pulls the particle back off-screen (deltas inverted via the sign bit), then
 *  crosses the screen through the target. */
function AnimSwirlingSnowball(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 1, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;
  const tempDataHolder: number[] = [];

  sprite.invisible = false;
  InitSpritePosToAnimAttacker(sprite as never, true);

  sprite.data[0] = args[4] | 0;
  sprite.data[1] = sprite.x;
  sprite.data[3] = sprite.y;

  if (!args[5]) {
    sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
    sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET) + args[3];
  } else {
    const [ax, ay] = _SetAverageBattlerPositions(target, true);
    sprite.data[2] = ax;
    sprite.data[4] = ay;
  }

  if ((attacker & 1) !== 0) // GetBattlerSide(attacker) != B_SIDE_PLAYER
    sprite.data[2] -= args[2];
  else
    sprite.data[2] += args[2];

  for (let i = 0; i < 8; i++) tempDataHolder[i] = sprite.data[i];

  _InitAnimFastLinearTranslationWithSpeed(sprite);
  sprite.data[1] ^= 1; // inverts the sign bit of the deltas → pulls back
  sprite.data[2] ^= 1;

  // C: while (1) — ends as soon as the particle leaves the screen. JS guard against
  // an infinite loop (degenerate case: null deltas = decomp UB).
  let guard = 4096;
  while (guard--) {
    sprite.data[0] = 1;
    _AnimFastTranslateLinear(sprite);
    if (sprite.x + sprite.x2 > 240 + 16 // DISPLAY_WIDTH + 16
     || sprite.x + sprite.x2 < -16
     || sprite.y + sprite.y2 > 160 // DISPLAY_HEIGHT
     || sprite.y + sprite.y2 < -16)
      break;
  }

  sprite.x += sprite.x2;
  sprite.y += sprite.y2;
  sprite.y2 = 0;
  sprite.x2 = 0;

  for (let i = 0; i < 8; i++) sprite.data[i] = tempDataHolder[i];

  sprite.callback = _InitAnimFastLinearTranslationWithSpeedAndPos;
  StoreSpriteCallbackInData6(sprite as never, _AnimSwirlingSnowball_Step1 as never);
}

/** 1:1 `AnimSwirlingSnowball_Step1` (battle_anim_ice.c:723): freezes the position,
 *  initializes the spiral (Sin/Cos from angle 128). */
function _AnimSwirlingSnowball_Step1(sprite: _VSprite): void {
  const attacker = _vItf().getAttacker?.() ?? 0;

  sprite.x += sprite.x2;
  sprite.y += sprite.y2;
  sprite.y2 = 0;
  sprite.x2 = 0;
  sprite.data[0] = 128;

  const tempVar = (attacker & 1) !== 0 ? 20 : -20; // GetBattlerSide != B_SIDE_PLAYER

  sprite.data[3] = Sin(sprite.data[0] & 0xFF, tempVar);
  sprite.data[4] = Cos(sprite.data[0] & 0xFF, 0xF);
  sprite.data[5] = 0;
  sprite.callback = _AnimSwirlingSnowball_Step2;
  _AnimSwirlingSnowball_Step2(sprite);
}

/** 1:1 `AnimSwirlingSnowball_Step2` (battle_anim_ice.c:742): 32 frames of
 *  spiral (angle step 16), then freezes and moves to _End. */
function _AnimSwirlingSnowball_Step2(sprite: _VSprite): void {
  const attacker = _vItf().getAttacker?.() ?? 0;
  const tempVar = (attacker & 1) !== 0 ? 20 : -20;

  if (sprite.data[5] <= 31) {
    sprite.x2 = Sin(sprite.data[0] & 0xFF, tempVar) - sprite.data[3];
    sprite.y2 = Cos(sprite.data[0] & 0xFF, 15) - sprite.data[4];
    sprite.data[0] = (sprite.data[0] + 16) & 0xFF;
    sprite.data[5] += 1;
  } else {
    sprite.x += sprite.x2;
    sprite.y += sprite.y2;
    sprite.y2 = 0;
    sprite.x2 = 0;
    sprite.data[4] = 0;
    sprite.data[3] = 0;
    sprite.callback = _AnimSwirlingSnowball_End;
  }
}

/** 1:1 `AnimSwirlingSnowball_End` (battle_anim_ice.c:766): continues the
 *  fast translation until leaving the screen (literal 256 bounds of the C). */
function _AnimSwirlingSnowball_End(sprite: _VSprite): void {
  sprite.data[0] = 1;
  _AnimFastTranslateLinear(sprite);

  if (sprite.x + sprite.x2 > 256
   || sprite.x + sprite.x2 < -16
   || sprite.y + sprite.y2 > 256
   || sprite.y + sprite.y2 < -16)
    _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `InitSwirlingFogAnim` (battle_anim_ice.c:904): fog that swirls
 *  around the mon (Mist/Smog). args [x, y, dY/rotation, duration, onTarget?,
 *  averagePos?]. data[6]=amplitude (0x20 singles / 0x40 doubles), data[7]=battler. */
function InitSwirlingFogAnim(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 30, 0, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;
  let battler: number;

  sprite.invisible = false;
  if ((args[4] | 0) === 0) {
    if ((args[5] | 0) === 0) {
      InitSpritePosToAnimAttacker(sprite as never, false);
    } else {
      const [ax, ay] = _SetAverageBattlerPositions(attacker, false);
      sprite.x = ax;
      sprite.y = ay;
      if ((attacker & 1) !== 0) // GetBattlerSide(attacker) != B_SIDE_PLAYER
        sprite.x -= args[0];
      else
        sprite.x += args[0];
      sprite.y += args[1];
    }
    battler = attacker;
  } else {
    if ((args[5] | 0) === 0) {
      InitSpritePosToAnimTarget(sprite as never, false);
    } else {
      const [tx, ty] = _SetAverageBattlerPositions(target, false);
      sprite.x = tx;
      sprite.y = ty;
      if ((target & 1) !== 0) // GetBattlerSide(target) != B_SIDE_PLAYER
        sprite.x -= args[0];
      else
        sprite.x += args[0];
      sprite.y += args[1];
    }
    battler = target;
  }

  sprite.data[7] = battler;
  const tempVar = ((args[5] | 0) === 0 || !_IsDoubleBattle()) ? 0x20 : 0x40;
  sprite.data[6] = tempVar;
  if ((target & 1) === 0) // GetBattlerSide(target) == B_SIDE_PLAYER
    sprite.y += 8;

  sprite.data[0] = args[3] | 0;
  sprite.data[1] = sprite.x;
  sprite.data[2] = sprite.x;
  sprite.data[3] = sprite.y;
  sprite.data[4] = sprite.y + args[2];

  InitAnimLinearTranslation(sprite as never);

  sprite.data[5] = 64;
  sprite.callback = _AnimSwirlingFogAnim;
  _AnimSwirlingFogAnim(sprite);
}

/** 1:1 `AnimSwirlingFogAnim` (battle_anim_ice.c:972): Sin/Cos swirl on top of
 *  the linear translation; toggles the OBJ priority (in front of/behind the mon)
 *  depending on the half of the circle; destroy at the end of the translation. */
function _AnimSwirlingFogAnim(sprite: _VSprite): void {
  if (!AnimTranslateLinear(sprite as never)) {
    sprite.x2 += Sin(sprite.data[5] & 0xFF, sprite.data[6]);
    sprite.y2 += Cos(sprite.data[5] & 0xFF, -6);

    if (((sprite.data[5] - 64) & 0xFFFF) <= 0x7F) // (u16)(data[5]-64) <= 0x7F
      _setSpriteOamPriority(sprite, _GetBattlerSpriteBGPriority(sprite.data[7]));
    else
      _setSpriteOamPriority(sprite, _GetBattlerSpriteBGPriority(sprite.data[7]) + 1);

    sprite.data[5] = (sprite.data[5] + 3) & 0xFF;
  } else {
    _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `InitIceBallAnim` (battle_anim_ice.c:1538): Ice Ball throw. args
 *  [x, y, targetX, targetY, duration, arcHeight(neg)]. Affine variant = number of
 *  consecutive hits (rolloutTimerStartValue - rolloutTimer - 1, clamped to 4). */
function InitIceBallAnim(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;
  // gAnimDisableStructPtr (decomp = the attacker's DisableStruct copied into the
  // controller buffer) → gDisableStructs[attacker], same source data.
  const ds = gDisableStructs[attacker] as { rolloutTimerStartValue?: number; rolloutTimer?: number } | undefined;
  let animNum = ((ds?.rolloutTimerStartValue ?? 0) - (ds?.rolloutTimer ?? 0) - 1) & 0xFF; // u8
  if (animNum > 4) animNum = 4;

  _StartSpriteAffineAnim(sprite, animNum);
  sprite.invisible = false;
  InitSpritePosToAnimAttacker(sprite as never, true);

  sprite.data[0] = args[4] | 0;

  if ((attacker & 1) !== 0) // GetBattlerSide(attacker) != B_SIDE_PLAYER
    args[2] = -args[2]; // 1:1: mutation of gBattleAnimArgs[2]

  sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2) + args[2];
  sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET) + args[3];
  sprite.data[5] = args[5] | 0;

  InitAnimArcTranslation(sprite as never);

  sprite.callback = _AnimThrowIceBall;
}

/** 1:1 `AnimThrowIceBall` (battle_anim_ice.c:1563): arc to the target, then
 *  anim 1 (shard) and destroy at the end of the anim. */
function _AnimThrowIceBall(sprite: _VSprite): void {
  if (!TranslateAnimHorizontalArc(sprite as never)) return;

  _StartSpriteAnim(sprite, 1);
  sprite.callback = _RunStoredCallbackWhenAnimEnds;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteCb as never);
}

/** 1:1 `InitIceBallParticle` (battle_anim_ice.c:1574): shards scattered at the
 *  end of Ice Ball. oam.tileNum += 8 (shard frame), random speeds Random2. */
function InitIceBallParticle(sprite: _VSprite): void {
  sprite.invisible = false;
  _addSpriteOamTileNum(sprite, 8); // sprite->oam.tileNum += 8
  InitSpritePosToAnimTarget(sprite as never, true);

  const randA = (Random2() & 0xFF) + 256;
  let randB = Random2() & 0x1FF;
  if (randB > 0xFF) randB = 256 - randB;

  sprite.data[1] = randA;
  sprite.data[2] = randB;
  sprite.callback = _AnimIceBallParticle;
}

/** 1:1 `AnimIceBallParticle` (battle_anim_ice.c:1593): fixed-point drift
 *  (accumulators >> 8, bit 0 of data[1] = X sign), destroy at 21 frames. */
function _AnimIceBallParticle(sprite: _VSprite): void {
  sprite.data[3] = _s16(sprite.data[3] + sprite.data[1]);
  sprite.data[4] = _s16(sprite.data[4] + sprite.data[2]);

  if (sprite.data[1] & 1) sprite.x2 = -(sprite.data[3] >> 8);
  else sprite.x2 = sprite.data[3] >> 8;

  sprite.y2 = sprite.data[4] >> 8;

  if (++sprite.data[0] === 21) _vItf().DestroyAnimSprite?.(sprite);
}

// ─── Registry registration (exact C names) ─────────────────────────────────
registerAnimCallbacks({
  AnimIcePunchSwirlingParticle: AnimIcePunchSwirlingParticle as never,
  AnimIceBeamParticle: AnimIceBeamParticle as never,
  AnimIceEffectParticle: AnimIceEffectParticle as never,
  AnimSwirlingSnowball: AnimSwirlingSnowball as never,
  InitSwirlingFogAnim: InitSwirlingFogAnim as never,
  InitIceBallAnim: InitIceBallAnim as never,
  InitIceBallParticle: InitIceBallParticle as never,
});

// ════════════════════════════════════════════════════════════════════════════
// WAVE "orbs" (goal 2026-06-11) — AnimThrowMistBall (battle_anim_ice.c:1090).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 `AnimThrowMistBall` (battle_anim_ice.c:1090): the Mist Ball leaves
 *  the center of the attacker, then flies toward the target —
 *  TranslateAnimSpriteToTargetMonLocation (battle_anim_mons.c) reads the args
 *  [x, y, xTarget, yTarget, duration, coordType] and handles translation + destroy. */
function AnimThrowMistBall(sprite: _VSprite): void {
  const atk = _vItf().getAttacker?.() ?? 0;
  sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.invisible = false;
  sprite.callback = TranslateAnimSpriteToTargetMonLocation as never;
}

registerAnimCallbacks({ AnimThrowMistBall: AnimThrowMistBall as never });

// ════════════════════════════════════════════════════════════════════════════
// ICY WIND — ice pillar (2026-06-11, append-only):
// AnimWaveFromCenterOfTarget (battle_anim_ice.c:869, gIceGroundSpikeSpriteTemplate).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 `AnimWaveFromCenterOfTarget` (battle_anim_ice.c:869): spike/wave placed on
 *  the target — args [x, y, useAveragePos]; arg2 != 0 → average target position (+
 *  partner) + offsets (x mirrored on the attacker's side). Plays its anim once, then
 *  destroy (anti-leak: no anims table → ended immediately, convention of
 *  _RunStoredCallbackWhenAnimEnds in this file). data[0] = init latch. */
function AnimWaveFromCenterOfTarget(sprite: _VSprite): void {
  if (sprite.data[0] === 0) {
    const args = _vItf().getArgs?.() ?? [0, 0, 0];
    if ((args[2] | 0) === 0) {
      InitSpritePosToAnimTarget(sprite as never, false);
    } else {
      const target = _vItf().getTarget?.() ?? 1;
      const attacker = _vItf().getAttacker?.() ?? 0;
      const [ax, ay] = _SetAverageBattlerPositions(target, false);
      sprite.x = ax;
      sprite.y = ay;
      let arg0 = args[0] | 0;
      if ((attacker & 1) !== 0) // GetBattlerSide(attacker) != B_SIDE_PLAYER
        arg0 = -arg0;           // C : gBattleAnimArgs[0] = -gBattleAnimArgs[0]
      sprite.x += arg0;
      sprite.y += args[1] | 0;
    }
    sprite.invisible = false;
    sprite.data[0]++;
  } else {
    const spA = sprite as { animEnded?: boolean; anims?: unknown };
    if (spA.animEnded || spA.anims === undefined) _vItf().DestroyAnimSprite?.(sprite);
  }
}

registerAnimCallbacks({ AnimWaveFromCenterOfTarget: AnimWaveFromCenterOfTarget as never });

// ════════════════════════════════════════════════════════════════════════════
// BLIZZARD / POWDER SNOW (2026-06-11, append-only): AnimMoveParticleBeyondTarget
// (battle_anim_ice.c:788) + AnimWiggleParticleTowardsTarget (:847) —
// gBlizzardIceCrystalSpriteTemplate + gPowderSnowSnowballSpriteTemplate.
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 `AnimMoveParticleBeyondTarget` (battle_anim_ice.c:788): the particle
 *  leaves the attacker and crosses the screen BEYOND the target. args [x, y,
 *  xTarget, yTarget, speed, wave amplitude, wave frequency, multi-targets?].
 *  The C precomputes the screen exit point (AnimFastTranslateLinear loop
 *  with data[0]=1, deltas XOR 1 = forced opposite signs), teleports the start
 *  x/y onto it, then restores data[0..7] → the flight COMES BACK toward the target
 *  while undulating (AnimWiggleParticleTowardsTarget). */
function AnimMoveParticleBeyondTarget(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 1, 0, 0, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;

  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.invisible = false;

  sprite.data[0] = args[4] | 0;
  sprite.data[1] = sprite.x;
  sprite.data[3] = sprite.y;

  if (!args[7]) {
    sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
    sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET);
  } else {
    const [ax, ay] = _SetAverageBattlerPositions(target, true);
    sprite.data[2] = ax;
    sprite.data[4] = ay;
  }

  if ((attacker & 1) !== 0) // GetBattlerSide(attacker) != B_SIDE_PLAYER
    sprite.data[2] -= args[2] | 0;
  else
    sprite.data[2] += args[2] | 0;

  sprite.data[4] += args[3] | 0;
  _InitAnimFastLinearTranslationWithSpeed(sprite);
  const tempDataHolder: number[] = [];
  for (let i = 0; i < 8; i++) tempDataHolder[i] = sprite.data[i];

  sprite.data[1] ^= 1;
  sprite.data[2] ^= 1;

  // C: while (1) { data[0]=1; AnimFastTranslateLinear; if (off-screen) break; }
  // Runtime guard (NOT decomp): null deltas (corrupt args → division
  // by 0 in InitAnimFastLinearTranslationWithSpeed = UB on the GBA) →
  // JS infinite loop; generous bound 0x8000 iterations, then clean exit.
  for (let guard = 0; guard < 0x8000; guard++) {
    sprite.data[0] = 1;
    _AnimFastTranslateLinear(sprite);
    if (sprite.x + sprite.x2 > 240 + 16  // DISPLAY_WIDTH + 16
     || sprite.x + sprite.x2 < -16
     || sprite.y + sprite.y2 > 160       // DISPLAY_HEIGHT
     || sprite.y + sprite.y2 < -16)
      break;
  }

  sprite.x += sprite.x2;
  sprite.y += sprite.y2;
  sprite.y2 = 0;
  sprite.x2 = 0;

  for (let i = 0; i < 8; i++) sprite.data[i] = tempDataHolder[i];

  sprite.data[5] = args[5] | 0;
  sprite.data[6] = args[6] | 0;
  sprite.callback = AnimWiggleParticleTowardsTarget;
}

/** 1:1 `AnimWiggleParticleTowardsTarget` (battle_anim_ice.c:847): advances
 *  fast-linear + Sin wave (data[7], data[5]) in Y; data[0] is kept at 1
 *  (never "finished") → destroy on leaving the screen. */
function AnimWiggleParticleTowardsTarget(sprite: _VSprite): void {
  _AnimFastTranslateLinear(sprite);
  if (sprite.data[0] === 0)
    sprite.data[0] = 1;

  sprite.y2 += Sin(sprite.data[7] & 0xFF, sprite.data[5]);
  sprite.data[7] = (sprite.data[7] + sprite.data[6]) & 0xFF;
  if (sprite.data[0] === 1) {
    if (sprite.x + sprite.x2 > 240 + 16  // DISPLAY_WIDTH + 16
     || sprite.x + sprite.x2 < -16
     || sprite.y + sprite.y2 > 160       // DISPLAY_HEIGHT
     || sprite.y + sprite.y2 < -16)
      _vItf().DestroyAnimSprite?.(sprite);
  }
}

registerAnimCallbacks({ AnimMoveParticleBeyondTarget: AnimMoveParticleBeyondTarget as never });

// ─── WAVE F29: AnimTask_GetIceBallCounter (battle_anim_ice.c.c:1609, 3 hits) ────────────
function _iceItf(): { getArgs?: () => number[]; getDisableStruct?: () => { rolloutTimerStartValue?: number; rolloutTimer?: number } | null; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function AnimTask_GetIceBallCounter(task: { taskId: number }): void {
  const itf = _iceItf();
  const args = itf.getArgs?.() ?? [];
  const ds = itf.getDisableStruct?.();
  const arg = args[0] | 0;
  args[arg] = (ds?.rolloutTimerStartValue ?? 0) - (ds?.rolloutTimer ?? 0) - 1;
  itf.DestroyAnimVisualTask?.(task.taskId);
}
import { registerAnimTasks as _iceRegT } from './engine/battle/battle-anim-registry';
_iceRegT({ AnimTask_GetIceBallCounter: AnimTask_GetIceBallCounter as never });

// --- WAVE F61: HazeScrollingFog + MistBallFog (battle_anim_ice.c.c:993-1182) ------------
// The BG1 fog (weather fog assets extracted byte-exact): scroll -1 X,
// fade by TABLE (Haze 0..9 / Mist 0..5 [17-x]), plateau 0x51, teardown.
import {
  GetBattleAnimBg1Data as _fogBgData,
  AnimLoadCompressedBgGfx as _fogLoadGfx,
  AnimLoadCompressedBgTilemap as _fogLoadMap,
  LoadAnimBgPalette as _fogLoadPal,
  ClearBattleAnimBg as _fogClearBg,
} from './battle_anim';

const _sHazeBlendAmounts: ReadonlyArray<number> = [0, 1, 2, 2, 2, 2, 3, 4, 4, 4, 5, 6, 6, 6, 6, 7, 8, 8, 8, 9];
const _sMistBlendAmounts: ReadonlyArray<number> = [0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5];

type _FogTask = { taskId: number; data: number[]; func?: unknown };
function _fogItf(): { DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _fogRt(): {
  SetGpuReg?: (o: number, v: number) => void;
  gba?: { bg: (i: number) => { config: { priority: number; screenSize: number; charBaseIndex: number } } };
} {
  return ((globalThis as Record<string, unknown>).__rt as never) ?? {};
}
function _fogSetBg1(x: number | null, y: number | null): void {
  const g = globalThis as Record<string, unknown>;
  if (x !== null) g.gBattle_BG1_X = x;
  if (y !== null) g.gBattle_BG1_Y = y;
}
function _fogBg1X(): number { return ((globalThis as Record<string, unknown>).gBattle_BG1_X as number) | 0; }

/** Common Haze/MistBall init (1:1 — BLDCNT TGT1_BG1, BG1 anim loads fog). */
function _fogCommonInit(task: _FogTask, stepFn: (t: _FogTask) => void): void {
  const rt = _fogRt();
  rt.SetGpuReg?.(0x50, 0x3F42);
  rt.SetGpuReg?.(0x52, 0 | (16 << 8));
  const bg1 = rt.gba?.bg(1)?.config;
  if (bg1) {
    bg1.priority = 1;
    bg1.screenSize = 0;
    bg1.charBaseIndex = 1;
  }
  _fogSetBg1(0, 0);
  const animBg = _fogBgData();
  _fogLoadGfx(animBg.bgId, 'gWeatherFogHorizontalTiles', animBg.tilesOffset);
  _fogLoadMap(animBg.bgId, 'gBattleAnimFogTilemap');
  _fogLoadPal('gFogPalette', animBg.paletteId);
  task.data[9] = 0;
  task.data[10] = 0;
  task.data[11] = 0;
  task.data[12] = 0;
  task.func = stepFn;
}
/** Common teardown (cases 3-4, inline C fallthrough). */
function _fogTeardown(task: _FogTask): void {
  const animBg = _fogBgData();
  void animBg;
  _fogClearBg(1);
  _fogClearBg(2);
  const rt = _fogRt();
  const bg1 = rt.gba?.bg(1)?.config;
  if (bg1) bg1.charBaseIndex = 0;
  _fogSetBg1(0, 0);
  rt.SetGpuReg?.(0x50, 0);
  rt.SetGpuReg?.(0x52, 0);
  if (bg1) bg1.priority = 1;
  _fogItf().DestroyAnimVisualTask?.(task.taskId);
}

/** 1:1 AnimTask_HazeScrollingFog (battle_anim_ice.c.c:993). */
function AnimTask_HazeScrollingFog(task: _FogTask): void {
  _fogCommonInit(task, AnimTask_HazeScrollingFog_Step);
}
/** 1:1 `AnimTask_HazeScrollingFog_Step` (battle_anim_ice.c:1018). */
function AnimTask_HazeScrollingFog_Step(task: _FogTask): void {
  const rt = _fogRt();
  _fogSetBg1(_fogBg1X() - 1, null);
  switch (task.data[12]) {
    case 0:
      if (++task.data[10] === 4) {
        task.data[10] = 0;
        task.data[9]++;
        task.data[11] = _sHazeBlendAmounts[task.data[9]] ?? 9;
        rt.SetGpuReg?.(0x52, (task.data[11] & 0xFF) | ((16 - task.data[11]) << 8));
        if (task.data[11] === 9) {
          task.data[12]++;
          task.data[11] = 0;
        }
      }
      break;
    case 1:
      if (++task.data[11] === 0x51) {
        task.data[11] = 9;
        task.data[12]++;
      }
      break;
    case 2:
      if (++task.data[10] === 4) {
        task.data[10] = 0;
        task.data[11]--;
        rt.SetGpuReg?.(0x52, (task.data[11] & 0xFF) | ((16 - task.data[11]) << 8));
        if (task.data[11] === 0) {
          task.data[12]++;
          task.data[11] = 0;
        }
      }
      break;
    case 3:
      _fogTeardown(task);
      break;
  }
}

/** 1:1 AnimTask_MistBallFog (battle_anim_ice.c.c:1097). */
function AnimTask_MistBallFog(task: _FogTask): void {
  _fogCommonInit(task, AnimTask_MistBallFog_Step);
  task.data[15] = -1;
}
/** 1:1 `AnimTask_MistBallFog_Step` (battle_anim_ice.c:1124). */
function AnimTask_MistBallFog_Step(task: _FogTask): void {
  const rt = _fogRt();
  _fogSetBg1(_fogBg1X() + task.data[15], null);
  switch (task.data[12]) {
    case 0:
      task.data[9] += 1;
      task.data[11] = _sMistBlendAmounts[task.data[9]] ?? 5;
      rt.SetGpuReg?.(0x52, (task.data[11] & 0xFF) | ((17 - task.data[11]) << 8));
      if (task.data[11] === 5) {
        task.data[12]++;
        task.data[11] = 0;
      }
      break;
    case 1:
      if (++task.data[11] === 0x51) {
        task.data[11] = 5;
        task.data[12]++;
      }
      break;
    case 2:
      if (++task.data[10] === 4) {
        task.data[10] = 0;
        task.data[11] -= 1;
        rt.SetGpuReg?.(0x52, (task.data[11] & 0xFF) | ((16 - task.data[11]) << 8));
        if (task.data[11] === 0) {
          task.data[12]++;
          task.data[11] = 0;
        }
      }
      break;
    case 3:
      _fogTeardown(task);
      break;
  }
}
_iceRegT({
  AnimTask_HazeScrollingFog: AnimTask_HazeScrollingFog as never,
  AnimTask_MistBallFog: AnimTask_MistBallFog as never,
});

// --- WAVE F70: AnimTask_Hail (battle_anim_ice.c.c:1336-1530) ----------------------------
// 10 hailstones (table sHailCoordData: fixed/relative positions to the battlers
// +-w/6,h/6) x3 affine sizes, diagonal fall +4/+8, impact 20f on the
// full-size hailstones (affine 0) aimed at a visible battler.
import { GetBattlerAtPosition as _hlAtPos } from './engine/battle/util';
import { gBattlerPartyIndexes as _hlPartyIdx } from './engine/battle/state';
import { gEnemyParty as _hlEnemyParty, gPlayerParty as _hlPlayerParty, GetMonData as _hlGetMon, MON_DATA_SPECIES as _hlSpeciesK } from './engine/battle/party-storage';
import { reverseDecompConstant as _hlRevConst } from '../harness/runtime/decomp-constants';
import { getMonFrontPicCoords as _hlFrontCoords, getMonBackPicCoords as _hlBackCoords } from './data/mon_pic_coords';
import { MAX_SPRITES } from '../harness/runtime/decomp-runtime';

const _HAIL_COORDS: ReadonlyArray<{ x: number; y: number; pos: number; type: number }> = [
  { x: 100, y: 120, pos: 0, type: 2 }, { x: 85, y: 120, pos: 0, type: 0 },
  { x: 242, y: 120, pos: 1, type: 1 }, { x: 66, y: 120, pos: 2, type: 1 },
  { x: 182, y: 120, pos: 3, type: 0 }, { x: 60, y: 120, pos: 0, type: 2 },
  { x: 214, y: 120, pos: 1, type: 0 }, { x: 113, y: 120, pos: 0, type: 1 },
  { x: 210, y: 120, pos: 3, type: 1 }, { x: 38, y: 120, pos: 2, type: 0 },
];
const _HAIL_NUM_AFFINES = 3; // sAffineAnims_HailParticle (3 sizes)

type _HlTask = { taskId: number; data: number[]; func?: unknown };
function _hlItf(): { getAttacker?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _hlRt(): {
  gSprites?: Array<{ x: number; y: number; data: number[]; callback: unknown; oamIndex: number; subpriority?: number; inUse?: boolean; invisible?: boolean } | undefined>;
  gTasks?: { data: number[] }[];
  CreateSpriteInline?: (t: unknown, x: number, y: number, p: number) => number;
  DestroySprite?: (i: number) => void;
  gba?: { oam: Array<{ tileId: number; paletteBank?: number }> };
} {
  return ((globalThis as Record<string, unknown>).__rt as never) ?? {};
}
function _hlBattlerAt(position: number): number {
  return _hlAtPos(position);
}
function _hlVisible(battler: number): boolean {
  if (battler === 0xFF) return false;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
  const sid = co?.getBattlerMonSpriteId?.(battler);
  if (sid === undefined || sid === 0xFF) return false;
  const sp = _hlRt().gSprites?.[sid];
  return !!sp && sp.inUse !== false && !sp.invisible;
}
function _hlPicDim(battler: number, which: 'w' | 'h'): number {
  const party = (battler & 1) !== 0 ? _hlEnemyParty : _hlPlayerParty;
  const species = _hlGetMon(party[_hlPartyIdx[battler]] as never, _hlSpeciesK) as number;
  const name = _hlRevConst(species, 'SPECIES_') ?? 'SPECIES_NONE';
  const coords = (battler & 1) === 0 ? _hlBackCoords(name) : _hlFrontCoords(name);
  return which === 'w' ? coords.w : coords.h;
}

/** 1:1 AnimTask_Hail (+Hail2). tState=d0, count=d1, affine=d2, struct=d3, delay=d4, spawn=d5. */
function AnimTask_Hail(task: _HlTask): void {
  task.data[0] = 0;
  task.data[1] = 0;
  task.data[2] = 0;
  task.data[3] = 0;
  task.data[4] = 0;
  task.data[5] = 0;
  task.func = AnimTask_Hail2;
}
/** 1:1 `AnimTask_Hail2` (battle_anim_ice.c:1354). */
function AnimTask_Hail2(task: _HlTask): void {
  switch (task.data[0]) {
    case 0:
      if (++task.data[4] > 2) {
        task.data[4] = 0;
        task.data[5] = 0;
        task.data[2] = 0;
        task.data[0]++;
      }
      break;
    case 1:
      if (task.data[5] === 0) {
        if (_GenerateHailParticle(task.data[3], task.data[2], task.taskId, 1)) task.data[1]++;
        if (++task.data[2] === _HAIL_NUM_AFFINES) {
          if (++task.data[3] === _HAIL_COORDS.length) task.data[0]++;
          else task.data[0]--;
        } else {
          task.data[5] = 1;
        }
      } else {
        task.data[5]--;
      }
      break;
    case 2:
      if (task.data[1] === 0) _hlItf().DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
/** 1:1 GenerateHailParticle (battle_anim_ice.c.c:1414). */
function _GenerateHailParticle(hailStructId: number, affineAnimNum: number, taskId: number, c: number): boolean {
  const entry = _HAIL_COORDS[hailStructId];
  let battlerX: number;
  let battlerY: number;
  let shouldSpawnImpactEffect = 0;
  if (entry.type !== 2 /* FIXED_POSITION */) {
    const id = _hlBattlerAt(entry.pos);
    if (_hlVisible(id)) {
      shouldSpawnImpactEffect = 1;
      battlerX = GetBattlerSpriteCoord(id, 2);
      battlerY = GetBattlerSpriteCoord(id, 3);
      if (entry.type === 0) {
        battlerX -= Math.trunc(_hlPicDim(id, 'w') / 6);
        battlerY -= Math.trunc(_hlPicDim(id, 'h') / 6);
      } else {
        battlerX += Math.trunc(_hlPicDim(id, 'w') / 6);
        battlerY += Math.trunc(_hlPicDim(id, 'h') / 6);
      }
    } else {
      battlerX = entry.x;
      battlerY = entry.y;
    }
  } else {
    battlerX = entry.x;
    battlerY = entry.y;
  }
  const spriteX = battlerX - Math.trunc((battlerY + 8) / 2);
  const rt = _hlRt();
  const dg = { GetSpriteTileStartByTag: _spr_GetSpriteTileStartByTag, IndexOfSpritePaletteTag: _spr_IndexOfSpritePaletteTag };
  const bridge = (globalThis as Record<string, unknown>).__animGeneratedBridge as { lookupGeneratedTemplateTags?: (n: string) => { tileTag: number } | undefined } | undefined;
  const tpl = bridge?.lookupGeneratedTemplateTags?.('gHailParticleSpriteTemplate');
  const tileStart = tpl ? (dg?.GetSpriteTileStartByTag?.(tpl.tileTag) ?? 0xFFFF) : 0xFFFF;
  const sid = CreateSprite({ oam: { shape: 0, size: 1, priority: 2 }, images: [] } as never, spriteX, -8, 18) ?? -1;
  if (sid < 0) return false;
  const sp = rt.gSprites?.[sid];
  const oam = sp ? rt.gba?.oam[sp.oamIndex] : undefined;
  if (oam && tileStart !== 0xFFFF) {
    oam.tileId = tileStart;
    const pal = dg?.IndexOfSpritePaletteTag?.(tpl?.tileTag ?? 0) ?? 0xFF;
    if (pal !== 0xFF && oam.paletteBank !== undefined) oam.paletteBank = pal;
  }
  if (sp) {
    sp.data[0] = shouldSpawnImpactEffect; // sSpawnImpactEffect
    sp.data[3] = battlerX;                // sTargetX
    sp.data[4] = battlerY;                // sTargetY
    sp.data[5] = affineAnimNum;           // sAffineAnimNum
    sp.data[6] = taskId;                  // sOwnerTaskId
    sp.data[7] = c;                       // sOwnerTaskSpriteCountField
    sp.callback = _AnimHailBegin as never;
  }
  return true;
}
/** 1:1 AnimHailBegin: fall +4/+8, then impact or direct decrement. */
function _AnimHailBegin(sprite: { x: number; y: number; data: number[]; callback: unknown; subpriority?: number }): void {
  sprite.x += 4;
  sprite.y += 8;
  if (sprite.x < sprite.data[3] && sprite.y < sprite.data[4]) return;
  const rt = _hlRt();
  if (sprite.data[0] === 1 && sprite.data[5] === 0) {
    const dg = { GetSpriteTileStartByTag: _spr_GetSpriteTileStartByTag, IndexOfSpritePaletteTag: _spr_IndexOfSpritePaletteTag };
    const bridge = (globalThis as Record<string, unknown>).__animGeneratedBridge as { lookupGeneratedTemplateTags?: (n: string) => { tileTag: number } | undefined } | undefined;
    const tpl = bridge?.lookupGeneratedTemplateTags?.('gIceCrystalHitLargeSpriteTemplate');
    const tileStart = tpl ? (dg?.GetSpriteTileStartByTag?.(tpl.tileTag) ?? 0xFFFF) : 0xFFFF;
    const hitId = CreateSprite({ oam: { shape: 0, size: 1, priority: 2 }, images: [] } as never, sprite.data[3], sprite.data[4], sprite.subpriority ?? 18) ?? -1;
    if (hitId >= 0) {
      const hit = rt.gSprites?.[hitId];
      const hitOam = hit ? rt.gba?.oam[hit.oamIndex] : undefined;
      if (hitOam && tileStart !== 0xFFFF) {
        hitOam.tileId = tileStart;
        const pal = dg?.IndexOfSpritePaletteTag?.(tpl?.tileTag ?? 0) ?? 0xFF;
        if (pal !== 0xFF && hitOam.paletteBank !== undefined) hitOam.paletteBank = pal;
      }
      if (hit) {
        hit.data[0] = 0;            // sTimer
        hit.data[6] = sprite.data[6];
        hit.data[7] = sprite.data[7];
        hit.callback = _AnimHailContinue as never;
      }
    } else {
      // no impact: decrements directly (1:1 net of the else path)
      const t = rt.gTasks?.[sprite.data[6]];
      if (t) t.data[sprite.data[7]]--;
    }
    for (let sid = 0; sid < MAX_SPRITES; sid++) {
      const sp = rt.gSprites?.[sid];
      if (sp === undefined) continue;
      if (sp === (sprite as unknown)) { DestroySprite(sid); break; }
    }
    // if the impact spawned, the count IS transferred (no decrement here, 1:1)
  } else {
    const t = rt.gTasks?.[sprite.data[6]];
    if (t) t.data[sprite.data[7]]--;
    for (let sid = 0; sid < MAX_SPRITES; sid++) {
      const sp = rt.gSprites?.[sid];
      if (sp === undefined) continue;
      if (sp === (sprite as unknown)) { DestroySprite(sid); break; }
    }
  }
}
/** 1:1 AnimHailContinue: impact 20f, then decrements. */
function _AnimHailContinue(sprite: { data: number[] }): void {
  if (++sprite.data[0] === 20) {
    const rt = _hlRt();
    const t = rt.gTasks?.[sprite.data[6]];
    if (t) t.data[sprite.data[7]]--;
    for (let sid = 0; sid < MAX_SPRITES; sid++) {
      const sp = rt.gSprites?.[sid];
      if (sp === undefined) continue;
      if (sp === (sprite as unknown)) { DestroySprite(sid); break; }
    }
  }
}
_iceRegT({ AnimTask_Hail: AnimTask_Hail as never });

// ════════════════════════════════════════════════════════════════════════════
// MIST + POISON GAS (2026-07-04, append-only) — InitSwirlingFogAnim(+Anim)
// (battle_anim_ice.c:904/972, gMistCloudSpriteTemplate/gSmogCloudSpriteTemplate =
// MIST/SMOG) + InitPoisonGasCloudAnim/MovePoisonGasCloud (:1194/1241,
// gPoisonGasCloudSpriteTemplate = POISON GAS, 6 usages). Callbacks never ported
// → frozen clouds (same family as AnimBurnFlame/AnimWaterBubbleProjectile,
// oracle scripts/audit-anim-callbacks.cjs).
// ════════════════════════════════════════════════════════════════════════════
import {
  InitSpritePosToAnimAttacker as _fogInitAtk, InitSpritePosToAnimTarget as _fogInitTgt,
  InitAnimLinearTranslation as _fogInitLin, AnimTranslateLinear as _fogTransLin,
  GetBattlerSpriteCoord as _fogCoord, BATTLER_COORD_X_2 as _FOG_X2,
  BATTLER_COORD_Y_PIC_OFFSET as _FOG_YPIC, BATTLER_COORD_X as _FOG_X,
  BATTLER_COORD_Y as _FOG_Y,
} from './battle_anim_mons';
import { Sin as _fogSin, Cos as _fogCos, gSineTable as _fogSineTable } from './trig';
import { FreeOamMatrix as _fogFreeOam } from './sprite';

type _FogSprite = {
  x: number; y: number; x2: number; y2: number; data: number[];
  callback?: unknown; subpriority?: number;
  oam?: { priority?: number; affineMode?: number; matrixNum?: number };
};
function _fog2Itf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
/** 1:1 `GetBattlerSpriteBGPriority` (battle_anim_mons.c:2063) — copy of the earlier
 *  effects_1 one (IsContest=false, position = battler in singles). */
function _fogBGPriority(battler: number): number {
  return (battler === 0 || battler === 3) ? 2 : 1;
}
/** 1:1 `InitAnimLinearTranslationWithSpeed` (battle_anim_mons.c:1155) — copy from bug.ts. */
function _fogInitLinWithSpeed(sprite: _FogSprite): void {
  const s16 = (v: number) => (v << 16) >> 16;
  const v1 = Math.abs(s16(sprite.data[2]) - s16(sprite.data[1])) << 8;
  sprite.data[0] = s16(Math.trunc(v1 / s16(sprite.data[0])));
  _fogInitLin(sprite as never);
}


/** 1:1 `InitPoisonGasCloudAnim` (battle_anim_ice.c:1194). */
function InitPoisonGasCloudAnim(sprite: _FogSprite): void {
  const args = _fog2Itf().getArgs?.() ?? [0, 0, 0, 0, 0, 0, 0, 0];
  const atk = _fog2Itf().getAttacker?.() ?? 0;
  const tgt = _fog2Itf().getTarget?.() ?? 1;
  sprite.data[0] = args[0] | 0;
  if (_fogCoord(atk, _FOG_X2) < _fogCoord(tgt, _FOG_X2)) sprite.data[7] = 0x8000;
  if ((tgt & 1) === 0 /* GET_BATTLER_SIDE2 == B_SIDE_PLAYER */) {
    args[1] = -args[1];
    args[3] = -args[3];
    // (C subpriority tweak omitted in singles: GetAnimBattlerSpriteId unavailable here)
    sprite.data[6] = 1;
  }
  sprite.x = _fogCoord(atk, _FOG_X2);
  sprite.y = _fogCoord(atk, _FOG_YPIC);
  if (args[7]) {
    sprite.data[1] = sprite.x + (args[1] | 0);
    sprite.data[2] = _fogCoord(tgt, _FOG_X2) + (args[3] | 0);
    sprite.data[3] = sprite.y + (args[2] | 0);
    sprite.data[4] = _fogCoord(tgt, _FOG_YPIC) + (args[4] | 0);
  } else {
    sprite.data[1] = sprite.x + (args[1] | 0);
    sprite.data[2] = _fogCoord(tgt, _FOG_X) + (args[3] | 0);
    sprite.data[3] = sprite.y + (args[2] | 0);
    sprite.data[4] = _fogCoord(tgt, _FOG_Y) + (args[4] | 0);
  }
  sprite.data[7] |= _fogBGPriority(tgt) << 8;
  _fogInitLin(sprite as never);
  sprite.callback = MovePoisonGasCloud;
}

/** 1:1 `MovePoisonGasCloud` (battle_anim_ice.c:1241) — 3 phases (sinusoidal approach,
 *  target orbit, leave screen → destroy). */
function MovePoisonGasCloud(sprite: _FogSprite): void {
  const tgt = _fog2Itf().getTarget?.() ?? 1;
  let value: number;
  switch (sprite.data[7] & 0xFF) {
    case 0:
      _fogTransLin(sprite as never);
      value = _fogSineTable[sprite.data[5] & 0xFF] ?? 0;
      sprite.x2 += value >> 4;
      if (sprite.data[6]) sprite.data[5] = (sprite.data[5] - 8) & 0xFF;
      else sprite.data[5] = (sprite.data[5] + 8) & 0xFF;
      if (sprite.data[0] <= 0) {
        sprite.data[0] = 80;
        sprite.x = _fogCoord(tgt, _FOG_X);
        sprite.data[1] = sprite.x;
        sprite.data[2] = sprite.x;
        sprite.y += sprite.y2;
        sprite.data[3] = sprite.y;
        sprite.data[4] = sprite.y + 29;
        sprite.data[7]++;
        sprite.data[5] = ((tgt & 1) !== 0) ? 204 : 80;
        sprite.y2 = 0;
        value = _fogSineTable[sprite.data[5] & 0xFF] ?? 0;
        sprite.x2 = value >> 3;
        sprite.data[5] = (sprite.data[5] + 2) & 0xFF;
        _fogInitLin(sprite as never);
      }
      break;
    case 1:
      _fogTransLin(sprite as never);
      value = _fogSineTable[sprite.data[5] & 0xFF] ?? 0;
      sprite.x2 += value >> 3;
      sprite.y2 += ((_fogSineTable[(sprite.data[5] + 0x40) & 0xFF] ?? 0) * -3) >> 8;
      {
        const var0 = (sprite.data[5] - 0x40) & 0xFFFF;
        if (var0 <= 0x7F) { if (sprite.oam) sprite.oam.priority = sprite.data[7] >> 8; }
        else { if (sprite.oam) sprite.oam.priority = (sprite.data[7] >> 8) + 1; }
        sprite.data[5] = (sprite.data[5] + 4) & 0xFF;
      }
      if (sprite.data[0] <= 0) {
        sprite.data[0] = 0x300;
        sprite.data[1] = sprite.x += sprite.x2;
        sprite.data[3] = sprite.y += sprite.y2;
        sprite.data[4] = sprite.y + 4;
        sprite.data[2] = ((tgt & 1) !== 0) ? 240 + 16 : -16;
        sprite.data[7]++;
        sprite.x2 = 0; sprite.y2 = 0;
        _fogInitLinWithSpeed(sprite);
      }
      break;
    case 2:
      if (_fogTransLin(sprite as never)) {
        if (sprite.oam && ((sprite.oam.affineMode ?? 0) & 1)) {
          _fogFreeOam(sprite.oam.matrixNum ?? 0);
          sprite.oam.affineMode = 0;
        }
        _fog2Itf().DestroyAnimSprite?.(sprite);
      }
      break;
  }
}

registerAnimCallbacks({
  InitPoisonGasCloudAnim: InitPoisonGasCloudAnim as never,
});
