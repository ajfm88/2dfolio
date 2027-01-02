// I1 checkpoint-04a: Victory Road's three floors, read against refs/pokeyellow (the ASM) and notes/442 §21. The floor
// scripts and the door queue are checked with a staged sprite index and staged events; the live game is main_victory_road.test.ts.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
// The trainers' map script needs the real modules around it: each mock keeps the original's exports and changes only what a pass reads.
vi.mock('../input', async importOriginal => ({ ...(await importOriginal<typeof import('../input')>()),
  isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), isPressed: vi.fn(() => false), joyHeldAtRead: vi.fn(() => 0) }));
vi.mock('../debug', async importOriginal => ({ ...(await importOriginal<typeof import('../debug')>()), isNoEncounters: () => true }));
vi.mock('../audio', async importOriginal => ({ ...(await importOriginal<typeof import('../audio')>()), playSFX: vi.fn(), isSfxPlaying: () => false }));
vi.mock('../renderer', async importOriginal => ({ ...(await importOriginal<typeof import('../renderer')>()),
  drawSprite: vi.fn(), drawExclamationBubble: vi.fn(), drawShadowUnderSprites: vi.fn() }));
import { createOverworldState, runMapScript, updateOverworld } from './overworld_controller';
import { Player } from './player';
import { Npc } from './npc';
import { GameMap } from './map';
import { PikachuFollower } from '../pikachu/pikachu_follower';
import { Bag } from '../items';
import { createPokemon, loadBattleData } from '../battle';
import { loadGameText } from '../text/game_text';
import { setJoyIgnore } from '../input/joy_ignore';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { finishBoulderDust, hasFlag, hasPushedBoulder, resetMiscFlags, restoreFlags, restoreMapScripts, setFlag, setMapScript } from '../events';
import { getSpriteIndex, setSpriteIndex } from './sprite_index';
import { victoryRoad3FHoleCheck, victoryRoadDoorCallback, victoryRoadSwitchPass } from './victory_road';
import { dungeonWarpHeld, holdDungeonWarpUntilSteppedOff } from './dungeon_warp';
import { MOLTRES as MOLTRES_ROW } from '../story/standing_pokemon';
import { initializeToggleableObjectFlags, isToggledOff, toggleableObjectIndex, TOGGLE } from './toggleable_objects';
import type { OverworldDeps, OverworldState } from './overworld_controller';

const REFS = resolve(__dirname, '../../../refs/pokeyellow');
const FLOORS = ['VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F'] as const;
type Floor = (typeof FLOORS)[number];
const FILE: Record<Floor, string> = { VictoryRoad1F: 'VictoryRoad1F', VictoryRoad2F: 'VictoryRoad2F', VictoryRoad3F: 'VictoryRoad3F' };
const EVENT_1 = 'EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH';
const EVENT_2A = 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH1';
const EVENT_2B = 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH2';
const EVENT_3A = 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH1';

const asm = (path: string): string[] => readFileSync(resolve(REFS, path), 'utf8').split(/\r?\n/);
const floor = (name: Floor) => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as {
  name: string; width: number; height: number; tileset: string; connections: unknown[]; borderBlock: number; blocks: number[];
  signs: unknown[]; warps: { x: number; y: number; destMap: string; destWarpId: number }[];
  npcs: { id: string; objectId?: number; textId?: number; x: number; y: number; sprite: string; movement: string;
    walkDir?: string; direction?: string; object?: boolean; scripted?: boolean; trainerClass?: string; trainerParty?: number;
    sightRange?: number; item?: string }[];
  hiddenEvents?: { x: number; y: number; item?: string; flag?: string }[];
};

/** A map object as the port's sprite slot sees it: only the square matters to the floor scripts. */
const npc = (x: number, y: number): Npc => ({ mapStepX: x, mapStepY: y, hidden: false, data: {} }) as unknown as Npc;
/** The square of object `slot` (1-based) on a floor of `count` objects, the others out of the way. */
function objects(count: number, slot: number, x: number, y: number): Npc[] {
  return Array.from({ length: count }, (_, i) => (i + 1 === slot ? npc(x, y) : npc(0, 0)));
}
function state(curMapLoaded1 = false, curMapLoaded2 = false): OverworldState {
  return { curMapLoaded1, curMapLoaded2, victoryRoadDoorWrites: [] } as unknown as OverworldState;
}
const CONSTANT: Record<Floor, string> = { VictoryRoad1F: 'VICTORY_ROAD_1F', VictoryRoad2F: 'VICTORY_ROAD_2F', VictoryRoad3F: 'VICTORY_ROAD_3F' };
const WIDTH: Record<Floor, number> = { VictoryRoad1F: 10, VictoryRoad2F: 15, VictoryRoad3F: 15 };
/** Runs the floor's door part to its end, as runMapScript does: each redraw is an action, its next call resumes the queue. */
function doorPass(map: Floor, stepX: number, stepY: number, ow: OverworldState, battleLost = false): string[] {
  const log: string[] = [];
  const deps = { currentMapName: map, player: { mapStepX: stepX, mapStepY: stepY },
    gameMap: { width: WIDTH[map], replaceBlock: (x: number, y: number, block: number) => log.push(`${x},${y}:${block.toString(16)}`) } };
  for (let i = 0; i < 16; i++) {
    const action = victoryRoadDoorCallback(deps as unknown as OverworldDeps, ow, battleLost) as
      { type: string; x: number; y: number; block: number; resume: string } | null;
    if (!action) break;
    expect(action.type, 'a redraw is the only action a door can give').toBe('mapBlockRedraw');
    expect(action.resume).toBe('mapScript');
    log.push(`${action.x},${action.y}:${action.block.toString(16)} drawn`);
  }
  return log;
}

beforeEach(() => {
  restoreFlags([]);
  resetMiscFlags();
  setSpriteIndex(0);
});

it.skipIf(!existsSync(REFS))('the three floors are the ASM maps: size, tileset, border block, no connections, no signs, dungeon3 and CAVE', () => {
  for (const name of FLOORS) {
    const json = floor(name);
    const header = asm(`data/maps/headers/${FILE[name]}.asm`).find(line => line.includes('map_header'));
    expect(header, name).toBe(`\tmap_header ${name}, ${CONSTANT[name]}, CAVERN`);
    expect([json.name, json.tileset, json.connections, json.signs, json.borderBlock], name).toEqual([name, 'CAVERN', [], [], 0x7d]);
    expect([json.width, json.height], name).toEqual(name === 'VictoryRoad1F' ? [10, 9] : [15, 9]);
    expect(statSync(resolve(REFS, `maps/${FILE[name]}.blk`)).size, name).toBe(json.width * json.height);
    expect(json.blocks, name).toHaveLength(json.width * json.height);
    expect([getMapMusic(name), getMapPalette(name)], name).toEqual(['dungeon3', 'CAVE']);
  }
});

