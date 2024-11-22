/**
 * harness/e2e/runner.ts — scriptable IN-GAME test harness (end-of-budget plan,
 * user 2026-07-11: "finish the game").
 *
 * GOAL: an objective GREEN/RED light on real game scenarios, runnable
 * by an agent (or me, or the user) from the console: `__e2e.run('boot-overworld')`
 * → machine-readable JSON report. It is the piece that lets waves of agents
 * work through workstreams WITHOUT a human eye at every step — the historic
 * weak point of those run-throughs (false positives "it looks done") becomes a
 * measured verdict: runtime state + console errors + screen + sound.
 *
 * Reused primitives (loose coupling via globalThis — no imports to
 * the devtools, zero cycle): scope.press/walk (dev-scope, synthetic
 * KeyboardEvent — ignored by the audio arbiter, isTrusted=false, by design),
 * __rt (live runtime), native gMPlayInfo_BGM via __m4aNative.
 *
 * Pure harness — NO 1:1 code here (feedback-devtools-in-harness-not-1to1).
 */

export interface E2eStepReport {
  name: string;
  ok: boolean;
  ms: number;
  error?: string;
  detail?: string;
}

export interface E2eReport {
  scenario: string;
  pass: boolean;
  ms: number;
  steps: E2eStepReport[];
  consoleErrors: string[];
  snapshot: Record<string, unknown>;
}

export interface E2eCtx {
  /** Live runtime (window.__rt). */
  rt: () => Rt;
  /** Waits n GAME frames (the runtime's tick counter, not wall time). */
  frames: (n: number, timeoutMs?: number) => Promise<void>;
  /** Simulates a GBA key ('a','b','start','select','up','down','left','right','l','r'). */
  press: (key: string, holdMs?: number) => Promise<void>;
  /** Walks one step in a direction (dev-scope _walk). */
  walk: (dir: 'up' | 'down' | 'left' | 'right', steps?: number) => Promise<void>;
  /** Waits for a predicate to become true (poll ~50 ms), otherwise throws on timeout. */
  until: (what: string, pred: () => boolean, timeoutMs?: number) => Promise<void>;
  /** Immediate failure if false. */
  assert: (cond: boolean, msg: string) => void;
  /** Notes a detail in the current step's report. */
  note: (detail: string) => void;
}

export interface E2eScenario {
  id: string;
  description: string;
  /** Query params required at boot (documentary — the runner does not reload). */
  boot?: string;
  steps: Array<{ name: string; run: (ctx: E2eCtx) => Promise<void> | void }>;
}

interface Rt {
  gIntroFrameCounter: number;
  gMain: { callback2: ((...a: unknown[]) => void) | null } & Record<string, unknown>;
  gTasks: Array<{ isActive: boolean }>;
  [k: string]: unknown;
}

const _scenarios = new Map<string, E2eScenario>();

export function registerScenario(s: E2eScenario): void {
  _scenarios.set(s.id, s);
}

export function listScenarios(): Array<{ id: string; description: string }> {
  return [..._scenarios.values()].map((s) => ({ id: s.id, description: s.description }));
}

function g(): Record<string, unknown> {
  return globalThis as unknown as Record<string, unknown>;
}

function getRt(): Rt {
  const rt = g().__rt as Rt | undefined;
  if (!rt) throw new Error('__rt missing (game not booted)');
  return rt;
}

// ─── Reusable generic assertions ────────────────────────────────────────────

export const e2e = {
  /** Name of the current main callback2 (MainCB2_Overworld2, CB2_BagMenuRun…). */
  cb2Name(): string {
    const rt = getRt();
    return rt.gMain?.callback2?.name ?? '(null)';
  },

  /** The native BGM is playing (some tracks active, not paused). */
  bgmPlaying(): boolean {
    const n = g().__m4aNative as { bgm: () => { status: number } } | undefined;
    if (!n) return false;
    const st = n.bgm().status >>> 0;
    return (st & 0xffff) !== 0 && (st & 0x80000000) === 0;
  },

  /** songHeader of the current BGM (ROM address, hex) — '' if none. */
  bgmSongHeader(): string {
    const n = g().__m4aNative as { bgm: () => { songHeader: number } } | undefined;
    return n ? (n.bgm().songHeader >>> 0).toString(16) : '';
  },

  /** The screen renders something (canvas not uniformly black). */
  screenNotBlack(): boolean {
    const canvas = document.querySelector('canvas');
    if (!canvas) return false;
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (gl) {
      const px = new Uint8Array(4 * 64);
      // 64 pixels in a cross at the center — enough for "not all black".
      gl.readPixels(Math.floor(gl.drawingBufferWidth / 4), Math.floor(gl.drawingBufferHeight / 2),
        8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(0, 256));
      let sum = 0;
      for (let i = 0; i < 256; i++) sum += px[i];
      if (sum > 0) return true;
      // The center may legitimately be black — re-test a 2nd point.
      gl.readPixels(Math.floor(gl.drawingBufferWidth / 2), Math.floor(gl.drawingBufferHeight / 4),
        8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(0, 256));
      sum = 0;
      for (let i = 0; i < 256; i++) sum += px[i];
      return sum > 0;
    }
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return false;
    const d = ctx2d.getImageData(0, 0, Math.min(64, canvas.width), Math.min(64, canvas.height)).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] || d[i + 1] || d[i + 2]) return true;
    return false;
  },

  /** Number of active tasks. */
  activeTasks(): number {
    return getRt().gTasks?.filter((t) => t.isActive).length ?? -1;
  },

  /** Standard diagnostic snapshot (attached to reports). */
  snapshot(): Record<string, unknown> {
    let bgm = '';
    try { bgm = e2e.bgmSongHeader(); } catch { /* engine missing */ }
    let cb2 = '?';
    let tasks = -1;
    let frame = -1;
    try {
      cb2 = e2e.cb2Name();
      tasks = e2e.activeTasks();
      frame = getRt().gIntroFrameCounter;
    } catch { /* rt missing */ }
    return { cb2, tasks, frame, bgmSongHeader: bgm };
  },
};

