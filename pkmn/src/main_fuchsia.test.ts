import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: {
  getItem: () => null, setItem() {}, removeItem() {},
} }));
import { readFileSync } from 'node:fs';
import type { Direction, MapData } from './core';
import { getMapMusic } from './main';
import * as audio from './audio';
import { clearFlag, getNumSafariBalls, getSafariSteps, getStatusFlags1, hasFlag, isStatusFlag1Set,
  restoreFlags, restoreSafariState, restoreStatusFlags1, setFlag } from './events';
import { BAG_ITEM_CAPACITY, getAllItemIds } from './items';
import { getMapPalette } from './renderer/palettes';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem } from './list_state';
import { isObjectHidden } from './overworld/toggleable_objects';
import type { PokedexMenu } from './menus';
import { isSeen, restorePokedex } from './pokedex_state';
import { isNextTileShoreOrWater } from './overworld/field_fishing';
import { isBikeRidingAllowed, getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { canUseEscapeRope } from './overworld/escape_rope';
import { loadWildEncounters, tryWildEncounter } from './battle/encounter';
import { createPokemon } from './battle/data';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import * as input from './input';
import { step } from './test/route7_route8_test_helpers';
import { mapTextCall } from './text/map_text_calls';
import { enablePikachuFollowing } from './pikachu/pikachu_following';

const DATA = 'data/maps';
const saveData = new Map<string, string>();
function installMemoryStorage(): void {
  saveData.clear();
  Object.assign(globalThis, { localStorage: {
    getItem: (key: string) => saveData.get(key) ?? null,
    setItem: (key: string, value: string) => { saveData.set(key, value); },
    removeItem: (key: string) => { saveData.delete(key); }, clear: () => saveData.clear(),
    key: (index: number) => [...saveData.keys()][index] ?? null, get length() { return saveData.size; },
  } });
}
const map = (name: string): MapData => JSON.parse(readFileSync(`${DATA}/${name}.json`, 'utf8')) as MapData;
const pokedexMenu = (host as unknown as { pokedexMenu: PokedexMenu }).pokedexMenu;
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const pulse = () => (frameNow() % 4 === 0 ? ['a' as const] : []);

const DELTA: Record<Direction, readonly [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const SAFARI_MAPS = [
  'SafariZoneGate', 'SafariZoneCenter', 'SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest',
  'SafariZoneCenterRestHouse', 'SafariZoneSecretHouse', 'SafariZoneWestRestHouse',
  'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse', 'FuchsiaCity',
] as const;
type SafariMapName = typeof SAFARI_MAPS[number];
interface SafariWalkMap {
  name: SafariMapName;
  data: MapData;
  width: number;
  height: number;
  walkable: Set<string>;
  blocked: Set<string>;
  warps: Map<string, { index: number; destMap: string; destWarpId: number }[]>;
  lowerTiles: Map<string, number>;
  doors: Set<string>;
}
interface SafariRouteEdge {
  from: string;
  to: string;
  direction: Direction;
  kind: 'step' | 'warp';
  warpIndex?: number;
  cost: number;
}
interface SafariRoute { cost: number; edges: SafariRouteEdge[] }
const coordKey = (x: number, y: number): string => `${x},${y}`;
const routeKey = (name: string, x: number, y: number): string => `${name}|${x},${y}`;

async function buildSafariWalkMaps(): Promise<Map<string, SafariWalkMap>> {
  const out = new Map<string, SafariWalkMap>();
  for (const name of SAFARI_MAPS) {
    await world(name, 0, 0, []);
    const data = host.gameMap.mapData;
    if (!data) throw new Error(`map ${name} did not load`);
    const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
    const walkable = new Set<string>(), blocked = new Set<string>(), lowerTiles = new Map<string, number>(), doors = new Set<string>();
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const key = coordKey(x, y);
      if (host.gameMap.isWalkable(2 * x, 2 * y)) walkable.add(key);
      lowerTiles.set(key, host.gameMap.getTileAt(2 * x, 2 * y + 1));
      if (host.gameMap.isDoorTile(2 * x, 2 * y)) doors.add(key);
    }
    const warps = new Map<string, { index: number; destMap: string; destWarpId: number }[]>();
    for (const npc of data.npcs) blocked.add(coordKey(npc.x, npc.y));
    data.warps.forEach((warp, index) => {
      const key = coordKey(warp.x, warp.y), rows = warps.get(key) ?? [];
      rows.push({ index, destMap: warp.destMap, destWarpId: warp.destWarpId });
      warps.set(key, rows);
    });
    out.set(name, { name, data, width, height, walkable, blocked, warps, lowerTiles, doors });
  }
  return out;
}

function safariRoute(maps: ReadonlyMap<string, SafariWalkMap>, from: readonly [string, number, number],
  to: readonly [string, number, number]): SafariRoute | null {
  const fromKey = routeKey(...from), toKey = routeKey(...to);
  const distances = new Map<string, number>([[fromKey, 0]]);
  const previous = new Map<string, { node: string; edge: SafariRouteEdge }>();
  const heap: { node: string; cost: number }[] = [];
  const push = (entry: { node: string; cost: number }): void => {
    let index = heap.length; heap.push(entry);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (heap[parent]!.cost <= entry.cost) break;
      heap[index] = heap[parent]!; index = parent;
    }
    heap[index] = entry;
  };
  const pop = (): { node: string; cost: number } | undefined => {
    if (!heap.length) return undefined;
    const first = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1, right = left + 1;
        if (left >= heap.length) break;
        const child = right < heap.length && heap[right]!.cost < heap[left]!.cost ? right : left;
        if (heap[child]!.cost >= last.cost) break;
        heap[index] = heap[child]!; index = child;
      }
      heap[index] = last;
    }
    return first;
  };
  push({ node: fromKey, cost: 0 });
  while (heap.length) {
    const current = pop()!;
    if (current.cost !== distances.get(current.node)) continue;
    if (current.node === toKey) break;
    const split = current.node.indexOf('|'), mapName = current.node.slice(0, split);
    const [x, y] = current.node.slice(split + 1).split(',').map(Number) as [number, number];
    const model = maps.get(mapName);
    if (!model) continue;
    const edges: SafariRouteEdge[] = [];
    for (const [direction, [dx, dy]] of Object.entries(DELTA) as [Direction, readonly [number, number]][]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= model.width || ny < 0 || ny >= model.height) continue;
      const nextKey = coordKey(nx, ny), warpRows = model.warps.get(nextKey);
      if (warpRows?.length) {
        for (const warp of warpRows) {
          const dest = maps.get(warp.destMap), landing = dest?.data.warps[warp.destWarpId];
          if (!dest || !landing) continue;
          let arriveX = landing.x, arriveY = landing.y;
          let cost = model.walkable.has(nextKey) ? 1 : 0;
          if (dest.doors.has(coordKey(arriveX, arriveY))) {
            arriveY++; cost++;
          }
          if (arriveY >= dest.height) continue;
          edges.push({ from: current.node, to: routeKey(dest.name, arriveX, arriveY), direction,
            kind: 'warp', warpIndex: warp.index, cost });
        }
        continue;
      }
      if (!model.walkable.has(nextKey) || model.blocked.has(nextKey)) continue;
      const standing = model.lowerTiles.get(coordKey(x, y)) ?? 0xff;
      const front = model.lowerTiles.get(nextKey) ?? 0xff;
      if (landTilePairCollision(model.data.tileset, standing, front)) continue;
      edges.push({ from: current.node, to: routeKey(model.name, nx, ny), direction, kind: 'step', cost: 1 });
    }
    for (const edge of edges) {
      const cost = current.cost + edge.cost;
      if (cost >= (distances.get(edge.to) ?? Number.POSITIVE_INFINITY)) continue;
      distances.set(edge.to, cost); previous.set(edge.to, { node: current.node, edge });
      push({ node: edge.to, cost });
    }
  }
  const cost = distances.get(toKey);
  if (cost === undefined) return null;
  const edges: SafariRouteEdge[] = [];
  for (let cursor = toKey; cursor !== fromKey;) {
    const row = previous.get(cursor);
    if (!row) throw new Error(`Safari route predecessor missing for ${cursor}`);
    edges.push(row.edge); cursor = row.node;
  }
  edges.reverse();
  return { cost, edges };
}

function reachable(start: readonly [number, number]): Set<string> {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[...start]];
  const seen = new Set(host.gameMap.getWarpAt(2 * start[0], 2 * start[1]) ? [] : [key(...start)]);
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (landTilePairCollision(host.gameMap.mapData?.tileset,
        host.gameMap.getTileAt(2 * x, 2 * y + 1), host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); queue.push([nx, ny]);
    }
  }
  return seen;
}

function cityEdgeStarts(side: 'east' | 'west' = 'east'): [number, number][] {
  const width = host.gameMap.width * 2;
  // Both 18-row route connections overlap city rows 8-25; Route 18 is now the west edge.
  const x = side === 'east' ? width - 1 : 0;
  return Array.from({ length: 18 }, (_, index) => [x, index + 8] as [number, number])
    .filter(([x, y]) => host.gameMap.isWalkable(2 * x, 2 * y) && !host.gameMap.getWarpAt(2 * x, 2 * y));
}

function cityReachable(side: 'east' | 'west' = 'east'): Set<string> {
  const out = new Set<string>();
  for (const start of cityEdgeStarts(side)) for (const cell of reachable(start)) out.add(cell);
  return out;
}

function approach(x: number, y: number, cells: ReadonlySet<string>): [number, number, Direction] | null {
  const options: [number, number, Direction][] = [
    [x, y - 1, 'down'], [x, y + 1, 'up'], [x - 1, y, 'right'], [x + 1, y, 'left'],
  ];
  return options.find(([px, py]) => cells.has(`${px},${py}`)) ?? null;
}

function openStartCell(): [number, number] {
  for (let y = 0; y < host.gameMap.height * 2; y++) for (let x = 0; x < host.gameMap.width * 2; x++) {
    if (host.gameMap.isWalkable(x * 2, y * 2) && !host.gameMap.getWarpAt(x * 2, y * 2)) return [x, y];
  }
  throw new Error(`no open Safari square in ${host.gameMap.mapData?.name}`);
}

