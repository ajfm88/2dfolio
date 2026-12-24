import { beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { createPokemon, loadBattleData } from './battle/data';
import { getMove } from './battle/data';
import { loadBattleMoveData } from './battle/battle_move_data';
import { loadTrainerSpeciesData } from './battle/battle_trainer_data';
import { learnDaycareMoves, prepareDaycareMon, depositMon } from './pokemon_transfers';

beforeAll(async () => { await loadBattleData(); await loadTrainerSpeciesData(); await loadBattleMoveData(); });

it('rewrites EXP to the exact level-100 threshold when Daycare caps the level', () => {
  const boxed = depositMon(createPokemon('RATTATA', 50)!);
  boxed.level = 1; boxed.exp = 0x50ffff;
  expect(prepareDaycareMon(boxed)).toBe(100);
  expect(boxed.exp).toBe(1000000); // Rattata is medium-fast: the cubic level-100 threshold.
});

it('writes only moves learned after the start level, shifting their PP and using base PP', () => {
  const mon = createPokemon('BULBASAUR', 20)!;
  mon.moves = [
    { id: 'TACKLE', pp: 20, maxPp: 35 }, { id: 'GROWL', pp: 8, maxPp: 40 },
    { id: 'LEECH_SEED', pp: 2, maxPp: 10 }, { id: 'VINE_WHIP', pp: 4, maxPp: 10 },
  ];
  const learned = learnDaycareMoves(mon, 14);
  expect(learned.moves.map(move => move.id)).toEqual(['GROWL', 'LEECH_SEED', 'VINE_WHIP', 'POISONPOWDER']);
  expect(learned.moves.map(move => move.pp)).toEqual([8, 2, 4, getMove('POISONPOWDER')!.pp]);
  expect(learned.moves[3].maxPp).toBe(getMove('POISONPOWDER')!.pp);
});

it('does not relearn an unheld move learned at or below the Daycare start level', () => {
  const mon = createPokemon('BULBASAUR', 20)!;
  mon.moves = [
    { id: 'TACKLE', pp: 20, maxPp: 35 }, { id: 'CUT', pp: 25, maxPp: 30 },
    { id: 'FLY', pp: 10, maxPp: 15 }, { id: 'SURF', pp: 10, maxPp: 15 },
  ];
  const learned = learnDaycareMoves(mon, 14);
  expect(learned.moves.map(move => move.id)).not.toContain('GROWL');
  expect(learned.moves.map(move => move.id)).not.toContain('LEECH_SEED');
  expect(learned.moves.map(move => move.id)).not.toContain('VINE_WHIP');
});
