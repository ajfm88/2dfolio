import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { clearFlag, hasFlag, setFlag, setMapScript } from '../events';
import { getMapPalette } from '../renderer/palettes';
import { host, loadMainBattleRig, resetMainBattleRig, tick, until, world, frameNow } from '../test/main_battle_rig';
import { isObjectHidden, TOGGLE, toggleableObjectList } from './toggleable_objects';
import { TRAINER_MAPS } from './map_trainers';
import { runMapScript } from './overworld_controller';
import { getActiveScript } from '../script/script_controller';
import { meetMusicFor } from '../battle/trainer_flow';
import { inSpriteWindow } from './sprite_visibility';
import { trainerEngages } from './trainer_sight';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulse = () => frameNow() % 8 < 4 ? ['a' as const] : [];
const flags = ['HIDDEN_ITEM_ROUTE_25_ETHER', 'HIDDEN_ITEM_ROUTE_25_ELIXER', 'BATTLED_RIVAL_IN_OAKS_LAB',
  'MET_BILL_2', 'GOT_SS_TICKET', 'LEFT_BILLS_HOUSE_AFTER_HELPING'];
beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); setFlag('BATTLED_RIVAL_IN_OAKS_LAB'); setMapScript('Route25', 0); });
afterEach(() => { host.reset(); for (const flag of flags) clearFlag(flag); vi.restoreAllMocks(); });

