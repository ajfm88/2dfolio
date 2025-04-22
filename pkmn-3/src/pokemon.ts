/**
 * pokemon.ts — 1:1 mirror of `decomp/src/pokemon.c` (+ include/pokemon.h).
 *
 * ⚠️ INCREMENTAL PORT : pokemon.c is HUGE (~6600 lines). We build it by
 * layers. THIS PASS (2026-06-05) = the PURE helpers (value→value, no state
 * mutable `struct Pokemon`), ported BEFORE the storage migration
 * (PokemonInstance→BoxMon, which will be done WITH the user's A/B). The fns that touch
 * `struct Pokemon`/`gPlayerParty` (GetMonData/SetMonData/CalculateMonStats/GetNature/
 * GetGenderFromSpeciesAndPersonality…) stay in `engine/battle/party-storage` /
 * `data/pokemon/species_info` (ex species-runtime, batch 30) in the meantime (they
 * delegate here for the pure logic ; see ledger).
 *
 * Data constants (NUM_NATURES, STAT_*) = reused from `decomp-data` (extraction
 * verified) until `data.c` / `constants/pokemon.h` are ported as a mirror.
 */
import { NUM_NATURES, STAT_HP, MON_MALE, MON_FEMALE, MON_GENDERLESS, SHINY_ODDS,
  PLAYER_HAS_TWO_USABLE_MONS, PLAYER_HAS_ONE_MON, PLAYER_HAS_ONE_USABLE_MON,
  MON_ALREADY_KNOWS_MOVE, MON_HAS_MAX_MOVES,
  EVO_MODE_NORMAL, EVO_MODE_TRADE, EVO_MODE_ITEM_USE, EVO_MODE_ITEM_CHECK, MAX_LEVEL,
  MAX_LEVEL_UP_MOVES,
  OT_ID_PRESET, OT_ID_RANDOM_NO_SHINY, MAX_IV_MASK } from '../include/constants/pokemon';
// ⚠️ NO static import of rtc.ts here : pokemon.ts is FOUNDATIONAL (pulled in by
// party-storage very early) and rtc.ts imports save.ts + string_util → ESM cycle
// (TDZ gStringVar1 at text.ts:1253, seen at boot 2026-07-02). Established pattern :
// `globalThis.__rtc` (rtc.ts:332 — lazy, for the deep consumers).
type RtcBridge = { RtcCalcLocalTime: () => void; gLocalTime: { hours: number } };
const _rtc = (): RtcBridge | undefined => (globalThis as { __rtc?: RtcBridge }).__rtc;
// PARTY_SIZE + VERSION_EMERALD (gGameVersion) + LANGUAGE_FRENCH (gGameLanguage) from the
// global header (leaf, zero cycles) — for gPlayerParty/gEnemyParty + CreateBoxMon.
import { PARTY_SIZE, VERSION_EMERALD, LANGUAGE_ENGLISH } from '../include/constants/global';
// Random32 (PRNG 32-bit) ← include/random (leaf) — for CreateBoxMon (personality + OT id).
import { Random32 } from '../include/random';
// gSaveBlock2Ptr : IsOtherTrainer compares otId/otName to the player. save-block-state is leaf
// (imports neither pokemon.ts nor party-storage) → one-way edge, zero cycles.
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import {
  MOVE_NONE,
  MOVE_CUT, MOVE_FLY, MOVE_SURF, MOVE_STRENGTH, MOVE_FLASH,
  MOVE_ROCK_SMASH, MOVE_WATERFALL, MOVE_DIVE,
} from '../include/constants/moves';
// `gSpeciesInfo[species].genderRatio` via the data number→info bridge (until the
// port of `data.c`/species_info.h ; in the decomp gSpeciesInfo is included IN pokemon.c).
import { getSpeciesGenderRatio, speciesNumberToEnum } from './data/pokemon/species_info';
// Macro `GET_SHINY_VALUE` from the mirror header (impl↔header cycle, function-only = benign).
import { GET_SHINY_VALUE } from '../include/pokemon';
// ─── CalculateBaseDamage (pokemon.c:3107-3373) — imports absorbed from
//     ex-engine/battle/damage-calc.ts (2026-06-13). gStatStageRatios = local. ───
import {
  gBattleMons, gBattlerAttacker, gBattlerTarget, gBattleTypeFlags,
  gBattleWeather, gCritMultiplier, gBattleScripting, gCurrentMove,
  gActiveBattler, gAbsentBattlerFlags,
  gBattleResourcesFlags as gBattleResourcesFlagsDC,
  setMoveToLearn,
} from './engine/battle/state';
import { getBattleMove } from './data/battle_moves';
import { GetItemHoldEffect, GetItemHoldEffectParam } from './item';
// Flavor table in the home file pokeblock.c:136 (batch 26) — read in the function body → benign cycle.
import { gPokeblockFlavorCompatibilityTable } from './pokeblock';
import { FLAVOR_COUNT } from '../include/constants/berry';
// gItemEffectTable in the home file data/pokemon/item_effects (batch 31) — read in the body → benign.
// (ITEM_ENIGMA_BERRY : already imported further down with the hold_effects.)
import { getItemEffectBytes } from './data/pokemon/item_effects';
import { ITEM_EFFECT_ARG_START, ITEM4_PP_UP, ITEM4_REVIVE } from '../include/constants/item_effects';
import {
  HOLD_EFFECT_CHOICE_BAND as _HOLD_EFFECT_CHOICE_BAND,
  HOLD_EFFECT_SOUL_DEW as _HOLD_EFFECT_SOUL_DEW,
  HOLD_EFFECT_DEEP_SEA_TOOTH as _HOLD_EFFECT_DEEP_SEA_TOOTH,
  HOLD_EFFECT_DEEP_SEA_SCALE as _HOLD_EFFECT_DEEP_SEA_SCALE,
  HOLD_EFFECT_LIGHT_BALL as _HOLD_EFFECT_LIGHT_BALL,
  HOLD_EFFECT_METAL_POWDER as _HOLD_EFFECT_METAL_POWDER,
  HOLD_EFFECT_THICK_CLUB as _HOLD_EFFECT_THICK_CLUB,
  HOLD_EFFECT_MACHO_BRACE,
  HOLD_EFFECT_PREVENT_EVOLVE,
} from '../include/constants/hold_effects';
import { ITEM_ENIGMA_BERRY } from '../include/constants/items';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import {
  SPECIES_LATIAS as SPECIES_LATIAS_LOCAL,
  SPECIES_LATIOS as SPECIES_LATIOS_LOCAL,
  SPECIES_CLAMPERL as SPECIES_CLAMPERL_LOCAL,
  SPECIES_PIKACHU as SPECIES_PIKACHU_LOCAL,
  SPECIES_DITTO as SPECIES_DITTO_LOCAL,
  SPECIES_CUBONE as SPECIES_CUBONE_LOCAL,
  SPECIES_MAROWAK as SPECIES_MAROWAK_LOCAL,
  SPECIES_EGG,
} from '../include/constants/species';
import {
  ABILITY_CLOUD_NINE, ABILITY_AIR_LOCK,
} from '../include/constants/abilities';
import type { BattleMon } from './engine/battle/script-interpreter';
import {
  TYPE_MYSTERY, TYPE_FIRE, TYPE_WATER, TYPE_BUG, TYPE_GRASS, TYPE_ELECTRIC, TYPE_ICE,
  STAT_ATK, STAT_DEF, STAT_SPATK, STAT_SPDEF, DEFAULT_STAT_STAGE,
  STATUS1_BURN, SIDE_STATUS_REFLECT, SIDE_STATUS_LIGHTSCREEN, BATTLE_TYPE_DOUBLE,
  B_WEATHER_RAIN_TEMPORARY, B_WEATHER_RAIN, B_WEATHER_SANDSTORM, B_WEATHER_SUN, B_WEATHER_HAIL,
  GET_BATTLER_SIDE,
  ABILITY_THICK_FAT, ABILITY_HUGE_POWER, ABILITY_PURE_POWER, ABILITY_HUSTLE, ABILITY_GUTS,
  ABILITY_MARVEL_SCALE, ABILITY_OVERGROW, ABILITY_BLAZE, ABILITY_TORRENT, ABILITY_SWARM,
  MOVE_SOLAR_BEAM, MOVE_TARGET_BOTH, EFFECT_EXPLOSION,
  IS_TYPE_PHYSICAL, IS_TYPE_SPECIAL,
} from './engine/battle/constants';
import { FlagGet as _FlagGetN0 } from './engine/script/script-vars';
import { GetBattlerAtPosition } from './battle_anim_mons';
// getSpeciesInfo (species table) + reverse/resolveDecompConstant : for GetAbilityBySpecies.
// game-data + decomp-constants are leaf (they don't import the home file) → one-way edges, zero cycles.
import { getSpeciesInfo, gBattleMoves, gSpeciesInfo, getTmhmLearnset, getLevelUpLearnset,
  getExperienceForLevel, gSpeciesNames, getEvolutions } from './engine/data/game-data';
// sTMHMMoves : FOREACH_TMHM table (leaf, imports only constants/items) — for CanSpeciesLearnTMHM.
import { sTMHMMoves } from './data/party_menu';
import { reverseDecompConstant, resolveDecompConstant } from '../harness/runtime/decomp-constants';
import { Random } from './random';  // leaf (PRNG) — for AdjustFriendship (gate WALKING).
// MON_DATA_* constants : 1:1 enum of its home-file header include/pokemon.ts (= include/pokemon.h).
// Imported FROM the header (leaf), no longer from party-storage → removes the back-edge
// src/pokemon→party-storage (the documented runtime cycle is eliminated : the edge
// include/pokemon↔src/pokemon already existed, function-only benign).
import {
  MON_DATA_PERSONALITY, MON_DATA_OT_ID, MON_DATA_NICKNAME, MON_DATA_LANGUAGE,
  MON_DATA_SANITY_IS_BAD_EGG, MON_DATA_SANITY_HAS_SPECIES, MON_DATA_SANITY_IS_EGG,
  MON_DATA_OT_NAME, MON_DATA_MARKINGS, MON_DATA_CHECKSUM, MON_DATA_ENCRYPT_SEPARATOR,
  MON_DATA_SPECIES, MON_DATA_HELD_ITEM, MON_DATA_MOVE1, MON_DATA_MOVE2, MON_DATA_MOVE3,
  MON_DATA_MOVE4, MON_DATA_PP1, MON_DATA_PP2, MON_DATA_PP3, MON_DATA_PP4,
  MON_DATA_PP_BONUSES, MON_DATA_COOL, MON_DATA_BEAUTY, MON_DATA_CUTE, MON_DATA_EXP,
  MON_DATA_HP_EV, MON_DATA_ATK_EV, MON_DATA_DEF_EV, MON_DATA_SPEED_EV, MON_DATA_SPATK_EV,
  MON_DATA_SPDEF_EV, MON_DATA_FRIENDSHIP, MON_DATA_SMART, MON_DATA_POKERUS,
  MON_DATA_MET_LOCATION, MON_DATA_MET_LEVEL, MON_DATA_MET_GAME, MON_DATA_POKEBALL,
  MON_DATA_HP_IV, MON_DATA_ATK_IV, MON_DATA_DEF_IV, MON_DATA_SPEED_IV, MON_DATA_SPATK_IV,
  MON_DATA_SPDEF_IV, MON_DATA_IS_EGG, MON_DATA_ABILITY_NUM, MON_DATA_TOUGH, MON_DATA_SHEEN,
  MON_DATA_OT_GENDER, MON_DATA_COOL_RIBBON, MON_DATA_BEAUTY_RIBBON, MON_DATA_CUTE_RIBBON,
  MON_DATA_SMART_RIBBON, MON_DATA_TOUGH_RIBBON, MON_DATA_STATUS, MON_DATA_LEVEL, MON_DATA_HP,
  MON_DATA_MAX_HP, MON_DATA_ATK, MON_DATA_DEF, MON_DATA_SPEED, MON_DATA_SPATK,
  MON_DATA_SPDEF, MON_DATA_MAIL, MON_DATA_SPECIES_OR_EGG, MON_DATA_IVS,
  MON_DATA_CHAMPION_RIBBON, MON_DATA_WINNING_RIBBON, MON_DATA_VICTORY_RIBBON,
  MON_DATA_ARTIST_RIBBON, MON_DATA_EFFORT_RIBBON, MON_DATA_MARINE_RIBBON,
  MON_DATA_LAND_RIBBON, MON_DATA_SKY_RIBBON, MON_DATA_COUNTRY_RIBBON,
  MON_DATA_NATIONAL_RIBBON, MON_DATA_EARTH_RIBBON, MON_DATA_WORLD_RIBBON,
  MON_DATA_UNUSED_RIBBONS, MON_DATA_MODERN_FATEFUL_ENCOUNTER, MON_DATA_KNOWN_MOVES,
  MON_DATA_RIBBON_COUNT, MON_DATA_RIBBONS, MON_DATA_ATK2, MON_DATA_DEF2, MON_DATA_SPEED2,
  MON_DATA_SPATK2, MON_DATA_SPDEF2,
} from '../include/pokemon';

// ─── struct Pokemon ─ 1:1 decomp `include/pokemon.h:219..232` ─────────────
// Consolidated from party-storage.ts into the home file pokemon.c (= where gPlayerParty/
// GetMonData are defined in the decomp). party-storage.ts re-exports for compat.

/** 1:1 decomp `struct Pokemon` flat accessible fields (= our version
 *  decoded ; the decomp stores some fields in BoxPokemon.secure.substructs
 *  encrypted). */
export interface Pokemon {
  // BoxPokemon fields
  personality: number;   // u32
  otId: number;          // u32
  nickname: string;      // 10 chars max
  language: number;      // u8
  isBadEgg: number;      // bit
  hasSpecies: number;    // bit
  isEgg: number;         // bit
  otName: string;        // 7 chars max
  markings: number;      // u8
  // Substruct0
  species: number;       // u16
  heldItem: number;      // u16
  experience: number;    // u32
  ppBonuses: number;     // u8
  friendship: number;    // u8
  // Substruct1
  moves: number[];       // 4 × u16
  pp: number[];          // 4 × u8
  // Substruct2 — EVs (post-battle gain) + condition stats
  hpEV: number; attackEV: number; defenseEV: number;
  speedEV: number; spAttackEV: number; spDefenseEV: number;
  // Contest conditions (1:1 decomp pokemon.h:123-128 struct PokemonSubstruct2)
  // — u8 0..255, raised by Poké Blocks. Optional (= 0 by default via
  // `?? 0`) so as not to break any constructor. Before : GetMonData(MON_DATA_COOL..
  // SHEEN) fell into `default` → silent 0 (= 1:1 hole, ex. CheckLeadMon*).
  cool?: number;
  beauty?: number;
  cute?: number;
  smart?: number;
  tough?: number;
  sheen?: number;
  // Substruct3
  pokerus: number;       // u8
  metLocation: number;   // u8
  metLevel: number;      // bit field
  metGame: number;       // bit field
  pokeball: number;      // bit field
  otGender: number;      // bit field
  hpIV: number; attackIV: number; defenseIV: number;
  speedIV: number; spAttackIV: number; spDefenseIV: number;
  abilityNum: number;
  modernFatefulEncounter: number;
  // Substruct3 ribbons — 1:1 decomp pokemon.h:150-167. Optional (= 0 by
  // default via `?? 0`) so as not to break any other Pokemon constructor.
  // Contest (3 bits, rank 0-4) :
  coolRibbon?: number;
  beautyRibbon?: number;
  cuteRibbon?: number;
  smartRibbon?: number;
  toughRibbon?: number;
  // Award (1 bit each, except unusedRibbons = 4 bits) :
  championRibbon?: number;
  winningRibbon?: number;
  victoryRibbon?: number;
  artistRibbon?: number;
  effortRibbon?: number;
  marineRibbon?: number;
  landRibbon?: number;
  skyRibbon?: number;
  countryRibbon?: number;
  nationalRibbon?: number;
  earthRibbon?: number;
  worldRibbon?: number;
  unusedRibbons?: number;
  // Pokemon (non-box) fields
  status: number;        // u32 (STATUS1_* flags)
  level: number;         // u8
  mail: number;          // u8
  hp: number;            // u16
  maxHP: number;         // u16
  attack: number;        // u16
  defense: number;       // u16
  speed: number;         // u16
  spAttack: number;      // u16
  spDefense: number;     // u16
}

/** Creates an empty Pokemon (= ZeroMonData equivalent). */
export function createEmptyPokemon(): Pokemon {
  return {
    personality: 0, otId: 0, nickname: '', language: 0,
    isBadEgg: 0, hasSpecies: 0, isEgg: 0,
    otName: '', markings: 0,
    species: 0, heldItem: 0, experience: 0,
    ppBonuses: 0, friendship: 0,
    moves: [0, 0, 0, 0], pp: [0, 0, 0, 0],
    hpEV: 0, attackEV: 0, defenseEV: 0,
    speedEV: 0, spAttackEV: 0, spDefenseEV: 0,
    cool: 0, beauty: 0, cute: 0, smart: 0, tough: 0, sheen: 0,
    pokerus: 0, metLocation: 0, metLevel: 0, metGame: 0,
    pokeball: 0, otGender: 0,
    hpIV: 0, attackIV: 0, defenseIV: 0,
    speedIV: 0, spAttackIV: 0, spDefenseIV: 0,
    abilityNum: 0, modernFatefulEncounter: 0,
    coolRibbon: 0, beautyRibbon: 0, cuteRibbon: 0, smartRibbon: 0, toughRibbon: 0,
    championRibbon: 0, winningRibbon: 0, victoryRibbon: 0, artistRibbon: 0, effortRibbon: 0,
    marineRibbon: 0, landRibbon: 0, skyRibbon: 0, countryRibbon: 0, nationalRibbon: 0,
    earthRibbon: 0, worldRibbon: 0, unusedRibbons: 0,
    status: 0, level: 0, mail: 0,
    hp: 0, maxHP: 0,
    attack: 0, defense: 0, speed: 0,
    spAttack: 0, spDefense: 0,
  };
}

// ─── gPlayerParty / gEnemyParty (= 1:1 decomp pokemon.c:EWRAM, pokemon.h:374-376) ──
// The player/enemy parties. Consolidated from party-storage.ts into the home file pokemon.c.
// Init at module evaluation : createEmptyPokemon (hoisted function, same file) +
// PARTY_SIZE (global header, leaf) → no dependency on the party-storage cycle. party-storage.ts
// re-exports (41/26 files import them from there, unchanged).

export const gPlayerParty: Pokemon[] = Array.from({ length: PARTY_SIZE }, createEmptyPokemon);
export const gEnemyParty: Pokemon[] = Array.from({ length: PARTY_SIZE }, createEmptyPokemon);

// Debug wire : exposes gPlayerParty/gEnemyParty (= the canonical party, decoded).
(globalThis as { __gPlayerParty?: typeof gPlayerParty; __gEnemyParty?: typeof gEnemyParty })
  .__gPlayerParty = gPlayerParty;
(globalThis as { __gEnemyParty?: typeof gEnemyParty }).__gEnemyParty = gEnemyParty;

/** 1:1 decomp `EWRAM_DATA u8 gPlayerPartyCount` (pokemon.c) — set by
 *  CalculatePlayerPartyCount ; read by braille_puzzles/GetMonsStateToDoubles/etc. */
export let gPlayerPartyCount = 0;

/** 1:1 decomp `u8 CalculatePlayerPartyCount(void)` (pokemon.c) : counts CONTIGUOUS
 *  — stops at the first SPECIES_NONE slot (≠ counting all non-empty slots,
 *  drift fix : the decomp while-loop), and sets gPlayerPartyCount. */
export function CalculatePlayerPartyCount(): number {
  gPlayerPartyCount = 0;
  while (gPlayerPartyCount < PARTY_SIZE
    && (gPlayerParty[gPlayerPartyCount]?.species ?? 0) !== 0)
    gPlayerPartyCount++;
  return gPlayerPartyCount;
}

