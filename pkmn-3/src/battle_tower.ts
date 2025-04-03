/**
 * battle_tower.ts — 1:1 mirror of `refs/pokeemeraude/src/battle_tower.c`.
 *
 * PARTIAL port. Ported so far:
 *   - `GetCurrentBattleTowerWinStreak` (used by tv.c).
 *   - MULTI STEVEN (multi-battle milestone, critical path): `sStevenMons`,
 *     `FillPartnerParty` (branch TRAINER_STEVEN_PARTNER), `DoSpecialTrainerBattle`
 *     (case SPECIAL_BATTLE_STEVEN), + 1:1 refs `Task_StartBattleAfterTransition` /
 *     `HandleSpecialTrainerBattleEnd`.
 * The rest of battle_tower.c (frontier: ~80 fns) = dedicated FRONTIER wave.
 */

import { MAX_STREAK, SPECIAL_BATTLE_STEVEN } from '../include/constants/battle_frontier';
import { TRAINER_STEVEN_PARTNER } from '../include/constants/trainers';
import { TRAINER_STEVEN, TRAINER_MAXIE_MOSSDEEP, TRAINER_TABITHA_MOSSDEEP } from '../include/constants/opponents';
import { MULTI_PARTY_SIZE, PARTY_SIZE, MAX_MON_MOVES, MALE } from '../include/constants/global';
import { NUM_STATS, MAX_PER_STAT_IVS, OT_ID_PRESET, NATURE_BRAVE, NATURE_IMPISH, NATURE_ADAMANT } from '../include/constants/pokemon';
import { SPECIES_METANG, SPECIES_SKARMORY, SPECIES_AGGRON } from '../include/constants/species';
import {
  MOVE_LIGHT_SCREEN, MOVE_PSYCHIC, MOVE_REFLECT, MOVE_METAL_CLAW,
  MOVE_TOXIC, MOVE_AERIAL_ACE, MOVE_PROTECT, MOVE_STEEL_WING,
  MOVE_THUNDER, MOVE_SOLAR_BEAM, MOVE_DRAGON_CLAW,
} from '../include/constants/moves';
import { LOCALID_NONE } from '../include/constants/event_objects';
import { MON_DATA_HP_EV, MON_DATA_OT_NAME, MON_DATA_OT_GENDER } from '../include/pokemon';
import { Random32 } from '../include/random';
import { CreateMon, SetMonMoveSlot, CalculateMonStats, IsShinyOtIdPersonality, GetNatureFromPersonality } from './pokemon';
import { gPlayerParty, SetMonData } from './engine/battle/party-storage';
import {
  configureTrainerBattleCore, TRAINER_BATTLE_SET_TRAINER_A, TRAINER_BATTLE_SET_TRAINER_B,
  type TrainerArgSource,
} from './battle_setup';
import { gBattleScripting, setBattleTypeFlags } from './engine/battle/state';
import { VarGet } from './event_data';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { getRuntime } from '../harness/runtime/decomp-globals';

// ─── BATTLE_TYPE_* (1:1 decomp include/constants/battle.h) ──────────────────
const BATTLE_TYPE_DOUBLE = 1 << 0;          // battle.h:59
const BATTLE_TYPE_TRAINER = 1 << 3;         // battle.h:62
const BATTLE_TYPE_MULTI = 1 << 6;           // battle.h:65
const BATTLE_TYPE_TWO_OPPONENTS = 1 << 15;  // battle.h:74
const BATTLE_TYPE_INGAME_PARTNER = 1 << 22; // battle.h:81

/** 1:1 decomp `VAR_0x8004` (special var — gSpecialVar_0x8004). */
const VAR_0x8004 = 0x8004;

/** 1:1 decomp `#define STEVEN_OTID 61226` (battle_tower.c:3006). */
const STEVEN_OTID = 61226;

/**
 * 1:1 decomp `sStevenMons[MULTI_PARTY_SIZE]` (battle_tower.c:765-799): the team
 * lent by Steven for the Mossdeep multi battle (Metang/Skarmory/Aggron).
 * Struct: { u16 species; u8 fixedIV; u8 level; u8 nature; u8 evs[NUM_STATS]; u16 moves[MAX_MON_MOVES]; }.
 */
