/**
 * battle_anim_effects_1b.ts — PARTIAL mirror of src/battle_anim_effects_1.c
 * (decomp pokeemeraude), massive port 2026-06-11.
 *
 * Ported batch (entry callbacks + their static steps/helpers):
 *   - AnimWavyMusicNotes (+_CalcVelocity/_Step :5297/5328/5344)
 *   - AnimFlyingMusicNotes (+_Step :5377/5396)
 *   - AnimSlowFlyingMusicNotes (+_Step :5437/5461)
 *   - AnimBellyDrumHand (:5415)
 *   - AnimThoughtBubble (+_Step :5490/5510)
 *   - AnimMetronomeFinger (+_Step :5520/5536)
 *   - AnimFollowMeFinger (+_Step1/_Step2 :5546/5570/5576)
 *   - AnimTauntFinger (+_Step1/_Step2 :5606/5631/5642)
 *   - AnimIngrainRoot (+AnimRootFlickerOut :2871/2918)
 *   - AnimIngrainOrb (:2927)
 *   - AnimPresent / AnimItemSteal (+InitItemBagData/moveAlongLinearPath/_Step1/_Step2/_Step3
 *     :3016/3105/2948/2958/2998/2988/3133)
 *   - AnimTrickBag (+_Step1/_Step2/_Step3 + gTrickBagCoordinates :3156/3186/3216/3246/873)
 *   - AnimNeedleArmSpike (+_Step :3623/3681)
 *   - AnimCirclingMusicNote (+_Step :3887/3905)
 *   - SetSpriteNextToMonHead (:5480, public decomp symbol)
 *
 * Repo conventions (cf. battle_anim_rock.ts / battle_anim_dragon.ts):
 *   - NO static import of the interpreter (ESM cycle) → lazy surface
 *     `__battleAnimInterpreter`.
 *   - IsContest() == false everywhere (no web contests) → contest branches elided,
 *     commented in place.
 *   - decomp s16/u16: explicit wrap `& 0xFFFF` + `_toS16` when the C depends on the wrap.
 */
import { registerAnimCallbacks } from './battle_anim';
import {
  GetBattlerSpriteCoord,
  BATTLER_COORD_X, BATTLER_COORD_Y, BATTLER_COORD_X_2, BATTLER_COORD_Y_PIC_OFFSET,
  InitSpritePosToAnimAttacker, InitSpritePosToAnimTarget,
  SetSpriteCoordsToAnimAttackerCoords,
  InitAnimLinearTranslation, AnimTranslateLinear,
  StoreSpriteCallbackInData6, SetCallbackToStoredInData6,
  DestroySpriteAndMatrix, TrySetSpriteRotScale,
} from './battle_anim_mons';
import { Sin, Cos, gSineTable } from './trig';
import { IndexOfSpritePaletteTag } from '../harness/runtime/decomp-globals';
import { gBattlerPartyIndexes } from './engine/battle/state';
import { gPlayerParty, gEnemyParty, GetMonData, MON_DATA_SPECIES } from './engine/battle/party-storage';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { getMonFrontPicCoords, getMonBackPicCoords } from './data/mon_pic_coords';

// ─── Sprite + interpreter surface (lazy, anti-ESM-cycle) ────────────────────
type _ESprite = {
  data: number[]; x: number; y: number; x2: number; y2: number;
  invisible?: boolean; subpriority?: number;
  spriteId?: number; oamIndex?: number;
  hFlip?: boolean;
  animEnded?: boolean; affineAnimEnded?: boolean;
  callback: unknown;
};
function _vItf(): {
  getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number;
  DestroyAnimSprite?: (s: unknown) => void; DestroyAnimVisualTask?: (id: number) => void;
} {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}

const DISPLAY_WIDTH = 240;
const DISPLAY_HEIGHT = 160;
/** Reinterprets the low 16 bits as signed s16 (= decomp's (s16) cast). */
function _toS16(v: number): number { return (v << 16) >> 16; }
/** 1:1 GetBattlerSide(b) — 0 = B_SIDE_PLAYER, 1 = B_SIDE_OPPONENT. */
function _side(b: number): number { return b & 1; }

