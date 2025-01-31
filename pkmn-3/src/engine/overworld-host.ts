// Overworld host registry — MINIMAL bridge between the harness scene
// (OverworldScene) and src/overworld.ts. Deliberately WITHOUT a heavy import:
// the only dependency is an `import type` (DecompRuntime), erased at compile time,
// so this module stays a LEAF of the runtime ESM graph (no eval edge →
// no risk of a cycle / TDZ, cf. find-import-cycle.cjs).
import type { DecompRuntime } from '../../harness/runtime/decomp-runtime';

/** Members of the overworld scene (OverworldScene) consumed by the body of
 *  `ReturnToFieldFromBattleOrMenu` (former hack `globalThis._restoreOverworldFromMenu`).
 *  EXACT list established by reading the body of the lambda: `rt` (GBA runtime),
 *  `loadAndInitMap` (async reload of the field), `_fieldVBlankCB` (the original
 *  field VBlank callback, re-armed on return). */
export interface OverworldHost {
  rt: DecompRuntime;
  loadAndInitMap: (
    mapId: string, spawnX: number, spawnY: number, spawnDir: number,
    initFromSavedGame?: boolean, returnToField?: boolean,
  ) => Promise<unknown>;
  _fieldVBlankCB: () => void;
}

let _host: OverworldHost | null = null;

/** Registers the overworld scene as the current host (called at bootOverworld boot). */
export function SetOverworldHost(h: OverworldHost): void {
  _host = h;
}

/** Gets the overworld host. Explicit throw if not registered (= call outside the field). */
export function GetOverworldHost(): OverworldHost {
  if (!_host) throw new Error('OverworldHost not registered');
  return _host;
}

// ─── Re-export of ReturnToFieldFromBattleOrMenu (src/overworld.ts) ───
// battle-decomp-loop.ts can NOT statically import src/overworld.ts (a direct
// import would close the cycle overworld → field_player_avatar → wild_encounter
// → battle-decomp-loop → overworld). So it goes through this leaf registry: overworld.ts
// registers itself when its module is evaluated, and battle-decomp-loop reads via GetReturnToFieldFn().
let _returnToFieldFn: (() => Promise<void>) | null = null;

/** Registers ReturnToFieldFromBattleOrMenu (called when src/overworld.ts is evaluated). */
export function SetReturnToFieldFn(fn: () => Promise<void>): void {
  _returnToFieldFn = fn;
}

/** Gets ReturnToFieldFromBattleOrMenu. Explicit throw if not registered. */
export function GetReturnToFieldFn(): () => Promise<void> {
  if (!_returnToFieldFn) throw new Error('ReturnToFieldFromBattleOrMenu not registered');
  return _returnToFieldFn;
}

// ─── MainCB2_Overworld (local closure of bootOverworld, not importable) ───
// Same registry pattern (replaces the former bridge globalThis._overworldMainCB2).
// Getter WITHOUT throw: the consumers (CB2_ReturnToFieldLocal_Manual) keep
// their own historical console.error guard.
let _mainCB2Fn: (() => void) | null = null;

/** Registers MainCB2_Overworld (called in bootOverworld, OverworldScene). */
export function SetMainCB2Fn(fn: () => void): void {
  _mainCB2Fn = fn;
}

/** Gets MainCB2_Overworld, or undefined if the field boot did not take place. */
export function GetMainCB2Fn(): (() => void) | undefined {
  return _mainCB2Fn ?? undefined;
}
