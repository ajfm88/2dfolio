/**
 * script-pokemon-util.ts — 1:1 port subset of `src/script_pokemon_util.c`.
 *
 * Source of truth (1:1 decomp):
 *   - `refs/pokeemeraude/src/script_pokemon_util.c`
 *
 * Subset ported: party-scan helpers used by the specials registry. The
 * rest of the decomp file (= ScriptGivePokemon, CreateScriptedWildMon, etc.)
 * already lives scattered across other modules (= script-opcodes-mon.ts /
 * battle/party-storage.ts); we only re-port what is missing, without duplicating anything.
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import {
  GetMonData, SetMonData, MON_DATA_HELD_ITEM, MON_DATA_SPECIES_OR_EGG, MON_DATA_IS_EGG,
  GiveMonToPlayer, MON_GIVEN_TO_PARTY, MON_GIVEN_TO_PC,
  SetMonMoveSlot, gPlayerParty, CalculatePlayerPartyCount,
} from './engine/battle/party-storage';
import type { Pokemon } from './engine/battle/party-storage';
// NUMERIC 1:1 CreateMon (home pokemon.c) — replaces the legacy convenience
// engine/pokemon/pokemon:CreateMon(speciesEnum, opts). createEmptyPokemon = the target struct.
// CopyMon = 1:1 memcpy(dest, src) (deep: moves/pp independent).
import { CreateMon, createEmptyPokemon, CopyMon } from './pokemon';
import { MAX_FRONTIER_PARTY_SIZE } from './engine/save/save-blocks';
import { resolveDecompConstant } from '../harness/runtime/decomp-constants';
import { OT_ID_PLAYER_ID } from '../include/constants/pokemon';
import { CreateEgg } from './daycare';
import { GetSetPokedexFlag } from './pokedex';
import { SpeciesToNationalPokedexNum } from './pokemon';
import { FLAG_SET_SEEN, FLAG_SET_CAUGHT } from '../include/pokedex';
import { PARTY_SIZE, MAX_MON_MOVES } from '../include/constants/global';
import { SPECIES_NONE, SPECIES_EGG } from '../include/constants/species';
import {
  MON_DATA_MAX_HP, MON_DATA_HP, MON_DATA_PP_BONUSES, MON_DATA_MOVE1, MON_DATA_PP1, MON_DATA_STATUS,
} from '../include/pokemon';
import { CalculatePPWithBonus } from './pokemon';

/** 1:1 decomp `HealPlayerParty` (script_pokemon_util.c:30-45): for each mon
 *  (< partyCount): HP→maxHP, PP recalculated with ppBonuses, status cleared.
 *  (Moved here from specials-registry `_healPlayerParty` — home 1:1, 2026-07-02.
 *  Documented systemic debt: ppMax via CalculatePPWithBonus = faithful.) */
export function HealPlayerParty(): void {
  const count = CalculatePlayerPartyCount();
  for (let i = 0; i < count; i++) {
    const mon = gPlayerParty[i];
    const maxHP = GetMonData(mon, MON_DATA_MAX_HP) as number;
    SetMonData(mon, MON_DATA_HP, maxHP);
    const ppBonuses = GetMonData(mon, MON_DATA_PP_BONUSES) as number;
    for (let j = 0; j < MAX_MON_MOVES; j++) {
      const pp = CalculatePPWithBonus(GetMonData(mon, MON_DATA_MOVE1 + j) as number, ppBonuses, j);
      SetMonData(mon, MON_DATA_PP1 + j, pp);
    }
    SetMonData(mon, MON_DATA_STATUS, 0);
  }
}

/** 1:1 decomp `CheckPartyMonHasHeldItem(item)` (script_pokemon_util.c:115-126).
 *  ```c
 *  static bool8 CheckPartyMonHasHeldItem(u16 item) {
 *      int i;
 *      for (i = 0; i < PARTY_SIZE; i++) {
 *          u16 species = GetMonData(&gPlayerParty[i], MON_DATA_SPECIES_OR_EGG);
 *          if (species != SPECIES_NONE && species != SPECIES_EGG
 *              && GetMonData(&gPlayerParty[i], MON_DATA_HELD_ITEM) == item)
 *              return TRUE;
 *      }
 *      return FALSE;
 *  }
 *  ```
 *  Scans the party for a living mon (= not none / not egg) holding `item`. */
