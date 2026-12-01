import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { getCompletedTradeFlags, inGameTrade, inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from './in_game_trades';
import { loadBattleMoveData } from './battle/battle_move_data';
import { BattleRandomState } from './battle/battle_random_state';
import { nameBytes, partyRecordToPokemon, pokemonToPartyRecord } from './battle/battle_party_codec';
import { createPokemon, getMonsterNames, getSpeciesById } from './battle/data';
import { POKEDEX_ORDER } from './battle/battle_state';
import { currentOverworldRandom, installOverworldRandom } from './overworld/overworld_random';
import { getOwnedList, getSeenList, isOwned, restorePokedex } from './pokedex_state';
import { boxedPokemonToRecord } from './battle/battle_bridge';
import { depositMon, withdrawMon } from './pokemon_transfers';
import { isFieldStatusStarter, isStarterPikachuBoxed } from './pokemon_storage';
import { restorePlayerId, setPlayerName } from './core/player_state';

const trainer = Uint8Array.from([0x5d, ...Array(10).fill(0x50)]);
const mon = (dex: number, level = 10) => createPokemon(dex, level)!;
let originalRandom: ReturnType<typeof currentOverworldRandom>;
beforeAll(async () => { await Promise.all([loadInGameTrades(), loadBattleMoveData()]); });
beforeEach(() => {
  originalRandom = currentOverworldRandom();
  restoreCompletedTradeFlags();
  restorePokedex([25], [25]);
  setPlayerName('YELLOW');
});
afterEach(() => { installOverworldRandom(originalRandom); restorePlayerId(); vi.restoreAllMocks(); });

function pinnedRandom() {
  const div = [4, 10, 16, 252, 78, 1];
  const owner = new BattleRandomState(() => {
    if (!div.length) throw new Error('Unexpected Random draw');
    return div.shift()!;
  });
  owner.hRandomAdd = 0x40;
  owner.hRandomSub = 5;
  owner.carry = 1;
  installOverworldRandom(owner);
  return vi.spyOn(owner, 'random');
}

it('indexes all ten source rows and sets their individual bits, including unused 2, 4 and 6', () => {
  const rows = [
    [11, 118, 0, 'GURIO'], [4, 42, 0, 'MILES'], [125, 114, 2, 'STINGER'],
    [2, 136, 0, 'STICKY'], [21, 21, 2, 'BART'], [30, 46, 0, 'SPIKE'],
    [151, 151, 1, 'MARTY'], [128, 1, 1, 'BUFFY'], [33, 120, 2, 'CEZANNE'], [17, 41, 2, 'RICKY'],
  ] as const;
  for (const [index, [giveSpecies, receiveSpecies, dialogueSet, nickname]] of rows.entries()) {
    restoreCompletedTradeFlags(0x8400);
    const offer = inGameTradeOffer(index);
    expect(offer.row).toEqual({ giveSpecies, receiveSpecies, dialogueSet, nickname });
    expect(offer.text).toBe('WannaTrade');
    const tx = inGameTrade(index, [mon(POKEDEX_ORDER[giveSpecies - 1])], 0);
    expect(tx.next()).toEqual({ done: false, value: { kind: 'ConnectCable' } });
    expect(getCompletedTradeFlags()).toBe(0x8400 | (1 << index));
    expect(inGameTradeOffer(index).text).toBe('AfterTrade');
    expect(inGameTradeOffer((index + 1) % 10).text).toBe('WannaTrade');
  }
  expect(() => inGameTradeOffer(10)).toThrow();
  expect(() => inGameTradeOffer(-1)).toThrow();
});

it('returns the failure text before any Random, flag, dex or party change', () => {
  const draw = pinnedRandom();
  const party = [mon(25), mon(35)];
  const before = structuredClone(party);
  restoreCompletedTradeFlags(1 << 9);
  for (const [index, choice, result] of [[1, 'decline', 'NoTrade'], [1, 'cancel', 'NoTrade'],
    [1, 0, 'WrongMon'], [9, 1, 'AfterTrade']] as const) {
    expect(inGameTrade(index, party, choice).next()).toEqual({ done: true, value: result });
  }
  expect(party).toEqual(before);
  expect([getSeenList(), getOwnedList()]).toEqual([[25], [25]]);
  expect(getCompletedTradeFlags()).toBe(0x200);
  expect(draw).not.toHaveBeenCalled();
});

it('completes all ten indexed transactions with a new last-slot record, one preparation draw and the correct dex bit', () => {
  for (let index = 0; index < 10; index++) {
    restoreCompletedTradeFlags();
    restorePokedex([25], [25]);
    const draw = pinnedRandom();
    const { row } = inGameTradeOffer(index);
    const giveDex = POKEDEX_ORDER[row.giveSpecies - 1];
    const receiveDex = POKEDEX_ORDER[row.receiveSpecies - 1];
    const given = mon(giveDex, 1);
    given.nickname = 'OLD'; given.otName = 'BLUE'; given.otId = 0xbeef;
    const survivor = mon(19, 12), party = [given, survivor];
    const ownedBefore = isOwned(giveDex);
    const tx = inGameTrade(index, party, 0);
    expect(tx.next().value).toEqual({ kind: 'ConnectCable' });
    expect(getCompletedTradeFlags()).toBe(1 << index);
    const movie = tx.next();
    expect(movie.value).toMatchObject({ kind: 'TradeAnimation', given: { species: row.giveSpecies, otId: 0xbeef },
      received: { species: row.receiveSpecies, otName: trainer, otId: 0x44fb } });
    expect(draw.mock.calls).toEqual([[0]]);
    expect(party).toEqual([given, survivor]);
    const next = tx.next();
    expect(next.done).toBe(index !== 9);
    if (index === 9) {
      expect(next.value).toMatchObject({ kind: 'TradeEvolution', candidate: { partyIndex: 1,
        pokemon: { species: { id: 67 }, nickname: 'RICKY' }, targetSpecies: { id: 68 } } });
      expect(tx.next()).toEqual({ done: true, value: 'Thanks' });
    } else expect(next).toEqual({ done: true, value: 'Thanks' });
    expect(party[0]).toBe(survivor);
    expect(party).toHaveLength(2);
    expect(party[1]).not.toBe(given);
    expect(party[1]).toMatchObject({ species: { id: index === 9 ? 68 : receiveDex }, level: 1,
      nickname: row.nickname, otName: 'TRAINER', otId: 0x44fb });
    const record = pokemonToPartyRecord(party[1]);
    expect(record.otName).toEqual(trainer);
    expect(record.nickname).toEqual(nameBytes(row.nickname));
    expect(record.dvs).toEqual([0xa3, 0x54]);
    expect(isOwned(receiveDex)).toBe(true);
    expect(isOwned(giveDex)).toBe(ownedBefore || giveDex === receiveDex);
    draw.mockRestore();
  }
});

it('accepts a one-member trade and rejects starter Pikachu for all ten rows without changing flags, dex or Random', () => {
  for (let index = 0; index < 10; index++) {
    restoreCompletedTradeFlags();
    const draw = pinnedRandom();
    const party = [mon(25)];
    const before = structuredClone(party), dex = [getSeenList(), getOwnedList()];
    expect(inGameTrade(index, party, 0).next()).toEqual({ done: true, value: 'WrongMon' });
    expect(party).toEqual(before);
    expect([getSeenList(), getOwnedList()]).toEqual(dex);
    expect(getCompletedTradeFlags()).toBe(0);
    expect(draw).not.toHaveBeenCalled();
    draw.mockRestore();
    const { row } = inGameTradeOffer(index);
    const lone = [mon(POKEDEX_ORDER[row.giveSpecies - 1])];
    const tx = inGameTrade(index, lone, 0);
    expect(tx.next().value).toEqual({ kind: 'ConnectCable' });
    expect(tx.next().value).toMatchObject({ kind: 'TradeAnimation' });
    if (index === 9) expect(tx.next().value).toMatchObject({ kind: 'TradeEvolution' });
    expect(tx.next()).toEqual({ done: true, value: 'Thanks' });
    expect(lone).toHaveLength(1);
    expect(lone[0].nickname).toBe(row.nickname);
  }
});

it('pins the cartridge trade-evolution species and the table assumption from note 150 §2.3', () => {
  const names = getMonsterNames();
  expect([0x26, 0x27, 0x29, 0x93].map(id => names[id])).toEqual(['KADABRA', 'GRAVELER', 'MACHOKE', 'HAUNTER']);
  expect(Array.from({ length: 10 }, (_, i) => i).filter(i =>
    [0x26, 0x27, 0x29, 0x93].includes(inGameTradeOffer(i).row.receiveSpecies))).toEqual([9]);
  expect(getSpeciesById(67)?.evolutions).toEqual([{ method: 'trade', param: 1, to: 'Machamp' }]);
  const tx = inGameTrade(9, [mon(104, 1)], 0);
  tx.next(); tx.next();
  expect(tx.next().value).toMatchObject({ kind: 'TradeEvolution', candidate: { targetSpecies: { id: 68 } } });
});

it('holds the full party across both host waits, then appends the exact MILES record after slot 2 is removed', () => {
  const draw = pinnedRandom();
  const foreignOT = nameBytes('BLUE');
  foreignOT[9] = 0x80; // CopyData includes the original bytes after the displayed name's terminator.
  const given = partyRecordToPokemon({ ...pokemonToPartyRecord(mon(35, 47)),
    otName: foreignOT, otId: 0xbeef, nickname: nameBytes('STAR') });
  given.currentHp = 0; given.status = 'BRN'; given.exp = 0xabcdef; given.statExp.fill(0xffff);
  const party = [mon(1), mon(19), given, mon(4), mon(25), mon(7)];
  const before = [...party];
  const tx = inGameTrade(1, party, 2);
  expect(inGameTradeOffer(1)).toMatchObject({ giveMonName: 'CLEFAIRY', receiveMonName: 'MR.MIME' });
  expect(tx.next().value).toEqual({ kind: 'ConnectCable' });
  expect(getCompletedTradeFlags()).toBe(2);
  expect(draw).not.toHaveBeenCalled();
  expect(tx.next().value).toEqual({ kind: 'TradeAnimation',
    given: { species: 4, otName: foreignOT, otId: 0xbeef },
    received: { species: 42, otName: trainer, otId: 0x44fb }, linkEnemyTrainerName: trainer });
  expect(draw.mock.calls).toEqual([[0]]);
  expect(party).toEqual(before);
  expect(isOwned(122)).toBe(false);
  expect(inGameTrade(1, party, 'cancel').next()).toEqual({ done: true, value: 'AfterTrade' });
  expect(tx.next()).toEqual({ done: true, value: 'Thanks' });
  expect(tx.next().done).toBe(true);
  expect(draw.mock.calls).toEqual([[0], [0], [1]]);
  expect(party).toHaveLength(6);
  for (const [i, survivor] of before.filter(p => p !== given).entries()) expect(party[i]).toBe(survivor);
  // Speed/Special came from the first DV draw ($54), Attack/Defense from the second ($a3).
  // At L47 with HP DV 6, Mr. Mime's base stats 40/45/65/90/100 give the five words below.
  expect(pokemonToPartyRecord(party[5])).toEqual({ species: 42, hp: 100, boxLevel: 0, status: 0,
    type1: 24, type2: 24, catchRate: 45, moves: [113, 3, 96, 164], otId: 0x44fb, exp: 103823,
    statExp: [0, 0, 0, 0, 0], dvs: [0xa3, 0x54], pp: [30, 10, 40, 10],
    level: 47, maxHp: 100, attack: 56, defense: 68, speed: 94, special: 102,
    otName: trainer, nickname: nameBytes('MILES') });
  expect(party[5].otName).toBe('TRAINER');
  expect([getSeenList(), getOwnedList()]).toEqual([[25, 122], [25, 122]]);
});

it('forces RICKY to evolve at the appended slot only after EvolveMon returns', () => {
  const draw = pinnedRandom();
  const other = mon(67, 50), party = [mon(104, 44), other];
  const tx = inGameTrade(9, party, 0);
  expect(tx.next().value).toEqual({ kind: 'ConnectCable' });
  expect(tx.next().value).toMatchObject({ kind: 'TradeAnimation' });
  expect(tx.next().value).toMatchObject({ kind: 'TradeEvolution',
    candidate: { partyIndex: 1, pokemon: { nickname: 'RICKY', species: { id: 67 } }, targetSpecies: { id: 68 } } });
  expect(party[0]).toBe(other);
  expect(party[1].species.id).toBe(67);
  expect(party[1].maxHp).toBe(129);
  expect([isOwned(67), isOwned(68)]).toEqual([true, false]);
  expect(tx.next()).toEqual({ done: true, value: 'Thanks' });
  expect(party[0].species.id).toBe(67);
  const record = pokemonToPartyRecord(party[1]);
  expect(record).toMatchObject({ species: 0x7e, level: 44, hp: 138, maxHp: 138, attack: 128, defense: 78,
    speed: 57, special: 65, catchRate: 90, nickname: nameBytes('RICKY'), otName: trainer,
    otId: 0x44fb, moves: [67, 43, 116, 69], pp: [20, 30, 30, 20], dvs: [0xa3, 0x54] });
  expect([getSeenList(), getOwnedList()]).toEqual([[25, 67, 68], [25, 67, 68]]);
  expect(draw.mock.calls).toEqual([[0], [0], [1]]);
  const box = depositMon(party[1]);
  expect(boxedPokemonToRecord(box)).toMatchObject({ catchRate: 90, otName: trainer, boxLevel: 44 });
  expect(pokemonToPartyRecord(withdrawMon(box))).toMatchObject({ catchRate: 90, otName: trainer, nickname: nameBytes('RICKY') });
});

it('retains the one-byte NPC OT even when the player literally names themselves TRAINER and the ID collides', () => {
  setPlayerName('TRAINER'); restorePlayerId(0x44fb);
  const p = mon(25); p.otId = 0x44fb; p.otName = 'TRAINER';
  expect(isFieldStatusStarter(p)).toBe(true);
  p.otNameBytes = trainer;
  expect(isFieldStatusStarter(p)).toBe(false);
  expect(isStarterPikachuBoxed(depositMon(p))).toBe(false);
});

it('uses CalcExperience at level one, including its 24-bit medium-slow underflow', () => {
  pinnedRandom();
  const party = [mon(104, 1)];
  const tx = inGameTrade(9, party, 0);
  tx.next(); tx.next();
  expect(tx.next().value).toMatchObject({ kind: 'TradeEvolution' });
  expect(party[0].exp).toBe(0xffffca);
  expect(tx.next().value).toBe('Thanks');
  expect(party[0].exp).toBe(0xffffca);
});

it('keeps the selected record and dex intact if the host loses its Random owner during animation', () => {
  const draw = pinnedRandom();
  const selected = mon(35), party = [selected];
  const tx = inGameTrade(1, party, 0);
  tx.next(); tx.next();
  draw.mockImplementationOnce(() => { throw new Error('a battle owns hRandomAdd / hRandomSub'); });
  expect(() => tx.next()).toThrow('a battle owns');
  expect(party).toHaveLength(1);
  expect(party[0]).toBe(selected);
  expect(isOwned(122)).toBe(false);
  expect(getCompletedTradeFlags()).toBe(2);
});

it('rejects malformed static rows before publishing the table and retries with valid data', async () => {
  const source = await (await fetch('trades.json')).json();
  vi.resetModules();
  const fresh = await import('./in_game_trades');
  const fetchTable = vi.spyOn(globalThis, 'fetch');
  for (const invalid of [source.slice(1), ...[
    { giveSpecies: 0 }, { receiveSpecies: 31 }, { dialogueSet: 3 }, { dialogueSet: '0' },
    { nickname: '' }, { nickname: 'TOO-LONG-NAME' }, { nickname: 'A@B' },
  ].map(change => [{ ...source[0], ...change }, ...source.slice(1)])]) {
    fetchTable.mockResolvedValueOnce(new Response(JSON.stringify(invalid)));
    await expect(fresh.loadInGameTrades()).rejects.toThrow(/TradeMons/);
    expect(() => fresh.inGameTradeOffer(0)).toThrow('not loaded');
  }
  fetchTable.mockResolvedValueOnce(new Response(JSON.stringify(source)));
  await expect(fresh.loadInGameTrades()).resolves.toBeUndefined();
});
