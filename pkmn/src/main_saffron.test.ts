import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: {
  getItem: () => null, setItem() {}, removeItem() {},
} }));
import { readFileSync } from 'node:fs';
import type { Direction, MapData } from './core';
import { getMapMusic } from './main';
import * as audio from './audio';
import * as input from './input';
import { clearFlag, hasFlag, restoreStatusFlags1, setFlag, setStatusFlag1 } from './events';
import { BAG_ITEM_CAPACITY, getAllItemIds } from './items';
import { getMapPalette } from './renderer/palettes';
import { getActiveScript, getMartTiles } from './script/script_controller';
import { TextBox } from './text/textbox';
import { isObjectHidden, hideObject, showObject, toggleableObjectIndex } from './overworld/toggleable_objects';
import { updateSprites } from './overworld/sprites';
import { getTownVisitedFlags, hasTownBeenVisited, restoreTownVisitedFlags } from './overworld/town_visited';
import { createPokemon } from './battle/data';
import { setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { mapTextCall } from './text/map_text_calls';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK } from './story/saffron_gate';

const DATA = 'data/maps';
const map = (name: string): MapData => JSON.parse(readFileSync(`${DATA}/${name}.json`, 'utf8')) as MapData;
const textProgram = (mapName: string, textId: number) => {
  const call = mapTextCall(mapName, textId);
  return call?.call === 'text' ? call.program : undefined;
};
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const activeCommand = () => {
  const script = getActiveScript();
  return script?.commands[script.index];
};
const saveData = new Map<string, string>();
let previousStorage: Storage | undefined;
const installMemoryStorage = (): void => {
  previousStorage = globalThis.localStorage;
  saveData.clear();
  globalThis.localStorage = {
    getItem: (key: string) => saveData.get(key) ?? null,
    setItem: (key: string, value: string) => { saveData.set(key, value); },
    removeItem: (key: string) => { saveData.delete(key); },
    clear: () => saveData.clear(), key: (index: number) => [...saveData.keys()][index] ?? null,
    get length() { return saveData.size; },
  } as Storage;
};

