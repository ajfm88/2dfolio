import { describe, expect, it } from 'vitest';
import { migrateTownVisitedFlags, TOWN_MAPS } from './town_visited';

const entries = Object.fromEntries([
  ...TOWN_MAPS.map(town => [town.mapName, { name: town.label }] as const),
  ['SSAnne1F', { name: 'S.S.ANNE' }], ['PokemonTower1F', { name: 'POKéMON TOWER' }],
  ['RocketHideoutB1F', { name: 'ROCKET HQ' }], ['SafariZoneNorth', { name: 'SAFARI ZONE' }],
  ['PewterPokecenter', { name: 'PEWTER CITY' }], ['ViridianForest', { name: 'VIRIDIAN FOREST' }],
  ['WardensHouse', { name: 'FUCHSIA CITY' }],
]);

function proof(overrides: Partial<Parameters<typeof migrateTownVisitedFlags>[0]> = {}): number {
  return migrateTownVisitedFlags({ mapName: 'RedsHouse2F', defeatedTrainers: [], eventFlags: [], statusFlags1: 0,
    ...overrides }, entries);
}

describe('F2 checkpoint-05 old town-visited save evidence', () => {
  it.each(TOWN_MAPS.map((town, index) => [town.mapName, index] as const))
    ('marks %s from its own saved map and also proves Pallet', (mapName, townIndex) => {
      const expected = townIndex === 0 ? 1 : 1 | (1 << townIndex);
      expect(proof({ mapName })).toBe(expected);
    });

  it('uses warp origin and defeated-trainer map keys as map-load evidence', () => {
    expect(proof({ warpOriginMapName: 'CeruleanCity' })).toBe((1 << 0) | (1 << 3));
    expect(proof({ defeatedTrainers: ['PewterCity:7'] })).toBe((1 << 0) | (1 << 2));
  });

  it('checks warp, trainer, blackout and item evidence independently for every town', () => {
    for (const [index, town] of TOWN_MAPS.entries()) {
      const expected = index === 0 ? 1 : (1 << 0) | (1 << index);
      expect(proof({ warpOriginMapName: town.mapName }), `${town.mapName} warp origin`).toBe(expected);
      expect(proof({ defeatedTrainers: [`${town.mapName}:7`] }), `${town.mapName} trainer`).toBe(expected);
      expect(proof({ hiddenItemMaps: [town.mapName] }), `${town.mapName} hidden item`).toBe(expected);
      expect(proof({ itemBallMaps: [town.mapName] }), `${town.mapName} item ball`).toBe(expected);
      expect(proof({ lastBlackoutMapName: town.mapName }), `${town.mapName} blackout`)
        .toBe(index === 0 ? 0 : expected);
    }
  });

  it.each([
    ['SSAnne1F', 5], ['PokemonTower1F', 4], ['RocketHideoutB1F', 6], ['SafariZoneNorth', 7],
  ] as const)('maps the special interior %s to town %i', (mapName, townIndex) => {
    expect(proof({ mapName })).toBe((1 << 0) | (1 << townIndex));
  });

  it('does not treat default Pallet blackout or either Red house as visit evidence', () => {
    expect(proof({ lastBlackoutMapName: 'PalletTown' })).toBe(0);
    expect(proof({ mapName: 'RedsHouse1F' })).toBe(0);
    expect(proof({ mapName: 'RedsHouse2F', lastBlackoutMapName: 'PalletTown' })).toBe(0);
  });

  it('marks a non-Pallet blackout town and infers hidden item/coin evidence only on its owning town', () => {
    expect(proof({ lastBlackoutMapName: 'FuchsiaCity' })).toBe((1 << 0) | (1 << 7));
    expect(proof({ hiddenItemMaps: ['PewterPokecenter'] })).toBe((1 << 0) | (1 << 2));
    expect(proof({ itemBallMaps: ['WardensHouse'] })).toBe((1 << 0) | (1 << 7));
    expect(proof({ itemBallMaps: ['ViridianForest'] })).toBe(0); // the forest has its own town-map name
    expect(proof({ eventFlags: ['HIDDEN_COINS_1'] })).toBe((1 << 0) | (1 << 6));
    expect(proof()).toBe(0); // another saved toggle, without an item-ball proof, is not migration evidence
  });

  it('checks every listed event proof and the OLD ROD / GOOD ROD status bits', () => {
    const flagsByTown = [
      ['GOT_OAKS_PARCEL', 'INITIAL_CATCH_TRAINING', 'COMPLETED_CATCH_TRAINING', 'GOT_TM42'],
      ['BEAT_BROCK', 'GOT_TM34', 'BOUGHT_MUSEUM_TICKET', 'GOT_OLD_AMBER'],
      ['BEAT_CERULEAN_RIVAL', 'BEAT_CERULEAN_ROCKET_THIEF', 'BEAT_MISTY', 'GOT_TM11', 'GOT_BICYCLE', 'GOT_BULBASAUR_IN_CERULEAN'],
      ['BEAT_POKEMON_TOWER_RIVAL', 'BEAT_GHOST_MAROWAK', 'RESCUED_MR_FUJI', 'EVENT_GOT_POKE_FLUTE'],
      ['GOT_BIKE_VOUCHER', 'PIKACHU_FAN_BOAST', 'SEEL_FAN_BOAST', 'GOT_HM01', 'SS_ANNE_LEFT', 'BEAT_LT_SURGE',
        'GOT_TM24', 'GOT_SQUIRTLE_FROM_OFFICER_JENNY'],
      ['BEAT_ERIKA', 'GOT_TM21', 'GOT_TM41', 'GOT_TM13', 'GOT_TM18', 'GOT_TM48', 'GOT_TM49', 'GOT_COIN_CASE',
        'GOT_10_COINS', 'GOT_20_COINS', 'GOT_20_COINS_2', 'EVENT_FOUND_ROCKET_HIDEOUT', 'EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI'],
      ['BEAT_KOGA', 'GOT_TM06', 'GOT_HM03', 'GOT_HM04', 'GAVE_GOLD_TEETH', 'EVENT_IN_SAFARI_ZONE'],
    ];
    for (let index = 0; index < flagsByTown.length; index++) {
      for (const eventFlag of flagsByTown[index])
        expect(proof({ eventFlags: [eventFlag] }), eventFlag).toBe((1 << 0) | (1 << (index + 1)));
    }
    expect(proof({ statusFlags1: 1 << 3 })).toBe((1 << 0) | (1 << 5));
    expect(proof({ statusFlags1: 1 << 4 })).toBe((1 << 0) | (1 << 7));
  });
});
