/**
 * battle_anim_fire.ts — PARTIAL mirror of `src/battle_anim_fire.c`
 * (decomp pokeemeraude): EMBER, goal T4 2026-06-11.
 *
 * Ported 1:1:
 *   - gEmberSpriteTemplate (:240) + gEmberFlareSpriteTemplate (:251) —
 *     ANIM_TAG_SMALL_EMBER (10029), OAM 32x32.
 *   - callback = TranslateAnimSpriteToTargetMonLocation (battle_anim_mons.c) :
 *     THE generic PROJECTILE HELPER (Translate* wave of the goal) — start at
 *     the attacker + offsets[0..1], arrival at the target + offsets[2..3], duration
 *     args[4], chain InitAnimLinearTranslation/AnimTranslateLinear 1:1
 *     (fixed-point with sign bits |1) → DestroyAnimSprite.
 *
 * GFX: small_ember.png 32x160 (5 frames) → 2560B byte-exact + gbapal.
 * WAVE 2026-06-11 (bottom of file): AnimLargeFlame(+_Step)/AnimFirePlume/
 * AnimFireRing(+Steps)/AnimFireCross/AnimFireSpiralInward/AnimFireSpiralOutward
 * (+Steps)/AnimFireSpread/AnimWillOWispOrb(+_Step)/AnimWillOWispFire/
 * AnimEruptionFallingRock(+_Step) + AnimOverheatFlame(+_Step, battle_anim_dragon.c.c:425).
 * Debts: AnimUnusedSmallEmber, AnimSunlight, AnimEmberFlare/AnimBurnFlame,
 * AnimTask_EruptionLaunchRocks(+rocks), AnimTask_MoveHeatWaveTargets.
 */

import { CreateSprite } from './sprite';
import { DestroySprite } from './sprite';
// DIRECT imports from sprite.ts (removal of __sprite, 2026-06-30).
import { GetSpriteTileStartByTag as _spr_GetSpriteTileStartByTag, IndexOfSpritePaletteTag as _spr_IndexOfSpritePaletteTag } from './sprite';
import { getRuntime } from '../harness/runtime/decomp-globals';
import {
  LoadCompressedSpriteSheetUsingHeap, LoadCompressedSpritePaletteUsingHeap,
  GetSpriteTileStartByTag,
} from '../harness/runtime/decomp-globals';
import { registerAnimTemplates } from './engine/battle/battle-anim-registry';

export const ANIM_TAG_SMALL_EMBER = 10029; // ANIM_SPRITES_START + 29

const sSheet = { data: 'gAnimGfx_SmallEmber', size: 2560, tag: ANIM_TAG_SMALL_EMBER };
const sPal = { data: 'gAnimPal_SmallEmber', tag: ANIM_TAG_SMALL_EMBER };
export function LoadAnimSmallEmberGfx(): void {
  if (GetSpriteTileStartByTag(ANIM_TAG_SMALL_EMBER) === 0xFFFF) {
    LoadCompressedSpriteSheetUsingHeap(sSheet);
    LoadCompressedSpritePaletteUsingHeap(sPal);
  }
}

import { TranslateAnimSpriteToTargetMonLocation } from './battle_anim_mons';

registerAnimTemplates([
  { name: 'gEmberSpriteTemplate', tileTag: ANIM_TAG_SMALL_EMBER, paletteTag: ANIM_TAG_SMALL_EMBER, oam: { shape: 0, size: 2 }, load: LoadAnimSmallEmberGfx, callback: TranslateAnimSpriteToTargetMonLocation as never },
  // BATCH 4: gEmberFlareSpriteTemplate UN-SHADOWED (removed here). The generated bridge
  // supplies it in full — tag ANIM_TAG_SMALL_EMBER (manifest ✓), oam 32x32,
  // anims gAnims_BasicFire — with its REAL callback AnimEmberFlare (ported
  // fire.ts:881, registered via registerAnimCallbacks). The shadow forced the
  // wrong callback (TranslateAnimSpriteToTargetMonLocation) + lost the anims.
]);

// ════════════════════════════════════════════════════════════════════════════
// WAVE FLAMES 2026-06-11 — 1:1 callbacks of battle_anim_fire.c, + Overheat
// (battle_anim_dragon.c:425, noted as "soft debt" in battle_anim_dragon.ts).
// Repo pattern (battle_anim_rock.ts): LAZY interface __battleAnimInterpreter
// (zero static import of the interpreter — ESM cycle); common helpers
// imported from battle_anim_mons.ts; local _-prefixed transcriptions for
// those not yet exported (TranslateSpriteInGrowingCircle, TranslateSpriteLinear,
// WaitAnimForDuration, InitAnimLinearTranslationWithSpeed).
// ════════════════════════════════════════════════════════════════════════════
import {
  TranslateSpriteInGrowingCircle, TranslateSpriteLinear, WaitAnimForDuration,
  GetBattlerSpriteCoord, InitSpritePosToAnimAttacker, SetAnimSpriteInitialXOffset,
  SetSpriteCoordsToAnimAttackerCoords, InitAnimLinearTranslation, AnimTranslateLinear,
  TranslateSpriteLinearFixedPoint, StoreSpriteCallbackInData6, SetCallbackToStoredInData6,
  DestroySpriteAndMatrix, BATTLER_COORD_X_2, BATTLER_COORD_Y_PIC_OFFSET,
} from './battle_anim_mons';
import { Sin, Cos } from './trig';
import { registerAnimCallbacks } from './battle_anim';

type _VSprite = { data: number[]; x: number; y: number; x2: number; y2: number; invisible?: boolean; oamIndex?: number; callback: unknown };
function _vItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
/** NAMED wrapper storable in data6: 1:1 `DestroyAnimSprite` via the lazy interface. */
function _DestroyAnimSpriteCb(sprite: unknown): void { _vItf().DestroyAnimSprite?.(sprite); }
/** Real OAM access for the sprite (battle_anim_effects_3.ts:_applyFrame pattern):
 *  flat fields via gba.oam[oamIndex] — for the C's `sprite->oam.priority/tileNum`. */
