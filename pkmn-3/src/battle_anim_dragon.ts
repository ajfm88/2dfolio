/**
 * battle_anim_dragon.ts — PARTIAL mirror of `src/battle_anim_dragon.c`
 * (decomp pokeemeraude), massive port 2026-06-11.
 *
 * Ported 1:1:
 *   - AnimOutrageFlame (:191) — gOutrageFlameSpriteTemplate (Outrage).
 *   - StartDragonFireTranslation (:218) — shared static helper for Breath/Rage.
 *   - AnimDragonRageFirePlume (:246) — gDragonRageFirePlumeSpriteTemplate.
 *   - AnimDragonFireToTarget (:268) — gDragonBreathFireSpriteTemplate +
 *     gDragonRageFireSpitSpriteTemplate (Dragonbreath / Dragon Rage).
 *   - AnimDragonDanceOrb (+_Step :276/:298) — gDragonDanceOrbSpriteTemplate.
 *
 * Own skips: AnimTask_DragonDanceWaver(+Step+UpdateDragonDanceScanlineEffect)
 * = scanline effect (gScanlineEffectRegBuffers/DMA BG HOFS) ; AnimOverheatFlame
 * (+_Step) = not in this batch, ALREADY ported 1:1 in battle_anim_fire.ts (:479) — DO NOT
 * re-port here (double registration).
 *
 * Soft debts: GetBattlerSpriteCoordAttr(HEIGHT/WIDTH) approximated by the
 * documented 64x64 mon frame (orb radius = 32, same approx as
 * battle_anim_fight.ts:48) ; the C reads gBattlerAttacker (≡ anim attacker
 * during a move).
 */
import { registerAnimCallbacks } from './battle_anim';
import {
  GetBattlerSpriteCoord, SetSpriteCoordsToAnimAttackerCoords, SetAnimSpriteInitialXOffset,
  StartAnimLinearTranslation, StoreSpriteCallbackInData6, SetCallbackToStoredInData6,
  DestroySpriteAndMatrix, TranslateSpriteLinearAndFlicker,
} from './battle_anim_mons';
import { Sin, Cos } from './trig';

