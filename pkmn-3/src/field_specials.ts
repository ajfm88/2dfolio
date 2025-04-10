/**
 * field_specials.ts — 1:1 mirror of `src/field_specials.c` (4280 lines, ~191 fns).
 *
 * Source of truth: `refs/pokeemeraude/src/field_specials.c`.
 *
 * field_specials.c = the "grab-bag" of the overworld's script-callable functions
 * (specials). Historically, these fns lived INLINED in specials-registry.ts
 * (= the gSpecials table). This file is their HOME, a 1:1 mirror; specials-registry
 * imports these fns + registers them (MIRROR consolidation, in verified batches).
 *
 * ⚠️ INCREMENTAL migration: the fns are moved here in thematic batches, each
 * verified (tsc + in-game) + committed. The rest keeps living in specials-registry
 * until its batch. See [[overworld-field-mirror-consolidation-state]].
 *
 * ⚠️ ANTI-CYCLE: `gBikeCycling` (EWRAM shared by bike.ts + specials-registry) stays defined
 * AT THE TOP. The old TDZ cycle (DIR_SOUTH) had imported specials-registry FROM this
 * file — we STILL do NOT import it. The imports below (party-storage/game-data/
 * text/script-vars) are data/leaf modules that do not re-import field_specials/bike.
 *
 * Adaptations vs decomp (deliberate, kept as they are from specials-registry):
 *  - Pokémon model = PokemonInstance (gPlayerParty) read via GetMonData; contest
 *    conditions (Cool/Beauty/…) stay at 0 until any POKéBLOCK (not ported) → 1:1
 *    correct (step dependency). Ribbons (effortRibbon) partial. French-only (language).
 */

import {
  gPlayerParty, GetMonData, CalculatePlayerPartyCount, GetMonEVCount, CheckPartyPokerus,
  MON_DATA_SPECIES, MON_DATA_IS_EGG, MON_DATA_SANITY_IS_BAD_EGG,
  MON_DATA_COOL, MON_DATA_BEAUTY, MON_DATA_CUTE, MON_DATA_SMART, MON_DATA_TOUGH,
  MON_DATA_FRIENDSHIP, MON_DATA_OT_NAME,
} from './engine/battle/party-storage';
import { PARTY_SIZE } from '../include/constants/global';
import { gSpeciesInfo, getMoveName } from './engine/data/game-data';
import { ItemIdToBattleMoveId } from './party_menu';
import { GetPlayerNameString, setStringVar } from '../include/text';
import { VarGet, VarSet, FlagSet, FlagGet, FlagClear } from './engine/script/script-vars';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { gLocalTime } from './rtc';
import { GetLastUsedWarpMapType, IsMapTypeOutdoors } from './overworld';
import { Random } from './random';
import { CheckFreePokemonStorageSpace, StorageGetCurrentBox, GetBoxedMonPtr, GetBoxMonData } from './pokemon_storage_system';
import { IN_BOX_COUNT, TOTAL_BOXES_COUNT } from './engine/save/save-blocks';
import { SPECIES_NONE } from '../include/constants/species';
import { SetCameraPanning, SetCameraPanningCallback, InstallCameraPanAheadCallback } from './field_camera';
import {
  SpawnSpecialObjectEventParameterized, CameraObjectSetFollowedSpriteId,
  RemoveObjectEventByLocalIdAndMap, gObjectEvents, ELEVATION_DEFAULT, OBJECT_EVENTS_COUNT,
} from './event_object_movement';
import { GetPlayerAvatarSpriteId } from './field_player_avatar';
import { CreateTask, DestroyTask, gTasks } from './task';
import { SE_M_STRENGTH, SE_SELECT } from '../include/constants/songs';
// ── ShowScrollableMultichoice (field_specials.c:2264+): UI list via list_menu
//    (precedent ALREADY PORTED: decoration.ts / item_menu.ts / move_relearner.ts). ─────
import {
  ListMenuInit, ListMenu_ProcessInput, DestroyListMenuTask,
  ListMenuGetScrollAndRow, ListMenuGetCurrentItemArrayId,
  AddScrollIndicatorArrowPair, RemoveScrollIndicatorArrowPair,
  LIST_NOTHING_CHOSEN, LIST_CANCEL, LIST_NO_MULTIPLE_SCROLL, CURSOR_BLACK_ARROW,
  SCROLL_ARROW_UP, SCROLL_ARROW_DOWN,
} from './list_menu';
import type { ListMenuItem, ListMenuTemplate, ScrollArrowsTemplate } from './list_menu';
import { SetStandardWindowBorderStyle, ClearStdWindowAndFrameToTransparent } from './menu';
import {
  AddWindow, RemoveWindow, FillWindowPixelBuffer, CopyWindowToVram,
  ScheduleBgCopyTilemapToVram, CreateWindowTemplate, COPYWIN_GFX, PIXEL_FILL,
} from './window';
import { ConvertPixelWidthToTileWidth, DisplayTextAndGetWidth } from './script_menu';
import { getString } from '../harness/runtime/decomp-strings';
import { FONT_NORMAL } from '../include/text';
import { FindTaskIdByFunc } from '../harness/runtime/decomp-globals';
import { TASK_NONE } from '../include/task';
import { MAX_SPRITES } from './sprite';
import { MULTI_B_PRESSED, MAX_MULTICHOICE_WIDTH } from '../include/constants/script_menu';
import {
  SCROLL_MULTI_NONE, SCROLL_MULTI_GLASS_WORKSHOP_VENDOR, SCROLL_MULTI_POKEMON_FAN_CLUB_RATER,
  SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_1, SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_2,
  SCROLL_MULTI_BF_EXCHANGE_CORNER_VITAMIN_VENDOR, SCROLL_MULTI_BF_EXCHANGE_CORNER_HOLD_ITEM_VENDOR,
  SCROLL_MULTI_BERRY_POWDER_VENDOR, SCROLL_MULTI_BF_RECEPTIONIST,
  SCROLL_MULTI_BF_MOVE_TUTOR_1, SCROLL_MULTI_BF_MOVE_TUTOR_2,
  SCROLL_MULTI_SS_TIDAL_DESTINATION, SCROLL_MULTI_BATTLE_TENT_RULES,
  MAX_SCROLL_MULTI_ON_SCREEN,
} from '../include/constants/field_specials';

// 1:1 decomp include/constants/global.h:113-114 (avoids the catch-all decomp-globals).
const MALE = 0;
const FEMALE = 1;

// 1:1 decomp EWRAM_DATA (field_specials.c:78-80): gBikeCyclingChallenge (bool8),
// gBikeCollisions (u8), sBikeCyclingTimer (u32). Defined AT THE TOP (leaf anti-cycle:
// bike.ts imports it at boot). DO NOT move it below the code.
export const gBikeCycling = { challenge: 0, collisions: 0, timer: 0 };

// ─── Batch 1 — lead-mon / party query (field_specials.c §949, 1190-1396, 1230, 1372, 1572) ──

/** 1:1 decomp `GetLeadMonIndex` (pokemon.c): 1st non-egg non-empty slot, otherwise 0.
 *  (The real 1:1 home = pokemon.c; placed here because it is mostly consumed by field_specials —
 *  pokemon consolidation deferred. Replaces the old `_GetLeadMonIndex` of specials-registry.) */
export function GetLeadMonIndex(): number {
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = gPlayerParty[i];
    if ((GetMonData(mon, MON_DATA_SPECIES) as number) !== 0 && !(GetMonData(mon, MON_DATA_IS_EGG) as number)) {
      return i;
    }
  }
  return 0;
}

/** 1:1 decomp `IsBadEggInParty` (field_specials.c):
 *    for (i = 0; i < CalculatePlayerPartyCount(); i++)
 *      if (GetMonData(&gPlayerParty[i], MON_DATA_SANITY_IS_BAD_EGG) == TRUE) return TRUE;
 *    return FALSE;
 *  Called via `specialvar VAR_RESULT` (cable_club.inc = guard against a corrupted save at link-up). */
export function IsBadEggInParty(): number {
  const partyCount = CalculatePlayerPartyCount();
  for (let i = 0; i < partyCount; i++) {
    if ((GetMonData(gPlayerParty[i], MON_DATA_SANITY_IS_BAD_EGG) as number) === 1 /* TRUE */) return 1;
  }
  return 0;
}

/** 1:1 decomp `CheckLeadMon{Cool,Beauty,Cute,Smart,Tough}` (field_specials.c:1190-1228):
 *    if (GetMonData(&gPlayerParty[GetLeadMonIndex()], MON_DATA_X) < 200) return FALSE; return TRUE;
 *  NPC "show me a <stat> POKéMON". Conditions rise via POKéBLOCKs (not ported)
 *  → FALSE until a mon has been fed (1:1 correct, step dependency). */
function _checkLeadMonCondition(field: number): number {
  return (GetMonData(gPlayerParty[GetLeadMonIndex()], field) as number) < 200 ? 0 : 1;
}
export function CheckLeadMonCool(): number { return _checkLeadMonCondition(MON_DATA_COOL); }
export function CheckLeadMonBeauty(): number { return _checkLeadMonCondition(MON_DATA_BEAUTY); }
export function CheckLeadMonCute(): number { return _checkLeadMonCondition(MON_DATA_CUTE); }
export function CheckLeadMonSmart(): number { return _checkLeadMonCondition(MON_DATA_SMART); }
export function CheckLeadMonTough(): number { return _checkLeadMonCondition(MON_DATA_TOUGH); }

/** 1:1 decomp `GetLeadMonFriendshipScore` (field_specials.c:949): friendship bucket
 *  of the lead mon (7 values 0..6). MAX_FRIENDSHIP=255 → FRIENDSHIP_MAX=6, etc. */
export function GetLeadMonFriendshipScore(): number {
  const mon = gPlayerParty[GetLeadMonIndex()];
  const friendship = GetMonData(mon, MON_DATA_FRIENDSHIP) as number;
  if (friendship === 255) return 6;        // FRIENDSHIP_MAX
  if (friendship >= 200) return 5;         // FRIENDSHIP_200_TO_254
  if (friendship >= 150) return 4;         // FRIENDSHIP_150_TO_199
  if (friendship >= 100) return 3;         // FRIENDSHIP_100_TO_149
  if (friendship >= 50) return 2;          // FRIENDSHIP_50_TO_99
  if (friendship >= 1) return 1;           // FRIENDSHIP_1_TO_49
  return 0;                                 // FRIENDSHIP_NONE
}

/** 1:1 decomp `Special_AreLeadMonEVsMaxedOut` (field_specials.c:1390-1396):
 *    return GetMonEVCount(&gPlayerParty[GetLeadMonIndex()]) >= MAX_TOTAL_EVS (510);
 *  Called via `specialvar VAR_RESULT` (Slateport). */
export function Special_AreLeadMonEVsMaxedOut(): number {
  const mon = gPlayerParty[GetLeadMonIndex()];
  if ((GetMonData(mon, MON_DATA_SPECIES) as number) === 0 || (GetMonData(mon, MON_DATA_IS_EGG) as number)) return 0;
  return GetMonEVCount(mon) >= 510 ? 1 : 0;  // MAX_TOTAL_EVS = 510
}

/** 1:1 decomp `LeadMonHasEffortRibbon` (field_specials.c:1372-1375):
 *    return GetMonData(&gPlayerParty[GetLeadMonIndex()], MON_DATA_EFFORT_RIBBON);
 *  Debt R3: ribbon subsystem partial → effortRibbon (0 if absent). */
export function LeadMonHasEffortRibbon(): number {
  const mon = gPlayerParty[GetLeadMonIndex()];
  if ((GetMonData(mon, MON_DATA_SPECIES) as number) === 0 || (GetMonData(mon, MON_DATA_IS_EGG) as number)) return 0;
  return (mon as unknown as { effortRibbon?: number }).effortRibbon ?? 0;
}

/** 1:1 decomp `MonOTNameNotPlayer` (field_specials.c:1572-1583): TRUE if the OT name of the
 *  mon (slot VAR_0x8004) != player name OR language != GAME_LANGUAGE. Used by NameRater
 *  to block renaming foreign mons. French-only → check the OT name only. */