function pressA(): void {
  for (let attempt = 0; attempt < 64; attempt++) {
    tick(); tick(['a']);
    if (host.textBox.active || getActiveScript()) return;
    tick();
  }
  throw new Error(`A did not start at ${at().join(',')} state=${host.state} text=${text()}`);
}
function tap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}
function heldTap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick([button]); tick(); tick();
}
async function holdUntilMap(dir: Direction, mapName: string, limit = 180): Promise<void> {
  const start = host.gameMap.mapData?.name;
  for (let frame = 0; frame < limit && host.gameMap.mapData?.name !== mapName; frame++) {
    tick([dir]);
    await Promise.resolve();
  }
  for (let frame = 0; frame < 240 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) {
    tick(); await Promise.resolve();
  }
  if (host.gameMap.mapData?.name !== mapName && start !== mapName)
    throw new Error(`held ${dir} did not leave ${start}; trace ended at ${at().join(',')}`);
}
function pulseUntil(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right', done: () => boolean, limit = 5000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (done()) return;
    tick(); tick([button]);
    if (done()) return;
    tick();
  }
  throw new Error(`${button} did not reach target: state=${host.state} text=${text()} command=${activeCommand()?.type}`);
}
function waitForProgram(spy: ReturnType<typeof vi.spyOn>, program: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    const found = (spy.mock.calls as unknown as [unknown][]).some(([source]) => source && typeof source === 'object'
      && 'program' in source && source.program === program);
    if (found) return;
    tick();
  }
  throw new Error(`${program} did not print at ${at().join(',')} state=${host.state} text=${text()}`);
}
function waitForPrompt(limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) return;
    tick();
  }
  throw new Error(`text prompt did not appear: state=${host.state} text=${text()}`);
}
function waitForText(phrase: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && text().toLowerCase().includes(phrase.toLowerCase())) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else tick();
  }
  throw new Error(`text '${phrase}' missing at ${at().join(',')} state=${host.state} text=${text()}`);
}
function waitForCommand(type: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (activeCommand()?.type === type) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else tick();
  }
  throw new Error(`command ${type} missing at ${at().join(',')} state=${host.state} text=${text()}`);
}
function finishText(limit = 5000, onFrame?: () => void): void {
  for (let frame = 0; frame < limit && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      if (!onFrame) tap('a');
      else {
        while (frameNow() % 4 !== 0) { tick(); onFrame(); }
        tick(['a']); onFrame();
        tick(); onFrame(); tick(); onFrame(); tick(); onFrame();
      }
    } else { tick(); onFrame?.(); }
  }
  expect([host.state, host.textBox.active]).toEqual(['overworld', false]);
  for (let frame = 0; frame < 4; frame++) tick();
  expect([getActiveScript(), input.joyHeldAtRead()]).toEqual([null, 0]);
}
async function proveControlAndStep(): Promise<void> {
  expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]);
  const x = host.player.mapStepX, y = host.player.mapStepY;
  const candidates = [
    ['up', x, y - 1], ['down', x, y + 1], ['left', x - 1, y], ['right', x + 1, y],
  ] as const;
  const people = host.overworldDeps().npcs;
  const move = candidates.find(([, nx, ny]) => host.gameMap.isWalkable(nx * 2, ny * 2)
    && !host.gameMap.getWarpAt(nx * 2, ny * 2)
    && !people.some(person => !person.hidden && person.mapStepX === nx && person.mapStepY === ny));
  expect(move, `a clear step from ${at().join(',')}`).toBeDefined();
  if (!move) return;
  await step(move[0]);
  expect(at()).not.toEqual([host.gameMap.mapData?.name, x, y]);
  for (let frame = 0; frame < 4; frame++) tick();
  expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]);
}
function chooseYesNo(answer: 'yes' | 'no'): void {
  const isChoice = () => activeCommand()?.type === 'yesNoChoice';
  const direction = answer === 'yes' ? 'up' : 'down';
  for (let frame = 0; frame < 12 && isChoice(); frame++) { tick(); tick([direction]); tick(); }
  pulseUntil('a', () => !isChoice(), 160);
}
function printedPrograms(spy: ReturnType<typeof vi.spyOn>): string[] {
  return (spy.mock.calls as unknown as [unknown][]).flatMap(([source]) => source && typeof source === 'object'
    && 'program' in source && typeof source.program === 'string' ? [source.program] : []);
}
function place(x: number, y: number, facing: Direction): void {
  host.player.setTilePosition(2 * x, 2 * y);
  host.player.direction = facing;
  host.ow.doorExitStep = false;
  host.ow.justWarped = false;
  updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
}
function toggle(mapName: string, objectId: number): number {
  const index = toggleableObjectIndex(mapName, objectId);
  if (index === null) throw new Error(`${mapName} object ${objectId} has no toggle row`);
  return index;
}
function liveNpc(id: string) {
  const npc = host.overworldDeps().npcs.find(person => person.data.id === id);
  if (!npc) throw new Error(`missing live NPC ${host.gameMap.mapData?.name}:${id}`);
  return npc;
}
function approachNpc(id: string): [number, number, Direction] {
  const target = liveNpc(id), x = target.mapStepX, y = target.mapStepY;
  const candidates: [number, number, Direction][] = [
    [x, y - 1, 'down'], [x, y + 1, 'up'], [x - 1, y, 'right'], [x + 1, y, 'left'],
  ];
  const others = host.overworldDeps().npcs.filter(person => person !== target && !person.hidden);
  const result = candidates.find(([sx, sy]) => host.gameMap.isWalkable(sx * 2, sy * 2)
    && !host.gameMap.getWarpAt(sx * 2, sy * 2)
    && !others.some(person => person.mapStepX === sx && person.mapStepY === sy));
  if (!result) throw new Error(`no live approach to ${host.gameMap.mapData?.name}:${id} (${x},${y})`);
  return result;
}
async function talkNpc(mapName: string, id: string, expectedProgram: string, expectedText?: string): Promise<void> {
  await world(mapName, 1, 1, []);
  const spot = approachNpc(id);
  place(spot[0], spot[1], spot[2]);
  const print = vi.spyOn(TextBox.prototype, 'print');
  pressA();
  if (expectedProgram.startsWith('_') || expectedProgram === 'NurseChanseyText') {
    waitForProgram(print, expectedProgram);
    expect(print).toHaveBeenCalled();
  }
  if (expectedText) {
    waitForText(firstWords(expectedText));
    readPages(expectedText);
  } else finishText();
}
function fillBag(excluding = 'TM29'): void {
  host.bag.items = [];
  for (const id of getAllItemIds().filter(item => item !== excluding)) {
    if (!host.bag.add(id)) break;
  }
  expect(host.bag.items).toHaveLength(BAG_ITEM_CAPACITY);
}
function pressAtSign(x: number, y: number, facing: Direction): void {
  place(x, y, facing);
  pressA();
}
function pressAFrame(): number {
  for (let attempt = 0; attempt < 64; attempt++) {
    tick();
    const pressedAt = frameNow() + 1;
    tick(['a']);
    if (host.textBox.active || getActiveScript()) return pressedAt;
    tick();
  }
  throw new Error(`A did not start at ${at().join(',')} state=${host.state}`);
}
function waitForFirstLetter(startFrame: number, limit = 1000): number {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && text().trim()) return frameNow() - startFrame;
    tick();
  }
  throw new Error(`first letter did not appear at ${at().join(',')} state=${host.state}`);
}
function firstWords(value: string): string {
  return value.split(/[\n\f]/, 1)[0]!.trim().split(/\s+/).slice(0, 2).join(' ');
}
function visiblePage(): string {
  return host.textBox.saveScreen().buffer.slice(20, 100)
    .map((_, index, chars) => index % 20 === 0 ? chars.slice(index, index + 20).join('').trim() : '')
    .filter(Boolean).join('\n').replace(/▼/g, '').trim();
}
function normalizedLines(value: string): string[] {
  return value.split(/[\n\f]/).map(line => line.trim()).filter(Boolean);
}
function readPages(expected: string, limit = 5000): void {
  const snapshots: string[][] = [];
  for (let frame = 0; frame < limit && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      const current = visiblePage().split('\n').filter(Boolean);
      if (JSON.stringify(current) !== JSON.stringify(snapshots[snapshots.length - 1])) snapshots.push(current);
      tap('a');
    } else tick();
  }
  expect([host.state, host.textBox.active]).toEqual(['overworld', false]);
  const lines: string[] = [];
  for (const current of snapshots) {
    let overlap = Math.min(lines.length, current.length);
    while (overlap > 0 && lines.slice(-overlap).some((line, index) => line !== current[index])) overlap--;
    lines.push(...current.slice(overlap));
  }
  expect(lines).toEqual(normalizedLines(expected));
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  installMemoryStorage();
  restoreTownVisitedFlags(0);
  clearFlag('EVENT_BEAT_SILPH_CO_GIOVANNI');
});
afterEach(() => {
  host.reset();
  if (previousStorage) globalThis.localStorage = previousStorage;
  vi.restoreAllMocks();
});

