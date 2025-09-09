#!/usr/bin/env node
const { decompRoot: getDecompRoot, projectRoot: localProjectRoot } = require('./decomp-root.cjs');
const { resolve: resolveS2Path } = require('node:path');
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * lib/decomp-constants.cjs — decomp constant resolver for the byte-VM compiler
 * (build-time CJS). Resolves at compile time any script arg
 * (`FLAG_X`, `ITEM_X`, `VAR_RESULT`, `SPECIES_X`, `MSGBOX_DEFAULT`, `DIR_NORTH`,
 * `TRUE`, `TRAINER_BATTLE_SINGLE`, `CONTEST_RANK_MASTER`, …) to a numeric value.
 *
 * Primary source = the decomp's `.h` files (`include/constants/*.h` + some
 * include/*.h), parsed for `#define NAME <expr>` then resolved iteratively
 * (numeric, hex, `<<`, `|`, `+`, `-`, parentheses, refs to other consts).
 * Canonical source = the decomp itself → full coverage, zero dependency on the
 * auto-extracted .ts files. Supplements (if a key is missing): local constants of
 * event.inc (`STD_*`, `MSGBOX_*`, `YES/NO`, `NO_MUSIC`) + JSON dumps.
 *
 * API : { resolve(name)->number|undefined, has(name)->bool, count, table }.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const DECOMP = resolveDecomp('');

// raw[name] = raw expression (string); resolved in several passes.
const raw = Object.create(null);
const table = Object.create(null);

function addRaw(name, expr, override = true) {
  if (!override && (raw[name] !== undefined || table[name] !== undefined)) return;
  raw[name] = expr.trim();
}

// ── 1. #define from the decomp's .h files ────────────────────────────────────
function parseHeaderDefines(file) {
  const txt = fs.readFileSync(file, 'utf8');
  // Line by line (otherwise `\s+` crosses the `\n`: a valueless guard `#define GUARD_X`
  // would swallow the next definition). #define NAME expr; rejects
  // function-like macros `#define NAME(args)`.
  const re = /^\s*#define\s+([A-Za-z_]\w*)[ \t]+(.+?)\s*$/;
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(re);
    if (!m) continue;
    let expr = m[2].replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '').trim();
    if (expr === '') continue;
    addRaw(m[1], expr);
  }
}
// Parses the C `enum { A, B = 5, C, ... }`: each member becomes a const.
// Value expressed as `(<previous member> + 1)` (or the explicit value) →
// the iterative resolver computes it. `override=false`: never overwrites a #define
// (so it can ONLY resolve unknown names, never break a compile that works).
function parseEnums(file) {
  const txt = fs.readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')      // block comments
    .replace(/\/\/.*$/gm, '');             // line comments
  // enum body (no nested `{}` in a C enum); tolerates `enum Name`.
  const reEnum = /\benum\b[^\{;]*\{([^}]*)\}/g;
  let mm;
  while ((mm = reEnum.exec(txt))) {
    let prev = null;
    for (const rawMember of mm[1].split(',')) {
      const member = rawMember.trim();
      if (!member) continue;
      const eq = member.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if (eq) { addRaw(eq[1], eq[2].trim(), false); prev = eq[1]; continue; }
      const nm = member.match(/^([A-Za-z_]\w*)$/);
      if (!nm) { prev = null; continue; } // unexpected form → breaks the auto-increment
      addRaw(nm[1], prev === null ? '0' : `(${prev} + 1)`, false);
      prev = nm[1];
    }
  }
}
function listHeaders(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.h')).map((f) => path.join(dir, f));
}
for (const f of listHeaders(path.join(DECOMP, 'include/constants'))) { parseHeaderDefines(f); parseEnums(f); }
// a few include/*.h files carrying constants used in scripts
for (const extra of ['include/global.h', 'include/constants/event_objects.h']) {
  const p = path.join(DECOMP, extra);
  if (fs.existsSync(p)) { parseHeaderDefines(p); parseEnums(p); }
}

// ── 2. local constants of event.inc (`NAME = RHS`, `.set NAME, RHS`) ──────────
{
  const txt = fs.readFileSync(path.join(DECOMP, 'asm/macros/event.inc'), 'utf8');
  const re1 = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*([^@]+?)\s*(?:@.*)?$/;
  const re2 = /^\s*\.set\s+([A-Z_][A-Z0-9_]*)\s*,\s*([^@]+?)\s*(?:@.*)?$/;
  for (const line of txt.split(/\r?\n/)) {
    let m;
    if ((m = line.match(re1))) addRaw(m[1], m[2], false);
    else if ((m = line.match(re2))) addRaw(m[1], m[2], false);
  }
}

// ── 2b. local `.set NAME, EXPR` aliases of the data/scripts/*.inc scripts ─────
// (e.g. obtain_item.inc: `.set ITEMID, VAR_0x8000` / `.set AMOUNT, VAR_0x8001`,
//  berry_blender: `.set NUM_OPPONENTS, VAR_0x8009`). Stripped at JSON extraction
//  → the compiler never sees them; we resolve them from the decomp source.
//  Only `.set` (not `NAME = RHS`, too ambiguous in script bodies).
{
  const scriptsDir = path.join(DECOMP, 'data/scripts');
  const reSet = /^\s*\.set\s+([A-Z_][A-Z0-9_]*)\s*,\s*([^@]+?)\s*(?:@.*)?$/;
  if (fs.existsSync(scriptsDir)) {
    for (const f of fs.readdirSync(scriptsDir).filter((x) => x.endsWith('.inc'))) {
      const txt = fs.readFileSync(path.join(scriptsDir, f), 'utf8');
      for (const line of txt.split(/\r?\n/)) {
        const m = line.match(reSet);
        if (m) addRaw(m[1], m[2], false);
      }
    }
  }
}

// ── 3. manual ────────────────────────────────────────────────────────────────
table['TRUE'] = 1;
table['FALSE'] = 0;
table['NULL'] = 0;   // null pointer (e.g. `message NULL` → uses ctx->data[0])
// STR_VAR_1/2/3 = buffer index 0/1/2 (cf. event.inc:1070 + apprentice.inc:94).
// The assembler already handles them for the `stringvar` arg type; but some macros
// (apprentice_buff, dome) fall into the `.else setvar X, \stringvar` branch
// not evaluated at extraction → STR_VAR_1 arrives as a setvar/copyvar arg. Value
// identical (0/1/2) in both branches → global resolution is safe.
table['STR_VAR_1'] = 0;
table['STR_VAR_2'] = 1;
table['STR_VAR_3'] = 2;
// METLOC_*: auto-generated constants (region_map_sections) absent from the .h files of the
// snapshot; canonical values from src/data/region_map/region_map_sections.constants.json.txt.
table['METLOC_SPECIAL_EGG'] = 0xFD;
table['METLOC_IN_GAME_TRADE'] = 0xFE;
table['METLOC_FATEFUL_ENCOUNTER'] = 0xFF;
// NUM_ALTERING_CAVE_TABLES: generated at build time since pret ac35f6695,
// absent from both pinned checkouts. Value from
// ac35f6695^:include/constants/wild_encounter.h. Nine MAP_ALTERING_CAVE
// encounter tables in src/data/wild_encounters.json.
table['NUM_ALTERING_CAVE_TABLES'] = 9;

// ── Iterative resolution of the raw expressions ──────────────────────────────
function evalExpr(expr) {
  let s = String(expr).trim();
  if (s === '') return undefined;
  // unwraps parentheses enclosing everything
  while (s[0] === '(') {
    let d = 0, j = -1;
    for (let i = 0; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')') { if (--d === 0) { j = i; break; } } }
    if (j === s.length - 1) s = s.slice(1, j).trim(); else break;
  }
  // simple token
  if (/^-?\d+$/.test(s)) return parseInt(s, 10) | 0;
  if (/^0x[0-9a-fA-F]+$/.test(s)) return parseInt(s, 16);
  if (table[s] !== undefined) return table[s];
  // operators from least to most binding: | , << , +/- , */ (a single op is enough here)
  for (const op of ['|', '<<', '+', '-', '*', '/', '%']) {
    const parts = splitTop(s, op);
    if (parts.length > 1) {
      let acc = null;
      for (const p of parts) {
        const v = evalExpr(p);
        if (v === undefined) return undefined;
        if (acc === null) acc = v;
        else if (op === '|') acc |= v;
        else if (op === '<<') acc <<= v;
        else if (op === '+') acc += v;
        else if (op === '-') acc -= v;
        else if (op === '*') acc = Math.imul(acc, v);
        else if (op === '/') acc = (acc / v) | 0;
        else if (op === '%') acc = acc % v;
      }
      return acc | 0;
    }
  }
  return undefined;
}
/** split at top level (outside parentheses) on an operator (string). */
function splitTop(s, op) {
  const parts = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') d++; else if (c === ')') d--;
    else if (d === 0 && s.startsWith(op, i)) {
      // avoids confusing `<<` with `<`; and a leading unary `-`
      if (op === '-' && (i === st || /[+\-*/<|(]\s*$/.test(s.slice(st, i)))) continue;
      parts.push(s.slice(st, i)); st = i + op.length; i += op.length - 1;
    }
  }
  parts.push(s.slice(st));
  return parts.map((x) => x.trim()).filter((x) => x !== '');
}

