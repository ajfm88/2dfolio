import { afterEach, describe, expect, it } from 'vitest';
import {
  bicycleUseOutcome, dismountBikeOnMap, getWalkBikeSurfState, isBikeRidingAllowed,
  isNoBikingMusicMap, setWalkBikeSurfState,
} from './bicycle';

afterEach(() => setWalkBikeSurfState(0));

describe('Bicycle state and map rules (item_effects.asm, overworld.asm, audio.asm)', () => {
  it.each(['OVERWORLD', 'FOREST', 'UNDERGROUND', 'SHIP_PORT', 'CAVERN'])(
    'allows the %s tileset', tileset => expect(isBikeRidingAllowed('PalletTown', tileset)).toBe(true),
  );

  it.each(['REDS_HOUSE_1', 'REDS_HOUSE_2', 'HOUSE', 'LAB', 'MART', 'POKECENTER', 'GYM', 'FOREST_GATE',
    'MUSEUM', 'GATE', 'SHIP', 'CEMETERY', 'INTERIOR', 'LOBBY', 'MANSION', 'CLUB', 'FACILITY',
    'PLATEAU', 'DOJO', 'BEACH_HOUSE'])(
    'rejects the %s tileset', tileset => expect(isBikeRidingAllowed('PalletTown', tileset)).toBe(false),
  );

  it('keeps Route 23 and Indigo Plateau as map exceptions', () => {
    expect(isBikeRidingAllowed('Route23', 'PLATEAU')).toBe(true);
    expect(isBikeRidingAllowed('IndigoPlateau', 'PLATEAU')).toBe(true);
  });

  it('uses the complete five-map no-bike-music list', () => {
    expect(['Route23', 'VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F', 'IndigoPlateau']
      .map(isNoBikingMusicMap)).toEqual([true, true, true, true, true]);
    expect(isNoBikingMusicMap('Route5')).toBe(false);
  });

  it('resolves battle, get-off, get-on and no-cycling outcomes in cartridge order', () => {
    expect(bicycleUseOutcome({ state: 0, inBattle: true, mapName: 'Route5', tileset: 'OVERWORLD' })).toBe('not-time');
    expect(bicycleUseOutcome({ state: 2, inBattle: false, mapName: 'Route5', tileset: 'OVERWORLD' })).toBe('not-time');
    expect(bicycleUseOutcome({ state: 1, inBattle: false, mapName: 'BikeShop', tileset: 'HOUSE' })).toBe('get-off');
    expect(bicycleUseOutcome({ state: 0, inBattle: false, mapName: 'Route5', tileset: 'OVERWORLD' })).toBe('get-on');
    expect(bicycleUseOutcome({ state: 0, inBattle: false, mapName: 'BikeShop', tileset: 'HOUSE' })).toBe('not-allowed');
  });

  it('silently dismounts on an unsupported map and retains the bike across supported maps', () => {
    setWalkBikeSurfState(1);
    expect(dismountBikeOnMap('CeruleanPokecenter', 'POKECENTER')).toBe(true);
    expect(getWalkBikeSurfState()).toBe(0);
    setWalkBikeSurfState(1);
    expect(dismountBikeOnMap('CeruleanCity', 'OVERWORLD')).toBe(false);
    expect(getWalkBikeSurfState()).toBe(1);
  });

  it('allows riding at Vermilion Dock and forces a dismount inside the ship', () => {
    expect(isBikeRidingAllowed('VermilionDock', 'SHIP_PORT')).toBe(true);
    expect(isBikeRidingAllowed('SSAnne1F', 'SHIP')).toBe(false);
    setWalkBikeSurfState(1);
    expect(dismountBikeOnMap('SSAnne1F', 'SHIP')).toBe(true);
    expect(getWalkBikeSurfState()).toBe(0);
  });
});
