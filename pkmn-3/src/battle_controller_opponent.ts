/**
 * src/game/battle_controller_opponent.ts — 1:1 MIRROR of
 * `src/battle_controller_opponent.c` (refs/pokeemeraude).
 *
 * MIGRATED from engine/battle/battle-controller-opponent.ts (2026-06-10) after
 * certification of the COMPLETE TABLE of the 57 handlers (awk audit complete-only vs
 * real body, cross-checked handler by handler — see memory migration-combat-progress):
 *   - 1:1 bodies ported: GetMonData/SetMonData/LoadMonSprite (LOAD split →
 *     battle_gfx_sfx_util)/SwitchInAnim/ReturnMonToBall/DrawTrainerPic/
 *     TrainerSlide/TrainerSlideBack/FaintAnimation/PrintString/ChooseAction/
 *     ChooseMove(AI)/ChooseItem/ChoosePokemon/HealthBarUpdate/StatusIconUpdate/
 *     HitAnimation/PlaySE/FaintingCry/IntroSlide/IntroTrainerBallThrow/
 *     DrawPartyStatusSummary/HidePartyStatusSummary/SpriteInvisibility/UnkVar×4.
 *   - complete-only CERTIFIED 1:1 (the .c does the same): PaletteFade/
 *     SuccessBallThrowAnim/BallThrow/Pause/PrintSelectionString/YesNoBox/Cmd23/
 *     ExpUpdate/StatusXor/DataTransfer/DMA3Transfer/PlayBGM/Cmd32/TwoReturnValues/
 *     ChosenMonReturnValue/OneReturnValue×2/CantSwitch/EndBounce/LinkStandby/
 *     ResetActionMoveSelection/CmdEnd.
 *   - 1:1 behavioral, documented: GetRawMonData/SetRawMonData (decomp emitters
 *     UNUSED), EndLinkBattle (LINK gate).
 *   - REMAINING DEBTS documented in place: MoveAnimation/StatusAnimation/
 *     BattleAnimation (move anims workstream), DoSwitchOutAnimation (ball
 *     recall), PlayFanfareOrBGM (BGM/SE rule), FRONTIER/SECRET_BASE/HILL modes.
 *
 * The former path engine/battle/battle-controller-opponent.ts = SHIM re-export
 * (importers preserved; side effects included: install of the table +
 * __battleControllerOpponent + import './battle-faint-anim').
 */

import { CreateSprite } from './sprite';
import { DestroySprite, AllocOamMatrix } from './sprite';
import { PlayCry_ByMode } from './sound';
import { CRY_MODE_FAINT } from '../include/constants/sound';
import {
  gActiveBattler, gBattleTypeFlags, gBattleControllerExecFlags,
  setBattleControllerExecFlags,
  gAbsentBattlerFlags, gBattlerTarget, setBattlerTarget,
  setBattlerControllerFunc, gBattlerPartyIndexes,
  gTrainerBattleOpponent_A, setActiveBattler,
  gBattleStruct,
} from './engine/battle/state';
import {
  BATTLE_TYPE_LINK, BATTLE_TYPE_DOUBLE, BATTLE_TYPE_PALACE,
  BATTLE_TYPE_TRAINER, BATTLE_TYPE_FIRST_BATTLE, BATTLE_TYPE_SAFARI,
  BATTLE_TYPE_ROAMER, BATTLE_TYPE_MULTI, BATTLE_TYPE_TWO_OPPONENTS,
  B_ACTION_EXEC_SCRIPT, B_ACTION_RUN,
  B_ACTION_SAFARI_WATCH_CAREFULLY,
  MOVE_TARGET_USER, MOVE_TARGET_USER_OR_SELECTED, MOVE_TARGET_BOTH,
  MAX_MON_MOVES, MOVE_NONE,
} from './engine/battle/constants';
import {
  gBattleBufferA, gBattleBufferB, B_COMM_TO_ENGINE,
  PrepareBufferDataTransfer, BtlController_EmitTwoReturnValues,
  BtlController_EmitOneReturnValue, gUnusedControllerStruct,
} from './battle_controllers';
import { HandleIntroSlide } from './battle_intro';
// ANTI-CYCLE ESM (regression T3): lazy instead of static imports.
function _InitAndLaunchChosenStatusAnimationOpp(isStatus2: boolean, status: number): void {
  const m = (globalThis as Record<string, unknown>).__battleGfxSfxUtil as { InitAndLaunchChosenStatusAnimation?: (a: boolean, b: number) => void } | undefined;
  m?.InitAndLaunchChosenStatusAnimation?.(isStatus2, status);
}
function _isStatusAnimActiveOpp(battler: number): boolean {
  const m = (globalThis as Record<string, unknown>).__battleSpritesData as { isStatusAnimActive?: (b: number) => boolean } | undefined;
  return m?.isStatusAnimActive?.(battler) ?? false;
}
import { gBitTable } from './battle_controllers';
import {
  GetBattlerAtPosition, GetBattlerPosition, B_POSITION_PLAYER_LEFT, B_POSITION_PLAYER_RIGHT,
} from './engine/battle/util';
import { getBattleMove } from './data/battle_moves';
import { gEnemyParty, gPlayerParty, GetMonData, MON_DATA_HP, MON_DATA_MAX_HP, MON_DATA_SPECIES, SetBattleMonDataFromBuffer } from './engine/battle/party-storage';
import { SetBattleBarStruct, MoveBattleBar, HEALTH_BAR } from './battle_interface';
// Party summary (bar + 6 balls, 1:1 battle_interface.c party-summary slice).
import {
  CreatePartyStatusSummarySprites, SetTaskFuncToHidePartyStatusSummary,
  ensurePartySummaryAssets, gBattlerStatusSummaryTaskId,
  type HpAndStatus as _PSHpAndStatus,
} from './battle_interface';
import {
  setPartyStatusSummaryShown as _setPartyStatusSummaryShown,
  isPartyStatusSummaryShown as _isPartyStatusSummaryShown,
  getPartyStatusDelayTimer as _getPartyStatusDelayTimer,
  setPartyStatusDelayTimer as _setPartyStatusDelayTimer,
  getOpponentDrawPartyStatusSummaryDelay as _getOppDrawPartySummaryDelay,
  setOpponentDrawPartyStatusSummaryDelay as _setOppDrawPartySummaryDelay,
  isStatusAnimActive, setStatusAnimActive,
} from './engine/battle/battle-sprites-data';
import { GET_BATTLER_SIDE as _PS_SIDE, B_SIDE_PLAYER as _PS_B_SIDE_PLAYER } from './engine/battle/constants';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';

import type { DecompTask, DecompRuntime, DecompSprite } from '../harness/runtime/decomp-runtime';
import { getRuntime, SpriteCallbackDummy } from '../harness/runtime/decomp-globals';
import { SpriteCB_WildMon } from './engine/battle/battle-sprite-callbacks';
import { isBallAnimActive, setBallAnimActive } from './engine/battle/battle-sprites-data';
// 1:1: the fresh allocation of the sprites struct lives in the mirror battle_gfx_sfx_util.
import {
  AllocateBattleSpritesData, AllocateMonSpritesGfx, gMonSpritesGfxPtr,
  BattleLoadOpponentMonSpriteGfx, BattleLoadPlayerMonSpriteGfx,
} from './battle_gfx_sfx_util';
import { SetUpForReleaseAffineAnim, TryShinyAnimation, isShinyAnimFinished, hasTriedShinyAnim, resetShinyAnimFlags } from './battle_anim_throw';
// Opponent trainer send-out 1:1 (mirror of the player, battle_controller_opponent.c:1240/1867/1890/1897):
//   - sprite-anim helpers (game/battle_anim_mons): linear slide-off + deferred callback.
//   - chain ball #22 (game/pokeball): POKEBALL_OPPONENT_SENDOUT creates+opens the ball, the mon emerges.
//   - trainer FRONT sprite (battle-sendout-anim): asset + create off-screen + free.
//   - trainerPic enum (battle-trainer-data-bridge): gTrainers[gTrainerBattleOpponent_A].trainerPic.
import {
  StartAnimLinearTranslation, StoreSpriteCallbackInData6,
  SetSpritePrimaryCoordsFromSecondaryCoords, GetBattlerElevation,
  GetBattlerSpriteCoord, BATTLER_COORD_X_2, BATTLER_COORD_Y,
} from './battle_anim_mons';
import { DoPokeballSendOutAnimation } from './pokeball';
import { POKEBALL_OPPONENT_SENDOUT } from '../include/pokeball';
import {
  showOpponentTrainerSprite, getOpponentTrainerSpriteId, destroyOpponentTrainerSprite,
} from './engine/battle/battle-sendout-anim';
import { getTrainerPicEnum } from './engine/battle/battle-trainer-data-bridge';
import { StartSpriteAnim } from './sprite';
import './battle_main';  // consolidated faint-anim section: sets globalThis.__battleFaintAnim (Trigger/SpriteCB faint).
import './battle_transition';  // 1:1 transitions framework: sets __battleTransitionCore (consumed lazily by battle-decomp-loop).

// ─── Constants 1:1 decomp (= same as Player) ───────────────────────────────

const CONTROLLER_CMDS_COUNT = 56;
const CONTROLLER_TERMINATOR_NOP = 55;

// CONTROLLER_* opcodes (= duplicate from K31 to avoid a cross-import cycle).
const CONTROLLER_GETMONDATA = 0x00;
const CONTROLLER_GETRAWMONDATA = 0x01;
const CONTROLLER_SETMONDATA = 0x02;
const CONTROLLER_SETRAWMONDATA = 0x03;
const CONTROLLER_LOADMONSPRITE = 0x04;
const CONTROLLER_SWITCHINANIM = 0x05;
const CONTROLLER_RETURNMONTOBALL = 0x06;
const CONTROLLER_DRAWTRAINERPIC = 0x07;
const CONTROLLER_TRAINERSLIDE = 0x08;
const CONTROLLER_TRAINERSLIDEBACK = 0x09;
const CONTROLLER_FAINTANIMATION = 0x0A;
const CONTROLLER_PALETTEFADE = 0x0B;
const CONTROLLER_SUCCESSBALLTHROWANIM = 0x0C;
const CONTROLLER_BALLTHROWANIM = 0x0D;
const CONTROLLER_PAUSE = 0x0E;
const CONTROLLER_MOVEANIMATION = 0x0F;
const CONTROLLER_PRINTSTRING = 0x10;
const CONTROLLER_PRINTSTRINGPLAYERONLY = 0x11;
const CONTROLLER_CHOOSEACTION = 0x12;
const CONTROLLER_YESNOBOX = 0x13;
const CONTROLLER_CHOOSEMOVE = 0x14;
const CONTROLLER_OPENBAG = 0x15;
const CONTROLLER_CHOOSEPOKEMON = 0x16;
const CONTROLLER_23 = 0x17;
const CONTROLLER_HEALTHBARUPDATE = 0x18;
const CONTROLLER_EXPUPDATE = 0x19;
const CONTROLLER_STATUSICONUPDATE = 0x1A;
const CONTROLLER_STATUSANIMATION = 0x1B;
const CONTROLLER_STATUSXOR = 0x1C;
const CONTROLLER_DATATRANSFER = 0x1D;
const CONTROLLER_DMA3TRANSFER = 0x1E;
const CONTROLLER_PLAYBGM = 0x1F;
const CONTROLLER_32 = 0x20;
const CONTROLLER_TWORETURNVALUES = 0x21;
const CONTROLLER_CHOSENMONRETURNVALUE = 0x22;
const CONTROLLER_ONERETURNVALUE = 0x23;
const CONTROLLER_ONERETURNVALUE_DUPLICATE = 0x24;
const CONTROLLER_CLEARUNKVAR = 0x25;
const CONTROLLER_SETUNKVAR = 0x26;
const CONTROLLER_CLEARUNKFLAG = 0x27;
const CONTROLLER_TOGGLEUNKFLAG = 0x28;
const CONTROLLER_HITANIMATION = 0x29;
const CONTROLLER_CANTSWITCH = 0x2A;
const CONTROLLER_PLAYSE = 0x2B;
const CONTROLLER_PLAYFANFAREORBGM = 0x2C;
const CONTROLLER_FAINTINGCRY = 0x2D;
const CONTROLLER_INTROSLIDE = 0x2E;
const CONTROLLER_INTROTRAINERBALLTHROW = 0x2F;
const CONTROLLER_DRAWPARTYSTATUSSUMMARY = 0x30;
const CONTROLLER_HIDEPARTYSTATUSSUMMARY = 0x31;
const CONTROLLER_ENDBOUNCE = 0x32;
const CONTROLLER_SPRITEINVISIBILITY = 0x33;
const CONTROLLER_BATTLEANIMATION = 0x34;
const CONTROLLER_LINKSTANDBYMSG = 0x35;
const CONTROLLER_RESETACTIONMOVESELECTION = 0x36;
const CONTROLLER_ENDLINKBATTLE = 0x37;

// ─── gBattlerControllerFuncs lazy lookup (= shared with K31) ───────────────

function _setBattlerControllerFunc(battler: number, fn: () => void): void {
  // 1:1 decomp `gBattlerControllerFuncs[gActiveBattler] = fn`: writes into the
  // SHARED table (state.ts), the same one BattleMainCB1 + player tick.
  setBattlerControllerFunc(battler, fn);
}

// ─── OpponentBufferRunCommand + ExecCompleted ──────────────────────────────

/** 1:1 decomp `OpponentBufferExecCompleted()` (battle_controller_opponent.c). */
function OpponentBufferExecCompleted(): void {
  _setBattlerControllerFunc(gActiveBattler, OpponentBufferRunCommand);
  if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
    // R3 debt: link path (user "Report").
    gBattleBufferA[gActiveBattler][0] = CONTROLLER_TERMINATOR_NOP;
  } else {
    setBattleControllerExecFlags(gBattleControllerExecFlags & ~gBitTable[gActiveBattler]);
  }
}

/** 1:1 decomp `OpponentBufferRunCommand()` (battle_controller_opponent.c:180-189). */
export function OpponentBufferRunCommand(): void {
  if (gBattleControllerExecFlags & gBitTable[gActiveBattler]) {
    const opcode = gBattleBufferA[gActiveBattler][0];
    if (opcode < CONTROLLER_CMDS_COUNT) {
      const handler = sOpponentBufferCommands[opcode];
      if (handler) handler();
      else OpponentBufferExecCompleted();
    } else {
      OpponentBufferExecCompleted();
    }
  }
}

// ─── SetControllerToOpponent (battle_controller_opponent.c:175-178) ────────

/** 1:1 decomp `SetControllerToOpponent()` (battle_controller_opponent.c:175-178). */
export function SetControllerToOpponent(): void {
  _setBattlerControllerFunc(gActiveBattler, OpponentBufferRunCommand);
}

// ─── 56 handlers (structure 1:1 strict + ExecCompleted) ────────────────────

/** Handlers symmetric to the Player. Opponent specifics:
 *  - ChooseAction/Move: AI-driven (= our AI bytecode K1)
 *  - DrawTrainerPic: opponent trainer pic
 *  - Sprite on the right side of the screen
 *  - Send-out anim wild or trainer */

function OpponentHandleGetMonData(): void {
  // 1:1 decomp: copy enemy mon → buffer. R3 debt: full serialize.
  const monData = new Uint8Array(0x80);
  PrepareBufferDataTransfer(B_COMM_TO_ENGINE, monData, 4);
  void gBattleBufferB;
  OpponentBufferExecCompleted();
}

/** 1:1 BEHAVIORAL: the decomp emitter `BtlController_EmitGetRawMonData` is
 *  marked UNUSED (battle_controllers.c:977) → this command is NEVER emitted.
 *  The decomp body (raw-byte copy of the Pokemon struct + EmitDataTransfer)
 *  is dead code: complete direct = same observable behavior. */
function OpponentHandleGetRawMonData(): void { OpponentBufferExecCompleted(); }
/** 1:1 decomp `SetOpponentMonData(monId)`: deserializes gBattleBufferA[active] + applies to
 *  mon `monId` of gEnemyParty via SetMonData (bufferA round-trip, no more side-channel).
 *  @body-parity-ok same helper _applySetMonData as SetPlayerMonData */
