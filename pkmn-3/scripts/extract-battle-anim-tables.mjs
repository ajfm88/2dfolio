#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Extracts the 4 battle-anim pointer tables of the decomp
 * (`data/battle_anim_scripts.s`) to JSON:
 *   gBattleAnims_Moves[MOVES_COUNT]            — per move ID
 *   gBattleAnims_StatusConditions[]            — B_ANIM_STATUS_* (PSN/CONFUSION/...)
 *   gBattleAnims_General[]                     — B_ANIM_* general (visible statuses, ball throw...)
 *   gBattleAnims_Special[]                     — B_ANIM_SPECIAL (level up, ball throw...)
 *
 * Output: public/decomp/em/battle_anims/anim-tables.json
 *   { "moves": ["Move_NONE", ...], "statusConditions": [...], "general": [...], "special": [...] }
 *
 * The names = labels of the bytecode (battle_anim_scripts-bytecode.ts LABELS) →
 * the interpreter resolves table[index] → LABELS[name] → offset.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const src = readFileSync(resolveDecomp('data', 'battle_anim_scripts.s'), 'utf8');

function extractTable(name) {
  const re = new RegExp(`^${name}::\\s*$`, 'm');
  const m = src.match(re);
  if (!m) throw new Error(`table ${name} not found`);
  const start = m.index + m[0].length;
  const out = [];
  for (const line of src.slice(start).split('\n')) {
    const t = line.trim();
    if (t === '' || t.startsWith('@')) continue;
    const d = t.match(/^\.4byte\s+(.+)$/);
    if (!d) break; // end of the table (next label/section)
    for (const ref of d[1].split(',')) {
      const r = ref.trim().split('@')[0].trim();
      if (r) out.push(r);
    }
  }
  return out;
}

const tables = {
  moves: extractTable('gBattleAnims_Moves'),
  statusConditions: extractTable('gBattleAnims_StatusConditions'),
  general: extractTable('gBattleAnims_General'),
  special: extractTable('gBattleAnims_Special'),
};
const outPath = resolve(projectRoot, 'public', 'decomp', 'em', 'battle_anims', 'anim-tables.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(tables, null, 1));
console.log('anim-tables.json :', Object.entries(tables).map(([k, v]) => `${k}=${v.length}`).join(', '));
