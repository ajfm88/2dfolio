/**
 * battle_anim_ground.ts — PARTIAL mirror of `src/battle_anim_ground.c`
 * (decomp pokeemeraude): SAND-ATTACK, wave C1b 2026-06-11.
 * gSandAttackDirtSpriteTemplate (:74, ANIM_TAG_MUD_SAND 10074, OAM 8x8) +
 * AnimDirtScatter 1:1: attacker→target projectile with pseudo-random
 * dispersion ±16 (decomp Random2 → deterministic local LCG, soft debt),
 * via battle_anim_mons' linear chain.
 * GFX: mud_sand_0.png (frame 0) + mud_sand.pal (JASC) byte-exact.
 */
import {
  LoadCompressedSpriteSheetUsingHeap, LoadCompressedSpritePaletteUsingHeap,
  GetSpriteTileStartByTag, getRuntime,
} from '../harness/runtime/decomp-globals';
import { registerAnimTemplates } from './engine/battle/battle-anim-registry';
import { registerAnimCallbacks } from './battle_anim';
import {
  StartAnimLinearTranslation, StoreSpriteCallbackInData6, SetCallbackToStoredInData6,
  GetBattlerSpriteCoord, GetBattlerElevation, InitSpritePosToAnimTarget,
  InitAnimArcTranslation, TranslateAnimHorizontalArc,
  BATTLER_COORD_X, BATTLER_COORD_X_2, BATTLER_COORD_Y, BATTLER_COORD_Y_PIC_OFFSET,
} from './battle_anim_mons';
import { gBattlerPartyIndexes } from './engine/battle/state';
import { gEnemyParty, GetMonData, MON_DATA_SPECIES } from './engine/battle/party-storage';
import type { DecompSprite } from '../harness/runtime/decomp-runtime';

export const ANIM_TAG_MUD_SAND = 10074; // ANIM_SPRITES_START + 74

const sSheet = { data: 'gAnimGfx_MudSand', size: 0, tag: ANIM_TAG_MUD_SAND };
const sPal = { data: 'gAnimPal_MudSand', tag: ANIM_TAG_MUD_SAND };
export function LoadAnimMudSandGfx(): void {
  if (GetSpriteTileStartByTag(ANIM_TAG_MUD_SAND) === 0xFFFF) {
    LoadCompressedSpriteSheetUsingHeap(sSheet);
    LoadCompressedSpritePaletteUsingHeap(sPal);
  }
}

function _itf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimSprite?: (s: unknown) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _monSprite(battler: number): DecompSprite | undefined {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
  const rt = (globalThis as Record<string, unknown>).__rt as { gSprites?: Array<DecompSprite | undefined> } | undefined;
  const id = co?.getBattlerMonSpriteId?.(battler);
  return id !== undefined && id >= 0 ? rt?.gSprites?.[id] : undefined;
}
let _dirtSeed = 0x1234;
function _rand2(): number { _dirtSeed = (_dirtSeed * 1103515245 + 24691) & 0xFFFF; return _dirtSeed; }

/** 1:1 `AnimDirtScatter` (battle_anim_ground.c): start at the attacker (+args[0..1]
 *  implicit InitSpritePosToAnimAttacker), arrival at the target ±16 scattered,
 *  duration args[2], linear chain → destroy. */
function AnimDirtScatter(sprite: DecompSprite): void {
  const args = _itf().getArgs?.() ?? [15, 15, 20, 0, 0];
  const atk = _itf().getAttacker?.() ?? 0;
  const tgt = _itf().getTarget?.() ?? 1;
  const monA = _monSprite(atk);
  if (monA) {
    sprite.x = monA.x + (monA.x2 ?? 0) + (((atk & 1) ? -1 : 1) * args[0]);
    sprite.y = monA.y + (monA.y2 ?? 0) + args[1];
  }
  sprite.invisible = false;
  const monT = _monSprite(tgt);
  let xOff = _rand2() & 0x1F;
  let yOff = _rand2() & 0x1F;
  if (xOff > 16) xOff = 16 - xOff;
  if (yOff > 16) yOff = 16 - yOff;
  sprite.data[0] = args[2] || 20;
  sprite.data[2] = ((monT ? monT.x + (monT.x2 ?? 0) : 120) + xOff) & 0xFFFF;
  sprite.data[4] = ((monT ? monT.y + (monT.y2 ?? 0) : 80) + yOff) & 0xFFFF;
  StoreSpriteCallbackInData6(sprite, ((s: DecompSprite) => { _itf().DestroyAnimSprite?.(s); }) as never);
  StartAnimLinearTranslation(sprite);
}

