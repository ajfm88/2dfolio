#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * compile-decomp-bytecode.mjs (Phase 2A)
 * --------------------------------------
 * Compiles the extracted asm OPS (Phase 1.5) → binary bytecode (Uint8Array)
 * via macro expansion + label resolution.
 *
 * Inputs (from the previous phases):
 *   - src/engine/decomp-data/auto/**\/*-data.ts     (#define constants)
 *   - src/engine/decomp-data/auto-asm/**\/*-data.ts (.equ + MACROS + OPS + LABELS + DATA)
 *
 * Output: src/engine/decomp-data/auto-asm-bytecode/<path>-bytecode.ts
 *   For each script file with OPS/LABELS, a .ts with:
 *     export const LABELS: Record<string, number>  // labelName → byteOffset
 *     export const BYTECODE: number[]              // raw bytes
 *     export const STATS: { ops, expanded, bytes, unknownOps, unresolvedSymbols }
 *
 * Approche :
 *   1. Master `constantsMap`: scrapes `export const X = N` from all the .ts
 *      Plus special parsing of the `*_cmd_table.inc` (sequential enum SCR_OP_*, BATTLE_OP_*)
 *   2. Master `macroMap`: aggregates all the MACROS of auto-asm/asm/macros/
 *   3. Per script file (2 passes):
 *      Pass 1: simulate emit → labelName → byteOffset
 *      Pass 2: actual emit with labels resolved as forward refs
 *
 * MVP limitations:
 *   - Silent skip of .if/.else/.endif/.warning/.error/.elseif (takes the whole body)
 *     → conditionals → "approximate" bytecode, not strict for these cases
 *   - Macro args bound literally (no expression evaluation)
 *   - Unresolved symbols → 0 placeholder + warning
 *
 * Usage: node scripts/compile-decomp-bytecode.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { globSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompRoot = resolveDecomp();
const autoRoot = resolve(projectRoot, 'src', 'engine', 'decomp-data', 'auto');
// The *-data.ts of the C headers (B_SCR_OP_*, STRINGID_*, STAT_*...) used to live in
// auto/include — moved to decomp-data/include by 66dec4f5 ("1:1 STRICT")
// WITHOUT updating this path -> every post-migration run lost ~680 battle_scripts
// symbols (bug found 2026-06-12: pause/accuracycheck as gibberish).
const includeRoot = resolve(projectRoot, 'src', 'engine', 'decomp-data', 'include');
const asmRoot = resolve(projectRoot, 'src', 'engine', 'decomp-data', 'auto-asm');
const outRoot = resolve(projectRoot, 'src', 'engine', 'decomp-data', 'auto-asm-bytecode');

const NOW = new Date().toISOString().slice(0, 10);

// ─── Phase A: master constants map ────────────────────────────────────────────

console.log('[bytecode] Phase A: building master constants map...');

/** Scrape "export const NAME = NUM;" AND `export const ENUM_X = { KEY: NUM, ... };`
 *  from all .ts files. The auto-extractor emits enums as object literals (= named
 *  constants are NOT individual exports), so we must parse the object body too.
 *  Without this, all B_SCR_OP_* battle opcodes resolve to 0 (= every script's
 *  bytecode becomes a sea of 0x00 = attackcanceler infinite loops). */
function scrapeConstants(rootDir) {
  const map = new Map();
  const files = globSync('**/*.ts', { cwd: rootDir });
  let count = 0;
  for (const rel of files) {
    if (rel.startsWith('_')) continue; // skip indexes
    const abs = join(rootDir, rel);
    const src = readFileSync(abs, 'utf8');
    // Match: export const NAME = number; (signed/hex OK)
    const re = /^export const (\w+)\s*=\s*(-?(?:0x[0-9a-fA-F]+|\d+));/gm;
    let m;
    while ((m = re.exec(src)) !== null) {
      const name = m[1];
      const v = m[2].startsWith('0x') || m[2].startsWith('-0x')
        ? parseInt(m[2], 16)
        : parseInt(m[2], 10);
      // First definition wins — important: we'll override below for cmd tables
      if (!map.has(name)) {
        map.set(name, v);
        count++;
      }
    }
    // Match: export const ENUM_NAME = { KEY1: NUM, KEY2: NUM, ... };
    // The auto extractor (= scripts/parse-c-decomp.mjs) emits enums this way.
    // We need each KEY = NUM as if it were `export const KEY = NUM;`.
    const enumRe = /^export const ENUM_\w+\s*=\s*(\{[\s\S]*?\})\s*as const;/gm;
    let em;
    while ((em = enumRe.exec(src)) !== null) {
      let obj;
      try {
        // The enum body is pure JS literal, safe to eval.
        obj = new Function('return ' + em[1])();
      } catch { continue; }
      if (!obj || typeof obj !== 'object') continue;
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v !== 'number') continue;
        if (!map.has(k)) {
          map.set(k, v);
          count++;
        }
      }
    }
    // AUDIT BUG FIX : the auto extractor emits unresolved C macros as
    // `export const NAME_EXPR = "(<expr>)";` strings. Eval these via JS for
    // simple bitwise/arithmetic (= (1 << 0), (1 << 5), 1 | 2, etc.).
    // Strip the `_EXPR` suffix → store as plain NAME = numeric value.
    const exprRe = /^export const (\w+)_EXPR\s*=\s*"([^"]+)";/gm;
    let xm;
    while ((xm = exprRe.exec(src)) !== null) {
      const name = xm[1];
      const exprStr = xm[2];
      // Only eval if it's pure numeric + operators (no identifiers).
      if (/^[\d\s+\-*/<>&|^()xX0-9a-fA-F]+$/.test(exprStr)) {
        try {
          const v = new Function('return ' + exprStr)();
          if (typeof v === 'number' && !isNaN(v)) {
            if (!map.has(name)) {
              map.set(name, v | 0);
              count++;
            }
          }
        } catch { /* skip */ }
      }
    }
  }
  console.log(`  Scraped ${count} constants from ${rootDir.replace(/\\/g, '/').split('/').pop()}/`);
  return map;
}

