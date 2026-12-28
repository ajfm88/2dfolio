import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import type { GameButton } from '../core';
import { clearFlag, hasFlag, isStatusFlag1Set, restoreStatusFlags1, setStatusFlag1 } from '../events';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { getWildData } from '../battle/data';
import { loadWildEncounters } from '../battle/encounter';
import { getTextProgramData } from '../text/program_data';
import { getTextHandler } from '../story/text_handlers';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK, ROUTE7_GATE, ROUTE8_GATE } from '../story/saffron_gate';
import { getActiveScript } from '../script/script_controller';
import type { TextBox } from '../text';
import { sightOf, TRAINER_MAPS } from './map_trainers';
import { runMapScript } from './overworld_controller';
import { replaceFacedCutBlock } from './cut';
import type { CutData } from '../rom/extractors/cut_tree_blocks';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { reachable, step, steps } from '../test/route7_route8_test_helpers';

const MAP_NAMES = [
  'Route7', 'Route8', 'Route7Gate', 'Route8Gate', 'UndergroundPathRoute7', 'UndergroundPathRoute8', 'UndergroundPathWestEast',
] as const;
const HIDDEN_NUGGET = 'HIDDEN_ITEM_UNDERGROUND_PATH_WEST_EAST_NUGGET';
const HIDDEN_ELIXER = 'HIDDEN_ITEM_UNDERGROUND_PATH_WEST_EAST_ELIXER';
const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & { textBox: TextBox; defeatedTrainers: Set<string> };
const pulse = (): GameButton[] => frameNow() % 8 < 4 ? ['a'] : [];
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY];

function installMemorySave(): () => void {
  const previous = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; },
    clear: () => { saved = null; },
    key: () => null,
    length: 0,
  } as Storage;
  return () => { globalThis.localStorage = previous; };
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  restoreStatusFlags1(0);
  clearFlag(HIDDEN_NUGGET);
  clearFlag(HIDDEN_ELIXER);
});
afterEach(() => { host.reset(); restoreStatusFlags1(0); clearFlag(HIDDEN_NUGGET); clearFlag(HIDDEN_ELIXER); vi.restoreAllMocks(); });

