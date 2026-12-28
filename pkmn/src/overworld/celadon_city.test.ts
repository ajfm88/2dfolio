import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import * as audio from '../audio';
import { MusicEngine } from '../audio/music_engine';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { getActiveScript } from '../script/script_controller';
import { clearFlag, hasFlag } from '../events';
import { getTextHandler, getTextScript } from '../story/text_handlers';
import { getTextProgramData } from '../text/program_data';
import { hiddenItemScript } from './item_pickup';
import * as input from '../input';
import { replaceFacedCutBlock } from './cut';
import type { CutData } from '../rom/extractors/cut_tree_blocks';
import { resolveLastMap } from '../rom/extractors/maps';
import { setWalkBikeSurfState } from './bicycle';
import { reachable, step, steps } from '../test/route7_route8_test_helpers';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';

const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: storage });
  return storage;
});

type LiveHost = typeof host & {
  handleBlackoutWarp(): void;
  beginEscapeRope(hideDepartureSprites?: boolean): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
};
const live = host as LiveHost;
const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig();
  clearFlag('HIDDEN_ITEM_CELADON_CITY_PP_UP');
});
afterEach(() => { setWalkBikeSurfState(0); vi.restoreAllMocks(); });

describe('D3 checkpoint-02 Celadon maps and walking', () => {
  it('pins the six maps, Route 7 connection, town entry, palette, parent maps and music', () => {
    const city = map('CeladonCity');
    expect([city.width, city.height, city.tileset, city.borderBlock]).toEqual([25, 18, 'OVERWORLD', 15]);
    expect(city.connections).toEqual([
      { direction: 'west', mapName: 'Route16', offset: 4 },
      { direction: 'east', mapName: 'Route7', offset: 4 },
    ]);
    expect(map('Route7').connections).toEqual([
      { direction: 'west', mapName: 'CeladonCity', offset: -4 },
      { direction: 'east', mapName: 'SaffronCity', offset: -4 },
    ]);
    expect(map('CeladonCity').warps.filter(w => ['CeladonPokecenter', 'CeladonDiner', 'CeladonChiefHouse', 'CeladonHotel'].includes(w.destMap)))
      .toEqual([
        { x: 41, y: 9, destMap: 'CeladonPokecenter', destWarpId: 0 },
        { x: 31, y: 27, destMap: 'CeladonDiner', destWarpId: 0 },
        { x: 35, y: 27, destMap: 'CeladonChiefHouse', destWarpId: 0 },
        { x: 43, y: 27, destMap: 'CeladonHotel', destWarpId: 0 },
      ]);
    for (const [name, tileset, music] of [
      ['CeladonCity', 'OVERWORLD', 'celadon'], ['CeladonPokecenter', 'POKECENTER', 'pokecenter'],
      ['CeladonDiner', 'LOBBY', 'celadon'], ['CeladonChiefHouse', 'MANSION', 'celadon'], ['CeladonHotel', 'POKECENTER', 'celadon'],
    ] as const) {
      expect(map(name).tileset).toBe(tileset);
      expect(getMapPalette(name)).toBe('CELADON');
      expect(getMapMusic(name)).toBe(music);
    }
    for (const name of ['CeladonPokecenter', 'CeladonDiner', 'CeladonChiefHouse', 'CeladonHotel'])
      expect(resolveLastMap(name)).toBe('CeladonCity');
    expect(map('Route16')).toMatchObject({ width: 20, height: 9, tileset: 'OVERWORLD',
      connections: [
        { direction: 'south', mapName: 'Route17', offset: 0 },
        { direction: 'east', mapName: 'CeladonCity', offset: -4 },
      ] });
    const town = JSON.parse(readFileSync('data/town_map.json', 'utf8')) as { entries: Record<string, { x: number; y: number; name: string }> };
    expect(town.entries).toMatchObject({
      CeladonCity: { x: 7, y: 5, name: 'CELADON CITY' }, Route16: { x: 5, y: 5, name: 'ROUTE 16' },
      CeladonPokecenter: { x: 7, y: 5, name: 'CELADON CITY' }, CeladonDiner: { x: 7, y: 5, name: 'CELADON CITY' },
      CeladonChiefHouse: { x: 7, y: 5, name: 'CELADON CITY' }, CeladonHotel: { x: 7, y: 5, name: 'CELADON CITY' },
    });
  });

  it('walks Route 7 to Celadon and back on both rows with Pikachu and each map track', async () => {
    for (const [routeY, cityY] of [[2, 10], [3, 11]] as const) {
      await world('Route7', 0, routeY);
      expect(host.pikachuFollower.visible).toBe(true);
      const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
      host.player.direction = 'left';
      await steps('L');
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonCity', 49, cityY]);
      expect(host.pikachuFollower.visible).toBe(true);
      expect(music.mock.calls.map(call => call[0])).toContain('celadon');
      music.mockClear();
      await steps('R');
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route7', 0, routeY]);
      expect(host.pikachuFollower.visible).toBe(true);
      expect(music.mock.calls.map(call => call[0])).toContain('routes3');
    }
  });

  it.each([
    ['CeladonPokecenter', 41, 9, [[3, 7], [4, 7]]],
    ['CeladonDiner', 31, 27, [[3, 7], [4, 7]]],
    ['CeladonChiefHouse', 35, 27, [[2, 7], [3, 7]]],
    ['CeladonHotel', 43, 27, [[3, 7], [4, 7]]],
  ] as const)('walks into %s and back out through both mats', async (building, doorX, doorY, mats) => {
    await world('CeladonCity', doorX, doorY + 1);
    expect(host.gameMap.isWalkable(doorX * 2, (doorY + 1) * 2)).toBe(true);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe(building);
    const follower = () => [host.pikachuFollower.visible, host.pikachuFollower.tileX / 2 - host.player.mapStepX,
      host.pikachuFollower.tileY / 2 - host.player.mapStepY];
    expect(follower()).toEqual([true, 1, 0]); // SetPikachuSpawnOutside: right of the player
    for (const [matX, matY] of mats) {
      await world(building, matX, matY - 1);
      host.player.direction = 'down';
      await step('down');
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
        .toEqual(['CeladonCity', doorX, doorY + 1]);
      expect(follower()).toEqual([true, 0, -1]); // SetPikachuSpawnBackOutside: left in the door as the player steps out
    }
  });

  it('keeps the Diner, Chief’s house and Hotel on city music; the Center changes to Pokecenter music', async () => {
    const requests = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    for (const [building, doorX, doorY] of [
      ['CeladonDiner', 31, 27], ['CeladonChiefHouse', 35, 27], ['CeladonHotel', 43, 27], ['CeladonPokecenter', 41, 9],
    ] as const) {
      await world('CeladonCity', doorX, doorY + 1, []);
      for (let i = 0; i < 120; i++) tick();
      requests.mockClear();
      host.player.direction = 'up'; await step('up');
      expect(host.gameMap.mapData?.name).toBe(building);
      expect(requests.mock.calls.map(call => call[0])).toContain(building === 'CeladonPokecenter' ? 'pokecenter' : 'celadon');
    }
  });

  it('keeps the Dept Store 5F door closed while leaving control on the approach tile', async () => {
    const shut = [[39, 19, 39, 20, 'up']] as const;
    for (const [x, y, startX, startY, direction] of shut) {
      if (x === 39) expect(map('CeladonCity').warps.find(warp => warp.x === x && warp.y === y)?.destMap).toBe('CeladonMart5F');
      await world('CeladonCity', startX, startY, []);
      expect(host.gameMap.isWalkable(2 * startX, 2 * startY), `approach ${startX},${startY}`).toBe(true);
      const doorStepOpen = host.gameMap.isWalkable(2 * x, 2 * y);
      host.player.direction = direction;
      await step(direction);
      const stoppedY = doorStepOpen ? y : startY;
      expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY], `door ${x},${y}`)
        .toEqual(['overworld', 'CeladonCity', x, stoppedY]);
      await step(direction === 'up' ? 'down' : 'up');
      expect(host.state).toBe('overworld'); // the unimplemented doorway returns control even when its tile is blocked
    }
  });

  it('walks and bikes across the Celadon Route 16 connection and reaches the east-side Snorlax square', async () => {
    await world('CeladonCity', 0, 18, []);
    const route16 = map('Route16');
    const blockset = JSON.parse(readFileSync('data/blockset_overworld.json', 'utf8')) as number[][];
    const routeTile = (tx: number, ty: number) => {
      const bx = Math.floor(tx / 4), by = Math.floor(ty / 4), block = route16.blocks[by * route16.width + bx]!;
      return blockset[block]![((ty % 4) * 4) + (tx % 4)]!;
    };
    expect(host.gameMap.getTileAt(-2, 37)).toBe(routeTile(78, 21)); // city row 18 aligns with Route 16 row 10
    const connectedOpenRows = Array.from({ length: 36 }, (_, y) => y)
      .filter(y => host.gameMap.collisionTiles.has(host.gameMap.getTileAt(-2, 2 * y + 1)));
    expect(connectedOpenRows).toEqual([18]);
    await step('left');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.state])
      .toEqual(['Route16', 39, 10, 'overworld']);
    const routeObjects = new Set(route16.npcs.map(npc => npc.id));
    expect(host.overworldDeps().npcs.some(npc => routeObjects.has(npc.data.id))).toBe(true);

    // Snorlax at (26,10) blocks the only road row. The open squares on this side
    // are exactly (27,10) through (39,10); the upper doors cannot be reached.
    const blocked = new Set([...route16.warps.map(w => `${w.x},${w.y}`), ...route16.npcs.map(n => `${n.x},${n.y}`)]);
    const queue: [number, number][] = [[39, 10]], seen = new Set(['39,10']);
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i]!;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
        if (nx < 0 || nx >= host.gameMap.width * 2 || ny < 0 || ny >= host.gameMap.height * 2
          || seen.has(key) || blocked.has(key) || !host.gameMap.isWalkable(nx * 2, ny * 2)) continue;
        seen.add(key); queue.push([nx, ny]);
      }
    }
    expect([...seen].sort()).toEqual(Array.from({ length: 13 }, (_, i) => `${i + 27},10`).sort());
    expect(seen.has('27,10')).toBe(true);
    expect(seen.has('24,4')).toBe(false);
    expect(seen.has('24,5')).toBe(false);

    await step('right');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonCity', 0, 18]);

    await world('CeladonCity', 0, 18, []);
    setWalkBikeSurfState(1); host.player.syncBikeSprite();
    for (let i = 0; i < 80; i++) { tick(['left']); await Promise.resolve(); }
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.state])
      .toEqual(['Route16', 35, 10, 'overworld']);

    await world('CeladonCity', 0, 18, []);
    setWalkBikeSurfState(1); host.player.syncBikeSprite();
    await step('left');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route16', 39, 10]);
    await step('right');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonCity', 0, 18]);
    setWalkBikeSurfState(0); host.player.syncBikeSprite();

    await world('CeladonCity', 0, 18, []);
    host.startScript([{ type: 'pushPlayer', direction: 'left' }]);
    for (let i = 0; i < 3000 && getActiveScript(); i++) { tick(pulseA()); await Promise.resolve(); }
    if (host.state === 'transition') await host.finishFade();
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['overworld', 'Route16', 39, 10]);
  });

  it('keeps the shortcut and PP Up reachable without Cut, while the gym approach needs the south tree', async () => {
    const cut = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as CutData;
    await world('CeladonCity', 41, 10, []);
    expect(reachable([41, 10], [48, 16])).toBe(true);
    expect(hasFlag('HIDDEN_ITEM_CELADON_CITY_PP_UP')).toBe(false);
    expect(reachable([41, 10], [12, 28])).toBe(false);
    expect(replaceFacedCutBlock(host.gameMap, 2 * 35, 2 * 32, cut)).toBe(true);
    expect(reachable([41, 10], [12, 28])).toBe(true);
  });

  it('takes the hidden PP Up at its one square and keeps it collected', async () => {
    await world('CeladonCity', 48, 16, []);
    host.player.direction = 'up';
    const lookup = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
    const interaction = host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag);
    expect(interaction).toEqual({ item: 'PP_UP', flag: 'HIDDEN_ITEM_CELADON_CITY_PP_UP' });
    expect(host.gameMap.getHiddenEventAt(48, 15)).toMatchObject({ x: 48, y: 15, item: 'PP_UP' });
    lookup.mockRestore();
    if (!interaction || !('item' in interaction)) throw new Error('Celadon PP Up interaction was not found');
    host.startScript(hiddenItemScript(interaction.flag, interaction.item));
    until(() => hasFlag('HIDDEN_ITEM_CELADON_CITY_PP_UP') && host.state === 'overworld' && !getActiveScript(), pulseA, 3000);
    expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag)).toBeNull();
    expect(host.bag.getCount('PP_UP')).toBe(1);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([hasFlag('HIDDEN_ITEM_CELADON_CITY_PP_UP'), host.bag.getCount('PP_UP')]).toEqual([true, 1]);
  });

  it('keeps the Hotel from acting as a Center, while the Celadon Center exposes nurse, PC, bench and Chansey', async () => {
    const center = map('CeladonPokecenter'), hotel = map('CeladonHotel');
    expect(center.hiddenEvents).toEqual([
      { x: 0, y: 4, facing: 'left', program: 'CeladonCityPokecenterBenchGuyText', text: expect.any(String) },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ]);
    expect(getTextScript('pokecenterNurse')).toBeDefined();
    expect(getTextHandler('CeladonPokecenter', 5)?.({ hasFlag: () => false, bag: host.bag, ownedCount: 0,
      facing: 'up', step: { x: 0, y: 0 }, party: [] })).toContainEqual({ type: 'playCry', species: 0x28 });
    expect(hotel.hiddenEvents?.some(event => event.scriptId === 'POKECENTER_PC')).toBe(false);
    expect(hotel.npcs.some(npc => npc.id === 'nurse')).toBe(false);
    expect(getTextHandler('CeladonHotel', 1)).toBeUndefined();
    expect(getTextProgramData().textPointers.CeladonHotel_TextPointers?.[0]).toMatchObject({ call: 'text' });
    expect(getTextProgramData().textPointers.CeladonPokecenter_TextPointers?.[0]).toEqual({ call: 'script', script: 'pokecenterNurse' });
    await world('CeladonHotel', 3, 2, []);
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'PalletTown', destWarpId: 0 });
  });

  it('heals at the Center, saves there, reloads, and uses whiteout, Dig, Teleport and Escape Rope landing paths', async () => {
    await world('CeladonPokecenter', 3, 2, [mon(1)]);
    const nurse = getTextScript('pokecenterNurse')!;
    const deps = host.overworldDeps();
    const nurseCommands = nurse({ hasFlag, bag: host.bag, ownedCount: 0, facing: 'up',
      step: { x: host.player.mapStepX, y: host.player.mapStepY }, party: host.playerParty,
      findNpc: deps.findNpc, onHeal: deps.onPokecenterHeal });
    expect(nurseCommands).toContainEqual({ type: 'printText', program: 'PokemonCenterWelcomeText' });
    const yes = nurseCommands.find(command => command.type === 'yesNoChoice');
    if (!yes || yes.type !== 'yesNoChoice') throw new Error('Pokecenter nurse has no heal choice');
    expect(yes.yes).toContainEqual({ type: 'healingMachine' });
    expect(yes.yes).toContainEqual({ type: 'healParty' });
    const onHeal = yes.yes.find(command => command.type === 'callback');
    if (!onHeal || onHeal.type !== 'callback') throw new Error('Pokecenter nurse has no blackout callback');
    onHeal.fn();
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'CeladonCity', destWarpId: 5 });
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect(host.gameMap.mapData?.name).toBe('CeladonPokecenter');
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'CeladonCity', destWarpId: 5 });

    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp(); await host.finishFade();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction])
      .toEqual(['CeladonCity', 41, 10, 'down']);

    for (const [mapName, hideSprites] of [['DiglettsCave', true], ['Route4', true], ['RockTunnelB1F', false]] as const) {
      await world(mapName, 5, 6, []);
      live.beginEscapeRope(hideSprites);
      for (let i = 0; i < 1600 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction])
        .toEqual(['CeladonCity', 41, 10, 'down']);
    }
  });
});