const constantsMap = new Map();
for (const [k, v] of scrapeConstants(autoRoot)) constantsMap.set(k, v);
// include/ = historical position of these constants (they were scanned in
// first when they lived in auto/include, before 66dec4f5).
for (const [k, v] of scrapeConstants(includeRoot)) {
  if (!constantsMap.has(k)) constantsMap.set(k, v);
}
// 2026-07-04 : B_SCR_OP_* / STRINGID_* / CMP_* / ITEM_* / GAME_STAT_* / MOVEEND_*
// live in the project-ROOT include/ (TS mirror of the decomp headers) since the
// purge of decomp-data/auto/ (7951ee00 "~840 broken files") — without this
// root, 53 battle_scripts_* symbols fell back to placeholder 0 at the
// regen ("TREECKO used ?!", messages/opcodes corrupted).
const rootIncludeRoot = resolve(projectRoot, 'include');
for (const [k, v] of scrapeConstants(rootIncludeRoot)) {
  if (!constantsMap.has(k)) constantsMap.set(k, v);
}
// goal T4: constants of the decomp HEADERS consumed by battle_anim_scripts
// (ANIM_TAG_*, SOUND_PAN_*, ANIM_ATTACKER/TARGET, SE_*...) — without them, the
// createsprite args would become nominal markers (= corrupted).
// One-line C macros with PARAMETERS (rgb.h: RGB/RGB2/GET_*) — the anim scripts
// use them BARE as operands (`RGB(31, 2, 2)` ×182) and rgb.h derives its
// constants from them (#define RGB_BLACK RGB(0, 0, 0)).
const cFuncMacros = new Map(); // name -> { params: string[], body: string }
function scrapeCFuncMacros(relPath) {
  try {
    const txt = readFileSync(join(decompRoot, relPath), 'utf8');
    for (const m of txt.matchAll(/^#define\s+(\w+)\(([^)]*)\)\s+(.+?)\s*$/gm)) {
      const params = m[2].split(',').map((s) => s.trim()).filter(Boolean);
      cFuncMacros.set(m[1], { params, body: m[3] });
    }
  } catch (e) { console.error(`  [scrapeCFuncMacros] ${relPath} FAILED: ${e.message}`); }
}
/** Expands a call `MACRO(a, b, c)` to a numeric value — undefined if the
 *  macro is unknown, an arg is unresolvable, or the body is not purely
 *  arithmetic after substitution. */
function expandCFuncMacro(name, argStrs, resolveArg) {
  const mac = cFuncMacros.get(name);
  if (!mac || argStrs.length !== mac.params.length) return undefined;
  let body = mac.body;
  for (let i = 0; i < mac.params.length; i++) {
    const v = resolveArg(argStrs[i]);
    if (v === undefined) return undefined;
    body = body.replace(new RegExp(`\\b${mac.params[i]}\\b`, 'g'), `(${v})`);
  }
  body = body.replace(/\b[A-Za-z_]\w*\b/g, (n) => (constantsMap.has(n) ? `(${constantsMap.get(n)})` : n));
  if (!/^[\d\s+\-*/<>&|^()]+$/.test(body)) return undefined;
  try {
    const v = new Function('return ' + body)();
    return typeof v === 'number' && !isNaN(v) ? (v | 0) : undefined;
  } catch { return undefined; }
}

function scrapeDecompHeader(relPath) {
  try {
    const txt = readFileSync(join(decompRoot, relPath), 'utf8');
    const out = [];
    for (const m of txt.matchAll(/^#define\s+(\w+)\s+\(?(-?\d+|0x[0-9a-fA-F]+)\)?\s*(?:\/\/.*)?$/gm)) {
      out.push([m[1], parseInt(m[2], m[2].startsWith('0x') ? 16 : 10)]);
    }
    // Simple C enums (battle.h: B_POSITION_*, MAX_BATTLERS_COUNT...) —
    // sequential members, literal `= N` supported; a complex member
    // (expression, macro) abandons the WHOLE ENUM (no wrong values).
    for (const em of txt.matchAll(/enum\s+\w*\s*\{([^}]*)\}/g)) {
      const buf = [];
      let next = 0, ok = true;
      for (const rawItem of em[1].split(',')) {
        const item = rawItem.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').trim();
        if (!item) continue;
        const mm = item.match(/^(\w+)(?:\s*=\s*(-?\d+|0x[0-9a-fA-F]+))?$/);
        if (!mm) { ok = false; break; }
        if (mm[2] !== undefined) next = parseInt(mm[2], mm[2].startsWith('0x') ? 16 : 10);
        buf.push([mm[1], next]);
        next++;
      }
      if (ok) out.push(...buf);
    }
    // forms (BASE + N): 2nd pass resolving the bases already known —
    // in THIS file first, otherwise in the headers already scraped
    // (battle_anim.h `ANIM_PLAYER_LEFT (MAX_BATTLERS_COUNT + 0)` with the base
    // in battle.h scraped earlier).
    for (const m of txt.matchAll(/^#define\s+(\w+)\s+\((\w+)\s*\+\s*(\d+)\)\s*$/gm)) {
      const base = out.find(([k]) => k === m[2]);
      if (base) out.push([m[1], base[1] + parseInt(m[3], 10)]);
      else if (constantsMap.has(m[2])) out.push([m[1], constantsMap.get(m[2]) + parseInt(m[3], 10)]);
    }
    // forms (1 << N) — ex ANIMSPRITE_IS_TARGET (1 << 7).
    for (const m of txt.matchAll(/^#define\s+(\w+)\s+\(1\s*<<\s*(\d+)\)\s*(?:\/\/.*)?$/gm)) {
      out.push([m[1], 1 << parseInt(m[2], 10)]);
    }
    const known = (n) => {
      const loc = out.find(([k]) => k === n);
      if (loc) return loc[1];
      return constantsMap.has(n) ? constantsMap.get(n) : undefined;
    };
    // forms `#define NAME MACRO(a, b, c)` — rgb.h RGB_BLACK & co.
    for (const m of txt.matchAll(/^#define\s+(\w+)\s+(\w+)\(([^()]*)\)\s*(?:\/\/.*)?$/gm)) {
      if (out.some(([k]) => k === m[1])) continue;
      const v = expandCFuncMacro(m[2], m[3].split(',').map((s) => s.trim()), (a) => {
        if (/^-?\d+$/.test(a)) return parseInt(a, 10);
        if (/^-?0x[0-9a-fA-F]+$/i.test(a)) return parseInt(a, 16);
        return known(a);
      });
      if (v !== undefined) out.push([m[1], v]);
    }
    // general expression forms — `F_PAL_ATK_SIDE (F_PAL_ATTACKER |
    // F_PAL_ATK_PARTNER)`, `F_PAL_BATTLERS_2 (1 << 7 | 1 << 8 | ...)`:
    // evaluated ONLY if all identifiers are already known (this file
    // or global map) -> never a wrong value.
    // NB: NOT _parseExpr here (it references SYMBOL_MARKER = TDZ at top level);
    // numeric substitution + pure eval (scrapeConstants pattern).
    for (const m of txt.matchAll(/^#define\s+(\w+)\s+\(([^()\n]+)\)\s*(?:\/\/.*)?$/gm)) {
      if (out.some(([k]) => k === m[1])) continue;
      let allKnown = true;
      const expr = m[2].replace(/\b[A-Za-z_]\w*\b/g, (name) => {
        const v = known(name);
        if (v === undefined) { allKnown = false; return name; }
        return `(${v})`;
      });
      if (!allKnown) continue;
      if (!/^[\d\s+\-*/<>&|^()]+$/.test(expr)) continue;
      try {
        const v = new Function('return ' + expr)();
        if (typeof v === 'number' && !isNaN(v)) out.push([m[1], v | 0]);
      } catch { /* skip */ }
    }
    return out;
  } catch (e) {
    // An unreadable header must be VISIBLE (silence = thousands of operands
    // corrupted markers at runtime, bug ANIM_ATTACKER 2026-06-12).
    console.error(`  [scrapeDecompHeader] ${relPath} FAILED: ${e.message}`);
    return [];
  }
}
// battle.h FIRST: battle_anim.h references its enums (MAX_BATTLERS_COUNT).
// Without it, the anim operands `MAX_BATTLERS_COUNT` fell into the fallback
// nominal-marker -> args[0]=0x10B4 -> AnimTask_HorizontalShake (Earthquake/
// Magnitude/Eruption) destroyed itself immediately (bug found A/B 2026-06-12).
// rgb.h: RGB() macros used BARE in the anim scripts + RGB_BLACK & co.
scrapeCFuncMacros('include/constants/rgb.h');
for (const hdr of ['include/constants/battle.h', 'include/constants/rgb.h', 'include/constants/battle_anim.h', 'include/constants/songs.h', 'include/constants/sound.h', 'include/constants/moves.h', 'include/constants/species.h']) {
  const scraped = scrapeDecompHeader(hdr);
  let added = 0;
  for (const [k, v] of scraped) {
    if (!constantsMap.has(k)) { constantsMap.set(k, v); added++; }
  }
  console.log(`  ${hdr}: ${scraped.length} scraped, ${added} added`);
}
for (const [k, v] of scrapeConstants(asmRoot)) {
  if (!constantsMap.has(k)) constantsMap.set(k, v);
}

/** Parse cmd_table.inc files to assign sequential opcode values.
 *  Pattern in pokeemerald: `script_cmd_table_entry SCR_OP_X ScrCmd_x` → SCR_OP_X = sequential.
 *  Same for battle_script_cmd_table.inc, contest_ai_script_cmd_table.inc, etc. */
function parseCmdTables() {
  const cmdTables = [
    { file: 'data/script_cmd_table.inc',           macro: 'script_cmd_table_entry' },
    { file: 'data/battle_script_cmd_table.inc',    macro: 'battle_script_cmd_table_entry' },
    { file: 'data/contest_ai_script_cmd_table.inc',macro: 'contest_ai_script_cmd_table_entry' },
    { file: 'data/battle_anim_script_cmd_table.inc',macro: 'battle_anim_script_cmd_table_entry' },
    { file: 'data/battle_ai_script_cmd_table.inc', macro: 'battle_ai_script_cmd_table_entry' },
    { file: 'data/mystery_event_script_cmd_table.s',macro: 'mystery_event_script_cmd_table_entry' },
  ];
  let totalAssigned = 0;
  for (const t of cmdTables) {
    const abs = join(decompRoot, t.file);
    if (!existsSync(abs)) continue;
    const src = readFileSync(abs, 'utf8');
    // Strip @ comments
    const cleaned = src.split('\n').map(l => l.replace(/@.*$/, '')).join('\n');
    const re = new RegExp(`${t.macro}\\s+(\\w+)`, 'g');
    let m, idx = 0;
    while ((m = re.exec(cleaned)) !== null) {
      const name = m[1];
      // Cmd tables override existing constant assignment (sequential is canonical)
      constantsMap.set(name, idx);
      idx++;
      totalAssigned++;
    }
    console.log(`  ${t.file}: ${idx} opcode constants assigned`);
  }
  console.log(`  Total cmd table opcodes: ${totalAssigned}`);
}
parseCmdTables();

// Synthetic constants the asm uses but aren't .equ'd directly
constantsMap.set('TRUE', 1);
constantsMap.set('FALSE', 0);
constantsMap.set('NULL', 0);

console.log(`  Master constants map: ${constantsMap.size} entries`);

// ─── Phase B: master macro map ───────────────────────────────────────────────

console.log('[bytecode] Phase B: building master macro map...');

// macroMap stores ALL definitions per macro name. Each entry is an array of
// { context, args, body } records. Context = source asm file group :
//   'battle_script', 'battle_ai_script', 'battle_anim_script',
//   'contest_ai_script', 'event', 'mystery_event_script', 'common'.
// At lookup time, lookupMacro(name, context) returns the matching definition
// (= 1:1 decomp .include resolution: battle_scripts_*.s includes battle_script.inc,
// scripts/*.s includes event.inc, etc.).
const macroMap = new Map();

/** Map macro source file → context tag. */
function getMacroContext(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  if (norm.includes('battle_script-data.ts')) return 'battle_script';
  if (norm.includes('battle_ai_script-data.ts')) return 'battle_ai_script';
  if (norm.includes('battle_anim_script-data.ts')) return 'battle_anim_script';
  if (norm.includes('contest_ai_script-data.ts')) return 'contest_ai_script';
  if (norm.includes('event-data.ts')) return 'event';
  if (norm.includes('mystery_event_script-data.ts')) return 'mystery_event_script';
  return 'common'; // generic macros (.macros.inc, constants, etc.)
}

/** Read auto-asm files and extract MACROS arrays via JS eval (the TS output
 *  is valid JS literal, which makes balanced-bracket parsing trivial).
 *  Scans BOTH asm/macros/ AND data/ AND constants/ — macros can be defined
 *  anywhere, e.g. data/specials.inc has `def_special`, constants/m4a_constants.inc
 *  has `struct_begin`/`struct_field`. */
function loadMacros() {
  const macroFiles = [
    ...globSync('asm/macros/**/*-data.ts', { cwd: asmRoot }),
    ...globSync('data/**/*-data.ts', { cwd: asmRoot }),
    ...globSync('constants/**/*-data.ts', { cwd: asmRoot }),
  ];
  let count = 0;
  for (const rel of macroFiles) {
    const abs = join(asmRoot, rel);
    const src = readFileSync(abs, 'utf8');
    const arrMatch = src.match(/export const MACROS\s*=\s*(\[[\s\S]*?\])\s*as const;/);
    if (!arrMatch) continue;
    let arr;
    try {
      arr = new Function('return ' + arrMatch[1])();
    } catch (e) {
      console.warn(`  [macros] failed to eval ${rel}: ${e.message}`);
      continue;
    }
    if (!Array.isArray(arr)) continue;
    const context = getMacroContext(rel);
    for (const m of arr) {
      if (!m || typeof m.name !== 'string') continue;
      const def = {
        context,
        args: Array.isArray(m.args) ? m.args : [],
        body: Array.isArray(m.body) ? m.body : [],
      };
      if (!macroMap.has(m.name)) {
        macroMap.set(m.name, [def]);
        count++;
      } else {
        // Append additional definitions; lookupMacro picks by context.
        macroMap.get(m.name).push(def);
      }
    }
  }
  console.log(`  Loaded ${count} unique macros`);
  // Print conflicts (= names with multiple definitions in different contexts).
  let conflicts = 0;
  for (const [name, defs] of macroMap) {
    const ctxs = new Set(defs.map(d => d.context));
    if (ctxs.size > 1) conflicts++;
  }
  console.log(`  Macros with multiple-context definitions: ${conflicts}`);
}

/** Resolve a macro for a given script context, falling back to 'common'. */
function lookupMacro(name, scriptContext) {
  const defs = macroMap.get(name);
  if (!defs || defs.length === 0) return null;
  // Prefer same-context, else common, else first.
  let match = defs.find(d => d.context === scriptContext);
  if (!match) match = defs.find(d => d.context === 'common');
  if (!match) match = defs[0];
  return match;
}

loadMacros();

// ─── Phase B.2: meta-macro expansion ─────────────────────────────────────────
//
// Some asm files use a "meta-macro" pattern: a macro whose body contains a
// nested `.macro` definition. The outer macro is invoked at top-level with
// args that produce a NEW macro at runtime.
//
// Example (asm/macros/movement.inc):
//   .macro create_movement_action name:req, value:req
//     .macro \name
//       .byte \value
//     .endm
//   .endm
//
//   create_movement_action face_down, MOVEMENT_ACTION_FACE_DOWN
//   create_movement_action walk_up,   MOVEMENT_ACTION_WALK_UP
//   ... (76 movement actions defined this way)
//
// Without this pre-pass, all walk_*/face_*/delay_* opcodes appear as "unknown"
// because we never registered them. Here we walk the asm files for top-level
// invocations of meta-macros and synthesize the resulting macros.
//
// Heuristic: a macro M is a "meta-macro" if its body contains `.macro \X` for
// some arg name X. We then synthesize macroMap[<name-arg>] from the inner body.

console.log('[bytecode] Phase B.2: meta-macro expansion...');

/** Detect if a macro is a meta-macro and return the inner body template. */
function getMetaMacroInfo(macro) {
  // Look for .macro \X ... .endm in body
  let nameArgIdx = -1;
  for (let i = 0; i < macro.body.length; i++) {
    const op = macro.body[i];
    if (op.op === '.macro' && op.args.length >= 1) {
      // Inner .macro name should be \arg (a backslash-prefixed arg ref)
      const argRef = op.args[0];
      if (typeof argRef === 'string' && argRef.startsWith('\\')) {
        nameArgIdx = i;
        break;
      }
    }
  }
  if (nameArgIdx === -1) return null;
  // Find matching .endm
  let endIdx = -1, depth = 1;
  for (let i = nameArgIdx + 1; i < macro.body.length; i++) {
    if (macro.body[i].op === '.macro') depth++;
    else if (macro.body[i].op === '.endm') {
      depth--;
      if (depth === 0) { endIdx = i; break; }
    }
  }
  if (endIdx === -1) return null;
  // The synthesized macro takes the name from nameRef arg, and has the inner body
  const nameRef = macro.body[nameArgIdx].args[0].slice(1); // strip leading \
  const innerArgs = macro.body[nameArgIdx].args.slice(1); // any additional args
  const innerBody = macro.body.slice(nameArgIdx + 1, endIdx);
  return { nameArg: nameRef, innerArgs, innerBody };
}

const metaMacros = new Map(); // metaName → { nameArg, innerArgs, innerBody }
for (const [name, defs] of macroMap) {
  // Meta-macros work the same regardless of context; use first definition.
  const m = defs[0];
  const info = getMetaMacroInfo(m);
  if (info) metaMacros.set(name, { outerArgs: m.args, ...info });
}
console.log(`  Detected ${metaMacros.size} meta-macros: ${[...metaMacros.keys()].join(', ')}`);

/** Scan asm files for top-level invocations of meta-macros & synthesize. */
function synthesizeFromMetaInvocations() {
  let synthCount = 0;
  // Walk all data/.s and asm/macros/.inc files looking for top-level meta-macro calls
  const targets = [
    ...globSync('asm/macros/**/*.inc', { cwd: decompRoot }),
    ...globSync('data/**/*.s', { cwd: decompRoot }),
    ...globSync('data/**/*.inc', { cwd: decompRoot }),
  ];
  for (const rel of targets) {
    const abs = join(decompRoot, rel);
    const src = readFileSync(abs, 'utf8');
    // Strip @ comments & block comments
    const lines = src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n');
    let inMacroDepth = 0;
    for (let line of lines) {
      line = line.replace(/@.*$/, '').trim();
      if (!line) continue;
      // Track .macro / .endm depth — only top-level invocations matter
      if (line.startsWith('.macro ')) { inMacroDepth++; continue; }
      if (line === '.endm' || line.startsWith('.endm ')) { inMacroDepth--; continue; }
      if (inMacroDepth > 0) continue;
      // Match: METAMACRO_NAME arg1, arg2, ...
      const m = line.match(/^([\w]+)(?:\s+(.+))?$/);
      if (!m) continue;
      const metaName = m[1];
      const meta = metaMacros.get(metaName);
      if (!meta) continue;
      // Parse args
      const argsStr = (m[2] || '').trim();
      const args = [];
      if (argsStr) {
        let cur = '', depth = 0, inStr = false;
        for (let i = 0; i < argsStr.length; i++) {
          const c = argsStr[i];
          if (c === '"' && argsStr[i - 1] !== '\\') inStr = !inStr;
          if (!inStr) {
            if (c === '(' || c === '[') depth++;
            else if (c === ')' || c === ']') depth--;
            else if (c === ',' && depth === 0) { args.push(cur.trim()); cur = ''; continue; }
          }
          cur += c;
        }
        if (cur.trim()) args.push(cur.trim());
      }
      // Bind outer args
      const bindings = bindArgs(meta.outerArgs, args);
      // The synthesized macro name is bindings[meta.nameArg]
      const synthName = bindings[meta.nameArg];
      if (!synthName || macroMap.has(synthName)) continue;
      // The body is inner body with bindings substituted
      const synthBody = meta.innerBody.map(op => substituteArgs(op, bindings));
      macroMap.set(synthName, [{
        context: 'common',
        args: meta.innerArgs.map(a => typeof a === 'string' && a.startsWith('\\') ? a.slice(1) : a),
        body: synthBody,
      }]);
      synthCount++;
    }
  }
  console.log(`  Synthesized ${synthCount} macros from meta-macro invocations`);
}
synthesizeFromMetaInvocations();

// ─── Phase C: per-script bytecode compilation ────────────────────────────────

console.log('[bytecode] Phase C: compiling scripts...');

// Wipe ONLY the auto-generated files (= *-bytecode.ts + _* index files).
// Preserve hand-curated additions in this tree like `data/battle_scripts_1-jump-table.ts`
// (= 1:1 decomp gBattleScriptsForMoveEffects table, NOT generated from asm OPS but
// from the C extracted JSON). Avoids cascade where each re-run kills hand-written deps.
function cleanGenerated(dir) {
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    const st = statSync(abs);
    if (st.isDirectory()) { cleanGenerated(abs); continue; }
    const isGenerated = entry.endsWith('-bytecode.ts') || entry.startsWith('_');
    if (isGenerated) unlinkSync(abs);
  }
}
if (existsSync(outRoot)) {
  cleanGenerated(outRoot);
} else {
  mkdirSync(outRoot, { recursive: true });
}

// Phase 1.3 G : encode known battle memory symbols as `0xF0000000 | id` so
// the runtime memory-map can resolve them. Whitelist of the ~28 real battle
// variables used by the native opcodes (0x29-0x38) in
// `data/battle_scripts_1.s` + `battle_scripts_2.s`.
const SYMBOL_MARKER = 0xF0000000;
// ID space DEDICATED to the anim symbols (C ptrs of battle_anim_scripts:
// AnimTask_*, templates, SpriteCB_*): 0x1000+ -> zero collision with the
// ids 0-81 of the common table (the RESTORED battle_scripts_1/2 bytecodes
// reference them; the compile order is NOT stable). Goal T4.
const ANIM_SYMBOL_BASE = 0x1000;
const animSymbolIds = new Map();
function getAnimSymbolId(name) {
  if (!animSymbolIds.has(name)) animSymbolIds.set(name, ANIM_SYMBOL_BASE + animSymbolIds.size);
  return animSymbolIds.get(name);
}
// ALL-CAPS constants swallowed by the anim marker fallback (= silent bug,
// like MAX_BATTLERS_COUNT 2026-06-12) — dump at the end of the run.
const animConstWarnings = new Map(); // name -> count
const BATTLE_MEMORY_SYMBOLS = new Set([
  // gXxx prefix = globals battle ewram vars.
  'gHitMarker', 'gMoveResultFlags', 'gChosenMove', 'gCurrentMove', 'gBattleMoveDamage',
  'gBattleOutcome', 'gCritMultiplier', 'gBattleWeather', 'gBattleTypeFlags',
  'gBattlerTarget', 'gBattlerAttacker', 'gLastUsedItem', 'gTrainerBattleOpponent_A',
  'gNumSafariBalls', 'gBattleTextBuff1', 'gBattleCommunication',
  // sXxx prefix = gBattleScripting fields (battle.h:489-518).
  // 1:1 decomp battle_script_commands.h:258-284 — all the sX offsets.
  'sPAINSPLIT_HP', 'sBIDE_DMG', 'sDMG_MULTIPLIER',
  'sB_ANIM_ARG1', 'sB_ANIM_ARG2', 'sB_ANIM_TURN', 'sB_ANIM_TARGETS_HIT',
  'sTWOTURN_STRINGID', 'sMOVEEND_STATE', 'sBATTLER_WITH_ABILITY',
  'sMULTIHIT_EFFECT', 'sMULTIHIT_STRING', 'sSTAT_ANIM_PLAYED',
  'sTRIPLE_KICK_POWER', 'sSTATCHANGER',
  'sGIVEEXP_STATE', 'sLVLBOX_STATE', 'sLEARNMOVE_STATE', 'sBATTLE_STYLE',
  'sBATTLER', 'sPURSUIT_DOUBLES_ATTACKER', 'sRESHOW_MAIN_STATE',
  'sRESHOW_HELPER_STATE', 'sLVLUP_HP', 'sWINDOWS_TYPE',
  'sMULTIPLAYER_ID', 'sSPECIAL_TRAINER_BATTLE_TYPE',
  // cXxx prefix = gBattleCommunication[X] (battle_script_commands.h:299-301).
  'cEFFECT_CHOOSER', 'cMULTISTRING_CHOOSER', 'cMISS_TYPE',
  // 1:1 decomp battle_message.c data tables (= u16[] stringIds tables indexed
  // by MULTISTRING_CHOOSER. Encoded as SYMBOL_MARKER markers for resolution
  // at runtime via memory-map → BATTLE_STRING_ID_TABLES lookup).
  'gAbsorbDrainStringIds', 'gAttractUsedStringIds', 'gBRNPreventionStringIds',
  'gBerryEffectStringIds', 'gCaughtMonStringIds', 'gFellAsleepStringIds',
  'gFirstTurnOfTwoStringIds', 'gFlashFireStringIds', 'gFocusEnergyUsedStringIds',
  'gFutureMoveUsedStringIds', 'gGotBurnedStringIds', 'gGotDefrostedStringIds',
  'gGotFrozenStringIds', 'gGotParalyzedStringIds', 'gGotPoisonedStringIds',
  'gInobedientStringIds', 'gItemSwapStringIds', 'gKOFailedStringIds',
  'gLeechSeedStringIds', 'gMissStringIds', 'gMistUsedStringIds',
  'gMoveWeatherChangeStringIds', 'gNoEscapeStringIds', 'gPRLZPreventionStringIds',
  'gPSNPreventionStringIds', 'gPartyStatusHealStringIds', 'gProtectLikeUsedStringIds',
  'gRainContinuesStringIds', 'gReflectLightScreenSafeguardStringIds',
  'gRestUsedStringIds', 'gSafariGetNearStringIds', 'gSafariPokeblockResultStringIds',
  'gSandStormHailContinuesStringIds', 'gSandStormHailDmgStringIds',
  'gSandStormHailEndStringIds', 'gSportsUsedStringIds', 'gStatDownStringIds',
  'gStatUpStringIds', 'gStockpileUsedStringIds', 'gSubstituteUsedStringIds',
  'gSwallowFailStringIds', 'gTransformUsedStringIds', 'gUproarAwakeStringIds',
  'gUproarOverTurnStringIds', 'gWokeUpStringIds', 'gWrappedStringIds',
  // 2026-07-04: capture/item/weather tables — absent from the whitelist while
  // BATTLE_STRING_ID_TABLES (battle_message.ts) resolves them: the bytecode emitted
  // the raw EWROM address → resolveStringIdTable=null → fallback stringId 0 =
  // "Wild X appeared!" shown as the capture-failure message (bug A/B).
  'gBallEscapeStringIds', 'gTrainerItemCuredStatusStringIds', 'gWeatherStartsStringIds',
]);
const symbolToId = new Map();  // name → id
const idToSymbol = [];          // id → name (= reverse lookup for exports)

function getSymbolId(name) {
  if (symbolToId.has(name)) return symbolToId.get(name);
  const id = idToSymbol.length;
  idToSymbol.push(name);
  symbolToId.set(name, id);
  return id;
}

/** Tokenizes a simple expression: numbers, identifiers, operators (+, -, |, <<, >>, &). */
function _tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const c = expr[i];
    if (/\s/.test(c)) { i++; continue; }
    // Multi-char operators
    if (expr.substr(i, 2) === '<<') { tokens.push({ type: 'op', val: '<<' }); i += 2; continue; }
    if (expr.substr(i, 2) === '>>') { tokens.push({ type: 'op', val: '>>' }); i += 2; continue; }
    if (/[+\-|&^()]/.test(c)) { tokens.push({ type: 'op', val: c }); i++; continue; }
    // Hex number
    if (c === '0' && (expr[i+1] === 'x' || expr[i+1] === 'X')) {
      let j = i + 2;
      while (j < expr.length && /[0-9a-fA-F]/.test(expr[j])) j++;
      tokens.push({ type: 'num', val: parseInt(expr.slice(i, j), 16) });
      i = j; continue;
    }
    // Decimal number
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < expr.length && /[0-9]/.test(expr[j])) j++;
      tokens.push({ type: 'num', val: parseInt(expr.slice(i, j), 10) });
      i = j; continue;
    }
    // Identifier (= constant name or macro arg)
    if (/[\\\w]/.test(c)) {
      let j = i;
      while (j < expr.length && /[\\\w]/.test(expr[j])) j++;
      tokens.push({ type: 'ident', val: expr.slice(i, j) });
      i = j; continue;
    }
    // Unknown char - skip
    i++;
  }
  return tokens;
}