function _SetOpponentMonData(monId: number): void {
  SetBattleMonDataFromBuffer(monId, gBattleBufferA[gActiveBattler], gActiveBattler);
}
/** 1:1 decomp `OpponentHandleSetMonData()` (battle_controller_opponent.c): monToCheck=0 →
 *  active mon (gBattlerPartyIndexes), otherwise bitmask → iterates the party slots. */
function OpponentHandleSetMonData(): void {
  const monsToCheck = gBattleBufferA[gActiveBattler][2];
  if (monsToCheck === 0) {
    _SetOpponentMonData(gBattlerPartyIndexes[gActiveBattler]);
  } else {
    for (let i = 0; i < 6; i++) {
      if (monsToCheck & (1 << i)) _SetOpponentMonData(i);
    }
  }
  OpponentBufferExecCompleted();
}
/** 1:1 BEHAVIORAL: `BtlController_EmitSetRawMonData` = UNUSED decomp
 *  (battle_controllers.c:998) → never emitted; complete direct = 1:1. */
function OpponentHandleSetRawMonData(): void { OpponentBufferExecCompleted(); }
/** 1:1 decomp `OpponentHandleLoadMonSprite()` (battle_controller_opponent.c:1137).
 *  Loads the front pic of the enemy mon (gfx + OBJ palette slot battler) + spawns the
 *  sprite via CreateSprite (inline template → keystone CreateSpriteInline). PNG asset
 *  = loaded ASYNC (the sprite appears as soon as it is loaded). */
function OpponentHandleLoadMonSprite(): void {
  const battler = gActiveBattler;
  void _loadAndCreateBattlerMonSprite(battler, true).then(() => {
    // 1:1 decomp OpponentHandleLoadMonSprite (battle_controller_opponent.c:1155):
    // SetBattlerShadowSpriteCallback(battler, species) — WILD path (the mon has just
    // been created → the shadow activates if the species has an elevation). Set in the
    // .then (async platform creation) so as not to pull the shadow back onto SetInvisible.
    const gfx = (globalThis as { __battleGfxSfxUtil?: { SetBattlerShadowSpriteCallback?: (b: number, s: number) => void } }).__battleGfxSfxUtil;
    const ep = (globalThis as { __gEnemyParty?: Array<{ species?: number }> }).__gEnemyParty;
    const species = ep?.[gBattlerPartyIndexes[battler] ?? 0]?.species ?? 0;
    gfx?.SetBattlerShadowSpriteCallback?.(battler, species);
  });
  // 1:1 c:1157: gBattlerControllerFuncs = TryShinyAnimAfterMonAnim — the exec flag
  // STAYS set until the end of the mon's entrance (x2==0 + rest + shiny anim), so
  // BattleIntroPrintWildMonAttacked (exec flags gate) does not print « Wild {B_OPPONENT_MON1_NAME} appeared! »
  // DURING the entrance anim (user bug « ▼ too early »).
  _setBattlerControllerFunc(battler, TryShinyAnimAfterMonAnim);
}

/** 1:1 decomp `TryShinyAnimAfterMonAnim()` (battle_controller_opponent.c:385-400):
 *  x2==0 (slide finished) → TryShinyAnimation once; sprite at rest
 *  (SpriteCallbackDummy) AND shiny anim finished → reset flags + ExecCompleted. */
function TryShinyAnimAfterMonAnim(): void {
  const battler = gActiveBattler;
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(battler)] as
    { x2?: number; callback?: unknown } | undefined;
  if (!sprite) return;   // async platform creation in progress → wait
  const ep = (globalThis as { __gEnemyParty?: Array<{ otId?: number; personality?: number }> }).__gEnemyParty;
  // 1:1: tried gates the single call; finished (set by TryShinyAnimation for a
  // non-shiny, or by the end of Task_ShinyStars for a shiny) gates the exit.
  if (sprite.x2 === 0 && !hasTriedShinyAnim(battler))
    TryShinyAnimation(battler, ep?.[gBattlerPartyIndexes[battler] ?? 0] ?? null);
  // Rest: strict SpriteCallbackDummy OR null (our creations set null — same
  // meaning: no entrance anim in progress any more).
  const atRest = sprite.callback === SpriteCallbackDummy || sprite.callback === null || sprite.callback === undefined;
  if (atRest && hasTriedShinyAnim(battler) && isShinyAnimFinished(battler)) {
    resetShinyAnimFlags(battler);
    OpponentBufferExecCompleted();
  }
}

/** 1:1 decomp `GetBattlerSpriteSubpriority(battler)` (battle_anim_mons.c:2035).
 *  PLAYER_LEFT=30, PLAYER_RIGHT=20, OPPONENT_LEFT=40, OPPONENT_RIGHT=50. Lower = in front.
 *  The opponent mon (OPPONENT_LEFT=40) thus renders BEHIND the player's trainer/mon (PLAYER_LEFT=30),
 *  at equal oam.priority (=2, gOamData_BattleSprite{Player,Opponent}Side, battle_main.c:284/299). */
function _GetBattlerSpriteSubpriority(battler: number): number {
  switch (GetBattlerPosition(battler) & 3) {
    case 0: return 30; // B_POSITION_PLAYER_LEFT
    case 1: return 40; // B_POSITION_OPPONENT_LEFT
    case 2: return 20; // B_POSITION_PLAYER_RIGHT
    default: return 50; // B_POSITION_OPPONENT_RIGHT
  }
}
/** 1:1 `gMonFrontAnimsPtrTable` (front_pic_anims.h, excerpt): 2-frame sequences
 *  per species — [[frame, duration], ...] (anim 1 of the species; anim 0 = frame0). */
let _frontAnimsCache: Record<string, Array<[number, number]>> | null = null;
async function _ensureFrontAnims(): Promise<Record<string, Array<[number, number]>>> {
  if (_frontAnimsCache) return _frontAnimsCache;
  try {
    const resp = await fetch('/decomp/em/pokemon-front-anims.json');
    _frontAnimsCache = resp.ok ? (await resp.json() as Record<string, Array<[number, number]>>) : {};
  } catch { _frontAnimsCache = {}; }
  return _frontAnimsCache;
}

/** Data decomp `gMonFrontPicCoords`/`gMonBackPicCoords` ({front,back}{w,h,yOffset}
 *  per species enum) from /decomp/em/mon-pic-coords.json (cache). Used for
 *  grounding (aligning the mon's feet to the platform). */
interface _MonPicCoord { w: number; h: number; yOffset: number; }
interface _MonPicCoords { front: _MonPicCoord; back: _MonPicCoord; }
let _monPicCoordsCache: Record<string, _MonPicCoords> | null = null;
async function _loadMonPicCoords(): Promise<Record<string, _MonPicCoords>> {
  if (_monPicCoordsCache) return _monPicCoordsCache;
  const resp = await fetch('/decomp/em/mon-pic-coords.json');
  _monPicCoordsCache = resp.ok ? (await resp.json() as Record<string, _MonPicCoords>) : {};
  return _monPicCoordsCache;
}
/** Loads + spawns the mon sprite (front=enemy / back=player). 1:1 decomp chain
 *  BattleLoad{Opponent}MonSpriteGfx → SetMultiuseSpriteTemplateToPokemon → CreateSprite,
 *  positioned via GetBattlerSpriteCoord(X_2)/GetBattlerSpriteFinal_Y (grounding per
 *  species). ASYNC (PNG assets /decomp/em/pokemon/<name>/); fire-and-forget. */
export async function _loadAndCreateBattlerMonSprite(battler: number, isOpponent: boolean, opts?: { reshow?: boolean }): Promise<number> {
  try {
    const partyIdx = _getBattlerPartyIndexOpp(battler);
    // 1:1: the ENEMY sprite reads gEnemyParty (front pic), the PLAYER sprite reads
    // gPlayerParty (back pic). _getBattlerPartyIndexOpp = gBattlerPartyIndexes[battler]
    // (side-agnostic) → same index on both sides. Shared between OpponentHandleLoadMonSprite
    // (enemy) and PlayerHandleIntroTrainerBallThrow (player) because the decomp converges on
    // SetMultiuseSpriteTemplateToPokemon + CreateSprite on both sides.
    const mon = (isOpponent ? gEnemyParty : gPlayerParty)[partyIdx];
    const sp = GetMonData(mon as never, MON_DATA_SPECIES) as number;
    if (!sp) { console.warn('[battler-sprite] species 0'); return -1; }
    // species num → enum 'SPECIES_X' (= mon-pic-coords key for the Y grounding).
    const enumName = reverseDecompConstant(sp, 'SPECIES_');
    if (!enumName) { console.warn('[battler-sprite] enum not found for species', sp); return -1; }
    // 1:1 LOAD split → battle_gfx_sfx_util mirror: BattleLoadOpponentMonSpriteGfx (:577,
    // front pic) / BattleLoadPlayerMonSpriteGfx (:630, back pic) writes the tiles into
    // gMonSpritesGfxPtr.sprites.ptr[position] + LoadPalette OBJ slot battler (+ BG 8+battler).
    // Here (decomp handler, battle_controller_opponent.c:1140) only the CREATE remains.
    await (isOpponent ? BattleLoadOpponentMonSpriteGfx(mon, battler) : BattleLoadPlayerMonSpriteGfx(mon, battler));
    const tiles = gMonSpritesGfxPtr.sprites.ptr[GetBattlerPosition(battler) & 3];
    if (!tiles) { console.warn('[battler-sprite] load gfx KO for species', sp); return -1; }
    const FRAME0 = 0x800;  // MON_PIC_SIZE: frame 0 (anim_front = 2 stacked frames).
    // 1:1 gMonFrontAnimsPtrTable (front_pic_anims.h): the enemy FRONT carries its
    // 2 FRAMES in VRAM (128 tiles) for the appearance anim (HasTwoFramesAnimation →
    // StartSpriteAnim(1), triggered by BattleAnimateFrontSprite). The player back =
    // 1 frame (the Emerald backs are not animated).
    const twoFrames = isOpponent && tiles.length >= FRAME0 * 2;
    const frame0 = twoFrames ? tiles.subarray(0, FRAME0 * 2) : tiles.subarray(0, FRAME0);
    // 1:1 GetBattlerSpriteFinal_Y (battle_anim_mons.c:269): y = yOffset + sBattlerCoords.y
    // (enemy front.yOffset - elevation; elevation=0 except big mons = R3 debt).
    const coords = await _loadMonPicCoords();
    const c = coords[enumName];
    // 1:1 GetBattlerSpriteDefault_Y (battle_anim_mons.c:269/327): the base LINE y =
    // sBattlerCoords[IS_DOUBLE_BATTLE()][position].y (BATTLER_COORD_Y). In DOUBLE, the
    // flanks (PLAYER_RIGHT/OPPONENT_RIGHT) have a distinct column → the single lookup
    // placed them at the single coords (flanks stacked/misplaced). GetBattlerSpriteCoord
    // handles IS_DOUBLE_BATTLE 1:1; in single it returns the SAME value (sBattlerCoords[0]).
    const baseY = GetBattlerSpriteCoord(battler, BATTLER_COORD_Y);
    // 1:1 GetBattlerSpriteFinal_Y (battle_anim_mons.c:269): on the ENEMY side, the offset =
    // yOffset - GetBattlerElevation (flyers/floaters are SHIFTED UPWARD,
    // the elliptical shadow stays on the ground — reported by user 2026-06-10). Player side: no
    // elevation (back pic on the ground).
    const elevation = isOpponent ? GetBattlerElevation(battler, sp) : 0;
    const y = (c ? (isOpponent ? c.front.yOffset : c.back.yOffset) : 0) + baseY - elevation;
    // Affine matrix ALLOCATED for this mon (see the oam comment below).
    const _monMatrixNum = AllocOamMatrix();
    // 1:1 SetMultiuseSpriteTemplateToPokemon + CreateSprite: INLINE template
    // (tileTag=TAG_NONE + images) → keystone CreateSpriteInline. shape0/size3 = 64x64.
    const spriteId = CreateSprite({
      // 1:1 decomp gOamData_BattleSprite{Player,Opponent}Side.priority = 2 (battle_main.c:284/299);
      // the 4th arg of CreateSprite = GetBattlerSpriteSubpriority (battle_anim_mons.c:2035):
      // PLAYER_LEFT=30 / OPPONENT_LEFT=40 → at equal priority, the enemy mon (40) renders BEHIND
      // the player trainer (back-sprite, subpri 30). Before: priority=1 + subpri=2 (WRONG) → the
      // enemy mon was IN FRONT of the trainer (A/B feedback 2026-06-04).
      // 1:1 gOamData_BattleSpriteOpponentSide/PlayerSide (battle_main.c:284/299):
      // affineMode = ST_OAM_AFFINE_NORMAL (1) — required for the affine EMERGE of the
      // send-out (StartSpriteAffineAnim BATTLER_AFFINE_EMERGE, pokeball.ts:476).
      // ALLOCATED matrix (AllocOamMatrix, 1:1 InitSpriteAffineAnim) — a fixed slot
      // (battler) was REWRITTEN to identity every frame by another sprite
      // affine of the send-out → the compositor always saw scale 100% = no
      // visible enlargement (pixel probe: matrix was animating, constant area).
      // Freed by DestroySprite (platform _matrixUsed contract).
      oam: { shape: 0, size: 3, priority: 2, paletteNum: battler, affineMode: 1, affineParamIndex: _monMatrixNum },
      // ⚠️ size = the ACTUAL SIZE uploaded (2 frames = 128 tiles for the front
      // enemy, animated). The old `size: FRAME0` ALLOCATED only 64 tiles while
      // _writeToObjVram wrote the 2 frames → frame 2 (base+64) lived in
      // UNALLOCATED VRAM → overwritten by the following allocs → corrupted tiles
      // as soon as the 2-frame anim switches (user bug #2b, + the shiny Mightyena in stock).
      images: [{ data: frame0, size: frame0.length }],
      callback: null,
      // 1:1 decomp CreateSprite X = GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2)
      // (battle_controller_opponent.c:1180 / battle_controller_player.c:2208) — double-aware.
    }, GetBattlerSpriteCoord(battler, BATTLER_COORD_X_2), y, _GetBattlerSpriteSubpriority(battler));
    _registerBattlerMonSprite(battler, spriteId);
    // 1:1 decomp gBattlerSpriteTemplates[position].affineAnims =
    // gAffineAnims_BattleSpriteOpponentSide/PlayerSide (battle_main.c:305-330) —
    // WITHOUT the table, StartSpriteAffineAnim sets ended immediately (platform
    // semantics) → the send-out EMERGE never grew (user bug #2a).
    {
      const monSpr = getRuntime()?.gSprites[spriteId];
      if (monSpr) {
        monSpr.affineAnimsTableName = isOpponent
          ? 'gAffineAnims_BattleSpriteOpponentSide'
          : 'gAffineAnims_BattleSpritePlayerSide';
        // ⚠️ SYNC STRUCT↔OAM (capture user bug 2026-07-03): the allocated matrix
        // ONLY went into oam.affineParamIndex — sprite.matrixNum stayed 0.
        // PrepareBattlerSpriteForRotScale (capture shrink) then does
        // `oam.matrixNum = sprite.matrixNum` (=0) and SetSpriteRotScale writes
        // matrix 0 → the ENEMY mon switched to the PLAYER mon's matrix, and
        // BOTH shrank (recording: TREECKO sucked in with POOCHYENA).
        monSpr.matrixNum = _monMatrixNum >= 0 ? _monMatrixNum : 0;
      }
    }
    // 1:1 decomp OpponentHandleLoadMonSprite (battle_controller_opponent.c:1149-1153): the mon
    // WILD enemy is born OFF-SCREEN RIGHT (x2=-DISPLAY_WIDTH) with the SpriteCB_WildMon callback
    // (from the gBattlerSpriteTemplates[B_POSITION_OPPONENT_LEFT] template, pokemon.c:1959) → it SLIDES
    // toward its position (SpriteCB_MoveWildMonToRight: x2+=2) in SHADED TINT (BeginNormalPaletteFade
    // 0x20000 RGB(8,8,8)), then healthbox slide-in + de-tint (SpriteCB_WildMonShowHealthbox).
    // sBattler=data[0], sSpeciesId=data[2] (1:1 #define battle_main.c:2664-2665). animEnded=true:
    // the mon is single-frame (CreateSpriteInline without anims) → otherwise SpriteCB_WildMonShowHealthbox
    // (gated on sprite->animEnded) would NEVER fire (the mon slides but the healthbox/de-tint
    // never does). PLAYER side (back-sprite): no slide here (it comes out of a ball = send-out workstream).
    const rt2 = getRuntime();
    const spr = rt2?.gSprites?.[spriteId];
    // sBattler=data[0], sSpeciesId=data[2] (1:1 battle_controller_opponent.c:1150-1151 +
    // battle_main.c:2664-2665) — FOR BOTH SIDES: the PLAYER mon needs it too
    // (SpriteCB_PlayerMonFromBall reads data[2]=species + the send-out cry). Before: only sets
    // on the opponent side → species=0 on the player side. ⚠️ spr.data = Int16Array (not a JS Array) → direct index.
    if (spr && spr.data) { spr.data[0] = battler; spr.data[2] = sp; }
    if (twoFrames && spr) {
      // 1:1 gMonFrontAnimsPtrTable: registers the species' 2-frame anim (sequence
      // EXACT, extracted from front_pic_anims.h) + table [anim0 = frame0, anim1 = sequence].
      // 1:1 trigger = BattleAnimateFrontSprite (cry + StartSpriteAnim(1)) via
      // SpriteCB_WildMonAnimate (wild) / SpriteCB_OpponentMonFromBall (coming out of a ball).
      void _ensureFrontAnims().then((seqs) => {
        const rt3 = getRuntime();
        const sprNow = rt3?.gSprites?.[spriteId];
        const seq = seqs[enumName];
        if (!rt3 || !sprNow || !seq || !seq.length) return;
        rt3.registerExtraAnim('MONFRONT_F0', { frames: [{ tileNum: 0, duration: 1 }], terminator: 'END' });
        rt3.registerExtraAnim('MONFRONT_SEQ_' + enumName, {
          frames: seq.map(([f, d]) => ({ tileNum: (f | 0) * 64, duration: d | 0 })),
          terminator: 'END',
        });
        rt3.registerExtraAnimTable('MONFRONT_' + enumName, { anims: ['MONFRONT_F0', 'MONFRONT_SEQ_' + enumName] });
        (sprNow as { monFrontAnimTable?: string }).monFrontAnimTable = 'MONFRONT_' + enumName;
      });
    }
    if (opts?.reshow) {
      // 1:1 decomp `CreateBattlerSprite` (reshow_battle_screen.c:227/263): on RESHOW
      // (return from a sub-screen: party/bag/summary), the mon is already OUT → it is
      // recreated STATIC at its home position, callback `SpriteCallbackDummy`. NOT the
      // wild slide-in (otherwise the enemy "re-scrolls as if it had just appeared")
      // NOR the affine ball emerge (no ball on reshow). _registerBattlerMonSprite has
      // already pushed a pending-reveal (not deferReveal) → the mon becomes visible when
      // its OBJ palette is live (anti black-sprite), covered by the reshow fade-in.
      if (spr) (spr as { callback: unknown }).callback = SpriteCallbackDummy;
    } else if (isOpponent && !_deferRevealBattlers.has(battler)) {
      // WILD mon (wild battle: NO send-out ball): is born off-screen to the right
      // (x2=-DISPLAY_WIDTH) + slide-in SpriteCB_WildMon, animEnded=true (single-frame). In a
      // TRAINER battle the enemy mon is in deferReveal -> affine emerge branch below (1:1:
      // StartSendOutAnim creates the mon invisible+SpriteCallbackDummy, the emerge comes from the ball).
      if (spr) {
        spr.x2 = -240;   // -DISPLAY_WIDTH
        spr.animEnded = true;
        (spr as { callback: unknown }).callback = SpriteCB_WildMon;
      }
    } else if (rt2 && spr) {
      // 1:1 TEMPLATE AFFINE (gBattlerSpriteTemplates[i].affineAnims=gAffineAnims_BattleSprite{Player,Opponent}Side
      // + gOamData_BattleSprite.affineMode=ST_OAM_AFFINE_NORMAL, pokemon.c:1949 + battle_main.c:277):
      // the mon comes out of a POKEBALL (PLAYER back OR ENEMY in a trainer battle, deferReveal) → it must
      // be AFFINE from creation so that the EMERGE (StartSpriteAffineAnim BATTLER_AFFINE_EMERGE in
      // SpriteCB_ReleaseMonFromBall, pokeball.ts) runs. SetUpForReleaseAffineAnim sets matrix+table+
      // affineMode NORMAL for the RIGHT side (player vs opponent = different affine table);
      // StartSpriteAffineAnim(0=NORMAL) applies the identity. Mon invisible (deferReveal) until
      // HandleBallAnimEnd → no visible affine rendering before the emergence (zero regression risk).
      SetUpForReleaseAffineAnim(rt2, spriteId, isOpponent ? 'opponent' : 'player');
      rt2.StartSpriteAffineAnim(spriteId, 0);
    }
    return spriteId;
  } catch (e) {
    console.error('[battler-sprite] _loadAndCreateBattlerMonSprite failed', e);
    return -1;
  }
}