registerAnimTemplates([
  { name: 'gSandAttackDirtSpriteTemplate', tileTag: ANIM_TAG_MUD_SAND, paletteTag: ANIM_TAG_MUD_SAND, oam: { shape: 0, size: 0 }, load: LoadAnimMudSandGfx, callback: AnimDirtScatter as never },
]);

registerAnimCallbacks({ AnimDirtScatter: AnimDirtScatter as never });

// ════════════════════════════════════════════════════════════════════════════
// WAVE 2026-06-11 (continued) — Bonemerang/Bone Club, Mud Sport, Dirt Plume
// (Fissure/Dig) and the Dig mound. 1:1 mirror of battle_anim_ground.c
// :142-286 and :504-558. The templates (gBonemerangSpriteTemplate,
// gSpinningBoneSpriteTemplate, gMudsportMudSpriteTemplate,
// gDirtPlumeSpriteTemplate, gDirtMoundSpriteTemplate) come from the generated
// (BATTLE_ANIM_TEMPLATES): registering the callbacks by C name is enough.
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 `GetBattlerYCoordWithElevation` (battle_anim_mons.c:342), transcribed
 *  locally (not exported by battle_anim_mons.ts): base Y
 *  (BATTLER_COORD_Y) minus the elevation on the OPPONENT's side (flying/floating mons).
 *  IsContest()=false (post-truck); transformSpecies not modeled (branch
 *  !transformSpecies, 1:1 while Transform is inactive); the C's species read on the
 *  player's side is dead (elevation subtracted only if side != PLAYER). */
function _GetBattlerYCoordWithElevation(battler: number): number {
  let y = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y);
  if ((battler & 1) !== 0 /* GetBattlerSide != B_SIDE_PLAYER */) {
    const species = GetMonData(gEnemyParty[gBattlerPartyIndexes[battler]] as never, MON_DATA_SPECIES) as number;
    y -= GetBattlerElevation(battler, species);
  }
  return y;
}

/** 1:1 `WaitAnimForDuration` (battle_anim_mons.c:551), transcribed locally
 *  (not exported by battle_anim_mons.ts): countdown data[0] frames, then
 *  restores the callback stored in data6. */
function _WaitAnimForDuration(sprite: DecompSprite): void {
  if (sprite.data[0] > 0) sprite.data[0]--;
  else SetCallbackToStoredInData6(sprite);
}

/** 1:1 `AnimBonemerangProjectile` (battle_anim_ground.c:142): the bone leaves the
 *  attacker's center in an arc (amplitude -40) toward the target, then returns
 *  (boomerang, see _Step). */
function AnimBonemerangProjectile(sprite: DecompSprite): void {
  const atk = _itf().getAttacker?.() ?? 0;
  const tgt = _itf().getTarget?.() ?? 1;
  sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
  sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.invisible = false;
  sprite.data[0] = 20;
  sprite.data[2] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2);
  sprite.data[4] = GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET);
  sprite.data[5] = -40;
  InitAnimArcTranslation(sprite);
  sprite.callback = AnimBonemerangProjectile_Step;
}

/** 1:1 `AnimBonemerangProjectile_Step` (battle_anim_ground.c:154): arrived at
 *  the target, freezes the position (x+=x2) and launches a reverse arc (amplitude
 *  +40) toward the attacker. */
function AnimBonemerangProjectile_Step(sprite: DecompSprite): void {
  if (TranslateAnimHorizontalArc(sprite)) {
    sprite.x += sprite.x2;
    sprite.y += sprite.y2;
    sprite.y2 = 0;
    sprite.x2 = 0;
    const atk = _itf().getAttacker?.() ?? 0;
    sprite.data[0] = 20;
    sprite.data[2] = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2);
    sprite.data[4] = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET);
    sprite.data[5] = 40;
    InitAnimArcTranslation(sprite);
    sprite.callback = AnimBonemerangProjectile_End;
  }
}

/** 1:1 `AnimBonemerangProjectile_End` (battle_anim_ground.c:171): end of
 *  the return arc → destroy. */
