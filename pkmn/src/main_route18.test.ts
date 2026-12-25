import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { readFileSync } from 'node:fs';
import * as audio from './audio';
import * as input from './input';
import { getMapMusic } from './main';
import { getMapPalette } from './renderer/palettes';
import { getMapScript } from './events';
import { getActiveScript } from './script/script_controller';
import { loadInGameTrades, restoreCompletedTradeFlags } from './in_game_trades';
import { clearAlwaysOnBike, getWalkBikeSurfState, isAlwaysOnBike, setAlwaysOnBike, setWalkBikeSurfState } from './overworld/bicycle';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, frameNow, until, world, debugSwitches } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';

type Step = 'up' | 'down' | 'left' | 'right';
const live = host as typeof host & { defeatedTrainers: Set<string> };
const pulse = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const boxText = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const delta: Record<Step, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
let savedFetch: typeof fetch;

function printedPrograms(): { programs: string[] } {
  const programs: string[] = [];
  const show = host.textBox.show.bind(host.textBox);
  vi.spyOn(host.textBox, 'show').mockImplementation((text, options) => {
    if (options?.program) programs.push(options.program);
    return show(text, options);
  });
  const print = host.textBox.print.bind(host.textBox);
  vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) programs.push(source.program);
    return print(source, options);
  });
  return { programs };
}

function pressUntilRead(button: 'a' | 'b'): void {
  for (let attempt = 0; attempt < 16; attempt++) {
    tick(); tick([button]);
    const read = input.isPassPressed(button);
    tick();
    if (read) return;
  }
  throw new Error(`${button} did not reach an overworld joypad read at ${at().join(',')}`);
}

function waitForProgram(programs: readonly string[], program: string, limit = 2000): void {
  for (let frame = 0; frame < limit && !programs.includes(program); frame++) tick();
  expect(programs, `text program ${program}; text=${boxText()}; state=${host.state}`).toContain(program);
}

function tap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}

function closeText(limit = 4000): void {
  for (let frame = 0; frame < limit && (host.state !== 'overworld' || host.textBox.active || getActiveScript()); frame++) {
    if ((host.textBox.active && host.textBox.isWaitingForInput) || (!host.textBox.active && getActiveScript())) tap('a'); else tick();
  }
  expect([host.state, host.textBox.active, getActiveScript()]).toEqual(['overworld', false, null]);
}

function interactCook(): void {
  const cook = host.overworldDeps().npcs.find(npc => npc.data.id === 'cook');
  expect(cook).toBeDefined();
  for (let attempt = 0; attempt < 24; attempt++) {
    host.player.setTilePosition(cook!.tileX, cook!.tileY + 2);
    host.player.direction = 'up';
    pressUntilRead('a');
    if (getActiveScript() || host.textBox.active || host.ow.interactedNpc === cook) return;
  }
  throw new Error(`could not talk to moving Route18 cook: player=${at().join(',')} `
    + `cook=${cook!.tileX},${cook!.tileY} movement=${JSON.stringify({ moving: cook!.movement.isMoving, status: cook!.movement.status })}`);
}

function routePath(start: readonly [number, number], goal: readonly [number, number] | ((x: number, y: number) => boolean)): Step[] | null {
  const data = host.gameMap.mapData;
  if (!data) throw new Error('path requested without loaded map');
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = new Set(data.npcs.map(npc => key(npc.x, npc.y)));
  for (const warp of data.warps) {
    const isGoal = typeof goal === 'function' ? goal(warp.x, warp.y) : warp.x === goal[0] && warp.y === goal[1];
    if (!isGoal) blocked.add(key(warp.x, warp.y));
  }
  const queue: [number, number][] = [[...start]];
  const previous = new Map<string, { from: string; dir: Step }>();
  const seen = new Set([key(...start)]);
  const choices: readonly [number, number, Step][] = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']];
  let finish: string | undefined;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    if (typeof goal === 'function' ? goal(x, y) : x === goal[0] && y === goal[1]) { finish = key(x, y); break; }
    for (const [dx, dy, dir] of choices) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (landTilePairCollision(data.tileset, host.gameMap.getTileAt(2 * x, 2 * y + 1), host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      seen.add(next); previous.set(next, { from: key(x, y), dir }); queue.push([nx, ny]);
    }
  }
  if (!finish) return null;
  const path: Step[] = [];
  for (let cursor = finish; cursor !== key(...start);) {
    const edge = previous.get(cursor)!; path.push(edge.dir); cursor = edge.from;
  }
  return path.reverse();
}

