/**
 * game/pokeball.ts — STRICT 1:1 MIRROR port of `src/pokeball.c` (SEND-OUT sequence).
 *
 * Source of truth: `refs/pokeemeraude/src/pokeball.c`
 *
 * ⚠️ PROGRESSIVE port (pokeball.c = 1345 l.). Scope = the SEND-OUT chain (the trainer
 * throws their ball, the mon emerges), DISTINCT from the CAPTURE throw
 * (SpriteCB_BallThrow + shakes, deferred). This 1st slice = the STANDALONE pieces
 * (constants + GetBattlerPokeballItemId), with no dependency on the SpriteCB chain.
 *
 * Prerequisites ALREADY ported (imported, zero dup):
 *   - ItemIdToBallId            : battle-anim-throw.ts (battle_anim_throw.c:728)
 *   - SpriteCB_PlayerMonFromBall / SpriteCB_OpponentMonFromBall : battle-sprite-callbacks.ts (battle_main.c)
 *   - CreateSprite (tagged template + affineAnims) : decomp-bridge.ts (#20)
 *   - GetBattlerSpriteCoord / GetBattlerSpriteDefault_Y : game/battle_anim_mons.ts (#19)
 *   - InitAnimArcTranslation / AnimTranslateLinear / TranslateAnimHorizontalArc : game/battle_anim_mons.ts
 *   - AnimateBallOpenParticles / LaunchBallFadeMonTask / SetUpForReleaseAffineAnim : pokeball-effects.ts
 *
 * REMAINING (later slices, DORMANT):
 *   - Tables: sBallOamData / sBallAnimSequences / gBallSpriteTemplates (decomp callback =
 *     SpriteCB_BallThrow capture, overridden by the send-out -> SpriteCallbackDummy + capture debt).
 *   - LoadBallGfx / FreeBallGfx: GFX PREREQUISITE to resolve — loading the ball sheet by
 *     TAG (gBallSpriteSheets); our runtime loads ASYNC (sync/async friction, see the peak
 *     coords); battle-anim-throw.ts:498 = stub "Debt R3". To port before the chain.
 *   - DoPokeballSendOutAnimation (335) + Task_DoPokeballSendOutAnim (352) + SpriteCB_PlayerMonSendOut_1/2
 *     (911/924) + SpriteCB_OpponentMonSendOut (991) + SpriteCB_ReleaseMon2FromBall (982) +
 *     SpriteCB_ReleaseMonFromBall (750) + HandleBallAnimEnd (845) + Task_PlayCryWhenReleasedFromBall
 *     (665, cries = debt: PlayCry_ByMode absent).
 *
 * DORMANT: not wired (the send-out still runs on the ad-hoc battle-sendout-anim.ts).
 * The real wiring + removal of the ad-hoc = #22 (user A/B required).
 */

import { CreateSprite } from './sprite';
import type { DecompSprite, DecompTask, DecompRuntime } from '../harness/runtime/decomp-runtime';
import { GetBattlerPosition, GetBattlerAtPosition } from './engine/battle/util';
import { gBattlerPartyIndexes, gActiveBattler, gBattlerTarget, gBattleTypeFlags, setBattlerTarget, setGDoingBattleAnim } from './engine/battle/state';
import { B_SIDE_PLAYER, B_SIDE_OPPONENT, BATTLE_TYPE_DOUBLE } from './engine/battle/constants';
import { gPlayerParty, gEnemyParty, GetMonData, MON_DATA_POKEBALL, MON_DATA_SPECIES } from './engine/battle/party-storage';
import { PlayCry_ByMode, PlayCry_Normal, PlayCry_ReleaseDouble } from './sound';
import { CRY_MODE_NORMAL, CRY_MODE_WEAK, CRY_MODE_DOUBLES, CRY_MODE_WEAK_DOUBLES } from '../include/constants/sound';
import { ShouldPlayNormalMonCry } from './battle_gfx_sfx_util';
import { ANIMCMD_FRAME, ANIMCMD_END, ANIMCMD_JUMP, AnimateSprite, type AnimCmd } from './sprite';
import { ST_OAM_AFFINE_DOUBLE } from '../include/sprite';
import { SpriteCallbackDummy, LoadCompressedSpriteSheetUsingHeap, LoadCompressedSpritePaletteUsingHeap, FreeSpriteTilesByTag, getRuntime, assetCache, PlaySE, PlayCryInternal, LoadSpritePalette, LoadCompressedSpriteSheet } from '../harness/runtime/decomp-globals';
import { GetSpriteTileStartByTag, FreeSpritePaletteByTag, DestroySprite, FreeOamMatrix, IndexOfSpritePaletteTag } from './sprite';

import { BALL_POKE, BALL_DIVE, BALL_LUXURY, BALL_PREMIER, POKEBALL_PLAYER_SENDOUT, POKEBALL_OPPONENT_SENDOUT } from '../include/pokeball';
import { ItemIdToBallId, AnimateBallOpenParticles, AnimateBallOpenParticlesForPokeball, LaunchBallFadeMonTask, SetUpForReleaseAffineAnim } from './battle_anim_throw';
import { DoMonFrontSpriteAnimation } from './pokemon_animation';
import { getBattlerMonSpriteId } from './battle_controller_opponent';
import { SpriteCB_PlayerMonFromBall, SpriteCB_OpponentMonFromBall } from './engine/battle/battle-sprite-callbacks';
import {
  GetBattlerSpriteCoord, InitAnimArcTranslation, AnimTranslateLinear, TranslateAnimHorizontalArc,
} from './battle_anim_mons';
import { Sin } from './trig';
import { isBallAnimActive, setBallAnimActive, setWaitForCry, isIntroAnimActive } from './engine/battle/battle-sprites-data';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { BeginAffineAnim } from './engine/decomp-impls/sprite-engine-impl';
// 1:1 decomp pokeball.c — #define GFX_TAG_* (gfx/palette tags of the Poké Balls).
// Were extracted into decomp-data/src/pokeball-data.ts (auto-gen scaffolding
// removed: its other exports — FUNCTIONS/INCLUDES/*_EXPR/sBallOamData/
// gBallSpriteTemplates placeholders — = extraction metadata, imported by
// nobody, non-1:1).
const GFX_TAG_POKE_BALL = 55000;
const GFX_TAG_GREAT_BALL = 55001;
const GFX_TAG_SAFARI_BALL = 55002;
const GFX_TAG_ULTRA_BALL = 55003;
const GFX_TAG_MASTER_BALL = 55004;
const GFX_TAG_NET_BALL = 55005;
const GFX_TAG_DIVE_BALL = 55006;
const GFX_TAG_NEST_BALL = 55007;
const GFX_TAG_REPEAT_BALL = 55008;
const GFX_TAG_TIMER_BALL = 55009;
const GFX_TAG_LUXURY_BALL = 55010;
const GFX_TAG_PREMIER_BALL = 55011;

// POKEBALL_PLAYER/OPPONENT_SENDOUT (kindOfThrow) = 1:1 include/pokeball.h:33 → include/pokeball.ts
// (imported at the top). The values 1..4 = number of shakes of the capture throw.

/** 1:1 decomp pokeball.c:1338 `static u16 GetBattlerPokeballItemId(u8 battler)`.
 *  Returns the ITEM_X_BALL the battler's mon was captured with (MON_DATA_POKEBALL).
 *  -> ItemIdToBallId() converts it to BALL_X to choose the ball sprite. */
export function GetBattlerPokeballItemId(battler: number): number {
  // 1:1 : GetBattlerSide(battler) == B_SIDE_PLAYER  (= GetBattlerPosition(battler) & BIT_SIDE).
  if ((GetBattlerPosition(battler) & 1) === B_SIDE_PLAYER) {
    return GetMonData(gPlayerParty[gBattlerPartyIndexes[battler]] as never, MON_DATA_POKEBALL) as number;
  }
  return GetMonData(gEnemyParty[gBattlerPartyIndexes[battler]] as never, MON_DATA_POKEBALL) as number;
}

