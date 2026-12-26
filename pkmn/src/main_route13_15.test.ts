import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import * as audio from './audio';
import { getAllItemIds } from './items';
import { hasFlag, restoreFlags } from './events';
import { restorePokedex } from './pokedex_state';
import { POKEDEX_ORDER } from './battle/battle_state';
import type { Program } from './battle/battle_menu_context';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem } from './list_state';
import { getMapMusic } from './main';
import { getActiveScript, renderScriptMenu } from './script/script_controller';
import { TextBox } from './text/textbox';
import { textBgTransfer } from './text/bg_transfer';
import { host, loadMainBattleRig, resetMainBattleRig, tick, frameNow, world, output, mon } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { getToggleableObjectCount, isObjectHidden, loadToggleableObjects, TOGGLE } from './overworld/toggleable_objects';
import { captureNative, drawTile, fillRect, loadTileset } from './renderer/renderer';
import { uiTiles } from './renderer/ui_tiles';
import { MonSpritePopup } from './script/mon_sprite_popup';
import { BgTransfer } from './text/bg_transfer';
import type { Direction } from './core';
import type { MapData } from './core/types';
import type { RasterCanvas } from './test/raster_canvas';

const data = resolve(__dirname, '../data');
const map = (name: string): MapData => JSON.parse(readFileSync(resolve(data, `maps/${name}.json`), 'utf8')) as MapData;
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const pulse = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY];

const EDGE_STARTS: Record<string, Record<string, [number, number][]>> = {
  Route13: { north: Array.from({ length: 20 }, (_, index) => [40 + index, 0]),
    west: Array.from({ length: 18 }, (_, y) => [0, y]) },
  Route14: { west: Array.from({ length: 18 }, (_, index) => [0, 36 + index]),
    east: Array.from({ length: 18 }, (_, y) => [19, y]) },
  Route15: { east: Array.from({ length: 18 }, (_, y) => [59, y]) },
};

const DELTA: Record<Direction, readonly [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

function reachable(start: readonly [number, number]): Set<string> {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[...start]];
  const seen = new Set(host.gameMap.getWarpAt(2 * start[0], 2 * start[1]) ? [] : [key(...start)]);
  const directions = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    for (const [dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      const standing = host.gameMap.getTileAt(2 * x, 2 * y + 1);
      const front = host.gameMap.getTileAt(2 * nx, 2 * ny + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); queue.push([nx, ny]);
    }
  }
  return seen;
}

function validEdgeStarts(name: string, side: string): [number, number][] {
  return (EDGE_STARTS[name]?.[side] ?? []).filter(([x, y]) => host.gameMap.isWalkable(2 * x, 2 * y)
    && !host.gameMap.getWarpAt(2 * x, 2 * y));
}

function reachableFromAllEdges(name: string): Set<string> {
  const cells = new Set<string>();
  for (const side of Object.keys(EDGE_STARTS[name] ?? {})) for (const start of validEdgeStarts(name, side))
    for (const cell of reachable(start)) cells.add(cell);
  return cells;
}

function firstEdgeStart(name: string): [number, number] {
  // This helper is used to load the map before validEdgeStarts can inspect it.
  // Reachability still filters every candidate against the loaded collision/warp data.
  const starts: Record<string, [number, number]> = {
    Route13: [50, 0], Route14: [0, 40], Route15: [59, 4],
  };
  const start = starts[name];
  if (!start) throw new Error(`${name} has no configured route-edge square`);
  return start;
}

function findHiddenApproach(event: NonNullable<MapData['hiddenEvents']>[number], cells: ReadonlySet<string>)
  : [number, number, Direction] | null {
  const options: [number, number, Direction][] = [
    [event.x, event.y - 1, 'down'], [event.x, event.y + 1, 'up'],
    [event.x - 1, event.y, 'right'], [event.x + 1, event.y, 'left'],
  ];
  return options.find(([x, y]) => cells.has(`${x},${y}`)) ?? null;
}

function compact(cells: ReadonlySet<string>): string[] {
  const rows = new Map<number, number[]>();
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    rows.set(y, [...(rows.get(y) ?? []), x]);
  }
  return [...rows].sort(([a], [b]) => a - b).map(([y, xs]) => {
    const sorted = xs.sort((a, b) => a - b), ranges: string[] = [];
    for (let i = 0; i < sorted.length;) {
      const first = sorted[i]!;
      while (i + 1 < sorted.length && sorted[i + 1] === sorted[i]! + 1) i++;
      const last = sorted[i]!; ranges.push(first === last ? `${first}` : `${first}-${last}`); i++;
    }
    return `${y}:${ranges.join(',')}`;
  });
}

