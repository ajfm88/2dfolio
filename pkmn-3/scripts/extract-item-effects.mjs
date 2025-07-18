import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
const resolveProject = (...parts) => resolveS2Path(localProjectRoot, ...parts);
// 1:1 extraction of the item effect tables (gItemEffectTable) from the
// decomp. Source of truth:
//   include/constants/item_effects.h   (#defines ITEM0..ITEM6 + macros)
//   include/constants/items.h          (ITEM_X -> numeric id)
//   src/data/pokemon/item_effects.h    (gItemEffect_X[size]={...} + table)
//
// The trainer AI subsystem (ShouldUseItem / GetAI_ItemType /
// GetItemEffectParamOffset) reads `gItemEffectTable[item - ITEM_POTION]` =
// an exact `const u8 itemEffect[]`. The old `item-effects.json` is NOT
// 1:1 (it drops the OR-combined values: e.g. gItemEffect_Revive has
// `[4] = ITEM4_REVIVE | ITEM4_HEAL_HP` but the old JSON keeps only
// ITEM4_REVIVE). This script produces the REAL compiled byte sequence
// (OR / 1<<n / (u8)-N / negatives→u8 / macros resolved) → numeric JSON
// `item-effects-bytes.json` indexed by absolute itemId (= gItemEffectTable
// [itemId - ITEM_POTION]). Used by a separate read-only 1:1 audit.
import { readFileSync, writeFileSync } from 'node:fs';

const DEC = resolveDecomp('');
const IE_CONST = `${DEC}/include/constants/item_effects.h`;
const ITEMS = `${DEC}/include/constants/items.h`;
const IE_DATA = `${DEC}/src/data/pokemon/item_effects.h`;
const OUT = resolveProject('public/decomp/em/item-effects-bytes.json');

const u8 = (n) => ((n % 256) + 256) % 256;

// ─── 1) Symbol table ITEM0..ITEM6 (item_effects.h #defines) ───────────────
// Defined in order; some reference the earlier ones
// (ITEM3_STATUS_ALL = OR of ITEM3_*, ITEM5_FRIENDSHIP_ALL = OR of ITEM5_*).
const sym = new Map();

/** Removes one (and only one at a time) pair of parentheses enclosing
 *  ALL of the expression. `(A | B | C)` → `A | B | C`; `((u8) -1)` →
 *  `(u8) -1`; but `(u8) -1` is left as it is (the `(` does not enclose
 *  everything). Iterates for double parentheses. */
function stripWrapping(s0) {
  let s = s0.trim();
  while (s[0] === '(') {
    let d = 0, j = -1;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') d++;
      else if (s[i] === ')') { d--; if (d === 0) { j = i; break; } }
    }
    if (j === s.length - 1) s = s.slice(1, j).trim();
    else break;
  }
  return s;
}

/** Evaluates a byte expression: OR-combined terms, each term being
 *  a known symbol / decimal / hex / `1 << n` / `(u8) -N` / negative. */
function evalExpr(raw) {
  const s = stripWrapping(raw.trim());
  const orParts = splitTopLevelOr(s);
  let acc = 0;
  for (const p of orParts) acc |= term(p.trim());
  return u8(acc);
}

/** Splits on the `|` at depth 0 (parentheses such as `(u8) -1`
 *  do not contain a `|`, but we remain robust). */
function splitTopLevelOr(s) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === '|' && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}

function term(t0) {
  let t = t0.trim();
  // (u8) -1  / ((u8) -1) / (u8)-2  → signed byte
  let m = t.match(/^\(*\s*\(u8\)\s*(-?\d+)\s*\)*$/);
  if (m) return u8(parseInt(m[1], 10));
  // a << b
  m = t.match(/^\(*\s*(\d+)\s*<<\s*(\d+)\s*\)*$/);
  if (m) return u8(Number(m[1]) << Number(m[2]));
  // hex
  m = t.match(/^\(*\s*(0x[0-9a-fA-F]+)\s*\)*$/);
  if (m) return u8(parseInt(m[1], 16));
  // decimal (possibly negative)
  m = t.match(/^\(*\s*(-?\d+)\s*\)*$/);
  if (m) return u8(parseInt(m[1], 10));
  // known symbol
  const name = t.replace(/^\(+|\)+$/g, '').trim();
  if (sym.has(name)) return sym.get(name);
  throw new Error(`item-effects: unresolved term "${t0}"`);
}

