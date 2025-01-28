/**
 * LITERAL transcription into TS of the affine animation system of decomp src/sprite.c.
 *
 * Source: auto-engine/src/sprite-engine.ts ENGINE_FUNCTIONS bodyC for:
 *   - StartSpriteAffineAnim, ChangeSpriteAffineAnim
 *   - BeginAffineAnim, ContinueAffineAnim
 *   - AffineAnimDelay, AffineAnimStateReset, AffineAnimStateRestartAnim, AffineAnimStateStartAnim
 *   - AllocOamMatrix, FreeOamMatrix
 *   - InitSpriteAffineAnim
 *   - ApplyAffineAnimFrame, ApplyAffineAnimFrameRelativeAndUpdateMatrix
 *   - GetAffineAnimFrame, DecrementAffineAnimDelayCounter
 *   - JumpToTopOfAffineAnimLoop, BeginAffineAnimLoop, ContinueAffineAnimLoop
 *
 * Differences vs decomp:
 *   - No global sAffineAnimStates[32] indexed by matrixNum — the state is stored
 *     directly in DecompSprite (affineAnimNum, affineAnimCmdIndex, etc.)
 *   - sprite->affineAnims pointer → our version: affineAnimsTableName (string lookup
 *     in SPRITE_AFFINE_ANIM_TABLES + SPRITE_AFFINE_ANIMS).
 *   - Cmd type: the decomp uses an s16 type with special values 32765 (LOOP), 32766 (JUMP),
 *     32767 (END). Our extractor normalized it: terminator string 'END'/'LOOP'/'JUMP'.
 */
import { DecompRuntime, MAX_SPRITES, type DecompSprite } from '../../../harness/runtime/decomp-runtime';
import { SetOamMatrix, ST_OAM_AFFINE_ON_MASK, gSineTable } from '../../../harness/runtime/decomp-helpers';
import {
  getExtraAffineAnim, getExtraAffineAnimTable,
  type AffineAnim, type AffineAnimCmd,
} from './sprite-affine-extras';

interface AffineAnimFrameCmd {
  xScale: number;
  yScale: number;
  rotation: number;
  duration: number;
}

/** Lookup affine anim entries — checks the EXTRA registry first
 *  (= sprite-affine-extras.ts, holds battler/release/etc.), falls back to the
 *  auto-generated `SPRITE_AFFINE_ANIM_TABLES` / `SPRITE_AFFINE_ANIMS`. */
function getAffineAnim(sprite: DecompSprite): AffineAnim | null {
  if (!sprite.affineAnimsTableName) return null;
  // EXTRA registry = SINGLE source (sprite-system.ts SPRITE_AFFINE_* dissolved: all the
  // consumers — battler/ballrotate/bag/starter/gamefreak/playershrink — register in extra).
  const table = getExtraAffineAnimTable(sprite.affineAnimsTableName);
  if (!table) return null;
  const animName = table.affineAnims[sprite.affineAnimNum];
  if (!animName) return null;
  const anim = getExtraAffineAnim(animName);
  return anim ?? null;
}

/** 1:1 decomp AffineAnimStateReset(matrixNum) (sprite.c:1271-1280). State stored in the sprite. */
export function AffineAnimStateReset(sprite: DecompSprite): void {
  sprite.affineAnimNum = 0;
  sprite.affineAnimCmdIndex = 0;
  sprite.affineAnimDelayCounter = 0;
  sprite.affineAnimLoopCounter = 0;  // 1:1 decomp l.1276: loopCounter = 0.
  sprite.xScale = 0x0100;
  sprite.yScale = 0x0100;
  sprite.rotation = 0;
}

/** 1:1 decomp AffineAnimStateStartAnim(matrixNum, animNum) (sprite.c:1260-1269). */
export function AffineAnimStateStartAnim(sprite: DecompSprite, animNum: number): void {
  sprite.affineAnimNum = animNum;
  sprite.affineAnimCmdIndex = 0;
  sprite.affineAnimDelayCounter = 0;
  sprite.affineAnimLoopCounter = 0;  // 1:1 decomp l.1265: loopCounter = 0.
  sprite.xScale = 0x0100;
  sprite.yScale = 0x0100;
  sprite.rotation = 0;
}

/** 1:1 decomp StartSpriteAffineAnim(sprite, animNum):
 *    u8 matrixNum = GetSpriteMatrixNum(sprite);
 *    AffineAnimStateStartAnim(matrixNum, animNum);
 *    sprite->affineAnimBeginning = TRUE;
 *    sprite->affineAnimEnded = FALSE;
 */
export function StartSpriteAffineAnim(sprite: DecompSprite, animNum: number): void {
  AffineAnimStateStartAnim(sprite, animNum);
  sprite.affineAnimBeginning = true;
  // Sprite WITHOUT an affine table (affineAnimsTableName absent): the ticker
  // (tickAllAffineAnims:353) skips it -> ended would NEVER be set ->
  // soft-lock of the affineAnimEnded gates (capture Release_Wait, send-out
  // HandleBallAnimEnd). Platform semantics: a no-op anim = finished immediately
  // (the mon emerges without the grow effect, like the send-out validated A/B).
  sprite.affineAnimEnded = !sprite.affineAnimsTableName;
}