export function CheckPartyMonHasHeldItem(item: number): boolean {
  const party = gSaveBlock1Ptr.playerParty as unknown as Pokemon[];
  for (let i = 0; i < PARTY_SIZE; i++) {
    if (!party[i]) continue;
    const species = GetMonData(party[i], MON_DATA_SPECIES_OR_EGG) as number;
    if (species !== SPECIES_NONE && species !== SPECIES_EGG
        && GetMonData(party[i], MON_DATA_HELD_ITEM) === item)
      return true;
  }
  return false;
}

/** 1:1 decomp `ScriptGiveMon` (script_pokemon_util.c:61-85):
 *  ```c
 *  CreateMon(&mon, species, level, USE_RANDOM_IVS, FALSE, 0, OT_ID_PLAYER_ID, 0);
 *  SetMonData(&mon, MON_DATA_HELD_ITEM, &item);
 *  sentToPc = GiveMonToPlayer(&mon);
 *  nationalDexNum = SpeciesToNationalPokedexNum(species);
 *  switch (sentToPc) {
 *    case MON_GIVEN_TO_PARTY: case MON_GIVEN_TO_PC:
 *      GetSetPokedexFlag(nationalDexNum, FLAG_SET_SEEN);
 *      GetSetPokedexFlag(nationalDexNum, FLAG_SET_CAUGHT);
 *  }
 *  return sentToPc;  // 0=PARTY, 1=PC, 2=CANT_GIVE
 *  ```
 *  Now 1:1 STRICT: numeric `CreateMon` (flat struct) + separate `SetMonData(HELD_ITEM)`,
 *  exactly as in the decomp. species/item = string → u16 via resolveDecompConstant.
 *  The Pokédex number is derived from `mon.species` (numeric). Includes the Pokédex
 *  SEEN+CAUGHT registration (which the old inline opcode forgot → gifted Pokémon never registered). */
export function ScriptGiveMon(speciesEnum: string, level: number, heldItem?: string): number {
  // 1:1 decomp: CreateMon(&mon, species, level, USE_RANDOM_IVS, FALSE, 0, OT_ID_PLAYER_ID, 0).
  const mon = createEmptyPokemon();
  CreateMon(mon, (resolveDecompConstant(speciesEnum) as number | undefined) ?? 0, level,
    32 /* USE_RANDOM_IVS = MAX_PER_STAT_IVS + 1 */, false, 0, OT_ID_PLAYER_ID, 0);
  // 1:1 decomp: SetMonData(&mon, MON_DATA_HELD_ITEM, &item).
  if (heldItem)
    SetMonData(mon, MON_DATA_HELD_ITEM, (resolveDecompConstant(heldItem) as number | undefined) ?? 0);
  const sentToPc = GiveMonToPlayer(mon);
  const nationalDexNum = SpeciesToNationalPokedexNum(mon.species);
  // 1:1 decomp: do NOT set the flags for MON_CANT_GIVE.
  switch (sentToPc) {
    case MON_GIVEN_TO_PARTY:
    case MON_GIVEN_TO_PC:
      GetSetPokedexFlag(nationalDexNum, FLAG_SET_SEEN);
      GetSetPokedexFlag(nationalDexNum, FLAG_SET_CAUGHT);
      break;
  }
  return sentToPc;
}

/** 1:1 decomp `ScriptGiveEgg(species)` (script_pokemon_util.c:87-97):
 *  ```c
 *  struct Pokemon mon; u8 isEgg;
 *  CreateEgg(&mon, species, TRUE);
 *  isEgg = TRUE;
 *  SetMonData(&mon, MON_DATA_IS_EGG, &isEgg);  // redundant: CreateEgg already set it
 *  return GiveMonToPlayer(&mon);
 *  ```
 *  Gives an egg (lvl 5, isEgg, hatch counter = the species' eggCycles) to the
 *  party — used by the `giveegg` opcode (Day Care egg, Mystery Egg, Wynaut egg
 *  from Mauville City…). Returns sentToPc (0=PARTY, 1=PC, 2=CANT_GIVE). */
export function ScriptGiveEgg(speciesEnum: string): number {
  const mon = CreateEgg(speciesEnum, true);
  // 1:1 decomp: re-set IS_EGG (redundant — CreateEgg already did it).
  SetMonData(mon, MON_DATA_IS_EGG, 1);
  return GiveMonToPlayer(mon);
}

