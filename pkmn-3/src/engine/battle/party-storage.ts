/**
 * battle/party-storage.ts — 1:1 decomp `gPlayerParty[]` / `gEnemyParty[]`
 * battle-side storage + GetMonData/SetMonData helpers.
 *
 * Sources of truth (1:1):
 *   - `refs/pokeemeraude/include/pokemon.h:196..232`
 *     (struct BoxPokemon + struct Pokemon)
 *   - `refs/pokeemeraude/include/pokemon.h:6..97`
 *     (enum MON_DATA_*)
 *   - `refs/pokeemeraude/src/pokemon.c:GetMonData/SetMonData`
 *
 * Architecture:
 *   - We store gPlayerParty[6] + gEnemyParty[6] as *decoded* structs
 *     (= not the encrypted BoxPokemon; we keep flat fields accessible
 *     directly).
 *   - GetMonData/SetMonData read/write these fields by MON_DATA_* tag.
 *   - Bridge `PokemonInstance` (runtime) → `Pokemon` (battle struct) at the start
 *     of a battle, and the reverse at the end to persist HP/status/exp.
 */

import { GetPlayerNameString } from '../../../include/text';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from '../save/save-block-state';
import { TOTAL_BOXES_COUNT, IN_BOX_COUNT } from '../save/save-blocks';
import type { PokemonStorage } from '../save/save-blocks';
import { VarGet, VarSet, FlagClear } from '../script/script-vars';
import { SetPCBoxToSendMon, GetPCBoxToSendMon } from '../../field_specials';
import { resolveDecompConstant, reverseDecompConstant } from '../../../harness/runtime/decomp-constants';
// getSpeciesInfo (id→species info): read by pokemonInstanceToPokemon / CopyMonToPC /
// the type setters. resolveDecompConstant/reverseDecompConstant (l.32) = string↔id bridges.
import { getSpeciesInfo } from '../data/game-data';
// Move-name resolution (leaf infra harness, zero @pkmn/dex — batch 27). Re-export
// for the existing call-sites (wire-bytecode-bridge, battle-devtools).
import { moveDexIdToEnum, resolveMoveDexId } from '../../../harness/runtime/move-name-resolve';
export { moveDexIdToEnum, resolveMoveDexId } from '../../../harness/runtime/move-name-resolve';
// AUDIT BUG FIX: direct import of gBattleMons from state.ts (= same
// singleton instance as the bytecode runtime). Before: the globalThis.__battleState lookup
// returned a different ESM instance → battle mons setup invisible to the
// opcodes. Static import = canonical instance.
import { gBattleMons as _gBattleMonsRuntime } from './state';