it.skipIf(!existsSync(REFS)).each(FLOORS)('%s: warps are the ASM warp_event rows, in order, with LAST_MAP read as Route 23', name => {
  const warps = asm(`data/maps/objects/${FILE[name]}.asm`).flatMap(line => {
    const m = line.match(/^\twarp_event\s+(\d+),\s*(\d+),\s*(\w+),\s*(\d+)$/);
    return m ? [{ x: Number(m[1]), y: Number(m[2]), destMap: m[3] === 'LAST_MAP' ? 'Route23' : `${m[3]}`, destWarpId: Number(m[4]) - 1 }] : [];
  });
  const destinations: Record<string, string> = { VICTORY_ROAD_1F: 'VictoryRoad1F', VICTORY_ROAD_2F: 'VictoryRoad2F', VICTORY_ROAD_3F: 'VictoryRoad3F' };
  const expected = warps.map(w => ({ ...w, destMap: destinations[w.destMap] ?? w.destMap }));
  expect(floor(name).warps, name).toEqual(expected);
});

it('has the warps of brief 21.2 in pret\'s order: 1F to Route 23 and 2F; 2F to 1F, Route 23 and 3F; 3F to 2F', () => {
  const warpsOf = (name: Floor) => floor(name).warps.map(({ x, y, destMap, destWarpId }) => ({ x, y, destMap, destWarpId }));
  expect(warpsOf('VictoryRoad1F')).toEqual([
    { x: 8, y: 17, destMap: 'Route23', destWarpId: 2 }, { x: 9, y: 17, destMap: 'Route23', destWarpId: 2 },
    { x: 1, y: 1, destMap: 'VictoryRoad2F', destWarpId: 0 }]);
  expect(warpsOf('VictoryRoad2F')).toEqual([
    { x: 0, y: 8, destMap: 'VictoryRoad1F', destWarpId: 2 }, { x: 29, y: 7, destMap: 'Route23', destWarpId: 3 },
    { x: 29, y: 8, destMap: 'Route23', destWarpId: 3 }, { x: 23, y: 7, destMap: 'VictoryRoad3F', destWarpId: 0 },
    { x: 25, y: 14, destMap: 'VictoryRoad3F', destWarpId: 2 }, { x: 27, y: 7, destMap: 'VictoryRoad3F', destWarpId: 1 },
    { x: 1, y: 1, destMap: 'VictoryRoad3F', destWarpId: 3 }]);
  expect(warpsOf('VictoryRoad3F')).toEqual([
    { x: 23, y: 7, destMap: 'VictoryRoad2F', destWarpId: 3 }, { x: 26, y: 8, destMap: 'VictoryRoad2F', destWarpId: 5 },
    { x: 27, y: 15, destMap: 'VictoryRoad2F', destWarpId: 4 }, { x: 2, y: 0, destMap: 'VictoryRoad2F', destWarpId: 6 }]);
});

it.skipIf(!existsSync(REFS)).each(FLOORS)('%s: objects are the ASM object_event rows, with class, party number, sight and text', name => {
  const lines = asm(`data/maps/objects/${FILE[name]}.asm`);
  const scriptLines = asm(`scripts/${FILE[name]}.asm`);
  const texts = scriptLines.flatMap(line => line.match(/^\tdw_const \w+,\s*(TEXT_\w+)/)?.[1] ?? []);
  const objects = lines.flatMap(line => {
    const m = line.match(/^\tobject_event\s+(\d+),\s*(\d+),\s*(SPRITE_\w+),\s*(\w+),\s*(\w+),\s*(TEXT_\w+)(.*)$/);
    return m ? [{ x: Number(m[1]), y: Number(m[2]), movement: m[4], text: texts.indexOf(m[6]) + 1,
      extra: m[7].split(',').map(part => part.trim()).filter(Boolean) }] : [];
  });
  const npcs = floor(name).npcs;
  expect(npcs.map(n => [n.objectId, n.textId, n.x, n.y]), name).toEqual(objects.map((o, i) => [i + 1, o.text, o.x, o.y]));
  // Trainer sights, in header order: each `trainer` header's sight, for the objects that are trainers in 04a.
  // The headers are in object order; 2F's sixth header is MOLTRES's (sight 0), which the trainer map never runs: 04b's talk does.
  const sights = scriptLines.flatMap(line => line.match(/^\ttrainer \w+, (\d+),/) ? [Number(line.match(/^\ttrainer \w+, (\d+),/)![1])] : []);
  const trainers = npcs.filter(n => n.trainerClass);
  expect(trainers.map(n => n.sightRange), name).toEqual(sights.slice(0, trainers.length));
  objects.forEach((o, i) => {
    const n = npcs[i]!;
    if (o.extra[0]?.startsWith('OPP_')) expect([n.trainerClass, n.trainerParty, n.objectId], n.id)
      .toEqual([o.extra[0].slice(4), Number(o.extra[1]) - 1, i + 1]);
    else expect(n.trainerClass ?? null, `${n.id} is no trainer in 04a`).toBeNull();
  });
});

it('has the trainers and items of brief 21.2: eleven trainers, eight items, and MOLTRES as an object with no trainer header', () => {
  const summary = (name: Floor) => floor(name).npcs.map(n => `${n.id}${n.trainerClass ? `=${n.trainerClass}/${n.trainerParty}/${n.sightRange}` : ''}`);
  expect(summary('VictoryRoad1F')).toEqual(['cooltrainer_f=COOLTRAINER_F/4/2', 'cooltrainer_m=COOLTRAINER_M/4/2', 'tm_sky_attack', 'rare_candy',
    'boulder1', 'boulder2', 'boulder3']);
  expect(summary('VictoryRoad2F')).toEqual(['hiker=BLACKBELT/8/4', 'super_nerd1=JUGGLER/1/3', 'cooltrainer_m=TAMER/4/3', 'super_nerd2=POKEMANIAC/5/1',
    'super_nerd3=JUGGLER/4/3', 'moltres', 'tm_submission', 'full_heal', 'tm_mega_kick', 'guard_spec', 'boulder1', 'boulder2', 'boulder3']);
  expect(summary('VictoryRoad3F')).toEqual(['cooltrainer_m1=COOLTRAINER_M/1/1', 'cooltrainer_f1=COOLTRAINER_F/1/4', 'cooltrainer_m2=COOLTRAINER_M/2/4',
    'cooltrainer_f2=COOLTRAINER_F/2/4', 'max_revive', 'tm_explosion', 'boulder1', 'boulder2', 'boulder3', 'boulder4']);
  expect(floor('VictoryRoad2F').npcs.find(n => n.id === 'moltres')).toMatchObject({ x: 11, y: 5, sprite: 'bird', direction: 'up' });
});