/** 1:1 `StartSpriteAnim` (sprite.c) — repo pattern (battle_anim_dragon.ts). */
function _StartSpriteAnim(sprite: _ESprite, n: number): void {
  const spA = sprite as { anims?: unknown; animNum?: number; animBeginning?: boolean; animEnded?: boolean };
  if (spA.anims && n >= 0) { spA.animNum = n; spA.animBeginning = true; spA.animEnded = false; }
}
/** 1:1 `StartSpriteAffineAnim` (sprite.c) — repo pattern. */
function _StartSpriteAffineAnim(sprite: _ESprite, n: number): void {
  const spF = sprite as { affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  spF.affineAnimNum = n; spF.affineAnimBeginning = true; spF.affineAnimEnded = false;
}
/** `DestroyAnimSprite` wrapper — usable directly AND as the callback stored in data[6]. */
function _DestroyAnimSprite(sprite: _ESprite): void {
  _vItf().DestroyAnimSprite?.(sprite);
}
/** 1:1 `WaitAnimForDuration` (battle_anim_mons.c:551): data[0] frames, then the stored cb. */
function _WaitAnimForDuration(sprite: _ESprite): void {
  if (sprite.data[0] > 0) sprite.data[0]--;
  else SetCallbackToStoredInData6(sprite as never);
}
/** 1:1 `RunStoredCallbackWhenAffineAnimEnds` (battle_anim_mons.c:729). */
function _RunStoredCallbackWhenAffineAnimEnds(sprite: _ESprite): void {
  if (sprite.affineAnimEnded) SetCallbackToStoredInData6(sprite as never);
}
/** 1:1 `RunStoredCallbackWhenAnimEnds` (battle_anim_mons.c:735). */
function _RunStoredCallbackWhenAnimEnds(sprite: _ESprite): void {
  if (sprite.animEnded) SetCallbackToStoredInData6(sprite as never);
}
/** 1:1 BIOS `ArcTan2` (syscall, u16 0-65535) + `ArcTan2Neg` (battle_anim_mons.c:1368).
 *  Same formula as the repo's approx (decomp-bridge.ts:2451). */
function _ArcTan2Neg(x: number, y: number): number {
  const a = ((Math.atan2(y, x) / (2 * Math.PI)) * 65536) | 0;
  return (-a) & 0xFFFF;
}
/** 1:1 `PlaySE12WithPanning` — routes to the runtime SE (battle_anim_throw.ts pattern).
 *  The pan is ignored by the runtime wrapper (= the interpreter's behaviour). */
function _PlaySE12WithPanning(songId: number, _pan: number): void {
  (globalThis as { __PlaySE?: (id: number) => void }).__PlaySE?.(songId);
}
const SE_M_BUBBLE2 = 125;          // include/constants/songs.h:132
const SOUND_PAN_ATTACKER = -64;    // include/battle_anim.h
const SOUND_PAN_TARGET = 63;

// battler species via gEnemyParty/gPlayerParty[gBattlerPartyIndexes] (same
// soft debt as battle_anim_mons.ts:_battlerSpecies: transformSpecies/illusion
// not modeled).
function _battlerSpeciesName(battler: number): string {
  const party = _side(battler) !== 0 ? gEnemyParty : gPlayerParty;
  const species = GetMonData(party[gBattlerPartyIndexes[battler]] as never, MON_DATA_SPECIES) as number;
  return reverseDecompConstant(species, 'SPECIES_') ?? 'SPECIES_NONE';
}
// 1:1 battle_anim_mons.c:2151 `GetBattlerSpriteCoordAttr` — cases used by this
// file (HEIGHT/WIDTH/LEFT/RIGHT/TOP). coords = front pic (opponent) / back pic
// (player). Soft debt: Unown/Castform forms + transformSpecies not modeled
// (= the !transformSpecies branch, base species).
const BATTLER_COORD_ATTR_HEIGHT = 0;
const BATTLER_COORD_ATTR_WIDTH = 1;
const BATTLER_COORD_ATTR_TOP = 2;
const BATTLER_COORD_ATTR_RIGHT = 4;
const BATTLER_COORD_ATTR_LEFT = 5;
function _GetBattlerSpriteCoordAttr(battler: number, attr: number): number {
  const name = _battlerSpeciesName(battler);
  const coords = _side(battler) === 0 ? getMonBackPicCoords(name) : getMonFrontPicCoords(name);
  const w = coords.w, h = coords.h;
  switch (attr) {
    case BATTLER_COORD_ATTR_HEIGHT: return h;
    case BATTLER_COORD_ATTR_WIDTH: return w;
    case BATTLER_COORD_ATTR_LEFT:
      return GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2) - ((w / 2) | 0);
    case BATTLER_COORD_ATTR_RIGHT:
      return GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2) + ((w / 2) | 0);
    case BATTLER_COORD_ATTR_TOP:
      return GetBattlerSpriteCoord(battler, BATTLER_COORD_Y_PIC_OFFSET) - ((h / 2) | 0);
    default: return 0;
  }
}

// ─── gParticlesColorBlendTable (:1973) — tags + 5 RGB555 colors per row ──
function _RGB(r: number, g: number, b: number): number { return r | (g << 5) | (b << 10); }
const RGB_WHITE = _RGB(31, 31, 31);
const ANIM_TAG_MUSIC_NOTES = 10072;
const ANIM_TAG_BENT_SPOON = 10097;
const ANIM_TAG_LARGE_FRESH_EGG = 10175;
const ANIM_TAG_SPHERE_TO_CUBE = 10185;
/** 1:1 `gParticlesColorBlendTable` (battle_anim_effects_1.c:1973). */
const gParticlesColorBlendTable: ReadonlyArray<ReadonlyArray<number>> = [
  [ANIM_TAG_MUSIC_NOTES, RGB_WHITE, _RGB(31, 26, 28), _RGB(31, 22, 26), _RGB(31, 17, 24), _RGB(31, 13, 22)],
  [ANIM_TAG_BENT_SPOON, RGB_WHITE, _RGB(25, 31, 26), _RGB(20, 31, 21), _RGB(15, 31, 16), _RGB(10, 31, 12)],
  [ANIM_TAG_SPHERE_TO_CUBE, RGB_WHITE, _RGB(31, 31, 24), _RGB(31, 31, 17), _RGB(31, 31, 10), _RGB(31, 31, 3)],
  [ANIM_TAG_LARGE_FRESH_EGG, RGB_WHITE, _RGB(26, 28, 31), _RGB(21, 26, 31), _RGB(16, 24, 31), _RGB(12, 22, 31)],
];
/** 1:1 `sprite->oam.paletteNum = index`: writes the sprite's OAM paletteBank.
 *  No-op as long as the rainbow palettes (AnimTask_MusicNotesRainbowBlend, not
 *  ported) are not loaded — IndexOfSpritePaletteTag returns 0xFF before that. */
function _setOamPaletteNum(sprite: _ESprite, index: number): void {
  const rt = (globalThis as Record<string, unknown>).__rt as
    { gba?: { oam?: Array<{ paletteBank?: number }> } } | undefined;
  const oam = sprite.oamIndex !== undefined ? rt?.gba?.oam?.[sprite.oamIndex] : undefined;
  if (oam) oam.paletteBank = index;
}

// ═══════════════════════════════ INGRAIN ════════════════════════════════════

/** 1:1 `AnimIngrainRoot` (battle_anim_effects_1.c:2871): root placed on
 *  the attacker (args [offsetX, offsetY, subpriority-30, animation, duration]),
 *  screen-bottom clamp 120, then flicker-out. */
