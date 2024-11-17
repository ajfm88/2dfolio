/**
 * DEVTOOLS V2 — SINGLE command registry (user mandate 2026-07-10).
 *
 * GOAL: full user/Claude parity. Each devtool tool is declared ONCE here
 * (id, category, label, typed args, handler) and then automatically becomes:
 *   - a console command: `dev.cmd('game.tp', { city: 'MAUVILLE CITY' })`
 *     (+ `dev.cmds()` filterable list, `dev.help('game.tp')` help card) — Claude side;
 *   - a button / mini-form in the F2 sidebar (panel-v2.ts) — user side.
 * A command added to the registry appears on BOTH sides with no extra work.
 *
 * ARCHITECTURE CHOICE (deliberate, documented in chantier-devtools-v2): the existing
 * modules (dev-scope, dev-bytevm-tools, dev-cheat, dev-gfx-tools…) are NOT
 * rewritten — they keep exposing their historical globals (scope.*, __byteVm.*,
 * cheat.*, dev.gfx.*) which remain the console aliases. The registry DELEGATES to these
 * implementations via `registrations.ts` (single mapping point). Zero risk of
 * regression on the existing console tooling.
 *
 * Pure harness — NO 1:1 code here (see memory feedback-devtools-in-harness-not-1to1).
 */

// ─── Types ────────────────────────────────────────────────────────────────────

/** Argument types supported by the panel's auto rendering. */
export type DevArgKind = 'number' | 'string' | 'boolean' | 'select';

export interface DevArgOption {
  value: string | number;
  label: string;
}

export interface DevArg {
  /** Name of the key in the args object passed to the handler. */
  name: string;
  kind: DevArgKind;
  /** Short label shown in the form (default: name). */
  label?: string;
  placeholder?: string;
  /** For kind 'select': list of choices. */
  options?: ReadonlyArray<DevArgOption>;
  /** Default value if the field is left empty. */
  default?: string | number | boolean;
  optional?: boolean;
}

export interface DevCommand {
  /** Stable identifier 'category.name' — it is the key of dev.cmd(). */
  id: string;
  /** Category = panel tab (see DEV_CATEGORIES). */
  category: string;
  /** Button label (emoji welcome). */
  label: string;
  /** One line: UI tooltip + dev.help() card. */
  description?: string;
  args?: ReadonlyArray<DevArg>;
  /**
   * UI rendering:
   *  - 'button' (default): full-width button (0 arg) or mini-form + ▶.
   *  - 'grid'   : command with 1 select arg rendered as a GRID of buttons
   *               (1 button per option — e.g. town teleport, Easy Chat screens).
   */
  ui?: 'button' | 'grid';
  /** true = confirmation before execution (destructive actions). */
  danger?: boolean;
  /** true = no UI rendering (console command only). */
  hidden?: boolean;
  /** The handler. Return value (string/object) shown in the panel's result drawer. */
  run: (args: Record<string, unknown>) => unknown | Promise<unknown>;
}

/**
 * Live panel view (visual probes: palettes, OAM, battle state…).
 * `mount` is called ONCE when the category is shown (interactive DOM OK);
 * `update` (optional) is called ~7 Hz WHILE the view is visible — zero
 * polling with the sidebar closed or the category inactive (perf requirement of the mandate).
 */
export interface DevView {
  id: string;
  category: string;
  label: string;
  description?: string;
  mount: (el: HTMLElement) => void;
  update?: (el: HTMLElement) => void;
  /** View collapsed by default (the heavy ones: palettes, OAM). */
  collapsed?: boolean;
}

// ─── Categories (tab order) ───────────────────────────────────────────────────

export const DEV_CATEGORIES: ReadonlyArray<{ id: string; label: string; icon: string }> = [
  { id: 'game',    label: 'Game',    icon: '🗺' },
  { id: 'player',  label: 'Player',  icon: '🎮' },
  { id: 'battle',  label: 'Battle',  icon: '⚔' },
  { id: 'scene',   label: 'Scene',   icon: '🎬' },
  { id: 'tests',   label: 'Tests',   icon: '🧪' },
  { id: 'scripts', label: 'Scripts', icon: '📜' },
  { id: 'gfx',     label: 'Gfx',     icon: '🎨' },
  { id: 'audio',   label: 'Audio',   icon: '🎵' },
  { id: 'save',    label: 'Save',    icon: '💾' },
  { id: 'sys',     label: 'Sys',     icon: '⚙' },
];

// ─── Store ────────────────────────────────────────────────────────────────────

const _commands = new Map<string, DevCommand>();
const _views = new Map<string, DevView>();
const _listeners = new Set<() => void>();

/** The panel subscribes to re-render when a module registers late. */
export function onRegistryChanged(fn: () => void): void {
  _listeners.add(fn);
}

function notify(): void {
  for (const fn of _listeners) {
    try { fn(); } catch (e) { console.error('[devtools registry] listener', e); }
  }
}

export function registerCommand(cmd: DevCommand): void {
  if (_commands.has(cmd.id)) console.warn(`[devtools registry] command '${cmd.id}' redefined`);
  _commands.set(cmd.id, cmd);
  notify();
}

export function registerCommands(cmds: ReadonlyArray<DevCommand>): void {
  for (const c of cmds) {
    if (_commands.has(c.id)) console.warn(`[devtools registry] command '${c.id}' redefined`);
    _commands.set(c.id, c);
  }
  notify();
}

export function registerView(view: DevView): void {
  if (_views.has(view.id)) console.warn(`[devtools registry] view '${view.id}' redefined`);
  _views.set(view.id, view);
  notify();
}

