import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import * as audio from '../audio';
import * as input from '../input';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { resolveLastMap } from '../rom/extractors/maps';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { isObjectHidden, TOGGLE } from './toggleable_objects';
import { reachable, step, steps } from '../test/route7_route8_test_helpers';
import { updateOverworld } from './overworld_controller';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { getActiveScript } from '../script/script_controller';
import { pokemonToBoxed } from '../pokemon_storage';
import { GameMap } from './map';
import { restorePikachuHappiness } from '../pikachu/pikachu_happiness';
import { getPlayerId, getPlayerName } from '../core/player_state';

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

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
beforeAll(() => loadMainBattleRig());
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });
afterEach(() => vi.restoreAllMocks());

describe('D3 checkpoint-03 Celadon Mansion', () => {
  it('pins the five maps, exact reciprocal warp graph, hidden interactions, palette, music and parent map', () => {
    const city = map('CeladonCity');
    expect(city.warps.filter(w => w.destMap === 'CeladonMansion1F')).toEqual([
      { x: 24, y: 9, destMap: 'CeladonMansion1F', destWarpId: 0 },
      { x: 24, y: 3, destMap: 'CeladonMansion1F', destWarpId: 2 },
      { x: 25, y: 3, destMap: 'CeladonMansion1F', destWarpId: 2 },
    ]);
    expect(map('CeladonMansion1F').warps).toEqual([
      { x: 4, y: 11, destMap: 'CeladonCity', destWarpId: 2 },
      { x: 5, y: 11, destMap: 'CeladonCity', destWarpId: 2 },
      { x: 4, y: 0, destMap: 'CeladonCity', destWarpId: 4 },
      { x: 7, y: 1, destMap: 'CeladonMansion2F', destWarpId: 1 },
      { x: 2, y: 1, destMap: 'CeladonMansion2F', destWarpId: 2 },
    ]);
    expect(map('CeladonMansion2F').warps).toEqual([
      { x: 6, y: 1, destMap: 'CeladonMansion3F', destWarpId: 0 },
      { x: 7, y: 1, destMap: 'CeladonMansion1F', destWarpId: 3 },
      { x: 2, y: 1, destMap: 'CeladonMansion1F', destWarpId: 4 },
      { x: 4, y: 1, destMap: 'CeladonMansion3F', destWarpId: 3 },
    ]);
    expect(map('CeladonMansionRoofHouse').hiddenEvents).toEqual([
      { x: 3, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 4, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 3, y: 4, scriptId: 'CELADON_MANSION_NOTEBOOK' },
    ]);
    expect(map('CeladonMansion2F').hiddenEvents).toEqual([{ x: 0, y: 5, scriptId: 'POKECENTER_PC', facing: 'up' }]);
    expect(map('CeladonMansion3F').signs.map(sign => [sign.textId, sign.x, sign.y])).toEqual([
      [5, 1, 3], [6, 4, 3], [7, 1, 6], [8, 4, 9],
    ]);
    expect(map('CeladonMansionRoofHouse').npcs.find(npc => npc.id === 'eevee')?.objectId).toBe(2);
    expect(TOGGLE.CELADON_MANSION_EEVEE_GIFT).toBe(0x45);
    for (const name of ['CeladonMansion1F', 'CeladonMansion2F', 'CeladonMansion3F', 'CeladonMansionRoof', 'CeladonMansionRoofHouse']) {
      expect(resolveLastMap(name)).toBe('CeladonCity');
      expect(getMapPalette(name)).toBe('CELADON');
      expect(getMapMusic(name)).toBe('celadon');
    }
    expect(warpSpawnState('CeladonCity', 'OVERWORLD', 'CeladonMansion1F', 'MANSION', 'down')).toBe(3);
    expect(warpSpawnState('CeladonCity', 'OVERWORLD', 'CeladonMansion1F', 'MANSION', 'up')).toBe(1);
    expect(isObjectHidden('CeladonMansionRoofHouse', 2)).toBe(false);
  });

  it.each([
    ['front', 24, 10, 'up', 4, 11], ['back-left', 24, 2, 'down', 4, 0], ['back-right', 25, 2, 'down', 4, 0],
  ] as const)('opens the Celadon Mansion %s entrance at the expected landing and door step', async (_label, x, y, direction, destX, destY) => {
    await world('CeladonCity', x, y, []);
    expect(map('CeladonCity').warps.some(w => w.x === x && w.y === (direction === 'up' ? y - 1 : y + 1) && w.destMap === 'CeladonMansion1F')).toBe(true);
    host.player.direction = direction;
    await step(direction);
    if (host.gameMap.mapData?.name === 'CeladonCity') await step(direction);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([
      'CeladonMansion1F', destX, direction === 'down' ? destY + 1 : destY,
    ]);
  });

  it.each([
    ['front', 24, 10, 'up', [true, 1, 0]],
    ['back', 24, 2, 'down', [true, 0, -1]],
  ] as const)('places Pikachu at the %s entrance using the delayed-map spawn', async (_label, x, y, direction, expected) => {
    await world('CeladonCity', x, y);
    host.player.direction = direction;
    await step(direction);
    if (host.gameMap.mapData?.name === 'CeladonCity') await step(direction);
    const follower = [host.pikachuFollower.visible, host.pikachuFollower.tileX / 2 - host.player.mapStepX,
      host.pikachuFollower.tileY / 2 - host.player.mapStepY];
    expect(host.gameMap.mapData?.name).toBe('CeladonMansion1F');
    expect(follower).toEqual(expected);
  });

  it('reaches the north alley and back entrance without Cut, and returns through the LAST_MAP back door', async () => {
    await world('CeladonCity', 20, 10, []);
    expect(reachable([20, 10], [24, 2])).toBe(true);
    await world('CeladonMansion1F', 4, 1, []);
    host.player.direction = 'up';
    await step('up');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction])
      .toEqual(['CeladonCity', 25, 3, 'up']);
    expect(host.ow.doorExitStep).toBe(false);
  });

  it('walks the back staircase route to the Eevee house while the front roof route cannot reach it', async () => {
    await world('CeladonMansion1F', 4, 1, []);
    await steps('L2');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonMansion2F', 2, 1]);
    await steps('R2');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonMansion3F', 4, 1]);
    await steps('L2');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonMansionRoof', 2, 2]);
    await steps('R2D6L2U');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonMansionRoofHouse', 2, 7]);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'eevee')?.hidden).toBe(false);
    await world('CeladonMansionRoof', 6, 1, []);
    expect(reachable([6, 1], [2, 6])).toBe(false);
  });

  it('keeps the Celadon music channel running through every back staircase', async () => {
    audio.stopAllMusic();
    await audio.playMusic('celadon');
    const music = audio.getBattleAudioEngines().music;
    const channel = music.getChannel(1);
    expect(channel).toBeDefined();

    await world('CeladonMansion1F', 4, 1, []);
    await steps('L2R2L2');
    for (let i = 0; i < 180; i++) { tick(); await Promise.resolve(); }
    expect(music.getChannel(1)).toBe(channel);
    audio.stopAllMusic();
  });

  async function finishEeveeInteraction() {
    let started = false;
    let submittedName = false;
    let sawNicknameScreen = false;
    for (let i = 0; i < 20000; i++) {
      const active = getActiveScript();
      if (active && !started) expect(active.commands.some(command => command.type === 'givePokemon')).toBe(true);
      if (active) started = true;
      let pressed: ('a' | 'start')[] = [];
      if (host.state === 'naming_screen') {
        sawNicknameScreen = true;
        if (!submittedName) { pressed = ['start']; submittedName = true; }
      } else if (frameNow() % 8 < 4) pressed = ['a'];
      tick(pressed);
      if (started && host.state === 'overworld' && !getActiveScript()) {
        for (let n = 0; n < 8; n++) tick();
        expect(sawNicknameScreen).toBe(true);
        return;
      }
    }
    throw new Error(`Eevee interaction did not finish: ${host.state}`);
  }

  async function talkToEevee(party: ReturnType<typeof mon>[]) {
    await world('CeladonMansionRoofHouse', 2, 7, party);
    await steps('U2R3U2L');
    host.player.direction = 'left';
    await finishEeveeInteraction();
  }

  it('takes Eevee from the live roof house, hides the ball, and keeps it hidden after Continue', async () => {
    await talkToEevee([mon()]);
    expect(host.playerParty.some(pokemon => pokemon.species.id === 133)).toBe(true);
    expect(isObjectHidden('CeladonMansionRoofHouse', 2)).toBe(true);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'eevee')?.hidden).toBe(true);

    host.writeSave();
    host.reset();
    await host.loadSavedGame();
    await host.finishFade();
    host.state = 'overworld';
    expect(host.playerParty.some(pokemon => pokemon.species.id === 133)).toBe(true);
    expect(isObjectHidden('CeladonMansionRoofHouse', 2)).toBe(true);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'eevee')?.hidden).toBe(true);
  });

  it('leaves the Eevee ball visible when all storage is full, then gives it on retry after space opens', async () => {
    const party = [mon(), mon(19), mon(20), mon(21), mon(22), mon(23)];
    await world('CeladonMansionRoofHouse', 2, 7, party);
    for (const [boxIndex, box] of host.boxes.entries()) {
      for (let slot = 0; slot < 20; slot++) box.push(pokemonToBoxed(mon(19 + (boxIndex + slot) % 3, 3)));
    }
    await steps('U2R3U2L');
    host.player.direction = 'left';
    let started = false;
    for (let i = 0; i < 20000; i++) {
      if (getActiveScript()) started = true;
      tick(frameNow() % 8 < 4 ? ['a'] : []);
      if (started && host.state === 'overworld' && !getActiveScript()) {
        for (let n = 0; n < 8; n++) tick();
        break;
      }
      if (i === 19999) throw new Error(`full-box Eevee interaction did not finish: ${host.state}`);
    }
    expect(host.playerParty).toHaveLength(6);
    expect(host.playerParty.some(pokemon => pokemon.species.id === 133)).toBe(false);
    expect(host.boxes.every(box => box.length === 20)).toBe(true);
    expect(isObjectHidden('CeladonMansionRoofHouse', 2)).toBe(false);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'eevee')?.hidden).toBe(false);

    host.boxes[0].pop();
    await finishEeveeInteraction();
    expect(host.playerParty).toHaveLength(6);
    expect(host.boxes[0]).toHaveLength(20);
    expect(host.boxes[0].some(pokemon => pokemon.speciesName.toUpperCase() === 'EEVEE')).toBe(true);
    expect(isObjectHidden('CeladonMansionRoofHouse', 2)).toBe(true);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'eevee')?.hidden).toBe(true);
  });

  it('blocks the door step at every blocked landing, with one collision sound', async () => {
    const entries = [
      ['CeladonMansion2F', 2, 1, 'wall'], ['CeladonMansion1F', 2, 1, 'wall'],
      ['CeladonMansion3F', 4, 1, 'wall'], ['CeladonMansion2F', 4, 1, 'wall'],
      ['CeladonMansion3F', 2, 1, 'wall'], ['CeruleanCity', 27, 11, 'person'],
    ] as const;
    for (const [name, x, y, cause] of entries) {
      await world(name, x, y, []);
      if (cause === 'wall') expect(host.gameMap.isWalkable(x * 2, y * 2 + 2), `${name} (${x},${y})`).toBe(false);
      if (cause === 'person') expect(host.overworldDeps().npcs.some(npc => npc.data.id === 'guard2')).toBe(true);
      host.player.direction = 'left';
      host.ow.doorExitStep = true;
      const sfx = vi.spyOn(audio, 'playSFX').mockImplementation(() => Promise.resolve());
      vi.spyOn(audio, 'isSfxPlaying').mockReturnValue(false);
      const before = [host.player.mapStepX, host.player.mapStepY];
      updateOverworld(host.overworldDeps(), host.ow);
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual(before);
      expect(host.player.direction).toBe('down');
      expect(host.ow.doorExitStep).toBe(false);
      expect(sfx.mock.calls.filter(([name]) => name === 'collision')).toHaveLength(1);
      vi.restoreAllMocks();
    }
  });
});

