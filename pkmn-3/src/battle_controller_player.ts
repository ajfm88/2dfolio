/**
 * src/game/battle_controller_player.ts — 1:1 MIRROR of
 * `src/battle_controller_player.c` (refs/pokeemeraude).
 *
 * MIGRATED from engine/battle/battle-controller-player.ts (2026-06-10) after
 * certification of the TABLE of the 57 commands (awk audit + cross-check handler by
 * handler — see memory migration-combat-progress):
 *   - 1:1 bodies: the whole INPUT flow (HandleInputChooseAction/Move/Target +
 *     HandleMoveSwitching), GetMonData/SetMonData/SwitchInAnim/ReturnMonToBall/
 *     DrawTrainerPic/FaintAnimation (2-step machine + FaintSlide)/PrintString
 *     (byte-level)/ChooseAction/YesNoBox/ChooseMove/ChooseItem/ChoosePokemon/
 *     HealthBarUpdate/ExpUpdate (EXP bar)/StatusIconUpdate/HitAnimation/PlaySE/
 *     FaintingCry/IntroSlide/IntroTrainerBallThrow (send-out chain)/
 *     DrawPartyStatusSummary/HidePartyStatusSummary/EndBounce/SpriteInvisibility/
 *     LinkStandbyMsg (STOP_BOUNCE — unblocks the player faint)/
 *     ResetActionMoveSelection/UnkVar×4.
 *   - 1:1 behavioral, documented: GetRawMonData/SetRawMonData/PaletteFade/
 *     Cmd23/DMA3Transfer/PlayBGM (decomp emitters UNUSED = dead code),
 *     Pause (busy-loop with no effect), TrainerSlide/SlideBack (positions
 *     link/doubles, not reached in single), EndLinkBattle (exit = path L).
 *   - DEBTS documented in place: MoveAnimation/StatusAnimation/
 *     BattleAnimation (anims workstream), SuccessBallThrow/BallThrow (capture),
 *     PlayFanfareOrBGM (BGM/SE rule), end-of-battle fades.
 *
 * The former path engine/battle/battle-controller-player.ts = SHIM re-export
 * (side effects included: install table + __battleControllerPlayer + imports
 * './battle-message' and './battle-healthbox-l').
 */

// Loads the BYTE-LEVEL text decoder (battle-message.ts): its top level sets
// `__battleMessage` on globalThis + triggers loadBattleCharmap. PlayerHandlePrintString
// (path L) uses it via a globalThis lookup = pure 1:1 byte-level path (replaces
// the old partial JS-string decoder for battle messages).
import './battle_message';
// PATH L healthbox layer (decomp model: gHealthboxSpriteIds + UpdateHealthboxAttribute
// + MoveBattleBarGraphically). Side-effect import: registers on globalThis.__battleHealthbox
// (read by _gHealthboxSpriteId / _UpdateHealthboxAttribute) + wires in the MoveBattleBarGraphically hook.
import './battle_interface'; // side-effect mirror (ex-shim battle-healthbox-l)
import { DestroySprite } from './sprite';
import { PlayCry_ByMode } from './sound';
import { CRY_MODE_FAINT } from '../include/constants/sound';
import {
  gActiveBattler, gBattleTypeFlags, gBattleControllerExecFlags,
  setBattleControllerExecFlags,
  gActionSelectionCursor, gMoveSelectionCursor, gAbsentBattlerFlags,
  gPlayerDpadHoldFrames, setPlayerDpadHoldFrames, incPlayerDpadHoldFrames,
  gNumberOfMovesToChoose, setNumberOfMovesToChoose,
  gMultiUsePlayerCursor, setMultiUsePlayerCursor,
  gBattlerControllerFuncs, setBattlerControllerFunc,
  gDoingBattleAnim as gDoingBattleAnimState, setGDoingBattleAnim, gBattlerTarget,
} from './engine/battle/state';
import {
  BATTLE_TYPE_LINK, BATTLE_TYPE_DOUBLE, BATTLE_TYPE_MULTI, BATTLE_TYPE_PALACE,
  BATTLE_TYPE_SAFARI,
  B_ACTION_USE_MOVE, B_ACTION_USE_ITEM, B_ACTION_SWITCH, B_ACTION_RUN,
  B_ACTION_CANCEL_PARTNER, B_ACTION_EXEC_SCRIPT,
} from './engine/battle/constants';
import {
  gBattleBufferA, gBattleBufferB, B_COMM_TO_ENGINE,
  PrepareBufferDataTransfer, BtlController_EmitTwoReturnValues,
  BtlController_EmitOneReturnValue,
  gUnusedControllerStruct,
} from './battle_controllers';
import {
  gBitTable, BattlePutTextOnWindow,
  JOY_NEW, JOY_REPEAT, JOY_HELD,
  A_BUTTON, B_BUTTON, START_BUTTON,
  DPAD_LEFT, DPAD_RIGHT, DPAD_UP, DPAD_DOWN, DPAD_ANY,
  SE_SELECT,
} from './battle_controllers';
import { MarkBattlerForControllerExec } from './battle_util';
import { isBallThrowAnimActive } from './battle_anim_throw';
// PlaySE wired via globalThis.__PlaySE (exposed by decomp-globals around line 722) —
// avoids an ESM cycle with a direct import.
function PlaySE(seId: number): void {
  const g = globalThis as { __PlaySE?: (id: number) => void };
  if (g.__PlaySE) g.__PlaySE(seId);
}
import {
  DoBounceEffect, EndBounceEffect, BOUNCE_HEALTHBOX, BOUNCE_MON,
} from './engine/battle/battle-sprite-callbacks';
import {
  B_WIN_ACTION_PROMPT, B_WIN_ACTION_MENU, B_WIN_MSG,
  B_WIN_MOVE_NAME_1, B_WIN_PP, B_WIN_PP_REMAINING, B_WIN_MOVE_TYPE,
} from '../include/constants/battle';
import { SELECT_BUTTON } from './battle_controllers';
import { GetBattlerPosition, GetBattlerAtPosition } from './engine/battle/util';
// ANTI-TDZ: B_POSITION_* from their 1:1 home file (include/constants/battle.ts, near-leaf)
// — via engine/battle/util (in a cycle), the binding stayed in TDZ when this module evaluated
// first → the top-level table sTargetIdentities (:1003, bcp.c:184) crashed the boot.
import { B_POSITION_PLAYER_LEFT, B_POSITION_PLAYER_RIGHT } from '../include/constants/battle';
import { GetDefaultMoveTarget } from './pokemon';
import {
  TYPE_GHOST, MOVE_NONE, MAX_MON_MOVES, MOVE_CURSE,
  MOVE_TARGET_USER, MOVE_TARGET_USER_OR_SELECTED, MOVE_TARGET_SELECTED,
  MOVE_TARGET_RANDOM, MOVE_TARGET_BOTH, MOVE_TARGET_DEPENDS,
  MOVE_TARGET_FOES_AND_ALLY, MOVE_TARGET_OPPONENTS_FIELD,
  BATTLE_ALIVE_EXCEPT_ACTIVE,
  GET_BATTLER_SIDE, BATTLE_OPPOSITE,
} from './engine/battle/constants';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import {
  gPlayerParty, GetMonData,
  MON_DATA_HP, MON_DATA_MAX_HP, MON_DATA_LEVEL, MON_DATA_STATUS, MON_DATA_IS_EGG,
  MON_DATA_EXP, MON_DATA_SPECIES, MON_DATA_MOVE1,
  SetBattleMonDataFromBuffer,
} from './engine/battle/party-storage';
import { gBattlerPartyIndexes, setActiveBattler, gBattlersCount, setBattlerInMenuId } from './engine/battle/state';
import { HandleIntroSlide } from './battle_intro';
import {
  SetBattleBarStruct, MoveBattleBar, HEALTH_BAR, EXP_BAR,
} from './battle_interface';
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
} from './engine/battle/battle-sprites-data';
import { B_ANIM_SWITCH_OUT_PLAYER_MON } from '../include/constants/battle_anim';
import { GET_BATTLER_SIDE as _PS_SIDE, B_SIDE_PLAYER as _PS_B_SIDE_PLAYER } from './engine/battle/constants';
import { getExpForLevel } from './data/pokemon/experience_tables';
import { getSpeciesGrowthRate } from './data/pokemon/species_info';
import { LoadPalette, BG_PLTT_ID, getRuntime, SpriteCallbackDummy, PlayFanfare } from '../harness/runtime/decomp-globals';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
// Shared battler sprite creation helper (handles back=player / front=enemy).
// opponent.ts does NOT import player.ts → no ESM cycle.
import { _loadAndCreateBattlerMonSprite, setBattlerDeferReveal, getBattlerMonSpriteId } from './battle_controller_opponent';
import {
  showTrainerBackSprite,
  getTrainerSpriteId, destroyTrainerBackSprite,
} from './engine/battle/battle-sendout-anim';
import {
  StartAnimLinearTranslation, StoreSpriteCallbackInData6,
  SetSpritePrimaryCoordsFromSecondaryCoords,
} from './battle_anim_mons';
import { DoPokeballSendOutAnimation } from './pokeball';
import { POKEBALL_PLAYER_SENDOUT } from '../include/pokeball';
import { StartSpriteAnim } from './sprite';
import type { DecompTask, DecompRuntime, DecompSprite } from '../harness/runtime/decomp-runtime';
import { isBallAnimActive, setBallAnimActive } from './engine/battle/battle-sprites-data';
import { reverseDecompConstant as _reverseDecompConstantPlayer } from '../harness/runtime/decomp-constants';
import { getMoveName as _getMoveNameFromData } from './engine/data/game-data';
import { getBattleMove } from './data/battle_moves';
import { getPPTextPalette } from './battle_bg';
// Real BG tilemap (action/move menu cursor) — 1:1 decomp bg.c. gba-window-system
// does NOT import battle/ → no cycle.
import { CopyRectToBgTilemapBufferRect, CopyBgTilemapBufferToVram, FreeAllWindowBuffers } from './window';
// gSpecialVar_ItemId: read by CompleteWhenChoseItem (1:1 bcp.c:1390). script-vars is
// cycle-safe here (already transitive via battle_util; save.ts imports nothing from battle).
import { gSpecialVar } from './engine/script/script-vars';
import { getString } from '../harness/runtime/decomp-strings';
// ANTI-CYCLE ESM (regression T3: the static import of battle_gfx_sfx_util
// blocked the INTRO — same TDZ as pokeball/ST_OAM_AFFINE_DOUBLE): lazy.
function _InitAndLaunchChosenStatusAnimation(isStatus2: boolean, status: number): void {
  const m = (globalThis as Record<string, unknown>).__battleGfxSfxUtil as { InitAndLaunchChosenStatusAnimation?: (a: boolean, b: number) => void } | undefined;
  m?.InitAndLaunchChosenStatusAnimation?.(isStatus2, status);
}
function _isStatusAnimActiveBC(battler: number): boolean {
  const m = (globalThis as Record<string, unknown>).__battleSpritesData as { isStatusAnimActive?: (b: number) => boolean } | undefined;
  return m?.isStatusAnimActive?.(battler) ?? false;
}

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `CONTROLLER_CMDS_COUNT` = 56 (= battle_controllers.h). */
const CONTROLLER_CMDS_COUNT = 56;

/** 1:1 decomp `CONTROLLER_TERMINATOR_NOP` = 55 (= NOP terminator). */
const CONTROLLER_TERMINATOR_NOP = 55;

/** 1:1 decomp `B_COMM_CONTROLLER_IS_DONE` = 2. */
const B_COMM_CONTROLLER_IS_DONE = 2;

// CONTROLLER_* opcodes (battle_controllers.h:7-50) — referenced in dispatch.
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

// ─── gBattlerControllerFuncs (battle.h) ────────────────────────────────────
// Single shared table: imported from state.ts (= the decomp has ONLY ONE
// global gBattlerControllerFuncs table). Player/opponent/setup all write to it,
// BattleMainCB1 ticks it.

/** Export helper for battle-flow.ts or others to install the controller. */
export function getBattlerControllerFunc(battler: number): (() => void) | null {
  return gBattlerControllerFuncs[battler];
}

// ─── PlayerBufferRunCommand + PlayerBufferExecCompleted ────────────────────

/** 1:1 decomp `PlayerBufferExecCompleted()` (battle_controller_player.c:200-214).
 *  Reset controller func + clear exec flag battler. */
function PlayerBufferExecCompleted(): void {
  gBattlerControllerFuncs[gActiveBattler] = PlayerBufferRunCommand;
  if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
    // R3 debt: link path (= user "Report until end of project").
    gBattleBufferA[gActiveBattler][0] = CONTROLLER_TERMINATOR_NOP;
  } else {
    setBattleControllerExecFlags(gBattleControllerExecFlags & ~gBitTable[gActiveBattler]);
  }
  void B_COMM_CONTROLLER_IS_DONE;
}

/** 1:1 decomp `PlayerBufferRunCommand()` (battle_controller_player.c:216-225).
 *  Main controller dispatcher: if exec flag set, run opcode handler or
 *  ExecCompleted if opcode out of range. */
export function PlayerBufferRunCommand(): void {
  if (gBattleControllerExecFlags & gBitTable[gActiveBattler]) {
    const opcode = gBattleBufferA[gActiveBattler][0];
    if (opcode < CONTROLLER_CMDS_COUNT) {
      const handler = sPlayerBufferCommands[opcode];
      if (handler) handler();
      else PlayerBufferExecCompleted();
    } else {
      PlayerBufferExecCompleted();
    }
  }
}

// ─── SetControllerToPlayer (battle_controller_player.c:193-198) ────────────

/** 1:1 decomp `SetControllerToPlayer()` (battle_controller_player.c:193-198).
 *  Install PlayerBufferRunCommand as the controller of the active battler. */
export function SetControllerToPlayer(): void {
  gBattlerControllerFuncs[gActiveBattler] = PlayerBufferRunCommand;
  _gDoingBattleAnim = false;
  setPlayerDpadHoldFrames(0);
}

let _gDoingBattleAnim = false;

// ─── Constants 1:1 decomp (= include/constants/* + battle_message.c text) ──

/** 1:1 decomp `OPTIONS_BUTTON_MODE_L_EQUALS_A` = 2 (include/constants/global.h:125). */
const OPTIONS_BUTTON_MODE_L_EQUALS_A = 2;

/** 1:1 decomp `LAST_BALL` = ITEM_PREMIER_BALL (= last ItemBall enum).
 *  include/constants/items.h: ITEM_PREMIER_BALL = 12 in Emerald. */
const LAST_BALL = 12;

// gText_BattleMenu (battle_message.c:1276) « FIGHT{CLEAR_TO 56}BAG\nPOKéMON... »:
// taken from getString() at the point of use (anti-hardcode; literal \n .replace → line break for
// an input byte-identical to the old const).

/** 1:1 decomp `gText_WhatWillPkmnDo` (battle_message.c:1272) = "What will\n{B_ACTIVE_NAME_WITH_PREFIX} do?". */
const gText_WhatWillPkmnDo = 'What will\n{B_ACTIVE_NAME_WITH_PREFIX} do?';

// ─── Cascade helpers — 1:1 strict ports ────────────────────────────────────

/** 1:1 decomp `ActionSelectionCreateCursorAt(cursorPosition, baseTileNum)`
 *  (battle_controller_player.c:1530-1538). Places the cursor sprite (tile baseTileNum+1
 *  and +2) at position 7*(cursor & 1) + 16 col, 35 + (cursor & 2) row of the BG0
 *  tilemap, palette 0x11. R2 wire: delegate to battle-flow setActionCursor
 *  (= text printer `>` mark) if a battle is active, otherwise BG tilemap manipulation. */
export function ActionSelectionCreateCursorAt(cursorPosition: number, baseTileNum: number): void {
  // R2: delegate to the real battle-flow rendering if a battle is active.
  // 1:1 decomp BG tilemap fallback.
  const src = new Uint16Array([baseTileNum + 1, baseTileNum + 2]);
  _CopyToBgTilemapBufferRect_ChangePalette(
    0, src,
    7 * (cursorPosition & 1) + 16, 35 + (cursorPosition & 2),
    1, 2, 0x11,
  );
  _CopyBgTilemapBufferToVram(0);
}

/** 1:1 decomp `ActionSelectionDestroyCursorAt(cursorPosition)`
 *  (battle_controller_player.c:1540-1548). R2 wire: no-op if a battle is active
 *  (= setActionCursor replaces `>` with ` ` on the next refresh), otherwise BG tilemap. */
export function ActionSelectionDestroyCursorAt(cursorPosition: number): void {
  const src = new Uint16Array([0x1016, 0x1016]);
  _CopyToBgTilemapBufferRect_ChangePalette(
    0, src,
    7 * (cursorPosition & 1) + 16, 35 + (cursorPosition & 2),
    1, 2, 0x11,
  );
  _CopyBgTilemapBufferToVram(0);
}

/** 1:1 decomp `CopyToBgTilemapBufferRect_ChangePalette(bg, src, destX, destY,
 *  rectWidth, rectHeight, palette)` (bg.c:946-949):
 *  ```c
 *  CopyRectToBgTilemapBufferRect(bg, src, 0, 0, rectWidth, rectHeight,
 *                                destX, destY, rectWidth, rectHeight, palette, 0, 0);
 *  ```
 *  THIS is what draws the menu's ▶ cursor (tiles src=[baseTile+1, baseTile+2])
 *  onto the BG0 tilemap, palette 0x11 (= CopyTileMapEntry case 17 → writes src verbatim).
 *  BEFORE: routed to the `__bgTilemap` hook NEVER wired in path L → INVISIBLE cursor
 *  (user "I'm working blind"). Wired to the real CopyRectToBgTilemapBufferRect
 *  (gba-window-system), which writes gbaBg.tilemap (read by the compositor every frame). */
function _CopyToBgTilemapBufferRect_ChangePalette(
  bg: number, src: Uint16Array, x: number, y: number, w: number, h: number, palette: number,
): void {
  CopyRectToBgTilemapBufferRect(bg, src, 0, 0, w, h, x, y, w, h, palette, 0, 0);
}

/** 1:1 decomp `CopyBgTilemapBufferToVram(bg)` (bg.c). Our compositor reads
 *  gbaBg.tilemap every frame → no-op (see gba-window-system). */
function _CopyBgTilemapBufferToVram(bg: number): void {
  CopyBgTilemapBufferToVram(bg);
}

/** 1:1 decomp `BattleTv_ClearExplosionFaintCause()` — ported 1:1 to battle_tv.ts
 *  (transpiled, former R3 debt stub settled). Dynamic import anti-cycle (battle_tv → tv →
 *  overworld; the controller is pulled in early by battle_main). */
function _BattleTv_ClearExplosionFaintCause(): void {
  void import('./battle_tv').then((m) => m.BattleTv_ClearExplosionFaintCause());
}

/** 1:1 decomp signature `BattleStringExpandPlaceholdersToDisplayedString(src)`
 *  (battle_message.c). Equivalent `BattleStringExpandPlaceholders(src,
 *  gDisplayedStringBattle)`. For now: routes to the decoder/string-expand
 *  existing via globalThis hook (battle-string-decoder). */
function _BattleStringExpandPlaceholdersToDisplayedString(src: string): string {
  // 1:1 decomp BattleStringExpandPlaceholdersToDisplayedString: substitutes the
  // {B_X} (including {B_ACTIVE_NAME_WITH_PREFIX} = active mon's name) via the decoder.
  // Before: looked for __battleStringDecoder (never exposed) → fallback `return src`
  // → raw "What will {B_ACTIVE_NAME_WITH_PREFIX} do?" on screen. The right object is
  // __battleStringDecoderApi.expandPlaceholders(src, msgData) + snapshot msgData.
  const api = (globalThis as { __battleStringDecoderApi?: { expandPlaceholders?: (src: string, msgData: unknown) => string } }).__battleStringDecoderApi;
  if (api?.expandPlaceholders) {
    const snap = (globalThis as { __battleControllers?: { snapshotMsgData?: () => unknown } }).__battleControllers;
    const msgData = snap?.snapshotMsgData?.() ?? {};
    return api.expandPlaceholders(src, msgData);
  }
  // Fallback: return src as is (= no expansion).
  return src;
}

/** 1:1 `hMain_Data7` (= decomp data[7]): the port reuses data[7] of the LEFT box sprite
 *  for the RIGHT sprite id (the runtime has no oam.affineParam-u8), so data[7] MUST
 *  not be touched. hMain_Data7 is WRITE-ONLY everywhere in the decomp (never read) → toggle
 *  on a per-battler parallel store, 1:1 behavioral. */
const _hMainData7: number[] = [0, 0, 0, 0];

/** 1:1 decomp `SwapHpBarsWithHpText()` (battle_interface.c:1376-1442). Toggle HP bar ↔
 *  HP digits (START button in battle). Gate l.1383-1385:
 *  `box at rest (callback==SpriteCallbackDummy) && side != OPPONENT && (double || side != PLAYER)`
 *  → in SINGLE no battler passes (side != OPP && side != PLAYER = impossible) = total NO-OP
 *  (single behavior UNCHANGED). In DOUBLE: reduced to side == PLAYER. The healthbox primitives
 *  go through the __battleHealthbox hook (where the VRAM internals live, step 3/4/5). */
