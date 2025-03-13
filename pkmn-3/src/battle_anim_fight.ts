/**
 * battle_anim_fight.ts — PARTIAL mirror of `src/battle_anim_fight.c`
 * (decomp pokeemeraude), wave 3h 2026-06-11.
 * The fists/feet: AnimBasicFistOrFoot, AnimFistOrFootRandomPos,
 * AnimSpinningKickOrPunch (+ finish 20f). The gfx = ANIM_TAG_HANDS_AND_FEET
 * (generated table, anim variants by args).
 */
import { registerAnimCallbacks } from './battle_anim';
import {
  InitSpritePosToAnimAttacker, InitSpritePosToAnimTarget, GetBattlerSpriteCoord,
  StartAnimLinearTranslation, InitAnimLinearTranslation, AnimTranslateLinear,
  AnimTranslateLinear_WithFollowup, StoreSpriteCallbackInData6, SetCallbackToStoredInData6,
  DestroySpriteAndMatrix,
  BATTLER_COORD_X, BATTLER_COORD_Y, BATTLER_COORD_X_2, BATTLER_COORD_Y_PIC_OFFSET,
} from './battle_anim_mons';
import { Sin } from './trig';
import {
  GetBattlerPosition, B_POSITION_PLAYER_LEFT, B_POSITION_PLAYER_RIGHT, B_POSITION_OPPONENT_RIGHT,
} from './engine/battle/util';
import { getRuntime } from '../harness/runtime/decomp-globals';
import { CreateSprite as _CreateSpriteFromTemplate, DestroySprite, FreeOamMatrix, MAX_SPRITES } from './sprite';
import { lookupAnimTemplate } from './engine/battle/battle-anim-registry';

