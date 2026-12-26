import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { readFileSync } from 'node:fs';
import type { Direction, MapData } from './core';
import { getMapMusic } from './main';
import * as audio from './audio';
import { clearFlag, getNumSafariBalls, getSafariSteps, getStatusFlags1, hasFlag, isStatusFlag1Set,
  restoreFlags, restoreSafariState, restoreStatusFlags1, setFlag } from './events';
import { getAllItemIds } from './items';
import { getMapPalette } from './renderer/palettes';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import type { PokedexMenu } from './menus';
import { isSeen, restorePokedex } from './pokedex_state';
import { isNextTileShoreOrWater } from './overworld/field_fishing';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { frameNow, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { mapTextCall } from './text/map_text_calls';
import { enablePikachuFollowing } from './pikachu/pikachu_following';

const DATA = 'data/maps';
const map = (name: string): MapData => JSON.parse(readFileSync(`${DATA}/${name}.json`, 'utf8')) as MapData;
const pokedexMenu = (host as unknown as { pokedexMenu: PokedexMenu }).pokedexMenu;
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const pulse = () => (frameNow() % 4 === 0 ? ['a' as const] : []);

const DELTA: Record<Direction, readonly [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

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
  resetMainBattleRig(); restoreStatusFlags1(0); restoreFlags(['GOT_STARTER', 'GOT_POKEDEX']); restorePokedex([], []);
});
afterEach(() => { host.reset(); vi.restoreAllMocks(); });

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

  for (const [label, x, y] of [['Warden', 27, 28]] as const) {
    await world('FuchsiaCity', x, y, []); host.player.direction = 'up';
    await step('up');
    expect(at(), `${label} is not extracted and the door fails safely`).toEqual(['FuchsiaCity', x, y - 1]);
  }

  await world('FuchsiaCity', 10, 35, []); await step('down');
  expect(host.gameMap.mapData?.name).toBe('FuchsiaCity');
  await world('FuchsiaCity', 1, cityEdgeStarts('west')[0]![1], []); await step('left');
  await step('left');
  expect(host.gameMap.mapData?.name).toBe('Route18');
  const westLanding = [host.player.mapStepX, host.player.mapStepY] as const;
  await world('Route18', westLanding[0], westLanding[1], []); await step('right');
  expect(host.gameMap.mapData?.name).toBe('FuchsiaCity');
  expect(map('FuchsiaCity').connections.map(row => row.direction)).toEqual(['west', 'east']);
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

it('starts a live Center encounter as a Safari battle and passes the field ball count', async () => {
  await world('SafariZoneCenter', 10, 10, [mon()]);
  restoreSafariState(311, 7, 0); setFlag('EVENT_IN_SAFARI_ZONE');
  host.startBattle(mon(19));
  for (let frame = 0; frame < 2500 && host.state !== 'battle'; frame++) { tick(); await Promise.resolve(); }
  expect(host.state).toBe('battle');
  expect([getSafariSteps(), getNumSafariBalls()]).toEqual([311, 7]);
  expect([host.session?.state.wBattleType, host.session?.state.wNumSafariBalls]).toEqual([2, 7]);
});

it('reads the Center signs, picks up the NUGGET, and keeps all seven unextracted doors closed', async () => {
  const center = map('SafariZoneCenter');
  expect(center.signs.map(sign => sign.textId)).toEqual([2, 3]);
  expect(center.npcs.find(npc => npc.item === 'NUGGET')).toMatchObject({ x: 14, y: 10, item: 'NUGGET' });
  const unknown = center.warps.filter(warp => warp.destMap.startsWith('UnknownMap_'));
  expect(unknown).toHaveLength(7);
  const failures: string[] = [];
  const doors: [number, number, Direction][] = [
    [1, 10, 'left'], [1, 11, 'left'], [14, 1, 'up'], [15, 1, 'up'],
    [28, 10, 'right'], [28, 11, 'right'], [17, 18, 'down'],
  ];
  for (const [x, y, direction] of doors) {
    await world('SafariZoneCenter', x, y, []); host.player.direction = direction;
    await step(direction);
    failures.push(`${x},${y} ${direction} -> ${at().join(',')}`);
    expect(host.gameMap.mapData?.name, failures.join('\n')).toBe('SafariZoneCenter');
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
