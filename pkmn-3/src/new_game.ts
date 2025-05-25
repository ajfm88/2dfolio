/**
 * new_game.ts — STRICT 1:1 port (MIRROR) of `src/new_game.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/new_game.c`.
 *
 * `NewGameInitData` (:149-207) = THE full seeding of a new game,
 * in the EXACT ORDER of the decomp. Each call targets the 1:1 mirror home
 * file of the matching .c file.
 *
 * Documented adaptations (platform, cf. [[fieldmap-1to1-adaptations]]):
 *  - `WarpToTruck`: SetWarpDestination(INSIDE_OF_TRUCK, WARP_ID_NONE, -1, -1)
 *    + WarpIntoMap → here SetCurrentMapLocation('MAP_INSIDE_OF_TRUCK', 2, 2)
 *    (centre-map coords 5×5 = (2,2), A/B tested against ROM session 124); the
 *    actual map load is done by the boot harness (boot-mode.ts).
 *  - `RunScriptImmediately(EventScript_ResetAllMapFlags)`: real via byte-VM —
 *    the boot MUST have loaded the bytecode image first (OverworldScene
 *    await loadByteVmEngine() before decideBootMode).
 *  - SB2.playerTrainerId = u32 number (the decomp writes 4 LE bytes via
 *    SetTrainerId; the byte-array helpers serve the OTHER trainer ids).
 */

import { gSaveBlock1Ptr, gSaveBlock2Ptr, SetSaveBlock2 } from './engine/save/save-block-state';
import { emptyBattleFrontier, emptySaveBlock2 } from './engine/save/save-blocks';
import { GetSaveFileStatus, SAVE_STATUS_EMPTY, SAVE_STATUS_CORRUPT, ResetPokemonStorageSystem } from './save';
import { RtcReset } from './rtc';
import { Random } from './random';
import { GetGeneratedTrainerIdLower } from './main';
import { ZeroPlayerPartyMons, ZeroEnemyPartyMons } from './pokemon';
import { ResetPokedex, ResetPokedexScrollPositions } from './pokedex';
import { ClearSav1, SetCurrentMapLocation } from './load_save';
import { ClearAllMail } from './mail_data';
import { PlayTimeCounter_Reset } from './play_time';
import { InitEventData } from './event_data';
import { ClearTVShowData, ResetGabbyAndTy } from './tv';
import { ClearSecretBases } from './secret_base';
import { ClearBerryTrees } from './berry';
import { SetMoney } from './money';
import { SetCoins } from './coins';
import {
  ResetLinkContestBoolean, ClearContestWinnerPicsInContestHall, ResetContestLinkResults,
} from './contest';
import { ResetGameStats } from './field_player_avatar';
import { ClearPlayerLinkBattleRecords } from './battle_records';
import { InitSeedotSizeRecord, InitLotadSizeRecord } from './pokemon_size_record';
import { ClearRoamerData, ClearRoamerLocationData } from './roamer';
import { ClearBag } from './engine/bag/bag';
import { NewGameInitPCItems } from './player_pc';
import { ClearPokeblocks, ResetPokeblockScrollPositions } from './pokeblock';
import { ClearDecorationInventories } from './decoration_inventory';
import { InitEasyChatPhrases } from './easy_chat';
import { SetMauvilleOldMan } from './mauville_old_man';
import { InitDewfordTrend } from './dewford_trend';
import { ResetFanClub } from './field_specials';
import { ResetLotteryCorner } from './lottery_corner';
import { RunScriptImmediately } from './script';
import { ResetPokemonJumpRecords } from './pokemon_jump';
import { SetBerryPowder } from './berry_powder';
import { InitUnionRoomChatRegisteredTexts } from './union_room_chat';
import { InitLilycoveLady } from './lilycove_lady';
import { ResetAllApprenticeData } from './apprentice';
import { ClearRankingHallRecords } from './frontier_util';
import { InitMatchCallCounters } from './match_call';
import { ClearMysteryGift } from './mystery_gift';
import { WipeTrainerNameRecords } from './link_rfu_3';
import { ResetTrainerHillResults } from './trainer_hill';
import { ResetBagScrollPositions } from './item_menu';
import { ITEM_NONE } from '../include/constants/items';
import { TRAINER_ID_LENGTH, NUM_CONTEST_WINNERS } from '../include/constants/global';
import { MUSEUM_CONTEST_WINNERS_START } from './contest';
import type { ContestWinner } from './engine/save/save-blocks';

/** 1:1 decomp `EWRAM_DATA bool8 gDifferentSaveFile` (new_game.c:55). */
export let gDifferentSaveFile = false;

