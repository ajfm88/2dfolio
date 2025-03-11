/**
 * battle_anim_effects_2.ts — PARTIAL mirror of `src/battle_anim_effects_2.c`
 * (decomp pokeemeraude), massive port 2026-06-11.
 *
 * Ported (sprite callbacks, same C names, .c order):
 *   - AnimAngerMark (:2283)                       — anger mark (Swagger/Taunt)
 *   - AnimBlendThinRing (:2553)                   — thin blended ring (Hyper Voice…)
 *   - AnimHyperVoiceRing (+_WaitEnd, :2593/:2584) — translated Hyper Voice ring
 *   - AnimUproarRing (:2678)                      — Uproar ring (BlendPalette THIN_RING)
 *   - AnimSoftBoiledEgg (+Step1..4+callbacks, :2691-:2786) — full Soft-Boiled egg
 *   - AnimMagentaHeart (:3069)                    — magenta heart (Charm)
 *   - AnimRedHeartProjectile (+_Step, :3175)      — projectile heart (Attract)
 *   - AnimRedHeartRising (+_Step, :3222)          — heart rising from the bottom of the screen
 *   - AnimOrbitFast (+_Step, :3415)               — orb in orbit (Hidden Power)
 *   - AnimOrbitScatter (+_Step, :3466)            — orb scatter
 *   - AnimSpitUpOrb (+_Step, :3492/:3484)         — Spit Up orb
 *   - AnimEyeSparkle (+_Step, :3508/:3502)        — eye sparkle (Sweet Kiss…)
 *   - AnimAngel (:3514)                           — angel (Sweet Kiss)
 *   - AnimPinkHeart (+_Step, :3552/:3539)         — pink heart (Sweet Kiss/Charm)
 *   - AnimMovementWaves (+_Step, :3622)           — movement waves (Uproar…)
 *   - AnimJaggedMusicNote (+_Step, :3678)         — jagged music note (Uproar)
 *   - AnimPerishSongMusicNote (+_Step1/2, :3722)  — Perish Song notes (flight + fall)
 *   - AnimPerishSongMusicNote2 (:3707)            — delayed grey Perish Song note
 *   - AnimGuardRing (:3798)                       — Safeguard ring
 *
 * C helpers transcribed locally (absent from the battle_anim_mons.ts exports,
 * _-prefixed): _WaitAnimForDuration, _RunStoredCallbackWhenAffineAnimEnds,
 * _GetBattlerSpriteSubpriority, _SetAverageBattlerPositions,
 * _SetGrayscaleOrOriginalPalette (battle_anim_mons.c:1374), _oamTileNumAdd,
 * _SetGpuReg/_BLDALPHA_BLEND, _FreeSpriteOamMatrix.
 *
 * Documented soft debts:
 *   - Runtime SINGLES: IsBattlerSpriteVisible(BATTLE_PARTNER(x)) = false →
 *     the double branches (BlendThinRing/HyperVoiceRing/GuardRing) are
 *     transcribed but dead (1:1 of the C else).
 *   - `gSprites[gBattlerSpriteIds[b]].subpriority` (HyperVoiceRing) read via
 *     _GetBattlerSpriteSubpriority(b) = the mon sprite's creation value
 *     (battle_anim_mons.c:2035) — identical as long as nothing rewrites it.
 */

import { CreateSprite } from './sprite';
// DIRECT imports from sprite.ts (removal of __sprite, 2026-06-30).
import { GetSpriteTileStartByTag as _spr_GetSpriteTileStartByTag, IndexOfSpritePaletteTag as _spr_IndexOfSpritePaletteTag, AllocSpritePalette as _spr_AllocSpritePalette, FreeSpritePaletteByTag as _spr_FreeSpritePaletteByTag } from './sprite';
import { registerAnimCallbacks } from './battle_anim';
import { DestroySprite, FreeOamMatrix } from './sprite';
import { getRuntime } from '../harness/runtime/decomp-globals';
import {
  GetBattlerSpriteCoord,
  BATTLER_COORD_X, BATTLER_COORD_Y, BATTLER_COORD_X_2, BATTLER_COORD_Y_PIC_OFFSET,
  InitSpritePosToAnimAttacker,
  StartAnimLinearTranslation, StoreSpriteCallbackInData6, SetCallbackToStoredInData6,
  InitAnimLinearTranslation, AnimTranslateLinear,
  SetSpritePrimaryCoordsFromSecondaryCoords,
  DestroySpriteAndMatrix, AnimSpriteOnMonPos, TranslateSpriteLinearFixedPoint,
  WaitAnimForDuration,
} from './battle_anim_mons';
import { Sin, Cos } from './trig';
import { Random2 } from './random';
import { gBattleTypeFlags } from './engine/battle/state';
import { BATTLE_TYPE_DOUBLE } from './engine/battle/constants';
import { GetBattlerPosition } from './engine/battle/util';
import { IndexOfSpritePaletteTag, OBJ_PLTT_ID, BlendPalette } from '../harness/runtime/decomp-globals';

type _VSprite = {
  data: number[]; x: number; y: number; x2: number; y2: number;
  invisible?: boolean; callback: unknown;
  subpriority?: number;
  animEnded?: boolean; affineAnimEnded?: boolean; affineAnimPaused?: boolean;
  oamIndex?: number; tileBase?: number; sheetTileStart?: number; matrixNum?: number;
};
function _vItf(): {
  getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number;
  DestroyAnimSprite?: (s: unknown) => void;
} {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
// ─── Small controller callbacks (battle_anim_effects_2.c:1324-1386 + 1751-1777) ──

/** 1:1 `AnimVibrateBattlerBack_Step` (.c:1324-1338) — shakes the TARGET sprite
 *  (x2 ±data[1] alternating) then resets x2=0 and destroys itself. */
function AnimVibrateBattlerBack_Step(sprite: _VSprite): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x2: number } | undefined> } | undefined;
  const tgtSp = rt?.gSprites?.[sprite.data[2]];
  if (tgtSp) tgtSp.x2 += sprite.data[1];
  sprite.data[1] = -sprite.data[1];
  if (sprite.data[0] === 0) {
    if (tgtSp) tgtSp.x2 = 0;
    DestroySpriteAndMatrix(sprite as never);
  }
  sprite.data[0]--;
}

/** 1:1 `AnimVibrateBattlerBack` (.c:1339-1357) — invisible controller sprite
 *  anchored on the attacker, shakes the TARGET battler's sprite. */
function AnimVibrateBattlerBack(sprite: _VSprite): void {
  const itf = _vItf();
  const args = itf.getArgs?.() ?? [0, 0, 0, 0];
  const atk = itf.getAttacker?.() ?? 0;
  const tgt = itf.getTarget?.() ?? 1;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
  sprite.x = GetBattlerSpriteCoord(atk, 2 /* X_2 */);
  sprite.y = GetBattlerSpriteCoord(atk, 3 /* Y_PIC_OFFSET */);
  const spriteId = co?.getBattlerMonSpriteId?.(tgt) ?? -1;
  if ((atk & 1) !== 0 /* != B_SIDE_PLAYER */) sprite.x -= args[0] | 0;
  else sprite.x += args[0] | 0;
  sprite.y += args[1] | 0;
  sprite.data[0] = args[2] | 0;
  sprite.data[1] = args[3] | 0;
  sprite.data[2] = spriteId;
  sprite.callback = AnimVibrateBattlerBack_Step;
  sprite.invisible = true;
}

/** 1:1 `AnimMovingClamp` (.c:1358-1367) — waits args[2] frames then Step. */
function AnimMovingClamp(sprite: _VSprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.data[0] = args[2] | 0;
  sprite.data[1] = args[3] | 0;
  sprite.data[5] = args[4] | 0;
  sprite.callback = WaitAnimForDuration as never;
  StoreSpriteCallbackInData6(sprite as never, AnimMovingClamp_Step as never);
}

/** 1:1 `AnimMovingClamp_Step` (.c:1368-1376) — translates toward (x, y+15). */
function AnimMovingClamp_Step(sprite: _VSprite): void {
  sprite.data[0] = sprite.data[1];
  sprite.data[2] = sprite.x;
  sprite.data[4] = sprite.y + 15;
  sprite.callback = StartAnimLinearTranslation as never;
  StoreSpriteCallbackInData6(sprite as never, AnimMovingClamp_End as never);
}

/** 1:1 `AnimMovingClamp_End` (.c:1377-1386) — data[5] repetitions then destroy. */
function AnimMovingClamp_End(sprite: _VSprite): void {
  if (sprite.data[5] === 0) _vItf().DestroyAnimSprite?.(sprite);
  else sprite.data[5]--;
}

/** 1:1 `AnimVoidLines` (.c:1751-1756) — data[0] = OBJ_PLTT_ID of the sprite's palette slot
 *  of the sprite (equiv. IndexOfSpritePaletteTag(template.paletteTag): the sprite
 *  already carries its bank), then Step. */
function AnimVoidLines(sprite: _VSprite): void {
  InitSpritePosToAnimAttacker(sprite as never, false);
  const rt = (globalThis as Record<string, unknown>).__rt as { gba?: { oam: Array<{ paletteBank?: number }> } } | undefined;
  const bank = (sprite.oamIndex !== undefined ? rt?.gba?.oam[sprite.oamIndex]?.paletteBank : 0) ?? 0;
  sprite.data[0] = 256 + bank * 16; // OBJ_PLTT_ID(bank)
  sprite.callback = AnimVoidLines_Step;
}

/** 1:1 `AnimVoidLines_Step` (.c:1758-1776) — every 2 frames, ROTATION
 *  of colors 8..15 of the palette (cycle), 24 cycles then destroy. */
function AnimVoidLines_Step(sprite: _VSprite): void {
  if (++sprite.data[1] === 2) {
    sprite.data[1] = 0;
    const rt = (globalThis as Record<string, unknown>).__rt as {
      gPlttBufferFaded?: { get?: (i: number) => number; set?: (i: number, v: number) => void };
    } | undefined;
    const pf = rt?.gPlttBufferFaded;
    if (pf?.get && pf.set) {
      const id = sprite.data[0];
      const val = pf.get(8 + id);
      for (let i = 8; i < 16; i++) pf.set(i + id, pf.get(i + id + 1));
      pf.set(id + 15, val);
    }
    if (++sprite.data[2] === 24) _vItf().DestroyAnimSprite?.(sprite);
  }
}

type _RtOam = { tileId?: number; paletteBank?: number };
type _Rt = {
  gba?: { oam?: _RtOam[] };
  SetGpuReg?: (off: number, v: number) => void;
  FreeOamMatrix?: (m: number) => void;
  gPlttBufferUnfaded?: { get: (i: number) => number };
  gPlttBufferFaded?: { get: (i: number) => number; set: (i: number, v: number) => void };
};
function _rt(): _Rt | undefined {
  return (globalThis as Record<string, unknown>).__rt as _Rt | undefined;
}

// ─── Decomp constants ───────────────────────────────────────────────────────
const DISPLAY_WIDTH = 240;  // include/gba/defines.h
const DISPLAY_HEIGHT = 160;
const B_SIDE_PLAYER = 0;    // constants/battle.h
const B_SIDE_OPPONENT = 1;
const REG_OFFSET_BLDCNT = 0x50;   // gba/io_reg.h
const REG_OFFSET_BLDALPHA = 0x52;
const BLDCNT_TGT2_ALL = 0x3F00;   // gba/io_reg.h (all targets 2)
const BLDCNT_EFFECT_BLEND = 0x40;
// constants/battle_anim.h : ANIM_SPRITES_START(10000) + 203
const ANIM_TAG_THIN_RING = 10203;

// ─── Small local 1:1 helpers ──────────────────────────────────────────────

/** gBattleAnimArgs via the lazy surface (ESM anti-cycle) — re-read LIVE each tick. */
function _args(): number[] {
  return _vItf().getArgs?.() ?? [0, 0, 0, 0, 0, 0, 0, 0];
}

/** Reinterprets the low 16 bits as signed s16 (= decomp s16 cast/storage of data[]). */
function _toS16(v: number): number { return (v << 16) >> 16; }

/** 1:1 `GetBattlerSide(battler)` = GetBattlerPosition(battler) & BIT_SIDE (0 = B_SIDE_PLAYER). */
function _GetBattlerSide(battler: number): number { return GetBattlerPosition(battler) & 1; }

/** 1:1 `IsContest()` (battle_anim.c) — no contest mode in this game → false. */
function _IsContest(): boolean { return false; }

/** 1:1 battle_util.c `IsDoubleBattle()` = gBattleTypeFlags & BATTLE_TYPE_DOUBLE. */
function _IsDoubleBattle(): boolean { return (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0; }

/** 1:1 macro battle.h `BATTLE_PARTNER(battler)` = battler ^ BIT_FLANK (2). */
function _BATTLE_PARTNER(battler: number): number { return battler ^ 2; }

/** 1:1-net `IsBattlerSpriteVisible(battler)` (battle_anim.c:649): the battler's sprite
 *  present (registered) and not invisible. Singles: the partner (2/3) has no
 *  sprite → false (double branches = the C else); doubles: present → true. */
function _IsBattlerSpriteVisible(battler: number): boolean {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
  const id = co?.getBattlerMonSpriteId?.(battler);
  if (id === undefined || id < 0) return false;
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ invisible?: boolean; inUse?: boolean } | undefined> } | undefined;
  const sp = rt?.gSprites?.[id];
  return !!sp && sp.inUse !== false && !sp.invisible;
}

/** 1:1 sprite.c `StartSpriteAnim(sprite, n)` : FLAT fields of the runtime. */
function _StartSpriteAnim(sprite: unknown, n: number): void {
  const spA = sprite as { anims?: unknown; animNum?: number; animBeginning?: boolean; animEnded?: boolean };
  if (spA.anims && n >= 0) { spA.animNum = n; spA.animBeginning = true; spA.animEnded = false; }
}