it.skipIf(!existsSync(REFS))('the hidden events are the ASM rows: two on 2F, none on 1F or 3F', () => {
  const rows = asm('data/events/hidden_events.asm');
  const start = rows.indexOf('\thidden_events_for VICTORY_ROAD_2F');
  const end = rows.indexOf('\tdb -1 ; end', start);
  const expected = rows.slice(start + 1, end).flatMap(line => {
    const m = line.match(/^\thidden_event\s+(\d+),\s*(\d+),\s*HiddenItems,\s*(\w+)$/);
    return m ? [{ x: Number(m[1]), y: Number(m[2]), item: m[3], flag: `HIDDEN_ITEM_VICTORY_ROAD_2F_${m[3]}` }] : [];
  });
  expect(floor('VictoryRoad2F').hiddenEvents).toEqual(expected);
  expect(expected).toEqual([{ x: 5, y: 2, item: 'ULTRA_BALL', flag: 'HIDDEN_ITEM_VICTORY_ROAD_2F_ULTRA_BALL' },
    { x: 26, y: 7, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_VICTORY_ROAD_2F_FULL_RESTORE' }]);
  expect([floor('VictoryRoad1F').hiddenEvents, floor('VictoryRoad3F').hiddenEvents]).toEqual([undefined, undefined]);
});

it.skipIf(!existsSync(REFS))('the doors the port writes are the ASM\'s: each event\'s block, at the square its routine names', () => {
  // `ld a, $1d` … `lb bc, 6, 4`: ReplaceTileBlock's b is the row and c the column, so the block is (4,6).
  for (const [name, events] of [['VictoryRoad1F', [EVENT_1]], ['VictoryRoad2F', [EVENT_2A, EVENT_2B]], ['VictoryRoad3F', [EVENT_3A]]] as const) {
    const lines = asm(`scripts/${FILE[name]}.asm`);
    const doors = [...lines.slice(0, lines.findIndex(line => line.includes('def_script_pointers'))).join('\n')
      .matchAll(/ld a, \$([0-9a-f]+)\n(?:\tld \[wNewTileBlockID\], a\n)?\tlb bc, (\d+), (\d+)/g)].map(m => `${m[3]},${m[2]}:${m[1]}`);
    expect(doors, name).toHaveLength(events.length);
    events.forEach((event, i) => {
      restoreFlags([]); setFlag(event);
      // Far away from every door, so nothing is drawn and the log holds the bare writes.
      expect(doorPass(name, name === 'VictoryRoad3F' ? 27 : 1, name === 'VictoryRoad3F' ? 15 : 1, state(true, false)), event).toEqual([doors[i]]);
    });
  }
});

it.skipIf(!existsSync(REFS))('the squares that press a switch are the ASM\'s dbmapcoord rows, and no other square of the floor does', () => {
  for (const name of FLOORS) {
    const rows = asm(`scripts/${FILE[name]}.asm`).flatMap(line => { const m = line.match(/^\tdbmapcoord\s+(\d+),\s*(\d+)(.*)$/); return m && !m[3]!.includes('hole') ? [`${m[1]},${m[2]}`] : []; });
    const pressed: string[] = [];
    for (let x = 0; x < WIDTH[name] * 2; x++) for (let y = 0; y < 18; y++) {
      restoreFlags([]); finishBoulderDust(); setSpriteIndex(1); const ow = state();
      victoryRoadSwitchPass(name, { mapStepX: 0, mapStepY: 0 }, objects(10, 1, x, y), ow);
      if (ow.curMapLoaded1) pressed.push(`${x},${y}`);
    }
    expect(pressed, name).toEqual(rows);
  }
});

// VictoryRoad1F_Script's default script: the event is clear, the last touched sprite is on (17,13), and it is not Pikachu.
it('1F: its switch goes on from a boulder on (17,13) with the event clear, and then only BIT_CUR_MAP_LOADED_1 is set', () => {
  const ow = state();
  setSpriteIndex(1);
  expect(victoryRoadSwitchPass('VictoryRoad1F', { mapStepX: 17, mapStepY: 12 }, objects(7, 1, 17, 13), ow), 'the switch fires, so no trainers').toBe(true);
  expect([hasFlag(EVENT_1), ow.curMapLoaded1, ow.curMapLoaded2]).toEqual([true, true, false]);
});

it('1F: with the event set the switch check is skipped and the trainers run, even with a boulder on the square (trap 8)', () => {
  setFlag(EVENT_1); const ow = state();
  setSpriteIndex(1);
  expect(victoryRoadSwitchPass('VictoryRoad1F', { mapStepX: 17, mapStepY: 12 }, objects(7, 1, 17, 13), ow)).toBe(false);
  expect(ow.curMapLoaded1).toBe(false);
});

it('1F: a boulder beside the switch, or one elsewhere, leaves the trainers to run', () => {
  for (const [slot, x, y] of [[1, 17, 12], [1, 16, 13], [5, 5, 15]] as const) {
    const ow = state(); setSpriteIndex(slot);
    expect(victoryRoadSwitchPass('VictoryRoad1F', { mapStepX: 1, mapStepY: 1 }, objects(7, slot, x, y), ow), `${slot} on ${x},${y}`).toBe(false);
    expect(hasFlag(EVENT_1), `${slot} on ${x},${y}`).toBe(false);
  }
});

it('slot 15 is Pikachu: a sixteenth object on the switch square does not count, and neither does a slot past the map\'s objects', () => {
  for (const [slot, count] of [[15, 15], [8, 7]] as const) { // the last of `count` objects is on the switch; 1F has seven
    const ow = state(); setSpriteIndex(slot);
    expect(victoryRoadSwitchPass('VictoryRoad1F', { mapStepX: 1, mapStepY: 1 }, objects(count, count, 17, 13), ow), `slot ${slot}`).toBe(false);
    expect(hasFlag(EVENT_1), `slot ${slot}`).toBe(false);
  }
});

// Every land step leaves hSpriteIndex at 0. CheckBoulderCoords then reads the player's record in wSpriteStateData2, whose MAPY and
// MAPX only ResetPlayerSpriteData writes, with zeroes: it compares (-4,-4), so the player standing on a switch never presses it.
it.each([['VictoryRoad1F', 17, 13], ['VictoryRoad2F', 1, 16], ['VictoryRoad2F', 9, 16]] as const)(
  'slot 0 is no boulder: the player standing on %s (%i,%i) sets nothing and the trainers run (trap 10)', (floorName, x, y) => {
    const ow = state(); setSpriteIndex(0);
    expect(victoryRoadSwitchPass(floorName, { mapStepX: x, mapStepY: y }, objects(13, 1, x, y), ow)).toBe(false);
    expect([hasFlag(EVENT_1), hasFlag(EVENT_2A), hasFlag(EVENT_2B), ow.curMapLoaded1]).toEqual([false, false, false, false]);
  });

it.skipIf(!existsSync(REFS))('the player\'s MAPY and MAPX in wSpriteStateData2: the ASM names them once, to read them, and clears them (trap 10)', () => {
  const files = (dir: string): string[] => readdirSync(resolve(REFS, dir), { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? files(`${dir}/${entry.name}`) : entry.name.endsWith('.asm') ? [`${dir}/${entry.name}`] : []);
  // `wSpritePlayerStateData2MapY - …` is a distance inside a record (Pikachu's, or the one a trainer routine moves), not the player's own.
  const named = ['home', 'engine', 'scripts'].flatMap(files).flatMap(path => asm(path)
    .filter(line => /wSpritePlayerStateData2Map[XY](?!\s*-)/.test(line.replace(/;.*/, ''))).map(line => `${path}: ${line.trim()}`));
  expect(named).toEqual(['home/map_objects.asm: ld hl, wSpritePlayerStateData2MapY']); // CheckBoulderCoords
  const reset = asm('home/reset_player_sprite.asm').map(line => line.replace(/;.*/, '').trim()).filter(Boolean);
  expect(reset.slice(3, 5)).toEqual(['ld hl, wSpriteStateData2', 'call ResetPlayerSpriteData_ClearSpriteData']);
  expect(reset.slice(reset.indexOf('ResetPlayerSpriteData_ClearSpriteData::'))).toContain('xor a');
});

// VictoryRoad2FDefaultScript: each switch's event decides the set, and either way the pass returns with no trainers.
it('2F: the first switch on (1,16) sets its event and BIT_CUR_MAP_LOADED_1 once, and returns with no trainers', () => {
  const ow = state(); setSpriteIndex(1);
  expect(victoryRoadSwitchPass('VictoryRoad2F', { mapStepX: 3, mapStepY: 16 }, objects(13, 1, 1, 16), ow)).toBe(true);
  expect([hasFlag(EVENT_2A), hasFlag(EVENT_2B), ow.curMapLoaded1]).toEqual([true, false, true]);
});

it('2F: the second switch on (9,16) sets its own event, and with its event already set the pass still returns with no trainers', () => {
  const ow = state(); setSpriteIndex(2);
  expect(victoryRoadSwitchPass('VictoryRoad2F', { mapStepX: 11, mapStepY: 16 }, objects(13, 2, 9, 16), ow)).toBe(true);
  expect([hasFlag(EVENT_2A), hasFlag(EVENT_2B), ow.curMapLoaded1]).toEqual([false, true, true]);
  // Both events set: a boulder standing on a switch returns with no trainers and no further write (trap 8).
  setFlag(EVENT_2A); setFlag(EVENT_2B); const again = state(); setSpriteIndex(1);
  expect(victoryRoadSwitchPass('VictoryRoad2F', { mapStepX: 3, mapStepY: 16 }, objects(13, 1, 1, 16), again)).toBe(true);
  expect(again.curMapLoaded1).toBe(false);
  setSpriteIndex(2);
  expect(victoryRoadSwitchPass('VictoryRoad2F', { mapStepX: 11, mapStepY: 16 }, objects(13, 2, 9, 16), again)).toBe(true);
  expect(again.curMapLoaded1).toBe(false);
});

it('2F: a boulder off both switches lets the trainers run, and Pikachu on (1,16) does too', () => {
  setSpriteIndex(12);
  expect(victoryRoadSwitchPass('VictoryRoad2F', { mapStepX: 1, mapStepY: 1 }, objects(13, 12, 5, 5), state())).toBe(false);
  setSpriteIndex(15);
  expect(victoryRoadSwitchPass('VictoryRoad2F', { mapStepX: 1, mapStepY: 1 }, objects(15, 15, 1, 16), state())).toBe(false);
  expect([hasFlag(EVENT_2A), hasFlag(EVENT_2B)]).toEqual([false, false]);
});

// VictoryRoad3FDefaultScript: takePushedBoulder() first; then a boulder on (3,5) that was pushed; then the player on (3,5).
it('3F: a pushed boulder on (3,5) sets the switch and BIT_CUR_MAP_LOADED_1, with the event clear, and consumes the pushed bit', () => {
  finishBoulderDust(); setSpriteIndex(1); const ow = state();
  expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 2, mapStepY: 5 }, objects(10, 1, 3, 5), ow)).toBe(true);
  expect([hasFlag(EVENT_3A), ow.curMapLoaded1, hasPushedBoulder()]).toEqual([true, true, false]);
});

it('3F: the same pushed boulder on (3,5) sets BIT_CUR_MAP_LOADED_1 again with the event already set, and returns with no trainers (every time)', () => {
  setFlag(EVENT_3A); finishBoulderDust(); setSpriteIndex(1); const ow = state();
  expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 2, mapStepY: 5 }, objects(10, 1, 3, 5), ow)).toBe(true);
  expect(ow.curMapLoaded1).toBe(true);
});

