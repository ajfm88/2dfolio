#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-contest-effects.mjs
 * ---------------------------
 * Extracts `gContestEffects[]` (src/data/contest_moves.h:2837) 1:1 from decomp:
 * array indexed by the `CONTEST_EFFECT_*` constants (include/constants/
 * contest.h), each entry = { effectType, appeal, jam } (struct
 * ContestEffect, include/contest_effect.h:12).
 *
 * The SUMMARY screen (pokemon_summary_screen.c:2686-2709 DrawContestMoveHearts)
 * does `gContestEffects[gContestMoves[move].effect].appeal/.jam` to draw
 * the APPEAL / JAM hearts. `contest-moves.json` already gives `.effect`
 * (= CONTEST_EFFECT_*); the appeal/jam table was missing → this honest
 * deferral is now filled 1:1 (zero fake).
 *
 * Output: public/decomp/em/contest-effects.json
 *   { "CONTEST_EFFECT_HIGHLY_APPEALING": { "appeal": 40, "jam": 0 }, … }
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = resolveDecomp('src/data/contest_moves.h');
const OUT = resolve(__dirname, '../public/decomp/em/contest-effects.json');

const src = readFileSync(SRC, 'utf8');

// Isolates the block `const struct ContestEffect gContestEffects[] = { … };`
const blockMatch = src.match(/const struct ContestEffect gContestEffects\[\]\s*=\s*\{([\s\S]*?)\n\};/);
if (!blockMatch) {
  console.error('[extract-contest-effects] gContestEffects not found');
  process.exit(1);
}
const block = blockMatch[1];

// Each entry: `[CONTEST_EFFECT_X] = { .effectType = …, .appeal = N, .jam = N, }`
const out = {};
const reEntry = /\[(CONTEST_EFFECT_\w+)\]\s*=\s*\{([^}]*)\}/g;
let m;
let n = 0;
while ((m = reEntry.exec(block)) !== null) {
  const name = m[1];
  const body = m[2];
  const appealM = body.match(/\.appeal\s*=\s*(\d+)/);
  const jamM = body.match(/\.jam\s*=\s*(\d+)/);
  out[name] = {
    appeal: appealM ? parseInt(appealM[1], 10) : 0,
    jam: jamM ? parseInt(jamM[1], 10) : 0,
  };
  n++;
}

if (n === 0) {
  console.error('[extract-contest-effects] 0 entries parsed — abort');
  process.exit(1);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
console.log(`[extract-contest-effects] written ${OUT}`);
console.log(`  ${n} effects | check HIGHLY_APPEALING=${JSON.stringify(out['CONTEST_EFFECT_HIGHLY_APPEALING'])} ` +
  `AVOID_STARTLE_ONCE=${JSON.stringify(out['CONTEST_EFFECT_AVOID_STARTLE_ONCE'])}`);
