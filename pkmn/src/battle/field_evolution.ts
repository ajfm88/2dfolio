// Field and in-game trade bridge for TryEvolvingMon's WRAM-owned party walk.
import { A, BattleState } from './battle_state';
import { D } from './battle_end_state';
import { I } from './battle_item_state';
import { encodePartyMon } from './battle_party_codec';
import { worldPartyRecord } from './battle_bridge';
import { installTrainerSpecies } from './battle_trainer_party';
import { INIT } from './battle_init';
import type { BattlePokemon } from './types';
import { markOwned, markSeen } from '../pokedex_state';
import { getTileAnimationState } from '../overworld/tile_animation';

export interface FieldEvolutionEntry {
  readonly slot: number;
  /** wCurItem aliases wCurPartySpecies on each caller. */
  readonly curItem: number;
  readonly force: boolean;
  readonly trading?: boolean;
}

/** Build only the WRAM required by EvolutionAfterBattle and retain the live party references. */
export function fieldEvolutionState(party: BattlePokemon[], seen: readonly number[], owned: readonly number[],
  entry: FieldEvolutionEntry): BattleState {
  if (party.length > 6 || !Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot >= party.length)
    throw new RangeError('field evolution party slot');
  const state = new BattleState();
  installTrainerSpecies(state);
  state.mem[INIT.hTileAnimations] = getTileAnimationState().hTileAnimations;
  state.wIsInBattle = 0;
  state.wLinkState = entry.trading ? 0x32 : 0;
  state.wWhichPokemon = entry.slot;
  state.wCurPartySpecies = entry.curItem;
  state.mem[D.wForceEvolution] = Number(entry.force);
  state.mem[D.wPartyCount] = party.length;
  party.forEach((mon, slot) => {
    const record = worldPartyRecord(mon);
    encodePartyMon(state, slot, record);
    state.mem[D.wPartySpecies + slot] = record.species;
    state.partyMons[slot] = mon;
  });
  state.mem[D.wPartySpecies + party.length] = 0xff;
  for (const dex of seen) setDexBit(state, A.wPokedexSeen, dex);
  for (const dex of owned) setDexBit(state, I.wPokedexOwned, dex);
  return state;
}

/** The program's WRAM flags are authoritative; copy them back once after it returns. */
export function writeFieldEvolutionPokedex(state: BattleState): void {
  for (let dex = 1; dex <= 151; dex++) {
    if (getDexBit(state, A.wPokedexSeen, dex)) markSeen(dex);
    if (getDexBit(state, I.wPokedexOwned, dex)) markOwned(dex);
  }
}

function setDexBit(state: BattleState, base: number, dex: number): void {
  if (!Number.isInteger(dex) || dex < 1 || dex > 151) throw new RangeError(`Pokédex number ${dex}`);
  const bit = dex - 1;
  state.mem[base + (bit >> 3)] |= 1 << (bit & 7);
}

function getDexBit(state: BattleState, base: number, dex: number): boolean {
  const bit = dex - 1;
  return (state.mem[base + (bit >> 3)] & (1 << (bit & 7))) !== 0;
}
