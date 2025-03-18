/**
 * battle_anim_poison.ts — PARTIAL mirror of `src/battle_anim_poison.c`
 * (decomp pokeemeraude), massive port 2026-06-11.
 *
 * Ported 1:1:
 *   - AnimSludgeProjectile (+_Step) (:180) — Sludge/Sludge Bomb: arc attacker→target.
 *   - AnimAcidPoisonBubble (+_Step) (:203) — Acid: arc toward the target's average position.
 *   - AnimSludgeBombHitParticle (+_Step) (:231) — decelerating fixed-point shards.
 *   - AnimAcidPoisonDroplet (:258) — falling droplet (linear translation).
 *   - InitPoisonGasCloudAnim + MovePoisonGasCloud (battle_anim_ice.c:1194/:1241 —
 *     the gPoisonGasCloudSpriteTemplate template lives in battle_anim_ice.c.c but is the anim
 *     of POISON_GAS): 3 states data[7]&0xFF (flight toward target / orbit / screen exit).
 *
 * Soft debts: AnimBubbleEffect (+_Step) out of this batch (after-effect bubbles
 * poison/bubble/bubblebeam); IsContest branch never taken (no contest).
 * battle_anim_mons.c helpers NOT exported by battle_anim_mons.ts → transcribed
 * locally, prefixed _ (SetAverageBattlerPositions, InitSpriteDataForLinear-
 * Translation, InitAnimLinearTranslationWithSpeed, GetBattlerSpriteBGPriority).
 */
import { registerAnimCallbacks } from './battle_anim';
import {
  GetBattlerSpriteCoord, InitSpritePosToAnimAttacker,
  InitAnimArcTranslation, TranslateAnimHorizontalArc,
  TranslateSpriteLinearFixedPoint, StartAnimLinearTranslation,
  StoreSpriteCallbackInData6, InitAnimLinearTranslation, AnimTranslateLinear,
  BATTLER_COORD_X, BATTLER_COORD_Y, BATTLER_COORD_X_2, BATTLER_COORD_Y_PIC_OFFSET,
} from './battle_anim_mons';
import { gSineTable } from './trig';
import { GetBattlerPosition } from './engine/battle/util';
import { gBattleTypeFlags } from './engine/battle/state';
import { BATTLE_TYPE_DOUBLE } from './engine/battle/constants';

// ESM ANTI-CYCLE: LAZY access to the interpreter via the global surface.
type _VSprite = {
  data: number[]; x: number; y: number; x2: number; y2: number;
  invisible?: boolean; subpriority?: number; oamIndex?: number; callback: unknown;
};
function _vItf(): {
  getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number;
  DestroyAnimSprite?: (s: unknown) => void;
} {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}

const DISPLAY_WIDTH = 240;