/** 1:1 decomp ChangeSpriteAffineAnim(sprite, animNum) (sprite.c:1352-1358):
 *  sets ONLY animNum + beginning — ≠ StartSpriteAffineAnim: the
 *  xScale/yScale/ROTATION accumulated PERSIST (BeginAffineAnim on the next tick
 *  does RestartAnim = cmdIndex/delay only). This is what makes the wobble of the
 *  Pokéball CONTINUOUS (the tilted angle unwinds at the pivot instead of jumping to 0 —
 *  « bobbing 2 frames instead of 3 », user verdict 2026-07-03). */
export function ChangeSpriteAffineAnim(sprite: DecompSprite, animNum: number): void {
  sprite.affineAnimNum = animNum;
  sprite.affineAnimBeginning = true;
  sprite.affineAnimEnded = !sprite.affineAnimsTableName;
}

/** 1:1 decomp src/sprite.c:ConvertScaleParam (l.1316-1320):
 *    s16 ConvertScaleParam(s16 scale) { return SAFE_DIV(0x10000, scale); }
 *  Inverts the scale to pass it to ObjAffineSet (= sprite affine = inverse
 *  of the visual scale). Without it, AFFINEANIMCMD_FRAME(128, 128, ...) zooms INSTEAD
 *  of shrinking (= GameFreak letters intro inverted).
 */
function convertScaleParam(scale: number): number {
  if (scale === 0) return 0x7FFF;  // SAFE_DIV : avoid /0
  // Sign extend: decomp s16. JS bit ops keep 32-bit, so we simulate via clamp.
  const result = (0x10000 / scale) | 0;
  if (result > 0x7FFF) return 0x7FFF;
  if (result < -0x8000) return -0x8000;
  return result;
}

/** 1:1 decomp src/sprite.c:ObjAffineSet — computes the OAM matrix from xScale, yScale, rotation.
 *  IMPORTANT: xScale/yScale here are the POST `ConvertScaleParam` parameters
 *  (= 0x10000 / state.xScale). So state.xScale=128 → param=512 → matrix pa=512
 *  → sprite displayed at 0.5× (= shrink). State.xScale=512 → param=128 → matrix pa=128
 *  → sprite displayed at 2× (= zoom).
 *  Formula (cf. the equivalent inline ObjAffineSet):
 *    sin = gSineTable[rot & 0xFF]              // s16 in [-256, 256]
 *    cos = gSineTable[(rot + 64) & 0xFF]       // s16
 *    pa =  (xScale * cos) >> 8
 *    pb = -(xScale * sin) >> 8
 *    pc =  (yScale * sin) >> 8
 *    pd =  (yScale * cos) >> 8
 */
/** Wrap signed 16-bit (= sign-extend bits 0..15). The decomp stores
 *  `sAffineAnimStates.rotation` as s16 → overflow wrap. JS number =
 *  float64 without native wrap → the accumulation `+= 0xFE00` (= -512 as s16)
 *  diverges without this wrap (visible = BagShake/RotatingBall do not turn). */
function _wrapS16(n: number): number { return (n << 16) >> 16; }

function applyMatrixFromAffineState(sprite: DecompSprite, rt: DecompRuntime): void {
  // 1:1 BIOS ObjAffineSet convention (libagbsyscall): rotation s16 stored
  // « shifted << 8 » → 8-bit index into gSineTable = `(rotation >> 8) & 0xFF`.
  // Our old code read `rotation & 0xFF` = 0 (the low byte is cleared by
  // `& ~0xFF` in ApplyAffineAnimFrameRelative) → sin/cos frozen at 0/256
  // → rotation never applied (latent bug until then; all the previous
  // anims had rotation=0).
  const rotIdx = (sprite.rotation >> 8) & 0xFF;
  const sin = gSineTable(rotIdx);
  const cos = gSineTable((rotIdx + 64) & 0xFF);
  // Apply ConvertScaleParam before the matrix calc (1:1 decomp sprite.c:1309-1310).
  const xScale = convertScaleParam(sprite.xScale);
  const yScale = convertScaleParam(sprite.yScale);
  const pa =  (xScale * cos) >> 8;
  const pb = -(xScale * sin) >> 8;
  const pc =  (yScale * sin) >> 8;
  const pd =  (yScale * cos) >> 8;
  SetOamMatrix(rt.gba, sprite.matrixNum, pa, pb, pc, pd);
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANCHOR-MATRIX (sprite.c:1206-1244) — shifts x2/y2 during affine scaling so
// that the sprite stays anchored at a corner (used ONLY by minigame_countdown.c:448
// SetSpriteMatrixAnchor(sprite, NO_ANCHOR, 26) → the digits 3/2/1 do not slide while
// compressing). Inert for any non-anchored sprite (anchored ≠ true).
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp include/sprite.h:10 `#define NO_ANCHOR 0x800`. */
export const NO_ANCHOR = 0x800;

/** 1:1 decomp src/sprite.c:220-243 `sOamDimensions32[3][4]`: {width, height} in px
 *  per [shape][size]. Used ONLY by UpdateSpriteMatrixAnchorPos. */
const sOamDimensions32: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // ST_OAM_SQUARE
  [[8, 8], [16, 16], [32, 32], [64, 64]],
  // ST_OAM_H_RECTANGLE
  [[16, 8], [32, 8], [32, 16], [64, 32]],
  // ST_OAM_V_RECTANGLE
  [[8, 16], [8, 32], [16, 32], [32, 64]],
];

