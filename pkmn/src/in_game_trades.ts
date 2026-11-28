// pret engine/events/in_game_trades.asm. The caller advances the transaction after
// ConnectCableText, InternalClockTradeAnim, and (only for a trade evolution) EvolveMon.
import type { TradeRow } from './rom/extractors/trades';
import { A, BattleState, NAME_LENGTH, PARTY_LENGTH, POKEDEX_ORDER } from './battle/battle_state';
import { addFieldPartyMon } from './battle/battle_add_mon';
import { I } from './battle/battle_item_state';
import { decodePartyMon, nameBytes, originalTrainerBytes, partyRecordToPokemon } from './battle/battle_party_codec';
import { installTrainerSpecies } from './battle/battle_trainer_party';
import { getMonsterNames, getSpecies } from './battle/data';
import { applyEvolution, type EvolutionCandidate } from './battle/evolution';
import type { BattlePokemon } from './battle/types';
import { getPlayerId, getPlayerName } from './core/player_state';
import { currentOverworldRandom } from './overworld/overworld_random';
import { isOwned, markOwned } from './pokedex_state';

let rows: readonly Readonly<TradeRow>[] | undefined;
let completedFlags = 0;

export async function loadInGameTrades(): Promise<void> {
  if (rows) return;
  const response = await fetch('trades.json');
  if (!response.ok) throw new Error(`trades.json: HTTP ${response.status}`);
  const data: unknown = await response.json();
  if (!Array.isArray(data) || data.length !== 10) throw new Error('TradeMons must contain ten rows');
  rows = data.map((row, index) => {
    if (!row || !Number.isInteger(row.giveSpecies) || !POKEDEX_ORDER[row.giveSpecies - 1] ||
        !Number.isInteger(row.receiveSpecies) || !POKEDEX_ORDER[row.receiveSpecies - 1] ||
        !Number.isInteger(row.dialogueSet) || row.dialogueSet < 0 || row.dialogueSet > 2 ||
        typeof row.nickname !== 'string' || !row.nickname.length || row.nickname.length >= NAME_LENGTH ||
        row.nickname.includes('@')) throw new Error(`Invalid TradeMons row ${index}`);
    nameBytes(row.nickname); // All glyphs must be encodable before the trade can be offered.
    return Object.freeze({ giveSpecies: row.giveSpecies, receiveSpecies: row.receiveSpecies,
      dialogueSet: row.dialogueSet, nickname: row.nickname });
  });
}

export function getCompletedTradeFlags(): number { return completedFlags; }
export function restoreCompletedTradeFlags(value?: number): void {
  completedFlags = typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffff ? value : 0;
}

export function inGameTradeOffer(index: number) {
  if (!rows) throw new Error('TradeMons not loaded');
  if (!Number.isInteger(index) || !rows[index]) throw new RangeError(`Invalid trade index ${index}`);
  const row = rows[index];
  const names = getMonsterNames();
  const text = (completedFlags & (1 << index)) ? 'AfterTrade' as const : 'WannaTrade' as const;
  return { row, text, giveMonName: names[row.giveSpecies]!, receiveMonName: names[row.receiveSpecies]! };
}

interface AnimationMon {
  species: number;
  otName: Uint8Array;
  otId: number;
}
type TradeStep =
  | { kind: 'ConnectCable' }
  | { kind: 'TradeAnimation'; given: AnimationMon; received: AnimationMon; linkEnemyTrainerName: Uint8Array }
  | { kind: 'TradeEvolution'; candidate: EvolutionCandidate };
type TradeResult = 'NoTrade' | 'WrongMon' | 'AfterTrade' | 'Thanks';

// dname "<TRAINER>", NAME_LENGTH: a single control byte, then ten @ terminators.
function tradeTrainerName(): Uint8Array {
  const bytes = new Uint8Array(NAME_LENGTH).fill(0x50);
  bytes[0] = 0x5d;
  return bytes;
}

