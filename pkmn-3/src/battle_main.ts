/**
 * game/battle_main.ts — 1:1 MIRROR of `battle_main.c`
 * (refs/pokeemeraude/src/battle_main.c, ~5270 lines).
 *
 * MIRROR-INDEX (coverage certification 2026-06-10): battle_main.c is the
 * battle HUB — in our port it is physically split into engine subsystems
 * (historical split of the port, physical consolidation deferred, pattern
 * battle_interface C1-C4). THIS file: (a) PORTS the core functions listed
 * below, (b) RE-EXPORTS by name those that live in the
 * subsystems → EVERY function of the .c is reachable from this mirror
 * (= include battle_main.h), under the same name.
 *
 * PORTED HERE: gBattle_BG0-3 + WIN0/1 (:124-135, battleVBlankState) ·
 *   VBlankCB_Battle (:2084) · HBlankCB_Battle (:2078) · GetBattleBgTemplateData
 *   (:2385) · SpriteCB_VsLetter* (:2108-2136) · BufferPartyVsScreenHealth_At*
 *   (:742/:2138) · BattleMainCB1 (:~3890) · BattleMainCB2 (:2177) ·
 *   FreeRestoreBattleData (:2195) · CB2_QuitRecordedBattle (:2208) ·
 *   SpriteCB_UnusedBattleInit(_Main) (:2218) · CB2_InitBattle (:589) ·
 *   CB2_InitBattleInternal (:617).
 * RE-EXPORTS (they live in the indicated subsystem — see the section at the end of
 *   file): the gBattleMainFunc state machine (battle-main-functions) · action
 *   selection (battle-action-selection) · the turn order/dispatch
 *   (battle-turn-helpers/-dispatch) · the SpriteCB_* (battle-sprite-callbacks +
 *   battle-faint-anim) · CB2_HandleStartBattle (battle-link-start) ·
 *   CreateNPCTrainerParty (battle-trainer-party) · FaintClearSetData/TurnValuesCleanUp (util).
 * NOT REACHABLE (link/multi/recorded — no re-export, 1:1 gates) :
 *   CB2_PreInitMultiBattle · CB2_PreInitIngamePlayerPartnerBattle ·
 *   CB2_HandleStartMultiPartnerBattle · CB2_HandleStartMultiBattle ·
 *   SetMultiPartnerMenuParty · FindLinkBattleMaster · CB2_InitEndLinkBattle ·
 *   CB2_EndLinkBattle · EndLinkBattleInSteps · CB2_InitAskRecordBattle ·
 *   CB2_AskRecordBattle · AskRecordBattle · TryCorrectShedinjaLanguage (link
 *   trade) · SetAllPlayersBerryData/SetPlayerBerryDataInBattleStruct (battle-
 *   link-start, link) · BeginBattleIntroDummy (UNUSED decomp).
 *
 * HW-emu adaptation:
 *   - The u16 EWRAM globals `gBattle_BG*_X/Y` + `gBattle_WIN*` of the decomp are
 *     modelled by the `battleVBlankState` object (single source) + accessors
 *     `globalThis.gBattle_BG*` (get/set → battleVBlankState): the decomp convention
 *     `gBattle_BG1_X += 6` (battle_intro.ts, auto-callbacks battle_anim) writes it this way
 *     the SAME source as the one applied to the GPU by VBlankCB_Battle.
 *   - LoadOam/ProcessSpriteCopyRequests/TransferPlttBuffer/ScanlineEffect_InitHBlankDmaTransfer
 *     = R3 debt (the web runtime does them implicitly / via __scanlineEffectTick).
 */

import './pokemon_animation';
import { m4aMPlayStop, m4aSongNumStop, gMPlayInfo_SE1, gMPlayInfo_SE2 } from './m4a';
import { PlayCry_Normal, FadeOutMapMusic as _FadeOutMapMusic_sound } from './sound';
import { SE_LOW_HEALTH } from '../include/constants/songs';
import {
  ResetPaletteFade as ResetPaletteFade_rt,
  getRuntime, BlendPalettes, PALETTES_ALL, setReservedSpritePaletteCount,
  AnimateSprites as _AnimateSprites_rt, BuildOamBuffer as _BuildOamBuffer_rt,
  UpdatePaletteFade as _UpdatePaletteFade_rt, RunTasks as _RunTasks_rt,
} from '../harness/runtime/decomp-globals';
import { Random } from './random';
import { MAX_SPRITES } from '../harness/runtime/decomp-runtime';
// ESM namespace (replaces require('../save/save-block-state') CommonJS, dormant).
import * as _saveBlockNs from './engine/save/save-block-state';
import {
  gActiveBattler, gBattleTypeFlags, gBattlersCount, gBattleCommunication,
  gTrainerBattleOpponent_A, gTrainerBattleOpponent_B,
  setBattleOutcome, setActiveBattler, getBattlerControllerFunc, setBattleEnvironment,
} from './engine/battle/state';
// ESM namespace (replaces require('./state') CommonJS, dormant → throws in the browser).
import * as _stateNs from './engine/battle/state';
import {
  BATTLE_TYPE_LINK, BATTLE_TYPE_FRONTIER, BATTLE_TYPE_RECORDED,
  BATTLE_TYPE_MULTI, BATTLE_TYPE_TWO_OPPONENTS,
} from './engine/battle/constants';
import { RunTextPrinters as _RunTextPrinters_rt } from './text';
import { tickBattlerMonReveals } from './battle_controller_opponent';
import { FreeAllSpritePalettes, ResetSpriteData as _ResetSpriteDataImpl, DestroySprite as _DestroySpriteImpl, setSpriteAnims, CreateInvisibleSpriteWithCallback } from './sprite';
import {
  gScanlineEffectRegBuffers, ScanlineEffect_Clear, ScanlineEffect_SetParams,
  SCANLINE_EFFECT_DMACNT_16BIT,
} from './scanline_effect';
import {
  BattleInitBgsAndWindows, loadBattleTextboxAndBackground1to1, drawBattleEntryBackground,
  gBattleBgTemplates,
} from './battle_bg';

// ─── BG/WIN scroll state 1:1 decomp (battle_main.c:124-135) ─────────────────

/** 1:1 decomp `gBattle_BG0_X/Y` … `gBattle_BG3_X/Y` + `gBattle_WIN0H/V` +
 *  `gBattle_WIN1H/V` (EWRAM_DATA u16). Single source applied by VBlankCB_Battle. */
export const battleVBlankState = {
  bg0_x: 0, bg0_y: 0,
  bg1_x: 0, bg1_y: 0,
  bg2_x: 0, bg2_y: 0,
  bg3_x: 0, bg3_y: 0,
  win0h: 0, win0v: 0,
  win1h: 0, win1v: 0,
};

// ─── gTypeEffectiveness 1:1 decomp (battle_main.c:335-449) ──────────────────

/** 1:1 decomp `const u8 gTypeEffectiveness[336]` (battle_main.c:335-449).
 *  Flat triplets (atkType, defType, multiplier) — decomp access
 *  TYPE_EFFECT_ATK/DEF_TYPE/MULTIPLIER(i) = [i+0]/[i+1]/[i+2] (battle_main.h:26-28).
 *  The TYPE_FORESIGHT triplet separates the main table from the section
 *  "after Foresight" (Normal/Fighting hit Ghost); end = TYPE_ENDTABLE.
 *  TYPE_MUL_* multipliers: include/battle_main.ts (battle_main.h:31-34).
 *  Fidelity oracle: `scripts/audit-type-chart.cjs` (token by token). */
export const gTypeEffectiveness: ReadonlyArray<number> = [
  TYPE_NORMAL, TYPE_ROCK, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_NORMAL, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIRE, TYPE_FIRE, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIRE, TYPE_WATER, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIRE, TYPE_GRASS, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FIRE, TYPE_ICE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FIRE, TYPE_BUG, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FIRE, TYPE_ROCK, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIRE, TYPE_DRAGON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIRE, TYPE_STEEL, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_WATER, TYPE_FIRE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_WATER, TYPE_WATER, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_WATER, TYPE_GRASS, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_WATER, TYPE_GROUND, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_WATER, TYPE_ROCK, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_WATER, TYPE_DRAGON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ELECTRIC, TYPE_WATER, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ELECTRIC, TYPE_ELECTRIC, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ELECTRIC, TYPE_GRASS, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ELECTRIC, TYPE_GROUND, TYPE_MUL_NO_EFFECT,
  TYPE_ELECTRIC, TYPE_FLYING, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ELECTRIC, TYPE_DRAGON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GRASS, TYPE_FIRE, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GRASS, TYPE_WATER, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GRASS, TYPE_GRASS, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GRASS, TYPE_POISON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GRASS, TYPE_GROUND, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GRASS, TYPE_FLYING, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GRASS, TYPE_BUG, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GRASS, TYPE_ROCK, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GRASS, TYPE_DRAGON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GRASS, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ICE, TYPE_WATER, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ICE, TYPE_GRASS, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ICE, TYPE_ICE, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ICE, TYPE_GROUND, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ICE, TYPE_FLYING, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ICE, TYPE_DRAGON, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ICE, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ICE, TYPE_FIRE, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIGHTING, TYPE_NORMAL, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FIGHTING, TYPE_ICE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FIGHTING, TYPE_POISON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIGHTING, TYPE_FLYING, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIGHTING, TYPE_PSYCHIC, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIGHTING, TYPE_BUG, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FIGHTING, TYPE_ROCK, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FIGHTING, TYPE_DARK, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FIGHTING, TYPE_STEEL, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_POISON, TYPE_GRASS, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_POISON, TYPE_POISON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_POISON, TYPE_GROUND, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_POISON, TYPE_ROCK, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_POISON, TYPE_GHOST, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_POISON, TYPE_STEEL, TYPE_MUL_NO_EFFECT,
  TYPE_GROUND, TYPE_FIRE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GROUND, TYPE_ELECTRIC, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GROUND, TYPE_GRASS, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GROUND, TYPE_POISON, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GROUND, TYPE_FLYING, TYPE_MUL_NO_EFFECT,
  TYPE_GROUND, TYPE_BUG, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GROUND, TYPE_ROCK, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GROUND, TYPE_STEEL, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FLYING, TYPE_ELECTRIC, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FLYING, TYPE_GRASS, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FLYING, TYPE_FIGHTING, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FLYING, TYPE_BUG, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FLYING, TYPE_ROCK, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FLYING, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_PSYCHIC, TYPE_FIGHTING, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_PSYCHIC, TYPE_POISON, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_PSYCHIC, TYPE_PSYCHIC, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_PSYCHIC, TYPE_DARK, TYPE_MUL_NO_EFFECT,
  TYPE_PSYCHIC, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_BUG, TYPE_FIRE, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_BUG, TYPE_GRASS, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_BUG, TYPE_FIGHTING, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_BUG, TYPE_POISON, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_BUG, TYPE_FLYING, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_BUG, TYPE_PSYCHIC, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_BUG, TYPE_GHOST, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_BUG, TYPE_DARK, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_BUG, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ROCK, TYPE_FIRE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ROCK, TYPE_ICE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ROCK, TYPE_FIGHTING, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ROCK, TYPE_GROUND, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_ROCK, TYPE_FLYING, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ROCK, TYPE_BUG, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_ROCK, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GHOST, TYPE_NORMAL, TYPE_MUL_NO_EFFECT,
  TYPE_GHOST, TYPE_PSYCHIC, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_GHOST, TYPE_DARK, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GHOST, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_GHOST, TYPE_GHOST, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_DRAGON, TYPE_DRAGON, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_DRAGON, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_DARK, TYPE_FIGHTING, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_DARK, TYPE_PSYCHIC, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_DARK, TYPE_GHOST, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_DARK, TYPE_DARK, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_DARK, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_STEEL, TYPE_FIRE, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_STEEL, TYPE_WATER, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_STEEL, TYPE_ELECTRIC, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_STEEL, TYPE_ICE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_STEEL, TYPE_ROCK, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_STEEL, TYPE_STEEL, TYPE_MUL_NOT_EFFECTIVE,
  TYPE_FORESIGHT, TYPE_FORESIGHT, TYPE_MUL_NO_EFFECT,
  TYPE_NORMAL, TYPE_GHOST, TYPE_MUL_NO_EFFECT,
  TYPE_FIGHTING, TYPE_GHOST, TYPE_MUL_NO_EFFECT,
  TYPE_ENDTABLE, TYPE_ENDTABLE, TYPE_MUL_NO_EFFECT,
];

// ─── gTrainerMoneyTable 1:1 decomp (battle_main.c:474-532) ──────────────────

/** 1:1 decomp `struct TrainerMoney` (battle_main.h). */
export interface TrainerMoney { classId: number; value: number; }

/** 1:1 decomp `const struct TrainerMoney gTrainerMoneyTable[]` (battle_main.c:474-532).
 *  "This is a factor in how much money you get for beating a trainer."
 *  55 entries + sentinel 0xFF (default 5). Lookup = inline loop of
 *  Cmd_getmoneyreward (battle_script_commands.c:5621-5625, cf. bsc.ts).
 *  Fidelity oracle: `scripts/audit-trainer-money-table.cjs`. */
export const gTrainerMoneyTable: TrainerMoney[] = [
  { classId: TRAINER_CLASS_TEAM_AQUA, value: 5 },
  { classId: TRAINER_CLASS_AQUA_ADMIN, value: 10 },
  { classId: TRAINER_CLASS_AQUA_LEADER, value: 20 },
  { classId: TRAINER_CLASS_AROMA_LADY, value: 10 },
  { classId: TRAINER_CLASS_RUIN_MANIAC, value: 15 },
  { classId: TRAINER_CLASS_INTERVIEWER, value: 12 },
  { classId: TRAINER_CLASS_TUBER_F, value: 1 },
  { classId: TRAINER_CLASS_TUBER_M, value: 1 },
  { classId: TRAINER_CLASS_SIS_AND_BRO, value: 3 },
  { classId: TRAINER_CLASS_COOLTRAINER, value: 12 },
  { classId: TRAINER_CLASS_HEX_MANIAC, value: 6 },
  { classId: TRAINER_CLASS_LADY, value: 50 },
  { classId: TRAINER_CLASS_BEAUTY, value: 20 },
  { classId: TRAINER_CLASS_RICH_BOY, value: 50 },
  { classId: TRAINER_CLASS_POKEMANIAC, value: 15 },
  { classId: TRAINER_CLASS_SWIMMER_M, value: 2 },
  { classId: TRAINER_CLASS_BLACK_BELT, value: 8 },
  { classId: TRAINER_CLASS_GUITARIST, value: 8 },
  { classId: TRAINER_CLASS_KINDLER, value: 8 },
  { classId: TRAINER_CLASS_CAMPER, value: 4 },
  { classId: TRAINER_CLASS_OLD_COUPLE, value: 10 },
  { classId: TRAINER_CLASS_BUG_MANIAC, value: 15 },
  { classId: TRAINER_CLASS_PSYCHIC, value: 6 },
  { classId: TRAINER_CLASS_GENTLEMAN, value: 20 },
  { classId: TRAINER_CLASS_ELITE_FOUR, value: 25 },
  { classId: TRAINER_CLASS_LEADER, value: 25 },
  { classId: TRAINER_CLASS_SCHOOL_KID, value: 5 },
  { classId: TRAINER_CLASS_SR_AND_JR, value: 4 },
  { classId: TRAINER_CLASS_POKEFAN, value: 20 },
  { classId: TRAINER_CLASS_EXPERT, value: 10 },
  { classId: TRAINER_CLASS_YOUNGSTER, value: 4 },
  { classId: TRAINER_CLASS_CHAMPION, value: 50 },
  { classId: TRAINER_CLASS_FISHERMAN, value: 10 },
  { classId: TRAINER_CLASS_TRIATHLETE, value: 10 },
  { classId: TRAINER_CLASS_DRAGON_TAMER, value: 12 },
  { classId: TRAINER_CLASS_BIRD_KEEPER, value: 8 },
  { classId: TRAINER_CLASS_NINJA_BOY, value: 3 },
  { classId: TRAINER_CLASS_BATTLE_GIRL, value: 6 },
  { classId: TRAINER_CLASS_PARASOL_LADY, value: 10 },
  { classId: TRAINER_CLASS_SWIMMER_F, value: 2 },
  { classId: TRAINER_CLASS_PICNICKER, value: 4 },
  { classId: TRAINER_CLASS_TWINS, value: 3 },
  { classId: TRAINER_CLASS_SAILOR, value: 8 },
  { classId: TRAINER_CLASS_COLLECTOR, value: 15 },
  { classId: TRAINER_CLASS_RIVAL, value: 15 },
  { classId: TRAINER_CLASS_PKMN_BREEDER, value: 10 },
  { classId: TRAINER_CLASS_PKMN_RANGER, value: 12 },
  { classId: TRAINER_CLASS_TEAM_MAGMA, value: 5 },
  { classId: TRAINER_CLASS_MAGMA_ADMIN, value: 10 },
  { classId: TRAINER_CLASS_MAGMA_LEADER, value: 20 },
  { classId: TRAINER_CLASS_LASS, value: 4 },
  { classId: TRAINER_CLASS_BUG_CATCHER, value: 4 },
  { classId: TRAINER_CLASS_HIKER, value: 10 },
  { classId: TRAINER_CLASS_YOUNG_COUPLE, value: 8 },
  { classId: TRAINER_CLASS_WINSTRATE, value: 10 },
  { classId: 0xFF, value: 5 },  // 1:1 sentinel — default for classes not listed.
];

// ─── REG_OFFSET_* constants 1:1 decomp (= io_reg.h) ─────────────────────────

const REG_OFFSET_BG0HOFS = 0x10;
const REG_OFFSET_BG0VOFS = 0x12;
const REG_OFFSET_BG1HOFS = 0x14;
const REG_OFFSET_BG1VOFS = 0x16;
const REG_OFFSET_BG2HOFS = 0x18;
const REG_OFFSET_BG2VOFS = 0x1A;
const REG_OFFSET_BG3HOFS = 0x1C;
const REG_OFFSET_BG3VOFS = 0x1E;
const REG_OFFSET_WIN0H = 0x40;
const REG_OFFSET_WIN0V = 0x44;
const REG_OFFSET_WIN1H = 0x42;
const REG_OFFSET_WIN1V = 0x46;
const REG_OFFSET_BG0CNT = 0x08;

// ─── Cascade helpers (= R3 debt documented) ───────────────────────────────

/** 1:1 decomp `LoadOam()`. Copy OAM RAM buffer to OBJ attributes register. */
function LoadOam(): void {
  // R3 debt: our runtime does LoadOam implicitly in the sync loop.
}

/** 1:1 decomp `ProcessSpriteCopyRequests()`. */
function ProcessSpriteCopyRequests(): void {
  // R3 debt: our runtime processes sprite copies implicitly.
}

/** 1:1 decomp `TransferPlttBuffer()`. */
function TransferPlttBuffer(): void {
  // R3 debt: our runtime transfers the palette buffer every frame.
}

/** 1:1 decomp `ScanlineEffect_InitHBlankDmaTransfer()`. */
function ScanlineEffect_InitHBlankDmaTransfer(): void {
  // R3 debt: the real one (game/scanline_effect.ts) is ticked separately by the
  // runtime via globalThis.__scanlineEffectTick every VBlank. Stub here to
  // avoid a double call (= 1:1 behaviour kept).
}

// ─── VBlankCB_Battle (battle_main.c:2084-2106) ─────────────────────────────

/** 1:1 decomp `VBlankCB_Battle()` (battle_main.c:2084-2106).
 *  VBlank callback of the battle: RNG + sync BG scroll regs + WIN regs + OAM +
 *  palette + scanline effect. */
export function VBlankCB_Battle(): void {
  const rt = getRuntime();
  if (!rt) return;

  // 1:1 decomp lines 2087-2088: RNG seed change per VBlank (except link/frontier/recorded).
  if (!(gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_FRONTIER | BATTLE_TYPE_RECORDED))) {
    Random();
  }

  // 1:1 decomp lines 2090-2097: sync 8 BG scroll regs.
  rt.SetGpuReg(REG_OFFSET_BG0HOFS, battleVBlankState.bg0_x);
  rt.SetGpuReg(REG_OFFSET_BG0VOFS, battleVBlankState.bg0_y);
  rt.SetGpuReg(REG_OFFSET_BG1HOFS, battleVBlankState.bg1_x);
  rt.SetGpuReg(REG_OFFSET_BG1VOFS, battleVBlankState.bg1_y);
  rt.SetGpuReg(REG_OFFSET_BG2HOFS, battleVBlankState.bg2_x);
  rt.SetGpuReg(REG_OFFSET_BG2VOFS, battleVBlankState.bg2_y);
  rt.SetGpuReg(REG_OFFSET_BG3HOFS, battleVBlankState.bg3_x);
  rt.SetGpuReg(REG_OFFSET_BG3VOFS, battleVBlankState.bg3_y);

  // 1:1 decomp lines 2098-2101: sync 4 WIN regs.
  rt.SetGpuReg(REG_OFFSET_WIN0H, battleVBlankState.win0h);
  rt.SetGpuReg(REG_OFFSET_WIN0V, battleVBlankState.win0v);
  rt.SetGpuReg(REG_OFFSET_WIN1H, battleVBlankState.win1h);
  rt.SetGpuReg(REG_OFFSET_WIN1V, battleVBlankState.win1v);

  // 1:1 decomp lines 2102-2105.
  LoadOam();
  ProcessSpriteCopyRequests();
  TransferPlttBuffer();
  ScanlineEffect_InitHBlankDmaTransfer();
}

// ─── HBlankCB_Battle (battle_main.c:2078-2082) — UNUSED ────────────────────

/** 1:1 decomp `HBlankCB_Battle()` (battle_main.c:2078-2082). UNUSED. */
export function HBlankCB_Battle(): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp: check REG_VCOUNT range 111..DISPLAY_HEIGHT(160).
  // R3 debt: REG_VCOUNT access via runtime.
  const VCOUNT = 0;  // placeholder
  if (VCOUNT < 160 && VCOUNT >= 111) {
    // BGCNT_SCREENBASE(24) | BGCNT_TXT256x512.
    rt.SetGpuReg(REG_OFFSET_BG0CNT, (24 << 8) | 0x4000);
  }
}

// ─── GetBattleBgTemplateData (battle_main.c:2385-2416) ─────────────────────
// 🐛 fix 2026-07-02: the local "minimal stub" copy of gBattleBgTemplates had
// WRONG data (BG1 prio 1 / BG2 prio 2 instead of 0/1, screenSize 0
// everywhere) → RestoreBgAfterAnim (evolution scene) restored wrong
// priorities. Duplicate removed: single source = battle_bg.ts (1:1 battle_bg.c:123-161).

/** 1:1 decomp `GetBattleBgTemplateData(arrayId, caseId)` (battle_main.c:2385-2416).
 *  Field-by-field access to gBattleBgTemplates[arrayId] (home battle_bg.ts). */
export function GetBattleBgTemplateData(arrayId: number, caseId: number): number {
  const tpl = gBattleBgTemplates[arrayId];
  if (!tpl) return 0;
  switch (caseId) {
    case 0: return tpl.bg;
    case 1: return tpl.charBaseIndex;
    case 2: return tpl.mapBaseIndex;
    case 3: return tpl.screenSize;
    case 4: return tpl.paletteMode;
    case 5: return tpl.priority;  // Only this case is used
    case 6: return tpl.baseTile;
  }
  return 0;
}

// ─── SpriteCB_VsLetter* (battle_main.c:2108-2136) ──────────────────────────

interface VsLetterSprite {
  x: number;
  data: number[];
  affineAnimEnded?: boolean;
  callback?: ((sprite: VsLetterSprite) => void) | null;
}

/** 1:1 decomp `SpriteCB_VsLetterDummy(sprite)` (2108-2111). Empty cb. */
export function SpriteCB_VsLetterDummy(_sprite: VsLetterSprite): void {
  // Empty function 1:1.
}

/** 1:1 decomp `SpriteCB_VsLetter(sprite)` (2113-2129). Letter slide-in anim. */
export function SpriteCB_VsLetter(sprite: VsLetterSprite): void {
  if (sprite.data[0] !== 0) {
    sprite.x = sprite.data[1] + ((sprite.data[2] & 0xFF00) >> 8);
  } else {
    sprite.x = sprite.data[1] - ((sprite.data[2] & 0xFF00) >> 8);
  }
  sprite.data[2] += 0x180;

  if (sprite.affineAnimEnded) {
    // R3 debt: FreeSpriteTilesByTag + FreeSpritePaletteByTag +
    // FreeSpriteOamMatrix + DestroySprite cascade.
    sprite.callback = null;
  }
}

/** 1:1 decomp `SpriteCB_VsLetterInit(sprite)` (2131-2136). */
export function SpriteCB_VsLetterInit(sprite: VsLetterSprite): void {
  // 1:1 decomp: StartSpriteAffineAnim(sprite, 1) + PlaySE(SE_MUGSHOT).
  sprite.callback = (s) => SpriteCB_VsLetter(s);
  // R3 debt: StartSpriteAffineAnim + PlaySE(SE_MUGSHOT = 89).
}

// ─── BufferPartyVsScreenHealth (battle_main.c:742 + 2138) ──────────────────

/** 1:1 decomp `BUFFER_PARTY_VS_SCREEN_STATUS(party, flags, i)` macro.
 *  For each mon in party, set bit 2*i if healthy (= species != NONE/EGG
 *  AND hp != 0 AND status == 0). */
function _bufferPartyVsScreenStatus(party: Array<{ species?: number; hp?: number; status?: number; isEgg?: boolean }>): number {
  let flags = 0;
  for (let i = 0; i < party.length; i++) {
    const mon = party[i];
    if (!mon) continue;
    const species = mon.species ?? 0;
    const hp = mon.hp ?? 0;
    const status = mon.status ?? 0;

    if (species === 0) continue;
    // Healthy mon: species != EGG && hp != 0 && status == 0.
    const isEgg = mon.isEgg ?? false;
    if (!isEgg && hp !== 0 && status === 0) {
      flags |= 1 << (i * 2);
    }
  }
  return flags;
}

/** 1:1 decomp `BufferPartyVsScreenHealth_AtStart()` (battle_main.c:742-751). */
export function BufferPartyVsScreenHealth_AtStart(): void {
  const stateMod = _saveBlockNs as unknown as {
    gSaveBlock1Ptr: { playerParty: unknown[] };
  };
  const playerParty = (stateMod.gSaveBlock1Ptr.playerParty ?? []) as never[];
  const flags = _bufferPartyVsScreenStatus(playerParty);

  // 1:1 decomp lines 748-750: write to gBattleStruct.multiBuffer.linkBattlerHeader.
  // R3 debt: multiBuffer.linkBattlerHeader tracker (= link battle setup).
  void flags;
}

/** 1:1 decomp `BufferPartyVsScreenHealth_AtEnd(taskId)` (battle_main.c:2138-2175). */
export function BufferPartyVsScreenHealth_AtEnd(taskId: number): void {
  // 1:1 decomp: task.data[3] + task.data[4] = flags player vs enemy.
  void taskId;
  // R3 debt: multi battle player ID mapping via gLinkPlayers.
}

// ─── Globals battle_main gBattle_BG*/WIN* = live accessors on battleVBlankState ──
// Unifies the decomp convention (`gBattle_BG1_X += 6`, written by game/battle_intro.ts
// + the battle_anim auto-callbacks) with the source applied by VBlankCB_Battle, WITHOUT
// rewriting VBlankCB. (Mirror port battle_intro/battle_main — 2026-06-07.)
(() => {
  const g = globalThis as Record<string, unknown>;
  type VKey = keyof typeof battleVBlankState;
  const def = (name: string, key: VKey): void => {
    // Always (re)define: on HMR, `battleVBlankState` is a NEW instance;
    // an accessor capturing the old one would be stale (= written into the void).
    // configurable:true → redefinable at each (re)load of the module.
    Object.defineProperty(g, name, {
      configurable: true,
      get: () => battleVBlankState[key],
      set: (v: number) => { battleVBlankState[key] = v & 0xFFFF; },
    });
  };
  def('gBattle_BG0_X', 'bg0_x'); def('gBattle_BG0_Y', 'bg0_y');
  def('gBattle_BG1_X', 'bg1_x'); def('gBattle_BG1_Y', 'bg1_y');
  def('gBattle_BG2_X', 'bg2_x'); def('gBattle_BG2_Y', 'bg2_y');
  def('gBattle_BG3_X', 'bg3_x'); def('gBattle_BG3_Y', 'bg3_y');
  def('gBattle_WIN0H', 'win0h'); def('gBattle_WIN0V', 'win0v');
  def('gBattle_WIN1H', 'win1h'); def('gBattle_WIN1V', 'win1v');
  // gIntroSlideFlags ↔ __battleMainFunctions (= source of the flag read by the send-out
  // SpriteCB). battle_intro.ts clears it (&= ~1); PlayerHandleIntroSlide sets it (|= 1).
  {
    const bmf = (): { getIntroSlideFlags?: () => number; setIntroSlideFlags?: (v: number) => void } | undefined =>
      (globalThis as Record<string, unknown>).__battleMainFunctions as never;
    Object.defineProperty(g, 'gIntroSlideFlags', {
      configurable: true,
      get: () => bmf()?.getIntroSlideFlags?.() ?? 0,
      set: (v: number) => { bmf()?.setIntroSlideFlags?.(v & 0xFFFF); },
    });
  }
})();

// ════════════════════════════════════════════════════════════════════════════
// Slice 2 — BattleMainCB1/CB2 + cleanup (battle_main.c) [ex-battle-cb2.ts]
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `B_BUTTON` (io_reg.h) = 1 << 1. */
const B_BUTTON = 1 << 1;
/** 1:1 decomp `BeginNormalPaletteFade(palettes, delay, startY, endY, color)`. */
function _BeginNormalPaletteFade(palettes: number, delay: number, startY: number, endY: number, color: number): void {
  const rt = getRuntime();
  rt?.BeginNormalPaletteFade?.(
    palettes as unknown as string, delay, startY, endY, color as unknown as string,
  );
}

// ─── Cascade helpers (= R3 debt documented) ───────────────────────────────

/** 1:1 decomp `gBattleMainFunc` getter via K8. */
function _getBattleMainFunc(): (() => void) | null {
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    getBattleMainFunc?: () => (() => void) | null;
  } | undefined;
  return m?.getBattleMainFunc?.() ?? null;
}

/** 1:1 decomp `gBattlerControllerFuncs[gActiveBattler]()` (battle_main.c:3031).
 *  Call NOT gated: the installed func (SetControllerTo* / XxxBufferRunCommand /
 *  poller CompleteOnXxx) self-gates on `gBattleControllerExecFlags`. Gating
 *  here would break the 1st tick (SetControllerToPlayer must run while no
 *  flag is set). Shared table = state.ts. */
function _runBattlerController(battler: number): void {
  const fn = getBattlerControllerFunc(battler);
  if (fn) fn();
}

/** 1:1 decomp `AnimateSprites()` (sprite.c). Wired to the existing decomp-globals. */
function _AnimateSprites(): void {
  _AnimateSprites_rt();
}

/** 1:1 decomp `BuildOamBuffer()`. Wired to the existing decomp-globals. */
function _BuildOamBuffer(): void {
  _BuildOamBuffer_rt();
}

/** 1:1 decomp `RunTextPrinters()`. Wired to the existing ui/gba-text-system. */
function _RunTextPrinters(): void {
  _RunTextPrinters_rt();
}

/** 1:1 decomp `UpdatePaletteFade()`. Wired to the existing decomp-globals. */
function _UpdatePaletteFade(): void {
  _UpdatePaletteFade_rt();
}

/** 1:1 decomp `RunTasks()`. Wired to the existing decomp-globals. */
function _RunTasks(): void {
  _RunTasks_rt();
}

/** 1:1 decomp `JOY_HELD(button)`. */
function _JOY_HELD(button: number): boolean {
  const rt = getRuntime();
  const heldKeys = rt?.gMain?.heldKeys ?? 0;
  return (heldKeys & button) === button;
}

/** 1:1 decomp `RecordedBattle_CanStopPlayback()`. */
function _RecordedBattle_CanStopPlayback(): boolean {
  // R3 debt: recorded battle system.
  return false;
}

/** 1:1 decomp `ResetPaletteFadeControl()` — delegates to the real 1:1 impl
 *  (src/palette.ts, palette.c:363-381). Purged the "R3 debt" stopgap. */
function _ResetPaletteFadeControl(): void {
  ResetPaletteFadeControl();
}

/** 1:1 decomp `FreeMonSpritesGfx()`. */
function _FreeMonSpritesGfx(): void {
  // R3 debt: no-op for our web runtime.
}

/** 1:1 decomp `FreeBattleSpritesData()`. */
function _FreeBattleSpritesData(): void {
  // R3 debt: no-op.
}

/** 1:1 decomp `FreeBattleResources()`. */
function _FreeBattleResources(): void {
  // R3 debt: no-op.
}

/** 1:1 decomp `FreeAllWindowBuffers()`. */
function _FreeAllWindowBuffers(): void {
  // R3 debt: window buffer cleanup.
}

// (_ZeroEnemyPartyMons: single definition co-located with CreateNPCTrainerParty, batch 22.)

/** 1:1 decomp `SetMainCallback2(cb)`: installs the callback2 on the runtime
 *  (= gMain.callback2, ticked every frame by CallCallbacks). */
function _SetMainCallback2(cb: (() => void) | null): void {
  getRuntime()?.SetMainCallback2?.(cb as never);
}

// ─── BattleMainCB1 (battle_main.c:3026-3032) ───────────────────────────────

/** 1:1 decomp `BattleMainCB1()` (battle_main.c:3026-3032).
 *  CB1 callback: run gBattleMainFunc, then controllers per-battler. */
export function BattleMainCB1(): void {
  const mainFunc = _getBattleMainFunc();
  if (mainFunc) mainFunc();

  for (let i = 0; i < gBattlersCount; i++) {
    setActiveBattler(i);
    _runBattlerController(gActiveBattler);
  }
}

// ─── BattleMainCB2 (battle_main.c:1863-1879) ───────────────────────────────

/** 1:1 decomp `BattleMainCB2()` (battle_main.c:1863-1879).
 *  CB2 callback: anim + OAM + text + palette fade + tasks. */
export function BattleMainCB2(): void {
  _AnimateSprites();
  _BuildOamBuffer();
  _RunTextPrinters();
  _UpdatePaletteFade();
  _RunTasks();
  // Path L: the entry animation (BattleIntroSlide1/2/3) runs as a TASK via
  // _RunTasks() above (1:1: HandleIntroSlide → CreateTask).
  // ⚠️ DEBT of the mirror port: the 4 ad-hoc ticks below are NOT 1:1 (the decomp
  // does reveal/send-out via SpriteCB). TO REMOVE when send-out/reveals go through
  // the real SpriteCBs (probable cause of the text/anim desync). Kept for now
  // (behaviour kept constant during the slice 2 migration).
  tickBattlerMonReveals();
  // tickIntroSlideIn() + tickTrainerThrow() REMOVED (path L): the trainer slide-in goes through
  // SpriteCB_TrainerSlideIn (PlayerHandleDrawTrainerPic) and the throw/ball through StartAnimLinearTranslation
  // + Task_StartSendOutAnim + DoPokeballSendOutAnimation (PlayerHandleIntroTrainerBallThrow) — 100%
  // controller/SpriteCB/Task 1:1, auto-dispatched by _AnimateSprites/_RunTasks above. The ad-hoc
  // battle-sendout-anim.ts survives ONLY for path V (battle-flow.ts imports it directly).
  // tickBattlerMonReveals is KEPT (anti-black-sprite reveal of the mons, not tied to the slide/throw).

  // 1:1 decomp lines 1871-1878: B button during recorded → quit.
  if (_JOY_HELD(B_BUTTON)
      && (gBattleTypeFlags & BATTLE_TYPE_RECORDED)
      && _RecordedBattle_CanStopPlayback()) {
    setBattleOutcome(5 /* B_OUTCOME_PLAYER_TELEPORTED */);
    const stateMod = _stateNs as unknown as { setSpecialVarResult?: (v: number) => void };
    stateMod.setSpecialVarResult?.(5);

    _ResetPaletteFadeControl();
    _BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, 0 /* RGB_BLACK */);
    _SetMainCallback2(CB2_QuitRecordedBattle);
  }
}

// ─── FreeRestoreBattleData (battle_main.c:1881-1891) ───────────────────────

/** 1:1 decomp `FreeRestoreBattleData()` (battle_main.c:1881-1891). */
export function FreeRestoreBattleData(): void {
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    setMainInBattle?: (v: boolean) => void;
    getPreBattleCallback1?: () => (() => void) | null;
    setMainCallback1?: (cb: (() => void) | null) => void;
  } | undefined;
  m?.setMainCallback1?.(m?.getPreBattleCallback1?.() ?? null);
  m?.setMainInBattle?.(false);
  getRuntime().gMain.inBattle = false;   // 1:1 symmetry (battle_main.c:1885) — otherwise true at the 2nd battle.

  _ZeroEnemyPartyMons();
  m4aSongNumStop(SE_LOW_HEALTH);
  _FreeMonSpritesGfx();
  _FreeBattleSpritesData();
  _FreeBattleResources();
}

// ─── CB2_QuitRecordedBattle (battle_main.c:1893-1904) ──────────────────────

/** 1:1 decomp `CB2_QuitRecordedBattle()` (battle_main.c:1893-1904).
 *  Exit recorded playback: wait palette fade end + cleanup + restore CB2. */
export function CB2_QuitRecordedBattle(): void {
  _UpdatePaletteFade();
  const rt = getRuntime();
  if (!rt?.gPaletteFade?.active) {
    m4aMPlayStop(gMPlayInfo_SE1);
    m4aMPlayStop(gMPlayInfo_SE2);
    FreeRestoreBattleData();
    _FreeAllWindowBuffers();

    const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
      getMainSavedCallback?: () => (() => void) | null;
    } | undefined;
    _SetMainCallback2(m?.getMainSavedCallback?.() ?? null);
  }
}

// ─── SpriteCB_UnusedBattleInit (battle_main.c:1909-1958) ───────────────────

interface UnusedSprite {
  data: number[];
  callback?: ((sprite: UnusedSprite) => void) | null;
}

/** 1:1 decomp `SpriteCB_UnusedBattleInit(sprite)` (1909-1913). UNUSED. */
export function SpriteCB_UnusedBattleInit(sprite: UnusedSprite): void {
  sprite.data[0] = 0;  // sState = 0
  sprite.callback = SpriteCB_UnusedBattleInit_Main;
}

/** 1:1 decomp helper case 1 (= extracted to bypass the fallthrough, noFallthrough). */
function _spriteCB_UnusedBattleInit_Main_Case1(sprite: UnusedSprite): void {
  sprite.data[4]--;  // sDelay--
  if (sprite.data[4] === 0) {
    sprite.data[4] = 2;
    const r2 = sprite.data[1] + sprite.data[3] * 32;
    const r0 = sprite.data[2] - sprite.data[3] * 32;
    void r2; void r0;
    sprite.data[3]++;
    if (sprite.data[3] === 21) {
      sprite.data[0]++;
      sprite.data[1] = 32;
    }
  }
}

/** 1:1 decomp `SpriteCB_UnusedBattleInit_Main(sprite)` (1915-1958). UNUSED. */
export function SpriteCB_UnusedBattleInit_Main(sprite: UnusedSprite): void {
  switch (sprite.data[0]) {
    case 0:
      sprite.data[0]++;
      sprite.data[1] = 0;
      sprite.data[2] = 0x281;
      sprite.data[3] = 0;
      sprite.data[4] = 1;  // sDelay = 1
      _spriteCB_UnusedBattleInit_Main_Case1(sprite);
      break;
    case 1:
      _spriteCB_UnusedBattleInit_Main_Case1(sprite);
      break;
    case 2:
      sprite.data[1]--;
      if (sprite.data[1] === 20) {
        // 1:1 decomp: SetMainCallback2(CB2_InitBattle). R3 debt.
      }
      break;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Slice 3 — CB2_InitBattle + CB2_InitBattleInternal (battle_main.c) [ex-battle-init.ts]
// ════════════════════════════════════════════════════════════════════════════

/** 1:1 decomp `BATTLE_TYPE_INGAME_PARTNER` (battle.h:81) = bit 22.
 *  AUDIT FIX (audit-inline-battle-constants): was bit 23 → misaligned gBattleTypeFlags
 *  vs the rest of the port (double battle with Steven Mossdeep). */
const BATTLE_TYPE_INGAME_PARTNER = 1 << 22;
/** 1:1 decomp `BATTLE_TYPE_BATTLE_TOWER` (battle.h:67) = bit 8. AUDIT FIX: was bit 19. */
const BATTLE_TYPE_BATTLE_TOWER = 1 << 8;
/** 1:1 decomp `PARTY_SIZE` = 6. */
const PARTY_SIZE = 6;
/** 1:1 decomp `MAX_BATTLERS_COUNT` = 4. */
const MAX_BATTLERS_COUNT = 4;
/** 1:1 decomp `MULTIUSE_STATE` = 0. */
const MULTIUSE_STATE = 0;
/** 1:1 decomp `BATTLE_ENVIRONMENT_BUILDING` = 8. */
const BATTLE_ENVIRONMENT_BUILDING = 8;
/** 1:1 decomp `TRAINER_STEVEN_PARTNER` ID (trainers.h:17) = 3075. AUDIT FIX: was 768
 *  → the Mossdeep double battle did not recognise Steven as the partner. */
const TRAINER_STEVEN_PARTNER = 3075;
/** 1:1 decomp `FRIENDSHIP_EVENT_LEAGUE_BATTLE` = 3 (include/constants/pokemon.h:177;
 *  the old value 6 = FRIENDSHIP_EVENT_FAINT_SMALL, hidden while _AdjustFriendship
 *  was a no-op stub). */
const FRIENDSHIP_EVENT_LEAGUE_BATTLE = 3;
/** 1:1 decomp `DISPLAY_WIDTH` = 240, `DISPLAY_HEIGHT` = 160. */
const DISPLAY_WIDTH = 240;
const DISPLAY_HEIGHT = 160;
// REG_OFFSET_* specific to init (WIN0H/WIN0V/BG3HOFS already defined in slice 1).
const REG_OFFSET_MOSAIC = 0x4C;
const REG_OFFSET_WININ = 0x48;
const REG_OFFSET_WINOUT = 0x4A;

/** 1:1 decomp `WIN_RANGE(a, b)` = (a << 8) | b. */
function WIN_RANGE(a: number, b: number): number {
  return ((a & 0xFF) << 8) | (b & 0xFF);
}

// ─── Cascade helpers init (= R3 debt documented) ───────────────────────────

/** 1:1 decomp `MoveSaveBlocks_ResetHeap()` (save.c). */
function _MoveSaveBlocks_ResetHeap(): void { /* R3 debt: heap reset (n/a web). */ }
/** 1:1 decomp `AllocateBattleResources()`. */
function _AllocateBattleResources(): void { /* R3 debt: gBattleResources alloc. */ }
/** 1:1 decomp `AllocateBattleSpritesData()`. */
function _AllocateBattleSpritesData(): void { /* R3 debt. */ }
/** 1:1 decomp `AllocateMonSpritesGfx()`. */
function _AllocateMonSpritesGfx(): void { /* R3 debt. */ }
/** 1:1 decomp `RecordedBattle_ClearFrontierPassFlag()`. */
function _RecordedBattle_ClearFrontierPassFlag(): void { /* R3 debt. */ }
/** 1:1 decomp `HandleLinkBattleSetup()`. */
function _HandleLinkBattleSetup(): void { /* R3 debt. */ }

/** 1:1 decomp `SetHBlankCallback(cb)`. */
function _SetHBlankCallback(_cb: (() => void) | null): void { /* R3 debt (HBlank scanline). */ }
/** 1:1 decomp `SetVBlankCallback(cb)`: installs the runtime VBlank callback. */
function _SetVBlankCallback(cb: (() => void) | null): void {
  getRuntime()?.SetVBlankCallback?.(cb);
}
/** 1:1 decomp `CpuFill32(value, dest, size)`. */
function _CpuFill32(_value: number, _dest: unknown, _size: number): void { /* R3 debt: DMA VRAM clear. */ }
/** 1:1 decomp `SetGpuReg(reg, value)`. */
function _SetGpuReg(reg: number, value: number): void {
  getRuntime()?.SetGpuReg?.(reg, value);
}
/** 1:1 decomp `ResetPaletteFade()` (palette.c:374). FIX user "black bars
 *  of the intro" 2026-06-11: this empty stub left the BLACK fade of the transition
 *  entry ACTIVE for the whole slide -> the bands scrolled in the black
 *  (invisible), then POPPED the revealed battle. The decomp resets the fade HERE (the
 *  1px WIN0 slit provides the geometric black, not the palette). */
function _ResetPaletteFade(): void { ResetPaletteFade_rt(); }

/** 1:1 decomp `InitBattleBgsVideo()` (battle_bg.c) → CpuFill32(0,VRAM) + BattleInitBgsAndWindows. */
function _InitBattleBgsVideo(): void {
  const rt = getRuntime();
  if (!rt) return;
  rt.gba.vram.fill(0);          // 1:1 CpuFill32(0, VRAM, VRAM_SIZE)
  BattleInitBgsAndWindows();    // 1:1 InitBattleBgsVideo → BattleInitBgsAndWindows
}
/** 1:1 decomp `LoadBattleTextboxAndBackground()` (battle_bg.c:859) — async fire-and-forget. */
function _LoadBattleTextboxAndBackground(env: number): void {
  void loadBattleTextboxAndBackground1to1(env);
}
/** 1:1 decomp `ResetSpriteData()` (sprite.c:294). */
function _ResetSpriteData(): void { _ResetSpriteDataImpl(); }
/** 1:1 decomp `ResetTasks()`. */
function _ResetTasks(): void { getRuntime()?.ResetTasks(); }
/** 1:1 decomp `FreeAllSpritePalettes()` (sprite.c). */
function _FreeAllSpritePalettes(): void { FreeAllSpritePalettes(); }
// SetWildMonHeldItem: ported 1:1 into party-storage (pokemon.c equiv); former no-op stub removed.

/** Wired to BattleSetup_GetEnvironmentId (battle_setup.c). */
function _BattleSetup_GetEnvironmentId(): number {
  const m = (globalThis as Record<string, unknown>).__battleSetupHelpers as {
    BattleSetup_GetEnvironmentId?: () => number;
  } | undefined;
  return m?.BattleSetup_GetEnvironmentId?.() ?? 0;
}
/** Wired to SetUpBattleVarsAndBirchZigzagoon (battle_setup.c). */
function _SetUpBattleVarsAndBirchZigzagoon(): void {
  const m = (globalThis as Record<string, unknown>).__battleSetupHelpers as {
    SetUpBattleVarsAndBirchZigzagoon?: () => void;
  } | undefined;
  m?.SetUpBattleVarsAndBirchZigzagoon?.();
}
/** Wired to CB2_HandleStartBattle (battle-link-start.ts). */
function _getCB2_HandleStartBattle(): () => void {
  const m = (globalThis as Record<string, unknown>).__battleLinkStart as {
    CB2_HandleStartBattle?: () => void;
  } | undefined;
  return m?.CB2_HandleStartBattle ?? ((): void => { /* noop */ });
}
// ─── CreateNPCTrainerParty (1:1 bm.c:1960-2076, ex battle-trainer-party.ts, batch 22) ──
// Imports of the CreateNPCTrainerParty block (ex battle-trainer-party.ts, batch 22):
import {
  BATTLE_TYPE_FRONTIER as _BTP_FRONTIER, BATTLE_TYPE_EREADER_TRAINER as _BTP_EREADER,
  BATTLE_TYPE_TRAINER_HILL as _BTP_HILL, BATTLE_TYPE_TWO_OPPONENTS as _BTP_TWO_OPP,
} from './engine/battle/constants';
import { MAX_PER_STAT_IVS as _BTP_MAX_IVS } from '../include/constants/pokemon';
import { TRAINER_SECRET_BASE as _BTP_SECRET_BASE } from '../include/constants/trainers';
import {
  TYPE_MUL_NO_EFFECT, TYPE_MUL_NOT_EFFECTIVE, TYPE_MUL_SUPER_EFFECTIVE,
  TYPE_FORESIGHT, TYPE_ENDTABLE,
} from '../include/battle_main';
import {
  TYPE_NORMAL, TYPE_FIGHTING, TYPE_FLYING, TYPE_POISON, TYPE_GROUND,
  TYPE_ROCK, TYPE_BUG, TYPE_GHOST, TYPE_STEEL, TYPE_FIRE, TYPE_WATER,
  TYPE_GRASS, TYPE_ELECTRIC, TYPE_PSYCHIC, TYPE_ICE, TYPE_DRAGON, TYPE_DARK,
} from '../include/constants/pokemon';
import {
  TRAINER_CLASS_TEAM_AQUA, TRAINER_CLASS_AQUA_ADMIN, TRAINER_CLASS_AQUA_LEADER,
  TRAINER_CLASS_AROMA_LADY, TRAINER_CLASS_RUIN_MANIAC, TRAINER_CLASS_INTERVIEWER,
  TRAINER_CLASS_TUBER_F, TRAINER_CLASS_TUBER_M, TRAINER_CLASS_SIS_AND_BRO,
  TRAINER_CLASS_COOLTRAINER, TRAINER_CLASS_HEX_MANIAC, TRAINER_CLASS_LADY,
  TRAINER_CLASS_BEAUTY, TRAINER_CLASS_RICH_BOY, TRAINER_CLASS_POKEMANIAC,
  TRAINER_CLASS_SWIMMER_M, TRAINER_CLASS_BLACK_BELT, TRAINER_CLASS_GUITARIST,
  TRAINER_CLASS_KINDLER, TRAINER_CLASS_CAMPER, TRAINER_CLASS_OLD_COUPLE,
  TRAINER_CLASS_BUG_MANIAC, TRAINER_CLASS_PSYCHIC, TRAINER_CLASS_GENTLEMAN,
  TRAINER_CLASS_ELITE_FOUR, TRAINER_CLASS_LEADER, TRAINER_CLASS_SCHOOL_KID,
  TRAINER_CLASS_SR_AND_JR, TRAINER_CLASS_POKEFAN, TRAINER_CLASS_EXPERT,
  TRAINER_CLASS_YOUNGSTER, TRAINER_CLASS_CHAMPION, TRAINER_CLASS_FISHERMAN,
  TRAINER_CLASS_TRIATHLETE, TRAINER_CLASS_DRAGON_TAMER, TRAINER_CLASS_BIRD_KEEPER,
  TRAINER_CLASS_NINJA_BOY, TRAINER_CLASS_BATTLE_GIRL, TRAINER_CLASS_PARASOL_LADY,
  TRAINER_CLASS_SWIMMER_F, TRAINER_CLASS_PICNICKER, TRAINER_CLASS_TWINS,
  TRAINER_CLASS_SAILOR, TRAINER_CLASS_COLLECTOR, TRAINER_CLASS_RIVAL,
  TRAINER_CLASS_PKMN_BREEDER, TRAINER_CLASS_PKMN_RANGER, TRAINER_CLASS_TEAM_MAGMA,
  TRAINER_CLASS_MAGMA_ADMIN, TRAINER_CLASS_MAGMA_LEADER, TRAINER_CLASS_LASS,
  TRAINER_CLASS_BUG_CATCHER, TRAINER_CLASS_HIKER, TRAINER_CLASS_YOUNG_COUPLE,
  TRAINER_CLASS_WINSTRATE,
} from '../include/constants/trainers';
// Path L (anti-TDZ note kept): the NUMERIC CreateMon 1:1 is imported VIA party-storage
// (re-export of the home) - NOT as a direct edge (ESM init reordering breaks decomp-globals _rt).
import { CreateMon as _BTP_CreateMon, setupEnemyPartyForBattle as _BTP_setupEnemyParty,
  createEmptyPokemon as _BTP_createEmptyMon, SetMonData as _BTP_SetMonData,
  SetMonMoveSlot as _BTP_SetMonMoveSlot, type Pokemon as _BTP_Pokemon } from './engine/battle/party-storage';

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `_BTP_PARTY_SIZE` = 6. */
const _BTP_PARTY_SIZE = 6;

/** 1:1 decomp `_BTP_MAX_MON_MOVES` = 4. */
const _BTP_MAX_MON_MOVES = 4;

/** 1:1 decomp `_BTP_F_TRAINER_FEMALE` (= bit 7 of encounterMusic_gender). */
const _BTP_F_TRAINER_FEMALE = 0x80;

/** 1:1 decomp `_BTP_F_TRAINER_PARTY_CUSTOM_MOVESET` (= bit 0). */
const _BTP_F_TRAINER_PARTY_CUSTOM_MOVESET = 1;

/** 1:1 decomp `_BTP_F_TRAINER_PARTY_HELD_ITEM` (= bit 1). */
const _BTP_F_TRAINER_PARTY_HELD_ITEM = 2;

/** 1:1 decomp `_BTP_OT_ID_RANDOM_NO_SHINY` (pokemon.c). Magic flag for CreateMon. */
const _BTP_OT_ID_RANDOM_NO_SHINY = 2;

/** 1:1 decomp `_BTP_EOS` = 0xFF (end of string sentinel). */
const _BTP_EOS = 0xFF;

/** 1:1 decomp `MON_DATA_*` field IDs. */
const _BTP_MON_DATA_MOVE1 = 13;
const _BTP_MON_DATA_PP1 = 17;
const _BTP_MON_DATA_HELD_ITEM = 22;

// ─── Trainer party member types 1:1 decomp ─────────────────────────────────

/** 1:1 decomp `struct TrainerMonNoItemDefaultMoves` (data/trainers.h). */
interface TrainerMonNoItemDefaultMoves {
  iv: number;
  lvl: number;
  species: number;
}

/** 1:1 decomp `struct TrainerMonNoItemCustomMoves`. */
interface TrainerMonNoItemCustomMoves extends TrainerMonNoItemDefaultMoves {
  moves: number[];  // [4]
}

/** 1:1 decomp `struct TrainerMonItemDefaultMoves`. */
interface TrainerMonItemDefaultMoves extends TrainerMonNoItemDefaultMoves {
  heldItem: number;
}

/** 1:1 decomp `struct TrainerMonItemCustomMoves`. */
interface TrainerMonItemCustomMoves extends TrainerMonItemDefaultMoves {
  moves: number[];
}

/** 1:1 decomp `union party_t` in `struct Trainer`. */
type TrainerPartyData = {
  NoItemDefaultMoves?: TrainerMonNoItemDefaultMoves[];
  NoItemCustomMoves?: TrainerMonNoItemCustomMoves[];
  ItemDefaultMoves?: TrainerMonItemDefaultMoves[];
  ItemCustomMoves?: TrainerMonItemCustomMoves[];
};

/** 1:1 decomp `struct Trainer` (= entries in gTrainers[]). */
interface TrainerData {
  partyFlags: number;
  trainerClass: number;
  encounterMusic_gender: number;
  trainerPic: number;
  trainerName: number[];
  items: number[];
  doubleBattle: boolean;
  aiFlags: number;
  partySize: number;
  party: TrainerPartyData;
}

// ─── Cascade helpers (= R3 debt documented) ───────────────────────────────

/** 1:1 decomp `gTrainers[trainerNum]` lookup. */
function _getTrainerData(trainerNum: number): TrainerData | null {
  // Cascade: auto-extracted trainer data from decomp-data/trainer-parties.json.
  // For now: lazy lookup via globalThis if available, otherwise null.
  const trainers = (globalThis as { __gTrainers?: Record<number, TrainerData> }).__gTrainers;
  return trainers?.[trainerNum] ?? null;
}

/** 1:1 decomp `gSpeciesNames[species]` (data/text/species_names.h). */
function _getSpeciesName(species: number): number[] {
  // R3 debt: full species names table. For now: empty array.
  void species;
  return [];
}

/** 1:1 decomp `gBattleMoves[moveId].pp` (data/battle_moves.h). */
function _getMovePp(moveId: number): number {
  // Lazy lookup via window data.
  const moves = (globalThis as { __battleMovesData?: Array<{ pp?: number }> }).__battleMovesData;
  return moves?.[moveId]?.pp ?? 0;
}

/** 1:1 decomp `_BTP_CreateMon(party, species, level, iv, useRandomIvs, personality, otIdType, otIdNum)`
 *  (pokemon.c). Full generator of a mon (= stats, ability, moves auto). */
function __BTP_CreateMon(
  monSlot: { species: number; level: number; iv: number; personality: number; moves: number[]; pp: number[]; heldItem: number },
  species: number, level: number, fixedIV: number,
  _useRandomIvs: boolean, personality: number, _otIdType: number, _otIdNum: number,
): void {
  // R3 debt: full CreateMon with stats calc + ability + auto moveset.
  // For now: minimal field set.
  monSlot.species = species;
  monSlot.level = level;
  monSlot.iv = fixedIV;
  monSlot.personality = personality;
  // Cascade: SetBoxMonPokerusStatus, CalculateMonStats, ApplyEvolution items.
}

/** 1:1 decomp `_BTP_SetMonData(mon, field, data)` (pokemon.c). */
function __BTP_SetMonData(
  monSlot: { moves: number[]; pp: number[]; heldItem?: number },
  field: number, value: number,
): void {
  if (field >= _BTP_MON_DATA_MOVE1 && field < _BTP_MON_DATA_MOVE1 + 4) {
    monSlot.moves[field - _BTP_MON_DATA_MOVE1] = value;
  } else if (field >= _BTP_MON_DATA_PP1 && field < _BTP_MON_DATA_PP1 + 4) {
    monSlot.pp[field - _BTP_MON_DATA_PP1] = value;
  } else if (field === _BTP_MON_DATA_HELD_ITEM) {
    monSlot.heldItem = value;
  }
}

/** 1:1 decomp `ZeroEnemyPartyMons()`. Clear gEnemyParty[6] = 0. */
function _ZeroEnemyPartyMons(): void {
  const stateMod = _stateNs as unknown as { gEnemyParty?: unknown[] };
  if (stateMod.gEnemyParty) {
    for (let i = 0; i < _BTP_PARTY_SIZE; i++) {
      stateMod.gEnemyParty[i] = {
        species: 0, level: 0, iv: 0, personality: 0,
        moves: [0, 0, 0, 0], pp: [0, 0, 0, 0],
        heldItem: 0,
      };
    }
  }
}

/** 1:1 decomp `_BTP_CreateMon(&party[i], species, lvl, fixedIV, TRUE, personality, _BTP_OT_ID_RANDOM_NO_SHINY, 0)`
 *  (battle_main.c:2014) via our BATTLE-READY generator. `personality` FORCED
 *  (pokemon.ts:412 does NOT consume the RNG for the PID) → nature/ability-slot/gender/shiny
 *  derived from the PID 1:1. `fixedIV` applied to the 6 IVs (= CreateMon `fixedIV`). Without `moves`
 *  → pickLevelUpMoves = native level moveset (= CreateMon default-moves 1:1). */
function _makeTrainerMon(
  species: number, lvl: number, fixedIV: number, personality: number,
  moves?: number[], heldItem?: number,
): _BTP_Pokemon {
  // 1:1 decomp battle_main.c:2014: _BTP_CreateMon(&party[i], species, lvl, fixedIV, TRUE, personality,
  // _BTP_OT_ID_RANDOM_NO_SHINY, 0). personality FORCED (PID = nature/ability-slot/gender/shiny 1:1);
  // _BTP_OT_ID_RANDOM_NO_SHINY = random non-shiny OT id (≠ player → IsOtherTrainer = true, 1:1).
  const mon = _BTP_createEmptyMon();
  _BTP_CreateMon(mon, species, lvl, fixedIV, true, personality >>> 0, _BTP_OT_ID_RANDOM_NO_SHINY, 0);
  if (moves && moves.length) {
    // 1:1 lines 2028-2032: custom moveset → set the 4 slots (move + base PP via _BTP_SetMonMoveSlot;
    // empty slot = move 0). Overrides the level-up moveset set by CreateMon.
    for (let j = 0; j < 4 /* _BTP_MAX_MON_MOVES */; j++) _BTP_SetMonMoveSlot(mon, moves[j] ?? 0, j);
  }
  if (heldItem) _BTP_SetMonData(mon, _BTP_MON_DATA_HELD_ITEM, heldItem);
  return mon;
}

// ─── CreateNPCTrainerParty (battle_main.c:1960) — strict 1:1 ───

/** 1:1 decomp `CreateNPCTrainerParty(party, trainerNum, firstTrainer)`
 *  (battle_main.c:1960-2076). Loads a trainer's party from gTrainers[].
 *
 *  Returns gTrainers[trainerNum].partySize (= number of mons), 0 if
 *  _BTP_SECRET_BASE (= handled elsewhere). */
export function CreateNPCTrainerParty(
  party: Array<{
    species: number; level: number; iv: number; personality: number;
    moves: number[]; pp: number[]; heldItem: number;
  }> | null,
  trainerNum: number, firstTrainer: boolean,
): number {
  let nameHash = 0;
  let personalityValue: number;
  let fixedIV: number;
  let i: number, j: number;
  let monsCount: number;

  // 1:1 decomp lines 1968-1969: _BTP_SECRET_BASE = handled elsewhere.
  if (trainerNum === _BTP_SECRET_BASE) return 0;

  const trainerData = _getTrainerData(trainerNum);
  if (!trainerData) {
    console.warn(`[battle-trainer-party] No trainer data for ID ${trainerNum} (R3 debt)`);
    return 0;
  }

  // 1:1 decomp lines 1971-1973: skip if Frontier/Ereader/Trainer Hill.
  if ((_stateNs.gBattleTypeFlags & BATTLE_TYPE_TRAINER)
      && !(_stateNs.gBattleTypeFlags & (_BTP_FRONTIER
                               | _BTP_EREADER
                               | _BTP_HILL))) {
    // 1:1 decomp lines 1975-1976: zero party for the first trainer.
    if (firstTrainer) {
      _ZeroEnemyPartyMons();
    }

    // 1:1 decomp lines 1978-1988: monsCount = trainerData.partySize, capped at
    // _BTP_PARTY_SIZE/2 for TWO_OPPONENTS.
    if (_stateNs.gBattleTypeFlags & _BTP_TWO_OPP) {
      monsCount = trainerData.partySize > Math.floor(_BTP_PARTY_SIZE / 2)
        ? Math.floor(_BTP_PARTY_SIZE / 2)
        : trainerData.partySize;
    } else {
      monsCount = trainerData.partySize;
    }

    // Path L: we ACCUMULATE the BATTLE-READY mons, then ONE single _BTP_setupEnemyParty (which zeroes the
    // 6 slots = ZeroEnemyPartyMons + fills). One call per mon would overwrite the previous ones.
    // DEBT (out of scope for single): multi-trainer (TWO_OPPONENTS, firstTrainer=false) would overwrite the
    // party of the 1st trainer -> to handle with a persistent accumulator once the double is ported.
    const acc: _BTP_Pokemon[] = [];
    for (i = 0; i < monsCount; i++) {
      // 1:1 decomp lines 1993-1998: personality init per the gender flag.
      if (trainerData.doubleBattle) {
        personalityValue = 0x80;
      } else if (trainerData.encounterMusic_gender & _BTP_F_TRAINER_FEMALE) {
        personalityValue = 0x78;  // skew female
      } else {
        personalityValue = 0x88;  // skew male
      }

      // 1:1 decomp lines 2000-2001: trainerName hash sum. ⚠️ nameHash is NOT reset per mon
      // (FUNCTION scope in the decomp, accumulated across the mons).
      for (j = 0; trainerData.trainerName[j] !== _BTP_EOS && j < trainerData.trainerName.length; j++) {
        nameHash += trainerData.trainerName[j];
      }

      // 1:1 decomp lines 2003-2069: switch on partyFlags (4 variants). Battle-ready mon via _makeTrainerMon.
      switch (trainerData.partyFlags) {
        case 0: {
          const partyData = trainerData.party.NoItemDefaultMoves;
          if (!partyData || !partyData[i]) break;
          const speciesName = _getSpeciesName(partyData[i].species);
          for (j = 0; speciesName[j] !== _BTP_EOS && j < speciesName.length; j++) nameHash += speciesName[j];
          personalityValue += nameHash << 8;
          fixedIV = Math.floor(partyData[i].iv * _BTP_MAX_IVS / 255);
          acc.push(_makeTrainerMon(partyData[i].species, partyData[i].lvl, fixedIV, personalityValue));
          break;
        }
        case _BTP_F_TRAINER_PARTY_CUSTOM_MOVESET: {
          const partyData = trainerData.party.NoItemCustomMoves;
          if (!partyData || !partyData[i]) break;
          const speciesName = _getSpeciesName(partyData[i].species);
          for (j = 0; speciesName[j] !== _BTP_EOS && j < speciesName.length; j++) nameHash += speciesName[j];
          personalityValue += nameHash << 8;
          fixedIV = Math.floor(partyData[i].iv * _BTP_MAX_IVS / 255);
          acc.push(_makeTrainerMon(partyData[i].species, partyData[i].lvl, fixedIV, personalityValue, partyData[i].moves));
          break;
        }
        case _BTP_F_TRAINER_PARTY_HELD_ITEM: {
          const partyData = trainerData.party.ItemDefaultMoves;
          if (!partyData || !partyData[i]) break;
          const speciesName = _getSpeciesName(partyData[i].species);
          for (j = 0; speciesName[j] !== _BTP_EOS && j < speciesName.length; j++) nameHash += speciesName[j];
          personalityValue += nameHash << 8;
          fixedIV = Math.floor(partyData[i].iv * _BTP_MAX_IVS / 255);
          acc.push(_makeTrainerMon(partyData[i].species, partyData[i].lvl, fixedIV, personalityValue, undefined, partyData[i].heldItem));
          break;
        }
        case _BTP_F_TRAINER_PARTY_CUSTOM_MOVESET | _BTP_F_TRAINER_PARTY_HELD_ITEM: {
          const partyData = trainerData.party.ItemCustomMoves;
          if (!partyData || !partyData[i]) break;
          const speciesName = _getSpeciesName(partyData[i].species);
          for (j = 0; speciesName[j] !== _BTP_EOS && j < speciesName.length; j++) nameHash += speciesName[j];
          personalityValue += nameHash << 8;
          fixedIV = Math.floor(partyData[i].iv * _BTP_MAX_IVS / 255);
          acc.push(_makeTrainerMon(partyData[i].species, partyData[i].lvl, fixedIV, personalityValue, partyData[i].moves, partyData[i].heldItem));
          break;
        }
      }
    }

    // 1:1: writes gEnemyParty (party-storage) at the trainer's offset (0 if firstTrainer, else
    // PARTY_SIZE/2) WITHOUT re-zeroing for the 2nd trainer → the 2 parties (TWO_OPPONENTS) coexist.
    _BTP_setupEnemyParty(acc, firstTrainer);

    // 1:1 decomp line 2072: ORs the doubleBattle flag into _stateNs.gBattleTypeFlags.
    if (trainerData.doubleBattle) {
      _stateNs.setBattleTypeFlags(_stateNs.gBattleTypeFlags | 1 /* BATTLE_TYPE_DOUBLE */);
    }
  }

  return trainerData.partySize;
}

// CB2_HandleStartMulti* / PreInit* — not ported (R3 debt multi/partner).
/** 1:1 decomp `CB2_HandleStartMultiPartnerBattle()` (battle_main.c:1161-1408).
 *  NON-LINK BRANCH ONLY (offline solo, path 0 → 1(else) → 13 → 16). Cases 2-15
 *  (SendBlock / GetBlockReceived / RNG-seed / Shedinja link) = LINK, not ported, out of
 *  the solo scope (link not ported). EXACT mirror of the offline CB2_HandleStartBattle of the port
 *  (same idioms _ShowBg/_BattleInitAllSprites/_setMainCallback1). InitBattleControllers
 *  will wire the INGAME_PARTNER path (partner controller = agent L3). */
function _CB2_HandleStartMultiPartnerBattle(): void {
  const playerMultiplayerId = _GetMultiplayerId();
  gBattleScripting.multiplayerId = playerMultiplayerId;
  // 1:1 :1172 partnerMultiplayerId = playerMultiplayerId ^ BIT_SIDE — used by LINK only (omitted).

  _RunTasks();
  _AnimateSprites();
  _BuildOamBuffer();

  switch (gBattleCommunication[MULTIUSE_STATE]) {
    case 0:
      // 1:1 :1176-1188.
      if (!_IsDma3ManagerBusyWithBgCopy()) {
        _ShowBg(0); _ShowBg(1); _ShowBg(2); _ShowBg(3);
        _FillAroundBattleWindows();
        gBattleCommunication[MULTIUSE_STATE] = 1;
      }
      if (_getWirelessCommType()) _LoadWirelessStatusIndicatorSpriteGfx();
      // 1:1 :1188 fall through.
      /* falls through */
    case 1:
      // 1:1 :1189-1228: the LINK branch (if BATTLE_TYPE_LINK) = link, not ported, out of
      //   the solo scope. We keep the offline `else` (:1222-1228).
      if (!(gBattleTypeFlags & BATTLE_TYPE_LINK)) {
        if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
          setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_IS_MASTER);
        }
        gBattleCommunication[MULTIUSE_STATE] = 13;
        _SetAllPlayersBerryData();
      }
      break;
    case 13:
      // 1:1 :1367-1376.
      _InitBattleControllers();
      _RecordedBattle_SetTrainerInfo();
      gBattleCommunication[SPRITES_INIT_STATE1] = 0;
      gBattleCommunication[SPRITES_INIT_STATE2] = 0;
      if (gBattleTypeFlags & BATTLE_TYPE_LINK)
        gBattleCommunication[MULTIUSE_STATE] = 14;
      else
        gBattleCommunication[MULTIUSE_STATE] = 16;
      break;
    case 16:
      // 1:1 :1395-1406: finish, start battle. (TrySetLinkBattleTowerEnemyPartyLevel =
      //   link/tower, not ported in solo; the LINK_IN_BATTLE flag = link gate.)
      if (_BattleInitAllSprites(SPRITES_INIT_STATE1, SPRITES_INIT_STATE2)) {
        _setMainCallback1(_BattleMainCB1);
        _SetMainCallback2(_BattleMainCB2);
        if (gBattleTypeFlags & BATTLE_TYPE_LINK)
          setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_LINK_IN_BATTLE);
      }
      break;
  }
}
function _CB2_HandleStartMultiBattle(): void { /* R3 debt multi */ }
function _CB2_PreInitMultiBattle(): void { /* R3 debt multi */ }
/** 1:1 decomp `CB2_PreInitIngamePlayerPartnerBattle()` (battle_main.c:1528-1562).
 *  SIMPLIFIED 1:1 VERSION: the .c (case 0) allocates sMultiPartnerPartyBuffer +
 *  SetMultiPartnerMenuParty + saves callback/flags + ShowPartyMenuToShowcaseMultiBattleParty
 *  (cosmetic party menu that PRESENTS the multi team), then (case 1) waits for the end of the fade
 *  and goes to CB2_InitBattleInternal, restoring flags/callback. We OMIT the showcase
 *  (party_menu.c not ported) AND the save/restore (useless without the party menu that would
 *  modify them) → we go DIRECTLY to CB2_InitBattleInternal, the final step of the machine.
 *  FILE-OPUS: port ShowPartyMenuToShowcaseMultiBattleParty (showcase). */
function _CB2_PreInitIngamePlayerPartnerBattle(): void {
  CB2_InitBattleInternal();
}

// ─── CB2_InitBattle (battle_main.c:588-617) ────────────────────────────────

/** 1:1 decomp `CB2_InitBattle()` (battle_main.c:588-617).
 *  Battle entry boot: alloc resources + branch by BATTLE_TYPE_MULTI. */
export function CB2_InitBattle(): void {
  _MoveSaveBlocks_ResetHeap();
  _AllocateBattleResources();
  _AllocateBattleSpritesData();
  _AllocateMonSpritesGfx();
  _RecordedBattle_ClearFrontierPassFlag();

  if (gBattleTypeFlags & BATTLE_TYPE_MULTI) {
    if (gBattleTypeFlags & BATTLE_TYPE_RECORDED) {
      CB2_InitBattleInternal();
    } else if (!(gBattleTypeFlags & BATTLE_TYPE_INGAME_PARTNER)) {
      _HandleLinkBattleSetup();
      _SetMainCallback2(_CB2_PreInitMultiBattle);
    } else {
      _SetMainCallback2(_CB2_PreInitIngamePlayerPartnerBattle);
    }
    gBattleCommunication[MULTIUSE_STATE] = 0;
  } else {
    CB2_InitBattleInternal();
  }
}

// ─── CB2_InitBattleInternal (battle_main.c:619-710) ────────────────────────

/** 1:1 decomp `CB2_InitBattleInternal()` (battle_main.c:619-710).
 *  Full battle setup: VRAM clear + GPU/WIN regs + scanline + BGs + sprites +
 *  CB2 dispatch by type + trainer party + friendship. battleVBlankState +
 *  VBlankCB_Battle = DIRECT access (same module = more 1:1 than the old lazy global). */
export function CB2_InitBattleInternal(): void {
  _SetHBlankCallback(null);
  _SetVBlankCallback(null);

  _CpuFill32(0, null /* VRAM */, 0x18000);

  _SetGpuReg(REG_OFFSET_MOSAIC, 0);
  _SetGpuReg(REG_OFFSET_WIN0H, DISPLAY_WIDTH);
  _SetGpuReg(REG_OFFSET_WIN0V, WIN_RANGE(DISPLAY_HEIGHT / 2, DISPLAY_HEIGHT / 2 + 1));
  _SetGpuReg(REG_OFFSET_WININ, 0);
  _SetGpuReg(REG_OFFSET_WINOUT, 0);
  // 1:1: WIN0 active (DISPCNT_WIN0_ON = 0x2000). WININ=0/WINOUT=0 mask the screen
  // (geometric black) until the bands open (BattleIntroSlide case 1).
  _SetGpuReg(0x00 /*REG_OFFSET_DISPCNT*/, (getRuntime()?.GetGpuReg?.(0x00) ?? 0) | 0x2000);

  battleVBlankState.win0h = DISPLAY_WIDTH;

  // gPartnerTrainerId via lazy globalThis.
  const stateMod = (globalThis as { __battleState?: { gPartnerTrainerId?: number } }).__battleState;
  const partnerTrainerId = stateMod?.gPartnerTrainerId ?? 0;

  if ((gBattleTypeFlags & BATTLE_TYPE_INGAME_PARTNER) && partnerTrainerId !== TRAINER_STEVEN_PARTNER) {
    // 1:1 decomp lines 638-641: ingame partner non-Steven WIN setup.
    battleVBlankState.win0v = DISPLAY_HEIGHT - 1;
    battleVBlankState.win1h = DISPLAY_WIDTH;
    battleVBlankState.win1v = 32;
  } else {
    // 1:1 decomp lines 644-660: standard battle WIN0V central split + scanline.
    battleVBlankState.win0v = WIN_RANGE(DISPLAY_HEIGHT / 2, DISPLAY_HEIGHT / 2 + 1);
    ScanlineEffect_Clear();

    // 1:1 decomp lines 647-657: scanline buffer fill (top half 0xF0, bottom 0xFF10).
    let i = 0;
    for (; i < DISPLAY_HEIGHT / 2; i++) {
      gScanlineEffectRegBuffers[0][i] = 0xF0;
      gScanlineEffectRegBuffers[1][i] = 0xF0;
    }
    for (; i < DISPLAY_HEIGHT; i++) {
      gScanlineEffectRegBuffers[0][i] = 0xFF10;
      gScanlineEffectRegBuffers[1][i] = 0xFF10;
    }

    // 1:1 decomp `ScanlineEffect_SetParams(sIntroScanlineParams16Bit)` (battle_main.c:659).
    ScanlineEffect_SetParams({ dmaDest: REG_OFFSET_BG3HOFS, dmaControl: SCANLINE_EFFECT_DMACNT_16BIT, initState: 1 });
  }

  _ResetPaletteFade();

  // 1:1 decomp lines 663-670: reset 8 BG scroll vars.
  battleVBlankState.bg0_x = 0; battleVBlankState.bg0_y = 0;
  battleVBlankState.bg1_x = 0; battleVBlankState.bg1_y = 0;
  battleVBlankState.bg2_x = 0; battleVBlankState.bg2_y = 0;
  battleVBlankState.bg3_x = 0; battleVBlankState.bg3_y = 0;

  // 1:1 decomp lines 672-674: gBattleEnvironment from BattleSetup_GetEnvironmentId.
  let environment = _BattleSetup_GetEnvironmentId();
  if (gBattleTypeFlags & BATTLE_TYPE_RECORDED) {
    environment = BATTLE_ENVIRONMENT_BUILDING;
  }
  // DEVTOOL harness (intro-terrains workstream 2026-06-11): force the environment
  // for A/B-testing the 10 intros without moving on the map. null/undefined = real.
  {
    const forced = (globalThis as Record<string, unknown>).__forceBattleEnvironment;
    if (typeof forced === 'number' && forced >= 0 && forced <= 9) environment = forced;
  }
  setBattleEnvironment(environment);

  _InitBattleBgsVideo();
  _LoadBattleTextboxAndBackground(environment);
  _ResetSpriteData();
  _ResetTasks();
  // 1:1 decomp `DrawBattleEntryBackground()` (battle_main.c:680) with the RECALCULATED env
  // (fixes "sand on rematch"). Async (terrain assets), hidden by WIN0 until it opens.
  void drawBattleEntryBackground(environment);
  // 1:1 ROM (C0 root, 2026-06-12): NO tile reservation in battle —
  // ResetSpriteData (sprite.c:302) resets gReservedSpriteTileCount=0 and the ROM
  // does NOT touch it (only pokemon_storage_system sets 0x280). Everything is
  // first-fit from 0: mons (image sprites), healthboxes (ranges by
  // tag in the bitmap), ball, anim sheets. The former 0x140 reservation (stopgap
  // scratch@0 from before the range marking) WASTED 320 tiles: the zone
  // anim fell to ~107 tiles → ANIM_TAG_ROCKS (96) / HealBell (BELL+
  // NOTES_2+THIN_RING) no longer fit (sheet:10058/10206/10203/10049,
  // measured 2026-06-12). The real occupants are ALL in the bitmap
  // (AllocSpriteTileRange + _markLiveSpriteTiles).
  (globalThis as Record<string, unknown>).gReservedSpriteTileCount = 0;
  _FreeAllSpritePalettes();
  // 1:1 decomp line 682: gReservedSpritePaletteCount = MAX_BATTLERS_COUNT (OBJ reservation 0..3).
  setReservedSpritePaletteCount(MAX_BATTLERS_COUNT);
  _SetVBlankCallback(VBlankCB_Battle);
  _SetUpBattleVarsAndBirchZigzagoon();

  // 1:1 decomp lines 686-693: CB2 dispatch by BATTLE_TYPE.
  if (gBattleTypeFlags & BATTLE_TYPE_MULTI && gBattleTypeFlags & BATTLE_TYPE_BATTLE_TOWER) {
    _SetMainCallback2(_CB2_HandleStartMultiPartnerBattle);
  } else if (gBattleTypeFlags & BATTLE_TYPE_MULTI && gBattleTypeFlags & BATTLE_TYPE_INGAME_PARTNER) {
    _SetMainCallback2(_CB2_HandleStartMultiPartnerBattle);
  } else if (gBattleTypeFlags & BATTLE_TYPE_MULTI) {
    _SetMainCallback2(_CB2_HandleStartMultiBattle);
  } else {
    _SetMainCallback2(_getCB2_HandleStartBattle());
  }

  // 1:1 decomp lines 695-701: trainer party load + wild held item.
  if (!(gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED))) {
    CreateNPCTrainerParty(null /* gEnemyParty[0] */, gTrainerBattleOpponent_A, true);
    if (gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS) {
      CreateNPCTrainerParty(null /* gEnemyParty[PARTY_SIZE/2] */, gTrainerBattleOpponent_B, false);
    }
    SetWildMonHeldItem();
  }

  // 1:1 decomp lines 703-704: gMain.inBattle = TRUE + frontier disableRecordBattle.
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    setMainInBattle?: (v: boolean) => void;
  } | undefined;
  m?.setMainInBattle?.(true);
  // 1:1 battle_main.c:703 `gMain.inBattle = TRUE`. ⚠️ DOUBLE-FLAG: setMainInBattle writes the
  // module-local _gMain_inBattle; the runtime field rt.gMain.inBattle (read by pokeball.ts
  // SpriteCB_ReleaseMonFromBall for the cry/waitForCry block) is DISTINCT → set it too,
  // otherwise the send-out chain skips the cry and waitForCry is never cleared.
  getRuntime().gMain.inBattle = true;

  const sb2 = (globalThis as { gSaveBlock2Ptr?: { frontier?: { disableRecordBattle?: boolean } } }).gSaveBlock2Ptr;
  if (sb2?.frontier) sb2.frontier.disableRecordBattle = false;

  // 1:1 decomp lines 706-707: AdjustFriendship(&gPlayerParty[i], FRIENDSHIP_EVENT_LEAGUE_BATTLE)
  // per player mon. Routes to the canonical AdjustFriendship (party-storage) on the STRUCT
  // gPlayerParty (not the saveblock view); the internal gate applies the gain only in battle
  // Gym Leader / Elite Four / Champion. (Former no-op stub _AdjustFriendship = debt cleared.)
  for (let i = 0; i < PARTY_SIZE; i++) {
    AdjustFriendship(_gPlayerParty[i], FRIENDSHIP_EVENT_LEAGUE_BATTLE);
  }

  gBattleCommunication[MULTIUSE_STATE] = 0;
}

// ─── Devtools expose ───────────────────────────────────────────────────────

void BlendPalettes;

(globalThis as Record<string, unknown>).__battleVBlankHelpers = {
  VBlankCB_Battle, HBlankCB_Battle, GetBattleBgTemplateData,
  SpriteCB_VsLetterDummy, SpriteCB_VsLetter, SpriteCB_VsLetterInit,
  BufferPartyVsScreenHealth_AtStart, BufferPartyVsScreenHealth_AtEnd,
  battleVBlankState,
};

(globalThis as Record<string, unknown>).__battleCB2 = {
  BattleMainCB1, BattleMainCB2,
  FreeRestoreBattleData, CB2_QuitRecordedBattle,
  SpriteCB_UnusedBattleInit, SpriteCB_UnusedBattleInit_Main,
};

(globalThis as Record<string, unknown>).__battleInit = {
  CB2_InitBattle, CB2_InitBattleInternal,
  gScanlineEffectRegBuffers,
};

/** Physical swap of 2 gPlayerParty slots (1:1 SwapPartyPokemon, party_menu.c:5856). */
function _SwapPartyPokemonBySlots(a: number, b: number): void {
  if (!_gPlayerParty[a] || !_gPlayerParty[b]) return;
  const t = Object.assign({}, _gPlayerParty[a]);
  Object.assign(_gPlayerParty[a], _gPlayerParty[b]);
  Object.assign(_gPlayerParty[b], t);
}

// ─── Party-order surface (read by party-screen + InitBattleControllers, lazy) ──
// 1:1 party_menu.c: the battle party menu lives in BATTLE order (active slot 0);
// the order is persistent (battlerPartyOrders) and restored on close.
(globalThis as Record<string, unknown>).__battlePartyOrder = {
  /** Opening the battle party menu: loads the persistent order of the player battler +
   *  physically reorders gPlayerParty. Returns the DISPLAYED slot of the active mon. */
  openBattleOrder(activePartyId: number): number {
    for (let i = 0; i < 3; i++) gBattlePartyCurrentOrder[i] = gBattleStruct.battlerPartyOrders[0][i] ?? 0;
    // GUARD against degeneration: all-zero nibbles (= battlerPartyOrders
    // never initialised) would make ALL slots point at party[0] →
    // UpdatePartyToBattleOrder would DUPLICATE mon 0 across the whole party (bug
    // "2 TREECKO" A/B 2026-06-10). A legitimate order always has byte0 != 0
    // (slot1 != party0 once the order is built) → rebuild 1:1.
    if ((gBattlePartyCurrentOrder[0] ?? 0) === 0 && (gBattlePartyCurrentOrder[1] ?? 0) === 0) {
      BufferBattlePartyOrder(gBattlePartyCurrentOrder);
    }
    UpdatePartyToBattleOrder();
    return _GetPartyIdFromBattlePartyId(activePartyId);
  },
  // (BATCH 7: chooseSwitchSlot REMOVED — the swap lives in TrySwitchInPokemon 1:1
  // on the party_menu side, which calls the bricks exposed below.)
  /** Closing (all exits: choice OR B cancel): restores the FIELD order +
   *  persists the nibbles into battlerPartyOrders[player]. */
  closeBattleOrder(): void {
    UpdatePartyToFieldOrder();
    for (let i = 0; i < 3; i++) gBattleStruct.battlerPartyOrders[0][i] = gBattlePartyCurrentOrder[i] ?? 0;
  },
  BufferBattlePartyCurrentOrderBySide,
  // ── batch 7 party_menu: 1:1 bricks read by TrySwitchInPokemon (party_menu.c:5800)
  // via this bridge (= the .c's `extern`s; a static import party_menu→battle_main
  // would be a new TDZ edge in the boot graph — validated bridge pattern).
  GetPartyIdFromBattleSlot,
  GetPartyIdFromBattlePartyId: _GetPartyIdFromBattlePartyId,
  SwitchPartyMonSlots: _SwitchPartyMonSlots,
  SwapPartyPokemon: _SwapPartyPokemonBySlots,
  /** Battle deps of TrySwitchInPokemon: gBattlersCount, gBattlerPartyIndexes[i],
   *  GetBattlerSide(i) (= GetBattlerPosition & BIT_SIDE), gBattlerInMenuId (state),
   *  gBattleStruct.prevSelectedPartySlot. Snapshot at call time (no live refs). */
  switchInDeps(): {
    battlersCount: number; partyIndexes: number[]; sides: number[];
    battlerInMenuId: number; prevSelectedPartySlot: number;
  } {
    const partyIndexes: number[] = [];
    const sides: number[] = [];
    for (let i = 0; i < gBattlersCount; i++) {
      partyIndexes.push(gBattlerPartyIndexes[i] ?? 0);
      sides.push(GetBattlerPosition(i) & 1);   // 1:1 GetBattlerSide = position & BIT_SIDE
    }
    return {
      battlersCount: gBattlersCount, partyIndexes, sides,
      battlerInMenuId: _stateNs.gBattlerInMenuId ?? 0,
      prevSelectedPartySlot: gBattleStruct.prevSelectedPartySlot ?? 0,
    };
  },
};

// ─── 1:1 nominal RE-EXPORTS (mirror-index — see the COVERAGE header) ─────────
// Every function of battle_main.c living in an engine subsystem is
// reachable from THIS mirror under its exact decomp name (= include battle_main.h).
// PHYSICAL consolidation (concatenating the bodies here) will follow the
// battle_interface C1-C4 pattern, file by file, with A/B per phase.

// gBattleMainFunc state machine + intro + battle endings (battle-main-functions).
// (gBattleMainFunc state machine + intro + HandleEndTurn: CONSOLIDATED below, section C7.)

// Action selection + turn order/dispatch.
// (action-selection: CONSOLIDATED below, section C5.)
// (turn-helpers: CONSOLIDATED below, section C3.)
// (turn-dispatch: CONSOLIDATED below, section C4.)

// SpriteCB_* of the battle (battle-sprite-callbacks + battle-faint-anim).
// (sprite-callbacks: CONSOLIDATED below, section C6.)
// (SpriteCB_Faint*: PHYSICALLY CONSOLIDATED below — battle-faint-anim section,
//  1:1 battle_main.c:2744-2891. The old module = re-export shim.)

// Link-start boot + battle data (cleanup) + trainer party.
// (CB2_HandleStartBattle + FindLinkBattleMaster: CONSOLIDATED below, section C8.)
// SwitchInClearSetData (battle_main.c:3152): the LIVE port = _switchInClearSetData
// PRIVATE to battle_script_commands.ts:~8838 (real battle path) — the former re-export of the
// dead file engine/battle/battle-switch.ts is removed (batch 21). DEBT: re-host
// here (the .c home) in the battle-core workstream; old version: git show <batch21>^:src/engine/battle/battle-switch.ts
// (FaintClearSetData + TurnValuesCleanUp: CONSOLIDATED below, section C2.)
// (CreateNPCTrainerParty: LOCAL since batch 22 — static in bm.c, no more re-export.)
// ═══ SECTION battle-faint-anim — PHYSICALLY CONSOLIDATED (C1, 2026-06-10) ════
// Strict 1:1 port of the sprite faint callbacks (battle_main.c:2744-2891):
//   - SpriteCB_FaintOpponentMon (2744-2786) — faint entry for an opponent mon
//   - SpriteCB_AnimFaintOpponent (2788-2811) — tick fall animation (8 frames)
//   - SpriteCB_FaintSlideAnim (2881-2891) — post-faint slide (player side)
// Mechanics: drop 8 px/step; each step erases 256 bytes (1 row of tiles) of the
// gfx → the "falling" effect; data[3] = steps remaining; data[4] = countdown.
// The old module engine/battle/battle-faint-anim.ts = re-export shim.
// (getRuntime: already imported at the top of the file.)

import { GetBattlerPosition } from './engine/battle/util';

/** 1:1 decomp `sBattler` data field (= sprite->data[5] in decomp). */
const SPRITE_DATA_BATTLER = 5;
/** 1:1 decomp `sSpeciesId` data field (= sprite->data[7] in decomp). */
const SPRITE_DATA_SPECIES = 7;
/** 1:1 decomp `sSpeedX` data field (= sprite->data[1]). */
const SPRITE_DATA_SPEED_X = 1;
/** 1:1 decomp `sSpeedY` data field (= sprite->data[2]). */
const SPRITE_DATA_SPEED_Y = 2;

/** Minimal sprite type (= compatible with the runtime's DecompSprite). */
interface FaintSprite {
  data: number[];
  y2: number;
  x2: number;
  invisible?: boolean;
  inUse?: boolean;
  callback?: ((sprite: FaintSprite) => void) | null;
}

// ─── Hardware/data helpers (= R3 debt documented) ────────────────────────

/** 1:1 decomp `gMonFrontPicCoords[species].y_offset`. Default = 0 if species
 *  data missing. Cascade: pokemon_front_pic_coords data in
 *  decomp-data/auto-data/. */
function _getMonFrontPicYOffset(species: number): number {
  // Wired to data/pokemon/mon_pic_coords if available (= getMonFrontPicCoords data).
  // For now: default 8 (= middle of the 8 steps).
  void species;
  return 8;
}

/** 1:1 decomp `FreeSpriteOamMatrix(sprite)`. Frees the affine matrix slot. */
function FreeSpriteOamMatrix(_sprite: FaintSprite): void {
  // R3 debt: full OAM matrix dealloc via runtime FreeOamMatrix. For now:
  // our runtime handles it via the tag-based system; the matrix is freed at DestroySprite.
}

/** 1:1 decomp `DestroySprite(sprite)`. */
function DestroySprite(sprite: FaintSprite): void {
  // Wired to the runtime: finds the sprite's id and destroys it PROPERLY.
  const r = getRuntime();
  if (!r || !r.gSprites) return;
  for (let id = 0; id < MAX_SPRITES; id++) {
    const s = r.gSprites[id];
    if (s === undefined) continue;
    if (s === sprite) {
      // ⚠️ GHOST BUG (user 2026-06-10, "the KO'd mon stays behind the HP box"):
      // the old version set gSprites[] = undefined WITHOUT hiding the OAM → the sprite
      // left the Map (no more oam.visible sync) and the IMAGE stayed displayed
      // FOREVER. 1:1 DestroySpriteAndFreeResources: the runtime hides the OAM
      // (oam.visible=false + invisible + inUse=false + callback=null), THEN we
      // remove the slot from the Map (the fainted mon has no child data).
      _DestroySpriteImpl(id);
      r.gSprites[id] = undefined;
      return;
    }
  }
}

/** 1:1 decomp `gMonSpritesGfxPtr->sprites.byte[position]`. Pointer to
 *  the GFX buffer of the battler mon sprite. Cascade: 4 buffers per side. */
function _getMonSpriteGfxByteBuffer(_position: number): Uint8Array | null {
  // R3 debt: gMonSpritesGfxPtr access via decomp-bridge. For now: no
  // direct buffer manipulation — the runtime handles it via tile data.
  return null;
}

/** 1:1 decomp `gBattleMonForms[battler]`. Form index for multi-form species
 *  (= Castform/Unown). */
function _getBattleMonForm(_battler: number): number {
  // R3 debt: track per-battler form change (= Castform weather, Unown letter).
  return 0;
}

/** 1:1 decomp `StartSpriteAnim(sprite, animNum)`. Starts an animation
 *  sprite by index. */
function StartSpriteAnim(_sprite: FaintSprite, _animNum: number): void {
  // R3 debt: sprite anim restart (= sprite.animNum = animNum, reset anim
  // state machine). Wired to sprite-animation.ts if available.
}

/** 1:1 decomp `gIntroSlideFlags`. If bit 0 is set, slide animations are paused. */
let _gIntroSlideFlags = 0;
export function setFaintSlideFlags(v: number): void { _gIntroSlideFlags = v; }
export function getFaintSlideFlags(): number { return _gIntroSlideFlags; }

// ─── SpriteCB_FaintOpponentMon (battle_main.c:2744) — 1:1 decomp ───────────

/** 1:1 decomp `SpriteCB_FaintOpponentMon(sprite)` (battle_main.c:2744-2786).
 *  Entry callback for the faint of an opponent mon. Computes the number of
 *  steps from the y_offset of the species image, then switches to
 *  SpriteCB_AnimFaintOpponent for the tick-by-tick.
 *
 *  Note: decomp uses GetMonData(MON_DATA_PERSONALITY) once (return
 *  value unused), then checks species == SPECIES_UNOWN. Our port simplifies
 *  since the SPECIES_UNOWN/CASTFORM handling is for rare cases. */
export function SpriteCB_FaintOpponentMon(sprite: FaintSprite): void {
  const battler = sprite.data[SPRITE_DATA_BATTLER] ?? 0;
  // R3 debt: transformSpecies tracker in gBattleSpritesDataPtr->battlerData.
  // For now: use sprite's stored species directly.
  const species = sprite.data[SPRITE_DATA_SPECIES] ?? 0;

  // 1:1 decomp line 2755: unused GetMonData(MON_DATA_PERSONALITY) call.
  // Our port skips it because the return value is unused.
  void species;
  void battler;

  // Y offset per species; SPECIES_UNOWN, SPECIES_CASTFORM = special cases.
  // R3 debt: full case match. For now: default offset 8.
  const yOffset = _getMonFrontPicYOffset(species);

  sprite.data[3] = 8 - Math.floor(yOffset / 8);
  sprite.data[4] = 1;
  sprite.callback = SpriteCB_AnimFaintOpponent;
}

// ─── SpriteCB_AnimFaintOpponent (battle_main.c:2788) — 1:1 decomp ──────────

/** 1:1 decomp `SpriteCB_AnimFaintOpponent(sprite)` (battle_main.c:2788-2811).
 *  Tick by tick the sprite drops: data[4] countdown → 0 = step. Each step:
 *  - y2 += 8 (sprite drops 8 pixels)
 *  - data[3] decrements (= number of steps remaining)
 *  - erase 256 bytes of the gfx buffer (= 1 row of tile data) for a smooth illusion
 *  - StartSpriteAnim with the current form (= reload graphics with partial erase)
 *  - When data[3] < 0: FreeOamMatrix + DestroySprite (= sprite gone). */
export function SpriteCB_AnimFaintOpponent(sprite: FaintSprite): void {
  sprite.data[4]--;
  if (sprite.data[4] === 0) {
    sprite.data[4] = 2;
    sprite.y2 += 8;
    sprite.data[3]--;
    if (sprite.data[3] < 0) {
      FreeSpriteOamMatrix(sprite);
      DestroySprite(sprite);
    } else {
      // Erase bottom part of the sprite to create a smooth illusion of mon falling.
      const battler = sprite.data[SPRITE_DATA_BATTLER] ?? 0;
      const position = GetBattlerPosition(battler);
      const monForm = _getBattleMonForm(battler);
      const dst = _getMonSpriteGfxByteBuffer(position);
      if (dst) {
        // 1:1 decomp: (monForm << 11) + (data[3] << 8) offset, write 0x100 zeros.
        const offset = (monForm << 11) + (sprite.data[3] << 8);
        for (let i = 0; i < 0x100; i++) {
          if (offset + i < dst.length) dst[offset + i] = 0;
        }
      }

      StartSpriteAnim(sprite, monForm);
    }
  }
}

// ─── SpriteCB_FaintSlideAnim (battle_main.c:2881) — 1:1 decomp ─────────────

/** 1:1 decomp `SpriteCB_FaintSlideAnim(sprite)` (battle_main.c:2881-2888).
 *  Simple post-faint slide (= player side often does an offset slide).
 *  data[1]=speedX, data[2]=speedY. */
export function SpriteCB_FaintSlideAnim(sprite: FaintSprite): void {
  if (!(_gIntroSlideFlags & 1)) {
    sprite.x2 += sprite.data[SPRITE_DATA_SPEED_X] ?? 0;
    sprite.y2 += sprite.data[SPRITE_DATA_SPEED_Y] ?? 0;
  }
}

// ─── SpriteCB_FaintPlayerMon helper (= entry for player side) ─────────────

/** Helper: triggers a faint slide for the player side. Decomp uses
 *  SpriteCB_FaintSlideAnim directly, with speeds set by the caller. */
export function TriggerFaintSlide(sprite: FaintSprite, speedX: number, speedY: number): void {
  sprite.data[SPRITE_DATA_SPEED_X] = speedX;
  sprite.data[SPRITE_DATA_SPEED_Y] = speedY;
  sprite.callback = SpriteCB_FaintSlideAnim;
}

/** Helper: triggers a faint for the opponent (= drop animation). Sets data[5] = battler
 *  and data[7] = species, then activates SpriteCB_FaintOpponentMon. */
export function TriggerFaintOpponent(sprite: FaintSprite, battler: number, species: number): void {
  sprite.data[SPRITE_DATA_BATTLER] = battler;
  sprite.data[SPRITE_DATA_SPECIES] = species;
  sprite.callback = SpriteCB_FaintOpponentMon;
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleFaintAnim = {
  SpriteCB_FaintOpponentMon, SpriteCB_AnimFaintOpponent, SpriteCB_FaintSlideAnim,
  TriggerFaintSlide, TriggerFaintOpponent,
  setFaintSlideFlags, getFaintSlideFlags,
};

// ═══ SECTION FaintClearSetData + TurnValuesCleanUp — CONSOLIDATED (C2, 2026-06-10) ═
// 1:1 battle_main.c:3270-3355 (FaintClearSetData) + :4857-4892 (TurnValuesCleanUp).
// Bodies moved VERBATIM from engine/battle/util.ts (now a re-export,
// GetScaledHPFraction/battle_interface pattern — benign util-mirror cycle verified).

import {
  gBattleMons, gStatuses3, gDisableStructs, gProtectStructs, gBattleStruct,
  gActionSelectionCursor, gMoveSelectionCursor,
  gLastMoves, gLastLandedMoves, gLastHitByType, gLastResultingMoves,
  gLastPrintedMoves, gLastHitBy, gBattleResourcesFlags, gCurrentMove,
} from './engine/battle/state';
import {
  NUM_BATTLE_STATS, DEFAULT_STAT_STAGE, MOVE_NONE,
  STATUS2_ESCAPE_PREVENTION, STATUS2_WRAPPED, STATUS2_INFATUATION,
  GET_BATTLER_SIDE,
} from './engine/battle/constants';
import { ClearBattlerMoveHistory, ClearBattlerAbilityHistory } from './battle_ai_script_commands';
import { CancelMultiTurnMoves, AreAllMovesUnusable, GetImprisonedMovesCount } from './battle_util';
import { getSpeciesTypes } from './data/pokemon/species_info';
// ── 1:1 imports for TrySetCantSelectMoveBattleScript (battle_util.c:963) ──
import { getBattleMove } from './data/battle_moves';
import { GetItemHoldEffect } from './item';
import { setCurrentMove, setPotentialItemEffectBattler } from './engine/battle/state';
import { HOLD_EFFECT_CHOICE_BAND, STATUS2_TORMENT, MOVE_STRUGGLE, MOVE_UNAVAILABLE } from './engine/battle/constants';

/** 1:1 decomp `void FaintClearSetData(void)` (battle_main.c:3270-3355): reset
 *  of the active battler on KO — stat stages, status2/3, cross effects
 *  (escape/infatuation/wrap), UI cursors, DisableStruct, ProtectStruct,
 *  move histories, types from species (revert Conversion). */
export function FaintClearSetData(): void {
  for (let i = 0; i < NUM_BATTLE_STATS; i++) {
    gBattleMons[gActiveBattler].statStages[i] = DEFAULT_STAT_STAGE;
  }
  gBattleMons[gActiveBattler].status2 = 0;
  gStatuses3[gActiveBattler] = 0;

  // 1:1 decomp lines 3275-3283: clear cross-battler effects that depend on
  // gActiveBattler (= escape prevention, infatuation, wrap).
  for (let i = 0; i < gBattlersCount; i++) {
    if ((gBattleMons[i].status2 & STATUS2_ESCAPE_PREVENTION)
        && gDisableStructs[i].battlerPreventingEscape === gActiveBattler) {
      gBattleMons[i].status2 &= ~STATUS2_ESCAPE_PREVENTION;
    }
    // STATUS2_INFATUATED_WITH(active) = 0x1<<16 << active (= 4 bits at 16-19).
    const infatuatedWithActive = STATUS2_INFATUATION & (0x10000 << gActiveBattler);
    if (gBattleMons[i].status2 & infatuatedWithActive) {
      gBattleMons[i].status2 &= ~infatuatedWithActive;
    }
    if ((gBattleMons[i].status2 & STATUS2_WRAPPED)
        && gBattleStruct.wrappedBy[i] === gActiveBattler) {
      gBattleMons[i].status2 &= ~STATUS2_WRAPPED;
    }
  }

  // 1:1 decomp lines 3285-3286: reset UI cursors for this battler.
  gActionSelectionCursor[gActiveBattler] = 0;
  gMoveSelectionCursor[gActiveBattler] = 0;

  // 1:1 decomp lines 3288-3290: clear gDisableStructs entirely.
  const ds = gDisableStructs[gActiveBattler];
  for (const k of Object.keys(ds) as Array<keyof typeof ds>) {
    (ds as unknown as Record<string, number>)[k] = 0;
  }

  // 1:1 decomp lines 3292-3310: clear gProtectStructs bit fields.
  const ps = gProtectStructs[gActiveBattler];
  ps.protected = 0;
  ps.endured = 0;
  ps.noValidMoves = 0;
  ps.helpingHand = 0;
  ps.bounceMove = 0;
  ps.stealMove = 0;
  ps.flag0Unknown = 0;
  ps.prlzImmobility = 0;
  ps.confusionSelfDmg = 0;
  ps.targetNotAffected = 0;
  ps.chargingTurn = 0;
  ps.fleeType = 0;
  ps.usedImprisonedMove = 0;
  ps.loveImmobility = 0;
  ps.usedDisabledMove = 0;
  ps.usedTauntedMove = 0;
  ps.flag2Unknown = 0;
  ps.flinchImmobility = 0;
  ps.notFirstStrike = 0;

  ds.isFirstTurn = 2; // 1:1 decomp: reset to 2 (= post-faint freshness).

  gLastMoves[gActiveBattler] = MOVE_NONE;
  gLastLandedMoves[gActiveBattler] = MOVE_NONE;
  gLastHitByType[gActiveBattler] = 0;
  gLastResultingMoves[gActiveBattler] = MOVE_NONE;
  gLastPrintedMoves[gActiveBattler] = MOVE_NONE;
  gLastHitBy[gActiveBattler] = 0xFF;

  // 1:1 decomp lines 3321-3322: clear gBattleStruct->choicedMove (= u16 low/high).
  gBattleStruct.choicedMove[gActiveBattler] = MOVE_NONE;

  // 1:1 decomp lines 3324-3325: clear gBattleStruct->lastTakenMove[active*2..+1].
  gBattleStruct.lastTakenMove[gActiveBattler * 2 + 0] = MOVE_NONE;
  gBattleStruct.lastTakenMove[gActiveBattler * 2 + 1] = MOVE_NONE;

  // 1:1 decomp lines 3326-3333: clear gBattleStruct->lastTakenMoveFrom[active][0..3].
  for (let i = 0; i < 4; i++) {
    gBattleStruct.lastTakenMoveFrom[gActiveBattler * 8 + i * 2 + 0] = 0;
    gBattleStruct.lastTakenMoveFrom[gActiveBattler * 8 + i * 2 + 1] = 0;
  }

  // 1:1 decomp line 3335: clear palace flag for active battler.
  gBattleStruct.palaceFlags &= ~(1 << gActiveBattler);

  // 1:1 decomp lines 3337-3346: clear cross-battler tracking from active.
  for (let i = 0; i < gBattlersCount; i++) {
    if (i !== gActiveBattler && GET_BATTLER_SIDE(i) !== GET_BATTLER_SIDE(gActiveBattler)) {
      // Clear lastTakenMove for the opponents (= no longer hit by us).
      gBattleStruct.lastTakenMove[i * 2 + 0] = MOVE_NONE;
      gBattleStruct.lastTakenMove[i * 2 + 1] = MOVE_NONE;
    }
    // Clear lastTakenMoveFrom[i][active] (= no longer hit by active).
    gBattleStruct.lastTakenMoveFrom[i * 8 + gActiveBattler * 2 + 0] = 0;
    gBattleStruct.lastTakenMoveFrom[i * 8 + gActiveBattler * 2 + 1] = 0;
  }

  // 1:1 decomp line 3348: gBattleResources->flags->flags[active] = 0.
  gBattleResourcesFlags[gActiveBattler] = 0;

  // 1:1 decomp lines 3350-3351: reset types from species data (= revert
  // Conversion / Soak / etc.).
  const [t1, t2] = getSpeciesTypes(gBattleMons[gActiveBattler].species);
  gBattleMons[gActiveBattler].type1 = t1;
  gBattleMons[gActiveBattler].type2 = t2;

  // 1:1 decomp lines 3353-3354: ClearBattlerMoveHistory + ClearBattlerAbilityHistory.
  ClearBattlerMoveHistory(gActiveBattler);
  ClearBattlerAbilityHistory(gActiveBattler);

  // Reference lines 3324-3325: gCurrentMove not touched here (= different scope).
  void gCurrentMove;
}

/** 1:1 decomp `void TurnValuesCleanUp(bool8 var0)` (battle_main.c:4857-4892):
 *  TRUE = fast post-move cleanup (protect/endure); FALSE = new turn
 *  (full ProtectStruct + isFirstTurn-- + rechargeTimer + substitute check)
 *  + reset followmeTimer of both sides. */
export function TurnValuesCleanUp(var0: boolean): void {
  // Inline STATUS2_* constants (= avoid a circular import).
  const STATUS2_RECHARGE_LOCAL  = 1 << 22;
  const STATUS2_SUBSTITUTE_LOCAL = 1 << 24;
  for (let active = 0; active < gBattlersCount; active++) {
    if (var0) {
      // 1:1 decomp lines 4866-4867: post-move cleanup.
      gProtectStructs[active].protected = 0;
      gProtectStructs[active].endured = 0;
    } else {
      // 1:1 decomp lines 4871-4883: fresh turn = full clear ProtectStruct.
      const ps = gProtectStructs[active];
      ps.protected = 0; ps.endured = 0;
      ps.noValidMoves = 0; ps.helpingHand = 0;
      ps.bounceMove = 0; ps.stealMove = 0;
      ps.flag0Unknown = 0; ps.prlzImmobility = 0;
      ps.confusionSelfDmg = 0; ps.targetNotAffected = 0;
      ps.chargingTurn = 0; ps.fleeType = 0;
      ps.usedImprisonedMove = 0; ps.loveImmobility = 0;
      ps.usedDisabledMove = 0; ps.usedTauntedMove = 0;
      ps.flag2Unknown = 0; ps.flinchImmobility = 0;
      ps.notFirstStrike = 0;
      // 1:1 decomp lines 4875-4876: decrement isFirstTurn if > 0.
      if (gDisableStructs[active].isFirstTurn) {
        gDisableStructs[active].isFirstTurn--;
      }
      // 1:1 decomp lines 4878-4883: rechargeTimer countdown + STATUS2_RECHARGE clear.
      if (gDisableStructs[active].rechargeTimer) {
        gDisableStructs[active].rechargeTimer--;
        if (gDisableStructs[active].rechargeTimer === 0) {
          gBattleMons[active].status2 &= ~STATUS2_RECHARGE_LOCAL;
        }
      }
    }
    // 1:1 decomp lines 4886-4887: substituteHP 0 → clear STATUS2_SUBSTITUTE.
    if (gDisableStructs[active].substituteHP === 0) {
      gBattleMons[active].status2 &= ~STATUS2_SUBSTITUTE_LOCAL;
    }
  }
  // 1:1 decomp lines 4890-4891: reset followmeTimer for both sides.
  // Lazy via state singleton (= avoid importing gSideTimers here).
  const sideTimersGlobal = (globalThis as { __battleState?: { gSideTimers?: Array<{ followmeTimer: number }> } }).__battleState?.gSideTimers;
  if (sideTimersGlobal) {
    if (sideTimersGlobal[0]) sideTimersGlobal[0].followmeTimer = 0;
    if (sideTimersGlobal[1]) sideTimersGlobal[1].followmeTimer = 0;
  }
}
// ═══ SECTION battle-turn-helpers — PHYSICALLY CONSOLIDATED (C3, 2026-06-10) ══
// 1:1 battle_main.c:4086-4855: SwitchPartyOrder (4086) · AllAtActionConfirmed
// (4554) · UpdateBattlerPartyOrdersOnSwitch (4570) · SwapTurnOrder (4587) ·
// SetActionsAndBattlersTurnOrder (4756, RUN > ITEM/SWITCH > MOVE by speed).
// The old module engine/battle/battle-turn-helpers.ts = re-export shim.
// (gActiveBattler/gBattleTypeFlags/gBattlersCount/gBattleCommunication/
// setActiveBattler: top of file; gBattleStruct: section C2;
//  BATTLE_TYPE_LINK/MULTI: top of file.)

import {
  gActionsByTurnOrder, gBattlerByTurnOrder, gChosenActionByBattler,
  gBattlerPartyIndexes,
} from './engine/battle/state';
import {
  BATTLE_TYPE_SAFARI, BATTLE_TYPE_DOUBLE,
  B_ACTION_USE_ITEM, B_ACTION_SWITCH, B_ACTION_RUN,
  BATTLE_PARTNER,
} from './engine/battle/constants';
// (GetWhoStrikesFirst: LOCAL function in section C7 — battle_main.c:4595, its original file.)

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `STATE_WAIT_ACTION_CONFIRMED` (battle_main.c:4123). */
// (STATE_WAIT_ACTION_CONFIRMED: const export from section C5, same value 5.)

/** Wired to K21 CheckFocusPunch_ClearVarsBeforeTurnStarts + K8 setBattleMainFunc. */
function _setBattleMainFunc_CheckFocusPunch(): void {
  const td = (globalThis as Record<string, unknown>).__battleTurnDispatch as {
    CheckFocusPunch_ClearVarsBeforeTurnStarts?: () => void;
  } | undefined;
  const bm = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    setBattleMainFunc?: (fn: () => void) => void;
  } | undefined;
  if (td?.CheckFocusPunch_ClearVarsBeforeTurnStarts && bm?.setBattleMainFunc) {
    bm.setBattleMainFunc(td.CheckFocusPunch_ClearVarsBeforeTurnStarts);
  }
}

/** 1:1 decomp `gBattlePartyCurrentOrder[3]` — temp buffer for party switch. */
const gBattlePartyCurrentOrder: number[] = [0, 0, 0];

// ─── AllAtActionConfirmed (battle_main.c:4554) — 1:1 decomp ────────────────

/** 1:1 decomp `AllAtActionConfirmed()` (battle_main.c:4554-4568).
 *  Checks whether all battlers (except 1 = the one in progress) have confirmed their action. */
export function AllAtActionConfirmed(): boolean {
  let count = 0;
  for (let i = 0; i < gBattlersCount; i++) {
    if (gBattleCommunication[i] === STATE_WAIT_ACTION_CONFIRMED) {
      count++;
    }
  }
  return count + 1 === gBattlersCount;
}

// ─── UpdateBattlerPartyOrdersOnSwitch (4570) — 1:1 decomp ──────────────────

/** 1:1 decomp `UpdateBattlerPartyOrdersOnSwitch()` (battle_main.c:4570-4585).
 *  Records the switch action in the buffer + party orders for multi link battle. */
export function UpdateBattlerPartyOrdersOnSwitch(): void {
  // 1:1 decomp line 4572: gBattleStruct->monToSwitchIntoId[active] =
  //                       gBattleBufferB[active][1].
  // R3 debt: gBattleBufferB[active][1..3] tracker on the controller side.
  // For now: read via lazy globalThis if available.
  const stateMod = (globalThis as { __battleState?: { gBattleBufferB?: Uint8Array[] } }).__battleState;
  const buf = stateMod?.gBattleBufferB?.[gActiveBattler];

  if (buf) {
    gBattleStruct.monToSwitchIntoId[gActiveBattler] = buf[1];
    // R3 debt: RecordedBattle_SetBattlerAction not yet ported.

    if (gBattleTypeFlags & BATTLE_TYPE_LINK && gBattleTypeFlags & BATTLE_TYPE_MULTI) {
      // 1:1 decomp lines 4577-4583: battlerPartyOrders update for multi link.
      // 1:1 type decomp: u8[MAX_BATTLERS_COUNT][3] → number[4][3] on the TS side.
      const partyOrders = gBattleStruct.battlerPartyOrders;
      partyOrders[gActiveBattler][0] &= 0xF;
      partyOrders[gActiveBattler][0] |= (buf[2] & 0xF0);
      partyOrders[gActiveBattler][1] = buf[3];

      const partnerIdx = BATTLE_PARTNER(gActiveBattler);
      partyOrders[partnerIdx][0] &= 0xF0;
      partyOrders[partnerIdx][0] |= (buf[2] & 0xF0) >> 4;
      partyOrders[partnerIdx][2] = buf[3];
    }
  }
}

// ─── SwapTurnOrder (4587) — 1:1 decomp ─────────────────────────────────────

/** 1:1 decomp `SwapTurnOrder(id1, id2)` (battle_main.c:4587-4593). */
export function SwapTurnOrder(id1: number, id2: number): void {
  const tmpAction = gActionsByTurnOrder[id1];
  gActionsByTurnOrder[id1] = gActionsByTurnOrder[id2];
  gActionsByTurnOrder[id2] = tmpAction;

  const tmpBattler = gBattlerByTurnOrder[id1];
  gBattlerByTurnOrder[id1] = gBattlerByTurnOrder[id2];
  gBattlerByTurnOrder[id2] = tmpBattler;
}

// ─── SwitchPartyOrder (4086) — 1:1 decomp ──────────────────────────────────

/** Cascade helper: `GetPartyIdFromBattlePartyId(idx)`. */
// ─── Party order nibbles 1:1 (party_menu.c:6035-6065 + UpdatePartyToBattle/FieldOrder) ──
// gBattlePartyCurrentOrder (section C3): 3 bytes, nibble hi/lo = FIELD party-id of the
// DISPLAYED slot (6 slots). During the battle party menu, gPlayerParty is PHYSICALLY
// reordered (UpdatePartyToBattleOrder, the active one in slot 0) and RESTORED on close
// (UpdatePartyToFieldOrder) — fix "the swapped mon is not first" (user 2026-06-10).

/** 1:1 decomp `GetPartyIdFromBattleSlot(u8 slot)` (party_menu.c:6035). */
export function GetPartyIdFromBattleSlot(slot: number): number {
  const b = gBattlePartyCurrentOrder[slot >> 1] ?? 0;
  return (slot & 1) ? (b & 0xF) : (b >> 4);
}

/** 1:1 decomp `SetPartyIdAtBattleSlot(u8 slot, u8 setVal)` (party_menu.c:6041). */
export function SetPartyIdAtBattleSlot(slot: number, setVal: number): void {
  const i = slot >> 1;
  const b = gBattlePartyCurrentOrder[i] ?? 0;
  gBattlePartyCurrentOrder[i] = (slot & 1) ? ((b & 0xF0) | (setVal & 0xF)) : ((b & 0x0F) | ((setVal & 0xF) << 4));
}

/** 1:1 decomp `u8 GetPartyIdFromBattlePartyId(u8 battlePartyId)` (party_menu.c:6055) :
 *  scans the nibbles → returns the DISPLAYED slot of the given party-id. */
function _GetPartyIdFromBattlePartyId(battlePartyId: number): number {
  for (let j = 0, i = 0; i < 3; j++, i++) {
    if ((gBattlePartyCurrentOrder[i] >> 4) !== battlePartyId) {
      j++;
      if ((gBattlePartyCurrentOrder[i] & 0xF) === battlePartyId) return j;
    } else {
      return j;
    }
  }
  return 0;
}
export { _GetPartyIdFromBattlePartyId as GetPartyIdFromBattlePartyId };

/** 1:1 decomp `void SwitchPartyMonSlots(u8 slot, u8 slot2)` (party_menu.c:6051) :
 *  swaps the party-ids in the 2 DISPLAYED slots (nibbles). */
function _SwitchPartyMonSlots(slot: number, slot2: number): void {
  const partyId = GetPartyIdFromBattleSlot(slot);
  SetPartyIdAtBattleSlot(slot, GetPartyIdFromBattleSlot(slot2));
  SetPartyIdAtBattleSlot(slot2, partyId);
}

/** 1:1 decomp `BufferBattlePartyOrder(partyBattleOrder, flankId)` single
 *  (party_menu.c:5864): order = [player's ACTIVE mon, then the others in
 *  field order] → nibbles. */
export function BufferBattlePartyOrder(partyBattleOrder: number[]): void {
  const ids: number[] = new Array(6).fill(0);
  ids[0] = gBattlerPartyIndexes[0] ?? 0;
  let j = 1;
  for (let i = 0; i < 6; i++) {
    if (i !== ids[0]) ids[j++] = i;
  }
  for (let i = 0; i < 3; i++) partyBattleOrder[i] = ((ids[i * 2] & 0xF) << 4) | (ids[i * 2 + 1] & 0xF);
}

/** 1:1 decomp `BufferBattlePartyCurrentOrderBySide(battler, flankId)`
 *  (party_menu.c:5918) — single: writes battlerPartyOrders[battler]. */
export function BufferBattlePartyCurrentOrderBySide(battler: number, _flankId: number): void {
  BufferBattlePartyOrder(gBattleStruct.battlerPartyOrders[battler]);
}

/** 1:1 decomp `UpdatePartyToBattleOrder()` (party_menu.c): PHYSICALLY reorders
 *  gPlayerParty per gBattlePartyCurrentOrder (party[slot] = field[nibble(slot)]).
 *  Reference permutation (Object.assign per slot) — no array sharing. */
export function UpdatePartyToBattleOrder(): void {
  const tmp = _gPlayerParty.map((m) => Object.assign({}, m));
  for (let slot = 0; slot < 6; slot++) {
    const fieldId = GetPartyIdFromBattleSlot(slot);
    if (tmp[fieldId]) Object.assign(_gPlayerParty[slot], tmp[fieldId]);
  }
}

/** 1:1 decomp `UpdatePartyToFieldOrder()` (party_menu.c): restores the FIELD order
 *  (field[nibble(slot)] = party[slot]). */
export function UpdatePartyToFieldOrder(): void {
  const tmp = _gPlayerParty.map((m) => Object.assign({}, m));
  for (let slot = 0; slot < 6; slot++) {
    const fieldId = GetPartyIdFromBattleSlot(slot);
    if (tmp[slot]) Object.assign(_gPlayerParty[fieldId], tmp[slot]);
  }
}

/** 1:1 decomp `SwitchPartyOrder(battler)` (battle_main.c:4086-4114).
 *  Swaps the slots in the current party order after a switch. */
export function SwitchPartyOrder(battler: number): void {
  const partyOrders = gBattleStruct.battlerPartyOrders;

  // 1:1 decomp lines 4092-4093: copy battlerPartyOrders[battler][0..3] into temp.
  for (let i = 0; i < 3; i++) {
    gBattlePartyCurrentOrder[i] = partyOrders[battler][i] ?? 0;
  }

  // 1:1 decomp lines 4095-4097: swap the 2 slots in the player party.
  const partyId1 = _GetPartyIdFromBattlePartyId(gBattlerPartyIndexes[battler]);
  const partyId2 = _GetPartyIdFromBattlePartyId(gBattleStruct.monToSwitchIntoId[battler] ?? 0);
  _SwitchPartyMonSlots(partyId1, partyId2);

  // 1:1 decomp lines 4099-4113: update battlerPartyOrders.
  if (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) {
    for (let i = 0; i < 3; i++) {
      partyOrders[battler][i] = gBattlePartyCurrentOrder[i];
      partyOrders[BATTLE_PARTNER(battler)][i] = gBattlePartyCurrentOrder[i];
    }
  } else {
    for (let i = 0; i < 3; i++) {
      partyOrders[battler][i] = gBattlePartyCurrentOrder[i];
    }
  }
}

// ─── SetActionsAndBattlersTurnOrder (4756) — 1:1 decomp ────────────────────

/** 1:1 decomp `SetActionsAndBattlersTurnOrder()` (battle_main.c:4756-4855).
 *  Main turn order setter: RUN > ITEM/SWITCH > MOVE (by speed).
 *
 *  Safari: no order (= each battler acts in battler order).
 *  Otherwise:
 *  - Check whether a battler has B_ACTION_RUN → absolute priority (= immediate escape)
 *  - Otherwise: ITEM/SWITCH first by battler order, then MOVES by speed. */
export function SetActionsAndBattlersTurnOrder(): void {
  let turnOrderId = 0;

  if (gBattleTypeFlags & BATTLE_TYPE_SAFARI) {
    // 1:1 decomp lines 4762-4768: Safari = natural battler order.
    for (let active = 0; active < gBattlersCount; active++) {
      setActiveBattler(active);
      gActionsByTurnOrder[turnOrderId] = gChosenActionByBattler[active];
      gBattlerByTurnOrder[turnOrderId] = active;
      turnOrderId++;
    }
  } else {
    // 1:1 decomp lines 4772-4795: check whether a battler wants to RUN.
    if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
      for (let active = 0; active < gBattlersCount; active++) {
        setActiveBattler(active);
        if (gChosenActionByBattler[active] === B_ACTION_RUN) {
          turnOrderId = 5;
          break;
        }
      }
    } else {
      // 1:1 decomp lines 4785-4794: single battle = check battler 0 + 2.
      if (gChosenActionByBattler[0] === B_ACTION_RUN) {
        setActiveBattler(0);
        turnOrderId = 5;
      }
      if (gChosenActionByBattler[2] === B_ACTION_RUN) {
        setActiveBattler(2);
        turnOrderId = 5;
      }
    }

    if (turnOrderId === 5) {
      // 1:1 decomp lines 4799-4810: RUN priority order setup.
      gActionsByTurnOrder[0] = gChosenActionByBattler[gActiveBattler];
      gBattlerByTurnOrder[0] = gActiveBattler;
      turnOrderId = 1;
      for (let i = 0; i < gBattlersCount; i++) {
        if (i !== gActiveBattler) {
          gActionsByTurnOrder[turnOrderId] = gChosenActionByBattler[i];
          gBattlerByTurnOrder[turnOrderId] = i;
          turnOrderId++;
        }
      }
      // 1:1 decomp wire: gBattleMainFunc = CheckFocusPunch_ClearVarsBeforeTurnStarts (= K21).
      _setBattleMainFunc_CheckFocusPunch();
      gBattleStruct.focusPunchBattlerId = 0;
      return;
    } else {
      // 1:1 decomp lines 4817-4825: ITEM/SWITCH actions first.
      for (let active = 0; active < gBattlersCount; active++) {
        setActiveBattler(active);
        if (gChosenActionByBattler[active] === B_ACTION_USE_ITEM
            || gChosenActionByBattler[active] === B_ACTION_SWITCH) {
          gActionsByTurnOrder[turnOrderId] = gChosenActionByBattler[active];
          gBattlerByTurnOrder[turnOrderId] = active;
          turnOrderId++;
        }
      }
      // 1:1 decomp lines 4826-4834: non-ITEM/SWITCH actions next.
      for (let active = 0; active < gBattlersCount; active++) {
        setActiveBattler(active);
        if (gChosenActionByBattler[active] !== B_ACTION_USE_ITEM
            && gChosenActionByBattler[active] !== B_ACTION_SWITCH) {
          gActionsByTurnOrder[turnOrderId] = gChosenActionByBattler[active];
          gBattlerByTurnOrder[turnOrderId] = active;
          turnOrderId++;
        }
      }
      // 1:1 decomp lines 4835-4850: bubble sort by speed (= GetWhoStrikesFirst).
      for (let i = 0; i < gBattlersCount - 1; i++) {
        for (let j = i + 1; j < gBattlersCount; j++) {
          const battler1 = gBattlerByTurnOrder[i];
          const battler2 = gBattlerByTurnOrder[j];
          if (gActionsByTurnOrder[i] !== B_ACTION_USE_ITEM
              && gActionsByTurnOrder[j] !== B_ACTION_USE_ITEM
              && gActionsByTurnOrder[i] !== B_ACTION_SWITCH
              && gActionsByTurnOrder[j] !== B_ACTION_SWITCH) {
            if (GetWhoStrikesFirst(battler1, battler2, false)) {
              SwapTurnOrder(i, j);
            }
          }
        }
      }
    }
  }
  // 1:1 decomp (battle_main.c, end of SetActionsAndBattlersTurnOrder):
  //   gBattleStruct->focusPunchBattlerId = 0;
  //   gBattleMainFunc = CheckFocusPunch_ClearVarsBeforeTurnStarts;
  // Present on ALL exit paths (the RUN early-return already calls it
  // around line ~218). WITHOUT this call here, the normal path (single battle / sort by
  // speed) leaves gBattleMainFunc frozen on SetActionsAndBattlersTurnOrder → the
  // turn loop NEVER starts (= the battle stays stuck after selection).
  gBattleStruct.focusPunchBattlerId = 0;
  _setBattleMainFunc_CheckFocusPunch();
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleTurnHelpers = {
  AllAtActionConfirmed, UpdateBattlerPartyOrdersOnSwitch,
  SwapTurnOrder, SwitchPartyOrder, SetActionsAndBattlersTurnOrder,
};
// ═══ SECTION battle-turn-dispatch — PHYSICALLY CONSOLIDATED (C4, 2026-06-10) ═
// 1:1 battle_main.c: sTurnActionsFuncsTable (:536) · sEndTurnFuncsTable (:554) ·
// CheckFocusPunch_ClearVarsBeforeTurnStarts (:4906) · RunTurnActionsFunctions
// (:4937) · TryCorrectShedinjaLanguage (:2645) · GetBattleWindowTemplatePixelWidth
// (:2659). The old module engine/battle/battle-turn-dispatch.ts = re-export shim.
// (Already imported elsewhere in this file: gActiveBattler/gBattlersCount/
//  gBattleCommunication [top]; gBattleMons/gDisableStructs/gProtectStructs/
//  gBattleStruct [C2]; gActionsByTurnOrder [C3].)

import {
  gBattlerAttacker, gChosenMoveByBattler,
  gHitMarker, gBattleOutcome, gCurrentTurnActionNumber,
  gCurrentActionFuncId,
  gBattleScripting,
  gDynamicBasePower,
  setBattlerAttacker,
  setHitMarker, setCurrentActionFuncId, setCurrentTurnActionNumber,
  setDynamicBasePower,
} from './engine/battle/state';
import {
  HITMARKER_RUN, HITMARKER_PASSIVE_HP_UPDATE, HITMARKER_NO_ATTACKSTRING,
  HITMARKER_UNABLE_TO_USE_MOVE,
  STATUS1_SLEEP, MOVE_FOCUS_PUNCH,
  B_ACTION_USE_MOVE,
  B_ACTION_SAFARI_WATCH_CAREFULLY, B_ACTION_SAFARI_BALL,
  B_ACTION_SAFARI_POKEBLOCK, B_ACTION_SAFARI_GO_NEAR, B_ACTION_SAFARI_RUN,
  B_ACTION_WALLY_THROW, B_ACTION_EXEC_SCRIPT, B_ACTION_TRY_FINISH,
  B_ACTION_FINISHED, B_ACTION_NOTHING_FAINTED,
  B_OUTCOME_WON, B_OUTCOME_LOST, B_OUTCOME_DREW, B_OUTCOME_RAN,
  B_OUTCOME_PLAYER_TELEPORTED, B_OUTCOME_CAUGHT, B_OUTCOME_MON_TELEPORTED,
} from './engine/battle/constants';
import {
  HandleAction_UseMove, HandleAction_UseItem, HandleAction_Switch,
  HandleAction_Run, HandleAction_RunBattleScript, HandleAction_TryFinish,
  HandleAction_ActionFinished, HandleAction_NothingIsFainted,
} from './battle_util';
// (setBattleMainFunc + HandleEndTurn_*: LOCAL functions, section C7.)

// ─── Type for HandleAction_* + HandleEndTurn_* ────────────────────────────

type ActionHandler = () => void;
type EndTurnHandler = () => void;

// ─── Cascade helpers (= R3 debt documented) ───────────────────────────────

/** 1:1 decomp `TryClearRageStatuses()` (battle_util.c). */
function _TryClearRageStatuses(): void {
  // R3 debt: Rage status clear cascade to util.ts.
}

/** 1:1 decomp `BattleScriptExecute(bsPtr)` — delegates to the real BattleScriptExecute
 *  (defined further down this file, hoisting): push gBattleMainFunc →
 *  RunBattleScriptCommands_PopCallbacksStack. (Was a console.warn stub →
 *  Focus Punch NEVER ran its setup script.) */
function _BattleScriptExecute_c4(label: string): void {
  BattleScriptExecute(label);
}

/** 1:1 decomp `BattleScript_FocusPunchSetUp` (battle_scripts_1.s) — bytecode label. */
const BattleScript_FocusPunchSetUp = 'BattleScript_FocusPunchSetUp';

/** 1:1 decomp `B_OUTCOME_MON_FLED` = 6. */
const B_OUTCOME_MON_FLED = 6;
/** 1:1 decomp `B_OUTCOME_NO_SAFARI_BALLS` = 8. */
const B_OUTCOME_NO_SAFARI_BALLS = 8;
/** 1:1 decomp `B_OUTCOME_FORFEITED` = 9. */
const B_OUTCOME_FORFEITED_LOCAL = 9;

// ─── sTurnActionsFuncsTable (battle_main.c:536-552) — 1:1 decomp ───────────

/** 1:1 decomp `sTurnActionsFuncsTable[]`. Per-action func dispatch.
 *  Indexed by the B_ACTION_* enum. */
export const sTurnActionsFuncsTable: ActionHandler[] = [];

function _initTurnActionsFuncsTable(): void {
  sTurnActionsFuncsTable[B_ACTION_USE_MOVE] = HandleAction_UseMove;
  sTurnActionsFuncsTable[B_ACTION_USE_ITEM] = HandleAction_UseItem;
  sTurnActionsFuncsTable[B_ACTION_SWITCH] = HandleAction_Switch;
  sTurnActionsFuncsTable[B_ACTION_RUN] = HandleAction_Run;
  // [C] Safari/Wally debt: the real HandleAction_WatchesCarefully / SafariZoneBallThrow /
  // ThrowPokeblock / GoNear / SafariZoneRun / WallyBallThrow are not ported → aliased to
  // HandleAction_RunBattleScript (= current behaviour UNCHANGED; to be ported separately).
  sTurnActionsFuncsTable[B_ACTION_SAFARI_WATCH_CAREFULLY] = HandleAction_RunBattleScript;
  sTurnActionsFuncsTable[B_ACTION_SAFARI_BALL] = HandleAction_RunBattleScript;
  sTurnActionsFuncsTable[B_ACTION_SAFARI_POKEBLOCK] = HandleAction_RunBattleScript;
  sTurnActionsFuncsTable[B_ACTION_SAFARI_GO_NEAR] = HandleAction_RunBattleScript;
  sTurnActionsFuncsTable[B_ACTION_SAFARI_RUN] = HandleAction_RunBattleScript;
  sTurnActionsFuncsTable[B_ACTION_WALLY_THROW] = HandleAction_RunBattleScript;
  sTurnActionsFuncsTable[B_ACTION_EXEC_SCRIPT] = HandleAction_RunBattleScript;
  sTurnActionsFuncsTable[B_ACTION_TRY_FINISH] = HandleAction_TryFinish;
  sTurnActionsFuncsTable[B_ACTION_FINISHED] = HandleAction_ActionFinished;
  sTurnActionsFuncsTable[B_ACTION_NOTHING_FAINTED] = HandleAction_NothingIsFainted;
}
_initTurnActionsFuncsTable();

// ─── sEndTurnFuncsTable (battle_main.c:554-567) — 1:1 decomp ───────────────

/** 1:1 decomp `sEndTurnFuncsTable[]`. Per-outcome end-turn dispatcher. */
export const sEndTurnFuncsTable: EndTurnHandler[] = [];

function _initEndTurnFuncsTable(): void {
  sEndTurnFuncsTable[0] = HandleEndTurn_ContinueBattle;
  sEndTurnFuncsTable[B_OUTCOME_WON] = HandleEndTurn_BattleWon;
  sEndTurnFuncsTable[B_OUTCOME_LOST] = HandleEndTurn_BattleLost;
  sEndTurnFuncsTable[B_OUTCOME_DREW] = HandleEndTurn_BattleLost;
  sEndTurnFuncsTable[B_OUTCOME_RAN] = HandleEndTurn_RanFromBattle;
  sEndTurnFuncsTable[B_OUTCOME_PLAYER_TELEPORTED] = HandleEndTurn_FinishBattle;
  sEndTurnFuncsTable[B_OUTCOME_MON_FLED] = HandleEndTurn_MonFled;
  sEndTurnFuncsTable[B_OUTCOME_CAUGHT] = HandleEndTurn_FinishBattle;
  sEndTurnFuncsTable[B_OUTCOME_NO_SAFARI_BALLS] = HandleEndTurn_FinishBattle;
  sEndTurnFuncsTable[B_OUTCOME_FORFEITED_LOCAL] = HandleEndTurn_FinishBattle;
  sEndTurnFuncsTable[B_OUTCOME_MON_TELEPORTED] = HandleEndTurn_FinishBattle;
}
_initEndTurnFuncsTable();

// ─── CheckFocusPunch_ClearVarsBeforeTurnStarts (4906-4935) — 1:1 decomp ────

/** 1:1 decomp `CheckFocusPunch_ClearVarsBeforeTurnStarts()` (battle_main.c:4906-4935).
 *
 *  Iterate battlers: for each battler that has chosen MOVE_FOCUS_PUNCH +
 *  not asleep + not truant + has valid moves → execute BattleScript_FocusPunchSetUp.
 *  Otherwise: continue iterating.
 *
 *  When finished → clear turn vars + set gBattleMainFunc = RunTurnActionsFunctions.
 */
export function CheckFocusPunch_ClearVarsBeforeTurnStarts(): void {
  if (!(gHitMarker & HITMARKER_RUN)) {
    while (gBattleStruct.focusPunchBattlerId < gBattlersCount) {
      const id = gBattleStruct.focusPunchBattlerId;
      setActiveBattler(id);
      setBattlerAttacker(id);
      gBattleStruct.focusPunchBattlerId++;

      if (gChosenMoveByBattler[gActiveBattler] === MOVE_FOCUS_PUNCH
          && !(gBattleMons[gActiveBattler].status1 & STATUS1_SLEEP)
          && !(gDisableStructs[gBattlerAttacker].truantCounter)
          && !(gProtectStructs[gActiveBattler].noValidMoves)) {
        _BattleScriptExecute_c4(BattleScript_FocusPunchSetUp);
        return;
      }
    }
  }

  _TryClearRageStatuses();
  setCurrentTurnActionNumber(0);
  setCurrentActionFuncId(gActionsByTurnOrder[gCurrentTurnActionNumber]);
  setDynamicBasePower(0);
  gBattleStruct.dynamicMoveType = 0;

  // 1:1 decomp: gBattleMainFunc = RunTurnActionsFunctions.
  setBattleMainFunc(RunTurnActionsFunctions);

  gBattleCommunication[3] = 0;
  gBattleCommunication[4] = 0;
  gBattleScripting.multihitMoveEffect = 0;
  // 1:1 decomp: gBattleResources->battleScriptsStack->size = 0.
  // R3 debt: script stack tracker.
  void gDynamicBasePower;
}

// ─── RunTurnActionsFunctions (4937-4958) — 1:1 decomp ──────────────────────

/** 1:1 decomp `RunTurnActionsFunctions()` (battle_main.c:4937-4958).
 *
 *  Drives the per-action dispatcher. If all battlers have acted → switch
 *  to sEndTurnFuncsTable[outcome]. */
export function RunTurnActionsFunctions(): void {
  if (gBattleOutcome !== 0) {
    setCurrentActionFuncId(B_ACTION_FINISHED);
  }

  gBattleStruct.savedTurnActionNumber = gCurrentTurnActionNumber;

  // 1:1 decomp: sTurnActionsFuncsTable[gCurrentActionFuncId]().
  const handler = sTurnActionsFuncsTable[gCurrentActionFuncId];
  if (handler) handler();

  if (gCurrentTurnActionNumber >= gBattlersCount) {
    // All battlers have acted → end-turn dispatch.
    setHitMarker(gHitMarker & ~HITMARKER_PASSIVE_HP_UPDATE);

    // 1:1 decomp: gBattleMainFunc = sEndTurnFuncsTable[outcome & 0x7F].
    const endTurnHandler = sEndTurnFuncsTable[gBattleOutcome & 0x7F];
    // 1:1 decomp: gBattleMainFunc = sEndTurnFuncsTable[outcome & 0x7F].
    if (endTurnHandler) setBattleMainFunc(endTurnHandler);
  } else if (gBattleStruct.savedTurnActionNumber !== gCurrentTurnActionNumber) {
    // Action turn done → clear hitmarker bits for the next battler.
    setHitMarker(gHitMarker & ~HITMARKER_NO_ATTACKSTRING);
    setHitMarker(gHitMarker & ~HITMARKER_UNABLE_TO_USE_MOVE);
  }
}

// ─── TryCorrectShedinjaLanguage (2645-2657) — 1:1 decomp ───────────────────

/** 1:1 decomp `TryCorrectShedinjaLanguage(mon)` (battle_main.c:2645-2657).
 *  Edge case: Shedinja with an original Japanese nickname → set language to
 *  Japanese. Affects the decoder that handles nickname display properly. */
export function TryCorrectShedinjaLanguage(_mon: unknown): void {
  // R3 debt: GetMonData + StringCompareWithoutExtCtrlCodes + sText_ShedinjaJpnName.
  // Ultra-rare edge case; for our Birch tutorial demo: not applicable.
}

// ─── GetBattleWindowTemplatePixelWidth (2659-2662) — 1:1 decomp ───

/** 1:1 decomp `GetBattleWindowTemplatePixelWidth(windowsType, tableId)`
 *  (battle_main.c:2659-2662). Returns gBattleWindowTemplates[windowsType][tableId].width * 8. */
export function GetBattleWindowTemplatePixelWidth(windowsType: number, tableId: number): number {
  // R3 debt: gBattleWindowTemplates[][] data table.
  void windowsType; void tableId;
  return 64;  // default width approximation
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleTurnDispatch = {
  sTurnActionsFuncsTable, sEndTurnFuncsTable,
  CheckFocusPunch_ClearVarsBeforeTurnStarts,
  RunTurnActionsFunctions,
  TryCorrectShedinjaLanguage,
  GetBattleWindowTemplatePixelWidth,
};
/**
 * battle/battle-action-selection.ts — strict 1:1 port of HandleTurnActionSelectionState.
 *
 * Source of truth: `refs/pokeemeraude/src/battle_main.c:4116-4552`
 *
 * This fn is the main state machine for selecting the battlers' actions
 * every turn. ~425 lines, 8 states + per-action branching.
 *
 * STATES enum (battle_main.c:4116-4127):
 *   - STATE_TURN_START_RECORD       (0): recorded battle copy moves
 *   - STATE_BEFORE_ACTION_CHOSEN    (1): choose action (EmitChooseAction)
 *   - STATE_WAIT_ACTION_CHOSEN      (2): process action (USE_MOVE, USE_ITEM, etc.)
 *   - STATE_WAIT_ACTION_CASE_CHOSEN (3): process sub-action (= chosen move/item/mon)
 *   - STATE_WAIT_ACTION_CONFIRMED_STANDBY (4): emit LinkStandbyMsg
 *   - STATE_WAIT_ACTION_CONFIRMED   (5): confirmed counter++
 *   - STATE_SELECTION_SCRIPT        (6): exec selection battle script
 *   - STATE_WAIT_SET_BEFORE_ACTION  (7): return to BEFORE_ACTION_CHOSEN
 *   - STATE_SELECTION_SCRIPT_MAY_RUN (8): selection script with FORFEIT option
 *
 * Note: massive cascade to controller IPC + bytecode + recorded battle.
 * The port keeps the state machine structure strictly 1:1 with R3 debt
 * made explicit for the cascade helpers that do not apply to our offline demo.
 *
 * Dependencies:
 *   - state.ts: gActiveBattler, gBattlersCount, gBattleCommunication,
 *     gBattleStruct, gBattleMons, gDisableStructs, gProtectStructs,
 *     gChosenActionByBattler, gChosenMoveByBattler, gBattleTypeFlags,
 *     gHitMarker, gBattleBufferB (= R3 debt controller IPC buffer)
 *   - constants.ts: B_ACTION_* + BATTLE_TYPE_* + STATUS2_*
 *   - util.ts: GetBattlerAtPosition, GetBattlerPosition, BATTLE_PARTNER
 *   - K17 battle-turn-helpers: AllAtActionConfirmed, UpdateBattlerPartyOrdersOnSwitch
 *   - K8 battle-main-functions: setBattleMainFunc
 */

// (Dedup C5: gActiveBattler/gBattlersCount/gBattleCommunication/gBattleTypeFlags/
//  setActiveBattler [top]; gBattleStruct/gBattleMons/gDisableStructs/gProtectStructs/
//  gStatuses3 [C2]; gChosenActionByBattler [C3]; gChosenMoveByBattler/gHitMarker/
//  gBattlerAttacker/setBattlerAttacker/setHitMarker [C4]; BATTLE_TYPE_LINK/MULTI/
//  FRONTIER [top]; BATTLE_TYPE_DOUBLE/B_ACTION_USE_ITEM/SWITCH/RUN/BATTLE_PARTNER [C3] ;
//  B_ACTION_USE_MOVE/SAFARI_×5/WALLY_THROW/NOTHING_FAINTED [C4]; STATUS2_WRAPPED/
//  ESCAPE_PREVENTION [C2]; GetBattlerPosition [C1].)
import {
  gLastUsedItem, gLastUsedAbility, setLastUsedItem,
  gBattleControllerExecFlags, setBattleControllerExecFlags,
} from './engine/battle/state';
import { PrepareBufferDataTransfer } from './battle_controllers';
import {
  BATTLE_TYPE_RECORDED_LINK, BATTLE_TYPE_TRAINER, BATTLE_TYPE_TRAINER_HILL,
  BATTLE_TYPE_ARENA, BATTLE_TYPE_EREADER_TRAINER, BATTLE_TYPE_PALACE,
  B_ACTION_CANCEL_PARTNER,
  STATUS2_MULTIPLETURNS, STATUS2_RECHARGE,
  STATUS3_ROOTED,
  ABILITY_SHADOW_TAG, ABILITY_ARENA_TRAP, ABILITY_LEVITATE, ABILITY_MAGNET_PULL,
  ABILITY_NONE,
  // TYPE_FLYING/TYPE_STEEL: provided by the include/constants/pokemon import at the
  // top (batch 25, gTypeEffectiveness table) — duplicate re-export removed.
  BIT_FLANK,
} from './engine/battle/constants';
import { GetBattlerAtPosition } from './engine/battle/util';
import { CalculatePPWithBonus, IsPlayerPartyAndPokemonStorageFull } from './engine/battle/party-storage';

// ─── STATE enum 1:1 decomp (4116-4127) ─────────────────────────────────────

export const STATE_TURN_START_RECORD = 0;
export const STATE_BEFORE_ACTION_CHOSEN = 1;
export const STATE_WAIT_ACTION_CHOSEN = 2;
export const STATE_WAIT_ACTION_CASE_CHOSEN = 3;
export const STATE_WAIT_ACTION_CONFIRMED_STANDBY = 4;
export const STATE_WAIT_ACTION_CONFIRMED = 5;
export const STATE_SELECTION_SCRIPT = 6;
export const STATE_WAIT_SET_BEFORE_ACTION = 7;
export const STATE_SELECTION_SCRIPT_MAY_RUN = 8;

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

const ACTIONS_CONFIRMED_COUNT = 4;
// (PARTY_SIZE: already declared at the top of the file.)
// (MAX_BATTLERS_COUNT: already declared at the top of the file.)
const MAX_MON_MOVES = 4;
const B_FLANK_LEFT = 0;
const B_COMM_TO_CONTROLLER = 0;

// PARTY_ACTION_* constants (= constants/party_menu.h).
const PARTY_ACTION_CHOOSE_MON = 0;
// AUDIT FIX (audit-inline-battle-constants): party_menu.h values = 2 and 4 (were 4 and 5)
// → the party screen received the wrong action code when a switch was refused (trapping/blocking).
const PARTY_ACTION_CANT_SWITCH = 2;
const PARTY_ACTION_ABILITY_PREVENTS = 4;

// LINK_STANDBY_MSG_* constants.
const LINK_STANDBY_MSG_STOP_BOUNCE = 0;
const LINK_STANDBY_STOP_BOUNCE_ONLY = 1;

// BATTLE_TYPE_FRONTIER_NO_PYRAMID (battle.h:92) = TOWER|DOME|PALACE|ARENA|FACTORY|PIKE.
// AUDIT FIX: was `1 << 11` (a single wrong bit) → incorrect Frontier mask. = 2031872.
const BATTLE_TYPE_FRONTIER_NO_PYRAMID =
  (1 << 8) | (1 << 16) | (1 << 17) | (1 << 18) | (1 << 19) | (1 << 20);
// (BATTLE_TYPE_INGAME_PARTNER: already declared at the top of the file.)

// CONTROLLER_* opcodes (battle_controllers.h) — for the engine→controller emits
// (= bufferA[0]). Read by PlayerBufferRunCommand → sPlayerBufferCommands[opcode].
const CONTROLLER_CHOOSEACTION = 0x12;
const CONTROLLER_CHOOSEMOVE = 0x14;
const CONTROLLER_OPENBAG = 0x15;
const CONTROLLER_CHOOSEPOKEMON = 0x16;
const CONTROLLER_LINKSTANDBYMSG = 0x35;

// ─── Cascade helpers (= R3 debt documented) ───────────────────────────────

// 1:1 decomp `gBitTable[i]` → consolidated on the mirror `src/game/util.ts` (single source).
import { gBitTable as _gBitTable } from '../include/util';

/** 1:1 decomp `gBattleBufferB[battler][i]` controller IPC buffer.
 *  For our port: lazy globalThis lookup (= R3 debt complete buffer). */
function _getBattleBufferB(battler: number, offset: number): number {
  const stateMod = (globalThis as { __battleState?: { gBattleBufferB?: Uint8Array[] } }).__battleState;
  return stateMod?.gBattleBufferB?.[battler]?.[offset] ?? 0;
}

function _setBattleBufferB(battler: number, offset: number, value: number): void {
  const stateMod = (globalThis as { __battleState?: { gBattleBufferB?: Uint8Array[] } }).__battleState;
  const buf = stateMod?.gBattleBufferB?.[battler];
  if (buf) buf[offset] = value;
}

/** 1:1 decomp `gSelectionBattleScripts[battler]`. */
const gSelectionBattleScripts: number[] = [0, 0, 0, 0];

/** Wired to the battle-script interpreter (globalThis, avoids the ESM cycle
 *  battle-action-selection ↔ script-interpreter ↔ battle-script-commands). */
function _scriptInterp() {
  return (globalThis as { __scriptInterp?: { stepBattleScriptCommand: (ctx: { scriptPtr: number }) => void; gBattleScriptContext: { scriptPtr: number }; getBattleScriptOffset: (label: string) => number } }).__scriptInterp;
}
/** 1:1 decomp `gBattlescriptCurrInstr` = `gBattleScriptContext.scriptPtr` of the interpreter
 *  (the selection script runs on the SAME ptr as the turn, exactly as in the decomp;
 *  the turn then resets the ptr via HandleAction_UseMove → 0 corruption). */
function _setBattlescriptCurrInstr(v: number): void { const si = _scriptInterp(); if (si) si.gBattleScriptContext.scriptPtr = v; }
function _getBattlescriptCurrInstr(): number { const si = _scriptInterp(); return si ? si.gBattleScriptContext.scriptPtr : 0; }
/** Resolves a battle-script label to a bytecode offset (via the interpreter). */
function _getBattleScriptOffset(label: string): number { const si = _scriptInterp(); return si ? si.getBattleScriptOffset(label) : -1; }

/** 1:1 decomp `RecordedBattle_CopyBattlerMoves()`. */
function _RecordedBattle_CopyBattlerMoves(): void {
  // R3 debt: recorded battle moves copy.
}

/** 1:1 decomp `RecordedBattle_SetBattlerAction(battler, action)`. */
function _RecordedBattle_SetBattlerAction(_battler: number, _action: number): void {
  // R3 debt.
}

/** 1:1 decomp `RecordedBattle_ClearBattlerAction(battler, count)`. */
function _RecordedBattle_ClearBattlerAction(_battler: number, _count: number): void {
  // R3 debt.
}

/** 1:1 decomp `RecordedBattle_CheckMovesetChanges(mode)`. */
function _RecordedBattle_CheckMovesetChanges(_mode: number): void {
  // R3 debt.
}

/** 1:1 decomp `BtlController_EmitChooseAction(buf, action, itemId)`
 *  (battle_controllers.c:1199): writes bufferA[0..3] = CHOOSEACTION/action/itemId.
 *  → PlayerBufferRunCommand dispatches PlayerHandleChooseAction (installs the menu
 *  + the input handler). */
function _BtlController_EmitChooseAction(buf: number, action: number, itemId: number): void {
  PrepareBufferDataTransfer(buf,
    new Uint8Array([CONTROLLER_CHOOSEACTION, action, itemId & 0xFF, (itemId >> 8) & 0xFF]), 4);
}

/** 1:1 decomp `BtlController_EmitChooseMove(buf, isDouble, NoPpNumber, movePpData)`
 *  (battle_controllers.c:1219). Writes bufferA[0..3]=CHOOSEMOVE+flags THEN serialises
 *  the `ChooseMoveStruct` byte by byte starting at bufferA[4] (= `for i<sizeof :
 *  buffer[4+i]=((u8*)movePpData)[i]`).
 *
 *  ChooseMoveStruct layout (battle.h): moves[4] u16 @0; currentPp[4] u8 @8;
 *  maxPp[4] u8 @12; species u16 @16; monType1/monType2 u8 @18/19. In bufferA,
 *  everything is shifted by +4 (the opcode header).
 *
 *  CRITICAL — this buffer is NOT optional: `OpponentHandleChooseMove` (wild branch)
 *  AND `_readChooseMoveStruct` (player) READ the moves from bufferA[4..].
 *  Without serialisation, moves[]=0 → the `do { } while (move == MOVE_NONE)` of the random
 *  pick wild loops FOREVER (freeze). (The former "opcode only" shortcut = bug.) */
function _BtlController_EmitChooseMove(
  buf: number, isDouble: boolean, noPp: boolean,
  moveInfo: { species: number; monTypes: number[]; moves: number[]; currentPp: number[]; maxPp: number[] },
): void {
  const data = new Uint8Array(4 + 20);
  data[0] = CONTROLLER_CHOOSEMOVE;
  data[1] = isDouble ? 1 : 0;
  data[2] = noPp ? 1 : 0;
  data[3] = 0;
  for (let i = 0; i < MAX_MON_MOVES; i++) {
    const mv = moveInfo.moves[i] ?? 0;
    data[4 + i * 2] = mv & 0xFF;             // moves[i] lo   (@4,6,8,10)
    data[5 + i * 2] = (mv >> 8) & 0xFF;      // moves[i] hi
    data[12 + i] = (moveInfo.currentPp[i] ?? 0) & 0xFF;  // currentPp[i] (@12..15)
    data[16 + i] = (moveInfo.maxPp[i] ?? 0) & 0xFF;      // maxPp[i]     (@16..19)
  }
  const sp = moveInfo.species ?? 0;
  data[20] = sp & 0xFF;                       // species lo  (@20)
  data[21] = (sp >> 8) & 0xFF;                // species hi  (@21)
  data[22] = (moveInfo.monTypes[0] ?? 0) & 0xFF;  // monType1 (@22)
  data[23] = (moveInfo.monTypes[1] ?? 0) & 0xFF;  // monType2 (@23)
  PrepareBufferDataTransfer(buf, data, data.length);
}

/** 1:1 decomp `BtlController_EmitChooseItem(buf, battlePartyOrder)`
 *  (battle_controllers.c:1232-1240): writes gBattleBufferA[active] = [OPENBAG,
 *  partyOrder[0..2]] (4 bytes). ESSENTIAL: without it (former empty stub), the
 *  `_MarkBattlerForControllerExec` that follows re-dispatched the STALE bufferA[0] →
 *  PlayerHandleChooseItem never called → bag never opened → SOFT-LOCK at
 *  STATE_WAIT_ACTION_CASE_CHOSEN (= BAG, SAME bug as the switch loop #9). */
function _BtlController_EmitChooseItem(buf: number, partyOrder: number[]): void {
  const data = new Uint8Array(4);
  data[0] = CONTROLLER_OPENBAG;
  for (let i = 0; i < 3; i++) data[1 + i] = (partyOrder[i] ?? 0) & 0xFF;
  PrepareBufferDataTransfer(buf, data, 4);
}

/** 1:1 decomp `BtlController_EmitChoosePokemon(buf, caseId, slotId, abilityId, data)`
 *  (battle_controllers.c:1242-1253): writes gBattleBufferA[active] = [CHOOSEPOKEMON,
 *  caseId, slotId, abilityId, data[0..2]] (8 bytes). ESSENTIAL: without it (former
 *  empty stub), the `_MarkBattlerForControllerExec` that follows (l.515) re-dispatched the
 *  STALE bufferA[0] → PlayerHandleChoosePokemon NEVER called → party menu never
 *  opened → SOFT-LOCK at STATE_WAIT_ACTION_CASE_CHOSEN (= the voluntary-switch bug, loop #8/9).
 *  SAME class as the _BtlController_EmitLinkStandbyMsg fix below. */
function _BtlController_EmitChoosePokemon(
  buf: number, caseId: number, mon: number, ability: number, partyOrder: number[],
): void {
  const data = new Uint8Array(8);
  data[0] = CONTROLLER_CHOOSEPOKEMON;
  data[1] = caseId & 0xFF;
  data[2] = mon & 0xFF;
  data[3] = ability & 0xFF;
  for (let i = 0; i < 3; i++) data[4 + i] = (partyOrder[i] ?? 0) & 0xFF;
  PrepareBufferDataTransfer(buf, data, 8);
}

/** 1:1 decomp `BtlController_EmitLinkStandbyMsg(buf, mode, record)`
 *  (battle_controllers.c): writes bufferA[0]=LINKSTANDBYMSG + mode → the controller
 *  dispatches PlayerHandleLinkStandbyMsg/OpponentHandleLinkStandbyMsg (which complete
 *  immediately outside link).
 *
 *  CRITICAL — STATE_WAIT_ACTION_CONFIRMED_STANDBY calls MarkBattlerForControllerExec
 *  (arms the exec flag) RIGHT AFTER this emit. If the emit does NOT write a new opcode
 *  (former no-op stub), the controller re-reads the OLD bufferA[0] (= CHOOSEMOVE) → the
 *  move menu reopens in a loop, the battler NEVER CONFIRMS →
 *  ACTIONS_CONFIRMED_COUNT stuck < gBattlersCount → the turn never starts. */
function _BtlController_EmitLinkStandbyMsg(buf: number, mode: number, frame: boolean): void {
  PrepareBufferDataTransfer(buf,
    new Uint8Array([CONTROLLER_LINKSTANDBYMSG, mode & 0xFF, frame ? 1 : 0, 0]), 4);
}

/** 1:1 decomp `BtlController_EmitEndBounceEffect(buf)`. */
function _BtlController_EmitEndBounceEffect(_buf: number): void {
  // R3 debt.
}

/** 1:1 decomp `MarkBattlerForControllerExec(battler)` (battle_util.c): sets the bit
 *  battler in gBattleControllerExecFlags → the controller runs on the next
 *  tick of BattleMainCB1. */
function _MarkBattlerForControllerExec(battler: number): void {
  setBattleControllerExecFlags(gBattleControllerExecFlags | _gBitTable[battler]);
}

/** 1:1 decomp `IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(battler)`
 *  (battle.h): the controller is STILL active as long as its exec flag is set.
 *  Action selection gates on it (`if (!...) proceed`) → waits until the
 *  controller (= player input) has finished. (Before: `return false` = auto-confirms
 *  without ever waiting for input → non-1:1 BUG.) */
function _IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(battler: number): boolean {
  return (gBattleControllerExecFlags & _gBitTable[battler]) !== 0;
}

/** Delegates to the canonical 1:1 `AreAllMovesUnusable` (battle_util, which calls the real
 *  `CheckMoveLimitations`: PP/Disable/Torment/Taunt/Imprison/Encore/Choice).
 *  AUDIT FIX: the former `return false` stub prevented the "all moves
 *  unusable" detection → the Struggle/no-moves-left branch of HandleTurnActionSelectionState
 *  never triggered (long battles, all PP at 0). `setActiveBattler(active)`
 *  is set at the top of the loop → `gActiveBattler` correct at the call site. */
function _AreAllMovesUnusable(): boolean {
  return AreAllMovesUnusable();
}

/** 1:1 decomp `u8 TrySetCantSelectMoveBattleScript(void)` (battle_util.c:963-1067).
 *  Checks whether the selected move (gBattleBufferB[active][2]) is FORBIDDEN
 *  (Disable / Torment / Taunt / Imprison / Choice item / PP=0). If so: sets
 *  gSelectionBattleScripts[active] = the battle script for the matching message and
 *  increments `limitations`; the caller (STATE_WAIT_ACTION_CASE_CHOSEN, l.3051)
 *  switches to STATE_SELECTION_SCRIPT (shows the message), then asks for the action again.
 *  Returns the number of limitations (0 = selectable move).
 *
 *  Home battle_main (≠ decomp battle_util) because it accesses the LOCAL tables
 *  gSelectionBattleScripts / gPalaceSelectionBattleScripts + _getBattleScriptOffset,
 *  same idiom as the neighbouring cases (e.g. l.2917 ActionSelectionItemsCantBeUsed).
 *  Avoid a battle_util→battle_main import (= ESM/TDZ cycle). ENIGMA_BERRY skipped
 *  like the sibling CheckMoveLimitations (battle_util.ts:1457, Frontier debt).
 *  AUDIT FIX: the former `return false` stub let a move be selected
 *  Disable/Taunt/Torment/PP=0 without a message or re-prompt (non-1:1). */
function _TrySetCantSelectMoveBattleScript(): number {
  let limitations = 0;
  const active = gActiveBattler;
  const move = gBattleMons[active].moves[_getBattleBufferB(active, 2)];
  const choicedMove = gBattleStruct.choicedMove[active];

  if (gDisableStructs[active].disabledMove === move && move !== MOVE_NONE) {
    gBattleScripting.battler = active;
    setCurrentMove(move);
    if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
      gPalaceSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingDisabledMoveInPalace');
      gProtectStructs[active].palaceUnableToUseMove = 1;
    } else {
      gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingDisabledMove');
      limitations = 1;
    }
  }

  if (move === gLastMoves[active] && move !== MOVE_STRUGGLE && (gBattleMons[active].status2 & STATUS2_TORMENT)) {
    CancelMultiTurnMoves(active);
    if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
      gPalaceSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingTormentedMoveInPalace');
      gProtectStructs[active].palaceUnableToUseMove = 1;
    } else {
      gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingTormentedMove');
      limitations++;
    }
  }

  if (gDisableStructs[active].tauntTimer !== 0 && getBattleMove(move).power === 0) {
    setCurrentMove(move);
    if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
      gPalaceSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingNotAllowedMoveTauntInPalace');
      gProtectStructs[active].palaceUnableToUseMove = 1;
    } else {
      gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingNotAllowedMoveTaunt');
      limitations++;
    }
  }

  if (GetImprisonedMovesCount(active, move)) {
    setCurrentMove(move);
    if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
      gPalaceSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingImprisonedMoveInPalace');
      gProtectStructs[active].palaceUnableToUseMove = 1;
    } else {
      gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingImprisonedMove');
      limitations++;
    }
  }

  // 1:1: item == ENIGMA_BERRY → gEnigmaBerries[].holdEffect; otherwise GetItemHoldEffect.
  // Web port: ENIGMA_BERRY path (Frontier) skipped like CheckMoveLimitations
  // (battle_util.ts:1457-1458) → GetItemHoldEffect directly.
  const holdEffect = GetItemHoldEffect(gBattleMons[active].item);
  setPotentialItemEffectBattler(active);

  if (holdEffect === HOLD_EFFECT_CHOICE_BAND && choicedMove !== MOVE_NONE && choicedMove !== MOVE_UNAVAILABLE && choicedMove !== move) {
    setCurrentMove(choicedMove);
    setLastUsedItem(gBattleMons[active].item);
    if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
      gProtectStructs[active].palaceUnableToUseMove = 1;
    } else {
      gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingNotAllowedMoveChoiceItem');
      limitations++;
    }
  }

  if (gBattleMons[active].pp[_getBattleBufferB(active, 2)] === 0) {
    if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
      gProtectStructs[active].palaceUnableToUseMove = 1;
    } else {
      gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_SelectingMoveWithNoPP');
      limitations++;
    }
  }

  return limitations;
}

/** Delegates to the canonical 1:1 `CalculatePPWithBonus` (party-storage). Single source
 *  of the formula (basePP + basePP*20*nbPPUp/100, basePP=gBattleMoves[move].pp).
 *  Local name kept for the call sites (maxPp of the move menu). */
function _CalculatePPWithBonus(move: number, ppBonuses: number, idx: number): number {
  return CalculatePPWithBonus(move, ppBonuses, idx);
}

/** 1:1 decomp macro `ABILITY_ON_OPPOSING_FIELD(battler, ability)` (battle_util.h:36) =
 *  `AbilityBattleEffects(ABILITYEFFECT_CHECK_OTHER_SIDE, battler, ability, 0, 0)`. AUDIT FIX:
 *  the former `return 0` stub disabled the trapping abilities (Shadow Tag/Arena Trap) →
 *  the player could always switch/flee. Routes to the real AbilityBattleEffects (CHECK case = pure). */
function _ABILITY_ON_OPPOSING_FIELD(battler: number, ability: number): number {
  return AbilityBattleEffects(12 /* ABILITYEFFECT_CHECK_OTHER_SIDE */, battler, ability, 0, 0);
}

/** Delegates to the real `AbilityBattleEffects` (battle_util, imported). AUDIT FIX: the former stub
 *  `return 0` broke the Magnet Pull check (CHECK_FIELD_EXCEPT_BATTLER) of the switch. The only uses =
 *  pure CHECK cases (queries with no side effects). */
function _AbilityBattleEffects(effect: number, battler: number, ability: number, special: number, moveArg: number): number {
  return AbilityBattleEffects(effect, battler, ability, special, moveArg);
}

/** 1:1 decomp `IS_BATTLER_OF_TYPE(battler, type)`. */
function _IS_BATTLER_OF_TYPE(battler: number, type: number): boolean {
  const mon = gBattleMons[battler];
  return mon.type1 === type || mon.type2 === type;
}

/** 1:1 decomp `IsRunningFromBattleImpossible()` (= K14b wire). */
function _IsRunningFromBattleImpossible(): number {
  // Wired to try-run-from-battle.ts (= K14b).
  const m = (globalThis as { IsRunningFromBattleImpossible?: () => number }).IsRunningFromBattleImpossible;
  return m?.() ?? 0;
}

/** 1:1 decomp `BATTLE_RUN_SUCCESS` = 0. */
const BATTLE_RUN_SUCCESS = 0;

/** 1:1 decomp `BattleScriptExecute(label)`: starts a NESTED battle-script via the
 *  callback stack (push gBattleMainFunc → RunBattleScriptCommands_PopCallbacksStack →
 *  steps until end2 → pop → resumes HandleTurnActionSelectionState). Wired to
 *  battle-main-functions (globalThis, avoids the ESM cycle). Mechanism already validated (end
 *  of battle). Used here for PrintCantRunFromTrainer ("No! There's no running from a TRAINER battle!"). */
function _BattleScriptExecute(label: string): void {
  const bmf = (globalThis as { __battleMainFunctions?: { BattleScriptExecute?: (label: string) => void } }).__battleMainFunctions;
  if (bmf?.BattleScriptExecute) bmf.BattleScriptExecute(label);
}

/** 1:1 decomp `gBattleScriptingCommandsTable[*gBattlescriptCurrInstr]()`: executes ONE
 *  command of the selection script via the interpreter (on gBattleScriptContext, whose
 *  scriptPtr was set by _setBattlescriptCurrInstr). Print-only + endselectionscript
 *  → no Cmd_end/B_ACTION_TRY_FINISH, turn context not corrupted. */
function _runBattleScriptingCommand(_opcode: number): void {
  const si = _scriptInterp();
  if (si) si.stepBattleScriptCommand(si.gBattleScriptContext);
}

/** 1:1 decomp `SwitchPartyOrderInGameMulti(battler, monIdx)`. */
function _SwitchPartyOrderInGameMulti(_battler: number, _monIdx: number): void {
  // R3 debt: ingame multi party order swap.
}

/** 1:1 decomp `gBattlePalaceMoveSelectionRngValue` + `gRngValue`. */
let _gBattlePalaceMoveSelectionRngValue = 0;
let _gRngValue = 0;
function _setRngValue(v: number): void { _gRngValue = v; }

// BattleScript_* offsets resolved lazily via _getBattleScriptOffset(label) at the point
// of use (the interpreter wire is only set at runtime, not at import).

/** Wired to K17 helpers. */
function _AllAtActionConfirmed(): boolean {
  const m = (globalThis as Record<string, unknown>).__battleTurnHelpers as {
    AllAtActionConfirmed?: () => boolean;
  } | undefined;
  return m?.AllAtActionConfirmed?.() ?? false;
}

function _UpdateBattlerPartyOrdersOnSwitch(): void {
  const m = (globalThis as Record<string, unknown>).__battleTurnHelpers as {
    UpdateBattlerPartyOrdersOnSwitch?: () => void;
  } | undefined;
  m?.UpdateBattlerPartyOrdersOnSwitch?.();
}

/** Wired to K17 SetActionsAndBattlersTurnOrder. */
function _SetActionsAndBattlersTurnOrder(): void {
  const m = (globalThis as Record<string, unknown>).__battleTurnHelpers as {
    SetActionsAndBattlersTurnOrder?: () => void;
  } | undefined;
  m?.SetActionsAndBattlersTurnOrder?.();
}

/** Wired to K8 setBattleMainFunc. */
function _setBattleMainFunc(fn: () => void): void {
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    setBattleMainFunc?: (fn: () => void) => void;
  } | undefined;
  m?.setBattleMainFunc?.(fn);
}

// ─── HandleTurnActionSelectionState (battle_main.c:4129-4552) ──────────────

/** 1:1 decomp `HandleTurnActionSelectionState()` (battle_main.c:4129-4552).
 *  Main state machine for selecting the battlers' actions each turn.
 *
 *  Iterate battlers + dispatch on the gBattleCommunication[battler] state.
 *  Final check: if all battlers have confirmed → SetActionsAndBattlersTurnOrder. */
export function HandleTurnActionSelectionState(): void {
  let i: number;

  gBattleCommunication[ACTIONS_CONFIRMED_COUNT] = 0;

  for (let active = 0; active < gBattlersCount; active++) {
    setActiveBattler(active);
    const position = GetBattlerPosition(active);

    switch (gBattleCommunication[active]) {
      case STATE_TURN_START_RECORD:
        // 1:1 decomp lines 4139-4142.
        _RecordedBattle_CopyBattlerMoves();
        gBattleCommunication[active] = STATE_BEFORE_ACTION_CHOSEN;
        break;

      case STATE_BEFORE_ACTION_CHOSEN:
        // 1:1 decomp lines 4143-4174.
        gBattleStruct.monToSwitchIntoId[active] = PARTY_SIZE;

        if ((gBattleTypeFlags & BATTLE_TYPE_MULTI)
            || (position & BIT_FLANK) === B_FLANK_LEFT
            || (gBattleStruct.absentBattlerFlags & _gBitTable[GetBattlerAtPosition(BATTLE_PARTNER(position))])
            || gBattleCommunication[GetBattlerAtPosition(BATTLE_PARTNER(position))] === STATE_WAIT_ACTION_CONFIRMED) {

          if (gBattleStruct.absentBattlerFlags & _gBitTable[active]) {
            gChosenActionByBattler[active] = B_ACTION_NOTHING_FAINTED;
            if (!(gBattleTypeFlags & BATTLE_TYPE_MULTI)) {
              gBattleCommunication[active] = STATE_WAIT_ACTION_CONFIRMED;
            } else {
              gBattleCommunication[active] = STATE_WAIT_ACTION_CONFIRMED_STANDBY;
            }
          } else {
            if ((gBattleMons[active].status2 & STATUS2_MULTIPLETURNS)
                || (gBattleMons[active].status2 & STATUS2_RECHARGE)) {
              gChosenActionByBattler[active] = B_ACTION_USE_MOVE;
              gBattleCommunication[active] = STATE_WAIT_ACTION_CONFIRMED_STANDBY;
            } else {
              _BtlController_EmitChooseAction(B_COMM_TO_CONTROLLER, gChosenActionByBattler[0],
                _getBattleBufferB(0, 1) | (_getBattleBufferB(0, 2) << 8));
              _MarkBattlerForControllerExec(active);
              gBattleCommunication[active]++;
            }
          }
        }
        break;

      case STATE_WAIT_ACTION_CHOSEN:
        // 1:1 decomp lines 4175-4353.
        if (!_IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(active)) {
          _RecordedBattle_SetBattlerAction(active, _getBattleBufferB(active, 1));
          gChosenActionByBattler[active] = _getBattleBufferB(active, 1);

          const chosenAction = _getBattleBufferB(active, 1);

          if (chosenAction === B_ACTION_USE_MOVE) {
            // 1:1 decomp lines 4183-4220.
            if (_AreAllMovesUnusable()) {
              gBattleCommunication[active] = STATE_SELECTION_SCRIPT;
              gBattleStruct.selectionScriptFinished[active] = 0;  // FALSE
              gBattleStruct.stateIdAfterSelScript[active] = STATE_WAIT_ACTION_CONFIRMED_STANDBY;
              gBattleStruct.moveTarget[active] = _getBattleBufferB(active, 3);
              return;
            } else if (gDisableStructs[active].encoredMove !== 0) {
              gChosenMoveByBattler[active] = gDisableStructs[active].encoredMove;
              gBattleStruct.chosenMovePositions[active] = gDisableStructs[active].encoredMovePos;
              gBattleCommunication[active] = STATE_WAIT_ACTION_CONFIRMED_STANDBY;
              return;
            } else {
              // 1:1 decomp lines 4199-4218: ChooseMoveStruct moveInfo populate + Emit.
              const moveInfo = {
                species: gBattleMons[active].species,
                monTypes: [gBattleMons[active].type1, gBattleMons[active].type2],
                moves: [0, 0, 0, 0] as number[],
                currentPp: [0, 0, 0, 0] as number[],
                maxPp: [0, 0, 0, 0] as number[],
              };
              for (i = 0; i < MAX_MON_MOVES; i++) {
                moveInfo.moves[i] = gBattleMons[active].moves[i];
                moveInfo.currentPp[i] = gBattleMons[active].pp[i];
                moveInfo.maxPp[i] = _CalculatePPWithBonus(
                  gBattleMons[active].moves[i],
                  gBattleMons[active].ppBonuses,
                  i,
                );
              }

              _BtlController_EmitChooseMove(B_COMM_TO_CONTROLLER,
                (gBattleTypeFlags & BATTLE_TYPE_DOUBLE) !== 0, false, moveInfo);
              _MarkBattlerForControllerExec(active);
            }
          } else if (chosenAction === B_ACTION_USE_ITEM) {
            // 1:1 decomp lines 4221-4239: item use check link/frontier restriction.
            if (gBattleTypeFlags & (BATTLE_TYPE_LINK
                                    | BATTLE_TYPE_FRONTIER_NO_PYRAMID
                                    | BATTLE_TYPE_EREADER_TRAINER
                                    | BATTLE_TYPE_RECORDED_LINK)) {
              _RecordedBattle_ClearBattlerAction(active, 1);
              gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_ActionSelectionItemsCantBeUsed');
              gBattleCommunication[active] = STATE_SELECTION_SCRIPT;
              gBattleStruct.selectionScriptFinished[active] = 0;
              gBattleStruct.stateIdAfterSelScript[active] = STATE_BEFORE_ACTION_CHOSEN;
              return;
            } else {
              _BtlController_EmitChooseItem(B_COMM_TO_CONTROLLER, gBattleStruct.battlerPartyOrders[active]);
              _MarkBattlerForControllerExec(active);
            }
          } else if (chosenAction === B_ACTION_SWITCH) {
            // 1:1 decomp lines 4240-4267: switch ability check (Shadow Tag/Arena Trap/Magnet Pull).
            gBattleStruct.battlerPartyIndexes[active] = gBattlerPartyIndexes[active]; // 1:1 bm.c:4241

            if ((gBattleMons[active].status2 & (STATUS2_WRAPPED | STATUS2_ESCAPE_PREVENTION))
                || (gBattleTypeFlags & BATTLE_TYPE_ARENA)
                || (gStatuses3[active] & STATUS3_ROOTED)) {
              _BtlController_EmitChoosePokemon(B_COMM_TO_CONTROLLER, PARTY_ACTION_CANT_SWITCH,
                PARTY_SIZE, ABILITY_NONE, gBattleStruct.battlerPartyOrders[active]);
            } else if ((i = _ABILITY_ON_OPPOSING_FIELD(active, ABILITY_SHADOW_TAG))
                       || ((i = _ABILITY_ON_OPPOSING_FIELD(active, ABILITY_ARENA_TRAP))
                           && !_IS_BATTLER_OF_TYPE(active, TYPE_FLYING)
                           && gBattleMons[active].ability !== ABILITY_LEVITATE)
                       || ((i = _AbilityBattleEffects(15 /* ABILITYEFFECT_CHECK_FIELD_EXCEPT_BATTLER */,
                                                      active, ABILITY_MAGNET_PULL, 0, 0))
                           && _IS_BATTLER_OF_TYPE(active, TYPE_STEEL))) {
              _BtlController_EmitChoosePokemon(B_COMM_TO_CONTROLLER,
                ((i - 1) << 4) | PARTY_ACTION_ABILITY_PREVENTS,
                PARTY_SIZE, gLastUsedAbility, gBattleStruct.battlerPartyOrders[active]);
            } else {
              // 1:1 decomp lines 4258-4264: double battle partner switch coordination.
              if (active === 2 && gChosenActionByBattler[0] === B_ACTION_SWITCH) {
                _BtlController_EmitChoosePokemon(B_COMM_TO_CONTROLLER, PARTY_ACTION_CHOOSE_MON,
                  gBattleStruct.monToSwitchIntoId[0], ABILITY_NONE, gBattleStruct.battlerPartyOrders[active]);
              } else if (active === 3 && gChosenActionByBattler[1] === B_ACTION_SWITCH) {
                _BtlController_EmitChoosePokemon(B_COMM_TO_CONTROLLER, PARTY_ACTION_CHOOSE_MON,
                  gBattleStruct.monToSwitchIntoId[1], ABILITY_NONE, gBattleStruct.battlerPartyOrders[active]);
              } else {
                _BtlController_EmitChoosePokemon(B_COMM_TO_CONTROLLER, PARTY_ACTION_CHOOSE_MON,
                  PARTY_SIZE, ABILITY_NONE, gBattleStruct.battlerPartyOrders[active]);
              }
            }
            _MarkBattlerForControllerExec(active);
          } else if (chosenAction === B_ACTION_SAFARI_BALL) {
            // 1:1 decomp lines 4268-4277.
            if (IsPlayerPartyAndPokemonStorageFull()) {
              gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_PrintFullBox');
              gBattleCommunication[active] = STATE_SELECTION_SCRIPT;
              gBattleStruct.selectionScriptFinished[active] = 0;
              gBattleStruct.stateIdAfterSelScript[active] = STATE_BEFORE_ACTION_CHOSEN;
              return;
            }
          } else if (chosenAction === B_ACTION_SAFARI_POKEBLOCK) {
            _BtlController_EmitChooseItem(B_COMM_TO_CONTROLLER, gBattleStruct.battlerPartyOrders[active]);
            _MarkBattlerForControllerExec(active);
          } else if (chosenAction === B_ACTION_CANCEL_PARTNER) {
            // 1:1 decomp lines 4282-4320: cancel partner action.
            const partner = GetBattlerAtPosition(BATTLE_PARTNER(position));
            gBattleCommunication[active] = STATE_WAIT_SET_BEFORE_ACTION;
            gBattleCommunication[partner] = STATE_BEFORE_ACTION_CHOSEN;
            _RecordedBattle_ClearBattlerAction(active, 1);

            if ((gBattleMons[partner].status2 & STATUS2_MULTIPLETURNS)
                || (gBattleMons[partner].status2 & STATUS2_RECHARGE)) {
              _BtlController_EmitEndBounceEffect(B_COMM_TO_CONTROLLER);
              _MarkBattlerForControllerExec(active);
              return;
            } else if (gChosenActionByBattler[partner] === B_ACTION_SWITCH) {
              _RecordedBattle_ClearBattlerAction(partner, 2);
            } else if (gChosenActionByBattler[partner] === B_ACTION_RUN) {
              _RecordedBattle_ClearBattlerAction(partner, 1);
            } else if (gChosenActionByBattler[partner] === B_ACTION_USE_MOVE
                       && (gProtectStructs[partner].noValidMoves
                           || gDisableStructs[partner].encoredMove)) {
              _RecordedBattle_ClearBattlerAction(partner, 1);
            } else if ((gBattleTypeFlags & BATTLE_TYPE_PALACE)
                       && gChosenActionByBattler[partner] === B_ACTION_USE_MOVE) {
              _setRngValue(_gBattlePalaceMoveSelectionRngValue);
              _RecordedBattle_ClearBattlerAction(partner, 1);
            } else {
              _RecordedBattle_ClearBattlerAction(partner, 3);
            }
            _BtlController_EmitEndBounceEffect(B_COMM_TO_CONTROLLER);
            _MarkBattlerForControllerExec(active);
            return;
          }

          // 1:1 decomp lines 4322-4351: trainer flee block + IsRunningFromBattleImpossible.
          if ((gBattleTypeFlags & BATTLE_TYPE_TRAINER)
              && (gBattleTypeFlags & (BATTLE_TYPE_FRONTIER | BATTLE_TYPE_TRAINER_HILL))
              && _getBattleBufferB(active, 1) === B_ACTION_RUN) {
            gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_AskIfWantsToForfeitMatch');
            gBattleCommunication[active] = STATE_SELECTION_SCRIPT_MAY_RUN;
            gBattleStruct.selectionScriptFinished[active] = 0;
            gBattleStruct.stateIdAfterSelScript[active] = STATE_BEFORE_ACTION_CHOSEN;
            return;
          } else if ((gBattleTypeFlags & BATTLE_TYPE_TRAINER)
                     && !(gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK))
                     && _getBattleBufferB(active, 1) === B_ACTION_RUN) {
            _BattleScriptExecute('BattleScript_PrintCantRunFromTrainer');
            gBattleCommunication[active] = STATE_BEFORE_ACTION_CHOSEN;
          } else if (_IsRunningFromBattleImpossible() !== BATTLE_RUN_SUCCESS
                     && _getBattleBufferB(active, 1) === B_ACTION_RUN) {
            gSelectionBattleScripts[active] = _getBattleScriptOffset('BattleScript_PrintCantEscapeFromBattle');
            gBattleCommunication[active] = STATE_SELECTION_SCRIPT;
            gBattleStruct.selectionScriptFinished[active] = 0;
            gBattleStruct.stateIdAfterSelScript[active] = STATE_BEFORE_ACTION_CHOSEN;
            return;
          } else {
            gBattleCommunication[active]++;
          }
        }
        break;

      case STATE_WAIT_ACTION_CASE_CHOSEN:
        // 1:1 decomp lines 4354-4457: per-action sub-state processing.
        if (!_IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(active)) {
          const chosen = gChosenActionByBattler[active];

          if (chosen === B_ACTION_USE_MOVE) {
            const subAction = _getBattleBufferB(active, 1);
            // 1:1 decomp lines 4360-4404.
            if (subAction >= 3 && subAction <= 9) {
              gChosenActionByBattler[active] = subAction;
              return;
            } else if (subAction === 15) {
              gChosenActionByBattler[active] = B_ACTION_SWITCH;
              _UpdateBattlerPartyOrdersOnSwitch();
              return;
            } else {
              _RecordedBattle_CheckMovesetChanges(1 /* B_RECORD_MODE_PLAYBACK */);
              const moveValue = _getBattleBufferB(active, 2) | (_getBattleBufferB(active, 3) << 8);
              if (moveValue === 0xFFFF) {
                gBattleCommunication[active] = STATE_BEFORE_ACTION_CHOSEN;
                _RecordedBattle_ClearBattlerAction(active, 1);
              } else if (_TrySetCantSelectMoveBattleScript()) {
                _RecordedBattle_ClearBattlerAction(active, 1);
                gBattleCommunication[active] = STATE_SELECTION_SCRIPT;
                gBattleStruct.selectionScriptFinished[active] = 0;
                _setBattleBufferB(active, 1, B_ACTION_USE_MOVE);
                gBattleStruct.stateIdAfterSelScript[active] = STATE_WAIT_ACTION_CHOSEN;
                return;
              } else {
                if (!(gBattleTypeFlags & BATTLE_TYPE_PALACE)) {
                  _RecordedBattle_SetBattlerAction(active, _getBattleBufferB(active, 2));
                  _RecordedBattle_SetBattlerAction(active, _getBattleBufferB(active, 3));
                }
                gBattleStruct.chosenMovePositions[active] = _getBattleBufferB(active, 2);
                gChosenMoveByBattler[active] = gBattleMons[active].moves[gBattleStruct.chosenMovePositions[active]];
                gBattleStruct.moveTarget[active] = _getBattleBufferB(active, 3);
                gBattleCommunication[active]++;
              }
            }
          } else if (chosen === B_ACTION_USE_ITEM) {
            const itemValue = _getBattleBufferB(active, 1) | (_getBattleBufferB(active, 2) << 8);
            if (itemValue === 0) {
              gBattleCommunication[active] = STATE_BEFORE_ACTION_CHOSEN;
            } else {
              setLastUsedItem(itemValue);
              gBattleCommunication[active]++;
            }
          } else if (chosen === B_ACTION_SWITCH) {
            if (_getBattleBufferB(active, 1) === PARTY_SIZE) {
              gBattleCommunication[active] = STATE_BEFORE_ACTION_CHOSEN;
              _RecordedBattle_ClearBattlerAction(active, 1);
            } else {
              _UpdateBattlerPartyOrdersOnSwitch();
              gBattleCommunication[active]++;
            }
          } else if (chosen === B_ACTION_RUN) {
            setHitMarker(gHitMarker | HITMARKER_RUN);
            gBattleCommunication[active]++;
          } else if (chosen === B_ACTION_SAFARI_WATCH_CAREFULLY
                     || chosen === B_ACTION_SAFARI_BALL
                     || chosen === B_ACTION_SAFARI_GO_NEAR
                     || chosen === B_ACTION_WALLY_THROW) {
            gBattleCommunication[active]++;
          } else if (chosen === B_ACTION_SAFARI_POKEBLOCK) {
            const pokeblockValue = _getBattleBufferB(active, 1) | (_getBattleBufferB(active, 2) << 8);
            if (pokeblockValue !== 0) {
              gBattleCommunication[active]++;
            } else {
              gBattleCommunication[active] = STATE_BEFORE_ACTION_CHOSEN;
            }
          } else if (chosen === B_ACTION_SAFARI_RUN) {
            setHitMarker(gHitMarker | HITMARKER_RUN);
            gBattleCommunication[active]++;
          }
        }
        break;

      case STATE_WAIT_ACTION_CONFIRMED_STANDBY:
        // 1:1 decomp lines 4458-4479.
        if (!_IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(active)) {
          const allConfirmed = _AllAtActionConfirmed();
          if (((gBattleTypeFlags & BATTLE_TYPE_MULTI) || !(gBattleTypeFlags & BATTLE_TYPE_DOUBLE))
              || (position & BIT_FLANK) !== B_FLANK_LEFT
              || (gBattleStruct.absentBattlerFlags & _gBitTable[GetBattlerAtPosition(BATTLE_PARTNER(position))])) {
            _BtlController_EmitLinkStandbyMsg(B_COMM_TO_CONTROLLER, LINK_STANDBY_MSG_STOP_BOUNCE, allConfirmed);
          } else {
            _BtlController_EmitLinkStandbyMsg(B_COMM_TO_CONTROLLER, LINK_STANDBY_STOP_BOUNCE_ONLY, allConfirmed);
          }
          _MarkBattlerForControllerExec(active);
          gBattleCommunication[active]++;
        }
        break;

      case STATE_WAIT_ACTION_CONFIRMED:
        // 1:1 decomp lines 4480-4485.
        if (!_IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(active)) {
          gBattleCommunication[ACTIONS_CONFIRMED_COUNT]++;
        }
        break;

      case STATE_SELECTION_SCRIPT:
        // 1:1 decomp lines 4486-4501.
        if (gBattleStruct.selectionScriptFinished[active]) {
          gBattleCommunication[active] = gBattleStruct.stateIdAfterSelScript[active];
        } else {
          setBattlerAttacker(active);
          _setBattlescriptCurrInstr(gSelectionBattleScripts[active]);
          if (!_IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(active)) {
            _runBattleScriptingCommand(_getBattlescriptCurrInstr());
          }
          gSelectionBattleScripts[active] = _getBattlescriptCurrInstr();
        }
        break;

      case STATE_WAIT_SET_BEFORE_ACTION:
        // 1:1 decomp lines 4502-4507.
        if (!_IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(active)) {
          gBattleCommunication[active] = STATE_BEFORE_ACTION_CHOSEN;
        }
        break;

      case STATE_SELECTION_SCRIPT_MAY_RUN:
        // 1:1 decomp lines 4508-4533.
        if (gBattleStruct.selectionScriptFinished[active]) {
          if (_getBattleBufferB(active, 1) === B_ACTION_NOTHING_FAINTED) {
            setHitMarker(gHitMarker | HITMARKER_RUN);
            gChosenActionByBattler[active] = B_ACTION_RUN;
            gBattleCommunication[active] = STATE_WAIT_ACTION_CONFIRMED_STANDBY;
          } else {
            _RecordedBattle_ClearBattlerAction(active, 1);
            gBattleCommunication[active] = gBattleStruct.stateIdAfterSelScript[active];
          }
        } else {
          setBattlerAttacker(active);
          _setBattlescriptCurrInstr(gSelectionBattleScripts[active]);
          if (!_IS_BATTLE_CONTROLLER_ACTIVE_OR_PENDING_SYNC_ANYWHERE(active)) {
            _runBattleScriptingCommand(_getBattlescriptCurrInstr());
          }
          gSelectionBattleScripts[active] = _getBattlescriptCurrInstr();
        }
        break;
    }
  }

  // 1:1 decomp lines 4537-4551: check whether all battlers have confirmed.
  if (gBattleCommunication[ACTIONS_CONFIRMED_COUNT] === gBattlersCount) {
    _RecordedBattle_CheckMovesetChanges(0 /* B_RECORD_MODE_RECORDING */);
    _setBattleMainFunc(_SetActionsAndBattlersTurnOrder);

    if (gBattleTypeFlags & BATTLE_TYPE_INGAME_PARTNER) {
      for (i = 0; i < gBattlersCount; i++) {
        if (gChosenActionByBattler[i] === B_ACTION_SWITCH) {
          _SwitchPartyOrderInGameMulti(i, gBattleStruct.monToSwitchIntoId[i]);
        }
      }
    }
  }

  // Suppress unused refs (= imports used indirectly).
  void gActiveBattler; void gBattlerAttacker; void gLastUsedItem;
  void MAX_BATTLERS_COUNT;
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleActionSelection = {
  HandleTurnActionSelectionState,
  STATE_TURN_START_RECORD, STATE_BEFORE_ACTION_CHOSEN, STATE_WAIT_ACTION_CHOSEN,
  STATE_WAIT_ACTION_CASE_CHOSEN, STATE_WAIT_ACTION_CONFIRMED_STANDBY,
  STATE_WAIT_ACTION_CONFIRMED, STATE_SELECTION_SCRIPT,
  STATE_WAIT_SET_BEFORE_ACTION, STATE_SELECTION_SCRIPT_MAY_RUN,
};
/**
 * battle/battle-sprite-callbacks.ts — strict 1:1 port of the sprite callbacks
 * battle_main.c.
 *
 * Source of truth: `refs/pokeemeraude/src/battle_main.c:2667-3006`
 *
 * Callbacks ported 1:1:
 *   - SpriteCB_WildMon (2667-2672) — entry wild mon spawn
 *   - SpriteCB_MoveWildMonToRight (2674-2684) — slide x2 +2 until 0
 *   - SpriteCB_WildMonShowHealthbox (2686-2696) — anim ended → healthbox slide
 *   - SpriteCB_WildMonAnimate (2698-2704) — battle animate front sprite
 *   - SpriteCB_Flicker (2721-2736) — 6 flickers post-spawn
 *   - SpriteCB_ShowAsMoveTarget (2814-2819) — entry target highlight
 *   - SpriteCB_BlinkVisible (2821-2828) — toggle invisible
 *   - SpriteCB_HideAsMoveTarget (2830-2835) — restore invisible
 *   - SpriteCB_OpponentMonFromBall (2837-2848) — affine end → animate
 *   - SpriteCB_BattleSpriteStartSlideLeft (2851-2854) — set slide cb
 *   - SpriteCB_BattleSpriteSlideLeft (2856-2867) — slide x2 -2 until 0
 *   - SpriteCB_Idle (2874-2876) — empty
 *   - DoBounceEffect (2899-2938) — start sin/cos bounce
 *   - EndBounceEffect (2940-2965) — stop bounce + reset
 *   - SpriteCB_BounceEffect (2967-2979) — tick sin index
 *   - SpriteCB_PlayerMonFromBall (2987-2991) — affine end → back sprite anim
 *   - SpriteCB_TrainerThrowObject (3002-3005) — start throw anim
 *   - SpriteCB_TrainerThrowObject_Main (2993-2998) — main loop throw
 *   - AnimSetCenterToCornerVecX (3008+) — sprite corner offset
 *   - SpriteCallbackDummy_2 (2706-2709) — empty
 *
 * Dependencies:
 *   - decomp-globals.ts: getRuntime, BeginNormalPaletteFade
 *   - state.ts: gBattleTypeFlags, gHitMarker
 *   - battle-faint-anim.ts: SpriteCB_FaintOpponent (port K13)
 *   - battle-vblank-helpers.ts: gIntroSlideFlags state
 *
 * Note: sprite types adapted for our runtime DecompSprite (= minimal C-struct
 * compatibility). The gSprites[id].data[0..7] fields are the 8 task data
 * 16-bit of the decomp.
 */

// ═══ SECTION battle-sprite-callbacks — PHYSICALLY CONSOLIDATED (C6, 2026-06-10) ═
// 1:1 battle_main.c: ~20 battle SpriteCBs (WildMon slide/healthbox/animate,
// Flicker, Show/HideAsMoveTarget, OpponentMonFromBall/PlayerMonFromBall,
// BattleSpriteSlideLeft, Idle, TrainerThrowObject, Do/EndBounceEffect +
// SpriteCB_BounceEffect, AnimSetCenterToCornerVecX, SpriteCallbackDummy_2).
// The old module engine/battle/battle-sprite-callbacks.ts = re-export shim.
// (getRuntime/gBattleTypeFlags [top], gHitMarker [C4], BATTLE_TYPE_LINK [top],
//  BATTLE_TYPE_RECORDED_LINK [C5]: already imported. ⚠️ SPRITE_DATA_BATTLER/SPECIES
//  of THIS section = slots 0/2 (≠ section C1 faint: 5/7) → suffix _CB6.)

import { gSineTable } from '../harness/runtime/decomp-helpers';
import { HITMARKER_NO_ANIMATIONS } from './engine/battle/constants';

// ─── Minimal sprite type, decomp-compatible ───────────────────────────────

interface BattleSprite {
  x: number; y: number;
  x2: number; y2: number;
  data: number[];
  invisible: boolean;
  animEnded?: boolean;
  affineAnimEnded?: boolean;
  callback?: ((sprite: BattleSprite) => void) | null;
}

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `#define sBattler data[0]` (battle_main.c:2664). */
const SPRITE_DATA_BATTLER_CB6 = 0;

/** 1:1 decomp `#define sSpeciesId data[2]` (battle_main.c:2665). */
const SPRITE_DATA_SPECIES_CB6 = 2;

/** 1:1 decomp `sNumFlickers` = sprite->data[3], `sDelay` = sprite->data[4]. */
const SPRITE_DATA_NUM_FLICKERS = 3;
const SPRITE_DATA_DELAY = 4;

/** 1:1 decomp DoBounceEffect data fields. */
const SPRITE_DATA_SIN_INDEX = 0;
const SPRITE_DATA_DELTA = 1;
const SPRITE_DATA_AMPLITUDE = 2;
const SPRITE_DATA_BOUNCER_SPRITE_ID = 3;
const SPRITE_DATA_WHICH = 4;

/** 1:1 decomp BOUNCE_HEALTHBOX = 0, BOUNCE_MON = 1. */
export const BOUNCE_HEALTHBOX = 0;
export const BOUNCE_MON = 1;

/** 1:1 decomp `sFlickerArray[1]` (battle_main.c local static). */
const sFlickerArray: number[] = [0];

// ─── Cascade helpers (= R3 debt documented) ───────────────────────────────

/** 1:1 decomp `gIntroSlideFlags` shared state. */
function _getIntroSlideFlags(): number {
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    getIntroSlideFlags?: () => number;
  } | undefined;
  return m?.getIntroSlideFlags?.() ?? 0;
}

/** 1:1 decomp `gBattleSpritesDataPtr->healthBoxesData[battler]`. */
interface HealthBoxData {
  healthboxIsBouncing: number;
  battlerIsBouncing: number;
  healthboxBounceSpriteId: number;
  battlerBounceSpriteId: number;
}
function _getHealthBoxData(battler: number): HealthBoxData | null {
  // 1:1 `&gBattleSpritesDataPtr->healthBoxesData[battler]` (bounce subset) via the backing
  // battle-sprites-data (MUTABLE object per battler, lazy globalThis lookup = cycle-safe). Without this
  // (null), DoBounceEffect was NOT idempotent → created a bouncer per frame = leak, and no bobbing.
  const m = (globalThis as { __battleSpritesData?: { getHealthBoxBounceData?: (b: number) => HealthBoxData | null } }).__battleSpritesData;
  return m?.getHealthBoxBounceData?.(battler) ?? null;
}

/** 1:1 decomp `gHealthboxSpriteIds[battler]`. Wired to the path-L healthbox registry
 *  (battle-healthbox-l.ts) via globalThis (cycle-safe, = _getIntroSlideFlags pattern). */
function _getHealthboxSpriteId(battler: number): number {
  const hb = (globalThis as Record<string, unknown>).__battleHealthbox as {
    gHealthboxSpriteIds?: number[];
  } | undefined;
  return hb?.gHealthboxSpriteIds?.[battler] ?? -1;
}

/** 1:1 decomp `gBattlerSpriteIds[battler]`. Wired to the path-L mon sprite registry
 *  (battle-controller-opponent.getBattlerMonSpriteId) via globalThis (cycle-safe: opponent.ts
 *  already imports battle-sprite-callbacks). Without it (-1), the MON bouncer was never resolved. */
function _getBattlerSpriteId(battler: number): number {
  const m = (globalThis as { __battleControllerOpponent?: { getBattlerMonSpriteId?: (b: number) => number } }).__battleControllerOpponent;
  return m?.getBattlerMonSpriteId?.(battler) ?? -1;
}

/** 1:1 decomp `StartHealthboxSlideIn(battler)` (pokeball.c:1241). Wired to the path-L
 *  impl (battle-healthbox-l.ts) via globalThis (cycle-safe). */
function _StartHealthboxSlideIn(battler: number): void {
  const hb = (globalThis as Record<string, unknown>).__battleHealthbox as {
    StartHealthboxSlideIn?: (b: number) => void;
  } | undefined;
  hb?.StartHealthboxSlideIn?.(battler);
}

/** 1:1 decomp `SetHealthboxSpriteVisible(spriteId)` (battle_interface.c:1031). */
function _SetHealthboxSpriteVisible(spriteId: number): void {
  const hb = (globalThis as Record<string, unknown>).__battleHealthbox as {
    SetHealthboxSpriteVisible?: (id: number) => void;
  } | undefined;
  hb?.SetHealthboxSpriteVisible?.(spriteId);
}

/** 1:1 decomp `StartSpriteAnim(sprite, animNum)` / `StartSpriteAnimIfDifferent`. */
function _StartSpriteAnim(sprite: BattleSprite, animNum: number): void {
  // 1:1 decomp StartSpriteAnim(sprite, animNum) for MON sprites: the table
  // of species anims (front_pic_anims, `monFrontAnimTable`) is registered at
  // creation (battle_controller_opponent) → routes to the runtime anim system.
  const rt = getRuntime();
  const s = sprite as unknown as { spriteId?: number; tileBase?: number; monFrontAnimTable?: string };
  if (rt && s.monFrontAnimTable && s.spriteId !== undefined) {
    // CONVERGENCE 1:1: sprite.anims (inline) instead of spriteAnimStates (legacy). Sheet model:
    // the 2-frame front pic is loaded contiguously at tileBase (cf. battle_controller_opponent twoFrames)
    // → oam.tileId = tileBase + f*64, identical to legacy. (Pre-existing deviation: usingSheet on
    // a CreateSpriteInline sprite; the true 1:1 decomp = dynamic frame images, gfx rework separate.)
    setSpriteAnims(rt, s.spriteId, s.monFrontAnimTable, animNum, s.tileBase ?? 0);
  }
}

function _StartSpriteAnimIfDifferent(sprite: BattleSprite, animNum: number): void {
  // 1:1 decomp: only restart if animNum != current. For now: noop.
  void sprite; void animNum;
}

/** 1:1 decomp `BattleAnimateFrontSprite(sprite, species, noCry, panMode)`
 *  (pokemon.c:6771) → `DoMonFrontSpriteAnimation` (:6779): plays the mon's CRY
 *  (PlayCry_Normal(species, pan) — pan ±25 = cry-mechanism debt) + if
 *  HasTwoFramesAnimation: StartSpriteAnim(sprite, 1) = the 2-frame alternation
 *  EXACT for the species (front_pic_anims.h, registered when the sprite is created
 *  under `monFrontAnimTable`) + callback → SpriteCallbackDummy_2 (one-shot:
 *  SpriteCB_WildMonAnimate/OpponentMonFromBall no longer re-trigger).
 *  Doc debt: the MOVEMENT anim (sMonFrontAnimIdsTable → pokemon_animation.c,
 *  bounce/shake per species — cf. pokemon-anims.json already extracted) = its own workstream. */
let _shinyTriedThisBattle = false;
export function resetShinyTried(): void { _shinyTriedThisBattle = false; }
function _BattleAnimateFrontSprite(sprite: BattleSprite, species: number, noCry: boolean, panMode: number): void {
  const rt = getRuntime();
  if (!rt) return;
  // 1:1-net (goal T5, user timing "the stars arrive from the moment it appears"):
  // TryShinyAnimation at the moment the opponent's FRONT appears (decomp:
  // Intro_TryShinyAnimShowHealthbox, battle_controller_opponent.c). The PID
  // check decides; idempotent via the internal tried flag.
  {
    const shiny = (globalThis as Record<string, unknown>).__battleAnimThrowShiny as {
      TryShinyAnimation?: (b: number, m: { otId?: number; personality?: number } | null) => boolean;
      _tried?: Record<number, boolean>;
    } | undefined;
    const bs = (globalThis as Record<string, unknown>).__battleState as { gBattleMons?: Array<{ otId?: number; personality?: number }> } | undefined;
    const party = (globalThis as Record<string, unknown>).__gEnemyParty as Array<{ otId?: number; personality?: number }> | undefined;
    const mon = party?.[0] ?? bs?.gBattleMons?.[1] ?? null;
    if (shiny?.TryShinyAnimation && !_shinyTriedThisBattle) {
      _shinyTriedThisBattle = true;
      shiny.TryShinyAnimation(1, mon);
    }
  }
  // 1:1 pokemon.c:6783-6795 (DoMonFrontSpriteAnimation): pan according to panMode
  // (0 = player -25, 1 = opponent +25, other = 0), then PlayCry_Normal(species, pan).
  let pan: number;
  switch (panMode & ~0x80 /* ~SKIP_FRONT_ANIM: masks the anim bit */) {
    case 0: pan = -25; break;
    case 1: pan = 25; break;
    default: pan = 0; break;
  }
  if (!noCry && species) PlayCry_Normal(species, pan);
  // 1:1 :6798-6799: HasTwoFramesAnimation → StartSpriteAnim(sprite, 1).
  const s = sprite as unknown as { spriteId?: number; tileBase?: number; monFrontAnimTable?: string; callback: unknown };
  if (!noCry && _HasTwoFramesAnimation(species) && s.monFrontAnimTable && s.spriteId !== undefined) {
    // CONVERGENCE 1:1: sprite.anims (inline) — cf. _StartSpriteAnim. anim 1 = 2-frame sequence.
    setSpriteAnims(rt, s.spriteId, s.monFrontAnimTable, 1, s.tileBase ?? 0);
  }
  // 1:1 :6809-6821: the MOVEMENT anim (sMonFrontAnimIdsTable + delay table
  // -> Task_AnimateAfterDelay -> LaunchAnimationTaskForFrontSprite). Data =
  // pokemon-anims.json {frontAnimId, delay}; mirror of game/pokemon_animation.ts.
  // ⚠️ 1:1: this block is OUTSIDE the `!noCry` gate in the decomp (only the CRY and
  // the 2-frame anim are in it) — the former `!noCry` gate removed the "breathing"
  // of the opponent's mon in a TRAINER battle (noCry=true because the cry comes from the ball's cry-task
  // ball): user bug 2026-06-12. Only SKIP_FRONT_ANIM (0x80, set by
  // BattleAnimateFrontSprite :6773 when HITMARKER_NO_ANIMATIONS) skips it.
  const skipFrontAnim = (panMode & 0x80) !== 0
    || ((gHitMarker & HITMARKER_NO_ANIMATIONS) !== 0
        && !(gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK)));
  if (!skipFrontAnim && species) {
    const nm2 = reverseDecompConstant(species, 'SPECIES_');
    const sid2 = s.spriteId;
    if (nm2 && sid2 !== undefined) {
      void _ensureMonMoveAnims().then((tbl) => {
        const e = tbl[nm2];
        if (!e || !e.frontAnimId) return;
        const launch = (): void => {
          const pa = (globalThis as Record<string, unknown>).__pokemonAnimation as {
            LaunchAnimationTaskForFrontSprite?: (id: number, anim: string) => void;
          } | undefined;
          pa?.LaunchAnimationTaskForFrontSprite?.(sid2, e.frontAnimId);
        };
        const rt3 = getRuntime();
        if (e.delay && rt3) {
          // 1:1 Task_AnimateAfterDelay: waits delay frames, then launches.
          const taskId = rt3.CreateTask((task: { data: number[]; taskId: number }) => {
            if (++task.data[0] >= e.delay) { launch(); rt3.DestroyTask(task.taskId); }
          }, 0);
          void taskId;
        } else {
          launch();
        }
      });
    }
  }
  // 1:1 :6816: sprite->callback = SpriteCallbackDummy_2 (end of the trigger).
  s.callback = SpriteCallbackDummy_2;
}

/** 1:1 decomp `BattleAnimateBackSprite(sprite, species)` (pokemon.c:6821):
 *  the Emerald backs = 1 frame (no anim); the movement anim = workstream
 *  pokemon_animation (doc debt, same as the front). */
function _BattleAnimateBackSprite(_sprite: BattleSprite, _species: number): void {
  // (back movement anim = pokemon_animation workstream.)
}

/** Data pokemon-anims.json (gMonFrontAnimIdsTable + sMonAnimationDelayTable
 *  extracted) — lazy module-cache fetch. */
let _monMoveAnimsCache: Record<string, { frontAnimId: string; delay: number }> | null = null;
async function _ensureMonMoveAnims(): Promise<Record<string, { frontAnimId: string; delay: number }>> {
  if (_monMoveAnimsCache) return _monMoveAnimsCache;
  try {
    const r = await fetch('/decomp/em/pokemon-anims.json');
    _monMoveAnimsCache = r.ok ? (await r.json() as Record<string, { frontAnimId: string; delay: number }>) : {};
  } catch { _monMoveAnimsCache = {}; }
  return _monMoveAnimsCache;
}

/** 1:1 decomp `bool8 HasTwoFramesAnimation(u16 species)` (pokemon.c:6843):
 *  TRUE except CASTFORM / DEOXYS / SPINDA / UNOWN (special frames). Resolution
 *  by NAME (Emerald internal ids are not contiguous). */
function _HasTwoFramesAnimation(species: number): boolean {
  const nm = reverseDecompConstant(species, 'SPECIES_');
  return nm !== 'SPECIES_CASTFORM' && nm !== 'SPECIES_DEOXYS'
      && nm !== 'SPECIES_SPINDA' && nm !== 'SPECIES_UNOWN';
}

// (_BeginNormalPaletteFade: already defined at the top of the file, identical body.)

/** 1:1 decomp `gPaletteFade.active`. */
function _isPaletteFadeActive(): boolean {
  return getRuntime()?.gPaletteFade?.active ?? false;
}

/** 1:1 decomp `Sin(index, amplitude)` (math_util.c:18) = `(gSineTable[index] * amplitude) >> 8`.
 *  gSineTable is a FUNCTION in our port (decomp-helpers). Strict 1:1 (no more Math.sin). */
function _Sin(index: number, amplitude: number): number {
  return (gSineTable(index & 0xFF) * amplitude) >> 8;
}

// `CreateInvisibleSpriteWithCallback` (util.c:119): deduplicated → imported from
// './sprite' (home = sprite layer, cf. util.ts:6). The former local copy
// `_CreateInvisibleSpriteWithCallback` (CreateSpriteAtOam path) was consolidated
// there, identically.

/** 1:1 decomp `DestroySprite(sprite)` (sprite.c): frees the gSprites slot + the OAM. */
function _DestroySprite(sprite: BattleSprite): void {
  const rt = getRuntime();
  const id = (sprite as { spriteId?: number }).spriteId;
  if (rt && typeof id === 'number') _DestroySpriteImpl(id);
  else sprite.callback = null;
}

/** 1:1 decomp `AnimSetCenterToCornerVecX(sprite)` (battle_anim_mons.c:3008+).
 *  Computes the sprite corner offset from size for OAM. */
export function AnimSetCenterToCornerVecX(_sprite: BattleSprite): void {
  // R3 debt: full size lookup via sprite.oam shape/size.
}

// ─── Sprite callbacks 1:1 strict ───────────────────────────────────────────

/** 1:1 decomp `SpriteCallbackDummy_2(sprite)` (battle_main.c:2706-2709). */
export function SpriteCallbackDummy_2(_sprite: BattleSprite): void {
  // Empty function 1:1.
}

/** 1:1 decomp `SpriteCB_WildMon(sprite)` (battle_main.c:2667-2672).
 *  Entry callback wild mon spawn: start slide-to-right + dim palette fade. */
export function SpriteCB_WildMon(sprite: BattleSprite): void {
  sprite.callback = SpriteCB_MoveWildMonToRight;
  _StartSpriteAnimIfDifferent(sprite, 0);
  // 1:1 decomp: 0x20000 = palette bit for the mon OBJ palette (= bit 17).
  // RGB(8,8,8) = the dim grey colour.
  _BeginNormalPaletteFade(0x20000, 0, 10, 10, (8 | (8 << 5) | (8 << 10)));
}

/** 1:1 decomp `SpriteCB_MoveWildMonToRight(sprite)` (battle_main.c:2674-2684). */
export function SpriteCB_MoveWildMonToRight(sprite: BattleSprite): void {
  if ((_getIntroSlideFlags() & 1) === 0) {
    sprite.x2 += 2;
    if (sprite.x2 === 0) {
      sprite.callback = SpriteCB_WildMonShowHealthbox;
    }
  }
}

/** 1:1 decomp `SpriteCB_WildMonShowHealthbox(sprite)` (battle_main.c:2686-2696). */
export function SpriteCB_WildMonShowHealthbox(sprite: BattleSprite): void {
  if (sprite.animEnded) {
    const battler = sprite.data[SPRITE_DATA_BATTLER_CB6] ?? 0;
    _StartHealthboxSlideIn(battler);
    _SetHealthboxSpriteVisible(_getHealthboxSpriteId(battler));
    sprite.callback = SpriteCB_WildMonAnimate;
    _StartSpriteAnimIfDifferent(sprite, 0);
    // Fade out dim palette (= return to normal).
    _BeginNormalPaletteFade(0x20000, 0, 10, 0, (8 | (8 << 5) | (8 << 10)));
  }
}

/** 1:1 decomp `SpriteCB_WildMonAnimate(sprite)` (battle_main.c:2698-2704). */
export function SpriteCB_WildMonAnimate(sprite: BattleSprite): void {
  if (!_isPaletteFadeActive()) {
    const species = sprite.data[SPRITE_DATA_SPECIES_CB6] ?? 0;
    _BattleAnimateFrontSprite(sprite, species, false, 1);
  }
}

/** 1:1 decomp `SpriteCB_Flicker(sprite)` (battle_main.c:2721-2736). */
export function SpriteCB_Flicker(sprite: BattleSprite): void {
  sprite.data[SPRITE_DATA_DELAY]--;
  if (sprite.data[SPRITE_DATA_DELAY] === 0) {
    sprite.data[SPRITE_DATA_DELAY] = 8;
    sprite.invisible = !sprite.invisible;
    sprite.data[SPRITE_DATA_NUM_FLICKERS]--;
    if (sprite.data[SPRITE_DATA_NUM_FLICKERS] === 0) {
      sprite.invisible = false;
      sprite.callback = SpriteCallbackDummy_2;
      sFlickerArray[0] = 0;
    }
  }
}

/** 1:1 decomp `SpriteCB_ShowAsMoveTarget(sprite)` (battle_main.c:2814-2819). */
export function SpriteCB_ShowAsMoveTarget(sprite: BattleSprite): void {
  sprite.data[3] = 8;
  sprite.data[4] = sprite.invisible ? 1 : 0;
  sprite.callback = SpriteCB_BlinkVisible;
}

/** 1:1 decomp `SpriteCB_BlinkVisible(sprite)` (battle_main.c:2821-2828). */
export function SpriteCB_BlinkVisible(sprite: BattleSprite): void {
  sprite.data[3]--;
  if (sprite.data[3] === 0) {
    sprite.invisible = !sprite.invisible;
    sprite.data[3] = 8;
  }
}

/** 1:1 decomp `SpriteCB_HideAsMoveTarget(sprite)` (battle_main.c:2830-2835). */
export function SpriteCB_HideAsMoveTarget(sprite: BattleSprite): void {
  sprite.invisible = sprite.data[4] !== 0;
  sprite.data[4] = 0;  // FALSE
  sprite.callback = SpriteCallbackDummy_2;
}

/** 1:1 decomp `SpriteCB_OpponentMonFromBall(sprite)` (battle_main.c:2837-2848). */
export function SpriteCB_OpponentMonFromBall(sprite: BattleSprite): void {
  if (sprite.affineAnimEnded) {
    if (!(gHitMarker & HITMARKER_NO_ANIMATIONS)
        || (gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK))) {
      const species = sprite.data[SPRITE_DATA_SPECIES_CB6] ?? 0;
      if (_HasTwoFramesAnimation(species)) {
        _StartSpriteAnim(sprite, 1);
      }
    }
    const species = sprite.data[SPRITE_DATA_SPECIES_CB6] ?? 0;
    _BattleAnimateFrontSprite(sprite, species, true, 1);
  }
}

/** 1:1 decomp `SpriteCB_BattleSpriteStartSlideLeft(sprite)` (battle_main.c:2851-2854). */
export function SpriteCB_BattleSpriteStartSlideLeft(sprite: BattleSprite): void {
  sprite.callback = SpriteCB_BattleSpriteSlideLeft;
}

/** 1:1 decomp `SpriteCB_BattleSpriteSlideLeft(sprite)` (battle_main.c:2856-2867). */
export function SpriteCB_BattleSpriteSlideLeft(sprite: BattleSprite): void {
  if (!(_getIntroSlideFlags() & 1)) {
    sprite.x2 -= 2;
    if (sprite.x2 === 0) {
      sprite.callback = SpriteCB_Idle;
      sprite.data[1] = 0;
    }
  }
}

/** 1:1 decomp `SpriteCB_Idle(sprite)` (battle_main.c:2874-2876). */
export function SpriteCB_Idle(_sprite: BattleSprite): void {
  // Empty function 1:1.
}

/** 1:1 decomp `SpriteCB_PlayerMonFromBall(sprite)` (battle_main.c:2987-2991). */
export function SpriteCB_PlayerMonFromBall(sprite: BattleSprite): void {
  if (sprite.affineAnimEnded) {
    const species = sprite.data[SPRITE_DATA_SPECIES_CB6] ?? 0;
    _BattleAnimateBackSprite(sprite, species);
  }
}

/** 1:1 decomp `SpriteCB_TrainerThrowObject_Main(sprite)` (battle_main.c:2993-2998). */
export function SpriteCB_TrainerThrowObject_Main(sprite: BattleSprite): void {
  AnimSetCenterToCornerVecX(sprite);
  if (sprite.animEnded) {
    sprite.callback = SpriteCB_Idle;
  }
}

/** 1:1 decomp `SpriteCB_TrainerThrowObject(sprite)` (battle_main.c:3002-3005). */
export function SpriteCB_TrainerThrowObject(sprite: BattleSprite): void {
  _StartSpriteAnim(sprite, 1);
  sprite.callback = SpriteCB_TrainerThrowObject_Main;
}

// ─── DoBounceEffect / EndBounceEffect (battle_main.c:2899-2965) ────────────

/** 1:1 decomp `DoBounceEffect(battler, which, delta, amplitude)`
 *  (battle_main.c:2899-2938). Starts the bouncing effect on the healthbox or mon. */
export function DoBounceEffect(battler: number, which: number, delta: number, amplitude: number): void {
  const hbData = _getHealthBoxData(battler);
  if (hbData) {
    if (which === BOUNCE_HEALTHBOX) {
      if (hbData.healthboxIsBouncing) return;
    } else if (which === BOUNCE_MON) {
      if (hbData.battlerIsBouncing) return;
    }
  }

  const invisibleSpriteId = CreateInvisibleSpriteWithCallback(SpriteCB_BounceEffect);
  let bouncerSpriteId: number;

  if (which === BOUNCE_HEALTHBOX) {
    bouncerSpriteId = _getHealthboxSpriteId(battler);
    if (hbData) {
      hbData.healthboxBounceSpriteId = invisibleSpriteId;
      hbData.healthboxIsBouncing = 1;
    }
    // sSinIndex = 128 (= half period).
    _setBounceData(invisibleSpriteId, SPRITE_DATA_SIN_INDEX, 128);
  } else {
    bouncerSpriteId = _getBattlerSpriteId(battler);
    if (hbData) {
      hbData.battlerBounceSpriteId = invisibleSpriteId;
      hbData.battlerIsBouncing = 1;
    }
    // sSinIndex = 192 (= -1 effective).
    _setBounceData(invisibleSpriteId, SPRITE_DATA_SIN_INDEX, 192);
  }

  _setBounceData(invisibleSpriteId, SPRITE_DATA_DELTA, delta);
  _setBounceData(invisibleSpriteId, SPRITE_DATA_AMPLITUDE, amplitude);
  _setBounceData(invisibleSpriteId, SPRITE_DATA_BOUNCER_SPRITE_ID, bouncerSpriteId);
  _setBounceData(invisibleSpriteId, SPRITE_DATA_WHICH, which);

  // Reset bouncer sprite offset.
  const rt = getRuntime();
  const bouncer = rt?.gSprites?.[bouncerSpriteId];
  if (bouncer) {
    bouncer.x2 = 0;
    bouncer.y2 = 0;
  }
}

function _setBounceData(spriteId: number, field: number, value: number): void {
  const rt = getRuntime();
  const sprite = rt?.gSprites?.[spriteId];
  if (sprite) sprite.data[field] = value;
}

/** 1:1 decomp `EndBounceEffect(battler, which)` (battle_main.c:2940-2965). */
export function EndBounceEffect(battler: number, which: number): void {
  const hbData = _getHealthBoxData(battler);
  if (!hbData) return;

  let bouncerSpriteId: number;
  const rt = getRuntime();

  if (which === BOUNCE_HEALTHBOX) {
    if (!hbData.healthboxIsBouncing) return;
    const invisibleSprite = rt?.gSprites?.[hbData.healthboxBounceSpriteId];
    bouncerSpriteId = (invisibleSprite?.data[SPRITE_DATA_BOUNCER_SPRITE_ID] ?? 0);
    if (invisibleSprite) _DestroySprite(invisibleSprite as never);
    hbData.healthboxIsBouncing = 0;
  } else {
    if (!hbData.battlerIsBouncing) return;
    const invisibleSprite = rt?.gSprites?.[hbData.battlerBounceSpriteId];
    bouncerSpriteId = (invisibleSprite?.data[SPRITE_DATA_BOUNCER_SPRITE_ID] ?? 0);
    if (invisibleSprite) _DestroySprite(invisibleSprite as never);
    hbData.battlerIsBouncing = 0;
  }

  const bouncer = rt?.gSprites?.[bouncerSpriteId];
  if (bouncer) {
    bouncer.x2 = 0;
    bouncer.y2 = 0;
  }
}

/** 1:1 decomp `SpriteCB_BounceEffect(sprite)` (battle_main.c:2967-2979). */
export function SpriteCB_BounceEffect(sprite: BattleSprite): void {
  const bouncerSpriteId = sprite.data[SPRITE_DATA_BOUNCER_SPRITE_ID];
  const index = sprite.data[SPRITE_DATA_SIN_INDEX];
  const amplitude = sprite.data[SPRITE_DATA_AMPLITUDE];

  const rt = getRuntime();
  const bouncer = rt?.gSprites?.[bouncerSpriteId];
  if (bouncer) {
    bouncer.y2 = _Sin(index, amplitude) + amplitude;
    // The healthbox = 3 sprites (MAIN + OTHER + BAR). OTHER/BAR mirror MAIN.y2 via
    // SpriteCB_HealthBoxOther/SpriteCB_HealthBar, BUT their callbacks run BEFORE this ticker
    // (ids further down) -> they copy the value of frame N-1 = the box tears 1px for 1 frame
    // on every y2 change (invisible on GBA, visible on the crisp web render; measured:
    // 3 frames desync/60). We pre-sync the linked sub-sprites HERE (OTHER=MAIN.data[7],
    // BAR=MAIN.data[5], cf CreateBattlerHealthboxSprites) -> the 3 parts share the same y2 at
    // the render frame. Strictly gated on BOUNCE_HEALTHBOX (the MON bounce = 1 sprite only).
    // (Fix 1:1-PURE = align the sprite creation order so the ticker lands on a slot
    // < healthbox as in the decomp -> structural, to do at the src/game/ migration.)
    if (sprite.data[SPRITE_DATA_WHICH] === BOUNCE_HEALTHBOX && bouncer.data) {
      const other = rt?.gSprites?.[bouncer.data[7] | 0];
      const bar = rt?.gSprites?.[bouncer.data[5] | 0];
      if (other) other.y2 = bouncer.y2;
      if (bar) bar.y2 = bouncer.y2;
    }
  }
  sprite.data[SPRITE_DATA_SIN_INDEX] = (sprite.data[SPRITE_DATA_SIN_INDEX] + sprite.data[SPRITE_DATA_DELTA]) & 0xFF;
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleSpriteCallbacks = {
  SpriteCB_WildMon, SpriteCB_MoveWildMonToRight, SpriteCB_WildMonShowHealthbox,
  SpriteCB_WildMonAnimate, SpriteCB_Flicker,
  SpriteCB_ShowAsMoveTarget, SpriteCB_BlinkVisible, SpriteCB_HideAsMoveTarget,
  SpriteCB_OpponentMonFromBall, SpriteCB_BattleSpriteStartSlideLeft,
  SpriteCB_BattleSpriteSlideLeft, SpriteCB_Idle,
  SpriteCB_PlayerMonFromBall, SpriteCB_TrainerThrowObject,
  SpriteCB_TrainerThrowObject_Main, SpriteCallbackDummy_2,
  AnimSetCenterToCornerVecX,
  DoBounceEffect, EndBounceEffect, SpriteCB_BounceEffect,
  BOUNCE_HEALTHBOX, BOUNCE_MON,
};
/**
 * battle/battle-main-functions.ts — strict 1:1 port of the battle_main.c functions
 * missing from the port (= INTRO sequence, end-turn handlers, cleanup).
 *
 * Decomp source of truth: `refs/pokeemeraude/src/battle_main.c`
 *
 * Functions ported:
 *   - BeginBattleIntroDummy (3014-3017)
 *   - BeginBattleIntro (3019-3024)
 *   - BattleStartClearSetData (3034-3150)
 *   - BattleIntroGetMonsData (3357-3378)
 *   - BattleIntroPrepareBackgroundSlide (3380-3391)
 *   - BattleIntroDrawTrainersOrMonsSprites (3393-3489)
 *   - BattleIntroDrawPartySummaryScreens (3491-3562)
 *   - BattleIntroPrintTrainerWantsToBattle (3564-3572)
 *   - BattleIntroPrintWildMonAttacked (3574-3581)
 *   - BattleIntroPrintOpponentSendsOut (3583-3608)
 *   - BattleIntroOpponent1SendsOutMonAnimation (3642-3683)
 *   - BattleIntroOpponent2SendsOutMonAnimation (3610-3640)
 *   - BattleIntroRecordMonsToDex (3685-3703)
 *   - BattleIntroPrintPlayerSendsOut (3711-3738)
 *   - BattleIntroPlayer1SendsOutMonAnimation (3776-3818)
 *   - BattleIntroPlayer2SendsOutMonAnimation (3740-3774)
 *   - TryDoEventsBeforeFirstTurn (3841-3930)
 *   - HandleEndTurn_ContinueBattle (3932-3954)
 *   - HandleEndTurn_BattleWon (4960-5016)
 *   - HandleEndTurn_BattleLost (5018-5052)
 *   - HandleEndTurn_RanFromBattle (5054-5086)
 *   - HandleEndTurn_MonFled (5088-5096)
 *   - HandleEndTurn_FinishBattle (5098-5153)
 *   - FreeResetData_ReturnToOvOrDoEvolutions (5155-5178)
 *   - TryEvolvePokemon (5180-5209)
 *   - WaitForEvoSceneToFinish (5211-5215)
 *   - ReturnFromBattleToOverworld (5217-5249)
 *
 * Dependencies:
 *   - state.ts: all the g* globals (gBattleMons, gBattleStruct, etc.)
 *   - battle-controllers.ts: BtlController_Emit* + MarkBattlerForControllerExec
 *   - util.ts: GetBattlerAtPosition, GetBattlerPosition, GET_BATTLER_SIDE, TurnValuesCleanUp, SpecialStatusesClear
 *   - constants.ts: BATTLE_TYPE_* flags
 *   - ability-battle-effects.ts: AbilityBattleEffects
 *   - item-battle-effects.ts: ItemBattleEffects
 *
 * The hardware fns (= ResetSpriteData / FreeAllWindowBuffers / etc.) are
 * imported from the engine substrate; the subsystem fns still not ported
 * (= RandomlyGivePartyPokerus / EvolutionScene) are stubbed with a warn
 * explicit + commented R3 debt. No silent stub: the signature
 * exists so the call site really calls the fn.
 */

// ═══ SECTION battle-main-functions — PHYSICALLY CONSOLIDATED (C7, 2026-06-10) ═
// 1:1 battle_main.c: COMPLETE gBattleMainFunc machine — BeginBattleIntro ·
// BattleStartClearSetData (:3199) · BattleIntro* ×14 (:3358-3905) ·
// TryDoEventsBeforeFirstTurn (:3907) · HandleEndTurn_* ×6 (:4960-5070) ·
// FreeResetData_ReturnToOvOrDoEvolutions (:5072) · ReturnFromBattleToOverworld
// (:5128) · TryEvolvePokemon (:5092) + setBattleMainFunc/gIntroSlideFlags &co.
// The old module engine/battle/battle-main-functions.ts = re-export shim.
// (Dedup: nearly all state/constants already imported [top+C2-C6];
//  TurnValuesCleanUp = LOCAL [C2]; Random/getRuntime/_stateNs/_saveBlockNs
//  [top]; MAX_BATTLERS_COUNT/PARTY_SIZE = local consts, top of file.)

import {
  gSideTimers, gWishFutureKnock, gSideStatuses, gLockedMoves,
  gAbsentBattlerFlags, gLeveledUpInBattle, gBattleResults,
  setBattlerTarget, setMoveResultFlags, setLeveledUpInBattle,
  setBattleWeather, setRandomTurnNumber, setPaydayMoney,
  setMultiHitCounter, setBattleMoveDamage,
  setAbsentBattlerFlags, setPauseCounterBattle,
  resetBattleResults,
} from './engine/battle/state';
import {
  BATTLE_TYPE_RECORDED_IS_MASTER, BATTLE_TYPE_FIRST_BATTLE,
  BATTLE_TYPE_WALLY_TUTORIAL, BATTLE_TYPE_ROAMER,
  B_SIDE_PLAYER, B_SIDE_OPPONENT,
  STATUS2_FLINCHED,
  FLEE_ITEM, FLEE_ABILITY,
} from './engine/battle/constants';
const gPalaceSelectionBattleScripts: number[] = [0, 0, 0, 0];
/** 1:1 decomp `gBattleResources->battleScriptsStack->size` + callbackStack
 *  size (local single-element array). */
const gBattleResources_battleScriptsStack_size: number[] = [0];
const gBattleResources_battleCallbackStack_size: number[] = [0];
import {
  B_POSITION_PLAYER_LEFT, B_POSITION_OPPONENT_LEFT,
  B_POSITION_PLAYER_RIGHT, B_POSITION_OPPONENT_RIGHT,
} from './engine/battle/util';
import {
  BtlController_EmitGetMonData, BtlController_EmitIntroSlide,
  BtlController_EmitIntroTrainerBallThrow, BtlController_EmitDrawTrainerPic,
  BtlController_EmitLoadMonSprite, BtlController_EmitDrawPartyStatusSummary,
  BattlePutTextOnWindow,
} from './battle_controllers';
import { MarkBattlerForControllerExec, PrepareStringBattle } from './battle_util';
import {
  AbilityBattleEffects,
  ABILITYEFFECT_SWITCH_IN_WEATHER, ABILITYEFFECT_ON_SWITCHIN,
  ABILITYEFFECT_INTIMIDATE1, ABILITYEFFECT_TRACE,
  consumeAbilityWantedScript,
} from './battle_util';
import { ItemBattleEffects, ITEMEFFECT_ON_SWITCH_IN, consumeItemWantedScript } from './battle_util';
import { DoFieldEndTurnEffects, DoBattlerEndTurnEffects, HandleWishPerishSongOnTurnEnd, HandleFaintedMonActions } from './battle_util';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import {
  OPTIONS_BATTLE_SCENE_ON, OPTIONS_BATTLE_SCENE_OFF, OPTIONS_BATTLE_STYLE_SHIFT,
} from '../include/constants/global';
import { FreeMonSpritesGfx, BeginFastPaletteFade, ResetPaletteFadeControl, LoadCompressedPalette } from '../harness/runtime/decomp-globals';
import {
  stepBattleScriptCommand, gBattleScriptContext, getBattleScriptOffset,
} from './engine/battle/script-interpreter';
import { fillBattleMonFromParty } from './engine/battle/party-storage';
import {
  B_ACTION_TRY_FINISH as _B_ACTION_TRY_FINISH_BSE,
  B_ACTION_FINISHED as _B_ACTION_FINISHED_BSE,
} from './engine/battle/constants';
import { getSpeciesInfo } from './engine/data/game-data';
import { SpeciesToNationalPokedexNum as _SpeciesToNationalPokedexNum, HandleSetPokedexFlag as _HandleSetPokedexFlag } from './pokemon';
import { GetWhoStrikesFirst as _GetWhoStrikesFirst } from './battle_ai_script_commands';
import { PlayBGM as _PlayBGM_rt } from '../harness/runtime/decomp-globals';
import {
  GetMonData, gEnemyParty as _gEnemyParty, gPlayerParty as _gPlayerParty, AdjustFriendship, SetWildMonHeldItem,
  GetAbilityBySpecies, restoreOwPartyAfterTest,
  MON_DATA_SPECIES, MON_DATA_SPECIES_OR_EGG, MON_DATA_HP, MON_DATA_STATUS, MON_DATA_NICKNAME,
} from './engine/battle/party-storage';
import { resolveDecompConstant, reverseDecompConstant } from '../harness/runtime/decomp-constants';

// Inline constants 1:1 decomp (= avoid export clutter for these specifics):
/** 1:1 decomp `ITEM_NONE` (constants/items.h) = 0. */
const ITEM_NONE = 0;
/** 1:1 decomp `HP_EMPTY_SLOT` (constants/battle.h) = 65535. */
const HP_EMPTY_SLOT = 65535;
/** 1:1 decomp `PARTY_SUMM_SKIP_DRAW_DELAY` (battle_controllers.h:10) = (1<<7) = 128. */
const PARTY_SUMM_SKIP_DRAW_DELAY = 1 << 7;
/** 1:1 decomp `B_ACTION_NONE` (constants/battle.h) = 0xFF. */
const B_ACTION_NONE = 0xFF;
/** 1:1 decomp `B_OUTCOME_LINK_BATTLE_RAN` (constants/battle.h) = 0x80. */
const B_OUTCOME_LINK_BATTLE_RAN = 0x80;
/** 1:1 decomp `B_OUTCOME_FORFEITED` (constants/battle.h) = 9. */
const B_OUTCOME_FORFEITED = 9;

/** 1:1 decomp `SpecialStatusesClear()` (battle_main.c:4894-4904). Reset
 *  gSpecialStatuses[] (= per-battler bit flags for this turn). Inline because
 *  not exported from util.ts. */
function SpecialStatusesClear(): void {
  const stateMod = _stateNs as unknown as {
    gSpecialStatuses: Array<Record<string, number>>;
  };
  for (let active = 0; active < gBattlersCount; active++) {
    const ss = stateMod.gSpecialStatuses[active];
    for (const k of Object.keys(ss) as Array<keyof typeof ss>) {
      (ss as unknown as Record<string, number>)[k] = 0;
    }
  }
}

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `REQUEST_ALL_BATTLE` (battle_controllers.h). */
const REQUEST_ALL_BATTLE = 0;

/** 1:1 decomp `B_COMM_TO_CONTROLLER` (battle_controllers.h). */
// (B_COMM_TO_CONTROLLER: declared in section C5.)

/** 1:1 decomp `MULTIUSE_STATE` index in gBattleCommunication. */
// (MULTIUSE_STATE: declared at the top of the file.)

/** 1:1 decomp `SPRITES_INIT_STATE1` index in gBattleCommunication. */
const SPRITES_INIT_STATE1 = 1;

/** 1:1 decomp `BATTLE_COMMUNICATION_ENTRIES_COUNT` (battle_script_commands.h:297) = 8.
 *  AUDIT FIX: was 16 (the gBattleCommunication clear loops ran 2× too many times). */
const BATTLE_COMMUNICATION_ENTRIES_COUNT = 8;

/** 1:1 decomp `STRINGID_INTROMSG` = 0. */
const STRINGID_INTROMSG = 0;

/** 1:1 decomp `STRINGID_INTROSENDOUT` = 1. */
const STRINGID_INTROSENDOUT = 1;

// MON_DATA_*: IMPORTED from party-storage (the source of truth for the GetMonData
// used here). ⚠️ DO NOT redeclare locally with the .h enum values
// decomp: our party-storage has a SHIFTED mapping (+2 after the ribbons,
// cf. party-storage.ts:102). The former local consts MON_DATA_HP=39 /
// MON_DATA_STATUS=37 (.h values) read the WRONG fields via GetMonData
// → hp=0 emitted for living mons → opponent party-summary balls rendered
// FAINTED at the trainer intro (user bug #1, 2026-06-12).

/** 1:1 decomp `SPECIES_NONE`. */
const SPECIES_NONE = 0;

/** 1:1 decomp `SPECIES_EGG`. */
const SPECIES_EGG = 412;

/** 1:1 decomp `gText_EmptyString3`. */
const gText_EmptyString3 = '';

/** 1:1 decomp `B_WIN_MSG` = 0. */
const B_WIN_MSG = 0;

/** 1:1 decomp `gIntroSlideFlags` (battle_main.c). Bitmask of the intro
 *  slide effects to enable. Reset to 0 by BattleStartClearSetData. */
let gIntroSlideFlags = 0;
export function setIntroSlideFlags(v: number): void { gIntroSlideFlags = v; }
export function getIntroSlideFlags(): number { return gIntroSlideFlags; }

/** 1:1 decomp `sUnusedBattlersArray[MAX_BATTLERS_COUNT]` (battle_main.c).
 *  Reset to 0 by BattleStartClearSetData. */
const sUnusedBattlersArray: number[] = [0, 0, 0, 0];

/** 1:1 decomp `gBattleMainFunc` (battle_main.c). Function pointer state
 *  machine of the battle. Our port: string identifier mapped to the lookup. */
let gBattleMainFunc: BattleMainFunc = BeginBattleIntroDummy;
export function getBattleMainFunc(): BattleMainFunc { return gBattleMainFunc; }
export function setBattleMainFunc(fn: BattleMainFunc): void { gBattleMainFunc = fn; }

/** 1:1 decomp `gMain.inBattle`. Our port: accessible global flag. */
let _gMain_inBattle = false;
export function setMainInBattle(v: boolean): void { _gMain_inBattle = v; }
export function getMainInBattle(): boolean { return _gMain_inBattle; }

/** 1:1 decomp `gMain.callback1` / `gMain.savedCallback`. */
let _gMain_callback1: (() => void) | null = null;
export function setMainCallback1(cb: (() => void) | null): void {
  _gMain_callback1 = cb;
  // 1:1 decomp `gMain.callback1 = cb`: the runtime ticks callback1() THEN
  // callback2() every frame (CallCallbacks, decomp-runtime.ts:2253). The source
  // of truth is therefore the runtime — it is what drives BattleMainCB1.
  getRuntime()?.SetMainCallback1?.(cb as never);
}
export function getMainCallback1(): (() => void) | null {
  const rt = getRuntime();
  const cb = (rt?.gMain?.callback1 as (() => void) | null | undefined);
  return cb ?? _gMain_callback1;
}

let _gMain_savedCallback: (() => void) | null = null;
export function setMainSavedCallback(cb: (() => void) | null): void { _gMain_savedCallback = cb; }
export function getMainSavedCallback(): (() => void) | null { return _gMain_savedCallback; }

let _gPreBattleCallback1: (() => void) | null = null;
export function setPreBattleCallback1(cb: (() => void) | null): void { _gPreBattleCallback1 = cb; }
export function getPreBattleCallback1(): (() => void) | null { return _gPreBattleCallback1; }

// 1:1 decomp `gCB2_AfterEvolution`: COMMON_DATA defined in evolution_scene.c
// → HOME src/evolution_scene.ts (consolidated 2026-07-02, stage 2.1). The set/get
// exported here (compat for the battle-main-functions callers) delegate to the home.
export function setCB2AfterEvolution(cb: (() => void) | null): void { SetCB2AfterEvolution_Home(cb); }
export function getCB2AfterEvolution(): (() => void) | null { return GetCB2AfterEvolution_Home(); }

/** Function pointer type for gBattleMainFunc. */
export type BattleMainFunc = () => void;

// 1:1 decomp `gBitTable[]` → consolidated on the mirror `src/game/util.ts` (single source;
// the import comes from src/game/, not battle-controllers → no cycle).
// (_gBitTable: imported in section C5.)
import { IsMonShiny } from '../include/pokemon';
// Pokérus family consolidated in the pokemon.c home. Edge battle_main→src/pokemon = one-way
// (pokemon.ts does NOT import battle_main) → zero cycle.
import { RandomlyGivePartyPokerus, PartySpreadPokerus, GetEvolutionTargetSpecies as GetEvolutionTargetSpecies_Home } from './pokemon';
// Evolution scene: HOME src/evolution_scene.ts (stage 2.1 — imports
// function-hoisted, battle_main↔evolution_scene cycle function-only, benign).
import {
  EvolutionScene as EvolutionScene_Home,
  SetCB2AfterEvolution as SetCB2AfterEvolution_Home,
  GetCB2AfterEvolution as GetCB2AfterEvolution_Home,
} from './evolution_scene';
import type { Pokemon } from './engine/battle/party-storage';

// ─── Hardware/subsystem stubs (= R3 debt documented) ──────────────────────

/** 1:1 decomp `ResetSpriteData()` (sprite.c). Port phase: reset internal
 *  sprite tracking. Our runtime handles it via the runtime.gSprites Map; here we
 *  notify the reset. */
function ResetSpriteData(): void {
  // 1:1 decomp `ResetSpriteData()` (sprite.c:294) = ResetOamRange(0,128) +
  // ResetAllSprites + ClearSpriteCopyRequests + ResetAffineAnimData +
  // FreeSpriteTileRanges. The 1:1 impl lives in game/sprite.ts (= what also calls
  // decomp-bridge.ResetSpriteData). Essential on return from battle: clear
  // OAM + tiles + sprites, otherwise the battle sprites (mon + healthbox) keep
  // their OAM entries and STILL RENDER in the OW (user-flag: sprites + palette
  // battle leaking). The OW re-spawn (ReturnToFieldFromBattleOrMenu) then re-creates
  // the OW sprites = 1:1.
  _ResetSpriteDataImpl();
}

/** 1:1 decomp `FreeAllWindowBuffers()` (window.c). Port phase: frees the
 *  GBA window buffers. Our gba-window-system engine resets implicitly
 *  on every scene swap. */
function FreeAllWindowBuffers(): void {
  // R3 debt: explicit window buffer tracker (= our AddWindow allocates
  // dynamically, no explicit free pool needed for battle
  // single instance).
}

/** 1:1 decomp `FreeBattleResources()` (battle_bg.c). Port phase: frees
 *  gBattleResources struct. Our port: no-op because gBattleStruct is static. */
function FreeBattleResources(): void {
  // R3 debt: explicit gBattleResources reset tracker. For now: no-op.
}

/** 1:1 decomp `FreeBattleSpritesData()` (battle_anim.c). */
function FreeBattleSpritesData(): void {
  // R3 debt: reset battle sprite tracking tables. Our port: no-op.
}

// Pokérus family (CheckPartyHasHadPokerus/RandomlyGivePartyPokerus/PartySpreadPokerus,
// pokemon.c:6072-6209): consolidated into the pokemon.c home (src/pokemon.ts, next to
// CheckPartyPokerus/UpdatePartyPokerusTime). Imported for the post-battle calls below.

/** 1:1 decomp `FadeOutMapMusic(speed)` (sound.c:134-141). Delegates to the
 *  FAITHFUL function of sound.ts: FadeOutBGM(speed) BUT ALSO resets the map-music state
 *  (sCurrentMapMusic=0, sNextMapMusic=0, sMapMusicState=5). The former wire only
 *  called FadeOutBGM → sCurrentMapMusic stayed = the map music → on return to the
 *  OW, Overworld_PlaySpecialMapMusic (gate `music !== GetCurrentMapMusic()`) saw
 *  the tracker still equal to the map → NO restart → post-battle SILENCE (reported
 *  twice, bug BUG 3). */
function FadeOutMapMusic(speed: number): void {
  _FadeOutMapMusic_sound(speed);
}

/** 1:1 decomp `BattleStopLowHpSound()` (battle_gfx_sfx_util.c:1124-1133): stops
 *  the looping SE_LOW_HEALTH via the real `m4aSongNumStop` (src/m4a). Debt: the
 *  `lowHpSong` flags per battler are not ported here (the native SE is cut). */
function BattleStopLowHpSound(): void {
  m4aSongNumStop(SE_LOW_HEALTH);
}

/** 1:1 decomp `UpdateRoamerHPStatus(mon)` (roamer.c). */
function UpdateRoamerHPStatus(_mon: unknown): void {
  // R3 debt: roamer (= Latias/Latios) HP/status post-battle tracker.
}

/** 1:1 decomp `SetRoamerInactive()` (roamer.c). */
function SetRoamerInactive(): void {
  // R3 debt: disable the global roamer (= post-catch).
}

/** 1:1 decomp `RecordedBattle_SetPlaybackFinished()` (recorded_battle.c). */
function RecordedBattle_SetPlaybackFinished(): void {
  // R3 debt: recorded battle playback flag. Our port does not have the
  // recorded battle system. Noop.
}

// TryPutPokemonTodayOnAir + TryPutBreakingNewsOnAir: ported 1:1 in tv.ts (transpiled)
// — dynamic anti-cycle import (battle_main is pulled in very early; tv → overworld/eom,
// DoWhiteOut pattern). Former R3-debt stubs CLEARED. The async micro-delay has no
// observable effect (the show is only read at the next TV interaction).
function TryPutPokemonTodayOnAir(): void {
  void import('./tv').then((m) => m.TryPutPokemonTodayOnAir());
}

function TryPutBreakingNewsOnAir(): void {
  void import('./tv').then((m) => m.TryPutBreakingNewsOnAir());
}

/** 1:1 decomp `BattleArena_InitPoints()` (battle_arena.c). */
function BattleArena_InitPoints(): void {
  // R3 debt: Battle Arena (= Frontier facility) points init. Our port
  // does not have the Frontier yet.
}

/** 1:1 decomp `StopCryAndClearCrySongs()` (pokemon_sound.c). */
function StopCryAndClearCrySongs(): void {
  // R3 debt: stop pokemon cry SE + cleanup queue.
}

/** 1:1 decomp `gBattleResources->battleCallbackStack->function[]` (battle.h).
 *  Stack of the gBattleMainFunc saved by BattleScriptExecute (scripts
 *  nested: GiveExp, HandleFaintedMon, …). */
const gBattleCallbackStack: BattleMainFunc[] = [];

/** 1:1 decomp `RunBattleScriptCommands_PopCallbacksStack()` (battle_main.c:5251).
 *  IF gCurrentActionFuncId == TRY_FINISH/FINISHED (= the nested script has finished
 *  via end2/end → set this funcId) → pop the callback stack → restores
 *  gBattleMainFunc. OTHERWISE → step ONE command of the script (gated execFlags),
 *  exactly like HandleAction_RunBattleScript. */
export function RunBattleScriptCommands_PopCallbacksStack(): void {
  if (_stateNs.gCurrentActionFuncId === _B_ACTION_TRY_FINISH_BSE
      || _stateNs.gCurrentActionFuncId === _B_ACTION_FINISHED_BSE) {
    const fn = gBattleCallbackStack.pop();
    if (fn) gBattleMainFunc = fn;
  } else if (gBattleScriptContext.scriptPtr < 0 && gBattleCallbackStack.length > 0) {
    // 1:1 decomp `Cmd_end3` (battle_script_commands.c): pops the callback stack.
    // A script launched via BattleScriptExecute that ends with `end3` sets scriptPtr=-1
    // WITHOUT setting TRY_FINISH (unlike end/end2, which go through the branch above)
    // → we pop here. Needed for the switch-in abilities (BattleScript_IntimidateActivatesEnd3
    // & co.) launched from TryDoEventsBeforeFirstTurn. Targeted: only triggers when
    // gBattleMainFunc IS PopCallbacksStack (= script in progress) and the script has just finished.
    const fn = gBattleCallbackStack.pop();
    if (fn) gBattleMainFunc = fn;
  } else if (gBattleControllerExecFlags === 0) {
    stepBattleScriptCommand(gBattleScriptContext);
  }
}

/** 1:1 decomp `BattleScriptExecute(bsPtr)` (battle_util.c:3184). Starts a
 *  NESTED battle script: sets the scriptPtr on the persistent ctx, pushes the
 *  current gBattleMainFunc, switches gBattleMainFunc to
 *  RunBattleScriptCommands_PopCallbacksStack + gCurrentActionFuncId=0 (= execution
 *  mode). The script ends with `end2` (gCurrentActionFuncId=TRY_FINISH) →
 *  PopCallbacksStack pops → gBattleMainFunc restored. Takes a LABEL (our
 *  port resolves label→bytecode offset). */
function BattleScriptExecute(scriptLabel: string): void {
  const off = getBattleScriptOffset(scriptLabel);
  if (off < 0) {
    console.warn(`[battle-main-functions] BattleScriptExecute: label '${scriptLabel}' not found`);
    return;
  }
  gBattleScriptContext.scriptPtr = off;
  gBattleScriptContext.scriptPtrStack.length = 0;
  gBattleCallbackStack.push(gBattleMainFunc);
  gBattleMainFunc = RunBattleScriptCommands_PopCallbacksStack;
  setCurrentActionFuncId(0);
}

/** 1:1 decomp `RunBattleScriptCommands()` (battle_main.c:5266-5271): steps the
 *  current script as long as no controller is active. Set by
 *  BattleScriptPushCursorAndCallback (end-turn ability/item scripts).
 *  scriptPtr<0 branch: same documented compromise as PopCallbacksStack — our
 *  Cmd_end3 does not pop the callback stack itself (the decomp Cmd_end3 does) →
 *  we restore cursor + mainFunc here when the nested script has just finished. */
export function RunBattleScriptCommands(): void {
  if (gBattleScriptContext.scriptPtr < 0 && gBattleCallbackStack.length > 0) {
    const savedCursor = gBattleScriptContext.scriptPtrStack.pop();
    if (savedCursor !== undefined) gBattleScriptContext.scriptPtr = savedCursor;
    const fn = gBattleCallbackStack.pop();
    if (fn) gBattleMainFunc = fn;
    return;
  }
  if (gBattleControllerExecFlags === 0) {
    stepBattleScriptCommand(gBattleScriptContext);
  }
}

/** 1:1 decomp `BattleScriptPushCursorAndCallback(BS_ptr)` (battle_util.c:3192-3198):
 *  BattleScriptPushCursor (pushes the cursor of the current script) + pushes gBattleMainFunc
 *  → runs the given script under RunBattleScriptCommands (without touching
 *  gCurrentActionFuncId, unlike BattleScriptExecute). Decomp: called INTERNALLY
 *  by AbilityBattleEffects/ItemBattleEffects for the end-turn scripts
 *  (Speed Boost, Shed Skin…). Our AbilityBattleEffects still delegates the
 *  launch to the caller via consumeAbilityWantedScript → BattleScriptExecute
 *  (alignment debt); this port makes the 1:1 target available. */
export function BattleScriptPushCursorAndCallback(scriptLabel: string): void {
  const off = getBattleScriptOffset(scriptLabel);
  if (off < 0) {
    console.warn(`[battle_main] BattleScriptPushCursorAndCallback: label '${scriptLabel}' not found`);
    return;
  }
  gBattleScriptContext.scriptPtrStack.push(gBattleScriptContext.scriptPtr);
  gBattleScriptContext.scriptPtr = off;
  gBattleCallbackStack.push(gBattleMainFunc);
  gBattleMainFunc = RunBattleScriptCommands;
}

/** 1:1 decomp `BattleScript_*` pointers. R3 debt: script bytecode entries
 *  for specific outcomes. */
const BattleScript_LinkBattleWonOrLost = {} as unknown;
const BattleScript_FrontierTrainerBattleWon = {} as unknown;
const BattleScript_LocalTrainerBattleWon = {} as unknown;
const BattleScript_FrontierLinkBattleLost = {} as unknown;
const BattleScript_PrintPlayerForfeitedLinkBattle = {} as unknown;
const BattleScript_LocalBattleLost = {} as unknown;
const BattleScript_PrintPlayerForfeited = {} as unknown;
const BattleScript_GotAwaySafely = {} as unknown;
const BattleScript_SmokeBallEscape = {} as unknown;
const BattleScript_RanAwayUsingMonAbility = {} as unknown;
const BattleScript_PayDayMoneyAndPickUpItems = {} as unknown;
const BattleScript_WildMonFled = {} as unknown;
const BattleScript_ArenaTurnBeginning = {} as unknown;
// (BattleScript_FocusPunchSetUp: declared in section C4.)

let gBattlescriptCurrInstr: unknown = null;

// IsMonShiny: consolidated into the pokemon.c home (src/pokemon.ts, next to
// IsShinyOtIdPersonality); imported via the include/pokemon re-export (see header).

/** 1:1 decomp `SpeciesToNationalPokedexNum(species)` (pokedex.c).
 *  Wired directly to ui/pokedex-flags.ts (= existing 1:1 port). */
function SpeciesToNationalPokedexNum(species: number): number {
  return _SpeciesToNationalPokedexNum(species);
}

/** 1:1 decomp `HandleSetPokedexFlag(nationalDexNum, caseId, personality)`.
 *  Wired directly to ui/pokedex-flags.ts (= existing 1:1 port). */
function HandleSetPokedexFlag(nationalDexNum: number, caseId: number, personality: number): void {
  _HandleSetPokedexFlag(nationalDexNum, caseId, personality);
}

// 1:1 decomp `GetAbilityBySpecies`: imported from party-storage.ts (version
// canonical, resolves abilities string→id via resolveDecompConstant). The copy
// here treated `info.abilities` as number[] (= bug: they are
// 'ABILITY_X' strings).

/** 1:1 decomp `gBattleBufferB[gActiveBattler][4 + i]` (battle_controllers.c).
 *  Buffer filled by BtlController_EmitGetMonData REQUEST_ALL_BATTLE.
 *  Our port reads gPlayerParty[partyIdx] / gEnemyParty[partyIdx] directly.
 *  This function simulates the buffer in case the wire is not yet complete. */
function _readBattleMonFromBuffer(battler: number): void {
  // 1:1-observable: the decomp deserialises gBattleBufferB (struct BattlePokemon
  // serialised by the controller in response to EmitGetMonData REQUEST_ALL_BATTLE)
  // → gBattleMons[gActiveBattler] (battle_main.c:3414-3416). The controller read
  // party[gBattlerPartyIndexes[battler]] from the RIGHT side (gPlayerParty for the player side,
  // gEnemyParty for the opponent side). In LOCAL single-player the IPC buffer is a stub → we
  // fill gBattleMons[battler] DIRECTLY from THIS party mapping (SAME source
  // + SAME index as the decomp), for THIS battler only — not only 0/1: in
  // double (gBattlersCount=4) battlers 2/3 must also be populated, otherwise
  // gBattleMons[2/3].species=0 → GetAbilityBySpecies reads gSpeciesInfo[SPECIES_NONE]
  // .abilities (undefined) → crash in BattleMainCB1 (endless roll of trainers).
  // gBattlerPartyIndexes is set 1:1 by SetBattlePartyIds (InitBattleControllers,
  // CB2_HandleStartBattle case 15) BEFORE this state — for a standard double:
  // [0]=0,[1]=0 (left mons), [2]=1,[3]=1 (right mons). The derivation
  // types/ability/stat-stages that follows the call (BattleIntro state) finalises it.
  const stateMod = _stateNs as unknown as { gBattlerPartyIndexes: number[] };
  const partyIdx = stateMod.gBattlerPartyIndexes[battler] ?? 0;
  const partySource = GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER ? 'player' : 'enemy';
  fillBattleMonFromParty(battler, partySource, partyIdx);
}

/** 1:1 decomp `ResetSentPokesToOpponentValue()` (battle_util.c:900-913). */
function ResetSentPokesToOpponentValue(): void {
  // 1:1 decomp: clear [0..1] THEN mark the player's sent-out mons (bits = OR of
  // gBitTable[gBattlerPartyIndexes[i]] on the player side) onto the opponent flank. The 2nd part
  // WAS MISSING → gSentPokesToOpponent stayed 0 → Cmd_getexp reads sentInPokes=0 → 0 EXP
  // → no level-up → no move learning. (Root of the "KO without EXP" boot path.)
  const stateMod = _stateNs as unknown as { gSentPokesToOpponent: number[]; gBattlersCount: number; gBattlerPartyIndexes: number[] };
  stateMod.gSentPokesToOpponent[0] = 0;
  stateMod.gSentPokesToOpponent[1] = 0;
  let bits = 0;
  for (let i = 0; i < stateMod.gBattlersCount; i += 2)
    bits |= _gBitTable[stateMod.gBattlerPartyIndexes[i]];
  for (let i = 1; i < stateMod.gBattlersCount; i += 2)
    stateMod.gSentPokesToOpponent[(i & 2 /* BIT_FLANK */) >> 1] = bits;
}

/** 1:1 decomp `GetEvolutionTargetSpecies(mon, evoMode, evolutionItem)` — real impl
 *  in the pokemon.ts HOME (pokemon.c:5490). NB authentic decomp quirk: TryEvolvePokemon
 *  (battle_main.c:5196) passes `levelUpBits` as the 3rd arg — ignored in EVO_MODE_NORMAL. */
function GetEvolutionTargetSpecies(mon: unknown, evoMode: number, evolutionItem: number): number {
  return GetEvolutionTargetSpecies_Home(mon as Parameters<typeof GetEvolutionTargetSpecies_Home>[0], evoMode, evolutionItem);
}

/** 1:1 decomp `EvolutionScene(mon, species, canStopEvo, partyId)` — REAL impl
 *  in the evolution_scene.ts home (full scene, stage 2.1 step 4). */
function EvolutionScene(mon: unknown, species: number, canStopEvo: boolean, partyId: number): void {
  EvolutionScene_Home(mon as Parameters<typeof EvolutionScene_Home>[0], species, canStopEvo, partyId);
}

/** 1:1 decomp `gSpeciesInfo[species].catchRate`. */
function _getSpeciesCatchRate(species: number): number {
  // 1:1 decomp `gSpeciesInfo[species].catchRate`. getSpeciesInfo is keyed by
  // enum string → goes through reverseDecompConstant (id→'SPECIES_X'), as
  // party-storage. species 0 / unknown → 0 (= gSpeciesInfo[SPECIES_NONE]).
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_');
  const info = speciesEnum ? getSpeciesInfo(speciesEnum) : undefined;
  return info?.catchRate ?? 0;
}

// (BattleMainCB2: real version at the top of the file — historical stub removed.)

/** 1:1 decomp `SetMainCallback2(cb)`: sets the runtime's gMain.callback2 (= the runtime
 *  calls it every frame). BEFORE: STUB (`void cb`) → set NOTHING → the ONLY
 *  use, `ReturnFromBattleToOverworld` (end of battle, path L), could not
 *  hand control back to the overworld callback → the battle loop (_BattleMainCB2) stayed =
 *  FREEZE at the end of battle, no return to OW (reported by user). Wired like the other
 *  modules (battle-cb2/init `_SetMainCallback2`). Path V uses battle-flow (not
 *  ReturnFromBattleToOverworld) → no regression. */
function SetMainCallback2(cb: (() => void) | null): void {
  getRuntime()?.SetMainCallback2?.(cb as never);
}

/** 1:1 decomp `gTrainers[id].trainerClass` (trainers data). Reads the __gTrainers mirror
 *  (battle-trainer-data-bridge, class resolved string→id), like _getTrainerClassBgm.
 *  Feeds the local victory-BGM switch (battle_main.c:4996). 0 (=TRAINER_CLASS_PKMN_TRAINER_1)
 *  if the bridge is not loaded yet. */
function _getTrainerClass(trainerId: number): number {
  return (globalThis as { __gTrainers?: Record<number, { trainerClass?: number }> })
    .__gTrainers?.[trainerId]?.trainerClass ?? 0;
}

/** 1:1 decomp `gTrainerBattleOpponent_A`. */
function _getTrainerBattleOpponentA(): number {
  const stateMod = _stateNs as unknown as { gTrainerBattleOpponent_A?: number };
  return stateMod.gTrainerBattleOpponent_A ?? 0;
}

/** 1:1 decomp `PlayBGM(songId)` (sound.c). Wired to the existing decomp-globals. */
function PlayBGM(songId: number): void {
  _PlayBGM_rt(songId);
}

/** 1:1 decomp `PREPARE_MON_NICK_BUFFER(buffer, battler, partyIdx)` macro. */
function PREPARE_MON_NICK_BUFFER(_buffer: number[], _battler: number, _partyIdx: number): void {
  // R3 debt: text_buffers helper. For now: noop.
}

/** 1:1 decomp `GetBattleSceneInRecordedBattle()` (recorded_battle.c). */
function GetBattleSceneInRecordedBattle(): boolean {
  return false; // No recorded battles in our port.
}

/** 1:1 decomp `GetWhoStrikesFirst(b1, b2, ignoreChosen)` (battle_main.c:4595).
 *  Wired directly to ai/ai-script-commands.ts (= existing 1:1 port). */
function GetWhoStrikesFirst(b1: number, b2: number, ignoreChosen: boolean): number {
  return _GetWhoStrikesFirst(b1, b2, ignoreChosen);
}

// (SwapTurnOrder: consolidated in section C3, identical body.)

/** 1:1 decomp `TryClearRageStatuses()` (battle_util.c). */
function TryClearRageStatuses(): void {
  // Wired to util.ts if it exists. Otherwise R3 debt.
}

/** Setup for BattleMainFunc callbacks. The decomp state machine uses
 *  function pointers; our port uses direct JS refs. */

// ─── BeginBattleIntroDummy + BeginBattleIntro ──────────────────────────────

/** 1:1 decomp `BeginBattleIntroDummy()` (battle_main.c:3014-3017). */
export function BeginBattleIntroDummy(): void {
  // Empty function 1:1.
}

/** 1:1 decomp `BeginBattleIntro()` (battle_main.c:3019-3024). */
export function BeginBattleIntro(): void {
  BattleStartClearSetData();
  gBattleCommunication[1] = 0;
  gBattleMainFunc = BattleIntroGetMonsData;
}

// ─── BattleStartClearSetData (3034-3150) ───────────────────────────────────

/** 1:1 decomp `BattleStartClearSetData()` (battle_main.c:3034-3150).
 *  Resets ALL battle globals at the start of the battle. */
export function BattleStartClearSetData(): void {
  TurnValuesCleanUp(false);
  SpecialStatusesClear();

  for (let i = 0; i < MAX_BATTLERS_COUNT; i++) {
    gStatuses3[i] = 0;

    // 1:1 decomp lines 3047-3049: clear gDisableStructs[i] entirely.
    const ds = gDisableStructs[i];
    for (const k of Object.keys(ds) as Array<keyof typeof ds>) {
      (ds as unknown as Record<string, number>)[k] = 0;
    }

    gDisableStructs[i].isFirstTurn = 2;
    sUnusedBattlersArray[i] = 0;
    gLastMoves[i] = MOVE_NONE;
    gLastLandedMoves[i] = MOVE_NONE;
    gLastHitByType[i] = 0;
    gLastResultingMoves[i] = MOVE_NONE;
    gLastHitBy[i] = 0xFF;
    gLockedMoves[i] = MOVE_NONE;
    gLastPrintedMoves[i] = MOVE_NONE;
    gBattleResourcesFlags[i] = 0;
    gPalaceSelectionBattleScripts[i] = 0;
  }

  // 1:1 decomp lines 3064-3071: clear gSideStatuses + gSideTimers per side.
  for (let i = 0; i < 2; i++) {
    gSideStatuses[i] = 0;
    const st = gSideTimers[i];
    for (const k of Object.keys(st) as Array<keyof typeof st>) {
      (st as unknown as Record<string, number>)[k] = 0;
    }
  }

  setBattlerAttacker(0);
  setBattlerTarget(0);
  setBattleWeather(0);

  // 1:1 decomp lines 3077-3079: clear gWishFutureKnock entirely.
  for (const k of Object.keys(gWishFutureKnock) as Array<keyof typeof gWishFutureKnock>) {
    const v = (gWishFutureKnock as unknown as Record<string, unknown>)[k];
    if (Array.isArray(v)) {
      for (let j = 0; j < v.length; j++) (v as number[])[j] = 0;
    } else {
      (gWishFutureKnock as unknown as Record<string, number>)[k] = 0;
    }
  }

  setHitMarker(0);

  // 1:1 decomp lines 3083-3091: HITMARKER_NO_ANIMATIONS if battleSceneOff.
  if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
    // 1:1 battle_main.c:3085 `optionsBattleSceneOff == TRUE` — the save stores
    // 0/1 NUMERIC (boot-mode): `=== true` NEVER matched -> the option
    // "BATTLE SCENE: OFF" was ignored (slice B goal 2026-06-11).
    if (!(gBattleTypeFlags & BATTLE_TYPE_LINK) && !!gSaveBlock2Ptr.optionsBattleSceneOff) {
      setHitMarker(gHitMarker | HITMARKER_NO_ANIMATIONS);
    }
  } else if (!(gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK))
             && GetBattleSceneInRecordedBattle()) {
    setHitMarker(gHitMarker | HITMARKER_NO_ANIMATIONS);
  }

  gBattleScripting.battleStyle = gSaveBlock2Ptr.optionsBattleStyle ?? 0;

  setMultiHitCounter(0);
  setBattleOutcome(0);
  setBattleControllerExecFlags(0);
  setPaydayMoney(0);

  // 1:1 decomp lines 3099-3100: reset script stacks.
  gBattleResources_battleScriptsStack_size[0] = 0;
  gBattleResources_battleCallbackStack_size[0] = 0;

  for (let i = 0; i < BATTLE_COMMUNICATION_ENTRIES_COUNT; i++) {
    gBattleCommunication[i] = 0;
  }

  setPauseCounterBattle(0);
  setBattleMoveDamage(0);
  gIntroSlideFlags = 0;
  gBattleScripting.animTurn = 0;
  gBattleScripting.animTargetsHit = 0;
  setLeveledUpInBattle(0);
  setAbsentBattlerFlags(0);

  gBattleStruct.runTries = 0;
  gBattleStruct.safariGoNearCounter = 0;
  gBattleStruct.safariPkblThrowCounter = 0;

  // 1:1 decomp line 3115: safariCatchFactor = catchRate * 100 / 1275.
  const enemySpecies = GetMonData(_getEnemyParty()[0] as never, MON_DATA_SPECIES) as number;
  const catchRate = _getSpeciesCatchRate(enemySpecies);
  gBattleStruct.safariCatchFactor = Math.floor(catchRate * 100 / 1275);

  gBattleStruct.safariEscapeFactor = 3;
  gBattleStruct.wildVictorySong = 0;
  gBattleStruct.moneyMultiplier = 1;

  for (let i = 0; i < 8; i++) {
    gBattleStruct.lastTakenMove[i] = MOVE_NONE;
    gBattleStruct.usedHeldItems[i] = ITEM_NONE;
    gBattleStruct.choicedMove[i] = MOVE_NONE;
    gBattleStruct.changedItems[i] = ITEM_NONE;
    gBattleStruct.lastTakenMoveFrom[i + 0 * 8] = 0;
    gBattleStruct.lastTakenMoveFrom[i + 1 * 8] = 0;
    gBattleStruct.lastTakenMoveFrom[i + 2 * 8] = 0;
    gBattleStruct.lastTakenMoveFrom[i + 3 * 8] = 0;
  }

  for (let i = 0; i < MAX_BATTLERS_COUNT; i++) {
    gBattleStruct.AI_monToSwitchIntoId[i] = PARTY_SIZE;
  }

  gBattleStruct.givenExpMons = 0;
  gBattleStruct.palaceFlags = 0;

  setRandomTurnNumber(Random() & 0xFFFF);

  // 1:1 decomp lines 3142-3144: clear gBattleResults entirely.
  resetBattleResults();

  gBattleResults.shinyWildMon = IsMonShiny(_getEnemyParty()[0] as Pokemon);

  gBattleStruct.arenaLostPlayerMons = 0;
  gBattleStruct.arenaLostOpponentMons = 0;
}

/** Helper: accesses gPlayerParty / gEnemyParty via gSaveBlock1Ptr. */
function _getPlayerParty(): unknown[] {
  // 1:1 decomp `gPlayerParty` (EWRAM, = party-storage) — NOT gSaveBlock1Ptr.playerParty:
  // in battle the decomp source of truth is gPlayerParty (the save is copied there at
  // entry). Reading the save here gave hp=0 in the harness → party-summary balls GREYED
  // (fainted tile +3) for living mons (A/B 2026-06-09). Symmetric with _getEnemyParty.
  return _gPlayerParty as unknown[];
}

function _getEnemyParty(): unknown[] {
  // 1:1 decomp `gEnemyParty`: lives in party-storage.ts (array of PARTY_SIZE
  // valid mons), NOT in state.ts (the former require('./state').gEnemyParty
  // returned undefined → crash as soon as the decomp path reads gEnemyParty[0]).
  return _gEnemyParty;
}

// ─── BattleIntroGetMonsData (3357) ─────────────────────────────────────────

/** 1:1 decomp `BattleIntroGetMonsData()` (battle_main.c:3357-3378). */
export function BattleIntroGetMonsData(): void {
  switch (gBattleCommunication[MULTIUSE_STATE]) {
    case 0:
      setActiveBattler(gBattleCommunication[1]);
      BtlController_EmitGetMonData(B_COMM_TO_CONTROLLER, REQUEST_ALL_BATTLE, 0);
      MarkBattlerForControllerExec(gActiveBattler);
      gBattleCommunication[MULTIUSE_STATE]++;
      break;
    case 1:
      if (gBattleControllerExecFlags === 0) {
        gBattleCommunication[1]++;
        if (gBattleCommunication[1] === gBattlersCount) {
          gBattleMainFunc = BattleIntroPrepareBackgroundSlide;
        } else {
          gBattleCommunication[MULTIUSE_STATE] = 0;
        }
      }
      break;
  }
}

// ─── BattleIntroPrepareBackgroundSlide (3380) ──────────────────────────────

/** 1:1 decomp `BattleIntroPrepareBackgroundSlide()` (battle_main.c:3380-3391). */
export function BattleIntroPrepareBackgroundSlide(): void {
  if (gBattleControllerExecFlags === 0) {
    setActiveBattler(GetBattlerAtPosition(0));
    // 1:1 decomp: BtlController_EmitIntroSlide(buf, gBattleEnvironment).
    const stateMod = _stateNs as unknown as { gBattleEnvironment?: number };
    BtlController_EmitIntroSlide(B_COMM_TO_CONTROLLER, stateMod.gBattleEnvironment ?? 0);
    MarkBattlerForControllerExec(gActiveBattler);
    gBattleMainFunc = BattleIntroDrawTrainersOrMonsSprites;
    gBattleCommunication[MULTIUSE_STATE] = 0;
    gBattleCommunication[SPRITES_INIT_STATE1] = 0;
  }
}

// ─── BattleIntroDrawTrainersOrMonsSprites (3393) ───────────────────────────

/** 1:1 decomp `BattleIntroDrawTrainersOrMonsSprites()` (battle_main.c:3393-3489). */
export function BattleIntroDrawTrainersOrMonsSprites(): void {
  if (gBattleControllerExecFlags) return;

  for (let active = 0; active < gBattlersCount; active++) {
    setActiveBattler(active);

    if ((gBattleTypeFlags & BATTLE_TYPE_SAFARI)
        && GET_BATTLER_SIDE(active) === B_SIDE_PLAYER) {
      // 1:1 decomp lines 3403-3409: clear gBattleMons[active] entirely
      // (= the safari player does not receive its mon; start-up generates it).
      const mon = gBattleMons[active];
      for (const k of Object.keys(mon) as Array<keyof typeof mon>) {
        const v = (mon as unknown as Record<string, unknown>)[k];
        if (typeof v === 'number') {
          (mon as unknown as Record<string, number>)[k] = 0;
        } else if (Array.isArray(v)) {
          for (let j = 0; j < (v as number[]).length; j++) (v as number[])[j] = 0;
        } else if (typeof v === 'string') {
          (mon as unknown as Record<string, string>)[k] = '';
        }
      }
    } else {
      // 1:1 decomp lines 3414-3426: copy from gBattleBufferB[4..4+sizeof(BattlePokemon)]
      // into gBattleMons[active]. Our port: already done by fillActiveBattleMonsForBattleStart.
      _readBattleMonFromBuffer(active);

      // 1:1 decomp: type1/type2 = gSpeciesInfo[species].types[0/1]; ability =
      // GetAbilityBySpecies. getSpeciesInfo keyed by enum + types = 'TYPE_X'
      // strings → reverse/resolve (= SAME derivation as party-storage:837-844).
      const speciesEnum = reverseDecompConstant(gBattleMons[active].species, 'SPECIES_');
      const info = speciesEnum ? getSpeciesInfo(speciesEnum) : undefined;
      if (info?.types) {
        const t1 = resolveDecompConstant(info.types[0] ?? '');
        const t2 = resolveDecompConstant(info.types[1] ?? info.types[0] ?? '');
        gBattleMons[active].type1 = typeof t1 === 'number' ? t1 : 0;
        gBattleMons[active].type2 = typeof t2 === 'number' ? t2 : 0;
      }
      gBattleMons[active].ability = GetAbilityBySpecies(
        gBattleMons[active].species, gBattleMons[active].abilityNum,
      );

      // 1:1 decomp lines 3421-3422: hpOnSwitchout[side] = current hp.
      const side = GET_BATTLER_SIDE(active);
      gBattleStruct.hpOnSwitchout[side] = gBattleMons[active].hp;

      for (let i = 0; i < NUM_BATTLE_STATS; i++) {
        gBattleMons[active].statStages[i] = DEFAULT_STAT_STAGE;
      }
      gBattleMons[active].status2 = 0;
    }

    // 1:1 decomp lines 3428-3432: player draw trainer pic.
    if (GetBattlerPosition(active) === B_POSITION_PLAYER_LEFT) {
      BtlController_EmitDrawTrainerPic(B_COMM_TO_CONTROLLER);
      MarkBattlerForControllerExec(active);
    }

    if (gBattleTypeFlags & BATTLE_TYPE_TRAINER) {
      // 1:1 decomp lines 3436-3440: opponent draw trainer pic.
      if (GetBattlerPosition(active) === B_POSITION_OPPONENT_LEFT) {
        BtlController_EmitDrawTrainerPic(B_COMM_TO_CONTROLLER);
        MarkBattlerForControllerExec(active);
      }
      // 1:1 decomp lines 3441-3449: pokedex flag SEEN for mon vs trainer.
      if (GET_BATTLER_SIDE(active) === B_SIDE_OPPONENT
          && !(gBattleTypeFlags & (BATTLE_TYPE_EREADER_TRAINER
                                   | BATTLE_TYPE_FRONTIER
                                   | BATTLE_TYPE_LINK
                                   | BATTLE_TYPE_RECORDED_LINK
                                   | BATTLE_TYPE_TRAINER_HILL))) {
        HandleSetPokedexFlag(
          SpeciesToNationalPokedexNum(gBattleMons[active].species),
          2 /* FLAG_SET_SEEN */, gBattleMons[active].personality,
        );
      }
    } else {
      // 1:1 decomp lines 3453-3467: wild → loadMonSprite + pokedex flag.
      if (GET_BATTLER_SIDE(active) === B_SIDE_OPPONENT) {
        if (!(gBattleTypeFlags & (BATTLE_TYPE_EREADER_TRAINER
                                  | BATTLE_TYPE_FRONTIER
                                  | BATTLE_TYPE_LINK
                                  | BATTLE_TYPE_RECORDED_LINK
                                  | BATTLE_TYPE_TRAINER_HILL))) {
          HandleSetPokedexFlag(
            SpeciesToNationalPokedexNum(gBattleMons[active].species),
            2 /* FLAG_SET_SEEN */, gBattleMons[active].personality,
          );
        }
        BtlController_EmitLoadMonSprite(B_COMM_TO_CONTROLLER);
        MarkBattlerForControllerExec(active);
        const enemyParty = _getEnemyParty();
        const stateMod = _stateNs as unknown as { gBattlerPartyIndexes: number[] };
        const partyIdx = stateMod.gBattlerPartyIndexes[active] ?? 0;
        gBattleResults.lastOpponentSpecies = GetMonData(
          enemyParty[partyIdx] as never, MON_DATA_SPECIES,
        ) as number;
      }
    }

    // 1:1 decomp lines 3469-3477: double battle (= multi) draw trainer pic right slot.
    if (gBattleTypeFlags & BATTLE_TYPE_MULTI) {
      if (GetBattlerPosition(active) === B_POSITION_PLAYER_RIGHT
          || GetBattlerPosition(active) === B_POSITION_OPPONENT_RIGHT) {
        BtlController_EmitDrawTrainerPic(B_COMM_TO_CONTROLLER);
        MarkBattlerForControllerExec(active);
      }
    }

    // 1:1 decomp lines 3479-3483: two opponents (= 2v1) right slot trainer pic.
    if (gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS
        && GetBattlerPosition(active) === B_POSITION_OPPONENT_RIGHT) {
      BtlController_EmitDrawTrainerPic(B_COMM_TO_CONTROLLER);
      MarkBattlerForControllerExec(active);
    }

    if (gBattleTypeFlags & BATTLE_TYPE_ARENA) {
      BattleArena_InitPoints();
    }
  }

  gBattleMainFunc = BattleIntroDrawPartySummaryScreens;
}

// ─── BattleIntroDrawPartySummaryScreens (3491) ─────────────────────────────

/** 1:1 decomp `BattleIntroDrawPartySummaryScreens()` (battle_main.c:3491-3562).
 *  Draws the 6-mons summary side panels (= trainer battle only).
 *  Wild battle: visible no-op, but the hpStatus struct is set up anyway
 *  (= strict 1:1; the decomp comments "no point in having dead code"). */
export function BattleIntroDrawPartySummaryScreens(): void {
  if (gBattleControllerExecFlags) return;

  interface HpAndStatus { hp: number; status: number; }
  const hpStatus: HpAndStatus[] = new Array(PARTY_SIZE).fill(null).map(() => ({ hp: 0, status: 0 }));

  const enemyParty = _getEnemyParty();
  const playerParty = _getPlayerParty();

  if (gBattleTypeFlags & BATTLE_TYPE_TRAINER) {
    // 1:1 decomp lines 3501-3514: enemy party hpStatus.
    for (let i = 0; i < PARTY_SIZE; i++) {
      const enemyMon = enemyParty[i];
      const species = enemyMon ? GetMonData(enemyMon as never, MON_DATA_SPECIES_OR_EGG) as number : SPECIES_NONE;
      if (species === SPECIES_NONE || species === SPECIES_EGG) {
        hpStatus[i].hp = HP_EMPTY_SLOT;
        hpStatus[i].status = 0;
      } else {
        hpStatus[i].hp = GetMonData(enemyMon as never, MON_DATA_HP) as number;
        hpStatus[i].status = GetMonData(enemyMon as never, MON_DATA_STATUS) as number;
      }
    }
    setActiveBattler(GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT));
    BtlController_EmitDrawPartyStatusSummary(B_COMM_TO_CONTROLLER, hpStatus, PARTY_SUMM_SKIP_DRAW_DELAY);
    MarkBattlerForControllerExec(gActiveBattler);

    // 1:1 decomp lines 3519-3535: player party hpStatus.
    for (let i = 0; i < PARTY_SIZE; i++) {
      const playerMon = playerParty[i];
      const species = playerMon ? GetMonData(playerMon as never, MON_DATA_SPECIES_OR_EGG) as number : SPECIES_NONE;
      if (species === SPECIES_NONE || species === SPECIES_EGG) {
        hpStatus[i].hp = HP_EMPTY_SLOT;
        hpStatus[i].status = 0;
      } else {
        hpStatus[i].hp = GetMonData(playerMon as never, MON_DATA_HP) as number;
        hpStatus[i].status = GetMonData(playerMon as never, MON_DATA_STATUS) as number;
      }
    }
    setActiveBattler(GetBattlerAtPosition(B_POSITION_PLAYER_LEFT));
    BtlController_EmitDrawPartyStatusSummary(B_COMM_TO_CONTROLLER, hpStatus, PARTY_SUMM_SKIP_DRAW_DELAY);
    MarkBattlerForControllerExec(gActiveBattler);

    gBattleMainFunc = BattleIntroPrintTrainerWantsToBattle;
  } else {
    // 1:1 decomp lines 3540-3560: wild → fill hpStatus but no emit.
    // The decomp comments "dead code intentionally kept" → we keep 1:1.
    for (let i = 0; i < PARTY_SIZE; i++) {
      const playerMon = playerParty[i];
      const species = playerMon ? GetMonData(playerMon as never, MON_DATA_SPECIES_OR_EGG) as number : SPECIES_NONE;
      if (species === SPECIES_NONE || species === SPECIES_EGG) {
        hpStatus[i].hp = HP_EMPTY_SLOT;
        hpStatus[i].status = 0;
      } else {
        hpStatus[i].hp = GetMonData(playerMon as never, MON_DATA_HP) as number;
        hpStatus[i].status = GetMonData(playerMon as never, MON_DATA_STATUS) as number;
      }
    }
    gBattleMainFunc = BattleIntroPrintWildMonAttacked;
  }
}

// ─── BattleIntroPrintTrainerWantsToBattle (3564) ───────────────────────────

/** 1:1 decomp `BattleIntroPrintTrainerWantsToBattle()` (battle_main.c:3564-3572). */
export function BattleIntroPrintTrainerWantsToBattle(): void {
  if (gBattleControllerExecFlags === 0) {
    setActiveBattler(GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT));
    PrepareStringBattle(STRINGID_INTROMSG, gActiveBattler);
    gBattleMainFunc = BattleIntroPrintOpponentSendsOut;
  }
}

// ─── BattleIntroPrintWildMonAttacked (3574) ────────────────────────────────

/** 1:1 decomp `BattleIntroPrintWildMonAttacked()` (battle_main.c:3574-3581).
 *  The wild mon's healthbox is now shown 1:1 by `SpriteCB_WildMonShowHealthbox`
 *  (battle-sprite-callbacks.ts) at the END of the mon's slide (StartHealthboxSlideIn +
 *  SetHealthboxSpriteVisible). The former workaround `_ShowWildOpponentHealthboxes` (which
 *  showed the healthbox EARLY, here) is REMOVED: the SpriteCB_WildMon chain is now
 *  wired (slide + tint + healthbox), so the show is 1:1 (after the slide, not at the message). */
export function BattleIntroPrintWildMonAttacked(): void {
  if (gBattleControllerExecFlags === 0) {
    gBattleMainFunc = BattleIntroPrintPlayerSendsOut;
    PrepareStringBattle(STRINGID_INTROMSG, 0);
  }
}

// ─── BattleIntroPrintOpponentSendsOut (3583) ───────────────────────────────

/** 1:1 decomp `BattleIntroPrintOpponentSendsOut()` (battle_main.c:3583-3608). */
export function BattleIntroPrintOpponentSendsOut(): void {
  let position: number;

  if (gBattleControllerExecFlags) return;

  if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
    position = B_POSITION_OPPONENT_LEFT;
  } else if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_LINK) {
    if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_IS_MASTER) {
      position = B_POSITION_OPPONENT_LEFT;
    } else {
      position = B_POSITION_PLAYER_LEFT;
    }
  } else {
    position = B_POSITION_OPPONENT_LEFT;
  }

  PrepareStringBattle(STRINGID_INTROSENDOUT, GetBattlerAtPosition(position));
  gBattleMainFunc = BattleIntroOpponent1SendsOutMonAnimation;
}

// ─── BattleIntroOpponent2SendsOutMonAnimation (3610) ───────────────────────

/** 1:1 decomp `BattleIntroOpponent2SendsOutMonAnimation()` (battle_main.c:3610-3640). */
export function BattleIntroOpponent2SendsOutMonAnimation(): void {
  let position: number;

  if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
    position = B_POSITION_OPPONENT_RIGHT;
  } else if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_LINK) {
    if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_IS_MASTER) {
      position = B_POSITION_OPPONENT_RIGHT;
    } else {
      position = B_POSITION_PLAYER_RIGHT;
    }
  } else {
    position = B_POSITION_OPPONENT_RIGHT;
  }

  for (let active = 0; active < gBattlersCount; active++) {
    if (GetBattlerPosition(active) === position) {
      setActiveBattler(active);
      BtlController_EmitIntroTrainerBallThrow(B_COMM_TO_CONTROLLER);
      MarkBattlerForControllerExec(active);
    }
  }

  gBattleMainFunc = BattleIntroRecordMonsToDex;
}

// ─── BattleIntroOpponent1SendsOutMonAnimation (3642) ───────────────────────

/** 1:1 decomp `BattleIntroOpponent1SendsOutMonAnimation()` (battle_main.c:3642-3683). */
export function BattleIntroOpponent1SendsOutMonAnimation(): void {
  let position: number;

  if (gBattleTypeFlags & BATTLE_TYPE_RECORDED) {
    if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_LINK) {
      if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_IS_MASTER) {
        position = B_POSITION_OPPONENT_LEFT;
      } else {
        position = B_POSITION_PLAYER_LEFT;
      }
    } else {
      position = B_POSITION_OPPONENT_LEFT;
    }
  } else {
    position = B_POSITION_OPPONENT_LEFT;
  }

  if (gBattleControllerExecFlags) return;

  for (let active = 0; active < gBattlersCount; active++) {
    if (GetBattlerPosition(active) === position) {
      setActiveBattler(active);
      BtlController_EmitIntroTrainerBallThrow(B_COMM_TO_CONTROLLER);
      MarkBattlerForControllerExec(active);
      if (gBattleTypeFlags & (BATTLE_TYPE_MULTI | BATTLE_TYPE_TWO_OPPONENTS)) {
        gBattleMainFunc = BattleIntroOpponent2SendsOutMonAnimation;
        return;
      }
    }
  }

  gBattleMainFunc = BattleIntroRecordMonsToDex;
}

// ─── BattleIntroRecordMonsToDex (3685) ─────────────────────────────────────

/** 1:1 decomp `BattleIntroRecordMonsToDex()` (battle_main.c:3685-3703). */
export function BattleIntroRecordMonsToDex(): void {
  if (gBattleControllerExecFlags === 0) {
    for (let active = 0; active < gBattlersCount; active++) {
      setActiveBattler(active);
      if (GET_BATTLER_SIDE(active) === B_SIDE_OPPONENT
          && !(gBattleTypeFlags & (BATTLE_TYPE_EREADER_TRAINER
                                   | BATTLE_TYPE_FRONTIER
                                   | BATTLE_TYPE_LINK
                                   | BATTLE_TYPE_RECORDED_LINK
                                   | BATTLE_TYPE_TRAINER_HILL))) {
        HandleSetPokedexFlag(
          SpeciesToNationalPokedexNum(gBattleMons[active].species),
          2 /* FLAG_SET_SEEN */, gBattleMons[active].personality,
        );
      }
    }
    gBattleMainFunc = BattleIntroPrintPlayerSendsOut;
  }
}

// NOT PORTED (deliberately): `BattleIntroSkipRecordMonsToDex` (battle_main.c:3705)
// and `BattleIntroSwitchInPlayerMons` (battle_main.c:3820) are marked `UNUSED`
// in the decomp (never referenced = outside the call graph). Explicit debt
// rather than dead code.

// ─── BattleIntroPrintPlayerSendsOut (3711) ─────────────────────────────────

/** 1:1 decomp `BattleIntroPrintPlayerSendsOut()` (battle_main.c:3711-3738). */
export function BattleIntroPrintPlayerSendsOut(): void {
  if (gBattleControllerExecFlags === 0) {
    let position: number;

    if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
      position = B_POSITION_PLAYER_LEFT;
    } else if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_LINK) {
      if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_IS_MASTER) {
        position = B_POSITION_PLAYER_LEFT;
      } else {
        position = B_POSITION_OPPONENT_LEFT;
      }
    } else {
      position = B_POSITION_PLAYER_LEFT;
    }

    if (!(gBattleTypeFlags & BATTLE_TYPE_SAFARI)) {
      PrepareStringBattle(STRINGID_INTROSENDOUT, GetBattlerAtPosition(position));
    }

    gBattleMainFunc = BattleIntroPlayer1SendsOutMonAnimation;
  }
}

// ─── BattleIntroPlayer2SendsOutMonAnimation (3740) ─────────────────────────

/** 1:1 decomp `BattleIntroPlayer2SendsOutMonAnimation()` (battle_main.c:3740-3774). */
export function BattleIntroPlayer2SendsOutMonAnimation(): void {
  let position: number;

  if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
    position = B_POSITION_PLAYER_RIGHT;
  } else if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_LINK) {
    if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_IS_MASTER) {
      position = B_POSITION_PLAYER_RIGHT;
    } else {
      position = B_POSITION_OPPONENT_RIGHT;
    }
  } else {
    position = B_POSITION_PLAYER_RIGHT;
  }

  for (let active = 0; active < gBattlersCount; active++) {
    if (GetBattlerPosition(active) === position) {
      setActiveBattler(active);
      BtlController_EmitIntroTrainerBallThrow(B_COMM_TO_CONTROLLER);
      MarkBattlerForControllerExec(active);
    }
  }

  gBattleStruct.switchInAbilitiesCounter = 0;
  gBattleStruct.switchInItemsCounter = 0;
  gBattleStruct.overworldWeatherDone = 0;

  gBattleMainFunc = TryDoEventsBeforeFirstTurn;
}

// ─── BattleIntroPlayer1SendsOutMonAnimation (3776) ─────────────────────────

/** 1:1 decomp `BattleIntroPlayer1SendsOutMonAnimation()` (battle_main.c:3776-3818). */
export function BattleIntroPlayer1SendsOutMonAnimation(): void {
  let position: number;

  if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
    position = B_POSITION_PLAYER_LEFT;
  } else if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_LINK) {
    if (gBattleTypeFlags & BATTLE_TYPE_RECORDED_IS_MASTER) {
      position = B_POSITION_PLAYER_LEFT;
    } else {
      position = B_POSITION_OPPONENT_LEFT;
    }
  } else {
    position = B_POSITION_PLAYER_LEFT;
  }

  if (gBattleControllerExecFlags) return;

  for (let active = 0; active < gBattlersCount; active++) {
    if (GetBattlerPosition(active) === position) {
      setActiveBattler(active);
      BtlController_EmitIntroTrainerBallThrow(B_COMM_TO_CONTROLLER);
      MarkBattlerForControllerExec(active);
      if (gBattleTypeFlags & BATTLE_TYPE_MULTI) {
        gBattleMainFunc = BattleIntroPlayer2SendsOutMonAnimation;
        return;
      }
    }
  }

  gBattleStruct.switchInAbilitiesCounter = 0;
  gBattleStruct.switchInItemsCounter = 0;
  gBattleStruct.overworldWeatherDone = 0;

  gBattleMainFunc = TryDoEventsBeforeFirstTurn;
}

// ─── TryDoEventsBeforeFirstTurn (3841) ─────────────────────────────────────

/** 1:1 decomp `TryDoEventsBeforeFirstTurn()` (battle_main.c:3841-3930).
 *  Runs the switch-in abilities + items in speed order before the 1st turn. */
/** Runs the switch-in ability script that `AbilityBattleEffects` has just queued
 *  (via `consumeAbilityWantedScript`). 1:1 decomp: AbilityBattleEffects calls
 *  `BattleScriptPushCursorAndCallback(script)` INTERNALLY; our port delegates the launch
 *  to the caller → we run the script via BattleScriptExecute (push gBattleMainFunc +
 *  RunBattleScriptCommands_PopCallbacksStack; the script ends with end3 → pop via the
 *  scriptPtr<0 branch of PopCallbacksStack). WITHOUT THIS, the switch-in abilities (Intimidate,
 *  weather, Trace) are detected but their effect/message NEVER applies at the start of
 *  battle (the player's Attack does not drop against an Intimidate foe). */
function _ExecSwitchInAbilityScript(): void {
  const label = consumeAbilityWantedScript();
  if (label) BattleScriptExecute(label);
}

/** Same for the switch-in ITEMS (`ItemBattleEffects(ITEMEFFECT_ON_SWITCH_IN)` →
 *  `consumeItemWantedScript`). SAME bug as the abilities: the caller did `return`
 *  without running the script. At the start of battle, only White Herb (HOLD_EFFECT_RESTORE_STATS
 *  → `BattleScript_WhiteHerbEnd2`) queues one — it restores lowered stats (e.g. against
 *  Intimidate). The script ends with end2 → TRY_FINISH branch of PopCallbacksStack. Guard
 *  against the placeholder labels `__…` (= non-script signals from other itemEffects). */
function _ExecSwitchInItemScript(): void {
  const label = consumeItemWantedScript();
  if (label && !label.startsWith('__')) BattleScriptExecute(label);
}

export function TryDoEventsBeforeFirstTurn(): void {
  let effect = 0;

  if (gBattleControllerExecFlags) return;

  if (gBattleStruct.switchInAbilitiesCounter === 0) {
    for (let i = 0; i < gBattlersCount; i++) {
      gBattlerByTurnOrder[i] = i;
    }
    // 1:1 decomp lines 3854-3862: insertion sort by speed.
    for (let i = 0; i < gBattlersCount - 1; i++) {
      for (let j = i + 1; j < gBattlersCount; j++) {
        if (GetWhoStrikesFirst(gBattlerByTurnOrder[i], gBattlerByTurnOrder[j], true) !== 0) {
          SwapTurnOrder(i, j);
        }
      }
    }
  }

  if (!gBattleStruct.overworldWeatherDone
      && AbilityBattleEffects(0, 0, 0, ABILITYEFFECT_SWITCH_IN_WEATHER, 0) !== 0) {
    gBattleStruct.overworldWeatherDone = 1;
    _ExecSwitchInAbilityScript();
    return;
  }

  // 1:1 decomp lines 3869-3879: run switch-in abilities from fastest to slowest.
  while (gBattleStruct.switchInAbilitiesCounter < gBattlersCount) {
    if (AbilityBattleEffects(
      ABILITYEFFECT_ON_SWITCHIN,
      gBattlerByTurnOrder[gBattleStruct.switchInAbilitiesCounter],
      0, 0, 0,
    ) !== 0) {
      effect++;
    }

    gBattleStruct.switchInAbilitiesCounter++;

    if (effect !== 0) { _ExecSwitchInAbilityScript(); return; }
  }

  if (AbilityBattleEffects(ABILITYEFFECT_INTIMIDATE1, 0, 0, 0, 0) !== 0) { _ExecSwitchInAbilityScript(); return; }
  if (AbilityBattleEffects(ABILITYEFFECT_TRACE, 0, 0, 0, 0) !== 0) { _ExecSwitchInAbilityScript(); return; }

  // 1:1 decomp lines 3884-3894: run switch-in items.
  while (gBattleStruct.switchInItemsCounter < gBattlersCount) {
    if (ItemBattleEffects(
      ITEMEFFECT_ON_SWITCH_IN,
      gBattlerByTurnOrder[gBattleStruct.switchInItemsCounter],
      false,
    )) {
      effect++;
    }

    gBattleStruct.switchInItemsCounter++;

    if (effect !== 0) { _ExecSwitchInItemScript(); return; }
  }

  for (let i = 0; i < MAX_BATTLERS_COUNT; i++) {
    gBattleStruct.monToSwitchIntoId[i] = PARTY_SIZE;
    gChosenActionByBattler[i] = B_ACTION_NONE;
    gChosenMoveByBattler[i] = MOVE_NONE;
  }
  TurnValuesCleanUp(false);
  SpecialStatusesClear();

  gBattleStruct.absentBattlerFlags = gAbsentBattlerFlags;
  BattlePutTextOnWindow(gText_EmptyString3, B_WIN_MSG);

  // 1:1 decomp line 3905: gBattleMainFunc = HandleTurnActionSelectionState.
  // The real fn lives in battle-action-selection.ts (full 1:1 port);
  // resolved via __battleActionSelection (lazy-global = avoids the ESM cycle, since
  // battle-action-selection imports setBattleMainFunc from here). Stub = fallback.
  gBattleMainFunc = _getHandleTurnActionSelectionState();
  ResetSentPokesToOpponentValue();

  for (let i = 0; i < BATTLE_COMMUNICATION_ENTRIES_COUNT; i++) {
    gBattleCommunication[i] = 0;
  }

  for (let i = 0; i < gBattlersCount; i++) {
    gBattleMons[i].status2 &= ~STATUS2_FLINCHED;
  }

  gBattleStruct.turnEffectsTracker = 0;
  gBattleStruct.turnEffectsBattlerId = 0;
  gBattleStruct.wishPerishSongState = 0;
  gBattleStruct.wishPerishSongBattlerId = 0;
  gBattleScripting.moveendState = 0;
  gBattleStruct.faintedActionsState = 0;
  gBattleStruct.turnCountersTracker = 0;
  setMoveResultFlags(0);

  setRandomTurnNumber(Random() & 0xFFFF);

  if (gBattleTypeFlags & BATTLE_TYPE_ARENA) {
    StopCryAndClearCrySongs();
    BattleScriptExecute('BattleScript_ArenaTurnBeginning');
  }
}

/** Resolves the real `HandleTurnActionSelectionState` (battle-action-selection.ts,
 *  full 1:1 port of battle_main.c:4129-4552) via the exposed global, to
 *  avoid the ESM cycle (battle-action-selection imports setBattleMainFunc from here).
 *  Fallback = stub if the module is not loaded. */
function _getHandleTurnActionSelectionState(): () => void {
  const m = (globalThis as Record<string, unknown>).__battleActionSelection as {
    HandleTurnActionSelectionState?: () => void;
  } | undefined;
  return m?.HandleTurnActionSelectionState ?? _HandleTurnActionSelectionStateStub;
}

/** Fallback only (= battle-action-selection module not loaded). The real
 *  fn is `HandleTurnActionSelectionState` in battle-action-selection.ts. */
function _HandleTurnActionSelectionStateStub(): void {
  // Fallback no-op: if we are here, the action-selection module has not loaded.
}

// ─── HandleEndTurn_ContinueBattle (3932) ───────────────────────────────────

/** 1:1 decomp `HandleEndTurn_ContinueBattle()` (battle_main.c:3932-3954). */
export function HandleEndTurn_ContinueBattle(): void {
  if (gBattleControllerExecFlags === 0) {
    gBattleMainFunc = _BattleTurnPassed;
    for (let i = 0; i < BATTLE_COMMUNICATION_ENTRIES_COUNT; i++) {
      gBattleCommunication[i] = 0;
    }
    for (let i = 0; i < gBattlersCount; i++) {
      gBattleMons[i].status2 &= ~STATUS2_FLINCHED;
      // 1:1 C:3944-3945 (AUDIT 2026-06, was missing): a mon that is ASLEEP with a multi-turn move
      // (Thrash/Rollout/Uproar/Bide...) has its lock cancelled every turn.
      if ((gBattleMons[i].status1 & STATUS1_SLEEP) && (gBattleMons[i].status2 & STATUS2_MULTIPLETURNS)) {
        CancelMultiTurnMoves(i);
      }
    }
    gBattleStruct.turnEffectsTracker = 0;
    gBattleStruct.turnEffectsBattlerId = 0;
    gBattleStruct.wishPerishSongState = 0;
    gBattleStruct.wishPerishSongBattlerId = 0;
    gBattleStruct.turnCountersTracker = 0;
    setMoveResultFlags(0);
    // AUDIT 2026-06: removed from here (NOT in C:3932-3954): moveendState=0,
    // faintedActionsState=0, setRandomTurnNumber — all done 1:1 by our
    // BattleTurnPassed (C:3973/3981/4013), which follows immediately.
  }
}

/** 1:1 decomp `BattleTurnPassed()` (battle_main.c:3956-4019).
 *
 *  ⭐ FIX per-frame pacing (burn/poison/… invisible bug, `docs/DIAG-combat-endturn-visual.md`):
 *  each end-of-turn effect (DoField/DoBattlerEndTurnEffects) sets its script via
 *  `BattleScriptExecute` = PER-FRAME pacing (RunBattleScriptCommands, EXACTLY like the
 *  moves) → the status animation + the animated HP bar + the message play, then the
 *  callback stack RE-ENTERS `_BattleTurnPassed` (via the restored gBattleMainFunc) → next
 *  effect. Replaces the former synchronous burst `runBattleTurnPassedViaBytecode` (debt
 *  R3), which applied the damage to the MODEL (datahpupdate) but WITHOUT rendering (statusanimation/
 *  healthbarupdate without frames). The reset of the trackers (turnEffectsTracker/BattlerId/
 *  wishPerishSongState) is done once upstream in HandleEndTurn_ContinueBattle → _BattleTurnPassed
 *  is RE-ENTRANT (do NOT reset here; the Do*EndTurnEffects advance the persistent state).
 *  (`runBattleTurnPassedViaBytecode` stays in the wire for the devtools/tests.) */
function _BattleTurnPassed(): void {
  TurnValuesCleanUp(true);                                    // 1:1 :3960
  if (gBattleOutcome === 0) {                                 // 1:1 :3961
    const f = DoFieldEndTurnEffects();                        // 1:1 :3963
    if (f) { BattleScriptExecute(f.scriptLabel); return; }    // 1:1 :3964 (return → script per-frame)
    const b = DoBattlerEndTurnEffects();                      // 1:1 :3965
    if (b) { BattleScriptExecute(b.scriptLabel); return; }    // 1:1 :3966
  }
  // 1:1 :3968-3969: HandleFaintedMonActions ALSO handles the faints of END OF TURN
  // (poison/burn/… that knock a mon out via Do*EndTurnEffects) — EXP + "K.O." +
  // switch-in + checkteamslost, exactly like the HandleAction_TryFinish site
  // (battle_util.ts). The `faintedActionsState` state machine is re-entrant: when
  // a script is launched (internal BattleScriptExecute) the fn returns true → return,
  // the callback stack re-enters _BattleTurnPassed on the next frame → next step.
  if (HandleFaintedMonActions()) return;                      // 1:1 :3968-3969
  gBattleStruct.faintedActionsState = 0;                      // 1:1 :3970
  const w = HandleWishPerishSongOnTurnEnd();                  // 1:1 :3971
  if (w) { BattleScriptExecute(w.scriptLabel); return; }      // 1:1 :3972

  // 1:1 :3974-3986 end-of-turn cleanup.
  TurnValuesCleanUp(false);
  const HITMARKER_NO_ATTACKSTRING    = 1 << 9;
  const HITMARKER_UNABLE_TO_USE_MOVE = 1 << 19;
  const HITMARKER_PASSIVE_HP_UPDATE  = 1 << 20;
  const HITMARKER_PLAYER_FAINTED     = 1 << 22;
  setHitMarker(gHitMarker & ~(HITMARKER_NO_ATTACKSTRING | HITMARKER_UNABLE_TO_USE_MOVE
    | HITMARKER_PLAYER_FAINTED | HITMARKER_PASSIVE_HP_UPDATE));
  gBattleScripting.animTurn = 0;
  gBattleScripting.animTargetsHit = 0;
  gBattleScripting.moveendState = 0;
  setBattleMoveDamage(0);
  setMoveResultFlags(0);
  for (let i = 0; i < 5; i++) gBattleCommunication[i] = 0;

  // 1:1 :3988-3993: outcome != 0 → B_ACTION_FINISHED + RunTurnActionsFunctions (end of battle).
  if (gBattleOutcome !== 0) {
    setCurrentActionFuncId(B_ACTION_FINISHED);
    gBattleMainFunc = RunTurnActionsFunctions;
    return;
  }

  // 1:1 :3995-3999: increments the turn counters (cap 0xFF).
  if (gBattleResults.battleTurnCounter < 0xFF) {
    gBattleResults.battleTurnCounter++;
    gBattleStruct.arenaTurnCounter++;
  }
  // 1:1 :4001-4005: resets the chosen actions/moves.
  for (let i = 0; i < gBattlersCount; i++) {
    gChosenActionByBattler[i] = B_ACTION_NONE;
    gChosenMoveByBattler[i] = MOVE_NONE;
  }
  // 1:1 :4007-4008: resets monToSwitchIntoId.
  for (let i = 0; i < MAX_BATTLERS_COUNT; i++) gBattleStruct.monToSwitchIntoId[i] = PARTY_SIZE;
  // 1:1 :4010: saves absentBattlerFlags.
  gBattleStruct.absentBattlerFlags = gAbsentBattlerFlags;
  // 1:1 :4012-4013: new turn + gRandomTurnNumber.
  gBattleMainFunc = _getHandleTurnActionSelectionState();
  setRandomTurnNumber(Random());
  // 1:1 :4015-4018: special Palace/Arena scripts.
  if (gBattleTypeFlags & BATTLE_TYPE_PALACE) {
    BattleScriptExecute('BattleScript_PalacePrintFlavorText');
  } else if ((gBattleTypeFlags & BATTLE_TYPE_ARENA) && gBattleStruct.arenaTurnCounter === 0) {
    BattleScriptExecute('BattleScript_ArenaTurnBeginning');
  }
}

// ─── HandleEndTurn_BattleWon (4960) ────────────────────────────────────────

/** 1:1 decomp `HandleEndTurn_BattleWon()` (battle_main.c:4960-5016).
 *  Dispatches the WON outcome → BGM + the matching script. */
export function HandleEndTurn_BattleWon(): void {
  setCurrentActionFuncId(0);

  if (gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK)) {
    // 1:1 decomp lines 4965-4970: link battle outcome script.
    const stateMod = _stateNs as unknown as { setSpecialVarResult?: (v: number) => void; gBattleTextBuff1: number[]; };
    stateMod.setSpecialVarResult?.(gBattleOutcome);
    stateMod.gBattleTextBuff1[0] = gBattleOutcome;
    setBattlerAttacker(GetBattlerAtPosition(B_POSITION_PLAYER_LEFT));
    gBattlescriptCurrInstr = BattleScript_LinkBattleWonOrLost;
    // Path L: sets the scriptPtr on the persistent ctx (HandleEndTurn_FinishBattle
    // steps it per-frame), SAME mechanism as the wild/local-trainer branches
    // below. Without it, `gBattlescriptCurrInstr = {}` (vestige) never ran
    // BattleScript_LinkBattleWonOrLost. (label present in the table.)
    gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_LinkBattleWonOrLost');
    setBattleOutcome(gBattleOutcome & ~B_OUTCOME_LINK_BATTLE_RAN);
  } else if (gBattleTypeFlags & BATTLE_TYPE_TRAINER
             && gBattleTypeFlags & (BATTLE_TYPE_FRONTIER | BATTLE_TYPE_TRAINER_HILL | BATTLE_TYPE_EREADER_TRAINER)) {
    // 1:1 decomp lines 4972-4982: Frontier/Trainer Hill victory.
    BattleStopLowHpSound();
    gBattlescriptCurrInstr = BattleScript_FrontierTrainerBattleWon;
    // Path L: same — sets the scriptPtr (label present in the offset table).
    gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_FrontierTrainerBattleWon');

    const trainerOpponentA = _getTrainerBattleOpponentA();
    // 1:1 decomp `TRAINER_FRONTIER_BRAIN` (include/constants/trainers.h:12) = 1022.
    const TRAINER_FRONTIER_BRAIN = 1022;
    if (trainerOpponentA === TRAINER_FRONTIER_BRAIN) {
      PlayBGM(354 /* MUS_VICTORY_GYM_LEADER (songs.h:285) — AUDIT 2026-06: was 382 */);
    } else {
      PlayBGM(412 /* MUS_VICTORY_TRAINER (songs.h:343) — AUDIT 2026-06: was 380 */);
    }
  } else if (gBattleTypeFlags & BATTLE_TYPE_TRAINER && !(gBattleTypeFlags & BATTLE_TYPE_LINK)) {
    // 1:1 decomp lines 4983-5008: local trainer victory + BGM by class.
    BattleStopLowHpSound();
    // Path L: sets the scriptPtr on the persistent ctx (HandleEndTurn_FinishBattle
    // steps it per-frame), like the wild branch (PayDay) below. Without it
    // `gBattlescriptCurrInstr = {}` (stub) did NOT launch the trainer victory script
    // → neither the defeat message nor the money. (= debt #31 on the L side.)
    gBattlescriptCurrInstr = BattleScript_LocalTrainerBattleWon;
    gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_LocalTrainerBattleWon');

    const trainerOpponentA = _getTrainerBattleOpponentA();
    const trainerClass = _getTrainerClass(trainerOpponentA);

    // 1:1 trainers.h:291-341 — AUDIT 2026-06: the 9 values were wrong
    // (84/85/24/26/23/25/27/28/30, ids from another gen).
    const TRAINER_CLASS_ELITE_FOUR = 0x1f;
    const TRAINER_CLASS_CHAMPION = 0x26;
    const TRAINER_CLASS_TEAM_AQUA = 0x3;
    const TRAINER_CLASS_TEAM_MAGMA = 0x9;
    const TRAINER_CLASS_AQUA_ADMIN = 0xb;
    const TRAINER_CLASS_AQUA_LEADER = 0xd;
    const TRAINER_CLASS_MAGMA_ADMIN = 0x31;
    const TRAINER_CLASS_MAGMA_LEADER = 0x35;
    const TRAINER_CLASS_LEADER = 0x20;

    switch (trainerClass) {
      case TRAINER_CLASS_ELITE_FOUR:
      case TRAINER_CLASS_CHAMPION:
        PlayBGM(355 /* MUS_VICTORY_LEAGUE (songs.h:286) — AUDIT 2026-06: was 381 */);
        break;
      case TRAINER_CLASS_TEAM_AQUA:
      case TRAINER_CLASS_TEAM_MAGMA:
      case TRAINER_CLASS_AQUA_ADMIN:
      case TRAINER_CLASS_AQUA_LEADER:
      case TRAINER_CLASS_MAGMA_ADMIN:
      case TRAINER_CLASS_MAGMA_LEADER:
        PlayBGM(424 /* MUS_VICTORY_AQUA_MAGMA (songs.h:355) — AUDIT 2026-06: was 383 */);
        break;
      case TRAINER_CLASS_LEADER:
        PlayBGM(354 /* MUS_VICTORY_GYM_LEADER (songs.h:285) — AUDIT 2026-06: was 382 */);
        break;
      default:
        PlayBGM(412 /* MUS_VICTORY_TRAINER (songs.h:343) — AUDIT 2026-06: was 380 */);
        break;
    }
  } else {
    // 1:1 decomp lines 5010-5013: wild battle won → payday + pick up items script.
    // Path L: sets the scriptPtr on the persistent ctx (HandleEndTurn_FinishBattle
    // steps it per-frame; the gBattlescriptCurrInstr vestige is kept for tracing).
    gBattlescriptCurrInstr = BattleScript_PayDayMoneyAndPickUpItems;
    gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_PayDayMoneyAndPickUpItems');
  }

  gBattleMainFunc = HandleEndTurn_FinishBattle;
}

// ─── HandleEndTurn_BattleLost (5018) ───────────────────────────────────────

/** 1:1 decomp `HandleEndTurn_BattleLost()` (battle_main.c:5018-5052). */
export function HandleEndTurn_BattleLost(): void {
  setCurrentActionFuncId(0);

  if (gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK)) {
    if (gBattleTypeFlags & BATTLE_TYPE_FRONTIER) {
      if (gBattleOutcome & B_OUTCOME_LINK_BATTLE_RAN) {
        // 1:1 decomp lines 5028-5030. Path L: sets the scriptPtr (label present).
        gBattlescriptCurrInstr = BattleScript_PrintPlayerForfeitedLinkBattle;
        gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_PrintPlayerForfeitedLinkBattle');
        setBattleOutcome(gBattleOutcome & ~B_OUTCOME_LINK_BATTLE_RAN);
        // 1:1 decomp: gSaveBlock2Ptr->frontier.disableRecordBattle = TRUE.
        const sb2 = gSaveBlock2Ptr as { frontier?: { disableRecordBattle?: boolean } };
        if (sb2.frontier) sb2.frontier.disableRecordBattle = true;
      } else {
        // 1:1 decomp lines 5034-5035. Path L: sets the scriptPtr (label present).
        gBattlescriptCurrInstr = BattleScript_FrontierLinkBattleLost;
        gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_FrontierLinkBattleLost');
        setBattleOutcome(gBattleOutcome & ~B_OUTCOME_LINK_BATTLE_RAN);
      }
    } else {
      // 1:1 decomp lines 5040-5043. Path L: sets the scriptPtr (label present).
      const stateMod = _stateNs as unknown as { gBattleTextBuff1: number[] };
      stateMod.gBattleTextBuff1[0] = gBattleOutcome;
      setBattlerAttacker(GetBattlerAtPosition(B_POSITION_PLAYER_LEFT));
      gBattlescriptCurrInstr = BattleScript_LinkBattleWonOrLost;
      gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_LinkBattleWonOrLost');
      setBattleOutcome(gBattleOutcome & ~B_OUTCOME_LINK_BATTLE_RAN);
    }
  } else {
    // 1:1 decomp line 5040: LOCAL defeat (wild/trainer) → whiteout script.
    // Path L: sets the scriptPtr on the persistent ctx (HandleEndTurn_FinishBattle
    // steps it per-frame), = SAME fix as HandleEndTurn_BattleWon:1452-1453. Without
    // it the defeat script never ran (battle frozen on
    // HandleEndTurn_FinishBattle even though gBattleOutcome=LOST was set).
    gBattlescriptCurrInstr = BattleScript_LocalBattleLost;
    gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_LocalBattleLost');
  }

  gBattleMainFunc = HandleEndTurn_FinishBattle;
}

// ─── HandleEndTurn_RanFromBattle (5054) ────────────────────────────────────

/** 1:1 decomp `HandleEndTurn_RanFromBattle()` (battle_main.c:5054-5086). */
export function HandleEndTurn_RanFromBattle(): void {
  setCurrentActionFuncId(0);

  if (gBattleTypeFlags & BATTLE_TYPE_FRONTIER && gBattleTypeFlags & BATTLE_TYPE_TRAINER) {
    gBattlescriptCurrInstr = BattleScript_PrintPlayerForfeited;
    gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_PrintPlayerForfeited');
    setBattleOutcome(B_OUTCOME_FORFEITED);
    const sb2 = gSaveBlock2Ptr as { frontier?: { disableRecordBattle?: boolean } };
    if (sb2.frontier) sb2.frontier.disableRecordBattle = true;
  } else if (gBattleTypeFlags & BATTLE_TYPE_TRAINER_HILL) {
    gBattlescriptCurrInstr = BattleScript_PrintPlayerForfeited;
    gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_PrintPlayerForfeited');
    setBattleOutcome(B_OUTCOME_FORFEITED);
  } else {
    // 1:1 decomp lines 5070-5083: switch on fleeType.
    const fleeType = gBattleStruct ? (_stateNs as unknown as {
      gProtectStructs: Array<{ fleeType?: number }>;
    }).gProtectStructs[gBattlerAttacker].fleeType ?? 0 : 0;
    switch (fleeType) {
      default:
        gBattlescriptCurrInstr = BattleScript_GotAwaySafely;
        gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_GotAwaySafely');
        break;
      case FLEE_ITEM:
        gBattlescriptCurrInstr = BattleScript_SmokeBallEscape;
        gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_SmokeBallEscape');
        break;
      case FLEE_ABILITY:
        gBattlescriptCurrInstr = BattleScript_RanAwayUsingMonAbility;
        gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_RanAwayUsingMonAbility');
        break;
    }
  }

  // Path L: HandleEndTurn_FinishBattle steps gBattleScriptContext per-frame — it
  // MUST set ctx.scriptPtr to the offset (not just gBattlescriptCurrInstr=<stub>),
  // = SAME fix as HandleEndTurn_BattleWon:1453. Without it the escape script never runs
  // → freeze at FinishBattle (verified: running away froze the tab).
  gBattleMainFunc = HandleEndTurn_FinishBattle;
}

// ─── HandleEndTurn_MonFled (5088) ──────────────────────────────────────────

/** 1:1 decomp `HandleEndTurn_MonFled()` (battle_main.c:5088-5096). */
export function HandleEndTurn_MonFled(): void {
  setCurrentActionFuncId(0);

  const stateMod = _stateNs as unknown as { gBattleTextBuff1: number[]; gBattlerPartyIndexes: number[] };
  PREPARE_MON_NICK_BUFFER(
    stateMod.gBattleTextBuff1, gBattlerAttacker,
    stateMod.gBattlerPartyIndexes[gBattlerAttacker],
  );
  gBattlescriptCurrInstr = BattleScript_WildMonFled;
  gBattleScriptContext.scriptPtr = getBattleScriptOffset('BattleScript_WildMonFled');

  gBattleMainFunc = HandleEndTurn_FinishBattle;
}

// ─── HandleEndTurn_FinishBattle (5098) ─────────────────────────────────────

/** 1:1 decomp `HandleEndTurn_FinishBattle()` (battle_main.c:5098-5153). */
export function HandleEndTurn_FinishBattle(): void {
  if (gCurrentActionFuncId === B_ACTION_TRY_FINISH || gCurrentActionFuncId === B_ACTION_FINISHED) {
    // 1:1 decomp lines 5102-5127: record player party mons + TV trigger.
    if (!(gBattleTypeFlags & (BATTLE_TYPE_LINK
                              | BATTLE_TYPE_RECORDED_LINK
                              | BATTLE_TYPE_FIRST_BATTLE
                              | BATTLE_TYPE_SAFARI
                              | BATTLE_TYPE_EREADER_TRAINER
                              | BATTLE_TYPE_WALLY_TUTORIAL
                              | BATTLE_TYPE_FRONTIER))) {
      const playerParty = _getPlayerParty();
      for (let active = 0; active < gBattlersCount; active++) {
        setActiveBattler(active);
        if (GET_BATTLER_SIDE(active) === B_SIDE_PLAYER) {
          const stateMod = _stateNs as unknown as { gBattlerPartyIndexes: number[] };
          const partyIdx = stateMod.gBattlerPartyIndexes[active] ?? 0;
          if (gBattleResults.playerMon1Species === SPECIES_NONE) {
            gBattleResults.playerMon1Species = GetMonData(
              playerParty[partyIdx] as never, MON_DATA_SPECIES,
            ) as number;
            const name = GetMonData(playerParty[partyIdx] as never, MON_DATA_NICKNAME) as unknown;
            if (Array.isArray(name)) {
              for (let i = 0; i < gBattleResults.playerMon1Name.length && i < name.length; i++) {
                gBattleResults.playerMon1Name[i] = name[i];
              }
            }
          } else {
            gBattleResults.playerMon2Species = GetMonData(
              playerParty[partyIdx] as never, MON_DATA_SPECIES,
            ) as number;
            const name = GetMonData(playerParty[partyIdx] as never, MON_DATA_NICKNAME) as unknown;
            if (Array.isArray(name)) {
              for (let i = 0; i < gBattleResults.playerMon2Name.length && i < name.length; i++) {
                gBattleResults.playerMon2Name[i] = name[i];
              }
            }
          }
        }
      }
      TryPutPokemonTodayOnAir();
    }

    // 1:1 decomp lines 5129-5140: shiny wild news trigger.
    if (!(gBattleTypeFlags & (BATTLE_TYPE_LINK
                              | BATTLE_TYPE_RECORDED_LINK
                              | BATTLE_TYPE_TRAINER
                              | BATTLE_TYPE_FIRST_BATTLE
                              | BATTLE_TYPE_SAFARI
                              | BATTLE_TYPE_FRONTIER
                              | BATTLE_TYPE_EREADER_TRAINER
                              | BATTLE_TYPE_WALLY_TUTORIAL))
        && gBattleResults.shinyWildMon) {
      TryPutBreakingNewsOnAir();
    }

    RecordedBattle_SetPlaybackFinished();
    BeginFastPaletteFade(3);
    FadeOutMapMusic(5);
    gBattleMainFunc = FreeResetData_ReturnToOvOrDoEvolutions;
    SetCB2AfterEvolution_Home(BattleMainCB2);  // 1:1 gCB2_AfterEvolution = BattleMainCB2
  } else {
    // 1:1 decomp lines 5150-5152:
    //   `if (gBattleControllerExecFlags == 0) gBattleScriptingCommandsTable[*gBattlescriptCurrInstr]();`
    // Path L: steps the script (PayDay/LocalBattleWon/…) via the persistent ctx.
    // When the script ends with `end` → gCurrentActionFuncId=TRY_FINISH → the branch
    // cleanup+fade above runs on the next frame.
    if (gBattleControllerExecFlags === 0) {
      stepBattleScriptCommand(gBattleScriptContext);
    }
  }
}

// ─── FreeResetData_ReturnToOvOrDoEvolutions (5155) ─────────────────────────

/** 1:1 decomp `FreeResetData_ReturnToOvOrDoEvolutions()` (battle_main.c:5155-5178). */
export function FreeResetData_ReturnToOvOrDoEvolutions(): void {
  const r = getRuntime();
  if (!r.gPaletteFade.active) {
    ResetSpriteData();
    if (gLeveledUpInBattle === 0 || gBattleOutcome !== B_OUTCOME_WON) {
      gBattleMainFunc = ReturnFromBattleToOverworld;
      return;
    } else {
      gBattleMainFunc = TryEvolvePokemon;
    }
  }

  FreeAllWindowBuffers();
  if (!(gBattleTypeFlags & BATTLE_TYPE_LINK)) {
    FreeMonSpritesGfx();
    FreeBattleResources();
    FreeBattleSpritesData();
  }
}

// ─── TryEvolvePokemon (5180) ───────────────────────────────────────────────

/** 1:1 decomp `TryEvolvePokemon()` (battle_main.c:5180-5209). */
export function TryEvolvePokemon(): void {
  const playerParty = _getPlayerParty();

  while (gLeveledUpInBattle !== 0) {
    for (let i = 0; i < PARTY_SIZE; i++) {
      if (gLeveledUpInBattle & _gBitTable[i]) {
        const levelUpBits = gLeveledUpInBattle;
        const newLevelUpBits = levelUpBits & ~_gBitTable[i];
        setLeveledUpInBattle(newLevelUpBits);

        const species = GetEvolutionTargetSpecies(
          playerParty[i], 0 /* EVO_MODE_NORMAL */, levelUpBits,
        );
        if (species !== SPECIES_NONE) {
          FreeAllWindowBuffers();
          gBattleMainFunc = WaitForEvoSceneToFinish;
          EvolutionScene(playerParty[i], species, true, i);
          return;
        }
      }
    }
  }

  gBattleMainFunc = ReturnFromBattleToOverworld;
}

// ─── WaitForEvoSceneToFinish (5211) ────────────────────────────────────────

/** 1:1 decomp `WaitForEvoSceneToFinish()` (battle_main.c:5211-5215):
 *  `if (gMain.callback2 == BattleMainCB2) gBattleMainFunc = TryEvolvePokemon;`
 *  — the scene hands control back by setting gCB2_AfterEvolution (= BattleMainCB2). */
export function WaitForEvoSceneToFinish(): void {
  if (getRuntime().gMain.callback2 === (BattleMainCB2 as unknown))
    gBattleMainFunc = TryEvolvePokemon;
}

// ─── ReturnFromBattleToOverworld (5217) ────────────────────────────────────

/** 1:1 decomp `ReturnFromBattleToOverworld()` (battle_main.c:5217-5249). */
export function ReturnFromBattleToOverworld(): void {
  // Devtools scaffolding (non-1:1): restores the OW party if a TEST BATTLE
  // had replaced it (backupOwPartyForTest in setupPartyForBattle). No-op for
  // REAL battles (no backup → the battle party IS the OW party).
  restoreOwPartyAfterTest();
  const playerParty = _getPlayerParty();

  if (!(gBattleTypeFlags & BATTLE_TYPE_LINK)) {
    RandomlyGivePartyPokerus(playerParty);
    PartySpreadPokerus(playerParty);
  }

  // 1:1 decomp lines 5225-5226: link battle wait remote players.
  // Our port: no link battle, skip.

  const stateMod = _stateNs as unknown as { setSpecialVarResult?: (v: number) => void };
  stateMod.setSpecialVarResult?.(gBattleOutcome);
  setMainInBattle(false);
  // 1:1 decomp `gMain.inBattle = FALSE`: ALSO resets the RUNTIME flag (double-flag —
  // CB2_InitBattleInternal + FreeRestoreBattleData write BOTH; setMainInBattle writes only the
  // module var). Without it, gMain.inBattle (runtime) leaks to true after the path L battle → the poll
  // `!gMain.inBattle` of the trainer reflip (_runTrainerBattle) or any consumer of the runtime flag hangs.
  getRuntime().gMain.inBattle = false;
  // 1:1 decomp `gMain.callback1 = gPreBattleCallback1` (battle_main.c:5230). MUST
  // write the RUNTIME (not just the module var) — otherwise the runtime keeps
  // callback1 = BattleMainCB1 → the battle loop keeps calling
  // gBattleMainFunc = ReturnFromBattleToOverworld EVERY frame, which re-sets
  // callback2 = savedCallback (one-shot turned no-op) → MainCB2_Overworld never
  // restored → OW drawn but FROZEN (freeze reported by user). `setMainCallback1` writes
  // the module var AND getRuntime().SetMainCallback1. gPreBattleCallback1 = the
  // pre-battle callback1 (saved in case 18, battle-link-start.ts:228 — null/anon in OW).
  setMainCallback1(_gPreBattleCallback1);

  if (gBattleTypeFlags & BATTLE_TYPE_ROAMER) {
    const enemyParty = _getEnemyParty();
    UpdateRoamerHPStatus(enemyParty[0]);

    // 1:1 decomp BUGFIX path (= conditional compilation):
    // if (outcome == WON || outcome == CAUGHT || outcome == DREW) → roamer inactive.
    if (gBattleOutcome === B_OUTCOME_WON
        || gBattleOutcome === B_OUTCOME_CAUGHT
        || gBattleOutcome === B_OUTCOME_DREW) {
      SetRoamerInactive();
    }
  }

  m4aSongNumStop(SE_LOW_HEALTH);
  SetMainCallback2(_gMain_savedCallback);
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleMainFunctions = {
  BeginBattleIntroDummy, BeginBattleIntro, BattleStartClearSetData,
  BattleIntroGetMonsData, BattleIntroPrepareBackgroundSlide,
  BattleIntroDrawTrainersOrMonsSprites, BattleIntroDrawPartySummaryScreens,
  BattleIntroPrintTrainerWantsToBattle, BattleIntroPrintWildMonAttacked,
  BattleIntroPrintOpponentSendsOut, BattleIntroOpponent1SendsOutMonAnimation,
  BattleIntroOpponent2SendsOutMonAnimation, BattleIntroRecordMonsToDex,
  BattleIntroPrintPlayerSendsOut, BattleIntroPlayer1SendsOutMonAnimation,
  BattleIntroPlayer2SendsOutMonAnimation, TryDoEventsBeforeFirstTurn,
  HandleEndTurn_ContinueBattle, HandleEndTurn_BattleWon,
  HandleEndTurn_BattleLost, HandleEndTurn_RanFromBattle, HandleEndTurn_MonFled,
  HandleEndTurn_FinishBattle, FreeResetData_ReturnToOvOrDoEvolutions,
  TryEvolvePokemon, WaitForEvoSceneToFinish, ReturnFromBattleToOverworld,
  getBattleMainFunc, setBattleMainFunc,
  BattleScriptExecute, RunBattleScriptCommands_PopCallbacksStack,
  BattleScriptPushCursorAndCallback, RunBattleScriptCommands,
  // callback1 / inBattle / savedCallback family: required by battle-link-start
  // (_setMainCallback1 case 18), battle-cb2 (FreeRestoreBattleData) and battle-init
  // (setMainInBattle). setMainCallback1 writes the runtime (gMain.callback1) → this is
  // what installs BattleMainCB1 and drives gBattleMainFunc.
  setMainCallback1, getMainCallback1,
  setMainInBattle, getMainInBattle,
  setPreBattleCallback1, getPreBattleCallback1,
  setMainSavedCallback, getMainSavedCallback,
  setCB2AfterEvolution, getCB2AfterEvolution,
  IsMonShiny, SpeciesToNationalPokedexNum, HandleSetPokedexFlag,
  GetWhoStrikesFirst, SwapTurnOrder,
  // gIntroSlideFlags (1:1): read by the slide SpriteCBs (battle-sprite-callbacks.ts
  // _getIntroSlideFlags) to freeze the wild mon / trainer slide during the opening
  // of the bands; written by PlayerHandleIntroSlide (SET) + tickBattleIntroSlideL case 2 (CLEAR).
  getIntroSlideFlags, setIntroSlideFlags,
};

// Suppress unused warnings (= imports used indirectly via stubs/setters).
void gPalaceSelectionBattleScripts;
/**
 * battle/battle-link-start.ts — Strict 1:1 port of FindLinkBattleMaster +
 * CB2_HandleStartBattle.
 *
 * Source of truth: `refs/pokeemeraude/src/battle_main.c`
 *
 * Functions ported 1:1:
 *   - FindLinkBattleMaster (897-951) — determines the master link battle
 *     by version + multiplayerId
 *   - CB2_HandleStartBattle (953-1159) — 18-case state machine for
 *     link battle handshake (= sending/receiving the party Pokémon, RNG seed,
 *     init sprites)
 *
 * Note: link battle does not apply to our offline demo. The port
 * exists for strict 1:1 completeness — a massive R3 cascade toward
 * gBlockRecvBuffer / SendBlock / IsLinkTaskFinished / etc.
 *
 * Dependencies:
 *   - state.ts: gBattleTypeFlags, gBattleCommunication, gBattleStruct,
 *     gBattleScripting, gTrainerBattleOpponent_A
 *   - constants.ts: BATTLE_TYPE_* flags
 */

// ═══ SECTION battle-link-start — PHYSICALLY CONSOLIDATED (C8, 2026-06-10) ════
// 1:1 battle_main.c: CB2_HandleStartBattle (:953-1159, machine 18 cases —
// offline skip at case 15) + FindLinkBattleMaster + link helpers (documented R3 debts).
// The former module engine/battle/battle-link-start.ts = re-export shim.
// (gBattleTypeFlags/gBattleCommunication/gTrainerBattleOpponent_A/BATTLE_TYPE_LINK/
//  RECORDED [head]; gBattleScripting [C4]; gBattleStruct [C2]; getRuntime [head].)

import { setBattleTypeFlags } from './engine/battle/state';
import { InitBattleControllers as _InitBattleControllersImpl } from './battle_controllers';
import { ShowBg } from './window';
import { FillAroundBattleWindows } from './battle_gfx_sfx_util';
import { IsDma3ManagerBusyWithBgCopy } from './dma3_manager';

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `BATTLE_TYPE_IS_MASTER` = bit 2 (battle.h:61 — "In not-link
 *  battles, it's always set"). ⚠️ AUDIT 2026-06: was 1<<24 = bit
 *  BATTLE_TYPE_RECORDED → RECORDED was found SET in EVERY offline battle
 *  (VBlankCB stopped advancing the RNG, recorded branches taken). */
const BATTLE_TYPE_IS_MASTER = 1 << 2;
/** 1:1 decomp `BATTLE_TYPE_TRAINER` = bit 3. */
const BATTLE_TYPE_TRAINER_LOCAL = 1 << 3;
/** 1:1 decomp `BATTLE_TYPE_LINK_IN_BATTLE` = bit 5 (battle.h:64). AUDIT 2026-06: was 1<<18. */
const BATTLE_TYPE_LINK_IN_BATTLE = 1 << 5;
/** 1:1 decomp `BIT_SIDE` = 1. */
const BIT_SIDE = 1;
/** 1:1 decomp `MULTIUSE_STATE` = 0. */
// (MULTIUSE_STATE: declared at the top.)
/** 1:1 decomp `SPRITES_INIT_STATE1` = 1, `SPRITES_INIT_STATE2` = 2. */
// (SPRITES_INIT_STATE1: declared higher up.)
const SPRITES_INIT_STATE2 = 2;
/** 1:1 decomp `TRAINER_UNION_ROOM` = 3072 (trainers.h:16). AUDIT 2026-06: was 1025. */
const TRAINER_UNION_ROOM = 3072;
/** 1:1 decomp `VERSION_EMERALD` (global.h:10) = 3. AUDIT FIX: was 5 (= VERSION_LEAFGREEN). */
const VERSION_EMERALD = 3;

// ─── Cascade helpers (= documented R3 debt) ───────────────────────────────

/** 1:1 decomp `gBlockRecvBuffer[i][word]` — link battle recv buffer. */
function _getBlockRecvBuffer(_player: number, _word: number): number {
  // R3 debt: link cable recv buffer. For now: default 0.
  return 0;
}

/** 1:1 decomp `GetMultiplayerId()`. */
function _GetMultiplayerId(): number {
  return 0;  // Single player.
}

/** 1:1 decomp `IsDma3ManagerBusyWithBgCopy()`. */
function _IsDma3ManagerBusyWithBgCopy(): boolean {
  // 1:1: real gate (battle-bg) — TRUE during the async BG loads at boot,
  // so that ShowBg + FillAroundBattleWindows run AFTER the copies.
  return IsDma3ManagerBusyWithBgCopy();
}

/** 1:1 decomp `ShowBg(bgId)` → enables the BG in DISPCNT (gba-window-system). */
function _ShowBg(bgId: number): void {
  ShowBg(bgId);
}

/** 1:1 decomp `FillAroundBattleWindows()` — real body in the mirror
 *  battle_gfx_sfx_util (makes the null pixels of tiles 18-26 opaque, in the tileset
 *  textbox, VRAM+0x240). */
function _FillAroundBattleWindows(): void {
  FillAroundBattleWindows();
}

/** 1:1 decomp `gWirelessCommType`. */
function _getWirelessCommType(): number {
  return 0;
}

/** 1:1 decomp `LoadWirelessStatusIndicatorSpriteGfx()`. */
function _LoadWirelessStatusIndicatorSpriteGfx(): void {
  // R3 debt: wireless indicator gfx.
}

/** 1:1 decomp `CreateWirelessStatusIndicatorSprite()`. */
function _CreateWirelessStatusIndicatorSprite(_x: number, _y: number): void {
  // R3 debt.
}

/** 1:1 decomp `gReceivedRemoteLinkPlayers`. */
function _getReceivedRemoteLinkPlayers(): number {
  return 0;
}

/** 1:1 decomp `IsLinkTaskFinished()`. */
function _IsLinkTaskFinished(): boolean {
  return true;
}

/** 1:1 decomp `gLinkPlayers[i]`. */
function _setLinkPlayerId(_idx: number, _id: number): void {
  // R3 debt.
}

function _getLinkPlayerVersion(_idx: number): number {
  return VERSION_EMERALD;
}

/** 1:1 decomp `SendBlock(mask, src, size)`. */
function _SendBlock(_mask: number, _src: unknown, _size: number): void {
  // R3 debt: link block send.
}

/** 1:1 decomp `BitmaskAllOtherLinkPlayers()`. */
function _BitmaskAllOtherLinkPlayers(): number {
  return 0;
}

/** 1:1 decomp `GetBlockReceivedStatus()`. */
function _GetBlockReceivedStatus(): number {
  return 0;
}

/** 1:1 decomp `ResetBlockReceivedFlags()`. */
function _ResetBlockReceivedFlags(): void {
  // R3 debt.
}

/** 1:1 decomp `CreateTask(taskFn, priority)`. */
function _CreateTask(_taskFn: () => void, _priority: number): number {
  return -1;
}

/** 1:1 decomp `InitLinkBattleVsScreen` task fn. */
function _InitLinkBattleVsScreen(): void {
  // R3 debt: VS screen display.
}

/** 1:1 decomp `RecordedBattle_SetFrontierPassFlagFromHword(hword)`. */
function _RecordedBattle_SetFrontierPassFlagFromHword(_hword: number): void {
  // R3 debt.
}

/** 1:1 decomp `SetDeoxysStats()`. */
function _SetDeoxysStats(): void {
  // R3 debt: Deoxys form-specific stats.
}

/** 1:1 decomp `SetPlayerBerryDataInBattleStruct()` (battle_main.c:753-785). */
function _SetPlayerBerryDataInBattleStruct(): void {
  // 1:1 decomp: copy player Enigma Berry data into gBattleStruct.
  // R3 debt: full IsEnigmaBerryValid + GetBerryInfo cascade.
}

/** 1:1 decomp `SetAllPlayersBerryData()` (battle_main.c:787-894). */
function _SetAllPlayersBerryData(): void {
  // 1:1 decomp: init gEnigmaBerries[0..3] from the player Enigma berry or the default.
  // R3 debt.
}

/** 1:1 decomp `BufferPartyVsScreenHealth_AtStart()` (= K19 wire). */
function _BufferPartyVsScreenHealth_AtStart(): void {
  const m = (globalThis as Record<string, unknown>).__battleVBlankHelpers as {
    BufferPartyVsScreenHealth_AtStart?: () => void;
  } | undefined;
  m?.BufferPartyVsScreenHealth_AtStart?.();
}

/** 1:1 decomp `TryCorrectShedinjaLanguage(mon)` (= K21 wire). */
function _TryCorrectShedinjaLanguage(_mon: unknown): void {
  const m = (globalThis as Record<string, unknown>).__battleTurnDispatch as {
    TryCorrectShedinjaLanguage?: (mon: unknown) => void;
  } | undefined;
  m?.TryCorrectShedinjaLanguage?.(_mon);
}

/** 1:1 decomp `InitBattleControllers()` (battle_controllers.c:81).
 *  Wired to battle-controllers-init.ts (sets gBattleMainFunc = BeginBattleIntro
 *  + installs SetControllerToPlayer/Opponent in the shared table). */
function _InitBattleControllers(): void {
  _InitBattleControllersImpl();
}

/** 1:1 decomp `RecordedBattle_SetTrainerInfo()`. */
function _RecordedBattle_SetTrainerInfo(): void {
  // R3 debt.
}

/** 1:1 decomp `BattleInitAllSprites(ptr1, ptr2)` (battle_gfx_sfx_util.c) — case 3 =
 *  `gHealthboxSpriteIds[battler] = CreateBattlerHealthboxSprites(battler)`. Our
 *  healthbox creation is ASYNC (assets) → the `initAllHealthboxes` state machine
 *  (battle-healthbox-l, decomp model) kicks off + returns done; we relay its bool
 *  (= stays in case 18 until done, as the decomp spreads the creation over
 *  frames). If the healthbox module is not loaded → return true (no blocking). */
function _BattleInitAllSprites(_ptr1: number, _ptr2: number): boolean {
  // MIRROR SWITCH (2026-06-10): the REAL 1:1 BattleInitAllSprites machine
  // (src/game/battle_gfx_sfx_util.ts, cases 0-6 = healthboxes + shadows) replaces
  // the former initAllHealthboxes shortcut. Fallback if the module is not loaded.
  const gfx = (globalThis as { __battleGfxSfxUtil?: { BattleInitAllSpritesTick?: () => boolean } }).__battleGfxSfxUtil;
  if (gfx?.BattleInitAllSpritesTick) return gfx.BattleInitAllSpritesTick();
  const hb = (globalThis as { __battleHealthbox?: { initAllHealthboxes?: () => boolean } }).__battleHealthbox;
  if (!hb?.initAllHealthboxes) return true;
  return hb.initAllHealthboxes();
}

/** 1:1 decomp `BattleMainCB1` + `BattleMainCB2` (= K22 wire). */
function _BattleMainCB1(): void {
  const m = (globalThis as Record<string, unknown>).__battleCB2 as {
    BattleMainCB1?: () => void;
  } | undefined;
  m?.BattleMainCB1?.();
}

function _BattleMainCB2(): void {
  const m = (globalThis as Record<string, unknown>).__battleCB2 as {
    BattleMainCB2?: () => void;
  } | undefined;
  m?.BattleMainCB2?.();
}

/** 1:1 decomp `gMain.callback1` setter (= K8 wire). */
function _setMainCallback1(cb: (() => void) | null): void {
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    setMainCallback1?: (cb: (() => void) | null) => void;
    setPreBattleCallback1?: (cb: (() => void) | null) => void;
    getMainCallback1?: () => (() => void) | null;
  } | undefined;
  // 1:1 decomp lines 1139-1140: gPreBattleCallback1 = gMain.callback1;
  // gMain.callback1 = BattleMainCB1.
  m?.setPreBattleCallback1?.(m?.getMainCallback1?.() ?? null);
  m?.setMainCallback1?.(cb);
}

// (_SetMainCallback2/_RunTasks/_AnimateSprites/_BuildOamBuffer: REAL versions at the top of the file — C8 stubs removed, one less debt.)

// ─── FindLinkBattleMaster (897-951) — 1:1 decomp ───────────────────────────

/** 1:1 decomp `FindLinkBattleMaster(numPlayers, multiPlayerId)`
 *  (battle_main.c:897-951). Determines the master link battle by version
 *  + multiplayerId.
 *
 *  3 cases:
 *  1) Player 1 minimum version (0x100) → player 1 master
 *  2) All players on the same version → player 1 master
 *  3) Lowest index with highest version → master
 *
 *  Sets BATTLE_TYPE_IS_MASTER + BATTLE_TYPE_TRAINER flags. */
export function FindLinkBattleMaster(numPlayers: number, multiPlayerId: number): void {
  let found = 0;

  // 1:1 decomp lines 901-909: player 1 minimum version (0x100).
  if (_getBlockRecvBuffer(0, 0) === 0x100) {
    if (multiPlayerId === 0) {
      setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_IS_MASTER | BATTLE_TYPE_TRAINER_LOCAL);
    } else {
      setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_TRAINER_LOCAL);
    }
    found++;
  }

  if (found === 0) {
    // 1:1 decomp lines 911-929: all players on the same version → player 1 master.
    let i: number;
    for (i = 0; i < numPlayers; i++) {
      if (_getBlockRecvBuffer(0, 0) !== _getBlockRecvBuffer(i, 0)) break;
    }

    if (i === numPlayers) {
      if (multiPlayerId === 0) {
        setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_IS_MASTER | BATTLE_TYPE_TRAINER_LOCAL);
      } else {
        setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_TRAINER_LOCAL);
      }
      found++;
    }

    if (found === 0) {
      // 1:1 decomp lines 933-949: lowest index, highest version master.
      for (i = 0; i < numPlayers; i++) {
        if (_getBlockRecvBuffer(i, 0) === 0x300 && i !== multiPlayerId) {
          if (i < multiPlayerId) break;
        }
        if (_getBlockRecvBuffer(i, 0) > 0x300 && i !== multiPlayerId) break;
      }

      if (i === numPlayers) {
        setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_IS_MASTER | BATTLE_TYPE_TRAINER_LOCAL);
      } else {
        setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_TRAINER_LOCAL);
      }
    }
  }
}

// ─── CB2_HandleStartBattle (953-1159) — 1:1 decomp ─────────────────────────

/** 1:1 decomp `CB2_HandleStartBattle()` (battle_main.c:953-1159). State machine
 *  18 cases for the link battle handshake. Non-link path: skip to case 15. */
export function CB2_HandleStartBattle(): void {
  _RunTasks();
  _AnimateSprites();
  _BuildOamBuffer();

  const playerMultiplayerId = _GetMultiplayerId();
  gBattleScripting.multiplayerId = playerMultiplayerId;
  const enemyMultiplayerId = playerMultiplayerId ^ BIT_SIDE;

  switch (gBattleCommunication[MULTIUSE_STATE]) {
    case 0:
      // 1:1 decomp lines 968-980.
      if (!_IsDma3ManagerBusyWithBgCopy()) {
        _ShowBg(0); _ShowBg(1); _ShowBg(2); _ShowBg(3);
        _FillAroundBattleWindows();
        gBattleCommunication[MULTIUSE_STATE] = 1;
      }
      if (_getWirelessCommType()) _LoadWirelessStatusIndicatorSpriteGfx();
      break;
    case 1:
      // 1:1 decomp lines 981-1014: link path vs offline path.
      if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
        if (_getReceivedRemoteLinkPlayers()) {
          if (_IsLinkTaskFinished()) {
            // Set version signature 0x300 (= Emerald).
            // R3 debt: gBattleStruct.multiBuffer.linkBattlerHeader.versionSignatureLo/Hi.
            _BufferPartyVsScreenHealth_AtStart();
            _SetPlayerBerryDataInBattleStruct();

            if (gTrainerBattleOpponent_A === TRAINER_UNION_ROOM) {
              _setLinkPlayerId(0, 0);
              _setLinkPlayerId(1, 1);
            }

            _SendBlock(_BitmaskAllOtherLinkPlayers(), null, 0);
            gBattleCommunication[MULTIUSE_STATE] = 2;
          }
          if (_getWirelessCommType()) _CreateWirelessStatusIndicatorSprite(0, 0);
        }
      } else {
        // Offline path: skip to case 15.
        if (!(gBattleTypeFlags & BATTLE_TYPE_RECORDED)) {
          setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_IS_MASTER);
        }
        gBattleCommunication[MULTIUSE_STATE] = 15;
        _SetAllPlayersBerryData();
      }
      break;
    case 2:
      // 1:1 decomp lines 1015-1034: recv version signature + VS task setup.
      if ((_GetBlockReceivedStatus() & 3) === 3) {
        _ResetBlockReceivedFlags();
        FindLinkBattleMaster(2, playerMultiplayerId);
        _SetAllPlayersBerryData();
        const taskId = _CreateTask(_InitLinkBattleVsScreen, 0);
        void taskId;  // R3 debt: gTasks setup.
        _RecordedBattle_SetFrontierPassFlagFromHword(_getBlockRecvBuffer(playerMultiplayerId, 1));
        _RecordedBattle_SetFrontierPassFlagFromHword(_getBlockRecvBuffer(enemyMultiplayerId, 1));
        _SetDeoxysStats();
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 3:
      // 1:1 decomp lines 1035-1043: send Pokemon 1-2.
      if (_IsLinkTaskFinished()) {
        _SendBlock(_BitmaskAllOtherLinkPlayers(), null /* gPlayerParty */, 200 * 2);
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 4:
      // 1:1 decomp lines 1044-1052: recv Pokemon 1-2.
      if ((_GetBlockReceivedStatus() & 3) === 3) {
        _ResetBlockReceivedFlags();
        // R3 debt: memcpy gEnemyParty from gBlockRecvBuffer.
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 7:
      if (_IsLinkTaskFinished()) {
        _SendBlock(_BitmaskAllOtherLinkPlayers(), null /* gPlayerParty[2] */, 200 * 2);
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 8:
      if ((_GetBlockReceivedStatus() & 3) === 3) {
        _ResetBlockReceivedFlags();
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 11:
      if (_IsLinkTaskFinished()) {
        _SendBlock(_BitmaskAllOtherLinkPlayers(), null /* gPlayerParty[4] */, 200 * 2);
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 12:
      if ((_GetBlockReceivedStatus() & 3) === 3) {
        _ResetBlockReceivedFlags();
        // 1:1 decomp lines 1085-1090: Shedinja language correction per mon.
        for (let i = 0; i < 6; i++) {
          _TryCorrectShedinjaLanguage(null);  // gEnemyParty[i]
        }
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 15:
      // 1:1 decomp lines 1094-1115: init battle controllers + check Emerald version.
      _InitBattleControllers();
      _RecordedBattle_SetTrainerInfo();
      gBattleCommunication[SPRITES_INIT_STATE1] = 0;
      gBattleCommunication[SPRITES_INIT_STATE2] = 0;

      if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
        let i = 0;
        for (; i < 2 && (_getLinkPlayerVersion(i) & 0xFF) === VERSION_EMERALD; i++);
        if (i === 2) gBattleCommunication[MULTIUSE_STATE] = 16;
        else gBattleCommunication[MULTIUSE_STATE] = 18;
      } else {
        gBattleCommunication[MULTIUSE_STATE] = 18;
      }
      break;
    case 16:
      // 1:1 decomp lines 1117-1124: send RNG seed for recorded battle.
      if (_IsLinkTaskFinished()) {
        _SendBlock(_BitmaskAllOtherLinkPlayers(), null /* gRecordedBattleRngSeed */, 4);
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 17:
      // 1:1 decomp lines 1125-1134: recv RNG seed.
      if ((_GetBlockReceivedStatus() & 3) === 3) {
        _ResetBlockReceivedFlags();
        if (!(gBattleTypeFlags & BATTLE_TYPE_IS_MASTER)) {
          // R3 debt: memcpy gRecordedBattleRngSeed.
        }
        gBattleCommunication[MULTIUSE_STATE]++;
      }
      break;
    case 18:
      // 1:1 decomp lines 1135-1145: finish, start battle.
      if (_BattleInitAllSprites(SPRITES_INIT_STATE1, SPRITES_INIT_STATE2)) {
        _setMainCallback1(_BattleMainCB1);
        _SetMainCallback2(_BattleMainCB2);
        if (gBattleTypeFlags & BATTLE_TYPE_LINK) {
          setBattleTypeFlags(gBattleTypeFlags | BATTLE_TYPE_LINK_IN_BATTLE);
        }
      }
      break;
    // 1:1 decomp lines 1146-1157: delays cases 5/9/13 + waits 6/10/14.
    case 5:
    case 9:
    case 13:
      gBattleCommunication[MULTIUSE_STATE]++;
      gBattleCommunication[1] = 1;
      // 1:1 decomp: intentional fall through (= immediate decrement of the next case).
      // Extract for TS noFallthroughCasesInSwitch compat.
      _delayWait();
      break;
    case 6:
    case 10:
    case 14:
      _delayWait();
      break;
  }
}

/** 1:1 decomp helper for case 6/10/14 (= extracted to bypass the fallthrough). */
function _delayWait(): void {
  if (--gBattleCommunication[1] === 0) {
    gBattleCommunication[MULTIUSE_STATE]++;
  }
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleLinkStart = {
  FindLinkBattleMaster, CB2_HandleStartBattle,
};

// ─── Battle options helpers (reading gSaveBlock2Ptr.optionsBattle*) ───────────
// Moved back from gba-menu-system (catch-all dissolved). 1:1 decomp: battle_main.c
// reads these options to gate the behaviour (HITMARKER_NO_ANIMATIONS / switch prompt).

/** Returns true if battle animations must be SKIPPED.
 *  **TEMPORARY OVERRIDE (user 2026-05-26)**: as long as the K1 visual cascade
 *  (battle_anim_*.c) is not ported, forces TRUE whatever the user option (menu
 *  Options shows "ON" with no effect; the engine behaves as "OFF" = skips all anims).
 *  To remove when K1 is ported + A/B validation. */
export function IsBattleSceneOff(): boolean {
  return true;
  // 1:1 original decomp (= enabled when the K1 cascade is ported):
  // return ((gSaveBlock2Ptr.optionsBattleSceneOff ?? OPTIONS_BATTLE_SCENE_ON) | 0) === OPTIONS_BATTLE_SCENE_OFF;
}

/** Returns true if the HIT ANIMATIONS (blink + healthbox jiggle) must be
 *  SKIPPED. REAL user option `optionsBattleSceneOff` (1:1 decomp: HITMARKER_NO_ANIMATIONS).
 *  Decoupled from IsBattleSceneOff (forced TRUE to hide the K1 MOVE anims). */
export function IsHitAnimDisabled(): boolean {
  return ((gSaveBlock2Ptr.optionsBattleSceneOff ?? OPTIONS_BATTLE_SCENE_ON) | 0) === OPTIONS_BATTLE_SCENE_OFF;
}

/** Returns the current battle style: 0 = SHIFT (ask before switch), 1 = SET (no prompt). */
export function GetBattleStyle(): number {
  return ((gSaveBlock2Ptr.optionsBattleStyle ?? OPTIONS_BATTLE_STYLE_SHIFT) | 0) & 1;
}

// globalThis bridge for the auto-callbacks / battle code (= eval scope @ts-nocheck).
(globalThis as Record<string, unknown>).IsBattleSceneOff = IsBattleSceneOff;
(globalThis as Record<string, unknown>).IsHitAnimDisabled = IsHitAnimDisabled;
(globalThis as Record<string, unknown>).GetBattleStyle = GetBattleStyle;


// ─── End Link Battle 1:1 (battle_main.c:2177-2383) — former battle-link-end.ts ──
// INERT transcription moved back at the unification (batch 9): link battle =
// not applicable offline, ported for 1:1 completeness (cascades gLinkPlayers/
// SetCloseLinkCallback = explicit R3 debt in the bodies).
import {
  gBattleTypeFlags as _gBattleTypeFlags_BLE,
  gBattleCommunication as _gBattleCommunication_BLE,
  setBattleTypeFlags as _setBattleTypeFlags_BLE,
} from './engine/battle/state';
import {
  BATTLE_TYPE_FRONTIER as _BATTLE_TYPE_FRONTIER_BLE,
  BATTLE_TYPE_MULTI as _BATTLE_TYPE_MULTI_BLE,
} from '../include/battle';
import {
  getRuntime as _getRuntime_BLE, FreeMonSpritesGfx as _FreeMonSpritesGfx_BLE,
  PALETTES_ALL as _PALETTES_ALL_BLE,
} from '../harness/runtime/decomp-globals';

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `BATTLE_TYPE_LINK_IN_BATTLE` (battle.h:60) = bit 5. AUDIT FIX: was bit 18. */
const BATTLE_TYPE_LINK_IN_BATTLE_BLE = 1 << 5;

/** 1:1 decomp `MULTIUSE_STATE` = 0 in _gBattleCommunication_BLE. */
const MULTIUSE_STATE_BLE = 0;

/** 1:1 decomp `RGB_BLACK` = 0. */
const RGB_BLACK = 0;

/** 1:1 decomp `VERSION_EMERALD` = 3 (global.h:10). AUDIT FIX: was 5 (= VERSION_LEAFGREEN). */
const VERSION_EMERALD_BLE = 3;

/** 1:1 decomp `FLAG_SYS_FRONTIER_PASS`. */
const FLAG_SYS_FRONTIER_PASS = 0x864;

// ─── Cascade helpers (= documented R3 debt) ───────────────────────────────

/** 1:1 decomp `SetHBlankCallback(cb)`. */
function _SetHBlankCallback_BLE(_cb: (() => void) | null): void {
  // R3 debt: HBlank callback (= our web runtime uses different mechanisms).
}

/** 1:1 decomp `SetVBlankCallback(cb)`. */
function _SetVBlankCallback_BLE(_cb: (() => void) | null): void {
  // R3 debt: VBlank callback registry.
}

/** 1:1 decomp `SetMainCallback2(cb)`. */
function _SetMainCallback2_BLE(_cb: (() => void) | null): void {
  // R3 debt: CB2 dispatch (= our runtime has no CB2 layer).
}

/** 1:1 decomp `FreeBattleResources()` + `FreeBattleSpritesData()`. */
function _FreeBattleResources_BLE(): void {
  // R3 debt: no-op for our runtime.
}
function _FreeBattleSpritesData_BLE(): void {
  // R3 debt: no-op.
}
function _FreeAllWindowBuffers_BLE(): void {
  // R3 debt: window cleanup.
}
function _CpuFill32_BLE(_value: number, _dest: unknown, _size: number): void {
  // R3 debt: VRAM clear via DMA. Our runtime handles it implicitly.
}

/** 1:1 decomp `BeginNormalPaletteFade(palettes, delay, startY, endY, color)`. */
function _BeginNormalPaletteFade_BLE(palettes: number, delay: number, startY: number, endY: number, color: number): void {
  const rt = _getRuntime_BLE();
  rt?.BeginNormalPaletteFade?.(
    palettes as unknown as string, delay, startY, endY, color as unknown as string,
  );
}

/** 1:1 decomp `gPaletteFade.active`. */
function _isPaletteFadeActive_BLE(): boolean {
  return _getRuntime_BLE()?.gPaletteFade?.active ?? false;
}

/** 1:1 decomp `RecordedBattle_GetFrontierPassFlag()`. */
function _RecordedBattle_GetFrontierPassFlag(): boolean {
  // R3 debt: recorded battle system.
  return false;
}

/** 1:1 decomp `FlagGet(flagId)`. */
function _FlagGet(_flagId: number): boolean {
  const sb1 = (globalThis as { gSaveBlock1Ptr?: { flags?: Uint8Array } }).gSaveBlock1Ptr;
  if (!sb1?.flags) return false;
  return (sb1.flags[Math.floor(_flagId / 8)] & (1 << (_flagId % 8))) !== 0;
}

/** 1:1 decomp `gLinkPlayers[i].version`. */
function _getLinkPlayerVersion_BLE(_idx: number): number {
  // R3 debt: link players data. For now: assume Emerald.
  return VERSION_EMERALD_BLE;
}

/** 1:1 decomp `gReceivedRemoteLinkPlayers`. */
function _getReceivedRemoteLinkPlayers_BLE(): number {
  // R3 debt: link players counter.
  return 0;
}

/** 1:1 decomp `gMain.anyLinkBattlerHasFrontierPass`. */
let _gMain_anyLinkBattlerHasFrontierPass = false;

/** 1:1 decomp `gWirelessCommType`. */
function _getWirelessCommType_BLE(): number {
  return 0;  // No wireless.
}

/** 1:1 decomp `CreateTask(taskFn, priority)`. */
function _CreateTask_BLE(_taskFn: () => void, _priority: number): number {
  // R3 debt: task creation via runtime.
  return -1;
}

/** 1:1 decomp `Task_ReconnectWithLinkPlayers` task function. */
function _Task_ReconnectWithLinkPlayers(): void {
  // R3 debt: link reconnect task.
}

/** 1:1 decomp `FuncIsActiveTask(taskFn)`. */
function _FuncIsActiveTask(_taskFn: () => void): boolean {
  // R3 debt: check whether the task is active.
  return false;
}

/** 1:1 decomp `IsLinkTaskFinished()`. */
function _IsLinkTaskFinished_BLE(): boolean {
  return true;  // No link = always finished.
}

/** 1:1 decomp `SetLinkStandbyCallback()`. */
function _SetLinkStandbyCallback(): void {
  // R3 debt.
}

/** 1:1 decomp `BattlePutTextOnWindow(text, windowId)`. */
function _BattlePutTextOnWindow(_text: number | string, _windowId: number): void {
  // R3 debt: window text print.
}

/** 1:1 decomp `IsTextPrinterActive(windowId)`. */
function _IsTextPrinterActive(_windowId: number): boolean {
  return false;
}

/** 1:1 decomp `SetCloseLinkCallback()`. */
function _SetCloseLinkCallback(): void {
  // R3 debt.
}

/** 1:1 decomp `LoadChosenBattleElement(i)`.
 *  @body-parity-ok stub accepted: link _BLE cascade, out of the solo scope */
function _LoadChosenBattleElement(_i: number): void {
  // R3 debt: battle element load (= BG / tilemap / palette).
}

/** 1:1 decomp `ScanlineEffect_Clear()`. */
function _ScanlineEffect_Clear(): void {
  // R3 debt: scanline effect cleanup.
}

/** 1:1 decomp `ResetPaletteFade()`. */
function _ResetPaletteFade_BLE(): void {
  // R3 debt: palette fade state reset.
}

/** 1:1 decomp `InitBattleBgsVideo()`. */
function _InitBattleBgsVideo_BLE(): void {
  // R3 debt: battle BG setup.
}

/** 1:1 decomp `LoadCompressedPalette(gBattleTextboxPalette, BG_PLTT_ID(0),
 *  2 * PLTT_SIZE_4BPP)` (battle_bg.c:864). Purged the "R3 debt" patch:
 *  delegates to the REAL engine function (src/palette.ts). The call site passes `null`
 *  (the decomp asset `gBattleTextboxPalette` is loaded ASYNC elsewhere —
 *  battle_bg.ts loadBattleTextbox — whereas this link path `CB2_InitEndLinkBattle`
 *  is synchronous), so we resolve the decomp symbol. If the asset registry does not
 *  know it (link path outside solo-core), the real function no-ops cleanly instead
 *  of the fake stub. */
function _LoadCompressedPalette(data: unknown, offset: number, size: number): void {
  LoadCompressedPalette((data as Uint8Array | string) ?? 'gBattleTextboxPalette', offset, size);
}
function _LoadBattleMenuWindowGfx(): void {
  // R3 debt.
}

/** 1:1 decomp `ResetSpriteData()` + `ResetTasks()`. */
function _ResetSpriteData_BLE(): void {
  const r = _getRuntime_BLE();
  r?.gSprites?.fill(undefined);
}
function _ResetTasks_BLE(): void {
  const r = _getRuntime_BLE();
  r?.ResetTasks();
}

/** 1:1 decomp `DrawBattleEntryBackground()`.
 *  @body-parity-ok stub accepted: link _BLE cascade, out of the solo scope */
function _DrawBattleEntryBackground(): void {
  // R3 debt: battle entry BG draw.
}

/** 1:1 decomp `FreeAllSpritePalettes()`. */
function _FreeAllSpritePalettes_BLE(): void {
  // R3 debt.
}

/** 1:1 decomp `InitLinkBattleVsScreen` task fn. */
function _InitLinkBattleVsScreen_BLE(): void {
  // R3 debt: VS screen display task.
}

/** 1:1 decomp `BufferPartyVsScreenHealth_AtEnd(taskId)`. */
function _BufferPartyVsScreenHealth_AtEnd(_taskId: number): void {
  // K19 partial wire.
  const m = (globalThis as Record<string, unknown>).__battleVBlankHelpers as {
    BufferPartyVsScreenHealth_AtEnd?: (taskId: number) => void;
  } | undefined;
  m?.BufferPartyVsScreenHealth_AtEnd?.(_taskId);
}

/** 1:1 decomp `SetGpuReg(reg, value)`. */
function _SetGpuReg_BLE(reg: number, value: number): void {
  const rt = _getRuntime_BLE();
  rt?.SetGpuReg?.(reg, value);
}

/** 1:1 decomp WIN_RANGE macro. */
function _WIN_RANGE(a: number, b: number): number {
  return ((a & 0xFF) << 8) | (b & 0xFF);
}

// REG_OFFSET_* constants (= io_reg.h).
const REG_OFFSET_MOSAIC_BLE = 0x4C;
const REG_OFFSET_WIN0H_BLE = 0x40;
const REG_OFFSET_WIN0V_BLE = 0x44;
const REG_OFFSET_WININ_BLE = 0x48;
const REG_OFFSET_WINOUT_BLE = 0x4A;

// Display constants.
const DISPLAY_WIDTH_BLE = 240;
const DISPLAY_HEIGHT_BLE = 160;

// ─── CB2_InitEndLinkBattle (2177-2252) — 1:1 decomp ────────────────────────

/** 1:1 decomp `CB2_InitEndLinkBattle()` (battle_main.c:2177-2252).
 *  Entry CB2 link battle end setup: clear VRAM + set up WIN + scanline + tasks. */
export function CB2_InitEndLinkBattle(): void {
  _SetHBlankCallback_BLE(null);
  _SetVBlankCallback_BLE(null);
  _setBattleTypeFlags_BLE(_gBattleTypeFlags_BLE & ~BATTLE_TYPE_LINK_IN_BATTLE_BLE);

  if (_gBattleTypeFlags_BLE & _BATTLE_TYPE_FRONTIER_BLE) {
    // Frontier path: direct exit.
    const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
      getMainSavedCallback?: () => (() => void) | null;
    } | undefined;
    _SetMainCallback2_BLE(m?.getMainSavedCallback?.() ?? null);
    _FreeBattleResources_BLE();
    _FreeBattleSpritesData_BLE();
    _FreeMonSpritesGfx_BLE();
  } else {
    // Standard link battle end: full VS screen setup.
    _CpuFill32_BLE(0, null /* VRAM */, 0x18000 /* VRAM_SIZE */);

    _SetGpuReg_BLE(REG_OFFSET_MOSAIC_BLE, 0);
    _SetGpuReg_BLE(REG_OFFSET_WIN0H_BLE, DISPLAY_WIDTH_BLE);
    _SetGpuReg_BLE(REG_OFFSET_WIN0V_BLE, _WIN_RANGE(DISPLAY_HEIGHT_BLE / 2, DISPLAY_HEIGHT_BLE / 2 + 1));
    _SetGpuReg_BLE(REG_OFFSET_WININ_BLE, 0);
    _SetGpuReg_BLE(REG_OFFSET_WINOUT_BLE, 0);

    // Sync battleVBlankState.
    const vbm = (globalThis as Record<string, unknown>).__battleVBlankHelpers as {
      battleVBlankState?: {
        bg0_x: number; bg0_y: number; bg1_x: number; bg1_y: number;
        bg2_x: number; bg2_y: number; bg3_x: number; bg3_y: number;
        win0h: number; win0v: number; win1h: number; win1v: number;
      };
    } | undefined;
    if (vbm?.battleVBlankState) {
      vbm.battleVBlankState.win0h = DISPLAY_WIDTH_BLE;
      vbm.battleVBlankState.win0v = _WIN_RANGE(DISPLAY_HEIGHT_BLE / 2, DISPLAY_HEIGHT_BLE / 2 + 1);
      vbm.battleVBlankState.bg0_x = 0; vbm.battleVBlankState.bg0_y = 0;
      vbm.battleVBlankState.bg1_x = 0; vbm.battleVBlankState.bg1_y = 0;
      vbm.battleVBlankState.bg2_x = 0; vbm.battleVBlankState.bg2_y = 0;
      vbm.battleVBlankState.bg3_x = 0; vbm.battleVBlankState.bg3_y = 0;
    }

    _ScanlineEffect_Clear();

    // 1:1 decomp lines 2205-2218: scanline buffer fill.
    // R3 debt: gScanlineEffectRegBuffers full setup (= scrolling parallax).

    _ResetPaletteFade_BLE();
    _InitBattleBgsVideo_BLE();
    _LoadCompressedPalette(null /* gBattleTextboxPalette */, 0, 64);
    _LoadBattleMenuWindowGfx();
    _ResetSpriteData_BLE();
    _ResetTasks_BLE();
    _DrawBattleEntryBackground();
    _SetGpuReg_BLE(REG_OFFSET_WINOUT_BLE, 0x3F);  // WINOUT_WIN01_BG_ALL + OBJ + CLR
    _FreeAllSpritePalettes_BLE();
    // gReservedSpritePaletteCount = MAX_BATTLERS_COUNT.
    _SetVBlankCallback_BLE(_getVBlankCB_Battle());

    // 1:1 decomp lines 2242-2247: create VS screen task + buffer health.
    const taskId = _CreateTask_BLE(_InitLinkBattleVsScreen_BLE, 0);
    // gTasks[taskId].data[1] = 0x10E, data[2] = 0x5A, data[5] = 1.
    _BufferPartyVsScreenHealth_AtEnd(taskId);

    _SetMainCallback2_BLE(CB2_EndLinkBattle);
    _gBattleCommunication_BLE[MULTIUSE_STATE] = 0;
  }
}

/** Lazy wire to K19 VBlankCB_Battle. */
function _getVBlankCB_Battle(): (() => void) | null {
  const m = (globalThis as Record<string, unknown>).__battleVBlankHelpers as {
    VBlankCB_Battle?: () => void;
  } | undefined;
  return m?.VBlankCB_Battle ?? null;
}

// ─── CB2_EndLinkBattle (2254-2262) — 1:1 decomp ────────────────────────────

/** 1:1 decomp `CB2_EndLinkBattle()` (battle_main.c:2254-2262).
 *  Main CB2 link end: step state machine + anim + tasks. */
export function CB2_EndLinkBattle(): void {
  EndLinkBattleInSteps();
  // R3 debt: AnimateSprites + BuildOamBuffer + RunTextPrinters + UpdatePaletteFade
  // + RunTasks (= runtime handles it implicitly).
}

// ─── EndLinkBattleInSteps (2264-2383) — 1:1 decomp ─────────────────────────

/** 1:1 decomp `EndLinkBattleInSteps()` (battle_main.c:2264-2383). State
 *  machine 10 cases for link battle end. */
export function EndLinkBattleInSteps(): void {
  switch (_gBattleCommunication_BLE[MULTIUSE_STATE]) {
    case 0:
      // 1:1 decomp lines 2270-2276.
      _ShowBg_BLE(0); _ShowBg_BLE(1); _ShowBg_BLE(2);
      _gBattleCommunication_BLE[1] = 0xFF;
      _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      break;
    case 1:
      // 1:1 decomp lines 2277-2283: countdown → fade.
      if (--_gBattleCommunication_BLE[1] === 0) {
        _BeginNormalPaletteFade_BLE(_PALETTES_ALL_BLE, 0, 0, 16, RGB_BLACK);
        _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      }
      break;
    case 2:
      // 1:1 decomp lines 2284-2333: palette fade end → branch.
      if (!_isPaletteFadeActive_BLE()) {
        let battlerCount: number;
        _gMain_anyLinkBattlerHasFrontierPass = _RecordedBattle_GetFrontierPassFlag();

        if (_gBattleTypeFlags_BLE & _BATTLE_TYPE_MULTI_BLE) battlerCount = 4;
        else battlerCount = 2;

        // 1:1 decomp line 2296: check Emerald version on all players.
        let i = 0;
        for (; i < battlerCount && (_getLinkPlayerVersion_BLE(i) & 0xFF) === VERSION_EMERALD_BLE; i++);

        const sb2 = (globalThis as { gSaveBlock2Ptr?: { frontier?: { disableRecordBattle?: boolean } } }).gSaveBlock2Ptr;
        const disableRecord = sb2?.frontier?.disableRecordBattle ?? false;

        if (!disableRecord && i === battlerCount) {
          if (_FlagGet(FLAG_SYS_FRONTIER_PASS)) {
            // 1:1 decomp lines 2300-2305: ask the player to record the battle.
            _FreeAllWindowBuffers_BLE();
            _SetMainCallback2_BLE(_CB2_InitAskRecordBattle);
          } else if (!_gMain_anyLinkBattlerHasFrontierPass) {
            // 1:1 decomp lines 2306-2313: no record possible → exit.
            const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
              getMainSavedCallback?: () => (() => void) | null;
            } | undefined;
            _SetMainCallback2_BLE(m?.getMainSavedCallback?.() ?? null);
            _FreeBattleResources_BLE();
            _FreeBattleSpritesData_BLE();
            _FreeMonSpritesGfx_BLE();
          } else if (_getReceivedRemoteLinkPlayers_BLE() === 0) {
            // 1:1 decomp lines 2314-2320: reconnect with link players.
            _CreateTask_BLE(_Task_ReconnectWithLinkPlayers, 5);
            _gBattleCommunication_BLE[MULTIUSE_STATE]++;
          } else {
            _gBattleCommunication_BLE[MULTIUSE_STATE]++;
          }
        } else {
          const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
            getMainSavedCallback?: () => (() => void) | null;
          } | undefined;
          _SetMainCallback2_BLE(m?.getMainSavedCallback?.() ?? null);
          _FreeBattleResources_BLE();
          _FreeBattleSpritesData_BLE();
          _FreeMonSpritesGfx_BLE();
        }
      }
      break;
    case 3:
      // 1:1 decomp lines 2335-2343: VRAM clear + load element + fade in.
      _CpuFill32_BLE(0, null /* VRAM */, 0x18000);
      for (let i = 0; i < 2; i++) _LoadChosenBattleElement(i);
      _BeginNormalPaletteFade_BLE(_PALETTES_ALL_BLE, 0, 16, 0, RGB_BLACK);
      _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      break;
    case 4:
      if (!_isPaletteFadeActive_BLE()) _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      break;
    case 5:
      if (!_FuncIsActiveTask(_Task_ReconnectWithLinkPlayers)) {
        _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      }
      break;
    case 6:
      if (_IsLinkTaskFinished_BLE()) {
        _SetLinkStandbyCallback();
        _BattlePutTextOnWindow(0 /* gText_LinkStandby3 */, 0 /* B_WIN_MSG */);
        _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      }
      break;
    case 7:
      if (!_IsTextPrinterActive(0)) {
        if (_IsLinkTaskFinished_BLE()) _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      }
      break;
    case 8:
      if (!_getWirelessCommType_BLE()) _SetCloseLinkCallback();
      _gBattleCommunication_BLE[MULTIUSE_STATE]++;
      break;
    case 9:
      if (!_gMain_anyLinkBattlerHasFrontierPass
          || _getWirelessCommType_BLE()
          || _getReceivedRemoteLinkPlayers_BLE() !== 1) {
        _gMain_anyLinkBattlerHasFrontierPass = false;
        const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
          getMainSavedCallback?: () => (() => void) | null;
        } | undefined;
        _SetMainCallback2_BLE(m?.getMainSavedCallback?.() ?? null);
        _FreeBattleResources_BLE();
        _FreeBattleSpritesData_BLE();
        _FreeMonSpritesGfx_BLE();
      }
      break;
  }
}

/** 1:1 decomp `ShowBg(bgId)`. */
function _ShowBg_BLE(_bgId: number): void {
  // R3 debt: wired to gba-window-system.ShowBg.
}

/** 1:1 decomp `CB2_InitAskRecordBattle()` (battle_main.c:2417). */
function _CB2_InitAskRecordBattle(): void {
  // R3 debt: full record battle prompt setup. Massive cascade toward
  // CB2_AskRecordBattle + AskRecordBattle + AskRecordBattleYesNo etc.
  console.warn('[battle-link-end] CB2_InitAskRecordBattle — full record system not yet ported (R3 debt)');
}

// ─── Devtools expose ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__battleLinkEnd = {
  CB2_InitEndLinkBattle, CB2_EndLinkBattle, EndLinkBattleInSteps,
};
