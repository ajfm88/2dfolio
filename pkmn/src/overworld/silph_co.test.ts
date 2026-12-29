// G1 checkpoint-03: the extracted Silph Co floors, elevator, object tables and gate blocks.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { MapData } from '../core';
import type { ToggleableObjectsData } from '../rom/extractors/toggleable_objects';
import { SILPH_CO_DOORS } from './silph_co_doors';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as ToggleableObjectsData;

const warps: Record<string, readonly (readonly [number, number, string, number])[]> = {
  SilphCo1F: [[10,17,'SaffronCity',5],[11,17,'SaffronCity',5],[26,0,'SilphCo2F',0],[20,0,'SilphCoElevator',0],[16,10,'SilphCo3F',6]],
  SilphCo2F: [[24,0,'SilphCo1F',2],[26,0,'SilphCo3F',0],[20,0,'SilphCoElevator',0],[3,3,'SilphCo3F',6],[13,3,'SilphCo8F',4],[27,15,'SilphCo8F',5],[9,15,'SilphCo6F',4]],
  SilphCo3F: [[26,0,'SilphCo2F',1],[24,0,'SilphCo4F',0],[20,0,'SilphCoElevator',0],[23,11,'SilphCo3F',9],[3,3,'SilphCo5F',5],[3,15,'SilphCo5F',6],[27,3,'SilphCo2F',3],[3,11,'SilphCo9F',3],[11,11,'SilphCo7F',4],[27,15,'SilphCo3F',3]],
  SilphCo4F: [[24,0,'SilphCo3F',1],[26,0,'SilphCo5F',1],[20,0,'SilphCoElevator',0],[11,7,'SilphCo10F',3],[17,3,'SilphCo6F',3],[3,15,'SilphCo10F',4],[17,11,'SilphCo10F',5]],
  SilphCo5F: [[24,0,'SilphCo6F',1],[26,0,'SilphCo4F',1],[20,0,'SilphCoElevator',0],[27,3,'SilphCo7F',5],[9,15,'SilphCo9F',4],[11,5,'SilphCo3F',4],[3,15,'SilphCo3F',5]],
  SilphCo6F: [[16,0,'SilphCo7F',1],[14,0,'SilphCo5F',0],[18,0,'SilphCoElevator',0],[3,3,'SilphCo4F',4],[23,3,'SilphCo2F',6]],
  SilphCo7F: [[16,0,'SilphCo8F',1],[22,0,'SilphCo6F',0],[18,0,'SilphCoElevator',0],[5,7,'SilphCo11F',3],[5,3,'SilphCo3F',8],[21,15,'SilphCo5F',3]],
  SilphCo8F: [[16,0,'SilphCo9F',1],[14,0,'SilphCo7F',0],[18,0,'SilphCoElevator',0],[3,11,'SilphCo8F',6],[3,15,'SilphCo2F',4],[11,5,'SilphCo2F',5],[11,9,'SilphCo8F',3]],
  SilphCo9F: [[14,0,'SilphCo10F',0],[16,0,'SilphCo8F',0],[18,0,'SilphCoElevator',0],[9,3,'SilphCo3F',7],[17,15,'SilphCo5F',4]],
  SilphCo10F: [[8,0,'SilphCo9F',0],[10,0,'SilphCo11F',0],[12,0,'SilphCoElevator',0],[9,11,'SilphCo4F',3],[13,15,'SilphCo4F',5],[13,7,'SilphCo4F',6]],
  SilphCo11F: [[9,0,'SilphCo10F',1],[13,0,'SilphCoElevator',0],[5,5,'SaffronCity',9],[3,2,'SilphCo7F',3]],
  SilphCoElevator: [[1,3,'UnknownMap_237',0],[2,3,'UnknownMap_237',0]],
};

