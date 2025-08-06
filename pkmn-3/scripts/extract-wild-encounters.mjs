#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Copies `src/data/wild_encounters.json` from the decomp + indexes it by mapId for
 * fast lookup at runtime. Output: public/decomp/em/wild-encounters.json
 *
 * Simplified format:
 *   {
 *     "byMap": {
 *       "MAP_ROUTE101": {
 *         "land": { "rate": 20, "mons": [{ species, min_level, max_level }] },
 *         "water": null | {...},
 *         "rock_smash": null | {...},
 *         "fishing": null | { "old_rod": [...], "good_rod": [...], "super_rod": [...] }
 *       }
 *     },
 *     "encounter_rates": {
 *       "land": [20,20,10,10,10,10,5,5,4,4,1,1],
 *       "water": [60,30,5,4,1],
 *       ...
 *     }
 *   }
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'wild-encounters.json');
mkdirSync(dirname(outPath), { recursive: true });

const raw = JSON.parse(readFileSync(join(decompPath, 'src', 'data', 'wild_encounters.json'), 'utf8'));

const out = { byMap: {}, alteringCave: [], encounter_rates: {} };

// Index encounter_rates by type (from the 1st group)
const mainGroup = raw.wild_encounter_groups[0];
for (const field of mainGroup.fields) {
  out.encounter_rates[field.type] = field.encounter_rates;
}

// Index by mapId. 1:1 decomp GetCurrentMapWildMonHeaderId (wild_encounter.c:305):
// the lookup returns the FIRST header matching the map (+ offset VAR_ALTERING_CAVE_WILD_SET,
// default 0). Only MAP_ALTERING_CAVE has several entries (9 e-Reader tables); the default
// is the 1st (gAlteringCave1 = Zubat). So we keep the FIRST entry per map (NOT the
// last — the old code overwrote → Smeargle instead of Zubat).
const seenMaps = new Set();
for (const enc of mainGroup.encounters) {
  const mapId = enc.map;
  if (seenMaps.has(mapId)) continue;
  seenMaps.add(mapId);
  out.byMap[mapId] = {};
  for (const fieldType of ['land_mons', 'water_mons', 'rock_smash_mons', 'fishing_mons']) {
    if (!enc[fieldType]) continue;
    const key = fieldType.replace('_mons', '');
    out.byMap[mapId][key] = enc[fieldType];
  }
}

// Altering Cave: the 9 tables (gAlteringCave1..9) selectable via VAR_ALTERING_CAVE_WILD_SET.
// 1:1 decomp GetCurrentMapWildMonHeaderId (wild_encounter.c:318): if the current map is
// MAP_ALTERING_CAVE, the base header id gets alteringCaveId added (0..8, clamped to
// NUM_ALTERING_CAVE_TABLES=9). So we emit the 9 entries IN THE DECOMP'S ORDER (table 0 =
// gAlteringCave1 = Zubat, ... table 8 = gAlteringCave9 = Smeargle) to reproduce this offset.
for (const enc of mainGroup.encounters) {
  if (enc.map !== 'MAP_ALTERING_CAVE') continue;
  const table = {};
  for (const fieldType of ['land_mons', 'water_mons', 'rock_smash_mons', 'fishing_mons']) {
    if (!enc[fieldType]) continue;
    const key = fieldType.replace('_mons', '');
    table[key] = enc[fieldType];
  }
  out.alteringCave.push(table);
}

writeFileSync(outPath, JSON.stringify(out));
console.log('[wild-encounters]', {
  maps: Object.keys(out.byMap).length,
  alteringCaveTables: out.alteringCave.length,
  rate_tables: Object.keys(out.encounter_rates).length,
  output: outPath
});