export function MonOTNameNotPlayer(): number {
  const slot = VarGet('VAR_0x8004');
  const mon = gPlayerParty[slot];
  if (!mon || (GetMonData(mon, MON_DATA_SPECIES) as number) === 0) return 1;
  const otName = (GetMonData(mon, MON_DATA_OT_NAME) as string) ?? '';
  const playerName = GetPlayerNameString();
  if (!otName) return 1;  // no OT → treated as foreign
  return otName === playerName ? 0 : 1;
}

/** 1:1 decomp `IsGrassTypeInParty` (field_specials.c:1230-1249): TRUE if at least one non-egg
 *  mon in the party has TYPE_GRASS (type1 or type2). Sets gSpecialVar_Result (called via
 *  `special`, Route123). [[gotcha-special-vs-specialvar-varresult]] */
export function IsGrassTypeInParty(): number {
  let result = 0;
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = gPlayerParty[i];
    const species = GetMonData(mon, MON_DATA_SPECIES) as number;
    if (species === 0 || (GetMonData(mon, MON_DATA_IS_EGG) as number)) continue;
    // Our `gSpeciesInfo[].types` = enum strings ('TYPE_GRASS'…) ≠ numeric ids of the decomp.
    const types = gSpeciesInfo[species]?.types ?? [];
    if (types[0] === 'TYPE_GRASS' || types[1] === 'TYPE_GRASS') { result = 1; break; }
  }
  VarSet('VAR_RESULT', result);
  return result;
}

// ─── Batch 2 — party query (continued) + player-info strings + simple flags ──────────────

/** 1:1 decomp `IsStarterInParty` (field_specials.c:1437-1448): TRUE if the chosen starter
 *  (GetStarterPokemon(VAR_STARTER_MON)) is still in the party. */
export function IsStarterInParty(): number {
  // 1:1 decomp `GetStarterPokemon` (starter_choose.c): sStarterMon[3] =
  // { TREECKO, TORCHIC, MUDKIP } ; default index 0 if invalid.
  const STARTER_BY_INDEX = [277 /* TREECKO */, 280 /* TORCHIC */, 283 /* MUDKIP */];
  const starterIdx = VarGet('VAR_STARTER_MON') ?? 0;
  const starter = STARTER_BY_INDEX[starterIdx] ?? STARTER_BY_INDEX[0];
  const partyCount = CalculatePlayerPartyCount();
  for (let i = 0; i < partyCount; i++) {
    const mon = gPlayerParty[i];
    const species = GetMonData(mon, MON_DATA_SPECIES) as number;
    if (species === 0 || (GetMonData(mon, MON_DATA_IS_EGG) as number)) continue;
    if (species === starter) return 1;
  }
  return 0;
}

/** 1:1 decomp `ScriptGetPartyMonSpecies` (field_specials.c:1544):
 *    return GetMonData(&gPlayerParty[gSpecialVar_0x8004], MON_DATA_SPECIES); */
export function ScriptGetPartyMonSpecies(): number {
  const slot = VarGet('VAR_0x8004') ?? 0;
  const mon = gPlayerParty[slot];
  return mon ? (GetMonData(mon, MON_DATA_SPECIES) as number) : 0;
}

/** 1:1 decomp `IsPokerusInParty` (field_specials.c:1455-1461):
 *    return CheckPartyPokerus(gPlayerParty, (1 << PARTY_SIZE) - 1) ? TRUE : FALSE; */
export function IsPokerusInParty(): number {
  return CheckPartyPokerus(gPlayerParty, (1 << PARTY_SIZE) - 1) ? 1 : 0;
}

/** 1:1 decomp `GetPlayerBigGuyGirlString` (field_specials.c:906): StringCopy(gStringVar1,
 *  gText_BigGuy/gText_BigGirl) according to gender. Our version stores the string for expansion
 *  (pokeemerald strings.c:813-814: "Big guy" / "Big girl"). */
export function GetPlayerBigGuyGirlString(): void {
  setStringVar(1, gSaveBlock2Ptr.playerGender === MALE ? 'Big guy' : 'Big girl');
}

/** 1:1 decomp `GetRivalSonDaughterString` (field_specials.c:914): the rival's word according to the
 *  PLAYER's gender (male player → rival May = "daughter"; female player → Brendan = "son";
 *  pokeemerald strings.c:815-816). */
export function GetRivalSonDaughterString(): void {
  const rivalIsBoy = gSaveBlock2Ptr.playerGender === FEMALE;
  setStringVar(1, rivalIsBoy ? 'son' : 'daughter');
}

/** 1:1 decomp `GetPlayerTrainerIdOnesDigit` (field_specials.c:901-904):
 *    return (u16)(gSaveBlock2Ptr->playerTrainerId[0] | (playerTrainerId[1] << 8)) % 10; */
export function GetPlayerTrainerIdOnesDigit(): number {
  const trainerId = gSaveBlock2Ptr.playerTrainerId;
  return (trainerId & 0xFFFF) % 10;
}

/** 1:1 decomp `SetHiddenItemFlag` (field_specials.c:935-938):
 *    FlagSet(gSpecialVar_0x8004);  (VAR_0x8004 = numeric id of the flag set by the script). */
export function SetHiddenItemFlag(): void {
  FlagSet(VarGet('VAR_0x8004'));
}

/** 1:1 decomp `FoundBlackGlasses` (field_specials.c:1514-1517):
 *    return FlagGet(FLAG_HIDDEN_ITEM_ROUTE_116_BLACK_GLASSES); */
export function FoundBlackGlasses(): number {
  return FlagGet('FLAG_HIDDEN_ITEM_ROUTE_116_BLACK_GLASSES') ? 1 : 0;
}

// ─── Batch 3 — state flags (SS Tidal, Trick House, Abandoned Ship) + player coords ───

/** 1:1 decomp `SetSSTidalFlag` (field_specials.c:276-280):
 *    FlagSet(FLAG_SYS_CRUISE_MODE); *GetVarPointer(VAR_CRUISE_STEP_COUNT) = 0;
 *  Boarding the SS Tidal (cruise mode + reset of the step counter). */
export function SetSSTidalFlag(): void {
  FlagSet('FLAG_SYS_CRUISE_MODE');
  VarSet('VAR_CRUISE_STEP_COUNT', 0);
}

/** 1:1 decomp `ResetSSTidalFlag` (field_specials.c:282-285):
 *    FlagClear(FLAG_SYS_CRUISE_MODE);  (end of the SS Tidal cruise). */
export function ResetSSTidalFlag(): void {
  FlagClear('FLAG_SYS_CRUISE_MODE');
}

/** 1:1 decomp `StorePlayerCoordsInVars` (field_specials.c:895):
 *    *GetVarPointer(VAR_0x8004) = gSaveBlock1Ptr->pos.x;
 *    *GetVarPointer(VAR_0x8005) = gSaveBlock1Ptr->pos.y;
 *  Stores the player's coords (to position an NPC on them). */
export function StorePlayerCoordsInVars(): number {
  VarSet('VAR_0x8004', gSaveBlock1Ptr.pos.x);
  VarSet('VAR_0x8005', gSaveBlock1Ptr.pos.y);
  return 0;
}

/** 1:1 decomp `SetTrickHouseNuggetFlag` (field_specials.c:1174-1180):
 *    gSpecialVar_0x8004 = FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET; FlagSet(flag);
 *  (VarGet(name) resolves the numeric id of the flag — adaptation: our Flag* takes a name string.) */
export function SetTrickHouseNuggetFlag(): void {
  VarSet('VAR_0x8004', VarGet('FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET'));
  FlagSet('FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET');
}

/** 1:1 decomp `ResetTrickHouseNuggetFlag` (field_specials.c:1182-1188):
 *    gSpecialVar_0x8004 = FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET; FlagClear(flag); */
export function ResetTrickHouseNuggetFlag(): void {
  VarSet('VAR_0x8004', VarGet('FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET'));
  FlagClear('FLAG_HIDDEN_ITEM_TRICK_HOUSE_NUGGET');
}

/** 1:1 decomp `FoundAbandonedShipRoom{1,2,4,6}Key` (field_specials.c:1328-1370): uniform
 *  pattern — gSpecialVar_0x8004 = FLAG_HIDDEN_ITEM_ABANDONED_SHIP_RM_N_KEY ; return FlagGet(flag). */
function _foundAbandonedShipKey(flag: string): number {
  VarSet('VAR_0x8004', VarGet(flag));
  return FlagGet(flag) ? 1 : 0;
}
export function FoundAbandonedShipRoom1Key(): number { return _foundAbandonedShipKey('FLAG_HIDDEN_ITEM_ABANDONED_SHIP_RM_1_KEY'); }
export function FoundAbandonedShipRoom2Key(): number { return _foundAbandonedShipKey('FLAG_HIDDEN_ITEM_ABANDONED_SHIP_RM_2_KEY'); }
export function FoundAbandonedShipRoom4Key(): number { return _foundAbandonedShipKey('FLAG_HIDDEN_ITEM_ABANDONED_SHIP_RM_4_KEY'); }
export function FoundAbandonedShipRoom6Key(): number { return _foundAbandonedShipKey('FLAG_HIDDEN_ITEM_ABANDONED_SHIP_RM_6_KEY'); }

// ─── Batch 4 — time/clock + buffers (Pacifidlog TM, week, lotto, TM/HM move) ───

/** 1:1 decomp `GetWeekCount` (field_specials.c:940-947):
 *    u16 weekCount = gLocalTime.days / 7; if (weekCount > 9999) weekCount = 9999; return weekCount; */
export function GetWeekCount(): number {
  let weekCount = Math.floor(gLocalTime.days / 7);
  if (weekCount > 9999) weekCount = 9999;
  return weekCount & 0xFFFF;
}

/** 1:1 decomp `GetDaysUntilPacifidlogTMAvailable` (field_specials.c:1555-1564):
 *    tmReceivedDay = VarGet(VAR_PACIFIDLOG_TM_RECEIVED_DAY);
 *    if (gLocalTime.days - tmReceivedDay >= 7) return 0;
 *    else if (gLocalTime.days < 0) return 8;
 *    return 7 - (gLocalTime.days - tmReceivedDay);
 *  Days remaining before the weekly Pacifidlog TM (0 = available). */
export function GetDaysUntilPacifidlogTMAvailable(): number {
  const tmReceivedDay = VarGet('VAR_PACIFIDLOG_TM_RECEIVED_DAY');
  if (gLocalTime.days - tmReceivedDay >= 7) return 0;
  if (gLocalTime.days < 0) return 8;
  return (7 - (gLocalTime.days - tmReceivedDay)) & 0xFFFF;
}

/** 1:1 decomp `SetPacifidlogTMReceivedDay` (field_specials.c:1566-1569):
 *    VarSet(VAR_PACIFIDLOG_TM_RECEIVED_DAY, gLocalTime.days); return gLocalTime.days; */
export function SetPacifidlogTMReceivedDay(): number {
  VarSet('VAR_PACIFIDLOG_TM_RECEIVED_DAY', gLocalTime.days);
  return gLocalTime.days & 0xFFFF;
}

/** 1:1 decomp `BufferLottoTicketNumber` (field_specials.c:1585-1617): pads VAR_RESULT to
 *  5 digits (leading zeros) → gStringVar1 (equivalent String(v).padStart(5, '0')). */
export function BufferLottoTicketNumber(): void {
  setStringVar(1, String(VarGet('VAR_RESULT')).padStart(5, '0'));
}

/** 1:1 decomp `BufferTMHMMoveName` (field_specials.c:1638-1647):
 *    if (gSpecialVar_0x8004 in [ITEM_TM01, ITEM_HM08]) {
 *      StringCopy(gStringVar2, gMoveNames[ItemIdToBattleMoveId(gSpecialVar_0x8004)]); return TRUE; }
 *    return FALSE;
 *  ✅ Wired 1:1: ItemIdToBattleMoveId (tmhm-moves.ts) + getMoveName (game-data.ts), direct import
 *  (the old globalThis bridges __game_tmhm/__game_data were NEVER provided → empty name). */
