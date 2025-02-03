/**
 * script-vars.ts — BRIDGE name→id to the 1:1 mirror `src/game/event_data.ts`.
 *
 * Mirror migration 2026-06-05: the flags/vars storage is now 1:1 decomp
 * (bit-packed / indexed by id, in gSaveBlock1Ptr.flags/vars = number[]). This
 * file RESOLVES the names `FLAG_X`/`VAR_X` → numeric id (via the resolved tables
 * `src/game/include/constants/flags.ts`/`vars.ts`) then calls the mirror's functions
 * by id. The existing callers (string-based) keep working.
 *
 * `_legacy*` fallback: for a name not present in the resolved tables (rare),
 * we keep a separate name-keyed store → zero regression.
 */

import * as ED from '../../../include/event_data';
import * as FLAGS from '../../../include/constants/flags';
import * as VARS from '../../../include/constants/vars';
import { resolveDecompConstant } from '../../../harness/runtime/decomp-constants';
import { ResetSaveBlocks } from '../../save';

const _FLAGS = FLAGS as unknown as Record<string, number>;
const _VARS = VARS as unknown as Record<string, number>;

// Fallback for names that did not resolve (anti-regression).
const _legacyFlags = new Set<string>();
const _legacyVars = new Map<string, number>();

// ─── Flag API (bridge → mirror event_data.c:206-233) ─────────────────────────
function _flagId(flag: string | number): number | null {
  if (typeof flag === 'number') return flag;
  const v = _FLAGS[flag];
  return typeof v === 'number' ? v : null;
}

/** 1:1 decomp `FlagSet(id)`. Accepts a name (resolved) or a numeric id. */
export function FlagSet(flag: string | number): void {
  const id = _flagId(flag);
  if (id !== null) ED.FlagSet(id);
  else if (typeof flag === 'string') _legacyFlags.add(flag);
}

/** 1:1 decomp `FlagClear(id)`. */
export function FlagClear(flag: string | number): void {
  const id = _flagId(flag);
  if (id !== null) ED.FlagClear(id);
  else if (typeof flag === 'string') _legacyFlags.delete(flag);
}

/** 1:1 decomp `FlagGet(id)`. */
export function FlagGet(flag: string | number): boolean {
  const id = _flagId(flag);
  if (id !== null) return ED.FlagGet(id);
  return typeof flag === 'string' ? _legacyFlags.has(flag) : false;
}

// ─── Var API (bridge → mirror event_data.c:164-189) ──────────────────────────
function _varId(varId: string): number | null {
  const v = _VARS[varId];
  return typeof v === 'number' ? v : null;
}

/** 1:1 decomp `VarSet(id, value)`. */
export function VarSet(varId: string, value: number): void {
  const id = _varId(varId);
  if (id !== null) ED.VarSet(id, value);
  else _legacyVars.set(varId, value & 0xFFFF);
}

/** 1:1 decomp `VarGet(id)`. Also handles: numeric immediates, and non-VAR
 *  constants (METATILE_X, MALE…) resolved to a literal (the decomp inlines them
 *  at compile-time; our transpiler keeps the name). */
export function VarGet(varId: string): number {
  if (/^-?\d+$/.test(varId)) return parseInt(varId, 10) & 0xFFFF;
  if (/^0x[0-9a-fA-F]+$/.test(varId)) return parseInt(varId, 16) & 0xFFFF;
  const id = _varId(varId);
  if (id !== null) return ED.VarGet(id);
  // Non-VAR constant (compile-time literal in the decomp).
  const c = resolveDecompConstant(varId);
  if (c !== undefined) return c & 0xFFFF;
  return _legacyVars.get(varId) ?? 0;
}

// ─── Special vars (1:1 decomp — backed by the mirror via their id) ────────────
/** `gSpecialVar_Result/LastTalked/Facing` = special vars (0x800D/0x800F/0x800C)
 *  → routed to `gSpecialVars` by the mirror. ItemId/Aux = separate globals
 *  (item_menu.h), kept as simple fields. */
export const gSpecialVar = {
  get Result(): number { return ED.VarGet(VARS.VAR_RESULT); },
  set Result(v: number) { ED.VarSet(VARS.VAR_RESULT, v); },
  get LastTalked(): number { return ED.VarGet(VARS.VAR_LAST_TALKED); },
  set LastTalked(v: number) { ED.VarSet(VARS.VAR_LAST_TALKED, v); },
  get Facing(): number { return ED.VarGet(VARS.VAR_FACING); },
  set Facing(v: number) { ED.VarSet(VARS.VAR_FACING, v); },
  /** 1:1 decomp `gSpecialVar_ItemId` = `gSpecialVars[VAR_ITEM_ID - SPECIAL_VARS_START]`
   *  (event_data.c GetVarPointer ; VAR_ITEM_ID = 0x800E) → SAME storage as the var
   *  VAR_ITEM_ID. Routed via the var (and not a separate field) so that the script
   *  opcodes `goto_if_eq VAR_ITEM_ID` / `removeitem VAR_ITEM_ID` see what the bag
   *  writes (Bag_ChooseBerry → gSpecialVar.ItemId), 1:1 decomp. */
  get ItemId(): number { return ED.VarGet(VARS.VAR_ITEM_ID); },
  set ItemId(v: number) { ED.VarSet(VARS.VAR_ITEM_ID, v); },
  /** 1:1 decomp `gSpecialVar_0x8005` — generic slot. */
  Aux: 0,
};

/** 1:1 decomp `gSelectedObjectEvent`: index of the NPC being interacted with. */
export const gSelectedObjectEvent = { index: 0 };

// ─── Compare (ctx->comparisonResult) ─────────────────────────────────────────
export const COMPARE_LT = 0;
export const COMPARE_EQ = 1;
export const COMPARE_GT = 2;
export function Compare(a: number, b: number): number {
  if (a < b) return COMPARE_LT;
  if (a > b) return COMPARE_GT;
  return COMPARE_EQ;
}

/** Full reset (debug / map reload) — via ResetSaveBlocks (1:1 save-system). */
export function ResetScriptVars(): void {
  ResetSaveBlocks();
  gSelectedObjectEvent.index = 0;
  _legacyFlags.clear();
  _legacyVars.clear();
}

// ─── Debug exposure (= window.__gFlags / __gVars) ────────────────────────────
if (typeof window !== 'undefined') {
  Object.defineProperty(window, '__gFlags', {
    configurable: true,
    get() {
      const setNames = Object.keys(_FLAGS).filter((n) => n.startsWith('FLAG_') && ED.FlagGet(_FLAGS[n]));
      return {
        size: setNames.length + _legacyFlags.size,
        has: (flag: string) => FlagGet(flag),
        forEach: (cb: (flag: string) => void) => { setNames.forEach(cb); _legacyFlags.forEach(cb); },
      };
    },
  });
  Object.defineProperty(window, '__gVars', {
    configurable: true,
    get() {
      return {
        get: (varId: string) => VarGet(varId),
        set: (varId: string, value: number) => VarSet(varId, value),
        has: (varId: string) => _varId(varId) !== null || _legacyVars.has(varId),
      };
    },
  });
}