function printedPrograms(spy: ReturnType<typeof vi.spyOn>): string[] {
  return spy.mock.calls.flatMap((args: unknown[]) => {
    const request = args[0];
    return request && typeof request === 'object' && 'program' in request && typeof request.program === 'string'
      ? [request.program] : [];
  });
}

function tap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}

function pressA(): void {
  for (let attempt = 0; attempt < 16; attempt++) {
    tick(); tick(['a']);
    if (host.textBox.active || getActiveScript()) return;
    tick();
  }
}

function waitForText(contains: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (!host.textBox.active) { tick(); continue; }
    if (host.textBox.isWaitingForInput) {
      tick(); tick(); tick();
      if (text().toLowerCase().includes(contains.toLowerCase())) return;
      tap('a');
    } else tick();
  }
  throw new Error(`text did not show ${contains}; state=${host.state}; text=${text()}`);
}

function waitForChoice(limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    const script = getActiveScript();
    if (script?.commands[script.index]?.type === 'yesNoChoice') return;
    tick(pulse());
  }
  throw new Error(`YES/NO choice did not appear: ${text()}`);
}

function waitForProgram(spy: ReturnType<typeof vi.spyOn>, program: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (printedPrograms(spy).includes(program)) return;
    tick(pulse());
  }
  throw new Error(`text program ${program} did not run; state=${host.state}; position=${at().join(',')}; text=${text()}`);
}

function closeTextAndScript(): void {
  for (let frame = 0; frame < 5000 && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      tick(); tick(); tick(); tap('a');
    } else tick();
  }
  expect([host.state, host.textBox.active]).toEqual(['overworld', false]);
}

async function trackedStep(direction: Direction, trace: string[]): Promise<void> {
  await step(direction);
  const [name, x, y] = at();
  const warp = host.gameMap.getWarpAt(2 * host.player.mapStepX, 2 * host.player.mapStepY);
  trace.push(`${direction} => ${name} (${x},${y}), walkable=${host.gameMap.isWalkable(2 * host.player.mapStepX, 2 * host.player.mapStepY)}, warp=${JSON.stringify(warp)}, instant=${host.gameMap.isInstantWarpTile(host.player.tileX, host.player.tileY)}, carpet=${host.gameMap.isExtraWarpTileInFrontOfPlayer(host.player.tileX, host.player.tileY, host.player.direction)}`);
}

function expectWalk(expected: readonly unknown[], trace: readonly string[]): void {
  expect(at(), `player after each step:\n${trace.join('\n')}\nmap warps=${JSON.stringify(host.gameMap.mapData?.warps)}`)
    .toEqual(expected);
}

function findSignApproach(sign: { x: number; y: number }, cells: ReadonlySet<string>): [number, number, Direction] | null {
  const options: [number, number, Direction][] = [
    [sign.x, sign.y - 1, 'down'], [sign.x, sign.y + 1, 'up'],
    [sign.x - 1, sign.y, 'right'], [sign.x + 1, sign.y, 'left'],
  ];
  return options.find(([x, y]) => cells.has(`${x},${y}`)) ?? null;
}

function findTrainerApproach(npc: MapData['npcs'][number], cells: ReadonlySet<string>): [number, number] | null {
  if (!npc.direction || !npc.sightRange) return null;
  const [dx, dy] = DELTA[npc.direction as Direction];
  for (let distance = 1; distance <= npc.sightRange; distance++) {
    const point: [number, number] = [npc.x + dx * distance, npc.y + dy * distance];
    if (cells.has(point.join(','))) return point;
  }
  return null;
}

beforeAll(async () => { await loadMainBattleRig(); await loadToggleableObjects(); });
beforeEach(() => {
  resetMainBattleRig();
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
  restorePokedex([25], [25]);
});
afterEach(() => { host.player.imageDisabled = false; host.reset(); vi.restoreAllMocks(); });

