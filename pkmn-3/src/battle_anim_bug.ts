/**
 * battle_anim_bug.ts — PARTIAL mirror of `src/battle_anim_bug.c` (decomp
 * pokeemeraude), massive port 2026-06-11.
 *
 * Ported (sprite callbacks, same C names):
 *   - AnimMegahornHorn (:199)            — Megahorn horn (linear translation)
 *   - AnimLeechLifeNeedle (:229)         — Leech Life needle
 *   - AnimTranslateWebThread (+_Step, :258) — String Shot/Spider Web thread (speed + Sin wave)
 *   - AnimStringWrap (+_Step, :298)      — string wrap phase 2 (blinks 51 frames)
 *   - AnimSpiderWeb (+_Step/_End, :329)  — full web in OBJ blend → fade-out
 *   - AnimTranslateStinger (:366)        — linear stinger with initial rotation
 *   - AnimMissileArc (+_Step, :414)      — arcing missile + lookahead rotation
 *
 * AnimTailGlowOrb (:470) — ported (orb wave 2026-06-11, at end of file).
 *
 * C helpers transcribed locally (absent from battle_anim_mons.ts, prefixed _):
 *   _GetBattlerSpriteCoord2, _SetAverageBattlerPositions,
 *   _InitAnimLinearTranslationWithSpeed, _ArcTan2Neg (see docstrings).
 */
import { registerAnimCallbacks } from './battle_anim';
import {
  GetBattlerSpriteCoord,
  BATTLER_COORD_X, BATTLER_COORD_Y, BATTLER_COORD_X_2, BATTLER_COORD_Y_PIC_OFFSET,
  InitSpritePosToAnimAttacker,
  StartAnimLinearTranslation, StoreSpriteCallbackInData6, SetCallbackToStoredInData6,
  InitAnimLinearTranslation, AnimTranslateLinear,
  InitAnimArcTranslation, TranslateAnimHorizontalArc,
  TrySetSpriteRotScale, DestroySpriteAndMatrix,
} from './battle_anim_mons';
import { Sin } from './trig';
import { ArcTan2 } from '../harness/runtime/decomp-bridge';
import { getRuntime } from '../harness/runtime/decomp-globals';
import { GetBattlerPosition, B_POSITION_PLAYER_LEFT, B_POSITION_OPPONENT_LEFT } from './engine/battle/util';
import { gBattleTypeFlags } from './engine/battle/state';
import { BATTLE_TYPE_DOUBLE } from './engine/battle/constants';

type _VSprite = { data: number[]; x: number; y: number; x2: number; y2: number; invisible?: boolean; callback: unknown };
function _vItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}

// ─── Small local 1:1 helpers ──────────────────────────────────────────────

/** Reinterprets the low 16 bits as signed s16 (= the decomp's (s16) cast). */
function _toS16(v: number): number { return (v << 16) >> 16; }

/** 1:1 `IsContest()` (battle_anim.c) = !gMain.inBattle — no contest mode
 *  in this game (post-truck) → always false (same model as battle_anim_mons.ts:244). */
function _IsContest(): boolean { return false; }

/** 1:1 `GetBattlerSide(battler)` = GetBattlerPosition(battler) & BIT_SIDE (0 = B_SIDE_PLAYER). */
function _GetBattlerSide(battler: number): number { return GetBattlerPosition(battler) & 1; }