// ─── MON_DATA_* enum: consolidated into its 1:1 header home include/pokemon.ts ──
// (= include/pokemon.h). Import-back (party-storage uses several INTERNALLY:
// pokemonInstanceToPokemon / CopyMonToPC / the type setters) + RE-EXPORT for
// the 39 files that import them from party-storage (unchanged).
import {
  MON_DATA_PERSONALITY, MON_DATA_OT_ID, MON_DATA_NICKNAME, MON_DATA_LANGUAGE,
  MON_DATA_SANITY_IS_BAD_EGG, MON_DATA_SANITY_HAS_SPECIES, MON_DATA_SANITY_IS_EGG,
  MON_DATA_OT_NAME, MON_DATA_MARKINGS, MON_DATA_CHECKSUM, MON_DATA_ENCRYPT_SEPARATOR,
  MON_DATA_SPECIES, MON_DATA_HELD_ITEM, MON_DATA_MOVE1, MON_DATA_MOVE2, MON_DATA_MOVE3,
  MON_DATA_MOVE4, MON_DATA_PP1, MON_DATA_PP2, MON_DATA_PP3, MON_DATA_PP4,
  MON_DATA_PP_BONUSES, MON_DATA_COOL, MON_DATA_BEAUTY, MON_DATA_CUTE, MON_DATA_EXP,
  MON_DATA_HP_EV, MON_DATA_ATK_EV, MON_DATA_DEF_EV, MON_DATA_SPEED_EV, MON_DATA_SPATK_EV,
  MON_DATA_SPDEF_EV, MON_DATA_FRIENDSHIP, MON_DATA_SMART, MON_DATA_POKERUS,
  MON_DATA_MET_LOCATION, MON_DATA_MET_LEVEL, MON_DATA_MET_GAME, MON_DATA_POKEBALL,
  MON_DATA_HP_IV, MON_DATA_ATK_IV, MON_DATA_DEF_IV, MON_DATA_SPEED_IV, MON_DATA_SPATK_IV,
  MON_DATA_SPDEF_IV, MON_DATA_IS_EGG, MON_DATA_ABILITY_NUM, MON_DATA_TOUGH, MON_DATA_SHEEN,
  MON_DATA_OT_GENDER, MON_DATA_COOL_RIBBON, MON_DATA_BEAUTY_RIBBON, MON_DATA_CUTE_RIBBON,
  MON_DATA_SMART_RIBBON, MON_DATA_TOUGH_RIBBON, MON_DATA_STATUS, MON_DATA_LEVEL, MON_DATA_HP,
  MON_DATA_MAX_HP, MON_DATA_ATK, MON_DATA_DEF, MON_DATA_SPEED, MON_DATA_SPATK,
  MON_DATA_SPDEF, MON_DATA_MAIL, MON_DATA_SPECIES_OR_EGG, MON_DATA_IVS,
  MON_DATA_CHAMPION_RIBBON, MON_DATA_WINNING_RIBBON, MON_DATA_VICTORY_RIBBON,
  MON_DATA_ARTIST_RIBBON, MON_DATA_EFFORT_RIBBON, MON_DATA_MARINE_RIBBON,
  MON_DATA_LAND_RIBBON, MON_DATA_SKY_RIBBON, MON_DATA_COUNTRY_RIBBON,
  MON_DATA_NATIONAL_RIBBON, MON_DATA_EARTH_RIBBON, MON_DATA_WORLD_RIBBON,
  MON_DATA_UNUSED_RIBBONS, MON_DATA_MODERN_FATEFUL_ENCOUNTER, MON_DATA_KNOWN_MOVES,
  MON_DATA_RIBBON_COUNT, MON_DATA_RIBBONS, MON_DATA_ATK2, MON_DATA_DEF2, MON_DATA_SPEED2,
  MON_DATA_SPATK2, MON_DATA_SPDEF2,
} from '../../../include/pokemon';
export {
  MON_DATA_PERSONALITY, MON_DATA_OT_ID, MON_DATA_NICKNAME, MON_DATA_LANGUAGE,
  MON_DATA_SANITY_IS_BAD_EGG, MON_DATA_SANITY_HAS_SPECIES, MON_DATA_SANITY_IS_EGG,
  MON_DATA_OT_NAME, MON_DATA_MARKINGS, MON_DATA_CHECKSUM, MON_DATA_ENCRYPT_SEPARATOR,
  MON_DATA_SPECIES, MON_DATA_HELD_ITEM, MON_DATA_MOVE1, MON_DATA_MOVE2, MON_DATA_MOVE3,
  MON_DATA_MOVE4, MON_DATA_PP1, MON_DATA_PP2, MON_DATA_PP3, MON_DATA_PP4,
  MON_DATA_PP_BONUSES, MON_DATA_COOL, MON_DATA_BEAUTY, MON_DATA_CUTE, MON_DATA_EXP,
  MON_DATA_HP_EV, MON_DATA_ATK_EV, MON_DATA_DEF_EV, MON_DATA_SPEED_EV, MON_DATA_SPATK_EV,
  MON_DATA_SPDEF_EV, MON_DATA_FRIENDSHIP, MON_DATA_SMART, MON_DATA_POKERUS,
  MON_DATA_MET_LOCATION, MON_DATA_MET_LEVEL, MON_DATA_MET_GAME, MON_DATA_POKEBALL,
  MON_DATA_HP_IV, MON_DATA_ATK_IV, MON_DATA_DEF_IV, MON_DATA_SPEED_IV, MON_DATA_SPATK_IV,
  MON_DATA_SPDEF_IV, MON_DATA_IS_EGG, MON_DATA_ABILITY_NUM, MON_DATA_TOUGH, MON_DATA_SHEEN,
  MON_DATA_OT_GENDER, MON_DATA_COOL_RIBBON, MON_DATA_BEAUTY_RIBBON, MON_DATA_CUTE_RIBBON,
  MON_DATA_SMART_RIBBON, MON_DATA_TOUGH_RIBBON, MON_DATA_STATUS, MON_DATA_LEVEL, MON_DATA_HP,
  MON_DATA_MAX_HP, MON_DATA_ATK, MON_DATA_DEF, MON_DATA_SPEED, MON_DATA_SPATK,
  MON_DATA_SPDEF, MON_DATA_MAIL, MON_DATA_SPECIES_OR_EGG, MON_DATA_IVS,
  MON_DATA_CHAMPION_RIBBON, MON_DATA_WINNING_RIBBON, MON_DATA_VICTORY_RIBBON,
  MON_DATA_ARTIST_RIBBON, MON_DATA_EFFORT_RIBBON, MON_DATA_MARINE_RIBBON,
  MON_DATA_LAND_RIBBON, MON_DATA_SKY_RIBBON, MON_DATA_COUNTRY_RIBBON,
  MON_DATA_NATIONAL_RIBBON, MON_DATA_EARTH_RIBBON, MON_DATA_WORLD_RIBBON,
  MON_DATA_UNUSED_RIBBONS, MON_DATA_MODERN_FATEFUL_ENCOUNTER, MON_DATA_KNOWN_MOVES,
  MON_DATA_RIBBON_COUNT, MON_DATA_RIBBONS, MON_DATA_ATK2, MON_DATA_DEF2, MON_DATA_SPEED2,
  MON_DATA_SPATK2, MON_DATA_SPDEF2,
};

/** 1:1 decomp `PARTY_SIZE` (include/constants/global.h). */
export const PARTY_SIZE = 6;

// Mon-data core CONSOLIDATED into the pokemon.c home (src/pokemon.ts = where struct Pokemon /
// gPlayerParty / GetMonData are defined in the decomp). Import for local use + RE-EXPORT
// for compat: the files that import these symbols from party-storage keep working WITHOUT
// change (struct/createEmptyPokemon/GetMonData/SetMonData/gPlayerParty/gEnemyParty).
import { createEmptyPokemon, GetMonData, SetMonData, gPlayerParty, gEnemyParty,
  GetMonAbility, GetAbilityBySpecies, CalculateMonStats, CreateMon, SetMonMoveSlot, MonRestorePP } from '../../pokemon';
import type { Pokemon } from '../../pokemon';
export { createEmptyPokemon, GetMonData, SetMonData, gPlayerParty, gEnemyParty,
  GetMonAbility, GetAbilityBySpecies, CalculateMonStats, MonRestorePP };
export type { Pokemon };

// MonKnowsMove / GiveMoveToMon: consolidated into the pokemon.c home (src/pokemon.ts).
// Pure re-export (no internal user).
export { MonKnowsMove, GiveMoveToMon } from '../../pokemon';

// CopyMon (= 1:1 decomp pokemon.c:4356, deep copy of the struct + moves/pp arrays): pokemon.c home.
// Re-export for the modules that import it FROM HERE without adding a direct home edge (anti-cycle) —
// e.g. load_save.ts (party backup for the multi frontier battle). party-storage already imports pokemon.
export { CopyMon } from '../../pokemon';

// IsPokemonStorageFull / IsPlayerPartyAndPokemonStorageFull: pokemon.c home. Re-export for
// the BATTLE modules (battle_main) that import them FROM HERE (anti-cycle: no direct home edge).
export { IsPokemonStorageFull, IsPlayerPartyAndPokemonStorageFull } from '../../pokemon';

// ─── TM/HM learnability (1:1 decomp pokemon.c) ──────────────────