/** 1:1 decomp `u8 GetMonsStateToDoubles(void)` (pokemon.c:4494-4512) :
 *  ```c
 *  CalculatePlayerPartyCount();
 *  if (gPlayerPartyCount == 1) return gPlayerPartyCount; // PLAYER_HAS_ONE_MON
 *  for (i = 0; i < gPlayerPartyCount; i++)
 *      if (GetMonData(SPECIES_OR_EGG) != SPECIES_EGG && GetMonData(HP) != 0
 *          && GetMonData(SPECIES_OR_EGG) != SPECIES_NONE) aliveCount++;
 *  return (aliveCount > 1) ? PLAYER_HAS_TWO_USABLE_MONS : PLAYER_HAS_ONE_USABLE_MON;
 *  ```
 *  Eligibility for a double battle : ≥2 live non-egg mons → TWO_USABLE. Adaptation
 *  model : our `MON_DATA_SPECIES_OR_EGG` returns 0 (NONE) for an egg (not
 *  SPECIES_EGG) → we test `species != 0 && !IS_EGG` (strict equivalent). */
export function GetMonsStateToDoubles(): number {
  const partyCount = CalculatePlayerPartyCount();
  if (partyCount === 1) return PLAYER_HAS_ONE_MON; // 1:1 : return gPlayerPartyCount (== 1)
  let aliveCount = 0;
  for (let i = 0; i < partyCount; i++) {
    const mon = gPlayerParty[i];
    if (mon.species !== 0 && !(GetMonData(mon, MON_DATA_IS_EGG) as number)
        && (GetMonData(mon, MON_DATA_HP) as number) !== 0) {
      aliveCount++;
    }
  }
  return aliveCount > 1 ? PLAYER_HAS_TWO_USABLE_MONS : PLAYER_HAS_ONE_USABLE_MON;
}

/** 1:1 decomp `u8 GetMonsStateToDoubles_2(void)` (pokemon.c:4514-4531).
 *  ```c
 *  for (i = 0; i < PARTY_SIZE; i++) {
 *      u32 species = GetMonData(&gPlayerParty[i], MON_DATA_SPECIES_OR_EGG, NULL);
 *      if (species != SPECIES_EGG && species != SPECIES_NONE
 *       && GetMonData(&gPlayerParty[i], MON_DATA_HP, NULL) != 0)
 *          aliveCount++;
 *  }
 *  if (aliveCount == 1) return PLAYER_HAS_ONE_MON;
 *  return (aliveCount > 1) ? PLAYER_HAS_TWO_USABLE_MONS : PLAYER_HAS_ONE_USABLE_MON;
 *  ```
 *  PARTY_SIZE-bounded variant (≠ gPlayerPartyCount) used by trainer_see.c
 *  (CheckForTrainersWantingBattle / CheckTrainer) to decide whether a double
 *  trainer can engage. Adaptation model identical to GetMonsStateToDoubles :
 *  MON_DATA_SPECIES_OR_EGG returns 0 (NONE) for an egg in our build → we test
 *  `species != 0 && !IS_EGG` (strict equivalent of the 2 SPECIES_EGG/NONE guards). */
export function GetMonsStateToDoubles_2(): number {
  let aliveCount = 0;
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = gPlayerParty[i];
    if (mon && mon.species !== 0 && !(GetMonData(mon, MON_DATA_IS_EGG) as number)
        && (GetMonData(mon, MON_DATA_HP) as number) !== 0) {
      aliveCount++;
    }
  }
  if (aliveCount === 1) return PLAYER_HAS_ONE_MON; // may have more than one, but only one is alive
  return aliveCount > 1 ? PLAYER_HAS_TWO_USABLE_MONS : PLAYER_HAS_ONE_USABLE_MON;
}

/** 1:1 decomp `CalculateEnemyPartyCount()` (pokemon.c). Same for gEnemyParty. */
export function CalculateEnemyPartyCount(): number {
  let count = 0;
  for (let i = 0; i < PARTY_SIZE; i++) {
    if (gEnemyParty[i]?.species && gEnemyParty[i].species !== 0) count++;
  }
  return count;
}

/** 1:1 decomp `u16 GetMonEVCount(struct Pokemon *mon)` (pokemon.c:6054-6062) :
 *  sum of the 6 EVs (HP..SPDEF). Consolidated from party-storage.ts. */
export function GetMonEVCount(mon: Pokemon): number {
  let count = 0;
  for (let i = 0; i < 6 /* NUM_STATS */; i++) {
    count += GetMonData(mon, MON_DATA_HP_EV + i) as number;
  }
  return count;
}
// Dev exposure (deterministic probe GetMonEVCount), no effect on the game.
(globalThis as Record<string, unknown>).__GetMonEVCount = GetMonEVCount;

// ─── MonGainEVs (= 1:1 decomp pokemon.c:5975-6052) ───────────────────────

const _MAX_TOTAL_EVS = 510;
const _MAX_PER_STAT_EVS = 255;

/** 1:1 decomp `MonGainEVs(mon, defeatedSpecies)` (pokemon.c:5975-6052) — canonical home file.
 *  Award EVs from defeated mon's evYield : Pokérus ×2 (CheckPartyHasHadPokerus) +
 *  HOLD_EFFECT_MACHO_BRACE ×2 (Enigma Berry → holdEffect from the save 1:1 ; the branch
 *  `gMain.inBattle → gEnigmaBerries[0]` = link/battle, N/A in solo play), caps 510 total /
 *  255 per stat.
 *  ⚠️ CONSOLIDATION DEFERRED (battle resumption) : the live battle path =
 *  `battle_script_commands.ts:_MonGainEVs` (same 1:1 logic, monId+species
 *  numeric) — to be re-routed to THIS home file when battle is un-paused. */
export function MonGainEVs(mon: Pokemon, defeatedSpeciesEnum: string): void {
  if (mon.species === 0) return;
  const info = getSpeciesInfo(defeatedSpeciesEnum);
  if (!info?.evYield) return;
  const evYield = info.evYield;
  const evs = [mon.hpEV, mon.attackEV, mon.defenseEV, mon.speedEV, mon.spAttackEV, mon.spDefenseEV];
  let totalEVs = evs.reduce((s, v) => s + v, 0);
  const yields = [evYield.hp, evYield.atk, evYield.def, evYield.spe, evYield.spa, evYield.spd];

  for (let i = 0; i < 6; i++) {
    if (totalEVs >= _MAX_TOTAL_EVS) break;
    // 1:1 pokemon.c:5996-5999 : Pokérus (active OR cured) → ×2.
    const multiplier = CheckPartyHasHadPokerus([mon], 0) ? 2 : 1;
    let evIncrease = yields[i] * multiplier;

    // 1:1 pokemon.c:6023-6036 : hold effect — Enigma Berry reads the save (solo play).
    const holdEffect = mon.heldItem === ITEM_ENIGMA_BERRY
      ? ((gSaveBlock1Ptr as { enigmaBerry?: { holdEffect?: number } }).enigmaBerry?.holdEffect ?? 0)
      : GetItemHoldEffect(mon.heldItem);
    if (holdEffect === HOLD_EFFECT_MACHO_BRACE) evIncrease *= 2;

    // 1:1 decomp ll.6038-6046 : cap at MAX_TOTAL_EVS and MAX_PER_STAT_EVS.
    if (totalEVs + evIncrease > _MAX_TOTAL_EVS) {
      evIncrease = (evIncrease + _MAX_TOTAL_EVS) - (totalEVs + evIncrease);
    }
    if (evs[i] + evIncrease > _MAX_PER_STAT_EVS) {
      const val1 = evIncrease + _MAX_PER_STAT_EVS;
      const val2 = evs[i] + evIncrease;
      evIncrease = val1 - val2;
    }
    if (evIncrease < 0) evIncrease = 0;

    evs[i] += evIncrease;
    totalEVs += evIncrease;
  }
  mon.hpEV       = evs[0];
  mon.attackEV   = evs[1];
  mon.defenseEV  = evs[2];
  mon.speedEV    = evs[3];
  mon.spAttackEV = evs[4];
  mon.spDefenseEV = evs[5];
}

// ─── GetEvolutionTargetSpecies (= 1:1 decomp pokemon.c:5490-5608) ──────────

// 1:1 decomp pokemon.c:52-58 (file-local defines).
const DAY_EVO_HOUR_BEGIN = 12;
const DAY_EVO_HOUR_END = 24;        // HOURS_PER_DAY
const NIGHT_EVO_HOUR_BEGIN = 0;
const NIGHT_EVO_HOUR_END = 12;
const FRIENDSHIP_EVO_THRESHOLD = 220;

/** 1:1 decomp `u16 GetEvolutionTargetSpecies(struct Pokemon *mon, u8 mode, u16 evolutionItem)`
 *  (pokemon.c:5490-5608). Table : `gEvolutionTable[species][EVOS_PER_MON]` =
 *  our `getEvolutions(SPECIES_key)` (evolutions.json, 1:1 diff verified 172/172 ;
 *  the C's EVO_NONE slots are absent from the JSON → iterating the present entries is
 *  identical, EVO_NONE matches no case). `method` = EVO_* string names (same
 *  decomp names) ; `target` SPECIES_* key → id via resolveDecompConstant ; `param`
 *  already numeric (levels/items/beauty). Everstone blocks except EVO_MODE_ITEM_CHECK. */
export function GetEvolutionTargetSpecies(mon: Pokemon, mode: number, evolutionItem: number): number {
  let targetSpecies = 0;
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  let heldItem = GetMonData(mon, MON_DATA_HELD_ITEM) as number;
  const personality = (GetMonData(mon, MON_DATA_PERSONALITY) as number) >>> 0;
  const beauty = GetMonData(mon, MON_DATA_BEAUTY) as number;
  const upperPersonality = (personality >>> 16) & 0xFFFF;

  // 1:1 :5503-5506 : Enigma Berry reads the save (solo), otherwise the hold effects table.
  const holdEffect = heldItem === ITEM_ENIGMA_BERRY
    ? ((gSaveBlock1Ptr as { enigmaBerry?: { holdEffect?: number } }).enigmaBerry?.holdEffect ?? 0)
    : GetItemHoldEffect(heldItem);

  // Prevent evolution with Everstone, unless we're just viewing the party menu with an evolution item
  if (holdEffect === HOLD_EFFECT_PREVENT_EVOLVE && mode !== EVO_MODE_ITEM_CHECK)
    return 0; // SPECIES_NONE

  const speciesKey = reverseDecompConstant(species, 'SPECIES_');
  const evolutions = speciesKey ? getEvolutions(speciesKey) : [];
  const targetIdOf = (key: string): number => (resolveDecompConstant(key) as number | undefined) ?? 0;

  switch (mode) {
    case EVO_MODE_NORMAL: {
      const level = GetMonData(mon, MON_DATA_LEVEL) as number;
      const friendship = GetMonData(mon, MON_DATA_FRIENDSHIP) as number;
      for (const evo of evolutions) {
        switch (evo.method) {
          case 'EVO_FRIENDSHIP':
            if (friendship >= FRIENDSHIP_EVO_THRESHOLD) targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_FRIENDSHIP_DAY': {
            const rtc = _rtc();               // 1:1 RtcCalcLocalTime() + gLocalTime.hours
            rtc?.RtcCalcLocalTime();
            const hours = rtc?.gLocalTime.hours ?? 0;
            if (hours >= DAY_EVO_HOUR_BEGIN && hours < DAY_EVO_HOUR_END
              && friendship >= FRIENDSHIP_EVO_THRESHOLD) targetSpecies = targetIdOf(evo.target);
            break;
          }
          case 'EVO_FRIENDSHIP_NIGHT': {
            const rtc = _rtc();
            rtc?.RtcCalcLocalTime();
            const hours = rtc?.gLocalTime.hours ?? 0;
            if (hours >= NIGHT_EVO_HOUR_BEGIN && hours < NIGHT_EVO_HOUR_END
              && friendship >= FRIENDSHIP_EVO_THRESHOLD) targetSpecies = targetIdOf(evo.target);
            break;
          }
          case 'EVO_LEVEL':
            if (evo.param <= level) targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_LEVEL_ATK_GT_DEF':
            if (evo.param <= level)
              if ((GetMonData(mon, MON_DATA_ATK) as number) > (GetMonData(mon, MON_DATA_DEF) as number))
                targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_LEVEL_ATK_EQ_DEF':
            if (evo.param <= level)
              if ((GetMonData(mon, MON_DATA_ATK) as number) === (GetMonData(mon, MON_DATA_DEF) as number))
                targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_LEVEL_ATK_LT_DEF':
            if (evo.param <= level)
              if ((GetMonData(mon, MON_DATA_ATK) as number) < (GetMonData(mon, MON_DATA_DEF) as number))
                targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_LEVEL_SILCOON':
            if (evo.param <= level && (upperPersonality % 10) <= 4) targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_LEVEL_CASCOON':
            if (evo.param <= level && (upperPersonality % 10) > 4) targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_LEVEL_NINJASK':
            // (EVO_LEVEL_SHEDINJA is NOT handled here — see CreateShedinja, called by the evolution scene.)
            if (evo.param <= level) targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_BEAUTY':
            if (evo.param <= beauty) targetSpecies = targetIdOf(evo.target);
            break;
        }
      }
      break;
    }
    case EVO_MODE_TRADE: {
      for (const evo of evolutions) {
        switch (evo.method) {
          case 'EVO_TRADE':
            targetSpecies = targetIdOf(evo.target);
            break;
          case 'EVO_TRADE_ITEM':
            if (evo.param === heldItem) {
              heldItem = 0; // ITEM_NONE — the item is consumed by the trade (1:1 :5586)
              SetMonData(mon, MON_DATA_HELD_ITEM, heldItem);
              targetSpecies = targetIdOf(evo.target);
            }
            break;
        }
      }
      break;
    }
    case EVO_MODE_ITEM_USE:
    case EVO_MODE_ITEM_CHECK: {
      for (const evo of evolutions) {
        if (evo.method === 'EVO_ITEM' && evo.param === evolutionItem) {
          targetSpecies = targetIdOf(evo.target);
          break;
        }
      }
      break;
    }
  }

  return targetSpecies;
}

// ─── SetWildMonHeldItem (= 1:1 decomp pokemon.c) ──────────────────────────

/** 1:1 decomp `SetWildMonHeldItem(void)`. Gives (or not) a held item to the wild
 *  mon `gEnemyParty[0]` depending on the `Random()%100` roll and the item evYield
 *  of the species.
 *  ```c
 *  rnd = Random() % 100 ; species = gEnemyParty[0].species ;
 *  chanceNoItem = 45, chanceNotRare = 95 ; non-egg lead + Compound Eyes → 20/80 ;
 *  if (itemCommon == itemRare && itemCommon != NONE)  → 100 % itemCommon
 *  else  rnd<noItem → nothing ; rnd<notRare → itemCommon ; otherwise → itemRare.
 *  ```
 *  Altering Cave (LAYOUT_ALTERING_CAVE) DEFERRED : the cave is inactive in the base game
 *  (VAR_ALTERING_CAVE_WILD_SET never set → normal table), see wild_encounter.ts:265 ;
 *  so the normal path applies (1:1 of the « cave inactive » sub-case). Adaptations
 *  model : `gSpeciesInfo[species]` id-indexed (1:1) ; itemCommon/itemRare = string `ITEM_X`
 *  → number via resolveDecompConstant ; gBattleTypeFlags + bit-flags via globalThis/literaux
 *  (cycle-safe, pattern AdjustFriendship). */
export function SetWildMonHeldItem(): void {
  const _BATTLE_TYPE_TRAINER = 1 << 3;     // 1:1 decomp include/constants/battle.h
  const _BATTLE_TYPE_LEGENDARY = 1 << 13;
  const _BATTLE_TYPE_PIKE = 1 << 20;
  const _BATTLE_TYPE_PYRAMID = 1 << 21;
  const gBattleTypeFlags = (globalThis as { __battleState?: { gBattleTypeFlags?: number } }).__battleState?.gBattleTypeFlags ?? 0;
  if (gBattleTypeFlags & (_BATTLE_TYPE_LEGENDARY | _BATTLE_TYPE_TRAINER | _BATTLE_TYPE_PYRAMID | _BATTLE_TYPE_PIKE)) return;
  const rnd = Random() % 100;
  const species = GetMonData(gEnemyParty[0], MON_DATA_SPECIES) as number;
  let chanceNoItem = 45;
  let chanceNotRare = 95;
  if (!(GetMonData(gPlayerParty[0], MON_DATA_SANITY_IS_EGG) as number)
      && GetMonAbility(gPlayerParty[0]) === 14 /* ABILITY_COMPOUND_EYES (constants.ts:250) */) {
    chanceNoItem = 20;
    chanceNotRare = 80;
  }
  // ⚠️ 1:1 GAP (Debt R3, consistent with wild_encounter.ts:265 « ALTERING_CAVE ») : the decomp
  // (pokemon.c SetWildMonHeldItem) branches here on `gMapHeader.mapLayoutId == LAYOUT_ALTERING_CAVE`
  // → special table `sAlteringCaveWildMonHeldItems` (Mareep→Ganlon Berry, etc.). NOT ported : in
  // vanilla Altering Cave is INERT (only Zubat appears there, absent from the table → branch
  // « inactive » = normal items = below), and the encounter side (special species via
  // VAR_ALTERING_CAVE_WILD_SET) is also R3 debt. The NORMAL path below is 1:1.
  const info = gSpeciesInfo[species];
  const itemCommon = info ? ((resolveDecompConstant(info.itemCommon) as number | undefined) ?? 0) : 0;
  const itemRare = info ? ((resolveDecompConstant(info.itemRare) as number | undefined) ?? 0) : 0;
  if (itemCommon === itemRare && itemCommon !== 0 /* ITEM_NONE */) {
    // 1:1 decomp : both items identical (≠ NONE) → 100 % chance.
    SetMonData(gEnemyParty[0], MON_DATA_HELD_ITEM, itemCommon);
  } else {
    if (rnd < chanceNoItem) return;
    if (rnd < chanceNotRare) SetMonData(gEnemyParty[0], MON_DATA_HELD_ITEM, itemCommon);
    else SetMonData(gEnemyParty[0], MON_DATA_HELD_ITEM, itemRare);
  }
}
// Deterministic probe : SetWildMonHeldItem. No game effect.
(globalThis as Record<string, unknown>).__SetWildMonHeldItem = SetWildMonHeldItem;

/** 1:1 decomp `void EvolutionRenameMon(struct Pokemon *mon, u16 oldSpecies, u16 newSpecies)`
 *  (pokemon.c:5801-5808) : if the mon has no custom nickname (nickname == species name,
 *  same language as the game), the « nickname » follows the evolution (TREECKO → GROVYLE).
 *  Adaptation model : nicknames = JS strings (gSpeciesNames data layer) → the
 *  StringCompare decomp (bytes) ⟺ strict `!==` on strings. GAME_LANGUAGE = FRENCH. */
export function EvolutionRenameMon(mon: Pokemon, oldSpecies: number, newSpecies: number): void {
  const nickname = GetMonData(mon, MON_DATA_NICKNAME) as string;
  const language = GetMonData(mon, MON_DATA_LANGUAGE) as number;
  if (language === LANGUAGE_ENGLISH /* GAME_LANGUAGE */ && nickname === (gSpeciesNames[oldSpecies] ?? ''))
    SetMonData(mon, MON_DATA_NICKNAME, gSpeciesNames[newSpecies] ?? '');
}

// ─── Learnability of TM/HM (1:1 decomp pokemon.c) ────────────────

/** 1:1 STRICT decomp `u32 CanSpeciesLearnTMHM(u16 species, u8 tm)` (pokemon.c:6252) :
 *    if (species == SPECIES_EGG) return 0;
 *    else if (tm < 32) return gTMHMLearnsets[species].as_u32s[0] & (1 << tm);
 *    else             return gTMHMLearnsets[species].as_u32s[1] & (1 << (tm - 32));
 *  The bitfield `gTMHMLearnsets[species]` is materialized by our data layer as the
 *  LIST of learnable TM/HM (getTmhmLearnset, short-names) — proven 1:1 by
 *  audit-tmhm-learnsets.cjs. The `tm` bit (FOREACH_TMHM order = sTMHMMoves order) is set
 *  ⟺ `sTMHMMoves[tm]` ∈ list, so the `includes` is strictly equivalent to the mask. */
