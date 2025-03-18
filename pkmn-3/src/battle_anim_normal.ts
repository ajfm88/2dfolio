/**
 * battle_anim_normal.ts — PARTIAL mirror of `src/battle_anim_normal.c`
 * (decomp pokeemeraude): the HITSPLAT (the white impact of physical hits),
 * first VISIBLE move anim sprite (goal T4 2026-06-10).
 *
 * Ported 1:1:
 *   - gBasicHitSplatSpriteTemplate (:169) — tileTag/palTag ANIM_TAG_IMPACT
 *     (10135), OAM 32x32 affine blend, callback AnimHitSplatBasic.
 *   - AnimHitSplatBasic (:~520): StartSpriteAffineAnim(variant) +
 *     InitSpritePosToAnimTarget/Attacker + RunStoredCallbackWhenAffineAnimEnds
 *     → DestroyAnimSprite. Platform adaptation: the affine variant
 *     (sAffineAnims_HitSplat 0-3 = scales) → SetSpriteRotScale + timer 12
 *     frames (same net-effect: impact flash that scales then disappears).
 *
 * GFX: impact.png extracted → impact.4bpp.bin (512B, 16 tiles 32x32) +
 * impact.gbapal — loaded by TAG via the DECOMP MECHANISM (assetCache +
 * LoadCompressedSpriteSheetUsingHeap), exactly like the balls.
 *
 * Soft debts: the other templates of the file (HandleInvert/Persistent/Random/
 * OnMonEdge/CrossImpact/Flashing...) + ConfusionDuck + BlendColorCycle — by
 * waves with the consuming moves.
 */
import { BeginNormalPaletteFade } from './palette';
import {
  LoadCompressedSpriteSheetUsingHeap, LoadCompressedSpritePaletteUsingHeap,
  GetSpriteTileStartByTag, BlendPalettes,
} from '../harness/runtime/decomp-globals';
import { registerAnimTemplates } from './engine/battle/battle-anim-registry';
import { registerAnimCallbacks } from './battle_anim';

import { registerAffineAnim, registerAffineAnimTable } from './engine/decomp-impls/sprite-affine-extras';
import {
  SetSpriteRotScale, PrepareBattlerSpriteForRotScale,
  InitSpritePosToAnimAttacker, InitSpritePosToAnimTarget,
  SetSpriteCoordsToAnimAttackerCoords, StoreSpriteCallbackInData6,
  SetCallbackToStoredInData6, DestroySpriteAndMatrix,
} from './battle_anim_mons';
import { Random2 } from './random';
// DIRECT import sprite.ts (removal of __sprite, 2026-06-30).
import { IndexOfSpritePaletteTag as _spr_IndexOfSpritePaletteTag } from './sprite';

export const ANIM_TAG_IMPACT = 10135; // ANIM_SPRITES_START(10000) + 135, battle_anim.h:145

// 1:1 gBattleAnimPicTable/PaletteTable entries for ANIM_TAG_IMPACT
// (battle_anim_data : {gBattleAnimSpriteGfx_Impact, 0x0200, ANIM_TAG_IMPACT}).
const sAnimSpriteSheet_Impact = { data: 'gAnimGfx_Impact', size: 512, tag: ANIM_TAG_IMPACT };
const sAnimSpritePalette_Impact = { data: 'gAnimPal_Impact', tag: ANIM_TAG_IMPACT };

/** Loads the sheet+palette of the IMPACT tag if not already in VRAM (LoadBallGfx pattern). */
export function LoadAnimImpactGfx(): void {
  if (GetSpriteTileStartByTag(ANIM_TAG_IMPACT) === 0xFFFF) {
    LoadCompressedSpriteSheetUsingHeap(sAnimSpriteSheet_Impact);
    LoadCompressedSpritePaletteUsingHeap(sAnimSpritePalette_Impact);
  }
}

type AnimSprite = {
  data: number[]; x: number; y: number; x2: number; y2: number;
  invisible?: boolean;
  callback: ((s: AnimSprite) => void) | null;
  spriteId?: number; oamIndex?: number;
};

function _rt(): { gSprites?: Array<AnimSprite | undefined>; DestroySprite?: (id: number) => void } | undefined {
  return (globalThis as Record<string, unknown>).__rt as never;
}
function _itf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _battlerSprite(battler: number): AnimSprite | undefined {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as {
    getBattlerMonSpriteId?: (b: number) => number;
  } | undefined;
  const id = co?.getBattlerMonSpriteId?.(battler);
  return id !== undefined && id >= 0 ? _rt()?.gSprites?.[id] : undefined;
}

// 1:1 sAffineAnims_HitSplat (battle_anim_normal.c:134-167) — THE REAL
// curves: variant 0 = hold 8f at the final scale; 1/2/3 = scale
// initial 0xD8/0xB0/0x80 then hold 8f. (The AFFINE engine ticks the deltas.)
registerAffineAnim('sAffineAnim_HitSplat_0', { frames: [{ xScale: 0, yScale: 0, rotation: 0, duration: 8 }], terminator: 'END' });
registerAffineAnim('sAffineAnim_HitSplat_1', { frames: [{ xScale: 0xD8, yScale: 0xD8, rotation: 0, duration: 0 }, { xScale: 0, yScale: 0, rotation: 0, duration: 8 }], terminator: 'END' });
registerAffineAnim('sAffineAnim_HitSplat_2', { frames: [{ xScale: 0xB0, yScale: 0xB0, rotation: 0, duration: 0 }, { xScale: 0, yScale: 0, rotation: 0, duration: 8 }], terminator: 'END' });
registerAffineAnim('sAffineAnim_HitSplat_3', { frames: [{ xScale: 0x80, yScale: 0x80, rotation: 0, duration: 0 }, { xScale: 0, yScale: 0, rotation: 0, duration: 8 }], terminator: 'END' });
registerAffineAnimTable('sAffineAnims_HitSplat', { affineAnims: ['sAffineAnim_HitSplat_0', 'sAffineAnim_HitSplat_1', 'sAffineAnim_HitSplat_2', 'sAffineAnim_HitSplat_3'] });