function fishingFaces(cells: ReadonlySet<string>): [number, number, Direction, number][] {
  const out: [number, number, Direction, number][] = [];
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const [dx, dy] = DELTA[direction];
      const tile = host.gameMap.getTileAt(2 * x + 2 * dx, 2 * y + 2 * dy + 1);
      if (isNextTileShoreOrWater('OVERWORLD', tile)) out.push([x, y, direction, tile]);
    }
  }
  return out;
}

function pressA(): void {
  for (let attempt = 0; attempt < 64; attempt++) {
    // Three-frame spacing shifts a one-frame A pulse across the two pass phases.
    tick(); tick(['a']);
    if (host.textBox.active || getActiveScript()) return;
    tick();
  }
  const facing = host.player.getFacingTile();
  throw new Error(`A did not start text/script at ${at().join(',')} facing=${host.player.direction}/${JSON.stringify(facing)} `
    + `state=${host.state}, active=${JSON.stringify(getActiveScript()?.commands[getActiveScript()!.index])}, `
    + `npcs=${JSON.stringify(host.overworldDeps().npcs.map(npc => [npc.data.id, npc.data.x, npc.data.y, npc.hidden]))}`);
}

function tap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}

function pulseUntil(button: 'a' | 'b' | 'up' | 'down', done: () => boolean, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (done()) return;
    tick(); tick([button]);
    if (done()) return;
    tick();
  }
  throw new Error(`button ${button} did not reach target; state=${host.state}; text=${text()}`);
}

function chooseYesNo(answer: 'yes' | 'no'): void {
  const isChoice = () => getActiveScript()?.commands[getActiveScript()!.index]?.type === 'yesNoChoice';
  const direction = answer === 'yes' ? 'up' : 'down';
  for (let frame = 0; frame < 12 && isChoice(); frame++) {
    tick(); tick([direction]); tick();
  }
  pulseUntil('a', () => !isChoice(), 120);
}

function printedPrograms(spy: ReturnType<typeof vi.spyOn>): string[] {
  return spy.mock.calls.flatMap((args: unknown[]) => {
    const source = args[0];
    return source && typeof source === 'object' && 'program' in source && typeof source.program === 'string'
      ? [source.program] : [];
  });
}

function waitForProgram(spy: ReturnType<typeof vi.spyOn>, program: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (printedPrograms(spy).includes(program)) return;
    tick();
  }
  throw new Error(`${program} did not print; at=${at().join(',')}; state=${host.state}; text=${text()}`);
}

function waitForText(contains: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && text().toLowerCase().includes(contains.toLowerCase())) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else tick();
  }
  throw new Error(`text '${contains}' missing; at=${at().join(',')}; state=${host.state}; text=${text()}`);
}

function waitForPrompt(limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) return;
    tick();
  }
  throw new Error(`text prompt did not appear; state=${host.state}; text=${text()}`);
}

function waitForCommand(type: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    const script = getActiveScript();
    if (script?.commands[script.index]?.type === type) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else tick();
  }
  throw new Error(`script command ${type} did not appear; state=${host.state}; text=${text()}`);
}

function finishText(limit = 4000): void {
  for (let frame = 0; frame < limit && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else tick();
  }
  expect([host.state, host.textBox.active]).toEqual(['overworld', false]);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); restoreStatusFlags1(0);
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'BATTLED_RIVAL_IN_OAKS_LAB']); restorePokedex([], []);
  installMemoryStorage();
});
afterEach(() => { unpinOverworldRandom(); setWalkBikeSurfState(0); host.reset(); vi.restoreAllMocks(); });

it('reaches every live Fuchsia door, returns through the same door, connects both route edges, and fails unextracted doors safely', async () => {
  const doors = [
    ['FuchsiaMart', 5, 14, 'FuchsiaMart', 3, 6, 5, 13],
    ['FuchsiaBillsGrandpasHouse', 11, 28, 'FuchsiaBillsGrandpasHouse', 2, 6, 11, 27],
    ['FuchsiaPokecenter', 19, 28, 'FuchsiaPokecenter', 3, 6, 19, 27],
    ['FuchsiaMeetingRoom', 22, 14, 'FuchsiaMeetingRoom', 4, 6, 22, 13],
    ['FuchsiaGoodRodHouse south', 31, 28, 'FuchsiaGoodRodHouse', 2, 6, 31, 27],
    ['FuchsiaGoodRodHouse north', 31, 23, 'FuchsiaGoodRodHouse', 2, 1, 31, 24],
  ] as const;
  const trace: string[] = [];
  for (const [label, x, y, building, insideX, insideY, backX, backY] of doors) {
    const entryDirection: Direction = label.includes('north') ? 'down' : 'up';
    await world('FuchsiaCity', x, y, []); host.player.direction = entryDirection;
    await step(entryDirection); trace.push(`${label} enter: ${at().join(',')}`);
    expect(host.gameMap.mapData?.name, trace.join('\n')).toBe(building);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([insideX, insideY + (label.includes('north') ? 0 : 1)]);
    const outDirection: Direction = label.includes('north') ? 'up' : 'down';
    await world(building, insideX, insideY, []); host.player.direction = outDirection;
    await step(outDirection); trace.push(`${label} return: ${at().join(',')}`);
    expect(at(), trace.join('\n')).toEqual(['FuchsiaCity', backX, backY + (label.includes('north') ? 0 : 1)]);
  }

  await world('FuchsiaCity', 10, 35, []); await step('down');
  expect(host.gameMap.mapData?.name).toBe('FuchsiaCity');
  await world('FuchsiaCity', 1, cityEdgeStarts('west')[0]![1], []); await step('left');
  await step('left');
  expect(host.gameMap.mapData?.name).toBe('Route18');
  const westLanding = [host.player.mapStepX, host.player.mapStepY] as const;
  await world('Route18', westLanding[0], westLanding[1], []); await step('right');
  expect(host.gameMap.mapData?.name).toBe('FuchsiaCity');
  expect(map('FuchsiaCity').connections.map(row => row.direction)).toEqual(['south', 'west', 'east']);
});

it('walks the Fuchsia and Center doors through the Gate, preserving Pikachu placement', async () => {
  const trace: string[] = [];
  enablePikachuFollowing();
  setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
  await world('FuchsiaCity', 18, 4, [mon()]); host.player.direction = 'up';
  const checkFollower = (mapName: string): void => {
    trace.push(`${mapName}: ${at().join(',')} Pikachu=${host.pikachuFollower.mapStepX},${host.pikachuFollower.mapStepY}`);
    expect(host.pikachuFollower.visible, trace.join('\n')).toBe(true);
    expect(Math.abs(host.pikachuFollower.mapStepX - host.player.mapStepX)
      + Math.abs(host.pikachuFollower.mapStepY - host.player.mapStepY), trace.join('\n')).toBeLessThanOrEqual(1);
  };

  await step('up'); trace.push(`Fuchsia -> Gate: ${at().join(',')}`);
  expect(host.gameMap.mapData?.name, trace.join('\n')).toBe('SafariZoneGate');
  expect(getMapMusic('SafariZoneGate')).toBe('cities2');
  expect(getMapPalette('SafariZoneGate')).toBe('FUCHSIA');
  checkFollower('Gate');

  await world('SafariZoneGate', 4, 4, [mon()]); host.player.direction = 'down';
  await step('down'); trace.push(`Gate -> Fuchsia: ${at().join(',')}`);
  expect(host.gameMap.mapData?.name, trace.join('\n')).toBe('FuchsiaCity');
  checkFollower('Fuchsia return');

  await world('SafariZoneCenter', 15, 24, [mon()]); host.player.direction = 'down';
  await step('down'); trace.push(`Center -> Gate: ${at().join(',')}`);
  expect(host.gameMap.mapData?.name, trace.join('\n')).toBe('SafariZoneGate');
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 0]);
  expect(getMapMusic('SafariZoneCenter')).toBe('safarizone');
  expect(getMapPalette('SafariZoneCenter')).toBe('FUCHSIA');
  checkFollower('Gate return');

});

it('enters and leaves WardensHouse through both warps with the map music, palette, Pikachu and city door step', async () => {
  const trace: string[] = [];
  enablePikachuFollowing();
  await world('FuchsiaCity', 27, 28, [mon()]); host.player.direction = 'up';
  await step('up'); trace.push(`Fuchsia -> WardensHouse: ${at().join(',')}`);
  expect(at(), trace.join('\n')).toEqual(['WardensHouse', 4, 7]);
  expect([getMapMusic('WardensHouse'), getMapPalette('WardensHouse')]).toEqual(['cities2', 'FUCHSIA']);
  expect(host.pikachuFollower.visible).toBe(true);
  expect(Math.abs(host.pikachuFollower.mapStepX - host.player.mapStepX)
    + Math.abs(host.pikachuFollower.mapStepY - host.player.mapStepY)).toBeLessThanOrEqual(1);
  expect(input.joyHeldAtRead()).toBe(0);
  expect(getActiveScript()).toBeNull();

  await world('WardensHouse', 4, 7, [mon()]); host.player.direction = 'down';
  await step('down'); trace.push(`WardensHouse -> Fuchsia: ${at().join(',')}`);
  expect(at(), trace.join('\n')).toEqual(['FuchsiaCity', 27, 28]);
  expect(host.ow.doorExitStep).toBe(false); // the return warp forced the outside step down.
  expect(host.pikachuFollower.visible).toBe(true);
  expect(Math.abs(host.pikachuFollower.mapStepX - host.player.mapStepX)
    + Math.abs(host.pikachuFollower.mapStepY - host.player.mapStepY)).toBeLessThanOrEqual(1);
  expect(input.joyHeldAtRead()).toBe(0);
  expect(getActiveScript()).toBeNull();

  await world('WardensHouse', 5, 7, [mon()]); host.player.direction = 'down';
  await step('down'); trace.push(`WardensHouse second door -> Fuchsia: ${at().join(',')}`);
  expect(at(), trace.join('\n')).toEqual(['FuchsiaCity', 27, 28]);
  expect(host.ow.doorExitStep).toBe(false);
  expect(host.pikachuFollower.visible).toBe(true);
  expect(input.joyHeldAtRead()).toBe(0);
  expect(getActiveScript()).toBeNull();
});

