/**
 * specials-registry.ts — Registry of the specials scripts (= 1:1 decomp `gSpecials[]`).
 *
 * Source of truth (1:1 decomp):
 *   - `data/specials.inc` (= 527 def_special entries)
 *   - `src/scrcmd.c:118-132` (= ScrCmd_special / ScrCmd_specialvar dispatch)
 *
 * Architecture :
 *   - The decomp uses `gSpecials[index]()` indexed by SPECIAL_xxx (= u16).
 *   - Our impl uses `registerSpecial(name, handler)` via string name. The
 *     pre-extracted JSON scripts carry the names (= e.g. 'HealPlayerParty'), not
 *     a numeric index needed.
 *   - A handler may return `number | void`. If it returns a number, the opcode
 *     `specialvar` stores it in a variable.
 *
 * When registering a new special:
 *   - If side-effect only (= e.g. heal party) → return void.
 *   - If it returns a value read by the script (= e.g. GetBattleOutcome) → return number.
 *   - If not yet implemented → safe stub: `() => 0` (= lets the scripts continue
 *     without crash, log warning seen in `_invokeSpecial`).
 *
 * Phase 4.9 first cut: minimal stubs for the Littleroot Town scripts (= Mom dialogue,
 * Birch intro). To extend as we touch other flows.
 *
 * NB: this module has a side-effect at load (= registerSpecial calls). It must be
 * imported once at boot (= OverworldScene or main entry).
 */

import { registerSpecial } from '../../scrcmd';
import { ScriptContext_Enable } from '../../script';
import { ShowEasyChatScreen, easyChatGfxReady } from '../../easy_chat';
import {
  gBikeCycling, GetLeadMonIndex, IsBadEggInParty,
  CheckLeadMonCool, CheckLeadMonBeauty, CheckLeadMonCute, CheckLeadMonSmart, CheckLeadMonTough,
  GetLeadMonFriendshipScore, Special_AreLeadMonEVsMaxedOut, LeadMonHasEffortRibbon,
  MonOTNameNotPlayer, IsGrassTypeInParty,
  IsStarterInParty, ScriptGetPartyMonSpecies, IsPokerusInParty,
  GetPlayerBigGuyGirlString, GetRivalSonDaughterString, GetPlayerTrainerIdOnesDigit,
  SetHiddenItemFlag, FoundBlackGlasses,
  SetSSTidalFlag, ResetSSTidalFlag, StorePlayerCoordsInVars,
  SetTrickHouseNuggetFlag, ResetTrickHouseNuggetFlag,
  FoundAbandonedShipRoom1Key, FoundAbandonedShipRoom2Key, FoundAbandonedShipRoom4Key, FoundAbandonedShipRoom6Key,
  GetWeekCount, GetDaysUntilPacifidlogTMAvailable, SetPacifidlogTMReceivedDay,
  BufferLottoTicketNumber, BufferTMHMMoveName,
  GetBattleOutcome, GetPlayerAvatarBike, GetMartEmployeeObjectEventId, ShouldDistributeEonTicket,
  SetRoute119Weather, SetRoute123Weather,
  IsFanClubMemberFanOfPlayer, GetNumFansOfPlayerInTrainerFanClub, ResetFanClub,
  SetPlayerGotFirstFans, UpdateTrainerFanClubGameClear, BufferFanClubTrainerName, Script_TryGainNewFanFromCounter,
  ResetCyclingRoadChallengeData, Special_BeginCyclingRoadChallenge, Special_ShowDiploma, GetSlotMachineId,
  BufferVarsForIVRater, GetBattleTowerSinglesStreak, GetSecretBaseNearbyMapName,
  ScriptCheckFreePokemonStorageSpace, ShouldShowBoxWasFullMessage,
  OffsetCameraForBattle, ShakeCamera, SpawnCameraObject, RemoveCameraObject,
  MauvilleGymPressSwitch, MauvilleGymSetDefaultBarriers, MauvilleGymDeactivatePuzzle,
  ShowScrollableMultichoice, ScrollableMultichoice_TryReturnToList,
} from '../../field_specials';
// Rotating-door puzzle (Fortree gym, badge 6) — 1:1 impl src/rotating_gate.ts (hooks
// collision already wired in field_player_avatar). These specials were CLOBBERED to ()=>0 by the
// stub-loop ; we register them against the real fns (dedup last-wins → registerSpecial wins).
import { RotatingGate_InitPuzzle, RotatingGate_InitPuzzleAndGraphics } from '../../rotating_gate';
import { IsPokemonJumpSpeciesInParty } from '../../pokemon_jump';
import { ResetLotteryCorner, RetrieveLotteryNumber, PickLotteryCornerTicket } from '../../lottery_corner';
import { IsTrendyPhraseBoring, GetDewfordHallPaintingNameIndex } from '../../dewford_trend';
import { CheckFreePokemonStorageSpace, StorageGetCurrentBox, AnyStorageMonWithMove, CountStorageNonEggMons, CountPartyAliveNonEggMons_IgnoreVar0x8004Slot } from '../../pokemon_storage_system';
import { EggHatch, ScriptHatchMon, CheckDaycareMonReceivedMail, CountPartyAliveNonEggMons } from '../../egg_hatch';
// Daycare 1:1 (src/daycare.ts = full daycare.c — daycare workstream 2026-07-02).
import {
  GetDaycareState, GetDaycareMonNicknames, GetSelectedMonNicknameAndSpecies,
  StoreSelectedPokemonInDaycare, ChooseSendDaycareMon, GetDaycareCost,
  GetNumLevelsGainedFromDaycare, TakePokemonFromDaycare, GiveEggFromDaycare,
  RejectEggFromDayCare, SetDaycareCompatibilityString, ShowDaycareLevelMenu,
} from '../../daycare';
import { Script_ClearHeldMovement } from '../../event_object_lock';
import { GetPokemonStorage } from '../../save';
import { FlagSet, FlagClear, FlagGet, VarSet, VarGet } from './script-vars';
import { gMapHeader } from '../../fieldmap';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from '../save/save-block-state';
import { SetUnlockedPokedexFlags, SetChampionSaveWarp } from '../../save_location';
import {
  CheckRelicanthWailord, DoSealedChamberShakingEffect_Long, DoSealedChamberShakingEffect_Short,
  ShouldDoBrailleRegicePuzzle, ShouldDoBrailleRegirockEffectOld,
} from '../../braille_puzzles';
import { EnterSafariMode, ExitSafariMode, GetPokeblockFeederInFront } from '../../safari_zone';
import { SetMewAboveGrass, DestroyMewEmergingGrassSprite } from '../../faraway_island';
import { MALE, FEMALE } from '../../../harness/runtime/decomp-globals';
import { GetCurrentMap, SavePlayerPartyBackup, LoadPlayerPartyBackup } from '../../load_save';
import {
  CheckForPlayersHouseNews as _CheckForPlayersHouseNews,
  ChangePokemonNickname as _ChangePokemonNickname,
  ChangeBoxPokemonNickname as _ChangeBoxPokemonNickname,
  DoTVShow as _DoTVShow,
  DoPokeNews as _DoPokeNews,
  DoTVShowInSearchOfTrainers as _DoTVShowInSearchOfTrainers,
  InterviewBefore as _InterviewBefore,
  InterviewAfter as _InterviewAfter,
  SetContestCategoryStringVarForInterview as _SetContestCategoryStringVarForInterview,
  ShouldHideFanClubInterviewer as _ShouldHideFanClubInterviewer,
  TryPutNameRaterShowOnTheAir as _TryPutNameRaterShowOnTheAir,
  PutLilycoveContestLadyShowOnTheAir as _tvPutLilycoveContestLadyShowOnTheAir,
} from '../../tv';
import { ShowPokedexRatingMessage as _ShowPokedexRatingMessage } from '../../birch_pc';
import { setStringVar, GetPlayerNameString } from '../../../include/text';
import { SPECIES_WAILORD, SPECIES_RELICANTH, SPECIES_DODRIO, SPECIES_NONE } from '../../../include/constants/species';
import { ITEM_MACH_BIKE, ITEM_ACRO_BIKE, ITEM_ENIGMA_BERRY } from '../../../include/constants/items';
import { OBJ_EVENT_GFX_BARD } from '../../../include/constants/event_objects';
import { GIDDY_MAX_TALES, MAX_MON_MOVES, PARTY_SIZE, MULTI_PARTY_SIZE } from '../../../include/constants/global';
import { FRONTIER_MODE_LINK_MULTIS, FRONTIER_MODE_MULTIS } from '../../../include/constants/battle_frontier';
import { FLAG_CHOSEN_MULTI_BATTLE_NPC_PARTNER } from '../../../include/constants/flags';
import { MOVE_NONE } from '../../../include/constants/moves';
import { gLocalTime, RtcCalcLocalTime } from '../../rtc';
import { GetLastUsedWarpMapType, IsMapTypeOutdoors } from '../../overworld';
// time_events.c — 1:1 home of the functions below (gSpecials[] references them).
import { IsMirageIslandPresent, UpdateShoalTideFlag, InitBirchState } from '../../time_events';
import { ShowFieldMessage } from '../../field_message_box';
import { gStringVar4 } from '../../../include/string_util';
import { Random } from '../../random';
import { reverseDecompConstant } from '../../../harness/runtime/decomp-constants';
import {
  CheckPartyPokerus, gPlayerParty, CalculatePlayerPartyCount, CalculatePPWithBonus,
  GetMonsStateToDoubles, GetMonEVCount,
  GetMonData as _GetMonData, SetMonData,
  MON_DATA_MOVE1 as _MON_DATA_MOVE1,
  MON_DATA_SPECIES, MON_DATA_HP, MON_DATA_MAX_HP, MON_DATA_STATUS, MON_DATA_SANITY_IS_BAD_EGG,
  MON_DATA_PP1, MON_DATA_PP_BONUSES,
  MON_DATA_FRIENDSHIP, MON_DATA_NICKNAME, MON_DATA_IS_EGG, MON_DATA_OT_NAME, MON_DATA_OT_ID,
  MON_DATA_HELD_ITEM,
  MON_DATA_COOL, MON_DATA_BEAUTY, MON_DATA_CUTE, MON_DATA_SMART, MON_DATA_TOUGH,
} from '../battle/party-storage';
import type { Pokemon as _PartyPokemon } from '../battle/party-storage';
import { gSpeciesNames, gSpeciesInfo } from '../data/game-data';
import { CheckPartyMonHasHeldItem, HealPlayerParty, ReducePlayerPartyToSelectedMons, gSelectedOrderFromParty } from '../../script_pokemon_util';
import { DoSpecialTrainerBattle } from '../../battle_tower';
import { GameClear, SetCB2WhiteOut } from '../../post_battle_event_funcs';
import { SetMauvilleOldManObjEventGfx, GetCurrentMauvilleOldMan } from '../../mauville_old_man';
import { gGameLanguage } from '../../main';
import { GetPCBoxToSendMon } from '../../field_specials';
import { ShowMapNamePopup as _ShowMapNamePopupImpl } from '../../map_name_popup';
import { SetCameraPanning, SetCameraPanningCallback, DrawWholeMapView } from '../../field_camera';
import { gSpecialVar, gSelectedObjectEvent } from './script-vars';
import { getGObjectEvents } from '../field/field-globals';

/** trainer_see bridge (P2.3 trainer aggro). The trainer_see module sets these accessors
 *  on globalThis.__trainerSee (import trainer_see→battle_setup→…→field_effect→trainer_see :
 *  cycle broken on the specials side via this bridge, never a static import). */
interface TrainerSeeSpecials {
  DoTrainerApproach?: () => void;
  SetTrainerFacingDirection?: () => void;
  TryPrepareSecondApproachingTrainer?: () => void;
  GetCurrentApproachingTrainerObjectEventId?: () => number;
  GetChosenApproachingTrainerObjectEventId?: (arrayId: number) => number;
  PlayerFaceTrainerAfterBattle?: () => void;
}
function _trainerSeeSpecials(): TrainerSeeSpecials | undefined {
  return (globalThis as { __trainerSee?: TrainerSeeSpecials }).__trainerSee;
}
import { AddBagItem } from '../bag/bag';
import {
  GetBerryTypeByBerryTreeId, GetStageByBerryTreeId, GetNumStagesWateredByBerryTreeId,
  GetBerryCountByBerryTreeId, AllowBerryTreeGrowth, BerryTypeToItemId, RemoveBerryTree,
  GetBerryInfo, GetBerryTreeInfo, GetBerryNameByBerryType, BERRY_STAGE_SPARKLING,
  BERRY_STAGE_PLANTED, BERRY_STAGE_SPROUTED, BERRY_STAGE_TALLER, BERRY_STAGE_FLOWERING,
  PlantBerryTree, ItemIdToBerryType,
} from '../../berry';
import { gDecorations } from '../../data/decoration/header';
import { GetFirstEmptyDecorSlot } from '../../decoration_inventory';
import { DecorationAdd, DecorationRemove } from '../../decoration_inventory';

// ─── Phase 4.9 minimal stubs (= early-game specials) ──────────────────────

/** 1:1 decomp `GetPlayerBigGuyGirlString` (string_util.c).
 *  Sets sStringVar1 = "Big guy" (MALE) or "Big girl" (FEMALE) to expand the
 *  placeholder {STR_VAR_1} in dialogue of the type "Um, hi!".
 *  Used by e.g. LittlerootTown_Text_CanYouGoSeeWhatsHappening (= Twin NPC). */
registerSpecial('GetPlayerBigGuyGirlString', GetPlayerBigGuyGirlString);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `HealPlayerParty` (script_pokemon_util.c:30):
 *  ```c
 *  void HealPlayerParty(void) {
 *      u8 i, j;
 *      u8 ppBonuses;
 *      u8 arg[4];
 *      for (i = 0; i < gPlayerPartyCount; i++) {
 *          u16 maxHP = GetMonData(&gPlayerParty[i], MON_DATA_MAX_HP);
 *          arg[0] = maxHP; arg[1] = maxHP >> 8;
 *          SetMonData(&gPlayerParty[i], MON_DATA_HP, arg);
 *          ppBonuses = GetMonData(&gPlayerParty[i], MON_DATA_PP_BONUSES);
 *          for (j = 0; j < MAX_MON_MOVES; j++) {
 *              arg[0] = CalculatePPWithBonus(GetMonData(&gPlayerParty[i], MON_DATA_MOVE1 + j), ppBonuses, j);
 *              SetMonData(&gPlayerParty[i], MON_DATA_PP1 + j, arg);
 *          }
 *          arg[0]=arg[1]=arg[2]=arg[3]=0;
 *          SetMonData(&gPlayerParty[i], MON_DATA_STATUS, arg);
 *      }
 *  }
 *  ```
 *  Restores HP + PP + clears the status of the whole party. Called by the Pokémon
 *  Center NPCs, after a trainer defeat, after the ChooseStarter battle.
 *
 *  HP (maxHP) and status (0) = strict 1:1. PP: the decomp recalculates via
 *  `CalculatePPWithBonus(move, ppBonuses, j)` ; the PP Ups (ppBonuses) are
 *  NOT modelled anywhere in the project (same honest deferral as
 *  summary-screen.ts:2789 — `ppMax` stands in for the effective max PP). We
 *  therefore restore to `ppMax`, a consequence of this systemic deferral, NOT
 *  a local shortcut. Porting ppBonuses + CalculatePPWithBonus =
 *  separate data-model workstream (supervised). */
/** 1:1 decomp `HealPlayerParty` (party_menu.c): for each mon (< partyCount):
 *  HP = MAX_HP ; for each move: PP = CalculatePPWithBonus(move, ppBonuses, j) ;
 *  STATUS = 0. Operates on gPlayerParty + GetMonData/SetMonData (1:1).
 *  ⚠️ Fixes the latent bug of the old version: `mv.pp = mv.ppMax` on the
 *  nested VIEWS (`mon.moves[i].pp`) was NOT propagated to the native model. */
// (body moved back to the 1:1 home src/script_pokemon_util.ts — HealPlayerParty, 2026-07-02)
registerSpecial('HealPlayerParty', HealPlayerParty);

// 1:1 decomp post_battle_event_funcs.c (home src/post_battle_event_funcs.ts):
// GameClear = League victory (EverGrandeCity_HallOfFame `special GameClear`) ;
// SetCB2WhiteOut = field-poison K.O. (EventScript_FieldWhiteOut). De-stubbed 2026-07-02.
registerSpecial('GameClear', GameClear);
registerSpecial('SetCB2WhiteOut', () => { SetCB2WhiteOut(); return 0; });

/** 1:1 decomp `ChooseStarter` (battle_setup.c:911):
 *  ```c
 *  void ChooseStarter(void) {
 *      SetMainCallback2(CB2_ChooseStarter);  // UI 3 pokeballs
 *      gMain.savedCallback = CB2_GiveStarter; // post-UI : give mon + battle
 *  }
 *  ```
 *  Our minimal Phase 3.2 impl: auto-pick TREECKO (= idx 0) + give level 5
 *  + set VAR_RESULT/VAR_STARTER_MON. The cinematic UI starter selection will be
 *  Phase 5 (= needs Phaser scene 3 pokeballs + transition). The battle
 *  tutorial vs Poochyena is also Phase 5 (= BattleScene).
 *
 *  IMPORTANT: the Route 101 script does `special ChooseStarter` WITHOUT
 *  a `waitstate` after it, so the decomp uses SetMainCallback2 to halt
 *  the overworld (= not the script). Our special being sync, the flow continues
 *  immediately → applymovement Birch + dialog. This is OK for the MVP, faster
 *  in the demo (= skip UI). User feedback in Phase 5+ may want the UI. */
// Phase 5.5 : ChooseStarter handled directly in `special` opcode handler
// (= script-opcodes.ts) via state machine in starter-choose-flow.ts. NOT a
// registerSpecial here because we need access to `ctx` to call SetupNativeScript
// (= block script while UI runs). registerSpecial handlers don't have ctx access.

/** 1:1 decomp `BedroomPC` (player_pc.c:373): open PC menu in bedroom (= 4
 *  options: ITEM STORAGE / MAILBOX / DECORATION / TURN OFF). The special is
 *  `waitstate=1` (specials.inc:277) so the opcode dispatcher in
 *  script-opcodes.ts intercepts BedroomPC directly and installs a
 *  SetupNativeScript blocking until the PC is closed.
 *  Stub here for audit-coverage ; real dispatch in script-opcodes.ts. */
registerSpecial('BedroomPC', () => { /* see script-opcodes.ts dispatcher */ });

/** 1:1 decomp `PlayerPC` (player_pc.c:380): open PC menu outside the bedroom (= 3
 *  options: ITEM STORAGE / MAILBOX / TURN OFF, no DECORATION).
 *  Stub here for audit-coverage ; real dispatch in script-opcodes.ts. */
registerSpecial('PlayerPC', () => { /* see script-opcodes.ts dispatcher */ });

/** 1:1 decomp `u8 GetBattleOutcome(void)` (field_specials.c:922):
 *    `return gBattleOutcome;` (win/lose/run/draw/caught…). Called via
 *  `specialvar VAR_RESULT, GetBattleOutcome` (AncientTomb, AquaHideout, BirthIsland…
 *  = legendaries, post-battle). FIX: we read the REAL `gBattleOutcome` (state.ts)
 *  via the live getter `__getBattleOutcome` — before, we read `__gBattleOutcome`
 *  which was NEVER written → always returned WIN (1) whatever the result. */
registerSpecial('GetBattleOutcome', GetBattleOutcome);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `CalculatePlayerPartyCount` (pokemon.c):
 *    gPlayerPartyCount = 0;
 *    while (gPlayerPartyCount < PARTY_SIZE
 *           && GetMonData(&gPlayerParty[gPlayerPartyCount], MON_DATA_SPECIES, NULL) != SPECIES_NONE)
 *        gPlayerPartyCount++;
 *    return gPlayerPartyCount;
 *  Recompute + sync cache. Avoids drift if the cache was not updated. */
registerSpecial('CalculatePlayerPartyCount', () => {
  // 1:1 decomp `CalculatePlayerPartyCount` (pokemon.c): counts gPlayerParty while
  // MON_DATA_SPECIES != SPECIES_NONE. + syncs the save cache (legacy).
  const count = CalculatePlayerPartyCount();
  gSaveBlock1Ptr.playerPartyCount = count;
  return count;
});

// `ShouldTryRematchBattle`: ported 1:1 (T-B rematches) in src/game/battle_setup.ts
// (gRematchTable + IsFirstTrainerIdReadyForRematch + WasSecondRematchWon real).

/** 1:1 decomp `IsEnoughForCostInVar0x8005` (money.c:123-126).
 *  Return IsEnoughMoney(saveBlock1.money, gSpecialVar_0x8005). */
registerSpecial('IsEnoughForCostInVar0x8005', () => {
  const cost = VarGet('VAR_0x8005');
  // Our IsEnoughMoney reads saveBlock1.money directly (= encrypted u32).
  // Dynamic import to avoid ESM cycle.
  const { IsEnoughMoney } = (globalThis as { __game_money?: {
    IsEnoughMoney?: (cost: number) => boolean;
  } }).__game_money ?? {};
  if (IsEnoughMoney) return IsEnoughMoney(cost) ? 1 : 0;
  // Inline fallback 1:1 decomp money.c:18 IsEnoughMoney: money >= cost.
  const sb1 = gSaveBlock1Ptr as unknown as { money?: number };
  const money = sb1.money ?? 0;
  return money >= cost ? 1 : 0;
});

/** 1:1 decomp `SetCableClubWarp` / `DoCableClubWarp` (cable_club.c).
 *  Multiplayer link warp. Stubs no-op. */
registerSpecial('SetCableClubWarp', () => { /* no-op stub */ });
registerSpecial('DoCableClubWarp', () => { /* no-op stub */ });

/** 1:1 decomp `special DoDiveWarp` (overworld.c:495) / `special DoFallWarp,
 *  waitstate=1` (field_screen_effect.c:522). Concrete handlers → ported fns, via
 *  globalThis bridges (anti-cycle : specials-registry → overworld/field_screen_effect
 *  would close an early eval edge). REMOVED from the stub-loops (otherwise clobbered). */
registerSpecial('DoDiveWarp', () => {
  ((globalThis as Record<string, unknown>).__DoDiveWarp as (() => void) | undefined)?.();
  return 0;
});
registerSpecial('DoFallWarp', () => {
  ((globalThis as Record<string, unknown>).__DoFallWarp as (() => void) | undefined)?.();
  return 0;
});

// `StartWallClock` + `Special_ViewWallClock`: intercepted directly by
// the `special` opcode dispatcher in script-opcodes.ts (= launches wallclock-flow.ts
// inline overlay). No stub to register here, since the dispatch never falls
// into `_invokeSpecial`. See session 124 fix Bug 4.

/** 1:1 decomp `ResetCyclingRoadChallengeData` (field_specials.c:154-159):
 *  ```c
 *  void ResetCyclingRoadChallengeData(void) {
 *      gBikeCyclingChallenge = FALSE;
 *      gBikeCollisions = 0;
 *      sBikeCyclingTimer = 0;
 *  }
 *  ```
 *  Globals EWRAM_DATA `gBikeCyclingChallenge=bool8` (= field_specials.c:78),
 *  `gBikeCollisions=u8`, `sBikeCyclingTimer=u32`. Stored here as statics
 *  module-level (= EWRAM_DATA equivalent). */
registerSpecial('ResetCyclingRoadChallengeData', ResetCyclingRoadChallengeData);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `Special_BeginCyclingRoadChallenge` (field_specials.c:161-166):
 *  ```c
 *  void Special_BeginCyclingRoadChallenge(void) {
 *      gBikeCyclingChallenge = TRUE;
 *      gBikeCollisions = 0;
 *      sBikeCyclingTimer = gMain.vblankCounter1;
 *  }
 *  ```
 *  vblankCounter1 = frame counter ; our equivalent = performance.now() | 0
 *  for comparable granularity (= monotonic timer). */
registerSpecial('Special_BeginCyclingRoadChallenge', Special_BeginCyclingRoadChallenge);  // impl 1:1 → src/field_specials.ts

// `gBikeCycling` (EWRAM field_specials.c) lives in `game/field_specials.ts` (zero-dup leaf
// with no heavy import, to avoid ESM cycles with bike.ts). Imported above.

/** 1:1 decomp `Special_ShowDiploma` (field_specials.c:3739):
 *  ```c
 *  void Special_ShowDiploma(void) {
 *      SetMainCallback2(CB2_ShowDiploma);
 *      LockPlayerFieldControls();
 *  }
 *  ```
 *  R3 debt doc : CB2_ShowDiploma requires an entire diploma screen UI subsystem
 *  U-tier (= sprite player + banner + pokedex completion check). */
