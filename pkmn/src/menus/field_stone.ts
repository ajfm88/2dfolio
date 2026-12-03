// ItemUseEvoStone and the party menu's .evolutionStoneMenu.
import { getSpecies } from '../battle/data';
import type { EvolutionCandidate } from '../battle/evolution';
import type { BattlePokemon, PokemonSpecies } from '../battle/types';

export const EVOLUTION_STONES = new Set([
  'MOON_STONE', 'FIRE_STONE', 'THUNDER_STONE', 'WATER_STONE', 'LEAF_STONE',
]);

/** The source walks the old species' entries in order and matches EVOLVE_ITEM's item byte. */
export function stoneEvolution(species: PokemonSpecies, itemId: string): PokemonSpecies | null {
  if (!EVOLUTION_STONES.has(itemId)) return null;
  for (const entry of species.evolutions) {
    // pokemon.json's item param is the stone key (the broad species type calls it numeric).
    if (entry.method !== 'item' || String(entry.param) !== itemId) continue;
    // EVOLVE_ITEM has a level requirement of 1 in Yellow; all real party mons meet it.
    return getSpecies(entry.to);
  }
  return null;
}

export interface FieldEvolutionPort {
  /** The existing presentation and Pokédex writes. Stones force it; Rare Candy allows B. */
  present(candidate: EvolutionCandidate, force?: boolean): Generator<void, void>;
  render(): void;
  playDefaultMusic(): void;
}

/** One flagged mon, as TryEvolvingMon enters Evolution_PartyMonLoop. */
export function stoneCandidate(mon: BattlePokemon, partyIndex: number, itemId: string): EvolutionCandidate | null {
  const targetSpecies = stoneEvolution(mon.species, itemId);
  return targetSpecies && mon.level >= 1 ? { pokemon: mon, partyIndex, targetSpecies } : null;
}