it('crosses all four Saffron route links both ways and keeps the two blocked edge rows closed', async () => {
  const trace: string[] = [];
  const crossings = [
    ['Route6', 10, 0, 'up', 'SaffronCity', 20, 35, 'down', 'Route6', 10, 0],
    ['Route7', 19, 10, 'right', 'SaffronCity', 0, 18, 'left', 'Route7', 19, 10],
    ['Route8', 0, 9, 'left', 'SaffronCity', 39, 17, 'right', 'Route8', 0, 9],
  ] as const;
  for (const [source, x, y, out, city, cityX, cityY, back, returnMap, returnX, returnY] of crossings) {
    await world(source, x, y, []);
    trace.push(`start ${at().join(',')}`);
    await step(out); trace.push(`${out} -> ${at().join(',')}`);
    expect(at(), trace.join('\n')).toEqual([city, cityX, cityY]);
    await step(back); trace.push(`${back} -> ${at().join(',')}`);
    expect(at(), trace.join('\n')).toEqual([returnMap, returnX, returnY]);
  }
  for (let routeX = 2; routeX <= 11; routeX++) {
    await world('Route5', routeX, 35, []);
    const start = at().join(',');
    await step('down'); trace.push(`Route5 ${start} down -> ${at().join(',')}`);
    expect(at(), trace.slice(-2).join('\n')).toEqual(['SaffronCity', routeX + 10, 0]);
    await step('up'); trace.push(`SaffronCity ${at().join(',')} up -> ${at().join(',')}`);
    expect(at(), trace.slice(-2).join('\n')).toEqual(['Route5', routeX, 35]);
  }
  for (let routeX = 12; routeX <= 17; routeX++) {
    await world('Route5', routeX, 35, []);
    expect(host.gameMap.isWalkable(routeX * 2, 70), `Route 5 (${routeX},35) source tile`).toBe(true);
    const before = at(); await step('down'); trace.push(`blocked Route5 ${routeX},35 -> ${at().join(',')}`);
    expect(at(), trace.slice(-1)[0]).toEqual(before);
  }
  await world('SaffronCity', 21, 35, []);
  expect(host.gameMap.isWalkable(42, 70), 'Saffron (21,35) looks open').toBe(true);
  await step('down'); trace.push(`blocked Route 6 continuation -> ${at().join(',')}`);
  expect(at(), trace.join('\n')).toEqual(['SaffronCity', 21, 35]);
  await world('Route6', 11, 0, []);
  expect(host.gameMap.isWalkable(22, 0), 'Route 6 x=11 blocks Saffron’s open-looking square').toBe(false);
});

it('checks six city-side gate rows and round-trips all four gate doors with Pikachu and the drink bit', async () => {
  const rows = [
    ['Route5', 10, 34, 'up', 'Route5Gate', 3, 5],
    ['Route6', 10, 0, 'down', 'Route6Gate', 3, 0],
    ['Route7', 19, 10, 'left', 'Route7Gate', 5, 3],
    ['Route7', 19, 9, 'left', 'Route7', 18, 9],
    ['Route8', 0, 10, 'right', 'Route8Gate', 0, 3],
    ['Route8', 0, 9, 'right', 'Route8', 1, 9],
  ] as const;
  const trace: string[] = [];
  for (const [source, x, y, dir, dest, destX, destY] of rows) {
    await world(source, x, y, [mon()]);
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    if (dest.endsWith('Gate')) await holdUntilMap(dir, dest);
    else await step(dir);
    trace.push(`${source} (${x},${y}) ${dir} -> ${at().join(',')}`);
    expect(at(), trace.join('\n')).toEqual([dest, destX, destY]);
    expect(host.state).toBe('overworld');
    expect(host.pikachuFollower.visible).toBe(true);
    tick(); tick(); tick(); tick();
    expect(input.joyHeldAtRead()).toBe(0);
    expect(getActiveScript()).toBeNull();
    restoreStatusFlags1(0);
  }

  // One walk each: out of the gate's city-side door, into Saffron, three squares further, and back into the gate.
  const doors = [
    ['Route5Gate', 3, 4, 'down', 'up', 'Route5', 10, 34, 20, 0, 3, 5],
    ['Route6Gate', 3, 1, 'up', 'down', 'Route6', 10, 1, 20, 35, 3, 0],
    ['Route7Gate', 4, 3, 'right', 'left', 'Route7', 18, 10, 0, 18, 5, 3],
    ['Route8Gate', 1, 3, 'left', 'right', 'Route8', 1, 10, 39, 18, 0, 3],
  ] as const;
  for (const [gate, x, y, out, back, route, routeX, routeY, cityX, cityY, gateX, gateY] of doors) {
    await world(gate, x, y, [mon()]);
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    const walked = async (dir: Direction, arrived: () => boolean) => {
      for (let i = 0; i < 8 && !arrived(); i++) {
        await step(dir); trace.push(`${gate} walk ${dir} -> ${at().join(',')}`);
        expect(host.pikachuFollower.visible, trace.join('\n')).toBe(true);
      }
    };
    await walked(out, () => at()[0] === route);
    expect(at(), trace.join('\n')).toEqual([route, routeX, routeY]);
    await walked(out, () => at()[0] === 'SaffronCity');
    expect(at(), trace.join('\n')).toEqual(['SaffronCity', cityX, cityY]);
    for (let i = 0; i < 3; i++) await step(out);
    const inward = { up: [0, -3], down: [0, 3], left: [-3, 0], right: [3, 0] }[out];
    expect(at(), trace.join('\n')).toEqual(['SaffronCity', cityX + inward[0]!, cityY + inward[1]!]);
    await walked(back, () => at()[0] === gate);
    expect(at(), trace.join('\n')).toEqual([gate, gateX, gateY]);
    tick(); tick(); tick(); tick();
    expect([host.state, input.joyHeldAtRead(), getActiveScript()]).toEqual(['overworld', 0, null]);
    restoreStatusFlags1(0);
  }
});

