/**
 * save-block-state.ts — Foundation 1:1 decomp: storage + accessors of the
 *                       SaveBlock1 / SaveBlock2 + Proxy `gSaveBlock1/2Ptr`.
 *
 * Source of truth (= 1:1 EXACT):
 *   - `refs/pokeemeraude/include/global.h`
 *     `extern struct SaveBlock1 *gSaveBlock1Ptr;`
 *     `extern struct SaveBlock2 *gSaveBlock2Ptr;`
 *
 * ⚠️ Foundation module: imports limited to the strict minimum
 * (= save-blocks types + bag-types pure functions). NO import of
 * game-state / load_save / object-events / gba-menu-system / decomp-bridge
 * — otherwise it reintroduces the ESM cycle `object-events ↔ game-state ↔ load_save`
 * that crashes the boot as soon as the eager init order changes.
 *
 * Role in the port:
 *   - Authoritative storage: only this module holds `_sCurrentBlock1/2`.
 *   - Accessors `GetSaveBlock1/2`: 1:1 decomp `gSaveBlock1Ptr` deref.
 *   - Setters `SetSaveBlock1/2`: used by save-system.ts during the
 *     `LoadGameSave` / `ResetSaveBlocks` to swap the blocks in RAM.
 *   - Proxy `gSaveBlock1/2Ptr`: 1:1 decomp pointer-deref pattern. Allows
 *     writing `gSaveBlock1Ptr.pos.x = X` anywhere in the port, as in C.
 *
 * Caveat — why a Proxy rather than `let gSaveBlock1Ptr = GetSaveBlock1()`:
 *   `LoadGameSave` can replace `_sCurrentBlock1` with a new block (=
 *   pointer swap in C). A direct binding would be stale. The Proxy queries
 *   `GetSaveBlock1()` on every get/set → always fresh. No automatic SRAM write:
 *   only `TrySavingData()` (= explicit save) flushes.
 */

import type { SaveBlock1, SaveBlock2 } from './save-blocks';
import { emptySaveBlock1, emptySaveBlock2 } from './save-blocks';

// ─── Authoritative storage (= the decomp's EWRAM) ────────────────────────────

let _sCurrentBlock1: SaveBlock1 | null = null;
let _sCurrentBlock2: SaveBlock2 | null = null;

// ─── 1:1 decomp accessors ───────────────────────────────────────────────────

/** 1:1 decomp `gSaveBlock1Ptr` accessor. Inits if null (= boot before LoadGameSave). */
export function GetSaveBlock1(): SaveBlock1 {
  if (!_sCurrentBlock1) _sCurrentBlock1 = emptySaveBlock1();
  return _sCurrentBlock1;
}

/** 1:1 decomp `gSaveBlock2Ptr` accessor. Inits if null. */
export function GetSaveBlock2(): SaveBlock2 {
  if (!_sCurrentBlock2) _sCurrentBlock2 = emptySaveBlock2();
  return _sCurrentBlock2;
}

/** Swaps the SaveBlock1 pointer (= used by save-system.LoadGameSave). */
export function SetSaveBlock1(block: SaveBlock1 | null): void {
  _sCurrentBlock1 = block;
}

/** Swaps the SaveBlock2 pointer (= used by save-system.LoadGameSave). */
export function SetSaveBlock2(block: SaveBlock2 | null): void {
  _sCurrentBlock2 = block;
}

// ─── 1:1 decomp Proxy `gSaveBlock1/2Ptr` ─────────────────────────────────────
//
// `extern struct SaveBlock1 *gSaveBlock1Ptr` (global.h). In pure TS: a Proxy
// that delegates to `GetSaveBlock1()` / `GetSaveBlock2()`. Writes do NOT
// trigger an automatic SRAM write — only `TrySavingData()` (=
// explicit START → SAVE) flushes. User-flag verbatim (2026-05-21): "the
// only way to save is and will remain START => SAVE, fix this
// once and for all".

export const gSaveBlock1Ptr: any = new Proxy({} as Record<string, unknown>, {
  get(_target, prop: string | symbol): unknown {
    return (GetSaveBlock1() as unknown as Record<string, unknown>)[prop as string];
  },
  set(_target, prop: string | symbol, value: unknown): boolean {
    (GetSaveBlock1() as unknown as Record<string, unknown>)[prop as string] = value;
    return true;
  },
  ownKeys(_target): ArrayLike<string | symbol> {
    return Object.keys(GetSaveBlock1() as unknown as Record<string, unknown>);
  },
  getOwnPropertyDescriptor(_target, prop: string | symbol): PropertyDescriptor | undefined {
    const v = (GetSaveBlock1() as unknown as Record<string, unknown>)[prop as string];
    return v === undefined ? undefined : { enumerable: true, configurable: true, value: v, writable: true };
  },
});

export const gSaveBlock2Ptr: any = new Proxy({} as Record<string, unknown>, {
  get(_target, prop: string | symbol): unknown {
    return (GetSaveBlock2() as unknown as Record<string, unknown>)[prop as string];
  },
  set(_target, prop: string | symbol, value: unknown): boolean {
    (GetSaveBlock2() as unknown as Record<string, unknown>)[prop as string] = value;
    return true;
  },
  ownKeys(_target): ArrayLike<string | symbol> {
    return Object.keys(GetSaveBlock2() as unknown as Record<string, unknown>);
  },
  getOwnPropertyDescriptor(_target, prop: string | symbol): PropertyDescriptor | undefined {
    const v = (GetSaveBlock2() as unknown as Record<string, unknown>)[prop as string];
    return v === undefined ? undefined : { enumerable: true, configurable: true, value: v, writable: true };
  },
});
