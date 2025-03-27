/**
 * src/battle_controllers.ts — 1:1 mirror of battle_controllers.c (1585 lines).
 * CONSOLIDATION (2026-06-28) of the 3 split files: battle-controllers-ipc.ts
 * (IPC/buffers) + battle-controllers-init.ts (controller init) + battle-controllers.ts
 * (dispatch). Inter-imports became internal. Source: src/battle_controllers.c.
 */
import { gActiveBattler, gBattlersCount, gBattleTypeFlags, gBattlerPartyIndexes } from './engine/battle/state';
import { BATTLE_TYPE_LINK, BATTLE_TYPE_MULTI, BATTLE_TYPE_TWO_OPPONENTS } from './engine/battle/constants';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { setBattlersCount, setBattlerControllerFunc } from './engine/battle/state';
import { BATTLE_TYPE_DOUBLE, BATTLE_TYPE_SAFARI, BATTLE_TYPE_WALLY_TUTORIAL, BATTLE_TYPE_INGAME_PARTNER } from './engine/battle/constants';
import { gBattlerPositions, B_POSITION_PLAYER_LEFT, B_POSITION_OPPONENT_LEFT } from './engine/battle/util';
import { SetControllerToPlayer } from './battle_controller_player';
import { SetControllerToOpponent } from './battle_controller_opponent';
import { SetControllerToPlayerPartner } from './battle_controller_player_partner';
import { setBattleMainFunc, BeginBattleIntro } from './engine/battle/battle-main-functions';
import { MAX_BATTLERS_COUNT, gBattleScripting, setBattleControllerExecFlags, gBattleControllerExecFlags, setActiveBattler, gBattlerAttacker, gBattlerTarget, gCurrentMove, gChosenMove, gBattleOutcome, gBattleStruct, gBattleWeather, gBattleMons, gPotentialItemEffectBattler, gLastUsedItem, gLastUsedAbility, type DisableStruct } from './engine/battle/state';
import { gBattleTextBuff1, gBattleTextBuff2, gBattleTextBuff3 } from '../include/battle_message';
import { CONTROLLER_PRINTSTRING, CONTROLLER_PRINTSTRINGPLAYERONLY, CONTROLLER_SETMONDATA, CONTROLLER_MOVEANIMATION, CONTROLLER_HEALTHBARUPDATE, CONTROLLER_HITANIMATION, CONTROLLER_FAINTANIMATION, CONTROLLER_STATUSICONUPDATE, CONTROLLER_STATUSANIMATION, CONTROLLER_BATTLEANIMATION, CONTROLLER_PLAYSE, CONTROLLER_PLAYFANFAREORBGM, CONTROLLER_FAINTINGCRY, CONTROLLER_RETURNMONTOBALL, CONTROLLER_SPRITEINVISIBILITY, CONTROLLER_SWITCHINANIM, CONTROLLER_DRAWPARTYSTATUSSUMMARY, CONTROLLER_HIDEPARTYSTATUSSUMMARY, CONTROLLER_TRAINERSLIDE, CONTROLLER_TRAINERSLIDEBACK, CONTROLLER_BALLTHROWANIM, CONTROLLER_EXPUPDATE, CONTROLLER_CHOOSEPOKEMON, CONTROLLER_LINKSTANDBYMSG, CONTROLLER_CANTSWITCH, CONTROLLER_UNKNOWNYESNOBOX, CONTROLLER_RESETACTIONMOVESELECTION, CONTROLLER_ENDLINKBATTLE, CONTROLLER_INTROSLIDE, CONTROLLER_INTROTRAINERBALLTHROW, CONTROLLER_DRAWTRAINERPIC, CONTROLLER_LOADMONSPRITE, CONTROLLER_GETMONDATA, enqueueBattleEvent, buildBattleMsgDataSnapshot, type BattleMsgData } from './engine/battle/battle-event-queue';
import { resolveDecompConstant } from '../harness/runtime/decomp-constants';
import type { BattleScriptContext } from './engine/battle/script-interpreter';
import { FillWindowPixelBuffer, PutWindowTilemap, CopyWindowToVram } from './window';
import { AddTextPrinterParameterized4 } from './menu';
import { gTextFlags } from './text';
import { GetPlayerTextSpeedDelay } from './menu';
import { getBattleTextOnWindowsInfo } from './battle_message';
import { B_WIN_COPYTOVRAM, B_WIN_MSG } from '../include/constants/battle';
import { gBitTable } from '../include/util';

// ── from battle-controllers-ipc.ts ──────────────────────────────────────────
/**
 * battle/battle-controllers-ipc.ts — strict 1:1 port of the IPC core Controller.
 *
 * Source of truth: `refs/pokeemeraude/src/battle_controllers.c`
 *
 * **User priority #1 (Important)**: the battle's core IPC system.
 *
 * Architecture 1:1 decomp:
 *   - `sBattleBuffersTransferData[0x100]`: staging buffer (256 bytes)
 *   - `gBattleBufferA[MAX_BATTLERS_COUNT][0x200]`: commands engine→controller
 *   - `gBattleBufferB[MAX_BATTLERS_COUNT][0x200]`: responses controller→engine
 *   - `PrepareBufferDataTransfer(bufferId, data, size)`: core writer
 *   - `SetBattlePartyIds()`: init gBattlerPartyIndexes from party
 *
 * IPC mechanics:
 *   - The engine wants to send a command to the controller → writes into
 *     sBattleBuffersTransferData, then PrepareBufferDataTransfer(TO_CONTROLLER)
 *     copies to gBattleBufferA[battler][N]. MarkBattlerForControllerExec
 *     sets the bit gBattleControllerExecFlags[battler].
 *   - Controller dispatch reads gBattleBufferA[battler][0] = opcode, executes,
 *     writes the response → gBattleBufferB via PrepareBufferDataTransfer(TO_ENGINE).
 *
 * Our port:
 *   - Buffers A/B implemented as Uint8Array per battler.
 *   - PrepareBufferDataTransfer strict 1:1 for single battle.
 *   - SetBattlePartyIds strict 1:1.
 *   - InitSinglePlayerBtlControllers: 1:1 structure (= controller funcs
 *     for Birch/wild remain R3 debt because of the Player/Opponent controller cascade).
 *
 * Dependencies:
 *   - state.ts: gActiveBattler, gBattlersCount, gBattleTypeFlags,
 *     gBattlerPartyIndexes
 *   - constants.ts: BATTLE_TYPE_* flags
 *   - save-block-state.ts: gPlayerParty
 *   - battle-controllers.ts: MarkBattlerForControllerExec
 */





// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

// MAX_BATTLERS_COUNT (battle.h:9): imported at the top (controllers block), not redeclared.
/** 1:1 decomp `PARTY_SIZE` = 6. */
const PARTY_SIZE = 6;
/** 1:1 decomp `B_COMM_TO_CONTROLLER` = 0 (= engine → controller). */
export const B_COMM_TO_CONTROLLER = 0;
/** 1:1 decomp `B_COMM_TO_ENGINE` = 1 (= controller → engine). */
export const B_COMM_TO_ENGINE = 1;
/** 1:1 decomp `B_SIDE_PLAYER` = 0 / `B_SIDE_OPPONENT` = 1. */
const B_SIDE_PLAYER = 0;

/** 1:1 decomp `MON_DATA_HP` = 6 / `MON_DATA_SPECIES_OR_EGG` = 0x4D /
 *  `MON_DATA_IS_EGG` = 78 / `MON_DATA_SPECIES` = 11 (pokemon.h). */
const MON_DATA_HP = 6;
const MON_DATA_SPECIES = 11;
const MON_DATA_SPECIES_OR_EGG = 0x4D;
const MON_DATA_IS_EGG = 78;

/** 1:1 decomp `SPECIES_NONE` = 0 / `SPECIES_EGG` = 412. */
const SPECIES_NONE = 0;
const SPECIES_EGG = 412;

// ─── Core IPC buffers 1:1 decomp ───────────────────────────────────────────

/** 1:1 decomp `sBattleBuffersTransferData[0x100]` (battle_controllers.c:21). */
export const sBattleBuffersTransferData = new Uint8Array(0x100);

/** 1:1 decomp `gBattleBufferA[MAX_BATTLERS_COUNT][0x200]` (battle.h).
 *  Commands buffer engine → controller per battler. */
export const gBattleBufferA: Uint8Array[] = [
  new Uint8Array(0x200), new Uint8Array(0x200),
  new Uint8Array(0x200), new Uint8Array(0x200),
];

/** 1:1 decomp `gBattleBufferB[MAX_BATTLERS_COUNT][0x200]` (battle.h).
 *  Responses buffer controller → engine per battler. */
export const gBattleBufferB: Uint8Array[] = [
  new Uint8Array(0x200), new Uint8Array(0x200),
  new Uint8Array(0x200), new Uint8Array(0x200),
];

// ─── Cascade helpers (= GetMonData wire to party-storage) ────────────────

/** 1:1 decomp `GetMonData(mon, field)` (pokemon.c). */
function _GetMonData(mon: unknown, field: number): number {
  if (!mon) return 0;
  const m = mon as {
    hp?: number; species?: number; isEgg?: boolean;
    level?: number;
  };
  switch (field) {
    case MON_DATA_HP: return m.hp ?? 0;
    case MON_DATA_SPECIES: return m.species ?? 0;
    case MON_DATA_SPECIES_OR_EGG:
      if (m.isEgg) return SPECIES_EGG;
      return m.species ?? 0;
    case MON_DATA_IS_EGG: return m.isEgg ? 1 : 0;
  }
  return 0;
}

/** 1:1 decomp `GET_BATTLER_SIDE2(battler)` (battle.h). */
function _GET_BATTLER_SIDE2(battler: number): number {
  return battler & 1;
}

// ─── SetBattlePartyIds (battle_controllers.c:586-654) — strict 1:1 ─────────

/** 1:1 decomp `SetBattlePartyIds()` (battle_controllers.c:586-654).
 *  Init `gBattlerPartyIndexes[battler]` to the first healthy mon
 *  (= !KO, !egg, !SPECIES_NONE) in the matching party. */
