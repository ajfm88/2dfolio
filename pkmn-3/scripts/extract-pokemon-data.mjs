#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Extracts the missing Pokémon tables (= 1:1 decomp):
 *   - species-info.json     ← src/data/pokemon/species_info.h (= base stats)
 *   - moves-data.json       ← src/data/battle_moves.h (= power/accuracy/type/pp)
 *   - move-names.json       ← src/data/text/move_names.h
 *   - move-descriptions.json ← src/data/text/move_descriptions.h
 *   - level-up-learnsets.json ← src/data/pokemon/level_up_learnsets.h
 *   - egg-moves.json        ← src/data/pokemon/egg_moves.h
 *   - tmhm-learnsets.json   ← src/data/pokemon/tmhm_learnsets.h
 *   - tutor-learnsets.json  ← src/data/pokemon/tutor_learnsets.h
 *   - abilities.json     ← src/data/text/abilities.h
 *   - nature-names.json  ← src/data/text/nature_names.h
 *   - trainer-class-names.json ← src/data/text/trainer_class_names.h
 *   - item-descriptions.json   ← src/data/text/item_descriptions.h
 *   - experience-tables.json ← src/data/pokemon/experience_tables.h
 *
 * Output to `public/decomp/em/`.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outDir = join(projectRoot, 'public', 'decomp', 'em');
mkdirSync(outDir, { recursive: true });

function readDecomp(rel) {
  const p = join(decompPath, rel);
  if (!existsSync(p)) { console.warn(`SKIP missing: ${rel}`); return null; }
  return readFileSync(p, 'utf8');
}

function writeOut(name, data) {
  const p = join(outDir, name);
  writeFileSync(p, JSON.stringify(data));
  const count = Array.isArray(data) ? data.length : Object.keys(data).length;
  console.log(`✓ ${name} (${count} entries, ${(JSON.stringify(data).length / 1024).toFixed(1)} KB)`);
}

// ─── Helpers parse ──────────────────────────────────────────────────────────

/** Extracts all the _(...) strings of a C block (= auto concat). */
function extractStrings(block) {
  const re = /"((?:\\.|[^"\\])*)"/g;
  const out = [];
  let m;
  while ((m = re.exec(block)) !== null) out.push(m[1]);
  return out.join(' ').replace(/\\n|\\p|\\l/g, ' ').replace(/\s+/g, ' ').trim();
}

/** 1:1 decomp move_descriptions.h: the move descriptions are ADJACENT C
 *  string literals concatenated DIRECTLY (no separator) with an embedded
 *  `\n` = REAL line break (box description = exactly 2 lines,
 *  e.g. sPoundDescription "Pounds the foe with\n" "forelegs or tail."). The
 *  shared helper `extractStrings` flattens `\n`→space (= 1 line → screen
 *  overflow ≠ ROM): we keep `\n` HERE (targets moves, does not affect ability/item). */
function extractMoveDescription(block) {
  const re = /"((?:\\.|[^"\\])*)"/g;
  const out = [];
  let m;
  while ((m = re.exec(block)) !== null) out.push(m[1]);
  return out.join('')
    .replace(/\\n/g, '\n')   // CHAR_NEWLINE 1:1 (box line break)
    .replace(/\\[lp]/g, '\n') // \l/\p (unused here) → newline (safety)
    .trim();
}

/** Parse struct field `.name = value` (= integer or enum). */
function parseField(body, name) {
  const m = body.match(new RegExp(`\\.${name}\\s*=\\s*([^,\\n]+)`));
  return m ? m[1].trim() : null;
}

function parseInt10(s) {
  if (s == null) return 0;
  const m = s.match(/-?\d+/);
  return m ? Number(m[0]) : 0;
}

// ─── 1. species_info.h ──────────────────────────────────────────────────────