type _FSprite = { data: number[]; x: number; y: number; x2: number; y2: number; invisible?: boolean; callback: unknown };
function _fItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _startAnim(sprite: unknown, num: number): void {
  const spA = sprite as { anims?: unknown; animNum?: number; animBeginning?: boolean; animEnded?: boolean };
  if (spA.anims && num >= 0) { spA.animNum = num; spA.animBeginning = true; spA.animEnded = false; }
}
function _waitThenDestroy(sprite: _FSprite): void {
  if (--sprite.data[0] <= 0) _fItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimBasicFistOrFoot`: args [x, y, duration, anchor, animNum]. */
function AnimBasicFistOrFoot(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 30, 0, 0];
  _startAnim(sprite, args[4] | 0);
  if ((args[3] | 0) === 0) InitSpritePosToAnimAttacker(sprite as never, true);
  else InitSpritePosToAnimTarget(sprite as never, true);
  sprite.invisible = false;
  sprite.data[0] = args[2] | 0;
  sprite.callback = _waitThenDestroy;
}

/** 1:1 `AnimFistOrFootRandomPos`: random position ON the battler
 *  (local LCG — decomp Random2), args [anchor, duration, animNum(-1=random)]. */
let _lcg = 0x1234;
function _rand2(): number { _lcg = (_lcg * 1103515245 + 24691) & 0xFFFFFFFF; return (_lcg >>> 16) & 0xFFFF; }
function AnimFistOrFootRandomPos(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 30, -1];
  const battler = (args[0] | 0) === 0 ? (_fItf().getAttacker?.() ?? 0) : (_fItf().getTarget?.() ?? 1);
  let animNum = args[2] | 0;
  if (animNum < 0) animNum = _rand2() % 5;
  _startAnim(sprite, animNum);
  sprite.x = GetBattlerSpriteCoord(battler, 2);
  sprite.y = GetBattlerSpriteCoord(battler, 3);
  // battler width/height: approx 64x64 (GetBattlerSpriteCoordAttr — soft debt)
  const xMod = 32, yMod = 16;
  let x = _rand2() % xMod;
  let y = _rand2() % yMod;
  if (_rand2() & 1) x = -x;
  if (_rand2() & 1) y = -y;
  if ((battler & 1) === 0) y -= 16;
  sprite.x += x;
  sprite.y += y;
  sprite.invisible = false;
  sprite.data[0] = args[1] | 0;
  // 1:1 c:502-507: decorative impact splat created UNDER the fist/foot
  // (gBasicHitSplatSpriteTemplate, affine anim 0, callback SpriteCallbackDummy).
  const sub = ((sprite as { subpriority?: number }).subpriority ?? 0) + 1;
  const tpl = lookupAnimTemplate('gBasicHitSplatSpriteTemplate');
  const splatId = tpl ? _CreateSpriteFromTemplate(tpl as never, sprite.x, sprite.y, sub) : MAX_SPRITES;
  sprite.data[7] = splatId;
  if (splatId !== MAX_SPRITES) {
    const splat = _fGSprites()?.[splatId];
    if (splat) {
      _StartSpriteAffineAnim(splat, 0);
      splat.callback = _spriteCallbackDummy as never;
    }
  }
  sprite.callback = AnimFistOrFootRandomPos_Step;
}

/** 1:1 `SpriteCallbackDummy` (sprite.c) — no-op: the impact splat does not animate on its own. */
function _spriteCallbackDummy(): void {}
/** Runtime gSprites access (same source as _rtF). */
function _fGSprites(): Array<{ matrixNum?: number; callback?: unknown } | undefined> | undefined {
  return (getRuntime() as { gSprites?: Array<{ matrixNum?: number; callback?: unknown } | undefined> } | null)?.gSprites;
}

/** 1:1 `AnimFistOrFootRandomPos_Step` (battle_anim_fight.c:512): waits data[0]
 *  frames, then frees the matrix + destroys the impact splat (data[7]) before
 *  destroying itself. */
function AnimFistOrFootRandomPos_Step(sprite: _FSprite): void {
  if (sprite.data[0] === 0) {
    if (sprite.data[7] !== MAX_SPRITES) {
      // 1:1 c:518-519: FreeOamMatrix(splat.oam.matrixNum) + DestroySprite.
      // Guard matrixNum>0: AnimSpriteTemplate.oam does not carry the decomp's
      // affineMode (gOamData_AffineNormal_ObjBlend_32x32) → a non-affine splat is possible,
      // matrixNum 0 = SHARED identity slot (never free it). Cited substrate.
      const splat = _fGSprites()?.[sprite.data[7]];
      const mtx = splat?.matrixNum ?? 0;
      if (mtx > 0) FreeOamMatrix(mtx);
      DestroySprite(sprite.data[7]);
    }
    _fItf().DestroyAnimSprite?.(sprite);
  } else {
    sprite.data[0]--;
  }
}

/** 1:1 sprite.c `StartSpriteAffineAnim(sprite, n)`: FLAT fields of the runtime
 *  (repo pattern, local copy). */
function _StartSpriteAffineAnim(sprite: unknown, n: number): void {
  const spF = sprite as { affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  spF.affineAnimNum = n;
  spF.affineAnimBeginning = true;
  spF.affineAnimEnded = false;
}

/** 1:1 `AnimSpinningKickOrPunch` (battle_anim_fight.c:612): args [x, y,
 *  animNum, spin duration] — spin (duration), then Finish. */
function AnimSpinningKickOrPunch(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 30];
  InitSpritePosToAnimTarget(sprite as never, true);
  _startAnim(sprite, args[2] | 0);
  sprite.invisible = false;
  sprite.data[0] = args[3] | 0;
  sprite.callback = _WaitAnimForDuration;
  StoreSpriteCallbackInData6(sprite as never, AnimSpinningKickOrPunchFinish as never);
}

/** 1:1 `AnimSpinningKickOrPunchFinish` (battle_anim_fight.c:622): reset of
 *  the PAUSED affine anim 0 (the fist/foot reappears at full size, frozen)
 *  then 20 frames of waiting → destroy. */
function AnimSpinningKickOrPunchFinish(sprite: _FSprite): void {
  _StartSpriteAffineAnim(sprite, 0);
  (sprite as unknown as { affineAnimPaused?: boolean }).affineAnimPaused = true;  // sprite->affineAnimPaused = 1;
  sprite.data[0] = 20;
  sprite.callback = _WaitAnimForDuration;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

registerAnimCallbacks({
  AnimBasicFistOrFoot: AnimBasicFistOrFoot as never,
  AnimFistOrFootRandomPos: AnimFistOrFootRandomPos as never,
  AnimSpinningKickOrPunch: AnimSpinningKickOrPunch as never,
});

// ════════════════════════════════════════════════════════════════════════════
// Wave 2026-06-11 (continued) — 1:1 mirror of the rest of battle_anim_fight.c:
// CrossChop, SlidingKick, Stomp, DizzyPunch, BrickBreak (wall + shards),
// Superpower (orb + rocks + fireball), ArmThrust, Revenge, FocusPunch,
// JumpKick / SlideHandOrFootToTarget (KarateChop & co).
// ════════════════════════════════════════════════════════════════════════════

// ── Local plumbing (decomp helpers outside battle_anim_fight.c.c, transcribed with a _ prefix) ────

/** 1:1 `IsContest()`: no contests in this web runtime → always false
 *  (branch structure kept as is). */
function _IsContest(): boolean { return false; }

/** 1:1 `GetBattlerSide(battler)` = GetBattlerPosition(battler) & BIT_SIDE(1).
 *  0 = B_SIDE_PLAYER. */
function _GetBattlerSide(battler: number): number { return GetBattlerPosition(battler) & 1; }

/** Nominal `DestroyAnimSprite` wrapper (lazy surface) for data6 storage. */
function _DestroyAnimSprite(sprite: unknown): void { _fItf().DestroyAnimSprite?.(sprite); }

/** 1:1 `WaitAnimForDuration` (battle_anim_mons.c:551): decrements data[0],
 *  then chains to the callback stored in data6. */
function _WaitAnimForDuration(sprite: _FSprite): void {
  if (sprite.data[0] > 0) sprite.data[0]--;
  else SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `RunStoredCallbackWhenAnimEnds` (battle_anim_mons.c:735): waits for
 *  sprite->animEnded, then chains data6. */
function _RunStoredCallbackWhenAnimEnds(sprite: _FSprite): void {
  if ((sprite as unknown as { animEnded?: boolean }).animEnded) SetCallbackToStoredInData6(sprite as never);
}

/** Lazy runtime access (SetGpuReg/GetGpuReg + live OAM) — same pattern as
 *  battle_anim_throw.ts. */
function _rtF(): {
  SetGpuReg?: (off: number, v: number) => void;
  GetGpuReg?: (off: number) => number;
  gba?: { oam?: Array<{ tileId: number; priority: number }> };
} | null {
  return (getRuntime() as never) ?? null;
}

/** 1:1 `GetBattlerSpriteBGPriority` (battle_anim_mons.c:2063):
 *  GetAnimBgAttribute(2 or 1, BG_ANIM_PRIORITY) = BGxCNT & 3 depending on the position. */
function _GetBattlerSpriteBGPriority(battler: number): number {
  const position = GetBattlerPosition(battler);
  if (_IsContest())
    return 2;
  else if (position === B_POSITION_PLAYER_LEFT || position === B_POSITION_OPPONENT_RIGHT)
    return (_rtF()?.GetGpuReg?.(0x00C /* REG_OFFSET_BG2CNT */) ?? 0) & 3;
  else
    return (_rtF()?.GetGpuReg?.(0x00A /* REG_OFFSET_BG1CNT */) ?? 0) & 3;
}

/** Mirror of `sprite->oam.priority = N`: pushes the BG priority into the sprite's
 *  live OAM entry (the runtime sync does not propagate `priority`). */
function _setOamPriority(sprite: unknown, priority: number): void {
  const sp = sprite as { oamIndex?: number };
  const oam = sp.oamIndex !== undefined ? _rtF()?.gba?.oam?.[sp.oamIndex] : undefined;
  if (oam) oam.priority = priority & 3;
}

/** Mirror of `sprite->oam.tileNum += delta`: shifts the sprite's tile base
 *  (tileBase, re-read by the anim tick) AND the live OAM entry. */
function _addOamTile(sprite: unknown, delta: number): void {
  const sp = sprite as { tileBase?: number; oamIndex?: number };
  if (typeof sp.tileBase === 'number') sp.tileBase += delta;
  const oam = sp.oamIndex !== undefined ? _rtF()?.gba?.oam?.[sp.oamIndex] : undefined;
  if (oam) oam.tileId += delta;
}

/** 1:1 `StorePointerInVars` (battle_anim_mons.c:1947): splits a
 *  32-bit value into two s16 slots (lo/hi). */
function _StorePointerInVars(data: number[], loIdx: number, hiIdx: number, value: number): void {
  data[loIdx] = value & 0xFFFF;
  data[hiIdx] = (value >> 16) & 0xFFFF;
}

/** 1:1 `LoadPointerFromVars` (battle_anim_mons.c:1954): recomposes the signed
 *  32-bit value from (u16)lo | ((u16)hi << 16). */
function _LoadPointerFromVars(lo: number, hi: number): number {
  return ((lo & 0xFFFF) | ((hi & 0xFFFF) << 16)) | 0;
}

/** 1:1 `AnimTravelDiagonally` (battle_anim_mons.c:1591): linear translation
 *  toward (battler coord + args[2..3]) over args[4] frames; args[5] = anchor,
 *  args[6] = coordType (0 = Y_PIC_OFFSET/respect offsets). NB: the unconditional
 *  double InitSpritePosToAnimTarget is IN the decomp (GF quirk). */
function _AnimTravelDiagonally(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0, 0, 0];
  let respectMonPicOffsets: boolean;
  let coordType: number;
  if (!args[6]) {
    respectMonPicOffsets = true;
    coordType = BATTLER_COORD_Y_PIC_OFFSET;
  } else {
    respectMonPicOffsets = false;
    coordType = BATTLER_COORD_Y;
  }
  let battler: number;
  if ((args[5] | 0) === 0 /* ANIM_ATTACKER */) {
    InitSpritePosToAnimAttacker(sprite as never, respectMonPicOffsets);
    battler = _fItf().getAttacker?.() ?? 0;
  } else {
    InitSpritePosToAnimTarget(sprite as never, respectMonPicOffsets);
    battler = _fItf().getTarget?.() ?? 1;
  }
  if (_GetBattlerSide(_fItf().getAttacker?.() ?? 0))
    args[2] = -args[2];
  InitSpritePosToAnimTarget(sprite as never, respectMonPicOffsets);
  sprite.data[0] = args[4] | 0;
  sprite.data[2] = GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2) + (args[2] | 0);
  sprite.data[4] = GetBattlerSpriteCoord(battler, coordType) + (args[3] | 0);
  sprite.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

// ── Callbacks of battle_anim_fight.c ─────────────────────────────────────────

/** 1:1 `AnimSlideHandOrFootToTarget` (battle_anim_fight.c:421): hand/foot
 *  (KarateChop & co) that slides diagonally toward the target; args[7]==1 →
 *  mirror of the offsets on the opponent's side; args[6] = animNum (zeroed before the travel). */
function AnimSlideHandOrFootToTarget(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0, 0, 0];
  if ((args[7] | 0) === 1 && _GetBattlerSide(_fItf().getAttacker?.() ?? 0) !== 0 /* != B_SIDE_PLAYER */) {
    args[1] = -args[1];
    args[3] = -args[3];
  }
  _startAnim(sprite, args[6] | 0);
  args[6] = 0;
  sprite.invisible = false;
  _AnimTravelDiagonally(sprite);
}

/** 1:1 `AnimJumpKick` (battle_anim_fight.c:434): contest-mirror variant of
 *  AnimSlideHandOrFootToTarget (IsContest=false here → direct delegation). */
function AnimJumpKick(sprite: _FSprite): void {
  if (_IsContest()) {
    const args = _fItf().getArgs?.() ?? [0, 0, 0, 0];
    args[1] = -args[1];
    args[3] = -args[3];
  }
  AnimSlideHandOrFootToTarget(sprite);
}

/** 1:1 `AnimCrossChopHand` (battle_anim_fight.c:530): hand that moves apart by
 *  20px (left/right depending on args[2], hFlip on the right) over 30 frames, then returns. */
function AnimCrossChopHand(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0];
  InitSpritePosToAnimTarget(sprite as never, true);
  sprite.invisible = false;
  sprite.data[0] = 30;
  if ((args[2] | 0) === 0) {
    sprite.data[2] = sprite.x - 20;
  } else {
    sprite.data[2] = sprite.x + 20;
    (sprite as unknown as { hFlip?: boolean }).hFlip = true;
  }
  sprite.data[4] = sprite.y - 20;
  sprite.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(sprite as never, AnimCrossChopHand_Step as never);
}

/** 1:1 `AnimCrossChopHand_Step` (battle_anim_fight.c:550): at frame 11,
 *  folds x2/y2 into x/y and relaunches a return translation (8 frames) → destroy. */
function AnimCrossChopHand_Step(sprite: _FSprite): void {
  if (++sprite.data[5] === 11) {
    sprite.data[2] = sprite.x - sprite.x2;
    sprite.data[4] = sprite.y - sprite.y2;
    sprite.data[0] = 8;
    sprite.x += sprite.x2;
    sprite.y += sprite.y2;
    sprite.y2 = 0;
    sprite.x2 = 0;
    sprite.callback = StartAnimLinearTranslation;
    StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
  }
}

/** 1:1 `AnimSlidingKick` (battle_anim_fight.c:568): foot (Rolling Kick /
 *  Low Kick) that slides args[2] px over args[3] frames with a Sin bounce
 *  (amplitude args[5], phase step args[4]). BATTLE_PARTNER = battler^2. */
function AnimSlidingKick(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0];
  const attacker = _fItf().getAttacker?.() ?? 0;
  const target = _fItf().getTarget?.() ?? 1;
  if ((attacker ^ 2) === target && GetBattlerPosition(target) < B_POSITION_PLAYER_RIGHT)
    args[0] *= -1;
  InitSpritePosToAnimTarget(sprite as never, true);
  if (_GetBattlerSide(attacker) !== 0 /* != B_SIDE_PLAYER */)
    args[2] = -args[2];
  sprite.invisible = false;
  sprite.data[0] = args[3] | 0;
  sprite.data[1] = sprite.x;
  sprite.data[2] = sprite.x + (args[2] | 0);
  sprite.data[3] = sprite.y;
  sprite.data[4] = sprite.y;
  InitAnimLinearTranslation(sprite as never);
  sprite.data[5] = args[5] | 0;
  sprite.data[6] = args[4] | 0;
  sprite.data[7] = 0;
  sprite.callback = AnimSlidingKick_Step;
}

/** 1:1 `AnimSlidingKick_Step` (battle_anim_fight.c:593): translation + Sin bump
 *  on y2; destroy at the end of the translation. */
function AnimSlidingKick_Step(sprite: _FSprite): void {
  if (!AnimTranslateLinear(sprite as never)) {
    sprite.y2 += Sin((sprite.data[7] >> 8) & 0xFF, sprite.data[5]);
    sprite.data[7] += sprite.data[6];
  } else {
    _fItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimStompFoot` (battle_anim_fight.c:636): Stomp's foot — initial wait
 *  args[2] frames above the target. */
function AnimStompFoot(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0];
  InitSpritePosToAnimTarget(sprite as never, true);
  sprite.invisible = false;
  sprite.data[0] = args[2] | 0;
  sprite.callback = AnimStompFoot_Step;
}