export function SetBattlePartyIds(): void {
  if (gBattleTypeFlags & BATTLE_TYPE_MULTI) return;

  const playerParty = gSaveBlock1Ptr.playerParty ?? [];
  // gEnemyParty = party-storage (the REAL source filled by CreateNPCTrainerParty, as
  // the decomp reads `gEnemyParty` directly). `__battleState.gEnemyParty` does not exist (globalThis reader
  // with no writer → empty party → the enemy index stayed at default 0: in single
  // 0=correct slot by coincidence, but in DOUBLE the enemy partner duplicated slot 0
  // → 2nd mon never sent out → premature victory).
  const enemyParty = _gEnemyParty_SBV;

  for (let i = 0; i < gBattlersCount; i++) {
    for (let j = 0; j < PARTY_SIZE; j++) {
      if (i < 2) {
        if (_GET_BATTLER_SIDE2(i) === B_SIDE_PLAYER) {
          const mon = playerParty[j];
          if (_GetMonData(mon, MON_DATA_HP) !== 0
              && _GetMonData(mon, MON_DATA_SPECIES_OR_EGG) !== SPECIES_NONE
              && _GetMonData(mon, MON_DATA_SPECIES_OR_EGG) !== SPECIES_EGG
              && !_GetMonData(mon, MON_DATA_IS_EGG)) {
            gBattlerPartyIndexes[i] = j;
            break;
          }
        } else {
          const mon = enemyParty[j];
          if (_GetMonData(mon, MON_DATA_HP) !== 0
              && _GetMonData(mon, MON_DATA_SPECIES_OR_EGG) !== SPECIES_NONE
              && _GetMonData(mon, MON_DATA_SPECIES_OR_EGG) !== SPECIES_EGG
              && !_GetMonData(mon, MON_DATA_IS_EGG)) {
            gBattlerPartyIndexes[i] = j;
            break;
          }
        }
      } else {
        if (_GET_BATTLER_SIDE2(i) === B_SIDE_PLAYER) {
          const mon = playerParty[j];
          // 1:1 decomp ll. 625-633: SPECIES (not SPECIES_OR_EGG, Game Freak typo).
          if (_GetMonData(mon, MON_DATA_HP) !== 0
              && _GetMonData(mon, MON_DATA_SPECIES) !== SPECIES_NONE
              && _GetMonData(mon, MON_DATA_SPECIES_OR_EGG) !== SPECIES_EGG
              && !_GetMonData(mon, MON_DATA_IS_EGG)
              && gBattlerPartyIndexes[i - 2] !== j) {
            gBattlerPartyIndexes[i] = j;
            break;
          }
        } else {
          const mon = enemyParty[j];
          if (_GetMonData(mon, MON_DATA_HP) !== 0
              && _GetMonData(mon, MON_DATA_SPECIES_OR_EGG) !== SPECIES_NONE
              && _GetMonData(mon, MON_DATA_SPECIES_OR_EGG) !== SPECIES_EGG
              && !_GetMonData(mon, MON_DATA_IS_EGG)
              && gBattlerPartyIndexes[i - 2] !== j) {
            gBattlerPartyIndexes[i] = j;
            break;
          }
        }
      }
    }
  }

  // 1:1 decomp ll. 651-652: TWO_OPPONENTS override.
  if (gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS) {
    gBattlerPartyIndexes[1] = 0;
    gBattlerPartyIndexes[3] = 3;
  }
}

// ─── PrepareBufferDataTransfer (battle_controllers.c:656-678) — strict 1:1 ─

/** 1:1 decomp `PrepareBufferDataTransferLink(bufferId, size, data)` (734-773).
 *  Link battle variant — left aside in our port (= no-op, documented). */
function _PrepareBufferDataTransferLink(_bufferId: number, _size: number, _data: Uint8Array): void {
  // The user said "leave link aside"; documented no-op.
}

/** 1:1 decomp `PrepareBufferDataTransfer(bufferId, data, size)`
 *  (battle_controllers.c:656-678). Copy data → gBattleBufferA or B depending on
 *  bufferId, or routes to the link variant if BATTLE_TYPE_LINK. */
export function PrepareBufferDataTransfer(bufferId: number, data: Uint8Array, size: number): void {
  if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
    _PrepareBufferDataTransferLink(bufferId, size, data);
    return;
  }

  switch (bufferId) {
    case B_COMM_TO_CONTROLLER:
      // 1:1 decomp ll. 669-671: copy size bytes data → gBattleBufferA[active].
      for (let i = 0; i < size; i++) {
        gBattleBufferA[gActiveBattler][i] = data[i];
      }
      break;
    case B_COMM_TO_ENGINE:
      // 1:1 decomp ll. 673-675: copy size bytes data → gBattleBufferB[active].
      for (let i = 0; i < size; i++) {
        gBattleBufferB[gActiveBattler][i] = data[i];
      }
      break;
  }
}

// ─── BtlController_Emit* (battle_controllers.c:1180-1500) — strict 1:1 ────

/** 1:1 decomp `CONTROLLER_TWORETURNVALUES` (battle_controllers.h:35). */
const CONTROLLER_TWORETURNVALUES = 0x21;

/** 1:1 decomp `BtlController_EmitTwoReturnValues(bufferId, ret8, ret16)`
 *  (battle_controllers.c:1372-1379). Setup CONTROLLER_TWORETURNVALUES command
 *  + ret8 + ret16 (low/high bytes) into the transfer staging buffer, then flush
 *  to gBattleBufferA or B depending on bufferId. Used by the input handlers
 *  (HandleInputChooseAction/Move/Target) to signal the engine of the player's choice. */
export function BtlController_EmitTwoReturnValues(bufferId: number, ret8: number, ret16: number): void {
  sBattleBuffersTransferData[0] = CONTROLLER_TWORETURNVALUES;
  sBattleBuffersTransferData[1] = ret8 & 0xFF;
  sBattleBuffersTransferData[2] = ret16 & 0xFF;
  sBattleBuffersTransferData[3] = (ret16 & 0xFF00) >> 8;
  PrepareBufferDataTransfer(bufferId, sBattleBuffersTransferData, 4);
}

/** 1:1 decomp `EWRAM_DATA struct UnusedControllerStruct gUnusedControllerStruct`
 *  (battle_controllers.c) — struct never READ, but the UnkVar/UnkFlag handlers
 *  of both controllers write to it (1:1 bodies). ONE shared instance. */
export const gUnusedControllerStruct = { unk: 0, flag: 0 };

/** 1:1 decomp `CONTROLLER_ONERETURNVALUE` (battle_controllers.h, enum = 0x23). */
const CONTROLLER_ONERETURNVALUE = 0x23;

/** 1:1 decomp `void BtlController_EmitOneReturnValue(u8 bufferId, u16 ret)`
 *  (battle_controllers.c): single 16-bit response → bufferB[1..2] LE
 *  (e.g. item chosen by the AI in response to OPENBAG). */
export function BtlController_EmitOneReturnValue(bufferId: number, ret: number): void {
  sBattleBuffersTransferData[0] = CONTROLLER_ONERETURNVALUE;
  sBattleBuffersTransferData[1] = ret & 0xFF;
  sBattleBuffersTransferData[2] = (ret & 0xFF00) >> 8;
  sBattleBuffersTransferData[3] = 0;
  PrepareBufferDataTransfer(bufferId, sBattleBuffersTransferData, 4);
}

// ─── RECONCILIATION (2026-06-29): InitBattleControllers / InitSinglePlayerBtlControllers /
//     _BufferBattlePartyCurrentOrderBySide — CANONICAL versions (real, wired by
//     battle_main.ts:5291) kept further down (from battle-controllers-init.c). The versions
//     ipc (stubs: InitSinglePlayer = __battleUtil identity) are removed here. ─────────────

// ─── Helper export for battle-action-selection (= replace lazy globalThis) ─

/** Public helper: read byte of gBattleBufferB[battler][offset]. */
export function readBattleBufferB(battler: number, offset: number): number {
  return gBattleBufferB[battler]?.[offset] ?? 0;
}

/** Public helper: write byte to gBattleBufferB[battler][offset]. */
export function writeBattleBufferB(battler: number, offset: number, value: number): void {
  if (gBattleBufferB[battler]) gBattleBufferB[battler][offset] = value & 0xFF;
}

/** Public helper: read byte of gBattleBufferA[battler][offset]. */
export function readBattleBufferA(battler: number, offset: number): number {
  return gBattleBufferA[battler]?.[offset] ?? 0;
}

// ─── Devtools exposed ───────────────────────────────────────────────────────

// Also exposed via __battleState for the lazy lookup (= battle-action-selection).
const battleStateMod = (globalThis as Record<string, unknown>).__battleState as Record<string, unknown> | undefined;
if (battleStateMod) {
  battleStateMod.gBattleBufferA = gBattleBufferA;
  battleStateMod.gBattleBufferB = gBattleBufferB;
}

(globalThis as Record<string, unknown>).__battleControllersIpc = {
  sBattleBuffersTransferData,
  gBattleBufferA, gBattleBufferB,
  PrepareBufferDataTransfer, SetBattlePartyIds,
  InitBattleControllers, InitSinglePlayerBtlControllers,
  readBattleBufferA, readBattleBufferB, writeBattleBufferB,
  BtlController_EmitTwoReturnValues,
  B_COMM_TO_CONTROLLER, B_COMM_TO_ENGINE,
};


// ── from battle-controllers-init.ts ──────────────────────────────────────────
/**
 * battle/battle-controllers-init.ts — strict 1:1 port of InitBattleControllers
 * + InitSinglePlayerBtlControllers.
 *
 * Source of truth: `refs/pokeemeraude/src/battle_controllers.c:81-235`
 *
 * Role: AFTER `SetUpBattleVarsAndBirchZigzagoon` (which sets all the
 * `gBattlerControllerFuncs[i] = BattleControllerDummy` + `gBattleMainFunc =
 * BeginBattleIntroDummy`), `InitBattleControllers` installs the REAL
 * controllers per battler + `gBattleMainFunc = BeginBattleIntro`. This is the
 * point that "arms" the battle state machine: on the next tick of
 * `BattleMainCB1`, `gBattleMainFunc()` = `BeginBattleIntro` and
 * `gBattlerControllerFuncs[0]()` = `SetControllerToPlayer` (which self-replaces
 * with `PlayerBufferRunCommand`).
 *
 * Called by `CB2_HandleStartBattle` case 15 (battle-link-start.ts).
 *
 * Dependencies:
 *   - state.ts: gBattleTypeFlags, setBattlersCount, setBattlerControllerFunc
 *   - battle-controller-player.ts: SetControllerToPlayer
 *   - battle-controller-opponent.ts: SetControllerToOpponent
 *   - battle-main-functions.ts: setBattleMainFunc, BeginBattleIntro
 *   - battle-controllers-ipc.ts: SetBattlePartyIds
 *   - util.ts: gBattlerPositions, B_POSITION_*
 */









// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `B_BATTLER_0..3` (battle.h). */
const B_BATTLER_0 = 0;
const B_BATTLER_1 = 1;
const B_BATTLER_2 = 2;
const B_BATTLER_3 = 3;
/** 1:1 decomp `B_POSITION_PLAYER_RIGHT` = 2, `B_POSITION_OPPONENT_RIGHT` = 3. */
const B_POSITION_PLAYER_RIGHT = 2;
const B_POSITION_OPPONENT_RIGHT = 3;

// ─── Cascade helpers (= documented R3 debt) ───────────────────────────────

/** 1:1 decomp `RecordedBattle_Init(mode)` + `RecordedBattle_SaveParties()`. */
function _RecordedBattle_Init(_mode: number): void { /* R3 debt: recorded battle */ }
function _RecordedBattle_SaveParties(): void { /* R3 debt */ }

/** 1:1 decomp `InitLinkBtlControllers()`. */
function _InitLinkBtlControllers(): void { /* R3 debt: link battle offline */ }

/** 1:1 decomp `BufferBattlePartyCurrentOrderBySide(battler, side)`
 *  (party_menu.c:5918): init battlerPartyOrders[battler] = nibbles
 *  [ACTIVE mon first, then the others] — the base of the party menu display order
 *  IN BATTLE. Impl in the battle_main mirror (lazy anti-cycle). */
function _BufferBattlePartyCurrentOrderBySide(battler: number, flankId: number): void {
  const m = (globalThis as Record<string, unknown>).__battlePartyOrder as {
    BufferBattlePartyCurrentOrderBySide?: (b: number, f: number) => void;
  } | undefined;
  m?.BufferBattlePartyCurrentOrderBySide?.(battler, flankId);
}

// ─── InitSinglePlayerBtlControllers (battle_controllers.c:113-235) ─────────