it('loads every Safari map with its cartridge music, Fuchsia palette, and intended tileset', async () => {
  const rows = [
    ['SafariZoneCenter', 'FOREST'], ['SafariZoneEast', 'FOREST'], ['SafariZoneNorth', 'FOREST'],
    ['SafariZoneWest', 'FOREST'], ['SafariZoneCenterRestHouse', 'GATE'], ['SafariZoneSecretHouse', 'LAB'],
    ['SafariZoneWestRestHouse', 'GATE'], ['SafariZoneEastRestHouse', 'GATE'], ['SafariZoneNorthRestHouse', 'GATE'],
  ] as const;
  enablePikachuFollowing();
  for (const [name, tileset] of rows) {
    await world(name, 3, 4, [mon()]);
    expect([host.gameMap.mapData?.tileset, getMapMusic(name), getMapPalette(name)], name)
      .toEqual([tileset, 'safarizone', 'FUCHSIA']);
    expect(host.pikachuFollower.visible, name).toBe(true);
  }
});

it('walks every Safari warp row from both sides and checks its destination landing', async () => {
  enablePikachuFollowing();
  const maps = await buildSafariWalkMaps();
  const trace: string[] = [];
  let tested = 0;
  for (const name of SAFARI_MAPS.filter(mapName => mapName !== 'FuchsiaCity')) {
    const source = maps.get(name)!;
    for (const [index, warp] of source.data.warps.entries()) {
      const destination = maps.get(warp.destMap);
      const landing = destination?.data.warps[warp.destWarpId];
      expect(landing, `${name} warp ${index} -> ${warp.destMap}#${warp.destWarpId}`).toBeDefined();
      if (!destination || !landing) continue;
      const expectedY = landing.y + (destination.doors.has(coordKey(landing.x, landing.y)) ? 1 : 0);
      const adjacentOptions: [number, number, Direction][] = [
        [warp.x, warp.y - 1, 'down'], [warp.x, warp.y + 1, 'up'],
        [warp.x - 1, warp.y, 'right'], [warp.x + 1, warp.y, 'left'],
      ];
      const options = adjacentOptions.filter(([x, y]) => x >= 0 && x < source.width && y >= 0 && y < source.height
        && source.walkable.has(coordKey(x, y)) && !source.warps.has(coordKey(x, y))) as [number, number, Direction][];
      const lastTrace = (): string => trace[trace.length - 1] ?? `${name} warp ${index}`;
      let entered = false;
      for (const [x, y, direction] of options) {
        await world(name, x, y, [mon()]); host.player.direction = direction;
        await step(direction);
        trace.push(`${name}#${index} ${x},${y} ${direction} -> ${at().join(',')}`);
        if (host.gameMap.mapData?.name !== warp.destMap) continue;
        expect([host.player.mapStepX, host.player.mapStepY], lastTrace()).toEqual([landing.x, expectedY]);
        expect([getMapMusic(warp.destMap), getMapPalette(warp.destMap)], lastTrace()).toEqual([
          warp.destMap === 'SafariZoneGate' || warp.destMap === 'FuchsiaCity' ? 'cities2' : 'safarizone', 'FUCHSIA',
        ]);
        expect([host.player.isMoving, getActiveScript(), input.joyIgnore()], lastTrace()).toEqual([false, null, 'none']);
        expect(host.pikachuFollower.visible, lastTrace()).toBe(true);
        entered = true; tested++; break;
      }
      expect(entered, `${name} warp ${index} could not be entered;\n${trace.slice(-4).join('\n')}`).toBe(true);
    }
  }
  expect(tested).toBeGreaterThan(40);
});

it('applies Escape Rope, DIG and Bicycle rules to every Safari tileset and counts bike steps', async () => {
  const rows = [
    ['SafariZoneEast', 'FOREST', true, true], ['SafariZoneNorth', 'FOREST', true, true],
    ['SafariZoneWest', 'FOREST', true, true], ['SafariZoneCenterRestHouse', 'GATE', false, false],
    ['SafariZoneEastRestHouse', 'GATE', false, false], ['SafariZoneNorthRestHouse', 'GATE', false, false],
    ['SafariZoneWestRestHouse', 'GATE', false, false], ['SafariZoneSecretHouse', 'LAB', false, false],
  ] as const;
  for (const [name, tileset, fieldWarpAllowed, bikeAllowed] of rows) {
    await world(name, 3, 4, []);
    expect(host.gameMap.mapData?.tileset, `${name} tileset`).toBe(tileset);
    expect(canUseEscapeRope({ mapName: name, tileset }), `${name} Escape Rope and DIG`).toBe(fieldWarpAllowed);
    expect(isBikeRidingAllowed(name, tileset), `${name} bicycle`).toBe(bikeAllowed);
  }

  await world('SafariZoneCenter', 10, 10, [mon()]);
  const blocked = new Set(map('SafariZoneCenter').npcs.map(npc => coordKey(npc.x, npc.y)));
  let move: [number, number, Direction, number, number] | null = null;
  for (let y = 0; y < host.gameMap.height * 2 && !move; y++) for (let x = 0; x < host.gameMap.width * 2 && !move; x++) {
    if (!host.gameMap.isWalkable(x * 2, y * 2) || host.gameMap.getWarpAt(x * 2, y * 2) || blocked.has(coordKey(x, y))) continue;
    for (const [direction, [dx, dy]] of Object.entries(DELTA) as [Direction, readonly [number, number]][]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= host.gameMap.width * 2 || ny < 0 || ny >= host.gameMap.height * 2) continue;
      if (!host.gameMap.isWalkable(nx * 2, ny * 2) || host.gameMap.getWarpAt(nx * 2, ny * 2) || blocked.has(coordKey(nx, ny))) continue;
      if (landTilePairCollision(host.gameMap.mapData?.tileset,
        host.gameMap.getTileAt(x * 2, y * 2 + 1), host.gameMap.getTileAt(nx * 2, ny * 2 + 1))) continue;
      move = [x, y, direction, nx, ny]; break;
    }
  }
  expect(move, 'find an ordinary legal Forest step').not.toBeNull();
  if (!move) return;
  await world('SafariZoneCenter', move[0], move[1], [mon()]);
  restoreSafariState(100, 5, 0); setFlag('EVENT_IN_SAFARI_ZONE'); setWalkBikeSurfState(1);
  host.player.syncBikeSprite();
  await step(move[2]);
  expect([at(), getSafariSteps(), getWalkBikeSurfState(), host.player.showsBikeSheet],
    `bike step from ${move[0]},${move[1]} via ${move[2]}`).toEqual([['SafariZoneCenter', move[3], move[4]], 99, 1, true]);

  await world('SafariZoneCenter', 17, 18, [mon()]);
  restoreSafariState(100, 5, 0); setFlag('EVENT_IN_SAFARI_ZONE'); host.player.direction = 'down';
  await step('down');
  expect([at(), getSafariSteps(), host.ow.doorExitStep], 'Center house landing matches its GATE door-tile test')
    .toEqual([['SafariZoneCenterRestHouse', 2, 7], 99, false]);

  await world('SafariZoneWest', 3, 4, [mon()]);
  restoreSafariState(100, 5, 0); setFlag('EVENT_IN_SAFARI_ZONE'); host.player.direction = 'up';
  await step('up');
  expect([at(), getSafariSteps(), host.ow.doorExitStep], 'Secret House landing matches its LAB door-tile test')
    .toEqual([['SafariZoneSecretHouse', 2, 7], 99, false]);
});

it('steps out of a Safari house onto the FOREST door, and the forced step down costs a Safari step', async () => {
  // ForestDoorTileIDs is $3a: PlayerStepOutFromDoor walks one simulated step, which SafariZoneCheckSteps also counts.
  for (const [house, area, x, y] of [
    ['SafariZoneCenterRestHouse', 'SafariZoneCenter', 17, 20], ['SafariZoneEastRestHouse', 'SafariZoneEast', 25, 10],
    ['SafariZoneNorthRestHouse', 'SafariZoneNorth', 35, 4], ['SafariZoneWestRestHouse', 'SafariZoneWest', 11, 12],
    ['SafariZoneSecretHouse', 'SafariZoneWest', 3, 4],
  ] as const) {
    await world(house, 3, 6, [mon()]);
    restoreSafariState(100, 5, 0); setFlag('EVENT_IN_SAFARI_ZONE'); host.player.direction = 'down';
    await step('down');
    // One step onto the mat, none for the warp itself, one forced step off the door.
    expect([at(), getSafariSteps(), host.ow.doorExitStep, host.player.isMoving, input.joyIgnore()], house)
      .toEqual([[area, x, y], 98, false, false, 'none']);
  }
});