/** InGameTrade_CheckForTradeEvo tests these four internal species before TryEvolvingMon. */
const tradeEvolutionSpecies = [0x26, 0x27, 0x29, 0x93]; // KADABRA, GRAVELER, MACHOKE, HAUNTER

export function* inGameTrade(
  index: number, party: BattlePokemon[], choice: 'decline' | 'cancel' | number,
): Generator<TradeStep, TradeResult> {
  const { row, text } = inGameTradeOffer(index);
  if (text === 'AfterTrade') return text;
  if (choice === 'decline' || choice === 'cancel') return 'NoTrade';
  const selected = party[choice];
  if (!Number.isInteger(choice) || !selected || party.length > PARTY_LENGTH) throw new RangeError('Invalid trade party slot');
  if (selected.species.id !== POKEDEX_ORDER[row.giveSpecies - 1]) return 'WrongMon';

  const level = selected.level;
  completedFlags |= 1 << index;
  yield { kind: 'ConnectCable' };

  const given = { species: row.giveSpecies, otName: originalTrainerBytes(selected), otId: selected.otId };
  // InGameTrade_CopyData copies the two OT-ID bytes. CopyData's AND A clears carry
  // and its DEC C loop preserves it through the following call to Random.
  const random = currentOverworldRandom();
  random.random(0);
  const otId = (random.hRandomAdd << 8) | random.hRandomSub;
  yield { kind: 'TradeAnimation', given,
    received: { species: row.receiveSpecies, otName: tradeTrainerName(), otId }, linkEnemyTrainerName: tradeTrainerName() };

  if (party[choice] !== selected) throw new Error('Trade party slot changed during animation');
  const state = new BattleState();
  installTrainerSpecies(state);
  state.wCurPartySpecies = row.receiveSpecies;
  state.wCurEnemyLevel = level;
  state.wMonDataLocation = 0x80;
  state.writeBE(A.wPlayerID, getPlayerId());
  state.mem.set(nameBytes(getPlayerName()), A.wPlayerName);

  // RemovePokemon shifts the survivor records, OTs and nicknames together. Stage
  // the new party until AddPartyMon and the subsequent identity writes succeed.
  const nextParty = party.slice();
  nextParty.splice(choice, 1);
  state.mem[A.wPartyCount] = nextParty.length;
  state.mem.set([...nextParty.map(p => POKEDEX_ORDER.indexOf(p.species.id) + 1), 0xff], A.wPartySpecies);
  const dex = POKEDEX_ORDER[row.receiveSpecies - 1];
  const bit = dex - 1;
  if (isOwned(dex)) state.mem[I.wPokedexOwned + (bit >> 3)] |= 1 << (bit & 7);
  const slot = addFieldPartyMon(state, random);

  // InGameTrade_CopyDataToReceivedMon writes the final three identity fields to the last slot.
  const record = decodePartyMon(state, slot);
  record.nickname = nameBytes(row.nickname);
  record.otName = tradeTrainerName();
  record.otId = otId;
  const received = partyRecordToPokemon(record);
  nextParty.push(received);
  party.splice(0, party.length, ...nextParty);
  markOwned(dex);

  if (tradeEvolutionSpecies.includes(row.receiveSpecies)) {
    const entry = received.species.evolutions.find(e => e.method === 'trade' && level >= e.param);
    if (entry) {
      const targetSpecies = getSpecies(entry.to);
      if (!targetSpecies) throw new Error(`Missing trade evolution species ${entry.to}`);
      yield { kind: 'TradeEvolution', candidate: { pokemon: received, partyIndex: slot, targetSpecies } };
      // wForceEvolution prevents B from canceling. The four evolved learnsets match
      // their predecessors, so LearnMoveFromLevelUp finds the move already known.
      applyEvolution(received, targetSpecies);
      markOwned(targetSpecies.id);
    }
  }
  return 'Thanks';
}
