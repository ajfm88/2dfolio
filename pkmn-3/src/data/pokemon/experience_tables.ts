/**
 * experience_tables.ts — 1:1 mirror of decomp `src/data/pokemon/experience_tables.h`
 * (`gExperienceTables[]`). Formerly `engine/battle/data/experience-tables.ts`
 * (mirror unification: the data lives under src/data/ as in the decomp).
 *
 * 6 growth groups × 101 levels (MAX_LEVEL = 100, indexed 0..100) = 606 entries.
 * Computed on the fly from the decomp formulas for strict 1:1 (= no
 * risk of drift vs hardcoded values).
 */

// GROWTH_* / MAX_LEVEL: sole source = include/constants/pokemon.ts (header mirror,
// constants/pokemon.h:216-221) — the former leaf DUPLICATED them. Re-exported
// for the existing importers.
export {
  GROWTH_MEDIUM_FAST, GROWTH_ERRATIC, GROWTH_FLUCTUATING,
  GROWTH_MEDIUM_SLOW, GROWTH_FAST, GROWTH_SLOW, MAX_LEVEL,
} from '../../../include/constants/pokemon';
import { MAX_LEVEL } from '../../../include/constants/pokemon';

export const NUM_GROWTH_TABLES = 6;

// ─── Macro helpers 1:1 decomp ──────────────────────────────────────────────
function _CUBE(n: number): number { return n * n * n; }
function _SQUARE(n: number): number { return n * n; }

// EXP_SLOW(n) = (5 * n^3) / 4
function _EXP_SLOW(n: number): number { return Math.floor((5 * _CUBE(n)) / 4); }

// EXP_FAST(n) = (4 * n^3) / 5
function _EXP_FAST(n: number): number { return Math.floor((4 * _CUBE(n)) / 5); }

// EXP_MEDIUM_FAST(n) = n^3
function _EXP_MEDIUM_FAST(n: number): number { return _CUBE(n); }

// EXP_MEDIUM_SLOW(n) = (6*n^3)/5 - 15*n^2 + 100*n - 140
function _EXP_MEDIUM_SLOW(n: number): number {
  return Math.floor((6 * _CUBE(n)) / 5) - (15 * _SQUARE(n)) + (100 * n) - 140;
}

// EXP_ERRATIC(n) — 4 segments depending on n
function _EXP_ERRATIC(n: number): number {
  if (n <= 50)  return Math.floor((100 - n) * _CUBE(n) / 50);
  if (n <= 68)  return Math.floor((150 - n) * _CUBE(n) / 100);
  if (n <= 98)  return Math.floor(Math.floor((1911 - 10 * n) / 3) * _CUBE(n) / 500);
  return Math.floor((160 - n) * _CUBE(n) / 100);
}

// EXP_FLUCTUATING(n) — 3 segments depending on n
function _EXP_FLUCTUATING(n: number): number {
  if (n <= 15) return Math.floor((Math.floor((n + 1) / 3) + 24) * _CUBE(n) / 50);
  if (n <= 36) return Math.floor((n + 14) * _CUBE(n) / 50);
  return Math.floor((Math.floor(n / 2) + 32) * _CUBE(n) / 50);
}

// ─── Build of the 1:1 decomp tables ────────────────────────────────────────
function _buildTable(formula: (n: number) => number): Uint32Array {
  // Decomp: index 0 = 0, index 1 = 1 (hardcoded), index 2+ = formula(n).
  const table = new Uint32Array(MAX_LEVEL + 1);
  table[0] = 0;
  table[1] = 1;
  for (let n = 2; n <= MAX_LEVEL; n++) {
    table[n] = formula(n);
  }
  return table;
}

/** 1:1 decomp `gExperienceTables[NUM_GROWTH_TABLES][MAX_LEVEL + 1]`.
 *  Order: MEDIUM_FAST, ERRATIC, FLUCTUATING, MEDIUM_SLOW, FAST, SLOW. */
export const gExperienceTables: ReadonlyArray<Uint32Array> = [
  _buildTable(_EXP_MEDIUM_FAST),   // 0 GROWTH_MEDIUM_FAST
  _buildTable(_EXP_ERRATIC),       // 1 GROWTH_ERRATIC
  _buildTable(_EXP_FLUCTUATING),   // 2 GROWTH_FLUCTUATING
  _buildTable(_EXP_MEDIUM_SLOW),   // 3 GROWTH_MEDIUM_SLOW
  _buildTable(_EXP_FAST),          // 4 GROWTH_FAST
  _buildTable(_EXP_SLOW),          // 5 GROWTH_SLOW
];

/** Helper utility: for a growth rate + level, returns the cumulative XP required.
 *  The mon must have accumulated `gExperienceTables[growthRate][level]` XP to
 *  reach `level`. */
export function getExpForLevel(growthRate: number, level: number): number {
  if (growthRate < 0 || growthRate >= NUM_GROWTH_TABLES) return 0;
  if (level < 0 || level > MAX_LEVEL) return 0;
  return gExperienceTables[growthRate][level];
}

/** Helper utility: returns the level of a mon for a given XP. The decomp
 *  does this calculation higher up in the stack — see `GetLevelFromBoxMonExp`. */
export function getLevelFromExp(growthRate: number, exp: number): number {
  if (growthRate < 0 || growthRate >= NUM_GROWTH_TABLES) return 1;
  const table = gExperienceTables[growthRate];
  // 1:1 decomp: level = highest level where table[level] <= exp.
  let level = MAX_LEVEL;
  while (level > 1 && table[level] > exp) level--;
  return level;
}
