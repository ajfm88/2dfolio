#!/usr/bin/env node
/**
 * lib/assemble-script.cjs — opcode serializer (byte-VM Phase 2/3).
 *
 * Turns a list of REAL OPCODES (output of expand-composites) into bytes,
 * via the `argLayout`s of the cmd-table. Architecture (cf docs/BYTE-VM-PLAN.md):
 *   - scripts are assembled then concatenated into a contiguous GLOBAL IMAGE
 *     (preserves the 1:1 fallthrough: a script without `end` falls into the next one);
 *   - a `.4byte` pointer to a SCRIPT → RELOCATION (global offset of the label,
 *     patched by the linker) = real offset, like a ROM address;
 *   - a `.4byte` pointer to an external resource that cannot be replicated (text/movement/
 *     mart/native/RAM-global) → synthetic SYMBOL id (resolved at runtime by the
 *     handler: getText/getMovement/…);
 *   - `map` (2 bytes) → MapSymbols id; `stringvar` (1 byte) STR_VAR_*→0/1/2;
 *     `special` (2 bytes) = id + conditional waitstate.
 *
 * Variable-layout families (1:1 event.inc): warp (formatwarp), trainerbattle
 * (byType), *AT variants (choice by `map` arg).
 *
 * API: assembleScript(realOps, env) -> { bytes:Uint8Array, relocs:[{pos,label}] }
 *   relocs = positions (in the script's buffer) of the script pointers to patch
 *            with the global offset of the target `label`.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./decomp-constants.cjs');

const ROOT = path.join(__dirname, '..', '..');
const TABLE = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/decomp/em/script-cmd-table.json'), 'utf8'));
const SPECIALS = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/decomp/em/specials-table.json'), 'utf8'));
const OPCODES = TABLE.opcodes;

const WARP_FAMILY = new Set([
  'warp', 'warpsilent', 'warpdoor', 'warpteleport', 'setwarp', 'setdynamicwarp',
  'setdivewarp', 'setholewarp', 'setescapewarp', 'warpspinenter', 'warpmossdeepgym', 'warpwhitefade',
]);
const NATIVE_OPS = new Set(['callnative', 'gotonative']);

const u8 = (v) => [v & 0xFF];
const u16 = (v) => [v & 0xFF, (v >> 8) & 0xFF];
const u32 = (v) => [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF];

class SymbolTable {
  // id 0 = RESERVED = NULL (like ROM address 0): a `.4byte 0` pointer (e.g.
  // `message NULL`) means "use ctx->data[0]", never symbol 0.
  constructor() { this.byLabel = new Map(); this.list = [{ id: 0, kind: 'null', label: '' }]; }
  id(label, kind) {
    if (this.byLabel.has(label)) return this.byLabel.get(label);
    const id = this.list.length;
    this.list.push({ id, kind, label });
    this.byLabel.set(label, id);
    return id;
  }
}
class MapSymbols {
  constructor() { this.byName = new Map(); this.list = []; }
  id(mapConst) {
    if (this.byName.has(mapConst)) return this.byName.get(mapConst);
    const id = this.list.length;
    this.list.push({ id, mapConst });
    this.byName.set(mapConst, id);
    return id;
  }
}

/** env: classify(label)->kind; isScript(label)->bool (label in the global image);
 *  localIds: LOCALID_* name -> number (per map, mutable between scripts). */
function makeEnv(classify, isScript, localIds) {
  const symbols = new SymbolTable();
  const mapSymbols = new MapSymbols();
  const env = {
    symbols, mapSymbols, classify, isScript, localIds,
    const(tok, ctx) {
      if (env.localIds && env.localIds[tok] !== undefined) return env.localIds[tok];
      const v = C.resolve(tok);
      if (v === undefined) throw new Error(`constant not resolved: '${tok}'${ctx ? ' @ ' + ctx : ''}`);
      return v;
    },
    sym(label, kind) { return symbols.id(label, kind || classify(label) || 'unknown'); },
    mapSym(mapConst) { return mapSymbols.id(mapConst); },
    special(name) { const e = SPECIALS.byName[name]; if (!e) throw new Error(`unknown special: '${name}'`); return e; },
  };
  return env;
}

/** Emits a 4-byte pointer into `out`: literal value, otherwise script reloc, otherwise symbol. */
function emitPtr(out, relocs, raw, env, opName) {
  const n = C.resolve(raw);
  if (n !== undefined) { out.push(...u32(n)); return; }               // literal/const value
  if (NATIVE_OPS.has(opName)) { out.push(...u32(env.sym(raw, 'native'))); return; }
  if (env.isScript && env.isScript(raw)) {                            // script pointer -> reloc
    relocs.push({ pos: out.length, label: raw });
    out.push(0, 0, 0, 0);
    return;
  }
  out.push(...u32(env.sym(raw)));                                     // external resource -> symbol
}