function parseSpeciesInfo() {
  const text = readDecomp('src/data/pokemon/species_info.h');
  if (!text) return {};
  // Format: `[SPECIES_XXX] = { .baseHP = N, ..., }`. Scan of MATCHED braces
  // (not a non-greedy regex `\n\}`): `[SPECIES_NONE] = {0},`
  // is single-line without `\n}` → the old regex started at SPECIES_NONE
  // and SWALLOWED the whole `[SPECIES_BULBASAUR] = {...}` block up to the 1st
  // `\n}` (= end of Bulbasaur) → SPECIES_NONE took Bulbasaur's stats AND
  // SPECIES_BULBASAUR (species #1) was DROPPED. Kept 1:1 by
  // audit:species-stats / audit:species-abilities (which now FAIL if a real
  // species is missing, no more silent skip).
  const re = /\[(SPECIES_\w+)\]\s*=\s*\{/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const speciesId = m[1];
    let depth = 1, i = re.lastIndex;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') depth--;
    }
    const body = text.slice(re.lastIndex, i - 1);
    re.lastIndex = i; // resume AFTER this block's closing brace
    // Skip if just `{0}` (= SPECIES_NONE).
    if (!body.includes('.base')) {
      out[speciesId] = { stats: { hp: 0, atk: 0, def: 0, spe: 0, spa: 0, spd: 0 } };
      continue;
    }
    const types = body.match(/\.types\s*=\s*\{\s*(\w+)\s*,\s*(\w+)\s*\}/);
    const abilities = body.match(/\.abilities\s*=\s*\{\s*(\w+)\s*,\s*(\w+)\s*\}/);
    const eggGroups = body.match(/\.eggGroups\s*=\s*\{\s*(\w+)\s*,\s*(\w+)\s*,?\s*\}/);
    out[speciesId] = {
      stats: {
        hp:  parseInt10(parseField(body, 'baseHP')),
        atk: parseInt10(parseField(body, 'baseAttack')),
        def: parseInt10(parseField(body, 'baseDefense')),
        spe: parseInt10(parseField(body, 'baseSpeed')),
        spa: parseInt10(parseField(body, 'baseSpAttack')),
        spd: parseInt10(parseField(body, 'baseSpDefense')),
      },
      types: types ? [types[1], types[2]] : ['TYPE_NORMAL', 'TYPE_NORMAL'],
      abilities: abilities ? [abilities[1], abilities[2]] : ['ABILITY_NONE', 'ABILITY_NONE'],
      eggGroups: eggGroups ? [eggGroups[1], eggGroups[2]] : ['EGG_GROUP_UNDISCOVERED', 'EGG_GROUP_UNDISCOVERED'],
      catchRate:    parseInt10(parseField(body, 'catchRate')),
      expYield:     parseInt10(parseField(body, 'expYield')),
      genderRatio:  parseField(body, 'genderRatio') ?? 'MON_MALE',
      eggCycles:    parseInt10(parseField(body, 'eggCycles')),
      // 1:1 #define STANDARD_FRIENDSHIP 70 (constants/pokemon.h): all species
      // Emerald use this macro (except SPECIES_NONE=0). parseInt10 does not resolve
      // the macro -> we map it explicitly, otherwise a literal numeric value.
      friendship:   (parseField(body, 'friendship') === 'STANDARD_FRIENDSHIP') ? 70 : parseInt10(parseField(body, 'friendship')),
      growthRate:   parseField(body, 'growthRate') ?? 'GROWTH_MEDIUM_FAST',
      itemCommon:   parseField(body, 'itemCommon') ?? 'ITEM_NONE',
      itemRare:     parseField(body, 'itemRare') ?? 'ITEM_NONE',
      bodyColor:    parseField(body, 'bodyColor') ?? 'BODY_COLOR_BLACK',
      safariFlee:   parseInt10(parseField(body, 'safariZoneFleeRate')),
      // 1:1 decomp `gSpeciesInfo[].noFlip` — used by IsMonSpriteNotFlipped
      // (pokemon.c:6553); the summary CreateMonSprite (:3986) does
      // `hFlip = !noFlip` (default FALSE → flip; 18 species noFlip=TRUE).
      noFlip:       (parseField(body, 'noFlip') ?? 'FALSE').trim() === 'TRUE',
      evYield: {
        hp:  parseInt10(parseField(body, 'evYield_HP')),
        atk: parseInt10(parseField(body, 'evYield_Attack')),
        def: parseInt10(parseField(body, 'evYield_Defense')),
        spe: parseInt10(parseField(body, 'evYield_Speed')),
        spa: parseInt10(parseField(body, 'evYield_SpAttack')),
        spd: parseInt10(parseField(body, 'evYield_SpDefense')),
      },
    };
  }
  return out;
}