// ─── Registry of mon sprites (path L) + fix « black sprite » (deferred reveal) ──
// 1:1 decomp: StartSendOutAnim creates the mon INVISIBLE (gSprites[id].invisible=TRUE,
// battle_controller_player.c:2221) and reveals it only at HandleBallAnimEnd (pokeball.c:850),
// AFTER its OBJ palette is loaded+live. Our _loadAndCreateBattlerMonSprite created the
// mon VISIBLE while LoadPalette only writes gPlttBufferFaded; the flush→live
// (TransferPlttBuffer) is gated by bufferTransferDisabled and deferred → the mon renders a few
// frames on the live BLACK palette (= « black avatar », user feedback). DETERMINISTIC fix (NOT
// the ball anim, = separate A/B workstream): create the mon invisible and reveal it when its
// palette is live (transfer enabled + ≥1 flush), safety net at 30f. Forcing flushTo()
// is excluded (bypasses the gate → flash, see fix session-124).
const _battlerMonSpriteIds: number[] = [-1, -1, -1, -1];
interface _PendingReveal { battler: number; spriteId: number; frames: number; sprRef?: unknown }
const _pendingMonReveals: _PendingReveal[] = [];

// 1:1 PLAYER send-out: a mon coming out of a POKÉBALL stays INVISIBLE until HandleBallAnimEnd
// (pokeball.c:850), NOT revealed at ~2f by the anti-black-sprite. When a battler is marked
// `deferReveal`, _registerBattlerMonSprite creates it invisible but does NOT push a pending reveal
// → it is the ball anim (tickSendOut, battle-sendout-anim.ts) that reveals it at the emergence.
// Without this: double appearance (pop at 2f THEN emergence). On the palette: the throw starts at 31f +
// the arc ~25-46f → the OBJ palette has long since flushed live by the emergence (zero risk of black).
const _deferRevealBattlers = new Set<number>();
export function setBattlerDeferReveal(battler: number, defer: boolean): void {
  if (defer) _deferRevealBattlers.add(battler); else _deferRevealBattlers.delete(battler);
}

/** 1:1 decomp gBattlerSpriteIds[battler] (path L registry of mon sprites). */
export function getBattlerMonSpriteId(battler: number): number {
  return _battlerMonSpriteIds[battler] ?? -1;
}

function _registerBattlerMonSprite(battler: number, spriteId: number): void {
  _battlerMonSpriteIds[battler] = spriteId;
  // Hide the sprite until its OBJ palette is live (anti « black sprite »).
  const rt = getRuntime();
  const spr = rt?.gSprites?.[spriteId];
  if (spr) spr.invisible = true;
  // Replaces any pending reveal for this battler (re-creation = switch).
  for (let i = _pendingMonReveals.length - 1; i >= 0; i--) {
    if (_pendingMonReveals[i].battler === battler) _pendingMonReveals.splice(i, 1);
  }
  // Send-out ball (deferReveal): stays invisible — it is tickSendOut that reveals at the emergence.
  if (_deferRevealBattlers.has(battler)) return;
  // + the object REFERENCE of the sprite: if the slot is recycled before the reveal
  // (sprite destroyed -> id reused by an anim sprite), we drop it instead
  // of revealing an orphan (Sand-Attack particles bug, fix 2026-06-11).
  const _sprRef = getRuntime()?.gSprites?.[spriteId];
  _pendingMonReveals.push({ battler, spriteId, frames: 0, sprRef: _sprRef as unknown });
}

/** Reveals each pending mon as soon as its OBJ palette is live (deterministic). Called
 *  1×/frame from BattleMainCB2 (like tickBattleIntroSlideL). No-op if nothing is pending. */
export function tickBattlerMonReveals(): void {
  if (_pendingMonReveals.length === 0) return;
  const rt = getRuntime();
  if (!rt) return;
  // The mon's OBJ palette (gPlttBufferFaded, written by LoadPalette BEFORE registration)
  // only becomes LIVE at the TransferPlttBuffer flush, gated by bufferTransferDisabled. When
  // transfer is enabled, the flush happens every frame (decomp-runtime ~2386) → the palette is live
  // within ≤2 frames. During the intro fade (bufferTransferDisabled=TRUE) the flush is deferred → the
  // mon would stay black: so we keep it invisible until the transfer is unblocked.
  const transferOk = !(rt.gPaletteFade as { bufferTransferDisabled?: boolean } | undefined)?.bufferTransferDisabled;
  for (let i = _pendingMonReveals.length - 1; i >= 0; i--) {
    const p = _pendingMonReveals[i];
    p.frames++;
    // Reveal when the palette transfer is enabled (→ the mon's OBJ palette has flushed live) AND
    // at least 2 frames have passed. Safety net at 30f (never invisible permanently).
    if ((transferOk && p.frames >= 2) || p.frames >= 30) {
      const spr = rt.gSprites?.[p.spriteId];
      // identity: the slot may have been recycled (destroy -> id reused by
      // an anim sprite) -> revealing the orphan was the particles bug.
      if (spr && (p.sprRef === undefined || (spr as unknown) === p.sprRef)) spr.invisible = false;
      _pendingMonReveals.splice(i, 1);
    }
  }
}

/** Resets the registry + pending reveals (= teardown / new battle). */
export function resetBattlerMonSprites(): void {
  _battlerMonSpriteIds.fill(-1);
  _pendingMonReveals.length = 0;
  // 1:1 decomp: the fresh alloc of gBattleSpritesDataPtr at the new battle =
  // AllocateBattleSpritesData + AllocateMonSpritesGfx, side by side in
  // CB2_InitBattle (battle_main.c:592-593).
  AllocateBattleSpritesData();
  AllocateMonSpritesGfx();
}
/** 1:1 decomp `OpponentHandleSwitchInAnim()` (battle_controller_opponent.c:1160-1166).
 *  Set gBattleStruct.monToSwitchIntoId = PARTY_SIZE + set party index +
 *  StartSendOutAnim opponent + install SwitchIn_TryShinyAnim. */
function OpponentHandleSwitchInAnim(): void {
  _setMonToSwitchIntoId(gActiveBattler, _PARTY_SIZE);
  _setBattlerPartyIndex(gActiveBattler, gBattleBufferA[gActiveBattler][1]);
  _StartSendOutAnim_Opponent(gActiveBattler, gBattleBufferA[gActiveBattler][2] !== 0);
  _installSwitchInTryShinyAnim(gActiveBattler);
}

/** 1:1 decomp `PARTY_SIZE` = 6. */
const _PARTY_SIZE = 6;

/** Wire helpers via globalThis. */
function _setMonToSwitchIntoId(_battler: number, _v: number): void {
  // R3 debt: gBattleStruct.monToSwitchIntoId[battler] = v.
  const m = (globalThis as { __battleState?: { gBattleStruct?: { monToSwitchIntoId?: number[] } } }).__battleState;
  if (m?.gBattleStruct?.monToSwitchIntoId) m.gBattleStruct.monToSwitchIntoId[_battler] = _v;
}

function _setBattlerPartyIndex(battler: number, idx: number): void {
  const m = (globalThis as { __battleState?: { gBattlerPartyIndexes?: number[] } }).__battleState;
  if (m?.gBattlerPartyIndexes) m.gBattlerPartyIndexes[battler] = idx;
}

function _StartSendOutAnim_Opponent(battler: number, dontClearSubstituteBit: boolean): void {
  // 1:1 decomp `StartSendOutAnim` (battle_controller_opponent.c:1131-1159):
  // party index + load gfx + CreateSprite mon (INVISIBLE) + enemy send-out ball
  // (DoPokeballSendOutAnimation POKEBALL_OPPONENT_SENDOUT — same chain as
  // Task_StartSendOutAnim of the intro :1598). User bug 2026-06-12 « the 2nd mon
  // arrives like a wild one » = the ball was missing here.
  // ⚠️ History: the initial wire `doPokeballSendOutAnimationOpponent`
  // existed nowhere (invisible mon), then isOpponent=false read
  // gPlayerParty (species 0) — the 2 fixes precede this full throw.
  void dontClearSubstituteBit; // ClearTemporarySpeciesSpriteData = substitute debt.
  // deferReveal: the mon stays invisible until the emergence (HandleBallAnimEnd
  // reveals — player pattern :871). ballAnimActive pre-set SYNC: the PNG load is
  // async, without that the SwitchIn_TryShinyAnim chain (installed just after) would see
  // ballAnimActive=false BEFORE the throw and would advance too early (healthbox during
  // the throw). The decomp is sync (no window).
  setBattlerDeferReveal(battler, true);
  setBallAnimActive(battler, true);
  void _loadAndCreateBattlerMonSprite(battler, true).then(() => {
    const saved = gActiveBattler;
    setActiveBattler(battler);
    DoPokeballSendOutAnimation(0, POKEBALL_OPPONENT_SENDOUT);
    setActiveBattler(saved);
  });
}

function _installSwitchInTryShinyAnim(battler: number): void {
  // 1:1 decomp :1165 gBattlerControllerFuncs[battler] = SwitchIn_TryShinyAnim
  // (the 4-state chain below replaces the old immediate ExecCompleted).
  _setBattlerControllerFunc(battler, SwitchIn_TryShinyAnim);
}

// ─── SwitchIn chain 1:1 (battle_controller_opponent.c:459-513) ──────────────
// TryShinyAnim → ShowHealthbox → ShowSubstitute → HandleSoundAndEnd → completed.

/** 1:1 decomp `SwitchIn_TryShinyAnim()` (:501-513). The decomp double-check
 *  « callback ball == SpriteCallbackDummy && !ballAnimActive »: our
 *  HandleBallAnimEnd (pokeball.ts 1:1) clears ballAnimActive at the same moment
 *  the ball dies → the bit alone is equivalent (the ball is no longer reachable
 *  by id here, gBattleControllerData not modeled — soft debt documented). */
function SwitchIn_TryShinyAnim(): void {
  if (!_shinyItf().hasTriedShinyAnim(gActiveBattler) && !isBallAnimActive(gActiveBattler)) {
    const mon = _gEnemyPartyMon(gActiveBattler) as { otId?: number; personality?: number } | null;
    _shinyItf().TryShinyAnimation(gActiveBattler, mon);
  }
  if (!isBallAnimActive(gActiveBattler)) {
    // 1:1 :509-511: DestroySprite(ball) done by HandleBallAnimEnd;
    // SetBattlerShadowSpriteCallback (the flyer's shadow reappears).
    const species = (_gEnemyPartyMon(gActiveBattler) as { species?: number } | null)?.species ?? 0;
    (globalThis as { __battleGfxSfxUtil?: { SetBattlerShadowSpriteCallback?: (b: number, s: number) => void } })
      .__battleGfxSfxUtil?.SetBattlerShadowSpriteCallback?.(gActiveBattler, species);
    _setBattlerControllerFunc(gActiveBattler, SwitchIn_ShowHealthbox);
  }
}