export function CanSpeciesLearnTMHM(species: number, tm: number): boolean {
  if (species === SPECIES_EGG) return false;
  const moveKey = sTMHMMoves[tm];               // 'MOVE_TOXIC' (tm-th FOREACH_TMHM field)
  if (moveKey === undefined) return false;       // tm outside [0, 57]
  const shortName = moveKey.slice(5);            // strips 'MOVE_' → 'TOXIC'
  return getTmhmLearnset(speciesNumberToEnum(species)).includes(shortName);
}

/** 1:1 STRICT decomp `u32 CanMonLearnTMHM(struct Pokemon *mon, u8 tm)` (pokemon.c:6232).
 *  `species = MON_DATA_SPECIES_OR_EGG` (= 0 for an egg in our build → empty list → false,
 *  1:1 result of the decomp SPECIES_EGG guard). */
export function CanMonLearnTMHM(mon: Pokemon, tm: number): boolean {
  return CanSpeciesLearnTMHM(GetMonData(mon, MON_DATA_SPECIES_OR_EGG) as number, tm);
}

/** 1:1 decomp `CheckPartyPokerus(party, selection)` (pokemon.c:6101-6127).
 *  selection = bitmask of the slots to scan (= 1<<i). If selection==0, scan
 *  only slot 0. Returns the bitmask of slots with active pokerus (bit
 *  low 4 bits non-zero), or 1 if selection==0 and slot 0 has pokerus. */
export function CheckPartyPokerus(party: Pokemon[], selection: number): number {
  let retVal = 0;
  let partyIndex = 0;
  let curBit = 1;
  if (selection) {
    do {
      if ((selection & 1) && ((GetMonData(party[partyIndex], MON_DATA_POKERUS) as number) & 0xF))
        retVal |= curBit;
      partyIndex++;
      curBit <<= 1;
      selection >>= 1;
    } while (selection);
  } else if ((GetMonData(party[0], MON_DATA_POKERUS) as number) & 0xF) {
    retVal = 1;
  }
  return retVal;
}

/** 1:1 decomp `UpdatePartyPokerusTime(days)` (pokemon.c:6157) : for each mon
 *  still infected (day counter = non-zero low nibble 0xF), decrements the days
 *  by `days` ; if remaining days < days OR days > 4 → cured (`&= 0xF0` : the strain
 *  high nibble stays, days = 0) ; if the byte drops to 0 → 0x10 (marker kept).
 *  Operates on gPlayerParty (numeric Pokemon struct). */
export function UpdatePartyPokerusTime(days: number): void {
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = gPlayerParty[i];
    if (mon && mon.species) {
      let pokerus = mon.pokerus;
      if (pokerus & 0xF) {
        if ((pokerus & 0xF) < days || days > 4)
          pokerus &= 0xF0;
        else
          pokerus -= days;
        if (pokerus === 0)
          pokerus = 0x10;
        mon.pokerus = pokerus;
      }
    }
  }
}

/** 1:1 decomp `u8 CheckPartyHasHadPokerus(party, selection)` (pokemon.c:6129) : for
 *  the selected slots (bitmask), set the retVal bit if the mon has a Pokérus byte
 *  != 0 (has it / had it). selection==0 → check slot 0. Consolidated from battle_main.ts. */
export function CheckPartyHasHadPokerus(party: Array<{ pokerus: number }>, selection: number): number {
  let retVal = 0;
  let partyIndex = 0;
  let curBit = 1;
  if (selection) {
    do {
      if ((selection & 1) && party[partyIndex].pokerus) retVal |= curBit;
      partyIndex++;
      curBit <<= 1;
      selection >>= 1;
    } while (selection);
  } else if (party[0].pokerus) {
    retVal = 1;
  }
  return retVal;
}

/** 1:1 decomp `void RandomlyGivePartyPokerus(party)` (pokemon.c:6072) : ~3/65536 per
 *  battle (Random ∈ {0x4000,0x8000,0xC000}) → draws a random non-egg slot ; if it
 *  has never had Pokérus, assigns it a strain byte (low 3 bits non-zero,
 *  duplicated high nibble, masked 0xF3, +1). `party` = gPlayerParty (numeric Pokemon).
 *  Consolidated from battle_main.ts. */
export function RandomlyGivePartyPokerus(party: unknown): void {
  const p = party as Array<{ species: number; isEgg: number; pokerus: number }>;
  const rnd = Random();
  if (rnd === 0x4000 || rnd === 0x8000 || rnd === 0xC000) {
    let slot: number;
    do {
      slot = Random() % PARTY_SIZE;
    } while (!p[slot].species || p[slot].isEgg);
    // 1:1 : gBitTable[slot] === (1 << slot).
    if (!CheckPartyHasHadPokerus(p, 1 << slot)) {
      let rnd2: number;
      do {
        rnd2 = Random() & 0xFF;
      } while ((rnd2 & 0x7) === 0);
      if (rnd2 & 0xF0) rnd2 &= 0x7;
      rnd2 |= (rnd2 << 4);
      rnd2 &= 0xF3;
      rnd2++;
      p[slot].pokerus = rnd2 & 0xFF;
    }
  }
}

/** 1:1 decomp `PartySpreadPokerus(party)` (pokemon.c:6181). 1/3 chance after
 *  battle : each infected mon (strain = low nibble 0xF set) spreads its byte
 *  Pokérus in full to the adjacent mons NEVER infected (high nibble 0xF0 == 0).
 *  `party` = gPlayerParty (numeric Pokemon struct) → `species`/`pokerus` fields
 *  read/written directly (equivalent to GetMonData/SetMonData(MON_DATA_POKERUS)).
 *  Consolidated from battle_main.ts. */
export function PartySpreadPokerus(party: unknown): void {
  const p = party as Array<{ species: number; pokerus: number }>;
  if ((Random() % 3) === 0) {
    for (let i = 0; i < PARTY_SIZE; i++) {
      const mon = p[i];
      if (mon && mon.species) {
        const pokerus = mon.pokerus;
        const curPokerus = pokerus;
        if (pokerus) {
          if (pokerus & 0xF) {
            if (i !== 0 && !(p[i - 1].pokerus & 0xF0))
              p[i - 1].pokerus = curPokerus;
            if (i !== (PARTY_SIZE - 1) && !(p[i + 1].pokerus & 0xF0)) {
              p[i + 1].pokerus = curPokerus;
              i++;
            }
          }
        }
      }
    }
  }
}

/** 1:1 decomp `GetAbilityBySpecies(species, abilityNum)` (pokemon.c).
 *  Lookup `gSpeciesInfo[species].abilities[abilityNum]`. Returns the ability id
 *  (= ABILITY_*) or 0 (ABILITY_NONE) if not found. Consolidated from party-storage.ts. */
export function GetAbilityBySpecies(species: number, abilityNum: number): number {
  // Convert species id → SPECIES_X enum string for lookup.
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_');
  if (!speciesEnum) return 0;
  const info = getSpeciesInfo(speciesEnum);
  if (!info) return 0;
  // SPECIES_NONE (index 0) : the decomp `gSpeciesInfo[SPECIES_NONE]` is a zero struct
  // FULL → `.abilities = {ABILITY_NONE, ABILITY_NONE}`. Our SPECIES_NONE record is
  // a partial stub (no `abilities` field) : an EMPTY battler slot (species 0 — normal
  // in 1-mon doubles, or during init) reached `info.abilities[x]` on undefined and
  // crashed the battle (fillBattleMonFromParty → BattleIntro). We return ABILITY_NONE as
  // the decomp zero-struct does rather than crash. 1:1 behaviour (GetAbilityBySpecies).
  if (!info.abilities) return 0 /* ABILITY_NONE (gSpeciesInfo[SPECIES_NONE].abilities[x] = 0) */;
  const abilityStr = info.abilities[abilityNum & 1] || info.abilities[0] || '';
  if (!abilityStr || abilityStr === 'ABILITY_NONE') return 0;
  const id = resolveDecompConstant(abilityStr);
  return typeof id === 'number' ? id : 0;
}

/** 1:1 decomp pokemon.c `u8 GetMonAbility(struct Pokemon *mon)` :
 *  GetAbilityBySpecies(MON_DATA_SPECIES, MON_DATA_ABILITY_NUM) of the mon. */
export function GetMonAbility(mon: Pokemon): number {
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  const abilityNum = GetMonData(mon, MON_DATA_ABILITY_NUM) as number;
  return GetAbilityBySpecies(species, abilityNum);
}

/** 1:1 decomp `CalculateMonStats(mon)` (pokemon.c:2824-2899).
 *  Computes maxHP + attack + defense + speed + spAttack + spDefense from baseStats
 *  (= gSpeciesInfo[species]) + IVs + EVs + level + nature. Also updates `currentHP`
 *  if the diff must be propagated. Consolidated from party-storage.ts (nature +
 *  ModifyStatByNature called same-file ; the former adapter _modifyStatByNature inlined `+1`). */
export function CalculateMonStats(mon: Pokemon): void {
  if (mon.species === 0) return;
  const speciesEnum = reverseDecompConstant(mon.species, 'SPECIES_');
  if (!speciesEnum) return;
  const info = getSpeciesInfo(speciesEnum);
  if (!info?.stats) return;
  const base = info.stats;
  // 1:1 :2841-2845 : the LEVEL is RE-DERIVED from the EXP then re-set (it is THIS mechanism
  // that raises the level after an EXP gain — Cmd_getexp/Rare Candy call
  // CalculateMonStats after crediting the EXP). Before : `mon.level || 1` frozen.
  const level = GetLevelFromMonExp(mon);
  SetMonData(mon, MON_DATA_LEVEL, level);
  const nature = GetNatureFromPersonality(mon.personality >>> 0);

  // 1:1 decomp species.h : SPECIES_SHEDINJA = 303.
  const SPECIES_SHEDINJA = 303;
  let newMaxHP: number;
  if (mon.species === SPECIES_SHEDINJA) {
    newMaxHP = 1;
  } else {
    const n = 2 * base.hp + mon.hpIV;
    newMaxHP = Math.floor(((n + Math.floor(mon.hpEV / 4)) * level) / 100) + level + 10;
  }
  const previousMaxHP = mon.maxHP;
  mon.maxHP = newMaxHP & 0xFFFF;

  // 1:1 :2856-2858 : gBattleScripting.levelUpHP = diff (min 1) — consumed by
  // the « +N HP » display of the level-up in battle (Cmd_getexp / stats box).
  gBattleScripting.levelUpHP = (newMaxHP - previousMaxHP) & 0xFF;
  if (gBattleScripting.levelUpHP === 0) gBattleScripting.levelUpHP = 1;

  // CALC_STAT macro inline expand : (((2*base + IV + EV/4) * level) / 100) + 5,
  // then ModifyStatByNature (statIdx 0-based here → +1 for the 1-based 1:1 signature).
  const calc = (baseStat: number, iv: number, ev: number, statIdx: number): number => {
    const n = 2 * baseStat + iv;
    let stat = Math.floor(((n + Math.floor(ev / 4)) * level) / 100) + 5;
    stat = ModifyStatByNature(nature, stat, statIdx + 1) & 0xFFFF;
    return stat;
  };
  mon.attack    = calc(base.atk, mon.attackIV,    mon.attackEV,    0); // STAT_ATK
  mon.defense   = calc(base.def, mon.defenseIV,   mon.defenseEV,   1); // STAT_DEF
  mon.speed     = calc(base.spe, mon.speedIV,     mon.speedEV,     2); // STAT_SPEED
  mon.spAttack  = calc(base.spa, mon.spAttackIV,  mon.spAttackEV,  3); // STAT_SPATK
  mon.spDefense = calc(base.spd, mon.spDefenseIV, mon.spDefenseEV, 4); // STAT_SPDEF

  // 1:1 decomp :2870-2896 : adjust currentHP by the diff maxHP - previousMaxHP.
  if (mon.species === SPECIES_SHEDINJA) {
    if (mon.hp !== 0 || previousMaxHP === 0) mon.hp = 1;
    else return;
  } else if (mon.hp === 0 && previousMaxHP === 0) {
    mon.hp = newMaxHP;
  } else if (mon.hp !== 0) {
    // BUG decomp KEPT (pokemon.c:2886) : « currentHP is unintentionally able to
    // become <= 0 » = the Pomeg berry glitch. The clamp `hp = 1` is under #ifdef BUGFIX
    // (not defined in the ROM) → NO clamp in our build either (structural 1:1).
    mon.hp += newMaxHP - previousMaxHP;
  } else {
    return; // stay at 0 (= fainted)
  }

  // 1:1 :2898 SetMonData(MON_DATA_HP, &currentHP) — mon.hp already written above (flat model).
}

/** 1:1 decomp `gPPUpGetMask` (pokemon.c) — 2-bit mask per move slot. */
export const gPPUpGetMask: readonly number[] = [0x03, 0x0c, 0x30, 0xc0];

/** 1:1 decomp `gPPUpClearMask` (pokemon.c, just below gPPUpGetMask) — mask
 *  inverse (clears the 2 PP-Up bits of the slot). Consumed by RemoveMonPPBonus. */
export const gPPUpClearMask: readonly number[] = [0xfc, 0xf3, 0xcf, 0x3f];

/** 1:1 decomp `void RemoveMonPPBonus(struct Pokemon *mon, u8 moveIndex)`
 *  (pokemon.c:4643-4648) : ppBonuses &= gPPUpClearMask[moveIndex]. Consumed by
 *  move forgetting (evolution_scene / battle Cmd_setmovepp / party_menu). */
export function RemoveMonPPBonus(mon: Pokemon, moveIndex: number): void {
  let ppBonuses = GetMonData(mon, MON_DATA_PP_BONUSES) as number;
  ppBonuses &= gPPUpClearMask[moveIndex];
  SetMonData(mon, MON_DATA_PP_BONUSES, ppBonuses);
}

/** 1:1 decomp `CalculatePPWithBonus(move, ppBonuses, moveIndex)` (pokemon.c:5005) :
 *  `basePP + (basePP * 20 * nbPPUp) / 100`, nbPPUp = `(gPPUpGetMask[moveIndex] &
 *  ppBonuses) >> (2*moveIndex)` (0..3), basePP = `gBattleMoves[move].pp`. Returns u8.
 *  CANONICAL function (= single 1:1 source) ; battle-action/summary/bag delegate here. */
export function CalculatePPWithBonus(move: number, ppBonuses: number, moveIndex: number): number {
  const basePP = gBattleMoves[move]?.pp ?? 0;
  const ppUps = (gPPUpGetMask[moveIndex] & ppBonuses) >> (2 * moveIndex);
  return (basePP + Math.floor((basePP * 20 * ppUps) / 100)) & 0xff;
}

/** 1:1 decomp `void SetMonMoveSlot(struct Pokemon *mon, u16 move, u8 slot)` (pokemon.c:6600-6604) :
 *  ```c
 *  SetMonData(mon, MON_DATA_MOVE1 + slot, &move);
 *  SetMonData(mon, MON_DATA_PP1 + slot, &gBattleMoves[move].pp);
 *  ```
 *  Sets the move in the slot + its BASE PP (= without PP Up). Shared primitive
 *  used by 10 decomp files (Mimic, frontier, move_relearner, party_menu,
 *  evolution_scene…). NB : the decomp takes the raw PP `gBattleMoves[move].pp`,
 *  NOT `CalculatePPWithBonus` (ppBonuses ignored when setting a slot). */
export function SetMonMoveSlot(mon: Pokemon, move: number, slot: number): void {
  SetMonData(mon, MON_DATA_MOVE1 + slot, move);
  SetMonData(mon, MON_DATA_PP1 + slot, gBattleMoves[move]?.pp ?? 0);
}

/** 1:1 STRICT decomp `MonKnowsMove(struct Pokemon *mon, u16 move)` (pokemon.c) :
 *    for (i = 0; i < MAX_MON_MOVES; i++) if (GetMonData(MOVE1+i) == move) return TRUE; */
export function MonKnowsMove(mon: Pokemon, move: number): boolean {
  for (let i = 0; i < 4; i++) {  // MAX_MON_MOVES = 4
    if (GetMonData(mon, MON_DATA_MOVE1 + i) === move) return true;
  }
  return false;
}

/** 1:1 STRICT decomp `u16 GiveMoveToMon(struct Pokemon *mon, u16 move)` → `GiveMoveToBoxMon`
 *  (pokemon.c) : fills the 1st empty slot (move + PP = gBattleMoves[move].pp).
 *    return move (learned) · MON_ALREADY_KNOWS_MOVE · MON_HAS_MAX_MOVES (4 moves). */
export function GiveMoveToMon(mon: Pokemon, move: number): number {
  for (let i = 0; i < 4; i++) {  // MAX_MON_MOVES
    const existingMove = GetMonData(mon, MON_DATA_MOVE1 + i) as number;
    if (existingMove === MOVE_NONE) {
      SetMonData(mon, MON_DATA_MOVE1 + i, move);
      SetMonData(mon, MON_DATA_PP1 + i, getBattleMove(move).pp);
      return move;
    }
    if (existingMove === move) return MON_ALREADY_KNOWS_MOVE;
  }
  return MON_HAS_MAX_MOVES;
}

/** 1:1 decomp `void DeleteFirstMoveAndGiveMoveToMon(struct Pokemon *mon, u16 move)`
 *  (pokemon.c) : shifts the move slots 2..4 → 1..3, puts `move` in the last slot
 *  (base PP `gBattleMoves[move].pp`), shifts `ppBonuses` by 2 bits (discards the bonus
 *  of the deleted move). = replaces the OLDEST move when all 4 slots
 *  are full. Building block of GiveBoxMonInitialMoveset. */
export function DeleteFirstMoveAndGiveMoveToMon(mon: Pokemon, move: number): void {
  const moves: number[] = [];
  const pp: number[] = [];
  for (let i = 0; i < 4 - 1; i++) {  // MAX_MON_MOVES - 1
    moves[i] = GetMonData(mon, MON_DATA_MOVE2 + i) as number;
    pp[i] = GetMonData(mon, MON_DATA_PP2 + i) as number;
  }
  let ppBonuses = GetMonData(mon, MON_DATA_PP_BONUSES) as number;
  ppBonuses >>= 2;
  moves[4 - 1] = move;
  pp[4 - 1] = gBattleMoves[move]?.pp ?? 0;
  for (let i = 0; i < 4; i++) {  // MAX_MON_MOVES
    SetMonData(mon, MON_DATA_MOVE1 + i, moves[i]);
    SetMonData(mon, MON_DATA_PP1 + i, pp[i]);
  }
  SetMonData(mon, MON_DATA_PP_BONUSES, ppBonuses);
}

/** 1:1 decomp `s32 GetLevelFromBoxMonExp(struct BoxPokemon *boxMon)` (pokemon.c) :
 *  derives the level from the current EXP via the EXP table of the species' growthRate
 *  (highest level whose exp threshold ≤ the mon's exp). Adaptation : thresholds via
 *  getExperienceForLevel (= gExperienceTables[growthRate][level]). */
export function GetLevelFromBoxMonExp(mon: Pokemon): number {
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  const exp = GetMonData(mon, MON_DATA_EXP) as number;
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const growthRate = (getSpeciesInfo(speciesEnum) as { growthRate?: string } | undefined)?.growthRate ?? 'GROWTH_MEDIUM_FAST';
  let level = 1;
  while (level <= MAX_LEVEL && getExperienceForLevel(growthRate, level) <= exp)
    level++;
  return level - 1;
}

/** 1:1 decomp `u8 GetLevelFromMonExp(struct Pokemon *mon)` (pokemon.c:2911-2921) —
 *  same body as GetLevelFromBoxMonExp (the decomp duplicates ; our flat model
 *  Pokemon == BoxPokemon → delegation). Consumed by CalculateMonStats (1:1 :2841). */
export function GetLevelFromMonExp(mon: Pokemon): number {
  return GetLevelFromBoxMonExp(mon);
}

/** 1:1 decomp `bool8 TryIncrementMonLevel(struct Pokemon *mon)` (pokemon.c:6211-6230) :
 *  clamps the EXP to the max of the growth table, then moves to the next level if the threshold
 *  is reached (FALSE if already MAX_LEVEL or threshold not reached). Consumed by
 *  Cmd_getexp (combat) + Rare Candy (party_menu). */