/** 1:1 sprite.c `StartSpriteAffineAnim(sprite, n)` : FLAT fields of the runtime. */
function _StartSpriteAffineAnim(sprite: unknown, n: number): void {
  const spF = sprite as { affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  spF.affineAnimNum = n;
  spF.affineAnimBeginning = true;
  spF.affineAnimEnded = false;
}

/** `DestroyAnimSprite` used as a callback VALUE (stored in data6 / assigned). */
function _destroyAnimSpriteCb(sprite: unknown): void { _vItf().DestroyAnimSprite?.(sprite); }

/** 1:1 `WaitAnimForDuration` (battle_anim_mons.c:551): countdown data[0] → data6. */
function _WaitAnimForDuration(sprite: _VSprite): void {
  if (sprite.data[0] > 0) sprite.data[0]--;
  else SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `RunStoredCallbackWhenAffineAnimEnds` (battle_anim_mons.c:729). */
function _RunStoredCallbackWhenAffineAnimEnds(sprite: _VSprite): void {
  if (sprite.affineAnimEnded) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `GetBattlerSpriteSubpriority` (battle_anim_mons.c:2035, outside contest).
 *  Singles: GetBattlerPosition(b) = b → 0:30, 2:20, 1:40, otherwise 50. */
function _GetBattlerSpriteSubpriority(battler: number): number {
  const position = GetBattlerPosition(battler);
  if (position === 0) return 30;      // B_POSITION_PLAYER_LEFT
  else if (position === 2) return 20; // B_POSITION_PLAYER_RIGHT
  else if (position === 1) return 40; // B_POSITION_OPPONENT_LEFT
  return 50;                          // B_POSITION_OPPONENT_RIGHT
}

/** 1:1 `SetAverageBattlerPositions(battler, respectMonPicOffsets, *x, *y)`
 *  (battle_anim_mons.c:2289): average of battler + partner (itself outside
 *  doubles). C out-pointers → return {x, y}. */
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

/** 1:1 `SetGpuReg(reg, value)` via runtime (battle_anim_bug.ts:124 pattern). */
function _SetGpuReg(reg: number, value: number): void {
  _rt()?.SetGpuReg?.(reg, value & 0xFFFF);
}

/** 1:1 macro io_reg.h `BLDALPHA_BLEND(target1, target2)` = (target2 << 8) | target1. */
function _BLDALPHA_BLEND(target1: number, target2: number): number {
  return (target1 | (target2 << 8)) & 0xFFFF;
}

/** Mirror of `sprite->oam.tileNum += n`: bumps the live OAM tile + the bases
 *  (tileBase/sheetTileStart) — battle_anim_electric.ts:81 pattern. */
function _oamTileNumAdd(sprite: _VSprite, n: number): void {
  if (!n) return;
  const oam = _rt()?.gba?.oam?.[sprite.oamIndex ?? -1];
  if (oam && typeof oam.tileId === 'number') oam.tileId += n;
  if (typeof sprite.tileBase === 'number') sprite.tileBase += n;
  if (typeof sprite.sheetTileStart === 'number') sprite.sheetTileStart += n;
}

/** 1:1 `FreeSpriteOamMatrix(sprite)` (sprite.c): frees the affine matrix slot
 *  via rt.FreeOamMatrix (slot 0 = shared identity → never freed). */
function _FreeSpriteOamMatrix(sprite: _VSprite): void {
  const m = sprite.matrixNum ?? 0;
  if (m > 0) {
    FreeOamMatrix(m);
    sprite.matrixNum = 0;
  }
}

// SetGrayscaleOrOriginalPalette: moved into its mirror file
// battle_anim_mons.ts (battle_anim_mons.c.c:1374) — wave F73. Local alias kept.
import { SetGrayscaleOrOriginalPalette as _SetGrayscaleOrOriginalPalette } from './battle_anim_mons';

// ═════════════════════════════════════════════════════════════════════════════
// Callbacks 1:1 (order of the .c)
// ═════════════════════════════════════════════════════════════════════════════

/** 1:1 `AnimAngerMark` (battle_anim_effects_2.c:2283): anger mark placed
 *  on attacker/target (args[0]) at (±args[1], args[2]), clamp y ≥ 8, destroyed
 *  at the end of the affine anim. */
function AnimAngerMark(sprite: _VSprite): void {
  const args = _args();
  let battler: number;
  if (!args[0]) battler = _vItf().getAttacker?.() ?? 0;
  else battler = _vItf().getTarget?.() ?? 1;

  if (_GetBattlerSide(battler) === B_SIDE_OPPONENT) args[1] *= -1; // side mirror (in-place mutation 1:1)

  sprite.x = GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2) + args[1];
  sprite.y = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y_PIC_OFFSET) + args[2];
  if (sprite.y < 8) sprite.y = 8;

  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
}

/** 1:1 `AnimBlendThinRing` (battle_anim_effects_2.c:2553): thin blended ring —
 *  re-snaps args[0] in doubles (average positions) then delegates to AnimSpriteOnMonPos. */
function AnimBlendThinRing(sprite: _VSprite): void {
  const args = _args();
  let battler = 0;
  let x = 0;
  let r4: number;

  if ((args[2] | 0) === 0) battler = _vItf().getAttacker?.() ?? 0;
  else battler = _vItf().getTarget?.() ?? 1;

  r4 = (args[3] ^ 1) & 0xFF;
  if (_IsDoubleBattle() && _IsBattlerSpriteVisible(_BATTLE_PARTNER(battler))) {
    // DOUBLE branch (dead in singles — transcribed 1:1).
    const avg = _SetAverageBattlerPositions(battler, r4 !== 0); // C: &x, &y (y never re-read)
    x = avg.x;
    if (r4 === 0) r4 = GetBattlerSpriteCoord(battler, BATTLER_COORD_X);
    else r4 = GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2);

    if (_GetBattlerSide(battler) !== B_SIDE_PLAYER)
      args[0] -= (x - r4) - args[0]; // "This is weird." (decomp comment)
    else
      args[0] = x - r4;
  }

  sprite.callback = AnimSpriteOnMonPos as never;
  AnimSpriteOnMonPos(sprite as never);
}