// 1:1 GetBattlerSide / GET_BATTLER_SIDE2 = GetBattlerPosition(b) & BIT_SIDE(1).
// 0 = B_SIDE_PLAYER (both decomp macros are the same formula).
function _GetBattlerSide(battler: number): number {
  return GetBattlerPosition(battler) & 1;
}
// 1:1 battle_util.c IsDoubleBattle() = gBattleTypeFlags & BATTLE_TYPE_DOUBLE.
function _IsDoubleBattle(): boolean {
  return (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0;
}

// 1:1 StartSpriteAnim (sprite.c) — sets animNum + flags; the runtime anim system ticks it.
function _StartSpriteAnim(sprite: unknown, n: number): void {
  const spA = sprite as { anims?: unknown; animNum?: number; animBeginning?: boolean; animEnded?: boolean };
  if (spA.anims && n >= 0) { spA.animNum = n; spA.animBeginning = true; spA.animEnded = false; }
}

/** 1:1 `SetAverageBattlerPositions` (battle_anim_mons.c:2289): average position of
 *  battler+partner (doubles); in singles, partner = battler → battler's coord.
 *  C out-params (s16 *x/*y) → return { x, y }. (IsContest → false, no contest.) */
function _SetAverageBattlerPositions(battler: number, respectMonPicOffsets: boolean): { x: number; y: number } {
  const xCoordType = !respectMonPicOffsets ? BATTLER_COORD_X : BATTLER_COORD_X_2;
  const yCoordType = !respectMonPicOffsets ? BATTLER_COORD_Y : BATTLER_COORD_Y_PIC_OFFSET;
  const battlerX = GetBattlerSpriteCoord(battler, xCoordType);
  const battlerY = GetBattlerSpriteCoord(battler, yCoordType);
  let partnerX: number, partnerY: number;
  if (_IsDoubleBattle()) {
    partnerX = GetBattlerSpriteCoord(battler ^ 2 /* BATTLE_PARTNER */, xCoordType);
    partnerY = GetBattlerSpriteCoord(battler ^ 2, yCoordType);
  } else {
    partnerX = battlerX;
    partnerY = battlerY;
  }
  return { x: Math.trunc((battlerX + partnerX) / 2), y: Math.trunc((battlerY + partnerY) / 2) };
}

/** Reinterprets the low 16 bits as s16 (= the decomp's (s16) cast). */
function _s16(v: number): number { return (v << 16) >> 16; }

/** 1:1 `InitSpriteDataForLinearTranslation` (battle_anim_mons.c:1055) — the
 *  <<8 deltas are TRUNCATED to s16 (the C stores them in local s16s). */
function _InitSpriteDataForLinearTranslation(sprite: _VSprite): void {
  const x = _s16((sprite.data[2] - sprite.data[1]) << 8);
  const y = _s16((sprite.data[4] - sprite.data[3]) << 8);
  sprite.data[1] = Math.trunc(x / sprite.data[0]);
  sprite.data[2] = Math.trunc(y / sprite.data[0]);
  sprite.data[4] = 0;
  sprite.data[3] = 0;
}

/** 1:1 `InitAnimLinearTranslationWithSpeed` (battle_anim_mons.c:1155): data[0]
 *  = SPEED → recalculates the duration abs(d2-d1)<<8 / speed, then linear init. */
function _InitAnimLinearTranslationWithSpeed(sprite: _VSprite): void {
  const v1 = Math.abs(sprite.data[2] - sprite.data[1]) << 8;
  sprite.data[0] = Math.trunc(v1 / sprite.data[0]);
  InitAnimLinearTranslation(sprite as never);
}

/** 1:1 `GetBattlerSpriteBGPriority` (battle_anim_mons.c:2063). IsContest→false;
 *  GetAnimBgAttribute(2|1, BG_ANIM_PRIORITY): the BG anim priorities are
 *  STATIC in this runtime (interpreter reset BG1=1/BG2=2, SetAnimBgAttribute
 *  = no-op stub, monbg not wired) → documented constants. */
function _GetBattlerSpriteBGPriority(battler: number): number {
  const position = GetBattlerPosition(battler);
  return (position === 0 /* B_POSITION_PLAYER_LEFT */ || position === 3 /* B_POSITION_OPPONENT_RIGHT */)
    ? 2   // GetAnimBgAttribute(2, BG_ANIM_PRIORITY)
    : 1;  // GetAnimBgAttribute(1, BG_ANIM_PRIORITY)
}

// gBattlerSpriteIds[battler] — same resolution as battle_anim_throw (validated by capture).
function _battlerSpriteId(battler: number): number {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as {
    getBattlerMonSpriteId?: (b: number) => number;
  } | undefined;
  const id = co?.getBattlerMonSpriteId?.(battler);
  return (id === undefined || id === null || id < 0) ? 0xFF : id;
}
function _spriteById(id: number): _VSprite | undefined {
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<_VSprite | undefined> } | undefined;
  return rt?.gSprites?.[id];
}
// Sprite's hardware OamEntry (pattern battle_interface/pokeball: rt.gba.oam[oamIndex]).
// syncSpritesToOam does NOT rewrite priority → the mutation persists (1:1 sprite->oam.priority).
function _oamOf(sprite: _VSprite): { priority?: number } | undefined {
  const rt = (globalThis as Record<string, unknown>).__rt as { gba?: { oam?: Array<{ priority?: number }> } } | undefined;
  const idx = sprite.oamIndex;
  return (idx !== undefined && idx >= 0) ? rt?.gba?.oam?.[idx] : undefined;
}