export function BufferTMHMMoveName(): number {
  const itemId = VarGet('VAR_0x8004');
  if (itemId >= 289 /* ITEM_TM01 */ && itemId <= 346 /* ITEM_HM08 */) {
    setStringVar(2, getMoveName(ItemIdToBattleMoveId(itemId)) || '');
    VarSet('VAR_RESULT', 1);
    return 1;
  }
  VarSet('VAR_RESULT', 0);
  return 0;
}

// ─── Batch 5 — misc (battle outcome, bike, mart, eon ticket) + route weather ───

/** 1:1 decomp `GetBattleOutcome` (field_specials.c:922): return gBattleOutcome (win/lose/
 *  run/draw/caught). Read via the globalThis bridge `__getBattleOutcome` (live battle state, anti-cycle). */
export function GetBattleOutcome(): number {
  const fn = (globalThis as { __getBattleOutcome?: () => number }).__getBattleOutcome;
  return fn ? fn() : 0;  // 0 = no battle yet.
}

/** 1:1 decomp `GetPlayerAvatarBike` (field_specials.c:168-175):
 *    if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_ACRO_BIKE)) return 1;
 *    if (TestPlayerAvatarFlags(PLAYER_AVATAR_FLAG_MACH_BIKE)) return 2;
 *    return 0;
 *  Reads gPlayerAvatar.flags (globalThis bridge, anti-cycle) : ACRO=(1<<2), MACH=(1<<1). */
export function GetPlayerAvatarBike(): number {
  const pa = (globalThis as { gPlayerAvatar?: { flags?: number } }).gPlayerAvatar;
  const flags = pa?.flags ?? 0;
  if (flags & (1 << 2)) return 1;  // PLAYER_AVATAR_FLAG_ACRO_BIKE
  if (flags & (1 << 1)) return 2;  // PLAYER_AVATAR_FLAG_MACH_BIKE
  return 0;
}

/** 1:1 decomp `GetMartEmployeeObjectEventId` (field_specials.c:3598-3626): lookup table of
 *  12 marts; decomp comment 3597 « All mart employees have a local id of 1 » → return 1. */
export function GetMartEmployeeObjectEventId(): number {
  return 1;
}

/** 1:1 decomp `ShouldDistributeEonTicket` (field_specials.c:3640-3646):
 *    if (!VarGet(VAR_DISTRIBUTE_EON_TICKET)) return FALSE; return TRUE;
 *  Decomp comment 3639 « Always returns FALSE » (variable never set outside the eShop event). */
export function ShouldDistributeEonTicket(): number {
  return VarGet('VAR_DISTRIBUTE_EON_TICKET') !== 0 ? 1 : 0;
}

/** 1:1 decomp `SetRoute119Weather` (field_specials.c:1519-1523):
 *    if (IsMapTypeOutdoors(GetLastUsedWarpMapType()) != TRUE) SetSavedWeather(WEATHER_ROUTE119_CYCLE);
 *  WEATHER_ROUTE119_CYCLE = 20 ; SetSavedWeather = gSaveBlock1Ptr.weather = N. */
export function SetRoute119Weather(): void {
  if (!IsMapTypeOutdoors(GetLastUsedWarpMapType())) {
    gSaveBlock1Ptr.weather = 20;  // WEATHER_ROUTE119_CYCLE
  }
}

/** 1:1 decomp `SetRoute123Weather` (field_specials.c:1525-1529): same, WEATHER_ROUTE123_CYCLE = 21. */
export function SetRoute123Weather(): void {
  if (!IsMapTypeOutdoors(GetLastUsedWarpMapType())) {
    gSaveBlock1Ptr.weather = 21;  // WEATHER_ROUTE123_CYCLE
  }
}

// ─── Batch 6 — Trainer Fan Club (field_specials.c §3967-4290) ─────────────────
// 1:1 decomp macros (field_specials.c:3967-3971):
//   FANCLUB_BITFIELD = VAR_FANCLUB_FAN_COUNTER ;
//   GET_TRAINER_FAN_CLUB_FLAG(flag) = (FANCLUB_BITFIELD >> flag) & 1 ;
//   SET_TRAINER_FAN_CLUB_FLAG(flag) = (FANCLUB_BITFIELD |= 1 << flag).
// FANCLUB_GOT_FIRST_FANS=7 ; FANCLUB_MEMBER1..8 = 8..15 ; NUM_TRAINER_FAN_CLUB_MEMBERS=8.

/** 1:1 decomp `IsFanClubMemberFanOfPlayer` (field_specials.c:4168-4178):
 *    if (gSpecialVar_0x8004 >= NUM_TRAINER_FAN_CLUB_MEMBERS) return FALSE;
 *    return GET_TRAINER_FAN_CLUB_FLAG(gSpecialVar_0x8004 + FANCLUB_MEMBER1); */
export function IsFanClubMemberFanOfPlayer(): number {
  const idx = VarGet('VAR_0x8004');
  if (idx >= 8) return 0;  // NUM_TRAINER_FAN_CLUB_MEMBERS
  const counter = VarGet('VAR_FANCLUB_FAN_COUNTER');
  return ((counter >> (idx + 8)) & 1) ? 1 : 0;  // FANCLUB_MEMBER1 = 8
}

/** 1:1 decomp `GetNumFansOfPlayerInTrainerFanClub` (field_specials.c:4126-4138):
 *    for (i=0; i<NUM_TRAINER_FAN_CLUB_MEMBERS; i++)
 *      if (GET_TRAINER_FAN_CLUB_FLAG(i + FANCLUB_MEMBER1)) numFans++; */
export function GetNumFansOfPlayerInTrainerFanClub(): number {
  const counter = VarGet('VAR_FANCLUB_FAN_COUNTER');
  let numFans = 0;
  for (let i = 0; i < 8; i++) {
    if ((counter >> (i + 8)) & 1) numFans++;
  }
  return numFans;
}

/** 1:1 decomp `ResetFanClub` (field_specials.c:3979-3983):
 *    VAR_FANCLUB_FAN_COUNTER = 0; VAR_FANCLUB_LOSE_FAN_TIMER = 0; */
export function ResetFanClub(): void {
  VarSet('VAR_FANCLUB_FAN_COUNTER', 0);
  VarSet('VAR_FANCLUB_LOSE_FAN_TIMER', 0);
}

/** 1:1 decomp `SetPlayerGotFirstFans` (field_specials.c:4271-4274):
 *    SET_TRAINER_FAN_CLUB_FLAG(FANCLUB_GOT_FIRST_FANS=7) = VAR_FANCLUB_FAN_COUNTER |= (1<<7).
 *  ⚠️ CORRECTED 1:1: the old registry impl wrote `trainerFanClub.flags` (bridge),
 *  inconsistent with the readers (IsFanClubMemberFanOfPlayer/GetNumFans/DidPlayerGetFirstFans)
 *  which read the bits of VAR_FANCLUB_FAN_COUNTER. Here = the real decomp bitfield. */
export function SetPlayerGotFirstFans(): void {
  VarSet('VAR_FANCLUB_FAN_COUNTER', (VarGet('VAR_FANCLUB_FAN_COUNTER') | (1 << 7)) & 0xFFFF);
}

/** 1:1 decomp `UpdateTrainerFanClubGameClear` (field_specials.c:3994-...): if GOT_FIRST_FANS
 *  is not set yet → SetPlayerGotFirstFans + SetInitialFansOfPlayer (SET MEMBER6/1/3 = bits
 *  13/8/10) + lose-timer = playTimeHours + clear FLAG_HIDE_FANCLUB_* + VAR_LILYCOVE_FAN_CLUB_STATE=1. */
export function UpdateTrainerFanClubGameClear(): void {
  let counter = VarGet('VAR_FANCLUB_FAN_COUNTER');
  if ((counter >> 7) & 1) return;  // GET_TRAINER_FAN_CLUB_FLAG(GOT_FIRST_FANS) → already done.
  counter |= (1 << 7);  // SetPlayerGotFirstFans.
  counter |= (1 << 13) | (1 << 8) | (1 << 10);  // SetInitialFansOfPlayer : MEMBER6/1/3.
  VarSet('VAR_FANCLUB_FAN_COUNTER', counter & 0xFFFF);
  VarSet('VAR_FANCLUB_LOSE_FAN_TIMER', gSaveBlock2Ptr.playTimeHours ?? 0);
  FlagClear('FLAG_HIDE_FANCLUB_OLD_LADY');
  FlagClear('FLAG_HIDE_FANCLUB_BOY');
  FlagClear('FLAG_HIDE_FANCLUB_LITTLE_BOY');
  FlagClear('FLAG_HIDE_FANCLUB_LADY');
  FlagClear('FLAG_HIDE_LILYCOVE_FAN_CLUB_INTERVIEWER');
  VarSet('VAR_LILYCOVE_FAN_CLUB_STATE', 1);
}

/** 1:1 decomp `BufferFanClubTrainerName` (field_specials.c:4180-...): buffers the name of a
 *  fan club member. Lilycove data/UI not ported → no-op (previous state preserved). */
export function BufferFanClubTrainerName(): void { /* no-op (Lilycove data not ported) */ }

/** 1:1 decomp `Script_TryGainNewFanFromCounter` (field_specials.c:4277-4280):
 *    return TryGainNewFanFromCounter(gSpecialVar_0x8004);  (return value always ignored).
 *  TryGainNewFanFromCounter (ported in secret-base.ts) DEFERRED here (avoid import cycle) → 0. */
export function Script_TryGainNewFanFromCounter(): number { return 0; }

// ─── Batch 7 — Cycling Road challenge + slot machine + IV rater + misc reads ────

/** 1:1 decomp `ResetCyclingRoadChallengeData` (field_specials.c:154-159):
 *    gBikeCyclingChallenge = FALSE; gBikeCollisions = 0; sBikeCyclingTimer = 0; */
export function ResetCyclingRoadChallengeData(): void {
  gBikeCycling.challenge = 0;
  gBikeCycling.collisions = 0;
  gBikeCycling.timer = 0;
}

/** 1:1 decomp `Special_BeginCyclingRoadChallenge` (field_specials.c:161-166):
 *    gBikeCyclingChallenge = TRUE; gBikeCollisions = 0; sBikeCyclingTimer = gMain.vblankCounter1;
 *  Adaptation: vblankCounter1 (frame counter) → performance.now()|0 (comparable monotonic timer). */
export function Special_BeginCyclingRoadChallenge(): void {
  gBikeCycling.challenge = 1;
  gBikeCycling.collisions = 0;
  gBikeCycling.timer = (performance.now() | 0) >>> 0;
}

/** 1:1 decomp `Special_ShowDiploma` (field_specials.c:141-...):
 *    SetMainCallback2(CB2_ShowDiploma); LockPlayerFieldControls();
 *  Debt R3: CB2_ShowDiploma (diploma screen UI) not ported → no-op + log. */
export function Special_ShowDiploma(): void {
  console.log('[special Special_ShowDiploma] debt R3 (cascade CB2_ShowDiploma diploma UI U-tier)');
}

/** 1:1 decomp `GetSlotMachineId` (field_specials.c:1289-...):
 *    rnd = dewfordTrends[0].trendiness + dewfordTrends[0].rand + sSlotMachineRandomSeeds[VAR_0x8004];
 *    if (IsPokeNewsActive(POKENEWS_GAME_CORNER)) return sSlotMachineServiceDayIds[rnd % 12];
 *    return sSlotMachineIds[rnd % 12];
 *  Picks the « luck » of a slot machine (Game Corner). PokeNews not ported →
 *  (pokeNews[] empty) → regular branch unless a GAME_CORNER+ACTIVE entry exists. */