function reachableRouteCells(start: readonly [number, number]): Set<string> {
  const data = host.gameMap.mapData;
  if (!data) throw new Error('reachability requested without loaded map');
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = new Set(data.npcs.map(npc => key(npc.x, npc.y)));
  const seen = new Set([key(...start)]), queue: [number, number][] = [[...start]];
  const choices: readonly [number, number, Step][] = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']];
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    if (host.gameMap.getWarpAt(2 * x, 2 * y)) continue;
    for (const [dx, dy, direction] of choices) {
      const ledge = host.gameMap.isLedge(2 * x, 2 * y, direction);
      const nx = x + dx * (ledge ? 2 : 1), ny = y + dy * (ledge ? 2 : 1), next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (!ledge && landTilePairCollision(data.tileset, host.gameMap.getTileAt(2 * x, 2 * y + 1),
        host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      seen.add(next);
      if (!host.gameMap.getWarpAt(2 * nx, 2 * ny)) queue.push([nx, ny]);
    }
  }
  return seen;
}

function compactSteps(cells: ReadonlySet<string>): string[] {
  const rows = new Map<number, number[]>();
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    rows.set(y, [...(rows.get(y) ?? []), x]);
  }
  return [...rows].sort(([a], [b]) => a - b).map(([y, xs]) => {
    const sorted = xs.sort((a, b) => a - b), ranges: string[] = [];
    for (let index = 0; index < sorted.length;) {
      const first = sorted[index]!;
      while (index + 1 < sorted.length && sorted[index + 1] === sorted[index]! + 1) index++;
      const last = sorted[index]!; ranges.push(first === last ? `${first}` : `${first}-${last}`); index++;
    }
    return `${y}:${ranges.join(',')}`;
  });
}

async function walkPath(path: readonly Step[], label: string, targetMap: string): Promise<string[]> {
  const trace: string[] = [];
  for (const direction of path) {
    const before = at();
    let arrived = false;
    for (let attempt = 0; attempt < 3 && !arrived; attempt++) {
      await step(direction);
      const [dx, dy] = delta[direction];
      const nx = before[1] + dx, ny = before[2] + dy;
      trace.push(`${label}: ${before.join(',')} --${direction}--> ${at().join(',')} `
        + `target=${nx},${ny} walkable=${host.gameMap.isWalkable(2 * nx, 2 * ny)} `
        + `standing=${host.gameMap.getTileAt(2 * before[1] + (direction === 'left' ? -1 : 0), 2 * before[2] + 1)} `
        + `targetTile=${host.gameMap.getTileAt(2 * nx, 2 * ny + 1)} warp=${JSON.stringify(host.gameMap.getWarpAt(2 * nx, 2 * ny))} `
        + `state=${host.state} text=${boxText()} trainer=${host.ow.engagedNpc?.data.id ?? '-'}`);
      await settleTrainer();
      arrived = host.gameMap.mapData?.name !== before[0]
        || (host.player.mapStepX === before[1] + delta[direction][0] && host.player.mapStepY === before[2] + delta[direction][1]);
      if (arrived && host.gameMap.mapData?.name !== targetMap && host.gameMap.mapData?.name !== before[0]) break;
    }
    if (!arrived) throw new Error(`${label} could not complete ${direction}; trace:\n${trace.join('\n')}`);
    if (host.gameMap.mapData?.name !== targetMap) break;
  }
  return trace;
}