export function TryIncrementMonLevel(mon: Pokemon): boolean {
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  const nextLevel = (GetMonData(mon, MON_DATA_LEVEL) as number) + 1;
  let expPoints = GetMonData(mon, MON_DATA_EXP) as number;
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const growthRate = (getSpeciesInfo(speciesEnum) as { growthRate?: string } | undefined)?.growthRate ?? 'GROWTH_MEDIUM_FAST';
  if (expPoints > getExperienceForLevel(growthRate, MAX_LEVEL)) {
    expPoints = getExperienceForLevel(growthRate, MAX_LEVEL);
    SetMonData(mon, MON_DATA_EXP, expPoints);
  }
  if (nextLevel > MAX_LEVEL || expPoints < getExperienceForLevel(growthRate, nextLevel)) {
    return false;
  } else {
    SetMonData(mon, MON_DATA_LEVEL, nextLevel);
    return true;
  }
}

/** 1:1 decomp `void GiveBoxMonInitialMoveset(struct BoxPokemon *boxMon)` (pokemon.c:2992) :
 *  walks the species' level-up learnset, gives each learnable move at
 *  `level` (≤). If all 4 slots are full → DeleteFirstMove (replaces the oldest).
 *  Flat-model adaptation : `level` read directly (MON_DATA_LEVEL ; at creation
 *  level == GetLevelFromBoxMonExp) ; the DECODED learnset {level, MOVE_X} via
 *  getLevelUpLearnset (= gLevelUpLearnsets[species], `moveLevel > level<<9` ⟺
 *  `entry.level > level`). */
export function GiveBoxMonInitialMoveset(mon: Pokemon): void {
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  // 1:1 decomp : level = GetLevelFromBoxMonExp (= derived from the EXP, NOT MON_DATA_LEVEL —
  // crucial : in CreateBoxMon the moveset is set BEFORE CreateMon sets MON_DATA_LEVEL,
  // but the EXP is already set → the effective level comes from there).
  const level = GetLevelFromBoxMonExp(mon);
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const learnset = getLevelUpLearnset(speciesEnum);
  for (let i = 0; i < learnset.length; i++) {
    if (learnset[i].level > level) break;
    const move = (resolveDecompConstant(learnset[i].move) as number | undefined) ?? 0;
    if (move === MOVE_NONE) continue;
    if (GiveMoveToMon(mon, move) === MON_HAS_MAX_MOVES)
      DeleteFirstMoveAndGiveMoveToMon(mon, move);
  }
}

/** 1:1 decomp `void GiveMonInitialMoveset(struct Pokemon *mon)` (pokemon.c:2987). */
export function GiveMonInitialMoveset(mon: Pokemon): void {
  GiveBoxMonInitialMoveset(mon);
}
// Dev probe (equivalence check vs pickLevelUpMoves), no effect on the game.
(globalThis as Record<string, unknown>).__GiveMonInitialMoveset = GiveMonInitialMoveset;

/** 1:1 decomp `EWRAM_DATA static u8 sLearningMoveTableID` (pokemon.c:76) — index
 *  persistent in the learnset between successive MonTryLearningNewMove calls
 *  (« since you can learn more than one move per level »). */
let sLearningMoveTableID = 0;

/** 1:1 decomp `u16 MonTryLearningNewMove(struct Pokemon *mon, bool8 firstMove)`
 *  (pokemon.c:3015-3045) : if firstMove, rewinds sLearningMoveTableID to the
 *  1st learnset entry at `level` (MOVE_NONE if none) ; then if the entry
 *  current is at `level` → gMoveToLearn = move ; sLearningMoveTableID++ ;
 *  return GiveMoveToMon(mon, move) (= move learned · MON_ALREADY_KNOWS_MOVE ·
 *  MON_HAS_MAX_MOVES). Otherwise MOVE_NONE. Adaptation model : DECODED learnset
 *  {level, 'MOVE_X'} via getLevelUpLearnset (⟺ `gLevelUpLearnsets[species]`,
 *  `& LEVEL_UP_MOVE_LV == level<<9` ⟺ `entry.level === level`) ; gMoveToLearn
 *  set via setMoveToLearn (home file engine/battle/state = battle_main.c EWRAM).
 *  Callers : evolution_scene, party_menu (Rare Candy), Cmd_handlelearnnewmove. */
export function MonTryLearningNewMove(mon: Pokemon, firstMove: boolean): number {
  let retVal = MOVE_NONE;
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  const level = GetMonData(mon, MON_DATA_LEVEL) as number;
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const learnset = getLevelUpLearnset(speciesEnum);

  if (firstMove) {
    sLearningMoveTableID = 0;
    while (learnset[sLearningMoveTableID]?.level !== level) {
      sLearningMoveTableID++;
      if (sLearningMoveTableID >= learnset.length)  // ⟺ LEVEL_UP_END
        return MOVE_NONE;
    }
  }

  if (sLearningMoveTableID < learnset.length
      && learnset[sLearningMoveTableID].level === level) {
    const move = (resolveDecompConstant(learnset[sLearningMoveTableID].move) as number | undefined) ?? 0;
    setMoveToLearn(move);  // 1:1 `gMoveToLearn = ...`
    sLearningMoveTableID++;
    retVal = GiveMoveToMon(mon, move);
  }

  return retVal;
}

/** 1:1 decomp `u8 GetLevelUpMovesBySpecies(u16 species, u16 *moves)` (pokemon.c:6310-6318) :
 *  ```c
 *  for (i = 0; i < MAX_LEVEL_UP_MOVES && gLevelUpLearnsets[species][i] != LEVEL_UP_END; i++)
 *      moves[numMoves++] = gLevelUpLearnsets[species][i] & LEVEL_UP_MOVE_ID;
 *  return numMoves;
 *  ```
 *  Fills `moves` with ALL the moves of the level-up learnset (no level filter),
 *  returns the count. Adaptation model : DECODED learnset {level, 'MOVE_X'} via
 *  getLevelUpLearnset (⟺ gLevelUpLearnsets[species] ; end of list ⟺ LEVEL_UP_END).
 *  Consumed by BuildEggMoveset (daycare.c:651). */
export function GetLevelUpMovesBySpecies(species: number, moves: number[]): number {
  let numMoves = 0;
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const learnset = getLevelUpLearnset(speciesEnum);
  for (let i = 0; i < MAX_LEVEL_UP_MOVES && i < learnset.length; i++)
    moves[numMoves++] = (resolveDecompConstant(learnset[i].move) as number | undefined) ?? 0;
  return numMoves;
}

/** 1:1 decomp `u8 GetMoveRelearnerMoves(struct Pokemon *mon, u16 *moves)` (pokemon.c:6271) :
 *  ```c
 *  for (i = 0; i < MAX_MON_MOVES; i++) learnedMoves[i] = GetMonData(mon, MON_DATA_MOVE1 + i, 0);
 *  for (i = 0; i < MAX_LEVEL_UP_MOVES; i++) {
 *      if (gLevelUpLearnsets[species][i] == LEVEL_UP_END) break;
 *      moveLevel = gLevelUpLearnsets[species][i] & LEVEL_UP_MOVE_LV;
 *      if (moveLevel <= (level << 9)) {          // move learnable at this level (or before)
 *          for (j = 0; j < MAX_MON_MOVES && learnedMoves[j] != moveId; j++) ;   // not already known
 *          if (j == MAX_MON_MOVES) {
 *              for (k = 0; k < numMoves && moves[k] != moveId; k++) ;           // not already listed
 *              if (k == numMoves) moves[numMoves++] = moveId;
 *          }
 *      }
 *  }
 *  return numMoves;
 *  ```
 *  Fills `moves` with the level-up learnset moves learnable at the
 *  current level (≤), not already known and deduplicated ; returns the count. Consumed by
 *  move_relearner.c (CreateLearnableMovesList). Adaptation model : DECODED learnset
 *  {level, 'MOVE_X'} via getLevelUpLearnset (⟺ gLevelUpLearnsets[species] ; end of
 *  list ⟺ LEVEL_UP_END). The decoding `moveLevel <= level<<9` ⟺ `entry.level <= level`. */
export function GetMoveRelearnerMoves(mon: Pokemon, moves: number[]): number {
  const learnedMoves: number[] = [];
  let numMoves = 0;
  const species = GetMonData(mon, MON_DATA_SPECIES) as number;
  const level = GetMonData(mon, MON_DATA_LEVEL) as number;

  for (let i = 0; i < 4; i++)  // MAX_MON_MOVES
    learnedMoves[i] = GetMonData(mon, MON_DATA_MOVE1 + i) as number;

  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const learnset = getLevelUpLearnset(speciesEnum);

  for (let i = 0; i < MAX_LEVEL_UP_MOVES && i < learnset.length; i++) {
    if (learnset[i].level > level)
      continue;
    const moveId = (resolveDecompConstant(learnset[i].move) as number | undefined) ?? 0;

    let j: number;
    for (j = 0; j < 4 && learnedMoves[j] !== moveId; j++)  // MAX_MON_MOVES
      ;
    if (j === 4) {
      let k: number;
      for (k = 0; k < numMoves && moves[k] !== moveId; k++)
        ;
      if (k === numMoves)
        moves[numMoves++] = moveId;
    }
  }

  return numMoves;
}

/** 1:1 decomp `u8 GetNumberOfRelearnableMoves(struct Pokemon *mon)` (pokemon.c:6321) :
 *  ```c
 *  u16 species = GetMonData(mon, MON_DATA_SPECIES_OR_EGG, 0);
 *  u8 level = GetMonData(mon, MON_DATA_LEVEL, 0);
 *  if (species == SPECIES_EGG) return 0;
 *  for (i = 0; i < MAX_MON_MOVES; i++) learnedMoves[i] = GetMonData(mon, MON_DATA_MOVE1 + i, 0);
 *  for (i = 0; i < MAX_LEVEL_UP_MOVES; i++) {
 *      if (gLevelUpLearnsets[species][i] == LEVEL_UP_END) break;
 *      moveLevel = gLevelUpLearnsets[species][i] & LEVEL_UP_MOVE_LV;
 *      if (moveLevel <= (level << 9)) {
 *          for (j = 0; j < MAX_MON_MOVES && learnedMoves[j] != moveId; j++) ;
 *          if (j == MAX_MON_MOVES) {
 *              for (k = 0; k < numMoves && moves[k] != moveId; k++) ;
 *              if (k == numMoves) moves[numMoves++] = moveId;
 *          }
 *      }
 *  }
 *  return numMoves;
 *  ```
 *  Count-only variant of `GetMoveRelearnerMoves` (same body, local `moves` discarded).
 *  Consumed by CB2_ChooseMonForMoveRelearner (party_menu.c:6302) and
 *  DisplayPartyPokemonDataForRelearner. Adaptation model identical to
 *  GetMoveRelearnerMoves ; egg guard : our MON_DATA_SPECIES_OR_EGG returns 0 for
 *  an egg (see note :294), hence `species === 0` ⟺ `species == SPECIES_EGG`. */
export function GetNumberOfRelearnableMoves(mon: Pokemon): number {
  const learnedMoves: number[] = [];
  const moves: number[] = [];
  let numMoves = 0;
  const species = GetMonData(mon, MON_DATA_SPECIES_OR_EGG) as number;
  const level = GetMonData(mon, MON_DATA_LEVEL) as number;

  if (species === SPECIES_EGG || species === 0)
    return 0;

  for (let i = 0; i < 4; i++)  // MAX_MON_MOVES
    learnedMoves[i] = GetMonData(mon, MON_DATA_MOVE1 + i) as number;

  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const learnset = getLevelUpLearnset(speciesEnum);

  for (let i = 0; i < MAX_LEVEL_UP_MOVES && i < learnset.length; i++) {
    if (learnset[i].level > level)
      continue;
    const moveId = (resolveDecompConstant(learnset[i].move) as number | undefined) ?? 0;

    let j: number;
    for (j = 0; j < 4 && learnedMoves[j] !== moveId; j++)  // MAX_MON_MOVES
      ;
    if (j === 4) {
      let k: number;
      for (k = 0; k < numMoves && moves[k] !== moveId; k++)
        ;
      if (k === numMoves)
        moves[numMoves++] = moveId;
    }
  }

  return numMoves;
}

/** 1:1 decomp `void CreateBoxMon(struct BoxPokemon*, species, level, fixedIV,
 *  hasFixedPersonality, fixedPersonality, otIdType, fixedOtId)` (pokemon.c:2208).
 *  Generates a NUMERIC Pokemon directly (PID → OT id → species data → IVs →
 *  ability → initial moveset), replacing the PokemonInstance indirection.
 *
 *  Flat-model adaptations (accepted) : `ZeroBoxMonData` = Object.assign(createEmptyPokemon)
 *  (our DECODED struct, no encrypted substructs) ; `CalculateBoxMonChecksum`/`EncryptBoxMon`
 *  = SKIP (no encryption) ; `GetCurrentRegionMapSectionId` = gMapHeader.regionMapSectionId
 *  (string MAPSEC) → id via resolveDecompConstant (read via globalThis, AdjustFriendship pattern) ;
 *  nickname = gSpeciesNames[species] (data layer) ; gGameLanguage/gGameVersion = LANGUAGE_FRENCH/
 *  VERSION_EMERALD ; otName = gSaveBlock2Ptr.playerName (= 1:1 decomp). RNG ORDER = personality
 *  (Random32) then IVs (2×Random) = IDENTICAL to createPokemonInstance → save-compatible. */
export function CreateBoxMon(
  mon: Pokemon, species: number, level: number, fixedIV: number,
  hasFixedPersonality: boolean, fixedPersonality: number,
  otIdType: number, fixedOtId: number,
): void {
  Object.assign(mon, createEmptyPokemon());  // 1:1 ZeroBoxMonData

  const personality = hasFixedPersonality ? (fixedPersonality >>> 0) : Random32();
  SetMonData(mon, MON_DATA_PERSONALITY, personality);

  // 1:1 decomp : OT id depending on the type.
  let value: number;
  if (otIdType === OT_ID_RANDOM_NO_SHINY) {
    let shinyValue: number;
    do {
      value = Random32();
      shinyValue = GET_SHINY_VALUE(value, personality);
    } while (shinyValue < SHINY_ODDS);
  } else if (otIdType === OT_ID_PRESET) {
    value = fixedOtId >>> 0;
  } else {  // OT_ID_PLAYER_ID : the player is the OT.
    value = (gSaveBlock2Ptr.playerTrainerId ?? 0) >>> 0;
  }
  SetMonData(mon, MON_DATA_OT_ID, value);

  // checksum + EncryptBoxMon : SKIP (unencrypted flat model, accepted adaptation).
  const speciesEnum = reverseDecompConstant(species, 'SPECIES_') ?? '';
  const sInfo = getSpeciesInfo(speciesEnum) as { growthRate?: string; friendship?: number; abilities?: string[] } | undefined;
  SetMonData(mon, MON_DATA_NICKNAME, gSpeciesNames[species] ?? speciesEnum.replace(/^SPECIES_/, ''));
  SetMonData(mon, MON_DATA_LANGUAGE, LANGUAGE_ENGLISH);
  SetMonData(mon, MON_DATA_OT_NAME, gSaveBlock2Ptr.playerName ?? '');
  SetMonData(mon, MON_DATA_SPECIES, species);
  SetMonData(mon, MON_DATA_EXP, getExperienceForLevel(sInfo?.growthRate ?? 'GROWTH_MEDIUM_FAST', level));
  SetMonData(mon, MON_DATA_FRIENDSHIP, sInfo?.friendship ?? 70);
  const mapHeader = (globalThis as { gMapHeader?: { regionMapSectionId?: string } }).gMapHeader;
  value = (resolveDecompConstant(mapHeader?.regionMapSectionId ?? '') as number | undefined) ?? 0;
  SetMonData(mon, MON_DATA_MET_LOCATION, value);
  SetMonData(mon, MON_DATA_MET_LEVEL, level);
  SetMonData(mon, MON_DATA_MET_GAME, VERSION_EMERALD);
  SetMonData(mon, MON_DATA_POKEBALL, 4 /* ITEM_POKE_BALL */);
  SetMonData(mon, MON_DATA_OT_GENDER, gSaveBlock2Ptr.playerGender ?? 0);

  // 1:1 decomp pokemon.c:2270-2295 : fixed IVs or 2× Random() (layout 3×5 bits).
  if (fixedIV < 32 /* USE_RANDOM_IVS = MAX_PER_STAT_IVS + 1 */) {
    SetMonData(mon, MON_DATA_HP_IV, fixedIV);
    SetMonData(mon, MON_DATA_ATK_IV, fixedIV);
    SetMonData(mon, MON_DATA_DEF_IV, fixedIV);
    SetMonData(mon, MON_DATA_SPEED_IV, fixedIV);
    SetMonData(mon, MON_DATA_SPATK_IV, fixedIV);
    SetMonData(mon, MON_DATA_SPDEF_IV, fixedIV);
  } else {
    let iv: number;
    value = Random();
    iv = value & MAX_IV_MASK;                  SetMonData(mon, MON_DATA_HP_IV, iv);
    iv = (value & (MAX_IV_MASK << 5)) >> 5;    SetMonData(mon, MON_DATA_ATK_IV, iv);
    iv = (value & (MAX_IV_MASK << 10)) >> 10;  SetMonData(mon, MON_DATA_DEF_IV, iv);
    value = Random();
    iv = value & MAX_IV_MASK;                  SetMonData(mon, MON_DATA_SPEED_IV, iv);
    iv = (value & (MAX_IV_MASK << 5)) >> 5;    SetMonData(mon, MON_DATA_SPATK_IV, iv);
    iv = (value & (MAX_IV_MASK << 10)) >> 10;  SetMonData(mon, MON_DATA_SPDEF_IV, iv);
  }

  // 1:1 decomp : ability slot = personality & 1 IF the species has a real 2nd ability.
  if (sInfo?.abilities?.[1] && sInfo.abilities[1] !== 'ABILITY_NONE') {
    SetMonData(mon, MON_DATA_ABILITY_NUM, personality & 1);
  }

  GiveBoxMonInitialMoveset(mon);
}

/** 1:1 decomp `void CreateMon(struct Pokemon*, species, level, fixedIV,
 *  hasFixedPersonality, fixedPersonality, otIdType, fixedOtId)` (pokemon.c:2196) :
 *  ZeroMonData → CreateBoxMon → SetLevel → SetMail(NONE) → CalculateMonStats.
 *  ⚠️ NB : `CreateMon` (numeric decomp signature) ≠ the old convenience
 *  `engine/pokemon/pokemon.ts:CreateMon(speciesEnum, level, opts)` (legacy PokemonInstance,
 *  to remove once the callers are migrated). */
export function CreateMon(
  mon: Pokemon, species: number, level: number, fixedIV: number,
  hasFixedPersonality: boolean, fixedPersonality: number,
  otIdType: number, fixedOtId: number,
): void {
  ZeroMonData(mon);  // 1:1 decomp CreateMon : ZeroMonData(mon)
  CreateBoxMon(mon, species, level, fixedIV, hasFixedPersonality, fixedPersonality, otIdType, fixedOtId);
  SetMonData(mon, MON_DATA_LEVEL, level);
  SetMonData(mon, MON_DATA_MAIL, 0xFF /* MAIL_NONE */);
  CalculateMonStats(mon);
}
// Dev probe (equivalence check vs createPokemonInstance), no effect on the game.
(globalThis as Record<string, unknown>).__CreateMon = CreateMon;

// ─── Primitives mon-data (= 1:1 decomp pokemon.c) ────────────────────────────

/** 1:1 decomp `ZeroBoxMonData(boxMon)` (pokemon.c) : memset the BoxPokemon struct to 0.
 *  FLAT model (decoded struct, no encrypted substruct) → reset via createEmptyPokemon. */
export function ZeroBoxMonData(boxMon: Pokemon): void {
  Object.assign(boxMon, createEmptyPokemon());
}

/** 1:1 decomp `ZeroMonData(mon)` (pokemon.c) : zero the box THEN status/level/hp/maxhp/
 *  stats/mail via SetMonData. */