function AnimIngrainRoot(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 30];
  const atk = _vItf().getAttacker?.() ?? 0;
  if (!sprite.data[0]) {
    sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
    sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y);
    sprite.x2 = args[0] | 0;
    sprite.y2 = args[1] | 0;
    sprite.subpriority = (args[2] | 0) + 30;
    _StartSpriteAnim(sprite, args[3] | 0);
    sprite.data[2] = args[4] | 0;
    sprite.data[0]++;
    if (sprite.y + sprite.y2 > 120)
      sprite.y += sprite.y2 + sprite.y - 120;
    sprite.invisible = false;
  }
  sprite.callback = _AnimRootFlickerOut;
}

/** 1:1 `AnimRootFlickerOut` (:2918): blinks over the last 10 frames of
 *  data[2], then destroy. (Shared in the decomp with AnimFrenzyPlantRoot, not ported.) */
function _AnimRootFlickerOut(sprite: _ESprite): void {
  if (++sprite.data[0] > sprite.data[2] - 10)
    sprite.invisible = sprite.data[0] % 2 !== 0;
  if (sprite.data[0] > sprite.data[2])
    _DestroyAnimSprite(sprite);
}

/** 1:1 `AnimIngrainOrb` (:2927): orb on a fast wavy path from
 *  the attacker — args [initialX, initialY, velocityX, amplitude, duration].
 *  Stays its own callback (init 1 frame via data[0]). */
function AnimIngrainOrb(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 1, 8, 30];
  const atk = _vItf().getAttacker?.() ?? 0;
  if (!sprite.data[0]) {
    sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) + (args[0] | 0);
    sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y) + (args[1] | 0);
    sprite.data[1] = args[2] | 0;
    sprite.data[2] = args[3] | 0;
    sprite.data[3] = args[4] | 0;
    sprite.invisible = false;
  }
  sprite.data[0]++;
  sprite.x2 = sprite.data[1] * sprite.data[0];
  sprite.y2 = Sin((sprite.data[0] * 20) & 0xFF, sprite.data[2]);
  if (sprite.data[0] > sprite.data[3])
    _DestroyAnimSprite(sprite);
}

// ═══════════════════════ PRESENT / ITEM STEAL / TRICK ═══════════════════════

/** 1:1 `InitItemBagData` (:2948): packs start (x,y) into data[5], dest into
 *  data[6], (totalTime<<8) into data[7] — s16 slots → wrap & 0xFFFF. */
function _InitItemBagData(sprite: _ESprite, c: number): void {
  const a = (sprite.x << 8) | sprite.y;
  const b = (sprite.data[6] << 8) | sprite.data[7];
  sprite.data[5] = a & 0xFFFF;
  sprite.data[6] = b & 0xFFFF;
  sprite.data[7] = (c << 8) & 0xFFFF;
}

/** 1:1 `moveAlongLinearPath` (:2958): linear interpolation start→end packed
 *  as u8 into data[5..7]; xEndPos 0 → -32, 255 → DISPLAY_WIDTH+32. TRUE on arrival. */
function _moveAlongLinearPath(sprite: _ESprite): boolean {
  const xStartPos = (sprite.data[5] >>> 8) & 0xFF;
  const yStartPos = sprite.data[5] & 0xFF;
  let xEndPos = (sprite.data[6] >>> 8) & 0xFF;
  const yEndPos = sprite.data[6] & 0xFF;
  const totalTime = _toS16(sprite.data[7]) >> 8;
  let currentTime = sprite.data[7] & 0xFF;

  if (xEndPos === 0) xEndPos = -32;
  else if (xEndPos === 255) xEndPos = DISPLAY_WIDTH + 32;

  const yEndPos_2 = yEndPos - yStartPos;
  const r0 = xEndPos - xStartPos;
  const var1 = Math.trunc((r0 * currentTime) / totalTime);
  const vaxEndPos = Math.trunc((yEndPos_2 * currentTime) / totalTime);
  sprite.x = var1 + xStartPos;
  sprite.y = vaxEndPos + yStartPos;
  if (++currentTime === totalTime)
    return true;

  sprite.data[7] = ((totalTime << 8) | currentTime) & 0xFFFF;
  return false;
}

/** 1:1 `AnimItemSteal_Step2` (:2988): affine squish 1 at t=10, destroy at t>50. */
function _AnimItemSteal_Step2(sprite: _ESprite): void {
  if (sprite.data[0] === 10)
    _StartSpriteAffineAnim(sprite, 1);
  sprite.data[0]++;
  if (sprite.data[0] > 50)
    _DestroyAnimSprite(sprite);
}

/** 1:1 `AnimItemSteal_Step1` (:2998): damped Sin bounces (30 - bounce*8) along
 *  the packed linear path. */
function _AnimItemSteal_Step1(sprite: _ESprite): void {
  sprite.data[0] += Math.trunc((sprite.data[3] * 128) / sprite.data[4]);
  if (sprite.data[0] >= 128) {
    sprite.data[1]++;
    sprite.data[0] = 0;
  }
  sprite.y2 = Sin((sprite.data[0] + 128) & 0xFF, 30 - sprite.data[1] * 8);
  if (_moveAlongLinearPath(sprite)) {
    sprite.y2 = 0;
    sprite.data[0] = 0;
    sprite.callback = _AnimItemSteal_Step2;
  }
}

/** 1:1 `AnimPresent` (:3016): the gift leaves the attacker and bounces
 *  to the target (target+10 in Y); 1 bounce if partner, 3 otherwise. */
function AnimPresent(sprite: _ESprite): void {
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  InitSpritePosToAnimAttacker(sprite as never, false);
  const targetX = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X);
  const targetY = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y);
  if ((atk ^ 2) === tgt) {  // BATTLE_PARTNER(gBattleAnimAttacker) == gBattleAnimTarget
    sprite.data[6] = targetX;
    sprite.data[7] = targetY + 10;
    _InitItemBagData(sprite, 60);
    sprite.data[3] = 1;
  } else {
    sprite.data[6] = targetX;
    sprite.data[7] = targetY + 10;
    _InitItemBagData(sprite, 60);
    sprite.data[3] = 3;
  }
  sprite.data[4] = 60;
  sprite.invisible = false;
  sprite.callback = _AnimItemSteal_Step1;
}

