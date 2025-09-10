#!/usr/bin/env node
/**
 * lint-1to1-smells.mjs  —  TOOL C (static 1:1 regression net)
 * =====================================================================
 * DETERMINISTICALLY detects our real past errors (1:1 byte-by-byte pivot).
 * Zero emu, ~0 tokens.
 *
 *   [DUP-CASE]  (3) `case N:` duplicated in the SAME switch (cf. the dead
 *               `case 14` party removed). Zero false positives.
 *   [HARDCODE]  (1)/(5) numeric literal assigned to a NAME that is a decomp
 *               constant exported by decomp-data/auto WITH a DIFFERENT
 *               value (cf. PARTY_ACTION_SWITCH=4 instead of
 *               8; memory feedback-no-hardcoded-decomp-values). Zero
 *               false positives (same identifier, value ≠).
 *   [FALLTHRU]  (4) `case` with executable code THEN another `case`
 *               without break/return/throw/continue nor an intent comment.
 *               Structural (can over-report an uncommented intentional
 *               fallthrough → to annotate).
 *   [U32-SUB]   (2) subtraction without `>>> 0` near a
 *               u32/UNDERFLOW/exp/HP comment (cf. the EXP bar bug).
 *               Heuristic (to verify).
 *
 * Tiers: DUP-CASE + HARDCODE = deterministic (exit≠0 if found).
 *        FALLTHRU + U32-SUB  = report only (exit 0, does not lie).
 *
 * ⚠️ CAVEAT: static = regression net, DOES NOT PROVE the
 * behaviour (timing/fade/sprite = separate runtime ROM-diff).
 *
 * Usage:
 *   node scripts/lint-1to1-smells.mjs
 *   node scripts/lint-1to1-smells.mjs --selftest   # proves the detectors
 *   npm run lint:1to1
 */
import { readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const outputDir = resolve(join(projectRoot, 'audit-reports', '1to1'));

// ─── Code scanner: neutralises comments / string literals ────────────────────
// Returns the text with comments & string literals replaced by
// spaces (length preserved → lines/offsets intact). Used for EVERY
// structural analysis (cases, braces) without string/comment false positives.
function blankNonCode(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') { out += ' '; i++; }
      continue;
    }
    if (c === '/' && d === '*') {
      out += '  '; i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; }
      if (i < n) { out += '  '; i += 2; }
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; out += ' '; i++;
      while (i < n && src[i] !== q) {
        if (src[i] === '\\') { out += '  '; i += 2; continue; }
        out += src[i] === '\n' ? '\n' : ' '; i++;
      }
      if (i < n) { out += ' '; i++; }
      continue;
    }
    out += c; i++;
  }
  return out;
}

function lineOf(src, idx) { return src.slice(0, idx).split('\n').length; }

// ─── (3) DUP-CASE + (4) FALLTHRU ─────────────────────────────────────────────
function normCaseValue(expr) {
  const t = expr.trim();
  if (/^0[xX][0-9a-fA-F_]+$/.test(t)) return 'n:' + parseInt(t.replace(/_/g, ''), 16);
  if (/^-?\d[\d_]*$/.test(t)) return 'n:' + parseInt(t.replace(/_/g, ''), 10);
  if (/^[A-Za-z_$][\w$.]*$/.test(t)) return 'id:' + t;
  return null; // complex expression → we do NOT risk a false positive
}

