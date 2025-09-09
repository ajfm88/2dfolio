#!/usr/bin/env node
/**
 * lib/expand-composites.cjs — composite macro expander (byte-VM Phase 2).
 *
 * Recursively unfolds a macro invocation at source level (e.g.
 * `msgbox Text_X, MSGBOX_DEFAULT`) into a sequence of **real opcodes** (those that
 * emit a SCR_OP_* command byte), exactly like the GBA assembler:
 *   - substitution of `\param` parameters (with default values),
 *   - conditionals `.if / .ifb / .ifnb / .elseif / .else / .endif`,
 *   - recursion (a composite can invoke other composites).
 *
 * Sources: public/decomp/em/script-cmd-table.json (opcodes{} + composites{})
 *           + lib/decomp-constants.cjs (resolution of the conditionals).
 *
 * API: expand(name, args) -> [{name, args:[...]}]  (real opcodes only)
 *       expandLine("name a, b") -> same.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./decomp-constants.cjs');

const TABLE = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', '..', 'public/decomp/em/script-cmd-table.json'), 'utf8'));
const OPCODES = TABLE.opcodes;
const COMPOSITES = TABLE.composites;

/** "name a, b, c" -> {name, args:[...]}. The args keep their raw form. */
function parseInvocation(line) {
  // strip `@ ...` comments (asm) and `// ...` comments (the .inc files go through cpp, so
  // `//` is a comment — e.g. item_ball_scripts.inc `finditem ITEM_X // Unused`).
  let s = line.replace(/\s*@.*$/, '').replace(/\s*\/\/.*$/, '').trim();
  const sp = s.search(/\s/);
  if (sp === -1) return { name: s, args: [] };
  const name = s.slice(0, sp);
  const rest = s.slice(sp + 1).trim();
  const args = splitArgs(rest);
  return { name, args };
}
/** split on top-level commas (respects parentheses). GAS also accepts
 *  a space as the separator of macro args (e.g. decomp battle_pike.inc:219
 *  `frontier_set FRONTIER_DATA_CHALLENGE_STATUS CHALLENGE_STATUS_LOST`, comma
 *  missing but tolerated by the assembler) → we re-split an arg that is several
 *  bare identifiers/numbers separated by a space (never an expr with operators/parens). */
function splitArgs(s) {
  const out = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') d++; else if (c === ')') d--;
    else if (c === ',' && d === 0) { out.push(s.slice(st, i).trim()); st = i + 1; }
  }
  const last = s.slice(st).trim();
  if (last !== '' || out.length) out.push(last);
  const commaArgs = out.filter((x, i) => !(x === '' && i === out.length - 1 && out.length > 1) || x !== '');
  return commaArgs.flatMap((a) => /^[A-Za-z0-9_]+(?:\s+[A-Za-z0-9_]+)+$/.test(a) ? a.split(/\s+/) : [a]);
}

/** Substitutes the \param of a string with their value from `sub`. */
function substitute(str, sub) {
  return str.replace(/\\(\w+)/g, (m, p) => (sub[p] !== undefined ? sub[p] : ''));
}

/** Evaluates a `.if`/`.elseif` condition (already substituted). */
function evalCondition(expr) {
  return evalOr(expr.trim());
}
/** removes any pair of parentheses enclosing the WHOLE string (repeated). */
function stripParens(s) {
  s = s.trim();
  while (s[0] === '(') {
    let d = 0, j = -1;
    for (let i = 0; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')') { if (--d === 0) { j = i; break; } } }
    if (j === s.length - 1) s = s.slice(1, -1).trim(); else break;
  }
  return s;
}
function evalOr(s) {
  s = stripParens(s);
  const parts = splitTop(s, '||');
  if (parts.length > 1) return parts.some((p) => evalOr(p));
  return evalAnd(s);
}
function evalAnd(s) {
  s = stripParens(s);
  const parts = splitTop(s, '&&');
  if (parts.length > 1) return parts.every((p) => evalOr(p));
  return evalCmp(s);
}
function evalCmp(s) {
  s = stripParens(s);
  // if after unwrapping there are still top-level logical operators, go back up.
  if (splitTop(s, '||').length > 1 || splitTop(s, '&&').length > 1) return evalOr(s);
  const ops = ['==', '!=', '>=', '<=', '>', '<'];
  for (const op of ops) {
    const idx = topIndexOf(s, op);
    if (idx !== -1) {
      const l = num(s.slice(0, idx));
      const r = num(s.slice(idx + op.length));
      switch (op) {
        case '==': return l === r;
        case '!=': return l !== r;
        case '>=': return l >= r;
        case '<=': return l <= r;
        case '>': return l > r;
        case '<': return l < r;
      }
    }
  }
  // no operator: true if non-zero
  return num(s) !== 0;
}
function num(tok) {
  const v = C.resolve(String(tok).trim());
  return v === undefined ? NaN : v;
}
function splitTop(s, op) {
  const parts = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') d++; else if (s[i] === ')') d--;
    else if (d === 0 && s.startsWith(op, i)) { parts.push(s.slice(st, i)); st = i + op.length; i += op.length - 1; }
  }
  parts.push(s.slice(st));
  return parts.map((x) => x.trim());
}
function topIndexOf(s, op) {
  let d = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') d++; else if (s[i] === ')') d--;
    else if (d === 0 && s.startsWith(op, i)) {
      // do not confuse '>' with '>=' / '<' with '<='
      if ((op === '>' || op === '<') && s[i + 1] === '=') continue;
      return i;
    }
  }
  return -1;
}