/** 1:1 battle_util.c `IsDoubleBattle()` = gBattleTypeFlags & BATTLE_TYPE_DOUBLE. */
function _IsDoubleBattle(): boolean { return (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0; }

/** 1:1 macro battle.h `BATTLE_PARTNER(battler)` = battler ^ BIT_FLANK (2). */
function _BATTLE_PARTNER(battler: number): number { return battler ^ 2; }

/** 1:1 `GetBattlerSpriteCoord2(battler, coordType)` (battle_anim_mons.c:294):
 *  identical to GetBattlerSpriteCoord EXCEPT the species source for
 *  Y_PIC_OFFSET(_DEFAULT): gAnimBattlerSpecies[battler] (snapshot at animation launch)
 *  instead of the live party. Our interpreter does NOT fill
 *  gAnimBattlerSpecies (fill commented out, battle-anim-interpreter.ts:446) and
 *  Transform/Contest are not modeled → strictly identical value via
 *  delegation (documented soft debt). */
function _GetBattlerSpriteCoord2(battler: number, coordType: number): number {
  return GetBattlerSpriteCoord(battler, coordType);
}

/** 1:1 `SetAverageBattlerPositions(battler, respectMonPicOffsets, *x, *y)`
 *  (battle_anim_mons.c:2289): average of battler + partner (the battler itself
 *  outside doubles). C out-pointers → return {x, y}. */
function _SetAverageBattlerPositions(battler: number, respectMonPicOffsets: boolean): { x: number; y: number } {
  let xCoordType: number, yCoordType: number;
  if (!respectMonPicOffsets) {
    xCoordType = BATTLER_COORD_X;
    yCoordType = BATTLER_COORD_Y;
  } else {
    xCoordType = BATTLER_COORD_X_2;
    yCoordType = BATTLER_COORD_Y_PIC_OFFSET;
  }
  const battlerX = GetBattlerSpriteCoord(battler, xCoordType);
  const battlerY = GetBattlerSpriteCoord(battler, yCoordType);
  let partnerX: number, partnerY: number;
  if (_IsDoubleBattle() && !_IsContest()) {
    partnerX = GetBattlerSpriteCoord(_BATTLE_PARTNER(battler), xCoordType);
    partnerY = GetBattlerSpriteCoord(_BATTLE_PARTNER(battler), yCoordType);
  } else {
    partnerX = battlerX;
    partnerY = battlerY;
  }
  return { x: Math.trunc((battlerX + partnerX) / 2), y: Math.trunc((battlerY + partnerY) / 2) };
}

/** 1:1 `InitAnimLinearTranslationWithSpeed(sprite)` (battle_anim_mons.c:1155):
 *  data[0] = SPEED → recalculated as a frame count (|destX-startX|<<8 / speed),
 *  then InitAnimLinearTranslation. */
function _InitAnimLinearTranslationWithSpeed(sprite: _VSprite): void {
  const v1 = Math.abs(_toS16(sprite.data[2]) - _toS16(sprite.data[1])) << 8;   // int v1 = abs(data[2]-data[1]) << 8;
  sprite.data[0] = _toS16(Math.trunc(v1 / _toS16(sprite.data[0]))) ;           // data[0] = v1 / data[0]; (s16)
  InitAnimLinearTranslation(sprite as never);
}

/** 1:1 `ArcTan2Neg(x, y)` (battle_anim_mons.c:1368): u16 var = ArcTan2(x,y) ; return -var. */
function _ArcTan2Neg(x: number, y: number): number {
  return (-ArcTan2(x, y)) & 0xFFFF;
}

/** 1:1 sprite.c `StartSpriteAffineAnim(sprite, n)`: flat fields of the runtime. */
function _StartSpriteAffineAnim(sprite: unknown, n: number): void {
  const spF = sprite as { affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  spF.affineAnimNum = n;
  spF.affineAnimBeginning = true;
  spF.affineAnimEnded = false;
}

/** `DestroyAnimSprite` via the lazy surface (ESM anti-cycle). */
function _DestroyAnimSprite(sprite: unknown): void {
  _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `SetGpuReg(reg, value)` via runtime (pattern battle_anim_throw.ts:950). */
function _SetGpuReg(reg: number, value: number): void {
  getRuntime()?.SetGpuReg?.(reg, value & 0xFFFF);
}

/** 1:1 macro io_reg.h `BLDALPHA_BLEND(target1, target2)` = (target2 << 8) | target1. */
function _BLDALPHA_BLEND(target1: number, target2: number): number {
  return (target1 | (target2 << 8)) & 0xFFFF;
}

/** spriteId of the anim sprite (set by the interpreter at creation — :987). */
function _spriteIdOf(sprite: unknown): number {
  return (sprite as { spriteId?: number }).spriteId ?? -1;
}

// ─── Callbacks 1:1 ──────────────────────────────────────────────────────────

/** 1:1 `AnimMegahornHorn` (battle_anim_bug.c:199): Megahorn horn — placed near
 *  the TARGET (X_2/Y_PIC_OFFSET + x1,y1), linear translation toward (x2,y2);
 *  affine 1 + mirror of the 4 offsets if the target is on the player's side.
 *  args [x1, y1, x2, y2, duration]. */
function AnimMegahornHorn(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 6];
  const target = _vItf().getTarget?.() ?? 1;
  if (_IsContest()) {
    _StartSpriteAffineAnim(sprite, 2);
    args[2] = -args[2];   // cmd->x2 = -cmd->x2;
    args[0] = -args[0];   // cmd->x1 = -cmd->x1;
  } else if (_GetBattlerSide(target) === 0 /* B_SIDE_PLAYER */) {
    _StartSpriteAffineAnim(sprite, 1);
    args[1] = -args[1];   // cmd->y1 = -cmd->y1;
    args[2] = -args[2];   // cmd->x2 = -cmd->x2;
    args[3] = -args[3];   // cmd->y2 = -cmd->y2;
    args[0] = -args[0];   // cmd->x1 = -cmd->x1;
  }

  sprite.x = _GetBattlerSpriteCoord2(target, BATTLER_COORD_X_2) + args[0];
  sprite.y = _GetBattlerSpriteCoord2(target, BATTLER_COORD_Y_PIC_OFFSET) + args[1];
  sprite.data[0] = args[4];

  sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2) + args[2];
  sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET) + args[3];

  sprite.invisible = false;
  sprite.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

/** 1:1 `AnimLeechLifeNeedle` (battle_anim_bug.c:229): Leech Life needle —
 *  starts at (target + x,y), linear translation toward the target's center.
 *  args [x, y, duration]. */
function AnimLeechLifeNeedle(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 6];
  const target = _vItf().getTarget?.() ?? 1;
  if (_IsContest()) {
    args[0] = -args[0];   // cmd->x = -cmd->x;
    _StartSpriteAffineAnim(sprite, 2);
  } else if (_GetBattlerSide(target) === 0 /* B_SIDE_PLAYER */) {
    args[1] = -args[1];   // cmd->y = -cmd->y;
    args[0] = -args[0];   // cmd->x = -cmd->x;
  }

  sprite.x = _GetBattlerSpriteCoord2(target, BATTLER_COORD_X_2) + args[0];
  sprite.y = _GetBattlerSpriteCoord2(target, BATTLER_COORD_Y_PIC_OFFSET) + args[1];
  sprite.data[0] = args[2];

  sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
  sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET);

  sprite.invisible = false;
  sprite.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