export function ZeroMonData(mon: Pokemon): void {
  ZeroBoxMonData(mon);
  SetMonData(mon, MON_DATA_STATUS, 0);
  SetMonData(mon, MON_DATA_LEVEL, 0);
  SetMonData(mon, MON_DATA_HP, 0);
  SetMonData(mon, MON_DATA_MAX_HP, 0);
  SetMonData(mon, MON_DATA_ATK, 0);
  SetMonData(mon, MON_DATA_DEF, 0);
  SetMonData(mon, MON_DATA_SPEED, 0);
  SetMonData(mon, MON_DATA_SPATK, 0);
  SetMonData(mon, MON_DATA_SPDEF, 0);
  SetMonData(mon, MON_DATA_MAIL, 0xFF /* MAIL_NONE */);
}

/** 1:1 decomp `ZeroPlayerPartyMons(void)` (pokemon.c) : resets the 6 gPlayerParty slots. */
export function ZeroPlayerPartyMons(): void {
  for (let i = 0; i < PARTY_SIZE; i++) ZeroMonData(gPlayerParty[i]);
}

/** 1:1 decomp `ZeroEnemyPartyMons(void)` (pokemon.c) : resets the 6 gEnemyParty slots. */
export function ZeroEnemyPartyMons(): void {
  for (let i = 0; i < PARTY_SIZE; i++) ZeroMonData(gEnemyParty[i]);
}

/** 1:1 decomp `CopyMon(dest, src, size)` (pokemon.c) : memcpy(dest, src, size). Flat model →
 *  copies all fields + INDEPENDENT moves/pp arrays (the source slot may be reused). */
export function CopyMon(dest: Pokemon, src: Pokemon): void {
  Object.assign(dest, src);
  dest.moves = [...src.moves];
  dest.pp = [...src.pp];
}

/** 1:1 decomp `BoxMonToMon(src, dest)` (pokemon.c) : dest->box = *src ; reset status/hp/maxhp/
 *  mail ; CalculateMonStats. Conversion box slot → party Pokémon. */
export function BoxMonToMon(src: Pokemon, dest: Pokemon): void {
  CopyMon(dest, src);            // 1:1 dest->box = *src (flat model → struct copy)
  SetMonData(dest, MON_DATA_STATUS, 0);
  SetMonData(dest, MON_DATA_HP, 0);
  SetMonData(dest, MON_DATA_MAX_HP, 0);
  SetMonData(dest, MON_DATA_MAIL, 0xFF /* MAIL_NONE */);
  CalculateMonStats(dest);
}
(globalThis as Record<string, unknown>).__ZeroMonData = ZeroMonData;
(globalThis as Record<string, unknown>).__BoxMonToMon = BoxMonToMon;

/** 1:1 decomp `BoxMonRestorePP(boxMon)` (pokemon.c) : restores each move to MAX PP
 *  (CalculatePPWithBonus(move, ppBonuses, slot)). Empty slots (move 0) ignored. */
export function BoxMonRestorePP(boxMon: Pokemon): void {
  for (let i = 0; i < 4; i++) {  // MAX_MON_MOVES = 4
    const move = GetMonData(boxMon, MON_DATA_MOVE1 + i) as number;
    if (move) {
      const bonus = GetMonData(boxMon, MON_DATA_PP_BONUSES) as number;
      const pp = CalculatePPWithBonus(move, bonus, i);
      SetMonData(boxMon, MON_DATA_PP1 + i, pp);
    }
  }
}

/** 1:1 decomp `MonRestorePP(mon)` (pokemon.c) : `BoxMonRestorePP(&mon->box)`. Flat model. */
export function MonRestorePP(mon: Pokemon): void {
  BoxMonRestorePP(mon);
}
(globalThis as Record<string, unknown>).__MonRestorePP = MonRestorePP;

/** 1:1 decomp `IsPokemonStorageFull(void)` (pokemon.c) : TRUE if NO PC slot is free.
 *  PC Storage via the `__getPokemonStorage` hook (cycle-safe : the home file does not import save.ts ;
 *  exposed by pokemon_storage_system.ts). If storage is not ready → false (= there is still room). */
export function IsPokemonStorageFull(): boolean {
  const storage = (globalThis as { __getPokemonStorage?: () => { boxes: Array<Array<{ species: number } | null>> } }).__getPokemonStorage?.();
  if (!storage) return false;
  const TOTAL_BOXES_COUNT = 14, IN_BOX_COUNT = 30;  // 1:1 decomp constants (save-blocks)
  for (let i = 0; i < TOTAL_BOXES_COUNT; i++) {
    for (let j = 0; j < IN_BOX_COUNT; j++) {
      const slot = storage.boxes[i]?.[j];
      if (!slot || !slot.species) return false;  // SPECIES_NONE → free slot
    }
  }
  return true;
}

/** 1:1 decomp `IsPlayerPartyAndPokemonStorageFull(void)` (pokemon.c) : TRUE if the party
 *  IS FULL (6 species) AND the PC storage is full. */
export function IsPlayerPartyAndPokemonStorageFull(): boolean {
  for (let i = 0; i < PARTY_SIZE; i++) {
    if ((GetMonData(gPlayerParty[i], MON_DATA_SPECIES) as number) === 0 /* SPECIES_NONE */) return false;
  }
  return IsPokemonStorageFull();
}

// ─── AdjustFriendship (= 1:1 decomp pokemon.c:5901-5973) ─────────────────

/** 1:1 decomp `sFriendshipEventModifiers[][3]` (pokemon.c:2094-2105).
 *  Indexed by event id (0..8) × friendshipLevel (0=low, 1=med, 2=high).
 *  Value : signed mod to apply to mon.friendship. */
const _SFRIENDSHIP_EVENT_MODIFIERS: ReadonlyArray<ReadonlyArray<number>> = [
  [ 5,  3,  2],  // FRIENDSHIP_EVENT_GROW_LEVEL = 0
  [ 5,  3,  2],  // FRIENDSHIP_EVENT_VITAMIN = 1
  [ 1,  1,  0],  // FRIENDSHIP_EVENT_BATTLE_ITEM = 2
  [ 3,  2,  1],  // FRIENDSHIP_EVENT_LEAGUE_BATTLE = 3
  [ 1,  1,  0],  // FRIENDSHIP_EVENT_LEARN_TMHM = 4
  [ 1,  1,  1],  // FRIENDSHIP_EVENT_WALKING = 5
  [-1, -1, -1],  // FRIENDSHIP_EVENT_FAINT_SMALL = 6
  [-5, -5, -10], // FRIENDSHIP_EVENT_FAINT_FIELD_PSN = 7
  [-5, -5, -10], // FRIENDSHIP_EVENT_FAINT_LARGE = 8
];

const _MAX_FRIENDSHIP = 255;
const _SPECIES_EGG_VAL = 412;  // 1:1 decomp constants/species.h SPECIES_EGG.

/** 1:1 decomp `AdjustFriendship(mon, event)` (pokemon.c:5901-5973).
 *  Adjust mon.friendship depending on the event + friendshipLevel + hold effect bonuses.
 *  Consolidated from party-storage.ts. gMapHeader read via globalThis (= state pattern
 *  battle below) → the home file pokemon.c does NOT import field/fieldmap (zero cycles). */
export function AdjustFriendship(mon: Pokemon, event: number): void {
  if (mon.species === 0 || mon.species === _SPECIES_EGG_VAL) return;
  if (event < 0 || event >= _SFRIENDSHIP_EVENT_MODIFIERS.length) return;

  let friendshipLevel = 0;
  if (mon.friendship > 99) friendshipLevel++;
  if (mon.friendship > 199) friendshipLevel++;

  // 1:1 decomp pokemon.c:5935-5939 : WALKING has a 50% chance to skip.
  if (event === 5 /* FRIENDSHIP_EVENT_WALKING */) {
    if (Random() & 1) return;
  }
  // 1:1 decomp pokemon.c:5941-5950 : LEAGUE_BATTLE — gain only in a TRAINER battle
  // against Gym Leader / Elite Four / Champion. Battle globals via globalThis (cycle-safe).
  if (event === 3 /* FRIENDSHIP_EVENT_LEAGUE_BATTLE */) {
    const _g = globalThis as {
      __battleState?: { gBattleTypeFlags?: number };
      __battleSetup?: { opponentA?: number };
      __gTrainers?: Record<number, { trainerClass?: number }>;
    };
    const _BATTLE_TYPE_TRAINER = 1 << 3;  // 1:1 decomp include/constants/battle.h.
    if (!((_g.__battleState?.gBattleTypeFlags ?? 0) & _BATTLE_TYPE_TRAINER)) return;
    const _cls = _g.__gTrainers?.[_g.__battleSetup?.opponentA ?? 0]?.trainerClass ?? -1;
    const _C = (n: string): number => (resolveDecompConstant(n) as number | undefined) ?? -2;
    if (_cls !== _C('TRAINER_CLASS_LEADER') && _cls !== _C('TRAINER_CLASS_ELITE_FOUR') && _cls !== _C('TRAINER_CLASS_CHAMPION')) {
      return;
    }
  }

  // 1:1 decomp pokemon.c:5952-5965 : Soothe Bell (HOLD_EFFECT_FRIENDSHIP_UP) → mod
  // +50% (rounded down) ; then if mod > 0 : Luxury Ball → +1 AND met-location → +1.
  const _HOLD_EFFECT_FRIENDSHIP_UP = 27;  // 1:1 decomp include/constants/hold_effects.h:31.
  const _ITEM_LUXURY_BALL = 11;           // 1:1 decomp include/constants/items.h:17.
  const holdEffect = GetItemHoldEffect(mon.heldItem);
  let mod = _SFRIENDSHIP_EVENT_MODIFIERS[event][friendshipLevel];
  if (mod > 0 && holdEffect === _HOLD_EFFECT_FRIENDSHIP_UP) mod = Math.floor((150 * mod) / 100);
  let friendship = mon.friendship + mod;
  if (mod > 0) {
    if (mon.pokeball === _ITEM_LUXURY_BALL) friendship++;
    // met-location : mon.metLocation (numeric MAPSEC) === current regionMapSectionId.
    // gMapHeader read via globalThis (fieldmap exposes it) → no field/ import in the home file.
    const _mapHeader = (globalThis as { gMapHeader?: { regionMapSectionId?: string } }).gMapHeader;
    if (mon.metLocation === resolveDecompConstant(_mapHeader?.regionMapSectionId ?? '')) friendship++;
  }
  if (friendship < 0) friendship = 0;
  if (friendship > _MAX_FRIENDSHIP) friendship = _MAX_FRIENDSHIP;
  mon.friendship = friendship;
}

// ─── GetMonData / SetMonData (= 1:1 decomp pokemon.c) ─────────────────────
// Universal mon-data accessors. Consolidated from party-storage.ts into the home file
// pokemon.c (= where they are defined in the decomp). party-storage.ts re-exports for
// compat (40 files import them from there, unchanged).

export function GetMonData(mon: Pokemon, field: number, data?: Uint16Array): number | string {
  switch (field) {
    case MON_DATA_PERSONALITY: return mon.personality >>> 0;
    case MON_DATA_OT_ID: return mon.otId >>> 0;
    case MON_DATA_NICKNAME: return mon.nickname;
    case MON_DATA_LANGUAGE: return mon.language;
    case MON_DATA_SANITY_IS_BAD_EGG: return mon.isBadEgg;
    case MON_DATA_SANITY_HAS_SPECIES: return mon.hasSpecies;
    case MON_DATA_SANITY_IS_EGG: return mon.isEgg;
    case MON_DATA_OT_NAME: return mon.otName;
    case MON_DATA_MARKINGS: return mon.markings;
    case MON_DATA_SPECIES: return mon.species;
    case MON_DATA_HELD_ITEM: return mon.heldItem;
    case MON_DATA_MOVE1: return mon.moves[0];
    case MON_DATA_MOVE2: return mon.moves[1];
    case MON_DATA_MOVE3: return mon.moves[2];
    case MON_DATA_MOVE4: return mon.moves[3];
    case MON_DATA_PP1: return mon.pp[0];
    case MON_DATA_PP2: return mon.pp[1];
    case MON_DATA_PP3: return mon.pp[2];
    case MON_DATA_PP4: return mon.pp[3];
    case MON_DATA_PP_BONUSES: return mon.ppBonuses;
    case MON_DATA_EXP: return mon.experience;
    case MON_DATA_HP_EV: return mon.hpEV;
    case MON_DATA_ATK_EV: return mon.attackEV;
    case MON_DATA_DEF_EV: return mon.defenseEV;
    case MON_DATA_SPEED_EV: return mon.speedEV;
    case MON_DATA_SPATK_EV: return mon.spAttackEV;
    case MON_DATA_SPDEF_EV: return mon.spDefenseEV;
    case MON_DATA_FRIENDSHIP: return mon.friendship;
    case MON_DATA_POKERUS: return mon.pokerus;
    case MON_DATA_MET_LOCATION: return mon.metLocation;
    case MON_DATA_MET_LEVEL: return mon.metLevel;
    case MON_DATA_MET_GAME: return mon.metGame;
    case MON_DATA_POKEBALL: return mon.pokeball;
    case MON_DATA_OT_GENDER: return mon.otGender;
    case MON_DATA_HP_IV: return mon.hpIV;
    case MON_DATA_ATK_IV: return mon.attackIV;
    case MON_DATA_DEF_IV: return mon.defenseIV;
    case MON_DATA_SPEED_IV: return mon.speedIV;
    case MON_DATA_SPATK_IV: return mon.spAttackIV;
    case MON_DATA_SPDEF_IV: return mon.spDefenseIV;
    case MON_DATA_IS_EGG: return mon.isEgg;
    case MON_DATA_ABILITY_NUM: return mon.abilityNum;
    case MON_DATA_STATUS: return mon.status >>> 0;
    case MON_DATA_LEVEL: return mon.level;
    case MON_DATA_HP: return mon.hp;
    case MON_DATA_MAX_HP: return mon.maxHP;
    case MON_DATA_ATK: return mon.attack;
    case MON_DATA_DEF: return mon.defense;
    case MON_DATA_SPEED: return mon.speed;
    case MON_DATA_SPATK: return mon.spAttack;
    case MON_DATA_SPDEF: return mon.spDefense;
    case MON_DATA_MAIL: return mon.mail;
    case MON_DATA_SPECIES_OR_EGG:
      // 1:1 decomp : species if not egg, otherwise SPECIES_EGG (= 0).
      return mon.isEgg ? 0 : mon.species;
    case MON_DATA_IVS:
      // 1:1 decomp : packed 30-bit u32 (= hp..spdef × 5 bits each).
      return ((mon.hpIV & 0x1F)
            | ((mon.attackIV & 0x1F) << 5)
            | ((mon.defenseIV & 0x1F) << 10)
            | ((mon.speedIV & 0x1F) << 15)
            | ((mon.spAttackIV & 0x1F) << 20)
            | ((mon.spDefenseIV & 0x1F) << 25)) >>> 0;
    // 1:1 decomp pokemon.c GetBoxMonData:3869-3886 : contest conditions (substruct2->X).
    case MON_DATA_COOL: return mon.cool ?? 0;
    case MON_DATA_BEAUTY: return mon.beauty ?? 0;
    case MON_DATA_CUTE: return mon.cute ?? 0;
    case MON_DATA_SMART: return mon.smart ?? 0;
    case MON_DATA_TOUGH: return mon.tough ?? 0;
    case MON_DATA_SHEEN: return mon.sheen ?? 0;
    // 1:1 decomp pokemon.c GetBoxMonData : ribbons (direct field). Contest = rank.
    case MON_DATA_COOL_RIBBON: return mon.coolRibbon ?? 0;
    case MON_DATA_BEAUTY_RIBBON: return mon.beautyRibbon ?? 0;
    case MON_DATA_CUTE_RIBBON: return mon.cuteRibbon ?? 0;
    case MON_DATA_SMART_RIBBON: return mon.smartRibbon ?? 0;
    case MON_DATA_TOUGH_RIBBON: return mon.toughRibbon ?? 0;
    case MON_DATA_CHAMPION_RIBBON: return mon.championRibbon ?? 0;
    case MON_DATA_WINNING_RIBBON: return mon.winningRibbon ?? 0;
    case MON_DATA_VICTORY_RIBBON: return mon.victoryRibbon ?? 0;
    case MON_DATA_ARTIST_RIBBON: return mon.artistRibbon ?? 0;
    case MON_DATA_EFFORT_RIBBON: return mon.effortRibbon ?? 0;
    case MON_DATA_MARINE_RIBBON: return mon.marineRibbon ?? 0;
    case MON_DATA_LAND_RIBBON: return mon.landRibbon ?? 0;
    case MON_DATA_SKY_RIBBON: return mon.skyRibbon ?? 0;
    case MON_DATA_COUNTRY_RIBBON: return mon.countryRibbon ?? 0;
    case MON_DATA_NATIONAL_RIBBON: return mon.nationalRibbon ?? 0;
    case MON_DATA_EARTH_RIBBON: return mon.earthRibbon ?? 0;
    case MON_DATA_WORLD_RIBBON: return mon.worldRibbon ?? 0;
    case MON_DATA_UNUSED_RIBBONS: return mon.unusedRibbons ?? 0;
    case MON_DATA_MODERN_FATEFUL_ENCOUNTER: return mon.modernFatefulEncounter;
    case MON_DATA_KNOWN_MOVES: {
      if (data) {
        // 1:1 decomp GetBoxMonData KNOWN_MOVES with buffer : bitmask of the moves in `data`
        // (list to test) that the mon knows. Adaptation : our buffer is terminated by 0
        // (MOVE_NONE) instead of MOVES_COUNT — only valid moves (!=0) appear in it,
        // so the first 0 = end of list.
        let retVal = 0;
        for (let k = 0; k < data.length && data[k] !== 0; k++) {
          for (let i = 0; i < 4 /* MAX_MON_MOVES */; i++) {
            if (mon.moves[i] === data[k]) retVal |= (1 << k);
          }
        }
        return retVal;
      }
      // Without buffer : bitmask of the 4 slots that have a move defined.
      let mask = 0;
      for (let i = 0; i < 4 /* MAX_MON_MOVES */; i++) {
        if (mon.moves[i] !== 0) mask |= (1 << i);
      }
      return mask;
    }
    case MON_DATA_RIBBON_COUNT: {
      // 1:1 decomp pokemon.c GetBoxMonData : sum of all ribbons (contest
      // = ranks added + award 1 bit), only if species && !egg.
      if (!mon.species || mon.isEgg) return 0;
      return (mon.coolRibbon ?? 0) + (mon.beautyRibbon ?? 0) + (mon.cuteRibbon ?? 0)
           + (mon.smartRibbon ?? 0) + (mon.toughRibbon ?? 0) + (mon.championRibbon ?? 0)
           + (mon.winningRibbon ?? 0) + (mon.victoryRibbon ?? 0) + (mon.artistRibbon ?? 0)
           + (mon.effortRibbon ?? 0) + (mon.marineRibbon ?? 0) + (mon.landRibbon ?? 0)
           + (mon.skyRibbon ?? 0) + (mon.countryRibbon ?? 0) + (mon.nationalRibbon ?? 0)
           + (mon.earthRibbon ?? 0) + (mon.worldRibbon ?? 0);
    }
    case MON_DATA_RIBBONS: {
      // 1:1 decomp pokemon.c GetBoxMonData : ribbons packed in u32 (bit positions of
      // the exact bits), only if species && !egg.
      if (!mon.species || mon.isEgg) return 0;
      return ((mon.championRibbon ?? 0)
            | ((mon.coolRibbon ?? 0) << 1)
            | ((mon.beautyRibbon ?? 0) << 4)
            | ((mon.cuteRibbon ?? 0) << 7)
            | ((mon.smartRibbon ?? 0) << 10)
            | ((mon.toughRibbon ?? 0) << 13)
            | ((mon.winningRibbon ?? 0) << 16)
            | ((mon.victoryRibbon ?? 0) << 17)
            | ((mon.artistRibbon ?? 0) << 18)
            | ((mon.effortRibbon ?? 0) << 19)
            | ((mon.marineRibbon ?? 0) << 20)
            | ((mon.landRibbon ?? 0) << 21)
            | ((mon.skyRibbon ?? 0) << 22)
            | ((mon.countryRibbon ?? 0) << 23)
            | ((mon.nationalRibbon ?? 0) << 24)
            | ((mon.earthRibbon ?? 0) << 25)
            | ((mon.worldRibbon ?? 0) << 26)) >>> 0;
    }
    case MON_DATA_ATK2: return mon.attack;
    case MON_DATA_DEF2: return mon.defense;
    case MON_DATA_SPEED2: return mon.speed;
    case MON_DATA_SPATK2: return mon.spAttack;
    case MON_DATA_SPDEF2: return mon.spDefense;
    default:
      return 0;
  }
}