/** 1:1 decomp `InitSinglePlayerBtlControllers()` (battle_controllers.c:113-235).
 *  Sets gBattleMainFunc = BeginBattleIntro + installs the controllers per
 *  battler depending on the type (single / double).
 *
 *  Covers 1:1: INGAME_PARTNER (multi battle with an AI partner — Steven multi),
 *  standard single (player vs opponent), double (×4). The SAFARI /
 *  WALLY_TUTORIAL / RECORDED paths need specialized controllers not yet
 *  ported (`SetControllerToSafari/Wally/RecordedPlayer`) → fallback
 *  `SetControllerToPlayer` + explicit R3 debt. */
function InitSinglePlayerBtlControllers(): void {
  // 1:1 decomp ll. 117-161: MULTI battle with an AI partner (Steven multi / tag
  // Frontier). B0=player, B1=opponent LEFT, B2=AI PARTNER (PlayerPartner,
  // player's RIGHT side), B3=opponent RIGHT. gBattlersCount = MAX_BATTLERS_COUNT.
  if (gBattleTypeFlags & BATTLE_TYPE_INGAME_PARTNER) {
    setBattleMainFunc(BeginBattleIntro);

    // 1:1 ll. 121-134: RECORDED sub-path (B0 = SetControllerToRecordedPlayer)
    // = R3 debt offline (RecordedPlayer not ported) → we set the non-recorded path
    // 1:1 ll. 135-148 (SetControllerToPlayer on B0), identical except B0.
    setBattlerControllerFunc(B_BATTLER_0, SetControllerToPlayer);
    gBattlerPositions[B_BATTLER_0] = B_POSITION_PLAYER_LEFT;

    setBattlerControllerFunc(B_BATTLER_1, SetControllerToOpponent);
    gBattlerPositions[B_BATTLER_1] = B_POSITION_OPPONENT_LEFT;

    setBattlerControllerFunc(B_BATTLER_2, SetControllerToPlayerPartner);
    gBattlerPositions[B_BATTLER_2] = B_POSITION_PLAYER_RIGHT;

    setBattlerControllerFunc(B_BATTLER_3, SetControllerToOpponent);
    gBattlerPositions[B_BATTLER_3] = B_POSITION_OPPONENT_RIGHT;

    setBattlersCount(MAX_BATTLERS_COUNT);

    // 1:1 ll. 152-155: party menu display order per side.
    _BufferBattlePartyCurrentOrderBySide(0, 0);
    _BufferBattlePartyCurrentOrderBySide(1, 0);
    _BufferBattlePartyCurrentOrderBySide(2, 1);
    _BufferBattlePartyCurrentOrderBySide(3, 1);

    // 1:1 ll. 157-160: {0,0,3,3} (MULTI_PARTY_SIZE = 3 → the partner occupies
    // slots 3-5 of gPlayerParty; its 1st sent-out mon = index 3).
    gBattlerPartyIndexes[0] = 0;
    gBattlerPartyIndexes[1] = 0;
    gBattlerPartyIndexes[2] = 3;
    gBattlerPartyIndexes[3] = 3;
  } else if (!(gBattleTypeFlags & BATTLE_TYPE_DOUBLE)) {
    // 1:1 decomp ll. 162-216: single battle.
    setBattleMainFunc(BeginBattleIntro);

    if (gBattleTypeFlags & BATTLE_TYPE_SAFARI) {
      // R3 debt: SetControllerToSafari not ported → player fallback.
      setBattlerControllerFunc(B_BATTLER_0, SetControllerToPlayer);
    } else if (gBattleTypeFlags & BATTLE_TYPE_WALLY_TUTORIAL) {
      // R3 debt: SetControllerToWally not ported → player fallback.
      setBattlerControllerFunc(B_BATTLER_0, SetControllerToPlayer);
    } else {
      setBattlerControllerFunc(B_BATTLER_0, SetControllerToPlayer);
    }
    gBattlerPositions[B_BATTLER_0] = B_POSITION_PLAYER_LEFT;

    setBattlerControllerFunc(B_BATTLER_1, SetControllerToOpponent);
    gBattlerPositions[B_BATTLER_1] = B_POSITION_OPPONENT_LEFT;

    setBattlersCount(2);
    // 1:1 decomp ll. 180-215: RECORDED sub-paths → R3 debt (offline).
  } else {
    // 1:1 decomp ll. 217-235: double battle (×4 controllers).
    setBattleMainFunc(BeginBattleIntro);

    setBattlerControllerFunc(B_BATTLER_0, SetControllerToPlayer);
    gBattlerPositions[B_BATTLER_0] = B_POSITION_PLAYER_LEFT;

    setBattlerControllerFunc(B_BATTLER_1, SetControllerToOpponent);
    gBattlerPositions[B_BATTLER_1] = B_POSITION_OPPONENT_LEFT;

    setBattlerControllerFunc(B_BATTLER_2, SetControllerToPlayer);
    gBattlerPositions[B_BATTLER_2] = B_POSITION_PLAYER_RIGHT;

    setBattlerControllerFunc(B_BATTLER_3, SetControllerToOpponent);
    gBattlerPositions[B_BATTLER_3] = B_POSITION_OPPONENT_RIGHT;

    setBattlersCount(4);
  }
}

// ─── InitBattleControllers (battle_controllers.c:81-111) — strict 1:1 ──────

/** 1:1 decomp `InitBattleControllers()` (battle_controllers.c:81-111). */
export function InitBattleControllers(): void {
  // 1:1 decomp ll. 85-91: recorded battle init (R3 offline).
  if (!(gBattleTypeFlags & BATTLE_TYPE_LINK)) {
    _RecordedBattle_Init(0 /* B_RECORD_MODE_RECORDING */);
  } else {
    _RecordedBattle_Init(1 /* B_RECORD_MODE_PLAYBACK */);
  }
  _RecordedBattle_SaveParties();

  // 1:1 decomp ll. 93-96: link vs single.
  if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
    _InitLinkBtlControllers();
  } else {
    InitSinglePlayerBtlControllers();
  }

  // 1:1 decomp l. 98: assigns gBattlerPartyIndexes to the first valid mon.
  SetBattlePartyIds();

  // 1:1 decomp ll. 100-104: buffer party order (no-op offline).
  if (!(gBattleTypeFlags & BATTLE_TYPE_MULTI)) {
    const stateMod = (globalThis as { __battleState?: { gBattlersCount?: number } }).__battleState;
    const count = stateMod?.gBattlersCount ?? 2;
    for (let i = 0; i < count; i++) {
      _BufferBattlePartyCurrentOrderBySide(i, 0);
    }
  }

  // 1:1 decomp ll. 106-110: zero gBattleStruct->tvMovePoints + tv (R3 TV data).
}

// ─── Devtools exposed ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleControllersInit = {
  InitBattleControllers, InitSinglePlayerBtlControllers,
};


// ── from battle-controllers.ts ──────────────────────────────────────────
/**
 * battle/battle-controllers.ts — minimal stubs for async battle controllers.
 *
 * Source of truth (1:1 decomp):
 *   - `refs/pokeemeraude/src/battle_controllers.c` (~2300 lines,
 *     the `BtlController_Emit*` fns + dispatch via gBattlerControllerFuncs[])
 *   - `refs/pokeemeraude/src/battle_util.c` (= helpers such as
 *     `MarkBattlerForControllerExec`, `PrepareStringBattle`)
 *   - `refs/pokeemeraude/src/util.c:7` (= `gBitTable[]`)
 *   - `refs/pokeemeraude/include/battle.h:9` (= MAX_BATTLERS_COUNT=4)
 *
 * Rationale: the Batch 04 opcodes (attackanimation/printstring/waitmessage/etc.)
 * call `BtlController_Emit*` then `MarkBattlerForControllerExec`. This sets
 * a bit in `gBattleControllerExecFlags`. The `waitanimation` and
 * `waitmessage` opcodes pause until the flag is 0.
 *
 * For Phase 1 (= backing infrastructure not wired to gameplay):
 *   - `MarkBattlerForControllerExec` 1:1 decomp (set bit).
 *   - `BtlController_Emit*` = empty stubs (= no anim/text rendered).
 *   - `tickBattleControllers()` clears the flag (= simulates the controllers finishing
 *     instantly). Called between the handler calls by the runBattleScript loop.
 *
 * When this battle interpreter is wired to gameplay, these stubs will be replaced
 * by real functions that:
 *   1. Emit the UI commands to the graphics framework (anim, text, fade, etc.)
 *   2. The framework calls a "controller done" callback that clears the bit.
 */







// ── REAL text rendering (path L) — GBA window/text primitives + battle data 1:1.
//    None of these modules imports battle/ → safe static import (no cycle).






// ─── Helper: snapshot BattleMsgData for PrintString events ─────────────────

/** Build BattleMsgData snapshot 1:1 decomp battle_controllers.c:1147-1166.
 *  Capture gBattleTextBuff1/2/3 + abilities + state vars current. */
function _snapshotMsgData(): BattleMsgData {
  // Resolve gCurrentMove.type via gBattleMoves[gCurrentMove].type.
  let moveType = 0;
  try {
    const moves = (globalThis as { __battle_moves?: Array<{ type: number }> }).__battle_moves;
    if (moves && moves[gCurrentMove]) moveType = moves[gCurrentMove].type;
  } catch { /* fallthrough */ }
  return buildBattleMsgDataSnapshot({
    gCurrentMove,
    gChosenMove,
    gLastUsedItem,
    gLastUsedAbility,
    gBattleScripting: { battler: gBattleScripting.battler },
    gBattlerAttacker,
    gBattlerTarget,
    gBattleStruct: {
      scriptPartyIdx: gBattleStruct.scriptPartyIdx ?? 0,
      hpScale: gBattleStruct.hpScale ?? 0,
    },
    gPotentialItemEffectBattler,
    gBattleMoveType: moveType,
    gBattleMons,
    gBattleTextBuff1,
    gBattleTextBuff2,
    gBattleTextBuff3,
    maxBattlersCount: MAX_BATTLERS_COUNT,
  });
}

// Suppress unused-import warning if some symbols are not used
// (= placeholder for future Phase 1.4 events).
void resolveDecompConstant;

// ─── gBitTable[] (util.c:7) → consolidated on the mirror `src/game/util.ts` ──────
// (single source; the private `_gBitTable` of battle-action-selection/battle-main-
//  functions are still to migrate — see ledger.) import+export = local binding + re-export.

export { gBitTable };

// ─── Controller exec flags helpers ──────────────────────────────────────────

// MarkBattlerForControllerExec: MOVED to the mirror game/battle_util.ts
// (battle_util.c, 2026-06-13).

/** Clear exec flag for the given battler (= controller signal "I'm done").
 *  Not a 1:1 decomp function in itself (= in the decomp it is implicit in the
 *  controller finishing its state machine), but needed for future wiring.
 *  Called by tickBattleControllers (= Phase 1 stub, immediate clear). */
export function clearBattlerExecFlag(battlerId: number): void {
  setBattleControllerExecFlags(gBattleControllerExecFlags & ~gBitTable[battlerId]);
}

/** Tick (= clear all exec flags) to simulate the controllers finishing instantly.
 *  Phase 1.4: replace with a real per-controller tick once wired to the
 *  UI framework. For Phase 1, clear everything = scripts advance without waiting.
 *
 *  Also resets `gBattleCommunication[MSG_DISPLAY]` (= 0) because the decomp uses
 *  this flag to signal "text print in progress". Without a wired UI text, we
 *  simulate "finished instantly" by clearing here. Otherwise `Cmd_waitmessage`
 *  loops forever (= 497/639 scripts stuck after the wire-up, before the fix).
 *
 *  Note: MSG_DISPLAY = 7 (= constant in constants/battle_script_commands.h:296). We use a direct
 *  index to avoid circular imports. */
