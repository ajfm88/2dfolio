/**
 * decomp-constants.ts — Flat lookup table for #define constants.
 *
 * Source of truth: `src/engine/decomp-data/include/constants/*-data.ts`
 * (= auto-extracted from `refs/pokeemeraude/include/constants/*.h`).
 *
 * Why this module:
 *   - parseValue (script-opcodes.ts) must resolve arg strings such as
 *     `OBJ_EVENT_GFX_RIVAL_MAY_NORMAL` → 105, `HEAL_LOCATION_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F`
 *     → 1, etc. Before this module, parseValue only knew MALE/FEMALE/
 *     LOCALID_* and fell back to 0 → setvar of unknown constants stored 0
 *     (= silent bugs: VAR_OBJ_GFX_ID_0 = 0 = OBJ_EVENT_GFX_BRENDAN_NORMAL
 *     instead of the opposite-gender rival sprite).
 *   - Importing each module on demand inside parseValue would be an async
 *     round-trip for a sync call; a static import of everything is too heavy
 *     (= ~50 constants modules). Solution: import ONLY the modules whose
 *     constants appear in the critical game-flow scripts.
 *
 * Coverage Phase 3.4 (= early game = title → Birch → naming → truck →
 * Littleroot → Mom → lab → Route 101 → starter → Route 103 → rival) :
 *   - event_objects (= OBJ_EVENT_GFX_*)
 *   - flags (= FLAG_* — used as args to checkflag/setflag/clearflag)
 *   - heal_locations (= HEAL_LOCATION_* — used by setrespawn)
 *   - items (= ITEM_* — used by additem/giveitem)
 *   - moves (= MOVE_* — used by trainer parties + special handlers)
 *   - songs (= MUS_*, SE_*, ME_* — used by playbgm/playse)
 *   - species (= SPECIES_* — used by setwildbattle/special spawns)
 *   - trainers (= TRAINER_* — used by trainerbattle)
 *   - trainer_classes (= TRAINER_CLASS_* — rare)
 *   - vars (= VAR_* IDs as numeric — used directly as halfword IDs sometimes)
 *
 * Extend when a script references an uncovered constant: import the
 * module + add to `_constantsTable`. Log warning if parseValue returns 0 for
 * a string that is not MALE/FEMALE/numeric (= helps detect what is missing).
 */

import * as eventObjects from '../../include/constants/event_objects';
import * as flags from '../../include/constants/flags';
import * as items from '../../include/constants/items';
import * as moves from '../../include/constants/moves';
import * as songs from '../../include/constants/songs';
import * as species from '../../include/constants/species';
import * as trainers from '../../include/constants/trainers';
import * as battle from '../../include/constants/battle';
// include/battle.h (≠ constants/battle.h): MOVE_TARGET_* + B_ACTION_*.
// Orphan (imported nowhere) → resolveDecompConstant('MOVE_TARGET_BOTH')
// failed → move.target=0 for ALL non-SELECTED moves (Surf/Earthquake/
// Blizzard spread `/2` never applied in 2v2 + broken targeting). Merged
// IF-ABSENT (never an override = zero regression) + into _exprNamespaces.
import * as battleInclude from '../../include/battle';
import * as global from '../../include/constants/global';
import * as fieldEffects from '../../include/constants/field_effects';
import * as opponents from '../../include/constants/opponents';
import * as pokemon from '../../include/constants/pokemon';
import * as abilities from '../../include/constants/abilities';
import * as battleMoveEffects from '../../include/constants/battle_move_effects';
import * as holdEffects from '../../include/constants/hold_effects';
import * as vars from '../../include/constants/vars';
// BERRY_STAGE_* + BERRY_TREES_COUNT + BERRY_TREE_ROUTE_* (include/constants/berry.h).
// Was missing → BerryTreeScript `switch VAR_0x8004` + `case BERRY_STAGE_BERRIES` did not
// resolve the constant (parseValue→0) → no case matched → the berry
// interaction script fell through to `end` (harvest/watering/planting silent).
import * as berryConstants from '../../include/constants/berry';
// Audit session 125: METATILE_*, MB_*, MAP_SCRIPT_ON_* were missing → setmetatile
// resolved the NAMES to 0 → tile corruption (= the exit-truck bug after the option menu).
// 1:1 decomp = these constants are resolved at compile-time (GBA assembler), not
// at runtime; so we load them into the table so that parseValue/VarGet fall back to
// resolving them correctly when a script references them.
import * as metatileLabels from '../../include/constants/metatile_labels';
import * as metatileBehaviors from '../../include/constants/metatile_behaviors';
import * as mapScripts from '../../include/constants/map_scripts';
// Audit session 126 BATCH D2: MULTI_* enum (= multichoice IDs script_menu.h).
// Used by opcodes multichoice/multichoicedefault/multichoicegrid to resolve
// the literals MULTI_TV_LATI / MULTI_BRINEY_ON_DEWFORD / etc to a numeric ID.
import * as scriptMenu from '../../include/constants/script_menu';
// GAME_STAT_* enum (= incrementgamestat opcode resolves names).
import * as gameStats from '../../include/constants/game_stat';
// COMPARE_SIZE_* enum (pokemon_size_record.h): the Lotad/Seedot house in Sootopolis
// branches on `goto_if_eq VAR_RESULT, COMPARE_SIZE_INCORRECT_SPECIES/SMALLER/LARGER` after
// CompareSeedotSize/CompareLotadSize. Without these constants, parseValue → 0 for all 3
// → the 3 gotos compare against 0 → feature broken (a big Seedot fell through to "NotSeedot").
import * as pokemonSizeRecord from '../../include/constants/pokemon_size_record';
// PLAYERS_HOUSE_TV_NONE/LATI/MOVIE — used by EventScript_TV path dispatch.
import * as tv from '../../include/constants/tv';
// Misc per-screen constants (= title screen tile offsets, etc.) extracted
// into `decomp-data/*-data.ts`. Not in `auto/include/constants/` because
// they are defined inline in .c files. Included to resolve tileNum strings such as
// "VERSION_BANNER_RIGHT_TILEOFFSET" at runtime in sprite anim.
// title-screen-data dissolved: its 9 constants (VERSION_BANNER_*/NUM_*_FRAMES/SHINE_SPEED)
// are internal #defines of title_screen.c, inline in src/title_screen.ts (direct ESM
// import). The merge into _constantsTable was VESTIGIAL (0 string lookups via
// resolveDecompConstant — checked: the only hits are comments + raw bodyC C + JSON dumps).
// MOVEMENT_TYPE_*/MOVEMENT_ACTION_*/ANIM_* — required by the byte-VM (setobjectmovementtype
// converts the numeric id → "MOVEMENT_TYPE_*" via reverseDecompConstant). Additive addition.
import * as eventObjectMovement from '../../include/constants/event_object_movement';
// HEAL_LOCATION_* are defined as an enum in heal_locations.h but not
// extracted into our auto-data — for the setrespawn opcode, we accept the
// raw string (= var stores the hash, lookup elsewhere).

