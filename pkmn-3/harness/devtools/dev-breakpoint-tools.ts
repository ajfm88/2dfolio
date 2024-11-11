/**
 * dev-breakpoint-tools.ts — "breakpoint" devtools for frame-precise debugging.
 *
 * Side-effect import from `main.ts` → exposes `window.dev.breakpoint.*`.
 *
 * Typical workflow:
 *
 *   1. `dev.breakpoint.onFadeOut()` — armed
 *     2. (play the scenario that triggers the fade)
 *     3. (auto-pause at the exact moment the fade-out starts)
 *     4. `dev.step(1)` ... step by step
 *     5. `dev.breakpoint.captureNext()` — auto-screenshot at each step
 *
 * Why: `dev.pauseAt(predicate)` is powerful but requires writing
 * a predicate every time. These helpers are named wrappers for the common
 * cases (= fade-out, fade-in, warp, palette leak, map change). More direct.
 *
 * Architecture: each breakpoint installs a hook (= wraps an existing
 * runtime method) that calls `rt.paused = true` when triggered, logs the
 * reason, then DISARMS itself (= one-shot by default). If you want a persistent
 * breakpoint, pass `{ once: false }`.
 */

import { gMapHeader } from '../../src/fieldmap';
import { gObjectEvents } from '../../src/event_object_movement';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rt = any;

interface BreakpointInfo {
  name: string;
  armed: boolean;
  triggered: number;
  installed: number;  // frame counter at install
}

const _activeBreakpoints = new Map<string, BreakpointInfo>();
const _hookOriginals = new Map<string, unknown>();

function _rt(): Rt | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dev = (globalThis as any).dev;
  return dev?._rt ?? null;
}

function _pause(reason: string): void {
  const rt = _rt();
  if (!rt) return;
  rt.paused = true;
  rt.stepBudget = 0;
  // Ensure log visible even if page paused.
  console.warn(`[breakpoint] ${reason} @ frame ${rt.gIntroFrameCounter}`);
}

function _disarm(name: string): void {
  const info = _activeBreakpoints.get(name);
  if (info) {
    info.armed = false;
    _activeBreakpoints.set(name, info);
  }
  // Restore original method if hooked.
  const orig = _hookOriginals.get(name);
  if (orig) {
    // (Each breakpoint type knows how to restore — see specific impls below.)
    _hookOriginals.delete(name);
  }
}

function _arm(name: string, frameCounter: number): void {
  _activeBreakpoints.set(name, { name, armed: true, triggered: 0, installed: frameCounter });
}

// ─── Breakpoint implementations ──────────────────────────────────────────────

/** Pauses at the next fade-out (= BeginNormalPaletteFade with startY=0, endY=16).
 *   The warp pipeline triggers the fade-out via WarpFadeOutScreen (= Phase 2). */
function onFadeOut(opts: { once?: boolean } = {}): string {
  const rt = _rt();
  if (!rt) return '[breakpoint] no runtime';
  const name = 'onFadeOut';
  if (_activeBreakpoints.get(name)?.armed) return `[breakpoint] ${name} already armed`;

  const orig = rt.BeginNormalPaletteFade.bind(rt);
  _hookOriginals.set(name, orig);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rt.BeginNormalPaletteFade = function(...args: any[]): unknown {
    const result = orig(...args);
    const startY = args[2], endY = args[3];
    if (startY === 0 && endY === 16) {
      _pause(`fade-OUT start (color=${args[4]})`);
      const info = _activeBreakpoints.get(name);
      if (info) info.triggered++;
      if (opts.once !== false) {
        rt.BeginNormalPaletteFade = orig;
        _disarm(name);
      }
    }
    return result;
  };
  _arm(name, rt.gIntroFrameCounter);
  return `[breakpoint] ${name} armed`;
}

