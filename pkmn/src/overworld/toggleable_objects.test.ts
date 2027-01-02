// V5c checkpoint-03a/03b (note 93 §12, §16): the cartridge's toggleable-object model. Live since 03b.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ToggleableObjectsData } from '../rom/extractors/toggleable_objects';
import { hasFlag, restoreFlags } from '../events';
import {
  TOGGLE, TOGGLEABLE_OBJECT_FLAG_BYTES, LEGACY_HIDDEN_OBJECT_TOGGLES, loadToggleableObjects,
  initializeToggleableObjectFlags, getToggleableObjectCount, toggleableObjectList, toggleableObjectIndex, isObjectHidden, isToggledOff,
  hideObject, showObject, getToggleableObjectFlags, restoreToggleableObjectFlags, legacyToggleableObjectFlags,
} from './toggleable_objects';

const DATA = resolve(__dirname, '../../data');
const REFS = resolve(__dirname, '../../../refs/pokeyellow');
const file: ToggleableObjectsData = JSON.parse(readFileSync(resolve(DATA, 'toggleable_objects.json'), 'utf8'));
interface JsonNpc { id: string; objectId: number }
const mapNpcs = (map: string): JsonNpc[] => JSON.parse(readFileSync(resolve(DATA, `maps/${map}.json`), 'utf8')).npcs ?? [];
const hex = (bytes: readonly number[]): string => bytes.map(byte => byte.toString(16).padStart(2, '0')).join('');
/** InitializeToggleableObjectsFlags' result on this cartridge: the 40 OFF rows of the 239. */
const NEW_GAME = '4d01fc0218220100161000000c600800c018000000000000000000409e270000';
const noFlags = (): boolean => false;

beforeAll(async () => { await loadToggleableObjects(); });
beforeEach(() => { initializeToggleableObjectFlags(); restoreFlags([]); });