// CanSpeciesLearnTMHM / CanMonLearnTMHM (= 1:1 decomp pokemon.c:6232-6258): consolidated
// into the pokemon.c home (src/pokemon.ts; they read sTMHMMoves/getTmhmLearnset/
// speciesNumberToEnum/GetMonData, all already in the home or a leaf). Re-export for compat.
export { CanSpeciesLearnTMHM, CanMonLearnTMHM } from '../../pokemon';

// ─── CalculatePlayerPartyCount (= 1:1 decomp pokemon.c:7011) ─────────────

// CalculatePlayerPartyCount / GetMonsStateToDoubles / CalculateEnemyPartyCount:
// consolidated into the pokemon.c home (src/pokemon.ts; they read gPlayerParty/gEnemyParty/GetMonData,
// all in the home now). Re-export for compat (~12 importers unchanged).
export { CalculatePlayerPartyCount, GetMonsStateToDoubles, CalculateEnemyPartyCount } from '../../pokemon';

// GetBoxMonGender / GetMonGender: consolidated into the pokemon.c home (src/pokemon.ts,
// next to GetGenderFromSpeciesAndPersonality). Rewritten 1:1 in numeric form (without the
// reverseDecompConstant detour). The dev probe __GetMonGender follows the impl in pokemon.ts.

// ─── CheckPartyPokerus (= 1:1 decomp pokemon.c:6101-6127) ────────────────

// GetMonEVCount / CheckPartyPokerus / UpdatePartyPokerusTime: consolidated into the pokemon.c home
// (src/pokemon.ts; they read GetMonData/gPlayerParty from the home). Re-export for compat.
export { GetMonEVCount, CheckPartyPokerus, UpdatePartyPokerusTime } from '../../pokemon';

// AdjustFriendship (+ sFriendshipEventModifiers table): consolidated into the pokemon.c home
// (src/pokemon.ts; gMapHeader is read via globalThis there → home without an import of field/).
// Import-back (internal user l.~933) + re-export.
import { AdjustFriendship } from '../../pokemon';
export { AdjustFriendship };

// SetWildMonHeldItem (= 1:1 decomp pokemon.c): consolidated into the pokemon.c home
// (src/pokemon.ts; reads gEnemyParty/gPlayerParty + gSpeciesInfo + GetMonAbility, already in the
// home; gBattleTypeFlags via globalThis = cycle-safe). PURE re-export (the __SetWildMonHeldItem probe
// follows the impl there).
export { SetWildMonHeldItem } from '../../pokemon';

// MonGainEVs (= 1:1 decomp pokemon.c:5975-6052): consolidated into the pokemon.c home
// (src/pokemon.ts). Reads/writes the mon's EV fields + getSpeciesInfo (already imported there).
// PURE re-export (DEAD function: no caller — see the JSDoc on the pokemon.ts side).
export { MonGainEVs } from '../../pokemon';

// ─── CalculateMonStats (= 1:1 decomp pokemon.c:1932-2017) ─────────────────

// `gNatureStatTable` + `ModifyStatByNature` + `GetNatureFromPersonality` = consolidated
// on the mirror `src/game/pokemon.ts` (single 1:1 source, see the import at the top).

// GetNature / CalculateMonStats (+ helpers _getNatureFromPersonality / _modifyStatByNature):
// consolidated into the pokemon.c home (src/pokemon.ts) — the helpers inlined there
// (GetNatureFromPersonality + ModifyStatByNature, same-file). CalculateMonStats: import-back
// + re-export via the import block at the top (internal user l.~339).

// gPPUpGetMask / CalculatePPWithBonus / SetMonMoveSlot: consolidated into the pokemon.c home
// (src/pokemon.ts; they read gBattleMoves/SetMonData). Pure re-export (no internal user).
export { gPPUpGetMask, CalculatePPWithBonus, SetMonMoveSlot } from '../../pokemon';
// Numeric creation API (pokemon.c home) re-exported for compat: the battle callers
// (trainer-party…) import it FROM HERE instead of from the home directly → no NEW edge to the
// home (party-storage already imports it) → no init reordering (decomp-globals cycle).
export { CreateMon, CreateBoxMon, GiveMonInitialMoveset, GiveBoxMonInitialMoveset } from '../../pokemon';

// ─── Party bridge (called at battle setup/end) ─────────────────────────────

/** Loads a TEST party (devtools/harness) into gPlayerParty (NUMERIC mons,
 *  = createTestMon/CreateMon). Empty slots reset via `createEmptyPokemon`. Called by
 *  `setupPartyForBattle` (test battles). The real OW load = `LoadPlayerParty`
 *  (load_save.ts), which copies gPlayerParty directly (not through this fn). */
export function loadTestPlayerParty(player: Pokemon[]): void {
  // ⚠️ Snapshot BEFORE the reset: `player` may reference gPlayerParty (test
  // battles). Resetting gPlayerParty THEN reading it would empty it → empty party. So we copy
  // first (independent snapshot), then reset + rewrite.
  const n = Math.min(player.length, PARTY_SIZE);
  const snapshot: Pokemon[] = [];
  for (let i = 0; i < n; i++) {
    const c = createEmptyPokemon();
    Object.assign(c, player[i]);
    c.moves = [...player[i].moves];
    c.pp = [...player[i].pp];
    snapshot.push(c);
  }
  for (let i = 0; i < PARTY_SIZE; i++) Object.assign(gPlayerParty[i], createEmptyPokemon());
  for (let i = 0; i < n; i++) Object.assign(gPlayerParty[i], snapshot[i]);
}

/** Fills gEnemyParty from NUMERIC mons (= CreateMon: wild/trainer/scripted).
 *  Called at the start of each battle. Empty slots are reset via `createEmptyPokemon`. */