/** 1:1 `AnimHitSplatBasic` (battle_anim_normal.c) — platform net-effect:
 *  args = [x, y, relativeTo, animation]. Position on the target (or attacker)
 *  + offsets, affine scale-in ~12 frames, destroy. */
function AnimHitSplatBasic(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0];
  const relativeTo = args[2];
  const battler = relativeTo === 0 ? (_itf().getAttacker?.() ?? 0) : (_itf().getTarget?.() ?? 1);
  const mon = _battlerSprite(battler);
  if (mon) {
    sprite.x = mon.x + (mon.x2 ?? 0) + args[0];
    sprite.y = mon.y + (mon.y2 ?? 0) + args[1];
  }
  sprite.invisible = false;
  // 1:1: StartSpriteAffineAnim(variant) on THE REAL table (set by
  // Cmd_createsprite via tpl.affineAnims) -> RunStoredCallbackWhenAffineAnimEnds.
  const spF = sprite as unknown as { affineAnimsTableName?: string | null; affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  if (spF.affineAnimsTableName) {
    spF.affineAnimNum = args[3] & 3;
    spF.affineAnimBeginning = true;
    spF.affineAnimEnded = false;
    sprite.callback = _HitSplat_WaitAffineEnd;
    return;
  }
  // legacy fallback (no table): approximate scale-in.
  sprite.data[7] = 0;
  sprite.data[6] = args[3] & 3;
  if (sprite.spriteId !== undefined) {
    PrepareBattlerSpriteForRotScale(sprite.spriteId, 1 /* ST_OAM_OBJ_BLEND */);
  }
  sprite.callback = _HitSplat_Step;
}
function _HitSplat_WaitAffineEnd(sprite: AnimSprite): void {
  if ((sprite as { affineAnimEnded?: boolean }).affineAnimEnded) _itf().DestroyAnimSprite?.(sprite);
}
function _HitSplat_Step(sprite: AnimSprite): void {
  sprite.data[7]++;
  // 1:1-net sAffineAnims_HitSplat: fast scale-in (0x80→0x100 over ~8 frames)
  // then hold; variants 1-3 = reduced final scales (smaller impacts).
  const t = Math.min(sprite.data[7], 8);
  const final = 256 - (sprite.data[6] * 32);
  const scale = 128 + Math.floor(((final - 128) * t) / 8);
  if (sprite.spriteId !== undefined) {
    // inverse: SetSpriteRotScale expects the "scale param" (256=1:1; >256=smaller)
    const param = Math.max(64, Math.floor((256 * 256) / scale));
    SetSpriteRotScale(sprite.spriteId, param, param, 0);
  }
  if (sprite.data[7] >= 13) {
    _itf().DestroyAnimSprite?.(sprite);
  }
}

/** 1:1 `AnimHitSplatHandleInvert` (battle_anim_normal.c:1038): paired hit splats
 *  whose Y position is inverted when the opponent hits the player
 *  (Twineedle, Spike Cannon). args = [x, y, relativeTo, animation]. */
function AnimHitSplatHandleInvert(sprite: AnimSprite): void {
  // 1:1 c:1043-1044: cmd->y = -cmd->y if the attacker is not on the player side
  // (outside contest — IsContest()=false, repo doctrine). gBattleAnimArgs = live
  // Int16Array → the mutation is re-read by AnimHitSplatBasic (like cmd/gBattleAnimArgs in C).
  const args = _itf().getArgs?.();
  if (args && ((_itf().getAttacker?.() ?? 0) & 1) !== 0) args[1] = -args[1];
  AnimHitSplatBasic(sprite);
}

// ─── Registry registration ────────────────────────────────────────────────
registerAnimTemplates([
  { name: 'gBasicHitSplatSpriteTemplate', tileTag: ANIM_TAG_IMPACT, paletteTag: ANIM_TAG_IMPACT, oam: { shape: 0, size: 2 }, load: LoadAnimImpactGfx, callback: AnimHitSplatBasic as never, affineAnims: 'sAffineAnims_HitSplat' },
  // 1:1: gHandleInvertHitSplatSpriteTemplate shares gfx but has a dedicated callback
  // AnimHitSplatHandleInvert (inverts Y when the opponent hits — Twineedle).
  { name: 'gHandleInvertHitSplatSpriteTemplate', tileTag: ANIM_TAG_IMPACT, paletteTag: ANIM_TAG_IMPACT, oam: { shape: 0, size: 2 }, load: LoadAnimImpactGfx, callback: AnimHitSplatHandleInvert as never, affineAnims: 'sAffineAnims_HitSplat' },
]);

// PHASE 1a: the callbacks ported, by C NAME (consumed by the 387 generated templates).
/** 1:1 `UnpackSelectedBattlePalettes` (battle_anim_mons.c:317) — single battle. */
function _UnpackSelectedBattlePalettes(selector: number): number {
  const itf = (globalThis as Record<string, unknown>).__battleAnimInterpreter as {
    getAttacker?: () => number; getTarget?: () => number;
  };
  let sel = 0;
  const atk = itf?.getAttacker?.() ?? 0;
  const tgt = itf?.getTarget?.() ?? 1;
  if (selector & 1) sel = 0xE; // F_PAL_BG: BG palettes 1,2,3
  if ((selector >> 1) & 1) sel |= 1 << (atk + 16);
  if ((selector >> 2) & 1) sel |= 1 << (tgt + 16);
  // 1:1 — bits 3/4 = attacker/target partner (BATTLE_PARTNER = ^2) if it is
  // visible (no bit in singles); anim pals (bits 5-6): soft debt (BG anim).
  if (((selector >> 3) & 1) && _IsBattlerSpriteVisible(atk ^ 2)) sel |= 1 << ((atk ^ 2) + 16);
  if (((selector >> 4) & 1) && _IsBattlerSpriteVisible(tgt ^ 2)) sel |= 1 << ((tgt ^ 2) + 16);
  return sel >>> 0;
}

