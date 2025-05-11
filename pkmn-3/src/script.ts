/**
 * script.ts — overworld script engine, 1:1 of `src/script.c`.
 *
 * REAL bytecode VM (byte-VM = the ONLY engine). The only irreplicable adaptation (no
 * ROM address space): `const u8 *scriptPtr` → cursor `{ buf, off }`. The script pointers
 * (goto/call) are OFFSETS into the global image (cf.
 * scripts/compile-scripts.cjs / docs/BYTE-VM-PLAN.md). Pointers to irreplicable resources
 * (text/movement/native/RAM) = symbol ids resolved by the handlers.
 *
 * Contents (= all of `script.c`):
 *   - VM core: RunScriptCommand, gScriptCmdTable, ScriptRead{Byte,Halfword,Word},
 *     Script{Jump,Call,Return}, ScriptContext_* (global + immediate context), snapshot.
 *   - Lock/Unlock of player controls (unified globalThis flag).
 *   - Loader for the bytecode image (label → offset) + map-script DATA loaded as JSON
 *     (our adaptation: scripts/texts/movements pre-extracted per map).
 *   - Triggers `RunOn*MapScript` / `TryRun*` (1:1 script.c + fieldmap.c).
 *
 * Public pointer API: a "script pointer" is represented either by a LABEL
 * (string = entry point, our representation), or by a `ScriptPtr` (cursor).
 * `ScriptContext_SetupScript` / `RunScriptImmediately` accept both.
 *
 * Source of truth: refs/pokeemeraude/src/script.c (1:1).
 */

import { VarGet } from './engine/script/script-vars';
// TEXT migration byte-level 1:1 (direct flip): getText returns charmap bytes
// (readable data source → encoded on first access via encodeOwText = our preprocessing, cached).
import { encodeOwText, isOwCharmapReady } from '../include/text';

// ─── enums (1:1 script.c:11-21) ──────────────────────────────────────────────
export const SCRIPT_MODE_STOPPED = 0;
export const SCRIPT_MODE_BYTECODE = 1;
export const SCRIPT_MODE_NATIVE = 2;

export const CONTEXT_RUNNING = 0;
export const CONTEXT_WAITING = 1;
export const CONTEXT_SHUTDOWN = 2;

// ─── scriptPtr: cursor (replaces const u8*) ────────────────────────────────
/** Cursor into a bytecode buffer (global image, script RAM, or an injected event). */
export interface ScriptPtr { buf: Uint8Array; off: number; }

/** ScrCmdFunc — a handler reads its args via ScriptRead* and returns TRUE to wait. */
export type ScrCmdFunc = (ctx: ScriptContext) => boolean;

// ─── struct ScriptContext (1:1 include/script.h:9-20) ────────────────────────
export interface ScriptContext {
  stackDepth: number;            // u8
  mode: number;                  // u8
  comparisonResult: number;      // u8
  nativePtr: (() => boolean) | null;
  scriptPtr: ScriptPtr | null;   // const u8*
  stack: (ScriptPtr | null)[];   // const u8*[20]
  cmdTable: ScrCmdFunc[];        // ScrCmdFunc*
  cmdTableEnd: number;           // end index (= length of the table)
  data: number[];                // u32[4]
}

/** A map-script opcode loaded as JSON (= "msgbox X, MSGBOX_NPC" →
 *  { name: 'msgbox', args: ['X', 'MSGBOX_NPC'] }). Our adaptation: the trigger tables
 *  (map_script_2) + the data loader work on these string-encoded opcodes
 *  (not the bytecode), because they are DATA read at runtime, not executed flow. */
export interface Opcode {
  name: string;
  args: string[];
}

const STACK_SIZE = 20;
const DATA_SIZE = 4;

// The global command table (gScriptCmdTable): 227 handlers indexed by cmdId.
// Filled by scrcmd.ts (installByteVmHandlers); the slots not ported stay `null`.
export const gScriptCmdTable: (ScrCmdFunc | null)[] = new Array(227).fill(null);
export const gScriptCmdTableEnd = gScriptCmdTable.length;

// ─── module state (1:1 script.c:25-28) ───────────────────────────────────────
let sGlobalScriptContextStatus = CONTEXT_SHUTDOWN;
const sGlobalScriptContext: ScriptContext = createContext();
const sImmediateScriptContext: ScriptContext = createContext();
// Player-control lock UNIFIED via globalThis: battle/warp/global can call
// Lock/Unlock from several paths; a shared flag eliminates the dual-flag desync.
const _GLK = globalThis as Record<string, unknown>;

function createContext(): ScriptContext {
  return {
    stackDepth: 0, mode: SCRIPT_MODE_STOPPED, comparisonResult: 0,
    nativePtr: null, scriptPtr: null,
    stack: new Array(STACK_SIZE).fill(null),
    cmdTable: gScriptCmdTable as ScrCmdFunc[], cmdTableEnd: gScriptCmdTableEnd,
    data: new Array(DATA_SIZE).fill(0),
  };
}

// ─── InitScriptContext (1:1 script.c:34-50) ──────────────────────────────────
export function InitScriptContext(ctx: ScriptContext, cmdTable: ScrCmdFunc[], cmdTableEnd: number): void {
  ctx.mode = SCRIPT_MODE_STOPPED;
  ctx.scriptPtr = null;
  ctx.stackDepth = 0;
  ctx.nativePtr = null;
  ctx.cmdTable = cmdTable;
  ctx.cmdTableEnd = cmdTableEnd;
  for (let i = 0; i < DATA_SIZE; i++) ctx.data[i] = 0;
  for (let i = 0; i < STACK_SIZE; i++) ctx.stack[i] = null;
}