describe('D3 checkpoint-03 on foot and by button (Claude\'s check, note 305)', () => {
  const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY];
  const DIRS = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]] as const;

  /** Walks by held input to a square, around people, stepping on no warp but the goal. Ends where the goal leads. */
  async function walkTo(x: number, y: number): Promise<void> {
    const name = host.gameMap.mapData?.name;
    for (let moves = 0; moves < 400; moves++) {
      if (host.gameMap.mapData?.name !== name || (host.player.mapStepX === x && host.player.mapStepY === y)) return;
      const people = new Set(host.overworldDeps().npcs.filter(n => !n.hidden).map(n => `${Math.round(n.tileX / 2)},${Math.round(n.tileY / 2)}`));
      const from = new Map<string, { prev: string; dir: 'up' | 'down' | 'left' | 'right' } | null>();
      const start = `${host.player.mapStepX},${host.player.mapStepY}`, goal = `${x},${y}`;
      from.set(start, null);
      const queue = [start];
      for (let i = 0; i < queue.length && !from.has(goal); i++) {
        const [cx, cy] = queue[i]!.split(',').map(Number) as [number, number];
        for (const [dir, dx, dy] of DIRS) {
          const nx = cx + dx, ny = cy + dy, key = `${nx},${ny}`;
          if (from.has(key) || people.has(key) || !host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
          if (nx < 0 || ny < 0 || nx >= host.gameMap.width * 2 || ny >= host.gameMap.height * 2) continue;
          if (key !== goal && host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
          from.set(key, { prev: queue[i]!, dir }); queue.push(key);
        }
      }
      if (!from.has(goal)) { for (let i = 0; i < 30; i++) tick(); continue; } // someone stands in the way
      let key = goal, dir: 'up' | 'down' | 'left' | 'right' = 'down';
      while (key !== start) { const link = from.get(key)!; dir = link.dir; key = link.prev; }
      await step(dir);
    }
    throw new Error(`no way to ${x},${y} from ${at().join()}`);
  }

  /** A mat warps at once when walked onto facing out; otherwise it takes another press. */
  async function leave(name: string, dir: 'up' | 'down'): Promise<void> {
    if (host.gameMap.mapData?.name === name) await step(dir);
  }

  const songRestarts = () => {
    const start = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    return () => [...new Set(start.mock.calls.map(call => call[0]))];
  };

  it('walks the back way from the city to the roof house, down again and out by the alley, with Pikachu', async () => {
    const songs = songRestarts();
    await world('CeladonCity', 20, 10);
    await walkTo(25, 2);
    await step('down');
    if (host.gameMap.mapData?.name === 'CeladonCity') await step('down');
    expect(host.gameMap.mapData?.name).toBe('CeladonMansion1F');
    for (const [x, y, landing] of [
      [2, 1, ['CeladonMansion2F', 2, 1]], [4, 1, ['CeladonMansion3F', 4, 1]], [2, 1, ['CeladonMansionRoof', 2, 2]],
      [2, 7, ['CeladonMansionRoofHouse', 2, 7]],
    ] as const) { await walkTo(x, y); expect(at()).toEqual(landing); expect(host.pikachuFollower.visible).toBe(true); }
    await walkTo(4, 2);
    await walkTo(3, 7); await leave('CeladonMansionRoofHouse', 'down');
    expect(at()).toEqual(['CeladonMansionRoof', 2, 8]);
    for (const [x, y, landing] of [
      [2, 1, ['CeladonMansion3F', 2, 1]], [4, 1, ['CeladonMansion2F', 4, 1]], [2, 1, ['CeladonMansion1F', 2, 1]],
    ] as const) { await walkTo(x, y); expect(at()).toEqual(landing); expect(host.player.direction).toBe('down'); }
    await walkTo(4, 1); await step('up'); await leave('CeladonMansion1F', 'up');
    expect([...at(), host.player.direction, host.pikachuFollower.visible]).toEqual(['CeladonCity', 25, 3, 'up', true]);
    expect(songs().filter(song => song !== 'celadon')).toEqual([]);
  });

  it('walks the front way up to the closed roof corridor, down again and out of the front door', async () => {
    await world('CeladonCity', 24, 10);
    await step('up');
    expect(at()).toEqual(['CeladonMansion1F', 4, 11]);
    const trail: unknown[] = [];
    for (const [x, y] of [[7, 1], [6, 1], [7, 1]] as const) { await walkTo(x, y); trail.push(at()); }
    expect(trail.map(t => (t as unknown[])[0])).toEqual(['CeladonMansion2F', 'CeladonMansion3F', 'CeladonMansionRoof']);
    const [, rx, ry] = at() as [string, number, number];
    expect(reachable([rx, ry], [1, 10])).toBe(true);
    expect(reachable([rx, ry], [2, 8])).toBe(false);
    await walkTo(1, 10);
    for (const [x, y, name] of [[6, 1, 'CeladonMansion3F'], [6, 1, 'CeladonMansion2F'], [7, 1, 'CeladonMansion1F']] as const) {
      await walkTo(x, y); expect(at()[0]).toBe(name);
    }
    await walkTo(4, 11); await leave('CeladonMansion1F', 'down');
    expect(at()).toEqual(['CeladonCity', 24, 10]);
  });

  it('derives the blocked door landings from every committed map', async () => {
    const maps = readdirSync('data/maps').map(file => file.replace('.json', ''));
    const names = new Set(maps), found = new Set<string>();
    const seen = new Set<string>();
    for (const source of maps) for (const warp of map(source).warps) {
      if (!names.has(warp.destMap)) continue;
      const landing = map(warp.destMap).warps[warp.destWarpId];
      if (!landing || seen.has(`${warp.destMap} ${landing.x},${landing.y}`)) continue;
      seen.add(`${warp.destMap} ${landing.x},${landing.y}`);
      const gameMap = new GameMap();
      await gameMap.load(warp.destMap);
      if (!gameMap.isDoorTile(2 * landing.x, 2 * landing.y)) continue;
      const person = map(warp.destMap).npcs.some(npc => npc.x === landing.x && npc.y === landing.y + 1);
      if (person || !gameMap.isWalkable(2 * landing.x, 2 * landing.y + 2)) found.add(`${warp.destMap} ${landing.x},${landing.y}`);
    }
    expect([...found].sort()).toEqual(['CeladonMansion1F 2,1', 'CeladonMansion2F 2,1', 'CeladonMansion2F 4,1',
      'CeladonMansion3F 2,1', 'CeladonMansion3F 4,1', 'CeruleanCity 27,11', 'SaffronCity 13,11', 'SaffronCity 18,21', 'SaffronCity 34,3', 'SaffronCity 7,5']);
  });

  it('takes Eevee only from beside its table: HOUSE has no counter tiles to reach over', async () => {
    const eevee = () => host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, () => false);
    await world('CeladonMansionRoofHouse', 4, 5, []);
    const press = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
    for (const [x, y, dir, found] of [[4, 5, 'up', false], [2, 3, 'right', false], [4, 2, 'down', true], [5, 3, 'left', true]] as const) {
      await world('CeladonMansionRoofHouse', x, y, []);
      host.player.direction = dir;
      expect(eevee() !== null, `${x},${y} ${dir}`).toBe(found);
    }
    press.mockRestore();
  });

  type Printer = { textBox: { print(source: unknown, options?: unknown): void } };
  /** Presses A at what the player faces, then plays it out with `press`; returns the programs printed. */
  async function talk(press: () => ('a' | 'b' | 'down')[] = () => frameNow() % 8 < 4 ? ['a'] : []): Promise<string[]> {
    const box = (host as unknown as Printer).textBox, print = box.print.bind(box), printed: string[] = [];
    const spy = vi.spyOn(box, 'print').mockImplementation((source, options) => {
      if (source && typeof source === 'object' && 'program' in source) printed.push(String(source.program));
      return print(source, options);
    });
    for (let i = 0; i < 60 && host.state === 'overworld'; i++) { tick(frameNow() % 8 < 4 ? ['a'] : []); await Promise.resolve(); }
    expect(host.state).not.toBe('overworld');
    for (let i = 0; i < 9000 && (host.state !== 'overworld' || getActiveScript()); i++) { tick(press()); await new Promise(r => setImmediate(r)); }
    expect(host.state).toBe('overworld');
    spy.mockRestore();
    return printed;
  }

  it('talks to the old woman by button: the living starter at 251 hears the compliment, then Pikachu\'s clip 23', async () => {
    const pikachu = mon(25); pikachu.otName = getPlayerName(); pikachu.otId = getPlayerId();
    await world('CeladonMansion1F', 2, 5, [pikachu]);
    restorePikachuHappiness(251, 128);
    host.player.direction = 'left';
    const clip = vi.spyOn(audio, 'playPikachuSoundClip');
    expect(await talk()).toEqual(['CeladonMansion1Text2', 'CeladonMansion1Text6', 'CeladonMansion1Text12']);
    expect(clip.mock.calls).toEqual([[23]]);
    clip.mockClear(); restorePikachuHappiness(250, 128);
    for (let i = 0; i < 10; i++) tick();
    await talk();
    expect(clip).not.toHaveBeenCalled();
  });

  it('reads the blackboard by button: two headings, the kept cursor, then STOP READING; and the notebook', async () => {
    await world('CeladonMansionRoofHouse', 3, 1, []);
    host.player.direction = 'up';
    let downs = 0, wasMenu = false;
    // Two frames DOWN then A on the menu each time it opens: cursor 1, then 2, then 3.
    const printed = await talk(() => {
      const command = getActiveScript()?.commands[getActiveScript()!.index];
      const menu = command?.type === 'menuInput';
      if (menu && !wasMenu) downs = 12;
      wasMenu = menu;
      if (menu && downs > 0) { downs--; return downs >= 4 && downs < 8 ? ['down'] : []; }
      return frameNow() % 8 < 4 ? ['a'] : [];
    });
    expect(printed.filter(p => p.startsWith('LinkCableInfo') || p === 'LinkCableHelpText1'))
      .toEqual(['LinkCableHelpText1', 'LinkCableInfoText2', 'LinkCableInfoText3']);
    await world('CeladonMansionRoofHouse', 2, 4, []);
    host.player.direction = 'right';
    expect(await talk()).toEqual(['TMNotebook']);
  });

  it('opens the PC on 2F from below only', async () => {
    await world('CeladonMansion2F', 0, 6, []);
    host.player.direction = 'up';
    for (let i = 0; i < 60 && !getActiveScript(); i++) tick(frameNow() % 8 < 4 ? ['a'] : []);
    expect(getActiveScript()?.commands.some(c => c.type === 'pc')).toBe(true);
  });
});
