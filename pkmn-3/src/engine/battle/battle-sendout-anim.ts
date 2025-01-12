/**
 * battle-sendout-anim.ts — 1:1 port of the `src/pokeball.c` SEND-OUT sequence
 * (= "the trainer throws its ball, the mon emerges"). It is DISTINCT from the capture throw
 * (battle-ball-throw.ts = SpriteCB_BallThrow + shakes).
 *
 * Decomp chain:
 *   DoPokeballSendOutAnimation (pokeball.c:335) creates the ball at the thrower.
 *     POKEBALL_PLAYER_SENDOUT: ball at (24,68), callback SpriteCB_PlayerMonSendOut_1.
 *   SpriteCB_PlayerMonSendOut_1/2 (pokeball.c:911-978): parabolic arc toward the
 *     mon (data[0]=25 frames, target = GetBattlerSpriteCoord mon, data[5]=-30 amplitude),
 *     then callback = SpriteCB_ReleaseMonFromBall.
 *   SpriteCB_ReleaseMonFromBall (pokeball.c:750):
 *     StartSpriteAnim(ball,1) [ball opens] + AnimateBallOpenParticles +
 *     LaunchBallFadeMonTask(TRUE,...) [white silhouette→color] +
 *     reveal mon + StartSpriteAffineAnim(BATTLER_AFFINE_EMERGE) [the mon grows] + cry.
 *   SpriteCB_PlayerMonFromBall (battle_main.c:2987): waits for sprite->affineAnimEnded →
 *     StartSpriteAffineAnim(0) [NORMAL] + front anim.
 *
 * Reuses the PROVEN primitives of system/pokeball-effects.ts (= the same as
 * CreatePokeballSpriteToReleaseMon Birch + the starter screen): affine emerge +
 * particles + palette fade. Ball asset = /decomp/em/balls/poke.png 16x16, same
 * VRAM offset 0x4000 as battle-ball-throw.ts (never simultaneous: intro vs mid-battle capture).
 *
 * battle-flow.ts integration: startSendOut() at state PLAYER_SENDOUT + tickSendOut()
 * in the central tick (gated ~60fps, like tickBallThrow). The status (idle/active/done)
 * is polled by the state machine.
 */

import { getRuntime, FreeSpriteTilesByTag } from '../../../harness/runtime/decomp-globals';
import type { DecompRuntime } from '../../../harness/runtime/decomp-runtime';
import { LoadSpritePalette, AllocSpriteTiles, AllocSpriteTileRange, GetSpriteTileStartByTag, IndexOfSpritePaletteTag, DestroySprite, AllocOamMatrix, FreeOamMatrix } from '../../sprite';
import {
  SetUpForReleaseAffineAnim, TearDownReleaseAffineAnim,
  LaunchBallFadeMonTask, AnimateBallOpenParticlesForPokeball,
} from '../../battle_anim_throw';
import { BALL_POKE } from '../../../include/pokeball';
import { BeginAffineAnim } from '../decomp-impls/sprite-engine-impl';
import { gSineTable, ST_OAM_AFFINE_DOUBLE } from '../../../harness/runtime/decomp-helpers';
import { loadTileBin, loadGbaPal } from '../../../harness/gba/png-loader';
import { ANIMCMD_FRAME, ANIMCMD_END, type AnimCmd } from '../../sprite';
import { setActiveBattler } from './state';
import { PlayCry_ByMode } from '../../sound';
import { CRY_MODE_NORMAL } from '../../../include/constants/sound';
import { resolveDecompConstant } from '../../../harness/runtime/decomp-constants';
import { DoPokeballSendOutAnimation } from '../../pokeball';
import { POKEBALL_PLAYER_SENDOUT } from '../../../include/pokeball';
// GFX ball gate (#22): the ball sheet/palette must be in assetCache (a single shared instance,
// decomp-globals.ts:153) BEFORE the SYNC getAsset of LoadBallGfx, otherwise BLACK BLOCK.
import { assetCache } from '../../../harness/runtime/decomp-globals';

// Poke Ball asset 16x16. VRAM via the 1:1 decomp ALLOCATOR (`AllocSpriteTiles`) — NO MORE
// hardcoded offset (the old 0x4000 overwrote the player mon's tiles; 0x5800 was a
// fragile patch). Tiles are dynamically allocated in free space → zero
// possible collision, like the decomp (LoadBallGfx → sheet tag → AllocSpriteTiles).
const POKE_BALL_URL = '/decomp/em/balls/poke.png';
// We load the INDEXED asset (.4bpp.bin + .gbapal), NOT the RGB PNG — cf. _ensureBallAsset.
const POKE_BALL_PAL_URL = '/decomp/em/balls/poke.gbapal';
const BALL_TILE_COUNT = 4;   // 16×16 = 4 tiles 8×8
const TAG_SENDOUT_BALL = 'BATTLE_SENDOUT_BALL';
const TAG_SENDOUT_BALL_PAL = 'BATTLE_SENDOUT_BALL_PAL';
let _ballTileStart = -1;     // allocated tile (= tileId base of the ball)
let _ballPaletteSlot = -1;
let _ballAssetLoaded = false;

// 1:1 decomp: index into gAffineAnims_BattleSpritePlayerSide/OpponentSide.
const BATTLER_AFFINE_NORMAL = 0;
const BATTLER_AFFINE_EMERGE = 1;   // = sAffineAnim_Battler_Emerge

// ─── 1:1 port of the PLAYER throw arc (battle_anim_mons.c) ────────────────
// SpriteCB_PlayerMonSendOut_2 is NOT a simple sine: the arc has an APEX phase
// (HIBYTE(data[7]) ∈ [35,80)) where the translation slows to 1/3 (deltas /3 + data[0]
// decrements 1 frame in 3) + the ball spins → it HOVERS at the top, then drops
// down to monY+24 (= THE GROUND, not the center). ~42 frames total (vs 25 for a flat arc).
// We faithfully port InitAnimLinearTranslation / AnimTranslateLinear /
// TranslateAnimHorizontalArc (battle_anim_mons.c:1065/1111/794) + InitAnimArcTranslation:785.
interface ArcState {
  d0: number; d1: number; d2: number; d3: number; d4: number;
  d5: number; d6: number; d7: number; affineParam: number;
}
/** 1:1 Sin(index, amplitude) = (gSineTable[index] * amplitude) >> 8. */
function _arcSin(index: number, amplitude: number): number {
  return (gSineTable(index & 0xFF) * amplitude) >> 8;
}
/** 1:1 InitAnimLinearTranslation (1065): d1=startX,d2=destX,d3=startY,d4=destY on input
 *  → computes xDelta→d1, yDelta→d2 (bit 0 = sign), d3=d4=0. */
function _initLinear(a: ArcState): void {
  const x = a.d2 - a.d1;
  const y = a.d4 - a.d3;
  const movingLeft = x < 0, movingUp = y < 0;
  let xDelta = (Math.abs(x) << 8) & 0xFFFF;
  let yDelta = (Math.abs(y) << 8) & 0xFFFF;
  xDelta = (xDelta / a.d0) | 0;
  yDelta = (yDelta / a.d0) | 0;
  xDelta = movingLeft ? (xDelta | 1) : (xDelta & ~1);
  yDelta = movingUp ? (yDelta | 1) : (yDelta & ~1);
  a.d1 = xDelta & 0xFFFF; a.d2 = yDelta & 0xFFFF; a.d3 = 0; a.d4 = 0;
}
/** 1:1 AnimTranslateLinear (1111): sets ball.x2/y2 from the deltas; true when d0=0. */
function _animLinear(a: ArcState, ball: { x2: number; y2: number }): boolean {
  if (!a.d0) return true;
  const v1 = a.d1, v2 = a.d2;
  const x = (a.d3 + v1) & 0xFFFF;
  const y = (a.d4 + v2) & 0xFFFF;
  ball.x2 = (v1 & 1) ? -(x >> 8) : (x >> 8);
  ball.y2 = (v2 & 1) ? -(y >> 8) : (y >> 8);
  a.d3 = x; a.d4 = y;
  a.d0--;
  return false;
}
/** 1:1 TranslateAnimHorizontalArc (794): linear translation + sine bump on y2. */
function _translateArc(a: ArcState, ball: { x2: number; y2: number }): boolean {
  if (_animLinear(a, ball)) return true;
  a.d7 = (a.d7 + a.d6) & 0xFFFF;
  ball.y2 += _arcSin((a.d7 >> 8) & 0xFF, a.d5);
  return false;
}

