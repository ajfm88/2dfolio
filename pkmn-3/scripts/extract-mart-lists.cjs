const { decompRoot: getDecompRoot, projectRoot: localProjectRoot } = require('./lib/decomp-root.cjs');
const { resolve: resolveS2Path } = require('node:path');
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
const resolveProject = (...parts) => resolveS2Path(localProjectRoot, ...parts);
/**
 * extract-mart-lists.cjs — fetches the item lists of the Pokémarts from the
 * decomp. The script extractor (JSON per map) keeps only the OPCODES; it has
 * dropped the `.2byte ITEM_*` lines that make up each shop list. This
 * script rescans the `.inc` files of the decomp and rebuilds, for each LABEL of
 * list (ended by `pokemartlistend`), the array of item constants.
 *
 * Output: public/decomp/em/mart-lists.json = { "<Label>": ["ITEM_X", ...], ... }
 *
 * 1:1 decomp: these arrays are the `.2byte ITEM_*` of `data/maps/<X>/scripts.inc`.
 */
const fs = require('fs');
const path = require('path');

const DECOMP = resolveDecomp('');
const OUT = resolveProject('public/decomp/em/mart-lists.json');

/** Recursive list of the .inc files under a folder. */
function walkInc(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkInc(p, acc);
    else if (entry.name.endsWith('.inc')) acc.push(p);
  }
  return acc;
}

const files = walkInc(path.join(DECOMP, 'data'), []);
const result = {};

for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  let curLabel = null;
  let pending = [];
  for (let raw of lines) {
    const line = raw.trim();
    if (line === '' || line.startsWith('@') || line.startsWith('.align')) continue;
    let m;
    if ((m = line.match(/^(\w+):/))) {
      // New label → closes any list in progress that was not terminated (safety).
      curLabel = m[1];
      pending = [];
    } else if ((m = line.match(/^\.2byte\s+([A-Za-z0-9_]+)/))) {
      pending.push(m[1]);
    } else if (/^pokemartlistend\b/.test(line)) {
      if (curLabel && pending.length) result[curLabel] = pending;
      pending = [];
    } else {
      // Any other opcode/directive → we are not in a data array.
      if (pending.length) pending = [];
    }
  }
}

const labels = Object.keys(result).sort();
fs.writeFileSync(OUT, JSON.stringify(result, null, 0) + '\n');
console.log(`Wrote ${labels.length} mart lists → ${OUT}`);
for (const l of labels) console.log(`  ${l} : [${result[l].join(', ')}]`);