// ─── SetupBytecodeScript (1:1 script.c:52-57) ────────────────────────────────
export function SetupBytecodeScript(ctx: ScriptContext, ptr: ScriptPtr): number {
  ctx.scriptPtr = ptr;
  ctx.mode = SCRIPT_MODE_BYTECODE;
  return 1;
}

// ─── SetupNativeScript (1:1 script.c:59-63) ──────────────────────────────────
export function SetupNativeScript(ctx: ScriptContext, ptr: () => boolean): void {
  ctx.mode = SCRIPT_MODE_NATIVE;
  ctx.nativePtr = ptr;
}

// ─── StopScript (1:1 script.c:65-69) ─────────────────────────────────────────
export function StopScript(ctx: ScriptContext): void {
  ctx.mode = SCRIPT_MODE_STOPPED;
  ctx.scriptPtr = null;
}

// ─── RunScriptCommand (1:1 script.c:71-125) ──────────────────────────────────
export function RunScriptCommand(ctx: ScriptContext): boolean {
  if (ctx.mode === SCRIPT_MODE_STOPPED)
    return false;

  // 1:1 script.c switch(mode) with fallthrough NATIVE→BYTECODE, rendered as if/else
  // (TS forbids case fallthrough; logic strictly identical).
  if (ctx.mode === SCRIPT_MODE_NATIVE) {
    // Try to call a function in C ; continue to bytecode if there is no fn or if TRUE.
    if (ctx.nativePtr) {
      if (ctx.nativePtr() === true)
        ctx.mode = SCRIPT_MODE_BYTECODE;
      return true;
    }
    ctx.mode = SCRIPT_MODE_BYTECODE;
    // fallthrough → SCRIPT_MODE_BYTECODE
  }

  // SCRIPT_MODE_BYTECODE
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (!ctx.scriptPtr) {
      ctx.mode = SCRIPT_MODE_STOPPED;
      return false;
    }
    // (script.c:103-107: gNullScriptPtr → HALT. N/A: no ROM sentinel pointer
    //  here; a null scriptPtr is already handled above.)

    const cmdCode = ctx.scriptPtr.buf[ctx.scriptPtr.off];
    ctx.scriptPtr.off++;

    // func = &cmdTable[cmdCode] ; if (func >= cmdTableEnd) stop.
    if (cmdCode >= ctx.cmdTableEnd) {
      ctx.mode = SCRIPT_MODE_STOPPED;
      return false;
    }
    const func = ctx.cmdTable[cmdCode];
    if (!func) {
      // Handler not ported yet: clean stop + signal once.
      warnMissingCmd(cmdCode);
      ctx.mode = SCRIPT_MODE_STOPPED;
      return false;
    }

    if (func(ctx) === true)
      return true;
  }
}

const _warnedCmd = new Set<number>();
function warnMissingCmd(cmdCode: number): void {
  if (_warnedCmd.has(cmdCode)) return;
  _warnedCmd.add(cmdCode);
  console.warn(`[byte-vm] cmd 0x${cmdCode.toString(16)} not ported (handler null)`);
}

// ─── stack (1:1 script.c:127-148) ────────────────────────────────────────────
function ScriptPush(ctx: ScriptContext, ptr: ScriptPtr | null): boolean {
  if (ctx.stackDepth + 1 >= STACK_SIZE) {
    return true;
  } else {
    // Snapshot by value (const u8* = value in C): copy {buf, off}.
    ctx.stack[ctx.stackDepth] = ptr ? { buf: ptr.buf, off: ptr.off } : null;
    ctx.stackDepth++;
    return false;
  }
}

function ScriptPop(ctx: ScriptContext): ScriptPtr | null {
  if (ctx.stackDepth === 0)
    return null;
  ctx.stackDepth--;
  return ctx.stack[ctx.stackDepth];
}

// ─── ScriptJump / ScriptCall / ScriptReturn (1:1 script.c:150-164) ───────────
export function ScriptJump(ctx: ScriptContext, ptr: ScriptPtr): void {
  ctx.scriptPtr = ptr;
}

export function ScriptCall(ctx: ScriptContext, ptr: ScriptPtr): void {
  ScriptPush(ctx, ctx.scriptPtr);
  ctx.scriptPtr = ptr;
}

export function ScriptReturn(ctx: ScriptContext): void {
  ctx.scriptPtr = ScriptPop(ctx);
}

// ─── ScriptRead{Byte,Halfword,Word} (1:1 script.h:22 + script.c:166-180) ─────
/** `*(ctx->scriptPtr++)` (macro ScriptReadByte). */
export function ScriptReadByte(ctx: ScriptContext): number {
  const p = ctx.scriptPtr!;
  const v = p.buf[p.off];
  p.off++;
  return v;
}

export function ScriptReadHalfword(ctx: ScriptContext): number {
  const p = ctx.scriptPtr!;
  let value = p.buf[p.off]; p.off++;
  value |= p.buf[p.off] << 8; p.off++;
  return value;
}