export function setupEnemyPartyForBattle(enemy: Pokemon[], firstTrainer = true): void {
  // 1:1 decomp CreateNPCTrainerParty: ZeroEnemyPartyMons ONLY for the 1st trainer (firstTrainer),
  // then writes at the offset gEnemyParty[0] (1st trainer) or gEnemyParty[PARTY_SIZE/2] (2nd trainer,
  // TWO_OPPONENTS) → the 2 trainers COEXIST (e.g. Gabby slots 0-2, Ty slots 3-5).
  // 🐛 The old code ALWAYS zero-filled from index 0 → the 2nd call (Ty, firstTrainer=false)
  // ERASED the 1st trainer (Gabby) → gEnemyParty truncated to ONE trainer → the victory check
  // (Cmd_checkteamslost, which sums the WHOLE party) reached 0 by killing the only trainer present
  // = PREMATURE VICTORY (the other on-field mon still alive). See decomp battle_main.c:697-699,1975-1976.
  const offset = firstTrainer ? 0 : Math.floor(PARTY_SIZE / 2);
  if (firstTrainer) {
    for (let i = 0; i < PARTY_SIZE; i++) Object.assign(gEnemyParty[i], createEmptyPokemon());
  }
  for (let i = 0; i < enemy.length && offset + i < PARTY_SIZE; i++) {
    Object.assign(gEnemyParty[offset + i], enemy[i]);
  }
}

/** Sets up gPlayerParty AND gEnemyParty. ⚠️ Pokémon migration (step 5): since
 *  the pivot, `gPlayerParty` is the SOURCE of truth (= the OW player party). REAL
 *  battles (wild/trainer) must therefore NOT replace it: they call
 *  `setupEnemyPartyForBattle` (enemy only) and read gPlayerParty directly. This
 *  function (which REPLACES gPlayerParty) stays for the TEST BATTLES (devtools)
 *  that want an artificial party; ⚠️ it overwrites the current player party
 *  (to be wrapped in a backup/restore on the caller side — see push/popTestPlayerParty). */
export function setupPartyForBattle(player: Pokemon[], enemy: Pokemon[]): void {
  backupOwPartyForTest();      // saves the OW party (this TEST battle will overwrite gPlayerParty)
  loadTestPlayerParty(player);
  setupEnemyPartyForBattle(enemy);
  RefreshPlayerPartyViews();   // block1.playerParty mirrors the test party (no ghost views)
}

// ─── Backup/restore OW party for TEST BATTLES (devtools) — scaffolding ──
// Since the pivot, gPlayerParty is the SOURCE (= OW party). `setupPartyForBattle`
// (test-only) replaces it with an artificial party → would overwrite the OW party.
// We save the OW party at the 1st setup and restore it on return to OW
// (FreeResetData_ReturnToOvOrDoEvolutions). Conditional: a REAL battle
// (setupEnemyPartyForBattle) does NOT back up → restore = no-op (the battle party
// IS the OW party; its post-battle HP/XP persist). 1:1 N/A (the decomp has no
// test battle; gPlayerParty is the only party there).
let sBackupOwParty: Pokemon[] | null = null;

export function backupOwPartyForTest(): void {
  if (sBackupOwParty) return;  // already saved (multi-setup test battle)
  sBackupOwParty = gPlayerParty.map(m => {
    const c = createEmptyPokemon();
    Object.assign(c, m);
    c.moves = [...m.moves];
    c.pp = [...m.pp];
    return c;
  });
}

export function restoreOwPartyAfterTest(): void {
  if (!sBackupOwParty) return;
  for (let i = 0; i < PARTY_SIZE; i++) Object.assign(gPlayerParty[i], sBackupOwParty[i]);
  sBackupOwParty = null;
  RefreshPlayerPartyViews();
}

// ─── NUMERIC factory of test Pokémon (HARNESS/TEST — exempt from 1:1) ────────
// Replaces the former `createPokemonInstance` (2nd string model removed): builds a
// NUMERIC `Pokemon` via the real `CreateMon` (pokemon.c home) + applies the test
// overrides via SetMonData. Used by boot-mode (?debug) and the battle devtools
// (battle-devtools / battle-decomp-loop). NOT 1:1 — it is test scaffolding; the REAL
// game creates its mons via CreateMon directly (givemon/wild/trainer/starter).

/** Stat spread (Smogon notation) accepted by the test IV/EV overrides. */
export interface TestStatSpread {
  hp: number; atk: number; def: number; spa: number; spd: number; spe: number;
}

/** Builds a numeric test Pokémon. `opts.moves` = runtime ids ("pound") OR
 *  decomp enums ("MOVE_SURF"). `opts.heldItem` = runtime id ("miracleseed") OR enum.
 *  `opts.personality` sets the PID (otherwise Random32). */
export function createTestMon(speciesEnum: string, level: number, opts?: {
  moves?: string[]; nickname?: string; ivs?: TestStatSpread; evs?: TestStatSpread;
  heldItem?: string; personality?: number;
}): Pokemon {
  const species = (resolveDecompConstant(speciesEnum) as number | undefined) ?? 0;
  const mon = createEmptyPokemon();
  const hasFixedPid = typeof opts?.personality === 'number';
  // CreateMon(mon, species, level, fixedIV=USE_RANDOM_IVS(32), hasFixedPersonality,
  // fixedPersonality, otIdType=OT_ID_PLAYER_ID(0), fixedOtId=0).
  CreateMon(mon, species, level, 32, hasFixedPid, hasFixedPid ? (opts!.personality! >>> 0) : 0, 0, 0);
  if (opts?.ivs) {
    SetMonData(mon, MON_DATA_HP_IV, opts.ivs.hp & 0x1F);
    SetMonData(mon, MON_DATA_ATK_IV, opts.ivs.atk & 0x1F);
    SetMonData(mon, MON_DATA_DEF_IV, opts.ivs.def & 0x1F);
    SetMonData(mon, MON_DATA_SPEED_IV, opts.ivs.spe & 0x1F);
    SetMonData(mon, MON_DATA_SPATK_IV, opts.ivs.spa & 0x1F);
    SetMonData(mon, MON_DATA_SPDEF_IV, opts.ivs.spd & 0x1F);
  }
  if (opts?.evs) {
    SetMonData(mon, MON_DATA_HP_EV, opts.evs.hp & 0xFF);
    SetMonData(mon, MON_DATA_ATK_EV, opts.evs.atk & 0xFF);
    SetMonData(mon, MON_DATA_DEF_EV, opts.evs.def & 0xFF);
    SetMonData(mon, MON_DATA_SPEED_EV, opts.evs.spe & 0xFF);
    SetMonData(mon, MON_DATA_SPATK_EV, opts.evs.spa & 0xFF);
    SetMonData(mon, MON_DATA_SPDEF_EV, opts.evs.spd & 0xFF);
  }
  if (opts?.moves) {
    // Moveset imposed: fills slot by slot; empties the unspecified slots (= moveset
    // EXACT, like the former createPokemonInstance which did moveIds.slice(0,4)).
    for (let i = 0; i < 4; i++) {
      const raw = opts.moves[i];
      if (raw === undefined) { SetMonMoveSlot(mon, 0, i); continue; }
      const enumKey = raw.startsWith('MOVE_') ? raw : moveDexIdToEnum(raw);
      const moveId = (resolveDecompConstant(enumKey) as number | undefined) ?? 0;
      SetMonMoveSlot(mon, moveId, i);
    }
  }
  if (opts?.heldItem) {
    const itemEnum = opts.heldItem.startsWith('ITEM_') ? opts.heldItem
      : 'ITEM_' + opts.heldItem.toUpperCase().replace(/-/g, '_');
    SetMonData(mon, MON_DATA_HELD_ITEM, (resolveDecompConstant(itemEnum) as number | undefined) ?? 0);
  }
  if (opts?.nickname) SetMonData(mon, MON_DATA_NICKNAME, opts.nickname);
  // IVs/EVs changed after CreateMon (which computed with random values) → recalc.
  if (opts?.ivs || opts?.evs) CalculateMonStats(mon);
  return mon;
}