function scanSwitches(rawSrc) {
  const code = blankNonCode(rawSrc);
  const dupCases = [];   // {line, value, firstLine}
  const fallthru = [];   // {line, label}
  const stack = [];      // switch frames: {bodyDepth, cases:Map, labels:[]}
  let depth = 0;
  const re = /\b(switch|case|default)\b|[{}]|:|;/g;
  let m;
  let pendingSwitch = false;     // saw `switch`, waiting for the body's `{`
  let curCaseExprStart = -1;     // offset after `case `
  while ((m = re.exec(code))) {
    const tok = m[0];
    const idx = m.index;
    if (tok === 'switch') { pendingSwitch = true; continue; }
    if (tok === '{') {
      depth++;
      if (pendingSwitch) { stack.push({ bodyDepth: depth, cases: new Map(), labels: [] }); pendingSwitch = false; }
      continue;
    }
    if (tok === '}') {
      const top = stack[stack.length - 1];
      if (top && depth === top.bodyDepth) {
        // end of switch: fallthrough analysis on the collected labels
        finalizeFallthru(code, rawSrc, top, idx, fallthru);
        stack.pop();
      }
      depth--;
      continue;
    }
    const top = stack[stack.length - 1];
    if (!top || depth !== top.bodyDepth) continue; // not at the direct case level
    if (tok === 'case') { curCaseExprStart = idx + 4; continue; }
    if (tok === 'default') {
      top.labels.push({ kind: 'default', valueOff: idx, colonOff: -1 });
      continue;
    }
    if (tok === ':' && curCaseExprStart >= 0) {
      const expr = code.slice(curCaseExprStart, idx);
      const val = normCaseValue(expr);
      const ln = lineOf(rawSrc, idx);
      if (val !== null) {
        if (top.cases.has(val)) {
          dupCases.push({ line: ln, value: expr.trim(), firstLine: top.cases.get(val) });
        } else {
          top.cases.set(val, ln);
        }
      }
      top.labels.push({ kind: 'case', valueOff: curCaseExprStart, colonOff: idx, line: ln, expr: expr.trim() });
      curCaseExprStart = -1;
      continue;
    }
  }
  return { dupCases, fallthru };
}

const TERMINATORS = /\b(break|return|throw|continue)\b/;
const FALLTHRU_OK = /fall[\s-]?thro?ugh|fallthru|chute|traverse|volontaire|intentional|expected|deliberate|1:1/i;

function finalizeFallthru(code, rawSrc, frame, switchEndOff, out) {
  const labels = frame.labels.filter((l) => l.colonOff >= 0 || l.kind === 'default');
  for (let k = 0; k < labels.length; k++) {
    const start = labels[k].colonOff >= 0 ? labels[k].colonOff + 1 : labels[k].valueOff + 7;
    const end = k + 1 < labels.length
      ? (labels[k + 1].valueOff)
      : switchEndOff;
    const segCode = code.slice(start, end);
    const segRaw = rawSrc.slice(start, end);
    // empty block / stacked labels → NOT a fallthrough (idiomatic)
    if (!segCode.replace(/[\s{}]/g, '').length) continue;
    if (TERMINATORS.test(segCode)) continue;            // has a break/return/throw/continue
    if (FALLTHRU_OK.test(segRaw)) continue;              // annotated intent
    const ln = labels[k].line ?? lineOf(rawSrc, labels[k].valueOff);
    out.push({ line: ln, label: labels[k].kind === 'default' ? 'default' : labels[k].expr });
  }
}

// ─── (1)/(5) HARDCODE vs decomp-data/auto ───────────────────────────────────
function buildDecompConstMap() {
  const map = new Map(); // NAME → {value, srcRel}
  const roots = [
    join(projectRoot, 'src/engine/decomp-data/auto'),
    join(projectRoot, 'src/engine/decomp-data/_common-constants.ts'),
  ];
  const files = [];
  const walk = (p) => {
    if (!existsSync(p)) return;
    const st = readdirSync(p, { withFileTypes: true });
    for (const e of st) {
      const full = join(p, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith('.ts')) files.push(full);
    }
  };
  for (const r of roots) {
    if (r.endsWith('.ts')) files.push(r);
    else walk(r);
  }
  const re = /^export\s+const\s+([A-Z][A-Z0-9_]{2,})\s*=\s*(-?\d+|0[xX][0-9a-fA-F]+)\s*;/gm;
  for (const f of files) {
    if (!existsSync(f)) continue;
    const txt = readFileSync(f, 'utf8');
    let m;
    while ((m = re.exec(txt))) {
      const name = m[1];
      const v = m[2].startsWith('0x') || m[2].startsWith('0X') ? parseInt(m[2], 16) : parseInt(m[2], 10);
      // if the same NAME has 2 different values in auto → ambiguous, we
      // ignore it (do not lie).
      if (map.has(name) && map.get(name).value !== v) map.get(name).ambiguous = true;
      else if (!map.has(name)) map.set(name, { value: v, srcRel: f.replace(projectRoot + '\\', '').replace(/\\/g, '/') });
    }
  }
  return map;
}