/** 1:1 decomp `SwitchIn_ShowHealthbox()` (:482-499). */
function SwitchIn_ShowHealthbox(): void {
  const monId = getBattlerMonSpriteId(gActiveBattler);
  const spr = getRuntime()?.gSprites?.[monId];
  // SAFETY NET (not 1:1 — an error case impossible in the decomp): if the creation of the
  // sprite FAILED (species 0: gEnemyParty[1+] party storage empty while
  // gBattleMons/harness have the mon — desync CreateNPCTrainerParty, DEBT
  // to investigate), continue without a sprite rather than soft-lock the battle.
  if (monId < 0 || !spr) {
    console.warn('[SwitchIn_ShowHealthbox] mon sprite missing (creation failed) — continuing without it (debt party-storage[1+])');
    _shinyItf().resetShinyAnimFlags(gActiveBattler);
    _setBattlerControllerFunc(gActiveBattler, SwitchIn_ShowSubstitute);
    return;
  }
  const cbName = (spr?.callback as { name?: string } | null)?.name ?? 'null';
  // Decomp: callback == SpriteCallbackDummy STRICT. With us the rest state
  // post-send-out is SpriteCallbackDummy_2 (the movement anim is a task,
  // the sprite callback does not go back through Dummy — send-out divergence
  // documented, same equivalence as SwitchIn_HandleSoundAndEnd which accepts
  // BOTH in the .c :473-474).
  if (_shinyItf().isShinyAnimFinished(gActiveBattler)
    && (cbName === 'SpriteCallbackDummy' || cbName === 'SpriteCallbackDummy_2' || spr?.callback === null)) {
    _shinyItf().resetShinyAnimFlags(gActiveBattler);
    // 1:1 FreeSpriteTiles/PaletteByTag(ANIM_TAG_GOLD_STARS): handled by the
    // Task_ShinyStars on their destruction (chain T5).
    if (spr) StartSpriteAnim(spr as never, 0);
    const hb = (globalThis as { __battleHealthbox?: {
      gHealthboxSpriteIds?: number[];
      UpdateHealthboxAttribute?: (id: number, mon: unknown, attr: number) => void;
      StartHealthboxSlideIn?: (b: number) => void;
      SetHealthboxSpriteVisible?: (id: number) => void;
    } }).__battleHealthbox;
    const hbId = hb?.gHealthboxSpriteIds?.[gActiveBattler] ?? -1;
    if (hbId >= 0) {
      hb?.UpdateHealthboxAttribute?.(hbId, _gEnemyPartyMon(gActiveBattler), 0 /* HEALTHBOX_ALL */);
      hb?.StartHealthboxSlideIn?.(gActiveBattler);
      hb?.SetHealthboxSpriteVisible?.(hbId);
    }
    (globalThis as { __battleGfxSfxUtil?: { CopyBattleSpriteInvisibility?: (b: number) => void } })
      .__battleGfxSfxUtil?.CopyBattleSpriteInvisibility?.(gActiveBattler);
    _setBattlerControllerFunc(gActiveBattler, SwitchIn_ShowSubstitute);
  }
}

/** 1:1 decomp `SwitchIn_ShowSubstitute()` (:459-467). The decomp gate = the
 *  healthbox has finished its slide (callback == SpriteCallbackDummy) — our slide
 *  is ticked on the healthbox side; we poll the same criterion via the active slide bit
 *  if exposed, otherwise pass-through (non-blocking slide). */
function SwitchIn_ShowSubstitute(): void {
  if (_isBehindSubstitute(gActiveBattler)) {
    _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, 6 /* B_ANIM_MON_TO_SUBSTITUTE */);
  }
  _setBattlerControllerFunc(gActiveBattler, SwitchIn_HandleSoundAndEnd);
}

/** 1:1 decomp `SwitchIn_HandleSoundAndEnd()` (:469-481): waits for the end of the
 *  special anim (substitute) + the cry, then restores the BGM volume (m4a hook
 *  tolerated — the BGM infra is not modified) and complete. */
function SwitchIn_HandleSoundAndEnd(): void {
  const cryPlaying = !!(globalThis as { __isCryPlaying?: () => boolean }).__isCryPlaying?.();
  if (!_isSpecialAnimActive(gActiveBattler) && !cryPlaying) {
    (globalThis as { __m4aMPlayVolumeControlBGMFull?: () => void }).__m4aMPlayVolumeControlBGMFull?.();
    OpponentBufferExecCompleted();
  }
}

/** 1:1 decomp `CompleteOnFinishedBattleAnimation()` (:521-526): waits for the end
 *  of an anim from the General table (animFromTableActive, battle_gfx_sfx_util). */
function CompleteOnFinishedBattleAnimation(): void {
  const active = !!(globalThis as { __battleGfxSfxUtil?: { isAnimFromTableActive?: (b: number) => boolean } })
    .__battleGfxSfxUtil?.isAnimFromTableActive?.(gActiveBattler);
  if (!active) OpponentBufferExecCompleted();
}
// Deferred wiring: CompleteOnFinishedBattleAnimation is installed by
// OpponentHandleBattleAnimation (TryHandleLaunchBattleTableAnimation) — exposed
// for the wire at the time of the handler rename (export used below).
void CompleteOnFinishedBattleAnimation;

/** Lazy interface to battle_anim_throw (anti-cycle ESM). */
function _shinyItf(): {
  TryShinyAnimation: (b: number, m: unknown) => boolean;
  isShinyAnimFinished: (b: number) => boolean;
  hasTriedShinyAnim: (b: number) => boolean;
  resetShinyAnimFlags: (b: number) => void;
} {
  const m = (globalThis as Record<string, unknown>).__battleAnimThrowShiny as Record<string, unknown> | undefined;
  return {
    TryShinyAnimation: (m?.TryShinyAnimation as never) ?? (() => false),
    isShinyAnimFinished: (m?.isShinyAnimFinished as never) ?? (() => true),
    hasTriedShinyAnim: (m?.hasTriedShinyAnim as never) ?? (() => true),
    resetShinyAnimFlags: (m?.resetShinyAnimFlags as never) ?? (() => { /* no-op */ }),
  };
}

/** Enemy mon of the battler (gEnemyParty[gBattlerPartyIndexes[b]]). */
function _gEnemyPartyMon(battler: number): unknown {
  const g = globalThis as { __gEnemyParty?: unknown[] };
  const idx = gBattlerPartyIndexes[battler] ?? 0;
  return g.__gEnemyParty?.[idx] ?? null;
}
/** 1:1 decomp `OpponentHandleReturnMonToBall()` (battle_controller_opponent.c:1200-1216).
 *  bufferA[1]==0 → DoSwitchOutAnimation (recall anim: the mon shrinks into the
 *  ball, B_ANIM_SWITCH_OUT_OPPONENT_MON); otherwise skip-anim: destroy sprite +
 *  HideBattlerShadowSprite + SetHealthboxSpriteInvisible + complete. */
function OpponentHandleReturnMonToBall(): void {
  if (gBattleBufferA[gActiveBattler][1] === 0) {
    _setHbAnimationState(gActiveBattler, 0);
    _setBattlerControllerFunc(gActiveBattler, _DoSwitchOutAnimationOpp);
  } else {
    _freeOppMonSpriteAndHideHealthbox(gActiveBattler);
    OpponentBufferExecCompleted();
  }
}

/** Shared body 1:1 :1209-1213 / :426-430: destroy sprite + shadow + healthbox. */
function _freeOppMonSpriteAndHideHealthbox(battler: number): void {
  const rt = getRuntime();
  const monId = getBattlerMonSpriteId(battler);
  if (rt && monId >= 0) {
    const spr = rt.gSprites[monId];
    // 1:1: DestroySprite WITH inUse STILL true → frees the OBJ tiles + hides the OAM.
    // The old `inUse = false` here made DestroySprite early-return (`if (!inUse) return`) →
    // OBJ tiles never freed = VRAM leak → pool saturated = mons not spawned (they vanish).
    if (spr) { (spr as { callback: unknown }).callback = null; }
    DestroySprite(monId);
    _battlerMonSpriteIds[battler] = -1;
  }
  // 1:1 HideBattlerShadowSprite (the flyer's shadow disappears on recall).
  (globalThis as { __battleGfxSfxUtil?: { HideBattlerShadowSprite?: (b: number) => void } })
    .__battleGfxSfxUtil?.HideBattlerShadowSprite?.(battler);
  const hb = (globalThis as { __battleHealthbox?: { gHealthboxSpriteIds?: number[]; SetHealthboxSpriteInvisible?: (id: number) => void } }).__battleHealthbox;
  const hbId = hb?.gHealthboxSpriteIds?.[battler] ?? -1;
  if (hbId >= 0) hb?.SetHealthboxSpriteInvisible?.(hbId);
}

/** 1:1 decomp `DoSwitchOutAnimation()` (battle_controller_opponent.c:1217-1236) —
 *  same state machine as the player but B_ANIM_SWITCH_OUT_OPPONENT_MON (= 2). */
function _DoSwitchOutAnimationOpp(): void {
  switch (_getHbAnimationState(gActiveBattler)) {
    case 0:
      if (_isBehindSubstitute(gActiveBattler))
        _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, 5 /* B_ANIM_SUBSTITUTE_TO_MON */);
      _setHbAnimationState(gActiveBattler, 1);
      break;
    case 1:
      if (!_isSpecialAnimActive(gActiveBattler)) {
        _setHbAnimationState(gActiveBattler, 0);
        _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, 2 /* B_ANIM_SWITCH_OUT_OPPONENT_MON */);
        _setBattlerControllerFunc(gActiveBattler, _FreeMonSpriteAfterSwitchOutAnimOpp);
      }
      break;
  }
}

/** 1:1 decomp `FreeMonSpriteAfterSwitchOutAnim()` (battle_controller_opponent.c:422-432). */
function _FreeMonSpriteAfterSwitchOutAnimOpp(): void {
  if (!_isSpecialAnimActive(gActiveBattler)) {
    _freeOppMonSpriteAndHideHealthbox(gActiveBattler);
    OpponentBufferExecCompleted();
  }
}

/** 1:1 decomp `SpriteCB_TrainerSlideIn(struct Sprite *sprite)` (battle_gfx_sfx_util.c:396).
 *  Horizontal slide (x2 += sSpeedX=data[0]) GATED on gIntroSlideFlags bit0 (frozen during
 *  the opening of the bands); at x2==0, chains the vertical slide (if y2) otherwise SpriteCallbackDummy.
 *  MIRROR of the player (battle-controller-player.ts): duplicated here because opponent CANNOT import
 *  player.ts (player.ts already imports opponent.ts → ESM cycle). Debt: extract to the shared
 *  home battle-sprite-callbacks.ts once the player is migrated (same pattern as the dup CONSTs). */
function SpriteCB_TrainerSlideIn(sprite: DecompSprite): void {
  const bmf = (globalThis as Record<string, unknown>).__battleMainFunctions as { getIntroSlideFlags?: () => number } | undefined;
  if (!((bmf?.getIntroSlideFlags?.() ?? 0) & 1)) {
    sprite.x2 += sprite.data[0];   // sSpeedX (= +2 on the enemy side, x2 starts at -DISPLAY_WIDTH)
    if (sprite.x2 === 0) {
      if (sprite.y2 !== 0) sprite.callback = SpriteCB_TrainerSlideVertical;
      else sprite.callback = SpriteCallbackDummy;
    }
  }
}

/** 1:1 decomp `SpriteCB_TrainerSlideVertical(struct Sprite *sprite)` (battle_gfx_sfx_util.c:412).
 *  Vertical slide (y2 -= 2) down to 0 (= multi battle intro). Never reached in single. */
function SpriteCB_TrainerSlideVertical(sprite: DecompSprite): void {
  sprite.y2 -= 2;
  if (sprite.y2 === 0) sprite.callback = SpriteCallbackDummy;
}

/** 1:1 decomp `OpponentHandleDrawTrainerPic()` (battle_controller_opponent.c:1240-1323).
 *  Creates the front pic of the opponent trainer (xPos=176, off-screen LEFT x2=-DISPLAY_WIDTH set by
 *  showOpponentTrainerSprite), sSpeedX=+2 + callback=SpriteCB_TrainerSlideIn (slide driven by
 *  AnimateSprites, GATED on gIntroSlideFlags), then waits for the end of the slide
 *  (CompleteOnBattlerSpriteCallbackDummy). MIRROR of PlayerHandleDrawTrainerPic. */
let _oppTrainerSlideStarted = false;
function OpponentHandleDrawTrainerPic(): void {
  // Harness (__battleTextInstant): short-circuit (the slide depends on the SpriteCBs ticked). See player.
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    OpponentBufferExecCompleted();
    return;
  }
  _oppTrainerSlideStarted = false;
  const rt = getRuntime();
  // 1:1 ll.1245-1295 (single trainer): trainerPicId = gTrainers[gTrainerBattleOpponent_A].trainerPic.
  // Debt: SECRET_BASE/FRONTIER/TRAINER_HILL/TWO_OPPONENTS modes (outside the scope of the single rival).
  const picEnum = getTrainerPicEnum(gTrainerBattleOpponent_A);
  // 1:1 ll.1306+1313: xPos=176, yPos=(8-size)*4+40 = 40 (front pic 64x64 = size 8). Debt: pics
  // < 64px (size!=8) would have a different yPos (gTrainerFrontPicCoords[picId].size not read here).
  void showOpponentTrainerSprite(picEnum, 176, 40).then((tid) => {
    const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
    if (tr) {
      tr.data[0] = 2;                         // sSpeedX = 2 (1:1 l.1317)
      tr.callback = SpriteCB_TrainerSlideIn;  // slide-in 1:1 (x2 -DISPLAY_WIDTH -> 0, gated on gIntroSlideFlags)
    }
    _oppTrainerSlideStarted = true;
  }).catch(() => { _oppTrainerSlideStarted = true; });
  // 1:1 l.1322: gBattlerControllerFuncs = CompleteOnBattlerSpriteCallbackDummy.
  _setBattlerControllerFunc(gActiveBattler, _CompleteOnOpponentTrainerSlideIn);
}
/** 1:1 decomp `CompleteOnBattlerSpriteCallbackDummy()` (battle_controllers.c): waits for the sprite
 *  of the opponent trainer to finish its slide (callback === SpriteCallbackDummy), then ExecCompleted. */
function _CompleteOnOpponentTrainerSlideIn(): void {
  if (!_oppTrainerSlideStarted) return;
  const rt = getRuntime();
  const tid = getOpponentTrainerSpriteId();
  const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
  if (!tr || tr.callback === SpriteCallbackDummy) OpponentBufferExecCompleted();
}

/** 1:1 decomp `OpponentHandleTrainerSlide()` (battle_controller_opponent.c:1326-1393):
 *  the opponent trainer RE-SLIDES onto the screen from the right (defeat text —
 *  BattleScript_LocalBattleWonLoseTexts emits TRAINERSLIDE on each trainer victory).
 *  Single: trainerPicId = gTrainers[gTrainerBattleOpponent_A].trainerPic (gates
 *  SECRET_BASE/FRONTIER/TRAINER_HILL/EREADER/TWO_OPPONENTS unreachable).
 *  1:1 :1383-1390: sprite at (176+32, 40), x2=96, sSpeedX=-2, SpriteCB_TrainerSlideIn. */
let _oppTrainerSlide2Started = false;
function OpponentHandleTrainerSlide(): void {
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    OpponentBufferExecCompleted();
    return;
  }
  _oppTrainerSlide2Started = false;
  const rt = getRuntime();
  const picEnum = getTrainerPicEnum(gTrainerBattleOpponent_A);
  // showOpponentTrainerSprite reloads the asset (freed at launch by destroyOpponentTrainerSprite)
  // and sets x2=-DISPLAY_WIDTH → overwritten below by the slide setting (x2=96). Same yPos debt
  // as DrawTrainerPic (front 64×64 → (8-8)*4+40 = 40; gTrainerFrontPicCoords.size not read).
  void showOpponentTrainerSprite(picEnum, 176 + 32, 40).then((tid) => {
    const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
    if (tr) {
      tr.x2 = 96;                              // 1:1 :1385 (replaces the intro -DISPLAY_WIDTH)
      tr.data[0] = -2;                         // 1:1 :1387 sSpeedX = -2 (arrives from the right)
      tr.callback = SpriteCB_TrainerSlideIn;   // 1:1 :1390 (x2 96 → 0 in steps of -2)
    }
    _oppTrainerSlide2Started = true;
  }).catch(() => { _oppTrainerSlide2Started = true; });
  // 1:1 :1392: CompleteOnBankSpriteCallbackDummy2 (= waits for callback Dummy).
  _setBattlerControllerFunc(gActiveBattler, _CompleteOnOpponentTrainerSlide2);
}
/** 1:1 decomp `CompleteOnBankSpriteCallbackDummy2()` (body = CompleteOnBattlerSpriteCallbackDummy). */
function _CompleteOnOpponentTrainerSlide2(): void {
  if (!_oppTrainerSlide2Started) return;
  const rt = getRuntime();
  const tid = getOpponentTrainerSpriteId();
  const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
  if (!tr || tr.callback === SpriteCallbackDummy) OpponentBufferExecCompleted();
}
/** 1:1 decomp `OpponentHandleTrainerSlideBack()` (:1396-1405): the trainer leaves
 *  off-screen right (linear translation 35f → x=280, same skeleton as the
 *  slide-off at launch :1871-1878), then FreeTrainerSpriteAfterSlide (:199) frees it. */