it('ends the game on the forced step out of a house when the mat took the last Safari step', async () => {
  await world('SafariZoneWestRestHouse', 3, 6, [mon()]);
  restoreSafariState(1, 17, 0); setFlag('EVENT_IN_SAFARI_ZONE'); host.player.direction = 'down';
  const print = vi.spyOn(TextBox.prototype, 'print');
  await step('down');
  // The mat step counts 1 -> 0. SafariZoneCheckSteps then sees 0 at the end of PlayerStepOutFromDoor's step.
  expect([at(), getSafariSteps()]).toEqual([['SafariZoneWest', 11, 12], 0]);
  // No button moves the player: only A closes the boxes.
  for (let frame = 0; frame < 9000 && (host.mapName !== 'SafariZoneGate' || hasFlag('EVENT_IN_SAFARI_ZONE')
    || getActiveScript() || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
    await Promise.resolve();
  }
  expect(printedPrograms(print)).toContain('GameOverText');
  expect([at(), hasFlag('EVENT_IN_SAFARI_ZONE'), getActiveScript(), input.joyIgnore()])
    .toEqual([['SafariZoneGate', 4, 3], false, null, 'none']);
});

it('starts the game-over sequence inside a rest house when its step reaches zero', async () => {
  const house = 'SafariZoneWestRestHouse';
  await world(house, 0, 0, [mon()]);
  const occupied = new Set(map(house).npcs.map(npc => coordKey(npc.x, npc.y)));
  let start: [number, number, Direction] | null = null;
  for (let y = 0; y < host.gameMap.height * 2 && !start; y++) for (let x = 0; x < host.gameMap.width * 2 && !start; x++) {
    if (!host.gameMap.isWalkable(x * 2, y * 2) || host.gameMap.getWarpAt(x * 2, y * 2) || occupied.has(coordKey(x, y))) continue;
    for (const [direction, [dx, dy]] of Object.entries(DELTA) as [Direction, readonly [number, number]][]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= host.gameMap.width * 2 || ny < 0 || ny >= host.gameMap.height * 2) continue;
      if (!host.gameMap.isWalkable(nx * 2, ny * 2) || host.gameMap.getWarpAt(nx * 2, ny * 2) || occupied.has(coordKey(nx, ny))) continue;
      if (landTilePairCollision(host.gameMap.mapData?.tileset,
        host.gameMap.getTileAt(x * 2, y * 2 + 1), host.gameMap.getTileAt(nx * 2, ny * 2 + 1))) continue;
      start = [x, y, direction]; break;
    }
  }
  expect(start, 'find a legal in-house step').not.toBeNull();
  if (!start) return;

  await world(house, start[0], start[1], [mon()]); host.player.direction = start[2];
  restoreSafariState(1, 17, 0); setFlag('EVENT_IN_SAFARI_ZONE');
  const print = vi.spyOn(TextBox.prototype, 'print');
  await step(start[2]);
  expect([host.mapName, getSafariSteps()], 'the completed step is still inside the house').toEqual([house, 0]);
  const opposite: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
  await step(opposite[start[2]]);
  expect([host.mapName, getSafariSteps()], 'the zero-step check starts game over before moving inside the house')
    .toEqual([house, 0]);
  for (let frame = 0; frame < 3000 && !printedPrograms(print).includes('GameOverText'); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
    await Promise.resolve();
  }
  expect(printedPrograms(print)).toContain('GameOverText');
  expect(host.mapName, 'PA and game-over text start before the house warp').toBe(house);

  for (let frame = 0; frame < 6000 && (host.mapName !== 'SafariZoneGate' || hasFlag('EVENT_IN_SAFARI_ZONE')
    || hasFlag('EVENT_SAFARI_GAME_OVER') || getActiveScript() || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
    await Promise.resolve();
  }
  expect([host.mapName, host.player.mapStepX, host.player.mapStepY, hasFlag('EVENT_IN_SAFARI_ZONE'),
    hasFlag('EVENT_SAFARI_GAME_OVER'), getActiveScript(), host.textBox.active])
    .toEqual(['SafariZoneGate', 4, 3, false, false, null, false]);
});

it('starts table-backed Safari grass battles on the three areas and finds no house battles', async () => {
  const grass = { inGrass: true, inWater: false, indoor: false, forest: true, controlled: false,
    movementBlocked: false, onDoorOrWarp: false, outsideMap: false, cooldown: 0, disabled: false } as const;
  const tables = Object.fromEntries(['SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest'].map(name =>
    [name, JSON.parse(readFileSync(`data/wild/${name}.json`, 'utf8')) as { grass: { pokemon: string; level: number }[] }]));
  for (const [index, name] of ['SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest'].entries()) {
    if (index) { host.reset(); resetMainBattleRig(); }
    await world(name, 10, 10, [mon()]);
    await loadWildEncounters(name); pinOverworldRandom(0);
    const wild = tryWildEncounter(grass);
    const slot = tables[name]!.grass[0]!;
    expect(wild, `${name} first grass slot`).not.toBeNull();
    const expected = createPokemon(slot.pokemon, slot.level);
    expect([wild?.species.id, wild?.level]).toEqual([expected?.species.id, slot.level]);
    restoreSafariState(250, 8, 0); setFlag('EVENT_IN_SAFARI_ZONE');
    host.startBattle(wild!);
    for (let frame = 0; frame < 2500 && host.state !== 'battle'; frame++) { tick(); await Promise.resolve(); }
    expect([host.state, host.session?.state.wBattleType, host.session?.state.wNumSafariBalls], name)
      .toEqual(['battle', 2, 8]);
  }

  const fishing = JSON.parse(readFileSync('data/fishing.json', 'utf8')) as { superRod: { mapName: string }[] };
  for (const name of ['SafariZoneCenterRestHouse', 'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse',
    'SafariZoneWestRestHouse', 'SafariZoneSecretHouse']) {
    host.reset(); resetMainBattleRig(); await world(name, 2, 2, []); await loadWildEncounters(name);
    expect(tryWildEncounter({ ...grass, inGrass: false, forest: false, indoor: true }), `${name} grass roll`).toBeNull();
    expect(fishing.superRod.some(row => row.mapName === name), `${name} Super Rod row`).toBe(false);
  }
});

it('measures Safari foot routes, item stands and house doors from Center using the port collision data', async () => {
  const maps = await buildSafariWalkMaps();
  const start = ['SafariZoneCenter', 15, 25] as const;
  const adjacentCost = (name: string, x: number, y: number): number | null => {
    const model = maps.get(name)!;
    const points: [number, number][] = [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]];
    return points.filter(([px, py]) => model.walkable.has(coordKey(px, py)) && !model.warps.has(coordKey(px, py)))
      .map(([px, py]) => safariRoute(maps, start, [name, px, py])?.cost)
      .filter((cost): cost is number => cost !== undefined).reduce<number | null>((best, cost) => best === null ? cost : Math.min(best, cost), null);
  };
  const doorCost = (name: string, warpIndex: number): number | null => {
    const model = maps.get(name)!, warp = model.data.warps[warpIndex];
    if (!warp) throw new Error(`${name} has no warp ${warpIndex}`);
    const base = adjacentCost(name, warp.x, warp.y);
    return base === null ? null : base + (model.walkable.has(coordKey(warp.x, warp.y)) ? 1 : 0);
  };
  const items = [
    ['SafariZoneEast', 3, 20, 13], ['SafariZoneEast', 4, 15, 12],
    ['SafariZoneEast', 2, 3, 7], ['SafariZoneEast', 1, 21, 10],
    ['SafariZoneNorth', 2, 19, 7], ['SafariZoneNorth', 1, 25, 1],
    ['SafariZoneWest', 3, 18, 18], ['SafariZoneWest', 1, 8, 20],
    ['SafariZoneWest', 4, 19, 7], ['SafariZoneWest', 2, 9, 7],
  ] as const;
  const itemCosts = items.map(([name, _object, x, y]) => adjacentCost(name, x, y));
  const measured = {
    centerRest: doorCost('SafariZoneCenter', 8),
    centerEast: [doorCost('SafariZoneCenter', 6), doorCost('SafariZoneCenter', 7)],
    items: itemCosts,
    eastRest: doorCost('SafariZoneEast', 4),
    eastNorth: [doorCost('SafariZoneEast', 1), doorCost('SafariZoneEast', 0)],
    northRest: doorCost('SafariZoneNorth', 8),
    northWest: [doorCost('SafariZoneNorth', 3), doorCost('SafariZoneNorth', 2),
      doorCost('SafariZoneNorth', 1), doorCost('SafariZoneNorth', 0)],
    northCenter: [doorCost('SafariZoneNorth', 5), doorCost('SafariZoneNorth', 4)],
    westRevive: safariRoute(maps, start, ['SafariZoneWest', 7, 5])?.cost ?? null,
    westRest: doorCost('SafariZoneWest', 7),
    secretDoor: doorCost('SafariZoneWest', 6),
    westCenter: [doorCost('SafariZoneWest', 4), doorCost('SafariZoneWest', 5)],
  };
  expect(measured).toEqual({
    centerRest: 8, centerEast: [29, 28],
    items: [61, 81, 86, 97, 189, 207, 200, 220, 268, 278],
    eastRest: 103, eastNorth: [122, 123], northRest: 210,
    northWest: [174, 175, 260, 261], northCenter: [144, 145],
    westRevive: 279, westRest: 239, secretDoor: 287, westCenter: [198, 199],
  });
  expect(adjacentCost('SafariZoneCenter', 14, 10)).toBeNull(); // The Nugget is beyond the foot map.

  for (const name of SAFARI_MAPS.filter(mapName => mapName.startsWith('SafariZone') && mapName !== 'SafariZoneGate')) {
    const model = maps.get(name)!;
    for (const sign of model.data.signs)
      expect(adjacentCost(name, sign.x, sign.y), `${name} sign ${sign.textId}`).not.toBeNull();
    for (const person of model.data.npcs) {
      if (person.item === 'NUGGET' || person.item) continue;
      expect(adjacentCost(name, person.x, person.y), `${name} ${person.id}`).not.toBeNull();
    }
  }
});