interface SendOutState {
  phase: number;        // 1=arc throw, 2=release(once), 3=emerge wait
  frame: number;
  ballSpriteId: number;
  monSpriteId: number;
  side: 'player' | 'opponent';
  monPalNum: number;
  species: string;
  startX: number; startY: number;
  endX: number; endY: number;
  arc: ArcState | null; // 1:1 PLAYER throw arc (null on the opponent side = placed without arc)
  emergeWaitFrames: number;
  ballRotation: number; // 1:1 sAffineAnim_BallRotate_4: accumulated s16 rotation (<<8)
  fadeTaskId: number;   // task of the white flash (LaunchBallFadeMonTask) — we wait for its end
}

let _so: SendOutState | null = null;
let _status: 'idle' | 'active' | 'done' = 'idle';
let _lastFrameCounter = -1;

/** Pre-loads the ball sprite once (= decomp LoadCompressedSpriteSheet). */
async function _ensureBallAsset(): Promise<void> {
  if (_ballAssetLoaded) return;
  const rt = getRuntime();
  if (!rt) return;
  try {
    // 1:1 decomp: allocate FREE tiles (zero collision) then load the ball into them.
    _ballTileStart = AllocSpriteTiles(BALL_TILE_COUNT);
    if (_ballTileStart < 0) { console.warn('[sendout] no free VRAM tiles for the ball'); return; }
    AllocSpriteTileRange(TAG_SENDOUT_BALL, _ballTileStart, BALL_TILE_COUNT);
    // ⚠️ We load the INDEXED asset (poke.4bpp.bin + poke.gbapal), NOT the RGB PNG.
    // poke.png has a WHITE BACKGROUND (255,255,255) identical to the ball's white → the
    // RGB→4bpp conversion keys the white as index 0 (transparent) → the light parts of the ball
    // become transparent = HOLES (especially visible when the ball spins).
    // The .4bpp.bin preserves the original indices: index 0 = transparent corners,
    // index 5 = OPAQUE white of the ball (same RGB 248,248,248 but index ≠ 0). 1:1 decomp
    // gBallGfx_Poke (poke.4bpp.bin) + gBallPal_Poke (poke.gbapal).
    const binBytes = await loadTileBin(POKE_BALL_URL, 4);
    const palColors = await loadGbaPal(POKE_BALL_PAL_URL);
    // Writes ONLY frame 0 (16×16 = 4 tiles = 128 bytes). poke.4bpp.bin has 3 frames
    // (closed/half-open/open) but the send-out does not open the ball by frame anim
    // (it disappears), so frames 1-2 are useless. Direct write to objVram
    // (= what LoadCompressedSpriteSheet does, but without re-quantizing the indices).
    rt.gba.objVram.set(binBytes.subarray(0, BALL_TILE_COUNT * 32), _ballTileStart * 32);
    _ballPaletteSlot = LoadSpritePalette({ data: palColors, tag: TAG_SENDOUT_BALL_PAL });
    _ballAssetLoaded = true;
  } catch (e) {
    console.warn('[sendout] failed to load poke ball asset:', e);
  }
}

/** Current status — polled by the battle-flow state machine. */
export function getSendOutStatus(): 'idle' | 'active' | 'done' { return _status; }
/** Back to idle after the 'done' has been consumed (= ready for the next battle). */
export function resetSendOutStatus(): void { _status = 'idle'; }
export function isSendOutActive(): boolean { return _status === 'active'; }

/** 1:1 decomp DoPokeballSendOutAnimation + arc setup. Launches the send-out of a mon
 *  (the ball leaves the thrower, arcs toward the mon, opens, the mon emerges via affine). */
export async function startSendOut(opts: {
  monSpriteId: number;
  side: 'player' | 'opponent';
  monPalNum: number;
  species: string;
  /** Start position of the ball (= 24,68 player decomp pokeball.c:385-386). */
  startX?: number; startY?: number;
  /** Position of the mon (= arc target, sprite center coords). */
  endX: number; endY: number;
}): Promise<void> {
  _status = 'active';   // SYNC: the state machine sees 'active' immediately.
  await _ensureBallAsset();
  const rt = getRuntime();
  const mon = rt?.gSprites[opts.monSpriteId];

  // Fallback: if the asset did not load, reveal the mon directly (no anim)
  // so the mon is NEVER left invisible.
  if (!rt || !_ballAssetLoaded || _ballPaletteSlot < 0 || !mon) {
    if (mon) mon.invisible = false;
    _status = 'done';
    return;
  }

  // 1:1 decomp pokeball.c:376 CreateSprite(template, 32,80,29) then:
  //  - POKEBALL_PLAYER_SENDOUT (385-386): ball at (24,68), parabolic arc toward the mon.
  //  - POKEBALL_OPPONENT_SENDOUT (390-391): ball at (monX, monY+24), WITHOUT arc (data[0]=0),
  //    it waits ~16f then opens (SpriteCB_OpponentMonSendOut → ReleaseMonFromBall).
  const startX = opts.startX ?? (opts.side === 'opponent' ? opts.endX : 24);
  const startY = opts.startY ?? (opts.side === 'opponent' ? opts.endY + 24 : 68);
  const ball = rt.CreateSpriteAtOam({
    tileId: _ballTileStart,
    paletteBank: _ballPaletteSlot,
    x: startX, y: startY,
    shape: 0, size: 1,   // 16x16 (= 4 tiles 8x8)
    // 1:1 sBallOamData (pokeball.c:104) priority=2 + CreateSprite(...,29) subpriority=29.
    // Priority 2 = SAME plane as the mons (prio 2), so BEHIND the priority 0/1 BGs
    // (the dialog box = BG0 prio 0) → the ball "falls behind the textbox" (user feedback)
    // instead of passing in front (the old priority:0 put it in front of everything).
    priority: 2,
    subpriority: 29,
  });

  // Hides the mon until it emerges (1:1: it comes out of the ball).
  mon.invisible = true;

  // 1:1 sBallOamData (pokeball.c:92-107): the ball is in ST_OAM_AFFINE_DOUBLE → its render
  // area is 2× (32×32) so that a 360° rotation of the 16×16 sprite is NOT clipped to its
  // frame (= the "transparent colour / cut corners" bug of the earlier NORMAL version).
  // + sAffineAnim_BallRotate anim table. We start at anim 0 (static); the SPIN (anim 4)
  // starts at the apex of the arc (tickSendOut, 1:1 pokeball.c:939) then resets to 0 at the end of the arc
  // (pokeball.c:975). The rotation runs through the shared affine anim system (= like the mon
  // that scales): tickAllAffineAnims accumulates +25/frame (sAffineAnim_BallRotate_4, duration=1).
  const ballSprite = rt.gSprites[ball.spriteId];
  if (ballSprite) {
    const _m = AllocOamMatrix();
    if (_m >= 0) {
      ballSprite.matrixNum = _m;
      ballSprite.affineMode = ST_OAM_AFFINE_DOUBLE as 0 | 1 | 2 | 3;
      // -wPx/2, -hPx/2: re-centers the doubled bbox (16×16 → 32×32) so the ball stays
      // visually at the same point (1:1 CalcCenterToCornerVec when the DOUBLE flag is set).
      ballSprite.centerToCornerVecX = -8;
      ballSprite.centerToCornerVecY = -8;
      ballSprite.affineAnimsTableName = 'sAffineAnim_BallRotate';
      const _oam = rt.gba.oam[ball.oamIndex];
      if (_oam) { _oam.affineMode = ST_OAM_AFFINE_DOUBLE; _oam.affineParamIndex = _m; }
      rt.StartSpriteAffineAnim(ball.spriteId, 0);   // BALL_AFFINE_ANIM_0 (static, 1:1 CreateSprite)
      BeginAffineAnim(ballSprite, rt);              // applies frame 0 (identity) immediately
    }
  }

  let _arc: ArcState | null = null;
  if (opts.side === 'player') {
    // 1:1 SpriteCB_PlayerMonSendOut_1 + InitAnimArcTranslation (pokeball.c:911 + battle_anim_mons.c:785):
    // arc (startX=24, startY=68) → (monX, monY+24 = THE GROUND) over data[0]=25, amplitude data[5]=-30.
    // data[6]=0x8000/25 = sine phase increment (also read as "sBattler" in the apex → /3).
    _arc = { d0: 25, d1: startX, d2: opts.endX, d3: startY, d4: opts.endY + 24, d5: -30, d6: 0, d7: 0, affineParam: 0 };
    _initLinear(_arc);
    _arc.d6 = (0x8000 / 25) | 0;
  }

  _so = {
    phase: 1, frame: 0,
    ballSpriteId: ball.spriteId,
    monSpriteId: opts.monSpriteId,
    side: opts.side,
    monPalNum: opts.monPalNum,
    species: opts.species,
    startX, startY,
    endX: opts.endX, endY: opts.endY,
    arc: _arc,
    emergeWaitFrames: 0,
    ballRotation: 0,
    fadeTaskId: -1,
  };
}

