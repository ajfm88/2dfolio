#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Parses the `static const struct WindowTemplate s<Name>[]` in the
 * C files of the decomp to extract all the positions/sizes/palettes of the UI boxes.
 *
 * Output: public/decomp/em/window-templates.json
 *   { "sStandardTextBox": [{bg, tilemapLeft, tilemapTop, width, height, paletteNum, baseBlock}, ...], ... }
 *
 * See WINDOWS_BOXES_REFERENCE.md for the exhaustive catalogue.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'window-templates.json');
mkdirSync(dirname(outPath), { recursive: true });

/** Recursive scan of all the .c files in src/. */
function listAllCFiles(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const full = join(dir, f);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...listAllCFiles(full));
    else if (f.endsWith('.c')) out.push(full);
  }
  return out;
}

/** Parses a C literal value: decimal, hex, or simple expression. */
function parseValue(s) {
  s = s.trim().replace(/,$/, '').trim();
  if (/^0x[0-9a-fA-F]+$/.test(s)) return parseInt(s, 16);
  if (/^-?\d+$/.test(s)) return Number(s);
  // Expressions too complex (e.g. TILE_BASE) → return the string as-is
  return s;
}

/** Extracts the fields of a struct body. */
function parseStructBody(body) {
  const fields = {};
  const re = /\.(\w+)\s*=\s*([^,}]+)/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    fields[m[1]] = parseValue(m[2]);
  }
  return fields;
}

/** For a source file, extracts all the WindowTemplates found. */
function parseFile(filePath) {
  if (!existsSync(filePath)) return {};
  const text = readFileSync(filePath, 'utf8');
  const out = {};
  // Pattern: static [const] struct WindowTemplate sName[OPT_SIZE] = { ... };
  //       OR: static [const] struct WindowTemplate sName = { ... };
  //       OR: const struct WindowTemplate gName[] = { ... };
  const re = /(?:static\s+)?(?:const\s+)?struct\s+WindowTemplate\s+(\w+)(?:\[[^\]]*\])?\s*=\s*\{([\s\S]*?)\n\};/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const name = m[1];
    const body = m[2];
    // Detects whether it is an array of structs ({{...},{...}}) or a simple struct ({.x=...})
    const structRe = /\{([\s\S]*?)\}/g;
    const entries = [];
    let s;
    while ((s = structRe.exec(body)) !== null) {
      const fields = parseStructBody(s[1]);
      if (Object.keys(fields).length > 0) entries.push(fields);
    }
    if (entries.length === 0) {
      // No nested braces: the body IS the struct (sYesNo case).
      const fields = parseStructBody(body);
      if (Object.keys(fields).length > 0) out[name] = fields;
    } else if (entries.length === 1) {
      out[name] = entries[0];
    } else {
      out[name] = entries;
    }
  }
  return out;
}

const srcDir = join(decompPath, 'src');
const all = {};
for (const f of listAllCFiles(srcDir)) {
  Object.assign(all, parseFile(f));
}

writeFileSync(outPath, JSON.stringify(all, null, 2));
console.log('[window-templates]', {
  count: Object.keys(all).length,
  sample_keys: Object.keys(all).slice(0, 5),
  output: outPath
});
