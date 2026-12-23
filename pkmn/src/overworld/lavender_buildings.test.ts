import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); }, clear: () => values.clear(),
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage });
  return localStorage;
});
import type { MapData } from '../core/types';
import * as audio from '../audio';
import { MusicEngine } from '../audio/music_engine';
import { Bag } from '../items';
import { POKEDEX_ORDER } from '../battle/battle_state';
import { getMapPalette } from '../renderer/palettes';
import { getTextProgramData } from '../text/program_data';
import type { TextHandlerContext } from '../story/text_handlers';
import { getTextHandler } from '../story/text_handlers';
import { frameNow, host, loadMainBattleRig, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { resolveLastMap } from '../rom/extractors/maps';
import { escapeRopeDestination } from './escape_rope';
import { isObjectHidden, toggleableObjectList } from './toggleable_objects';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8'));
const live = host as typeof host & { handleBlackoutWarp(): void; beginEscapeRope(): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number } };
const textContext = (rescued = false): TextHandlerContext => ({ hasFlag: flag => rescued && flag === 'RESCUED_MR_FUJI',
  bag: new Bag(), ownedCount: 1, facing: 'up', step: { x: 0, y: 0 }, party: [] });
const buildings = [
  { name: 'LavenderPokecenter', door: [3, 5], townWarp: 0, mats: [[3, 7], [4, 7]], music: 'pokecenter', tileset: 'POKECENTER', width: 7 },
  { name: 'MrFujisHouse', door: [7, 9], townWarp: 2, mats: [[2, 7], [3, 7]], music: 'lavender', tileset: 'HOUSE', width: 4 },
  { name: 'LavenderMart', door: [15, 13], townWarp: 3, mats: [[3, 7], [4, 7]], music: 'pokecenter', tileset: 'MART', width: 4 },
  { name: 'LavenderCuboneHouse', door: [3, 13], townWarp: 4, mats: [[2, 7], [3, 7]], music: 'lavender', tileset: 'HOUSE', width: 4 },
  { name: 'NameRatersHouse', door: [7, 13], townWarp: 5, mats: [[2, 7], [3, 7]], music: 'cities2', tileset: 'HOUSE', width: 4 },
] as const;

async function settleWarp(direction: 'up' | 'down', expectedMap: string): Promise<void> {
  for (let i = 0; i < 120 && host.gameMap.mapData?.name !== expectedMap; i++) {
    tick([direction]); await Promise.resolve();
  }
  for (let i = 0; i < 180; i++) {
    await Promise.resolve();
    if (host.state !== 'transition') break;
    tick();
  }
  expect(host.gameMap.mapData?.name).toBe(expectedMap);
  expect(host.state).toBe('overworld');
}

beforeAll(async () => { await loadMainBattleRig(); });
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });

