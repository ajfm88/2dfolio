import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import type { GameButton } from '../core';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { clearFlag, hasFlag } from '../events';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import * as audio from '../audio';
import { getMapPalette } from '../renderer/palettes';
import { getTextProgramData } from '../text/program_data';
import { getTextHandler } from '../story/text_handlers';
import { getActiveScript } from '../script/script_controller';
import type { TextBox } from '../text';
import { TRAINER_MAPS } from './map_trainers';
import { escapeRopeDestination } from './escape_rope';
import { trainerEngages } from './trainer_sight';
import { replaceFacedCutBlock } from './cut';
import type { CutData } from '../rom/extractors/cut_tree_blocks';
import { isObjectHidden, toggleableObjectList } from './toggleable_objects';
import { resolveLastMap } from '../rom/extractors/maps';
import { pinOverworldRandom } from '../test/overworld_random_pin';
import { loadFieldMoveData } from '../menus/field_move_data';
import { setBattleAndStartSavedMenuItem } from '../list_state';
import { landTilePairCollision } from './tile_pair_collision';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8'));
const live = host as typeof host & { handleBlackoutWarp(): void; beginEscapeRope(): void; lastBlackoutWarp: { destMap: string; destWarpId: number }; defeatedTrainers: Set<string>; textBox: TextBox };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY];
async function walk(dir: 'up' | 'down' | 'left' | 'right', frames: number): Promise<void> {
  for (let i = 0; i < frames; i++) { tick([dir]); await Promise.resolve(); }
}
async function settleTransition(): Promise<void> {
  for (let i = 0; i < 180; i++) {
    await Promise.resolve();
    if (host.state !== 'transition') return;
    tick();
  }
  throw new Error(`map transition did not settle: ${host.state}, ${host.gameMap.mapData?.name}, ` +
    `${host.player.mapStepX},${host.player.mapStepY}, alpha=${host.fade}, ` +
    `battle=${host.session?.textLog.slice(-4).map(x => x.label).join(',') ?? 'none'}, ` +
    `blackout=${JSON.stringify((host as typeof host & { blackout?: unknown }).blackout)}, ` +
    `hp=${host.playerParty.map(m => m.currentHp).join(',')}`);
}
async function step(dir: 'up' | 'down' | 'left' | 'right', bypassFollower = false, allowBlocked = false): Promise<boolean> {
  const oldMap = host.gameMap.mapData?.name;
  const oldX = host.player.x, oldY = host.player.y;
  for (let i = 0; i < 60; i++) {
    tick(bypassFollower ? [dir, 'b'] : [dir]); await Promise.resolve();
    if (host.state === 'transition' || host.gameMap.mapData?.name !== oldMap) {
      await settleTransition(); return true;
    }
    if (host.state !== 'overworld') {
      const press = () => frameNow() % 4 === 0 ? ['a' as const] : [];
      for (let frame = 0; frame < 3000 && host.state !== 'battle' && host.state !== 'overworld'; frame++) {
        tick(press()); await Promise.resolve();
      }
      if (host.state === 'battle') until(() => host.state !== 'battle', press);
      if (host.state === 'overworld') { i = -1; continue; }
    }
    if (!host.player.isBusy && (host.player.x !== oldX || host.player.y !== oldY)) { tick(); return true; }
  }
  if (allowBlocked) return false;
  const px = dir === 'left' ? host.player.mapStepX - 1 : dir === 'right' ? host.player.mapStepX + 1 : host.player.mapStepX;
  const py = dir === 'up' ? host.player.mapStepY - 1 : dir === 'down' ? host.player.mapStepY + 1 : host.player.mapStepY;
  throw new Error(`step blocked at ${host.player.mapStepX},${host.player.mapStepY} ${dir}: ` +
    `walkable=${host.gameMap.isWalkable(2 * px, 2 * py)} mask=${host.player.spriteCollisions} ` +
    `standing=${host.gameMap.getTileAt(2 * host.player.mapStepX, 2 * host.player.mapStepY + 1)} ` +
    `front=${host.gameMap.getTileAt(2 * px, 2 * py + 1)} ` +
    `actors=${host.overworldDeps().npcs.filter(n => !n.hidden).map(n => `${n.data.id}@${n.mapStepX},${n.mapStepY}`).join(';')}`);
}
const directions = [
  ['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0],
] as const;
function pathTo(xGoal: number, yGoal: number, blocked: ReadonlySet<string> = new Set()): ('up' | 'down' | 'left' | 'right')[] {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const start = [host.player.mapStepX, host.player.mapStepY] as const;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number, ('up' | 'down' | 'left' | 'right')[]][] = [[...start, []]];
  const seen = new Set([key(...start)]);
  for (let i = 0; i < queue.length; i++) {
    const [x, y, path] = queue[i];
    if (x === xGoal && y === yGoal) return path;
    for (const [dir, dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      const target = nx === xGoal && ny === yGoal;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      const standingTile = host.gameMap.getTileAt(2 * x, 2 * y + 1);
      const frontTile = host.gameMap.getTileAt(2 * nx, 2 * ny + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standingTile, frontTile)) continue;
      if (!target && host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); queue.push([nx, ny, [...path, dir]]);
    }
  }
  throw new Error(`no route from ${start} to ${xGoal},${yGoal} on ${host.gameMap.mapData?.name}`);
}
async function walkTo(x: number, y: number, bypassFollower = false): Promise<void> {
  const sourceMap = host.gameMap.mapData?.name;
  const blocked = new Set<string>();
  for (let attempt = 0; attempt < host.gameMap.width * host.gameMap.height * 2; attempt++) {
    if (host.gameMap.mapData?.name !== sourceMap) return;
    if (host.player.mapStepX === x && host.player.mapStepY === y) return;
    const dir = pathTo(x, y, blocked)[0];
    if (!dir) throw new Error(`no route from ${host.player.mapStepX},${host.player.mapStepY} to ${x},${y} on ${sourceMap}`);
    const nextX = host.player.mapStepX + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
    const nextY = host.player.mapStepY + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0);
    if (!await step(dir, bypassFollower, true)) blocked.add(`${nextX},${nextY}`);
  }
  throw new Error(`walk exceeded bound toward ${x},${y} on ${sourceMap}`);
}
function uiStep(...held: GameButton[]): void { tick(held); }
function uiWait(frames: number): void { for (let i = 0; i < frames; i++) uiStep(); }
function openDigMenu(): void {
  const ui = host as typeof host & { openStartMenu(): void };
  setBattleAndStartSavedMenuItem(1);
  ui.openStartMenu(); uiWait(23); uiStep('a'); uiWait(24);
  expect(host.state).toBe('party_menu');
  uiStep('a'); uiWait(3); uiWait(2); uiStep('a');
  expect(host.state).toBe('field_move_return');
}

