import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import * as audio from '../audio';
import * as input from '../input';
import { clearFlag, getMapScript, hasFlag, setFlag } from '../events';
import { getActiveScript } from '../script/script_controller';
import { gateUpstairsScriptPrintIfFacingUp } from '../story/gate_upstairs';
import { route16Gate1FScript, ROUTE16_GATE_1F_SCRIPT } from '../story/route16_gate';
import { getTextHandler } from '../story/text_handlers';
import { mapAutoTextBox } from '../text/auto_text_box';
import { joyIgnore } from '../input/joy_ignore';
import { loadFieldMoveData } from '../menus/field_move_data';
import { loadCutData } from './cut';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem } from '../list_state';
import { resolveLastMap, EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import type { CutData } from '../rom/extractors/cut_tree_blocks';
import { clearAlwaysOnBike, getWalkBikeSurfState, isAlwaysOnBike, setAlwaysOnBike, setWalkBikeSurfState } from './bicycle';
import { frameNow, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, until, world, debugSwitches } from '../test/main_battle_rig';
import { clear } from '../renderer';
import { step } from '../test/route7_route8_test_helpers';

const live = host as typeof host & { defeatedTrainers: Set<string> };
const pulse = () => frameNow() % 4 === 0 ? ['a' as const] : [];
function pressUntilRead(button: 'a' | 'b'): void {
  for (let attempt = 0; attempt < 16; attempt++) {
    tick();
    tick([button]);
    const read = input.isPassPressed(button);
    tick();
    if (read) return;
  }
  throw new Error(`${button.toUpperCase()} did not reach an overworld joypad read`);
}
const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const boxText = () => host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ');

function printedPrograms(): { programs: string[]; restore: () => void } {
  const programs: string[] = [];
  const show = host.textBox.show.bind(host.textBox);
  const showSpy = vi.spyOn(host.textBox, 'show').mockImplementation((text, options) => {
    if (options?.program) programs.push(options.program);
    return show(text, options);
  });
  const print = host.textBox.print.bind(host.textBox);
  const printSpy = vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) programs.push(source.program);
    return print(source, options);
  });
  return { programs, restore: () => { showSpy.mockRestore(); printSpy.mockRestore(); } };
}

function routeReachable(start: readonly [number, number]): Set<string> {
  const data = host.gameMap.mapData!;
  const blocked = new Set([
    ...data.warps.map(w => `${w.x},${w.y}`), ...data.npcs.map(n => `${n.x},${n.y}`),
  ]);
  const key = (x: number, y: number) => `${x},${y}`;
  const seen = new Set([key(...start)]), queue: [number, number][] = [[...start]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= host.gameMap.width * 2 || ny < 0 || ny >= host.gameMap.height * 2
        || seen.has(next) || blocked.has(next) || !host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      seen.add(next); queue.push([nx, ny]);
    }
  }
  return seen;
}

function compactReachability(cells: ReadonlySet<string>): string[] {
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
      const end = sorted[i]!; ranges.push(first === end ? `${first}` : `${first}-${end}`); i++;
    }
    return `${y}:${ranges.join(',')}`;
  });
}

function routePath(start: readonly [number, number], goal: readonly [number, number]): ('up' | 'down' | 'left' | 'right')[] | null {
  const data = host.gameMap.mapData!;
  const blocked = new Set(data.npcs.map(n => `${n.x},${n.y}`));
  for (const warp of data.warps) if (warp.x !== goal[0] || warp.y !== goal[1]) blocked.add(`${warp.x},${warp.y}`);
  const key = (x: number, y: number) => `${x},${y}`;
  const previous = new Map<string, { from: string; dir: 'up' | 'down' | 'left' | 'right' }>();
  const queue: [number, number][] = [[...start]], seen = new Set([key(...start)]);
  const choices = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']] as const;
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    if (x === goal[0] && y === goal[1]) break;
    for (const [dx, dy, dir] of choices) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny), from = key(x, y);
      if (nx < 0 || nx >= host.gameMap.width * 2 || ny < 0 || ny >= host.gameMap.height * 2
        || seen.has(next) || blocked.has(next) || !host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      seen.add(next); previous.set(next, { from, dir }); queue.push([nx, ny]);
    }
  }
  let cursor = key(...goal);
  if (!seen.has(cursor)) return null;
  const path: ('up' | 'down' | 'left' | 'right')[] = [];
  while (cursor !== key(...start)) {
    const edge = previous.get(cursor)!;
    path.push(edge.dir); cursor = edge.from;
  }
  return path.reverse();
}