it('keeps the exact Rocket and civilian people sets and positions in all three Saffron states', async () => {
  expect(Array.from({ length: 15 }, (_, index) => toggle('SaffronCity', index + 1)))
    .toEqual(Array.from({ length: 15 }, (_, index) => index + 11));
  const visible = async () => {
    await world('SaffronCity', 4, 30, []);
    return host.overworldDeps().npcs.filter(npc => !npc.hidden)
      .map(npc => [npc.data.id, npc.mapStepX, npc.mapStepY]);
  };
  expect(await visible()).toEqual([
    ['rocket1', 7, 6], ['rocket2', 20, 8], ['rocket3', 34, 4], ['rocket4', 13, 12],
    ['rocket5', 11, 25], ['rocket6', 32, 13], ['rocket7', 18, 30], ['rocket8', 18, 22],
  ]);
  for (const [x, y] of [[7, 6], [34, 4], [13, 12], [18, 22]] as const) {
    await world('SaffronCity', x, y + 1, []); host.player.direction = 'up';
    await step('up');
    expect(at(), `state A blocker at ${x},${y}`).toEqual(['SaffronCity', x, y + 1]);
  }

  hideObject(toggle('SaffronCity', 14));
  showObject(toggle('SaffronCity', 15));
  expect(await visible()).toEqual([
    ['rocket1', 7, 6], ['rocket2', 20, 8], ['rocket3', 34, 4], ['rocket4', 13, 12],
    ['rocket5', 11, 25], ['rocket6', 32, 13], ['rocket7', 18, 30],
  ]);
  expect(isObjectHidden('SaffronCity', 14)).toBe(true);
  await world('SaffronCity', 18, 23, []); host.player.direction = 'up'; await step('up');
  expect(at()).toEqual(['SaffronCity', 18, 22]);

  for (let objectId = 1; objectId <= 7; objectId++) hideObject(toggle('SaffronCity', objectId));
  for (let objectId = 8; objectId <= 13; objectId++) showObject(toggle('SaffronCity', objectId));
  hideObject(toggle('SaffronCity', 14)); hideObject(toggle('SaffronCity', 15));
  expect(await visible()).toEqual([
    ['scientist', 8, 14], ['silph_worker_m', 23, 23], ['silph_worker_f', 17, 30],
    ['gentleman', 30, 12], ['pidgeot', 31, 12], ['rocker', 18, 8],
  ]);
  for (const [x, y] of [[7, 6], [34, 4], [13, 12], [18, 22]] as const) {
    await world('SaffronCity', x, y + 1, []); host.player.direction = 'up'; await step('up');
    expect(at(), `state C free tile ${x},${y}`).toEqual(['SaffronCity', x, y]);
  }
});

it('reads every Saffron city sign, whole, from its square in the brief', async () => {
  await world('SaffronCity', 4, 30, []);
  const print = vi.spyOn(TextBox.prototype, 'print');
  const rows = map('SaffronCity').signs;
  for (const sign of rows) {
    const pointer = mapTextCall('SaffronCity', sign.textId);
    expect(pointer?.call, `sign ${sign.textId} pointer`).toBe('text');
    // Trainer Tips 1 stands on the east edge and has one free side, above it. The rest are read from below.
    const spot: [number, number, Direction] = sign.textId === 20
      ? [sign.x, sign.y - 1, 'down'] : [sign.x, sign.y + 1, 'up'];
    expect(host.gameMap.isWalkable(spot[0] * 2, spot[1] * 2), `sign ${sign.textId} is read from open ground`).toBe(true);
    print.mockClear();
    pressAtSign(spot[0], spot[1], spot[2]);
    waitForText(firstWords(sign.text));
    readPages(sign.text);
  }
});

it('reads each city person in the state where Yellow can see them, including the Pidgeot cry', async () => {
  const city = map('SaffronCity');
  // Rocket 8 is present before Silph; its pair state is separate from the unused Rocket 9 toggle row.
  await talkNpc('SaffronCity', 'rocket8', textProgram('SaffronCity', 14) ?? '', city.npcs[13]!.dialogue);
  hideObject(toggle('SaffronCity', 14)); showObject(toggle('SaffronCity', 15));
  for (const person of city.npcs.slice(0, 7)) {
    if (person.textId === undefined) continue;
    const expected = textProgram('SaffronCity', person.textId);
    expect(expected, person.id).toBeDefined();
    await talkNpc('SaffronCity', person.id, expected!, person.dialogue);
  }
  for (let objectId = 1; objectId <= 7; objectId++) hideObject(toggle('SaffronCity', objectId));
  for (let objectId = 8; objectId <= 13; objectId++) showObject(toggle('SaffronCity', objectId));
  hideObject(toggle('SaffronCity', 14)); hideObject(toggle('SaffronCity', 15));
  for (const person of city.npcs.slice(7, 13)) {
    if (person.textId === undefined) continue;
    const expected = person.id === 'pidgeot' ? '_SaffronCityPidgeotText' : textProgram('SaffronCity', person.textId);
    expect(expected, person.id).toBeDefined();
    await talkNpc('SaffronCity', person.id, expected!, person.dialogue);
  }
});

it('reads every non-clerk person inside Saffron’s Center, Mart and Pidgey House', async () => {
  const rows: [string, string, number][] = [
    ['SaffronMart', 'super_nerd', 2], ['SaffronMart', 'cooltrainer_f', 3],
    ['SaffronPokecenter', 'beauty', 2], ['SaffronPokecenter', 'gentleman', 3],
    ['SaffronPidgeyHouse', 'brunette_girl', 1], ['SaffronPidgeyHouse', 'pidgey', 2],
    ['SaffronPidgeyHouse', 'youngster', 3],
  ];
  for (const [mapName, id, textId] of rows) {
    const person = map(mapName).npcs.find(row => row.id === id)!;
    const expected = id === 'pidgey' ? '_SaffronPidgeyHousePidgeyText' : textProgram(mapName, textId);
    expect(expected, `${mapName}:${id}`).toBeDefined();
    await talkNpc(mapName, id, expected!, person.dialogue);
  }
  // The paper object is only read from its facing-down square (3,2).
  await world('SaffronPidgeyHouse', 1, 1, []);
  expect(approachNpc('paper')).toEqual([3, 2, 'down']);
  place(3, 2, 'down'); pressA();
  waitForText(firstWords(map('SaffronPidgeyHouse').npcs[3]!.dialogue));
  readPages(map('SaffronPidgeyHouse').npcs[3]!.dialogue);
  // Cable Club text 4 intentionally stays unregistered, matching the existing exclusion.
  expect(mapTextCall('SaffronPokecenter', 4)?.call).toBe('script');
});