{
  const src = readFileSync(IE_CONST, 'utf8');
  // #define NAME EXPR   (EXPR can be `(A | B | C)`, `((u8) -1)`, 0xNN, N)
  for (const mm of src.matchAll(/^#define\s+(ITEM[0-9]_[A-Z0-9_]+|ITEM6_[A-Z0-9_]+)\s+(.+?)\s*(?:\/\/.*)?$/gm)) {
    const nm = mm[1];
    const expr = mm[2].trim();
    sym.set(nm, evalExpr(expr));
  }
}

// Guardrails: expected canonical values (item_effects.h).
const EXPECT_SYM = {
  ITEM3_STATUS_ALL: 0x3F, ITEM4_HEAL_HP: 0x04, ITEM4_REVIVE: 0x40,
  ITEM5_FRIENDSHIP_ALL: 0xE0, ITEM6_HEAL_HP_FULL: 255, ITEM6_HEAL_HP_HALF: 254,
  ITEM6_HEAL_PP_FULL: 0x7F, ITEM6_ADD_EV: 10, ITEM6_SUBTRACT_EV: u8(-10),
  ITEM0_DIRE_HIT: 0x30,
};
for (const [k, v] of Object.entries(EXPECT_SYM)) {
  if (sym.get(k) !== v) {
    console.error(`[extract item-effects] symbol ${k}=${sym.get(k)} expected ${v}`);
    process.exit(2);
  }
}

// ─── 2) items.h: ITEM_NAME -> numeric id (+ FIRST/LAST_BERRY aliases) ──────
const itemId = new Map();
{
  const src = readFileSync(ITEMS, 'utf8');
  for (const mm of src.matchAll(/^#define\s+(ITEM_[A-Z0-9_]+)\s+(\d+)\s*$/gm)) {
    itemId.set(mm[1], Number(mm[2]));
  }
  // alias: #define LAST_BERRY_INDEX ITEM_ENIGMA_BERRY
  for (const mm of src.matchAll(/^#define\s+((?:FIRST|LAST)_BERRY_INDEX)\s+(ITEM_[A-Z0-9_]+)\s*$/gm)) {
    if (itemId.has(mm[2])) itemId.set(mm[1], itemId.get(mm[2]));
  }
}
const ITEM_POTION = itemId.get('ITEM_POTION');
if (ITEM_POTION !== 13) { console.error('ITEM_POTION expected 13'); process.exit(2); }

// ─── 3) src/data/pokemon/item_effects.h: arrays + macros + table ──────────
const data = readFileSync(IE_DATA, 'utf8');

// 3a) helper macros → list of entries {idx, val} (val may depend on the param)
//   VITAMIN_FRIENDSHIP_CHANGE(i): [i+0]=5,[i+1]=3,[i+2]=2
//   STAT_BOOST_FRIENDSHIP_CHANGE: [6]=1,[7]=1
//   EV_BERRY_FRIENDSHIP_CHANGE  : [7]=10,[8]=5,[9]=2
function expandMacro(name, argRaw) {
  const arg = argRaw != null ? Number(argRaw) : 0;
  if (name === 'VITAMIN_FRIENDSHIP_CHANGE') return [[arg + 0, 5], [arg + 1, 3], [arg + 2, 2]];
  if (name === 'STAT_BOOST_FRIENDSHIP_CHANGE') return [[6, 1], [7, 1]];
  if (name === 'EV_BERRY_FRIENDSHIP_CHANGE') return [[7, 10], [8, 5], [9, 2]];
  throw new Error(`unknown item-effect macro: ${name}`);
}

// 3b) each `const u8 gItemEffect_NAME[SIZE] = { ... };`
const arrays = new Map(); // gItemEffect_NAME -> number[size]
for (const mm of data.matchAll(/const\s+u8\s+(gItemEffect_\w+)\s*\[\s*(\d+)\s*\]\s*=\s*\{([\s\S]*?)\}\s*;/g)) {
  const nm = mm[1];
  const size = Number(mm[2]);
  let body = mm[3];
  // strip the line comments
  body = body.replace(/\/\/[^\n]*/g, '');
  const bytes = new Array(size).fill(0);

  // replace the macro invocations with their [i]=v entries
  // (VITAMIN_FRIENDSHIP_CHANGE(7) / STAT_BOOST_FRIENDSHIP_CHANGE / EV_BERRY_FRIENDSHIP_CHANGE)
  const macroEntries = [];
  body = body.replace(/\b(VITAMIN_FRIENDSHIP_CHANGE|STAT_BOOST_FRIENDSHIP_CHANGE|EV_BERRY_FRIENDSHIP_CHANGE)\b(?:\s*\(\s*(\d+)\s*\))?/g,
    (_, mName, mArg) => { for (const e of expandMacro(mName, mArg)) macroEntries.push(e); return ''; });
  for (const [idx, val] of macroEntries) {
    if (idx < 0 || idx >= size) { console.error(`${nm}: macro idx ${idx} out of range [0,${size})`); process.exit(2); }
    bytes[idx] = u8(val);
  }

  // designated initializers `[idx] = EXPR`
  for (const em of body.matchAll(/\[\s*(\d+)\s*\]\s*=\s*([^,\[\]}]+?)\s*(?=,|$)/g)) {
    const idx = Number(em[1]);
    const expr = em[2].trim();
    if (!expr) continue;
    if (idx < 0 || idx >= size) { console.error(`${nm}: idx ${idx} out of range [0,${size})`); process.exit(2); }
    bytes[idx] = evalExpr(expr);
  }
  arrays.set(nm, bytes);
}

// 3c) gItemEffectTable[] = { [ITEM_X - ITEM_POTION] = gItemEffect_Y, ... }
const tableM = data.match(/gItemEffectTable\[\]\s*=\s*\{([\s\S]*?)\}\s*;/);
if (!tableM) { console.error('gItemEffectTable not found'); process.exit(2); }
const byId = {};
let nullCount = 0;
for (const em of tableM[1].matchAll(/\[\s*(ITEM_[A-Z0-9_]+|LAST_BERRY_INDEX|FIRST_BERRY_INDEX)\s*-\s*ITEM_POTION\s*\]\s*=\s*(gItemEffect_\w+|NULL)/g)) {
  const itemName = em[1];
  const tgt = em[2];
  if (!itemId.has(itemName)) { console.error(`unknown item in table: ${itemName}`); process.exit(2); }
  const id = itemId.get(itemName);
  if (tgt === 'NULL') { nullCount++; continue; }
  if (!arrays.has(tgt)) { console.error(`unknown array: ${tgt}`); process.exit(2); }
  byId[id] = { name: itemName, size: arrays.get(tgt).length, bytes: arrays.get(tgt) };
}

// ─── Golden guardrails (1:1, checkable by hand against the decomp) ─────────
const GOLD = {
  // ITEM_POTION=13: [4]=ITEM4_HEAL_HP(4), [6]=20
  13: [0, 0, 0, 0, 4, 0, 20],
  // ITEM_FULL_RESTORE=19: [3]=STATUS_ALL(0x3F), [4]=HEAL_HP(4), [6]=HP_FULL(255)
  19: [0, 0, 0, 0x3F, 4, 0, 255],
  // ITEM_REVIVE=24: [4]=REVIVE|HEAL_HP (0x44), [6]=HP_HALF(254)  ← bug in the old JSON
  24: [0, 0, 0, 0, 0x44, 0, 254],
};
for (const [id, exp] of Object.entries(GOLD)) {
  const got = byId[id]?.bytes;
  if (!got || JSON.stringify(got) !== JSON.stringify(exp)) {
    console.error(`[extract item-effects] golden id=${id} got=${JSON.stringify(got)} exp=${JSON.stringify(exp)}`);
    process.exit(2);
  }
}

const out = {
  _meta: {
    source: 'pokeemerald src/data/pokemon/item_effects.h (gItemEffectTable)',
    itemPotion: ITEM_POTION,
    count: Object.keys(byId).length,
    nullEntries: nullCount,
    note: 'byId[itemId] === gItemEffectTable[itemId - ITEM_POTION] (non-NULL entries). bytes = exact const u8 itemEffect[] (OR/macros/(u8)-N resolved).',
  },
  byId,
};
writeFileSync(OUT, JSON.stringify(out));
console.log(`[extract item-effects] OK: ${Object.keys(byId).length} items, ${nullCount} NULL, golden ✓ → ${OUT.split('/').pop()}`);