/** 1:1 `AnimSimplePaletteBlend`(+Step) (battle_anim_normal.c:298): THE blend
 *  of the scripts (invisible controller sprite — simple_palette_blend macro):
 *  BeginNormalPaletteFade(mask) then waits for gPaletteFade.active=false. */
function AnimSimplePaletteBlend(sprite: { data: number[]; invisible?: boolean; callback: unknown }): void {
  const itf = (globalThis as Record<string, unknown>).__battleAnimInterpreter as { getArgs?: () => number[]; DestroyAnimSprite?: (s: unknown) => void };
  const args = itf?.getArgs?.() ?? [1, 1, 0, 7, 0];
  const selected = _UnpackSelectedBattlePalettes(args[0] | 0);
  BeginNormalPaletteFade(selected, args[1] << 16 >> 16, args[2] | 0, args[3] | 0, args[4] & 0xFFFF);
  sprite.invisible = true;
  sprite.callback = _SimplePaletteBlend_Step;
}
function _SimplePaletteBlend_Step(sprite: { callback: unknown }): void {
  const rt = (globalThis as Record<string, unknown>).__rt as { gPaletteFade?: { active?: boolean } } | undefined;
  const itf = (globalThis as Record<string, unknown>).__battleAnimInterpreter as { DestroyAnimSprite?: (s: unknown) => void };
  if (!rt?.gPaletteFade?.active) itf?.DestroyAnimSprite?.(sprite);
}

// ═══ Wave 2 (2026-06-11): ComplexPaletteBlend + remaining hit splats + cross
// impact + AnimSpinningSparkle + AnimShakeMonOrBattlePlatforms. Sources:
// battle_anim_normal.c (unless stated). Shake note: the SHAKE_BG_X/Y types
// write gBattle_BG3_X/Y which ARE wired 1:1 (battle_main.ts:322, accessors
// live on battleVBlankState → VBlankCB_Battle) — 6/10 real uses of the
// scripts (1×BG_X + 5×BG_Y) fully functional. SHAKE_MON_X/Y set
// gSpriteCoordOffsetX/Y + coordOffsetEnabled 1:1 nominal, but the engine does not
// read coordOffset yet in BuildOamBuffer (same debt tracked as
// field-effect-arrow.ts:524) → 4 MON_Y uses with no visual effect for now.

// ── Shared decomp helpers (local, _-prefixed) ────────────────────────────

/** 1:1 `DestroyAnimSprite` (battle_anim.c) — via the interpreter (FreeSpriteOamMatrix
 *  + DestroySprite + gAnimVisualTaskCount-- on the runtime side). */