async function settleTrainer(move = 'EARTHQUAKE'): Promise<void> {
  if (host.state === 'emotion_bubble') until(() => host.state === 'battle', pulse, 6000);
  if (host.state === 'textbox' && host.ow.engagedNpc) until(() => host.state === 'battle', pulse, 6000);
  if (host.state === 'battle') {
    host.playerParty[0]!.moves = [{ id: move, pp: 15, maxPp: 15 }];
    until(() => host.state === 'overworld' && !host.textBox.active, pulse, 30000);
  }
}

beforeAll(async () => { await loadMainBattleRig(); await loadInGameTrades(); });
beforeEach(() => {
  resetMainBattleRig(); live.defeatedTrainers.clear(); restoreCompletedTradeFlags();
  clearAlwaysOnBike(); setWalkBikeSurfState(0); debugSwitches.noEncounters = true;
  savedFetch = globalThis.fetch;
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const name = String(path).replace(/^\//, '');
    if (!name.endsWith('.tilemap')) return savedFetch(path, init);
    const bytes = readFileSync('static/' + name);
    return new Response(bytes);
  });
});
afterEach(() => {
  debugSwitches.noEncounters = false; clearAlwaysOnBike(); setWalkBikeSurfState(0);
  restoreCompletedTradeFlags(); host.reset(); vi.restoreAllMocks(); globalThis.fetch = savedFetch;
});