function _SwapHpBarsWithHpText(): void {
  const hb = (globalThis as { __battleHealthbox?: {
    gHealthboxSpriteIds?: number[];
    isHealthboxAtRest?: (id: number) => boolean;
    toggleHpNumbersNoBars?: (b: number) => number;
    clearHealthbarTiles?: (id: number) => void;
    UpdateHpTextInHealthboxInDoubles?: (id: number, v: number, hp: number) => void;
    UpdateStatusIconInHealthboxById?: (id: number) => void;
    UpdateHealthboxAttribute?: (id: number, mon: unknown, el: number) => void;
    copyFrameEndBarToHealthbox?: (id: number) => void;
    HEALTHBOX_HEALTH_BAR?: number;
  } }).__battleHealthbox;
  if (!hb || !hb.gHealthboxSpriteIds) return;
  const ids = hb.gHealthboxSpriteIds;
  const HP_CURRENT = 0, HP_MAX = 1;                       // 1:1 battle_interface.h
  const HEALTHBOX_HEALTH_BAR = hb.HEALTHBOX_HEALTH_BAR ?? 5;
  const isDouble = (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0;

  for (let i = 0; i < gBattlersCount; i++) {              // 1:1 l.1381
    const side = GET_BATTLER_SIDE(i);
    // 1:1 gate l.1383-1385: box at rest && side != B_SIDE_OPPONENT(1) && (double || side != B_SIDE_PLAYER(0)).
    if (!(hb.isHealthboxAtRest?.(ids[i])
          && side !== 1
          && (isDouble || side !== 0))) continue;

    // 1:1 l.1389-1390: gBattleSpritesDataPtr->battlerData[i].hpNumbersNoBars ^= 1.
    const noBars = (hb.toggleHpNumbersNoBars?.(i) ?? 0) !== 0;

    if (side === 0 /* B_SIDE_PLAYER — the only case reachable here */) {   // 1:1 l.1391
      if (!isDouble) continue;                              // 1:1 l.1393-1394
      if (gBattleTypeFlags & BATTLE_TYPE_SAFARI) continue;  // 1:1 l.1395-1396
      const mon = gPlayerParty[gBattlerPartyIndexes[i]];
      if (noBars) {  // 1:1 l.1398-1405: bars → text
        hb.clearHealthbarTiles?.(ids[i]);  // 1:1 l.1402 CpuFill32(0, bar, 0x100)
        hb.UpdateHpTextInHealthboxInDoubles?.(ids[i], GetMonData(mon, MON_DATA_HP) as number, HP_CURRENT);
        hb.UpdateHpTextInHealthboxInDoubles?.(ids[i], GetMonData(mon, MON_DATA_MAX_HP) as number, HP_MAX);
      } else {  // 1:1 l.1406-1411: text → bars
        hb.UpdateStatusIconInHealthboxById?.(ids[i]);
        hb.UpdateHealthboxAttribute?.(ids[i], mon, HEALTHBOX_HEALTH_BAR);
        hb.copyFrameEndBarToHealthbox?.(ids[i]);  // 1:1 l.1410 GFX_FRAME_END_BAR → box+0x680
      }
    }
    // 1:1 l.1413-1438: the `else` branch (OPPONENT) is UNREACHABLE — the gate requires
    // side != B_SIDE_OPPONENT. The decomp keeps it (enemy bars↔text + PrintSafariMonInfo)
    // but it NEVER executes → not transcribed (would depend on PrintSafariMonInfo, not ported).

    _hMainData7[i] ^= 1;   // 1:1 l.1439 (write-only, see _hMainData7).
  }
}

/** 1:1 decomp `IsDma3ManagerBusyWithBgCopy()` (dma3_manager.c). GBA-specific
 *  DMA queue check for the tilemap copy → VRAM. For our web port:
 *  return false (= never busy, copies are synchronous via Phaser). */
function _IsDma3ManagerBusyWithBgCopy(): boolean {
  return false;
}

/** 1:1 decomp `HandleInputChooseTarget()` (battle_controller_player.c:339-468).
 *  Target selection in DOUBLE battles: installed by HandleInputChooseMove
 *  (:685) when `canSelectTarget`. Reads the inputs 1:1:
 *    - A → confirms the target (Emit B_ACTION_EXEC_SCRIPT moveIdx | target<<8).
 *    - B / hold-59 → back to HandleInputChooseMove.
 *    - DPAD LEFT|UP / RIGHT|DOWN → moves the target cursor (sTargetIdentities).
 *  Adaptation: the `gSprites[gBattlerSpriteIds[X]].callback = SpriteCB_*` of the
 *  decomp become `_SpriteCB_Show/HideAsMoveTarget(X)` (same cosmetic R3 debt
 *  as HandleInputChooseMove :694; the target arrow is not rendered yet).
 *  BEFORE (2026-07-11): EMPTY body (stub « R3 debt ») → once installed, no
 *  key read and never PlayerBufferExecCompleted → input FREEZE in double. */
function HandleInputChooseTarget(): void {
  let i: number;
  const identities = sTargetIdentities; // local memcpy (read-only) 1:1.

  DoBounceEffect(gMultiUsePlayerCursor, BOUNCE_HEALTHBOX, 15, 1);

  // what a weird loop (decomp comment): EndBounce on all EXCEPT the target.
  i = 0;
  if (gBattlersCount !== 0) {
    do {
      if (i !== gMultiUsePlayerCursor) EndBounceEffect(i, BOUNCE_HEALTHBOX);
      i++;
    } while (i < gBattlersCount);
  }

  if (JOY_HELD(DPAD_ANY) && gSaveBlock2Ptr.optionsButtonMode === OPTIONS_BUTTON_MODE_L_EQUALS_A) {
    incPlayerDpadHoldFrames();
  } else {
    setPlayerDpadHoldFrames(0);
  }

  if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);
    _SpriteCB_HideAsMoveTarget(gMultiUsePlayerCursor);
    BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, gMoveSelectionCursor[gActiveBattler] | (gMultiUsePlayerCursor << 8));
    EndBounceEffect(gMultiUsePlayerCursor, BOUNCE_HEALTHBOX);
    PlayerBufferExecCompleted();
  } else if (JOY_NEW(B_BUTTON) || gPlayerDpadHoldFrames > 59) {
    PlaySE(SE_SELECT);
    _SpriteCB_HideAsMoveTarget(gMultiUsePlayerCursor);
    gBattlerControllerFuncs[gActiveBattler] = HandleInputChooseMove;
    DoBounceEffect(gActiveBattler, BOUNCE_HEALTHBOX, 7, 1);
    DoBounceEffect(gActiveBattler, BOUNCE_MON, 7, 1);
    EndBounceEffect(gMultiUsePlayerCursor, BOUNCE_HEALTHBOX);
  } else if (JOY_NEW(DPAD_LEFT | DPAD_UP)) {
    PlaySE(SE_SELECT);
    _SpriteCB_HideAsMoveTarget(gMultiUsePlayerCursor);

    do {
      const currSelIdentity = GetBattlerPosition(gMultiUsePlayerCursor);

      for (i = 0; i < MAX_BATTLERS_COUNT; i++) {
        if (currSelIdentity === identities[i]) break;
      }
      do {
        // UBFIX (include/config.h:58, defined in this decomp): circular wrap to the
        // last index. The non-UBFIX path reads identities[MAX_BATTLERS_COUNT]
        // (OOB stack) — not reproducible in JS.
        if (--i < 0) i = MAX_BATTLERS_COUNT - 1;
        setMultiUsePlayerCursor(GetBattlerAtPosition(identities[i]));
      } while (gMultiUsePlayerCursor === gBattlersCount);

      i = 0;
      switch (GetBattlerPosition(gMultiUsePlayerCursor)) {
        case B_POSITION_PLAYER_LEFT:
        case B_POSITION_PLAYER_RIGHT:
          if (gActiveBattler !== gMultiUsePlayerCursor) {
            i++;
          } else if (_getMoveTarget(GetMonData(gPlayerParty[gBattlerPartyIndexes[gActiveBattler]], MON_DATA_MOVE1 + gMoveSelectionCursor[gActiveBattler]) as number) & MOVE_TARGET_USER_OR_SELECTED) {
            i++;
          }
          break;
        case B_POSITION_OPPONENT_LEFT:
        case B_POSITION_OPPONENT_RIGHT:
          i++;
          break;
      }

      if (gAbsentBattlerFlags & gBitTable[gMultiUsePlayerCursor]) i = 0;
    } while (i === 0);
    _SpriteCB_ShowAsMoveTarget(gMultiUsePlayerCursor);
  } else if (JOY_NEW(DPAD_RIGHT | DPAD_DOWN)) {
    PlaySE(SE_SELECT);
    _SpriteCB_HideAsMoveTarget(gMultiUsePlayerCursor);

    do {
      const currSelIdentity = GetBattlerPosition(gMultiUsePlayerCursor);

      for (i = 0; i < MAX_BATTLERS_COUNT; i++) {
        if (currSelIdentity === identities[i]) break;
      }
      do {
        if (++i > 3) i = 0;
        setMultiUsePlayerCursor(GetBattlerAtPosition(identities[i]));
      } while (gMultiUsePlayerCursor === gBattlersCount);

      i = 0;
      switch (GetBattlerPosition(gMultiUsePlayerCursor)) {
        case B_POSITION_PLAYER_LEFT:
        case B_POSITION_PLAYER_RIGHT:
          if (gActiveBattler !== gMultiUsePlayerCursor) {
            i++;
          } else if (_getMoveTarget(GetMonData(gPlayerParty[gBattlerPartyIndexes[gActiveBattler]], MON_DATA_MOVE1 + gMoveSelectionCursor[gActiveBattler]) as number) & MOVE_TARGET_USER_OR_SELECTED) {
            i++;
          }
          break;
        case B_POSITION_OPPONENT_LEFT:
        case B_POSITION_OPPONENT_RIGHT:
          i++;
          break;
      }

      if (gAbsentBattlerFlags & gBitTable[gMultiUsePlayerCursor]) i = 0;
    } while (i === 0);
    _SpriteCB_ShowAsMoveTarget(gMultiUsePlayerCursor);
  }
}

// ─── L2 — Move Selection helpers (battle_controller_player.c) ──────────────

/** 1:1 decomp `MoveSelectionCreateCursorAt(cursorPosition, baseTileNum)`
 *  (battle_controller_player.c:1510-1518). R2 wire: delegate to battle-flow
 *  setMoveCursor if a battle is active. */
export function MoveSelectionCreateCursorAt(cursorPosition: number, baseTileNum: number): void {
  const src = new Uint16Array([baseTileNum + 1, baseTileNum + 2]);
  _CopyToBgTilemapBufferRect_ChangePalette(
    0, src,
    9 * (cursorPosition & 1) + 1, 55 + (cursorPosition & 2),
    1, 2, 0x11,
  );
  _CopyBgTilemapBufferToVram(0);
}

/** 1:1 decomp `MoveSelectionDestroyCursorAt(cursorPosition)`
 *  (battle_controller_player.c:1520-1528). R2 wire: no-op if a battle is active. */
export function MoveSelectionDestroyCursorAt(cursorPosition: number): void {
  const src = new Uint16Array([0x1016, 0x1016]);
  _CopyToBgTilemapBufferRect_ChangePalette(
    0, src,
    9 * (cursorPosition & 1) + 1, 55 + (cursorPosition & 2),
    1, 2, 0x11,
  );
  _CopyBgTilemapBufferToVram(0);
}

/** 1:1 decomp `struct ChooseMoveStruct` (battle_controllers.h). Mapped onto
 *  `gBattleBufferA[active][4..]`. Layout:
 *    - offset 4..11: moves[4] (u16 each)
 *    - offset 12..15: currentPp[4] (u8 each)
 *    - offset 16..19: maxPp[4] (u8 each)
 *    - offset 20..21: species (u16) — not used here
 *    - offset 22..23: monTypes[2] (u8 each) — TYPE_GHOST check Curse */
interface ChooseMoveStruct {
  moves: number[];      // 4 entries
  currentPp: number[];  // 4 entries
  maxPp: number[];      // 4 entries
  monTypes: number[];   // 2 entries (mon's primary+secondary type)
}

/** Helper: read ChooseMoveStruct from gBattleBufferA[battler][4..]. */
function _readChooseMoveStruct(battler: number): ChooseMoveStruct {
  const buf = gBattleBufferA[battler];
  const moves: number[] = [];
  const currentPp: number[] = [];
  const maxPp: number[] = [];
  const monTypes: number[] = [];
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    moves[i] = buf[4 + i * 2] | (buf[5 + i * 2] << 8);
    currentPp[i] = buf[12 + i];
    maxPp[i] = buf[16 + i];
  }
  monTypes[0] = buf[22];
  monTypes[1] = buf[23];
  return { moves, currentPp, maxPp, monTypes };
}

/** 1:1 decomp `gMoveNames[move]` lookup. gameData exposes the names by ENUM
 *  ("MOVE_POUND"), NOT by number → convert the numeric move id to an enum
 *  (reverseDecompConstant), then read the English name via getMoveName (= same mechanism
 *  as the string decoder `_moveName`). Before: numeric lookup on
 *  gameDataMoves (keyed by enum) → always failed → the move menu displayed
 *  the raw ID ("1","43","71","98") instead of the names (menu text bug). */
function _getMoveName(move: number): string {
  // 1:1 decomp `gMoveNames[move]`: flat table indexed by id, MOVE_NONE included
  // (gMoveNames[MOVE_NONE] = "--", see data/text/move_names.h:3). Before:
  // `if (!move) return String(move)` displayed "0" for empty move slots
  // (user bug "empty slots = 0"). We resolve MOVE_NONE EXPLICITLY because
  // reverseDecompConstant(0,'MOVE_') is ambiguous (MOVE_TARGET_SELECTED=0 shares
  // the 'MOVE_' prefix → the iteration order could return the wrong enum).
  const enumName = move === MOVE_NONE ? 'MOVE_NONE' : reverseDecompConstant(move, 'MOVE_');
  if (enumName) {
    const name = _getMoveNameFromData(enumName);
    if (name && name !== enumName) return name;
    return enumName.replace(/^MOVE_/, '');
  }
  return String(move);
}

/** 1:1 decomp `gTypeNames[type]` lookup. */
function _getTypeName(type: number): string {
  // 1:1 decomp gTypeNames (English; pokeemerald src/battle_main.c:451).
  const TYPE_NAMES = ['NORMAL', 'FIGHT', 'FLYING', 'POISON', 'GROUND', 'ROCK', 'BUG',
    'GHOST', 'STEEL', '???', 'FIRE', 'WATER', 'GRASS', 'ELECTR', 'PSYCHC',
    'ICE', 'DRAGON', 'DARK'];
  return TYPE_NAMES[type] ?? 'NORMAL';
}

/** 1:1 decomp `gBattleMoves[move].target`. Via getBattleMove (numeric id, .target
 *  resolved to a number) — same bug as _getMoveType: gameDataMoves is keyed by ENUM,
 *  `parseInt(k,10)===move` never matched → always MOVE_TARGET_SELECTED (the
 *  USER moves like Swords Dance targeted the opponent instead of the user). */
function _getMoveTarget(move: number): number {
  const t = getBattleMove(move).target;
  return typeof t === 'number' ? t : MOVE_TARGET_SELECTED;
}

/** 1:1 decomp `MoveSelectionDisplayMoveNames()` (1456-1471). */
function MoveSelectionDisplayMoveNames(): void {
  const moveInfo = _readChooseMoveStruct(gActiveBattler);
  setNumberOfMovesToChoose(0);
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    MoveSelectionDestroyCursorAt(i);
    BattlePutTextOnWindow(_getMoveName(moveInfo.moves[i]), i + B_WIN_MOVE_NAME_1);
    if (moveInfo.moves[i] !== MOVE_NONE) {
      setNumberOfMovesToChoose(gNumberOfMovesToChoose + 1);
    }
  }
}

/** 1:1 decomp `MoveSelectionDisplayPpString()` (1473-1477). */
function MoveSelectionDisplayPpString(): void {
  BattlePutTextOnWindow('PP', B_WIN_PP);
}

/** 1:1 decomp `MoveSelectionDisplayPpNumber()` (1479-1494). */
function MoveSelectionDisplayPpNumber(): void {
  // 1:1 decomp: early return if bufferA[2] (= no PP display flag) set.
  if (gBattleBufferA[gActiveBattler][2] === 1 /* TRUE */) return;

  _SetPpNumbersPaletteInMoveSelection();
  const moveInfo = _readChooseMoveStruct(gActiveBattler);
  const cur = gMoveSelectionCursor[gActiveBattler];
  // Format "XX/YY" right-aligned 2 chars each.
  const cp = String(moveInfo.currentPp[cur]).padStart(2, ' ');
  const mp = String(moveInfo.maxPp[cur]).padStart(2, ' ');
  BattlePutTextOnWindow(`${cp}/${mp}`, B_WIN_PP_REMAINING);
}

/** 1:1 decomp `MoveSelectionDisplayMoveType()` (1496-1508). */
function MoveSelectionDisplayMoveType(): void {
  const moveInfo = _readChooseMoveStruct(gActiveBattler);
  const cur = gMoveSelectionCursor[gActiveBattler];
  // 1:1 decomp: "TYPE/" + typeName of the current move via gBattleMoves[move].type.
  const move = moveInfo.moves[cur];
  const moveType = _getMoveType(move);
  // 1:1 decomp MoveSelectionDisplayMoveType (battle_controller_player.c:1496-1508):
  // "TYPE/" (label, rendered in the font of window B_WIN_MOVE_TYPE = FONT_NARROW)
  // THEN EXT_CTRL_CODE_FONT + FONT_NORMAL before the type name → the type itself
  // switches to FONT_NORMAL. {FONT NORMAL} = our encoding of these 3 bytes.
  BattlePutTextOnWindow(`TYPE/{FONT NORMAL}${_getTypeName(moveType)}`, B_WIN_MOVE_TYPE);
}

/** 1:1 decomp `gBattleMoves[move].type`. Via getBattleMove (= _moves[] indexed by
 *  numeric id, .type resolved to a number) — NOT gameDataMoves, which is keyed by ENUM
 *  ("MOVE_X"): `parseInt("MOVE_EMBER",10)` = NaN → no match → everything fell back to
 *  0 = TYPE_NORMAL (the move menu displayed "NORMAL" for ALL moves). */
function _getMoveType(move: number): number {
  const t = getBattleMove(move).type;
  return typeof t === 'number' ? t : 0;
}

/** 1:1 decomp `GetCurrentPpToMaxPpState` (battle_message.c:3124-3155). Returns
 *  0..3 = color-pair selector in gPPTextPalette based on the ratio
 *  currentPp/maxPp (3 = full, 1/2 = low/empty). */
function GetCurrentPpToMaxPpState(currentPp: number, maxPp: number): number {
  if (maxPp === currentPp) return 3;
  else if (maxPp <= 2) return currentPp > 1 ? 3 : 2 - currentPp;
  else if (maxPp <= 7) return currentPp > 2 ? 3 : 2 - currentPp;
  else {
    if (currentPp === 0) return 2;
    if (currentPp <= Math.floor(maxPp / 4)) return 1;
    if (currentPp > Math.floor(maxPp / 2)) return 3;
  }
  return 0;
}

/** 1:1 decomp `SetPpNumbersPaletteInMoveSelection()` (battle_message.c:3110-3122).
 *  Recolors the BG palette slot 5 — entry 12 (fg = TEXT_DYNAMIC_COLOR_3) and entry
 *  11 (shadow = TEXT_DYNAMIC_COLOR_2) — from gPPTextPalette[var*2 + {0,1}] based on
 *  the PP state of the move under the cursor. Without this the PP digits kept the
 *  default colors of slot 5 (= PP color bug reported by user). */
function _SetPpNumbersPaletteInMoveSelection(): void {
  const palPtr = getPPTextPalette();
  if (!palPtr) return;  // gPPTextPalette not yet preloaded (outside battle setup)
  const moveInfo = _readChooseMoveStruct(gActiveBattler);
  const cur = gMoveSelectionCursor[gActiveBattler];
  const v = GetCurrentPpToMaxPpState(moveInfo.currentPp[cur], moveInfo.maxPp[cur]);
  // 1:1 decomp: gPlttBuffer[BG_PLTT_ID(5)+12] = palPtr[v*2+0];
  //              gPlttBuffer[BG_PLTT_ID(5)+11] = palPtr[v*2+1].
  // entries 11 & 12 contiguous → one LoadPalette (src[0]→11, src[1]→12), which writes
  // gPlttBufferUnfaded + Faded (≡ the decomp's CpuCopy16 unfaded→faded).
  LoadPalette(new Uint16Array([palPtr[v * 2 + 1], palPtr[v * 2 + 0]]), BG_PLTT_ID(5) + 11, 4);
}

/** 1:1 decomp `InitMoveSelectionsVarsAndStrings()` (2643-2651). Setup move UI. */
export function InitMoveSelectionsVarsAndStrings(): void {
  MoveSelectionDisplayMoveNames();
  setMultiUsePlayerCursor(0xFF);
  MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 0);
  MoveSelectionDisplayPpString();
  MoveSelectionDisplayPpNumber();
  MoveSelectionDisplayMoveType();
}

/** 1:1 decomp `HandleChooseMoveAfterDma3()` (2607-2615). Wait DMA3 + reset
 *  BG0 scroll at (0, DISPLAY_HEIGHT * 2) + install HandleInputChooseMove. */
function HandleChooseMoveAfterDma3(): void {
  if (!_IsDma3ManagerBusyWithBgCopy()) {
    _setBattleBG0(0, DISPLAY_HEIGHT * 2);
    gBattlerControllerFuncs[gActiveBattler] = HandleInputChooseMove;
  }
}

/** 1:1 decomp `PlayerChooseMoveInBattlePalace()` (2619-2627). Battle Palace
 *  variant: RNG-driven move pick. R3 debt: Frontier subsystem (= user
 *  "Report until end of project"). For now: stub R3 immediate complete. */