// ─── AnimSludgeProjectile (battle_anim_poison.c:180) ────────────────────────

/** 1:1 `AnimSludgeProjectile` (battle_anim_poison.c:180): mud projectile
 *  attacker→target in an arc (amplitude data[5]=-30), duration args[2];
 *  args[3]==0 → StartSpriteAnim 2 (frame SludgeBombHit). */
function AnimSludgeProjectile(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 20, 0];
  const tgt = _vItf().getTarget?.() ?? 1;
  if (!args[3]) _StartSpriteAnim(sprite, 2);
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.invisible = false;
  sprite.data[0] = args[2];
  sprite.data[2] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2);
  sprite.data[4] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.data[5] = -30;
  InitAnimArcTranslation(sprite as never);
  sprite.callback = AnimSludgeProjectile_Step;
}
/** 1:1 `AnimSludgeProjectile_Step` (battle_anim_poison.c:197). */
function AnimSludgeProjectile_Step(sprite: _VSprite): void {
  if (TranslateAnimHorizontalArc(sprite as never)) _vItf().DestroyAnimSprite?.(sprite);
}

// ─── AnimAcidPoisonBubble (battle_anim_poison.c:203) ────────────────────────

/** 1:1 `AnimAcidPoisonBubble` (battle_anim_poison.c:203): arc attacker →
 *  target's AVERAGE position (+args[4..5], args[4] mirrored on the attacker's side),
 *  duration args[2]; args[3]==0 → StartSpriteAnim 2. */
function AnimAcidPoisonBubble(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 40, 0, 0, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  if (!args[3]) _StartSpriteAnim(sprite, 2);
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.invisible = false;
  const avg = _SetAverageBattlerPositions(tgt, true);  // s16 l1, l2
  if (_GetBattlerSide(atk)) args[4] = -args[4];
  sprite.data[0] = args[2];
  sprite.data[2] = avg.x + args[4];
  sprite.data[4] = avg.y + args[5];
  sprite.data[5] = -30;
  InitAnimArcTranslation(sprite as never);
  sprite.callback = AnimAcidPoisonBubble_Step;
}
/** 1:1 `AnimAcidPoisonBubble_Step` (battle_anim_poison.c:225). */
function AnimAcidPoisonBubble_Step(sprite: _VSprite): void {
  if (TranslateAnimHorizontalArc(sprite as never)) _vItf().DestroyAnimSprite?.(sprite);
}

// ─── AnimSludgeBombHitParticle (battle_anim_poison.c:231) ───────────────────

/** 1:1 `AnimSludgeBombHitParticle` (battle_anim_poison.c:231): shard thrown
 *  from (x,y) toward (+args[0], +args[1]) over args[2] frames, velocity DECELERATED
 *  each frame by data[5]/data[6] (= initial vel / duration). */
function AnimSludgeBombHitParticle(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [10, 10, 20];
  sprite.invisible = false;
  sprite.data[0] = args[2];
  sprite.data[1] = sprite.x;
  sprite.data[2] = sprite.x + args[0];
  sprite.data[3] = sprite.y;
  sprite.data[4] = sprite.y + args[1];
  _InitSpriteDataForLinearTranslation(sprite);
  sprite.data[5] = Math.trunc(sprite.data[1] / args[2]);
  sprite.data[6] = Math.trunc(sprite.data[2] / args[2]);
  sprite.callback = AnimSludgeBombHitParticle_Step;
}
/** 1:1 `AnimSludgeBombHitParticle_Step` (battle_anim_poison.c:247). */
function AnimSludgeBombHitParticle_Step(sprite: _VSprite): void {
  TranslateSpriteLinearFixedPoint(sprite as never);
  sprite.data[1] -= sprite.data[5];
  sprite.data[2] -= sprite.data[6];
  if (!sprite.data[0]) _vItf().DestroyAnimSprite?.(sprite);
}

