#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Extracts the `gText_ExpandedPlaceholder_*` from the decomp's strings.c.
 *
 * Output: public/decomp/em/placeholders.json
 *   {
 *     "Brendan": "BRENDAN",
 *     "May": "MAY",
 *     "Emerald": "EMERALD",
 *     ...
 *   }
 *
 * The placeholder code mapping (in the .string) → expander comes from
 * src/string_util.c (cf. PLACEHOLDER_ID_* + funcs[]) — applied on the
 * runtime side in dialogue-box.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repo = resolve(__dirname, '..');
const src = resolveDecomp('src', 'strings.c');
const out = join(repo, 'public', 'decomp', 'em', 'placeholders.json');

const text = readFileSync(src, 'utf8');
const re = /const\s+u8\s+gText_ExpandedPlaceholder_(\w+)\[\]\s*=\s*_\("([^"]*)"\)\s*;/g;
const result = {};
let m;
while ((m = re.exec(text)) !== null) {
  result[m[1]] = m[2];
}

writeFileSync(out, JSON.stringify(result, null, 2));
console.log(`[extract-placeholders] ${Object.keys(result).length} placeholders → ${out}`);
console.log('  Brendan:', result.Brendan, '/ May:', result.May, '/ Emerald:', result.Emerald);
