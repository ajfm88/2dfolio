/**
 * boot-mode.ts — boot dispatcher: `?nointro` / existing save / new game.
 *
 * Decides where the player spawns at boot, based on:
 *   1. URL param `?nointro` → quick preset (Test/Male/full bag) at post-cinematic.
 *   2. localStorage existing save → resume from saved map+coords.
 *   3. Default → new game cinematic (= truck spawn).
 *
 * 1:1 decomp, in parallel:
 *   - "existing save" ≈ `gSaveBlock1Ptr->location` + `gSaveBlock2Ptr` loaded
 *     from SRAM (= `LoadGameSave` + `CB2_ContinueSavedGame`).
 *   - "new game" ≈ `Sav2_ClearSetDefault` + `WarpToTruck` (new_game.c:127).
 *   - "?nointro" = dev shortcut with no decomp equivalent; presets the flags/vars
 *     that the decomp would set after truck → mom → clock → running shoes.
 *
 * Phase 4.10 demo: essential for quickly testing the post-intro state
 * without replaying the truck cinematic each session (= user feedback session 117).
 */
import { SetSaveLocked } from '../../src/save';
import { FlagSet, VarSet } from '../../src/engine/script/script-vars';
import { HasValidSave, LoadGameSave, ResetSaveBlocks, SAVE_STATUS_OK } from '../../src/save';
import { SetDynamicWarp } from '../../src/overworld';
import { GetCurrentMap } from '../../src/load_save';
import { SetObjEventTemplateCoords } from '../../src/load_save';
import { UseContinueGameWarp, ClearContinueGameWarpStatus } from '../../src/load_save';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from '../../src/engine/save/save-block-state';
import { CreateEgg, GetDaycareData } from '../../src/daycare';
import { MALE, FEMALE } from '../runtime/decomp-globals';
import { NewGameInit } from '../../src/engine/save/new-game-flags';
import { PlayTimeCounter_Start } from '../../src/play_time';
import { GetPlayerNameString } from '../../src/text';
import { AddBagItem, DEBUG_ExpandBagToFit } from '../../src/engine/bag/bag';
import { DIR_SOUTH, DIR_NORTH } from '../../include/global.fieldmap';
import { loadItemsTable, getAllItemKeys, type ItemDef } from '../runtime/data-tables';
import { createTestMon, GiveMonToPlayer, CalculatePlayerPartyCount, CopyMonToPC } from '../../src/engine/battle/party-storage';
import { loadGameData, getSpeciesInfo, getExperienceForLevel } from '../../src/engine/data/game-data';
import { resolveDecompConstant } from '../runtime/decomp-constants';
import { GetSetPokedexFlag } from '../../src/pokedex';
import { SpeciesToNationalPokedexNum } from '../../src/pokemon';
import { FLAG_SET_SEEN, FLAG_SET_CAUGHT } from '../../include/pokedex';

const ITEMS_JSON_URL = '/decomp/em/items.json';

/** Describes the initial spawn at boot (= returned by `decideBootMode`). */
export interface BootSpawn {
  mapId: string;
  x: number;
  y: number;
  facing: number;
  /** "nointro" | "resume" | "newgame" — for log/debug. */
  mode: 'nointro' | 'resume' | 'newgame';
}

/**
 * Preloads the item table (= items.json) via fetch + loadItemsTable.
 *
 * Required BEFORE `decideBootMode` when `?nointro` is active (= AddBagItem
 * looks up `getItem(itemKey).pocket`, which returns undefined if not loaded).
 *
 * Idempotent: calling it multiple times does not re-fetch (= check the
 * loadItemsTable side effect via getItem returning a known item id).
 */
export async function preloadBootData(): Promise<void> {
  // Preloads the game-data (= species info + experienceTables) BEFORE
  // `decideBootMode`. CRITICAL for the `?nointro`/`?debug` party injected in
  // the synchronous preset (= createPokemonInstance reads `globalThis.__game_data`
  // for `getExperienceForLevel(growthRate, level)` → initial currentExp 1:1
  // decomp `CreateMon`/`CalculateMonStats`). Without it the boot party is born with
  // currentExp=0 (= XP bar frozen in battle/summary) + growthRate fallback.
  // Same exposure as battle-flow.ts (CB2_InitBattleInternal).
  try {
    await loadGameData();
    const gameData = await import('../../src/engine/data/game-data');
    (globalThis as { __game_data?: unknown }).__game_data = gameData;
  } catch (e) {
    console.warn('[boot-mode] preloadBootData: game-data load failed', e);
  }
  try {
    const resp = await fetch(ITEMS_JSON_URL);
    if (!resp.ok) {
      console.warn(`[boot-mode] preloadBootData: fetch failed ${resp.status}`);
      return;
    }
    const json = await resp.json() as Record<string, ItemDef>;
    loadItemsTable(json);
    console.log(`[boot-mode] preloadBootData: ${Object.keys(json).length} items loaded`);
  } catch (e) {
    console.warn('[boot-mode] preloadBootData failed', e);
  }
}

/** Reads `?debug` from the current URL (= true if present).
 *  `?debug` = full test preset: all the game's items, all flags
 *  (dex/pokemon/dash), Littleroot Town in front of the player's house.
 *  Renamed 2026-05-11 (formerly `?nointro` extended): split into 2 params because the
 *  full preset ≠ "skip intro and load save". */
export function hasDebugParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    return url.searchParams.has('debug');
  } catch { return false; }
}

/** Reads `?nointro` from the current URL (= true if present).
 *  `?nointro` = just load the existing save directly without the title screen
 *  (= automatic Continue). If there is no valid save → fallback to the new game truck. */
export function hasNoIntroParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    return url.searchParams.has('nointro');
  } catch { return false; }
}

/** Reads `?truck` from the current URL (= dev shortcut to test the cinematic). */
export function hasTruckParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    return url.searchParams.has('truck');
  } catch { return false; }
}