it('pays at the Gate, walks to the Secret House, takes HM03, and gets the PA on the return', async () => {
  debugSwitches.noEncounters = true;
  const maps = await buildSafariWalkMaps();
  const start = ['SafariZoneCenter', 15, 25] as const;
  const house = ['SafariZoneSecretHouse', 3, 4] as const;
  const outbound = safariRoute(maps, start, house);
  expect(outbound, 'Center to the Guru standing square').not.toBeNull();
  if (!outbound) return;

  await world('SafariZoneGate', 3, 2, []); host.player.direction = 'right'; host.money = 500;
  waitForText('safari zone'); waitForPrompt(); tap('a');
  waitForCommand('yesNoChoice'); chooseYesNo('yes');
  for (let frame = 0; frame < 6000; frame++) {
    if (host.mapName === 'SafariZoneCenter' && !host.textBox.active && !getActiveScript()) break;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
    await Promise.resolve();
  }
  expect([host.mapName, host.player.mapStepX, host.player.mapStepY, host.money, getSafariSteps(), getNumSafariBalls(),
    hasFlag('EVENT_IN_SAFARI_ZONE'), input.joyIgnore(), getActiveScript()])
    .toEqual(['SafariZoneCenter', 15, 25, 0, 500, 30, true, 'none', null]);

  const warpTrace: string[] = [];
  for (const edge of outbound.edges) {
    const before = getSafariSteps();
    await step(edge.direction);
    const split = edge.to.indexOf('|'), [x, y] = edge.to.slice(split + 1).split(',').map(Number);
    const expected = [edge.to.slice(0, split), x, y];
    expect(at(), `outbound ${edge.kind} ${edge.from} -> ${edge.to}`).toEqual(expected);
    expect(before - getSafariSteps(), `step count for ${edge.kind} ${edge.from} -> ${edge.to}`).toBe(edge.cost);
    expect([host.player.isMoving, host.ow.doorExitStep, input.joyIgnore(), getActiveScript()])
      .toEqual([false, false, 'none', null]);
    if (edge.kind === 'warp') warpTrace.push(`${edge.from} -> ${edge.to}; cost ${edge.cost}`);
  }
  const outboundSpent = 500 - getSafariSteps();
  expect([at(), outboundSpent, outbound.cost]).toEqual([['SafariZoneSecretHouse', 3, 4], 291, 291]); // 287 to the door, 4 inside
  expect(getSafariSteps()).toBeGreaterThan(0);

  const print = vi.spyOn(TextBox.prototype, 'print');
  host.bag.items = []; host.player.direction = 'up'; pressA();
  waitForProgram(print, 'SafariZoneSecretHouseFishingGuruYouHaveWonText');
  waitForText('you have won'); waitForPrompt(); tap('a');
  waitForProgram(print, 'SafariZoneSecretHouseFishingGuruReceivedHM03Text');
  expect([host.bag.getCount('HM03'), hasFlag('GOT_HM03')]).toEqual([1, false]);
  finishText(); expect(hasFlag('GOT_HM03')).toBe(true);

  const back = safariRoute(maps, house, ['SafariZoneGate', 4, 2]);
  expect(back, 'Secret House to Gate').not.toBeNull();
  if (!back) return;
  expect(outboundSpent + back.cost).toBeGreaterThan(500);
  let gameOverReached = false;
  for (const edge of back.edges) {
    if (host.mapName === 'SafariZoneGate') { gameOverReached = true; break; }
    const beforeMap = host.mapName, beforeSteps = getSafariSteps();
    await step(edge.direction);
    if (getSafariSteps() === 0 && getActiveScript()?.commands.some(command => command.type === 'safariZonePA')) {
      gameOverReached = true;
      warpTrace.push(`PA started at ${at().join(',')} before the next return step`);
      break;
    }
    const split = edge.to.indexOf('|'), [x, y] = edge.to.slice(split + 1).split(',').map(Number);
    const expected = [edge.to.slice(0, split), x, y];
    expect(at(), `return ${edge.kind} ${edge.from} -> ${edge.to} via ${edge.direction}; steps=${getSafariSteps()}`)
      .toEqual(expected);
    expect(beforeSteps - getSafariSteps(), `return step count for ${edge.from} -> ${edge.to}`).toBe(edge.cost);
    if (edge.kind === 'warp') warpTrace.push(`${beforeMap} -> ${host.mapName}; steps ${getSafariSteps()}`);
    if (host.mapName === 'SafariZoneGate') { gameOverReached = true; break; }
  }
  for (let frame = 0; frame < 6000 && (host.mapName !== 'SafariZoneGate' || hasFlag('EVENT_IN_SAFARI_ZONE')
    || getActiveScript() || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
    await Promise.resolve();
  }
  expect(gameOverReached, warpTrace.join('\n')).toBe(true);
  expect([host.mapName, host.player.mapStepX, host.player.mapStepY, host.bag.getCount('HM03'),
    hasFlag('EVENT_IN_SAFARI_ZONE'), hasFlag('EVENT_SAFARI_GAME_OVER'), getActiveScript(), host.textBox.active])
    .toEqual(['SafariZoneGate', 4, 3, 1, false, false, null, false]);
  expect([host.player.isMoving, host.ow.doorExitStep, input.joyIgnore()]).toEqual([false, false, 'none']);
});

it('starts a live Center encounter as a Safari battle and passes the field ball count', async () => {
  await world('SafariZoneCenter', 10, 10, [mon()]);
  restoreSafariState(311, 7, 0); setFlag('EVENT_IN_SAFARI_ZONE');
  host.startBattle(mon(19));
  for (let frame = 0; frame < 2500 && host.state !== 'battle'; frame++) { tick(); await Promise.resolve(); }
  expect(host.state).toBe('battle');
  expect([getSafariSteps(), getNumSafariBalls()]).toEqual([311, 7]);
  expect([host.session?.state.wBattleType, host.session?.state.wNumSafariBalls]).toEqual([2, 7]);
});

it('reads the Center signs, picks up the NUGGET, and walks all seven exits to their exact landings', async () => {
  const center = map('SafariZoneCenter');
  expect(center.signs.map(sign => sign.textId)).toEqual([2, 3]);
  expect(center.npcs.find(npc => npc.item === 'NUGGET')).toMatchObject({ x: 14, y: 10, item: 'NUGGET' });
  for (const sign of center.signs) {
    const textId = sign.textId;
    if (textId === undefined || !sign.text) throw new Error(`Center sign at ${sign.x},${sign.y} has no extracted text`);
    const call = mapTextCall('SafariZoneCenter', textId);
    const spot: [number, number, Direction] = [sign.x, sign.y + 1, 'up'];
    expect(call, `Center sign ${textId} text pointer`).toMatchObject({ call: 'text' });
    await world('SafariZoneCenter', spot[0], spot[1], []);
    expect(host.gameMap.isWalkable(spot[0] * 2, spot[1] * 2), `Center sign ${textId} standing square`).toBe(true);
    if (call?.call !== 'text') continue;
    await world('SafariZoneCenter', spot[0], spot[1], []); host.player.direction = spot[2];
    pressA(); waitForText(sign.text.split(/[\n\f]/, 1)[0]!.split(/\s+/).slice(0, 2).join(' ')); finishText();
  }
  const doors: [number, number, Direction, string, number, number][] = [
    [1, 10, 'left', 'SafariZoneWest', 29, 22], [1, 11, 'left', 'SafariZoneWest', 29, 23],
    [14, 1, 'up', 'SafariZoneNorth', 20, 35], [15, 1, 'up', 'SafariZoneNorth', 21, 35],
    [28, 10, 'right', 'SafariZoneEast', 0, 22], [28, 11, 'right', 'SafariZoneEast', 0, 23],
    [17, 18, 'down', 'SafariZoneCenterRestHouse', 2, 7],
  ];
  for (const [x, y, direction, destination, landX, landY] of doors) {
    await world('SafariZoneCenter', x, y, [mon()]); host.player.direction = direction;
    await step(direction);
    expect(at(), `${x},${y} ${direction} -> ${at().join(',')}`).toEqual([destination, landX, landY]);
    expect(getMapMusic(destination)).toBe('safarizone');
    expect(getMapPalette(destination)).toBe('FUCHSIA');
    expect(host.pikachuFollower.visible).toBe(true);
    expect([host.player.isMoving, getActiveScript()]).toEqual([false, null]);
  }

  await world('SafariZoneCenter', 18, 21, []); host.player.direction = 'up';
  pressA(); waitForText('rest house'); finishText();
  await world('SafariZoneCenter', 14, 23, []); host.player.direction = 'up';
  pressA(); waitForText('remaining time'); finishText();
  await world('SafariZoneCenter', 14, 11, []); host.player.direction = 'up';
  pressA(); waitForText('nugget');
  expect(host.bag.getCount('NUGGET')).toBe(1);
  finishText();
});

it('reads all East, North and West signs and every rest-house person through the live text tables', async () => {
  for (const name of ['SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest']) {
    await world(name, 0, 0, []);
    const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
    const cells = new Set<string>();
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (host.gameMap.isWalkable(x * 2, y * 2) && !host.gameMap.getWarpAt(x * 2, y * 2))
        for (const cell of reachable([x, y])) cells.add(cell);
    }
    const area = map(name);
    expect(area.signs.length, `${name} sign count`).toBe(name === 'SafariZoneEast' ? 3 : name === 'SafariZoneNorth' ? 5 : 4);
    for (const sign of area.signs) {
      expect(sign.textId, `${name} sign id`).toBeDefined();
      const textId = sign.textId;
      if (textId === undefined) throw new Error(`${name} sign missing text id`);
      const call = mapTextCall(name, textId);
      expect(call, `${name} sign ${textId}`).toMatchObject({ call: 'text' });
      const spot = approach(sign.x, sign.y, cells);
      expect(spot, `${name} sign ${sign.textId} at ${sign.x},${sign.y}`).not.toBeNull();
      if (!spot || call?.call !== 'text') continue;
      await world(name, spot[0], spot[1], []); host.player.direction = spot[2];
      pressA();
      const expected = area.signs.find(row => row.textId === textId)?.text?.split(/[\n\f]/, 1)[0]?.split(/\s+/).slice(0, 2).join(' ');
      if (!expected) throw new Error(`${name} sign ${textId} has no extracted text for its live display check`);
      waitForText(expected);
      expect(text().length, `${name} sign ${textId} drew dialogue`).toBeGreaterThan(0);
      finishText();
    }
  }

  const houses = ['SafariZoneCenterRestHouse', 'SafariZoneWestRestHouse', 'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse'];
  let people = 0;
  for (const name of houses) {
    await world(name, 0, 0, []);
    const start = openStartCell(), cells = reachable(start);
    for (const person of map(name).npcs) {
      expect(person.item, `${name} ${person.id} is a person`).toBeUndefined();
      expect(person.textId, `${name} ${person.id} text id`).toBeDefined();
      const textId = person.textId;
      if (textId === undefined) throw new Error(`${name} ${person.id} missing text id`);
      const call = mapTextCall(name, textId);
      expect(call, `${name} ${person.id}`).toMatchObject({ call: 'text' });
      const spot = approach(person.x, person.y, cells);
      expect(spot, `${name} ${person.id} at ${person.x},${person.y}`).not.toBeNull();
      if (!spot || call?.call !== 'text') continue;
      await world(name, spot[0], spot[1], []); host.player.direction = spot[2];
      pressA();
      const expected = person.dialogue.split(/[\n\f]/, 1)[0]!.split(/\s+/).slice(0, 2).join(' ');
      waitForText(expected);
      expect(text().length, `${name} ${person.id} drew dialogue`).toBeGreaterThan(0);
      finishText(); people++;
    }
  }
  expect(people).toBe(11); // Two Center, and three each in East, North and West.
});