export function GetSlotMachineId(): number {
  const UNLUCKIEST = 0, UNLUCKIER = 1, UNLUCKY = 2;
  const LUCKY = 3, LUCKIER = 4, LUCKIEST = 5;
  const seeds = [12, 2, 4, 5, 1, 8, 7, 11, 3, 10, 9, 6];
  const ids = [
    UNLUCKIEST, UNLUCKIER, UNLUCKIER,
    UNLUCKY, UNLUCKY, UNLUCKY,
    LUCKY, LUCKY, LUCKY,
    LUCKIER, LUCKIER, LUCKIEST,
  ];
  const serviceDayIds = [
    LUCKY, LUCKY, LUCKY, LUCKY, LUCKY, LUCKY,
    LUCKIER, LUCKIER, LUCKIER, LUCKIER,
    LUCKIEST, LUCKIEST,
  ];
  const slot = VarGet('VAR_0x8004');
  const trends = gSaveBlock1Ptr.dewfordTrends?.[0];
  if (!trends) return UNLUCKIEST;
  const rnd = ((trends.trendiness ?? 0) + (trends.rand ?? 0) + (seeds[slot] ?? 0)) >>> 0;
  // IsPokeNewsActive(POKENEWS_GAME_CORNER=2, STATE_ACTIVE=2) ; pokeNews not ported → empty.
  const pokeNews = gSaveBlock1Ptr.pokeNews ?? [];
  let pokeNewsActive = false;
  for (let i = 0; i < 16; i++) {
    const news = pokeNews[i];
    if (news?.kind === 2 && news?.state === 2) { pokeNewsActive = true; break; }
  }
  if (pokeNewsActive) return (serviceDayIds[rnd % 12] ?? 0) & 0xFFFF;
  return (ids[rnd % 12] ?? 0) & 0xFFFF;
}

/** 1:1 decomp `BufferVarsForIVRater` (field_specials.c:1969-...): IV Rater of Lavaridge —
 *  VAR_0x8005 = sum of the mon's 6 IVs (slot VAR_0x8004), VAR_0x8006/0x8007 = idx+value of
 *  the stat with the highest IV (tiebreak Random()&1). */
export function BufferVarsForIVRater(): void {
  const slot = VarGet('VAR_0x8004') ?? 0;
  const mon = gPlayerParty[slot];
  if (!mon || (GetMonData(mon, MON_DATA_SPECIES) as number) === 0) return;
  const ivStorage: number[] = [
    mon.hpIV, mon.attackIV, mon.defenseIV, mon.speedIV, mon.spAttackIV, mon.spDefenseIV,
  ];
  let sum = 0;
  for (let i = 0; i < 6; i++) sum += ivStorage[i];
  VarSet('VAR_0x8005', sum & 0xFFFF);
  let maxIdx = 0;
  let maxVal = ivStorage[0];
  for (let i = 1; i < 6; i++) {
    if (maxVal < ivStorage[i]) {
      maxIdx = i; maxVal = ivStorage[i];
    } else if (maxVal === ivStorage[i]) {
      if (Random() & 1) { maxIdx = i; maxVal = ivStorage[i]; }  // 1:1 tiebreak Random()&1.
    }
  }
  VarSet('VAR_0x8006', maxIdx);
  VarSet('VAR_0x8007', maxVal & 0xFFFF);
}

/** 1:1 decomp `GetBattleTowerSinglesStreak` (field_specials.c:1279-1282):
 *    return GetGameStat(GAME_STAT_BATTLE_TOWER_SINGLES_STREAK=32); (gameStats cleartext). */
export function GetBattleTowerSinglesStreak(): number {
  return (gSaveBlock1Ptr.gameStats?.[32] ?? 0) & 0xFFFF;
}

/** 1:1 decomp `GetSecretBaseNearbyMapName` (field_specials.c:1274-1277):
 *    GetMapName(gStringVar1, VarGet(VAR_SECRET_BASE_MAP), 0);
 *  ⚠️ DEFERRED no-op (the old globalThis bridge __game_bridge was never provided = same
 *  result: empty name). 3 confirmed blockers for a direct import of region_map.GetMapName:
 *    (1) CYCLE: `import './region_map'` here → TDZ `PALETTES_ALL` at boot (region_map is
 *        palette-coupled, and field_specials is imported early by bike.ts);
 *    (2) our GetMapName is STRING-keyed (`MAPSEC_<NAME>`) ≠ VAR_SECRET_BASE_MAP NUMERIC;
 *    (3) the secret base system that fills VAR_SECRET_BASE_MAP is not ported.
 *  To do together (numeric mapSec resolver + cycle via a provided bridge + secret_base). */
export function GetSecretBaseNearbyMapName(): void {
  setStringVar(1, '');
}

// ─── Batch 8 — PC storage (field_specials.c §1450, 3415) ──────────────────────
// (SetPCBoxToSendMon/GetPCBoxToSendMon live in pc-box.ts = leaf anti-cycle shared
//  with the GiveMonToPlayer flow; DoPCTurnOn/OffEffect in pc-anim.ts = tile-coupled anim.)

/** 1:1 decomp `ScriptCheckFreePokemonStorageSpace` (field_specials.c:1450):
 *    return CheckFreePokemonStorageSpace();  → gSpecialVar_Result = TRUE if a PC slot remains. */
export function ScriptCheckFreePokemonStorageSpace(): number {
  return CheckFreePokemonStorageSpace() ? 1 : 0;
}

/** 1:1 decomp `ShouldShowBoxWasFullMessage` (field_specials.c:3415-3426):
 *    if (!FlagGet(FLAG_SHOWN_BOX_WAS_FULL_MESSAGE))
 *      if (StorageGetCurrentBox() != VarGet(VAR_PC_BOX_TO_SEND_MON)) {
 *        FlagSet(FLAG_SHOWN_BOX_WAS_FULL_MESSAGE); return TRUE; }
 *    return FALSE;
 *  TRUE only once (flag-gated) when the caught mon lands in a DIFFERENT box from the PC cursor's
 *  box (current box full). Called by Cmd_givecaughtmon (battle) via
 *  globalThis.__ShouldShowBoxWasFullMessage (= boolean, cycle-safe) + by the special. */
export function ShouldShowBoxWasFullMessage(): number {
  if (!FlagGet('FLAG_SHOWN_BOX_WAS_FULL_MESSAGE')) {
    if (StorageGetCurrentBox() !== VarGet('VAR_PC_BOX_TO_SEND_MON')) {
      FlagSet('FLAG_SHOWN_BOX_WAS_FULL_MESSAGE');
      return 1;
    }
  }
  return 0;
}
// Keeps the battle hook (Cmd_givecaughtmon, battle_script_commands.c:10062): boolean.
(globalThis as Record<string, unknown>).__ShouldShowBoxWasFullMessage = () => ShouldShowBoxWasFullMessage() !== 0;

/** 1:1 decomp `bool8 IsDestinationBoxFull(void)` (field_specials.c:3428-3451):
 *  scans the current PC box then the following ones (wraps at TOTAL_BOXES_COUNT) until the
 *  first free SPECIES_NONE slot; updates VAR_PC_BOX_TO_SEND_MON and returns
 *  ShouldShowBoxWasFullMessage() (TRUE if the target box differs from the PC cursor).
 *  Consumed by DisplaySentToPCMessage (naming_screen.c:711) in the CAUGHT_MON full-party flow. */
export function IsDestinationBoxFull(): number {
  let box: number;
  let i: number;
  SetPCBoxToSendMon(VarGet('VAR_PC_BOX_TO_SEND_MON'));
  box = StorageGetCurrentBox();
  do {
    for (i = 0; i < IN_BOX_COUNT; i++) {
      if (GetBoxMonData(GetBoxedMonPtr(box, i), MON_DATA_SPECIES) === SPECIES_NONE) {
        if (GetPCBoxToSendMon() !== box)
          FlagClear('FLAG_SHOWN_BOX_WAS_FULL_MESSAGE');
        VarSet('VAR_PC_BOX_TO_SEND_MON', box);
        return ShouldShowBoxWasFullMessage();
      }
    }

    if (++box === TOTAL_BOXES_COUNT)
      box = 0;
  } while (box !== StorageGetCurrentBox());
  return 0;
}

// ─── Batch 9 — camera (field_specials.c §1251, 1263, 1470, 1672) ──────────────

/** 1:1 decomp `OffsetCameraForBattle` (field_specials.c:1672-1676):
 *    SetCameraPanningCallback(NULL); SetCameraPanning(8, 0);  (camera centering before the battle anim). */
export function OffsetCameraForBattle(): void {
  SetCameraPanningCallback(null);
  SetCameraPanning(8, 0);
}

// Task data for Task_ShakeCamera (1:1 field_specials.c:1463-1468):
//   data[0] tHorizontalPan · data[1] tDelayCounter · data[2] tNumShakes · data[3] tDelay · data[4] tVerticalPan
/** 1:1 decomp `ShakeCamera` (field_specials.c:1470-1480): creates Task_ShakeCamera (oscillates
 *  SetCameraPanning(±tH, ±tV) every tDelay frames, tNumShakes times) + PlaySE(SE_M_STRENGTH).
 *  Unlocks the legendary cinematics (Groudon/Kyogre/Rayquaza/Sootopolis) that do
 *  `special ShakeCamera` + `waitstate`: StopCameraShake re-enables the context at the end. */
export function ShakeCamera(): void {
  // Transpiler review: the task runtime pattern (t)=>fn(t.taskId) is MANDATORY (cf. braille_puzzles).
  const taskId = CreateTask((t: { taskId: number }) => Task_ShakeCamera(t.taskId), 9);
  gTasks[taskId].data[0] /* tHorizontalPan */ = VarGet('VAR_0x8005');
  gTasks[taskId].data[1] /* tDelayCounter */ = 0;
  gTasks[taskId].data[2] /* tNumShakes */ = VarGet('VAR_0x8006');
  gTasks[taskId].data[3] /* tDelay */ = VarGet('VAR_0x8007');
  gTasks[taskId].data[4] /* tVerticalPan */ = VarGet('VAR_0x8004');
  SetCameraPanningCallback(null);
  // 1:1 PlaySE(SE_M_STRENGTH) — via bridge __PlaySE (no ESM edge field_specials→sound).
  (globalThis as { __PlaySE?: (n: number) => void }).__PlaySE?.(SE_M_STRENGTH);
}

/** 1:1 decomp `Task_ShakeCamera` (field_specials.c:1482-1500). */
function Task_ShakeCamera(taskId: number): void {
  const task = gTasks[taskId];
  task.data[1] /* tDelayCounter */++;
  if (task.data[1] /* tDelayCounter */ % task.data[3] /* tDelay */ == 0)
  {
    task.data[1] /* tDelayCounter */ = 0;
    task.data[2] /* tNumShakes */--;
    task.data[0] /* tHorizontalPan */ = -task.data[0] /* tHorizontalPan */;
    task.data[4] /* tVerticalPan */ = -task.data[4] /* tVerticalPan */;
    SetCameraPanning(task.data[0] /* tHorizontalPan */, task.data[4] /* tVerticalPan */);
    if (task.data[2] /* tNumShakes */ == 0)
    {
      StopCameraShake(taskId);
      InstallCameraPanAheadCallback();
    }
  }
}

/** 1:1 decomp `StopCameraShake` (field_specials.c:1502-1506): DestroyTask + ScriptContext_Enable.
 *  ScriptContext_Enable re-enabled via globalThis bridge (anti-cycle field_specials→script); we also
 *  emit __SignalWaitState — our byte-VM `waitstate` resumes on this signal (pattern of
 *  braille_puzzles Task_SealedChamberShakingEffect). */
function StopCameraShake(taskId: number): void {
  DestroyTask(taskId);
  (globalThis as { __ScriptContext_Enable?: () => void }).__ScriptContext_Enable?.();
  (globalThis as { __SignalWaitState?: () => void }).__SignalWaitState?.();
}

/** 1:1 decomp `LOCALID_CAMERA` (include/constants/event_objects.h:303) = 127. */
const LOCALID_CAMERA = 127;