type _VSprite = { data: number[]; x: number; y: number; x2: number; y2: number; invisible?: boolean; callback: unknown };
function _vItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _startSpriteAnim(sprite: unknown, n: number): void {
  const spA = sprite as { anims?: unknown; animNum?: number; animBeginning?: boolean; animEnded?: boolean };
  if (spA.anims && n >= 0) { spA.animNum = n; spA.animBeginning = true; spA.animEnded = false; }
}
function _startSpriteAffineAnim(sprite: unknown, n: number): void {
  const spF = sprite as { affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  spF.affineAnimNum = n; spF.affineAnimBeginning = true; spF.affineAnimEnded = false;
}

/** 1:1 `RunStoredCallbackWhenAnimEnds` (battle_anim_mons.c:735) — transcribed
 *  locally (not yet exported by battle_anim_mons.ts): waits for animEnded
 *  then chains into the callback stored in data6. */
function _RunStoredCallbackWhenAnimEnds(sprite: _VSprite): void {
  if ((sprite as { animEnded?: boolean }).animEnded) SetCallbackToStoredInData6(sprite as never);
}
/** Local safety net (precedent battle_anim_effects_3.ts): if the `anims` table was not set
 *  by Cmd_createsprite, animEnded will never arrive → counts the 1:1 duration of
 *  sAnim_DragonRageFirePlume (5 frames × 5 ticks = 25) and chains on. */
function _PlumeNoAnimFallback(sprite: _VSprite): void {
  if (++sprite.data[7] >= 25) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `AnimOutrageFlame` (battle_anim_dragon.c:191): flame at the center of
 *  the attacker that drifts (8.8 fixed-point velocities, negated on the opponent's side)
 *  while flickering every data[5] frames (TranslateSpriteLinearAndFlicker), then
 *  destroy. args [x, y, duration, xVel(8.8), yVel(8.8), flickerPeriod]. */
function AnimOutrageFlame(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 30, 1280, 0, 3];
  const atk = _vItf().getAttacker?.() ?? 0;
  let xVelocity = args[3] | 0;
  let yVelocity = args[4] | 0;
  sprite.x = GetBattlerSpriteCoord(atk, 2 /* BATTLER_COORD_X_2 */);
  sprite.y = GetBattlerSpriteCoord(atk, 3 /* BATTLER_COORD_Y_PIC_OFFSET */);
  if ((atk & 1) !== 0 /* != B_SIDE_PLAYER */) {
    sprite.x -= args[0] | 0;
    xVelocity = -xVelocity;
    yVelocity = -yVelocity;
  } else {
    sprite.x += args[0] | 0;
  }
  sprite.y += args[1] | 0;
  sprite.data[0] = args[2] | 0;
  sprite.data[1] = xVelocity;
  sprite.data[3] = yVelocity;
  sprite.data[5] = args[5] | 0;
  sprite.invisible = true; // 1:1: starts invisible, the flicker (data[0] % data[5]) reveals it
  StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
  sprite.callback = TranslateSpriteLinearAndFlicker;
}

/** 1:1 `StartDragonFireTranslation` (battle_anim_dragon.c:218): starts at the attacker's
 *  center (X_2/Y_PIC_OFFSET), linear translation toward the target's center,
 *  destroy on arrival. args [initialX, initialY, targetX, targetY, duration].
 *  NOTE authentic decomp: on the opponent's side `sprite->x -= cmd->initialY`
 *  (initialY, NOT initialX — transcribed as is); anim 1 (flipped frames)
 *  only on the player's side. */
function StartDragonFireTranslation(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 20];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  SetSpriteCoordsToAnimAttackerCoords(sprite);
  sprite.data[2] = GetBattlerSpriteCoord(tgt, 2 /* BATTLER_COORD_X_2 */);
  sprite.data[4] = GetBattlerSpriteCoord(tgt, 3 /* BATTLER_COORD_Y_PIC_OFFSET */);
  if ((atk & 1) !== 0 /* != B_SIDE_PLAYER */) {
    sprite.x -= args[1] | 0; // sic decomp: initialY
    sprite.y += args[1] | 0;
    sprite.data[2] -= args[2] | 0;
    sprite.data[4] += args[3] | 0;
  } else {
    sprite.x += args[0] | 0;
    sprite.y += args[1] | 0;
    sprite.data[2] += args[2] | 0;
    sprite.data[4] += args[3] | 0;
    _startSpriteAnim(sprite, 1);
  }
  sprite.invisible = false;
  sprite.data[0] = args[4] | 0;
  sprite.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
}

/** 1:1 `AnimDragonRageFirePlume` (battle_anim_dragon.c:246): fire plume
 *  placed on the attacker (args[0]==ANIM_ATTACKER) or the target, X offset mirrored
 *  attacker→target (SetAnimSpriteInitialXOffset), plays its anim (5 frames × 5
 *  ticks, ANIMCMD_END) then destroy. args [relativeTo, x, y]. */
function AnimDragonRageFirePlume(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [1, 5, 0];
  if ((args[0] | 0) === 0 /* ANIM_ATTACKER */) {
    const atk = _vItf().getAttacker?.() ?? 0;
    sprite.x = GetBattlerSpriteCoord(atk, 0 /* BATTLER_COORD_X */);
    sprite.y = GetBattlerSpriteCoord(atk, 1 /* BATTLER_COORD_Y */);
  } else {
    const tgt = _vItf().getTarget?.() ?? 1;
    sprite.x = GetBattlerSpriteCoord(tgt, 0 /* BATTLER_COORD_X */);
    sprite.y = GetBattlerSpriteCoord(tgt, 1 /* BATTLER_COORD_Y */);
  }
  SetAnimSpriteInitialXOffset(sprite, args[1] | 0);
  sprite.y += args[2] | 0;
  sprite.invisible = false;
  sprite.data[7] = 0;
  sprite.callback = (sprite as { anims?: unknown }).anims ? _RunStoredCallbackWhenAnimEnds : _PlumeNoAnimFallback;
  StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
}

/** 1:1 `AnimDragonFireToTarget` (battle_anim_dragon.c:268): Dragonbreath and
 *  Dragon Rage — the flame leaves on affine anim 1 (rotation 0 instead of 127)
 *  on the opponent's side, then translation attacker→target (StartDragonFireTranslation). */
function AnimDragonFireToTarget(sprite: _VSprite): void {
  const atk = _vItf().getAttacker?.() ?? 0;
  if ((atk & 1) !== 0 /* != B_SIDE_PLAYER */) _startSpriteAffineAnim(sprite, 1);
  StartDragonFireTranslation(sprite);
}

/** 1:1 `AnimDragonDanceOrb` (battle_anim_dragon.c:276): Dragon Dance orb
 *  orbiting around the attacker's center. Initial radius = max(height,width)/2
 *  of the battler — GetBattlerSpriteCoordAttr approximated by the documented 64x64
 *  frame → 32 (soft debt, same approx as battle_anim_fight.ts).
 *  args [angle 0..255] (scripts: (256*n)/360 ∈ {0,43,85,128,170,213}). */
function AnimDragonDanceOrb(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  const atk = _vItf().getAttacker?.() ?? 0; // decomp: gBattlerAttacker (≡ anim attacker during the move)
  sprite.x = GetBattlerSpriteCoord(atk, 2 /* BATTLER_COORD_X_2 */);
  sprite.y = GetBattlerSpriteCoord(atk, 3 /* BATTLER_COORD_Y_PIC_OFFSET */);
  sprite.data[4] = 0;
  sprite.data[5] = 1;
  sprite.data[6] = (args[0] | 0) & 0xFF; // trig table guard (no-op for the script angles 0..213)
  sprite.data[7] = 32; // max(64,64)/2 — approx GetBattlerSpriteCoordAttr(HEIGHT/WIDTH)
  sprite.x2 = Cos(sprite.data[6], sprite.data[7]);
  sprite.y2 = Sin(sprite.data[6], sprite.data[7]);
  sprite.invisible = false;
  sprite.callback = AnimDragonDanceOrb_Step;
}
/** 1:1 `AnimDragonDanceOrb_Step` (battle_anim_dragon.c:298): phase 0 — orbit
 *  60 frames, angular speed data[5] 1→16 (in steps of 6 frames); phase
 *  1 — spiral outward (radius +8/frame, clamped 0x96) 21 frames then
 *  destroy. */
function AnimDragonDanceOrb_Step(sprite: _VSprite): void {
  switch (sprite.data[0]) {
    case 0:
      sprite.data[6] = (sprite.data[6] - sprite.data[5]) & 0xFF;
      sprite.x2 = Cos(sprite.data[6], sprite.data[7]);
      sprite.y2 = Sin(sprite.data[6], sprite.data[7]);
      if (++sprite.data[4] > 5) {
        sprite.data[4] = 0;
        if (sprite.data[5] <= 15) { // && C short-circuit: increments only if <= 15
          ++sprite.data[5];
          if (sprite.data[5] > 15) sprite.data[5] = 16;
        }
      }
      if (++sprite.data[3] > 0x3C) {
        sprite.data[3] = 0;
        sprite.data[0]++;
      }
      break;
    case 1:
      sprite.data[6] = (sprite.data[6] - sprite.data[5]) & 0xFF;
      if (sprite.data[7] <= 0x95) { // && C short-circuit: adds 8 only if <= 0x95
        sprite.data[7] += 8;
        if (sprite.data[7] > 0x95) sprite.data[7] = 0x96;
      }
      sprite.x2 = Cos(sprite.data[6], sprite.data[7]);
      sprite.y2 = Sin(sprite.data[6], sprite.data[7]);
      if (++sprite.data[4] > 5) {
        sprite.data[4] = 0;
        if (sprite.data[5] <= 15) {
          ++sprite.data[5];
          if (sprite.data[5] > 15) sprite.data[5] = 16;
        }
      }
      if (++sprite.data[3] > 20) _vItf().DestroyAnimSprite?.(sprite);
      break;
  }
}

registerAnimCallbacks({
  AnimOutrageFlame: AnimOutrageFlame as never,
  AnimDragonFireToTarget: AnimDragonFireToTarget as never,
  AnimDragonRageFirePlume: AnimDragonRageFirePlume as never,
  AnimDragonDanceOrb: AnimDragonDanceOrb as never,
});

// ─── WAVE F39a: AnimTask_DragonDanceWaver (battle_anim_dragon.c.c:338-424) ──────────────
// Scanline ripple ±32px around the ATTACKER (amplitude rising 0→3
// then falling again), client of the gScanlineEffect system (Extrasensory pattern).
import {
  ScanlineEffect_SetParams as _ddSetParams,
  gScanlineEffectRegBuffers as _ddBufs,
  gScanlineEffect as _ddScan,
  SCANLINE_EFFECT_DMACNT_16BIT as _ddDma16,
  SCANLINE_EFFECT_REG_BG1HOFS as _ddRegBg1H,
  SCANLINE_EFFECT_REG_BG2HOFS as _ddRegBg2H,
  REG_OFFSET_BG0HOFS as _ddRegBase,
} from './scanline_effect';
import { gSineTable as _ddSine } from './trig';
import { GetBattlerSpriteBGPriorityRank as _ddBgRank, GetBattlerElevation as _ddElev, GetBattlerSpriteCoord as _ddCoord, BATTLER_COORD_Y as _DD_COORD_Y } from './battle_anim_mons';
import { gBattlerPartyIndexes as _ddPartyIdx } from './engine/battle/state';
import { gEnemyParty as _ddEnemyParty, GetMonData as _ddGetMon, MON_DATA_SPECIES as _ddSpeciesK } from './engine/battle/party-storage';
import { registerAnimTasks as _ddRegT } from './engine/battle/battle-anim-registry';

type _DdTask = { taskId: number; data: number[]; func?: unknown };
function _ddItf(): { getAttacker?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
/** 1:1 GetBattlerYCoordWithElevation (local transcription, repo pattern). */
function _ddYCoordWithElevation(battler: number): number {
  let y = _ddCoord(battler, _DD_COORD_Y);
  if ((battler & 1) !== 0) {
    const species = _ddGetMon(_ddEnemyParty[_ddPartyIdx[battler]] as never, _ddSpeciesK) as number;
    y -= _ddElev(battler, species);
  }
  return y;
}

/** 1:1 `AnimTask_DragonDanceWaver` (battle_anim_dragon.c.c:338). */
function AnimTask_DragonDanceWaver(task: _DdTask): void {
  const attacker = _ddItf().getAttacker?.() ?? 0;
  const rank = _ddBgRank(attacker);
  const g = globalThis as Record<string, unknown>;
  let dmaDest: number;
  if (rank === 1) {
    dmaDest = _ddRegBase + _ddRegBg1H;
    task.data[2] = (g.gBattle_BG1_X as number) | 0;
  } else {
    dmaDest = _ddRegBase + _ddRegBg2H;
    task.data[2] = (g.gBattle_BG2_X as number) | 0;
  }
  const y = _ddYCoordWithElevation(attacker) & 0xFF;
  task.data[3] = y - 32;
  task.data[4] = y + 32;
  if (task.data[3] < 0) task.data[3] = 0;
  for (let i = task.data[3]; i <= task.data[4]; i++) {
    _ddBufs[0][i] = task.data[2];
    _ddBufs[1][i] = task.data[2];
  }
  _ddSetParams({ dmaDest, dmaControl: _ddDma16, initState: 1, unused9: 0 });
  task.func = _DragonDanceWaver_Step;
}
/** 1:1 `AnimTask_DragonDanceWaver_Step` (battle_anim_dragon.c.c:374). */
function _DragonDanceWaver_Step(task: _DdTask): void {
  switch (task.data[0]) {
    case 0:
      if (++task.data[7] > 1) {
        task.data[7] = 0;
        if (++task.data[6] === 3) task.data[0]++;
      }
      _UpdateDragonDanceScanlineEffect(task);
      break;
    case 1:
      if (++task.data[1] > 0x3C) task.data[0]++;
      _UpdateDragonDanceScanlineEffect(task);
      break;
    case 2:
      if (++task.data[7] > 1) {
        task.data[7] = 0;
        if (--task.data[6] === 0) task.data[0]++;
      }
      _UpdateDragonDanceScanlineEffect(task);
      break;
    case 3:
      _ddScan.state = 3;
      task.data[0]++;
      break;
    case 4:
      _ddItf().DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
/** 1:1 `UpdateDragonDanceScanlineEffect` (battle_anim_dragon.c.c:413). */
function _UpdateDragonDanceScanlineEffect(task: _DdTask): void {
  let sineIndex = task.data[5] & 0xFFFF;
  const sBuf = _ddBufs[_ddScan.srcBuffer];
  for (let i = task.data[3]; i <= task.data[4]; i++) {
    sBuf[i] = (((_ddSine[sineIndex] ?? 0) * task.data[6]) >> 7) + task.data[2];
    sineIndex = (sineIndex + 8) & 0xFF;
  }
  task.data[5] = (task.data[5] + 9) & 0xFF;
}
_ddRegT({ AnimTask_DragonDanceWaver: AnimTask_DragonDanceWaver as never });