/** 1:1 `AnimTranslateWebThread` (battle_anim_bug.c:258): web thread
 *  attacker→target (String Shot/Spider Web phase 1). args [x, y, unk2(speed),
 *  amplitude, targetsBoth]. */
function AnimTranslateWebThread(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 20, 10, 0];
  const target = _vItf().getTarget?.() ?? 1;
  if (_IsContest()) args[2] = Math.trunc(args[2] / 2);   // cmd->unk2 /= 2;

  InitSpritePosToAnimAttacker(sprite, true);
  sprite.data[0] = args[2];
  sprite.data[1] = sprite.x;
  sprite.data[3] = sprite.y;

  if (!args[4]) {
    sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
    sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET);
  } else {
    const avg = _SetAverageBattlerPositions(target, true);
    sprite.data[2] = avg.x;
    sprite.data[4] = avg.y;
  }

  _InitAnimLinearTranslationWithSpeed(sprite);
  sprite.data[5] = args[3];
  sprite.invisible = false;
  sprite.callback = AnimTranslateWebThread_Step;
}

/** 1:1 `AnimTranslateWebThread_Step` (battle_anim_bug.c:285): translation +
 *  Sin wave Sin(data[6], data[5]) on x2, phase step +13. */
function AnimTranslateWebThread_Step(sprite: _VSprite): void {
  if (AnimTranslateLinear(sprite as never)) {
    _DestroyAnimSprite(sprite);
    return;
  }

  sprite.x2 += Sin(sprite.data[6] & 0xFF, sprite.data[5]);
  sprite.data[6] = (sprite.data[6] + 13) & 0xFF;
}

/** 1:1 `AnimStringWrap` (battle_anim_bug.c:298): string (String Shot phase 2)
 *  placed on the AVERAGE position of the targets (+8 if on the player's side). args [x, y]. */
function AnimStringWrap(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;

  const avg = _SetAverageBattlerPositions(target, false);
  sprite.x = avg.x;
  sprite.y = avg.y;
  if (_GetBattlerSide(attacker) !== 0) sprite.x -= args[0];
  else sprite.x += args[0];

  sprite.y += args[1];
  if (_GetBattlerSide(target) === 0 /* B_SIDE_PLAYER */) sprite.y += 8;

  sprite.invisible = false;
  sprite.callback = AnimStringWrap_Step;
}

