/**
 * battle-anim-registry.ts — REGISTRY of the C symbols referenced by the bytecode
 * battle_anim_scripts (goal T4 2026-06-10).
 *
 * The compiler emits the unknown C ptrs (AnimTask_*, sprite templates gXxx,
 * SpriteCB_*) as NOMINAL MARKERS `SYMBOL_MARKER | id` (ids 0x1000+,
 * dedicated table `_anim-symbols-table.ts`). The interpreter resolves id → name here:
 *   - createvisualtask: name → AnimTaskFn TS (1:1 of the matching .c)
 *   - createsprite:     name → AnimSpriteTemplate TS
 *
 * The mirrors (game/battle_anim_mon_movement.ts, …) REGISTER themselves on import.
 * Pure data — NO import of the runtime/interpreter (anti-cycle ESM).
 */

import { ANIM_SYMBOLS_TABLE } from '../decomp-data/auto-asm-bytecode/_anim-symbols-table';

/** A TS AnimTask: receives the DecompTask OBJECT (runtime model). */
export type AnimTaskFn = (task: { taskId: number; data: number[] }) => void;

/** Anim sprite template (useful subset; tileTag 0 = invisible controller). */
export interface AnimSpriteTemplate {
  name: string;
  tileTag: number;
  paletteTag: number;
  /** TS callback (1:1 with the .callback of the C template). */
  callback: (sprite: unknown) => void;
  /** Loads the sheet/palette of the tag if needed (LoadBallGfx pattern). */
  load?: () => void;
  /** OAM of the C template (shape/size/objMode) — required if tileTag > 0.
   *  objMode 1:1 gOamData_*_ObjBlend_* (=1) / ObjWindow (=2) — OBJMODE AUDIT
   *  2026-06-12: the data was extracted (BATTLE_ANIM_OAMS) but DROPPED by
   *  the bridge → all anims with Blend templates rendered opaque. */
  oam?: { shape: 0 | 1 | 2; size: 0 | 1 | 2 | 3; objMode?: 0 | 1 | 2; affineMode?: 0 | 1 | 3 };
  /** ANIMCMD tables 1:1 (anims[animNum][cmdIdx], format sprite-animation.ts) —
   *  set on the sprite by Cmd_createsprite, ticked by AnimateSprite
   *  (sprite.c:901). THE table engine (user re-scoping 2026-06-11). */
  anims?: ReadonlyArray<ReadonlyArray<unknown>>;
  /** NAME of the AFFINE table 1:1 (sprite-affine-extras registry — the
   *  AFFINEANIMCMD tables of the .c, ticked by tickAllAffineAnims/BeginAffineAnim). */
  affineAnims?: string;
}

const _idToName = new Map<number, string>();
for (const { id, name } of ANIM_SYMBOLS_TABLE) _idToName.set(id, name);

// GLOBAL SINGLETON (fix T4): if the module is instantiated TWICE (static import
// by the interpreter + DYNAMIC import of mon_movement by
// decomp-loop -> distinct Vite instances possible), the registrations
// went into a ghost map -> empty lookup on the interpreter side. The store
// lives on globalThis: all instances share THE same one.
type _RegStore = { tasks: Map<string, AnimTaskFn>; templates: Map<string, AnimSpriteTemplate> };
const _store: _RegStore = ((globalThis as Record<string, unknown>).__battleAnimRegistryStore as _RegStore) ?? {
  tasks: new Map<string, AnimTaskFn>(),
  templates: new Map<string, AnimSpriteTemplate>(),
};
(globalThis as Record<string, unknown>).__battleAnimRegistryStore = _store;
const _tasks = _store.tasks;
const _templates = _store.templates;

export const SYMBOL_MARKER = 0xF0000000;
export const ANIM_SYMBOL_BASE = 0x1000;

/** Resolves a 32-bit operand of the anim bytecode: nominal marker → name, otherwise null. */
export function animSymbolName(value: number): string | null {
  const v = value >>> 0;
  // >>> 0 on the mask: & 32-bit is SIGNED in JS -> -268435456 !== 0xF0000000 (positive)
  if (((v & 0xF0000000) >>> 0) !== SYMBOL_MARKER) return null;
  const id = v & 0xFFFF;
  if (id < ANIM_SYMBOL_BASE) return null; // ids 0-81 = common battle vars table
  return _idToName.get(id) ?? null;
}

export function registerAnimTasks(map: Record<string, AnimTaskFn>): void {
  for (const [k, v] of Object.entries(map)) _tasks.set(k, v);
}
export function registerAnimTemplates(templates: AnimSpriteTemplate[]): void {
  for (const t of templates) _templates.set(t.name, t);
}
export function lookupAnimTask(name: string): AnimTaskFn | undefined { return _tasks.get(name); }
export function lookupAnimTemplate(name: string): AnimSpriteTemplate | undefined {
  const manual = _templates.get(name);
  if (manual) return manual;
  // PHASE 1a (roadmap): fallback to the GENERATED DATA (387 templates
  // extracted from the decomp — exact tables; callback resolved by name).
  // Lazy import to avoid a cycle (the bridge imports this module for the type).
  const bridge = (globalThis as Record<string, unknown>).__animGeneratedBridge as
    { lookupGeneratedTemplate?: (n: string) => AnimSpriteTemplate | undefined } | undefined;
  return bridge?.lookupGeneratedTemplate?.(name);
}
export function animRegistryStats(): { tasks: number; templates: number } {
  return { tasks: _tasks.size, templates: _templates.size };
}