function _spriteOam(sprite: _VSprite): { tileId: number; priority: number } | undefined {
  if (sprite.oamIndex === undefined) return undefined;
  const rt = (globalThis as Record<string, unknown>).__rt as { gba?: { oam?: Array<{ tileId: number; priority: number }> } } | undefined;
  return rt?.gba?.oam?.[sprite.oamIndex];
}
/** 1:1 `StartSpriteAnim` (sprite.c) — sets animNum/animBeginning on the `anims` table. */
function _StartSpriteAnim(sprite: unknown, n: number): void {
  const spA = sprite as { anims?: unknown; animNum?: number; animBeginning?: boolean; animEnded?: boolean };
  if (spA.anims && n >= 0) { spA.animNum = n; spA.animBeginning = true; spA.animEnded = false; }
}
/** 1:1 `GetBattlerSpriteBGPriority` (battle_anim_mons.c:2063) — DOCUMENTED APPROX:
 *  the C reads BG1CNT/BG2CNT live (GetAnimBgAttribute) depending on the position; our
 *  runtime does not model the anim BGs (no monbg) → constant 2 = the standard
 *  OAM priority of mon sprites in battle (battle_anim.c:1832). */
function _GetBattlerSpriteBGPriority(_battler: number): number { return 2; }

// ─── Local 1:1 transcriptions of battle_anim_mons.c (not yet exported) ───

/** 1:1 `TranslateSpriteInGrowingCircle` (battle_anim_mons.c:468): circle whose
 *  amplitude evolves — data[0]=angle, [1]=ampl, [2]=angular speed, [3]=duration,
 *  [4]=amplitude speed (signed 8.8), [5]=accumulator → stored callback. */
const _TranslateSpriteInGrowingCircle = (sprite: _VSprite): void => TranslateSpriteInGrowingCircle(sprite as never); // moves to mons.ts (F84)
/** 1:1 `TranslateSpriteLinear` (battle_anim_mons.c:593): x2/y2 += data[1]/data[2]
 *  (WHOLE pixels, not 8.8) for data[0] frames → stored callback. */
const _TranslateSpriteLinear = (sprite: _VSprite): void => TranslateSpriteLinear(sprite as never); // moves to mons.ts (F84)
/** 1:1 `WaitAnimForDuration` (battle_anim_mons.c:551): waits data[0] frames
 *  → stored callback. */
const _WaitAnimForDuration = (sprite: _VSprite): void => WaitAnimForDuration(sprite as never); // moves to mons.ts (F84)
/** 1:1 `InitAnimLinearTranslationWithSpeed` (battle_anim_mons.c:1155):
 *  data[0]=speed 8.8/frame → converted to a duration (abs(dx)<<8 / speed),
 *  then the standard InitAnimLinearTranslation. */
function _InitAnimLinearTranslationWithSpeed(sprite: _VSprite): void {
  const v1 = Math.abs(sprite.data[2] - sprite.data[1]) << 8;
  sprite.data[0] = (v1 / sprite.data[0]) | 0; // C integer division
  InitAnimLinearTranslation(sprite as never);
}

// ─── Callbacks 1:1 ───

/** 1:1 `AnimFireSpiralInward` (battle_anim_fire.c:466): 1st phase of Fire
 *  Punch — spiral that TIGHTENS around the attacker (ampl. 60, -2 px/frame
 *  via data[4]=-512 in 8.8), 9 angle steps/frame, 30 frames. args [angle0]. */
function AnimFireSpiralInward(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  sprite.data[0] = args[0] | 0;
  sprite.data[1] = 0x3C;
  sprite.data[2] = 0x9;
  sprite.data[3] = 0x1E;
  sprite.data[4] = 0xFE00 << 16 >> 16; // s16 = -512: the amplitude DECREASES
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteCb as never);
  sprite.callback = _TranslateSpriteInGrowingCircle;
  _TranslateSpriteInGrowingCircle(sprite); // = sprite->callback(sprite) immediately
}

/** 1:1 `AnimFireSpread` (battle_anim_fire.c:481): impact shards (Blaze Kick /
 *  Fire Punch) — X offset mirrored by side, 8.8 translation vx=args[2] vy=args[3]
 *  for args[4] frames → destroy. */
function AnimFireSpread(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  SetAnimSpriteInitialXOffset(sprite as never, args[0] | 0);
  sprite.y += args[1] | 0;
  sprite.data[0] = args[4] | 0;
  sprite.data[1] = args[2] | 0;
  sprite.data[2] = args[3] | 0;
  sprite.invisible = false;
  sprite.callback = TranslateSpriteLinearFixedPoint;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteCb as never);
}

/** 1:1 `AnimFirePlume` (battle_anim_fire.c:494): fire column anchored on
 *  the attacker — args [x, y, duration, movement window, vx, vy]; vx NEGATIVE on the
 *  opponent's side (opposite direction of AnimLargeFlame, 1:1 C). Chains AnimLargeFlame_Step. */
function AnimFirePlume(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  SetSpriteCoordsToAnimAttackerCoords(sprite);
  if ((atk & 1) !== 0 /* GetBattlerSide != B_SIDE_PLAYER */) {
    sprite.x -= args[0] | 0;
    sprite.y += args[1] | 0;
    sprite.data[2] = -(args[4] | 0);
  } else {
    sprite.x += args[0] | 0;
    sprite.y += args[1] | 0;
    sprite.data[2] = args[4] | 0;
  }
  sprite.data[1] = args[2] | 0;
  sprite.data[4] = args[3] | 0;
  sprite.data[3] = args[5] | 0;
  sprite.invisible = false;
  sprite.callback = AnimLargeFlame_Step;
}

/** 1:1 `AnimLargeFlame` (battle_anim_fire.c:518): large flame (Flamethrower,
 *  Heat Wave…) — args [x, y, duration, movement window, vx, vy]; vx POSITIVE on the
 *  opponent's side (exact C mirror, inverse of FirePlume). */