interface StevenMon {
  species: number;
  fixedIV: number;
  level: number;
  nature: number;
  evs: number[];        // [NUM_STATS]
  moves: number[];      // [MAX_MON_MOVES]
}
const sStevenMons: StevenMon[] = [
  {
    species: SPECIES_METANG,
    fixedIV: MAX_PER_STAT_IVS,
    level: 42,
    nature: NATURE_BRAVE,
    evs: [0, 252, 252, 0, 6, 0],
    moves: [MOVE_LIGHT_SCREEN, MOVE_PSYCHIC, MOVE_REFLECT, MOVE_METAL_CLAW],
  },
  {
    species: SPECIES_SKARMORY,
    fixedIV: MAX_PER_STAT_IVS,
    level: 43,
    nature: NATURE_IMPISH,
    evs: [252, 0, 0, 0, 6, 252],
    moves: [MOVE_TOXIC, MOVE_AERIAL_ACE, MOVE_PROTECT, MOVE_STEEL_WING],
  },
  {
    species: SPECIES_AGGRON,
    fixedIV: MAX_PER_STAT_IVS,
    level: 44,
    nature: NATURE_ADAMANT,
    evs: [0, 252, 0, 0, 252, 6],
    moves: [MOVE_THUNDER, MOVE_PROTECT, MOVE_SOLAR_BEAM, MOVE_DRAGON_CLAW],
  },
];

/** 1:1 decomp `gTrainers[TRAINER_STEVEN].trainerName` (battle_tower.c:3041) — the OT name
 *  set on the Pokémon lent by Steven. Port home: `gameDataTrainers` (same trainer data
 *  as battle_message `_resolveTrainerNameFr`). Fallback = derived from the KEY
 *  ('TRAINER_STEVEN' → 'STEVEN'), never a hard-coded decomp literal. */
function _stevenTrainerName(): string {
  const dt = (globalThis as { gameDataTrainers?: Record<string, { trainerName?: string; name?: string }> }).gameDataTrainers;
  const t = dt?.['TRAINER_STEVEN'];
  return t?.trainerName ?? t?.name ?? 'TRAINER_STEVEN'.replace(/^TRAINER_/, '');
}

/**
 * 1:1 decomp `static void FillPartnerParty(u16 trainerId)` (battle_tower.c:3008-3120).
 * Only the `TRAINER_STEVEN_PARTNER` branch is ported (Steven multi milestone): fills
 * `gPlayerParty[MULTI_PARTY_SIZE + i]` (= slots 3..5) with the `sStevenMons` team.
 *
 * The other branches (TRAINER_EREADER / frontier `< FRONTIER_TRAINERS_COUNT` /
 * record-mixing / apprentice) = FRONTIER wave, not ported (FillPartnerParty is
 * called here ONLY for Steven).
 *
 * ⚠️ 1:1 decomp (BUGFIX enabled): the personality `j` drawn (do/while loop until a
 * NON-shiny personality of the right nature) is indeed passed to CreateMon — the shipped
 * ROM passed `i` by mistake (wrong natures). We follow the BUGFIX branch.
 */