/** 1:1 decomp `void SpawnCameraObject(void)` (field_specials.c:1251-1261):
 *  ```c
 *  u8 obj = SpawnSpecialObjectEventParameterized(OBJ_EVENT_GFX_BOY_1,
 *                                                MOVEMENT_TYPE_FACE_DOWN,
 *                                                LOCALID_CAMERA,
 *                                                gSaveBlock1Ptr->pos.x + MAP_OFFSET,
 *                                                gSaveBlock1Ptr->pos.y + MAP_OFFSET,
 *                                                ELEVATION_DEFAULT);
 *  gObjectEvents[obj].invisible = TRUE;
 *  CameraObjectSetFollowedSpriteId(gObjectEvents[obj].spriteId);
 *  ```
 *  Spawns the CAMERA object event (BOY_1 rendered INVISIBLE) above the player, then redirects
 *  the CameraObject tracker (invisible sprite followed by the field camera, cf. field_camera
 *  InitCameraUpdateCallback) so that it follows THIS object event instead of the player. The
 *  script's `applymovement LOCALID_CAMERA, …` (cutscene pans) then moves the object event →
 *  the camera follows → travelling. The BOY_1 sprite must be preloaded (SYNC: our spawn reads
 *  the PNG from cache; preloaded at overworld load, cf. OverworldScene). */
export function SpawnCameraObject(): void {
  const obj = SpawnSpecialObjectEventParameterized(
    'OBJ_EVENT_GFX_BOY_1', 'MOVEMENT_TYPE_FACE_DOWN', LOCALID_CAMERA,
    gSaveBlock1Ptr.pos.x + MAP_OFFSET, gSaveBlock1Ptr.pos.y + MAP_OFFSET, ELEVATION_DEFAULT,
    'LOCALID_CAMERA',
  );
  if (obj >= OBJECT_EVENTS_COUNT) {
    // Rule 3: shout if the spawn fails (BOY_1 not in cache → PNG not preloaded, or
    // no free slot). The camera pan will be skipped (applymovement on an absent target = no-op).
    console.error('[SpawnCameraObject] spawn of the CAMERA object event failed (OBJ_EVENT_GFX_BOY_1 preloaded?) — camera travelling skipped');
    return;
  }
  gObjectEvents[obj].invisible = true;
  CameraObjectSetFollowedSpriteId(gObjectEvents[obj].spriteId);
}

/** 1:1 decomp `void RemoveCameraObject(void)` (field_specials.c:1263-1267):
 *  ```c
 *  CameraObjectSetFollowedSpriteId(GetPlayerAvatarSpriteId());
 *  RemoveObjectEventByLocalIdAndMap(LOCALID_CAMERA, gSaveBlock1Ptr->location.mapNum,
 *                                   gSaveBlock1Ptr->location.mapGroup);
 *  ```
 *  Re-attaches the tracker to the PLAYER sprite (CameraObjectReset snaps without a jump, delta 0)
 *  THEN despawns the CAMERA object event. Strict 1:1 order: redirect BEFORE despawn (the tracker
 *  never points at a destroyed sprite). N.B. the camera does not « come back » to the player here:
 *  the return is driven by an explicit `applymovement LOCALID_CAMERA, …PanBack…` from the script. */
export function RemoveCameraObject(): void {
  CameraObjectSetFollowedSpriteId(GetPlayerAvatarSpriteId());
  RemoveObjectEventByLocalIdAndMap(
    LOCALID_CAMERA, gSaveBlock1Ptr.location.mapNum, gSaveBlock1Ptr.location.mapGroup,
  );
}


// ─── PC turn on/off 1:1 (field_specials.c:986-1111) — formerly pc-anim.ts (batch 11) ──
// DoPCTurnOnEffect flickers the PC metatile 5 times. Engine adaptation kept:
// state machine ticked (TickPCAnim from the harness main loop) instead of the
// decomp tasks (PCTurnOnEffect_0/1) — task-based re-transcription = refinement.
// DoPCTurnOffEffect embeds the tileset reload against the magenta checkerboard (CAS 3,
// cf. memory diag-pc-center-magenta a1a04117).
import {
  MapGridSetMetatileIdAt as _MapGridSetMetatileIdAt_PCA, MAP_OFFSET as _MAP_OFFSET_PCA,
  gMapHeader as _gMapHeader_PCA, CopyMapTilesetsToVram as _CopyMapTilesetsToVram_PCA,
} from './fieldmap';
import { GetPlayerFacingDirection as _GetPlayerFacingDirection_PCA } from './field_player_avatar';
import { gSaveBlock1Ptr as _gSaveBlock1Ptr_PCA } from './engine/save/save-block-state';
import { VarGet as _VarGet_PCA } from './engine/script/script-vars';
import { DrawWholeMapView as _DrawWholeMapView_PCA } from './field_camera';
import {
  METATILE_Building_PC_On as _MT_PC_On_PCA, METATILE_Building_PC_Off as _MT_PC_Off_PCA,
  METATILE_BrendansMaysHouse_BrendanPC_On as _MT_BPC_On_PCA,
  METATILE_BrendansMaysHouse_BrendanPC_Off as _MT_BPC_Off_PCA,
  METATILE_BrendansMaysHouse_MayPC_On as _MT_MPC_On_PCA,
  METATILE_BrendansMaysHouse_MayPC_Off as _MT_MPC_Off_PCA,
} from '../include/constants/metatile_labels';
import {
  PC_LOCATION_OTHER as _PC_LOC_OTHER_PCA, PC_LOCATION_BRENDANS_HOUSE as _PC_LOC_BH_PCA,
  PC_LOCATION_MAYS_HOUSE as _PC_LOC_MH_PCA,
} from '../include/constants/field_specials';
import { DIR_NORTH as _DIR_NORTH_PCA, DIR_WEST as _DIR_WEST_PCA, DIR_EAST as _DIR_EAST_PCA } from '../include/global.fieldmap';

/** 1:1 decomp `fieldmap.h`: `MAPGRID_IMPASSABLE = MAPGRID_COLLISION_MASK = 0x0C00` (bits 10-11).
 *  AUDIT FIX: was 0x800 (bit 11 only) → collision=2 instead of 3 (full impassable). */
const MAPGRID_IMPASSABLE = 0x0C00;

interface PCAnimState {
  active: boolean;
  flickerCount: number;
  timer: number;
  isScreenOn: boolean;
}

const _state: PCAnimState = {
  active: false,
  flickerCount: 0,
  timer: 0,
  isScreenOn: false,
};

/** 1:1 decomp `DoPCTurnOnEffect` (field_specials.c:986-997). */
export function StartPCTurnOnEffect(): void {
  if (_state.active) return;  // 1:1 FuncIsActiveTask check (already running)
  _state.active = true;
  _state.flickerCount = 0;
  _state.timer = 0;
  _state.isScreenOn = false;
}

export function IsPCAnimRunning(): boolean {
  return _state.active;
}

/** 1:1 decomp `Task_PCTurnOnEffect` (field_specials.c:999-1004) + `PCTurnOnEffect`
 *  (1006-1044). Ticked each frame. Toggles the metatile every 6 frames for 5
 *  flickers, ends on ON. */
export function TickPCAnim(): void {
  if (!_state.active) return;
  if (_state.timer === 6) {
    _state.timer = 0;

    const dxdy = _computeDxDy();
    if (!dxdy) {
      // Unsupported direction (= player faces SOUTH?). Skip frame.
      return;
    }
    const { dx, dy } = dxdy;
    _setPCMetatile(_state.isScreenOn, dx, dy);
    // 1:1 decomp `_DrawWholeMapView_PCA()` (field_specials.c:1035) — re-renders the BG
    // overworld after the metatile change. 1:1 signature = no args (reads
    // _gSaveBlock1Ptr_PCA->pos.x/y + _gMapHeader_PCA.mapLayout internally). Before, it
    // was passed `gPlayerAvatar.x/y` → 1-tile visual offset when the player ≠
    // camera focus (user-flag "Using the PC temporarily moves us one
    // tile to the right" 2026-05-21).
    _DrawWholeMapView_PCA();

    _state.isScreenOn = !_state.isScreenOn;
    _state.flickerCount++;
    if (_state.flickerCount === 5) {
      _state.active = false;
    }
  }
  _state.timer++;
}

/** 1:1 decomp `DoPCTurnOffEffect` (field_specials.c:1073-1111). No flicker.
 *  Refresh BG via DrawWholeMapView (= 1:1 decomp _DrawWholeMapView_PCA() after setMetatile). */
export function DoPCTurnOffEffect(): void {
  const dxdy = _computeDxDy();
  if (!dxdy) return;
  const { dx, dy } = dxdy;
  _setPCMetatileToOff(dx, dy);
  // 🩸 Engine adaptation (SYMPTOM, not 1:1 — cf. memory diag-pc-center-magenta): the PC windows
  // (menu / multichoice « Which PC should be accessed? » / box screen) write into the VRAM area of the
  // field tileset (shared charBase 0) and corrupt tile 513 (border), revealing the magenta BG3
  // checkerboard outside the map on small maps (PC Center 14×9 < screen). We RELOAD the field tileset
  // here: DoPCTurnOffEffect is the common hook for ALL PCs (EventScript_TurnOffPC: disconnect AND
  // MULTI_B_PRESSED, + bedroom PC via TurnOffPlayerPC). Complements the Task_PCMainMenu STATE_FADE_IN
  // fix (return from the box screen).
  _CopyMapTilesetsToVram_PCA(_gMapHeader_PCA?.mapLayout ?? null);
  _DrawWholeMapView_PCA();
}

// ─── Internal helpers ──────────────────────────────────────────────────────

/** 1:1 decomp `PCTurnOnEffect` (lines 1015-1031): computes dx/dy from the player's direction. */
function _computeDxDy(): { dx: number; dy: number } | null {
  const facing = _GetPlayerFacingDirection_PCA();
  if (facing === _DIR_NORTH_PCA) return { dx: 0, dy: -1 };
  if (facing === _DIR_WEST_PCA)  return { dx: -1, dy: -1 };
  if (facing === _DIR_EAST_PCA)  return { dx: 1, dy: -1 };
  // DIR_SOUTH or others: decomp has no case → dx=0, dy=0 (= modifies the player's tile).
  // 1:1 decomp: dx=0 dy=0 by default (= initial values of the switch with no match).
  return { dx: 0, dy: 0 };
}

function _setPCMetatile(isScreenOn: boolean, dx: number, dy: number): void {
  // 1:1 decomp `PCTurnOnEffect_SetMetatile` (lines 1046-1070).
  const pcLocation = _getCurrentPCLocation();
  let metatileId = 0;
  if (isScreenOn) {
    // Currently ON, set to OFF
    if (pcLocation === _PC_LOC_OTHER_PCA)            metatileId = _MT_PC_Off_PCA;
    else if (pcLocation === _PC_LOC_BH_PCA) metatileId = _MT_BPC_Off_PCA;
    else if (pcLocation === _PC_LOC_MH_PCA)  metatileId = _MT_MPC_Off_PCA;
  } else {
    // Currently OFF, set to ON
    if (pcLocation === _PC_LOC_OTHER_PCA)            metatileId = _MT_PC_On_PCA;
    else if (pcLocation === _PC_LOC_BH_PCA) metatileId = _MT_BPC_On_PCA;
    else if (pcLocation === _PC_LOC_MH_PCA)  metatileId = _MT_MPC_On_PCA;
  }
  // 1:1 decomp: x + dx + _MAP_OFFSET_PCA, y + dy + _MAP_OFFSET_PCA.
  _MapGridSetMetatileIdAt_PCA(
    _gSaveBlock1Ptr_PCA.pos.x + dx + _MAP_OFFSET_PCA,
    _gSaveBlock1Ptr_PCA.pos.y + dy + _MAP_OFFSET_PCA,
    metatileId | MAPGRID_IMPASSABLE,
  );
}

function _setPCMetatileToOff(dx: number, dy: number): void {
  const pcLocation = _getCurrentPCLocation();
  let metatileId = 0;
  if (pcLocation === _PC_LOC_OTHER_PCA)            metatileId = _MT_PC_Off_PCA;
  else if (pcLocation === _PC_LOC_BH_PCA) metatileId = _MT_BPC_Off_PCA;
  else if (pcLocation === _PC_LOC_MH_PCA)  metatileId = _MT_MPC_Off_PCA;
  _MapGridSetMetatileIdAt_PCA(
    _gSaveBlock1Ptr_PCA.pos.x + dx + _MAP_OFFSET_PCA,
    _gSaveBlock1Ptr_PCA.pos.y + dy + _MAP_OFFSET_PCA,
    metatileId | MAPGRID_IMPASSABLE,
  );
}