export function ScriptReadWord(ctx: ScriptContext): number {
  const p = ctx.scriptPtr!;
  const value0 = p.buf[p.off]; p.off++;
  const value1 = p.buf[p.off]; p.off++;
  const value2 = p.buf[p.off]; p.off++;
  const value3 = p.buf[p.off]; p.off++;
  return ((((((value3 << 8) + value2) << 8) + value1) << 8) + value0) >>> 0;
}

// ─── Lock / Unlock 1:1 decomp (script.c:182-195) ─────────────────────────────
export function LockPlayerFieldControls(): void { _GLK.__sLockFieldControls = true; }
export function UnlockPlayerFieldControls(): void { _GLK.__sLockFieldControls = false; }
export function ArePlayerFieldControlsLocked(): boolean { return _GLK.__sLockFieldControls === true; }

// ─── ScriptContext_* (global context) (1:1 script.c:201-260) ────────────────
export function ScriptContext_IsEnabled(): boolean {
  return sGlobalScriptContextStatus === CONTEXT_RUNNING;
}

export function ScriptContext_Init(): void {
  InitScriptContext(sGlobalScriptContext, gScriptCmdTable as ScrCmdFunc[], gScriptCmdTableEnd);
  sGlobalScriptContextStatus = CONTEXT_SHUTDOWN;
  // SWAP-safety: re-init of the context = no script ⇒ unlocks the script lock.
  // On return from battle / map-load, the context is reset to SHUTDOWN; without that a lock
  // set during the triggering script (dowildbattle/trainerbattle) stays a ghost →
  // player frozen. Init is only called on reset (not every frame) → interferes neither with
  // walking nor with the warp sequence (the door-animation lock precedes the map-load).
  UnlockPlayerFieldControls();
}

export function ScriptContext_RunScript(): boolean {
  if (sGlobalScriptContextStatus === CONTEXT_SHUTDOWN)
    return false;
  if (sGlobalScriptContextStatus === CONTEXT_WAITING)
    return false;

  LockPlayerFieldControls();

  if (!RunScriptCommand(sGlobalScriptContext)) {
    sGlobalScriptContextStatus = CONTEXT_SHUTDOWN;
    UnlockPlayerFieldControls();
    return false;
  }
  return true;
}

// Session 133: track current label for devtool scope.script() debug.
let _currentScriptLabel: string | null = null;

/** 1:1 decomp `ScriptContext_SetupScript(const u8 *ptr)`. Adapted: accepts a LABEL
 *  (string = entry point = our representation of a pointer) OR a `ScriptPtr`
 *  (direct cursor, used by the devtools with synthetic bytecode). */
export function ScriptContext_SetupScript(ptrOrLabel: ScriptPtr | string): boolean {
  const ptr = typeof ptrOrLabel === 'string' ? ptrFromLabel(ptrOrLabel) : ptrOrLabel;
  if (!ptr) { console.warn(`[byte-vm] script '${ptrOrLabel}' not in the image`); return false; }
  InitScriptContext(sGlobalScriptContext, gScriptCmdTable as ScrCmdFunc[], gScriptCmdTableEnd);
  SetupBytecodeScript(sGlobalScriptContext, ptr);
  LockPlayerFieldControls();
  sGlobalScriptContextStatus = CONTEXT_RUNNING;
  _currentScriptLabel = typeof ptrOrLabel === 'string' ? ptrOrLabel : null;
  return true;
}

/** Devtools: mounts an inline native script (tickFn polled until TRUE) on the
 *  GLOBAL context → ticked each frame by ScriptContext_RunScript (NATIVE mode). Used by
 *  dev.starter.choose() etc. */
export function ScriptContext_SetupInlineNative(tickFn: () => boolean): boolean {
  InitScriptContext(sGlobalScriptContext, gScriptCmdTable as ScrCmdFunc[], gScriptCmdTableEnd);
  SetupNativeScript(sGlobalScriptContext, tickFn);
  LockPlayerFieldControls();
  sGlobalScriptContextStatus = CONTEXT_RUNNING;
  return true;
}

/** Devtools-only: sets up an inline script made of pre-built PARSED opcodes.
 *  NOT SUPPORTED by the byte-VM (it executes BYTECODE, not Opcode[]): assembling a
 *  single opcode would need the build-time assembler (CJS, absent from the browser). We warn
 *  (devtool scope.action). For a real script: __byteVm.launchScript(label). */
export function ScriptContext_SetupInlineBytecode(opcodes: Opcode[], devLabel = 'inline'): boolean {
  console.warn(`[byte-vm] scope.action('${devLabel}', ${opcodes.length} op) not supported: ` +
    `the byte-VM does not execute parsed Opcode[]. Use __byteVm.launchScript(label).`);
  return false;
}

export function ScriptContext_Stop(): void {
  sGlobalScriptContextStatus = CONTEXT_WAITING;
}

export function ScriptContext_Enable(): void {
  sGlobalScriptContextStatus = CONTEXT_RUNNING;
  LockPlayerFieldControls();
}
// Anti-cycle bridge: field_specials (StopCameraShake, 1:1 field_specials.c:1505) re-enables the script
// context via this bridge rather than a static import of `./script` — a new edge
// from field_specials (module evaluated early) would reorder the ESM evaluation → TDZ. Same philosophy as
// `__SignalWaitState` (scrcmd.ts) and the historical no-op ShakeCamera which prescribed this bridge.
(globalThis as Record<string, unknown>).__ScriptContext_Enable = ScriptContext_Enable;