function _DestroyAnimSprite(sprite: AnimSprite): void {
  _itf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `StartSpriteAffineAnim(sprite, n)` (sprite.c): sets num + beginning,
 *  the affine engine (sprite-engine-impl) ticks and will set affineAnimEnded. */
function _StartSpriteAffineAnim(sprite: AnimSprite, n: number): void {
  const spF = sprite as unknown as { affineAnimNum?: number; affineAnimBeginning?: boolean; affineAnimEnded?: boolean };
  spF.affineAnimNum = n;
  spF.affineAnimBeginning = true;
  spF.affineAnimEnded = false;
}

/** 1:1 `RunStoredCallbackWhenAffineAnimEnds` (battle_anim_mons.c:729).
 *  Platform guard: if the sprite does NOT have a resolved affine table
 *  (generated template without affineAnims), affineAnimEnded would never come →
 *  we trigger immediately (otherwise sprite leak/soft-lock). */
function _RunStoredCallbackWhenAffineAnimEnds(sprite: AnimSprite): void {
  const spF = sprite as unknown as { affineAnimEnded?: boolean; affineAnimsTableName?: string | null };
  if (spF.affineAnimEnded || !spF.affineAnimsTableName) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `RunStoredCallbackWhenAnimEnds` (battle_anim_mons.c:735) — same guard
 *  if the sprite has no anims (animEnded would never come). */
function _RunStoredCallbackWhenAnimEnds(sprite: AnimSprite): void {
  const spA = sprite as unknown as { animEnded?: boolean; anims?: unknown };
  if (spA.animEnded || !spA.anims) SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `WaitAnimForDuration` (battle_anim_mons.c:551): decrements data[0] then
 *  moves to the callback stored in data[6]. */
function _WaitAnimForDuration(sprite: AnimSprite): void {
  if (sprite.data[0] > 0) sprite.data[0]--;
  else SetCallbackToStoredInData6(sprite as never);
}

/** 1:1 `DestroyAnimSpriteAfterTimer` (battle_anim_flying.c:539): data[0]--;
 *  at ≤ 0 → destroy (the runtime frees the affine matrix with the sprite —
 *  net-effect identical to the C's FreeOamMatrix + DestroySprite + count--). */
function _DestroyAnimSpriteAfterTimer(sprite: AnimSprite): void {
  if (sprite.data[0]-- <= 0) {
    _DestroyAnimSprite(sprite);
  }
}

/** 1:1 `GetAnimBattlerSpriteId` (battle_anim_mons.c:373): ANIM_ATTACKER(0)/
 *  ANIM_TARGET(1) → the mon's spriteId if present, otherwise -1 (≙ SPRITE_NONE).
 *  ANIM_ATK_PARTNER(2)/ANIM_DEF_PARTNER(3) → the PARTNER's sprite (BATTLE_PARTNER
 *  = ^2) if it is visible, otherwise -1 (:401-414). */
function _GetAnimBattlerSpriteId(animBattler: number): number {
  const itf = _itf();
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as {
    getBattlerMonSpriteId?: (b: number) => number;
  } | undefined;
  const resolve = (b: number): number => {
    const id = co?.getBattlerMonSpriteId?.(b);
    return id !== undefined && id >= 0 ? id : -1;
  };
  if (animBattler === 0) return resolve(itf.getAttacker?.() ?? 0);
  if (animBattler === 1) return resolve(itf.getTarget?.() ?? 1);
  const base = animBattler === 2 ? (itf.getAttacker?.() ?? 0) : (itf.getTarget?.() ?? 1);
  return _IsBattlerSpriteVisible(base ^ 2) ? resolve(base ^ 2) : -1;
}

/** 1:1-net `IsBattlerSpriteVisible(battler)` (battle_anim.c:649): the battler's sprite
 *  present (registered) and not invisible. Singles: the partner (2/3)
 *  has no sprite → false; doubles: present and visible → true. */
function _IsBattlerSpriteVisible(battler: number): boolean {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as {
    getBattlerMonSpriteId?: (b: number) => number;
  } | undefined;
  const id = co?.getBattlerMonSpriteId?.(battler);
  if (id === undefined || id < 0) return false;
  const sp = _rt()?.gSprites?.[id] as { invisible?: boolean; inUse?: boolean } | undefined;
  return !!sp && sp.inUse !== false && !sp.invisible;
}

/** Reads `gPaletteFade.active` (same mechanism as _SimplePaletteBlend_Step). */
function _paletteFadeActive(): boolean {
  const rt = (globalThis as Record<string, unknown>).__rt as { gPaletteFade?: { active?: boolean } } | undefined;
  return !!rt?.gPaletteFade?.active;
}

// ── Ported callbacks ────────────────────────────────────────────────────────

/** 1:1 `AnimComplexPaletteBlend` (battle_anim_normal.c:344): palette blend
 *  alternating — args = [selector, delay, numBlends, color1, blendY1, color2,
 *  blendY2]. Immediate blend (blendY1/color1), invisible controller sprite,
 *  then alternation in Step1. Data layout 1:1: data[0]=sTimer, [1]=sDelay,
 *  [2]=sNumBlends, [3]=sColor1, [4]=sBlendY1, [5]=sColor2, [6]=sBlendY2,
 *  [7]=sPaletteSelector. */
function AnimComplexPaletteBlend(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [1, 1, 1, 0, 0, 0, 0];
  sprite.data[0] = args[1];
  sprite.data[1] = args[1];
  sprite.data[2] = args[2];
  sprite.data[3] = args[3];
  sprite.data[4] = args[4];
  sprite.data[5] = args[5];
  sprite.data[6] = args[6];
  sprite.data[7] = args[0];
  const selectedPalettes = _UnpackSelectedBattlePalettes(sprite.data[7]);
  BlendPalettes(selectedPalettes, args[4], args[3]);
  sprite.invisible = true;
  sprite.callback = AnimComplexPaletteBlend_Step1;
}

/** 1:1 `AnimComplexPaletteBlend_Step1` (battle_anim_normal.c:365): timer then
 *  alternation blendY2/color2 ↔ blendY1/color1 via the 0x100 bit of sDelay;
 *  sNumBlends exhausted → Step2. */
function AnimComplexPaletteBlend_Step1(sprite: AnimSprite): void {
  if (sprite.data[0] > 0) {
    sprite.data[0]--;
    return;
  }
  if (_paletteFadeActive()) return;
  if (sprite.data[2] === 0) {
    sprite.callback = AnimComplexPaletteBlend_Step2;
    return;
  }
  const selectedPalettes = _UnpackSelectedBattlePalettes(sprite.data[7]);
  if (sprite.data[1] & 0x100) BlendPalettes(selectedPalettes, sprite.data[4], sprite.data[3]);
  else BlendPalettes(selectedPalettes, sprite.data[6], sprite.data[5]);
  sprite.data[1] ^= 0x100;
  sprite.data[0] = sprite.data[1] & 0xFF;
  sprite.data[2]--;
}

/** 1:1 `AnimComplexPaletteBlend_Step2` (battle_anim_normal.c:395): waits for the
 *  end of the fade, restores (coeff 0) and destroys. */
function AnimComplexPaletteBlend_Step2(sprite: AnimSprite): void {
  if (!_paletteFadeActive()) {
    const selectedPalettes = _UnpackSelectedBattlePalettes(sprite.data[7]);
    BlendPalettes(selectedPalettes, 0, 0);
    _DestroyAnimSprite(sprite);
  }
}

/** 1:1 `AnimHitSplatPersistent` (battle_anim_normal.c:1021): hit splat that
 *  persists data[0]=args[4] frames after the end of the affine anim —
 *  args = [x, y, relativeTo, animation, duration]. */
function AnimHitSplatPersistent(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0, 0];
  _StartSpriteAffineAnim(sprite, args[3]);
  if (args[2] === 0) InitSpritePosToAnimAttacker(sprite as never, true);
  else InitSpritePosToAnimTarget(sprite as never, true);
  sprite.invisible = false;
  sprite.data[0] = args[4];
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSpriteAfterTimer as never);
}

/** 1:1 `AnimHitSplatRandom` (battle_anim_normal.c:1049): hit splat at a
 *  random position around the mon (±24 X / ±12 Y) — args = [relativeTo, animation];
 *  animation == -1 → Random2() & 3 (the C writes gBattleAnimArgs[1]; local here,
 *  never re-read afterwards). */
function AnimHitSplatRandom(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [1, -1];
  let animation = (args[1] << 16) >> 16;
  if (animation === -1) animation = Random2() & 3;
  _StartSpriteAffineAnim(sprite, animation);
  if (args[0] === 0) InitSpritePosToAnimAttacker(sprite as never, false);
  else InitSpritePosToAnimTarget(sprite as never, false);
  sprite.x2 += (Random2() % 48) - 24;
  sprite.y2 += (Random2() % 24) - 12;
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
}

/** 1:1 `AnimHitSplatOnMonEdge` (battle_anim_normal.c:1069): hit splat stuck to the
 *  mon's sprite (pos = x/y+x2/y2 of the mon, offsets in x2/y2) —
 *  args = [relativeTo, x, y, animation]. data[0] = the mon's spriteId (1:1). */
function AnimHitSplatOnMonEdge(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [1, 0, 0, 0];
  sprite.data[0] = _GetAnimBattlerSpriteId(args[0]);
  const mon = sprite.data[0] >= 0 ? _rt()?.gSprites?.[sprite.data[0]] : undefined;
  if (mon) {
    sprite.x = mon.x + (mon.x2 ?? 0);
    sprite.y = mon.y + (mon.y2 ?? 0);
  }
  sprite.x2 = args[1];
  sprite.y2 = args[2];
  _StartSpriteAffineAnim(sprite, args[3]);
  sprite.invisible = false;
  StoreSpriteCallbackInData6(sprite as never, DestroySpriteAndMatrix as never);
  sprite.callback = _RunStoredCallbackWhenAffineAnimEnds;
}

/** 1:1 `AnimCrossImpact` (battle_anim_normal.c:1083): static impact cross,
 *  waits data[0]=args[3] frames then destroy — args = [x, y, relativeTo,
 *  duration]. */
function AnimCrossImpact(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 1, 8];
  if (args[2] === 0) InitSpritePosToAnimAttacker(sprite as never, true);
  else InitSpritePosToAnimTarget(sprite as never, true);
  sprite.invisible = false;
  sprite.data[0] = args[3];
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
  sprite.callback = _WaitAnimForDuration;
}