it('loads the four outdoor and two gate maps with the cartridge music and LAST_MAP route', () => {
  expect([getMapMusic('Route13'), getMapMusic('Route14'), getMapMusic('Route15'),
    getMapMusic('Route15Gate1F'), getMapMusic('Route15Gate2F')]).toEqual(['routes4', 'routes4', 'routes4', 'cities1', 'cities1']);
  expect(map('Route13').connections).toContainEqual({ direction: 'north', mapName: 'Route12', offset: 20 });
  expect(map('Route12').connections).toContainEqual({ direction: 'south', mapName: 'Route13', offset: -20 });
});

it('walks every connected road edge both ways, opens Route 15 west to Fuchsia, and crosses both gate doors and stairs', async () => {
  const trace: string[] = [];
  await world('Route12', 10, 107, []); await trackedStep('down', trace);
  expectWalk(['Route13', 50, 0], trace);
  await trackedStep('up', trace); expectWalk(['Route12', 10, 107], trace);

  await world('Route13', 0, 8, []); await trackedStep('left', trace);
  expectWalk(['Route14', 19, 8], trace);
  await trackedStep('right', trace); expectWalk(['Route13', 0, 8], trace);

  await world('Route14', 0, 40, []); await trackedStep('left', trace);
  expectWalk(['Route15', 59, 4], trace);
  await trackedStep('right', trace); expectWalk(['Route14', 0, 40], trace);
  await world('Route15', 0, 0, []);
  const westY = Array.from({ length: 10 }, (_, y) => y).find(y => {
    const standing = host.gameMap.getTileAt(0, 2 * y + 1);
    const front = host.gameMap.getTileAt(-2, 2 * y + 1);
    return host.gameMap.isWalkable(-2, 2 * y) && !landTilePairCollision('OVERWORLD', standing, front);
  });
  expect(westY, 'Route 15 west needs a connection tile pair that is walkable into Fuchsia').toBeDefined();
  if (westY !== undefined) {
    await world('Route15', 0, westY, []); await trackedStep('left', trace);
    expectWalk(['FuchsiaCity', 39, westY + 8], trace);
    await trackedStep('right', trace); expectWalk(['Route15', 0, westY], trace);
  }
  await world('Route15', 59, 4, []);
  const borderStart = Array.from({ length: 18 }, (_, y) => [1, y] as [number, number])
    .find(([x, y]) => host.gameMap.isWalkable(2 * x, 2 * y));
  expect(borderStart, 'Route 15 needs a walkable square beside its closed west boundary').toBeDefined();
  if (borderStart) {
    await world('Route15', borderStart[0], borderStart[1], []);
    for (let count = 0; count < 4; count++) {
      const before = at().join(); await trackedStep('left', trace);
      if (at().join() === before) break;
    }
    expect(at()[0], `west border walk trace:\n${trace.join('\n')}`).toBe('Route15');
    expect(map('Route15').connections.some(connection => connection.direction === 'west')).toBe(true);
  }

  await world('Route15Gate1F', 1, 4, []); await trackedStep('left', trace);
  expectWalk(['Route15', 7, 8], trace);
  await trackedStep('right', trace); expectWalk(['Route15Gate1F', 0, 4], trace);
  await world('Route15Gate1F', 6, 4, []); await trackedStep('right', trace);
  expectWalk(['Route15', 14, 8], trace);
  await trackedStep('left', trace); expectWalk(['Route15Gate1F', 7, 4], trace);

  await world('Route15Gate1F', 6, 7, []); await trackedStep('down', trace);
  expectWalk(['Route15Gate2F', 7, 7], trace);
  await trackedStep('left', trace); expectWalk(['Route15Gate2F', 6, 7], trace);
  await trackedStep('right', trace); expectWalk(['Route15Gate1F', 6, 8], trace);
});

it('enters Route 15 Gate 1F with Pikachu directly below the player', async () => {
  // The reachable east door has a right-facing warp carpet at (14,8).
  await world('Route15', 15, 8, [mon()]);
  for (let frame = 0; frame < 30; frame++) tick();
  const trace: string[] = [];
  await trackedStep('left', trace);
  expectWalk(['Route15Gate1F', 7, 4], trace);
  for (let frame = 0; frame < 30; frame++) tick();
  expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY])
    .toEqual([true, host.player.mapStepX, host.player.mapStepY + 1]);
});