// ─── Snapshot / Restore of the global ScriptContext ──────────────────────────────
// Preserves the SUSPENDED context (scriptPtr + nativePtr + stack + data + status) across
// a full re-init of the field. `ReturnToFieldFromBattleOrMenu` does loadAndInitMap →
// ScriptContext_Init (TOTAL reset); without snapshot/restore, the triggering script waiting
// (= `pokemart` waitstate, `special ChooseStarter`, `special Bag_ChooseBerry`)
// would be destroyed and never resume.
// ⚠️ CRITICAL: capture `nativePtr` (JS closure of the native poll) + `scriptPtr` (cursor).
export interface ByteVmScriptCtxSnapshot {
  mode: number;
  scriptPtr: ScriptPtr | null;
  stack: (ScriptPtr | null)[];
  stackDepth: number;
  nativePtr: (() => boolean) | null;
  comparisonResult: number;
  data: number[];
  status: number;
}
/** Historical alias (= what the overworld consumers import). */
export type ScriptCtxSnapshot = ByteVmScriptCtxSnapshot;

export function ScriptContext_Snapshot(): ByteVmScriptCtxSnapshot {
  const c = sGlobalScriptContext;
  return {
    mode: c.mode,
    scriptPtr: c.scriptPtr ? { buf: c.scriptPtr.buf, off: c.scriptPtr.off } : null,
    stack: c.stack.map((p) => (p ? { buf: p.buf, off: p.off } : null)),
    stackDepth: c.stackDepth,
    nativePtr: c.nativePtr,
    comparisonResult: c.comparisonResult,
    data: c.data.slice(),
    status: sGlobalScriptContextStatus,
  };
}

export function ScriptContext_Restore(s: ByteVmScriptCtxSnapshot): void {
  const c = sGlobalScriptContext;
  c.mode = s.mode;
  c.scriptPtr = s.scriptPtr ? { buf: s.scriptPtr.buf, off: s.scriptPtr.off } : null;
  c.stackDepth = s.stackDepth;
  c.nativePtr = s.nativePtr;
  c.comparisonResult = s.comparisonResult;
  for (let i = 0; i < c.stack.length; i++) c.stack[i] = s.stack[i] ?? null;
  for (let i = 0; i < c.data.length; i++) c.data[i] = s.data[i] ?? 0;
  sGlobalScriptContextStatus = s.status;
}

// ─── RunScriptImmediately (1:1 script.c:265-270) ─────────────────────────────
/** Synchronous run (= OnTransition / OnLoad / OnWarp). Adapted: accepts a LABEL or a
 *  `ScriptPtr` (cf ScriptContext_SetupScript). */
export function RunScriptImmediately(ptrOrLabel: ScriptPtr | string): void {
  const ptr = typeof ptrOrLabel === 'string' ? ptrFromLabel(ptrOrLabel) : ptrOrLabel;
  if (!ptr) { console.warn(`[byte-vm] RunScriptImmediately: '${ptrOrLabel}' not in the image`); return; }
  InitScriptContext(sImmediateScriptContext, gScriptCmdTable as ScrCmdFunc[], gScriptCmdTableEnd);
  SetupBytecodeScript(sImmediateScriptContext, ptr);
  // eslint-disable-next-line no-empty
  while (RunScriptCommand(sImmediateScriptContext) === true) { /* run until the end */ }
}

/** Helper: synchronous run by label (returns false if the label is not in the image). */
export function RunScriptImmediatelyByLabel(label: string): boolean {
  const ptr = ptrFromLabel(label);
  if (!ptr) { console.warn(`[byte-vm] script not found: ${label}`); return false; }
  RunScriptImmediately(ptr);
  return true;
}

// Internal access (for the loader / the handlers).
export function _getGlobalContext(): ScriptContext { return sGlobalScriptContext; }
export function _getGlobalStatus(): number { return sGlobalScriptContextStatus; }

// ─────────────────────────────────────────────────────────────────────────────
// Loader for the bytecode image (cf. scripts/compile-scripts.cjs)
// The global image + the symbol tables are loaded once; the script pointers
// are offsets into this image (= ROM addresses).
// ─────────────────────────────────────────────────────────────────────────────
export interface ByteVmSymbol { kind: string; label: string; }

let gScriptImage: Uint8Array = new Uint8Array(0);
let _scriptOffsets: Record<string, number> = {};
let _symbols: ByteVmSymbol[] = [];
let _mapSymbols: string[] = [];
let _mapScriptTables: Record<string, { name: string; args: string[] }[]> = {};
let _loaded = false;

function _b64ToU8(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  // Node (tests) : Buffer.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return Uint8Array.from((globalThis as any).Buffer.from(b64, 'base64'));
}

export async function loadByteVmImage(url = '/decomp/em/script-bytecode.json'): Promise<void> {
  if (_loaded) return;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`[byte-vm] image HTTP ${r.status}`);
  const j = await r.json();
  gScriptImage = _b64ToU8(j.image);
  _scriptOffsets = j.scriptOffsets ?? {};
  _offsetToLabel = null;   // invalidates the reverse cache (reused by getLabelAtOffset)
  _symbols = j.symbols ?? [];
  _mapSymbols = j.mapSymbols ?? [];
  _mapScriptTables = j.mapScriptTables ?? {};
  _loaded = true;
  console.log(`[byte-vm] image loaded: ${gScriptImage.length} bytes, ${Object.keys(_scriptOffsets).length} scripts, ${_symbols.length} symbols`);
}