/** Mini precedence-climbing parser for expr tokens.
 *  Precedence : << >> > * / > + - > & > ^ > |  (close enough to C, sufficient
 *  for the battle script macros). */
function _parseExpr(tokens, labelOffsets, warnings) {
  let pos = 0;
  function peek() { return tokens[pos]; }
  function consume() { return tokens[pos++]; }
  function parsePrimary() {
    const t = peek();
    if (!t) return 0;
    if (t.type === 'op' && t.val === '(') {
      consume();
      const v = parseOr();
      if (peek()?.val === ')') consume();
      return v;
    }
    if (t.type === 'op' && t.val === '-') {
      consume();
      return -parsePrimary();
    }
    if (t.type === 'num') { consume(); return t.val | 0; }
    if (t.type === 'ident') {
      consume();
      // resolve identifier
      return resolveValue(t.val, labelOffsets, warnings) | 0;
    }
    consume();
    return 0;
  }
  function parseShift() {
    let left = parsePrimary();
    while (peek()?.type === 'op' && (peek().val === '<<' || peek().val === '>>')) {
      const op = consume().val;
      const right = parsePrimary();
      left = (op === '<<' ? (left << right) : (left >>> right)) | 0;
    }
    return left;
  }
  function parseAdditive() {
    let left = parseShift();
    while (peek()?.type === 'op' && (peek().val === '+' || peek().val === '-')) {
      const op = consume().val;
      const right = parseShift();
      // Phase 1.4 J: if left is a SYMBOL_MARKER + small N (= array offset),
      // encode the offset in bits 16-27 instead of polluting the id space.
      // Pattern : `sMULTIHIT_STRING + 4`, `gBattleTextBuff1 + 1`, etc.
      const leftIsSymbol = (left >>> 0) >= SYMBOL_MARKER && (left >>> 0) < SYMBOL_MARKER + 0x10000;
      if (leftIsSymbol && right >= 0 && right < 0x1000) {
        const currentOffset = ((left >>> 0) >>> 16) & 0xFFF;
        const id = left & 0xFFFF;
        const newOffset = op === '+' ? currentOffset + right : currentOffset - right;
        left = (SYMBOL_MARKER | ((newOffset & 0xFFF) << 16) | id) >>> 0;
      } else {
        left = (op === '+' ? left + right : left - right) | 0;
      }
    }
    return left;
  }
  function parseAnd() {
    let left = parseAdditive();
    while (peek()?.type === 'op' && peek().val === '&') {
      consume();
      const right = parseAdditive();
      left = (left & right) | 0;
    }
    return left;
  }
  function parseXor() {
    let left = parseAnd();
    while (peek()?.type === 'op' && peek().val === '^') {
      consume();
      const right = parseAnd();
      left = (left ^ right) | 0;
    }
    return left;
  }
  function parseOr() {
    let left = parseXor();
    while (peek()?.type === 'op' && peek().val === '|') {
      consume();
      const right = parseXor();
      left = (left | right) | 0;
    }
    return left;
  }
  return parseOr();
}