// ─── 2. battle_moves.h ──────────────────────────────────────────────────────

function parseBattleMoves() {
  const text = readDecomp('src/data/battle_moves.h');
  if (!text) return {};
  const re = /\[(MOVE_\w+)\]\s*=\s*\{([\s\S]*?)\n\s*\}/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const moveId = m[1];
    const body = m[2];
    out[moveId] = {
      effect:    parseField(body, 'effect') ?? 'EFFECT_HIT',
      power:     parseInt10(parseField(body, 'power')),
      type:      parseField(body, 'type') ?? 'TYPE_NORMAL',
      accuracy:  parseInt10(parseField(body, 'accuracy')),
      pp:        parseInt10(parseField(body, 'pp')),
      secondaryEffectChance: parseInt10(parseField(body, 'secondaryEffectChance')),
      target:    parseField(body, 'target') ?? 'MOVE_TARGET_SELECTED',
      priority:  parseInt10(parseField(body, 'priority')),
      flags:     parseField(body, 'flags') ?? '0',
    };
  }
  return out;
}

// ─── 3. text/move_names.h ───────────────────────────────────────────────────

function parseMoveNames() {
  const text = readDecomp('src/data/text/move_names.h');
  if (!text) return {};
  const re = /\[(MOVE_\w+)\]\s*=\s*_\("([^"]*)"\)/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) out[m[1]] = m[2];
  return out;
}

// ─── 4. text/move_descriptions.h ────────────────────────────────────────────

function parseMoveDescriptions() {
  const text = readDecomp('src/data/text/move_descriptions.h');
  if (!text) return {};
  // Format: `static const u8 sXxxDescription[] = _("text");` then array
  // gMoveDescriptionPointers[] = { [MOVE_X - 1] = sXxxDescription, ... }.
  const reDesc = /static\s+const\s+u8\s+(s\w+Description)\[\]\s*=\s*_\(\s*([\s\S]*?)\s*\);/g;
  const descs = {};
  let m;
  while ((m = reDesc.exec(text)) !== null) descs[m[1]] = extractMoveDescription(m[2]);
  // Map move → description via pointer table.
  const reMap = /\[(MOVE_\w+)\s*-\s*1\]\s*=\s*(s\w+Description)/g;
  const out = {};
  while ((m = reMap.exec(text)) !== null) out[m[1]] = descs[m[2]] ?? '';
  return out;
}

// ─── 5. level_up_learnsets.h ────────────────────────────────────────────────

function parseLevelUpLearnsets() {
  const text = readDecomp('src/data/pokemon/level_up_learnsets.h');
  if (!text) return {};
  // Per-species: `static const u16 sXxxLevelUpLearnset[] = { LEVEL_UP_MOVE(1, MOVE_X), ... };`
  const reSet = /static\s+const\s+u16\s+s(\w+)LevelUpLearnset\[\]\s*=\s*\{([\s\S]*?)\}/g;
  const out = {};
  let m;
  while ((m = reSet.exec(text)) !== null) {
    const speciesPart = m[1];  // e.g. "Bulbasaur"
    const body = m[2];
    const reMove = /LEVEL_UP_MOVE\s*\(\s*(\d+)\s*,\s*(MOVE_\w+)\s*\)/g;
    const moves = [];
    let mm;
    while ((mm = reMove.exec(body)) !== null) {
      moves.push({ level: Number(mm[1]), move: mm[2] });
    }
    // Resolve speciesPart → SPECIES_XXX (= uppercase). e.g. "Bulbasaur" → "SPECIES_BULBASAUR".
    const speciesId = 'SPECIES_' + speciesPart.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase();
    out[speciesId] = moves;
  }
  return out;
}