it('3F: a boulder on (3,5) that was not pushed does nothing, and the trainers run', () => {
  setSpriteIndex(1); const ow = state();
  expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 2, mapStepY: 5 }, objects(10, 1, 3, 5), ow)).toBe(false);
  expect([hasFlag(EVENT_3A), ow.curMapLoaded1]).toEqual([false, false]);
});

it('3F: the player standing on (3,5) returns with no trainers, and sets nothing (scripts/VictoryRoad3F.asm:62-74)', () => {
  setSpriteIndex(0); const ow = state();
  expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 3, mapStepY: 5 }, objects(10, 0, 0, 0), ow)).toBe(true);
  expect([hasFlag(EVENT_3A), ow.curMapLoaded1]).toEqual([false, false]);
  expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 4, mapStepY: 5 }, objects(10, 0, 0, 0), ow)).toBe(false);
});

it('3F: a pushed Pikachu on (3,5) is no switch, so the trainers run unless the player stands there', () => {
  finishBoulderDust(); setSpriteIndex(15); const ow = state();
  expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 2, mapStepY: 5 }, objects(15, 15, 3, 5), ow)).toBe(false);
  expect([hasFlag(EVENT_3A), hasPushedBoulder()]).toEqual([false, false]);
});

it('only 3F takes the pushed bit: a 1F or 2F pass leaves a pushed boulder\'s bit for 3F\'s first pass', () => {
  finishBoulderDust(); setSpriteIndex(1);
  victoryRoadSwitchPass('VictoryRoad1F', { mapStepX: 1, mapStepY: 1 }, objects(7, 1, 1, 1), state());
  expect(hasPushedBoulder()).toBe(true);
  victoryRoadSwitchPass('VictoryRoad2F', { mapStepX: 1, mapStepY: 1 }, objects(13, 1, 1, 1), state());
  expect(hasPushedBoulder()).toBe(true);
  victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 1, mapStepY: 1 }, objects(10, 1, 1, 1), state());
  expect(hasPushedBoulder()).toBe(false);
});