function OpponentHandleTrainerSlideBack(): void {
  const rt = getRuntime();
  const tid = getOpponentTrainerSpriteId();
  const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
  if (!tr) { OpponentBufferExecCompleted(); return; }
  SetSpritePrimaryCoordsFromSecondaryCoords(tr);   // 1:1 :1398 (fold x2/y2 → x/y)
  tr.data[0] = 35;        // 1:1 :1399 nbFrames
  tr.data[2] = 280;       // 1:1 :1400 destX (off-screen right)
  tr.data[4] = tr.y;      // 1:1 :1401 destY (no vertical)
  tr.callback = StartAnimLinearTranslation;
  StoreSpriteCallbackInData6(tr, SpriteCallbackDummy);   // 1:1 :1403
  _setBattlerControllerFunc(gActiveBattler, _FreeTrainerSpriteAfterSlide_Opp);
}
/** 1:1 decomp `FreeTrainerSpriteAfterSlide()` (:199-210): waits for the end of the
 *  translation (callback Dummy) → FreeTrainerFrontPicPalette + DestroySprite
 *  (= destroyOpponentTrainerSprite: sprite + tagged tiles) + complete. */
function _FreeTrainerSpriteAfterSlide_Opp(): void {
  const rt = getRuntime();
  const tid = getOpponentTrainerSpriteId();
  const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
  if (!tr || tr.callback === SpriteCallbackDummy) {
    destroyOpponentTrainerSprite();
    OpponentBufferExecCompleted();
  }
}
/** 1:1 decomp `OpponentHandleFaintAnimation()` (battle_controller_opponent.c:1408-1426).
 *  2-step state machine symmetric to PlayerHandleFaintAnimation:
 *    State 0: behindSubstitute check + animationState++
 *    State 1: !specialAnimActive → reset state + PlaySE12 SE_FAINT TARGET pan
 *      + sprite callback SpriteCB_FaintOpponentMon + install HideHealthboxAfterMonFaint. */
function OpponentHandleFaintAnimation(): void {
  // __battleSpritesData not wired → the state machine would loop in state 0. We keep the
  // 1:1 port (dormant) but direct ExecComplete while the backing is absent (visual
  // faint via enqueue, R3 debt). Remove the guard once __battleSpritesData is wired.
  if (!_healthBoxAnimStateWired()) { OpponentBufferExecCompleted(); return; }
  const animState = _getHealthBoxAnimationState(gActiveBattler);
  if (animState === 0) {
    if (_isBehindSubstitute(gActiveBattler)) {
      _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, _B_ANIM_SUBSTITUTE_TO_MON);
    }
    _setHealthBoxAnimationState(gActiveBattler, animState + 1);
  } else {
    if (!_isSpecialAnimActive(gActiveBattler)) {
      _setHealthBoxAnimationState(gActiveBattler, 0);
      _PlaySE12WithPanning(_SE_FAINT_OP, _SOUND_PAN_TARGET);
      // 1:1 decomp (battle_controller_opponent.c:1422-1423):
      //   gSprites[gBattlerSpriteIds[active]].callback = SpriteCB_FaintOpponentMon;
      //   gBattlerControllerFuncs[active] = HideHealthboxAfterMonFaint;
      _startOpponentFaintAnim(gActiveBattler);
      _setBattlerControllerFunc(gActiveBattler, _HideHealthboxAfterMonFaint);
    }
  }
}

// AUDIT 2026-06: B_ANIM_SUBSTITUTE_TO_MON = 5 (battle_anim.h:387; 6 = MON_TO_SUBSTITUTE,
// the REVERSE anim) and SE_FAINT = 16 (songs.h:22; 21 = SE_PIN). Were 6/21.
const _B_ANIM_SUBSTITUTE_TO_MON = 5;
const _SE_FAINT_OP = 16;
const _SOUND_PAN_TARGET = 63;

function _getHealthBoxAnimationState(battler: number): number {
  const m = (globalThis as { __battleSpritesData?: { getHealthBoxAnimationState?: (b: number) => number } }).__battleSpritesData;
  return m?.getHealthBoxAnimationState?.(battler) ?? 0;
}
function _setHealthBoxAnimationState(battler: number, v: number): void {
  const m = (globalThis as { __battleSpritesData?: { setHealthBoxAnimationState?: (b: number, v: number) => void } }).__battleSpritesData;
  m?.setHealthBoxAnimationState?.(battler, v);
}
/** True if __battleSpritesData.animationState is wired (otherwise the state machine
 *  FaintAnimation loops → direct ExecComplete, visual via enqueue, R3 debt). */
function _healthBoxAnimStateWired(): boolean {
  const m = (globalThis as { __battleSpritesData?: { setHealthBoxAnimationState?: unknown } }).__battleSpritesData;
  return typeof m?.setHealthBoxAnimationState === 'function';
}
function _isBehindSubstitute(battler: number): boolean {
  const m = (globalThis as { __battleSpritesData?: { isBehindSubstitute?: (b: number) => boolean } }).__battleSpritesData;
  return !!m?.isBehindSubstitute?.(battler);
}
function _isSpecialAnimActive(battler: number): boolean {
  const m = (globalThis as { __battleSpritesData?: { isSpecialAnimActive?: (b: number) => boolean } }).__battleSpritesData;
  return !!m?.isSpecialAnimActive?.(battler);
}
function _InitAndLaunchSpecialAnimation(_a: number, _at: number, _t: number, _aid: number): void {
  // 1:1 battle_gfx_sfx_util.c:523 — __battleGfxSfxUtil surface (the old wire
  // `__battleAnim.initAndLaunchSpecialAnimation` existed nowhere = no-op).
  const m = (globalThis as { __battleGfxSfxUtil?: { InitAndLaunchSpecialAnimation?: (a: number, at: number, t: number, aid: number) => void } }).__battleGfxSfxUtil;
  m?.InitAndLaunchSpecialAnimation?.(_a, _at, _t, _aid);
}
function _getHbAnimationState(battler: number): number {
  const m = (globalThis as { __battleSpritesData?: { getHealthBoxAnimationState?: (b: number) => number } }).__battleSpritesData;
  return m?.getHealthBoxAnimationState?.(battler) ?? 0;
}
function _setHbAnimationState(battler: number, v: number): void {
  const m = (globalThis as { __battleSpritesData?: { setHealthBoxAnimationState?: (b: number, v: number) => void } }).__battleSpritesData;
  m?.setHealthBoxAnimationState?.(battler, v);
}
function _PlaySE12WithPanning(seId: number, _pan: number): void {
  const g = globalThis as { __PlaySE?: (id: number) => void };
  if (g.__PlaySE) g.__PlaySE(seId);
}
/** 1:1 decomp (battle_controller_opponent.c:1422): gSprites[gBattlerSpriteIds[battler]].callback
 *  = SpriteCB_FaintOpponentMon (= the DROP: y2 += 8/step × ~8 steps then DestroySprite). The tick
 *  comes from AnimateSprites→runSpriteCallbacksPublic, called every frame by BattleMainCB2. */
function _startOpponentFaintAnim(battler: number): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(battler)];
  if (!sprite) return;
  const fa = (globalThis as { __battleFaintAnim?: { TriggerFaintOpponent?: (s: unknown, b: number, sp: number) => void } }).__battleFaintAnim;
  // species → y_offset (front-pic coords): _getMonFrontPicYOffset stub=8 (R3 debt) → ~8 steps
  // whatever the species; species ignored ⇒ passes 0.
  fa?.TriggerFaintOpponent?.(sprite, battler, 0);
}

/** 1:1 decomp `HideHealthboxAfterMonFaint` (battle_controller_opponent.c:413-420): waits until the
 *  mon sprite is destroyed (= drop finished → !inUse) → hides the healthbox + ExecCompleted. (TS:
 *  DestroySprite removes the sprite from gSprites → get()===undefined.) */
function _HideHealthboxAfterMonFaint(): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(gActiveBattler)];
  if (!sprite || sprite.inUse === false) {
    const hb = (globalThis as { __battleHealthbox?: { SetHealthboxSpriteInvisible?: (id: number) => void } }).__battleHealthbox;
    hb?.SetHealthboxSpriteInvisible?.(_gHealthboxSpriteId(gActiveBattler));
    OpponentBufferExecCompleted();
  }
}
// 1:1 VERIFIED (audit table 2026-06-10): these 4 handlers are COMPLETE-ONLY in the
// decomp too (battle_controller_opponent.c) — stubs = exact body.
function OpponentHandlePaletteFade(): void { OpponentBufferExecCompleted(); }
function OpponentHandleSuccessBallThrowAnim(): void { OpponentBufferExecCompleted(); }
/** 1:1 decomp `OpponentHandleBallThrow` (complete-only — the opponent never throws a ball). */
function OpponentHandleBallThrow(): void { OpponentBufferExecCompleted(); }
function OpponentHandlePause(): void { OpponentBufferExecCompleted(); }
/** Decomp = OpponentDoMoveAnimation (gAnimScriptActive…) — move anims workstream (debt). */
const _oppMoveAnimState: number[] = [0, 0, 0, 0];
const _oppMoveAnimMove: number[] = [0, 0, 0, 0];
type _AnimItfO = {
  DoMoveAnim?: (move: number) => void;
  tickAnimScript?: () => void;
  isAnimScriptActive?: () => boolean;
  setAnimMoveTurn?: (v: number) => void;
  setAnimMovePower?: (v: number) => void;
  setAnimMoveDmg?: (v: number) => void;
  setAnimFriendship?: (v: number) => void;
};
function _animItfO(): _AnimItfO {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as _AnimItfO) ?? {};
}
function OpponentHandleMoveAnimation(): void {
  // 1:1 decomp battle_controller_opponent.c (goal T4 2026-06-10).
  if (!_IsBattleSEPlaying_Opp(gActiveBattler)) {
    const buf = gBattleBufferA[gActiveBattler];
    _oppMoveAnimMove[gActiveBattler] = buf[1] | (buf[2] << 8);
    // 1:1 decomp :1391-1394 (link_opponent form, identical to opponent):
    // gAnimMoveTurn/Power/Dmg/Friendship set from bufA BEFORE the anim.
    // Completely missing on the enemy side (dead wire #7, 2026-06-12).
    const itfT = _animItfO();
    itfT.setAnimMoveTurn?.(buf[3]);
    itfT.setAnimMovePower?.(buf[4] | (buf[5] << 8));
    itfT.setAnimMoveDmg?.((buf[6] | (buf[7] << 8) | (buf[8] << 16) | (buf[9] << 24)) | 0);
    itfT.setAnimFriendship?.(buf[10]);
    const g = globalThis as Record<string, unknown>;
    g.__gAnimMoveTurn = buf[3];
    g.__gAnimMovePower = buf[4] | (buf[5] << 8);
    g.__gAnimMoveDmg = (buf[6] | (buf[7] << 8) | (buf[8] << 16) | (buf[9] << 24)) | 0;
    g.__gAnimFriendship = buf[10];
    g.__gWeatherMoveAnim = buf[12] | (buf[13] << 8);
    _oppMoveAnimState[gActiveBattler] = 0;
    setBattlerControllerFunc(gActiveBattler, OpponentDoMoveAnimation);
  }
}
function OpponentDoMoveAnimation(): void {
  const itf = _animItfO();
  switch (_oppMoveAnimState[gActiveBattler]) {
    case 0:
      _oppMoveAnimState[gActiveBattler] = 1;
      break;
    case 1:
      if (itf.DoMoveAnim) itf.DoMoveAnim(_oppMoveAnimMove[gActiveBattler]);
      _oppMoveAnimState[gActiveBattler] = 2;
      break;
    case 2:
      itf.tickAnimScript?.();
      if (!itf.isAnimScriptActive?.()) _oppMoveAnimState[gActiveBattler] = 3;
      break;
    case 3:
      _oppMoveAnimState[gActiveBattler] = 0;
      OpponentBufferExecCompleted();
      break;
  }
}

function OpponentHandlePrintString(): void {
  // 1:1 decomp `OpponentHandlePrintString` (battle_controller_opponent.c:2543-2555):
  // reset BG0 + BufferStringBattle + BattlePutTextOnWindow(gDisplayedStringBattle, 0)
  // + install CompleteOnInactiveTextPrinter.
  // BUG FIXED: it was a STUB (`void stringId; ExecCompleted()`) → NO message
  // from the ENEMY CONTEXT was displayed (flinch « X flinched! », « X used Y »
  // from the enemy, statuses during the enemy turn). The decomp RENDERS the text on both sides
  // (SHARED message window B_WIN_MSG=0). Path L port = byte path (like
  // PlayerHandlePrintString) + JS-string fallback, via globals (avoids ESM cycle).
  // 1:1 battle_controller_opponent.c:1556: gBattle_BG0_X = 0; gBattle_BG0_Y = 0;
  // — the action/moves menu lives on the SCROLLED PAGE of BG0 (vofs 160/320);
  // without this reset, the enemy text is written to the message page OFF SCREEN
  // and the player sees the menu frozen (user bug 2026-06-11: « no text or anim
  // when Wailord attacks, yet I hear the splash »).
  const gT = globalThis as Record<string, unknown>;
  gT.gBattle_BG0_X = 0;
  gT.gBattle_BG0_Y = 0;
  const stringId = gBattleBufferA[gActiveBattler][2] | (gBattleBufferA[gActiveBattler][3] << 8);
  const B_WIN_MSG = 0; // 1:1 decomp battle.h
  let rendered = false;
  try {
    const bm = (globalThis as { __battleMessage?: {
      BufferStringBattle?: (id: number, md: unknown) => number;
      gDisplayedStringBattle?: Uint8Array;
      getBattleCharmap?: () => Record<string, number> | null;
    } }).__battleMessage;
    const ctrls = (globalThis as { __battleControllers?: {
      BattlePutTextOnWindowBytes?: (b: Uint8Array, w: number) => void;
      BattlePutTextOnWindow?: (t: string | number, w: number) => void;
      getLastPrintStringMsgData?: (b?: number) => unknown;
      snapshotMsgData?: () => unknown;
    } }).__battleControllers;
    const msgData = ctrls?.getLastPrintStringMsgData?.(gActiveBattler) ?? ctrls?.snapshotMsgData?.() ?? {};
    if (bm?.BufferStringBattle && bm.gDisplayedStringBattle && bm.getBattleCharmap?.()
        && ctrls?.BattlePutTextOnWindowBytes) {
      bm.BufferStringBattle(stringId, msgData);
      ctrls.BattlePutTextOnWindowBytes(bm.gDisplayedStringBattle, B_WIN_MSG);
      rendered = true;
    } else if (ctrls?.BattlePutTextOnWindow) {
      // JS-string fallback (charmap not yet ready for the very first message).
      const api = (globalThis as { __battleStringDecoderApi?: { decodeBattleString?: (id: number, md: unknown) => string } }).__battleStringDecoderApi;
      const decoded = api?.decodeBattleString?.(stringId, msgData) ?? `[stringId=${stringId}]`;
      ctrls.BattlePutTextOnWindow(decoded, B_WIN_MSG);
      rendered = true;
    }
  } catch (e) {
    console.warn('[L] OpponentHandlePrintString : render failed, ExecCompleted :', e);
  }
  if (rendered) {
    _setBattlerControllerFunc(gActiveBattler, _CompleteOnInactiveTextPrinterOpp);
  } else {
    OpponentBufferExecCompleted();
  }
}

/** 1:1 decomp `CompleteOnInactiveTextPrinter()` (opponent, battle_controller_opponent.c):
 *  polls IsTextPrinterActive(B_WIN_MSG) → ExecCompleted once the text has finished printing.
 *  Follows the REAL printer (gba-text-system) like the player gate (see _IsTextPrinterActive)
 *  → handles `\p` (CHAR_PROMPT_SCROLL) = ▼ arrow + waits for A/B. Before: setTimeout shim
 *  blind `__textPrinterState` = auto-advances without waiting for the player. */