/** 1:1 `AnimItemSteal` (:3105): the bag leaves the TARGET and bounces to
 *  the ATTACKER (item theft) — exact mirror of AnimPresent. */
function AnimItemSteal(sprite: _ESprite): void {
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  InitSpritePosToAnimTarget(sprite as never, false);
  const attackerX = GetBattlerSpriteCoord(atk, BATTLER_COORD_X);
  const attackerY = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y);
  if ((tgt ^ 2) === atk) {  // BATTLE_PARTNER(gBattleAnimTarget) == gBattleAnimAttacker
    sprite.data[6] = attackerX;
    sprite.data[7] = attackerY + 10;
    _InitItemBagData(sprite, 60);
    sprite.data[3] = 1;
  } else {
    sprite.data[6] = attackerX;
    sprite.data[7] = attackerY + 10;
    _InitItemBagData(sprite, 60);
    sprite.data[3] = 3;
  }
  sprite.data[4] = 60;
  sprite.invisible = false;
  sprite.callback = _AnimItemSteal_Step3;
}

/** 1:1 `AnimItemSteal_Step3` (:3133): like Step1 + bubble SE at the low point
 *  (y2==0) and on arrival. */
function _AnimItemSteal_Step3(sprite: _ESprite): void {
  sprite.data[0] += Math.trunc((sprite.data[3] * 128) / sprite.data[4]);
  if (sprite.data[0] > 127) {
    sprite.data[1]++;
    sprite.data[0] = 0;
  }
  sprite.y2 = Sin((sprite.data[0] + 0x80) & 0xFF, 30 - sprite.data[1] * 8);
  if (sprite.y2 === 0)
    _PlaySE12WithPanning(SE_M_BUBBLE2, SOUND_PAN_TARGET);
  if (_moveAlongLinearPath(sprite)) {
    sprite.y2 = 0;
    sprite.data[0] = 0;
    sprite.callback = _AnimItemSteal_Step2;
    _PlaySE12WithPanning(SE_M_BUBBLE2, SOUND_PAN_ATTACKER);
  }
}

/** 1:1 `gTrickBagCoordinates` (:873) — [dPhase, duration, multiplier(127=end)]. */
const gTrickBagCoordinates: ReadonlyArray<readonly [number, number, number]> = [
  [5, 24, 1],
  [0, 4, 0],
  [8, 16, -1],
  [0, 2, 0],
  [8, 16, 1],
  [0, 2, 0],
  [8, 16, 1],
  [0, 2, 0],
  [8, 16, 1],
  [0, 16, 0],
  [0, 0, 127],
];

/** 1:1 `AnimTrickBag` (:3156): Trick bag — Cos/Sin orbit around
 *  x=120 (non-contest), args [initialY, waveOffset]. */
function AnimTrickBag(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [80, 0];
  if (!sprite.data[0]) {
    // IsContest() == false → non-contest branch only (x=70 elided).
    sprite.data[1] = args[1] | 0;
    sprite.x = 120;
    sprite.y = args[0] | 0;
    sprite.data[2] = args[0] | 0;
    sprite.data[4] = 20;
    sprite.x2 = Cos(sprite.data[1] & 0xFF, 60);
    sprite.y2 = Sin(sprite.data[1] & 0xFF, 20);
    sprite.invisible = false;
    sprite.callback = _AnimTrickBag_Step1;
    if (sprite.data[1] > 0 && sprite.data[1] < 192)
      sprite.subpriority = 31;
    else
      sprite.subpriority = 29;
  }
}

/** 1:1 `AnimTrickBag_Step1` (:3186): accelerated descent (data[4]/10) until
 *  y>78, then affine anim 1 (squish), then Step2. */
function _AnimTrickBag_Step1(sprite: _ESprite): void {
  switch (sprite.data[3]) {
    case 0:
      if (sprite.data[2] > 78) {
        sprite.data[3] = 1;
        _StartSpriteAffineAnim(sprite, 1);
        break;
      } else {
        sprite.data[2] += Math.trunc(sprite.data[4] / 10);
        sprite.data[4] += 3;
        sprite.y = sprite.data[2];
        break;
      }
    case 1: {
      // 1:1 `if (sprite->data[3] && sprite->affineAnimEnded)` — the read goes
      // through a local to avoid TS narrowing (data[3]===1 guaranteed here).
      const d3: number = sprite.data[3];
      if (d3 !== 0 && sprite.affineAnimEnded) {
        sprite.data[0] = 0;
        sprite.data[2] = 0;
        sprite.callback = _AnimTrickBag_Step2;
      }
      break;
    }
  }
}

/** 1:1 `AnimTrickBag_Step2` (:3216): walks gTrickBagCoordinates — phase
 *  data[1] advances by dPhase*mult per frame, subpriority depending on the quadrant. */
function _AnimTrickBag_Step2(sprite: _ESprite): void {
  if (sprite.data[2] === gTrickBagCoordinates[sprite.data[0]][1]) {
    if (gTrickBagCoordinates[sprite.data[0]][2] === 127) {
      sprite.data[0] = 0;
      sprite.callback = _AnimTrickBag_Step3;
    }
    sprite.data[2] = 0;
    sprite.data[0]++;
  } else {
    sprite.data[2]++;
    sprite.data[1] = (gTrickBagCoordinates[sprite.data[0]][0] * gTrickBagCoordinates[sprite.data[0]][2] + sprite.data[1]) & 0xFF;
    // IsContest() == false → active subpriority update.
    if (((sprite.data[1] - 1) & 0xFFFF) < 191)
      sprite.subpriority = 31;
    else
      sprite.subpriority = 29;
    sprite.x2 = Cos(sprite.data[1], 60);
    sprite.y2 = Sin(sprite.data[1], 20);
  }
}

