// ItemUseEvoStone and the party menu's .evolutionStoneMenu.
import { getSpecies } from '../battle/data';
import type { BattleState } from '../battle/battle_state';
import type { Program } from '../battle/battle_menu_context';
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
  present(party: BattlePokemon[], slot: number, curItem: number, force: boolean,
    readJoypad: () => void, pressSound: () => void,
    learnMove: (state: BattleState) => Program<{ b: number }>): Generator<void, void>;
  render(): void;
}

/** One flagged mon, as TryEvolvingMon enters Evolution_PartyMonLoop. */