// ─── 6. egg_moves.h ─────────────────────────────────────────────────────────

function parseEggMoves() {
  const text = readDecomp('src/data/pokemon/egg_moves.h');
  if (!text) return {};
  // Real format: `egg_moves(BULBASAUR, MOVE_X, MOVE_Y, ...)` where BULBASAUR is
  // bare (= macro concat with SPECIES_##species).
  const re = /egg_moves\s*\(\s*([A-Z_0-9]+)\s*,\s*([\s\S]*?)\s*\)/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const species = 'SPECIES_' + m[1];
    const moves = (m[2].match(/MOVE_\w+/g)) ?? [];
    out[species] = moves;
  }
  return out;
}

// ─── 7. tmhm_learnsets.h ────────────────────────────────────────────────────

function parseTmhmLearnsets() {
  const text = readDecomp('src/data/pokemon/tmhm_learnsets.h');
  if (!text) return {};
  // Real format: `[SPECIES_XXX] = { .learnset = { .TOXIC = TRUE, .BULLET_SEED = TRUE, ... } }`.
  // Boolean fields = TM/HM names. TRUE = the species can learn this TM/HM.
  const re = /\[(SPECIES_\w+)\]\s*=\s*\{\s*\.learnset\s*=\s*\{([\s\S]*?)\}\s*\}/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const tms = [];
    const reField = /\.([A-Z_][A-Z0-9_]*)\s*=\s*TRUE/g;
    let mm;
    while ((mm = reField.exec(m[2])) !== null) tms.push(mm[1]);
    out[m[1]] = tms;
  }
  return out;
}

// ─── 8. tutor_learnsets.h ───────────────────────────────────────────────────

function parseTutorLearnsets() {
  const text = readDecomp('src/data/pokemon/tutor_learnsets.h');
  if (!text) return {};
  // Real format: `[SPECIES_X] = (TUTOR(MOVE_A) | TUTOR(MOVE_B) | ... )`
  // Inside `static const u32 sTutorLearnsets[]`. Each species → bitmask of
  // possible tutor moves.
  const re = /\[(SPECIES_\w+)\]\s*=\s*\(([\s\S]*?)\)\s*,/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const tutors = [];
    const reTutor = /TUTOR\s*\(\s*(MOVE_\w+)\s*\)/g;
    let mm;
    while ((mm = reTutor.exec(m[2])) !== null) tutors.push(mm[1]);
    out[m[1]] = tutors;
  }
  return out;
}

// ─── 9. text/abilities.h ────────────────────────────────────────────────────

function parseAbilities() {
  const text = readDecomp('src/data/text/abilities.h');
  if (!text) return {};
  // Format: `static const u8 sXxxDescription[] = _("...");` then pointer table
  // gAbilityNames[] and gAbilityDescriptionPointers[].
  // Names : src/data/text/abilities.h has names too OR src/data/abilities.h.
  const out = {};
  // Parse descriptions.
  const reDesc = /static\s+const\s+u8\s+s(\w+)Description\[\]\s*=\s*_\("([^"]*)"\)/g;
  const descs = {};
  let m;
  while ((m = reDesc.exec(text)) !== null) descs[m[1]] = m[2];
  // Pointer table.
  const reMap = /\[(ABILITY_\w+)\]\s*=\s*s(\w+)Description/g;
  while ((m = reMap.exec(text)) !== null) {
    out[m[1]] = { description: descs[m[2]] ?? '' };
  }
  return out;
}

// ─── 10. text/abilities (names = ability_names.h or text/abilities.h section) ─