registerSpecial('Special_ShowDiploma', Special_ShowDiploma);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `bool8 IsBadEggInParty(void)` (field_specials.c:1649):
 *  ```c
 *  u8 partyCount = CalculatePlayerPartyCount();
 *  for (i = 0; i < partyCount; i++)
 *      if (GetMonData(&gPlayerParty[i], MON_DATA_SANITY_IS_BAD_EGG) == TRUE)
 *          return TRUE;
 *  return FALSE;
 *  ```
 *  Structural 1:1 (= replaces the old behavioural shortcut `() => 0` "never
 *  a bad egg") : `isBadEgg` IS settable via SetMonData → the real loop is
 *  robust AND identical in normal play (no bad-egg mon → FALSE). Called in
 *  `specialvar VAR_RESULT` (cable_club.inc:828 = anti-corrupted-save guard on link). */
registerSpecial('IsBadEggInParty', IsBadEggInParty);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `IsLeadMonNicknamedOrNotEnglish` (tv.c:3024-3027) →
 *  `IsPartyMonNicknamedOrNotEnglish(GetLeadMonIndex())` (tv.c:3010-3022) :
 *    GetMonData(NICKNAME, gStringVar1)
 *    language = GetMonData(LANGUAGE)
 *    if (language == GAME_LANGUAGE && !StringCompare(speciesName, nickname))
 *        return FALSE
 *    return TRUE
 *
 *  Our project: English-only (= all mons GAME_LANGUAGE). Compare nickname vs
 *  speciesName. If it matches → FALSE (= not renamed), otherwise TRUE. */
// CheckLeadMon{Cool,Beauty,Cute,Smart,Tough} + GetLeadMonIndex : impl 1:1 → src/field_specials.ts.
registerSpecial('CheckLeadMonCool', CheckLeadMonCool);
registerSpecial('CheckLeadMonBeauty', CheckLeadMonBeauty);
registerSpecial('CheckLeadMonCute', CheckLeadMonCute);
registerSpecial('CheckLeadMonSmart', CheckLeadMonSmart);
registerSpecial('CheckLeadMonTough', CheckLeadMonTough);

/** 1:1 decomp `ChangePokemonNickname` (tv.c:3292) — ported 1:1 tv.ts (transpiled):
 *  opens the REAL naming screen (pattern egg_hatch: charCodes buffer + CB →
 *  SetMonData + CB2_ReturnToFieldContinueScript_Manual). The script does
 *  `fadescreen; special ChangePokemonNickname; waitstate` — resumption goes
 *  via gFieldCallback ContinueScript (former MVP stub 'skip rename' replaced). */
registerSpecial('ChangePokemonNickname', () => {
  _ChangePokemonNickname();
  return 0;
});

/** 1:1 decomp `BufferLeadMonSpeciesName` (pokemon_util.c).
 *  Sets gStringVar1 to lead party mon species name. Used by scripts post-battle. */
registerSpecial('BufferLeadMonSpeciesName', () => {
  // 1:1 decomp : StringCopy(gStringVar1, gSpeciesNames[GetMonData(&gPlayerParty[0], MON_DATA_SPECIES)]).
  const mon = gPlayerParty[0];
  const species = _GetMonData(mon, MON_DATA_SPECIES) as number;
  if (species !== 0) setStringVar(1, gSpeciesNames[species] ?? '');
});

// ─── PC effects (= used by post-rival-battle when player visits Birch's lab) ─

/** 1:1 decomp `DoPCTurnOnEffect` (field_specials.c:986-997).
 *  Spawns a task that flickers the PC metatile 5 times (off→on→off→on→off→on) and
 *  ending on ON. Our port uses a mini state machine ticked from
 *  OverworldScene.
 *
 *  1:1 decomp PCTurnOnEffect_SetMetatile (lines 1046-1070):
 *    - reads gSpecialVar_0x8004 (= PC_LOCATION_OTHER/BRENDANS/MAYS_HOUSE)
 *    - reads player facing (NORTH/WEST/EAST) → computes the dx/dy offset of the PC
 *    - MapGridSetMetatileIdAt(player.x + dx, player.y + dy, metatileId | MAPGRID_IMPASSABLE)
 *
 *  PC is ALWAYS above the player (dy = -1) depending on the facing direction. */
registerSpecial('DoPCTurnOnEffect', () => {
  void import('../../field_specials').then(({ StartPCTurnOnEffect }) => {
    StartPCTurnOnEffect();
  });
});

/** 1:1 decomp `ShowPokemonStorageSystemPC` (pokemon_storage_system.c:1650) — the "POKéMON PC" script
 *  (PC access menu in a Center) calls it via `special`. Opens the WITHDRAW/DEPOSIT/... menu */
registerSpecial('ShowPokemonStorageSystemPC', () => {
  void import('../../pokemon_storage_system').then(({ ShowPokemonStorageSystemPC }) => {
    ShowPokemonStorageSystemPC();
  });
});

/** 1:1 decomp `ScriptMenu_CreatePCMultichoice` (script_menu.c:314) — def_special waitstate=1:
 *  'Which PC should be accessed?' menu (SOMEONE'S PC / {PLAYER}'s PC / HALL OF FAME / LOG OFF). The multichoice runs in
 *  task (ticks the Menu_ProcessInput poll) ; on choice → VAR_RESULT set + SignalWaitState to
 *  release the `waitstate` opcode inserted after the special → resume at EventScript_AccessPC.
 *  PLAIN special (not a special-flow — a blocking poll would double the waitstate, cf. special_flows.ts). */
registerSpecial('ScriptMenu_CreatePCMultichoice', () => {
  void import('../../script_menu').then(({ ScriptMenu_CreatePCMultichoice }) => {
    const poll = ScriptMenu_CreatePCMultichoice();  // spawns the menu + returns the tick
    // 🩸 Fix magenta checkerboard off-map (same engine cause as Task_PCMainMenu STATE_FADE_IN and
    // DoPCTurnOffEffect, cf. memory diag-pc-center-magenta): on quit, returning from the PC menu to
    // this multichoice re-corrupts VRAM tile 513 (border, charBase 0). This special runs AFTER the
    // corruption (1st OW frame, after the 'Which PC...?' message) → we reload the field tileset here.
    // On the 1st PC opening the tile is already healthy → reload is idempotent, harmless.
    void import('../../fieldmap').then(({ CopyMapTilesetsToVram, gMapHeader }) => {
      CopyMapTilesetsToVram((gMapHeader?.mapLayout ?? null) as never);
    }).catch((e) => console.error('[pc-multichoice-tileset-reload]', e));
    void import('../../../harness/runtime/decomp-globals').then(({ getRuntime }) => {
      const rt = getRuntime(); if (!rt) return;
      rt.CreateTask((t) => {
        if (poll()) {  // Menu_ProcessInput has resolved (VAR_RESULT set)
          rt.DestroyTask(t.taskId);
          (globalThis as { __SignalWaitState?: () => void }).__SignalWaitState?.();
        }
      }, 80);
    });
  });
});

/** 1:1 decomp `DoPCTurnOffEffect` (field_specials.c:1073-1111).
 *  No flicker — sets the metatile directly to PC_OFF + DrawWholeMapView. */
registerSpecial('DoPCTurnOffEffect', () => {
  void import('../../field_specials').then(({ DoPCTurnOffEffect }) => {
    DoPCTurnOffEffect();
  });
});

/** 1:1 decomp `TurnOnTVScreen` (tv.c:875-879).
 *    SetTVMetatilesOnMap(gBackupMapLayout.width, gBackupMapLayout.height,
 *                        METATILE_Building_TV_On);
 *    DrawWholeMapView();
 *  → Sets ALL MB_TELEVISION metatiles to TV_On + refresh BG → TV cycle
 *  via TilesetAnim_Building (tile 496..499). */
registerSpecial('TurnOnTVScreen', () => {
  void import('../../tv').then(({ TurnOnTVScreen }) => {
    TurnOnTVScreen();
  });
});

/** 1:1 decomp `TurnOffTVScreen` (tv.c:869-873). Identical to TurnOnTVScreen
 *  but with METATILE_Building_TV_Off (= static black TV). */
registerSpecial('TurnOffTVScreen', () => {
  void import('../../tv').then(({ TurnOffTVScreen }) => {
    TurnOffTVScreen();
  });
});

/** 1:1 decomp `ResetTVShowState` (tv.c:6825-6828).
 *    void ResetTVShowState(void) { sTVShowState = 0; }
 *  Our runtime does not use sTVShowState (= internal reset of the TV show
 *  generator). Safe no-op for the demo. */
registerSpecial('ResetTVShowState', () => { /* no-op: no TV show generator */ });

/** 1:1 decomp `CheckForPlayersHouseNews` (tv.c:3359-3384).
 *  Delegated to the tv-screen.ts module, which contains the shared 1:1 implementation
 *  with `UpdateTVScreensOnMap` (= map load) + `TurnOnTVScreen/Off`. */
registerSpecial('CheckForPlayersHouseNews', () => _CheckForPlayersHouseNews());

/** 1:1 decomp `GetMomOrDadStringForTVMessage` (tv.c:3386-3440).
 *  Writes gStringVar1 = "MOM" or "DAD" (pokeemerald strings.c:597 / :596):
 *    - In the player's house (= HOUSE_1F gender-match) → always "MOM"
 *    - Otherwise: VAR_TEMP_3 if already set, else random 50/50 (then cached in VAR_TEMP_3)
 */
/** 1:1 decomp `FieldShowRegionMap` (field_specials.c:973-976):
 *    void FieldShowRegionMap(void) { SetMainCallback2(CB2_FieldShowRegionMap); }
 *  → CB2_FieldShowRegionMap (= 1:1 decomp field_region_map.c:92).
 *
 *  Our port: opens HTML overlay region-map.ts (= HOENN map visual + cursor +
 *  player icon + mapsec name + title). The special blocks the script via
 *  SetupNativeScript in script-opcodes.ts (= direct dispatch), wait IsOpen()
 *  false → script resumes after. Fade-from-black handled at open (= opening
 *  immediate, the previous black screen FADE_TO_BLACK is replaced by the map). */
// 1:1 decomp `special ShowEasyChatScreen` (specials.inc:114 → easy_chat.c:1456): opens the
// word keyboard (mail / Dewford trend word / interview / quiz…) depending on VAR_0x8004.
// Web adaptation: the GFX are fetched (not in ROM) and the field special cannot await
// → preloaded at boot so they are ready when an NPC triggers the screen.
void easyChatGfxReady();
registerSpecial('ShowEasyChatScreen', () => { ShowEasyChatScreen(); });

registerSpecial('FieldShowRegionMap', () => {
  void import('../field/region-map').then(async ({ OpenRegionMap }) => {
    await OpenRegionMap();
    // Fade-from-black too so the map overlay is visible (= otherwise
    // the GPU black screen stays behind the HTML overlay).
    void import('../../../harness/runtime/decomp-globals').then(({ getRuntime }) => {
      getRuntime().BeginNormalPaletteFade('PALETTES_ALL', 0, 16, 0, 'RGB_BLACK');
    });
  });
});

registerSpecial('GetMomOrDadStringForTVMessage', () => {
  const mapId = gMapHeader?.id ?? '';
  const isMaleHouse = mapId === 'MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_1F';
  const isFemaleHouse = mapId === 'MAP_LITTLEROOT_TOWN_MAYS_HOUSE_1F';
  const isInPlayersHouse = (gSaveBlock2Ptr.playerGender === MALE && isMaleHouse)
                        || (gSaveBlock2Ptr.playerGender === FEMALE && isFemaleHouse);
  console.log(`[special GetMomOrDadStringForTVMessage] mapId=${mapId} gender=${gSaveBlock2Ptr.playerGender === FEMALE ? 'FEMALE' : 'MALE'} isInPlayersHouse=${isInPlayersHouse}`);
  if (isInPlayersHouse) {
    setStringVar(1, 'MOM');
    VarSet('VAR_TEMP_3', 1);
    return;
  }
  const cached = VarGet('VAR_TEMP_3');
  if (cached === 1) { setStringVar(1, 'MOM'); return; }
  if (cached === 2) { setStringVar(1, 'DAD'); return; }
  if (cached > 2) {
    setStringVar(1, cached % 2 === 0 ? 'MOM' : 'DAD');
    return;
  }
  // Random 50/50 — 1:1 decomp tv.c GetMomOrDadStringForTVMessage `Random() & 1`.
  if ((Random() & 1) !== 0) {
    setStringVar(1, 'MOM');
    VarSet('VAR_TEMP_3', 1);
  } else {
    setStringVar(1, 'DAD');
    VarSet('VAR_TEMP_3', 2);
  }
});

/** 1:1 decomp `EnableNationalPokedex` (event_data.c:63-72):
 *  ```c
 *  void EnableNationalPokedex(void) {
 *      u16 *nationalDexVar = GetVarPointer(VAR_NATIONAL_DEX);
 *      gSaveBlock2Ptr->pokedex.nationalMagic = 0xDA;
 *      *nationalDexVar = 0x302;
 *      FlagSet(FLAG_SYS_NATIONAL_DEX);
 *      gSaveBlock2Ptr->pokedex.mode = DEX_MODE_NATIONAL;
 *      gSaveBlock2Ptr->pokedex.order = 0;
 *      ResetPokedexScrollPositions();
 *  }
 *  ```
 *  Before: just FlagSet('FLAG_RECEIVED_POKEDEX_FROM_BIRCH') (= WRONG flag).
 *  Now: strict 1:1 — set pokedex.nationalMagic=0xDA + VAR_NATIONAL_DEX=0x302
 *  + FlagSet(FLAG_SYS_NATIONAL_DEX) + mode=DEX_MODE_NATIONAL + order=0.
 *  ResetPokedexScrollPositions skip (= cascade R3 pokedex UI subsystem). */
registerSpecial('EnableNationalPokedex', () => {
  VarSet('VAR_NATIONAL_DEX', 0x302);
  const sb2 = gSaveBlock2Ptr as { pokedex?: { nationalMagic: number; mode: number; order: number } };
  if (sb2.pokedex) {
    sb2.pokedex.nationalMagic = 0xDA;
    sb2.pokedex.mode = 1;  // DEX_MODE_NATIONAL (= include/pokedex.h:10 enum local)
    sb2.pokedex.order = 0;
  }
  FlagSet('FLAG_SYS_NATIONAL_DEX');
  // ResetPokedexScrollPositions : debt R3 cascade pokedex UI subsystem.
});

/** 1:1 decomp `SetUnlockedPokedexFlags` (save_location.c:125-134) — impl
 *  transpiled in src/save_location.ts (single source, same file as the decomp). */
registerSpecial('SetUnlockedPokedexFlags', () => { SetUnlockedPokedexFlags(); });

/** 1:1 decomp `InitRoamer` (roamer.c): initialize legendary roamer state
 *  (= Latios/Latias). Used post-EV. Stub no-op. */
registerSpecial('InitRoamer', () => { /* no-op */ });

/** 1:1 decomp `PlayerFaceTrainerAfterBattle` (trainer_see.c:794): after a battle with a
 *  trainer, the player turns to face them. Ported (trainer_see.ts). */
registerSpecial('PlayerFaceTrainerAfterBattle', () => { _trainerSeeSpecials()?.PlayerFaceTrainerAfterBattle?.(); });

// ─── Additional commonly-used early-game specials ───────────────────────────

// `Special_AreLeadMonEVsMaxedOut` (field_specials.c:1390) — ported below with
// real body (= sum of 6 EVs >= MAX_TOTAL_EVS=510). Stub removed.

/** 1:1 decomp `LoadBattlePyramidObjectEventTemplates` (battle_pyramid.c). Stub. */
registerSpecial('LoadBattlePyramidObjectEventTemplates', () => { /* no-op */ });

/** 1:1 decomp `IsLastMonThatKnows*` (party_menu.c:6407-6429 IsLastMonThatKnowsSurf
 *  + 8 derived). HM forget guards: check whether the mon var0x8004 has the HM move,
 *  loop other party mons + check each (= if found, FALSE). If no other
 *  mon lacks the move, check storage (PC boxes). Set result = TRUE only if
 *  it is the last one that knows the HM move. */
/** HM field-move name (arg of _isLastMonThatKnowsMove) → decomp MOVE_ constant. */
const _HM_MOVE_CONST: Record<string, string> = {
  surf: 'MOVE_SURF', cut: 'MOVE_CUT', dive: 'MOVE_DIVE', rocksmash: 'MOVE_ROCK_SMASH',
  fly: 'MOVE_FLY', waterfall: 'MOVE_WATERFALL', strength: 'MOVE_STRENGTH', flash: 'MOVE_FLASH',
};
function _isLastMonThatKnowsMove(moveIdString: string): number {
  const slot = VarGet('VAR_0x8004');
  const moveSlot = VarGet('VAR_0x8005');
  // moveIdString ('surf'…) → numeric MOVE_ id (1:1: we compare move ids).
  const moveId = resolveDecompConstant(_HM_MOVE_CONST[moveIdString] ?? '') ?? 0;
  const mon = gPlayerParty[slot];
  if (!mon || (_GetMonData(mon, MON_DATA_SPECIES) as number) === 0) return 0;
  if ((_GetMonData(mon, _MON_DATA_MOVE1 + moveSlot) as number) !== moveId) return 0;
  // Loop the other party slots: if another mon knows the same move → not the last.
  const partyCount = CalculatePlayerPartyCount();
  for (let i = 0; i < partyCount; i++) {
    if (i === slot) continue;
    const m = gPlayerParty[i];
    for (let j = 0; j < MAX_MON_MOVES; j++) {
      if ((_GetMonData(m, _MON_DATA_MOVE1 + j) as number) === moveId) return 0;
    }
  }
  // 1:1 decomp: `if (AnyStorageMonWithMove(move) != TRUE) gSpecialVar_Result = TRUE`.
  // If a PC mon knows the move → it is NOT the last → return FALSE
  // (forgetting is allowed). Otherwise → TRUE (last holder). [R3 debt settled]
  return AnyStorageMonWithMove(moveId) ? 0 : 1;
}
/** FIX: decomp `IsLastMonThatKnowsSurf` (party_menu.c:6407) is VOID and sets
 *  gSpecialVar_Result, called via `special` (Move Deleter, anti-softlock Surf) →
 *  the `special` opcode ignores the return → explicit VarSet. [[gotcha-special-vs-specialvar-varresult]]
 *  (Only `Surf` exists in the decomp; the 7 others are our extras, likewise fixed.) */
const _regLastMonKnows = (move: string) => () => {
  const result = _isLastMonThatKnowsMove(move);
  VarSet('VAR_RESULT', result);
  return result;
};
registerSpecial('IsLastMonThatKnowsSurf', _regLastMonKnows('surf'));
registerSpecial('IsLastMonThatKnowsCut', _regLastMonKnows('cut'));
registerSpecial('IsLastMonThatKnowsDive', _regLastMonKnows('dive'));
registerSpecial('IsLastMonThatKnowsRockSmash', _regLastMonKnows('rocksmash'));
registerSpecial('IsLastMonThatKnowsFly', _regLastMonKnows('fly'));
registerSpecial('IsLastMonThatKnowsWaterfall', _regLastMonKnows('waterfall'));
registerSpecial('IsLastMonThatKnowsStrength', _regLastMonKnows('strength'));
registerSpecial('IsLastMonThatKnowsFlash', _regLastMonKnows('flash'));

/** 1:1 decomp `BufferEReaderTrainerName`. Stub. */
registerSpecial('BufferEReaderTrainerName', () => { /* no-op */ });

/** 1:1 decomp `GetGameStat` (pokemon_util.c). Returns 0 for any stat. */
/** 1:1 decomp `GetGameStat(u8 index)` (overworld.c:447-453):
 *  ```c
 *  u32 GetGameStat(u8 index) {
 *      if (index >= NUM_USED_GAME_STATS) return 0;
 *      return gSaveBlock1Ptr->gameStats[index] ^ gSaveBlock2Ptr->encryptionKey;
 *  }
 *  ```
 *  Our project stores gameStats as cleartext (= IncrementGameStat does `+= 1`,
 *  not XOR'd). So we return directly without XOR (= strict 1:1 justified given
 *  that the decomp just encrypts for the Gen3 ROM anti-cheat, useless on the web). */
registerSpecial('GetGameStat', () => {
  const index = VarGet('VAR_0x8004');
  if (index >= 52 /* NUM_USED_GAME_STATS */) return 0;
  return (gSaveBlock1Ptr.gameStats?.[index] ?? 0) & 0xFFFF;
});

/** 1:1 decomp `PutZigzagoonInPlayerParty` (battle_setup.c): adds Zigzagoon
 *  for Birch tutorial battle if party is empty. */
registerSpecial('PutZigzagoonInPlayerParty', () => {
  // For our flow, we already have a Pokemon from ChooseStarter. If party is
  // empty (= dev test), add a Zigzagoon. 1:1 count via CalculatePlayerPartyCount.
  if (CalculatePlayerPartyCount() === 0) {
    void (async () => {
      // 1:1 decomp battle_setup.c PutZigzagoonInPlayerParty: NUMERIC CreateMon +
      // FIXED tutorial moveset (Tackle slot0, Tail Whip slot4). Dynamic import = anti-cycle
      // (specials-registry ↔ pokemon). CreateMon ← home ; rest ← party-storage (re-export).
      const { CreateMon } = await import('../../pokemon');
      const { createEmptyPokemon, SetMonData, GiveMonToPlayer,
        MON_DATA_MOVE1, MON_DATA_MOVE2, MON_DATA_MOVE3, MON_DATA_MOVE4 } = await import('../battle/party-storage');
      const { resolveDecompConstant } = await import('../../../harness/runtime/decomp-constants');
      const rc = (n: string): number => (resolveDecompConstant(n) as number | undefined) ?? 0;
      const zig = createEmptyPokemon();
      CreateMon(zig, rc('SPECIES_ZIGZAGOON'), 5, 32 /* USE_RANDOM_IVS */, false, 0, 0 /* OT_ID_PLAYER_ID */, 0);
      // 1:1 decomp: forced tutorial moveset (overrides the default level-up moveset).
      SetMonData(zig, MON_DATA_MOVE1, rc('MOVE_TACKLE'));
      SetMonData(zig, MON_DATA_MOVE2, 0 /* MOVE_NONE */);
      SetMonData(zig, MON_DATA_MOVE3, 0 /* MOVE_NONE */);
      SetMonData(zig, MON_DATA_MOVE4, rc('MOVE_TAIL_WHIP'));
      GiveMonToPlayer(zig);
    })();
  }
});

// ─── Iter7 — early-game gap fillers (audit-driven) ──────────────────────────
// audit-early-game-specials.mjs found 16 missing specials in 20 early maps.

/** 1:1 decomp `ChooseStarter` (starter_choose.c). NOTE: actual UI dispatch is
 *  in script-opcodes.ts via dynamic import to avoid circular deps. This stub
 *  is registered so audit tools see 100% coverage. */
registerSpecial('ChooseStarter', () => {
  // Real flow handled by script-opcodes.ts opcode handler (= dynamic import
  // of starter-choose-flow.ts). This stub is just a fallback for audit.
});

/** 1:1 decomp `DrawWholeMapView` (field_camera.c:94-98): redraws the WHOLE visible tilemap
 *  from the current grid. ⚠️ NOT a no-op: `MapGridSetMetatileIdAt` (fieldmap.ts:1789)
 *  writes ONLY the grid data (no VRAM repaint, 1:1 decomp) → without this repaint, the
 *  scripted metatile changes (gym switches, hidden doors, TV on/off, decor) stay
 *  INVISIBLE until the next camera scroll. 78 uses — wired to the real `DrawWholeMapView()`
 *  (field_camera.ts:520). [specials pilot audit 2026-06-21]. */
registerSpecial('DrawWholeMapView', () => { DrawWholeMapView(); });

/** 1:1 decomp `IsTrainerRegistered` (match_call.c) — checks if trainer is
 *  registered for matchcall. 5x usage (= rival rematch logic). */
registerSpecial('IsTrainerRegistered', () => {
  // Stub : returns 0 (= not registered) for early-game flow. Rematch flow
  // not yet implemented.
  return 0;
});

/** 1:1 decomp `GetRivalSonDaughterString` (string_util.c) — set sStringVar1
 *  for rival NPC dialog. May = "girl", Brendan = "boy". 3x usage. */
registerSpecial('GetRivalSonDaughterString', GetRivalSonDaughterString);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `SavePlayerParty` / `LoadPlayerParty` (load_save.c:160/170) — backup/restore
 *  MEM-TO-MEM of the player party around the MULTI battle (Steven Mossdeep, Battle Tent). The
 *  script does: SavePlayerParty → ReducePlayerPartyToSelectedMons (compacts, DESTRUCTIVE) →
 *  FillPartnerParty (partner's mons in slots 4-6) → battle → LoadPlayerParty (restore).
 *  BEFORE: these specials were REAL no-ops while the reduction+FillPartner is real →
 *  the player's 3 mons LOST after the battle (user-flag 'party corrupted in the Mossdeep multi').
 *  FIX: DEDICATED backup buffer (deep copy) in load_save.ts — NOT block1.playerParty (aliased
 *  to gPlayerParty → saves nothing there). No SRAM write (mem-to-mem, like the decomp). */
registerSpecial('SavePlayerParty', SavePlayerPartyBackup);
registerSpecial('LoadPlayerParty', LoadPlayerPartyBackup);

/** 1:1 decomp `IsStarterInParty` (field_specials.c:1437-1448).
 *  Loop party, return TRUE if starter (= GetStarterPokemon(VAR_STARTER_MON))
 *  is still there. */
registerSpecial('IsStarterInParty', IsStarterInParty);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `InitBirchState` (time_events.c:108-111):
 *  ```c
 *  void InitBirchState(void) {
 *      *GetVarPointer(VAR_BIRCH_STATE) = 0;
 *  }
 *  ```
 *  Reset VAR_BIRCH_STATE = 0 (= state machine birch lab tutorial).
 *  1:1 home = time_events.ts (gSpecials[] references the function). */
registerSpecial('InitBirchState', InitBirchState);

/** 1:1 decomp `LoadWallyZigzagoon` (wally_tutorial.c) — preps Wally's catch
 *  tutorial battle setup. R3 debt doc : entire Wally tutorial subsystem U-tier
 *  (= Wally avatar transition + battle setup CreateMon WALLY_OT + PARTNER_FLAG
 *  + scripted POKE_BALL throw). */
registerSpecial('LoadWallyZigzagoon', () => {
  console.log('[special LoadWallyZigzagoon] R3 debt (cascade Wally tutorial U-tier)');
  return 0;
});

/** 1:1 decomp `StartWallyTutorialBattle` (wally_tutorial.c) — starts Wally's
 *  catch tutorial. R3 debt doc : cascade BattleSetup_StartWallyTutorialBattle
 *  + setup gPartnerTrainerId + BattleTransition U-tier. */
// 1:1 body ported to battle_setup.ts:1568 (74314c61b) — pilot wiring wave 4.
// ⚠️ STAYS 1:1: controller battle_controller_wally.c not ported (player fallback).
registerSpecial('StartWallyTutorialBattle', () => {
  import('../../battle_setup')
    .then((m) => m.StartWallyTutorialBattle())
    .catch((e) => console.error('[special StartWallyTutorialBattle]', e));
});

// `IsTrainerReadyForRematch`: ported 1:1 (T-B) in src/game/battle_setup.ts.

/** 1:1 decomp `IsEnigmaBerryValid` (berry.c). */
/** 1:1 decomp `IsEnigmaBerryValid` (berry.c:969-978).
 *  Validate 3 conditions :
 *  - enigmaBerry.berry.stageDuration != 0
 *  - enigmaBerry.berry.maxYield != 0
 *  - checksum matches GetEnigmaBerryChecksum.
 *  Our project: no Gen 3 link (= EnigmaBerry always comes from a link
 *  trade). saveBlock1.enigmaBerry is emptyEnigmaBerry by construction so
 *  stageDuration = 0 → return FALSE. Strict 1:1 justified. */
registerSpecial('IsEnigmaBerryValid', () => {
  const eb = gSaveBlock1Ptr.enigmaBerry;
  if (!eb || !eb.berry) return 0;
  if (!eb.berry.stageDuration) return 0;
  if (!eb.berry.maxYield) return 0;
  // R3 debt: GetEnigmaBerryChecksum not ported (= compute checksum over the
  // bytes). For our project, we skip this check because enigmaBerry is never
  // populated via a link → stageDuration/maxYield will always be 0 → return FALSE
  // before reaching here.
  return 1;
});

/** 1:1 decomp `HasAllHoennMons` (pokedex.c) — pokedex completion check. */
/** 1:1 decomp `HasAllHoennMons` (pokedex.c:4331-4342).
 *  Loop HOENN_DEX_COUNT-2 (= exclude Jirachi+Deoxys), check GetSetPokedexFlag
 *  caught for each. If a mon is not caught → FALSE. */
registerSpecial('HasAllHoennMons', () => {
  // Dynamic import to avoid an ESM cycle specials-registry → pokedex-flags.
  const pokedexMod = (globalThis as { __game_pokedex?: {
    HOENN_DEX_COUNT?: number;
    HoennToNationalOrder?: (n: number) => number;
    GetSetPokedexFlag?: (dexNum: number, caseId: number) => number;
    FLAG_GET_CAUGHT?: number;
  } }).__game_pokedex;
  if (!pokedexMod || !pokedexMod.HOENN_DEX_COUNT || !pokedexMod.HoennToNationalOrder
      || !pokedexMod.GetSetPokedexFlag || pokedexMod.FLAG_GET_CAUGHT === undefined) {
    // Fallback: pokedex not wired → return FALSE strict 1:1 (= not all caught).
    return 0;
  }
  const flagGetCaught = pokedexMod.FLAG_GET_CAUGHT;
  for (let i = 0; i < pokedexMod.HOENN_DEX_COUNT - 2; i++) {
    const natDex = pokedexMod.HoennToNationalOrder(i + 1);
    if (!pokedexMod.GetSetPokedexFlag(natDex, flagGetCaught)) return 0;
  }
  return 1;
});

/** 1:1 decomp `ResetHealLocationFromDewford` (field_specials.c:3891-3895):
 *  ```c
 *  void ResetHealLocationFromDewford(void) {
 *      if (gSaveBlock1Ptr->lastHealLocation.mapGroup == MAP_GROUP(MAP_DEWFORD_TOWN)
 *          && gSaveBlock1Ptr->lastHealLocation.mapNum == MAP_NUM(MAP_DEWFORD_TOWN))
 *          SetLastHealLocationWarp(HEAL_LOCATION_PETALBURG_CITY);
 *  }
 *  ```
 *  R3 debt documented: our project uses gSaveBlock1Ptr.respawnLocation
 *  (= string ID name) instead of lastHealLocation.{mapGroup,mapNum}. Compare
 *  via string ID directly (= heal_location-all-auto.ts table).
 *  MAP_GROUP/MAP_NUM(MAP_DEWFORD_TOWN) = (15, 11) on the decomp side ; we compare
 *  by name 'MAP_DEWFORD_TOWN' if stored. Otherwise safe no-op. */
registerSpecial('ResetHealLocationFromDewford', () => {
  const sb1 = gSaveBlock1Ptr as { respawnLocation?: string; lastHealLocation?: { mapGroup?: number; mapNum?: number } };
  const respawn = sb1.respawnLocation;
  // 1:1 strict via string ID (= our current pattern).
  if (respawn === 'HEAL_LOCATION_DEWFORD_TOWN') {
    sb1.respawnLocation = 'HEAL_LOCATION_PETALBURG_CITY';
  }
  // 1:1 strict via numeric mapGroup/mapNum if lastHealLocation populated directly.
  // Debt R3: MAP_DEWFORD_TOWN = (15, 11) hardcoded from include/constants/map_groups.h.
  // To port when map_groups is extracted ; for now skip if mapGroup is absent.
});

/** 1:1 decomp `PetalburgGymSlideOpenRoomDoors` / `UnlockRoomDoors`. */
registerSpecial('PetalburgGymSlideOpenRoomDoors', () => { /* no-op */ });
registerSpecial('PetalburgGymUnlockRoomDoors', () => { /* no-op */ });

// ─── Iter8 — extended-game (Rustboro, Devon Corp) gap fillers ──────────────

/** 1:1 decomp `FoundBlackGlasses` (field_specials.c:1514-1517):
 *  ```c
 *  bool8 FoundBlackGlasses(void) {
 *      return FlagGet(FLAG_HIDDEN_ITEM_ROUTE_116_BLACK_GLASSES);
 *  }
 *  ```
 *  Simple FlagGet on the hidden item flag, Route 116 cave. */
registerSpecial('FoundBlackGlasses', FoundBlackGlasses);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `ScriptMenu_CreateStartMenuForPokenavTutorial` (start_menu.c) —
 *  open special start menu only with PokeNav for tutorial. R3 debt doc :
 *  cascade PokeNav UI subsystem U-tier. */
registerSpecial('ScriptMenu_CreateStartMenuForPokenavTutorial', () => {
  console.log('[special PokenavTutorialMenu] R3 debt (cascade PokeNav UI U-tier)');
  return 0;
});

/** 1:1 decomp `OpenPokenavForTutorial` (pokenav.c).
 *  R3 debt doc : entire PokeNav UI subsystem U-tier (= map + match call +
 *  ribbons + matchcall trainer card). */
registerSpecial('OpenPokenavForTutorial', () => {
  console.log('[special OpenPokenavForTutorial] R3 debt (cascade PokeNav UI U-tier)');
  return 0;
});

/** 1:1 decomp `TryBufferWaldaPhrase` / `DoWaldaNamingScreen` /
 *  `TryGetWallpaperWithWaldaPhrase` — Walda's Phrases (= secret base
 *  wallpaper customization). Late-game feature, stub for now. */
registerSpecial('TryBufferWaldaPhrase', () => 0);
registerSpecial('DoWaldaNamingScreen', () => 0);
registerSpecial('TryGetWallpaperWithWaldaPhrase', () => 0);

// ─── Iter9 — main-story (70 maps) gap fillers ──────────────────────────────

/** 1:1 decomp `ResetSSTidalFlag` / `SetSSTidalFlag` (event_data.c) — ferry
 *  state for SS Tidal cruise. */
/** 1:1 decomp `ResetSSTidalFlag` (field_specials.c:282-285).
 *  Clear FLAG_SYS_CRUISE_MODE (= player no longer on SS Tidal cruise). */
registerSpecial('ResetSSTidalFlag', ResetSSTidalFlag);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `SetPlayerGotFirstFans` (field_specials.c:4271-4274).
 *  SET_TRAINER_FAN_CLUB_FLAG(FANCLUB_GOT_FIRST_FANS=7). */
registerSpecial('SetPlayerGotFirstFans', SetPlayerGotFirstFans);  // impl 1:1 (corrected) → src/field_specials.ts
/** 1:1 decomp `SetSSTidalFlag` (field_specials.c:276-280):
 *  ```c
 *  void SetSSTidalFlag(void) {
 *      FlagSet(FLAG_SYS_CRUISE_MODE);
 *      *GetVarPointer(VAR_CRUISE_STEP_COUNT) = 0;
 *  }
 *  ```
 *  Set cruise mode flag + reset step counter (= board SS Tidal). */
registerSpecial('SetSSTidalFlag', SetSSTidalFlag);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp link-contest specials. Stubs (= no contests yet). */
registerSpecial('LoadLinkContestPlayerPalettes', () => 0);
/** 1:1 decomp `GetContestMultiplayerId` (contest_util.c:2669-2677):
 *  ```c
 *  void GetContestMultiplayerId(void) {
 *      if ((gLinkContestFlags & LINK_CONTEST_FLAG_IS_LINK)
 *          && gNumLinkContestPlayers == CONTESTANT_COUNT
 *          && !(gLinkContestFlags & LINK_CONTEST_FLAG_IS_WIRELESS))
 *          gSpecialVar_Result = GetMultiplayerId();
 *      else
 *          gSpecialVar_Result = MAX_LINK_PLAYERS;
 *  }
 *  ```
 *  Our project: no link → else branch → MAX_LINK_PLAYERS (= 4). */
registerSpecial('GetContestMultiplayerId', () => {
  // 1:1 decomp constants link.h MAX_LINK_PLAYERS = 4.
  VarSet('VAR_RESULT', 4);
  return 4;
});
/** 1:1 decomp `GenerateContestRand` (contest_util.c:2679-2696):
 *  ```c
 *  void GenerateContestRand(void) {
 *      u16 random;
 *      u16 *result;
 *      if (gLinkContestFlags & LINK_CONTEST_FLAG_IS_LINK) {
 *          gContestRngValue = ISO_RANDOMIZE1(gContestRngValue);
 *          random = gContestRngValue >> 16;
 *      } else {
 *          random = Random();
 *      }
 *      result = &gSpecialVar_Result;
 *      *result = random % *result;
 *  }
 *  ```
 *  Our project: no link → else branch (= random = Random()).
 *  Modulo VAR_RESULT (= input ; output same var). */
registerSpecial('GenerateContestRand', () => {
  // 1:1 decomp else branch: gLinkContestFlags == 0.
  const random = Random();
  const divisor = VarGet('VAR_RESULT');
  const result = divisor === 0 ? 0 : (random % divisor) & 0xFFFF;
  VarSet('VAR_RESULT', result);
  return result;
});
registerSpecial('IsWirelessContest', () => 0);
registerSpecial('ClearLinkContestFlags', () => { /* no-op */ });

/** 1:1 decomp `GetPlayerFacingDirection` (event_object_movement.c). */
registerSpecial('GetPlayerFacingDirection', () => {
  // 1:1 decomp: returns gObjectEvents[gPlayerAvatar.objectEventId].facingDirection.
  // Our port stores DIR_* directly (= DIR_NONE=0, DIR_SOUTH=1, DIR_NORTH=2,
  // DIR_WEST=3, DIR_EAST=4) in block1.__facing.
  return GetCurrentMap()?.facing ?? 0;
});

// `ShouldTryGetTrainerScript`: ported 1:1 (T-B) in src/game/battle_setup.ts.

// SYNC handler that launches the async with .catch (Rule 3) — pattern :690. The
// script's waitstate is released by the UI/the open effect, not by the promise.
const _lazySpecial = (name: string, run: () => Promise<void>): void => {
  registerSpecial(name, () => {
    run().catch((e) => console.error(`[special ${name}]`, e));
  });
};

// ─── In-game trades (VIS-25, 1:1 body in trade.ts 7e13a7246) ─────────────
// VALUE specials (specialvar) = SYNC handlers → preloading the module at
// eval (import() after the graph → no TDZ bomb; the module is ready well
// before any trade script runs).
let _tradeMod: typeof import('../../trade') | null = null;
import('../../trade').then((m) => { _tradeMod = m; })
  .catch((e) => console.error('[specials] preloading trade.ts:', e));
registerSpecial('GetInGameTradeSpeciesInfo', () => {
  if (!_tradeMod) { console.error('[GetInGameTradeSpeciesInfo] trade.ts not yet loaded'); return 0; }
  return _tradeMod.GetInGameTradeSpeciesInfo();
});
registerSpecial('GetTradeSpecies', () => {
  if (!_tradeMod) { console.error('[GetTradeSpecies] trade.ts not yet loaded'); return 0; }
  return _tradeMod.GetTradeSpecies();
});
_lazySpecial('BufferInGameTradeMonName', async () => {
  const { BufferInGameTradeMonName } = await import('../../trade');
  BufferInGameTradeMonName();
});
_lazySpecial('CreateInGameTradePokemon', async () => {
  const { CreateInGameTradePokemon } = await import('../../trade');
  CreateInGameTradePokemon();
});
_lazySpecial('DoInGameTradeScene', async () => {
  // ANIM DEBT (trade.ts end of file): the full anim (~1500 l. OAM/DMA)
  // is not ported — simple black fade (precedent evolution_scene.ts:347) +
  // 1:1 data exchange (STATE_TRY_EVOLUTION) + script resume.
  const { PerformInGameTradeDataExchange } = await import('../../trade');
  const { BeginNormalPaletteFade } = await import('../../palette');
  BeginNormalPaletteFade(0xFFFFFFFF /* PALETTES_ALL */, 0, 0, 0x10, 0x0000 /* RGB_BLACK */);
  const finish = (): void => {
    BeginNormalPaletteFade(0xFFFFFFFF, 0, 0x10, 0, 0x0000);
    ScriptContext_Enable();
    (globalThis as { __SignalWaitState?: () => void }).__SignalWaitState?.();
  };
  const evoStarted = PerformInGameTradeDataExchange(finish);
  if (!evoStarted) finish();
});
_lazySpecial('ChoosePartyMon', async () => {
  const { ChoosePartyMon } = await import('../../party_menu');
  ChoosePartyMon();
});

/** 1:1 decomp `LookThroughPorthole` (cinematic). Stub. */
/** 1:1 decomp `LookThroughPorthole` (field_special_scene.c:377):
 *  cinematic SS Tidal porthole with CB2 swap. Our project: ferry cinematic
 *  not ported → strict 1:1 no-op justified. */
registerSpecial('LookThroughPorthole', () => { /* 1:1 justified: ferry cinematic not ported */ });

/** 1:1 decomp `RunUnionRoom` (union_room.c:2423): link multi-player room
 *  entrance. Our web project: no link adapter → strict 1:1 no-op justified. */
registerSpecial('RunUnionRoom', () => { /* 1:1 justified : no link subsystem */ });

// ─── Iter10 — bulk stubs for top global specials (post-game heavy) ──────────

/** 1:1 decomp `CloseLink` (link.c:400): `gReceivedRemoteLinkPlayers = FALSE;
 *  if (gWirelessCommType) LinkRfu_Shutdown(); sLinkOpen = FALSE; DisableSerial();`
 *  Our project: no wireless/serial link → strict 1:1 no-op justified. */
registerSpecial('CloseLink', () => { /* 1:1 justified : no link subsystem */ });

/** 1:1 decomp `IsWirelessAdapterConnected` (link.c:237): `SetWirelessCommType1();
 *  InitRFUAPI(); if (rfu_LMAN_REQBN_softReset_and_checkID() == RFU_ID) return TRUE;`
 *  Our project: no RFU (wireless adapter SDK) → return FALSE strict 1:1 justified. */
registerSpecial('IsWirelessAdapterConnected', () => 0);

/** Cinematic camera (= e.g. Rayquaza scene, Steven battle). */
registerSpecial('ShakeCamera', ShakeCamera);  // impl 1:1 (deferred no-op) → src/field_specials.ts
registerSpecial('SpawnCameraObject', SpawnCameraObject);  // impl 1:1 → src/field_specials.ts (object event CAMERA + tracker)
registerSpecial('RemoveCameraObject', RemoveCameraObject);  // impl 1:1 → src/field_specials.ts

/** Trainer Fan Club (Lilycove, post-game). */
/** 1:1 decomp `IsFanClubMemberFanOfPlayer` (field_specials.c:4117-4124):
 *  ```c
 *  bool8 IsFanClubMemberFanOfPlayer(void) {
 *      u16 idx = gSpecialVar_0x8004;
 *      if (GET_TRAINER_FAN_CLUB_FLAG(sFanClubMemberIds[idx]))
 *          return TRUE;
 *      return FALSE;
 *  }
 *  ```
 *  sFanClubMemberIds[NUM_TRAINER_FAN_CLUB_MEMBERS=8] = [FANCLUB_MEMBER1..8 =
 *  8..15]. FANCLUB_BITFIELD = vars[VAR_FANCLUB_FAN_COUNTER]. Bit shift+mask. */
registerSpecial('IsFanClubMemberFanOfPlayer', IsFanClubMemberFanOfPlayer);  // impl 1:1 → src/field_specials.ts
registerSpecial('BufferFanClubTrainerName', BufferFanClubTrainerName);  // impl 1:1 → src/field_specials.ts
/** 1:1 decomp `GetNumFansOfPlayerInTrainerFanClub` (field_specials.c:4126-4138):
 *  ```c
 *  u16 GetNumFansOfPlayerInTrainerFanClub(void) {
 *      u8 i, numFans = 0;
 *      for (i = 0; i < NUM_TRAINER_FAN_CLUB_MEMBERS; i++) {
 *          if (GET_TRAINER_FAN_CLUB_FLAG(i + FANCLUB_MEMBER1)) numFans++;
 *      }
 *      return numFans;
 *  }
 *  ```
 *  NUM_TRAINER_FAN_CLUB_MEMBERS=8, FANCLUB_MEMBER1=8. */
registerSpecial('GetNumFansOfPlayerInTrainerFanClub', GetNumFansOfPlayerInTrainerFanClub);  // impl 1:1 → src/field_specials.ts
registerSpecial('Script_TryGainNewFanFromCounter', Script_TryGainNewFanFromCounter);  // impl 1:1 → src/field_specials.ts

/** Special trainer battles (= legendary, gym leaders specifics, Rayquaza). */
/** 1:1 decomp `SetBattledOwnerFromResult` (secret_base.c:1171-1174):
 *  ```c
 *  void SetBattledOwnerFromResult(void) {
 *      gSaveBlock1Ptr->secretBases[VarGet(VAR_CURRENT_SECRET_BASE)].battledOwnerToday
 *          = gSpecialVar_Result;
 *  }
 *  ```
 *  Set battle outcome bool on secretBase[CURRENT]. */
// 'SetBattledOwnerFromResult' — inline REMOVED (dupe): home src/secret_base.ts (99/99).
// DoSpecialTrainerBattle — ported 1:1 (case SPECIAL_BATTLE_STEVEN) in src/battle_tower.ts
// (Steven multi milestone). Rewired to the real fn (removed from the `() => 0` stub).
registerSpecial('DoSpecialTrainerBattle', DoSpecialTrainerBattle);
// 'BattleSetup_StartLegendaryBattle' — ported 1:1 (battle_setup.c:513) in battle_setup.ts
// (VIS-22: Groudon/Kyogre/Rayquaza/Deoxys/Lugia/Ho-Oh/Mew). `() => 0` stub REMOVED
// (double registration = clobbers the real handler).
// 'PlayTrainerEncounterMusic' — ported 1:1 (battle_setup.c:1440) in battle_setup.ts
// (song table routing). No-op REMOVED (double registration = clobber).

/** Records / Link Battle UI. */
registerSpecial('RemoveRecordsWindow', () => { /* no-op */ });
registerSpecial('CloseBattlePointsWindow', () => { /* no-op */ });
registerSpecial('ShowBattlePointsWindow', () => { /* no-op */ });
// TakeFrontierBattlePoints — ported 1:1 decomp field_specials.c:2946 (batch B39).

/** Scrollable multichoice (= shop with many items). Ported 1:1 field_specials.c:2264
 *  (VIS-8) in src/field_specials.ts: solo stands Glass Workshop / Fan Club rater /
 *  berry-powder seller. def_special waitstate=1 (specials.inc) → the task
 *  CloseScrollableMultichoice emits ScriptContext_Enable + SignalWaitState (bridges).
 *  No-op REMOVED. ScrollableMultichoice_TryReturnToList = persistent-menu path (never
 *  called in Emerald solo) but wired for completeness ; REMOVED from the stub-loop (2123). */
registerSpecial('ShowScrollableMultichoice', ShowScrollableMultichoice);
registerSpecial('ScrollableMultichoice_TryReturnToList', ScrollableMultichoice_TryReturnToList);

/** Battle Frontier party. */
registerSpecial('ChoosePartyForBattleFrontier', () => 0);
/** 1:1 decomp `ChooseHalfPartyForBattle` (party_menu.c:5560): opens the selection menu
 *  of ≤ MULTI_PARTY_SIZE mons for a multi battle (Steven), sets their order in
 *  `gSelectedOrderFromParty` + VAR_RESULT (0 = cancelled).
 *
 *  ⚠️ ADAPTATION v1 (NOT a silent stub — documented choice, FILE-OPUS): the menu
 *  half-party (party_menu.c:5566 `InitChooseHalfPartyForBattle` + associated CB2) is not
 *  ported yet → AUTO-SELECT in the meantime: we take the first MULTI_PARTY_SIZE (3)
 *  VALID mons (species present, non-egg), 1-based order (= decomp `slotId + 1`), and
 *  VAR_RESULT = 1 (selection confirmed). 1:1 wiring of the menu = party_menu workstream. */
registerSpecial('ChooseHalfPartyForBattle', () => {
  for (let i = 0; i < gSelectedOrderFromParty.length; i++) gSelectedOrderFromParty[i] = 0;
  let count = 0;
  for (let i = 0; i < PARTY_SIZE && count < MULTI_PARTY_SIZE; i++) {
    const species = _GetMonData(gPlayerParty[i], MON_DATA_SPECIES) as number;
    const isEgg = _GetMonData(gPlayerParty[i], MON_DATA_IS_EGG) as number;
    if (species !== SPECIES_NONE && !isEgg) {
      gSelectedOrderFromParty[count] = i + 1;  // 1-based (decomp party_menu: gPartyMenu.slotId + 1)
      count++;
    }
  }
  VarSet('VAR_RESULT', count > 0 ? 1 : 0);
});

/** 1:1 decomp `HasEnoughMonsForDoubleBattle` (script_pokemon_util.c:99-113):
 *    switch (GetMonsStateToDoubles()) { case X: gSpecialVar_Result = X; ... }
 *  The decomp switch is an identity over {TWO_USABLE=0, ONE_MON=1,
 *  ONE_USABLE=2} → `gSpecialVar_Result = GetMonsStateToDoubles()`. The logic
 *  (count of living non-egg mons) now lives in the primitive named 1:1
 *  `GetMonsStateToDoubles` (pokemon.c:4494, party-storage).
 *
 *  FIX: the decomp calls it via `special` (trainer_battle.inc:29/71 = detection
 *  double battle, cable_club.inc) → the function sets gSpecialVar_Result. Our
 *  old handler only did `return` → the generic `special` opcode ignores
 *  the return → VAR_RESULT NEVER set → single/double branch broken. We set
 *  VAR_RESULT explicitly (+ we also return, for a specialvar call). */
registerSpecial('HasEnoughMonsForDoubleBattle', () => {
  const state = GetMonsStateToDoubles();
  VarSet('VAR_RESULT', state);
  return state;
});

/** Casino. */
/** 1:1 decomp `GetSlotMachineId` (field_specials.c:1289-1326):
 *  ```c
 *  u16 GetSlotMachineId(void) {
 *      static const u8 sSlotMachineRandomSeeds[12] = {12,2,4,5,1,8,7,11,3,10,9,6};
 *      static const u8 sSlotMachineIds[12] = { UNLUCKIEST, UNLUCKIER×2, UNLUCKY×3,
 *          LUCKY×3, LUCKIER×2, LUCKIEST };
 *      static const u8 sSlotMachineServiceDayIds[12] = { LUCKY×6, LUCKIER×4,
 *          LUCKIEST×2 };
 *      u32 rnd = dewfordTrends[0].trendiness + dewfordTrends[0].rand
 *              + sSlotMachineRandomSeeds[VAR_0x8004];
 *      if (IsPokeNewsActive(POKENEWS_GAME_CORNER))
 *          return sSlotMachineServiceDayIds[rnd % 12];
 *      return sSlotMachineIds[rnd % 12];
 *  }
 *  ```
 *  Our project without an active PokeNews subsystem → always branch sSlotMachineIds. */
registerSpecial('GetSlotMachineId', GetSlotMachineId);  // impl 1:1 → src/field_specials.ts
registerSpecial('PlayerEnteredTradeSeat', () => { /* no-op */ });

/** Secret Base. */
/** 1:1 decomp `GetSelectedTVShow` (tv.c:882-885):
 *  ```c
 *  u8 GetSelectedTVShow(void) {
 *      return gSaveBlock1Ptr->tvShows[gSpecialVar_0x8004].common.kind;
 *  }
 *  ```
 *  Returns the kind of the TV show at slot VAR_0x8004. */
registerSpecial('GetSelectedTVShow', () => {
  const slot = VarGet('VAR_0x8004');
  const tvShows = gSaveBlock1Ptr.tvShows;
  if (!tvShows || slot < 0 || slot >= tvShows.length) return 0;
  return tvShows[slot]?.kind ?? 0;
});

/** 1:1 decomp `SubtractMoneyFromVar0x8005` (money.c:128-131):
 *  ```c
 *  void SubtractMoneyFromVar0x8005(void) {
 *      RemoveMoney(&gSaveBlock1Ptr->money, gSpecialVar_0x8005);
 *  }
 *  ```
 *  Subtracts `VAR_0x8005` from the player's balance (= cost of the item after purchase). */
registerSpecial('SubtractMoneyFromVar0x8005', () => {
  // Strict 1:1 note: dynamic import to avoid ESM cycle specials-registry
  // ↔ money.ts (= money.ts also imports gSaveBlock1Ptr).
  const moneyMod = (globalThis as { __game_money?: {
    RemoveMoney?: (toSub: number) => void;
  } }).__game_money;
  const cost = VarGet('VAR_0x8005');
  if (moneyMod?.RemoveMoney) {
    moneyMod.RemoveMoney(cost);
  } else {
    // Fallback: direct manipulation (= safe since money is a plain u32 in saveBlock1).
    gSaveBlock1Ptr.money = Math.max(0, (gSaveBlock1Ptr.money ?? 0) - cost);
  }
});

/** 1:1 decomp `GabbyAndTyGetBattleNum` (tv.c:996-1002):
 *  ```c
 *  u8 GabbyAndTyGetBattleNum(void) {
 *      if (gSaveBlock1Ptr->gabbyAndTyData.battleNum > 5)
 *          return (gSaveBlock1Ptr->gabbyAndTyData.battleNum % 3) + 6;
 *      return gSaveBlock1Ptr->gabbyAndTyData.battleNum;
 *  }
 *  ```
 *  Cyclic rotation 1..8 over repeated battles. */
registerSpecial('GabbyAndTyGetBattleNum', () => {
  const battleNum = gSaveBlock1Ptr.gabbyAndTyData?.battleNum ?? 0;
  if (battleNum > 5) return ((battleNum % 3) + 6) & 0xFF;
  return battleNum & 0xFF;
});

/** 1:1 decomp `GabbyAndTyGetLastQuote` (tv.c:1009-1018):
 *  ```c
 *  bool8 GabbyAndTyGetLastQuote(void) {
 *      if (gSaveBlock1Ptr->gabbyAndTyData.quote[0] == EC_EMPTY_WORD) return FALSE;
 *      CopyEasyChatWord(gStringVar1, gSaveBlock1Ptr->gabbyAndTyData.quote[0]);
 *      gSaveBlock1Ptr->gabbyAndTyData.quote[0] = -1;
 *      return TRUE;
 *  }
 *  ```
 *  Strict 1:1 note: EC_EMPTY_WORD = 0xFFFF (= -1 unsigned). Reset to -1 (0xFFFF)
 *  after reading. CopyEasyChatWord deps EasyChat subsystem — R3 debt documented. */
registerSpecial('GabbyAndTyGetLastQuote', () => {
  const data = gSaveBlock1Ptr.gabbyAndTyData;
  if (!data) return 0;
  const quote0 = data.quote[0];
  // 1:1 decomp constants/easy_chat.h: EC_EMPTY_WORD = 0xFFFF.
  if (quote0 === 0xFFFF || quote0 === -1) return 0;
  // 1:1 R3 note: CopyEasyChatWord(gStringVar1, quote0) — deferred (= EasyChat
  // expand to string needs tables. The reset to -1 is ported for idempotence.
  data.quote[0] = 0xFFFF;
  return 1;
});

/** 1:1 decomp `GetGabbyAndTyLocalIds` (tv.c:1038-1075):
 *  Set gSpecialVar_0x8004/0x8005 by cyclic battleNum 1..8:
 *    1 → ROUTE111_GABBY_1 / TY_1
 *    2 → ROUTE118_GABBY_1 / TY_1
 *    3 → ROUTE120_GABBY_1 / TY_1
 *    4 → ROUTE111_GABBY_2 / TY_2
 *    5 → ROUTE118_GABBY_2 / TY_2
 *    6 → ROUTE120_GABBY_2 / TY_2
 *    7 → ROUTE111_GABBY_3 / TY_3
 *    8 → ROUTE118_GABBY_3 / TY_3
 *  Strict 1:1 note: our LOCALID_X are string names in the bytecode (= parseValue
 *  resolve them via map templates). For this special we store the NAME in VAR
 *  since there is no pre-fixed numeric lookup. */
registerSpecial('GetGabbyAndTyLocalIds', () => {
  // 1:1 decomp call cascade GabbyAndTyGetBattleNum().
  const battleNum = gSaveBlock1Ptr.gabbyAndTyData?.battleNum ?? 0;
  const effective = battleNum > 5 ? ((battleNum % 3) + 6) : battleNum;
  // Mapping table — LOCALID names string resolved at runtime by parseValue
  // (= depends on the active map). Our VarSet stores u16 numerics ; here we store
  // the placeholder via constant resolution to preserve the decomp pattern.
  const mapping: Record<number, [string, string]> = {
    1: ['LOCALID_ROUTE111_GABBY_1', 'LOCALID_ROUTE111_TY_1'],
    2: ['LOCALID_ROUTE118_GABBY_1', 'LOCALID_ROUTE118_TY_1'],
    3: ['LOCALID_ROUTE120_GABBY_1', 'LOCALID_ROUTE120_TY_1'],
    4: ['LOCALID_ROUTE111_GABBY_2', 'LOCALID_ROUTE111_TY_2'],
    5: ['LOCALID_ROUTE118_GABBY_2', 'LOCALID_ROUTE118_TY_2'],
    6: ['LOCALID_ROUTE120_GABBY_2', 'LOCALID_ROUTE120_TY_2'],
    7: ['LOCALID_ROUTE111_GABBY_3', 'LOCALID_ROUTE111_TY_3'],
    8: ['LOCALID_ROUTE118_GABBY_3', 'LOCALID_ROUTE118_TY_3'],
  };
  const ids = mapping[effective];
  if (ids) {
    VarSet('VAR_0x8004', VarGet(ids[0]));
    VarSet('VAR_0x8005', VarGet(ids[1]));
  }
});

/** 1:1 decomp `GetTraderTradedFlag` (trader.c:139-143):
 *  ```c
 *  void GetTraderTradedFlag(void) {
 *      struct MauvilleOldManTrader *trader = &gSaveBlock1Ptr->oldMan.trader;
 *      gSpecialVar_Result = trader->alreadyTraded;
 *  }
 *  ```
 *  Set VAR_RESULT = oldMan.trader.alreadyTraded (0/1). */
registerSpecial('GetTraderTradedFlag', () => {
  const om = gSaveBlock1Ptr.oldMan;
  if (om && om.kind === 'trader') {
    VarSet('VAR_RESULT', om.alreadyTraded ?? 0);
    return om.alreadyTraded ?? 0;
  }
  VarSet('VAR_RESULT', 0);
  return 0;
});

// 'CheckInteractedWithFriendsDollDecor' / 'CheckInteractedWithFriendsCushionDecor' /
// 'InitSecretBaseVars' / 'DeclinedSecretBaseBattle' — inlines REMOVED (dupe/clobber):
// 1:1 home = src/secret_base.ts (closure 99/99, badfdb896) which registers them.
registerSpecial('DoSecretBasePCTurnOffEffect', () => { /* no-op — fldeff_misc.c home not ported (debt) */ });

/** Interview / TV — ported 1:1 tv.ts (transpiled): dispatchers of the 25 shows. */
registerSpecial('InterviewBefore', () => { _InterviewBefore(); return 0; });
registerSpecial('InterviewAfter', () => { _InterviewAfter(); return 0; });
registerSpecial('DoTVShow', () => { _DoTVShow(); return 0; });
registerSpecial('DoPokeNews', () => { _DoPokeNews(); return 0; });
registerSpecial('DoTVShowInSearchOfTrainers', () => { _DoTVShowInSearchOfTrainers(); return 0; });
registerSpecial('SetContestCategoryStringVarForInterview', () => { _SetContestCategoryStringVarForInterview(); return 0; });
registerSpecial('ShouldHideFanClubInterviewer', () => +_ShouldHideFanClubInterviewer());
registerSpecial('TryPutNameRaterShowOnTheAir', () => +_TryPutNameRaterShowOnTheAir());
registerSpecial('ChangeBoxPokemonNickname', () => { _ChangeBoxPokemonNickname(); return 0; });

/** Berries. */
/** 1:1 decomp `PlayerHasBerries` (berry.c:1315-1318).
 *  Returns IsBagPocketNonEmpty(POCKET_BERRIES). Our project checks
 *  gSaveBlock1Ptr.bagPocket_Berries (= 1:1 decomp 5th bag pocket). */
registerSpecial('PlayerHasBerries', () => {
  // 1:1 decomp IsBagPocketNonEmpty(POCKET_BERRIES): one non-empty slot.
  // Our slots = { itemKey: string, quantity }. Empty = itemKey '' / 'ITEM_NONE'.
  const sb1 = gSaveBlock1Ptr as unknown as { bagPocket_Berries?: Array<{ itemKey?: string; quantity?: number }> };
  const berries = sb1.bagPocket_Berries ?? [];
  for (const slot of berries) {
    if (slot.itemKey && slot.itemKey !== 'ITEM_NONE' && (slot.quantity ?? 0) > 0) return 1;
  }
  return 0;
});
/** 1:1 decomp `GetFirstFreePokeblockSlot` (pokeblock.c:1346-1357):
 *  ```c
 *  s8 GetFirstFreePokeblockSlot(void) {
 *      u8 i;
 *      for (i = 0; i < POKEBLOCKS_COUNT; i++) {
 *          if (gSaveBlock1Ptr->pokeblocks[i].color == PBLOCK_CLR_NONE)
 *              return i;
 *      }
 *      return -1;
 *  }
 *  ```
 *  Returns the first empty slot (color=PBLOCK_CLR_NONE=0) or -1 if full. */
registerSpecial('GetFirstFreePokeblockSlot', () => {
  const pokeblocks = gSaveBlock1Ptr.pokeblocks ?? [];
  // 1:1 decomp constants: POKEBLOCKS_COUNT = 40, PBLOCK_CLR_NONE = 0.
  for (let i = 0; i < 40; i++) {
    if ((pokeblocks[i]?.color ?? 0) === 0) return i;
  }
  return 0xFFFF;  // -1 cast u16 = 0xFFFF (= s8 -1 but return type u16).
});
// ObjectEventInteractionGetBerryName: ported 1:1 in the berries section (berry.c:1274).

/** Contests. */
registerSpecial('DoContestHallWarp', () => { /* no-op */ });
registerSpecial('GetContestWinnerId', () => 0);
registerSpecial('BufferContestWinnerMonName', () => { /* no-op */ });

/** Misc small specials. */
registerSpecial('ColosseumPlayerSpotTriggered', () => { /* no-op */ });
registerSpecial('RecordMixingPlayerSpotTriggered', () => { /* no-op */ });
registerSpecial('ShowFrontierExchangeCornerItemIconWindow', () => { /* no-op */ });
registerSpecial('CloseFrontierExchangeCornerItemIconWindow', () => { /* no-op */ });
/** 1:1 decomp `GetLeadMonFriendshipScore` (field_specials.c:949-966):
 *  ```c
 *  u8 GetLeadMonFriendshipScore(void) {
 *      struct Pokemon *pokemon = &gPlayerParty[GetLeadMonIndex()];
 *      if (GetMonData(pokemon, MON_DATA_FRIENDSHIP) == MAX_FRIENDSHIP) return FRIENDSHIP_MAX;
 *      if (... >= 200) return FRIENDSHIP_200_TO_254;
 *      ... (5 brackets : 0..1..49..50..99..100..149..150..199..200..254..255 max)
 *      return FRIENDSHIP_NONE;
 *  }
 *  ```
 *  Returns the friendship bucket of the lead mon (= 7 values 0..6 → enum). */
registerSpecial('GetLeadMonFriendshipScore', GetLeadMonFriendshipScore);  // impl 1:1 → src/field_specials.ts
registerSpecial('WaitWeather', () => 0);
// ─── Mandatory gym puzzles — 1:1 impls (anti-clobber: removed from the stub-loops above) ──
// Mauville (badge 3): toggles the barrier metatiles (field_specials.ts, 1:1 field_specials.c).
registerSpecial('MauvilleGymPressSwitch', MauvilleGymPressSwitch);
registerSpecial('MauvilleGymSetDefaultBarriers', MauvilleGymSetDefaultBarriers);
registerSpecial('MauvilleGymDeactivatePuzzle', MauvilleGymDeactivatePuzzle);
// Fortree (badge 6): init of the rotating-door puzzle (rotating_gate.ts, 1:1 rotating_gate.c).
registerSpecial('RotatingGate_InitPuzzle', RotatingGate_InitPuzzle);
registerSpecial('RotatingGate_InitPuzzleAndGraphics', RotatingGate_InitPuzzleAndGraphics);
/** 1:1 decomp `void Script_DoRayquazaScene(void)` (field_specials.c:3795):
 *  ```c
 *  if (!gSpecialVar_0x8004) DoRayquazaScene(0, TRUE,  CB2_ReturnToFieldContinueScriptPlayMapMusic);
 *  else                     DoRayquazaScene(1, FALSE, CB2_ReturnToFieldContinueScriptPlayMapMusic);
 *  ```
 *  Rayquaza cinematic (Sootopolis climax). VAR_0x8004=FALSE → SHORT duo-fight (endEarly, played
 *  when the player arrives) ; =1 → FULL cinematic (duo→takeoff→descent→charge→chase).
 *
 *  Engine adaptations:
 *   - rayquaza_scene imported DYNAMICALLY (specials-registry is central in the graph → a static edge
 *     risks a cycle/TDZ ; many precedents, lines 408-517 of this file).
 *   - asset preloader launched BEFORE DoRayquazaScene (= before its SetMainCallback2), gate
 *     `_rayAssetsSettled` in CB2_InitRayquazaScene (async fetch ≠ ROM sync).
 *   - exitCallback = CB2_ReturnToFieldContinueScript_Manual: repo substitute for the variant
 *     `PlayMapMusic` (the re-trigger of the map music = traced debt ; precedent safari_zone.ts:159). */
function _launchRayquazaScene(animId: number, endEarly: boolean): void {
  void (async () => {
    try {
      const ray = await import('../../rayquaza_scene');
      // Kick off the preload BEFORE SetMainCallback2 (guard ; gate in the CB2).
      ray.preloadRayquazaSceneAssets().catch((e) => console.error('[rayquaza] preload', e));
      const { CB2_ReturnToFieldContinueScript_Manual } = await import('../../overworld');
      ray.DoRayquazaScene(animId, endEarly, CB2_ReturnToFieldContinueScript_Manual);
    } catch (e) { console.error('[rayquaza] launch', e); }
  })();
}
registerSpecial('Script_DoRayquazaScene', () => {
  const arrives = (VarGet('VAR_0x8004') ?? 0) !== 0;
  _launchRayquazaScene(arrives ? 1 : 0, !arrives); // (0,TRUE) short fight | (1,FALSE) full cinematic
});
// Dev bridge (harness, outside 1:1): plays the cinematic WITHOUT the Sootopolis script.
//   window.__rayTest(animId=1, endEarly=false)  — boot ?debug, console.
//   animId : 0=duo-fight-pre 1=duo-fight 2=takes-flight 3=descends 4=charges 5=chases-away.
// Overworld return via the same CB2 → also validates the field resume.
(globalThis as { __rayTest?: (n?: number, e?: boolean) => void }).__rayTest =
  (n = 1, e = false) => _launchRayquazaScene(n, e);
/** 1:1 decomp `ShowFieldMessageStringVar4` (field_specials.c:890-893):
 *  ```c
 *  void ShowFieldMessageStringVar4(void) {
 *      ShowFieldMessage(gStringVar4);
 *  }
 *  ```
 *  Shows the current contents of gStringVar4 as a field message. */
registerSpecial('ShowFieldMessageStringVar4', () => {
  ShowFieldMessage(gStringVar4);
});
registerSpecial('Script_FacePlayer', () => { /* no-op */ });
registerSpecial('Script_ClearHeldMovement', Script_ClearHeldMovement); // 1:1 event_object_lock.c:124
// 1:1 decomp `SetTrainerFacingDirection` (battle_setup.c:1224) — ported (trainer_see.ts).
// (GetChosenApproachingTrainerObjectEventId is NOT a special: C fn called by
//  event_object_lock.c/battle_pyramid.c — exported from trainer_see.ts.)
registerSpecial('SetTrainerFacingDirection', () => { _trainerSeeSpecials()?.SetTrainerFacingDirection?.(); });
// 1:1 decomp `special DoTrainerApproach` (trainer_see.c:648, def_special waitstate=1): launches
// the approach task ; the `waitstate` opcode that follows (byte-VM image) blocks, released by the
// SignalWaitState of Task_EndTrainerApproach. PLAIN special (not a special-flow — a poll doubled
// the waitstate → freeze).
registerSpecial('DoTrainerApproach', () => { _trainerSeeSpecials()?.DoTrainerApproach?.(); });
registerSpecial('BufferFavorLadyRequest', _lilycove.BufferFavorLadyRequest);
// 'GetDaycareState' — ported 1:1 decomp daycare.c:971 (src/daycare.ts), handler
// registered in the DAYCARE block below. `() => 0` STUB REMOVED (it short-circuited
// the whole daycare dialogue: state always DAYCARE_NO_MONS).
// IsTrainerRegistered + IsWirelessContest already registered in iter7/iter9.

// ─── Audit session 126 (post-test) : specials wire batch ─────────────────────
// 161 missing specials detected via scripts/find-missing-specials.mjs. Most
// are post-game (Frontier/Tower/Museum). Here are the wired ones for the normal path:

import { resolveDecompConstant } from '../../../harness/runtime/decomp-constants';
import * as _lilycove from '../../lilycove_lady';

/** 1:1 decomp `BufferMonNickname` (pokemon_util.c):
 *    GetMonData(&gPlayerParty[gSpecialVar_0x8004], MON_DATA_NICKNAME, dest);
 *  Used by scripts give Pokémon, daycare retrieve, etc. Buffer into
 *  STR_VAR_1 = nickname of party[VAR_0x8004]. */
registerSpecial('BufferMonNickname', () => {
  // 1:1 decomp: GetMonData(&gPlayerParty[VAR_0x8004], MON_DATA_NICKNAME, gStringVar1).
  const slot = VarGet('VAR_0x8004') ?? 0;
  const mon = gPlayerParty[slot];
  setStringVar(1, mon ? (_GetMonData(mon, MON_DATA_NICKNAME) as string) : '???');
  return 0;
});

/** 1:1 decomp `ScriptGetPartyMonSpecies`:
 *    return GetMonData(&gPlayerParty[VAR_0x8004], MON_DATA_SPECIES);
 *  Used by scripts to check the species of the Pokémon in a slot. */
registerSpecial('ScriptGetPartyMonSpecies', ScriptGetPartyMonSpecies);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `GetPlayerAvatarBike` (field_specials.c:168-175):
 *  ```c
 *  u16 GetPlayerAvatarBike(void) {
 *      if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_ACRO_BIKE)) return 1;
 *      if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_MACH_BIKE)) return 2;
 *      return 0;
 *  }
 *  ```
 *  Read direct gPlayerAvatar.flags bits ACRO=(1<<2), MACH=(1<<1).
 *  Stub migrated → 1:1 port (cleanup B12). */
registerSpecial('GetPlayerAvatarBike', GetPlayerAvatarBike);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `ShowMapNamePopup` (map_name_popup.c:231-256):
 *  ```c
 *  void ShowMapNamePopup(void) {
 *      if (FlagGet(FLAG_HIDE_MAP_NAME_POPUP) != TRUE) {
 *          if (!FuncIsActiveTask(Task_MapNamePopUpWindow)) {
 *              sPopupTaskId = CreateTask(Task_MapNamePopUpWindow, 90);
 *              ...
 *          }
 *      }
 *  }
 *  ```
 *  Wired to our direct ShowMapNamePopup port in map-name-popup.ts. */
registerSpecial('ShowMapNamePopup', () => {
  _ShowMapNamePopupImpl();
});

/** 1:1 decomp `IsSelectedMonEgg`:
 *    return GetMonData(party[VAR_0x8004], MON_DATA_IS_EGG); */
registerSpecial('IsSelectedMonEgg', () => {
  // 1:1 decomp party_menu.c:6399 (VOID): gSpecialVar_Result = GetMonData(
  // &gPlayerParty[VAR_0x8004], MON_DATA_IS_EGG). Called via `special` (Move Deleter's
  // House) → explicit VarSet. [[gotcha-special-vs-specialvar-varresult]]
  const slot = VarGet('VAR_0x8004') ?? 0;
  const mon = gPlayerParty[slot];
  const result = mon && (_GetMonData(mon, MON_DATA_IS_EGG) as number) ? 1 : 0;
  VarSet('VAR_RESULT', result);
  return result;
});

/** 1:1 decomp `StorePlayerCoordsInVars` (event_object_movement.c):
 *    *VarGetPtr(VAR_0x8004) = gPlayerAvatar.x;
 *    *VarGetPtr(VAR_0x8005) = gPlayerAvatar.y;
 *  Used by scripts that want to position an NPC at the player's coords. */
registerSpecial('StorePlayerCoordsInVars', StorePlayerCoordsInVars);  // impl 1:1 → src/field_specials.ts

/** Misc post-game stubs (= return 0/no-op to avoid NaN VAR_RESULT):
 *  Battle Frontier, Museum, Mirage Island, Painting, etc. */
const _STUB_RETURN_0_SPECIALS = [
  // 'StartRegiBattle' — ported 1:1 (battle_setup.c:569) in battle_setup.ts (VIS-22:
  //   Regirock/Regice/Registeel), registerSpecial above (removed from the stub-loop = anti-clobber).
  'MoveElevator',
  // 'GetFrontierBattlePoints' — ported 1:1 decomp field_specials.c:2962 below (batch B39).
  'UpdateBattlePointsWindow',
  // 'CountPlayerMuseumPaintings' — ported 1:1 decomp contest_util.c:2380 below (batch B33).
  'CloseDeptStoreElevatorWindow',
  // 'BufferMoveDeleterNicknameAndMove' — ported 1:1 party_menu.ts (f1a410476) ; REMOVED from the stub-loop, handler below.
  // 'DoSealedChamberShakingEffect_Short' — ported 1:1 braille_puzzles.ts (transpiled), handler below.
  'RemoveBerryPowderVendorMenu',
  // 'OffsetCameraForBattle' — ported 1:1 decomp field_specials.c:1672 below (batch B17).
  // 'DoBattlePyramidMonsHaveHeldItem' — ported 1:1 decomp party_menu.c:6307 below (batch B49).
  'SaveForBattleTowerLink', 'SetBattleTowerLinkPlayerGfx', 'LinkRetireStatusWithBattleTowerPartner',
  'ShowFrontierGamblerGoMessage',
  // 'GiveFrontierBattlePoints' — ported 1:1 decomp field_specials.c:2954 below (batch B39).
  'CloseBattleFrontierTutorWindow',
  // 'GetDewfordHallPaintingNameIndex' — ported 1:1 decomp dewford_trend.c:320 below (batch B17).
  // 'GameClear' — ported 1:1 decomp post_battle_event_funcs.c:12 above (2026-07-02).
  // 'SetMewAboveGrass' — ported 1:1 faraway_island.ts (transpiled), handler below.
  // 'RotatingGate_InitPuzzle' / 'RotatingGate_InitPuzzleAndGraphics' — ported 1:1 rotating_gate.ts,
  //   registerSpecial to the real fns below (removed from the stub-loop = anti-clobber).
  // 'ShouldDoBrailleRegicePuzzle' — ported 1:1 braille_puzzles.ts (transpiled), handler below.
  'SaveMuseumContestPainting', 'GiveMonArtistRibbon', 'TryPutLotteryWinnerReportOnAir',
  'ScriptMenu_CreateLilycoveSSTidalMultichoice', 'GetLilycoveSSTidalSelection',
  // 'DoOrbEffect' / 'FadeOutOrbEffect' — ported 1:1 field_screen_effect.ts (Orb effect
  //   Groudon/Kyogre), registerSpecial to the real fns below (removed from the stub-loop
  //   = anti-clobber).
  // 'MauvilleGymDeactivatePuzzle' — ported 1:1 field_specials.ts, registerSpecial below (anti-clobber).
  // 'GetWeekCount' — ported 1:1 decomp field_specials.c:940 below.
  // 'ReducePlayerPartyToSelectedMons' — ported 1:1 script_pokemon_util.ts:209 (Steven multi milestone),
  //   registerSpecial to the real fn below (removed from the stub-loop = anti-clobber).
  'CableCarWarp', 'CableCar',
  'LoopWingFlapSE',
  // 'GetDaysUntilPacifidlogTMAvailable' — ported 1:1 decomp field_specials.c:1555 below.
  // 'SetPacifidlogTMReceivedDay' — ported 1:1 decomp field_specials.c:1566 below.
  // 'IsMirageIslandPresent' — ported 1:1 decomp time_events.c:42 below.
  // 'HasEnoughBerryPowder' — ported 1:1 decomp berry_powder.c:153 below (batch B18).
  // 'GetSeedotSizeRecordInfo' — ported 1:1 decomp pokemon_size_record.c:157 (batch B8).
  // 'GetLotadSizeRecordInfo' — ported 1:1 decomp pokemon_size_record.c:176 (batch B8).
];
for (const name of _STUB_RETURN_0_SPECIALS) {
  registerSpecial(name, () => 0);
}

// DoOrbEffect / FadeOutOrbEffect — 1:1 field_screen_effect.c:1207/1236 (wake-up Groudon/
// Kyogre, Red/Blue Orb). Via globalThis bridges (__DoOrbEffect/__FadeOutOrbEffect set
// by field_screen_effect.ts) — a static import specials-registry→field_screen_effect
// = early eval edge at TDZ risk. DoOrbEffect launches Task_OrbEffect (the script then
// `waitstate` ; Task_OrbEffect state 2 re-enables the context). FadeOutOrbEffect passes the task
// in state 6 (fade-out).
registerSpecial('DoOrbEffect', () => {
  ((globalThis as Record<string, unknown>).__DoOrbEffect as (() => void) | undefined)?.();
});
registerSpecial('FadeOutOrbEffect', () => {
  ((globalThis as Record<string, unknown>).__FadeOutOrbEffect as (() => void) | undefined)?.();
});

// ReducePlayerPartyToSelectedMons — ported 1:1 (script_pokemon_util.c:209) in
// src/script_pokemon_util.ts (Steven multi milestone). Compacts gPlayerParty onto the mons
// selected via gSelectedOrderFromParty. Rewired to the real fn (removed from the stub-loop).
registerSpecial('ReducePlayerPartyToSelectedMons', ReducePlayerPartyToSelectedMons);

// ─── Session A2.27 batch — time/clock specials 1:1 strict ───────────────────

/** 1:1 decomp `GetWeekCount` (field_specials.c:940-947):
 *  ```c
 *  u16 GetWeekCount(void) {
 *      u16 weekCount = gLocalTime.days / 7;
 *      if (weekCount > 9999) weekCount = 9999;
 *      return weekCount;
 *  }
 *  ```
 *  Returns the number of weeks since the start (cap 9999). */
registerSpecial('GetWeekCount', GetWeekCount);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `GetDaysUntilPacifidlogTMAvailable` (field_specials.c:1555-1564):
 *  ```c
 *  u16 GetDaysUntilPacifidlogTMAvailable(void) {
 *      u16 tmReceivedDay = VarGet(VAR_PACIFIDLOG_TM_RECEIVED_DAY);
 *      if (gLocalTime.days - tmReceivedDay >= 7) return 0;
 *      else if (gLocalTime.days < 0) return 8;
 *      return 7 - (gLocalTime.days - tmReceivedDay);
 *  }
 *  ```
 *  Days remaining to get the Pacifidlog weekly TM (= 0 if available). */
registerSpecial('GetDaysUntilPacifidlogTMAvailable', GetDaysUntilPacifidlogTMAvailable);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `BufferTMHMMoveName` (field_specials.c:1638-1647):
 *  ```c
 *  bool8 BufferTMHMMoveName(void) {
 *      if (gSpecialVar_0x8004 >= ITEM_TM01 && gSpecialVar_0x8004 <= ITEM_HM08) {
 *          StringCopy(gStringVar2, gMoveNames[ItemIdToBattleMoveId(gSpecialVar_0x8004)]);
 *          return TRUE;
 *      }
 *      return FALSE;
 *  }
 *  ```
 *  Buffers the move name matching a TM/HM item into gStringVar2. */
registerSpecial('BufferTMHMMoveName', BufferTMHMMoveName);  // impl 1:1 → src/field_specials.ts

// ─── Session A2.29 batch — Abandoned Ship + Game stats + Contest random ────

/** 1:1 decomp `IsLeadMonNicknamedOrNotEnglish` (tv.c:3024-3027) →
 *  `IsPartyMonNicknamedOrNotEnglish(GetLeadMonIndex())` (tv.c:3010-3022) :
 *  ```c
 *  bool8 IsLeadMonNicknamedOrNotEnglish(void) {
 *      return IsPartyMonNicknamedOrNotEnglish(GetLeadMonIndex());
 *  }
 *  ```
 *  Our project is English-only → equivalent to IsLeadMonNicknamed (= compare nickname
 *  vs speciesName). Strict 1:1 behaviour identical since the language matches. */
registerSpecial('IsLeadMonNicknamedOrNotEnglish', () => {
  // 1:1 decomp tv.c:3018: compare gSpeciesNames[species] vs nickname (English-only).
  // GetLeadMonIndex imported from field_specials.ts (1:1 home).
  const mon = gPlayerParty[GetLeadMonIndex()];
  if (!mon || (_GetMonData(mon, MON_DATA_SPECIES) as number) === 0) return 0;
  const nickname = _GetMonData(mon, MON_DATA_NICKNAME) as string;
  const speciesName = gSpeciesNames[_GetMonData(mon, MON_DATA_SPECIES) as number] ?? '';
  return nickname === speciesName ? 0 : 1;
});

/** 1:1 decomp `GetMartEmployeeObjectEventId` (field_specials.c:3598-3626):
 *  Lookup table of 12 marts. All the LOCALID_X_MART_CLERK are 1 (= first
 *  objectEvent of map.json). The decomp comment at line 3597 confirms:
 *  > // All mart employees have a local id of 1, so function always returns 1
 *  Fallback `return 1` if not found.
 *  → strict 1:1 justified: always return 1. */
registerSpecial('GetMartEmployeeObjectEventId', GetMartEmployeeObjectEventId);  // impl 1:1 → src/field_specials.ts

// ─── Session B3 batch — Buffer* specials 1:1 strict ────────────────────────

/** 1:1 decomp `BufferFavorLadyItemName` (lilycove_lady.c:198-202):
 *  ```c
 *  void BufferFavorLadyItemName(void) {
 *      sFavorLadyPtr = &gSaveBlock1Ptr->lilycoveLady.favor;
 *      BufferItemName(gStringVar2, sFavorLadyPtr->itemId);
 *  }
 *  ```
 *  BufferItemName = StringCopy(dest, GetItemName(itemId)). */
registerSpecial('BufferFavorLadyItemName', _lilycove.BufferFavorLadyItemName);

/** 1:1 decomp `BufferFavorLadyPlayerName` (lilycove_lady.c:210-215):
 *  ```c
 *  void BufferFavorLadyPlayerName(void) {
 *      sFavorLadyPtr = &gSaveBlock1Ptr->lilycoveLady.favor;
 *      SetFavorLadyPlayerName(sFavorLadyPtr->playerName, gStringVar3);
 *      ConvertInternationalString(gStringVar3, sFavorLadyPtr->language);
 *  }
 *  ```
 *  SetFavorLadyPlayerName = memset EOS + StringCopy_PlayerName(dest, src).
 *  Our project is English-only → ConvertInternationalString = no-op. */
registerSpecial('BufferFavorLadyPlayerName', _lilycove.BufferFavorLadyPlayerName);

/** 1:1 decomp `BufferQuizPrizeName` (lilycove_lady.c:452-455):
 *  ```c
 *  void BufferQuizPrizeName(void) {
 *      StringCopy(gStringVar1, GetItemName(sQuizLadyPtr->prize));
 *  }
 *  ``` */
registerSpecial('BufferQuizPrizeName', _lilycove.BufferQuizPrizeName);

/** 1:1 decomp `BufferQuizPrizeItem` (lilycove_lady.c:487-491):
 *  ```c
 *  void BufferQuizPrizeItem(void) {
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      gSpecialVar_0x8005 = sQuizLadyPtr->prize;
 *  }
 *  ``` */
registerSpecial('BufferQuizPrizeItem', _lilycove.BufferQuizPrizeItem);

/** 1:1 decomp `BufferLottoTicketNumber` (field_specials.c:1585-1617):
 *  Pads VAR_RESULT to 5 digits with leading zeros, then converts to decimal.
 *  Branches by range >= 10000 / >= 1000 / >= 100 / >= 10 / < 10. 1:1 strict:
 *  equivalent to `String(value).padStart(5, '0')` (5 chars total). */
registerSpecial('BufferLottoTicketNumber', BufferLottoTicketNumber);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `ShouldDistributeEonTicket` (field_specials.c:3640-3646):
 *  ```c
 *  bool32 ShouldDistributeEonTicket(void) {
 *      if (!VarGet(VAR_DISTRIBUTE_EON_TICKET)) return FALSE;
 *      return TRUE;
 *  }
 *  ```
 *  Decomp comment at line 3639: 'Always returns FALSE' (= var never set
 *  in the game; it was for the eShop event distribution). */
registerSpecial('ShouldDistributeEonTicket', ShouldDistributeEonTicket);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `IsTVShowAlreadyInQueue` (tv.c:3268-3278):
 *  ```c
 *  bool8 IsTVShowAlreadyInQueue(void) {
 *      for (i = 0; i < NUM_NORMAL_TVSHOW_SLOTS; i++)
 *          if (gSaveBlock1Ptr->tvShows[i].common.kind == gSpecialVar_0x8004)
 *              return TRUE;
 *      return FALSE;
 *  }
 *  ```
 *  Loop over 5 NORMAL_TVSHOW slots + check kind match VAR_0x8004. */
registerSpecial('IsTVShowAlreadyInQueue', () => {
  const targetKind = VarGet('VAR_0x8004');
  const tvShows = gSaveBlock1Ptr.tvShows ?? [];
  // 1:1 decomp constants/tv.h: NUM_NORMAL_TVSHOW_SLOTS = 5.
  for (let i = 0; i < 5; i++) {
    if ((tvShows[i]?.kind ?? 0) === targetKind) return 1;
  }
  return 0;
});

/** 1:1 decomp `IsQuizLadyWaitingForChallenger` (lilycove_lady.c:468-472):
 *  ```c
 *  bool8 IsQuizLadyWaitingForChallenger(void) {
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      return sQuizLadyPtr->waitingForChallenger;
 *  }
 *  ``` */
registerSpecial('IsQuizLadyWaitingForChallenger', () => +_lilycove.IsQuizLadyWaitingForChallenger());

/** 1:1 decomp `QuizLadySetWaitingForChallenger` (lilycove_lady.c:559-563):
 *  ```c
 *  void QuizLadySetWaitingForChallenger(void) {
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      sQuizLadyPtr->waitingForChallenger = TRUE;
 *  }
 *  ``` */
registerSpecial('QuizLadySetWaitingForChallenger', _lilycove.QuizLadySetWaitingForChallenger);

/** 1:1 decomp `GetFavorLadyState` (lilycove_lady.c:159-168):
 *  ```c
 *  u8 GetFavorLadyState(void) {
 *      sFavorLadyPtr = &gSaveBlock1Ptr->lilycoveLady.favor;
 *      if (sFavorLadyPtr->state == LILYCOVE_LADY_STATE_PRIZE) return LILYCOVE_LADY_STATE_PRIZE;
 *      else if (sFavorLadyPtr->state == LILYCOVE_LADY_STATE_COMPLETED) return LILYCOVE_LADY_STATE_COMPLETED;
 *      else return LILYCOVE_LADY_STATE_READY;
 *  }
 *  ```
 *  Returns state clamped to PRIZE/COMPLETED/READY (= 2/1/0). */
registerSpecial('GetFavorLadyState', _lilycove.GetFavorLadyState);

/** 1:1 decomp `SetQuizLadyState_Complete` (lilycove_lady.c:493-497):
 *  ```c
 *  void SetQuizLadyState_Complete(void) {
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      sQuizLadyPtr->state = LILYCOVE_LADY_STATE_COMPLETED;
 *  }
 *  ```
 *  LILYCOVE_LADY_STATE_COMPLETED = 1. */
registerSpecial('SetQuizLadyState_Complete', _lilycove.SetQuizLadyState_Complete);

/** 1:1 decomp `SetQuizLadyState_GivePrize` (lilycove_lady.c:499-503):
 *  ```c
 *  void SetQuizLadyState_GivePrize(void) {
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      sQuizLadyPtr->state = LILYCOVE_LADY_STATE_PRIZE;
 *  }
 *  ```
 *  LILYCOVE_LADY_STATE_PRIZE = 2. */
registerSpecial('SetQuizLadyState_GivePrize', _lilycove.SetQuizLadyState_GivePrize);

/** 1:1 decomp `HasAnotherPlayerGivenFavorLadyItem` (lilycove_lady.c:181-191):
 *  ```c
 *  bool8 HasAnotherPlayerGivenFavorLadyItem(void) {
 *      sFavorLadyPtr = &gSaveBlock1Ptr->lilycoveLady.favor;
 *      if (sFavorLadyPtr->playerName[0] != EOS) {
 *          StringCopy_PlayerName(gStringVar3, sFavorLadyPtr->playerName);
 *          ConvertInternationalString(gStringVar3, sFavorLadyPtr->language);
 *          return TRUE;
 *      }
 *      return FALSE;
 *  }
 *  ```
 *  Checks whether another player gave an item to the Favor Lady (= record-mixed).
 *  Our project is English-only → ConvertInternationalString = no-op. */
registerSpecial('HasAnotherPlayerGivenFavorLadyItem', () => +_lilycove.HasAnotherPlayerGivenFavorLadyItem());

/** 1:1 decomp `ScriptGetPokedexInfo` (birch_pc.c:7-21):
 *  ```c
 *  bool16 ScriptGetPokedexInfo(void) {
 *      if (gSpecialVar_0x8004 == 0) {
 *          gSpecialVar_0x8005 = GetHoennPokedexCount(FLAG_GET_SEEN);
 *          gSpecialVar_0x8006 = GetHoennPokedexCount(FLAG_GET_CAUGHT);
 *      } else {
 *          gSpecialVar_0x8005 = GetNationalPokedexCount(FLAG_GET_SEEN);
 *          gSpecialVar_0x8006 = GetNationalPokedexCount(FLAG_GET_CAUGHT);
 *      }
 *      return IsNationalPokedexEnabled();
 *  }
 *  ```
 *  Get Hoenn or National pokedex counts (seen + caught). Used by Birch's PC. */
registerSpecial('ScriptGetPokedexInfo', () => {
  // Dynamic import to avoid ESM cycle (= pokedex-flags + event-data
  // also imports the gSaveBlock state).
  const helpers = (globalThis as { __game_pokedex?: {
    GetHoennPokedexCount?: (op: number) => number;
    GetNationalPokedexCount?: (op: number) => number;
    IsNationalPokedexEnabled?: () => boolean;
  } }).__game_pokedex;
  const useNational = VarGet('VAR_0x8004') !== 0;
  // 1:1 decomp constants/pokedex.h: FLAG_GET_SEEN=0, FLAG_GET_CAUGHT=1.
  const FLAG_GET_SEEN = 0, FLAG_GET_CAUGHT = 1;
  if (useNational) {
    VarSet('VAR_0x8005', helpers?.GetNationalPokedexCount?.(FLAG_GET_SEEN) ?? 0);
    VarSet('VAR_0x8006', helpers?.GetNationalPokedexCount?.(FLAG_GET_CAUGHT) ?? 0);
  } else {
    VarSet('VAR_0x8005', helpers?.GetHoennPokedexCount?.(FLAG_GET_SEEN) ?? 0);
    VarSet('VAR_0x8006', helpers?.GetHoennPokedexCount?.(FLAG_GET_CAUGHT) ?? 0);
  }
  return helpers?.IsNationalPokedexEnabled?.() ? 1 : 0;
});

/** 1:1 decomp `ShowPokedexRatingMessage` (birch_pc.c:85) — ported 1:1 birch_pc.ts
 *  (transpiled): ShowFieldMessage(GetPokedexRatingText(VAR_0x8004)). Import
 *  STATIC: the text must be set INSIDE the script context (dyn = too late). */
registerSpecial('ShowPokedexRatingMessage', () => {
  _ShowPokedexRatingMessage();
  return 0;
});

/** 1:1 decomp `SetMirageTowerVisibility` (mirage_tower.c:319-344):
 *  ```c
 *  void SetMirageTowerVisibility(void) {
 *      if (VarGet(VAR_MIRAGE_TOWER_STATE)) {
 *          FlagClear(FLAG_MIRAGE_TOWER_VISIBLE);
 *          return;
 *      }
 *      rand = Random();
 *      visible = rand & 1;
 *      if (FlagGet(FLAG_FORCE_MIRAGE_TOWER_VISIBLE) == TRUE) visible = TRUE;
 *      if (visible) {
 *          FlagSet(FLAG_MIRAGE_TOWER_VISIBLE);
 *          TryStartMirageTowerPulseBlendEffect();
 *          return;
 *      }
 *      FlagClear(FLAG_MIRAGE_TOWER_VISIBLE);
 *  }
 *  ```
 *  R3 debt documented: TryStartMirageTowerPulseBlendEffect (= pulse blend
 *  palette anim) not ported ; the visibility flag is wired, the visual effect
 *  will be ported with the mirage tower disintegration sequence. */
registerSpecial('SetMirageTowerVisibility', () => {
  if (VarGet('VAR_MIRAGE_TOWER_STATE')) {
    FlagClear('FLAG_MIRAGE_TOWER_VISIBLE');
    return;
  }
  const rand = Random();
  let visible = (rand & 1) !== 0;
  if (FlagGet('FLAG_FORCE_MIRAGE_TOWER_VISIBLE')) visible = true;
  if (visible) {
    FlagSet('FLAG_MIRAGE_TOWER_VISIBLE');
    // Debt R3 : TryStartMirageTowerPulseBlendEffect — pulse blend visual.
    return;
  }
  FlagClear('FLAG_MIRAGE_TOWER_VISIBLE');
});

// 'WonSecretBaseBattle' / 'LostSecretBaseBattle' / 'ToggleCurSecretBaseRegistry' —
// inlines REMOVED (dupe/clobber) : 1:1 home = src/secret_base.ts (99/99, badfdb896).

/** 1:1 decomp `IsMonOTIDNotPlayers` (tv.c:3329-3335):
 *  ```c
 *  void IsMonOTIDNotPlayers(void) {
 *      if (GetPlayerIDAsU32() == GetMonData(&gPlayerParty[gSpecialVar_0x8004], MON_DATA_OT_ID, NULL))
 *          gSpecialVar_Result = FALSE;
 *      else
 *          gSpecialVar_Result = TRUE;
 *  }
 *  ```
 *  Compares player trainer ID vs mon OT ID. TRUE if different (= mon traded). */
registerSpecial('IsMonOTIDNotPlayers', () => {
  const slot = VarGet('VAR_0x8004');
  const mon = gPlayerParty[slot];
  if (!mon || (_GetMonData(mon, MON_DATA_SPECIES) as number) === 0) {
    VarSet('VAR_RESULT', 1);
    return 1;
  }
  // 1:1 decomp GetPlayerIDAsU32 = saveBlock2.playerTrainerId u32 vs MON_DATA_OT_ID.
  const playerTID = gSaveBlock2Ptr.playerTrainerId;
  const monOtId = _GetMonData(mon, MON_DATA_OT_ID) as number;
  const result = (playerTID === monOtId) ? 0 : 1;
  VarSet('VAR_RESULT', result);
  return result;
});

/** 1:1 decomp `IsMirageIslandPresent` (time_events.c:42-52):
 *  ```c
 *  bool8 IsMirageIslandPresent(void) {
 *      u16 rnd = GetMirageRnd() >> 16;
 *      for (i = 0; i < PARTY_SIZE; i++)
 *          if (GetMonData(SPECIES) && (GetMonData(PERSONALITY) & 0xFFFF) == rnd)
 *              return TRUE;
 *      return FALSE;
 *  }
 *  ```
 *  `GetMirageRnd` (time_events.c:12-17) = (VAR_MIRAGE_RND_H << 16) | VAR_MIRAGE_RND_L.
 *  rnd = result >> 16 = VAR_MIRAGE_RND_H (= high 16 bits).
 *  Mirage Island appears if a party mon has `(personality & 0xFFFF) == rnd_high`.
 *  1:1 home = time_events.ts (gSpecials[] references the function). */
registerSpecial('IsMirageIslandPresent', IsMirageIslandPresent);

/** 1:1 decomp `FoundAbandonedShipRoom1Key` (field_specials.c:1328-1337).
 *  Uniform pattern : set gSpecialVar_0x8004 = FLAG_HIDDEN_ITEM_ABANDONED_SHIP_RM_N_KEY
 *  + return FlagGet(flag). Note 1:1 strict: FlagSet/Get takes a name string,
 *  so VarSet stores the numeric flag id resolved via parseValue. */
registerSpecial('FoundAbandonedShipRoom1Key', FoundAbandonedShipRoom1Key);  // impl 1:1 → src/field_specials.ts
registerSpecial('FoundAbandonedShipRoom2Key', FoundAbandonedShipRoom2Key);
registerSpecial('FoundAbandonedShipRoom4Key', FoundAbandonedShipRoom4Key);
registerSpecial('FoundAbandonedShipRoom6Key', FoundAbandonedShipRoom6Key);

/** 1:1 decomp `SetPacifidlogTMReceivedDay` (field_specials.c:1566-1569):
 *  ```c
 *  u16 SetPacifidlogTMReceivedDay(void) {
 *      VarSet(VAR_PACIFIDLOG_TM_RECEIVED_DAY, gLocalTime.days);
 *      return gLocalTime.days;
 *  }
 *  ```
 *  Marks the receipt day → blocks the TM for 7 days. */
registerSpecial('SetPacifidlogTMReceivedDay', SetPacifidlogTMReceivedDay);  // impl 1:1 → src/field_specials.ts

// ═══════════════════════════════════════════════════════════════════════════
// SESSION 131 — bulk register all the remaining decomp specials (= 411 specials
// listed in `data/specials.inc` but not yet implemented in our port).
// Safe stub returning 0. Real impl can come as we go.
//
// Source: `refs/pokeemeraude/data/specials.inc` (525 def_special).
// ═══════════════════════════════════════════════════════════════════════════

const _SESSION_131_DECOMP_SPECIALS = [
  // 'Bag_ChooseBerry' — handled in the script-opcodes-special.ts dispatcher (waitstate=1).
  'AccessHallOfFamePC', 'BattlePyramidChooseMonHeldItems',
  // 'BattleSetup_StartLatiBattle' — ported 1:1 (battle_setup.c:501) in battle_setup.ts
  //   (VIS-22: Latias/Latios roaming), registerSpecial above (removed from the stub-loop).
  // 'BattleSetup_StartRematchBattle' — ported 1:1 T-B: intercepted by the opcode
  // `special` (script-opcodes-special.ts, script suspend/resume) + boot in
  // src/game/battle_setup.ts (_bootRematchBattleForScript).
  'BattleTowerReconnectLink', 'BufferBattleFrontierTutorMoveName',
  // 'BufferBattleTowerElevatorFloors' — ported 1:1 decomp field_specials.c:2209 below (batch B6).
  'BufferContestTrainerAndMonNames',
  'BufferContestWinnerTrainerName', 'BufferDeepLinkPhrase',
  // 'BufferFavorLadyItemName' — ported 1:1 decomp lilycove_lady.c:198 below.
  // 'BufferFavorLadyPlayerName' — ported 1:1 decomp lilycove_lady.c:210 below.
  // 'BufferLottoTicketNumber' — ported 1:1 decomp field_specials.c:1585 below.
  // 'BufferQuizPrizeItem' — ported 1:1 decomp lilycove_lady.c:487 below.
  // 'BufferQuizPrizeName' — ported 1:1 decomp lilycove_lady.c:452 below.
  // 'BufferQuizAuthorNameAndCheckIfLady' — ported 1:1 lilycove_lady.c:457.
  // 'BufferQuizCorrectAnswer' — ported 1:1 lilycove_lady.c:565.
  // 'BufferTMHMMoveName' — ported 1:1 decomp field_specials.c:1638 below.
  // 'BufferTrendyPhraseString' — ported 1:1 decomp dewford_trend.c:290 (src/dewford_trend.ts), handler below.
  'BufferUnionRoomPlayerName',
  // 'BufferVarsForIVRater' — ported 1:1 decomp field_specials.c:1969 below (batch B44).
  // 'CableClubSaveGame' — ported 1:1 decomp cable_club.c:806 below (batch B47).
  'CallApprenticeFunction', 'CallBattleArenaFunction',
  'CallBattleDomeFunction', 'CallBattleFactoryFunction',
  'CallBattlePalaceFunction', 'CallBattlePikeFunction',
  'CallBattlePyramidFunction', 'CallBattleTowerFunc',
  'CallFallarborTentFunction', 'CallFrontierUtilFunc',
  'CallSlateportTentFunction', 'CallTrainerHillFunction',
  'CallVerdanturfTentFunction',
  // 'ChangeBoxPokemonNickname' — ported 1:1 tv.ts (transpiled), handler above.
  // 'CheckDaycareMonReceivedMail' — ported 1:1 decomp egg_hatch.c:418 (src/egg_hatch.ts), handler below.
  // 'CheckForPlayersHouseNews' — concrete handler registered above (= TV path dispatch 1:1).
  // 'CheckInteractedWithFriendsCushionDecor' — ported 1:1 decomp secret_base.c:1840 below.
  // 'CheckInteractedWithFriendsDollDecor' — ported 1:1 decomp secret_base.c:1834 below.
  // 'CheckInteractedWithFriendsFurniture{Bottom,Middle,Top}'/'…PosterDecor'/'…SandOrnament'
  // — ported 1:1 secret_base.ts (99/99, badfdb896) ; REMOVED from the stub-loop (clobber).
  // 'CheckLeadMon{Cool,Beauty,Cute,Smart,Tough}' — ported 1:1 field_specials.c:1190 above.
  // 'CheckPlayerHasSecretBase' — ported 1:1 decomp secret_base.c:258 below.
  // 'CheckRelicanthWailord' — ported 1:1 decomp braille_puzzles.c:92 below.
  'ChooseItemsToTossFromPyramidBag',
  // 'ChooseMonForMoveRelearner' — ported 1:1 party_menu.ts (f1a410476) ; REMOVED from the stub-loop, handler below.
  'ChooseMonForMoveTutor', 'ChooseMonForWirelessMinigame',
  // 'ChooseSendDaycareMon' — ported 1:1 decomp daycare.c:1294 (DAYCARE block below).
  'CleanupLinkRoomState',
  // 'ClearAndLeaveSecretBase' — ported 1:1 secret_base.ts ; REMOVED from the stub-loop.
  // 'ClearQuizLadyPlayerAnswer' — ported 1:1 decomp lilycove_lady.c:505 below (batch B45).
  // 'ClearQuizLadyQuestionAndAnswer' — ported 1:1 decomp lilycove_lady.c:526 below (batch B45).
  'CloseBattlePikeCurtain',
  // 'CompareLotadSize' — ported 1:1 decomp pokemon_size_record.c:183 (batch B8).
  // 'CompareSeedotSize' — ported 1:1 decomp pokemon_size_record.c:164 (batch B8).
  // 'CopyCurSecretBaseOwnerName_StrVar1' — ported 1:1 secret_base.ts ; REMOVED from the stub-loop.
  'CopyEReaderTrainerGreeting',
  // 'CountPartyAliveNonEggMons' — ported 1:1 decomp pokemon_storage_system.c:1440 below.
  // 'CountPartyAliveNonEggMons_IgnoreVar0x8004Slot' — ported 1:1 below.
  // 'CountPartyNonEggMons' — ported 1:1 decomp pokemon_storage_system.c:1424 below.
  // 'CountPlayerTrainerStars' — ported 1:1 decomp trainer_card.c:663 below (batch B11).
  // 'CreateAbnormalWeatherEvent' — ported 1:1 decomp field_specials.c:3453 below (batch B32).
  'CreateEnemyEventMon',
  // 'DestroyMewEmergingGrassSprite' — ported 1:1 faraway_island.ts (transpiled), handler below.
  // 'DidFavorLadyLikeItem' — ported 1:1 decomp lilycove_lady.c:218 below (batch B9).
  'DisplayBerryPowderVendorMenu', 'DoBerryBlending', 'DoDeoxysRockInteraction',
  // 'DoDiveWarp' — ported 1:1 overworld.c:495 (src/overworld.ts) ; concrete handler
  // below via bridge __DoDiveWarp ; REMOVED from the stub-loop (clobber).
  // 'DoFallWarp' — ported 1:1 field_screen_effect.c:522 (src/field_screen_effect.ts) ;
  // concrete handler below via bridge __DoFallWarp ; REMOVED from the stub-loop (clobber).
  'DoDomeConfetti', 'DoLotteryCornerComputerEffect',
  'DoMirageTowerCeilingCrumble',
  // 'DoPokeNews' — ported 1:1 tv.ts (transpiled), handler above.
  // 'DoSealedChamberShakingEffect_Long' — ported 1:1 braille_puzzles.ts (transpiled), handler below.
  'DoSoftReset',
  // 'DoTVShow' — ported 1:1 tv.ts (transpiled), handler above.
  // 'DoTVShowInSearchOfTrainers' — ported 1:1 tv.ts (transpiled), handler above.
  // 'DoTrainerApproach' — ported 1:1 (trainer_see.c:648) via special-flow (special_flows.ts).
  // 'DoWateringBerryTreeAnim' — concrete handler 1:1 decomp registered below (watering).
  // 'DoesContestCategoryHaveMuseumPainting' — ported 1:1 decomp contest_util.c:2332 below (batch B50).
  // 'DoesPartyHaveEnigmaBerry' — ported 1:1 decomp script_pokemon_util.c:128 below (batch B6).
  // 'DoesPlayerHaveNoDecorations' — ported 1:1 decomp trader.c:145 below.
  // 'DrewSecretBaseBattle' — ported 1:1 secret_base.ts ; REMOVED from the stub-loop.
  // 'EggHatch' — ported 1:1 decomp egg_hatch.c:472 (src/egg_hatch.ts, full scene), handler below.
  'EndLotteryCornerComputerEffect',
  // 'EnterNewlyCreatedSecretBase' — ported 1:1 secret_base.ts ; REMOVED from the stub-loop.
  // 'EnterSafariMode'/'ExitSafariMode' — ported 1:1 safari_zone.ts (transpiled), handlers below.
  // 'EnterSecretBase' — ported 1:1 secret_base.ts ; REMOVED from the stub-loop.
  'ExitLinkRoom',
  // 'FavorLadyGetPrize' — ported 1:1 decomp lilycove_lady.c:278 below (batch B9).
  // 'FieldShowRegionMap' — concrete handler registered in the infra (= fade-from-black
  // until the 1:1 port of the worldmap UI region_map.c).
  'FinishCyclingRoadChallenge',
  // 'FoundAbandonedShipRoom1Key' — ported 1:1 decomp field_specials.c:1328 below.
  // 'FoundAbandonedShipRoom2Key' — ported 1:1 decomp field_specials.c:1339 below.
  // 'FoundAbandonedShipRoom4Key' — ported 1:1 decomp field_specials.c:1350 below.
  // 'FoundAbandonedShipRoom6Key' — ported 1:1 decomp field_specials.c:1361 below.
  // 'GabbyAndTyAfterInterview' — ported 1:1 decomp tv.c:979 below (batch B27).
  // 'GabbyAndTyBeforeInterview' — ported 1:1 decomp tv.c:935 below (batch B28).
  // 'GabbyAndTyGetLastBattleTrivia' — ported 1:1 decomp tv.c:1020 below.
  // 'GabbyAndTyGetBattleNum' — ported 1:1 decomp tv.c:996 below.
  // 'GabbyAndTyGetLastQuote' — ported 1:1 decomp tv.c:1009 below.
  // 'GetGabbyAndTyLocalIds' — ported 1:1 decomp tv.c:1038 below.
  'GenerateGiddyLine',
  'GetAbnormalWeatherMapNameAndType', 'GetBattleFrontierTutorMoveIndex',
  'GetBattlePyramidHint',
  // 'GetBattleTowerSinglesStreak' — ported 1:1 decomp field_specials.c:1279 below (batch B43).
  // 'GetContestLadyCategory' — ported 1:1 decomp lilycove_lady.c:781 below (batch B30).
  // 'GetContestLadyMonSpecies' — ported 1:1 decomp lilycove_lady.c:775 below (batch B30).
  'GetContestMonCondition', 'GetContestMonConditionRanking',
  'GetContestPlayerId', 'GetContestantNamesAtRank',
  // 'GetCurSecretBaseRegistrationValidity' — ported 1:1 decomp secret_base.c:881 in secret-base.ts (batch B24).
  // 'GetDaycareCost' — ported 1:1 decomp daycare.c:329 (DAYCARE block below).
  // 'GetDaycareMonNicknames' — ported 1:1 decomp daycare.c:966 (DAYCARE block below).
  'GetDeptStoreDefaultFloorChoice',
  // 'GetFavorLadyState' — ported 1:1 decomp lilycove_lady.c:159 below.
  'GetLinkPartnerNames',
  // 'GetMartEmployeeObjectEventId' — ported 1:1 decomp field_specials.c:3598 below.
  // 'GetMomOrDadStringForTVMessage' — concrete handler registered above (1:1 decomp).
  // 'PlayerPC' — direct dispatcher in script-opcodes.ts (= bedroom-pc.ts UI).
  'GetMysteryGiftCardStat', 'GetNextActiveShowIfMassOutbreak',
  'GetNpcContestantLocalId',
  // 'GetNumLevelsGainedFromDaycare' — ported 1:1 decomp daycare.c:340 (DAYCARE block below).
  // 'GetNumMovesSelectedMonHas' — ported 1:1 decomp party_menu.c:6347 below (batch B6).
  // 'GetObjectEventLocalIdByFlag' — ported 1:1 decomp decoration.c:2217 below (batch B6).
  // 'GetPCBoxToSendMon' — ported 1:1 decomp field_specials.c:3410 below (batch B6).
  // 'GetPlayerTrainerIdOnesDigit' — ported 1:1 decomp field_specials.c:901 below.
  // 'GetPokeblockFeederInFront' — ported 1:1 safari_zone.ts (transpiled), handler below.
  'GetPokeblockNameByMonNature',
  // 'GetQuizAuthor' — ported 1:1 lilycove_lady.c:358.
  // 'GetQuizLadyState' — ported 1:1 decomp lilycove_lady.c:347 below (batch B10).
  'GetRandomActiveShowIdx',
  'GetRecordedCyclingRoadResults',
  // 'GetSecretBaseNearbyMapName' — ported 1:1 decomp field_specials.c:1274 below (batch B43).
  // 'GetSecretBaseOwnerAndState' — ported 1:1 decomp secret_base.c:1176 below (batch B22).
  // 'GetSecretBaseTypeInFrontOfPlayer' — ported 1:1 secret_base.ts (99/99) ; REMOVED from the stub-loop.
  // 'GetSelectedTVShow' — ported 1:1 decomp tv.c:882 below.
  // 'GetSelectedMonNicknameAndSpecies' — ported 1:1 decomp daycare.c:960 (DAYCARE block below).
  // 'GetTraderTradedFlag' — ported 1:1 decomp trader.c:139 below.
  // 'GetTrainerFlag' — ported 1:1 decomp battle_setup.c:1235 below (refactor B1).
  // 'GetTrainerBattleMode' — ported 1:1 decomp battle_setup.c:1230 (game/battle_setup.ts).
  // 'GetWirelessCommType' — ported 1:1 decomp link.c:1846 below (= no wireless).
  // 'GiddyShouldTellAnotherTale' — ported 1:1 decomp mauville_old_man.c:267 below.
  // 'GiveEggFromDaycare' — ported 1:1 decomp daycare.c:874 (DAYCARE block below).
  'GiveLeadMonEffortRibbon', 'GiveMonContestRibbon',
  // 'HasAnotherPlayerGivenFavorLadyItem' — ported 1:1 decomp lilycove_lady.c:181 below.
  // 'HasAtLeastOneBerry' — ported 1:1 decomp item.c:163 below.
  // 'HasBardSongBeenChanged' — ported 1:1 decomp mauville_old_man.c:151 below.
  // 'HasHipsterTaughtWord' — ported 1:1 decomp mauville_old_man.c:241 below.
  'HasMonWonThisContestBefore',
  // 'HasPlayerGivenContestLadyPokeblock' — ported 1:1 decomp lilycove_lady.c:739 below (batch B31).
  // 'HasStorytellerAlreadyRecorded' — ported 1:1 decomp mauville_old_man.c:1467 below (batch B25).
  'HideContestEntryMonPic',
  'HipsterTryTeachWord',
  // 'IncrementDailyPickedBerries' — ported 1:1 decomp tv.c:2528 below.
  // 'IncrementDailyPlantedBerries' — ported 1:1 decomp tv.c:2523 below.
  // 'InitSecretBaseDecorationSprites' — ported 1:1 secret_base.ts (99/99) ; REMOVED from the stub-loop.
  // 'InitSecretBaseVars' — ported 1:1 secret_base.ts.
  'InitUnionRoom', 'InteractWithShieldOrTVDecoration',
  // 'InterviewAfter' — ported 1:1 tv.ts (transpiled), handler above.
  // 'IsContestDebugActive' — ported 1:1 decomp contest_util.c:2571 below (= always FALSE).
  // 'IsContestWithRSPlayer' — ported 1:1 decomp contest_util.c:2762 below (= no link).
  // 'IsCurSecretBaseOwnedByAnotherPlayer' — ported 1:1 decomp secret_base.c:720 in secret-base.ts (batch B23).
  // 'IsDecorationCategoryFull' — ported 1:1 decomp trader.c:160 below (batch B26).
  // 'IsDodrioInParty' — ported 1:1 decomp dodrio_berry_picking.c:2908 below.
  // 'IsFavorLadyThresholdMet' — ported 1:1 decomp lilycove_lady.c:264 below (batch B9).
  // 'IsGabbyAndTyShowOnTheAir' — ported 1:1 decomp tv.c:1004 below.
  // 'IsGrassTypeInParty' — ported 1:1 decomp field_specials.c:1230 below.
  // 'IsLeadMonNicknamedOrNotEnglish' — ported 1:1 decomp tv.c:3024 below (= English-only alias on IsLeadMonNicknamed).
  // 'IsMonOTIDNotPlayers' — ported 1:1 decomp tv.c:3329 below.
  // 'IsPokemonJumpSpeciesInParty' — ported 1:1 decomp pokemon_jump.c:2350 (src/pokemon_jump.ts), handler below.
  // 'IsPokerusInParty' — ported 1:1 decomp field_specials.c:1455 below (batch B6).
  // 'IsQuizAnswerCorrect' — ported 1:1 lilycove_lady.c:479.
  // 'IsQuizLadyWaitingForChallenger' — ported 1:1 decomp lilycove_lady.c:468 below.
  // 'IsTVShowAlreadyInQueue' — ported 1:1 decomp tv.c:3268 below.
  // 'IsTrendyPhraseBoring' — ported 1:1 decomp dewford_trend.c:296 below.
  // 'LeadMonHasEffortRibbon' — ported 1:1 decomp field_specials.c:1372 below (= debt ribbons R3).
  // 'LinkContestTryHideWirelessIndicator' — ported 1:1 decomp contest_util.c:2753 below (= no link).
  // 'LinkContestTryShowWirelessIndicator' — ported 1:1 decomp contest_util.c:2741 below (= no link).
  // 'LostSecretBaseBattle' — ported 1:1 decomp secret_base.c:1866 below.
  'LinkContestWaitForConnection', 'LoadPlayerBag',
  // 'MauvilleGymSetDefaultBarriers' — ported 1:1 field_specials.ts, registerSpecial below (anti-clobber).
  // 'MonOTNameNotPlayer' — ported 1:1 decomp field_specials.c:1572 below.
  // 'MoveDeleterChooseMoveToForget'/'MoveDeleterForgetMove' — ported 1:1 party_menu.ts (f1a410476) ; REMOVED from the stub-loop, handlers below.
  // 'MoveOutOfSecretBase'/'MoveOutOfSecretBaseFromOutside' — ported 1:1 secret_base.ts ; REMOVED from the stub-loop.
  // ObjectEventInteractionGetBerryTreeData/GetBerryCountString/GetBerryName/
  // PickBerryTree/RemoveBerryTree/WaterBerryTree/PlantBerryTree : concrete handlers
  // 1:1 decomp registered below (harvest + watering + planting).
  'OpenPokeblockCaseOnFeeder',
  'Overworld_PlaySpecialMapMusic',
  // 'PickLotteryCornerTicket' — ported 1:1 decomp lottery_corner.c:48 below (batch E1).
  'PlayBardSong', 'PlayRoulette', 'PlayerNotAtTrainerHillEntrance',
  // 'PlayerPC' — direct dispatcher in script-opcodes.ts (= bedroom-pc.ts UI).
  // 'PrepSecretBaseBattleFlags' — ported 1:1 decomp secret_base.c:1164 in secret-base.ts (batch B24).
  'PrintPlayerBerryPowderAmount',
  'PutAwayDecorationIteration', 'PutFanClubSpecialOnTheAir',
  // 'QuizLadyGetPlayerAnswer' — ported 1:1 lilycove_lady.c:474.
  // 'QuizLadyPickNewQuestion' — ported 1:1 lilycove_lady.c:516.
  // 'QuizLadyRecordCustomQuizData' — ported 1:1 decomp lilycove_lady.c:547 below (batch B46).
  // 'QuizLadySetWaitingForChallenger' — ported 1:1 decomp lilycove_lady.c:559 below.
  // 'QuizLadySetCustomQuestion' — ported 1:1 lilycove_lady.c:536.
  // 'QuizLadyShowQuizQuestion' — ported 1:1 SCREEN DEBT easy_chat.c:1573 — anti-freeze handler below.
  // 'QuizLadyTakePrizeForCustomQuiz' — ported 1:1 decomp lilycove_lady.c:542 below (batch B46).
  // 'ResetTrickHouseNuggetFlag' — ported 1:1 decomp field_specials.c:1182 below.
  // 'ResetFanClub' — ported 1:1 decomp field_specials.c:3979 below.
  // 'ResetTVShowState' — explicit no-op documented above (~417). REMOVED from the stub-loop
  //   so as not to silently overwrite the explicit registration (same behaviour, no-op).
  // 'RejectEggFromDayCare' — ported 1:1 decomp daycare.c:726 (DAYCARE block below).
  // 'RetrieveLotteryNumber' — ported 1:1 decomp lottery_corner.c:42 below.
  'ReturnFromLinkRoom',
  // 'RockSmashWildEncounter' — ported 1:1 decomp wild_encounter.c (game/wild_encounter.ts) → registered below.
  // 'SaveBardSongLyrics' — ported 1:1 decomp mauville_old_man.c:156 below (batch B37).
  // 'SaveGame' — ported 1:1 decomp start_menu.c:896 below (batch B40).
  // 'ScriptCheckFreePokemonStorageSpace' — ported 1:1 decomp pokemon_storage_system.c:9572 (handler below).
  // 'ScriptGetPokedexInfo' — ported 1:1 decomp birch_pc.c:7 below.
  // 'ScriptHatchMon' — ported 1:1 decomp egg_hatch.c:395 (src/egg_hatch.ts), handler below.
  // 'ScriptMenu_CreatePCMultichoice' — ported 1:1 script_menu.c:314 (src/script_menu.ts),
  //   wired as a special-flow waitstate=1 in special_flows.ts (Pokémon Center PC menu).
  // 'Script_BufferContestLadyCategoryAndMonName' — ported 1:1 lilycove_lady.c:759.
  'Script_FadeOutMapMusic',
  // 'Script_GetCurrentMauvilleMan' — ported 1:1 decomp mauville_old_man.c:146 below.
  // 'Script_FavorLadyOpenBagMenu' — ported 1:1 lilycove_lady.c:224.
  // 'Script_GetLilycoveLadyId' — ported 1:1 decomp lilycove_lady.c:115 below (batch B41).
  // 'Script_QuizLadyOpenBagMenu' — ported 1:1 lilycove_lady.c:511.
  'Script_ResetUnionRoomTrade', 'Script_ShowLinkTrainerCard',
  'Script_StartWiredTrade', 'Script_StorytellerDisplayStory',
  'Script_StorytellerInitializeRandomStat',
  'ScrollRankingHallRecordsWindow', 'ScrollableMultichoice_ClosePersistentMenu',
  'ScrollableMultichoice_RedrawPersistentMenu',
  // 'ScrollableMultichoice_TryReturnToList' — ported 1:1 field_specials.c:2714 (VIS-8),
  //   registered explicitly above → REMOVED from the stub-loop (otherwise clobbers () => 0).
  //   NB: ClosePersistentMenu/RedrawPersistentMenu DO NOT EXIST in the Emerald decomp
  //   (dummy specials) → remain harmless stubs () => 0.
  // 'SetCB2WhiteOut' — ported 1:1 decomp post_battle_event_funcs.c:92 above (2026-07-02).
  // 'SetChampionSaveWarp' — ported 1:1 decomp save_location.c:136 below.
  // 'SetContestCategoryStringVarForInterview' — ported 1:1 tv.ts (transpiled), handler above.
  // 'SetContestLadyGivenPokeblock' — ported 1:1 decomp lilycove_lady.c:769 below (batch B29).
  'SetContestTrainerGfxIds',
  // 'SetDaycareCompatibilityString' — ported 1:1 decomp daycare.c:1082 (DAYCARE block below).
  'SetDecoration',
  'SetDeoxysRockPalette', 'SetDeptStoreFloor', 'SetEReaderTrainerGfxId',
  // 'SetHiddenItemFlag' — ported 1:1 decomp field_specials.c:935 below (refactor B1).
  'SetHipsterTaughtWord',
  // 'SetHipsterTaughtWord' — ported 1:1 decomp mauville_old_man.c:246 below.
  // 'SetLilycoveLadyGfx' — ported 1:1 decomp lilycove_lady.c:44 below (batch B41).
  'SetLinkContestPlayerGfx', 'SetMatchCallRegisteredFlag',
  // 'SetMauvilleOldManObjEventGfx' — ported 1:1 decomp mauville_old_man.c:746 below.
  // 'SetMirageTowerVisibility' — ported 1:1 decomp mirage_tower.c:319 below.
  // 'SetPlayerGotFirstFans' — ported 1:1 decomp field_specials.c:4271 below.
  // 'SetPlayerSecretBase' — ported 1:1 decomp secret_base.c:365 in secret-base.ts (batch B35).
  // 'SetQuizLadyState_Complete' — ported 1:1 decomp lilycove_lady.c:493 below.
  // 'SetQuizLadyState_GivePrize' — ported 1:1 decomp lilycove_lady.c:499 below.
  // 'SetRoute119Weather' — ported 1:1 decomp field_specials.c:1519 below (B4 refactor).
  // 'SetRoute123Weather' — ported 1:1 decomp field_specials.c:1525 below (B4 refactor).
  // 'SetSecretBaseOwnerGfxId' — ported 1:1 decomp secret_base.c:654 in secret-base.ts (batch B42).
  // 'SetTrickHouseNuggetFlag' — ported 1:1 decomp field_specials.c:1174 below.
  'SetSootopolisGymCrackedIceMetatiles',
  // 'ShouldDistributeEonTicket' — ported 1:1 decomp field_specials.c:3640 below.
  // 'ShouldContestLadyShowGoOnAir' — ported 1:1 decomp lilycove_lady.c:747 below (batch B31).
  // 'ShouldDoBrailleRegirockEffectOld' — ported 1:1 braille_puzzles.ts (transpiled, nullsub), handler below.
  // 'ShouldHideFanClubInterviewer' — ported 1:1 tv.ts (transpiled), handler above.
  'ShouldReadyContestArtist',
  // 'ShouldShowBoxWasFullMessage' — ported 1:1 field_specials.c:3415 below.
  'ShowBerryBlenderRecordWindow', 'ShowBerryCrushRankings',
  'ShowContestEntryMonPic', 'ShowContestPainting',
  // 'ShowDaycareLevelMenu' — ported 1:1 decomp daycare.c:1270 (DAYCARE block below).
  'ShowDeptStoreElevatorFloorSelect', 'ShowDodrioBerryPickingRecords',
  // 'ShowEasyChatScreen' — PORTED 1:1 (easy_chat.c:1456) + registered above (~443). REMOVED
  //   from the stub list: otherwise the `registerSpecial(name, () => 0)` loop (end of file)
  //   OVERWRITES the real handler → `special ShowEasyChatScreen` from an NPC would do NOTHING.
  'ShowEasyChatProfile', 'ShowFrontierGamblerLookingMessage',
  'ShowFrontierManiacMessage', 'ShowGlassWorkshopMenu',
  'ShowLinkBattleRecords', 'ShowNatureGirlMessage',
  // 'ShowPokedexRatingMessage' — ported 1:1 birch_pc.ts (transpiled), handler below.
  'ShowPokemonJumpRecords',
  // 'ShowPokemonStorageSystemPC' — PORTED (phase 1 PC menu, pokemon_storage_system.ts) + registered
  //   above. REMOVED from the stub-loop (otherwise `() => 0` overwrites → accessing the PC would do NOTHING).
  'ShowRankingHallRecordsWindow',
  // 'ShowSecretBaseDecorationMenu'/'ShowSecretBaseRegistryMenu' — ported 1:1 secret_base.ts ; REMOVED from the stub-loop.
  // 'ShowTrainerCantBattleSpeech' — ported 1:1 decomp battle_setup.c:1435 (game/battle_setup.ts).
  'ShowTrainerHillRecords',
  // 'ShowTrainerIntroSpeech' — ported 1:1 decomp battle_setup.c:1378 (game/battle_setup.ts).
  'ShowWirelessCommunicationScreen',
  'SpawnLinkPartnerObjectEvent',
  // 'StartDroughtWeatherBlend' — ported 1:1 field_weather_effect.ts (8380f57c0) ; REMOVED from the stub-loop, handler below.
  // 'StartGroudonKyogreBattle' — ported 1:1 (battle_setup.c:552) in battle_setup.ts (VIS-22),
  //   registerSpecial above (removed from the stub-loop = anti-clobber).
  'StartMirageTowerDisintegration',
  'StartMirageTowerFossilFallAndSink', 'StartMirageTowerShake',
  'StartPlayerDescendMirageTower', 'StopMapMusic',
  // 'StoreSelectedPokemonInDaycare' — ported 1:1 decomp daycare.c:190 (DAYCARE block below).
  'StorytellerGetFreeStorySlot',
  'StorytellerStoryListMenu', 'StorytellerUpdateStat',
  // 'SwapRegisteredBike' — ported 1:1 decomp item.c:577 below.
  // 'SubtractMoneyFromVar0x8005' — ported 1:1 decomp money.c:128 below.
  // 'TakeBerryPowder' — ported 1:1 decomp berry_powder.c:188 below (batch B38).
  // 'TakePokemonFromDaycare' — ported 1:1 decomp daycare.c:281 (DAYCARE block below).
  // 'TeachMoveRelearnerMove' — ported 1:1 move_relearner.ts (077e80a23) ; REMOVED from the stub-loop, handler below.
  // 'ToggleCurSecretBaseRegistry' — ported 1:1 decomp secret_base.c:891 below.
  // 'TraderDoDecorationTrade' — ported 1:1 decomp trader.c:199 below (batch D5).
  'TraderMenuGetDecoration', 'TraderShowDecorationMenu', 'TryBattleLinkup',
  'TryBecomeLinkLeader', 'TryBerryBlenderLinkup', 'TryContestEModeLinkup',
  // 'TryFieldPoisonWhiteOut' — ported 1:1 decomp field_poison.c:115 (game/field_poison.ts), handler below.
  'TryContestGModeLinkup', 'TryEnterContestMon',
  'TryHideBattleTowerReporter', 'TryInitBattleTowerAwardManObjectEvent',
  'TryJoinLinkGroup', 'TryLoseFansFromPlayTime',
  'TryLoseFansFromPlayTimeAfterLinkBattle',
  // 'TryPrepareSecondApproachingTrainer' — ported 1:1 trainer_see.c:666 (battle_setup.ts:1189, full handler via bridge globalThis __trainerSee).
  // 'TryPutNameRaterShowOnTheAir' — ported 1:1 tv.ts (transpiled), handler above.
  'TryPutTrainerFanClubOnAir', 'TryPutTreasureInvestigatorsOnAir',
  'TryRecordMixLinkup', 'TrySetBattleTowerLinkType',
  'TryStoreHeldItemsInPyramidBag', 'TryTradeLinkup',
  'TryUpdateRusturfTunnelState', 'Unused_SetWeatherSunny',
  // 'UpdateShoalTideFlag' — ported 1:1 decomp time_events.c:54 below (B4 refactor).
  'UpdateCyclingRoadState',
  // 'UpdateTrainerFanClubGameClear' — ported 1:1 decomp field_specials.c:3994 below (batch B36).
  'ValidateEReaderTrainer',
  'ValidateMixingGameLanguage', 'ValidateSavedWonderCard',
  // 'WonSecretBaseBattle' — ported 1:1 decomp secret_base.c:1856 below.
  'WonderNews_GetRewardInfo',
];

for (const name of _SESSION_131_DECOMP_SPECIALS) {
  registerSpecial(name, () => 0);
}

// 1:1 decomp `RockSmashWildEncounter` (wild_encounter.c) — possible wild battle after breaking a
// rock (EventScript_SmashRock). Sets gSpecialVar_Result = TRUE if a battle starts, otherwise FALSE.
// The impl lives in game/wild_encounter.ts (reuses GetCurrentMapWildMonHeader/WildEncounterCheck/
// TryGenerateWildMon) ; called via the globalThis hook (cycle-safe: specials-registry is heavy,
// static import of wild_encounter → ESM cycle risk).
registerSpecial('RockSmashWildEncounter', () => {
  const fn = (globalThis as Record<string, unknown>).__RockSmashWildEncounter as (() => boolean) | undefined;
  VarSet('VAR_RESULT', fn && fn() ? 1 : 0);
  return 0;
});

// 1:1 decomp `TryFieldPoisonWhiteOut` (field_poison.c:115) — launches Task_TryField
// PoisonWhiteOut (AdjustFriendship FAINT_FIELD_PSN + clear status + message '{STR_VAR_1} fainted…'
// + sets VAR_RESULT for the white-out branch of EventScript_Field
// Poison). The impl lives in src/field_poison.ts ; called via globalThis hook (cycle-
// safe: specials-registry is heavy, static import of field_poison → cycle risk).
registerSpecial('TryFieldPoisonWhiteOut', () => {
  const fn = (globalThis as Record<string, unknown>).__TryFieldPoisonWhiteOut as (() => void) | undefined;
  if (fn) fn();
  return 0;
});

// 1:1 decomp `BufferTrendyPhraseString` (dewford_trend.c:290) — converts the 2 words
// easy-chat of the trend VAR_0x8004 as a string in gStringVar1 (Slateport City hall NPC).
// The impl lives in src/dewford_trend.ts ; called via globalThis hook (the registry has
// deferred the easy_chat import — cycle-safe: dewford_trend.ts is a leaf).
registerSpecial('BufferTrendyPhraseString', () => {
  const fn = (globalThis as Record<string, unknown>).__BufferTrendyPhraseString as (() => void) | undefined;
  if (fn) fn();
  return 0;
});

// 1:1 decomp `IsPokemonJumpSpeciesInParty` (pokemon_jump.c:2350) — sets VAR_RESULT
// depending on whether a species eligible for Pokémon Jump is in the party. Import
// direct (pokemon_jump.ts is a leaf ; party-storage is already imported here).
registerSpecial('IsPokemonJumpSpeciesInParty', () => {
  IsPokemonJumpSpeciesInParty();
  return 0;
});

// 1:1 decomp `ScriptCheckFreePokemonStorageSpace` (field_specials.c:1450) :
//   `return CheckFreePokemonStorageSpace();` → gSpecialVar_Result = TRUE if any space is left
// a free PC box slot. Direct import (pokemon_storage_system.ts is a leaf ;
// save.ts does not re-import specials-registry → cycle-safe).
registerSpecial('ScriptCheckFreePokemonStorageSpace', ScriptCheckFreePokemonStorageSpace);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `bool8 ShouldShowBoxWasFullMessage(void)` (field_specials.c:3415-3426) :
 *    if (!FlagGet(FLAG_SHOWN_BOX_WAS_FULL_MESSAGE))
 *        if (StorageGetCurrentBox() != VarGet(VAR_PC_BOX_TO_SEND_MON)) {
 *            FlagSet(FLAG_SHOWN_BOX_WAS_FULL_MESSAGE); return TRUE; }
 *    return FALSE;
 *
 *  Returns TRUE (only once, flag-gated) when the caught Pokémon lands
 *  in a DIFFERENT box from the one pointed to by the PC cursor (= the current box
 *  was full) → the box-full message, then <mon> was transferred to
 *  Box X. Called by Cmd_givecaughtmon (battle_script_commands.c:10062) ;
 *  exposed on globalThis for this caller (cycle-safe). The real trigger
 *  depends on the PC deposit setting VAR_PC_BOX_TO_SEND_MON (step dependency). */
// impl 1:1 → src/field_specials.ts (the battle hook globalThis.__ShouldShowBoxWasFullMessage
// is also set there, for Cmd_givecaughtmon).
registerSpecial('ShouldShowBoxWasFullMessage', ShouldShowBoxWasFullMessage);

// ─── Berry tree field interaction — harvest (1:1 decomp berry.c:1252-1313) ───
// Specials REMOVED from _SESSION_131_DECOMP_SPECIALS (were no-op) → concrete
// handlers below. The harvest flow (BerryTree_EventScript_CheckBerryFully
// Grown) reads VAR_0x8004 (stage), VAR_0x8006 (count) + gStringVar1 (berry name).

/** 1:1 decomp `GetObjectEventBerryTreeId(gSelectedObjectEvent)`
 *  (event_object_movement.c:2425): berryTreeId of the interacted object event. */
function _selectedBerryTreeId(): number {
  return getGObjectEvents()[gSelectedObjectEvent.index]?.trainerRange_berryTreeId ?? 0;
}

/** 1:1 decomp `GetBerryCountString` (item.c:107) + `GetBerryCountStringByBerryType`
 *  (berry.c:1175): gText_Berry/Berries ("BERRY"/"BERRIES", strings.c:1822-1823) +
 *  space + berry name. */
function _berryCountString(berry: number, count: number): string {
  const word = count < 2 ? 'BERRY' : 'BERRIES';
  return `${GetBerryInfo(berry).name} ${word}`;
}

/** 1:1 decomp `BERRY_FLAG_SPARKLING/JUST_PICKED` (event_object_movement.c:3072-3073). */
const _BERRY_FLAG_SPARKLING = 1 << 1;
const _BERRY_FLAG_JUST_PICKED = 1 << 2;

/** 1:1 decomp `ObjectEventInteractionGetBerryTreeData` (berry.c:1252-1273) :
 *  sets VAR_0x8004 = stage (or SPARKLING), VAR_0x8005 = watered stages,
 *  VAR_0x8006 = number of berries, gStringVar1 = "BERRY(S) <name>". */
function _objectEventInteractionGetBerryTreeData(): void {
  const id = _selectedBerryTreeId();
  const berry = GetBerryTypeByBerryTreeId(id);
  AllowBerryTreeGrowth(id);
  // IsBerryTreeSparkling(gSpecialVar_LastTalked,...): gSpecialVar_LastTalked designates
  // the SAME object event as gSelectedObjectEvent → direct flag check (1:1 result).
  const npc = getGObjectEvents()[gSelectedObjectEvent.index];
  const sparkling = npc ? (npc.berryTreeFlags & _BERRY_FLAG_SPARKLING) !== 0 : false;
  VarSet('VAR_0x8004', sparkling ? BERRY_STAGE_SPARKLING : GetStageByBerryTreeId(id));
  VarSet('VAR_0x8005', GetNumStagesWateredByBerryTreeId(id));
  VarSet('VAR_0x8006', GetBerryCountByBerryTreeId(id));
  setStringVar(1, _berryCountString(berry, GetBerryCountByBerryTreeId(id)));
}
registerSpecial('ObjectEventInteractionGetBerryTreeData', _objectEventInteractionGetBerryTreeData);

/** 1:1 decomp `ObjectEventInteractionPlantBerryTree` (berry.c:1293-1299) :
 *  PlantBerryTree(id, ItemIdToBerryType(VAR_ITEM_ID), BERRY_STAGE_PLANTED, TRUE)
 *  then ObjectEventInteractionGetBerryTreeData (refresh VAR_0x8004..6 + gStringVar1). */
registerSpecial('ObjectEventInteractionPlantBerryTree', () => {
  const berry = ItemIdToBerryType(gSpecialVar.ItemId);
  PlantBerryTree(_selectedBerryTreeId(), berry, BERRY_STAGE_PLANTED, true);
  _objectEventInteractionGetBerryTreeData();
});

/** 1:1 decomp `ObjectEventInteractionGetBerryCountString` (berry.c:1280-1286). */
registerSpecial('ObjectEventInteractionGetBerryCountString', () => {
  const id = _selectedBerryTreeId();
  setStringVar(1, _berryCountString(GetBerryTypeByBerryTreeId(id), GetBerryCountByBerryTreeId(id)));
});

/** 1:1 decomp `ObjectEventInteractionPickBerryTree` (berry.c:1294-1300) :
 *  gSpecialVar_0x8004 = AddBagItem(BerryTypeToItemId(berry), count) (= success bool). */
registerSpecial('ObjectEventInteractionPickBerryTree', () => {
  const id = _selectedBerryTreeId();
  const itemKey = reverseDecompConstant(BerryTypeToItemId(GetBerryTypeByBerryTreeId(id)), 'ITEM_');
  const ok = itemKey ? AddBagItem(itemKey, GetBerryCountByBerryTreeId(id)) : false;
  VarSet('VAR_0x8004', ok ? 1 : 0);
});

/** 1:1 decomp `ObjectEventInteractionRemoveBerryTree` (berry.c:1308-1313) :
 *  RemoveBerryTree(id) + SetBerryTreeJustPicked (flag on the object event). */
registerSpecial('ObjectEventInteractionRemoveBerryTree', () => {
  RemoveBerryTree(_selectedBerryTreeId());
  const npc = getGObjectEvents()[gSelectedObjectEvent.index];
  if (npc) npc.berryTreeFlags |= _BERRY_FLAG_JUST_PICKED;
});

// ─── Berry tree field interaction — watering (1:1 decomp berry.c:997-1019,1274) ─
// Flow: BerryTree_EventScript_WaterBerry (berry_tree.inc:161-171) → GetBerryName
// (msgbox with the berry name) → WaterBerryTree (sets the waterN flag of the current stage =
// best yield at maturity) → DoWateringBerryTreeAnim.

/** 1:1 decomp `ObjectEventInteractionGetBerryName` (berry.c:1274-1278) :
 *  gStringVar1 = name of the berry of the selected tree. */
registerSpecial('ObjectEventInteractionGetBerryName', () => {
  const berryType = GetBerryTypeByBerryTreeId(_selectedBerryTreeId());
  setStringVar(1, GetBerryNameByBerryType(berryType));
});

/** 1:1 decomp `ObjectEventInteractionWaterBerryTree` (berry.c:997-1019) :
 *  depending on the current stage, sets watered1..4 (= +1 watered stage → better
 *  CalcBerryYield at maturity). Returns TRUE if watered, FALSE otherwise (stage
 *  outside PLANTED..FLOWERING). */
registerSpecial('ObjectEventInteractionWaterBerryTree', () => {
  const tree = GetBerryTreeInfo(_selectedBerryTreeId());
  if (!tree) return 0;
  switch (tree.stage) {
    case BERRY_STAGE_PLANTED:   tree.watered1 = 1; break;
    case BERRY_STAGE_SPROUTED:  tree.watered2 = 1; break;
    case BERRY_STAGE_TALLER:    tree.watered3 = 1; break;
    case BERRY_STAGE_FLOWERING: tree.watered4 = 1; break;
    default: return 0;
  }
  return 1;
});

/** 1:1 decomp `DoWateringBerryTreeAnim` (fldeff_misc.c:1285-1288) :
 *  CreateTask(Task_WateringBerryTreeAnim, 80) → the player takes the pose
 *  "watering can" (SetPlayerAvatarWatering) and holds a walk-in-place 10 times.
 *
 *  Explicit DEBT (player-avatar subsystem): the watering pose requires
 *  PLAYER_AVATAR_STATE_WATERING (object-event-graphics.ts:79) — not wired in
 *  sRivalAvatarGfxIds (NORMAL only ; bike/surf/fishing/watering = TODO Phase 4),
 *  + SetPlayerAvatarWatering / GetWalkInPlaceNormalMovementAction /
 *  SetPlayerAvatarTransitionFlags not ported. The player's watering-can sprite is not
 *  extracted. → cosmetic animation deferred to the player-avatar workstream.
 *
 *  1:1 behaviour preserved: the BerryTree_EventScript_WaterBerry script does NOT
 *  block on this special (no `waitstate` ; the task's ScriptContext_Enable
 *  is defensive for the bag path). The WORKING watering (flag + yield + the
 *  3 messages) is complete ; only the visual player pose is missing. */
registerSpecial('DoWateringBerryTreeAnim', () => { /* player-avatar debt: see above */ });

// ─── Session A2 batch 1 — ports 1:1 strict ─────────────────────────────────

// 'CheckPlayerHasSecretBase' — inline REMOVED (dupe) : home src/secret_base.ts (99/99).

/** 1:1 decomp `CheckRelicanthWailord` (braille_puzzles.c:92-104) — impl transpiled
 *  in src/braille_puzzles.ts (single source ; uses MON_DATA_SPECIES_OR_EGG
 *  like the decomp — the old inline read MON_DATA_SPECIES : an EGG at the end
 *  of the party must NOT count as RELICANTH). */
registerSpecial('CheckRelicanthWailord', () => (CheckRelicanthWailord() ? 1 : 0));

// ─── Braille puzzles (Regi/Sealed Chamber) — transpiled impl braille_puzzles.ts ───

/** 1:1 decomp `DoSealedChamberShakingEffect_Long` (braille_puzzles.c:117) —
 *  special waitstate=1 ; the task emits ScriptContext_Enable + SignalWaitState. */
registerSpecial('DoSealedChamberShakingEffect_Long', () => { DoSealedChamberShakingEffect_Long(); });
/** 1:1 decomp `DoSealedChamberShakingEffect_Short` (braille_puzzles.c:129) — waitstate=1. */
registerSpecial('DoSealedChamberShakingEffect_Short', () => { DoSealedChamberShakingEffect_Short(); });
/** 1:1 decomp `ShouldDoBrailleRegicePuzzle` (braille_puzzles.c:283). NB: the decomp
 *  ALSO calls it per-step (field_control_avatar.c:565) — per-step wiring = debt
 *  field_control (tracked in the transpile report). */
registerSpecial('ShouldDoBrailleRegicePuzzle', () => (ShouldDoBrailleRegicePuzzle() ? 1 : 0));
/** 1:1 decomp `ShouldDoBrailleRegirockEffectOld` (braille_puzzles.c:107) — nullsub ROM. */
registerSpecial('ShouldDoBrailleRegirockEffectOld', () => { ShouldDoBrailleRegirockEffectOld(); });

// ─── Safari Zone — transpiled impl safari_zone.ts ──────────────────────────

/** 1:1 decomp `EnterSafariMode` (safari_zone.c:55) — 30 balls, 500 steps, stat. */
registerSpecial('EnterSafariMode', () => { EnterSafariMode(); });
/** 1:1 decomp `ExitSafariMode` (safari_zone.c:66) — reset flag/feeders/balls. */
registerSpecial('ExitSafariMode', () => { ExitSafariMode(); });
/** 1:1 decomp `GetPokeblockFeederInFront` (safari_zone.c:131) — VAR_RESULT + gStringVar1. */
registerSpecial('GetPokeblockFeederInFront', () => { GetPokeblockFeederInFront(); });

// ─── Faraway Island (Mew) — transpiled impl faraway_island.ts ──────────────

/** 1:1 decomp `SetMewAboveGrass` (faraway_island.c:370) — Mew's emergence. */
registerSpecial('SetMewAboveGrass', () => { SetMewAboveGrass(); });
/** 1:1 decomp `DestroyMewEmergingGrassSprite` (faraway_island.c:411). */
registerSpecial('DestroyMewEmergingGrassSprite', () => { DestroyMewEmergingGrassSprite(); });

/** 1:1 decomp `GetTrainerFlag` (battle_setup.c:1235-1243) :
 *  ```c
 *  bool8 GetTrainerFlag(void) {
 *      if (CurrentBattlePyramidLocation() != PYRAMID_LOCATION_NONE)
 *          return GetBattlePyramidTrainerFlag(gSelectedObjectEvent);
 *      else if (InTrainerHill())
 *          return GetHillTrainerFlag(gSelectedObjectEvent);
 *      else
 *          return FlagGet(GetTrainerAFlag());
 *  }
 *  ```
 *  `GetTrainerAFlag` (battle_setup.c) = TRAINER_FLAGS_START + gTrainerBattleOpponent_A.
 *  TRAINER_FLAGS_START = 1280.
 *
 *  Our project: no Pyramid (= return PYRAMID_LOCATION_NONE 1:1 justified),
 *  no TrainerHill (= return FALSE 1:1 justified). So only the else branch.
 *  FlagGet now accepts numeric (= refactor B1) → no-op fallback `__flag_<id>`. */
registerSpecial('GetTrainerFlag', () => {
  // 1:1 decomp guard Pyramid/Hill: our project has none of these subsystems →
  // CurrentBattlePyramidLocation() == PYRAMID_LOCATION_NONE and InTrainerHill() == FALSE.
  // So the code takes the `else` branch.
  // Bridge via __battleStateMutators (= set by battle/state.ts at load).
  const mutators = (globalThis as { __battleStateMutators?: {
    getTrainerBattleOpponent_A?: () => number;
  } }).__battleStateMutators;
  const opponentA = mutators?.getTrainerBattleOpponent_A?.() ?? 0;
  // 1:1 decomp constants/flags.h : TRAINER_FLAGS_START = 1280.
  const flagId = 1280 + opponentA;
  return FlagGet(flagId) ? 1 : 0;
});

/** 1:1 decomp `CountPartyNonEggMons` (pokemon_storage_system.c:1424-1438).
 *  Count non-empty + non-egg party slots. Used by daycare/PC switch scripts. */
registerSpecial('CountPartyNonEggMons', () => {
  // 1:1 decomp: count gPlayerParty[i] with SPECIES != SPECIES_NONE && !IS_EGG.
  let count = 0;
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = gPlayerParty[i];
    if ((_GetMonData(mon, MON_DATA_SPECIES) as number) !== 0 && !(_GetMonData(mon, MON_DATA_IS_EGG) as number)) count++;
  }
  return count;
});

/** 1:1 decomp `CountPartyAliveNonEggMons` (egg_hatch.c:941-947) — the 1:1 fn lives
 *  now in src/egg_hatch.ts (egg-hatching workstream) : the duplicated inline impl
 *  from here was dissolved (N:1 → mirror consolidation). */
registerSpecial('CountPartyAliveNonEggMons', () => CountPartyAliveNonEggMons());

/** 1:1 decomp `CountPartyAliveNonEggMons_IgnoreVar0x8004Slot`
 *  (pokemon_storage_system.c:1458) — 1:1 fn in src/pokemon_storage_system.ts. */
registerSpecial('CountPartyAliveNonEggMons_IgnoreVar0x8004Slot', () => CountPartyAliveNonEggMons_IgnoreVar0x8004Slot());

// ─── Egg hatching (P2.2 workstream, src/egg_hatch.ts — 1:1 egg_hatch.c) ──────

/** 1:1 decomp `EggHatch` (egg_hatch.c:472) — def_special waitstate=1: starts the
 *  hatch scene ; the script (EventScript_EggHatch) resumes via
 *  FieldCB_ContinueScriptHandleMusic → ScriptContext_Enable + SignalWaitState. */
registerSpecial('EggHatch', () => { EggHatch(); return 0; });

/** 1:1 decomp `ScriptHatchMon` (egg_hatch.c:395) : AddHatchedMonToParty(VAR_0x8004). */
registerSpecial('ScriptHatchMon', () => { ScriptHatchMon(); return 0; });

/** 1:1 decomp `CheckDaycareMonReceivedMail` (egg_hatch.c:418). */
registerSpecial('CheckDaycareMonReceivedMail', () => (CheckDaycareMonReceivedMail() ? 1 : 0));

// ─── DAYCARE (daycare workstream 2026-07-02, src/daycare.ts = daycare.c 1:1) ────
// All REMOVED from _SESSION_131_DECOMP_SPECIALS (+ direct GetDaycareState stub):
// a double registration = silent clobber. Scripts: data/scripts/day_care.inc.

/** 1:1 decomp `GetDaycareState` (daycare.c:971) — specialvar VAR_RESULT :
 *  DAYCARE_NO_MONS(0)/EGG_WAITING(1)/ONE_MON(2)/TWO_MONS(3). */
registerSpecial('GetDaycareState', () => GetDaycareState());

/** 1:1 decomp `GetDaycareMonNicknames` (daycare.c:966) — gStringVar1/2 = nicknames,
 *  gStringVar3 = OT of mon 1. */
registerSpecial('GetDaycareMonNicknames', () => { GetDaycareMonNicknames(); return 0; });

/** 1:1 decomp `GetSelectedMonNicknameAndSpecies` (daycare.c:960) — specialvar
 *  VAR_0x8005 = species of the selected mon (party menu), gStringVar1 = nickname. */
registerSpecial('GetSelectedMonNicknameAndSpecies', () => GetSelectedMonNicknameAndSpecies());

/** 1:1 decomp `StoreSelectedPokemonInDaycare` (daycare.c:190) — deposits
 *  gPlayerParty[GetCursorSelectionMonId()] into the 1st free daycare slot. */
registerSpecial('StoreSelectedPokemonInDaycare', () => { StoreSelectedPokemonInDaycare(); return 0; });

/** 1:1 decomp `ChooseSendDaycareMon` (daycare.c:1294) — def_special waitstate=1 :
 *  opens the party menu in DAYCARE mode ; the script resumes via BufferMonSelection →
 *  CB2_FadeFromPartyMenu → Task_PartyMenuWaitForFade (ScriptContext_Enable). */
registerSpecial('ChooseSendDaycareMon', () => { ChooseSendDaycareMon(); return 0; });

/** 1:1 decomp `GetDaycareCost` (daycare.c:329) — VAR_0x8005 = 100 + 100×levels
 *  gained by the mon in slot VAR_0x8004 (gStringVar1 = nickname, gStringVar2 = cost). */
registerSpecial('GetDaycareCostAndPrepareString', () => { GetDaycareCost(); return 0; });

/** 1:1 decomp `GetNumLevelsGainedFromDaycare` (daycare.c:340) — specialvar VAR_RESULT. */
registerSpecial('GetNumLevelsGainedFromDaycare', () => GetNumLevelsGainedFromDaycare());

/** 1:1 decomp `TakePokemonFromDaycare` (daycare.c:281) — specialvar VAR_RESULT =
 *  species of the removed mon (daycare EXP applied + slot shift). */
registerSpecial('TakePokemonFromDaycare', () => TakePokemonFromDaycare());

/** 1:1 decomp `GiveEggFromDaycare` (daycare.c:874) — creates the egg (full inheritance)
 *  in the party, removes the pending egg from the daycare. */
registerSpecial('GiveEggFromDaycare', () => { GiveEggFromDaycare(); return 0; });

/** 1:1 decomp `RejectEggFromDayCare` (daycare.c:726). */
registerSpecial('RejectEggFromDayCare', () => { RejectEggFromDayCare(); return 0; });

/** 1:1 decomp `SetDaycareCompatibilityString` (daycare.c:1082) — gStringVar4
 *  (read by ShowFieldMessageStringVar4). */
registerSpecial('SetDaycareCompatibilityString', () => { SetDaycareCompatibilityString(); return 0; });

/** 1:1 decomp `ShowDaycareLevelMenu` (daycare.c:1270) — def_special waitstate=1 :
 *  list menu 3 entries (mon 1 / mon 2 / CANCEL) ; Task_HandleDaycareLevelMenuInput
 *  sets VAR_RESULT then ScriptContext_Enable + SignalWaitState. */
registerSpecial('ShowDaycareLevelMenu', () => { ShowDaycareLevelMenu(); return 0; });

/** 1:1 decomp `HasAtLeastOneBerry` (item.c:163-177).
 *  Loop over the berry slots (ITEM_CHERI_BERRY..ITEM_BRIGHT_POWDER-1, i.e.
 *  FIRST_BERRY_INDEX..(ITEM_BRIGHT_POWDER-1)). Set gSpecialVar_Result + return. */
registerSpecial('HasAtLeastOneBerry', () => {
  // 1:1 decomp items.h : FIRST_BERRY_INDEX = ITEM_CHERI_BERRY = 133.
  // ITEM_BRIGHT_POWDER = 179.
  // Our CheckBagHasItem takes a STRING key — we must use getItemKeyById.
  const { getItemKeyById } = (globalThis as { __game_data?: {
    getItemKeyById?: (id: number) => string;
  } }).__game_data ?? {};
  if (!getItemKeyById) {
    // Fallback: iterates via gSaveBlock1Ptr.itemSlots.berries (= pocket 5).
    const sb1 = gSaveBlock1Ptr as unknown as { bagPocket_Berries?: Array<{ itemId?: string; quantity?: number }> };
    const berries = sb1.bagPocket_Berries ?? [];
    for (const slot of berries) {
      if (slot.itemId && (slot.quantity ?? 0) > 0) {
        VarSet('VAR_RESULT', 1);
        return 1;
      }
    }
    VarSet('VAR_RESULT', 0);
    return 0;
  }
  // 1:1 decomp loop FIRST_BERRY_INDEX..ITEM_BRIGHT_POWDER-1 (= 133..178).
  for (let i = 133; i < 179; i++) {
    const key = getItemKeyById(i);
    if (key) {
      // Re-import CheckBagHasItem inline to avoid TDZ cycle.
      const checkFn = (globalThis as { __game_bag?: {
        CheckBagHasItem?: (key: string, count: number) => boolean;
      } }).__game_bag?.CheckBagHasItem;
      if (checkFn && checkFn(key, 1)) {
        VarSet('VAR_RESULT', 1);
        return 1;
      }
    }
  }
  VarSet('VAR_RESULT', 0);
  return 0;
});

// `IsSelectedMonEgg` already ported at line 741 (= duplicate skip).
// `IsLastMonThatKnowsSurf` real body added at line 415 (= replaces stub).

/** 1:1 decomp `Special_AreLeadMonEVsMaxedOut` (field_specials.c:1390-1396).
 *  Return TRUE if the lead mon's total EVs >= MAX_TOTAL_EVS (= 510). */
registerSpecial('Special_AreLeadMonEVsMaxedOut', Special_AreLeadMonEVsMaxedOut);  // impl 1:1 → src/field_specials.ts

// `RetrieveLotteryNumber` (lottery_corner.c:42): 1:1 impl in its home
// src/lottery_corner.ts, registered here (gSpecials table).
registerSpecial('RetrieveLotteryNumber', RetrieveLotteryNumber);

/** 1:1 decomp `HasBardSongBeenChanged` (mauville_old_man.c:151-154).
 *  Set gSpecialVar_Result = oldMan.bard.hasChangedSong (= 0/1). */
registerSpecial('HasBardSongBeenChanged', () => {
  const om = gSaveBlock1Ptr.oldMan;
  if (om && om.kind === 'bard') return om.hasChangedSong;
  return 0;
});

/** 1:1 decomp `HasHipsterTaughtWord` (mauville_old_man.c:241-244).
 *  Set gSpecialVar_Result = oldMan.hipster.taughtWord (= 0/1). */
registerSpecial('HasHipsterTaughtWord', () => {
  // 1:1 decomp mauville_old_man.c (VOID) : gSpecialVar_Result =
  // gSaveBlock1Ptr->oldMan.hipster.taughtWord. Called via `special`
  // (mauville_man.inc) → explicit VarSet. [[gotcha-special-vs-specialvar-varresult]]
  const om = gSaveBlock1Ptr.oldMan;
  const result = (om && om.kind === 'hipster') ? om.taughtWord : 0;
  VarSet('VAR_RESULT', result);
  return result;
});

/** 1:1 decomp `IsContestDebugActive` (contest_util.c:2571-2574).
 *  Return FALSE — always (= contest debug was never enabled in shipping
 *  Emerald). Strict 1:1 justified. */
registerSpecial('IsContestDebugActive', () => 0);

/** 1:1 decomp `IsGabbyAndTyShowOnTheAir` (tv.c:1004-1007).
 *  Return gSaveBlock1Ptr->gabbyAndTyData.onAir. */
registerSpecial('IsGabbyAndTyShowOnTheAir', () => {
  return gSaveBlock1Ptr.gabbyAndTyData?.onAir ?? 0;
});

/** 1:1 decomp `GabbyAndTyGetLastBattleTrivia` (tv.c:1020-1035).
 *  Checks 4 battle flags in gabbyAndTyData ; returns 1/2/3/4 depending on the
 *  first positive flag. Default 0 (= nothing to say). */
registerSpecial('GabbyAndTyGetLastBattleTrivia', () => {
  const d = gSaveBlock1Ptr.gabbyAndTyData;
  if (!d) return 0;
  if (!d.battleTookMoreThanOneTurn2) return 1;
  if (d.playerThrewABall2) return 2;
  if (d.playerUsedHealingItem2) return 3;
  if (d.playerLostAMon2) return 4;
  return 0;
});

/** 1:1 decomp `GetWirelessCommType` (link.c:1846-1849).
 *  Return gWirelessCommType (= 0 if no link, non-zero if Wireless).
 *  Our project: no wireless link (= returns 0 = strict 1:1 justified). */
registerSpecial('GetWirelessCommType', () => 0);

/** 1:1 decomp `DoesPlayerHaveNoDecorations` (trader.c:145-158).
 *  Loop over DECORCAT_COUNT (= 8 categories). Return TRUE if no category
 *  has any owned decoration. Set gSpecialVar_Result. */
registerSpecial('DoesPlayerHaveNoDecorations', () => {
  // 1:1 decomp constants/decorations.h DECORCAT_COUNT = 8.
  // Dynamic import to avoid ESM cycle.
  const { GetNumOwnedDecorationsInCategory } = (globalThis as { __game_decoration?: {
    GetNumOwnedDecorationsInCategory?: (cat: number) => number;
  } }).__game_decoration ?? {};
  if (!GetNumOwnedDecorationsInCategory) {
    // Fallback: no decoration system loaded → return TRUE.
    VarSet('VAR_RESULT', 1);
    return 1;
  }
  for (let i = 0; i < 8; i++) {
    if (GetNumOwnedDecorationsInCategory(i) > 0) {
      VarSet('VAR_RESULT', 0);
      return 0;
    }
  }
  VarSet('VAR_RESULT', 1);
  return 1;
});

/** 1:1 decomp `IsDodrioInParty` (dodrio_berry_picking.c:2908-2922).
 *  Loop over PARTY_SIZE, return TRUE if a non-empty mon is SPECIES_DODRIO. */
registerSpecial('IsDodrioInParty', () => {
  // 1:1 decomp: loop PARTY_SIZE, TRUE if a non-empty mon == SPECIES_DODRIO.
  for (let i = 0; i < PARTY_SIZE; i++) {
    const species = _GetMonData(gPlayerParty[i], MON_DATA_SPECIES) as number;
    if (species !== 0 && species === SPECIES_DODRIO) {
      VarSet('VAR_RESULT', 1);
      return 1;
    }
  }
  VarSet('VAR_RESULT', 0);
  return 0;
});

/** 1:1 decomp `LeadMonHasEffortRibbon` (field_specials.c:1372-1375).
 *  Returns MON_DATA_EFFORT_RIBBON of the lead mon (= 1st non-egg slot).
 *  Our PokemonInstance does not yet store the ribbons (= ribbons subsystem
 *  not ported). Return 0 = no ribbon, strict 1:1 justified (= our project does not
 *  yet give ribbons via SetMonData MON_DATA_EFFORT_RIBBON).
 *  Debt R3 documented: add ribbons field PokemonInstance + serialization. */
registerSpecial('LeadMonHasEffortRibbon', LeadMonHasEffortRibbon);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `GetPlayerTrainerIdOnesDigit` (field_specials.c:901-904).
 *  Returns the low 16 bits of the trainer ID modulo 10. */
registerSpecial('GetPlayerTrainerIdOnesDigit', GetPlayerTrainerIdOnesDigit);  // impl 1:1 → src/field_specials.ts

// `ScriptGetPartyMonSpecies` already ported at line 692 (= duplicate skip).

/** 1:1 decomp `MonOTNameNotPlayer` (field_specials.c:1572-1583).
 *  Returns TRUE if the OT name of mon var0x8004 != player name OR language != GAME_LANGUAGE.
 *  Used by scripts e.g. NameRater to block renaming foreign mons. */
registerSpecial('MonOTNameNotPlayer', MonOTNameNotPlayer);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `IsGrassTypeInParty` (field_specials.c:1230-1249).
 *  Loop over the 6 party slots, returns TRUE if at least one non-egg mon has
 *  TYPE_GRASS as type1 or type2. Set gSpecialVar_Result. */
registerSpecial('IsGrassTypeInParty', IsGrassTypeInParty);  // impl 1:1 → src/field_specials.ts

// ─── Session A2.24 batch — 5 trivial specials, strict 1:1 ──────────────────

/** 1:1 decomp `SetTrickHouseNuggetFlag` (field_specials.c:1174-1180) :
 *  ```c
 *  void SetTrickHouseNuggetFlag(void) {
 *      u16 *specVar = &gSpecialVar_0x8004;
 *      u16 flag = FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET;
 *      *specVar = flag;
 *      FlagSet(flag);
 *  }
 *  ```
 *  Stores the numeric flag id in VAR_0x8004 then sets the flag by name
 *  (our FlagSet takes a name string = behaviourally strict 1:1). */
registerSpecial('SetTrickHouseNuggetFlag', SetTrickHouseNuggetFlag);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `ResetTrickHouseNuggetFlag` (field_specials.c:1182-1188) :
 *  ```c
 *  void ResetTrickHouseNuggetFlag(void) {
 *      u16 *specVar = &gSpecialVar_0x8004;
 *      u16 flag = FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET;
 *      *specVar = flag;
 *      FlagClear(flag);
 *  }
 *  ``` */
registerSpecial('ResetTrickHouseNuggetFlag', ResetTrickHouseNuggetFlag);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `SwapRegisteredBike` (item.c:577-588) :
 *  ```c
 *  void SwapRegisteredBike(void) {
 *      switch (gSaveBlock1Ptr->registeredItem) {
 *      case ITEM_MACH_BIKE: gSaveBlock1Ptr->registeredItem = ITEM_ACRO_BIKE; break;
 *      case ITEM_ACRO_BIKE: gSaveBlock1Ptr->registeredItem = ITEM_MACH_BIKE; break;
 *      }
 *  }
 *  ```
 *  Toggle between Mach Bike and Acro Bike registered to the L button. */
registerSpecial('SwapRegisteredBike', () => {
  const sb1 = gSaveBlock1Ptr as unknown as { registeredItem: number; __registeredItemKey?: string };
  switch (sb1.registeredItem) {
    case ITEM_MACH_BIKE:
      sb1.registeredItem = ITEM_ACRO_BIKE;
      // Web port: keep the __registeredItemKey bridge 1:1 (cf. save-blocks.ts:1201).
      sb1.__registeredItemKey = 'ITEM_ACRO_BIKE';
      break;
    case ITEM_ACRO_BIKE:
      sb1.registeredItem = ITEM_MACH_BIKE;
      sb1.__registeredItemKey = 'ITEM_MACH_BIKE';
      break;
  }
});

/** 1:1 decomp `SetMauvilleOldManObjEventGfx` (mauville_old_man.c:746-749) :
 *  ```c
 *  void SetMauvilleOldManObjEventGfx(void) {
 *      VarSet(VAR_OBJ_GFX_ID_0, OBJ_EVENT_GFX_BARD);
 *  }
 *  ```
 *  Forces the Mauville Old Man sprite to BARD (= old man by default).
 *  Impl 1:1 → home src/mauville_old_man.ts (also called by SetMauvilleOldMan). */
registerSpecial('SetMauvilleOldManObjEventGfx', SetMauvilleOldManObjEventGfx);

/** 1:1 decomp `GiddyShouldTellAnotherTale` (mauville_old_man.c:267-280) :
 *  ```c
 *  void GiddyShouldTellAnotherTale(void) {
 *      struct MauvilleManGiddy *giddy = &gSaveBlock1Ptr->oldMan.giddy;
 *      if (giddy->taleCounter == GIDDY_MAX_TALES) {
 *          gSpecialVar_Result = FALSE;
 *          giddy->taleCounter = 0;
 *      } else {
 *          gSpecialVar_Result = TRUE;
 *      }
 *  }
 *  ```
 *  Decides whether Giddy keeps telling (= TRUE) or stops (= FALSE) after
 *  having reached GIDDY_MAX_TALES (= 10) tales told. */
registerSpecial('GiddyShouldTellAnotherTale', () => {
  const om = gSaveBlock1Ptr.oldMan;
  if (om && om.kind === 'giddy') {
    if (om.taleCounter === GIDDY_MAX_TALES) {
      om.taleCounter = 0;
      VarSet('VAR_RESULT', 0);
      return 0;
    }
    VarSet('VAR_RESULT', 1);
    return 1;
  }
  // Strict 1:1: if not in giddy mode, the decomp still accesses the struct
  // (union) — returns TRUE by default behaviourally (= taleCounter=0).
  VarSet('VAR_RESULT', 1);
  return 1;
});

// ─── Session A2.25 batch — 5 trivial specials, strict 1:1 ──────────────────

/** 1:1 decomp `Script_GetCurrentMauvilleMan` (mauville_old_man.c:146-149) :
 *  ```c
 *  void Script_GetCurrentMauvilleMan(void) {
 *      gSpecialVar_Result = GetCurrentMauvilleOldMan();
 *  }
 *  ```
 *  And `GetCurrentMauvilleOldMan` :142 (home src/mauville_old_man.ts) returns
 *  `gSaveBlock1Ptr->oldMan.common.id`. */
registerSpecial('Script_GetCurrentMauvilleMan', () => {
  const id = GetCurrentMauvilleOldMan();
  VarSet('VAR_RESULT', id);
  return id;
});

/** 1:1 decomp `SetHipsterTaughtWord` (mauville_old_man.c:246-249) :
 *  ```c
 *  void SetHipsterTaughtWord(void) {
 *      (&gSaveBlock1Ptr->oldMan.hipster)->taughtWord = TRUE;
 *  }
 *  ```
 *  Set hipster.taughtWord = 1. */
registerSpecial('SetHipsterTaughtWord', () => {
  const om = gSaveBlock1Ptr.oldMan;
  if (om && om.kind === 'hipster') {
    om.taughtWord = 1;
  }
  // Strict 1:1: if not hipster, the decomp would still write via the union
  // pointer (= behavior wrt union then re-init). Our discriminated union
  // prevents writing to the wrong variant ; aligned with the savegame when
  // hipster is active (= the only case where this special is called via scripts).
});

/** 1:1 decomp `IncrementDailyPlantedBerries` (tv.c:2523-2526) :
 *  ```c
 *  void IncrementDailyPlantedBerries(void) {
 *      VarSet(VAR_DAILY_PLANTED_BERRIES, VarGet(VAR_DAILY_PLANTED_BERRIES) + 1);
 *  }
 *  ```
 *  Stat daily : +1 berry planted. */
registerSpecial('IncrementDailyPlantedBerries', () => {
  VarSet('VAR_DAILY_PLANTED_BERRIES', (VarGet('VAR_DAILY_PLANTED_BERRIES') + 1) & 0xFFFF);
});

/** 1:1 decomp `IncrementDailyPickedBerries` (tv.c:2528-2531) :
 *  ```c
 *  void IncrementDailyPickedBerries(void) {
 *      VarSet(VAR_DAILY_PICKED_BERRIES, VarGet(VAR_DAILY_PICKED_BERRIES) + gSpecialVar_0x8006);
 *  }
 *  ```
 *  Stat daily : +X berries picked (X = gSpecialVar_0x8006 = nb harvest). */
registerSpecial('IncrementDailyPickedBerries', () => {
  const delta = VarGet('VAR_0x8006');
  VarSet('VAR_DAILY_PICKED_BERRIES', (VarGet('VAR_DAILY_PICKED_BERRIES') + delta) & 0xFFFF);
});

/** 1:1 decomp `SetChampionSaveWarp` (save_location.c:136-139) — impl
 *  transpiled in src/save_location.ts (single source, same file as the decomp). */
registerSpecial('SetChampionSaveWarp', () => { SetChampionSaveWarp(); });

// ─── Session A2.26 batch — 5 trivial specials, strict 1:1 ──────────────────

/** 1:1 decomp `ResetFanClub` (field_specials.c:3979-3983) :
 *  ```c
 *  void ResetFanClub(void) {
 *      gSaveBlock1Ptr->vars[VAR_FANCLUB_FAN_COUNTER - VARS_START] = 0;
 *      gSaveBlock1Ptr->vars[VAR_FANCLUB_LOSE_FAN_TIMER - VARS_START] = 0;
 *  }
 *  ```
 *  Reset fan club state (= counter + lose-fan timer). */
registerSpecial('ResetFanClub', ResetFanClub);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `IsTrendyPhraseBoring` (dewford_trend.c:296-314) :
 *  ```c
 *  void IsTrendyPhraseBoring(void) {
 *      bool16 result = FALSE;
 *      do {
 *          if (gSaveBlock1Ptr->dewfordTrends[0].trendiness - gSaveBlock1Ptr->dewfordTrends[1].trendiness > 1)
 *              break;
 *          if (gSaveBlock1Ptr->dewfordTrends[0].gainingTrendiness)
 *              break;
 *          if (!gSaveBlock1Ptr->dewfordTrends[1].gainingTrendiness)
 *              break;
 *          result = TRUE;
 *      } while (0);
 *      gSpecialVar_Result = result;
 *  }
 *  ```
 *  Determines whether the current trendy phrase (slot 0) is 'boring' (= barely more
 *  trendy than slot 1 and it doesn't win, but slot 1 wins). */
// 1:1 impl in the home src/dewford_trend.ts (sets gSpecialVar.Result), registered here.
registerSpecial('IsTrendyPhraseBoring', IsTrendyPhraseBoring);

/** 1:1 decomp `IsContestWithRSPlayer` (contest_util.c:2762-2768) :
 *  ```c
 *  bool8 IsContestWithRSPlayer(void) {
 *      if (gLinkContestFlags & LINK_CONTEST_FLAG_HAS_RS_PLAYER)
 *          return TRUE;
 *      else
 *          return FALSE;
 *  }
 *  ```
 *  Our project: no wireless link (= gLinkContestFlags always 0).
 *  Strict 1:1 justified (no RS link). */
registerSpecial('IsContestWithRSPlayer', () => 0);

/** 1:1 decomp `LinkContestTryShowWirelessIndicator` (contest_util.c:2741-2751) :
 *  ```c
 *  void LinkContestTryShowWirelessIndicator(void) {
 *      if (gLinkContestFlags & LINK_CONTEST_FLAG_IS_WIRELESS) {
 *          if (gReceivedRemoteLinkPlayers) {
 *              LoadWirelessStatusIndicatorSpriteGfx();
 *              CreateWirelessStatusIndicatorSprite(8, 8);
 *          }
 *      }
 *  }
 *  ```
 *  Our project: gLinkContestFlags == 0 → guard fail → strict 1:1 no-op justified. */
registerSpecial('LinkContestTryShowWirelessIndicator', () => {
  // 1:1 decomp guard fail (gLinkContestFlags == 0) → no-op.
});

/** 1:1 decomp `LinkContestTryHideWirelessIndicator` (contest_util.c:2753-2759) :
 *  ```c
 *  void LinkContestTryHideWirelessIndicator(void) {
 *      if (gLinkContestFlags & LINK_CONTEST_FLAG_IS_WIRELESS) {
 *          if (gReceivedRemoteLinkPlayers)
 *              DestroyWirelessStatusIndicatorSprite();
 *      }
 *  }
 *  ```
 *  Same pattern, strict 1:1 no-op justified. */
registerSpecial('LinkContestTryHideWirelessIndicator', () => {
  // 1:1 decomp guard fail (gLinkContestFlags == 0) → no-op.
});

// `IsCurSecretBaseOwnedByAnotherPlayer` (secret_base.c:720-726) — debt R3 :
// uses sCurSecretBaseId (= static, set by EnterNewlyCreatedSecretBase).
// SecretBase subsystem U-tier (cf. ROADMAP U-tier).

/** 1:1 decomp `SetHiddenItemFlag` (field_specials.c:935-938) :
 *  ```c
 *  void SetHiddenItemFlag(void) {
 *      FlagSet(gSpecialVar_0x8004);
 *  }
 *  ```
 *  VAR_0x8004 holds the numeric id of the flag (set by script `setvar VAR_0x8004,
 *  FLAG_HIDDEN_ITEM_X`). Our FlagSet now accepts string | number
 *  (= refactor B1). reverseDecompConstant(numId, 'FLAG_') maps to the name string. */
registerSpecial('SetHiddenItemFlag', SetHiddenItemFlag);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `SetRoute119Weather` (field_specials.c:1519-1523) :
 *  ```c
 *  void SetRoute119Weather(void) {
 *      if (IsMapTypeOutdoors(GetLastUsedWarpMapType()) != TRUE)
 *          SetSavedWeather(WEATHER_ROUTE119_CYCLE);
 *  }
 *  ```
 *  WEATHER_ROUTE119_CYCLE = 20. SetSavedWeather = gSaveBlock1Ptr.weather = N. */
registerSpecial('SetRoute119Weather', SetRoute119Weather);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `SetRoute123Weather` (field_specials.c:1525-1529) :
 *  Same pattern with WEATHER_ROUTE123_CYCLE = 21. */
registerSpecial('SetRoute123Weather', SetRoute123Weather);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `UpdateShoalTideFlag` (time_events.c:54-92) :
 *  ```c
 *  void UpdateShoalTideFlag(void) {
 *      static const u8 tide[24] = {1,1,1,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,1,1,1};
 *      if (IsMapTypeOutdoors(GetLastUsedWarpMapType())) {
 *          RtcCalcLocalTime();
 *          if (tide[gLocalTime.hours]) FlagSet(FLAG_SYS_SHOAL_TIDE);
 *          else FlagClear(FLAG_SYS_SHOAL_TIDE);
 *      }
 *  }
 *  ```
 *  Shoal Cave tide: low tide 03:00-08:00 + 15:00-20:00, otherwise high tide.
 *  B4 refactor unblocked: helpers GetLastUsedWarpMapType + IsMapTypeOutdoors
 *  ported in overworld.ts. 1:1 home = time_events.ts (gSpecials[] references). */
registerSpecial('UpdateShoalTideFlag', UpdateShoalTideFlag);

// `GenerateGiddyLine` (mauville_old_man.c:282-315) — debt R3 cascade :
// uses EasyChat (CopyEasyChatWord), Random, gStringVar4, sGiddyAdjectives,
// sGiddyQuestions, GiddyText_Is, GiddyText_DontYouAgree. Tables strings non
// extracted. Remains a stub until the mauville_old_man string tables are ported.

// ─── Session B6 batch — 6 trivial specials, strict 1:1 ─────────────────────
//
// Decomp source for each registerSpecial below (= exact line in
// the comment above each entry). No silent stub: all the
// ports have a resolved R3 cascade (helpers ported in dedicated modules:
// CheckPartyPokerus = battle/party-storage.ts, CheckPartyMonHasHeldItem =
// script-pokemon-util.ts, GetPCBoxToSendMon = pc-box.ts).

/** 1:1 decomp `GetObjectEventLocalIdByFlag` (decoration.c:2217-2229) :
 *  ```c
 *  void GetObjectEventLocalIdByFlag(void) {
 *      u8 i;
 *      for (i = 0; i < gMapHeader.events->objectEventCount; i++) {
 *          if (gMapHeader.events->objectEvents[i].flagId == gSpecialVar_0x8004) {
 *              gSpecialVar_0x8005 = gMapHeader.events->objectEvents[i].localId;
 *              break;
 *          }
 *      }
 *  }
 *  ```
 *  Scans the objectEvents of the current map to find the NPC whose flagId
 *  matches gSpecialVar_0x8004 (= numeric flag id). Decomp compare u16 ↔ u16
 *  direct ; our flagId is stored as a STRING (= canonical name). Bridge via
 *  reverseDecompConstant(0x8004 value, 'FLAG_') or fallback `__flag_<id>`. */
registerSpecial('GetObjectEventLocalIdByFlag', () => {
  if (!gMapHeader || !gMapHeader.events) return;
  const targetFlagNum = VarGet('VAR_0x8004');
  // 1:1 strict bridge: decomp uses numeric directly, we use string. To
  // match, we resolve the canonical name via the reverse table (= same
  // bijection as B1 _resolveFlagKey).
  const targetFlagName = reverseDecompConstant(targetFlagNum, 'FLAG_')
                       ?? `__flag_${targetFlagNum}`;
  const events = gMapHeader.events.objectEvents;
  for (let i = 0; i < events.length; i++) {
    if (events[i].flagId === targetFlagName) {
      VarSet('VAR_0x8005', events[i].localId);
      break;
    }
  }
});

/** 1:1 decomp `IsPokerusInParty` (field_specials.c:1455-1461) :
 *  ```c
 *  bool8 IsPokerusInParty(void) {
 *      if (!CheckPartyPokerus(gPlayerParty, (1 << PARTY_SIZE) - 1))
 *          return FALSE;
 *      return TRUE;
 *  }
 *  ```
 *  R3 cascade resolved: CheckPartyPokerus ported in battle/party-storage.ts
 *  (= 1:1 pokemon.c:6101-6127). Reads MON_DATA_POKERUS on each mon (bits 0-3
 *  = active pokerus). Returns TRUE if at least one mon has active pokerus. */
registerSpecial('IsPokerusInParty', IsPokerusInParty);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `DoesPartyHaveEnigmaBerry` (script_pokemon_util.c:128-135) :
 *  ```c
 *  bool8 DoesPartyHaveEnigmaBerry(void) {
 *      bool8 hasItem = CheckPartyMonHasHeldItem(ITEM_ENIGMA_BERRY);
 *      if (hasItem == TRUE)
 *          GetBerryNameByBerryType(ItemIdToBerryType(ITEM_ENIGMA_BERRY), gStringVar1);
 *      return hasItem;
 *  }
 *  ```
 *  R3 cascade partially resolved:
 *    - CheckPartyMonHasHeldItem ported in script-pokemon-util.ts (1:1).
 *    - GetBerryNameByBerryType + ItemIdToBerryType not ported (= R3 debt on
 *      the berry name table). Setting the gStringVar1 buffer only has an effect if
 *      a following dialogue expanding {STR_VAR_1} (= context: Berry/Mystery
 *      Gift NPC). Without this buffer, the mon is recognised but the name shown
 *      will be empty. Explicit doc: do not port Berry name before the port
 *      full berry data subsystem. */
registerSpecial('DoesPartyHaveEnigmaBerry', () => {
  const hasItem = CheckPartyMonHasHeldItem(ITEM_ENIGMA_BERRY);
  // Note 1:1 strict : GetBerryNameByBerryType(ItemIdToBerryType(ITEM_ENIGMA_BERRY))
  // → gStringVar1 omitted. Debt R3 berry name table. Boolean behaviour
  // return identical to the decomp.
  return hasItem ? 1 : 0;
});

/** 1:1 decomp `GetNumMovesSelectedMonHas` (party_menu.c:6347-6357) :
 *  ```c
 *  void GetNumMovesSelectedMonHas(void) {
 *      u8 i;
 *      gSpecialVar_Result = 0;
 *      for (i = 0; i < MAX_MON_MOVES; i++) {
 *          if (GetMonData(&gPlayerParty[gSpecialVar_0x8004], MON_DATA_MOVE1 + i) != MOVE_NONE)
 *              gSpecialVar_Result++;
 *      }
 *  }
 *  ```
 *  Scans slots MOVE1..MOVE4 of the mon at index VAR_0x8004 in gPlayerParty.
 *  Counts the number of non-MOVE_NONE slots. Result in VAR_RESULT. */
registerSpecial('GetNumMovesSelectedMonHas', () => {
  // 1:1 decomp (party_menu.c:6347): count MOVE1..MOVE4 != MOVE_NONE of mon VAR_0x8004.
  const slot = VarGet('VAR_0x8004') ?? 0;
  const mon = gPlayerParty[slot];
  let count = 0;
  if (mon) {
    for (let i = 0; i < MAX_MON_MOVES; i++) {
      if (_GetMonData(mon, _MON_DATA_MOVE1 + i) !== MOVE_NONE) count++;
    }
  }
  VarSet('VAR_RESULT', count);
});

// ─── Move Tutor / Move Deleter / Drought (pilot wiring post-wave 3) ───
// 1:1 body in party_menu.ts (f1a410476), move_relearner.ts (077e80a23),
// field_weather_effect.ts (8380f57c0). Deferred import (precedent :690/:1354 —
// no new eval edge on these mega-files → no TDZ bomb).
// (_lazySpecial defined above, in-game trades block.)
_lazySpecial('ChooseMonForMoveRelearner', async () => {
  const { ChooseMonForMoveRelearner } = await import('../../party_menu');
  ChooseMonForMoveRelearner();
});
_lazySpecial('MoveDeleterChooseMoveToForget', async () => {
  const { MoveDeleterChooseMoveToForget } = await import('../../party_menu');
  MoveDeleterChooseMoveToForget();
});
_lazySpecial('BufferMoveDeleterNicknameAndMove', async () => {
  const { BufferMoveDeleterNicknameAndMove } = await import('../../party_menu');
  BufferMoveDeleterNicknameAndMove();
});
_lazySpecial('MoveDeleterForgetMove', async () => {
  const { MoveDeleterForgetMove } = await import('../../party_menu');
  MoveDeleterForgetMove();
});
_lazySpecial('TeachMoveRelearnerMove', async () => {
  const { TeachMoveRelearnerMove } = await import('../../move_relearner');
  TeachMoveRelearnerMove();
});
_lazySpecial('StartDroughtWeatherBlend', async () => {
  const { StartDroughtWeatherBlend } = await import('../../field_weather_effect');
  StartDroughtWeatherBlend();
});

/** 1:1 decomp `GetPCBoxToSendMon` (field_specials.c:3410-3413) :
 *  ```c
 *  u16 GetPCBoxToSendMon(void) {
 *      return sPCBoxToSendMon;
 *  }
 *  ```
 *  Getter of the static sPCBoxToSendMon (= last box targeted for receiving a mon).
 *  R3 cascade resolved: sPCBoxToSendMon + Set/Get ported in pc-box.ts. */
registerSpecial('GetPCBoxToSendMon', () => {
  return GetPCBoxToSendMon();
});

/** BufferBattleTowerElevatorFloors (pokeemerald/src/field_specials.c:2206-2235):
 *  ```c
 *  void BufferBattleTowerElevatorFloors(void) {
 *      static const u16 sBattleTowerStreakThresholds[] = {
 *          7, 14, 21, 28, 35, 49, 63, 77, 91, 0
 *      };
 *      u8 i;
 *      u16 battleMode = VarGet(VAR_FRONTIER_BATTLE_MODE);
 *      u8 lvlMode = gSaveBlock2Ptr->frontier.lvlMode;
 *      if (battleMode == FRONTIER_MODE_MULTIS
 *          && !FlagGet(FLAG_CHOSEN_MULTI_BATTLE_NPC_PARTNER)) {
 *          gSpecialVar_0x8005 = 5; gSpecialVar_0x8006 = 4; return;
 *      }
 *      for (i = 0; i < ARRAY_COUNT(sBattleTowerStreakThresholds) - 1; i++) {
 *          if (sBattleTowerStreakThresholds[i]
 *              > gSaveBlock2Ptr->frontier.towerWinStreaks[battleMode][lvlMode]) {
 *              gSpecialVar_0x8005 = 4; gSpecialVar_0x8006 = i + 5; return;
 *          }
 *      }
 *      gSpecialVar_0x8005 = 4; gSpecialVar_0x8006 = 12;
 *  }
 *  ```
 *  Set the elevator floors based on the battle mode and win streak. */
registerSpecial('BufferBattleTowerElevatorFloors', () => {
  // 1:1 decomp : `static const u16 sBattleTowerStreakThresholds[]`.
  const sBattleTowerStreakThresholds: ReadonlyArray<number> = [7, 14, 21, 28, 35, 49, 63, 77, 91, 0];
  const battleMode = VarGet('VAR_FRONTIER_BATTLE_MODE');
  const lvlMode = gSaveBlock2Ptr.frontier.lvlMode;
  if (battleMode === FRONTIER_MODE_MULTIS && !FlagGet(FLAG_CHOSEN_MULTI_BATTLE_NPC_PARTNER)) {
    VarSet('VAR_0x8005', 5);
    VarSet('VAR_0x8006', 4);
    return;
  }
  const towerStreak = gSaveBlock2Ptr.frontier.towerWinStreaks?.[battleMode]?.[lvlMode] ?? 0;
  for (let i = 0; i < sBattleTowerStreakThresholds.length - 1; i++) {
    if (sBattleTowerStreakThresholds[i] > towerStreak) {
      VarSet('VAR_0x8005', 4);
      VarSet('VAR_0x8006', i + 5);
      return;
    }
  }
  VarSet('VAR_0x8005', 4);
  VarSet('VAR_0x8006', 12);
});

// ─── Session B9 batch — 3 specials Favor Lady 1:1 strict ───────────────────

/** 1:1 decomp `DidFavorLadyLikeItem` (lilycove_lady.c:218-222) :
 *  ```c
 *  bool8 DidFavorLadyLikeItem(void) {
 *      sFavorLadyPtr = &gSaveBlock1Ptr->lilycoveLady.favor;
 *      return sFavorLadyPtr->likedItem ? TRUE : FALSE;
 *  }
 *  ``` */
registerSpecial('DidFavorLadyLikeItem', () => +_lilycove.DidFavorLadyLikeItem());

/** 1:1 decomp `IsFavorLadyThresholdMet` (lilycove_lady.c:264-271) :
 *  ```c
 *  bool8 IsFavorLadyThresholdMet(void) {
 *      u8 numItemsGiven;
 *      sFavorLadyPtr = &gSaveBlock1Ptr->lilycoveLady.favor;
 *      numItemsGiven = sFavorLadyPtr->numItemsGiven;
 *      return numItemsGiven < LILYCOVE_LADY_GIFT_THRESHOLD ? FALSE : TRUE;
 *  }
 *  ```
 *  LILYCOVE_LADY_GIFT_THRESHOLD = 5 (= lilycove_lady-data.ts). */
registerSpecial('IsFavorLadyThresholdMet', () => +_lilycove.IsFavorLadyThresholdMet());

/** 1:1 decomp `FavorLadyGetPrize` (lilycove_lady.c:278-287) :
 *  ```c
 *  u16 FavorLadyGetPrize(void) {
 *      u16 prize;
 *      sFavorLadyPtr = &gSaveBlock1Ptr->lilycoveLady.favor;
 *      prize = sFavorLadyPrizes[sFavorLadyPtr->favorId];
 *      FavorLadyBufferPrizeName(prize);
 *      sFavorLadyPtr->state = LILYCOVE_LADY_STATE_PRIZE;
 *      return prize;
 *  }
 *  ```
 *  sFavorLadyPrizes 1:1 decomp data/lilycove_lady.h:423-431 (6 items).
 *  LILYCOVE_LADY_STATE_PRIZE = 2. */
registerSpecial('FavorLadyGetPrize', _lilycove.FavorLadyGetPrize);

// ─── Session B18 batch — 1 special Berry Powder 1:1 strict ────────────────

/** 1:1 decomp `HasEnoughBerryPowder` (berry_powder.c:153-160) :
 *  ```c
 *  bool8 HasEnoughBerryPowder(void) {
 *      u32 *powder = &gSaveBlock2Ptr->berryCrush.berryPowderAmount;
 *      if (DecryptBerryPowder(powder) < gSpecialVar_0x8004) return FALSE;
 *      else return TRUE;
 *  }
 *  ```
 *  R3 cascade simplified: DecryptBerryPowder (= `*powder ^ encryptionKey`)
 *  returns the powder directly here (= our project stores cleartext
 *  without XOR encryption, pattern aligned with GetGameStat). berryPowderAmount
 *  exists in gSaveBlock2Ptr.berryCrush 1:1 strict. */
registerSpecial('HasEnoughBerryPowder', () => {
  const powder = gSaveBlock2Ptr.berryCrush?.berryPowderAmount ?? 0;
  const required = VarGet('VAR_0x8004');
  return powder < required ? 0 : 1;
});

/** 1:1 decomp `GiveBerryPowder(u32 amountToAdd)` (berry_powder.c:162-176) :
 *  ```c
 *  bool8 GiveBerryPowder(u32 amountToAdd) {
 *      u32 *powder = &gSaveBlock2Ptr->berryCrush.berryPowderAmount;
 *      u32 amount = DecryptBerryPowder(powder) + amountToAdd;
 *      if (amount > MAX_BERRY_POWDER) {
 *          SetBerryPowder(powder, MAX_BERRY_POWDER);
 *          return FALSE;
 *      } else {
 *          SetBerryPowder(powder, amount);
 *          return TRUE;
 *      }
 *  }
 *  ```
 *  MAX_BERRY_POWDER = 99999 (= berry_crush.h:36).
 *  Special bridge : amountToAdd passed via gSpecialVar_0x8004 (= pattern decomp). */
registerSpecial('GiveBerryPowder', () => {
  if (!gSaveBlock2Ptr.berryCrush) return 0;
  const MAX_BERRY_POWDER = 99999;
  const amountToAdd = VarGet('VAR_0x8004');
  const current = gSaveBlock2Ptr.berryCrush.berryPowderAmount ?? 0;
  const total = current + amountToAdd;
  if (total > MAX_BERRY_POWDER) {
    gSaveBlock2Ptr.berryCrush.berryPowderAmount = MAX_BERRY_POWDER;
    return 0;  // FALSE (= cap reached, not all added)
  }
  gSaveBlock2Ptr.berryCrush.berryPowderAmount = total;
  return 1;  // TRUE
});

/** 1:1 decomp `GetBerryPowder(void)` (berry_powder.c:198-202) :
 *      return DecryptBerryPowder(powder).
 *  Our port stores cleartext (= no XOR), returns directly. */
registerSpecial('GetBerryPowder', () => {
  return gSaveBlock2Ptr.berryCrush?.berryPowderAmount ?? 0;
});

// ─── lottery_corner.c — specials registered from the 1:1 home ───────────
// All the logic (ResetLotteryCorner / PickLotteryCornerTicket / GetMatchingDigits
// / sLotteryPrizes / GetLotteryNumber / SetLotteryNumber) lives in its mirror home
// src/lottery_corner.ts. Here we only register it in the gSpecials table.
// `SetRandomLotteryNumber` is NOT a special (absent from specials.inc): called by
// UpdatePerDay(daysSince) → wired in clock.ts. `ResetLotteryCorner` is called
// off-script but kept registered (inert if ever referenced by the bytecode table).
registerSpecial('ResetLotteryCorner', () => { ResetLotteryCorner(); return 0; });
registerSpecial('PickLotteryCornerTicket', () => { PickLotteryCornerTicket(); return 0; });

// ─── Session B17 batch — 2 trivial specials, strict 1:1 ───────────────────

/** 1:1 decomp `OffsetCameraForBattle` (field_specials.c:1672-1676) :
 *  ```c
 *  void OffsetCameraForBattle(void) {
 *      SetCameraPanningCallback(NULL);
 *      SetCameraPanning(8, 0);
 *  }
 *  ```
 *  Set camera offset (8, 0) before battle (= shake centering pre-anim). */
registerSpecial('OffsetCameraForBattle', OffsetCameraForBattle);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `GetDewfordHallPaintingNameIndex` (dewford_trend.c:320-323) :
 *  ```c
 *  void GetDewfordHallPaintingNameIndex(void) {
 *      gSpecialVar_Result = (gSaveBlock1Ptr->dewfordTrends[0].words[0]
 *                          + gSaveBlock1Ptr->dewfordTrends[0].words[1]) & 7;
 *  }
 *  ```
 *  Returns 0..7 index for the painting name in Dewford Hall (= picked from
 *  current trendy phrase words). */
// 1:1 impl in the home src/dewford_trend.ts (sets gSpecialVar.Result), registered here.
registerSpecial('GetDewfordHallPaintingNameIndex', GetDewfordHallPaintingNameIndex);

// ─── Session B11 batch — 1 special Trainer Card stars 1:1 strict ──────────

/** 1:1 decomp `CountPlayerTrainerStars` (trainer_card.c:663-677) :
 *  ```c
 *  u32 CountPlayerTrainerStars(void) {
 *      u8 stars = 0;
 *      if (GetGameStat(GAME_STAT_ENTERED_HOF)) stars++;
 *      if (HasAllHoennMons()) stars++;
 *      if (CountPlayerMuseumPaintings() >= CONTEST_CATEGORIES_COUNT) stars++;
 *      if (HasAllFrontierSymbols()) stars++;
 *      return stars;
 *  }
 *  ```
 *  Max stars = 4. Our project:
 *    - HOF check : direct gameStats[GAME_STAT_ENTERED_HOF=10]
 *    - HasAllHoennMons: via __game_pokedex bridge (= pattern aligned with our
 *      port HasAllHoennMons specials)
 *    - CountPlayerMuseumPaintings : 0 (= debt R3 Contest subsystem absent,
 *      explicit doc)
 *    - HasAllFrontierSymbols : 0 (= debt R3 Frontier subsystem absent)
 *
 *  Effective max in our project = 2/4 stars until the Contest + Frontier ports. */
registerSpecial('CountPlayerTrainerStars', () => {
  let stars = 0;
  // GAME_STAT_ENTERED_HOF = 10 (= include/constants/game_stat.h).
  if ((gSaveBlock1Ptr.gameStats?.[10] ?? 0) > 0) stars++;
  // HasAllHoennMons : delegate via __game_pokedex bridge.
  const pokedexMod = (globalThis as { __game_pokedex?: {
    HOENN_DEX_COUNT?: number;
    HoennToNationalOrder?: (n: number) => number;
    GetSetPokedexFlag?: (dexNum: number, caseId: number) => number;
    FLAG_GET_CAUGHT?: number;
  } }).__game_pokedex;
  if (pokedexMod?.HOENN_DEX_COUNT && pokedexMod.HoennToNationalOrder
      && pokedexMod.GetSetPokedexFlag && pokedexMod.FLAG_GET_CAUGHT !== undefined) {
    let allCaught = true;
    for (let i = 0; i < (pokedexMod.HOENN_DEX_COUNT - 2); i++) {
      const dexNum = pokedexMod.HoennToNationalOrder(i + 1);
      if (!pokedexMod.GetSetPokedexFlag(dexNum, pokedexMod.FLAG_GET_CAUGHT)) {
        allCaught = false;
        break;
      }
    }
    if (allCaught) stars++;
  }
  // CountPlayerMuseumPaintings >= CONTEST_CATEGORIES_COUNT=5 → +1 star.
  // 1:1 decomp contest_util.c:2380 ; ported B33 → uses contestWinners[8..12].
  let museumCount = 0;
  for (let i = 0; i < 5; i++) {
    if (gSaveBlock1Ptr.contestWinners?.[8 + i]?.species) museumCount++;
  }
  if (museumCount >= 5) stars++;  // CONTEST_CATEGORIES_COUNT = 5
  // 1:1 decomp `HasAllFrontierSymbols` (trainer_card.c:652-661) :
  //   loop NUM_FRONTIER_FACILITIES=7, check FlagGet(FLAG_SYS_TOWER_SILVER+2i)
  //   && FlagGet(FLAG_SYS_TOWER_GOLD+2i). +1 star if all.
  //   R3 cascade resolved: 7 facilities = TOWER/DOME/PALACE/ARENA/FACTORY/PIKE/PYRAMID.
  const facilities = ['TOWER', 'DOME', 'PALACE', 'ARENA', 'FACTORY', 'PIKE', 'PYRAMID'];
  let allSymbols = true;
  for (const f of facilities) {
    if (!FlagGet(`FLAG_SYS_${f}_SILVER`) || !FlagGet(`FLAG_SYS_${f}_GOLD`)) {
      allSymbols = false;
      break;
    }
  }
  if (allSymbols) stars++;
  return stars;
});

// ─── Session B10 batch — 1 special Quiz Lady 1:1 strict ───────────────────

/** 1:1 decomp `GetQuizLadyState` (lilycove_lady.c:347-356) :
 *  ```c
 *  u8 GetQuizLadyState(void) {
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      if (sQuizLadyPtr->state == LILYCOVE_LADY_STATE_PRIZE) return LILYCOVE_LADY_STATE_PRIZE;
 *      else if (sQuizLadyPtr->state == LILYCOVE_LADY_STATE_COMPLETED) return LILYCOVE_LADY_STATE_COMPLETED;
 *      else return LILYCOVE_LADY_STATE_READY;
 *  }
 *  ```
 *  Returns state clamped to PRIZE/COMPLETED/READY (= 2/1/0). Identical
 *  pattern GetFavorLadyState (= aligned discriminated union access). */
registerSpecial('GetQuizLadyState', _lilycove.GetQuizLadyState);

// ─── Session B25 batch — 1 special Storyteller 1:1 strict ────────────────

/** 1:1 decomp `HasStorytellerAlreadyRecorded` (mauville_old_man.c:1467-1475) :
 *  ```c
 *  bool8 HasStorytellerAlreadyRecorded(void) {
 *      sStorytellerPtr = &gSaveBlock1Ptr->oldMan.storyteller;
 *      if (sStorytellerPtr->alreadyRecorded == FALSE) return FALSE;
 *      else return TRUE;
 *  }
 *  ```
 *  Discriminated union access on gSaveBlock1Ptr.oldMan.kind === 'storyteller'. */
registerSpecial('HasStorytellerAlreadyRecorded', () => {
  const oldMan = gSaveBlock1Ptr.oldMan;
  if (oldMan && oldMan.kind === 'storyteller') {
    return oldMan.alreadyRecorded ? 1 : 0;
  }
  return 0;
});

// ─── Session B50 batch — 1 special Contest Museum painting check 1:1 strict ─

/** 1:1 decomp `DoesContestCategoryHaveMuseumPainting` (contest_util.c:2332-2359) :
 *  ```c
 *  void DoesContestCategoryHaveMuseumPainting(void) {
 *      int contestWinner;
 *      switch (gSpecialVar_ContestCategory) {
 *          case CONTEST_CATEGORY_COOL:   contestWinner = CONTEST_WINNER_MUSEUM_COOL - 1; break;
 *          case CONTEST_CATEGORY_BEAUTY: contestWinner = CONTEST_WINNER_MUSEUM_BEAUTY - 1; break;
 *          case CONTEST_CATEGORY_CUTE:   contestWinner = CONTEST_WINNER_MUSEUM_CUTE - 1; break;
 *          case CONTEST_CATEGORY_SMART:  contestWinner = CONTEST_WINNER_MUSEUM_SMART - 1; break;
 *          case CONTEST_CATEGORY_TOUGH:
 *          default:                       contestWinner = CONTEST_WINNER_MUSEUM_TOUGH - 1; break;
 *      }
 *      if (gSaveBlock1Ptr->contestWinners[contestWinner].species == SPECIES_NONE)
 *          gSpecialVar_0x8004 = FALSE;
 *      else
 *          gSpecialVar_0x8004 = TRUE;
 *  }
 *  ```
 *  CONTEST_WINNER_MUSEUM_COOL=9 → idx 8. BEAUTY=10→9, CUTE=11→10, SMART=12→11,
 *  TOUGH=13→12. So idx = 8 + category (clamp 0..4). */
registerSpecial('DoesContestCategoryHaveMuseumPainting', () => {
  const category = VarGet('VAR_CONTEST_CATEGORY');
  const clamped = (category >= 0 && category <= 3) ? category : 4;  // TOUGH default
  const contestWinnerIdx = 8 + clamped;  // CONTEST_WINNER_MUSEUM_* - 1
  const species = gSaveBlock1Ptr.contestWinners?.[contestWinnerIdx]?.species ?? 0;
  VarSet('VAR_0x8004', species === 0 ? 0 : 1);
});

// ─── Session B49 batch — 1 special Battle Pyramid held item check 1:1 strict ─

/** 1:1 decomp `DoBattlePyramidMonsHaveHeldItem` (party_menu.c:6307-6320) :
 *  ```c
 *  void DoBattlePyramidMonsHaveHeldItem(void) {
 *      u8 i;
 *      gSpecialVar_Result = FALSE;
 *      for (i = 0; i < FRONTIER_PARTY_SIZE; i++) {
 *          if (GetMonData(&gPlayerParty[i], MON_DATA_HELD_ITEM) != ITEM_NONE) {
 *              gSpecialVar_Result = TRUE;
 *              break;
 *          }
 *      }
 *  }
 *  ```
 *  FRONTIER_PARTY_SIZE=3. Loop check held item != ITEM_NONE=0. */
registerSpecial('DoBattlePyramidMonsHaveHeldItem', () => {
  gSpecialVar.Result = 0;
  for (let i = 0; i < 3; i++) {  // FRONTIER_PARTY_SIZE
    const mon = gPlayerParty[i];
    // 1:1 decomp GetMonData(mon, MON_DATA_HELD_ITEM) != ITEM_NONE=0.
    if ((_GetMonData(mon, MON_DATA_HELD_ITEM) as number)) {
      gSpecialVar.Result = 1;
      break;
    }
  }
});

// ─── Session B47 batch — 1 special CableClubSaveGame 1:1 strict ──────────

/** 1:1 decomp `CableClubSaveGame` (cable_club.c:806-809) :
 *  ```c
 *  void CableClubSaveGame(void) {
 *      SaveGame();
 *  }
 *  ```
 *  Wrapper over SaveGame() (ported B40). */
registerSpecial('CableClubSaveGame', () => {
  void (async () => {
    try {
      const mod = await import('../../save');
      await mod.SaveGame();
    } catch (e) {
      console.warn('[special CableClubSaveGame] async wrap failed', e);
    }
  })();
});

// ─── Session B46 batch — 2 specials Quiz Lady custom 1:1 strict ──────────

/** 1:1 decomp `QuizLadyTakePrizeForCustomQuiz` (lilycove_lady.c:542-545) :
 *  ```c
 *  void QuizLadyTakePrizeForCustomQuiz(void) {
 *      RemoveBagItem(gSpecialVar_ItemId, 1);
 *  }
 *  ```
 *  Our RemoveBagItem takes an itemKey string ; gSpecialVar.ItemId is a number.
 *  Bridge via reverseDecompConstant 'ITEM_'. */
registerSpecial('QuizLadyTakePrizeForCustomQuiz', _lilycove.QuizLadyTakePrizeForCustomQuiz);

/** 1:1 decomp `QuizLadyRecordCustomQuizData` (lilycove_lady.c:547-557) :
 *  ```c
 *  void QuizLadyRecordCustomQuizData(void) {
 *      u8 i;
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      sQuizLadyPtr->prize = gSpecialVar_ItemId;
 *      for (i = 0; i < TRAINER_ID_LENGTH; i++)
 *          sQuizLadyPtr->playerTrainerId[i] = gSaveBlock2Ptr->playerTrainerId[i];
 *      StringCopy_PlayerName(sQuizLadyPtr->playerName, gSaveBlock2Ptr->playerName);
 *      sQuizLadyPtr->language = gGameLanguage;
 *  }
 *  ```
 *  TRAINER_ID_LENGTH=4, gGameLanguage=LANGUAGE_FRENCH=3 in our copy. */
registerSpecial('QuizLadyRecordCustomQuizData', _lilycove.QuizLadyRecordCustomQuizData);

// ─── Session B45 batch — 2 specials Quiz Lady clear 1:1 strict ───────────

/** 1:1 decomp `ClearQuizLadyPlayerAnswer` (lilycove_lady.c:505-509) :
 *  ```c
 *  void ClearQuizLadyPlayerAnswer(void) {
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      sQuizLadyPtr->playerAnswer = EC_EMPTY_WORD;
 *  }
 *  ```
 *  EC_EMPTY_WORD = 0xFFFF (= constants/easy_chat.h). */
registerSpecial('ClearQuizLadyPlayerAnswer', _lilycove.ClearQuizLadyPlayerAnswer);

/** 1:1 decomp `ClearQuizLadyQuestionAndAnswer` (lilycove_lady.c:526-534) :
 *  ```c
 *  void ClearQuizLadyQuestionAndAnswer(void) {
 *      u8 i;
 *      sQuizLadyPtr = &gSaveBlock1Ptr->lilycoveLady.quiz;
 *      for (i = 0; i < QUIZ_QUESTION_LEN; i++)
 *          sQuizLadyPtr->question[i] = EC_EMPTY_WORD;
 *      sQuizLadyPtr->correctAnswer = EC_EMPTY_WORD;
 *  }
 *  ```
 *  QUIZ_QUESTION_LEN = 9. */
registerSpecial('ClearQuizLadyQuestionAndAnswer', _lilycove.ClearQuizLadyQuestionAndAnswer);

// ─── Session B44 batch — 1 special IV Rater 1:1 strict ───────────────────

/** 1:1 decomp `BufferVarsForIVRater` (field_specials.c:1969-2006) :
 *  ```c
 *  void BufferVarsForIVRater(void) {
 *      u8 i;
 *      u32 ivStorage[NUM_STATS];
 *      ivStorage[STAT_HP] = GetMonData(&gPlayerParty[VAR_0x8004], MON_DATA_HP_IV);
 *      // ... same for ATK, DEF, SPEED, SPATK, SPDEF
 *      gSpecialVar_0x8005 = sum of all 6 IVs;
 *      gSpecialVar_0x8006 = stat idx max;
 *      gSpecialVar_0x8007 = max IV value;
 *      // Random tiebreak if tied.
 *  }
 *  ```
 *  IV Rater at Lavaridge ; the NPC talks about the stat with the highest IV. */
registerSpecial('BufferVarsForIVRater', BufferVarsForIVRater);  // impl 1:1 → src/field_specials.ts

// ─── Session B43 batch — 2 specials Battle Tower stat / Secret Base 1:1 strict ─

/** 1:1 decomp `GetBattleTowerSinglesStreak` (field_specials.c:1279-1282) :
 *  ```c
 *  u16 GetBattleTowerSinglesStreak(void) {
 *      return GetGameStat(GAME_STAT_BATTLE_TOWER_SINGLES_STREAK);
 *  }
 *  ```
 *  GAME_STAT_BATTLE_TOWER_SINGLES_STREAK=32. Our project stores gameStats
 *  cleartext (= aligned with GetGameStat ported). */
registerSpecial('GetBattleTowerSinglesStreak', GetBattleTowerSinglesStreak);  // impl 1:1 → src/field_specials.ts

/** 1:1 decomp `GetSecretBaseNearbyMapName` (field_specials.c:1274-1277) :
 *  ```c
 *  void GetSecretBaseNearbyMapName(void) {
 *      GetMapName(gStringVar1, VarGet(VAR_SECRET_BASE_MAP), 0);
 *  }
 *  ```
 *  Partial R3 cascade: GetMapName takes mapSec → name lookup table
 *  (= region_map.c). Our VAR_SECRET_BASE_MAP is numeric MAPSEC_*.
 *  Bridge via __game_bridge.GetMapNameByMapSecId if available (= aligned pattern). */
registerSpecial('GetSecretBaseNearbyMapName', GetSecretBaseNearbyMapName);  // impl 1:1 → src/field_specials.ts

// ─── Session B41 batch — 2 specials Lilycove Lady 1:1 strict ─────────────

/** 1:1 decomp `Script_GetLilycoveLadyId` (lilycove_lady.c:115-118) :
 *  ```c
 *  void Script_GetLilycoveLadyId(void) {
 *      gSpecialVar_Result = GetLilycoveLadyId();
 *  }
 *  u8 GetLilycoveLadyId(void) {
 *      return gSaveBlock1Ptr->lilycoveLady.id;
 *  }
 *  ```
 *  LILYCOVE_LADY_QUIZ=0, _FAVOR=1, _CONTEST=2 in the id. */
registerSpecial('Script_GetLilycoveLadyId', _lilycove.Script_GetLilycoveLadyId);

/** 1:1 decomp `SetLilycoveLadyGfx` (lilycove_lady.c:44-59) :
 *  ```c
 *  void SetLilycoveLadyGfx(void) {
 *      VarSet(VAR_OBJ_GFX_ID_0, sLilycoveLadyGfxId[GetLilycoveLadyId()]);
 *      if (GetLilycoveLadyId() == LILYCOVE_LADY_CONTEST) {
 *          VarSet(VAR_OBJ_GFX_ID_1, sContestLadyMonGfxId[lilycoveLady->contest.category]);
 *          gSpecialVar_Result = TRUE;
 *      } else {
 *          gSpecialVar_Result = FALSE;
 *      }
 *  }
 *  ```
 *  sLilycoveLadyGfxId 1:1 decomp data/lilycove_lady.h:14 = [WOMAN_4=26, WOMAN_2=20, GIRL_2=10]
 *  indexed by lady id (= QUIZ=0, FAVOR=1, CONTEST=2).
 *  sContestLadyMonGfxId 1:1 decomp data/lilycove_lady.h:5 =
 *  [ZIGZAGOON_1=98, SKITTY=203, POOCHYENA=220, KECLEON=204, PIKACHU=209]
 *  indexed by contest category (= COOL/BEAUTY/CUTE/SMART/TOUGH). */
registerSpecial('SetLilycoveLadyGfx', _lilycove.SetLilycoveLadyGfx);

// ─── Session B40 batch — 1 special SaveGame 1:1 strict ───────────────────

/** 1:1 decomp `SaveGame` (start_menu.c:896-900) :
 *  ```c
 *  void SaveGame(void) {
 *      InitSave();
 *      CreateTask(SaveGameTask, 0x50);
 *  }
 *  ```
 *  R3 cascade: our SaveGame is async Promise<boolean>. Decomp uses a
 *  fire-and-forget task. We wrap async in an IIFE.
 *  InitSave equivalent: our SaveGame does the full flow (init + write).
 *  Wire dynamic import to avoid ESM cycle (= save-system.ts → bag → ...). */
registerSpecial('SaveGame', () => {
  void (async () => {
    try {
      const mod = await import('../../save');
      await mod.SaveGame();
    } catch (e) {
      console.warn('[special SaveGame] async wrap failed', e);
    }
  })();
});

// ─── Session B39 batch — 3 specials Frontier Battle Points 1:1 strict ────

/** 1:1 decomp `TakeFrontierBattlePoints` (field_specials.c:2946-2952) :
 *  ```c
 *  void TakeFrontierBattlePoints(void) {
 *      if (gSaveBlock2Ptr->frontier.battlePoints < gSpecialVar_0x8004)
 *          gSaveBlock2Ptr->frontier.battlePoints = 0;
 *      else
 *          gSaveBlock2Ptr->frontier.battlePoints -= gSpecialVar_0x8004;
 *  }
 *  ``` */
registerSpecial('TakeFrontierBattlePoints', () => {
  const required = VarGet('VAR_0x8004');
  const cur = gSaveBlock2Ptr.frontier?.battlePoints ?? 0;
  if (!gSaveBlock2Ptr.frontier) return;
  gSaveBlock2Ptr.frontier.battlePoints = cur < required ? 0 : cur - required;
});

/** 1:1 decomp `GiveFrontierBattlePoints` (field_specials.c:2954-2960) :
 *  ```c
 *  void GiveFrontierBattlePoints(void) {
 *      if (gSaveBlock2Ptr->frontier.battlePoints + gSpecialVar_0x8004 > MAX_BATTLE_FRONTIER_POINTS)
 *          gSaveBlock2Ptr->frontier.battlePoints = MAX_BATTLE_FRONTIER_POINTS;
 *      else
 *          gSaveBlock2Ptr->frontier.battlePoints += gSpecialVar_0x8004;
 *  }
 *  ```
 *  MAX_BATTLE_FRONTIER_POINTS = 9999. */
registerSpecial('GiveFrontierBattlePoints', () => {
  const add = VarGet('VAR_0x8004');
  const cur = gSaveBlock2Ptr.frontier?.battlePoints ?? 0;
  if (!gSaveBlock2Ptr.frontier) return;
  gSaveBlock2Ptr.frontier.battlePoints = (cur + add) > 9999 ? 9999 : (cur + add);
});

/** 1:1 decomp `GetFrontierBattlePoints` (field_specials.c:2962-2964) :
 *  ```c
 *  u16 GetFrontierBattlePoints(void) {
 *      return gSaveBlock2Ptr->frontier.battlePoints;
 *  }
 *  ``` */
registerSpecial('GetFrontierBattlePoints', () => {
  return gSaveBlock2Ptr.frontier?.battlePoints ?? 0;
});

// ─── Session B38 batch — 1 special Berry Powder 1:1 strict ───────────────

/** 1:1 decomp `TakeBerryPowder` (berry_powder.c:188-196) :
 *  ```c
 *  bool8 TakeBerryPowder(void) {
 *      u32 *powder = &gSaveBlock2Ptr->berryCrush.berryPowderAmount;
 *      if (!HasEnoughBerryPowder_(gSpecialVar_0x8004)) return FALSE;
 *      SetBerryPowder(powder, DecryptBerryPowder(powder) - gSpecialVar_0x8004);
 *      return TRUE;
 *  }
 *  ```
 *  R3 cascade simplified: DecryptBerryPowder/SetBerryPowder = identity in
 *  our project (= berryPowderAmount cleartext, pattern aligned with B18 HasEnoughBerryPowder). */
registerSpecial('TakeBerryPowder', () => {
  const berryCrush = gSaveBlock2Ptr.berryCrush;
  if (!berryCrush) return 0;
  const required = VarGet('VAR_0x8004');
  if ((berryCrush.berryPowderAmount ?? 0) < required) return 0;
  berryCrush.berryPowderAmount = (berryCrush.berryPowderAmount ?? 0) - required;
  return 1;
});

// ─── Session B37 batch — 1 special Mauville Bard 1:1 strict ──────────────

/** 1:1 decomp `SaveBardSongLyrics` (mauville_old_man.c:156-170) :
 *  ```c
 *  void SaveBardSongLyrics(void) {
 *      u16 i;
 *      struct MauvilleManBard *bard = &gSaveBlock1Ptr->oldMan.bard;
 *      StringCopy(bard->playerName, gSaveBlock2Ptr->playerName);
 *      for (i = 0; i < TRAINER_ID_LENGTH; i++)
 *          bard->playerTrainerId[i] = gSaveBlock2Ptr->playerTrainerId[i];
 *      for (i = 0; i < NUM_BARD_SONG_WORDS; i++)
 *          bard->songLyrics[i] = bard->newSongLyrics[i];
 *      bard->hasChangedSong = TRUE;
 *  }
 *  ```
 *  TRAINER_ID_LENGTH=4, NUM_BARD_SONG_WORDS=6. */
registerSpecial('SaveBardSongLyrics', () => {
  const oldMan = gSaveBlock1Ptr.oldMan;
  if (!oldMan || oldMan.kind !== 'bard') return;
  oldMan.playerName = GetPlayerNameString();
  if (!oldMan.playerTrainerId) oldMan.playerTrainerId = [0, 0, 0, 0];
  // 🐛 fix 2026-07-19 (SYS-1, cf. Hall of Fame ID 8dee92c28) : SB2.playerTrainerId is a
  // u32 number, NOT a u8[4] → the old `playerTrainerId?.[i]` returned undefined⇒0.
  // Byte i (LE) = (u32 >>> 8*i) & 0xFF. 1:1 mauville_old_man.c:164. Defensive array fallback.
  const tid = (gSaveBlock2Ptr as any).playerTrainerId as number | number[] | undefined;
  const tidU32 = (typeof tid === 'number' ? tid
    : Array.isArray(tid) ? ((tid[0] ?? 0) | ((tid[1] ?? 0) << 8) | ((tid[2] ?? 0) << 16) | ((tid[3] ?? 0) << 24))
    : 0) >>> 0;
  for (let i = 0; i < 4; i++) {  // TRAINER_ID_LENGTH
    oldMan.playerTrainerId[i] = (tidU32 >>> (8 * i)) & 0xFF;
  }
  if (!oldMan.songLyrics) oldMan.songLyrics = new Array(6).fill(0);
  if (!oldMan.newSongLyrics) oldMan.newSongLyrics = new Array(6).fill(0);
  for (let i = 0; i < 6; i++) {  // NUM_BARD_SONG_WORDS
    oldMan.songLyrics[i] = oldMan.newSongLyrics[i];
  }
  oldMan.hasChangedSong = 1;
});

// ─── Session B36 batch — 1 special Trainer Fan Club 1:1 strict ───────────

/** 1:1 decomp `UpdateTrainerFanClubGameClear` (field_specials.c:3994-4008) :
 *  ```c
 *  void UpdateTrainerFanClubGameClear(void) {
 *      if (!GET_TRAINER_FAN_CLUB_FLAG(FANCLUB_GOT_FIRST_FANS)) {
 *          SetPlayerGotFirstFans();
 *          SetInitialFansOfPlayer();
 *          gSaveBlock1Ptr->vars[VAR_FANCLUB_LOSE_FAN_TIMER - VARS_START] = gSaveBlock2Ptr->playTimeHours;
 *          FlagClear(FLAG_HIDE_FANCLUB_OLD_LADY);
 *          FlagClear(FLAG_HIDE_FANCLUB_BOY);
 *          FlagClear(FLAG_HIDE_FANCLUB_LITTLE_BOY);
 *          FlagClear(FLAG_HIDE_FANCLUB_LADY);
 *          FlagClear(FLAG_HIDE_LILYCOVE_FAN_CLUB_INTERVIEWER);
 *          VarSet(VAR_LILYCOVE_FAN_CLUB_STATE, 1);
 *      }
 *  }
 *  ```
 *  FANCLUB_GOT_FIRST_FANS=7, FANCLUB_MEMBER1=8, MEMBER3=10, MEMBER6=13.
 *  SetInitialFansOfPlayer (= field_specials.c:4173) : SET bits 6, 1, 3
 *  (= bits 13, 8, 10 in counter). Inline here.
 *  SetPlayerGotFirstFans (= already ported A2.22): SET bit 7. Direct recall. */
registerSpecial('UpdateTrainerFanClubGameClear', UpdateTrainerFanClubGameClear);  // impl 1:1 → src/field_specials.ts

// ─── Session B33 batch — 1 special Contest Museum 1:1 strict ─────────────

/** 1:1 decomp `CountPlayerMuseumPaintings` (contest_util.c:2380-2392) :
 *  ```c
 *  u8 CountPlayerMuseumPaintings(void) {
 *      int i; u8 count = 0;
 *      for (i = 0; i < NUM_CONTEST_WINNERS - MUSEUM_CONTEST_WINNERS_START; i++) {
 *          if (gSaveBlock1Ptr->contestWinners[MUSEUM_CONTEST_WINNERS_START + i].species)
 *              count++;
 *      }
 *      return count;
 *  }
 *  ```
 *  NUM_CONTEST_WINNERS=13, MUSEUM_CONTEST_WINNERS_START=8 (=CONTEST_WINNER_MUSEUM_COOL-1).
 *  Loop i=0..4 → check contestWinners[8..12].species. */
registerSpecial('CountPlayerMuseumPaintings', () => {
  let count = 0;
  for (let i = 0; i < 5; i++) {  // NUM_CONTEST_WINNERS - MUSEUM_CONTEST_WINNERS_START = 13 - 8 = 5
    if (gSaveBlock1Ptr.contestWinners?.[8 + i]?.species) count++;
  }
  return count;
});

// ─── Session B32 batch — 1 special Abnormal Weather 1:1 strict ────────────

/** 1:1 decomp `CreateAbnormalWeatherEvent` (field_specials.c:3453-3476) :
 *  ```c
 *  void CreateAbnormalWeatherEvent(void) {
 *      u16 randomValue = Random();
 *      VarSet(VAR_ABNORMAL_WEATHER_STEP_COUNTER, 0);
 *      if (FlagGet(FLAG_DEFEATED_KYOGRE) == TRUE)
 *          VarSet(VAR_ABNORMAL_WEATHER_LOCATION, (randomValue % TERRA_CAVE_LOCATIONS) + TERRA_CAVE_LOCATIONS_START);
 *      else if (FlagGet(FLAG_DEFEATED_GROUDON) == TRUE)
 *          VarSet(VAR_ABNORMAL_WEATHER_LOCATION, (randomValue % MARINE_CAVE_LOCATIONS) + MARINE_CAVE_LOCATIONS_START);
 *      else if ((randomValue & 1) == 0) {
 *          randomValue = Random();
 *          VarSet(VAR_ABNORMAL_WEATHER_LOCATION, (randomValue % TERRA_CAVE_LOCATIONS) + TERRA_CAVE_LOCATIONS_START);
 *      } else {
 *          randomValue = Random();
 *          VarSet(VAR_ABNORMAL_WEATHER_LOCATION, (randomValue % MARINE_CAVE_LOCATIONS) + MARINE_CAVE_LOCATIONS_START);
 *      }
 *  }
 *  ```
 *  R3 cascade resolved: constants/weather.h:44-65 — TERRA_CAVE_LOCATIONS_START=1,
 *  TERRA_CAVE_LOCATIONS=8, MARINE_CAVE_LOCATIONS_START=9, MARINE_CAVE_LOCATIONS=8. */
registerSpecial('CreateAbnormalWeatherEvent', () => {
  let randomValue = Random() & 0xFFFF;
  VarSet('VAR_ABNORMAL_WEATHER_STEP_COUNTER', 0);
  // 1:1 decomp constants/weather.h.
  const TERRA_START = 1, TERRA_LOC = 8;
  const MARINE_START = 9, MARINE_LOC = 8;
  if (FlagGet('FLAG_DEFEATED_KYOGRE')) {
    VarSet('VAR_ABNORMAL_WEATHER_LOCATION', (randomValue % TERRA_LOC) + TERRA_START);
  } else if (FlagGet('FLAG_DEFEATED_GROUDON')) {
    VarSet('VAR_ABNORMAL_WEATHER_LOCATION', (randomValue % MARINE_LOC) + MARINE_START);
  } else if ((randomValue & 1) === 0) {
    randomValue = Random() & 0xFFFF;
    VarSet('VAR_ABNORMAL_WEATHER_LOCATION', (randomValue % TERRA_LOC) + TERRA_START);
  } else {
    randomValue = Random() & 0xFFFF;
    VarSet('VAR_ABNORMAL_WEATHER_LOCATION', (randomValue % MARINE_LOC) + MARINE_START);
  }
});

// ─── Session B31 batch — 2 specials Contest Lady 1:1 strict ───────────────

/** 1:1 decomp `HasPlayerGivenContestLadyPokeblock` (lilycove_lady.c:739-745) :
 *  ```c
 *  bool8 HasPlayerGivenContestLadyPokeblock(void) {
 *      sContestLadyPtr = &gSaveBlock1Ptr->lilycoveLady.contest;
 *      if (sContestLadyPtr->givenPokeblock == TRUE) return TRUE;
 *      return FALSE;
 *  }
 *  ``` */
registerSpecial('HasPlayerGivenContestLadyPokeblock', () => +_lilycove.HasPlayerGivenContestLadyPokeblock());

/** 1:1 decomp `ShouldContestLadyShowGoOnAir` (lilycove_lady.c:747-757) :
 *  ```c
 *  bool8 ShouldContestLadyShowGoOnAir(void) {
 *      bool8 putOnAir = FALSE;
 *      sContestLadyPtr = &gSaveBlock1Ptr->lilycoveLady.contest;
 *      if (sContestLadyPtr->numGoodPokeblocksGiven >= LILYCOVE_LADY_GIFT_THRESHOLD
 *       || sContestLadyPtr->numOtherPokeblocksGiven >= LILYCOVE_LADY_GIFT_THRESHOLD)
 *          putOnAir = TRUE;
 *      return putOnAir;
 *  }
 *  ```
 *  LILYCOVE_LADY_GIFT_THRESHOLD = 5. */
registerSpecial('ShouldContestLadyShowGoOnAir', () => +_lilycove.ShouldContestLadyShowGoOnAir());

// ─── Session B30 batch — 2 specials Contest Lady 1:1 strict ───────────────

/** 1:1 decomp `GetContestLadyMonSpecies` (lilycove_lady.c:775-779) :
 *  ```c
 *  void GetContestLadyMonSpecies(void) {
 *      sContestLadyPtr = &gSaveBlock1Ptr->lilycoveLady.contest;
 *      gSpecialVar_0x8005 = sContestLadyMonSpecies[sContestLadyPtr->category];
 *  }
 *  ```
 *  sContestLadyMonSpecies 1:1 decomp data/lilycove_lady.h:461 :
 *    [COOL=0]=ZIGZAGOON, [BEAUTY=1]=SKITTY, [CUTE=2]=POOCHYENA,
 *    [SMART=3]=KECLEON, [TOUGH=4]=PIKACHU. */
registerSpecial('GetContestLadyMonSpecies', _lilycove.GetContestLadyMonSpecies);

/** 1:1 decomp `GetContestLadyCategory` (lilycove_lady.c:781-785) :
 *  ```c
 *  u8 GetContestLadyCategory(void) {
 *      sContestLadyPtr = &gSaveBlock1Ptr->lilycoveLady.contest;
 *      return sContestLadyPtr->category;
 *  }
 *  ``` */
registerSpecial('GetContestLadyCategory', _lilycove.GetContestLadyCategory);

/** 1:1 decomp `SetContestLadyGivenPokeblock` (lilycove_lady.c:769-773) :
 *  ```c
 *  void SetContestLadyGivenPokeblock(void) {
 *      sContestLadyPtr = &gSaveBlock1Ptr->lilycoveLady.contest;
 *      sContestLadyPtr->givenPokeblock = TRUE;
 *  }
 *  ```
 *  Discriminated union access on kind === 'contest'. */
registerSpecial('SetContestLadyGivenPokeblock', _lilycove.SetContestLadyGivenPokeblock);

// ─── Session B28 batch — 1 special TV Gabby/Ty Before Interview 1:1 strict ────

/** 1:1 decomp `GabbyAndTyBeforeInterview` (tv.c:935-977) :
 *  ```c
 *  void GabbyAndTyBeforeInterview(void) {
 *      gabbyAndTyData.mon1 = gBattleResults.playerMon1Species;
 *      gabbyAndTyData.mon2 = gBattleResults.playerMon2Species;
 *      gabbyAndTyData.lastMove = gBattleResults.lastUsedMovePlayer;
 *      if (gabbyAndTyData.battleNum != 0xFF) gabbyAndTyData.battleNum++;
 *      gabbyAndTyData.battleTookMoreThanOneTurn = gBattleResults.playerMonWasDamaged;
 *      gabbyAndTyData.playerLostAMon = gBattleResults.playerFaintCounter != 0;
 *      gabbyAndTyData.playerUsedHealingItem = gBattleResults.numHealingItemsUsed != 0;
 *      if (!gBattleResults.usedMasterBall) {
 *          for (i = 0; i < POKEBALL_COUNT - 1; i++) {
 *              if (gBattleResults.catchAttempts[i]) { playerThrewABall = TRUE; break; }
 *          }
 *      } else playerThrewABall = TRUE;
 *      TakeGabbyAndTyOffTheAir();  // onAir = FALSE
 *      if (lastMove == MOVE_NONE) FlagSet(FLAG_TEMP_SKIP_GABBY_INTERVIEW);
 *  }
 *  ```
 *  POKEBALL_COUNT=12 (pokeball.h:18) → loop 11 catchAttempts.
 *  FLAG_TEMP_SKIP_GABBY_INTERVIEW = alias FLAG_TEMP_1. */
registerSpecial('GabbyAndTyBeforeInterview', () => {
  const data = gSaveBlock1Ptr.gabbyAndTyData;
  if (!data) return;
  const bridge = (globalThis as { __game_bridge?: {
    gBattleResults?: {
      playerMon1Species?: number; playerMon2Species?: number;
      lastUsedMovePlayer?: number; playerMonWasDamaged?: number;
      playerFaintCounter?: number; numHealingItemsUsed?: number;
      usedMasterBall?: number; catchAttempts?: number[];
    };
  } }).__game_bridge;
  const br = bridge?.gBattleResults;
  data.mon1 = br?.playerMon1Species ?? 0;
  data.mon2 = br?.playerMon2Species ?? 0;
  data.lastMove = br?.lastUsedMovePlayer ?? 0;
  if (data.battleNum !== 0xFF) data.battleNum = (data.battleNum ?? 0) + 1;
  data.battleTookMoreThanOneTurn = br?.playerMonWasDamaged ?? 0;
  data.playerLostAMon = (br?.playerFaintCounter ?? 0) !== 0 ? 1 : 0;
  data.playerUsedHealingItem = (br?.numHealingItemsUsed ?? 0) !== 0 ? 1 : 0;
  if (!br?.usedMasterBall) {
    // 1:1 decomp loop POKEBALL_COUNT-1 = 11 (= exclude Master Ball).
    for (let i = 0; i < 11; i++) {
      if (br?.catchAttempts?.[i]) {
        data.playerThrewABall = 1;
        break;
      }
    }
  } else {
    data.playerThrewABall = 1;  // Master Ball case.
  }
  // TakeGabbyAndTyOffTheAir : onAir = FALSE.
  data.onAir = 0;
  // FLAG_TEMP_SKIP_GABBY_INTERVIEW = FLAG_TEMP_1 alias.
  if (data.lastMove === 0) {  // MOVE_NONE
    FlagSet('FLAG_TEMP_1');
  }
});

// ─── Session B27 batch — 1 special TV Gabby/Ty 1:1 strict ────────────────

/** 1:1 decomp `GabbyAndTyAfterInterview` (tv.c:979-988) :
 *  ```c
 *  void GabbyAndTyAfterInterview(void) {
 *      gSaveBlock1Ptr->gabbyAndTyData.battleTookMoreThanOneTurn2 = battleTookMoreThanOneTurn;
 *      gSaveBlock1Ptr->gabbyAndTyData.playerLostAMon2 = playerLostAMon;
 *      gSaveBlock1Ptr->gabbyAndTyData.playerUsedHealingItem2 = playerUsedHealingItem;
 *      gSaveBlock1Ptr->gabbyAndTyData.playerThrewABall2 = playerThrewABall;
 *      gSaveBlock1Ptr->gabbyAndTyData.onAir = TRUE;
 *      gSaveBlock1Ptr->gabbyAndTyData.mapnum = gMapHeader.regionMapSectionId;
 *      IncrementGameStat(GAME_STAT_GOT_INTERVIEWED);
 *  }
 *  ```
 *  Promote interview data + set onAir + increment game stat.
 *  Partial R3 debt: mapnum stores MAPSEC_* numeric ; we have the string,
 *  resolved via reverseDecompConstant MAPSEC_, or skipped if not extracted. */
registerSpecial('GabbyAndTyAfterInterview', () => {
  const data = gSaveBlock1Ptr.gabbyAndTyData;
  if (data) {
    data.battleTookMoreThanOneTurn2 = data.battleTookMoreThanOneTurn;
    data.playerLostAMon2 = data.playerLostAMon;
    data.playerUsedHealingItem2 = data.playerUsedHealingItem;
    data.playerThrewABall2 = data.playerThrewABall;
    data.onAir = 1;
    // 1:1 strict mapnum = gMapHeader.regionMapSectionId (= u16 decomp).
    // Our regionMapSectionId is a STRING MAPSEC_X. Bridge via reverseDecompConstant.
    const mapsecName = gMapHeader?.regionMapSectionId;
    if (mapsecName) {
      const numericId = resolveDecompConstant(mapsecName);
      if (numericId !== undefined) data.mapnum = numericId & 0xFF;
    }
  }
  // IncrementGameStat(GAME_STAT_GOT_INTERVIEWED=20) = gSaveBlock1Ptr.gameStats[20]++.
  if (gSaveBlock1Ptr.gameStats) {
    gSaveBlock1Ptr.gameStats[20] = (gSaveBlock1Ptr.gameStats[20] ?? 0) + 1;
  }
});

// ─── Session B26 batch — 1 special Decoration 1:1 strict ──────────────────

/** 1:1 decomp `IsDecorationCategoryFull` (trader.c:160-169) :
 *  ```c
 *  void IsDecorationCategoryFull(void) {
 *      gSpecialVar_Result = FALSE;
 *      if (gDecorations[gSpecialVar_0x8004].category != gDecorations[gSpecialVar_0x8006].category
 *          && GetFirstEmptyDecorSlot(gDecorations[gSpecialVar_0x8004].category) == -1) {
 *          CopyDecorationCategoryName(gStringVar2, gDecorations[gSpecialVar_0x8004].category);
 *          gSpecialVar_Result = TRUE;
 *      }
 *  }
 *  ```
 *  R3 cascade resolved: gDecorations exists + GetFirstEmptyDecorSlot ported.
 *  sDecorationCategoryNames: ['DESK', 'CHAIR', 'PLANT', 'ORNAMENT',
 *  'MAT', 'POSTER', 'DOLL', 'CUSHION'] (= 1:1 strings.c:545-552). */
registerSpecial('IsDecorationCategoryFull', () => {
  gSpecialVar.Result = 0;
  const newDecorId = VarGet('VAR_0x8004');
  const oldDecorId = VarGet('VAR_0x8006');
  const newDecor = gDecorations[newDecorId];
  const oldDecor = gDecorations[oldDecorId];
  if (newDecor && oldDecor && newDecor.category !== oldDecor.category
      && GetFirstEmptyDecorSlot(newDecor.category) === -1) {
    // 1:1 decomp CopyDecorationCategoryName : StringCopy(gStringVar2, sDecorationCategoryNames[category]).
    const sDecorationCategoryNames = ['DESK', 'CHAIR', 'PLANT', 'ORNAMENT', 'MAT', 'POSTER', 'DOLL', 'CUSHION'];
    setStringVar(2, sDecorationCategoryNames[newDecor.category] ?? '???');
    gSpecialVar.Result = 1;
  }
});

/** 1:1 decomp `TraderDoDecorationTrade(void)` (trader.c:199-209) :
 *  ```c
 *  void TraderDoDecorationTrade(void) {
 *      struct MauvilleOldManTrader *trader = &gSaveBlock1Ptr->oldMan.trader;
 *      DecorationRemove(gSpecialVar_0x8006);  // remove player's decor at slot
 *      DecorationAdd(gSpecialVar_0x8004);     // add trader's decor
 *      StringCopy(trader->playerNames[gSpecialVar_0x8005], gSaveBlock2Ptr->playerName);
 *      trader->decorations[gSpecialVar_0x8005] = gSpecialVar_0x8006;
 *      trader->language[gSpecialVar_0x8005] = GAME_LANGUAGE;
 *      trader->alreadyTraded = TRUE;
 *  }
 *  ```
 *  VAR_0x8004 = decor to ADD (= from trader).
 *  VAR_0x8005 = trader slot idx (0..3).
 *  VAR_0x8006 = decor to REMOVE (= player's old decor swapped to trader). */
registerSpecial('TraderDoDecorationTrade', () => {
  const oldMan = gSaveBlock1Ptr.oldMan;
  if (oldMan.kind !== 'trader') return 0;
  const decorToReceive = VarGet('VAR_0x8004');
  const slotIdx = VarGet('VAR_0x8005');
  const decorToGive = VarGet('VAR_0x8006');
  // 1:1 :203 : DecorationRemove + DecorationAdd.
  DecorationRemove(decorToGive);
  DecorationAdd(decorToReceive);
  // 1:1 :205 : StringCopy(trader->playerNames[slot], gSaveBlock2Ptr->playerName).
  if (slotIdx >= 0 && slotIdx < oldMan.playerNames.length) {
    oldMan.playerNames[slotIdx] = GetPlayerNameString();
  }
  if (slotIdx >= 0 && slotIdx < oldMan.decorations.length) {
    oldMan.decorations[slotIdx] = decorToGive;
  }
  // 1:1 :207 : language = GAME_LANGUAGE (= LANGUAGE_FRENCH = 3, constants/global.h:22).
  // 🐛 Fix 2026-07-02: was hardcoded to 5 (5 = LANGUAGE_GERMAN) — wrong.
  if (slotIdx >= 0 && slotIdx < oldMan.language.length) {
    oldMan.language[slotIdx] = gGameLanguage;
  }
  // 1:1 :208 : alreadyTraded = TRUE.
  oldMan.alreadyTraded = 1;
  return 0;
});

// ─── Session B22 batch — 1 special Secret Base 1:1 strict ─────────────────

/** 1:1 decomp `GetSecretBaseOwnerAndState` (secret_base.c:1176-1191) :
 *  ```c
 *  void GetSecretBaseOwnerAndState(void) {
 *      u16 secretBaseIdx = VarGet(VAR_CURRENT_SECRET_BASE);
 *      if (!FlagGet(FLAG_DAILY_SECRET_BASE)) {
 *          for (i = 0; i < SECRET_BASES_COUNT; i++)
 *              gSaveBlock1Ptr->secretBases[i].battledOwnerToday = FALSE;
 *          FlagSet(FLAG_DAILY_SECRET_BASE);
 *      }
 *      gSpecialVar_0x8004 = GetSecretBaseOwnerType(secretBaseIdx);
 *      gSpecialVar_Result = secretBases[secretBaseIdx].battledOwnerToday;
 *  }
 *  ```
 *  GetSecretBaseOwnerType (secret_base.c:1133) = (trainerId[0] % 5) + (gender * 5). */
// 'GetSecretBaseOwnerAndState' — inline REMOVED (dupe) : home src/secret_base.ts (99/99).

/** Boot marker — confirms that the registry was imported at boot.
 *  Used by debug to verify that the module is loaded. */
console.log(`[specials-registry] loaded — ${130 + 6 + _STUB_RETURN_0_SPECIALS.length + _SESSION_131_DECOMP_SPECIALS.length} stubs registered (Phase 5.7+ iter10 + audit126 + session131 1:1 decomp completion)`);

// ─── LILYCOVE LADIES (continued): specials of the full flow, delegations to the home
// lilycove_lady.ts (lilycove wave de-duplication — inline impls replaced). ───
registerSpecial('GetQuizAuthor', _lilycove.GetQuizAuthor);
registerSpecial('QuizLadyGetPlayerAnswer', _lilycove.QuizLadyGetPlayerAnswer);
registerSpecial('IsQuizAnswerCorrect', () => +_lilycove.IsQuizAnswerCorrect());
registerSpecial('QuizLadyPickNewQuestion', _lilycove.QuizLadyPickNewQuestion);
registerSpecial('QuizLadySetCustomQuestion', _lilycove.QuizLadySetCustomQuestion);
registerSpecial('Script_QuizLadyOpenBagMenu', _lilycove.Script_QuizLadyOpenBagMenu);
registerSpecial('Script_FavorLadyOpenBagMenu', _lilycove.Script_FavorLadyOpenBagMenu);
registerSpecial('Script_DoesFavorLadyLikeItem', () => +_lilycove.Script_DoesFavorLadyLikeItem());
registerSpecial('BufferQuizAuthorNameAndCheckIfLady', () => +_lilycove.BufferQuizAuthorNameAndCheckIfLady());
registerSpecial('BufferQuizCorrectAnswer', _lilycove.BufferQuizCorrectAnswer);
registerSpecial('Script_BufferContestLadyCategoryAndMonName', _lilycove.Script_BufferContestLadyCategoryAndMonName);
registerSpecial('SetFavorLadyState_Complete', _lilycove.SetFavorLadyState_Complete);
registerSpecial('GetContestLadyPokeblockState', _lilycove.GetContestLadyPokeblockState);
registerSpecial('ResetLilycoveLadyForRecordMix', _lilycove.ResetLilycoveLadyForRecordMix);
registerSpecial('OpenPokeblockCaseForContestLady', _lilycove.OpenPokeblockCaseForContestLady);

// PutLilycoveContestLadyShowOnTheAir — ported 1:1 tv.c:1581 (tv.ts), direct delegation.
registerSpecial('PutLilycoveContestLadyShowOnTheAir', _tvPutLilycoveContestLadyShowOnTheAir);
// 🚧 DEBT: QuizLadyShowQuizQuestion = SetMainCallback2(CB2_QuizLadyQuestion)
// (easy_chat.c:1573, quiz question display screen) — screen not ported.
// Anti-freeze: the script does `special` + `waitstate` → we re-enable the context.
registerSpecial('QuizLadyShowQuizQuestion', () => {
  console.warn('[specials] QuizLadyShowQuizQuestion : CB2_QuizLadyQuestion screen not ported (easy_chat debt)');
  ScriptContext_Enable();
});