/** Per-frame tick (gated ~60fps). No-op if not active. */
export function tickSendOut(): void {
  if (_status !== 'active' || !_so) return;
  const rt = getRuntime();
  if (!rt) { _so = null; _status = 'done'; return; }

  // 1:1 timing: advances ≤1 step / LOGIC FRAME (gIntroFrameCounter), not on the
  // wall clock (performance.now). tickFixed calls flow.tick → this tick 1×/
  // 60Hz logic frame; gating on gIntroFrameCounter = lockstep with the logic + the text
  // (RunTextPrinters does the same) + deterministic under devtool frame-stepping.
  const fc = rt.gIntroFrameCounter;
  if (fc === _lastFrameCounter) return;
  _lastFrameCounter = fc;

  const ball = rt.gSprites[_so.ballSpriteId];
  const mon = rt.gSprites[_so.monSpriteId];
  if (!mon) { _cleanup(rt); return; }

  _so.frame++;

  switch (_so.phase) {
    case 1: {  // THROW — player = arc, opponent = hold (1:1 SpriteCB_OpponentMonSendOut)
      if (_so.side === 'opponent') {
        // 1:1 SpriteCB_OpponentMonSendOut (pokeball.c:991): the ball appears at the
        // mon's position (+24y), does NOT move, waits `data[0] > 15` frames, then
        // SpriteCB_ReleaseMonFromBall. No throw arc on the opponent side.
        if (ball) { ball.x = _so.startX; ball.y = _so.startY; }
        if (_so.frame > 15) { _so.phase = 2; _so.frame = 0; }
      } else {
        // 1:1 SpriteCB_PlayerMonSendOut_2 (pokeball.c:924): arc with a slowed APEX.
        // The position is carried by x2/y2 (the base x/y stays at 24,68), as in the decomp.
        const a = _so.arc;
        if (!a || !ball) { _so.phase = 2; _so.frame = 0; break; }
        const hi = (a.d7 >> 8) & 0xFF;
        if (hi >= 35 && hi < 80) {
          // APEX: 1st entry → slows the translation to 1/3 (deltas /3). The ball HOVERS.
          if ((a.affineParam & 0xFF00) === 0) {
            const r6 = a.d1 & 1, r7 = a.d2 & 1;
            a.d1 = (((a.d1 / 3) | 0) & ~1) | r6;
            a.d2 = (((a.d2 / 3) | 0) & ~1) | r7;
            // 1:1 pokeball.c:939: the ball starts SPINNING at the apex (anim 4 = +25/frame).
            rt.StartSpriteAffineAnim(_so.ballSpriteId, 4);
          }
          const r4 = a.d0;
          _animLinear(a, ball);
          a.d7 = (a.d7 + ((a.d6 / 3) | 0)) & 0xFFFF;   // 1:1 data[7] += sBattler(=data[6])/3
          ball.y2 += _arcSin((a.d7 >> 8) & 0xFF, a.d5);
          a.affineParam = (a.affineParam + 0x100) & 0xFFFF;
          // data[0] only decrements 1 frame in 3 → the apex lasts 3× longer.
          a.d0 = ((a.affineParam >> 8) % 3 !== 0) ? r4 : (r4 - 1);
          if (((a.d7 >> 8) & 0xFF) >= 80) {
            // apex exit → restores full speed (deltas ×3).
            const r6 = a.d1 & 1, r7 = a.d2 & 1;
            a.d1 = ((a.d1 * 3) & ~1) | r6;
            a.d2 = ((a.d2 * 3) & ~1) | r7;
          }
        } else {
          // Rising (hi<35) or falling (hi>=80): normal arc until the end (THE GROUND).
          if (_translateArc(a, ball)) {
            // 1:1 pokeball.c:962: arc finished → freezes the position (x += x2 ; y += y2) then release.
            ball.x += ball.x2; ball.y += ball.y2; ball.x2 = 0; ball.y2 = 0;
            // 1:1 pokeball.c:975: resets the affine anim to 0 (stops the spin) before the release.
            rt.StartSpriteAffineAnim(_so.ballSpriteId, 0);
            _so.phase = 2; _so.frame = 0;
          }
        }
      }
      break;
    }
    case 2: {  // RELEASE — 1:1 SpriteCB_ReleaseMonFromBall (pokeball.c:750-823)
      // 1:1 pokeball.c:757 `AnimateBallOpenParticles(sprite->x, sprite->y - 5, 1, 28, ballId)`
      // = the FLASH + the SPARKS when the ball opens (user A/B 2026-05-31:
      // "no flash or sparks"). The function loads its own asset
      // (loadParticlesAssets) + the sprites self-destroy (radius→50). Position =
      // that of the ball (end of arc = the mon's position).
      const _bx = ball ? Math.round(ball.x) : _so.endX;
      const _by = (ball ? Math.round(ball.y) : _so.endY) - 5;
      AnimateBallOpenParticlesForPokeball(rt, _bx, _by, 1, 28, BALL_POKE);
      // 1:1 pokeball.c:758 `LaunchBallFadeMonTask(TRUE, sprite->sBattler, 14, ballId)`.
      // TWO distinct effects (cf. battle_anim_throw.c:2033):
      //  (a) the MON whitens (BlendPalette on its OBJ palette = `spritePalNum`, then fade
      //      white→colour over 16f). This is driven by the 3rd arg `_so.monPalNum`.
      //  (b) the SCENE flashes white (BeginNormalPaletteFade on `selectedPalettes`). The decomp
      //      passes the CONSTANT 14 = BG palettes 1,2,3 (= the battle terrain). Here the
      //      visible terrain (BG3) is on bank 2 → 14 flashes it; banks 1,3 = hidden BGs
      //      (no visible effect); we touch NEITHER the textbox (bank 0) NOR the sprites (OBJ).
      //      ⚠️ BEFORE: I passed the mon's OBJ bit → re-whitened the mon (redundant with
      //      (a)) instead of flashing the scene → "no screen flash" (user feedback). 14 = 1:1.
      const selectedPalettes = 0x0000000E;  // 1:1 decomp: BG palettes 1,2,3
      _so.fadeTaskId = LaunchBallFadeMonTask(rt, true, _so.monPalNum, selectedPalettes, BALL_POKE);
      // 1:1 pokeball.c:815-823 (cf. Birch decomp-globals:2684-2694): reveal + emerge.
      mon.invisible = false;
      SetUpForReleaseAffineAnim(rt, _so.monSpriteId, _so.side);
      rt.StartSpriteAffineAnim(_so.monSpriteId, BATTLER_AFFINE_EMERGE);
      BeginAffineAnim(mon, rt);   // applies frame 0 immediately (avoids a 1-frame 0×0)
      mon.data[1] = 0x1000;
      mon.y2 = mon.data[1] >> 8;   // 1:1: the mon starts +16px lower (on the ground) → emerges from BELOW
      // Mon cry — 1:1 pokeball.c:683-686 PlayCry_ByMode(species, pan, mode).
      // pan = GetBattlerSide (player -25 / opponent +25). ⚠️ DEBT: this ad-hoc state
      // does NOT carry the party Pokemon → fixed NORMAL mode (the WEAK branch
      // ShouldPlayNormalMonCry(mon) on HP would require plumbing a mon ref
      // through startSendOut/opts — separate workstream).
      const crySpecies = resolveDecompConstant(_so.species) ?? 0;
      const cryPan = _so.side === 'player' ? -25 : 25;
      if (crySpecies) PlayCry_ByMode(crySpecies, cryPan, CRY_MODE_NORMAL);
      // The ball disappears (1:1 HandleBallAnimEnd → ball invisible once open).
      if (ball) ball.invisible = true;
      _so.phase = 3; _so.frame = 0;
      break;
    }
    case 3: {  // EMERGE WAIT — 1:1 HandleBallAnimEnd (pokeball.c:845) + SpriteCB_PlayerMonFromBall.
      _so.emergeWaitFrames++;
      // 1:1 HandleBallAnimEnd: while the emerge affine runs, the mon descends by
      // data[1]>>8 (16→0) → it RISES from the ground while it grows = it emerges FROM BELOW
      // (not from the center, user feedback 2026-06-01). data[1] -= 288/frame, y2 = data[1]>>8.
      if (!mon.affineAnimEnded && _so.emergeWaitFrames <= 40) {
        mon.data[1] -= 288;
        if (mon.data[1] < 0) mon.data[1] = 0;
        mon.y2 = mon.data[1] >> 8;
      } else {
        mon.y2 = 0;   // 1:1 HandleBallAnimEnd: y2 = 0 at the end of the affine.
        rt.StartSpriteAffineAnim(_so.monSpriteId, BATTLER_AFFINE_NORMAL);
        TearDownReleaseAffineAnim(rt, _so.monSpriteId);
        _so.phase = 4; _so.frame = 0;
      }
      break;
    }
    case 4: {  // WAIT FLASH — the send-out does NOT END while the white flash
      // (LaunchBallFadeMonTask: white→colour fade ~32f) plays → otherwise the menu/healthbox
      // appears while the mon is still white (user feedback "menu before end of anim").
      _so.frame++;
      const flashRunning = (_so.fadeTaskId >= 0 && rt.gTasks[_so.fadeTaskId]?.isActive === true) || rt.gPaletteFade.active;
      if (!flashRunning || _so.frame > 64) {   // cap 64f = safety net
        _cleanup(rt);
      }
      break;
    }
  }
}