/** 1:1 `AnimStompFoot_Step` (battle_anim_fight.c:644): end of the wait →
 *  translation 6 frames toward (X_2, Y_PIC_OFFSET) of the target. */
function AnimStompFoot_Step(sprite: _FSprite): void {
  if (--sprite.data[0] === -1) {
    sprite.data[0] = 6;
    sprite.data[2] = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_X_2);
    sprite.data[4] = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_Y_PIC_OFFSET);
    sprite.callback = StartAnimLinearTranslation;
    StoreSpriteCallbackInData6(sprite as never, AnimStompFoot_End as never);
  }
}

/** 1:1 `AnimStompFoot_End` (battle_anim_fight.c:657): pause 15 frames in
 *  place, then destroy. */
function AnimStompFoot_End(sprite: _FSprite): void {
  sprite.data[0] = 15;
  sprite.callback = _WaitAnimForDuration;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

/** 1:1 `AnimDizzyPunchDuck` (battle_anim_fight.c:665): Dizzy Punch duck —
 *  X fixed-point drift (args[2]) + Sin wave (amplitude args[3]), blinks
 *  past phase 100, destroy past 120. */
function AnimDizzyPunchDuck(sprite: _FSprite): void {
  if (sprite.data[0] === 0) {
    const args = _fItf().getArgs?.() ?? [0, 0, 0, 0];
    InitSpritePosToAnimTarget(sprite as never, true);
    sprite.invisible = false;
    sprite.data[1] = args[2] | 0;
    sprite.data[2] = args[3] | 0;
    sprite.data[0]++;
  } else {
    sprite.data[4] += sprite.data[1];
    sprite.x2 = sprite.data[4] >> 8;
    sprite.y2 = Sin(sprite.data[3] & 0xFF, sprite.data[2]);
    sprite.data[3] = (sprite.data[3] + 3) & 0xFF;
    if (sprite.data[3] > 100)
      sprite.invisible = (sprite.data[3] % 2) !== 0;
    if (sprite.data[3] > 120)
      _fItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimBrickBreakWall` (battle_anim_fight.c:690): the blue wall of
 *  Brick Break — args [anchor, x, y, holdFrames, shakeFrames]. */
function AnimBrickBreakWall(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  if ((args[0] | 0) === 0 /* ANIM_ATTACKER */) {
    sprite.x = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_X);
    sprite.y = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_Y);
  } else {
    sprite.x = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_X);
    sprite.y = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_Y);
  }
  sprite.x += args[1] | 0;
  sprite.y += args[2] | 0;
  sprite.invisible = false;
  sprite.data[0] = 0;
  sprite.data[1] = args[3] | 0;
  sprite.data[2] = args[4] | 0;
  sprite.data[3] = 0;
  sprite.callback = AnimBrickBreakWall_Step;
}

/** 1:1 `AnimBrickBreakWall_Step` (battle_anim_fight.c:713): hold data[1]
 *  frames, then shake x2 = ±2 every 2 frames for data[2] frames. */
function AnimBrickBreakWall_Step(sprite: _FSprite): void {
  switch (sprite.data[0]) {
    case 0:
      if (--sprite.data[1] === 0) {
        if (sprite.data[2] === 0)
          _fItf().DestroyAnimSprite?.(sprite);
        else
          sprite.data[0]++;
      }
      break;
    case 1:
      if (++sprite.data[1] > 1) {
        sprite.data[1] = 0;
        sprite.data[3]++;
        if (sprite.data[3] & 1)
          sprite.x2 = 2;
        else
          sprite.x2 = -2;
      }
      if (--sprite.data[2] === 0)
        _fItf().DestroyAnimSprite?.(sprite);
      break;
  }
}

/** 1:1 `AnimBrickBreakWallShard` (battle_anim_fight.c:744): wall shard —
 *  args [anchor, shardId 0-3 (tile + direction ±3/±3), x, y]. */
function AnimBrickBreakWallShard(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 0];
  if ((args[0] | 0) === 0 /* ANIM_ATTACKER */) {
    sprite.x = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_X) + (args[2] | 0);
    sprite.y = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_Y) + (args[3] | 0);
  } else {
    sprite.x = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_X) + (args[2] | 0);
    sprite.y = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_Y) + (args[3] | 0);
  }
  _addOamTile(sprite, (args[1] | 0) * 16);  // sprite->oam.tileNum += gBattleAnimArgs[1] * 16;
  sprite.invisible = false;
  sprite.data[0] = 0;
  switch (args[1] | 0) {
    case 0:
      sprite.data[6] = -3;
      sprite.data[7] = -3;
      break;
    case 1:
      sprite.data[6] = 3;
      sprite.data[7] = -3;
      break;
    case 2:
      sprite.data[6] = -3;
      sprite.data[7] = 3;
      break;
    case 3:
      sprite.data[6] = 3;
      sprite.data[7] = 3;
      break;
    default:
      _fItf().DestroyAnimSprite?.(sprite);
      return;
  }
  sprite.callback = AnimBrickBreakWallShard_Step;
}

/** 1:1 `AnimBrickBreakWallShard_Step` (battle_anim_fight.c:786): flies
 *  diagonally (data[6]/data[7] px/frame) for 40 frames, then destroy. */
function AnimBrickBreakWallShard_Step(sprite: _FSprite): void {
  sprite.x += sprite.data[6];
  sprite.y += sprite.data[7];
  if (++sprite.data[0] > 40)
    _fItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimSuperpowerOrb` (battle_anim_fight.c:795): the Superpower orb —
 *  grows (affine) for 180 frames on the attacker, then flies to the other battler.
 *  NB: the decomp reads `gBattlerAttacker` for the coords; during a move's anim
 *  gBattleAnimAttacker == gBattlerAttacker → getAttacker() is exact. */
function AnimSuperpowerOrb(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0];
  if ((args[0] | 0) === 0 /* ANIM_ATTACKER */) {
    sprite.x = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_X_2);
    sprite.y = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_Y_PIC_OFFSET);
    _setOamPriority(sprite, _GetBattlerSpriteBGPriority(_fItf().getAttacker?.() ?? 0));
    sprite.data[7] = _fItf().getTarget?.() ?? 1;
  } else {
    _setOamPriority(sprite, _GetBattlerSpriteBGPriority(_fItf().getTarget?.() ?? 1));
    sprite.data[7] = _fItf().getAttacker?.() ?? 0;
  }
  sprite.invisible = false;
  sprite.data[0] = 0;
  sprite.data[1] = 12;
  sprite.data[2] = 8;
  sprite.callback = AnimSuperpowerOrb_Step;
}