// ════════════════════════════════════════════════════════════════════════════
// TABLES BALL (pokeball.c:92-327) — DATA, consumed by CreateSprite (#20).
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp pokeball.c:92-107 `sBallOamData`: sprite 16x16 (shape SQUARE, size 1),
// ST_OAM_AFFINE_DOUBLE (32x32 render area for the ball's rotation), priority 2.
// (objMode/mosaic/bpp/matrixNum/tileNum/affineParam = defaults of the runtime OAM model.)
const sBallOamData = {
  shape: 0,                          // SPRITE_SHAPE(16x16) = SQUARE
  size: 1,                           // SPRITE_SIZE(16x16)
  affineMode: ST_OAM_AFFINE_DOUBLE,
  priority: 2,
  paletteNum: 0,
};

// 1:1 decomp pokeball.c:109-151 — frame animation sequences of the ball.
// imageValue = tileOffset; duration = frames. ANIMCMD_JUMP(0) = loop, ANIMCMD_END = stop.
const sBallAnimSeq0: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(0, 1), ANIMCMD_END];
const sBallAnimSeq1: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(4, 5), ANIMCMD_FRAME(8, 5), ANIMCMD_END];
const sBallAnimSeq2: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(4, 5), ANIMCMD_FRAME(0, 5), ANIMCMD_END];
const sBallAnimSeq3: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(0, 5), ANIMCMD_JUMP(0)];   // unused?
const sBallAnimSeq4: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(8, 5), ANIMCMD_JUMP(0)];
const sBallAnimSeq5: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(4, 1), ANIMCMD_JUMP(0)];
const sBallAnimSeq6: ReadonlyArray<AnimCmd> = [ANIMCMD_FRAME(12, 1), ANIMCMD_JUMP(0)];
// 1:1 decomp pokeball.c:153-164 `sBallAnimSequences[]` (order 0..6).
export const sBallAnimSequences: ReadonlyArray<ReadonlyArray<AnimCmd>> = [
  sBallAnimSeq0, sBallAnimSeq1, sBallAnimSeq2, sBallAnimSeq3, sBallAnimSeq4, sBallAnimSeq5, sBallAnimSeq6,
];

// 1:1 decomp pokeball.c:205-327 `gBallSpriteTemplates[POKEBALL_COUNT]`, indexed by
// BALL_POKE..BALL_PREMIER (0..11). The 12 entries differ ONLY by the gfx tag
// (oam/anims/affineAnims/callback identical). The decomp callback = SpriteCB_BallThrow
// (CAPTURE throw pokeball.c:424, OUTSIDE the send-out scope); the send-out OVERRIDES the
// callback in Task_DoPokeballSendOutAnim -> SpriteCallbackDummy + capture debt.
// affineAnims = NAME of the registered table (sprite-affine-extras.ts), read by CreateSprite (#20).
// images: NULL (decomp) -> omitted: CreateSprite (#20) routes via tileTag (sheet), not images.
const _ballGfxTags: ReadonlyArray<number> = [
  GFX_TAG_POKE_BALL, GFX_TAG_GREAT_BALL, GFX_TAG_SAFARI_BALL, GFX_TAG_ULTRA_BALL,
  GFX_TAG_MASTER_BALL, GFX_TAG_NET_BALL, GFX_TAG_DIVE_BALL, GFX_TAG_NEST_BALL,
  GFX_TAG_REPEAT_BALL, GFX_TAG_TIMER_BALL, GFX_TAG_LUXURY_BALL, GFX_TAG_PREMIER_BALL,
];
export const gBallSpriteTemplates = _ballGfxTags.map((tag) => ({
  tileTag: tag,
  paletteTag: tag,
  oam: sBallOamData,
  anims: sBallAnimSequences,
  affineAnims: 'sAffineAnim_BallRotate',
  callback: SpriteCallbackDummy,
}));

// ════════════════════════════════════════════════════════════════════════════
// GFX BALL (pokeball.c:60-90 + 1309-1336) — loaded via the DECOMP MECHANISM
// (assetCache preloaded + LoadCompressedSpriteSheet/LoadSpriteSheet SYNC).
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp pokeball.c:60 `gBallSpriteSheets[POKEBALL_COUNT]` (CompressedSpriteSheet).
// data = asset SYMBOL (gBallGfx_X), resolved sync by getAsset in LoadCompressedSpriteSheet
// (= the data in the decomp's ROM). size = 384 (12 tiles). Only BALL_POKE is preloaded
// (ensureBallGfxLoaded); the others = debt (asset not extracted -> getAsset null -> skip).
const gBallSpriteSheets: ReadonlyArray<{ data: string; size: number; tag: number }> = [
  { data: 'gBallGfx_Poke',    size: 384, tag: GFX_TAG_POKE_BALL },
  { data: 'gBallGfx_Great',   size: 384, tag: GFX_TAG_GREAT_BALL },
  { data: 'gBallGfx_Safari',  size: 384, tag: GFX_TAG_SAFARI_BALL },
  { data: 'gBallGfx_Ultra',   size: 384, tag: GFX_TAG_ULTRA_BALL },
  { data: 'gBallGfx_Master',  size: 384, tag: GFX_TAG_MASTER_BALL },
  { data: 'gBallGfx_Net',     size: 384, tag: GFX_TAG_NET_BALL },
  { data: 'gBallGfx_Dive',    size: 384, tag: GFX_TAG_DIVE_BALL },
  { data: 'gBallGfx_Nest',    size: 384, tag: GFX_TAG_NEST_BALL },
  { data: 'gBallGfx_Repeat',  size: 384, tag: GFX_TAG_REPEAT_BALL },
  { data: 'gBallGfx_Timer',   size: 384, tag: GFX_TAG_TIMER_BALL },
  { data: 'gBallGfx_Luxury',  size: 384, tag: GFX_TAG_LUXURY_BALL },
  { data: 'gBallGfx_Premier', size: 384, tag: GFX_TAG_PREMIER_BALL },
];

// 1:1 decomp pokeball.c:76 `gBallSpritePalettes[POKEBALL_COUNT]` (CompressedSpritePalette).
const gBallSpritePalettes: ReadonlyArray<{ data: string; tag: number }> = [
  { data: 'gBallPal_Poke',    tag: GFX_TAG_POKE_BALL },
  { data: 'gBallPal_Great',   tag: GFX_TAG_GREAT_BALL },
  { data: 'gBallPal_Safari',  tag: GFX_TAG_SAFARI_BALL },
  { data: 'gBallPal_Ultra',   tag: GFX_TAG_ULTRA_BALL },
  { data: 'gBallPal_Master',  tag: GFX_TAG_MASTER_BALL },
  { data: 'gBallPal_Net',     tag: GFX_TAG_NET_BALL },
  { data: 'gBallPal_Dive',    tag: GFX_TAG_DIVE_BALL },
  { data: 'gBallPal_Nest',    tag: GFX_TAG_NEST_BALL },
  { data: 'gBallPal_Repeat',  tag: GFX_TAG_REPEAT_BALL },
  { data: 'gBallPal_Timer',   tag: GFX_TAG_TIMER_BALL },
  { data: 'gBallPal_Luxury',  tag: GFX_TAG_LUXURY_BALL },
  { data: 'gBallPal_Premier', tag: GFX_TAG_PREMIER_BALL },
];