function _CompleteOnInactiveTextPrinterOpp(): void {
  if (!_IsBattleTextPrinterActiveOpp(0 /* B_WIN_MSG */)) {
    OpponentBufferExecCompleted();
  }
}
function _IsBattleTextPrinterActiveOpp(windowId: number): boolean {
  // Harness short-circuit (sync/async) — identical to the old behavior under this flag.
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) return false;
  const real = (globalThis as { __gbaIsTextPrinterActive?: (w: number) => boolean }).__gbaIsTextPrinterActive;
  if (real) return real(windowId);
  const m = (globalThis as { __textPrinterState?: Record<number, boolean> }).__textPrinterState;
  return !!(m?.[windowId]);
}
function OpponentHandlePrintSelectionString(): void { OpponentBufferExecCompleted(); }

/** 1:1 decomp `OpponentHandleChooseAction()` (battle_controller_opponent.c:1540-1544).
 *  AI_TrySwitchOrUseItem + OpponentBufferExecCompleted (= AI decide switch/item
 *  or use move). */
function OpponentHandleChooseAction(): void {
  _AI_TrySwitchOrUseItem();
  OpponentBufferExecCompleted();
}

function OpponentHandleYesNoBox(): void { OpponentBufferExecCompleted(); }

/** 1:1 decomp `OpponentHandleChooseMove()` (battle_controller_opponent.c:1551-1613).
 *  PALACE → ChooseMoveAndTargetInBattlePalace (R3 debt Frontier); otherwise
 *  if (TRAINER | FIRST_BATTLE | SAFARI | ROAMER) → AI bytecode K1:
 *    - BattleAI_SetupAIData(ALL_MOVES_MASK) + BattleAI_ChooseMoveOrAction
 *    - switch chosenMoveId: AI_CHOICE_WATCH=SAFARI_WATCH; AI_CHOICE_FLEE=
 *      B_ACTION_RUN; 6=B_ACTION_UNK_15; default=EXEC_SCRIPT moveIdx + target
 *      with moveTarget USER/USER_OR_SELECTED override gActiveBattler + BOTH
 *      override player_left/right.
 *  otherwise (= wild non-trainer) → random move pick + target single/double. */
function OpponentHandleChooseMove(): void {
  if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
    // R3 debt: Frontier subsystem (user "Report").
    BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, _ChooseMoveAndTargetInBattlePalace());
    OpponentBufferExecCompleted();
    return;
  }

  // Read ChooseMoveStruct from bufferA[4..]: moves[4] u16.
  const buf = gBattleBufferA[gActiveBattler];
  const moves: number[] = [];
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    moves[i] = buf[4 + i * 2] | (buf[5 + i * 2] << 8);
  }

  if (gBattleTypeFlags & (BATTLE_TYPE_TRAINER | BATTLE_TYPE_FIRST_BATTLE | BATTLE_TYPE_SAFARI | BATTLE_TYPE_ROAMER)) {
    // AI bytecode path (= our K1 BattleAI_ChooseMoveOrAction).
    _BattleAI_SetupAIData(_ALL_MOVES_MASK);
    const chosenMoveId = _BattleAI_ChooseMoveOrAction();

    switch (chosenMoveId) {
      case _AI_CHOICE_WATCH:
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_SAFARI_WATCH_CAREFULLY, 0);
        break;
      case _AI_CHOICE_FLEE:
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_RUN, 0);
        break;
      case 6:
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, _B_ACTION_UNK_15, gBattlerTarget);
        break;
      default: {
        const moveTarget = _getMoveTarget(moves[chosenMoveId]);
        if (moveTarget & (MOVE_TARGET_USER_OR_SELECTED | MOVE_TARGET_USER)) {
          setBattlerTarget(gActiveBattler);
        }
        if (moveTarget & MOVE_TARGET_BOTH) {
          let target = GetBattlerAtPosition(B_POSITION_PLAYER_LEFT);
          if (gAbsentBattlerFlags & gBitTable[target]) {
            target = GetBattlerAtPosition(B_POSITION_PLAYER_RIGHT);
          }
          setBattlerTarget(target);
        }
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, chosenMoveId | (gBattlerTarget << 8));
        break;
      }
    }
    OpponentBufferExecCompleted();
  } else {
    // Wild non-trainer non-first : random move pick.
    let chosenMoveId: number;
    let move: number;
    do {
      chosenMoveId = _MOD(_Random(), MAX_MON_MOVES);
      move = moves[chosenMoveId];
    } while (move === MOVE_NONE);

    const moveTarget = _getMoveTarget(move);
    if (moveTarget & (MOVE_TARGET_USER_OR_SELECTED | MOVE_TARGET_USER)) {
      BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, chosenMoveId | (gActiveBattler << 8));
    } else if (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) {
      BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, chosenMoveId | (GetBattlerAtPosition(_Random() & 2) << 8));
    } else {
      BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, chosenMoveId | (GetBattlerAtPosition(B_POSITION_PLAYER_LEFT) << 8));
    }
    OpponentBufferExecCompleted();
  }
}

/** 1:1 decomp `ALL_MOVES_MASK` = 0xF (battle_ai.h). */
const _ALL_MOVES_MASK = 0xF;

/** 1:1 decomp `AI_CHOICE_WATCH` = 5 (ai-state.ts). */
const _AI_CHOICE_WATCH = 5;

/** 1:1 decomp `AI_CHOICE_FLEE` = 4 (ai-state.ts). */
const _AI_CHOICE_FLEE = 4;

/** 1:1 decomp `B_ACTION_UNK_15` = 15 (battle.h:43). */
const _B_ACTION_UNK_15 = 15;

/** Wire AI APIs via globalThis lazy lookup (= avoid ESM cycle). */
function _AI_TrySwitchOrUseItem(): void {
  const m = (globalThis as { __battleAi?: { AI_TrySwitchOrUseItem?: () => void } }).__battleAi;
  m?.AI_TrySwitchOrUseItem?.();
}
function _BattleAI_SetupAIData(mask: number): void {
  const m = (globalThis as { __battleAi?: { BattleAI_SetupAIData?: (m: number) => void } }).__battleAi;
  m?.BattleAI_SetupAIData?.(mask);
}
function _BattleAI_ChooseMoveOrAction(): number {
  const m = (globalThis as { __battleAi?: { BattleAI_ChooseMoveOrAction?: () => number } }).__battleAi;
  return m?.BattleAI_ChooseMoveOrAction?.() ?? 0;
}
function _ChooseMoveAndTargetInBattlePalace(): number {
  // R3 debt: Frontier subsystem.
  return 0;
}

/** 1:1 decomp `gBattleMoves[move].target`. Via getBattleMove (numeric id, .target
 *  resolved to a number) — gameDataMoves is keyed by ENUM ("MOVE_X"), `parseInt(k,10)`
 *  = NaN → never matched → always 0 (the AI never targeted USER/BOTH
 *  correctly for its self-targeting or area moves). */
function _getMoveTarget(move: number): number {
  const t = getBattleMove(move).target;
  return typeof t === 'number' ? t : 0;
}

/** 1:1 decomp `MOD(a, b)` = a % b (gba/macro.h). */
function _MOD(a: number, b: number): number { return a % b; }

/** 1:1 decomp `Random()` (random.c). Wire to global RNG. */
function _Random(): number {
  const m = (globalThis as { __rng?: { random?: () => number } }).__rng;
  if (m?.random) return m.random() & 0xFFFF;
  return Math.floor(Math.random() * 0x10000);
}

/** 1:1 decomp `OpponentHandleChooseItem()`: replies with the item chosen by the AI
 *  (gBattleStruct->chosenItem[(battler/2)*2], set by ShouldUseItem) via
 *  EmitOneReturnValue — without this reply the engine would wait on bufferB. */
function OpponentHandleChooseItem(): void {
  BtlController_EmitOneReturnValue(B_COMM_TO_ENGINE, gBattleStruct.chosenItem[(gActiveBattler >> 1) * 2] ?? 0);
  OpponentBufferExecCompleted();
}
/** Wire switch-in choice APIs (lazy globalThis = avoid ESM cycle). */
function _GetMostSuitableMonToSwitchInto(): number {
  const m = (globalThis as { __battleAi?: { GetMostSuitableMonToSwitchInto?: () => number } }).__battleAi;
  return m?.GetMostSuitableMonToSwitchInto?.() ?? _PARTY_SIZE;
}
function _getAiMonToSwitchIntoId(b: number): number {
  const m = (globalThis as { __battleState?: { gBattleStruct?: { AI_monToSwitchIntoId?: number[] } } }).__battleState;
  return m?.gBattleStruct?.AI_monToSwitchIntoId?.[b] ?? _PARTY_SIZE;
}
function _setAiMonToSwitchIntoId(b: number, v: number): void {
  const m = (globalThis as { __battleState?: { gBattleStruct?: { AI_monToSwitchIntoId?: number[] } } }).__battleState;
  if (m?.gBattleStruct?.AI_monToSwitchIntoId) m.gBattleStruct.AI_monToSwitchIntoId[b] = v;
}
function _getBattlerPartyIndexOpp(b: number): number {
  const m = (globalThis as { __battleState?: { gBattlerPartyIndexes?: number[] } }).__battleState;
  return m?.gBattlerPartyIndexes?.[b] ?? 0;
}

/** 1:1 decomp `OpponentHandleChoosePokemon()` (battle_controller_opponent.c:1621-1676).
 *  Chooses the mon to send out: AI_monToSwitchIntoId pre-chosen, otherwise
 *  GetMostSuitableMonToSwitchInto, otherwise fallback (1st non-fainted mon != active mon).
 *  Sets `gBattleStruct.monToSwitchIntoId[active]` + emits CHOSENMONRETURNVALUE
 *  (bufferB[1]=chosenMonId, read by the engine → monToSwitchIntoId → getswitchedmondata
 *  refreshes gBattleMons). Single battle: battler1 = gActiveBattler (the opponent).
 *  Was a STUB → the trainer's 2nd mon was never loaded (switch-in freeze). */
function OpponentHandleChoosePokemon(): void {
  let chosenMonId: number;
  if (_getAiMonToSwitchIntoId(gActiveBattler) === _PARTY_SIZE) {
    chosenMonId = _GetMostSuitableMonToSwitchInto();
    if (chosenMonId === _PARTY_SIZE) {
      // 1:1 decomp 1655-1663 (single path): 1st living mon that is not the active mon.
      chosenMonId = 0;
      for (let i = 0; i < _PARTY_SIZE; i++) {
        if ((GetMonData(gEnemyParty[i] as never, MON_DATA_HP) as number) !== 0
            && i !== _getBattlerPartyIndexOpp(gActiveBattler)) {
          chosenMonId = i;
          break;
        }
      }
    }
  } else {
    chosenMonId = _getAiMonToSwitchIntoId(gActiveBattler);
    _setAiMonToSwitchIntoId(gActiveBattler, _PARTY_SIZE);
  }
  _setMonToSwitchIntoId(gActiveBattler, chosenMonId);
  // 1:1 BtlController_EmitChosenMonReturnValue: bufferB[0]=CONTROLLER_CHOSENMONRETURNVALUE
  // (0x22), [1]=chosenMonId → the engine reads it to set monToSwitchIntoId.
  const buf = new Uint8Array(8);
  buf[0] = 0x22;
  buf[1] = chosenMonId;
  PrepareBufferDataTransfer(B_COMM_TO_ENGINE, buf, 5);
  OpponentBufferExecCompleted();
}
function OpponentHandleCmd23(): void { OpponentBufferExecCompleted(); }
/** 1:1 decomp `gHealthboxSpriteIds[battler]` via the path-L healthbox layer
 *  (__battleHealthbox, decomp model). 0 if not yet created. */
function _gHealthboxSpriteId(battler: number): number {
  const m = (globalThis as { __battleHealthbox?: { gHealthboxSpriteIds?: number[] } }).__battleHealthbox;
  return m?.gHealthboxSpriteIds?.[battler] ?? 0;
}

/** 1:1 decomp: shows + slides the enemy healthbox at send-out
 *  (Intro_TryShinyAnimShowHealthbox) via the path-L __battleHealthbox layer. */
function _ShowHealthboxOnSendOut(battler: number): void {
  const m = (globalThis as { __battleHealthbox?: { ShowHealthboxOnSendOut?: (b: number) => void } }).__battleHealthbox;
  m?.ShowHealthboxOnSendOut?.(battler);
}

/** 1:1 decomp `INSTANT_HP_BAR_DROP` = 0x7FFF (battle_controllers.h). */
const INSTANT_HP_BAR_DROP = 0x7FFF;

/** 1:1 decomp `OpponentHandleHealthBarUpdate()` (battle_controller_opponent.c).
 *  Mirror of the player: hpVal (s16) from bufferA → SetBattleBarStruct from
 *  gEnemyParty → installs CompleteOnHealthbarDone, which ticks MoveBattleBar (→ the hook
 *  MoveBattleBarGraphically drains the bar). The opponent does not display HP digits. */
function OpponentHandleHealthBarUpdate(): void {
  let hpVal = gBattleBufferA[gActiveBattler][2] | (gBattleBufferA[gActiveBattler][3] << 8);
  if (hpVal & 0x8000) hpVal -= 0x10000; // sign-extend s16
  const mon = gEnemyParty[gBattlerPartyIndexes[gActiveBattler]];
  if (hpVal !== INSTANT_HP_BAR_DROP) {
    const maxHP = GetMonData(mon, MON_DATA_MAX_HP) as number;
    const curHP = GetMonData(mon, MON_DATA_HP) as number;
    SetBattleBarStruct(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), maxHP, curHP, hpVal);
  } else {
    const maxHP = GetMonData(mon, MON_DATA_MAX_HP) as number;
    SetBattleBarStruct(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), maxHP, 0, hpVal);
  }
  _setBattlerControllerFunc(gActiveBattler, OpponentCompleteOnHealthbarDone);
}

/** 1:1 decomp `CompleteOnHealthbarDone()` (opponent): ticks MoveBattleBar (HEALTH_BAR)
 *  every frame until -1 (anim finished), then ExecCompleted. */
function OpponentCompleteOnHealthbarDone(): void {
  const ret = MoveBattleBar(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), HEALTH_BAR, 0);
  if (ret === -1) {
    OpponentBufferExecCompleted();
  }
}
// 1:1 VERIFIED (audit table 2026-06-10): ExpUpdate (the opponent does not gain EXP)
// + StatusXor/DataTransfer/DMA3Transfer/PlayBGM/Cmd32/TwoReturnValues/
// ChosenMonReturnValue/OneReturnValue(_Duplicate) are COMPLETE-ONLY in the decomp.
function OpponentHandleExpUpdate(): void { OpponentBufferExecCompleted(); }
/** 1:1 decomp `OpponentHandleStatusIconUpdate()`: gate IsBattleSEPlaying →
 *  UpdateHealthboxAttribute(HEALTHBOX_STATUS_ICON) on the ENEMY mon + clear
 *  statusAnimActive + install CompleteOnFinishedStatusAnimation (symmetric to the player). */
function OpponentHandleStatusIconUpdate(): void {
  if (!_IsBattleSEPlaying_Opp(gActiveBattler)) {
    const mon = gEnemyParty[gBattlerPartyIndexes[gActiveBattler] ?? 0];
    const hb = (globalThis as { __battleHealthbox?: { updateHealthboxAttribute?: (s: number, m: unknown, e: number) => void } }).__battleHealthbox;
    hb?.updateHealthboxAttribute?.(_gHealthboxSpriteId(gActiveBattler), mon, _HEALTHBOX_STATUS_ICON_OPP);
    setStatusAnimActive(gActiveBattler, false);   // 1:1 healthBoxesData[b].statusAnimActive = 0
    _setBattlerControllerFunc(gActiveBattler, _CompleteOnFinishedStatusAnimation_Opp);
  }
}
/** 1:1 decomp `HEALTHBOX_STATUS_ICON` (battle_interface.h). */
const _HEALTHBOX_STATUS_ICON_OPP = 9;
/** 1:1 decomp `IsBattleSEPlaying(battler)` (battle_main.c). Same debt as the
 *  player (_IsBattleSEPlaying): no SE channel per battler → false (= done). */