describe('D3 checkpoint-01 extracted data and wiring', () => {
  it('extracts exactly the seven maps and keeps all doors on extracted destinations', () => {
    expect(MAP_NAMES.map(name => map(name).name)).toEqual([...MAP_NAMES]);
    expect(map('Route7')).toMatchObject({ width: 10, height: 9, tileset: 'OVERWORLD', borderBlock: 0x0f });
    expect(map('Route8')).toMatchObject({ width: 30, height: 9, tileset: 'OVERWORLD', borderBlock: 0x2c });
    expect(map('Route7Gate')).toMatchObject({ width: 3, height: 4, tileset: 'GATE', borderBlock: 0x0a });
    expect(map('Route8Gate')).toMatchObject({ width: 3, height: 4, tileset: 'GATE', borderBlock: 0x0a });
    expect(map('UndergroundPathRoute7')).toMatchObject({ width: 4, height: 4, tileset: 'GATE', borderBlock: 0x0a });
    expect(map('UndergroundPathRoute8')).toMatchObject({ width: 4, height: 4, tileset: 'GATE', borderBlock: 0x0a });
    expect(map('UndergroundPathWestEast')).toMatchObject({ width: 25, height: 4, tileset: 'UNDERGROUND', borderBlock: 1 });
    expect(map('Route7').connections).toEqual([
      { direction: 'west', mapName: 'CeladonCity', offset: -4 },
      { direction: 'east', mapName: 'SaffronCity', offset: -4 },
    ]);
    expect(map('Route8').connections).toEqual([
      { direction: 'west', mapName: 'SaffronCity', offset: -4 },
      { direction: 'east', mapName: 'LavenderTown', offset: 0 },
    ]);
    expect(map('LavenderTown').connections).toEqual([
      { direction: 'north', mapName: 'Route10', offset: 0 },
      { direction: 'south', mapName: 'Route12', offset: 0 },
      { direction: 'west', mapName: 'Route8', offset: 0 },
    ]);
    for (const name of MAP_NAMES.filter(name => name !== 'Route8' && name !== 'Route7')) expect(map(name).connections, name).toEqual([]);
    for (const name of MAP_NAMES) {
      expect(map(name).warps.filter(w => w.destMap.startsWith('UnknownMap_')), name).toEqual([]);
    }
    expect(Object.fromEntries(MAP_NAMES.map(name => [name, EXTRACTABLE_MAPS[name]]))).toEqual({
      Route7: 0x12, Route8: 0x13, Route7Gate: 0x4c, Route8Gate: 0x4f,
      UndergroundPathRoute7: 0x4d, UndergroundPathRoute8: 0x50, UndergroundPathWestEast: 0x79,
    });
    expect(EXTRACTABLE_MAPS).not.toHaveProperty('Route7GateCopy');
    expect(EXTRACTABLE_MAPS).not.toHaveProperty('UndergroundPathRoute7Copy');
    expect(EXTRACTABLE_MAPS.CeladonCity).toBe(0x06);
    expect(EXTRACTABLE_MAPS.SaffronCity).toBe(0x0a);
    expect(resolveLastMap('UndergroundPathRoute7')).toBe('Route7');
    expect(resolveLastMap('UndergroundPathRoute8')).toBe('Route8');
  });

  it('pins the route doors, entrances, tunnel items, trainers, signs, wild tables and town map entries', () => {
    const warps = (name: string) => map(name).warps.map(w => [w.x, w.y, w.destMap, w.destWarpId]);
    expect(warps('Route7')).toEqual([
      [18, 9, 'Route7Gate', 2], [18, 10, 'Route7Gate', 2], [11, 9, 'Route7Gate', 0], [11, 10, 'Route7Gate', 0],
      [5, 13, 'UndergroundPathRoute7', 0],
    ]);
    expect(warps('Route8')).toEqual([
      [1, 9, 'Route8Gate', 0], [1, 10, 'Route8Gate', 0], [8, 9, 'Route8Gate', 2], [8, 10, 'Route8Gate', 2],
      [13, 3, 'UndergroundPathRoute8', 0],
    ]);
    expect(warps('UndergroundPathWestEast')).toEqual([
      [2, 5, 'UndergroundPathRoute7', 2], [47, 2, 'UndergroundPathRoute8', 2],
    ]);
    expect(map('Route7').signs.map(s => [s.textId, s.x, s.y])).toEqual([[1, 3, 13]]);
    expect(map('Route8').signs.map(s => [s.textId, s.x, s.y])).toEqual([[10, 17, 3]]);
    expect(map('Route8').npcs.map(n => [n.id, n.x, n.y, n.direction, n.trainerClass, n.trainerParty, n.sightRange, n.textId])).toEqual([
      ['super_nerd1', 8, 5, 'right', 'SUPER_NERD', 2, 4, 1],
      ['gambler1', 13, 9, 'up', 'GAMBLER', 4, 4, 2],
      ['super_nerd2', 42, 6, 'up', 'SUPER_NERD', 3, 4, 3],
      ['cooltrainer_f1', 26, 3, 'left', 'LASS', 12, 2, 4],
      ['super_nerd3', 26, 4, 'right', 'SUPER_NERD', 4, 3, 5],
      ['cooltrainer_f2', 26, 5, 'left', 'LASS', 13, 3, 6],
      ['cooltrainer_f3', 26, 6, 'right', 'LASS', 14, 2, 7],
      ['gambler2', 46, 13, 'down', 'GAMBLER', 6, 2, 8],
      ['cooltrainer_f4', 51, 12, 'left', 'LASS', 15, 4, 9],
    ]);
    expect(map('Route7Gate').npcs).toEqual([expect.objectContaining({ id: 'guard', x: 3, y: 1, textId: 1 })]);
    expect(map('Route8Gate').npcs).toEqual([expect.objectContaining({ id: 'guard', x: 2, y: 1, textId: 1 })]);
    expect(map('UndergroundPathRoute7').npcs).toEqual([expect.objectContaining({ id: 'middle_aged_man', x: 2, y: 4 })]);
    expect(map('UndergroundPathRoute8').npcs).toEqual([expect.objectContaining({ id: 'girl', x: 3, y: 4 })]);
    expect(map('UndergroundPathWestEast').hiddenEvents).toEqual([
      { x: 12, y: 2, item: 'NUGGET', flag: HIDDEN_NUGGET },
      { x: 21, y: 5, item: 'ELIXER', flag: HIDDEN_ELIXER },
    ]);
    for (const name of ['Route7', 'Route8']) {
      const wild = JSON.parse(readFileSync(`data/wild/${name}.json`, 'utf8')) as { grassRate: number; grass: unknown[] };
      expect(wild.grassRate, name).toBeGreaterThan(0);
      expect(wild.grass, name).toHaveLength(10);
    }
    expect(TRAINER_MAPS.has('Route8')).toBe(true);
    const town = JSON.parse(readFileSync('data/town_map.json', 'utf8')) as {
      entries: Record<string, { x: number; y: number; name: string }>;
    };
    expect(town.entries).toMatchObject({
      Route7: { x: 8, y: 5, name: 'ROUTE 7' }, Route8: { x: 13, y: 5, name: 'ROUTE 8' },
      Route7Gate: { x: 9, y: 5, name: 'ROUTE 7' }, UndergroundPathRoute7: { x: 9, y: 5, name: 'ROUTE 7' },
      Route8Gate: { x: 11, y: 5, name: 'ROUTE 8' }, UndergroundPathRoute8: { x: 11, y: 5, name: 'ROUTE 8' },
      UndergroundPathWestEast: { x: 10, y: 5, name: 'UNDERGROUND PATH' },
    });
    expect(getTextProgramData().textPointers.Route8_TextPointers).toHaveLength(10);
    expect(getTextHandler('Route7Gate', 1)).toBeDefined();
    expect(getTextHandler('Route8Gate', 1)).toBeDefined();
  });

  it('adds debug warps and no Pikachu spawn rows for the two new path maps', () => {
    const debug = readFileSync('src/debug.ts', 'utf8');
    for (const label of ['Route 8 (Lavender end)', 'Route 7', 'Route 7 Gate', 'Route 8 Gate',
      'Underground Path (Route 7)', 'Underground Path (Route 8)', 'Underground Path (Route 7 end)', 'Underground Path (Route 8 end)']) {
      expect(debug).toContain(label);
    }
    expect(debug).toContain("{ label: 'Underground Path (Route 7 end)', map: 'UndergroundPathWestEast', warpId: 0 }");
    expect(debug).toContain("{ label: 'Underground Path (Route 8 end)', map: 'UndergroundPathWestEast', warpId: 1 }");
    for (const file of readdirSync('src/pikachu').filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'))) {
      const source = readFileSync(`src/pikachu/${file}`, 'utf8');
      expect(source, file).not.toMatch(/UndergroundPath(?:Route7|Route8|WestEast)/);
    }
  });

  it('loads both route grass tables through the wild encounter loader', async () => {
    for (const name of ['Route7', 'Route8']) {
      await loadWildEncounters(name);
      const wild = await getWildData(name);
      expect(wild?.grassRate, name).toBeGreaterThan(0);
      expect(wild?.grass, name).toHaveLength(10);
    }
  });
});