// passes until a fixed point
let changed = true, pass = 0;
while (changed && pass < 12) {
  changed = false; pass++;
  for (const [name, expr] of Object.entries(raw)) {
    if (table[name] !== undefined) continue;
    const v = evalExpr(expr);
    if (typeof v === 'number' && Number.isFinite(v)) { table[name] = v; changed = true; }
  }
}

// ── 4. JSON supplements (missing keys only) ──────────────────────────────────
function loadJson(rel) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'public/decomp/em', rel), 'utf8')); } catch { return null; }
}
for (const rel of ['constants.json', 'flags-vars.json']) {
  const j = loadJson(rel);
  if (!j) continue;
  for (const ns of Object.values(j)) if (ns && typeof ns === 'object')
    for (const [k, v] of Object.entries(ns)) if (typeof v === 'number' && table[k] === undefined) table[k] = v;
}

// ── 6. generated / indexed namespaces (LAYOUT, HEAL_LOCATION) ────────────────
// LAYOUT_*: value = index+1 in gMapLayouts (1-based; LAYOUT_NONE=0).
{
  const li = loadJson('layouts-index.json');
  const arr = li && (li.layouts || li);
  if (Array.isArray(arr)) arr.forEach((l, i) => { if (l && l.id && table[l.id] === undefined) table[l.id] = i + 1; });
}
// HEAL_LOCATION_*: value = index+1 in sHealLocations (GetHealLocation: id-1).
{
  try {
    const hl = JSON.parse(fs.readFileSync(path.join(DECOMP, 'src/data/heal_locations.json'), 'utf8'));
    (hl.heal_locations || []).forEach((h, i) => { if (h && h.id && table[h.id] === undefined) table[h.id] = i + 1; });
  } catch { /* missing */ }
}