/** Pauses at the next fade-in (= BeginNormalPaletteFade with startY=16, endY=0). */
function onFadeIn(opts: { once?: boolean } = {}): string {
  const rt = _rt();
  if (!rt) return '[breakpoint] no runtime';
  const name = 'onFadeIn';
  if (_activeBreakpoints.get(name)?.armed) return `[breakpoint] ${name} already armed`;

  const orig = rt.BeginNormalPaletteFade.bind(rt);
  _hookOriginals.set(name, orig);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rt.BeginNormalPaletteFade = function(...args: any[]): unknown {
    const result = orig(...args);
    const startY = args[2], endY = args[3];
    if (startY === 16 && endY === 0) {
      _pause(`fade-IN start (color=${args[4]})`);
      const info = _activeBreakpoints.get(name);
      if (info) info.triggered++;
      if (opts.once !== false) {
        rt.BeginNormalPaletteFade = orig;
        _disarm(name);
      }
    }
    return result;
  };
  _arm(name, rt.gIntroFrameCounter);
  return `[breakpoint] ${name} armed`;
}

/** Pauses at the next map change. If `target` is provided, pauses only if the
 *   new map ID matches the target. */
function onMapChange(target?: string, opts: { once?: boolean } = {}): string {
  const rt = _rt();
  if (!rt) return '[breakpoint] no runtime';
  const name = `onMapChange${target ? `(${target})` : ''}`;
  if (_activeBreakpoints.get(name)?.armed) return `[breakpoint] ${name} already armed`;

  let lastMapId: string | undefined = gMapHeader?.id;

  const origTick = rt.gba.tick.bind(rt.gba);
  _hookOriginals.set(name, origTick);
  rt.gba.tick = function() {
    const r = origTick();
    const cur = gMapHeader?.id;
    if (cur && cur !== lastMapId) {
      const matched = !target || cur === target;
      lastMapId = cur;
      if (matched) {
        _pause(`map change ${lastMapId} → ${cur}`);
        const info = _activeBreakpoints.get(name);
        if (info) info.triggered++;
        if (opts.once !== false) {
          rt.gba.tick = origTick;
          _disarm(name);
        }
      }
    }
    return r;
  };
  _arm(name, rt.gIntroFrameCounter);
  return `[breakpoint] ${name} armed (current map=${lastMapId})`;
}

/** Trace EVERY palette write to gPlttBufferFaded during `bufferTransferDisabled
 *  === true` window. Logs path that bypasses the gate (= leak detector).
 *
 *  Usage : `dev.breakpoint.onPaletteLeak()` then run warp scenario. Console
 *  Usage: `dev.breakpoint.onPaletteLeak()` then run warp scenario. Console
 *   log will show the stack trace of each set/flushTo call that leaks. Doesn't */
function onPaletteLeak(opts: { pauseOnFirst?: boolean } = {}): string {
  const rt = _rt();
  if (!rt) return '[breakpoint] no runtime';
  const name = 'onPaletteLeak';
  if (_activeBreakpoints.get(name)?.armed) return `[breakpoint] ${name} already armed`;

  const buf = rt.gPlttBufferFaded;
  const origFlushTo = buf.flushTo.bind(buf);
  const origSet = buf.set.bind(buf);
  _hookOriginals.set(name, { origFlushTo, origSet });

  let leakCount = 0;
  const leakLog: Array<{ kind: string; idx?: number; val?: number; frame: number; stack: string }> = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any)._paletteLeakLog = leakLog;

  // Hook flushTo (= explicit). With our recent fix, this should rarely fire
  // during gate window because we removed inline flushTo() calls.
  buf.flushTo = function(): unknown {
    if (rt.gPaletteFade?.bufferTransferDisabled) {
      leakCount++;
      const stack = new Error().stack?.split('\n').slice(2, 5).join(' < ') ?? '';
      leakLog.push({ kind: 'flushTo', frame: rt.gIntroFrameCounter, stack });
      console.warn(`[paletteLeak#${leakCount}] flushTo during gate @ frame ${rt.gIntroFrameCounter}`, stack);
      if (opts.pauseOnFirst) {
        _pause(`palette leak (flushTo) @ frame ${rt.gIntroFrameCounter}`);
        buf.flushTo = origFlushTo;
        buf.set = origSet;
        _disarm(name);
      }
    }
    return origFlushTo();
  };
  _arm(name, rt.gIntroFrameCounter);
  return `[breakpoint] ${name} armed (= log palette writes during gate window). Watch console + window._paletteLeakLog.`;
}