/** 1:1 `AnimSuperpowerOrb_Step` (battle_anim_fight.c:816): at frame 180,
 *  cuts the blending (BLDCNT=0) and translates toward the battler data[7] over 16
 *  frames → DestroySpriteAndMatrix. */
function AnimSuperpowerOrb_Step(sprite: _FSprite): void {
  if (++sprite.data[0] === 180) {
    _rtF()?.SetGpuReg?.(0x050 /* REG_OFFSET_BLDCNT */, 0);
    sprite.data[0] = 16;
    sprite.data[1] = sprite.x;
    sprite.data[2] = GetBattlerSpriteCoord(sprite.data[7], BATTLER_COORD_X_2);
    sprite.data[3] = sprite.y;
    sprite.data[4] = GetBattlerSpriteCoord(sprite.data[7], BATTLER_COORD_Y_PIC_OFFSET);
    InitAnimLinearTranslation(sprite as never);
    StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
    sprite.callback = AnimTranslateLinear_WithFollowup;
  }
}

/** 1:1 `AnimSuperpowerRock` (battle_anim_fight.c:835): floating rock —
 *  args [x, yVel fixed-point, tile variant (×4), fall delay]. Y 32-bit
 *  (y<<8) packed into data[4]/data[5] (StorePointerInVars). */