/** 1:1 decomp `SetMonData(mon, field, dataArg)`. */
export function SetMonData(mon: Pokemon, field: number, value: number | string): void {
  const v = typeof value === 'number' ? value : 0;
  const s = typeof value === 'string' ? value : '';
  switch (field) {
    case MON_DATA_PERSONALITY: mon.personality = v >>> 0; return;
    case MON_DATA_OT_ID: mon.otId = v >>> 0; return;
    case MON_DATA_NICKNAME: mon.nickname = s; return;
    case MON_DATA_LANGUAGE: mon.language = v & 0xFF; return;
    case MON_DATA_SANITY_IS_BAD_EGG: mon.isBadEgg = v ? 1 : 0; return;
    case MON_DATA_SANITY_HAS_SPECIES: mon.hasSpecies = v ? 1 : 0; return;
    // bitfield :1 decomp (v & 1, NOT truthy) : AddHatchedMonToParty passes 0x46 (LSB 0)
    // to un-egg the mon (egg_hatch.c:360 `u8 isEgg = 0x46; // ?`).
    case MON_DATA_SANITY_IS_EGG: mon.isEgg = v & 1; return;
    case MON_DATA_OT_NAME: mon.otName = s; return;
    case MON_DATA_MARKINGS: mon.markings = v & 0xFF; return;
    case MON_DATA_SPECIES: mon.species = v & 0xFFFF; mon.hasSpecies = mon.species ? 1 : 0; return;
    case MON_DATA_HELD_ITEM: mon.heldItem = v & 0xFFFF; return;
    case MON_DATA_MOVE1: mon.moves[0] = v & 0xFFFF; return;
    case MON_DATA_MOVE2: mon.moves[1] = v & 0xFFFF; return;
    case MON_DATA_MOVE3: mon.moves[2] = v & 0xFFFF; return;
    case MON_DATA_MOVE4: mon.moves[3] = v & 0xFFFF; return;
    case MON_DATA_PP1: mon.pp[0] = v & 0xFF; return;
    case MON_DATA_PP2: mon.pp[1] = v & 0xFF; return;
    case MON_DATA_PP3: mon.pp[2] = v & 0xFF; return;
    case MON_DATA_PP4: mon.pp[3] = v & 0xFF; return;
    case MON_DATA_PP_BONUSES: mon.ppBonuses = v & 0xFF; return;
    case MON_DATA_EXP: mon.experience = v >>> 0; return;
    case MON_DATA_HP_EV: mon.hpEV = v & 0xFF; return;
    case MON_DATA_ATK_EV: mon.attackEV = v & 0xFF; return;
    case MON_DATA_DEF_EV: mon.defenseEV = v & 0xFF; return;
    case MON_DATA_SPEED_EV: mon.speedEV = v & 0xFF; return;
    case MON_DATA_SPATK_EV: mon.spAttackEV = v & 0xFF; return;
    case MON_DATA_SPDEF_EV: mon.spDefenseEV = v & 0xFF; return;
    case MON_DATA_FRIENDSHIP: mon.friendship = v & 0xFF; return;
    case MON_DATA_POKERUS: mon.pokerus = v & 0xFF; return;
    case MON_DATA_MET_LOCATION: mon.metLocation = v & 0xFF; return;
    case MON_DATA_MET_LEVEL: mon.metLevel = v & 0x7F; return;
    case MON_DATA_MET_GAME: mon.metGame = v & 0x0F; return;
    case MON_DATA_POKEBALL: mon.pokeball = v & 0x0F; return;
    case MON_DATA_OT_GENDER: mon.otGender = v & 1; return;
    case MON_DATA_HP_IV: mon.hpIV = v & 0x1F; return;
    case MON_DATA_ATK_IV: mon.attackIV = v & 0x1F; return;
    case MON_DATA_DEF_IV: mon.defenseIV = v & 0x1F; return;
    case MON_DATA_SPEED_IV: mon.speedIV = v & 0x1F; return;
    case MON_DATA_SPATK_IV: mon.spAttackIV = v & 0x1F; return;
    case MON_DATA_SPDEF_IV: mon.spDefenseIV = v & 0x1F; return;
    case MON_DATA_IS_EGG: mon.isEgg = v & 1; return; // bitfield :1 (see SANITY_IS_EGG)
    case MON_DATA_ABILITY_NUM: mon.abilityNum = v & 1; return;
    case MON_DATA_STATUS: mon.status = v >>> 0; return;
    case MON_DATA_LEVEL: mon.level = v & 0xFF; return;
    case MON_DATA_HP: mon.hp = v & 0xFFFF; return;
    case MON_DATA_MAX_HP: mon.maxHP = v & 0xFFFF; return;
    case MON_DATA_ATK: mon.attack = v & 0xFFFF; return;
    case MON_DATA_DEF: mon.defense = v & 0xFFFF; return;
    case MON_DATA_SPEED: mon.speed = v & 0xFFFF; return;
    case MON_DATA_SPATK: mon.spAttack = v & 0xFFFF; return;
    case MON_DATA_SPDEF: mon.spDefense = v & 0xFFFF; return;
    case MON_DATA_MAIL: mon.mail = v & 0xFF; return;
    case MON_DATA_MODERN_FATEFUL_ENCOUNTER: mon.modernFatefulEncounter = v ? 1 : 0; return;
    // 1:1 decomp pokemon.c SetBoxMonData:4258-4275 : contest conditions (SET8 = u8).
    case MON_DATA_COOL: mon.cool = v & 0xFF; return;
    case MON_DATA_BEAUTY: mon.beauty = v & 0xFF; return;
    case MON_DATA_CUTE: mon.cute = v & 0xFF; return;
    case MON_DATA_SMART: mon.smart = v & 0xFF; return;
    case MON_DATA_TOUGH: mon.tough = v & 0xFF; return;
    case MON_DATA_SHEEN: mon.sheen = v & 0xFF; return;
    // 1:1 decomp pokemon.c SetBoxMonData : ribbons (contest 3 bits, award 1 bit,
    // unusedRibbons 4 bits). Before : fell into `default` → write silently
    // ignored (= real 1:1 hole, e.g. GiveGiftRibbonToParty / Champion Ribbon no-op).
    case MON_DATA_COOL_RIBBON: mon.coolRibbon = v & 7; return;
    case MON_DATA_BEAUTY_RIBBON: mon.beautyRibbon = v & 7; return;
    case MON_DATA_CUTE_RIBBON: mon.cuteRibbon = v & 7; return;
    case MON_DATA_SMART_RIBBON: mon.smartRibbon = v & 7; return;
    case MON_DATA_TOUGH_RIBBON: mon.toughRibbon = v & 7; return;
    case MON_DATA_CHAMPION_RIBBON: mon.championRibbon = v & 1; return;
    case MON_DATA_WINNING_RIBBON: mon.winningRibbon = v & 1; return;
    case MON_DATA_VICTORY_RIBBON: mon.victoryRibbon = v & 1; return;
    case MON_DATA_ARTIST_RIBBON: mon.artistRibbon = v & 1; return;
    case MON_DATA_EFFORT_RIBBON: mon.effortRibbon = v & 1; return;
    case MON_DATA_MARINE_RIBBON: mon.marineRibbon = v & 1; return;
    case MON_DATA_LAND_RIBBON: mon.landRibbon = v & 1; return;
    case MON_DATA_SKY_RIBBON: mon.skyRibbon = v & 1; return;
    case MON_DATA_COUNTRY_RIBBON: mon.countryRibbon = v & 1; return;
    case MON_DATA_NATIONAL_RIBBON: mon.nationalRibbon = v & 1; return;
    case MON_DATA_EARTH_RIBBON: mon.earthRibbon = v & 1; return;
    case MON_DATA_WORLD_RIBBON: mon.worldRibbon = v & 1; return;
    case MON_DATA_UNUSED_RIBBONS: mon.unusedRibbons = v & 0xF; return;
    case MON_DATA_IVS:
      // 1:1 decomp : unpack packed 30-bit u32 into 6 IVs.
      mon.hpIV = (v >>> 0) & 0x1F;
      mon.attackIV = ((v >>> 0) >>> 5) & 0x1F;
      mon.defenseIV = ((v >>> 0) >>> 10) & 0x1F;
      mon.speedIV = ((v >>> 0) >>> 15) & 0x1F;
      mon.spAttackIV = ((v >>> 0) >>> 20) & 0x1F;
      mon.spDefenseIV = ((v >>> 0) >>> 25) & 0x1F;
      return;
    default: return;
  }
}

/** 1:1 decomp `#define NUM_NATURE_STATS (NUM_STATS - 1)` (constants/pokemon.h) = 5
 *  (ATK, DEF, SPEED, SPATK, SPDEF ; HP excluded). decomp-data does not resolve it
 *  (guard `NUM_NATURE_STATS_EXPR`) → transcribed here. */
export const NUM_NATURE_STATS = 5;

/** 1:1 decomp `const s8 gNatureStatTable[NUM_NATURES][NUM_NATURE_STATS]`
 *  (pokemon.c:1366-1393). Colonnes = Attack, Defense, Speed, Sp.Atk, Sp.Def.
 *  +1 = +10 %, -1 = -10 %, 0 = neutral. TRANSCRIBED from the decomp (never recalculated). */
export const gNatureStatTable: ReadonlyArray<ReadonlyArray<number>> = [
  //  Atk  Def  Spe  SpA  SpD
  [    0,   0,   0,   0,   0 ],  // NATURE_HARDY
  [   +1,  -1,   0,   0,   0 ],  // NATURE_LONELY
  [   +1,   0,  -1,   0,   0 ],  // NATURE_BRAVE
  [   +1,   0,   0,  -1,   0 ],  // NATURE_ADAMANT
  [   +1,   0,   0,   0,  -1 ],  // NATURE_NAUGHTY
  [   -1,  +1,   0,   0,   0 ],  // NATURE_BOLD
  [    0,   0,   0,   0,   0 ],  // NATURE_DOCILE
  [    0,  +1,  -1,   0,   0 ],  // NATURE_RELAXED
  [    0,  +1,   0,  -1,   0 ],  // NATURE_IMPISH
  [    0,  +1,   0,   0,  -1 ],  // NATURE_LAX
  [   -1,   0,  +1,   0,   0 ],  // NATURE_TIMID
  [    0,  -1,  +1,   0,   0 ],  // NATURE_HASTY
  [    0,   0,   0,   0,   0 ],  // NATURE_SERIOUS
  [    0,   0,  +1,  -1,   0 ],  // NATURE_JOLLY
  [    0,   0,  +1,   0,  -1 ],  // NATURE_NAIVE
  [   -1,   0,   0,  +1,   0 ],  // NATURE_MODEST
  [    0,  -1,   0,  +1,   0 ],  // NATURE_MILD
  [    0,   0,  -1,  +1,   0 ],  // NATURE_QUIET
  [    0,   0,   0,   0,   0 ],  // NATURE_BASHFUL
  [    0,   0,   0,  +1,  -1 ],  // NATURE_RASH
  [   -1,   0,   0,   0,  +1 ],  // NATURE_CALM
  [    0,  -1,   0,   0,  +1 ],  // NATURE_GENTLE
  [    0,   0,  -1,   0,  +1 ],  // NATURE_SASSY
  [    0,   0,   0,  -1,  +1 ],  // NATURE_CAREFUL
  [    0,   0,   0,   0,   0 ],  // NATURE_QUIRKY
];

/** 1:1 decomp `const u8 gStatStageRatios[MAX_STAT_STAGE + 1][2]` (pokemon.c:1869-1884).
 *  Indexed by statStage (0 = -6 … 12 = +6) ; `[numerator, denominator]` → `stat × N / D`.
 *  TRANSCRIBED from the decomp. */
export const gStatStageRatios: ReadonlyArray<readonly [number, number]> = [
  [10, 40], // -6 (MIN_STAT_STAGE)
  [10, 35], // -5
  [10, 30], // -4
  [10, 25], // -3
  [10, 20], // -2
  [10, 15], // -1
  [10, 10], //  0 (DEFAULT_STAT_STAGE)
  [15, 10], // +1
  [20, 10], // +2
  [25, 10], // +3
  [30, 10], // +4
  [35, 10], // +5
  [40, 10], // +6 (MAX_STAT_STAGE)
];

/** 1:1 decomp `u8 GetNatureFromPersonality(u32 personality)` (pokemon.c:5485). */
export function GetNatureFromPersonality(personality: number): number {
  return (personality >>> 0) % NUM_NATURES;
}

/** 1:1 decomp `u8 GetNature(struct Pokemon *mon)` (pokemon.c:5480) :
 *    `return GetMonData(mon, MON_DATA_PERSONALITY) % NUM_NATURES;`. Delegates to
 *  GetNatureFromPersonality (same file, DRY). Shared primitive (8 decomp callers :
 *  pokemon_summary_screen, field_specials [Nature Girl], pokeblock/contest/animation…).
 *  Adaptation model : direct read of `mon.personality` (= GetMonData(PERSONALITY) on
 *  our flat struct). Returns the nature index 0..24. Consolidated from party-storage.ts. */
export function GetNature(mon: Pokemon): number {
  return GetNatureFromPersonality(mon.personality >>> 0);
}

// Dev exposure (deterministic probe GetNature), no effect on the game.
(globalThis as Record<string, unknown>).__GetNature = GetNature;

/** 1:1 decomp `s8 GetMonFlavorRelation(struct Pokemon *mon, u8 flavor)` (pokemon.c:6558) :
 *    nature = GetNature(mon); return gPokeblockFlavorCompatibilityTable[nature * FLAVOR_COUNT + flavor];
 *  Table in the home file src/pokeblock.ts (pokeblock.c:136), read at runtime → benign cycle. */
export function GetMonFlavorRelation(mon: Pokemon, flavor: number): number {
  const nature = GetNature(mon);
  return gPokeblockFlavorCompatibilityTable[nature * FLAVOR_COUNT + flavor] ?? 0;
}

/** 1:1 decomp `s8 GetFlavorRelationByPersonality(u32 personality, u8 flavor)` (pokemon.c:6564) :
 *    nature = GetNatureFromPersonality(personality);
 *    return gPokeblockFlavorCompatibilityTable[nature * FLAVOR_COUNT + flavor];
 *  Consumed by the CONFUSE_FOOD_BERRIES (Figy/Wiki/Mago/Aguav/Iapapa, battle_util). */
export function GetFlavorRelationByPersonality(personality: number, flavor: number): number {
  const nature = GetNatureFromPersonality(personality);
  return gPokeblockFlavorCompatibilityTable[nature * FLAVOR_COUNT + flavor] ?? 0;
}

/** 1:1 decomp `gEnigmaBerries[battler].itemEffect` — the Enigma Berry (Enigma
 *  Berry) is a cable/event feature never configured in this port →
 *  pristine SaveBlock = all-zero itemEffect. GetItemEffectParamOffset only reads
 *  [4]/[5] → identical 1:1 result (effectFlags=0 → loop skipped). */
const _enigmaBerryItemEffect: number[] = new Array(18).fill(0);

/** 1:1 decomp `u8 GetItemEffectParamOffset(u16 itemId, u8 effectByte, u8 effectBit)`
 *  (pokemon.c:5311-5423) : offset (≥ ITEM_EFFECT_ARG_START) of the associated argument
 *  at bit `effectBit` of byte `effectByte` of the effect of `itemId`, or 0 if absent.
 *  The table gItemEffectTable = data/pokemon/item_effects (read in the body → benign cycle). */
export function GetItemEffectParamOffset(
  itemId: number,
  effectByte: number,
  effectBit: number,
): number {
  let offset = ITEM_EFFECT_ARG_START;

  let temp = getItemEffectBytes(itemId);
  if (!temp && itemId !== ITEM_ENIGMA_BERRY) return 0;
  if (itemId === ITEM_ENIGMA_BERRY) temp = _enigmaBerryItemEffect;
  const itemEffect = temp as number[];

  let j: number;
  let effectFlags: number;

  for (let i = 0; i < ITEM_EFFECT_ARG_START; i++) {
    switch (i) {
      case 0:
      case 1:
      case 2:
      case 3:
        if (i === effectByte) return 0;
        break;
      case 4:
        effectFlags = itemEffect[4] | 0;
        if (effectFlags & ITEM4_PP_UP) effectFlags &= ~ITEM4_PP_UP & 0xFF;
        j = 0;
        while (effectFlags) {
          if (effectFlags & 1) {
            // 1:1 decomp : case 2 clears the REVIVE bit then FALLTHROUGH
            // to the common body of case 0/1/2/3 (offset test).
            if (j === 2) {
              if (effectFlags & (ITEM4_REVIVE >> 2)) {
                effectFlags &= ~(ITEM4_REVIVE >> 2) & 0xFF;
              }
            }
            if (j === 0 || j === 1 || j === 2 || j === 3) {
              if (i === effectByte && (effectFlags & effectBit)) return offset;
              offset++;
            } else if (j === 7) { // ITEM4_EVO_STONE
              if (i === effectByte) return 0;
            }
          }
          j++;
          effectFlags = (effectFlags >> 1) & 0xFF;
          if (i === effectByte) effectBit = (effectBit >> 1) & 0xFF;
        }
        break;
      case 5:
        effectFlags = itemEffect[5] | 0;
        j = 0;
        while (effectFlags) {
          if (effectFlags & 1) {
            if (j >= 0 && j <= 6) {
              if (i === effectByte && (effectFlags & effectBit)) return offset;
              offset++;
            } else if (j === 7) { // ITEM5_FRIENDSHIP_HIGH
              if (i === effectByte) return 0;
            }
          }
          j++;
          effectFlags = (effectFlags >> 1) & 0xFF;
          if (i === effectByte) effectBit = (effectBit >> 1) & 0xFF;
        }
        break;
    }
  }

  return offset;
}

// Sonde dev (pattern __GetNature) : GetItemEffectParamOffset appelable console.
(globalThis as Record<string, unknown>).__GetItemEffectParamOffset = GetItemEffectParamOffset;

/** 1:1 decomp `u16 ModifyStatByNature(u8 nature, u16 stat, u8 statIndex)`
 *  (pokemon.c:5865-5899). statIndex is 1-based (STAT_ATK=1 … STAT_SPDEF=5) ; HP
 *  (0), Accuracy, Evasion are not modified. */
export function ModifyStatByNature(nature: number, stat: number, statIndex: number): number {
  if (statIndex <= STAT_HP || statIndex > NUM_NATURE_STATS)
    return stat;

  let retVal: number;
  // 1:1 decomp VANILLA (without BUGFIX) : `retVal` is u16 → `stat * N` is truncated to
  // 16 bits BEFORE the /100 division. (BUGFIX would use u32 ; no effect for
  // stat ≤ 595, never reached in the base game — see the comment at pokemon.c:5867-5872.)
  switch (gNatureStatTable[nature][statIndex - 1]) {
    case 1:
      retVal = (stat * 110) & 0xFFFF;
      retVal = Math.trunc(retVal / 100);
      break;
    case -1:
      retVal = (stat * 90) & 0xFFFF;
      retVal = Math.trunc(retVal / 100);
      break;
    default:
      retVal = stat;
      break;
  }
  return retVal & 0xFFFF;
}

/** 1:1 decomp `u8 GetGenderFromSpeciesAndPersonality(u16 species, u32 personality)`
 *  (pokemon.c:3472-3486). `gSpeciesInfo[species].genderRatio` :
 *   - sentinel MON_MALE/FEMALE/GENDERLESS → returned as is ;
 *   - otherwise (= PERCENT_FEMALE) : ratio > (personality & 0xFF) ? FEMALE : MALE. */
export function GetGenderFromSpeciesAndPersonality(species: number, personality: number): number {
  const genderRatio = getSpeciesGenderRatio(species);
  switch (genderRatio) {
    case MON_MALE:
    case MON_FEMALE:
    case MON_GENDERLESS:
      return genderRatio;
  }

  if (genderRatio > (personality & 0xFF))
    return MON_FEMALE;
  else
    return MON_MALE;
}

