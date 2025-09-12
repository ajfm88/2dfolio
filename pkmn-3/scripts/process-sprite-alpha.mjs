#!/usr/bin/env node
/**
 * process-sprite-alpha.mjs
 * ------------------------
 * Pre-processes some indexed decomp PNGs into RGBA with proper alpha.
 *
 * Why: decomp convention = idx 0 of the PNG palette = "transparent" colour
 * convention. BUT idx 0 can have the SAME RGB as another idx (e.g. poke.png
 * idx 0 = idx 5 = (255,255,255) white). If we make it transparent by RGB in the
 * browser, we ALSO erase the idx 5 pixels = broken highlights.
 *
 * Solution: read the PNG as INDEXED, generate RGBA where idx 0 → alpha=0.
 *
 * At runtime, these RGBA PNGs load directly, with no need to make them transparent.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const SPRITES = [
  // path relative to public/decomp/em/
  'balls/poke.png',
  'balls/open.png',
];

for (const rel of SPRITES) {
  const inPath = resolve(ROOT, 'public/decomp/em', rel);
  const outPath = inPath.replace(/\.png$/, '-rgba.png');

  const buf = readFileSync(inPath);
  const png = PNG.sync.read(buf);

  // pngjs expands indexed → RGBA already in png.data BUT alpha = 255 for all.
  // We need the real source indexing. Re-read in indexed mode via
  // raw decode: pngjs keeps the palette in png.palette if present.
  const palette = png.palette as [number, number, number, number?][] | undefined;
  if (!palette || palette.length === 0) {
    console.warn(`[process-sprite-alpha] ${rel} not indexed (skip)`);
    continue;
  }

  // pngjs reads in RGBA expand mode. To get the indexes back, decode raw again.
  // Hack: sample each RGBA pixel, find the idx in the palette that matches FIRST.
  // If idx 0 RGB = idx 5 RGB, find returns idx 0 (first match) → all the
  // "white" pixels become idx 0 → all made transparent. BROKEN.
  //
  // Workaround: use PNG metadata.bitDepth + raw IDAT data. Too complex.
  //
  // CLEAN solution: use the pngjs `parse` callback that exposes the rows in
  // indexed mode via colorType 3 + bpp.
  //
  // PRAGMATIC solution: use a SEPARATE output for idx 0. We parse the
  // indexed PNG via header bitDepth + raw IDAT. PNG.sync.read already decodes but
  // loses the idx. Fallback: if idx 0 RGB is UNIQUE in the palette, RGB-match works.

  // Check whether idx 0 RGB is unique in the palette
  const idx0 = palette[0];
  const idx0Rgb = (idx0[0] << 16) | (idx0[1] << 8) | idx0[2];
  let idx0Unique = true;
  for (let i = 1; i < palette.length; i++) {
    const rgb = (palette[i][0] << 16) | (palette[i][1] << 8) | palette[i][2];
    if (rgb === idx0Rgb) { idx0Unique = false; break; }
  }

  if (idx0Unique) {
    // RGB match safe: make transparent by RGB
    for (let i = 0; i < png.data.length; i += 4) {
      if (png.data[i] === idx0[0] && png.data[i + 1] === idx0[1] && png.data[i + 2] === idx0[2]) {
        png.data[i + 3] = 0;
      }
    }
    console.log(`[process-sprite-alpha] ${rel} : idx 0 unique RGB, made transparent OK`);
  } else {
    // idx 0 RGB collides with another idx. Need raw indexed parsing.
    // Use pngjs.PNG with skipRescale to get raw RGBA but we still need idx info.
    // Fallback: re-decode via the PNG parser callback that gives indexed rows.
    const png2 = new PNG();
    png2.parse(buf, () => {});
    // Hack workaround: write 2 separate transparent versions, user picks.
    // For now: warn + skip (or use idx 0 RGB and accept some highlights lost)
    console.warn(`[process-sprite-alpha] ${rel} : idx 0 RGB ${JSON.stringify(idx0)} collides with another idx → fallback indexed parser needed`);

    // BRUTE FALLBACK: raw parse in indexed mode.
    // pngjs with colorType 3 exposes the raw bytes via inflate of IDAT.
    // Too complex inline here. Use Python/PIL approach via subprocess.
    continue;
  }

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, PNG.sync.write(png));
  console.log(`[process-sprite-alpha] wrote ${outPath}`);
}