export function isByteVmLoaded(): boolean { return _loaded; }
export function getScriptImage(): Uint8Array { return gScriptImage; }
export function resolveSymbol(id: number): ByteVmSymbol | undefined { return _symbols[id]; }
export function getSymbols(): ByteVmSymbol[] { return _symbols; }
export function resolveMapSymbol(id: number): string | undefined { return _mapSymbols[id]; }
export function getMapSymbols(): string[] { return _mapSymbols; }
export function getScriptOffset(label: string): number | undefined { return _scriptOffsets[label]; }
export function getMapScriptTable(label: string): { name: string; args: string[] }[] | undefined { return _mapScriptTables[label]; }

/** Reverse lookup offset → label (1st label at this offset). Used by the handlers whose
 *  pointer argument targets data referenced by a label IN the image (= reloc offset,
 *  not a synthetic symbol): ScrCmd_pokemart points to a mart list (label_Pokemart). */
let _offsetToLabel: Map<number, string> | null = null;
export function getLabelAtOffset(off: number): string | undefined {
  if (!_offsetToLabel) {
    _offsetToLabel = new Map();
    for (const label of Object.keys(_scriptOffsets)) {
      const o = _scriptOffsets[label];
      if (!_offsetToLabel.has(o)) _offsetToLabel.set(o, label);
    }
  }
  return _offsetToLabel.get(off);
}

/** Cursor to an offset of the global image (= dereference of a script pointer). */
export function ptrFromOffset(off: number): ScriptPtr { return { buf: gScriptImage, off }; }

/** Cursor at the entry point of a named script (label → image offset). */
export function ptrFromLabel(label: string): ScriptPtr | null {
  const off = _scriptOffsets[label];
  return off === undefined ? null : { buf: gScriptImage, off };
}

// ═════════════════════════════════════════════════════════════════════════════
// map-script DATA (our adaptation: scripts/texts/movements pre-extracted per map,
// served as JSON from /decomp/em/scripts/). The data loader fills the libs below;
// the map-script triggers (RunOn*/TryRun*) read them. EXECUTION goes through the bytecode
// image (ptrFromLabel); these tables provide texts/movements + trigger tables.
// ═════════════════════════════════════════════════════════════════════════════

// Script library: labels → array of opcodes. Loaded on map switch.
let _scriptsByLabel: Map<string, Opcode[]> = new Map();
// Texts library: label → raw text string.
let _textsByLabel: Map<string, string> = new Map();   // readable source (1:1 `_("…")`)
let _textBytesCache: Map<string, Uint8Array> = new Map();  // encoded (our preprocessing), invalidated at load
// Movements library: extracted as "scripts" in the JSON, but these are movement
// label sequences (e.g. "LittlerootTown_Movement_X" → ["walk_up", "step_end"]).
let _movementsByLabel: Map<string, string[]> = new Map();

/** JSON format of a map:
 *    { scripts: { label: [opcodeStr, ...], ... }, texts: { label: rawText, ... } }
 *  The "scripts" may in fact be movement sequences. We classify by content:
 *  if all the entries are single-word strings without args and end with
 *  "step_end", it is a movement. */
interface MapScriptsJson {
  scripts: Record<string, string[]>;
  texts: Record<string, string>;
}

function classifyAsMovement(lines: string[]): boolean {
  if (lines.length === 0) return false;
  const last = lines[lines.length - 1].trim();
  if (last !== 'step_end' && last !== 'face_default' && last !== 'walk_in_place_down')
    return false;
  // Movement actions are single-word or with a number (= delay_8, delay_16). Opcodes
  // typically have args with commas or more complex underscores.
  for (const line of lines) {
    const trimmed = line.trim();
    // Recognisable opcode key: presence of a comma = multiple args.
    if (trimmed.includes(',')) return false;
    // Opcode key: starts with "msgbox", "lock", "release", "goto", etc.
    if (/^(msgbox|lockall|releaseall|lock|release|faceplayer|message|waitmessage|closemessage|waitbuttonpress|setvar|setflag|clearflag|checkflag|compare|goto_if|call_if|gotostd|callstd|goto|call|return|end|delay|special|waitstate|playse|playfanfare|waitfanfare|opendoor|closedoor|waitdooranim|setobjectxy|setobjectxyperm|setobjectmovementtype|addobject|removeobject|hideobject|showobject|warp|warpsilent|signpost|applymovement|waitmovement|copyvar|setflag|setdooropen|checkplayergender|playmoncry|loadword|loadbyte|setptr|map_script|map_script_2|hideplayer|showpalettefade|fadeoutbgm|fadeinbgm|releaseobjectevent|moveobjectoffscreen)\b/.test(trimmed))
      return false;
  }
  return true;
}

/** Parses an opcode line: "name arg1, arg2, arg3" → {name, args}. */
export function parseOpcode(line: string): Opcode {
  const trimmed = line.trim();
  if (trimmed.length === 0) return { name: '', args: [] };
  const spaceIdx = trimmed.indexOf(' ');
  if (spaceIdx === -1) return { name: trimmed, args: [] };
  const name = trimmed.slice(0, spaceIdx);
  const argsStr = trimmed.slice(spaceIdx + 1);
  const args = argsStr.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
  return { name, args };
}

/** Common scripts/movements/texts loaded once at boot and merged into each map.
 *  Source: `public/decomp/em/scripts/_common.json`. */
let _commonJson: MapScriptsJson | null = null;
let _commonLoading: Promise<void> | null = null;

