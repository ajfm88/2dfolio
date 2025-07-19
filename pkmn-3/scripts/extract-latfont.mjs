#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-latfont.mjs
 * --------------------
 * Extracts the glyphs of the Latin fonts as JSON `{ <fontName>: number[N][256] }`
 * where N = number of glyphs in the PNG (512 for latin_*.png = 16×32 cells, of which
 * 0x100-0x1FF = EXTRA_SYMBOL `{LV_2}` `{NO}` `{PP}` `{ID}` etc.).
 * Each glyph = 16 cols × 16 rows = 256 pixels, value = idx 0-3 of the indexed PNG
 * (full cell 1:1 decomp; glyphs ≤8px only use the left cols).
 *
 * Why: the decomp consumes `latin_*.png` in the 2bpp `.latfont` format, where:
 *   - 0 = BG (transparent at render via TextPrinter)
 *   - 1 = FG (text color = fgColor)
 *   - 2 = SHADOW (shadow color = shadowColor)
 *   - 3 = BOX_FILL (fill color = bgColor)
 *
 * The glyph is 8 px wide × 16 px tall (cf. tools/gbagfx/font.c). In the PNG,
 * each cell is 16×16 but only the 8 left cols contain the glyph,
 * the 8 right ones are unused padding.
 *
 * At render, we remap 0/1/2/3 → runtime palette (gMessageBox_Pal idx
 * bgColor/fgColor/shadowColor) — that is what `GenerateFontHalfRowLookupTable`
 * (text.c:363) does on the decomp side.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC_DIR = resolveDecomp('graphics/fonts');
const OUT = resolve(__dirname, '../public/decomp/em/ui/fonts/latin.latfont.json');

const FONTS = {
  normal: 'latin_normal.png',
  short: 'latin_short.png',
  narrow: 'latin_narrow.png',
  small: 'latin_small.png',
  smallnarrow: 'latin_small_narrow.png',
};

const CELL_W = 16;
const CELL_H = 16;
const COLS = 16;
// 1:1 decomp `DecompressGlyph_Normal` (text.c:1867-1881): for width > 8 the
// glyph occupies the 16 cols of the cell (4 tiles 8×8: topL/topR/botL/botR), not
// only 8 (case ≤8). The EXTRA_SYMBOLs `{LV_2}`(w10) `{NO}`(w10) `{PP}` …
// are > 8 px → extracting 8 cols cut them ("N°ID tight", "N.5 broken").
// We extract the 16 cols: narrow chars (≤8) have cols 8-15 empty and
// the blit only reads `px < glyphW` → identical rendering for them (zero regression).
const GLYPH_W = 16;  // full cell width (1:1 font 16×16)
const GLYPH_H = 16;

function extractFont(pngPath) {
  const buf = readFileSync(pngPath);
  const png = PNG.sync.read(buf);
  // `png.data` is RGBA even if the source PNG is indexed. PNGjs decodes automatically.
  // We rebuild the idx by sampling the colour and mapping it to 0-3.
  // For that we take the PNG's palette (PLTE+TRNS chunks) if available.
  const palette = png.palette || []; // [[r,g,b], ...] if indexed
  const isIndexed = palette.length > 0 && png.colorType === 3;

  // If indexed (the expected case for latin_*.png), `png.data` contains the idx
  // IN BYTES (pngjs decodes). But pngjs in RGBA mode always expands to RGBA.
  // We must re-parse the PNG in raw indexed mode.
  const pngRaw = PNG.sync.read(buf, { skipRescale: true });

  // Alternative approach: use the palette to map RGB → idx.
  // This is what works universally.
  const colorToIdx = new Map();
  if (isIndexed) {
    for (let i = 0; i < palette.length; i++) {
      const [r, g, b] = palette[i];
      colorToIdx.set((r << 16) | (g << 8) | b, i);
    }
  }

  const W = png.width;
  const H = png.height;
  const data = png.data;

  // 1:1 decomp text.c:1853-1881 `DecompressGlyph_Normal`: glyph access is
  // LINEAR (`gFontNormalLatinGlyphs + 0x20 * glyphId`), and the rendering of the
  // EXTRA_SYMBOLs (charmap.txt:1015-1086, `{LV_2}` `{NO}` `{PP}` `{ID}` etc.)
  // goes through `currChar = *str | 0x100` (text.c:1110) → glyphId 0x100..0x1FF.
  // The latin_*.png are 256×512 = 16 cols × 32 rows = 512 glyphs: the first 256
  // = ASCII/accents, 256-511 = extra-symbols. We extract the WHOLE height of
  // the png (not a cap at 256), otherwise `{LV_2}`/`{NO}` are missing.
  const GLYPH_COUNT = Math.floor(W / CELL_W) * Math.floor(H / CELL_H);

  const glyphs = [];
  for (let byte = 0; byte < GLYPH_COUNT; byte++) {
    const col = byte % COLS;
    const row = Math.floor(byte / COLS);
    const x0 = col * CELL_W;
    const y0 = row * CELL_H;
    const pixels = [];

    for (let py = 0; py < GLYPH_H; py++) {
      for (let px = 0; px < GLYPH_W; px++) {
        const x = x0 + px;
        const y = y0 + py;
        if (x >= W || y >= H) {
          pixels.push(0);
          continue;
        }
        const offset = (y * W + x) * 4;
        const r = data[offset];
        const g = data[offset + 1];
        const b = data[offset + 2];
        const a = data[offset + 3];
        let idx;
        if (a === 0) {
          idx = 0;
        } else if (isIndexed) {
          idx = colorToIdx.get((r << 16) | (g << 8) | b) ?? 0;
        } else {
          // Fallback: threshold on luminance to estimate idx
          // (not expected for latin_*.png, which are indexed)
          const lum = (r + g + b) / 3;
          if (lum > 200) idx = 0;
          else if (lum > 120) idx = 3;
          else if (lum > 60) idx = 2;
          else idx = 1;
        }
        pixels.push(idx);
      }
    }
    glyphs.push(pixels);
  }
  return glyphs;
}

const out = {};
for (const [name, file] of Object.entries(FONTS)) {
  const fp = resolve(SRC_DIR, file);
  if (!existsSync(fp)) {
    console.warn(`[extract-latfont] skip ${name}: ${fp} not found`);
    continue;
  }
  out[name] = extractFont(fp);
  console.log(`[extract-latfont] ${name}: ${out[name].length} glyphs × ${out[name][0]?.length ?? 0} pixels`);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
console.log(`[extract-latfont] wrote ${OUT}`);

// Sanity check: sample byte 171 ("!") must have cols 0-3 non-zero rows y=2-9
const sample = out.normal?.[171] || [];
const row2 = sample.slice(2 * GLYPH_W, 3 * GLYPH_W);
console.log(`[extract-latfont] check normal[171=!] row y=2: ${JSON.stringify(row2)}`);
// Sanity check extra-symbols: glyph 0x105 (LV_2) + 0x108 (NO) must be
// non-empty (= at least 1 pixel idx>0), otherwise the png does not have the 2nd half.
for (const [gid, lbl] of [[0x105, 'LV_2'], [0x108, 'NO'], [0x106, 'PP']]) {
  const g = out.normal?.[gid] || [];
  const nz = g.filter((p) => p > 0).length;
  console.log(`[extract-latfont] check normal[0x${gid.toString(16)}=${lbl}]: ${nz} non-empty px / ${g.length}`);
}
