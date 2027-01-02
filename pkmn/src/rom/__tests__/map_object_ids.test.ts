// V5c checkpoint-04 (note 93 §19): every extracted map NPC is its pret object_event, in that order.
// objectId is the 1-based sprite slot and the toggle table's object id. Facing comes from the movement bytes.
import { beforeAll, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NpcData } from '../../core/types';
import type { MapData, MapNpc } from '../extractors/maps';
import { objectFacing } from '../extractors/maps';
import type { ToggleableObjectsData } from '../extractors/toggleable_objects';
import { Npc } from '../../overworld/npc';
import { applyStoryNpcState } from '../../overworld/story_state';
import {
  TOGGLE, getToggleableObjectFlags, initializeToggleableObjectFlags, isObjectHidden,
  loadToggleableObjects, restoreToggleableObjectFlags,
} from '../../overworld/toggleable_objects';

beforeAll(async () => { await loadToggleableObjects(); });

const DATA = resolve(__dirname, '../../../data');
const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
const maps: MapData[] = readdirSync(resolve(DATA, 'maps')).map(file => JSON.parse(readFileSync(resolve(DATA, 'maps', file), 'utf8')));
const toggles: ToggleableObjectsData = JSON.parse(readFileSync(resolve(DATA, 'toggleable_objects.json'), 'utf8'));

interface PretObject {
  x: number;
  y: number;
  sprite: string;
  movement: 'WALK' | 'STAY';
  range: string;
}

/** pret's object_event list, in order. Sprite constant names differ from the engine's asset names. */
function pretObjects(name: string): PretObject[] {
  const asm = readFileSync(resolve(REFS, `data/maps/objects/${name}.asm`), 'utf8');
  return [...asm.matchAll(/^\s*object_event\s+(\d+),\s*(\d+),\s*(\w+),\s*(WALK|STAY),\s*(\w+)/gm)].map(m => ({
    x: Number(m[1]), y: Number(m[2]), sprite: m[3], movement: m[4] as 'WALK' | 'STAY', range: m[5],
  }));
}

function expectFacing(npc: MapNpc, object: PretObject): void {
  const range = object.range === '1' ? 'UP_DOWN' : object.range; // SummerBeachHouse.asm:24 writes the number, not the name.
  const fixed = ['UP', 'DOWN', 'LEFT', 'RIGHT'].includes(range) ? range.toLowerCase() : undefined;
  const axis = range === 'UP_DOWN' || range === 'LEFT_RIGHT' ? range.toLowerCase() : undefined;
  expect([npc.movement, npc.direction, npc.walkDir]).toEqual([
    object.movement === 'WALK' ? 'walk' : 'stay',
    object.movement === 'STAY' ? fixed : undefined,
    object.movement === 'WALK' ? axis : undefined,
  ]);
}

it('every NPC of all 216 maps is its pret object_event, once, in ROM order', () => {
  expect(maps).toHaveLength(216); // I2 checkpoint-01 adds nine objects in the lobby and first three rooms; checkpoint-02 adds Lance and the Champion's two.
  let npcs = 0;
  for (const map of maps) {
    const objects = pretObjects(map.name);
    expect(map.npcs.map(npc => npc.objectId), map.name).toEqual(objects.map((_, i) => i + 1));
    map.npcs.forEach((npc, i) => {
      npcs++;
      const object = objects[i];
      expect([map.name, npc.id, npc.x, npc.y]).toEqual([map.name, npc.id, object.x, object.y]);
      expectFacing(npc, object);
    });
  }
  expect(npcs).toBe(911); // I2 checkpoint-01 adds six lobby people and one trainer in each room (899 → 908); checkpoint-02 adds Lance, the rival and OAK (→ 911).
});