function FillPartnerParty(trainerId: number): void {
  // 1:1 :3016 SetFacilityPtrsGetLevel() — frontier (facility pointer setup); not
  // applicable to the Steven branch (no facility). Omitted (FRONTIER debt, outside Steven).
  if (trainerId === TRAINER_STEVEN_PARTNER) {
    for (let i = 0; i < MULTI_PARTY_SIZE; i++) {
      // 1:1 :3022-3025: draws a non-shiny personality of the wanted nature.
      let j: number;
      do {
        j = Random32();
      } while (IsShinyOtIdPersonality(STEVEN_OTID, j) || sStevenMons[i].nature !== GetNatureFromPersonality(j));
      // 1:1 :3026-3036 CreateMon(&gPlayerParty[MULTI_PARTY_SIZE + i], species, level, fixedIV,
      //   hasFixedPersonality=TRUE, fixedPersonality=j, OT_ID_PRESET, STEVEN_OTID).
      CreateMon(
        gPlayerParty[MULTI_PARTY_SIZE + i],
        sStevenMons[i].species,
        sStevenMons[i].level,
        sStevenMons[i].fixedIV,
        true,
        j,
        OT_ID_PRESET,
        STEVEN_OTID,
      );
      // 1:1 :3037-3038: sets the 6 EVs (MON_DATA_HP_EV + j, j ∈ [0, PARTY_SIZE)).
      for (let k = 0; k < NUM_STATS; k++) {
        SetMonData(gPlayerParty[MULTI_PARTY_SIZE + i], MON_DATA_HP_EV + k, sStevenMons[i].evs[k]);
      }
      // 1:1 :3039-3040: sets the 4 moves.
      for (let k = 0; k < MAX_MON_MOVES; k++) {
        SetMonMoveSlot(gPlayerParty[MULTI_PARTY_SIZE + i], sStevenMons[i].moves[k], k);
      }
      // 1:1 :3041 SetMonData(MON_DATA_OT_NAME, gTrainers[TRAINER_STEVEN].trainerName).
      SetMonData(gPlayerParty[MULTI_PARTY_SIZE + i], MON_DATA_OT_NAME, _stevenTrainerName());
      // 1:1 :3042-3043 j = MALE; SetMonData(MON_DATA_OT_GENDER, &j).
      SetMonData(gPlayerParty[MULTI_PARTY_SIZE + i], MON_DATA_OT_GENDER, MALE);
      // 1:1 :3044 CalculateMonStats.
      CalculateMonStats(gPlayerParty[MULTI_PARTY_SIZE + i]);
    }
  } else {
    // EREADER / frontier / record-mixing / apprentice branches: FRONTIER wave (debt).
    console.warn('[battle_tower] FillPartnerParty: non-Steven trainerId not ported (frontier)', trainerId);
  }
}

/**
 * 1:1 decomp `static void HandleSpecialTrainerBattleEnd(void)` (battle_tower.c:2003-2042).
 * 1:1 REFERENCE, INERT in the port: the post-battle overworld return is handled by the
 * `savedCallback` set by `bootDecompBattleLoop` (battle-decomp-loop.ts:635, = 1:1
 * `SetMainCallback2(CB2_ReturnToFieldContinueScriptPlayMapMusic)`). For STEVEN, none
 * of the `case`s (TOWER/DOME/…/SECRET_BASE/EREADER, all frontier/record) matches
 * `specialTrainerBattleType = SPECIAL_BATTLE_STEVEN` → the `default` path = a plain return to the field.
 * (RecordedBattle_SaveBattleOutcome: not ported, recorded battles outside the solo scope.)
 */
function HandleSpecialTrainerBattleEnd(): void {
  // switch (gBattleScripting.specialTrainerBattleType) — the frontier/secretbase/ereader cases
  // are not reached for STEVEN (FRONTIER wave debt). Default path → OW return.
  const rt = getRuntime() as unknown as { SetMainCallback2?: (cb: unknown) => void } | null;
  const ret = (globalThis as { __overworldCB2?: { CB2_ReturnToFieldContinueScriptPlayMapMusic?: () => void } }).__overworldCB2?.CB2_ReturnToFieldContinueScriptPlayMapMusic;
  if (ret) rt?.SetMainCallback2?.(ret);
}

/**
 * 1:1 decomp `static void Task_StartBattleAfterTransition(u8 taskId)` (battle_tower.c:2044-2052).
 * 1:1 REFERENCE, INERT in the port: the transition→CB2_InitBattle home is
 * `bootDecompBattleLoop` (battle-decomp-loop.ts) — SAME substitution as
 * `BattleSetup_StartTrainerBattle` (battle_setup.ts:1351), which replaces
 * `CreateBattleStartTask` + `Task_BattleStart` with this boot. The port has no
 * standalone `IsBattleTransitionDone` (the transition runs in CB2, cf.
 * `_makeBattleStartTransitionCB2`), so this task is not wired.
 */