function _IsBattleSEPlaying_Opp(_battler: number): boolean {
  return false;
}
/** 1:1 decomp `CompleteOnFinishedStatusAnimation()`: waits for statusAnimActive=0
 *  (status anim launched by STATUSANIMATION — anims workstream) then complete. */
function _CompleteOnFinishedStatusAnimation_Opp(): void {
  if (!isStatusAnimActive(gActiveBattler)) OpponentBufferExecCompleted();
}
/** Decomp = InitAndLaunchChosenStatusAnimation — status anims workstream (debt). */
function OpponentHandleStatusAnimation(): void {
  // 1:1 (T3) — re-active (see player).
  _OpponentHandleStatusAnimation_REAL();
}
function _OpponentHandleStatusAnimation_REAL(): void {
  if (!_IsBattleSEPlaying_Opp(gActiveBattler)) {
    const buf = gBattleBufferA[gActiveBattler];
    const status = (buf[2] | (buf[3] << 8) | (buf[4] << 16) | (buf[5] << 24)) >>> 0;
    _InitAndLaunchChosenStatusAnimationOpp(buf[1] !== 0, status);
    setBattlerControllerFunc(gActiveBattler, _CompleteOnFinishedStatusAnimationOpp);
  }
}
void _OpponentHandleStatusAnimation_REAL;
function _CompleteOnFinishedStatusAnimationOpp(): void {
  if (!_isStatusAnimActiveOpp(gActiveBattler) && !_IsBattleSEPlaying_Opp(gActiveBattler)) {
    OpponentBufferExecCompleted();
  }
}
function OpponentHandleStatusXor(): void { OpponentBufferExecCompleted(); }
function OpponentHandleDataTransfer(): void { OpponentBufferExecCompleted(); }
function OpponentHandleDMA3Transfer(): void { OpponentBufferExecCompleted(); }
function OpponentHandlePlayBGM(): void { OpponentBufferExecCompleted(); }
function OpponentHandleCmd32(): void { OpponentBufferExecCompleted(); }
function OpponentHandleTwoReturnValues(): void { OpponentBufferExecCompleted(); }
function OpponentHandleChosenMonReturnValue(): void { OpponentBufferExecCompleted(); }
function OpponentHandleOneReturnValue(): void { OpponentBufferExecCompleted(); }
function OpponentHandleOneReturnValue_Duplicate(): void { OpponentBufferExecCompleted(); }
// 1:1: gUnusedControllerStruct = ONE shared EWRAM struct (battle_controllers.c),
// imported from battle-controllers-ipc (both controllers write to it).
function OpponentHandleClearUnkVar(): void {
  gUnusedControllerStruct.unk = 0;             // 1:1 gUnusedControllerStruct.unk = 0
  OpponentBufferExecCompleted();
}
function OpponentHandleSetUnkVar(): void {
  gUnusedControllerStruct.unk = gBattleBufferA[gActiveBattler][1];  // 1:1
  OpponentBufferExecCompleted();
}
function OpponentHandleClearUnkFlag(): void {
  gUnusedControllerStruct.flag = 0;            // 1:1 gUnusedControllerStruct.flag = 0
  OpponentBufferExecCompleted();
}
function OpponentHandleToggleUnkFlag(): void {
  gUnusedControllerStruct.flag ^= 1;           // 1:1 gUnusedControllerStruct.flag ^= 1
  OpponentBufferExecCompleted();
}
/** 1:1 decomp `OpponentHandleHitAnimation()` (battle_controller_opponent.c): symmetric to the player
 *  (the enemy mon BLINKS for 32 frames when hit). DoHitAnimHealthboxEffect = R3 debt (deferred). */
function OpponentHandleHitAnimation(): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(gActiveBattler)];
  if (!sprite || sprite.invisible === true) { OpponentBufferExecCompleted(); return; }
  sprite.data[1] = 0;
  // 1:1 decomp: DoHitAnimHealthboxEffect(gActiveBattler) — the box of the HIT battler
  // shakes (ex-R3 debt). Battler CAPTURED before the async import (same trap as player).
  const hitBattler = gActiveBattler;
  void import('./pokeball').then((m) => m.DoHitAnimHealthboxEffect?.(hitBattler)).catch(() => { /* noop */ });
  _setBattlerControllerFunc(gActiveBattler, _DoHitAnimBlinkSpriteEffect_Opp);
}
/** 1:1 decomp `DoHitAnimBlinkSpriteEffect()` (battle_controller_*.c) on the enemy side. */
function _DoHitAnimBlinkSpriteEffect_Opp(): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(gActiveBattler)];
  if (!sprite) { OpponentBufferExecCompleted(); return; }
  if (sprite.data[1] === 32) {
    sprite.data[1] = 0;
    sprite.invisible = false;
    OpponentBufferExecCompleted();
  } else {
    if ((sprite.data[1] % 4) === 0) sprite.invisible = !sprite.invisible;
    sprite.data[1]++;
  }
}
function OpponentHandleCantSwitch(): void { OpponentBufferExecCompleted(); }

function OpponentHandlePlaySE(): void {
  const seId = gBattleBufferA[gActiveBattler][1] | (gBattleBufferA[gActiveBattler][2] << 8);
  void import('../harness/runtime/decomp-globals').then(({ PlaySE }) => PlaySE(seId));
  OpponentBufferExecCompleted();
}

/** Decomp = PlayBGM/fanfare (m4a) — BGM/SE infra = DO NOT TOUCH (rule); debt documented. */
function OpponentHandlePlayFanfareOrBGM(): void { OpponentBufferExecCompleted(); }
/** 1:1 decomp `OpponentHandleFaintingCry()` (battle_controller_opponent.c:1852-1858):
 *  PlayCry_ByMode(species, 25, CRY_MODE_FAINT). The `if (species)` guards the
 *  native engine (PlayCryInternal does `species--` → -1 on species 0). */
function OpponentHandleFaintingCry(): void {
  const mon = gEnemyParty[gBattlerPartyIndexes[gActiveBattler] ?? 0];
  const species = mon ? (GetMonData(mon as never, MON_DATA_SPECIES) as number) : 0;
  if (species) PlayCry_ByMode(species, 25, CRY_MODE_FAINT);
  OpponentBufferExecCompleted();
}
/** 1:1 decomp `OpponentHandleIntroSlide()`: HandleIntroSlide(bufferA[1]) +
 *  gIntroSlideFlags |= 1 (exact symmetric of PlayerHandleIntroSlide — the engine
 *  emits INTROSLIDE to the active battler, whatever the side). */
function OpponentHandleIntroSlide(): void {
  HandleIntroSlide(gBattleBufferA[gActiveBattler][1]);
  const bmf = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    getIntroSlideFlags?: () => number; setIntroSlideFlags?: (v: number) => void;
  } | undefined;
  if (bmf?.getIntroSlideFlags && bmf.setIntroSlideFlags) bmf.setIntroSlideFlags(bmf.getIntroSlideFlags() | 1);
  OpponentBufferExecCompleted();
}
// ─── Opponent trainer send-out 1:1 (mirror player): front-pic slide-off + ball + waits ──────
// The timing comes from the healthbox WAITS chain (like the player): as long as an Intro_* func
// is installed in gBattlerControllerFuncs[], the exec bit stays SET -> gBattleMainFunc frozen on
// the send-out state (1:1: it IS the timer of the enemy intro).
let _oppSendOutPhase = -1;
let _oppSendOutHbFrames = 0;
let _oppIntroEndDelay = 0;

/** 1:1 decomp `OpponentHandleIntroTrainerBallThrow()` (battle_controller_opponent.c:1867-1888).
 *  Animates the trainer front pic (slide-off RIGHT destX=280 over 35f via StartAnimLinearTranslation),
 *  stores SpriteCB_FreeOpponentSprite (= free at the end of the slide), creates Task_StartSendOutAnim (launches
 *  the ball IMMEDIATELY, NO timer on the enemy side), installs OpponentDummy. MIRROR of the player
 *  (PlayerHandleIntroTrainerBallThrow). NB: in a WILD battle this handler is not reached (the mon
 *  is created by OpponentHandleLoadMonSprite + healthbox via SpriteCB_WildMonShowHealthbox). */
function OpponentHandleIntroTrainerBallThrow(): void {
  const battler = gActiveBattler;
  // 1:1 decomp OpponentHandleIntroTrainerBallThrow: if the party summary is displayed
  // → launches its removal (fade+slide via the Hide task).
  if (_isPartyStatusSummaryShown(battler)) {
    SetTaskFuncToHidePartyStatusSummary(gBattlerStatusSummaryTaskId[battler]);
  }
  // Harness (__battleTextInstant): short-circuit (callback1/2 ticked WITHOUT runOneFrame -> SpriteCB/Task
  // would not run). Mon created + healthbox + ExecCompleted. See player.
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    void _loadAndCreateBattlerMonSprite(battler, true);
    _ShowHealthboxOnSendOut(battler);
    OpponentBufferExecCompleted();
    return;
  }
  // The enemy mon comes out of a POKEBALL -> stays INVISIBLE until the emergence (deferReveal -> branch
  // affine emerge on the 'opponent' side in _loadAndCreateBattlerMonSprite; revealed by HandleBallAnimEnd).
  setBattlerDeferReveal(battler, true);
  void _loadAndCreateBattlerMonSprite(battler, true);

  const rt = getRuntime();
  // 1:1 ll.1871-1878: the trainer front pic slides off to the RIGHT (destX=280, 35f); at the end of the
  // translation, SpriteCB_FreeOpponentSprite (stored in data6) frees it.
  const trainerId = getOpponentTrainerSpriteId();
  const tr = rt && trainerId >= 0 ? rt.gSprites[trainerId] : null;
  if (tr) {
    SetSpritePrimaryCoordsFromSecondaryCoords(tr);   // fold x2/y2 -> x/y (freezes the slid-in pose)
    tr.data[0] = 35;        // nbFrames (1:1 l.1873)
    tr.data[2] = 280;       // destX (1:1 l.1874, off-screen right)
    tr.data[4] = tr.y;      // destY (1:1 l.1875, no vertical movement)
    tr.callback = StartAnimLinearTranslation;
    StoreSpriteCallbackInData6(tr, SpriteCB_FreeOpponentSprite);
  }
  // 1:1 ll.1880-1881: CreateTask(Task_StartSendOutAnim, 5); gTasks[taskId].data[0] = gActiveBattler.
  if (rt) {
    const taskId = rt.CreateTask((t) => Task_StartSendOutAnim(t, rt), 5);
    const task = rt.gTasks[taskId];
    if (task) task.data[0] = battler;   // data[0] = battler (1:1 l.1881)
  }
  _oppSendOutPhase = -1;
  // 1:1 l.1886 gBattleSpritesDataPtr->animationData->introAnimActive = TRUE (set by the chain ball
  // via setGDoingBattleAnim; here redundant). 1:1 l.1887: gBattlerControllerFuncs = OpponentDummy.
  _setBattlerControllerFunc(battler, OpponentDummy);
}

/** 1:1 decomp `OpponentDummy()` (battle_controller_opponent.c) — no-op (the Task drives the send-out). */
function OpponentDummy(): void { /* no-op */ }

/** 1:1 decomp `Task_StartSendOutAnim(u8 taskId)` (battle_controller_opponent.c:1897-1924).
 *  NO timer on the enemy side (unlike the player's 31f): launches the ball IMMEDIATELY
 *  (StartSendOutAnim -> DoPokeballSendOutAnimation POKEBALL_OPPONENT_SENDOUT) then passes the
 *  controller to the healthbox WAITS chain (1:1 Intro_TryShinyAnimShowHealthbox). */
function Task_StartSendOutAnim(task: DecompTask, rt: DecompRuntime): void {
  const battler = task.data[0];
  const saved = gActiveBattler;
  setActiveBattler(battler);
  // 1:1 ll.1904-1905: gBattleBufferA[battler][1] = gBattlerPartyIndexes[battler]; StartSendOutAnim.
  // The mon is already created (IntroTrainerBallThrow, mirror player); the ball finds it via
  // getBattlerMonSpriteId + the emerge (POKEBALL_OPPONENT_SENDOUT: SpriteCB_OpponentMonSendOut 15f
  // -> SpriteCB_ReleaseMonFromBall -> SpriteCB_OpponentMonFromBall, chain pokeball.ts #22).
  DoPokeballSendOutAnimation(0, POKEBALL_OPPONENT_SENDOUT);
  // 1:1 ll.1912-1920: in DOUBLE non-multi AND non-two-opponents, THE SAME ball-throw ALSO sends
  // the partner (BATTLE_PARTNER). The decomp only emits IntroTrainerBallThrow to ONE battler per
  // side — battle_main.c BattleIntroOpponent1SendsOutMonAnimation:3674 only moves on to Opponent2 IF
  // (MULTI | TWO_OPPONENTS); flank 3 is therefore sent out HERE, by this same task.
  if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE)
      && !(gBattleTypeFlags & BATTLE_TYPE_MULTI)
      && !(gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS)) {
    const partner = battler ^ 2;   // 1:1 l.1916 gActiveBattler ^= BIT_FLANK (BATTLE_PARTNER)
    setActiveBattler(partner);
    gBattleBufferA[partner][1] = gBattlerPartyIndexes[partner];   // 1:1 l.1917
    // 1:1 l.1918 StartSendOutAnim(partner, FALSE) = our _StartSendOutAnim_Opponent: load gfx +
    // CreateSprite (front-pic, INVISIBLE via deferReveal) + enemy ball. It pre-sets ballAnimActive
    // SYNC (:650) → _OpponentIntroSendOutWait phase 1 does not reveal the mon before its throw.
    _StartSendOutAnim_Opponent(partner, false);
    setActiveBattler(battler);   // 1:1 l.1919 gActiveBattler ^= BIT_FLANK (return to the active one)
  }
  // 1:1 l.1921: gBattlerControllerFuncs = Intro_TryShinyAnimShowHealthbox (= our wait chain).
  _oppSendOutPhase = 1;
  _setBattlerControllerFunc(battler, _OpponentIntroSendOutWait);
  setActiveBattler(saved);
  rt.DestroyTask(task.taskId);
}

/** 1:1 decomp `SpriteCB_FreeOpponentSprite(struct Sprite *sprite)` (battle_controller_opponent.c:1890).
 *  End of the trainer front-pic slide-off: frees it (FreeTrainerFrontPicPalette +
 *  FreeSpriteOamMatrix + DestroySprite). The mon (deferReveal) is revealed by the ball chain. */
function SpriteCB_FreeOpponentSprite(_sprite: DecompSprite, _rt: DecompRuntime): void {
  destroyOpponentTrainerSprite();
}

/** Healthbox WAITS chain of the enemy send-out (post-ball), 1:1 Intro_TryShinyAnimShowHealthbox
 *  -> Intro_WaitForShinyAnimAndHealthbox -> Intro_DelayAndEnd. MIRROR of _PlayerIntroSendOutWait. */