async function _loadCommonScripts(): Promise<void> {
  if (_commonJson) return;
  if (_commonLoading) return _commonLoading;
  _commonLoading = (async () => {
    try {
      const r = await fetch('/decomp/em/scripts/_common.json');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      _commonJson = await r.json() as MapScriptsJson;
      const sCount = Object.keys(_commonJson.scripts ?? {}).length;
      const tCount = Object.keys(_commonJson.texts ?? {}).length;
      console.log(`[script-runtime] _common.json loaded : ${sCount} scripts + ${tCount} texts`);
    } catch (e) {
      console.warn('[script-runtime] _common.json load failed:', e);
      _commonJson = { scripts: {}, texts: {} };
    } finally {
      _commonLoading = null;
    }
  })();
  return _commonLoading;
}

/** Loads a map's scripts from the pre-extracted JSON + merges _common.json. */
export async function loadMapScripts(mapName: string): Promise<void> {
  // Make sure the byte-VM engine (image + handlers + specials) is installed BEFORE
  // loading the map data. Dynamic import = same live instance (no static
  // script→scrcmd cycle via bytevm-boot).
  await import('./bytevm-boot').then((m) => m.loadByteVmEngine());
  await _loadCommonScripts();
  const url = `/decomp/em/scripts/${mapName}.json`;
  let json: MapScriptsJson;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    json = await r.json();
  } catch (e) {
    console.warn(`[script-runtime] loadMapScripts(${mapName}) failed:`, e);
    json = { scripts: {}, texts: {} };
  }

  _scriptsByLabel = new Map();
  _textsByLabel = new Map();
  _textBytesCache = new Map();   // invalidates the encoding cache (new data map)
  _movementsByLabel = new Map();

  // Merge order: map-specific scripts override common ones (rare). Common load FIRST
  // lets the map-specific scripts reuse the Common_* labels.
  const sources: Array<{ scripts?: Record<string, string[]>; texts?: Record<string, string> }> = [
    _commonJson ?? { scripts: {}, texts: {} },
    json,
  ];

  let scriptCount = 0;
  let movementCount = 0;
  for (const src of sources) {
    for (const [label, lines] of Object.entries(src.scripts ?? {})) {
      if (classifyAsMovement(lines)) {
        _movementsByLabel.set(label, lines);
        movementCount++;
      } else {
        _scriptsByLabel.set(label, lines.map(parseOpcode));
        scriptCount++;
      }
    }
    for (const [label, raw] of Object.entries(src.texts ?? {})) {
      _textsByLabel.set(label, raw);
    }
  }
  console.log(`[script-runtime] loaded ${scriptCount} scripts + ${movementCount} movements + ${_textsByLabel.size} texts for ${mapName} (incl. _common)`);
}

export function getScript(label: string): Opcode[] | undefined {
  return _scriptsByLabel.get(label);
}
/** 1:1 decomp: a script loads a `const u8 *` (charmap bytes) per label. The data source
 *  stays readable (`_textsByLabel`, like `_("…")`); we encode it to bytes on first access (=
 *  our preprocessing, `encodeOwText`) with a cache. If the charmap is not ready yet, we
 *  encode without caching (clean re-encoding afterwards). */
export function getText(label: string): Uint8Array | undefined {
  const raw = _textsByLabel.get(label);
  if (raw === undefined) return undefined;
  const cached = _textBytesCache.get(label);
  if (cached !== undefined) return cached;
  const bytes = encodeOwText(raw);
  if (isOwCharmapReady()) _textBytesCache.set(label, bytes);
  return bytes;
}
export function getMovement(label: string): string[] | undefined {
  return _movementsByLabel.get(label);
}

/** Audit session 126 BATCH C10: ensure common scripts are loaded. Public accessor for
 *  modules that must run a common script before the 1st map is loaded. */
export async function ensureCommonScriptsLoaded(): Promise<void> {
  await _loadCommonScripts();
}

// Register movement label resolver with movement-system (side-effect import).
import { setMovementLabelResolver } from './engine/field/movement-system';
setMovementLabelResolver((label: string) => _movementsByLabel.get(label) ?? null);

// ─── Map script hooks (= 1:1 decomp `RunOn*MapScript`) ──────────────────────
//
// The `mapScripts` field of gMapHeader points to a "MapScripts" label that contains a
// list of `map_script TYPE, scriptLabel` opcodes. We parse this list to find the
// scriptLabel matching a given type, then we run this scriptLabel.
//
// Supported types (1:1 decomp constants/map_scripts.h):
//   MAP_SCRIPT_ON_LOAD / ON_TRANSITION / ON_FRAME_TABLE / ON_RESUME /
//   ON_WARP_INTO_MAP_TABLE / ON_DIVE_WARP

/** Finds the scriptLabel of a given type in the mapScripts table. */
function findMapScriptLabel(mapScriptsLabel: string, scriptType: string): string | null {
  // The mapScripts table is stored as a regular script (= entry in _scriptsByLabel)
  // with `map_script TYPE, label` opcodes.
  const opcodes = _scriptsByLabel.get(mapScriptsLabel);
  if (!opcodes) return null;
  for (const opcode of opcodes) {
    if (opcode.name === 'map_script' && opcode.args[0] === scriptType) {
      return opcode.args[1] ?? null;
    }
  }
  return null;
}

