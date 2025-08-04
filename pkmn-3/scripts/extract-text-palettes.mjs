#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-text-palettes.mjs
 * --------------------------
 * Extracts the runtime palettes of the indexed PNGs text_window/* + font_palette
 * to `public/decomp/em/ui/text_window/palettes.json`.
 *
 * Output format: { "<paletteName>": { "colors": [[r,g,b], ...] } }
 *
 * Extracted palettes:
 *  - gMessageBox_Pal       : from text_window/message_box.png
 *  - gTextWindowFrame{N}_Pal : from text_window/{1..20}.png (20 frames)
 *  - gFontPalette          : 4 colors from latin_normal.png (the 4 idx
 *                             used by .latfont, in order 0/1/2/3)
 *
 * Why: replaces the hardcoded RGB literal `rgb(248,248,248)` (window-renderer.ts:291)
 * and lets `gba-text-printer.copyWindowToCanvas` map the idx 0-15 of the
 * pixel buffer to the real colors of the decomp's runtime palette.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TW_DIR = resolveDecomp('graphics/text_window');
const FONTS_DIR = resolveDecomp('graphics/fonts');
const OUT = resolve(__dirname, '../public/decomp/em/ui/text_window/palettes.json');

function extractPalette(pngPath) {
  const buf = readFileSync(pngPath);
  const png = PNG.sync.read(buf);
  if (!png.palette || png.colorType !== 3) {
    console.warn(`[extract-text-palettes] ${pngPath} not indexed (mode=${png.colorType})`);
    return null;
  }
  // png.palette is [[r,g,b(,a)], ...] (up to 256 entries). Strip alpha,
  // pad to 16 for 4bpp.
  const colors = [];
  for (let i = 0; i < 16; i++) {
    if (png.palette[i]) {
      const c = png.palette[i];
      colors.push([c[0], c[1], c[2]]);
    } else {
      colors.push([0, 0, 0]);
    }
  }
  return colors;
}

const out = {};

// gMessageBox_Pal — the dialog box palette (cyan/turquoise for BirchSpeech)
const mbPath = resolve(TW_DIR, 'message_box.png');
if (existsSync(mbPath)) {
  const colors = extractPalette(mbPath);
  if (colors) {
    out.gMessageBox_Pal = { colors };
    console.log(`[extract-text-palettes] gMessageBox_Pal[14] = ${JSON.stringify(colors[14])}`);
  }
}

// gTextWindowFrame{N}_Pal — frames 1-20 (palette of the user-selectable borders)
for (let n = 1; n <= 20; n++) {
  const fp = resolve(TW_DIR, `${n}.png`);
  if (!existsSync(fp)) continue;
  const colors = extractPalette(fp);
  if (colors) {
    out[`gTextWindowFrame${n}_Pal`] = { colors };
  }
}

// gFontPalette — 4 colors for the glyph rendering (idx 0/1/2/3 of the .latfont)
// Source: latin_normal.png palette (first 4 entries)
const fontPath = resolve(FONTS_DIR, 'latin_normal.png');
if (existsSync(fontPath)) {
  const colors = extractPalette(fontPath);
  if (colors) {
    // Keeps only the first 4 entries (BG/FG/SHADOW/BOX_FILL)
    out.gFontPalette = { colors: colors.slice(0, 4) };
    console.log(`[extract-text-palettes] gFontPalette[0..3] = ${JSON.stringify(out.gFontPalette.colors)}`);
  }
}

// ─── Inline RGB() constants from option_menu.c ───────────────────────────
// For the BG color & other 1-color palettes declared in C (not in a separate .pal).
// C format: `static const u16 sFooBar_Pal[] = {RGB(R, G, B)};` where R/G/B are
// 5-bit (0-31). Convert to 8-bit RGB.
const OPTION_C = resolveDecomp('src/option_menu.c');
if (existsSync(OPTION_C)) {
  const src = readFileSync(OPTION_C, 'utf8');
  const re = /const\s+u16\s+(\w+_Pal)\s*\[\s*\]\s*=\s*\{\s*RGB\((\d+),\s*(\d+),\s*(\d+)\)\s*\}/g;
  let m;
  while ((m = re.exec(src))) {
    const [, name, r5, g5, b5] = m;
    const r = Math.round(Number(r5) * 255 / 31);
    const g = Math.round(Number(g5) * 255 / 31);
    const b = Math.round(Number(b5) * 255 / 31);
    out[name] = { colors: [[r, g, b]] };
    console.log(`[extract-text-palettes] inline ${name} = (${r},${g},${b})`);
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
console.log(`[extract-text-palettes] wrote ${OUT} (${Object.keys(out).length} palettes)`);