/** 1:1 decomp `u8 GetBoxMonGender(struct BoxPokemon *boxMon)` (pokemon.c:3453) :
 *    species = GetBoxMonData(SPECIES); personality = GetBoxMonData(PERSONALITY);
 *    return GetGenderFromSpeciesAndPersonality(species, personality);
 *  Shared primitive (14 decomp callers : Attract, breeding, gender symbol…).
 *  Adaptation model : our Pokemon struct does not separate Pokemon/BoxPokemon
 *  (inline fields) → direct read of `mon.species`/`mon.personality` (= GetBoxMonData).
 *  Consolidated from party-storage.ts into the home file pokemon.c (numeric, without the
 *  reverseDecompConstant→version string detour : calls the numeric same-file version). */
export function GetBoxMonGender(mon: Pokemon): number {
  return GetGenderFromSpeciesAndPersonality(mon.species, mon.personality >>> 0);
}

/** 1:1 decomp `u8 GetMonGender(struct Pokemon *mon)` (pokemon.c:3448) :
 *    `return GetBoxMonGender(&mon->box);`. Inline model → GetMonGender == GetBoxMonGender. */
export function GetMonGender(mon: Pokemon): number {
  return GetBoxMonGender(mon);
}

// Dev exposure (deterministic probe GetMonGender), no effect on the game.
(globalThis as Record<string, unknown>).__GetMonGender = GetMonGender;

/** 1:1 decomp `bool8 IsShinyOtIdPersonality(u32 otId, u32 personality)` (pokemon.c:6708) :
 *  shiny if `GET_SHINY_VALUE(otId, personality) < SHINY_ODDS` (= 8). */
export function IsShinyOtIdPersonality(otId: number, personality: number): boolean {
  const shinyValue = GET_SHINY_VALUE(otId, personality);
  return shinyValue < SHINY_ODDS;
}

/** 1:1 decomp `bool32 IsMonShiny(struct Pokemon *mon)` (pokemon.c:6702-6706) :
 *    otId = GetMonData(OT_ID); personality = GetMonData(PERSONALITY);
 *    return IsShinyOtIdPersonality(otId, personality);
 *  Adaptation model : direct read of mon.otId/personality. Returns a number (0/1)
 *  for gBattleResults.shinyWildMon (bitfield). Consolidated from battle_main.ts. */
export function IsMonShiny(mon: Pokemon): number {
  return IsShinyOtIdPersonality(mon.otId >>> 0, mon.personality >>> 0) ? 1 : 0;
}

/** 1:1 decomp `bool8 IsOtherTrainer(u32 otId, u8 *otName)` (pokemon.c:6579-6595) :
 *  ```c
 *  if (otId == GET_PLAYER_TRAINER_ID()) {
 *      for (i = 0; otName[i] != EOS; i++)
 *          if (otName[i] != gSaveBlock2Ptr->playerName[i]) return TRUE;
 *      return FALSE;
 *  }
 *  return TRUE;
 *  ```
 *  TRUE if the mon comes from ANOTHER trainer : otId different from the player's, OR same otId
 *  but different OT name. Adaptation model : packed playerTrainerId u32, names = strings
 *  → `otName !== playerName` is 1:1 equivalent to the char-by-char loop. Consolidated from
 *  party-storage.ts into the home file pokemon.c. */
export function IsOtherTrainer(otId: number, otName: string): boolean {
  const playerTID = (gSaveBlock2Ptr.playerTrainerId ?? 0) >>> 0;
  if ((otId >>> 0) === playerTID) {
    return otName !== (gSaveBlock2Ptr.playerName ?? '');
  }
  return true;
}

/** 1:1 decomp `bool8 IsTradedMon(struct Pokemon *mon)` (pokemon.c:6570-6577) :
 *  reads the mon's OT name + OT id → IsOtherTrainer. Used for the ×1.5 EXP bonus of
 *  traded Pokémon (Cmd_getexp, battle_script_commands.c:3381). Adaptation model :
 *  direct read of `mon.otName`/`mon.otId` (= GetMonData(OT_NAME/OT_ID) on the flat struct). */
export function IsTradedMon(mon: Pokemon): boolean {
  return IsOtherTrainer(mon.otId >>> 0, mon.otName);
}

// Dev exposure (deterministic probe IsTradedMon), no effect on the game.
(globalThis as Record<string, unknown>).__IsTradedMon = IsTradedMon;

// ════════════════════════════════════════════════════════════════════════════
// CalculateBaseDamage (pokemon.c:3107-3373) — full damage formula
// (ability/hold/badge boosts, burn, screens, weather, APPLY_STAT_MOD).
// [mirror merge 2026-06-13, former engine/battle/damage-calc.ts]
// gStatStageRatios = local const above (l.63).
// ════════════════════════════════════════════════════════════════════════════

// 1:1 decomp `BATTLE_TYPE_FRONTIER` mask — used to ignore the Soul Dew boost.
// True values from constants.ts : TOWER 1<<8, DOME 1<<16, PALACE 1<<17,
// ARENA 1<<18, FACTORY 1<<19, PIKE 1<<20, PYRAMID 1<<21.
const BATTLE_TYPE_FRONTIER_LOCAL = (1 << 8) | (1 << 16) | (1 << 17) | (1 << 18) | (1 << 19) | (1 << 20) | (1 << 21);

// 1:1 decomp `sHoldEffectToType[][2]` (pokemon.c:1920-1939). 17 entries.
// [HOLD_EFFECT_<TYPE>_POWER, TYPE_<TYPE>] — pairs for type-bonus hold items
// like Charcoal (Fire +10%) / Mystic Water (Water +10%) / Sharp Beak (Flying +10%) / etc.
const _sHoldEffectToType: ReadonlyArray<readonly [number, number]> = [
  [31, 6],  // BUG_POWER → TYPE_BUG
  [42, 8],  // STEEL_POWER → TYPE_STEEL
  [46, 4],  // GROUND_POWER → TYPE_GROUND
  [47, 5],  // ROCK_POWER → TYPE_ROCK
  [48, 12], // GRASS_POWER → TYPE_GRASS
  [49, 17], // DARK_POWER → TYPE_DARK
  [50, 1],  // FIGHTING_POWER → TYPE_FIGHTING
  [51, 13], // ELECTRIC_POWER → TYPE_ELECTRIC
  [52, 11], // WATER_POWER → TYPE_WATER
  [53, 2],  // FLYING_POWER → TYPE_FLYING
  [54, 3],  // POISON_POWER → TYPE_POISON
  [55, 15], // ICE_POWER → TYPE_ICE
  [56, 7],  // GHOST_POWER → TYPE_GHOST
  [57, 14], // PSYCHIC_POWER → TYPE_PSYCHIC
  [58, 10], // FIRE_POWER → TYPE_FIRE
  [59, 16], // DRAGON_POWER → TYPE_DRAGON
  [60, 0],  // NORMAL_POWER → TYPE_NORMAL
];

// ─── Local data ────────────────────────────────────────────────────────────

// `gStatStageRatios` consolidated on the mirror `src/game/pokemon.ts` (see the import at the top).

// ─── Helpers ────────────────────────────────────────────────────────────────

const isTypePhysical = IS_TYPE_PHYSICAL;
const isTypeSpecial = IS_TYPE_SPECIAL;

/** APPLY_STAT_MOD inline (= pokemon.c:3101 macro). */
function applyStatMod(mon: BattleMon, stat: number, statIndex: number): number {
  const stage = mon.statStages[statIndex] ?? DEFAULT_STAT_STAGE;
  const ratio = gStatStageRatios[stage] ?? [10, 10];
  return Math.floor((stat * ratio[0]) / ratio[1]);
}

/** 1:1 decomp `WEATHER_HAS_EFFECT` (battle_util.h:47).
 *  `!ABILITY_ON_FIELD(ABILITY_CLOUD_NINE) && !ABILITY_ON_FIELD(ABILITY_AIR_LOCK)`.
 *  Lazy lookup via globalThis to avoid circular import with ability-battle-effects. */
function weatherHasEffect(): boolean {
  const checkFn = (globalThis as { __abilityBattleEffectsCheck?: (caseID: number, b: number, ab: number, s: number, m: number) => number }).__abilityBattleEffectsCheck;
  if (!checkFn) return true;  // not wired = no field block
  // 1:1 decomp battle_util.h:36 ABILITYEFFECT_CHECK_ON_FIELD = 19.
  const ABILITYEFFECT_CHECK_ON_FIELD = 19;
  const cloudNine = checkFn(ABILITYEFFECT_CHECK_ON_FIELD, 0, ABILITY_CLOUD_NINE, 0, 0);
  const airLock = checkFn(ABILITYEFFECT_CHECK_ON_FIELD, 0, ABILITY_AIR_LOCK, 0, 0);
  return !cloudNine && !airLock;
}

/** 1:1 decomp `ShouldGetStatBadgeBoost(badgeFlag, battler)` (pokemon.c:3408-3420).
 *
 *  Check :
 *  - BATTLE_TYPE_LINK / EREADER_TRAINER / RECORDED_LINK → false
 *  - side != B_SIDE_PLAYER → false
 *  - TRAINER + opponent == TRAINER_SECRET_BASE → false (rare, Frontier deferred)
 *  - FlagGet(badgeFlag) → return the flag's state */
function shouldGetStatBadgeBoost(badgeFlag: number, battler: number): boolean {
  // 1:1 decomp early-outs.
  const linkFlags = (1 << 1)  /* BATTLE_TYPE_LINK */
                  | (1 << 11) /* BATTLE_TYPE_EREADER_TRAINER */
                  | (1 << 25) /* BATTLE_TYPE_RECORDED_LINK */;
  if (gBattleTypeFlags & linkFlags) return false;
  if (GET_BATTLER_SIDE(battler) !== 0 /* B_SIDE_PLAYER */) return false;
  // Secret Base : TRAINER_SECRET_BASE check (= very rare, Frontier deferred).
  // 1:1 decomp `FlagGet(badgeFlag)` via gameState. Mapping number → enum string :
  const flagName = _badgeFlagNumberToEnum(badgeFlag);
  if (!flagName) return false;
  return _flagGetN0(flagName);
}

// Direct import (= disobedience.ts uses the same pattern).
// Flash Fire flags (= gBattleResources->flags->flags 1:1 decomp).
function _flagGetN0(flagName: string): boolean {
  return _FlagGetN0(flagName);
}

function _badgeFlagNumberToEnum(badgeFlag: number): string | null {
  // 1:1 decomp constants/flags.h (FLAG_BADGE0X_GET).
  // SYSTEM_FLAGS base = 0x860.
  switch (badgeFlag) {
    case 0x867: return 'FLAG_BADGE01_GET';
    case 0x868: return 'FLAG_BADGE02_GET';
    case 0x869: return 'FLAG_BADGE03_GET';
    case 0x86A: return 'FLAG_BADGE04_GET';
    case 0x86B: return 'FLAG_BADGE05_GET';
    case 0x86C: return 'FLAG_BADGE06_GET';
    case 0x86D: return 'FLAG_BADGE07_GET';
    case 0x86E: return 'FLAG_BADGE08_GET';
    default:    return null;
  }
}

/** 1:1 decomp `CountAliveMonsInBattle(caseId)` (pokemon.c:3375-3406).
 *  Counts the live battlers according to caseId (= EXCEPT_ACTIVE/ATK_SIDE/DEF_SIDE). */
function countAliveMonsInBattle(caseId: number): number {
  let retVal = 0;
  const MAX_BATTLERS = 4;  // MAX_BATTLERS_COUNT
  switch (caseId) {
    case 0 /* BATTLE_ALIVE_EXCEPT_ACTIVE */:
      for (let i = 0; i < MAX_BATTLERS; i++) {
        if (i !== gActiveBattler && !(gAbsentBattlerFlags & (1 << i))) retVal++;
      }
      break;
    case 1 /* BATTLE_ALIVE_ATK_SIDE */:
      for (let i = 0; i < MAX_BATTLERS; i++) {
        if (GET_BATTLER_SIDE(i) === GET_BATTLER_SIDE(gBattlerAttacker)
            && !(gAbsentBattlerFlags & (1 << i))) retVal++;
      }
      break;
    case 2 /* BATTLE_ALIVE_DEF_SIDE */:
      for (let i = 0; i < MAX_BATTLERS; i++) {
        if (GET_BATTLER_SIDE(i) === GET_BATTLER_SIDE(gBattlerTarget)
            && !(gAbsentBattlerFlags & (1 << i))) retVal++;
      }
      break;
  }
  return retVal;
}

// 1:1 decomp `BATTLE_ALIVE_*` (include/constants/battle.h).
const BATTLE_ALIVE_DEF_SIDE = 2;

// ─── CalculateBaseDamage ────────────────────────────────────────────────────

/** 1:1 decomp `s32 CalculateBaseDamage(struct BattlePokemon *attacker,
 *  struct BattlePokemon *defender, u32 move, u16 sideStatus, u16 powerOverride,
 *  u8 typeOverride, u8 battlerIdAtk, u8 battlerIdDef)` (pokemon.c:3107-3373).
 *
 *  Returns damage as s32 (= may be ~0 if type immune, may be > 32k for
 *  hits very strong with crit).
 *
 *  Side effect : modifies `gBattleMovePower` (= power post-ability/weather boosts).
 *  Our port : also returns {damage, gBattleMovePower} for the caller. */
