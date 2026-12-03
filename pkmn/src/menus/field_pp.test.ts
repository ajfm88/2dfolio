import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), syncJoypadRead: vi.fn() }));
import { createPokemon, getMove, loadBattleData } from '../battle/data';
import { loadBattleMoveData } from '../battle/battle_move_data';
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