/** 1:1 decomp src/sprite.c:1213-1223:
 *  ```c
 *  static s32 GetAnchorCoord(s32 a0, s32 a1, s32 coord) {
 *      s32 subResult = a1 - a0, var1;
 *      if (subResult < 0) var1 = -(subResult) >> 9;
 *      else               var1 = -(subResult >> 9);
 *      return coord - ((u32)(coord * a1) / (u32)(a0) + var1);
 *  }
 *  ```
 *  `Math.imul` + `>>> 0` reproduces `(u32)(coord * a1)` (s32 product truncated, then u32);
 *  `a0 >>> 0` = `(u32)a0`. Unsigned integer division = Math.floor. */
function GetAnchorCoord(a0: number, a1: number, coord: number): number {
  const subResult = (a1 - a0) | 0;
  let var1: number;
  if (subResult < 0) var1 = (-subResult) >> 9;   // -(subResult) >> 9
  else               var1 = -(subResult >> 9);   // -(subResult >> 9)
  const prod = Math.imul(coord, a1) >>> 0;        // (u32)(coord * a1)
  const div = Math.floor(prod / (a0 >>> 0));      // / (u32)a0
  return (coord - (div + var1)) | 0;
}

/** 1:1 decomp src/sprite.c:1225-1244 `UpdateSpriteMatrixAnchorPos(sprite, x, y)`.
 *  Shifts sprite.x2/y2 according to the current scale (gOamMatrices[matrixNum].a/.d = pa/pd).
 *  x/y = anchor coords (data[6]/data[7]); NO_ANCHOR skips the axis. Signed division
 *  `(dimension << 16) / pa` → Math.trunc (pa/pd always >0 for a pure scale). */
export function UpdateSpriteMatrixAnchorPos(sprite: DecompSprite, x: number, y: number, rt: DecompRuntime): void {
  const matrixNum = sprite.matrixNum;
  const m = rt.gba.affineParams[matrixNum];
  if (!m) return;
  if (x !== NO_ANCHOR) {
    const dimension = sOamDimensions32[sprite.shape & 3]?.[sprite.size & 3]?.[0] ?? 0;
    const var1 = (dimension << 8);
    const var2 = Math.trunc((dimension << 16) / m.pa);
    sprite.x2 = GetAnchorCoord(var1, var2, x);
  }
  if (y !== NO_ANCHOR) {
    const dimension = sOamDimensions32[sprite.shape & 3]?.[sprite.size & 3]?.[1] ?? 0;
    const var1 = (dimension << 8);
    const var2 = Math.trunc((dimension << 16) / m.pd);
    sprite.y2 = GetAnchorCoord(var1, var2, y);
  }
}

/** 1:1 decomp src/sprite.c:ApplyAffineAnimFrame (l.1330-1344):
 *    if (frameCmd->duration)
 *        frameCmd->duration--, ApplyAffineAnimFrameRelativeAndUpdateMatrix(frameCmd);
 *    else
 *        ApplyAffineAnimFrameAbsolute(frameCmd), ApplyAffineAnimFrameRelativeAndUpdateMatrix(dummy);
 *
 *  When duration != 0: we apply the delta immediately (1st tick) and the
 *  caller uses duration-1 for delayCounter. When duration == 0: set
 *  absolute + dummy relative (= just re-write the matrix).
 *
 *  ⚠️ Audit V2 fix: ApplyAffineAnimFrameAbsolute in the decomp (l.1282-1287)
 *  does `state.rotation = frameCmd->rotation << 8` WITHOUT `& ~0xFF`. The `& ~0xFF`
 *  is applied ONLY by ApplyAffineAnimFrameRelativeAndUpdateMatrix
 *  (l.1308), which does `state.rotation = (state.rotation + (frame.rotation << 8)) & ~0xFF`.
 *  Before, the mask was also applied on the absolute path → low-byte bit drift
 *  in state.rotation for non-zero rotations. For EMERGE/NORMAL (rot=0)
 *  no impact, but for SwingConcave/SpinShrink/etc, which rotate, yes. Fixed by
 *  separating the two paths.
 *
 *  The `ApplyAffineAnimFrameRelativeAndUpdateMatrix(dummy)` after the absolute set
 *  re-writes the matrix without modifying state (= dummy frame add 0,0,0,0). This
 *  guarantees that applyMatrixFromAffineState runs (= matrix update). */