function parseAbilityNames() {
  // Decomp: names in `src/data/text/abilities.h` or `gAbilityNames[]`.
  // Try multiple sources.
  const text = readDecomp('src/data/text/abilities.h');
  if (!text) return {};
  // Names format: `[ABILITY_XXX] = _("Name")`.
  const re = /\[(ABILITY_\w+)\]\s*=\s*_\("([^"]*)"\)/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) out[m[1]] = m[2];
  return out;
}

// ─── 11. text/nature_names.h ────────────────────────────────────────────────

function parseNatureNames() {
  const text = readDecomp('src/data/text/nature_names.h');
  if (!text) return {};
  // Format: `static const u8 sXxxNatureName[] = _("...");` then pointer table
  // `[NATURE_XXX] = sXxxNatureName`.
  const reNames = /static\s+const\s+u8\s+s(\w+)NatureName\[\]\s*=\s*_\("([^"]*)"\)/g;
  const names = {};
  let m;
  while ((m = reNames.exec(text)) !== null) names[m[1]] = m[2];
  const reMap = /\[(NATURE_\w+)\]\s*=\s*s(\w+)NatureName/g;
  const out = {};
  while ((m = reMap.exec(text)) !== null) out[m[1]] = names[m[2]] ?? '';
  return out;
}

// ─── 12. text/trainer_class_names.h ─────────────────────────────────────────

function parseTrainerClassNames() {
  const text = readDecomp('src/data/text/trainer_class_names.h');
  if (!text) return {};
  const re = /\[(TRAINER_CLASS_\w+)\]\s*=\s*_\("([^"]*)"\)/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) out[m[1]] = m[2];
  return out;
}

// ─── 13. text/item_descriptions.h ───────────────────────────────────────────

function parseItemDescriptions() {
  const text = readDecomp('src/data/text/item_descriptions.h');
  if (!text) return {};
  // Format: `static const u8 sXxxDesc[] = _("...");` + pointers via items.h.
  // Simpler: extract all the desc + map via name.
  const reDesc = /static\s+const\s+u8\s+s(\w+)Desc\[\]\s*=\s*_\(([\s\S]*?)\);/g;
  const out = {};
  let m;
  while ((m = reDesc.exec(text)) !== null) {
    out[m[1]] = extractStrings(m[2]);
  }
  return out;
}

// ─── 14. experience_tables.h ────────────────────────────────────────────────

function parseExperienceTables() {
  // 1:1 decomp `gExperienceTables` (src/data/pokemon/experience_tables.h).
  // The decomp writes LITERALLY `0, // 0` and `1, // 1` for ALL 6
  // blocks (the EXP_* macros do not give 0/1 cleanly at low n: e.g.
  // EXP_MEDIUM_SLOW(1) = -54, EXP_FAST(1) = 0), then applies the macro
  // for n=2..100. (Old bug: recomputing the macro at n=1 → FAST/MEDIUM_SLOW/
  // FLUCTUATING gave 0 instead of the literal 1; + `n<=35` instead of the
  // macro's `n<=36`; + `Math.max(0,)` absent from the decomp.)
  // Kept 1:1 by npm run audit:experience-tables.
  const MAX_LEVEL = 100;
  const cube = (n) => n * n * n;
  const sq = (n) => n * n;

  // arr[0]=0, arr[1]=1 literals (1:1 decomp), macro for n>=2.
  const fmt = (fn) => {
    const arr = [0, 1];
    for (let n = 2; n <= MAX_LEVEL; n++) arr.push(fn(n));
    return arr;
  };

  return {
    GROWTH_MEDIUM_FAST: fmt((n) => cube(n)),
    GROWTH_FAST:        fmt((n) => Math.floor(4 * cube(n) / 5)),
    GROWTH_SLOW:        fmt((n) => Math.floor(5 * cube(n) / 4)),
    // EXP_MEDIUM_SLOW: no clamp in the decomp (positive for n>=2).
    GROWTH_MEDIUM_SLOW: fmt((n) => Math.floor(6 * cube(n) / 5) - 15 * sq(n) + 100 * n - 140),
    GROWTH_ERRATIC: fmt((n) => {
      if (n <= 50) return Math.floor((100 - n) * cube(n) / 50);
      if (n <= 68) return Math.floor((150 - n) * cube(n) / 100);
      if (n <= 98) return Math.floor((Math.floor((1911 - 10 * n) / 3)) * cube(n) / 500);
      return Math.floor((160 - n) * cube(n) / 100);
    }),
    GROWTH_FLUCTUATING: fmt((n) => {
      if (n <= 15) return Math.floor(cube(n) * (Math.floor((n + 1) / 3) + 24) / 50);
      if (n <= 36) return Math.floor(cube(n) * (n + 14) / 50); // 1:1 decomp: n<=36
      return Math.floor(cube(n) * (Math.floor(n / 2) + 32) / 50);
    }),
  };
}