/** Pause N frames from now. Equivalent to dev.step(N) but doesn't immediately
 *  pause (= scheduled). Useful for "let it run X frames then auto-pause". */
function afterFrames(n: number): string {
  const rt = _rt();
  if (!rt) return '[breakpoint] no runtime';
  const targetFrame = rt.gIntroFrameCounter + n;
  // Use existing pauseAt mechanism with a frame-count predicate.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dev = (globalThis as any).dev;
  if (dev.pauseAt) {
    dev.pauseAt((rt: Rt) => rt.gIntroFrameCounter >= targetFrame, `afterFrames(${n})`);
  }
  return `[breakpoint] will pause at frame ${targetFrame}`;
}

/** Pause when an NPC's facingDirection changes. Useful for tracking down
 *  unexpected facing rewrites (= e.g. tickLookAround override face_player). */
function onNpcFacingChange(localId: string, opts: { once?: boolean } = {}): string {
  const rt = _rt();
  if (!rt) return '[breakpoint] no runtime';
  const name = `onNpcFacingChange(${localId})`;
  if (_activeBreakpoints.get(name)?.armed) return `[breakpoint] ${name} already armed`;

  const npcs = gObjectEvents;
  if (!npcs) return '[breakpoint] no gObjectEvents';

  let lastFacing = -1;
  const origTick = rt.gba.tick.bind(rt.gba);
  _hookOriginals.set(name, origTick);
  rt.gba.tick = function() {
    const r = origTick();
    const npc = npcs.find((n: { localIdRaw?: string; active?: boolean }) => n.active && n.localIdRaw === localId);
    if (npc) {
      const cur = (npc as { facingDirection: number }).facingDirection;
      if (lastFacing !== -1 && cur !== lastFacing) {
        const stack = new Error().stack?.split('\n').slice(2, 5).join(' < ') ?? '';
        console.warn(`[breakpoint] ${localId} facing ${lastFacing} → ${cur} @ frame ${rt.gIntroFrameCounter}`, stack);
        if (opts.once !== false) {
          _pause(`${localId} facing changed`);
          rt.gba.tick = origTick;
          _disarm(name);
        }
      }
      lastFacing = cur;
    }
    return r;
  };
  _arm(name, rt.gIntroFrameCounter);
  return `[breakpoint] ${name} armed`;
}

/** Trace fade transition : log palette state every frame during a fade.
 *  Stops auto when gPaletteFade.active goes from true to false. */
function traceFade(): string {
  const rt = _rt();
  if (!rt) return '[breakpoint] no runtime';
  const name = 'traceFade';
  if (_activeBreakpoints.get(name)?.armed) return `[breakpoint] ${name} already armed`;

  const log: Array<{ frame: number; fadeY: number; active: boolean; palBgB1: number; btd: boolean; mapId?: string }> = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any)._fadeTraceLog = log;

  let prevActive = rt.gPaletteFade.active;
  let stopAfterInactive = false;

  const origTick = rt.gba.tick.bind(rt.gba);
  _hookOriginals.set(name, origTick);
  rt.gba.tick = function() {
    const r = origTick();
    const fade = rt.gPaletteFade;
    log.push({
      frame: rt.gIntroFrameCounter,
      fadeY: fade.brightness,
      active: fade.active,
      palBgB1: rt.gba.palette.bgRgb15 ? rt.gba.palette.bgRgb15[1] : 0,
      btd: fade.bufferTransferDisabled,
      mapId: gMapHeader?.id?.replace('MAP_', '').slice(0, 12),
    });
    if (log.length > 200) log.shift();

    // Auto-stop: if a fade activates then deactivates, we stop (= one complete fade captured).
    if (!prevActive && fade.active) stopAfterInactive = true;
    if (stopAfterInactive && prevActive && !fade.active) {
      console.log(`[traceFade] complete (${log.length} entries). Inspect window._fadeTraceLog.`);
      rt.gba.tick = origTick;
      _disarm(name);
    }
    prevActive = fade.active;
    return r;
  };
  _arm(name, rt.gIntroFrameCounter);
  return `[breakpoint] ${name} armed (= log palette + fade state every frame, auto-stop at fade end). Watch window._fadeTraceLog.`;
}

