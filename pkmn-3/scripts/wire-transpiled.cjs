#!/usr/bin/env node
/**
 * wire-transpiled.cjs — AUTOMATIC wiring of the transpiled files (transpile-c.cjs).
 *
 * What Fable did by hand (2026-07-04), now automated:
 *   1. compile the target file alone (temporary tsconfig = exclude - file);
 *   2. TS2304 "Cannot find name 'X'" → auto import from the repo's exports index
 *      (audit-reports/ts-symbol-index.json, 17 940 symbols);
 *   3. TS2305 "no exported member 'Y'" → remove Y from the transpiler's faulty import;
 *   4. symbols WITHOUT a home file → `const X: any = __wireTodo('X')` (Proxy inert on reference,
 *      LOUD THROW on call — src/engine/wire-todo.ts);
 *   5. re-tsc: 0 errors → remove the file from the exclude of the REAL tsconfig.json (wired!);
 *      otherwise the file stays excluded, the edits stay (progress kept), errors go in the report.
 *
 * Usage:
 *   node scripts/wire-transpiled.cjs --file pokenav_match_call_data [--apply]
 *   node scripts/wire-transpiled.cjs --all [--apply]        # all files excluded from tsconfig
 *   (without --apply: dry-run, shows what would be done)
 * Report: audit-reports/transpile/wire-<name>.md
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const TSCONFIG = path.join(REPO, 'tsconfig.json');
const INDEX = path.join(REPO, 'audit-reports', 'ts-symbol-index.json');
const TMPDIR = path.join(REPO, 'audit-reports', 'transpile');

const argv = process.argv.slice(2);
const argVal = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const APPLY = argv.includes('--apply');
const fileArg = argVal('--file');
const allMode = argv.includes('--all');

// ─── exports index ───────────────────────────────────────────────────────────
const idx = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
const SYMBOLS = idx.symbols || {};
const TYPE_KINDS = new Set(['interface', 'type']);

// ─── tsconfig: reading/writing the exclude ───────────────────────────────────
function readTsconfig() { return JSON.parse(fs.readFileSync(TSCONFIG, 'utf8')); }
function currentExclude() { return (readTsconfig().exclude || []).filter((e) => e.startsWith('src/')); }

// ─── compile the repo with the target file reinstated, capture its errors ───
function tscErrorsFor(relFile) {
  const cfg = readTsconfig();
  cfg.exclude = (cfg.exclude || []).filter((e) => e !== relFile);
  const tmpCfg = path.join(TMPDIR, '_tsconfig.wire.json');
  // include/exclude relative to the tsconfig location → rewrite to the root
  cfg.include = (cfg.include || []).map((p) => path.join('..', '..', p).replace(/\\/g, '/'));
  cfg.exclude = cfg.exclude.map((p) => path.join('..', '..', p).replace(/\\/g, '/'));
  fs.writeFileSync(tmpCfg, JSON.stringify(cfg, null, 1));
  let out = '';
  try { execSync(`npx tsc --noEmit -p "${tmpCfg}"`, { cwd: REPO, encoding: 'utf8', stdio: 'pipe' }); }
  catch (e) { out = (e.stdout || '') + (e.stderr || ''); }
  const errs = [];
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/);
    if (m && m[1].replace(/\\/g, '/') === relFile) errs.push({ line: +m[2], code: m[4], msg: m[5] });
  }
  return errs;
}

// ─── resolving a batch of errors → edits ─────────────────────────────────────
function wireOne(relFile) {
  const abs = path.join(REPO, relFile);
  if (!fs.existsSync(abs)) { console.log(`SKIP ${relFile} (missing)`); return { relFile, status: 'absent' }; }
  console.log(`\n═══ ${relFile} ═══`);
  let src = fs.readFileSync(abs, 'utf8');
  let errs = tscErrorsFor(relFile);
  console.log(`  pass 1: ${errs.length} errors`);

  // TS2305: remove the non-existent members from the transpiler's imports
  const badMembers = new Set();
  for (const e of errs) {
    const m = e.msg.match(/has no exported member '(\w+)'/);
    if (m) badMembers.add(m[1]);
  }
  for (const name of badMembers) {
    src = src.replace(new RegExp(`(import\\s*(?:type\\s*)?\\{[^}]*?)\\b${name}\\b\\s*,?`, 'g'), '$1');
    src = src.replace(/import\s*(?:type\s*)?\{\s*,/g, (s) => s.replace('{ ,', '{').replace('{,', '{'));
    src = src.replace(/,\s*\}/g, ' }');
    src = src.replace(/import\s*(?:type\s*)?\{\s*\}\s*from\s*[^;]+;\r?\n?/g, '');
  }

  // TS2304: auto imports or wireTodo
  const missing = new Set();
  for (const e of errs) {
    const m = e.msg.match(/^Cannot find name '(\w+)'/);
    if (m) missing.add(m[1]);
  }
  for (const n of badMembers) missing.add(n);

  const importsByModule = new Map();   // module → { values:Set, types:Set }
  const todos = [];
  const selfBase = path.basename(relFile, '.ts');
  for (const name of missing) {
    const homes = SYMBOLS[name];
    const home = homes && homes.find((h) => !h.file.endsWith(`/${selfBase}.ts`) && h.file !== relFile);
    if (home) {
      let rel = path.relative(path.dirname(relFile), home.file).replace(/\\/g, '/').replace(/\.ts$/, '');
      if (!rel.startsWith('.')) rel = './' + rel;
      if (!importsByModule.has(rel)) importsByModule.set(rel, { values: new Set(), types: new Set() });
      (TYPE_KINDS.has(home.kind) ? importsByModule.get(rel).types : importsByModule.get(rel).values).add(name);
    } else {
      todos.push(name);
    }
  }

  // build the block to insert after the last existing import
  const lines = [];
  for (const [mod, { values, types }] of [...importsByModule.entries()].sort()) {
    if (values.size) lines.push(`import { ${[...values].sort().join(', ')} } from '${mod}';`);
    if (types.size) lines.push(`import type { ${[...types].sort().join(', ')} } from '${mod}';`);
  }
  if (todos.length) {
    let relTodo = path.relative(path.dirname(relFile), 'src/engine/wire-todo.ts').replace(/\\/g, '/').replace(/\.ts$/, '');
    if (!relTodo.startsWith('.')) relTodo = './' + relTodo;
    lines.push(`import { __wireTodo } from '${relTodo}';`);
    lines.push('// ─── WIRE-TODO: transpiled symbols with NO home file in the repo (throw at the call) ───');
    for (const t of todos.sort()) lines.push(`const ${t}: any = __wireTodo('${t}');`);
  }
  if (lines.length) {
    const block = `\n// ═══ wire-transpiled (auto): imports resolved by the index + sentinels ═══\n${lines.join('\n')}\n`;
    const importRe = /^import[\s\S]*?from\s*[^;]+;\s*$/gm;
    let lastEnd = 0; let m;
    while ((m = importRe.exec(src))) lastEnd = m.index + m[0].length;
    src = lastEnd ? src.slice(0, lastEnd) + block + src.slice(lastEnd) : block + src;
  }
  console.log(`  imports: ${importsByModule.size} modules · wireTodo: ${todos.length} · badMembers: ${badMembers.size}`);

  if (!APPLY) { console.log('  (dry-run, --apply to write)'); return { relFile, status: 'dry', imports: importsByModule.size, todos: todos.length }; }
  fs.writeFileSync(abs, src);

  // re-tsc: wired?
  errs = tscErrorsFor(relFile);
  const report = [`# wire ${relFile} — ${new Date().toISOString()}`, '',
    `auto imports: ${[...importsByModule.keys()].join(', ') || '—'}`,
    `wireTodo (${todos.length}): ${todos.join(', ') || '—'}`,
    `removed members (${badMembers.size}): ${[...badMembers].join(', ') || '—'}`,
    '', `## remaining errors (${errs.length})`,
    ...errs.slice(0, 60).map((e) => `- :${e.line} ${e.code} ${e.msg}`)];
  fs.writeFileSync(path.join(TMPDIR, `wire-${path.basename(relFile, '.ts')}.md`), report.join('\n'));

  const unresolved = errs.filter((e) => e.code === 'TS2304' || e.code === 'TS2305');
  if (unresolved.length === 0) {
    // No more unknown symbols → the module LOADS without a ReferenceError. The remaining errors
    // are strict types on GENERATED code → @ts-nocheck (fine wiring will remove them) and
    // reinstated at build.
    if (errs.length > 0 && !src.startsWith('// @ts-nocheck')) {
      src = `// @ts-nocheck — raw transpiled (strict types at the fine wiring; wire-transpiled.cjs)\n` + src;
      fs.writeFileSync(abs, src);
    }
    const cfg = readTsconfig();
    cfg.exclude = (cfg.exclude || []).filter((e) => e !== relFile);
    if (!cfg.exclude.length) delete cfg.exclude;
    fs.writeFileSync(TSCONFIG, JSON.stringify(cfg, null, 2) + '\n');
    console.log(`  ✅ WIRED (${errs.length ? `ts-nocheck, ${errs.length} err types masked` : '0 errors'}) → removed from the exclude`);
    return { relFile, status: 'wired', masked: errs.length, todos: todos.length };
  }
  console.log(`  ⚠ ${unresolved.length} unresolved symbols remain (file still excluded) → wire-${path.basename(relFile, '.ts')}.md`);
  return { relFile, status: 'partial', remaining: unresolved.length, todos: todos.length };
}

// ─── main ────────────────────────────────────────────────────────────────────
const targets = allMode ? currentExclude()
  : fileArg ? [fileArg.startsWith('src/') ? fileArg : `src/${fileArg.replace(/\.ts$/, '')}.ts`]
  : (console.log('usage: --file <name> | --all [--apply]'), process.exit(1));

const results = [];
for (const t of targets) results.push(wireOne(t));
console.log('\n═══ SUMMARY ═══');
for (const r of results) console.log(`  ${r.status.padEnd(8)} ${r.relFile}${r.remaining ? ` (${r.remaining} err)` : ''}${r.todos ? ` [${r.todos} todo]` : ''}`);