/** Emits a real opcode into `out` (+ relocs). */
function emitOpcode(out, relocs, name, args, env) {
  const rec = OPCODES[name];
  if (!rec) throw new Error(`unknown real opcode: '${name}'`);

  if (WARP_FAMILY.has(name)) return emitWarp(out, rec, args, env);
  if (name === 'trainerbattle') return emitTrainerbattle(out, relocs, rec, args, env);

  let chosen = rec;
  if (rec.variants) {
    const provided = args.filter((a) => a !== undefined && a !== '').length;
    chosen = rec.variants.find((v) => v.args.length === provided)
      || rec.variants.reduce((a, b) => (b.args.length <= provided && b.args.length > a.args.length ? b : a), rec.variants[0]);
  }

  const defByName = Object.create(null);
  for (const p of (rec.params || [])) if (p.def !== undefined) defByName[p.name] = p.def;

  out.push(chosen.cmdId);
  let argIdx = 0;
  let appendWaitstate = false;

  for (const slot of chosen.args) {
    const isFixedLiteral = slot.fixed !== undefined && (slot.kind === 'u8' || slot.kind === 'u16' || slot.kind === 'u32');
    if (isFixedLiteral) { out.push(...byWidth(slot.width, env.const(slot.fixed, name))); continue; }

    let raw = args[argIdx];
    if ((raw === undefined || raw === '') && slot.name && defByName[slot.name] !== undefined) raw = defByName[slot.name];
    argIdx++;
    if (raw === undefined || raw === '') throw new Error(`missing arg for ${name}.${slot.name || '?'}`);

    switch (slot.kind) {
      case 'map': out.push(...u16(env.mapSym(raw))); break;
      case 'stringvar': out.push(...u8(stringvarId(raw, env))); break;
      case 'special': {
        const sp = env.special(raw); out.push(...u16(sp.id));
        if (rec.appendsWaitstate && sp.waitstate) appendWaitstate = true;
        break;
      }
      case 'u8': case 'u16': case 'u32':
        if (slot.width === 4) emitPtr(out, relocs, raw, env, name);
        else out.push(...byWidth(slot.width, env.const(raw, name)));
        break;
      default: throw new Error(`unknown slot kind: ${slot.kind} (${name})`);
    }
  }
  if (appendWaitstate) out.push(OPCODES['waitstate'].cmdId);
}

function byWidth(w, v) { return w === 1 ? u8(v) : w === 2 ? u16(v) : u32(v); }

function stringvarId(tok, env) {
  if (tok === 'STR_VAR_1') return 0;
  if (tok === 'STR_VAR_2') return 1;
  if (tok === 'STR_VAR_3') return 2;
  return env.const(tok, 'stringvar') & 0xFF;
}

/** formatwarp: map(2)+warpId(1)+x(2)+y(2). No script pointer -> no reloc. */
function emitWarp(out, rec, args, env) {
  out.push(rec.cmdId);
  out.push(...u16(env.mapSym(args[0])));
  const extra = args.slice(1).filter((a) => a !== undefined && a !== '');
  const WARP_ID_NONE = C.resolve('WARP_ID_NONE');
  let warpId, x, y;
  if (extra.length === 0) { warpId = WARP_ID_NONE; x = -1; y = -1; }
  else if (extra.length === 1) { warpId = env.const(extra[0], 'warp'); x = -1; y = -1; }
  else if (extra.length === 2) { warpId = WARP_ID_NONE; x = env.const(extra[0], 'warp'); y = env.const(extra[1], 'warp'); }
  else { warpId = env.const(extra[0], 'warp'); x = env.const(extra[1], 'warp'); y = env.const(extra[2], 'warp'); }
  out.push(...u8(warpId), ...u16(x), ...u16(y));
}

/** trainerbattle: type(1)+trainer(2)+local_id(2)+N pointers (text OR script) depending on the type. */
function emitTrainerbattle(out, relocs, rec, args, env) {
  out.push(rec.cmdId);
  const typeVal = env.const(args[0], 'trainerbattle.type');
  out.push(...u8(typeVal));
  out.push(...u16(env.const(args[1], 'trainerbattle.trainer')));
  out.push(...u16(env.const(args[2], 'trainerbattle.local_id')));
  let typeName = rec.byType[args[0]] ? args[0] : null;
  if (!typeName) for (const k of Object.keys(rec.byType)) if (C.resolve(k) === typeVal) { typeName = k; break; }
  const ptrs = (typeName && rec.byType[typeName]) || [];
  for (let i = 0; i < ptrs.length; i++) {
    const raw = args[3 + i];
    if (raw === undefined || raw === '') throw new Error(`trainerbattle: pointer ${i} missing (type ${typeName})`);
    emitPtr(out, relocs, raw, env, 'trainerbattle');   // text -> symbol, event script -> reloc
  }
}

/** Assembles a list of real opcodes -> {bytes, relocs}. Throws on any unresolved reference. */
function assembleScript(realOps, env) {
  const out = [];
  const relocs = [];
  for (const op of realOps) {
    if (op.name === '__raw') continue;
    emitOpcode(out, relocs, op.name, op.args, env);
  }
  return { bytes: Uint8Array.from(out), relocs };
}

module.exports = { assembleScript, emitOpcode, emitPtr, makeEnv, SymbolTable, MapSymbols, OPCODES, u8, u16, u32 };