function AnimLargeFlame(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  if ((atk & 1) !== 0) {
    sprite.x -= args[0] | 0;
    sprite.y += args[1] | 0;
    sprite.data[2] = args[4] | 0;
  } else {
    sprite.x += args[0] | 0;
    sprite.y += args[1] | 0;
    sprite.data[2] = -(args[4] | 0);
  }
  sprite.data[1] = args[2] | 0;
  sprite.data[4] = args[3] | 0;
  sprite.data[3] = args[5] | 0;
  sprite.invisible = false;
  sprite.callback = AnimLargeFlame_Step;
}
/** 1:1 `AnimLargeFlame_Step` (battle_anim_fire.c:540): drifts x2/y2 by
 *  data[2]/data[3] while data[0] < data[4]; destroy at data[0] == data[1]. */
function AnimLargeFlame_Step(sprite: _VSprite): void {
  if (++sprite.data[0] < sprite.data[4]) {
    sprite.x2 += sprite.data[2];
    sprite.y2 += sprite.data[3];
  }
  if (sprite.data[0] === sprite.data[1]) DestroySpriteAndMatrix(sprite);
}

/** 1:1 `AnimFireRing` (battle_anim_fire.c:651): Fire Blast 1st half —
 *  circle r=28 around the attacker (18 f.), translation toward the target while
 *  rotating, then circle around the target (31 f.). args [x, y, angle0]. */
function AnimFireRing(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0];
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.data[7] = args[2] | 0;
  sprite.data[0] = 0;
  sprite.invisible = false;
  sprite.callback = AnimFireRing_Step1;
}
/** 1:1 `AnimFireRing_Step1` (battle_anim_fire.c:661): circle 18 frames then
 *  linear translation init (duration 25) toward the target. */
function AnimFireRing_Step1(sprite: _VSprite): void {
  UpdateFireRingCircleOffset(sprite);
  if (++sprite.data[0] === 0x12) {
    const tgt = _vItf().getTarget?.() ?? 1;
    sprite.data[0] = 0x19;
    sprite.data[1] = sprite.x;
    sprite.data[2] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2);
    sprite.data[3] = sprite.y;
    sprite.data[4] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET);
    InitAnimLinearTranslation(sprite as never);
    sprite.callback = AnimFireRing_Step2;
  }
}
/** 1:1 `AnimFireRing_Step2` (battle_anim_fire.c:679): translates while spiraling
 *  (x2/y2 += Sin/Cos r28); on arrival → re-snaps to the target and moves to Step3. */
function AnimFireRing_Step2(sprite: _VSprite): void {
  if (AnimTranslateLinear(sprite as never)) {
    const tgt = _vItf().getTarget?.() ?? 1;
    sprite.data[0] = 0;
    sprite.x = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2);
    sprite.y = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET);
    sprite.y2 = 0;
    sprite.x2 = 0;
    sprite.callback = AnimFireRing_Step3;
    AnimFireRing_Step3(sprite); // = sprite->callback(sprite) immediately
  } else {
    sprite.x2 += Sin(sprite.data[7] & 0xFF, 28);
    sprite.y2 += Cos(sprite.data[7] & 0xFF, 28);
    sprite.data[7] = (sprite.data[7] + 20) & 0xFF;
  }
}
/** 1:1 `AnimFireRing_Step3` (battle_anim_fire.c:702): circle around the
 *  target, destroy at frame 31. */
function AnimFireRing_Step3(sprite: _VSprite): void {
  UpdateFireRingCircleOffset(sprite);
  if (++sprite.data[0] === 0x1F) _vItf().DestroyAnimSprite?.(sprite);
}
/** 1:1 `UpdateFireRingCircleOffset` (battle_anim_fire.c:710): circular offset
 *  r=28, +20 angle steps/frame (data[7]). */
function UpdateFireRingCircleOffset(sprite: _VSprite): void {
  sprite.x2 = Sin(sprite.data[7] & 0xFF, 28);
  sprite.y2 = Cos(sprite.data[7] & 0xFF, 28);
  sprite.data[7] = (sprite.data[7] + 20) & 0xFF;
}

/** 1:1 `AnimFireCross` (battle_anim_fire.c:724): Fire Blast — the 4 branches
 *  of the cross: start at offset [args0,args1], WHOLE-pixel linear translation
 *  vx=args[3] vy=args[4] for args[2] frames → destroy. */
function AnimFireCross(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  sprite.x += args[0] | 0;
  sprite.y += args[1] | 0;
  sprite.data[0] = args[2] | 0;
  sprite.data[1] = args[3] | 0;
  sprite.data[2] = args[4] | 0;
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteCb as never);
  sprite.callback = _TranslateSpriteLinear;
}

/** 1:1 `AnimFireSpiralOutward` (battle_anim_fire.c:738): Fire Spin — waits
 *  args[3] frames INVISIBLE (1:1) then spiral that WIDENS from the attacker
 *  (+0xD0/frame in 8.8, +10 angle steps/frame) for args[2] frames. */