it('collects the ten Safari balls through the live item script, including a full-bag retry', async () => {
  const balls = [
    ['SafariZoneEast', 1, 'FULL_RESTORE'], ['SafariZoneEast', 2, 'MAX_POTION'],
    ['SafariZoneEast', 3, 'CARBOS'], ['SafariZoneEast', 4, 'TM37'],
    ['SafariZoneNorth', 1, 'PROTEIN'], ['SafariZoneNorth', 2, 'TM40'],
    ['SafariZoneWest', 1, 'MAX_POTION'], ['SafariZoneWest', 2, 'TM32'],
    ['SafariZoneWest', 3, 'MAX_REVIVE'], ['SafariZoneWest', 4, 'GOLD_TEETH'],
  ] as const;
  const print = vi.spyOn(TextBox.prototype, 'print');
  const first = map('SafariZoneEast').npcs.find(npc => npc.objectId === 1)!;
  const firstId = first.objectId;
  if (firstId === undefined) throw new Error('SafariZoneEast item 1 has no object id');
  const firstSpot: [number, number, Direction] = [first.x, first.y + 1, 'up'];
  await world('SafariZoneEast', firstSpot[0], firstSpot[1], []); host.player.direction = firstSpot[2];
  host.bag.items = getAllItemIds().filter(id => id !== 'FULL_RESTORE').slice(0, BAG_ITEM_CAPACITY).map(id => ({ id, count: 1 }));
  expect(isObjectHidden('SafariZoneEast', firstId)).toBe(false);
  pressA(); waitForText('room for items'); finishText();
  expect(isObjectHidden('SafariZoneEast', firstId)).toBe(false);

  host.bag.items = [];
  for (const [name, objectId, item] of balls) {
    const npc = map(name).npcs.find(candidate => candidate.objectId === objectId)!;
    const spot: [number, number, Direction] = [npc.x, npc.y + 1, 'up'];
    await world(name, spot[0], spot[1], []); host.player.direction = spot[2]; print.mockClear();
    pressA(); waitForProgram(print, 'FoundItemText'); finishText();
    expect(host.bag.getCount(item), `${name} object ${objectId} gives ${item}`).toBeGreaterThan(0);
    expect(isObjectHidden(name, objectId), `${name} object ${objectId} hides only after receipt`).toBe(true);
  }
  expect(balls.map(([, , item]) => [item, host.bag.getCount(item)])).toEqual([
    ['FULL_RESTORE', 1], ['MAX_POTION', 2], ['CARBOS', 1], ['TM37', 1], ['PROTEIN', 1],
    ['TM40', 1], ['MAX_POTION', 2], ['TM32', 1], ['MAX_REVIVE', 1], ['GOLD_TEETH', 1],
  ]);
  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
  expect(host.mapName).toBe('SafariZoneWest');
  for (const [name, objectId] of balls.map(([mapName, id]) => [mapName, id] as const))
    expect(isObjectHidden(name, objectId), `${name} object ${objectId} remains gone after Continue`).toBe(true);
  expect([host.bag.getCount('FULL_RESTORE'), host.bag.getCount('MAX_POTION'), host.bag.getCount('CARBOS'),
    host.bag.getCount('TM37'), host.bag.getCount('PROTEIN'), host.bag.getCount('TM40'), host.bag.getCount('TM32'),
    host.bag.getCount('MAX_REVIVE'), host.bag.getCount('GOLD_TEETH')]).toEqual([1, 2, 1, 1, 1, 1, 1, 1, 1]);
});

it('finds and takes West’s hidden REVIVE, then preserves it with the safari save', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  clearFlag('HIDDEN_ITEM_SAFARI_ZONE_WEST_REVIVE');
  restoreSafariState(321, 9, 0); setFlag('EVENT_IN_SAFARI_ZONE');
  await world('SafariZoneWest', 10, 9, []);
  expect(host.gameMap.mapData?.hiddenEvents).toContainEqual({
    x: 6, y: 5, item: 'REVIVE', flag: 'HIDDEN_ITEM_SAFARI_ZONE_WEST_REVIVE',
  });
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  const sound = vi.spyOn(audio, 'playSFX');
  host.bag.items = [{ id: 'ITEMFINDER', count: 1 }];
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 16; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 3; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 1200 && sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase').length < 8; frame++) tick();
  expect(sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase').map(([name]) => name))
    .toEqual(['healing_machine', 'purchase', 'healing_machine', 'purchase', 'healing_machine', 'purchase', 'healing_machine', 'purchase']);
  waitForText('itemfinder indicates'); finishText();
  expect(host.bag.items).toEqual([{ id: 'ITEMFINDER', count: 1 }]);

  await world('SafariZoneWest', 7, 5, []); host.player.direction = 'left'; print.mockClear();
  pressA(); waitForProgram(print, 'FoundHiddenItemText'); finishText();
  expect([host.bag.getCount('REVIVE'), hasFlag('HIDDEN_ITEM_SAFARI_ZONE_WEST_REVIVE')]).toEqual([1, true]);
  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
  expect([host.mapName, host.bag.getCount('REVIVE'), getSafariSteps(), getNumSafariBalls(), hasFlag('EVENT_IN_SAFARI_ZONE'),
    hasFlag('HIDDEN_ITEM_SAFARI_ZONE_WEST_REVIVE')]).toEqual(['SafariZoneWest', 1, 321, 9, true, true]);
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0); print.mockClear(); sound.mockClear();
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 16; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 3; frame++) tick();
  tap('a');
  waitForText("isn't responding"); finishText();
  expect(sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase')).toHaveLength(0);
  expect(host.bag.getCount('ITEMFINDER')).toBe(1);
});

it('gives HM03 in the Secret House only after receipt, retries a full bag, and saves the repeat flag', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  clearFlag('GOT_HM03');
  restoreSafariState(201, 17, 0); setFlag('EVENT_IN_SAFARI_ZONE');
  const talk = async (): Promise<void> => {
    await world('SafariZoneSecretHouse', 3, 4, []); host.player.direction = 'up'; print.mockClear();
    pressA();
  };

  host.bag.items = getAllItemIds().slice(0, BAG_ITEM_CAPACITY).map(id => ({ id, count: 1 }));
  await talk(); waitForProgram(print, 'SafariZoneSecretHouseFishingGuruYouHaveWonText');
  expect(hasFlag('GOT_HM03')).toBe(false);
  waitForText('room for this fabulous prize'); finishText();
  expect([hasFlag('GOT_HM03'), host.bag.getCount('HM03')]).toEqual([false, 0]);

  await talk(); waitForProgram(print, 'SafariZoneSecretHouseFishingGuruYouHaveWonText');
  expect(hasFlag('GOT_HM03')).toBe(false);
  waitForText('room for this fabulous prize'); finishText();
  expect([hasFlag('GOT_HM03'), host.bag.getCount('HM03')]).toEqual([false, 0]);

  host.bag.items = [];
  await talk(); waitForProgram(print, 'SafariZoneSecretHouseFishingGuruYouHaveWonText');
  waitForText('you have won'); waitForPrompt(); tap('a');
  waitForProgram(print, 'SafariZoneSecretHouseFishingGuruReceivedHM03Text');
  expect([host.bag.getCount('HM03'), hasFlag('GOT_HM03')]).toEqual([1, false]);
  waitForText('received hm03!'); // wStringBuffer holds the machine's name, not the move's
  finishText();
  expect(hasFlag('GOT_HM03')).toBe(true);
  expect(printedPrograms(print), 'the first gift never shows the explanation')
    .not.toContain('SafariZoneSecretHouseFishingGuruHM03ExplanationText');

  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
  expect([host.mapName, host.bag.getCount('HM03'), hasFlag('GOT_HM03'), getSafariSteps(), getNumSafariBalls()])
    .toEqual(['SafariZoneSecretHouse', 1, true, 201, 17]);
  await talk(); waitForProgram(print, 'SafariZoneSecretHouseFishingGuruHM03ExplanationText'); finishText();
  expect(host.bag.getCount('HM03')).toBe(1);
});