function AnimBonemerangProjectile_End(sprite: DecompSprite): void {
  if (TranslateAnimHorizontalArc(sprite)) _itf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimBoneHitProjectile` (battle_anim_ground.c:184): spinning bone
 *  (Bone Club) that starts just beside the target and crosses it linearly.
 *  args [xOff, yOff, tgtXOff (side mirror), tgtYOff, duration]. */
function AnimBoneHitProjectile(sprite: DecompSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0, 15];
  const atk = _itf().getAttacker?.() ?? 0;
  const tgt = _itf().getTarget?.() ?? 1;
  InitSpritePosToAnimTarget(sprite, true);
  sprite.invisible = false;
  let a2 = args[2] | 0;
  if ((atk & 1) !== 0 /* GetBattlerSide != B_SIDE_PLAYER */) a2 = -a2;
  sprite.data[0] = args[4] | 0;
  sprite.data[2] = (GetBattlerSpriteCoord(tgt, BATTLER_COORD_X_2) + a2) & 0xFFFF;
  sprite.data[4] = (GetBattlerSpriteCoord(tgt, BATTLER_COORD_Y_PIC_OFFSET) + (args[3] | 0)) & 0xFFFF;
  // 1:1 C order: callback = StartAnimLinearTranslation (runs at the
  // NEXT tick, which chains WithFollowup), THEN StoreSpriteCallbackInData6.
  sprite.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(sprite, ((s: DecompSprite) => { _itf().DestroyAnimSprite?.(s); }) as never);
}

/** 1:1 `AnimMudSportDirt` (battle_anim_ground.c:232): Mud Sport mud
 *  particle. args [0=rises/1=falls, x, y]. oam.tileNum++ (FLAT model:
 *  real OAM = rt.gba.oam[oamIndex], the dummy anim table does not touch it). */
function AnimMudSportDirt(sprite: DecompSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0];
  const oam = getRuntime()?.gba?.oam?.[sprite.oamIndex];
  if (oam) oam.tileId += 1;   // sprite->oam.tileNum++;
  sprite.invisible = false;
  if ((args[0] | 0) === 0) {
    const atk = _itf().getAttacker?.() ?? 0;
    sprite.x = GetBattlerSpriteCoord(atk, BATTLER_COORD_X_2) + (args[1] | 0);
    sprite.y = GetBattlerSpriteCoord(atk, BATTLER_COORD_Y_PIC_OFFSET) + (args[2] | 0);
    sprite.data[0] = (args[1] | 0) > 0 ? 1 : -1;
    sprite.callback = AnimMudSportDirtRising;
  } else {
    sprite.x = args[1] | 0;
    sprite.y = args[2] | 0;
    sprite.y2 = -(args[2] | 0);
    sprite.callback = AnimMudSportDirtFalling;
  }
}

/** 1:1 `AnimMudSportDirtRising` (battle_anim_ground.c:251): rises 4px/frame
 *  drifting in X (±1 every 2 frames); destroy above the screen. */
function AnimMudSportDirtRising(sprite: DecompSprite): void {
  if (++sprite.data[1] > 1) {
    sprite.data[1] = 0;
    sprite.x += sprite.data[0];
  }
  sprite.y -= 4;
  if (sprite.y < -4) _itf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimMudSportDirtFalling` (battle_anim_ground.c:264): falls (y2 +4
 *  until 0), then blinks 10 toggles → destroy. */
function AnimMudSportDirtFalling(sprite: DecompSprite): void {
  switch (sprite.data[0]) {
    case 0:
      sprite.y2 += 4;
      if (sprite.y2 >= 0) {
        sprite.y2 = 0;
        sprite.data[0]++;
      }
      break;
    case 1:
      if (++sprite.data[1] > 0) {
        sprite.data[1] = 0;
        sprite.invisible = !sprite.invisible;   // sprite->invisible ^= 1;
        if (++sprite.data[2] === 10) _itf().DestroyAnimSprite?.(sprite);
      }
      break;
  }
}

/** 1:1 `AnimDirtPlumeParticle` (battle_anim_ground.c:504): dirt plume
 *  particle (Fissure/Dig). args [0=attacker/1=target, 0=left/
 *  1=right (inverts xOffset AND args[2]), tgtXOff, tgtYOff, amplitude, duration].
 *  Starts at the mon's foot (Y elevation +30), arc → destroy. */
function AnimDirtPlumeParticle(sprite: DecompSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0, 0, 0, 0];
  const battler = (args[0] | 0) === 0 ? (_itf().getAttacker?.() ?? 0) : (_itf().getTarget?.() ?? 1);
  let xOffset = 24;
  let a2 = args[2] | 0;
  if ((args[1] | 0) === 1) {
    xOffset = -xOffset;   // xOffset *= -1;
    a2 = -a2;             // gBattleAnimArgs[2] *= -1;
  }
  sprite.x = GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2) + xOffset;
  sprite.y = _GetBattlerYCoordWithElevation(battler) + 30;
  sprite.invisible = false;
  sprite.data[0] = args[5] | 0;
  sprite.data[2] = (sprite.x + a2) & 0xFFFF;
  sprite.data[4] = (sprite.y + (args[3] | 0)) & 0xFFFF;
  sprite.data[5] = args[4] | 0;
  InitAnimArcTranslation(sprite);
  sprite.callback = AnimDirtPlumeParticle_Step;
}