/** Expands an invocation -> list of real opcodes. */
function expand(name, args, depth = 0) {
  if (depth > 40) throw new Error(`expansion too deep @ ${name}`);

  // Base: real opcode (emits a SCR_OP_*). Returned as is.
  if (OPCODES[name]) return [{ name, args: args.slice() }];

  const comp = COMPOSITES[name];
  if (!comp) {
    // neither a real opcode nor a known composite -> passed up as is (will be flagged upstream).
    return [{ name, args: args.slice(), unknown: true }];
  }

  // map params -> values (defaults if arg absent)
  const sub = Object.create(null);
  comp.params.forEach((p, i) => {
    sub[p.name] = (args[i] !== undefined && args[i] !== '') ? args[i]
      : (p.def !== undefined ? p.def : '');
  });

  const out = [];
  // conditional stack: {active, taken} (taken = a branch has already matched)
  const cond = [{ active: true, taken: true }];
  const isActive = () => cond.every((c) => c.active);

  for (const rawLine of comp.body) {
    // removes `@ …` comments (e.g. `@ no value provided`) + spaces
    const at = rawLine.indexOf('@');
    const line = (at === -1 ? rawLine : rawLine.slice(0, at)).trim();
    if (line === '') continue;

    // conditional control directives
    let m;
    if ((m = line.match(/^\.ifb\s+(.+)$/))) {
      const v = substitute(m[1].trim(), sub);
      const isBlank = v === '';
      cond.push({ active: isBlank, taken: isBlank });
      continue;
    }
    if ((m = line.match(/^\.ifnb\s+(.+)$/))) {
      const v = substitute(m[1].trim(), sub);
      const nonBlank = v !== '';
      cond.push({ active: nonBlank, taken: nonBlank });
      continue;
    }
    if ((m = line.match(/^\.if\s+(.+)$/))) {
      const r = isActiveParent() && evalCondition(substitute(m[1].trim(), sub));
      cond.push({ active: r, taken: r });
      continue;
    }
    if ((m = line.match(/^\.elseif\s+(.+)$/))) {
      const top = cond[cond.length - 1];
      if (top.taken) { top.active = false; }
      else { const r = isActiveParent() && evalCondition(substitute(m[1].trim(), sub)); top.active = r; top.taken = r; }
      continue;
    }
    if (/^\.else\b/.test(line)) {
      const top = cond[cond.length - 1];
      top.active = isActiveParent() && !top.taken;
      top.taken = true;
      continue;
    }
    if (/^\.endif\b/.test(line)) { cond.pop(); continue; }

    if (!isActive()) continue;

    // inert directives
    if (/^\.(set|warning|error|align|global|purgem)\b/.test(line)) continue;

    // raw data emitted inside a composite (rare: pokemartlistend)
    if (/^\.(byte|2byte|4byte)\b/.test(line)) {
      out.push({ name: '__raw', args: [line] });
      continue;
    }

    // (sub-)macro invocation: substitute, then recurse
    const subbed = substitute(line, sub);
    const inv = parseInvocation(subbed);
    if (!inv.name) continue;
    for (const op of expand(inv.name, inv.args, depth + 1)) out.push(op);
  }
  return out;

  function isActiveParent() { return cond.slice(0, -1).every((c) => c.active); }
}

function expandLine(line) {
  // removes an `@ …` comment stuck to the line (JSON extraction noise)
  const at = String(line).indexOf('@');
  const clean = at === -1 ? String(line) : String(line).slice(0, at);
  const inv = parseInvocation(clean);
  return expand(inv.name, inv.args);
}

module.exports = { expand, expandLine, OPCODES, COMPOSITES };

// Self-test
if (require.main === module) {
  const cases = [
    'msgbox AbandonedShip_Text_X, MSGBOX_DEFAULT',
    'goto_if_set FLAG_X, Some_Label',
    'goto_if_eq VAR_RESULT, TRUE, Some_Label',
    'goto_if_eq Some_Label',
    'giveitem ITEM_POTION, 5',
    'frontier_get FRONTIER_DATA_BATTLE_NUM',
    'frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 1',
    'frontier_set FRONTIER_DATA_PAUSED',
    'register_matchcall TRAINER_X',
    'switch VAR_0x8004',
    'case 3, Some_Label',
    'trainerhill_start',
  ];
  for (const c of cases) {
    const ops = expandLine(c);
    const desc = ops.map((o) => o.unknown ? `?${o.name}` : `${o.name}(${o.args.join('|')})`).join('  ');
    console.log(`\n${c}\n  -> ${desc}`);
  }
}