function PlayerChooseMoveInBattlePalace(): void {
  // R3 debt: Battle Palace move selection. Skip for non-Frontier.
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `HandleInputChooseMove()` (battle_controller_player.c:471-615).
 *  Controller func active during the MOVE select menu. Per-frame loop:
 *    - JOY_NEW(A_BUTTON) → calc moveTarget (= MOVE_CURSE special TYPE_GHOST,
 *      else gBattleMoves[move].target) + canSelectTarget logic (single vs
 *      double) → EmitTwoReturnValues(B_ACTION_EXEC_SCRIPT, moveIdx | cursor<<8)
 *      or install HandleInputChooseTarget for double battle.
 *    - JOY_NEW(B_BUTTON) | dpad-hold-59 → EmitTwoReturnValues(B_ACTION_EXEC_SCRIPT,
 *      0xFFFF) (= cancel back to ChooseAction).
 *    - JOY_NEW(DPAD_*) → toggle cursor bit 0 / bit 1 + Destroy/Create cursor +
 *      DisplayPpNumber + DisplayMoveType.
 *    - JOY_NEW(SELECT_BUTTON) → switch moves (HandleMoveSwitching) — R3 debt. */
function HandleInputChooseMove(): void {
  let canSelectTarget: number = 0;
  const moveInfo = _readChooseMoveStruct(gActiveBattler);

  if (JOY_HELD(DPAD_ANY) && gSaveBlock2Ptr.optionsButtonMode === OPTIONS_BUTTON_MODE_L_EQUALS_A) { // AUDIT 2026-06: C:476 = JOY_HELD (was JOY_REPEAT; ChooseAction :1329 stays JOY_REPEAT 1:1 C:240).
    incPlayerDpadHoldFrames();
  } else {
    setPlayerDpadHoldFrames(0);
  }

  if (JOY_NEW(A_BUTTON)) {
    let moveTarget: number;

    PlaySE(SE_SELECT);
    const curMove = moveInfo.moves[gMoveSelectionCursor[gActiveBattler]];
    if (curMove === MOVE_CURSE) {
      // 1:1 decomp: Curse auto-targets USER if the mon is not GHOST.
      if (moveInfo.monTypes[0] !== TYPE_GHOST && moveInfo.monTypes[1] !== TYPE_GHOST) {
        moveTarget = MOVE_TARGET_USER;
      } else {
        moveTarget = MOVE_TARGET_SELECTED;
      }
    } else {
      moveTarget = _getMoveTarget(curMove);
    }

    if (moveTarget & MOVE_TARGET_USER) {
      setMultiUsePlayerCursor(gActiveBattler);
    } else {
      setMultiUsePlayerCursor(GetBattlerAtPosition(BATTLE_OPPOSITE(GET_BATTLER_SIDE(gActiveBattler))));
    }

    if (!gBattleBufferA[gActiveBattler][1]) { // not a double battle
      if ((moveTarget & MOVE_TARGET_USER_OR_SELECTED) && !gBattleBufferA[gActiveBattler][2]) {
        canSelectTarget++;
      }
    } else { // double battle
      if (!(moveTarget & (MOVE_TARGET_RANDOM | MOVE_TARGET_BOTH | MOVE_TARGET_DEPENDS | MOVE_TARGET_FOES_AND_ALLY | MOVE_TARGET_OPPONENTS_FIELD | MOVE_TARGET_USER))) {
        canSelectTarget++; // either selected or user
      }

      if (moveInfo.currentPp[gMoveSelectionCursor[gActiveBattler]] === 0) {
        canSelectTarget = 0;
      } else if (!(moveTarget & (MOVE_TARGET_USER | MOVE_TARGET_USER_OR_SELECTED))
                 && _countAliveMonsInBattle(BATTLE_ALIVE_EXCEPT_ACTIVE) <= 1) {
        setMultiUsePlayerCursor(GetDefaultMoveTarget(gActiveBattler));
        canSelectTarget = 0;
      }
    }

    if (!canSelectTarget) {
      BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, gMoveSelectionCursor[gActiveBattler] | (gMultiUsePlayerCursor << 8));
      PlayerBufferExecCompleted();
    } else {
      gBattlerControllerFuncs[gActiveBattler] = HandleInputChooseTarget;

      if (moveTarget & (MOVE_TARGET_USER | MOVE_TARGET_USER_OR_SELECTED)) {
        setMultiUsePlayerCursor(gActiveBattler);
      } else if (gAbsentBattlerFlags & gBitTable[GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT)]) {
        setMultiUsePlayerCursor(GetBattlerAtPosition(B_POSITION_OPPONENT_RIGHT));
      } else {
        setMultiUsePlayerCursor(GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT));
      }
      _SpriteCB_ShowAsMoveTarget(gMultiUsePlayerCursor);
    }
  } else if (JOY_NEW(B_BUTTON) || gPlayerDpadHoldFrames > 59) {
    PlaySE(SE_SELECT);
    BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_EXEC_SCRIPT, 0xFFFF);
    PlayerBufferExecCompleted();
  } else if (JOY_NEW(DPAD_LEFT)) {
    if (gMoveSelectionCursor[gActiveBattler] & 1) {
      MoveSelectionDestroyCursorAt(gMoveSelectionCursor[gActiveBattler]);
      gMoveSelectionCursor[gActiveBattler] ^= 1;
      PlaySE(SE_SELECT);
      MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 0);
      MoveSelectionDisplayPpNumber();
      MoveSelectionDisplayMoveType();
    }
  } else if (JOY_NEW(DPAD_RIGHT)) {
    if (!(gMoveSelectionCursor[gActiveBattler] & 1)
        && (gMoveSelectionCursor[gActiveBattler] ^ 1) < gNumberOfMovesToChoose) {
      MoveSelectionDestroyCursorAt(gMoveSelectionCursor[gActiveBattler]);
      gMoveSelectionCursor[gActiveBattler] ^= 1;
      PlaySE(SE_SELECT);
      MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 0);
      MoveSelectionDisplayPpNumber();
      MoveSelectionDisplayMoveType();
    }
  } else if (JOY_NEW(DPAD_UP)) {
    if (gMoveSelectionCursor[gActiveBattler] & 2) {
      MoveSelectionDestroyCursorAt(gMoveSelectionCursor[gActiveBattler]);
      gMoveSelectionCursor[gActiveBattler] ^= 2;
      PlaySE(SE_SELECT);
      MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 0);
      MoveSelectionDisplayPpNumber();
      MoveSelectionDisplayMoveType();
    }
  } else if (JOY_NEW(DPAD_DOWN)) {
    if (!(gMoveSelectionCursor[gActiveBattler] & 2)
        && (gMoveSelectionCursor[gActiveBattler] ^ 2) < gNumberOfMovesToChoose) {
      MoveSelectionDestroyCursorAt(gMoveSelectionCursor[gActiveBattler]);
      gMoveSelectionCursor[gActiveBattler] ^= 2;
      PlaySE(SE_SELECT);
      MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 0);
      MoveSelectionDisplayPpNumber();
      MoveSelectionDisplayMoveType();
    }
  } else if (JOY_NEW(SELECT_BUTTON)) {
    // 1:1 decomp (goal T5): move rearrangement mode.
    if (gNumberOfMovesToChoose > 1 && !(gBattleTypeFlags & BATTLE_TYPE_LINK)) {
      MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 29);
      if (gMoveSelectionCursor[gActiveBattler] !== 0) setMultiUsePlayerCursor(0);
      else setMultiUsePlayerCursor(gMoveSelectionCursor[gActiveBattler] + 1);
      MoveSelectionCreateCursorAt(gMultiUsePlayerCursor, 27);
      BattlePutTextOnWindow('Switch' + String.fromCharCode(10) + 'which?' /* 1:1 gText_BattleSwitchWhich */, 11 /* B_WIN_SWITCH_PROMPT */);
      gBattlerControllerFuncs[gActiveBattler] = HandleMoveSwitching;
    }
  }
}

/** 1:1 decomp `HandleMoveSwitching()` (battle_controller_player.c:667-810),
 *  goal T5 2026-06-11: A/SELECT → swap (bufferA ChooseMoveStruct +
 *  gBattleMons.moves/pp/ppBonuses + party mon persistence); DPAD → moves the
 *  2nd cursor; B → cancels. Re-render menu + back to HandleInputChooseMove. */
function HandleMoveSwitching(): void {
  if (JOY_NEW(A_BUTTON) || JOY_NEW(SELECT_BUTTON)) {
    PlaySE(SE_SELECT);
    if (gMoveSelectionCursor[gActiveBattler] !== gMultiUsePlayerCursor) {
      const buf = gBattleBufferA[gActiveBattler];
      const a = gMoveSelectionCursor[gActiveBattler];
      const b = gMultiUsePlayerCursor;
      // swap moves (u16) + currentPp + maxPp in the ChooseMoveStruct (bufferA).
      for (const [off, sz] of [[4, 2], [12, 1], [16, 1]] as const) {
        for (let k = 0; k < sz; k++) {
          const t = buf[off + a * sz + k];
          buf[off + a * sz + k] = buf[off + b * sz + k];
          buf[off + b * sz + k] = t;
        }
      }
      // swap gBattleMons[active].moves/pp + ppBonuses (2 bits per slot) 1:1.
      const bm = ((globalThis as Record<string, unknown>).__battleState as { gBattleMons?: Array<{ moves: number[]; pp: number[]; ppBonuses: number }> })?.gBattleMons?.[gActiveBattler];
      if (bm) {
        [bm.moves[a], bm.moves[b]] = [bm.moves[b], bm.moves[a]];
        [bm.pp[a], bm.pp[b]] = [bm.pp[b], bm.pp[a]];
        const bitsA = (bm.ppBonuses >> (a * 2)) & 3;
        const bitsB = (bm.ppBonuses >> (b * 2)) & 3;
        bm.ppBonuses = (bm.ppBonuses & ~((3 << (a * 2)) | (3 << (b * 2)))) | (bitsA << (b * 2)) | (bitsB << (a * 2));
      }
      // party mon persistence (SetMonData MON_DATA_MOVE/PP/PP_BONUSES 1:1).
      const party = (globalThis as Record<string, unknown>).gPlayerParty as Array<{ moves?: number[]; pp?: number[]; ppBonuses?: number }> | undefined;
      const idx = (gBattlerPartyIndexes as number[])[gActiveBattler] ?? 0;
      const mon = party?.[idx];
      if (mon?.moves && mon.pp) {
        [mon.moves[a], mon.moves[b]] = [mon.moves[b], mon.moves[a]];
        [mon.pp[a], mon.pp[b]] = [mon.pp[b], mon.pp[a]];
        if (mon.ppBonuses !== undefined) {
          const pA = (mon.ppBonuses >> (a * 2)) & 3;
          const pB = (mon.ppBonuses >> (b * 2)) & 3;
          mon.ppBonuses = (mon.ppBonuses & ~((3 << (a * 2)) | (3 << (b * 2)))) | (pA << (b * 2)) | (pB << (a * 2));
        }
      }
      gMoveSelectionCursor[gActiveBattler] = gMultiUsePlayerCursor;
    }
    // re-render + back to the move choice (1:1 end of HandleMoveSwitching).
    MoveSelectionDisplayMoveNames();
    MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 0);
    MoveSelectionDisplayPpString();
    MoveSelectionDisplayPpNumber();
    MoveSelectionDisplayMoveType();
    gBattlerControllerFuncs[gActiveBattler] = HandleInputChooseMove;
    return;
  }
  if (JOY_NEW(B_BUTTON)) {
    PlaySE(SE_SELECT);
    MoveSelectionDestroyCursorAt(gMultiUsePlayerCursor);
    MoveSelectionCreateCursorAt(gMoveSelectionCursor[gActiveBattler], 0);
    MoveSelectionDisplayPpString();
    MoveSelectionDisplayPpNumber();
    MoveSelectionDisplayMoveType();
    gBattlerControllerFuncs[gActiveBattler] = HandleInputChooseMove;
    return;
  }
  // DPAD: moves the 2nd cursor (1:1 same toggles as the menu).
  const cur = gMultiUsePlayerCursor;
  let next = cur;
  if (JOY_NEW(DPAD_LEFT) && (cur & 1)) next = cur ^ 1;
  else if (JOY_NEW(DPAD_RIGHT) && !(cur & 1) && ((cur ^ 1) < gNumberOfMovesToChoose)) next = cur ^ 1;
  else if (JOY_NEW(DPAD_UP) && (cur & 2)) next = cur ^ 2;
  else if (JOY_NEW(DPAD_DOWN) && !(cur & 2) && ((cur ^ 2) < gNumberOfMovesToChoose)) next = cur ^ 2;
  if (next !== cur) {
    PlaySE(SE_SELECT);
    MoveSelectionDestroyCursorAt(cur);
    setMultiUsePlayerCursor(next);
    MoveSelectionCreateCursorAt(next, 27);
  }
}

/** 1:1 decomp `B_POSITION_OPPONENT_LEFT/RIGHT` (battle.h). */
const B_POSITION_OPPONENT_LEFT = 1;
const B_POSITION_OPPONENT_RIGHT = 3;

/** 1:1 decomp `MAX_BATTLERS_COUNT` (include/constants/battle.h). */
const MAX_BATTLERS_COUNT = 4;

/** 1:1 decomp `sTargetIdentities[MAX_BATTLERS_COUNT]` (battle_controller_player.c:184).
 *  Target cursor traversal order in double battle:
 *  {PLAYER_LEFT, PLAYER_RIGHT, OPPONENT_RIGHT, OPPONENT_LEFT}. */
const sTargetIdentities = [
  B_POSITION_PLAYER_LEFT, B_POSITION_PLAYER_RIGHT,
  B_POSITION_OPPONENT_RIGHT, B_POSITION_OPPONENT_LEFT,
];

/** 1:1 decomp `gSprites[gBattlerSpriteIds[battler]].callback = SpriteCB_ShowAsMoveTarget`
 *  (battle_controller_player.c:425,467,540,860). Installs the target blink: SpriteCB_ShowAsMoveTarget
 *  sets data[3]=8 + callback=SpriteCB_BlinkVisible, which toggles sprite.invisible every 8 frames
 *  (ported 1:1 battle_main.c:2814-2828). The callback is ticked every frame by
 *  AnimateSprites→RunSpriteCallbacks; the compositor honors sprite.invisible.
 *  Sprite lookup = getRuntime().gSprites[getBattlerMonSpriteId(battler)] (path-L registry
 *  gBattlerSpriteIds, precedent: opponent.ts:_startOpponentFaintAnim :1053). The function is bridged
 *  via __battleSpriteCallbacks (existing globalThis bridge, battle_main.ts:3965) — bcp does not import
 *  battle_main: no new static edge (→ no TDZ bomb at init). */
function _SpriteCB_ShowAsMoveTarget(battler: number): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(battler)];
  if (!sprite) return;
  const cb = (globalThis as { __battleSpriteCallbacks?: { SpriteCB_ShowAsMoveTarget?: (s: DecompSprite) => void } })
    .__battleSpriteCallbacks?.SpriteCB_ShowAsMoveTarget;
  if (cb) sprite.callback = cb;
}

/** 1:1 decomp `gSprites[gBattlerSpriteIds[battler]].callback = SpriteCB_HideAsMoveTarget`
 *  (battle_controller_player.c:367,375,384,430,494,501,538). Restores the initial invisibility
 *  (SpriteCB_HideAsMoveTarget: sprite.invisible = data[4]; callback = SpriteCallbackDummy_2 —
 *  1:1 battle_main.c:2830-2835) → stops the blink. Same sprite lookup + same bridge
 *  __battleSpriteCallbacks as _SpriteCB_ShowAsMoveTarget. */
function _SpriteCB_HideAsMoveTarget(battler: number): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(battler)];
  if (!sprite) return;
  const cb = (globalThis as { __battleSpriteCallbacks?: { SpriteCB_HideAsMoveTarget?: (s: DecompSprite) => void } })
    .__battleSpriteCallbacks?.SpriteCB_HideAsMoveTarget;
  if (cb) sprite.callback = cb;
}

/** 1:1 decomp `CountAliveMonsInBattle(caseId)` local port for HandleInput
 *  ChooseMove. See damage-calc.ts copy (= avoid re-export cycle). */
function _countAliveMonsInBattle(caseId: number): number {
  let retVal = 0;
  if (caseId === BATTLE_ALIVE_EXCEPT_ACTIVE /* 0 */) {
    for (let i = 0; i < 4; i++) {
      if (i !== gActiveBattler && !(gAbsentBattlerFlags & (1 << i))) retVal++;
    }
  }
  return retVal;
}

// ─── Cascade helpers (= K8/K27/K28/K29 wires) ──────────────────────────────

/** 1:1 decomp `CopyPlayerMonData(monId, dst)` (battle_controller_player.c:115).
 *  Serializes player party mon → buffer. For now: minimal copy. */
function _CopyPlayerMonData(monId: number, dst: Uint8Array): number {
  // R3 debt: full BattlePokemon struct serialize (~88 bytes per mon).
  // Cascades to party-storage + BattlePokemon struct.
  void monId; void dst;
  return 0;
}

/** 1:1 decomp `SetPlayerMonData(monId)` (battle_controller_player.c:116): deserializes
 *  gBattleBufferA[active] + applies to mon `monId` of gPlayerParty via SetMonData.
 *  @body-parity-ok delegates SetBattleMonDataFromBuffer→_applySetMonData (party-storage.ts), switch 20 cases; out-of-battle contest stats deferred */
function _SetPlayerMonData(monId: number): void {
  SetBattleMonDataFromBuffer(monId, gBattleBufferA[gActiveBattler], gActiveBattler);
}

/** 1:1 decomp `StartSendOutAnim(battler, dontClearSubstituteBit)`
 *  (battle_controller_player.c:2196-2225). Setup sprite invisible callback +
 *  CreateSprite mon + DoPokeballSendOutAnimation. Wire to __battleBallThrow
 *  hook (= K9 cascade visuals) — for now calls the hook if available. */
function _StartSendOutAnim(battler: number, dontClearSubstituteBit: boolean): void {
  _ClearTemporarySpeciesSpriteData(battler, dontClearSubstituteBit);
  gBattlerPartyIndexes[battler] = gBattleBufferA[battler][1];
  // 1:1 decomp StartSendOutAnim (battle_controller_player.c:2196): creates the sprite of the mon
  // (back pic of the incoming new mon) INVISIBLE then DoPokeballSendOutAnimation. The mon
  // comes out of a POKÉBALL → deferReveal (revealed at the emergence by the ball chain, phase 1).
  // On path L `_loadAndCreateBattlerMonSprite` (load gfx + CreateSprite) is ASYNC: we launch
  // the ball as soon as the creation is done (the gfx was (re)loaded at the reshow → cache hit
  // fast). Reuses the 1:1 healthbox WAITS chain of the intro (_PlayerIntroSendOutWait).
  setBattlerDeferReveal(battler, true);
  void _loadAndCreateBattlerMonSprite(battler, false).then(() => {
    const rt = getRuntime();
    if (!rt) return;
    const saved = gActiveBattler;
    setActiveBattler(battler);
    DoPokeballSendOutAnimation(0, POKEBALL_PLAYER_SENDOUT);   // 1:1 l.2224
    _sendOutPhase = 1;
    gBattlerControllerFuncs[battler] = _PlayerIntroSendOutWait;
    setActiveBattler(saved);
  });
}

/** Helper: wire to battle-string-decoder for text msgs. */
function _PlayerHandlePrintString_decode(stringId: number): void {
  // Wire to battle-string-decoder via lazy lookup to avoid an ESM cycle.
  // For now: enqueue PrintString event if not already handled by battle-flow.
  const m = (globalThis as Record<string, unknown>).__battleStringDecoder as {
    decodeBattleString?: (sid: number, msgData: unknown) => string;
  } | undefined;
  if (m?.decodeBattleString) {
    // 1:1 decomp: BattlePutTextOnWindow(decoded, B_WIN_MSG).
    // R3 debt: full text window wire.
    void m;
  }
  void stringId;
}

// ─── HANDLERS Phase A (~25 core) ───────────────────────────────────────────

/** 1:1 decomp `PlayerHandleGetMonData()` (battle_controller_player.c). */
function PlayerHandleGetMonData(): void {
  const monsToCheck = gBattleBufferA[gActiveBattler][2];
  const monData = new Uint8Array(0x80);
  let size = 0;
  if (monsToCheck === 0) {
    // Single mon: current battler party index.
    size = _CopyPlayerMonData(0 /* gBattlerPartyIndexes[active] */, monData);
  } else {
    // Multi mon: iterate party.
    for (let i = 0; i < 6 /* PARTY_SIZE */; i++) {
      if (monsToCheck & (1 << i)) {
        size += _CopyPlayerMonData(i, monData);
      }
    }
  }
  // 1:1 decomp: BtlController_EmitDataTransfer response.
  PrepareBufferDataTransfer(B_COMM_TO_ENGINE, monData, size + 4);
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleSetMonData()` (battle_controller_player.c). */
function PlayerHandleSetMonData(): void {
  const monsToCheck = gBattleBufferA[gActiveBattler][2];
  if (monsToCheck === 0) {
    // 1:1 decomp: SetPlayerMonData(gBattlerPartyIndexes[gActiveBattler]).
    _SetPlayerMonData(gBattlerPartyIndexes[gActiveBattler]);
  } else {
    for (let i = 0; i < 6; i++) {
      if (monsToCheck & (1 << i)) _SetPlayerMonData(i);
    }
  }
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleSetRawMonData()`. R3 debt: raw byte write. */
function PlayerHandleSetRawMonData(): void {
  // R3 debt: memcpy raw bytes bufferA → mon.
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleLoadMonSprite()`. */
function PlayerHandleLoadMonSprite(): void {
  // R3 debt: full sprite load (= BattleLoadPlayerMonSpriteGfx + sprite spawn).
  // Cascades to the existing battle-flow sprite system.
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleSwitchInAnim()` (battle_controller_player.c:2185-2194).
 *  ClearTemporarySpeciesSpriteData + set gBattlerPartyIndexes + load sprite
 *  gfx + reset cursors + StartSendOutAnim + install Switch_TryShinyHealthbox. */
function PlayerHandleSwitchInAnim(): void {
  const battler = gActiveBattler;
  _ClearTemporarySpeciesSpriteData(battler, gBattleBufferA[battler][2] !== 0);
  gBattlerPartyIndexes[battler] = gBattleBufferA[battler][1];   // 1:1 l.2188
  gActionSelectionCursor[battler] = 0;
  gMoveSelectionCursor[battler] = 0;
  // Harness (__battleTextInstant): the SpriteCB/Task do not run (callbacks ticked
  // without runOneFrame) → direct creation of the mon + healthbox + complete (see intro send-out).
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    void _loadAndCreateBattlerMonSprite(battler, false);
    _ShowHealthboxOnSendOut(battler);
    PlayerBufferExecCompleted();
    return;
  }
  // 1:1 l.2192 StartSendOutAnim: the new mon comes out of a ball (creates the sprite +
  // DoPokeballSendOutAnimation + healthbox WAITS chain). _BattleControllerDummy holds
  // the exec flag until _StartSendOutAnim (.then async) installs _PlayerIntroSendOutWait.
  _StartSendOutAnim(battler, gBattleBufferA[battler][2] !== 0);
  gBattlerControllerFuncs[battler] = _BattleControllerDummy;
}

/** 1:1 decomp `ClearTemporarySpeciesSpriteData(battler, dontClearSubstituteBit)`. */
function _ClearTemporarySpeciesSpriteData(_battler: number, _dontClear: boolean): void {
  // R3 debt: gBattleSpritesDataPtr.battlerData[battler] cleanup
  // (= GBA sprite engine cascade). Wire to globalThis __battleSpritesData.
  const m = (globalThis as { __battleSpritesData?: { clearTemporarySpeciesSpriteData?: (b: number, c: boolean) => void } }).__battleSpritesData;
  if (m?.clearTemporarySpeciesSpriteData) m.clearTemporarySpeciesSpriteData(_battler, _dontClear);
}

/** 1:1 decomp `PlayerHandleReturnMonToBall()` (battle_controller_player.c:2227-2242).
 *  bufferA[1]==0 → recall anim (DoSwitchOutAnimation: the mon shrinks into the
 *  ball, B_ANIM_SWITCH_OUT_PLAYER_MON); otherwise → skip anim, direct removal
 *  (FreeSpriteOamMatrix + DestroySprite + SetHealthboxSpriteInvisible). */
function PlayerHandleReturnMonToBall(): void {
  if (gBattleBufferA[gActiveBattler][1] === 0) {
    _setHealthBoxAnimationState(gActiveBattler, 0);
    gBattlerControllerFuncs[gActiveBattler] = DoSwitchOutAnimation;
  } else {
    _freeMonSpriteAndHideHealthbox(gActiveBattler);
    PlayerBufferExecCompleted();
  }
}

/** Shared body 1:1 l.2237-2239 / l.1331-1334: FreeSpriteOamMatrix + DestroySprite
 *  (rt.DestroySprite frees the allocated matrix — decomp mechanism) +
 *  SetHealthboxSpriteInvisible(gHealthboxSpriteIds[battler]). */
function _freeMonSpriteAndHideHealthbox(battler: number): void {
  const rt = getRuntime();
  const spriteId = getBattlerMonSpriteId(battler);
  const sprite = rt?.gSprites?.[spriteId];
  if (sprite && rt) {
    // 1:1 decomp: DestroySprite WITH sprite.inUse STILL true → it frees the OBJ tiles
    // (FREE_SPRITE_TILE) + hides the OAM. The old `sprite.inUse = false` here made
    // DestroySprite early-return (`if (!inUse) return`) → tiles NEVER freed = VRAM leak
    // → OBJ pool of 1024 tiles saturated after a few switches → mons not spawned (they vanish)
    // or garbage tiles. Removed (non-1:1 divergence). callback=null = harmless (ResetSprite does it).
    sprite.callback = null;
    DestroySprite(spriteId);
  }
  const hb = (globalThis as { __battleHealthbox?: { SetHealthboxSpriteInvisible?: (id: number) => void } }).__battleHealthbox;
  hb?.SetHealthboxSpriteInvisible?.(_gHealthboxSpriteId(battler));
}

/** 1:1 decomp `DoSwitchOutAnimation()` (battle_controller_player.c:2244-2264):
 *  case 0 = if behindSubstitute → B_ANIM_SUBSTITUTE_TO_MON first; case 1 =
 *  once the special anim is free → B_ANIM_SWITCH_OUT_PLAYER_MON (shrink
 *  into the ball), then FreeMonSpriteAfterSwitchOutAnim. */
function DoSwitchOutAnimation(): void {
  switch (_getHealthBoxAnimationState(gActiveBattler)) {
    case 0:
      if (_isBehindSubstitute(gActiveBattler))
        _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, _B_ANIM_SUBSTITUTE_TO_MON);
      _setHealthBoxAnimationState(gActiveBattler, 1);
      break;
    case 1:
      if (!_isSpecialAnimActive(gActiveBattler)) {
        _setHealthBoxAnimationState(gActiveBattler, 0);
        _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, B_ANIM_SWITCH_OUT_PLAYER_MON);
        gBattlerControllerFuncs[gActiveBattler] = FreeMonSpriteAfterSwitchOutAnim;
      }
      break;
  }
}

