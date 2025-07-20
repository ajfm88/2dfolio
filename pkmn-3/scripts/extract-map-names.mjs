#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Copies + simplifies `src/data/region_map/region_map_sections.json` from the decomp.
 * Output: public/decomp/em/map-names.json — mapping MAPSEC_X → "English name".
 *
 * Replaces the hardcoded table in src/data/map-names.ts, which only covered
 * 16 zones out of 100+.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'map-names.json');
mkdirSync(dirname(outPath), { recursive: true });

const raw = JSON.parse(readFileSync(
  join(decompPath, 'src', 'data', 'region_map', 'region_map_sections.json'), 'utf8'
));

const out = {};
for (const sec of raw.map_sections) {
  out[sec.id] = sec.name;
}

writeFileSync(outPath, JSON.stringify(out));
console.log('[map-names]', { count: Object.keys(out).length, output: outPath });
