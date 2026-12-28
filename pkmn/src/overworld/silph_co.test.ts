// G1 checkpoint-02a: the extracted floors, object tables and initially-open gate blocks.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { MapData } from '../core';
import type { ToggleableObjectsData } from '../rom/extractors/toggleable_objects';
import { SILPH_CO_DOORS } from './silph_co_doors';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as ToggleableObjectsData;

const warps: Record<string, readonly (readonly [number, number, string, number])[]> = {
  SilphCo1F: [[10,17,'SaffronCity',5],[11,17,'SaffronCity',5],[26,0,'SilphCo2F',0],[20,0,'UnknownMap_236',0],[16,10,'SilphCo3F',6]],
  SilphCo2F: [[24,0,'SilphCo1F',2],[26,0,'SilphCo3F',0],[20,0,'UnknownMap_236',0],[3,3,'SilphCo3F',6],[13,3,'UnknownMap_213',4],[27,15,'UnknownMap_213',5],[9,15,'UnknownMap_211',4]],
  SilphCo3F: [[26,0,'SilphCo2F',1],[24,0,'SilphCo4F',0],[20,0,'UnknownMap_236',0],[23,11,'SilphCo3F',9],[3,3,'SilphCo5F',5],[3,15,'SilphCo5F',6],[27,3,'SilphCo2F',3],[3,11,'UnknownMap_233',3],[11,11,'UnknownMap_212',4],[27,15,'SilphCo3F',3]],
  SilphCo4F: [[24,0,'SilphCo3F',1],[26,0,'SilphCo5F',1],[20,0,'UnknownMap_236',0],[11,7,'UnknownMap_234',3],[17,3,'UnknownMap_211',3],[3,15,'UnknownMap_234',4],[17,11,'UnknownMap_234',5]],
  SilphCo5F: [[24,0,'UnknownMap_211',1],[26,0,'SilphCo4F',1],[20,0,'UnknownMap_236',0],[27,3,'UnknownMap_212',5],[9,15,'UnknownMap_233',4],[11,5,'SilphCo3F',4],[3,15,'SilphCo3F',5]],
};

const objects: Record<string, readonly (readonly unknown[])[]> = {
  SilphCo1F: [['link_receptionist',1,1,4,2,'link_receptionist','down',undefined,undefined,undefined,undefined]],
  SilphCo2F: [['silph_worker_f',1,1,10,1,'silph_worker_f','up',undefined,undefined,undefined,undefined],['scientist1',2,2,5,12,'scientist','down','SCIENTIST',1,3,undefined],['scientist2',3,3,24,13,'scientist','left','SCIENTIST',2,4,undefined],['rocket1',4,4,16,11,'rocket','up','ROCKET',22,3,undefined],['rocket2',5,5,24,7,'rocket','up','ROCKET',23,3,undefined]],
  SilphCo3F: [['silph_worker_m',1,1,24,8,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['rocket',2,2,20,7,'rocket','left','ROCKET',24,2,undefined],['scientist',3,3,7,9,'scientist','down','SCIENTIST',3,3,undefined],['hyper_potion',4,4,8,5,'poke_ball',undefined,undefined,undefined,undefined,'HYPER_POTION']],
  SilphCo4F: [['silph_worker_m',1,1,6,2,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['rocket1',2,2,9,14,'rocket','right','ROCKET',25,4,undefined],['scientist',3,3,14,6,'scientist','left','SCIENTIST',4,3,undefined],['rocket2',4,4,26,10,'rocket','up','ROCKET',26,4,undefined],['full_heal',5,5,3,9,'poke_ball',undefined,undefined,undefined,undefined,'FULL_HEAL'],['max_revive',6,6,4,7,'poke_ball',undefined,undefined,undefined,undefined,'MAX_REVIVE'],['escape_rope',7,7,5,8,'poke_ball',undefined,undefined,undefined,undefined,'ESCAPE_ROPE']],
  SilphCo5F: [['silph_worker_m',1,1,13,9,'silph_worker_m',undefined,undefined,undefined,undefined,undefined],['rocket1',2,2,8,16,'rocket','right','ROCKET',27,1,undefined],['scientist',3,3,8,3,'scientist','right','SCIENTIST',5,2,undefined],['rocker',4,4,18,10,'rocker','up','JUGGLER',0,4,undefined],['rocket2',5,5,28,4,'rocket','up','ROCKET',28,3,undefined],['tm_take_down',6,6,2,13,'poke_ball',undefined,undefined,undefined,undefined,'TM09'],['protein',7,7,4,6,'poke_ball',undefined,undefined,undefined,undefined,'PROTEIN'],['card_key',8,8,21,16,'poke_ball',undefined,undefined,undefined,undefined,'CARD_KEY'],['pokemon_report1',9,9,22,12,'clipboard',undefined,undefined,undefined,undefined,undefined],['pokemon_report2',10,10,25,10,'clipboard',undefined,undefined,undefined,undefined,undefined],['pokemon_report3',11,11,24,6,'clipboard',undefined,undefined,undefined,undefined,undefined]],
};

it('extracts all five headers, warps, object slots, toggle rows and the hidden ELIXER', () => {
  const names = Object.keys(warps);
  expect(Object.keys(warps)).toHaveLength(5);
  for (const name of names) {
    const data = map(name);
    expect(data).toMatchObject({ name, width: 15, height: 9, tileset: 'FACILITY', connections: [], borderBlock: 0x2e, signs: [] });
    expect(data.warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId]), name).toEqual(warps[name]);
    const actual = data.npcs.map(npc => [npc.id, npc.textId, npc.objectId, npc.x, npc.y, npc.sprite,
      npc.direction, npc.trainerClass, npc.trainerParty, npc.sightRange, npc.item]);
    expect(actual, name).toEqual(objects[name]);
    const object = data.npcs.filter(npc => npc.object).map(npc => npc.id);
    expect(object, `${name} object`).toEqual(name === 'SilphCo5F'
      ? ['pokemon_report1', 'pokemon_report2', 'pokemon_report3'] : []);
  }
  expect(map('SilphCo5F').hiddenEvents).toEqual([
    { x: 12, y: 3, item: 'ELIXER', flag: 'HIDDEN_ITEM_SILPH_CO_5F_ELIXER' },
  ]);
  const expectedRows: Record<string, readonly (readonly [number, boolean])[]> = {
    SilphCo1F: [[1,false]],
    SilphCo2F: [[1,true],[2,true],[3,true],[4,true],[5,true]],
    SilphCo3F: [[2,true],[3,true],[4,true]],
    SilphCo4F: [[2,true],[3,true],[4,true],[5,true],[6,true],[7,true]],
    SilphCo5F: [[2,true],[3,true],[4,true],[5,true],[6,true],[7,true],[8,true]],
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
  ]);
  for (const door of SILPH_CO_DOORS)
    expect(map(door.mapName).blocks[door.y * 15 + door.x], `${door.mapName} ${door.x},${door.y}`).toBe(0x0e);
});

it('changes only Saffron City warp 6 from UnknownMap_181 to SilphCo1F', () => {
  const city = map('SaffronCity');
  expect(city.warps[5]).toEqual({ x: 18, y: 21, destMap: 'SilphCo1F', destWarpId: 0 });
});