// The door part: runMapScript's queue of the open doors only, written in the table's order (the 2F LOADED_2 part first).
it('2F with both load bits and both events set: the reset clears 1F\'s event, then both doors are queued twice (trap 3)', () => {
  setFlag(EVENT_2A); setFlag(EVENT_2B); setFlag(EVENT_1);
  const ow = state(true, true);
  expect(doorPass('VictoryRoad2F', 1, 1, ow)).toEqual(['3,4:15', '11,7:1d', '3,4:15', '11,7:1d']);
  expect([hasFlag(EVENT_1), ow.curMapLoaded1, ow.curMapLoaded2, ow.victoryRoadDoorWrites]).toEqual([false, false, false, []]);
});

// ReplaceTileBlock (engine/overworld/update_map.asm:5-45) redraws any block in range, and RedrawMapView has no early exit for an
// unchanged block, so the second (3,4) is drawn again (notes/442 §21.5's second table).
it('2F with both load bits and the player at (0,8): both in-range (3,4) writes are drawn', () => {
  setFlag(EVENT_2A); setFlag(EVENT_2B);
  expect(doorPass('VictoryRoad2F', 0, 8, state(true, true))).toEqual(['3,4:15 drawn', '11,7:1d', '3,4:15 drawn', '11,7:1d']);
});

it('2F with LOADED_1 only queues its open doors once, and only the open ones (trap 4)', () => {
  setFlag(EVENT_2B);
  expect(doorPass('VictoryRoad2F', 1, 1, state(true, false))).toEqual(['11,7:1d']);
});

it('2F with no event set writes nothing, and a map load with the event clear is a plain pass', () => {
  expect(doorPass('VictoryRoad2F', 1, 1, state(true, true))).toEqual([]);
  expect(doorPass('VictoryRoad2F', 1, 1, state(false, false))).toEqual([]);
});

it('2F\'s LOADED_2 part clears 1F\'s event even when the door queue is empty (ResetEvent, then the door check)', () => {
  setFlag(EVENT_1);
  doorPass('VictoryRoad2F', 1, 1, state(false, true));
  expect(hasFlag(EVENT_1)).toBe(false);
  setFlag(EVENT_1);
  doorPass('VictoryRoad2F', 1, 1, state(false, false));
  expect(hasFlag(EVENT_1)).toBe(true);
});

it('1F: its door queue on a map load is the one door, and 2F\'s reset is the only thing that clears 1F\'s event', () => {
  setFlag(EVENT_1);
  expect(doorPass('VictoryRoad1F', 8, 17, state(true, true))).toEqual(['4,6:1d drawn']);
  expect(hasFlag(EVENT_1)).toBe(true);
});

it('3F: the one door (3,5) comes on a map load while its switch is set: drawn from (23,7), written unseen from (27,15)', () => {
  setFlag(EVENT_3A);
  expect(doorPass('VictoryRoad3F', 23, 7, state(true, false))).toEqual(['3,5:1d drawn']);
  expect(doorPass('VictoryRoad3F', 27, 15, state(true, false))).toEqual(['3,5:1d']);
});

// ReplaceTileBlock compares addresses (update_map.asm:25-42): one block left of the view's corner is one below it, and nothing is drawn.
it.each([
  ['VictoryRoad2F', EVENT_2A, '3,4:15', [[13, 12], [13, 13]], [[11, 12], [11, 13]]],
  ['VictoryRoad3F', EVENT_3A, '3,5:1d', [[13, 14]], [[11, 14]]],
] as const)('%s: the range\'s first block: a door one block before it is written with no redraw asked for, a door on it is drawn', (map, event, write, before, on) => {
  setFlag(event);
  for (const [x, y] of before) expect(doorPass(map, x, y, state(true, false)), `${x},${y}`).toEqual([write]);
  for (const [x, y] of on) expect(doorPass(map, x, y, state(true, false)), `${x},${y}`).toEqual([`${write} drawn`]);
});

// Trap 7 allows either: the blocks may be written silently or not at all, and nothing may be drawn. ReplaceTileBlock writes before its
// range test (update_map.asm:5-20), so the port writes them silently and returns no action.
it('a lost battle writes the queued doors silently and returns no action (trap 7)', () => {
  setFlag(EVENT_2A); setFlag(EVENT_2B);
  const ow = state(true, true);
  expect(doorPass('VictoryRoad2F', 0, 8, ow, true)).toEqual(['3,4:15', '11,7:1d', '3,4:15', '11,7:1d']);
  expect(ow.victoryRoadDoorWrites).toEqual([]);
});

it('the door queue is cleared by a lost battle even when the map loaded with its bits still set', () => {
  setFlag(EVENT_1);
  const ow = state(false, false); ow.victoryRoadDoorWrites.push({ x: 4, y: 6, block: 0x1d });
  expect(doorPass('VictoryRoad1F', 8, 17, ow, true)).toEqual(['4,6:1d']);
  expect(ow.victoryRoadDoorWrites).toEqual([]);
});