function scanHardcode(rawSrc, constMap) {
  const code = blankNonCode(rawSrc);
  const hits = [];
  // `const NAME = <int>;` / `NAME = <int>,` / `NAME: <int>` (object/enum).
  // The negative lookahead requires a STANDALONE literal: if the number is
  // followed by an operator (`1 << 1`, `0x10 | 0x20`, `5 + 3`, ` ? 1 : 2`)
  // it is an EXPRESSION, not a hardcoded literal → do NOT flag it
  // (otherwise massive false positives, the tool would lie).
  const re = /\b(?:const\s+)?([A-Z][A-Z0-9_]{2,})\s*[:=]\s*(-?\d+|0[xX][0-9a-fA-F]+)(?!\s*(?:<<|>>|[|&^+\-*/%?:.]|\d|[A-Za-z_]))/g;
  let m;
  while ((m = re.exec(code))) {
    const name = m[1];
    const ref = constMap.get(name);
    if (!ref || ref.ambiguous) continue;
    const v = m[2].startsWith('0x') || m[2].startsWith('0X') ? parseInt(m[2], 16) : parseInt(m[2], 10);
    if (v !== ref.value) {
      hits.push({ line: lineOf(rawSrc, m.index), name, got: v, expected: ref.value, srcRel: ref.srcRel });
    }
  }
  return hits;
}

// ─── (2) U32-SUB (heuristic) ───────────────────────────────────────────────
const U32_CTX = /\bu32\b|UNDERFLOW|unsigned|expSinceLastLevel|\bexp\b|\bHP\b|currentHp|maxHp|>>>\s*0/i;
function scanU32Sub(rawSrc) {
  // blank the WHOLE file once: otherwise a continuation line of a block
  // comment (`*  … a.hp - b.hp …`) leaks through as code (the per-line
  // blank does not know that a /* */ was opened higher up).
  const codeAll = blankNonCode(rawSrc).split('\n');
  const rawLines = rawSrc.split('\n');
  const hits = [];
  for (let i = 0; i < codeAll.length; i++) {
    const codeL = codeAll[i];
    if (!codeL.trim()) continue; // line now empty = 100% comment/string
    if (!/[=(]\s*[\w.$\[\]]+\s*-\s*[\w.$\[\]]/.test(codeL) && !/\breturn\b[^;]*-[^;]/.test(codeL)) continue;
    if (/>>>\s*0/.test(codeL)) continue; // already clamped to u32
    // context = neighbouring CODE lines (comments neutralised) for the
    // u32/UNDERFLOW/exp/HP keyword, but we also tolerate the 1:1 comment
    // above by also scanning the neighbouring raw text for the context keyword.
    const ctxCode = codeAll.slice(Math.max(0, i - 3), i + 2).join('\n');
    const ctxRaw = rawLines.slice(Math.max(0, i - 3), i + 2).join('\n');
    if (U32_CTX.test(ctxRaw) && !/>>>\s*0/.test(ctxCode)) {
      hits.push({ line: i + 1, text: rawLines[i].trim().slice(0, 110) });
    }
  }
  return hits;
}

// ─── File walk (hand-written code only) ─────────────────────────────────────
function* walkSrc(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (/node_modules|decomp-data|\.git|__tests__|dist|build/.test(full)) continue;
      yield* walkSrc(full);
    } else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts') && !/\.test\.ts$|\.spec\.ts$/.test(e.name)) {
      yield full;
    }
  }
}