it('walks from Route 16 lower west door through Route 17, Route 18 Gate 1F and out east to Fuchsia', async () => {
  const music = vi.spyOn(audio, 'playDefaultMusic').mockImplementation(() => true);
  host.bag.items = [{ id: 'BICYCLE', count: 1 }];
  await world('Route16Gate1F', 1, 8, [mon(25, 100)]);
  await step('left');
  expect(at()).toEqual(['Route16', 17, 10]);
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([true, 1, true, false]);
  expect(getMapMusic('Route16')).toBe('routes3');
  expect(music).toHaveBeenCalledWith('bikeriding');

  const southEdge = routePath([17, 10], [10, 16]);
  expect(southEdge, 'Route 16 collision flood from the forced lower door reaches the known Route 17 approach (10,16)').not.toBeNull();
  if (!southEdge) return;
  const route16Trace = await walkPath(southEdge, 'Route16 to Route17 approach', 'Route16');
  await step('down'); route16Trace.push(`Route16 boundary row: ${at().join(',')}`);
  await step('down'); route16Trace.push(`Route16 south connection: ${at().join(',')}`);
  expect(host.gameMap.mapData?.name, route16Trace.join('\n')).toBe('Route17');
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([true, 1, true, false]);

  const route17Trace: string[] = [];
  let stillFrames = 0, previous = at();
  for (let frame = 0; frame < 5000 && (host.player.mapStepY < 25 || stillFrames < 60); frame++) {
    tick();
    route17Trace.push(`${frame + 1}: ${at().join(',')} riding=${getWalkBikeSurfState()} state=${host.state}`);
    await settleTrainer();
    const current = at();
    stillFrames = current.join(',') === previous.join(',') ? stillFrames + 1 : 0;
    previous = current;
  }
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY], route17Trace.slice(-80).join('\n'))
    .toEqual(['Route17', 10, 25]);
  expect([host.gameMap.isWalkable(host.player.tileX, host.player.tileY + 2), host.gameMap.isLedge(host.player.tileX, host.player.tileY, 'down'),
    host.gameMap.getWarpAt(host.player.tileX, host.player.tileY)]).toEqual([false, false, null]);
  const lowerRoute = routePath([host.player.mapStepX, host.player.mapStepY], (x, y) =>
    y === host.gameMap.height * 2 - 1 && host.gameMap.isWalkable(2 * x, 2 * (host.gameMap.height * 2)));
  expect(lowerRoute, 'Route17 collision flood from the (10,25) slope stop reaches the south Route18 connection').not.toBeNull();
  if (!lowerRoute) return;
  const lowerTrace = await walkPath(lowerRoute, 'Route17 around the slope stop', 'Route17');
  await step('down'); lowerTrace.push(`Route17 south connection: ${at().join(',')}`);
  expect(host.gameMap.mapData?.name, lowerTrace.slice(-60).join('\n')).toBe('Route18');
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([true, 1, true, false]);
  expect(getMapMusic('Route18')).toBe('routes3');
  const route18Landing = [host.player.mapStepX, host.player.mapStepY] as const;
  const gatePath = routePath(route18Landing, [33, 8]);
  expect(gatePath, `Route18 reachable from Route17 landing ${route18Landing.join(',')}`).not.toBeNull();
  if (!gatePath) return;
  const route18Trace = await walkPath(gatePath, 'Route18 to west gate door', 'Route18');
  expect(host.gameMap.mapData?.name, route18Trace.slice(-40).join('\n')).toBe('Route18Gate1F');
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([false, 0, false, true]);
  expect(getMapScript('Route18Gate1F')).toBe(0);

  const gateExitPath = routePath([host.player.mapStepX, host.player.mapStepY], [7, 4]);
  expect(gateExitPath, 'the east Gate 1F door is reachable from the Route 18 west entrance').not.toBeNull();
  if (!gateExitPath) return;
  const gateTrace = await walkPath(gateExitPath, 'Gate 1F west to east', 'Route18Gate1F');
  expect(host.gameMap.mapData?.name, gateTrace.slice(-20).join('\n')).toBe('Route18');
  expect(at()).toEqual(['Route18', 40, 8]);
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([false, 0, false, true]);
  expect(getMapMusic('Route18')).toBe('routes3');

  const eastPath = routePath([40, 8], (x, y) => x === 49 && host.gameMap.isWalkable(2 * 50, 2 * y));
  expect(eastPath, 'Route 18 east edge remains reachable on foot from the gate exit').not.toBeNull();
  if (!eastPath) return;
  const eastTrace = await walkPath(eastPath, 'Route18 to Fuchsia', 'Route18');
  await step('right'); eastTrace.push(`Route18 east connection: ${at().join(',')}`);
  expect(host.gameMap.mapData?.name, eastTrace.slice(-40).join('\n')).toBe('FuchsiaCity');
  expect([getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible]).toEqual([0, false, true]);
  expect(getMapPalette('FuchsiaCity')).toBe('FUCHSIA');
});

it('enters Route18 from Route17 by bike and from Fuchsia on foot, then pins each reachable set', async () => {
  await world('Route17', 10, 143, []);
  setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
  await step('down');
  expect(at()[0]).toBe('Route18');
  const fromRoute17 = reachableRouteCells([host.player.mapStepX, host.player.mapStepY]);
  const route17Rows = compactSteps(fromRoute17);
  expect(route17Rows).toEqual([
    '0:6-13', '1:6-13', '2:6-13', '3:6-13', '4:6-13', '5:6-13',
    '6:6-33', '7:6-33', '8:6-33', '9:6-33',
  ]);
  expect(['33,6', '43,6', '37,11', '39,15', '41,13'].map(cell => fromRoute17.has(cell)))
    .toEqual([true, false, false, false, false]);

  clearAlwaysOnBike(); setWalkBikeSurfState(0); host.player.syncBikeSprite();
  await world('FuchsiaCity', 1, 8, []);
  const westY = Array.from({ length: 18 }, (_, index) => index + 8)
    .find(y => host.gameMap.isWalkable(0, 2 * y) && !host.gameMap.getWarpAt(0, 2 * y));
  expect(westY).toBeDefined();
  if (westY === undefined) return;
  await world('FuchsiaCity', 1, westY, []);
  await step('left'); await step('left');
  expect(at()[0]).toBe('Route18');
  const fromFuchsia = reachableRouteCells([host.player.mapStepX, host.player.mapStepY]);
  const fuchsiaRows = compactSteps(fromFuchsia);
  expect(fuchsiaRows).toEqual([
    '8:40-49', '9:40-49', '10:41-42', '11:35,37-42', '12:35-42',
    '13:35-41', '14:35-42', '15:35-39,41-42', '16:35-42',
  ]);
  expect(['33,6', '43,8', '37,11', '39,15', '41,13'].map(cell => fromFuchsia.has(cell)))
    .toEqual([false, true, true, true, true]);
  expect([...fromRoute17].some(cell => fromFuchsia.has(cell))).toBe(false);
});