/** 1:1 decomp pokeball.c:1309 `void LoadBallGfx(u8 ballId)`. Loads the sheet + palette
 *  of the ball (by tag) if not already in VRAM, then decompresses gOpenPokeballGfx (open
 *  frame) over it. The data is resolved sync via getAsset (preloaded asset). */
export function LoadBallGfx(ballId: number): void {
  if (GetSpriteTileStartByTag(gBallSpriteSheets[ballId].tag) === 0xFFFF) {
    LoadCompressedSpriteSheetUsingHeap(gBallSpriteSheets[ballId]);
    LoadCompressedSpritePaletteUsingHeap(gBallSpritePalettes[ballId]);
  }
  switch (ballId) {
    case BALL_DIVE:
    case BALL_LUXURY:
    case BALL_PREMIER:
      break;
    default: {
      // 1:1 decomp `LZDecompressVram(gOpenPokeballGfx, OBJ_VRAM0 + 0x100 + var*32)`:
      // overwrites the "ball wide open" frame (open.png, 128B = 4 tiles) at tiles
      // [start+8 .. start+11]. LZDecompressVram = a RAW VRAM WRITE (decompress + memcpy);
      // the gOpenPokeballGfx asset is already 4bpp tile data in assetCache (intro-asset-
      // loader), so the faithful equivalent = a direct memcpy into OBJ VRAM. We do NOT USE
      // LoadCompressedSpriteSheet(targetTileBase): it INVALIDATES the overlapping tag ranges
      // -> un-marks the poke.png sheet (start..start+11) -> ball = garbage BLOCK
      // (A/B regression confirmed). An objVram.set touches NO tag (= 1:1 LZDecompressVram).
      // A/B VRAM (dev.ovram): WITHOUT this, tile start+8 = 0 bytes -> "open" ball INVISIBLE
      // (poke.png only has closed[0] + half-open[4] filled; the open[8] frame comes from open.png).
      const var_ = GetSpriteTileStartByTag(gBallSpriteSheets[ballId].tag);
      const openGfx = assetCache.get('gOpenPokeballGfx');
      const rt = getRuntime();
      if (var_ !== 0xFFFF && openGfx && rt?.gba?.objVram) {
        rt.gba.objVram.set(openGfx, var_ * 32 + 0x100); // +0x100 = +8 tiles (4bpp)
      }
      break;
    }
  }
}

/** 1:1 decomp pokeball.c:1332 `void FreeBallGfx(u8 ballId)`. */
export function FreeBallGfx(ballId: number): void {
  FreeSpriteTilesByTag(gBallSpriteSheets[ballId].tag);
  FreeSpritePaletteByTag(gBallSpritePalettes[ballId].tag);
}

// ════════════════════════════════════════════════════════════════════════════
// CHAIN SEND-OUT (pokeball.c) — the trainer throws the ball, the mon emerges.
// These SpriteCBs self-dispatch each frame via runOneFrame -> runSpriteCallbacks
// (= sprite.callback(sprite, rt)), 1:1 with the decomp main loop. DORMANT: not wired
// (the send-out still runs on the ad-hoc battle-sendout-anim.ts); wiring = #22.
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp #defines — index into gAffineAnims_BattleSpritePlayer/OpponentSide.
const BATTLER_AFFINE_NORMAL = 0;
const BATTLER_AFFINE_EMERGE = 1;
// 1:1 decomp include/constants/battle.h — battler positions.
const B_POSITION_PLAYER_LEFT = 0;
const B_POSITION_OPPONENT_LEFT = 1;
const B_POSITION_PLAYER_RIGHT = 2;
const B_POSITION_OPPONENT_RIGHT = 3;
// 1:1 decomp battle_anim.h — BATTLER_COORD_* (coordType of GetBattlerSpriteCoord).
const BATTLER_COORD_X = 0;
const BATTLER_COORD_Y = 1;
const BATTLER_COORD_X_2 = 2;
const BATTLER_COORD_Y_PIC_OFFSET = 3;
// 1:1 decomp include/constants/{pokemon,battle}.h.
const POKEBALL_COUNT = 12;
const MAX_BATTLERS_COUNT = 4;

// 1:1 decomp pokeball.c:922 `#define HIBYTE(x) (((x) >> 8) & 0xFF)`.
function HIBYTE(x: number): number { return (x >> 8) & 0xFF; }
// Reinterprets the low 16 bits as a signed s16 (= decomp (s16) cast; struct Sprite.data[] is s16).
function toS16(v: number): number { return (v << 16) >> 16; }
// 1:1 decomp battle_util.c — IsDoubleBattle() = gBattleTypeFlags & BATTLE_TYPE_DOUBLE.
function IsDoubleBattle(): boolean { return (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0; }
// 1:1 decomp — GetBattlerSide(battler) = GetBattlerPosition(battler) & BIT_SIDE (=1).
function GetBattlerSide(battler: number): number { return GetBattlerPosition(battler) & 1; }
// 1:1 decomp task.c TaskDummy — passive task (no-op); the sprite CB takes over.
function TaskDummy(_task: DecompTask): void { /* no-op */ }

// Adaptation: the Pokemon pointer `mon` (tCryTaskMonPtr1/2, packed into 2 halfwords
// in C) cannot be transposed to JS -> we keep the mon REF in a side Map
// indexed by taskId (see Task_PlayCryWhenReleasedFromBall + SpriteCB_ReleaseMonFromBall).
const _cryTaskMon = new Map<number, unknown>();

// data[] slot macros (1:1 decomp):
//  TASK (Task_DoPokeballSendOutAnim) : tFrames=0 tPan=1 tThrowId=2 tBattler=3 tOpponentBattler=4
//  SPRITE ball : sBattler = data[6]
//  TASK (Task_PlayCryWhenReleasedFromBall) : Species=0 Pan=1 WantedCry=2 Battler=3
//    MonSpriteId=4 MonPtr1=5 MonPtr2=6 Frames=10 State=15

/** 1:1 decomp pokeball.c:335 `u8 DoPokeballSendOutAnimation(s16 pan, u8 kindOfThrow)`.
 *  Creates the task that spawns the ball at the thrower (gActiveBattler). */
export function DoPokeballSendOutAnimation(pan: number, kindOfThrow: number): number {
  const rt = getRuntime();
  setGDoingBattleAnim(true);
  setBallAnimActive(gActiveBattler, true);

  const taskId = rt.CreateTask((t) => Task_DoPokeballSendOutAnim(t, rt), 5);
  const task = rt.gTasks[taskId];
  if (task) {
    task.data[1] = pan;            // tPan
    task.data[2] = kindOfThrow;    // tThrowId
    task.data[3] = gActiveBattler; // tBattler
  }
  return 0;
}

/** 1:1 decomp pokeball.c:352 `static void Task_DoPokeballSendOutAnim(u8 taskId)`. */
function Task_DoPokeballSendOutAnim(task: DecompTask, rt: DecompRuntime): void {
  const taskId = task.taskId;
  let notSendOut = false;

  if (task.data[0] === 0) {        // tFrames: 1 frame of delay before the spawn
    task.data[0]++;
    return;
  }

  const throwCaseId = task.data[2];   // tThrowId
  const battler = task.data[3];       // tBattler

  let itemId: number;
  if (GetBattlerSide(battler) !== B_SIDE_PLAYER)
    itemId = GetMonData(gEnemyParty[gBattlerPartyIndexes[battler]] as never, MON_DATA_POKEBALL) as number;
  else
    itemId = GetMonData(gPlayerParty[gBattlerPartyIndexes[battler]] as never, MON_DATA_POKEBALL) as number;

  const ballId = ItemIdToBallId(itemId);
  LoadBallGfx(ballId);
  const ballSpriteId = CreateSprite(gBallSpriteTemplates[ballId], 32, 80, 29);
  const ball = rt.gSprites[ballSpriteId];
  if (!ball) { rt.DestroyTask(taskId); return; }
  // 1:1 ad-hoc PROVEN (battle-sendout-anim.ts:232): the ball is ST_OAM_AFFINE_DOUBLE — apply
  // frame 0 of the affine (identity matrix) IMMEDIATELY, otherwise its 2x render area maps an
  // uncomputed matrix = garbage/BLACK before the 1st tickAllAffineAnims. CreateSprite #20 has already
  // done StartSpriteAffineAnim(0) + allocated the matrix; BeginAffineAnim sets the frame.
  BeginAffineAnim(ball, rt);
  ball.data[0] = 0x80;
  ball.data[1] = 0;
  ball.data[7] = throwCaseId;

  switch (throwCaseId) {
    case POKEBALL_PLAYER_SENDOUT:
      setBattlerTarget(battler);
      ball.x = 24;
      ball.y = 68;
      ball.callback = SpriteCB_PlayerMonSendOut_1;
      break;
    case POKEBALL_OPPONENT_SENDOUT:
      ball.x = GetBattlerSpriteCoord(battler, BATTLER_COORD_X);
      ball.y = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y) + 24;
      setBattlerTarget(battler);
      ball.data[0] = 0;
      ball.callback = SpriteCB_OpponentMonSendOut;
      break;
    default:
      setBattlerTarget(GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT));
      notSendOut = true;
      break;
  }

  ball.data[6] = gBattlerTarget;   // sBattler
  if (!notSendOut) {
    rt.DestroyTask(taskId);
    return;
  }

  // 1:1 pokeball.c:409 — throw anim UNUSED (capture, never reached in send-out).
  ball.data[0] = 34;
  ball.data[2] = GetBattlerSpriteCoord(gBattlerTarget, BATTLER_COORD_X);
  ball.data[4] = GetBattlerSpriteCoord(gBattlerTarget, BATTLER_COORD_Y) - 16;
  ball.data[5] = -40;
  InitAnimArcTranslation(ball);
  const ballOam = rt.gba.oam[ball.oamIndex];
  if (ballOam) ballOam.affineParam = taskId;
  task.data[4] = gBattlerTarget;   // tOpponentBattler
  task.func = TaskDummy;
  // 1:1 PlaySE(SE_BALL_THROW) — SE DEFERRED (user instruction: do not touch BGM/SE).
}