it('reads all route signs and the Gate 1F guard through live text IDs', async () => {
  const signs = [
    ['Route13', 0, 'look to the left'], ['Route13', 1, 'use select'], ['Route13', 2, 'silence bridge'],
    ['Route14', 0, 'route 14'], ['Route15', 0, 'route 15'],
  ] as const;
  for (const [name, signIndex, expected] of signs) {
    await world(name, ...firstEdgeStart(name), []);
    const cells = reachableFromAllEdges(name);
    const sign = map(name).signs[signIndex]!;
    const approach = findSignApproach(sign, cells);
    expect(approach, `${name} sign ${sign.textId} at ${sign.x},${sign.y}`).not.toBeNull();
    if (!approach) continue;
    await world(name, approach[0], approach[1], []);
    host.player.direction = approach[2]; pressA(); waitForText(expected);
    expect(text().toLowerCase()).toContain(expected);
    closeTextAndScript();
  }

  await world('Route15Gate1F', 4, 2, []);
  host.player.direction = 'up'; pressA(); waitForText('working on a');
  expect(text().toLowerCase()).toContain('working on a');
  closeTextAndScript();
});

it.each([
  ['Route13', 'cooltrainer_m1', 'BIRD_KEEPER'], ['Route13', 'cooltrainer_f1', 'JR_TRAINER_F'],
  ['Route13', 'beauty1', 'BEAUTY'], ['Route13', 'biker', 'BIKER'],
  ['Route14', 'cooltrainer_m1', 'BIRD_KEEPER'], ['Route14', 'biker1', 'BIKER'],
  ['Route15', 'cooltrainer_f1', 'JR_TRAINER_F'], ['Route15', 'cooltrainer_m1', 'BIRD_KEEPER'],
  ['Route15', 'beauty1', 'BEAUTY'], ['Route15', 'biker1', 'BIKER'],
] as const)('%s engages its %s live trainer class from a reachable approach', async (name, id, trainerClass) => {
  await world(name, ...firstEdgeStart(name), []);
  const route = map(name);
  const npc = route.npcs.find(row => row.id === id);
  expect(npc?.trainerClass).toBe(trainerClass);
  const cells = reachableFromAllEdges(name);
  const approach = npc && findTrainerApproach(npc, cells);
  expect(approach, `${name} trainer ${id} must have a standable, in-range reachable approach`).not.toBeNull();
  if (!npc || !approach || !npc.direction) return;
  await world(name, approach[0], approach[1], [mon()]);
  host.ow.encounterCooldown = 255;
  for (let frame = 0; frame < 3000 && host.state !== 'battle'; frame++) tick(pulse());
  expect([host.state, host.ow.engagedNpc?.data.id], `${name} trainer ${id} at ${npc.x},${npc.y}; facing=${npc.direction}; approach=${approach}`)
    .toEqual(['battle', id]);
});

it('reaches every trainer, sign and pickup approach from the connected route edges', async () => {
  const results: Record<string, { edges: Record<string, number>; union: number }> = {};
  for (const name of ['Route13', 'Route14', 'Route15']) {
    await world(name, ...firstEdgeStart(name), []);
    const edges: Record<string, number> = {};
    for (const side of Object.keys(EDGE_STARTS[name]!)) {
      const starts = validEdgeStarts(name, side);
      expect(starts.length, `${name} ${side} has walkable extracted edge squares`).toBeGreaterThan(0);
      const edgeCells = new Set<string>();
      for (const start of starts) for (const cell of reachable(start)) edgeCells.add(cell);
      edges[side] = edgeCells.size;
    }
    const union = reachableFromAllEdges(name);
    const route = map(name);
    for (const trainer of route.npcs.filter(row => row.trainerClass))
      expect(findTrainerApproach(trainer, union), `${name}:${trainer.id} approach`).not.toBeNull();
    for (const sign of route.signs) expect(findSignApproach(sign, union), `${name}:sign ${sign.textId}`).not.toBeNull();
    if (name === 'Route13') for (const event of route.hiddenEvents ?? [])
      expect(findHiddenApproach(event, union), `hidden ${event.item} at ${event.x},${event.y}`).not.toBeNull();
    if (name === 'Route15') expect(union.has('18,6') || union.has('18,4')).toBe(true);
    results[name] = { edges, union: union.size };
  }
  console.info('F1-02 foot reachable edge sets', JSON.stringify(results));
  expect(Object.keys(results)).toEqual(['Route13', 'Route14', 'Route15']);
});

