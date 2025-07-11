#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Maps SPECIES_X → cry WAV file (already extracted into public/decomp/em/cries/).
 *
 * Source: `src/data/pokemon/cry_ids.h` (gSpeciesIdToCryId[])
 *  - format: `[SPECIES_X - 277] = N` (offset 277 because NUM_SPECIES_GEN1 etc.)
 *
 * Output: `cries.json`:
 *   { "SPECIES_BULBASAUR": "cries/bulbasaur.wav", ... }
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const dataDirSrc = join(projectRoot, 'src', 'decomp', 'em');
const dataDirPub = join(projectRoot, 'public', 'decomp', 'em');
const criesDir = join(projectRoot, 'public', 'decomp', 'em', 'cries');
mkdirSync(dataDirSrc, { recursive: true });
mkdirSync(dataDirPub, { recursive: true });

if (!existsSync(criesDir)) {
  console.error(`cries dir missing: ${criesDir}`);
  process.exit(1);
}

const wavFiles = readdirSync(criesDir).filter(f => f.endsWith('.wav'));
const wavIndex = new Set(wavFiles.map(f => f.replace(/\.wav$/, '').toLowerCase()));

// Robust approach: does not depend on parsing cry_ids.h. We scan all the
// folders `public/decomp/em/pokemon/<species>/` that have a same-named cry in
// cries/. Simpler + more reliable than the GBA-specific parsing.
const pokemonDir = join(projectRoot, 'public', 'decomp', 'em', 'pokemon');
const manifest = {};
let mapped = 0;
if (existsSync(pokemonDir)) {
  for (const sp of readdirSync(pokemonDir)) {
    const lower = sp.toLowerCase();
    if (wavIndex.has(lower)) {
      manifest[`SPECIES_${sp.toUpperCase()}`] = `cries/${lower}.wav`;
      mapped++;
    }
  }
}

const json = JSON.stringify(manifest);
writeFileSync(join(dataDirSrc, 'cries.json'), json);
writeFileSync(join(dataDirPub, 'cries.json'), json);

console.log(`[extract-cries] ${mapped} cries mapped (out of ${wavFiles.length} WAV present)`);
console.log(`  spot BULBASAUR:`, manifest.SPECIES_BULBASAUR);
console.log(`  spot POOCHYENA:`, manifest.SPECIES_POOCHYENA);
console.log(`  spot TREECKO:`, manifest.SPECIES_TREECKO);