it('calculates Fuchsia foot and CUT reachability and proves no fishing bank is reachable', async () => {
  await world('FuchsiaCity', 39, 12, []);
  const starts = cityEdgeStarts();
  const westStarts = cityEdgeStarts('west');
  expect(starts.length).toBeGreaterThan(0);
  expect(westStarts.length).toBeGreaterThan(0);
  const foot = cityReachable();
  const westFoot = cityReachable('west');
  const cut = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as { swaps: { from: number; to: number }[] };
  const replacements = new Map(cut.swaps.map(row => [row.from, row.to]));
  let cuttable = 0;
  let withCut: Set<string> = new Set();
  let westWithCut: Set<string> = new Set();
  let cutFishing: [number, number, Direction, number][] = [];
  try {
    for (let y = 0; y < host.gameMap.height; y++) for (let x = 0; x < host.gameMap.width; x++) {
      const replacement = replacements.get(host.gameMap.getBlock(x, y));
      if (replacement === undefined) continue;
      host.gameMap.replaceBlock(x, y, replacement); cuttable++;
    }
    withCut = cityReachable();
    westWithCut = cityReachable('west');
    cutFishing = fishingFaces(withCut);
    expect(foot.size).toBeGreaterThan(0);
    expect(withCut.size).toBeGreaterThanOrEqual(foot.size);
    expect([foot.size, withCut.size, cuttable]).toEqual([587, 603, 19]);
  } finally { host.gameMap.clearReplacedBlocks(); }

  const signs = map('FuchsiaCity').signs;
  expect(approach(signs[0]!.x, signs[0]!.y, foot), 'city sign 11 at (15,23) is not on the foot set').toBeNull();
  expect(approach(signs[0]!.x, signs[0]!.y, withCut), 'city sign 11 stays inaccessible after CUT').toBeNull();
  for (const sign of signs.slice(1))
    expect(approach(sign.x, sign.y, foot), `sign ${sign.textId} at ${sign.x},${sign.y}`).not.toBeNull();
  const people = map('FuchsiaCity').npcs;
  for (const person of people.filter(person => person.textId !== undefined && person.textId <= 4))
    expect(approach(person.x, person.y, foot), `${person.id} at ${person.x},${person.y}`).not.toBeNull();
  for (const person of people.filter(person => person.textId !== undefined && person.textId >= 5)) {
    if (person.textId === undefined) continue;
    expect(approach(person.x, person.y, foot), `${person.id} display object has no foot approach`).toBeNull();
    expect(approach(person.x, person.y, withCut), `${person.id} display object has no foot plus CUT approach`).toBeNull();
    expect(mapTextCall('FuchsiaCity', person.textId), `${person.id} shares the extracted display text pointer`)
      .toEqual({ call: 'text', program: 'FuchsiaCityPokemonText' });
  }

  const footFishing = fishingFaces(foot);
  expect(footFishing, 'Fuchsia has no foot reachable shore or water facing square from its sole Route 15 connection').toEqual([]);
  expect(cutFishing, 'Fuchsia has no shore or water facing square with foot plus CUT access').toEqual([]);
  expect(westFoot.size).toBeGreaterThan(0);
  expect(westFoot).toEqual(foot);
  expect(fishingFaces(westFoot), 'Fuchsia has no foot-reachable shore or water facing square from Route 18').toEqual([]);
  expect(westWithCut).toEqual(withCut);
  const allFootEdges = new Set([...foot, ...westFoot]);
  const allCutEdges = new Set([...withCut, ...westWithCut]);
  expect(fishingFaces(allFootEdges), 'neither Fuchsia edge has a foot-reachable shore or water facing square').toEqual([]);
  expect(fishingFaces(allCutEdges), 'neither Fuchsia edge has a foot plus CUT reachable shore or water facing square').toEqual([]);
});

it('reads every foot-reachable city sign and all people and display objects through live text IDs', async () => {
  await world('FuchsiaCity', 39, 12, []);
  const cells = cityReachable();
  const ordinarySigns = new Map<number, string>([
    [12, 'passion pink'], [13, 'safari game'], [14, 'mart'], [15, 'center'],
    [16, 'warden'], [17, 'safari zone'], [18, 'koga'],
  ]);
  for (const sign of map('FuchsiaCity').signs.slice(1, 8)) {
    if (sign.textId === undefined) throw new Error('Fuchsia City sign missing text id');
    const spot = approach(sign.x, sign.y, cells);
    expect(spot, `reachable sign ${sign.textId}`).not.toBeNull();
    if (!spot) continue;
    await world('FuchsiaCity', spot[0], spot[1], []); host.player.direction = spot[2];
    pressA();
    const expected = ordinarySigns.get(sign.textId);
    if (!expected) throw new Error(`missing expected Fuchsia sign text for ${sign.textId}`);
    waitForText(expected);
    finishText();
  }

  const spoken: [string, number, number][] = [];
  for (const person of map('FuchsiaCity').npcs.filter(person => person.textId !== undefined && person.textId <= 4)) {
    const spot = approach(person.x, person.y, cells);
    expect(spot, `${person.id} at ${person.x},${person.y}`).not.toBeNull();
    if (!spot) continue;
    await world('FuchsiaCity', spot[0], spot[1], []); host.player.direction = spot[2];
    pressA();
    const expected = person.dialogue.split(/[\n\f]/, 1)[0]!.split(/\s+/).slice(0, 2).join(' ');
    waitForText(expected);
    spoken.push([person.id, spot[0], spot[1]]);
    finishText();
  }
  expect(spoken).toHaveLength(4);
  expect(spoken).toEqual([
    ['youngster1', 10, 13], ['gambler', 28, 18], ['fisher', 30, 15], ['youngster2', 24, 9],
  ]);
});

it('renders every Pokédex sign page, returns to the map without a second outer wait, and sets seen only after closing', async () => {
  await world('FuchsiaCity', 39, 12, []);
  const cells = cityReachable();
  const print = vi.spyOn(TextBox.prototype, 'print');
  const rows = map('FuchsiaCity').signs.filter(sign => sign.textId !== undefined && sign.textId >= 19 && sign.textId <= 23);
  const entries = [
    [19, 113, 'chansey'], [20, 100, 'voltorb'], [21, 115, 'kangaskhan'], [22, 79, 'slowpoke'], [23, 131, 'lapras'],
  ] as const;
  for (const [textId, nationalDex, heading] of entries) {
    const sign = rows.find(row => row.textId === textId)!;
    const spot = approach(sign.x, sign.y, cells);
    expect(spot, `${heading} sign approach`).not.toBeNull();
    if (!spot) continue;
    restorePokedex([], []);
    await world('FuchsiaCity', spot[0], spot[1], []); host.player.direction = spot[2];
    const renderMap = (): Uint8ClampedArray => {
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      host.drawUiLayer();
      return output.pixels.slice();
    };
    const mapPixels = renderMap();
    const show = vi.spyOn(pokedexMenu, 'showData');
    show.mockClear();
    print.mockClear(); pressA(); waitForProgram(print, `FuchsiaCity${heading[0]!.toUpperCase()}${heading.slice(1)}SignText.Text`);
    waitForText(`name: ${heading}`); waitForPrompt();
    expect(isSeen(nationalDex), `${heading} is not seen before its page`).toBe(false);
    expect(isSeen(nationalDex), `${heading} remains unseen before its description page`).toBe(false);
    for (let frame = 0; frame < 2000 && !show.mock.calls.length; frame++) {
      if (host.textBox.active && host.textBox.isWaitingForInput) { tick(); tick(['a']); }
      else tick();
      await Promise.resolve();
    }
    expect(show, `page state=${host.state}; active=${JSON.stringify(getActiveScript()?.commands[getActiveScript()!.index])}; text=${text()}`)
      .toHaveBeenCalledWith(nationalDex, expect.objectContaining({ owned: false }));
    expect(host.state).toBe('field_pokedex');
    expect(host.textBox.active).toBe(true);
    expect(host.textBox.saveScreen().border).toBe(false);
    pokedexMenu.render();
    const pagePixels = output.pixels.slice();
    expect(pagePixels).not.toEqual(mapPixels);
    expect(pagePixels.some((value, index) => index % 4 !== 3 && value !== 0)).toBe(true);
    expect(isSeen(nationalDex), `${heading} becomes seen only after the data page is closed`).toBe(false);
    pulseUntil('b', () => host.state === 'overworld');
    expect([host.state, host.textBox.active]).toEqual(['overworld', false]);
    expect(isSeen(nationalDex)).toBe(true);
    expect(renderMap()).not.toEqual(pagePixels);
    // DisplayPokedex sets wDoNotWaitForButtonPressAfterDisplayingText; the script closes without another A/B.
    for (let frame = 0; frame < 20 && getActiveScript(); frame++) tick();
    expect(getActiveScript()).toBeNull();
    show.mockRestore();
  }
});

it('keeps the fossil sign swap live: neither, DOME→OMANYTE, and HELIX→KABUTO', async () => {
  const sign = map('FuchsiaCity').signs.find(row => row.textId === 24)!;
  await world('FuchsiaCity', 39, 12, []);
  const spot = approach(sign.x, sign.y, cityReachable());
  expect(spot).not.toBeNull();
  if (!spot) return;
  const print = vi.spyOn(TextBox.prototype, 'print');
  const read = async (flag: 'none' | 'dome' | 'helix', program: string, nationalDex?: number): Promise<void> => {
    clearFlag('GOT_DOME_FOSSIL'); clearFlag('GOT_HELIX_FOSSIL'); restorePokedex([], []);
    if (flag === 'dome') setFlag('GOT_DOME_FOSSIL');
    if (flag === 'helix') setFlag('GOT_HELIX_FOSSIL');
    expect([hasFlag('GOT_DOME_FOSSIL'), hasFlag('GOT_HELIX_FOSSIL')]).toEqual([flag === 'dome', flag === 'helix']);
    await world('FuchsiaCity', spot[0], spot[1], []); host.player.direction = spot[2];
    const show = vi.spyOn(pokedexMenu, 'showData');
    show.mockClear();
    print.mockClear(); pressA(); waitForProgram(print, program); waitForPrompt();
    if (nationalDex === undefined) {
      expect(host.state).not.toBe('field_pokedex');
      expect(isSeen(138) || isSeen(140)).toBe(false);
      finishText(); return;
    }
    for (let frame = 0; frame < 1500 && !show.mock.calls.length; frame++) {
      if (host.textBox.active && host.textBox.isWaitingForInput) { tick(); tick(['a']); }
      else tick();
      await Promise.resolve();
    }
    expect(show).toHaveBeenCalledWith(nationalDex, expect.objectContaining({ owned: false }));
    expect(host.state).toBe('field_pokedex'); expect(isSeen(nationalDex)).toBe(false);
    pulseUntil('b', () => host.state === 'overworld');
    for (let frame = 0; frame < 30 && getActiveScript(); frame++) tick();
    expect(isSeen(nationalDex)).toBe(true); expect(host.textBox.active).toBe(false);
  };
  await read('none', 'FuchsiaCityFossilSignText.UndeterminedText');
  await read('dome', 'FuchsiaCityFossilSignText.OmanyteText', 138);
  await read('helix', 'FuchsiaCityFossilSignText.KabutoText', 140);
});

it('uses Fuchsia and Safari music and palette entries through live map loads', async () => {
  const rows = [
    ['FuchsiaCity', 39, 12, 'cities2'], ['FuchsiaMart', 3, 6, 'pokecenter'],
    ['FuchsiaBillsGrandpasHouse', 3, 6, 'cities2'], ['FuchsiaPokecenter', 3, 6, 'pokecenter'],
    ['FuchsiaMeetingRoom', 4, 6, 'cities2'], ['FuchsiaGoodRodHouse', 2, 6, 'cities2'],
    ['SafariZoneGate', 4, 4, 'cities2'], ['SafariZoneCenter', 15, 24, 'safarizone'],
  ] as const;
  for (const [name, x, y, track] of rows) {
    await world(name, x, y, []);
    expect(getMapMusic(name)).toBe(track);
    expect(getMapPalette(name)).toBe('FUCHSIA');
  }
});