export function getCommands(category?: string): DevCommand[] {
  const all = [..._commands.values()];
  return category ? all.filter((c) => c.category === category) : all;
}

export function getViews(category?: string): DevView[] {
  const all = [..._views.values()];
  return category ? all.filter((v) => v.category === category) : all;
}

export function getCommand(id: string): DevCommand | undefined {
  return _commands.get(id);
}

// ─── Execution (common console + UI path) ─────────────────────────────────────

/** Coerces an argument to the declared type (UI inputs give strings). */
function coerceArg(arg: DevArg, raw: unknown): unknown {
  if (raw === undefined || raw === '') {
    return arg.default !== undefined ? arg.default : undefined;
  }
  switch (arg.kind) {
    case 'number': {
      const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
      return Number.isNaN(n) ? undefined : n;
    }
    case 'boolean':
      return raw === true || raw === 'true' || raw === '1' || raw === 1;
    case 'select': {
      // Options may carry numeric values — recover the declared type.
      const opt = arg.options?.find((o) => String(o.value) === String(raw));
      return opt ? opt.value : raw;
    }
    default:
      return String(raw);
  }
}

export interface RunResult {
  ok: boolean;
  value?: unknown;
  error?: string;
}

/** Runs a command (console AND panel go through here — parity guaranteed). */
export async function runCommand(id: string, rawArgs?: Record<string, unknown>): Promise<RunResult> {
  const cmd = _commands.get(id);
  if (!cmd) {
    const msg = `unknown command '${id}' — dev.cmds() for the list`;
    console.warn(`[dev.cmd] ${msg}`);
    return { ok: false, error: msg };
  }
  const args: Record<string, unknown> = {};
  for (const a of cmd.args ?? []) {
    const v = coerceArg(a, rawArgs?.[a.name]);
    if (v === undefined && !a.optional) {
      const msg = `required argument '${a.name}' missing — dev.help('${id}')`;
      console.warn(`[dev.cmd ${id}] ${msg}`);
      return { ok: false, error: msg };
    }
    if (v !== undefined) args[a.name] = v;
  }
  try {
    const value = await cmd.run(args);
    return { ok: true, value };
  } catch (e) {
    console.error(`[dev.cmd ${id}]`, e);
    return { ok: false, error: String(e) };
  }
}

// ─── Console frontend (Claude side) ──────────────────────────────────────────

function formatArgSig(a: DevArg): string {
  const t = a.kind === 'select' ? (a.options?.map((o) => o.value).slice(0, 6).join('|') ?? 'select') : a.kind;
  return `${a.name}${a.optional ? '?' : ''}: ${t}${a.default !== undefined ? ` = ${a.default}` : ''}`;
}

function cmdHelp(id: string): string {
  const cmd = _commands.get(id);
  if (!cmd) return `unknown command '${id}'`;
  const lines = [`${cmd.id} — ${cmd.label}${cmd.danger ? ' ⚠ DANGER' : ''}`];
  if (cmd.description) lines.push(`  ${cmd.description}`);
  if (cmd.args?.length) {
    lines.push('  args:');
    for (const a of cmd.args) {
      lines.push(`    ${formatArgSig(a)}`);
      if (a.kind === 'select' && a.options && a.options.length > 6) {
        lines.push(`      (${a.options.length} choices: ${a.options.map((o) => o.value).join(', ')})`);
      }
    }
    const ex = Object.fromEntries((cmd.args).map((a) => [a.name, a.default ?? (a.options?.[0]?.value ?? (a.kind === 'number' ? 0 : '…'))]));
    lines.push(`  ex: dev.cmd('${cmd.id}', ${JSON.stringify(ex)})`);
  } else {
    lines.push(`  ex: dev.cmd('${cmd.id}')`);
  }
  return lines.join('\n');
}

function cmdList(filter?: string): string {
  const f = filter?.toLowerCase();
  const lines: string[] = [];
  for (const cat of DEV_CATEGORIES) {
    const cmds = getCommands(cat.id).filter((c) =>
      !f || c.id.toLowerCase().includes(f) || c.label.toLowerCase().includes(f)
      || (c.description ?? '').toLowerCase().includes(f));
    if (!cmds.length) continue;
    lines.push(`${cat.icon} ${cat.label.toUpperCase()}`);
    for (const c of cmds) {
      const sig = c.args?.length ? `(${c.args.map(formatArgSig).join(', ')})` : '()';
      lines.push(`  ${c.id}${sig} — ${c.label}`);
    }
  }
  return lines.length ? lines.join('\n') : `(no command${f ? ` for '${filter}'` : ''})`;
}

/**
 * Sets dev.cmd / dev.cmds / dev.help2 on the existing global `dev` (engine-devtools
 * already sets window.dev with dev.help → we do NOT overwrite help, we add help2 which
 * covers the registry; if dev does not exist yet we create it).
 */
export function installRegistryConsoleFrontend(): void {
  const g = globalThis as Record<string, unknown>;
  const dev = (g.dev ?? {}) as Record<string, unknown>;
  g.dev = dev;
  dev.cmd = (id: string, args?: Record<string, unknown>): Promise<RunResult> => {
    return runCommand(id, args).then((r) => {
      if (r.ok) {
        if (r.value !== undefined) console.log(`[dev.cmd ${id}] →`, r.value);
      }
      return r;
    });
  };
  dev.cmds = (filter?: string): string => {
    const txt = cmdList(filter);
    console.log(txt);
    return txt;
  };
  dev.help2 = (id?: string): string => {
    const txt = id ? cmdHelp(id) : cmdList();
    console.log(txt);
    return txt;
  };
}