// ── 7. assembler constants local to the maps (`.set NAME, val` / `NAME = val`
//       at the top of data/maps/<Map>/scripts.inc — e.g. NO_DRAW, BET_AMOUNT_5) ──
{
  const mapsDir = path.join(DECOMP, 'data/maps');
  let added = 0;
  if (fs.existsSync(mapsDir)) {
    for (const m of fs.readdirSync(mapsDir)) {
      const inc = path.join(mapsDir, m, 'scripts.inc');
      let txt; try { txt = fs.readFileSync(inc, 'utf8'); } catch { continue; }
      for (const line of txt.split(/\r?\n/)) {
        let mm;
        if ((mm = line.match(/^\s*\.set\s+([A-Za-z_]\w*)\s*,\s*([^@]+?)\s*(?:@.*)?$/)) ||
            (mm = line.match(/^\s*([A-Za-z_]\w*)\s*=\s*([^@]+?)\s*(?:@.*)?$/))) {
          const nm = mm[1];
          if (table[nm] !== undefined) continue;          // never clobber a global
          const v = evalExpr(mm[2]);
          if (typeof v === 'number' && Number.isFinite(v)) { table[nm] = v; added++; }
        }
      }
    }
  }
}

// ── 8. named TM/HM items (ITEM_TM_<MOVE>/ITEM_HM_<MOVE>) ─────────────────────
// The decomp uses these names in the scripts but does not #define them in
// include/ (data/scripts via the TM/HM list). Canonical relation: ITEM_TM_<MOVE>
// = ITEM_TM01 + (number of the TM that teaches MOVE − 1). Faithful resolution (not an
// invention) from tm-hm.json.
{
  const tm = loadJson('tm-hm.json');
  const base = { TM: table['ITEM_TM01'], HM: table['ITEM_HM01'] };
  if (tm && tm.moves) {
    for (const [key, moveConst] of Object.entries(tm.moves)) {
      const m = key.match(/^(TM|HM)(\d+)$/);
      if (!m || base[m[1]] === undefined || typeof moveConst !== 'string') continue;
      const suffix = moveConst.replace(/^MOVE_/, '');
      const itemName = `ITEM_${m[1]}_${suffix}`;
      const v = base[m[1]] + (parseInt(m[2], 10) - 1);
      if (table[itemName] === undefined) table[itemName] = v;
    }
  }
}