beforeAll(async () => { await loadMainBattleRig(); await loadFieldMoveData(); });
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

describe('D1 checkpoint-02 Rock Tunnel, Lavender Town and the Route 9 chain', () => {
  it('extracts reciprocal Route 10 and Lavender connections plus named tunnel door warps', () => {
    expect(map('CeruleanCity').connections).toContainEqual({ direction: 'east', mapName: 'Route9', offset: 4 });
    expect(map('Route9').connections).toEqual([
      { direction: 'west', mapName: 'CeruleanCity', offset: -4 },
      { direction: 'east', mapName: 'Route10', offset: 0 },
    ]);
    expect(map('Route10').connections).toEqual([
      { direction: 'south', mapName: 'LavenderTown', offset: 0 },
      { direction: 'west', mapName: 'Route9', offset: 0 },
    ]);
    expect(map('LavenderTown').connections).toEqual([
      { direction: 'north', mapName: 'Route10', offset: 0 },
      { direction: 'south', mapName: 'Route12', offset: 0 },
      { direction: 'west', mapName: 'Route8', offset: 0 },
    ]);
    expect(map('Route10').warps).toEqual([
      { x: 11, y: 19, destMap: 'RockTunnelPokecenter', destWarpId: 0 },
      { x: 8, y: 17, destMap: 'RockTunnel1F', destWarpId: 0 },
      { x: 8, y: 53, destMap: 'RockTunnel1F', destWarpId: 2 },
      { x: 6, y: 39, destMap: 'UnknownMap_83', destWarpId: 0 },
    ]);
  });

  it('preserves Route 9 object order, AJ party 14, four Route 10 signs, and hidden items', () => {
    const route9 = map('Route9'), route10 = map('Route10'), center = map('RockTunnelPokecenter');
    expect(route9.npcs.map(n => [n.id, n.textId])).toEqual([
      ['cooltrainer_f1', 1], ['youngster', 2], ['cooltrainer_m1', 3], ['cooltrainer_f2', 4],
      ['hiker1', 5], ['hiker2', 6], ['youngster1', 7], ['hiker3', 8], ['youngster2', 9], ['tm_teleport', 10],
    ]);
    expect(route9.npcs[1]).toMatchObject({ x: 24, y: 7, sprite: 'cooltrainer_m', trainerClass: 'YOUNGSTER',
      trainerParty: 13, sightRange: 2, endBattleTextLabels: { win: 'Route9AJEndBattleText' } });
    expect(route9.npcs[9]).toMatchObject({ x: 10, y: 15, object: true, item: 'TM30' });
    expect(route9.hiddenEvents).toEqual([
      { x: 14, y: 7, item: 'ETHER', flag: 'HIDDEN_ITEM_ROUTE_9_ETHER' },
    ]);
    expect(route10.signs.map(s => [s.textId, s.x, s.y])).toEqual([
      [7, 7, 19], [8, 12, 19], [9, 9, 55], [10, 5, 41],
    ]);
    expect(route10.hiddenEvents).toEqual([
      { x: 9, y: 17, item: 'SUPER_POTION', flag: 'HIDDEN_ITEM_ROUTE_10_SUPER_POTION' },
      { x: 16, y: 53, item: 'MAX_ETHER', flag: 'HIDDEN_ITEM_ROUTE_10_MAX_ETHER' },
    ]);
    expect(center.warps).toEqual([
      { x: 3, y: 7, destMap: 'Route10', destWarpId: 0 },
      { x: 4, y: 7, destMap: 'Route10', destWarpId: 0 },
    ]);
    expect(center.hiddenEvents).toEqual([
      { x: 0, y: 4, facing: 'left', program: 'RockTunnelPokecenterBenchGuyText',
        text: expect.stringContaining('GHOSTs haunt') },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ]);
  });

  it('extracts both tunnel floors and Lavender Town objects, trainer parties, texts and signs from the cartridge tables', () => {
    const one = map('RockTunnel1F'), basement = map('RockTunnelB1F'), lavender = map('LavenderTown');
    for (const floor of [one, basement]) expect([floor.width, floor.height, floor.tileset, floor.borderBlock]).toEqual([20, 18, 'CAVERN', 3]);
    expect(one.warps).toEqual([
      { x: 15, y: 3, destMap: 'Route10', destWarpId: 1 }, { x: 15, y: 0, destMap: 'Route10', destWarpId: 1 },
      { x: 15, y: 33, destMap: 'Route10', destWarpId: 2 }, { x: 15, y: 35, destMap: 'Route10', destWarpId: 2 },
      { x: 37, y: 3, destMap: 'RockTunnelB1F', destWarpId: 0 }, { x: 5, y: 3, destMap: 'RockTunnelB1F', destWarpId: 1 },
      { x: 17, y: 11, destMap: 'RockTunnelB1F', destWarpId: 2 }, { x: 37, y: 17, destMap: 'RockTunnelB1F', destWarpId: 3 },
    ]);
    expect(basement.warps).toEqual([
      { x: 33, y: 25, destMap: 'RockTunnel1F', destWarpId: 4 }, { x: 27, y: 3, destMap: 'RockTunnel1F', destWarpId: 5 },
      { x: 23, y: 11, destMap: 'RockTunnel1F', destWarpId: 6 }, { x: 3, y: 3, destMap: 'RockTunnel1F', destWarpId: 7 },
    ]);
    expect(one.signs.map(s => [s.textId, s.x, s.y])).toEqual([[8, 11, 29]]);
    expect(basement.signs).toEqual([]);
    expect(one.hiddenEvents ?? []).toEqual([]); expect(basement.hiddenEvents ?? []).toEqual([]);

    const parties = JSON.parse(readFileSync('data/trainers.json', 'utf8')) as Record<string, { parties: { species: string; level: number }[][] }>;
    const expected = {
      RockTunnel1F: [
        ['hiker1', 7, 5, 'down', 'HIKER', 12, 4], ['hiker2', 5, 16, 'down', 'HIKER', 13, 4],
        ['hiker3', 17, 15, 'left', 'HIKER', 14, 3], ['super_nerd', 23, 8, 'left', 'POKEMANIAC', 7, 3],
        ['cooltrainer_f1', 37, 21, 'left', 'JR_TRAINER_F', 17, 4], ['cooltrainer_f2', 22, 24, 'down', 'JR_TRAINER_F', 18, 4],
        ['cooltrainer_f3', 32, 24, 'right', 'JR_TRAINER_F', 19, 4],
      ],
      RockTunnelB1F: [
        ['cooltrainer_f1', 11, 13, 'down', 'JR_TRAINER_F', 9, 4], ['hiker1', 6, 10, 'down', 'HIKER', 9, 3],
        ['super_nerd1', 3, 5, 'down', 'POKEMANIAC', 3, 3], ['super_nerd2', 20, 21, 'right', 'POKEMANIAC', 4, 4],
        ['hiker2', 30, 10, 'down', 'HIKER', 10, 3], ['cooltrainer_f2', 14, 28, 'right', 'JR_TRAINER_F', 10, 4],
        ['hiker3', 33, 5, 'right', 'HIKER', 11, 3], ['super_nerd3', 26, 30, 'down', 'POKEMANIAC', 5, 3],
      ],
    } as const;
    for (const [name, rows] of Object.entries(expected)) {
      const data = map(name);
      expect(data.npcs.map(n => [n.id, n.x, n.y, n.direction, n.trainerClass, n.trainerParty! + 1, n.sightRange])).toEqual(rows);
      for (const trainer of data.npcs) {
        expect(trainer.dialogue).toBeTruthy(); expect(trainer.endBattleText).toBeTruthy(); expect(trainer.afterBattleText).toBeTruthy();
        const party = parties[trainer.trainerClass!]!.parties[trainer.trainerParty!]!;
        expect(party.length).toBeGreaterThan(0);
      }
    }
    expect(parties.HIKER.parties[11]).toEqual([
      { species: 'GEODUDE', level: 19 }, { species: 'MACHOP', level: 19 },
      { species: 'GEODUDE', level: 19 }, { species: 'GEODUDE', level: 19 },
    ]);
    expect(parties.POKEMANIAC.parties[2]).toEqual(Array.from({ length: 3 }, () => ({ species: 'SLOWPOKE', level: 20 })));
    expect(parties.JR_TRAINER_F.parties[8]).toEqual([
      { species: 'JIGGLYPUFF', level: 21 }, { species: 'PIDGEY', level: 21 }, { species: 'MEOWTH', level: 21 },
    ]);
    const exactParties: readonly [string, number, number, readonly string[]][] = [
      ['HIKER', 12, 19, ['GEODUDE', 'MACHOP', 'GEODUDE', 'GEODUDE']],
      ['HIKER', 13, 20, ['ONIX', 'ONIX', 'GEODUDE']], ['HIKER', 14, 21, ['GEODUDE', 'GRAVELER']],
      ['POKEMANIAC', 7, 23, ['CUBONE', 'SLOWPOKE']], ['JR_TRAINER_F', 17, 22, ['BELLSPROUT', 'CLEFAIRY']],
      ['JR_TRAINER_F', 18, 20, ['MEOWTH', 'ODDISH', 'PIDGEY']],
      ['JR_TRAINER_F', 19, 19, ['PIDGEY', 'RATTATA', 'RATTATA', 'BELLSPROUT']],
      ['JR_TRAINER_F', 9, 21, ['JIGGLYPUFF', 'PIDGEY', 'MEOWTH']], ['HIKER', 9, 21, ['GEODUDE', 'GEODUDE', 'GRAVELER']],
      ['POKEMANIAC', 3, 20, ['SLOWPOKE', 'SLOWPOKE', 'SLOWPOKE']],
      ['POKEMANIAC', 4, 22, ['CHARMANDER', 'CUBONE']], ['HIKER', 10, 25, ['GEODUDE']],
      ['JR_TRAINER_F', 10, 22, ['ODDISH', 'BULBASAUR']], ['HIKER', 11, 20, ['MACHOP', 'ONIX']],
      ['POKEMANIAC', 5, 25, ['SLOWPOKE']],
    ];
    for (const [trainerClass, partyNumber, level, species] of exactParties) {
      expect(parties[trainerClass]!.parties[partyNumber - 1]).toEqual(species.map(name => ({ species: name, level })));
    }
    expect(resolveLastMap('RockTunnel1F')).toBe('Route10');
    expect(resolveLastMap('RockTunnelB1F')).toBe('Route10');

    expect([lavender.width, lavender.height, lavender.tileset, lavender.borderBlock]).toEqual([10, 9, 'OVERWORLD', 0x2c]);
    expect(lavender.connections).toEqual([
      { direction: 'north', mapName: 'Route10', offset: 0 },
      { direction: 'south', mapName: 'Route12', offset: 0 },
      { direction: 'west', mapName: 'Route8', offset: 0 },
    ]);
    expect(lavender.warps.map(w => [w.x, w.y])).toEqual([[3, 5], [14, 5], [7, 9], [15, 13], [3, 13], [7, 13]]);
    expect(lavender.signs.map(s => [s.textId, s.x, s.y])).toEqual([
      [4, 11, 9], [5, 9, 3], [6, 16, 13], [7, 4, 5], [8, 5, 9], [9, 17, 7],
    ]);
    expect(lavender.npcs.map(n => [n.id, n.x, n.y, n.movement, n.direction, n.walkDir])).toEqual([
      ['little_girl', 15, 9, 'walk', undefined, undefined],
      ['cooltrainer_m', 9, 10, 'stay', undefined, undefined],
      ['super_nerd', 8, 7, 'walk', undefined, 'left_right'],
    ]);
  });

  it('gives every hidden item its own flag across the committed map inventory', () => {
    const allMaps = readdirSync('data/maps').filter(f => f.endsWith('.json'))
      .map(f => JSON.parse(readFileSync(`data/maps/${f}`, 'utf8')) as MapData);
    const flags = allMaps.flatMap(m => (m.hiddenEvents ?? []).flatMap(e => e.flag ? [e.flag] : []));
    expect(flags.length).toBe(new Set(flags).size);
    expect(flags).toContain('HIDDEN_ITEM_ROUTE_9_ETHER');
    expect(flags).toContain('HIDDEN_ITEM_ROUTE_10_SUPER_POTION');
    expect(flags).toContain('HIDDEN_ITEM_ROUTE_10_MAX_ETHER');
  });

  it('wires the map text pointers, trainer handlers, music, palettes and debug warps', async () => {
    const calls = getTextProgramData().textPointers;
    expect(calls.Route9_TextPointers).toEqual([
      { call: 'handler' }, { call: 'handler' }, { call: 'handler' }, { call: 'handler' },
      { call: 'handler' }, { call: 'handler' }, { call: 'handler' }, { call: 'handler' },
      { call: 'handler' }, { call: 'handler' }, { call: 'text', program: 'Route9SignText' },
    ]);
    expect(calls.Route10_TextPointers.slice(0, 6)).toEqual(Array.from({ length: 6 }, () => ({ call: 'handler' })));
    expect(calls.RockTunnelPokecenter_TextPointers).toEqual([
      { call: 'script', script: 'pokecenterNurse' },
      { call: 'text', program: 'RockTunnelPokecenterGentlemanText' },
      { call: 'text', program: 'RockTunnelPokecenterFisherText' },
      { call: 'script', script: 'cableClubReceptionist' }, { call: 'handler' },
    ]);
    expect(getTextHandler('RockTunnelPokecenter', 5)).toBeDefined();
    expect(getTextHandler('LavenderTown', 1)).toBeDefined();
    expect(TRAINER_MAPS.has('Route9')).toBe(true);
    expect(TRAINER_MAPS.has('Route10')).toBe(true);
    expect(TRAINER_MAPS.has('RockTunnel1F')).toBe(true);
    expect(TRAINER_MAPS.has('RockTunnelB1F')).toBe(true);
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await world('Route9', 20, 7);
    tick();
    expect(music.mock.calls.map(c => c[0])).toContain('routes3');
    expect(getMapPalette('Route9')).toBe('ROUTE');
    await world('Route10', 4, 30);
    tick();
    expect(music.mock.calls.map(c => c[0])).toContain('routes3');
    expect(getMapPalette('Route10')).toBe('ROUTE');
    await world('RockTunnelPokecenter', 3, 6, []);
    tick();
    expect(music.mock.calls.map(c => c[0])).toContain('pokecenter');
    expect(getMapPalette('RockTunnelPokecenter')).toBe('ROUTE');
    await world('RockTunnel1F', 10, 10, []); tick();
    expect(music.mock.calls.map(c => c[0])).toContain('dungeon3');
    expect(getMapPalette('RockTunnel1F')).toBe('CAVE');
    expect(host.pikachuFollower.visible).toBe(true);
    await world('RockTunnelB1F', 18, 18, []); tick();
    expect(music.mock.calls.map(c => c[0])).toContain('dungeon3');
    expect(getMapPalette('RockTunnelB1F')).toBe('CAVE');
    expect(host.pikachuFollower.visible).toBe(true);
    await world('LavenderTown', 6, 4, []); tick();
    expect(music.mock.calls.map(c => c[0])).toContain('lavender');
    expect(getMapPalette('LavenderTown')).toBe('LAVENDER');
    const debug = readFileSync('src/debug.ts', 'utf8');
    for (const name of ['Route9', 'Route10', 'RockTunnelPokecenter', 'RockTunnel1F', 'RockTunnelB1F', 'LavenderTown'])
      expect(debug).toContain(`map: '${name}'`);
  });

  it('walks the east connection and its reciprocal west connection through main', async () => {
    await world('CeruleanCity', 38, 12, []);
    host.player.direction = 'right';
    for (let i = 0; i < 80 && host.state !== 'transition'; i++) tick(['right']);
    for (let i = 0; i < 100 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route9');
    expect(host.player.mapStepY).toBe(4);
    await world('Route9', 58, 8, []);
    host.player.direction = 'right';
    for (let i = 0; i < 80 && host.state !== 'transition'; i++) tick(['right']);
    for (let i = 0; i < 100 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route10');
    expect(host.player.mapStepY).toBe(8);
    await world('Route10', 1, 8, []);
    host.player.direction = 'left';
    for (let i = 0; i < 80 && host.state !== 'transition'; i++) tick(['left']);
    for (let i = 0; i < 100 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route9');
    expect(host.player.mapStepX).toBe(59);
  });

  it('reaches the center from Route 10, leaves through either LAST_MAP exit, and sends whiteout back to Route 10', async () => {
    await world('Route10', 11, 18);
    host.player.direction = 'down';
    for (let i = 0; i < 100 && host.gameMap.mapData?.name === 'Route10'; i++) { tick(['down']); await Promise.resolve(); }
    for (let i = 0; i < 100 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('RockTunnelPokecenter');
    await world('RockTunnelPokecenter', 3, 6, []);
    host.player.direction = 'down';
    for (let i = 0; i < 100 && host.gameMap.mapData?.name === 'RockTunnelPokecenter'; i++) { tick(['down']); await Promise.resolve(); }
    for (let i = 0; i < 100 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('Route10');
    await world('RockTunnelPokecenter', 3, 5, []);
    host.overworldDeps().onPokecenterHeal?.();
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    await host.finishFade();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['Route10', 11, 20]);
  });

  it('starts AJ’s real YOUNGSTER party 14 battle at his ROM sight range', async () => {
    await world('Route9', 22, 7);
    until(() => host.state === 'battle');
    expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass('YOUNGSTER')!.id + 200);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(14);
    expect(getMapPalette('Route9')).toBe('ROUTE');
  });

  it('wins AJ’s real battle, shows his end text, and reloads him as defeated', async () => {
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    await world('Route9', 22, 7, [lead]);
    until(() => host.state === 'battle');
    const session = host.session!;
    expect(session.state.mem[0xd058]).toBe(getTrainerClass('YOUNGSTER')!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(14);
    const press = () => frameNow() % 4 === 0 ? ['a' as const] : [];
    until(() => host.state !== 'battle', press);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'youngster')?.data.endBattleText).toContain('SANDSHREW lost');
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'youngster')?.data.defeated).toBe(true);
    await world('Route9', 22, 7, []);
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'youngster')?.data.defeated).toBe(true);
  });

  it('wins one Route 10 PokéMANIAC battle, shows its text, and reloads him as defeated', async () => {
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    const music = vi.spyOn(audio, 'playMusic');
    await world('Route10', 9, 44, [lead]);
    until(() => host.state === 'battle');
    expect(music.mock.calls.map(c => c[0])).toContain('meetmaletrainer');
    const session = host.session!;
    expect(session.state.mem[0xd058]).toBe(getTrainerClass('POKEMANIAC')!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(1);
    const nerd = host.overworldDeps().npcs.find(n => n.data.id === 'super_nerd1')!;
    const press = () => frameNow() % 4 === 0 ? ['a' as const] : [];
    until(() => host.state !== 'battle', press);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(nerd.data.endBattleText).toContain("I'm not angry!");
    expect(nerd.data.defeated).toBe(true);
    await world('Route10', 9, 44, []);
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'super_nerd1')?.data.defeated).toBe(true);
  });

  it('picks up Route 9 TM30 once and hides its cartridge toggle object', async () => {
    await world('Route9', 10, 16);
    expect(toggleableObjectList('Route9')).toContainEqual({ object: 10, index: expect.any(Number) });
    host.player.direction = 'up';
    until(() => isObjectHidden('Route9', 10), () => ['a'], 1200);
    expect(host.bag.getCount('TM30')).toBe(1);
    expect(isObjectHidden('Route9', 10)).toBe(true);
    await world('Route9', 10, 16, []);
    expect(isObjectHidden('Route9', 10)).toBe(true);
  });

  it.each([
    ['Route9', 14, 8, 'ETHER', 'HIDDEN_ITEM_ROUTE_9_ETHER'],
    ['Route10', 9, 16, 'SUPER_POTION', 'HIDDEN_ITEM_ROUTE_10_SUPER_POTION'],
    ['Route10', 16, 52, 'MAX_ETHER', 'HIDDEN_ITEM_ROUTE_10_MAX_ETHER'],
  ] as const)('picks up %s hidden %s once and persists its flag', async (mapName, x, y, item, flag) => {
    clearFlag(flag);
    await world(mapName, x, y);
    host.player.direction = y === 8 ? 'up' : 'down';
    until(() => hasFlag(flag), () => ['a'], 1200);
    expect(host.bag.getCount(item)).toBe(1);
    until(() => host.state === 'overworld' && !getActiveScript(), () => frameNow() % 8 < 4 ? ['a'] : [], 2000);
    for (let i = 0; i < 10; i++) tick(['a']);
    expect(host.bag.getCount(item)).toBe(1);
  });

  it('checks each D1 trainer at its header sight distance', () => {
    for (const mapName of ['Route9', 'Route10', 'RockTunnel1F', 'RockTunnelB1F']) for (const trainer of map(mapName).npcs.filter(n => n.sightRange)) {
      const range = trainer.sightRange!;
      const seen = (distance: number) => {
        const px = trainer.direction === 'left' ? trainer.x - distance : trainer.direction === 'right' ? trainer.x + distance : trainer.x;
        const py = trainer.direction === 'down' ? trainer.y + distance : trainer.direction === 'up' ? trainer.y - distance : trainer.y;
        return trainerEngages({ x: (0x40 + (trainer.x - px) * 16) & 255,
          y: (0x3c + (trainer.y - py) * 16) & 255, facing: trainer.direction!,
          engageDistance: range * 16, onScreen: true });
      };
      // trainer_sight.asm: 4 steps above the player is Y = $fc, 192 pixels away by CalcDifference.
      const topFacingDownQuirk = trainer.direction === 'down' && range === 4;
      expect(seen(range), `${mapName}:${trainer.id} range ${range}`).toBe(!topFacingDownQuirk);
      expect(seen(range + 1), `${mapName}:${trainer.id} range ${range + 1}`).toBe(false);
    }
  });

  it('uses Route 10’s Escape Rope row and exposes its Lavender connection', () => {
    expect(escapeRopeDestination({ destMap: 'Route10', destWarpId: 0 }))
      .toEqual({ destMap: 'Route10', stepPos: { x: 11, y: 20 } });
    const route10 = map('Route10');
    expect(route10.connections).toContainEqual({ direction: 'south', mapName: 'LavenderTown', offset: 0 });
    expect(route10.height).toBe(36);
  });

  it('enters Rock Tunnel from both Route 10 doors and returns through their reciprocal 1F exits', async () => {
    for (const [x, y, entryWarp, exitWarp, routeWarp, arrivalY] of [[8, 17, 1, 0, 1, 3], [8, 53, 2, 2, 2, 33]] as const) {
      resetMainBattleRig();
      await world('Route10', x, y + 1);
      host.player.direction = 'up';
      await step('up');
      expect(at()).toEqual(['RockTunnel1F', 15, arrivalY]);
      expect(host.pikachuFollower.visible).toBe(true);
      expect(getMapPalette('RockTunnel1F')).toBe('CAVE');
      const exit = map('RockTunnel1F').warps[exitWarp];
      expect(exit.destMap).toBe('Route10');
      expect(exit.destWarpId).toBe(routeWarp);
      expect(map('Route10').warps[entryWarp].destWarpId).toBe(exitWarp);
    }
  });

  it.each([
    ['RockTunnel1F', 4, 'RockTunnelB1F', 0, 37, 4, 33, 26],
    ['RockTunnel1F', 5, 'RockTunnelB1F', 1, 5, 4, 27, 4],
    ['RockTunnel1F', 6, 'RockTunnelB1F', 2, 17, 12, 23, 12],
    ['RockTunnel1F', 7, 'RockTunnelB1F', 3, 37, 18, 3, 4],
  ] as const)('uses reciprocal ladder pair %s warp %i ↔ %s warp %i through main', async (oneName, oneWarpId, basementName, basementWarpId, ox, oy, bx, by) => {
    const oneWarp = map(oneName).warps[oneWarpId];
    const basementWarp = map(basementName).warps[basementWarpId];
    expect([oneWarp.destMap, oneWarp.destWarpId]).toEqual([basementName, basementWarpId]);
    expect([basementWarp.destMap, basementWarp.destWarpId]).toEqual([oneName, oneWarpId]);

    await world(oneName, ox, oy); host.player.direction = 'up'; await step('up');
    expect(at()[0]).toBe(basementName);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([basementWarp.x, basementWarp.y]);
    expect(host.pikachuFollower.visible).toBe(true);
    expect(getMapPalette(host.gameMap.mapData!.name)).toBe('CAVE');

    await world(basementName, bx, by); host.player.direction = 'up'; await step('up');
    expect(at()[0]).toBe(oneName);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([oneWarp.x, oneWarp.y]);
    expect(host.pikachuFollower.visible).toBe(true);
    expect(getMapPalette(host.gameMap.mapData!.name)).toBe('CAVE');
  });

  it('walks Route 10 through all four Rock Tunnel ladders, out the south door, and into Lavender', async () => {
    pinOverworldRandom(255);
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 24, maxPp: 24 }];
    await world('Route10', 8, 18, [lead, mon(25, 100)]);
    host.player.direction = 'up'; await step('up', true);
    expect(at()[0]).toBe('RockTunnel1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([15, 3]);

    await walkTo(37, 3, true); // 1F warp 5 → B1F warp 1.
    expect(at()[0]).toBe('RockTunnelB1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([33, 25]);
    await walkTo(27, 3, true); // B1F warp 2 → 1F warp 6.
    expect(at()[0]).toBe('RockTunnel1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([5, 3]);
    await walkTo(17, 11, true); // 1F warp 7 → B1F warp 3.
    expect(at()[0]).toBe('RockTunnelB1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([23, 11]);
    await walkTo(3, 3, true); // B1F warp 4 → 1F warp 8.
    expect(at()[0]).toBe('RockTunnel1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([37, 17]);
    await walkTo(15, 33, true); // South door → Route 10's third warp.
    expect(at()[0]).toBe('Route10');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([8, 53]);
    await walkTo(6, 70, true);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([6, 70]);
    expect(host.gameMap.isWalkable(12, 142)).toBe(true);
    for (let i = 0; i < 3 && host.gameMap.mapData?.name === 'Route10'; i++) await step('down', true);
    expect(at()[0]).toBe('LavenderTown');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([6, 0]);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it.each([
    ['RockTunnel1F', 22, 8, 'POKEMANIAC', 7, 'super_nerd'],
    ['RockTunnelB1F', 15, 28, 'JR_TRAINER_F', 10, 'cooltrainer_f2'],
  ] as const)('wins the %s trainer battle, prints after text, and reloads the trainer beaten', async (mapName, x, y, trainerClass, party, npcId) => {
    live.defeatedTrainers.delete(`${mapName}:${npcId}`);
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    await world(mapName, x, y, [lead]);
    host.player.direction = mapName === 'RockTunnel1F' ? 'right' : 'left';
    const target = host.overworldDeps().npcs.find(n => n.data.id === npcId)!;
    target.data.defeated = false;
    until(() => host.state === 'battle');
    const session = host.session!;
    expect(session.state.mem[0xd058]).toBe(getTrainerClass(trainerClass)!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(party);
    const npc = host.overworldDeps().npcs.find(n => n.data.id === npcId)!;
    const press = () => frameNow() % 4 === 0 ? ['a' as const] : [];
    until(() => host.state !== 'battle', press);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(npc.data.endBattleText).toBeTruthy();
    expect(npc.data.afterBattleText).toBeTruthy();
    expect(npc.data.defeated).toBe(true);

    // Claude's check (note 287 section 8): reload from a real save, then read the after-battle text by talking.
    await settleTransition();
    until(() => host.state === 'overworld' && !getActiveScript());
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try {
      host.writeSave(); host.reset(); live.defeatedTrainers.clear(); await host.loadSavedGame();
    } finally { globalThis.localStorage = previous; }
    const beaten = host.overworldDeps().npcs.find(n => n.data.id === npcId)!;
    expect(beaten.data.defeated).toBe(true);
    host.player.direction = mapName === 'RockTunnel1F' ? 'right' : 'left';
    const shown = vi.spyOn(live.textBox, 'show');
    until(() => shown.mock.calls.length > 0, () => frameNow() % 8 < 4 ? ['a'] : [], 600);
    expect(shown.mock.calls[0]![0]).toBe(beaten.data.afterBattleText);
    for (let i = 0; i < 600; i++) tick(frameNow() % 8 < 4 ? ['b'] : []);
    expect(host.state).toBe('overworld'); // beaten: talking starts no second battle
  });

  it.each(['RockTunnel1F', 'RockTunnelB1F'] as const)('starts a real wild battle on %s', async mapName => {
    pinOverworldRandom(0);
    await world(mapName, mapName === 'RockTunnel1F' ? 10 : 18, mapName === 'RockTunnel1F' ? 10 : 18);
    host.player.direction = 'right';
    until(() => host.state === 'battle', () => ['right']);
    until(() => host.session!.textLog.some(row => row.label === 'WildMonAppearedText'));
    expect(host.gameMap.mapData?.name).toBe(mapName);
    expect(host.session!.textLog.some(row => row.label === 'WildMonAppearedText')).toBe(true);
  });

  it('uses DIG from B1F and lands at Route 10 (11,20) after healing at the Rock Tunnel Center', async () => {
    await world('RockTunnelPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'Route10', destWarpId: 0 });
    const lead = host.playerParty[0]!;
    lead.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
    await world('RockTunnelB1F', 18, 18, []);
    openDigMenu();
    let reachedRope = false;
    for (let i = 0; i < 3000 && !reachedRope; i++) {
      uiStep(); await Promise.resolve(); reachedRope = host.state === 'escape_rope';
    }
    expect(reachedRope).toBe(true);
    for (let i = 0; i < 1200 && host.state !== 'overworld'; i++) { uiStep(); await Promise.resolve(); }
    expect([...at(), host.player.direction]).toEqual(['Route10', 11, 20, 'down']);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('uses an Escape Rope from B1F and returns to Route 10 (11,20)', async () => {
    await world('RockTunnelPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    await world('RockTunnelB1F', 18, 18, []);
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'Route10', destWarpId: 0 });
    live.beginEscapeRope();
    for (let i = 0; i < 1400 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect([...at(), host.player.direction]).toEqual(['Route10', 11, 20, 'down']);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('saves and reloads at B1F', async () => {
    await world('RockTunnelB1F', 18, 18);
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); host.reset(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect(at()).toEqual(['RockTunnelB1F', 18, 18]);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it.each([[6, 39]] as const)('keeps the player on Route 10, in control, at the shut door (%i,%i)', async (x, y) => {
    await world('Route10', x, y + 1, []);
    host.player.direction = 'up';
    await walk('up', 80);
    for (let i = 0; i < 80; i++) { tick(); await Promise.resolve(); }
    expect(host.state).toBe('overworld');
    expect(at()[0]).toBe('Route10');
    const before = host.player.mapStepY;
    await walk('down', 40);
    expect(host.player.mapStepY).toBeGreaterThan(before);
    expect(at()[0]).toBe('Route10');
  });

  it('walks south through Route 10 into Lavender Town and back at offset zero', async () => {
    await world('Route10', 6, 68);
    expect([70, 71].every(y => host.gameMap.isWalkable(12, 2 * y))).toBe(true);
    resetMainBattleRig();
    await world('Route10', 6, 70);
    host.player.direction = 'down';
    for (let i = 0; i < 100 && host.gameMap.mapData?.name === 'Route10'; i++) { tick(['down']); await Promise.resolve(); }
    for (let i = 0; i < 100 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(at()[0]).toBe('LavenderTown');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([6, 0]);
    expect(host.pikachuFollower.visible).toBe(true);
    host.player.direction = 'up';
    for (let i = 0; i < 100 && host.gameMap.mapData?.name === 'LavenderTown'; i++) { tick(['up']); await Promise.resolve(); }
    for (let i = 0; i < 100 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(at()[0]).toBe('Route10');
    expect(host.player.mapStepX).toBe(6);
    expect(host.player.mapStepY).toBeGreaterThanOrEqual(69);
    expect(host.pikachuFollower.visible).toBe(true);
  });

  it('opens Lavender Town’s south to Route 12 and keeps closed rows of its west edge shut', async () => {
    expect(map('LavenderTown').connections).toEqual([
      { direction: 'north', mapName: 'Route10', offset: 0 },
      { direction: 'south', mapName: 'Route12', offset: 0 },
      { direction: 'west', mapName: 'Route8', offset: 0 },
    ]);
    await world('LavenderTown', 8, 14, []);
    host.player.direction = 'down';
    for (let frame = 0; frame < 100 && host.gameMap.mapData?.name === 'LavenderTown'; frame++) {
      tick(['down']); await Promise.resolve();
    }
    if (host.state === 'transition') await settleTransition();
    for (let frame = 0; frame < 60 && host.player.isBusy; frame++) { tick(); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('Route12');
    expect(host.player.mapStepY).toBe(0);
    await world('LavenderTown', 2, 7, []);
    host.player.direction = 'left'; await walk('left', 100);
    expect(host.gameMap.mapData?.name).toBe('LavenderTown');
    expect(host.player.mapStepX).toBe(0);
  });

  it.each([['yes', '_LavenderTownLittleGirlSoThereAreBelieversText'], ['no', '_LavenderTownLittleGirlHaHaGuessNotText'],
    ['b', '_LavenderTownLittleGirlHaHaGuessNotText']] as const)('answers %s to the Little Girl through main', async (answer, reply) => {
    await world('LavenderTown', 15, 10, []);
    host.player.direction = 'up';
    const printed: string[] = [];
    const print = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      return print(source, options);
    });
    until(() => printed.length > 0, () => frameNow() % 8 < 4 ? ['a'] : [], 300);
    let choiceFrames = 0;
    until(() => host.state === 'overworld' && !getActiveScript(), () => {
      const script = getActiveScript();
      if (script?.commands[script.index]?.type === 'yesNoChoice') {
        choiceFrames++;
        if (answer === 'no' && choiceFrames < 40) return choiceFrames > 20 && choiceFrames < 24 ? ['down'] : [];
        if (answer === 'b') return frameNow() % 8 < 4 ? ['b'] : [];
      }
      return frameNow() % 8 < 4 && printed.length < 2 ? ['a'] : frameNow() % 8 < 4 ? ['b'] : [];
    }, 3000);
    expect(printed).toEqual(['_LavenderTownLittleGirlDoYouBelieveInGhostsText', reply]);
  });

  it('enters Pokémon Tower from Lavender through the newly open door', async () => {
      const [x, y] = [14, 5] as const;
      await world('LavenderTown', x, y + 1, []);
      host.player.direction = 'up'; await walk('up', 80);
      for (let i = 0; i < 180 && host.state === 'transition'; i++) { tick(); await Promise.resolve(); }
      expect(host.state).toBe('overworld');
      expect(host.gameMap.mapData?.name).toBe('PokemonTower1F');
  });

  it('walks Route 9’s west edge back to Cerulean', async () => {
    await world('Route9', 1, 8, []);
    host.player.direction = 'left';
    for (let i = 0; i < 200 && host.gameMap.mapData?.name === 'Route9'; i++) await walk('left', 1);
    for (let i = 0; i < 100 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(at()[0]).toBe('CeruleanCity');
    expect(host.player.mapStepY).toBe(16);
  });

  it('blocks Route 9 at the tree, opens it after CUT, and grows it back on re-entry', async () => {
    const cut = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as CutData;
    await world('Route9', 4, 8, []);
    host.player.direction = 'right';
    await walk('right', 80);
    expect(at()).toEqual(['Route9', 4, 8]);
    expect(replaceFacedCutBlock(host.gameMap, 10, 17, cut)).toBe(true);
    await walk('right', 80);
    expect(host.player.mapStepX).toBeGreaterThan(5);
    resetMainBattleRig();
    await world('Route9', 4, 8, []);
    expect(host.gameMap.isWalkable(10, 16)).toBe(false);
  });

  it('leaves the Center by the right-hand mat onto Route 10’s door', async () => {
    await world('RockTunnelPokecenter', 4, 6, []);
    host.player.direction = 'down';
    for (let i = 0; i < 200 && host.gameMap.mapData?.name !== 'Route10'; i++) await walk('down', 1);
    for (let i = 0; i < 100 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(at()[0]).toBe('Route10');
    expect(host.player.mapStepX).toBe(11);
  });

  // DIG and TELEPORT end in this same warp (main.test.ts drives both menus into it).
  it('saves and reloads in the Center, then the Escape Rope warp lands on Route 10 (11,20) facing down', async () => {
    await world('RockTunnelPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_k: string, v: string) => { saved = v; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); host.reset(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect(at()).toEqual(['RockTunnelPokecenter', 3, 5]);
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.beginEscapeRope();
    for (let i = 0; i < 1500 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect([...at(), host.player.direction]).toEqual(['Route10', 11, 20, 'down']);
  });

  it('places all three maps on the town map where LoadTownMapEntry does', () => {
    const data = JSON.parse(readFileSync('data/town_map.json', 'utf8')) as {
      entries: Record<string, { x: number; y: number; name: string }>; order: { x: number; y: number; name: string }[] };
    const place = (name: string) => data.entries[name];
    expect(place('Route9')).toEqual({ x: 13, y: 2, name: 'ROUTE 9' });
    expect(place('Route10')).toEqual({ x: 14, y: 4, name: 'ROUTE 10' });
    expect(place('RockTunnel1F')).toEqual({ x: 14, y: 3, name: 'ROCK TUNNEL' });
    expect(place('RockTunnelB1F')).toEqual({ x: 14, y: 3, name: 'ROCK TUNNEL' });
    expect(place('LavenderTown')).toEqual({ x: 14, y: 5, name: 'LAVENDER TOWN' });
    // map_constants.asm:139-141: the Center belongs to the ROCK_TUNNEL indoor group.
    expect(place('RockTunnelPokecenter')).toEqual({ x: 14, y: 3, name: 'ROCK TUNNEL' });
  });
});
