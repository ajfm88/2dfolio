#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-pokedex-entries-table.mjs
 * ---------------------------------
 * Extracts 1:1 `gPokedexEntries[]` (struct PokedexEntry, src/data/pokemon/
 * pokedex_entries.h) as a table **indexed by National Dex NUMBER** —
 * the exact structure required by `GetPokedexHeightWeight(dexNum, data)`
 * (pokedex.c:4194: `gPokedexEntries[dexNum].height`).
 *
 * ⚠️ DISTINCT from `extract-pokedex-entries.mjs` (existing, LIVE): that one
 * outputs `pokedex-entries.json` keyed by `SPECIES_<name>` (+ FR descriptions)
 * for starter-choose-flow.ts:71. It RENAMES `NATIONAL_DEX_x → SPECIES_x`
 * (conflating the 2 numberings — incorrect for a `[dexNum]` index).
 * → we do NOT modify it (live consumer); THIS script produces the separate
 * natDex-indexed 1:1 table (decomp-data/auto convention), different purposes.
 *
 * Source of truth: src/data/pokemon/pokedex_entries.h + include/
 * constants/pokedex.h (enum NATIONAL_DEX_). 0 hardcoded values.
 *
 * SCOPE 1:1 STEP 3 part 2: NUMERIC fields (height/weight/pokemonScale
 * /pokemonOffset/trainerScale/trainerOffset) + categoryName (short FR
 * text `_("...")`). `.description = gXxxPokedexText` (long flavor text)
 * = DEFERRED to STEP 4+ (info screen, A/B) — an HONEST deferral, not a half-port
 * (the FR description already exists via pokedex-entries.json for whoever
 * needs it; here we do not reinvent it).
 *
 * Regenerate: node scripts/extract-pokedex-entries-table.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
// 1:1 mirror path of the decomp (src/data/pokemon/pokedex_entries.h → .ts).
const outPath = join(projectRoot, 'src', 'data', 'pokemon', 'pokedex_entries.ts');

function die(m) { console.error('[extract-pokedex-entries-table] FATAL:', m); process.exit(1); }

// enum { A, B=5, C, ... } auto-increment per block (1:1 C enum semantics) —
// same parser as extract-pokedex-order-tables.mjs (STEP 2a).
function parseEnums(filePath, prefix) {
  if (!existsSync(filePath)) die(`not found: ${filePath}`);
  const text = readFileSync(filePath, 'utf8');
  const out = {};
  const blockRe = /enum\s*(?:\w+\s*)?\{([\s\S]*?)\}/g;
  let bm;
  while ((bm = blockRe.exec(text)) !== null) {
    let counter = 0;
    for (let line of bm[1].split('\n')) {
      line = line.replace(/\/\/.*$/, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
      if (!line) continue;
      for (const ent of line.split(',')) {
        const e = ent.trim();
        if (!e) continue;
        const mm = e.match(/^(\w+)\s*(?:=\s*(.+))?$/);
        if (!mm) continue;
        if (mm[2] !== undefined) {
          const rhs = mm[2].trim();
          counter = /^(0x)?[0-9A-Fa-f]+$/.test(rhs)
            ? (rhs.startsWith('0x') ? parseInt(rhs, 16) : Number(rhs))
            : (out[rhs] !== undefined ? out[rhs] : counter);
        }
        if (mm[1].startsWith(prefix)) out[mm[1]] = counter;
        counter++;
      }
    }
  }
  return out;
}

const pokedexH = join(decompPath, 'include', 'constants', 'pokedex.h');
const entriesH = join(decompPath, 'src', 'data', 'pokemon', 'pokedex_entries.h');
if (!existsSync(entriesH)) die(`not found: ${entriesH}`);

const NAT = parseEnums(pokedexH, 'NATIONAL_DEX_');
const src = readFileSync(entriesH, 'utf8');

const entryRe = /\[\s*NATIONAL_DEX_(\w+)\s*\]\s*=\s*\{([\s\S]*?)\}/g;
function field(body, name) {
  const m = body.match(new RegExp(`\\.${name}\\s*=\\s*(-?(?:0x)?[0-9A-Fa-f]+)\\b`));
  if (!m) return null;
  return m[1].startsWith('0x') ? parseInt(m[1], 16) : Number(m[1]);
}
function catName(body) {
  const m = body.match(/\.categoryName\s*=\s*_\(\s*"((?:[^"\\]|\\.)*)"\s*\)/);
  return m ? m[1] : '';
}