it('collects both Route 13 hidden items live from foot-reachable facing squares', async () => {
  await world('Route13', ...firstEdgeStart('Route13'), []);
  const cells = reachableFromAllEdges('Route13');
  for (const event of map('Route13').hiddenEvents ?? []) {
    if (!event.item || !event.flag) continue;
    const approach = findHiddenApproach(event, cells);
    expect(approach, `${event.item} at ${event.x},${event.y} has a walkable facing square`).not.toBeNull();
    if (!approach) continue;
    await world('Route13', approach[0], approach[1], []);
    expect(host.gameMap.isWalkable(2 * approach[0], 2 * approach[1])).toBe(true);
    expect(host.gameMap.mapData?.hiddenEvents).toContainEqual(event);
    host.player.direction = approach[2]; pressA();
    for (let frame = 0; frame < 3000 && !hasFlag(event.flag); frame++) tick(pulse());
    expect([hasFlag(event.flag), host.bag.getCount(event.item)]).toEqual([true, 1]);
    closeTextAndScript();
  }
});

it('records the connected-edge foot and all-CUT reachable sets, including each side separately', async () => {
  const cut = JSON.parse(readFileSync(resolve(data, 'cut_tree_blocks.json'), 'utf8')) as { swaps: { from: number; to: number }[] };
  const replacements = new Map(cut.swaps.map(row => [row.from, row.to]));
  const results: Record<string, Record<string, { foot: string[]; cut: string[]; adds: number; cuttable: number }>> = {};
  const counts: Record<string, Record<string, [number, number, number, number]>> = {};
  for (const name of ['Route13', 'Route14', 'Route15']) {
    await world(name, ...firstEdgeStart(name), []);
    results[name] = {};
    counts[name] = {};
    for (const side of Object.keys(EDGE_STARTS[name]!)) {
      const starts = validEdgeStarts(name, side);
      const foot = new Set<string>();
      for (const start of starts) for (const cell of reachable(start)) foot.add(cell);
      let cuttable = 0;
      for (let y = 0; y < host.gameMap.height; y++) for (let x = 0; x < host.gameMap.width; x++) {
        const replacement = replacements.get(host.gameMap.getBlock(x, y));
        if (replacement === undefined) continue;
        host.gameMap.replaceBlock(x, y, replacement); cuttable++;
      }
      const after = new Set<string>();
      for (const start of starts) for (const cell of reachable(start)) after.add(cell);
      host.gameMap.clearReplacedBlocks();
      const adds = [...after].filter(cell => !foot.has(cell)).length;
      results[name]![side] = { foot: compact(foot), cut: compact(after), adds, cuttable };
      counts[name]![side] = [foot.size, after.size, adds, cuttable];
    }
  }
  console.info('F1-02 reachable step sets', JSON.stringify(results));
  expect(Object.keys(results)).toEqual(['Route13', 'Route14', 'Route15']);
  expect(counts).toEqual({
    Route13: { north: [250, 324, 74, 11], west: [354, 428, 74, 11] },
    Route14: { west: [549, 595, 46, 12], east: [534, 589, 55, 12] },
    Route15: { east: [632, 632, 0, 11] },
  });
});