/** 1:1 decomp `sContestWinnerPicDummy` (new_game.c:58-62): monName/trainerName empty. */
const sContestWinnerPicDummy: ContestWinner = {
  personality: 0, trainerId: 0, species: 0, contestCategory: 0,
  monName: '', trainerName: '', contestRank: 0,
};

/** 1:1 decomp `void SetTrainerId(u32 trainerId, u8 *dst)` (new_game.c:64-70):
 *  writes the u32 as 4 little-endian bytes. */
export function SetTrainerId(trainerId: number, dst: number[]): void {
  dst[0] = trainerId & 0xFF;
  dst[1] = (trainerId >>> 8) & 0xFF;
  dst[2] = (trainerId >>> 16) & 0xFF;
  dst[3] = (trainerId >>> 24) & 0xFF;
}

/** 1:1 decomp `u32 GetTrainerId(u8 *trainerId)` (new_game.c:72-75). */
export function GetTrainerId(trainerId: number[]): number {
  return ((trainerId[3] << 24) | (trainerId[2] << 16) | (trainerId[1] << 8) | trainerId[0]) >>> 0;
}

/** 1:1 decomp `void CopyTrainerId(u8 *dst, u8 *src)` (new_game.c:77-82). */
export function CopyTrainerId(dst: number[], src: number[]): void {
  for (let i = 0; i < TRAINER_ID_LENGTH; i++) dst[i] = src[i];
}

/** 1:1 decomp `static void InitPlayerTrainerId(void)` (new_game.c:84-88):
 *  trainerId = (Random() << 16) | GetGeneratedTrainerIdLower(). Our
 *  SB2.playerTrainerId = direct u32 number (adaptation documented at the top). */
function InitPlayerTrainerId(): void {
  const trainerId = (((Random() << 16) >>> 0) | GetGeneratedTrainerIdLower()) >>> 0;
  gSaveBlock2Ptr.playerTrainerId = trainerId;
}

// L=A isnt set here for some reason. (decomp comment new_game.c:90)
/** 1:1 decomp `static void SetDefaultOptions(void)` (new_game.c:91-99). */
function SetDefaultOptions(): void {
  gSaveBlock2Ptr.optionsTextSpeed = 1;        // OPTIONS_TEXT_SPEED_MID
  gSaveBlock2Ptr.optionsWindowFrameType = 0;
  gSaveBlock2Ptr.optionsSound = 0;            // OPTIONS_SOUND_MONO
  gSaveBlock2Ptr.optionsBattleStyle = 0;      // OPTIONS_BATTLE_STYLE_SHIFT
  gSaveBlock2Ptr.optionsBattleSceneOff = 0;   // FALSE
  gSaveBlock2Ptr.regionMapZoom = 0;           // FALSE
}

/** 1:1 decomp `static void ClearPokedexFlags(void)` (new_game.c:101-106):
 *  gUnusedPokedexU8 = 0 (unused global hosted in pokedex.ts, reset to 0 by
 *  ResetPokedex called earlier in NewGameInitData — an imported binding
 *  is not assignable in ESM, 0 readers, same final state) + owned/seen to 0. */
function ClearPokedexFlags(): void {
  gSaveBlock2Ptr.pokedex.owned.fill(0);
  gSaveBlock2Ptr.pokedex.seen.fill(0);
}

/** 1:1 decomp `void ClearAllContestWinnerPics(void)` (new_game.c:108-117):
 *  resets the hall arrays + empties the museum paintings (slots 8..12). */
export function ClearAllContestWinnerPics(): void {
  ClearContestWinnerPicsInContestHall();
  // Clear Museum paintings (decomp comment :114)
  for (let i = MUSEUM_CONTEST_WINNERS_START; i < NUM_CONTEST_WINNERS; i++)
    gSaveBlock1Ptr.contestWinners[i] = { ...sContestWinnerPicDummy };
}

/** 1:1 decomp `static void ClearFrontierRecord(void)` (new_game.c:119-125):
 *  CpuFill32(0, &SB2.frontier, sizeof) + opponentNames[0/1][0] = EOS —
 *  the zero factory covers both (names = ''). */
function ClearFrontierRecord(): void {
  gSaveBlock2Ptr.frontier = emptyBattleFrontier();
}

/** 1:1 decomp `static void WarpToTruck(void)` (new_game.c:127-131):
 *  SetWarpDestination(MAP_INSIDE_OF_TRUCK, WARP_ID_NONE, -1, -1) + WarpIntoMap.
 *  Adaptation (header): centre-map coords (2,2), loaded by the boot. */
function WarpToTruck(): void {
  SetCurrentMapLocation('MAP_INSIDE_OF_TRUCK', 2, 2);
}