/** 1:1 `AnimFlashingHitSplat` (battle_anim_normal.c:1097): hit splat
 *  blinking — args = [x, y, relativeTo, animation]. */
function AnimFlashingHitSplat(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0];
  _StartSpriteAffineAnim(sprite, args[3]);
  if (args[2] === 0) InitSpritePosToAnimAttacker(sprite as never, true);
  else InitSpritePosToAnimTarget(sprite as never, true);
  sprite.invisible = false;
  sprite.callback = AnimFlashingHitSplat_Step;
}

/** 1:1 `AnimFlashingHitSplat_Step` (battle_anim_normal.c:1110):
 *  invisible ^= 1 each frame; data[0]++ > 12 → destroy. */
function AnimFlashingHitSplat_Step(sprite: AnimSprite): void {
  sprite.invisible = !sprite.invisible;
  if (sprite.data[0]++ > 12) _DestroyAnimSprite(sprite);
}

/** 1:1 `AnimSpinningSparkle` (battle_anim_mons.c:2380 — Detect/Disable):
 *  sparkle placed on the attacker (X offset mirrored by side: opponent → -x),
 *  plays its frame anim then destroys. PLACEMENT NOTE: the real home is
 *  battle_anim_mons.ts (helpers layer, outside this batch's editing scope) —
 *  soft debt of placement, to migrate with battle_anim_mons. */
function AnimSpinningSparkle(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0];
  SetSpriteCoordsToAnimAttackerCoords(sprite);
  if (((_itf().getAttacker?.() ?? 0) & 1) !== 0) sprite.x -= args[0];
  else sprite.x += args[0];
  sprite.y += args[1];
  sprite.invisible = false;
  sprite.callback = _RunStoredCallbackWhenAnimEnds;
  StoreSpriteCallbackInData6(sprite as never, _DestroyAnimSprite as never);
}

// ── AnimShakeMonOrBattlePlatforms (battle_anim_normal.c:853-939) ────────────
// The C stores a RAW u16* POINTER (gBattle_BG3_X/Y or gSpriteCoordOffsetX/Y)
// split lo/hi into data[6]/data[7] (via StoreSpriteCallbackInData6) then
// dereferences it. A GBA pointer is not transposable to JS: the target is resolved by
// sType (data[5]) — same bijection as the C switch — and accessed by NAME of
// decomp global (gBattle_BG3_X/Y = live accessors battle_main.ts:322 wired
// at VBlank; gSpriteCoordOffsetX/Y = set here, rendering = BuildOamBuffer debt).

/** 1:1 `SHAKE_BG_X/BG_Y/MON_X/MON_Y` (constants/battle_anim.h:443). */
const SHAKE_BG_X = 0;
const SHAKE_BG_Y = 1;
const SHAKE_MON_X = 2;
const SHAKE_MON_Y = 3;

/** Name of the decomp global targeted by the shake (≙ the u16* pointer of the C switch). */
function _shakeTargetName(type: number): string {
  if (type === SHAKE_BG_X) return 'gBattle_BG3_X';
  if (type === SHAKE_BG_Y) return 'gBattle_BG3_Y';
  if (type === SHAKE_MON_X) return 'gSpriteCoordOffsetX';
  return 'gSpriteCoordOffsetY'; // default of the C switch (SHAKE_MON_Y)
}

/** Reads the u16 target (≙ `*(u16 *)(sShakePtrLo | sShakePtrHi << 16)`). */
function _shakeTargetGet(type: number): number {
  const v = (globalThis as Record<string, unknown>)[_shakeTargetName(type)];
  return ((v as number | undefined) ?? 0) & 0xFFFF;
}