async function useCut(): Promise<void> {
  host.player.direction = 'up';
  setBattleAndStartSavedMenuItem(1);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick();
  tick(['a']);
  for (let i = 0; i < 24; i++) tick();
  expect(host.state).toBe('party_menu');
  tick(['a']);
  for (let i = 0; i < 3; i++) tick();
  for (let i = 0; i < 2; i++) tick();
  tick(['a']);
  expect(host.state).toBe('cut');
  until(() => host.state === 'overworld', pulse, 1500);
}

function tap(button: 'a' | 'b' | 'right' | 'left' | 'up' | 'down'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}

function useFieldFluteFromStart(): void {
  host.bag.items = [{ id: 'POKE_FLUTE', count: 1 }];
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick();
  tap('a');
  for (let i = 0; i < 16; i++) tick();
  tap('a');
  for (let i = 0; i < 3; i++) tick();
  tap('a');
  expect(host.state).toBe('item_menu');
}

function waitForText(contains: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (!host.textBox.active) {
      if (host.state === 'item_menu') tap('a');
      else tick();
      continue;
    }
    if (host.textBox.isWaitingForInput) {
      tick(); tick(); tick();
      if (boxText().toLowerCase().includes(contains.toLowerCase())) return;
      tap('a');
    } else tick();
  }
  throw new Error(`text did not show ${contains}; state=${host.state}; active=${host.textBox.active}; text=${boxText()}`);
}

function finishFluteText(): void {
  for (let frame = 0; frame < 5000 && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) { tick(); tick(); tick(); tap('a'); }
    else tick();
  }
  expect(host.state).toBe('overworld');
  expect(host.textBox.active).toBe(false);
}

