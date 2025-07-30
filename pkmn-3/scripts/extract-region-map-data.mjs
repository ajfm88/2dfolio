#!/usr/bin/env node
/**
 * extract-region-map-data.mjs — writes the two region-map data files from the decomp.
 *
 * Inputs (under DECOMP_ROOT, default ../refs/pokeemerald):
 *   src/data/region_map/region_map_sections.json   (jsonproc source of gRegionMapEntries[])
 *   src/data/region_map/region_map_layout.h        (sRegionMap_MapSectionLayout[15][28])
 *
 * Outputs (under OUT_DIR, default public/decomp/em/region_map):
 *   region_map_sections.json  verbatim copy of the source file (its bytes are not touched).
 *   region_map_data.json      { entries: [...], layout: [[...]] }
 *     entries = every map section, keys in the order id, name, x, y, width, height
 *               (`name_clone` is dropped: it only picks a C symbol name in the jsonproc template).
 *     layout  = the 15 x 28 grid of MAPSEC_* names read from region_map_layout.h.
 *
 * Absent coordinates: the decomp's jsonproc template (region_map_sections.json.txt) emits
 * `.x = 0, .y = 0, .width = 1, .height = 1` for a section that omits them. The readers
 * (src/region_map.ts, src/engine/field/region-map-data.ts) do arithmetic on these fields,
 * so by default the same defaults are written here. `--verbatim` keeps absent fields absent;
 * it exists to reproduce the committed French file byte for byte (that file kept 25 absent).
 *
 * Usage:
 *   node scripts/extract-region-map-data.mjs [--verbatim]
 *   DECOMP_ROOT=../refs/pokeemeraude OUT_DIR=<scratch dir> node scripts/extract-region-map-data.mjs --verbatim
 */
import { decompRoot as getDecompRoot, projectRoot } from './lib/decomp-root.cjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const verbatim = process.argv.includes('--verbatim');
const decomp = getDecompRoot();
const outDir = process.env.OUT_DIR
  ? resolve(process.env.OUT_DIR)
  : join(projectRoot, 'public', 'decomp', 'em', 'region_map');
mkdirSync(outDir, { recursive: true });

const sectionsPath = join(decomp, 'src', 'data', 'region_map', 'region_map_sections.json');
const layoutPath = join(decomp, 'src', 'data', 'region_map', 'region_map_layout.h');

const sectionsBytes = readFileSync(sectionsPath);
const sections = JSON.parse(sectionsBytes.toString('utf8')).map_sections;

const DEFAULTS = { x: 0, y: 0, width: 1, height: 1 };
const entries = sections.map((s) => {
  const e = { id: s.id, name: s.name };
  for (const k of ['x', 'y', 'width', 'height']) {
    if (k in s) e[k] = s[k];
    else if (!verbatim) e[k] = DEFAULTS[k];
  }
  return e;
});

const layoutText = readFileSync(layoutPath, 'utf8');
const layout = [];
const rowRe = /\{\s*(MAPSEC_[A-Z0-9_]+(?:\s*,\s*MAPSEC_[A-Z0-9_]+)*)\s*\}/g;
let m;
while ((m = rowRe.exec(layoutText)) !== null) layout.push(m[1].split(',').map((t) => t.trim()));
if (layout.length !== 15 || layout.some((r) => r.length !== 28)) {
  throw new Error(`region_map_layout.h: expected 15 x 28, got ${layout.length} x ${layout[0]?.length}`);
}

writeFileSync(join(outDir, 'region_map_sections.json'), sectionsBytes);
writeFileSync(join(outDir, 'region_map_data.json'), JSON.stringify({ entries, layout }, null, 2));
console.log(`[extract-region-map-data] ${entries.length} entries, ${layout.length}x${layout[0].length} layout, verbatim=${verbatim} -> ${outDir}`);