// ─── globalThis bridges for the byte-VM givemon/giveegg opcodes (anti-cycle ESM) ──
// scrcmd.ts CANNOT statically import this module (cycle
// scrcmd→script_pokemon_util→pokemon→…→scrcmd) — hence the former dynamic `import()`.
// But the decomp (scrcmd.c:1692/1698) is SYNCHRONOUS: `gSpecialVar_Result = ScriptGive*();
// return FALSE;` → the `goto_if_eq VAR_RESULT` of the next opcode MUST read the value ALREADY
// set. The async `import()` set VAR_RESULT in a microtask AFTER the synchronous branch
// (lost race → "sent to the PC" vs random party). We expose a synchronous bridge: this
// module is loaded at boot (static import from overworld.ts:67) so the bridges are in
// place well before any interactive givemon (fossils, Metagross, Wynaut egg…).
// Precedent: bridges __AnimateFlash / __IsAnimateFlashActive (scrcmd.ts:752-754).
{
  const g = globalThis as Record<string, unknown>;
  g.__ScriptGiveMon = (speciesEnum: string, level: number, heldItem?: string): number =>
    ScriptGiveMon(speciesEnum, level, heldItem);
  g.__ScriptGiveEgg = (speciesEnum: string): number => ScriptGiveEgg(speciesEnum);
}

/** 1:1 decomp `ScriptSetMonMoveSlot(u8 monIndex, u16 move, u8 slot)`
 *  (script_pokemon_util.c:151-162):
 *  ```c
 *  if (monIndex > PARTY_SIZE)            // shipped ROM (non-BUGFIX)
 *      monIndex = gPlayerPartyCount - 1;
 *  SetMonMoveSlot(&gPlayerParty[monIndex], move, slot);
 *  ```
 *  The out-of-bounds clamp never happens in vanilla (the scripts pass a
 *  monIndex 0-5). Used by the `setmonmove` opcode. */
export function ScriptSetMonMoveSlot(monIndex: number, move: number, slot: number): void {
  if (monIndex > PARTY_SIZE) {
    monIndex = CalculatePlayerPartyCount() - 1;
  }
  SetMonMoveSlot(gPlayerParty[monIndex], move, slot);
}

/** 1:1 decomp `gSelectedOrderFromParty[MAX_FRONTIER_PARTY_SIZE]` (party_menu.c:228,
 *  EWRAM_DATA `= {0}`). Decomp home = party_menu.c; party_menu not yet ported, so we
 *  host the global here (READ by `ReducePlayerPartyToSelectedMons` below, WRITTEN by
 *  `ChooseHalfPartyForBattle` auto-select v1 in specials-registry). 1-based order of the
 *  selected party slots (0 = end of selection). FILE-OPUS: migrate to party_menu.ts. */
export const gSelectedOrderFromParty: number[] = [0, 0, 0, 0];

/**
 * 1:1 decomp `void ReducePlayerPartyToSelectedMons(void)` (script_pokemon_util.c:209-228).
 * Compacts `gPlayerParty` down to just the chosen mons (via `gSelectedOrderFromParty`), in
 * selection order, then recounts the party. Used by the multi battle (Steven): the
 * player chooses ≤ MAX_FRONTIER_PARTY_SIZE mons, and they are brought to the front of the party.
 */
export function ReducePlayerPartyToSelectedMons(): void {
  // 1:1 :211-214: struct Pokemon party[MAX_FRONTIER_PARTY_SIZE]; CpuFill32(0, party, sizeof party).
  const party: Pokemon[] = [];
  for (let i = 0; i < MAX_FRONTIER_PARTY_SIZE; i++) party.push(createEmptyPokemon());

  // 1:1 :216-219: copies the selected Pokémon in order (1-based index).
  for (let i = 0; i < MAX_FRONTIER_PARTY_SIZE; i++) {
    if (gSelectedOrderFromParty[i]) {  // while the order continues (1, 2 or 3 mons chosen?)
      CopyMon(party[i], gPlayerParty[gSelectedOrderFromParty[i] - 1]);  // index 0-based
    }
  }

  // 1:1 :221 CpuFill32(0, gPlayerParty, sizeof gPlayerParty) — zeroes the PARTY_SIZE slots.
  for (let i = 0; i < PARTY_SIZE; i++) Object.assign(gPlayerParty[i], createEmptyPokemon());

  // 1:1 :223-225: rewrites the first MAX_FRONTIER_PARTY_SIZE with the copied order.
  for (let i = 0; i < MAX_FRONTIER_PARTY_SIZE; i++) CopyMon(gPlayerParty[i], party[i]);

  // 1:1 :227 CalculatePlayerPartyCount().
  CalculatePlayerPartyCount();
}