function closeText(): void {
  for (let frame = 0; frame < 3000 && (host.textBox.active || getActiveScript() || host.state !== 'overworld'); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  expect(host.textBox.active).toBe(false);
  expect([host.state, getActiveScript()]).toEqual(['overworld', null]);
}

function closeOneText(): void {
  for (let frame = 0; frame < 2000 && host.textBox.active; frame++) {
    if (host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  expect(host.textBox.active).toBe(false);
}

function waitForProgram(programs: readonly string[], program: string): void {
  for (let frame = 0; frame < 1200 && !programs.includes(program); frame++) tick();
  if (!programs.includes(program))
    throw new Error(`program did not print ${program}; captured=${JSON.stringify(programs)}; box=${boxText()}; state=${host.state}; bagBike=${host.bag.getCount('BICYCLE')}`);
}

beforeAll(async () => { await loadMainBattleRig(); await loadFieldMoveData(); await loadCutData(); });
beforeEach(() => {
  resetMainBattleRig(); live.defeatedTrainers.clear();
  for (const flag of ['BADGE_2', 'BEAT_ROUTE16_SNORLAX', 'EVENT_BEAT_ROUTE16_SNORLAX', 'EVENT_FIGHT_ROUTE16_SNORLAX']) clearFlag(flag);
  debugSwitches.noEncounters = true;
});
afterEach(() => { setWalkBikeSurfState(0); clearAlwaysOnBike(); debugSwitches.noEncounters = false; host.reset(); vi.restoreAllMocks(); });

describe('E1 checkpoint-02 Route 16 gate extraction and texts', () => {
  it('extracts the two gates, their exact warps, object order and all source text pointers', () => {
    const one = map('Route16Gate1F'), two = map('Route16Gate2F');
    expect(EXTRACTABLE_MAPS.Route16Gate1F).toBe(0xba);
    expect(EXTRACTABLE_MAPS.Route16Gate2F).toBe(0xbb);
    expect([one.width, one.height, one.tileset, one.borderBlock]).toEqual([4, 7, 'GATE', 0x0a]);
    expect([two.width, two.height, two.tileset, two.borderBlock]).toEqual([4, 4, 'GATE', 0x0a]);
    expect(one.warps).toEqual([
      { x: 0, y: 8, destMap: 'Route16', destWarpId: 0 }, { x: 0, y: 9, destMap: 'Route16', destWarpId: 1 },
      { x: 7, y: 8, destMap: 'Route16', destWarpId: 2 }, { x: 7, y: 9, destMap: 'Route16', destWarpId: 2 },
      { x: 0, y: 2, destMap: 'Route16', destWarpId: 4 }, { x: 0, y: 3, destMap: 'Route16', destWarpId: 5 },
      { x: 7, y: 2, destMap: 'Route16', destWarpId: 6 }, { x: 7, y: 3, destMap: 'Route16', destWarpId: 7 },
      { x: 6, y: 12, destMap: 'Route16Gate2F', destWarpId: 0 },
    ]);
    expect(one.npcs.map(n => [n.id, n.x, n.y, n.movement, n.direction, n.textId])).toEqual([
      ['guard', 4, 5, 'stay', 'down', 1], ['gambler', 4, 3, 'stay', undefined, 2],
    ]);
    expect(two.warps).toEqual([{ x: 7, y: 7, destMap: 'Route16Gate1F', destWarpId: 8 }]);
    expect(two.signs.map(s => [s.x, s.y, s.textId, s.text])).toEqual([
      [1, 2, 3, 'Looked into the\nbinoculars.\fIt\'s CELADON DEPT.\nSTORE!'],
      [6, 2, 4, 'Looked into the\nbinoculars.\fThere\'s a long\npath over water!'],
    ]);
    expect(two.npcs.map(n => [n.id, n.x, n.y, n.movement, n.walkDir, n.textId])).toEqual([
      ['little_boy', 4, 2, 'stay', undefined, 1], ['little_girl', 2, 5, 'walk', 'left_right', 2],
    ]);
    expect(resolveLastMap('Route16Gate1F')).toBe('Route16');
    expect(map('Route16').warps.slice(0, 8).every(w => w.destMap === 'Route16Gate1F')).toBe(true);
    expect(map('Route16').warps[8]).toMatchObject({ x: 7, y: 5, destMap: 'Route16FlyHouse' });
    const debug = readFileSync('src/debug.ts', 'utf8');
    expect(debug).toContain("{ label: 'Route 16 Gate 1F', map: 'Route16Gate1F', warpId: 0 }");
    expect(debug).toContain("{ label: 'Route 16 Gate 2F', map: 'Route16Gate2F', warpId: 0 }");
  });

  it('ports the shared upstairs binocular helper: only UP prints and waits', () => {
    const ctx = (facing: 'up' | 'down' | 'left' | 'right') => ({
      hasFlag: () => false, bag: host.bag, ownedCount: 0, facing, step: { x: 1, y: 1 }, party: [], textId: 3,
    });
    expect(gateUpstairsScriptPrintIfFacingUp(ctx('up'), 'Route16Gate2FLeftBinocularsText.Text')).toEqual([
      { type: 'displayOpen', autoBox: false, spriteIndex: 3 },
      { type: 'printText', program: 'Route16Gate2FLeftBinocularsText.Text', box: 'new' },
      { type: 'displayClose', outerWait: true },
    ]);
    for (const facing of ['down', 'left', 'right'] as const)
      expect(gateUpstairsScriptPrintIfFacingUp(ctx(facing), 'Route16Gate2FLeftBinocularsText.Text')).toEqual([]);
    expect(mapAutoTextBox('Route16Gate2F')).toBe(false);
    expect(getTextHandler('Route16Gate2F', 3)).toBeDefined();
    expect(getTextHandler('Route16Gate2F', 4)).toBeDefined();
  });

  it('emits exactly zero, one, two and three simulated UP presses for stop rows 7 through 10', () => {
    host.bag.items = [];
    for (const y of [7, 8, 9, 10]) {
      const commands = route16Gate1FScript(ROUTE16_GATE_1F_SCRIPT.DEFAULT, host.bag, 4, y, {
        hasFlag: () => false, bag: host.bag, ownedCount: 0, facing: 'up', step: { x: 4, y }, party: [], textId: 3,
      });
      expect(commands?.filter(command => command.type === 'pushPlayer').map(command => command.type === 'pushPlayer' ? command.direction : null))
        .toEqual(Array(y - 7).fill('up'));
    }
  });
});

describe('E1 checkpoint-02 live Route 16 gate', () => {
  it.each([7, 8, 9, 10])('without BICYCLE the stop at (4,%i) says wait, presses UP to row 7, then pushes RIGHT', async y => {
    const print = host.textBox.print.bind(host.textBox);
    const capture = printedPrograms();
    const masksAtNoPedestrians: string[] = [];
    vi.spyOn(host.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source && source.program === '_Route16Gate1FGuardNoPedestriansAllowedText') masksAtNoPedestrians.push(joyIgnore());
      if ('program' in source) capture.programs.push(source.program);
      return print(source, options);
    });
    await world('Route16Gate1F', 4, y, []);
    const ys = new Set([y]);
    for (let i = 0; i < 12000 && !(capture.programs.includes('Route16Gate1FGuardWaitUpText')
      && capture.programs.includes('_Route16Gate1FGuardNoPedestriansAllowedText')
      && !getActiveScript() && getMapScript('Route16Gate1F') === 0 && joyIgnore() === 'none'); i++) {
      tick(pulse()); ys.add(host.player.mapStepY); await Promise.resolve();
    }
    expect(host.state).toBe('overworld');
    expect(capture.programs).toContain('Route16Gate1FGuardWaitUpText');
    expect(capture.programs).toContain('_Route16Gate1FGuardNoPedestriansAllowedText');
    expect([...ys].filter(row => row < y && row >= 7).length).toBe(y - 7);
    expect(masksAtNoPedestrians).toEqual([y === 7 ? 'none' : 'dpad']);
    expect(at()).toEqual(['Route16Gate1F', 5, 7]);
    expect([getMapScript('Route16Gate1F'), joyIgnore()]).toEqual([ROUTE16_GATE_1F_SCRIPT.DEFAULT, 'none']);
  });

  it('a BICYCLE in the bag bypasses all four stops and the two gate corridors work in both directions', async () => {
    const capture = printedPrograms();
    for (const y of [7, 8, 9, 10]) {
      await world('Route16Gate1F', 4, y, []);
      host.bag.items = [{ id: 'BICYCLE', count: 1 }];
      for (let i = 0; i < 90; i++) tick();
      expect(at()).toEqual(['Route16Gate1F', 4, y]);
      expect(getMapScript('Route16Gate1F')).toBe(ROUTE16_GATE_1F_SCRIPT.DEFAULT);
      expect(capture.programs).not.toContain('Route16Gate1FGuardWaitUpText');
    }

    host.bag.items = [{ id: 'BICYCLE', count: 1 }];
    await world('Route16', 25, 10, []);
    host.bag.items = [{ id: 'BICYCLE', count: 1 }];
    await step('left');
    expect(at()).toEqual(['Route16Gate1F', 7, 8]);
    for (let i = 0; i < 7; i++) await step('left');
    expect(at()).toEqual(['Route16', 17, 10]);
    await world('Route16', 16, 10, []);
    host.bag.items = [{ id: 'BICYCLE', count: 1 }];
    await step('right');
    expect(at()).toEqual(['Route16Gate1F', 0, 8]);
    for (let i = 0; i < 7; i++) await step('right');
    expect(at()).toEqual(['Route16', 24, 10]);
  });

  it('the guard talk selects both bicycle texts and the gambler uses text 2', async () => {
    const capture = printedPrograms();
    expect(getTextHandler('Route16Gate1F', 1)).toBeDefined();
    await world('Route16Gate1F', 4, 6, []);
    host.player.direction = 'up';
    pressUntilRead('a');
    waitForProgram(capture.programs, '_Route16Gate1FGuardNoPedestriansAllowedText');
    expect(capture.programs).toContain('_Route16Gate1FGuardNoPedestriansAllowedText');
    closeText();

    await world('Route16Gate1F', 4, 6, []);
    host.bag.items = [{ id: 'BICYCLE', count: 1 }]; host.player.direction = 'up';
    pressUntilRead('a');
    waitForProgram(capture.programs, '_Route16Gate1FGuardCyclingRoadExplanationText');
    expect(capture.programs).toContain('_Route16Gate1FGuardCyclingRoadExplanationText');
    closeText();

    await world('Route16Gate1F', 4, 4, []);
    host.player.direction = 'up';
    pressUntilRead('a');
    until(() => host.textBox.active && boxText().includes("How'd you get in?"), () => [], 1200);
    until(() => host.textBox.isTextComplete && boxText().includes('Good effort!'), () => [], 1200);
    expect(boxText()).toContain('Good effort!');
    closeText();
  });

  it('entering the west door without a BICYCLE in the bag still triggers the guard and pushes right', async () => {
    const capture = printedPrograms();
    await world('Route16', 16, 10, []);
    expect(host.bag.getCount('BICYCLE')).toBe(0);
    await step('right');
    expect(at()).toEqual(['Route16Gate1F', 0, 8]);
    for (let i = 0; i < 4; i++) await step('right');
    waitForProgram(capture.programs, 'Route16Gate1FGuardWaitUpText');
    closeOneText();
    waitForProgram(capture.programs, '_Route16Gate1FGuardNoPedestriansAllowedText');
    closeText();
    expect(capture.programs).toContain('_Route16Gate1FGuardNoPedestriansAllowedText');
    expect(at()).toEqual(['Route16Gate1F', 5, 7]);
    until(() => getMapScript('Route16Gate1F') === ROUTE16_GATE_1F_SCRIPT.DEFAULT && joyIgnore() === 'none', () => [], 1200);
    until(() => !getActiveScript(), () => [], 1200);
    expect([getMapScript('Route16Gate1F'), joyIgnore()]).toEqual([ROUTE16_GATE_1F_SCRIPT.DEFAULT, 'none']);
  });

  it('prints both 2F people and the binoculars only while facing UP', async () => {
    const capture = printedPrograms();
    await world('Route16Gate2F', 4, 3, []);
    host.player.direction = 'up'; pressUntilRead('a');
    waitForProgram(capture.programs, 'Route16Gate2FLittleBoyText.Text');
    expect(capture.programs).toContain('Route16Gate2FLittleBoyText.Text');
    closeText();

    await world('Route16Gate2F', 2, 6, []);
    host.player.direction = 'up'; pressUntilRead('a');
    waitForProgram(capture.programs, 'Route16Gate2FLittleGirlText.Text');
    expect(capture.programs).toContain('Route16Gate2FLittleGirlText.Text');
    closeText();

    for (const [x, program] of [[1, 'Route16Gate2FLeftBinocularsText.Text'], [6, 'Route16Gate2FRightBinocularsText.Text']] as const) {
      await world('Route16Gate2F', x, 3, []); host.player.direction = 'up';
      pressUntilRead('a');
      waitForProgram(capture.programs, program);
      expect(capture.programs).toContain(program);
      until(() => host.textBox.isWaitingForInput, pulse, 2000);
      expect(host.textBox.active).toBe(true);
      // PrintText's MESSAGE_BOX is on screen: the text box rows differ from the map drawn alone.
      expect(host.textBox.saveScreen().border).toBe(true);
      clear();
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      const mapOnly = output.pixels.slice();
      host.drawUiLayer();
      let changed = 0;
      for (let i = 96 * 160 * 4; i < 144 * 160 * 4; i += 4)
        if (mapOnly[i] !== output.pixels[i] || mapOnly[i + 1] !== output.pixels[i + 1] || mapOnly[i + 2] !== output.pixels[i + 2]) changed++;
      expect(changed, `${program} box pixels`).toBeGreaterThan(1000);
      closeText();
    }

    const sfx = vi.spyOn(audio, 'playSFX');
    await world('Route16Gate2F', 1, 1, []); host.player.direction = 'down';
    const before = capture.programs.length;
    pressUntilRead('a');
    expect(capture.programs).toHaveLength(before);
    expect(host.textBox.active).toBe(false);
    expect(host.state).toBe('overworld');
    expect(sfx).not.toHaveBeenCalled();
  });

  it('preserves the source Cut barriers, proves the live CUT and walks through the upper door', async () => {
    const route = map('Route16'), data = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as CutData;
    expect(data.swaps).toContainEqual({ from: 0x60, to: 0x6e });
    expect(data.swaps).toContainEqual({ from: 0x0b, to: 0x0a });
    expect(route.blocks[4 * route.width + 17]).toBe(0x60);
    expect([1, 2].flatMap(y => [14, 15, 16, 17].map(x => route.blocks[y * route.width + x]))).toEqual(Array(8).fill(0x0b));
    await world('Route16', 39, 10, []);
    const without = routeReachable([39, 10]);
    expect([...without].sort()).toEqual(Array.from({ length: 13 }, (_, i) => `${27 + i},10`).sort());
    expect(without.has('24,4')).toBe(false);
    expect(without.has('24,5')).toBe(false);

    const cutter = mon(25, 100); cutter.moves = [{ id: 'CUT', pp: 15, maxPp: 15 }];
    await world('Route16', 34, 10, [cutter]);
    setFlag('BADGE_2'); host.player.direction = 'up';
    await useCut();
    expect(host.gameMap.getBlock(17, 4)).toBe(0x6e);
    const withCut = routeReachable([39, 10]);
    expect(compactReachability(withCut)).toEqual([
      '2:24-35', '3:24-35', '4:25-35', '5:25-35', '6:24-35', '7:24-35', '8:24-34', '9:34', '10:27-39',
    ]);
    const path = routePath([34, 10], [25, 4]);
    expect(path, 'Cut must open the upper gate approach at (25,4)').not.toBeNull();
    for (const dir of path!) await step(dir);
    expect(at()).toEqual(['Route16', 25, 4]);
    await step('left');
    expect(at()).toEqual(['Route16Gate1F', 7, 2]);
  });

  it('opens Route 16 south into Route 17 and walks through the Fly House door', async () => {
    expect(map('Route16').connections).toEqual([
      { direction: 'south', mapName: 'Route17', offset: 0 },
      { direction: 'east', mapName: 'CeladonCity', offset: -4 },
    ]);
    await world('Route16', 10, 16, []);
    const trace: string[] = [];
    for (let i = 0; i < 90 && (host.gameMap.mapData?.name !== 'Route17' || host.state !== 'overworld'); i++) {
      tick(['down']);
      for (let settle = 0; settle < 50 && host.state !== 'overworld'; settle++)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
      trace.push(`${i + 1}: map=${host.gameMap.mapData?.name} step=${host.player.mapStepX},${host.player.mapStepY}` +
        ` pixel=${host.player.x},${host.player.y} moving=${host.player.isMoving} boundary=${host.player.mapScriptBoundary}` +
        ` state=${host.state} downWalkable=${host.gameMap.isWalkable(host.player.tileX, host.player.tileY + 2)}`);
    }
    expect(host.gameMap.mapData?.name, trace.join('\n')).toBe('Route17');
    expect(host.player.mapStepY).toBeGreaterThanOrEqual(0);
    expect(host.player.mapStepY).toBeLessThan(18);
    setWalkBikeSurfState(1); host.player.syncBikeSprite();
    for (let i = 0; i < 90; i++) tick(['down']);
    expect(host.gameMap.mapData?.name).toBe('Route17');
    expect(host.player.mapStepY).toBeGreaterThan(0);
    expect(host.player.mapStepY).toBeLessThan(36);
    setWalkBikeSurfState(0); host.player.syncBikeSprite();

    // Start at the actual upper gate west door. Walk the route in the checkpoint brief to (7,5).
    await world('Route16Gate1F', 1, 2, []);
    await step('left');
    expect(at()).toEqual(['Route16', 17, 4]);
    await step('left');
    await step('down'); await step('down');
    for (let i = 0; i < 9; i++) await step('left');
    expect(at()).toEqual(['Route16', 7, 6]);
    await step('up');
    expect(at()).toEqual(['Route16FlyHouse', 2, 7]);
    for (let i = 0; i < 3; i++) await step('up');
    expect(at()).toEqual(['Route16FlyHouse', 2, 4]);
    const capture = printedPrograms();
    pressUntilRead('a'); // the girl, straight ahead
    until(() => capture.programs.includes('Route16FlyHouseBrunetteGirlReceivedHM02Text'), pulse, 3000); // two pages of A
    expect(capture.programs[0]).toBe('Route16FlyHouseBrunetteGirlText');
    closeText();
    until(() => !getActiveScript(), pulse, 1200);
    expect([host.bag.getCount('HM02'), hasFlag('GOT_HM02')]).toEqual([1, true]);
    for (let i = 0; i < 3; i++) await step('down'); // Down still held on the mat leaves at once
    expect(at()).toEqual(['Route16', 7, 6]);
  });

  it('talks to the Fly House Fearow with A', async () => {
    const capture = printedPrograms();
    await world('Route16FlyHouse', 6, 5, []);
    host.player.direction = 'up'; pressUntilRead('a');
    waitForProgram(capture.programs, 'Route16FlyHouseFearowText');
    until(() => host.textBox.isTextComplete, pulse, 1200);
    expect(boxText()).toContain('FEAROW: Kyueen!');
  });

  it('saves and continues from the stable first-floor and second-floor gate states', async () => {
    const previous = globalThis.localStorage, values = new Map<string, string>();
    globalThis.localStorage = {
      getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); },
      removeItem: key => { values.delete(key); }, clear: () => values.clear(), key: () => null, length: 0,
    } as Storage;
    try {
      for (const [name, x, y] of [['Route16Gate1F', 4, 6], ['Route16Gate2F', 3, 4]] as const) {
        await world(name, x, y, []);
        host.writeSave(); host.reset(); await host.loadSavedGame();
        expect(at()).toEqual([name, x, y]);
        expect([getMapScript(name), joyIgnore()]).toEqual([0, 'none']);
      }
    } finally { globalThis.localStorage = previous; }
  });

  it('engages Biker 1 after walking through the gate west door', async () => {
    const bag = [{ id: 'BICYCLE', count: 1 }];
    const music = vi.spyOn(audio, 'playDefaultMusic').mockImplementation(() => true);
    await world('Route16Gate1F', 1, 8, [mon()]); host.bag.items = bag;
    await step('left');
    expect(at()).toEqual(['Route16', 17, 10]);
    expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet, host.pikachuFollower.visible])
      .toEqual([true, 1, true, false]);
    expect(music).toHaveBeenCalledWith('bikeriding');
    expect(compactReachability(routeReachable([17, 10]))).toEqual([
      '10:1-5,7-17', '11:1-8,10-16', '12:1-2,4-10,12-16,18-23', '13:1-13,15-23',
      '14:1-11', '15:1-11', '16:1-11', '17:1-4,6-11',
    ]);
    await step('left'); await step('down'); await step('down');
    until(() => host.state === 'battle', pulse, 7000);
    expect(host.ow.engagedNpc?.data.id).toBe('biker1');
  });

  it('does not force the bike on the upper west door', async () => {
    await world('Route16Gate1F', 1, 2, []);
    await step('left');
    expect(at()).toEqual(['Route16', 17, 4]);
    expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet]).toEqual([false, 0, false]);
  });

  it('dismounts on entering the GATE tileset before Route16Gate1F clears the bit', async () => {
    await world('Route16Gate1F', 1, 8, []);
    await step('left');
    const trace: string[] = [];
    for (let i = 0; i < 4 && host.gameMap.mapData?.name === 'Route16'; i++) {
      const before = at();
      await step('right');
      trace.push(`${before.join(',')} --right--> ${at().join(',')}` +
        ` walkable=${host.gameMap.isWalkable(host.player.tileX, host.player.tileY)}` +
        ` warpHere=${JSON.stringify(host.gameMap.getWarpAt(host.player.tileX, host.player.tileY))}` +
        ` rightCarpet=${host.gameMap.isExtraWarpTileInFrontOfPlayer(host.player.tileX, host.player.tileY, 'right')}` +
        ` state=${host.state} doorExit=${host.ow.doorExitStep}`);
    }
    expect(at(), trace.join('\n')).toEqual(['Route16Gate1F', 0, 8]);
    expect([isAlwaysOnBike(), getWalkBikeSurfState(), host.player.showsBikeSheet]).toEqual([false, 0, false]);
  });

  it('clears BIT_ALWAYS_ON_BIKE on every Route16Gate1F script dispatch', async () => {
    await world('Route16Gate1F', 4, 6, []);
    setAlwaysOnBike(true);
    expect(isAlwaysOnBike()).toBe(true);
    for (let i = 0; i < 8; i++) tick();
    expect(isAlwaysOnBike()).toBe(false);
    expect(getWalkBikeSurfState()).toBe(0);
  });

  it('engages Biker 6 at the four-tile sight range', async () => {
    await world('Route16', 7, 12, [mon()]);
    until(() => host.state === 'battle', pulse, 7000);
    expect([getMapScript('Route16'), host.ow.engagedNpc?.data.id]).toEqual([2, 'biker6']); // (3,12), range 4.
  });

  it('does not engage Biker 6 from the fifth tile: it is off-screen there (Claude\'s close-out, Grok low 2)', async () => {
    // The player sprite stands four tiles from the screen's left edge, so a trainer five tiles to the
    // left fails TrainerEngage's on-screen check whatever its range: a range of 5 still passes here.
    // The header's range 4 is pinned by the extraction tests.
    await world('Route16', 8, 12, [mon()]);
    for (let i = 0; i < 600; i++) { tick(); await Promise.resolve(); }
    expect([host.state, getMapScript('Route16'), host.ow.engagedNpc ?? null]).toEqual(['overworld', 0, null]);
  });

  it('walks the stairs between the gate floors both ways (Claude\'s close-out, Grok low 3)', async () => {
    await world('Route16Gate1F', 6, 11, []);
    host.bag.items = [{ id: 'BICYCLE', count: 1 }];
    await step('down');
    for (let i = 0; i < 60; i++) { tick(); await Promise.resolve(); }
    expect(at()).toEqual(['Route16Gate2F', 7, 7]);
    await step('left');
    expect(at()).toEqual(['Route16Gate2F', 6, 7]);
    await step('right');
    for (let i = 0; i < 60; i++) { tick(); await Promise.resolve(); }
    expect(at()).toEqual(['Route16Gate1F', 6, 12]);
    expect(host.state).toBe('overworld');
  });

  it('blocks Snorlax from (25,10) and uses the real POKé FLUTE menu there to wake it', async () => {
    await world('Route16', 25, 10, [mon()]);
    await step('right');
    expect(at()).toEqual(['Route16', 25, 10]);

    let fluteActive = false;
    vi.spyOn(audio, 'playMusicSfx').mockImplementation(() => { fluteActive = true; return Promise.resolve(); });
    vi.spyOn(audio, 'isAudioChannelActive').mockImplementation(channel => channel === 3 && fluteActive);
    useFieldFluteFromStart();
    waitForText('played the');
    expect(hasFlag('EVENT_FIGHT_ROUTE16_SNORLAX')).toBe(false);
    tick(['a']);
    fluteActive = false;
    finishFluteText();
    expect(hasFlag('EVENT_FIGHT_ROUTE16_SNORLAX')).toBe(true);
    until(() => host.state === 'battle', pulse, 12000);
    expect(host.session?.state.wEnemyMonLevel).toBe(30);
  });
});