/** Resolve a value (string or number) to a number. */
function resolveValue(v, labelOffsets, warnings) {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return 0;
  const s = v.trim();
  // Direct number?
  if (/^-?0x[0-9a-fA-F]+$/.test(s)) return parseInt(s, 16);
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  // Strip macro arg backslash prefix if leftover (\foo → foo)
  const stripped = s.replace(/^\\/, '');
  // Label?
  if (labelOffsets && labelOffsets.has(stripped)) return labelOffsets.get(stripped);
  // Constant?
  if (constantsMap.has(stripped)) return constantsMap.get(stripped);
  // Phase 1.3 G — battle memory var (whitelist) : encode as marker for runtime
  // memory-map resolution. Only keeps the ~38 real battle vars
  // used by native opcodes.
  if (BATTLE_MEMORY_SYMBOLS.has(stripped)) {
    return (SYMBOL_MARKER | getSymbolId(stripped)) >>> 0;
  }
  // Parametric C macro call (`RGB(31, 2, 2)` ×182 in the anim
  // scripts): numeric expansion BEFORE the generic parser (which would treat
  // `RGB` as an identifier -> corrupted marker, bug 2026-06-12).
  const callM = stripped.match(/^(\w+)\(([^()]*)\)$/);
  if (callM && cFuncMacros.has(callM[1])) {
    const v = expandCFuncMacro(callM[1], callM[2].split(',').map((x) => x.trim()),
      (a) => resolveValue(a, labelOffsets, warnings));
    if (v !== undefined) return v;
  }
  // Stripped form starts with paren — try inner directly via expr parser.
  // Composite expression : if it contains any operator (+, -, |, &, <<, >>, ^,
  // parens), parse via mini expression parser.
  if (/[+\-|&^<>()]/.test(stripped)) {
    const tokens = _tokenize(stripped);
    if (tokens.length > 0) return _parseExpr(tokens, labelOffsets, warnings) | 0;
  }
  // battle_anim_script (goal T4 2026-06-10): the C ptrs (AnimTask_*, sprite
  // templates gXxx, SpriteCB_*) are UNKNOWN to the bytecode — emit a
  // NOMINAL MARKER (SYMBOL_MARKER | id, SYMBOLS_TABLE) instead of 0 (name
  // lost) -> the runtime routes createsprite/createvisualtask via REGISTRY.
  // Compatible: bindSymbol binds by NAME; the prefix of the existing ids is
  // stable (checked at the bytes before commit).
  if (_currentScriptContext === 'battle_anim_script' && /^[A-Za-z_]\w*$/.test(stripped)) {
    // Visibility: an ALL-CAPS name is not a C ptr (AnimTask_/gXxx/
    // SpriteCB_) but an UNRESOLVED CONSTANT that the marker would swallow
    // silently (bug MAX_BATTLERS_COUNT 2026-06-12) -> warn for audit.
    if (/^[A-Z][A-Z0-9_]*$/.test(stripped)) {
      if (warnings) warnings.add('anim_const?:' + stripped);
      animConstWarnings.set(stripped, (animConstWarnings.get(stripped) || 0) + 1);
    }
    return (SYMBOL_MARKER | getAnimSymbolId(stripped)) >>> 0;
  }
  // Unresolved.
  if (warnings) warnings.add(stripped);
  return 0;
}