it('collects TM RAGE, hides object 11, and keeps both across save and CONTINUE', async () => {
  expect([getToggleableObjectCount(), TOGGLE.ROUTE_15_ITEM]).toEqual([239, 0x21]);
  await world('Route15', 18, 6, []);
  host.bag.items = [];
  host.player.direction = 'up'; pressA();
  for (let frame = 0; frame < 3000 && host.bag.getCount('TM20') === 0; frame++) tick(pulse());
  expect([host.bag.getCount('TM20'), isObjectHidden('Route15', 11)]).toEqual([1, true]);
  closeTextAndScript();

  const previous = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
  try { host.writeSave(); host.reset(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
  await host.finishFade(); host.state = 'overworld';
  expect([host.gameMap.mapData?.name, host.bag.getCount('TM20'), isObjectHidden('Route15', 11), getToggleableObjectCount()])
    .toEqual(['Route15', 1, true, 239]);
});

it('runs Oak’s aide through no, below-50, full-bag, exact-50, get-item sound, flag and repeat branches', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  const owned = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
  const talk = async () => {
    await world('Route15Gate2F', 4, 3, []);
    const aide = host.overworldDeps().npcs.find(npc => npc.data.id === 'oaks_aide');
    expect(aide?.data.textId).toBe(1);
    host.player.direction = 'up'; pressA();
  };

  restorePokedex(owned(50), owned(50)); await talk();
  waitForProgram(print, 'OaksAideHiText'); waitForChoice();
  print.mockClear();
  tap('down'); tap('a');
  for (let frame = 0; frame < 2000 && !printedPrograms(print).includes('OaksAideComeBackText'); frame++) tick(pulse());
  expect(printedPrograms(print)).toContain('OaksAideComeBackText');
  expect([host.bag.getCount('EXP_ALL'), hasFlag('EVENT_GOT_EXP_ALL')]).toEqual([0, false]);
  closeTextAndScript();

  restorePokedex(owned(49), owned(49)); await talk();
  waitForProgram(print, 'OaksAideHiText'); waitForChoice();
  print.mockClear(); tap('up'); tap('a');
  for (let frame = 0; frame < 2000 && !printedPrograms(print).includes('OaksAideUhOhText'); frame++) tick(pulse());
  expect(printedPrograms(print)).toContain('OaksAideUhOhText');
  expect([host.bag.getCount('EXP_ALL'), hasFlag('EVENT_GOT_EXP_ALL')]).toEqual([0, false]);
  closeTextAndScript();

  restorePokedex(owned(50), owned(50)); await talk();
  waitForProgram(print, 'OaksAideHiText'); waitForChoice();
  host.bag.items = getAllItemIds().filter(id => id !== 'EXP_ALL').slice(0, 20).map(id => ({ id, count: 1 }));
  print.mockClear(); tap('up'); tap('a');
  for (let frame = 0; frame < 2000 && !printedPrograms(print).includes('OaksAideNoRoomText'); frame++) tick(pulse());
  expect(printedPrograms(print)).toContain('OaksAideNoRoomText');
  expect([host.bag.getCount('EXP_ALL'), hasFlag('EVENT_GOT_EXP_ALL')]).toEqual([0, false]);
  closeTextAndScript();

  host.bag.items = [];
  print.mockClear(); await talk();
  waitForProgram(print, 'OaksAideHiText'); waitForChoice();
  const itemJingle = vi.spyOn(audio, 'playSFX');
  tap('up'); tap('a');
  for (let frame = 0; frame < 3000 && !hasFlag('EVENT_GOT_EXP_ALL'); frame++) tick(pulse());
  expect(printedPrograms(print)).toEqual(['OaksAideHiText', 'OaksAideHereYouGoText', 'OaksAideGotItemText',
    'Route15Gate2FOaksAideText.ExpAllText']);
  expect([host.bag.getCount('EXP_ALL'), hasFlag('EVENT_GOT_EXP_ALL'),
    itemJingle.mock.calls.some(([name]) => name === 'get_item1')]).toEqual([1, true, true]);
  closeTextAndScript();

  print.mockClear(); await talk();
  waitForProgram(print, 'Route15Gate2FOaksAideText.ExpAllText');
  for (let frame = 0; frame < 3000 && !printedPrograms(print).includes('Route15Gate2FOaksAideText.ExpAllText'); frame++) tick(pulse());
  expect(printedPrograms(print)).toEqual(['Route15Gate2FOaksAideText.ExpAllText']);
  expect(host.bag.getCount('EXP_ALL')).toBe(1);
});

it('proves EXP.ALL field USE reaches the existing UnusableItem message', async () => {
  await world('Route15Gate1F', 3, 3, []);
  host.bag.items = [{ id: 'EXP_ALL', count: 1 }];
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 16; frame++) tick();
  tap('a');
  expect(host.state).toBe('item_menu');
  for (let frame = 0; frame < 3; frame++) tick();
  const print = vi.spyOn(host.textBox, 'printStandalone');
  tap('a');
  for (let frame = 0; frame < 300 && !print.mock.calls.length; frame++) tick();
  expect(print.mock.calls[0]?.[0]).toEqual({ program: 'ItemUseNotTimeText' });
  expect(host.bag.getCount('EXP_ALL')).toBe(1);
});