describe('D3 checkpoint-02 by button (Claude\'s check, note 305)', () => {
  type Print = (source: unknown, options?: unknown) => void;
  type Printer = { textBox: { print: Print; show: Print } };
  const holdA = () => frameNow() % 8 < 4 ? ['a' as const] : [];
  /** Presses A at what the player faces, plays the script out, and returns what it printed and in which box. */
  async function pressA(): Promise<[string, string][]> {
    const box = (host as unknown as Printer).textBox;
    const print = box.print.bind(box);
    const printed: [string, string][] = [];
    const spy = vi.spyOn(box, 'print').mockImplementation((source, options) => {
      if (source && typeof source === 'object' && 'program' in source)
        printed.push([String(source.program), (options as { box?: string } | undefined)?.box ?? 'new']);
      return print(source, options);
    });
    const show = box.show.bind(box); // an ordinary sign or person: DisplayTextID's own box
    const showSpy = vi.spyOn(box, 'show').mockImplementation((text, options) => {
      printed.push([(options as { program?: string } | undefined)?.program ?? String(text), 'keep']);
      return show(text, options);
    });
    for (let i = 0; i < 60 && host.state === 'overworld'; i++) { tick(holdA()); await Promise.resolve(); }
    expect(host.state).not.toBe('overworld');
    for (let i = 0; i < 9000 && (host.state !== 'overworld' || getActiveScript()); i++) { tick(holdA()); await Promise.resolve(); }
    expect(host.state).toBe('overworld');
    spy.mockRestore(); showSpy.mockRestore();
    return printed;
  }
  async function facing(name: string, x: number, y: number, direction: 'up' | 'down' | 'left' | 'right', party = [] as ReturnType<typeof mon>[]) {
    await world(name, x, y, party);
    expect(host.gameMap.isWalkable(2 * x, 2 * y), `${name} ${x},${y}`).toBe(true);
    host.player.direction = direction;
  }
  beforeEach(() => { clearFlag('GOT_TM41'); clearFlag('GOT_COIN_CASE'); });

  it('reaches the Gym Guide from the Diner\'s door and takes the COIN CASE once', async () => {
    await facing('CeladonDiner', 1, 1, 'left');
    expect(reachable([3, 6], [1, 1])).toBe(true);
    expect(host.gameMap.isWalkable(0, 4)).toBe(false); // his table: he is reached from the side
    expect((await pressA()).map(row => row[0])).toEqual([
      'CeladonDinerPrintGymGuideText.ImFlatOutBustedText', 'CeladonDinerPrintGymGuideText.ReceivedCoinCaseText']);
    expect([host.bag.getCount('COIN_CASE'), hasFlag('GOT_COIN_CASE')]).toEqual([1, true]);
    for (let i = 0; i < 10; i++) tick();
    expect((await pressA()).map(row => row[0])).toEqual(['CeladonDinerPrintGymGuideText.WinItBackText']);
    expect(host.bag.getCount('COIN_CASE')).toBe(1);
  });

  it('leaves the TM41 man on his island: land beside him, only the pond around it, so he waits for SURF', async () => {
    await facing('CeladonCity', 22, 17, 'up');
    expect(reachable([41, 10], [22, 17])).toBe(false);
    const cut = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as CutData;
    for (const [x, y] of [[35, 32], [47, 20]] as const) expect(replaceFacedCutBlock(host.gameMap, 2 * x, 2 * y, cut)).toBe(true);
    expect(reachable([41, 10], [22, 17])).toBe(false);
    for (let x = 21; x <= 24; x++) for (let y = 18; y <= 21; y++)
      expect(host.gameMap.getTileAt(2 * x, 2 * y + 1), `pond ${x},${y}`).toBe(0x14); // WaterTile
    expect(reachable([41, 10], [22, 22])).toBe(true); // the shore the player will surf from
    expect((await pressA()).map(row => row[0])).toEqual(['CeladonCityGramps3Text.Text', 'CeladonCityGramps3Text.ReceivedTM41Text']);
    expect([host.bag.getCount('TM41'), hasFlag('GOT_TM41')]).toEqual([1, true]);
  });

  it('answers at all nine signs and both bench guys; Poliwrath cries in the box it opened', async () => {
    await facing('CeladonCity', 29, 12, 'right');
    const cry = vi.spyOn(audio, 'playCry');
    expect(await pressA()).toEqual([['CeladonCityPoliwrathText', 'keep']]);
    expect(cry.mock.calls.map(call => call[0])).toEqual([0x6f]);
    for (const [x, y, standY, words] of [
      [27, 15, 14, 'X ACCURACY'], [19, 15, 16, 'Rainbow Dreams'], [42, 9, 10, 'Heal Your'], [13, 29, 30, 'LEADER: ERIKA'],
      [21, 9, 10, 'CELADON MANSION'], [12, 13, 14, 'DEPT. STORE!'], [39, 21, 20, 'GUARD SPEC.'], [33, 21, 20, 'PRIZE EXCHANGE'],
      [27, 21, 22, 'ROCKET GAME CORNER'],
    ] as const) {
      host.reset();
      await facing('CeladonCity', x, standY, standY > y ? 'up' : 'down');
      const printed = await pressA();
      expect(printed, `sign ${x},${y}`).toHaveLength(1);
      expect(printed[0]![0], `sign ${x},${y}`).toContain(words);
    }
    for (const [name, program] of [
      ['CeladonPokecenter', 'CeladonCityPokecenterBenchGuyText'], ['CeladonHotel', 'CeladonCityHotelText'],
    ] as const) {
      host.reset();
      await facing(name, 1, 4, 'left');
      expect((await pressA()).map(row => row[0]), name).toEqual([program]);
    }
  });

  it('heals at the nurse\'s counter and returns there; the Hotel\'s Granny, on the same square, only talks', async () => {
    const hurt = mon(1); hurt.currentHp = 1;
    await facing('CeladonHotel', 3, 3, 'up', [hurt]);
    expect((await pressA())[0]![0]).toContain('hotel for');
    expect([host.playerParty[0]!.currentHp, live.lastBlackoutWarp.destMap]).toEqual([1, 'PalletTown']);
    await facing('CeladonPokecenter', 3, 3, 'up');
    await pressA();
    expect(host.playerParty[0]!.currentHp).toBe(host.playerParty[0]!.maxHp);
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'CeladonCity', destWarpId: 5 });
  });

  it('leaves the city\'s song playing through the Diner, Chief\'s house and Hotel doors', async () => {
    const play = MusicEngine.prototype.play;
    let starts = 0;
    vi.spyOn(MusicEngine.prototype, 'play').mockImplementation(function (this: MusicEngine, data) { starts++; return play.call(this, data); });
    await Promise.all(['celadon', 'lavender'].map(audio.preloadMusic));
    for (const [building, x, y] of [['CeladonDiner', 31, 27], ['CeladonChiefHouse', 35, 27], ['CeladonHotel', 43, 27]] as const) {
      await world('LavenderTown', 3, 6, []); // another song first, so the city's has to start
      for (let i = 0; i < 300; i++) { tick(); await Promise.resolve(); }
      const lavender = starts;
      await world('CeladonCity', x, y + 1, []);
      for (let i = 0; i < 300; i++) { tick(); await Promise.resolve(); }
      expect(starts, 'the city\'s song started').toBe(lavender + 1);
      const before = starts;
      host.player.direction = 'up'; await step('up');
      expect(host.gameMap.mapData?.name).toBe(building);
      for (let i = 0; i < 120; i++) { tick(); await Promise.resolve(); }
      expect(starts, building).toBe(before);
    }
  });

  it('opens the tree at (47,20) as a shortcut only: both of its sides are reachable without CUT', async () => {
    await world('CeladonCity', 41, 10, []);
    expect([reachable([41, 10], [46, 20]), reachable([41, 10], [48, 20]), reachable([46, 20], [47, 20])]).toEqual([true, true, false]);
    const cut = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as CutData;
    expect(replaceFacedCutBlock(host.gameMap, 2 * 47, 2 * 20, cut)).toBe(true);
    expect(reachable([46, 20], [47, 20])).toBe(true);
    expect(reachable([41, 10], [12, 28])).toBe(false); // the Gym still needs the other tree
  });
});
