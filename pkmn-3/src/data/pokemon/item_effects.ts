/**
 * src/data/pokemon/item_effects.ts — 1:1 mirror of `src/data/pokemon/item_effects.h`
 * (= `const u8 *const gItemEffectTable[]`, included by pokemon.c).
 *
 * Source of truth: `public/decomp/em/item-effects-bytes.json` (extracted
 * 1:1 by scripts/extract-item-effects.mjs from
 * src/data/pokemon/item_effects.h; guarded by npm run audit:item-effects).
 *
 * `getItemEffectBytes(itemId)` ≡ `gItemEffectTable[itemId - ITEM_POTION]`
 * (null = NULL entry / outside the table). The reader function
 * `GetItemEffectParamOffset` (pokemon.c:5311-5423) lives in its home, src/pokemon.ts.
 *
 * Leaf module (zero engine imports): consumed by the trainer item AI
 * (ShouldUseItem) and bag-item-effects. Loaded at boot via loadItemEffects().
 */

import { ITEM_POTION } from '../../../include/constants/items';

interface RawItemEffects {
  _meta?: { itemPotion?: number; count?: number; nullEntries?: number };
  byId: Record<string, { name: string; size: number; bytes: number[] }>;
}

/** absolute itemId → bytes `const u8 itemEffect[]` (≡ gItemEffectTable). */
let _byId: Map<number, number[]> = new Map();
let _loaded = false;

/** 1:1 decomp `gItemEffectTable[itemId - ITEM_POTION]`. null = NULL/outside. */
export function getItemEffectBytes(itemId: number): number[] | null {
  return _byId.get(itemId) ?? null;
}

export function isItemEffectsLoaded(): boolean {
  return _loaded;
}

/** Loads public/decomp/em/item-effects-bytes.json (async, boot). */
export async function loadItemEffects(): Promise<void> {
  if (_loaded) return;
  try {
    const resp = await fetch('/decomp/em/item-effects-bytes.json');
    if (!resp.ok) {
      console.warn(`[item-effects] fetch failed : ${resp.status}`);
      return;
    }
    const raw = (await resp.json()) as RawItemEffects;
    const map = new Map<number, number[]>();
    for (const [idStr, entry] of Object.entries(raw.byId || {})) {
      map.set(Number(idStr), entry.bytes.slice());
    }
    _byId = map;
    _loaded = true;
    console.log(
      `[item-effects] loaded ${_byId.size} items (= 1:1 decomp gItemEffectTable, base ITEM_POTION=${ITEM_POTION})`,
    );
  } catch (e) {
    console.error('[item-effects] load failed', e);
  }
}

/** Devtools / debug. (paramOffset: cf. __GetItemEffectParamOffset, pokemon.ts.) */
(globalThis as Record<string, unknown>).__itemEffectsData = {
  get: (itemId: number) => getItemEffectBytes(itemId),
  isLoaded: () => _loaded,
  count: () => _byId.size,
};
