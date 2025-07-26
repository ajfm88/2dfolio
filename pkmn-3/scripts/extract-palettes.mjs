#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Parses the JASC `.pal` files of the decomp (text_window + others) to produce
 * public/decomp/em/palettes.json.
 *
 * Format JASC-PAL :
 *   JASC-PAL
 *   0100
 *   N
 *   R G B
 *   R G B
 *   ...
 *
 * Output:
 *   { "text_pal1": { colors: [[r,g,b], ...16 entries] }, ... }
 *
 * Cf. WINDOWS_BOXES_REFERENCE.md for the palettes used.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'palettes.json');
mkdirSync(dirname(outPath), { recursive: true });

/** Parses a JASC .pal. Returns null if the format is invalid. */
function parseJascPal(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines[0] !== 'JASC-PAL') return null;
  // lines[1] = '0100' (version), lines[2] = N (count)
  const count = Number(lines[2]);
  if (!Number.isInteger(count) || count <= 0 || count > 256) return null;
  const colors = [];
  for (let i = 3; i < 3 + count && i < lines.length; i++) {
    const [r, g, b] = lines[i].split(/\s+/).map(Number);
    if ([r, g, b].some(n => !Number.isFinite(n))) continue;
    colors.push([r, g, b]);
  }
  return { colors };
}

/** Parses a binary .gbapal (16 colors × 2 bytes = 32 bytes; each
 *  color is a u16 little-endian in 5-bit BGR format (BBBBBGGGGGRRRRR)). */
function parseGbaPal(buf) {
  const colors = [];
  for (let i = 0; i + 1 < buf.length && colors.length < 16; i += 2) {
    const v = buf[i] | (buf[i + 1] << 8);
    const r = (v & 0x1F) << 3;
    const g = ((v >> 5) & 0x1F) << 3;
    const b = ((v >> 10) & 0x1F) << 3;
    colors.push([r, g, b]);
  }
  return { colors };
}

const out = {};

// Scan known decomp directories for .pal and .gbapal
const SCAN_DIRS = [
  'graphics/text_window',
  'graphics/interface',
  'graphics/fonts',
];

for (const dir of SCAN_DIRS) {
  const full = join(decompPath, dir);
  if (!existsSync(full)) continue;
  for (const f of readdirSync(full)) {
    const ext = extname(f).toLowerCase();
    const name = basename(f, ext);
    const filePath = join(full, f);
    if (ext === '.pal') {
      const text = readFileSync(filePath, 'utf8');
      const pal = parseJascPal(text);
      if (pal) out[name] = pal;
    } else if (ext === '.gbapal') {
      const buf = readFileSync(filePath);
      const pal = parseGbaPal(buf);
      if (pal.colors.length > 0) out[name] = pal;
    }
  }
}

writeFileSync(outPath, JSON.stringify(out));
console.log('[palettes]', {
  count: Object.keys(out).length,
  sample: Object.keys(out).slice(0, 8),
  output: outPath
});