/** Substitute macro args (\name) in an op — covers BOTH op.op AND op.args.
 *  Pattern asm meta-macros: `\jump \condition, \c` where \jump is itself
 *  bound to a macro name like `jumpifeq` chosen at invocation time. */
function substituteArgs(op, bindings) {
  const subStr = (s) => {
    if (typeof s !== 'string') return s;
    return s.replace(/\\(\w+)/g, (_, name) => bindings[name] !== undefined ? bindings[name] : `\\${name}`);
  };
  // op.op may itself be `\arg` or `\arg:` (label) — substitute too
  let newOp = subStr(op.op);
  // Strip trailing colon — it's a label declaration, but at runtime we just need
  // the label name in the form expected by labels[] tracking. For now, strip and
  // skip emit (labels are set by Pass 1 anyway, this is just an in-body label).
  let stripLabelColon = false;
  if (newOp.endsWith(':')) { newOp = newOp.slice(0, -1); stripLabelColon = true; }
  return {
    op: newOp,
    args: op.args.map(subStr),
    _isLabel: stripLabelColon,
  };
}

/** Bind macro args. macro.args are like ['dest:req', 'val=TRUE']. */
function bindArgs(macroArgs, callArgs) {
  // GNU as semantics 1:1 (fix 2026-06-11): macro calls can
  // pass NAMED arguments `param=value` (e.g. the macro
  // simple_palette_blend called with `selector=F_PAL_BG, delay=1, ...` in
  // battle_anim_scripts.s). The old purely POSITIONAL binding bound
  // 'selector=F_PAL_BG' to param 1 (unused_anim_battler) -> operands emitted as ZERO
  // for ~15 moves (Ice Beam & the whole beam family, red sweep).
  // GAS rule: an arg `name=value` or `name` is a parameter of the macro and
  // binds BY NAME; the remaining positionals bind to the free params in order.
  const params = macroArgs.map((def) => {
    let name = def, dflt = undefined;
    const eqIdx = name.indexOf('=');
    if (eqIdx !== -1) { dflt = name.slice(eqIdx + 1); name = name.slice(0, eqIdx); }
    const colonIdx = name.indexOf(':');
    if (colonIdx !== -1) name = name.slice(0, colonIdx);
    return { name: name.trim(), dflt };
  });
  const paramNames = new Set(params.map((p) => p.name));
  const bindings = {};
  const positional = [];
  for (const raw of callArgs) {
    const s = String(raw);
    const m = s.match(/^\s*(\w+)\s*=\s*([\s\S]*)$/);
    if (m && paramNames.has(m[1])) bindings[m[1]] = m[2].trim();
    else positional.push(s);
  }
  let pi = 0;
  for (const p of params) {
    if (Object.prototype.hasOwnProperty.call(bindings, p.name)) continue;
    if (pi < positional.length) bindings[p.name] = String(positional[pi++]);
    else if (p.dflt !== undefined) bindings[p.name] = p.dflt;
    else bindings[p.name] = ''; // unbound required arg
  }
  return bindings;
}

