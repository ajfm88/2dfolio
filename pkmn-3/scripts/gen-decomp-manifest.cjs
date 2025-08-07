#!/usr/bin/env node
/**
 * gen-decomp-manifest.cjs — generates public/decomp/asset-manifest.json
 *
 * Lists the decomp RUNTIME assets (what the game actually fetches) so that the
 * background preloader (harness/runtime/decomp-asset-net.ts) can trickle them
 * during idle time → the first visit to a map/battle is instant too.
 *
 * DOES NOT TOUCH ANY GAME FILE: this is an engine manifest (prefetch hint,
 * best-effort — if an asset is missing, the game fetches it on demand as usual).
 *
 * Exclusions (non-runtime / handled otherwise / big for nothing):
 *   - DEV dumps: extracted-all/, extracted/, map-dumps/
 *   - audio: sound/ cries/ sfx/ m4a/  (the sound goes through the m4a/sound-data.bin blob,
 *     preloaded separately; the individual files are not fetched at runtime)
 *   - docs/binaries: *.md, *.h, *.gba, *.gitignore
 *
 * Order = preload priority (overworld visuals → battle/menu visuals → data).
 *
 * Usage: node scripts/gen-decomp-manifest.cjs
 * Regenerate after adding assets. The manifest is tracked (the friend's clone benefits).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'public', 'decomp', 'em');
const OUT = path.resolve(__dirname, '..', 'public', 'decomp', 'asset-manifest.json');
const URL_PREFIX = '/decomp/em/';

// Excluded top-dirs (dev / audio-per-blob).
const EXCLUDE_DIRS = new Set([
  'extracted-all', 'extracted', 'map-dumps', 'sound', 'cries', 'sfx', 'm4a',
]);
const EXCLUDE_EXT = new Set(['md', 'h', 'gba', 'gitignore']);

// Priority per top-dir (smaller = preloaded earlier). Default = 5.
const TIER = {
  tilesets: 0, 'tileset-pairs': 0, layouts: 0, maps: 0, object_events: 1,
  pokemon: 2, battle_anims: 2, trainer_pics: 2, ui: 2, items: 2, intro: 2,
  battle_transitions: 2, field_effects: 2, pokeblock: 3, berry: 3,
  scripts: 4, 'static-tables': 4,
};

function topDir(rel) {
  const i = rel.indexOf('/');
  return i >= 0 ? rel.slice(0, i) : '';
}

/** @param {string} dir @param {string[]} out */
function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const rel = path.relative(ROOT, full).split(path.sep).join('/');
      if (EXCLUDE_DIRS.has(topDir(rel + '/'))) continue;
      walk(full, out);
    } else if (entry.isFile()) {
      const rel = path.relative(ROOT, full).split(path.sep).join('/');
      const top = topDir(rel);
      if (EXCLUDE_DIRS.has(top)) continue;
      const ext = (rel.split('.').pop() || '').toLowerCase();
      if (EXCLUDE_EXT.has(ext)) continue;
      out.push(rel);
    }
  }
}

if (!fs.existsSync(ROOT)) {
  console.error('[gen-manifest] not found:', ROOT);
  process.exit(1);
}

const rels = [];
walk(ROOT, rels);

// Stable sort by (tier, path) → deterministic preload order.
rels.sort((a, b) => {
  const ta = TIER[topDir(a)] ?? 5;
  const tb = TIER[topDir(b)] ?? 5;
  if (ta !== tb) return ta - tb;
  return a < b ? -1 : a > b ? 1 : 0;
});

const urls = rels.map((r) => URL_PREFIX + r);
const manifest = { version: 1, count: urls.length, urls };

fs.writeFileSync(OUT, JSON.stringify(manifest));
const bytes = fs.statSync(OUT).size;

// Summary by tier (info).
const byTier = {};
for (const r of rels) { const t = TIER[topDir(r)] ?? 5; byTier[t] = (byTier[t] || 0) + 1; }
console.log(`[gen-manifest] ${urls.length} assets runtime → ${OUT} (${(bytes / 1024).toFixed(0)} KB)`);
console.log('[gen-manifest] by tier:', JSON.stringify(byTier));