/** List active breakpoints. */
function list(): Array<{ name: string; armed: boolean; triggered: number; installed: number }> {
  return Array.from(_activeBreakpoints.values());
}

/** Disarm all active breakpoints. */
function clear(): string {
  const rt = _rt();
  // Restore originals where possible.
  for (const [name, info] of _activeBreakpoints) {
    if (info.armed && rt) {
      const orig = _hookOriginals.get(name);
      if (orig) {
        // Best-effort restore. Specific to each breakpoint kind.
        if (name === 'onFadeOut' || name === 'onFadeIn') {
          rt.BeginNormalPaletteFade = orig;
        } else if (name.startsWith('onMapChange') || name.startsWith('onNpcFacing') || name === 'traceFade') {
          rt.gba.tick = orig;
        } else if (name === 'onPaletteLeak') {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const o = orig as any;
          if (o.origFlushTo) rt.gPlttBufferFaded.flushTo = o.origFlushTo;
        }
      }
    }
  }
  _activeBreakpoints.clear();
  _hookOriginals.clear();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dev = (globalThis as any).dev;
  if (dev?.clearPauseAt) dev.clearPauseAt();
  return '[breakpoint] all cleared';
}

function help(): string {
  return [
    '═══ dev.breakpoint.* ═══',
    '  onFadeOut()           : pause at the next fade-OUT (= warp Phase 2)',
    '  onFadeIn()            : pause at the next fade-IN (= warp Phase 4)',
    '  onMapChange(target?)  : pause at the next map change (filter by target)',
    '  onNpcFacingChange(id) : pause when an NPC\'s facing changes',
    '  onPaletteLeak()       : log palette writes during bufferTransferDisabled (≠ pause)',
    '  afterFrames(N)        : pause N frames from now',
    '  traceFade()           : log palette/fade state every frame (auto-stop)',
    '  list()                : list active breakpoints',
    '  clear()               : disarm all',
    '',
    '  WORKFLOW :',
    '    1. dev.breakpoint.onFadeOut()',
    '    2. (play the scenario)',
    '    3. (auto-pause)',
    '    4. dev.step(1) ... dev.step(1) ...',
    '    5. dev.breakpoint.clear() when done',
  ].join('\n');
}

// ─── Install on global dev.* ─────────────────────────────────────────────────

interface DevBreakpoint {
  onFadeOut: typeof onFadeOut;
  onFadeIn: typeof onFadeIn;
  onMapChange: typeof onMapChange;
  onNpcFacingChange: typeof onNpcFacingChange;
  onPaletteLeak: typeof onPaletteLeak;
  afterFrames: typeof afterFrames;
  traceFade: typeof traceFade;
  list: typeof list;
  clear: typeof clear;
  help: typeof help;
}

declare global {
  interface Window {
    dev?: { breakpoint?: DevBreakpoint };
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const w = globalThis as any;
const dev = (w.dev ??= {});
dev.breakpoint = {
  onFadeOut, onFadeIn, onMapChange, onNpcFacingChange,
  onPaletteLeak, afterFrames, traceFade, list, clear, help,
} satisfies DevBreakpoint;

console.log('[dev.breakpoint.*] installed (type `dev.breakpoint.help()` for usage)');

export {};