// ─── AnimAcidPoisonDroplet (battle_anim_poison.c:258) ───────────────────────

/** 1:1 `AnimAcidPoisonDroplet` (battle_anim_poison.c:258): droplet placed on the
 *  target's average position (+args[0..1], args[0] mirrored on the side), which FALLS
 *  from data[0]=args[4] px (dest y = y+duration, 1:1) sliding args[2] in x. */
function AnimAcidPoisonDroplet(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 20];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  const avg = _SetAverageBattlerPositions(tgt, true);  // writes sprite->x/y directly in C
  sprite.x = avg.x;
  sprite.y = avg.y;
  if (_GetBattlerSide(atk) !== 0 /* B_SIDE_PLAYER */) args[0] = -args[0];
  sprite.x += args[0];
  sprite.y += args[1];
  sprite.invisible = false;
  sprite.data[0] = args[4];
  sprite.data[2] = sprite.x + args[2];
  sprite.data[4] = sprite.y + sprite.data[0];
  sprite.callback = StartAnimLinearTranslation as never;
  StoreSpriteCallbackInData6(sprite as never, ((s: unknown) => { _vItf().DestroyAnimSprite?.(s); }) as never);
}

// ─── InitPoisonGasCloudAnim (battle_anim_ice.c:1194) — POISON_GAS ───────────

/** 1:1 `InitPoisonGasCloudAnim` (battle_anim_ice.c:1194): gas cloud —
 *  args [duration, xOffAtk, yOffAtk, xOffTgt, yOffTgt, ?, ?, coordType];
 *  data[7] = 0x8000 if atk is left of tgt | target BG prio <<8 | state (low byte);
 *  data[6] = 1 → inverted sine (target on the player's side). */
function InitPoisonGasCloudAnim(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [64, 0, 0, 0, 0, 0, 0, 1];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  sprite.data[0] = args[0];
  if (GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) < GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2))
    sprite.data[7] = 0x8000;  // Int16Array → -32768, s16 semantics 1:1

  if (_GetBattlerSide(tgt) === 0 /* B_SIDE_PLAYER (GET_BATTLER_SIDE2) */) {
    args[1] = -args[1];
    args[3] = -args[3];
    if ((sprite.data[7] & 0x8000) && _GetBattlerSide(atk) === 0) {
      const tgtSp = _spriteById(_battlerSpriteId(tgt));  // gSprites[GetAnimBattlerSpriteId(ANIM_TARGET)]
      if (tgtSp) sprite.subpriority = (tgtSp.subpriority ?? 0) + 1;
    }
    sprite.data[6] = 1;
  }

  sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.invisible = false;
  if (args[7]) {
    sprite.data[1] = sprite.x + args[1];
    sprite.data[2] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2) + args[3];
    sprite.data[3] = sprite.y + args[2];
    sprite.data[4] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET) + args[4];
    sprite.data[7] |= _GetBattlerSpriteBGPriority(tgt) << 8;
  } else {
    sprite.data[1] = sprite.x + args[1];
    sprite.data[2] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X) + args[3];
    sprite.data[3] = sprite.y + args[2];
    sprite.data[4] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y) + args[4];
    sprite.data[7] |= _GetBattlerSpriteBGPriority(tgt) << 8;
  }
  // if (IsContest()) … : never (no contest in this runtime).
  InitAnimLinearTranslation(sprite as never);
  sprite.callback = MovePoisonGasCloud;
}

/** 1:1 `MovePoisonGasCloud` (battle_anim_ice.c:1241): 3 states (data[7]&0xFF) —
 *  0: winding flight toward the target; 1: orbit around (OAM priority swap front/
 *  behind depending on the phase); 2: drifts off screen → destroy. */