it('shows Pikachu on the Route18 west gate entry and hides him again when the forced bike door is left', async () => {
  host.bag.items = [{ id: 'BICYCLE', count: 1 }];
  const music = vi.spyOn(audio, 'playDefaultMusic').mockImplementation(() => true);
  await world('Route18', 32, 8, [mon(25, 12)]);
  setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
  await step('right');
  expect(host.gameMap.mapData?.name).toBe('Route18Gate1F');
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([false, 0, false, true]);
  expect([host.pikachuFollower.imageVisible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY])
    .toEqual([true, host.player.mapStepX, host.player.mapStepY + 1]);
  await step('left');
  expect(at()).toEqual(['Route18', 33, 8]);
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([true, 1, true, false]);
  expect(music).toHaveBeenCalledWith('bikeriding');
});

it('dismounts on the Route16 lower west door and draws Pikachu at spawn state 4 below the player', async () => {
  await world('Route16', 16, 10, [mon(25, 12)]);
  setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
  await step('right');
  expect(at()).toEqual(['Route16Gate1F', 0, 8]);
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
    .toEqual([false, 0, false, true]);
  expect([host.pikachuFollower.imageVisible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY])
    .toEqual([true, host.player.mapStepX, host.player.mapStepY + 1]);
});

it.each([3, 4, 5, 6])('without BICYCLE Route18Gate1F stops at (4,%i), applies only the needed UP presses, then pushes RIGHT', async y => {
  const capture = printedPrograms();
  const shown: string[] = [];
  await world('Route18Gate1F', 4, y, []);
  const rows = new Set<number>([y]);
  for (let frame = 0; frame < 12000 && !(capture.programs.includes('Route18Gate1FGuardExcuseMeText')
    && shown.some(text => text.toLowerCase().includes('you need a bicycle'))
    && !getActiveScript() && getMapScript('Route18Gate1F') === 0); frame++) {
    tick(pulse()); rows.add(host.player.mapStepY);
    if (host.textBox.active) shown.push(boxText());
  }
  expect(capture.programs).toContain('Route18Gate1FGuardExcuseMeText');
  expect(shown.join(' ').toLowerCase()).toContain('you need a bicycle');
  expect([...rows].filter(row => row < y && row >= 3).length).toBe(y - 3);
  expect(at()).toEqual(['Route18Gate1F', 5, 3]);
  expect([isAlwaysOnBike(), getWalkBikeSurfState(), getMapScript('Route18Gate1F')]).toEqual([false, 0, 0]);
});

it('clears BIT_ALWAYS_ON_BIKE on every Gate 1F dispatch and a carried BICYCLE bypasses all four stops', async () => {
  await world('Route18Gate1F', 2, 7, []);
  for (let pass = 0; pass < 2; pass++) {
    setAlwaysOnBike(true);
    for (let frame = 0; frame < 8 && isAlwaysOnBike(); frame++) tick();
    expect(isAlwaysOnBike()).toBe(false);
  }
  const capture = printedPrograms();
  host.bag.items = [{ id: 'BICYCLE', count: 1 }];
  for (const y of [3, 4, 5, 6]) {
    await world('Route18Gate1F', 4, y, []);
    host.bag.items = [{ id: 'BICYCLE', count: 1 }];
    for (let i = 0; i < 90; i++) tick();
    expect(at()).toEqual(['Route18Gate1F', 4, y]);
    expect(getMapScript('Route18Gate1F')).toBe(0);
  }
  expect(capture.programs).not.toContain('Route18Gate1FGuardExcuseMeText');
});