/** Read VAR_0x8004 = PC_LOCATION_*. The decomp reads gSpecialVar_0x8004 which the
 *  script sets via setvar before the special. For PlayerPC (= 0 / OTHER) the script does
 *  not set it (= default 0). */
function _getCurrentPCLocation(): number {
  // The script sets VAR_0x8004 just before the special DoPCTurnOnEffect.
  // Read via gameState.getVar.
  const v = _VarGet_PCA('VAR_0x8004');
  // Fallback: if not set explicitly, look at the mapId to guess.
  if (v === 0) {
    const mapId = _gMapHeader_PCA?.id ?? '';
    if (mapId === 'MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F') return _PC_LOC_BH_PCA;
    if (mapId === 'MAP_LITTLEROOT_TOWN_MAYS_HOUSE_2F') return _PC_LOC_MH_PCA;
  }
  return v;
}

// ─── Mauville Gym puzzle 1:1 (field_specials.c:611-782) — electric barriers (gym, badge 3) ──
// The metatiles written (MapGridSetMetatileIdAt) are redrawn by the DrawWholeMapView special
// that the script chains (specials-registry). MAPGRID_IMPASSABLE = local const 0x0C00 above.
import { MapGridSetMetatileIdAt, MapGridGetMetatileIdAt, MAP_OFFSET } from './fieldmap';
import {
  METATILE_MauvilleGym_PressedSwitch, METATILE_MauvilleGym_RaisedSwitch,
  METATILE_MauvilleGym_GreenBeamH1_On, METATILE_MauvilleGym_GreenBeamH1_Off,
  METATILE_MauvilleGym_GreenBeamH2_On, METATILE_MauvilleGym_GreenBeamH2_Off,
  METATILE_MauvilleGym_GreenBeamH3_On, METATILE_MauvilleGym_GreenBeamH3_Off,
  METATILE_MauvilleGym_GreenBeamH4_On, METATILE_MauvilleGym_GreenBeamH4_Off,
  METATILE_MauvilleGym_RedBeamH1_On, METATILE_MauvilleGym_RedBeamH1_Off,
  METATILE_MauvilleGym_RedBeamH2_On, METATILE_MauvilleGym_RedBeamH2_Off,
  METATILE_MauvilleGym_RedBeamH3_On, METATILE_MauvilleGym_RedBeamH3_Off,
  METATILE_MauvilleGym_RedBeamH4_On, METATILE_MauvilleGym_RedBeamH4_Off,
  METATILE_MauvilleGym_GreenBeamV1_On, METATILE_MauvilleGym_GreenBeamV2_On,
  METATILE_MauvilleGym_RedBeamV1_On, METATILE_MauvilleGym_RedBeamV2_On,
  METATILE_MauvilleGym_PoleBottom_On, METATILE_MauvilleGym_PoleBottom_Off,
  METATILE_MauvilleGym_PoleTop_On, METATILE_MauvilleGym_PoleTop_Off,
  METATILE_MauvilleGym_FloorTile,
} from '../include/constants/metatile_labels';

/** 1:1 decomp `static const struct UCoords8 sMauvilleGymSwitchCoords[]` (field_specials.c:611-617). */
const sMauvilleGymSwitchCoords: readonly { x: number; y: number }[] = [
  { x: 0 + MAP_OFFSET, y: 15 + MAP_OFFSET },
  { x: 4 + MAP_OFFSET, y: 12 + MAP_OFFSET },
  { x: 3 + MAP_OFFSET, y:  9 + MAP_OFFSET },
  { x: 8 + MAP_OFFSET, y:  9 + MAP_OFFSET },
];

/** 1:1 decomp `MauvilleGymPressSwitch` (field_specials.c:619-630): presses the stepped-on switch
 *  (gSpecialVar_0x8004 = index) and raises the others. */
export function MauvilleGymPressSwitch(): void {
  for (let i = 0; i < sMauvilleGymSwitchCoords.length; i++) {
    if (i == VarGet('VAR_0x8004'))
      MapGridSetMetatileIdAt(sMauvilleGymSwitchCoords[i].x, sMauvilleGymSwitchCoords[i].y, METATILE_MauvilleGym_PressedSwitch);
    else
      MapGridSetMetatileIdAt(sMauvilleGymSwitchCoords[i].x, sMauvilleGymSwitchCoords[i].y, METATILE_MauvilleGym_RaisedSwitch);
  }
}

/** 1:1 decomp `MauvilleGymSetDefaultBarriers` (field_specials.c:632-724): resets the barriers to
 *  their default state (their alternate state is handled by EventScript_SetAltBarriers). */
export function MauvilleGymSetDefaultBarriers(): void {
  // All switches/barriers are within these coord ranges
  for (let y = 5 + MAP_OFFSET; y < 17 + MAP_OFFSET; y++) {
    for (let x = 0 + MAP_OFFSET; x < 9 + MAP_OFFSET; x++) {
      switch (MapGridGetMetatileIdAt(x, y)) {
        case METATILE_MauvilleGym_GreenBeamH1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH1_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamH2_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH2_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamH3_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH3_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamH4_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH4_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamH1_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH1_On);
          break;
        case METATILE_MauvilleGym_GreenBeamH2_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH2_On);
          break;
        case METATILE_MauvilleGym_GreenBeamH3_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH3_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_GreenBeamH4_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH4_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_RedBeamH1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH1_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH2_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH2_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH3_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH3_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH4_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH4_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH1_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH1_On);
          break;
        case METATILE_MauvilleGym_RedBeamH2_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH2_On);
          break;
        case METATILE_MauvilleGym_RedBeamH3_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH3_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_RedBeamH4_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH4_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_GreenBeamV1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_PoleBottom_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_GreenBeamV2_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_FloorTile);
          break;
        case METATILE_MauvilleGym_RedBeamV1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_PoleBottom_Off | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_RedBeamV2_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_FloorTile);
          break;
        case METATILE_MauvilleGym_PoleBottom_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamV1_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_FloorTile:
          if (MapGridGetMetatileIdAt(x, y - 1) == METATILE_MauvilleGym_GreenBeamV1_On)
            MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamV2_On | MAPGRID_IMPASSABLE);
          else
            MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamV2_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_PoleBottom_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamV1_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_PoleTop_Off:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_PoleTop_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_PoleTop_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_PoleTop_Off);
          break;
      }
    }
  }
}

/** 1:1 decomp `MauvilleGymDeactivatePuzzle` (field_specials.c:726-782): presses all the switches
 *  and deactivates all the barriers. */
export function MauvilleGymDeactivatePuzzle(): void {
  // 1:1: `const struct UCoords8 *switchCoords = sMauvilleGymSwitchCoords;` then `switchCoords++`
  // (i counts down, the pointer advances → coords[0..3] all pressed).
  let switchCoords = 0;
  for (let i = sMauvilleGymSwitchCoords.length - 1; i >= 0; i--) {
    MapGridSetMetatileIdAt(sMauvilleGymSwitchCoords[switchCoords].x, sMauvilleGymSwitchCoords[switchCoords].y, METATILE_MauvilleGym_PressedSwitch);
    switchCoords++;
  }
  for (let y = 5 + MAP_OFFSET; y < 17 + MAP_OFFSET; y++) {
    for (let x = 0 + MAP_OFFSET; x < 9 + MAP_OFFSET; x++) {
      switch (MapGridGetMetatileIdAt(x, y)) {
        case METATILE_MauvilleGym_GreenBeamH1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH1_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamH2_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH2_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamH3_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH3_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamH4_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_GreenBeamH4_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH1_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH2_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH2_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH3_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH3_Off);
          break;
        case METATILE_MauvilleGym_RedBeamH4_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_RedBeamH4_Off);
          break;
        case METATILE_MauvilleGym_GreenBeamV1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_PoleBottom_On | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_RedBeamV1_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_PoleBottom_Off | MAPGRID_IMPASSABLE);
          break;
        case METATILE_MauvilleGym_GreenBeamV2_On:
        case METATILE_MauvilleGym_RedBeamV2_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_FloorTile);
          break;
        case METATILE_MauvilleGym_PoleTop_On:
          MapGridSetMetatileIdAt(x, y, METATILE_MauvilleGym_PoleTop_Off);
          break;
      }
    }
  }
}

// ─── sPCBoxToSendMon 1:1 (field_specials.c:118 + 3405-3413) — formerly pc-box.ts (batch 11b) ──

/** 1:1 decomp `static EWRAM_DATA u8 sPCBoxToSendMon = 0` (field_specials.c:118). */
let sPCBoxToSendMon = 0;

/** 1:1 decomp `void SetPCBoxToSendMon(u8 boxId)` (field_specials.c:3405-3408). */
export function SetPCBoxToSendMon(boxId: number): void {
  sPCBoxToSendMon = boxId & 0xFF;
}

/** 1:1 decomp `u16 GetPCBoxToSendMon(void)` (field_specials.c:3410-3413). */
export function GetPCBoxToSendMon(): number {
  return sPCBoxToSendMon;
}

// ════════════════════════════════════════════════════════════════════════════
// ShowScrollableMultichoice 1:1 (field_specials.c:2264-2769) — VIS-8.
// Stands SOLO unlocked: Glass Workshop (SCROLL_MULTI_GLASS_WORKSHOP_VENDOR),
// Fan Club rater (POKEMON_FAN_CLUB_RATER), berry powder vendor
// (BERRY_POWDER_VENDOR). The Battle Frontier menus (BF_*) share this code but
// depend on frontier helpers (item icons, tutor window, exchange corner
// data) outside the VIS-8 scope → their internal guards are INERT (TODO-FRONTIER)
// and run ONLY for the BF_* menus (the solo menus never enter them).
//
// UI list: list_menu.ts, precedent ALREADY PORTED (decoration.ts AddDecorationItems*
// / move_relearner.ts: ListMenuInit + AddScrollIndicatorArrowPair + std window).
//
// Task data macros (field_specials.c:2248-2261):
//   data[0]  tMaxItemsOnScreen   data[1]  tNumItems     data[2]  tLeft
//   data[3]  tTop                data[4]  tWidth        data[5]  tHeight
//   data[6]  tKeepOpenAfterSelect data[7] tScrollOffset data[8]  tSelectedRow
//   data[11] tScrollMultiId      data[12] tScrollArrowId
//   data[13] tWindowId           data[14] tListTaskId   data[15] tTaskId
const T_MAX_ON_SCREEN = 0, T_NUM_ITEMS = 1, T_LEFT = 2, T_TOP = 3, T_WIDTH = 4, T_HEIGHT = 5;
const T_KEEP_OPEN = 6, T_SCROLL_OFFSET = 7, T_SELECTED_ROW = 8;
const T_SCROLL_MULTI_ID = 11, T_SCROLL_ARROW_ID = 12, T_WINDOW_ID = 13, T_LIST_TASK_ID = 14, T_TASK_ID = 15;

// 1:1 globals (field_specials.c:86-95).
let sScrollableMultichoice_ListMenuItem: ListMenuItem[] | null = null;
let sScrollableMultichoice_ScrollOffset = 0;
let sScrollableMultichoice_ItemSpriteId = MAX_SPRITES;
let sFrontierExchangeCorner_NeverRead = 0;
const gScrollableMultichoice_ListMenuTemplate: ListMenuTemplate = {
  items: [], moveCursorFunc: null, itemPrintFunc: null, totalItems: 0, maxShowed: 0,
  windowId: 0, header_X: 0, item_X: 0, cursor_X: 0, upText_Y: 0, cursorPal: 0, fillValue: 0,
  cursorShadowPal: 0, lettersSpacing: 0, itemVerticalPadding: 0, scrollMultiple: 0, fontId: 0, cursorKind: 0,
};

// 1:1 #define GFXTAG_MULTICHOICE_SCROLL_ARROWS 2000 / PALTAG… 100 (field_specials.c:71-72).
const GFXTAG_MULTICHOICE_SCROLL_ARROWS = 2000;
const PALTAG_MULTICHOICE_SCROLL_ARROWS = 100;

/** Anti-cycle bridge (like __ScriptContext_Enable): LockPlayerFieldControls
 *  (1:1 script.ts:240 = `_GLK.__sLockFieldControls = true`) without an ESM edge
 *  field_specials→script (module evaluated early by bike.ts). */