it('pins Oak\'s Lab, Viridian, Blue\'s House and Route 22, including the four objects that arrived hidden', () => {
  const ids = (name: string) => maps.find(m => m.name === name)!.npcs.map(npc => [npc.id, npc.objectId]);
  expect(ids('OaksLab')).toEqual([['rival', 1], ['item_ball', 2], ['prof', 3], ['pokedex1', 4], ['pokedex2', 5],
    ['prof2', 6], ['girl', 7], ['scientist1', 8], ['scientist2', 9]]);
  expect(ids('ViridianCity')).toEqual([['youngster1', 1], ['gambler1', 2], ['youngster2', 3], ['girl1', 4],
    ['oldman_blocking', 5], ['fisher1', 6], ['oldman1', 7], ['oldman2', 8]]);
  expect(ids('BluesHouse')).toEqual([['daisy', 1], ['daisy_walking', 2], ['town_map', 3]]);
  expect(ids('Route22')).toEqual([['rival1', 1], ['rival2', 2]]);
  expect(ids('ViridianGym')).toEqual([
    ['giovanni', 1], ['cooltrainer_m1', 2], ['hiker1', 3], ['rocker1', 4], ['hiker2', 5],
    ['cooltrainer_m2', 6], ['hiker3', 7], ['rocker2', 8], ['cooltrainer_m3', 9], ['gym_guide', 10], ['revive', 11],
  ]);

  const lab = maps.find(m => m.name === 'OaksLab')!.npcs;
  expect(lab.find(n => n.id === 'prof2')).toMatchObject({ sprite: 'prof', x: 5, y: 10, movement: 'stay', direction: 'up', objectId: 6 });
  const house = maps.find(m => m.name === 'BluesHouse')!.npcs;
  expect(house.find(n => n.id === 'daisy_walking')).toMatchObject({ sprite: 'daisy', x: 6, y: 4, movement: 'walk', walkDir: 'up_down', objectId: 2 });
  const route = maps.find(m => m.name === 'Route22')!.npcs;
  expect(route.map(n => ({ id: n.id, sprite: n.sprite, x: n.x, y: n.y, movement: n.movement, direction: n.direction, objectId: n.objectId })))
    .toEqual([
      { id: 'rival1', sprite: 'blue', x: 25, y: 5, movement: 'stay', direction: undefined, objectId: 1 },
      { id: 'rival2', sprite: 'blue', x: 25, y: 5, movement: 'stay', direction: undefined, objectId: 2 },
    ]);
});