// ── 9. MAP_* constants (= (groupIndex << 8) | numIndex) ──────────────────────
// include/constants/map_groups.h is auto-generated (empty in the snapshot). We
// rebuild MAP_<NAME> from data/maps/map_groups.json (group_order + maps
// per group) + the `id` MAP_* of each map.json. Enables MAP_NUM()/MAP_GROUP().
{
  try {
    const mg = JSON.parse(fs.readFileSync(path.join(DECOMP, 'data/maps/map_groups.json'), 'utf8'));
    (mg.group_order || []).forEach((groupName, g) => {
      const maps = mg[groupName] || [];
      maps.forEach((mapName, num) => {
        let id;
        try { id = JSON.parse(fs.readFileSync(path.join(DECOMP, 'data/maps', mapName, 'map.json'), 'utf8')).id; } catch { /* skip */ }
        if (id && table[id] === undefined) table[id] = ((g << 8) | num);
      });
    });
  } catch { /* map_groups missing */ }
}

function resolve(name) {
  if (name == null) return undefined;
  const s = String(name).trim();
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  if (/^0x[0-9a-fA-F]+$/.test(s)) return parseInt(s, 16);
  if (table[s] !== undefined) return table[s];
  // function-like macros MAP_NUM(map)=(map&0xFF) / MAP_GROUP(map)=(map>>8) (constants/maps.h)
  let mm;
  if ((mm = s.match(/^MAP_NUM\s*\(\s*(.+?)\s*\)$/))) { const v = resolve(mm[1]); return v === undefined ? undefined : (v & 0xFF); }
  if ((mm = s.match(/^MAP_GROUP\s*\(\s*(.+?)\s*\)$/))) { const v = resolve(mm[1]); return v === undefined ? undefined : (v >> 8); }
  // ITEM_TO_BERRY(itemId)=((itemId - FIRST_BERRY_INDEX) + 1) (constants/items.h)
  if ((mm = s.match(/^ITEM_TO_BERRY\s*\(\s*(.+?)\s*\)$/))) {
    const v = resolve(mm[1]); const fb = resolve('FIRST_BERRY_INDEX');
    return (v === undefined || fb === undefined) ? undefined : ((v - fb) + 1);
  }
  // arithmetic expression (e.g. `(NUM_X - 1)`, `(BET_5 * 2)`, `(1 << 3)`, modulo)
  if (/[()+\-*/<|%]/.test(s)) return evalExpr(s);
  return undefined;
}
function has(name) { return resolve(name) !== undefined; }

module.exports = { resolve, has, table, get count() { return Object.keys(table).length; } };

if (require.main === module) {
  const probes = ['TRUE', 'FALSE', 'FLAG_TEMP_1', 'ITEM_POTION', 'VAR_RESULT', 'MSGBOX_DEFAULT',
    'MOVE_TACKLE', 'SPECIES_ZIGZAGOON', 'DIR_NORTH', 'TRAINER_BATTLE_SINGLE',
    'TRAINER_BATTLE_CONTINUE_SCRIPT', 'VARS_START', 'VARS_END', 'SPECIAL_VARS_START',
    'STD_OBTAIN_ITEM', 'YES', 'NO', 'NO_MUSIC', 'LOCALID_PLAYER', 'CONTEST_RANK_MASTER',
    'FLAG_BADGE01_GET', 'CONTEST_TYPE_NPC_MASTER', 'B_OUTCOME_WON'];
  console.log(`=== decomp-constants (CJS): ${module.exports.count} constants (pass=${pass}) ===`);
  for (const p of probes) console.log(`  ${p} = ${resolve(p)}`);
  const missing = probes.filter((p) => resolve(p) === undefined);
  console.log(missing.length ? `\n⚠️  unresolved: ${missing.join(', ')}` : `\n✅ all probes resolved.`);
}
