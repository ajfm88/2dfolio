const { decompRoot: getDecompRoot, projectRoot: localProjectRoot } = require('./lib/decomp-root.cjs');
const { resolve: resolveS2Path } = require('node:path');
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
const resolveProject = (...parts) => resolveS2Path(localProjectRoot, ...parts);
// Generates src/engine/decomp-data/include/constants/berry-data.ts 1:1 from berry.h.
const fs = require('fs');
const SRC = resolveDecomp('include/constants/berry.h');
const OUT = resolveProject('src/engine/decomp-data/include/constants/berry-data.ts');

const h = fs.readFileSync(SRC, 'utf8');
const defRe = /^#define\s+(BERRY_TREE_ROUTE_[A-Z0-9_]+|BERRY_STAGE_[A-Z_]+|BERRY_TREES_COUNT|FIRST_BERRY_INDEX|LAST_BERRY_INDEX)\s+(\d+)/;

const stages = [], trees = [], misc = [];
for (const line of h.split(/\r?\n/)) {
  const m = line.match(defRe);
  if (!m) continue;
  const [, name, val] = m;
  if (name.startsWith('BERRY_TREE_ROUTE_')) trees.push([name, val]);
  else if (name.startsWith('BERRY_STAGE_')) stages.push([name, val]);
  else misc.push([name, val]);
}

let out = '';
out += '// Ported 1:1 (by hand via scripts/gen-berry-constants.cjs) from:\n';
out += '//   refs/pokeemeraude/include/constants/berry.h\n';
out += '// Berry patch constants (BERRY_TREE_ROUTE_*) + growth stages.\n';
out += '// Regenerate: node scripts/gen-berry-constants.cjs\n\n';

out += '// ─── Growth stages (BERRY_STAGE_*) ──────────────────────────────────────────\n';
for (const [n, v] of stages) out += `export const ${n} = ${v};\n`;
out += '\n// ─── Misc ───────────────────────────────────────────────────────────────────\n';
for (const [n, v] of misc) out += `export const ${n} = ${v};\n`;

out += '\n// ─── Berry patch IDs (BERRY_TREE_ROUTE_*) ───────────────────────────────────\n';
for (const [n, v] of trees) out += `export const ${n} = ${v};\n`;

out += '\n/** Lookup constant name → id (= resolution of `trainer_sight_or_berry_tree_id`\n';
out += ' *  of the berry tree object events + setberrytree). */\n';
out += 'export const BERRY_TREE_ID_BY_NAME: Readonly<Record<string, number>> = {\n';
for (const [n, v] of trees) out += `  ${n}: ${v},\n`;
out += '};\n';

fs.writeFileSync(OUT, out);
console.log(`OK : ${trees.length} BERRY_TREE_ROUTE + ${stages.length} stages written to ${OUT}`);