/** 1:1 `AnimStringWrap_Step` (battle_anim_bug.c:315): toggles invisible every
 *  3 frames; destroy at frame 51. */
function AnimStringWrap_Step(sprite: _VSprite): void {
  if (++sprite.data[0] === 3) {
    sprite.data[0] = 0;
    sprite.invisible = !sprite.invisible;   // sprite->invisible ^= 1;
  }

  if (++sprite.data[1] === 51) {
    _DestroyAnimSprite(sprite);
  }
}

/** 1:1 `AnimSpiderWeb` (battle_anim_bug.c:329): web — OBJ blend over everything
 *  (BLDCNT = TGT2_ALL | EFFECT_BLEND, alpha 16/0), then fade-out in steps. */
function AnimSpiderWeb(sprite: _VSprite): void {
  _SetGpuReg(0x50 /* REG_OFFSET_BLDCNT */, 0x3F00 | 0x40 /* BLDCNT_TGT2_ALL | BLDCNT_EFFECT_BLEND */);
  _SetGpuReg(0x52 /* REG_OFFSET_BLDALPHA */, _BLDALPHA_BLEND(16, 0));

  sprite.data[0] = 16;
  sprite.invisible = false;
  sprite.callback = AnimSpiderWeb_Step;
}

/** 1:1 `AnimSpiderWeb_Step` (battle_anim_bug.c:338): 20 full frames, then
 *  alpha decrement 1 every 2 frames → invisible → End. */
function AnimSpiderWeb_Step(sprite: _VSprite): void {
  if (sprite.data[2] < 20) {
    sprite.data[2]++;
  } else if (sprite.data[1]++ & 1) {
    sprite.data[0]--;
    _SetGpuReg(0x52 /* REG_OFFSET_BLDALPHA */, _BLDALPHA_BLEND(sprite.data[0], 16 - sprite.data[0]));

    if (sprite.data[0] === 0) {
      sprite.invisible = true;
      sprite.callback = AnimSpiderWeb_End;
    }
  }
}

/** 1:1 `AnimSpiderWeb_End` (battle_anim_bug.c:357): reset BLDCNT/BLDALPHA + destroy. */
function AnimSpiderWeb_End(sprite: _VSprite): void {
  _SetGpuReg(0x50 /* REG_OFFSET_BLDCNT */, 0);
  _SetGpuReg(0x52 /* REG_OFFSET_BLDALPHA */, 0);
  _DestroyAnimSprite(sprite);
}

/** 1:1 `AnimTranslateStinger` (battle_anim_bug.c:366): stinger (Poison Sting & co)
 *  translated linearly — initial rotation ArcTan2Neg(Δ) + 0xC000 so that it
 *  appears to fly straight. args [initialX, intialY, targetX, targetY, duration]. */
function AnimTranslateStinger(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 6];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;

  if (_IsContest()) {
    args[2] = -args[2];   // cmd->targetX = -cmd->targetX;
  } else {
    if (_GetBattlerSide(attacker) !== 0) {
      args[2] = -args[2];   // cmd->targetX = -cmd->targetX;
      args[1] = -args[1];   // cmd->intialY = -cmd->intialY;
      args[3] = -args[3];   // cmd->targetY = -cmd->targetY;
    }
  }

  if (!_IsContest() && _GetBattlerSide(attacker) === _GetBattlerSide(target)) {
    if (GetBattlerPosition(target) === B_POSITION_PLAYER_LEFT
     || GetBattlerPosition(target) === B_POSITION_OPPONENT_LEFT) {
      args[2] *= -1;   // cmd->targetX *= -1;
      args[0] *= -1;   // cmd->initialX *= -1;
    }
  }

  InitSpritePosToAnimAttacker(sprite, true);

  const lVarX = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2) + args[2];
  const lVarY = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET) + args[3];
  let rot = _ArcTan2Neg(lVarX - sprite.x, lVarY - sprite.y);
  rot = (rot + 0xC000) & 0xFFFF;
  TrySetSpriteRotScale(_spriteIdOf(sprite), false, 0x100, 0x100, rot);

  sprite.data[0] = args[4];
  sprite.data[2] = lVarX;
  sprite.data[4] = lVarY;

  sprite.invisible = false;
  sprite.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

