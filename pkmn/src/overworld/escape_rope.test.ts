import { describe, expect, it } from 'vitest';
import { canUseEscapeRope, escapeRopeDestination, escapeRopeItemUse, fieldWarpMoveUse, isOutsideMap } from './escape_rope';
import { noBattles, setNoBattles } from './no_battles';

describe('ItemUseEscapeRope resets BIT_NO_BATTLES (B1 checkpoint-05b, item_effects.asm:1655)', () => {
  it('clears the flag the fossil area sets, and leaves it clear', () => {
    setNoBattles(true);
    expect(noBattles()).toBe(true);
    escapeRopeItemUse();
    expect(noBattles()).toBe(false);
    escapeRopeItemUse();
    expect(noBattles()).toBe(false);
  });
});

describe('ItemUseEscapeRope', () => {
  it.each(['FOREST', 'CEMETERY', 'CAVERN', 'FACILITY', 'INTERIOR'])('allows %s', tileset => {
    expect(canUseEscapeRope({ mapName: 'Example', tileset })).toBe(true);
  });
  it.each(['OVERWORLD', 'REDS_HOUSE_1', 'MART', 'REDS_HOUSE_2', 'DOJO', 'POKECENTER', 'GYM', 'HOUSE',
    'FOREST_GATE', 'MUSEUM', 'UNDERGROUND', 'GATE', 'SHIP', 'SHIP_PORT', 'LOBBY', 'MANSION', 'LAB',
    'CLUB', 'PLATEAU', 'BEACH_HOUSE', 'UNKNOWN'])('rejects %s', tileset => {
    expect(canUseEscapeRope({ mapName: 'Example', tileset })).toBe(false);
  });
  it.each(['AgathasRoom', 'BillsHouse', 'PokemonFanClub'])('rejects %s regardless of permitted tileset', mapName => {
    expect(canUseEscapeRope({ mapName, tileset: 'INTERIOR' })).toBe(false);
  });
  it('rejects battle', () => expect(canUseEscapeRope({ mapName: 'Example', tileset: 'FOREST', inBattle: true })).toBe(false));
  it.each([
    ['ViridianForest', 'FOREST'], ['DiglettsCave', 'CAVERN'], ['MtMoon1F', 'CAVERN'],
    ['MtMoonB1F', 'CAVERN'], ['MtMoonB2F', 'CAVERN'],
  ])('Dig is allowed in %s', (mapName, tileset) => expect(canUseEscapeRope({ mapName, tileset })).toBe(true));
  it.each([
    ['PalletTown', 'OVERWORLD'], ['RedsHouse1F', 'REDS_HOUSE_1'], ['PokemonFanClub', 'CLUB'],
    ['BillsHouse', 'INTERIOR'], ['SSAnne1F', 'SHIP'], ['UndergroundPath', 'UNDERGROUND'],
  ])('Dig is refused in %s', (mapName, tileset) => expect(canUseEscapeRope({ mapName, tileset })).toBe(false));
});

describe('CheckIfInOutsideMap (home/overworld.asm:686-692)', () => {
  it.each(['OVERWORLD', 'PLATEAU'])('allows %s', tileset => expect(isOutsideMap(tileset)).toBe(true));
  it.each(['FOREST', 'CAVERN', 'GATE', 'SHIP', 'INTERIOR', 'UNKNOWN'])('rejects %s', tileset => expect(isOutsideMap(tileset)).toBe(false));
});

it('Dig and Teleport clear BIT_NO_BATTLES', () => {
  setNoBattles(true);
  fieldWarpMoveUse();
  expect(noBattles()).toBe(false);
});

describe('Escape Rope destination', () => {
  it.each([
    ['PalletTown', 0, 5, 6], ['ViridianCity', 0, 23, 26], ['PewterCity', 6, 13, 26],
    ['Route4', 0, 11, 6], ['CeruleanCity', 0, 19, 18], ['VermilionCity', 0, 11, 4], ['FuchsiaCity', 0, 19, 28],
    ['CeladonCity', 0, 41, 10],
  ] as const)(
    '%s warp %i matches FlyWarpData', (destMap, destWarpId, x, y) => {
      expect(escapeRopeDestination({ destMap, destWarpId })).toEqual({ destMap, stepPos: { x, y } });
    });
  it('uses the map row even for legacy Pewter saves with warp index zero', () => {
    expect(escapeRopeDestination({ destMap: 'PewterCity', destWarpId: 0 })).toEqual({ destMap: 'PewterCity', stepPos: { x: 13, y: 26 } });
  });
  it('rejects a destination without a supported row', () => expect(escapeRopeDestination({ destMap: 'Unknown', destWarpId: 0 })).toBeNull());
});