function _lockPlayerFieldControls(): void {
  (globalThis as Record<string, unknown>).__sLockFieldControls = true;
}
function _scriptContextEnable(): void {
  // 1:1 CloseScrollableMultichoice/ProcessInput ScriptContext_Enable(): re-enables the
  // context + releases the `waitstate` opcode (pattern of StopCameraShake field_specials.c:1505).
  (globalThis as { __ScriptContext_Enable?: () => void }).__ScriptContext_Enable?.();
  (globalThis as { __SignalWaitState?: () => void }).__SignalWaitState?.();
}
function _playSE(seId: number): void {
  (globalThis as { __PlaySE?: (n: number) => void }).__PlaySE?.(seId);
}

/** Wrapper task (t)=>fn(t.taskId) + tag funcRef for FindTaskIdByFunc
 *  (pattern of battle_transition.ts:391 _coreCreateTask). */
function _scrollMultiSetTaskFunc(taskId: number, fn: (taskId: number) => void): void {
  gTasks[taskId].func = (t: { taskId: number }) => fn(t.taskId);
  (gTasks[taskId] as unknown as { funcRef?: unknown }).funcRef = fn;
}

/** 1:1 decomp `void ShowScrollableMultichoice(void)` (field_specials.c:2264-2398). */
export function ShowScrollableMultichoice(): void {
  const gSpecialVar_0x8004 = VarGet('VAR_0x8004');
  const taskId = CreateTask((t: { taskId: number }) => Task_ShowScrollableMultichoice(t.taskId), 8);
  (gTasks[taskId] as unknown as { funcRef?: unknown }).funcRef = Task_ShowScrollableMultichoice;
  const task = gTasks[taskId];
  task.data[T_SCROLL_MULTI_ID] = gSpecialVar_0x8004;

  switch (gSpecialVar_0x8004) {
    case SCROLL_MULTI_NONE:
      task.data[T_MAX_ON_SCREEN] = 1;
      task.data[T_NUM_ITEMS] = 1;
      task.data[T_LEFT] = 1;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 1;
      task.data[T_HEIGHT] = 1;
      task.data[T_KEEP_OPEN] = 0; // FALSE
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_GLASS_WORKSHOP_VENDOR:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN - 1;
      task.data[T_NUM_ITEMS] = 8;
      task.data[T_LEFT] = 1;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 9;
      task.data[T_HEIGHT] = 10;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_POKEMON_FAN_CLUB_RATER:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 12;
      task.data[T_LEFT] = 1;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 7;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_1:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 11;
      task.data[T_LEFT] = 14;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 15;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_2:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 6;
      task.data[T_LEFT] = 14;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 15;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BF_EXCHANGE_CORNER_VITAMIN_VENDOR:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 7;
      task.data[T_LEFT] = 14;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 15;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BF_EXCHANGE_CORNER_HOLD_ITEM_VENDOR:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 10;
      task.data[T_LEFT] = 14;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 15;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BERRY_POWDER_VENDOR:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 12;
      task.data[T_LEFT] = 15;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 14;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BF_RECEPTIONIST:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 10;
      task.data[T_LEFT] = 17;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 11;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BF_MOVE_TUTOR_1:
    case SCROLL_MULTI_BF_MOVE_TUTOR_2:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 11;
      task.data[T_LEFT] = 15;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 14;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_SS_TIDAL_DESTINATION:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 7;
      task.data[T_LEFT] = 19;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 10;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    case SCROLL_MULTI_BATTLE_TENT_RULES:
      task.data[T_MAX_ON_SCREEN] = MAX_SCROLL_MULTI_ON_SCREEN;
      task.data[T_NUM_ITEMS] = 7;
      task.data[T_LEFT] = 17;
      task.data[T_TOP] = 1;
      task.data[T_WIDTH] = 12;
      task.data[T_HEIGHT] = 12;
      task.data[T_KEEP_OPEN] = 0;
      task.data[T_TASK_ID] = taskId;
      break;
    default:
      VarSet('VAR_RESULT', MULTI_B_PRESSED);
      DestroyTask(taskId);
      break;
  }
}

// 1:1 decomp `sScrollableMultichoiceOptions[][MAX_SCROLL_MULTI_LENGTH]`
// (field_specials.c:2400-2554). `gText_*` labels resolved LAZY via getString at the
// dereference (Proxy _gbaText trap: never getString at the module's top level).
const sScrollableMultichoiceOptions: string[][] = [];
sScrollableMultichoiceOptions[SCROLL_MULTI_NONE] = ['gText_Exit'];
sScrollableMultichoiceOptions[SCROLL_MULTI_GLASS_WORKSHOP_VENDOR] = [
  'gText_BlueFlute', 'gText_YellowFlute', 'gText_RedFlute', 'gText_WhiteFlute',
  'gText_BlackFlute', 'gText_PrettyChair', 'gText_PrettyDesk', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_POKEMON_FAN_CLUB_RATER] = [
  'gText_0Pts', 'gText_10Pts', 'gText_20Pts', 'gText_30Pts', 'gText_40Pts', 'gText_50Pts',
  'gText_60Pts', 'gText_70Pts', 'gText_80Pts', 'gText_90Pts', 'gText_100Pts', 'gText_QuestionMark',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_1] = [
  'gText_KissPoster16BP', 'gText_KissCushion32BP', 'gText_SmoochumDoll32BP', 'gText_TogepiDoll48BP',
  'gText_MeowthDoll48BP', 'gText_ClefairyDoll48BP', 'gText_DittoDoll48BP', 'gText_CyndaquilDoll80BP',
  'gText_ChikoritaDoll80BP', 'gText_TotodileDoll80BP', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_2] = [
  'gText_LaprasDoll128BP', 'gText_SnorlaxDoll128BP', 'gText_VenusaurDoll256BP',
  'gText_CharizardDoll256BP', 'gText_BlastoiseDoll256BP', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BF_EXCHANGE_CORNER_VITAMIN_VENDOR] = [
  'gText_Protein1BP', 'gText_Calcium1BP', 'gText_Iron1BP', 'gText_Zinc1BP',
  'gText_Carbos1BP', 'gText_HpUp1BP', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BF_EXCHANGE_CORNER_HOLD_ITEM_VENDOR] = [
  'gText_Leftovers48BP', 'gText_WhiteHerb48BP', 'gText_QuickClaw48BP', 'gText_MentalHerb48BP',
  'gText_BrightPowder64BP', 'gText_ChoiceBand64BP', 'gText_KingsRock64BP', 'gText_FocusBand64BP',
  'gText_ScopeLens64BP', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BERRY_POWDER_VENDOR] = [
  'gText_EnergyPowder50', 'gText_EnergyRoot80', 'gText_HealPowder50', 'gText_RevivalHerb300',
  'gText_Protein1000', 'gText_Iron1000', 'gText_Carbos1000', 'gText_Calcium1000',
  'gText_Zinc1000', 'gText_HPUp1000', 'gText_PPUp3000', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BF_RECEPTIONIST] = [
  'gText_BattleTower2', 'gText_BattleDome', 'gText_BattlePalace', 'gText_BattleArena',
  'gText_BattleFactory', 'gText_BattlePike', 'gText_BattlePyramid', 'gText_RankingHall',
  'gText_ExchangeService', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BF_MOVE_TUTOR_1] = [
  'gText_Softboiled16BP', 'gText_SeismicToss24BP', 'gText_DreamEater24BP', 'gText_MegaPunch24BP',
  'gText_MegaKick48BP', 'gText_BodySlam48BP', 'gText_RockSlide48BP', 'gText_Counter48BP',
  'gText_ThunderWave48BP', 'gText_SwordsDance48BP', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BF_MOVE_TUTOR_2] = [
  'gText_DefenseCurl16BP', 'gText_Snore24BP', 'gText_MudSlap24BP', 'gText_Swift24BP',
  'gText_IcyWind24BP', 'gText_Endure48BP', 'gText_PsychUp48BP', 'gText_IcePunch48BP',
  'gText_ThunderPunch48BP', 'gText_FirePunch48BP', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_SS_TIDAL_DESTINATION] = [
  'gText_SlateportCity', 'gText_BattleFrontier', 'gText_SouthernIsland', 'gText_NavelRock',
  'gText_BirthIsland', 'gText_FarawayIsland', 'gText_Exit',
];
sScrollableMultichoiceOptions[SCROLL_MULTI_BATTLE_TENT_RULES] = [
  'gText_BattleTrainers', 'gText_BattleBasics', 'gText_PokemonNature', 'gText_PokemonMoves',
  'gText_Underpowered', 'gText_WhenInDanger', 'gText_Exit',
];

/** 1:1 decomp `static void Task_ShowScrollableMultichoice(u8 taskId)` (field_specials.c:2556-2604). */
function Task_ShowScrollableMultichoice(taskId: number): void {
  const gSpecialVar_0x8004 = VarGet('VAR_0x8004');
  let width = 0;
  const task = gTasks[taskId];

  _lockPlayerFieldControls();
  sScrollableMultichoice_ScrollOffset = 0;
  sScrollableMultichoice_ItemSpriteId = MAX_SPRITES;
  FillFrontierExchangeCornerWindowAndItemIcon(task.data[T_SCROLL_MULTI_ID], 0);
  ShowBattleFrontierTutorWindow(task.data[T_SCROLL_MULTI_ID], 0);
  sScrollableMultichoice_ListMenuItem = new Array(task.data[T_NUM_ITEMS]);
  sFrontierExchangeCorner_NeverRead = 0;
  InitScrollableMultichoice();

  for (let i = 0; i < task.data[T_NUM_ITEMS]; i++) {
    const text = getString(sScrollableMultichoiceOptions[gSpecialVar_0x8004][i]);
    sScrollableMultichoice_ListMenuItem[i] = { name: text, id: i };
    width = DisplayTextAndGetWidth(text, width);
  }

  task.data[T_WIDTH] = ConvertPixelWidthToTileWidth(width);

  if (task.data[T_LEFT] + task.data[T_WIDTH] > MAX_MULTICHOICE_WIDTH + 1) {
    const adjustedLeft = MAX_MULTICHOICE_WIDTH + 1 - task.data[T_WIDTH];
    if (adjustedLeft < 0)
      task.data[T_LEFT] = 0;
    else
      task.data[T_LEFT] = adjustedLeft;
  }

  const template = CreateWindowTemplate(0, task.data[T_LEFT], task.data[T_TOP], task.data[T_WIDTH], task.data[T_HEIGHT], 0xF, 0x64);
  const windowId = AddWindow(template);
  task.data[T_WINDOW_ID] = windowId;
  SetStandardWindowBorderStyle(windowId, false);

  gScrollableMultichoice_ListMenuTemplate.totalItems = task.data[T_NUM_ITEMS];
  gScrollableMultichoice_ListMenuTemplate.maxShowed = task.data[T_MAX_ON_SCREEN];
  gScrollableMultichoice_ListMenuTemplate.windowId = task.data[T_WINDOW_ID];

  ScrollableMultichoice_UpdateScrollArrows(taskId);
  task.data[T_LIST_TASK_ID] = ListMenuInit(gScrollableMultichoice_ListMenuTemplate, task.data[T_SCROLL_OFFSET], task.data[T_SELECTED_ROW]);
  ScheduleBgCopyTilemapToVram(0);
  _scrollMultiSetTaskFunc(taskId, ScrollableMultichoice_ProcessInput);
}