function _cleanup(rt: DecompRuntime): void {
  if (_so) {
    const ball = rt.gSprites[_so.ballSpriteId];
    if (ball) {
      // Frees the OAM matrix of the spin (otherwise an affine slot leaks per battle).
      if ((ball.matrixNum ?? 0) > 0) { FreeOamMatrix(ball.matrixNum); ball.matrixNum = 0; }
      DestroySprite(_so.ballSpriteId);
    }
  }
  _so = null;
  _status = 'done';
  _lastFrameCounter = -1;
}

// ─── Return to ball (RECALL — voluntary switch) ───────────────────────────
// Simplified mirror of startSendOut: a Poké Ball appears at the mon's position,
// the mon is "sucked in" (disappears), the ball stays briefly then disappears.
// (The affine shrink + the 1:1 decomp ReturnPokeToBall beam = documented refinement.)
interface ReturnState { ballSpriteId: number; monSpriteId: number; frame: number; }
let _rtb: ReturnState | null = null;
let _rtbStatus: 'idle' | 'active' | 'done' = 'idle';
let _rtbLastFc = -1;
export function getReturnToBallStatus(): 'idle' | 'active' | 'done' { return _rtbStatus; }
export function resetReturnToBallStatus(): void { _rtbStatus = 'idle'; }

export async function startReturnToBall(opts: {
  monSpriteId: number; side: 'player' | 'opponent'; monPalNum: number;
}): Promise<void> {
  _rtbStatus = 'active';   // SYNC: the state machine sees 'active' immediately.
  await _ensureBallAsset();
  const rt = getRuntime();
  const mon = rt?.gSprites[opts.monSpriteId];
  // Fallback: if the asset did not load, hide the mon directly (the recall
  // still happens on the logic side) so it never blocks.
  if (!rt || !_ballAssetLoaded || _ballPaletteSlot < 0 || !mon) {
    if (mon) mon.invisible = true;
    _rtb = null; _rtbStatus = 'done';
    return;
  }
  const ball = rt.CreateSpriteAtOam({
    tileId: _ballTileStart, paletteBank: _ballPaletteSlot,
    x: Math.round(mon.x), y: Math.round(mon.y),
    shape: 0, size: 1,   // 16×16
    priority: 0,         // in front of the mon
  });
  _rtb = { ballSpriteId: ball.spriteId, monSpriteId: opts.monSpriteId, frame: 0 };
}

export function tickReturnToBall(): void {
  if (_rtbStatus !== 'active' || !_rtb) return;
  const rt = getRuntime();
  if (!rt) { _rtb = null; _rtbStatus = 'done'; return; }
  const fc = rt.gIntroFrameCounter;   // 1:1 logic frame 60Hz (cf. tickSendOut)
  if (fc === _rtbLastFc) return;
  _rtbLastFc = fc;
  const mon = rt.gSprites[_rtb.monSpriteId];
  const ball = rt.gSprites[_rtb.ballSpriteId];
  _rtb.frame++;
  // The mon is sucked into the ball (~frame 4).
  if (_rtb.frame >= 4 && mon) mon.invisible = true;
  // End of the recall (~frame 18): the ball disappears.
  if (_rtb.frame >= 18) {
    if (ball) DestroySprite(_rtb.ballSpriteId);
    _rtb = null; _rtbStatus = 'done'; _rtbLastFc = -1;
  }
}

// ─── Trainer back sprite (intro scroll + throw) ───────────────────────────
// 1:1 decomp gTrainerBackPicTable_Brendan/May (data.c:49-63): 4 frames 64×64
// (0 = idle, 1-3 = throw). trainerPicId = playerGender + TRAINER_BACK_PIC_BRENDAN.
const TRAINER_BACK_URL_MALE = '/decomp/em/trainers/back_pics/brendan.png';
const TRAINER_BACK_URL_FEMALE = '/decomp/em/trainers/back_pics/may.png';
// VRAM via the 1:1 allocator (no more hardcoded 0x6000 offset). Back-pic = 4 frames 64×64.
const TRAINER_BACK_TILE_COUNT = 256;   // 4 frames × 64 tiles
const TAG_TRAINER_BACK = 'BATTLE_TRAINER_BACK';
const TAG_TRAINER_BACK_PAL = 'BATTLE_TRAINER_BACK_PAL';
let _trainerTileStart = -1;   // allocated tile (= base of the 4 frames)
let _trainerBackLoaded = false;
let _trainerBackPalSlot = -1;
let _trainerSpriteId = -1;

