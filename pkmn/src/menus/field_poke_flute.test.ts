import { describe, expect, it } from 'vitest';
import { decideFieldPokeFlute, isPikachuNextToPlayer, type FieldPokeFluteState } from './field_poke_flute';

const base: FieldPokeFluteState = {
  mapName: 'LavenderTown', playerX: 5, playerY: 5,
  beatRoute12Snorlax: false, beatRoute16Snorlax: false,
  followingDisabled: false, pikachuX: 0, pikachuY: 0,
};

describe('ItemUsePokeFlute field decisions', () => {
  it.each([[9, 62], [10, 61], [10, 63], [11, 62]])('selects Route 12 Snorlax from its exact square %i,%i', (playerX, playerY) => {
    expect(decideFieldPokeFlute({ ...base, mapName: 'Route12', playerX, playerY })).toEqual({ kind: 'route12_snorlax' });
  });

  it.each([[27, 10], [25, 10]])('selects Route 16 Snorlax from its exact square %i,%i', (playerX, playerY) => {
    expect(decideFieldPokeFlute({ ...base, mapName: 'Route16', playerX, playerY })).toEqual({ kind: 'route16_snorlax' });
  });

  it.each([
    { mapName: 'Route12', playerX: 9, playerY: 62, beatRoute12Snorlax: true },
    { mapName: 'Route16', playerX: 27, playerY: 10, beatRoute16Snorlax: true },
    { mapName: 'Route12', playerX: 10, playerY: 62 },
    { mapName: 'Route16', playerX: 26, playerY: 10 },
  ])('does not wake a defeated or differently positioned Snorlax: %o', change => {
    expect(decideFieldPokeFlute({ ...base, ...change })).toEqual({ kind: 'none' });
  });

  it.each([
    [5, 5, 5, 5], [5, 5, 4, 5], [5, 5, 6, 5], [5, 5, 5, 4], [5, 5, 5, 6],
  ])('accepts the cartridge Pikachu adjacency check (%i,%i to %i,%i)', (playerX, playerY, pikachuX, pikachuY) => {
    expect(isPikachuNextToPlayer(playerX, playerY, pikachuX, pikachuY)).toBe(true);
    expect(decideFieldPokeFlute({ ...base, mapName: 'PewterPokecenter', playerX, playerY,
      followingDisabled: true, pikachuX, pikachuY })).toEqual({ kind: 'pewter_pikachu' });
  });

  it.each([[4, 4], [6, 6], [7, 5], [5, 7]])('rejects diagonal or two-square Pikachu positions (%i,%i)', (pikachuX, pikachuY) => {
    expect(isPikachuNextToPlayer(5, 5, pikachuX, pikachuY)).toBe(false);
    expect(decideFieldPokeFlute({ ...base, mapName: 'PewterPokecenter', playerX: 5, playerY: 5,
      followingDisabled: true, pikachuX, pikachuY })).toEqual({ kind: 'none' });
  });

  it('requires following to be disabled for the Pewter sleeping-Pikachu branch', () => {
    expect(decideFieldPokeFlute({ ...base, mapName: 'PewterPokecenter', playerX: 5, playerY: 5,
      followingDisabled: false, pikachuX: 5, pikachuY: 5 })).toEqual({ kind: 'none' });
  });

  it.each(['MrFujisHouse', 'LavenderTown', 'PewterPokecenter'])('does not expose the unwired Snorlax outcomes on %s', mapName => {
    expect(decideFieldPokeFlute({ ...base, mapName, playerX: 9, playerY: 62 })).toEqual({ kind: 'none' });
  });
});