it('shows the right binoculars only facing up, then the hidden left binocular event in ASM order', async () => {
  await world('Route15Gate2F', 6, 3, []);
  host.player.direction = 'up'; pressA(); waitForText('small island');
  expect(host.textBox.saveScreen().border).toBe(true);
  closeTextAndScript();
  await world('Route15Gate2F', 5, 2, []);
  expect(host.gameMap.isWalkable(10, 4), 'the side approach to the sign is walkable').toBe(true);
  host.player.direction = 'right'; pressA();
  for (let frame = 0; frame < 80; frame++) tick();
  expect([host.textBox.active, host.state]).toEqual([false, 'overworld']);

  await world('Route15Gate2F', 1, 3, []);
  host.player.direction = 'up';
  const renderFrame = (): Uint8ClampedArray => {
    host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
    host.drawUiLayer();
    return output.pixels.slice();
  };
  const mapFrame = renderFrame();
  const changedPixels = (first: Uint8ClampedArray, second: Uint8ClampedArray, yStart: number, yEnd: number,
    inRegion: (x: number, y: number) => boolean = () => true): number => {
    let changed = 0;
    for (let y = yStart; y < yEnd; y++) for (let x = 0; x < 160; x++) {
      if (!inRegion(x, y)) continue;
      const offset = (y * 160 + x) * 4;
      if (first[offset] !== second[offset] || first[offset + 1] !== second[offset + 1]
        || first[offset + 2] !== second[offset + 2]) changed++;
    }
    return changed;
  };
  const tileRows = (pixels: Uint8ClampedArray, firstRow: number, lastRow: number): number[] =>
    [...pixels.slice(firstRow * 8 * 160 * 4, (lastRow + 1) * 8 * 160 * 4)];
  const print = vi.spyOn(TextBox.prototype, 'print');
  const events: string[] = [];
  const articuno = POKEDEX_ORDER.indexOf(144) + 1;
  vi.spyOn(audio, 'playCry').mockImplementation(species => {
    events.push(`cry:${species}:start`);
    return (function* (): Program {
      for (let frame = 0; frame < 12; frame++) yield 'serviced';
      events.push(`cry:${species}:finished`);
    })();
  });
  pressA();
  waitForProgram(print, 'Route15UpstairsBinocularsText');
  waitForText('large, shining bird');
  expect(text().toLowerCase()).toContain('large, shining bird');
  const firstPageFrame = renderFrame();
  expect(changedPixels(mapFrame, firstPageFrame, 96, 144)).toBeGreaterThan(20);
  tap('a');
  for (let frame = 0; frame < 1000 && !host.textBox.isTextComplete; frame++) tick();
  expect([host.textBox.isTextComplete, host.textBox.isWaitingForInput]).toEqual([true, true]);
  tap('a');
  for (let frame = 0; frame < 1000 && !events.includes(`cry:${articuno}:start`); frame++) tick();
  expect(events).toContain(`cry:${articuno}:start`);
  expect(events).not.toContain(`cry:${articuno}:finished`);
  expect(host.textBox.active).toBe(false);
  const duringCryFrame = renderFrame();
  expect(tileRows(duringCryFrame, 12, 17)).toEqual(tileRows(mapFrame, 12, 17));

  const activeCommand = () => {
    const script = getActiveScript();
    return script?.commands[script.index]?.type;
  };
  for (let frame = 0; frame < 1000 && activeCommand() !== 'monSpritePopup'; frame++) tick();
  expect(events).toEqual([`cry:${articuno}:start`, `cry:${articuno}:finished`]);
  expect(activeCommand()).toBe('monSpritePopup');
  expect(host.textBox.active).toBe(false);
  const script = getActiveScript();
  expect(script?.commands.map(command => command.type)).toEqual([
    'displayOpen', 'printText', 'displayClose', 'playCry', 'monSpritePopup', 'setAutoBGTransfer',
  ]);
  expect(printedPrograms(print)).toContain('Route15UpstairsBinocularsText');

  for (let frame = 0; frame < 20; frame++) tick();
  await new Promise(resolve => setTimeout(resolve, 0));
  // The live command's picture: ARTICUNO's front sprite is 7×7 tiles (mon_sprite_popup_pictures.test.ts).
  const live = script!.commands.find(command => command.type === 'monSpritePopup');
  if (live?.type !== 'monSpritePopup') throw new Error('no pop-up command');
  const { picture } = live;
  expect(picture).toEqual({ url: '/gfx/sprites/front/144.png', dimensions: 0x77 });
  const sheet = await loadTileset(picture.url);
  const popup = new MonSpritePopup(picture, new BgTransfer(), () => {});
  const cell = (draw: () => void, x: number, y: number): string => {
    const canvas = captureNative(draw) as unknown as RasterCanvas;
    const pixels: number[] = [];
    for (let py = 0; py < 8; py++) for (let px = 0; px < 8; px++) pixels.push(...canvas.pixel(x * 8 + px, y * 8 + py));
    return pixels.join(',');
  };
  const blank = () => fillRect(0, 0, 160, 144, 0);
  const tile = (id: number, x: number, y: number) => () => { blank(); drawTile(sheet, id, x * 8, y * 8); };
  const paintPopup = () => { blank(); uiTiles.clear(); renderScriptMenu(); };
  expect(cell(paintPopup, 8, 6)).toEqual(cell(tile(popup.sheetTile(8, 6), 8, 6), 8, 6));
  expect(cell(paintPopup, 13, 11)).toEqual(cell(tile(popup.sheetTile(13, 11), 13, 11), 13, 11));
  host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  const popupMapFrame = output.pixels.slice();
  host.drawUiLayer();
  const popupFrame = output.pixels.slice();
  expect(changedPixels(popupMapFrame, popupFrame, 0, 144, (x, y) =>
    x < 48 || x >= 120 || y < 32 || y >= 112)).toBe(0);
  const frameCell = (pixels: Uint8ClampedArray, x: number, y: number): string => {
    const pixelsInCell: number[] = [];
    for (let py = 0; py < 8; py++) for (let px = 0; px < 8; px++) {
      const offset = ((y * 8 + py) * 160 + x * 8 + px) * 4;
      pixelsInCell.push(...pixels.slice(offset, offset + 4));
    }
    return pixelsInCell.join(',');
  };
  expect(frameCell(popupFrame, 8, 6)).toEqual(cell(tile(popup.sheetTile(8, 6), 8, 6), 8, 6));
  expect(frameCell(popupFrame, 13, 11)).toEqual(cell(tile(popup.sheetTile(13, 11), 13, 11), 13, 11));
  tap('b');
  closeTextAndScript();
  expect(textBgTransfer.enabled).toBe(false);

  // The next display turns the transfer back on (DisplayTextIDInit, display_text_id_init.asm:75-76): the right
  // binoculars' text reaches the screen, not just the buffer (note 368 §33).
  await world('Route15Gate2F', 6, 3, []);
  expect(textBgTransfer.enabled).toBe(false);
  host.player.direction = 'up'; pressA(); waitForText('small island');
  for (let frame = 0; frame < 4; frame++) tick();
  expect(textBgTransfer.enabled).toBe(true);
  host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  host.drawUiLayer();
  let inked = 0;
  for (let y = 104; y < 136; y++) for (let x = 8; x < 152; x++) {
    const i = (y * 160 + x) * 4;
    if (output.pixels[i]! < 100 && output.pixels[i + 1]! < 100 && output.pixels[i + 2]! < 100) inked++;
  }
  expect(inked, 'dark text pixels inside the box').toBeGreaterThan(100);
  closeTextAndScript();

  await world('Route15Gate2F', 2, 2, []);
  const criesBefore = events.length;
  host.player.direction = 'left'; pressA();
  for (let frame = 0; frame < 80; frame++) tick();
  expect([host.textBox.active, host.state, events.length]).toEqual([false, 'overworld', criesBefore]);
});