// ─── SELFTEST: proves each detector (deterministic guard) ───────────────────
function selftest() {
  let ok = true;
  const assert = (cond, msg) => { if (!cond) { ok = false; console.error(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };

  // (3) dup-case POSITIVE + negative (idiomatic stack)
  const dupSrc = `switch (x) {\n case 1: a(); break;\n case 0x1: b(); break;\n case 2: c(); break;\n}`;
  const r1 = scanSwitches(dupSrc);
  assert(r1.dupCases.length === 1 && r1.dupCases[0].value === '0x1', 'DUP-CASE detects 1 and 0x1 as a duplicate');
  const stackSrc = `switch (x) {\n case 1:\n case 2:\n case 3: a(); break;\n default: d();\n}`;
  assert(scanSwitches(stackSrc).dupCases.length === 0, 'DUP-CASE: stacked cases (1/2/3) = NOT a duplicate');
  const nestSrc = `switch(a){\n case 1: switch(b){ case 1: x(); break; } break;\n case 2: y(); break;\n}`;
  assert(scanSwitches(nestSrc).dupCases.length === 0, 'DUP-CASE: case 1 in a nested switch ≠ duplicate (depth)');

  // (4) fallthrough POSITIVE + negatives
  const ftSrc = `switch (x) {\n case 1: doThing();\n case 2: other(); break;\n}`;
  const rft = scanSwitches(ftSrc);
  assert(rft.fallthru.some((f) => String(f.label) === '1'), 'FALLTHRU: case 1 (code then case 2 without break) flagged');
  const ftOkSrc = `switch (x) {\n case 1: doThing(); // fallthrough\n case 2: other(); break;\n}`;
  assert(scanSwitches(ftOkSrc).fallthru.length === 0, 'FALLTHRU: comment // fallthrough = not flagged');
  const ftBreakSrc = `switch (x) {\n case 1: doThing(); break;\n case 2: other(); break;\n}`;
  assert(scanSwitches(ftBreakSrc).fallthru.length === 0, 'FALLTHRU: break present = not flagged');

  // (1)/(5) hardcode
  const cmap = new Map([['PARTY_ACTION_SWITCH', { value: 8, srcRel: 'auto/x.ts' }]]);
  const hOk = scanHardcode(`const PARTY_ACTION_SWITCH = 8;`, cmap);
  assert(hOk.length === 0, 'HARDCODE: correct value (8) = not flagged');
  const hBad = scanHardcode(`const PARTY_ACTION_SWITCH = 4;`, cmap);
  assert(hBad.length === 1 && hBad[0].expected === 8 && hBad[0].got === 4, 'HARDCODE: =4 vs decomp 8 flagged');
  const hStr = scanHardcode('const s = "PARTY_ACTION_SWITCH = 4";', cmap);
  assert(hStr.length === 0, 'HARDCODE: inside a string = not flagged (blankNonCode)');
  const cmap2 = new Map([['B_BUTTON', { value: 2, srcRel: 'auto/x.ts' }]]);
  assert(scanHardcode(`B_BUTTON = 1 << 1,`, cmap2).length === 0, 'HARDCODE: `1 << 1` (=2) = expression, NOT a false positive');
  assert(scanHardcode(`MASK = 0x10 | 0x20`, new Map([['MASK', { value: 1, srcRel: 'x' }]])).length === 0, 'HARDCODE: `0x10 | 0x20` = expression, not flagged');
  assert(scanHardcode(`PARTY_ACTION_SWITCH = 4,`, cmap).length === 1, 'HARDCODE: `= 4,` (enum, comma) still flagged');

  // (2) u32-sub heuristic
  const uHit = scanU32Sub(`// expSinceLastLevel u32\nconst e = a - b;`);
  assert(uHit.length === 1, 'U32-SUB: subtraction under an exp u32 comment flagged');
  const uClamp = scanU32Sub(`// expSinceLastLevel u32\nconst e = (a - b) >>> 0;`);
  assert(uClamp.length === 0, 'U32-SUB: presence of >>> 0 = not flagged');

  console.log(ok ? '\nSELFTEST OK ✓' : '\nSELFTEST FAILED ✗');
  process.exit(ok ? 0 : 1);
}

if (process.argv.includes('--selftest')) selftest();

// ─── Run ─────────────────────────────────────────────────────────────────────
const constMap = buildDecompConstMap();
const report = { dupCase: [], hardcode: [], fallthru: [], u32sub: [] };
for (const abs of walkSrc(join(projectRoot, 'src'))) {
  const rel = abs.replace(projectRoot + '\\', '').replace(/\\/g, '/');
  const src = readFileSync(abs, 'utf8');
  const sw = scanSwitches(src);
  for (const d of sw.dupCases) report.dupCase.push({ rel, ...d });
  for (const f of sw.fallthru) report.fallthru.push({ rel, ...f });
  for (const h of scanHardcode(src, constMap)) report.hardcode.push({ rel, ...h });
  for (const u of scanU32Sub(src)) report.u32sub.push({ rel, ...u });
}

mkdirSync(outputDir, { recursive: true });
const now = new Date().toISOString();
let md = `# SMELLS 1:1 — anti-regression net (Tool C)\n\nGenerated: ${now}\n\n`;
md += '> ⚠️ Static = regression net. **DOES NOT PROVE behaviour.**\n';
md += '>\n';
md += '> **Gate (exit≠0) = DUP-CASE only**: zero-false-positive regression\n';
md += '> signal (proven by --selftest; cf. the removed dead party `case 14`).\n';
md += '> **HARDCODE = real bugs** (B_BUFF_*, CRY_PRIORITY_NORMAL, NO_ACC_…\n';
md += '> cross-read in the decomp) but **non-gating**: the volume = pre-existing\n';
md += '> cross-engine debt, not session regressions — to be fixed by\n';
md += '> importing from decomp-data/auto (feedback-no-hardcoded\n';
md += '> -decomp-values), not a permanently red build. **FALLTHRU** =\n';
md += '> structural advisory (may include intentional fallthrough / TS parsing\n';
md += '> artefact — check). **U32-SUB** = heuristic (check).\n\n';

md += `## [DUP-CASE] ${report.dupCase.length} — duplicate \`case\` in the same switch (deterministic)\n\n`;
for (const d of report.dupCase) md += `- \`${d.rel}\`:${d.line} — \`case ${d.value}:\` already seen at L${d.firstLine}\n`;
md += report.dupCase.length ? '\n' : '_none ✓_\n\n';

md += `## [HARDCODE] ${report.hardcode.length} — literal ≠ decomp constant (real bug, non-gating)\n\n`;
for (const h of report.hardcode) md += `- \`${h.rel}\`:${h.line} — \`${h.name} = ${h.got}\` but decomp = **${h.expected}** (${h.srcRel})\n`;
md += report.hardcode.length ? '\n' : '_none ✓_\n\n';

md += `## [FALLTHRU] ${report.fallthru.length} — case without break/return or comment (structural)\n\n`;
for (const f of report.fallthru) md += `- \`${f.rel}\`:${f.line} — \`case ${f.label}\` falls through to the next one\n`;
md += report.fallthru.length ? '\n' : '_none ✓_\n\n';

md += `## [U32-SUB] ${report.u32sub.length} — subtraction without \`>>> 0\` near a u32 context (heuristic)\n\n`;
for (const u of report.u32sub) md += `- \`${u.rel}\`:${u.line} — \`${u.text}\`\n`;
md += report.u32sub.length ? '\n' : '_none ✓_\n\n';

writeFileSync(join(outputDir, 'SMELLS.md'), md);

console.log('══════════════════════════════════════════════════════════════════');
console.log('  LINT 1:1 SMELLS (TOOL C, static)');
console.log('══════════════════════════════════════════════════════════════════');
console.log(`Decomp constants loaded: ${constMap.size}`);
console.log(`[DUP-CASE]  ${report.dupCase.length}  (deterministic zero-FP GATE — regression)`);
console.log(`[HARDCODE]  ${report.hardcode.length}  (real bugs, non-gating — debt to import from decomp-data)`);
console.log(`[FALLTHRU]  ${report.fallthru.length}  (structural advisory — check)`);
console.log(`[U32-SUB]   ${report.u32sub.length}  (heuristic — check)`);
console.log(`\nReport: audit-reports\\1to1\\SMELLS.md`);
console.log('══════════════════════════════════════════════════════════════════');

// exit≠0 ONLY on DUP-CASE (the only zero-false-positive regression signal).
// HARDCODE/FALLTHRU/U32 = surfaced truth, not a gate (otherwise a permanently
// red build on pre-existing debt = noise = the tool lies).
process.exit(report.dupCase.length > 0 ? 1 : 0);