it('each current-map toggle row finds its object by objectId', () => {
  const ids: Record<string, number> = Object.fromEntries(maps.map(m => [m.name, -1]));
  const mapIdOf = (name: string): number => {
    const first = toggles.mapFirst[name];
    return first === null || first === undefined ? -1 : toggles.states[first].map;
  };
  for (const name of Object.keys(ids)) ids[name] = mapIdOf(name);
  const found: string[] = [], missing: string[] = [];
  for (const map of maps) {
    if (ids[map.name] < 0) continue;
    for (let i = toggles.mapFirst[map.name]!; i < toggles.states.length && toggles.states[i].map === ids[map.name]; i++) {
      const npc = map.npcs.find(n => n.objectId === toggles.states[i].object);
      (npc ? found : missing).push(`${map.name}:${toggles.states[i].object}${npc ? `=${npc.id}` : ''}`);
    }
  }
  expect(missing.sort()).toEqual(['SaffronCity:15', 'SilphCo7F:12']); // Yellow keeps these unused toggle rows without objects.
  expect(found.sort()).toEqual([
    'BillsHouse:1=bill_pokemon', 'BillsHouse:2=bill1', 'BillsHouse:3=bill2',
    'BluesHouse:1=daisy', 'BluesHouse:2=daisy_walking', 'BluesHouse:3=town_map',
    'CeladonMansionRoofHouse:2=eevee', 'Museum1F:5=old_amber',
    'CeruleanCity:1=rival', 'CeruleanCity:2=rocket', 'CeruleanCity:6=guard1',
    'CeruleanCity:10=super_nerd3', 'CeruleanCity:11=guard2',
    'CeruleanMelaniesHouse:2=bulbasaur', 'ChampionsRoom:2=oak', 'FightingDojo:6=hitmonlee_ball', 'FightingDojo:7=hitmonchan_ball',
    'GameCorner:11=rocket', 'MrFujisHouse:5=mr_fuji',
    'OaksLab:1=rival', 'OaksLab:2=item_ball', 'OaksLab:3=prof', 'OaksLab:4=pokedex1', 'OaksLab:5=pokedex2',
    'MtMoon1F:8=potion1', 'MtMoon1F:9=moon_stone', 'MtMoon1F:10=rare_candy',
    'MtMoon1F:11=escape_rope', 'MtMoon1F:12=potion2', 'MtMoon1F:13=tm_water_gun',
    'MtMoonB2F:2=jessie', 'MtMoonB2F:6=james', 'MtMoonB2F:7=dome_fossil',
    'MtMoonB2F:8=helix_fossil', 'MtMoonB2F:9=hp_up', 'MtMoonB2F:10=tm_mega_punch',
    'OaksLab:6=prof2', 'PalletTown:1=prof', 'PewterCity:3=super_nerd1', 'PewterCity:5=youngster',
    'PokemonMansion1F:2=escape_rope', 'PokemonMansion1F:3=carbos', 'PokemonMansion2F:2=calcium',
    'PokemonMansion3F:3=max_potion', 'PokemonMansion3F:4=iron',
    'PokemonMansionB1F:3=rare_candy', 'PokemonMansionB1F:4=full_restore', 'PokemonMansionB1F:5=tm_blizzard',
    'PokemonMansionB1F:6=tm_solarbeam', 'PokemonMansionB1F:8=secret_key',
    'PokemonTower2F:1=rival',
    'PokemonTower3F:4=escape_rope', 'PokemonTower4F:4=elixer', 'PokemonTower4F:5=awakening', 'PokemonTower4F:6=hp_up',
    'PokemonTower5F:6=nugget', 'PokemonTower6F:4=rare_candy', 'PokemonTower6F:5=x_accuracy',
    'PokemonTower7F:1=jessie', 'PokemonTower7F:2=james', 'PokemonTower7F:3=mr_fuji', 'Route12:1=snorlax', 'Route12:9=tm_pay_day', 'Route12:10=iron', 'Route15:11=tm_rage', 'Route16:7=snorlax',
    'RocketHideoutB1F:6=escape_rope', 'RocketHideoutB1F:7=hyper_potion',
    'RocketHideoutB2F:2=moon_stone', 'RocketHideoutB2F:3=nugget',
    'RocketHideoutB2F:4=tm_horn_drill', 'RocketHideoutB2F:5=super_potion',
    'RocketHideoutB3F:3=tm_double_edge', 'RocketHideoutB3F:4=rare_candy',
    'RocketHideoutB4F:1=giovanni', 'RocketHideoutB4F:2=james', 'RocketHideoutB4F:3=jessie',
    'RocketHideoutB4F:5=hp_up', 'RocketHideoutB4F:6=tm_razor_wind', 'RocketHideoutB4F:7=iron',
    'RocketHideoutB4F:8=silph_scope', 'RocketHideoutB4F:9=lift_key',
    'Route22:1=rival1', 'Route22:2=rival2', 'Route24:1=cooltrainer_m1', 'Route24:8=tm_thunder_wave',
    'Route25:10=tm_seismic_toss',
    'Route2:1=moon_stone', 'Route2:2=hp_up', 'Route4:3=tm_whirlwind', 'Route9:10=tm_teleport',
    'SSAnne1FRooms:10=tm_body_slam', 'SSAnne2F:2=rival', 'SSAnne2FRooms:6=max_ether', 'SSAnne2FRooms:9=rare_candy',
    'SSAnneB1FRooms:9=ether', 'SSAnneB1FRooms:10=tm_rest', 'SSAnneB1FRooms:11=max_potion',
    'SafariZoneCenter:1=nugget',
    'SafariZoneEast:1=full_restore', 'SafariZoneEast:2=max_potion', 'SafariZoneEast:3=carbos', 'SafariZoneEast:4=tm_37',
    'SafariZoneNorth:1=protein', 'SafariZoneNorth:2=tm_40',
    'SafariZoneWest:1=max_potion', 'SafariZoneWest:2=tm_32', 'SafariZoneWest:3=max_revive', 'SafariZoneWest:4=gold_teeth',
    'SaffronCity:1=rocket1', 'SaffronCity:2=rocket2', 'SaffronCity:3=rocket3', 'SaffronCity:4=rocket4',
    'SaffronCity:5=rocket5', 'SaffronCity:6=rocket6', 'SaffronCity:7=rocket7', 'SaffronCity:8=scientist',
    'SaffronCity:9=silph_worker_m', 'SaffronCity:10=silph_worker_f', 'SaffronCity:11=gentleman',
    'SaffronCity:12=pidgeot', 'SaffronCity:13=rocker', 'SaffronCity:14=rocket8',
    // H1 checkpoint-02a: the five floors' thirteen toggle rows (B3F's objects 2, 3, 5 and 6; ARTICUNO on B4F's object 3).
    'SeafoamIslands1F:1=boulder1', 'SeafoamIslands1F:2=boulder2',
    'SeafoamIslandsB1F:1=boulder1', 'SeafoamIslandsB1F:2=boulder2',
    'SeafoamIslandsB2F:1=boulder1', 'SeafoamIslandsB2F:2=boulder2',
    'SeafoamIslandsB3F:2=boulder2', 'SeafoamIslandsB3F:3=boulder3', 'SeafoamIslandsB3F:5=boulder5', 'SeafoamIslandsB3F:6=boulder6',
    'SeafoamIslandsB4F:1=boulder1', 'SeafoamIslandsB4F:2=boulder2', 'SeafoamIslandsB4F:3=articuno',
    'SilphCo1F:1=link_receptionist',
    'SilphCo2F:1=silph_worker_f', 'SilphCo2F:2=scientist1', 'SilphCo2F:3=scientist2',
    'SilphCo2F:4=rocket1', 'SilphCo2F:5=rocket2',
    'SilphCo3F:2=rocket', 'SilphCo3F:3=scientist', 'SilphCo3F:4=hyper_potion',
    'SilphCo4F:2=rocket1', 'SilphCo4F:3=scientist', 'SilphCo4F:4=rocket2',
    'SilphCo4F:5=full_heal', 'SilphCo4F:6=max_revive', 'SilphCo4F:7=escape_rope',
    'SilphCo5F:2=rocket1', 'SilphCo5F:3=scientist', 'SilphCo5F:4=rocker', 'SilphCo5F:5=rocket2',
    'SilphCo5F:6=tm_take_down', 'SilphCo5F:7=protein', 'SilphCo5F:8=card_key',
    'SilphCo6F:6=rocket1', 'SilphCo6F:7=scientist', 'SilphCo6F:8=rocket2', 'SilphCo6F:9=hp_up', 'SilphCo6F:10=x_accuracy',
    'SilphCo7F:5=rocket1', 'SilphCo7F:6=scientist', 'SilphCo7F:7=rocket2', 'SilphCo7F:8=rocket3', 'SilphCo7F:9=rival',
    'SilphCo7F:10=calcium', 'SilphCo7F:11=tm_swords_dance',
    'SilphCo8F:2=rocket1', 'SilphCo8F:3=scientist', 'SilphCo8F:4=rocket2',
    'SilphCo9F:2=rocket1', 'SilphCo9F:3=scientist', 'SilphCo9F:4=rocket2',
    'SilphCo10F:1=rocket', 'SilphCo10F:2=scientist', 'SilphCo10F:3=silph_worker_f',
    'SilphCo10F:4=tm_earthquake', 'SilphCo10F:5=rare_candy', 'SilphCo10F:6=carbos',
    'SilphCo11F:3=giovanni', 'SilphCo11F:4=james', 'SilphCo11F:5=rocket', 'SilphCo11F:6=jessie',
    'WardensHouse:2=rare_candy', 'ViridianGym:1=giovanni', 'ViridianGym:11=revive',
    'ViridianCity:5=oldman_blocking', 'ViridianCity:7=oldman1', 'ViridianCity:8=oldman2',
    'ViridianForest:7=potion1', 'ViridianForest:8=potion2', 'ViridianForest:9=poke_ball',
    // I1 checkpoint-04a: Victory Road's eleven toggle rows (1F 2, 2F 6 with its boulder at object 13, 3F 3 with its boulder at 10).
    'VictoryRoad1F:3=tm_sky_attack', 'VictoryRoad1F:4=rare_candy',
    'VictoryRoad2F:6=moltres', 'VictoryRoad2F:7=tm_submission', 'VictoryRoad2F:8=full_heal', 'VictoryRoad2F:9=tm_mega_kick',
    'VictoryRoad2F:10=guard_spec', 'VictoryRoad2F:13=boulder3',
    'VictoryRoad3F:5=max_revive', 'VictoryRoad3F:6=tm_explosion', 'VictoryRoad3F:10=boulder4',
  ].sort());
});