it('enters each open Saffron building through its door and returns to its original city mat', async () => {
  const sfx = vi.spyOn(audio, 'playSFX');
  hideObject(toggle('SaffronCity', 14)); showObject(toggle('SaffronCity', 15));
  const doors = [
    ['SaffronMart', 25, 11, 'SaffronMart', 3, 6, 25, 12],
    ['SaffronPokecenter', 9, 29, 'SaffronPokecenter', 3, 6, 9, 30],
    ['MrPsychicsHouse', 29, 29, 'MrPsychicsHouse', 2, 6, 29, 30],
  ] as const;
  expect([getMapMusic('SaffronCity'), getMapPalette('SaffronCity')]).toEqual(['cities1', 'SAFFRON']);
  for (const [building, cityX, cityY, _mapName, insideX, insideY, backX, backY] of doors) {
    await world('SaffronCity', cityX, cityY + 1, [mon()]);
    host.player.direction = 'up';
    sfx.mockClear();
    await holdUntilMap('up', building);
    expect(at()).toEqual([building, insideX, insideY + 1]);
    expect([getMapMusic(building), getMapPalette(building)]).toEqual([
      building === 'SaffronMart' ? 'pokecenter' : building === 'SaffronPokecenter' ? 'pokecenter' : 'cities1', 'SAFFRON',
    ]);
    expect(sfx.mock.calls.map(([name]) => name), `${building} enter`).toContain('go_inside');
    expect(host.pikachuFollower.visible).toBe(true);
    expect(getActiveScript()).toBeNull();
    expect(input.joyHeldAtRead()).toBe(0);
    await proveControlAndStep();
    sfx.mockClear();
    expect(at(), 'one step in from the mat').toEqual([building, insideX, insideY]);
    await step('down');
    expect(at()).toEqual(['SaffronCity', backX, backY]);
    expect(sfx.mock.calls.map(([name]) => name), `${building} exit`).toContain('go_outside');
    expect(host.pikachuFollower.visible).toBe(true);
    expect(input.joyHeldAtRead()).toBe(0);
    expect(getActiveScript()).toBeNull();
    await proveControlAndStep();
  }
  for (let objectId = 1; objectId <= 7; objectId++) hideObject(toggle('SaffronCity', objectId));
  for (let objectId = 8; objectId <= 13; objectId++) showObject(toggle('SaffronCity', objectId));
  hideObject(toggle('SaffronCity', 14)); hideObject(toggle('SaffronCity', 15));
  await world('SaffronCity', 13, 12, [mon()]); host.player.direction = 'up';
  await holdUntilMap('up', 'SaffronPidgeyHouse');
  expect(at()).toEqual(['SaffronPidgeyHouse', 2, 7]);
  expect([getMapMusic('SaffronPidgeyHouse'), getMapPalette('SaffronPidgeyHouse')]).toEqual(['cities1', 'SAFFRON']);
  expect(host.pikachuFollower.visible).toBe(true);
  expect(sfx.mock.calls.map(([name]) => name)).toContain('go_inside');
  await proveControlAndStep();
  sfx.mockClear();
  expect(at(), 'one step in from the mat').toEqual(['SaffronPidgeyHouse', 2, 6]);
  await step('down');
  expect(at()).toEqual(['SaffronCity', 13, 12]);
  expect(host.pikachuFollower.visible).toBe(true);
  expect(sfx.mock.calls.map(([name]) => name)).toContain('go_outside');
  await proveControlAndStep();
});

it('keeps Pidgey House and Silph blocked by their live toggle rows, then opens the house after the Rocket state changes', async () => {
  await world('SaffronCity', 13, 13, []);
  host.player.direction = 'up'; await step('up');
  expect(at()).toEqual(['SaffronCity', 13, 13]);
  await world('SaffronCity', 18, 23, []);
  host.player.direction = 'up'; await step('up');
  expect(at()).toEqual(['SaffronCity', 18, 23]);

  hideObject(toggle('SaffronCity', 4));
  await world('SaffronCity', 13, 12, []); host.player.direction = 'up';
  await holdUntilMap('up', 'SaffronPidgeyHouse');
  expect(at()[0]).toBe('SaffronPidgeyHouse');
  expect(getMapPalette('SaffronPidgeyHouse')).toBe('SAFFRON');
  await proveControlAndStep();
});

it('enters and exits Sabrina Gym at its two door mats with gym palette, music and sound', async () => {
  for (let objectId = 1; objectId <= 7; objectId++) hideObject(toggle('SaffronCity', objectId));
  for (let objectId = 8; objectId <= 13; objectId++) showObject(toggle('SaffronCity', objectId));
  hideObject(toggle('SaffronCity', 14)); hideObject(toggle('SaffronCity', 15));
  await world('SaffronCity', 34, 4, [mon()]); host.player.direction = 'up';
  const sfx = vi.spyOn(audio, 'playSFX');
  const songs = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
  const song = () => songs.mock.calls[songs.mock.calls.length - 1]?.[0];
  await holdUntilMap('up', 'SaffronGym');
  expect([...at(), host.player.direction, song()]).toEqual(['SaffronGym', 8, 17, 'up', 'gym']);
  expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([true, 9, 17]);
  expect(getMapPalette('SaffronGym')).toBe('SAFFRON');
  expect(sfx.mock.calls.map(([name]) => name)).toEqual(['go_inside']);
  await holdUntilMap('down', 'SaffronCity');
  expect([...at(), host.player.direction, song()]).toEqual(['SaffronCity', 34, 4, 'down', 'cities1']);
  expect(getActiveScript()).toBeNull();
  expect(input.joyHeldAtRead()).toBe(0);
  await holdUntilMap('up', 'SaffronGym');
  expect(at()).toEqual(['SaffronGym', 8, 17]);
  await step('right');
  expect(at()).toEqual(['SaffronGym', 9, 17]);
  await holdUntilMap('down', 'SaffronCity');
  expect([...at(), host.player.direction, song()]).toEqual(['SaffronCity', 34, 4, 'down', 'cities1']);
  expect(sfx.mock.calls.filter(([name]) => name === 'go_inside')).toHaveLength(2);
  expect(sfx.mock.calls.filter(([name]) => name === 'go_outside')).toHaveLength(2);
  expect(getActiveScript()).toBeNull();
  expect(input.joyHeldAtRead()).toBe(0);
  await proveControlAndStep();
});