/** Reads `?clock` from the current URL (= dev shortcut: full preset + spawn
 *  IN FRONT OF the wall clock (player's house 2F) facing NORTH, to test
 *  CB2_ViewWallClock by pressing A. SRAM locked like the other test modes). */
export function hasClockParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    return url.searchParams.has('clock');
  } catch { return false; }
}

/**
 * Applies the `?nointro` preset:
 *   - If an existing save: preserves playerName + gender (= continue from where).
 *     Otherwise: default 'PLAYER' / MALE (= 1:1 decomp default placeholder).
 *   - Sets NewGame flags (= 159 FLAG_HIDE_*).
 *   - Bag: 5× POKE BALL + 5× POTION.
 *   - FlagSet FLAG_SYS_B_DASH (= running shoes equipped).
 *   - Vars LITTLEROOT_INTRO_STATE = 6 (post-intro), LITTLEROOT_TOWN_STATE = 4.
 *   - Save persisted.
 *
 *  User feedback session 121: "Also our name is replaced by 'Test',
 *  probably a leftover from the tests etc, remove it". The hardcoded "Test" that was
 *  applied on every ?nointro reset was a source of confusion (= overwrote the
 *  Birch name). Now ?nointro preserves the existing name if present.
 */
function applyNoIntroPreset(): void {
  // Preserve existing playerName/gender if a valid save existed.
  const existingNameStr = GetPlayerNameString();   // decoded ('' if empty) — detects a REAL name
  const existingGender = gSaveBlock2Ptr.playerGender;
  // 1:1 decomp: NewGameInitData does NOT reset the options (only the cold boot
  // Sav2_ClearSetDefault sets them to defaults). Preserve them across reset()
  // like playerName/gender (bug #5: options reset in front of the prof).
  // Direct snapshot from gSaveBlock2Ptr (= 1:1 decomp fields).
  const existingOptions = {
    textSpeed: gSaveBlock2Ptr.optionsTextSpeed ?? 0,
    battleSceneOff: gSaveBlock2Ptr.optionsBattleSceneOff ?? 0,
    battleStyle: gSaveBlock2Ptr.optionsBattleStyle ?? 0,
    sound: gSaveBlock2Ptr.optionsSound ?? 0,
    buttonMode: gSaveBlock2Ptr.optionsButtonMode ?? 0,
    windowFrameType: gSaveBlock2Ptr.optionsWindowFrameType ?? 0,
  };
  // 1:1 decomp `Sav2_ClearSetDefault`, but we restore the preserved fields.
  ResetSaveBlocks();
  gSaveBlock2Ptr.optionsTextSpeed = existingOptions.textSpeed;
  gSaveBlock2Ptr.optionsBattleSceneOff = existingOptions.battleSceneOff;
  gSaveBlock2Ptr.optionsBattleStyle = existingOptions.battleStyle;
  gSaveBlock2Ptr.optionsSound = existingOptions.sound;
  gSaveBlock2Ptr.optionsButtonMode = existingOptions.buttonMode;
  gSaveBlock2Ptr.optionsWindowFrameType = existingOptions.windowFrameType;
  // Session name: preserves a REAL existing name (player who went through the intro/naming),
  // otherwise names the debug character 'UNDI'. ⚠️ An EMPTY name is `[EOS]` (array truthy ≠
  // 'PLAYER') → the old check "preserved" it wrongly (= empty name → fallback 'UNDI'
  // at START). We decode via GetPlayerNameString ('' if empty).
  const hadRealName = existingNameStr !== '' && existingNameStr !== 'PLAYER'
    && existingNameStr !== 'DEBUG' && existingNameStr !== 'UNDI';
  gSaveBlock2Ptr.playerGender = hadRealName ? existingGender : MALE;
  // 1:1 decomp `RunScriptImmediately(EventScript_ResetAllMapFlags)` at the very start
  // of a new game. Without it the hidden NPCs reappear.
  NewGameInit();
  // 1:1 decomp `CB2_NewGame` (overworld.c:1610): PlayTimeCounter_Start() AFTER the new-game
  // init. NewGameInit()→PlayTimeCounter_Reset() leaves the counter STOPPED;
  // the direct-spawn preset (?debug/?clock) bypasses CB2_NewGame → without this Start the
  // counter stays STOPPED (PLAY TIME 00:00 at the Pantheon). Start is idempotent (state=RUNNING,
  // does not reset the time to zero) → robust even if the fire-and-forget Start of the scene
  // (OverworldScene.create, fallback for ?nointro-resume/?truck) already ran.
  PlayTimeCounter_Start();
  // Name set AFTER NewGameInit, as a direct STRING (NOT SetPlayerName: the OW charmap
  // is not loaded at boot → encodeOwText would give [0,0,0,0]). GetPlayerNameString
  // handles the string branch. ?debug → 'UNDI'; ?nointro resume keeps its real save (other path).
  gSaveBlock2Ptr.playerName = (hadRealName ? existingNameStr : 'UNDI') as unknown as number[];
  // ⚠️ DEBUG ONLY: expands the pockets (= overrides the BAG_*_COUNT caps
  // 1:1 decomp) so that ALL the game's items can be shown. POCKET_ITEMS
  // has 207 items but a cap of 30, POCKET_KEY_ITEMS 57 but a cap of 30. Without this
  // expand, items after the 30th slot are dropped.
  DEBUG_ExpandBagToFit(256);
  // Bag preset: all the game's items × 1. AddBagItem dispatches automatically
  // to the right pocket via getItem(key).pocket. Items in quantity > 1 to test
  // the ×N right-align rendering:
  const SPECIAL_QTY: Record<string, number> = {
    'ITEM_POTION': 5,
    'ITEM_SUPER_POTION': 3,
    'ITEM_FULL_HEAL': 2,
    'ITEM_REVIVE': 1,
    'ITEM_ANTIDOTE': 4,
    'ITEM_POKE_BALL': 5,
    'ITEM_GREAT_BALL': 3,
    'ITEM_ULTRA_BALL': 2,
    'ITEM_ORAN_BERRY': 5,
    'ITEM_CHERI_BERRY': 4,
    // ⚠️ DEBUG: ×5 to test the evolution scene in a loop (Treecko preset
    // at 1 exp from Lv16 → 1 Rare Candy = immediate GROVYLE evolution).
    'ITEM_RARE_CANDY': 5,
  };
  for (const k of getAllItemKeys()) {
    AddBagItem(k, SPECIAL_QTY[k] ?? 1);
  }
  // Running shoes (= FLAG_SYS_B_DASH set by dad in
  // LittlerootTown_EventScript_SetReceivedRunningShoes scripts.inc:889).
  FlagSet('FLAG_SYS_B_DASH');
  // ⚠️ DEBUG: TEXT SPEED "3" = OPTIONS_TEXT_SPEED_FAST (2) + WINDOW "TYPE 3" (frameType index 2).
  // Type 3 (decorative frame) is a DIAGNOSTIC TOOL wanted by the user: every screen that
  // uses the REAL user-frame 1:1 (LoadUserWindowBorderGfx) renders the decorative frame; those with a
  // HARDCODED frame (base gray) stay gray → instant marker of the non-1:1 windows to fix.
  gSaveBlock2Ptr.optionsTextSpeed = 2;
  gSaveBlock2Ptr.optionsWindowFrameType = 2;
  // Pokédex + Pokémon menu unlocks (= 1:1 decomp BuildNormalStartMenu, required
  // for the POKéDEX and POKéMON entries of the start menu). Also lets you test
  // these screens via ?nointro without having to play the whole intro.
  // FLAG_SYS_POKEMON_GET set by BirchSendPokemonToPlayer (= 1st starter capture).
  // FLAG_SYS_POKEDEX_GET set by Prof. Birch after the Zigzagoon battle.
  FlagSet('FLAG_SYS_POKEMON_GET');
  FlagSet('FLAG_SYS_POKEDEX_GET');
  // ⚠️ DEBUG ONLY: FULL POKéNAV (user 2026-07-14) — PokéNav in the START menu + its 2 flagged tabs.
  // FLAG_SYS_POKENAV_GET (0x862) = PokéNav entry in the START menu. FLAG_ADDED_MATCH_CALL_TO_POKENAV
  // (0x130) = MATCH CALL tab (menuType UNLOCK_MC). FLAG_SYS_RIBBON_GET (0x89B) = RIBBONS tab
  // (UNLOCK_MC_RIBBONS). 1:1 GetPokenavMainMenuType (pokenav_menu_handler.c:84).
  FlagSet('FLAG_SYS_POKENAV_GET');
  FlagSet('FLAG_ADDED_MATCH_CALL_TO_POKENAV');
  FlagSet('FLAG_SYS_RIBBON_GET');
  // ⚠️ DEBUG ONLY: ALL the Match Call contacts (user 2026-07-14: "for ?debug,
  // unlock all the contacts"). 1:1 GetNumRegisteredTrainers (match_call.c:1118)
  // loops FlagGet(TRAINER_REGISTERED_FLAGS_START + i): START=0x15C, 78 entries
  // (REMATCH_TABLE_ENTRIES); + FLAG_HAS_MATCH_CALL (0x12F) = match call feature active.
  FlagSet(0x12F);
  for (let i = 0; i < 78; i++) FlagSet(0x15C + i);
  // ⚠️ DEBUG ONLY: SPECIAL Match Call contacts (sMatchCallHeaders, pokenav_match_call_data.c:598).
  // 1:1 MatchCall_GetEnabled_* = FlagGet(header.flag) — without these scenario flags, rival/champions/
  // Scott/Norman/mom/Steven/Elite Four never appear in the list (user observation 2026-07-16).
  // The rival stays filtered by gender (MatchCall_GetEnabled_Rival, data.c:786-793): only one of the two.
  for (const f of [
    'FLAG_ENABLE_MR_STONE_POKENAV',
    'FLAG_ENABLE_PROF_BIRCH_MATCH_CALL',
    'FLAG_ENABLE_RIVAL_MATCH_CALL',
    'FLAG_ENABLE_WALLY_MATCH_CALL',
    'FLAG_ENABLE_NORMAN_MATCH_CALL',
    'FLAG_ENABLE_MOM_MATCH_CALL',
    'FLAG_REGISTERED_STEVEN_POKENAV',
    'FLAG_ENABLE_SCOTT_MATCH_CALL',
    'FLAG_ENABLE_ROXANNE_MATCH_CALL',
    'FLAG_ENABLE_BRAWLY_MATCH_CALL',
    'FLAG_ENABLE_WATTSON_MATCH_CALL',
    'FLAG_ENABLE_FLANNERY_MATCH_CALL',
    'FLAG_ENABLE_WINONA_MATCH_CALL',
    'FLAG_ENABLE_TATE_AND_LIZA_MATCH_CALL',
    'FLAG_ENABLE_JUAN_MATCH_CALL',
    'FLAG_REGISTERED_SIDNEY',
    'FLAG_REGISTERED_PHOEBE',
    'FLAG_REGISTERED_GLACIA',
    'FLAG_REGISTERED_DRAKE',
    'FLAG_REGISTERED_WALLACE',
  ]) FlagSet(f);
  // ⚠️ DEBUG ONLY: the 8 gym badges (FLAG_BADGE01..08_GET). Unlocks the scripted events
  // gated by badge (Surf=BADGE05, Strength=BADGE03, Waterfall=BADGE08, Dive=BADGE07,
  // Rock Smash=BADGE03, Cut=BADGE01, Fly=BADGE03, Flash=BADGE01) so the field moves can be
  // tested in game. 1:1 decomp names (flags.h FLAG_BADGE0N_GET).
  for (let n = 1; n <= 8; n++) FlagSet(`FLAG_BADGE0${n}_GET`);
  // ⚠️ DEBUG ONLY: marks all the towns as VISITED (FLAG_VISITED_*). Consistent with
  // the end-of-game 8-badge state (a player with 8 badges has crossed all of Hoenn). In real play these
  // flags are set on entering each town (OnTransition for Oldale/Littleroot… or a
  // coord_event trigger VAR_TEMP_1==0 for Mossdeep — CHECKED in game: walking onto the
  // trigger tile sets the flag). The DIRECT spawn preset (no transition) does not trigger them → we
  // set them here so the region map (Fly) offers CITY_CANFLY destinations 1:1
  // (region_map.c GetMapsecType: FlagGet(FLAG_VISITED_X) → CANFLY/CANTFLY).
  for (const city of [
    'LITTLEROOT_TOWN', 'OLDALE_TOWN', 'DEWFORD_TOWN', 'LAVARIDGE_TOWN', 'FALLARBOR_TOWN',
    'VERDANTURF_TOWN', 'PACIFIDLOG_TOWN', 'PETALBURG_CITY', 'SLATEPORT_CITY', 'MAUVILLE_CITY',
    'RUSTBORO_CITY', 'FORTREE_CITY', 'LILYCOVE_CITY', 'MOSSDEEP_CITY', 'SOOTOPOLIS_CITY',
    'EVER_GRANDE_CITY',
  ]) FlagSet(`FLAG_VISITED_${city}`);
  // ⚠️ DEBUG ONLY: default respawn point = Pokémon Center of Petalburg City/Mossdeep City
  // (the spawn preset is at Mossdeep). In real play, `setrespawn` sets it on entering
  // each Center (checked). The DIRECT spawn preset does not set it → without this, losing a
  // battle (whiteout) would not know where to respawn. See DoWhiteOut (overworld.c).
  (gSaveBlock1Ptr as { respawnLocation?: string }).respawnLocation = 'HEAL_LOCATION_MOSSDEEP_CITY';
  // Post-intro vars.
  // ⚠️ HOTFIX 2026-05-09: was 6, which made walking into
  // a house fire the `PetalburgGymReport` coord trigger (= map_script_2
  // VAR_LITTLEROOT_INTRO_STATE, 6, ...). State=7 = post-PetalburgGymReport,
  // disables the retrigger. See data/scripts/players_house.inc:141.
  // User report: "At May's: the TV event still fires anyway".
  VarSet('VAR_LITTLEROOT_INTRO_STATE', 7);
  VarSet('VAR_LITTLEROOT_TOWN_STATE', 4);
  FlagSet('FLAG_SET_WALL_CLOCK');
  // 1:1 decomp `InsideOfTruck_EventScript_SetIntroFlagsMale` (scripts.inc:28-29):
  // sets the HIDE_*_TRUCK flags so the truck sprites are not
  // visible in Littleroot Town after the intro. Without these flags, the 2 trucks
  // (Brendan and May) show up on the map → broken scenery.
  // The ?nointro preset bypasses the coord trigger that normally sets these flags.
  FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_TRUCK');
  FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_TRUCK');
  // 1:1 decomp `InsideOfTruck_EventScript_SetIntroFlags{Male,Female}`
  // (data/maps/InsideOfTruck/scripts.inc). Both houses share the same
  // layout/objects — the flags determine which is player_mom vs rival_mom.
  // Pattern:
  //   - Own house: show player_mom, hide rival_mom + rival_sibling
  //   - Rival's house: hide player_mom, show rival_mom + rival_sibling
  // Bug fix iter20: we had swapped MAYS_HOUSE_RIVAL_MOM ↔ BRENDANS_HOUSE_RIVAL_MOM.
  // Symptom: both houses showed the SAME NPCs (= rival_mom everywhere, etc).
  if (gSaveBlock2Ptr.playerGender === FEMALE) {
    // Player May → her house = MaysHouse, rival = Brendan in BrendansHouse.
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_MOM');         // hide player_mom in rival's house
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_MOM');       // hide rival_mom in her house
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_SIBLING');   // hide rival's sibling at her house
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_2F_POKE_BALL');    // post-intro pokeball gone
    // HOTFIX P1: =2 instead of =1 → "already met the rival's mom" → disables the
    // OnFrame trigger `YoureNewNeighbor` which would otherwise fire in BrendansHouse
    // when the player enters it (= cross-house event leak reported by the user).
    VarSet('VAR_LITTLEROOT_HOUSES_STATE_MAY', 2);
  } else {
    // Player Brendan → his house = BrendansHouse, rival = May in MaysHouse.
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_MOM');             // hide player_mom in rival's house
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_MOM');   // hide rival_mom in his house
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_SIBLING'); // hide rival's sibling
    FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F_POKE_BALL');
    // HOTFIX P1: same as FEMALE branch — set to 2 (= already met).
    VarSet('VAR_LITTLEROOT_HOUSES_STATE_BRENDAN', 2);
  }
  // Vigoroth movers: visible during the 1F intro only (= player coming
  // home). Once they leave (= ?nointro = post-intro), they are gone.
  // Not specified in SetIntroFlagsMale/Female, but after the intro Mom talks
  // (`PlayersHouse_1F_EventScript_Mom`) these flags are set.
  // See decomp data/scripts/players_house.inc around line ~50.
  FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_PLAYERS_HOUSE_VIGOROTH_1');
  FlagSet('FLAG_HIDE_LITTLEROOT_TOWN_PLAYERS_HOUSE_VIGOROTH_2');

  // 1:1 decomp `BrendansHouse_1F_EventScript_MoveMomToTV` (scripts.inc:37-40):
  //   setobjectxyperm LOCALID_PLAYERS_HOUSE_1F_MOM, 4, 5
  //   setobjectmovementtype LOCALID_PLAYERS_HOUSE_1F_MOM, MOVEMENT_TYPE_FACE_UP
  // At INTRO_STATE=7 (= post-PetalburgGymReport), the _OnTransition has no
  // branch — Mom must stay at the last position persisted by state 6.
  // With `?nointro` we skip state 6, so we apply the override manually.
  // Without it Mom spawns at the map.json default position (2, 6) FACE_RIGHT instead
  // of (4, 5) FACE_UP in front of the TV.
  const playerHouseMap = gSaveBlock2Ptr.playerGender === FEMALE
    ? 'MAP_LITTLEROOT_TOWN_MAYS_HOUSE_1F'
    : 'MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_1F';
  SetObjEventTemplateCoords(playerHouseMap, 'LOCALID_PLAYERS_HOUSE_1F_MOM', 4, 5);
  // Note: movementType (FACE_UP) is not persisted currently (= follow-up).
  // The `setObjectMovementType` API does not exist yet on gameState. Mom
  // keeps her MOVEMENT_TYPE_FACE_RIGHT from the template until we extend it.

  // ⚠️ DEBUG ONLY: add a full Treecko Lv15 to the party (= testing Pokémon
  // screen pages, party UI, battle system, EVOLUTION SCENE). A "full" Pokémon:
  //   - Species: SPECIES_TREECKO (= gen 3 Hoenn starter)
  //   - Level: 12 (4 levels under the GROVYLE evolution at Lv16: no longer evolves on
  //     any battle/candy, user 2026-07-03). To re-test the evo scene with
  //     1 Rare Candy, restore Lv15 + treecko.experience = exp(Lv16) - 1.
  //   - Held item: ITEM_MIRACLE_SEED (= Miracle Seed, +20% Grass damage)
  //   - Ability: "Overgrow" (= +50% Grass moves when HP < 1/3)
  //   - Moves 4: Pound, Leer, Absorb, Quick Attack (= natural Lv15 learnset:
  //     1/1/6/11 — the full set triggers the replace-move to PURSUIT at Lv16)
  //   - Nature: Hardy (= +0/-0, balanced for tests)
  //   - IVs: 31/31/31/31/31/31 (= max, simplifies damage calc tests)
  //   - EVs: 0 (= a fresh starter)
  // Skip if the party is already populated (= user already did the intro + caught Treecko).
  // 1:1: counts the native gPlayerParty (CalculatePlayerPartyCount) rather than the
  // view facade `gSaveBlock1Ptr.playerParty`.
  if (CalculatePlayerPartyCount() === 0) {
    const treecko = createTestMon('SPECIES_TREECKO', 12, {
      heldItem: 'ITEM_MIRACLE_SEED',  // DEBUG fixture (= Miracle Seed)
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      moves: ['pound', 'leer', 'absorb', 'quickattack'],
    });
    // Lv12 = 4 levels under the GROVYLE evolution (Lv16): TREECKO no longer evolves on
    // any battle/candy (user 2026-07-03, it got in the way of the aggro tests). Exp
    // = exactly the start of Lv12 (createTestMon computes it from the real tables).
    void getExperienceForLevel; void getSpeciesInfo;
    // ⚠️ DEBUG ONLY: valid mons (user: "ball + location, make sure they're
    // valid"). 1:1 starter Treecko = received at ROUTE 101 Lv5 (Birch rescue).
    // pokeball is already ITEM_POKE_BALL (CreateMon 1:1). gender/nature/ability
    // derive from the PID (CreateMon), no override.
    treecko.metLocation = (resolveDecompConstant('MAPSEC_ROUTE_101') as number | undefined) ?? 0;
    treecko.metLevel = 5;
    // ⚠️ DEBUG ONLY: BURNED status to test the STATUS window slide anim
    // of the summary (MED2, 1:1 PositionStatusSlidingWindow). STATUS1_BURN = 1<<4.
    treecko.status = (resolveDecompConstant('STATUS1_BURN') as number | undefined) ?? 0x10;
    // ⚠️ DEBUG ONLY (user 2026-07-16): contest conditions + sheen + ribbons on Treecko
    // at boot ?debug → the CONDITION radar of the PokéNav is filled (asymmetric polygon),
    // the sheen sparkles twinkle, and the RIBBONS menu entry appears automatically
    // (hasAnyRibbons). Values deliberately uneven for a telling pentagon.
    Object.assign(treecko, {
      cool: 255, beauty: 180, cute: 120, smart: 90, tough: 200, sheen: 255,
      coolRibbon: 4, beautyRibbon: 2, cuteRibbon: 1, effortRibbon: 1, championRibbon: 1,
    });
    GiveMonToPlayer(treecko);
    console.log(`[boot-mode] ?debug Treecko added: Lv${treecko.level} ${treecko.nickname} (${treecko.hp}/${treecko.maxHP}) held=${treecko.heldItem} + conditions/sheen/ribbons (radar+RIBBONS filled)`);
    // EGG (Torchic) REMOVED from the preset (user 2026-07-03: hatching ~2 steps got in the way
    // of the trainer aggro tests). To re-test the P2.2 hatching, re-add:
    //   const egg = CreateEgg('SPECIES_TORCHIC', false); egg.friendship = 0;
    //   GiveMonToPlayer(egg); GetDaycareData().stepCounter = 253;
    void CreateEgg; void GetDaycareData;
    // ⚠️ DEBUG ONLY: Chansey — field-move tester for the HEAL/utility moves that the 3
    // field-mons do not cover. NOT an egg (`isEgg=false`): an egg is SKIPPED by checkpartymove /
    // the field-move detection of the party menu (= unusable for testing). It gives it the 2 moves
    // GENUINELY missing from the team (Heal = MILK_DRINK + SOFT_BOILED, on nobody else) +
    // Sweet Scent (3rd, already on Linoone but handy on the healer). [Before: egg to test the
    // egg summary page — re-enable `isEgg=true` + remove `moves` if we want to re-test that page.]
    const chansey = createTestMon('SPECIES_CHANSEY', 5, {
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      moves: ['MOVE_SOFT_BOILED', 'MOVE_MILK_DRINK', 'MOVE_SWEET_SCENT'],
    });
    chansey.metLevel = 5;
    chansey.metLocation = (resolveDecompConstant('MAPSEC_LITTLEROOT_TOWN') as number | undefined) ?? 0;
    GiveMonToPlayer(chansey);
    console.log(`[boot-mode] ?debug Chansey added (field-move tester: SOFT_BOILED/MILK_DRINK/SWEET_SCENT)`);

    // ⚠️ DEBUG ONLY: 3 mons "carrying HMs + out-of-battle moves" to test the overworld field
    // moves (surf/strength/cut/rocksmash/fly/flash/waterfall/dive + sweet scent/dig/
    // teleport/secret power). Moves given as decomp enums ('MOVE_*' → makeMoveSlot 1:1). Covers
    // the 8 HMs + the main moves usable from the menu, spread out with no duplicates.
    const fieldMons: Array<{ species: string; lvl: number; ability: string; moves: string[] }> = [
      // Gyarados — water: Surf, Waterfall, Dive, Strength.
      { species: 'SPECIES_GYARADOS', lvl: 100, ability: 'Intimidate',
        moves: ['MOVE_SURF', 'MOVE_WATERFALL', 'MOVE_DIVE', 'MOVE_STRENGTH'] },
      // Linoone — ground utility: Cut, Rock Smash, Dig, Sweet Scent.
      { species: 'SPECIES_LINOONE', lvl: 100, ability: 'Pickup',
        moves: ['MOVE_CUT', 'MOVE_ROCK_SMASH', 'MOVE_DIG', 'MOVE_SWEET_SCENT'] },
      // Swellow — flying/misc: Fly, Flash, Teleport, Secret Power.
      { species: 'SPECIES_SWELLOW', lvl: 100, ability: 'Guts',
        moves: ['MOVE_FLY', 'MOVE_FLASH', 'MOVE_TELEPORT', 'MOVE_SECRET_POWER'] },
    ];
    for (const fm of fieldMons) {
      const mon = createTestMon(fm.species, fm.lvl, {
        // ability derives from the PID (CreateMon) — fm.ability kept as documentation only.
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        moves: fm.moves,
      });
      mon.metLocation = (resolveDecompConstant('MAPSEC_MOSSDEEP_CITY') as number | undefined) ?? 0;
      mon.metLevel = fm.lvl;
      GiveMonToPlayer(mon);
      console.log(`[boot-mode] ?debug field-mon added: ${fm.species} Lv${fm.lvl} [${fm.moves.join(', ')}]`);
    }

    // ⚠️ DEBUG ONLY: Bulbasaur Lv12 stored IN THE PC (box 1) — test the rendering of mons in
    // the box screen (icon, DATA window, colors). CopyMonToPC = 1st free box (1:1 decomp).
    const bulbasaur = createTestMon('SPECIES_BULBASAUR', 12, {
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      moves: ['MOVE_TACKLE', 'MOVE_GROWL', 'MOVE_LEECH_SEED', 'MOVE_VINE_WHIP'],
    });
    bulbasaur.metLevel = 5;
    bulbasaur.metLocation = (resolveDecompConstant('MAPSEC_LITTLEROOT_TOWN') as number | undefined) ?? 0;
    CopyMonToPC(bulbasaur);
    console.log(`[boot-mode] ?debug Bulbasaur stored in the PC (box 1)`);

    // ⚠️ DEBUG ONLY: registers the debug team's mons in the Pokédex (SEEN + CAUGHT).
    // In real play, obtaining a mon sets FLAG_SET_SEEN (encounter) then FLAG_SET_CAUGHT
    // (capture, see battle_main/battle_script_commands) — the DIRECT spawn preset bypasses the
    // battle → we set the flags here so the dex reflects the team (otherwise it would stay
    // empty → would not even open, see the "empty dex" guard). SET_SEEN first (triple
    // write seen/seen1/seen2, anti-cheat) then SET_CAUGHT (owned).
    // (Not the EGG: Torchic will be SEEN+CAUGHT by AddHatchedMonToParty when it hatches, 1:1.)
    const debugDexSpecies = ['SPECIES_TREECKO', 'SPECIES_CHANSEY',
      ...fieldMons.map(fm => fm.species)];
    for (const sp of debugDexSpecies) {
      const speciesNum = resolveDecompConstant(sp);
      if (speciesNum === undefined) continue;
      const national = SpeciesToNationalPokedexNum(speciesNum);
      if (!national) continue;
      GetSetPokedexFlag(national, FLAG_SET_SEEN);
      GetSetPokedexFlag(national, FLAG_SET_CAUGHT);
      console.log(`[boot-mode] ?debug dex flag SEEN+CAUGHT: ${sp} (national ${national})`);
    }
  }

  // Pokémon migration (tier B): the DEBUG party above is created via
  // GiveMonToPlayer, which now writes DIRECTLY into gPlayerParty (the 1:1
  // source) and sets the block1.playerParty = views facade. No need for an explicit
  // LoadPlayerParty here (it serves the save RESUME via
  // CopyPartyAndObjectsFromSave).

  // 1:1 ROM: no automatic SRAM save, the test mode lives in RAM until the user
  // explicitly presses SAVE. User flag: "Remove the auto SRAM save from the test
  // modes (the ?) so we can test without overwriting your save".
  console.log(`[boot-mode] ?nointro preset: name='${gSaveBlock2Ptr.playerName ?? ''}' gender='${gSaveBlock2Ptr.playerGender === FEMALE ? 'FEMALE' : 'MALE'}' INTRO_STATE=6 (RAM-only, no auto save)`);
}