async function _ensureTrainerBackAsset(gender: number): Promise<void> {
  // Same TAG-based criterion as the opposing front pic (cf. _ensureOppTrainerAsset):
  // the allocator's state is authoritative, not a module-level flag that can survive
  // a teardown (ResetSpriteData at boot purges the tags → reloads 1:1 from ROM).
  const existingStart = GetSpriteTileStartByTag(TAG_TRAINER_BACK);
  const existingPal = IndexOfSpritePaletteTag(TAG_TRAINER_BACK_PAL);
  if (existingStart !== 0xFFFF && existingPal !== 0xFF) {
    _trainerTileStart = existingStart;
    _trainerBackPalSlot = existingPal;
    _trainerBackLoaded = true;
    return;
  }
  const rt = getRuntime();
  if (!rt) return;
  const url = gender === 1 ? TRAINER_BACK_URL_FEMALE : TRAINER_BACK_URL_MALE;
  try {
    // 1:1 decomp: allocate FREE tiles then load the 4-frame sheet into them.
    _trainerTileStart = AllocSpriteTiles(TRAINER_BACK_TILE_COUNT);
    if (_trainerTileStart < 0) { console.warn('[sendout] no free VRAM tiles for the trainer'); return; }
    AllocSpriteTileRange(TAG_TRAINER_BACK, _trainerTileStart, TRAINER_BACK_TILE_COUNT);
    const loaded = await rt.LoadCompressedSpriteSheet(url, _trainerTileStart * 32);
    _trainerBackPalSlot = LoadSpritePalette({ data: loaded.palette, tag: TAG_TRAINER_BACK_PAL });
    _trainerBackLoaded = true;
  } catch (e) {
    console.warn('[sendout] failed to load trainer back pic:', e);
  }
}

// 1:1 decomp `gTrainerBackAnimsPtrTable[BACK_PIC_BRENDAN/MAY]` = sBackAnims_Brendan/May
// (data/trainer_graphics/back_pic_anims.h): [0]=idle (sAnim_GeneralFrame3 = frame 3),
// [1]=throw (sAnimCmd_Brendan_1 / May_Steven_1, IDENTICAL). The decomp is image-based
// (imageValue = frame index); our back-pic is SHEET-based (4 frames × 64 tiles in
// a single VRAM sheet) → imageValue = frame × 64 (= the convention proven by sBallAnimSequences,
// e.g. FRAME(4)/FRAME(8) for the 16×16 ball = 4 tiles/frame). Read by AnimateSprite: oam.tileNum =
// sheetTileStart + imageValue (sprite-animation.ts). PlayerHandleIntroTrainerBallThrow starts
// StartSpriteAnim(tr, 1) = the throw (frame 0→1→2→0→3).
const _TBACK_TPF = 64;   // tiles per frame (64×64)
const _sBackAnimIdle: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(3 * _TBACK_TPF, 0), ANIMCMD_END];
const _sBackAnimThrow: ReadonlyArray<AnimCmd> = [
  ANIMCMD_FRAME(0 * _TBACK_TPF, 24), ANIMCMD_FRAME(1 * _TBACK_TPF, 9), ANIMCMD_FRAME(2 * _TBACK_TPF, 24),
  ANIMCMD_FRAME(0 * _TBACK_TPF, 9), ANIMCMD_FRAME(3 * _TBACK_TPF, 50), ANIMCMD_END,
];
const _sBackAnimsTrainer: ReadonlyArray<ReadonlyArray<AnimCmd>> = [_sBackAnimIdle, _sBackAnimThrow];

/** Loads + displays the trainer back sprite (frame 0 = idle) at (x,y).
 *  1:1 decomp: shown during the intro (scroll), before the throw. */
export async function showTrainerBackSprite(gender: number, x: number, y: number): Promise<number> {
  await _ensureTrainerBackAsset(gender);
  const rt = getRuntime();
  if (!rt || !_trainerBackLoaded || _trainerBackPalSlot < 0) return -1;
  const t = rt.CreateSpriteAtOam({
    // 1:1 decomp: anim 0 (idle) = sAnim_GeneralFrame3 → frame 3 (the standing/rest pose,
    // NOT frame 0). 64 tiles per 64×64 frame. (User: "the base anim is n4 = id 3".)
    tileId: _trainerTileStart + 3 * 64,
    paletteBank: _trainerBackPalSlot,
    x, y,
    shape: 0, size: 3,   // 64×64 (SQUARE, size 3)
    priority: 2,         // same plane as the mons
    // 1:1 GetBattlerSpriteSubpriority(B_POSITION_PLAYER_LEFT)=30 (battle_anim_mons.c:2050):
    // the player trainer back-pic (subpri 30) renders IN FRONT of the opposing mon (subpri 40).
    subpriority: 30,
  });
  _trainerSpriteId = t.spriteId;
  // 1:1 PlayerHandleDrawTrainerPic: starts off-screen RIGHT (x2 = +DISPLAY_WIDTH),
  // the scroll (tickIntroSlideIn) slides it to x2=0 (-2/frame, SpriteCB_TrainerSlideIn).
  const _ts = rt.gSprites[_trainerSpriteId];
  if (_ts) {
    _ts.x2 = DISPLAY_WIDTH;
    // 1:1 SetMultiuseSpriteTemplateToTrainerBack: attaches the back-pic anim table. usingSheet +
    // sheetTileStart so that AnimateSprite resolves oam.tileId = sheetTileStart + imageValue (anim 0
    // idle = frame 3; anim 1 = throw, started by StartSpriteAnim(tr,1) at the throw). Without sheetTileStart
    // the anim would set tileId = 0 + imageValue (cf root cause ball "cubic").
    _ts.usingSheet = true;
    _ts.sheetTileStart = _trainerTileStart;
    (_ts as { anims: ReadonlyArray<ReadonlyArray<AnimCmd>> }).anims = _sBackAnimsTrainer;
  }
  return _trainerSpriteId;
}

export function getTrainerSpriteId(): number { return _trainerSpriteId; }

/** Destroys the trainer back sprite (= at the throw / teardown). */
export function destroyTrainerBackSprite(): void {
  const rt = getRuntime();
  if (rt && _trainerSpriteId >= 0) DestroySprite(_trainerSpriteId);
  _trainerSpriteId = -1;
  // Frees the 256 trainer VRAM tiles AS SOON AS it leaves (end of the throw) — no need to
  // keep them for the whole battle (the mon has emerged). Makes the space 704+ free for the capture.
  if (_trainerTileStart >= 0) { FreeSpriteTilesByTag(TAG_TRAINER_BACK); _trainerTileStart = -1; _trainerBackLoaded = false; }
}

// ─── OPPONENT trainer FRONT sprite (trainer battle: slide-in + throw) ──
// 1:1 decomp OpponentHandleDrawTrainerPic (battle_controller_opponent.c:1240):
// trainerPicId = gTrainers[gTrainerBattleOpponent_A].trainerPic; front pic 64×64,
// placed at (176, (8-size)*4+40 = 40), x2=-DISPLAY_WIDTH, sSpeedX=2 → slide-in from the left.
// At the throw (OpponentHandleIntroTrainerBallThrow), slide-off to the RIGHT (destX=280) + free.
const OPP_TRAINER_TILE_COUNT = 64;   // front pic 64×64 = 64 tiles 8×8 (TRAINER_SPRITE 0x800)
const TAG_OPP_TRAINER = 'BATTLE_OPP_TRAINER';
const TAG_OPP_TRAINER_PAL = 'BATTLE_OPP_TRAINER_PAL';
let _oppTrainerPicMap: Record<string, { png: string }> | null = null;
let _oppTrainerPicMapLoading: Promise<void> | null = null;
let _oppTrainerTileStart = -1;
let _oppTrainerLoaded = false;
let _oppTrainerPalSlot = -1;
let _oppTrainerSpriteId = -1;
let _oppTrainerPending = false;   // asset being loaded (keeps the slide active)

