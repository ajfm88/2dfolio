#!/usr/bin/env node
const { decompRoot: getDecompRoot, projectRoot: localProjectRoot } = require('./lib/decomp-root.cjs');
const { resolve: resolveS2Path } = require('node:path');
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-script-cmd-table.cjs — FOUNDATION of the byte-VM (Phase 1).
 *
 * Parses the 2 canonical sources of the decomp to produce the command table
 * of the 1:1 bytecode script engine:
 *   1. data/script_cmd_table.inc  → SCR_OP_* → cmdId (enum order, 0x00..0xE2)
 *   2. asm/macros/event.inc       → macro → byte layout of the arguments
 *
 * Output: public/decomp/em/script-cmd-table.json
 *   {
 *     meta:    { counts... },
 *     enum:    [ { op, cmdId, handler }, ... ]              // 227 ordered entries
 *     opcodes: { <macroName>: { op, cmdId, handler, args:[{name,width,kind,fixed?}],
 *                               totalBytes, appendsWaitstate?, variants?, byType? }, ... }
 *     composites: { <macroName>: { params:[...], body:[lines] } }   // macros without cmd-byte
 *   }
 *
 * "kind" of an argument slot:
 *   u8 / u16 / u32   → .byte / .2byte / .4byte (value or pointer; see name for the role)
 *   map              → 2 sequential bytes (group, num) emitted by the `map` macro
 *   stringvar        → 1 byte (STR_VAR_* index) emitted by the `stringvar` macro
 *   special          → 2 bytes = SPECIAL_<fn> (the special's id, see data/specials.inc)
 *
 * The goal: a file from which the compiler (Phase 2) AND the byte VM (Phase 3) take
 * the truth — how many bytes to read/write per opcode, and in what order.
 *
 * Build tool (not 1:1) — deterministic, re-runnable.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const DECOMP = resolveDecomp('');
const CMD_TABLE_INC = path.join(DECOMP, 'data/script_cmd_table.inc');
const EVENT_INC = path.join(DECOMP, 'asm/macros/event.inc');
const OUT = path.join(__dirname, '..', 'public/decomp/em/script-cmd-table.json');

// Macro files to parse. event.inc = source of the real opcodes (.byte SCR_OP_*).
// The others define ONLY composites (frontier/trainer hill) that expand
// to event.inc opcodes (setvar + special CallFrontierUtilFunc, etc.). Used
// in the Battle Frontier / Battle Tent / Trainer Hill maps.
const MACRO_FILES = [
  EVENT_INC,
  path.join(DECOMP, 'asm/macros/battle_frontier/frontier_util.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/apprentice.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/battle_arena.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/battle_dome.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/battle_factory.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/battle_palace.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/battle_pike.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/battle_pyramid.inc'),
  path.join(DECOMP, 'asm/macros/battle_frontier/battle_tower.inc'),
  path.join(DECOMP, 'asm/macros/battle_tent.inc'),
  path.join(DECOMP, 'asm/macros/trainer_hill.inc'),
];

// ─────────────────────────────────────────────────────────────────────────────
// PASS 1 — script_cmd_table.inc : SCR_OP_* → cmdId (enum order)
// ─────────────────────────────────────────────────────────────────────────────
function parseCmdTable() {
  const txt = fs.readFileSync(CMD_TABLE_INC, 'utf8');
  const lines = txt.split(/\r?\n/);
  const entries = [];        // { op, handler, cmdId, declaredHex }
  const opToId = new Map();
  const re = /^\s*script_cmd_table_entry\s+(SCR_OP_\w+)\s+(\w+)\s*@\s*0x([0-9a-fA-F]+)/;
  for (const line of lines) {
    const m = line.match(re);
    if (!m) continue;
    const op = m[1];
    const handler = m[2];
    const declaredHex = parseInt(m[3], 16);
    const cmdId = entries.length;       // enum order = position
    if (cmdId !== declaredHex) {
      throw new Error(`cmdId mismatch: ${op} position=${cmdId} but comment says 0x${m[3]}`);
    }
    opToId.set(op, cmdId);
    entries.push({ op, handler, cmdId, declaredHex });
  }
  return { entries, opToId };
}

// ─────────────────────────────────────────────────────────────────────────────
// PASS 2 — event.inc : extract each .macro … .endm
// ─────────────────────────────────────────────────────────────────────────────
/** Splits a .inc file into macro blocks. Returns [{name, params, body, srcFile}]. */
function parseMacrosFile(file) {
  const txt = fs.readFileSync(file, 'utf8');
  const lines = txt.split(/\r?\n/);
  const macros = [];
  let cur = null;
  const short = path.basename(file);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const code = stripComment(raw);
    const mStart = code.match(/^\s*\.macro\s+(\w+)\s*(.*)$/);
    if (mStart && !cur) {
      cur = { name: mStart[1], params: parseParams(mStart[2]), body: [], line: i + 1, srcFile: short };
      continue;
    }
    if (/^\s*\.endm\b/.test(code) && cur) {
      macros.push(cur);
      cur = null;
      continue;
    }
    if (cur) cur.body.push(raw);
  }
  return macros;
}