function live(data: MapNpc): Npc {
  if (data.movement !== 'stay' && data.movement !== 'walk') throw new Error(`${data.id}: movement ${data.movement}`);
  return new Npc({ ...data, movement: data.movement } as NpcData);
}

it('a fixed facing starts there, and STAY NONE keeps the random-turn bytes', () => {
  const npc = (map: string, id: string): Npc => live(maps.find(m => m.name === map)!.npcs.find(n => n.id === id)!);
  // Route 1's two constrained walkers, the Pokécenter gentleman, Viridian's two STAY NONE men, the Lab and the house.
  expect(npc('Route1', 'youngster1').movement.wanders).toBe(true);
  expect(npc('Route1', 'youngster1').data.walkDir).toBe('up_down');
  expect(npc('Route1', 'youngster2').data.walkDir).toBe('left_right');
  expect(npc('ViridianPokecenter', 'gentleman1').data.walkDir).toBe('up_down');
  for (const id of ['oldman_blocking', 'oldman2']) {
    const man = npc('ViridianCity', id);
    expect(man.movement.fixedFacing).toBeNull();
    expect(man.movement.wanders).toBe(false);
    expect(man.direction).toBe('down');
  }
  expect(npc('OaksLab', 'prof').direction).toBe('down');
  expect(npc('OaksLab', 'prof2').direction).toBe('up');
  for (const id of ['item_ball', 'pokedex1', 'pokedex2', 'rival']) expect(npc('OaksLab', id).movement.fixedFacing).toBeNull();
  expect(npc('BluesHouse', 'daisy').direction).toBe('right');
  expect(npc('BluesHouse', 'daisy_walking').data.walkDir).toBe('up_down');
  expect(npc('BluesHouse', 'town_map').movement.fixedFacing).toBeNull();
  expect(npc('Route22', 'rival1').movement.fixedFacing).toBeNull();
  expect(npc('WardensHouse', 'boulder').movementByte2).toBe(0x10);
  expect(npc('WardensHouse', 'boulder').data.movementByte2).toBe(0x10);
});

