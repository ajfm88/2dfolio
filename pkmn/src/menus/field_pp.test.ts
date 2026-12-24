import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), syncJoypadRead: vi.fn() }));
import { createPokemon, getMove, loadBattleData } from '../battle/data';
import { loadBattleMoveData } from '../battle/battle_move_data';
import { worldPartyRecord } from '../battle/battle_bridge';
import { applyFieldPP } from './field_pp';

beforeAll(async () => { await loadBattleData(); await loadBattleMoveData(); });

function mon(entries: [string, number, number][]) {
  const pokemon = createPokemon('RATTATA', 5)!;
  pokemon.moves = entries.map(([id, pp, ups]) => {
    const base = getMove(id)!.pp;
    return { id, pp, maxPp: base + Math.min(7, Math.floor(base / 5)) * ups };
  });
  return pokemon;
}

describe('field ItemUsePPRestore borrowed party bytes', () => {
  it('PP Up changes only the selected move, raises max PP, and adds one capped bonus to current PP', () => {
    const tackle = mon([['TACKLE', 35, 0], ['GROWL', 20, 0]]);
    expect(applyFieldPP('PP_UP', tackle, 0)).toBe(true);
    expect(tackle.moves.map(move => [move.pp, move.maxPp])).toEqual([[42, 42], [20, 40]]);
    expect(worldPartyRecord(tackle).pp).toEqual([0x6a, 0x14, 0, 0]);

    const bide = mon([['BIDE', 8, 0]]);
    expect(applyFieldPP('PP_UP', bide)).toBe(true);
    expect(bide.moves[0]).toMatchObject({ pp: 10, maxPp: 12 });
    expect(worldPartyRecord(bide).pp[0]).toBe(0x4a);
  });

  it('adds one bonus to a move with existing PP Ups and caps a base-40 bonus at seven', () => {
    const boosted = mon([['TACKLE', 20, 2]]);
    expect(applyFieldPP('PP_UP', boosted)).toBe(true);
    expect(boosted.moves[0]).toMatchObject({ pp: 27, maxPp: 56 });
    expect(worldPartyRecord(boosted).pp[0]).toBe(0xdb);

    const capped = mon([['GROWL', 11, 0]]);
    expect(applyFieldPP('PP_UP', capped)).toBe(true);
    expect(capped.moves[0]).toMatchObject({ pp: 18, maxPp: 47 });
  });

  it('refuses a fourth PP Up without changing current or max PP', () => {
    const pokemon = mon([['TACKLE', 56, 3]]);
    expect(applyFieldPP('PP_UP', pokemon)).toBe(false);
    expect(pokemon.moves[0]).toMatchObject({ pp: 56, maxPp: 56 });
    expect(worldPartyRecord(pokemon).pp[0]).toBe(0xf8);
  });

  it('Ether adds ten, caps at max, and keeps the item on no effect', () => {
    const pokemon = mon([['TACKLE', 20, 0]]);
    expect(applyFieldPP('ETHER', pokemon)).toBe(true);
    expect(pokemon.moves[0].pp).toBe(30);
    expect(applyFieldPP('ETHER', pokemon)).toBe(true);
    expect(pokemon.moves[0].pp).toBe(35);
    expect(applyFieldPP('ETHER', pokemon)).toBe(false);
  });

  it('Max Ether fills and preserves the unmasked PP Up no-effect bug', () => {
    const plain = mon([['TACKLE', 20, 0]]);
    expect(applyFieldPP('MAX_ETHER', plain)).toBe(true);
    expect(plain.moves[0].pp).toBe(35);
    expect(applyFieldPP('MAX_ETHER', plain)).toBe(false);
    const boosted = mon([['TACKLE', 42, 1]]);
    expect(applyFieldPP('MAX_ETHER', boosted)).toBe(true);
    expect(boosted.moves[0].pp).toBe(42);
  });

  it('Elixers restore all occupied slots, skip empties, and retain the Max Elixer bug', () => {
    const pokemon = mon([['TACKLE', 20, 0], ['GROWL', 10, 0]]);
    expect(applyFieldPP('ELIXER', pokemon)).toBe(true);
    expect(pokemon.moves.map(move => move.pp)).toEqual([30, 20]);
    expect(applyFieldPP('MAX_ELIXER', pokemon)).toBe(true);
    expect(pokemon.moves.map(move => move.pp)).toEqual([35, 40]);
    expect(applyFieldPP('MAX_ELIXER', pokemon)).toBe(false);
    const boosted = mon([['TACKLE', 42, 1]]);
    expect(applyFieldPP('MAX_ELIXER', boosted)).toBe(true);
    expect(boosted.moves[0].pp).toBe(42);
  });
});