/** 1:1 decomp `CB2_ContinueSavedGame` (overworld.c:1705): if CONTINUE_GAME_WARP
 *  is set in specialSaveWarpFlags (= GameClear post-League → player's room),
 *  Continue warps to `continueGameWarp` instead of the saved position, then
 *  CLEARS the flag (ClearContinueGameWarpStatus). Name-based bridge:
 *  `__continueGameWarpMapId` (set by SetContinueGameWarp, overworld.ts). */
function tryContinueGameWarpSpawn(): BootSpawn | null {
  if (!UseContinueGameWarp()) return null;
  ClearContinueGameWarpStatus();
  const b1 = gSaveBlock1Ptr as {
    continueGameWarp?: { x: number; y: number };
    __continueGameWarpMapId?: string;
  };
  const mapId = b1.__continueGameWarpMapId;
  const w = b1.continueGameWarp;
  if (!mapId || !w) return null;
  console.log(`[boot-mode] CONTINUE_GAME_WARP → ${mapId} (${w.x}, ${w.y})`);
  return { mapId, x: w.x, y: w.y, facing: DIR_SOUTH, mode: 'resume' };
}

/**
 * Decides the boot mode and returns the initial spawn.
 *
 * Priority order:
 *   1. `?debug` → full preset (all items, all flags) + spawn Littleroot.
 *   2. `?nointro` → resume existing save (= skip title screen / automatic Continue).
 *      If no save → fallback to the new game truck.
 *   3. `?truck` → dev shortcut: reset save + truck cinematic spawn.
 *   4. Existing save with a `map` field → resume saved position.
 *   5. Default → new game truck cinematic.
 */