const entries = {};
let maxIdx = 0, count = 0, mm;
while ((mm = entryRe.exec(src)) !== null) {
  const key = 'NATIONAL_DEX_' + mm[1];
  if (NAT[key] === undefined) die(`${key} not resolved (enum pokedex.h)`);
  const idx = NAT[key];
  const body = mm[2];
  const e = {
    categoryName: catName(body),
    height: field(body, 'height'),
    weight: field(body, 'weight'),
    pokemonScale: field(body, 'pokemonScale'),
    pokemonOffset: field(body, 'pokemonOffset'),
    trainerScale: field(body, 'trainerScale'),
    trainerOffset: field(body, 'trainerOffset'),
  };
  for (const f of ['height', 'weight', 'pokemonScale', 'pokemonOffset', 'trainerScale', 'trainerOffset'])
    if (e[f] === null) die(`missing field .${f} for ${key}`);
  entries[idx] = e;
  if (idx > maxIdx) maxIdx = idx;
  count++;
}
if (!count) die('0 entries parsed');

const LEN = maxIdx + 1;
const arr = [];
for (let i = 0; i < LEN; i++) {
  arr[i] = entries[i] ?? { categoryName: '', height: 0, weight: 0,
    pokemonScale: 256, pokemonOffset: 0, trainerScale: 256, trainerOffset: 0 };
}

// Deterministic audit, fail loud (known Pokémon facts 1:1).
function chk(c, m) { if (!c) die(`AUDIT FAIL: ${m}`); }
const bulba = arr[NAT['NATIONAL_DEX_BULBASAUR']];
chk(bulba.height === 7, `Bulbasaur height ${bulba.height} != 7`);   // 0.7 m
chk(bulba.weight === 69, `Bulbasaur weight ${bulba.weight} != 69`); // 6.9 kg
chk(bulba.categoryName === 'SEED', `Bulbasaur cat "${bulba.categoryName}" != SEED`);
const none = arr[NAT['NATIONAL_DEX_NONE']];
chk(none.height === 0 && none.weight === 0, 'NONE height/weight != 0');
chk(count >= 386, `count ${count} < 386`);

const banner = `// AUTO-GENERATED by scripts/extract-pokedex-entries-table.mjs — DO NOT edit.
// 1:1 decomp source: src/data/pokemon/pokedex_entries.h + include/
// constants/pokedex.h. Regenerate: node scripts/extract-pokedex-entries-table.mjs
// INDEXED BY NATIONAL DEX NUMBER (= gPokedexEntries[dexNum], 1:1 decomp;
// distinct from pokedex-entries.json, keyed by SPECIES_, which serves starter-flow).
// SCOPE: numeric fields + categoryName. \`.description\` (flavor text) =
// DEFERRED TO STAGE 4+ (info screen). LEN=${LEN}, ${count} entries.
`;
const rows = arr.map((e, i) =>
  `  /*${i}*/ { categoryName: ${JSON.stringify(e.categoryName)}, height: ${e.height}, weight: ${e.weight}, ` +
  `pokemonScale: ${e.pokemonScale}, pokemonOffset: ${e.pokemonOffset}, ` +
  `trainerScale: ${e.trainerScale}, trainerOffset: ${e.trainerOffset} }`).join(',\n');

const out = `${banner}
/** 1:1 decomp \`struct PokedexEntry\` (include/pokedex.h:21-32) WITHOUT
 *  \`description\` (text symbol deferred to STAGE 4+). height=decimetres,
 *  weight=hectograms. */
export interface PokedexEntryData {
  categoryName: string;
  height: number;
  weight: number;
  pokemonScale: number;
  pokemonOffset: number;
  trainerScale: number;
  trainerOffset: number;
}

/** 1:1 decomp \`const struct PokedexEntry gPokedexEntries[]\`
 *  (pokedex_entries.h), indexed by National Dex number. */
export const gPokedexEntries: readonly PokedexEntryData[] = [
${rows}
];
`;

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, out);

console.log('[extract-pokedex-entries-table] OK', {
  LEN, count,
  bulbasaur: { h: bulba.height, w: bulba.weight, cat: bulba.categoryName },
  deoxys: arr[NAT['NATIONAL_DEX_DEOXYS']]
    ? { h: arr[NAT['NATIONAL_DEX_DEOXYS']].height, cat: arr[NAT['NATIONAL_DEX_DEOXYS']].categoryName } : null,
  out: outPath,
});