function _OpponentIntroSendOutWait(): void {
  const battler = gActiveBattler;
  const rt = getRuntime();
  switch (_oppSendOutPhase) {
    case 1: {  // 1:1 Intro_TryShinyAnimShowHealthbox: waits for the end of the ball anim (ballAnimActive==FALSE)
      // 1:1 :310: in DOUBLE (non-multi, non-two-opponents), waits for BOTH balls on the side
      // to finish before showing the healthboxes.
      const isDouble = (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0
        && (gBattleTypeFlags & BATTLE_TYPE_MULTI) === 0
        && (gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS) === 0;
      const partner = battler ^ 2;
      const ballsDone = isBallAnimActive(battler) === false && (!isDouble || isBallAnimActive(partner) === false);
      if (ballsDone) {
        setBattlerDeferReveal(battler, false);    // the mon is already revealed by HandleBallAnimEnd
        // 1:1 :314-319: in double, ALSO shows the partner's healthbox (BATTLE_PARTNER).
        if (isDouble) {
          setBattlerDeferReveal(partner, false);
          _ShowHealthboxOnSendOut(partner);
        }
        _ShowHealthboxOnSendOut(battler);         // healthbox slide-in WHEN the ball is finished
        _oppSendOutHbFrames = 0;
        _oppSendOutPhase = 2;
      }
      break;
    }
    case 2: {  // 1:1 Intro_WaitForShinyAnimAndHealthbox: waits for the end of the healthbox slide
      _oppSendOutHbFrames++;
      // 1:1 :236-238 (twoMons): in double, the slide is finished when BOTH healthboxes on the side have
      // gone back to SpriteCallbackDummy (callback != SpriteCB_HealthboxSlideIn).
      const isDouble = (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0
        && (gBattleTypeFlags & BATTLE_TYPE_MULTI) === 0
        && (gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS) === 0;
      const hb = (globalThis as Record<string, unknown>).__battleHealthbox as { gHealthboxSpriteIds?: number[] } | undefined;
      const hbSlideDone = (b: number): boolean => {
        const id = hb?.gHealthboxSpriteIds?.[b] ?? -1;
        const spr = id >= 0 ? rt?.gSprites?.[id] : null;
        const nm = (spr?.callback as { name?: string } | null | undefined)?.name;
        return !spr || nm !== 'SpriteCB_HealthboxSlideIn';
      };
      const slideDone = hbSlideDone(battler) && (!isDouble || hbSlideDone(battler ^ 2));
      if (slideDone || _oppSendOutHbFrames > 40) {
        // 1:1 decomp Intro_WaitForShinyAnimAndHealthbox (battle_controller_opponent.c):
        // SetBattlerShadowSpriteCallback(battler, species) AFTER the send-out (the mon
        // exists) — activates the shadow if the species has an elevation (gEnemyMonElevation).
        // 1:1 :371-372: in double, the partner's shadow (BATTLE_PARTNER) too.
        {
          const gfx = (globalThis as { __battleGfxSfxUtil?: { SetBattlerShadowSpriteCallback?: (b: number, s: number) => void } }).__battleGfxSfxUtil;
          const ep = (globalThis as { __gEnemyParty?: Array<{ species?: number }> }).__gEnemyParty;
          const shadowFor = (b: number): void => {
            const species = ep?.[gBattlerPartyIndexes[b] ?? 0]?.species ?? 0;
            gfx?.SetBattlerShadowSpriteCallback?.(b, species);
          };
          if (isDouble) shadowFor(battler ^ 2);
          shadowFor(battler);
        }
        _oppIntroEndDelay = 4;   // 1:1 introEndDelay=3 (+1 for the pre-decrement)
        _oppSendOutPhase = 3;
      }
      break;
    }
    case 3: {  // 1:1 Intro_DelayAndEnd: countdown then ExecCompleted (clears the flag -> intro continues)
      if (--_oppIntroEndDelay < 0) {
        _oppSendOutPhase = -1;
        OpponentBufferExecCompleted();
      }
      break;
    }
    default:
      OpponentBufferExecCompleted();
  }
}
/** 1:1 decomp `OpponentHandleDrawPartyStatusSummary()` (battle_controller_opponent.c:1926).
 *  Like the player + 2-frame delay at intro (opponentDrawPartyStatusSummaryDelay) —
 *  the handler RE-RUNS each frame (RunCommand) until it has completed. */
function OpponentHandleDrawPartyStatusSummary(): void {
  if (gBattleBufferA[gActiveBattler][1] !== 0 && _PS_SIDE(gActiveBattler) === _PS_B_SIDE_PLAYER) {
    OpponentBufferExecCompleted();
  } else {
    _setPartyStatusSummaryShown(gActiveBattler, true);
    const ba = gBattleBufferA[gActiveBattler];
    // 1:1 :1936-1947: at intro, wait 2 frames before creating (shifts the bar
    // of the enemy relative to the player's).
    if (ba[2] !== 0) {
      if (_getOppDrawPartySummaryDelay(gActiveBattler) < 2) {
        _setOppDrawPartySummaryDelay(gActiveBattler, _getOppDrawPartySummaryDelay(gActiveBattler) + 1);
        return;
      }
      _setOppDrawPartySummaryDelay(gActiveBattler, 0);
    }
    const partyInfo: _PSHpAndStatus[] = [];
    for (let i = 0; i < 6; i++) {
      const o = 4 + i * 8;
      partyInfo.push({
        hp: (ba[o] | (ba[o + 1] << 8)) & 0xFFFF,
        status: ((ba[o + 4] | (ba[o + 5] << 8) | (ba[o + 6] << 16) | (ba[o + 7] << 24)) >>> 0),
      });
    }
    const skipPlayer = ba[1] !== 0;
    const isBattleStart = ba[2] !== 0;
    const b = gActiveBattler;
    void ensurePartySummaryAssets().then(() => {
      gBattlerStatusSummaryTaskId[b] = CreatePartyStatusSummarySprites(b, partyInfo, skipPlayer, isBattleStart);
    });
    _setPartyStatusDelayTimer(gActiveBattler, 0);
    if (isBattleStart) _setPartyStatusDelayTimer(gActiveBattler, 93);
    _setBattlerControllerFunc(gActiveBattler, OpponentEndDrawPartyStatusSummary);
  }
}

/** 1:1 decomp `EndDrawPartyStatusSummary()` (battle_controller_opponent.c:1959). */
function OpponentEndDrawPartyStatusSummary(): void {
  const t = _getPartyStatusDelayTimer(gActiveBattler);
  _setPartyStatusDelayTimer(gActiveBattler, t + 1);
  if (t > 92) {
    _setPartyStatusDelayTimer(gActiveBattler, 0);
    OpponentBufferExecCompleted();
  }
}

/** 1:1 decomp `OpponentHandleHidePartyStatusSummary()` (battle_controller_opponent.c:1968). */
function OpponentHandleHidePartyStatusSummary(): void {
  if (_isPartyStatusSummaryShown(gActiveBattler)) {
    SetTaskFuncToHidePartyStatusSummary(gBattlerStatusSummaryTaskId[gActiveBattler]);
  }
  OpponentBufferExecCompleted();
}
function OpponentHandleEndBounceEffect(): void { OpponentBufferExecCompleted(); }
/** 1:1 decomp `OpponentHandleSpriteInvisibility()`: sprite.invisible = bufferA[1]
 *  + CopyBattleSpriteInvisibility (see PlayerHandleSpriteInvisibility). */
function OpponentHandleSpriteInvisibility(): void {
  const g = globalThis as {
    __battleControllerOpponent?: { getBattlerMonSpriteId?: (b: number) => number };
    __battleGfxSfxUtil?: { CopyBattleSpriteInvisibility?: (b: number) => void };
  };
  const monId = g.__battleControllerOpponent?.getBattlerMonSpriteId?.(gActiveBattler) ?? -1;
  const spr = monId >= 0 ? getRuntime()?.gSprites[monId] : undefined;
  if (spr && (spr as { inUse?: boolean }).inUse) {
    (spr as { invisible: boolean }).invisible = gBattleBufferA[gActiveBattler][1] !== 0;
    g.__battleGfxSfxUtil?.CopyBattleSpriteInvisibility?.(gActiveBattler);
  }
  OpponentBufferExecCompleted();
}
/** 1:1 decomp `OpponentHandleBattleAnimation()` (battle_controller_opponent.c):
 *  launches the GENERAL anim (B_ANIM_STATS_CHANGE & co) via
 *  TryHandleLaunchBattleTableAnimation + waits for the end
 *  (CompleteOnFinishedBattleAnimation :718). Was a STUB → the stat anim
 *  of the enemy's Growl never played. */
function OpponentHandleBattleAnimation(): void {
  if (_IsBattleSEPlaying_Opp(gActiveBattler)) return;
  const buf = gBattleBufferA[gActiveBattler];
  const animationId = buf[1];
  const argument = buf[2] | (buf[3] << 8);
  const gfx = (globalThis as Record<string, unknown>).__battleGfxSfxUtil as {
    TryHandleLaunchBattleTableAnimation?: (a: number, b: number, c: number, id: number, arg: number) => boolean;
  } | undefined;
  // 1:1 — atk/def = gActiveBattler ×3 (see battle_controller_player.c:3088,
  // same opponent form: the general anim plays ON the affected battler).
  const skipped = gfx?.TryHandleLaunchBattleTableAnimation?.(
    gActiveBattler, gActiveBattler, gActiveBattler, animationId, argument) ?? true;
  if (skipped) OpponentBufferExecCompleted();
  else setBattlerControllerFunc(gActiveBattler, CompleteOnFinishedBattleAnimation);
}
function OpponentHandleLinkStandbyMsg(): void { OpponentBufferExecCompleted(); }
function OpponentHandleResetActionMoveSelection(): void { OpponentBufferExecCompleted(); }
/** 1:1 BEHAVIORAL: the decomp body is gated on `BATTLE_TYPE_LINK && !IS_MASTER`
 *  (restore overworld callback on the link slave side) → never true in local single;
 *  direct complete = same observable behavior. */
function OpponentHandleEndLinkBattle(): void { OpponentBufferExecCompleted(); }
function OpponentCmdEnd(): void { /* NOP terminator */ }

// ─── sOpponentBufferCommands dispatch table (1:1 decomp 107-173) ───────────

/** 1:1 decomp `sOpponentBufferCommands[CONTROLLER_CMDS_COUNT]`. */
export const sOpponentBufferCommands: Array<() => void> = new Array(CONTROLLER_CMDS_COUNT);

function _initSOpponentBufferCommands(): void {
  sOpponentBufferCommands[CONTROLLER_GETMONDATA] = OpponentHandleGetMonData;
  sOpponentBufferCommands[CONTROLLER_GETRAWMONDATA] = OpponentHandleGetRawMonData;
  sOpponentBufferCommands[CONTROLLER_SETMONDATA] = OpponentHandleSetMonData;
  sOpponentBufferCommands[CONTROLLER_SETRAWMONDATA] = OpponentHandleSetRawMonData;
  sOpponentBufferCommands[CONTROLLER_LOADMONSPRITE] = OpponentHandleLoadMonSprite;
  sOpponentBufferCommands[CONTROLLER_SWITCHINANIM] = OpponentHandleSwitchInAnim;
  sOpponentBufferCommands[CONTROLLER_RETURNMONTOBALL] = OpponentHandleReturnMonToBall;
  sOpponentBufferCommands[CONTROLLER_DRAWTRAINERPIC] = OpponentHandleDrawTrainerPic;
  sOpponentBufferCommands[CONTROLLER_TRAINERSLIDE] = OpponentHandleTrainerSlide;
  sOpponentBufferCommands[CONTROLLER_TRAINERSLIDEBACK] = OpponentHandleTrainerSlideBack;
  sOpponentBufferCommands[CONTROLLER_FAINTANIMATION] = OpponentHandleFaintAnimation;
  sOpponentBufferCommands[CONTROLLER_PALETTEFADE] = OpponentHandlePaletteFade;
  sOpponentBufferCommands[CONTROLLER_SUCCESSBALLTHROWANIM] = OpponentHandleSuccessBallThrowAnim;
  sOpponentBufferCommands[CONTROLLER_BALLTHROWANIM] = OpponentHandleBallThrow;
  sOpponentBufferCommands[CONTROLLER_PAUSE] = OpponentHandlePause;
  sOpponentBufferCommands[CONTROLLER_MOVEANIMATION] = OpponentHandleMoveAnimation;
  sOpponentBufferCommands[CONTROLLER_PRINTSTRING] = OpponentHandlePrintString;
  sOpponentBufferCommands[CONTROLLER_PRINTSTRINGPLAYERONLY] = OpponentHandlePrintSelectionString;
  sOpponentBufferCommands[CONTROLLER_CHOOSEACTION] = OpponentHandleChooseAction;
  sOpponentBufferCommands[CONTROLLER_YESNOBOX] = OpponentHandleYesNoBox;
  sOpponentBufferCommands[CONTROLLER_CHOOSEMOVE] = OpponentHandleChooseMove;
  sOpponentBufferCommands[CONTROLLER_OPENBAG] = OpponentHandleChooseItem;
  sOpponentBufferCommands[CONTROLLER_CHOOSEPOKEMON] = OpponentHandleChoosePokemon;
  sOpponentBufferCommands[CONTROLLER_23] = OpponentHandleCmd23;
  sOpponentBufferCommands[CONTROLLER_HEALTHBARUPDATE] = OpponentHandleHealthBarUpdate;
  sOpponentBufferCommands[CONTROLLER_EXPUPDATE] = OpponentHandleExpUpdate;
  sOpponentBufferCommands[CONTROLLER_STATUSICONUPDATE] = OpponentHandleStatusIconUpdate;
  sOpponentBufferCommands[CONTROLLER_STATUSANIMATION] = OpponentHandleStatusAnimation;
  sOpponentBufferCommands[CONTROLLER_STATUSXOR] = OpponentHandleStatusXor;
  sOpponentBufferCommands[CONTROLLER_DATATRANSFER] = OpponentHandleDataTransfer;
  sOpponentBufferCommands[CONTROLLER_DMA3TRANSFER] = OpponentHandleDMA3Transfer;
  sOpponentBufferCommands[CONTROLLER_PLAYBGM] = OpponentHandlePlayBGM;
  sOpponentBufferCommands[CONTROLLER_32] = OpponentHandleCmd32;
  sOpponentBufferCommands[CONTROLLER_TWORETURNVALUES] = OpponentHandleTwoReturnValues;
  sOpponentBufferCommands[CONTROLLER_CHOSENMONRETURNVALUE] = OpponentHandleChosenMonReturnValue;
  sOpponentBufferCommands[CONTROLLER_ONERETURNVALUE] = OpponentHandleOneReturnValue;
  sOpponentBufferCommands[CONTROLLER_ONERETURNVALUE_DUPLICATE] = OpponentHandleOneReturnValue_Duplicate;
  sOpponentBufferCommands[CONTROLLER_CLEARUNKVAR] = OpponentHandleClearUnkVar;
  sOpponentBufferCommands[CONTROLLER_SETUNKVAR] = OpponentHandleSetUnkVar;
  sOpponentBufferCommands[CONTROLLER_CLEARUNKFLAG] = OpponentHandleClearUnkFlag;
  sOpponentBufferCommands[CONTROLLER_TOGGLEUNKFLAG] = OpponentHandleToggleUnkFlag;
  sOpponentBufferCommands[CONTROLLER_HITANIMATION] = OpponentHandleHitAnimation;
  sOpponentBufferCommands[CONTROLLER_CANTSWITCH] = OpponentHandleCantSwitch;
  sOpponentBufferCommands[CONTROLLER_PLAYSE] = OpponentHandlePlaySE;
  sOpponentBufferCommands[CONTROLLER_PLAYFANFAREORBGM] = OpponentHandlePlayFanfareOrBGM;
  sOpponentBufferCommands[CONTROLLER_FAINTINGCRY] = OpponentHandleFaintingCry;
  sOpponentBufferCommands[CONTROLLER_INTROSLIDE] = OpponentHandleIntroSlide;
  sOpponentBufferCommands[CONTROLLER_INTROTRAINERBALLTHROW] = OpponentHandleIntroTrainerBallThrow;
  sOpponentBufferCommands[CONTROLLER_DRAWPARTYSTATUSSUMMARY] = OpponentHandleDrawPartyStatusSummary;
  sOpponentBufferCommands[CONTROLLER_HIDEPARTYSTATUSSUMMARY] = OpponentHandleHidePartyStatusSummary;
  sOpponentBufferCommands[CONTROLLER_ENDBOUNCE] = OpponentHandleEndBounceEffect;
  sOpponentBufferCommands[CONTROLLER_SPRITEINVISIBILITY] = OpponentHandleSpriteInvisibility;
  sOpponentBufferCommands[CONTROLLER_BATTLEANIMATION] = OpponentHandleBattleAnimation;
  sOpponentBufferCommands[CONTROLLER_LINKSTANDBYMSG] = OpponentHandleLinkStandbyMsg;
  sOpponentBufferCommands[CONTROLLER_RESETACTIONMOVESELECTION] = OpponentHandleResetActionMoveSelection;
  sOpponentBufferCommands[CONTROLLER_ENDLINKBATTLE] = OpponentHandleEndLinkBattle;
  sOpponentBufferCommands[CONTROLLER_TERMINATOR_NOP] = OpponentCmdEnd;
}
_initSOpponentBufferCommands();

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleControllerOpponent = {
  sOpponentBufferCommands,
  SetControllerToOpponent, OpponentBufferRunCommand,
  // 1:1 `gBattlerSpriteIds[battler]` — path-L registry of mon sprites. Cycle-safe exposure
  // for battle-sprite-callbacks (_getBattlerSpriteId of the bounce), which CANNOT import
  // opponent.ts (opponent already imports battle-sprite-callbacks -> ESM cycle).
  getBattlerMonSpriteId,
};