function AnimSuperpowerRock(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 0];
  sprite.x = args[0] | 0;
  sprite.y = 120;
  sprite.invisible = false;
  sprite.data[0] = args[3] | 0;
  _StorePointerInVars(sprite.data, 4, 5, sprite.y << 8);
  sprite.data[6] = args[1] | 0;
  _addOamTile(sprite, (args[2] | 0) * 4);  // sprite->oam.tileNum += gBattleAnimArgs[2] * 4;
  sprite.callback = AnimSuperpowerRock_Step1;
}

/** 1:1 `AnimSuperpowerRock_Step1` (battle_anim_fight.c:849): rises (y 32-bit
 *  -= data[6] per frame) for data[0] frames (destroy if y < -8), then arms
 *  the attacker→target trajectory (deltas ×16) and moves on to Step2. */
function AnimSuperpowerRock_Step1(sprite: _FSprite): void {
  if (sprite.data[0] !== 0) {
    let var0 = _LoadPointerFromVars(sprite.data[4], sprite.data[5]);
    var0 -= sprite.data[6];
    _StorePointerInVars(sprite.data, 4, 5, var0);
    sprite.y = var0 >> 8;
    if (sprite.y < -8)
      _fItf().DestroyAnimSprite?.(sprite);
    else
      sprite.data[0]--;
  } else {
    const pos0 = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_X_2);
    const pos1 = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_Y_PIC_OFFSET);
    const pos2 = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_X_2);
    const pos3 = GetBattlerSpriteCoord(_fItf().getTarget?.() ?? 1, BATTLER_COORD_Y_PIC_OFFSET);
    sprite.data[0] = pos2 - pos0;
    sprite.data[1] = pos3 - pos1;
    sprite.data[2] = sprite.x << 4;
    sprite.data[3] = sprite.y << 4;
    sprite.callback = AnimSuperpowerRock_Step2;
  }
}