it.each([[8, 17], [15, 5], [9, 9]] as const)(
  'saves at the Gym square (%i,%i), and CONTINUE restores it with control', async (x, y) => {
  await world('SaffronGym', x, y, [mon()]);
  expect(at()).toEqual(['SaffronGym', x, y]);
  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
  for (let frame = 0; frame < 60; frame++) { tick(); await Promise.resolve(); }
  expect(at(), 'after CONTINUE').toEqual(['SaffronGym', x, y]);
  expect(host.state).toBe('overworld');
  expect(getMapPalette('SaffronGym')).toBe('SAFFRON');
  expect(getMapMusic('SaffronGym')).toBe('gym');
  await proveControlAndStep();
});

it('continues a pre-checkpoint save on Saffron City (34,3), then goes down, up and into the Gym', async () => {
  for (let objectId = 1; objectId <= 7; objectId++) hideObject(toggle('SaffronCity', objectId));
  for (let objectId = 8; objectId <= 13; objectId++) showObject(toggle('SaffronCity', objectId));
  hideObject(toggle('SaffronCity', 14)); hideObject(toggle('SaffronCity', 15));
  await world('SaffronCity', 34, 3, [mon()]); host.player.direction = 'up';
  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
  for (let frame = 0; frame < 60; frame++) { tick(); await Promise.resolve(); }
  expect(at(), 'after CONTINUE').toEqual(['SaffronCity', 34, 3]);
  await step('down');
  expect(at()).toEqual(['SaffronCity', 34, 4]);
  await holdUntilMap('up', 'SaffronGym');
  expect(at()[0]).toBe('SaffronGym');
  await proveControlAndStep();
});

it('heals at the Saffron Center, cries with Chansey, opens and closes the PC, and reads both bench texts', async () => {
  const live = host as typeof host & { lastBlackoutWarp: { destMap: string; destWarpId: number } };
  const party = mon(); party.currentHp = 1;
  await world('SaffronPokecenter', 3, 2, [party]); host.player.direction = 'up';
  pressA(); waitForText('heal'); waitForCommand('yesNoChoice'); chooseYesNo('yes');
  for (let frame = 0; frame < 7000 && party.currentHp !== party.maxHp; frame++) { tick(); await Promise.resolve(); }
  expect(party.currentHp).toBe(party.maxHp);
  expect(live.lastBlackoutWarp).toEqual({ destMap: 'SaffronCity', destWarpId: 6 });
  finishText();

  const print = vi.spyOn(TextBox.prototype, 'print');
  await world('SaffronPokecenter', 4, 2, []); host.player.direction = 'up'; print.mockClear();
  pressA(); waitForProgram(print, 'NurseChanseyText');
  expect(getActiveScript()?.commands).toContainEqual({ type: 'playCry', species: 0x28 });
  finishText();

  await world('SaffronPokecenter', 13, 4, []); host.player.direction = 'up';
  pressA(); waitForCommand('pc');
  expect(activeCommand()?.type).toBe('pc');
  pulseUntil('b', () => activeCommand()?.type !== 'pc');
  for (let frame = 0; frame < 2000 && getActiveScript(); frame++) { tick(); await Promise.resolve(); }
  expect(getActiveScript()).toBeNull();

  await world('SaffronPokecenter', 2, 4, []); host.player.direction = 'left';
  tap('a');
  expect([host.textBox.active, getActiveScript()]).toEqual([false, null]);
  await world('SaffronPokecenter', 1, 4, []); host.player.direction = 'left'; print.mockClear();
  pressA(); waitForProgram(print, 'SaffronCityPokecenterBenchGuyText1'); finishText();
  expect(printedPrograms(print)).toContain('SaffronCityPokecenterBenchGuyText1');
  setFlag('EVENT_BEAT_SILPH_CO_GIOVANNI');
  await world('SaffronPokecenter', 1, 4, []); host.player.direction = 'left'; print.mockClear();
  pressA(); waitForProgram(print, 'SaffronCityPokecenterBenchGuyText2'); finishText();
  expect(printedPrograms(print)).toContain('SaffronCityPokecenterBenchGuyText2');
});

it('uses Saffron Mart stock in ROM order and buys one MAX REPEL through the live clerk', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  const stock = ['GREAT_BALL', 'HYPER_POTION', 'MAX_REPEL', 'ESCAPE_ROPE', 'FULL_HEAL', 'REVIVE'];
  await world('SaffronMart', 2, 5, []); host.player.direction = 'left';
  host.money = 3000; host.bag.items = [];
  pressA(); waitForCommand('pokemart');
  pulseUntil('a', () => printedPrograms(print).includes('PokemartBuyingGreetingText'));
  for (let frame = 0; frame < 1000 && !host.textBox.isComplete; frame++) tick();
  for (let frame = 0; frame < 20; frame++) tick();
  expect(getMartTiles()).not.toBeNull();
  for (let frame = 0; frame < 2; frame++) {
    heldTap('down'); for (let tickIndex = 0; tickIndex < 16; tickIndex++) tick();
  }
  expect(getMartTiles()?.at(5, 8)).toBe('▶');
  heldTap('a'); for (let frame = 0; frame < 16; frame++) tick();
  heldTap('a'); waitForProgram(print, 'PokemartTellBuyPriceText');
  chooseYesNo('yes');
  pulseUntil('a', () => host.bag.getCount('MAX_REPEL') === 1);
  waitForProgram(print, 'PokemartBoughtItemText');
  expect(map('SaffronMart').npcs[0]?.shopItems).toEqual(stock);
  expect([host.bag.getCount('MAX_REPEL'), host.money]).toEqual([1, 3000 - 700]);
});

