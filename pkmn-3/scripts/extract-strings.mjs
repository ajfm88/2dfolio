#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Parses src/strings.c (and other files with `const u8 gText_X[] = _(...)`)
 * → public/decomp/em/strings.json
 *
 * Format: { "gText_XXX": "TEXT" }
 *
 * Runtime usage:
 *   const s = await (await fetch('/decomp/em/strings.json')).json();
 *   s.gText_MainMenuNewGame // → "NEW GAME"
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'strings.json');
mkdirSync(dirname(outPath), { recursive: true });

const strings = {};

// Main regex: `const u8 NAME[] = _("TEXT");` or across several lines
// with concatenation `_("a\n" "b")` etc.
function parseFile(filePath) {
  const text = readFileSync(filePath, 'utf8');
  // Full match: const u8|u16 gText_X[] = _("...") possibly across several lines
  const re = /const\s+u8\s+(\w+)\s*\[\]\s*=\s*_\(\s*((?:"(?:\\.|[^"\\])*"\s*)+)\s*\)\s*;/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const name = m[1];
    // Concatenate the multi-part strings: "a" "b" → "ab"
    const parts = [...m[2].matchAll(/"((?:\\.|[^"\\])*)"/g)].map(p => p[1]);
    strings[name] = parts.join('');
  }
}

function walk(dir, handler) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, handler);
    else handler(p, entry);
  }
}

// Main: src/strings.c and all the .c/.h files of src/
walk(join(decompPath, 'src'), (p, name) => {
  if (name.endsWith('.c') || name.endsWith('.h')) parseFile(p);
});

// data/text/*.inc: asm format
//   gText_XXX::
//       .string "line 1\n"
//       .string "line 2\p"
//       .string "$"
function parseIncFile(filePath) {
  const text = readFileSync(filePath, 'utf8');
  const lines = text.split(/\r?\n/);
  let currentLabel = null;
  let buf = [];
  const flush = () => {
    if (currentLabel && buf.length) {
      // Concatenate the successive .string lines, removing the terminal $
      strings[currentLabel] = buf.join('').replace(/\$$/, '');
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('@') || line.startsWith(';')) continue;
    // Labels: `gText_X::` (global) or `LocalText_X:` (single colon, local).
    // Both contain valid .string definitions, so we capture them all.
    const label = line.match(/^(\w+):{1,2}\s*$/);
    if (label) { flush(); currentLabel = label[1]; buf = []; continue; }
    const sm = line.match(/^\.string\s+"(.*)"\s*$/);
    if (sm && currentLabel) { buf.push(sm[1]); }
  }
  flush();
}

const dataTextDir = join(decompPath, 'data', 'text');
if (existsSync(dataTextDir)) {
  walk(dataTextDir, (p, name) => { if (name.endsWith('.inc')) parseIncFile(p); });
}

// data/event_scripts.s and other .s files at the root of data/ — contain
// gText_PlayerHouseBootPC, gText_PokemonTrainerSchoolEmail,
// gText_MomOrDadMightLikeThisProgram, etc.
const dataDir = join(decompPath, 'data');
for (const entry of readdirSync(dataDir)) {
  const p = join(dataDir, entry);
  if (statSync(p).isFile() && entry.endsWith('.s')) parseIncFile(p);
}

// data/scripts/*.inc — contains tv.inc, pc.inc, mauville_old_man.inc etc.
const dataScriptsDir = join(dataDir, 'scripts');
if (existsSync(dataScriptsDir)) {
  walk(dataScriptsDir, (p, name) => { if (name.endsWith('.inc') || name.endsWith('.s')) parseIncFile(p); });
}

// data/maps/*/scripts.inc — texts defined locally per map (Notebook,
// GameCube, MomBlabla, etc.). Lets us recover ALL the official FR texts.
const dataMapsDir = join(dataDir, 'maps');
if (existsSync(dataMapsDir)) {
  walk(dataMapsDir, (p, name) => { if (name.endsWith('.inc')) parseIncFile(p); });
}

writeFileSync(outPath, JSON.stringify(strings));
console.log('[strings]', Object.keys(strings).length, 'entries →', outPath);