function MovePoisonGasCloud(sprite: _VSprite): void {
  const tgt = _vItf().getTarget?.() ?? 1;
  let value: number;
  switch (sprite.data[7] & 0xFF) {
    case 0:
      AnimTranslateLinear(sprite as never);
      value = gSineTable[sprite.data[5]];
      sprite.x2 += value >> 4;
      if (sprite.data[6]) sprite.data[5] = (sprite.data[5] - 8) & 0xFF;
      else sprite.data[5] = (sprite.data[5] + 8) & 0xFF;

      if (sprite.data[0] <= 0) {
        sprite.data[0] = 80;
        sprite.x = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X);
        sprite.data[1] = sprite.x;
        sprite.data[2] = sprite.x;
        sprite.y += sprite.y2;
        sprite.data[3] = sprite.y;
        sprite.data[4] = sprite.y + 29;
        sprite.data[7]++;
        // IsContest→false: only the GET_BATTLER_SIDE2 branch.
        if (_GetBattlerSide(tgt) !== 0 /* != B_SIDE_PLAYER */) sprite.data[5] = 204;
        else sprite.data[5] = 80;

        sprite.y2 = 0;
        value = gSineTable[sprite.data[5]];
        sprite.x2 = value >> 3;
        sprite.data[5] = (sprite.data[5] + 2) & 0xFF;
        InitAnimLinearTranslation(sprite as never);
      }
      break;
    case 1: {
      AnimTranslateLinear(sprite as never);
      value = gSineTable[sprite.data[5]];
      sprite.x2 += value >> 3;
      sprite.y2 += (gSineTable[sprite.data[5] + 0x40] * -3) >> 8;  // index ≤ 319, table 320 entries
      // !IsContest(): OBJ priority swap when the cloud passes in front of/behind
      // the mon (oam.priority = u16:2 bitfield → & 3, 1:1 hardware truncation).
      const var0 = (sprite.data[5] - 0x40) & 0xFFFF;  // u16 var0
      const oam = _oamOf(sprite);
      if (var0 <= 0x7F) {
        if (oam) oam.priority = (sprite.data[7] >> 8) & 3;
      } else {
        if (oam) oam.priority = ((sprite.data[7] >> 8) + 1) & 3;
      }
      sprite.data[5] = (sprite.data[5] + 4) & 0xFF;

      if (sprite.data[0] <= 0) {
        sprite.data[0] = 0x300;  // speed for InitAnimLinearTranslationWithSpeed
        sprite.data[1] = sprite.x += sprite.x2;
        sprite.data[3] = sprite.y += sprite.y2;
        sprite.data[4] = sprite.y + 4;
        // IsContest→false: exit on the target's side.
        if (_GetBattlerSide(tgt) !== 0 /* != B_SIDE_PLAYER */) sprite.data[2] = DISPLAY_WIDTH + 16;
        else sprite.data[2] = -16;

        sprite.data[7]++;
        sprite.x2 = 0;
        sprite.y2 = 0;
        _InitAnimLinearTranslationWithSpeed(sprite);
      }
      break;
    }
    case 2:
      if (AnimTranslateLinear(sprite as never)) {
        // 1:1: FreeOamMatrix (if affine) + DestroySprite + gAnimVisualTaskCount--
        // = exact net effect of DestroyAnimSprite (battle_anim.c:266).
        _vItf().DestroyAnimSprite?.(sprite);
      }
      break;
  }
}

registerAnimCallbacks({
  AnimSludgeProjectile: AnimSludgeProjectile as never,
  AnimAcidPoisonBubble: AnimAcidPoisonBubble as never,
  AnimSludgeBombHitParticle: AnimSludgeBombHitParticle as never,
  AnimAcidPoisonDroplet: AnimAcidPoisonDroplet as never,
  InitPoisonGasCloudAnim: InitPoisonGasCloudAnim as never,
});