it('New Game and a reloaded save hide OAK2, walking Daisy and both Route 22 rivals', () => {
  initializeToggleableObjectFlags();
  const enter = (name: string): Npc[] => {
    const npcs = maps.find(m => m.name === name)!.npcs.map(data => live(data));
    applyStoryNpcState(name, npcs);
    return npcs;
  };
  const hiddenOf = (name: string, id: string, list = enter(name)): boolean => list.find(n => n.data.id === id)!.hidden;
  expect(hiddenOf('OaksLab', 'prof2')).toBe(true);
  expect(hiddenOf('BluesHouse', 'daisy_walking')).toBe(true);
  expect(hiddenOf('Route22', 'rival1')).toBe(true);
  expect(hiddenOf('Route22', 'rival2')).toBe(true);
  // No toggle row: they stay present. Oak 1 is OFF at New Game; the girl is not.
  const lab = enter('OaksLab');
  expect(lab.find(n => n.data.id === 'girl')!.hidden).toBe(false);
  expect(lab.find(n => n.data.id === 'scientist1')!.hidden).toBe(false);
  expect(lab.find(n => n.data.id === 'prof')!.hidden).toBe(true);
  expect(lab.map(n => n.data.objectId)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(isObjectHidden('OaksLab', 6)).toBe(true);
  expect(isObjectHidden('BluesHouse', 2)).toBe(true);
  expect([TOGGLE.OAKS_LAB_OAK_2, TOGGLE.DAISY_WALKING, TOGGLE.ROUTE_22_RIVAL_1, TOGGLE.ROUTE_22_RIVAL_2])
    .toEqual([0x30, 0x29, 0x23, 0x24]);

  // A save that already has the flags, then a map reload (debug warp and CONTINUE both call applyStoryNpcState).
  const saved = getToggleableObjectFlags();
  initializeToggleableObjectFlags();
  restoreToggleableObjectFlags(saved);
  const again = enter('OaksLab');
  expect(again.find(n => n.data.id === 'prof2')!.hidden).toBe(true);
  expect(again.find(n => n.data.id === 'rival')!.data.objectId).toBe(1);
  expect(enter('BluesHouse').find(n => n.data.id === 'daisy_walking')!.hidden).toBe(true);
  expect(enter('Route22').every(n => n.hidden)).toBe(true);
  expect(enter('ViridianCity').find(n => n.data.id === 'oldman2')!.data.objectId).toBe(8);
});

it('keeps raw STAY movement byte 2 while rejecting invalid movement and WALK ranges', () => {
  expect(objectFacing('Route1', 1, 0xfe, 0x01)).toEqual({ movement: 'walk', walkDir: 'up_down' });
  expect(objectFacing('OaksLab', 6, 0xff, 0xd1)).toEqual({ movement: 'stay', direction: 'up' });
  expect(objectFacing('Route22', 1, 0xff, 0xff)).toEqual({ movement: 'stay' });
  expect(() => objectFacing('Route1', 2, 0xfe, 0xd0)).toThrow('Route1 object 2: WALK range $d0');
  expect(objectFacing('WardensHouse', 3, 0xff, 0x10)).toEqual({ movement: 'stay', movementByte2: 0x10 });
  expect(objectFacing('ViridianCity', 5, 0xff, 0x01)).toEqual({ movement: 'stay', movementByte2: 0x01 });
  expect(() => objectFacing('OaksLab', 3, 0x10, 0x00)).toThrow('OaksLab object 3: movement $10 is not WALK or STAY');
});