/** 1:1 decomp pokeball.c:911 `static void SpriteCB_PlayerMonSendOut_1(struct Sprite *sprite)`. */
function SpriteCB_PlayerMonSendOut_1(sprite: DecompSprite, rt: DecompRuntime): void {
  sprite.data[0] = 25;
  sprite.data[2] = GetBattlerSpriteCoord(sprite.data[6], BATTLER_COORD_X_2);
  sprite.data[4] = GetBattlerSpriteCoord(sprite.data[6], BATTLER_COORD_Y_PIC_OFFSET) + 24;
  sprite.data[5] = -30;
  const oam = rt.gba.oam[sprite.oamIndex];
  if (oam) oam.affineParam = sprite.data[6];   // saves sBattler in the low byte of affineParam
  InitAnimArcTranslation(sprite);              // OVERWRITES data[6] with 0x8000/data[0] (= phase increment)
  sprite.callback = SpriteCB_PlayerMonSendOut_2;
}

/** 1:1 decomp pokeball.c:924 `static void SpriteCB_PlayerMonSendOut_2(struct Sprite *sprite)`.
 *  Parabolic arc with a slowed APEX phase (HIBYTE(data[7]) in [35,80)) where the ball
 *  glides + spins (affine anim 4), then a normal arc down to the ground -> release. */
function SpriteCB_PlayerMonSendOut_2(sprite: DecompSprite, rt: DecompRuntime): void {
  const oam = rt.gba.oam[sprite.oamIndex];
  if (!oam) return;
  let r6: number;
  let r7: number;

  if (HIBYTE(sprite.data[7]) >= 35 && HIBYTE(sprite.data[7]) < 80) {
    if ((oam.affineParam & 0xFF00) === 0) {
      r6 = sprite.data[1] & 1;
      r7 = sprite.data[2] & 1;
      sprite.data[1] = ((Math.trunc(toS16(sprite.data[1]) / 3) & ~1) | r6) & 0xFFFF;
      sprite.data[2] = ((Math.trunc(toS16(sprite.data[2]) / 3) & ~1) | r7) & 0xFFFF;
      rt.StartSpriteAffineAnim(sprite.spriteId, 4);
    }
    const r4 = sprite.data[0];
    AnimTranslateLinear(sprite);
    sprite.data[7] = (sprite.data[7] + Math.trunc(toS16(sprite.data[6]) / 3)) & 0xFFFF;
    sprite.y2 += Sin(HIBYTE(sprite.data[7]), toS16(sprite.data[5]));
    oam.affineParam = (oam.affineParam + 0x100) & 0xFFFF;
    if (((oam.affineParam >> 8) % 3) !== 0) sprite.data[0] = r4;
    else sprite.data[0] = r4 - 1;
    if (HIBYTE(sprite.data[7]) >= 80) {
      r6 = sprite.data[1] & 1;
      r7 = sprite.data[2] & 1;
      sprite.data[1] = (((toS16(sprite.data[1]) * 3) & ~1) | r6) & 0xFFFF;
      sprite.data[2] = (((toS16(sprite.data[2]) * 3) & ~1) | r7) & 0xFFFF;
    }
  } else {
    if (TranslateAnimHorizontalArc(sprite)) {
      sprite.x += sprite.x2;
      sprite.y += sprite.y2;
      sprite.y2 = 0;
      sprite.x2 = 0;
      sprite.data[6] = oam.affineParam & 0xFF;   // restores sBattler from affineParam
      sprite.data[0] = 0;

      if (IsDoubleBattle() && isIntroAnimActive()
        && sprite.data[6] === GetBattlerAtPosition(B_POSITION_PLAYER_RIGHT))
        sprite.callback = SpriteCB_ReleaseMon2FromBall;
      else
        sprite.callback = SpriteCB_ReleaseMonFromBall;

      rt.StartSpriteAffineAnim(sprite.spriteId, 0);
    }
  }
}

/** 1:1 decomp pokeball.c:982 `static void SpriteCB_ReleaseMon2FromBall(struct Sprite *sprite)`. */
function SpriteCB_ReleaseMon2FromBall(sprite: DecompSprite, _rt: DecompRuntime): void {
  if (sprite.data[0]++ > 24) {
    sprite.data[0] = 0;
    sprite.callback = SpriteCB_ReleaseMonFromBall;
  }
}

/** 1:1 decomp pokeball.c:991 `static void SpriteCB_OpponentMonSendOut(struct Sprite *sprite)`. */
function SpriteCB_OpponentMonSendOut(sprite: DecompSprite, _rt: DecompRuntime): void {
  sprite.data[0]++;
  if (sprite.data[0] > 15) {
    sprite.data[0] = 0;
    if (IsDoubleBattle() && isIntroAnimActive()
      && sprite.data[6] === GetBattlerAtPosition(B_POSITION_OPPONENT_RIGHT))
      sprite.callback = SpriteCB_ReleaseMon2FromBall;
    else
      sprite.callback = SpriteCB_ReleaseMonFromBall;
  }
}

/** 1:1 decomp pokeball.c:750 `static void SpriteCB_ReleaseMonFromBall(struct Sprite *sprite)`.
 *  The ball opens (anim 1) + particles + white fade of the mon + the mon emerges (affine
 *  EMERGE) + cry. Switches the ball to HandleBallAnimEnd. */