function Task_StartBattleAfterTransition(taskId: number): void {
  const rt = getRuntime() as unknown as {
    IsBattleTransitionDone?: () => boolean;
    SetMainCallback2?: (cb: unknown) => void;
    DestroyTask?: (id: number) => void;
    gMain?: { savedCallback?: unknown };
  } | null;
  if (rt?.IsBattleTransitionDone?.() === true) {
    if (rt.gMain) rt.gMain.savedCallback = HandleSpecialTrainerBattleEnd;
    const cb2 = (globalThis as { __battleInit?: { CB2_InitBattle?: () => void } }).__battleInit?.CB2_InitBattle;
    rt.SetMainCallback2?.(cb2);
    rt.DestroyTask?.(taskId);
  }
}

/** Inline trainerbattle args source (PATH A) for the two Maxie/Tabitha configs of the
 *  Steven battle — reproduces the consumption order of `sOrdinaryBattleParams` /
 *  `sTrainerBOrdinaryBattleParams`: u8(mode) → u16(opponent) → u16(localId) →
 *  ptr32(intro) → ptr32(defeat) → retAddr(null). */
function _stevenTrainerArgSource(mode: number, opponentId: number, introDefeatLabel: string): TrainerArgSource {
  const u16vals = [opponentId & 0xFFFF, LOCALID_NONE & 0xFFFF];
  const ptrs: (string | null)[] = [introDefeatLabel, introDefeatLabel];
  let ui = 0;
  let pi = 0;
  return {
    u8: () => mode & 0xFF,
    u16: () => u16vals[ui++] ?? 0,
    ptr32: () => ptrs[pi++] ?? null,
    retAddr: () => null,
  };
}

/**
 * 1:1 decomp `void DoSpecialTrainerBattle(void)` (battle_tower.c:2054-2182).
 * Only the `case SPECIAL_BATTLE_STEVEN` (:2169-2180) is ported (Steven multi milestone).
 * The other types (tower/dome/palace/arena/factory/pike/pyramid/secretbase/ereader,
 * :2061-2167) = FRONTIER wave, not ported (this special was wired to NOTHING before).
 */
