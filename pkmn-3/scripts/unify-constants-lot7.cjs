#!/usr/bin/env node
// unify-constants-lot7.cjs — dissolves the `export const` of the catch-all
// engine/battle/constants.ts into the mirror headers include/*.
// - DUP-SAME (already in include/, same value) → re-export from include.
// - ABSENT with a known section header → APPEND to the mirror header (section
//   delimited by the complements-section header below) + re-export.
// - Section without a mapped header / functions / macros → stay in place.
// Idempotent-ish: run ONLY ONCE (check git diff afterwards).
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const SRC = path.join(root, 'src/engine/battle/constants.ts');

// decomp header (as cited in the section comments) → include file
const HDR = {
  'battle.h': 'include/battle.ts',
  'constants/battle.h': 'include/constants/battle.ts',
  'battle_script_commands.h': 'include/battle_script_commands.ts',
  'battle_string_ids.h': 'include/constants/battle_string_ids.ts',
  'pokemon.h': 'include/constants/pokemon.ts', // sections "(pokemon.h:...)" = in fact constants/pokemon.h (TYPE_*, stats)
  'constants/pokemon.h': 'include/constants/pokemon.ts',
  'abilities.h': 'include/constants/abilities.ts',
  'constants/hold_effects.h': 'include/constants/hold_effects.ts',
  'hold_effects.h': 'include/constants/hold_effects.ts',
  'battle_move_effects.h': 'include/constants/battle_move_effects.ts',
  'constants/global.h': 'include/constants/global.ts',
  'global.h': 'include/constants/global.ts',
  'battle_pyramid.h': 'include/constants/battle_pyramid.ts',
  'moves.h': 'include/constants/moves.ts',
  'constants/moves.h': 'include/constants/moves.ts',
  'species.h': 'include/constants/species.ts',
  'constants/species.h': 'include/constants/species.ts',
};

const src = fs.readFileSync(SRC, 'utf8');
const lines = src.split('\n');

// 1. Existing include/ index (name → relative file)
const incIndex = new Map();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.ts')) {
      const txt = fs.readFileSync(p, 'utf8');
      const re = /export (?:const|function) ([A-Za-z0-9_]+)/g;
      let m;
      while ((m = re.exec(txt))) if (!incIndex.has(m[1])) incIndex.set(m[1], path.relative(root, p).replace(/\\/g, '/'));
    }
  }
})(path.join(root, 'include'));

// 2. Line-by-line walk: sections + const (with their attached doc/comment)
let curHdr = null;
const keep = [];          // lines left in constants.ts
const moves = new Map();  // include file → [{name, block}]
const reexports = [];     // {name, from}
let i = 0;
const constStart = /^export const ([A-Za-z0-9_]+)\s*=/;
function sectionHeader(line) {
  const m = line.match(/\(([a-z0-9_/]+\.h)[:)]/i);
  return m ? m[1] : null;
}
while (i < lines.length) {
  const line = lines[i];
  if (/^\/\/ ───/.test(line)) { curHdr = sectionHeader(line); keep.push(line); i++; continue; }
  const cm = line.match(constStart);
  if (!cm) { keep.push(line); i++; continue; }
  const name = cm[1];
  // full block of the const (up to the final ';') + doc /** */ or // just above
  let start = i, end = i;
  while (!/;\s*(\/\/.*)?$/.test(lines[end]) && end < lines.length - 1) end++;
  let docStart = start;
  for (let j = keep.length - 1; j >= 0; j--) {
    const k = keep[j];
    if (/^\s*(\/\/[^─]|\/\*\*|\s*\*)/.test(k) && !/^\/\/ ───/.test(k)) { docStart = j; }
    else break;
  }
  const doc = keep.splice(docStart === start ? keep.length : docStart);
  const block = doc.concat(lines.slice(start, end + 1)).join('\n');
  i = end + 1;

  const incFile = incIndex.get(name);
  if (incFile) {
    reexports.push({ name, from: incFile });          // DUP-SAME (0 DUP-DIFF verified by the oracle)
  } else if (curHdr && HDR[curHdr]) {
    const dest = HDR[curHdr];
    if (!moves.has(dest)) moves.set(dest, []);
    moves.get(dest).push({ name, block });
    reexports.push({ name, from: dest.replace(/\.ts$/, '') });
  } else {
    keep.push(...doc, ...lines.slice(start, end + 1)); // no safe destination → stays
  }
}

// 3. Appends to the mirror headers
for (const [dest, items] of moves) {
  const p = path.join(root, dest);
  let txt = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : `// ${dest} — 1:1 mirror of the decomp (created in unification batch 7)\n`;
  txt = txt.replace(/^\/\/ AUTO-GENERATED[^\n]*\n\/\/ Do not edit[^\n]*\n/m,
    (s) => s.replace('AUTO-GENERATED', 'EX-AUTO-GENERATED (generator gone — completed by hand)').replace('Do not edit manually — re-run `npm run extract:decomp-all` to refresh.', 'Manual additions allowed (no script has regenerated include/ since April 2026).'));
  txt += `\n// ─── Additions (unification batch 7, 2026-07-10) — #define ${dest.includes('constants/') ? 'constants/' : ''}that the old extractor skipped (1<<N/composites), moved in from engine/battle/constants.ts ───\n`;
  for (const { block } of items) txt += block + '\n';
  fs.writeFileSync(p, txt);
  console.log(`+${items.length} → ${dest}`);
}

// 4. New constants.ts: re-exports + residue
const header = `/**
 * engine/battle/constants.ts — BEING DISSOLVED (unification batch 7).
 * The decomp header constants live in include/* (single source);
 * this file now only RE-EXPORTS them for its ~30 historical importers.
 * Future batch: re-route the importers and delete this file.
 * Legitimate residue at the bottom: functions/macros + constants with no decomp header.
 */
`;
const byFile = new Map();
for (const { name, from } of reexports) {
  const key = from.replace(/^include\//, '../../../include/').replace(/\.ts$/, '');
  if (!byFile.has(key)) byFile.set(key, []);
  byFile.get(key).push(name);
}
let out = header;
for (const [from, names] of byFile) {
  out += `export {\n  ${names.join(',\n  ')},\n} from '${from}';\n`;
}
out += '\n' + keep.join('\n');
fs.writeFileSync(SRC, out);
console.log(`constants.ts rewritten: ${reexports.length} re-exports (${byFile.size} sources), residue ${keep.length} lines`);
