import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
const resolveProject = (...parts) => resolveS2Path(localProjectRoot, ...parts);
// Extract: decomp `gBattleScriptsForMoveEffects[]` (data/battle_scripts_1.s)
// = table ORDERED index(EFFECT enum) → label BattleScript_Effect*. This is
// the 1:1 oracle for the effect→script ROUTING (underlying ALL moves:
// damaging AND status). Produces public/decomp/em/move-effect-scripts.json.
// Re-run via `npm run extract:move-effect-scripts`.
import { readFileSync, writeFileSync } from 'node:fs';

const DEC = resolveDecomp('');
const S = `${DEC}/data/battle_scripts_1.s`;
const EFF = `${DEC}/include/constants/battle_move_effects.h`;
const OUT = resolveProject('public/decomp/em/move-effect-scripts.json');

// EFFECT_* name → numeric value (index in the table).
const effSrc = readFileSync(EFF, 'utf8');
const effByNum = {};
for (const m of effSrc.matchAll(/^#define\s+(EFFECT_[A-Z0-9_]+)\s+(\d+)\s*$/gm)) {
  effByNum[Number(m[2])] = m[1];
}

// Table body: between `gBattleScriptsForMoveEffects::` and the 1st
// non-.4byte line (= end of the table).
const src = readFileSync(S, 'utf8');
const startM = src.match(/gBattleScriptsForMoveEffects::/);
if (!startM) { console.error('FATAL: gBattleScriptsForMoveEffects:: not found'); process.exit(1); }
const rest = src.slice(startM.index + startM[0].length);
const lines = rest.split(/\r?\n/);

const table = [];
for (const ln of lines) {
  const t = ln.trim();
  if (t === '') continue;                          // empty line = tolerated at the start
  const m = t.match(/^\.4byte\s+([A-Za-z0-9_]+)\s*(?:@\s*(\S+))?/);
  if (!m) break;                                    // 1st non-.4byte = end of table
  const idx = table.length;
  table.push({
    effect: idx,
    name: effByNum[idx] ?? m[2] ?? `EFFECT_${idx}`,
    label: m[1],
  });
}

writeFileSync(OUT, JSON.stringify(table, null, 0) + '\n');
console.log(`[extract move-effect-scripts] ${table.length} entries → ${OUT}`);
console.log(`  [0]=${table[0]?.name}:${table[0]?.label}  [last]=${table.at(-1)?.name}:${table.at(-1)?.label}`);