/** 1:1 `AnimDirtPlumeParticle_Step` (battle_anim_ground.c:531): end of arc →
 *  destroy. */
function AnimDirtPlumeParticle_Step(sprite: DecompSprite): void {
  if (TranslateAnimHorizontalArc(sprite)) _itf().DestroyAnimSprite?.(sprite);
}

/** 1:1 `AnimDigDirtMound` (battle_anim_ground.c:543): Dig mound,
 *  shown for args[2] frames. The 64x16 image = 2 sprites 32x16 side by side:
 *  args[1] = half (0 left / 1 right) → x +32 and oam.tileNum +8 (FLAT model:
 *  real OAM = rt.gba.oam[oamIndex]). args [0=attacker/1=target,
 *  half, duration]. */
function AnimDigDirtMound(sprite: DecompSprite): void {
  const args = _itf().getArgs?.() ?? [0, 0, 0];
  const battler = (args[0] | 0) === 0 ? (_itf().getAttacker?.() ?? 0) : (_itf().getTarget?.() ?? 1);
  sprite.x = GetBattlerSpriteCoord(battler, BATTLER_COORD_X) - 16 + (args[1] | 0) * 32;
  sprite.y = _GetBattlerYCoordWithElevation(battler) + 32;
  sprite.invisible = false;
  const oam = getRuntime()?.gba?.oam?.[sprite.oamIndex];
  if (oam) oam.tileId += (args[1] | 0) * 8;   // sprite->oam.tileNum += gBattleAnimArgs[1] * 8;
  StoreSpriteCallbackInData6(sprite, ((s: DecompSprite) => { _itf().DestroyAnimSprite?.(s); }) as never);
  sprite.data[0] = args[2] | 0;
  sprite.callback = _WaitAnimForDuration;
}

registerAnimCallbacks({
  AnimBonemerangProjectile: AnimBonemerangProjectile as never,
  AnimBoneHitProjectile: AnimBoneHitProjectile as never,
  AnimMudSportDirt: AnimMudSportDirt as never,
  AnimDirtPlumeParticle: AnimDirtPlumeParticle as never,
  AnimDigDirtMound: AnimDigDirtMound as never,
});

// ─── WAVE F1: AnimTask_HorizontalShake (battle_anim_ground.c.c:575, 14 usages) ───────────
// data: 0=state 1=delay 2=timer 3=maxTime 9+i=spriteIds 13=numBattlers/initialX
// 14=horizOffset 15=initHorizOffset. 3 modes: 5=platforms(BG3) 4=all default=one.
type _HsTask = { taskId: number; data: number[]; func?: unknown };
function _hsItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _hsRt(): { gSprites?: Array<{ x2: number; invisible?: boolean } | undefined> } {
  return ((globalThis as Record<string, unknown>).__rt as never) ?? {};
}
function _hsSpriteId(animBattler: number): number {
  const itf = _hsItf();
  const b = animBattler === 0 ? (itf.getAttacker?.() ?? 0) : animBattler === 1 ? (itf.getTarget?.() ?? 1) : -1;
  if (b < 0) return 0xFF;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  return co?.getBattlerMonSpriteId?.(b) ?? 0xFF;
}
/** 1:1-net `IsBattlerSpriteVisible(i)` + `gBattlerSpriteIds[i]` (shake-all loop
 *  :594-601): the BATTLER i sprite present, alive and not invisible → its id,
 *  otherwise 0xFF. (A mon under Dig/Fly does not shake.) */