describe('D3 checkpoint-01 live main runtime', () => {
  it('walks Lavender west onto Route 8 and back at offset zero with Pikachu following', async () => {
    await world('LavenderTown', 1, 8, [mon()]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'left';
    for (let i = 0; i < 240 && host.gameMap.mapData?.name === 'LavenderTown'; i++) {
      tick(['left']); await Promise.resolve();
    }
    for (let i = 0; i < 180 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(at()[0]).toBe('Route8');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([59, 8]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'right';
    for (let i = 0; i < 240 && host.gameMap.mapData?.name === 'Route8'; i++) {
      tick(['right']); await Promise.resolve();
    }
    for (let i = 0; i < 180 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(at()[0]).toBe('LavenderTown');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([0, 8]);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('loads every door destination at its paired square and preserves the approach facing', async () => {
    const approaches = ['up', 'right', 'down', 'left'] as const;
    for (const sourceName of MAP_NAMES) {
      for (const warp of map(sourceName).warps) {
        const destination = map(warp.destMap);
        const pairedWarp = destination.warps[warp.destWarpId];
        expect(pairedWarp, `${sourceName} to ${warp.destMap} warp ${warp.destWarpId}`).toBeDefined();
        resetMainBattleRig();
        await world(sourceName, 1, 1, []);
        const facing = approaches[(warp.x + warp.y) % approaches.length]!;
        host.player.direction = facing;
        await host.handleWarpLoad(warp.destMap, warp.destWarpId);
        expect(at()[0]).toBe(warp.destMap);
        expect([host.player.mapStepX, host.player.mapStepY]).toEqual([pairedWarp!.x, pairedWarp!.y]);
        expect(host.player.direction).toBe(facing);
      }
    }
  });

  it('crosses Route 7 east and Route 8 west into Saffron and gets control back on the route', async () => {
    for (const [name, x, y, dir, cityX, cityY, back, routeX] of [
      ['Route7', 19, 8, 'right', 0, 16, 'left', 19], ['Route8', 0, 8, 'left', 39, 16, 'right', 0],
    ] as const) {
      await world(name, x, y, []);
      await step(dir);
      expect(host.state).toBe('overworld');
      expect(at()).toEqual(['SaffronCity', cityX, cityY]);
      await step(back);
      expect(at()).toEqual([name, routeX, y]);
      for (let frame = 0; frame < 4; frame++) tick();
      expect([host.state, getActiveScript()]).toEqual(['overworld', null]);
    }
  });

  it('has a route through each Route 8 Cut tree and no path into the grass without Cut', async () => {
    const cut = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as CutData;
    const grass = [35, 10] as const;
    await world('Route8', 24, 12, []);
    expect(reachable([24, 12], grass)).toBe(false);
    expect(replaceFacedCutBlock(host.gameMap, 2 * 29, 2 * 12, cut)).toBe(true);
    expect(reachable([24, 12], grass)).toBe(true);

    await world('Route8', 44, 10, []);
    expect(reachable([44, 10], grass)).toBe(false);
    expect(replaceFacedCutBlock(host.gameMap, 2 * 41, 2 * 10, cut)).toBe(true);
    expect(reachable([44, 10], grass)).toBe(true);
  });

  it.each([[ROUTE7_GATE, 3], [ROUTE8_GATE, 2]] as const)(
    '$map refuses on both trigger squares without a drink and gives control back after its push', async (gate, x) => {
      const printed: string[] = [];
      const originalPrint = live.textBox.print.bind(live.textBox);
      vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
        if ('program' in source) printed.push(source.program);
        return originalPrint(source, options);
      });
      for (const triggerY of [3, 4]) {
        printed.length = 0;
        await world(gate.map, x, triggerY, []);
        host.player.direction = 'down';
        until(() => printed.includes('SaffronGateGuardGeeImThirstyText') && host.state === 'overworld' && !getActiveScript(), pulse, 9000);
        expect([host.player.mapStepX, host.player.mapStepY]).toEqual([x + (gate.push === 'left' ? -1 : 1), triggerY]);
        expect(host.bag.getCount('FRESH_WATER') + host.bag.getCount('SODA_POP') + host.bag.getCount('LEMONADE')).toBe(0);
        expect(host.state).toBe('overworld');
        expect(getActiveScript()).toBeFalsy();
      }
    },
  );

  it.each([[ROUTE7_GATE, 3, false], [ROUTE8_GATE, 2, true]] as const)(
    '$map takes the first drink, sets the shared bit on the ASM side of the text, and does not push', async (gate, x, bitBeforeText) => {
      const bitAtText: boolean[] = [];
      const originalPrint = live.textBox.print.bind(live.textBox);
      vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
        if ('program' in source && source.program === 'SaffronGateGuardGiveDrinkText')
          bitAtText.push(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK));
        return originalPrint(source, options);
      });
      for (const triggerY of [3, 4]) {
        restoreStatusFlags1(0);
        host.bag.items = [{ id: 'LEMONADE', count: 1 }, { id: 'FRESH_WATER', count: 1 }];
        bitAtText.length = 0;
        await world(gate.map, x, triggerY, []);
        host.player.direction = 'down';
        until(() => bitAtText.length > 0 && host.state === 'overworld' && !getActiveScript(), pulse, 9000);
        expect(bitAtText).toEqual([bitBeforeText]);
        expect(host.bag.getCount('FRESH_WATER')).toBe(0);
        expect(host.bag.getCount('LEMONADE')).toBe(1);
        expect(host.player.direction).toBe('up'); // PLAYER_DIR_UP in both DefaultScripts
        expect([host.player.mapStepX, host.player.mapStepY]).toEqual([x, triggerY]);
        expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(true);
      }
    },
  );

  it('says thanks at either guard after the shared drink bit has been set', async () => {
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    const printed: string[] = [];
    const originalPrint = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      return originalPrint(source, options);
    });
    for (const [gate, x] of [[ROUTE7_GATE, 3], [ROUTE8_GATE, 2]] as const) {
      await world(gate.map, x, 3, []); // (x,2) is the counter: the player talks across it
      host.player.direction = 'up';
      printed.length = 0;
      until(() => printed.includes('SaffronGateGuardThanksForTheDrinkText'), pulse, 1000);
      expect(printed).toContain('SaffronGateGuardThanksForTheDrinkText');
      while (host.state !== 'overworld' || getActiveScript()) tick(pulse());
    }
  });

  it('cannot approach the shared guard-talk trigger without a drink from either side of either gate', async () => {
    const printed: string[] = [];
    const originalPrint = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      return originalPrint(source, options);
    });
    for (const [mapName, entryX, direction, pushedX, talkDirection] of [
      ['Route7Gate', 0, 'right', 2, 'right'], ['Route7Gate', 5, 'left', 2, 'right'],
      ['Route8Gate', 0, 'right', 3, 'left'], ['Route8Gate', 5, 'left', 3, 'left'],
    ] as const) {
      resetMainBattleRig(); printed.length = 0;
      await world(mapName, entryX, 3, []);
      host.player.direction = direction;
      for (let i = 0; i < 260 && !printed.includes('SaffronGateGuardGeeImThirstyText'); i++) {
        tick([direction]); await Promise.resolve();
      }
      expect(printed).toContain('SaffronGateGuardGeeImThirstyText');
      until(() => host.state === 'overworld' && !getActiveScript(), pulse, 5000);
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([pushedX, 3]);
      const refusals = printed.length;
      host.player.direction = 'up';
      for (let i = 0; i < 100; i++) { tick(['up']); await Promise.resolve(); }
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([pushedX, 3]);
      host.player.direction = talkDirection;
      for (let i = 0; i < 16; i++) { tick(pulse()); await Promise.resolve(); }
      expect(printed).toHaveLength(refusals);
    }
  });

  it('engages every Route 8 trainer at full sight and not one map step farther', async () => {
    for (const npc of map('Route8').npcs) {
      live.defeatedTrainers.delete(`Route8:${npc.id}`);
      const sight = npc.sightRange!;
      const full = npc.direction === 'up' ? [npc.x, npc.y - sight]
        : npc.direction === 'down' ? [npc.x, npc.y + sight]
          : npc.direction === 'left' ? [npc.x - sight, npc.y]
            : [npc.x + sight, npc.y];
      const outside = npc.direction === 'up' ? [npc.x, npc.y - sight - 1]
        : npc.direction === 'down' ? [npc.x, npc.y + sight + 1]
          : npc.direction === 'left' ? [npc.x - sight - 1, npc.y]
            : [npc.x + sight + 1, npc.y];
      resetMainBattleRig();
      await world('Route8', full[0], full[1], []);
      tick(); await Promise.resolve();
      const liveNpcs = host.overworldDeps().npcs;
      for (const other of liveNpcs) if (other.data.id !== npc.id) other.data.defeated = true;
      const liveNpc = liveNpcs.find(other => other.data.id === npc.id)!;
      liveNpc.data.defeated = false;
      const sightData = sightOf(liveNpc, host.player, liveNpcs.indexOf(liveNpc) + 1);
      expect(runMapScript(host.overworldDeps(), host.ow, true), `${npc.id} sight=${JSON.stringify(sightData)}`).toMatchObject({
        type: 'trainerEngage', npc: { data: { id: npc.id } },
      });
      resetMainBattleRig();
      await world('Route8', outside[0], outside[1], []);
      tick(); await Promise.resolve();
      for (const other of host.overworldDeps().npcs) {
        if (other.data.id !== npc.id) other.data.defeated = true;
        else other.data.defeated = false;
      }
      expect(runMapScript(host.overworldDeps(), host.ow, true), `${npc.id} one step further`).toBeNull();
    }
  });

  it('wins a Route 8 battle, then keeps the trainer beaten and shows its after text after reload', async () => {
    const mapName = 'Route8', npcId = 'super_nerd1';
    live.defeatedTrainers.delete(`${mapName}:${npcId}`);
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    await world(mapName, 12, 5, [lead]);
    host.player.direction = 'left';
    const npc = host.overworldDeps().npcs.find(n => n.data.id === npcId)!;
    npc.data.defeated = false;
    until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['a', 'b'] : [], 7000);
    const session = host.session!;
    until(() => host.state !== 'battle', pulse, 16000);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(npc.data.afterBattleText).toBeTruthy();
    expect(npc.data.defeated).toBe(true);

    for (let i = 0; i < 240 && host.state === 'transition'; i++) { tick(); await Promise.resolve(); }
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 5000);
    const restoreStorage = installMemorySave();
    try {
      host.writeSave(); host.reset(); live.defeatedTrainers.clear(); await host.loadSavedGame();
    } finally { restoreStorage(); }
    const beaten = host.overworldDeps().npcs.find(n => n.data.id === npcId)!;
    expect(beaten.data.defeated).toBe(true);
    await world('Route8', 9, 5, []);
    host.player.direction = 'left';
    const shown = vi.spyOn(live.textBox, 'show');
    until(() => shown.mock.calls.length > 0, pulse, 1000);
    expect(shown.mock.calls[0]![0]).toBe(beaten.data.afterBattleText);
    for (let i = 0; i < 600; i++) tick(frameNow() % 8 < 4 ? ['b'] : []);
    expect(host.state).toBe('overworld');
  });

  it('finds each tunnel item once and retains both finds in a save', async () => {
    const restoreStorage = installMemorySave();
    try {
      for (const [flag, item, x, y] of [[HIDDEN_NUGGET, 'NUGGET', 12, 2], [HIDDEN_ELIXER, 'ELIXER', 21, 5]] as const) {
        host.bag.items = [];
        await world('UndergroundPathWestEast', x, y + 1, []);
        host.player.direction = 'up';
        const facing = host.player.getFacingTile();
        expect(host.gameMap.getHiddenEventAt(Math.floor(facing.tx / 2), Math.floor(facing.ty / 2))).toMatchObject({ x, y, item, flag });
        until(() => hasFlag(flag), pulse, 1200);
        until(() => host.state === 'overworld' && !getActiveScript(), pulse, 5000);
        expect(host.bag.getCount(item)).toBe(1);
        for (let i = 0; i < 30; i++) tick(pulse());
        expect(host.bag.getCount(item)).toBe(1);
        host.writeSave(); host.reset(); await host.loadSavedGame();
        expect([hasFlag(flag), host.bag.getCount(item)]).toEqual([true, 1]);
      }
    } finally { restoreStorage(); }
  });

  it('uses Route palettes and the seven ASM music tracks', async () => {
    for (const name of MAP_NAMES) expect(getMapPalette(name), name).toBe('ROUTE');
    const tracks = [
      ['Route7', 'routes3'], ['Route8', 'routes3'], ['Route7Gate', 'cities1'], ['Route8Gate', 'cities1'],
      ['UndergroundPathRoute7', 'cities1'], ['UndergroundPathRoute8', 'cities1'], ['UndergroundPathWestEast', 'routes1'],
    ] as const;
    for (const [name, track] of tracks) expect(getMapMusic(name), name).toBe(track);
    for (const [name] of tracks) {
      resetMainBattleRig(); await world(name, 1, 1, []); tick();
    }
  });
});