// ─── Pokémon migration (step B): gPlayerParty = SOURCE, block1.playerParty = views ──

/** Rebuilds `gSaveBlock1Ptr.playerParty` = COMPACT array (POPULATED slots only)
 *  of NUMERIC Pokemon — DIRECT refs to the slots of `gPlayerParty` (the source of truth).
 *  `.length` = party count. Called after each STRUCTURAL mutation of gPlayerParty
 *  (GiveMonToPlayer, LoadPlayerParty).
 *  ⚙️ Former PokemonInstance view overlay (Proxy makePokemonInstanceView) COLLAPSED (2026-07-02):
 *  readers read numeric data via GetMonData / the flat fields (species/hp/status num). */
export function RefreshPlayerPartyViews(): void {
  const party: Pokemon[] = [];
  for (let i = 0; i < PARTY_SIZE; i++) {
    if (gPlayerParty[i].species !== 0) party.push(gPlayerParty[i]);
  }
  gSaveBlock1Ptr.playerParty = party;
  gSaveBlock1Ptr.playerPartyCount = party.length;
}

/** 1:1 decomp `u8 MON_GIVEN_TO_PARTY/PC/CANT_GIVE` (include/pokemon.h). Co-located
 *  with gPlayerParty + GetMonData/SetMonData (= storage-side fragment of pokemon.c);
 *  `pokemon.ts` re-exports them for the existing OW call-sites. */
export const MON_GIVEN_TO_PARTY = 0;
export const MON_GIVEN_TO_PC = 1;
export const MON_CANT_GIVE = 2;

/** 1:1 decomp `u8 GiveMonToPlayer(struct Pokemon *mon)` (pokemon.c:4412) :
 *    SetMonData(mon, MON_DATA_OT_NAME, gSaveBlock2Ptr->playerName);
 *    SetMonData(mon, MON_DATA_OT_GENDER, &gSaveBlock2Ptr->playerGender);
 *    SetMonData(mon, MON_DATA_OT_ID, gSaveBlock2Ptr->playerTrainerId);
 *    for (i = 0; i < PARTY_SIZE; i++)
 *        if (GetMonData(&gPlayerParty[i], MON_DATA_SPECIES) == SPECIES_NONE) break;
 *    if (i >= PARTY_SIZE) return CopyMonToPC(mon);
 *    CopyMon(&gPlayerParty[i], mon, sizeof(*mon));
 *    gPlayerPartyCount = i + 1;
 *    return MON_GIVEN_TO_PARTY;
 *
 *  Takes a native `struct Pokemon` (P4a follow-up: produced by `CreateMon`, or by the
 *  `pokemonInstanceToPokemon` bridge at the legacy/DEBUG/path-V call-sites). Writes into
 *  `gPlayerParty` (the SOURCE of truth) + refreshes the view facade. */
export function GiveMonToPlayer(mon: Pokemon): number {
  // 1:1 decomp pokemon.c:4416-4418: the given/caught mon takes the player's OT
  // (= player name as is, EMPTY if there is no name; no 'UNDI' fallback).
  SetMonData(mon, MON_DATA_OT_NAME, GetPlayerNameString());
  SetMonData(mon, MON_DATA_OT_GENDER, gSaveBlock2Ptr.playerGender ?? 0);
  SetMonData(mon, MON_DATA_OT_ID, (gSaveBlock2Ptr.playerTrainerId ?? 0) >>> 0);
  // 1:1 decomp: first SPECIES_NONE slot of gPlayerParty.
  let i = 0;
  for (; i < PARTY_SIZE; i++) if (gPlayerParty[i].species === 0 /* SPECIES_NONE */) break;
  if (i >= PARTY_SIZE) return CopyMonToPC(mon);
  Object.assign(gPlayerParty[i], mon);  // 1:1 CopyMon(&gPlayerParty[i], mon, sizeof(*mon))
  // 1:1 decomp: gPlayerPartyCount = i + 1 (our count = playerPartyCount, set
  // by RefreshPlayerPartyViews = views.length, == i+1 for a compact party).
  RefreshPlayerPartyViews();
  return MON_GIVEN_TO_PARTY;
}