/** 1:1 decomp `RunOnLoadMapScript()` (fieldmap.c). Runs the `MAP_SCRIPT_ON_LOAD` script of
 *  the current map. Called by `InitMap` via the `setOnLoadMapScriptHook` hook. */
export function RunOnLoadMapScript(): void {
  if (!gMapHeader?.mapScripts) return;
  const onLoadLabel = findMapScriptLabel(gMapHeader.mapScripts, 'MAP_SCRIPT_ON_LOAD');
  if (!onLoadLabel) return;
  console.log(`[script-runtime] RunOnLoadMapScript : ${onLoadLabel}`);
  RunScriptImmediately(onLoadLabel);
}

/** 1:1 decomp `RunOnTransitionMapScript()` (fieldmap.c). Runs `MAP_SCRIPT_ON_TRANSITION`.
 *  Called after a warp, to position the NPCs according to the plot state. */
export function RunOnTransitionMapScript(): void {
  if (!gMapHeader?.mapScripts) return;
  const label = findMapScriptLabel(gMapHeader.mapScripts, 'MAP_SCRIPT_ON_TRANSITION');
  if (!label) return;
  console.log(`[script-runtime] RunOnTransitionMapScript : ${label}`);
  RunScriptImmediately(label);
}

/** 1:1 decomp `RunOnResumeMapScript()` (script.c:338). Called on return to the overworld
 *  from menu/battle. R3 debt wire: our CB2 swap does not call this hook yet. */
export function RunOnResumeMapScript(): void {
  if (!gMapHeader?.mapScripts) return;
  const label = findMapScriptLabel(gMapHeader.mapScripts, 'MAP_SCRIPT_ON_RESUME');
  if (!label) return;
  console.log(`[script-runtime] RunOnResumeMapScript : ${label}`);
  RunScriptImmediately(label);
}

/** 1:1 decomp `RunOnReturnToFieldMapScript()` (script.c:343). R3 debt wire: not wired. */
export function RunOnReturnToFieldMapScript(): void {
  if (!gMapHeader?.mapScripts) return;
  const label = findMapScriptLabel(gMapHeader.mapScripts, 'MAP_SCRIPT_ON_RETURN_TO_FIELD');
  if (!label) return;
  console.log(`[script-runtime] RunOnReturnToFieldMapScript : ${label}`);
  RunScriptImmediately(label);
}

/** 1:1 decomp `RunOnDiveWarpMapScript()` (script.c:348). R3 debt wire: Dive not ported. */
export function RunOnDiveWarpMapScript(): void {
  if (!gMapHeader?.mapScripts) return;
  const label = findMapScriptLabel(gMapHeader.mapScripts, 'MAP_SCRIPT_ON_DIVE_WARP');
  if (!label) return;
  console.log(`[script-runtime] RunOnDiveWarpMapScript : ${label}`);
  RunScriptImmediately(label);
}

/** 1:1 decomp `MapHeaderRunScriptType(u8 tag)` (script.c:292-297). Our port: tag is
 *  a string ('MAP_SCRIPT_ON_LOAD' etc.) because `findMapScriptLabel` works with
 *  string-encoded opcodes. */
export function MapHeaderRunScriptType(tag: string): void {
  if (!gMapHeader?.mapScripts) return;
  const label = findMapScriptLabel(gMapHeader.mapScripts, tag);
  if (!label) return;
  RunScriptImmediately(label);
}

/** 1:1 decomp `MapHeaderCheckScriptTable(MAP_SCRIPT_ON_FRAME_TABLE)` (script.c:299).
 *  Iterates the `map_script_2 VAR_X, value, scriptLabel` entries of the table. For each
 *  entry: if VarGet(VAR_X) === value → SetupScript + return TRUE (= 1st match wins).
 *
 *  Polled each frame from MainCB2_Overworld. Does NOT re-trigger if a script is already running
 *  (= status check). */
export function TryRunOnFrameMapScript(): boolean {
  // Skip if a script is already active (= otherwise race / re-trigger in a loop). Status of the
  // global context: otherwise an OnFrame with a wait (movement/msgbox) before its setvar of state
  // restarts each frame (SetupScript resets the script) → intro/cutscenes broken.
  if (_getGlobalStatus() !== CONTEXT_SHUTDOWN) return false;
  if (!gMapHeader?.mapScripts) return false;
  const tableLabel = findMapScriptLabel(gMapHeader.mapScripts, 'MAP_SCRIPT_ON_FRAME_TABLE');
  if (!tableLabel) return false;
  const opcodes = _scriptsByLabel.get(tableLabel);
  if (!opcodes) return false;
  for (const op of opcodes) {
    if (op.name !== 'map_script_2') continue;
    const [varName, valueTok, scriptLabel] = op.args;
    if (!varName || !valueTok || !scriptLabel) continue;
    // 1:1 decomp event_data.c:VarGet(id) returns id if not a var; resolveDecompConstant
    // likewise for compile-time C constants (otherwise "MALE"/"METATILE_X" → 0 by accident).
    const expected = VarGet(valueTok);
    if (VarGet(varName) === expected) {
      console.log(`[script-runtime] OnFrame match : ${varName}=${expected} → ${scriptLabel}`);
      // OnFrame scripts can have waits (msgbox, applymovement + waitmovement) → SetupScript
      // (= global ctx with wait support) rather than RunScriptImmediately (= sync).
      ScriptContext_SetupScript(scriptLabel);
      return true;
    }
  }
  return false;
}