/** 1:1 `AnimMissileArc` (battle_anim_bug.c:414): arcing missile (Pin Missile /
 *  Icicle Spear) — horizontal arc + continuous rotation in _Step.
 *  args [initialX, intialY, targetX, targetY, duration, waveAmplitude]. */
function AnimMissileArc(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 30, 0];
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;

  InitSpritePosToAnimAttacker(sprite, true);

  if (_GetBattlerSide(attacker) !== 0) args[2] = -args[2];   // cmd->targetX = -cmd->targetX;

  sprite.data[0] = args[4];
  sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2) + args[2];
  sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET) + args[3];
  sprite.data[5] = args[5];
  InitAnimArcTranslation(sprite as never);

  sprite.callback = AnimMissileArc_Step;
  sprite.invisible = true;   // 1:1: invisible on the 1st frame, _Step makes it visible.
}

/** 1:1 `AnimMissileArc_Step` (battle_anim_bug.c:433): advances the arc; orients the
 *  sprite via a LOOKAHEAD step (saves data[0..7], advances again, ArcTan2Neg
 *  of the delta + 0xC000, restores data — the lookahead's x2/y2 are KEPT, as in
 *  the decomp which does not restore them). */
function AnimMissileArc_Step(sprite: _VSprite): void {
  sprite.invisible = false;

  if (TranslateAnimHorizontalArc(sprite as never)) {
    _DestroyAnimSprite(sprite);
  } else {
    const tempData: number[] = new Array(8);
    const data = sprite.data;
    const x1 = sprite.x;      // u16 x1 = sprite->x;
    let x2 = sprite.x2;       // s16 x2 = sprite->x2;
    const y1 = sprite.y;      // u16 y1 = sprite->y;
    let y2 = sprite.y2;       // s16 y2 = sprite->y2;

    for (let i = 0; i < 8; i++) tempData[i] = data[i];

    x2 += x1;
    y2 += y1;

    if (!TranslateAnimHorizontalArc(sprite as never)) {
      let rotation = _ArcTan2Neg(sprite.x + sprite.x2 - x2, sprite.y + sprite.y2 - y2);
      rotation = (rotation + 0xC000) & 0xFFFF;
      TrySetSpriteRotScale(_spriteIdOf(sprite), false, 0x100, 0x100, rotation);

      for (let i = 0; i < 8; i++) data[i] = tempData[i];
    }
  }
}

registerAnimCallbacks({
  AnimMegahornHorn: AnimMegahornHorn as never,
  AnimLeechLifeNeedle: AnimLeechLifeNeedle as never,
  AnimTranslateWebThread: AnimTranslateWebThread as never,
  AnimStringWrap: AnimStringWrap as never,
  AnimSpiderWeb: AnimSpiderWeb as never,
  AnimTranslateStinger: AnimTranslateStinger as never,
  AnimMissileArc: AnimMissileArc as never,
});

// ════════════════════════════════════════════════════════════════════════════
// WAVE "orbs" (goal 2026-06-11) — AnimTailGlowOrb (battle_anim_bug.c:470).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 `RunStoredCallbackWhenAffineAnimEnds` (battle_anim_mons.c:729).
 *  Repo adaptation: no affine table → ended immediately (lesson "affine without
 *  table", pattern battle_anim_ice.ts:135). */
function _RunStoredCallbackWhenAffineAnimEnds(sprite: _VSprite): void {
  const spF = sprite as { affineAnimEnded?: boolean; affineAnimsTableName?: string | null };
  if (spF.affineAnimEnded || !spF.affineAnimsTableName) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `AnimTailGlowOrb` (battle_anim_bug.c:470): the Tail Glow orb lands
 *  on the chosen battler (arg 0 = relativeTo: 0 attacker / 1 target) at
 *  Y_PIC_OFFSET+18; the template's affine (sAffineAnims_TailGlowOrb — grows
 *  then pulses) plays → affine end → DestroySpriteAndMatrix. */
function AnimTailGlowOrb(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  if ((args[0] | 0) === 0 /* cmd->relativeTo == ANIM_ATTACKER */) {
    sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
    sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET) + 18;
  } else {
    sprite.x = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2);
    sprite.y = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET) + 18;
  }
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
}

registerAnimCallbacks({ AnimTailGlowOrb: AnimTailGlowOrb as never });