/** 1:1 `AnimTrickBag_Step3` (:3246): flicker 20 frames, then destroy. */
function _AnimTrickBag_Step3(sprite: _ESprite): void {
  if (sprite.data[0] > 20)
    _DestroyAnimSprite(sprite);
  sprite.invisible = sprite.data[0] % 2 !== 0;
  sprite.data[0]++;
}

// ═══════════════════════════ NEEDLE ARM ═════════════════════════════════════

/** 1:1 `AnimNeedleArmSpike` (:3623): spike that converges toward (or diverges from)
 *  the anchor — args [anchor atk/tgt, direction, offsetX, offsetY, duration]. Rotation
 *  set via ArcTan2Neg + TrySetSpriteRotScale. */
function AnimNeedleArmSpike(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  if ((args[4] | 0) === 0) {
    _DestroyAnimSprite(sprite);
  } else {
    let a: number, b: number;
    if ((args[0] | 0) === 0) {
      a = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) & 0xFF;
      b = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET) & 0xFF;
    } else {
      a = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2) & 0xFF;
      b = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET) & 0xFF;
    }
    sprite.data[0] = args[4] | 0;
    if ((args[1] | 0) === 0) {
      sprite.x = (args[2] | 0) + a;
      sprite.y = (args[3] | 0) + b;
      sprite.data[5] = a;
      sprite.data[6] = b;
    } else {
      sprite.x = a;
      sprite.y = b;
      sprite.data[5] = (args[2] | 0) + a;
      sprite.data[6] = (args[3] | 0) + b;
    }
    const x = sprite.x;
    sprite.data[1] = x * 16;
    const y = sprite.y;
    sprite.data[2] = y * 16;
    sprite.data[3] = Math.trunc(((sprite.data[5] - sprite.x) * 16) / (args[4] | 0));
    sprite.data[4] = Math.trunc(((sprite.data[6] - sprite.y) * 16) / (args[4] | 0));
    const c = _ArcTan2Neg(sprite.data[5] - x, sprite.data[6] - y);
    // IsContest() == false → no c -= 0x8000.
    if (sprite.spriteId !== undefined)
      TrySetSpriteRotScale(sprite.spriteId, false, 0x100, 0x100, c);
    sprite.invisible = false;
    sprite.callback = _AnimNeedleArmSpike_Step;
  }
}

/** 1:1 `AnimNeedleArmSpike_Step` (:3681): fixed-point translation /16,
 *  data[0] frames, then DestroySpriteAndMatrix. */
function _AnimNeedleArmSpike_Step(sprite: _ESprite): void {
  if (sprite.data[0]) {
    sprite.data[1] += sprite.data[3];
    sprite.data[2] += sprite.data[4];
    sprite.x = sprite.data[1] >> 4;
    sprite.y = sprite.data[2] >> 4;
    sprite.data[0]--;
  } else {
    DestroySpriteAndMatrix(sprite);
  }
}

// ═══════════════════════ MUSIC NOTES (4 variants) ══════════════════════════

/** 1:1 `AnimCirclingMusicNote` (:3887): note on a Cos(d0,100)/Sin(d0,20) orbit
 *  that falls back down (gravity data[5]+=130>>8) — args [x, y, phase0, dPhase, duration, anim].
 *  Callback assigned THEN called immediately (1:1). */
function AnimCirclingMusicNote(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 2, 48, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  sprite.data[0] = args[2] | 0;
  if (_side(atk) !== 0)  // GetBattlerSide(attacker) != B_SIDE_PLAYER
    sprite.x -= args[0] | 0;
  else
    sprite.x += args[0] | 0;
  _StartSpriteAnim(sprite, args[5] | 0);
  sprite.data[1] = -(args[3] | 0);
  sprite.y += args[1] | 0;
  sprite.data[3] = args[4] | 0;
  sprite.invisible = false;
  sprite.callback = _AnimCirclingMusicNote_Step;
  (sprite.callback as (s: _ESprite) => void)(sprite);
}

/** 1:1 `AnimCirclingMusicNote_Step` (:3905). data[5] = s16 fall speed. */
function _AnimCirclingMusicNote_Step(sprite: _ESprite): void {
  sprite.x2 = Cos(sprite.data[0] & 0xFF, 100);
  sprite.y2 = Sin(sprite.data[0] & 0xFF, 20);
  if (sprite.data[0] < 128)
    sprite.subpriority = 0;
  else
    sprite.subpriority = 14;
  sprite.data[0] = (sprite.data[0] + sprite.data[1]) & 0xFF;
  sprite.data[5] = (sprite.data[5] + 130) & 0xFFFF;
  sprite.y2 += _toS16(sprite.data[5]) >> 8;
  sprite.data[2]++;
  if (sprite.data[2] === sprite.data[3])
    _DestroyAnimSprite(sprite);
}

// decomp defines (:5288) : sMoveTimer=d0, sBlendTableIdx=d1, sBlendTimer=d2,
// sBlendCycleTime=d3, sX=d4, sY=d5, sVelocX=d6, sVelocY=d7.

/** 1:1 `AnimWavyMusicNotes_CalcVelocity` (:5328): Q8 velocity toward the target,
 *  X speed clamped by xSpeedFactor. Returns [velocX, velocY] — `*velocX`/`*velocY`
 *  s16 writes in C → signed wrap _toS16. */
function _AnimWavyMusicNotes_CalcVelocity(x: number, y: number, xSpeedFactor: number): [number, number] {
  if (x < 0) xSpeedFactor = -xSpeedFactor;
  const x2 = x * 256;
  let time = Math.trunc(x2 / xSpeedFactor);
  if (time === 0) time = 1;
  return [_toS16(Math.trunc(x2 / time)), _toS16(Math.trunc((y * 256) / time))];
}