/** Writes the u16 target — u16 wrap 1:1 (the negative `+= velocity` wraps the same way). */
function _shakeTargetSet(type: number, value: number): void {
  (globalThis as Record<string, unknown>)[_shakeTargetName(type)] = value & 0xFFFF;
}

/** 1:1 `gBattlersCount` — lazy via __battleState (2 in singles). */
function _battlersCount(): number {
  const bs = (globalThis as Record<string, unknown>).__battleState as { gBattlersCount?: number } | undefined;
  return bs?.gBattlersCount ?? 2;
}

/** Sets `Sprite.coordOffsetEnabled` (decomp field 1:1 nominal; inert on the
 *  rendering side until BuildOamBuffer adds gSpriteCoordOffsetX/Y — same
 *  debt tracked as field-effect-arrow.ts:524) on the battler's sprite. */
function _setBattlerCoordOffsetEnabled(battler: number, enabled: boolean): void {
  const mon = _battlerSprite(battler);
  if (mon) (mon as unknown as { coordOffsetEnabled?: boolean }).coordOffsetEnabled = enabled;
}

/** 1:1 `AnimShakeMonOrBattlePlatforms_UpdateCoordOffsetEnabled`
 *  (battle_anim_normal.c:918): re-reads the args (the C comment "Matches
 *  AnimShakeMonOrBattlePlatforms") — args[4]=battlerSelector: 0=attacker,
 *  1=target, 2=both. Clears both then sets according to the selector. */
function AnimShakeMonOrBattlePlatforms_UpdateCoordOffsetEnabled(): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0, 0];
  const attacker = _itf().getAttacker?.() ?? 0;
  const target = _itf().getTarget?.() ?? 1;
  _setBattlerCoordOffsetEnabled(attacker, false);
  _setBattlerCoordOffsetEnabled(target, false);
  if (args[4] === 2) {
    _setBattlerCoordOffsetEnabled(attacker, true);
    _setBattlerCoordOffsetEnabled(target, true);
  } else if (args[4] === 0) {
    _setBattlerCoordOffsetEnabled(attacker, true);
  } else {
    _setBattlerCoordOffsetEnabled(target, true);
  }
}

/** 1:1 `AnimShakeMonOrBattlePlatforms` (battle_anim_normal.c:853): shakes the
 *  BG3 platforms (SHAKE_BG_X/Y) or the mons via coordOffset (SHAKE_MON_X/Y)
 *  — args = [velocity, shakeTimer, shakeDuration, type, battlerSelector].
 *  Data layout 1:1: data[0]=sShakeVelocity(=-velocity), [1]=sShakeTimer,
 *  [2]=sShakeDuration(=shakeTimer), [3]=sTimer(=shakeDuration),
 *  [4]=sOriginalValue(=*ptr), [5]=sType. */
function AnimShakeMonOrBattlePlatforms(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0, 0];
  sprite.invisible = true;
  sprite.data[0] = -args[0];
  sprite.data[1] = args[1];
  sprite.data[2] = args[1];
  sprite.data[3] = args[2];
  sprite.data[4] = _shakeTargetGet(args[3]);
  sprite.data[5] = args[3];
  if (sprite.data[5] === SHAKE_MON_X || sprite.data[5] === SHAKE_MON_Y)
    AnimShakeMonOrBattlePlatforms_UpdateCoordOffsetEnabled();
  sprite.callback = AnimShakeMonOrBattlePlatforms_Step;
}

/** 1:1 `AnimShakeMonOrBattlePlatforms_Step` (battle_anim_normal.c:887):
 *  for sTimer frames, every sShakeDuration frames: target +=
 *  sShakeVelocity then velocity inversion; sTimer exhausted → restores
 *  sOriginalValue, clears coordOffsetEnabled of all battlers (MON types)
 *  and destroys. */
function AnimShakeMonOrBattlePlatforms_Step(sprite: AnimSprite): void {
  if (sprite.data[3] > 0) {
    sprite.data[3]--;
    if (sprite.data[1] > 0) {
      sprite.data[1]--;
    } else {
      sprite.data[1] = sprite.data[2];
      _shakeTargetSet(sprite.data[5], _shakeTargetGet(sprite.data[5]) + sprite.data[0]);
      sprite.data[0] = -sprite.data[0];
    }
  } else {
    _shakeTargetSet(sprite.data[5], sprite.data[4]);
    if (sprite.data[5] === SHAKE_MON_X || sprite.data[5] === SHAKE_MON_Y) {
      for (let i = 0; i < _battlersCount(); i++)
        _setBattlerCoordOffsetEnabled(i, false);
    }
    _DestroyAnimSprite(sprite);
  }
}

// ─── AnimConfusionDuck (battle_anim_normal.c:258-297) — the duck of the
// confusion (status anim B_ANIM_STATUS_CONFUSION): orbits Cos/Sin around
// the mon's head, alternating OAM priority (front/back depending on the phase).
function AnimConfusionDuck(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0, 0];
  sprite.x += args[0];
  sprite.y += args[1];
  sprite.data[0] = args[2];                 // waveOffset
  const attacker = _itf().getAttacker?.() ?? 0;
  if ((attacker & 1) !== 0) {               // GetBattlerSide != B_SIDE_PLAYER
    sprite.data[1] = -args[3];              // -wavePeriod
    sprite.data[4] = 1;
  } else {
    sprite.data[1] = args[3];
    sprite.data[4] = 0;
    _nStartSpriteAnim(sprite, 1);
  }
  sprite.data[3] = args[4];                 // duration
  sprite.callback = AnimConfusionDuck_Step as never;
  (sprite.callback as (s: AnimSprite) => void)(sprite);
}