it('buys one of the six Fuchsia Mart items through the live clerk and shared Mart', async () => {
  await world('FuchsiaMart', 3, 6, []);
  const clerk = map('FuchsiaMart').npcs.find(npc => npc.id === 'clerk')!;
  const cells = reachable([3, 6]);
  const spot: [number, number, Direction] | null = cells.has('2,5') && host.gameMap.isCounterTile(2, 10)
    ? [2, 5, 'left'] : approach(clerk.x, clerk.y, cells);
  expect(spot, 'clerk has a reachable counter approach').not.toBeNull();
  if (!spot) return;
  host.money = 3000;
  const print = vi.spyOn(TextBox.prototype, 'print');
  await world('FuchsiaMart', spot[0], spot[1], []); host.player.direction = spot[2]; pressA();
  waitForCommand('pokemart');
  pulseUntil('a', () => printedPrograms(print).includes('PokemartBuyingGreetingText'));
  for (let frame = 0; frame < 80 && !host.textBox.isComplete; frame++) tick();
  pulseUntil('a', () => printedPrograms(print).includes('PokemartTellBuyPriceText'));
  pulseUntil('a', () => host.bag.getCount('ULTRA_BALL') === 1);
  waitForProgram(print, 'PokemartBoughtItemText');
  expect(host.bag.getCount('ULTRA_BALL')).toBe(1);
  expect(host.money).toBeLessThan(3000);
  expect(map('FuchsiaMart').npcs[0]?.shopItems).toEqual([
    'ULTRA_BALL', 'GREAT_BALL', 'HYPER_POTION', 'REVIVE', 'FULL_HEAL', 'SUPER_REPEL',
  ]);
});

it('heals once, records the Pokécenter blackout door, and runs the existing PC and left-facing bench event', async () => {
  const live = host as typeof host & { lastBlackoutWarp: { destMap: string; destWarpId: number } };
  const party = mon(); party.currentHp = 1;
  await world('FuchsiaPokecenter', 3, 2, [party]); host.player.direction = 'up'; pressA();
  waitForText('heal');
  waitForCommand('yesNoChoice');
  chooseYesNo('yes');
  for (let frame = 0; frame < 7000 && party.currentHp !== party.maxHp; frame++) { tick(pulse()); await Promise.resolve(); }
  expect(party.currentHp, JSON.stringify({ state: host.state, text: text(), command: getActiveScript()?.commands[getActiveScript()!.index], blackout: live.lastBlackoutWarp }))
    .toBe(party.maxHp);
  expect(hasFlag('USED_POKECENTER')).toBe(true);
  expect(live.lastBlackoutWarp).toEqual({ destMap: 'FuchsiaCity', destWarpId: 2 });
  finishText();

  await world('FuchsiaPokecenter', 1, 4, []); host.player.direction = 'left'; pressA();
  waitForText('safari zone'); finishText();

  await world('FuchsiaPokecenter', 4, 2, []); host.player.direction = 'up'; pressA();
  waitForText('chansey');
  expect(getActiveScript()?.commands).toContainEqual({ type: 'playCry', species: 0x28 });
  finishText();

  await world('FuchsiaPokecenter', 13, 4, []); host.player.direction = 'up'; pressA();
  waitForCommand('pc');
  expect(getActiveScript()?.commands[getActiveScript()!.index]?.type).toBe('pc');
  pulseUntil('b', () => getActiveScript()?.commands[getActiveScript()!.index]?.type !== 'pc');
  for (let frame = 0; frame < 2000 && getActiveScript(); frame++) { tick(); await Promise.resolve(); }
  expect(getActiveScript()).toBeNull();
});

it('reads Bill’s grandpa and the three Meeting Room workers, and all city display objects share one text program', async () => {
  const rows = [
    ['FuchsiaBillsGrandpasHouse', 'bills_grandpa', 'you\'ve met', [6, 2] as const],
    ['FuchsiaMeetingRoom', 'safari_zone_worker1', 'slowpoke', [3, 1] as const],
    ['FuchsiaMeetingRoom', 'safari_zone_worker2', 'fossils', [0, 3] as const],
    ['FuchsiaMeetingRoom', 'safari_zone_worker3', 'speech problem', [9, 1] as const],
  ] as const;
  for (const [name, id, phrase, position] of rows) {
    const direction: Direction = id === 'safari_zone_worker2' ? 'up' : 'right';
    await world(name, position[0], position[1], []); host.player.direction = direction;
    pressA(); waitForText(phrase); finishText();
  }

  for (const npc of map('FuchsiaCity').npcs.filter(person => person.textId !== undefined && person.textId >= 5)) {
    if (npc.textId === undefined) continue;
    expect(mapTextCall('FuchsiaCity', npc.textId), `${npc.id} uses the shared display text`)
      .toEqual({ call: 'text', program: 'FuchsiaCityPokemonText' });
  }
});

it('takes the GOOD ROD through NO, YES and sound, full bag, saved status bit, and repeat advice', async () => {
  const talk = async (): Promise<void> => {
    await world('FuchsiaGoodRodHouse', 4, 3, []); host.player.direction = 'right'; pressA();
    waitForCommand('yesNoChoice');
  };
  await talk(); chooseYesNo('no'); waitForText('disappointing');
  expect([host.bag.getCount('GOOD_ROD'), getStatusFlags1()]).toEqual([0, 0]); finishText();

  host.bag.items = [];
  const sfx = vi.spyOn(audio, 'playSFX');
  await talk(); chooseYesNo('yes');
  for (let frame = 0; frame < 2000 && !isStatusFlag1Set(4); frame++) tick(pulse());
  waitForText('good rod');
  expect([host.bag.getCount('GOOD_ROD'), getStatusFlags1()]).toEqual([1, 1 << 4]);
  for (let frame = 0; frame < 600 && !sfx.mock.calls.some(([name]) => name === 'get_item1'); frame++) tick();
  expect(sfx.mock.calls.map(([name]) => name)).toContain('get_item1');
  finishText();

  const previous = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
  try { host.writeSave(); restoreStatusFlags1(0); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
  expect([isStatusFlag1Set(4), host.bag.getCount('GOOD_ROD')]).toEqual([true, 1]);

  const print = vi.spyOn(TextBox.prototype, 'print');
  await world('FuchsiaGoodRodHouse', 4, 3, []); host.player.direction = 'right'; print.mockClear(); pressA();
  waitForProgram(print, 'FuchsiaGoodRodHouseFishingGuruText.HowAreTheFishText');
  expect(getActiveScript()?.commands.some(command => command.type === 'yesNoChoice')).toBe(false);
  finishText();

  restoreStatusFlags1(0); host.bag.items = [];
  for (const id of getAllItemIds().filter(item => item !== 'GOOD_ROD')) if (!host.bag.add(id)) break;
  expect(host.bag.items).toHaveLength(20);
  await talk(); chooseYesNo('yes'); waitForText('no room');
  expect([host.bag.getCount('GOOD_ROD'), isStatusFlag1Set(4)]).toEqual([0, false]);
});

it('records that Fuchsia fishing data exists but no shore is reachable from Route 15 on foot', async () => {
  await world('FuchsiaCity', 39, 12, [mon()]);
  const faces: [number, number, Direction][] = [];
  for (const cell of cityReachable()) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const [dx, dy] = DELTA[direction];
      if (isNextTileShoreOrWater('OVERWORLD', host.gameMap.getTileAt(2 * x + 2 * dx, 2 * y + 2 * dy + 1)))
        faces.push([x, y, direction]);
    }
  }
  const fishing = JSON.parse(readFileSync('data/fishing.json', 'utf8')) as {
    superRod: { mapName: string; slots: { pokemon: string; level: number }[] }[];
  };
  expect(fishing.superRod.find(row => row.mapName === 'FuchsiaCity')?.slots).toHaveLength(4);
  expect(faces, 'all Fuchsia water has no reachable approach square with the foot and CUT sets').toEqual([]);
});

it('reads every other reachable Mart, Bill house and Pokecenter person from a legal standing square', async () => {
  const rows = [
    ['FuchsiaMart', 'middle_aged_man', 'safari zone flag', [3, 6] as const],
    ['FuchsiaMart', 'cooltrainer_f', 'x speed', [3, 6] as const],
    ['FuchsiaBillsGrandpasHouse', 'middle_aged_woman', 'warden is old', [2, 6] as const],
    ['FuchsiaBillsGrandpasHouse', 'youngster', 'bill files', [2, 6] as const],
    ['FuchsiaPokecenter', 'rocker', 'can\'t win', [3, 6] as const],
    ['FuchsiaPokecenter', 'cooltrainer_f', 'narrow trail', [3, 6] as const],
  ] as const;
  const spoken: [string, number, number, Direction][] = [];
  for (const [name, id, phrase, start] of rows) {
    await world(name, start[0], start[1], []);
    if (name === 'FuchsiaPokecenter') {
      const receptionist = map(name).npcs.find(person => person.id === 'link_receptionist')!;
      expect(approach(receptionist.x, receptionist.y, reachable(start)), 'cable receptionist standing square')
        .toEqual([11, 1, 'down']);
    }
    const npc = map(name).npcs.find(person => person.id === id)!;
    const spot = approach(npc.x, npc.y, reachable(start));
    expect(spot, `${name}:${id} has an approach in the reachable set`).not.toBeNull();
    if (!spot) continue;
    await world(name, spot[0], spot[1], []); host.player.direction = spot[2]; pressA();
    waitForText(phrase); spoken.push([id, spot[0], spot[1], spot[2]]); finishText();
  }
  expect(spoken).toEqual([
    ['middle_aged_man', 3, 2, 'right'], ['cooltrainer_f', 6, 6, 'up'],
    ['middle_aged_woman', 2, 2, 'down'], ['youngster', 5, 4, 'down'],
    ['rocker', 4, 4, 'up'], ['cooltrainer_f', 6, 4, 'down'],
  ]);
});