/** Compute bytes emitted by a single op (recursive on macros).
 *  Returns array of bytes. fileUnknownCounts (optional Map opName→count)
 *  tracks unknown invocations across recursion depth.
 *  scriptContext = the source-file context to disambiguate same-name macros
 *  defined in different .inc files (= battle_script vs battle_ai vs event etc.) */
let _currentScriptContext = 'common';
function emitOp(op, labelOffsets, warnings, depth = 0, fileUnknownCounts = null, scriptContext = 'common') {
  _currentScriptContext = scriptContext;
  if (depth > 12) return []; // recursion guard
  // In-body label declaration (e.g. `\name:` inside meta-macro body) emits 0 bytes
  if (op._isLabel) return [];
  const opName = op.op;

  // Skip non-emitting directives
  if (opName === '.if' || opName === '.else' || opName === '.endif' ||
      opName === '.elseif' || opName === '.warning' || opName === '.error' ||
      opName === '.align' || opName === '.section' || opName === '.global' ||
      opName === '.extern' || opName === '.set' || opName === '.equ' ||
      opName === '.thumb' || opName === '.arm' || opName === '.text' ||
      opName === '.code' || opName === '.fn_align' || opName === '.cpu' ||
      opName === '.fpu' || opName === '.syntax' || opName === '.include' ||
      opName === '.macro' || opName === '.endm' || opName === '.purgem' ||
      opName === '.ifdef' || opName === '.ifndef') {
    return [];
  }

  // Data emit directives
  if (opName === '.byte') {
    return op.args.map(a => resolveValue(a, labelOffsets, warnings) & 0xFF);
  }
  if (opName === '.2byte' || opName === '.hword' || opName === '.short') {
    const out = [];
    for (const a of op.args) {
      const v = resolveValue(a, labelOffsets, warnings) & 0xFFFF;
      out.push(v & 0xFF, (v >> 8) & 0xFF);
    }
    return out;
  }
  if (opName === '.4byte' || opName === '.word' || opName === '.long') {
    const out = [];
    for (const a of op.args) {
      const v = resolveValue(a, labelOffsets, warnings) >>> 0;
      out.push(v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF);
    }
    return out;
  }
  if (opName === '.string' || opName === '.asciz') {
    if (!op.args[0]) return [0];
    const str = unquoteAsmString(op.args[0]);
    const bytes = [];
    for (const ch of str) bytes.push(ch.charCodeAt(0) & 0xFF);
    bytes.push(0); // NUL terminate
    return bytes;
  }
  if (opName === '.ascii') {
    if (!op.args[0]) return [];
    const str = unquoteAsmString(op.args[0]);
    const bytes = [];
    for (const ch of str) bytes.push(ch.charCodeAt(0) & 0xFF);
    return bytes;
  }
  if (opName === '.space' || opName === '.skip') {
    const n = resolveValue(op.args[0], labelOffsets, warnings) | 0;
    const fill = op.args[1] !== undefined ? (resolveValue(op.args[1], labelOffsets, warnings) & 0xFF) : 0;
    return Array(Math.max(0, Math.min(n, 4096))).fill(fill);
  }

  // ─── HANDLERS NATIFS battle_anim_script (goal T4 2026-06-10) ─────────────
  // The createsprite/createvisualtask/createsoundtask macros compute
  // argsCount via local labels ((.L2-.L1)/2) and argVar via .if — the generic
  // expansion emitted argsCount=subpriority -> TOTAL MISALIGNMENT of the
  // scripts (PC landed in the operands). Native emission 1:1.
  if (_currentScriptContext === 'battle_anim_script' && opName === 'createsprite') {
    // createsprite template, anim_battler, subpriority_offset, argv...
    const out = [0x02];
    const tpl = resolveValue(op.args[0], labelOffsets, warnings) >>> 0;
    out.push(tpl & 0xFF, (tpl >> 8) & 0xFF, (tpl >> 16) & 0xFF, (tpl >>> 24) & 0xFF);
    const battler = resolveValue(op.args[1], labelOffsets, warnings);
    const subprio = resolveValue(op.args[2], labelOffsets, warnings);
    // 1:1 : ANIM_TARGET(=1) -> ANIMSPRITE_IS_TARGET(0x80) | (subprio & 0x7F).
    const argVar = (battler === 1 ? 0x80 : 0) | (subprio & 0x7F);
    out.push(argVar & 0xFF);
    const argv = op.args.slice(3);
    out.push(argv.length & 0xFF);
    for (const a of argv) {
      const v = resolveValue(a, labelOffsets, warnings) & 0xFFFF;
      out.push(v & 0xFF, (v >> 8) & 0xFF);
    }
    return out;
  }
  if (_currentScriptContext === 'battle_anim_script' && opName === 'createvisualtask') {
    const out = [0x03];
    const addr = resolveValue(op.args[0], labelOffsets, warnings) >>> 0;
    out.push(addr & 0xFF, (addr >> 8) & 0xFF, (addr >> 16) & 0xFF, (addr >>> 24) & 0xFF);
    out.push(resolveValue(op.args[1], labelOffsets, warnings) & 0xFF); // priority
    const argv = op.args.slice(2);
    out.push(argv.length & 0xFF);
    for (const a of argv) {
      const v = resolveValue(a, labelOffsets, warnings) & 0xFFFF;
      out.push(v & 0xFF, (v >> 8) & 0xFF);
    }
    return out;
  }
  if (_currentScriptContext === 'battle_anim_script' && opName === 'createsoundtask') {
    const out = [0x1F];
    const addr = resolveValue(op.args[0], labelOffsets, warnings) >>> 0;
    out.push(addr & 0xFF, (addr >> 8) & 0xFF, (addr >> 16) & 0xFF, (addr >>> 24) & 0xFF);
    const argv = op.args.slice(1);
    out.push(argv.length & 0xFF);
    for (const a of argv) {
      const v = resolveValue(a, labelOffsets, warnings) & 0xFFFF;
      out.push(v & 0xFF, (v >> 8) & 0xFF);
    }
    return out;
  }

  // Macro invocation? Resolve by context (= 1:1 decomp .include scoping).
  const macro = lookupMacro(opName, scriptContext);
  if (macro) {
    const bindings = bindArgs(macro.args, op.args);
    const out = [];
    for (const inner of macro.body) {
      const subbed = substituteArgs(inner, bindings);
      out.push(...emitOp(subbed, labelOffsets, warnings, depth + 1, fileUnknownCounts, scriptContext));
    }
    return out;
  }

  // C function-like macro invocation `FOO(BAR)` — these come from .inc files
  // that include C .h headers (e.g. constants/tms_hms.inc) and rely on the C
  // preprocessor to expand them. We don't do C preprocessing here; skip silently.
  if (/^[A-Z_]\w*\([^)]*\)$/.test(opName)) return [];

  // Unknown: skip + warn + count
  if (warnings && !opName.startsWith('.')) warnings.add(`unknown_op:${opName}`);
  if (fileUnknownCounts && !opName.startsWith('.')) {
    fileUnknownCounts.set(opName, (fileUnknownCounts.get(opName) || 0) + 1);
  }
  return [];
}