function SpriteCB_ReleaseMonFromBall(sprite: DecompSprite, rt: DecompRuntime): void {
  const battler = sprite.data[6];   // sBattler
  rt.StartSpriteAnim(sprite.spriteId, 1);
  const ballId = ItemIdToBallId(GetBattlerPokeballItemId(battler));
  // 1:1 pokeball.c:757 — mirror of battle_anim_throw (PlaySE SE_BALL_OPEN inside).
  AnimateBallOpenParticles(sprite.x, sprite.y - 5, 1, 28, ballId);
  sprite.data[0] = LaunchBallFadeMonTask(rt, true, sprite.data[6], 14, ballId);
  sprite.callback = HandleBallAnimEnd;

  if (rt.gMain.inBattle) {
    let mon: unknown;
    let pan: number;
    if (GetBattlerSide(battler) !== B_SIDE_PLAYER) {
      mon = gEnemyParty[gBattlerPartyIndexes[battler]];
      pan = 25;
    } else {
      mon = gPlayerParty[gBattlerPartyIndexes[battler]];
      pan = -25;
    }

    const species = GetMonData(mon as never, MON_DATA_SPECIES) as number;

    // 1:1 pokeball.c:781 — BGM block (double MULTI/LINK only, never in a wild single).
    // DEFERRED (user instruction: do not touch BGM): m4aMPlayStop / m4aMPlayVolumeControl not
    // ported. The 1:1 conditional structure is kept (no-op).
    if ((battler === GetBattlerAtPosition(B_POSITION_PLAYER_LEFT) || battler === GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT))
      && IsDoubleBattle() && isIntroAnimActive()) {
      // if (MULTI && LINK) { if (IsBGMPlaying()) m4aMPlayStop(&gMPlayInfo_BGM); }
      // else m4aMPlayVolumeControl(&gMPlayInfo_BGM, TRACKS_ALL, 128);
    }

    let wantedCryCase: number;
    if (!IsDoubleBattle() || !isIntroAnimActive())
      wantedCryCase = 0;
    else if (battler === GetBattlerAtPosition(B_POSITION_PLAYER_LEFT) || battler === GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT))
      wantedCryCase = 1;
    else
      wantedCryCase = 2;

    setWaitForCry(battler, true);

    const taskId = rt.CreateTask((t) => Task_PlayCryWhenReleasedFromBall(t, rt), 3);
    const cryTask = rt.gTasks[taskId];
    if (cryTask) {
      cryTask.data[0] = species;                          // tCryTaskSpecies
      cryTask.data[1] = pan;                              // tCryTaskPan
      cryTask.data[2] = wantedCryCase;                    // tCryTaskWantedCry
      cryTask.data[3] = battler;                          // tCryTaskBattler
      cryTask.data[4] = getBattlerMonSpriteId(sprite.data[6]); // tCryTaskMonSpriteId
      cryTask.data[15] = 0;                               // tCryTaskState
      // tCryTaskMonPtr1/2 (data[5]/data[6]) = Pokemon pointer in C -> ref via side Map.
      _cryTaskMon.set(taskId, mon);
    }
  }

  const monSpriteId = getBattlerMonSpriteId(sprite.data[6]);
  rt.StartSpriteAffineAnim(monSpriteId, BATTLER_AFFINE_EMERGE);

  // 1:1 pokeball.c:817 — switches the mon to its emergence CB (battle_main.c). These 2
  // callbacks are still on the ad-hoc BattleSprite model (structural subset of
  // DecompSprite: they only read sprite.affineAnimEnded/data/...) -> type bridge here;
  // pure DecompSprite port + runtime check = #22.
  if (GetBattlerSide(sprite.data[6]) === B_SIDE_OPPONENT)
    rt.setSpriteCallback(monSpriteId, SpriteCB_OpponentMonFromBall as unknown as (s: DecompSprite, r: DecompRuntime) => void);
  else
    rt.setSpriteCallback(monSpriteId, SpriteCB_PlayerMonFromBall as unknown as (s: DecompSprite, r: DecompRuntime) => void);

  const monSprite = rt.gSprites[monSpriteId];
  if (monSprite) {
    AnimateSprite(rt, monSprite as Parameters<typeof AnimateSprite>[1]);
    monSprite.data[1] = 0x1000;
  }
}

/** 1:1 decomp pokeball.c:845 `static void HandleBallAnimEnd(struct Sprite *sprite)`.
 *  Reveals the mon, lowers the silhouette (y2 = data[1]>>8) while the affine
 *  EMERGE runs; at the end: NORMAL + destroys the ball + frees the gfx if all are done. */
function HandleBallAnimEnd(sprite: DecompSprite, rt: DecompRuntime): void {
  let affineAnimEnded = false;
  const battler = sprite.data[6];   // sBattler
  const monSpriteId = getBattlerMonSpriteId(battler);
  const mon = rt.gSprites[monSpriteId];

  if (mon) mon.invisible = false;
  if (sprite.animEnded) sprite.invisible = true;
  if (mon && mon.affineAnimEnded) {
    rt.StartSpriteAffineAnim(monSpriteId, BATTLER_AFFINE_NORMAL);
    affineAnimEnded = true;
  } else if (mon) {
    mon.data[1] -= 288;
    mon.y2 = mon.data[1] >> 8;
  }

  if (sprite.animEnded && affineAnimEnded) {
    if (mon) mon.y2 = 0;
    setGDoingBattleAnim(false);
    setBallAnimActive(battler, false);
    FreeOamMatrix(sprite.matrixNum);
    DestroySprite(sprite.spriteId);

    let doneBattlers = 0;
    for (let i = 0; i < MAX_BATTLERS_COUNT; i++) {
      if (isBallAnimActive(i) === false) doneBattlers++;
    }
    if (doneBattlers === MAX_BATTLERS_COUNT) {
      for (let i = 0; i < POKEBALL_COUNT; i++) FreeBallGfx(i);
    }
  }
}

/** 1:1 decomp pokeball.c:665 `static void Task_PlayCryWhenReleasedFromBall(u8 taskId)`.
 *  Waits for the end of the affine EMERGE, then plays the mon's cry. CRIES DEFERRED (user
 *  instruction: do not touch SE) -> 1:1 state structure kept, PlayCry_* not ported;
 *  the only effect kept = clearing waitForCry + DestroyTask at the right time (anti-block). */