/** 1:1 `AnimSuperpowerRock_Step2` (battle_anim_fight.c:882): advances in
 *  fixed-point ×16 toward the target; destroy off-screen (edgeX u16 > 256,
 *  y < -8 or y > 120). */
function AnimSuperpowerRock_Step2(sprite: _FSprite): void {
  sprite.data[2] += sprite.data[0];
  sprite.data[3] += sprite.data[1];
  sprite.x = sprite.data[2] >> 4;
  sprite.y = sprite.data[3] >> 4;
  const edgeX = (sprite.x + 8) & 0xFFFF;  // u16 edgeX = sprite->x + 8;
  if (edgeX > 256 || sprite.y < -8 || sprite.y > 120)
    _fItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimSuperpowerFireball` (battle_anim_fight.c:896): Superpower meteor —
 *  translates over 16 frames toward the other battler; OAM flips
 *  (matrixNum |= H/VFLIP, sprite AffineOff → runtime hFlip/vFlip) on the player's side.
 *  Same gBattlerAttacker == gBattleAnimAttacker note as the orb. */
function AnimSuperpowerFireball(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0];
  let battler: number;
  if ((args[0] | 0) === 0 /* ANIM_ATTACKER */) {
    sprite.x = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_X_2);
    sprite.y = GetBattlerSpriteCoord(_fItf().getAttacker?.() ?? 0, BATTLER_COORD_Y_PIC_OFFSET);
    battler = _fItf().getTarget?.() ?? 1;
    _setOamPriority(sprite, _GetBattlerSpriteBGPriority(_fItf().getAttacker?.() ?? 0));
  } else {
    battler = _fItf().getAttacker?.() ?? 0;
    _setOamPriority(sprite, _GetBattlerSpriteBGPriority(_fItf().getTarget?.() ?? 1));
  }
  const spFlip = sprite as unknown as { hFlip?: boolean; vFlip?: boolean };
  if (_IsContest())
    spFlip.hFlip = true;                       // oam.matrixNum |= ST_OAM_HFLIP
  else if (_GetBattlerSide(battler) === 0 /* B_SIDE_PLAYER */) {
    spFlip.hFlip = true;                       // oam.matrixNum |= ST_OAM_HFLIP | ST_OAM_VFLIP
    spFlip.vFlip = true;
  }
  sprite.invisible = false;
  sprite.data[0] = 16;
  sprite.data[1] = sprite.x;
  sprite.data[2] = GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2);
  sprite.data[3] = sprite.y;
  sprite.data[4] = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y_PIC_OFFSET);
  InitAnimLinearTranslation(sprite as never);
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
  sprite.callback = AnimTranslateLinear_WithFollowup;
}

/** 1:1 `AnimArmThrustHit` (battle_anim_fight.c:937): Arm Thrust palm on
 *  the target — args [x2, y2, duration, animNum]. turn = gAnimMoveTurn (exposed
 *  2026-06-12, dead wire #7 settled) → the L/R alternation of multi-hit moves. */
function AnimArmThrustHit(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0, 0];
  const target = _fItf().getTarget?.() ?? 1;
  sprite.x = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.data[1] = args[3] | 0;
  sprite.data[2] = args[0] | 0;
  sprite.data[3] = args[1] | 0;
  sprite.data[4] = args[2] | 0;
  let turn = (_fItf() as { getAnimMoveTurn?: () => number }).getAnimMoveTurn?.() ?? 0;
  if (_GetBattlerSide(target) === 0 /* B_SIDE_PLAYER */)
    turn++;
  if (turn & 1) {
    sprite.data[2] = -sprite.data[2];
    sprite.data[1]++;
  }
  _startAnim(sprite, sprite.data[1]);
  sprite.x2 = sprite.data[2];
  sprite.y2 = sprite.data[3];
  sprite.invisible = false;
  sprite.callback = AnimArmThrustHit_Step;
}

/** 1:1 `AnimArmThrustHit_Step` (battle_anim_fight.c:929): destroy when
 *  data[0] reaches the duration data[4]. */
function AnimArmThrustHit_Step(sprite: _FSprite): void {
  if (sprite.data[0] === sprite.data[4])
    _fItf().DestroyAnimSprite?.(sprite);
  sprite.data[0]++;
}

/** 1:1 `AnimRevengeScratch` (battle_anim_fight.c:964): purple scratch of
 *  Revenge — anim 1 (vFlip) on the opponent's side; plays the anim, then destroy
 *  (RunStoredCallbackWhenAnimEnds). */
function AnimRevengeScratch(sprite: _FSprite): void {
  const args = _fItf().getArgs?.() ?? [0, 0, 0];
  if ((args[2] | 0) === 0 /* ANIM_ATTACKER */)
    InitSpritePosToAnimAttacker(sprite as never, false);
  else
    InitSpritePosToAnimTarget(sprite as never, false);
  sprite.invisible = false;
  if (_IsContest())
    _startAnim(sprite, 2);
  else if (_GetBattlerSide(_fItf().getAttacker?.() ?? 0) !== 0 /* != B_SIDE_PLAYER */)
    _startAnim(sprite, 1);
  sprite.callback = _RunStoredCallbackWhenAnimEnds;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

/** 1:1 `AnimFocusPunchFist` (battle_anim_fight.c:985): the Focus Punch
 *  fist — after the end of the affine anim (shrinking), shakes in X
 *  (Sin step 40, amplitude 2) for 40 frames, then destroy. */
function AnimFocusPunchFist(sprite: _FSprite): void {
  sprite.invisible = false;
  if ((sprite as unknown as { affineAnimEnded?: boolean }).affineAnimEnded) {
    sprite.data[1] = (sprite.data[1] + 40) & 0xFF;
    sprite.x2 = Sin(sprite.data[1], 2);
    if (++sprite.data[0] > 40)
      _fItf().DestroyAnimSprite?.(sprite);
  }
}

registerAnimCallbacks({
  AnimSlideHandOrFootToTarget: AnimSlideHandOrFootToTarget as never,
  AnimJumpKick: AnimJumpKick as never,
  AnimCrossChopHand: AnimCrossChopHand as never,
  AnimSlidingKick: AnimSlidingKick as never,
  AnimStompFoot: AnimStompFoot as never,
  AnimDizzyPunchDuck: AnimDizzyPunchDuck as never,
  AnimBrickBreakWall: AnimBrickBreakWall as never,
  AnimBrickBreakWallShard: AnimBrickBreakWallShard as never,
  AnimSuperpowerOrb: AnimSuperpowerOrb as never,
  AnimSuperpowerRock: AnimSuperpowerRock as never,
  AnimSuperpowerFireball: AnimSuperpowerFireball as never,
  AnimArmThrustHit: AnimArmThrustHit as never,
  AnimRevengeScratch: AnimRevengeScratch as never,
  AnimFocusPunchFist: AnimFocusPunchFist as never,
});

// ════════════════════════════════════════════════════════════════════════════
// PUBLIC symbol `AnimTravelDiagonally` (battle_anim_mons.c:1591). The 1:1 body
// lives ABOVE (_AnimTravelDiagonally :182, transcribed in THIS file — the nearest
// batch — because battle_anim_mons.ts is frozen). Public wrapper WITHOUT
// duplicating the body, registered under the exact C name for the templates that
// reference it directly (gSnoreZSpriteTemplate — Snore — via the generated
// bridge). TO BE MOVED into battle_anim_mons.ts if the freeze is lifted.
// ════════════════════════════════════════════════════════════════════════════
export function AnimTravelDiagonally(sprite: unknown): void {
  _AnimTravelDiagonally(sprite as never);
}
registerAnimCallbacks({ AnimTravelDiagonally: AnimTravelDiagonally as never });

// --- WAVE F65a: AnimTask_MoveSkyUppercutBg (battle_anim_fight.c.c:996-1035) -------------
// The background accelerates diagonally (X 1280/f Q8.8 after delay arg0, Y 2816/f)
// until the signal args[7] = -1 (UpdateAnimBg3ScreenSize F34).
function _suItf(): { getArgs?: () => number[]; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _suBg3(dx: number, dy: number): void {
  const g = globalThis as Record<string, unknown>;
  g.gBattle_BG3_X = (((g.gBattle_BG3_X as number) | 0) + dx) & 0xFFFF;
  g.gBattle_BG3_Y = (((g.gBattle_BG3_Y as number) | 0) + dy) & 0xFFFF;
}
function _suSetBg3(x: number, y: number): void {
  const g = globalThis as Record<string, unknown>;
  g.gBattle_BG3_X = x;
  g.gBattle_BG3_Y = y;
}
function _suScreenSize(large: boolean): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { gba?: { bg: (i: number) => { config: { screenSize: number } } } } | undefined;
  const cfg = rt?.gba?.bg(3)?.config;
  if (cfg) cfg.screenSize = large ? 1 : 0;
}

/** 1:1 AnimTask_MoveSkyUppercutBg (battle_anim_fight.c.c:996). */
function AnimTask_MoveSkyUppercutBg(task: { taskId: number; data: number[] }): void {
  const itf = _suItf();
  const args = itf.getArgs?.() ?? [0];
  switch (task.data[0]) {
    case 0:
      _suScreenSize(false);
      task.data[8] = args[0] | 0;
      task.data[0]++;
      break;
    case 1:
      if (--task.data[8] === -1) task.data[0]++;
      break;
    case 2:
    default:
      task.data[9] += 1280;
      break;
  }
  task.data[10] += 2816;
  const tgt = itf.getTarget?.() ?? 1;
  if ((tgt & 1) === 0 /* B_SIDE_PLAYER */) _suBg3(task.data[9] >> 8, 0);
  else _suBg3(-(task.data[9] >> 8), 0);
  _suBg3(0, task.data[10] >> 8);
  task.data[9] &= 0xFF;
  task.data[10] &= 0xFF;
  if (args && ((args[7] << 16) >> 16) === -1) {
    _suSetBg3(0, 0);
    _suScreenSize(true);
    itf.DestroyAnimVisualTask?.(task.taskId);
  }
}
import { registerAnimTasks as _fgRegT } from './engine/battle/battle-anim-registry';
_fgRegT({ AnimTask_MoveSkyUppercutBg: AnimTask_MoveSkyUppercutBg as never });