/** Flat constants table: merged maps from all imported namespaces. Built once
 *  at module load. Lookup order: last-wins (= rare collisions, e.g. ITEM_NONE
 *  vs MOVE_NONE — both 0). */
const _constantsTable: Record<string, number> = {};

function _mergeConstants(ns: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(ns)) {
    if (typeof value === 'number') {
      _constantsTable[key] = value;
    }
  }
}

/** Like _mergeConstants but WITHOUT override (= writes only the absent keys).
 *  For namespaces added late (e.g. include/battle.h): guarantees
 *  zero change to an existing resolution = strictly additive. */
function _mergeConstantsIfAbsent(ns: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(ns)) {
    if (typeof value === 'number' && _constantsTable[key] === undefined) {
      _constantsTable[key] = value;
    }
  }
}

_mergeConstants(eventObjects);
_mergeConstants(flags);
_mergeConstants(items);
_mergeConstants(moves);
_mergeConstants(songs);
_mergeConstants(species);
_mergeConstants(trainers);
_mergeConstants(battle);
_mergeConstants(global);
_mergeConstants(fieldEffects);
_mergeConstants(opponents);
_mergeConstants(pokemon);
_mergeConstants(abilities);
_mergeConstants(battleMoveEffects);
_mergeConstants(holdEffects);
_mergeConstants(vars);
// Berry constants — strictly additive (unique names BERRY_STAGE_*/BERRY_TREE_*).
_mergeConstantsIfAbsent(berryConstants);

// Manual constants — auto-extraction stores these FLAG_* as `_EXPR` strings
// (= "(1 << 0)") which do not resolve to a number. We force-load the numeric values
// here so that src/data/battle_moves.ts can resolve `flags: "FLAG_MAKES_CONTACT | ..."`.
// Source: `refs/pokeemeraude/include/constants/pokemon.h:208-213`.
_constantsTable['FLAG_MAKES_CONTACT']        = 1 << 0;
_constantsTable['FLAG_PROTECT_AFFECTED']     = 1 << 1;
_constantsTable['FLAG_MAGIC_COAT_AFFECTED']  = 1 << 2;
_constantsTable['FLAG_SNATCH_AFFECTED']      = 1 << 3;
_constantsTable['FLAG_MIRROR_MOVE_AFFECTED'] = 1 << 4;
_constantsTable['FLAG_KINGS_ROCK_AFFECTED']  = 1 << 5;
_mergeConstants(metatileLabels);
_mergeConstants(metatileBehaviors);
_mergeConstants(mapScripts);
_mergeConstants(scriptMenu);
_mergeConstants(gameStats);
_mergeConstants(tv);
_mergeConstantsIfAbsent(pokemonSizeRecord);   // additive (COMPARE_SIZE_* — Lotad/Seedot Sootopolis)
_mergeConstantsIfAbsent(eventObjectMovement);   // additive (MOVEMENT_TYPE_/ACTION_/ANIM_)
// include/battle.h: MOVE_TARGET_SELECTED(=0) + B_ACTION_* — if-absent only.
_mergeConstantsIfAbsent(battleInclude);