function Task_PlayCryWhenReleasedFromBall(task: DecompTask, rt: DecompRuntime): void {
  const taskId = task.taskId;
  const species = task.data[0];     // tCryTaskSpecies
  const pan = task.data[1];         // tCryTaskPan
  const wantedCry = task.data[2];   // tCryTaskWantedCry
  const battler = task.data[3];     // tCryTaskBattler
  const monSpriteId = task.data[4]; // tCryTaskMonSpriteId
  const mon = _cryTaskMon.get(taskId); // tCryTaskMonPtr1/2 (ref via side Map)

  switch (task.data[15]) {          // tCryTaskState
    case 0:
    default: {
      const monSprite = rt.gSprites[monSpriteId];
      if (monSprite && monSprite.affineAnimEnded)
        task.data[15] = wantedCry + 1;
      break;
    }
    case 1: {
      // 1:1 pokeball.c:683-686: PlayCry_ByMode(species, pan, NORMAL/WEAK).
      // 1:1 timing: after affineAnimEnded (case 0 -> state 1 = end of the emergence).
      if (ShouldPlayNormalMonCry(mon) === true)
        PlayCry_ByMode(species, pan, CRY_MODE_NORMAL);
      else
        PlayCry_ByMode(species, pan, CRY_MODE_WEAK);
      setWaitForCry(battler, false);
      _cryTaskMon.delete(taskId);
      rt.DestroyTask(taskId);
      break;
    }
    case 2:
      // 1:1 StopCryAndClearCrySongs() — DEFERRED.
      task.data[10] = 3;            // tCryTaskFrames
      task.data[15] = 20;
      break;
    case 20:
      if (task.data[10] === 0) {
        // 1:1 pokeball.c:698-702: PlayCry_ReleaseDouble(species, pan, DOUBLES/WEAK_DOUBLES).
        if (ShouldPlayNormalMonCry(mon) === true)
          PlayCry_ReleaseDouble(species, pan, CRY_MODE_DOUBLES);
        else
          PlayCry_ReleaseDouble(species, pan, CRY_MODE_WEAK_DOUBLES);
        setWaitForCry(battler, false);
        _cryTaskMon.delete(taskId);
        rt.DestroyTask(taskId);
      } else {
        task.data[10]--;
      }
      break;
    case 3:
      task.data[10] = 6;
      task.data[15] = 30;
      break;
    case 30:
      if (task.data[10] !== 0) { task.data[10]--; break; }
      // 1:1 decomp: tCryTaskState++ (->31) THEN fall-through into case 31 IN THE SAME FRAME. The cries
      // being deferred, IsCryPlayingOrClearCrySongs() is always false -> we enter the if ->
      // StopCryAndClearCrySongs (deferred) + tCryTaskFrames=3 + tCryTaskState++ (->32). Net: 32.
      // (unrolled inline because TS forbids a real fall-through, noFallthroughCasesInSwitch).
      task.data[10] = 3;
      task.data[15] = 32;
      break;
    case 31:
      // 1:1: re-entrant while the cry plays; cries deferred -> advance directly (state=32).
      task.data[10] = 3;
      task.data[15] = 32;
      break;
    case 32:
      if (task.data[10] !== 0) { task.data[10]--; break; }
      // 1:1 pokeball.c:738-742: PlayCry_ReleaseDouble(species, pan, NORMAL/WEAK).
      if (ShouldPlayNormalMonCry(mon) === true)
        PlayCry_ReleaseDouble(species, pan, CRY_MODE_NORMAL);
      else
        PlayCry_ReleaseDouble(species, pan, CRY_MODE_WEAK);
      setWaitForCry(battler, false);
      _cryTaskMon.delete(taskId);
      rt.DestroyTask(taskId);
      break;
  }
}

/** 1:1 decomp `DoHitAnimHealthboxEffect(battler)` (pokeball.c): an invisible
 *  controller sprite that makes the HEALTHBOX oscillate (+1/-1 alternating, 21
 *  frames) when the mon is hit. Goal T5 2026-06-10. */
export function DoHitAnimHealthboxEffect(battler: number): void {
  const rt = (globalThis as { __rt?: { gSprites?: Array<{ data: number[]; invisible?: boolean; callback?: unknown } | undefined> } }).__rt;
  if (!rt || !rt.gSprites) return;
  const hb = (globalThis as { __battleHealthbox?: { gHealthboxSpriteIds?: number[] } }).__battleHealthbox;
  const hbId = hb?.gHealthboxSpriteIds?.[battler] ?? -1;
  if (hbId < 0) return;
  const spriteId = CreateSprite({ oam: { shape: 0, size: 0 }, images: [] } as never, 0, 0, 0xFF);
  const sp = rt.gSprites[spriteId];
  if (!sp) return;
  sp.invisible = true;
  sp.data = sp.data ?? [0, 0, 0, 0, 0, 0, 0, 0];
  sp.data[0] = 1;
  sp.data[1] = hbId;
  (sp as { callback: unknown }).callback = SpriteCB_HitAnimHealthoxEffect;
}

/** 1:1 decomp `SpriteCB_HitAnimHealthoxEffect` (decomp typo kept). */
function SpriteCB_HitAnimHealthoxEffect(sprite: { data: number[] }): void {
  const rt = (globalThis as { __rt?: { gSprites?: Array<{ x2: number; y2: number } | undefined>; DestroySprite?: (id: number) => void } }).__rt;
  const hb = rt?.gSprites?.[sprite.data[1]];
  if (hb) {
    hb.y2 = sprite.data[0];
  }
  sprite.data[0] = -sprite.data[0];
  sprite.data[2] = (sprite.data[2] ?? 0) + 1;
  if (sprite.data[2] === 21) {
    if (hb) { hb.x2 = 0; hb.y2 = 0; }
    const self = sprite as { spriteId?: number };
    if (rt && self.spriteId !== undefined) {
      DestroySprite(self.spriteId);
      // no gSprites.delete (slot kept, 1:1)
    } else {
      // fallback: neutralise the callback
      (sprite as { callback?: unknown }).callback = null;
    }
  }
}


// ════════════════════════════════════════════════════════════════════════════
// RELEASE BALL OUTSIDE BATTLE (Birch/OW) — relocated from decomp-globals (lot1e-2, cycle fix).
// 1:1 decomp pokeball.c:1031 CreatePokeballSpriteToReleaseMon + :1088 SpriteCB_ReleasedMonFlyOut.
// It was in the god-module -> cycle decomp-globals<->battle_anim_throw; returned to its home pokeball.c.
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp src/pokeball.c:1031 CreatePokeballSpriteToReleaseMon.
 *  Creates a pokeball sprite at (x, y), hides the mon sprite (= Lotad), schedules
 *  the animation: delay frames -> SE_BALL_OPEN + cry + reveal Lotad -> fade ball.
 *
 *  Phase A simplified 1:1 impl: visible pokeball sprite + audio + Lotad reveal.
 *  Phase B (future): interpolated trajectory + open frames anim + sparkle particles. */