/** Unquote asm string literal: "foo\nbar" → foo<LF>bar */
function unquoteAsmString(s) {
  if (s.length >= 2 && s[0] === '"' && s[s.length - 1] === '"') s = s.slice(1, -1);
  return s
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\0/g, '\0')
    .replace(/\\\\/g, '\\')
    .replace(/\\"/g, '"');
}

/** Map script file path → macro context (= 1:1 decomp .include scoping). */
function getScriptContext(relInput) {
  const norm = relInput.replace(/\\/g, '/');
  if (norm.startsWith('data/battle_scripts')) return 'battle_script';
  if (norm.startsWith('data/battle_ai_scripts')) return 'battle_ai_script';
  if (norm.startsWith('data/battle_anim_scripts')) return 'battle_anim_script';
  if (norm.includes('battle_anim/')) return 'battle_anim_script';
  if (norm.startsWith('data/contest_ai_scripts')) return 'contest_ai_script';
  if (norm.startsWith('data/scripts')) return 'event';
  if (norm.includes('mystery_event')) return 'mystery_event_script';
  // Default : overworld event scripts (covers most data/maps/etc.).
  return 'event';
}

/** Process one script-data.ts file. Returns null if no OPS/LABELS. */
function processScript(absPath, relInput) {
  const src = readFileSync(absPath, 'utf8');

  // Extract OPS array via eval (valid JS literal)
  const opsMatch = src.match(/export const OPS\s*=\s*(\[[\s\S]*?\])\s*as const;/);
  if (!opsMatch) return null;
  let ops;
  try { ops = new Function('return ' + opsMatch[1])(); }
  catch { return null; }
  if (!Array.isArray(ops) || ops.length === 0) return null;

  // Extract LABELS array via eval
  let labels = [];
  const labelsMatch = src.match(/export const LABELS\s*=\s*(\[[\s\S]*?\])\s*as const;/);
  if (labelsMatch) {
    try { labels = new Function('return ' + labelsMatch[1])(); }
    catch { labels = []; }
    if (!Array.isArray(labels)) labels = [];
  }

  // Build instrIdx → labels[] mapping
  const instrIdxLabels = new Map();
  for (const l of labels) {
    if (!instrIdxLabels.has(l.instrIndex)) instrIdxLabels.set(l.instrIndex, []);
    instrIdxLabels.get(l.instrIndex).push(l);
  }

  const scriptContext = getScriptContext(relInput);

  // Pass 1: compute byteOffset per instr & per label
  let byteOffset = 0;
  const labelOffsetsP1 = new Map();
  const dummyWarnings = new Set();
  for (let i = 0; i < ops.length; i++) {
    if (instrIdxLabels.has(i)) {
      for (const l of instrIdxLabels.get(i)) labelOffsetsP1.set(l.name, byteOffset);
    }
    const bytes = emitOp(ops[i], labelOffsetsP1, dummyWarnings, 0, null, scriptContext);
    byteOffset += bytes.length;
  }

  // Pass 2: actual emit (warnings = Map opName → count occurrences this file)
  const bytes = [];
  const warnings = new Set();
  const fileUnknownCounts = new Map();
  for (let i = 0; i < ops.length; i++) {
    bytes.push(...emitOp(ops[i], labelOffsetsP1, warnings, 0, fileUnknownCounts, scriptContext));
  }
  for (const [k, v] of fileUnknownCounts) {
    unknownOpCounts.set(k, (unknownOpCounts.get(k) || 0) + v);
  }

  // Build label map (sorted by offset)
  const labelMap = {};
  for (const [name, off] of labelOffsetsP1) labelMap[name] = off;

  // Stats
  const unknownOps = [...warnings].filter(w => w.startsWith('unknown_op:')).length;
  const unresolvedSymbols = [...warnings].filter(w => !w.startsWith('unknown_op:')).length;
  // One-off DEBUG: DEBUG_WARN_FILE=battle_scripts_1 -> dump of the warnings.
  if (process.env.DEBUG_WARN_FILE && relInput.includes(process.env.DEBUG_WARN_FILE)) {
    console.error(`[DEBUG warnings ${relInput}] ${unresolvedSymbols} unresolved:`);
    for (const w of [...warnings].filter((x) => !x.startsWith('unknown_op:')).slice(0, 80)) console.error('   ', w);
  }

  return { bytes, labelMap, ops: ops.length, unknownOps, unresolvedSymbols };
}