/** Concatenates the macros of all MACRO_FILES (event.inc first). Detects duplicates. */
function parseMacros() {
  const all = [];
  const seen = new Map();
  for (const f of MACRO_FILES) {
    for (const m of parseMacrosFile(f)) {
      if (seen.has(m.name)) console.warn(`⚠️  macro duplicated: ${m.name} (${seen.get(m.name)} + ${m.srcFile})`);
      else seen.set(m.name, m.srcFile);
      all.push(m);
    }
  }
  return all;
}

/** Removes a `@ …` comment (outside strings — there are no strings here). */
function stripComment(line) {
  const at = line.indexOf('@');
  return at === -1 ? line : line.slice(0, at);
}

/** "destination:req, value:req, warn=TRUE" → [{name:'destination'}, {name:'value'}, {name:'warn',def:'TRUE'}]. */
function parseParams(s) {
  s = s.trim();
  if (!s) return [];
  return s.split(',').map((p) => {
    p = p.trim();
    let def = undefined;
    const eq = p.indexOf('=');
    if (eq !== -1) { def = p.slice(eq + 1).trim(); p = p.slice(0, eq).trim(); }
    p = p.replace(/:req$/, '').trim();
    return def === undefined ? { name: p } : { name: p, def };
  }).filter((x) => x.name);
}

// ─────────────────────────────────────────────────────────────────────────────
// Analysis of a macro's body
// ─────────────────────────────────────────────────────────────────────────────

/** One body line → structured directive, or null if empty/comment/inert control. */
function parseDirective(rawLine) {
  const code = stripComment(rawLine).trim();
  if (code === '') return null;
  // Control / inert directives (emit no data bytes).
  if (/^\.(warning|error|set|align|global|ifndef|ifdef|endif|else|elseif|if|ifb|ifnb|ifc|ifeq|ifne|purgem)\b/.test(code)) {
    return { kind: 'control', code };
  }
  let m;
  if ((m = code.match(/^\.byte\s+(.+)$/)))  return { kind: 'emit', dir: 'byte',  width: 1, arg: m[1].trim() };
  if ((m = code.match(/^\.2byte\s+(.+)$/))) return { kind: 'emit', dir: '2byte', width: 2, arg: m[1].trim() };
  if ((m = code.match(/^\.4byte\s+(.+)$/))) return { kind: 'emit', dir: '4byte', width: 4, arg: m[1].trim() };
  // Sub-emitters (other macros that produce bytes).
  if ((m = code.match(/^map\s+(.+)$/)))        return { kind: 'call', sub: 'map', arg: m[1].trim() };
  if ((m = code.match(/^formatwarp\b\s*(.*)$/))) return { kind: 'call', sub: 'formatwarp', arg: m[1].trim() };
  if ((m = code.match(/^stringvar\s+(.+)$/)))  return { kind: 'call', sub: 'stringvar', arg: m[1].trim() };
  if (/^waitstate\b/.test(code))               return { kind: 'call', sub: 'waitstate' };
  return { kind: 'unknown', code };
}

/** arg "\foo" → 'foo' (param ref), otherwise returned as-is (literal/const). */
function refName(arg) {
  const m = arg.match(/^\\(\w+)$/);
  return m ? m[1] : null;
}

/** Builds an argument slot from a .byte/.2byte/.4byte directive. */
function slotFromEmit(d) {
  const ref = refName(d.arg);
  const width = d.width;
  let kind = width === 1 ? 'u8' : width === 2 ? 'u16' : 'u32';
  // SPECIAL_<fn> in a .2byte → special id.
  if (width === 2 && /^SPECIAL_/.test(d.arg)) kind = 'special';
  const slot = { width, kind };
  if (ref) slot.name = ref;
  else slot.fixed = d.arg;          // literal / constant (e.g. showplayer `.byte 0`)
  return slot;
}

/** Expansion of a sub-emitter into slots. */
function slotsFromCall(d) {
  switch (d.sub) {
    case 'map':
      return [{ width: 2, kind: 'map', name: refName(d.arg) || d.arg }];   // 2 bytes: group, num
    case 'stringvar':
      return [{ width: 1, kind: 'stringvar', name: refName(d.arg) || d.arg }];
    case 'formatwarp':
      // map \map ; .byte warpId ; .2byte x ; .2byte y  (see event.inc formatwarp)
      return [
        { width: 2, kind: 'map', name: 'map' },
        { width: 1, kind: 'u8', name: 'warpId' },
        { width: 2, kind: 'u16', name: 'x' },
        { width: 2, kind: 'u16', name: 'y' },
      ];
    case 'waitstate':
      return [];   // handled separately (appendsWaitstate)
    default:
      throw new Error(`unknown sub-emitter: ${d.sub}`);
  }
}