export function CreatePokeballSpriteToReleaseMon(
  monSpriteId: number, _monPalNum: number, x: number, y: number,
  oamPriority: number, _subpriority: number, delay: number,
  fadePalettes: number, species: number,
): number {
  const r = getRuntime()!;
  const SE_BALL_OPEN = 15;
  const POKEBALL_TAG = 'Pokeball_Birch';
  const POKEBALL_PAL_TAG = 0xD6FF;  // = GFX_TAG_POKE_BALL = 55007

  // 1:1 decomp pokeball.c:1035-1037: LoadCompressedSpriteSheet + LoadCompressedSpritePalette + CreateSprite
  LoadSpritePalette({ data: 'gBallPal_Poke', tag: POKEBALL_PAL_TAG });
  LoadCompressedSpriteSheet({ data: 'gBallGfx_Poke', size: 384, tag: POKEBALL_TAG });
  // 1:1 STRICT primary array read via sprite.ts helpers (sprite.c:1542 + :1637).
  const tileBaseRaw = GetSpriteTileStartByTag(POKEBALL_TAG);
  const palSlotRaw = IndexOfSpritePaletteTag(POKEBALL_PAL_TAG);
  const tileBase = tileBaseRaw === 0xFFFF ? 0 : tileBaseRaw;
  const palSlot = palSlotRaw === 0xFF ? 0 : palSlotRaw;

  // 1:1 decomp pokeball.c:1326-1328 LoadBallGfx:
  //   LZDecompressVram(gOpenPokeballGfx, OBJ_VRAM0 + 0x100 + var * 32);
  // poke.png only contains closed/opening (= 12 tiles); the last 4 tiles
  // (= "open frame" tiles 8-11) are overwritten by open.png (16x16).
  // Without this overwrite, oam.tileId = tileBase+8 shows frame 2 of poke.png
  // (= non-open transition state) -> the user sees "the ball sprite never
  // goes to 'open'". Skipped for BALL_DIVE/LUXURY/PREMIER (1:1 decomp).
  LoadCompressedSpriteSheet({
    data: 'gOpenPokeballGfx',
    size: 128,
    tag: POKEBALL_TAG + '_Open',
    targetTileBase: tileBase + 8,  // overwrite tile 8-11 with open frame
  });
  // Pokeball sprite 16x16 (shape=0 size=1).
  // 1:1 decomp pokeball.c:1041: oamPriority param. Ball z-order management:
  // Birch sprite OAM index = 0 (created FIRST in AddBirchSpeechObjects).
  // The compositor iterates OAM in REVERSE order (= sprite index 0 drawn LAST
  // -> ABOVE). So a ball created after Birch = higher OAM index = drawn
  // FIRST = behind Birch. This is the 1:1 decomp behaviour (= Birch
  // holds the ball, his hand partly covers the ball). The original user screenshot
  // confirms this overlap.
  const { spriteId: ballSpriteId } = r.CreateSpriteAtOam({
    tileId: tileBase, paletteBank: palSlot, x, y,
    shape: 0, size: 1, priority: oamPriority,
  });

  // 1:1 decomp pokeball.c:1040-1054:
  //   gSprites[spriteId].sFinalMonX = gSprites[monSpriteId].x;  // remember dest
  //   gSprites[spriteId].sFinalMonY = gSprites[monSpriteId].y;
  //   gSprites[monSpriteId].x = x;          // teleport mon to ball pos
  //   gSprites[monSpriteId].y = y;
  //   gSprites[monSpriteId].invisible = TRUE;
  // The sFinalMonX/Y are later used by SpriteCB_ReleasedMonFlyOut to
  // interpolate the mon back to its final target position via a sin arc.
  const monSprite = r.gSprites[monSpriteId];
  let finalMonX = x, finalMonY = y;
  if (monSprite) {
    finalMonX = monSprite.x;
    finalMonY = monSprite.y;
    monSprite.x = x;
    monSprite.y = y;
    monSprite.invisible = true;
  }
  // ⚠️ Z-ORDER HACK (= NOT 1:1 decomp, to be fixed properly):
  // The decomp pokeball.c uses `subpriority` for z-order between sprites with the
  // same OAM priority (= ball=0, Birch=0). Our engine compositor uses OAM index
  // order only -> Birch created FIRST (OAM 0) is drawn LAST
  // (= above). User: "Pokeball behind his hand" -> visual bug.
  //
  // Workaround: bump Birch priority to 1 during the release anim -> ball
  // priority 0 drawn ABOVE Birch priority 1. Restored when the ball task
  // ends. Birch sprite ID via the main task data[8] (= tBirchSpriteId).
  //
  // PROPER TODO: implement `subpriority` in CreateSpriteAtOam +
  // compositor sorts by subpriority (= 1:1 decomp src/sprite.c CreateSpriteAt).
  const mainTaskId = (globalThis as Record<string, unknown>).sBirchSpeechMainTaskId as number | undefined;
  let birchOamIdx = -1;
  let birchPrioritySaved = 0;
  if (mainTaskId !== undefined) {
    const mainTask = r.gTasks[mainTaskId];
    if (mainTask) {
      const birchSpriteId = mainTask.data[8];
      const birchSprite = r.gSprites[birchSpriteId];
      if (birchSprite) {
        birchOamIdx = birchSprite.oamIndex;
        birchPrioritySaved = r.gba.oam[birchOamIdx]?.priority ?? 0;
        if (r.gba.oam[birchOamIdx]) r.gba.oam[birchOamIdx].priority = 1;
      }
    }
  }

  // 1:1 decomp pokeball.c:1051: `gSprites[spriteId].callback = SpriteCB_ReleaseMonFromBall`.
  // We use a sprite callback (= invoked by runSpriteCallbacks every frame)
  // rather than a separate task -> 1:1 fidelity + uses the existing infra
  // (StartSpriteAffineAnim, PlayCryInternal, syncSpritesToOam).
  //
  // sprite.data[] usage (= 1:1 decomp pokeball.c:SpriteCB_ReleaseMonFromBall):
  //   data[0] = countdown frames
  //   data[1] = step
  //   data[6] = original monSprite priority (saved)
  //
  // Simplified sequence (= non-battle Birch release, single-mon path):
  //   step 0: countdown delay frames (ball idle frame closed)
  //   step 1: ball anim "open" + SE_BALL_OPEN + reveal Lotad + StartSpriteAffineAnim emerge + PlayCryInternal
  //   step 2: wait emerge done + ball invisible + restore Birch priority
  //   step 3: sprite.callback = SpriteCallbackDummy (= signal WaitForLotad case 0)
  // 1:1 decomp pokeball.c structure: TWO sprite callbacks (delay + fly-out arc),
  // not a custom step machine. ball.data fields match the decomp aliases:
  //   data[0]  = sDelay (initial countdown)
  //   data[6]  = sTrigIdx (fly-out interpolation 0..128, +4 per frame)
  //   data[7]  = sFinalMonX (saved mon target x)
  //   data[8]  = sFinalMonY (saved mon target y)
  //
  // Sequence (= pokeball.c:1057 + 1088):
  //   SpriteCB_PokeballReleaseMon: countdown -> ball anim + sparkles + flash +
  //                                 reveal mon + emerge affine, switch callback
  //   SpriteCB_ReleasedMonFlyOut : sin-arc interpolate mon ball->final, then
  //                                 set callback = SpriteCallbackDummy.
  //
  // No cry for non-battle (= 1:1 decomp pokeball.c:761 `if (gMain.inBattle)`).
  const TILES_PER_FRAME = 4;
  const ballSprite = r.gSprites[ballSpriteId];
  if (!ballSprite) return ballSpriteId;
  ballSprite.data[0] = delay;
  ballSprite.data[7] = finalMonX;
  ballSprite.data[8] = finalMonY;
  // Closure-captured fields used by SpriteCB_ReleasedMonFlyOut_Birch:
  // 1:1 decomp `sprite->sMonSpriteId` + Birch-specific Z-order cleanup +
  // species (used by DoMonFrontSpriteAnimation for PlayCry_Normal).
  (ballSprite as DecompSprite & { _monSpriteId: number; _species: number })._monSpriteId = monSpriteId;
  (ballSprite as DecompSprite & { _monSpriteId: number; _species: number })._species = species;
  if (birchOamIdx >= 0) {
    (ballSprite as DecompSprite & { _restoreBirchPriority: () => void })._restoreBirchPriority = () => {
      if (r.gba.oam[birchOamIdx]) r.gba.oam[birchOamIdx].priority = birchPrioritySaved;
    };
  }

  // 1:1 decomp pokeball.c:1057 SpriteCB_PokeballReleaseMon
  ballSprite.callback = (sprite, runtime) => {
    if (sprite.data[0] > 0) { sprite.data[0]--; return; }
    const ball = sprite;
    const m = runtime.gSprites[monSpriteId];
    // Ball "open" anim frame (= StartSpriteAnim 1, ball.png frame index 2 = 8 tiles).
    const ballOam = runtime.gba.oam[ball.oamIndex];
    if (ballOam) ballOam.tileId = tileBase + TILES_PER_FRAME * 2;
    PlaySE(SE_BALL_OPEN);
    // 1:1 decomp pokeball.c:1072 AnimateBallOpenParticlesForPokeball.
    AnimateBallOpenParticlesForPokeball(runtime, ball.x, ball.y - 5, oamPriority, 0, BALL_POKE);
    if (m) {
      // 1:1 decomp pokeball.c:1064 + main_menu.c InitPokeBall:
      //   selectedPalettes = (u16)sprite->sFadePalsLo | ((u16)sprite->sFadePalsHi << 16);
      // sFadePalsLo/Hi are initialised from the `fadePalettes` param of
      // CreatePokeballSpriteToReleaseMon. main_menu.c:204 passes `PALETTES_BG`
      // (= 0xFFFF, the 16 BG palettes). The fade target1 = BG palettes (= the
      // platform/ground flashes white), NOT the Lotad OBJ palette.
      //
      // So BlendPalette(OBJ pal, 16, 16, ball-pink) tints Lotad pink
      // AND stays intact during the BG white fade. Without it, UpdatePaletteFade
      // overwrites the OBJ palette each frame -> the pink disappears immediately
      // (= user feedback "pink applied, switches too fast").
      const monOam = runtime.gba.oam[m.oamIndex];
      const monPalNum = monOam ? monOam.paletteBank : 0;
      LaunchBallFadeMonTask(runtime, true, monPalNum, fadePalettes, BALL_POKE);
      // 1:1 decomp pokeball.c:1076-1079: reveal mon + emerge affine + AnimateSprite.
      m.invisible = false;
      SetUpForReleaseAffineAnim(runtime, monSpriteId, 'player');
      runtime.StartSpriteAffineAnim(monSpriteId, 1);  // BATTLER_AFFINE_EMERGE = 1
      // 1:1 decomp pokeball.c:1078 `AnimateSprite(&gSprites[spriteId])`:
      // applies affine anim frame 0 IMMEDIATELY to init the matrix.
      // Without it, matrix slot N stays zero for 1 frame -> sprite renders
      // 0×0 -> user feedback "Lotad sprite invisible for a few frames".
      BeginAffineAnim(m, runtime);
      // 1:1 decomp pokeball.c:1079 monSprite.data[1] = 0x1000 (= front anim
      // delay tracker, used by DoMonFrontSpriteAnimation).
      m.data[1] = 0x1000;
    }
    // Switch to fly-out arc callback. data[6] = sTrigIdx initial 0.
    ball.data[6] = 0;
    ball.callback = SpriteCB_ReleasedMonFlyOut_Birch;
  };
  return ballSpriteId;
}

