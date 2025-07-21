#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Parses `include/constants/metatile_labels.h` (global) + `data/maps/<Map>/metatile_labels.h`
 * (per-map) to produce public/decomp/em/metatile-labels.json.
 *
 * Lets the `setmetatile X, Y, METATILE_X, IMPASSABLE` opcode of the script runner
 * resolve the label to a number (before: no-op, just the impassable flag).
 *
 * Output format:
 *   { "METATILE_BattleArena_Door": 0x21B, ... }
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'metatile-labels.json');
mkdirSync(dirname(outPath), { recursive: true });

function parseDefines(filePath) {
  if (!existsSync(filePath)) return {};
  const text = readFileSync(filePath, 'utf8');
  const out = {};
  const re = /^\s*#define\s+(METATILE_\w+)\s+((?:0x)?[0-9A-Fa-f]+)\s*$/gm;
  let m;
  while ((m = re.exec(text)) !== null) {
    const value = m[2].startsWith('0x') ? parseInt(m[2], 16) : Number(m[2]);
    if (!Number.isNaN(value)) out[m[1]] = value;
  }
  return out;
}

const out = {};
// Global
Object.assign(out, parseDefines(join(decompPath, 'include', 'constants', 'metatile_labels.h')));

// Per-map (walks data/maps/*/metatile_labels.h)
const mapsDir = join(decompPath, 'data', 'maps');
if (existsSync(mapsDir)) {
  for (const mapName of readdirSync(mapsDir)) {
    const f = join(mapsDir, mapName, 'metatile_labels.h');
    if (existsSync(f)) Object.assign(out, parseDefines(f));
  }
}

writeFileSync(outPath, JSON.stringify(out));
console.log('[metatile-labels]', { count: Object.keys(out).length, output: outPath });