// ─── 15. trainers.h ────────────────────────────────────────────────────────

function parseTrainers() {
  const text = readDecomp('src/data/trainers.h');
  if (!text) return {};
  // Format: `[TRAINER_XXX] = { .partyFlags = N, .trainerClass = X, ..., }`
  const re = /\[(TRAINER_\w+)\]\s*=\s*\{([\s\S]*?)\n\s*\},/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const id = m[1];
    const body = m[2];
    const nameMatch = body.match(/\.trainerName\s*=\s*_\("([^"]*)"\)/);
    const itemsMatch = body.match(/\.items\s*=\s*\{([^}]*)\}/);
    const items = itemsMatch
      ? (itemsMatch[1].match(/ITEM_\w+/g) ?? [])
      : [];
    out[id] = {
      partyFlags:    parseField(body, 'partyFlags') ?? '0',
      trainerClass:  parseField(body, 'trainerClass') ?? 'TRAINER_CLASS_PKMN_TRAINER_1',
      encounterMusic: parseField(body, 'encounterMusic_gender') ?? 'TRAINER_ENCOUNTER_MUSIC_MALE',
      trainerPic:    parseField(body, 'trainerPic') ?? 'TRAINER_PIC_HIKER',
      trainerName:   nameMatch?.[1] ?? '',
      items,
      doubleBattle:  /\.doubleBattle\s*=\s*TRUE/.test(body),
      aiFlags:       parseField(body, 'aiFlags') ?? '0',
      partySize:     parseInt10(parseField(body, 'partySize')),
    };
  }
  return out;
}

// ─── 16. contest_moves.h ───────────────────────────────────────────────────

function parseContestMoves() {
  const text = readDecomp('src/data/contest_moves.h');
  if (!text) return {};
  // Brace-balanced (1 level for `.comboMoves = {…}`). The old
  // `\{([\s\S]*?)\n\s*\}` broke on `[MOVE_NONE] = {0},` (no \n before
  // `}`): it merged MOVE_NONE + MOVE_POUND → POUND data under the MOVE_NONE
  // key and the MOVE_POUND key lost (off-by-one across the WHOLE contest).
  const re = /\[(MOVE_\w+)\]\s*=\s*\{((?:[^{}]|\{[^}]*\})*)\}/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const moveId = m[1];
    const body = m[2];
    const comboMatch = body.match(/\.comboMoves\s*=\s*\{([^}]*)\}/);
    const comboMoves = comboMatch
      ? (comboMatch[1].match(/COMBO_STARTER_\w+/g) ?? [])
      : [];
    out[moveId] = {
      effect:           parseField(body, 'effect') ?? 'CONTEST_EFFECT_HIGHLY_APPEALING',
      contestCategory:  parseField(body, 'contestCategory') ?? 'CONTEST_CATEGORY_COOL',
      comboStarterId:   parseField(body, 'comboStarterId') ?? '0',
      comboMoves,
    };
  }
  return out;
}

// ─── 17. evolution.h ──────────────────────────────────────────────────────