/** Loads the TRAINER_PIC_X → {png} map (= gTrainerFrontPicTable, once). */
async function _ensureOppTrainerPicMap(): Promise<void> {
  if (_oppTrainerPicMap) return;
  if (!_oppTrainerPicMapLoading) {
    _oppTrainerPicMapLoading = (async () => {
      try {
        const resp = await fetch('/decomp/em/trainer-pics.json');
        _oppTrainerPicMap = await resp.json() as Record<string, { png: string }>;
      } catch (e) {
        console.warn('[sendout] failed to load trainer-pics.json:', e);
        _oppTrainerPicMap = {};
      }
    })();
  }
  await _oppTrainerPicMapLoading;
}

/** Loads the opponent trainer front pic (= DecompressTrainerFrontPic).
 *  "Already loaded" criterion, 1:1 decomp: the allocator's state BY TAG —
 *  ResetSpriteData (boot of EACH battle) purges sSpriteTileRangeTags → the tag
 *  disappears → we reload, exactly as the ROM reloads the pic each
 *  battle. (The old module-level flag `_oppTrainerLoaded` survived the
 *  teardown → 2nd trainer battle = sprite created on tiles never reloaded
 *  = mush, user bug 2026-06-12. Same root cause/fix as the healthbox.) */
async function _ensureOppTrainerAsset(picEnum: string): Promise<void> {
  const existingStart = GetSpriteTileStartByTag(TAG_OPP_TRAINER);
  const existingPal = IndexOfSpritePaletteTag(TAG_OPP_TRAINER_PAL);
  if (existingStart !== 0xFFFF && existingPal !== 0xFF) {
    // Already loaded THIS cycle (tag alive) — resynchronises the local mirrors.
    _oppTrainerTileStart = existingStart;
    _oppTrainerPalSlot = existingPal;
    _oppTrainerLoaded = true;
    return;
  }
  const rt = getRuntime();
  if (!rt) return;
  await _ensureOppTrainerPicMap();
  const entry = _oppTrainerPicMap?.[picEnum];
  if (!entry) { console.warn('[sendout] trainer pic not found:', picEnum); return; }
  try {
    // 1:1 decomp: allocate FREE tiles then load the front pic into them.
    // FIX garble reappear (2026-07-13): our PLAYER healthboxes use FIXED OBJ tiles
    // low (0,32,64… ≈0-300) NOT marked in the alloc bitmap → `AllocSpriteTiles` first-fit gave
    // tile 0 to the trainer that REAPPEARED at the end of the battle, overwriting the player PV box (garble 1-2 frames,
    // root-cause 2026-07-13: trainer id13 tile==arckoBox id0 tile==0). We reserve the fixed zone
    // (0x140, the SAME value established in battle-decomp-loop.ts:569 "protects the healthbox/mons zone")
    // for THIS alloc ONLY, then restore: at the end of the battle the anims are done
    // → no regression in the anim tile budget (≠ permanent marking, which would break the anims again).
    const _gRT = globalThis as Record<string, unknown>;
    const _savedReservedTiles = (_gRT.gReservedSpriteTileCount as number) ?? 0;
    _gRT.gReservedSpriteTileCount = 0x140;
    _oppTrainerTileStart = AllocSpriteTiles(OPP_TRAINER_TILE_COUNT);
    _gRT.gReservedSpriteTileCount = _savedReservedTiles;
    if (_oppTrainerTileStart < 0) { console.warn('[sendout] no free VRAM tiles for the opposing trainer'); return; }
    AllocSpriteTileRange(TAG_OPP_TRAINER, _oppTrainerTileStart, OPP_TRAINER_TILE_COUNT);
    const loaded = await rt.LoadCompressedSpriteSheet('/decomp/em/' + entry.png, _oppTrainerTileStart * 32);
    _oppTrainerPalSlot = LoadSpritePalette({ data: loaded.palette, tag: TAG_OPP_TRAINER_PAL });
    _oppTrainerLoaded = true;
  } catch (e) {
    console.warn('[sendout] failed to load opp trainer front pic:', e);
  }
}

/** Loads + displays the opposing trainer FRONT sprite at (x,y), off-screen LEFT
 *  (x2=-DISPLAY_WIDTH) for the slide-in. 1:1 OpponentHandleDrawTrainerPic. */
export async function showOpponentTrainerSprite(picEnum: string, x: number, y: number): Promise<number> {
  _oppTrainerPending = true;
  await _ensureOppTrainerAsset(picEnum);
  const rt = getRuntime();
  if (!rt || !_oppTrainerLoaded || _oppTrainerPalSlot < 0) { _oppTrainerPending = false; return -1; }
  const t = rt.CreateSpriteAtOam({
    tileId: _oppTrainerTileStart,
    paletteBank: _oppTrainerPalSlot,
    x, y,
    shape: 0, size: 3,   // 64×64 (SQUARE, size 3)
    priority: 2,         // same plane as the mons
  });
  _oppTrainerSpriteId = t.spriteId;
  // 1:1 OpponentHandleDrawTrainerPic: starts off-screen LEFT (x2=-DISPLAY_WIDTH),
  // sSpeedX=2 → tickIntroSlideIn slides it to x2=0.
  const _ts = rt.gSprites[_oppTrainerSpriteId];
  if (_ts) _ts.x2 = -DISPLAY_WIDTH;
  _oppTrainerPending = false;
  return _oppTrainerSpriteId;
}

export function getOpponentTrainerSpriteId(): number { return _oppTrainerSpriteId; }

/** Destroys the opposing trainer front sprite (= at the throw / teardown).
 *  1:1 SpriteCB_FreeOpponentSprite (FreeTrainerFrontPicPalette + DestroySprite). */
export function destroyOpponentTrainerSprite(): void {
  const rt = getRuntime();
  if (rt && _oppTrainerSpriteId >= 0) DestroySprite(_oppTrainerSpriteId);
  _oppTrainerSpriteId = -1;
  if (_oppTrainerTileStart >= 0) { FreeSpriteTilesByTag(TAG_OPP_TRAINER); _oppTrainerTileStart = -1; _oppTrainerLoaded = false; }
}

// ─── Entry scroll (1:1 slide-in) ─────────────────────────────────────────
// 1:1 decomp: the PLAYER (trainer) enters from the RIGHT (x2=+DISPLAY_WIDTH,
// SpriteCB_TrainerSlideIn sSpeedX=-2 → x2 toward 0); the OPPONENT (wild mon) enters
// from the LEFT (x2=-DISPLAY_WIDTH, SpriteCB_MoveWildMonToRight x2+=2 → 0).
// ~120 frames, the 2 sides converge. When x2=0, the scroll is done.
const DISPLAY_WIDTH = 240;
const SLIDE_IN_SPEED = 2;   // px/frame (|sSpeedX| player = 2; wild mon +2)
let _slideInOppId = -1;
let _slideInStatus: 'idle' | 'active' | 'done' = 'idle';
let _slideInLastFc = -1;

export function getIntroSlideInStatus(): 'idle' | 'active' | 'done' { return _slideInStatus; }
export function resetIntroSlideInStatus(): void { _slideInStatus = 'idle'; }