describe('Route 25', () => {
  it('pins the map, west connection, house door, sign, toggled ball, wild table, music and palette', () => {
    const route = map('Route25');
    expect([route.width, route.height, route.tileset, route.borderBlock]).toEqual([30, 9, 'OVERWORLD', 44]);
    expect(route.connections).toEqual([{ direction: 'west', mapName: 'Route24', offset: 0 }]);
    expect(map('Route24').connections).toEqual([{ direction: 'south', mapName: 'CeruleanCity', offset: -5 },
      { direction: 'east', mapName: 'Route25', offset: 0 }]);
    expect(route.warps).toEqual([{ x: 45, y: 3, destMap: 'BillsHouse', destWarpId: 0 }]);
    expect(route.signs).toEqual([{ textId: 11, x: 43, y: 3, text: 'SEA COTTAGE\nBILL lives here!' }]);
    expect(route.hiddenEvents).toEqual([
      { x: 38, y: 3, item: 'ETHER', flag: 'HIDDEN_ITEM_ROUTE_25_ETHER' },
      { x: 10, y: 1, item: 'ELIXER', flag: 'HIDDEN_ITEM_ROUTE_25_ELIXER' },
    ]);
    expect(route.npcs[9]).toMatchObject({ id: 'tm_seismic_toss', item: 'TM19', object: true });
    expect(toggleableObjectList('Route25')).toEqual([{ object: 10, index: TOGGLE.ROUTE_25_ITEM }]);
    expect(isObjectHidden('Route25', 10)).toBe(false);
    expect(TRAINER_MAPS.has('Route25')).toBe(true);
    expect(getMapPalette('Route25')).toBe('ROUTE');
    expect(readFileSync('src/main.ts', 'utf8')).toContain("Route25: 'routes2'");
    expect(JSON.parse(readFileSync('data/wild/Route25.json', 'utf8'))).toMatchObject({ grassRate: 15, waterRate: 0 });
    const sprites = JSON.parse(readFileSync('data/map_sprite_sets.json', 'utf8'));
    expect(sprites.mapIds.Route25).toBe(36);
    expect(sprites.mapObjects.Route25).toEqual([4, 4, 7, 6, 4, 6, 14, 14, 14, 71]);
  });

  it('pins all nine header trainer fields and their three texts', () => {
    const npcs = map('Route25').npcs;
    expect(npcs.slice(0, 9).map(n => [n.trainerClass, n.trainerParty, n.sightRange])).toEqual([
      ['YOUNGSTER', 4, 2], ['YOUNGSTER', 5, 3], ['JR_TRAINER_M', 1, 3],
      ['LASS', 8, 2], ['YOUNGSTER', 6, 4], ['LASS', 9, 4],
      ['HIKER', 1, 3], ['HIKER', 2, 2], ['HIKER', 3, 2],
    ]);
    for (const npc of npcs.slice(0, 9)) {
      expect(npc.dialogue).toBeTruthy();
      expect(npc.endBattleText).toBeTruthy();
      expect(npc.afterBattleText).toBeTruthy();
    }
  });

  it.each([['ETHER', 38, 4, 'HIDDEN_ITEM_ROUTE_25_ETHER'],
    ['ELIXER', 10, 2, 'HIDDEN_ITEM_ROUTE_25_ELIXER']] as const)(
    'finds hidden %s once and sets its own flag', async (item, x, y, flag) => {
      await world('Route25', x, y);
      host.player.direction = 'up';
      until(() => hasFlag(flag), () => ['a'], 1200);
      expect(host.bag.getCount(item)).toBe(1);
      until(() => host.state === 'overworld' && !getActiveScript(), pulse, 2000);
      for (let i = 0; i < 10; i++) tick(['a']);
      expect(host.bag.getCount(item)).toBe(1);
    });

  it('picks up TM19 and persists the hidden ball on Continue', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
    await world('Route25', 22, 3);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 100);
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 5000);
    expect([host.bag.getCount('TM19'), isObjectHidden('Route25', 10)]).toEqual([1, true]);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([host.gameMap.mapData?.name, host.bag.getCount('TM19'), isObjectHidden('Route25', 10)])
      .toEqual(['Route25', 1, true]);
  });

  it('spots the first Youngster at range two and not three', async () => {
    await world('Route25', 14, 5);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    await world('Route25', 14, 4);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toMatchObject({ type: 'trainerEngage', npc: { data: { id: 'youngster1' } } });
  });

  it('spots the Hiker at three, and the east Youngster at four, but not beyond', async () => {
    await world('Route25', 12, 4);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    await world('Route25', 11, 4);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toMatchObject({ type: 'trainerEngage', npc: { data: { id: 'hiker1' } } });
    resetMainBattleRig(); setMapScript('Route25', 0);
    await world('Route25', 27, 3);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    await world('Route25', 28, 3);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toMatchObject({ type: 'trainerEngage', npc: { data: { id: 'youngster3' } } });
  });

  it('classifies the Youngster and Hiker as male and Lass as female for meet music', () => {
    expect(meetMusicFor('YOUNGSTER')).toBe('meetmaletrainer');
    expect(meetMusicFor('HIKER')).toBe('meetmaletrainer');
    expect(meetMusicFor('LASS')).toBe('meetfemaletrainer');
  });

  it('audits every Route 25 ledge hop against all nine trainer sight lines', async () => {
    await world('Route25', 4, 4);
    expect(host.gameMap.isWalkable(8, 8)).toBe(true); // debug stepPos
    const trainers = map('Route25').npcs.slice(0, 9);
    const across: string[] = [];
    let hops = 0;
    for (let y = 0; y < 18; y++) for (let x = 0; x < 60; x++)
      for (const [direction, dx, dy] of [['down', 0, 1], ['left', -1, 0], ['right', 1, 0]] as const) {
        if (!host.gameMap.isLedge(x * 2, y * 2, direction)) continue;
        hops++;
        for (const trainer of trainers) {
          const seen = (px: number, py: number) => trainerEngages({
            x: (0x40 + (trainer.x - px) * 16) & 255, y: (0x3c + (trainer.y - py) * 16) & 255,
            facing: trainer.direction!, engageDistance: trainer.sightRange! * 16,
            onScreen: inSpriteWindow(trainer.x, trainer.y, px, py),
          });
          if (seen(x + dx, y + dy) && !seen(x, y)) across.push(`${trainer.id}@${x},${y}:${direction}`);
        }
      }
    expect(hops).toBeGreaterThan(0);
    expect(across).toEqual([]);
  });

  it('crosses Route 24 east and Route 25 west with Pikachu still following', async () => {
    await world('Route24', 18, 4);
    setFlag('MET_BILL_2'); setFlag('GOT_SS_TICKET');
    host.ow.curMapLoaded2 = false; // a connection does not run EnterMap's map-script bits
    host.ow.destinationWarpId = 0x75;
    expect(host.gameMap.isWalkable(38, 8)).toBe(true);
    host.player.direction = 'right';
    for (let i = 0; i < 100 && host.gameMap.mapData?.name === 'Route24'; i++) { tick(['right']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route25');
    expect(host.pikachuFollower.visible).toBe(true);
    expect([host.ow.curMapLoaded2, hasFlag('LEFT_BILLS_HOUSE_AFTER_HELPING'), host.ow.destinationWarpId])
      .toEqual([false, false, 0x75]);
    host.player.direction = 'left';
    for (let i = 0; i < 100 && host.gameMap.mapData?.name === 'Route25'; i++) { tick(['left']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route24');
    expect(host.pikachuFollower.visible).toBe(true);
    expect([host.ow.curMapLoaded2, host.ow.destinationWarpId]).toEqual([false, 0x75]);
  });
});