/** 1:1 decomp `void Sav2_ClearSetDefault(void)` (new_game.c:133-137):
 *  ClearSav2 (load_save.c:59 = CpuFill16(0, &gSaveblock2, sizeof) → zero
 *  factory) + SetDefaultOptions. NB: emptySaveBlock2 ALREADY sets the defaults —
 *  SetDefaultOptions rewrites the same values, 1:1 with no extra effect. */
export function Sav2_ClearSetDefault(): void {
  SetSaveBlock2(emptySaveBlock2());
  SetDefaultOptions();
}

/** 1:1 decomp `void ResetMenuAndMonGlobals(void)` (new_game.c:139-147). */
export function ResetMenuAndMonGlobals(): void {
  gDifferentSaveFile = false;
  ResetPokedexScrollPositions();
  ZeroPlayerPartyMons();
  ZeroEnemyPartyMons();
  ResetBagScrollPositions();
  ResetPokeblockScrollPositions();
}

/** 1:1 decomp `void NewGameInitData(void)` (new_game.c:149-207) — EXACT ORDER. */
export function NewGameInitData(): void {
  const saveFileStatus = GetSaveFileStatus();
  if (saveFileStatus === SAVE_STATUS_EMPTY || saveFileStatus === SAVE_STATUS_CORRUPT)
    RtcReset();

  gDifferentSaveFile = true;
  gSaveBlock2Ptr.encryptionKey = 0;
  ZeroPlayerPartyMons();
  ZeroEnemyPartyMons();
  ResetPokedex();
  ClearFrontierRecord();
  ClearSav1();
  ClearAllMail();
  gSaveBlock2Ptr.specialSaveWarpFlags = 0;
  gSaveBlock2Ptr.gcnLinkFlags = 0;
  InitPlayerTrainerId();
  PlayTimeCounter_Reset();
  ClearPokedexFlags();
  InitEventData();
  ClearTVShowData();
  ResetGabbyAndTy();
  ClearSecretBases();
  ClearBerryTrees();
  SetMoney(3000);                          // 1:1 SetMoney(&SB1->money, 3000)
  SetCoins(0);
  ResetLinkContestBoolean();
  ResetGameStats();
  ClearAllContestWinnerPics();
  ClearPlayerLinkBattleRecords();
  InitSeedotSizeRecord();
  InitLotadSizeRecord();
  gSaveBlock1Ptr.playerPartyCount = 0;     // 1:1 gPlayerPartyCount = 0
  ZeroPlayerPartyMons();                   // 1:1 (double call present in the decomp)
  ResetPokemonStorageSystem();
  ClearRoamerData();
  ClearRoamerLocationData();
  gSaveBlock1Ptr.registeredItem = ITEM_NONE;
  // Web bridge for registeredItem (string key) — no `delete`: the Proxy
  // gSaveBlock1Ptr has no deleteProperty trap (save-block-state.ts:72).
  gSaveBlock1Ptr.__registeredItemKey = undefined;
  ClearBag();
  NewGameInitPCItems();
  ClearPokeblocks();
  ClearDecorationInventories();
  InitEasyChatPhrases();
  SetMauvilleOldMan();
  InitDewfordTrend();
  ResetFanClub();
  ResetLotteryCorner();
  WarpToTruck();
  RunScriptImmediately('EventScript_ResetAllMapFlags');
  ResetMiniGamesRecords();
  InitUnionRoomChatRegisteredTexts();
  InitLilycoveLady();
  ResetAllApprenticeData();
  ClearRankingHallRecords();
  InitMatchCallCounters();
  ClearMysteryGift();
  WipeTrainerNameRecords();
  ResetTrainerHillResults();
  ResetContestLinkResults();
}

/** 1:1 decomp `static void ResetMiniGamesRecords(void)` (new_game.c:209-215):
 *  CpuFill16(0, &berryCrush, sizeof) + SetBerryPowder(0) +
 *  ResetPokemonJumpRecords + CpuFill16(0, &berryPick, sizeof). */
function ResetMiniGamesRecords(): void {
  const bc = gSaveBlock2Ptr.berryCrush;
  bc.pressingSpeeds.fill(0);
  bc.berryPowderAmount = 0;
  bc.unk = 0;
  SetBerryPowder(0);
  ResetPokemonJumpRecords();
  const bp = gSaveBlock2Ptr.berryPick;
  bp.bestScore = 0; bp.berriesPicked = 0; bp.berriesPickedInRow = 0;
  bp.field_8 = 0; bp.field_9 = 0; bp.field_A = 0; bp.field_B = 0;
  bp.field_C = 0; bp.field_D = 0; bp.field_E = 0; bp.field_F = 0;
}