describe('TOGGLE constants', () => {
  it("equal pret's toggle_constants.asm and name the rows of today's maps", () => {
    const pret: Record<string, number> = {};
    let value = 0;
    for (const line of readFileSync(resolve(REFS, 'constants/toggle_constants.asm'), 'utf8').split('\n')) {
      const match = /^\s*const\s+TOGGLE_(\w+)/.exec(line);
      if (match) pret[match[1]] = value++;
    }
    expect(value).toBe(239); // NUM_TOGGLEABLE_OBJECTS
    for (const [name, index] of Object.entries(TOGGLE)) expect([name, index]).toEqual([name, pret[name]]);
    // data/maps/toggleable_objects.asm: each constant's (map, object_event place)
    const rows: Record<keyof typeof TOGGLE, [string, number]> = {
      CHAMPIONS_ROOM_OAK: ['ChampionsRoom', 2], // I2 checkpoint-02: the second object (scripts/ChampionsRoom.asm's oak at (3,7))
      VICTORY_ROAD_2F_BOULDER: ['VictoryRoad2F', 13], VICTORY_ROAD_3F_BOULDER: ['VictoryRoad3F', 10], // I1 checkpoint-04a
      MOLTRES: ['VictoryRoad2F', 6], // I1 checkpoint-04b: MOLTRES is object 6 of 2F (data/maps/objects/VictoryRoad2F.asm:35)
      PALLET_TOWN_OAK: ['PalletTown', 1], LYING_OLD_MAN: ['ViridianCity', 5], OLD_MAN_1: ['ViridianCity', 7],
      OLD_MAN_2: ['ViridianCity', 8], MUSEUM_GUY: ['PewterCity', 3], GYM_GUY: ['PewterCity', 5],
      SILPH_CO_1F_RECEPTIONIST: ['SilphCo1F', 1],
      SILPH_CO_11F_1: ['SilphCo11F', 3], SILPH_CO_11F_JAMES: ['SilphCo11F', 4],
      SILPH_CO_11F_2: ['SilphCo11F', 5], SILPH_CO_11F_JESSIE: ['SilphCo11F', 6],
      SILPH_CO_7F_RIVAL: ['SilphCo7F', 9],
      CERULEAN_RIVAL: ['CeruleanCity', 1], CERULEAN_ROCKET: ['CeruleanCity', 2],
      CERULEAN_GUARD_1: ['CeruleanCity', 6], CERULEAN_CAVE_GUY: ['CeruleanCity', 10],
      CERULEAN_GUARD_2: ['CeruleanCity', 11],
      SS_ANNE_2F_RIVAL: ['SSAnne2F', 2],
      ROUTE_22_RIVAL_1: ['Route22', 1], ROUTE_22_RIVAL_2: ['Route22', 2], DAISY_SITTING: ['BluesHouse', 1],
      NUGGET_BRIDGE_GUY: ['Route24', 1], ROUTE_24_ITEM: ['Route24', 8],
      ROUTE_25_ITEM: ['Route25', 10],
      GAME_CORNER_ROCKET: ['GameCorner', 11],
      BILL_POKEMON: ['BillsHouse', 1], BILL_1: ['BillsHouse', 2], BILL_2: ['BillsHouse', 3],
      DAISY_WALKING: ['BluesHouse', 2], TOWN_MAP: ['BluesHouse', 3], OAKS_LAB_RIVAL: ['OaksLab', 1],
      STARTER_BALL_1: ['OaksLab', 2], OAKS_LAB_OAK_1: ['OaksLab', 3], POKEDEX_1: ['OaksLab', 4],
      POKEDEX_2: ['OaksLab', 5], OAKS_LAB_OAK_2: ['OaksLab', 6], OLD_AMBER: ['Museum1F', 5],
      VIRIDIAN_GYM_GIOVANNI: ['ViridianGym', 1], VIRIDIAN_GYM_ITEM: ['ViridianGym', 11],
      CERULEAN_BULBASAUR: ['CeruleanMelaniesHouse', 2], ROUTE_16_SNORLAX: ['Route16', 7],
      ROUTE_12_SNORLAX: ['Route12', 1],
      ROUTE_15_ITEM: ['Route15', 11],
      MT_MOON_B2F_JESSIE: ['MtMoonB2F', 2], MT_MOON_B2F_JAMES: ['MtMoonB2F', 6],
      MT_MOON_B2F_FOSSIL_1: ['MtMoonB2F', 7], MT_MOON_B2F_FOSSIL_2: ['MtMoonB2F', 8],
      ROCKET_HIDEOUT_B4F_GIOVANNI: ['RocketHideoutB4F', 1],
      ROCKET_HIDEOUT_B4F_JAMES: ['RocketHideoutB4F', 2],
      ROCKET_HIDEOUT_B4F_JESSIE: ['RocketHideoutB4F', 3],
      ROCKET_HIDEOUT_B4F_ITEM_1: ['RocketHideoutB4F', 5],
      ROCKET_HIDEOUT_B4F_ITEM_2: ['RocketHideoutB4F', 6],
      ROCKET_HIDEOUT_B4F_ITEM_3: ['RocketHideoutB4F', 7],
      ROCKET_HIDEOUT_B4F_ITEM_4: ['RocketHideoutB4F', 8],
      ROCKET_HIDEOUT_B4F_ITEM_5: ['RocketHideoutB4F', 9],
      SAFARI_ZONE_CENTER_ITEM: ['SafariZoneCenter', 1],
      SAFARI_ZONE_EAST_ITEM_1: ['SafariZoneEast', 1], SAFARI_ZONE_EAST_ITEM_2: ['SafariZoneEast', 2],
      SAFARI_ZONE_EAST_ITEM_3: ['SafariZoneEast', 3], SAFARI_ZONE_EAST_ITEM_4: ['SafariZoneEast', 4],
      SAFARI_ZONE_NORTH_ITEM_1: ['SafariZoneNorth', 1], SAFARI_ZONE_NORTH_ITEM_2: ['SafariZoneNorth', 2],
      FIGHTING_DOJO_GIFT_1: ['FightingDojo', 6], FIGHTING_DOJO_GIFT_2: ['FightingDojo', 7],
      SAFARI_ZONE_WEST_ITEM_1: ['SafariZoneWest', 1], SAFARI_ZONE_WEST_ITEM_2: ['SafariZoneWest', 2],
      SAFARI_ZONE_WEST_ITEM_3: ['SafariZoneWest', 3], SAFARI_ZONE_WEST_ITEM_4: ['SafariZoneWest', 4],
      POKEMON_TOWER_2F_RIVAL: ['PokemonTower2F', 1],
      POKEMON_TOWER_3F_ITEM: ['PokemonTower3F', 4],
      POKEMON_TOWER_4F_ITEM_1: ['PokemonTower4F', 4],
      POKEMON_TOWER_4F_ITEM_2: ['PokemonTower4F', 5],
      POKEMON_TOWER_4F_ITEM_3: ['PokemonTower4F', 6],
      POKEMON_TOWER_5F_ITEM: ['PokemonTower5F', 6],
      POKEMON_TOWER_6F_ITEM_1: ['PokemonTower6F', 4],
      POKEMON_TOWER_6F_ITEM_2: ['PokemonTower6F', 5],
      POKEMON_TOWER_7F_JESSIE: ['PokemonTower7F', 1],
      POKEMON_TOWER_7F_JAMES: ['PokemonTower7F', 2],
      POKEMON_TOWER_7F_MR_FUJI: ['PokemonTower7F', 3],
      MR_FUJIS_HOUSE_MR_FUJI: ['MrFujisHouse', 5],
      CELADON_MANSION_EEVEE_GIFT: ['CeladonMansionRoofHouse', 2],
      WARDENS_HOUSE_ITEM: ['WardensHouse', 2],
      // H1 checkpoint-02a: the Seafoam floors' boulders (B3F's switches are objects 2, 3, 5 and 6) and ARTICUNO.
      SEAFOAM_ISLANDS_1F_BOULDER_1: ['SeafoamIslands1F', 1], SEAFOAM_ISLANDS_1F_BOULDER_2: ['SeafoamIslands1F', 2],
      SEAFOAM_ISLANDS_B1F_BOULDER_1: ['SeafoamIslandsB1F', 1], SEAFOAM_ISLANDS_B1F_BOULDER_2: ['SeafoamIslandsB1F', 2],
      SEAFOAM_ISLANDS_B2F_BOULDER_1: ['SeafoamIslandsB2F', 1], SEAFOAM_ISLANDS_B2F_BOULDER_2: ['SeafoamIslandsB2F', 2],
      SEAFOAM_ISLANDS_B3F_BOULDER_1: ['SeafoamIslandsB3F', 2], SEAFOAM_ISLANDS_B3F_BOULDER_2: ['SeafoamIslandsB3F', 3],
      SEAFOAM_ISLANDS_B3F_BOULDER_3: ['SeafoamIslandsB3F', 5], SEAFOAM_ISLANDS_B3F_BOULDER_4: ['SeafoamIslandsB3F', 6],
      SEAFOAM_ISLANDS_B4F_BOULDER_1: ['SeafoamIslandsB4F', 1], SEAFOAM_ISLANDS_B4F_BOULDER_2: ['SeafoamIslandsB4F', 2],
      ARTICUNO: ['SeafoamIslandsB4F', 3],
    };
    for (const [name, [map, object]] of Object.entries(rows)) {
      expect([name, toggleableObjectIndex(map, object)]).toEqual([name, TOGGLE[name as keyof typeof TOGGLE]]);
    }
    // I1 checkpoint-04a: Victory Road is extracted, so its two boulder rows are in the table above, not pinned by global index.
    expect([file.states[TOGGLE.VICTORY_ROAD_2F_BOULDER], file.states[TOGGLE.VICTORY_ROAD_3F_BOULDER]]).toEqual([
      { map: 0xc2, object: 13, on: true }, { map: 0xc6, object: 10, on: true },
    ]);
  });
});