// 21.9 item 2, the trainers (trap 8): the real objects of each floor, through runMapScript. The switch pass returns before
// CheckFightingMapTrainers, so a trainer that sees the player is not engaged on that pass, and is on the next one.
beforeAll(async () => { await loadBattleData(); await loadGameText(); });
beforeEach(() => { restoreMapScripts({}); setJoyIgnore('none'); });
const SIZE: Record<Floor, [number, number]> = { VictoryRoad1F: [10, 9], VictoryRoad2F: [15, 9], VictoryRoad3F: [15, 9] };
type NpcInit = ConstructorParameters<typeof Npc>[0];
/** The floor's objects as the port extracts them, in object order (slot n is index n - 1). */
function realObjects(name: Floor): Npc[] {
  return (JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as { npcs: NpcInit[] }).npcs.map(d => new Npc(d));
}
/** Puts a boulder at (x, y), as a push would, and returns the slot that names it (its object number). */
function placeBoulder(npcs: Npc[], id: string, x: number, y: number): number {
  const index = npcs.findIndex(n => n.data.id === id);
  npcs[index] = new Npc({ ...npcs[index]!.data, x, y });
  return index + 1;
}
function floorDeps(name: Floor, stepX: number, stepY: number, npcs: Npc[]): OverworldDeps {
  const player = new Player();
  player.setTilePosition(stepX * 2, stepY * 2);
  const gameMap = new GameMap();
  gameMap.mapData = { name, width: SIZE[name][0], height: SIZE[name][1], tileset: 'CAVERN', blocks: [], borderBlock: 0x7d,
    connections: [], warps: [], signs: [], npcs: [] };
  vi.spyOn(gameMap, 'isWalkable').mockReturnValue(true);
  vi.spyOn(gameMap, 'isGrassTile').mockReturnValue(false);
  vi.spyOn(gameMap, 'getTileAt').mockReturnValue(0x01);
  vi.spyOn(gameMap, 'getSignAt').mockReturnValue(null);
  vi.spyOn(gameMap, 'getHiddenEventAt').mockReturnValue(null);
  vi.spyOn(gameMap, 'getBookshelfPredef').mockReturnValue(null);
  vi.spyOn(gameMap, 'replaceBlock').mockImplementation(() => {});
  return { player, gameMap, npcs, pikachuFollower: new PikachuFollower(), playerBag: new Bag(),
    playerParty: [createPokemon('PIKACHU', 5)!], currentMapName: name, findNpc: () => undefined } as unknown as OverworldDeps;
}
const TRAINER_ACTION = 'trainerEngage';
/** One overworld pass as main.ts runs it: RunMapScript on a standing pass, then the pass itself. */
function pass(deps: OverworldDeps, ow: OverworldState): { type?: string } | null {
  return (runMapScript(deps, ow) ?? updateOverworld(deps, ow)) as { type?: string } | null;
}
/** Passes with the player just past a trainer's sight, until the sprites are up (a trainer whose sprite isn't up yet never engages),
 *  then the player on the square the trainer sees: the next runMapScript is the first one that could engage. */
function warmedUp(name: Floor, blind: [number, number], seen: [number, number], npcs: Npc[]): { deps: OverworldDeps; ow: OverworldState } {
  const slot = getSpriteIndex(); setSpriteIndex(0);
  const deps = floorDeps(name, blind[0], blind[1], npcs);
  const ow = createOverworldState(); ow.curMapLoaded1 = false; ow.curMapLoaded2 = false;
  for (let i = 0; i < 8; i++) expect(pass(deps, ow)?.type, 'nobody sees the player yet').not.toBe(TRAINER_ACTION);
  deps.player.setTilePosition(seen[0] * 2, seen[1] * 2);
  setSpriteIndex(slot);
  return { deps, ow };
}

it('trap 8 (1F): the pass that sets the switch does not check the trainers, though cooltrainer_f sees the player at (9,5); the next pass does', () => {
  const npcs = realObjects('VictoryRoad1F');
  setSpriteIndex(placeBoulder(npcs, 'boulder1', 17, 13));
  const { deps, ow } = warmedUp('VictoryRoad1F', [10, 5], [9, 5], npcs);
  expect(runMapScript(deps, ow), 'the switch pass returns with no trainer action').toBeNull();
  expect([hasFlag(EVENT_1), ow.curMapLoaded1, ow.engagedNpc], 'the switch is on and no one is engaged').toEqual([true, true, null]);
  ow.curMapLoaded1 = false; // the door is a pass of its own
  expect((runMapScript(deps, ow) as { type?: string } | null)?.type, 'the next pass checks the trainers').toBe(TRAINER_ACTION);
});

it('trap 8 (1F): a boulder beside the switch, on (17,12), leaves the trainers to run on that very pass, and the switch stays off', () => {
  const npcs = realObjects('VictoryRoad1F');
  setSpriteIndex(placeBoulder(npcs, 'boulder1', 17, 12));
  const { deps, ow } = warmedUp('VictoryRoad1F', [10, 5], [9, 5], npcs);
  expect((runMapScript(deps, ow) as { type?: string } | null)?.type).toBe(TRAINER_ACTION);
  expect(hasFlag(EVENT_1)).toBe(false);
});

it('the switch check is the default script\'s only (runMapScript\'s guard): on a trainer\'s script 1, a boulder on (17,13) with the event clear sets nothing', () => {
  const npcs = realObjects('VictoryRoad1F');
  setSpriteIndex(placeBoulder(npcs, 'boulder1', 17, 13));
  setMapScript('VictoryRoad1F', 1);
  const ow = createOverworldState(); ow.curMapLoaded1 = false; ow.curMapLoaded2 = false;
  runMapScript(floorDeps('VictoryRoad1F', 9, 5, npcs), ow);
  expect(hasFlag(EVENT_1), 'the event stays clear: the trainer script does not check the switch').toBe(false);
});

it('trap 8 (2F): a boulder left on a set switch returns with no trainer check on each pass, though the hiker sees the player at (11,9)', () => {
  setFlag(EVENT_2A);
  const npcs = realObjects('VictoryRoad2F');
  setSpriteIndex(placeBoulder(npcs, 'boulder1', 1, 16));
  const { deps, ow } = warmedUp('VictoryRoad2F', [7, 9], [11, 9], npcs);
  for (let i = 0; i < 3; i++) expect(runMapScript(deps, ow), `pass ${i + 1}`).toBeNull();
  expect(ow.engagedNpc).toBeNull();
  // The boulder moves off the switch: the hiker engages on the next pass.
  setSpriteIndex(placeBoulder(npcs, 'boulder1', 4, 14));
  expect((runMapScript(deps, ow) as { type?: string } | null)?.type).toBe(TRAINER_ACTION);
});

