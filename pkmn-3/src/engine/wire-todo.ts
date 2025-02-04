// wire-todo.ts — sentinel value for the symbols NOT RESOLVED by scripts/wire-transpiled.cjs.
// An inert proxy at the reference (the transpiled data tables can store it without blowing up at
// boot), but NOISY in real use: every CALL throws with the name of the symbol to resolve.
// A property access returns a sub-proxy (inert chain) — never a passive throw.

// Engine guard B.2 — on EVERY throw of a wireTodo (apply/construct), we trace the symbol
// ACTUALLY reached in globalThis.__wireTodoHits (ring 100, deduplicated by name with a
// counter). The E2E exerciser uses it to list the unwired symbols actually
// touched in play. It does NOT change the behaviour: it records, THEN throws, identically.
function _recordWireTodoHit(name: string): void {
  const g = globalThis as any;
  const frame = g.__rt?.gMain?.vblankCounter1 ?? -1;
  const ring: Array<{ name: string; frame: number; count: number }> =
    g.__wireTodoHits ?? (g.__wireTodoHits = []);
  const e = ring.find((x) => x.name === name);
  if (e) { e.count++; return; }
  ring.push({ name, frame, count: 1 });
  if (ring.length > 100) ring.shift();
}

export function __wireTodo(name: string): any {
  const f = function () { /* apply → throw */ };
  return new Proxy(f, {
    apply() { _recordWireTodoHit(name); throw new Error(`[wire] ${name}: transpiled symbol not resolved — wire it up (audit-reports/transpile/)`); },
    construct() { _recordWireTodoHit(name); throw new Error(`[wire] new ${name}: transpiled symbol not resolved`); },
    get(_t, p) {
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === 'valueOf') return () => 0;
      if (p === 'toString') return () => `[wireTodo ${name}]`;
      return __wireTodo(`${name}.${String(p)}`);
    },
  });
}