it('gives TM29 after the prompt, leaves full bags retryable, saves the flag, and returns to the city mat', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  const sfx = vi.spyOn(audio, 'playSFX');
  clearFlag('GOT_TM29');
  fillBag();
  await world('MrPsychicsHouse', 5, 4, []); host.player.direction = 'up'; print.mockClear(); sfx.mockClear();
  pressA(); waitForProgram(print, 'MrPsychicsHouseMrPsychicText.YouWantedThisText');
  waitForText('you wanted this'); waitForPrompt(); tap('a');
  waitForProgram(print, 'MrPsychicsHouseMrPsychicText.TM29NoRoomText');
  expect([host.bag.getCount('TM29'), hasFlag('GOT_TM29')]).toEqual([0, false]);
  finishText();
  await proveControlAndStep();

  host.bag.items = []; print.mockClear(); sfx.mockClear();
  await world('MrPsychicsHouse', 5, 4, []); host.player.direction = 'up';
  const giftPressFrame = pressAFrame();
  waitForProgram(print, 'MrPsychicsHouseMrPsychicText.YouWantedThisText');
  waitForText('you wanted this'); waitForPrompt(); tap('a');
  waitForProgram(print, 'MrPsychicsHouseMrPsychicText.ReceivedTM29Text');
  const receivedPrintFrame = frameNow();
  expect(hasFlag('GOT_TM29'), 'TM29 is not flagged before its receipt finishes').toBe(false);
  for (let frame = 0; frame < 600 && !sfx.mock.calls.some(([name]) => name === 'get_item1'); frame++) tick();
  const itemJingleFrame = frameNow();
  expect(sfx.mock.calls.filter(([name]) => name === 'get_item1')).toHaveLength(1);
  waitForText('received');
  let flagSetFrame: number | null = null;
  finishText(5000, () => {
    if (flagSetFrame === null && hasFlag('GOT_TM29')) flagSetFrame = frameNow();
  });
  expect(flagSetFrame).not.toBeNull();
  const flagFrame = flagSetFrame!;
  expect([host.bag.getCount('TM29'), hasFlag('GOT_TM29')]).toEqual([1, true]);
  expect(receivedPrintFrame).toBeGreaterThan(giftPressFrame);
  expect(itemJingleFrame).toBeGreaterThanOrEqual(receivedPrintFrame);
  expect(flagFrame).toBeGreaterThan(itemJingleFrame);
  await proveControlAndStep();

  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
  expect([host.mapName, host.bag.getCount('TM29'), hasFlag('GOT_TM29')]).toEqual(['MrPsychicsHouse', 1, true]);
  print.mockClear(); place(5, 4, 'up'); pressA();
  waitForProgram(print, 'MrPsychicsHouseMrPsychicText.TM29ExplanationText'); finishText();
  expect(host.bag.getCount('TM29')).toBe(1);
  await proveControlAndStep();
  const walkTrace: string[] = [];
  for (let i = 0; i < 2; i++) { const before = at(); await step('down'); walkTrace.push(`${before.join(',')} down -> ${at().join(',')}`); }
  for (let i = 0; i < 2; i++) { const before = at(); await step('left'); walkTrace.push(`${before.join(',')} left -> ${at().join(',')}`); }
  const beforeDoor = at(); await step('down'); walkTrace.push(`${beforeDoor.join(',')} down -> ${at().join(',')}`);
  expect(at(), walkTrace.join('\n')).toEqual(['SaffronCity', 29, 30]);
  expect([input.joyHeldAtRead(), getActiveScript()]).toEqual([0, null]);
});

it('adds TM29 to the stack a full bag already holds, and refuses it when that stack is at 99', async () => {
  const print = vi.spyOn(TextBox.prototype, 'print');
  for (const [held, after, program, given] of [
    [99, 99, 'MrPsychicsHouseMrPsychicText.TM29NoRoomText', false],
    [1, 2, 'MrPsychicsHouseMrPsychicText.ReceivedTM29Text', true],
  ] as const) {
    clearFlag('GOT_TM29'); fillBag();
    host.bag.items[BAG_ITEM_CAPACITY - 1] = { id: 'TM29', count: held };
    await world('MrPsychicsHouse', 5, 4, []); host.player.direction = 'up'; print.mockClear();
    pressA(); waitForText('you wanted this'); waitForPrompt(); tap('a');
    waitForProgram(print, program); finishText();
    expect([host.bag.items.length, host.bag.getCount('TM29'), hasFlag('GOT_TM29')], `held ${held}`)
      .toEqual([BAG_ITEM_CAPACITY, after, given]);
    await proveControlAndStep();
  }
});