/** 1:1 decomp `static u8 CopyMonToPC(struct Pokemon *mon)` (pokemon.c:4434-4465):
 *  ```c
 *  SetPCBoxToSendMon(VarGet(VAR_PC_BOX_TO_SEND_MON));
 *  boxNo = StorageGetCurrentBox();
 *  do { for (boxPos…) if (boxes[boxNo][boxPos].species == NONE) {
 *      MonRestorePP(mon); CopyMon(checkingMon, &mon->box, …);
 *      gSpecialVar_MonBoxId/Pos = …;
 *      if (GetPCBoxToSendMon() != boxNo) FlagClear(FLAG_SHOWN_BOX_WAS_FULL_MESSAGE);
 *      VarSet(VAR_PC_BOX_TO_SEND_MON, boxNo); return MON_GIVEN_TO_PC; }
 *    boxNo = (boxNo+1) % TOTAL_BOXES_COUNT; } while (boxNo != StorageGetCurrentBox());
 *  return MON_CANT_GIVE;
 *  ```
 *  Stores the mon in the 1st free PC slot (from the current box, wrapping around).
 *  DEBT R3 SETTLED: party full → mon goes to the PC (instead of being lost). Model
 *  adaptations: box slot = PokemonInstance → conversion via pokemonToPokemonInstance;
 *  storage via the `__getPokemonStorage` hook (cycle-safe: avoid importing the heavy save.ts
 *  into party-storage). MonRestorePP (PP to max) = 1:1 ✅. gSpecialVar_MonBoxId/Pos
 *  (number for the "sent to Box X" message) = deferred refinement. */
export function CopyMonToPC(mon: Pokemon): number {
  const getStorage = (globalThis as { __getPokemonStorage?: () => PokemonStorage }).__getPokemonStorage;
  const storage = getStorage?.();
  if (!storage) {
    console.warn('[CopyMonToPC] PC storage not ready → CANT_GIVE');
    return MON_CANT_GIVE;
  }
  SetPCBoxToSendMon(VarGet('VAR_PC_BOX_TO_SEND_MON'));
  const startBox = storage.currentBox;  // 1:1 StorageGetCurrentBox()
  let boxNo = startBox;
  do {
    for (let boxPos = 0; boxPos < IN_BOX_COUNT; boxPos++) {
      const slot = storage.boxes[boxNo]?.[boxPos];
      if (!slot || !slot.species) {  // 1:1: GetBoxMonData(SPECIES) == SPECIES_NONE (numeric)
        MonRestorePP(mon);  // 1:1 decomp: PP to max before storing in the PC
        // 1:1 CopyMon: INDEPENDENT copy of the NUMERIC mon into the box slot (the party slot
        // will be reused → we do not share the moves/pp arrays).
        const boxed = createEmptyPokemon();
        Object.assign(boxed, mon);
        boxed.moves = [...mon.moves];
        boxed.pp = [...mon.pp];
        storage.boxes[boxNo][boxPos] = boxed;
        if (GetPCBoxToSendMon() !== boxNo) FlagClear('FLAG_SHOWN_BOX_WAS_FULL_MESSAGE');
        VarSet('VAR_PC_BOX_TO_SEND_MON', boxNo);
        return MON_GIVEN_TO_PC;
      }
    }
    boxNo = (boxNo + 1) % TOTAL_BOXES_COUNT;
  } while (boxNo !== startBox);
  return MON_CANT_GIVE;  // all boxes full
}

// IsOtherTrainer / IsTradedMon: consolidated into the pokemon.c home (src/pokemon.ts,
// next to IsShinyOtIdPersonality). IsTradedMon reads mon.otName/otId directly (flat model).
// The dev probe __IsTradedMon follows the impl in pokemon.ts.

/** 1:1 decomp `SwitchPartyMon` (party_menu.c:3016-3030) on the STORAGE side: swaps the
 *  CONTENTS of the 2 `gPlayerParty` slots (the source) via a temporary buffer. The
 *  facade views point at the slot objects → they reflect the swap
 *  automatically (no refresh needed). */
export function SwitchPartyMonSlots(i: number, j: number): void {
  const tmp = createEmptyPokemon();
  Object.assign(tmp, gPlayerParty[i]);
  Object.assign(gPlayerParty[i], gPlayerParty[j]);
  Object.assign(gPlayerParty[j], tmp);
}

/** 1:1 decomp `OpponentHandleGetMonData` + `BattleIntroDrawTrainersOrMonsSprites`
 *  fields setup (battle_controller_opponent.c:543-616 + battle_main.c:2742-2790).
 *
 *  Fills a `gBattleMons[battlerId]` slot from a Pokemon party slot. It is
 *  the simplified equivalent of the REQUEST_ALL_BATTLE + post-process decomp :
 *    1. Copies all the flat fields (species/hp/maxHP/stats/IVs/moves/pp/etc.)
 *    2. Sets types[0]/types[1] from gSpeciesInfo (= battle_main.c:2766-2767)
 *    3. Sets ability via GetAbilityBySpecies (= battle_main.c:2768)
 *    4. Resets statStages[i] = 6 (= base stage, battle_main.c:2771-2772)
 *    5. Resets status2 = 0 (= battle_main.c:2773)
 *
 *  Source `partySource = 'player' | 'enemy'` picks gPlayerParty vs gEnemyParty.
 *  Source `partyIdx` = index in the party (= 0..5).
 *
 *  Note: this helper is called at the start of each battle AND at each switch-in.
 *  For mid-battle switch-ins, the decomp uses async controllers; we
 *  do it synchronously here (= functional 1:1 simplification). */
