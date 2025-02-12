/**
 * src/data/pokemon/species_info.ts — 1:1 accessors of `gSpeciesInfo[speciesId]`
 * (adapter mirror of `src/data/pokemon/species_info.h`, included by pokemon.c).
 *
 * ACKNOWLEDGED ADAPTATION of the data layer: gSpeciesInfo lives in game-data.ts keyed by
 * string ('SPECIES_X') while the engine handles numbers (0..NUM_SPECIES) — this module
 * is the bridge (speciesNumberToEnum, reverse mapping built lazily from
 * include/constants/species), then resolves the struct fields
 * (growthRate/expYield/types/evYield/genderRatio) into decomp numerics.
 */

import { getSpeciesInfo } from '../../engine/data/game-data';
import * as SpeciesConsts from '../../../include/constants/species';
import { GROWTH_MEDIUM_FAST } from './experience_tables';

/** 1:1 decomp constants/pokemon_types.h — TYPE_* enum. */
const _typeNameToNumber: Record<string, number> = {
  TYPE_NORMAL: 0, TYPE_FIGHTING: 1, TYPE_FLYING: 2, TYPE_POISON: 3,
  TYPE_GROUND: 4, TYPE_ROCK: 5, TYPE_BUG: 6, TYPE_GHOST: 7, TYPE_STEEL: 8,
  TYPE_MYSTERY: 9, TYPE_FIRE: 10, TYPE_WATER: 11, TYPE_GRASS: 12,
  TYPE_ELECTRIC: 13, TYPE_PSYCHIC: 14, TYPE_ICE: 15, TYPE_DRAGON: 16,
  TYPE_DARK: 17,
};

let _numberToEnum: Record<number, string> = {};
let _built = false;

function _buildMapping(): void {
  if (_built) return;
  for (const [key, value] of Object.entries(SpeciesConsts)) {
    if (typeof value === 'number' && key.startsWith('SPECIES_')) {
      _numberToEnum[value] = key;
    }
  }
  _built = true;
}

/** Resolve species number → enum string ('SPECIES_TREECKO'). */
export function speciesNumberToEnum(species: number): string {
  _buildMapping();
  return _numberToEnum[species] ?? 'SPECIES_NONE';
}

/** 1:1 decomp `gSpeciesInfo[species].growthRate`. Mapping string → number. */
export function getSpeciesGrowthRate(species: number): number {
  const enumName = speciesNumberToEnum(species);
  const info = getSpeciesInfo(enumName);
  if (!info) return GROWTH_MEDIUM_FAST;
  switch (info.growthRate) {
    case 'GROWTH_MEDIUM_FAST': return 0;
    case 'GROWTH_ERRATIC':     return 1;
    case 'GROWTH_FLUCTUATING': return 2;
    case 'GROWTH_MEDIUM_SLOW': return 3;
    case 'GROWTH_FAST':        return 4;
    case 'GROWTH_SLOW':        return 5;
    default: return GROWTH_MEDIUM_FAST;
  }
}

/** 1:1 decomp `gSpeciesInfo[species].expYield`. */
export function getSpeciesExpYield(species: number): number {
  const enumName = speciesNumberToEnum(species);
  const info = getSpeciesInfo(enumName);
  return info?.expYield ?? 0;
}

/** 1:1 decomp `gSpeciesInfo[species].types[0/1]`. Lookup type names → numbers. */
export function getSpeciesTypes(species: number): [number, number] {
  const enumName = speciesNumberToEnum(species);
  const info = getSpeciesInfo(enumName);
  if (!info) return [0, 0];
  return [
    _typeNameToNumber[info.types[0]] ?? 0,
    _typeNameToNumber[info.types[1]] ?? 0,
  ];
}

/** 1:1 decomp `gSpeciesInfo[species].evYield`. Returns 6 EVs (HP/ATK/DEF/SPE/SPATK/SPDEF). */
export function getSpeciesEvYield(species: number): readonly [number, number, number, number, number, number] {
  const enumName = speciesNumberToEnum(species);
  const info = getSpeciesInfo(enumName);
  if (!info) return [0, 0, 0, 0, 0, 0];
  // SpeciesStats : hp/atk/def/spe/spa/spd
  return [
    info.evYield.hp ?? 0,
    info.evYield.atk ?? 0,
    info.evYield.def ?? 0,
    info.evYield.spe ?? 0,
    info.evYield.spa ?? 0,
    info.evYield.spd ?? 0,
  ];
}

/** 1:1 decomp `gSpeciesInfo[species].genderRatio` (constants/pokemon.h).
 *  Resolves the ratio string from game-data into a number (0..254, or 0xFF/0xFE/0x00 sentinel).
 *  - MON_MALE = 0x00, MON_FEMALE = 0xFE, MON_GENDERLESS = 0xFF
 *  - PERCENT_FEMALE(N) = (N * 255) / 100. */
export function getSpeciesGenderRatio(species: number): number {
  const enumName = speciesNumberToEnum(species);
  const info = getSpeciesInfo(enumName);
  if (!info) return 0x00 /* MON_MALE */;
  const raw = info.genderRatio;
  // SPECIES_NONE (index 0): the decomp's `gSpeciesInfo[SPECIES_NONE]` is a COMPLETE zero struct
  // → `.genderRatio = 0 = MON_MALE`. Our SPECIES_NONE record is a partial stub (no
  // `genderRatio` field): an EMPTY battler slot (species 0) reached this getter with
  // raw=undefined and crashed on `.match` (UpdateHealthboxAttribute → BattleInit).
  // We return MON_MALE like the decomp zero struct rather than crash. 1:1 behavior.
  if (typeof raw !== 'string') return 0x00 /* MON_MALE (gSpeciesInfo[SPECIES_NONE].genderRatio = 0) */;
  // String sentinel cases.
  if (raw === 'MON_MALE') return 0x00;
  if (raw === 'MON_FEMALE') return 0xFE;
  if (raw === 'MON_GENDERLESS') return 0xFF;
  // PERCENT_FEMALE(N) → 1:1 decomp `min(254, (percent * 255) / 100)`. percent can be
  // DECIMAL (PERCENT_FEMALE(12.5) = ratio 7♂:1♀ of the starters & co) → accept `\d+(\.\d+)?`
  // + parseFloat (the old `\d+`/parseInt failed on 12.5 → MALE fallback = 46 species
  // wrongly 100% male).
  const pctMatch = raw.match(/^PERCENT_FEMALE\((\d+(?:\.\d+)?)\)$/);
  if (pctMatch) {
    const n = parseFloat(pctMatch[1]);
    return Math.min(254, Math.floor((n * 255) / 100));
  }
  return 0x00;  // fallback safe
}

// GetGenderFromSpeciesAndPersonality: lives in the home file pokemon.ts (header
// surface include/pokemon) — the former re-export from here is DISSOLVED (batch 30),
// the consumers import '../include/pokemon' directly.