// ─── `*_EXPR` pass: the auto-extraction emits `NAME_EXPR = "(1 << n)"` (string)
// for #defines with a bit-shift / OR expression (MOVE_TARGET_*, FLAG_*, …) →
// not merged (not a number) → `resolveDecompConstant("MOVE_TARGET_BOTH")`
// failed → move.target=0 for ALL non-SELECTED moves (Surf/Earthquake/
// Blizzard → spread `/2` never applied in 2v2 + broken targeting). Fix 1:1
// GENERAL & ADDITIVE: evaluates each `*_EXPR` (`(1<<n)`, OR, dec/hex, refs
// to other constants) and records it under the base name ONLY if it
// is not already resolved (= can NOT change an existing resolution;
// it replaces the FLAG_* hardcode above, kept harmless/redundant).
function _evalExprConstant(expr: string): number | undefined {
  let s = expr.trim();
  // unwrap the parentheses enclosing the WHOLE expression
  while (s[0] === '(') {
    let d = 0, j = -1;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') d++;
      else if (s[i] === ')') { if (--d === 0) { j = i; break; } }
    }
    if (j === s.length - 1) s = s.slice(1, j).trim(); else break;
  }
  // split on depth-0 OR
  const parts: string[] = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') d++; else if (s[i] === ')') d--;
    else if (s[i] === '|' && d === 0) { parts.push(s.slice(st, i)); st = i + 1; }
  }
  parts.push(s.slice(st));
  let acc = 0;
  for (let p of parts) {
    p = p.trim().replace(/^\(+|\)+$/g, '').trim();
    let mm;
    if ((mm = p.match(/^(\d+)\s*<<\s*(\d+)$/))) acc |= (Number(mm[1]) << Number(mm[2]));
    else if ((mm = p.match(/^0x[0-9a-fA-F]+$/))) acc |= parseInt(p, 16);
    else if ((mm = p.match(/^-?\d+$/))) acc |= parseInt(p, 10);
    else if (p in _constantsTable) acc |= _constantsTable[p];
    else return undefined; // unresolvable term → we do not record it
  }
  return acc >>> 0;
}
{
  let _exprResolved = 0;
  // _constantsTable only contains numbers → the `*_EXPR` (string) entries are
  // in the source namespaces. Re-scan the namespaces for the `_EXPR` strings.
  const _exprNamespaces: Record<string, unknown>[] = [
    eventObjects, flags, items, moves, songs, species, trainers, battle,
    battleInclude, global, fieldEffects, opponents, pokemon, abilities,
    battleMoveEffects, holdEffects, vars, metatileLabels,
    metatileBehaviors, mapScripts, scriptMenu, gameStats, tv,
  ];
  for (const ns of _exprNamespaces) {
    for (const [key, value] of Object.entries(ns)) {
      if (typeof value !== 'string' || !key.endsWith('_EXPR')) continue;
      const base = key.slice(0, -5);
      if (_constantsTable[base] !== undefined) continue; // already resolved → don't touch
      const v = _evalExprConstant(value);
      if (typeof v === 'number') { _constantsTable[base] = v; _exprResolved++; }
    }
  }
  if (typeof console !== 'undefined') {
    console.log(`[decomp-constants] ${_exprResolved} *_EXPR constants evaluated (MOVE_TARGET_*, etc.)`);
  }
}

/** Resolve a constant name to its numeric value. Returns undefined if not found.
 *  Caller decides what to do (= fallback 0, log warning, etc.). */
export function resolveDecompConstant(name: string): number | undefined {
  return _constantsTable[name];
}

/** Reverse lookup with a prefix filter: value → name. Several namespaces have
 *  collisions (= ITEM_NONE = MOVE_NONE = SPECIES_NONE = 0), so the prefix
 *  is mandatory. Returns undefined if not found.
 *
 *  Main use case: OBJ_EVENT_GFX_VAR_N resolution. The rival NPCs have
 *  graphics_id="OBJ_EVENT_GFX_VAR_0". At spawn, we read VAR_OBJ_GFX_ID_0 (=
 *  e.g. 105 = OBJ_EVENT_GFX_RIVAL_MAY_NORMAL) then reverse lookup to get
 *  the string "OBJ_EVENT_GFX_RIVAL_MAY_NORMAL" which indexes the graphics catalog.
 *
 *  ```ts
 *  reverseDecompConstant(105, 'OBJ_EVENT_GFX_') // → 'OBJ_EVENT_GFX_RIVAL_MAY_NORMAL'
 *  ``` */
export function reverseDecompConstant(value: number, prefix: string): string | undefined {
  for (const [name, v] of Object.entries(_constantsTable)) {
    if (v === value && name.startsWith(prefix)) return name;
  }
  return undefined;
}

/** Total constants loaded — useful for debug + sanity check. */
export const _constantsCount = Object.keys(_constantsTable).length;

console.log(`[decomp-constants] loaded ${_constantsCount} constants from 17 namespaces`);

if (typeof window !== 'undefined') {
  // Debug: window.dev.audit.constant("OBJ_EVENT_GFX_RIVAL_MAY_NORMAL") → 105
  // Useful to check that a const is resolvable.
  (globalThis as Record<string, unknown>).__decompConstants = _constantsTable;
}