function AnimFireSpiralOutward(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0];
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.data[1] = args[2] | 0;
  sprite.data[0] = args[3] | 0;
  sprite.invisible = true; // 1:1: hidden during the delay
  sprite.callback = _WaitAnimForDuration;
  StoreSpriteCallbackInData6(sprite as never, AnimFireSpiralOutward_Step1 as never);
}
/** 1:1 `AnimFireSpiralOutward_Step1` (battle_anim_fire.c:751). */
function AnimFireSpiralOutward_Step1(sprite: _VSprite): void {
  sprite.invisible = false;
  sprite.data[0] = sprite.data[1];
  sprite.data[1] = 0;
  sprite.callback = AnimFireSpiralOutward_Step2;
  AnimFireSpiralOutward_Step2(sprite); // = sprite->callback(sprite) immediately
}
/** 1:1 `AnimFireSpiralOutward_Step2` (battle_anim_fire.c:762). */
function AnimFireSpiralOutward_Step2(sprite: _VSprite): void {
  sprite.x2 = Sin(sprite.data[1] & 0xFF, (sprite.data[2] << 16 >> 16) >> 8);
  sprite.y2 = Cos(sprite.data[1] & 0xFF, (sprite.data[2] << 16 >> 16) >> 8);
  sprite.data[1] = (sprite.data[1] + 10) & 0xFF;
  sprite.data[2] = (sprite.data[2] + 0xD0) << 16 >> 16;
  if (--sprite.data[0] === -1) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimEruptionFallingRock` (battle_anim_fire.c:1039): Eruption rock
 *  — ABSOLUTE screen position [args0,args1], delay args[2], fall +8 px/frame
 *  until y=args[3], bounce ±3 (16 f.) → destroy. args[4] = tile variant
 *  (`oam.tileNum += args[4]*16`, 1:1 via gba.oam). */
function AnimEruptionFallingRock(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  sprite.x = args[0] | 0;
  sprite.y = args[1] | 0;
  sprite.data[0] = 0; // sState
  sprite.data[1] = 0; // sBounceTimer
  sprite.data[2] = 0; // sBounceDir
  sprite.data[6] = args[2] | 0; // sFallDelay
  sprite.data[7] = args[3] | 0; // sTargetY
  const oam = _spriteOam(sprite);
  if (oam) oam.tileId += (args[4] | 0) * 16;
  sprite.invisible = false;
  sprite.callback = AnimEruptionFallingRock_Step;
}
/** 1:1 `AnimEruptionFallingRock_Step` (battle_anim_fire.c:1054). */
function AnimEruptionFallingRock_Step(sprite: _VSprite): void {
  switch (sprite.data[0]) {
  case 0:
    // Waits for the start of the fall.
    if (sprite.data[6] !== 0) {
      sprite.data[6]--;
      return;
    }
    sprite.data[0]++;
    // 1:1 C `// fall through` → immediate re-entry (state 1 the SAME frame).
    AnimEruptionFallingRock_Step(sprite);
    return;
  case 1:
    // The rock falls.
    sprite.y += 8;
    if (sprite.y >= sprite.data[7]) {
      sprite.y = sprite.data[7];
      sprite.data[0]++;
    }
    break;
  case 2:
    // Bounces on the landing point.
    if (++sprite.data[1] > 1) {
      sprite.data[1] = 0;
      if (((++sprite.data[2]) & 1) !== 0) sprite.y2 = -3;
      else sprite.y2 = 3;
    }
    if (++sprite.data[3] > 16) _vItf().DestroyAnimSprite?.(sprite);
    break;
  }
}

/** 1:1 `AnimWillOWispOrb` (battle_anim_fire.c:1101): Will-O-Wisp orb — rises
 *  (192/frame 8.8; UPWARD on the opponent's side), oscillates Sin ±4 (32 f.), then
 *  translation toward the target at speed 256 (8.8). args [x, y, animNum]. */
function AnimWillOWispOrb(sprite: _VSprite): void {
  switch (sprite.data[0]) {
  case 0: {
    const args = _vItf().getArgs?.() ?? [0, 0, 0];
    const atk = _vItf().getAttacker?.() ?? 0;
    InitSpritePosToAnimAttacker(sprite as never, false);
    _StartSpriteAnim(sprite, args[2] | 0);
    sprite.data[7] = args[2] | 0;
    if ((atk & 1) !== 0 /* != B_SIDE_PLAYER */) sprite.data[4] = 4;
    else sprite.data[4] = -4;
    {
      const oam = _spriteOam(sprite);
      if (oam) oam.priority = _GetBattlerSpriteBGPriority(_vItf().getTarget?.() ?? 1);
    }
    sprite.invisible = false;
    sprite.data[0]++;
    break;
  }
  case 1: {
    const atk = _vItf().getAttacker?.() ?? 0;
    sprite.data[1] = (sprite.data[1] + 192) << 16 >> 16;
    if ((atk & 1) !== 0) sprite.y2 = -(sprite.data[1] >> 8);
    else sprite.y2 = sprite.data[1] >> 8;
    sprite.x2 = Sin(sprite.data[2] & 0xFF, sprite.data[4]);
    sprite.data[2] = (sprite.data[2] + 4) & 0xFF;
    if (++sprite.data[3] === 1) {
      sprite.data[3] = 0;
      sprite.data[0]++;
    }
    break;
  }
  case 2: {
    sprite.x2 = Sin(sprite.data[2] & 0xFF, sprite.data[4]);
    sprite.data[2] = (sprite.data[2] + 4) & 0xFF;
    if (++sprite.data[3] === 31) {
      const tgt = _vItf().getTarget?.() ?? 1;
      sprite.x += sprite.x2;
      sprite.y += sprite.y2;
      sprite.y2 = 0;
      sprite.x2 = 0;
      sprite.data[0] = 256;
      sprite.data[1] = sprite.x;
      sprite.data[2] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2);
      sprite.data[3] = sprite.y;
      sprite.data[4] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET);
      _InitAnimLinearTranslationWithSpeed(sprite);
      sprite.callback = AnimWillOWispOrb_Step;
    }
    break;
  }
  }
}
/** 1:1 `AnimWillOWispOrb_Step` (battle_anim_fire.c:1166): translation + Sin wave
 *  ±16; the C's periodic SE (SE_M_FLAME_WHEEL at the phase crossing) is
 *  OMITTED — repo rule: do not touch BGM/SE + not exposed by the anim interface.
 *  The 1:1 condition is kept (visible structure). */