export function decideBootMode(): BootSpawn {
  // 1:1 user flag "The debug mode always overwrites my save, I'd like to
  // test without wrecking my save every time": the 3 test modes
  // (?debug / ?nointro / ?truck) LOCK every SRAM write via
  // `SetSaveLocked(true)`. Any call to `gameState.save()` (= START menu
  // SAVE, wallclock confirm, SavePlayerParty special, console cheats)
  // becomes a no-op while the latch is ON. The existing SRAM is therefore
  // intact. Reload without a test param → `SetSaveLocked(false)` unlocks again.
  const isTestMode = hasDebugParam() || hasNoIntroParam() || hasTruckParam() || hasClockParam();
  SetSaveLocked(isTestMode);

  if (hasClockParam()) {
    // `?clock` = full preset (like ?debug) + spawn IN FRONT OF the wall clock
    // of the player's house (2F), facing NORTH → pressing A triggers
    // CB2_ViewWallClock. Gender-routed (Brendan/May). To iterate on wallclock.c.
    applyNoIntroPreset();
    const houseMap = gSaveBlock2Ptr.playerGender === FEMALE
      ? 'MAP_LITTLEROOT_TOWN_MAYS_HOUSE_2F'
      : 'MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F';
    console.log(`[boot-mode] ?clock → full preset, spawn ${houseMap} (5, 2) facing NORTH in front of the clock (SRAM locked)`);
    return { mapId: houseMap, x: 5, y: 2, facing: DIR_NORTH, mode: 'nointro' };
  }

  if (hasDebugParam()) {
    // `?debug` = full test preset: all items, all flags.
    // Always applied (even if an existing save = overridden in RAM only).
    applyNoIntroPreset();
    // Spawn Mossdeep City (= MAP_MOSSDEEP_CITY): island town surrounded by ocean
    // (connections Route 124 left / Route 125 top / Route 127 bottom = surfable water on all sides),
    // cycling allowed → ideal hub for testing surf/bike/field moves. (28, 17) = in front of the
    // Pokémon Center (warp 28,16).
    console.log(`[boot-mode] ?debug → full preset, spawn Mossdeep City (28, 17) (SRAM locked)`);
    return { mapId: 'MAP_MOSSDEEP_CITY', x: 28, y: 17, facing: DIR_SOUTH, mode: 'nointro' };
  }

  if (hasNoIntroParam()) {
    // `?nointro` = load the existing save directly (= 1:1 ROM Continue).
    // No preset, no touching the save: just resume.
    const _resumedMap = (HasValidSave() && LoadGameSave() === SAVE_STATUS_OK) ? GetCurrentMap() : undefined;
    if (_resumedMap) {
      const cgw = tryContinueGameWarpSpawn();
      if (cgw) return cgw;
      const m = _resumedMap;
      console.log(`[boot-mode] ?nointro + valid save → resume ${m.name} (${m.x}, ${m.y}) (SRAM locked)`);
      return {
        mapId: m.name, x: m.x, y: m.y,
        facing: m.facing ?? DIR_SOUTH, mode: 'resume',
      };
    }
    // No valid save → fallback to the new game truck (= cinematic).
    console.log(`[boot-mode] ?nointro but no valid save → fallback newgame (SRAM locked)`);
  }

  if (hasTruckParam()) {
    // Dev shortcut: reset save + truck spawn to test the intro cinematic.
    ResetSaveBlocks();
    // Default identity: "PLAYER" / MALE (= 1:1 decomp placeholder pre-Birch).
    // Without a name set, the Mom dialog ("MOM: , we're here, honey!") shows an empty {PLAYER}.
    // In the real flow, the Birch speech naming overwrites these defaults — but ?truck
    // skips Birch, so we must provide a valid name.
    gSaveBlock2Ptr.playerName = 'PLAYER';
    gSaveBlock2Ptr.playerGender = MALE;
    NewGameInit();  // = trainerId set by InitPlayerTrainerId (= u32 random)
    SetDynamicWarp('MAP_LITTLEROOT_TOWN', 3, 10);
    // 1:1 ROM: no automatic SRAM save (= user flag, do not overwrite your save).
    console.log('[boot-mode] ?truck shortcut: reset RAM + truck spawn (RAM-only, no auto save)');
    // 1:1 decomp `WarpToTruck` (new_game.c:127) → SetWarpDestination(..., -1, -1, -1) →
    // SetPlayerCoordsFromWarp() falls into the "Invalid warpId and coords" branch
    // → `pos.x = mapLayout->width / 2; pos.y = mapLayout->height / 2;`
    // Truck map 5×5 → spawn at (2, 2). Facing = DIR_SOUTH (= 1:1
    // ResetInitialPlayerAvatarState).
    return { mapId: 'MAP_INSIDE_OF_TRUCK', x: 2, y: 2, facing: DIR_SOUTH, mode: 'newgame' };
  }

  // 1:1 decomp `NewGameInitData` (overworld.c:1537) flow: post-Birch =
  // playerName/gender SET IN RAM by BirchRuntimeScene.transitionToOverworld,
  // map UNDEFINED (= signal "fresh new game, no resume").
  //
  // If we called `gameState.load()` below, it would OVERWRITE the RAM with the
  // previous SRAM → resume at the old position. To respect the ROM philosophy
  // "no automatic save": the SRAM persists ONLY until the next explicit `SAVE`
  // (= START menu or battle frontier confirm). In RAM we have a fresh state, so
  // we skip resume + fall through to the default new game path infra (=
  // gameState.reset + NewGameInit + truck spawn without save). User flag: "NO SAVE
  // WITHOUT AN EXPLICIT SAVE INPUT" — the previous SRAM stays intact until the user
  // explicitly overwrites it.
  const cameFromBirch = gSaveBlock2Ptr.playerName !== undefined
                     && gSaveBlock2Ptr.playerName !== ''
                     && gSaveBlock2Ptr.playerName !== 'PLAYER'
                     && GetCurrentMap() === undefined;
  // Attempt to resume from save (= cold boot with an existing save, not post-Birch).
  const _loadedMap = (!cameFromBirch && HasValidSave() && LoadGameSave() === SAVE_STATUS_OK) ? GetCurrentMap() : undefined;
  if (_loadedMap) {
    const cgw = tryContinueGameWarpSpawn();
    if (cgw) return cgw;
    const m = _loadedMap;
    return {
      mapId: m.name,
      x: m.x,
      y: m.y,
      facing: m.facing ?? DIR_SOUTH,
      mode: 'resume',
    };
  }

  // Default: new game cinematic (= 1:1 decomp WarpToTruck).
  // - Bug fix 2026-05-09: RESET the save first. Without that, if the user had a
  //   `?nointro` save with VAR_LITTLEROOT_INTRO_STATE=7 + FLAG_HIDE_*_VIGOROTH_*
  //   set, these vars/flags persist → the truck cinematic / Mom dialog does not fire
  //   (= their gates check INTRO_STATE=0..2). User report: "In a normal new game,
  //   when leaving the truck (no more truck, no more jump), no more Mom script".
  //   1:1 decomp `Sav2_ClearSetDefault` (load_save.c) completely wipes Save Block 1/2
  //   before `NewGameInitData`.
  //   Note: we PRESERVE playerName/gender that come from the Birch speech (= already
  //   synced in gameState by BirchRuntimeScene.transitionToOverworld()).
  const preservedName = gSaveBlock2Ptr.playerName;
  const preservedGender = gSaveBlock2Ptr.playerGender;
  // 1:1 decomp: the NEW GAME = `NewGameInitData` (overworld.c:1537), which does
  // NOT TOUCH the options. The options are set to defaults ONCE only at cold boot by
  // `Sav2_ClearSetDefault` (intro.c:1156 = ClearSav2 + SetDefaultOptions), then written by
  // the OPTION menu of the titlescreen, and `NewGameInitData` PRESERVES them. Our `gameState.reset()`
  // = Sav2_ClearSetDefault (recreates emptySaveBlock2 = SetDefaultOptions) →
  // without this preservation, the options the player set on the titlescreen are
  // reset to zero "in front of the prof" (bug #5). We capture/restore them like
  // playerName/gender (= 1:1 NewGameInitData: options intact).
  const preservedOptions = {
    textSpeed: gSaveBlock2Ptr.optionsTextSpeed ?? 0,
    battleSceneOff: gSaveBlock2Ptr.optionsBattleSceneOff ?? 0,
    battleStyle: gSaveBlock2Ptr.optionsBattleStyle ?? 0,
    sound: gSaveBlock2Ptr.optionsSound ?? 0,
    buttonMode: gSaveBlock2Ptr.optionsButtonMode ?? 0,
    windowFrameType: gSaveBlock2Ptr.optionsWindowFrameType ?? 0,
  };
  ResetSaveBlocks();
  gSaveBlock2Ptr.optionsTextSpeed = preservedOptions.textSpeed;
  gSaveBlock2Ptr.optionsBattleSceneOff = preservedOptions.battleSceneOff;
  gSaveBlock2Ptr.optionsBattleStyle = preservedOptions.battleStyle;
  gSaveBlock2Ptr.optionsSound = preservedOptions.sound;
  gSaveBlock2Ptr.optionsButtonMode = preservedOptions.buttonMode;
  gSaveBlock2Ptr.optionsWindowFrameType = preservedOptions.windowFrameType;
  if (preservedName && preservedName !== 'PLAYER') {
    gSaveBlock2Ptr.playerName = preservedName;
    gSaveBlock2Ptr.playerGender = preservedGender;
  }
  // - NewGameInit for the init flags.
  // - setDynamicWarp Littleroot (= will be used by MAP_DYNAMIC when the
  //   SetIntroFlagsMale coord trigger does its setdynamicwarp + warp).
  NewGameInit();
  SetDynamicWarp('MAP_LITTLEROOT_TOWN', 3, 10);
  // 1:1 decomp `WarpToTruck` (new_game.c:127) → default coords at the map center +
  // facing DIR_SOUTH (= ResetInitialPlayerAvatarState). User A/B tested against the
  // ROM (session 124): ROM spawn = (2, 2) DIR_SOUTH for the 5×5 truck.
  return { mapId: 'MAP_INSIDE_OF_TRUCK', x: 2, y: 2, facing: DIR_SOUTH, mode: 'newgame' };
}
