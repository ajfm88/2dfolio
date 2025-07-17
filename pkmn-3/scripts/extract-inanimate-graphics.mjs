#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Extracts the `inanimate` flag of each OBJ_EVENT_GFX_* in the decomp.
 *
 * Sources:
 *   1. `src/data/object_events/object_event_graphics_info_pointers.h` :
 *      `[OBJ_EVENT_GFX_BIRCHS_BAG] = &gObjectEventGraphicsInfo_BirchsBag,`
 *   2. `src/data/object_events/object_event_graphics_info.h` :
 *      `const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_BirchsBag = {
 *           ... .inanimate = TRUE, ... };`
 *
 * Combines the 2 → mapping OBJ_EVENT_GFX_X → boolean.
 *
 * Why: for NPCs with `inanimate=TRUE` (Birch's bag, item ball, rocks,
 * signs, etc.), the decomp skips the movement actions (LOOK_AROUND,
 * ROTATE_*, WANDER_*) in the decomp's `MovementType_*`. Our code must do
 * the same, otherwise these objects "look around" like animated NPCs.
 *
 * Output: `public/decomp/em/inanimate-graphics.json`:
 *   { "OBJ_EVENT_GFX_BIRCHS_BAG": true, "OBJ_EVENT_GFX_YOUNGSTER": false, ... }
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outDirSrc = join(projectRoot, 'src', 'decomp', 'em');
const outDirPub = join(projectRoot, 'public', 'decomp', 'em');
mkdirSync(outDirSrc, { recursive: true });
mkdirSync(outDirPub, { recursive: true });

// 1. Parse pointers: [OBJ_EVENT_GFX_X] = &gObjectEventGraphicsInfo_Y,
const pointersFile = join(decompPath, 'src', 'data', 'object_events', 'object_event_graphics_info_pointers.h');
const pointersText = readFileSync(pointersFile, 'utf8');
const pointerRegex = /\[(OBJ_EVENT_GFX_\w+)\]\s*=\s*&gObjectEventGraphicsInfo_(\w+)/g;
const gfxToInfoName = {};
let m;
while ((m = pointerRegex.exec(pointersText)) !== null) {
  gfxToInfoName[m[1]] = m[2];
}

// 2. Parse info structs: gObjectEventGraphicsInfo_Y = { ... .inanimate = TRUE/FALSE, ... };
const infoFile = join(decompPath, 'src', 'data', 'object_events', 'object_event_graphics_info.h');
const infoText = readFileSync(infoFile, 'utf8');
// Match: const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_X = { ... };
const structRegex = /gObjectEventGraphicsInfo_(\w+)\s*=\s*\{([^}]+)\}/g;
const infoNameToInanimate = {};
while ((m = structRegex.exec(infoText)) !== null) {
  const infoName = m[1];
  const body = m[2];
  const inanimateMatch = body.match(/\.inanimate\s*=\s*(TRUE|FALSE)/);
  if (inanimateMatch) {
    infoNameToInanimate[infoName] = inanimateMatch[1] === 'TRUE';
  }
}

// 3. Compose
const out = {};
let countInanimate = 0;
let countAnimated = 0;
let countMissing = 0;
for (const [gfxId, infoName] of Object.entries(gfxToInfoName)) {
  if (!(infoName in infoNameToInanimate)) {
    countMissing++;
    continue;
  }
  out[gfxId] = infoNameToInanimate[infoName];
  if (out[gfxId]) countInanimate++;
  else countAnimated++;
}

// Alphabetical sort for a clean diff
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));

const json = JSON.stringify(sorted, null, 2);
writeFileSync(join(outDirSrc, 'inanimate-graphics.json'), json);
writeFileSync(join(outDirPub, 'inanimate-graphics.json'), json);

console.log(`[extract-inanimate] ${Object.keys(sorted).length} graphics mapped (${countInanimate} inanimate, ${countAnimated} animated, ${countMissing} skipped without struct)`);
console.log(`  → ${outDirSrc}/inanimate-graphics.json`);
console.log(`  → ${outDirPub}/inanimate-graphics.json`);