// ─── Run compilation across all script-bearing files ─────────────────────────

const inputs = globSync('**/*-data.ts', { cwd: asmRoot })
  .filter(p => !p.startsWith('asm/macros/'))   // skip macro defs themselves
  .filter(p => !p.startsWith('_'));

console.log(`  Compiling ${inputs.length} candidate files...`);

let okCount = 0, skipCount = 0;
const totalStats = { ops: 0, bytes: 0, unknownOps: 0, unresolvedSymbols: 0, labels: 0 };
const unknownOpCounts = new Map(); // global tally
const indexEntries = [];
const startTime = Date.now();

for (const rel of inputs) {
  const absIn = join(asmRoot, rel);
  let result;
  try {
    result = processScript(absIn, rel);
  } catch (e) {
    console.error(`[ERR] ${rel}: ${e.message}`);
    continue;
  }
  if (!result || result.bytes.length === 0) { skipCount++; continue; }

  const outRel = rel.replace(/\\/g, '/').replace(/-data\.ts$/, '-bytecode.ts');
  const outAbs = join(outRoot, outRel);
  mkdirSync(dirname(outAbs), { recursive: true });

  // Build TS file
  const labelEntries = Object.entries(result.labelMap).sort((a, b) => a[1] - b[1]);
  const tsContent = [
    `// AUTO-GENERATED from ${rel.replace(/\\/g, '/')} by compile-decomp-bytecode.mjs`,
    `// Do not edit manually — re-run \`npm run extract:bytecode\` to refresh.`,
    `//`,
    `// Generated: ${NOW}`,
    `// Stats: ops=${result.ops}, bytes=${result.bytes.length}, labels=${labelEntries.length}, unknownOps=${result.unknownOps}, unresolvedSymbols=${result.unresolvedSymbols}`,
    '',
    `/** Label name → byte offset within BYTECODE. */`,
    `export const LABELS: Record<string, number> = {`,
    ...labelEntries.map(([n, o]) => `  ${JSON.stringify(n)}: ${o},`),
    `};`,
    '',
    `/** Compiled bytecode — pass to a VM along with LABELS for jump resolution. */`,
    `export const BYTECODE: readonly number[] = [${result.bytes.join(',')}] as const;`,
    '',
    `export const STATS = { ops: ${result.ops}, bytes: ${result.bytes.length}, labels: ${labelEntries.length}, unknownOps: ${result.unknownOps}, unresolvedSymbols: ${result.unresolvedSymbols} } as const;`,
    '',
  ].join('\n');

  writeFileSync(outAbs, tsContent);

  okCount++;
  totalStats.ops += result.ops;
  totalStats.bytes += result.bytes.length;
  totalStats.unknownOps += result.unknownOps;
  totalStats.unresolvedSymbols += result.unresolvedSymbols;
  totalStats.labels += labelEntries.length;
  indexEntries.push({ outRel: outRel.replace(/\.ts$/, ''), bytes: result.bytes.length, labels: labelEntries.length });
}

// Build index
const indexLines = [
  `// AUTO-GENERATED by compile-decomp-bytecode.mjs — Generated: ${NOW}`,
  `// Re-export every per-file bytecode module under a unique namespace.`,
  '',
];
indexEntries.sort((a, b) => a.outRel.localeCompare(b.outRel));
const usedNs = new Map();
for (const e of indexEntries) {
  // Build namespace: split on /, \, -, _ then camelCase
  const parts = e.outRel.split(/[\/\\\-_]+/).filter(Boolean);
  let ns = parts
    .map((p, i) => i === 0 ? p.toLowerCase() : (p[0].toUpperCase() + p.slice(1).toLowerCase()))
    .join('')
    .replace(/[^A-Za-z0-9]/g, '');
  // Avoid collisions
  if (usedNs.has(ns)) {
    const n = usedNs.get(ns) + 1;
    usedNs.set(ns, n);
    ns = `${ns}${n}`;
  } else usedNs.set(ns, 1);
  indexLines.push(`export * as ${ns} from './${e.outRel}';`);
}
indexLines.push('');
writeFileSync(join(outRoot, '_all-bytecode-index.ts'), indexLines.join('\n'));

// Phase 1.3 G — export SYMBOLS_TABLE (= id → name mapping for memory-map.ts).
const symbolsTableLines = [
  `// AUTO-GENERATED by compile-decomp-bytecode.mjs — Generated: ${NOW}`,
  `// Symbol table : maps id (= bytecode marker '0xF0000000 | id') to asm symbol name.`,
  `// Used by battle/memory-map.ts via bindSymbol(id, name).`,
  `// Phase 1.3 G: ${idToSymbol.length} symbols discovered.`,
  '',
  `export const SYMBOLS_TABLE: ReadonlyArray<{ id: number; name: string }> = [`,
  ...idToSymbol.map((name, id) => `  { id: ${id}, name: ${JSON.stringify(name)} },`),
  `];`,
  '',
  `export const SYMBOL_MARKER = 0xF0000000;`,
  `export const SYMBOL_MASK   = 0x0FFFFFFF;`,
  '',
];
writeFileSync(join(outRoot, '_anim-symbols-table.ts'), [
  '// AUTO-GENERATED by compile-decomp-bytecode.mjs — DEDICATED table for battle_anim_scripts.',
  '// Nominal markers (SYMBOL_MARKER | id, ids 0x1000+) for the C ptrs of the anim',
  "// scripts (AnimTask_*, sprite templates, SpriteCB_*) -> routed by runtime REGISTRY.",
  '',
  'export const ANIM_SYMBOLS_TABLE: ReadonlyArray<{ id: number; name: string }> = [',
  ...[...animSymbolIds.entries()].map(([name, id]) => `  { id: ${id}, name: ${JSON.stringify(name)} },`),
  '];',
  '',
].join('\n'));
writeFileSync(join(outRoot, '_symbols-table.ts'), symbolsTableLines.join('\n'));
console.log(`  Symbols table : ${idToSymbol.length} unique symbols → _symbols-table.ts`);

// All unknown ops (sorted desc)
const topUnknown = [...unknownOpCounts.entries()]
  .sort((a, b) => b[1] - a[1]);

writeFileSync(join(outRoot, '_stats.json'), JSON.stringify({
  generatedAt: NOW,
  inputCount: inputs.length,
  okCount, skipCount,
  totalStats,
  topUnknownOps: Object.fromEntries(topUnknown),
  durationMs: Date.now() - startTime,
}, null, 2));

const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
console.log(`\n[bytecode] Done in ${elapsed}s`);
console.log(`  Compiled: ${okCount}  Skipped (no OPS): ${skipCount}`);
console.log(`  Totals:`);
console.log(`    OPS processed         ${totalStats.ops.toLocaleString()}`);
console.log(`    bytes emitted         ${totalStats.bytes.toLocaleString()}`);
console.log(`    labels resolved       ${totalStats.labels.toLocaleString()}`);
console.log(`    unknown ops           ${totalStats.unknownOps.toLocaleString()}`);
console.log(`    unresolved symbols    ${totalStats.unresolvedSymbols.toLocaleString()}`);
if (animConstWarnings.size) {
  console.log(`  ⚠ Anim constants NOT RESOLVED (swallowed as nominal markers — corrupted at runtime):`);
  for (const [name, n] of [...animConstWarnings.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`      ${name} ×${n}`);
  }
}
console.log(`  Output: ${outRoot.replace(/\\/g, '/')}`);
