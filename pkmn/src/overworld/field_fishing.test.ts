import { describe, expect, it } from 'vitest';
import {
  FishingAnimation, fishingRodOam, isNextTileShoreOrWater, rollFishingEncounter,
  type FishingData,
} from './field_fishing';

const data: FishingData = {
  goodRod: [
    { level: 10, pokemon: 'GOLDEEN' },
    { level: 10, pokemon: 'POLIWAG' },
  ],
  superRod: [{ mapId: 23, mapName: 'Route12', slots: [
    { level: 20, pokemon: 'HORSEA' },
    { level: 25, pokemon: 'HORSEA' },
    { level: 25, pokemon: 'SEADRA' },
    { level: 35, pokemon: 'SEADRA' },
  ] }],
};

describe('FishingInit shore and water check (item_effects.asm)', () => {
  it.each(['OVERWORLD', 'FOREST', 'SHIP', 'SHIP_PORT', 'GYM', 'DOJO', 'CAVERN', 'FACILITY', 'PLATEAU'])(
    'accepts water tile $14 on %s', tileset => expect(isNextTileShoreOrWater(tileset, 0x14)).toBe(true),
  );
  it.each(['OVERWORLD', 'FOREST', 'SHIP', 'CAVERN', 'FACILITY', 'PLATEAU'])(
    'accepts shore tile $32 on %s', tileset => expect(isNextTileShoreOrWater(tileset, 0x32)).toBe(true),
  );
  it.each(['SHIP_PORT', 'GYM', 'DOJO'])(
    'rejects shore tiles $32 and $48 on %s', tileset => {
      expect(isNextTileShoreOrWater(tileset, 0x32)).toBe(false);
      expect(isNextTileShoreOrWater(tileset, 0x48)).toBe(false);
    },
  );
  it('rejects other tiles and non-water tilesets', () => {
    expect(isNextTileShoreOrWater('OVERWORLD', 0x13)).toBe(false);
    expect(isNextTileShoreOrWater('HOUSE', 0x14)).toBe(false);
  });
});

describe('Old, Good and Super Rod random draws (item_effects.asm, super_rod.asm)', () => {
  it('Old Rod always returns level 5 Magikarp without Random', () => {
    const draws: number[] = [];
    const result = rollFishingEncounter('OLD_ROD', 'PalletTown', data, carry => { draws.push(carry); return 0; });
    expect(result).toEqual({ response: 1, encounter: { level: 5, pokemon: 'MAGIKARP' }, randomBytes: [] });
    expect(draws).toEqual([]);
  });

  it('Good Rod consumes its carry-set no-bite result and redraws slot 2/3 with carry clear', () => {
    const bytes = [4, 0];
    const carries: number[] = [];
    const result = rollFishingEncounter('GOOD_ROD', 'PalletTown', data, carry => {
      carries.push(carry); return bytes.shift()!;
    });
    expect(result).toEqual({ response: 1, encounter: { level: 10, pokemon: 'GOLDEEN' }, randomBytes: [4, 0] });
    expect(carries).toEqual([0, 0]);
  });

  it('Good Rod carry means no nibble and the accepted table rows keep level/species order', () => {
    const noNibble = rollFishingEncounter('GOOD_ROD', 'PalletTown', data, () => 1);
    const poliwag = rollFishingEncounter('GOOD_ROD', 'PalletTown', data, () => 2);
    expect(noNibble).toEqual({ response: 0, encounter: null, randomBytes: [1] });
    expect(poliwag.encounter).toEqual({ level: 10, pokemon: 'POLIWAG' });
  });

  it.each([
    [0, 0, 'HORSEA', 20], [101, 0, 'HORSEA', 20],
    [102, 1, 'HORSEA', 25], [177, 1, 'HORSEA', 25],
    [178, 2, 'SEADRA', 25], [228, 2, 'SEADRA', 25],
    [229, 3, 'SEADRA', 35], [255, 3, 'SEADRA', 35],
  ] as const)('Super Rod byte %i selects slot %i before the bite draw', (slotByte, _slot, pokemon, level) => {
    const bytes = [slotByte, 1];
    const carries: number[] = [];
    const result = rollFishingEncounter('SUPER_ROD', 'Route12', data, carry => {
      carries.push(carry); return bytes.shift()!;
    });
    expect(result.encounter).toEqual({ level, pokemon });
    expect(result.response).toBe(1);
    expect(result.randomBytes).toEqual([slotByte, 1]);
    expect(carries).toEqual([0, 0]);
  });

  it('Super Rod can miss after the slot draw, and a map with no row draws nothing', () => {
    const bytes = [178, 0];
    const miss = rollFishingEncounter('SUPER_ROD', 'Route12', data, () => bytes.shift()!);
    const draws: number[] = [];
    const empty = rollFishingEncounter('SUPER_ROD', 'CeruleanGym', data, carry => { draws.push(carry); return 1; });
    expect(miss).toEqual({ response: 0, encounter: null, randomBytes: [178, 0] });
    expect(empty).toEqual({ response: 2, encounter: null, randomBytes: [] });
    expect(draws).toEqual([]);
  });
});

describe('FishingAnim timing and rod OAM (player_animations.asm)', () => {
  it.each([
    ['down', { y: 91, x: 76, tile: 0xfd, flipX: false }],
    ['up', { y: 0x44, x: 76, tile: 0xfd, flipX: false }],
    ['left', { y: 80, x: 64, tile: 0xfe, flipX: false }],
    ['right', { y: 80, x: 88, tile: 0xfe, flipX: true }],
  ] as const)('copies the cartridge OAM row for %s', (facing, row) => {
    expect(fishingRodOam(facing)).toEqual(row);
  });

  it.each([[0, 'NoNibbleText'], [2, 'NothingHereText']] as const)(
    'waits 10 + 100 frames before response %s text', (response, program) => {
      const animation = new FishingAnimation('down', response);
      expect(animation.view).toBeNull();
      for (let frame = 0; frame < 9; frame++) expect(animation.frame()).toBeNull();
      expect(animation.frame()).toEqual({ type: 'cast-start' });
      for (let frame = 0; frame < 99; frame++) expect(animation.frame()).toBeNull();
      expect(animation.frame()).toEqual({ type: 'text', program });
    },
  );

  it('shakes ten times at Delay3, hides the up rod for 61 bubble frames, then restores Y=$44', () => {
    const animation = new FishingAnimation('up', 1);
    for (let frame = 0; frame < 9; frame++) expect(animation.frame()).toBeNull();
    expect(animation.frame()).toEqual({ type: 'cast-start' });
    for (let frame = 0; frame < 99; frame++) expect(animation.frame()).toBeNull();
    expect(animation.frame()).toBeNull(); // tenth frame of the 100-frame wait starts the bite shake
    expect(animation.view?.playerYOffset).toBe(1);
    expect(animation.view?.rodY).toBe(fishingRodOam('up').y ^ 1);
    for (let frame = 1; frame <= 30; frame++) {
      expect(animation.frame()).toBeNull();
      if (frame < 30) expect(animation.view?.bubble).toBe(false);
    }
    expect(animation.view).toMatchObject({ bubble: true, rodY: 160, playerYOffset: 0 });
    for (let frame = 0; frame < 60; frame++) expect(animation.frame()).toBeNull();
    expect(animation.frame()).toEqual({ type: 'text', program: 'ItsABiteText' });
    expect(animation.view?.rodY).toBe(0x44);
    animation.finishText();
    expect(animation.view).toBeNull();
  });
});