/** Starts the scroll: opponent off-screen left, trainer off-screen right (placed
 *  by showTrainerBackSprite). Both slide toward x2=0. In a TRAINER battle,
 *  `oppSpriteId` is omitted (the mon does not slide — it is the FRONT trainer sprite,
 *  handled by `_oppTrainerSpriteId`, which slides via showOpponentTrainerSprite). */
export function startIntroSlideIn(oppSpriteId?: number): void {
  if (oppSpriteId !== undefined) {
    const rt = getRuntime();
    const opp = rt?.gSprites[oppSpriteId];
    if (opp) opp.x2 = -DISPLAY_WIDTH;   // 1:1 OpponentHandleLoadMonSprite: x2 = -DISPLAY_WIDTH
    _slideInOppId = oppSpriteId;
  } else {
    _slideInOppId = -1;   // trainer battle: no mon to slide (the front trainer slides)
  }
  _slideInStatus = 'active';
  _slideInLastFc = -1;
}

/** Per-frame tick (gated ~60fps). Slides the opponent (mon OR front trainer, +2) and
 *  the player trainer (-2) toward x2=0. */
export function tickIntroSlideIn(): void {
  if (_slideInStatus !== 'active') return;
  const rt = getRuntime();
  if (!rt) { _slideInStatus = 'done'; return; }
  const fc = rt.gIntroFrameCounter;   // 1:1 logic frame 60Hz (cf. tickSendOut)
  if (fc === _slideInLastFc) return;
  _slideInLastFc = fc;

  let oppDone = true, trDone = true, oppTrDone = true;
  // Opponent side, WILD: the mon slides from the left (+2).
  const opp = _slideInOppId >= 0 ? rt.gSprites[_slideInOppId] : null;
  if (opp && (opp.x2 ?? 0) < 0) { opp.x2 = Math.min(0, (opp.x2 ?? 0) + SLIDE_IN_SPEED); }
  oppDone = !opp || (opp.x2 ?? 0) >= 0;
  // Opponent side, TRAINER: the front sprite slides from the left (1:1 sSpeedX=2).
  // `_oppTrainerPending` = the asset is being loaded (async) → the slide
  // stays 'active' until it appears (otherwise premature done = sprite frozen off-screen).
  const oppTr = _oppTrainerSpriteId >= 0 ? rt.gSprites[_oppTrainerSpriteId] : null;
  if (oppTr && (oppTr.x2 ?? 0) < 0) { oppTr.x2 = Math.min(0, (oppTr.x2 ?? 0) + SLIDE_IN_SPEED); }
  oppTrDone = !_oppTrainerPending && (!oppTr || (oppTr.x2 ?? 0) >= 0);
  // PLAYER trainer (back): slides from the right (-2).
  const tr = _trainerSpriteId >= 0 ? rt.gSprites[_trainerSpriteId] : null;
  if (tr && (tr.x2 ?? 0) > 0) { tr.x2 = Math.max(0, (tr.x2 ?? 0) - SLIDE_IN_SPEED); }
  trDone = !tr || (tr.x2 ?? 0) <= 0;
  if (oppDone && trDone && oppTrDone) { _slideInStatus = 'done'; _slideInLastFc = -1; }
}

export function stopIntroSlideIn(): void { _slideInOppId = -1; _slideInStatus = 'idle'; _slideInLastFc = -1; }

/** Resets the loaded assets (ball + trainer) at teardown. CRITICAL: `FreeAllSpritePalettes()`
 *  at the start of each battle (LOAD_ASSETS) frees the palette slots → if we keep the `_*Loaded`
 *  flags + slots of the previous battle, the 2nd battle reuses a stale slot = broken palette
 *  + asset not reloaded (no more ball). We force a full reload each battle. */
export function resetSendOutAssets(): void {
  // 1:1 decomp: frees the allocated VRAM tiles (FreeSpriteTilesByTag), otherwise a cross-battle leak.
  if (_ballTileStart >= 0) FreeSpriteTilesByTag(TAG_SENDOUT_BALL);
  if (_trainerTileStart >= 0) FreeSpriteTilesByTag(TAG_TRAINER_BACK);
  if (_oppTrainerTileStart >= 0) FreeSpriteTilesByTag(TAG_OPP_TRAINER);
  _ballTileStart = -1; _trainerTileStart = -1; _oppTrainerTileStart = -1;
  _ballAssetLoaded = false; _ballPaletteSlot = -1;
  _trainerBackLoaded = false; _trainerBackPalSlot = -1;
  _oppTrainerLoaded = false; _oppTrainerPalSlot = -1; _oppTrainerPending = false;
}

// ─── Trainer throw (1:1 PlayerHandleIntroTrainerBallThrow) ──────────────
// 1:1 anim sAnimCmd_Brendan_1 (back_pic_anims.h): frame 0 (24t) → 1 (9t) →
// 2 (24t) → 0 (9t) → 3 (50t). The trainer SLIDES left -40px over 50 frames
// (StartAnimLinearTranslation) then is freed (SpriteCB_FreePlayerSpriteLoadMonSprite).
// The ball is thrown at frame 31 (Task_StartSendOutAnim tStartTimer<31) → the mon emerges.
const TRAINER_TILES_PER_FRAME = 64;   // 64×64 = 8×8 tiles
const TRAINER_THROW_SLIDE_FRAMES = 50;
// 1:1 decomp PlayerHandleIntroTrainerBallThrow: data[2] = -40 = ABSOLUTE destX
// (InitAnimLinearTranslation: x = data[2]-data[1] = destX-startX) → the trainer slides
// to x=-40 (off-screen left), NOT a delta of -40.
const TRAINER_THROW_SLIDE_DEST_X = -40;
const TRAINER_THROW_BALL_FRAME = 31;

interface BallSendOpts {
  monSpriteId: number; side: 'player' | 'opponent'; monPalNum: number;
  species: string; endX: number; endY: number;
}
interface TrainerThrowState {
  frame: number;
  slideStartX: number;
  ballOpts: BallSendOpts;
  ballStarted: boolean;
}
let _tt: TrainerThrowState | null = null;
let _ttStatus: 'idle' | 'active' | 'done' = 'idle';
let _ttLastFc = -1;

/** 1:1 sAnimCmd_Brendan_1: frame index displayed at frame `t`. */
function _trainerThrowFrameAt(t: number): number {
  if (t < 24) return 0;
  if (t < 33) return 1;   // wind-up
  if (t < 57) return 2;   // throw
  if (t < 66) return 0;
  return 3;               // extension (never seen: freed at 50f)
}

export function getTrainerThrowStatus(): 'idle' | 'active' | 'done' { return _ttStatus; }
export function resetTrainerThrowStatus(): void { _ttStatus = 'idle'; }

/** Starts the trainer throw: 4-frame anim + left slide + ball at 31f + free at 50f.
 *  1:1 PlayerHandleIntroTrainerBallThrow (battle_controller_player.c:2946). */
export function startTrainerThrow(opts: BallSendOpts): void {
  _ttStatus = 'active';
  const rt = getRuntime();
  const t = rt?.gSprites[_trainerSpriteId];
  _tt = { frame: 0, slideStartX: t ? t.x : 0, ballOpts: opts, ballStarted: false };
  // GFX ball 1:1 (DECOMP-TS-BRIDGE §4 + pokeball.c:1313): gBallGfx_Poke/gBallPal_Poke must
  // be in assetCache BEFORE the SYNC getAsset of LoadBallGfx (chain #22). Otherwise
  // GetSpriteTileStartByTag=0xFFFF -> tileId 0 + black palette = BLACK BLOCK (root cause PROVEN
  // by runtime __ballDiag: ball matrix healthy, tileId=0, black palette bank). (Re)guarantees the
  // preload (async, idempotent). The gate of tickTrainerThrow waits for it to be ready.
  void import('../../../harness/boot/intro-asset-loader').then((m) => m.ensureBallGfxLoaded()).catch(() => {});
  // Fallback: no trainer sprite (asset failed) → throws the ball directly.
  // Fallback (trainer asset failed): throws the ball directly via the chain (#22).
  if (!t) { setActiveBattler(opts.monPalNum); DoPokeballSendOutAnimation(0, POKEBALL_PLAYER_SENDOUT); _tt.ballStarted = true; }
}