const objects: Record<string, readonly (readonly unknown[])[]> = {
  SilphCo1F: [['link_receptionist',1,1,4,2,'link_receptionist','down',undefined,undefined,undefined,undefined]],
  SilphCo2F: [['silph_worker_f',1,1,10,1,'silph_worker_f','up',undefined,undefined,undefined,undefined],['scientist1',2,2,5,12,'scientist','down','SCIENTIST',1,3,undefined],['scientist2',3,3,24,13,'scientist','left','SCIENTIST',2,4,undefined],['rocket1',4,4,16,11,'rocket','up','ROCKET',22,3,undefined],['rocket2',5,5,24,7,'rocket','up','ROCKET',23,3,undefined]],
  SilphCo3F: [['silph_worker_m',1,1,24,8,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['rocket',2,2,20,7,'rocket','left','ROCKET',24,2,undefined],['scientist',3,3,7,9,'scientist','down','SCIENTIST',3,3,undefined],['hyper_potion',4,4,8,5,'poke_ball',undefined,undefined,undefined,undefined,'HYPER_POTION']],
  SilphCo4F: [['silph_worker_m',1,1,6,2,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['rocket1',2,2,9,14,'rocket','right','ROCKET',25,4,undefined],['scientist',3,3,14,6,'scientist','left','SCIENTIST',4,3,undefined],['rocket2',4,4,26,10,'rocket','up','ROCKET',26,4,undefined],['full_heal',5,5,3,9,'poke_ball',undefined,undefined,undefined,undefined,'FULL_HEAL'],['max_revive',6,6,4,7,'poke_ball',undefined,undefined,undefined,undefined,'MAX_REVIVE'],['escape_rope',7,7,5,8,'poke_ball',undefined,undefined,undefined,undefined,'ESCAPE_ROPE']],
  SilphCo5F: [['silph_worker_m',1,1,13,9,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['rocket1',2,2,8,16,'rocket','right','ROCKET',27,1,undefined],['scientist',3,3,8,3,'scientist','right','SCIENTIST',5,2,undefined],['rocker',4,4,18,10,'rocker','up','JUGGLER',0,4,undefined],['rocket2',5,5,28,4,'rocket','up','ROCKET',28,3,undefined],['tm_take_down',6,6,2,13,'poke_ball',undefined,undefined,undefined,undefined,'TM09'],['protein',7,7,4,6,'poke_ball',undefined,undefined,undefined,undefined,'PROTEIN'],['card_key',8,8,21,16,'poke_ball',undefined,undefined,undefined,undefined,'CARD_KEY'],['pokemon_report1',9,9,22,12,'clipboard',undefined,undefined,undefined,undefined,undefined],['pokemon_report2',10,10,25,10,'clipboard',undefined,undefined,undefined,undefined,undefined],['pokemon_report3',11,11,24,6,'clipboard',undefined,undefined,undefined,undefined,undefined]],
  SilphCo6F: [['silph_worker_m1',1,1,10,6,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['silph_worker_m2',2,2,20,6,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['silph_worker_f1',3,3,21,6,'silph_worker_f','down',undefined,undefined,undefined,undefined],['silph_worker_f2',4,4,11,10,'silph_worker_f','right',undefined,undefined,undefined,undefined],['silph_worker_m3',5,5,18,13,'silph_worker_m','up',undefined,undefined,undefined,undefined],['rocket1',6,6,17,3,'rocket','right','ROCKET',29,2,undefined],['scientist',7,7,7,8,'scientist','down','SCIENTIST',6,3,undefined],['rocket2',8,8,14,15,'rocket','left','ROCKET',30,2,undefined],['hp_up',9,9,3,12,'poke_ball',undefined,undefined,undefined,undefined,'HP_UP'],['x_accuracy',10,10,2,15,'poke_ball',undefined,undefined,undefined,undefined,'X_ACCURACY']],
  SilphCo7F: [['silph_worker_m1',1,1,1,5,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['silph_worker_m2',2,2,13,13,'silph_worker_m','up',undefined,undefined,undefined,undefined],['silph_worker_m3',3,3,7,10,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['silph_worker_m4',4,4,10,8,'silph_worker_f',undefined,undefined,undefined,undefined,undefined],['rocket1',5,5,13,1,'rocket','down','ROCKET',31,2,undefined],['scientist',6,6,2,13,'scientist','down','SCIENTIST',7,3,undefined],['rocket2',7,7,20,2,'rocket','left','ROCKET',32,3,undefined],['rocket3',8,8,19,14,'rocket','right','ROCKET',33,4,undefined],['rival',9,9,3,7,'blue','up',undefined,undefined,undefined,undefined],['calcium',10,10,1,9,'poke_ball',undefined,undefined,undefined,undefined,'CALCIUM'],['tm_swords_dance',11,11,24,11,'poke_ball',undefined,undefined,undefined,undefined,'TM03']],
  SilphCo8F: [['silph_worker_m',1,1,4,2,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['rocket1',2,2,19,2,'rocket','left','ROCKET',34,4,undefined],['scientist',3,3,10,2,'scientist','down','SCIENTIST',8,4,undefined],['rocket2',4,4,12,15,'rocket','right','ROCKET',35,4,undefined]],
  SilphCo9F: [['nurse',1,1,3,14,'nurse','down',undefined,undefined,undefined,undefined],['rocket1',2,2,2,4,'rocket','up','ROCKET',36,4,undefined],['scientist',3,3,21,13,'scientist','down','SCIENTIST',9,2,undefined],['rocket2',4,4,13,16,'rocket','up','ROCKET',37,4,undefined]],
  SilphCo10F: [['rocket',1,1,1,9,'rocket','right','ROCKET',38,3,undefined],['scientist',2,2,10,2,'scientist','left','SCIENTIST',10,4,undefined],['silph_worker_f',3,3,9,15,'silph_worker_f',undefined,undefined,undefined,undefined,undefined],['tm_earthquake',4,4,2,12,'poke_ball',undefined,undefined,undefined,undefined,'TM26'],['rare_candy',5,5,4,14,'poke_ball',undefined,undefined,undefined,undefined,'RARE_CANDY'],['carbos',6,6,5,11,'poke_ball',undefined,undefined,undefined,undefined,'CARBOS']],
  SilphCo11F: [['silph_president',1,1,7,5,'silph_president','down',undefined,undefined,undefined,undefined],['beauty',2,2,10,5,'beauty','down',undefined,undefined,undefined,undefined],['giovanni',3,3,6,9,'giovanni','down',undefined,undefined,undefined,undefined],['james',4,4,2,8,'james','up',undefined,undefined,undefined,undefined],['rocket',5,5,15,9,'rocket','up','ROCKET',39,3,undefined],['jessie',6,6,3,8,'jessie','up',undefined,undefined,undefined,undefined]],
  SilphCoElevator: [],
};

it('extracts all twelve Silph Co headers, warps, object slots, toggle rows and hidden items', () => {
  const names = Object.keys(warps);
  expect(Object.keys(warps)).toHaveLength(12);
  for (const name of names) {
    const data = map(name);
    expect(data).toMatchObject({ name, width: name === 'SilphCo10F' ? 8 : name === 'SilphCo11F' ? 9 : name === 'SilphCoElevator' ? 2
      : ['SilphCo6F','SilphCo7F','SilphCo8F','SilphCo9F'].includes(name) ? 13 : 15,
      height: name === 'SilphCoElevator' ? 2 : 9,
      tileset: name === 'SilphCoElevator' ? 'LOBBY' : name === 'SilphCo11F' ? 'INTERIOR' : 'FACILITY', connections: [],
      borderBlock: name === 'SilphCoElevator' ? 0x0f : name === 'SilphCo11F' ? 0x0d : 0x2e,
      signs: name === 'SilphCoElevator' ? [{ x: 3, y: 0, textId: 1, text: '' }] : [] });
    expect(data.warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId]), name).toEqual(warps[name]);
    const actual = data.npcs.map(npc => [npc.id, npc.textId, npc.objectId, npc.x, npc.y, npc.sprite,
      npc.direction, npc.trainerClass, npc.trainerParty, npc.sightRange, npc.item]);
    expect(actual, name).toEqual(objects[name]);
    // SilphCo10F.asm:24 is the only WALK in the building, and it is ANY_DIR: no walkDir.
    expect(data.npcs.filter(npc => npc.movement !== 'stay').map(npc => [npc.id, npc.movement, npc.walkDir]), `${name} walkers`)
      .toEqual(name === 'SilphCo10F' ? [['silph_worker_f', 'walk', undefined]] : []);
    const object = data.npcs.filter(npc => npc.object).map(npc => npc.id);
    expect(object, `${name} object`).toEqual(name === 'SilphCo5F'
      ? ['pokemon_report1', 'pokemon_report2', 'pokemon_report3'] : []);
  }
  expect(map('SilphCo5F').hiddenEvents).toEqual([
    { x: 12, y: 3, item: 'ELIXER', flag: 'HIDDEN_ITEM_SILPH_CO_5F_ELIXER' },
  ]);
  expect(map('SilphCo9F').hiddenEvents).toEqual([
    { x: 2, y: 15, item: 'MAX_POTION', flag: 'HIDDEN_ITEM_SILPH_CO_9F_MAX_POTION' },
  ]);
  expect(map('SilphCo11F').hiddenEvents).toEqual([
    { x: 10, y: 12, scriptId: 'POKECENTER_PC', facing: 'up' },
  ]);
  const expectedRows: Record<string, readonly (readonly [number, boolean])[]> = {
    SilphCo1F: [[1,false]],
    SilphCo2F: [[1,true],[2,true],[3,true],[4,true],[5,true]],
    SilphCo3F: [[2,true],[3,true],[4,true]],
    SilphCo4F: [[2,true],[3,true],[4,true],[5,true],[6,true],[7,true]],
    SilphCo5F: [[2,true],[3,true],[4,true],[5,true],[6,true],[7,true],[8,true]],
    SilphCo6F: [[6,true],[7,true],[8,true],[9,true],[10,true]],
    SilphCo7F: [[5,true],[6,true],[7,true],[8,true],[9,true],[10,true],[11,true]],
    SilphCo8F: [[2,true],[3,true],[4,true]],
    SilphCo9F: [[2,true],[3,true],[4,true]],
    SilphCo10F: [[1,true],[2,true],[3,true],[4,true],[5,true],[6,true]],
    SilphCo11F: [[3,true],[4,true],[5,true],[6,true]],
  };
  for (const [name, rows] of Object.entries(expectedRows)) {
    const first = toggles.mapFirst[name];
    expect(first, `${name} mapFirst`).not.toBeNull();
    expect(toggles.states.slice(first!, first! + rows.length).map(row => [row.object, row.on]), name).toEqual(rows);
  }
  expect(SILPH_CO_DOORS.map(({ mapName, x, y, closedBlock, flag }) => [mapName, x, y, closedBlock, flag])).toEqual([
    ['SilphCo2F',2,2,0x54,'EVENT_SILPH_CO_2_UNLOCKED_DOOR1'],
    ['SilphCo2F',2,5,0x54,'EVENT_SILPH_CO_2_UNLOCKED_DOOR2'],
    ['SilphCo3F',4,4,0x5f,'EVENT_SILPH_CO_3_UNLOCKED_DOOR1'],
    ['SilphCo3F',8,4,0x5f,'EVENT_SILPH_CO_3_UNLOCKED_DOOR2'],
    ['SilphCo4F',2,6,0x54,'EVENT_SILPH_CO_4_UNLOCKED_DOOR1'],
    ['SilphCo4F',6,4,0x54,'EVENT_SILPH_CO_4_UNLOCKED_DOOR2'],
    ['SilphCo5F',3,2,0x5f,'EVENT_SILPH_CO_5_UNLOCKED_DOOR1'],
    ['SilphCo5F',3,6,0x5f,'EVENT_SILPH_CO_5_UNLOCKED_DOOR2'],
    ['SilphCo5F',7,5,0x5f,'EVENT_SILPH_CO_5_UNLOCKED_DOOR3'],
    ['SilphCo6F',2,6,0x5f,'EVENT_SILPH_CO_6_UNLOCKED_DOOR'],
    ['SilphCo7F',5,3,0x54,'EVENT_SILPH_CO_7_UNLOCKED_DOOR1'],
    ['SilphCo7F',10,2,0x54,'EVENT_SILPH_CO_7_UNLOCKED_DOOR2'],
    ['SilphCo7F',10,6,0x54,'EVENT_SILPH_CO_7_UNLOCKED_DOOR3'],
    ['SilphCo8F',3,4,0x5f,'EVENT_SILPH_CO_8_UNLOCKED_DOOR'],
    ['SilphCo9F',1,4,0x5f,'EVENT_SILPH_CO_9_UNLOCKED_DOOR1'],
    ['SilphCo9F',9,2,0x54,'EVENT_SILPH_CO_9_UNLOCKED_DOOR2'],
    ['SilphCo9F',9,5,0x54,'EVENT_SILPH_CO_9_UNLOCKED_DOOR3'],
    ['SilphCo9F',5,6,0x5f,'EVENT_SILPH_CO_9_UNLOCKED_DOOR4'],
    ['SilphCo10F',5,4,0x54,'EVENT_SILPH_CO_10_UNLOCKED_DOOR'],
    ['SilphCo11F',3,6,0x20,'EVENT_SILPH_CO_11_UNLOCKED_DOOR'],
  ]);
  for (const door of SILPH_CO_DOORS) {
    const data = map(door.mapName);
    expect(data.blocks[door.y * data.width + door.x], `${door.mapName} ${door.x},${door.y}`)
      .toBe(door.mapName === 'SilphCo11F' ? 0x03 : 0x0e);
  }
  expect(SILPH_CO_DOORS.find(door => door.mapName === 'SilphCo11F')).toMatchObject({ openBlock: 0x03,
    approaches: [{ x: 6, y: 14, direction: 'up' }, { x: 7, y: 14, direction: 'up' }] });
});

it('changes only Saffron City warp 6 from UnknownMap_181 to SilphCo1F', () => {
  const city = map('SaffronCity');
  expect(city.warps[5]).toEqual({ x: 18, y: 21, destMap: 'SilphCo1F', destWarpId: 0 });
});