/** 1:1 decomp `TryRunOnWarpIntoMapScript()` (script.c:364). Runs `MAP_SCRIPT_ON_WARP_INTO_
 *  MAP_TABLE` IF the var matches. Like OnFrame but uses `RunScriptImmediately` (= sync —
 *  typically setobjectxy / setflag to position NPCs). Called AFTER the NPCs spawn. */
export function TryRunOnWarpIntoMapScript(): boolean {
  if (!gMapHeader?.mapScripts) return false;
  const tableLabel = findMapScriptLabel(gMapHeader.mapScripts, 'MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE');
  if (!tableLabel) return false;
  const opcodes = _scriptsByLabel.get(tableLabel);
  if (!opcodes) return false;
  // Iterate map_script_2 entries like MapHeaderCheckScriptTable (script.c:299).
  for (const op of opcodes) {
    if (op.name !== 'map_script_2') continue;
    const [varName, valueTok, scriptLabel] = op.args;
    if (!varName || !valueTok || !scriptLabel) continue;
    // 1:1 decomp MapHeaderCheckScriptTable (script.c:299): BOTH sides go through
    // VarGet — `if (VarGet(varIndex1) == VarGet(varIndex2))`; a literal passes through VarGet
    // unchanged, a VAR_* name is dereferenced. Same pattern as TryRunOnFrameMapScript :732.
    // (Before: `Number(valueTok)` otherwise 0 → a symbolic value was always read as 0.)
    const expected = VarGet(valueTok);
    if (VarGet(varName) === expected) {
      console.log(`[script-runtime] OnWarpIntoMap match : ${varName}=${expected} → ${scriptLabel}`);
      RunScriptImmediately(scriptLabel);
      return true;
    }
  }
  return false;
}

/** Coord trigger: checks whether the player is on a coord_event that matches VAR. Called each
 *  step end from PlayerStep. 1:1 decomp `TryRunCoordEventScript` (field_control_avatar.c)
 *  which iterates gMapHeader.events.coordEvents and triggers if the player is at (x, y) AND the var matches. */
export function TryRunCoordEventScript(playerX: number, playerY: number): boolean {
  // Global status (cf TryRunOnFrameMapScript) — otherwise a coord-event can re-trigger
  // while a script is running.
  if (_getGlobalStatus() !== CONTEXT_SHUTDOWN) return false;
  // 1:1 decomp `gMapHeader.events->coordEvents` (= struct MapEvents).
  const coordEvents = gMapHeader?.events?.coordEvents;
  if (!coordEvents || coordEvents.length === 0) return false;
  for (const ce of coordEvents) {
    if (ce.x !== playerX || ce.y !== playerY) continue;
    // 1:1 decomp `TryRunCoordEventScript` (field_control_avatar.c:877):
    //   if (coordEvent->script == NULL) { DoCoordEventWeather(coordEvent->trigger); return NULL; }
    // A coord event WITHOUT a script = a WEATHER trigger (Route 113 ash). Dispatched via a hook
    // (avoids the ESM cycle script ↔ field_weather_effect ↔ player-avatar ↔ script).
    if (!ce.script) {
      if (_doCoordEventWeatherHook) _doCoordEventWeatherHook(ce.trigger);
      return false;
    }
    // Trigger var var_value matching: if trigger = '' → always trigger; otherwise check
    // VarGet(trigger) === index.
    if (ce.trigger && VarGet(ce.trigger) !== ce.index) continue;
    console.log(`[script-runtime] CoordEvent at (${playerX},${playerY}) match : ${ce.script}`);
    // SetIntroFlags doesn't have waits, but be safe: use SetupScript to support the
    // scripts with applymovement / msgbox.
    ScriptContext_SetupScript(ce.script);
    return true;
  }
  return false;
}

// Set up the map-loader hook → this module. To call once at boot.
import { setOnLoadMapScriptHook, gMapHeader } from './fieldmap';
setOnLoadMapScriptHook(RunOnLoadMapScript);

// DoCoordEventWeather hook (game/coord_event_weather) — set by this module at boot via
// `setDoCoordEventWeatherHook`. Decouples TryRunCoordEventScript from the weather subsystem
// (otherwise an ESM cycle via field_weather_effect → player-avatar → script).
let _doCoordEventWeatherHook: ((coordEventWeather: string | number) => void) | null = null;
/** Registers the weather dispatcher of the coord events (= game/coord_event_weather.
 *  DoCoordEventWeather, wrapped to resolve the COORD_EVENT_WEATHER_* constant → id). */
export function setDoCoordEventWeatherHook(fn: (coordEventWeather: string | number) => void): void {
  _doCoordEventWeatherHook = fn;
}

// ─── Expose for debug ───────────────────────────────────────────────────────

(globalThis as Record<string, unknown>).__scriptRuntime = {
  scripts: _scriptsByLabel,
  texts: _textsByLabel,
  status: () => _getGlobalStatus(),
  getCurrentLabel: () => _currentScriptLabel,
  // Opcode cursor: N/A in byte-VM (it's bytecode, not an Opcode[] index). The real
  // live cursor = `__byteVm.diag().scriptPtrOff`. Stubs so as not to break scope.script().
  getCurrentOpcodeIdx: () => 0,
  getRemainingOpcodes: () => 0,
  getCurrentOpcode: () => null,
  snapshot: ScriptContext_Snapshot,
  restore: ScriptContext_Restore,
  init: ScriptContext_Init,
  enable: ScriptContext_Enable,
};