export function DoSpecialTrainerBattle(): void {
  // 1:1 :2058 gBattleScripting.specialTrainerBattleType = gSpecialVar_0x8004.
  const special = VarGet(VAR_0x8004);
  gBattleScripting.specialTrainerBattleType = special;

  switch (special) {
    case SPECIAL_BATTLE_STEVEN: {
      // 1:1 :2170 gBattleTypeFlags = TRAINER | DOUBLE | TWO_OPPONENTS | MULTI | INGAME_PARTNER.
      setBattleTypeFlags(
        (BATTLE_TYPE_TRAINER | BATTLE_TYPE_DOUBLE | BATTLE_TYPE_TWO_OPPONENTS | BATTLE_TYPE_MULTI | BATTLE_TYPE_INGAME_PARTNER) >>> 0,
      );
      // 1:1 :2171 FillPartnerParty(TRAINER_STEVEN_PARTNER) → gPlayerParty[3..5] = Steven.
      FillPartnerParty(TRAINER_STEVEN_PARTNER);

      // 1:1 :2172-2175: gApproachingTrainerId 0/1 + BattleSetup_ConfigureTrainerBattle
      //   (MaxieTrainer + 1 / TabithaTrainer + 1). The port reads these two inc scripts:
      //     Maxie   = trainerbattle TRAINER_BATTLE_SET_TRAINER_A, TRAINER_MAXIE_MOSSDEEP, LOCALID_NONE, …
      //     Tabitha = trainerbattle TRAINER_BATTLE_SET_TRAINER_B, TRAINER_TABITHA_MOSSDEEP, LOCALID_NONE, …
      //   → sets gTrainerBattleOpponent_A = MAXIE, gTrainerBattleOpponent_B = TABITHA.
      // ⚠️ ADAPTATION: the port (trainer_see.ts) does NOT expose a gApproachingTrainerId setter;
      //   as the SET_TRAINER_A/B modes are EXPLICIT (not dependent on approachingId
      //   to choose A vs B) and the special-battle boot does NOT play the field-intro speech
      //   (sTrainerA/BIntroSpeech), the A→B order is enough (only sTrainerAIntroSpeech, unused
      //   here, would be overwritten by InitTrainerBattleVariables of the 2nd call). FILE-OPUS: set
      //   gApproachingTrainerId 1:1.
      configureTrainerBattleCore(
        TRAINER_BATTLE_SET_TRAINER_A,
        _stevenTrainerArgSource(TRAINER_BATTLE_SET_TRAINER_A, TRAINER_MAXIE_MOSSDEEP, 'MossdeepCity_SpaceCenter_2F_Text_JustWantToExpandLand'),
      );
      configureTrainerBattleCore(
        TRAINER_BATTLE_SET_TRAINER_B,
        _stevenTrainerArgSource(TRAINER_BATTLE_SET_TRAINER_B, TRAINER_TABITHA_MOSSDEEP, 'MossdeepCity_SpaceCenter_Text_TabithaDefeat'),
      );

      // 1:1 :2176 gPartnerTrainerId = TRAINER_STEVEN_PARTNER.
      // ⚠️ ADAPTATION: gPartnerTrainerId has no single wired home in the port
      //   (battle_setup.ts exports it as a `let` without a setter). The consumers read
      //   globalThis bridges: battle_intro (globalThis.gPartnerTrainerId, HandleIntroSlide)
      //   and battle_main CB2_InitBattleInternal (__battleState.gPartnerTrainerId, choice of the
      //   WIN0 layout Steven vs generic partner). We set BOTH. FILE-OPUS: unify.
      (globalThis as Record<string, unknown>).gPartnerTrainerId = TRAINER_STEVEN_PARTNER;
      const bstate = (globalThis as { __battleState?: Record<string, unknown> }).__battleState;
      if (bstate) bstate.gPartnerTrainerId = TRAINER_STEVEN_PARTNER;

      // 1:1 :2177-2179: CreateTask(Task_StartBattleAfterTransition, 1) + PlayMapChosenOrBattleBGM(0)
      //   + BattleTransition_StartOnField(B_TRANSITION_MAGMA). Port home: bootDecompBattleLoop(true)
      //   = CreateBattleStartTask (entry transition) + PlayBattleBGM + swap CB2_InitBattle +
      //   savedCallback OW return (SAME substitution as BattleSetup_StartTrainerBattle,
      //   battle_setup.ts:1330/1383). The specific MAGMA transition → SLICE fallback (visual A/B
      //   debt, like all the non-SLICE transitions that are ported). Task_StartBattleAfterTransition
      //   / HandleSpecialTrainerBattleEnd above = the 1:1 reference for this boot.
      const boot = (globalThis as { __decompBattleLoop?: { bootDecompBattleLoop?: (r?: boolean) => void } })
        .__decompBattleLoop?.bootDecompBattleLoop;
      if (boot) {
        boot(true);
      } else {
        console.error('[battle_tower] DoSpecialTrainerBattle: bootDecompBattleLoop unavailable — Steven battle not booted');
      }
      break;
    }
    default:
      // SPECIAL_BATTLE_* frontier/secretbase/ereader (battle_tower.c:2061-2167): FRONTIER wave,
      // not ported. DoSpecialTrainerBattle is wired only for STEVEN.
      console.warn('[battle_tower] DoSpecialTrainerBattle: type not ported (frontier)', special);
      break;
  }
}

/** 1:1 decomp `u16 GetCurrentBattleTowerWinStreak(u8 lvlMode, u8 battleMode)`
 *  (battle_tower.c:2791-2799). */
export function GetCurrentBattleTowerWinStreak(lvlMode: number, battleMode: number): number {
  const winStreak = gSaveBlock2Ptr.frontier.towerWinStreaks[battleMode][lvlMode];

  if (winStreak > MAX_STREAK)
    return MAX_STREAK;
  else
    return winStreak;
}