it('selects both guard texts from the live bag and walks both Gate 1F/2F stairs', async () => {
  const capture = printedPrograms();
  await world('Route18Gate1F', 4, 2, []); host.player.direction = 'up';
  pressUntilRead('a'); waitForProgram(capture.programs, '_Route18Gate1FGuardYouNeedABicycleText'); closeText();
  await world('Route18Gate1F', 4, 2, []); host.bag.items = [{ id: 'BICYCLE', count: 1 }]; host.player.direction = 'up';
  pressUntilRead('a'); waitForProgram(capture.programs, '_Route18Gate1FGuardCyclingRoadUphillText'); closeText();

  await world('Route18Gate1F', 6, 7, []); await step('down');
  expect(at()).toEqual(['Route18Gate2F', 7, 7]);
  await step('left'); await step('right');
  expect(at()).toEqual(['Route18Gate1F', 6, 8]);
  expect(host.state).toBe('overworld');
});

it('prints both Route18 signs and only the up-facing Route18Gate2F binocular programs', async () => {
  const capture = printedPrograms();
  for (const [x, y, direction, word] of [[43, 8, 'up', 'CELADON CITY'], [33, 6, 'up', 'No pedestrians']] as const) {
    await world('Route18', x, y, []); host.player.direction = direction;
    pressUntilRead('a');
    for (let frame = 0; frame < 300 && !boxText().toLowerCase().includes(word.toLowerCase()); frame++) tick();
    expect(boxText().toLowerCase()).toContain(word.toLowerCase());
    expect(host.gameMap.mapData?.signs.some(sign => sign.text.includes(word))).toBe(true);
    closeText();
  }
  for (const [x, program, text] of [[1, 'Route18Gate2FLeftBinocularsText.Text', 'PALLET TOWN'],
    [6, 'Route18Gate2FRightBinocularsText.Text', 'people swimming']] as const) {
    await world('Route18Gate2F', x, 3, []); host.player.direction = 'up';
    pressUntilRead('a'); waitForProgram(capture.programs, program);
    for (let frame = 0; frame < 1200 && !boxText().toLowerCase().includes(text.toLowerCase()); frame++) {
      if (host.textBox.isWaitingForInput) tap('a'); else tick();
    }
    expect(boxText().toLowerCase()).toContain(text.toLowerCase());
    closeText();
    const before = capture.programs.length;
    await world('Route18Gate2F', x, 3, []); host.player.direction = 'down';
    pressUntilRead('a');
    expect(capture.programs.slice(before)).not.toContain(program);
    expect(host.textBox.active).toBe(false);
  }
});

it('runs the three Route18 Bird Keeper sight battles and their after-battle text', async () => {
  const trainers = [
    ['cooltrainer_m1', 39, 11, 'left', 'BIKE'],
    ['cooltrainer_m2', 37, 15, 'right', 'weekends'],
    ['cooltrainer_m3', 38, 13, 'right', 'hunting area'],
  ] as const;
  for (const [id, x, y, facing, expected] of trainers) {
    await world('Route18', x, y, [mon(150, 100)]);
    until(() => host.state === 'battle', pulse, 8000);
    expect(host.ow.engagedNpc?.data.id).toBe(id);
    expect(host.ow.engagedNpc?.data.trainerClass).toBe('BIRD_KEEPER');
    await settleTrainer('THUNDERBOLT');
    const npc = host.overworldDeps().npcs.find(person => person.data.id === id)!;
    host.player.setTilePosition(facing === 'right' ? npc.tileX - 2 : npc.tileX + 2, npc.tileY);
    host.player.direction = facing;
    pressUntilRead('a');
    for (let frame = 0; frame < 1200 && !boxText().toLowerCase().includes(expected.toLowerCase()); frame++) {
      if (host.textBox.isWaitingForInput) tap('a'); else tick();
    }
    expect(boxText().toLowerCase()).toContain(expected.toLowerCase());
    closeText();
  }
});