export function tickBattleControllers(): void {
  setBattleControllerExecFlags(0);
  // 1:1 decomp: simulate "text print done" instantly.
  // MSG_DISPLAY = 7 (= constants.ts:458 from battle.h).
  const bs = (globalThis as { __battleState?: { gBattleCommunication?: number[] } })
    .__battleState;
  if (bs?.gBattleCommunication) {
    bs.gBattleCommunication[7] = 0;  // MSG_DISPLAY = 7.
  }
}

// ─── BtlController_Emit* stubs ──────────────────────────────────────────────

/** Path-L helper (decomp): flush `bytes` into gBattleBufferA[active] via
 *  PrepareBufferDataTransfer (= 1:1: each BtlController_EmitXxx writes
 *  sBattleBuffersTransferData[], then flushes). ESSENTIAL: without it,
 *  Player/OpponentBufferRunCommand re-reads a STALE opcode in bufferA[0] and
 *  dispatches the wrong handler (or never clears the flag → the turn blocks). */
function _emitToBufferA(bufferId: number, bytes: number[]): void {
  for (let i = 0; i < bytes.length; i++) sBattleBuffersTransferData[i] = bytes[i] & 0xFF;
  PrepareBufferDataTransfer(bufferId, sBattleBuffersTransferData, bytes.length);
}

/** 1:1 decomp `BtlController_EmitMoveAnimation` (battle_controllers.c:1107-1135).
 *  Writes bufferA (path L) + enqueues an event (path V compat). The disableStruct
 *  memcpy [16..] of the decomp is deferred (= the MoveAnimation handler clears immediately,
 *  sprite anim = A/B workstream). */
export function BtlController_EmitMoveAnimation(
  bufferId: number,
  move: number,
  turnOfMove: number,
  movePower: number,
  dmg: number,
  friendship: number,
  disableStructPtr: DisableStruct,
  multihit: number,
): void {
  _emitToBufferA(bufferId, [
    CONTROLLER_MOVEANIMATION,
    move & 0xFF, (move >> 8) & 0xFF,
    turnOfMove & 0xFF,
    movePower & 0xFF, (movePower >> 8) & 0xFF,
    dmg & 0xFF, (dmg >> 8) & 0xFF, (dmg >> 16) & 0xFF, (dmg >>> 24) & 0xFF,
    friendship & 0xFF,
    multihit & 0xFF,
    gBattleWeather & 0xFF, (gBattleWeather >> 8) & 0xFF,
    0, 0,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_MOVEANIMATION,
    battler: gActiveBattler,
    move, turnOfMove, movePower, dmg, friendship, multihit,
    weather: gBattleWeather,
    disableStruct: { ...disableStructPtr },
  });
}

/** 1:1 decomp signature `BtlController_EmitPrintString` (battle_controllers.c:1137-1167).
 *  Source used by `PrepareStringBattle`. Enqueues a PrintString event with
 *  full snapshot of BattleMsgData (= 1:1 decomp build). */
export function BtlController_EmitPrintString(bufferId: number, stringId: number): void {
  // 1:1 decomp battle_controllers.c:1142-1166: writes gBattleBufferA[active] =
  // [CONTROLLER_PRINTSTRING, gBattleOutcome, stringId lo, stringId hi, ...msgData].
  // (path L) PlayerBufferRunCommand reads bufferA[0] → PlayerHandlePrintString, which
  // re-reads stringId via bufferA[2]|bufferA[3]<<8. The decomp's BattleMsgData [4..]
  // is rebuilt on the handler side via the globalThis snapshot, so 4 bytes suffice.
  sBattleBuffersTransferData[0] = CONTROLLER_PRINTSTRING;
  sBattleBuffersTransferData[1] = gBattleOutcome & 0xFF;
  sBattleBuffersTransferData[2] = stringId & 0xFF;
  sBattleBuffersTransferData[3] = (stringId & 0xFF00) >> 8;
  PrepareBufferDataTransfer(bufferId, sBattleBuffersTransferData, 4);

  // 1:1 decomp (battle_controllers.c:1148-1166): the BattleMsgData (battlerAttacker/
  // Target/Effect/scrActive/textBuffs/currentMove...) is SERIALIZED into bufferA[4..]
  // AT EMISSION (= frozen). The handler (PlayerHandlePrintString) reads THIS snapshot, NOT
  // a new one. CRITICAL: without it, the handler re-snapshots LATER (when the controller
  // processes the command) → gBattlerAttacker/Target have already changed (next move /
  // end of turn) → the NAME in the message points to the wrong Pokémon
  // (e.g. "TREECKO is already paralyzed" instead of "WAILMER"). We freeze the snapshot here.
  // 1:1 decomp: the snapshot is serialized into gBattleBufferA[active] (PER BATTLER).
  // So we store it by gActiveBattler — a global slot would be overwritten by the
  // printstring of ANOTHER battler emitted before this one is displayed (= the bug
  // "ARCKO already paralyzed": ARCKO's message was overwritten by Wailmer's SPLASH).
  const snap = _snapshotMsgData();
  _printStringMsgDataByBattler[gActiveBattler] = snap;

  // Path-V compat (battle-flow.ts drain): also enqueues the event. Path L does not
  // drain this queue (= 0 V regression, 0 L double-display because battle-flow
  // is inert flag-ON).
  enqueueBattleEvent({
    type: CONTROLLER_PRINTSTRING,
    battler: gActiveBattler,
    outcome: gBattleOutcome,
    stringId,
    msgData: snap,
  });
}

/** BattleMsgData snapshot FROZEN at the last EmitPrintString, PER BATTLER (1:1 decomp =
 *  msgData serialized into bufferA[active][4..] at emission). The handler of battler
 *  `b` uses it instead of re-snapshotting (which would capture battlers already changed,
 *  or of another move). Indexed by battler so it is not overwritten between battlers. */
const _printStringMsgDataByBattler: (BattleMsgData | null)[] = [null, null, null, null];
export function getLastPrintStringMsgData(battler?: number): BattleMsgData | null {
  const b = typeof battler === 'number' ? battler : gActiveBattler;
  return _printStringMsgDataByBattler[b] ?? null;
}

/** 1:1 decomp signature `BtlController_EmitPlaySE(bufferId, songId)`
 *  (battle_controllers.c). Enqueues PlaySE event; battle-flow consumes +
 *  calls the audio engine. */
export function BtlController_EmitPlaySE(bufferId: number, songId: number): void {
  // 1:1 decomp battle_controllers.c: [PLAYSE, songId lo, songId hi, 0].
  _emitToBufferA(bufferId, [CONTROLLER_PLAYSE, songId & 0xFF, (songId >> 8) & 0xFF, 0]);
  enqueueBattleEvent({
    type: CONTROLLER_PLAYSE,
    battler: gActiveBattler,
    songId,
  });
}

/** 1:1 decomp signature `BtlController_EmitPlayFanfareOrBGM(buf, songId, isBGM)`
 *  (battle_controllers.c). */
export function BtlController_EmitPlayFanfareOrBGM(bufferId: number, songId: number, isBGM: boolean): void {
  // 1:1 decomp battle_controllers.c:1471-1478: [PLAYFANFAREORBGM, songId lo, hi, playBGM].
  // Writes bufferA[0] (otherwise the paired Mark re-dispatches the stale command).
  _emitToBufferA(bufferId, [CONTROLLER_PLAYFANFAREORBGM, songId & 0xFF, (songId >> 8) & 0xFF, isBGM ? 1 : 0]);
  enqueueBattleEvent({
    type: CONTROLLER_PLAYFANFAREORBGM,
    battler: gActiveBattler,
    songId,
    isBGM,
  });
}