function parseEvolutions() {
  const text = readDecomp('src/data/pokemon/evolution.h');
  if (!text) return {};
  // 1:1 decomp `gEvolutionTable[NUM_SPECIES][EVOS_PER_MON]`. Species entries
  // span several lines (e.g. SPECIES_EEVEE = 5 evolutions over 5 lines). The param
  // may be numeric (EVO_LEVEL/BEAUTY), 0 (EVO_FRIENDSHIP*/EVO_TRADE)
  // OR an ITEM_* constant (EVO_ITEM/EVO_TRADE_ITEM) → to be resolved to an id.
  // (old bug: param regex `\d+` only → all EVO_ITEM dropped =
  //  Eevee + all stone evolutions did not evolve in game.)
  const itemsH = readDecomp('include/constants/items.h') || '';
  const itemId = {};
  for (const im of itemsH.matchAll(/^#define\s+(ITEM_[A-Z0-9_]+)\s+(\d+)\s*$/gm)) {
    itemId[im[1]] = Number(im[2]);
  }
  const tblM = text.match(/gEvolutionTable\s*\[[^\]]*\]\s*\[[^\]]*\]\s*=\s*\{([\s\S]*)\}\s*;/);
  const body = tblM ? tblM[1] : text;
  const out = {};
  const re = /\[(SPECIES_\w+)\]\s*=\s*\{/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const speciesId = m[1];
    // Scan of matched braces to isolate the species block (multi-line).
    let depth = 1, i = re.lastIndex;
    for (; i < body.length && depth > 0; i++) {
      if (body[i] === '{') depth++;
      else if (body[i] === '}') depth--;
    }
    const inner = body.slice(re.lastIndex, i - 1);
    const evos = [];
    for (const em of inner.matchAll(/\{\s*(EVO_\w+)\s*,\s*([A-Za-z0-9_]+)\s*,\s*(SPECIES_\w+)\s*\}/g)) {
      const method = em[1];
      if (method === 'EVO_NONE') continue;
      const p = em[2];
      let param;
      if (/^0x[\da-fA-F]+$/.test(p)) param = parseInt(p, 16);
      else if (/^\d+$/.test(p)) param = parseInt(p, 10);
      else if (p in itemId) param = itemId[p];
      else param = 0;
      evos.push({ method, param, target: em[3] });
    }
    if (evos.length > 0) out[speciesId] = evos;
  }
  return out;
}

// ─── 18. item_effects.h ─────────────────────────────────────────────────────

function parseItemEffects() {
  const text = readDecomp('src/data/pokemon/item_effects.h');
  if (!text) return {};
  // Format: `const u8 gItemEffect_XXX[N] = { [idx] = VALUE, ... }`.
  // Captures the list of set fields + the size.
  const re = /const\s+u8\s+gItemEffect_(\w+)\[(\d+)\]\s*=\s*\{([\s\S]*?)\}/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const itemName = m[1];
    const size = Number(m[2]);
    const body = m[3];
    const reField = /\[(\d+)\]\s*=\s*([A-Z][A-Z0-9_]*|\d+)/g;
    const fields = {};
    let mm;
    while ((mm = reField.exec(body)) !== null) {
      fields[mm[1]] = mm[2];
    }
    out['ITEM_' + itemName.toUpperCase()] = { size, fields };
  }
  return out;
}

// ─── 19. pokedex_orders.h ──────────────────────────────────────────────────

function parsePokedexOrders() {
  const text = readDecomp('src/data/pokemon/pokedex_orders.h');
  if (!text) return {};
  // Several arrays: Alphabetical, Weight, Height, NationalDexNumberToHoenn, etc.
  const re = /const\s+u16\s+gPokedexOrder_(\w+)\[\]\s*=\s*\{([\s\S]*?)\};/g;
  const out = {};
  let m;
  while ((m = re.exec(text)) !== null) {
    const orderName = m[1];
    const body = m[2];
    const dexNums = (body.match(/NATIONAL_DEX_\w+/g) ?? []);
    out[orderName] = dexNums;
  }
  return out;
}

