#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Copies the 12 battle terrains from the decomp + converts palette.pal (JASC-PAL
 * text format) to JSON for runtime use.
 *
 * Source: `refs/pokeemeraude/graphics/battle_environment/<env>/`
 * Contents: tiles.png (128×128 atlas 8×8 tiles), map.bin (u16 GBA tilemap),
 *   palette.pal (JASC-PAL text), anim_tiles.png + anim_map.bin (optional).
 *
 * Output: `public/decomp/em/battle_terrains/<env>/`
 *   - tiles.png (copied as is)
 *   - map.bin (copied as is)
 *   - palette.json (parsed: { colors: [[r,g,b], ...] })
 *   - meta.json (tilemap dimensions: { tilemapW, tilemapH, tileCount })
 *
 * Composed on the runtime side via `src/engine/battle-terrain.ts`.
 * See MASTER_PLAN.md §7.1 P1.1.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const srcDir = join(decompPath, 'graphics', 'battle_environment');
const outBase = join(projectRoot, 'public', 'decomp', 'em', 'battle_terrains');

mkdirSync(outBase, { recursive: true });

/** Parses a JASC-PAL file:
 *   JASC-PAL\n0100\n<count>\n<r> <g> <b>\n<r> <g> <b>\n...
 */
function parseJascPal(text) {
  const lines = text.split(/\r?\n/);
  if (lines[0].trim() !== 'JASC-PAL') throw new Error('not JASC-PAL');
  const count = Number(lines[2]);
  const colors = [];
  for (let i = 0; i < count; i++) {
    const parts = lines[3 + i].trim().split(/\s+/);
    colors.push([Number(parts[0]), Number(parts[1]), Number(parts[2])]);
  }
  return colors;
}

/** Reads PNG dimensions via the IHDR header. */
function pngDims(buf) {
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const envs = readdirSync(srcDir).filter(f => {
  try { return readdirSync(join(srcDir, f)).includes('tiles.png'); } catch { return false; }
});

let okCount = 0;
for (const env of envs) {
  const inDir = join(srcDir, env);
  const outDir = join(outBase, env);
  mkdirSync(outDir, { recursive: true });

  // Raw copies
  copyFileSync(join(inDir, 'tiles.png'), join(outDir, 'tiles.png'));
  copyFileSync(join(inDir, 'map.bin'), join(outDir, 'map.bin'));

  // Optional anim
  if (existsSync(join(inDir, 'anim_tiles.png'))) {
    copyFileSync(join(inDir, 'anim_tiles.png'), join(outDir, 'anim_tiles.png'));
  }
  if (existsSync(join(inDir, 'anim_map.bin'))) {
    copyFileSync(join(inDir, 'anim_map.bin'), join(outDir, 'anim_map.bin'));
  }

  // Palette: standard palette.pal, otherwise the 1st .pal found (the stadium case, which
  // has several elite four variants with no default palette).
  const palFiles = readdirSync(inDir).filter(f => f.endsWith('.pal'));
  const palMain = palFiles.includes('palette.pal') ? 'palette.pal' : palFiles[0];
  if (!palMain) { console.warn(`[skip] ${env}: no palette`); continue; }
  const palText = readFileSync(join(inDir, palMain), 'utf8');
  const colors = parseJascPal(palText);
  writeFileSync(join(outDir, 'palette.json'), JSON.stringify({ colors }));

  // Meta: tilemap dimensions (deduced from map.bin and GBA assumptions)
  const mapBuf = readFileSync(join(inDir, 'map.bin'));
  const tileEntries = mapBuf.length / 2; // one u16 per entry
  // GBA battle bg: 32×32 tiles 8×8 = 1024 entries (256×256 px). If 2048 entries
  // = 32×64 (256×512), it is a layered atlas (front+back). We store the value.
  const tilesPng = readFileSync(join(inDir, 'tiles.png'));
  const tilesDims = pngDims(tilesPng);
  writeFileSync(join(outDir, 'meta.json'), JSON.stringify({
    tilemapEntries: tileEntries,
    tilesAtlas: tilesDims,
    paletteCount: colors.length,
    hasAnim: existsSync(join(inDir, 'anim_tiles.png')),
  }));

  okCount++;
}

// Global index for runtime use
const index = envs.map(e => ({ name: e, path: `battle_terrains/${e}` }));
writeFileSync(join(outBase, 'index.json'), JSON.stringify(index, null, 2));

console.log(`[extract-battle-terrains] ${okCount} terrains extracted → ${outBase}`);
console.log(`  → ${envs.join(', ')}`);