describe('D3 checkpoint-01 on foot (Claude\'s check, note 305)', () => {
  it('crosses every open Route 7 and Route 8 row into Saffron, then walks back', async () => {
    const crossings = [
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15]
        .map(y => ['Route7', 19, y, 'right', 'left', 0, y + 8] as const),
      ...[8, 9, 10].map(y => ['Route8', 0, y, 'left', 'right', 39, y + 8] as const),
    ] as const;
    for (const [name, x, y, out, back, cityX, cityY] of crossings) {
      resetMainBattleRig();
      const trace: string[] = [];
      await world(name, x, y, []);
      expect(host.gameMap.isWalkable(2 * x, 2 * y), `${name} ${x},${y} is open ground`).toBe(true);
      await step(out);
      trace.push(`${name} (${x},${y}) ${out} -> ${at().join(',')}`);
      expect(at(), trace.join('\n')).toEqual(['SaffronCity', cityX, cityY]);
      expect(host.state).toBe('overworld');
      await step(back);
      trace.push(`SaffronCity (${cityX},${cityY}) ${back} -> ${at().join(',')}`);
      expect(at(), trace.join('\n')).toEqual([name, x, y]);
    }
  });

  it('crosses Route 8, the tunnel and Route 7 by its doors and back, with Pikachu', async () => {
    for (const npc of map('Route8').npcs) live.defeatedTrainers.add(`Route8:${npc.id}`);
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    await world('Route8', 13, 5);
    const go = async (path: string, ...expected: [string, number, number]) => {
      await steps(path);
      for (let i = 0; i < 60; i++) { tick(); await Promise.resolve(); }
      expect([...at(), host.state], path).toEqual([...expected, 'overworld']);
      expect(host.pikachuFollower.visible, path).toBe(true);
    };
    // Lavender's side to Celadon's side, then both ways through Route 7's gate.
    await go('U2', 'UndergroundPathRoute8', 3, 7);
    await go('URU2', 'UndergroundPathWestEast', 47, 2);
    await go('D3L45', 'UndergroundPathRoute7', 4, 4);
    await go('D4', 'Route7', 5, 15);
    await go('R3U5R3', 'Route7Gate', 0, 3);
    await go('R6', 'Route7', 19, 10);
    await go('L6', 'Route7', 11, 10);
    // Back, then both ways through Route 8's gate.
    await go('L3D5L3U2', 'UndergroundPathRoute7', 3, 7);
    await go('URU2', 'UndergroundPathWestEast', 2, 5);
    await go('R45U3', 'UndergroundPathRoute8', 4, 4);
    await go('D3', 'Route8', 13, 4);
    await go('DLD5L4', 'Route8Gate', 5, 3);
    await go('L6', 'Route8', 0, 10);
    await go('R6', 'Route8', 8, 10);
  });
});