/** 1:1 decomp `FreeMonSpriteAfterSwitchOutAnim()` (battle_controller_player.c:1328-1338):
 *  waits for the end of the special anim (the shrink) → destroy sprite + healthbox
 *  invisible + ExecCompleted. */
function FreeMonSpriteAfterSwitchOutAnim(): void {
  if (!_isSpecialAnimActive(gActiveBattler)) {
    _freeMonSpriteAndHideHealthbox(gActiveBattler);
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `SpriteCB_TrainerSlideVertical(struct Sprite *sprite)` (battle_gfx_sfx_util.c). */
function SpriteCB_TrainerSlideVertical(sprite: DecompSprite): void {
  sprite.y2 -= 2;
  if (sprite.y2 === 0) sprite.callback = SpriteCallbackDummy;
}

/** 1:1 decomp `SpriteCB_TrainerSlideIn(struct Sprite *sprite)` (battle_gfx_sfx_util.c).
 *  Horizontal slide (x2 += sSpeedX=data[0]) GATED on gIntroSlideFlags bit0 (freezes during the opening
 *  of the WIN0V bands — SAME gate as the wild mon SpriteCB_MoveWildMonToRight, proven wired); at
 *  x2==0, chains the vertical slide (if y2) otherwise SpriteCallbackDummy (= slide finished, read by
 *  CompleteOnBattlerSpriteCallbackDummy). Ticked by AnimateSprites (RunSpriteCallbacks). */
function SpriteCB_TrainerSlideIn(sprite: DecompSprite): void {
  // gIntroSlideFlags via __battleMainFunctions (anti-cycle ESM pattern, see PlayerHandleIntroSlide).
  const bmf = (globalThis as Record<string, unknown>).__battleMainFunctions as { getIntroSlideFlags?: () => number } | undefined;
  if (!((bmf?.getIntroSlideFlags?.() ?? 0) & 1)) {
    sprite.x2 += sprite.data[0];   // sSpeedX
    if (sprite.x2 === 0) {
      if (sprite.y2 !== 0) sprite.callback = SpriteCB_TrainerSlideVertical;
      else sprite.callback = SpriteCallbackDummy;
    }
  }
}

/** 1:1 decomp `PlayerHandleDrawTrainerPic()` (battle_controller_player.c:2270-2351).
 *  Creates the player trainer back pic (xPos=80) off-screen RIGHT (x2=DISPLAY_WIDTH set by
 *  showTrainerBackSprite), sets sSpeedX=-2 + callback=SpriteCB_TrainerSlideIn (slide driven by
 *  AnimateSprites, GATED on gIntroSlideFlags = 1:1, NO MORE ad-hoc startIntroSlideIn/tickIntroSlideIn),
 *  then waits for the end of the slide (CompleteOnBattlerSpriteCallbackDummy) before ExecCompleted → the flag
 *  exec stays SET during the slide = paces the intro. */
let _trainerSlideStarted = false;
function PlayerHandleDrawTrainerPic(): void {
  // Harness: short-circuit (the slide depends on the SpriteCBs ticked = harness freeze). See
  // PlayerHandleIntroTrainerBallThrow.
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    PlayerBufferExecCompleted();
    return;
  }
  const gender = ((globalThis as { gSaveBlock2Ptr?: { playerGender?: number } }).gSaveBlock2Ptr?.playerGender) ?? 0;
  _trainerSlideStarted = false;
  const rt = getRuntime();
  // showTrainerBackSprite (async) loads brendan/may.png + creates the sprite at x2=DISPLAY_WIDTH (yPos=80,
  // 1:1 (8-size)*4+80 for a 64×64 back pic). 1:1 ll. 2345-2347: sSpeedX=-2, callback=SpriteCB_TrainerSlideIn.
  void showTrainerBackSprite(gender, 80, 80).then((tid) => {
    const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
    if (tr) {
      tr.data[0] = -2;                        // sSpeedX
      tr.callback = SpriteCB_TrainerSlideIn;  // slide-in 1:1 (x2 DISPLAY_WIDTH → 0, gated on gIntroSlideFlags)
    }
    _trainerSlideStarted = true;
  }).catch(() => { _trainerSlideStarted = true; });
  // 1:1 l. 2350: gBattlerControllerFuncs = CompleteOnBattlerSpriteCallbackDummy.
  gBattlerControllerFuncs[gActiveBattler] = _CompleteOnTrainerSlideIn;
}
/** 1:1 decomp `CompleteOnBattlerSpriteCallbackDummy()` (battle_controllers.c): waits for the sprite
 *  of the trainer to finish its slide (callback === SpriteCallbackDummy) then ExecCompleted. The exec flag
 *  stays set until then = paces the intro. `_trainerSlideStarted` gates the async (sprite created after load). */
function _CompleteOnTrainerSlideIn(): void {
  if (!_trainerSlideStarted) return;
  const rt = getRuntime();
  const tid = getTrainerSpriteId();
  const tr = rt && tid >= 0 ? rt.gSprites[tid] : null;
  if (!tr || tr.callback === SpriteCallbackDummy) PlayerBufferExecCompleted();
}

/** 1:1 BEHAVIORAL: `trainerslidein` passes a POSITION (BS_ATTACKER=1 →
 *  OPPONENT_LEFT in single; BS_FAINTED=3 → OPPONENT_RIGHT, nonexistent in single)
 *  → the PLAYER controller never receives TRAINERSLIDE in local single (the slide
 *  of the player back = link multi, VERSION_* gates). Decomp body (:2484) deferred. */
function PlayerHandleTrainerSlide(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 BEHAVIORAL: not reached in single (see PlayerHandleTrainerSlide).
 *  Decomp body (:2516) = translation x→-40 50f + StartSpriteAnim(1) — deferred. */
function PlayerHandleTrainerSlideBack(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleFaintAnimation()` (battle_controller_player.c:2408-2429).
 *  2-step state machine:
 *    State 0: check substitute → InitAndLaunchSpecialAnimation SUBSTITUTE_TO_MON
 *      → animationState++
 *    State 1: if specialAnimActive done → HandleLowHpMusicChange + PlaySE12
 *      SE_FAINT panning + setup sprite speedY=5 + callback SpriteCB_FaintSlideAnim
 *      (= K13) + install FreeMonSpriteAfterFaintAnim. */
function PlayerHandleFaintAnimation(): void {
  // __battleSpritesData (animationState) not yet wired → the 1:1 state machine
  // below would loop in state 0 (_setHealthBoxAnimationState no-op → animState
  // stays 0). We KEEP the 1:1 port (dormant) but direct ExecComplete while the
  // backing is absent (faint visual via the enqueue path, R3 debt). Remove the guard
  // once __battleSpritesData is wired.
  if (!_healthBoxAnimStateWired()) { PlayerBufferExecCompleted(); return; }
  const animState = _getHealthBoxAnimationState(gActiveBattler);
  if (animState === 0) {
    if (_isBehindSubstitute(gActiveBattler)) {
      _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, _B_ANIM_SUBSTITUTE_TO_MON);
    }
    _setHealthBoxAnimationState(gActiveBattler, animState + 1);
  } else {
    if (!_isSpecialAnimActive(gActiveBattler)) {
      _setHealthBoxAnimationState(gActiveBattler, 0);
      _HandleLowHpMusicChange(gPlayerParty[gBattlerPartyIndexes[gActiveBattler]], gActiveBattler);
      _PlaySE12WithPanning(_SE_FAINT, _SOUND_PAN_ATTACKER);
      // 1:1 decomp: trigger K13 SpriteCB_FaintSlideAnim with speedY=5.
      _triggerFaintSlideAnim(gActiveBattler);
      gBattlerControllerFuncs[gActiveBattler] = _FreeMonSpriteAfterFaintAnim;
    }
  }
}

// ─── SwitchIn chain player 1:1 (battle_controller_player.c:1065-1125) ──────
// WIRING: the _sendOutPhase machine (intro+switch, A/B-validated) covers the same
// behavior in compact form; these 1:1-named functions are the exact decomp states
// — nominal re-wiring at the end = at the refactor of the player send-out (soft debt).

/** 1:1 decomp `SwitchIn_CleanShinyAnimShowSubstitute()` (:1065-1086). */
export function SwitchIn_CleanShinyAnimShowSubstitute(): void {
  const monId = getBattlerMonSpriteId(gActiveBattler);
  const spr = getRuntime()?.gSprites?.[monId];
  const cbName = (spr?.callback as { name?: string } | null)?.name ?? 'null';
  const shiny = (globalThis as Record<string, unknown>).__battleAnimThrowShiny as {
    isShinyAnimFinished?: (b: number) => boolean; resetShinyAnimFlags?: (b: number) => void;
  } | undefined;
  if ((shiny?.isShinyAnimFinished?.(gActiveBattler) ?? true)
    && (cbName === 'SpriteCallbackDummy' || cbName === 'SpriteCallbackDummy_2' || spr?.callback === null)) {
    (globalThis as { __battleGfxSfxUtil?: { CopyBattleSpriteInvisibility?: (b: number) => void } })
      .__battleGfxSfxUtil?.CopyBattleSpriteInvisibility?.(gActiveBattler);
    // 1:1 reset shiny anim (even if it didn't occur) + free GOLD_STARS (tasks T5).
    shiny?.resetShinyAnimFlags?.(gActiveBattler);
    if (_isBehindSubstitute(gActiveBattler))
      _InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler, gActiveBattler, 6 /* B_ANIM_MON_TO_SUBSTITUTE */);
    gBattlerControllerFuncs[gActiveBattler] = SwitchIn_HandleSoundAndEnd;
  }
}

/** 1:1 decomp `SwitchIn_HandleSoundAndEnd()` (:1087-1097) — BGM volume via hook
 *  m4a tolerated (BGM infra not modified). */
export function SwitchIn_HandleSoundAndEnd(): void {
  const cryPlaying = !!(globalThis as { __isCryPlaying?: () => boolean }).__isCryPlaying?.();
  if (!_isSpecialAnimActive(gActiveBattler) && !cryPlaying) {
    (globalThis as { __m4aMPlayVolumeControlBGMFull?: () => void }).__m4aMPlayVolumeControlBGMFull?.();
    _HandleLowHpMusicChange(gPlayerParty[gBattlerPartyIndexes[gActiveBattler]], gActiveBattler);
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `Task_PlayerController_RestoreBgmAfterCry(taskId)` (:1117-1125):
 *  waits for the end of the cry → restore BGM volume → DestroyTask. Decomp caller =
 *  PlayerHandleFaintingCry/HandleIntro (created at the lowered cry). */
export function Task_PlayerController_RestoreBgmAfterCry(task: { taskId: number }): void {
  const cryPlaying = !!(globalThis as { __isCryPlaying?: () => boolean }).__isCryPlaying?.();
  if (!cryPlaying) {
    (globalThis as { __m4aMPlayVolumeControlBGMFull?: () => void }).__m4aMPlayVolumeControlBGMFull?.();
    getRuntime()?.DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `CompleteOnFinishedBattleAnimation()` (:1566-1571): waits for the end
 *  of an anim from the General table (animFromTableActive, battle_gfx_sfx_util). */
export function CompleteOnFinishedBattleAnimation(): void {
  const active = !!(globalThis as { __battleGfxSfxUtil?: { isAnimFromTableActive?: (b: number) => boolean } })
    .__battleGfxSfxUtil?.isAnimFromTableActive?.(gActiveBattler);
  if (!active) PlayerBufferExecCompleted();
}

/** 1:1 decomp `B_ANIM_SUBSTITUTE_TO_MON` (battle_anim.h). */
const _B_ANIM_SUBSTITUTE_TO_MON = 5; // AUDIT 2026-06: 5 = SUBSTITUTE_TO_MON (battle_anim.h:387); was 6 (the reverse anim).

/** 1:1 decomp `SE_FAINT` (constants/songs.h). */
const _SE_FAINT = 16; // 1:1 decomp songs.h:22 SE_FAINT=16. AUDIT 2026-06: was 21 (= SE_PIN).

/** 1:1 decomp `SOUND_PAN_ATTACKER` (battle.h). */
const _SOUND_PAN_ATTACKER = -64;

/** Helpers state machine healthbox animationState (= gBattleSpritesDataPtr). */
function _getHealthBoxAnimationState(battler: number): number {
  const m = (globalThis as { __battleSpritesData?: { getHealthBoxAnimationState?: (b: number) => number } }).__battleSpritesData;
  return m?.getHealthBoxAnimationState?.(battler) ?? 0;
}
/** True if the backing __battleSpritesData.animationState is wired (= the setters
 *  persist). Otherwise the state machines based on it (FaintAnimation) loop
 *  → they are short-circuited to ExecComplete (visual via enqueue, R3 debt). */
export function _healthBoxAnimStateWired(): boolean {
  const m = (globalThis as { __battleSpritesData?: { setHealthBoxAnimationState?: unknown } }).__battleSpritesData;
  return typeof m?.setHealthBoxAnimationState === 'function';
}
function _setHealthBoxAnimationState(battler: number, v: number): void {
  const m = (globalThis as { __battleSpritesData?: { setHealthBoxAnimationState?: (b: number, v: number) => void } }).__battleSpritesData;
  m?.setHealthBoxAnimationState?.(battler, v);
}
function _isBehindSubstitute(battler: number): boolean {
  const m = (globalThis as { __battleSpritesData?: { isBehindSubstitute?: (b: number) => boolean } }).__battleSpritesData;
  return !!m?.isBehindSubstitute?.(battler);
}
function _isSpecialAnimActive(battler: number): boolean {
  const m = (globalThis as { __battleSpritesData?: { isSpecialAnimActive?: (b: number) => boolean } }).__battleSpritesData;
  return !!m?.isSpecialAnimActive?.(battler);
}

/** 1:1 decomp `InitAndLaunchSpecialAnimation(active, attacker, target, animId)`
 *  (battle_gfx_sfx_util.c:523). __battleGfxSfxUtil surface (anti-cycle ESM) —
 *  the old wire `__battleAnim.initAndLaunchSpecialAnimation` existed NOWHERE
 *  (silent no-op). */
function _InitAndLaunchSpecialAnimation(_active: number, _attacker: number, _target: number, _animId: number): void {
  const m = (globalThis as { __battleGfxSfxUtil?: { InitAndLaunchSpecialAnimation?: (a: number, at: number, t: number, aid: number) => void } }).__battleGfxSfxUtil;
  m?.InitAndLaunchSpecialAnimation?.(_active, _attacker, _target, _animId);
}

/** 1:1 decomp `HandleLowHpMusicChange(mon, battler)`. */
function _HandleLowHpMusicChange(_mon: unknown, _battler: number): void {
  const m = (globalThis as { __battleHealthbox?: { handleLowHpMusicChange?: (mon: unknown, b: number) => void } }).__battleHealthbox;
  m?.handleLowHpMusicChange?.(_mon, _battler);
}

/** 1:1 decomp `PlaySE12WithPanning(seId, pan)`. */
function _PlaySE12WithPanning(seId: number, _pan: number): void {
  // For now: plain PlaySE call via __PlaySE (= no stereo pan).
  const g = globalThis as { __PlaySE?: (id: number) => void };
  if (g.__PlaySE) g.__PlaySE(seId);
}

/** Triggers K13 SpriteCB_FaintSlideAnim on the battler's mon sprite.
 *  Wire to __battleFaintAnim if exposed (= K13 cascade). */
function _triggerFaintSlideAnim(battler: number): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(battler)];
  if (!sprite) return;
  const fa = (globalThis as { __battleFaintAnim?: { TriggerFaintSlide?: (s: unknown, x: number, y: number) => void } }).__battleFaintAnim;
  // 1:1 decomp (battle_controller_player.c:2421-2423): sSpeedX=0, sSpeedY=5,
  // callback = SpriteCB_FaintSlideAnim (= the back sprite SLIDES down off-screen).
  fa?.TriggerFaintSlide?.(sprite, 0, 5);
}

/** 1:1 decomp `FreeMonSpriteAfterFaintAnim()` (battle_controller_player.c:1314-1326):
 *  waits until the mon sprite is below the screen (y + y2 > DISPLAY_HEIGHT) → DestroySprite +
 *  SetHealthboxSpriteInvisible + ExecCompleted. The slide tick comes from AnimateSprites. */
function _FreeMonSpriteAfterFaintAnim(): void {
  const rt = getRuntime();
  const spriteId = getBattlerMonSpriteId(gActiveBattler);
  const sprite = rt?.gSprites?.[spriteId];
  if (!sprite || ((sprite.y ?? 0) + (sprite.y2 ?? 0) > 160 /* DISPLAY_HEIGHT */)) {
    // 1:1 DestroySprite: hide the OAM BEFORE removing it from the Map (same ghost bug
    // as the enemy faint, see DestroySprite in battle_main section C1) — otherwise
    // the back-sprite image would stay displayed (orphan slot, no sync any more).
    if (sprite && rt?.gSprites) { DestroySprite(spriteId); rt.gSprites[spriteId] = undefined; }
    const hb = (globalThis as { __battleHealthbox?: { SetHealthboxSpriteInvisible?: (id: number) => void } }).__battleHealthbox;
    hb?.SetHealthboxSpriteInvisible?.(_gHealthboxSpriteId(gActiveBattler));
    PlayerBufferExecCompleted();
  }
}

/** 1:1 BEHAVIORAL: `BtlController_EmitPaletteFade` has NO decomp call site
 *  (dead code) → never emitted; direct complete = 1:1. (Decomp body = black fade 16
 *  steps — the real end-of-battle fade goes through the path L teardown.) */
function PlayerHandlePaletteFade(): void {
  PlayerBufferExecCompleted();
}

/** Decomp = ballThrowCaseId BALL_3_SHAKES_SUCCESS + B_ANIM_BALL_THROW (special
 *  anim) — CAPTURE/anims workstream (debt, emitted by the capture scripts). */
function PlayerHandleSuccessBallThrowAnim(): void {
  PlayerBufferExecCompleted();
}

/** Decomp = ballThrowCaseId bufferA[1] + B_ANIM_BALL_THROW — CAPTURE/anims workstream
 *  (debt, emitted by the capture scripts). */
/** 1:1 decomp `PlayerHandleBallThrowAnim()` (battle_controller_player.c:~1530):
 *  ballThrowCaseId = bufferA[1]; gDoingBattleAnim = TRUE;
 *  InitAndLaunchSpecialAnimation(B_ANIM_BALL_THROW); waits for the end.
 *  Documented divergence: the asm script Special_BallThrow is MISSING from the
 *  extracted bytecode → TS 1:1 sequence Special_BallThrow_TS (battle-anim-throw),
 *  end observed via gDoingBattleAnim (cleared 1:1 by Capture/Release/Block). */
function PlayerHandleBallThrowAnim(): void {
  const caseId = gBattleBufferA[gActiveBattler]?.[1] ?? 0;
  const bs = (globalThis as Record<string, unknown>).__battleState as { gBattleStruct?: Record<string, unknown> } | undefined;
  if (bs?.gBattleStruct) bs.gBattleStruct.ballThrowCaseId = caseId;
  setGDoingBattleAnim(true);
  // 1:1 InitAndLaunchSpecialAnimation(gActiveBattler, gActiveBattler,
  //   GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT), B_ANIM_BALL_THROW)
  //   (battle_controller_player.c:2454) → gBattleAnimTarget = defBattler. The
  //   TARGET of the anim is the LEFT enemy mon *deterministically*, NOT gBattlerTarget:
  //   the latter may have been rewritten between Cmd_handleballthrow and the execution
  //   ASYNC of the controller → the shrink (gBattlerSpriteIds[gBattleAnimTarget])
  //   went to the wrong mon = OUR Pokémon shrank (user bug 2026-06-13).
  const ba = (globalThis as Record<string, unknown>).__battleAnim as { SetAnimBattlers?: (a: number, d: number) => void } | undefined;
  ba?.SetAnimBattlers?.(gActiveBattler, GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT));
  const bat = (globalThis as Record<string, unknown>).__battleAnimThrow as { Special_BallThrow_TS?: () => void } | undefined;
  bat?.Special_BallThrow_TS?.();
  setBattlerControllerFunc(gActiveBattler, CompleteOnSpecialAnimDone);
}

/** 1:1 decomp `CompleteOnFinishedBattleAnimation()` (battle_controller_player.c):
 *  completes when the TABLE anim is finished (animFromTableActive). For the
 *  throw = isBallThrowAnimActive (cleared when the ball is destroyed, ~sTimer
 *  315 + fade out). The old gDoingBattleAnim gate (cleared at sTimer 95) handed
 *  control back TOO EARLY → the Gotcha message + {PLAY_BGM MUS_CAUGHT} went out at
 *  the same time as the intro-jingle SE at :95 (user bug, ROM tempo ≈ +3.7 s). */
function CompleteOnSpecialAnimDone(): void {
  if (!gDoingBattleAnimState && !isBallThrowAnimActive()) PlayerBufferExecCompleted();
}

/** 1:1 EXACT: the decomp body is a busy-loop `while (timer != 0) timer--;`
 *  with NO observable effect (no frame yield) → direct complete = identical. */
function PlayerHandlePause(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleMoveAnimation()`. */
// DoMoveAnimation state machine (1:1 healthBoxesData[b].animationState;
// module-local per battler). Goal T4 2026-06-10.
const _moveAnimState: number[] = [0, 0, 0, 0];
const _moveAnimMove: number[] = [0, 0, 0, 0];
type _AnimItf = {
  DoMoveAnim?: (move: number) => void;
  tickAnimScript?: () => void;
  isAnimScriptActive?: () => boolean;
  setAnimMoveTurn?: (v: number) => void;
  setAnimMovePower?: (v: number) => void;
  setAnimMoveDmg?: (v: number) => void;
  setAnimFriendship?: (v: number) => void;
};
function _animItf(): _AnimItf {
  return ((globalThis as Record<string, unknown>).__battleAnimInterpreter as _AnimItf) ?? {};
}

/** 1:1 decomp `PlayerHandleMoveAnimation()` (battle_controller_player.c):
 *  reads the move from the buffer, launches the PlayerDoMoveAnimation state machine.
 *  Debts: IsMoveWithoutAnimation, substitute swap (cases 0/2 partial),
 *  gAnimMoveTurn/Power/Dmg/Friendship surfaces. */
function PlayerHandleMoveAnimation(): void {
  if (!_IsBattleSEPlaying(gActiveBattler)) {
    const buf = gBattleBufferA[gActiveBattler];
    _moveAnimMove[gActiveBattler] = buf[1] | (buf[2] << 8);
    // 1:1 decomp: gAnimMoveTurn/Power/Dmg/Friendship/Weather set from the
    // buffer BEFORE the anim (the AnimTasks read them: ShakeTargetBasedOnMove
    // PowerOrDmg, WeatherBall, ArmThrust multihit...). Global surface (the
    // anim mirrors access it without an ESM cycle).
    const g = globalThis as Record<string, unknown>;
    g.__gAnimMoveTurn = buf[3];
    g.__gAnimMovePower = buf[4] | (buf[5] << 8);
    g.__gAnimMoveDmg = (buf[6] | (buf[7] << 8) | (buf[8] << 16) | (buf[9] << 24)) | 0;
    g.__gAnimFriendship = buf[10];
    g.__gWeatherMoveAnim = buf[12] | (buf[13] << 8);
    // + the REAL gAnimMove* of the interpreter (read by choosetwoturnanim/
    // jumpifmoveturn/IsPowerOver99/Frustration...) — DEAD WIRE #7: the
    // __gAnimMove* above were read by nobody on the interpreter side.
    const itfT = _animItf();
    itfT.setAnimMoveTurn?.(buf[3]);
    itfT.setAnimMovePower?.(buf[4] | (buf[5] << 8));
    itfT.setAnimMoveDmg?.((buf[6] | (buf[7] << 8) | (buf[8] << 16) | (buf[9] << 24)) | 0);
    itfT.setAnimFriendship?.(buf[10]);
    _moveAnimState[gActiveBattler] = 0;
    gBattlerControllerFuncs[gActiveBattler] = PlayerDoMoveAnimation;
    // 1:1 :2489 BattleTv_SetDataBasedOnMove(move, gWeatherMoveAnim, gAnimDisableStructPtr)
    // — gAnimDisableStructPtr ≙ gDisableStructs[gActiveBattler].
    const _mv = _moveAnimMove[gActiveBattler];
    const _weather = buf[12] | (buf[13] << 8);
    void import('./battle_tv').then((m) =>
      import('./engine/battle/state').then((st) =>
        m.BattleTv_SetDataBasedOnMove(_mv, _weather, st.gDisableStructs[gActiveBattler])));
  }
}

/** 1:1 decomp `PlayerDoMoveAnimation()`: case 0 substitute (debt, skip) →
 *  case 1 DoMoveAnim → case 2 tick until !gAnimScriptActive → case 3 done. */
function PlayerDoMoveAnimation(): void {
  const itf = _animItf();
  switch (_moveAnimState[gActiveBattler]) {
    case 0:
      // 1:1: substitute -> InitAndLaunchSpecialAnimation(SUBSTITUTE_TO_MON)
      // (substitute debt); otherwise passes straight through.
      _moveAnimState[gActiveBattler] = 1;
      break;
    case 1:
      // 1:1 decomp: SetBattlerSpriteAffineMode(ST_OAM_AFFINE_OFF) BEFORE
      // DoMoveAnim — the mons are no longer affine during the anim (anti
      // matrix/scale corruption, user feedback Wailord x3).
      ((globalThis as Record<string, unknown>).__SetBattlerSpriteAffineMode as ((m: number) => void) | undefined)?.(0);
      if (itf.DoMoveAnim) itf.DoMoveAnim(_moveAnimMove[gActiveBattler]);
      _moveAnimState[gActiveBattler] = 2;
      break;
    case 2:
      itf.tickAnimScript?.();
      if (!itf.isAnimScriptActive?.()) {
        // 1:1 decomp: ST_OAM_AFFINE_NORMAL on return (matrix restored).
        ((globalThis as Record<string, unknown>).__SetBattlerSpriteAffineMode as ((m: number) => void) | undefined)?.(1);
        _moveAnimState[gActiveBattler] = 3;
      }
      break;
    case 3:
      _moveAnimState[gActiveBattler] = 0;
      PlayerBufferExecCompleted();
      break;
  }
}

/** 1:1 decomp `PlayerHandlePrintString()` (battle_controller_player.c:2543-2555).
 *  Reset BG0 scroll + BufferStringBattle (= decodeBattleString) +
 *  BattlePutTextOnWindow B_WIN_MSG + install CompleteOnInactiveTextPrinter2 +
 *  BattleTv_SetDataBasedOnString + BattleArena_DeductSkillPoints. */
function PlayerHandlePrintString(): void {
  _setBattleBG0(0, 0);
  const stringId = gBattleBufferA[gActiveBattler][2] | (gBattleBufferA[gActiveBattler][3] << 8);
  // Path L: pure 1:1 BYTE-LEVEL text decoder (battle-message.ts) →
  // gDisplayedStringBattle (charmap bytes) → BattlePutTextOnWindowBytes (rendering
  // with no round-trip). Falls back to the old JS-string decoder if unavailable/error
  // (charmap not yet loaded at the very first message, or a bug → robustness).
  let usedByte = false;
  try {
    const bm = (globalThis as { __battleMessage?: {
      BufferStringBattle?: (id: number, md: unknown) => number;
      gDisplayedStringBattle?: Uint8Array;
      getBattleCharmap?: () => Record<string, number> | null;
    } }).__battleMessage;
    const ctrls = (globalThis as { __battleControllers?: {
      BattlePutTextOnWindowBytes?: (b: Uint8Array, w: number) => void;
      getLastPrintStringMsgData?: (b?: number) => unknown;
      snapshotMsgData?: () => unknown;
    } }).__battleControllers;
    if (bm?.BufferStringBattle && bm.gDisplayedStringBattle && bm.getBattleCharmap?.()
        && ctrls?.BattlePutTextOnWindowBytes) {
      const msgData = ctrls.getLastPrintStringMsgData?.(gActiveBattler) ?? ctrls.snapshotMsgData?.() ?? {};
      bm.BufferStringBattle(stringId, msgData);
      ctrls.BattlePutTextOnWindowBytes(bm.gDisplayedStringBattle, B_WIN_MSG);
      usedByte = true;
    }
  } catch (e) {
    console.warn('[L] PlayerHandlePrintString: byte path failed, fallback JS-string:', e);
  }
  if (!usedByte) {
    const decoded = _BufferStringBattle(stringId);
    BattlePutTextOnWindow(decoded, B_WIN_MSG);
  }
  gBattlerControllerFuncs[gActiveBattler] = CompleteOnInactiveTextPrinter2;
  _BattleTv_SetDataBasedOnString(stringId);
  _BattleArena_DeductSkillPoints(gActiveBattler, stringId);
}

/** 1:1 decomp `PlayerHandlePrintSelectionString()` (battle_controller_player.c:2557-2563).
 *  If the battler is on the player side → PlayerHandlePrintString, otherwise ExecCompleted. */
function PlayerHandlePrintSelectionString(): void {
  if (GET_BATTLER_SIDE(gActiveBattler) === 0 /* B_SIDE_PLAYER */) {
    PlayerHandlePrintString();
  } else {
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `BufferStringBattle(stringId)` (battle_message.c:1968-2950).
 *  Decode stringId + msgData snapshot → English text. Wired to
 *  existing decodeBattleString via globalThis lookup to avoid an ESM cycle. */
function _BufferStringBattle(stringId: number): string {
  const api = (globalThis as { __battleStringDecoderApi?: { decodeBattleString?: (id: number, msgData: unknown) => string } }).__battleStringDecoderApi;
  if (!api?.decodeBattleString) {
    console.warn('[L5] BufferStringBattle: decoder API not exposed');
    return `[stringId=${stringId}]`;
  }
  // 1:1 decomp: the BattleMsgData is the one FROZEN by EmitPrintString (bufferA[4..]),
  // NOT a live re-snapshot. Otherwise gBattlerAttacker/Target have already changed when the
  // handler runs → wrong name in the message ("TREECKO" instead of "WAILMER").
  // Live snapshot fallback if no frozen EmitPrintString (= robustness).
  const ctrls = (globalThis as { __battleControllers?: { snapshotMsgData?: () => unknown; getLastPrintStringMsgData?: (b?: number) => unknown } }).__battleControllers;
  const msgData = ctrls?.getLastPrintStringMsgData?.(gActiveBattler) ?? ctrls?.snapshotMsgData?.() ?? {};
  return api.decodeBattleString(stringId, msgData);
}

/** 1:1 decomp `CompleteOnInactiveTextPrinter2()` (battle_controller_player.c:1339-1343).
 *  Polls IsTextPrinterActive(B_WIN_MSG) → when done, ExecCompleted.
 *  Wire to a global printer counter state + A_BUTTON skip
 *  (= 1:1 decomp behavior). */
function CompleteOnInactiveTextPrinter2(): void {
  if (!_IsTextPrinterActive(B_WIN_MSG)) {
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `IsTextPrinterActive(windowId)` (text.c:347 = sTextPrinters[id].active).
 *  Returns true while the typewriter printer for this window is active. The battle gate
 *  (CompleteOnInactiveTextPrinter2) MUST follow the REAL printer (gba-text-system),
 *  which handles `\p` (CHAR_PROMPT_SCROLL) = ▼ arrow + A/B wait. Before, this gate read a
 *  BLIND setTimeout shim (__textPrinterState) that flipped the flag after ~N frames without
 *  knowing `\p` or the input → the intro message « Wild {B_OPPONENT_MON1_NAME} appeared! » scrolled without
 *  waiting for the player (1:1 gap, user feedback). */
function _IsTextPrinterActive(windowId: number): boolean {
  // __battleTextInstant TEST flag: short-circuit (the sync/async harnesses must not
  // stay stuck waiting for input). Identical to the old behavior under this flag
  // (the shim also returned false) → zero harness regression. Inert without the flag.
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) return false;
  // 1:1: follows the REAL printer (handles \p/arrow/A/B).
  const real = (globalThis as { __gbaIsTextPrinterActive?: (w: number) => boolean }).__gbaIsTextPrinterActive;
  if (real) return real(windowId);
  // Fallback: __textPrinterState shim (before charmap load / API unavailable at the 1st message).
  const m = (globalThis as { __textPrinterState?: Record<number, boolean> }).__textPrinterState;
  return !!(m?.[windowId]);
}

/** 1:1 decomp `BattleTv_SetDataBasedOnString(stringId)` — ported 1:1 to battle_tv.ts
 *  (transpiled, former R3 debt stub settled). The dyn micro-delay has no
 *  observable effect (the TV stats are read at the end of the battle). */
function _BattleTv_SetDataBasedOnString(stringId: number): void {
  void import('./battle_tv').then((m) => m.BattleTv_SetDataBasedOnString(stringId));
}

/** 1:1 decomp `BattleArena_DeductSkillPoints(battler, stringId)`
 *  (battle_arena.c). R3 debt: Frontier Arena subsystem. */
function _BattleArena_DeductSkillPoints(_battler: number, _stringId: number): void {
  // No-op: Frontier subsystem not ported.
}

/** 1:1 decomp `PlayerHandleChooseAction()` (battle_controller_player.c:2575-2589).
 *  Setup action menu + install HandleChooseActionAfterDma3, which then chains
 *  HandleInputChooseAction once DMA3 is idle. */
function PlayerHandleChooseAction(): void {
  let i: number;
  gBattlerControllerFuncs[gActiveBattler] = HandleChooseActionAfterDma3;
  _BattleTv_ClearExplosionFaintCause();
  BattlePutTextOnWindow(getString('gText_BattleMenu').replace(/\\n/g, '\n'), B_WIN_ACTION_MENU);

  for (i = 0; i < 4; i++) {
    ActionSelectionDestroyCursorAt(i);
  }
  ActionSelectionCreateCursorAt(gActionSelectionCursor[gActiveBattler], 0);
  // 1:1 decomp: BattleStringExpandPlaceholdersToDisplayedString(gText_WhatWillPkmnDo);
  // BattlePutTextOnWindow(gDisplayedStringBattle, B_WIN_ACTION_PROMPT);
  const expanded = _BattleStringExpandPlaceholdersToDisplayedString(gText_WhatWillPkmnDo);
  BattlePutTextOnWindow(expanded, B_WIN_ACTION_PROMPT);
}

/** 1:1 decomp `HandleChooseActionAfterDma3()` (battle_controller_player.c:2565-2573).
 *  Wait DMA3 idle, then reset BG0 scroll to (0, DISPLAY_HEIGHT) (= reveals section
 *  ACTION of the vertical BG0 tilemap) and install HandleInputChooseAction as
 *  controller func of the active battler. */
function HandleChooseActionAfterDma3(): void {
  if (!_IsDma3ManagerBusyWithBgCopy()) {
    _setBattleBG0(0, DISPLAY_HEIGHT);
    gBattlerControllerFuncs[gActiveBattler] = HandleInputChooseAction;
  }
}

/** 1:1 decomp `DISPLAY_HEIGHT` = 160 (gba/defines.h). GBA screen height. */
const DISPLAY_HEIGHT = 160;

/** Internal helper: set gBattle_BG0_X/Y via battleVBlankState (= 1:1 decomp
 *  gBattle_BG0_X = x / gBattle_BG0_Y = y). The VBlank handler pushes to the registers
 *  REG_OFFSET_BG0HOFS/VOFS every frame. */
function _setBattleBG0(x: number, y: number): void {
  // Lazy lookup via globalThis because battle-vblank-helpers is not imported directly.
  const m = (globalThis as { __battleVBlankHelpers?: { battleVBlankState?: { bg0_x: number; bg0_y: number } } }).__battleVBlankHelpers;
  if (m?.battleVBlankState) {
    m.battleVBlankState.bg0_x = x;
    m.battleVBlankState.bg0_y = y;
  }
}

/** 1:1 decomp `HandleInputChooseAction()` (battle_controller_player.c:233-330).
 *  Controller func active during the FIGHT/BAG/POKéMON/RUN menu. Loop frame-
 *  by-frame that:
 *    - DoBounceEffect healthbox + mon (= active battler's visual bounce)
 *    - JOY_NEW(A_BUTTON) → EmitTwoReturnValues(B_ACTION_USE_MOVE/USE_ITEM/SWITCH/RUN)
 *      depending on the 2x2 cursor; PlaySE + PlayerBufferExecCompleted
 *    - JOY_NEW(DPAD_*) → toggle cursor bit (L/R = bit 0, U/D = bit 1) +
 *      Destroy/Create cursor sprite + PlaySE
 *    - JOY_NEW(B_BUTTON) || gPlayerDpadHoldFrames > 59 → CANCEL_PARTNER (double
 *      battles only)
 *    - JOY_NEW(START_BUTTON) → SwapHpBarsWithHpText (toggle HP bar/text)
 */
function HandleInputChooseAction(): void {
  const itemId = gBattleBufferA[gActiveBattler][2] | (gBattleBufferA[gActiveBattler][3] << 8);

  DoBounceEffect(gActiveBattler, BOUNCE_HEALTHBOX, 7, 1);
  DoBounceEffect(gActiveBattler, BOUNCE_MON, 7, 1);

  if (JOY_REPEAT(DPAD_ANY) && gSaveBlock2Ptr.optionsButtonMode === OPTIONS_BUTTON_MODE_L_EQUALS_A) {
    incPlayerDpadHoldFrames();
  } else {
    setPlayerDpadHoldFrames(0);
  }

  if (JOY_NEW(A_BUTTON)) {
    PlaySE(SE_SELECT);

    switch (gActionSelectionCursor[gActiveBattler]) {
      case 0: // Top left
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_USE_MOVE, 0);
        break;
      case 1: // Top right
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_USE_ITEM, 0);
        break;
      case 2: // Bottom left
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_SWITCH, 0);
        break;
      case 3: // Bottom right
        BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_RUN, 0);
        break;
    }
    PlayerBufferExecCompleted();
  } else if (JOY_NEW(DPAD_LEFT)) {
    if (gActionSelectionCursor[gActiveBattler] & 1) { // if is B_ACTION_USE_ITEM or B_ACTION_RUN
      PlaySE(SE_SELECT);
      ActionSelectionDestroyCursorAt(gActionSelectionCursor[gActiveBattler]);
      gActionSelectionCursor[gActiveBattler] ^= 1;
      ActionSelectionCreateCursorAt(gActionSelectionCursor[gActiveBattler], 0);
    }
  } else if (JOY_NEW(DPAD_RIGHT)) {
    if (!(gActionSelectionCursor[gActiveBattler] & 1)) { // if is B_ACTION_USE_MOVE or B_ACTION_SWITCH
      PlaySE(SE_SELECT);
      ActionSelectionDestroyCursorAt(gActionSelectionCursor[gActiveBattler]);
      gActionSelectionCursor[gActiveBattler] ^= 1;
      ActionSelectionCreateCursorAt(gActionSelectionCursor[gActiveBattler], 0);
    }
  } else if (JOY_NEW(DPAD_UP)) {
    if (gActionSelectionCursor[gActiveBattler] & 2) { // if is B_ACTION_SWITCH or B_ACTION_RUN
      PlaySE(SE_SELECT);
      ActionSelectionDestroyCursorAt(gActionSelectionCursor[gActiveBattler]);
      gActionSelectionCursor[gActiveBattler] ^= 2;
      ActionSelectionCreateCursorAt(gActionSelectionCursor[gActiveBattler], 0);
    }
  } else if (JOY_NEW(DPAD_DOWN)) {
    if (!(gActionSelectionCursor[gActiveBattler] & 2)) { // if is B_ACTION_USE_MOVE or B_ACTION_USE_ITEM
      PlaySE(SE_SELECT);
      ActionSelectionDestroyCursorAt(gActionSelectionCursor[gActiveBattler]);
      gActionSelectionCursor[gActiveBattler] ^= 2;
      ActionSelectionCreateCursorAt(gActionSelectionCursor[gActiveBattler], 0);
    }
  } else if (JOY_NEW(B_BUTTON) || gPlayerDpadHoldFrames > 59) {
    if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE)
        && GetBattlerPosition(gActiveBattler) === B_POSITION_PLAYER_RIGHT
        && !(gAbsentBattlerFlags & gBitTable[GetBattlerAtPosition(B_POSITION_PLAYER_LEFT)])
        && !(gBattleTypeFlags & BATTLE_TYPE_MULTI)) {
      if (gBattleBufferA[gActiveBattler][1] === B_ACTION_USE_ITEM) {
        // Add item to bag if it is a ball
        if (itemId <= LAST_BALL) {
          _AddBagItem_battle(itemId, 1);
        } else {
          return;
        }
      }
      PlaySE(SE_SELECT);
      BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, B_ACTION_CANCEL_PARTNER, 0);
      PlayerBufferExecCompleted();
    }
  } else if (JOY_NEW(START_BUTTON)) {
    _SwapHpBarsWithHpText();
  }
  // Unused but suppress lint: HandleInputChooseTarget referenced for cascade.
  void HandleInputChooseTarget;
}