describe('wToggleableObjectFlags', () => {
  it('New Game clears every flag and sets exactly the OFF rows', () => {
    restoreToggleableObjectFlags(new Array<number>(TOGGLEABLE_OBJECT_FLAG_BYTES).fill(0xff));
    initializeToggleableObjectFlags();
    expect(hex(getToggleableObjectFlags())).toBe(NEW_GAME);
    file.states.forEach((row, index) => expect([index, isToggledOff(index)]).toEqual([index, !row.on]));
    for (let index = file.states.length; index < 0x100; index++) expect(isToggledOff(index)).toBe(false);
    expect(file.states.filter(row => !row.on)).toHaveLength(40);
  });

  it('HideObject sets and ShowObject resets one bit: byte index >> 3, mask 1 << (index & 7)', () => {
    restoreToggleableObjectFlags(new Array<number>(TOGGLEABLE_OBJECT_FLAG_BYTES).fill(0));
    hideObject(TOGGLE.OAKS_LAB_RIVAL); // $2b: byte 5, bit 3
    expect(getToggleableObjectFlags()[5]).toBe(0x08);
    hideObject(0xff); hideObject(0); hideObject(TOGGLE.OAKS_LAB_RIVAL);
    expect(hex(getToggleableObjectFlags())).toBe('0100000000080000000000000000000000000000000000000000000000000080');
    expect([isToggledOff(0), isToggledOff(1), isToggledOff(0x2b), isToggledOff(0xff)]).toEqual([true, false, true, true]);
    showObject(TOGGLE.OAKS_LAB_RIVAL); showObject(1);
    expect(hex(getToggleableObjectFlags())).toBe('0100000000000000000000000000000000000000000000000000000000000080');
    for (const bad of [-1, 0x100, 1.5, Number.NaN]) {
      expect(() => hideObject(bad)).toThrow('toggle index');
      expect(() => showObject(bad)).toThrow('toggle index');
      expect(() => isToggledOff(bad)).toThrow('toggle index');
    }
  });

  it('round-trips through the save bytes, hands out copies and refuses malformed bytes', () => {
    hideObject(TOGGLE.OLD_AMBER);
    const saved = getToggleableObjectFlags();
    expect(saved).toHaveLength(32);
    saved[0] = 0xff; // a copy: the live flags are unchanged
    expect(isToggledOff(1)).toBe(false);
    const again = getToggleableObjectFlags();
    initializeToggleableObjectFlags();
    expect(isToggledOff(TOGGLE.OLD_AMBER)).toBe(false);
    restoreToggleableObjectFlags(again);
    expect(isToggledOff(TOGGLE.OLD_AMBER)).toBe(true);
    again[3] = 0x55; // restore copied the bytes
    expect(getToggleableObjectFlags()[3]).toBe(0x02);
    const before = hex(getToggleableObjectFlags());
    for (const bad of [again.slice(1), [...again, 0], again.map((b, i) => i === 7 ? 256 : b), again.map((b, i) => i === 7 ? -1 : b),
      again.map((b, i) => i === 7 ? 0.5 : b), 'x'.repeat(32) as unknown as number[]]) {
      expect(() => restoreToggleableObjectFlags(bad)).toThrow('saved toggleable-object flags');
    }
    expect(hex(getToggleableObjectFlags())).toBe(before);
  });

  it('migrates pre-B4F bits across the inserted rows and uses B4F ROM defaults', () => {
    const old = new Array<number>(TOGGLEABLE_OBJECT_FLAG_BYTES).fill(0);
    old[230 >> 3] |= 1 << (230 & 7); // old final row moves from 230 to current row 238
    restoreToggleableObjectFlags(old, 231);
    expect(getToggleableObjectCount()).toBe(239);
    expect([isToggledOff(0x85), isToggledOff(0x86), isToggledOff(0x87), isToggledOff(0x88),
      isToggledOff(0x89), isToggledOff(0x8a), isToggledOff(0x8b), isToggledOff(0x8c), isToggledOff(238)])
      .toEqual([false, true, true, false, false, false, true, true, true]);
    expect(() => restoreToggleableObjectFlags(old, 230)).toThrow('saved toggleable-object count');
  });
});

