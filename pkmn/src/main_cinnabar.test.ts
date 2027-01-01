import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import { readFileSync } from 'node:fs';
// The rig comes before ./main: it replaces the debug module, and `noEncounters` does nothing if main has loaded the real one.
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import type { Direction, MapData } from './core';
import { getMapMusic } from './main';
import * as audio from './audio';
import * as input from './input';
import { clearFlag, hasFlag, restoreStatusFlags1, setFlag } from './events';
import { getActiveScript, getMartTiles } from './script/script_controller';
import { TextBox } from './text/textbox';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { isNextTileShoreOrWater } from './overworld/field_fishing';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { hasTownBeenVisited, restoreTownVisitedFlags } from './overworld/town_visited';
import { createPokemon } from './battle/data';
import { speciesInternalId } from './battle/battle_trainer_party';
import { getItemPrice } from './items';
import { getActivePalette } from './renderer';
import { getPikachuEmotionModifier } from './pikachu/pikachu_happiness';
import type { FishingAnimationView } from './overworld/field_fishing';
import { pinOverworldRandomSequence, unpinOverworldRandom } from './test/overworld_random_pin';
import { mapTextCall } from './text/map_text_calls';

const DATA = 'data/maps';
const map = (name: string): MapData => JSON.parse(readFileSync(`${DATA}/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & {
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  bagMenu: { fishingView: FishingAnimationView | null };
};
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const active = () => getActiveScript()?.commands[getActiveScript()!.index];
const pressed = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const saveData = new Map<string, string>();

function tap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}
function pressA(): void {
  for (let frame = 0; frame < 64; frame++) {
    tick(); tick(['a']);
    if (host.textBox.active || getActiveScript()) return;
    tick();
  }
  throw new Error(`A did not start at ${at().join(',')} state=${host.state} text=${text()}`);
}
function place(x: number, y: number, direction: Direction): void {
  host.player.setTilePosition(2 * x, 2 * y);
  host.player.direction = direction;
  host.ow.doorExitStep = false; host.ow.justWarped = false;
}
function waitForText(phrase: string, limit = 5000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && text().toLowerCase().includes(phrase.toLowerCase())) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  throw new Error(`text '${phrase}' missing: ${at().join(',')} ${host.state} ${text()}`);
}
function waitForPrompt(limit = 5000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) return;
    tick();
  }
  throw new Error(`text prompt missing: ${at().join(',')} ${host.state} ${text()}`);
}
function waitForCommand(type: string, limit = 5000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (active()?.type === type) return;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  throw new Error(`command ${type} missing: ${at().join(',')} ${host.state} ${text()}`);
}
function waitForProgram(spy: ReturnType<typeof vi.spyOn>, program: string, limit = 5000): void {
  for (let frame = 0; frame < limit; frame++) {
    if ((spy.mock.calls as unknown[][]).some(([source]) => source && typeof source === 'object' && 'program' in source && source.program === program)) return;
    tick();
  }
  const printed = (spy.mock.calls as unknown[][]).map(([source]) => source && typeof source === 'object' && 'program' in source ? source.program : source);
  throw new Error(`${program} did not print: ${at().join(',')} ${host.state} ${text()}; calls=${JSON.stringify(printed)}`);
}
function printedPrograms(spy: ReturnType<typeof vi.spyOn>): unknown[] {
  return (spy.mock.calls as unknown[][]).map(([source]) => source && typeof source === 'object' && 'program' in source ? source.program : source);
}
function finishText(limit = 5000): void {
  for (let frame = 0; frame < limit && (host.textBox.active || getActiveScript()); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  expect([host.state, host.textBox.active, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', false, null, 0]);
}
function pulseUntil(button: 'a' | 'b', predicate: () => boolean, limit = 5000): void {
  for (let frame = 0; frame < limit && !predicate(); frame++) tick(frameNow() % 4 === 0 ? [button] : []);
  expect(predicate(), `${button} input reached its live-game result`).toBe(true);
}
function assertReleased(): void {
  for (let frame = 0; frame < 4; frame++) tick();
  expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]);
}
async function move(dir: Direction, expected?: readonly [string, number, number]): Promise<void> {
  const before = at();
  for (let frame = 0; frame < 60 && at().join('|') === before.join('|'); frame++) { tick([dir]); await Promise.resolve(); }
  for (let frame = 0; frame < 240 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) { tick(); await Promise.resolve(); }
  if (expected) expect(at(), `move ${dir} from ${before.join(',')}`).toEqual(expected);
  else expect(at(), `move ${dir} from ${before.join(',')}`).not.toEqual(before);
  assertReleased();
}
async function enterStep(dir: Direction, expected: readonly [string, number, number]): Promise<void> {
  const before = at();
  for (let frame = 0; frame < 60 && at().join('|') === before.join('|'); frame++) { tick([dir]); await Promise.resolve(); }
  for (let frame = 0; frame < 240 && host.player.isMoving; frame++) { tick(); await Promise.resolve(); }
  expect(at(), `enter ${dir} from ${before.join(',')}`).toEqual(expected);
}
async function attemptStep(dir: Direction): Promise<readonly [string | undefined, number, number]> {
  const before = at();
  for (let frame = 0; frame < 60 && at().join('|') === before.join('|'); frame++) { tick([dir]); await Promise.resolve(); }
  for (let frame = 0; frame < 240 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) { tick(); await Promise.resolve(); }
  assertReleased();
  return at();
}
function surf(): void {
  setWalkBikeSurfState(2);
  host.player.surfPlayerState = 1;
  host.player.syncBikeSprite();
  audio.playDefaultMusic('surfing');
}
async function useSurfFromParty(direction: Direction): Promise<void> {
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  const start = at();
  for (let frame = 0; frame < 700 && at().join('|') === start.join('|'); frame++) {
    const keys: ('a' | Direction)[] = frameNow() % 16 < 8 ? ['a', direction] : [direction];
    tick(keys); await Promise.resolve();
  }
  for (let frame = 0; frame < 500 && host.gameMap.mapData?.name === 'CinnabarIsland'; frame++) {
    tick([direction]); await Promise.resolve();
  }
  for (let frame = 0; frame < 2000 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) {
    tick(); await Promise.resolve();
  }
}
function assertStepCanStart(): void {
  const x = host.player.mapStepX, y = host.player.mapStepY;
  const dirs: [Direction, number, number][] = [['up', x, y - 1], ['down', x, y + 1], ['left', x - 1, y], ['right', x + 1, y]];
  const people = host.overworldDeps().npcs;
  expect(dirs.some(([, nx, ny]) => host.gameMap.isWalkable(2 * nx, 2 * ny)
    && !host.gameMap.getWarpAt(2 * nx, 2 * ny)
    && !people.some(person => !person.hidden && person.mapStepX === nx && person.mapStepY === ny)),
  `a legal step from ${at().join(',')}`).toBe(true);
}
function quietTrainers(): void {
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = true;
}
function landPath(goal: readonly [number, number], forbidden: readonly (readonly [number, number])[] = []): Direction[] | null {
  const data = host.gameMap.mapData;
  if (!data) throw new Error('land path requires a loaded map');
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const start: [number, number] = [host.player.mapStepX, host.player.mapStepY];
  const queue: [number, number][] = [start];
  const previous = new Map<string, { from: string; direction: Direction }>();
  const seen = new Set([key(...start)]);
  const blocked = new Set(host.overworldDeps().npcs.filter(npc => !npc.hidden).map(npc => key(npc.mapStepX, npc.mapStepY)));
  for (const [x, y] of forbidden) blocked.add(key(x, y));
  const options: readonly [number, number, Direction][] = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']];
  let finish: string | undefined;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    if (x === goal[0] && y === goal[1]) { finish = key(x, y); break; }
    for (const [dx, dy, direction] of options) {
      const ledge = host.gameMap.isLedge(2 * x, 2 * y, direction);
      const nx = x + dx * (ledge ? 2 : 1), ny = y + dy * (ledge ? 2 : 1), next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (!ledge && landTilePairCollision(data.tileset, host.gameMap.getTileAt(2 * x, 2 * y + 1),
        host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny) && (nx !== goal[0] || ny !== goal[1])) continue;
      seen.add(next); previous.set(next, { from: key(x, y), direction }); queue.push([nx, ny]);
    }
  }
  if (!finish) return null;
  const path: Direction[] = [];
  for (let cursor = finish; cursor !== key(...start);) {
    const edge = previous.get(cursor)!; path.push(edge.direction); cursor = edge.from;
  }
  return path.reverse();
}
async function walkTo(x: number, y: number, forbidden: readonly (readonly [number, number])[] = []): Promise<void> {
  for (let tries = 0; tries < 500 && (host.player.mapStepX !== x || host.player.mapStepY !== y); tries++) {
    const path = landPath([x, y], forbidden);
    expect(path, `a live collision-safe route to ${x},${y}`).not.toBeNull();
    if (!path?.length) break;
    await move(path[0]!);
  }
  expect(at()).toEqual([host.gameMap.mapData?.name, x, y]);
}
function installMemoryStorage(): void {
  saveData.clear();
  globalThis.localStorage = {
    getItem: key => saveData.get(key) ?? null,
    setItem: (key, value) => { saveData.set(key, value); },
    removeItem: key => { saveData.delete(key); }, clear: () => saveData.clear(),
    key: index => [...saveData.keys()][index] ?? null, get length() { return saveData.size; },
  } as Storage;
}
async function continueSavedGame(): Promise<void> {
  host.writeSave();
  setWalkBikeSurfState(0); host.player.surfPlayerState = 0; host.player.syncBikeSprite();
  host.reset(); await world('PalletTown', 5, 6, []);
  for (let frame = 0; frame < 60; frame++) tick();
  host.state = 'main_menu';
  const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
  for (let frame = 0; frame < 2000 && !(host.state === 'overworld' && host.fade === 0); frame++) {
    tick(); await Promise.resolve();
  }
  choice.mockRestore();
}
async function talkAt(mapName: string, x: number, y: number, direction: Direction, expectedText: string): Promise<void> {
  if (mapName === 'CinnabarIsland' && x === 11 && y === 5) {
    await world(mapName, x, y, []); await waitForNpcStopped('girl'); faceNpc(npcById('girl'));
  } else if (mapName === 'CinnabarPokecenter' && x === 8 && y === 4) {
    await world(mapName, x, y, []); await waitForNpcStopped('cooltrainer_f'); faceNpc(npcById('cooltrainer_f'));
  } else { await world(mapName, x, y, []); place(x, y, direction); }
  pressA(); waitForText(expectedText); finishText();
  assertStepCanStart();
}
function npcById(id: string) {
  const npc = host.overworldDeps().npcs.find(person => person.data.id === id);
  expect(npc, `live NPC ${id}`).toBeDefined();
  if (!npc) throw new Error(`live NPC ${id} missing`);
  return npc;
}
async function waitForNpcStopped(id: string): Promise<void> {
  const npc = npcById(id);
  let stillFrames = 0;
  for (let frame = 0; frame < 1000 && stillFrames < 8; frame++) {
    tick(); await Promise.resolve();
    stillFrames = npc.movement.isMoving ? 0 : stillFrames + 1;
  }
  expect([npc.movement.isMoving, stillFrames], `${id} stopped before interaction`).toEqual([false, 8]);
}
function faceNpc(npc: ReturnType<typeof npcById>): void {
  const candidates: [number, number, Direction][] = [
    [npc.mapStepX - 1, npc.mapStepY, 'right'], [npc.mapStepX + 1, npc.mapStepY, 'left'],
    [npc.mapStepX, npc.mapStepY - 1, 'down'], [npc.mapStepX, npc.mapStepY + 1, 'up'],
  ];
  const spot = candidates.find(([x, y]) => host.gameMap.isWalkable(x * 2, y * 2)
    && !host.gameMap.getWarpAt(x * 2, y * 2)
    && !host.overworldDeps().npcs.some(other => other !== npc && !other.hidden && other.mapStepX === x && other.mapStepY === y));
  expect(spot, `${npc.data.id} has a free interaction square`).toBeDefined();
  if (!spot) throw new Error(`${npc.data.id} has no interaction square`);
  place(spot[0], spot[1], spot[2]);
}
async function openRodUse(id: 'SUPER_ROD', facing: Direction): Promise<void> {
  host.bag.items = [{ id, count: 1 }];
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0); host.player.direction = facing; host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 16; frame++) tick(); tap('a');
  for (let frame = 0; frame < 3; frame++) tick(); tap('a');
  expect(host.state).toBe('item_menu');
}
async function useBagItemLive(id: 'BICYCLE' | 'ESCAPE_ROPE'): Promise<void> {
  host.bag.items = [{ id, count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 16; frame++) tick(); tap('a');
  if (id === 'ESCAPE_ROPE') { for (let frame = 0; frame < 3; frame++) tick(); tap('a'); }
  for (let frame = 0; frame < 1000 && !host.textBox.isWaitingForInput; frame++) tick();
  expect(host.textBox.isWaitingForInput, `${id} used from the live bag`).toBe(true);
}
async function useDigLive(): Promise<string | null> {
  const digger = createPokemon('RATTATA', 10)!; digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
  host.playerParty.length = 0; host.playerParty.push(digger);
  setPartyAndBillsSavedMenuItem(0); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  for (let frame = 0; frame < 1000 && Reflect.get(host.partyMenu, 'fieldResultText') !== 'ItemUseNotTimeText'; frame++) tick();
  return Reflect.get(host.partyMenu, 'fieldResultText') as string | null;
}
async function closeMenuToOverworld(): Promise<void> {
  for (let frame = 0; frame < 2000 && host.textBox.active; frame++) {
    if (host.textBox.isWaitingForInput) tick(frameNow() % 4 === 0 ? ['a'] : []); else tick();
  }
  for (let frame = 0; frame < 600 && host.state !== 'overworld'; frame++) {
    tick(frameNow() % 16 < 8 ? ['b'] : []); await Promise.resolve();
  }
  for (let frame = 0; frame < 4; frame++) tick();
  expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); installMemoryStorage(); debugSwitches.noEncounters = true; setWalkBikeSurfState(0); restoreTownVisitedFlags(0); restoreStatusFlags1(0);
  clearFlag('EVENT_MANSION_SWITCH_ON'); clearFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
});
afterEach(() => { debugSwitches.noEncounters = false; unpinOverworldRandom(); host.reset(); vi.restoreAllMocks(); });

it('crosses the north Cinnabar seam both ways on foot and Surf, and blocks the closed columns', async () => {
  const northBlocked = [0, 4, 9, 14, 19];
  const pikachu = createPokemon('PIKACHU', 5)!;
  for (const x of [1, 2, 3]) {
    await world('Route21', x, 89, [pikachu]); surf(); await move('down', ['CinnabarIsland', x, 0]);
    expect([getWalkBikeSurfState(), getActivePalette(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible])
      .toEqual([2, 'CINNABAR', 0xd6, false, false]);
    await move('up', ['Route21', x, 89]);
    expect([getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible]).toEqual([2, 0xd6, false, false]);
  }
  for (const x of [10, 11]) {
    await world('Route21', x, 89, [pikachu]); await move('down', ['CinnabarIsland', x, 0]);
    expect([getWalkBikeSurfState(), getActivePalette(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible])
      .toEqual([0, 'CINNABAR', 0xcd, true, true]);
    await move('up', ['Route21', x, 89]);
    expect([getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible]).toEqual([0, 0xf3, true, true]);
  }
  for (const x of [12, 13]) {
    await world('Route21', x, 89, [pikachu]); surf(); await move('down', ['CinnabarIsland', x, 0]);
    expect([getWalkBikeSurfState(), getActivePalette(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible])
      .toEqual([0, 'CINNABAR', 0xcd, true, true]);
    const before = at(); for (let frame = 0; frame < 30; frame++) tick(['up']);
    expect(at(), `unsurfed return at island ${x},0`).toEqual(before); assertReleased();
    surf(); await move('up', ['Route21', x, 89]);
    expect([getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible]).toEqual([2, 0xd6, false, false]);
  }
  // Surfing: on foot the water would stop the player whatever the island's shore does. The island's own edge squares can't be stood on.
  for (const x of northBlocked) {
    await world('Route21', x, 89, []); surf(); const before = at();
    expect(await attemptStep('down'), `blocked Route21 south edge ${x},89`).toEqual(before);
    for (const surfing of [false, true]) {
      setWalkBikeSurfState(0); await world('CinnabarIsland', x, 1, []); if (surfing) surf(); const islandBefore = at();
      expect(await attemptStep('up'), `blocked island approach to north edge ${x},0`).toEqual(islandBefore);
    }
  }
});

it('crosses the east Cinnabar seam both ways with the measured Surf transitions and blocked rows', async () => {
  const pikachu = createPokemon('PIKACHU', 5)!;
  for (const y of [14, 15, 16]) {
    await world('Route20', 0, y, [pikachu]); quietTrainers(); surf(); await move('left', ['CinnabarIsland', 19, y]);
    expect([getWalkBikeSurfState(), getActivePalette(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible])
      .toEqual([2, 'CINNABAR', 0xd6, false, false]);
    await move('right', ['Route20', 0, y]);
    expect([getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible]).toEqual([2, 0xd6, false, false]);
  }
  for (const y of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) {
    await world('Route20', 0, y, [pikachu]); quietTrainers(); surf(); await move('left', ['CinnabarIsland', 19, y]);
    expect([getWalkBikeSurfState(), getActivePalette(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
      host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible])
      .toEqual([0, 'CINNABAR', 0xcd, true, true]);
    if ([4, 8, 13].includes(y)) {
      const before = at(); for (let frame = 0; frame < 30; frame++) tick(['right']);
      expect(at(), `unsurfed return at island 19,${y}`).toEqual(before); assertReleased();
      surf(); await move('right', ['Route20', 0, y]);
      expect([getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId,
        host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible]).toEqual([2, 0xd6, false, false]);
    }
  }
  for (const y of [0, 1, 2, 3, 17]) {
    await world('Route20', 0, y, []); quietTrainers(); surf(); const before = at();
    expect(await attemptStep('left'), `blocked Route20 west edge 0,${y}`).toEqual(before);
    for (const surfing of [false, true]) {
      setWalkBikeSurfState(0); await world('CinnabarIsland', 18, y, []); if (surfing) surf(); const islandBefore = at();
      expect(await attemptStep('right'), `blocked island approach to east edge 19,${y}`).toEqual(islandBefore);
    }
  }
});

it('lands Surf on island shore, preserves Surf on water, and refuses Surf on land', async () => {
  await world('CinnabarIsland', 18, 13, []); surf(); await move('down', ['CinnabarIsland', 18, 14]);
  expect([getWalkBikeSurfState(), host.player.spriteSheet === host.player.walkingSpriteSheet, getMapMusic('CinnabarIsland')])
    .toEqual([2, false, 'cinnabar']);
  await world('CinnabarIsland', 4, 5, []); surf(); await move('left', ['CinnabarIsland', 3, 5]);
  expect(getWalkBikeSurfState()).toBe(2);
  await world('CinnabarIsland', 10, 14, []); surf(); await move('up', ['CinnabarIsland', 10, 13]);
  expect(getWalkBikeSurfState()).toBe(0);
  await world('CinnabarIsland', 3, 5, []); surf(); await move('right', ['CinnabarIsland', 4, 5]);
  expect(getWalkBikeSurfState()).toBe(0);

  const noSurfMon = mon(); noSurfMon.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  await world('CinnabarIsland', 10, 0, [noSurfMon]); place(10, 0, 'left'); setFlag('BADGE_5');
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  const surfResult = Reflect.get(host.partyMenu, 'fieldResultText');
  expect([host.state, surfResult, getWalkBikeSurfState()]).toEqual(['party_menu', 'NoSurfingHereText', 0]);

  const islandSurfer = mon(); islandSurfer.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  await world('CinnabarIsland', 19, 8, [islandSurfer]); place(19, 8, 'right'); setFlag('BADGE_5');
  await useSurfFromParty('right');
  expect([at(), getWalkBikeSurfState(), host.player.surfPlayerState, host.player.spriteSheet === host.player.walkingSpriteSheet,
    host.pikachuFollower.visible, audio.getBattleAudioEngines().banks.lastMusicSoundId])
    .toEqual([['Route20', 0, 8], 2, 2, false, false, 0xd6]);
  assertReleased(); assertStepCanStart();
});

it('locks the Gym door from three sides, on foot and by bicycle, with the measured push and bag-only key check', async () => {
  const printed = vi.spyOn(TextBox.prototype, 'print');
  const measureDoor = async (x: number, y: number, direction: Direction, onBike = false): Promise<void> => {
    host.playerParty.splice(0); await world('CinnabarIsland', x, y, [mon()]);
    setWalkBikeSurfState(onBike ? 1 : 0); host.player.syncBikeSprite(); place(x, y, direction);
    for (let frame = 0; frame < 60; frame++) { tick(); await Promise.resolve(); } // The map's song starts.
    const song = audio.getBattleAudioEngines().banks.lastMusicSoundId;
    expect(song).toBe(onBike ? 0xd2 : 0xcd);
    const moveStart = frameNow();
    await enterStep(direction, ['CinnabarIsland', 18, 4]);
    const stand = frameNow();
    expect(stand - moveStart).toBeGreaterThan(0);
    for (let frame = 0; frame < 8 && !host.textBox.active; frame++) tick();
    const open = frameNow();
    expect([open - stand, host.player.direction, host.textBox.active]).toEqual([2, 'up', true]);
    waitForProgram(printed, 'CinnabarIslandDoorIsLockedText'); waitForPrompt();
    const prompt = frameNow(); // The next frame, 46, is the first that can take the button.
    expect([prompt - stand + 1, text().toLowerCase()]).toEqual([46, expect.stringContaining('door is locked')]);

    let close = -1;
    for (let frame = 0; frame < 40; frame++) {
      tick(frameNow() % 4 === 0 ? ['a'] : []);
      if (!host.textBox.active) { close = frameNow(); break; }
    }
    expect(close).toBeGreaterThanOrEqual(prompt);
    // CloseTextDisplay's UpdateSprites draws the player still facing up; the turn and the step come together.
    expect([host.player.direction, host.player.isMoving, at()]).toEqual(['up', false, ['CinnabarIsland', 18, 4]]);
    tick();
    expect([host.player.direction, host.player.isMoving]).toEqual(['down', true]);
    let stood = -1;
    for (let frame = 0; frame < 30 && stood < 0; frame++) {
      tick();
      if (host.player.mapStepY === 5 && !host.player.isMoving) stood = frameNow();
    }
    for (let frame = 0; frame < 20 && getActiveScript(); frame++) tick();
    const control = frameNow();
    expect([stood - close, control - close, at(), host.state, getActiveScript(), input.joyHeldAtRead()])
      .toEqual([onBike ? 7 : 15, onBike ? 13 : 21, ['CinnabarIsland', 18, 5], 'overworld', null, 0]);
    assertStepCanStart();
    for (let frame = 0; frame < 30; frame++) tick();
    expect([host.player.direction, audio.getBattleAudioEngines().banks.lastMusicSoundId, host.pikachuFollower.visible]).toEqual(['down', song, !onBike]);
    if (!onBike) expect([host.pikachuFollower.x / 16, host.pikachuFollower.y / 16], 'Pikachu ends on the door step').toEqual([18, 4]);
  };

  for (const [x, y, direction] of [[18, 5, 'up'], [17, 4, 'right'], [19, 4, 'left']] as const)
    await measureDoor(x, y, direction);
  await measureDoor(18, 5, 'up', true);

  // Holding UP through the close runs the same locked check again after the forced step down.
  await world('CinnabarIsland', 18, 5, []); place(18, 5, 'up'); printed.mockClear();
  await enterStep('up', ['CinnabarIsland', 18, 4]); waitForProgram(printed, 'CinnabarIslandDoorIsLockedText'); waitForPrompt();
  while (frameNow() % 4 !== 0) tick(); tick(['a', 'up']);
  for (let frame = 0; frame < 1000 && printed.mock.calls.filter(([source]) => source && typeof source === 'object'
    && 'program' in source && source.program === 'CinnabarIslandDoorIsLockedText').length < 2; frame++) tick(['up']);
  expect(printed.mock.calls.filter(([source]) => source && typeof source === 'object'
    && 'program' in source && source.program === 'CinnabarIslandDoorIsLockedText')).toHaveLength(2);
  waitForPrompt(); expect(at()).toEqual(['CinnabarIsland', 18, 4]); finishText(); assertStepCanStart();

  // The bag key skips the door script; a key stored only in the item PC does not.
  await world('CinnabarIsland', 18, 5, []); host.bag.items = [{ id: 'SECRET_KEY', count: 1 }]; place(18, 5, 'up'); printed.mockClear();
  await move('up', ['CinnabarIsland', 18, 4]);
  expect([host.bag.getCount('SECRET_KEY'), getActiveScript(), printed.mock.calls.length]).toEqual([1, null, 0]);

  host.writeSave();
  const storageKey = [...saveData.keys()][0]!;
  const saved = JSON.parse(saveData.get(storageKey)!) as { bag: { id: string; count: number }[]; pcItems: { id: string; count: number }[] };
  saved.bag = saved.bag.filter(item => item.id !== 'SECRET_KEY');
  saved.pcItems = [{ id: 'SECRET_KEY', count: 1 }]; saveData.set(storageKey, JSON.stringify(saved));
  await host.loadSavedGame();
  expect([host.bag.getCount('SECRET_KEY'), JSON.parse(saveData.get(storageKey)!).pcItems])
    .toEqual([0, [{ id: 'SECRET_KEY', count: 1 }]]);
  await world('CinnabarIsland', 18, 5, []); place(18, 5, 'up'); printed.mockClear();
  await enterStep('up', ['CinnabarIsland', 18, 4]); waitForProgram(printed, 'CinnabarIslandDoorIsLockedText'); finishText();
});

it('runs the island clears on every pass with or without SECRET KEY, leaving both buildings untouched', async () => {
  await world('CinnabarIsland', 11, 12, []);
  for (const key of [false, true]) {
    host.bag.items = key ? [{ id: 'SECRET_KEY', count: 1 }] : [];
    setFlag('EVENT_MANSION_SWITCH_ON'); setFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
    for (let frame = 0; frame < 8; frame++) tick();
    expect([hasFlag('EVENT_MANSION_SWITCH_ON'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')]).toEqual([false, false]);
  }
  await world('CinnabarPokecenter', 6, 6, []);
  setFlag('EVENT_MANSION_SWITCH_ON'); setFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');
  for (let frame = 0; frame < 8; frame++) tick();
  expect([hasFlag('EVENT_MANSION_SWITCH_ON'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')]).toEqual([true, true]);
  await world('CinnabarMart', 5, 6, []);
  for (let frame = 0; frame < 8; frame++) tick();
  expect([hasFlag('EVENT_MANSION_SWITCH_ON'), hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL')]).toEqual([true, true]);
});

// H2 checkpoint-04: the Gym is a real map (main_cinnabar_gym.test.ts plays it). The door with the key leads in, and both mats out.
it('lets the SECRET KEY in by the Gym door, keeps it, and leaves by both mats', async () => {
  const sound = vi.spyOn(audio, 'playSFX');
  const settle = async (): Promise<void> => {
    for (let frame = 0, quiet = 0; frame < 600 && quiet < 30; frame++) {
      tick(); await Promise.resolve();
      quiet = host.state === 'overworld' && !host.player.isMoving && !host.ow.doorExitStep ? quiet + 1 : 0;
    }
  };
  for (const x of [16, 17]) {
    await world('CinnabarIsland', 18, 4, []);
    host.bag.items = [{ id: 'SECRET_KEY', count: 1 }]; place(18, 4, 'up'); sound.mockClear();
    for (let frame = 0; frame < 60 && host.gameMap.mapData?.name !== 'CinnabarGym'; frame++) { tick(['up']); await Promise.resolve(); }
    await settle();
    expect([at(), host.bag.getCount('SECRET_KEY'), sound.mock.calls.map(([name]) => name)])
      .toEqual([['CinnabarGym', 16, 17], 1, ['go_inside']]);
    await world('CinnabarGym', x, 16, []); await settle(); sound.mockClear();
    await move('down', ['CinnabarIsland', 18, 4]); // stepping onto the mat leaves
    expect([sound.mock.calls.map(([name]) => name), host.player.direction, host.bag.getCount('SECRET_KEY')]).toEqual([['go_outside'], 'down', 1]);
  }
});

it('enters and exits both Cinnabar buildings on both door mats, heals, cries, uses the PC, and reads the bench', async () => {
  const sounds = vi.spyOn(audio, 'playSFX');
  await world('CinnabarIsland', 11, 12, []); await move('up', ['CinnabarPokecenter', 3, 7]);
  expect([audio.getBattleAudioEngines().banks.lastMusicSoundId, sounds.mock.calls[sounds.mock.calls.length - 1]?.[0]])
    .toEqual([0xbd, 'go_inside']);
  for (const x of [3, 4]) {
    await world('CinnabarPokecenter', x, 6, []); sounds.mockClear(); await move('down', ['CinnabarIsland', 11, 12]);
    expect([sounds.mock.calls.map(([name]) => name), host.player.direction]).toEqual([['go_outside'], 'down']);
  }
  await world('CinnabarIsland', 15, 12, []); await move('up', ['CinnabarMart', 3, 7]);
  expect([audio.getBattleAudioEngines().banks.lastMusicSoundId, sounds.mock.calls[sounds.mock.calls.length - 1]?.[0]])
    .toEqual([0xbd, 'go_inside']);
  for (const x of [3, 4]) {
    await world('CinnabarMart', x, 6, []); sounds.mockClear(); await move('down', ['CinnabarIsland', 15, 12]);
    expect([sounds.mock.calls.map(([name]) => name), host.player.direction]).toEqual([['go_outside'], 'down']);
  }

  const patient = mon(); patient.currentHp = 1;
  await world('CinnabarPokecenter', 3, 2, [patient]); place(3, 2, 'up'); pressA();
  waitForText('heal'); waitForPrompt(); tap('a');
  for (let frame = 0; frame < 8000 && patient.currentHp !== patient.maxHp; frame++) { tick(pressed()); await Promise.resolve(); }
  expect([patient.currentHp, live.lastBlackoutWarp]).toEqual([patient.maxHp, { destMap: 'CinnabarIsland', destWarpId: 3 }]);
  finishText();
  await world('CinnabarPokecenter', 3, 6, [patient]);
  const audioFade = vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  host.handleBlackoutWarp();
  for (let frame = 0; frame < 2000 && (host.state !== 'overworld' || host.gameMap.mapData?.name !== 'CinnabarIsland'); frame++) {
    tick(); await Promise.resolve();
  }
  expect([at(), host.player.direction]).toEqual([['CinnabarIsland', 11, 12], 'down']);
  audioFade.mockRestore();

  await world('CinnabarPokecenter', 4, 2, []); place(4, 2, 'up'); pressA(); waitForCommand('playCry');
  expect(active()?.type).toBe('playCry'); expect(active()).toMatchObject({ species: speciesInternalId('CHANSEY') }); finishText();
  await world('CinnabarPokecenter', 13, 4, []); place(13, 4, 'up'); pressA();
  waitForCommand('pc'); expect(active()?.type).toBe('pc');
  for (let frame = 0; frame < 2000 && active()?.type === 'pc'; frame++) {
    tick(frameNow() % 4 === 0 ? ['b'] : []); await Promise.resolve();
  }
  for (let frame = 0; frame < 2000 && getActiveScript(); frame++) tick();
  expect([host.state, getActiveScript(), input.joyHeldAtRead()]).toEqual(['overworld', null, 0]); assertStepCanStart();
  await talkAt('CinnabarPokecenter', 1, 4, 'left', 'have been learned');
});

it('opens the live Cinnabar Mart stock, checks all seven prices, and buys one ULTRA BALL', async () => {
  const items = ['ULTRA_BALL', 'GREAT_BALL', 'HYPER_POTION', 'MAX_REPEL', 'ESCAPE_ROPE', 'FULL_HEAL', 'REVIVE'];
  const prices = [1200, 600, 1500, 700, 550, 600, 1500];
  await world('CinnabarMart', 2, 5, []); host.money = 3000; host.bag.items = []; place(2, 5, 'left');
  const print = vi.spyOn(TextBox.prototype, 'print'); pressA(); waitForCommand('pokemart');
  pulseUntil('a', () => printedPrograms(print).includes('PokemartBuyingGreetingText'));
  for (let frame = 0; frame < 80 && !host.textBox.isComplete; frame++) tick();
  for (let frame = 0; frame < 20; frame++) tick();
  // The list as drawn: four names at a time, each price on the row below, to CANCEL and back up.
  const scroll = (button: 'up' | 'down') => {
    while (frameNow() % 4 !== 0) tick();
    tick([button]); tick([button]); for (let frame = 0; frame < 18; frame++) tick();
  };
  const shown: string[] = [];
  for (let press = 0; press <= items.length; press++) {
    const line = (row: number) => Array.from({ length: 13 }, (_, column) => getMartTiles()!.at(6 + column, row)).join('').replace(/[▼│]/g, '').trim();
    for (const row of [4, 6, 8, 10]) {
      const entry = `${line(row)} ${line(row + 1)}`.trim();
      if (entry && !shown.includes(entry)) shown.push(entry);
    }
    scroll('down');
  }
  expect(shown).toEqual(['ULTRA BALL ¥1200', 'GREAT BALL ¥600', 'HYPER POTION ¥1500', 'MAX REPEL ¥700', 'ESCAPE ROPE ¥550',
    'FULL HEAL ¥600', 'REVIVE ¥1500', 'CANCEL']);
  for (let press = 0; press <= items.length; press++) scroll('up');
  pulseUntil('a', () => printedPrograms(print).includes('PokemartTellBuyPriceText'));
  waitForPrompt();
  expect(text().toUpperCase()).toContain('ULTRA BALL');
  pulseUntil('a', () => host.bag.getCount('ULTRA_BALL') === 1);
  waitForProgram(print, 'PokemartBoughtItemText');
  expect([host.bag.getCount('ULTRA_BALL'), host.money, items.map(getItemPrice), map('CinnabarMart').npcs[0]?.shopItems])
    .toEqual([1, 1800, prices, items]);
  for (let frame = 0; frame < 100 && !host.textBox.isComplete; frame++) tick();
  pulseUntil('b', () => printedPrograms(print).includes('PokemartAnythingElseText'));
  for (let frame = 0; frame < 100 && !host.textBox.isComplete; frame++) tick();
  pulseUntil('b', () => printedPrograms(print).includes('PokemartThankYouText'));
  finishText();
  expect([host.state, getActiveScript()]).toEqual(['overworld', null]);
  assertStepCanStart();
});

it('prints every checkpoint Cinnabar display text through live DisplayTextID calls', async () => {
  // Each phrase is in that text only, on its last page where it has two.
  const displayRows: [string, number, number, number, Direction, string, string][] = [
    ['CinnabarIsland', 11, 5, 1, 'right', "CINNABAR GYM's", 'CinnabarIslandGirlText'],
    ['CinnabarIsland', 13, 6, 2, 'right', 'Scientists conduct', 'CinnabarIslandGamblerText'],
    ['CinnabarIsland', 8, 5, 3, 'right', 'The Fiery Town', 'CinnabarIslandSignText'],
    ['CinnabarIsland', 15, 11, 4, 'right', 'All your item', 'MartSignText'],
    ['CinnabarIsland', 11, 11, 5, 'right', 'Heal Your', 'PokeCenterSignText'],
    ['CinnabarIsland', 8, 11, 6, 'right', 'LAB', 'CinnabarIslandPokemonLabSignText'],
    ['CinnabarIsland', 12, 3, 7, 'right', 'Quiz Master', 'CinnabarIslandGymSignText'],
    ['CinnabarPokecenter', 8, 4, 2, 'right', 'the way it is', 'CinnabarPokecenterCooltrainerFText'],
    ['CinnabarPokecenter', 1, 6, 3, 'right', 'worth a try', 'CinnabarPokecenterGentlemanText'],
    ['CinnabarMart', 5, 2, 2, 'right', "Don't they have X", 'CinnabarMartSilphWorkerFText'],
    ['CinnabarMart', 2, 4, 3, 'right', 'It never hurts', 'CinnabarMartScientistText'],
  ];
  for (const [mapName, x, y, id, direction, expectedText, program] of displayRows) {
    const call = mapTextCall(mapName, id);
    expect(call, `${mapName}:${id} map text call`).toEqual({ call: 'text', program });
    await talkAt(mapName, x, y, direction, expectedText);
    expect([getActivePalette(), audio.getBattleAudioEngines().banks.lastMusicSoundId])
      .toEqual(['CINNABAR', mapName === 'CinnabarIsland' ? 0xcd : 0xbd]);
  }
  await world('CinnabarIsland', 18, 5, []); place(18, 5, 'up');
  const door = vi.spyOn(TextBox.prototype, 'print'); await enterStep('up', ['CinnabarIsland', 18, 4]);
  waitForProgram(door, 'CinnabarIslandDoorIsLockedText'); finishText();
});

it('flies from Pallet after visiting Cinnabar, lands on the island FLY square, and marks town 8', async () => {
  restoreTownVisitedFlags(0);
  await world('Route21', 10, 89, []); await move('down', ['CinnabarIsland', 10, 0]);
  expect(hasTownBeenVisited(8)).toBe(true);
  const flyer = createPokemon('PIDGEY', 10)!; flyer.moves = [{ id: 'FLY', pp: 15, maxPp: 15 }];
  await world('PalletTown', 5, 6, [createPokemon('PIKACHU', 5)!, flyer]);
  setFlag('BADGE_3'); setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
  setPartyAndBillsSavedMenuItem(1); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  const flyTownMap = Reflect.get(host, 'flyTownMap') as object;
  for (let frame = 0; frame < 50 && !Reflect.get(flyTownMap, 'input'); frame++) { tick(); await Promise.resolve(); }
  expect(Reflect.get(flyTownMap, 'selectedTownIndexes')).toEqual([0, 8]);
  for (let frame = 0; frame < 50; frame++) tick();
  tick(['up']); for (let frame = 0; frame < 15; frame++) tick(); tick();
  expect(Reflect.get(flyTownMap, 'selectedRow')).toBe(1);
  for (let frame = 0; frame < 1000 && host.state === 'fly_map'; frame++) { tick(pressed()); await Promise.resolve(); }
  for (let frame = 0; frame < 2000 && (host.state !== 'overworld' || host.gameMap.mapData?.name !== 'CinnabarIsland'); frame++) { tick(); await Promise.resolve(); }
  expect([at(), host.player.direction, hasTownBeenVisited(8)]).toEqual([['CinnabarIsland', 11, 12], 'down', true]);
  assertReleased(); assertStepCanStart();
});

it('continues from island land, island Surf and both Cinnabar buildings through the main menu', async () => {
  const rows = [
    ['CinnabarIsland', 11, 12, 'down', 0, 0xcd],
    ['CinnabarIsland', 10, 15, 'up', 2, 0xd6],
    ['CinnabarPokecenter', 3, 6, 'down', 0, 0xbd],
    ['CinnabarMart', 3, 6, 'down', 0, 0xbd],
  ] as const;
  for (const [mapName, x, y, direction, movement, music] of rows) {
    await world(mapName, x, y, [mon()]); host.player.direction = direction;
    if (movement === 2) surf();
    await continueSavedGame();
    expect([at(), host.player.direction, getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId])
      .toEqual([[mapName, x, y], 'down', movement, music]); // CONTINUE faces the player down, whichever way they looked (O-62)
    assertReleased();
    if (movement === 2) {
      await move('left', ['CinnabarIsland', 9, 15]);
      expect([getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId]).toEqual([2, 0xd6]);
    } else {
      assertStepCanStart();
      await move(mapName === 'CinnabarIsland' ? 'down' : 'up', [mapName, x, mapName === 'CinnabarIsland' ? y + 1 : y - 1]);
    }
  }
});

it('uses the Bicycle and checks Escape Rope and DIG refusals on the island and in both buildings', async () => {
  const rows = [
    ['CinnabarIsland', 11, 12, 'OVERWORLD'],
    ['CinnabarPokecenter', 3, 6, 'POKECENTER'],
    ['CinnabarMart', 3, 6, 'MART'],
  ] as const;
  for (const [mapName, x, y] of rows) {
    setWalkBikeSurfState(0); host.player.syncBikeSprite();
    await world(mapName, x, y, [mon()]);
    await useBagItemLive('BICYCLE');
    if (mapName === 'CinnabarIsland') expect(text().toLowerCase()).toContain('got on the bicycle');
    else expect(text().toLowerCase()).toContain('no cycling allowed here');
    expect(host.bag.getCount('BICYCLE')).toBe(1);
    await closeMenuToOverworld();
    expect([getWalkBikeSurfState(), host.player.showsBikeSheet]).toEqual(mapName === 'CinnabarIsland' ? [1, true] : [0, false]);

    await world(mapName, x, y, [mon()]);
    await useBagItemLive('ESCAPE_ROPE');
    waitForText('time');
    expect([text().toLowerCase(), host.bag.getCount('ESCAPE_ROPE')]).toEqual([expect.stringContaining("this isn't the time"), 1]);
    await closeMenuToOverworld(); expect(at()).toEqual([mapName, x, y]);

    await world(mapName, x, y, [mon()]);
    expect(await useDigLive()).toBe('ItemUseNotTimeText');
    expect(at()).toEqual([mapName, x, y]);
    await closeMenuToOverworld(); expect(at()).toEqual([mapName, x, y]); assertReleased();
  }
});

it('walks from the Route 21 pier to the locked door and Center, then surfs to Route 20 and back', async () => {
  const surfer = mon(); surfer.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  await world('Route21', 10, 89, [surfer]);
  await move('down', ['CinnabarIsland', 10, 0]);
  expect(hasTownBeenVisited(8)).toBe(true);
  await walkTo(18, 5, [[18, 4]]);
  const door = vi.spyOn(TextBox.prototype, 'print'); place(18, 5, 'up');
  await enterStep('up', ['CinnabarIsland', 18, 4]); waitForProgram(door, 'CinnabarIslandDoorIsLockedText'); finishText();
  expect([at(), host.player.direction, getActiveScript()]).toEqual([['CinnabarIsland', 18, 5], 'down', null]);
  assertReleased(); assertStepCanStart();

  await walkTo(11, 12);
  await move('up', ['CinnabarPokecenter', 3, 7]);
  expect(host.gameMap.mapData?.name).toBe('CinnabarPokecenter');
  await move('up', ['CinnabarPokecenter', 3, 6]);
  await move('down', ['CinnabarIsland', 11, 12]);

  await walkTo(19, 8);
  place(19, 8, 'right'); setFlag('BADGE_5');
  await useSurfFromParty('right');
  expect([at(), getWalkBikeSurfState(), audio.getBattleAudioEngines().banks.lastMusicSoundId])
    .toEqual([['Route20', 0, 8], 2, 0xd6]);
  quietTrainers();
  for (let y = 9; y <= 15; y++) await move('down', ['Route20', 0, y]);
  await move('left', ['CinnabarIsland', 19, 15]);
  expect([at(), getWalkBikeSurfState(), host.player.surfPlayerState, host.player.spriteSheet === host.player.walkingSpriteSheet,
    host.pikachuFollower.visible, audio.getBattleAudioEngines().banks.lastMusicSoundId])
    .toEqual([['CinnabarIsland', 19, 15], 2, 2, false, false, 0xd6]);
  assertReleased();
});

it('uses SUPER ROD on the Cinnabar shore for the seeded Staryu and no-bite outcomes', async () => {
  debugSwitches.noEncounters = false;
  await world('CinnabarIsland', 10, 13, [mon()]); host.player.direction = 'down';
  expect(isNextTileShoreOrWater('OVERWORLD', host.gameMap.getTileAt(20, 29))).toBe(true);
  const random = pinOverworldRandomSequence([0, 1]); await openRodUse('SUPER_ROD', 'down');
  for (let frame = 0; frame < 1000 && getPikachuEmotionModifier() !== 2; frame++) tick();
  expect(text().toLowerCase()).toContain('used super rod');
  for (let frame = 0; frame < 1000 && live.bagMenu.fishingView === null; frame++) tick();
  for (let frame = 0; frame < 500 && live.bagMenu.fishingView?.phase !== 'text'; frame++) tick();
  expect(random.draws()).toBe(2); waitForPrompt(); tick(); tick(); tick(); expect(text().toLowerCase()).toContain('bite'); tap('a');
  for (let frame = 0; frame < 500 && live.bagMenu.fishingView !== null; frame++) tick();
  for (let frame = 0; frame < 1000 && host.state !== 'battle'; frame++) tick();
  expect([host.state, live.bagMenu.fishingView, text(), getActiveScript()]).toMatchObject(['battle', null, '', null]);
  expect([host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel]).toEqual([speciesInternalId('STARYU'), 15]);

  unpinOverworldRandom(); host.reset(); resetMainBattleRig(); installMemoryStorage();
  await world('CinnabarIsland', 10, 13, [mon()]); host.player.direction = 'down';
  const noBite = pinOverworldRandomSequence([0, 0]); await openRodUse('SUPER_ROD', 'down');
  for (let frame = 0; frame < 1000 && getPikachuEmotionModifier() !== 2; frame++) tick();
  for (let frame = 0; frame < 1000 && live.bagMenu.fishingView === null; frame++) tick();
  for (let frame = 0; frame < 500 && live.bagMenu.fishingView?.phase !== 'text'; frame++) tick();
  expect(noBite.draws()).toBe(2); waitForPrompt(); tick(); tick(); tick();
  expect(text().toLowerCase()).toContain('not even a nibble'); tap('a');
  for (let frame = 0; frame < 1000 && (host.state !== 'overworld' || host.player.isFishingAnimationActive); frame++) tick();
  expect([host.state, host.player.isFishingAnimationActive, getActiveScript()]).toEqual(['overworld', false, null]); assertReleased();

  unpinOverworldRandom();
  const waterSteps = pinOverworldRandomSequence(Array.from({ length: 200 }, () => 0));
  await world('CinnabarIsland', 5, 15, [mon()]); quietTrainers(); surf();
  for (let frame = 0; frame < 60; frame++) {
    const direction = frame % 2 === 0 ? 'right' : 'left';
    await move(direction, ['CinnabarIsland', frame % 2 === 0 ? 6 : 5, 15]);
    expect([host.state, host.session, getWalkBikeSurfState()]).toEqual(['overworld', null, 2]);
  }
  expect([at(), waterSteps.draws(), host.state, host.session]).toEqual([['CinnabarIsland', 5, 15], 0, 'overworld', null]);
});
