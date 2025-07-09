#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-battle-bar.mjs
 * ----------------------
 * Extracts `gBattleInterfaceGfx_BattleBar` (= the `barFontGfx` buffer, the BOLD font of the
 * opponent's HP digits in DOUBLE battles) from the decomp to JSON `{ width, height, pixels }`
 * (RAW 4bpp indices 0-15), consumed at runtime by `battle_gfx_sfx_util.ts
 * LoadBattleBarGfx` (same route as `extract-keypad-icons.mjs` → keypad_icons.json).
 *
 * 1:1 decomp: `battle_bar.4bpp` IS NOT a source PNG. `graphics_file_rules.mk:89`
 * GENERATES it by concatenating 3 .4bpp files:
 *     battle_bar.4bpp = cat hpbar_anim_unused.4bpp numbers1.4bpp numbers2.4bpp
 * (= 18 + 11 + 12 = 41 tiles = 0x520 bytes). `graphics.c:169`:
 *     gBattleInterfaceGfx_BattleBar = INCGFX_U32("…/battle_bar.4bpp", ".lz")
 * then `battle_gfx_sfx_util.c:826 LoadBattleBarGfx`: LZDecompressWram(…, barFontGfx)
 * where barFontGfx = AllocZeroed(0x1000) → the 41 tiles occupy [0..0x520[, the rest = 0.
 *
 * Since the 3 components are 8 px high (= 1 row of tiles), `cat` of the tiled
 * streams == horizontal concatenation of the images: we produce ONE 328×8 image
 * (144 + 88 + 96) whose row-major tiling reproduces the barFontGfx buffer exactly.
 *
 * ⚠️ gbagfx TRAP (memory pitfall-gbagfx-grayscale-invert, paid for in `ee81459b`):
 *   - numbers1.png / numbers2.png = colorType 0 (GRAYSCALE) → gbagfx INVERTS:
 *     index = 15 - sample. (Verified: samples {8,13,15}→{7,2,0} → background=0 transparent,
 *     digit strokes = visible indices → correct font glyph.)
 *   - hpbar_anim_unused.png = colorType 3 (INDEXED) → RAW indices, NO inversion.
 * So we apply the inversion PER COMPONENT according to its colorType (as wallclock.ts
 * :351 and pokemon_storage_system.ts:634 do).
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// 1:1 graphics_file_rules.mk:89 — concatenation order (hpbar → numbers1 → numbers2).
const GFXDIR = resolveDecomp('graphics/battle_interface');
const COMPONENTS = ['hpbar_anim_unused.png', 'numbers1.png', 'numbers2.png'];
const OUT = resolve(__dirname, '../public/decomp/em/battle_interface/battle_bar.json');

/** Parses a 4bpp PNG colorType 0 (grayscale) OR 3 (indexed) → FINAL 4bpp indices
 *  (number[][]). For colorType 0, applies the gbagfx inversion `index = 15 - sample`.
 *  Self-contained (zlib built-in). Derived from extract-keypad-icons.mjs (parsePngRawIndices)
 *  + colorType 0 grayscale extension. */
function parsePng4bppFinalIndices(path) {
  const buf = readFileSync(path);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`not a PNG: ${path}`);
  let off = 8, W = 0, H = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { W = data.readUInt32BE(0); H = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; }
    else if (type === 'IDAT') { idat.push(data); }
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 4) throw new Error(`bitDepth ${bitDepth} != 4 expected: ${path}`);
  if (colorType !== 0 && colorType !== 3) throw new Error(`colorType ${colorType} not supported (expected 0 or 3): ${path}`);
  const invert = colorType === 0; // grayscale → gbagfx index = 15 - sample
  const raw = inflateSync(Buffer.concat(idat));
  const stride = Math.ceil((W * bitDepth) / 8);
  const bpp = 1; // filtering bpp for ≤8bit
  const out = Buffer.alloc(stride * H);
  for (let y = 0; y < H; y++) {
    const ft = raw[y * (stride + 1)];
    const srcRow = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = (x >= bpp && y > 0) ? out[(y - 1) * stride + x - bpp] : 0;
      let v = srcRow[x];
      if (ft === 1) v = (v + a) & 0xff;
      else if (ft === 2) v = (v + b) & 0xff;
      else if (ft === 3) v = (v + ((a + b) >> 1)) & 0xff;
      else if (ft === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        const pr = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
        v = (v + pr) & 0xff;
      }
      out[y * stride + x] = v;
    }
  }
  const pixels = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const byte = out[y * stride + (x >> 1)];
      let idx = (x & 1) ? (byte & 0x0f) : (byte >> 4);
      if (invert) idx = 15 - idx;
      row.push(idx);
    }
    pixels.push(row);
  }
  return { W, H, colorType, pixels };
}

// ── Loads + concatenates the 3 components horizontally (all H=8 = 1 row of tiles). ──
const parts = COMPONENTS.map((name) => {
  const p = resolve(GFXDIR, name);
  if (!existsSync(p)) { console.error('[extract-battle-bar] PNG missing:', p); process.exit(1); }
  return { name, ...parsePng4bppFinalIndices(p) };
});

const H = parts[0].H;
if (parts.some((p) => p.H !== H)) {
  console.error('[extract-battle-bar] inconsistent heights:',parts.map((p) => `${p.name}=${p.H}`).join(' '));
  process.exit(1);
}
if (H !== 8) {
  console.error(`[extract-battle-bar] height ${H} != 8 (each component must be 1 row of tiles)`);
  process.exit(1);
}

const width = parts.reduce((s, p) => s + p.W, 0);
const pixels = [];
for (let y = 0; y < H; y++) {
  const row = [];
  for (const p of parts) row.push(...p.pixels[y]);
  pixels.push(row);
}

const tiles = (width / 8) * (H / 8);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ width, height: H, pixels }));

const uniq = [...new Set(pixels.flat())].sort((a, b) => a - b);
console.log(`[extract-battle-bar] written ${OUT}`);
console.log(`  components: ${parts.map((p) => `${p.name}(ct${p.colorType},${p.W / 8}t)`).join(' + ')}`);
console.log(`  → image ${width}×${H} = ${tiles} tiles (0x${(tiles * 32).toString(16)} bytes) — unique idx=${JSON.stringify(uniq)}`);