/** Per-frame tick (gated ~60fps). No-op if not active. */
export function tickTrainerThrow(): void {
  if (_ttStatus !== 'active' || !_tt) return;
  const rt = getRuntime();
  if (!rt) { _tt = null; _ttStatus = 'done'; return; }
  const fc = rt.gIntroFrameCounter;   // 1:1 logic frame 60Hz (cf. tickSendOut)
  if (fc === _ttLastFc) return;
  _ttLastFc = fc;

  _tt.frame++;
  const t = rt.gSprites[_trainerSpriteId];
  if (t) {
    // Anim: tileId = tileBase + frameIndex × 64 (1:1 sAnimCmd_Brendan_1 timing).
    const fi = _trainerThrowFrameAt(_tt.frame);
    const oam = rt.gba.oam[t.oamIndex];
    if (oam) oam.tileId = _trainerTileStart + fi * TRAINER_TILES_PER_FRAME;
    // Linear slide from startX → destX=-40 (off-screen) over 50 frames (AnimTranslateLinear).
    const _p = Math.min(1, _tt.frame / TRAINER_THROW_SLIDE_FRAMES);
    t.x = Math.round(_tt.slideStartX + (TRAINER_THROW_SLIDE_DEST_X - _tt.slideStartX) * _p);
  }
  // Ball thrown at frame 31 (Task_StartSendOutAnim) → the mon emerges. GFX GATE 1:1: only start the
  // chain (#22) if the ball sheet+palette are in assetCache (-> LoadBallGfx loads them SYNC ->
  // coloured ball); otherwise LoadBallGfx -> getAsset null -> tileId 0 + black palette = BLACK BLOCK (root
  // cause proven). The async preload (startTrainerThrow) resolves in a few frames; the slide lasts 50f ->
  // the window [31..49] absorbs the latency. Safety net at 49f so the mon's emergence is NEVER blocked.
  if (!_tt.ballStarted && _tt.frame >= TRAINER_THROW_BALL_FRAME) {
    const gfxReady = assetCache.has('gBallGfx_Poke') && assetCache.has('gBallPal_Poke');
    if (gfxReady || _tt.frame >= TRAINER_THROW_SLIDE_FRAMES - 1) {
      // 1:1 #22: the ball leaves via the REAL chain (DoPokeballSendOutAnimation, pokeball.ts).
      // DoPokeballSendOutAnimation(0, POKEBALL_PLAYER_SENDOUT) (player.c:2224). The mon is already
      // created (invisible). monPalNum = battler → setActiveBattler before (read by the chain).
      setActiveBattler(_tt.ballOpts.monPalNum);
      DoPokeballSendOutAnimation(0, POKEBALL_PLAYER_SENDOUT);
      _tt.ballStarted = true;
    }
  }
  // Free the trainer at the end of the slide (50f) — SpriteCB_FreePlayerSpriteLoadMonSprite.
  if (_tt.frame >= TRAINER_THROW_SLIDE_FRAMES) {
    destroyTrainerBackSprite();
    _tt = null;
    _ttStatus = 'done';
    _ttLastFc = -1;
  }
}

/** Cancels the current trainer throw (= battle teardown). */
export function stopTrainerThrow(): void {
  _tt = null;
  _ttStatus = 'idle';
  _ttLastFc = -1;
}

// ─── OPPONENT trainer throw (1:1 OpponentHandleIntroTrainerBallThrow) ────
// 1:1 decomp (battle_controller_opponent.c:1867): the trainer front sprite SLIDES
// to the RIGHT off-screen (data[0]=35 frames, data[2]=280 destX, StartAnimLinearTranslation)
// then is freed (SpriteCB_FreeOpponentSprite). AT THE SAME TIME (Task_StartSendOutAnim created
// at the same instant → StartSendOutAnim immediately) the ball leaves on the opposing side (POKEBALL_OPPONENT_
// SENDOUT: ball at the mon's position, waits 16f, opens → the mon emerges via affine).
// No pose anim (the front pic is static, unlike the 4-frame player back-pic).
const OPP_TRAINER_SLIDE_FRAMES = 35;   // 1:1 data[0]=35
const OPP_TRAINER_SLIDE_DEST_X = 280;  // 1:1 data[2]=280 (off-screen right, DISPLAY_WIDTH=240)

interface OppTrainerThrowState {
  frame: number;
  slideStartX: number;
}
let _ott: OppTrainerThrowState | null = null;
let _ottStatus: 'idle' | 'active' | 'done' = 'idle';
let _ottLastFc = -1;

export function getOpponentTrainerThrowStatus(): 'idle' | 'active' | 'done' { return _ottStatus; }
export function resetOpponentTrainerThrowStatus(): void { _ottStatus = 'idle'; }

/** Starts the opposing trainer throw: slide-off right (35f) + concurrent send-out ball
 *  (the mon emerges). 1:1 OpponentHandleIntroTrainerBallThrow + Task_StartSendOutAnim. */
export function startOpponentTrainerThrow(opts: BallSendOpts): void {
  _ottStatus = 'active';
  const rt = getRuntime();
  const t = _oppTrainerSpriteId >= 0 ? rt?.gSprites[_oppTrainerSpriteId] : null;
  // 1:1 SetSpritePrimaryCoordsFromSecondaryCoords: folds x2 into x (freezes the position).
  if (t) { t.x += (t.x2 ?? 0); t.x2 = 0; }
  _ott = { frame: 0, slideStartX: t ? t.x : 0 };
  // 1:1 Task_StartSendOutAnim: the send-out (ball) starts IMMEDIATELY (concurrent with the slide).
  void startSendOut(opts);
}

/** Per-frame tick (gated ~60fps). No-op if not active. */
export function tickOpponentTrainerThrow(): void {
  if (_ottStatus !== 'active' || !_ott) return;
  const rt = getRuntime();
  if (!rt) { _ott = null; _ottStatus = 'done'; return; }
  const fc = rt.gIntroFrameCounter;   // 1:1 logic frame 60Hz (cf. tickSendOut)
  if (fc === _ottLastFc) return;
  _ottLastFc = fc;

  _ott.frame++;
  const t = _oppTrainerSpriteId >= 0 ? rt.gSprites[_oppTrainerSpriteId] : null;
  if (t) {
    // Linear slide startX → destX=280 (off-screen right) over 35 frames (AnimTranslateLinear).
    const p = Math.min(1, _ott.frame / OPP_TRAINER_SLIDE_FRAMES);
    t.x = Math.round(_ott.slideStartX + (OPP_TRAINER_SLIDE_DEST_X - _ott.slideStartX) * p);
  }
  // Free the trainer at the end of the slide (35f) — SpriteCB_FreeOpponentSprite. NB: the ball/
  // emergence continues (separate poll via getSendOutStatus) — the slide ends before the emergence.
  if (_ott.frame >= OPP_TRAINER_SLIDE_FRAMES) {
    destroyOpponentTrainerSprite();
    _ott = null;
    _ottStatus = 'done';
    _ottLastFc = -1;
  }
}

/** Cancels the current opposing trainer throw (= battle teardown). */
export function stopOpponentTrainerThrow(): void {
  _ott = null;
  _ottStatus = 'idle';
  _ottLastFc = -1;
}

/** Cancels the send-out in progress (= battle teardown). */
export function stopSendOut(): void {
  const rt = getRuntime();
  if (rt && _so) _cleanup(rt);
  _so = null;
  _status = 'idle';
  _lastFrameCounter = -1;
}