export function fillBattleMonFromParty(
  battlerId: number,
  partySource: 'player' | 'enemy',
  partyIdx: number,
): void {
  // AUDIT BUG FIX: direct import from state.ts (= same instance as the bytecode
  // runtime). Before: lazy via globalThis.__battleState.gBattleMons wrote
  // into an ESM instance different from the runtime → battle mons setup invisible
  // to the opcodes. Now: static import = same singleton instance.
  const mons = _gBattleMonsRuntime;
  if (!mons) {
    console.warn('[party-storage] gBattleMons not exposed yet — call fillBattleMonFromParty after state.ts init');
    return;
  }
  if (battlerId < 0 || battlerId >= mons.length) return;

  const party = partySource === 'player' ? gPlayerParty : gEnemyParty;
  if (partyIdx < 0 || partyIdx >= party.length) return;
  const src = party[partyIdx];
  const dst = mons[battlerId];

  // 1:1 decomp REQUEST_ALL_BATTLE field copy.
  dst.species = src.species;
  dst.item = src.heldItem;
  for (let i = 0; i < 4; i++) {
    dst.moves[i] = src.moves[i];
    dst.pp[i] = src.pp[i];
  }
  dst.ppBonuses = src.ppBonuses;
  dst.friendship = src.friendship;
  dst.experience = src.experience;
  dst.hpIV = src.hpIV;
  dst.attackIV = src.attackIV;
  dst.defenseIV = src.defenseIV;
  dst.speedIV = src.speedIV;
  dst.spAttackIV = src.spAttackIV;
  dst.spDefenseIV = src.spDefenseIV;
  dst.personality = src.personality;
  dst.status1 = src.status;
  dst.level = src.level;
  dst.hp = src.hp;
  dst.maxHP = src.maxHP;
  dst.attack = src.attack;
  dst.defense = src.defense;
  dst.speed = src.speed;
  dst.spAttack = src.spAttack;
  dst.spDefense = src.spDefense;
  dst.isEgg = src.isEgg !== 0;
  dst.abilityNum = src.abilityNum;
  dst.otId = src.otId;
  dst.nickname = src.nickname;
  dst.otName = src.otName;

  // 1:1 decomp battle_main.c:2766-2773 post-DataTransfer processing.
  const speciesEnum = reverseDecompConstant(src.species, 'SPECIES_');
  if (speciesEnum) {
    const info = getSpeciesInfo(speciesEnum);
    if (info?.types) {
      const t1 = resolveDecompConstant(info.types[0] ?? '');
      const t2 = resolveDecompConstant(info.types[1] ?? info.types[0] ?? '');
      dst.type1 = typeof t1 === 'number' ? t1 : 0;
      dst.type2 = typeof t2 === 'number' ? t2 : 0;
    }
  }
  dst.ability = GetAbilityBySpecies(src.species, src.abilityNum);

  // Reset stat stages to 6 (neutral). 1:1 decomp NUM_BATTLE_STATS = 8 (HP, ATK, DEF,
  // SPEED, SPATK, SPDEF, ACC, EVASION) → 8 slots (STAT_EVASION=7 included, otherwise NaN).
  for (let i = 0; i < dst.statStages.length; i++) {
    dst.statStages[i] = 6;
  }
  dst.status2 = 0;
}

/** Sets up the battle from the player party + the enemy mon. Called once
 *  at the start of the battle. Fills gBattleMons[0] (player active) and gBattleMons[1]
 *  (enemy active). Sets gBattleStruct.battlerPartyIndexes[0/1] = 0.
 *
 *  To wire the bytecode, this helper must be called AFTER setupPartyForBattle. */
export function fillActiveBattleMonsForBattleStart(): void {
  fillBattleMonFromParty(0, 'player', 0);
  fillBattleMonFromParty(1, 'enemy', 0);
}

interface BattleMonLike {
  species: number; item: number;
  moves: number[]; pp: number[];
  ppBonuses: number; friendship: number; experience: number;
  hpIV: number; attackIV: number; defenseIV: number;
  speedIV: number; spAttackIV: number; spDefenseIV: number;
  personality: number; status1: number; level: number;
  hp: number; maxHP: number;
  attack: number; defense: number; speed: number;
  spAttack: number; spDefense: number;
  isEgg: boolean; abilityNum: number; otId: number;
  nickname: string; otName: string;
  type1: number; type2: number;
  ability: number;
  statStages: number[];
  status2: number;
}

// ─── GetAbilityBySpecies (= 1:1 decomp pokemon.c) ─────────────────────────

// GetAbilityBySpecies / GetMonAbility: consolidated into the pokemon.c home (src/pokemon.ts).
// Import-back (internal users l.~480/960) + re-export = via the import block at the top of the file.

// ─── EmitSetMonData persistence bridge (Phase 1.4 wire) ────────────────────

import {
  gActiveBattler, gBattlerPartyIndexes,
} from './state';
import { GET_BATTLER_SIDE } from './constants';

// REQUEST_* constants (battle_controllers.h) — 1:1 decomp.
const REQUEST_HELDITEM_BATTLE_PSC   = 2;
const REQUEST_MOVES_PP_BATTLE_PSC   = 3;
const REQUEST_MOVE1_BATTLE_PSC      = 4;
// REQUEST_MOVE2..4 = 5..7
const REQUEST_PP_DATA_BATTLE_PSC    = 8;
const REQUEST_PPMOVE1_BATTLE_PSC    = 9;
// REQUEST_PPMOVE2..4 = 10..12
const REQUEST_OTID_BATTLE_PSC       = 17;
const REQUEST_EXP_BATTLE_PSC        = 18;
const REQUEST_HP_EV_BATTLE_PSC      = 19;
const REQUEST_ATK_EV_BATTLE_PSC     = 20;
const REQUEST_DEF_EV_BATTLE_PSC     = 21;
const REQUEST_SPEED_EV_BATTLE_PSC   = 22;
const REQUEST_SPATK_EV_BATTLE_PSC   = 23;
const REQUEST_SPDEF_EV_BATTLE_PSC   = 24;
const REQUEST_FRIENDSHIP_BATTLE_PSC = 25;
const REQUEST_POKERUS_BATTLE_PSC    = 26;
const REQUEST_STATUS_BATTLE_PSC     = 40;
const REQUEST_LEVEL_BATTLE_PSC      = 41;
const REQUEST_HP_BATTLE_PSC         = 42;
const REQUEST_MAX_HP_BATTLE_PSC     = 43;

/** Syncs gActiveBattler's data to the party-side Pokemon via SetMonData.
 *  1:1 decomp: the caller (= Cmd_*) has already written gBattleMons[gActiveBattler].X;
 *  this emit persists it to the party side for the save block.
 *
 *  This fn is called by BtlController_EmitSetMonData via the globalThis bridge
 *  (= avoids circular deps). */
