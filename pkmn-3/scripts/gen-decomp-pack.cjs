#!/usr/bin/env node
/**
 * gen-decomp-pack.cjs — Groups decomp asset folders into binary "packs".
 *
 * WHY (engine, outside the 1:1): booting a map makes ~500 network requests, and EACH
 * map change reloads its tilesets (~38 files: tiles + metatiles + 16 palettes
 * + anim). On a slow connection (the friend's) the latency of so many round trips = "the
 * maps take ages". We concatenate the dense folders into 1 .pack each; the game
 * always fetches its URLs 1:1, the interceptor DIVERTS them to the pack's slice (1 pack request
 * on first access, then the whole local group). NO game file is touched.
 *
 * TWO families of packs:
 *  1. FLAT dense folders always loaded at boot (GROUPS) — little over-fetch.
 *  2. TILESETS per folder: each tilesets/{primary,secondary}/<name>/ → 1 pack. A map
 *     loads ITS primary + ITS secondary = 2 packs instead of ~38 files. 0 over-fetch
 *     (a map uses its whole tileset folder).
 *
 * Each asset's bytes are copied VERBATIM (the slice = the byte-identical file).
 *
 * Output: public/decomp/packs/<name>.pack  +  public/decomp/packs.json (v2 COMPACT format:
 * base shared per pack → lightweight JSON even with 70 packs). All tracked by git → the friend's clone.
 * Regenerate after any asset regeneration (same bytes as the individual files).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public', 'decomp');
const EM = path.join(PUB, 'em');
const OUT_DIR = path.join(PUB, 'packs');

// Flat dense folders (whole → 1 pack). EXCLUDED: battle_anims (987 KB, 90/1232 used
// = 11x over-fetch) and ui (1.3 MB, 46/122 = 28x) → to pack by subset later.
const GROUPS = ['field_effects', 'door_anims', 'object_events', 'map_popup'];
// Tileset categories whose EACH subfolder becomes 1 pack.
const TILESET_CATS = ['primary', 'secondary'];
// TARGET subfolders of a parent (cherry-pick: avoids the source/over-fetch subfolders).
// Measured in game (boot cache): battle_anims/backgrounds=90/97 loaded (showmon), sprites=battle-time,
// ui/text_window=20/23. EXCLUDED: battle_anims/sprites-src (SOURCE, 0 runtime), ui/fonts (4/21 = over-fetch).
const SUBFOLDER_PACKS = [
  { parent: 'battle_anims', subs: ['backgrounds', 'sprites'] },
  { parent: 'ui', subs: ['text_window'] },
];

/** Absolute path -> decomp URL ('/decomp/…', POSIX separators). */
function toDecompUrl(abs) {
  return '/decomp/' + path.relative(PUB, abs).split(path.sep).join('/');
}
/** Recursive sorted list (stable order = deterministic pack). */
function walk(dir, acc) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc); else acc.push(p);
  }
  return acc;
}

/** Concatenates the whole folder `absDir` into `<packName>.pack`; pushes {url, base, files} into packsOut.
 *  files = [[relName, offset, length], …] ; base = URL of the folder + '/' (shared = compact JSON). */
function packFolder(absDir, packName, packsOut) {
  if (!fs.existsSync(absDir)) return null;
  const files = walk(absDir, []).sort();
  if (!files.length) return null;
  const base = toDecompUrl(absDir) + '/';
  const chunks = [];
  let offset = 0;
  const fileEntries = [];
  for (const f of files) {
    const buf = fs.readFileSync(f);
    const rel = toDecompUrl(f).slice(base.length); // ex: 'people/brendan/walking.png'
    fileEntries.push([rel, offset, buf.length]);
    chunks.push(buf);
    offset += buf.length;
  }
  fs.writeFileSync(path.join(OUT_DIR, `${packName}.pack`), Buffer.concat(chunks));
  packsOut.push({ url: `/decomp/packs/${packName}.pack`, base, files: fileEntries });
  return { count: files.length, bytes: offset };
}

function main() {
  // Start clean (avoids orphan .pack files from a previous config).
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const packs = [];
  let grandFiles = 0;
  let grandBytes = 0;
  const log = (name, r) => { if (r) { grandFiles += r.count; grandBytes += r.bytes; console.log(`[gen-pack] ${name.padEnd(30)} ${String(r.count).padStart(4)}f ${(r.bytes / 1024).toFixed(0).padStart(5)}KB`); } };

  for (const g of GROUPS) log(g, packFolder(path.join(EM, g), g, packs));

  for (const cat of TILESET_CATS) {
    const catDir = path.join(EM, 'tilesets', cat);
    if (!fs.existsSync(catDir)) { console.warn(`[gen-pack] SKIP tilesets/${cat} (missing)`); continue; }
    for (const sub of fs.readdirSync(catDir, { withFileTypes: true })) {
      if (sub.isDirectory()) log(`tilesets/${cat}/${sub.name}`, packFolder(path.join(catDir, sub.name), `tilesets_${cat}_${sub.name}`, packs));
    }
  }

  for (const { parent, subs } of SUBFOLDER_PACKS) {
    for (const sub of subs) log(`${parent}/${sub}`, packFolder(path.join(EM, parent, sub), `${parent}_${sub}`, packs));
  }

  fs.writeFileSync(path.join(PUB, 'packs.json'), JSON.stringify({ version: 2, generated: 'gen-decomp-pack.cjs', packs }));
  const jsonKb = (fs.statSync(path.join(PUB, 'packs.json')).size / 1024).toFixed(0);
  const nEntries = packs.reduce((s, p) => s + p.files.length, 0);
  console.log(`[gen-pack] TOTAL ${grandFiles} files, ${(grandBytes / 1024).toFixed(0)} KB in ${packs.length} packs.`);
  console.log(`[gen-pack] packs.json v2: ${nEntries} entries, ${jsonKb} KB.`);
}

main();