/** 1:1 `AnimHyperVoiceRing_WaitEnd` (battle_anim_effects_2.c:2584). */
function AnimHyperVoiceRing_WaitEnd(sprite: _VSprite): void {
  if (AnimTranslateLinear(sprite as never)) {
    _FreeSpriteOamMatrix(sprite);
    _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimHyperVoiceRing` (battle_anim_effects_2.c:2593): translated ring
 *  battler1 → battler2 (direction reversed by args[5]); coords X/Y vs X_2/PIC_OFFSET
 *  depending on args[6]; subpriority below the sprite of the arriving battler. */
function AnimHyperVoiceRing(sprite: _VSprite): void {
  const args = _args();
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;
  let startX = 0;
  let startY = 0;
  let x = 0;
  let y = 0;
  let yCoordType: number;
  let battler1: number;
  let battler2: number;
  let xCoordType: number;

  if ((args[5] | 0) === 0) {
    battler1 = attacker;
    battler2 = target;
  } else {
    battler1 = target;
    battler2 = attacker;
  }

  if (!args[6]) {
    xCoordType = BATTLER_COORD_X;
    yCoordType = BATTLER_COORD_Y;
  } else {
    xCoordType = BATTLER_COORD_X_2;
    yCoordType = BATTLER_COORD_Y_PIC_OFFSET;
  }

  if (_GetBattlerSide(battler1) !== B_SIDE_PLAYER) {
    startX = (GetBattlerSpriteCoord(battler1, xCoordType) + args[0]) & 0xFFFF; // u16
    // C: gSprites[gBattlerSpriteIds[...]].subpriority — creation value
    // = GetBattlerSpriteSubpriority (see the soft debt at the top of the file).
    if (_IsBattlerSpriteVisible(_BATTLE_PARTNER(battler2)))
      sprite.subpriority = _GetBattlerSpriteSubpriority(_BATTLE_PARTNER(battler2)) - 1;
    else
      sprite.subpriority = _GetBattlerSpriteSubpriority(battler2) - 1;
  } else {
    startX = (GetBattlerSpriteCoord(battler1, xCoordType) - args[0]) & 0xFFFF; // u16
    // C doubles (partner visible): compares gSprites[..].x to choose ±1 —
    // dead branch in singles (_IsBattlerSpriteVisible=false) → C else:
    sprite.subpriority = _GetBattlerSpriteSubpriority(battler1) - 1;
  }

  startY = (GetBattlerSpriteCoord(battler1, yCoordType) + args[1]) & 0xFFFF; // u16
  if (!_IsContest() && _IsBattlerSpriteVisible(_BATTLE_PARTNER(battler2))) {
    const avg = _SetAverageBattlerPositions(battler2, (args[6] | 0) !== 0);
    x = avg.x;
    y = avg.y;
  } else {
    x = GetBattlerSpriteCoord(battler2, xCoordType);
    y = GetBattlerSpriteCoord(battler2, yCoordType);
  }

  if (_GetBattlerSide(battler2)) x += args[3];
  else x -= args[3];

  y += args[4];
  sprite.x = sprite.data[1] = startX;
  sprite.y = sprite.data[3] = startY;
  sprite.data[2] = x;
  sprite.data[4] = y;
  sprite.data[0] = args[0] | 0;
  sprite.invisible = false;
  InitAnimLinearTranslation(sprite as never);
  sprite.callback = AnimHyperVoiceRing_WaitEnd;
  AnimHyperVoiceRing_WaitEnd(sprite);
}

/** 1:1 `AnimUproarRing` (battle_anim_effects_2.c:2678): blends the palette
 *  THIN_RING (colors 1-15) with args[4]/args[5], affine anim 1, then
 *  delegates to AnimSpriteOnMonPos. */
function AnimUproarRing(sprite: _VSprite): void {
  const args = _args();
  let index = IndexOfSpritePaletteTag(ANIM_TAG_THIN_RING);
  if (index === 0xFF) index = IndexOfSpritePaletteTag('ANIM_TAG_THIN_RING');
  if (index !== 0xFF) {
    BlendPalette(OBJ_PLTT_ID(index) + 1, 15, args[5] | 0, args[4] | 0);
  }

  _StartSpriteAffineAnim(sprite, 1);
  sprite.callback = AnimSpriteOnMonPos as never;
  AnimSpriteOnMonPos(sprite as never);
}

/** 1:1 `AnimSoftBoiledEgg` (battle_anim_effects_2.c:2691): egg thrown in
 *  an arc from the attacker (vertical speed 0x380 decreasing, X drift
 *  ±160 fixed-point 8.8 depending on the side). data[7] = args[2] (variant). */
function AnimSoftBoiledEgg(sprite: _VSprite): void {
  const args = _args();
  const attacker = _vItf().getAttacker?.() ?? 0;
  InitSpritePosToAnimAttacker(sprite as never, false);
  const r1 = _GetBattlerSide(attacker) !== B_SIDE_PLAYER ? -160 : 160;
  sprite.data[0] = 0x380;
  sprite.data[1] = r1;
  sprite.data[7] = args[2] | 0;
  sprite.invisible = false;
  sprite.callback = AnimSoftBoiledEgg_Step1;
}

/** 1:1 `AnimSoftBoiledEgg_Step1` (battle_anim_effects_2.c:2702): rise then
 *  fall (data[0] -= 32/frame); on landing (y2 > 0) consolidates the
 *  position and starts affine anim 1 (squash). */
function AnimSoftBoiledEgg_Step1(sprite: _VSprite): void {
  const attacker = _vItf().getAttacker?.() ?? 0;
  sprite.y2 -= sprite.data[0] >> 8;
  sprite.x2 = sprite.data[1] >> 8;
  sprite.data[0] -= 32;
  const add = _GetBattlerSide(attacker) !== B_SIDE_PLAYER ? -160 : 160;
  sprite.data[1] += add;
  if (sprite.y2 > 0) {
    sprite.y += sprite.y2;
    sprite.x += sprite.x2;
    sprite.y2 = 0;
    sprite.x2 = 0;
    sprite.data[0] = 0;
    _StartSpriteAffineAnim(sprite, 1);
    sprite.callback = AnimSoftBoiledEgg_Step2;
  }
}

/** 1:1 `AnimSoftBoiledEgg_Step2` (battle_anim_effects_2.c:2722): waits 20
 *  frames then affine anim 2 (crack). */
function AnimSoftBoiledEgg_Step2(sprite: _VSprite): void {
  if (sprite.data[0]++ > 19) {
    _StartSpriteAffineAnim(sprite, 2);
    sprite.callback = AnimSoftBoiledEgg_Step3;
  }
}

/** 1:1 `AnimSoftBoiledEgg_Step3` (battle_anim_effects_2.c:2731): at the end of
 *  the affine, advances the gfx (tileNum += 16 or 32 depending on data[7]) → shell
 *  open; variant 0 fades out (Callback1), otherwise waits for Step4. */
function AnimSoftBoiledEgg_Step3(sprite: _VSprite): void {
  if (sprite.affineAnimEnded) {
    _StartSpriteAffineAnim(sprite, 1);
    sprite.data[0] = 0;
    if (sprite.data[7] === 0) {
      _oamTileNumAdd(sprite, 16);
      sprite.callback = AnimSoftBoiledEgg_Step3_Callback1;
    } else {
      _oamTileNumAdd(sprite, 32);
      sprite.callback = AnimSoftBoiledEgg_Step4;
    }
  }
}

/** 1:1 `AnimSoftBoiledEgg_Step3_Callback1` (battle_anim_effects_2.c:2750):
 *  rises 2px/frame for 9 frames, then arms the OBJ blend (BLDCNT TGT2_ALL). */
function AnimSoftBoiledEgg_Step3_Callback1(sprite: _VSprite): void {
  sprite.y2 -= 2;
  if (++sprite.data[0] === 9) {
    sprite.data[0] = 16;
    sprite.data[1] = 0;
    _SetGpuReg(REG_OFFSET_BLDCNT, BLDCNT_TGT2_ALL | BLDCNT_EFFECT_BLEND);
    _SetGpuReg(REG_OFFSET_BLDALPHA, _BLDALPHA_BLEND(sprite.data[0] & 0xFFFF, 0));
    sprite.callback = AnimSoftBoiledEgg_Step3_Callback2;
  }
}

/** 1:1 `AnimSoftBoiledEgg_Step3_Callback2` (battle_anim_effects_2.c:2763):
 *  fade-out 16→0 (1 step / 3 frames) then Step4. */
function AnimSoftBoiledEgg_Step3_Callback2(sprite: _VSprite): void {
  if (sprite.data[1]++ % 3 === 0) {
    sprite.data[0]--;
    _SetGpuReg(REG_OFFSET_BLDALPHA, _BLDALPHA_BLEND(sprite.data[0], 16 - sprite.data[0]));
    if (sprite.data[0] === 0) sprite.callback = AnimSoftBoiledEgg_Step4;
  }
}

/** 1:1 `AnimSoftBoiledEgg_Step4` (battle_anim_effects_2.c:2774): waits for the
 *  script to set gBattleAnimArgs[7] = -1 (setarg) → hides and destroys (variant 0
 *  first resets the blend regs to 0 via the callback). */
function AnimSoftBoiledEgg_Step4(sprite: _VSprite): void {
  if (((_args()[7] | 0) & 0xFFFF) === 0xFFFF) { // (u16)gBattleAnimArgs[7] == 0xFFFF
    sprite.invisible = true;
    if (sprite.data[7] === 0) sprite.callback = AnimSoftBoiledEgg_Step4_Callback;
    else sprite.callback = _destroyAnimSpriteCb;
  }
}

/** 1:1 `AnimSoftBoiledEgg_Step4_Callback` (battle_anim_effects_2.c:2786):
 *  resets BLDCNT/BLDALPHA to 0 then destroys. */
function AnimSoftBoiledEgg_Step4_Callback(sprite: _VSprite): void {
  _SetGpuReg(REG_OFFSET_BLDCNT, 0);
  _SetGpuReg(REG_OFFSET_BLDALPHA, 0);
  _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimMagentaHeart` (battle_anim_effects_2.c:3069): Charm heart —
 *  rises in fixed-point (data[2] -= 0x80) while oscillating Sin(±8), 60 frames. */
function AnimMagentaHeart(sprite: _VSprite): void {
  if (++sprite.data[0] === 1) {
    InitSpritePosToAnimAttacker(sprite as never, false);
    sprite.invisible = false;
  }

  sprite.x2 = Sin(sprite.data[1] & 0xFF, 8);
  sprite.y2 = sprite.data[2] >> 8;
  sprite.data[1] = (sprite.data[1] + 7) & 0xFF;
  sprite.data[2] -= 0x80;
  if (sprite.data[0] === 60) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimRedHeartProjectile` (battle_anim_effects_2.c:3175): Attract heart
 *  translated toward the target over 95 frames with Sin(14) undulation. */
function AnimRedHeartProjectile(sprite: _VSprite): void {
  const target = _vItf().getTarget?.() ?? 1;
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.data[0] = 95;
  sprite.data[1] = sprite.x;
  sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
  sprite.data[3] = sprite.y;
  sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.invisible = false;
  InitAnimLinearTranslation(sprite as never);
  sprite.callback = AnimRedHeartProjectile_Step;
}

/** 1:1 `AnimRedHeartProjectile_Step` (battle_anim_effects_2.c:3187). */
function AnimRedHeartProjectile_Step(sprite: _VSprite): void {
  if (!AnimTranslateLinear(sprite as never)) {
    sprite.y2 += Sin(sprite.data[5] & 0xFF, 14);
    sprite.data[5] = (sprite.data[5] + 4) & 0xFF;
  } else {
    _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimRedHeartRising` (battle_anim_effects_2.c:3222): heart that leaves the
 *  bottom of the screen (x = args[0]) after args[2] frames of waiting. */
function AnimRedHeartRising(sprite: _VSprite): void {
  const args = _args();
  sprite.x = args[0] | 0;
  sprite.y = DISPLAY_HEIGHT;
  sprite.data[0] = args[2] | 0;
  sprite.data[1] = args[1] | 0;
  sprite.invisible = false;
  sprite.callback = _WaitAnimForDuration;
  StoreSpriteCallbackInData6(sprite as never, AnimRedHeartRising_Step as never);
}

/** 1:1 `AnimRedHeartRising_Step` (battle_anim_effects_2.c:3232): rise
 *  fixed-point u16 (data[2] += speed) + Sin(4) wave; blinks below y=72,
 *  destroys below y=64. */
function AnimRedHeartRising_Step(sprite: _VSprite): void {
  sprite.data[2] = _toS16(sprite.data[2] + sprite.data[1]);
  sprite.y2 = -((sprite.data[2] & 0xFFFF) >> 8); // -((u16)data[2] >> 8)
  sprite.x2 = Sin(sprite.data[3] & 0xFF, 4);
  sprite.data[3] = (sprite.data[3] + 3) & 0xFF;
  const y = _toS16(sprite.y + sprite.y2); // s16 y
  if (y <= 72) {
    sprite.invisible = (sprite.data[3] % 2) !== 0;
    if (y <= 64) _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimOrbitFast` (battle_anim_effects_2.c:3415): Hidden Power orb in
 *  orbit around the attacker — args [grow/shrink period, initial phase]. */
function AnimOrbitFast(sprite: _VSprite): void {
  const args = _args();
  const attacker = _vItf().getAttacker?.() ?? 0;
  sprite.x = GetBattlerSpriteCoord(attacker, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(attacker, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.affineAnimPaused = true; // sprite->affineAnimPaused = 1
  sprite.data[0] = args[0] | 0;
  sprite.data[1] = args[1] | 0;
  sprite.data[7] = _GetBattlerSpriteSubpriority(attacker);
  sprite.invisible = false;
  sprite.callback = AnimOrbitFast_Step;
  AnimOrbitFast_Step(sprite);
}

/** 1:1 `AnimOrbitFast_Step` (battle_anim_effects_2.c:3427): Sin/Cos ellipse
 *  (8.8 radii in data[2]/data[3], s16 wrap 1:1), passes in front of/behind the mon
 *  depending on the phase; grow (case 0) then shrink (case 1); destroyed when the
 *  script sets args[7] = -1. */
function AnimOrbitFast_Step(sprite: _VSprite): void {
  if (sprite.data[1] >= 64 && sprite.data[1] <= 191) sprite.subpriority = sprite.data[7] + 1;
  else sprite.subpriority = sprite.data[7] - 1;

  sprite.x2 = Sin(sprite.data[1] & 0xFF, _toS16(sprite.data[2]) >> 8);
  sprite.y2 = Cos(sprite.data[1] & 0xFF, _toS16(sprite.data[3]) >> 8);
  sprite.data[1] = (sprite.data[1] + 9) & 0xFF;
  switch (sprite.data[5]) {
    case 1:
      sprite.data[2] = _toS16(sprite.data[2] - 0x400);
      sprite.data[3] = _toS16(sprite.data[3] - 0x100);
      if (++sprite.data[4] === sprite.data[0]) {
        sprite.data[5] = 2;
        return;
      }
      break;
    case 0:
      sprite.data[2] = _toS16(sprite.data[2] + 0x400);
      sprite.data[3] = _toS16(sprite.data[3] + 0x100);
      if (++sprite.data[4] === sprite.data[0]) {
        sprite.data[4] = 0;
        sprite.data[5] = 1;
      }
      break;
  }

  if (((_args()[7] | 0) & 0xFFFF) === 0xFFFF) // (u16)gBattleAnimArgs[7] == 0xFFFF
    _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimOrbitScatter` (battle_anim_effects_2.c:3466): ejects the orb according to
 *  its orbit position — arg 0 = initial phase (Hidden Power). */
function AnimOrbitScatter(sprite: _VSprite): void {
  const args = _args();
  const attacker = _vItf().getAttacker?.() ?? 0;
  sprite.x = GetBattlerSpriteCoord(attacker, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(attacker, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.data[0] = Sin(args[0] & 0xFF, 10);
  sprite.data[1] = Cos(args[0] & 0xFF, 7);
  sprite.invisible = false;
  sprite.callback = AnimOrbitScatter_Step;
}

/** 1:1 `AnimOrbitScatter_Step` (battle_anim_effects_2.c:3475): drift
 *  constant; the X test is u32 (x+x2+16 negative → wrap → destroy, 1:1). */
function AnimOrbitScatter_Step(sprite: _VSprite): void {
  sprite.x2 += sprite.data[0];
  sprite.y2 += sprite.data[1];
  if (((sprite.x + sprite.x2 + 16) >>> 0) > DISPLAY_WIDTH + 32
    || sprite.y + sprite.y2 > DISPLAY_HEIGHT || sprite.y + sprite.y2 < -16)
    _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimSpitUpOrb_Step` (battle_anim_effects_2.c:3484). */
function AnimSpitUpOrb_Step(sprite: _VSprite): void {
  sprite.x2 += sprite.data[0];
  sprite.y2 += sprite.data[1];
  if (sprite.data[3]++ >= sprite.data[2]) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimSpitUpOrb` (battle_anim_effects_2.c:3492): orb ejected from
 *  the attacker according to phase args[0], duration args[1]. */
function AnimSpitUpOrb(sprite: _VSprite): void {
  const args = _args();
  const attacker = _vItf().getAttacker?.() ?? 0;
  sprite.x = GetBattlerSpriteCoord(attacker, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(attacker, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.data[0] = Sin(args[0] & 0xFF, 10);
  sprite.data[1] = Cos(args[0] & 0xFF, 7);
  sprite.data[2] = args[1] | 0;
  sprite.invisible = false;
  sprite.callback = AnimSpitUpOrb_Step;
}

/** 1:1 `AnimEyeSparkle_Step` (battle_anim_effects_2.c:3502). */
function AnimEyeSparkle_Step(sprite: _VSprite): void {
  if (sprite.animEnded) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimEyeSparkle` (battle_anim_effects_2.c:3508): sparkle placed on
 *  the attacker, destroyed at the end of its table anim. */
function AnimEyeSparkle(sprite: _VSprite): void {
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.invisible = false;
  sprite.callback = AnimEyeSparkle_Step;
}

/** 1:1 `AnimAngel` (battle_anim_effects_2.c:3514): Sweet Kiss angel —
 *  Sin/Cos >> 8 float + slow descent, leftward drift after 90 frames,
 *  destroyed after 100. */
function AnimAngel(sprite: _VSprite): void {
  if (!sprite.data[0]) {
    const args = _args();
    sprite.x += args[0] | 0;
    sprite.y += args[1] | 0;
    sprite.invisible = false;
  }

  sprite.data[0]++;
  const var0 = (sprite.data[0] * 10) & 0xFF;
  sprite.x2 = Sin(var0, 80) >> 8;
  if (sprite.data[0] < 80)
    sprite.y2 = Math.trunc(sprite.data[0] / 2) + (Cos(var0, 80) >> 8);

  if (sprite.data[0] > 90) {
    sprite.data[2]++;
    sprite.x2 -= Math.trunc(sprite.data[2] / 2);
  }

  if (sprite.data[0] > 100) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimPinkHeart_Step` (battle_anim_effects_2.c:3539): heart fall
 *  (y2 = data[5]/2) with Sin(5) oscillation; blinks after 20, destroyed at 30. */
function AnimPinkHeart_Step(sprite: _VSprite): void {
  sprite.data[5]++;
  sprite.x2 = Sin(sprite.data[3] & 0xFF, 5);
  sprite.y2 = Math.trunc(sprite.data[5] / 2);
  sprite.data[3] = (sprite.data[3] + 3) & 0xFF;
  if (sprite.data[5] > 20) sprite.invisible = (sprite.data[5] % 2) !== 0;

  if (sprite.data[5] > 30) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimPinkHeart` (battle_anim_effects_2.c:3552): pink heart — X drift
 *  fixed-point (args[0]) + Sin(args[1]) wave until data[3] > 70, then
 *  consolidates the position and starts falling (_Step, phase Random2() % 180). */
function AnimPinkHeart(sprite: _VSprite): void {
  if (sprite.data[0] === 0) {
    const args = _args();
    sprite.data[1] = args[0] | 0;
    sprite.data[2] = args[1] | 0;
    sprite.data[0]++;
    sprite.invisible = false;
  } else {
    sprite.data[4] = _toS16(sprite.data[4] + sprite.data[1]);
    sprite.x2 = sprite.data[4] >> 8;
    sprite.y2 = Sin(sprite.data[3] & 0xFF, sprite.data[2]);
    sprite.data[3] = (sprite.data[3] + 3) & 0xFF;
    if (sprite.data[3] > 70) {
      sprite.callback = AnimPinkHeart_Step;
      sprite.x += sprite.x2;
      sprite.y += sprite.y2;
      sprite.x2 = 0;
      sprite.y2 = 0;
      sprite.data[3] = Random2() % 180;
    }
  }
}

/** 1:1 `AnimMovementWaves` (battle_anim_effects_2.c:3622): wave placed at
 *  ±32px of the battler (args[0]=target?, args[1]=side/anim, args[2]=repetitions) —
 *  replays its anim args[2] times then destroys itself. */
function AnimMovementWaves(sprite: _VSprite): void {
  const args = _args();
  if (!args[2]) {
    _vItf().DestroyAnimSprite?.(sprite);
  } else {
    if (!args[0]) {
      const attacker = _vItf().getAttacker?.() ?? 0;
      sprite.x = GetBattlerSpriteCoord(attacker, BATTLER_COORD_X_2);
      sprite.y = GetBattlerSpriteCoord(attacker, BATTLER_COORD_Y_PIC_OFFSET);
    } else {
      const target = _vItf().getTarget?.() ?? 1;
      sprite.x = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
      sprite.y = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET);
    }

    if (!args[1]) sprite.x += 32;
    else sprite.x -= 32;

    sprite.data[0] = args[2] | 0;
    sprite.data[1] = args[1] | 0;
    _StartSpriteAnim(sprite, sprite.data[1]);
    sprite.invisible = false;
    sprite.callback = AnimMovementWaves_Step;
  }
}

/** 1:1 `AnimMovementWaves_Step` (battle_anim_effects_2.c:3653). */
function AnimMovementWaves_Step(sprite: _VSprite): void {
  if (sprite.animEnded) {
    if (--sprite.data[0]) _StartSpriteAnim(sprite, sprite.data[1]);
    else _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimJaggedMusicNote` (battle_anim_effects_2.c:3678): jagged note
 *  of Uproar — position 13.3 fixed-point (x<<3), speed (args<<3)/8, gfx
 *  offset by args[3]*16 tiles; flies 16 frames. */
function AnimJaggedMusicNote(sprite: _VSprite): void {
  const args = _args();
  const battler = !args[0] ? (_vItf().getAttacker?.() ?? 0) : (_vItf().getTarget?.() ?? 1);

  if (_GetBattlerSide(battler) === B_SIDE_OPPONENT) args[1] *= -1; // side mirror (in-place mutation 1:1)

  sprite.x = GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2) + args[1];
  sprite.y = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y_PIC_OFFSET) + args[2];
  sprite.data[0] = 0;
  sprite.data[1] = _toS16((sprite.x & 0xFFFF) << 3); // (u16)x << 3 stored as s16
  sprite.data[2] = _toS16((sprite.y & 0xFFFF) << 3);
  sprite.data[3] = Math.trunc((args[1] << 3) / 8);
  sprite.data[4] = Math.trunc((args[2] << 3) / 8);

  _oamTileNumAdd(sprite, (args[3] | 0) * 16); // sprite->oam.tileNum += args[3] * 16
  sprite.invisible = false;
  sprite.callback = AnimJaggedMusicNote_Step;
}

/** 1:1 `AnimJaggedMusicNote_Step` (battle_anim_effects_2.c:3697). */
function AnimJaggedMusicNote_Step(sprite: _VSprite): void {
  sprite.data[1] = _toS16(sprite.data[1] + sprite.data[3]);
  sprite.data[2] = _toS16(sprite.data[2] + sprite.data[4]);
  sprite.x = sprite.data[1] >> 3;
  sprite.y = sprite.data[2] >> 3;
  if (++sprite.data[0] > 16) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimPerishSongMusicNote2` (battle_anim_effects_2.c:3707): note
 *  INVISIBLE that, at frame 120-args[0], switches its OBJ palette to grey levels
 *  grey (SetGrayscaleOrOriginalPalette) then destroys itself 80 frames later. */
function AnimPerishSongMusicNote2(sprite: _VSprite): void {
  if (!sprite.data[0]) {
    const args = _args();
    sprite.data[1] = 120 - (args[0] | 0);
    sprite.invisible = true;
  }

  if (++sprite.data[0] === sprite.data[1]) {
    // C : SetGrayscaleOrOriginalPalette(sprite->oam.paletteNum + 16, FALSE)
    const oam = _rt()?.gba?.oam?.[sprite.oamIndex ?? -1];
    if (oam && typeof oam.paletteBank === 'number')
      _SetGrayscaleOrOriginalPalette(oam.paletteBank + 16, false);
  }

  if (sprite.data[0] === sprite.data[1] + 80) _vItf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimPerishSongMusicNote` (battle_anim_effects_2.c:3722): Perish Song note —
 *  big ellipse Cos(100)/Sin(10) + Cos(4) tremor while
 *  descending (data[1] = frame/2) for 120 frames, then pause (Step1) and
 *  fall with bounces (Step2). */
function AnimPerishSongMusicNote(sprite: _VSprite): void {
  if (!sprite.data[0]) {
    const args = _args();
    sprite.x = 120;
    // C : (args[0] + ((u16)args[0] >> 31)) / 2 - 15 (compiler /2 idiom; (u16)x>>31 = 0)
    sprite.y = Math.trunc(((args[0] | 0) + ((args[0] & 0xFFFF) >>> 31)) / 2) - 15;

    _StartSpriteAnim(sprite, args[1] | 0);

    sprite.data[5] = 120;
    sprite.data[3] = args[2] | 0;
    sprite.invisible = false;
  }

  sprite.data[0]++;

  // C : (data[0] + ((u16)data[0] >> 31)) / 2 (same idiom)
  sprite.data[1] = Math.trunc((sprite.data[0] + ((sprite.data[0] & 0xFFFF) >>> 31)) / 2);
  let index = (sprite.data[0] * 3) + (sprite.data[3] & 0xFFFF); // + (u16)data[3]
  const var2 = 0xFF;
  sprite.data[6] = (sprite.data[6] + 10) & 0xFF;

  index &= var2;
  sprite.x2 = Cos(index, 100);

  sprite.y2 = sprite.data[1] + Sin(index, 10) + Cos(sprite.data[6], 4);

  if (sprite.data[0] > sprite.data[5]) {
    sprite.callback = AnimPerishSongMusicNote_Step1;

    sprite.data[0] = 0;
    SetSpritePrimaryCoordsFromSecondaryCoords(sprite as never);
    sprite.data[2] = 5;
    sprite.data[4] = 0;
    sprite.data[3] = 0;

    _StartSpriteAffineAnim(sprite, 1);
  }
}

/** 1:1 `AnimPerishSongMusicNote_Step1` (battle_anim_effects_2.c:3764). */
function AnimPerishSongMusicNote_Step1(sprite: _VSprite): void {
  if (++sprite.data[0] > 10) {
    sprite.data[0] = 0;
    sprite.callback = AnimPerishSongMusicNote_Step2;
  }
}

/** 1:1 `AnimPerishSongMusicNote_Step2` (battle_anim_effects_2.c:3773): fall
 *  accelerated (data[2]++) with bounces (data[2] = data[4]-5 when y2 > 48);
 *  after 4 bounces → destroy. */
function AnimPerishSongMusicNote_Step2(sprite: _VSprite): void {
  sprite.data[3] += sprite.data[2];
  sprite.y2 = sprite.data[3];

  sprite.data[2]++;

  if (sprite.data[3] > 48 && sprite.data[2] > 0) {
    sprite.data[2] = sprite.data[4] - 5;
    sprite.data[4]++;
  }

  if (sprite.data[4] > 3) {
    sprite.invisible = (sprite.data[2] % 2) !== 0;
    _vItf().DestroyAnimSprite?.(sprite);
    // C: DestroySprite memsets the sprite → data[4]=0 → the `if (data[4] == 4)
    // DestroyAnimSprite` that follows in the .c NEVER fires again (transcribed as return).
    return;
  }

  if (sprite.data[4] === 4) {
    _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimGuardRing` (battle_anim_effects_2.c:3798): Safeguard ring placed
 *  under the attacker (y+40) rising 72px in 13 frames then destroys itself
 *  (doubles: average position + affine anim 1, dead branch in singles). */
function AnimGuardRing(sprite: _VSprite): void {
  const attacker = _vItf().getAttacker?.() ?? 0;
  if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0 && _IsBattlerSpriteVisible(_BATTLE_PARTNER(attacker))) {
    const avg = _SetAverageBattlerPositions(attacker, false); // C : &sprite->x, &sprite->y
    sprite.x = avg.x;
    sprite.y = avg.y;
    sprite.y += 40;

    _StartSpriteAffineAnim(sprite, 1);
  } else {
    sprite.x = GetBattlerSpriteCoord(attacker, BATTLER_COORD_X);
    sprite.y = GetBattlerSpriteCoord(attacker, BATTLER_COORD_Y) + 40;
  }

  sprite.data[0] = 13;
  sprite.data[2] = sprite.x;
  sprite.data[4] = sprite.y - 72;

  sprite.invisible = false;
  sprite.callback = StartAnimLinearTranslation as never;
  StoreSpriteCallbackInData6(sprite as never, _destroyAnimSpriteCb as never);
}

// ═════════════════════════════════════════════════════════════════════════════
// Registration by exact C name (generated templates → bridge).
// ═════════════════════════════════════════════════════════════════════════════
registerAnimCallbacks({
  AnimVibrateBattlerBack: AnimVibrateBattlerBack as never,
  AnimMovingClamp: AnimMovingClamp as never,
  AnimVoidLines: AnimVoidLines as never,
  AnimAngerMark: AnimAngerMark as never,
  AnimBlendThinRing: AnimBlendThinRing as never,
  AnimHyperVoiceRing: AnimHyperVoiceRing as never,
  AnimUproarRing: AnimUproarRing as never,
  AnimSoftBoiledEgg: AnimSoftBoiledEgg as never,
  AnimMagentaHeart: AnimMagentaHeart as never,
  AnimRedHeartProjectile: AnimRedHeartProjectile as never,
  AnimRedHeartRising: AnimRedHeartRising as never,
  AnimOrbitFast: AnimOrbitFast as never,
  AnimOrbitScatter: AnimOrbitScatter as never,
  AnimSpitUpOrb: AnimSpitUpOrb as never,
  AnimEyeSparkle: AnimEyeSparkle as never,
  AnimAngel: AnimAngel as never,
  AnimPinkHeart: AnimPinkHeart as never,
  AnimMovementWaves: AnimMovementWaves as never,
  AnimJaggedMusicNote: AnimJaggedMusicNote as never,
  AnimPerishSongMusicNote: AnimPerishSongMusicNote as never,
  AnimPerishSongMusicNote2: AnimPerishSongMusicNote2 as never,
  AnimGuardRing: AnimGuardRing as never,
});

// ════════════════════════════════════════════════════════════════════════════
// WAVE "orbs" (goal 2026-06-11) — AnimBreathPuff (battle_anim_effects_2.c:2255).
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 `AnimBreathPuff` (battle_anim_effects_2.c:2255): small breath puff of the mon
 *  (Swagger/Bulk Up). Player side: anim 0, X_2+32, speed +64; opponent
 *  side: anim 1, X_2−32, −64. 52 frames of fixed-point translation
 *  (TranslateSpriteLinearFixedPoint) → DestroyAnimSprite. No args. */
function AnimBreathPuff(sprite: _VSprite): void {
  const atk = _vItf().getAttacker?.() ?? 0;
  if (_GetBattlerSide(atk) === B_SIDE_PLAYER) {
    _StartSpriteAnim(sprite, 0);
    sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) + 32;
    sprite.data[1] = 64;
  } else {
    _StartSpriteAnim(sprite, 1);
    sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) - 32;
    sprite.data[1] = -64;
  }

  sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.invisible = false;
  sprite.data[0] = 52;
  sprite.data[2] = 0;
  sprite.data[3] = 0;
  sprite.data[4] = 0;
  StoreSpriteCallbackInData6(sprite as never, _destroyAnimSpriteCb as never);
  sprite.callback = TranslateSpriteLinearFixedPoint as never;
}

registerAnimCallbacks({
  AnimVibrateBattlerBack: AnimVibrateBattlerBack as never,
  AnimMovingClamp: AnimMovingClamp as never,
  AnimVoidLines: AnimVoidLines as never, AnimBreathPuff: AnimBreathPuff as never });

// ════════════════════════════════════════════════════════════════════════════
// WAVE PAY DAY / BULLET SEED / HEAL BELL (2026-06-11, append-only):
// AnimCoinThrow (:1778), AnimFallingCoin (+_Step :1801/:1808), AnimBulletSeed
// (+_Step1/_Step2 :1826/:1837/:1859), AnimHealBellMusicNote (:3055,
// +_SetMusicNotePalette :3048 + sMusicNotePaletteTagsTable :885).
// ════════════════════════════════════════════════════════════════════════════
import { AnimTranslateLinear_WithFollowup, TrySetSpriteRotScale } from './battle_anim_mons';

/** 1:1 BIOS `ArcTan2` + `ArcTan2Neg` (battle_anim_mons.c:1368) — same formula
 *  as in battle_anim_effects_1b.ts:99 / battle_anim_effects_3.ts:351. */
function _ArcTan2Neg(x: number, y: number): number {
  const a = ((Math.atan2(y, x) / (2 * Math.PI)) * 65536) | 0;
  return (-a) & 0xFFFF;
}

/** 1:1 `InitAnimLinearTranslationWithSpeed` (battle_anim_mons.c:1155):
 *  data[0] = SPEED → converted to a duration ((|Δx|<<8)/speed), then chains
 *  standard linear 8.8. */
function _InitAnimLinearTranslationWithSpeed(sprite: _VSprite): void {
  const v1 = Math.abs(_toS16(sprite.data[2]) - _toS16(sprite.data[1])) << 8;
  sprite.data[0] = Math.trunc(v1 / _toS16(sprite.data[0]));
  InitAnimLinearTranslation(sprite as never);
}

/** 1:1 `InitAnimLinearTranslationWithSpeedAndPos` (battle_anim_mons.c:1162). */
function _InitAnimLinearTranslationWithSpeedAndPos(sprite: _VSprite): void {
  sprite.data[1] = sprite.x;
  sprite.data[3] = sprite.y;
  _InitAnimLinearTranslationWithSpeed(sprite);
  sprite.callback = AnimTranslateLinear_WithFollowup as never;
  AnimTranslateLinear_WithFollowup(sprite as never);
}

/** 1:1 `PlaySE12WithPanning` — routes to the runtime SE (pattern
 *  battle_anim_effects_3.ts:360); the pan (BattleAnimAdjustPanning) is ignored
 *  by the __PlaySE wrapper. */
function _PlaySE12WithPanning(songId: number, _pan: number): void {
  (globalThis as { __PlaySE?: (id: number) => void }).__PlaySE?.(songId);
}
const SE_M_HORN_ATTACK = 166;       // include/constants/songs.h:173
const SOUND_PAN_TARGET_E2 = 63;     // include/battle_anim.h

/** 1:1 `AnimCoinThrow` (battle_anim_effects_2.c:1778): the Pay Day coin —
 *  leaves the attacker (args [x, y, tgtXOff(side mirror), tgtYOff, speed]),
 *  rotation set toward the target (ArcTan2Neg + 0xC000), translation at constant
 *  speed (InitAnimLinearTranslationWithSpeedAndPos) → destroy. */
function AnimCoinThrow(sprite: _VSprite): void {
  const args = _args();
  const attacker = _vItf().getAttacker?.() ?? 0;
  const target = _vItf().getTarget?.() ?? 1;
  InitSpritePosToAnimAttacker(sprite as never, true);
  let r6 = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
  const r7 = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET) + (args[3] | 0);
  let arg2 = args[2] | 0;
  if (_GetBattlerSide(attacker) !== B_SIDE_PLAYER) arg2 = -arg2; // C: gBattleAnimArgs[2] = -gBattleAnimArgs[2]
  r6 += arg2;
  const rot = (_ArcTan2Neg(r6 - sprite.x, r7 - sprite.y) + 0xC000) & 0xFFFF; // var += 0xC000
  const sid = (sprite as { spriteId?: number }).spriteId;
  if (sid !== undefined) TrySetSpriteRotScale(sid, false, 0x100, 0x100, rot);
  sprite.invisible = false;
  sprite.data[0] = args[4] | 0;
  sprite.data[2] = r6;
  sprite.data[4] = r7;
  sprite.callback = _InitAnimLinearTranslationWithSpeedAndPos;
  StoreSpriteCallbackInData6(sprite as never, _destroyAnimSpriteCb as never);
}

/** 1:1 `AnimFallingCoin` (battle_anim_effects_2.c:1801): coin falling back —
 *  X drift 0.5px/frame (player-side mirror) + 2 Sin bounces of amplitude
 *  halved → destroy. */
function AnimFallingCoin(sprite: _VSprite): void {
  sprite.data[2] = -16;
  sprite.y += 8;
  sprite.invisible = false;
  sprite.callback = _AnimFallingCoin_Step;
}
/** 1:1 `AnimFallingCoin_Step` (:1808). */
function _AnimFallingCoin_Step(sprite: _VSprite): void {
  sprite.data[0] = _toS16(sprite.data[0] + 0x80);
  sprite.x2 = sprite.data[0] >> 8;
  if (_GetBattlerSide(_vItf().getAttacker?.() ?? 0) === B_SIDE_PLAYER)
    sprite.x2 = -sprite.x2;
  sprite.y2 = Sin(sprite.data[1] & 0xFF, sprite.data[2]);
  sprite.data[1] += 5;
  if (sprite.data[1] > 126) {
    sprite.data[1] = 0;
    sprite.data[2] = Math.trunc(sprite.data[2] / 2); // s16 /= 2 (C truncation)
    if (++sprite.data[3] === 2) _vItf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimBulletSeed` (battle_anim_effects_2.c:1826): Bullet Seed seed —
 *  attacker→target translation over 20 frames (affine paused during the flight),
 *  then a random bounce (_Step1). */
function AnimBulletSeed(sprite: _VSprite): void {
  const target = _vItf().getTarget?.() ?? 1;
  InitSpritePosToAnimAttacker(sprite as never, true);
  sprite.invisible = false;
  sprite.data[0] = 20;
  sprite.data[2] = GetBattlerSpriteCoord(target, BATTLER_COORD_X_2);
  sprite.data[4] = GetBattlerSpriteCoord(target, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.callback = StartAnimLinearTranslation as never;
  sprite.affineAnimPaused = true; // C: sprite->affineAnimPaused = 1
  StoreSpriteCallbackInData6(sprite as never, _AnimBulletSeed_Step1 as never);
}
/** 1:1 `AnimBulletSeed_Step1` (:1837): horn SE + resets the position, zeroes
 *  data[0..7] (C: ptr[i-7]=0 on &data[7]), draws the amplitude data[6] =
 *  -12-(rand&7) and the speed data[7] = (rand%0xA0)+0xA0 (bit 0 = direction),
 *  restarts the affine. */
function _AnimBulletSeed_Step1(sprite: _VSprite): void {
  _PlaySE12WithPanning(SE_M_HORN_ATTACK, SOUND_PAN_TARGET_E2); // C: BattleAnimAdjustPanning(SOUND_PAN_TARGET)
  sprite.x += sprite.x2;
  sprite.y += sprite.y2;
  sprite.y2 = 0;
  sprite.x2 = 0;
  for (let i = 0; i < 8; i++) sprite.data[i] = 0;
  let rand = Random2();
  sprite.data[6] = _toS16(0xFFF4 - (rand & 7));
  rand = Random2();
  sprite.data[7] = (rand % 0xA0) + 0xA0;
  sprite.callback = _AnimBulletSeed_Step2;
  sprite.affineAnimPaused = false;
}
/** 1:1 `AnimBulletSeed_Step2` (:1859): horizontal 8.8 zigzag (bit 0 of data[7]
 *  = direction) + Sin arc (amplitude data[6] negative); destroy after
 *  one arc (data[3] == 1). */
function _AnimBulletSeed_Step2(sprite: _VSprite): void {
  sprite.data[0] = _toS16(sprite.data[0] + sprite.data[7]);
  sprite.x2 = sprite.data[0] >> 8;
  if (sprite.data[7] & 1) sprite.x2 = -sprite.x2;
  sprite.y2 = Sin(sprite.data[1] & 0xFF, sprite.data[6]);
  sprite.data[1] += 8;
  if (sprite.data[1] > 126) {
    sprite.data[1] = 0;
    sprite.data[2] = Math.trunc(sprite.data[2] / 2); // s16 /= 2 (C truncation)
    if (++sprite.data[3] === 1) _vItf().DestroyAnimSprite?.(sprite);
  }
}

// 1:1 `sMusicNotePaletteTagsTable` (battle_anim_effects_2.c:885) :
// [ANIM_TAG_MUSIC_NOTES_2, ANIM_SPRITES_START-1, ANIM_SPRITES_START-2] — the
// last 2 tags = palettes loaded by AnimTask_LoadMusicNotesPals
// (PORTED, wave F35 multipal — see end of file).
const ANIM_TAG_MUSIC_NOTES_2 = 10206; // ANIM_SPRITES_START + 206
const sMusicNotePaletteTagsTable: ReadonlyArray<number> = [ANIM_TAG_MUSIC_NOTES_2, 9999, 9998];

/** 1:1 `SetMusicNotePalette` (battle_anim_effects_2.c:3048): frame (tileNum +=
 *  32 if b odd, + a<<2) and palette (tag sMusicNotePaletteTagsTable[b>>1]).
 *  The 9999/9998 tags are loaded by AnimTask_LoadMusicNotesPals (F35). */
function _SetMusicNotePalette(sprite: _VSprite, a: number, b: number): void {
  const tile = (b & 1) ? 32 : 0;
  _oamTileNumAdd(sprite, tile + (a << 2));
  let index = IndexOfSpritePaletteTag(sMusicNotePaletteTagsTable[b >> 1]);
  if (index === 0xFF && (b >> 1) === 0) index = IndexOfSpritePaletteTag('ANIM_TAG_MUSIC_NOTES_2');
  if (index !== 0xFF) {
    const oam = _rt()?.gba?.oam?.[sprite.oamIndex ?? -1];
    if (oam) oam.paletteBank = index & 0xF;
  }
}

/** 1:1 `AnimHealBellMusicNote` (battle_anim_effects_2.c:3055): Heal Bell note —
 *  Bell — leaves the attacker (args [x, y, tgtXOff(side mirror), tgtYOff,
 *  duration, frame a, palette b]), linear translation → destroy. */
function AnimHealBellMusicNote(sprite: _VSprite): void {
  const args = _args();
  const attacker = _vItf().getAttacker?.() ?? 0;
  InitSpritePosToAnimAttacker(sprite as never, false);
  let arg2 = args[2] | 0;
  if (_GetBattlerSide(attacker) !== B_SIDE_PLAYER) arg2 = -arg2; // C: gBattleAnimArgs[2] = -gBattleAnimArgs[2]
  sprite.invisible = false;
  sprite.data[0] = args[4] | 0;
  sprite.data[2] = GetBattlerSpriteCoord(attacker, BATTLER_COORD_X) + arg2;
  sprite.data[4] = GetBattlerSpriteCoord(attacker, BATTLER_COORD_Y) + (args[3] | 0);
  sprite.callback = StartAnimLinearTranslation as never;
  StoreSpriteCallbackInData6(sprite as never, _destroyAnimSpriteCb as never);
  _SetMusicNotePalette(sprite, args[5] | 0, args[6] | 0);
}

registerAnimCallbacks({
  AnimVibrateBattlerBack: AnimVibrateBattlerBack as never,
  AnimMovingClamp: AnimMovingClamp as never,
  AnimVoidLines: AnimVoidLines as never,
  AnimCoinThrow: AnimCoinThrow as never,
  AnimFallingCoin: AnimFallingCoin as never,
  AnimBulletSeed: AnimBulletSeed as never,
  AnimHealBellMusicNote: AnimHealBellMusicNote as never,
});

// ════════════════════════════════════════════════════════════════════════════
// AnimParticleBurst (battle_anim_effects_2.c:3200, PUBLIC in the .c) —
// gRedHeartBurstSpriteTemplate (Attract) + sUnusedStarBurstSpriteTemplate.
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 `AnimParticleBurst` (battle_anim_effects_2.c:3200): ejected particle —
 *  X fixed-point drift (data[4] s16, >>8) + Sin(data[3], args[1]) wave in Y;
 *  sparkles (invisible = data[3] % 2) after data[3] > 100, destroy at > 120.
 *  args [speedX (8.8), wave amplitude]. data[0] = init latch (1st tick). */
function AnimParticleBurst(sprite: _VSprite): void {
  if (sprite.data[0] === 0) {
    sprite.data[1] = _args()[0] | 0;
    sprite.data[2] = _args()[1] | 0;
    sprite.invisible = false; // visible setup (repo pattern — the C does not touch it)
    sprite.data[0]++;
  } else {
    sprite.data[4] = _toS16(sprite.data[4] + sprite.data[1]); // s16 += s16 (wrap 1:1)
    sprite.x2 = sprite.data[4] >> 8;
    sprite.y2 = Sin(sprite.data[3] & 0xFF, sprite.data[2]);
    sprite.data[3] = (sprite.data[3] + 3) & 0xFF;
    if (sprite.data[3] > 100)
      sprite.invisible = (sprite.data[3] % 2) !== 0;

    if (sprite.data[3] > 120)
      _vItf().DestroyAnimSprite?.(sprite);
  }
}

registerAnimCallbacks({
  AnimVibrateBattlerBack: AnimVibrateBattlerBack as never,
  AnimMovingClamp: AnimMovingClamp as never,
  AnimVoidLines: AnimVoidLines as never, AnimParticleBurst: AnimParticleBurst as never });

// ─── AnimTask_Splash 1:1 (battle_anim_effects_2.c.c:2161-2231) — the Wailord counter ! ──
// The mon squashes/bounces N times (args: battler, count). Affine per task-data
// (PrepareAffineAnimInTaskData) + progressive y2 rise then return.
import {
  PrepareAffineAnimInTaskData as _spPrep, RunAffineAnimFromTaskData as _spRun,
} from './battle_anim_mons';
import { BATTLE_ANIM_AFFINE_ANIMS as _spTables } from './engine/decomp-data/auto/src/battle-anim-sprites';

type _SpTask = { taskId: number; data: number[]; func?: unknown };
function _spItf2(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
// 1:1 local GetAnimBattlerSpriteId (the surface stub returns -1 — mon_movement pattern)
function _spBattlerSpriteId(animBattler: number): number {
  const itf = _spItf2();
  const b = animBattler === 0 ? (itf.getAttacker?.() ?? 0) : animBattler === 1 ? (itf.getTarget?.() ?? 1) : -1;
  if (b < 0) return 0xFF;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  return co?.getBattlerMonSpriteId?.(b) ?? 0xFF;
}
function AnimTask_Splash(task: _SpTask): void {
  const itf = _spItf2();
  const args = itf.getArgs?.() ?? [0, 0];
  if (!args[1]) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
  const spriteId = _spBattlerSpriteId(args[0]);
  if (spriteId === 0xFF) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
  task.data[0] = spriteId;
  task.data[1] = 0;
  task.data[2] = args[1];
  task.data[3] = 0;
  task.data[4] = 0;
  _spPrep(task, spriteId, (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['gSplashEffectAffineAnimCmds']);
  task.func = AnimTask_Splash_Step;
  AnimTask_Splash_Step(task);
}
function AnimTask_Splash_Step(task: _SpTask): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites: Array<{ y2: number } | undefined> } | undefined;
  const sprite = rt?.gSprites?.[task.data[0]];
  if (!sprite) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  switch (task.data[1]) {
    case 0:
      _spRun(task);
      task.data[4] += 3;
      sprite.y2 += task.data[4];
      if (++task.data[3] > 7) { task.data[3] = 0; task.data[1]++; }
      break;
    case 1:
      _spRun(task);
      sprite.y2 += task.data[4];
      if (++task.data[3] > 7) { task.data[3] = 0; task.data[1]++; }
      break;
    case 2:
      if (task.data[4] !== 0) { sprite.y2 -= 2; task.data[4] -= 2; }
      else task.data[1]++;
      break;
    case 3:
      if (!_spRun(task)) {
        if (--task.data[2] === 0) {
          sprite.y2 = 0;
          _spItf2().DestroyAnimVisualTask?.(task.taskId);
        } else {
          _spPrep(task, task.data[0], (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['gSplashEffectAffineAnimCmds']);
          task.data[1] = 0;
        }
      }
      break;
  }
}
import { registerAnimTasks as _regTasks } from './engine/battle/battle-anim-registry';
/** 1:1 `AnimTask_GrowAndShrink` (battle_anim_effects_2.c.c — Swords Dance/Howl…, 2 hits):
 *  the attacker grows then returns (task-data affine table). */
function AnimTask_GrowAndShrink(task: _SpTask): void {
  const spriteId = _spBattlerSpriteId(0 /* ANIM_ATTACKER */);
  if (spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  _spPrep(task, spriteId, (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['gGrowAndShrinkAffineAnimCmds']);
  task.func = AnimTask_GrowAndShrink_Step;
}
function AnimTask_GrowAndShrink_Step(task: _SpTask): void {
  if (!_spRun(task)) _spItf2().DestroyAnimVisualTask?.(task.taskId);
}
/** 1:1 `AnimTask_StretchTargetUp`/`StretchAttackerUp` (battle_anim_effects_2.c.c, 3+1 hits):
 *  the mon stretches upward (affine table) while shaking x2 ±4. */
function _StretchUp(task: _SpTask, animBattler: number): void {
  const spriteId = _spBattlerSpriteId(animBattler);
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x2: number; y2: number } | undefined> } | undefined;
  const sp = rt?.gSprites?.[spriteId];
  if (!sp || spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  if (++task.data[0] === 1) {
    _spPrep(task, spriteId, (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['sAffineAnims_StretchBattlerUp']);
    sp.x2 = 4;
  } else {
    sp.x2 = -sp.x2;
    if (!_spRun(task)) {
      sp.x2 = 0;
      sp.y2 = 0;
      _spItf2().DestroyAnimVisualTask?.(task.taskId);
    }
  }
}
function AnimTask_StretchTargetUp(task: _SpTask): void { _StretchUp(task, 1); }
function AnimTask_StretchAttackerUp(task: _SpTask): void { _StretchUp(task, 0); }
/** 1:1 `AnimTask_UproarDistortion` (battle_anim_effects_2.c.c, 3 hits): distortion
 *  oscillating rot-scale of the mon (8 steps). */
function AnimTask_UproarDistortion(task: _SpTask): void {
  const spriteId = _spBattlerSpriteId(0);
  if (spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  _spPrep(task, spriteId, (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['sAffineAnims_UproarDistortion'] ?? (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['gUproarAffineAnimCmds']);
  task.func = AnimTask_UproarDistortion_Step;
}
function AnimTask_UproarDistortion_Step(task: _SpTask): void {
  if (!_spRun(task)) _spItf2().DestroyAnimVisualTask?.(task.taskId);
}
/** 1:1 `AnimTask_ThrashMoveMonHorizontal` (battle_anim_effects_2.c.c:2304 — Thrash):
 *  affine table gThrashMoveMonAffineAnimCmds. */
function AnimTask_ThrashMoveMonHorizontal(task: _SpTask): void {
  const spriteId = _spBattlerSpriteId(0);
  if (spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  task.data[0] = spriteId;
  task.data[1] = 0;
  _spPrep(task, spriteId, (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['gThrashMoveMonAffineAnimCmds']);
  task.func = AnimTask_ThrashMoveMonHorizontal_Step;
}
function AnimTask_ThrashMoveMonHorizontal_Step(task: _SpTask): void {
  if (!_spRun(task)) _spItf2().DestroyAnimVisualTask?.(task.taskId);
}
/** 1:1 `AnimTask_ThrashMoveMonVertical` : zigzag x ±4 (3 phases ×3 reps) +
 *  y bob ±2 every 3 frames. WARNING: modifies the mon's ABSOLUTE x/y (1:1). */
function AnimTask_ThrashMoveMonVertical(task: _SpTask): void {
  const spriteId = _spBattlerSpriteId(0);
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x: number; y: number } | undefined> } | undefined;
  const sp = rt?.gSprites?.[spriteId];
  if (!sp || spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  task.data[0] = spriteId;
  task.data[1] = 0;
  task.data[2] = 4;
  task.data[3] = 7;
  task.data[4] = 3;
  task.data[5] = sp.x;
  task.data[6] = sp.y;
  task.data[7] = 0;
  task.data[8] = 0;
  task.data[9] = 2;
  const itf = _spItf2() as { getAttacker?: () => number };
  if (((itf.getAttacker?.() ?? 0) & 1) === 1) task.data[2] *= -1;
  task.func = AnimTask_ThrashMoveMonVertical_Step;
}
function AnimTask_ThrashMoveMonVertical_Step(task: _SpTask): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x: number; y: number } | undefined> } | undefined;
  const sp = rt?.gSprites?.[task.data[0]];
  if (!sp) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  if (++task.data[7] > 2) {
    task.data[7] = 0;
    task.data[8]++;
    if (task.data[8] & 1) sp.y += task.data[9];
    else sp.y -= task.data[9];
  }
  switch (task.data[1]) {
    case 0:
      sp.x += task.data[2];
      if (--task.data[3] === 0) { task.data[3] = 14; task.data[1] = 1; }
      break;
    case 1:
      sp.x -= task.data[2];
      if (--task.data[3] === 0) { task.data[3] = 7; task.data[1] = 2; }
      break;
    case 2:
      sp.x += task.data[2];
      if (--task.data[3] === 0) {
        if (--task.data[4] !== 0) { task.data[3] = 7; task.data[1] = 0; }
        else {
          if ((task.data[8] & 1) !== 0) sp.y -= task.data[9];
          _spItf2().DestroyAnimVisualTask?.(task.taskId);
        }
      }
      break;
  }
}
/** 1:1 `AnimTask_Withdraw` (battle_anim_effects_2.c.c, 1 hit): rotation switch ±0xB0/f
 *  up to 0xF20, 30f pause, return. */
function AnimTask_Withdraw(task: _SpTask): void {
  const spriteId = _spBattlerSpriteId(0);
  if (spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  const mons = (globalThis as Record<string, unknown>).__battleAnimMons as { PrepareBattlerSpriteForRotScale?: (id: number, m: number) => void } | undefined;
  mons?.PrepareBattlerSpriteForRotScale?.(spriteId, 0);
  task.data[15] = spriteId;
  task.data[0] = 0; task.data[1] = 0; task.data[3] = 0;
  task.func = AnimTask_Withdraw_Step;
}
function AnimTask_Withdraw_Step(task: _SpTask): void {
  const itf = _spItf2() as { getAttacker?: () => number; DestroyAnimVisualTask?: (id: number) => void };
  const spriteId = task.data[15];
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ y2: number } | undefined> } | undefined;
  const sp = rt?.gSprites?.[spriteId];
  if (!sp) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
  const mons = (globalThis as Record<string, unknown>).__battleAnimMons as { SetSpriteRotScale?: (id: number, x: number, y: number, r: number) => void; ResetSpriteRotScale?: (id: number) => void } | undefined;
  const side = ((itf.getAttacker?.() ?? 0) & 1) === 0;
  const rotation = side ? -task.data[0] : task.data[0];
  mons?.SetSpriteRotScale?.(spriteId, 0x100, 0x100, rotation & 0xFFFF);
  if (task.data[1] === 0) {
    task.data[0] += 0xB0;
    sp.y2++;
  } else if (task.data[1] === 1) {
    if (++task.data[3] === 30) task.data[1] = 2;
    return;
  } else {
    task.data[0] -= 0xB0;
    sp.y2--;
  }
  if (task.data[0] === 0xF20 || task.data[0] === 0) {
    if (task.data[1] === 2) {
      mons?.ResetSpriteRotScale?.(spriteId);
      itf.DestroyAnimVisualTask?.(task.taskId);
    } else {
      task.data[1] = 1;
    }
  }
}
/** 1:1 `AnimTask_ScaryFace` (battle_anim_effects_2.c.c:3326, 2 hits): the giant face on
 *  BG1 (blend BLDCNT TGT1_BG1, alpha 0→16→0) — tilemap depending on the target side. */
import {
  GetBattleAnimBg1Data as _sfBgData, AnimLoadCompressedBgGfx as _sfLoadGfx,
  AnimLoadCompressedBgTilemap as _sfLoadMap, LoadAnimBgPalette as _sfLoadPal,
  ClearBattleAnimBg as _sfClear,
} from './battle_anim';
function AnimTask_ScaryFace(task: _SpTask): void {
  const itf = _spItf2() as { getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void };
  const rt = (globalThis as Record<string, unknown>).__rt as { SetGpuReg?: (r: number, v: number) => void } | undefined;
  rt?.SetGpuReg?.(0x50, 0x3F40 | 0x02); // BLDCNT = TGT2_ALL|EFFECT_BLEND|TGT1_BG1
  rt?.SetGpuReg?.(0x52, 16 << 8);       // BLDALPHA (0,16)
  const g = globalThis as Record<string, unknown>;
  g.gBattle_BG1_X = 0;
  g.gBattle_BG1_Y = 0;
  const animBg = _sfBgData();
  const tgt = itf.getTarget?.() ?? 1;
  if ((tgt & 1) === 1) _sfLoadMap(animBg.bgId, 'gBattleAnimBgTilemap_ScaryFacePlayer');
  else _sfLoadMap(animBg.bgId, 'gBattleAnimBgTilemap_ScaryFaceOpponent');
  _sfLoadGfx(animBg.bgId, 'gBattleAnimBgImage_ScaryFace', animBg.tilesOffset);
  _sfLoadPal('gBattleAnimBgPalette_ScaryFace', animBg.paletteId);
  task.data[12] = 0;
  task.data[10] = 0;
  task.data[11] = 0;
  task.func = AnimTask_ScaryFace_Step;
}
function AnimTask_ScaryFace_Step(task: _SpTask): void {
  const itf = _spItf2() as { DestroyAnimVisualTask?: (id: number) => void };
  const rt = (globalThis as Record<string, unknown>).__rt as { SetGpuReg?: (r: number, v: number) => void } | undefined;
  switch (task.data[12]) {
    case 0: // alpha in 0→14 (1:1 step 2/even-frame)
      if (++task.data[10] === 2) {
        task.data[10] = 0;
        task.data[11]++;
        rt?.SetGpuReg?.(0x52, ((16 - task.data[11]) << 8) | task.data[11]);
        if (task.data[11] === 14) { task.data[12]++; task.data[11] = 0; }
      }
      break;
    case 1: // hold 21f
      if (++task.data[11] === 21) { task.data[12]++; task.data[11] = 14; }
      break;
    case 2: // alpha out
      if (++task.data[10] === 2) {
        task.data[10] = 0;
        task.data[11]--;
        rt?.SetGpuReg?.(0x52, ((16 - task.data[11]) << 8) | task.data[11]);
        if (task.data[11] === 0) { task.data[12]++; }
      }
      break;
    case 3:
      _sfClear(1);
      rt?.SetGpuReg?.(0x50, 0);
      rt?.SetGpuReg?.(0x52, 0);
      itf.DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
/** 1:1 `AnimTask_ExtremeSpeedImpact` (battle_anim_effects_2.c.c:2814): the target takes
 *  3 bursts (push ±8 + shake ±6 x5) then returns pixel by pixel. */
function AnimTask_ExtremeSpeedImpact(task: _SpTask): void {
  const itf = _spItf2() as { getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void };
  const tgt = itf.getTarget?.() ?? 1;
  task.data[0] = 0; task.data[1] = 0; task.data[2] = 0; task.data[3] = 0;
  task.data[12] = 3;
  if ((tgt & 1) === 0) { task.data[13] = -1; task.data[14] = 8; }
  else { task.data[13] = 1; task.data[14] = -8; }
  task.data[15] = _spBattlerSpriteId(1);
  if (task.data[15] === 0xFF) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
  task.func = AnimTask_ExtremeSpeedImpact_Step;
}
function AnimTask_ExtremeSpeedImpact_Step(task: _SpTask): void {
  const itf = _spItf2() as { DestroyAnimVisualTask?: (id: number) => void };
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x2: number } | undefined> } | undefined;
  const sp = rt?.gSprites?.[task.data[15]];
  if (!sp) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
  switch (task.data[0]) {
    case 0:
      sp.x2 += task.data[14];
      task.data[1] = 0; task.data[2] = 0; task.data[3] = 0;
      task.data[0]++;
      break;
    case 1:
      if (++task.data[1] > 1) {
        task.data[1] = 0;
        task.data[2]++;
        if (task.data[2] & 1) sp.x2 += 6;
        else sp.x2 -= 6;
        if (++task.data[3] > 4) {
          if (task.data[2] & 1) sp.x2 -= 6;
          task.data[0]++;
        }
      }
      break;
    case 2:
      if (--task.data[12] !== 0) task.data[0] = 0;
      else task.data[0]++;
      break;
    case 3:
      sp.x2 += task.data[13];
      if (sp.x2 === 0) itf.DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
/** 1:1 `AnimTask_ExtremeSpeedMonReappear` : the attacker blinks while
 *  reappearing (increasing period 1→2). */
function AnimTask_ExtremeSpeedMonReappear(task: _SpTask): void {
  const itf = _spItf2() as { DestroyAnimVisualTask?: (id: number) => void };
  task.data[0] = 0; task.data[1] = 0; task.data[2] = 0; task.data[3] = 0;
  task.data[4] = 1;
  task.data[13] = 14;
  task.data[14] = 2;
  task.data[15] = _spBattlerSpriteId(0);
  if (task.data[15] === 0xFF) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
  task.func = AnimTask_ExtremeSpeedMonReappear_Step;
}
function AnimTask_ExtremeSpeedMonReappear_Step(task: _SpTask): void {
  const itf = _spItf2() as { DestroyAnimVisualTask?: (id: number) => void };
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ invisible?: boolean } | undefined> } | undefined;
  const sp = rt?.gSprites?.[task.data[15]];
  if (!sp) { console.warn('[ExSpeedReappear] sprite', task.data[15], 'ABSENT → early destroy (the mon stays invisible!)'); itf.DestroyAnimVisualTask?.(task.taskId); return; }
  if (task.data[0] === 0 && ++task.data[1] > task.data[4]) {
    task.data[1] = 0;
    sp.invisible = !((++task.data[2]) & 1);
    if (++task.data[3] >= task.data[13]) {
      if (++task.data[4] < task.data[14]) {
        task.data[1] = 0; task.data[2] = 0; task.data[3] = 0;
      } else {
        sp.invisible = false;
        console.warn('[ExSpeedReappear] normal END → invisible=false set on sprite', task.data[15]);
        itf.DestroyAnimVisualTask?.(task.taskId);
      }
    }
  }
}
/** 1:1 `AnimTask_AttackerStretchAndDisappear` : affine stretch then
 *  invisible (ExtremeSpeed start). */
function AnimTask_AttackerStretchAndDisappear(task: _SpTask): void {
  const spriteId = _spBattlerSpriteId(0);
  if (spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  task.data[0] = spriteId;
  _spPrep(task, spriteId, (_spTables as unknown as Record<string, import('./battle_anim_mons').TaskAffineTable>)['gStretchAttackerAffineAnimCmds']);
  task.func = AnimTask_AttackerStretchAndDisappear_Step;
}
function AnimTask_AttackerStretchAndDisappear_Step(task: _SpTask): void {
  if (!_spRun(task)) {
    const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ y2: number; invisible?: boolean } | undefined> } | undefined;
    const sp = rt?.gSprites?.[task.data[0]];
    if (sp) { sp.y2 = 0; sp.invisible = true; }
    _spItf2().DestroyAnimVisualTask?.(task.taskId);
  }
}
/** 1:1 `AnimTask_SpeedDust` + table gSpeedDustPosTable + AnimSpeedDust:
 *  the blinking dust clouds around the attacker (24 spawns). */
const _gSpeedDustPos: ReadonlyArray<readonly [number, number]> = [[30, 28], [-20, 24], [16, 26], [-10, 28]];
function AnimTask_SpeedDust(task: _SpTask): void {
  const itf = _spItf2() as { getAttacker?: () => number };
  for (let i = 0; i <= 8; i++) task.data[i] = 0;
  task.data[1] = 4;
  task.data[13] = 0;
  const atk = (itf.getAttacker?.() ?? 0) as number;
  task.data[14] = _e2Coord(atk, 0);
  task.data[15] = _e2Coord(atk, 1);
  task.func = AnimTask_SpeedDust_Step;
}
import { GetBattlerSpriteCoord as _e2Coord } from './battle_anim_mons';
function AnimTask_SpeedDust_Step(task: _SpTask): void {
  const itf = _spItf2() as { DestroyAnimVisualTask?: (id: number) => void };
  // DUST LIFETIME HANDLED HERE, unconditionally (the sprite ticker may be
  // frozen in the harness; immortal dusts saturated the slots → the spawns
  // that followed failed → the task stayed in case 0 → 600f guard):
  // each dust lives ~40f (the ROM anim 5×8f), purged by global age.
  task.data[9]++;
  if (task.data[9] > 40 && task.data[13] > 0) {
    const rtp = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ callback?: unknown } | undefined>; DestroySprite?: (i: number) => void } | undefined;
    for (let sid = 0; sid < MAX_SPRITES; sid++) {
      const sp2 = rtp?.gSprites?.[sid];
      if (sp2 === undefined) continue;
      if ((sp2 as { callback?: unknown }).callback === _AnimSpeedDust) {
        DestroySprite(sid);
        if (--task.data[13] <= 0) break;
      }
    }
    task.data[9] = 20; // the following waves purged per batch
  }
  switch (task.data[8]) {
    case 0:
      if (++task.data[4] > 1) {
        task.data[4] = 0;
        task.data[5] = (task.data[5] + 1) & 1;
        if (++task.data[6] > 20) {
          if (task.data[7] === 0) { task.data[6] = 0; task.data[8] = 1; }
          else task.data[8] = 2;
        }
      }
      break;
    case 1:
      task.data[5] = 0;
      if (++task.data[4] > 20) { task.data[7] = 1; task.data[8] = 0; }
      break;
    case 2:
      task.data[5] = 1;
      break;
  }
  switch (task.data[0]) {
    case 0:
      if (++task.data[1] > 4) {
        task.data[1] = 0;
        const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ x2: number; y2: number; data: number[]; callback: unknown; oamIndex: number; anims?: unknown; tileBase?: number; animNum?: number; animCmdIndex?: number; animDelayCounter?: number; animBeginning?: boolean; animEnded?: boolean } | undefined>; CreateSpriteInline?: (t: unknown, x: number, y: number, p: number) => number; gba?: { oam: Array<{ tileId: number }> } } | undefined;
        const bridge = (globalThis as Record<string, unknown>).__animGeneratedBridge as { lookupGeneratedTemplateTags?: (n: string) => { tileTag: number; anims?: unknown } | undefined } | undefined;
        const tpl = bridge?.lookupGeneratedTemplateTags?.('gSpeedDustSpriteTemplate');
        const tileStart = tpl ? _spr_GetSpriteTileStartByTag(tpl.tileTag) : 0xFFFF;
        const sid = CreateSprite({ oam: { shape: 0, size: 0, priority: 2 }, images: [] } as never, task.data[14], task.data[15], 0) ?? -1;
        if (sid >= 0) {
          const sp = rt?.gSprites?.[sid];
          const oam = sp ? rt?.gba?.oam[sp.oamIndex] : undefined;
          if (oam && tileStart !== 0xFFFF) oam.tileId = tileStart;
          if (sp) {
            sp.data = sp.data ?? [0, 0, 0, 0, 0, 0, 0, 0];
            sp.data[0] = task.taskId;
            sp.data[1] = 13;
            sp.x2 = _gSpeedDustPos[task.data[2]][0];
            sp.y2 = _gSpeedDustPos[task.data[2]][1];
            // NO sp.anims on the inline sprite (the ticker skips the callback
            // if the generated anim-state is incomplete -> immortal sprites
            // -> ghost vtc 600f, ExSpeed probe 2026-06-11). The blinking
            // comes from task.data[5]; life = cap 40 ticks (~ the ROM anim 5x8f).
            sp.callback = _AnimSpeedDust;
            task.data[13]++;
            if (++task.data[2] > 3) {
              task.data[2] = 0;
              if (++task.data[3] > 5) task.data[0]++;
            }
          }
        }
      }
      break;
    case 1:
      if (task.data[13] <= 0) itf.DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
function _AnimSpeedDust(sprite: { data: number[]; invisible?: boolean; animEnded?: boolean }): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { gTasks?: { data: number[] }[]; gSprites?: Array<unknown | undefined>; DestroySprite?: (i: number) => void } | undefined;
  const t = rt?.gTasks?.[sprite.data[0]];
  sprite.invisible = !!(t?.data[5]);
  if (sprite.animEnded || (sprite.data[7] = (sprite.data[7] ?? 0) + 1) > 40) {
    if (t) t.data[sprite.data[1]]--;
    for (let sid = 0; sid < MAX_SPRITES; sid++) {
      const sp = rt?.gSprites?.[sid];
      if (sp === undefined) continue;
      if (sp === (sprite as unknown)) { DestroySprite(sid); break; }
    }
  }
}
/** 1:1 `AnimTask_FakeOut` (battle_anim_effects_2.c.c, 1 hit — Fake Out): the WIN0 window closes
 *  in a pincer (13px/f from both edges) with BG3 darkening, then
 *  white flash of the BG palettes. */
function AnimTask_FakeOut(task: _SpTask): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { SetGpuReg?: (r: number, v: number) => void } | undefined;
  const g = globalThis as Record<string, unknown>;
  g.gBattle_WIN0H = 240;
  g.gBattle_WIN0V = 160;
  rt?.SetGpuReg?.(0x40, 240);     // WIN0H
  rt?.SetGpuReg?.(0x44, 160);     // WIN0V
  rt?.SetGpuReg?.(0x48, 0x3F3F);  // WININ
  rt?.SetGpuReg?.(0x4A, 0x3F3F);  // WINOUT
  rt?.SetGpuReg?.(0x50, 0x0088);  // BLDCNT TGT1_BG3|DARKEN... (1:1 value 0x88? : TGT1_BG3=0x08, EFFECT_DARKEN=0xC0 -> 0xC8)
  rt?.SetGpuReg?.(0x50, 0x00C8);
  rt?.SetGpuReg?.(0x54, 16);      // BLDY
  task.data[0] = 0;
  task.data[1] = 240;
  task.data[10] = 0;
  task.func = AnimTask_FakeOut_Step1;
}
function AnimTask_FakeOut_Step1(task: _SpTask): void {
  const g = globalThis as Record<string, unknown>;
  task.data[0] += 13;
  task.data[1] -= 13;
  if (task.data[0] >= task.data[1]) {
    g.gBattle_WIN0H = 0;
    task.func = AnimTask_FakeOut_Step2;
  } else {
    g.gBattle_WIN0H = ((task.data[0] << 8) | (task.data[1] & 0xFF)) & 0xFFFF; // WIN_RANGE
  }
}
function AnimTask_FakeOut_Step2(task: _SpTask): void {
  const itf = _spItf2() as { DestroyAnimVisualTask?: (id: number) => void };
  const rt = (globalThis as Record<string, unknown>).__rt as { SetGpuReg?: (r: number, v: number) => void } | undefined;
  const g = globalThis as Record<string, unknown>;
  if (++task.data[10] === 5) {
    task.data[11] = 0x88;
    rt?.SetGpuReg?.(0x50, 0x0090); // TGT1_BG3|LIGHTEN (LIGHTEN=0x80+? net: white flash via BlendPalette)
    // white flash of the BG palettes (GetBattlePalettesMask(TRUE,...) = BG 0-3)
    const pf = (g.__rt as { gPlttBufferFaded?: { get?: (i: number) => number; set?: (i: number, v: number) => void } } | undefined)?.gPlttBufferFaded;
    if (pf?.get && pf.set) {
      for (let pal = 0; pal < 4; pal++) {
        for (let i = 0; i < 16; i++) pf.set(pal * 16 + i, 0x7FFF);
      }
    }
  } else if (task.data[10] > 4) {
    g.gBattle_WIN0H = 0;
    g.gBattle_WIN0V = 0;
    rt?.SetGpuReg?.(0x48, 0x3F3F);
    rt?.SetGpuReg?.(0x4A, 0x3F3F);
    rt?.SetGpuReg?.(0x50, 0);
    rt?.SetGpuReg?.(0x54, 0);
    itf.DestroyAnimVisualTask?.(task.taskId);
  }
}
/** 1:1 FuryCutter (battle_anim_effects_2.c.c:3821/3827) : args[7] from the DisableStruct. */
function AnimTask_IsFuryCutterHitRight(task: _SpTask): void {
  const itf = _spItf2() as { getArgs?: () => number[]; getDisableStruct?: () => { furyCutterCounter?: number } | null; DestroyAnimVisualTask?: (id: number) => void };
  const args = itf.getArgs?.();
  if (args) args[7] = (itf.getDisableStruct?.()?.furyCutterCounter ?? 0) & 1;
  itf.DestroyAnimVisualTask?.(task.taskId);
}
function AnimTask_GetFuryCutterHitCount(task: _SpTask): void {
  const itf = _spItf2() as { getArgs?: () => number[]; getDisableStruct?: () => { furyCutterCounter?: number } | null; DestroyAnimVisualTask?: (id: number) => void };
  const args = itf.getArgs?.();
  if (args) args[7] = itf.getDisableStruct?.()?.furyCutterCounter ?? 0;
  itf.DestroyAnimVisualTask?.(task.taskId);
}
_regTasks({
  AnimTask_IsFuryCutterHitRight: AnimTask_IsFuryCutterHitRight as never,
  AnimTask_GetFuryCutterHitCount: AnimTask_GetFuryCutterHitCount as never,
  AnimTask_FakeOut: AnimTask_FakeOut as never,
  AnimTask_AttackerStretchAndDisappear: AnimTask_AttackerStretchAndDisappear as never,
  AnimTask_SpeedDust: AnimTask_SpeedDust as never,
  AnimTask_ExtremeSpeedImpact: AnimTask_ExtremeSpeedImpact as never,
  AnimTask_ExtremeSpeedMonReappear: AnimTask_ExtremeSpeedMonReappear as never,
  AnimTask_ScaryFace: AnimTask_ScaryFace as never,
  AnimTask_Withdraw: AnimTask_Withdraw as never,
  AnimTask_ThrashMoveMonHorizontal: AnimTask_ThrashMoveMonHorizontal as never,
  AnimTask_ThrashMoveMonVertical: AnimTask_ThrashMoveMonVertical as never,
  AnimTask_Splash: AnimTask_Splash as never,
  AnimTask_GrowAndShrink: AnimTask_GrowAndShrink as never,
  AnimTask_StretchTargetUp: AnimTask_StretchTargetUp as never,
  AnimTask_StretchAttackerUp: AnimTask_StretchAttackerUp as never,
  AnimTask_UproarDistortion: AnimTask_UproarDistortion as never,
});

// ─── WAVE F34-SCANLINE: Sketch (battle_anim_effects_2.c.c:2392-2478) ────────────────────
// AnimTask_SketchDrawMon: the target mon is "drawn" line by line — the
// scanlines of its area start at +240 (empty) then are restored one by one
// in a zigzag (pencil pattern) from bottom to top.
import {
  ScanlineEffect_SetParams as _skSetParams,
  gScanlineEffectRegBuffers as _skBufs,
  gScanlineEffect as _skScan,
  SCANLINE_EFFECT_DMACNT_16BIT as _skDma16,
  SCANLINE_EFFECT_REG_BG1HOFS as _skRegBg1H,
  SCANLINE_EFFECT_REG_BG2HOFS as _skRegBg2H,
  REG_OFFSET_BG0HOFS as _skRegBase,
} from './scanline_effect';
import { GetBattlerSpriteBGPriorityRank as _skBgRank, GetBattlerElevation as _skElev } from './battle_anim_mons';
import { gBattlerPartyIndexes as _skPartyIdx } from './engine/battle/state';
import { gEnemyParty as _skEnemyParty, gPlayerParty as _skPlayerParty, GetMonData as _skGetMon, MON_DATA_SPECIES as _skSpeciesK } from './engine/battle/party-storage';
import { reverseDecompConstant as _skRevConst } from '../harness/runtime/decomp-constants';
import { getMonFrontPicCoords as _skFrontCoords, getMonBackPicCoords as _skBackCoords } from './data/mon_pic_coords';

type _SkTask = { taskId: number; data: number[]; func?: unknown };
function _skItf(): { getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
/** 1:1 `GetBattlerYCoordWithElevation` (battle_anim_mons.c.c:342), transcribed locally (repo pattern). */
function _skYCoordWithElevation(battler: number): number {
  let y = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y);
  if ((battler & 1) !== 0 /* side != B_SIDE_PLAYER */) {
    const species = _skGetMon(_skEnemyParty[_skPartyIdx[battler]] as never, _skSpeciesK) as number;
    y -= _skElev(battler, species);
  }
  return y;
}
/** 1:1 `GetBattlerSpriteCoordAttr(b, HEIGHT)` (battle_anim_mons.c.c:2151) — height of the
 *  species (same transformSpecies soft debt as effects_1b). */
function _skPicHeight(battler: number): number {
  const party = (battler & 1) !== 0 ? _skEnemyParty : _skPlayerParty;
  const species = _skGetMon(party[_skPartyIdx[battler]] as never, _skSpeciesK) as number;
  const name = _skRevConst(species, 'SPECIES_') ?? 'SPECIES_NONE';
  const coords = (battler & 1) === 0 ? _skBackCoords(name) : _skFrontCoords(name);
  return coords.h;
}

/** 1:1 `AnimTask_SketchDrawMon` (battle_anim_effects_2.c.c:2392). */
function AnimTask_SketchDrawMon(task: _SkTask): void {
  const target = _skItf().getTarget?.() ?? 1;
  task.data[0] = _skYCoordWithElevation(target) + 32;
  task.data[1] = 4;
  task.data[2] = 0;
  task.data[3] = 0;
  task.data[4] = 0;
  task.data[5] = 0;
  task.data[15] = _skPicHeight(target);

  const rank = _skBgRank(target);
  const g = globalThis as Record<string, unknown>;
  let dmaDest: number;
  if (rank === 1) {
    task.data[6] = (g.gBattle_BG1_X as number) | 0;
    dmaDest = _skRegBase + _skRegBg1H;
  } else {
    task.data[6] = (g.gBattle_BG2_X as number) | 0;
    dmaDest = _skRegBase + _skRegBg2H;
  }

  for (let i = task.data[0] - 0x40; i <= task.data[0]; i++) {
    if (i >= 0) {
      _skBufs[0][i] = task.data[6] + 0xF0;
      _skBufs[1][i] = task.data[6] + 0xF0;
    }
  }

  _skSetParams({ dmaDest, dmaControl: _skDma16, initState: 1, unused9: 0 });
  task.func = _SketchDrawMon_Step;
}

/** 1:1 `AnimTask_SketchDrawMon_Step` (battle_anim_effects_2.c.c:2433). */
function _SketchDrawMon_Step(task: _SkTask): void {
  switch (task.data[4]) {
    case 0:
      if (++task.data[5] > 20) task.data[4]++;
      break;
    case 1:
      if (++task.data[1] > 3) {
        task.data[1] = 0;
        task.data[2] = task.data[3] & 3;
        task.data[5] = task.data[0] - task.data[3];
        switch (task.data[2]) {
          case 0: break;
          case 1: task.data[5] -= 2; break;
          case 2: task.data[5] += 1; break;
          case 3: task.data[5] += 1; break;
        }
        if (task.data[5] >= 0) {
          _skBufs[0][task.data[5]] = task.data[6];
          _skBufs[1][task.data[5]] = task.data[6];
        }
        if (++task.data[3] >= task.data[15]) {
          _skScan.state = 3;
          _skItf().DestroyAnimVisualTask?.(task.taskId);
        }
      }
      break;
  }
}

_regTasks({ AnimTask_SketchDrawMon: AnimTask_SketchDrawMon as never });

// ─── WAVE F35-MULTIPAL: Load/FreeMusicNotesPals (battle_anim_effects_2.c.c:3021-3046) ────
// HealBell: the MUSIC_NOTES_2 .gbapal holds 3 BANKS of 16 colors
// (regenerated asset 48 colors — the normal loadspritegfx path only copies
// 16, 1:1 LoadCompressedSpritePalette). The task allocates 2 more slots (tags
// 9999/9998 = ANIM_SPRITES_START-1/-2) and loads banks 1-2 into them.
const _MN_NUM_PAL_TAGS = 3; // 1:1 NUM_MUSIC_NOTE_PAL_TAGS
type _MnTask = { taskId: number; data: number[]; func?: unknown };
function _mnSprite(): {
  AllocSpritePalette: (tag: number | string) => number;
  FreeSpritePaletteByTag: (tag: number | string) => void;
  IndexOfSpritePaletteTag: (tag: number | string) => number;
} {
  return { AllocSpritePalette: _spr_AllocSpritePalette, FreeSpritePaletteByTag: _spr_FreeSpritePaletteByTag, IndexOfSpritePaletteTag: _spr_IndexOfSpritePaletteTag };
}
function _mnWritePalBank(slot: number, p16: Uint16Array, bank: number): void {
  const rt = (globalThis as Record<string, unknown>).__rt as {
    gPlttBufferUnfaded?: { set: (i: number, v: number) => void };
    gPlttBufferFaded?: { set: (i: number, v: number) => void };
  } | undefined;
  if (!rt?.gPlttBufferFaded?.set || slot < 0 || slot === 0xFF) return;
  for (let k = 0; k < 16; k++) {
    const v = p16[bank * 16 + k] ?? 0;
    rt.gPlttBufferUnfaded?.set(256 + slot * 16 + k, v);
    rt.gPlttBufferFaded.set(256 + slot * 16 + k, v);
  }
}

/** 1:1 `AnimTask_LoadMusicNotesPals` (battle_anim_effects_2.c.c:3021): slot of the
 *  MUSIC_NOTES_2 tag + 2 allocated slots (9999/9998), 3 banks of the .gbapal. */
function AnimTask_LoadMusicNotesPals(task: _MnTask): void {
  const sp = _mnSprite();
  const paletteNums: number[] = [];
  paletteNums[0] = sp.IndexOfSpritePaletteTag?.(ANIM_TAG_MUSIC_NOTES_2) ?? 0xFF;
  if (paletteNums[0] === 0xFF) paletteNums[0] = sp.IndexOfSpritePaletteTag?.('ANIM_TAG_MUSIC_NOTES_2') ?? 0xFF;
  for (let i = 1; i < _MN_NUM_PAL_TAGS; i++) {
    paletteNums[i] = sp.AllocSpritePalette?.(10000 - i) ?? 0xFF; // ANIM_SPRITES_START - i
  }
  const apply = (p16: Uint16Array): void => {
    for (let i = 0; i < _MN_NUM_PAL_TAGS; i++) _mnWritePalBank(paletteNums[i], p16, i);
  };
  const cache = (globalThis as Record<string, unknown>).__assetCache as Map<string, unknown> | undefined;
  const cached = cache?.get('gAnimPalTag_' + ANIM_TAG_MUSIC_NOTES_2);
  if (cached instanceof Uint16Array && cached.length >= 48) {
    apply(cached); // 1:1 synchronous LZDecompressWram (bridge preload)
  } else {
    // safety net: direct fetch (the ROM decompresses synchronously; here the preload
    // at boot makes this path rare — the notes take the palette as soon as
    // it returns, a few frames at worst)
    void fetch('/decomp/em/battle_anims/sprites/music_notes_2.gbapal')
      .then((r) => r.arrayBuffer())
      .then((b) => { const p = new Uint16Array(b); cache?.set('gAnimPalTag_' + ANIM_TAG_MUSIC_NOTES_2, p); apply(p); })
      .catch(() => { /* asset missing */ });
  }
  _spItf2().DestroyAnimVisualTask?.(task.taskId);
}

/** 1:1 `AnimTask_FreeMusicNotesPals` (battle_anim_effects_2.c.c:3039). */
function AnimTask_FreeMusicNotesPals(task: _MnTask): void {
  const sp = _mnSprite();
  for (let i = 0; i < _MN_NUM_PAL_TAGS; i++) {
    sp.FreeSpritePaletteByTag?.(sMusicNotePaletteTagsTable[i]);
  }
  _spItf2().DestroyAnimVisualTask?.(task.taskId);
}

_regTasks({
  AnimTask_LoadMusicNotesPals: AnimTask_LoadMusicNotesPals as never,
  AnimTask_FreeMusicNotesPals: AnimTask_FreeMusicNotesPals as never,
});

// ─── WAVE F37: AnimTask_GrowAndGrayscale (battle_anim_effects_2.c.c:2012) ───────────────
// The target grows (0xD0) with blend + GREYED palette for 80 frames, then restores.
function _ggSpriteId(): number {
  const b = _spItf2().getTarget?.() ?? 1;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  return co?.getBattlerMonSpriteId?.(b) ?? 0xFF;
}
/** Grayscale of the sprite's OBJ palette (transcribed locally, dark.ts pattern —
 *  restore = net no-op: the Launch snapshot restores at the end of the move). */
function _ggGrayscale(spriteId: number): void {
  const rt = (globalThis as Record<string, unknown>).__rt as {
    gSprites?: Array<{ oamIndex: number } | undefined>;
    gba?: { oam: Array<{ paletteBank: number }> };
    gPlttBufferFaded?: { get?: (i: number) => number; set?: (i: number, v: number) => void };
  } | undefined;
  const sp = rt?.gSprites?.[spriteId];
  const pal = sp ? (rt?.gba?.oam[sp.oamIndex]?.paletteBank ?? 0) : -1;
  const pf = rt?.gPlttBufferFaded;
  if (pal < 0 || !pf?.get || !pf.set) return;
  const off = 256 + pal * 16;
  for (let i = 0; i < 16; i++) {
    const c = pf.get(off + i);
    const r = c & 31, g = (c >> 5) & 31, b = (c >> 10) & 31;
    const avg = Math.trunc((r + g + b) / 3);
    pf.set(off + i, avg | (avg << 5) | (avg << 10));
  }
}
/** 1:1 `AnimTask_GrowAndGrayscale` (battle_anim_effects_2.c.c:2012). */
function AnimTask_GrowAndGrayscale(task: { taskId: number; data: number[]; func?: unknown }): void {
  const spriteId = _ggSpriteId();
  if (spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  const mons = (globalThis as Record<string, unknown>).__battleAnimMons as {
    PrepareBattlerSpriteForRotScale?: (id: number, m: number) => void;
    SetSpriteRotScale?: (id: number, x: number, y: number, r: number) => void;
    ResetSpriteRotScale?: (id: number) => void;
  } | undefined;
  mons?.PrepareBattlerSpriteForRotScale?.(spriteId, 1 /* ST_OAM_OBJ_BLEND */);
  mons?.SetSpriteRotScale?.(spriteId, 0xD0, 0xD0, 0);
  _ggGrayscale(spriteId);
  task.data[0] = 80;
  task.func = _GrowAndGrayscale_Step;
}
/** 1:1 `AnimTask_GrowAndGrayscale_Step` (battle_anim_effects_2.c.c:2022). */
function _GrowAndGrayscale_Step(task: { taskId: number; data: number[] }): void {
  if (--task.data[0] === -1) {
    const spriteId = _ggSpriteId();
    if (spriteId !== 0xFF) {
      const mons2 = (globalThis as Record<string, unknown>).__battleAnimMons as { ResetSpriteRotScale?: (id: number) => void } | undefined;
      mons2?.ResetSpriteRotScale?.(spriteId);
    }
    // restore palette = net no-op (Launch snapshot, see _ggGrayscale).
    _spItf2().DestroyAnimVisualTask?.(task.taskId);
  }
}
_regTasks({ AnimTask_GrowAndGrayscale: AnimTask_GrowAndGrayscale as never });

// ─── WAVE F38: AnimTask_Minimize (battle_anim_effects_2.c.c:2040-2156) ──────────────────
// The attacker shrinks/regrows ×3 leaving transparent clones behind.
function _mzMons(): {
  PrepareBattlerSpriteForRotScale?: (id: number, m: number) => void;
  SetSpriteRotScale?: (id: number, x: number, y: number, r: number) => void;
  ResetSpriteRotScale?: (id: number) => void;
} {
  return ((globalThis as Record<string, unknown>).__battleAnimMons as never) ?? {};
}
function _mzAtkSpriteId(): number {
  const b = _spItf2().getAttacker?.() ?? 0;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  return co?.getBattlerMonSpriteId?.(b) ?? 0xFF;
}
type _MzTask = { taskId: number; data: number[]; func?: unknown };

/** 1:1 `AnimTask_Minimize` (battle_anim_effects_2.c.c:2040). */
function AnimTask_Minimize(task: _MzTask): void {
  const spriteId = _mzAtkSpriteId();
  if (spriteId === 0xFF) { _spItf2().DestroyAnimVisualTask?.(task.taskId); return; }
  task.data[0] = spriteId;
  _mzMons().PrepareBattlerSpriteForRotScale?.(spriteId, 0 /* ST_OAM_OBJ_NORMAL */);
  task.data[1] = 0;
  task.data[2] = 0;
  task.data[3] = 0;
  task.data[4] = 0x100;
  task.data[5] = 0;
  task.data[6] = 0;
  task.data[7] = _e2Subprio(_spItf2().getAttacker?.() ?? 0);
  task.func = AnimTask_Minimize_Step;
}
/** GetBattlerSpriteSubpriority via the mons surface (F36 export). */
function _e2Subprio(battler: number): number {
  const m = (_mzMons() as { GetBattlerSpriteSubpriority?: (b: number) => number }).GetBattlerSpriteSubpriority;
  return m ? m(battler) : ((battler & 1) === 0 ? 30 : 40);
}
function AnimTask_Minimize_Step(task: _MzTask): void {
  const mons = _mzMons();
  const setYFromScale = (): void => {
    (_mzMons() as { SetBattlerSpriteYOffsetFromYScale?: (id: number) => void }).SetBattlerSpriteYOffsetFromYScale?.(task.data[0]);
  };
  switch (task.data[1]) {
    case 0:
      if (task.data[2] === 0 || task.data[2] === 3 || task.data[2] === 6) _CreateMinimizeSprite(task, task.taskId);
      task.data[2]++;
      task.data[4] += 0x28;
      mons.SetSpriteRotScale?.(task.data[0], task.data[4], task.data[4], 0);
      setYFromScale();
      if (task.data[2] === 32) {
        task.data[5]++;
        task.data[1]++;
      }
      break;
    case 1:
      if (task.data[6] === 0) {
        if (task.data[5] === 3) {
          task.data[2] = 0;
          task.data[1] = 3;
        } else {
          task.data[2] = 0;
          task.data[3] = 0;
          task.data[4] = 0x100;
          mons.SetSpriteRotScale?.(task.data[0], task.data[4], task.data[4], 0);
          setYFromScale();
          task.data[1] = 2;
        }
      }
      break;
    case 2:
      task.data[1] = 0;
      break;
    case 3:
      if (++task.data[2] > 32) {
        task.data[2] = 0;
        task.data[1]++;
      }
      break;
    case 4:
      task.data[2] += 2;
      task.data[4] -= 0x50;
      mons.SetSpriteRotScale?.(task.data[0], task.data[4], task.data[4], 0);
      setYFromScale();
      if (task.data[2] === 32) {
        task.data[2] = 0;
        task.data[1]++;
      }
      break;
    case 5: {
      mons.ResetSpriteRotScale?.(task.data[0]);
      const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ y2: number } | undefined> } | undefined;
      const sp = rt?.gSprites?.[task.data[15] || task.data[0]];
      if (sp) sp.y2 = 0;
      _spItf2().DestroyAnimVisualTask?.(task.taskId);
      break;
    }
  }
}
/** 1:1 `CreateMinimizeSprite` (battle_anim_effects_2.c.c:2119). */
function _CreateMinimizeSprite(task: _MzTask, taskId: number): void {
  const mons = (globalThis as Record<string, unknown>).__battleAnimMons as {
    SetSpriteRotScale?: (id: number, x: number, y: number, r: number) => void;
  } | undefined;
  const clone = (_mzMons() as { CloneBattlerSpriteWithBlend?: (a: number) => number }).CloneBattlerSpriteWithBlend;
  const spriteId = clone ? clone(0) : -1;
  if (spriteId < 0) return;
  const rt = (globalThis as Record<string, unknown>).__rt as {
    gSprites?: Array<{ data: number[]; subpriority?: number; affineAnimPaused?: boolean; oamIndex: number; callback: unknown; matrixNum?: number; affineMode?: number; centerToCornerVecX?: number; centerToCornerVecY?: number } | undefined>;
    gba?: { oam: Array<{ objMode: number; affineMode: number; matrixNum: number; shape: number; size: number }> };
  } | undefined;
  const alloc = (_mzMons() as { AllocOamMatrix?: () => number }).AllocOamMatrix;
  const matrixNum = alloc ? alloc() : -1;
  const sp = rt?.gSprites?.[spriteId];
  if (!sp) return;
  if (matrixNum < 0 || matrixNum === 0xFF) {
    (_mzMons() as { DestroySpriteWithActiveSheet?: (id: number) => void }).DestroySpriteWithActiveSheet?.(spriteId);
    return;
  }
  const oam = rt?.gba?.oam[sp.oamIndex];
  if (oam) {
    oam.objMode = 1;       // ST_OAM_OBJ_BLEND
    oam.affineMode = 3;    // ST_OAM_AFFINE_DOUBLE
    oam.matrixNum = matrixNum;
  }
  // syncSpritesToOam overwrites oam.objMode with sprite.objMode each frame
  // (sync-overwrite class, fix 2026-06-13) — also set the sprite field.
  (sp as { objMode?: number }).objMode = 1;
  sp.affineAnimPaused = true;
  sp.matrixNum = matrixNum;
  sp.affineMode = 3;
  sp.subpriority = task.data[7] - task.data[3];
  task.data[3]++;
  task.data[6]++;
  sp.data[0] = 16;
  sp.data[1] = taskId;
  sp.data[2] = 6;
  sp.callback = _ClonedMinizeSprite_Step as never;
  mons?.SetSpriteRotScale?.(spriteId, task.data[4], task.data[4], 0);
  sp.affineMode = 1;     // ST_OAM_AFFINE_NORMAL (1:1 after SetSpriteRotScale)
  if (oam) oam.affineMode = 1;
}
/** 1:1 `ClonedMinizeSprite_Step` (battle_anim_effects_2.c.c:2149). */
function _ClonedMinizeSprite_Step(sprite: { data: number[]; oamIndex: number }): void {
  if (--sprite.data[0] === 0) {
    const rt = (globalThis as Record<string, unknown>).__rt as {
      gTasks?: { data: number[] }[];
      gba?: { oam: Array<{ matrixNum: number }> };
      FreeOamMatrix?: (m: number) => void;
    } | undefined;
    const task = rt?.gTasks?.[sprite.data[1]];
    if (task) task.data[sprite.data[2]]--;
    const m = rt?.gba?.oam[sprite.oamIndex]?.matrixNum;
    if (m !== undefined) FreeOamMatrix(m);
    (_mzMons() as { DestroySpriteWithActiveSheet?: (s: unknown) => void }).DestroySpriteWithActiveSheet?.(sprite);
  }
}
_regTasks({ AnimTask_Minimize: AnimTask_Minimize as never });

// --- WAVE F51: AirCutterProjectile (battle_anim_effects_2.c.c:1430-1640) ----------------
// 3 air blades in Q8.8 waves: linear trajectory (task data[7]/[8] =
// signed deltas bit0) then turn toward the target (Inv16/Mul16), end -> signal.
import { MathUtil_Mul16 as _acMul, MathUtil_Inv16 as _acInv } from './math_util';

type _AcTask = { taskId: number; data: number[]; func?: unknown };
function _acItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
type _AcSprite = { x: number; y: number; x2: number; y2: number; data: number[]; callback: unknown; oamIndex: number };
function _acRt(): {
  gSprites?: Array<_AcSprite | undefined>;
  gTasks?: { data: number[]; func?: unknown }[];
  CreateSpriteInline?: (t: unknown, x: number, y: number, p: number) => number;
  DestroySprite?: (i: number) => void;
  gba?: { oam: Array<{ tileId: number; paletteBank?: number; hFlip?: boolean; vFlip?: boolean }> };
} {
  return ((globalThis as Record<string, unknown>).__rt as never) ?? {};
}

/** 1:1 AnimTask_AirCutterProjectile (battle_anim_effects_2.c.c:1565, non-contest singles). */
function AnimTask_AirCutterProjectile(task: _AcTask): void {
  const itf = _acItf();
  const args = itf.getArgs?.() ?? [0, 0, 6, 2, 0];
  const atk = itf.getAttacker?.() ?? 0;
  const tgt = itf.getTarget?.() ?? 1;

  // singles: target side PLAYER -> mirror (the harness atk=player, tgt=opponent: no mirror)
  if ((tgt & 1) === 0 /* B_SIDE_PLAYER */) {
    task.data[4] = 1;
    args[0] = -args[0];
    args[1] = -args[1];
    if (args[2] & 1) args[2] &= ~1;
    else args[2] |= 1;
  }

  const attackerX = (task.data[9] = GetBattlerSpriteCoord(atk, BATTLER_COORD_X));
  const attackerY = (task.data[10] = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y));
  const targetX = (task.data[11] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X) + (args[0] | 0));
  const targetY = (task.data[12] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y) + (args[1] | 0));

  const xDiff = targetX >= attackerX ? targetX - attackerX : attackerX - targetX;
  task.data[5] = _acMul(xDiff, _acInv(args[2] & ~1));
  task.data[6] = _acMul(task.data[5], 128); // Q_8_8(0.5)
  task.data[7] = args[2] | 0;
  if (targetY >= attackerY) {
    const yDiff = targetY - attackerY;
    task.data[8] = _acMul(yDiff, _acInv(task.data[5])) & ~1;
  } else {
    const yDiff = attackerY - targetY;
    task.data[8] = _acMul(yDiff, _acInv(task.data[5])) | 1;
  }

  task.data[3] = args[3] | 0;
  let arg4 = args[4] | 0;
  if (arg4 & 0x80) arg4 ^= 0x80;
  const subprio = GetBattlerSpriteSubpriority2(tgt);
  task.data[2] = arg4 >= 64 ? subprio + (arg4 - 64) : subprio - arg4;
  if (task.data[2] < 3) task.data[2] = 3;

  task.data[0] = 0;
  task.data[1] = 0;
  task.func = _AirCutterProjectileStep1;
}
function GetBattlerSpriteSubpriority2(battler: number): number {
  const m = ((globalThis as Record<string, unknown>).__battleAnimMons as { GetBattlerSpriteSubpriority?: (b: number) => number } | undefined)?.GetBattlerSpriteSubpriority;
  return m ? m(battler) : ((battler & 1) === 0 ? 30 : 40);
}
/** 1:1 AirCutterProjectileStep1 : spawn of the 3 blades (delay data[3]). */
function _AirCutterProjectileStep1(task: _AcTask): void {
  if (task.data[0]-- <= 0) {
    const rt = _acRt();
    const bridge = (globalThis as Record<string, unknown>).__animGeneratedBridge as { lookupGeneratedTemplateTags?: (n: string) => { tileTag: number } | undefined } | undefined;
    const tpl = bridge?.lookupGeneratedTemplateTags?.('gAirWaveProjectileSpriteTemplate');
    const tileStart = tpl ? _spr_GetSpriteTileStartByTag(tpl.tileTag) : 0xFFFF;
    const sid = CreateSprite({ oam: { shape: 1, size: 1, priority: 2 }, images: [] } as never, task.data[9], task.data[10], task.data[2] - task.data[1]) ?? -1;
    if (sid >= 0) {
      const sp = rt.gSprites?.[sid];
      const oam = sp ? rt.gba?.oam[sp.oamIndex] : undefined;
      if (oam && tileStart !== 0xFFFF) {
        oam.tileId = tileStart;
        const pal = _spr_IndexOfSpritePaletteTag(tpl?.tileTag ?? 0);
        if (pal !== 0xFF && oam.paletteBank !== undefined) oam.paletteBank = pal;
      }
      // data[4]==1: flips (matrixNum |= HFLIP|VFLIP -> non-affine sprite = hFlip/vFlip oam)
      if (oam && task.data[4] === 1) {
        if (oam.hFlip !== undefined) oam.hFlip = true;
        if (oam.vFlip !== undefined) oam.vFlip = true;
      }
      if (sp) {
        sp.data[0] = task.data[5] - task.data[6];
        sp.data[1] = 0;
        sp.data[2] = 0;
        sp.data[7] = task.taskId;
        sp.callback = _AnimAirWaveProjectile as never;
        task.data[task.data[1] + 13] = sid;
      }
    }
    task.data[0] = task.data[3];
    task.data[1]++;
    (globalThis as { __PlaySE?: (id: number) => void }).__PlaySE?.(94 /* SE_M_BLIZZARD2 */);
    if (task.data[1] > 2) task.func = _AirCutterProjectileStep2;
  }
}
/** 1:1 AirCutterProjectileStep2 : waits for the death of the 3 blades. */
function _AirCutterProjectileStep2(task: _AcTask): void {
  if (task.data[1] === 0) _acItf().DestroyAnimVisualTask?.(task.taskId);
}
/** 1:1 AnimAirWaveProjectile : linear phase -> turn toward the target. */
function _AnimAirWaveProjectile(sprite: _AcSprite): void {
  const task = _acRt().gTasks?.[sprite.data[7]];
  if (!task) return;
  sprite.data[1] += (-2 & task.data[7]);
  sprite.data[2] += (-2 & task.data[8]);
  sprite.x2 = (1 & task.data[7]) ? -((sprite.data[1] & 0xFFFF) >> 8) : ((sprite.data[1] & 0xFFFF) >> 8);
  sprite.y2 = (1 & task.data[8]) ? -((sprite.data[2] & 0xFFFF) >> 8) : ((sprite.data[2] & 0xFFFF) >> 8);
  if (sprite.data[0]-- <= 0) {
    sprite.data[0] = 8;
    task.data[5] = 4;
    const a = _acInv(4096); // Q_8_8(16)
    sprite.x += sprite.x2;
    sprite.y += sprite.y2;
    sprite.y2 = 0;
    sprite.x2 = 0;
    const b = (task.data[11] >= sprite.x ? (task.data[11] - sprite.x) : (sprite.x - task.data[11])) << 8;
    const c = (task.data[12] >= sprite.y ? (task.data[12] - sprite.y) : (sprite.y - task.data[12])) << 8;
    sprite.data[2] = 0;
    sprite.data[1] = 0;
    sprite.data[6] = 0;
    sprite.data[5] = 0;
    sprite.data[3] = _acMul(_acMul(b & 0xFFFF, a), _acInv(448)); // Q_8_8(1.75)
    sprite.data[4] = _acMul(_acMul(c & 0xFFFF, a), _acInv(448));
    sprite.callback = _AnimAirWaveProjectile_Step1 as never;
  }
}
/** 1:1 AnimAirWaveProjectile_Step1 : acceleration toward/from the target. */
function _AnimAirWaveProjectile_Step1(sprite: _AcSprite): void {
  const task = _acRt().gTasks?.[sprite.data[7]];
  if (!task) return;
  if (sprite.data[0] > task.data[5]) {
    sprite.data[5] += sprite.data[3];
    sprite.data[6] += sprite.data[4];
  } else {
    sprite.data[5] -= sprite.data[3];
    sprite.data[6] -= sprite.data[4];
  }
  sprite.data[1] += sprite.data[5];
  sprite.data[2] += sprite.data[6];
  sprite.x2 = (1 & task.data[7]) ? -((sprite.data[1] & 0xFFFF) >> 8) : ((sprite.data[1] & 0xFFFF) >> 8);
  sprite.y2 = (1 & task.data[8]) ? -((sprite.data[2] & 0xFFFF) >> 8) : ((sprite.data[2] & 0xFFFF) >> 8);
  if (sprite.data[0]-- <= 0) {
    sprite.data[0] = 30;
    sprite.callback = _AnimAirWaveProjectile_Step2 as never;
  }
}
/** 1:1 AnimAirWaveProjectile_Step2 : 30f then signals the task + dies. */
function _AnimAirWaveProjectile_Step2(sprite: _AcSprite): void {
  if (sprite.data[0]-- <= 0) {
    const rt = _acRt();
    const t = rt.gTasks?.[sprite.data[7]];
    if (t) t.data[1]--;
    for (let sid = 0; sid < MAX_SPRITES; sid++) {
      const sp = rt.gSprites?.[sid];
      if (sp === undefined) continue;
      if (sp === (sprite as unknown)) { DestroySprite(sid); break; }
    }
  }
}
_regTasks({ AnimTask_AirCutterProjectile: AnimTask_AirCutterProjectile as never });

// --- WAVE F62: AnimTask_HeartsBackground (battle_anim_effects_2.c.c:3248-3326) ----------
// Attract background (hearts) in anim BG1: fade 0..16, plateau 141f, reverse,
// teardown (fog F61 pattern, full fade 16 and priority 3).
import {
  GetBattleAnimBg1Data as _hbBgData,
  AnimLoadCompressedBgGfx as _hbLoadGfx,
  AnimLoadCompressedBgTilemap as _hbLoadMap,
  LoadAnimBgPalette as _hbLoadPal,
  ClearBattleAnimBg as _hbClearBg,
} from './battle_anim';
import { MAX_SPRITES } from '../harness/runtime/decomp-runtime';

type _HbTask = { taskId: number; data: number[]; func?: unknown };
function _hbItf(): { DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _hbRt(): {
  SetGpuReg?: (o: number, v: number) => void;
  gba?: { bg: (i: number) => { config: { priority: number; screenSize: number; charBaseIndex: number } } };
} {
  return ((globalThis as Record<string, unknown>).__rt as never) ?? {};
}

/** 1:1 AnimTask_HeartsBackground (battle_anim_effects_2.c.c:3248). */
function AnimTask_HeartsBackground(task: _HbTask): void {
  const rt = _hbRt();
  rt.SetGpuReg?.(0x50, 0x3F42);
  rt.SetGpuReg?.(0x52, 0 | (16 << 8));
  const bg1 = rt.gba?.bg(1)?.config;
  if (bg1) {
    bg1.priority = 3;
    bg1.screenSize = 0;
    bg1.charBaseIndex = 1;
  }
  const g = globalThis as Record<string, unknown>;
  g.gBattle_BG1_X = 0;
  g.gBattle_BG1_Y = 0;
  const animBg = _hbBgData();
  _hbLoadGfx(animBg.bgId, 'gBattleAnimBgImage_Attract', animBg.tilesOffset);
  _hbLoadMap(animBg.bgId, 'gBattleAnimBgTilemap_Attract');
  _hbLoadPal('gBattleAnimBgPalette_Attract', animBg.paletteId);
  task.data[10] = 0;
  task.data[11] = 0;
  task.data[12] = 0;
  task.func = AnimTask_HeartsBackground_Step;
}
function AnimTask_HeartsBackground_Step(task: _HbTask): void {
  const rt = _hbRt();
  switch (task.data[12]) {
    case 0:
      if (++task.data[10] === 4) {
        task.data[10] = 0;
        task.data[11]++;
        rt.SetGpuReg?.(0x52, (task.data[11] & 0xFF) | ((16 - task.data[11]) << 8));
        if (task.data[11] === 16) {
          task.data[12]++;
          task.data[11] = 0;
        }
      }
      break;
    case 1:
      if (++task.data[11] === 141) {
        task.data[11] = 16;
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
    case 3: {
      const animBg = _hbBgData();
      _hbClearBg(animBg.bgId);
      task.data[12]++;
      break;
    }
    case 4: {
      const bg1 = _hbRt().gba?.bg(1)?.config;
      if (bg1) bg1.charBaseIndex = 0;
      rt.SetGpuReg?.(0x50, 0);
      rt.SetGpuReg?.(0x52, 0);
      if (bg1) bg1.priority = 1;
      _hbItf().DestroyAnimVisualTask?.(task.taskId);
      break;
    }
  }
}
_regTasks({ AnimTask_HeartsBackground: AnimTask_HeartsBackground as never });