function _hsBattlerSpriteIdVisible(battler: number): number {
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  const sid = co?.getBattlerMonSpriteId?.(battler);
  if (sid === undefined || sid === 0xFF || sid < 0) return 0xFF;
  const sp = _hsRt().gSprites?.[sid] as { invisible?: boolean; inUse?: boolean } | undefined;
  return sp && sp.inUse !== false && !sp.invisible ? sid : 0xFF;
}
function AnimTask_HorizontalShake(task: _HsTask): void {
  const itf = _hsItf();
  const a = itf.getArgs?.() ?? [];
  const g = globalThis as Record<string, unknown>;
  const power = (g.__gAnimMovePower as number) ?? 0;
  const off = a[1] !== 0 ? a[1] + 3 : Math.trunc(power / 10) + 3;
  task.data[14] = off;
  task.data[15] = off;
  task.data[3] = a[2];
  task.data[0] = 0; task.data[1] = 0; task.data[2] = 0;
  if (a[0] === 5) { // MAX_BATTLERS_COUNT+1: platforms (BG3)
    task.data[13] = (g.gBattle_BG3_X as number) ?? 0;
    task.func = AnimTask_ShakePlatforms;
  } else if (a[0] === 4) { // MAX_BATTLERS_COUNT: all visible battlers (:592-602)
    let n = 0;
    for (let b = 0; b < 4 /* MAX_BATTLERS_COUNT */; b++) {
      const sid = _hsBattlerSpriteIdVisible(b);
      if (sid !== 0xFF) { task.data[9 + n] = sid; n++; }
    }
    task.data[13] = n;
    task.func = AnimTask_ShakeBattlers;
  } else {
    const sid = _hsSpriteId(a[0]);
    if (sid === 0xFF) { itf.DestroyAnimVisualTask?.(task.taskId); return; }
    task.data[9] = sid;
    task.data[13] = 1;
    task.func = AnimTask_ShakeBattlers;
  }
}
/** 1:1 `AnimTask_ShakePlatforms` (battle_anim_ground.c:619). */
function AnimTask_ShakePlatforms(task: _HsTask): void {
  const g = globalThis as Record<string, unknown>;
  switch (task.data[0]) {
    case 0:
      if (++task.data[1] > 1) {
        task.data[1] = 0;
        g.gBattle_BG3_X = task.data[13] + ((task.data[2] & 1) === 0 ? task.data[15] : -task.data[15]);
        if (++task.data[2] === task.data[3]) { task.data[2] = 0; task.data[14]--; task.data[0]++; }
      }
      break;
    case 1:
      if (++task.data[1] > 1) {
        task.data[1] = 0;
        g.gBattle_BG3_X = task.data[13] + ((task.data[2] & 1) === 0 ? task.data[14] : -task.data[14]);
        if (++task.data[2] === 4) {
          task.data[2] = 0;
          if (--task.data[14] === 0) task.data[0]++;
        }
      }
      break;
    case 2:
      g.gBattle_BG3_X = task.data[13];
      _hsItf().DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
/** 1:1 `SetBattlersXOffsetForShake` (battle_anim_ground.c:708). */
function SetBattlersXOffsetForShake(task: _HsTask): void {
  const xOff = (task.data[2] & 1) === 0
    ? Math.trunc(task.data[14] / 2) + (task.data[14] & 1)
    : -Math.trunc(task.data[14] / 2);
  for (let i = 0; i < task.data[13]; i++) {
    const sp = _hsRt().gSprites?.[task.data[9 + i]];
    if (sp) sp.x2 = xOff;
  }
}
/** 1:1 `AnimTask_ShakeBattlers` (battle_anim_ground.c:666). */
function AnimTask_ShakeBattlers(task: _HsTask): void {
  switch (task.data[0]) {
    case 0:
      if (++task.data[1] > 1) {
        task.data[1] = 0;
        SetBattlersXOffsetForShake(task);
        if (++task.data[2] === task.data[3]) { task.data[2] = 0; task.data[14]--; task.data[0]++; }
      }
      break;
    case 1:
      if (++task.data[1] > 1) {
        task.data[1] = 0;
        SetBattlersXOffsetForShake(task);
        if (++task.data[2] === 4) {
          task.data[2] = 0;
          if (--task.data[14] === 0) task.data[0]++;
        }
      }
      break;
    case 2:
      for (let i = 0; i < task.data[13]; i++) {
        const sp = _hsRt().gSprites?.[task.data[9 + i]];
        if (sp) sp.x2 = 0;
      }
      _hsItf().DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}
import { registerAnimTasks as _hsReg } from './engine/battle/battle-anim-registry';
_hsReg({ AnimTask_HorizontalShake: AnimTask_HorizontalShake as never });

// ─── WAVE F34-SCANLINE: Dig (battle_anim_ground.c.c:288-496) ────────────────────────────
// AnimTask_DigDownMovement/DigUpMovement: the mon dives underground / comes back up.
// SetDigScanlineEffect: scanlines below endY shifted by +240 (BG off-map =
// empty) → the bottom of the mon "vanishes into the ground".
import {
  ScanlineEffect_SetParams as _dgSetParams,
  gScanlineEffectRegBuffers as _dgBufs,
  gScanlineEffect as _dgScan,
  SCANLINE_EFFECT_DMACNT_16BIT as _dgDma16,
  SCANLINE_EFFECT_REG_BG1HOFS as _dgRegBg1H,
  SCANLINE_EFFECT_REG_BG2HOFS as _dgRegBg2H,
  REG_OFFSET_BG0HOFS as _dgRegBase,
} from './scanline_effect';
import { gSineTable as _dgSine } from './trig';
import { GetBattlerSpriteBGPriorityRank as _dgBgRank } from './battle_anim_mons';

const _DG_DISPLAY_WIDTH = 240;
const _DG_DISPLAY_HEIGHT = 160;

type _DgTask = { taskId: number; data: number[]; func?: unknown };
function _dgItf(): { getArgs?: () => number[]; getAttacker?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
type _DgSprite = { x: number; y: number; x2: number; y2: number; invisible?: boolean };
function _dgRt(): { gSprites?: Array<_DgSprite | undefined> } {
  return ((globalThis as Record<string, unknown>).__rt as never) ?? {};
}
function _dgAttackerSpriteId(): number {
  const b = _dgItf().getAttacker?.() ?? 0;
  const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  return co?.getBattlerMonSpriteId?.(b) ?? 0xFF;
}
function _dgBgX(rank: number): number {
  const g = globalThis as Record<string, unknown>;
  return rank === 1 ? ((g.gBattle_BG1_X as number) | 0) : ((g.gBattle_BG2_X as number) | 0);
}
function _dgBgY(rank: number): number {
  const g = globalThis as Record<string, unknown>;
  return rank === 1 ? ((g.gBattle_BG1_Y as number) | 0) : ((g.gBattle_BG2_Y as number) | 0);
}
function _dgSetBgY(rank: number, v: number): void {
  const g = globalThis as Record<string, unknown>;
  if (rank === 1) g.gBattle_BG1_Y = v; else g.gBattle_BG2_Y = v;
}

/** 1:1 `SetDigScanlineEffect(useBG1, y, endY)` (battle_anim_ground.c.c:458). */
function _SetDigScanlineEffect(useBG1: number, y: number, endY: number): void {
  const bgX = _dgBgX(useBG1 === 1 ? 1 : 2);
  const dmaDest = _dgRegBase + (useBG1 === 1 ? _dgRegBg1H : _dgRegBg2H);
  if (y < 0) y = 0;
  while (y < endY) {
    _dgBufs[0][y] = bgX;
    _dgBufs[1][y] = bgX;
    y++;
  }
  while (y < _DG_DISPLAY_HEIGHT) {
    _dgBufs[0][y] = bgX + _DG_DISPLAY_WIDTH;
    _dgBufs[1][y] = bgX + _DG_DISPLAY_WIDTH;
    y++;
  }
  _dgSetParams({ dmaDest, dmaControl: _dgDma16, initState: 1, unused9: 0 });
}

/** 1:1 `AnimTask_DigDownMovement` (battle_anim_ground.c.c:288) — dispatcher + immediate call. */
function AnimTask_DigDownMovement(task: _DgTask): void {
  const args = _dgItf().getArgs?.() ?? [0];
  if (args[0] === 0) task.func = AnimTask_DigBounceMovement;
  else task.func = AnimTask_DigEndBounceMovementSetInvisible;
  (task.func as (t: _DgTask) => void)(task);
}

/** 1:1 `AnimTask_DigBounceMovement` (battle_anim_ground.c:301). */
function AnimTask_DigBounceMovement(task: _DgTask): void {
  switch (task.data[0]) {
    case 0: {
      task.data[10] = _dgAttackerSpriteId();
      task.data[11] = _dgBgRank(_dgItf().getAttacker?.() ?? 0);
      if (task.data[11] === 1) {
        task.data[12] = _dgBgX(1);
        task.data[13] = _dgBgY(1);
      } else {
        task.data[12] = _dgBgX(2);
        task.data[13] = _dgBgY(2);
      }
      const y = _GetBattlerYCoordWithElevation(_dgItf().getAttacker?.() ?? 0) & 0xFF;
      task.data[14] = y - 32;
      task.data[15] = y + 32;
      if (task.data[14] < 0) task.data[14] = 0;
      const sp = _dgRt().gSprites?.[task.data[10]];
      if (sp) sp.invisible = true;
      task.data[0]++;
      break;
    }
    case 1:
      _SetDigScanlineEffect(task.data[11], task.data[14], task.data[15]);
      task.data[0]++;
      break;
    case 2: {
      task.data[2] = (task.data[2] + 6) & 0x7F;
      if (++task.data[4] > 2) {
        task.data[4] = 0;
        task.data[3]++;
      }
      task.data[5] = task.data[3] + ((_dgSine[task.data[2]] ?? 0) >> 4);
      _dgSetBgY(task.data[11], task.data[13] - task.data[5]);
      if (task.data[5] > 63) {
        task.data[5] = 120 - task.data[14];
        _dgSetBgY(task.data[11], task.data[13] - task.data[5]);
        const sp = _dgRt().gSprites?.[task.data[10]];
        if (sp) sp.x2 = _DG_DISPLAY_WIDTH + 32 - sp.x;
        task.data[0]++;
      }
      break;
    }
    case 3:
      _dgScan.state = 3;
      task.data[0]++;
      break;
    case 4: {
      _dgItf().DestroyAnimVisualTask?.(task.taskId);
      const sp = _dgRt().gSprites?.[task.data[10]];
      if (sp) sp.invisible = true;
      break;
    }
  }
}

/** 1:1 `AnimTask_DigEndBounceMovementSetInvisible` (battle_anim_ground.c:371). */
function AnimTask_DigEndBounceMovementSetInvisible(task: _DgTask): void {
  const spriteId = _dgAttackerSpriteId();
  const sp = _dgRt().gSprites?.[spriteId];
  if (sp) {
    sp.invisible = true;
    sp.x2 = 0;
    sp.y2 = 0;
  }
  if (_dgBgRank(_dgItf().getAttacker?.() ?? 0) === 1) _dgSetBgY(1, 0);
  else _dgSetBgY(2, 0);
  _dgItf().DestroyAnimVisualTask?.(task.taskId);
}

/** 1:1 `AnimTask_DigUpMovement` (battle_anim_ground.c.c:386) — dispatcher + immediate call. */
function AnimTask_DigUpMovement(task: _DgTask): void {
  const args = _dgItf().getArgs?.() ?? [0];
  if (args[0] === 0) task.func = AnimTask_DigSetVisibleUnderground;
  else task.func = AnimTask_DigRiseUpFromHole;
  (task.func as (t: _DgTask) => void)(task);
}

/** 1:1 `AnimTask_DigSetVisibleUnderground` (battle_anim_ground.c:398). */
function AnimTask_DigSetVisibleUnderground(task: _DgTask): void {
  switch (task.data[0]) {
    case 0: {
      task.data[10] = _dgAttackerSpriteId();
      const sp = _dgRt().gSprites?.[task.data[10]];
      if (sp) {
        sp.invisible = false;
        sp.x2 = 0;
        sp.y2 = _DG_DISPLAY_HEIGHT - sp.y;
      }
      task.data[0]++;
      break;
    }
    case 1:
      _dgItf().DestroyAnimVisualTask?.(task.taskId);
  }
}

/** 1:1 `AnimTask_DigRiseUpFromHole` (battle_anim_ground.c:417). */
function AnimTask_DigRiseUpFromHole(task: _DgTask): void {
  switch (task.data[0]) {
    case 0: {
      task.data[10] = _dgAttackerSpriteId();
      task.data[11] = _dgBgRank(_dgItf().getAttacker?.() ?? 0);
      if (task.data[11] === 1) task.data[12] = _dgBgX(1);
      else task.data[12] = _dgBgX(2);
      const var0 = _GetBattlerYCoordWithElevation(_dgItf().getAttacker?.() ?? 0) & 0xFF;
      task.data[14] = var0 - 32;
      task.data[15] = var0 + 32;
      task.data[0]++;
      break;
    }
    case 1:
      _SetDigScanlineEffect(task.data[11], 0, task.data[15]);
      task.data[0]++;
      break;
    case 2: {
      const sp = _dgRt().gSprites?.[task.data[10]];
      if (sp) sp.y2 = 96;
      task.data[0]++;
      break;
    }
    case 3: {
      const sp = _dgRt().gSprites?.[task.data[10]];
      if (sp) {
        sp.y2 -= 8;
        if (sp.y2 === 0) {
          _dgScan.state = 3;
          task.data[0]++;
        }
      } else {
        _dgScan.state = 3;
        task.data[0]++;
      }
      break;
    }
    case 4:
      _dgItf().DestroyAnimVisualTask?.(task.taskId);
      break;
  }
}

_hsReg({
  AnimTask_DigDownMovement: AnimTask_DigDownMovement as never,
  AnimTask_DigUpMovement: AnimTask_DigUpMovement as never,
});

// ─── WAVE F36: AnimTask_IsPowerOver99 (battle_anim_ground.c.c:734) ──────────────────────
/** 1:1 → gBattleAnimArgs[15] = power > 99 (Magnitude). */
function AnimTask_IsPowerOver99(task: { taskId: number }): void {
  const itf = _dgItf() as { getArgs?: () => number[]; getAnimMovePower?: () => number; DestroyAnimVisualTask?: (id: number) => void };
  const args = itf.getArgs?.();
  if (args) args[15] = ((itf.getAnimMovePower?.() ?? 0) > 99) ? 1 : 0;
  itf.DestroyAnimVisualTask?.(task.taskId);
}
_hsReg({ AnimTask_IsPowerOver99: AnimTask_IsPowerOver99 as never });

// --- WAVE F65b: PositionFissureBgOnBattler (battle_anim_ground.c.c:740-775) -------------
// Wedges BG3 (the fissure) onto the battler: offsets set then HELD by a
// wait task until the signal args[7] == arg2 (then reset 0/0).
function _pfItf(): { getArgs?: () => number[]; getAttacker?: () => number; getTarget?: () => number; DestroyAnimVisualTask?: (id: number) => void } {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as never) ?? {};
}
function _pfSetBg3(x: number, y: number): void {
  const g = globalThis as Record<string, unknown>;
  g.gBattle_BG3_X = x;
  g.gBattle_BG3_Y = y;
}

/** 1:1 AnimTask_PositionFissureBgOnBattler (battle_anim_ground.c.c:740). */
function AnimTask_PositionFissureBgOnBattler(task: { taskId: number }): void {
  const itf = _pfItf();
  const args = itf.getArgs?.() ?? [1, 1, -1];
  const battler = (args[0] & 1) ? (itf.getTarget?.() ?? 1) : (itf.getAttacker?.() ?? 0);
  const rt = (globalThis as Record<string, unknown>).__rt as { CreateTask?: (f: unknown, p: number) => number; gTasks?: { data: number[] }[] } | undefined;
  const newId = rt?.CreateTask?.((tk: { taskId: number; data: number[] }) => _WaitForFissureCompletion(tk), args[1] | 0) ?? -1;
  const newTask = newId >= 0 ? rt?.gTasks?.[newId] : undefined;
  if (newTask) {
    newTask.data[1] = (32 - GetBattlerSpriteCoord(battler, 2)) & 0x1FF;
    newTask.data[2] = (64 - GetBattlerSpriteCoord(battler, 3)) & 0xFF;
    _pfSetBg3(newTask.data[1], newTask.data[2]);
    newTask.data[3] = args[2] | 0;
  }
  itf.DestroyAnimVisualTask?.(task.taskId);
}
/** 1:1 WaitForFissureCompletion. */
function _WaitForFissureCompletion(task: { taskId: number; data: number[] }): void {
  const args = _pfItf().getArgs?.();
  const rt = (globalThis as Record<string, unknown>).__rt as { DestroyTask?: (id: number) => void } | undefined;
  if (args && ((args[7] << 16) >> 16) === task.data[3]) {
    _pfSetBg3(0, 0);
    rt?.DestroyTask?.(task.taskId);
  } else {
    _pfSetBg3(task.data[1], task.data[2]);
  }
}
_hsReg({ AnimTask_PositionFissureBgOnBattler: AnimTask_PositionFissureBgOnBattler as never });
