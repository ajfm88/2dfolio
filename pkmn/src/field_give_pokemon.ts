// pret engine/events/give_pokemon.asm (_GivePokemon, SetPokedexOwnedFlag), home/give.asm:18-26 (GivePokemon).
// The one field entry point for every gift (the Magikarp salesman first). It is a step program, like inGameTrade:
// the caller's script host prints each text step, asks the nickname question and feeds the answer back; the
// generator stages the cartridge's RAM, writes the world party / current box / Pokedex, and returns the carry.
import type { TextBindings } from './text/text_runner';
import { getTextProgramData } from './text/program_data';
import { A, BattleState, PARTY_LENGTH, POKEDEX_ORDER } from './battle/battle_state';
import {
  addFieldPartyMon, sendNewMonToBoxAfterName, sendNewMonToBoxBeforeName, storeAskedName,
} from './battle/battle_add_mon';
import { I } from './battle/battle_item_state';
import { boxedPokemonToRecord, decodeBoxMon, encodeBoxMon } from './battle/battle_bridge';
import { boxRecordToPokemon } from './battle/battle_live';
import { getMoveRecord } from './battle/battle_move_data';
import { getMonName, loadEnemyMonData } from './battle/battle_loaders';
import { decodeBattleText, decodePartyMon, nameBytes, partyRecordToPokemon } from './battle/battle_party_codec';
import { installTrainerSpecies } from './battle/battle_trainer_party';
import type { BattlePokemon } from './battle/types';
import { getPlayerId, getPlayerName } from './core/player_state';
import { currentOverworldRandom } from './overworld/overworld_random';
import { markOwned, markSeen } from './pokedex_state';
import type { BoxedPokemon } from './pokemon_storage';

const MONS_PER_BOX = 20;
const NUM_BOXES = 12;
const GIVE_PROGRAMS = ['GotMonText', 'AddedPartyMonDummyText', 'SentToBoxText', 'BoxIsFullText', 'DoYouWantToNicknameText'];

/** The live owners GivePokemon writes. `boxes[currentBox]` is wCurrentBoxNum's box (front insertion). */
export interface GiveWorld {
  party: BattlePokemon[];
  boxes: BoxedPokemon[][];
  currentBox: number;
}
export type GiveStep =
  /** PrintText of a program, in order. */
  | { kind: 'text'; program: string; bindings?: TextBindings }
  /** AskName: DoYouWantToNicknameText, the YES/NO at (14,7), and on YES the naming screen. Answer the typed name, or null. */
  | { kind: 'nickname'; speciesName: string; dex: number }
;
/** What the host sends back into the generator: the nickname answer for a `nickname` step, otherwise nothing. */
export type GiveAnswer = string | null | undefined;
export interface GiveResult {
  /** _GivePokemon's carry: set when the mon was added to the party or a box, clear when the box was full. */
  carry: boolean;
  /** wAddedToParty. Set only on the party path; it also leaves wDoNotWaitForButtonPressAfterDisplayingText set. */
  addedToParty: boolean;
}

/** give_pokemon.asm:21-35: wCurrentBoxNum is zero-based; boxes 10-12 print as '1' then '0'-'2'. */
export function boxNumberString(currentBox: number): string {
  return currentBox < 9 ? String(currentBox + 1) : `1${currentBox - 9}`;
}

function checkWorld(species: number, level: number, world: GiveWorld, state: BattleState): number {
  const dex = POKEDEX_ORDER[species - 1];
  if (!Number.isInteger(species) || !dex) throw new RangeError(`GivePokemon: invalid species ${species}`);
  if (!Number.isInteger(level) || level < 1 || level > 100) throw new RangeError(`GivePokemon: invalid level ${level}`);
  if (world.party.length > PARTY_LENGTH) throw new Error('GivePokemon: party over capacity');
  if (!Number.isInteger(world.currentBox) || world.currentBox < 0 || world.currentBox >= NUM_BOXES ||
      !world.boxes[world.currentBox]) throw new RangeError(`GivePokemon: invalid current box ${world.currentBox}`);
  if (world.boxes[world.currentBox].length > MONS_PER_BOX) throw new Error('GivePokemon: box over capacity');
  const programs = getTextProgramData().programs;
  for (const program of GIVE_PROGRAMS) if (!programs[program]) throw new Error(`GivePokemon: missing text program ${program}`);
  state.species(species); // throws on a species with no header
  return dex;
}

