#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Copies the assets of the Pokémon Emerald intro cutscene.
 *
 * Source: `decomps/pokeemeraude/graphics/intro/`
 *   - copyright.png + copyright.bin
 *   - scene_1/  → GF logo + Flygon silhouette + pan-up
 *   - scene_2/  → bicycle + Pokémon + parallax landscape
 *   - scene_3/  → battle Groudon/Kyogre → Rayquaza
 *
 * Output: `public/decomp/em/intro/<scene>/<file>`
 *
 * No transformation: the PNG/pal/bin files are copied as they are (the Phaser rendering
 * composes them at runtime, cf. the rule "no pre-rendering").
 *
 * Cf. DEV_LOG session 34 (IntroScene), DECOMP_MAP.md section "Boot sequence".
 */
import { readdirSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const srcDir = resolveDecomp('graphics', 'intro');
const dstDir = join(projectRoot, 'public', 'decomp', 'em', 'intro');

mkdirSync(dstDir, { recursive: true });

const ALLOWED_EXT = new Set(['.png', '.pal', '.bin']);
let copied = 0;

function copyDir(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const sp = join(src, entry.name);
    const dp = join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(sp, dp);
    } else if (entry.isFile()) {
      const ext = entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase();
      if (!ALLOWED_EXT.has(ext)) continue;
      copyFileSync(sp, dp);
      copied++;
    }
  }
}

if (!existsSync(srcDir)) {
  console.error('[intro] decomp not found:', srcDir);
  process.exit(1);
}
copyDir(srcDir, dstDir);
console.log(`[intro] ${copied} files copied to ${dstDir.replace(projectRoot + '\\', '')}`);