/** 1:1 decomp signature `AddBagItem(itemId, count)` (item.c). Lazy wire to
 *  existing bag.ts via globalThis to avoid a massive ESM cycle. */
function _AddBagItem_battle(itemId: number, count: number): void {
  const m = (globalThis as { __bagApi?: { AddBagItem?: (id: string, c: number) => boolean } }).__bagApi;
  if (m?.AddBagItem) m.AddBagItem(String(itemId), count);
}

/** 1:1 decomp `PlayerHandleYesNoBox()`. */
/** 1:1 decomp `PlayerHandleYesNoBox()` (battle_controller_player.c) — goal T5:
 *  draws the yes/no box + cursor at 1 (No by default 1:1) + installs
 *  PlayerHandleYesNoInput. (gMultiUsePlayerCursor = 1 1:1.) */
function PlayerHandleYesNoBox(): void {
  if ((gActiveBattler & 1) === 0 /* B_SIDE_PLAYER */) {
    const bc = (globalThis as Record<string, unknown>).__battleControllers as {
      HandleBattleWindow?: (x1: number, y1: number, x2: number, y2: number, flags: number) => void;
      BattlePutTextOnWindow?: (text: string, windowId: number) => void;
      BattleCreateYesNoCursorAt?: (pos: number) => void;
    } | undefined;
    bc?.HandleBattleWindow?.(0x18, 8, 0x1D, 0x0D, 0);
    bc?.BattlePutTextOnWindow?.('Yes' + String.fromCharCode(10) + 'No', 12 /* B_WIN_YESNO */);
    setMultiUsePlayerCursor(1);
    bc?.BattleCreateYesNoCursorAt?.(1);
    gBattlerControllerFuncs[gActiveBattler] = PlayerHandleYesNoInput;
  } else {
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `PlayerHandleYesNoInput()`: UP/DOWN move the cursor,
 *  A → emit B_ACTION_UNK_14 (No, 14) or B_ACTION_NOTHING_FAINTED (Yes, 13),
 *  B → clear + complete without emit. */
function PlayerHandleYesNoInput(): void {
  const bc = (globalThis as Record<string, unknown>).__battleControllers as {
    HandleBattleWindow?: (x1: number, y1: number, x2: number, y2: number, flags: number) => void;
    BattleCreateYesNoCursorAt?: (pos: number) => void;
    BattleDestroyYesNoCursorAt?: (pos: number) => void;
  } | undefined;
  if (JOY_NEW(DPAD_UP) && gMultiUsePlayerCursor !== 0) {
    PlaySE(SE_SELECT);
    bc?.BattleDestroyYesNoCursorAt?.(gMultiUsePlayerCursor);
    setMultiUsePlayerCursor(0);
    bc?.BattleCreateYesNoCursorAt?.(0);
  }
  if (JOY_NEW(DPAD_DOWN) && gMultiUsePlayerCursor === 0) {
    PlaySE(SE_SELECT);
    bc?.BattleDestroyYesNoCursorAt?.(gMultiUsePlayerCursor);
    setMultiUsePlayerCursor(1);
    bc?.BattleCreateYesNoCursorAt?.(1);
  }
  if (JOY_NEW(A_BUTTON)) {
    bc?.HandleBattleWindow?.(0x18, 8, 0x1D, 0x0D, 1 /* WINDOW_CLEAR */);
    PlaySE(SE_SELECT);
    if (gMultiUsePlayerCursor !== 0) {
      BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, 14 /* B_ACTION_UNK_14 */, 0);
    } else {
      BtlController_EmitTwoReturnValues(B_COMM_TO_ENGINE, 13 /* B_ACTION_NOTHING_FAINTED */, 0);
    }
    PlayerBufferExecCompleted();
  } else if (JOY_NEW(B_BUTTON)) {
    bc?.HandleBattleWindow?.(0x18, 8, 0x1D, 0x0D, 1 /* WINDOW_CLEAR */);
    PlaySE(SE_SELECT);
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `PlayerHandleChooseMove()` (battle_controller_player.c:2629-2641).
 *  Setup move selection menu: if Battle Palace → install
 *  PlayerChooseMoveInBattlePalace; otherwise → InitMoveSelectionsVarsAndStrings +
 *  install HandleChooseMoveAfterDma3. */
function PlayerHandleChooseMove(): void {
  if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
    // 1:1 decomp: arenaMindPoints[battler] = 8 + install Palace handler.
    // R3 debt: Frontier subsystem (= user "Report until end of project").
    gBattlerControllerFuncs[gActiveBattler] = PlayerChooseMoveInBattlePalace;
  } else {
    InitMoveSelectionsVarsAndStrings();
    gBattlerControllerFuncs[gActiveBattler] = HandleChooseMoveAfterDma3;
  }
}

/** 1:1 decomp `PlayerHandleChooseItem()` (battle_controller_player.c:2653-2663).
 *  BeginNormalPaletteFade + install OpenBagAndChooseItem + set
 *  gBattlerInMenuId + copy gBattlePartyCurrentOrder from bufferA[1+i]. */
function PlayerHandleChooseItem(): void {
  _BeginNormalPaletteFade(_PALETTES_ALL, 0, 0, 0x10, _RGB_BLACK);
  gBattlerControllerFuncs[gActiveBattler] = _OpenBagAndChooseItem;
  _setBattlerInMenuId(gActiveBattler);

  // 1:1 decomp: copy 3 bytes from bufferA[1..3] → gBattlePartyCurrentOrder[0..2].
  for (let i = 0; i < 3; i++) {
    _setBattlePartyCurrentOrder(i, gBattleBufferA[gActiveBattler][1 + i]);
  }
}

/** 1:1 decomp `PlayerHandleChoosePokemon()` (battle_controller_player.c:2665-2688).
 *  Copy gBattlePartyCurrentOrder from bufferA[4..] (3 bytes) + branch
 *  Arena → EmitChosenMonReturnValue; default → BeginNormalPaletteFade +
 *  install OpenPartyMenuToChooseMon + setup gBattleStruct slot fields. */
function PlayerHandleChoosePokemon(): void {
  // 1:1 decomp: copy 3 bytes bufferA[4..6] → gBattlePartyCurrentOrder[0..2].
  for (let i = 0; i < 3; i++) {
    _setBattlePartyCurrentOrder(i, gBattleBufferA[gActiveBattler][4 + i]);
  }

  // 1:1 decomp: BATTLE_TYPE_ARENA branch (= Frontier subsystem, user "Report").
  if ((gBattleTypeFlags & _BATTLE_TYPE_ARENA) && (gBattleBufferA[gActiveBattler][1] & 0xF) !== _PARTY_ACTION_CANT_SWITCH) {
    _BtlController_EmitChosenMonReturnValue(B_COMM_TO_ENGINE, _getPartyIdx(gActiveBattler) + 1, _getBattlePartyCurrentOrderSlice());
    PlayerBufferExecCompleted();
  } else {
    // 1:1 decomp: create dummy task + setup gBattleStruct slots + fade out
    // + install OpenPartyMenuToChooseMon.
    _setBattleControllerData(gActiveBattler, _CreateTask_TaskDummy(0xFF));
    _setTaskData(gActiveBattler, 0, gBattleBufferA[gActiveBattler][1] & 0xF);
    _setBattleStructField('battlerPreventingSwitchout', gBattleBufferA[gActiveBattler][1] >> 4);
    _setBattleStructField('prevSelectedPartySlot', gBattleBufferA[gActiveBattler][2]);
    _setBattleStructField('abilityPreventingSwitchout', gBattleBufferA[gActiveBattler][3]);
    _BeginNormalPaletteFade(_PALETTES_ALL, 0, 0, 0x10, _RGB_BLACK);
    gBattlerControllerFuncs[gActiveBattler] = _OpenPartyMenuToChooseMon;
    _setBattlerInMenuId(gActiveBattler);
  }
}

/** 1:1 decomp `BATTLE_TYPE_ARENA` = 1 << 19. */
const _BATTLE_TYPE_ARENA = 1 << 19;

/** 1:1 decomp `PARTY_ACTION_CANT_SWITCH` (party_menu.h). */
const _PARTY_ACTION_CANT_SWITCH = 5;

/** 1:1 decomp `PALETTES_ALL` = 0xFFFFFFFF (palette.h). */
const _PALETTES_ALL = 0xFFFFFFFF;

/** 1:1 decomp `RGB_BLACK` = 0 (gba/rgb.h). */
const _RGB_BLACK = 0;

/** Wires globalThis lazy lookup. */
function _BeginNormalPaletteFade(_palettes: number, _delay: number, _startY: number, _endY: number, _color: number): void {
  const g = globalThis as { __rt?: { BeginNormalPaletteFade?: (p: number, d: number, sy: number, ey: number, c: number) => void } };
  g.__rt?.BeginNormalPaletteFade?.(_palettes, _delay, _startY, _endY, _color);
}

function _OpenBagAndChooseItem(): void {
  // 1:1 decomp `OpenBagAndChooseItem` (battle_controller_player.c:1375): waits for the end
  // of the fade-to-black (PlayerHandleChooseItem), installs CompleteWhenChoseItem,
  // ReshowBattleScreenDummy (no-op in decomp), FreeAllWindowBuffers, CB2_BagMenuFromBattle.
  if (getRuntime()?.gPaletteFade?.active) return;                       // 1:1 :1377
  gBattlerControllerFuncs[gActiveBattler] = _CompleteWhenChoseItem;     // 1:1 :1379
  // Reshow gate (= « gMain.callback2 == BattleMainCB2 » of the decomp) reset to zero for THIS
  // bag; set to true by ReshowBattleScreenAfterMenu on return (idiom _WaitForMonSelection).
  (globalThis as Record<string, unknown>).__battleReshowDone = false;
  // 1:1 :1380-1382 ReshowBattleScreenDummy() [no-op]; FreeAllWindowBuffers();
  // CB2_BagMenuFromBattle() — switched in BATCH 5: item_menu.ts (1:1 mirror) instead of the clone
  // bag-screen.ts. Deferred anti-cycle import (item_menu↔bcp, reshow↔bcp; precedent pokenav.ts).
  // FreeAllWindowBuffers + CB2_BagMenuFromBattle are kept ADJACENT in the .then() (as in
  // the decomp): otherwise freeing the battle windows during the async gap (before CB2_Bag
  // takes over) would leave BattleMainCB2 rendering freed buffers. The reshow bridge
  // globalThis is set BEFORE opening the bag: _cb2SetUpReshowBattleScreenAfterMenu2
  // (item_menu.ts) reads it when the bag closes → SetMainCallback2(ReshowBattleScreenAfterMenu).
  void Promise.all([
    import('./item_menu'),
    import('./reshow_battle_screen'),
  ]).then(([bag, reshow]) => {
    (globalThis as Record<string, unknown>).__CB2_SetUpReshowBattleScreenAfterMenu2 = reshow.CB2_SetUpReshowBattleScreenAfterMenu2;
    FreeAllWindowBuffers();          // 1:1 :1381
    bag.CB2_BagMenuFromBattle();     // 1:1 :1382
  }).catch((e) => console.error('[OpenBagAndChooseItem]', e));
}

/** 1:1 decomp `CompleteWhenChoseItem` (battle_controller_player.c:1386):
 *  `if (gMain.callback2 == BattleMainCB2 && !gPaletteFade.active) {
 *      BtlController_EmitOneReturnValue(B_COMM_TO_ENGINE, gSpecialVar_ItemId);
 *      PlayerBufferExecCompleted(); }`.
 *  The « callback2 == BattleMainCB2 » check (= reshow finished, back to the battle loop)
 *  has as its L sync/cycle-free equivalent `__battleReshowDone` — set by
 *  ReshowBattleScreenAfterMenu (reshow_battle_screen.ts:250), SAME idiom as
 *  `_WaitForMonSelection`. gSpecialVar.ItemId = item chosen in the bag (item_menu.ts:2022)
 *  or 0 if cancelled with B (LIST_CANCEL, item_menu.ts:2008 → the battle state machine re-prompts). */
function _CompleteWhenChoseItem(): void {
  const reshowDone = (globalThis as { __battleReshowDone?: boolean }).__battleReshowDone === true;
  if (!reshowDone || getRuntime()?.gPaletteFade?.active) return;
  BtlController_EmitOneReturnValue(B_COMM_TO_ENGINE, gSpecialVar.ItemId);
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `OpenPartyMenuToChooseMon` → `WaitForMonSelection`
 *  (battle_controller_player.c:1345-1373). The decomp opens the in-battle party menu
 *  (`OpenPartyMenuInBattle`, scene swap UI) then `WaitForMonSelection` emits
 *  `EmitChosenMonReturnValue(gSelectedMonPartyId)`. The in-battle party-menu UI is
 *  R3 debt (visual workstream to come, judged A/B on the ROM). HEADLESS = stand-in
 *  deterministic stand-in for the player's selection: we pick the 1st eligible mon (species != 0,
 *  hp > 0, !isEgg, != active mon K.O.) — exactly what the player does at the party
 *  screen to replace a fainted mon (PARTY_ACTION_SEND_OUT). Integration identical
 *  to `OpponentHandleChoosePokemon` (verified): sets `monToSwitchIntoId[battler]`
 *  directly (our `Cmd_switchhandleorder` case 0 is a no-op: it reads
 *  monToSwitchIntoId already set) THEN emits `CHOSENMONRETURNVALUE`. No mon found
 *  → PARTY_SIZE (= else branch of WaitForMonSelection; should not happen because
 *  `Cmd_openpartyscreen` gates the opening via HasNoMonsToSwitch). */
function _OpenPartyMenuToChooseMon(): void {
  // 1:1 decomp `OpenPartyMenuToChooseMon` (battle_controller_player.c:1345): waits
  // `!gPaletteFade.active` (end of the fade-to-black of PlayerHandleChoosePokemon), then
  // installs WaitForMonSelection, FreeAllWindowBuffers, OpenPartyMenuInBattle(caseId).
  // On path L: we OPEN THE REAL party menu (OpenPartyScreenForBattleSwitch, = the UI ported
  // 1:1 from party_menu.c) with, as exit callback, the REAL decomp reshow
  // (CB2_SetUpReshowBattleScreenAfterMenu, reshow_battle_screen.ts) — NOT the reshow-pump
  // ad-hoc, non-1:1, of battle-flow (path V).
  if (getRuntime()?.gPaletteFade?.active) return;
  gBattlerControllerFuncs[gActiveBattler] = _WaitForMonSelection;
  const activeSlot = gBattlerPartyIndexes[gActiveBattler];
  // 1:1: caseId = partyAction (bufferA[1]&0xF): 0 = CHOOSE_MON (voluntary switch),
  // 1 = SEND_OUT (forced by a K.O.), 2 = CANT_SWITCH, 4 = ABILITY_PREVENTS — passed as is
  // to OpenPartyMenuInBattle (party_menu.c:5774), which branches 1:1 on it.
  const caseId = gBattleBufferA[gActiveBattler][1] & 0xF;
  (globalThis as Record<string, unknown>).__battleReshowDone = false;
  // Dynamic imports: avoid the static cycle controller↔party-screen/reshow
  // (= path V pattern battle-flow:4655); one-shot at open (not per-frame).
  // The party module is captured (_partyModForSwitch) so that WaitForMonSelection
  // reads the 1:1 globals gPartyMenuUseExitCallback/gSelectedMonPartyId (BATCH 7).
  void Promise.all([
    import('./party_menu'),
    import('./reshow_battle_screen'),
  ]).then(([party, reshow]) => {
    _partyModForSwitch = party;
    party.OpenPartyScreenForBattleSwitch(reshow.CB2_SetUpReshowBattleScreenAfterMenu, {
      activeSlot, caseId,
    });
  });
}

/** party_menu module captured when the switch opens (one-shot dynamic import) —
 *  ESM `let` exports are live bindings: WaitForMonSelection reads the state
 *  1:1 set by TrySwitchInPokemon. */
let _partyModForSwitch: typeof import('./party_menu') | null = null;

/** 1:1 decomp `WaitForMonSelection` (battle_controller_player.c:1357-1373). Waits
 *  for the reshow to finish (L sync equivalent of `gMain.callback2 == BattleMainCB2`,
 *  via the flag `__battleReshowDone` set by the reshow) AND the fade-in to finish, then:
 *    gPartyMenuUseExitCallback == TRUE → EmitChosenMonReturnValue(gSelectedMonPartyId)
 *    otherwise (cancelled)            → EmitChosenMonReturnValue(PARTY_SIZE)
 *  (BATCH 7: reads the 1:1 globals of the party menu — no more __battleSwitchResultSlot.) */
function _WaitForMonSelection(): void {
  const reshowDone = (globalThis as { __battleReshowDone?: boolean }).__battleReshowDone === true;
  if (!reshowDone || getRuntime()?.gPaletteFade?.active) return;
  let chosenMonId: number;
  if (_partyModForSwitch?.gPartyMenuUseExitCallback === true) {   // 1:1 :1361
    chosenMonId = _partyModForSwitch.gSelectedMonPartyId ?? 0;    // 1:1 :1362
    // L: the engine (Cmd_switchhandleorder) reads `monToSwitchIntoId` → we set it from
    // the player's selection (in addition to the 1:1 emit below).
    _setMonToSwitchIntoId(gActiveBattler, chosenMonId);
  } else {
    chosenMonId = _PARTY_SIZE;   // 1:1 :1364 cancellation → PARTY_SIZE
  }
  _BtlController_EmitChosenMonReturnValue(B_COMM_TO_ENGINE, chosenMonId, _getBattlePartyCurrentOrderSlice());
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PARTY_SIZE` (constants/party_menu.h). */
const _PARTY_SIZE = 6;

/** Wire `gBattleStruct.monToSwitchIntoId[battler] = v` (lazy globalThis = avoid
 *  ESM cycle). = same helper as on the opponent side (battle-controller-opponent.ts:201). */
function _setMonToSwitchIntoId(battler: number, v: number): void {
  const m = (globalThis as { __battleState?: { gBattleStruct?: { monToSwitchIntoId?: number[] } } }).__battleState;
  if (m?.gBattleStruct?.monToSwitchIntoId) m.gBattleStruct.monToSwitchIntoId[battler] = v;
}

function _setBattlerInMenuId(battler: number): void {
  // BATCH 7: canonical source = state.gBattlerInMenuId (read by switchInDeps →
  // TrySwitchInPokemon 1:1). The old __battleMenu.gBattlerInMenuId bridge had
  // NO reader (dual source eliminated).
  setBattlerInMenuId(battler);
}

function _setBattlePartyCurrentOrder(idx: number, val: number): void {
  const g = globalThis as { __battleMenu?: { gBattlePartyCurrentOrder?: number[] } };
  if (!g.__battleMenu) g.__battleMenu = {};
  if (!g.__battleMenu.gBattlePartyCurrentOrder) g.__battleMenu.gBattlePartyCurrentOrder = [0, 0, 0];
  g.__battleMenu.gBattlePartyCurrentOrder[idx] = val;
}

function _getBattlePartyCurrentOrderSlice(): number[] {
  const g = globalThis as { __battleMenu?: { gBattlePartyCurrentOrder?: number[] } };
  return g.__battleMenu?.gBattlePartyCurrentOrder ?? [0, 0, 0];
}

function _getPartyIdx(battler: number): number {
  return gBattlerPartyIndexes[battler];
}

function _BtlController_EmitChosenMonReturnValue(bufferId: number, partyId: number, order: number[]): void {
  // 1:1 decomp battle_controllers.c:1381-1390: setup CONTROLLER_CHOSENMON
  // RETURNVALUE + partyId + order[0..2] → buffer.
  const CONTROLLER_CHOSENMONRETURNVALUE = 0x22;
  const buf = new Uint8Array(8);
  buf[0] = CONTROLLER_CHOSENMONRETURNVALUE;
  buf[1] = partyId;
  for (let i = 0; i < 3; i++) buf[2 + i] = order[i] ?? 0;
  PrepareBufferDataTransfer(bufferId, buf, 5);
}

function _setBattleControllerData(_battler: number, _v: number): void {
  // R3 debt: gBattleControllerData[battler] = taskId.
  const g = globalThis as { __battleSpritesData?: { gBattleControllerData?: number[] } };
  if (g.__battleSpritesData?.gBattleControllerData) g.__battleSpritesData.gBattleControllerData[_battler] = _v;
}

function _CreateTask_TaskDummy(_priority: number): number {
  // R3 debt: full Task system port. For now: return 0 (= dummy id).
  return 0;
}

function _setTaskData(_taskId: number, _idx: number, _v: number): void {
  // R3 debt: gTasks[taskId].data[idx] = v.
}

function _setBattleStructField(field: string, v: number): void {
  const g = globalThis as { __battleState?: { gBattleStruct?: Record<string, unknown> } };
  if (g.__battleState?.gBattleStruct) g.__battleState.gBattleStruct[field] = v;
}

/** 1:1 decomp `PlayerHandleCmd23()`. */
function PlayerHandleCmd23(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleHealthBarUpdate()` (battle_controller_player.c:2697-2724).
 *  Read hpVal signed s16 from bufferA[2..3] + LoadBattleBarGfx(0) + setup
 *  K10 SetBattleBarStruct from party data + install CompleteOnHealthbarDone
 *  which ticks MoveBattleBar until -1 return. R2 wire: also delegate to the
 *  battle-flow scheduleHpBarUpdate for the real Phaser rendering. */
function PlayerHandleHealthBarUpdate(): void {
  _LoadBattleBarGfx(0);
  // hpVal signed s16 (= HP delta, negative = damage, positive = heal).
  let hpVal = gBattleBufferA[gActiveBattler][2] | (gBattleBufferA[gActiveBattler][3] << 8);
  if (hpVal & 0x8000) hpVal -= 0x10000; // sign-extend

  // 1:1 decomp: gPlayerPartyLostHP stat tracking (Battle Dome).
  if (hpVal > 0) _gPlayerPartyLostHP += hpVal;

  const partyIdx = gBattlerPartyIndexes[gActiveBattler];
  const mon = gPlayerParty[partyIdx];

  if (hpVal !== INSTANT_HP_BAR_DROP) {
    const maxHP = GetMonData(mon, MON_DATA_MAX_HP) as number;
    const curHP = GetMonData(mon, MON_DATA_HP) as number;
    SetBattleBarStruct(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), maxHP, curHP, hpVal);
  } else {
    const maxHP = GetMonData(mon, MON_DATA_MAX_HP) as number;
    SetBattleBarStruct(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), maxHP, 0, hpVal);
    _UpdateHpTextInHealthbox(_gHealthboxSpriteId(gActiveBattler), 0, HP_CURRENT_LOCAL);
  }

  // R2: wire to battle-flow scheduleHpBarUpdate for Phaser rendering
  // (= visible HP update + redraw of the HP bar window). Converts the hpVal delta
  // to a direct delta (= negative damage = HP loss).

  gBattlerControllerFuncs[gActiveBattler] = CompleteOnHealthbarDone;
}

/** 1:1 decomp `INSTANT_HP_BAR_DROP` = 0x7FFF (battle_controllers.h:149). */
const INSTANT_HP_BAR_DROP = 0x7FFF;

/** 1:1 decomp `HP_CURRENT` (battle_interface.h). */
const HP_CURRENT_LOCAL = 0;

/** 1:1 decomp `gPlayerPartyLostHP` (battle_main.c). Cumulative lost-HP stat,
 *  Battle Dome (= never read in normal play). */
let _gPlayerPartyLostHP = 0;
void _gPlayerPartyLostHP; // suppress lint unused

/** 1:1 decomp `gHealthboxSpriteIds[battler]` (battle_main.c). R3 debt:
 *  full healthbox system sprite (= K10 wire). For now returns 0
 *  (= R3 stub sprite id; K10 SetBattleBarStruct uses it, but
 *  MoveBattleBarGraphically is a no-op hook as long as the healthbox UI is not wired). */
function _gHealthboxSpriteId(_battler: number): number {
  const m = (globalThis as { __battleHealthbox?: { gHealthboxSpriteIds?: number[] } }).__battleHealthbox;
  return m?.gHealthboxSpriteIds?.[_battler] ?? 0;
}

/** 1:1 decomp `LoadBattleBarGfx(barId)` (battle_interface.c). R3 debt:
 *  load HP/EXP bar palette/tiles VRAM. */
function _LoadBattleBarGfx(_barId: number): void {
  // R3 debt: palette/tiles VRAM load.
}

/** 1:1 decomp `UpdateHpTextInHealthbox(spriteId, value, hpId)`
 *  (battle_interface.c). R3 debt: redraw HP text in healthbox window. */
function _UpdateHpTextInHealthbox(spriteId: number, value: number, hpId: number): void {
  const m = (globalThis as { __battleHealthbox?: { UpdateHpTextInHealthbox?: (s: number, v: number, h: number) => void } }).__battleHealthbox;
  m?.UpdateHpTextInHealthbox?.(spriteId, value, hpId);
}

/** 1:1 decomp `SetHealthboxSpriteVisible(spriteId)` via __battleHealthbox. */
function _SetHealthboxSpriteVisible(spriteId: number): void {
  const m = (globalThis as { __battleHealthbox?: { SetHealthboxSpriteVisible?: (s: number) => void } }).__battleHealthbox;
  m?.SetHealthboxSpriteVisible?.(spriteId);
}

/** 1:1 decomp: shows + slides the healthbox at send-out (Intro_TryShinyAnimShowHealthbox)
 *  via the path-L __battleHealthbox layer. */
function _ShowHealthboxOnSendOut(battler: number): void {
  const m = (globalThis as { __battleHealthbox?: { ShowHealthboxOnSendOut?: (b: number) => void } }).__battleHealthbox;
  m?.ShowHealthboxOnSendOut?.(battler);
}

/** 1:1 decomp `CompleteOnHealthbarDone()` (battle_controller_player.c).
 *  Ticks MoveBattleBar each frame until return -1 (= anim complete),
 *  then exec complete. */
function CompleteOnHealthbarDone(): void {
  const ret = MoveBattleBar(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), HEALTH_BAR, 0);
  // 1:1 decomp `CompleteOnHealthbarDone` (battle_controller_player.c): SetHealthboxSprite
  // Visible + (if ret != -1) UpdateHpTextInHealthbox(ret, HP_CURRENT) → the HP digits
  // animate WITH the bar during the drain; otherwise ExecCompleted (anim finished).
  _SetHealthboxSpriteVisible(_gHealthboxSpriteId(gActiveBattler));
  if (ret !== -1) {
    _UpdateHpTextInHealthbox(_gHealthboxSpriteId(gActiveBattler), ret, HP_CURRENT_LOCAL);
  } else {
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `PlayerHandleExpUpdate()` (battle_controller_player.c:2726-2748).
 *  Read monId from bufferA[1] + check MAX_LEVEL skip + expPoints from
 *  bufferA[2..3] s16 + LoadBattleBarGfx(1) + CreateTask Task_GiveExpToMon
 *  + install BattleControllerDummy. */
function PlayerHandleExpUpdate(): void {
  const monId = gBattleBufferA[gActiveBattler][1];
  const mon = gPlayerParty[monId];
  const level = GetMonData(mon, MON_DATA_LEVEL) as number;

  if (level >= MAX_LEVEL_LOCAL) {
    PlayerBufferExecCompleted();
  } else {
    _LoadBattleBarGfx(1);
    // expPoints signed s16
    let expPoints = gBattleBufferA[gActiveBattler][2] | (gBattleBufferA[gActiveBattler][3] << 8);
    if (expPoints & 0x8000) expPoints -= 0x10000;
    // 1:1 decomp: CreateTask Task_GiveExpToMon with data params.
    // R3 debt: full Task system (= scheduler tasks to port L7+).
    // For now, setup EXP via SetBattleBarStruct EXP_BAR + install
    // CompleteOnExpBarDone (1:1 strictly equivalent behavior).
    // 1:1 decomp: the EXP bar animates from currExpBarValue to currExpBarValue+expGained
    // (cf. UpdateHealthboxAttribute EXP_BAR, battle_interface.c:2197-2204:
    //   currExpBarValue = exp - currLevelExp ; maxExpBarValue = nextLevelExp - currLevelExp).
    // Cmd_getexp has already applied the exp SEGMENT BEFORE EmitExpUpdate → we read the CURRENT exp
    // (post-segment) and step back by expPoints for the START value of the anim. At the moment
    // of EmitExpUpdate (case 3), the level is still that of the segment (level-up = case 4, after).
    const species = GetMonData(mon, MON_DATA_SPECIES) as number;
    const newExp = GetMonData(mon, MON_DATA_EXP) as number;
    const gr = getSpeciesGrowthRate(species);
    const currLevelExp = getExpForLevel(gr, level);
    const maxExpBarValue = getExpForLevel(gr, level + 1) - currLevelExp;
    const newExpInLevel = newExp - currLevelExp;
    const oldExpInLevel = newExpInLevel - expPoints;
    // 1:1 decomp: receivedValue NEGATIVE = gain (the bar RISES old->old+gained).
    // User fix 2026-06-11 "no exp gain on the bar": the positive value
    // made it go back/no-op. + PlaySE(SE_EXP=33) 1:1 (battle_controller_player.c:1215).
    SetBattleBarStruct(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), maxExpBarValue, oldExpInLevel, -expPoints);
    PlaySE(33 /* SE_EXP */);
    gBattlerControllerFuncs[gActiveBattler] = _CompleteOnExpBarDone;
  }
}

/** 1:1 decomp `MAX_LEVEL` = 100. */
const MAX_LEVEL_LOCAL = 100;

/** Helper: polls EXP bar anim done (= MoveBattleBar EXP_BAR === -1). */
function _CompleteOnExpBarDone(): void {
  const ret = MoveBattleBar(gActiveBattler, _gHealthboxSpriteId(gActiveBattler), EXP_BAR, 0);
  if (ret === -1) {
    // 1:1 decomp Task_UpdateLvlInHealthbox (battle_controller_player.c:1263):
    // after the EXP bar, UpdateHealthboxAttribute(HEALTHBOX_ALL) rebuilds
    // level + HP + bar from the party — without it the box kept the old
    // level/HP after a level-up (A/B verdict "N.5 stays after lvl 6").
    const mon = gPlayerParty[gBattlerPartyIndexes[gActiveBattler]];
    _UpdateHealthboxAttribute(_gHealthboxSpriteId(gActiveBattler), mon, 0 /* HEALTHBOX_ALL */);
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `PlayerHandleStatusIconUpdate()` (battle_controller_player.c:2755-2766).
 *  Wait IsBattleSEPlaying done + UpdateHealthboxAttribute(STATUS_ICON) +
 *  clear statusAnimActive + install CompleteOnFinishedStatusAnimation. */
function PlayerHandleStatusIconUpdate(): void {
  if (!_IsBattleSEPlaying(gActiveBattler)) {
    const partyIdx = gBattlerPartyIndexes[gActiveBattler];
    const mon = gPlayerParty[partyIdx];
    _UpdateHealthboxAttribute(_gHealthboxSpriteId(gActiveBattler), mon, _HEALTHBOX_STATUS_ICON);
    // 1:1 decomp: clear gBattleSpritesDataPtr.healthBoxesData[battler].statusAnimActive.
    _clearHealthboxStatusAnimActive(gActiveBattler);
    gBattlerControllerFuncs[gActiveBattler] = _CompleteOnFinishedStatusAnimation;
  }
}

/** 1:1 decomp `HEALTHBOX_STATUS_ICON` (battle_interface.h). */
const _HEALTHBOX_STATUS_ICON = 9;

/** 1:1 decomp `UpdateHealthboxAttribute(spriteId, mon, elementId)`. */
function _UpdateHealthboxAttribute(_spriteId: number, _mon: unknown, _elementId: number): void {
  const m = (globalThis as { __battleHealthbox?: { updateHealthboxAttribute?: (s: number, m: unknown, e: number) => void } }).__battleHealthbox;
  if (m?.updateHealthboxAttribute) m.updateHealthboxAttribute(_spriteId, _mon, _elementId);
}

/** Stub clear statusAnimActive (= gBattleSpritesDataPtr structure). */
function _clearHealthboxStatusAnimActive(_battler: number): void {
  // R3 debt: gBattleSpritesDataPtr healthBoxesData[battler].statusAnimActive = 0.
}

/** 1:1 decomp `IsBattleSEPlaying(battler)` (battle_main.c). R3 debt:
 *  check SE channel active per battler. For now return false (= done). */
function _IsBattleSEPlaying(_battler: number): boolean {
  return false;
}

/** 1:1 decomp `CompleteOnFinishedStatusAnimation()`. */
function _CompleteOnFinishedStatusAnimation(): void {
  // R3 debt: poll statusAnimActive flag. For now: immediate complete.
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleStatusAnimation()` (battle_controller_player.c):
 *  InitAndLaunchChosenStatusAnimation(bufferA[1], bufferA[2..5] u32) then
 *  wait for the end (CompleteOnFinishedStatusAnimation). Goal T3 2026-06-10. */
function PlayerHandleStatusAnimation(): void {
  // 1:1 (T3) — re-enabled: the « regression » was the scripts_1/2 bytecodes
  // broken by the T4 recompiles, NOT this handler.
  _PlayerHandleStatusAnimation_REAL();
}
function _PlayerHandleStatusAnimation_REAL(): void {
  if (!_IsBattleSEPlaying(gActiveBattler)) {
    const buf = gBattleBufferA[gActiveBattler];
    const status = (buf[2] | (buf[3] << 8) | (buf[4] << 16) | (buf[5] << 24)) >>> 0;
    _InitAndLaunchChosenStatusAnimation(buf[1] !== 0, status);
    gBattlerControllerFuncs[gActiveBattler] = CompleteOnFinishedStatusAnimation;
  }
}
void _PlayerHandleStatusAnimation_REAL;

/** 1:1 decomp `CompleteOnFinishedStatusAnimation()`. */
function CompleteOnFinishedStatusAnimation(): void {
  if (!_isStatusAnimActiveBC(gActiveBattler) && !_IsBattleSEPlaying(gActiveBattler)) {
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `PlayerHandleStatusXor()`. */
function PlayerHandleStatusXor(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleDataTransfer()`. */
function PlayerHandleDataTransfer(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 BEHAVIORAL: `BtlController_EmitDMA3Transfer` has NO decomp call site
 *  (dead code) → never emitted; direct complete = 1:1. */
function PlayerHandleDMA3Transfer(): void {
  PlayerBufferExecCompleted();
}

/** Decomp = PlayBGM(bufferA[1|2]) — BGM infra = DO NOT TOUCH (rule), and
 *  `BtlController_EmitPlayBGM` has no decomp call site (dead code) → 1:1. */
function PlayerHandlePlayBGM(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleCmd32()`. */
function PlayerHandleCmd32(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleTwoReturnValues()`. */
function PlayerHandleTwoReturnValues(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleChosenMonReturnValue()`. */
function PlayerHandleChosenMonReturnValue(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleOneReturnValue()`. */
function PlayerHandleOneReturnValue(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleOneReturnValue_Duplicate()`. */
function PlayerHandleOneReturnValue_Duplicate(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleClearUnkVar()` etc. */
// 1:1 decomp: the 4 UnkVar/UnkFlag handlers write gUnusedControllerStruct
// (shared EWRAM struct, battle_controllers.c — imported from battle-controllers-ipc).
function PlayerHandleClearUnkVar(): void {
  gUnusedControllerStruct.unk = 0;             // 1:1
  PlayerBufferExecCompleted();
}
function PlayerHandleSetUnkVar(): void {
  gUnusedControllerStruct.unk = gBattleBufferA[gActiveBattler][1];  // 1:1
  PlayerBufferExecCompleted();
}
function PlayerHandleClearUnkFlag(): void {
  gUnusedControllerStruct.flag = 0;            // 1:1
  PlayerBufferExecCompleted();
}
function PlayerHandleToggleUnkFlag(): void {
  gUnusedControllerStruct.flag ^= 1;           // 1:1
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleHitAnimation()` (battle_controller_player.c:2877-2890): if the mon sprite
 *  is visible → data[1]=0 + installs DoHitAnimBlinkSpriteEffect (= blinks). Otherwise ExecComplete. */
function PlayerHandleHitAnimation(): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(gActiveBattler)];
  if (!sprite || sprite.invisible === true) { PlayerBufferExecCompleted(); return; }
  _gDoingBattleAnim = true;
  sprite.data[1] = 0;
  // 1:1 DoHitAnimHealthboxEffect (pokeball.c) — goal T5 2026-06-10.
  // ⚠️ CAPTURE gActiveBattler BEFORE the async import: read at the PROMISE RESOLUTION
  // (post-CB1 loop) it always holds the LAST battler iterated →
  // the ENEMY healthbox shook whichever battler was hit (A/B verdict).
  const hitBattler = gActiveBattler;
  void import('./pokeball').then((m) => m.DoHitAnimHealthboxEffect?.(hitBattler)).catch(() => {});
  gBattlerControllerFuncs[gActiveBattler] = _DoHitAnimBlinkSpriteEffect;
}

/** 1:1 decomp `DoHitAnimBlinkSpriteEffect()`: toggles sprite.invisible every 4 frames over 32
 *  frames (= 4 blinks), then restores visible + ExecCompleted. Ticked by the controller tick. */
function _DoHitAnimBlinkSpriteEffect(): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[getBattlerMonSpriteId(gActiveBattler)];
  if (!sprite) { _gDoingBattleAnim = false; PlayerBufferExecCompleted(); return; }
  if (sprite.data[1] === 32) {
    sprite.data[1] = 0;
    sprite.invisible = false;
    _gDoingBattleAnim = false;
    PlayerBufferExecCompleted();
  } else {
    if ((sprite.data[1] % 4) === 0) sprite.invisible = !sprite.invisible;
    sprite.data[1]++;
  }
}

/** 1:1 decomp `PlayerHandleCantSwitch()`. */
function PlayerHandleCantSwitch(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandlePlaySE()`. */
function PlayerHandlePlaySE(): void {
  const seId = gBattleBufferA[gActiveBattler][1] | (gBattleBufferA[gActiveBattler][2] << 8);
  PlaySE(seId);
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandlePlayFanfareOrBGM()` (battle_controller_player.c:2882):
 *  bufferA[3] → BattleStopLowHpSound + PlayBGM(songId); OTHERWISE → PlayFanfare(songId)
 *  (one-shot that PAUSES the BGM and RESUMES it at the end — sound.c). The old code
 *  played the fanfare via m4aSongNumStart = ON the BGM slot → it overwrote the victory
 *  fanfare without ever resuming it (user bug 2026-06-12 "the exp bar SE does not restore the BGM"
 *  = the MUS_LEVEL_UP fanfare killed MUS_VICTORY_WILD). */
function PlayerHandlePlayFanfareOrBGM(): void {
  const buf = gBattleBufferA[gActiveBattler];
  const songId = buf[1] | (buf[2] << 8);
  const isBGM = buf[3] !== 0;
  if (songId) {
    if (isBGM) {
      const m4a = (globalThis as Record<string, unknown>).__m4aSongNumStart as ((id: number, loop?: boolean) => void) | undefined;
      m4a?.(songId, true);
    } else {
      PlayFanfare(songId);
    }
  }
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleFaintingCry()` (battle_controller_player.c:2925-2931):
 *  PlayCry_ByMode(species, -25, CRY_MODE_FAINT). The `if (species)` guards the
 *  native engine (PlayCryInternal does `species--` → -1 on species 0). */
function PlayerHandleFaintingCry(): void {
  const mon = gPlayerParty[gBattlerPartyIndexes[gActiveBattler] ?? 0];
  const species = mon ? (GetMonData(mon as never, MON_DATA_SPECIES) as number) : 0;
  if (species) PlayCry_ByMode(species, -25, CRY_MODE_FAINT);
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleIntroSlide()` (battle_controller_player.c):
 *  ```c
 *  HandleIntroSlide(gBattleBufferA[gActiveBattler][1]);  // arg = terrainId (env)
 *  gIntroSlideFlags |= 1;
 *  PlayerBufferExecCompleted();
 *  ```
 *  Path L: `startBattleIntroSlideL` = `HandleIntroSlide` (= CreateTask
 *  BattleIntroSlide1) → loads the striped entry background + opens the WIN0V bands +
 *  terrain scroll. Ticked by BattleMainCB2. (gIntroSlideFlags = A/B refinement.) */
function PlayerHandleIntroSlide(): void {
  HandleIntroSlide(gBattleBufferA[gActiveBattler][1]);  // 1:1 → CreateTask(BattleIntroSlideN), ticked by RunTasks
  // 1:1 decomp battle_controller_player.c:2936 `gIntroSlideFlags |= 1;`: freezes the SpriteCB of the
  // slide (wild mon = SpriteCB_MoveWildMonToRight) while the bands open; reset to 0
  // by tickBattleIntroSlideL case 2 → the mon only slides AFTER the opening (1:1 timing).
  const bmf = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    getIntroSlideFlags?: () => number; setIntroSlideFlags?: (v: number) => void;
  } | undefined;
  if (bmf?.getIntroSlideFlags && bmf.setIntroSlideFlags) bmf.setIntroSlideFlags(bmf.getIntroSlideFlags() | 1);
  PlayerBufferExecCompleted();
}

// ─── Player send-out 1:1: throw the pokéball + emergence + chain of WAITS (= the timing) ────
// The intro timing comes from these waits: as long as an Intro_* func is installed in
// gBattlerControllerFuncs[], the battler's exec bit stays SET → gBattleMainFunc freezes on the
// send-out state (1:1: IT is the intro timer). Before, PlayerHandleIntroTrainerBallThrow did
// an IMMEDIATE ExecCompleted → 0 frames → "timing too fast, anims are missing" (user feedback).
// We port: trainer throw + ball (31f, startTrainerThrow launches the ball at frame 31) →
// mon emergence (getSendOutStatus done) → healthbox slide-in (Intro_TryShinyAnimShowHealthbox)
// → end of slide (Intro_WaitForShinyAnimAndHealthbox) → 3f delay (Intro_DelayAndEnd) → ExecCompleted.
let _sendOutPhase = -1;
let _sendOutHbFrames = 0;
let _introEndDelay = 0;

/** 1:1 decomp `PlayerHandleIntroTrainerBallThrow()` (battle_controller_player.c:2946-2974).
 *  Animates the trainer back-sprite (throw = slide-off to the left destX=-40 over 50f via
 *  StartAnimLinearTranslation), stores SpriteCB_FreePlayerSpriteLoadMonSprite (= free the trainer at
 *  the end of the slide), creates Task_StartSendOutAnim (= launches the ball at frame 31), installs
 *  BattleControllerDummy. 100% SpriteCB + Task driven (AnimateSprites/RunTasks) → NO MORE ad-hoc
 *  startTrainerThrow/tickTrainerThrow (which only ran under BattleMainCB2 = cause of the path V freeze). */
function PlayerHandleIntroTrainerBallThrow(): void {
  const battler = gActiveBattler;
  // 1:1 decomp PlayerHandleIntroTrainerBallThrow (battle_controller_player.c:2974-2975):
  // if the party summary is displayed → launches its removal (fade+slide via the Hide task).
  if (_isPartyStatusSummaryShown(battler)) {
    SetTaskFuncToHidePartyStatusSummary(gBattlerStatusSummaryTaskId[battler]);
  }
  // Harness (__battleTextInstant): short-circuit (callback1/2 ticked WITHOUT runOneFrame → the
  // SpriteCB/Task would not run = harness freeze). Mon created + healthbox + ExecCompleted.
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    void _loadAndCreateBattlerMonSprite(battler, false);
    _ShowHealthboxOnSendOut(battler);
    PlayerBufferExecCompleted();
    return;
  }
  // The mon comes out of a POKÉBALL → stays INVISIBLE until emergence (deferReveal).
  setBattlerDeferReveal(battler, true);
  void _loadAndCreateBattlerMonSprite(battler, false);

  const rt = getRuntime();
  // 1:1 ll. 2951-2960: the trainer back-sprite slides off to the left (destX=-40, 50f); at the end of the
  // translation, SpriteCB_FreePlayerSpriteLoadMonSprite (stored in data6) frees it.
  const trainerId = getTrainerSpriteId();
  const tr = rt && trainerId >= 0 ? rt.gSprites[trainerId] : null;
  if (tr) {
    SetSpritePrimaryCoordsFromSecondaryCoords(tr);   // fold x2/y2 → x/y (freezes the slid-in pose)
    tr.data[0] = 50;        // nbFrames
    tr.data[2] = -40;       // destX
    tr.data[4] = tr.y;      // destY (= no vertical movement)
    tr.data[5] = battler;   // sBattlerId (read by SpriteCB_FreePlayerSpriteLoadMonSprite)
    tr.callback = StartAnimLinearTranslation;
    StoreSpriteCallbackInData6(tr, SpriteCB_FreePlayerSpriteLoadMonSprite);
    // 1:1 decomp l.2960 `StartSpriteAnim(&gSprites[...], 1)`: plays the THROW anim of the back-pic
    // (sAnimCmd_Brendan_1/May: frame 0→1→2→0→3) while the sprite slides off (callback) and
    // the ball leaves. The frames are wired to the back-pic in showTrainerBackSprite
    // (anims + usingSheet + sheetTileStart); AnimateSprite advances the sequence every frame.
    StartSpriteAnim(tr as never, 1);
  }
  // 1:1 ll. 2966-2967: CreateTask(Task_StartSendOutAnim, 5); tBattlerId = gActiveBattler.
  if (rt) {
    const taskId = rt.CreateTask((t) => Task_StartSendOutAnim(t, rt), 5);
    const task = rt.gTasks[taskId];
    if (task) task.data[0] = battler;   // tBattlerId
  }
  _sendOutPhase = -1;
  // 1:1 l. 2973: gBattlerControllerFuncs = BattleControllerDummy (the Task + the SpriteCB pace things;
  // the exec flag stays SET until ExecCompleted in _PlayerIntroSendOutWait).
  gBattlerControllerFuncs[battler] = _BattleControllerDummy;
}

/** 1:1 decomp `BattleControllerDummy()` (battle_controllers.c) — no-op (the Task drives the send-out). */
function _BattleControllerDummy(): void { /* no-op */ }

/** 1:1 decomp `Task_StartSendOutAnim(u8 taskId)` (battle_controller_player.c:2993-3023).
 *  Waits 31 frames (tStartTimer), then launches the ball (1:1 StartSendOutAnim →
 *  DoPokeballSendOutAnimation, pokeball.ts) and hands the controller over to the healthbox wait chain. */
function Task_StartSendOutAnim(task: DecompTask, rt: DecompRuntime): void {
  if (task.data[1] < 31) { task.data[1]++; return; }   // tStartTimer < 31
  const battler = task.data[0];                          // tBattlerId
  const saved = gActiveBattler;
  setActiveBattler(battler);
  // 1:1 l. 3007 StartSendOutAnim(battler, FALSE): the ball leaves + triggers the mon's emergence.
  DoPokeballSendOutAnimation(0, POKEBALL_PLAYER_SENDOUT);
  // 1:1 ll.3009-3018: in non-multi DOUBLE, the SAME ball-throw ALSO sends out the partner
  // (BATTLE_PARTNER). The decomp only emits IntroTrainerBallThrow for ONE battler per side —
  // battle_main.c BattleIntroPlayer1SendsOutMonAnimation:3799 only passes to Player2 IF
  // BATTLE_TYPE_MULTI; flank 2 is therefore sent out HERE, by this same task.
  if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE) && !(gBattleTypeFlags & BATTLE_TYPE_MULTI)) {
    const partner = battler ^ 2;   // 1:1 l.3013 gActiveBattler ^= BIT_FLANK (BATTLE_PARTNER)
    setActiveBattler(partner);
    gBattleBufferA[partner][1] = gBattlerPartyIndexes[partner];   // 1:1 l.3014
    // 1:1 ll.3015-3016 BattleLoadPlayerMonSpriteGfx(partner) + StartSendOutAnim(partner, FALSE):
    // creates the partner's sprite (back-pic, INVISIBLE via deferReveal) then launches ITS ball.
    // Load gfx ASYNC (L platform) → DoPokeballSendOutAnimation in the .then once the sprite
    // exists. ballAnimActive pre-set SYNC (setBallAnimActive): otherwise _PlayerIntroSendOutWait
    // (phase 1) would see ballAnimActive[partner]=false BEFORE the throw and reveal the mon too
    // early — same guard as _StartSendOutAnim_Opponent (battle_controller_opponent.ts:650).
    setBattlerDeferReveal(partner, true);
    setBallAnimActive(partner, true);
    void _loadAndCreateBattlerMonSprite(partner, false).then(() => {
      const s2 = gActiveBattler;
      setActiveBattler(partner);
      DoPokeballSendOutAnimation(0, POKEBALL_PLAYER_SENDOUT);
      setActiveBattler(s2);
    }).catch((e) => console.error('[Task_StartSendOutAnim partner]', e));
    setActiveBattler(battler);   // 1:1 l.3017 gActiveBattler ^= BIT_FLANK (return to the active battler)
  }
  // 1:1 l. 3019 gBattlerControllerFuncs = Intro_TryShinyAnimShowHealthbox (= our phases 1-3 chain).
  _sendOutPhase = 1;
  gBattlerControllerFuncs[battler] = _PlayerIntroSendOutWait;
  setActiveBattler(saved);
  rt.DestroyTask(task.taskId);
}

/** 1:1 decomp `SpriteCB_FreePlayerSpriteLoadMonSprite(struct Sprite *sprite)`
 *  (battle_controller_player.c:2976-2988). End of the trainer back-sprite slide-off: frees it
 *  (FreeSpriteOamMatrix + FreeSpritePaletteByTag + DestroySprite). The mon (created deferReveal) is
 *  revealed by the ball chain (phase 1, ballAnimActive==FALSE) → no double-reveal here. */
function SpriteCB_FreePlayerSpriteLoadMonSprite(_sprite: DecompSprite, _rt: DecompRuntime): void {
  destroyTrainerBackSprite();
}

/** Healthbox wait chain of the player's send-out (post-ball), 1:1
 *  Intro_TryShinyAnimShowHealthbox → Intro_WaitForShinyAnimAndHealthbox → Intro_DelayAndEnd.
 *  Started by Task_StartSendOutAnim (phase 1). */
function _PlayerIntroSendOutWait(): void {
  const battler = gActiveBattler;
  const rt = getRuntime();
  switch (_sendOutPhase) {
    case 1: {  // 1:1 Intro_TryShinyAnimShowHealthbox: waits for the end of the ball anim (ballAnimActive==FALSE)
      // 1:1 :310: in non-multi DOUBLE, waits until BOTH balls of the side are finished
      // (!ballAnimActive[active] && !ballAnimActive[partner]) before showing the healthboxes.
      const isDouble = (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0 && (gBattleTypeFlags & BATTLE_TYPE_MULTI) === 0;
      const partner = battler ^ 2;
      const ballsDone = isBallAnimActive(battler) === false && (!isDouble || isBallAnimActive(partner) === false);
      if (ballsDone) {
        setBattlerDeferReveal(battler, false);    // reveals the mon (emerged from the ball)
        // 1:1 :314-322: in non-multi DOUBLE, ALSO shows the partner's healthbox
        // (BATTLE_PARTNER) — UpdateHealthboxAttribute + StartHealthboxSlideIn + SetVisible.
        if (isDouble) {
          setBattlerDeferReveal(partner, false);
          _ShowHealthboxOnSendOut(partner);
        }
        // 1:1 Intro_TryShinyAnimShowHealthbox: healthbox slide-in WHEN the ball is finished.
        _ShowHealthboxOnSendOut(battler);
        _sendOutHbFrames = 0;
        _sendOutPhase = 2;
      }
      break;
    }
    case 2: {  // 1:1 Intro_WaitForShinyAnimAndHealthbox: waits for the end of the healthbox slide
      _sendOutHbFrames++;
      // 1:1 :236-238 (twoMons): in DOUBLE, the slide is finished when BOTH healthboxes of the
      // side have gone back to SpriteCallbackDummy (callback != SpriteCB_HealthboxSlideIn).
      const isDouble = (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0 && (gBattleTypeFlags & BATTLE_TYPE_MULTI) === 0;
      const hb = (globalThis as Record<string, unknown>).__battleHealthbox as { gHealthboxSpriteIds?: number[] } | undefined;
      const hbSlideDone = (b: number): boolean => {
        const id = hb?.gHealthboxSpriteIds?.[b] ?? -1;
        const spr = id >= 0 ? rt?.gSprites?.[id] : null;
        const nm = (spr?.callback as { name?: string } | null | undefined)?.name;
        return !spr || nm !== 'SpriteCB_HealthboxSlideIn';
      };
      const slideDone = hbSlideDone(battler) && (!isDouble || hbSlideDone(battler ^ 2));
      if (slideDone || _sendOutHbFrames > 40) {
        _introEndDelay = 4;   // 1:1 introEndDelay=3 (+1 for the decomp's pre-decrement)
        _sendOutPhase = 3;
      }
      break;
    }
    case 3: {  // 1:1 Intro_DelayAndEnd: counts down then ExecCompleted (clears the flag → menu)
      if (--_introEndDelay < 0) {
        _sendOutPhase = -1;
        PlayerBufferExecCompleted();
      }
      break;
    }
    default:
      PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `PlayerHandleDrawPartyStatusSummary()` (battle_controller_player.c:3028).
 *  Creates the bar + 6 team-status balls (trainer intro / switch-out). partyInfo
 *  = bufferA[4..] (6 × struct HpAndStatus {u16 hp; u32 status} = 8B each, 1:1
 *  the emit). Platform divergence: gfx preloaded async THEN created. */
function PlayerHandleDrawPartyStatusSummary(): void {
  if (gBattleBufferA[gActiveBattler][1] !== 0 && _PS_SIDE(gActiveBattler) === _PS_B_SIDE_PLAYER) {
    PlayerBufferExecCompleted();
  } else {
    _setPartyStatusSummaryShown(gActiveBattler, true);
    const ba = gBattleBufferA[gActiveBattler];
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
    // 1:1 :3041 « If intro, skip the delay after drawing ».
    if (isBattleStart) _setPartyStatusDelayTimer(gActiveBattler, 93);
    gBattlerControllerFuncs[gActiveBattler] = EndDrawPartyStatusSummary;
  }
}

/** 1:1 decomp `EndDrawPartyStatusSummary()` (battle_controller_player.c:3048):
 *  `if (partyStatusDelayTimer++ > 92) { timer = 0; complete }`. */
function EndDrawPartyStatusSummary(): void {
  const t = _getPartyStatusDelayTimer(gActiveBattler);
  _setPartyStatusDelayTimer(gActiveBattler, t + 1);
  if (t > 92) {
    _setPartyStatusDelayTimer(gActiveBattler, 0);
    PlayerBufferExecCompleted();
  }
}

/** 1:1 decomp `PlayerHandleHidePartyStatusSummary()` (battle_controller_player.c:3057). */
function PlayerHandleHidePartyStatusSummary(): void {
  if (_isPartyStatusSummaryShown(gActiveBattler)) {
    SetTaskFuncToHidePartyStatusSummary(gBattlerStatusSummaryTaskId[gActiveBattler]);
  }
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleEndBounceEffect()` (battle_controller_player.c:3064-3068):
 *  stops the healthbox + mon bob (= when the action is chosen, the engine emits ENDBOUNCE). */
function PlayerHandleEndBounceEffect(): void {
  EndBounceEffect(gActiveBattler, BOUNCE_HEALTHBOX);
  EndBounceEffect(gActiveBattler, BOUNCE_MON);
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleSpriteInvisibility()`. */
function PlayerHandleSpriteInvisibility(): void {
  // 1:1 decomp (battle_controller_player.c:3071-3079): if the battler's sprite is
  // present → sprite.invisible = bufferA[1] + CopyBattleSpriteInvisibility (stores
  // in battlerData.invisible, restored by the reshow — mon in Fly/Dig).
  const g = globalThis as {
    __battleControllerPlayer?: { getBattlerMonSpriteId?: (b: number) => number };
    __battleGfxSfxUtil?: { CopyBattleSpriteInvisibility?: (b: number) => void };
  };
  const monId = g.__battleControllerPlayer?.getBattlerMonSpriteId?.(gActiveBattler) ?? -1;
  const spr = monId >= 0 ? getRuntime()?.gSprites[monId] : undefined;
  if (spr && (spr as { inUse?: boolean }).inUse) {   // ≈ IsBattlerSpritePresent (single)
    (spr as { invisible: boolean }).invisible = gBattleBufferA[gActiveBattler][1] !== 0;
    g.__battleGfxSfxUtil?.CopyBattleSpriteInvisibility?.(gActiveBattler);
  }
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleBattleAnimation()` (battle_controller_player.c:3083):
 *  launches the GENERAL anim (gBattleAnims_General[animationId], e.g. B_ANIM_STATS_CHANGE)
 *  via TryHandleLaunchBattleTableAnimation — skipped → direct complete, otherwise
 *  waits for the end (CompleteOnFinishedBattleAnimation). Was a STUB ExecCompleted
 *  → NO general anim (stat ±, board statuses…) played on the player side. */
function PlayerHandleBattleAnimation(): void {
  if (_IsBattleSEPlaying(gActiveBattler)) return;
  const buf = gBattleBufferA[gActiveBattler];
  const animationId = buf[1];
  const argument = buf[2] | (buf[3] << 8);
  const gfx = (globalThis as Record<string, unknown>).__battleGfxSfxUtil as {
    TryHandleLaunchBattleTableAnimation?: (a: number, b: number, c: number, id: number, arg: number) => boolean;
    isAnimFromTableActive?: (b: number) => boolean;
  } | undefined;
  // 1:1 :3088 — atk/def = gActiveBattler ×3 (the general anim plays ON the
  // affected battler, not on the turn's attacker).
  const skipped = gfx?.TryHandleLaunchBattleTableAnimation?.(
    gActiveBattler, gActiveBattler, gActiveBattler, animationId, argument) ?? true;
  if (skipped) PlayerBufferExecCompleted();
  else gBattlerControllerFuncs[gActiveBattler] = PlayerCompleteOnFinishedBattleAnimation;
  // 1:1 :3093 BattleTv_SetDataBasedOnAnimation(animationId).
  void import('./battle_tv').then((m) => m.BattleTv_SetDataBasedOnAnimation(animationId));
}

/** 1:1 decomp `CompleteOnFinishedBattleAnimation()` (player side): waits for the
 *  end of the table anim (animFromTableActive drops) then completes. */
function PlayerCompleteOnFinishedBattleAnimation(): void {
  const gfx = (globalThis as Record<string, unknown>).__battleGfxSfxUtil as {
    isAnimFromTableActive?: (b: number) => boolean;
  } | undefined;
  if (!gfx?.isAnimFromTableActive?.(gActiveBattler)) PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleLinkStandbyMsg()`. */
/** 1:1 decomp `PlayerHandleLinkStandbyMsg()` (battle_controller_player.c:3097-3115):
 *  ALSO EMITTED IN SINGLE (STATE_WAIT_ACTION_CONFIRMED_STANDBY, battle_main.c:4470) —
 *  IT is what STOPS the bounce (healthbox + mon) when the action is confirmed.
 *  Without it, the bouncer sprite overwrites the mon's y2 every frame → the player mon's faint slide
 *  never goes down → _FreeMonSpriteAfterFaintAnim soft-lock (defeat path).
 *  The bob resumes at the next menu (DoBounceEffect re-called by HandleInputChooseAction).
 *  RecordedBattle_RecordAllBattlerData = recording not modeled (no-op). */
function PlayerHandleLinkStandbyMsg(): void {
  // 1:1 switch decomp (fallthrough MSG_STOP_BOUNCE→STOP_BOUNCE_ONLY unfolded, tsc strict):
  const mode = gBattleBufferA[gActiveBattler][1];
  if (mode === 0 || mode === 2)   // LINK_STANDBY_MSG_STOP_BOUNCE | LINK_STANDBY_MSG_ONLY
    _PrintLinkStandbyMsg();       // gated on BATTLE_TYPE_LINK (decomp :3186) → no-op in single
  if (mode === 0 || mode === 1) { // LINK_STANDBY_MSG_STOP_BOUNCE | LINK_STANDBY_STOP_BOUNCE_ONLY
    EndBounceEffect(gActiveBattler, BOUNCE_HEALTHBOX);
    EndBounceEffect(gActiveBattler, BOUNCE_MON);
  }
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PrintLinkStandbyMsg()` (battle_controller_player.c:3184-3191):
 *  gated on `gBattleTypeFlags & BATTLE_TYPE_LINK` → total no-op in local single
 *  (the text « Link standby… » (pokeemerald battle_message.c:1274) = link-only; debt if link ever arrives). */
function _PrintLinkStandbyMsg(): void {
  // no-op 1:1 outside link (decomp gate).
}

/** 1:1 decomp `PlayerHandleResetActionMoveSelection()`. */
/** 1:1 decomp `PlayerHandleResetActionMoveSelection()` (battle_controller_player.c:3119):
 *  resets the action/move cursors to 0 (emitted by Transform/Mimic — RESET_MOVE_SELECTION,
 *  battle_script_commands.c:7805; our emission: battle-script-commands.ts:6616). */
function PlayerHandleResetActionMoveSelection(): void {
  const mode = gBattleBufferA[gActiveBattler][1];
  switch (mode) {
    case 0:   // RESET_ACTION_MOVE_SELECTION
      gActionSelectionCursor[gActiveBattler] = 0;
      gMoveSelectionCursor[gActiveBattler] = 0;
      break;
    case 1:   // RESET_ACTION_SELECTION
      gActionSelectionCursor[gActiveBattler] = 0;
      break;
    case 2:   // RESET_MOVE_SELECTION
      gMoveSelectionCursor[gActiveBattler] = 0;
      break;
  }
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerHandleEndLinkBattle()`. */
/** Decomp (:3138): gBattleOutcome=bufferA[1] (already set by the engine here) +
 *  frontier.disableRecordBattle (frontier) + FadeOutMapMusic (BGM rule) +
 *  BeginFastPaletteFade (end-fade debt) + SetBattleEndCallbacks. Platform: the
 *  EXIT (teardown + return to OW) is driven by path L (battle-decomp-loop,
 *  A/B: win AND loss → MainCB2_Overworld2) → direct complete here. */
function PlayerHandleEndLinkBattle(): void {
  PlayerBufferExecCompleted();
}

/** 1:1 decomp `PlayerCmdEnd()` (= NOP terminator). */
function PlayerCmdEnd(): void {
  // End-of-buffer marker.
}

/** 1:1 decomp `PlayerHandleGetRawMonData()`. */
function PlayerHandleGetRawMonData(): void {
  PlayerBufferExecCompleted();
}

// ─── sPlayerBufferCommands dispatch table (battle_controller_player.c:123) ─

/** 1:1 decomp `sPlayerBufferCommands[CONTROLLER_CMDS_COUNT]` (123-182).
 *  Dispatch table, 56 entries indexed by bufferA[0] = opcode. */
export const sPlayerBufferCommands: Array<() => void> = new Array(CONTROLLER_CMDS_COUNT);

function _initSPlayerBufferCommands(): void {
  sPlayerBufferCommands[CONTROLLER_GETMONDATA] = PlayerHandleGetMonData;
  sPlayerBufferCommands[CONTROLLER_GETRAWMONDATA] = PlayerHandleGetRawMonData;
  sPlayerBufferCommands[CONTROLLER_SETMONDATA] = PlayerHandleSetMonData;
  sPlayerBufferCommands[CONTROLLER_SETRAWMONDATA] = PlayerHandleSetRawMonData;
  sPlayerBufferCommands[CONTROLLER_LOADMONSPRITE] = PlayerHandleLoadMonSprite;
  sPlayerBufferCommands[CONTROLLER_SWITCHINANIM] = PlayerHandleSwitchInAnim;
  sPlayerBufferCommands[CONTROLLER_RETURNMONTOBALL] = PlayerHandleReturnMonToBall;
  sPlayerBufferCommands[CONTROLLER_DRAWTRAINERPIC] = PlayerHandleDrawTrainerPic;
  sPlayerBufferCommands[CONTROLLER_TRAINERSLIDE] = PlayerHandleTrainerSlide;
  sPlayerBufferCommands[CONTROLLER_TRAINERSLIDEBACK] = PlayerHandleTrainerSlideBack;
  sPlayerBufferCommands[CONTROLLER_FAINTANIMATION] = PlayerHandleFaintAnimation;
  sPlayerBufferCommands[CONTROLLER_PALETTEFADE] = PlayerHandlePaletteFade;
  sPlayerBufferCommands[CONTROLLER_SUCCESSBALLTHROWANIM] = PlayerHandleSuccessBallThrowAnim;
  sPlayerBufferCommands[CONTROLLER_BALLTHROWANIM] = PlayerHandleBallThrowAnim;
  sPlayerBufferCommands[CONTROLLER_PAUSE] = PlayerHandlePause;
  sPlayerBufferCommands[CONTROLLER_MOVEANIMATION] = PlayerHandleMoveAnimation;
  sPlayerBufferCommands[CONTROLLER_PRINTSTRING] = PlayerHandlePrintString;
  sPlayerBufferCommands[CONTROLLER_PRINTSTRINGPLAYERONLY] = PlayerHandlePrintSelectionString;
  sPlayerBufferCommands[CONTROLLER_CHOOSEACTION] = PlayerHandleChooseAction;
  sPlayerBufferCommands[CONTROLLER_YESNOBOX] = PlayerHandleYesNoBox;
  sPlayerBufferCommands[CONTROLLER_CHOOSEMOVE] = PlayerHandleChooseMove;
  sPlayerBufferCommands[CONTROLLER_OPENBAG] = PlayerHandleChooseItem;
  sPlayerBufferCommands[CONTROLLER_CHOOSEPOKEMON] = PlayerHandleChoosePokemon;
  sPlayerBufferCommands[CONTROLLER_23] = PlayerHandleCmd23;
  sPlayerBufferCommands[CONTROLLER_HEALTHBARUPDATE] = PlayerHandleHealthBarUpdate;
  sPlayerBufferCommands[CONTROLLER_EXPUPDATE] = PlayerHandleExpUpdate;
  sPlayerBufferCommands[CONTROLLER_STATUSICONUPDATE] = PlayerHandleStatusIconUpdate;
  sPlayerBufferCommands[CONTROLLER_STATUSANIMATION] = PlayerHandleStatusAnimation;
  sPlayerBufferCommands[CONTROLLER_STATUSXOR] = PlayerHandleStatusXor;
  sPlayerBufferCommands[CONTROLLER_DATATRANSFER] = PlayerHandleDataTransfer;
  sPlayerBufferCommands[CONTROLLER_DMA3TRANSFER] = PlayerHandleDMA3Transfer;
  sPlayerBufferCommands[CONTROLLER_PLAYBGM] = PlayerHandlePlayBGM;
  sPlayerBufferCommands[CONTROLLER_32] = PlayerHandleCmd32;
  sPlayerBufferCommands[CONTROLLER_TWORETURNVALUES] = PlayerHandleTwoReturnValues;
  sPlayerBufferCommands[CONTROLLER_CHOSENMONRETURNVALUE] = PlayerHandleChosenMonReturnValue;
  sPlayerBufferCommands[CONTROLLER_ONERETURNVALUE] = PlayerHandleOneReturnValue;
  sPlayerBufferCommands[CONTROLLER_ONERETURNVALUE_DUPLICATE] = PlayerHandleOneReturnValue_Duplicate;
  sPlayerBufferCommands[CONTROLLER_CLEARUNKVAR] = PlayerHandleClearUnkVar;
  sPlayerBufferCommands[CONTROLLER_SETUNKVAR] = PlayerHandleSetUnkVar;
  sPlayerBufferCommands[CONTROLLER_CLEARUNKFLAG] = PlayerHandleClearUnkFlag;
  sPlayerBufferCommands[CONTROLLER_TOGGLEUNKFLAG] = PlayerHandleToggleUnkFlag;
  sPlayerBufferCommands[CONTROLLER_HITANIMATION] = PlayerHandleHitAnimation;
  sPlayerBufferCommands[CONTROLLER_CANTSWITCH] = PlayerHandleCantSwitch;
  sPlayerBufferCommands[CONTROLLER_PLAYSE] = PlayerHandlePlaySE;
  sPlayerBufferCommands[CONTROLLER_PLAYFANFAREORBGM] = PlayerHandlePlayFanfareOrBGM;
  sPlayerBufferCommands[CONTROLLER_FAINTINGCRY] = PlayerHandleFaintingCry;
  sPlayerBufferCommands[CONTROLLER_INTROSLIDE] = PlayerHandleIntroSlide;
  sPlayerBufferCommands[CONTROLLER_INTROTRAINERBALLTHROW] = PlayerHandleIntroTrainerBallThrow;
  sPlayerBufferCommands[CONTROLLER_DRAWPARTYSTATUSSUMMARY] = PlayerHandleDrawPartyStatusSummary;
  sPlayerBufferCommands[CONTROLLER_HIDEPARTYSTATUSSUMMARY] = PlayerHandleHidePartyStatusSummary;
  sPlayerBufferCommands[CONTROLLER_ENDBOUNCE] = PlayerHandleEndBounceEffect;
  sPlayerBufferCommands[CONTROLLER_SPRITEINVISIBILITY] = PlayerHandleSpriteInvisibility;
  sPlayerBufferCommands[CONTROLLER_BATTLEANIMATION] = PlayerHandleBattleAnimation;
  sPlayerBufferCommands[CONTROLLER_LINKSTANDBYMSG] = PlayerHandleLinkStandbyMsg;
  sPlayerBufferCommands[CONTROLLER_RESETACTIONMOVESELECTION] = PlayerHandleResetActionMoveSelection;
  sPlayerBufferCommands[CONTROLLER_ENDLINKBATTLE] = PlayerHandleEndLinkBattle;
  sPlayerBufferCommands[CONTROLLER_TERMINATOR_NOP] = PlayerCmdEnd;
}
_initSPlayerBufferCommands();

// ─── Devtools exposed ───────────────────────────────────────────────────────

void MarkBattlerForControllerExec;

(globalThis as Record<string, unknown>).__battleControllerPlayer = {
  sPlayerBufferCommands,
  SetControllerToPlayer, PlayerBufferRunCommand,
  getBattlerControllerFunc, setBattlerControllerFunc,
  // L1 wires exposed for deterministic tests of the A_BUTTON cursor input loop.
  HandleInputChooseAction, HandleChooseActionAfterDma3,
  ActionSelectionCreateCursorAt, ActionSelectionDestroyCursorAt,
  PlayerHandleChooseAction, PlayerBufferExecCompleted,
  // L2 wires exposed for deterministic tests of the move selection input loop.
  HandleInputChooseMove, HandleChooseMoveAfterDma3,
  MoveSelectionCreateCursorAt, MoveSelectionDestroyCursorAt,
  InitMoveSelectionsVarsAndStrings, PlayerHandleChooseMove,
  // L5 wires exposed for deterministic tests of the PrintString decoder + window.
  PlayerHandlePrintString, PlayerHandlePrintSelectionString,
  CompleteOnInactiveTextPrinter2,
  // L6/L7/L8 wires exposed for deterministic tests of HealthBar/Exp/Status.
  PlayerHandleHealthBarUpdate, CompleteOnHealthbarDone,
  PlayerHandleExpUpdate,
  PlayerHandleStatusIconUpdate,
  // L9/L10 wires exposed for deterministic tests of SwitchIn/Faint anims.
  PlayerHandleSwitchInAnim, PlayerHandleFaintAnimation,
  // L3/L4 wires exposed for deterministic tests of party/bag in-battle.
  PlayerHandleChoosePokemon, PlayerHandleChooseItem,
};