export function ApplyAffineAnimFrame(sprite: DecompSprite, frame: AffineAnimFrameCmd, rt: DecompRuntime): void {
  // 1:1 decomp ApplyAffineAnimFrame (sprite.c:1330): tests the ORIGINAL duration and
  // decrements INSIDE. ⚠️ FIX 2026-06-01: before, the callers (Begin/ContinueAffineAnim)
  // pre-decremented (`if (duration!==0) duration--`) BEFORE this call, which re-tested
  // `duration !== 0` → a duration=1 frame became 0 and fell into the ABSOLUTE branch
  // instead of RELATIVE → the rotation anims at duration=1 (sAffineAnim_BallRotate_4 =
  // FRAME(0,0,25,1)) stayed FROZEN at the absolute angle 25 instead of accumulating +25/frame
  // (the ball did not spin). The existing anims (Emerge/Return = duration 0/12/15/18)
  // are UNCHANGED: duration 0 → absolute, duration ≥2 → relative (same as before).
  if (frame.duration !== 0) {
    // 1:1 decomp 1336-1337: duration-- then relative add + update matrix. The caller reads
    // `frame.duration` AFTER (post-decrement, mutated in place) for delayCounter.
    frame.duration--;
    ApplyAffineAnimFrameRelative(sprite, frame, rt);
  } else {
    // 1:1 decomp 1341-1342: ApplyAffineAnimFrameAbsolute (rotation = frame.rotation<<8,
    // WITHOUT mask l.1286) THEN ApplyAffineAnimFrameRelativeAndUpdateMatrix(dummy={0}) which
    // applies `& ~0xFF` to rotation (l.1308) + re-writes the matrix (ObjAffineSet).
    sprite.xScale = frame.xScale;
    sprite.yScale = frame.yScale;
    // Wrap s16: `frame.rotation << 8` can exceed s16 (e.g. 0x80 << 8 = 0x8000).
    sprite.rotation = _wrapS16(frame.rotation << 8);
    // Dummy relative ({0,0,0,0}) = 1:1 decomp 1342: +0 everywhere, mask rotation, update matrix.
    ApplyAffineAnimFrameRelative(sprite, { xScale: 0, yScale: 0, rotation: 0, duration: 0 }, rt);
  }
}

/** 1:1 decomp ApplyAffineAnimFrameRelativeAndUpdateMatrix: accumulates (= +=)
 *  the xScale/yScale/rotation deltas, then update matrix.
 *  The frame.xScale/yScale/rotation values are DELTAS added each tick. */
export function ApplyAffineAnimFrameRelative(sprite: DecompSprite, frame: AffineAnimFrameCmd, rt: DecompRuntime): void {
  sprite.xScale += frame.xScale;
  sprite.yScale += frame.yScale;
  // Wrap s16: without it, `BagShake` (= ±0x200 per tick) accumulates in float64
  // instead of oscillating. Cf. _wrapS16 above.
  sprite.rotation = _wrapS16((sprite.rotation + (frame.rotation << 8)) & ~0xFF);
  applyMatrixFromAffineState(sprite, rt);
}

/** 1:1 decomp BeginAffineAnim(sprite) (l.1067-1082): called when
 *  affineAnimBeginning=TRUE.
 *
 *  Decomp flow:
 *    1. Check oam.affineMode & ST_OAM_AFFINE_ON_MASK + affineAnims[0][0].type != 32767 (END terminator on first cmd = no anim).
 *    2. matrixNum = GetSpriteMatrixNum(sprite).
 *    3. AffineAnimStateRestartAnim(matrixNum): cmdIndex=0, delayCounter=0, loopCounter=0.
 *    4. GetAffineAnimFrame(matrixNum, sprite, &frameCmd): copy frame at cmdIndex into frameCmd.
 *    5. sprite.affineAnimBeginning = FALSE; sprite.affineAnimEnded = FALSE.
 *    6. ApplyAffineAnimFrame(matrixNum, &frameCmd): applies frame 0 to matrix.
 *       → If frameCmd.duration was > 0, frameCmd.duration is now duration-1.
 *    7. sAffineAnimStates[matrixNum].delayCounter = frameCmd.duration  (= POST-decrement value).
 *
 *  Audit V2 fix: before, we did `delayCounter = frame.duration - 1` ONLY
 *  if duration > 0. The decomp uses frameCmd.duration POST-ApplyAffineAnimFrame
 *  (which decrements only if duration > 0). So:
 *    - duration > 0: ApplyAffineAnimFrame does `frameCmd.duration--`, we read duration-1.
 *    - duration == 0: ApplyAffineAnimFrame does not decrement, we read duration=0.
 *  Our old code: duration > 0 ? duration-1 : 0 → NUMERICALLY equivalent.
 *  But the idiom is clearer when simulating the decomp pattern. */