// ─── 20. trainer_class_lookups.h ───────────────────────────────────────────

function parseTrainerClassLookups() {
  const text = readDecomp('src/data/pokemon/trainer_class_lookups.h');
  if (!text) return {};
  // Several tables: gFacilityClassToPicIndex, gFacilityClassToTrainerClass, etc.
  const out = {};
  // gFacilityClassToPicIndex[]
  const rePic = /\[(FACILITY_CLASS_\w+)\]\s*=\s*(TRAINER_PIC_\w+)/g;
  let m;
  out.facilityClassToPic = {};
  while ((m = rePic.exec(text)) !== null) out.facilityClassToPic[m[1]] = m[2];
  // gFacilityClassToTrainerClass[]
  const reClass = /\[(FACILITY_CLASS_\w+)\]\s*=\s*(TRAINER_CLASS_\w+)/g;
  out.facilityClassToTrainerClass = {};
  while ((m = reClass.exec(text)) !== null) out.facilityClassToTrainerClass[m[1]] = m[2];
  return out;
}

// ─── 21. battle_main.c gTypeEffectiveness ──────────────────────────────────

function parseTypeChart() {
  const text = readDecomp('src/battle_main.c');
  if (!text) return [];
  // Format: `const u8 gTypeEffectiveness[336] = { TYPE_X, TYPE_Y, TYPE_MUL_Z, ... }`.
  const m = text.match(/const\s+u8\s+gTypeEffectiveness\[\d+\]\s*=\s*\{([\s\S]*?)\};/);
  if (!m) return [];
  const body = m[1];
  // Each entry = 3 tokens: attackerType, defenderType, multiplier.
  // TYPE_FORESIGHT (= sentinel 0xFE) marks beginning of foresight section.
  // TYPE_ENDTABLE (= sentinel 0xFF) marks end.
  const tokens = body.split(/[,\n]/).map(s => s.trim()).filter(s => s.startsWith('TYPE_'));
  const out = [];
  for (let i = 0; i + 2 < tokens.length; i += 3) {
    const att = tokens[i];
    const def = tokens[i + 1];
    const mul = tokens[i + 2];
    if (att === 'TYPE_FORESIGHT' || att === 'TYPE_ENDTABLE') break;
    out.push([att, def, mul]);
  }
  return out;
}

// ─── Run all extractions ────────────────────────────────────────────────────

console.log('Extracting Pokémon data tables from decomp...');
console.log(`Source: ${decompPath}`);
console.log(`Output: ${outDir}`);
console.log('');

writeOut('species-info.json',         parseSpeciesInfo());
writeOut('moves-data.json',           parseBattleMoves());
writeOut('move-names.json',           parseMoveNames());
writeOut('move-descriptions.json', parseMoveDescriptions());
writeOut('level-up-learnsets.json',   parseLevelUpLearnsets());
writeOut('egg-moves.json',            parseEggMoves());
writeOut('tmhm-learnsets.json',       parseTmhmLearnsets());
writeOut('tutor-learnsets.json',      parseTutorLearnsets());
writeOut('abilities.json',         parseAbilities());
writeOut('ability-names.json',        parseAbilityNames());
writeOut('nature-names.json',         parseNatureNames());
writeOut('trainer-class-names.json',    parseTrainerClassNames());
writeOut('item-descriptions.json', parseItemDescriptions());
writeOut('experience-tables.json',    parseExperienceTables());

writeOut('trainers.json',             parseTrainers());
writeOut('contest-moves.json',        parseContestMoves());
writeOut('evolutions.json',           parseEvolutions());
writeOut('item-effects.json',         parseItemEffects());
writeOut('pokedex-orders.json',       parsePokedexOrders());
writeOut('trainer-class-lookups.json', parseTrainerClassLookups());
writeOut('type-chart.json',           parseTypeChart());

console.log('');
console.log('Done.');