// 1:1 decomp SetPlayerMonData (battle_controller_player.c:1949): applies ONE SetMonData
// request to ONE given mon. Extracted to allow iteration over several mons (Heal Bell).
function _applySetMonData(mon: Parameters<typeof SetMonData>[0], requestId: number, data: unknown, active: number): void {
  // Decode data: can be a direct number, or a Uint8Array/array.
  const value = typeof data === 'number' ? data : 0;

  switch (requestId) {
    // PP per move slot (PPMOVE1..4 = 9..12).
    case REQUEST_PPMOVE1_BATTLE_PSC:
      SetMonData(mon, MON_DATA_PP1, value); return;
    case REQUEST_PPMOVE1_BATTLE_PSC + 1:
      SetMonData(mon, MON_DATA_PP2, value); return;
    case REQUEST_PPMOVE1_BATTLE_PSC + 2:
      SetMonData(mon, MON_DATA_PP3, value); return;
    case REQUEST_PPMOVE1_BATTLE_PSC + 3:
      SetMonData(mon, MON_DATA_PP4, value); return;
    case REQUEST_HP_BATTLE_PSC:
      SetMonData(mon, MON_DATA_HP, value); return;
    case REQUEST_MAX_HP_BATTLE_PSC:
      SetMonData(mon, MON_DATA_MAX_HP, value); return;
    case REQUEST_STATUS_BATTLE_PSC:
      SetMonData(mon, MON_DATA_STATUS, value); return;
    case REQUEST_HELDITEM_BATTLE_PSC:
      SetMonData(mon, MON_DATA_HELD_ITEM, value); return;
    case REQUEST_LEVEL_BATTLE_PSC:
      SetMonData(mon, MON_DATA_LEVEL, value); return;
    case REQUEST_EXP_BATTLE_PSC:
      SetMonData(mon, MON_DATA_EXP, value); return;
    case REQUEST_HP_EV_BATTLE_PSC:
      SetMonData(mon, MON_DATA_HP_EV, value); return;
    case REQUEST_ATK_EV_BATTLE_PSC:
      SetMonData(mon, MON_DATA_ATK_EV, value); return;
    case REQUEST_DEF_EV_BATTLE_PSC:
      SetMonData(mon, MON_DATA_DEF_EV, value); return;
    case REQUEST_SPEED_EV_BATTLE_PSC:
      SetMonData(mon, MON_DATA_SPEED_EV, value); return;
    case REQUEST_SPATK_EV_BATTLE_PSC:
      SetMonData(mon, MON_DATA_SPATK_EV, value); return;
    case REQUEST_SPDEF_EV_BATTLE_PSC:
      SetMonData(mon, MON_DATA_SPDEF_EV, value); return;
    case REQUEST_FRIENDSHIP_BATTLE_PSC:
      SetMonData(mon, MON_DATA_FRIENDSHIP, value); return;
    case REQUEST_POKERUS_BATTLE_PSC:
      SetMonData(mon, MON_DATA_POKERUS, value); return;
    case REQUEST_OTID_BATTLE_PSC:
      SetMonData(mon, MON_DATA_OT_ID, value); return;
    case REQUEST_MOVE1_BATTLE_PSC:
      SetMonData(mon, MON_DATA_MOVE1, value); return;
    case REQUEST_MOVE1_BATTLE_PSC + 1:
      SetMonData(mon, MON_DATA_MOVE2, value); return;
    case REQUEST_MOVE1_BATTLE_PSC + 2:
      SetMonData(mon, MON_DATA_MOVE3, value); return;
    case REQUEST_MOVE1_BATTLE_PSC + 3:
      SetMonData(mon, MON_DATA_MOVE4, value); return;
    case REQUEST_MOVES_PP_BATTLE_PSC:
    case REQUEST_PP_DATA_BATTLE_PSC:
      // Sync all 4 moves+pp from the battle mons (already written).
      if (_gBattleMonsRuntime[active]) {
        const bm = _gBattleMonsRuntime[active];
        for (let i = 0; i < 4; i++) {
          SetMonData(mon, MON_DATA_MOVE1 + i, bm.moves[i]);
          SetMonData(mon, MON_DATA_PP1 + i, bm.pp[i]);
        }
        SetMonData(mon, MON_DATA_PP_BONUSES, bm.ppBonuses);
      }
      return;
    default:
      // Other requests (cool, charm, etc.) — deferred Phase 1.4+.
      return;
  }
}

/** 1:1 decomp `SetPlayerMonData(monId)` / `SetOpponentMonData(monId)`
 *  (battle_controller_player.c:116): the handler deserializes `gBattleBufferA[active]` =
 *  `[SETMONDATA, requestId, monToCheck, bytes, ...dataLE]` then `SetMonData(&party[monId],
 *  requestId, &bufferA[4])`. Here: rebuilds the LE integer from bufferA[4..4+bytes] and
 *  applies it to the mon `monId` of the party on the active battler's side (via `_applySetMonData`).
 *  Replaces the old `__batPSetMonByActive` side-channel: the data now goes through the
 *  bufferA round-trip like the decomp (1:1), the apply is no longer short-circuited in the Emit.
 *  `bufferA` is PASSED as an arg (= no import of gBattleBufferA here → no cycle). */
export function SetBattleMonDataFromBuffer(monId: number, bufferA: ArrayLike<number>, active: number): void {
  const requestId = bufferA[1];
  const bytes = bufferA[3];
  let value = 0;
  for (let i = 0; i < bytes; i++) value |= (bufferA[4 + i] & 0xFF) << (8 * i);
  value = value >>> 0;  // unsigned integer (status1 = 4 bytes, a high bit may be set)
  const side = GET_BATTLER_SIDE(active);
  const party = side === 0 ? gPlayerParty : gEnemyParty;
  if (monId < 0 || monId >= 6) return;
  const mon = party[monId];
  if (mon) _applySetMonData(mon, requestId, value, active);
}

// (__gPlayerParty/__gEnemyParty are now exposed from the pokemon.ts home — avoids any
//  top-level access to gPlayerParty here, so zero TDZ on the import from pokemon.ts.)
// Deterministic probe: GiveMonToPlayer (party full → CopyMonToPC). No effect on the game.
(globalThis as Record<string, unknown>).__GiveMonToPlayer = GiveMonToPlayer;
// Deterministic probe: AdjustFriendship (LEAGUE_BATTLE gate). No effect on the game.
(globalThis as Record<string, unknown>).__AdjustFriendship = AdjustFriendship;