// ─── The runner ──────────────────────────────────────────────────────────────

async function runScenario(id: string): Promise<E2eReport> {
  const scenario = _scenarios.get(id);
  if (!scenario) {
    return {
      scenario: id, pass: false, ms: 0, steps: [],
      consoleErrors: [`unknown scenario: ${id} (available: ${[..._scenarios.keys()].join(', ')})`],
      snapshot: {},
    };
  }

  const consoleErrors: string[] = [];
  const origError = console.error;
  console.error = (...a: unknown[]) => {
    consoleErrors.push(a.map((x) => String(x)).join(' ').slice(0, 200));
    origError(...a);
  };

  const steps: E2eStepReport[] = [];
  const t0 = performance.now();
  let pass = true;
  let currentNote = '';

  const scope = g().scope as {
    press: (k: string, holdMs?: number) => Promise<unknown>;
    walk: (d: string, n?: number) => Promise<unknown>;
  } | undefined;

  const ctx: E2eCtx = {
    rt: getRt,
    frames: async (n, stallMs = 4000) => {
      // Failure = FREEZE (no frame for stallMs), not slowness: the Browser
      // pane throttles rAF to a few fps — the game is slow there but healthy.
      const start = getRt().gIntroFrameCounter;
      let lastSeen = start;
      let lastChangeAt = performance.now();
      while (getRt().gIntroFrameCounter - start < n) {
        const cur = getRt().gIntroFrameCounter;
        if (cur !== lastSeen) {
          lastSeen = cur;
          lastChangeAt = performance.now();
        } else if (performance.now() - lastChangeAt > stallMs) {
          throw new Error(`frames(${n}): frozen at ${cur - start}/${n} (no frame in ${stallMs} ms)`);
        }
        await new Promise((r) => setTimeout(r, 20));
      }
    },
    press: async (key, holdMs) => {
      if (!scope?.press) throw new Error('scope.press missing');
      await scope.press(key, holdMs);
    },
    walk: async (dir, steps_) => {
      if (!scope?.walk) throw new Error('scope.walk missing');
      await scope.walk(dir, steps_);
    },
    until: async (what, pred, timeoutMs = 15000) => {
      const t = performance.now();
      while (!pred()) {
        if (performance.now() - t > timeoutMs) throw new Error(`until(${what}): timeout ${timeoutMs} ms`);
        await new Promise((r) => setTimeout(r, 50));
      }
    },
    assert: (cond, msg) => {
      if (!cond) throw new Error(`assert: ${msg}`);
    },
    note: (detail) => { currentNote = detail; },
  };

  for (const step of scenario.steps) {
    const st0 = performance.now();
    currentNote = '';
    try {
      await step.run(ctx);
      steps.push({ name: step.name, ok: true, ms: Math.round(performance.now() - st0), detail: currentNote || undefined });
    } catch (e) {
      steps.push({
        name: step.name, ok: false, ms: Math.round(performance.now() - st0),
        error: e instanceof Error ? e.message : String(e), detail: currentNote || undefined,
      });
      pass = false;
      break; // the following steps depend on this one
    }
  }

  console.error = origError;
  if (consoleErrors.length) pass = false;

  const report: E2eReport = {
    scenario: id,
    pass,
    ms: Math.round(performance.now() - t0),
    steps,
    consoleErrors,
    snapshot: e2e.snapshot(),
  };
  (g() as Record<string, unknown>).__e2eLastReport = report;
  return report;
}

// ─── Console API (__e2e) ────────────────────────────────────────────────────

export function installE2e(): void {
  (g() as Record<string, unknown>).__e2e = {
    run: (id: string) => runScenario(id),
    list: listScenarios,
    helpers: e2e,
    last: () => (g() as Record<string, unknown>).__e2eLastReport ?? null,
  };
}