it('trap 9 (3F): the player standing on (3,5) gets no trainer check, with the switch off and on; one square on, the trainer engages', () => {
  for (const on of [false, true]) {
    if (on) setFlag(EVENT_3A);
    const npcs = realObjects('VictoryRoad3F');
    // No trainer sees (3,5) on the cartridge, so cooltrainer_m2, who looks left, is put on its row.
    const at = npcs.findIndex(n => n.data.id === 'cooltrainer_m2'); npcs[at] = new Npc({ ...npcs[at]!.data, x: 5, y: 5 });
    restoreMapScripts({}); setSpriteIndex(0);
    const { deps, ow } = warmedUp('VictoryRoad3F', [6, 5], [3, 5], npcs);
    expect([runMapScript(deps, ow), ow.engagedNpc, hasFlag(EVENT_3A), ow.curMapLoaded1], `switch ${on}`).toEqual([null, null, on, false]);
    deps.player.setTilePosition(4 * 2, 5 * 2);
    expect((runMapScript(deps, ow) as { type?: string } | null)?.type, `switch ${on}`).toBe(TRAINER_ACTION);
  }
});

it('2F: a boulder on the first switch with its event clear sets it and BIT_CUR_MAP_LOADED_1, and the trainers do not run on that pass', () => {
  const npcs = realObjects('VictoryRoad2F');
  setSpriteIndex(placeBoulder(npcs, 'boulder1', 1, 16));
  const ow = createOverworldState(); ow.curMapLoaded1 = false; ow.curMapLoaded2 = false;
  expect(runMapScript(floorDeps('VictoryRoad2F', 11, 9, npcs), ow)).toBeNull();
  expect([hasFlag(EVENT_2A), ow.curMapLoaded1]).toEqual([true, true]);
});

// ---- I1 checkpoint-04b: 3F's hole (scripts/VictoryRoad3F.asm:42-79), the player's check and the hold (notes/442 §25.5 items 1-2) ----

