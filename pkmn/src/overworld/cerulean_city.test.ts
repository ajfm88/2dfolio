import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import * as audio from '../audio';
import { getMapPalette } from '../renderer/palettes';
import { getTextProgramData } from '../text/program_data';
import { getActiveScript } from '../script/script_controller';
import { getMapScript, hasFlag } from '../events';
import { getTextHandler } from '../story/text_handlers';
import { TRAINER_MAPS } from './map_trainers';
import { runMapScript } from './overworld_controller';
import { clearAlwaysOnBike, getWalkBikeSurfState, isAlwaysOnBike, setAlwaysOnBike, setWalkBikeSurfState } from './bicycle';
import { escapeRopeDestination } from './escape_rope';
import { TOGGLE, getToggleableObjectFlags, isObjectHidden, isToggledOff, legacyToggleableObjectFlags } from './toggleable_objects';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & {
  handleBlackoutWarp(): void; beginEscapeRope(): void; readonly escapeRope: { readonly loading: boolean } | null;
  connectToMap(name: string, dir: 'north' | 'south' | 'east' | 'west', offset: number): Promise<void>;
};

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => { setWalkBikeSurfState(0); clearAlwaysOnBike(); vi.restoreAllMocks(); });

describe('B2 checkpoint-01 Cerulean', () => {
  it('extracts three headers and the Route 4, Route 9 and Route 24 connections', () => {
    const city = map('CeruleanCity'), center = map('CeruleanPokecenter'), mart = map('CeruleanMart');
    expect([city.width, city.height, city.tileset, city.borderBlock]).toEqual([20, 18, 'OVERWORLD', 10]);
    expect(city.connections).toEqual([{ direction: 'north', mapName: 'Route24', offset: 5 },
      { direction: 'south', mapName: 'Route5', offset: 5 }, { direction: 'west', mapName: 'Route4', offset: 4 },
      { direction: 'east', mapName: 'Route9', offset: 4 }]); // C1 checkpoint-01: Route 5 lies south; D1 checkpoint-01 adds Route 9 east.
    expect(map('Route4').connections).toEqual([{ direction: 'south', mapName: 'Route3', offset: -25 },
      { direction: 'east', mapName: 'CeruleanCity', offset: -4 }]);
    expect([center.width, center.height, center.tileset, center.borderBlock]).toEqual([7, 4, 'POKECENTER', 0]);
    expect([mart.width, mart.height, mart.tileset, mart.borderBlock]).toEqual([4, 4, 'MART', 0]);
    expect(center.connections).toEqual([]); expect(mart.connections).toEqual([]);
  });

  it('keeps ten city doors in ROM order; the Gym opens and the cave stays unextracted', () => {
    const city = map('CeruleanCity');
    expect(city.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
      [27, 11, 'CeruleanTrashedHouse', 0], [13, 15, 'CeruleanMelaniesHouse', 0],
      [19, 17, 'CeruleanPokecenter', 0], [30, 19, 'CeruleanGym', 0],
      [13, 25, 'BikeShop', 0], [25, 25, 'CeruleanMart', 0],
      [4, 11, 'UnknownMap_228', 0], [27, 9, 'CeruleanTrashedHouse', 2],
      [9, 11, 'CeruleanBadgeHouse', 1], [9, 9, 'CeruleanBadgeHouse', 0],
    ]);
    expect(map('CeruleanPokecenter').warps).toEqual([3, 4].map(x => ({ x, y: 7, destMap: 'CeruleanCity', destWarpId: 2 })));
    expect(map('CeruleanMart').warps).toEqual([3, 4].map(x => ({ x, y: 7, destMap: 'CeruleanCity', destWarpId: 5 })));
    expect(city.signs.map(s => [s.textId, s.x, s.y])).toEqual([
      [12, 23, 19], [13, 17, 29], [14, 26, 25], [15, 20, 17], [16, 11, 25], [17, 27, 21],
    ]);
    expect(city.hiddenEvents).toEqual([{ x: 15, y: 8, item: 'RARE_CANDY', flag: 'HIDDEN_ITEM_CERULEAN_CITY_RARE_CANDY' }]);
    expect(map('CeruleanPokecenter').hiddenEvents).toEqual([
      { x: 0, y: 4, facing: 'left', program: 'CeruleanCityPokecenterBenchGuyText', text: expect.stringContaining('BILL') },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ]);
  });

  it('extracts all objects in ROM order, with the rival/Rocket and random pickers as handlers', () => {
    const city = map('CeruleanCity');
    expect(city.npcs.map(n => [n.id, n.textId, n.sprite])).toEqual([
      ['rival', 1, 'blue'], ['rocket', 2, 'rocket'], ['cooltrainer_m', 3, 'cooltrainer_m'],
      ['super_nerd1', 4, 'super_nerd'], ['super_nerd2', 5, 'super_nerd'], ['guard1', 6, 'officer_jenny'],
      ['cooltrainer_f1', 7, 'cooltrainer_f'], ['electrode', 8, 'poke_ball'],
      ['cooltrainer_f2', 9, 'cooltrainer_f'], ['super_nerd3', 10, 'super_nerd'], ['guard2', 11, 'officer_jenny'],
    ]);
    for (const id of [1, 2, 7, 8]) expect(city.npcs[id - 1].dialogue).toBe('');
    expect(city.npcs[1]).toMatchObject({ x: 30, y: 8, movement: 'stay' });
    expect(city.npcs[9]).toMatchObject({ x: 4, y: 12, movement: 'stay', direction: 'down' });
    expect(map('CeruleanPokecenter').npcs.map(n => n.id)).toEqual(['nurse', 'super_nerd', 'gentleman', 'link_receptionist', 'chansey']);
    expect(map('CeruleanMart').npcs.map(n => n.id)).toEqual(['clerk', 'cooltrainer_m', 'cooltrainer_f']);
    expect(map('CeruleanMart').npcs[0].shopItems).toEqual([
      'POKE_BALL', 'POTION', 'ESCAPE_ROPE', 'REPEL', 'ANTIDOTE', 'BURN_HEAL', 'AWAKENING', 'PARALYZE_HEAL',
    ]);
  });

  it('binds every text-pointer opcode and the nurse, clerk, Chansey and random handlers', () => {
    const calls = getTextProgramData().textPointers;
    expect(calls.CeruleanCity_TextPointers).toEqual([
      { call: 'handler' }, { call: 'handler' },
      ...['CooltrainerMText', 'SuperNerd1Text', 'SuperNerd2Text', 'GuardText'].map(name => ({ call: 'text', program: `CeruleanCity${name}` })),
      { call: 'handler' }, { call: 'handler' },
      ...['CooltrainerF2Text', 'SuperNerd3Text', 'GuardText', 'SignText', 'TrainerTipsText'].map(name => ({ call: 'text', program: `CeruleanCity${name}` })),
      { call: 'text', program: 'MartSignText' }, { call: 'text', program: 'PokeCenterSignText' },
      { call: 'text', program: 'CeruleanCityBikeShopSign' }, { call: 'text', program: 'CeruleanCityGymSign' },
    ]);
    expect(calls.CeruleanPokecenter_TextPointers).toEqual([
      { call: 'script', script: 'pokecenterNurse' }, { call: 'text', program: 'CeruleanPokecenterSuperNerdText' },
      { call: 'text', program: 'CeruleanPokecenterGentlemanText' },
      { call: 'script', script: 'cableClubReceptionist' }, { call: 'handler' },
    ]);
    expect(calls.CeruleanMart_TextPointers).toEqual([
      { call: 'script', script: 'mart' }, { call: 'text', program: 'CeruleanMartCooltrainerMText' },
      { call: 'text', program: 'CeruleanMartCooltrainerFText' },
    ]);
    expect(getTextHandler('CeruleanCity', 1)).toBeDefined();
    expect(getTextHandler('CeruleanCity', 2)).toBeDefined();
    expect(getTextHandler('CeruleanCity', 7)).toBeDefined();
    expect(getTextHandler('CeruleanCity', 8)).toBeDefined();
    expect(getTextHandler('CeruleanPokecenter', 5)).toBeDefined();
  });

  it('starts with ROM toggle defaults, including for a pre-B2 legacy save', async () => {
    expect([6, 7, 8, 9, 10].map(isToggledOff)).toEqual([true, false, true, false, false]);
    expect([1, 2, 6, 10, 11].map(id => isObjectHidden('CeruleanCity', id)))
      .toEqual([true, false, true, false, false]);
    const saved = legacyToggleableObjectFlags([], () => false);
    expect([TOGGLE.CERULEAN_RIVAL, TOGGLE.CERULEAN_ROCKET, TOGGLE.CERULEAN_GUARD_1,
      TOGGLE.CERULEAN_CAVE_GUY, TOGGLE.CERULEAN_GUARD_2].map(id => (saved[id >> 3] & (1 << (id & 7))) !== 0))
      .toEqual([true, false, true, false, false]);
    await world('CeruleanCity', 19, 18);
    const npcs = host.overworldDeps().npcs;
    expect(npcs.find(n => n.data.id === 'rival')?.hidden).toBe(true);
    expect(npcs.find(n => n.data.id === 'guard1')?.hidden).toBe(true);
    for (const id of ['rocket', 'super_nerd3', 'guard2']) expect(npcs.find(n => n.data.id === id)?.hidden).toBe(false);
    expect(getToggleableObjectFlags()[0] & 0x40).toBe(0x40);
  });

  it.each([59, 60, 99, 100, 119, 120, 179, 180, 255])('dispatches both random texts at hRandomAdd=%i without advancing it', async value => {
    for (const [id, x, program] of [
      [7, 29, `CeruleanCityCooltrainerF1Text.${value >= 180 ? 'ElectrodeUseSonicboomText' : value >= 100 ? 'ElectrodePunchText' : 'ElectrodeWithdrawText'}`],
      [8, 28, `CeruleanCityElectrodeText.${value >= 180 ? 'TookASnoozeText' : value >= 120 ? 'IsLoafingAroundText' : value >= 60 ? 'TurnedAwayText' : 'IgnoredOrdersText'}`],
    ] as const) {
      await world('CeruleanCity', x, 27);
      host.player.direction = 'up';
      host.random.hRandomAdd = value;
      const vblank = vi.spyOn(host.random, 'vblank').mockReturnValue(value);
      until(() => host.state === 'script', () => ['a'], 100);
      expect(getActiveScript()?.commands, `text ${id}, byte ${value}`).toContainEqual({ type: 'printText', program });
      expect(host.random.hRandomAdd).toBe(value);
      vblank.mockRestore();
      resetMainBattleRig();
    }
  });

  it('runs the four coordinate triggers without turning the Rocket into a sight trainer', async () => {
    expect(TRAINER_MAPS.has('CeruleanCity')).toBe(false);
    for (const [x, y] of [[30, 7], [30, 9], [20, 6], [21, 6]]) {
      await world('CeruleanCity', x, y);
      const action = runMapScript(host.overworldDeps(), host.ow, true);
      expect(action?.type).toBe('script');
      if (action?.type === 'script') {
        expect(action.commands).toContainEqual(x === 30
          ? { type: 'facePlayer', direction: y === 7 ? 'down' : 'up' }
          : { type: 'moveNpc', npcId: 'rival', spriteIndex: 1, path: ['down', 'down', 'down'] });
      }
      expect(getMapScript('CeruleanCity')).toBe(0);
      expect(host.overworldDeps().npcs.find(n => n.data.id === 'rocket')?.data.trainerClass).toBeUndefined();
      resetMainBattleRig();
    }
  });

  it('stops the bike music before the rival theme', async () => {
    await world('CeruleanCity', 20, 6);
    setWalkBikeSurfState(1);
    const action = runMapScript(host.overworldDeps(), host.ow, true);
    expect(action?.type).toBe('script');
    if (action?.type !== 'script') return;
    const callback = action.commands.find(command => command.type === 'callback');
    expect(callback?.type).toBe('callback');
    if (callback?.type !== 'callback') return;
    const stop = vi.spyOn(audio, 'stopAllMusic').mockImplementation(() => {});
    const music = vi.spyOn(audio, 'playMusic').mockResolvedValue();
    callback.fn();
    expect(stop).toHaveBeenCalledOnce();
    expect(music).toHaveBeenCalledWith('meetrival');
  });

  it('walks Route 4 east into Cerulean and west back with Pikachu following', async () => {
    await world('Route4', 89, 10);
    const passable = Array.from({ length: 18 }, (_, y) => y).filter(y => host.gameMap.isWalkable(180, y * 2));
    expect(passable).toContain(10);
    host.player.direction = 'right';
    for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'Route4'; i++) { tick(['right']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['CeruleanCity', 0, 18]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'left';
    for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'CeruleanCity'; i++) { tick(['left']); await Promise.resolve(); }
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['Route4', 89, 10]);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('keeps the bike across a supported connection, then silently dismounts on a Pokecenter warp', async () => {
    await world('Route5', 89, 10);
    setWalkBikeSurfState(1);
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation(() => {});
    await live.connectToMap('CeruleanCity', 'south', 5);
    expect(host.gameMap.mapData?.name).toBe('CeruleanCity');
    expect(getWalkBikeSurfState()).toBe(1);
    expect(music).toHaveBeenCalledWith('bikeriding', false);
    await host.handleWarpLoad('CeruleanPokecenter', 0, { x: 3, y: 2 });
    expect(host.gameMap.mapData?.name).toBe('CeruleanPokecenter');
    expect(getWalkBikeSurfState()).toBe(0);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('heals at Cerulean and uses its FlyWarpData for blackout and Escape Rope', async () => {
    await world('CeruleanPokecenter', 3, 2, []);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'PokemonCenterWelcomeText' });
    host.overworldDeps().onPokecenterHeal?.();
    expect(escapeRopeDestination({ destMap: 'CeruleanCity', destWarpId: 2 }))
      .toEqual({ destMap: 'CeruleanCity', stepPos: { x: 19, y: 18 } });
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    setWalkBikeSurfState(1);
    live.handleBlackoutWarp(); await host.finishFade();
    expect(getWalkBikeSurfState()).toBe(0);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeruleanCity', 19, 18]);
    await world('DiglettsCave', 5, 6, []);
    setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
    live.beginEscapeRope();
    // LeaveMapAnim spins on the bike; StopBikeSurf clears the state only after it (home/overworld.asm:772-791).
    expect([isAlwaysOnBike(), getWalkBikeSurfState()]).toEqual([false, 1]);
    expect(host.player.showsBikeSheet).toBe(true);
    for (let i = 0; i < 750 && host.state === 'escape_rope' && !live.escapeRope?.loading; i++) {
      tick(); await Promise.resolve();
      expect(host.player.showsBikeSheet).toBe(true);
    }
    for (let i = 0; i < 750 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(getWalkBikeSurfState()).toBe(0);
    expect(host.player.showsBikeSheet).toBe(false);
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['overworld', 'CeruleanCity', 19, 18]);
  });

  it('runs the live Chansey and Mart clerk dispatch', async () => {
    await world('CeruleanPokecenter', 4, 2);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'playCry', species: 0x28 });
    resetMainBattleRig();
    await world('CeruleanMart', 1, 5);
    host.player.direction = 'left';
    until(() => host.state === 'script', () => ['a'], 150);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'pokemart', items: map('CeruleanMart').npcs[0].shopItems });
  });

  it('picks up the hidden Rare Candy once and retains it after a save', async () => {
    await world('CeruleanCity', 15, 9);
    host.player.direction = 'up';
    until(() => hasFlag('HIDDEN_ITEM_CERULEAN_CITY_RARE_CANDY'), () => ['a'], 1200);
    expect(host.bag.getCount('RARE_CANDY')).toBe(1);
    const previousStorage = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = {
      getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null,
      length: 0,
    } as Storage;
    try {
      host.writeSave();
      await host.loadSavedGame();
    } finally { globalThis.localStorage = previousStorage; }
    expect(hasFlag('HIDDEN_ITEM_CERULEAN_CITY_RARE_CANDY')).toBe(true);
    expect(host.bag.getCount('RARE_CANDY')).toBe(1);
  });

  it('loads city and indoor music, Cerulean palettes and debug destinations', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    for (const [name, track] of [['CeruleanCity', 'cities2'], ['CeruleanPokecenter', 'pokecenter'], ['CeruleanMart', 'pokecenter']] as const) {
      await world(name, 3, 5, []); tick();
      expect(music.mock.calls.map(c => c[0])).toContain(track);
      expect(getMapPalette(name)).toBe('CERULEAN');
      resetMainBattleRig();
    }
    const debug = readFileSync('src/debug.ts', 'utf8');
    expect(debug).toContain("map: 'CeruleanCity',  warpId: 0, stepPos: { x: 19, y: 18 }");
    for (const name of ['CeruleanPokecenter', 'CeruleanMart']) expect(debug).toContain(`map: '${name}', warpId: 0`);
  });

  it('leaves the source map intact for the unextracted cave door', async () => {
    await world('CeruleanCity', 19, 18);
    const city = map('CeruleanCity');
    for (const warp of city.warps.filter(w => w.destMap === 'UnknownMap_228')) {
      await host.handleWarpLoad(warp.destMap, warp.destWarpId);
      expect(host.gameMap.mapData?.name).toBe('CeruleanCity');
      expect(host.state).toBe('overworld');
    }
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'super_nerd3')?.hidden).toBe(false);
  });
});