/**
 * GivePokemon(b = species, c = level): wCurPartySpecies / wCurEnemyLevel, wMonDataLocation 0, then _GivePokemon.
 * Party room: owned flag + GotMonText, the dummy text, AddPartyMon (AskName, then random DVs through the page-lifetime
 * Random). Party full, box below 20: LoadEnemyMonData's random DVs and seen flag, owned flag + GotMonText,
 * SendNewMonToBox (AskName), the box number, SentToBoxText. Box full: BoxIsFullText, carry clear.
 */
export function* givePokemon(species: number, level: number, world: GiveWorld): Generator<GiveStep, GiveResult, GiveAnswer> {
  const state = new BattleState();
  installTrainerSpecies(state);
  state.movePP = id => getMoveRecord(id)[5]; // LoadMovePPs' move table
  const dex = checkWorld(species, level, world, state);
  state.wCurPartySpecies = species;
  state.wCurEnemyLevel = level;
  state.wMonDataLocation = 0; // PLAYER_PARTY_DATA, so AddPartyMon lets the player name it
  state.writeBE(A.wPlayerID, getPlayerId());
  state.mem.set(nameBytes(getPlayerName()), A.wPlayerName);
  const random = currentOverworldRandom();
  const header = state.species(species);
  const speciesName = () => { state.wNamedObjectIndex = species; getMonName(state, header); return decodeBattleText(state.mem, A.wNameBuffer); };
  const ask = function* (): Generator<GiveStep, Uint8Array | undefined, GiveAnswer> {
    const typed = yield { kind: 'nickname', speciesName: speciesName(), dex };
    return typeof typed === 'string' && typed.length ? nameBytes(typed) : undefined;
  };
  // SetPokedexOwnedFlag: the owned bit, GetMonName, GotMonText. (The seen bit follows in AddPartyMon / LoadEnemyMonData.)
  const gotMon = function* (): Generator<GiveStep, void, GiveAnswer> {
    markOwned(dex);
    yield { kind: 'text', program: 'GotMonText', bindings: { nameBuffer: speciesName() } };
  };

  if (world.party.length < PARTY_LENGTH) {
    yield* gotMon();
    yield { kind: 'text', program: 'AddedPartyMonDummyText' };
    state.mem[A.wPartyCount] = world.party.length;
    state.mem.set([...world.party.map(p => POKEDEX_ORDER.indexOf(p.species.id) + 1), 0xff], A.wPartySpecies);
    const typed = yield* ask();
    const slot = addFieldPartyMon(state, random, typed);
    world.party.push(partyRecordToPokemon(decodePartyMon(state, slot)));
    return { carry: true, addedToParty: true };
  }

  const box = world.boxes[world.currentBox];
  if (box.length >= MONS_PER_BOX) {
    yield { kind: 'text', program: 'BoxIsFullText' };
    return { carry: false, addedToParty: false };
  }
  state.wEnemyBattleStatus3 = 0;
  state.wEnemyMonSpecies2 = species;
  // LoadEnemyMonData's BattleRandom is Random outside a link battle; CP LINK_STATE_BATTLING supplies its carry in.
  state.random = () => random.random(1);
  loadEnemyMonData(state);
  markSeen(dex);
  yield* gotMon();
  state.mem[I.wBoxCount] = box.length;
  box.forEach((mon, index) => {
    const record = boxedPokemonToRecord(mon);
    encodeBoxMon(state, index, record);
    state.mem[I.wBoxSpecies + index] = record.species;
  });
  state.mem[I.wBoxSpecies + box.length] = 0xff;
  sendNewMonToBoxBeforeName(state);
  storeAskedName(state, I.wBoxMon1Nick, yield* ask());
  sendNewMonToBoxAfterName(state);
  box.unshift(boxRecordToPokemon(decodeBoxMon(state, 0)));
  yield { kind: 'text', program: 'SentToBoxText', bindings: {
    caughtMonNick: decodeBattleText(state.mem, I.wBoxMonNicks), stringBuffer: boxNumberString(world.currentBox) } };
  return { carry: true, addedToParty: false };
}