/** 1:1 decomp pokeball.c:1088 SpriteCB_ReleasedMonFlyOut.
 *  Each frame, interpolate the mon position from ball pos -> finalMonPos via
 *  sTrigIdx (0->128, +4 per frame = 33 frames total). A sine curve adds a parabolic
 *  arc UP (mon goes up then settles). Switches the callback to SpriteCallbackDummy
 *  when the arc is done + emerge anim finished + ball anim ended.
 *
 *  The closure captures monSpriteId via ball.data[]. Birch context: finalMonX/Y
 *  stored in ball.data[7]/[8]. Ball sprite ID assumed to have a hidden field
 *  pointing to the mon (we use the task.data[N] convention, but for a sprite cb
 *  we have to capture monSpriteId from the outer closure). */
function SpriteCB_ReleasedMonFlyOut_Birch(sprite: DecompSprite, runtime: DecompRuntime): void {
  const ball = sprite;
  // monSpriteId is captured via the closure that created this callback —
  // see CreatePokeballSpriteToReleaseMon. We retrieve it via the ball.data fields
  // for explicit decomp-style indexing.
  const monSpriteId = (ball as DecompSprite & { _monSpriteId?: number })._monSpriteId ?? -1;
  if (monSpriteId < 0) return;
  const m = runtime.gSprites[monSpriteId];
  if (!m) return;
  const finalMonX = ball.data[7];
  const finalMonY = ball.data[8];

  let emergeAnimFinished = false;
  let atFinalPosition = false;

  // 1:1 decomp pokeball.c:1095: ball.animEnded -> ball invisible.
  // We approximate animEnded by sTrigIdx >= 32 (= ~half the fly-out duration,
  // matches the ball "open" sprite anim length in the original).
  if (ball.data[6] >= 32) ball.invisible = true;

  // 1:1 decomp pokeball.c:1098: when the emerge affine is done, switch to NORMAL.
  // Bug session 89 fix: previously StartSpriteAffineAnim(0) was called every frame
  // after the emerge ended. Each call reset affineAnimBeginning=true -> tick reapplies
  // the matrix -> visible flicker. Guarded via ball.data[10] = 1 so it is called ONE TIME.
  if (m.affineAnimEnded) {
    if (!ball.data[10]) {
      runtime.StartSpriteAffineAnim(monSpriteId, 0);  // BATTLER_AFFINE_NORMAL
      ball.data[10] = 1;
    }
    emergeAnimFinished = true;
  }

  // 1:1 decomp pokeball.c:1104-1107: interpolate mon position.
  m.x = ((finalMonX - ball.x) * ball.data[6]) / 128 + ball.x;
  m.y = ((finalMonY - ball.y) * ball.data[6]) / 128 + ball.y;

  if (ball.data[6] < 128) {
    // 1:1 decomp pokeball.c:1111: sine = -(gSineTable[trigIdx] / 8).
    const G = (globalThis as Record<string, unknown>).G_SINE_TABLE as number[] | undefined;
    const tableVal = G && G.length === 256 ? G[ball.data[6] & 0xFF] : Math.round(Math.sin((ball.data[6] & 0xFF) * 2 * Math.PI / 256) * 256);
    const sine = -((tableVal | 0) >> 3);
    ball.data[6] += 4;
    m.x2 = sine;
    m.y2 = sine;
  } else {
    // 1:1 decomp pokeball.c:1119-1123: snap to final, clear the arc.
    m.x = finalMonX;
    m.y = finalMonY;
    m.x2 = 0;
    m.y2 = 0;
    atFinalPosition = true;
  }

  // 1:1 decomp pokeball.c:1125-1132: when fully done, DoMonFrontSpriteAnimation
  // which:
  //   - PlayCry_Normal(species, pan) if !noCry (= always in non-battle, src/pokemon.c:6805)
  //   - StartSpriteAnim(sprite, 1) if HasTwoFramesAnimation(species)
  //   - LaunchAnimationTaskForFrontSprite (= idle breath anim, sMonFrontAnimIdsTable)
  //   - sprite.callback = SpriteCallbackDummy_2 (= ticks the launched anim task)
  //
  // Audit V2 fix: use the foundational `DoMonFrontSpriteAnimation` from
  // pokemon-animation.ts, which implements the full pattern (cry + 2-frame
  // anim + idle anim task). Previously only PlayCryInternal was called — no
  // breathing anim -> "Lotad stays frozen once placed".
  const speciesForCry = (ball as DecompSprite & { _species?: number })._species ?? 0;
  if (ball.invisible && emergeAnimFinished && atFinalPosition && !ball.data[9]) {
    // Restore Birch z-order priority (saved by closure in caller).
    const restoreFn = (ball as DecompSprite & { _restoreBirchPriority?: () => void })._restoreBirchPriority;
    if (restoreFn) restoreFn();
    // 1:1 decomp pokemon.c:6779 DoMonFrontSpriteAnimation. Delegates to the
    // foundation `pokemon-animation.ts`, which handles cry + 2-frame switch +
    // idle anim launch. panModeAnimFlag=0 (= pan -25, default Birch).
    if (speciesForCry > 0) {
      // 1:1 decomp pokemon.c DoMonFrontSpriteAnimation -> PlayCry_Normal(species, pan):
      // the BGM DUCKING (m4aMPlayVolumeControl 85/256 + restore) is part of the call.
      // 🩸 paid for (« Lotad cry not loud enough »): the old direct
      // PlayCryInternal skipped the duck -> cry (single-voice level, peak 45 = 1:1 proven against the oracle)
      // drowned under the BGM at 256. The engine's measured audit: audit-reports + topic chantier-son.
      DoMonFrontSpriteAnimation(runtime, m, speciesForCry, false, 0,
        (sp, pan) => PlayCry_Normal(sp, pan));
    }
    // ball callback = SpriteCallbackDummy (= no-op idle, ball is already invisible).
    ball.callback = SpriteCallbackDummy;
    ball.data[9] = 1;  // guard against double-fire
  }
}
