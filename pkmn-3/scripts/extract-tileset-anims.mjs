#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Extracts the tileset animation metadata from the decomp +
 * scans `metatiles.bin` to find which metatiles use the animated tile slots
 * (water, flower, etc.).
 *
 * Output: `public/decomp/em/tileset-anims.json`
 *   {
 *     general: {
 *       water: { vramStart: 432, numTiles: 30, frames: 8, periodFrames: 16, framesPath: "tilesets/primary/general/anim/water" },
 *       flower: { vramStart: 508, numTiles: 4, frames: 4, frameSeq: [0,1,0,2], periodFrames: 16, framesPath: "..." }
 *     },
 *     // Mapping metatileId → which anim affects which sub-tiles
 *     general_animated_metatiles: {
 *       "32": [{ animName: "water", subTileIdx: 0, vramTile: 432 }, ...],
 *       ...
 *     }
 *   }
 *
 * See DECOMP_ORIGIN_FILES.md F. World/Map.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'tileset-anims.json');
mkdirSync(dirname(outPath), { recursive: true });

// ─── 1. Animations metadata for the 'general' tileset (the most used) ──────
// See src/tileset_anims.c TilesetAnim_General lines 632-644
//
// NOTE: we include ONLY water + flower. sand_water_edge and waterfall are
// disabled because their tile slots (464-473, 496-501) are used in
// "edge" metatiles that appear far from the water (path borders, etc.).
// Without these metatiles being naturally adjacent to the water, the animation shows up as
// "yellow/blue blobs" on normal paths.
// TODO: to re-enable them, cross with metatile_attributes to keep only
// the metatiles with MB_WATER or similar.
const generalAnims = {
  water: {
    vramStart: 432,
    numTiles: 30,
    frames: 8,
    framesPath: 'tilesets/primary/general/anim/water',
    periodMs: Math.round(16 / 60 * 1000), // 16 frames @ 60fps = 267ms
  },
  flower: {
    vramStart: 508,
    numTiles: 4,
    frames: 3,
    frameSeq: [0, 1, 0, 2], // non-sequential cycle, see gTilesetAnims_General_Flower line 82
    framesPath: 'tilesets/primary/general/anim/flower',
    periodMs: Math.round(16 / 60 * 1000),
  },
};

// ─── 2. Parse metatiles.bin to find the metatiles using these VRAM slots ────────
// metatiles.bin format: 16 bytes per metatile = 4 sub-tiles × 4 bytes
//   each sub-tile = u16 tile attributes (10 bits tileId + flips + palette) + u16 ?
// In reality it is 8 bytes per metatile = 4 sub-tiles × u16:
//   bits 0-9 = tile_id (0-1023)
//   bit 10 = flip_horiz
//   bit 11 = flip_vert
//   bits 12-15 = palette index
// + 8 bytes for the top layer → 16 bytes total

function parseMetatilesBin(path) {
  const buf = readFileSync(path);
  const numMetatiles = buf.length / 16;
  const result = []; // result[metatileId] = { lower: [tileId,...×4], upper: [tileId,...×4] }
  for (let mt = 0; mt < numMetatiles; mt++) {
    const lower = [], upper = [];
    for (let i = 0; i < 4; i++) {
      const offsetLow = mt * 16 + i * 2;
      const offsetUp = mt * 16 + 8 + i * 2;
      const valLow = buf[offsetLow] | (buf[offsetLow + 1] << 8);
      const valUp = buf[offsetUp] | (buf[offsetUp + 1] << 8);
      lower.push(valLow & 0x3FF);
      upper.push(valUp & 0x3FF);
    }
    result.push({ lower, upper });
  }
  return result;
}

const metatilesBinPath = join(decompPath, 'data/tilesets/primary/general/metatiles.bin');
const generalMetatiles = parseMetatilesBin(metatilesBinPath);

// ─── 3. Scan: for each metatile, find the sub-tiles in the animated VRAM ranges ──
const animatedMetatiles = {};
for (let mtId = 0; mtId < generalMetatiles.length; mtId++) {
  const mt = generalMetatiles[mtId];
  const hits = [];
  for (let layer = 0; layer < 2; layer++) {
    const tiles = layer === 0 ? mt.lower : mt.upper;
    for (let subIdx = 0; subIdx < 4; subIdx++) {
      const tileId = tiles[subIdx];
      for (const [animName, anim] of Object.entries(generalAnims)) {
        if (tileId >= anim.vramStart && tileId < anim.vramStart + anim.numTiles) {
          hits.push({
            animName,
            layer: layer === 0 ? 'lower' : 'upper',
            subTileIdx: subIdx,         // 0=top-left, 1=top-right, 2=bottom-left, 3=bottom-right
            vramTile: tileId,
            tileOffsetInAnim: tileId - anim.vramStart, // position in the animation's tile range
          });
        }
      }
    }
  }
  if (hits.length > 0) animatedMetatiles[mtId] = hits;
}

const out = {
  tilesets: { general: generalAnims },
  general_animated_metatiles: animatedMetatiles,
};

writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log('[tileset-anims]', {
  general_metatile_count: generalMetatiles.length,
  animated_metatiles_count: Object.keys(animatedMetatiles).length,
  sample: Object.entries(animatedMetatiles).slice(0, 5).map(([id, hits]) => ({ id, hits: hits.length, anims: [...new Set(hits.map(h => h.animName))] })),
  output: outPath,
});