function AnimWillOWispOrb_Step(sprite: _VSprite): void {
  if (!AnimTranslateLinear(sprite as never)) {
    sprite.x2 += Sin(sprite.data[5] & 0xFF, 16);
    const initialData5 = sprite.data[5] << 16 >> 16;
    sprite.data[5] = (sprite.data[5] + 4) & 0xFF;
    const newData5 = sprite.data[5] << 16 >> 16;
    if ((initialData5 === 0 || initialData5 > 196) && newData5 > 0 && sprite.data[7] === 0) {
      // C : PlaySE12WithPanning(SE_M_FLAME_WHEEL, gAnimCustomPanning) — omitted (SE).
    }
  } else {
    _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimWillOWispFire` (battle_anim_fire.c:1189): flame orbiting the
 *  target (growing 8.8 ellipse: +0x180 X / +0xA0 Y per frame, +7 angle
 *  steps), passes in front/behind (OAM priority, approx _GetBattlerSpriteBG-
 *  Priority), blinks after 20 frames, destroy at 30. args [angle0].
 *  IsContest() branch omitted (no contests in this runtime). */
function AnimWillOWispFire(sprite: _VSprite): void {
  if (!sprite.data[0]) {
    const args = _vItf().getArgs?.() ?? [0];
    sprite.data[1] = args[0] | 0;
    sprite.data[0] += 1;
    sprite.invisible = false; // the runtime creates it invisible; the C creates it visible
  }
  sprite.data[3] = (sprite.data[3] + 0xC0 * 2) << 16 >> 16;
  sprite.data[4] = (sprite.data[4] + 0xA0) << 16 >> 16;
  sprite.x2 = Sin(sprite.data[1] & 0xFF, sprite.data[3] >> 8);
  sprite.y2 = Cos(sprite.data[1] & 0xFF, sprite.data[4] >> 8);
  sprite.data[1] = (sprite.data[1] + 7) & 0xFF;
  {
    const oam = _spriteOam(sprite);
    if (oam) {
      const tgt = _vItf().getTarget?.() ?? 1;
      if (sprite.data[1] < 64 || sprite.data[1] > 195) oam.priority = _GetBattlerSpriteBGPriority(tgt);
      else oam.priority = _GetBattlerSpriteBGPriority(tgt) + 1;
    }
  }
  if (++sprite.data[2] > 0x14) sprite.invisible = !sprite.invisible; // ^= 1
  if (sprite.data[2] === 0x1E) _vItf().DestroyAnimSprite?.(sprite);
}

// 1:1 EWRAM `sUnusedOverheatData[7]` (battle_anim_dragon.c:19) — written, never read.
const _sUnusedOverheatData: number[] = [0, 0, 0, 0, 0, 0, 0];
/** 1:1 `AnimOverheatFlame` (battle_anim_dragon.c:425 — Overheat ;
 *  gOverheatFlameSpriteTemplate, ANIM_TAG_SMALL_EMBER): starts at the center of
 *  the attacker + yOffset args[4], radial velocity [Cos(args[1])×args[2],
 *  Sin(args[1])×(args[2]·3/5)], advanced by args[0] steps at the start, lives
 *  args[3] frames. CMD_ARGS(speed, angle, ampl, duration, y). */
function AnimOverheatFlame(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  const yAmplitude = (((args[2] | 0) * 3) / 5) | 0; // C int (truncation)
  sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET) + (args[4] | 0);
  sprite.data[1] = Cos((args[1] | 0) & 0xFF, args[2] | 0);
  sprite.data[2] = Sin((args[1] | 0) & 0xFF, yAmplitude);
  sprite.x += sprite.data[1] * (args[0] | 0);
  sprite.y += sprite.data[2] * (args[0] | 0);
  sprite.data[3] = args[3] | 0;
  sprite.invisible = false;
  sprite.callback = AnimOverheatFlame_Step;
  for (let i = 0; i < 7; i++) _sUnusedOverheatData[i] = sprite.data[i];
}
/** 1:1 `AnimOverheatFlame_Step` (battle_anim_dragon.c:443): accumulated drift
 *  /10 (velocity ≈ ×0.1 px/frame, C truncation), destroy after data[3] frames. */
function AnimOverheatFlame_Step(sprite: _VSprite): void {
  sprite.data[4] = (sprite.data[4] + sprite.data[1]) << 16 >> 16;
  sprite.data[5] = (sprite.data[5] + sprite.data[2]) << 16 >> 16;
  sprite.x2 = Math.trunc(sprite.data[4] / 10);
  sprite.y2 = Math.trunc(sprite.data[5] / 10);
  if (++sprite.data[0] > sprite.data[3]) _vItf().DestroyAnimSprite?.(sprite);
}

registerAnimCallbacks({
  AnimLargeFlame: AnimLargeFlame as never,
  AnimFirePlume: AnimFirePlume as never,
  AnimFireRing: AnimFireRing as never,
  AnimFireCross: AnimFireCross as never,
  AnimFireSpiralInward: AnimFireSpiralInward as never,
  AnimFireSpiralOutward: AnimFireSpiralOutward as never,
  AnimFireSpread: AnimFireSpread as never,
  AnimWillOWispOrb: AnimWillOWispOrb as never,
  AnimWillOWispFire: AnimWillOWispFire as never,
  AnimEruptionFallingRock: AnimEruptionFallingRock as never,
  AnimOverheatFlame: AnimOverheatFlame as never,
});

// ════════════════════════════════════════════════════════════════════════════
// SUNNY DAY (2026-06-11, append-only) — AnimSunlight (battle_anim_fire.c:604,
// gSunlightRaySpriteTemplate). The "AnimSunlight" debt in the header is cleared.
// ════════════════════════════════════════════════════════════════════════════
import { StartAnimLinearTranslation } from './battle_anim_mons';

/** 1:1 `AnimSunlight` (battle_anim_fire.c:604): sunbeam (Sunny Day /
 *  sun weather) — starts at the screen corner (0,0) and translates toward (140,80) over 60
 *  frames (8.8 linear chain) → destroy. */
function AnimSunlight(sprite: _VSprite): void {
  sprite.x = 0;
  sprite.y = 0;
  sprite.invisible = false;
  sprite.data[0] = 60;
  sprite.data[2] = 140;
  sprite.data[4] = 80;
  sprite.callback = StartAnimLinearTranslation as never;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteCb as never);
}

registerAnimCallbacks({ AnimSunlight: AnimSunlight as never });

// ─── WAVE F2: AnimTask_ShakeTargetInPattern (battle_anim_fire.c.c:1339, 5 hits) ─────────
const _sShakeDirsPattern0 = [-1, -1, 0, 1, 1, 0, 0, -1, -1, 1, 1, 0, 0, -1, 0, 1];
const _sShakeDirsPattern1 = [-1, 0, 1, 0, -1, 1, 0, -1, 0, 1, 0, -1, 0, 1, 0, 1];
function _fItf2(): { getArgs?: () => number[]; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function AnimTask_ShakeTargetInPattern(task: { taskId: number; data: number[] }): void {
  const itf = _fItf2();
  const a = itf.getArgs?.() ?? [];
  if (task.data[0] === 0) {
    task.data[1] = a[0]; // maxShakes
    task.data[2] = a[1]; // offset
    task.data[3] = a[2]; // vertical
    task.data[4] = a[3]; // patternId
  }
  task.data[0]++;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
  const sid = co?.getBattlerMonSpriteId?.(itf.getTarget?.() ?? 1) ?? 0xFF;
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x2: number; y2: number } | undefined> } | undefined;
  const sp = sid !== 0xFF ? rt?.gSprites?.[sid] : undefined;
  if (!sp) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
  const dir = task.data[4] === 0 ? _sShakeDirsPattern0[task.data[0] % 10] : _sShakeDirsPattern1[task.data[0] % 10];
  if (task.data[3] === 1) sp.y2 = Math.abs(task.data[2] * dir);
  else sp.x2 = task.data[2] * dir;
  if (task.data[0] === task.data[1]) {
    sp.x2 = 0;
    sp.y2 = 0;
    itf.DestroyAnimVisualTask?.(task.taskId);
  }
}
import { registerAnimTasks as _fRegT } from './engine/battle/battle-anim-registry';
_fRegT({ AnimTask_ShakeTargetInPattern: AnimTask_ShakeTargetInPattern as never });

// --- WAVE F48: EruptionLaunchRocks (battle_anim_fire.c.c:774-1011) ----------------------
// The attacker swells/bursts (erupt) and launches 7 rocks in 8.3 parabolas
// (quadratic fall speed). The erupt subsystem comes from F47.
import {
  PrepareEruptAnimTaskData as _erPrep,
  UpdateEruptAnimTask as _erUpd,
  SetBattlerSpriteYOffsetFromYScale as _erYScale,
} from './battle_anim_mons';

type _ErTask = { taskId: number; data: number[]; func?: unknown };
function _erItf(): { getAttacker?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
type _ErSprite = { x: number; y: number; x2: number; y2: number; data: number[]; callback: unknown; oamIndex: number; invisible?: boolean; centerToCornerVecY?: number };
function _erRt(): {
  gSprites?: Array<_ErSprite | undefined>;
  gTasks?: { data: number[] }[];
  CreateSpriteInline?: (t: unknown, x: number, y: number, p: number) => number;
  DestroySprite?: (i: number) => void;
  gba?: { oam: Array<{ tileId: number; paletteBank?: number }> };
} {
  return ((globalThis as Record<string, unknown>).__rt as never) ?? {};
}
function _erMons(): { PrepareBattlerSpriteForRotScale?: (id: number, m: number) => void; ResetSpriteRotScale?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimMons as never) ?? {};
}
function _erAtkSpriteId(): number {
  const b = _erItf().getAttacker?.() ?? 0;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  return co?.getBattlerMonSpriteId?.(b) ?? 0xFF;
}
// 1:1 sEruptionLaunchRockSpeeds (battle_anim_fire.c.c:359)
const _sEruptRockSpeeds: ReadonlyArray<readonly [number, number]> = [
  [-2, -5], [-1, -1], [3, -6], [4, -2], [2, -8], [-5, -5], [4, -7],
];

/** 1:1 AnimTask_EruptionLaunchRocks (battle_anim_fire.c.c:796). data[15]=spriteId, [6]=active. */
function AnimTask_EruptionLaunchRocks(task: _ErTask): void {
  task.data[15] = _erAtkSpriteId();
  if (task.data[15] === 0xFF) { _erItf().DestroyAnimVisualTask?.(task.taskId); return; }
  const sp = _erRt().gSprites?.[task.data[15]];
  task.data[0] = 0;
  task.data[1] = 0;
  task.data[2] = 0;
  task.data[3] = 0;
  task.data[4] = sp ? sp.y : 0;            // tAttackerY
  task.data[5] = (_erItf().getAttacker?.() ?? 0) & 1; // tAttackerSide
  task.data[6] = 0;                        // tActiveSprites
  _erMons().PrepareBattlerSpriteForRotScale?.(task.data[15], 0);
  task.func = _EruptionLaunchRocks_Step;
}
function _EruptionLaunchRocks_Case1(task: _ErTask, sp: _ErSprite | undefined): void {
  if (++task.data[1] > 1) {
    task.data[1] = 0;
    if (sp) sp.x2 = (++task.data[2] & 1) ? 3 : -3;
  }
  if (task.data[5] !== 0 /* != B_SIDE_PLAYER */) {
    if (++task.data[3] > 4) {
      task.data[3] = 0;
      if (sp) sp.y++;
    }
  }
  if (!_erUpd(task as never)) {
    _erYScale(task.data[15]);
    if (sp) sp.x2 = 0;
    task.data[1] = 0;
    task.data[2] = 0;
    task.data[3] = 0;
    task.data[0]++;
  }
}
function _EruptionLaunchRocks_Step(task: _ErTask): void {
  const sp = _erRt().gSprites?.[task.data[15]];
  switch (task.data[0]) {
    case 0:
      _erPrep(task as never, task.data[15], 0x100, 0x100, 0xE0, 0x200, 32);
      task.data[0]++;
      _EruptionLaunchRocks_Case1(task, sp); // 1:1 fallthrough C
      break;
    case 1:
      _EruptionLaunchRocks_Case1(task, sp);
      break;
    case 2:
      if (++task.data[1] > 4) {
        if (task.data[5] !== 0) _erPrep(task as never, task.data[15], 0xE0, 0x200, 0x180, 0xF0, 6);
        else _erPrep(task as never, task.data[15], 0xE0, 0x200, 0x180, 0xC0, 6);
        task.data[1] = 0;
        task.data[0]++;
      }
      break;
    case 3:
      if (!_erUpd(task as never)) {
        _CreateEruptionLaunchRocks(task.data[15], task.taskId, 6 /* IDX_ACTIVE_SPRITES */);
        task.data[0]++;
      }
      break;
    case 4:
      if (++task.data[1] > 1) {
        task.data[1] = 0;
        if (sp) sp.y2 += (++task.data[2] & 1) ? 3 : -3;
      }
      if (++task.data[3] > 24) {
        if (task.data[5] !== 0) _erPrep(task as never, task.data[15], 0x180, 0xF0, 0x100, 0x100, 8);
        else _erPrep(task as never, task.data[15], 0x180, 0xC0, 0x100, 0x100, 8);
        if (task.data[2] & 1) { if (sp) sp.y2 -= 3; }
        task.data[1] = 0;
        task.data[2] = 0;
        task.data[3] = 0;
        task.data[0]++;
      }
      break;
    case 5:
      if (task.data[5] !== 0) { if (sp) sp.y--; }
      if (!_erUpd(task as never)) {
        if (sp) sp.y = task.data[4];
        _erMons().ResetSpriteRotScale?.(task.data[15]);
        task.data[2] = 0;
        task.data[0]++;
      }
      break;
    case 6:
      if (task.data[6] === 0) _erItf().DestroyAnimVisualTask?.(task.taskId);
      break;
    default:
      break;
  }
}
/** 1:1 CreateEruptionLaunchRocks (battle_anim_fire.c.c:924). */
function _CreateEruptionLaunchRocks(spriteId: number, taskId: number, activeSpritesIdx: number): void {
  const rt = _erRt();
  const atkSp = rt.gSprites?.[spriteId];
  if (!atkSp) return;
  const y = _GetEruptionLaunchRockInitialYPos(atkSp);
  let x = atkSp.x;
  let sign: number;
  if (((_erItf().getAttacker?.() ?? 0) & 1) === 0) {
    x -= 12;
    sign = 1;
  } else {
    x += 16;
    sign = -1;
  }
  const dg = { GetSpriteTileStartByTag: _spr_GetSpriteTileStartByTag, IndexOfSpritePaletteTag: _spr_IndexOfSpritePaletteTag };
  const bridge = (globalThis as Record<string, unknown>).__animGeneratedBridge as { lookupGeneratedTemplateTags?: (n: string) => { tileTag: number } | undefined } | undefined;
  const tpl = bridge?.lookupGeneratedTemplateTags?.('gEruptionLaunchRockSpriteTemplate');
  const tileStart = tpl ? (dg?.GetSpriteTileStartByTag?.(tpl.tileTag) ?? 0xFFFF) : 0xFFFF;
  for (let i = 0, j = 0; i <= 6; i++) {
    const sid = CreateSprite({ oam: { shape: 0, size: 1, priority: 2 }, images: [] } as never, x, y, 2) ?? -1;
    if (sid >= 0) {
      const rock = rt.gSprites?.[sid];
      const oam = rock ? rt.gba?.oam[rock.oamIndex] : undefined;
      if (oam && tileStart !== 0xFFFF) {
        oam.tileId = tileStart + j * 4 + 0x40;
        const pal = dg?.IndexOfSpritePaletteTag?.(tpl?.tileTag ?? 0) ?? 0xFF;
        if (pal !== 0xFF && oam.paletteBank !== undefined) oam.paletteBank = pal;
      }
      if (++j >= 5) j = 0;
      if (rock) {
        _InitEruptionLaunchRockCoordData(rock, _sEruptRockSpeeds[i][0] * sign, _sEruptRockSpeeds[i][1]);
        rock.data[6] = taskId;          // sTaskId
        rock.data[7] = activeSpritesIdx; // sActiveSpritesIdx
        rock.callback = _AnimEruptionLaunchRock as never;
        const t = rt.gTasks?.[taskId];
        if (t) t.data[activeSpritesIdx]++;
      }
    }
  }
}
/** 1:1 GetEruptionLaunchRockInitialYPos (battle_anim_fire.c.c:971). */
function _GetEruptionLaunchRockInitialYPos(sp: _ErSprite): number {
  let y = sp.y + sp.y2 + (sp.centerToCornerVecY ?? -32);
  if (((_erItf().getAttacker?.() ?? 0) & 1) === 0) y += 74;
  else y += 44;
  return y & 0xFFFF;
}
/** 1:1 InitEruptionLaunchRockCoordData (battle_anim_fire.c.c:983) — fixed-point 8.3. */
function _InitEruptionLaunchRockCoordData(sp: _ErSprite, speedX: number, speedY: number): void {
  sp.data[0] = 0;                      // sSpeedDelay
  sp.data[1] = 0;                      // sLaunchStage
  sp.data[2] = (sp.x & 0xFFFF) * 8;    // sX
  sp.data[3] = (sp.y & 0xFFFF) * 8;    // sY
  sp.data[4] = speedX * 8;             // sSpeedX
  sp.data[5] = speedY * 8;             // sSpeedY
}
/** 1:1 UpdateEruptionLaunchRockPos + AnimEruptionLaunchRock (battle_anim_fire.c.c:960-1011). */
function _AnimEruptionLaunchRock(sprite: _ErSprite): void {
  if (++sprite.data[0] > 2) {
    sprite.data[0] = 0;
    ++sprite.data[1];
    sprite.data[3] += (sprite.data[1] & 0xFFFF) * (sprite.data[1] & 0xFFFF);
  }
  sprite.data[2] += sprite.data[4];
  sprite.x = sprite.data[2] >> 3;
  sprite.data[3] += sprite.data[5];
  sprite.y = sprite.data[3] >> 3;
  if (sprite.x < -8 || sprite.x > 248 || sprite.y < -8 || sprite.y > 120) {
    sprite.invisible = true;
  }
  if (sprite.invisible) {
    const rt = _erRt();
    const t = rt.gTasks?.[sprite.data[6]];
    if (t) t.data[sprite.data[7]]--;
    for (let sid = 0; sid < MAX_SPRITES; sid++) {
      const sp = rt.gSprites?.[sid];
      if (sp === undefined) continue;
      if (sp === (sprite as unknown)) { DestroySprite(sid); break; }
    }
  }
}
_fRegT({ AnimTask_EruptionLaunchRocks: AnimTask_EruptionLaunchRocks as never });

// --- WAVE F59: MoveHeatWaveTargets + BlendBackground (battle_anim_fire.c.c:1227-1340) ---
// HeatWave: the target drifts (+-2/f x16) then shakes 96f then returns.
// BlendBackground: color mask on the background (BlendPalette of BG palettes 1-3).
type _HwTask = { taskId: number; data: number[]; func?: unknown };
function _hwItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _hwTargetSpriteId(): number {
  const b = _hwItf().getTarget?.() ?? 1;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  return co?.getBattlerMonSpriteId?.(b) ?? 0xFF;
}

/** 1:1 AnimTask_MoveHeatWaveTargets (battle_anim_fire.c.c:1227, single: 1 target). */
function AnimTask_MoveHeatWaveTargets(task: _HwTask): void {
  const atk = _hwItf().getAttacker?.() ?? 0;
  task.data[0] = 0;
  task.data[1] = 0;
  task.data[2] = 0;
  task.data[9] = 0;
  task.data[10] = 0;
  task.data[12] = (atk & 1) === 0 ? 1 : -1;
  task.data[13] = 1; // single: no visible DEF_PARTNER
  task.data[14] = _hwTargetSpriteId();
  if (task.data[14] === 0xFF) { _hwItf().DestroyAnimVisualTask?.(task.taskId); return; }
  task.func = _MoveHeatWaveTargets_Step;
}
function _MoveHeatWaveTargets_Step(task: _HwTask): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x2: number } | undefined> } | undefined;
  const applyX2 = (): void => {
    for (task.data[3] = 0; task.data[3] < task.data[13]; task.data[3]++) {
      const sp = rt?.gSprites?.[task.data[task.data[3] + 14]];
      if (sp) sp.x2 = task.data[10] + task.data[11];
    }
  };
  switch (task.data[0]) {
    case 0:
      task.data[10] += task.data[12] * 2;
      if (++task.data[1] >= 2) {
        task.data[1] = 0;
        task.data[2]++;
        task.data[11] = (task.data[2] & 1) ? 2 : -2;
      }
      applyX2();
      if (++task.data[9] === 16) {
        task.data[9] = 0;
        task.data[0]++;
      }
      break;
    case 1:
      if (++task.data[1] >= 5) {
        task.data[1] = 0;
        task.data[2]++;
        task.data[11] = (task.data[2] & 1) ? 2 : -2;
      }
      applyX2();
      if (++task.data[9] === 96) {
        task.data[9] = 0;
        task.data[0]++;
      }
      break;
    case 2:
      task.data[10] -= task.data[12] * 2;
      if (++task.data[1] >= 2) {
        task.data[1] = 0;
        task.data[2]++;
        task.data[11] = (task.data[2] & 1) ? 2 : -2;
      }
      applyX2();
      if (++task.data[9] === 16) task.data[0]++;
      break;
    case 3:
      for (task.data[3] = 0; task.data[3] < task.data[13]; task.data[3]++) {
        const sp = rt?.gSprites?.[task.data[task.data[3] + 14]];
        if (sp) sp.x2 = 0;
      }
      _hwItf().DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}

/** 1:1 AnimTask_BlendBackground (battle_anim_fire.c.c:1328): BlendPalette of THE palette
 *  of anim BG 1 (GetBattleAnimBg1Data.paletteId = 8) — args = [opacity, color]. */
function AnimTask_BlendBackground(task: _HwTask): void {
  const itf = _hwItf();
  const args = itf.getArgs?.() ?? [8, 0];
  _fBlendPal(8 * 16, 16, args[0] | 0, args[1] | 0); // BG_PLTT_ID(animBg.paletteId=8)
  itf.DestroyAnimVisualTask?.(task.taskId);
}
import { BlendPalette as _fBlendPal } from '../harness/runtime/decomp-globals';
import { MAX_SPRITES } from '../harness/runtime/decomp-runtime';
_fRegT({
  AnimTask_MoveHeatWaveTargets: AnimTask_MoveHeatWaveTargets as never,
  AnimTask_BlendBackground: AnimTask_BlendBackground as never,
});

// ════════════════════════════════════════════════════════════════════════════
// BURN + EMBER FLARE (2026-07-04, append-only) — AnimBurnFlame
// (battle_anim_fire.c:672, gBurnFlameSpriteTemplate = Status_Burn: THE BURN
// FLAMES at end of turn, invisible until now: callback never ported →
// createsprite silent) + AnimEmberFlare (:655, gEmberFlareSpriteTemplate).
// Both delegate to AnimTravelDiagonally (source: battle_anim_mons.c:1591).
// ════════════════════════════════════════════════════════════════════════════
import { AnimTravelDiagonally as _fireTravelDiag } from './battle_anim_mons';

/** 1:1 `AnimEmberFlare` (battle_anim_fire.c:655): flip args[2] if attacker and
 *  target are on the same side (right-hand positions), then IMMEDIATE diagonal travel
 *  (`sprite->callback(sprite)` 1:1). */
function AnimEmberFlare(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0, 0, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  // 1:1: GetBattlerSide(atk)==GetBattlerSide(tgt) && atk in the RIGHT position (2/3).
  if ((atk & 1) === (tgt & 1) && (atk === 2 || atk === 3)) args[2] = -args[2];
  sprite.callback = _fireTravelDiag as never;
  _fireTravelDiag(sprite as never);
}

/** 1:1 `AnimBurnFlame` (battle_anim_fire.c:672): negation of args[0]/args[2], then
 *  callback = AnimTravelDiagonally (NO immediate call, 1:1). */
function AnimBurnFlame(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0, 0, 0];
  args[0] = -args[0];
  args[2] = -args[2];
  sprite.callback = _fireTravelDiag as never;
}

registerAnimCallbacks({
  AnimEmberFlare: AnimEmberFlare as never,
  AnimBurnFlame: AnimBurnFlame as never,
});