/** 1:1 decomp `static void InitScrollableMultichoice(void)` (field_specials.c:2606-2626). */
function InitScrollableMultichoice(): void {
  gScrollableMultichoice_ListMenuTemplate.items = sScrollableMultichoice_ListMenuItem!;
  gScrollableMultichoice_ListMenuTemplate.moveCursorFunc = ScrollableMultichoice_MoveCursor;
  gScrollableMultichoice_ListMenuTemplate.itemPrintFunc = null;
  gScrollableMultichoice_ListMenuTemplate.totalItems = 1;
  gScrollableMultichoice_ListMenuTemplate.maxShowed = 1;
  gScrollableMultichoice_ListMenuTemplate.windowId = 0;
  gScrollableMultichoice_ListMenuTemplate.header_X = 0;
  gScrollableMultichoice_ListMenuTemplate.item_X = 8;
  gScrollableMultichoice_ListMenuTemplate.cursor_X = 0;
  gScrollableMultichoice_ListMenuTemplate.upText_Y = 1;
  gScrollableMultichoice_ListMenuTemplate.cursorPal = 2;
  gScrollableMultichoice_ListMenuTemplate.fillValue = 1;
  gScrollableMultichoice_ListMenuTemplate.cursorShadowPal = 3;
  gScrollableMultichoice_ListMenuTemplate.lettersSpacing = 0;
  gScrollableMultichoice_ListMenuTemplate.itemVerticalPadding = 0;
  gScrollableMultichoice_ListMenuTemplate.scrollMultiple = LIST_NO_MULTIPLE_SCROLL;
  gScrollableMultichoice_ListMenuTemplate.fontId = FONT_NORMAL;
  gScrollableMultichoice_ListMenuTemplate.cursorKind = CURSOR_BLACK_ARROW;
}

/** 1:1 decomp `static void ScrollableMultichoice_MoveCursor(s32 itemIndex, bool8 onInit,
 *  struct ListMenu *list)` (field_specials.c:2628-2645). TS list_menu signatures:
 *  ListMenuGetScrollAndRow → {scrollOffset,…} ; ListMenuGetCurrentItemArrayId → number. */
function ScrollableMultichoice_MoveCursor(_itemIndex: number, _onInit: boolean, _list: unknown): void {
  _playSE(SE_SELECT);
  const taskId = FindTaskIdByFunc(ScrollableMultichoice_ProcessInput);
  if (taskId !== TASK_NONE) {
    const task = gTasks[taskId];
    sScrollableMultichoice_ScrollOffset = ListMenuGetScrollAndRow(task.data[T_LIST_TASK_ID]).scrollOffset;
    const selection = ListMenuGetCurrentItemArrayId(task.data[T_LIST_TASK_ID]);
    HideFrontierExchangeCornerItemIcon(task.data[T_SCROLL_MULTI_ID], sFrontierExchangeCorner_NeverRead);
    FillFrontierExchangeCornerWindowAndItemIcon(task.data[T_SCROLL_MULTI_ID], selection);
    ShowBattleFrontierTutorMoveDescription(task.data[T_SCROLL_MULTI_ID], selection);
    sFrontierExchangeCorner_NeverRead = selection;
  }
}

/** 1:1 decomp `static void ScrollableMultichoice_ProcessInput(u8 taskId)` (field_specials.c:2647-2682). */
function ScrollableMultichoice_ProcessInput(taskId: number): void {
  const task = gTasks[taskId];
  const input = ListMenu_ProcessInput(task.data[T_LIST_TASK_ID]);

  switch (input) {
    case LIST_NOTHING_CHOSEN:
      break;
    case LIST_CANCEL:
      VarSet('VAR_RESULT', MULTI_B_PRESSED);
      _playSE(SE_SELECT);
      CloseScrollableMultichoice(taskId);
      break;
    default:
      VarSet('VAR_RESULT', input);
      _playSE(SE_SELECT);
      if (!task.data[T_KEEP_OPEN]) {
        CloseScrollableMultichoice(taskId);
      } else if (input === task.data[T_NUM_ITEMS] - 1) {
        // Selected option was the last one (Exit)
        CloseScrollableMultichoice(taskId);
      } else {
        // Handle selection while keeping the menu open (never reached: tKeepOpenAfterSelect
        // FALSE for all the Emerald scrollable multichoices).
        ScrollableMultichoice_RemoveScrollArrows(taskId);
        _scrollMultiSetTaskFunc(taskId, Task_ScrollableMultichoice_WaitReturnToList);
        _scriptContextEnable();
      }
      break;
  }
}

/** 1:1 decomp `static void CloseScrollableMultichoice(u8 taskId)` (field_specials.c:2684-2701). */
function CloseScrollableMultichoice(taskId: number): void {
  const task = gTasks[taskId];
  const selection = ListMenuGetCurrentItemArrayId(task.data[T_LIST_TASK_ID]);
  HideFrontierExchangeCornerItemIcon(task.data[T_SCROLL_MULTI_ID], selection);
  ScrollableMultichoice_RemoveScrollArrows(taskId);
  DestroyListMenuTask(task.data[T_LIST_TASK_ID]);
  sScrollableMultichoice_ListMenuItem = null; // 1:1 Free(sScrollableMultichoice_ListMenuItem)
  ClearStdWindowAndFrameToTransparent(task.data[T_WINDOW_ID], true);
  FillWindowPixelBuffer(task.data[T_WINDOW_ID], PIXEL_FILL(0));
  CopyWindowToVram(task.data[T_WINDOW_ID], COPYWIN_GFX);
  RemoveWindow(task.data[T_WINDOW_ID]);
  DestroyTask(taskId);
  _scriptContextEnable();
}

// 1:1 decomp field_specials.c:2703-2712 — never run, tKeepOpenAfterSelect FALSE everywhere.
/** 1:1 decomp `static void Task_ScrollableMultichoice_WaitReturnToList(u8 taskId)`. */
function Task_ScrollableMultichoice_WaitReturnToList(taskId: number): void {
  switch (gTasks[taskId].data[T_KEEP_OPEN]) {
    case 1:
    default:
      break;
    case 2:
      gTasks[taskId].data[T_KEEP_OPEN] = 1;
      _scrollMultiSetTaskFunc(taskId, Task_ScrollableMultichoice_ReturnToList);
      break;
  }
}

/** 1:1 decomp `void ScrollableMultichoice_TryReturnToList(void)` (field_specials.c:2714-2721).
 *  Never called (persistent-menu path unused in Emerald solo). */
export function ScrollableMultichoice_TryReturnToList(): void {
  const taskId = FindTaskIdByFunc(Task_ScrollableMultichoice_WaitReturnToList);
  if (taskId === TASK_NONE)
    _scriptContextEnable();
  else
    gTasks[taskId].data[T_KEEP_OPEN]++; // Return to list
}

/** 1:1 decomp `static void Task_ScrollableMultichoice_ReturnToList(u8 taskId)` (field_specials.c:2723-2728). */
function Task_ScrollableMultichoice_ReturnToList(taskId: number): void {
  _lockPlayerFieldControls();
  ScrollableMultichoice_UpdateScrollArrows(taskId);
  _scrollMultiSetTaskFunc(taskId, ScrollableMultichoice_ProcessInput);
}

/** 1:1 decomp `static void ScrollableMultichoice_UpdateScrollArrows(u8 taskId)` (field_specials.c:2730-2762). */
function ScrollableMultichoice_UpdateScrollArrows(taskId: number): void {
  // 1:1 static const struct ScrollArrowsTemplate sScrollableMultichoice_ScrollArrowsTemplate.
  const task = gTasks[taskId];
  const template: ScrollArrowsTemplate = {
    firstArrowType: SCROLL_ARROW_UP,
    firstX: 0,
    firstY: 0,
    secondArrowType: SCROLL_ARROW_DOWN,
    secondX: 0,
    secondY: 0,
    fullyUpThreshold: 0,
    fullyDownThreshold: 0,
    tileTag: GFXTAG_MULTICHOICE_SCROLL_ARROWS,
    palTag: PALTAG_MULTICHOICE_SCROLL_ARROWS,
    palNum: 0,
  };
  if (task.data[T_MAX_ON_SCREEN] !== task.data[T_NUM_ITEMS]) {
    template.firstX = Math.trunc(task.data[T_WIDTH] / 2) * 8 + 12 + (task.data[T_LEFT] - 1) * 8;
    template.firstY = 8;
    template.secondX = Math.trunc(task.data[T_WIDTH] / 2) * 8 + 12 + (task.data[T_LEFT] - 1) * 8;
    template.secondY = task.data[T_HEIGHT] * 8 + 10;
    template.fullyUpThreshold = 0;
    template.fullyDownThreshold = task.data[T_NUM_ITEMS] - task.data[T_MAX_ON_SCREEN];
    task.data[T_SCROLL_ARROW_ID] = AddScrollIndicatorArrowPair(template, () => sScrollableMultichoice_ScrollOffset);
  }
}

/** 1:1 decomp `static void ScrollableMultichoice_RemoveScrollArrows(u8 taskId)` (field_specials.c:2764-2769). */
function ScrollableMultichoice_RemoveScrollArrows(taskId: number): void {
  const task = gTasks[taskId];
  if (task.data[T_MAX_ON_SCREEN] !== task.data[T_NUM_ITEMS])
    RemoveScrollIndicatorArrowPair(task.data[T_SCROLL_ARROW_ID]);
}

// ── Frontier helpers (field_specials.c:2991-3200) — INERT for VIS-8 ──────────
// The solo menus (GLASS/FAN_CLUB/BERRY_POWDER) NEVER enter these guards
// (BF_* bounds). The frontier body (exchange-corner descriptions, item icons,
// tutor window + move descriptions) depends on battle_frontier_exchange_corner.h,
// AddItemIconSprite/AddDecorationIconObject and the tutor tables — outside
// VIS-8. To be ported in a dedicated FRONTIER wave. TODO-FRONTIER.

/** 1:1 decomp `static void FillFrontierExchangeCornerWindowAndItemIcon(u16 menu, u16 selection)`
 *  (field_specials.c:2991-3036) — guard BF exchange corner; body INERT (TODO-FRONTIER). */
function FillFrontierExchangeCornerWindowAndItemIcon(menu: number, _selection: number): void {
  if (menu >= SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_1 && menu <= SCROLL_MULTI_BF_EXCHANGE_CORNER_HOLD_ITEM_VENDOR) {
    // TODO-FRONTIER: FillWindowPixelRect + AddTextPrinterParameterized2(descriptions) +
    // ShowFrontierExchangeCornerItemIcon / AddDecorationIconObject. Outside the solo VIS-8 scope.
  }
}

/** 1:1 decomp `static void HideFrontierExchangeCornerItemIcon(u16 menu, u16 unused)`
 *  (field_specials.c:3052-3068) — guard sprite + BF exchange corner; body INERT. */
function HideFrontierExchangeCornerItemIcon(menu: number, _unused: number): void {
  if (sScrollableMultichoice_ItemSpriteId !== MAX_SPRITES) {
    switch (menu) {
      case SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_1:
      case SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_2:
      case SCROLL_MULTI_BF_EXCHANGE_CORNER_VITAMIN_VENDOR:
      case SCROLL_MULTI_BF_EXCHANGE_CORNER_HOLD_ITEM_VENDOR:
        // TODO-FRONTIER: DestroySpriteAndFreeResources(&gSprites[sScrollableMultichoice_ItemSpriteId]).
        break;
    }
    sScrollableMultichoice_ItemSpriteId = MAX_SPRITES;
  }
}

/** 1:1 decomp `static void ShowBattleFrontierTutorWindow(u8 menu, u16 selection)`
 *  (field_specials.c:3105-3127) — guard BF move tutor; body INERT (TODO-FRONTIER). */
function ShowBattleFrontierTutorWindow(menu: number, _selection: number): void {
  if (menu === SCROLL_MULTI_BF_MOVE_TUTOR_1 || menu === SCROLL_MULTI_BF_MOVE_TUTOR_2) {
    // TODO-FRONTIER: AddWindow(sBattleFrontierTutor_WindowTemplate) + SetStandardWindowBorderStyle
    // + ShowBattleFrontierTutorMoveDescription. Outside the solo VIS-8 scope.
  }
}

/** 1:1 decomp `static void ShowBattleFrontierTutorMoveDescription(u8 menu, u16 selection)`
 *  (field_specials.c:3129+) — guard BF move tutor; body INERT (TODO-FRONTIER). */
function ShowBattleFrontierTutorMoveDescription(menu: number, _selection: number): void {
  if (menu === SCROLL_MULTI_BF_MOVE_TUTOR_1 || menu === SCROLL_MULTI_BF_MOVE_TUTOR_2) {
    // TODO-FRONTIER: FillWindowPixelRect + AddTextPrinterParameterized2(gBattleFrontier_TutorMoveDescriptions).
  }
}