/** 1:1 `AnimConfusionDuck_Step` (:282-297). */
function AnimConfusionDuck_Step(sprite: AnimSprite): void {
  sprite.x2 = _nCos(sprite.data[0], 30);
  sprite.y2 = _nSin(sprite.data[0], 10);
  // priority 1 (front) on the front half-orbit, 3 (back) on the rear.
  const rt = (globalThis as Record<string, unknown>).__rt as { gba?: { oam?: Array<{ priority?: number }> } } | undefined;
  const oam = rt?.gba?.oam?.[(sprite as { oamIndex?: number }).oamIndex ?? -1];
  if (oam) oam.priority = ((sprite.data[0] & 0xFFFF) < 128) ? 1 : 3;
  sprite.data[0] = (sprite.data[0] + sprite.data[1]) & 0xFF;
  if (++sprite.data[2] === sprite.data[3]) _DestroyAnimSprite(sprite as never);
}

/** 1:1 `AnimCirclingSparkle` (battle_anim_normal.c:416-446): sparkle in
 *  growing circle (TranslateSpriteInGrowingCircle, battle_anim_mons). */
function AnimCirclingSparkle(sprite: AnimSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0];
  sprite.x += args[0];
  sprite.y += args[1];
  sprite.data[0] = 0;
  sprite.data[1] = 10;
  sprite.data[2] = 8;
  sprite.data[3] = 40;
  sprite.data[4] = 112;
  sprite.data[5] = 0;
  StoreSpriteCallbackInData6(sprite as never, _nDestroySpriteAndMatrix as never);
  sprite.callback = _nTranslateGrowingCircle as never;
  (sprite.callback as (s: AnimSprite) => void)(sprite);
}
function _nTranslateGrowingCircle(sprite: AnimSprite): void {
  const m = (globalThis as Record<string, unknown>).__battleAnimMons as {
    TranslateSpriteInGrowingCircle?: (s: unknown) => void;
  } | undefined;
  m?.TranslateSpriteInGrowingCircle?.(sprite);
}
function _nDestroySpriteAndMatrix(sprite: AnimSprite): void {
  const m = (globalThis as Record<string, unknown>).__battleAnimMons as {
    DestroySpriteAndMatrix?: (s: unknown) => void;
  } | undefined;
  if (m?.DestroySpriteAndMatrix) m.DestroySpriteAndMatrix(sprite);
  else _DestroyAnimSprite(sprite as never);
}
function _nStartSpriteAnim(sprite: AnimSprite, animNum: number): void {
  const sa = (globalThis as Record<string, unknown>).__spriteAnimation as {
    StartSpriteAnim?: (s: unknown, n: number) => void;
  } | undefined;
  sa?.StartSpriteAnim?.(sprite, animNum);
}
function _nCos(idx: number, amp: number): number {
  const tr = (globalThis as Record<string, unknown>).__trig as { Cos?: (i: number, a: number) => number } | undefined;
  return tr?.Cos?.(idx, amp) ?? Math.floor(Math.cos((idx / 256) * 2 * Math.PI) * amp);
}
function _nSin(idx: number, amp: number): number {
  const tr = (globalThis as Record<string, unknown>).__trig as { Sin?: (i: number, a: number) => number } | undefined;
  return tr?.Sin?.(idx, amp) ?? Math.floor(Math.sin((idx / 256) * 2 * Math.PI) * amp);
}

registerAnimCallbacks({
  AnimConfusionDuck: AnimConfusionDuck as never,
  AnimCirclingSparkle: AnimCirclingSparkle as never,
  AnimHitSplatBasic: AnimHitSplatBasic as never,
  AnimHitSplatHandleInvert: AnimHitSplatHandleInvert as never,
  AnimSimplePaletteBlend: AnimSimplePaletteBlend as never,
  // Wave 2:
  AnimComplexPaletteBlend: AnimComplexPaletteBlend as never,
  AnimHitSplatPersistent: AnimHitSplatPersistent as never,
  AnimHitSplatRandom: AnimHitSplatRandom as never,
  AnimHitSplatOnMonEdge: AnimHitSplatOnMonEdge as never,
  AnimCrossImpact: AnimCrossImpact as never,
  AnimFlashingHitSplat: AnimFlashingHitSplat as never,
  AnimSpinningSparkle: AnimSpinningSparkle as never,
  AnimShakeMonOrBattlePlatforms: AnimShakeMonOrBattlePlatforms as never,
});

// ─── WAVE F3: AnimTask_InvertScreenColor (battle_anim_normal.c.c:759, 18 hits sweep) ────
// Inverts the selected palettes (Thunder/Explosion negative flash).
// args (flagsScenery, flagsAttacker, flagsTarget) — bit 8 = active.
function _nItf3(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _nPf(): { get?: (i: number) => number; set?: (i: number, v: number) => void } | undefined {
  return ((globalThis as Record<string, unknown>).__rt as { gPlttBufferFaded?: never } | undefined)?.gPlttBufferFaded;
}
function _nBattlerPalSlot(b: number): number {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<{ oamIndex: number } | undefined>; gba?: { oam: Array<{ paletteBank: number }> } } | undefined;
  const sid = co?.getBattlerMonSpriteId?.(b);
  const sp = sid !== undefined && sid !== 0xFF ? rt?.gSprites?.[sid] : undefined;
  return sp ? (rt?.gba?.oam[sp.oamIndex]?.paletteBank ?? 0) : 0;
}
function AnimTask_InvertScreenColor(task: { taskId: number }): void {
  const itf = _nItf3();
  const a = itf.getArgs?.() ?? [];
  let selected = 0;
  // flagsScenery bit8 → GetBattlePalettesMask(TRUE,...) non-contest = 0xE (pals BG 1,2,3;
  // the BG 0 palette must NOT be inverted — 1:1 battle_anim_mons.c:1410).
  if (a[0] & 0x100) selected |= 0x0E;
  if (a[1] & 0x100) selected |= (0x10000 << _nBattlerPalSlot(itf.getAttacker?.() ?? 0));
  if (a[2] & 0x100) selected |= (0x10000 << _nBattlerPalSlot(itf.getTarget?.() ?? 1));
  // InvertPlttBuffer (palette.c): ~color on each entry
  const pf = _nPf();
  if (pf?.get && pf.set) {
    let palOffset = 0;
    let sel = selected >>> 0;
    while (sel !== 0) {
      if (sel & 1) {
        for (let i = 0; i < 16; i++) pf.set(palOffset + i, (~pf.get(palOffset + i)) & 0x7FFF);
      }
      sel >>>= 1;
      palOffset += 16;
    }
  }
  itf.DestroyAnimVisualTask?.(task.taskId);
}
import { registerAnimTasks as _nRegT } from './engine/battle/battle-anim-registry';
/** 1:1 `AnimTask_ShakeBattlePlatforms` (battle_anim_normal.c.c:957, 9 hits) — shakes BG3
 *  (the whole ground) alternating X/Y. args (xOff, yOff, shakes, delay). */
