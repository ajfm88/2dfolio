#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-contest-effect-descriptions.mjs
 * ---------------------------------------
 * Extracts 1:1 `gContestEffectDescriptionPointers[]` (the descriptions
 * of CONTEST EFFECTS shown on the CONTEST MOVES page of the summary).
 *
 * Decomp `PrintMoveDetails` (pokemon_summary_screen.c:3661-3684):
 *   - BATTLE_MOVES page → gMoveDescriptionPointers[move-1]   (battle)
 *   - OTHERWISE (CONTEST page) → gContestEffectDescriptionPointers[
 *                              gContestMoves[move].effect]    (contest)
 * → the contest page shows the description of the CONTEST EFFECT, NOT the
 *   battle description (bug A/B: we showed getMoveDescription).
 *
 * Sources of truth (decomp):
 *   - src/data/contest_text_tables.h:220 `gContestEffectDescription
 *     Pointers[] = { [CONTEST_EFFECT_X] = gText_Y, ... }`
 *   - data/text/contest_strings.inc: `gText_Y::` + `.string "..."`
 *     segments (direct 1:1 concat; `\n` = REAL line break = 2-line box,
 *     like move_descriptions; `$` = EOS to remove).
 *
 * Output: public/decomp/em/contest-effect-descriptions.json
 *   { "CONTEST_EFFECT_HIGHLY_APPEALING": "A highly appealing move.", ... }
 *   (keyed CONTEST_EFFECT_* = same key as
 *   contest-effects.json / getContestMove(move).effect → direct wiring).
 *
 * 0 hardcode. Regenerate: node scripts/extract-contest-effect-descriptions.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const decomp = resolveDecomp('');
const INC = resolve(decomp, 'data/text/contest_strings.inc');
const TBL = resolve(decomp, 'src/data/contest_text_tables.h');
const OUT = resolve(__dirname, '../public/decomp/em/contest-effect-descriptions.json');

function die(m) { console.error('[extract-contest-effect-descriptions] FATAL:', m); process.exit(1); }

// 1) FR strings: `gLabel::` then 1+ lines `.string "..."` up to the next
//    label. DIRECT concat (1:1 adjacent .string), `\n`/`\l`/`\p` → real
//    line break (2-line box), `$` EOS removed. (= same 1:1 rule as
//    extract-pokemon-data.mjs extractMoveDescription.)
const incText = readFileSync(INC, 'utf8');
const strByLabel = {};
{
  const lines = incText.split('\n');
  let cur = null, parts = [];
  const flush = () => {
    if (cur) {
      strByLabel[cur] = parts.join('')
        .replace(/\$$/, '')
        .replace(/\\n/g, '\n')
        .replace(/\\[lp]/g, '\n')
        .trim();
    }
    cur = null; parts = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    const lbl = line.match(/^(\w+)::/);
    if (lbl) { flush(); cur = lbl[1]; continue; }
    const sm = line.match(/^\.string\s+"((?:\\.|[^"\\])*)"/);
    if (sm && cur) parts.push(sm[1]);
  }
  flush();
}
if (!Object.keys(strByLabel).length) die(`0 strings parsed in ${INC}`);

// 2) Table `[CONTEST_EFFECT_X] = gText_Y`
const tbl = readFileSync(TBL, 'utf8');
const blk = tbl.match(/gContestEffectDescriptionPointers\[\]\s*=\s*\{([\s\S]*?)\n\};/);
if (!blk) die('gContestEffectDescriptionPointers not found');
const reMap = /\[\s*(CONTEST_EFFECT_\w+)\s*\]\s*=\s*(\w+)/g;
const out = {};
let m, n = 0, missing = [];
while ((m = reMap.exec(blk[1])) !== null) {
  const effect = m[1], label = m[2];
  if (strByLabel[label] === undefined) { missing.push(`${effect}→${label}`); continue; }
  out[effect] = strByLabel[label];
  n++;
}
if (n === 0) die('0 effect→text mappings');
if (missing.length) die(`FR labels not found: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}`);

// Deterministic fail-loud audit (known facts 1:1 contest_strings.inc:3-5)
const HA = out['CONTEST_EFFECT_HIGHLY_APPEALING'];
if (!HA || HA.split('\n').length !== 1) die(`HIGHLY_APPEALING expected 1 line, got [${HA}]`);
if (HA !== 'A highly appealing move.')
  die(`HIGHLY_APPEALING text ≠ 1:1 decomp: [${HA}]`);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
console.log('[extract-contest-effect-descriptions] OK', {
  effets: n, labels: Object.keys(strByLabel).length,
  HIGHLY_APPEALING: JSON.stringify(HA),
  out: OUT,
});