describe('3F\'s hole and MOLTRES\'s row (I1 checkpoint-04b)', () => {
  const HOLE = { x: 23, y: 15 };
  const HOLE_EVENT = 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2';
  /** What the hole gives the overworld: IsPlayerOnDungeonWarp's index 2 is the destination's table row (special_warps.asm:35). */
  const FALL_TO_2F = { type: 'dungeonWarp', destMap: 'VictoryRoad2F', which: 2 };
  const TRAINER_ACTION = 'trainerEngage';
  beforeEach(() => {
    initializeToggleableObjectFlags();
    dungeonWarpHeld('VictoryRoad3F', 0, 0); // releases a hold a test left on the hole
  });

  it('a pushed boulder on the hole with the event clear: the event is set, 3F\'s boulder hidden, 2F\'s shown, UpdateSprites after each, and no BIT_CUR_MAP_LOADED_1 (trap 3)', () => {
    const npcs = realObjects('VictoryRoad3F');
    const slot = placeBoulder(npcs, 'boulder4', HOLE.x, HOLE.y);
    finishBoulderDust(); setSpriteIndex(slot);
    const ow = state(); const updates = vi.fn();
    expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 21, mapStepY: 15 }, npcs, ow, updates), 'the pass ends with no trainer check').toBe(true);
    expect([hasFlag(HOLE_EVENT), ow.curMapLoaded1, hasPushedBoulder(), isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER),
      isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER), npcs[slot - 1]!.hidden, updates.mock.calls.length])
      .toEqual([true, false, false, true, false, true, 2]);
  });

  it('the same boulder once the event is set falls through nothing: the pass goes on to the player\'s square, and nothing is toggled (trap 2)', () => {
    const npcs = realObjects('VictoryRoad3F');
    const slot = placeBoulder(npcs, 'boulder4', HOLE.x, HOLE.y);
    setFlag(HOLE_EVENT); finishBoulderDust(); setSpriteIndex(slot);
    const updates = vi.fn();
    expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 21, mapStepY: 15 }, npcs, state(), updates)).toBe(false);
    expect([isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER), isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER), npcs[slot - 1]!.hidden,
      updates.mock.calls.length, hasPushedBoulder()]).toEqual([false, false, false, 0, false]);
  });

  it('a boulder on the hole without the pushed bit does nothing: the bit is what the drop is for', () => {
    const npcs = realObjects('VictoryRoad3F');
    const slot = placeBoulder(npcs, 'boulder4', HOLE.x, HOLE.y);
    setSpriteIndex(slot);
    expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 21, mapStepY: 15 }, npcs, state())).toBe(false);
    expect([hasFlag(HOLE_EVENT), isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER), isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER)])
      .toEqual([false, false, false]);
  });

  it('the player on the hole starts the fall to 2F (22,16), index 2; on (3,5) the pass ends with no action; elsewhere the trainers run', () => {
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 23, 15)).toEqual(FALL_TO_2F);
    expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 3, mapStepY: 5 }, objects(10, 0, 0, 0), state()), 'the switch square').toBe(true);
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 3, 5), 'index 1 gives no action').toBeNull();
    expect(victoryRoadSwitchPass('VictoryRoad3F', { mapStepX: 23, mapStepY: 15 }, objects(10, 0, 0, 0), state()), 'the hole is no switch').toBe(false);
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 22, 15), 'beside the hole: the trainers').toBe('trainers');
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 2, 5), 'beside (3,5): the trainers').toBe('trainers');
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 23, 14), 'north of the hole: the trainers').toBe('trainers');
  });

  it('the hole is 3F\'s alone: on 1F and 2F the same square gives the trainers', () => {
    expect([victoryRoad3FHoleCheck('VictoryRoad2F', 23, 15), victoryRoad3FHoleCheck('VictoryRoad1F', 23, 15)]).toEqual(['trainers', 'trainers']);
  });

  it('the boulder pass runs before the hole check: a boulder pushed onto the hole while the player stands on it sets the event and gives no fall (scripts/VictoryRoad3F.asm: the pushed bit is tested first)', () => {
    const npcs = realObjects('VictoryRoad3F');
    const slot = placeBoulder(npcs, 'boulder4', HOLE.x, HOLE.y);
    finishBoulderDust(); setSpriteIndex(slot);
    const deps = floorDeps('VictoryRoad3F', HOLE.x, HOLE.y, npcs);
    const ow = createOverworldState(); ow.curMapLoaded1 = false; ow.curMapLoaded2 = false;
    expect([pass(deps, ow), hasFlag(HOLE_EVENT), isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER)], 'no action; the event set; 2F\'s boulder shown').toEqual([null, true, false]);
  });

  it('a hole whose load failed is held: its pass gives null, a square off it releases the hold, and the step back starts the fall again', () => {
    holdDungeonWarpUntilSteppedOff('VictoryRoad3F', HOLE.x, HOLE.y);
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 23, 15), 'held: no fall, no trainers').toBeNull();
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 22, 15), 'off the hole').toBe('trainers');
    expect(victoryRoad3FHoleCheck('VictoryRoad3F', 23, 15), 'the hold is gone: the fall').toEqual(FALL_TO_2F);
  });

  it('the hole is read in script 0 only: on scripts 1 and 2 the player on it gets no fall (scripts/VictoryRoad3F.asm: VictoryRoad3FDefaultScript)', () => {
    for (const script of [1, 2]) {
      setMapScript('VictoryRoad3F', script);
      const ow = createOverworldState(); ow.curMapLoaded1 = false; ow.curMapLoaded2 = false;
      expect(runMapScript(floorDeps('VictoryRoad3F', HOLE.x, HOLE.y, realObjects('VictoryRoad3F')), ow), `script ${script}`).toBeNull();
    }
  });

  it('a trainer in sight of the hole is not engaged on the pass that drops the boulder (trap 3), and the pass after it engages (the player is still in sight)', () => {
    const npcs = realObjects('VictoryRoad3F');
    // cooltrainer_m2 moved to (19,15), looking right: its four squares of sight reach the hole's row.
    const at = npcs.findIndex(n => n.data.id === 'cooltrainer_m2');
    npcs[at] = new Npc({ ...npcs[at]!.data, x: 19, y: 15, direction: 'right' });
    const slot = placeBoulder(npcs, 'boulder4', HOLE.x, HOLE.y);
    setSpriteIndex(slot);
    const { deps, ow } = warmedUp('VictoryRoad3F', [14, 15], [21, 15], npcs);
    finishBoulderDust();
    expect(runMapScript(deps, ow), 'the drop pass ends with no trainer action').toBeNull();
    expect([ow.engagedNpc, hasFlag(HOLE_EVENT)], 'nobody engaged, the event set').toEqual([null, true]);
    expect((runMapScript(deps, ow) as { type?: string } | null)?.type, 'the next pass checks the trainers').toBe(TRAINER_ACTION);
  });

  it('a trainer in sight of the hole is not engaged on the pass on the hole (trap 4): the fall is the action; a step off the hole engages', () => {
    const npcs = realObjects('VictoryRoad3F');
    const at = npcs.findIndex(n => n.data.id === 'cooltrainer_m2');
    npcs[at] = new Npc({ ...npcs[at]!.data, x: 19, y: 15, direction: 'right' });
    const { deps, ow } = warmedUp('VictoryRoad3F', [14, 15], [21, 15], npcs);
    deps.player.setTilePosition(HOLE.x * 2, HOLE.y * 2);
    expect(runMapScript(deps, ow), 'the pass on the hole: the fall, not the trainer').toEqual(FALL_TO_2F);
    expect(ow.engagedNpc).toBeNull();
    deps.player.setTilePosition(21 * 2, 15 * 2);
    expect((runMapScript(deps, ow) as { type?: string } | null)?.type, 'off the hole, in sight: the trainer').toBe(TRAINER_ACTION);
  });

  it('a hole held after a failed load checks no trainer either (scripts/VictoryRoad3F.asm, .hole returns): a trainer in sight waits until the player steps off', () => {
    const npcs = realObjects('VictoryRoad3F');
    const at = npcs.findIndex(n => n.data.id === 'cooltrainer_m2');
    npcs[at] = new Npc({ ...npcs[at]!.data, x: 19, y: 15, direction: 'right' });
    const { deps, ow } = warmedUp('VictoryRoad3F', [14, 15], [21, 15], npcs);
    holdDungeonWarpUntilSteppedOff('VictoryRoad3F', HOLE.x, HOLE.y);
    deps.player.setTilePosition(HOLE.x * 2, HOLE.y * 2);
    expect([runMapScript(deps, ow), ow.engagedNpc], 'held on the hole: no fall and no trainer').toEqual([null, null]);
    deps.player.setTilePosition(21 * 2, 15 * 2);
    expect((runMapScript(deps, ow) as { type?: string } | null)?.type, 'off the hole, in sight: the trainer').toBe(TRAINER_ACTION);
  });

  it.skipIf(!existsSync(REFS))('MOLTRES\'s row is pret\'s: object 6 (MOLTRES, 50), text 6, MoltresTrainerHeader\'s event and the before-battle text, toggle $5B, dex 146', () => {
    const objectLines = asm('data/maps/objects/VictoryRoad2F.asm').filter(line => /^\tobject_event/.test(line));
    const moltres = objectLines.findIndex(line => line.includes('MOLTRES, 50'));
    const scriptLines = asm('scripts/VictoryRoad2F.asm');
    const texts = scriptLines.flatMap(line => line.match(/^\tdw_const \w+,\s*(TEXT_\w+)/)?.[1] ?? []);
    const header = scriptLines.find(line => line.startsWith('\ttrainer EVENT_BEAT_MOLTRES, 0, '))!;
    const [, event, sight, before, end, after] = header.match(/^\ttrainer (\w+), (\d+), (\w+), (\w+), (\w+)$/) ?? [];
    expect(event, 'MoltresTrainerHeader is a trainer header with sight 0').toBe('EVENT_BEAT_MOLTRES');
    expect(sight).toBe('0');
    expect([before, end, after], 'its three texts are the same before-battle text').toEqual(Array(3).fill('VictoryRoad2FMoltresBattleText'));
    const dex = asm('constants/pokedex_constants.asm').find(line => line.includes('const DEX_MOLTRES'))!.match(/; (\d+)/)![1];
    const row = MOLTRES_ROW;
    expect({ mapName: row.mapName, object: row.object, species: row.species, dex: row.dex, level: row.level, event: row.event,
      textId: row.textId, textProgram: row.textProgram, resultScript: row.resultScript }).toEqual({
      mapName: 'VictoryRoad2F', object: moltres + 1, species: 'MOLTRES', dex: Number(dex), level: 50, event,
      textId: texts.indexOf('TEXT_VICTORYROAD2F_MOLTRES') + 1, textProgram: before, resultScript: 2,
    });
    expect(row.toggle, 'the toggle is the 2F row for object 6, and the data says it starts on').toBe(TOGGLE.MOLTRES);
    expect([toggleableObjectIndex('VictoryRoad2F', row.object), row.toggle]).toEqual([TOGGLE.MOLTRES, 0x5b]);
    const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as { states: { map: number; object: number; on: boolean }[] };
    expect(toggles.states[row.toggle]).toEqual({ map: 0xc2, object: row.object, on: true });
  });
});
