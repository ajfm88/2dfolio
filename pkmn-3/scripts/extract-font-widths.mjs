#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-font-widths.mjs
 * ------------------------
 * Parse `gFont*LatinGlyphWidths[]` from `decomps/pokeemeraude/src/fonts.c`
 * → `public/decomp/em/ui/font-widths.json` = { fontName: number[256], ... }.
 *
 * Why: `bitmap-font.ts` computed the glyph width by scanning the
 * opaque pixels of the PNG (max-x of the last non-transparent pixel). That is CORRECT
 * for the visual width, but **different** from the cursor advance of the
 * decomp. Pokemon uses a FIXED table per glyph: e.g. `!` (byte 171) =
 * width 4 in the table but only 2 px visually → 2 px of "built-in padding"
 * which creates the natural gap before the next-page arrow.
 *
 * Without this table, my texts are too "tight": the arrow stuck to the last
 * char instead of having the native GBA gap.
 *
 * Source decomp: `src/fonts.c` lines ~148-180:
 *   ALIGNED(4) const u8 gFontNormalLatinGlyphWidths[] = {
 *       3,  6,  6,  6,  ...
 *   };
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FONTS_C = resolveDecomp('src/fonts.c');
const OUT = resolve(__dirname, '../public/decomp/em/ui/font-widths.json');

if (!existsSync(FONTS_C)) {
  console.error('[extract-font-widths] fonts.c not found:', FONTS_C);
  process.exit(1);
}

const src = readFileSync(FONTS_C, 'utf8');

// Find all the `const u8 g<Font>LatinGlyphWidths[] = { ...256 values... };`
const reTable = /const\s+u8\s+(g\w*LatinGlyphWidths)\s*\[\s*\]\s*=\s*\{([^}]+)\}\s*;/g;
const tables = {};
let m;
while ((m = reTable.exec(src))) {
  const fullName = m[1];               // e.g. gFontNormalLatinGlyphWidths
  const body = m[2];
  // Strip C comments + commas, parse decimals.
  const nums = body
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(s => parseInt(s, 10))
    .filter(n => Number.isFinite(n));
  if (nums.length !== 256) {
    console.warn(`[extract-font-widths] ${fullName}: expected 256, got ${nums.length}`);
  }
  // Short name: gFontNormalLatinGlyphWidths → normal
  const short = fullName
    .replace(/^gFont/, '')
    .replace(/LatinGlyphWidths$/, '')
    .toLowerCase() || 'normal';
  tables[short] = nums;
  console.log(`[extract-font-widths] ${short}: ${nums.length} widths`);
}

if (Object.keys(tables).length === 0) {
  console.error('[extract-font-widths] no table found');
  process.exit(1);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(tables) + '\n');
console.log(`[extract-font-widths] wrote ${OUT} (${Object.keys(tables).join(', ')})`);