/** 1:1 `AnimWavyMusicNotes` (:5297): note that undulates (Sin ±15) while flying toward
 *  the target — args [anim, blendTableIdx, blendCycleTime]. The rainbow palette
 *  swap only applies if AnimTask_MusicNotesRainbowBlend has loaded the
 *  palettes (otherwise IndexOfSpritePaletteTag → 0xFF, no-op, 1:1). */
function AnimWavyMusicNotes(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0];
  const tgt = _vItf().getTarget?.() ?? 1;
  SetSpriteCoordsToAnimAttackerCoords(sprite as never);
  _StartSpriteAnim(sprite, args[0] | 0);
  const index = IndexOfSpritePaletteTag(gParticlesColorBlendTable[args[1] | 0][0]);
  if (index !== 0xFF)
    _setOamPaletteNum(sprite, index);

  sprite.data[1] = args[1] | 0;   // sBlendTableIdx
  sprite.data[2] = 0;             // sBlendTimer
  sprite.data[3] = args[2] | 0;   // sBlendCycleTime
  // IsContest() == false → real target coords (x=48/y=40 contest elided).
  const x = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2) & 0xFF;
  const y = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET) & 0xFF;

  sprite.data[4] = sprite.x << 4; // sX
  sprite.data[5] = sprite.y << 4; // sY
  const [velocX, velocY] = _AnimWavyMusicNotes_CalcVelocity(x - sprite.x, y - sprite.y, 40);
  sprite.data[6] = velocX;
  sprite.data[7] = velocY;
  sprite.invisible = false;
  sprite.callback = _AnimWavyMusicNotes_Step;
}

/** 1:1 `AnimWavyMusicNotes_Step` (:5344): advances Q4, Sin wave (t*5, 15),
 *  destroy off-screen, optional rainbow palette cycle. */
function _AnimWavyMusicNotes_Step(sprite: _ESprite): void {
  sprite.data[0]++;
  const trigIdx = (sprite.data[0] * 5) % 256;
  sprite.data[4] += sprite.data[6];
  sprite.data[5] += sprite.data[7];
  sprite.x = sprite.data[4] >> 4;
  sprite.y = sprite.data[5] >> 4;
  sprite.y2 = Sin(trigIdx, 15);

  const y = sprite.y;
  if (sprite.x < -16 || sprite.x > DISPLAY_WIDTH + 16 || y < -16 || y > DISPLAY_HEIGHT - 32) {
    DestroySpriteAndMatrix(sprite);
  } else {
    if (sprite.data[3] && ++sprite.data[2] > sprite.data[3]) {
      sprite.data[2] = 0;
      if (++sprite.data[1] > gParticlesColorBlendTable.length - 1)
        sprite.data[1] = 0;
      const index = IndexOfSpritePaletteTag(gParticlesColorBlendTable[sprite.data[1]][0]);
      if (index !== 0xFF)
        _setOamPaletteNum(sprite, index);
    }
  }
}

/** 1:1 `AnimFlyingMusicNotes` (:5377): note ejected from the attacker (velocity
 *  Q4 = offset/5) with a circular Cos/Sin(18) loop after 5 frames —
 *  args [anim, offsetX, offsetY]. NB: args[1] is NEGATED in place on the
 *  opponent's side (1:1 cmd->unk1 *= -1 on gBattleAnimArgs). */
function AnimFlyingMusicNotes(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0];
  const atk = _vItf().getAttacker?.() ?? 0;
  if (_side(atk) === 1)  // B_SIDE_OPPONENT
    args[1] *= -1;

  sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) + (args[1] | 0);
  sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET) + (args[2] | 0);
  _StartSpriteAnim(sprite, args[0] | 0);
  sprite.data[2] = 0;
  sprite.data[3] = 0;
  sprite.data[4] = sprite.x << 4;
  sprite.data[5] = sprite.y << 4;
  sprite.data[6] = Math.trunc(((args[1] | 0) << 4) / 5);
  sprite.data[7] = Math.trunc(((args[2] | 0) << 7) / 5);
  sprite.invisible = false;
  sprite.callback = _AnimFlyingMusicNotes_Step;
}

/** 1:1 `AnimFlyingMusicNotes_Step` (:5396): 48 frames, then destroy. */
function _AnimFlyingMusicNotes_Step(sprite: _ESprite): void {
  sprite.data[4] += sprite.data[6];
  sprite.data[5] += sprite.data[7];
  sprite.x = sprite.data[4] >> 4;
  sprite.y = sprite.data[5] >> 4;
  if (sprite.data[0] > 5 && sprite.data[3] === 0) {
    sprite.data[2] = (sprite.data[2] + 16) & 0xFF;
    sprite.x2 = Cos(sprite.data[2], 18);
    sprite.y2 = Sin(sprite.data[2], 18);
    if (sprite.data[2] === 0)
      sprite.data[3] = 1;
  }
  if (++sprite.data[0] === 48)
    DestroySpriteAndMatrix(sprite);
}

/** 1:1 `AnimBellyDrumHand` (:5415): hand striking the belly, left/right
 *  depending on args[0] (1 → H-flip + x+16); 8 frames, then destroy. */
function AnimBellyDrumHand(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  const atk = _vItf().getAttacker?.() ?? 0;
  let a: number;
  if ((args[0] | 0) === 1) {
    // 1:1 sprite->oam.matrixNum = ST_OAM_HFLIP (non-affine sprite → H-flip bit).
    sprite.hFlip = true;
    a = 16;
  } else {
    a = -16;
  }
  sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) + a;
  sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET) + 8;
  sprite.data[0] = 8;
  sprite.invisible = false;
  sprite.callback = _WaitAnimForDuration;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

/** 1:1 `AnimSlowFlyingMusicNotes` (:5437): note that rises 40px diagonally
 *  (±32 X) while undulating — args [direction, anim, blendTableIdx, phase0]. */