describe('wToggleableObjectList and IsObjectHidden', () => {
  it("lists a map's rows from its pointer until the map changes", () => {
    expect(toggleableObjectList('OaksLab')).toEqual([{ object: 1, index: 0x2b }, { object: 2, index: 0x2c },
      { object: 3, index: 0x2d }, { object: 4, index: 0x2e }, { object: 5, index: 0x2f }, { object: 6, index: 0x30 }]);
    // Blue's House stops at $2a; the unused routine's copies ($ec–$ee) are never listed
    expect(toggleableObjectList('BluesHouse')).toEqual([{ object: 1, index: 0x28 }, { object: 2, index: 0x29 }, { object: 3, index: 0x2a }]);
    expect(toggleableObjectList('PalletTown')).toEqual([{ object: 1, index: 0 }]);
    expect(toggleableObjectList('ViridianForest')).toEqual([{ object: 7, index: 0x64 }, { object: 8, index: 0x65 }, { object: 9, index: 0x66 }]);
    expect(toggleableObjectList('ViridianGym')).toEqual([
      { object: 1, index: TOGGLE.VIRIDIAN_GYM_GIOVANNI }, { object: 11, index: TOGGLE.VIRIDIAN_GYM_ITEM },
    ]);
    expect(toggleableObjectList('Route1')).toEqual([]); // NoToggleData
    expect(toggleableObjectList('GameCorner')).toEqual([{ object: 11, index: 0x46 }]);
    expect(toggleableObjectList('RocketHideoutB1F')).toEqual([{ object: 6, index: 0x7d }, { object: 7, index: 0x7e }]);
    expect(toggleableObjectList('RocketHideoutB2F')).toEqual([
      { object: 2, index: 0x7f }, { object: 3, index: 0x80 }, { object: 4, index: 0x81 }, { object: 5, index: 0x82 },
    ]);
    expect(toggleableObjectList('RocketHideoutB3F')).toEqual([{ object: 3, index: 0x83 }, { object: 4, index: 0x84 }]);
    expect(toggleableObjectList('RocketHideoutB4F')).toEqual([
      { object: 1, index: 0x85 }, { object: 2, index: 0x86 }, { object: 3, index: 0x87 },
      { object: 5, index: 0x88 }, { object: 6, index: 0x89 }, { object: 7, index: 0x8a },
      { object: 8, index: 0x8b }, { object: 9, index: 0x8c },
    ]);
    expect(toggleableObjectList('SilphCo11F')).toEqual([
      { object: 3, index: 0xbb }, { object: 4, index: 0xbc }, { object: 5, index: 0xbd }, { object: 6, index: 0xbe },
    ]);
    expect(toggleableObjectList('FightingDojo')).toEqual([
      { object: 6, index: TOGGLE.FIGHTING_DOJO_GIFT_1 }, { object: 7, index: TOGGLE.FIGHTING_DOJO_GIFT_2 },
    ]);
    const owners = Object.keys(file.mapFirst).filter(map => map !== 'PokemonTower7F' && toggleableObjectList(map).length > 0).sort();
    expect(owners).toEqual(['BillsHouse', 'BluesHouse', 'CeladonMansionRoofHouse', 'CeruleanCity', 'CeruleanMelaniesHouse', 'ChampionsRoom', 'FightingDojo', 'GameCorner', 'MrFujisHouse', 'MtMoon1F', 'MtMoonB2F', 'Museum1F', 'OaksLab', 'PalletTown',
      'PewterCity', 'PokemonMansion1F', 'PokemonMansion2F', 'PokemonMansion3F', 'PokemonMansionB1F', 'PokemonTower2F', 'PokemonTower3F', 'PokemonTower4F', 'PokemonTower5F', 'PokemonTower6F', 'RocketHideoutB1F', 'RocketHideoutB2F', 'RocketHideoutB3F', 'RocketHideoutB4F', 'Route12', 'Route15', 'Route16', 'Route2', 'Route22', 'Route24', 'Route25', 'Route4', 'Route9', 'SSAnne1FRooms', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnneB1FRooms', 'SafariZoneCenter', 'SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest',
      'SaffronCity', 'SeafoamIslands1F', 'SeafoamIslandsB1F', 'SeafoamIslandsB2F', 'SeafoamIslandsB3F', 'SeafoamIslandsB4F',
      'SilphCo10F', 'SilphCo11F', 'SilphCo1F', 'SilphCo2F', 'SilphCo3F', 'SilphCo4F', 'SilphCo5F',
      'SilphCo6F', 'SilphCo7F', 'SilphCo8F', 'SilphCo9F', 'VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F', 'ViridianCity', 'ViridianForest', 'ViridianGym', 'WardensHouse']);
    expect(owners.reduce((total, map) => total + toggleableObjectList(map).length, 0)
      + toggleableObjectList('PokemonTower7F').length).toBe(208); // I1 includes Viridian Gym's two existing cartridge rows; checkpoint-04a adds Victory Road's eleven (196 → 207); checkpoint-02 adds the Champion's OAK row (→ 208).
    expect(toggleableObjectList('CeladonMansionRoofHouse')).toEqual([{ object: 2, index: TOGGLE.CELADON_MANSION_EEVEE_GIFT }]);
    expect(toggleableObjectList('Route9')).toEqual([{ object: 10, index: 0x1d }]);
    expect(toggleableObjectList('Route12')).toEqual([
      { object: 1, index: 0x1e }, { object: 9, index: 0x1f }, { object: 10, index: 0x20 },
    ]);
    expect(toggleableObjectList('Route15')).toEqual([{ object: 11, index: TOGGLE.ROUTE_15_ITEM }]);
    expect(toggleableObjectList('SafariZoneCenter')).toEqual([{ object: 1, index: TOGGLE.SAFARI_ZONE_CENTER_ITEM }]);
    expect(toggleableObjectList('SafariZoneEast')).toEqual([
      { object: 1, index: TOGGLE.SAFARI_ZONE_EAST_ITEM_1 }, { object: 2, index: TOGGLE.SAFARI_ZONE_EAST_ITEM_2 },
      { object: 3, index: TOGGLE.SAFARI_ZONE_EAST_ITEM_3 }, { object: 4, index: TOGGLE.SAFARI_ZONE_EAST_ITEM_4 },
    ]);
    expect(toggleableObjectList('SafariZoneNorth')).toEqual([
      { object: 1, index: TOGGLE.SAFARI_ZONE_NORTH_ITEM_1 }, { object: 2, index: TOGGLE.SAFARI_ZONE_NORTH_ITEM_2 },
    ]);
    expect(toggleableObjectList('SafariZoneWest')).toEqual([
      { object: 1, index: TOGGLE.SAFARI_ZONE_WEST_ITEM_1 }, { object: 2, index: TOGGLE.SAFARI_ZONE_WEST_ITEM_2 },
      { object: 3, index: TOGGLE.SAFARI_ZONE_WEST_ITEM_3 }, { object: 4, index: TOGGLE.SAFARI_ZONE_WEST_ITEM_4 },
    ]);
    // H1 checkpoint-02a (data/maps/toggleable_objects.asm): B3F's objects 1 and 4 have no row, and its switches skip them.
    expect(toggleableObjectList('SeafoamIslands1F')).toEqual([{ object: 1, index: 0xdf }, { object: 2, index: 0xe0 }]);
    expect(toggleableObjectList('SeafoamIslandsB1F')).toEqual([{ object: 1, index: 0xe1 }, { object: 2, index: 0xe2 }]);
    expect(toggleableObjectList('SeafoamIslandsB2F')).toEqual([{ object: 1, index: 0xe3 }, { object: 2, index: 0xe4 }]);
    expect(toggleableObjectList('SeafoamIslandsB3F')).toEqual([
      { object: 2, index: 0xe5 }, { object: 3, index: 0xe6 }, { object: 5, index: 0xe7 }, { object: 6, index: 0xe8 },
    ]);
    expect(toggleableObjectList('SeafoamIslandsB4F')).toEqual([
      { object: 1, index: 0xe9 }, { object: 2, index: 0xea }, { object: 3, index: 0xeb },
    ]);
    expect(toggleableObjectList('Route24')).toEqual([{ object: 1, index: 0x25 }, { object: 8, index: 0x26 }]);
    expect(toggleableObjectList('MtMoon1F')).toEqual(Array.from({ length: 6 }, (_, n) =>
      ({ object: n + 8, index: 0x67 + n })));
    expect(toggleableObjectList('MtMoonB2F')).toEqual(Array.from({ length: 6 }, (_, n) =>
      ({ object: n + 2, index: 0x6d + n })).map((row, i) => ({ ...row, object: [2, 6, 7, 8, 9, 10][i] })));
    expect(toggleableObjectList('Route4')).toEqual([{ object: 3, index: 0x1c }]);
    expect(toggleableObjectList('CeruleanCity')).toEqual([
      { object: 1, index: 6 }, { object: 2, index: 7 }, { object: 6, index: 8 },
      { object: 10, index: 9 }, { object: 11, index: 10 },
    ]);
    expect(toggleableObjectList('CeruleanMelaniesHouse')).toEqual([{ object: 2, index: 0x34 }]);
    expect(toggleableObjectList('PokemonTower3F')).toEqual([{ object: 4, index: 0x3a }]);
    expect(toggleableObjectList('PokemonTower4F')).toEqual([
      { object: 4, index: 0x3b }, { object: 5, index: 0x3c }, { object: 6, index: 0x3d },
    ]);
    expect(toggleableObjectList('PokemonTower5F')).toEqual([{ object: 6, index: 0x3e }]);
    expect(toggleableObjectList('PokemonTower6F')).toEqual([{ object: 4, index: 0x3f }, { object: 5, index: 0x40 }]);
    expect(toggleableObjectList('PokemonTower7F')).toEqual([
      { object: 1, index: 0x41 }, { object: 2, index: 0x42 }, { object: 3, index: 0x43 },
    ]);
  });

  it('finds an object by its place, and an object without an entry is never hidden', () => {
    expect(toggleableObjectIndex('ViridianForest', 7)).toBe(0x64);
    expect(toggleableObjectIndex('ViridianForest', 1)).toBeNull();
    expect(toggleableObjectIndex('Route1', 1)).toBeNull();
    // New Game: Oak 1 (object 3) and Oak 2 (6) are OFF, the rival (1) and the ball (2) are ON
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(object => isObjectHidden('OaksLab', object))).toEqual([false, false, true, false, false, true, false, false]);
    restoreToggleableObjectFlags(new Array<number>(TOGGLEABLE_OBJECT_FLAG_BYTES).fill(0xff));
    expect(isObjectHidden('OaksLab', 7)).toBe(false); // the girl has no row
    expect(isObjectHidden('Route1', 1)).toBe(false);
    expect(isObjectHidden('ViridianCity', 5)).toBe(true);
    showObject(TOGGLE.LYING_OLD_MAN);
    expect([5, 7, 8].map(object => isObjectHidden('ViridianCity', object))).toEqual([false, true, true]);
  });

  it("throws before the data is loaded, and loading starts the flags as New Game's", async () => {
    vi.resetModules();
    const fresh = await import('./toggleable_objects');
    expect(hex(fresh.getToggleableObjectFlags())).toBe('00'.repeat(32));
    expect(() => fresh.toggleableObjectList('OaksLab')).toThrow('toggleable objects not loaded');
    expect(() => fresh.initializeToggleableObjectFlags()).toThrow('toggleable objects not loaded');
    expect(() => fresh.legacyToggleableObjectFlags([], noFlags)).toThrow('toggleable objects not loaded');
    await fresh.loadToggleableObjects();
    expect(hex(fresh.getToggleableObjectFlags())).toBe(NEW_GAME);
  });
});

