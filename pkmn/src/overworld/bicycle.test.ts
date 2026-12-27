import { afterEach, describe, expect, it } from 'vitest';
import {
  FORCED_BIKE_OR_SURF_MAPS, bikeSpeedupAllowed, bicycleUseOutcome, checkForceBikeOrSurf,
  clearAlwaysOnBike, dismountBikeOnMap, getWalkBikeSurfState, isAlwaysOnBike, isBikeRidingAllowed,
  isNoBikingMusicMap, setAlwaysOnBike, setWalkBikeSurfState,
} from './bicycle';

afterEach(() => { setWalkBikeSurfState(0); clearAlwaysOnBike(); });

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
    expect(dismountBikeOnMap('CeruleanPokecenter', 'POKECENTER', false)).toBe(true);
    expect(getWalkBikeSurfState()).toBe(0);
    setWalkBikeSurfState(1);
    expect(dismountBikeOnMap('CeruleanCity', 'OVERWORLD', true)).toBe(false);
    expect(getWalkBikeSurfState()).toBe(1);
  });

  it('clears Surf on the Safari gate tileset but keeps it on animated water tilesets', () => {
    setWalkBikeSurfState(2);
    expect(dismountBikeOnMap('Route21', 'OVERWORLD', true)).toBe(false);
    expect(getWalkBikeSurfState()).toBe(2);
    expect(dismountBikeOnMap('SafariZoneGate', 'GATE', false)).toBe(true);
    expect(getWalkBikeSurfState()).toBe(0);
  });

  it('allows riding at Vermilion Dock and forces a dismount inside the ship', () => {
    expect(isBikeRidingAllowed('VermilionDock', 'SHIP_PORT')).toBe(true);
    expect(isBikeRidingAllowed('SSAnne1F', 'SHIP')).toBe(false);
    setWalkBikeSurfState(1);
    expect(dismountBikeOnMap('SSAnne1F', 'SHIP', false)).toBe(true);
    expect(getWalkBikeSurfState()).toBe(0);
  });

  it('keeps all eight ForceBikeOrSurf map rows and forces only Route 16 lower-door squares', () => {
    expect(FORCED_BIKE_OR_SURF_MAPS).toEqual([
      { mapName: 'Route16', x: 17, y: 10, mode: 'bike' }, { mapName: 'Route16', x: 17, y: 11, mode: 'bike' },
      { mapName: 'Route18', x: 33, y: 8, mode: 'bike' }, { mapName: 'Route18', x: 33, y: 9, mode: 'bike' },
      { mapName: 'SeafoamIslandsB3F', x: 18, y: 7, mode: 'surf' }, { mapName: 'SeafoamIslandsB3F', x: 19, y: 7, mode: 'surf' },
      { mapName: 'SeafoamIslandsB4F', x: 4, y: 14, mode: 'surf' }, { mapName: 'SeafoamIslandsB4F', x: 5, y: 14, mode: 'surf' },
    ]);
    expect(checkForceBikeOrSurf('Route16', 17, 10)).toBe('bike');
    expect([isAlwaysOnBike(), getWalkBikeSurfState()]).toEqual([true, 1]);
    clearAlwaysOnBike(); setWalkBikeSurfState(0);
    expect(checkForceBikeOrSurf('Route16', 17, 4)).toBeNull(); // upper door
    expect([isAlwaysOnBike(), getWalkBikeSurfState()]).toEqual([false, 0]);
  });

  it('the always-on bit suppresses later forced rows and preserves the NEW GAME stale-bit case', () => {
    setAlwaysOnBike(true); setWalkBikeSurfState(0);
    expect(checkForceBikeOrSurf('Route16', 17, 10)).toBeNull();
    expect([isAlwaysOnBike(), getWalkBikeSurfState()]).toEqual([true, 0]);
  });

  it('forces surf state without setting BIT_ALWAYS_ON_BIKE on Seafoam rows', () => {
    expect(checkForceBikeOrSurf('SeafoamIslandsB3F', 18, 7)).toBe('surf');
    expect([isAlwaysOnBike(), getWalkBikeSurfState()]).toEqual([false, 2]);
  });

  it('skips DoBikeSpeedup on Route 17 whenever UP, LEFT or RIGHT is held', () => {
    expect([0x40, 0x20, 0x10, 0x90].map(held => bikeSpeedupAllowed('Route17', held)))
      .toEqual([false, false, false, false]);
    expect(bikeSpeedupAllowed('Route17', 0x80)).toBe(true);
    expect(bikeSpeedupAllowed('Route16', 0x40 | 0x20 | 0x10)).toBe(true);
  });
});