function AnimSlowFlyingMusicNotes(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0];
  SetSpriteCoordsToAnimAttackerCoords(sprite as never);
  sprite.y += 8;
  _StartSpriteAnim(sprite, args[1] | 0);
  const index = IndexOfSpritePaletteTag(gParticlesColorBlendTable[args[2] | 0][0]);
  if (index !== 0xFF)
    _setOamPaletteNum(sprite, index);

  const xDiff = (args[0] | 0) === 0 ? -32 : 32;
  sprite.data[0] = 40;
  sprite.data[1] = sprite.x;
  sprite.data[2] = xDiff + sprite.data[1];
  sprite.data[3] = sprite.y;
  sprite.data[4] = sprite.data[3] - 40;
  InitAnimLinearTranslation(sprite as never);
  sprite.data[5] = args[3] | 0;
  sprite.invisible = false;
  sprite.callback = _AnimSlowFlyingMusicNotes_Step;
}

/** 1:1 `AnimSlowFlyingMusicNotes_Step` (:5461): Sin wave (8/4) on top of
 *  the linear translation, destroy on arrival. */
function _AnimSlowFlyingMusicNotes_Step(sprite: _ESprite): void {
  if (!AnimTranslateLinear(sprite as never)) {
    let xDiff = Sin(sprite.data[5], 8);
    if (sprite.x2 < 0)
      xDiff = -xDiff;
    sprite.x2 += xDiff;
    sprite.y2 += Sin(sprite.data[5], 4);
    sprite.data[5] = (sprite.data[5] + 8) & 0xFF;
  } else {
    _DestroyAnimSprite(sprite);
  }
}

// ═══════════════ THOUGHT BUBBLE / FINGERS (Metronome & co) ══════════════════

/** 1:1 `SetSpriteNextToMonHead` (battle_anim_effects_1.c:5480): places the
 *  sprite next to the mon's head (right on the player's side, left on the opponent's side). */
export function SetSpriteNextToMonHead(battler: number, sprite: _ESprite): void {
  if (_side(battler) === 0)  // B_SIDE_PLAYER
    sprite.x = _GetBattlerSpriteCoordAttr(battler, BATTLER_COORD_ATTR_RIGHT) + 8;
  else
    sprite.x = _GetBattlerSpriteCoordAttr(battler, BATTLER_COORD_ATTR_LEFT) - 8;
  sprite.y = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y_PIC_OFFSET)
    - Math.trunc(_GetBattlerSpriteCoordAttr(battler, BATTLER_COORD_ATTR_HEIGHT) / 4);
}

/** 1:1 `AnimThoughtBubble` (:5490): thought bubble (anim 0/1 opening depending on
 *  the side), args [battler atk/tgt, duration], then closing anim (n+2) and destroy. */
function AnimThoughtBubble(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 60];
  const battler = (args[0] | 0) === 0 ? (_vItf().getAttacker?.() ?? 0) : (_vItf().getTarget?.() ?? 1);
  SetSpriteNextToMonHead(battler, sprite);
  const animNum = _side(battler) === 0 ? 0 : 1;
  sprite.data[0] = args[1] | 0;
  sprite.data[1] = animNum + 2;
  _StartSpriteAnim(sprite, animNum);
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, _AnimThoughtBubble_Step as never);
  sprite.callback = _RunStoredCallbackWhenAnimEnds;
}

/** 1:1 `AnimThoughtBubble_Step` (:5510). */
function _AnimThoughtBubble_Step(sprite: _ESprite): void {
  if (--sprite.data[0] === 0) {
    StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
    _StartSpriteAnim(sprite, sprite.data[1]);
    sprite.callback = _RunStoredCallbackWhenAnimEnds;
  }
}

/** 1:1 `AnimMetronomeFinger` (:5520): Metronome finger next to the head,
 *  args [battler atk/tgt]; appearance affine, then (Step) affine 1 and destroy. */
function AnimMetronomeFinger(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  const battler = (args[0] | 0) === 0 ? (_vItf().getAttacker?.() ?? 0) : (_vItf().getTarget?.() ?? 1);
  SetSpriteNextToMonHead(battler, sprite);
  sprite.data[0] = 0;
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, _AnimMetronomeFinger_Step as never);
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
}

/** 1:1 `AnimMetronomeFinger_Step` (:5536) — shared with AnimFollowMeFinger. */
function _AnimMetronomeFinger_Step(sprite: _ESprite): void {
  if (++sprite.data[0] > 16) {
    _StartSpriteAffineAnim(sprite, 1);
    StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
    sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
  }
}

/** 1:1 `AnimFollowMeFinger` (:5546): "Follow Me" finger above the mon
 *  (ATTR_TOP, min y=10), args [battler atk/tgt]; sinusoidal horizontal sweep. */
function AnimFollowMeFinger(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  const battler = (args[0] | 0) === 0 ? (_vItf().getAttacker?.() ?? 0) : (_vItf().getTarget?.() ?? 1);
  sprite.x = GetBattlerSpriteCoord(battler, BATTLER_COORD_X);
  sprite.y = _GetBattlerSpriteCoordAttr(battler, BATTLER_COORD_ATTR_TOP);
  if (sprite.y <= 9)
    sprite.y = 10;
  sprite.data[0] = 1;
  sprite.data[1] = 0;
  sprite.data[2] = sprite.subpriority ?? 0;
  sprite.data[3] = (sprite.subpriority ?? 0) + 4;
  sprite.data[4] = 0;
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, _AnimFollowMeFinger_Step1 as never);
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
}

/** 1:1 `AnimFollowMeFinger_Step1` (:5570). */
function _AnimFollowMeFinger_Step1(sprite: _ESprite): void {
  if (++sprite.data[4] > 12)
    sprite.callback = _AnimFollowMeFinger_Step2;
}

/** 1:1 `AnimFollowMeFinger_Step2` (:5576): x2 = gSineTable[d1]*3/16 (exact form
 *  (x1>>3)+((x1>>3)>>1)), subpriority toggles depending on the phase; data[0]
 *  turns, then switches to AnimMetronomeFinger_Step. */