describe('older saves (migration)', () => {
  const STORY_FLAGS = ['GOT_POKEDEX', 'BATTLED_RIVAL_IN_OAKS_LAB', 'GOT_STARTER', 'OAK_ASKED_TO_CHOOSE_MON',
    'COMPLETED_CATCH_TRAINING', 'SPAWNED_OLD_MAN_1', 'GOT_TOWN_MAP'];
  const owners = Object.keys(file.mapFirst).filter(map => file.mapFirst[map] !== null && !['Route24', 'Route25', 'BillsHouse'].includes(map));
  const npcsOf = Object.fromEntries(owners.map(map => [map, mapNpcs(map)]));
  /** overworld/story_state.ts's visibility rules as they stood before checkpoint-03b (commit 5742f34), with
   *  story/viridian_city.ts's viridianOldMenVisible. Frozen here as the migration's oracle; 03a ran this case
   *  against the live rules. A saved `Map:npcId` key hid its object before any rule ran. */
  function hiddenBefore03b(map: string, id: string, keys: readonly string[], flag: (name: string) => boolean): boolean {
    // Cerulean was not extracted in a pre-B2 save. Its new objects take ROM New Game defaults.
    if (map === 'CeruleanCity') return id === 'rival' || id === 'guard1';
    if (map === 'CeruleanMelaniesHouse') return false;
    // Lavender maps were absent from legacy saves; Mr Fuji's source row starts OFF until D5 owns the rescue flow.
    if (map === 'MrFujisHouse' && id === 'mr_fuji') return true;
    // Silph Co was absent from legacy hiddenObjects saves; its receptionist's ROM row starts OFF.
    if (map === 'SilphCo1F' && id === 'link_receptionist') return true;
    // Checkpoint-06a's floor was absent from old saves, so its OFF rows keep ROM defaults.
    if (map === 'RocketHideoutB4F' && ['james', 'jessie', 'silph_scope', 'lift_key'].includes(id)) return true;
    if (map === 'PokemonTower7F' && ['jessie', 'james'].includes(id)) return true;
    // Saffron's civilians begin OFF in the cartridge toggle table; older saves use those ROM defaults.
    if (map === 'SaffronCity' && ['scientist', 'silph_worker_m', 'silph_worker_f', 'gentleman', 'pidgeot', 'rocker'].includes(id)) return true;
    // I2 checkpoint-02: the Champion's room was absent from legacy saves; OAK's toggle row starts OFF (hidden) in ROM.
    if (map === 'ChampionsRoom' && id === 'oak') return true;
    // Checkpoint-03's 2F rival did not exist in older saves and starts hidden in ROM.
    if (map === 'SSAnne2F' && id === 'rival') return true;
    // Checkpoint-04's four objects did not exist in a pre-03b save. The cartridge starts them OFF,
    // and no story rule showed them, so migration's initial() leaves them hidden.
    if (map === 'MtMoonB2F' && (id === 'jessie' || id === 'james')) return true;
    if ((map === 'OaksLab' && id === 'prof2') || (map === 'BluesHouse' && id === 'daisy_walking')
      || (map === 'Route22' && (id === 'rival1' || id === 'rival2'))) return true;
    // H1 checkpoint-02a: the Seafoam floors were absent from old saves, so their OFF rows keep the ROM's defaults.
    if (map === 'SeafoamIslandsB1F' || map === 'SeafoamIslandsB2F' || map === 'SeafoamIslandsB4F') return id === 'boulder1' || id === 'boulder2';
    if (map === 'SeafoamIslandsB3F') return id === 'boulder5' || id === 'boulder6';
    if (keys.includes(`${map}:${id}`)) return true;
    let hidden = false;
    if (map === 'PalletTown' && id === 'prof') hidden = true;
    if (map === 'OaksLab' && id === 'prof' && !flag('GOT_STARTER')) hidden = true;
    if (map === 'ViridianCity') {
      if (id === 'oldman_blocking') hidden = flag('GOT_POKEDEX');
      if (id === 'oldman2') hidden = !(flag('GOT_POKEDEX') && !flag('COMPLETED_CATCH_TRAINING'));
      if (id === 'oldman1') hidden = !flag('SPAWNED_OLD_MAN_1');
    }
    if (map === 'OaksLab') {
      if (flag('GOT_POKEDEX')) {
        if (id === 'prof') hidden = false;
        if (id === 'item_ball' || id === 'rival' || id === 'pokedex1' || id === 'pokedex2') hidden = true;
      } else if (flag('BATTLED_RIVAL_IN_OAKS_LAB')) {
        if (id === 'prof') hidden = false;
        if (id === 'item_ball' || id === 'rival') hidden = true;
      } else if (flag('GOT_STARTER')) {
        if (id === 'prof') hidden = false;
        if (id === 'item_ball') hidden = true;
      } else if (flag('OAK_ASKED_TO_CHOOSE_MON')) {
        if (id === 'prof') hidden = false;
      } else if (id === 'prof') hidden = true;
    }
    if (map === 'BluesHouse' && id === 'town_map' && flag('GOT_TOWN_MAP')) hidden = true;
    return hidden;
  }
  function today(keys: string[], flags: string[]): string[] {
    const out: string[] = [];
    for (const map of owners) for (const npc of npcsOf[map]) {
      if (toggleableObjectIndex(map, npc.objectId) !== null) {
        out.push(`${map}:${npc.id}=${hiddenBefore03b(map, npc.id, keys, name => flags.includes(name)) ? 'off' : 'on'}`);
      }
    }
    return out;
  }
  function migrated(keys: string[], flags: string[]): string[] {
    restoreFlags(flags);
    restoreToggleableObjectFlags(legacyToggleableObjectFlags(keys, hasFlag));
    const out: string[] = [];
    for (const map of owners) for (const npc of npcsOf[map]) {
      if (toggleableObjectIndex(map, npc.objectId) !== null) out.push(`${map}:${npc.id}=${isObjectHidden(map, npc.objectId) ? 'off' : 'on'}`);
    }
    return out;
  }
  const subsets = Array.from({ length: 1 << STORY_FLAGS.length }, (_, bits) => STORY_FLAGS.filter((_flag, i) => bits & (1 << i)));

  it('the key table is every map NPC with a toggle row, plus the Route 22 rival the Gym hides', () => {
    const expected: Record<string, number> = { 'Route22:rival1': 0x23 };
    for (const map of owners) for (const npc of npcsOf[map]) {
      const index = toggleableObjectIndex(map, npc.objectId);
      if (index !== null) expected[`${map}:${npc.id}`] = index;
    }
    // prof2, walking Daisy and Route 22's second rival were never a saved hiddenObjects key.
    const arrived = ['BluesHouse:daisy_walking', 'OaksLab:prof2', 'Route22:rival2',
      // Legacy hiddenObjects saves predate Mt. Moon; new pickups use the cartridge's toggle flags.
      'MtMoon1F:potion1', 'MtMoon1F:moon_stone', 'MtMoon1F:rare_candy',
      'MtMoon1F:escape_rope', 'MtMoon1F:potion2', 'MtMoon1F:tm_water_gun'];
    arrived.push('MtMoonB2F:jessie', 'MtMoonB2F:james', 'MtMoonB2F:dome_fossil',
      'MtMoonB2F:helix_fossil', 'MtMoonB2F:hp_up', 'MtMoonB2F:tm_mega_punch');
    arrived.push('CeruleanCity:rival', 'CeruleanCity:rocket', 'CeruleanCity:guard1',
      'CeruleanCity:super_nerd3', 'CeruleanCity:guard2');
    arrived.push('CeruleanMelaniesHouse:bulbasaur');
    arrived.push('MrFujisHouse:mr_fuji'); // The newly extracted map has no legacy hiddenObjects key.
    arrived.push('PokemonTower2F:rival', 'PokemonTower3F:escape_rope', 'PokemonTower4F:elixer',
      'PokemonTower4F:awakening', 'PokemonTower4F:hp_up', 'PokemonTower5F:nugget',
      'PokemonTower6F:rare_candy', 'PokemonTower6F:x_accuracy'); // The new Tower maps had no keys in older saves.
    arrived.push('PokemonTower7F:jessie', 'PokemonTower7F:james', 'PokemonTower7F:mr_fuji');
    arrived.push('SSAnne1FRooms:tm_body_slam', 'SSAnneB1FRooms:ether', 'SSAnneB1FRooms:tm_rest', 'SSAnneB1FRooms:max_potion');
    arrived.push('SSAnne2F:rival', 'SSAnne2FRooms:max_ether', 'SSAnne2FRooms:rare_candy');
    arrived.push('Route16:snorlax'); // Route 16 was not present in saves from before its scenery extraction.
    arrived.push('Route12:snorlax', 'Route12:tm_pay_day', 'Route12:iron'); // Route 12's three pre-existing rows had no old save keys.
    arrived.push('Route15:tm_rage'); // Route15 did not exist in older saves.
    arrived.push('CeladonMansionRoofHouse:eevee'); // The new Mansion map had no legacy hiddenObjects key.
    arrived.push('GameCorner:rocket'); // This newly extracted map has no legacy hiddenObjects key.
    arrived.push('RocketHideoutB1F:escape_rope', 'RocketHideoutB1F:hyper_potion'); // The new B1F map has no legacy keys.
    arrived.push('RocketHideoutB2F:moon_stone', 'RocketHideoutB2F:nugget', 'RocketHideoutB2F:tm_horn_drill', 'RocketHideoutB2F:super_potion',
      'RocketHideoutB3F:tm_double_edge', 'RocketHideoutB3F:rare_candy'); // The new B2F/B3F item rows have no legacy keys.
    arrived.push('RocketHideoutB4F:giovanni', 'RocketHideoutB4F:james', 'RocketHideoutB4F:jessie', 'RocketHideoutB4F:hp_up',
      'RocketHideoutB4F:tm_razor_wind', 'RocketHideoutB4F:iron', 'RocketHideoutB4F:silph_scope', 'RocketHideoutB4F:lift_key');
    arrived.push('SafariZoneCenter:nugget'); // The existing cartridge toggle row was absent from legacy saves.
    arrived.push('SafariZoneEast:full_restore', 'SafariZoneEast:max_potion', 'SafariZoneEast:carbos', 'SafariZoneEast:tm_37',
      'SafariZoneNorth:protein', 'SafariZoneNorth:tm_40', 'SafariZoneWest:max_potion', 'SafariZoneWest:tm_32',
      'SafariZoneWest:max_revive', 'SafariZoneWest:gold_teeth'); // New Safari item-ball rows were not legacy keys.
    arrived.push('WardensHouse:rare_candy'); // The new Warden map has no legacy hiddenObjects key.
    arrived.push('ViridianGym:giovanni', 'ViridianGym:revive'); // The newly extracted map has no legacy hiddenObjects keys.
    arrived.push('SeafoamIslands1F:boulder1', 'SeafoamIslands1F:boulder2', 'SeafoamIslandsB1F:boulder1', 'SeafoamIslandsB1F:boulder2',
      'SeafoamIslandsB2F:boulder1', 'SeafoamIslandsB2F:boulder2', 'SeafoamIslandsB3F:boulder2', 'SeafoamIslandsB3F:boulder3',
      'SeafoamIslandsB3F:boulder5', 'SeafoamIslandsB3F:boulder6', 'SeafoamIslandsB4F:boulder1', 'SeafoamIslandsB4F:boulder2',
      'SeafoamIslandsB4F:articuno'); // H1 checkpoint-02a: the five Seafoam floors have no legacy hiddenObjects keys.
    arrived.push('FightingDojo:hitmonlee_ball', 'FightingDojo:hitmonchan_ball'); // The new Dojo map has no legacy hiddenObjects keys.
    arrived.push('SaffronCity:rocket1', 'SaffronCity:rocket2', 'SaffronCity:rocket3', 'SaffronCity:rocket4',
      'SaffronCity:rocket5', 'SaffronCity:rocket6', 'SaffronCity:rocket7', 'SaffronCity:scientist',
      'SaffronCity:silph_worker_m', 'SaffronCity:silph_worker_f', 'SaffronCity:gentleman', 'SaffronCity:pidgeot',
      'SaffronCity:rocker', 'SaffronCity:rocket8'); // The new map has no legacy hiddenObjects keys.
    arrived.push('SilphCo1F:link_receptionist',
      'SilphCo2F:silph_worker_f', 'SilphCo2F:scientist1', 'SilphCo2F:scientist2', 'SilphCo2F:rocket1', 'SilphCo2F:rocket2',
      'SilphCo3F:rocket', 'SilphCo3F:scientist', 'SilphCo3F:hyper_potion',
      'SilphCo4F:rocket1', 'SilphCo4F:scientist', 'SilphCo4F:rocket2', 'SilphCo4F:full_heal', 'SilphCo4F:max_revive', 'SilphCo4F:escape_rope',
      'SilphCo5F:rocket1', 'SilphCo5F:scientist', 'SilphCo5F:rocker', 'SilphCo5F:rocket2', 'SilphCo5F:tm_take_down', 'SilphCo5F:protein', 'SilphCo5F:card_key',
      'SilphCo6F:rocket1', 'SilphCo6F:scientist', 'SilphCo6F:rocket2', 'SilphCo6F:hp_up', 'SilphCo6F:x_accuracy',
      'SilphCo7F:rocket1', 'SilphCo7F:scientist', 'SilphCo7F:rocket2', 'SilphCo7F:rocket3', 'SilphCo7F:rival', 'SilphCo7F:calcium', 'SilphCo7F:tm_swords_dance',
      'SilphCo8F:rocket1', 'SilphCo8F:scientist', 'SilphCo8F:rocket2',
      'SilphCo9F:rocket1', 'SilphCo9F:scientist', 'SilphCo9F:rocket2',
      'SilphCo10F:rocket', 'SilphCo10F:scientist', 'SilphCo10F:silph_worker_f', 'SilphCo10F:tm_earthquake', 'SilphCo10F:rare_candy', 'SilphCo10F:carbos',
      'SilphCo11F:giovanni', 'SilphCo11F:james', 'SilphCo11F:rocket', 'SilphCo11F:jessie'); // New Silph maps were absent from old hiddenObjects saves.
    // H2 checkpoint-03a: the Mansion's ten item rows are new; no old save has their keys.
    arrived.push('PokemonMansion1F:escape_rope', 'PokemonMansion1F:carbos', 'PokemonMansion2F:calcium',
      'PokemonMansion3F:max_potion', 'PokemonMansion3F:iron', 'PokemonMansionB1F:rare_candy', 'PokemonMansionB1F:full_restore',
      'PokemonMansionB1F:tm_blizzard', 'PokemonMansionB1F:tm_solarbeam', 'PokemonMansionB1F:secret_key');
    // I1 checkpoint-04a: Victory Road's eleven toggle rows (1F 2, 2F 6, 3F 3) are new; no old save has their keys.
    arrived.push('VictoryRoad1F:tm_sky_attack', 'VictoryRoad1F:rare_candy',
      'VictoryRoad2F:moltres', 'VictoryRoad2F:tm_submission', 'VictoryRoad2F:full_heal', 'VictoryRoad2F:tm_mega_kick',
      'VictoryRoad2F:guard_spec', 'VictoryRoad2F:boulder3', 'VictoryRoad3F:max_revive', 'VictoryRoad3F:tm_explosion',
      'VictoryRoad3F:boulder4');
    arrived.push('ChampionsRoom:oak'); // I2 checkpoint-02: the Champion's room had no legacy hiddenObjects key.
    for (const key of arrived) expect(LEGACY_HIDDEN_OBJECT_TOGGLES[key], key).toBeUndefined();
    const legacy = { ...expected };
    arrived.push('Route9:tm_teleport'); // Route 9 did not exist in old hiddenObjects saves.
    for (const key of [...arrived, 'Route4:tm_whirlwind']) delete legacy[key]; // Old hiddenObjects saves predate Route 4 and Route 9.
    expect(Object.keys(legacy)).toHaveLength(20);
    expect(LEGACY_HIDDEN_OBJECT_TOGGLES).toEqual(legacy);
    expect(expected['OaksLab:prof2']).toBe(TOGGLE.OAKS_LAB_OAK_2);
    expect(expected['BluesHouse:daisy_walking']).toBe(TOGGLE.DAISY_WALKING);
    expect(expected['Route22:rival2']).toBe(TOGGLE.ROUTE_22_RIVAL_2);
  });

  it('a save with no events and no keys is New Game; the function leaves the live flags alone', () => {
    hideObject(0xff);
    const live = hex(getToggleableObjectFlags());
    expect(hex(legacyToggleableObjectFlags([], noFlags))).toBe(NEW_GAME);
    expect(hex(legacyToggleableObjectFlags(['ViridianForest:potion1'], () => true))).not.toBe(NEW_GAME);
    expect(hex(getToggleableObjectFlags())).toBe(live);
  });

  it("gives every toggled NPC the visibility story_state.ts gave it before 03b, for all 128 event combinations", () => {
    expect(subsets).toHaveLength(128);
    for (const flags of subsets) expect([flags.join(), migrated([], flags)]).toEqual([flags.join(), today([], flags)]);
    // the resting states the story passes through
    const state = (flags: string[]) => migrated([], flags).filter(row => /^(OaksLab|ViridianCity|BluesHouse|PalletTown):/.test(row)).sort();
    expect(state([])).toEqual(['BluesHouse:daisy=on', 'BluesHouse:daisy_walking=off', 'BluesHouse:town_map=on',
      'OaksLab:item_ball=on', 'OaksLab:pokedex1=on', 'OaksLab:pokedex2=on', 'OaksLab:prof2=off', 'OaksLab:prof=off',
      'OaksLab:rival=on', 'PalletTown:prof=off', 'ViridianCity:oldman1=off', 'ViridianCity:oldman2=off',
      'ViridianCity:oldman_blocking=on']);
    expect(state(['OAK_ASKED_TO_CHOOSE_MON'])).toContain('OaksLab:prof=on');
    expect(state(['OAK_ASKED_TO_CHOOSE_MON', 'GOT_STARTER', 'BATTLED_RIVAL_IN_OAKS_LAB', 'GOT_POKEDEX', 'GOT_TOWN_MAP'])).toEqual([
      'BluesHouse:daisy=on', 'BluesHouse:daisy_walking=off', 'BluesHouse:town_map=off', 'OaksLab:item_ball=off',
      'OaksLab:pokedex1=off', 'OaksLab:pokedex2=off', 'OaksLab:prof2=off', 'OaksLab:prof=on', 'OaksLab:rival=off',
      'PalletTown:prof=off', 'ViridianCity:oldman1=off',
      'ViridianCity:oldman2=on', 'ViridianCity:oldman_blocking=off']);
    expect(state(['GOT_POKEDEX', 'COMPLETED_CATCH_TRAINING', 'SPAWNED_OLD_MAN_1']).filter(row => row.startsWith('Viridian'))).toEqual([
      'ViridianCity:oldman1=on', 'ViridianCity:oldman2=off', 'ViridianCity:oldman_blocking=off']);
  });

  it('a saved key hides its object whatever the events say, as it did before', () => {
    for (const key of Object.keys(LEGACY_HIDDEN_OBJECT_TOGGLES).filter(key => key !== 'Route22:rival1')) {
      for (const flags of [subsets[0], subsets[127], subsets[0b0000101], subsets[0b0101001]]) {
        expect([key, flags.join(), migrated([key], flags)]).toEqual([key, flags.join(), today([key], flags)]);
      }
      expect(migrated([key], [])).toContain(`${key}=off`);
    }
    // the item balls, the Old Amber and both of the Gym's hides, as a real save holds them
    const keys = ['ViridianForest:potion1', 'Route2:hp_up', 'Museum1F:old_amber', 'PewterCity:youngster', 'Route22:rival1'];
    restoreToggleableObjectFlags(legacyToggleableObjectFlags(keys, noFlags));
    const off = Array.from({ length: 0x100 }, (_, index) => index).filter(isToggledOff);
    const newGame = file.states.map((row, index) => row.on ? -1 : index).filter(index => index >= 0);
    expect(off).toEqual([...new Set([...newGame, 0x64, 0x1b, TOGGLE.OLD_AMBER, TOGGLE.GYM_GUY, TOGGLE.ROUTE_22_RIVAL_1])].sort((a, b) => a - b));
    expect(() => legacyToggleableObjectFlags(['OaksLab:nobody'], noFlags)).toThrow('legacy hidden object OaksLab:nobody has no toggle');
  });
});