/** STRAIGHT-LINE body (without .if) → {op, args, appendsWaitstate, unknown[]}. */
function analyzeStraightLine(macro, dirs) {
  let op = null;
  const args = [];
  let appendsWaitstate = false;
  const unknown = [];
  for (const d of dirs) {
    if (d.kind === 'control') continue;
    if (d.kind === 'unknown') { unknown.push(d.code); continue; }
    if (d.kind === 'emit') {
      // The 1st .byte SCR_OP_* = the command byte.
      if (op === null && d.dir === 'byte' && /^SCR_OP_/.test(d.arg)) { op = d.arg.trim(); continue; }
      args.push(slotFromEmit(d));
      continue;
    }
    if (d.kind === 'call') {
      if (d.sub === 'waitstate') { appendsWaitstate = true; continue; }
      for (const s of slotsFromCall(d)) args.push(s);
      continue;
    }
  }
  return { op, args, appendsWaitstate, unknown };
}

/** Splits a body with ONE top-level conditional block `.ifb \X / .else / .endif`. */
function splitIfb(dirsRaw) {
  // dirsRaw = raw lines of the body. We work at the text level for the .ifb.
  const trueLines = [], falseLines = [], prefix = [];
  let state = 'prefix';
  let ifbVar = null;
  for (const raw of dirsRaw) {
    const code = stripComment(raw).trim();
    let m;
    if ((m = code.match(/^\.ifb\s+\\(\w+)/)) && state === 'prefix') { state = 'true'; ifbVar = m[1]; continue; }
    if (/^\.else\b/.test(code) && state === 'true') { state = 'false'; continue; }
    if (/^\.endif\b/.test(code) && (state === 'true' || state === 'false')) { state = 'done'; continue; }
    if (state === 'prefix') prefix.push(raw);
    else if (state === 'true') trueLines.push(raw);
    else if (state === 'false') falseLines.push(raw);
    else prefix.push(raw); // after endif
  }
  return { ifbVar, prefix, trueLines, falseLines };
}

/** trainerbattle: fixed prefix + variable pointers per TRAINER_BATTLE_*. */
function analyzeTrainerbattle(macro) {
  // Prefix: .byte SCR_OP_TRAINERBATTLE / .byte type / .2byte trainer / .2byte local_id
  const args = [
    { width: 1, kind: 'u8', name: 'type' },
    { width: 2, kind: 'u16', name: 'trainer' },
    { width: 2, kind: 'u16', name: 'local_id' },
  ];
  // Parses the .if \type == X … branches (each a run of .4byte pointers)
  const byType = {};
  let curType = null;
  for (const raw of macro.body) {
    const code = stripComment(raw).trim();
    let m;
    if ((m = code.match(/^\.(?:if|elseif)\s+\\type\s*==\s*(\w+)/))) { curType = m[1]; byType[curType] = []; continue; }
    if (/^\.endif\b/.test(code)) { curType = null; continue; }
    if (curType && (m = code.match(/^\.4byte\s+\\(\w+)/))) byType[curType].push(m[1]);
  }
  return { op: 'SCR_OP_TRAINERBATTLE', args, byType };
}

