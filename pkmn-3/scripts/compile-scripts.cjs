#!/usr/bin/env node
/**
 * compile-scripts.cjs — LINKER: emits the GLOBAL bytecode IMAGE (byte-VM).
 *
 * Concatenates ALL the event scripts (common + maps, in source order) into one
 * contiguous image -> preserves the 1:1 FALLTHROUGH (a script without `end`
 * falls into the next one; ~5 % of the scripts depend on it). The script
 * pointers (goto/call/event scripts of trainerbattle/…) become real
 * GLOBAL OFFSETS in the image (relocations patched in 2 passes) — like
 * ROM addresses. The non-replicable resources (text/movement/mart/native) →
 * SYMBOL ids resolved at runtime by the handler.
 *
 * Output: public/decomp/em/script-bytecode.json
 *   {
 *     meta: {...},
 *     image:        "<base64>",                 // Uint8Array of the whole image
 *     scriptOffsets:{ <label>: <offset> },      // entry point of each script/table
 *     symbols:      [ {kind, label}, ... ],     // id-indexed (external ptrs)
 *     mapSymbols:   [ <MAP_*>, ... ],           // id-indexed (map 2o refs)
 *     mapScripts:   { <MapName>: <MapScriptsLabel|null> },  // label of the header table
 *     mapScriptTables: { <label>: [ {name,args} ] },        // parsed map_script(_2) tables
 *     tail:         [ <label>, ... ],           // not compiled (documented tail)
 *   }
 *
 * #ifdef preprocessing faithful to RETAIL (UBFIX/BUGFIX OFF). Build-time, deterministic.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const E = require('./lib/expand-composites.cjs');
const A = require('./lib/assemble-script.cjs');
const C = require('./lib/decomp-constants.cjs');

const ROOT = path.join(__dirname, '..');
const dir = path.join(ROOT, 'public/decomp/em/scripts');
const mapsDir = path.join(ROOT, 'public/decomp/em/maps');
const OUT = path.join(ROOT, 'public/decomp/em/script-bytecode.json');
const DEFINES = new Set(); // retail: neither UBFIX nor BUGFIX

const movActions = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'public/decomp/em/movement-actions.json'), 'utf8'))));
const movEnd = new Set(['step_end', 'face_default', 'walk_in_place_down']);
const martLabels = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'public/decomp/em/mart-lists.json'), 'utf8'))));

function isMovement(lines) {
  if (!Array.isArray(lines) || !lines.length) return false;
  const last = String(lines[lines.length - 1]).trim();
  if (!movEnd.has(last)) return false;
  return lines.every((l) => { const t = String(l).trim(); return !t.includes(',') && (movActions.has(t.split(/\s+/)[0]) || movEnd.has(t)); });
}
function isTable(lines) { return lines.some((l) => /^\s*map_script(_2)?\b/.test(String(l))); }

function preprocess(lines) {
  const out = []; const stack = [{ active: true, taken: true }];
  const parentActive = () => stack.slice(0, -1).every((s) => s.active);
  const active = () => stack.every((s) => s.active);
  for (const raw of lines) {
    const s = String(raw).trim(); let m;
    if ((m = s.match(/^#ifdef\s+(\w+)/))) { const on = DEFINES.has(m[1]); stack.push({ active: active() && on, taken: on }); continue; }
    if ((m = s.match(/^#ifndef\s+(\w+)/))) { const on = !DEFINES.has(m[1]); stack.push({ active: active() && on, taken: on }); continue; }
    if (/^#else\b/.test(s)) { const t = stack[stack.length - 1]; t.active = parentActive() && !t.taken; t.taken = true; continue; }
    if (/^#endif\b/.test(s)) { if (stack.length > 1) stack.pop(); continue; }
    if (s.startsWith('#')) continue;
    if (active()) out.push(raw);
  }
  return out;
}

function parseKeep(line) {
  const s = String(line).trim(); if (!s) return null;
  const sp = s.search(/\s/);
  if (sp === -1) return { name: s, args: [] };
  return { name: s.slice(0, sp), args: s.slice(sp + 1).split(',').map((x) => x.trim()).filter(Boolean) };
}

function expandToRealOps(lines) {
  const realOps = [];
  for (const line of preprocess(lines)) {
    const s = String(line).trim();
    if (!s || s.startsWith('map_script')) continue;
    for (const op of E.expandLine(s)) {
      if (op.unknown) { if (!movActions.has(op.name) && !movEnd.has(op.name)) throw new Error(`unresolved opcode: ${op.name}`); continue; }
      realOps.push(op);
    }
  }
  return realOps;
}

function main() {
  const common = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir, '_common.json'), 'utf8')); } catch { return { scripts: {}, texts: {} }; } })();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== '_all.json' && f !== '_common.json').sort();

  // ── Global collection: scripts (source order), movements, texts, tables, localIds ──
  const allScripts = new Map();        // label -> {lines, mapName}  (first wins)
  const allText = new Set(), allMovement = new Set();
  const mapScriptTables = {};           // label -> [{name,args}]
  const mapScriptsLabel = {};           // MapName -> its *_MapScripts label (or null)
  const mapLocalIds = {};               // MapName -> { LOCALID_*: n }
  const globalLocalIds = Object.create(null);

  // global localIds (cross-map fallback) + global texts/movements
  for (const f of files) {
    let mj; try { mj = JSON.parse(fs.readFileSync(path.join(mapsDir, f), 'utf8')); } catch { mj = null; }
    if (mj) (mj.object_events || []).forEach((o, i) => { if (o.local_id && globalLocalIds[o.local_id] === undefined) globalLocalIds[o.local_id] = i + 1; });
  }

  const units = [['_common', common], ...files.map((f) => [f.replace(/\.json$/, ''), readJson(path.join(dir, f))])];
  for (const [mapName, j] of units) {
    if (!j) continue;
    for (const label of Object.keys(j.texts || {})) allText.add(label);
    // per-map localIds
    const li = Object.assign(Object.create(null), globalLocalIds);
    let mj; try { mj = JSON.parse(fs.readFileSync(path.join(mapsDir, mapName + '.json'), 'utf8')); } catch { mj = null; }
    if (mj) (mj.object_events || []).forEach((o, i) => { if (o.local_id) li[o.local_id] = i + 1; });
    mapLocalIds[mapName] = li;
    for (const [label, lines] of Object.entries(j.scripts || {})) {
      if (isMovement(lines)) { allMovement.add(label); continue; }
      if (isTable(lines)) {
        mapScriptTables[label] = preprocess(lines).map(parseKeep).filter(Boolean);
        if (/_MapScripts$/.test(label)) mapScriptsLabel[mapName] = label;
        continue;
      }
      if (!allScripts.has(label)) allScripts.set(label, { lines, mapName });
    }
  }

  const globalScriptLabels = new Set(allScripts.keys());
  const classify = (label) => allText.has(label) ? 'text'
    : allMovement.has(label) ? 'movement'
    : martLabels.has(label) ? 'mart'
    : globalScriptLabels.has(label) ? 'script' : null;
  const isScript = (label) => globalScriptLabels.has(label);
  const env = A.makeEnv(classify, isScript, null);

  // ── Pass 1: assembles each script in order, computes the global offsets ──
  // An EXPANSION failure (unknown opcode) = a script of ANOTHER engine (battle/anim/
  // AI/field-effect) present in _common -> silently excluded (not overworld).
  // An ASSEMBLY failure (unresolved constant) = a real documented overworld tail.
  const compiled = [];                  // {label, bytes, relocs, offset}
  const scriptOffsets = {};
  const tail = [];                      // uncompiled overworld (documented tail)
  const notOverworld = [];              // other DSL (battle/anim/AI/…)
  let cursor = 0;
  for (const [label, { lines, mapName }] of allScripts) {
    env.localIds = mapLocalIds[mapName] || globalLocalIds;
    let realOps;
    try { realOps = expandToRealOps(lines); }
    catch (e) { notOverworld.push(label); continue; }
    let res;
    try { res = A.assembleScript(realOps, env); }
    catch (e) { tail.push(label); continue; }
    scriptOffsets[label] = cursor;
    compiled.push({ label, bytes: res.bytes, relocs: res.relocs, offset: cursor });
    cursor += res.bytes.length;
  }
  const imageSize = cursor;

  // ── Pass 2: image + relocation patching (global offset of the target label) ──
  const image = new Uint8Array(imageSize);
  let unresolvedRelocs = 0;
  for (const { bytes, relocs, offset } of compiled) {
    image.set(bytes, offset);
    for (const r of relocs) {
      const target = scriptOffsets[r.label];
      if (target === undefined) { unresolvedRelocs++; continue; } // target not compiled (tail) -> stays 0
      const p = offset + r.pos;
      image[p] = target & 0xFF; image[p + 1] = (target >> 8) & 0xFF;
      image[p + 2] = (target >> 16) & 0xFF; image[p + 3] = (target >>> 24) & 0xFF;
    }
  }

  const out = {
    meta: {
      note: 'Generated by scripts/compile-scripts.cjs (byte-VM linker). Global image + relocations. DO NOT edit.',
      maps: files.length,
      scriptsCompiled: compiled.length,
      scriptsTail: tail.length,
      scriptsOtherDsl: notOverworld.length,
      mapScriptTables: Object.keys(mapScriptTables).length,
      imageBytes: imageSize,
      symbols: env.symbols.list.length,
      mapSymbols: env.mapSymbols.list.length,
      unresolvedRelocs,
      defines: [...DEFINES],
    },
    image: Buffer.from(image).toString('base64'),
    scriptOffsets,
    symbols: env.symbols.list.map((s) => ({ kind: s.kind, label: s.label })),
    mapSymbols: env.mapSymbols.list.map((s) => s.mapConst),
    mapScripts: mapScriptsLabel,
    mapScriptTables,
    tail,
  };
  fs.writeFileSync(OUT, JSON.stringify(out), 'utf8');

  console.log(`=== compile-scripts (linker global image) ===`);
  console.log(`overworld scripts compiled : ${out.meta.scriptsCompiled}  (documented tail: ${out.meta.scriptsTail})`);
  console.log(`excluded (other DSL battle/anim/AI/field) : ${out.meta.scriptsOtherDsl}`);
  console.log(`map_script tables : ${out.meta.mapScriptTables}`);
  console.log(`image (bytes)     : ${out.meta.imageBytes}`);
  console.log(`external symbols  : ${out.meta.symbols}   map-refs : ${out.meta.mapSymbols}`);
  console.log(`unresolved relocs (tail target) : ${out.meta.unresolvedRelocs}`);
  console.log(`written           : ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} Ko)`);
}

function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }

main();