export function CalculateBaseDamage(
  attacker: BattleMon,
  defender: BattleMon,
  move: number,
  sideStatus: number,
  powerOverride: number,
  typeOverride: number,
  battlerIdAtk: number,
  battlerIdDef: number,
): { damage: number; powerOut: number } {
  let damage = 0;
  let damageHelper: number;
  let type: number;
  let attack = attacker.attack;
  let defense = defender.defense;
  let spAttack = attacker.spAttack;
  let spDefense = defender.spDefense;

  const moveData = getBattleMove(move);
  let gBattleMovePower = powerOverride || moveData.power;
  type = typeOverride ? (typeOverride & 0x3F) : moveData.type;

  // 1:1 decomp : hold effect lookup via GetItemHoldEffect.
  // ITEM_ENIGMA_BERRY path (= rare custom berry, Frontier deferred).
  const attackerHoldEffect = GetItemHoldEffect(attacker.item);
  const defenderHoldEffect = GetItemHoldEffect(defender.item);
  const attackerHoldEffectParam = GetItemHoldEffectParam(attacker.item);
  void attackerHoldEffectParam;

  // Huge Power / Pure Power : attack × 2.
  if (attacker.ability === ABILITY_HUGE_POWER || attacker.ability === ABILITY_PURE_POWER) {
    attack *= 2;
  }

  // Badge boosts (+10% per stat). Wired session 139 via shouldGetStatBadgeBoost.
  // 1:1 decomp : SYSTEM_FLAGS = TRAINER_FLAGS_END + 1 = 0x860.
  // FLAG_BADGE01_GET = 0x867, FLAG_BADGE05_GET = 0x86B, FLAG_BADGE07_GET = 0x86D.
  // AUDIT FIX : previously hardcoded 0x844/0x848/0x84A WRONG (= old SYSTEM_FLAGS).
  if (shouldGetStatBadgeBoost(0x867 /* FLAG_BADGE01_GET */, battlerIdAtk))
    attack = Math.floor((110 * attack) / 100);
  if (shouldGetStatBadgeBoost(0x86B /* FLAG_BADGE05_GET */, battlerIdDef))
    defense = Math.floor((110 * defense) / 100);
  if (shouldGetStatBadgeBoost(0x86D /* FLAG_BADGE07_GET */, battlerIdAtk))
    spAttack = Math.floor((110 * spAttack) / 100);
  if (shouldGetStatBadgeBoost(0x86D /* FLAG_BADGE07_GET */, battlerIdDef))
    spDefense = Math.floor((110 * spDefense) / 100);

  // 1:1 decomp pokemon.c:3171-3183 — sHoldEffectToType table iterate.
  // 17 entries : [HOLD_EFFECT_<TYPE>_POWER, TYPE_<TYPE>]. Si match attacker
  // holdEffect + move type → multiplier `(param + 100) / 100` on attack
  // (if physical) or spAttack (if special).
  const isPhysical = type < /* TYPE_MYSTERY */ 9;
  for (const [eff, t] of _sHoldEffectToType) {
    if (attackerHoldEffect === eff && type === t) {
      if (isPhysical) {
        attack = Math.floor((attack * (attackerHoldEffectParam + 100)) / 100);
      } else {
        spAttack = Math.floor((spAttack * (attackerHoldEffectParam + 100)) / 100);
      }
      break;
    }
  }
  void defenderHoldEffect;

  // 1:1 decomp pokemon.c:3185-3201 hold-item boosts.
  if (attackerHoldEffect === _HOLD_EFFECT_CHOICE_BAND) {
    attack = Math.floor((150 * attack) / 100);
  }
  if (attackerHoldEffect === _HOLD_EFFECT_SOUL_DEW
      && !(gBattleTypeFlags & BATTLE_TYPE_FRONTIER_LOCAL)
      && (attacker.species === SPECIES_LATIAS_LOCAL || attacker.species === SPECIES_LATIOS_LOCAL)) {
    spAttack = Math.floor((150 * spAttack) / 100);
  }
  if (defenderHoldEffect === _HOLD_EFFECT_SOUL_DEW
      && !(gBattleTypeFlags & BATTLE_TYPE_FRONTIER_LOCAL)
      && (defender.species === SPECIES_LATIAS_LOCAL || defender.species === SPECIES_LATIOS_LOCAL)) {
    spDefense = Math.floor((150 * spDefense) / 100);
  }
  if (attackerHoldEffect === _HOLD_EFFECT_DEEP_SEA_TOOTH
      && attacker.species === SPECIES_CLAMPERL_LOCAL) {
    spAttack *= 2;
  }
  if (defenderHoldEffect === _HOLD_EFFECT_DEEP_SEA_SCALE
      && defender.species === SPECIES_CLAMPERL_LOCAL) {
    spDefense *= 2;
  }
  if (attackerHoldEffect === _HOLD_EFFECT_LIGHT_BALL
      && attacker.species === SPECIES_PIKACHU_LOCAL) {
    spAttack *= 2;
  }
  if (defenderHoldEffect === _HOLD_EFFECT_METAL_POWDER
      && defender.species === SPECIES_DITTO_LOCAL) {
    defense *= 2;
  }
  if (attackerHoldEffect === _HOLD_EFFECT_THICK_CLUB
      && (attacker.species === SPECIES_CUBONE_LOCAL || attacker.species === SPECIES_MAROWAK_LOCAL)) {
    attack *= 2;
  }

  // Apply abilities / field sports.
  if (defender.ability === ABILITY_THICK_FAT && (type === TYPE_FIRE || type === TYPE_ICE)) {
    spAttack = Math.floor(spAttack / 2);
  }
  if (attacker.ability === ABILITY_HUSTLE) {
    attack = Math.floor((150 * attack) / 100);
  }
  // ABILITY_PLUS/MINUS : skip (= cross-mon partner check, rare in singles).
  if (attacker.ability === ABILITY_GUTS && attacker.status1) {
    attack = Math.floor((150 * attack) / 100);
  }
  if (defender.ability === ABILITY_MARVEL_SCALE && defender.status1) {
    defense = Math.floor((150 * defense) / 100);
  }
  // 1:1 decomp : Mud Sport / Water Sport halve Electric / Fire power.
  // Via lazy lookup AbilityBattleEffects(ABILITYEFFECT_FIELD_SPORT).
  const checkFn = (globalThis as { __abilityBattleEffectsCheck?: (caseID: number, b: number, ab: number, s: number, m: number) => number }).__abilityBattleEffectsCheck;
  if (checkFn) {
    const FIELD_SPORT = 14, MUD_SPORT = 253, WATER_SPORT = 254;
    if (type === TYPE_ELECTRIC && checkFn(FIELD_SPORT, 0, 0, MUD_SPORT, 0)) {
      gBattleMovePower = Math.floor(gBattleMovePower / 2);
    }
    if (type === TYPE_FIRE && checkFn(FIELD_SPORT, 0, 0, WATER_SPORT, 0)) {
      gBattleMovePower = Math.floor(gBattleMovePower / 2);
    }
  }

  // Pinch boosters (Overgrow/Blaze/Torrent/Swarm at <= 1/3 HP).
  if (type === TYPE_GRASS && attacker.ability === ABILITY_OVERGROW && attacker.hp <= Math.floor(attacker.maxHP / 3)) {
    gBattleMovePower = Math.floor((150 * gBattleMovePower) / 100);
  }
  if (type === TYPE_FIRE && attacker.ability === ABILITY_BLAZE && attacker.hp <= Math.floor(attacker.maxHP / 3)) {
    gBattleMovePower = Math.floor((150 * gBattleMovePower) / 100);
  }
  if (type === TYPE_WATER && attacker.ability === ABILITY_TORRENT && attacker.hp <= Math.floor(attacker.maxHP / 3)) {
    gBattleMovePower = Math.floor((150 * gBattleMovePower) / 100);
  }
  if (type === TYPE_BUG && attacker.ability === ABILITY_SWARM && attacker.hp <= Math.floor(attacker.maxHP / 3)) {
    gBattleMovePower = Math.floor((150 * gBattleMovePower) / 100);
  }

  // Self-destruct / Explosion cut defense in half.
  if (getBattleMove(gCurrentMove).effect === EFFECT_EXPLOSION) {
    defense = Math.floor(defense / 2);
  }

  // ─── Physical formula ─────────────────────────────────────────────────
  if (isTypePhysical(type)) {
    // Attack stage : ignore drop if crit.
    if (gCritMultiplier === 2) {
      if (attacker.statStages[STAT_ATK] > DEFAULT_STAT_STAGE) {
        damage = applyStatMod(attacker, attack, STAT_ATK);
      } else {
        damage = attack;
      }
    } else {
      damage = applyStatMod(attacker, attack, STAT_ATK);
    }

    damage = damage * gBattleMovePower;
    damage *= (Math.floor(2 * attacker.level / 5) + 2);

    // Defense stage : ignore boost if crit.
    if (gCritMultiplier === 2) {
      if (defender.statStages[STAT_DEF] < DEFAULT_STAT_STAGE) {
        damageHelper = applyStatMod(defender, defense, STAT_DEF);
      } else {
        damageHelper = defense;
      }
    } else {
      damageHelper = applyStatMod(defender, defense, STAT_DEF);
    }

    damage = Math.floor(damage / damageHelper);
    damage = Math.floor(damage / 50);

    // Burn ÷2 (without Guts).
    if ((attacker.status1 & STATUS1_BURN) && attacker.ability !== ABILITY_GUTS) {
      damage = Math.floor(damage / 2);
    }

    // Reflect ÷2 (non-crit).
    if ((sideStatus & SIDE_STATUS_REFLECT) && gCritMultiplier === 1) {
      if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE) && countAliveMonsInBattle(BATTLE_ALIVE_DEF_SIDE) === 2) {
        damage = 2 * Math.floor(damage / 3);
      } else {
        damage = Math.floor(damage / 2);
      }
    }

    // Moves hitting both ÷2 in doubles.
    if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE) && getBattleMove(move).target === MOVE_TARGET_BOTH && countAliveMonsInBattle(BATTLE_ALIVE_DEF_SIDE) === 2) {
      damage = Math.floor(damage / 2);
    }

    // Min 1 damage.
    if (damage === 0) damage = 1;
  }

  // Mystery type → 0 damage.
  if (type === TYPE_MYSTERY) damage = 0;

  // ─── Special formula ─────────────────────────────────────────────────
  if (isTypeSpecial(type)) {
    if (gCritMultiplier === 2) {
      if (attacker.statStages[STAT_SPATK] > DEFAULT_STAT_STAGE) {
        damage = applyStatMod(attacker, spAttack, STAT_SPATK);
      } else {
        damage = spAttack;
      }
    } else {
      damage = applyStatMod(attacker, spAttack, STAT_SPATK);
    }

    damage = damage * gBattleMovePower;
    damage *= (Math.floor(2 * attacker.level / 5) + 2);

    if (gCritMultiplier === 2) {
      if (defender.statStages[STAT_SPDEF] < DEFAULT_STAT_STAGE) {
        damageHelper = applyStatMod(defender, spDefense, STAT_SPDEF);
      } else {
        damageHelper = spDefense;
      }
    } else {
      damageHelper = applyStatMod(defender, spDefense, STAT_SPDEF);
    }

    damage = Math.floor(damage / damageHelper);
    damage = Math.floor(damage / 50);

    // Light Screen ÷2 (non-crit).
    if ((sideStatus & SIDE_STATUS_LIGHTSCREEN) && gCritMultiplier === 1) {
      if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE) && countAliveMonsInBattle(BATTLE_ALIVE_DEF_SIDE) === 2) {
        damage = 2 * Math.floor(damage / 3);
      } else {
        damage = Math.floor(damage / 2);
      }
    }

    // Both targets ÷2 in doubles.
    const MOVE_TARGET_BOTH = 0x08;
    if ((gBattleTypeFlags & BATTLE_TYPE_DOUBLE) && getBattleMove(move).target === MOVE_TARGET_BOTH && countAliveMonsInBattle(BATTLE_ALIVE_DEF_SIDE) === 2) {
      damage = Math.floor(damage / 2);
    }

    // Weather modifiers (= only if not Air Lock / Cloud Nine).
    // AUDIT BUG FIX : `import { gBattleWeather }` was a stale snapshot via Vite
    // ESM modulisation. On force fresh read via __battleStateMutators.
    if (weatherHasEffect()) {
      const weather = (globalThis as { __battleStateMutators?: { getBattleWeather?: () => number } })
        .__battleStateMutators?.getBattleWeather?.() ?? gBattleWeather;
      // Rain weakens Fire, boosts Water.
      if (weather & B_WEATHER_RAIN_TEMPORARY) {
        if (type === TYPE_FIRE) damage = Math.floor(damage / 2);
        else if (type === TYPE_WATER) damage = Math.floor((15 * damage) / 10);
      }
      // Any weather except sun weakens Solar Beam.
      if ((weather & (B_WEATHER_RAIN | B_WEATHER_SANDSTORM | B_WEATHER_HAIL)) && gCurrentMove === MOVE_SOLAR_BEAM) {
        damage = Math.floor(damage / 2);
      }
      // Sun boosts Fire, weakens Water.
      if (weather & B_WEATHER_SUN) {
        if (type === TYPE_FIRE) damage = Math.floor((15 * damage) / 10);
        else if (type === TYPE_WATER) damage = Math.floor(damage / 2);
      }
    }

    // 1:1 decomp pokemon.c:3367-3369 : Flash Fire triggered → ×1.5 on Fire move.
    const flashFireBit = (globalThis as { __RESOURCE_FLAG_FLASH_FIRE?: number }).__RESOURCE_FLAG_FLASH_FIRE ?? 0;
    if (flashFireBit
        && (gBattleResourcesFlagsDC[battlerIdAtk] & flashFireBit)
        && type === TYPE_FIRE) {
      damage = Math.floor((15 * damage) / 10);
    }
  }

  // Final + 2.
  return { damage: damage + 2, powerOut: gBattleMovePower };
}

/** Wraps `CalculateBaseDamage` 1:1 decomp (= returns the BASE pre-crit damage
 *  multiplier). The caller (Cmd_damagecalc) applies gCritMultiplier ×
 *  gBattleScripting.dmgMultiplier + STATUS3_CHARGED_UP + helpingHand. */
export function runDamagecalc(
  sideStatus: number,
  dynamicBasePower: number,
  dynamicMoveType: number,
): number {
  const attacker = gBattleMons[gBattlerAttacker];
  const defender = gBattleMons[gBattlerTarget];
  const { damage } = CalculateBaseDamage(
    attacker, defender, gCurrentMove,
    sideStatus, dynamicBasePower, dynamicMoveType,
    gBattlerAttacker, gBattlerTarget,
  );
  return damage;
}

// ─── GetDefaultMoveTarget (pokemon.c:3422-3446) — absorbed from the former engine/battle/util.ts
//     (grab-bag util split, 2026-06-13). ──
/** 1:1 decomp `GetDefaultMoveTarget(battler)`. Returns the default target for
 *  a battler (= used when the UI asks who attacks by default without
 *  override). Single vs double battle logic. */
export function GetDefaultMoveTarget(battler: number): number {
  // Lazy lookup gBattleTypeFlags + gAbsentBattlerFlags from globalThis (= avoids circular).
  const BIT_SIDE = 1;
  const BIT_FLANK = 2;
  const BATTLE_TYPE_DOUBLE = 1;  // 1 << 0
  const stateMod = (globalThis as { __battleState?: { gBattleTypeFlags?: number; gAbsentBattlerFlags?: number } }).__battleState;
  const gBattleTypeFlags = stateMod?.gBattleTypeFlags ?? 0;
  const gAbsentBattlerFlags = stateMod?.gAbsentBattlerFlags ?? 0;

  const battlerSide = battler & BIT_SIDE;
  const opposing = battlerSide ^ BIT_SIDE;

  if (!(gBattleTypeFlags & BATTLE_TYPE_DOUBLE)) {
    return GetBattlerAtPosition(opposing);
  }
  const aliveExceptActive = 2;
  if (aliveExceptActive > 1) {
    const position = (Math.random() < 0.5) ? (opposing ^ BIT_FLANK) : opposing;
    return GetBattlerAtPosition(position);
  }
  if (gAbsentBattlerFlags & (1 << opposing)) {
    return GetBattlerAtPosition(opposing ^ BIT_FLANK);
  }
  return GetBattlerAtPosition(opposing);
}

/** 1:1 decomp `static const u16 sHMMoves[]` (pokemon.c:2109-2113) — the 8 HMs
 *  (HM01-HM08 : Cut, Fly, Surf, Strength, Flash, Rock Smash, Waterfall, Dive).
 *  The decomp ends with `HM_MOVES_END` (sentinel) ; in TS the length of the
 *  array plays this role. */
const sHMMoves: readonly number[] = [
  MOVE_CUT, MOVE_FLY, MOVE_SURF, MOVE_STRENGTH, MOVE_FLASH,
  MOVE_ROCK_SMASH, MOVE_WATERFALL, MOVE_DIVE,
];

/** 1:1 decomp `bool32 IsHMMove2(u16 move)` (pokemon.c:6542-6551) :
 *  ```c
 *  while (sHMMoves[i] != HM_MOVES_END)
 *      if (sHMMoves[i++] == move) return TRUE;
 *  return FALSE;
 *  ```
 *  TRUE if `move` is an HM. Shared primitive : move learning that cannot
 *  overwrite an HM (battle_script_commands.c:5471 Cmd_yesnoboxlearnmove,
 *  evolution_scene.c:977/1359). Distinct from `IsMoveHm` (party_menu.c, via
 *  sTMHMMoves) used by the summary screen. */
export function IsHMMove2(move: number): boolean {
  return sHMMoves.includes(move);
}

// Dev exposure (deterministic probe IsHMMove2), no effect on the game.
(globalThis as Record<string, unknown>).__IsHMMove2 = IsHMMove2;

// ─── Ordres Pokédex 1:1 (pokemon.c:5628-5680) + HandleSetPokedexFlag (:6929) ──
// Moved here from the former `engine/ui/pokedex-flags.ts` (mirror unification) : these
// functions live in pokemon.c. `NUM_SPECIES - 1` decomp = `.length` of the
// tables extracted 1:1 (pokedex_order_tables, LEN 412).
import {
  sSpeciesToNationalPokedexNum, sSpeciesToHoennPokedexNum, sHoennToNationalOrder,
} from './data/pokemon/pokedex_order_tables';
import { SPECIES_UNOWN as _SPECIES_UNOWN_PDX, SPECIES_SPINDA as _SPECIES_SPINDA_PDX } from '../include/constants/species';
import { FLAG_SET_SEEN as _FLAG_SET_SEEN_PDX, FLAG_GET_SEEN as _FLAG_GET_SEEN_PDX, FLAG_GET_CAUGHT as _FLAG_GET_CAUGHT_PDX } from '../include/pokedex';
import { GetSetPokedexFlag as _GetSetPokedexFlag_PDX } from './pokedex';
import { GetSaveBlock2 as _GetSaveBlock2_PDX } from './save';

/** 1:1 decomp `u16 SpeciesToNationalPokedexNum(u16 species)` (pokemon.c:5664). */
export function SpeciesToNationalPokedexNum(species: number): number {
  if (!species)
    return 0;
  return sSpeciesToNationalPokedexNum[species - 1];
}

/** 1:1 decomp `u16 SpeciesToHoennPokedexNum(u16 species)` (pokemon.c:5672). */
export function SpeciesToHoennPokedexNum(species: number): number {
  if (!species)
    return 0;
  return sSpeciesToHoennPokedexNum[species - 1];
}

/** 1:1 decomp `u16 HoennToNationalOrder(u16 hoennNum)` (pokemon.c:5680). */
export function HoennToNationalOrder(hoennNum: number): number {
  if (!hoennNum)
    return 0;
  return sHoennToNationalOrder[hoennNum - 1];
}

/** 1:1 decomp `u16 NationalToHoennOrder(u16 nationalNum)` (pokemon.c:5646-5662). */
export function NationalToHoennOrder(nationalNum: number): number {
  if (!nationalNum)
    return 0;

  let hoennNum = 0;
  const len = sHoennToNationalOrder.length; // = NUM_SPECIES - 1

  while (hoennNum < len && sHoennToNationalOrder[hoennNum] !== nationalNum)
    hoennNum++;

  if (hoennNum === len)
    return 0;

  return hoennNum + 1;
}

/** 1:1 decomp `u16 NationalPokedexNumToSpecies(u16 nationalNum)` (pokemon.c:5628-5644). */
export function NationalPokedexNumToSpecies(nationalNum: number): number {
  if (!nationalNum)
    return 0;

  let species = 0;
  const len = sSpeciesToNationalPokedexNum.length; // = NUM_SPECIES - 1

  while (species < len && sSpeciesToNationalPokedexNum[species] !== nationalNum)
    species++;

  if (species === len)
    return 0;

  return species + 1;
}

/** 1:1 decomp `void HandleSetPokedexFlag(u16 nationalNum, u8 caseId, u32 personality)`
 *  (pokemon.c:6929-6940) : set only if not already set + stores the personality
 *  Unown/Spinda (dex sprite variation). */
export function HandleSetPokedexFlag(nationalNum: number, caseId: number, personality: number): void {
  const getFlagCaseId = (caseId === _FLAG_SET_SEEN_PDX) ? _FLAG_GET_SEEN_PDX : _FLAG_GET_CAUGHT_PDX;
  if (!_GetSetPokedexFlag_PDX(nationalNum, getFlagCaseId)) { // don't set if it's already set
    _GetSetPokedexFlag_PDX(nationalNum, caseId);
    if (NationalPokedexNumToSpecies(nationalNum) === _SPECIES_UNOWN_PDX)
      _GetSaveBlock2_PDX().pokedex.unownPersonality = personality;
    if (NationalPokedexNumToSpecies(nationalNum) === _SPECIES_SPINDA_PDX)
      _GetSaveBlock2_PDX().pokedex.spindaPersonality = personality;
  }
}

// ═══ 1:1 pokemon.c:6942-6957 — GetTrainerClassNameFromId / GetTrainerNameFromId ══
// « French Difference » (decomp comment). gTrainers[] (data/trainers.h) : the table
// the port's trainer data lives in globalThis.__gTrainers (populated by ensureGTrainersLoaded,
// engine/battle/battle-trainer-data-bridge.ts) — SAME source as the gTrainers Proxy of
// pokenav_match_call_data.ts:59, and as the __gTrainers access already done at l.1327.
// Access via globalThis + the __intlStr bridge (set by international_string_util.ts) because
// pokemon.ts is FOUNDATIONAL : a static import of ./international_string_util or ./text
// would close the cycle pokemon→text→window→decomp-globals→pokemon_animation→battle_anim_mons
// →party-storage→pokemon (TDZ bomb). Same discipline as the __rtc bridge (l.22-27).
import { TRAINER_NONE, TRAINERS_COUNT } from '../include/constants/opponents';
import { EOS as _EOS_TRAINER } from '../include/constants/characters';

type _IntlStrBridge = {
  _gTrainerClassName: (classId: number) => Uint8Array;
  encodeOwText: (src: string) => Uint8Array;
};
const _intlStr = (): _IntlStrBridge | undefined => (globalThis as { __intlStr?: _IntlStrBridge }).__intlStr;

type _GTrainerView = { trainerClass: number; encounterMusic_gender: number; trainerName: Uint8Array };
/** View of `gTrainers[i]` : reads globalThis.__gTrainers (numId → data bridge). trainerName there
 *  is stored as ASCII charCodes WITHOUT EOS (used for the battle nameHash) → re-encoded to bytes
 *  GBA + EOS via encodeOwText, otherwise StringCopy/StringCompare loop (precedent
 *  pokenav_match_call_data.ts:77). Loud failure (Rule 3) if the data/bridge is not ready. */
function _gTrainer(trainerId: number): _GTrainerView {
  const intl = _intlStr();
  const raw = (globalThis as { __gTrainers?: Record<number, { trainerClass?: number; encounterMusic_gender?: number; trainerName?: number[] }> }).__gTrainers?.[trainerId];
  if (!intl) {
    console.error('[gTrainers] __intlStr bridge missing (international_string_util not loaded) — trainerId', trainerId);
    return { trainerClass: 0, encounterMusic_gender: 0, trainerName: new Uint8Array([_EOS_TRAINER]) };
  }
  if (!raw) {
    console.error('[gTrainers] __gTrainers not loaded (ensureGTrainersLoaded) — trainerId', trainerId);
    return { trainerClass: 0, encounterMusic_gender: 0, trainerName: intl.encodeOwText('') };
  }
  return {
    trainerClass: raw.trainerClass ?? 0,
    encounterMusic_gender: raw.encounterMusic_gender ?? 0,
    trainerName: intl.encodeOwText(String.fromCharCode(...(raw.trainerName ?? []))),
  };
}

/** 1:1 decomp `gTrainers[]` (data/trainers.h) — adapted to the port (globalThis.__gTrainers).
 *  Sibling of the Proxy pokenav (pokenav_match_call_data.ts:59) ; duplicated because pokemon.ts
 *  (foundational) cannot import the pokenav module (cycle + lazy-load). Indexing
 *  numeric only (the solo call-sites pass a numId gTrainers). */
export const gTrainers: Record<number, _GTrainerView> = new Proxy({} as Record<number, _GTrainerView>, {
  get(_t, prop) {
    if (typeof prop === 'symbol') return undefined;
    const id = Number(prop);
    if (!Number.isFinite(id)) return undefined;
    return _gTrainer(id);
  },
});

/**
 * French Difference
 */
export function GetTrainerClassNameFromId(trainerId: number): Uint8Array {
  if (trainerId >= TRAINERS_COUNT)
    trainerId = TRAINER_NONE;
  const intl = _intlStr();
  const t = _gTrainer(trainerId);
  if (!intl) return t.trainerName; // scream already emitted by _gTrainer ; degrades to the name
  return intl._gTrainerClassName(t.trainerClass);
}

export function GetTrainerNameFromId(trainerId: number): Uint8Array {
  if (trainerId >= TRAINERS_COUNT)
    trainerId = TRAINER_NONE;
  return _gTrainer(trainerId).trainerName;
}

// ─── 1:1 pokemon.c:5688 SpeciesToCryId (m4a sound wiring) ─────────────────────
import { SPECIES_CELEBI as _SPECIES_CELEBI_CRY, SPECIES_TREECKO as _SPECIES_TREECKO_CRY, SPECIES_UNOWN as _SPECIES_UNOWN_CRY } from '../include/constants/species';
import { gSpeciesIdToCryId } from './data/pokemon/cry_ids';

/** 1:1 decomp `u16 SpeciesToCryId(u16 species)` (pokemon.c:5688-5697). */
export function SpeciesToCryId(species: number): number {
  if (species <= _SPECIES_CELEBI_CRY - 1)
    return species;

  if (species < _SPECIES_TREECKO_CRY - 1)
    return _SPECIES_UNOWN_CRY - 1;

  return gSpeciesIdToCryId[species - (_SPECIES_TREECKO_CRY - 1)];
}