it('records reachable step sets from each outdoor edge, with and without every CUT block removed', async () => {
  const cut = JSON.parse(readFileSync(resolve(data, 'cut_tree_blocks.json'), 'utf8')) as { swaps: { from: number; to: number }[] };
  const replacements = new Map(cut.swaps.map(row => [row.from, row.to]));
  const results: Record<string, { foot: string[]; cut: string[]; adds: number; cuttable: number }> = {};
  for (const name of ['Route13', 'Route14', 'Route15']) {
    await world(name, ...firstEdgeStart(name), []);
    const unionFoot = reachableFromAllEdges(name);
    let cuttable = 0;
    for (let y = 0; y < host.gameMap.height; y++) for (let x = 0; x < host.gameMap.width; x++) {
      const replacement = replacements.get(host.gameMap.getBlock(x, y));
      if (replacement === undefined) continue;
      host.gameMap.replaceBlock(x, y, replacement); cuttable++;
    }
    const unionCut = reachableFromAllEdges(name);
    host.gameMap.clearReplacedBlocks();
    results[name] = { foot: compact(unionFoot), cut: compact(unionCut),
      adds: [...unionCut].filter(cell => !unionFoot.has(cell)).length, cuttable };
  }
  console.info('F1-02 reachable step sets', JSON.stringify(results));
  expect(Object.keys(results)).toEqual(['Route13', 'Route14', 'Route15']);
});