it('reaches SPIKE through the Route18Gate2F cook, offers trade index 5, and trades TANGELA for PARASECT nicknamed SPIKE', async () => {
  const given = mon(114, 19); given.nickname = 'VINE';
  await world('Route18Gate2F', 4, 3, [given, mon(35)]);
  interactCook();
  until(() => host.textBox.active && boxText().includes('TANGELA'), pulse, 4000);
  expect(boxText()).toContain('TANGELA');
  until(() => host.tradeLoading, pulse, 6000);
  await vi.waitFor(() => expect(host.tradeLoading).toBe(false));
  until(() => host.state === 'overworld' && !host.textBox.active, pulse, 30000);
  expect(host.playerParty).toHaveLength(2);
  expect(host.playerParty[1]).toMatchObject({ species: { id: 47 }, nickname: 'SPIKE' });
});

it('runs the SPIKE cook decline and wrong-species branches through the live field display', async () => {
  const capture = printedPrograms();
  for (const [branch, species, expected] of [
    ['decline', 114, 'NoTrade1Text'], ['wrong species', 25, 'WrongMon1Text'],
  ] as const) {
    capture.programs.length = 0;
    host.playerParty.splice(0);
    await world('Route18Gate2F', 4, 3, [mon(species)]);
    interactCook();
    waitForProgram(capture.programs, 'WannaTrade1Text');
    const current = () => getActiveScript()?.commands[getActiveScript()!.index]?.type;
    for (let frame = 0; frame < 2000 && current() !== 'yesNoChoice'; frame++) tick(pulse());
    expect(current()).toBe('yesNoChoice');
    for (let frame = 0; frame < 12; frame++) tick();
    if (branch === 'decline') tap('down');
    tap('a');
    if (branch === 'wrong species') {
      for (let frame = 0; frame < 1000 && current() !== 'fieldPartyChoice'; frame++) tick();
      expect(current()).toBe('fieldPartyChoice');
      for (let frame = 0; frame < 60; frame++) tick();
      tap('a');
    }
    waitForProgram(capture.programs, expected);
    expect(capture.programs).toContain(expected);
    expect(host.playerParty).toHaveLength(1);
    expect(host.playerParty[0]?.species.id).toBe(species);
    closeText();
  }
});

it('keeps idle Route17 ForceBikeDown out of Route18 and carries foot movement through Fuchsia west', async () => {
  await world('Route18', 10, 10, []);
  const reachable = reachableRouteCells([10, 10]);
  const clearSouthStep = [...reachable].map(cell => cell.split(',').map(Number) as [number, number])
    .find(([x, y]) => reachable.has(`${x},${y + 1}`) && !host.gameMap.getWarpAt(2 * x, 2 * (y + 1)));
  expect(clearSouthStep, 'idle check starts where a forced DOWN can move').toBeDefined();
  host.player.setTilePosition(clearSouthStep![0] * 2, clearSouthStep![1] * 2);
  const forceDown = vi.spyOn(input, 'forceJoypadDownIfIdle');
  setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
  const held = at(), steps = host.player.stepsCompleted;
  for (let i = 0; i < 30; i++) tick();
  expect([at(), host.player.stepsCompleted]).toEqual([held, steps]);
  expect(forceDown).not.toHaveBeenCalled();
  expect(getMapMusic('Route18')).toBe('routes3');
});
