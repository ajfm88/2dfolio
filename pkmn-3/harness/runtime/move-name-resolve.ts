/**
 * harness/runtime/move-name-resolve.ts — runtime move-name → decomp enum/id
 * resolution, 100% via auto-extracted data (= include/constants/moves.h).
 *
 * HARNESS INFRA (runtime string resolver, not a decomp mirror — the decomp
 * has no textual dexIds): placed here next to decomp-constants/decomp-strings
 * (batch 27, same verdict as gba-strings → decomp-strings at batch 19).
 *
 * LEAF module: imports ONLY `include/constants/moves` (auto-extracted) +
 * `decomp-constants`. No Showdown dependency (@pkmn/dex). The SINGLE source of
 * truth, shared by party-storage (which re-exports it for the battle call-sites).
 *
 * Problem solved: runtime ids have no separator ("defensecurl") while the decomp
 * enums are underscore-segmented ("MOVE_DEFENSE_CURL").
 * The naive conversion `'MOVE_'+id.toUpperCase()` fails on compound names.
 */

import { resolveDecompConstant } from './decomp-constants';
import * as MOVES_DATA from '../../include/constants/moves';

/** Normalised map: lowercase name without separator ("defensecurl") → decomp
 *  enum ("MOVE_DEFENSE_CURL"). Built lazily from the auto-extracted
 *  moves-data constants. */
let _moveNameNormToEnum: Record<string, string> | null = null;
function _ensureMoveNameMap(): Record<string, string> {
  if (_moveNameNormToEnum) return _moveNameNormToEnum;
  const m: Record<string, string> = {};
  for (const key of Object.keys(MOVES_DATA)) {
    if (!key.startsWith('MOVE_')) continue;
    const norm = key.slice(5).replace(/_/g, '').toLowerCase();
    if (norm && !(norm in m)) m[norm] = key;
  }
  _moveNameNormToEnum = m;
  return m;
}

/** Runtime dexId ("tackle", "defensecurl") → decomp enum name
 *  ("MOVE_TACKLE", "MOVE_DEFENSE_CURL"). 1:1, zero @pkmn/dex. */
export function moveDexIdToEnum(dexId: string): string {
  const direct = 'MOVE_' + dexId.toUpperCase().replace(/-/g, '_');
  const dId = resolveDecompConstant(direct);
  if (typeof dId === 'number' && dId !== 0) return direct;
  const norm = dexId.replace(/[^a-z0-9]/gi, '').toLowerCase();
  return _ensureMoveNameMap()[norm] ?? direct;
}

/** Runtime dexId → decomp u16 id (MOVE_*). 0 if not found. */
export function resolveMoveDexId(dexId: string): number {
  const id = resolveDecompConstant(moveDexIdToEnum(dexId));
  return typeof id === 'number' ? id : 0;
}