export function BeginAffineAnim(sprite: DecompSprite, rt: DecompRuntime): void {
  // 1:1 decomp: check sprite.oam.affineMode. Our split → OR with sprite.affineMode.
  const oam = rt.gba.oam[sprite.oamIndex];
  const effective = (oam?.affineMode ?? 0) | sprite.affineMode;
  if (!(effective & ST_OAM_AFFINE_ON_MASK)) return;
  const anim = getAffineAnim(sprite);
  if (!anim) return;
  // Full command-array path (interleaved LOOP(0)/LOOP(n)) if the anim provides `cmds`.
  // 1:1 decomp check l.1069: affineAnims[0][0].type != END (non-empty anim). INERT.
  if (anim.cmds) {
    if (anim.cmds.length === 0 || anim.cmds[0]?.kind === 'end') return;
    beginAffineAnimCmds(sprite, anim, rt);
    return;
  }
  if (anim.frames.length === 0) return;
  // 1:1 decomp AffineAnimStateRestartAnim (l.1253-1258): reset cmdIndex,
  // delayCounter, loopCounter. NB: animNum NOT reset here (differs from
  // AffineAnimStateStartAnim used by StartSpriteAffineAnim).
  sprite.affineAnimCmdIndex = 0;
  sprite.affineAnimDelayCounter = 0;
  sprite.affineAnimBeginning = false;
  sprite.affineAnimEnded = false;
  // Local copy of frame 0 (= frameCmd in decomp). ApplyAffineAnimFrame decrements
  // duration in place if > 0.
  const frame0 = anim.frames[0];
  // 1:1 decomp BeginAffineAnim (sprite.c:1067): GetAffineAnimFrame copies the frame;
  // ApplyAffineAnimFrame decrements it INSIDE (if duration>0) — NO pre-decrement here.
  const frameCmd: AffineAnimFrameCmd = {
    xScale: frame0.xScale,
    yScale: frame0.yScale,
    rotation: frame0.rotation,
    duration: frame0.duration,
  };
  ApplyAffineAnimFrame(sprite, frameCmd, rt);
  // 1:1 decomp l.1078: delayCounter = frameCmd.duration (post-decremented by ApplyAffineAnimFrame).
  sprite.affineAnimDelayCounter = frameCmd.duration;
  // 1:1 decomp l.1079-1080: if (anchored) UpdateSpriteMatrixAnchorPos(sprite, sAnchorX, sAnchorY).
  // sAnchorX/Y = data[6]/data[7] (sprite.c:8-9). Inert if not anchored.
  if (sprite.anchored) UpdateSpriteMatrixAnchorPos(sprite, sprite.data[6], sprite.data[7], rt);
}

/** 1:1 decomp ContinueAffineAnim(sprite) (l.1084-1112).
 *
 *  Decomp flow:
 *    if (oam.affineMode & ST_OAM_AFFINE_ON_MASK) {
 *      matrixNum = GetSpriteMatrixNum(sprite);
 *      if (sAffineAnimStates[matrixNum].delayCounter)
 *        AffineAnimDelay(matrixNum, sprite);              // delay branch
 *      else if (sprite.affineAnimPaused) return;
 *      else {
 *        sAffineAnimStates[matrixNum].animCmdIndex++;
 *        type = ...affineAnims[animNum][cmdIndex].type;
 *        sAffineAnimCmdFuncs[funcIndex](matrixNum, sprite); // dispatch loop/jump/end/frame
 *      }
 *    }
 *
 *  AffineAnimDelay (l.1114-1122):
 *    if (!DecrementAffineAnimDelayCounter(sprite, matrixNum)) {
 *      // = if !affineAnimPaused, since DecrementAffineAnimDelayCounter does
 *      //   `if (!affineAnimPaused) --delayCounter; return affineAnimPaused;`
 *      GetAffineAnimFrame(matrixNum, sprite, &frameCmd);
 *      ApplyAffineAnimFrameRelativeAndUpdateMatrix(matrixNum, &frameCmd);
 *    }
 *
 *  ⚠️ Audit V2 fix: DecrementAffineAnimDelayCounter only decrements if NOT paused.
 *  Before, it always decremented. Consequence: if affineAnimPaused becomes true
 *  mid-anim, our impl still advances, diverging from the decomp.
 *
 *  ⚠️ Audit V2 fix: decomp (l.1090) checks `delayCounter != 0` (= signed s8 in decomp,
 *  but `if (delay)` is truthy if != 0). Our `delayCounter > 0` is equivalent
 *  for positive values but diverges if delayCounter becomes negative (= potential
 *  bug). Exact match: `!= 0` (= delayCounter !== 0). */