describe('D2 checkpoint-01 Lavender buildings', () => {
  it('pins the five ROM-derived headers, mats, LAST_MAP parents, text objects, stock and hidden objects', () => {
    const town = map('LavenderTown');
    expect(town.warps).toEqual([
      { x: 3, y: 5, destMap: 'LavenderPokecenter', destWarpId: 0 },
      { x: 14, y: 5, destMap: 'PokemonTower1F', destWarpId: 0 },
      { x: 7, y: 9, destMap: 'MrFujisHouse', destWarpId: 0 },
      { x: 15, y: 13, destMap: 'LavenderMart', destWarpId: 0 },
      { x: 3, y: 13, destMap: 'LavenderCuboneHouse', destWarpId: 0 },
      { x: 7, y: 13, destMap: 'NameRatersHouse', destWarpId: 0 },
    ]);
    for (const building of buildings) {
      const data = map(building.name);
      expect([data.width, data.height, data.tileset]).toEqual([building.width, 4, building.tileset]);
      expect(data.warps).toEqual(building.mats.map(([x, y]) => ({
        x, y, destMap: 'LavenderTown', destWarpId: building.townWarp,
      })));
      expect(resolveLastMap(building.name)).toBe('LavenderTown');
      expect(getMapPalette(building.name)).toBe('LAVENDER');
    }
    expect(map('LavenderPokecenter').npcs.map(n => [n.id, n.x, n.y])).toEqual([
      ['nurse', 3, 1], ['gentleman', 5, 3], ['little_girl', 10, 5], ['link_receptionist', 11, 2], ['chansey', 4, 1],
    ]);
    expect(map('LavenderPokecenter').hiddenEvents).toMatchObject([
      { x: 0, y: 4, facing: 'left', program: 'LavenderCityPokecenterBenchGuyText' },
      { x: 13, y: 3, facing: 'up', scriptId: 'POKECENTER_PC' },
    ]);
    expect(map('LavenderMart').npcs.map(n => [n.id, n.x, n.y])).toEqual([
      ['clerk', 0, 5], ['balding_guy', 3, 4], ['cooltrainer_m', 7, 2],
    ]);
    expect(map('LavenderMart').npcs[0]?.shopItems).toEqual([
      'GREAT_BALL', 'SUPER_POTION', 'REVIVE', 'ESCAPE_ROPE', 'SUPER_REPEL', 'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'PARALYZE_HEAL',
    ]);
    expect(map('MrFujisHouse').hiddenEvents).toEqual([
      { x: 0, y: 1, program: 'MagazinesText' }, { x: 1, y: 1, program: 'MagazinesText' }, { x: 7, y: 1, program: 'MagazinesText' },
    ]);
    expect(map('MrFujisHouse').npcs.map(n => [n.id, n.x, n.y])).toEqual([
      ['super_nerd', 3, 5], ['little_girl', 6, 3], ['psyduck', 6, 4], ['nidorino', 1, 3], ['mr_fuji', 3, 1], ['pokedex', 3, 3],
    ]);
    expect(toggleableObjectList('MrFujisHouse')).toEqual([{ object: 5, index: 68 }]);
    expect(isObjectHidden('MrFujisHouse', 5)).toBe(true);
    expect(toggleableObjectList('LavenderPokecenter')).toEqual([]);
    expect(escapeRopeDestination({ destMap: 'LavenderTown', destWarpId: 0 })).toEqual({
      destMap: 'LavenderTown', stepPos: { x: 3, y: 6 },
    });
  });

  it('runs the Lavender people branches, cries, shelves and deferred Mr. Fuji row', () => {
    const printProgram = (mapName: string, id: number, rescued = false) => {
      const handler = getTextHandler(mapName, id);
      expect(handler, `${mapName}:${id}`).toBeDefined();
      return handler!(textContext(rescued)).filter(command => command.type === 'printText')
        .map(command => command.type === 'printText' ? command.program : '');
    };
    expect(printProgram('MrFujisHouse', 1)).toEqual(['MrFujisHouseSuperNerdText.MrFujiIsntHereText']);
    expect(printProgram('MrFujisHouse', 1, true)).toEqual(['MrFujisHouseSuperNerdText.MrFujiHadBeenPrayingText']);
    expect(printProgram('MrFujisHouse', 2)).toEqual(['MrFujisHouseLittleGirlText.ThisIsMrFujisHouseText']);
    expect(printProgram('MrFujisHouse', 2, true)).toEqual(['MrFujisHouseLittleGirlText.PokemonAreNiceToHugText']);
    expect(printProgram('LavenderMart', 3)).toEqual(['LavenderMartCooltrainerMText.ReviveText']);
    expect(printProgram('LavenderMart', 3, true)).toEqual(['LavenderMartCooltrainerMText.NuggetText']);
    expect(printProgram('LavenderCuboneHouse', 2)).toEqual(['LavenderCuboneHouseBrunetteGirlText.PoorCubonesMotherText']);
    expect(printProgram('LavenderCuboneHouse', 2, true)).toEqual(['LavenderCuboneHouseBrunetteGirlText.TheGhostIsGoneText']);
    expect(getTextHandler('MrFujisHouse', 5)).toBeDefined(); // D5 checkpoint-03 registers the Poké Flute gift.
    expect(printProgram('MrFujisHouse', 6)).toEqual(['MrFujisHouseMrFujiPokedexText']);
    // playCry takes the cartridge's internal index (constants/pokemon_constants.asm), checked here by its Pokédex number.
    // Chansey's text_asm calls PrintText (a new box); the other three are text_far then text_asm, which keeps it.
    for (const [mapName, id, dex, box] of [
      ['LavenderPokecenter', 5, 113, 'new'], ['MrFujisHouse', 3, 54, 'keep'], ['MrFujisHouse', 4, 33, 'keep'],
      ['LavenderCuboneHouse', 1, 104, 'keep'],
    ] as const) {
      const commands = getTextHandler(mapName, id)!(textContext());
      const cry = commands.find(command => command.type === 'playCry');
      expect(cry?.type === 'playCry' && POKEDEX_ORDER[cry.species - 1], `${mapName}:${id}`).toBe(dex);
      expect(commands.find(command => command.type === 'printText')).toMatchObject({ box });
    }
    const programs = getTextProgramData().programs;
    expect(programs.LavenderCityPokecenterBenchGuyText).toBeDefined();
    expect(programs._MagazinesText).toBeDefined();
    expect(map('MrFujisHouse').hiddenEvents?.map(event => event.program)).toEqual(Array(3).fill('MagazinesText'));
    expect(Object.keys(getTextProgramData().textPointers)).toContain('NameRatersHouse_TextPointers');
  });

  it.each(buildings)('walks through $name and leaves through both LAST_MAP mats', async building => {
    const [doorX, doorY] = building.door;
    await world('LavenderTown', doorX, doorY + 1, []);
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    host.player.direction = 'up';
    await settleWarp('up', building.name);
    expect(music.mock.calls.map(call => call[0])).toContain(building.music);
    expect(getMapPalette(building.name)).toBe('LAVENDER');

    for (const [matX] of building.mats) {
      await world(building.name, matX, 6, []);
      host.player.direction = 'down';
      await settleWarp('down', 'LavenderTown');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([doorX, doorY]);
    }
    expect(frameNow()).toBeGreaterThan(0);
  });

  it('does not restart Lavender music while entering either house that shares it', async () => {
    const starts: number[] = [];
    const play = MusicEngine.prototype.play;
    const music = vi.spyOn(MusicEngine.prototype, 'play').mockImplementation(function (this: MusicEngine, data) {
      starts.push(data.channels.length);
      return play.call(this, data);
    });
    for (const name of ['MrFujisHouse', 'LavenderCuboneHouse'] as const) {
      const door = name === 'MrFujisHouse' ? [7, 9] as const : [3, 13] as const;
      await world('LavenderTown', door[0], door[1] + 1, []);
      for (let i = 0; i < 120; i++) tick();
      starts.splice(0);
      host.player.direction = 'up';
      await settleWarp('up', name);
      for (let i = 0; i < 120; i++) tick();
      expect(music).toHaveBeenCalled(); // the source song must be loaded for the Town session
      expect(starts).toEqual([]); // the same lavender track is left playing across each doorway
    }
  });

  it('keeps Mr. Fuji hidden with his square free after loading the house', async () => {
    await world('MrFujisHouse', 2, 6, []);
    const fuji = host.overworldDeps().npcs.find(npc => npc.data.id === 'mr_fuji');
    expect(fuji).toBeDefined();
    expect(fuji?.hidden).toBe(true);
    expect(host.gameMap.mapData?.name).toBe('MrFujisHouse');
  });

  it('saves and reloads in the Lavender Center, then uses Escape Rope from Rock Tunnel to return there', async () => {
    await world('LavenderPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'LavenderTown', destWarpId: 0 });
    host.writeSave();
    host.reset();
    await host.loadSavedGame();
    expect(host.gameMap.mapData?.name).toBe('LavenderPokecenter');

    await world('RockTunnelB1F', 18, 18, []);
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.beginEscapeRope();
    for (let i = 0; i < 1400 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction])
      .toEqual(['LavenderTown', 3, 6, 'down']);
  });

  it('uses FlyWarpData (3,6) for a Lavender Pokécenter whiteout', async () => {
    await world('LavenderPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    await host.finishFade();
    expect(host.gameMap.mapData?.name).toBe('LavenderTown');
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction]).toEqual([3, 6, 'down']);
  });
});