function _AnimFollowMeFinger_Step2(sprite: _ESprite): void {
  sprite.data[1] += 4;
  if (sprite.data[1] > 254) {
    if (--sprite.data[0] === 0) {
      sprite.x2 = 0;
      sprite.callback = _AnimMetronomeFinger_Step;
      return;
    } else {
      sprite.data[1] &= 0xFF;
    }
  }
  if (sprite.data[1] > 0x4F)
    sprite.subpriority = sprite.data[3];
  if (sprite.data[1] > 0x9F)
    sprite.subpriority = sprite.data[2];
  const x1 = gSineTable[sprite.data[1]];
  const x2 = x1 >> 3;
  sprite.x2 = (x1 >> 3) + (x2 >> 1);
}

/** 1:1 `AnimTauntFinger` (:5606): taunting finger — anim 0/1 (pointing) depending on the
 *  side, then anim 2/3 (wag); args [battler atk/tgt]. */
function AnimTauntFinger(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0];
  const battler = (args[0] | 0) === 0 ? (_vItf().getAttacker?.() ?? 0) : (_vItf().getTarget?.() ?? 1);
  SetSpriteNextToMonHead(battler, sprite);
  if (_side(battler) === 0) {  // B_SIDE_PLAYER
    _StartSpriteAnim(sprite, 0);
    sprite.data[0] = 2;
  } else {
    _StartSpriteAnim(sprite, 1);
    sprite.data[0] = 3;
  }
  sprite.invisible = false;
  sprite.callback = _AnimTauntFinger_Step1;
}

/** 1:1 `AnimTauntFinger_Step1` (:5631). */
function _AnimTauntFinger_Step1(sprite: _ESprite): void {
  if (++sprite.data[1] > 10) {
    sprite.data[1] = 0;
    _StartSpriteAnim(sprite, sprite.data[0]);
    StoreSpriteCallbackInData6(sprite as never, _AnimTauntFinger_Step2 as never);
    sprite.callback = _RunStoredCallbackWhenAnimEnds;
  }
}

/** 1:1 `AnimTauntFinger_Step2` (:5642). */
function _AnimTauntFinger_Step2(sprite: _ESprite): void {
  if (++sprite.data[1] > 5)
    _DestroyAnimSprite(sprite);
}

// ─── Registration by exact C name (generated templates → ported callbacks) ───
registerAnimCallbacks({
  AnimWavyMusicNotes: AnimWavyMusicNotes as never,
  AnimFlyingMusicNotes: AnimFlyingMusicNotes as never,
  AnimSlowFlyingMusicNotes: AnimSlowFlyingMusicNotes as never,
  AnimBellyDrumHand: AnimBellyDrumHand as never,
  AnimThoughtBubble: AnimThoughtBubble as never,
  AnimMetronomeFinger: AnimMetronomeFinger as never,
  AnimFollowMeFinger: AnimFollowMeFinger as never,
  AnimTauntFinger: AnimTauntFinger as never,
  AnimIngrainRoot: AnimIngrainRoot as never,
  AnimIngrainOrb: AnimIngrainOrb as never,
  AnimPresent: AnimPresent as never,
  AnimTrickBag: AnimTrickBag as never,
  AnimNeedleArmSpike: AnimNeedleArmSpike as never,
  AnimItemSteal: AnimItemSteal as never,
  AnimCirclingMusicNote: AnimCirclingMusicNote as never,
});

// ════════════════════════════════════════════════════════════════════════════
// FRENZY PLANT (2026-06-11, append-only) — AnimFrenzyPlantRoot (:2892),
// reuses _AnimRootFlickerOut (:2918) ported above (now both of its decomp
// callers — AnimIngrainRoot and AnimFrenzyPlantRoot — are ported).
// ════════════════════════════════════════════════════════════════════════════

// 1:1 EWRAM `sFrenzyPlantRootData` (battle_anim_effects_1.c:19-25) —
// decomp comment: "Debug? Written to but never read."
const _sFrenzyPlantRootData = { startX: 0, startY: 0, targetX: 0, targetY: 0 };

/** 1:1 `AnimFrenzyPlantRoot` (battle_anim_effects_1.c:2892): root placed on
 *  the attacker→target PATH (interpolation interpolatePercent/100, C division
 *  truncated), offsets x2/y2, subpriority+30, table anim, then flicker-out.
 *  CMD_ARGS(interpolatePercent, offsetX, offsetY, subpriorityM30, animation,
 *  duration). */
function AnimFrenzyPlantRoot(sprite: _ESprite): void {
  const args = _vItf().getArgs?.() ?? [0, 0, 0, 0, 0, 30];
  const atk = _vItf().getAttacker?.() ?? 0;
  const tgt = _vItf().getTarget?.() ?? 1;
  const attackerX = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
  const attackerY = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET);
  let targetX = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2);
  let targetY = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET);
  targetX -= attackerX;
  targetY -= attackerY;
  sprite.x = attackerX + Math.trunc((targetX * (args[0] | 0)) / 100);
  sprite.y = attackerY + Math.trunc((targetY * (args[0] | 0)) / 100);
  sprite.x2 = args[1] | 0;
  sprite.y2 = args[2] | 0;
  sprite.subpriority = (args[3] | 0) + 30;
  _StartSpriteAnim(sprite, args[4] | 0);
  sprite.data[2] = args[5] | 0;
  sprite.invisible = false;
  sprite.callback = _AnimRootFlickerOut;
  _sFrenzyPlantRootData.startX = sprite.x;
  _sFrenzyPlantRootData.startY = sprite.y;
  _sFrenzyPlantRootData.targetX = targetX;
  _sFrenzyPlantRootData.targetY = targetY;
}

registerAnimCallbacks({ AnimFrenzyPlantRoot: AnimFrenzyPlantRoot as never });