export function ContinueAffineAnim(sprite: DecompSprite, rt: DecompRuntime): void {
  const oam = rt.gba.oam[sprite.oamIndex];
  const effective = (oam?.affineMode ?? 0) | sprite.affineMode;
  if (!(effective & ST_OAM_AFFINE_ON_MASK)) return;

  const anim = getAffineAnim(sprite);
  // Full command-array path (interleaved LOOP(0)/LOOP(n)) if the anim provides `cmds`. INERT.
  // Tolerates a null anim (optional chaining) → the rest keeps the legacy per-branch null-guards.
  if (anim?.cmds) { continueAffineAnimCmds(sprite, anim, rt); return; }

  // 1:1 decomp l.1090: `if (delayCounter)` = if delayCounter != 0.
  if (sprite.affineAnimDelayCounter !== 0) {
    // 1:1 decomp AffineAnimDelay (l.1114-1122):
    //   DecrementAffineAnimDelayCounter sets affineAnimPaused return value AND
    //   only decrements if !paused. Then if !paused, re-applies frame relative.
    if (!sprite.affineAnimPaused) {
      sprite.affineAnimDelayCounter--;
      if (anim && sprite.affineAnimCmdIndex < anim.frames.length) {
        const frame = anim.frames[sprite.affineAnimCmdIndex];
        ApplyAffineAnimFrameRelative(sprite, frame, rt);
      }
    }
    // 1:1 decomp l.1109-1110: anchor AFTER the delay branch (never after the paused return).
    if (sprite.anchored) UpdateSpriteMatrixAnchorPos(sprite, sprite.data[6], sprite.data[7], rt);
    return;
  }

  // delayCounter == 0 path (l.1094-1107)
  if (sprite.affineAnimPaused) return;  // 1:1 decomp l.1096: return WITHOUT anchor.

  sprite.affineAnimCmdIndex++;
  if (!anim) return;

  if (sprite.affineAnimCmdIndex >= anim.frames.length) {
    if (anim.terminator === 'END') {
      // 1:1 decomp AffineAnimCmd_end (l.1172-1178):
      //   sprite.affineAnimEnded = TRUE;
      //   sAffineAnimStates[matrixNum].animCmdIndex--;     // back up to last frame
      //   ApplyAffineAnimFrameRelativeAndUpdateMatrix(matrixNum, &dummyFrameCmd);
      sprite.affineAnimEnded = true;
      sprite.affineAnimCmdIndex--;
      // Apply dummy frame relative (= just re-write matrix). State unchanged.
      const dummy: AffineAnimFrameCmd = { xScale: 0, yScale: 0, rotation: 0, duration: 0 };
      ApplyAffineAnimFrameRelative(sprite, dummy, rt);
      if (sprite.anchored) UpdateSpriteMatrixAnchorPos(sprite, sprite.data[6], sprite.data[7], rt);
      return;
    }
    if (anim.terminator === 'JUMP') {
      // 1:1 decomp AffineAnimCmd_jump (sprite.c:1163-1170): cmdIndex = jump.target
      // (target ≠ 0 supported; default 0 = old behaviour). The target indexes frames[].
      sprite.affineAnimCmdIndex = anim.jumpTarget ?? 0;
    } else if (anim.terminator === 'LOOP') {
      // 1:1 decomp AffineAnimCmd_loop (sprite.c:1124): loop counter. Normalized model
      // (frames[] only, top = index 0 = decomp loop behaviour WITHOUT a preceding marker):
      // loops loopCount times then falls through to END. Anims with interleaved
      // LOOP(0)/LOOP(n) MARKERS go through the `cmds` path (no 'LOOP' anim registered → inert).
      if ((sprite.affineAnimLoopCounter ?? 0) === 0) {
        sprite.affineAnimLoopCounter = anim.loopCount ?? 0;   // BeginAffineAnimLoop (l.1134)
      } else {
        sprite.affineAnimLoopCounter = (sprite.affineAnimLoopCounter ?? 0) - 1;  // ContinueAffineAnimLoop (l.1141)
      }
      if ((sprite.affineAnimLoopCounter ?? 0) !== 0) {
        sprite.affineAnimCmdIndex = 0;                        // JumpToTopOfAffineAnimLoop → top
      } else {
        sprite.affineAnimEnded = true;                        // counter exhausted → END
        sprite.affineAnimCmdIndex--;
        ApplyAffineAnimFrameRelative(sprite, { xScale: 0, yScale: 0, rotation: 0, duration: 0 }, rt);
        if (sprite.anchored) UpdateSpriteMatrixAnchorPos(sprite, sprite.data[6], sprite.data[7], rt);
        return;
      }
    }
  }

  const frame = anim.frames[sprite.affineAnimCmdIndex];
  if (frame) {
    // 1:1 decomp AffineAnimCmd_frame/jump (sprite.c:1180/1163): GetAffineAnimFrame +
    // ApplyAffineAnimFrame (decrements the duration INSIDE) + delayCounter = duration post.
    const frameCmd: AffineAnimFrameCmd = {
      xScale: frame.xScale,
      yScale: frame.yScale,
      rotation: frame.rotation,
      duration: frame.duration,
    };
    ApplyAffineAnimFrame(sprite, frameCmd, rt);
    sprite.affineAnimDelayCounter = frameCmd.duration;
  }
  // 1:1 decomp l.1109-1110: anchor after the frame/jump/loop dispatch.
  if (sprite.anchored) UpdateSpriteMatrixAnchorPos(sprite, sprite.data[6], sprite.data[7], rt);
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1:1 COMMAND-ARRAY PATH (anim.cmds present) — LITERAL transcription of
// sprite.c:1084-1186: ContinueAffineAnim + AffineAnimCmd_{loop,jump,end,frame} +
// BeginAffineAnimLoop + ContinueAffineAnimLoop + JumpToTopOfAffineAnimLoop, with the
// loop counter (sprite.affineAnimLoopCounter) and the interleaved LOOP markers.
// INERT as long as no anim registers `cmds` (all current anims = legacy
// frames[]+terminator model) → debt: not exercised in play, to validate at the 1st consumer.
// ═══════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp GetAffineAnimFrame (sprite.c:1322-1328) for a command-array cmd. */
function getAffineAnimFrameFromCmd(cmd: AffineAnimCmd | undefined): AffineAnimFrameCmd {
  if (cmd && cmd.kind === 'frame') {
    return { xScale: cmd.xScale, yScale: cmd.yScale, rotation: cmd.rotation, duration: cmd.duration };
  }
  return { xScale: 0, yScale: 0, rotation: 0, duration: 0 };
}

/** 1:1 decomp JumpToTopOfAffineAnimLoop (sprite.c:1146-1161): rewinds cmdIndex to the cmd
 *  after the preceding LOOP marker (kind==='loop'), only if loopCounter != 0. */
function jumpToTopOfAffineAnimLoopCmds(sprite: DecompSprite, cmds: ReadonlyArray<AffineAnimCmd>): void {
  if ((sprite.affineAnimLoopCounter ?? 0) !== 0) {
    sprite.affineAnimCmdIndex--;
    while (cmds[sprite.affineAnimCmdIndex - 1]?.kind !== 'loop') {
      if (sprite.affineAnimCmdIndex === 0) break;
      sprite.affineAnimCmdIndex--;
    }
    sprite.affineAnimCmdIndex--;
  }
}

/** 1:1 decomp AffineAnimCmd_loop (sprite.c:1124-1130) + Begin/ContinueAffineAnimLoop
 *  (l.1132-1144): Begin sets loopCounter = LOOP.count, Continue decrements it; both
 *  rewind to the top then re-dispatch ContinueAffineAnim (1:1 recursion). */
function affineAnimCmdLoopCmds(sprite: DecompSprite, anim: AffineAnim, rt: DecompRuntime): void {
  const cmds = anim.cmds as ReadonlyArray<AffineAnimCmd>;
  const cmd = cmds[sprite.affineAnimCmdIndex];
  if ((sprite.affineAnimLoopCounter ?? 0) !== 0) {
    sprite.affineAnimLoopCounter = (sprite.affineAnimLoopCounter ?? 0) - 1;  // ContinueAffineAnimLoop
  } else {
    sprite.affineAnimLoopCounter = (cmd && cmd.kind === 'loop') ? cmd.count : 0;  // BeginAffineAnimLoop
  }
  jumpToTopOfAffineAnimLoopCmds(sprite, cmds);
  continueAffineAnimCmds(sprite, anim, rt);
}

/** 1:1 decomp BeginAffineAnim (sprite.c:1067-1082) for the command-array model. */
function beginAffineAnimCmds(sprite: DecompSprite, anim: AffineAnim, rt: DecompRuntime): void {
  const cmds = anim.cmds as ReadonlyArray<AffineAnimCmd>;
  // AffineAnimStateRestartAnim (l.1253-1258): cmdIndex/delay/loop = 0.
  sprite.affineAnimCmdIndex = 0;
  sprite.affineAnimDelayCounter = 0;
  sprite.affineAnimLoopCounter = 0;
  sprite.affineAnimBeginning = false;
  sprite.affineAnimEnded = false;
  const frameCmd = getAffineAnimFrameFromCmd(cmds[0]);
  ApplyAffineAnimFrame(sprite, frameCmd, rt);
  sprite.affineAnimDelayCounter = frameCmd.duration;
  if (sprite.anchored) UpdateSpriteMatrixAnchorPos(sprite, sprite.data[6], sprite.data[7], rt);
}

/** 1:1 decomp ContinueAffineAnim (sprite.c:1084-1112) for the command-array model. */
function continueAffineAnimCmds(sprite: DecompSprite, anim: AffineAnim, rt: DecompRuntime): void {
  const cmds = anim.cmds as ReadonlyArray<AffineAnimCmd>;
  if (sprite.affineAnimDelayCounter !== 0) {
    // AffineAnimDelay (l.1114-1122)
    if (!sprite.affineAnimPaused) {
      sprite.affineAnimDelayCounter--;
      const frameCmd = getAffineAnimFrameFromCmd(cmds[sprite.affineAnimCmdIndex]);
      ApplyAffineAnimFrameRelative(sprite, frameCmd, rt);
    }
  } else if (sprite.affineAnimPaused) {
    return;  // 1:1 decomp l.1096: return WITHOUT anchor.
  } else {
    sprite.affineAnimCmdIndex++;
    const cmd = cmds[sprite.affineAnimCmdIndex];
    const kind = cmd?.kind ?? 'end';
    if (kind === 'loop') {
      affineAnimCmdLoopCmds(sprite, anim, rt);
      return;  // the loop re-dispatch (recursive) already handles the anchor.
    } else if (kind === 'jump') {
      // AffineAnimCmd_jump (l.1163-1170)
      sprite.affineAnimCmdIndex = (cmd && cmd.kind === 'jump') ? cmd.target : 0;
      const frameCmd = getAffineAnimFrameFromCmd(cmds[sprite.affineAnimCmdIndex]);
      ApplyAffineAnimFrame(sprite, frameCmd, rt);
      sprite.affineAnimDelayCounter = frameCmd.duration;
    } else if (kind === 'end') {
      // AffineAnimCmd_end (l.1172-1178)
      sprite.affineAnimEnded = true;
      sprite.affineAnimCmdIndex--;
      ApplyAffineAnimFrameRelative(sprite, { xScale: 0, yScale: 0, rotation: 0, duration: 0 }, rt);
    } else {
      // AffineAnimCmd_frame (l.1180-1186)
      const frameCmd = getAffineAnimFrameFromCmd(cmd);
      ApplyAffineAnimFrame(sprite, frameCmd, rt);
      sprite.affineAnimDelayCounter = frameCmd.duration;
    }
  }
  // 1:1 decomp l.1109-1110: anchor after delay OR dispatch.
  if (sprite.anchored) UpdateSpriteMatrixAnchorPos(sprite, sprite.data[6], sprite.data[7], rt);
}

/** 1:1 decomp `EWRAM_DATA bool8 gAffineAnimsDisabled = FALSE` (sprite.c:292). When TRUE,
 *  AnimateSprite (sprite.c:905) does NOT tick the affine anims → they freeze (set during
 *  the link trade, outside solo). Modelled on globalThis (same substrate as gOamMatrixAllocBitmap)
 *  so that ResetAffineAnimData/ResetSpriteData (sprite.ts) reset it to FALSE without a new
 *  import edge (avoids a TDZ cycle sprite.ts → engine). */
export function AreAffineAnimsDisabled(): boolean {
  return !!(globalThis as Record<string, unknown>).gAffineAnimsDisabled;
}
export function SetAffineAnimsDisabled(v: boolean): void {
  (globalThis as Record<string, unknown>).gAffineAnimsDisabled = v;
}

/** Tick to call each frame from runtime.tickFixed.
 *  For each sprite with an active affine anim, advance the frame.
 *
 *  1:1 decomp: check `oam.affineMode` (= source of truth, the decomp sets
 *  `gSprites[id].oam.affineMode = ST_OAM_AFFINE_NORMAL` directly when
 *  it triggers an affine anim, e.g. main_menu.c:1108 player shrink).
 *  Our split sprite.affineMode/oam.affineMode → we take the OR to
 *  cover both call patterns (= transcribed callbacks that set oam
 *  only, AND manual impls that set sprite.affineMode). */
export function tickAllAffineAnims(rt: DecompRuntime): void {
  // 1:1 decomp AnimateSprite (sprite.c:905): `if (!gAffineAnimsDisabled)` freezes the affine tick.
  if ((globalThis as Record<string, unknown>).gAffineAnimsDisabled) return;
  for (let i = 0; i < MAX_SPRITES; i++) {
    const sprite = rt.gSprites[i];
    if (sprite === undefined) continue;
    if (!sprite.affineAnimsTableName) continue;
    // SINGLE source of truth (item 6): sprite.affineMode = mirror of the C field
    // `sprite->oam.affineMode`; the hardware OAM is a pure output of the sync
    // (syncSpritesToOam) and no longer takes part in the gate. (The old OR oam|sprite +
    // copy oam→sprite re-lit any affine switched off 1:1 on the sprite side: the OAM
    // residual shadow of frame N-1 always won — a bug paid for: sub-menus
    // CONDITION overlapped. The OAM-only switchers were converted to set
    // sprite.affineMode, cf. intro/main_menu/storage/SetBattlerSpriteAffineMode.)
    if (!(sprite.affineMode & ST_OAM_AFFINE_ON_MASK)) continue;
    if (sprite.affineAnimBeginning) {
      BeginAffineAnim(sprite, rt);
    } else if (!sprite.affineAnimEnded) {
      ContinueAffineAnim(sprite, rt);
    }
  }
}