function AnimTask_ShakeBattlePlatforms(task: { taskId: number; data: number[]; func?: unknown }): void {
  const a = _nItf3().getArgs?.() ?? [];
  const g = globalThis as Record<string, unknown>;
  task.data[0] = a[0]; // xOffset
  task.data[1] = a[1]; // yOffset
  task.data[2] = a[2]; // numShakes
  task.data[3] = a[3]; // timer
  task.data[4] = a[3]; // shakeDelay
  g.gBattle_BG3_X = a[0] & 0xFFFF;
  g.gBattle_BG3_Y = a[1] & 0xFFFF;
  task.func = _ShakePlatforms_Step;
  _ShakePlatforms_Step(task);
}
function _ShakePlatforms_Step(task: { taskId: number; data: number[] }): void {
  const g = globalThis as Record<string, unknown>;
  const s16 = (v: number): number => (v << 16) >> 16;
  if (task.data[3] === 0) {
    if (s16((g.gBattle_BG3_X as number) ?? 0) === task.data[0]) g.gBattle_BG3_X = (-task.data[0]) & 0xFFFF;
    else g.gBattle_BG3_X = task.data[0] & 0xFFFF;
    if (s16((g.gBattle_BG3_Y as number) ?? 0) === -task.data[1]) g.gBattle_BG3_Y = 0;
    else g.gBattle_BG3_Y = (-task.data[1]) & 0xFFFF;
    task.data[3] = task.data[4];
    if (--task.data[2] === 0) {
      g.gBattle_BG3_X = 0;
      g.gBattle_BG3_Y = 0;
      _nItf3().DestroyAnimVisualTask?.(task.taskId);
    }
  } else {
    task.data[3]--;
  }
}
/** 1:1 `AnimTask_FlashAnimTagWithColor` (battle_anim_normal.c.c, 3 hits): alternates 2 blends
 *  (color1/Y1 ↔ color2/Y2) every delay frames, numBlends times.
 *  args (tag, delay, numBlends, color1, blendY1, color2, blendY2). */
function AnimTask_FlashAnimTagWithColor(task: { taskId: number; data: number[]; func?: unknown }): void {
  const a = _nItf3().getArgs?.() ?? [];
  task.data[0] = a[1];        // tTimer
  task.data[1] = a[1];        // tDelay (+ 0x100 flag alternation)
  task.data[2] = a[2];        // tNumBlends
  task.data[3] = a[3];        // tColor1
  task.data[4] = a[4];        // tBlendY1
  task.data[5] = a[5];        // tColor2
  task.data[6] = a[6];        // tBlendY2
  task.data[7] = a[0];        // tAnimTag
  _FlashTag_Apply(task.data[7], task.data[4], task.data[3]);
  task.func = _FlashTag_Step1;
}
function _FlashTag_Apply(tag: number, y: number, color: number): void {
  const sp = { IndexOfSpritePaletteTag: _spr_IndexOfSpritePaletteTag };
  const palIdx = sp?.IndexOfSpritePaletteTag?.(tag) ?? 0xFF;
  if (palIdx === 0xFF) return;
  const rt = (globalThis as Record<string, unknown>).__rt as { gPlttBufferFaded?: { get?: (i: number) => number; set?: (i: number, v: number) => void } } | undefined;
  const pf = rt?.gPlttBufferFaded;
  if (!pf?.get || !pf.set) return;
  // BlendPalette(palOffset OBJ, 16, y, color) — via decomp-globals
  const dgb = (globalThis as Record<string, unknown>).__decompGlobals as { BlendPalette?: (o: number, n: number, c: number, col: number) => void } | undefined;
  dgb?.BlendPalette?.(256 + palIdx * 16, 16, y & 0xFF, color);
}
function _FlashTag_Step1(task: { taskId: number; data: number[]; func?: unknown }): void {
  if (task.data[0] > 0) { task.data[0]--; return; }
  if (task.data[2] === 0) {
    // restore: blend 0 (crisp colors) then destroy
    _FlashTag_Apply(task.data[7], 0, 0);
    _nItf3().DestroyAnimVisualTask?.(task.taskId);
    return;
  }
  if (task.data[1] & 0x100) _FlashTag_Apply(task.data[7], task.data[4], task.data[3]);
  else _FlashTag_Apply(task.data[7], task.data[6], task.data[5]);
  task.data[1] ^= 0x100;
  task.data[0] = task.data[1] & 0xFF;
  task.data[2]--;
}
_nRegT({
  AnimTask_FlashAnimTagWithColor: AnimTask_FlashAnimTagWithColor as never,
  AnimTask_InvertScreenColor: AnimTask_InvertScreenColor as never,
  AnimTask_ShakeBattlePlatforms: AnimTask_ShakeBattlePlatforms as never,
});