// ─────────────────────────────────────────────────────────────────────────────
// Driver
// ─────────────────────────────────────────────────────────────────────────────
function main() {
  const { entries, opToId } = parseCmdTable();
  const macros = parseMacros();

  const opcodes = {};
  const composites = {};
  const flagged = [];        // real macros with an unknown directive
  const emittersByOp = new Map(); // SCR_OP → [macroNames]

  const VARIANT_MACROS = new Set(['applymovement', 'waitmovement', 'removeobject', 'addobject']);

  function recordEmitter(op, name) {
    if (!emittersByOp.has(op)) emittersByOp.set(op, []);
    emittersByOp.get(op).push(name);
  }
  function resolveId(op, macroName) {
    if (!opToId.has(op)) throw new Error(`SCR_OP not found in the cmd-table: ${op} (macro ${macroName})`);
    return opToId.get(op);
  }
  function handlerOf(op) {
    const e = entries.find((x) => x.op === op);
    return e ? e.handler : null;
  }

  for (const macro of macros) {
    const dirs = macro.body.map(parseDirective).filter(Boolean);
    const hasCmdByte = dirs.some((d) => d.kind === 'emit' && d.dir === 'byte' && /^SCR_OP_/.test(d.arg));
    const hasConditional = macro.body.some((l) => /^\s*\.(if|ifb|ifnb|ifc|elseif)\b/.test(stripComment(l)));

    if (!hasCmdByte) {
      // Composite / helper: no command byte of its own → we keep the raw body.
      composites[macro.name] = {
        src: macro.srcFile,
        params: macro.params,
        body: macro.body.map((l) => l.replace(/\t/g, '    ').replace(/\s+$/, '')).filter((l) => l.trim() !== ''),
      };
      continue;
    }

    // ── trainerbattle (layout variable per type) ──
    if (macro.name === 'trainerbattle') {
      const tb = analyzeTrainerbattle(macro);
      const cmdId = resolveId(tb.op, macro.name);
      opcodes[macro.name] = { op: tb.op, cmdId, handler: handlerOf(tb.op), params: macro.params, args: tb.args, byType: tb.byType };
      recordEmitter(tb.op, macro.name);
      continue;
    }

    // ── variants *AT (optional map) ──
    if (VARIANT_MACROS.has(macro.name) && hasConditional) {
      const { ifbVar, prefix, trueLines, falseLines } = splitIfb(macro.body);
      const aTrue = analyzeStraightLine(macro, [...prefix, ...trueLines].map(parseDirective).filter(Boolean));
      const aFalse = analyzeStraightLine(macro, [...prefix, ...falseLines].map(parseDirective).filter(Boolean));
      // trueLines = `.ifb \map` branch (map ABSENT); falseLines = `.else` (map present).
      const variants = [
        { when: `${ifbVar}_absent`, op: aTrue.op, cmdId: resolveId(aTrue.op, macro.name), handler: handlerOf(aTrue.op),
          args: aTrue.args, totalBytes: totalBytes(aTrue.args) },
        { when: `${ifbVar}_present`, op: aFalse.op, cmdId: resolveId(aFalse.op, macro.name), handler: handlerOf(aFalse.op),
          args: aFalse.args, totalBytes: totalBytes(aFalse.args) },
      ];
      opcodes[macro.name] = { selectedBy: ifbVar, params: macro.params, variants };
      recordEmitter(aTrue.op, macro.name);
      recordEmitter(aFalse.op, macro.name);
      const unk = [...aTrue.unknown, ...aFalse.unknown];
      if (unk.length) flagged.push({ macro: macro.name, unknown: unk });
      continue;
    }

    // ── general case (straight-line; inert .if such as warn/special are ignored) ──
    const a = analyzeStraightLine(macro, dirs);
    if (!a.op) { flagged.push({ macro: macro.name, error: 'no SCR_OP detected' }); continue; }
    const cmdId = resolveId(a.op, macro.name);
    const rec = { op: a.op, cmdId, handler: handlerOf(a.op), params: macro.params, args: a.args, totalBytes: totalBytes(a.args) };
    if (a.appendsWaitstate) rec.appendsWaitstate = true;
    opcodes[macro.name] = rec;
    recordEmitter(a.op, macro.name);
    if (a.unknown.length) flagged.push({ macro: macro.name, unknown: a.unknown });
  }

  // ── Validation: is each cmdId covered by ≥1 emitting macro? ──
  const uncovered = entries.filter((e) => !emittersByOp.has(e.op)).map((e) => `${e.op} (0x${e.cmdId.toString(16)})`);

  const out = {
    meta: {
      note: 'Generated by scripts/extract-script-cmd-table.cjs — byte-VM FOUNDATION (Phase 1). DO NOT edit by hand.',
      cmdTableEntries: entries.length,
      realOpcodes: Object.keys(opcodes).length,
      composites: Object.keys(composites).length,
    },
    enum: entries.map((e) => ({ op: e.op, cmdId: e.cmdId, handler: e.handler })),
    opcodes,
    composites,
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n', 'utf8');

  // ── Rapport ──
  console.log(`=== extract-script-cmd-table ===`);
  console.log(`cmd-table entries : ${entries.length}  (0x00..0x${(entries.length - 1).toString(16)})`);
  console.log(`real opcodes      : ${Object.keys(opcodes).length}`);
  console.log(`composites/helpers: ${Object.keys(composites).length}`);
  console.log(`wrote             : ${path.relative(path.join(__dirname, '..'), OUT)}`);
  if (uncovered.length) {
    console.log(`\n⚠️  cmdIds NOT covered by an emitting macro (${uncovered.length}):`);
    for (const u of uncovered) console.log(`   - ${u}`);
  } else {
    console.log(`\n✅ All ${entries.length} cmdIds are covered by ≥1 macro.`);
  }
  if (flagged.length) {
    console.log(`\n⚠️  macros with an unknown directive / problem (${flagged.length}):`);
    for (const f of flagged) console.log(`   - ${f.macro}: ${JSON.stringify(f.unknown || f.error)}`);
  } else {
    console.log(`✅ No unknown directive in the real opcodes.`);
  }
}

function totalBytes(args) {
  return args.reduce((n, s) => n + (s.width || 0), 0);
}

main();