/** 1:1 decomp signature `BtlController_EmitFaintingCry(buf)`. */
export function BtlController_EmitFaintingCry(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1480-1487: [FAINTINGCRY ×4].
  _emitToBufferA(bufferId, [CONTROLLER_FAINTINGCRY, CONTROLLER_FAINTINGCRY, CONTROLLER_FAINTINGCRY, CONTROLLER_FAINTINGCRY]);
  enqueueBattleEvent({
    type: CONTROLLER_FAINTINGCRY,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp signature `BtlController_EmitHitAnimation(buf)`. */
export function BtlController_EmitHitAnimation(bufferId: number): void {
  // 1:1 decomp battle_controllers.c: the 4 bytes = CONTROLLER_HITANIMATION.
  _emitToBufferA(bufferId, [CONTROLLER_HITANIMATION, CONTROLLER_HITANIMATION, CONTROLLER_HITANIMATION, CONTROLLER_HITANIMATION]);
  enqueueBattleEvent({
    type: CONTROLLER_HITANIMATION,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp signature `BtlController_EmitFaintAnimation(buf)`. */
export function BtlController_EmitFaintAnimation(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1062-1068: [FAINTANIMATION ×4]. ESSENTIAL:
  // `Cmd_dofaintanimation` emits this + Mark; without bufferA[0] written, the Mark re-
  // dispatches the STALE bufferA[0] (= the PRINTSTRING « X fainted! » that precedes) → the
  // faint message is shown 2× in-game. Handler = guarded state machine (cf.
  // Player/OpponentHandleFaintAnimation: ExecComplete while __battleSpritesData
  // is not wired; visual via enqueue).
  _emitToBufferA(bufferId, [CONTROLLER_FAINTANIMATION, CONTROLLER_FAINTANIMATION, CONTROLLER_FAINTANIMATION, CONTROLLER_FAINTANIMATION]);
  enqueueBattleEvent({
    type: CONTROLLER_FAINTANIMATION,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp signature `BtlController_EmitReturnMonToBall(buf, doFadeOut)`. */
export function BtlController_EmitReturnMonToBall(bufferId: number, doFadeOut: boolean): void {
  // 1:1 decomp battle_controllers.c:1028-1033: [RETURNMONTOBALL, skipAnim] (2 bytes).
  _emitToBufferA(bufferId, [CONTROLLER_RETURNMONTOBALL, doFadeOut ? 1 : 0]);
  enqueueBattleEvent({
    type: CONTROLLER_RETURNMONTOBALL,
    battler: gActiveBattler,
    doFadeOut,
  });
}

/** 1:1 decomp signature `BtlController_EmitSpriteInvisibility(buf, isInvisible)`. */
export function BtlController_EmitSpriteInvisibility(bufferId: number, isInvisible: boolean): void {
  // 1:1 decomp battle_controllers.c:1536-1543: writes gBattleBufferA[active] =
  // [CONTROLLER_SPRITEINVISIBILITY, isInvisible, ...]. ESSENTIAL: Cmd_moveend
  // (MOVEEND_ATTACKER_VISIBLE, which fires on EVERY normal move) emits this + Mark;
  // without bufferA[0] written, the Mark re-dispatches the STALE bufferA[0] (= MOVEANIMATION)
  // → the move's anim/sound replays 2× in-game. Handler = ExecCompleted (visual via enqueue).
  _emitToBufferA(bufferId, [
    CONTROLLER_SPRITEINVISIBILITY, isInvisible ? 1 : 0,
    CONTROLLER_SPRITEINVISIBILITY, CONTROLLER_SPRITEINVISIBILITY,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_SPRITEINVISIBILITY,
    battler: gActiveBattler,
    isInvisible,
  });
}

/** 1:1 decomp signature `BtlController_EmitSetMonData(buf, requestId, monIdx,
 *  bytes, data)` (battle_controllers.c).
 *
 *  The decomp uses a link/inter-cpu buffer: the caller has already written
 *  gBattleMons[gActiveBattler].X, then this emit notifies the controller side
 *  to persist the change to the party side (= gPlayerParty/gEnemyParty Pokemon
 *  struct via SetMonData).
 *
 *  Our port: direct flush via SetMonData on the matching party slot.
 *  Covers the usual battle cases: HP, status, PP, held item, level, exp.
 *
 *  Important note: monIdx is typically 0 (= "current battler") or a
 *  bitmask (= on Emit for several mons). For a single mon, we flush via
 *  gActiveBattler. For a bitmask, we iterate. */
export function BtlController_EmitSetMonData(
  bufferId: number, requestId: number, monToCheck: number, bytes: number, data: unknown,
): void {
  // 1:1 decomp battle_controllers.c:986-996: writes gBattleBufferA[active] =
  // [CONTROLLER_SETMONDATA, requestId, monToCheck, bytes, ...dataLE]. The `bytes` bytes of
  // `data` (integer) are serialized as LITTLE-ENDIAN into bufferA[4..4+bytes]. The paired Mark
  // re-dispatches bufferA[0]=SETMONDATA → Player/OpponentHandleSetMonData deserializes and
  // applies to the party (SetBattleMonDataFromBuffer). No more side-channel __batPSetMonByActive
  // : the data goes through the bufferA round-trip like the decomp (1:1, the apply is no longer
  // short-circuited in the Emit).
  const v = (typeof data === 'number' ? data : 0) >>> 0;
  const payload = [CONTROLLER_SETMONDATA, requestId & 0xFF, monToCheck & 0xFF, bytes & 0xFF];
  for (let i = 0; i < bytes; i++) payload.push((v >>> (8 * i)) & 0xFF);
  _emitToBufferA(bufferId, payload);
}

/** 1:1 decomp signature `BtlController_EmitPrintSelectionString(buf, stringId)`
 *  (battle_controllers.c:1169-1199). Enqueues PrintStringPlayerOnly event. */
export function BtlController_EmitPrintSelectionString(bufferId: number, stringId: number): void {
  // 1:1 decomp battle_controllers.c: writes gBattleBufferA[active] =
  // [CONTROLLER_PRINTSTRINGPLAYERONLY, CONTROLLER_PRINTSTRINGPLAYERONLY, stringId lo, hi,
  // ...msgData]. WITHOUT this bufferA write, the path-L controller NEVER dispatches
  // PlayerHandlePrintSelectionString → the selection messages (« Can't escape! »,
  // bag full, unusable item, forfeit...) never render. The msgData is frozen PER
  // battler (cf EmitPrintString) so the handler re-reads the correct snapshot.
  sBattleBuffersTransferData[0] = CONTROLLER_PRINTSTRINGPLAYERONLY;
  sBattleBuffersTransferData[1] = CONTROLLER_PRINTSTRINGPLAYERONLY;
  sBattleBuffersTransferData[2] = stringId & 0xFF;
  sBattleBuffersTransferData[3] = (stringId & 0xFF00) >> 8;
  PrepareBufferDataTransfer(bufferId, sBattleBuffersTransferData, 4);

  const snap = _snapshotMsgData();
  _printStringMsgDataByBattler[gActiveBattler] = snap;

  enqueueBattleEvent({
    type: CONTROLLER_PRINTSTRINGPLAYERONLY,
    battler: gActiveBattler,
    stringId,
    msgData: snap,
  });
}

/** 1:1 decomp signature `BtlController_EmitEndLinkBattle(buf, outcome)`. */
export function BtlController_EmitEndLinkBattle(bufferId: number, outcome: number): void {
  // 1:1 decomp battle_controllers.c:1576-1583: [ENDLINKBATTLE, outcome, disableRecord,
  // disableRecord, record bytes…]. disableRecordBattle + RecordedBattle_BufferNewBattlerData
  // = R3 debt → 0 (link/recorded only, never reached in a solo wild battle). Writes bufferA[0]
  // for the dispatch (cf. [[EmitGetMonData]]). 6 bytes.
  _emitToBufferA(bufferId, [CONTROLLER_ENDLINKBATTLE, outcome & 0xFF, 0, 0, 0, 0]);
  enqueueBattleEvent({
    type: CONTROLLER_ENDLINKBATTLE,
    battler: gActiveBattler,
    outcome,
  });
}

/** 1:1 decomp signature `BtlController_EmitBattleAnimation(buf, anim, arg)`. */
export function BtlController_EmitBattleAnimation(bufferId: number, animationId: number, argument: number): void {
  // 1:1 decomp battle_controllers.c:1545-1552: [BATTLEANIMATION, animationId, arg lo, hi].
  _emitToBufferA(bufferId, [CONTROLLER_BATTLEANIMATION, animationId & 0xFF, argument & 0xFF, (argument >> 8) & 0xFF]);
  enqueueBattleEvent({
    type: CONTROLLER_BATTLEANIMATION,
    battler: gActiveBattler,
    animationId,
    argument,
  });
}

/** 1:1 decomp `BtlController_EmitStatusIconUpdate` (battle_controllers.c:1284-1296).
 *  [STATUSICONUPDATE, status1 u32 LE, status2 u32 LE] (9 bytes). Writes bufferA[0]
 *  for the dispatch (cf. [[EmitGetMonData]]: without it, the leftover = wrong handler). */
export function BtlController_EmitStatusIconUpdate(bufferId: number, status1: number, status2: number): void {
  _emitToBufferA(bufferId, [
    CONTROLLER_STATUSICONUPDATE,
    status1 & 0xFF, (status1 >> 8) & 0xFF, (status1 >> 16) & 0xFF, (status1 >> 24) & 0xFF,
    status2 & 0xFF, (status2 >> 8) & 0xFF, (status2 >> 16) & 0xFF, (status2 >> 24) & 0xFF,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_STATUSICONUPDATE,
    battler: gActiveBattler,
    status1, status2,
  });
}

/** 1:1 decomp signature `BtlController_EmitHealthBarUpdate(buf, healthValue)`. */
export function BtlController_EmitHealthBarUpdate(bufferId: number, healthValue: number): void {
  // 1:1 decomp battle_controllers.c: [HEALTHBARUPDATE, 0, hp lo, hp hi].
  // PlayerHandleHealthBarUpdate re-reads hpVal via bufferA[2]|bufferA[3]<<8.
  _emitToBufferA(bufferId, [CONTROLLER_HEALTHBARUPDATE, 0, healthValue & 0xFF, (healthValue >> 8) & 0xFF]);
  enqueueBattleEvent({
    type: CONTROLLER_HEALTHBARUPDATE,
    battler: gActiveBattler,
    healthValue,
  });
}

/** 1:1 decomp signature `BtlController_EmitStatusAnimation(buf, status2anim, status)`.
 *  status2anim = TRUE for STATUS2_*, FALSE for STATUS1_*. */
export function BtlController_EmitStatusAnimation(bufferId: number, isStatus2: boolean, status: number): void {
  // 1:1 decomp battle_controllers.c:1298-1306: [STATUSANIMATION, status2, status u32 LE] (6 bytes).
  _emitToBufferA(bufferId, [
    CONTROLLER_STATUSANIMATION, isStatus2 ? 1 : 0,
    status & 0xFF, (status >> 8) & 0xFF, (status >> 16) & 0xFF, (status >> 24) & 0xFF,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_STATUSANIMATION,
    battler: gActiveBattler,
    isStatus2, status,
  });
}

/** 1:1 decomp signature `BtlController_EmitDrawPartyStatusSummary(buf, hpStatuses, isBattleStart)`. */
export function BtlController_EmitDrawPartyStatusSummary(bufferId: number, hpStatuses: unknown, arg2: number): void {
  // 1:1 decomp battle_controllers.c:1505-1512: [DRAWPARTYSTATUSSUMMARY,
  // flags & ~PARTY_SUMM_SKIP_DRAW_DELAY, (flags & 0x80)>>7, DRAWPARTYSTATUSSUMMARY,
  // ...memcpy(HpAndStatus[PARTY_SIZE])]. struct HpAndStatus {u16 hp; u32 status;}
  // = 8 bytes (2 hp LE + 2 pad + 4 status LE) × 6 mons → bufferA[4..51]. The
  // handlers (PlayerHandleDrawPartyStatusSummary) parse bufferA[4+i*8] 1:1.
  const _bytes: number[] = [
    CONTROLLER_DRAWPARTYSTATUSSUMMARY, arg2 & 0x7F, (arg2 & 0x80) >> 7, CONTROLLER_DRAWPARTYSTATUSSUMMARY,
  ];
  const _arr = Array.isArray(hpStatuses) ? hpStatuses as Array<{ hp?: number; status?: number }> : [];
  for (let i = 0; i < 6; i++) {
    const e = _arr[i] ?? {};
    const hp = (e.hp ?? 0) & 0xFFFF;
    const st = (e.status ?? 0) >>> 0;
    _bytes.push(hp & 0xFF, (hp >> 8) & 0xFF, 0, 0,
      st & 0xFF, (st >> 8) & 0xFF, (st >> 16) & 0xFF, (st >>> 24) & 0xFF);
  }
  _emitToBufferA(bufferId, _bytes);
  enqueueBattleEvent({
    type: CONTROLLER_DRAWPARTYSTATUSSUMMARY,
    battler: gActiveBattler,
    hpStatuses: Array.isArray(hpStatuses) ? (hpStatuses as number[]) : [],
    arg2,
  });
}

/** 1:1 decomp signature `BtlController_EmitHidePartyStatusSummary(buf)`. */
export function BtlController_EmitHidePartyStatusSummary(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1518-1525: [HIDEPARTYSTATUSSUMMARY ×4].
  _emitToBufferA(bufferId, [CONTROLLER_HIDEPARTYSTATUSSUMMARY, CONTROLLER_HIDEPARTYSTATUSSUMMARY, CONTROLLER_HIDEPARTYSTATUSSUMMARY, CONTROLLER_HIDEPARTYSTATUSSUMMARY]);
  enqueueBattleEvent({
    type: CONTROLLER_HIDEPARTYSTATUSSUMMARY,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp signature `BtlController_EmitTrainerSlideBack(buf)`. */
export function BtlController_EmitTrainerSlideBack(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1053-1060: [TRAINERSLIDEBACK ×4].
  _emitToBufferA(bufferId, [CONTROLLER_TRAINERSLIDEBACK, CONTROLLER_TRAINERSLIDEBACK, CONTROLLER_TRAINERSLIDEBACK, CONTROLLER_TRAINERSLIDEBACK]);
  enqueueBattleEvent({
    type: CONTROLLER_TRAINERSLIDEBACK,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp signature `BtlController_EmitTrainerSlide(buf)` (= slide in). */
export function BtlController_EmitTrainerSlide(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1044-1051: [TRAINERSLIDE ×4].
  _emitToBufferA(bufferId, [CONTROLLER_TRAINERSLIDE, CONTROLLER_TRAINERSLIDE, CONTROLLER_TRAINERSLIDE, CONTROLLER_TRAINERSLIDE]);
  enqueueBattleEvent({
    type: CONTROLLER_TRAINERSLIDE,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp signature `BtlController_EmitIntroSlide(buf, terrainId)`
 *  (battle_controllers.c:1141-1146). Starts the slide-in animation of the
 *  battle background (= central WIN0V split). Enqueues an event for
 *  battle_intro.ts (game/ mirror) to consume. */
export function BtlController_EmitIntroSlide(bufferId: number, terrainId: number): void {
  // 1:1 decomp battle_controllers.c:1489-1494: writes gBattleBufferA[active] =
  // [CONTROLLER_INTROSLIDE, environmentId] (2 bytes). WITHOUT it, the paired Mark (in
  // BattleIntroPrepareBackgroundSlide) re-dispatches the STALE bufferA[0] → duplicate
  // of the previous controller command in-game (cf. EmitLoadMonSprite fix).
  _emitToBufferA(bufferId, [CONTROLLER_INTROSLIDE, terrainId & 0xFF]);
  enqueueBattleEvent({
    type: CONTROLLER_INTROSLIDE as never,
    battler: gActiveBattler,
    terrainId,
  } as never);
}

/** 1:1 decomp signature `BtlController_EmitIntroTrainerBallThrow(buf)`
 *  (battle_controllers.c:1148-1153). Launches the ball throw animation of the
 *  trainer (= player or opponent) followed by the Pokemon's emergence. Enqueues
 *  an event for battle-ball-throw.ts + the emergence sprite to consume. */
export function BtlController_EmitIntroTrainerBallThrow(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1496-1503: writes gBattleBufferA[active] =
  // [CONTROLLER_INTROTRAINERBALLTHROW ×4]. WITHOUT it, the paired Mark (in
  // BattleIntro{Player1,Opponent1}SendsOutMonAnimation) re-dispatches bufferA[0]
  // STALE (= the PRINTSTRING of « Go {mon} ») → send-out message shown 2× in-game.
  _emitToBufferA(bufferId, [
    CONTROLLER_INTROTRAINERBALLTHROW, CONTROLLER_INTROTRAINERBALLTHROW,
    CONTROLLER_INTROTRAINERBALLTHROW, CONTROLLER_INTROTRAINERBALLTHROW,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_INTROTRAINERBALLTHROW as never,
    battler: gActiveBattler,
  } as never);
}

/** 1:1 decomp signature `BtlController_EmitDrawTrainerPic(buf)`
 *  (battle_controllers.c:986-990). Loads + displays the trainer sprite
 *  (= player back or opponent face). Enqueues an event for the battle UI to consume. */
export function BtlController_EmitDrawTrainerPic(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1035-1042: writes gBattleBufferA[active] =
  // [CONTROLLER_DRAWTRAINERPIC ×4]. WITHOUT it, the paired Mark (in
  // BattleIntroDrawTrainersOrMonsSprites) re-dispatches the STALE bufferA[0].
  _emitToBufferA(bufferId, [
    CONTROLLER_DRAWTRAINERPIC, CONTROLLER_DRAWTRAINERPIC,
    CONTROLLER_DRAWTRAINERPIC, CONTROLLER_DRAWTRAINERPIC,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_DRAWTRAINERPIC as never,
    battler: gActiveBattler,
  } as never);
}

/** 1:1 decomp signature `BtlController_EmitLoadMonSprite(buf)`
 *  (battle_controllers.c:973-977). Loads the Pokemon's sprite (= wild or
 *  opponent send-out). Enqueues an event for the battle UI to consume. */
export function BtlController_EmitLoadMonSprite(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:973-977: 4 bytes [LOADMONSPRITE, LOADMONSPRITE,
  // 0, 0] → gBattleBufferA. WITHOUT it, OpponentBufferRunCommand reads the leftover bufferA[0]
  // and does NOT dispatch OpponentHandleLoadMonSprite (= the mon sprite never loaded
  // at all). Same pattern as the other fixed Emits (EmitChoosePokemon session 5ter).
  _emitToBufferA(bufferId, [CONTROLLER_LOADMONSPRITE, CONTROLLER_LOADMONSPRITE, 0, 0]);
  enqueueBattleEvent({
    type: CONTROLLER_LOADMONSPRITE as never,
    battler: gActiveBattler,
  } as never);
}

/** 1:1 decomp signature `BtlController_EmitBallThrowAnim(buf, caseId)`
 *  (battle_controllers.c:1089-1094). caseId:
 *  0 = BALL_NO_SHAKES, 1..3 = BALL_*_SHAKES_FAIL, 4 = BALL_3_SHAKES_SUCCESS,
 *  5 = BALL_TRAINER_BLOCK, 6 = BALL_WALLY_SUCCESS_HACK. */
export function BtlController_EmitBallThrowAnim(bufferId: number, caseId: number): void {
  // 1:1 decomp battle_controllers.c:1089-1094: [BALLTHROWANIM, caseId] (2 bytes).
  _emitToBufferA(bufferId, [CONTROLLER_BALLTHROWANIM, caseId & 0xFF]);
  enqueueBattleEvent({
    type: CONTROLLER_BALLTHROWANIM,
    battler: gActiveBattler,
    caseId,
  });
}

/** 1:1 decomp signature `BtlController_EmitExpUpdate(buf, partyId, expPoints)`
 *  (battle_controllers.c:1275-1281). */
export function BtlController_EmitExpUpdate(bufferId: number, partyId: number, expPoints: number): void {
  // 1:1 decomp battle_controllers.c:1275-1281: bufferA[0..3] = [EXPUPDATE, partyId,
  // (s16)expPoints lo, hi]. CRITICAL: bufferA[0]=EXPUPDATE MUST be written. Cmd_getexp
  // case 3 calls this emit THEN MarkBattlerForControllerExec; if bufferA[0] is not
  // rewritten, the dispatch replays the STALE bufferA[0] = CONTROLLER_PRINTSTRING (set by
  // the "X gained N EXP" message of case 2) → the EXP message PRINTS 2× (duplicate
  // reported by the user, without level-up). SAME bug class as the empty-stub Emits
  // switch/bag/choose. PlayerHandleExpUpdate completes cleanly (EXP bar anim = A/B
  // deferred; the EXP is already applied by Cmd_getexp case 3).
  _emitToBufferA(bufferId, [
    CONTROLLER_EXPUPDATE, partyId & 0xFF, expPoints & 0xFF, (expPoints >> 8) & 0xFF,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_EXPUPDATE,
    battler: gActiveBattler,
    partyId, expPoints,
  });
}

/** 1:1 decomp signature `BtlController_EmitChoosePokemon(buf, caseId,
 *  monToSwitchIntoId_partner, ability, partyOrder)`. */
export function BtlController_EmitChoosePokemon(
  bufferId: number, caseId: number, monToSwitchIntoId: number, ability: number,
  partyOrder: number | readonly number[],
): void {
  // Path L (1:1 decomp battle_controllers.c): write gBattleBufferA[active] (7 bytes) —
  // OpponentBufferRunCommand/PlayerBufferRunCommand read bufferA[0]=opcode to
  // dispatch the handler. WITHOUT this, the controller NEVER dispatched ChoosePokemon
  // (it only enqueued the path-V event) → trainer switch-in broken (the next mon
  // never came in → multi-mon freeze). bufferA[0]=opcode,[1]=caseId,[2]=monToSwitch,
  // [3]=ability,[4..6]=partyOrder.
  const order: readonly number[] = typeof partyOrder === 'number' ? [partyOrder, 0, 0] : partyOrder;
  _emitToBufferA(bufferId, [
    CONTROLLER_CHOOSEPOKEMON, caseId & 0xFF, monToSwitchIntoId & 0xFF, ability & 0xFF,
    order[0] ?? 0, order[1] ?? 0, order[2] ?? 0,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_CHOOSEPOKEMON,
    battler: gActiveBattler,
    caseId, monToSwitchIntoId, ability, partyOrder,
  });
}

/** 1:1 decomp `BtlController_EmitLinkStandbyMsg` (battle_controllers.c:1555-1567).
 *  [LINKSTANDBYMSG, mode, record?, record?] (4 bytes, outside recorded). `record`
 *  (= our `frame` param) triggers RecordedBattle_BufferNewBattlerData = R3 debt
 *  → 0. Writes bufferA[0] for the dispatch (cf. [[EmitGetMonData]]). */
export function BtlController_EmitLinkStandbyMsg(bufferId: number, mode: number, frame: boolean): void {
  _emitToBufferA(bufferId, [CONTROLLER_LINKSTANDBYMSG, mode & 0xFF, 0, 0]);
  enqueueBattleEvent({
    type: CONTROLLER_LINKSTANDBYMSG,
    battler: gActiveBattler,
    mode, frame,
  });
}

/** 1:1 decomp signature `BtlController_EmitCantSwitch(buf)`. */
export function BtlController_EmitCantSwitch(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1453-1460: [CANTSWITCH ×4].
  _emitToBufferA(bufferId, [CONTROLLER_CANTSWITCH, CONTROLLER_CANTSWITCH, CONTROLLER_CANTSWITCH, CONTROLLER_CANTSWITCH]);
  enqueueBattleEvent({
    type: CONTROLLER_CANTSWITCH,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp `BtlController_EmitYesNoBox` (battle_controllers.c:1210-1217).
 *  Writes [YESNOBOX, YESNOBOX, YESNOBOX, YESNOBOX] (4 bytes) into gBattleBufferA via
 *  PrepareBufferDataTransfer. CRITICAL: bufferA[0] = the COMMAND ID read by
 *  XxxBufferRunCommand to dispatch to Xxx HandleYesNoBox (cf. [[EmitGetMonData]]).
 *  Constant correspondence verified 1:1: decomp `CONTROLLER_YESNOBOX` = index 19 = 0x13
 *  (enum battle_controllers.h:186-205, base CONTROLLER_GETMONDATA=0) = our
 *  CONTROLLER_UNKNOWNYESNOBOX (0x13, battle-event-queue.ts:69), which is also the key of
 *  dispatch `sPlayerBufferCommands[0x13] = PlayerHandleYesNoBox` (battle-controller-player.ts).
 *  (≠ CONTROLLER_23 = index 20 = 0x14.) */
export function BtlController_EmitYesNoBox(bufferId: number): void {
  // 1:1 decomp battle_controllers.c:1212-1216: [YESNOBOX ×4], size 4.
  _emitToBufferA(bufferId, [
    CONTROLLER_UNKNOWNYESNOBOX,
    CONTROLLER_UNKNOWNYESNOBOX,
    CONTROLLER_UNKNOWNYESNOBOX,
    CONTROLLER_UNKNOWNYESNOBOX,
  ]);
  enqueueBattleEvent({
    type: CONTROLLER_UNKNOWNYESNOBOX,
    battler: gActiveBattler,
  });
}

/** 1:1 decomp `BtlController_EmitSwitchInAnim` (battle_controllers.c:1019-1026).
 *  [SWITCHINANIM, partyId, dontClearSubstituteBit, 5] (4 bytes). Writes bufferA[0]
 *  for the dispatch (cf. [[EmitGetMonData]]). */
export function BtlController_EmitSwitchInAnim(bufferId: number, partyId: number, dontClear: number): void {
  _emitToBufferA(bufferId, [CONTROLLER_SWITCHINANIM, partyId & 0xFF, dontClear & 0xFF, 5]);
  enqueueBattleEvent({
    type: CONTROLLER_SWITCHINANIM,
    battler: gActiveBattler,
    partyId, dontClear,
  });
}

/** 1:1 decomp `BtlController_EmitGetMonData` (battle_controllers.c:968-975).
 *  Writes [GETMONDATA, requestId, monToCheck, 0] into gBattleBufferA via
 *  PrepareBufferDataTransfer. CRITICAL: bufferA[0] = the COMMAND ID read by
 *  XxxBufferRunCommand to dispatch to XxxHandleGetMonData. Without this
 *  write, the buffer keeps its LEFTOVER value (in the 1st battle = 0 = GETMONDATA
 *  by luck; in a re-battle = leftover CHOOSEACTION → dispatch to the wrong
 *  handler → BattleIntroGetMonsData blocks case 1 → black screen). The handler reads
 *  gBattleMons directly afterwards (adaptation: no real data round-trip). */
export function BtlController_EmitGetMonData(bufferId: number, requestId: number, monToCheck: number): void {
  _emitToBufferA(bufferId, [CONTROLLER_GETMONDATA, requestId & 0xFF, monToCheck & 0xFF, 0]);
}

/** 1:1 decomp signature `BtlController_EmitResetActionMoveSelection(buf, caseId)`. */
export function BtlController_EmitResetActionMoveSelection(bufferId: number, caseId: number): void {
  // 1:1 decomp battle_controllers.c:1569-1574: [RESETACTIONMOVESELECTION, caseId] (2 bytes).
  _emitToBufferA(bufferId, [CONTROLLER_RESETACTIONMOVESELECTION, caseId & 0xFF]);
  enqueueBattleEvent({
    type: CONTROLLER_RESETACTIONMOVESELECTION,
    battler: gActiveBattler,
    caseId,
  });
}

/** 1:1 decomp signature `BtlController_EmitYesNoBox` does not exist — yesnobox
 *  is implemented directly by Cmd_yesnobox via the state machine
 *  gBattleCommunication[0]. */

// PrepareStringBattle / BattleScriptPush / BattleScriptPop: MOVED to the
// game/battle_util.ts mirror (battle_util.c, 2026-06-13).

// ─── UI/Input stubs ─────────────────────────────────────────────────────────

// HandleBattleWindow / BattleCreateYesNoCursorAt / BattleDestroyYesNoCursorAt:
// DISSOLVED into the battle_script_commands.ts mirror (their .c: 10155-10223) at
// unification. The former local copy tested `flags & 2` for WINDOW_BG1 (latent bug,
// the real header value = 1<<7) — fixed by the mirror version.
import {
  HandleBattleWindow as _HandleBattleWindow_BSC,
  BattleCreateYesNoCursorAt as _BattleCreateYesNoCursorAt_BSC,
  BattleDestroyYesNoCursorAt as _BattleDestroyYesNoCursorAt_BSC,
} from './battle_script_commands';

/** 1:1 decomp signature `BattlePutTextOnWindow(text, windowId)`
 *  (battle_message.c:1957-1961). R2 wire: delegates to battle-flow.ts
 *  printText(windowId, text) if __activeBattleFlow is exposed (= active battle).
 *  Otherwise fallback: stores into __battleDisplayedText for future scene pickup.
 *  Also maintains __textPrinterState for CompleteOnInactiveTextPrinter2. */
/** COPYWIN_FULL — 1:1 decomp window.h:24 enum {NONE,MAP,GFX,FULL}.
 *  (Our CopyWindowToVram ignores the mode, but we pass the real value.) */
const COPYWIN_FULL = 3;

/** 1:1 decomp `BattlePutTextOnWindow` (battle_message.c:3035-3108) — path of
 *  REAL rendering via the GBA window/text system. Path V goes through
 *  `__activeBattleFlow.printText` (imperative path-V rendering); path L (decomp)
 *  has NO flow → this path really prints the text in the window.
 *  windowsType = B_WIN_TYPE_NORMAL (wild/trainer non-Arena). Path L = no
 *  BATTLE_TYPE_LINK/RECORDED → we follow the non-link branches (autoScroll=FALSE,
 *  speed B_WIN_MSG = GetPlayerTextSpeedDelay()). */
function _battlePutTextOnWindowReal(text: string | Uint8Array, windowIdArg: number): void {
  let windowId = windowIdArg;
  let copyToVram: boolean;

  // battle_message.c:3042-3051.
  if (windowId & B_WIN_COPYTOVRAM) {
    windowId &= ~B_WIN_COPYTOVRAM;
    copyToVram = false;
  } else {
    const info0 = getBattleTextOnWindowsInfo(windowId);
    if (!info0) return; // window outside the normal table (VS/arena) — unused on path L.
    FillWindowPixelBuffer(windowId, info0.fillValue);
    copyToVram = true;
  }

  const info = getBattleTextOnWindowsInfo(windowId);
  if (!info) return;

  // battle_message.c:3074-3077: the end-of-message arrow (down arrow) in BATTLE
  // uses the ALTERNATIVE variant (sDarkDownArrowTiles = down_arrow_alt.png, idx
  // 1/2/10 → palette 0 = textbox). Without this flag, the printer blits the FIELD arrow
  // (down_arrow.png, idx 0/2/4 meant for gMessageBox_Pal) colored by the battle
  // palette → wrong colors (red blob) = bug "the arrow does not use its second
  // palette" reported by the user. Only ARENA_WIN_JUDGMENT_TEXT keeps FALSE — not ported
  // (no arena on path L) → always the else branch (TRUE).
  gTextFlags.useAlternateDownArrow = true;

  // battle_message.c:3053-3065: x/y/colors of the textInfo.
  // (x===0xFF → center-align via GetStringCenterAlignXOffset: VS/arena
  //  only, never in B_WIN_TYPE_NORMAL → branch not ported.)
  const x = info.x;
  const y = info.y;

  // battle_message.c:3084-3099: speed + canABSpeedUpPrint. For B_WIN_MSG (the message box
  // for attacks/EXP/etc.), speed = GetPlayerTextSpeedDelay() AND
  // `gTextFlags.canABSpeedUpPrint = 1` → holding A/B speeds up the text scroll
  // (= ROM behavior). For the other windows (move names, PP…), speed fixed
  // from the textInfo AND canABSpeedUpPrint = 0. WITHOUT setting this flag, it kept the value
  // left by the field message box (FALSE, field_message_box.c:17) → A/B
  // never sped up the text in battle (user bug "A/B does not scroll fast").
  let speed: number;
  if (windowId === B_WIN_MSG) {
    speed = GetPlayerTextSpeedDelay();
    gTextFlags.canABSpeedUpPrint = true;
  } else {
    speed = info.speed;
    gTextFlags.canABSpeedUpPrint = false;
  }

  // battle_message.c:3101 AddTextPrinter(&printerTemplate, speed, NULL).
  // colorArray = [bgColor, fgColor, shadowColor] (convention text-system).
  AddTextPrinterParameterized4(
    windowId, info.fontId, x, y,
    info.letterSpacing, info.lineSpacing,
    [info.bgColor, info.fgColor, info.shadowColor],
    speed, text,
  );

  // battle_message.c:3103-3107.
  if (copyToVram) {
    PutWindowTilemap(windowId);
    CopyWindowToVram(windowId, COPYWIN_FULL);
  }
}

export function BattlePutTextOnWindow(text: number | string, windowId: number): void {
  const g = globalThis as Record<string, unknown>;
  const txt = typeof text === 'string' ? text : String(text);

  {
    // Path L (decomp): no path-V flow → REAL 1:1 rendering (battle_message.c:3035).
    try {
      _battlePutTextOnWindowReal(txt, windowId);
    } catch (e) {
      console.warn('[battle/battle-controllers] BattlePutTextOnWindow real render failed:', e);
    }
  }

  // Also stashed into __battleDisplayedText (= debug + future scene pickup).
  if (!g.__battleDisplayedText) g.__battleDisplayedText = {};
  if (!g.__textPrinterState) g.__textPrinterState = {};
  if (!g.__textPrinterTimers) g.__textPrinterTimers = {};
  (g.__battleDisplayedText as Record<number, string | number>)[windowId] = text;
  const timers = g.__textPrinterTimers as Record<number, number>;
  if (timers[windowId]) { clearTimeout(timers[windowId]); delete timers[windowId]; }
  // `__battleTextInstant` TEST flag (inert without the flag): marks the text
  // FINISHED *synchronously* (no setTimeout) → a SYNC harness does not stay
  // blocked on the text pollers (CompleteOnInactiveTextPrinter*), which read
  // __textPrinterState. Does not touch the normal 1:1 pacing (else branch).
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    (g.__textPrinterState as Record<number, boolean>)[windowId] = false;
    return;
  }
  (g.__textPrinterState as Record<number, boolean>)[windowId] = true;
  // Simulate typewriter: ~length * 2 frames + 60 frame pause for reading.
  const frames = Math.max(60, txt.length * 2 + 60);
  timers[windowId] = (setTimeout(() => {
    (g.__textPrinterState as Record<number, boolean>)[windowId] = false;
    delete timers[windowId];
  }, frames * (1000 / 60)) as unknown) as number;
}

/** BYTE-LEVEL variant of BattlePutTextOnWindow (path L byte-level decoder
 *  battle-message.ts). `bytes` = charmap string already encoded (gDisplayedStringBattle)
 *  → passed to the printer WITHOUT re-encoding (_battlePutTextOnWindowReal accepts
 *  Uint8Array). Handles completion (__textPrinterState timer, identical to
 *  BattlePutTextOnWindow) + readable debug stash (decode reverse-charmap via
 *  __battleMessage, so as not to break the harness that reads __battleDisplayedText). */
export function BattlePutTextOnWindowBytes(bytes: Uint8Array, windowId: number): void {
  const g = globalThis as Record<string, unknown>;
  try {
    _battlePutTextOnWindowReal(bytes, windowId);
  } catch (e) {
    console.warn('[battle/battle-controllers] BattlePutTextOnWindowBytes render failed:', e);
  }
  // Debug stash (harness/probes read __battleDisplayedText).
  if (!g.__battleDisplayedText) g.__battleDisplayedText = {};
  let readable = '<bytes>';
  try {
    const bm = (globalThis as { __battleMessage?: { decodeBytesToString?: (b: Uint8Array) => string } }).__battleMessage;
    if (bm?.decodeBytesToString) readable = bm.decodeBytesToString(bytes);
  } catch { /* noop */ }
  (g.__battleDisplayedText as Record<number, string>)[windowId] = readable;
  // Completion: __textPrinterState[windowId] (true=active → false after ~frames).
  if (!g.__textPrinterState) g.__textPrinterState = {};
  if (!g.__textPrinterTimers) g.__textPrinterTimers = {};
  const timers = g.__textPrinterTimers as Record<number, number>;
  if (timers[windowId]) { clearTimeout(timers[windowId]); delete timers[windowId]; }
  if ((globalThis as { __battleTextInstant?: boolean }).__battleTextInstant) {
    (g.__textPrinterState as Record<number, boolean>)[windowId] = false;
    return;
  }
  (g.__textPrinterState as Record<number, boolean>)[windowId] = true;
  let len = 0;
  while (len < bytes.length && bytes[len] !== 0xFF) len++;
  const frames = Math.max(60, len * 2 + 60);
  timers[windowId] = (setTimeout(() => {
    (g.__textPrinterState as Record<number, boolean>)[windowId] = false;
    delete timers[windowId];
  }, frames * (1000 / 60)) as unknown) as number;
}

// BattleCreateYesNoCursorAt / BattleDestroyYesNoCursorAt: see the block above —
// dissolved into battle_script_commands.ts (import alias _*_BSC for the bridge).

/** 1:1 decomp signature `PlaySE(seId)` — routes to the real audio engine
 *  (`__PlaySE` exposed by decomp-globals; globalThis bridge = no ESM edge). */
export function PlaySE(seId: number): void {
  (globalThis as { __PlaySE?: (n: number) => void }).__PlaySE?.(seId);
}

/** 1:1 decomp signature `JOY_NEW(button)` (= include/global.h:134 macro
 *  `TEST_BUTTON(gMain.newKeys, button)`). Returns truthy if the `button` mask
 *  intersects newKeys this frame. Wired to `getRuntime().gMain.newKeys`
 *  via lazy lookup to avoid an ESM cycle with decomp-globals. */
export function JOY_NEW(button: number): number {
  const rt = _getRuntimeLazy();
  return rt ? (rt.gMain.newKeys & button) : 0;
}

/** 1:1 decomp signature `JOY_REPEAT(button)` (= include/global.h:137 macro
 *  `TEST_BUTTON(gMain.newAndRepeatedKeys, button)`). */
export function JOY_REPEAT(button: number): number {
  const rt = _getRuntimeLazy();
  return rt ? (rt.gMain.newAndRepeatedKeys & button) : 0;
}

/** 1:1 decomp signature `JOY_HELD(button)` (= include/global.h:131 macro
 *  `TEST_BUTTON(gMain.heldKeys, button)`). */
export function JOY_HELD(button: number): number {
  const rt = _getRuntimeLazy();
  return rt ? (rt.gMain.heldKeys & button) : 0;
}

/** BG tilemap access for HandleBattleWindow/yes/no cursors (same lazy
 *  __rt as _getRuntimeLazy — avoids the ESM cycle with decomp-globals). */
function _getRuntimeGba(): { gba: { bg: (n: 0 | 1 | 2 | 3) => { tilemap: Uint16Array } } } | null {
  const r = (globalThis as { __rt?: unknown }).__rt as
    { gba?: { bg: (n: 0 | 1 | 2 | 3) => { tilemap: Uint16Array } } } | undefined;
  return r && r.gba ? (r as { gba: { bg: (n: 0 | 1 | 2 | 3) => { tilemap: Uint16Array } } }) : null;
}

/** Lazy runtime lookup via globalThis.__rt (exposed by decomp-globals
 *  line ~109). Avoids the ESM cycle with decomp-globals → gba-global-scope. */
type _RtShape = { gMain: { newKeys: number; newAndRepeatedKeys: number; heldKeys: number } };
function _getRuntimeLazy(): _RtShape | null {
  const g = globalThis as { __rt?: unknown };
  const r = g.__rt as _RtShape | undefined;
  if (r && r.gMain) return r;
  return null;
}

// ─── Button constants (io_reg.h) — 1:1 decomp ──────────────────────────────
export const A_BUTTON      = 1 << 0;
export const B_BUTTON      = 1 << 1;
export const SELECT_BUTTON = 1 << 2;
export const START_BUTTON  = 1 << 3;
export const DPAD_RIGHT    = 1 << 4;
export const DPAD_LEFT     = 1 << 5;
export const DPAD_UP       = 1 << 6;
export const DPAD_DOWN     = 1 << 7;
export const R_BUTTON      = 1 << 8;
export const L_BUTTON      = 1 << 9;

/** 1:1 decomp `DPAD_ANY` (gba/io_reg.h:713) = OR of DPAD_LEFT/RIGHT/UP/DOWN. */
export const DPAD_ANY      = DPAD_RIGHT | DPAD_LEFT | DPAD_UP | DPAD_DOWN;

// ─── SE_* constants (constants/songs.h) — subset used by Batch 04 ──────────
export const SE_SELECT = 5; // 1:1 decomp constants/songs.h

// ─── Sanity check: MAX_BATTLERS_COUNT match ────────────────────────────────
if (MAX_BATTLERS_COUNT !== 4) {
  // Sanity check — gBitTable is indexed by battler id, never > 3.
  console.warn('[battle/battle-controllers] MAX_BATTLERS_COUNT mismatch:', MAX_BATTLERS_COUNT);
}

// gBattleScripting is re-exported for the opcodes that need it without
// reloading the state module.
export { gBattleScripting };

// Exposed for the battle-controller-player lazy lookup (= avoids an ESM cycle).
(globalThis as { __battleControllers?: object }).__battleControllers = {
  snapshotMsgData: _snapshotMsgData,
  getLastPrintStringMsgData,
  BattlePutTextOnWindowBytes,
  BattlePutTextOnWindow,
  // T5: consumed by PlayerHandleYesNoBox/Input (lazy anti-cycle access).
  HandleBattleWindow: _HandleBattleWindow_BSC,
  BattleCreateYesNoCursorAt: _BattleCreateYesNoCursorAt_BSC,
  BattleDestroyYesNoCursorAt: _BattleDestroyYesNoCursorAt_BSC,
};

// ─── Cascade helpers (= documented R3 debt) ───────────────────────────────

/** 1:1 decomp `BattleControllerDummy` (battle_controllers.c). No-op callback.
 *  Set in the shared table `gBattlerControllerFuncs` (state.ts) by
 *  SetUpBattleVarsAndBirchZigzagoon, then replaced by SetControllerTo* . */
function BattleControllerDummy(): void {
  // 1:1: no-op callback (the battler has no controller assigned yet).
}

/** 1:1 decomp `HandleLinkBattleSetup()`. */
function HandleLinkBattleSetup(): void {
  // R3 debt: link battle handshake. Our port: no-op (no link battle).
}

/** 1:1 decomp `ClearBattleAnimationVars()`. Wired to battle-anim-interpreter K1. */
function ClearBattleAnimationVars(): void {
  const ba = (globalThis as Record<string, unknown>).__battleAnim as {
    ClearBattleAnimationVars?: () => void;
  } | undefined;
  ba?.ClearBattleAnimationVars?.();
}

/** 1:1 decomp `ClearBattleMonForms()`. */
function ClearBattleMonForms(): void {
  // R3 debt: per-battler form tracker (Castform weather / Unown letter).
}

/** 1:1 decomp: battle_controllers.c includes battle_ai_script_commands.h — the REAL
 *  BattleAI_HandleItemUseBeforeAISetup (battle_ai_script_commands.ts:1714) fills
 *  gBattleHistory.trainerItems from gTrainers[opponent].items. The former local stub
 *  empty here short-circuited the WHOLE AI item chain (ShouldUseItem never found
 *  any item → the trainer AI used no potion at all). Direct import = TDZ cycle
 *  (boot-dead, verified) → __battleAi bridge (same surface as AI_TrySwitchOrUseItem). */
function BattleAI_HandleItemUseBeforeAISetup(itemMask: number): void {
  const m = (globalThis as { __battleAi?: { BattleAI_HandleItemUseBeforeAISetup?: (mask: number) => void } }).__battleAi;
  m?.BattleAI_HandleItemUseBeforeAISetup?.(itemMask);
}

// ─── SetUpBattleVarsAndBirchZigzagoon 1:1 (battle_controllers.c:43-79) ──────
// Moved back from the former engine/battle/battle-setup-helpers.ts (unification BATCH 8a):
// this function and its privates (BattleControllerDummy & co, higher up in the
// same .c) live in battle_controllers.c. The 3 simplified state-ns helpers
// (_ZeroEnemyPartyMons/_CreateMon/_SetMonData) were DEAD → removed.
import {
  gActionSelectionCursor as _gActionSelectionCursor_SBV,
  gMoveSelectionCursor as _gMoveSelectionCursor_SBV,
  gBattleTypeFlags as _gBattleTypeFlags_SBV,
  setBattleControllerExecFlags as _setBattleControllerExecFlags_SBV,
  setActiveBattler as _setActiveBattler_SBV,
  MAX_BATTLERS_COUNT as _MAX_BATTLERS_COUNT_SBV,
  gBattlerControllerFuncs as _gBattlerControllerFuncs_SBV,
} from './engine/battle/state';
import { BATTLE_TYPE_FIRST_BATTLE as _BATTLE_TYPE_FIRST_BATTLE_SBV } from '../include/battle';
import { gBattlerPositions as _gBattlerPositions_SBV } from './engine/battle/util';
import {
  createEmptyPokemon as _createEmptyPokemon_SBV, CreateMon as _CreateMon_SBV,
  setupEnemyPartyForBattle as _setupEnemyPartyForBattle_SBV,
  gEnemyParty as _gEnemyParty_SBV,
} from './engine/battle/party-storage';
import { SPECIES_ZIGZAGOON as _SPECIES_ZIGZAGOON_SBV } from '../include/constants/species';

/** 1:1 decomp `SetUpBattleVarsAndBirchZigzagoon()` (battle_controllers.c:43-79).
 *  Initial battle vars setup + spawn Zigzagoon LV2 if Birch tutorial.
 *
 *  Called by CB2_InitBattleInternal (= battle_main.c:684). */
export function SetUpBattleVarsAndBirchZigzagoon(): void {
  // 1:1 decomp l. 47: gBattleMainFunc = BeginBattleIntroDummy.
  const bmf = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    setBattleMainFunc?: (fn: () => void) => void;
    BeginBattleIntroDummy?: () => void;
  } | undefined;
  if (bmf?.setBattleMainFunc && bmf.BeginBattleIntroDummy) {
    bmf.setBattleMainFunc(bmf.BeginBattleIntroDummy);
  }

  // 1:1 decomp ll. 49-55: init controller funcs + positions + UI cursors.
  for (let i = 0; i < _MAX_BATTLERS_COUNT_SBV; i++) {
    _gBattlerControllerFuncs_SBV[i] = BattleControllerDummy;
    _gBattlerPositions_SBV[i] = 0xFF;
    _gActionSelectionCursor_SBV[i] = 0;
    _gMoveSelectionCursor_SBV[i] = 0;
  }

  HandleLinkBattleSetup();
  _setBattleControllerExecFlags_SBV(0);
  ClearBattleAnimationVars();
  ClearBattleMonForms();

  // 1:1 decomp ll. 61-65: UBFIX active = reset gActiveBattler = 0.
  _setActiveBattler_SBV(0);

  BattleAI_HandleItemUseBeforeAISetup(0xF);

  // 1:1 decomp ll. 68-74: Birch tutorial = spawn Zigzagoon LV 2.
  // ZeroEnemyPartyMons + CreateMon(&gEnemyParty[0], _SPECIES_ZIGZAGOON_SBV, 2, USE_RANDOM_IVS,...) +
  // SetMonData(HELD_ITEM, 0). Path L: FULL mon via createPokemonInstance (= real CreateMon:
  // stats/moves/IVs) in the gEnemyParty that path L READS (party-storage, = the proven wild path).
  // The former _CreateMon (state ns, simplified without stats/moves) = battle unplayable on path L.
  if (_gBattleTypeFlags_SBV & _BATTLE_TYPE_FIRST_BATTLE_SBV) {
    // 1:1 decomp: CreateMon(&gEnemyParty[0], _SPECIES_ZIGZAGOON_SBV, 2, USE_RANDOM_IVS, FALSE, 0, OT_ID_PLAYER_ID, 0).
    const zig = _createEmptyPokemon_SBV();
    _CreateMon_SBV(zig, _SPECIES_ZIGZAGOON_SBV, 2, 32 /* USE_RANDOM_IVS */, false, 0, 0 /* OT_ID_PLAYER_ID */, 0);
    _setupEnemyPartyForBattle_SBV([zig]);
  }

  // 1:1 decomp ll. 77-78: unused vars (never read).
  // gUnusedFirstBattleVar1 = 0; gUnusedFirstBattleVar2 = 0;
}


// battle_main bridge (_SetUpBattleVarsAndBirchZigzagoon reads __battleSetupHelpers) —
// Object.assign: the leftover helper sets its OWN via Object.assign too (no overwrite).
Object.assign(((globalThis as Record<string, unknown>).__battleSetupHelpers ??= {}) as object,
  { SetUpBattleVarsAndBirchZigzagoon });