it('plays Pidgeot and Pidgey cries after their last letters, waits for the sound, and closes on the next A', async () => {
  const rows = [
    ['SaffronCity', 'gentleman', 'pidgeot', 0x97, 'PIDGEOT: Bi bibii!'],
    ['SaffronPidgeyHouse', 'youngster', 'pidgey', 0x24, 'PIDGEY: Kurukkoo!'],
  ] as const;
  for (const [mapName, plainId, birdId, species, birdText] of rows) {
    const soundFinished = vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
    if (mapName === 'SaffronCity') {
      for (let objectId = 1; objectId <= 7; objectId++) hideObject(toggle('SaffronCity', objectId));
      for (let objectId = 8; objectId <= 13; objectId++) showObject(toggle('SaffronCity', objectId));
      hideObject(toggle('SaffronCity', 14)); hideObject(toggle('SaffronCity', 15));
    }
    await world(mapName, 1, 1, []);
    const plainSpot = approachNpc(plainId); place(plainSpot[0], plainSpot[1], plainSpot[2]);
    const plainPress = pressAFrame();
    const plainDelay = waitForFirstLetter(plainPress);
    finishText();

    soundFinished.mockReturnValue(false);
    if (mapName === 'SaffronCity') showObject(toggle('SaffronCity', 12));
    await world(mapName, 1, 1, []);
    const birdSpot = approachNpc(birdId); place(birdSpot[0], birdSpot[1], birdSpot[2]);
    const cry = vi.spyOn(audio, 'playCry');
    const birdPress = pressAFrame();
    const birdDelay = waitForFirstLetter(birdPress);
    expect(birdDelay, `${birdId} first letter frame after A`).toBe(plainDelay);

    let lastLetterFrame: number | null = null;
    for (let frame = 0; frame < 3000 && cry.mock.calls.length === 0; frame++) {
      tick();
      if (text().toLowerCase().includes(birdText.toLowerCase()) && lastLetterFrame === null) lastLetterFrame = frameNow();
    }
    const cryFrame = frameNow();
    expect(cry.mock.calls).toEqual([[species]]);
    expect(lastLetterFrame, `${birdId} print completed before cry`).not.toBeNull();
    expect(cryFrame).toBeGreaterThanOrEqual(lastLetterFrame!);
    expect(activeCommand()?.type).toBe('playCry');
    heldTap('a');
    expect(activeCommand()?.type).toBe('playCry');
    expect(host.textBox.active).toBe(true);

    vi.mocked(audio.isSoundFinished).mockReturnValue(true);
    waitForCommand('displayClose');
    expect(host.textBox.active).toBe(true);
    heldTap('a'); finishText();
    expect([cry.mock.calls.length, getActiveScript(), host.textBox.active]).toEqual([1, null, false]);
    cry.mockRestore(); soundFinished.mockRestore();
  }
});

it('marks Saffron visited on foot, flies from Pallet, then uses Escape Rope and blackout to the city mat', async () => {
  restoreTownVisitedFlags(0);
  await world('Route5', 2, 35, []);
  await step('down');
  expect(at()).toEqual(['SaffronCity', 12, 0]);
  expect(getTownVisitedFlags() & (1 << 10)).not.toBe(0);
  expect(hasTownBeenVisited(10)).toBe(true);

  const pikachu = createPokemon('PIKACHU', 5)!;
  const flyer = createPokemon('RATTATA', 10)!;
  flyer.moves = [{ id: 'FLY', pp: 15, maxPp: 15 }];
  await world('PalletTown', 5, 6, [pikachu, flyer]);
  restoreTownVisitedFlags(0x7ff); setFlag('BADGE_3'); setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
  setPartyAndBillsSavedMenuItem(1); setBattleAndStartSavedMenuItem(1);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 24; frame++) tick();
  expect(host.state).toBe('party_menu');
  tap('a');
  expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
  for (let frame = 0; frame < 5; frame++) tick();
  tap('a');
  const flyTownMap = Reflect.get(host, 'flyTownMap');
  for (let frame = 0; frame < 40 && !Reflect.get(flyTownMap, 'input'); frame++) await Promise.resolve();
  expect(host.state).toBe('fly_map');
  expect(Reflect.get(flyTownMap, 'input')).not.toBeNull();
  for (let frame = 0; frame < 50; frame++) tick();
  for (let index = 0; index < 10; index++) {
    tick(['up']); for (let frame = 0; frame < 15; frame++) tick(); tick();
  }
  expect(Reflect.get(flyTownMap, 'selectedRow')).toBe(10);
  pulseUntil('a', () => host.state !== 'fly_map', 300);
  for (let frame = 0; frame < 2000 && (host.state !== 'overworld' || host.mapName !== 'SaffronCity'); frame++) {
    tick(); await Promise.resolve();
  }
  expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', 'SaffronCity', 9, 30]);

  await world('SaffronPokecenter', 3, 2, []);
  const patient = host.playerParty[0]!; patient.currentHp = 1;
  host.player.direction = 'up'; pressA(); waitForText('heal'); waitForCommand('yesNoChoice'); chooseYesNo('yes');
  for (let frame = 0; frame < 7000 && patient.currentHp !== patient.maxHp; frame++) { tick(); await Promise.resolve(); }
  expect(patient.currentHp).toBe(patient.maxHp); finishText();
  expect(host.lastBlackoutWarp).toEqual({ destMap: 'SaffronCity', destWarpId: 6 });

  await world('RockTunnel1F', 5, 5, []);
  host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
  setBattleAndStartSavedMenuItem(2); setPartyAndBillsSavedMenuItem(0);
  host.openStartMenu(); for (let frame = 0; frame < 23; frame++) tick();
  tap('a'); for (let frame = 0; frame < 16; frame++) tick();
  tap('a'); for (let frame = 0; frame < 3; frame++) tick(); tap('a');
  expect(host.bagMenu.useTossChoice).toBe('use');
  for (let frame = 0; frame < 30; frame++) tick();
  for (let frame = 0; frame < 1000 && (host.state !== 'overworld' || host.mapName !== 'SaffronCity'); frame++) {
    tick(); await Promise.resolve();
  }
  expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', 'SaffronCity', 9, 30]);
  expect(host.bag.getCount('ESCAPE_ROPE')).toBe(0);

  await world('SaffronPokecenter', 3, 2, []);
  const audioFade = vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  host.handleBlackoutWarp();
  for (let frame = 0; frame < 1000 && (host.state !== 'overworld' || host.mapName !== 'SaffronCity'); frame++) {
    tick(); await Promise.resolve();
  }
  expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', 'SaffronCity', 9, 30]);
  audioFade.mockRestore();
});

