vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { isBoulderDustActive } from './events';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { getAllFlags, hasFlag, hasPushedBoulder, hasTriedPushingBoulder, isStrengthActive, resetMiscFlags,
  restoreStatusFlags1, setFlag, setStrengthActive } from './events';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem } from './list_state';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { setWalkBikeSurfState } from './overworld/bicycle';
import { getToggleableObjectFlags, hideObject, isToggledOff, showObject, TOGGLE } from './overworld/toggleable_objects';
import { disablePikachuFollowing, enablePikachuFollowing } from './pikachu/pikachu_following';
import { getActiveScript } from './script/script_controller';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';

// H1 checkpoint-02a: the five Seafoam Islands floors through the real main loop, with keys held like a player.
// Data (warps, objects, texts, switches) is in seafoam_islands.test.ts.

const DIRS: Record<string, Direction> = { U: 'up', D: 'down', L: 'left', R: 'right' };
const DELTA: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const EVENT_IN = 'EVENT_IN_SEAFOAM_ISLANDS';
const SONG_SEAFOAM = 0xe3, SONG_ROUTES3 = 0xf3;

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const mapName = (): string => host.gameMap.mapData?.name ?? '';
const song = () => audio.getBattleAudioEngines().banks.lastMusicSoundId;
const text = (): string => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const seafoamFlags = (): string[] => getAllFlags().filter(flag => flag.includes('SEAFOAM')).sort();
const snapshot = (): number[] => getToggleableObjectFlags();
/** The toggle indexes whose flag differs between two snapshots, in order. */
function changed(before: readonly number[]): number[] {
  const now = snapshot(), out: number[] = [];
  for (let index = 0; index < 0x100; index++) {
    const was = (before[index >> 3] & (1 << (index & 7))) !== 0, is = (now[index >> 3] & (1 << (index & 7))) !== 0;
    if (was !== is) out.push(index);
  }
  return out;
}
const sorted = (values: number[]): number[] => [...values].sort((a, b) => a - b);
const sortedFlags = (values: string[]): string[] => [...values].sort();
function boulder(id: string) {
  const found = host.overworldDeps().npcs.find(candidate => candidate.data.id === id);
  if (!found) throw new Error(`no ${id} on ${mapName()}`);
  return found;
}
function assertReleased(): void {
  expect([host.state, host.player.isMoving, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
}
function tap(button: GameButton): void {
  while (frameNow() % 4) tick();
  tick([button]); tick(); tick(); tick();
}
async function finishText(): Promise<void> {
  for (let i = 0; i < 4000 && (host.textBox.active || getActiveScript() || joyIgnore() !== 'none'); i++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
    await Promise.resolve();
  }
  expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
}
/** Holds A until something starts (text, script, pickup), as wardens_house_live.test.ts's interact does. */
function pressA(): void {
  for (let frame = 0; frame < 32 && !host.textBox.active && !getActiveScript(); frame++) tick(['a']);
  tick();
}
async function interact(): Promise<void> {
  pressA();
  expect(host.textBox.active || getActiveScript() !== null, 'A did nothing').toBe(true);
  await finishText();
}
function settle(): void {
  for (let i = 0; i < 400 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep
    || getActiveScript()); i++) tick();
}

let lastDustEnd = -1;
let hiddenAtDustEnd: string[] = [];
/** `[dir]`: hold the way until the boulder moves, let the dust run with no keys, and check the player stood still. */
async function push(dir: Direction): Promise<void> {
  const before = [host.player.mapStepX, host.player.mapStepY];
  for (let i = 0; i < 120 && host.state !== 'boulder_dust'; i++) tick([dir]);
  expect(host.state, `no push ${dir} at ${before}`).toBe('boulder_dust');
  for (let i = 0; i < 80 && host.state === 'boulder_dust'; i++) tick();
  lastDustEnd = frameNow();
  hiddenAtDustEnd = host.overworldDeps().npcs.filter(npc => npc.hidden).map(npc => npc.data.id);
  settle();
  expect([host.player.mapStepX, host.player.mapStepY], `player moved in push ${dir}`).toEqual(before);
}
/** A walk such as `U4 R8 [U] U`: steps by held direction, pushes for `[dir]`. `onPush(n)` runs after push n. */
async function walk(path: string, onPush?: (count: number) => void): Promise<void> {
  let pushes = 0;
  for (const match of path.matchAll(/\[([UDLR])\]|([UDLR])(\d*)/g)) {
    if (match[1]) {
      await push(DIRS[match[1]]!);
      pushes++;
      onPush?.(pushes);
    } else {
      for (let i = 0; i < Number(match[3] || 1); i++) await step(DIRS[match[2]!]!);
    }
  }
}

const HOLES: Record<string, readonly (readonly [number, number])[]> = {
  SeafoamIslands1F: [[17, 6], [24, 6]], SeafoamIslandsB1F: [[18, 6], [23, 6]],
  SeafoamIslandsB2F: [[19, 6], [22, 6]], SeafoamIslandsB3F: [[3, 16], [6, 16]],
};
/** The shortest walk to a square on this map, around visible NPCs, holes and warps (the goal may be a warp). */
function pathTo(goal: readonly [number, number]): Direction[] {
  const start = [host.player.mapStepX, host.player.mapStepY] as const;
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = new Set<string>();
  for (const candidate of host.overworldDeps().npcs) if (!candidate.hidden) blocked.add(key(candidate.mapStepX, candidate.mapStepY));
  for (const [x, y] of HOLES[mapName()] ?? []) blocked.add(key(x, y));
  const came = new Map<string, { from: string; dir: Direction }>();
  const seen = new Set([key(start[0], start[1])]);
  const queue: [number, number][] = [[start[0], start[1]]];
  const moves: [Direction, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    if (x === goal[0] && y === goal[1]) {
      const dirs: Direction[] = [];
      for (let k = key(x, y); k !== key(start[0], start[1]); k = came.get(k)!.from) dirs.unshift(came.get(k)!.dir);
      return dirs;
    }
    for (const [dir, dx, dy] of moves) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (seen.has(next) || blocked.has(next)) continue;
      if (nx < 0 || ny < 0 || nx >= host.gameMap.width * 2 || ny >= host.gameMap.height * 2) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      const standing = host.gameMap.getTileAt(2 * x, 2 * y + 1);
      const front = host.gameMap.getTileAt(2 * nx, 2 * ny + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      const isGoal = nx === goal[0] && ny === goal[1];
      if (!isGoal && host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); came.set(next, { from: key(x, y), dir }); queue.push([nx, ny]);
    }
  }
  throw new Error(`no walk from ${start} to ${goal} on ${mapName()}`);
}
async function goTo(goal: readonly [number, number]): Promise<void> {
  for (const dir of pathTo(goal)) await step(dir);
}
/** A direction in which one step lands on a square nothing blocks, or null. */
function freeDirection(): Direction | null {
  for (const dir of ['left', 'right', 'up', 'down'] as const) {
    const [dx, dy] = DELTA[dir];
    try {
      const path = pathTo([host.player.mapStepX + dx, host.player.mapStepY + dy]);
      if (path.length === 1 && path[0] === dir) return dir;
    } catch { /* blocked */ }
  }
  return null;
}

// Each drop: a walk from a start square, the boulder that moves, the switches it hides and shows, its event.
interface DropCase {
  name: string; map: string; start: readonly [number, number]; shown: readonly number[]; walk: string;
  boulder: string; hides: number; shows: number; event: string; flags: string[];
}
async function runDrop(c: DropCase): Promise<void> {
  for (const toggle of c.shown) showObject(toggle);
  await world(c.map, c.start[0], c.start[1], []);
  setStrengthActive(true);
  const before = snapshot();
  const drop = boulder(c.boulder);
  const cutFrames: number[] = [];
  vi.spyOn(audio, 'playSFX').mockImplementation(async name => { if (name === 'cut') cutFrames.push(frameNow()); });
  const pushes = (c.walk.match(/\[/g) ?? []).length;
  const hiddenAfter: boolean[] = [];
  const dustEnds: number[] = [];
  await walk(c.walk, () => { hiddenAfter.push(hiddenAtDustEnd.includes(c.boulder)); dustEnds.push(lastDustEnd); }); // in the tick of `cut`
  expect(hiddenAfter.map((hidden, index) => hidden && index === pushes - 1 ? 'last' : hidden ? 'early' : 'shown'),
    c.name).toEqual([...Array(pushes - 1).fill('shown'), 'last']);
  expect(cutFrames, c.name).toEqual(dustEnds);
  expect(seafoamFlags(), c.name).toEqual(sortedFlags(c.flags));
  expect(hasFlag(c.event), c.name).toBe(true);
  expect(changed(before), c.name).toEqual(sorted([c.hides, c.shows]));
  expect([isToggledOff(c.hides), isToggledOff(c.shows), hasPushedBoulder()], c.name).toEqual([true, false, false]);
  expect(drop.hidden, c.name).toBe(true);
  const free = freeDirection();
  expect(free, `${c.name}: the player cannot step after the drop`).not.toBeNull();
  if (free) {
    const from = [host.player.mapStepX, host.player.mapStepY];
    await step(free);
    expect([host.player.mapStepX - from[0], host.player.mapStepY - from[1]], c.name).toEqual(DELTA[free]);
  }
  assertReleased();
}

// Route 20's reset. Each switch the reset touches gets its ASM value when the pair is not complete.
const ALL_SWITCHES = [
  TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1,
  TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2,
  TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3,
  TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2,
] as const;
/** Fresh game: hidden for E1-E4, E7-EA; shown for DF, E0, E5, E6. */
const START_HIDDEN = new Set<number>([TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2,
  TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3,
  TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2]);
/** Every switch set to the opposite of its fresh state, so the reset's writes show. */
const MARKER = new Map<number, boolean>(ALL_SWITCHES.map(index => [index, !START_HIDDEN.has(index)]));
function stageMarker(): void {
  for (const [index, hidden] of MARKER) if (hidden) hideObject(index); else showObject(index);
}
/** Route20BoulderScript's writes (scripts/Route20.asm:2-49), applied to the hidden state of each switch. */
function afterReset(seafoam3Both: boolean, seafoam4Both: boolean): Map<number, boolean> {
  const after = new Map(MARKER);
  if (!seafoam3Both) {
    after.set(TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1, false); after.set(TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_2, false);
    for (const index of [TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2,
      TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2,
      TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3, TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4]) after.set(index, true);
  }
  if (!seafoam4Both) {
    after.set(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1, false); after.set(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2, false);
    after.set(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1, true); after.set(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2, true);
  }
  return after;
}
function expectSwitches(expected: Map<number, boolean>, label: string): void {
  expect(ALL_SWITCHES.map(index => [index, isToggledOff(index)]), label)
    .toEqual(ALL_SWITCHES.map(index => [index, expected.get(index)]));
}

// The 28 warps between floors (zero-based, as our JSON has them): [x, y, destination, destWarpId].
type Warp = readonly [number, number, string, number];
const FLOOR_WARPS: Record<string, readonly Warp[]> = {
  SeafoamIslands1F: [[4, 17, 'Route20', 0], [5, 17, 'Route20', 0], [26, 17, 'Route20', 1], [27, 17, 'Route20', 1],
    [7, 5, 'SeafoamIslandsB1F', 1], [25, 3, 'SeafoamIslandsB1F', 6], [23, 15, 'SeafoamIslandsB1F', 4]],
  SeafoamIslandsB1F: [[4, 2, 'SeafoamIslandsB2F', 0], [7, 5, 'SeafoamIslands1F', 4], [13, 7, 'SeafoamIslandsB2F', 2],
    [19, 15, 'SeafoamIslandsB2F', 3], [23, 15, 'SeafoamIslands1F', 6], [25, 11, 'SeafoamIslandsB2F', 5],
    [25, 3, 'SeafoamIslands1F', 5]],
  SeafoamIslandsB2F: [[5, 3, 'SeafoamIslandsB1F', 0], [5, 13, 'SeafoamIslandsB3F', 0], [13, 7, 'SeafoamIslandsB1F', 2],
    [19, 15, 'SeafoamIslandsB1F', 3], [25, 3, 'SeafoamIslandsB3F', 3], [25, 11, 'SeafoamIslandsB1F', 5],
    [25, 14, 'SeafoamIslandsB3F', 4]],
  SeafoamIslandsB3F: [[5, 12, 'SeafoamIslandsB2F', 1], [8, 6, 'SeafoamIslandsB4F', 2], [25, 4, 'SeafoamIslandsB4F', 3],
    [25, 3, 'SeafoamIslandsB2F', 4], [25, 14, 'SeafoamIslandsB2F', 6], [20, 17, 'SeafoamIslandsB4F', 0],
    [21, 17, 'SeafoamIslandsB4F', 1]],
  SeafoamIslandsB4F: [[20, 17, 'SeafoamIslandsB3F', 5], [21, 17, 'SeafoamIslandsB3F', 6], [11, 7, 'SeafoamIslandsB3F', 1],
    [25, 4, 'SeafoamIslandsB3F', 2]],
};
const BY_FLOOR = Object.entries(FLOOR_WARPS).map(([floor, warps]) => [floor, warps.filter(([, , dest]) => dest !== 'Route20')] as const);

// The walks, from the brief (notes/414 section 9.6).
const WALK_1F_HOLE_1 = 'U4 R8 U R6 [U] U [U] U [U] U [U] U R U [L]';
const WALK_1F_HOLE_2 = 'R14 D4 R5 [U] U R U [L] L [L]';
const WALK_B3F_TO_PUSH_7 = 'U R6 D4 R5 D3 L8 U2 L2 U [L] D R3 [U] U [U] U L [D] D R D [L] L [L] D2 L3 U3 [L]';
const WALK_B3F_TO_PUSH_8 = `${WALK_B3F_TO_PUSH_7} R [D]`;
const WALK_B3F_TWO = `${WALK_B3F_TO_PUSH_8} L2 [L] L [D]`;
const WALK_B3F_OBJECT_2_ONLY = `${WALK_B3F_TO_PUSH_7} L [L] L [D]`;

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  restoreStatusFlags1(0); resetMiscFlags(); setJoyIgnore('none'); setStrengthActive(false);
  disablePikachuFollowing();
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  enablePikachuFollowing();
  setWalkBikeSurfState(0);
  host.reset();
  vi.restoreAllMocks();
});

function quietTrainers(): void {
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = true;
}

it('opens both Route 20 cave doors onto 1F, and leaves by 1F\'s two exits to the squares they name', async () => {
  const sfx = vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  for (const [x, y, arrival, exit] of [[48, 6, [4, 17], [48, 6]], [58, 10, [26, 17], [58, 10]]] as const) {
    await world('Route20', x, y, []); quietTrainers();
    sfx.mockClear();
    await step('up');
    expect([at(), song(), sfx.mock.calls.map(([name]) => name)], `door at ${x},${y}`)
      .toEqual([['SeafoamIslands1F', ...arrival], SONG_SEAFOAM, ['go_outside']]);
    assertReleased();
    await step('up');
    expect(at()).toEqual(['SeafoamIslands1F', arrival[0], arrival[1] - 1]);
    sfx.mockClear();
    await step('down');
    quietTrainers();
    expect([at(), song(), sfx.mock.calls.map(([name]) => name)]).toEqual([['Route20', ...exit], SONG_ROUTES3, ['go_outside']]);
    assertReleased();
    await step('down');
    const free = freeDirection();
    expect(free, 'a free square beside the door').not.toBeNull();
    const from = [host.player.mapStepX, host.player.mapStepY];
    await step(free!);
    expect([host.player.mapStepX - from[0], host.player.mapStepY - from[1]]).toEqual(DELTA[free!]);
  }
});

it.each([[4, 48, 6], [5, 48, 6], [26, 58, 10], [27, 58, 10]])('leaves 1F by the mat at (%i,17) for Route 20 (%i,%i)', async (x, routeX, routeY) => {
  await world('SeafoamIslands1F', x, 16, []);
  await step('down');
  expect(at()).toEqual(['Route20', routeX, routeY]);
});

it.each(BY_FLOOR)('takes every warp from %s to the square its destination names, and turns STRENGTH off', async (floor, warps) => {
  // All four boulders are down, so the current is off: with it on, B3F's and B4F's bottom squares carry the player away
  // (checkpoint-03, main_seafoam_current.test.ts).
  setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE');
  setFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE');
  for (const [x, y, dest, destId] of warps) {
    const target = FLOOR_WARPS[dest]![destId]!;
    let took = false;
    for (const surfing of [false, true]) {
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const [dx, dy] = DELTA[dir];
        const start = [x - dx, y - dy] as const;
        await world(floor, start[0], start[1], []);
        if (!surfing && !host.gameMap.isWalkable(2 * start[0], 2 * start[1])) continue;
        if (surfing) { setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); }
        setStrengthActive(true);
        await step(dir);
        if (at()[0] === dest) {
          expect([at(), isStrengthActive()], `${floor} ${x},${y}`).toEqual([[dest, target[0], target[1]], false]);
          took = true;
          break;
        }
      }
      if (took) break;
    }
    expect(took, `${floor} warp ${x},${y} to ${dest} ${destId}`).toBe(true);
  }
});

it('drops 1F\'s boulder1 into the hole at (17,6), shows B1F\'s boulder1, and leaves the player free', async () => {
  await runDrop({ name: '1F hole 1', map: 'SeafoamIslands1F', start: [4, 16], shown: [], walk: WALK_1F_HOLE_1,
    boulder: 'boulder1', hides: TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1, shows: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1,
    event: 'EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE', flags: [EVENT_IN, 'EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE'] });
});

it('drops 1F\'s boulder2 into the hole at (24,6), shows B1F\'s boulder2, and leaves the player free', async () => {
  await runDrop({ name: '1F hole 2', map: 'SeafoamIslands1F', start: [7, 4], shown: [], walk: WALK_1F_HOLE_2,
    boulder: 'boulder2', hides: TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_2, shows: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2,
    event: 'EVENT_SEAFOAM1_BOULDER2_DOWN_HOLE', flags: [EVENT_IN, 'EVENT_SEAFOAM1_BOULDER2_DOWN_HOLE'] });
});

it.each([
  { name: 'B1F hole 1', map: 'SeafoamIslandsB1F', start: [18, 7] as const, walk: 'L2 U [R]', boulder: 'boulder1',
    hides: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1, shows: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1,
    event: 'EVENT_SEAFOAM2_BOULDER1_DOWN_HOLE', shown: [TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2] },
  { name: 'B1F hole 2', map: 'SeafoamIslandsB1F', start: [23, 7] as const, walk: 'L2 U [R]', boulder: 'boulder2',
    hides: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2, shows: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2,
    event: 'EVENT_SEAFOAM2_BOULDER2_DOWN_HOLE', shown: [TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2] },
  { name: 'B2F hole 1', map: 'SeafoamIslandsB2F', start: [19, 7] as const, walk: 'L2 U [R]', boulder: 'boulder1',
    hides: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, shows: TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3,
    event: 'EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE', shown: [TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2] },
  { name: 'B2F hole 2', map: 'SeafoamIslandsB2F', start: [22, 7] as const, walk: 'R2 U [L]', boulder: 'boulder2',
    hides: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2, shows: TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4,
    event: 'EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE', shown: [TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2] },
])('drops $name and shows the boulder below it', async c => {
  await runDrop({ ...c, flags: [c.event], });
});

it('drops B3F\'s object 2 and object 3 in one walk: push 7 drops nothing, push 8 drops object 3, push 10 drops object 2', async () => {
  await world('SeafoamIslandsB3F', 5, 11, []);
  setStrengthActive(true);
  const before = snapshot();
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  await walk(WALK_B3F_TWO, count => {
    if (count === 7) expect(changed(before), 'push 7').toEqual([]);
    if (count === 8) expect(changed(before), 'push 8').toEqual(sorted([TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2]));
    if (count === 8) expect(boulder('boulder3').hidden, 'object 3 after push 8').toBe(true);
    if (count === 10) expect(boulder('boulder2').hidden, 'object 2 after push 10').toBe(true);
  });
  expect(changed(before)).toEqual(sorted([TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2,
    TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2]));
  expect([boulder('boulder1').mapStepX, boulder('boulder1').mapStepY, boulder('boulder1').hidden]).toEqual([2, 14, false]);
  expect([boulder('boulder4').mapStepX, boulder('boulder4').mapStepY, boulder('boulder4').hidden]).toEqual([9, 12, false]);
  expect(seafoamFlags()).toEqual(['EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE']);
  assertReleased();
});

it('a plain push on 1F clears the bit, drops nothing, and changes no switch', async () => {
  await world('SeafoamIslands1F', 26, 8, []);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  const before = snapshot();
  await push('up');
  expect([boulder('boulder2').mapStepX, boulder('boulder2').mapStepY, boulder('boulder2').hidden]).toEqual([26, 6, false]);
  expect([hasPushedBoulder(), changed(before), seafoamFlags()]).toEqual([false, [], [EVENT_IN]]);
  assertReleased();
});

it('a bit left set by a real push in the Warden\'s House is taken by 1F\'s first pass, with no drop', async () => {
  await world('WardensHouse', 7, 4, []);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  await push('right');
  expect(hasPushedBoulder()).toBe(true);
  await world('SeafoamIslands1F', 4, 16, []);
  const before = snapshot();
  for (let i = 0; i < 4; i++) tick();
  expect([hasPushedBoulder(), changed(before), seafoamFlags()]).toEqual([false, [], [EVENT_IN]]);
  expect([boulder('boulder1').mapStepX, boulder('boulder1').mapStepY, boulder('boulder2').mapStepX]).toEqual([18, 10, 26]);
  assertReleased();
});

it('moves B1F\'s boulders on: one into the hole at (18,6) onto B2F, then B2F\'s on into the hole at (19,6) onto B3F\'s (18,6)', async () => {
  // 1F's two drops first, then up through B1F's warp at (7,5).
  await world('SeafoamIslands1F', 4, 16, []);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  await walk(WALK_1F_HOLE_1);
  await world('SeafoamIslands1F', 7, 4, []); setStrengthActive(true);
  await walk(WALK_1F_HOLE_2);
  expect(seafoamFlags()).toEqual(sortedFlags([EVENT_IN, 'EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM1_BOULDER2_DOWN_HOLE']));
  await goTo([7, 5]);
  expect(at()).toEqual(['SeafoamIslandsB1F', 7, 5]);
  setStrengthActive(true);
  expect([isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2)])
    .toEqual([false, false]);
  await goTo([16, 6]);
  await push('right');
  expect([isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1), seafoamFlags().includes('EVENT_SEAFOAM2_BOULDER1_DOWN_HOLE')])
    .toEqual([false, true]);
  await goTo([4, 2]);
  expect(at()).toEqual(['SeafoamIslandsB2F', 5, 3]);
  setStrengthActive(true);
  await goTo([17, 6]);
  await push('right');
  expect(isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3)).toBe(false);
  expect(hasFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE')).toBe(true);
  assertReleased();
  // Surfing on B3F's (18,7) facing up, STRENGTH on: the boulder on (18,6) does not move. The second event stops the
  // current, which would carry the player off this square (checkpoint-03).
  setFlag('EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE');
  await world('SeafoamIslandsB3F', 18, 7, []);
  setStrengthActive(true);
  expect(boulder('boulder5').hidden).toBe(false);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  audio.playDefaultMusic('surfing');
  host.player.direction = 'up';
  for (let i = 0; i < 200; i++) tick(['up']);
  expect([host.state, boulder('boulder5').mapStepX, boulder('boulder5').mapStepY]).toEqual(['overworld', 18, 6]);
});

// Route 20's reset. The ASM runs Route20_Script on every pass, including the first one after a warp in
// (JoypadOverworld calls RunMapScript, home/overworld.asm:55 and 1579-1583), so it runs on arrival here too.
it.each([
  { name: 'nothing solved', events: [] as string[], s3: false, s4: false },
  { name: 'SEAFOAM3 solved, SEAFOAM4 half', events: ['EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE'], s3: true, s4: false },
  { name: 'SEAFOAM4 solved, SEAFOAM3 half', events: ['EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE'], s3: false, s4: true },
  { name: 'both solved', events: ['EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE'], s3: true, s4: true },
])('resets Route 20\'s switches when a 1F visit precedes it: $name', async ({ events, s3, s4 }) => {
  await world('Route20', 48, 6, []); quietTrainers();
  stageMarker();
  for (const flag of events) setFlag(flag);
  await step('up');
  expect(at()).toEqual(['SeafoamIslands1F', 4, 17]);
  expect(hasFlag(EVENT_IN)).toBe(true);
  await step('up'); await step('down');
  expect(at()).toEqual(['Route20', 48, 6]);
  expect(seafoamFlags()).toEqual(sortedFlags(events));
  expectSwitches(afterReset(s3, s4), `${s3}/${s4}`);
  expect(hasFlag(EVENT_IN)).toBe(false);
  assertReleased();
});

it('leaves the switches alone when Route 20 is reached without a 1F visit', async () => {
  stageMarker();
  setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE');
  await world('Route20', 48, 5, []); quietTrainers();
  for (let i = 0; i < 4; i++) tick();
  expectSwitches(MARKER, 'no 1F visit');
  expect(seafoamFlags()).toEqual(['EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE']);
  assertReleased();
});

it('adds up two visits: object 2 on the first, object 3 on the second, both events set and the pair solved', async () => {
  // Visit 1: object 3 is left at (6,15), next to its hole, and object 2 goes down (3,16).
  await world('SeafoamIslandsB3F', 5, 11, []);
  setStrengthActive(true);
  await walk(WALK_B3F_OBJECT_2_ONLY);
  expect([seafoamFlags(), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2),
    isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2)])
    .toEqual([['EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE'], true, false, false, true]);
  // Out by 1F's door: B2F, B1F, 1F, then Route 20, whose reset runs on arrival. B2F and B1F meet at (13,7).
  await goTo([5, 12]);
  expect(at()).toEqual(['SeafoamIslandsB2F', 5, 13]);
  await goTo([13, 7]);
  expect(at()).toEqual(['SeafoamIslandsB1F', 13, 7]);
  await goTo([7, 5]);
  expect(at()).toEqual(['SeafoamIslands1F', 7, 5]);
  await goTo([4, 17]);
  expect(at()).toEqual(['Route20', 48, 6]);
  quietTrainers();
  expect([isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1)])
    .toEqual([false, true]);
  // Back in by the same door, through B1F to B2F's (13,7), then to B3F's (5,12) and one step up.
  await step('up');
  expect(at()).toEqual(['SeafoamIslands1F', 4, 17]);
  await goTo([7, 5]);
  expect(at()).toEqual(['SeafoamIslandsB1F', 7, 5]);
  await goTo([13, 7]);
  expect(at()).toEqual(['SeafoamIslandsB2F', 13, 7]);
  await goTo([5, 13]);
  expect(at()).toEqual(['SeafoamIslandsB3F', 5, 12]);
  await step('up');
  // Visit 2: push 8 drops object 3 into the hole at (6,16).
  setStrengthActive(true);
  const before = snapshot();
  await walk(WALK_B3F_TO_PUSH_8, count => {
    if (count === 8) expect(changed(before)).toEqual(sorted([TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2, TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2]));
  });
  // 1F's pass sets EVENT_IN_SEAFOAM_ISLANDS again on the way back in; no Route 20 pass has cleared it since.
  expect(seafoamFlags()).toEqual(sortedFlags([EVENT_IN, 'EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE']));
  expect([isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2),
    isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2)])
    .toEqual([false, true, true, false]);
  assertReleased();
});

it('takes CONTINUE on 1F after a drop and a moved boulder: the same square, the moved one back on its first square, the dropped one still gone', async () => {
  // 1F: hole 1 dropped, boulder2 pushed up one, saved at (26,8).
  await world('SeafoamIslands1F', 4, 16, []);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  await walk(WALK_1F_HOLE_1);
  await goTo([26, 8]);
  await push('up');
  expect(boulder('boulder2').mapStepY).toBe(6);
  await saveAndContinue();
  expect(at()).toEqual(['SeafoamIslands1F', 26, 8]);
  expect([boulder('boulder1').hidden, boulder('boulder2').mapStepY, boulder('boulder2').hidden]).toEqual([true, 7, false]);
  expect([isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1), seafoamFlags()])
    .toEqual([false, sortedFlags([EVENT_IN, 'EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE'])]);
  assertReleased();
});

it('takes CONTINUE on 1F at its door square (4,17), and on B4F after the B3F drop', async () => {
  await world('SeafoamIslands1F', 4, 17, []);
  await saveAndContinue();
  expect(at()).toEqual(['SeafoamIslands1F', 4, 17]);
  assertReleased();
  // B3F object 2 dropped, then saved on B4F.
  // Object 2's drop, staged as above.
  setFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE');
  hideObject(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1); showObject(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1);
  await world('SeafoamIslandsB4F', 8, 15, []);
  await saveAndContinue();
  expect(at()).toEqual(['SeafoamIslandsB4F', 8, 15]);
  expect([boulder('boulder1').hidden, boulder('boulder2').hidden]).toEqual([false, true]);
  assertReleased();
});

it('takes CONTINUE on B1F after a drop and a moved boulder: the moved one is back on its first square, the dropped one still gone', async () => {
  showObject(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1); showObject(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2);
  await world('SeafoamIslandsB1F', 22, 7, []);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  await walk('L U [R]');
  expect([boulder('boulder2').hidden, isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2)]).toEqual([true, false]);
  // The left-hand boulder1 at (17,6), pushed up one square from (17,7), is moved but not dropped.
  await world('SeafoamIslandsB1F', 17, 7, []);
  setStrengthActive(true);
  await push('up');
  expect(boulder('boulder1').mapStepY).toBe(5);
  await saveAndContinue();
  expect(at()).toEqual(['SeafoamIslandsB1F', 17, 7]);
  expect([boulder('boulder1').mapStepY, boulder('boulder1').hidden, boulder('boulder2').hidden,
    isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2)]).toEqual([6, false, true, false]);
  assertReleased();
});

it('takes CONTINUE on B2F and on B3F after a drop and a moved boulder', async () => {
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  showObject(TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1); showObject(TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2);
  await world('SeafoamIslandsB2F', 22, 7, []);
  setStrengthActive(true);
  await walk('R2 U [L]'); // boulder2 goes down (22,6)
  await world('SeafoamIslandsB2F', 18, 7, []); // the other side of the wall between the two holes
  setStrengthActive(true);
  await push('up');
  expect(boulder('boulder1').mapStepY).toBe(5);
  await saveAndContinue();
  expect(at()).toEqual(['SeafoamIslandsB2F', 18, 7]);
  expect([boulder('boulder1').hidden, boulder('boulder1').mapStepY, boulder('boulder2').hidden,
    isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4)]).toEqual([false, 6, true, false]);
  assertReleased();
  await world('SeafoamIslandsB3F', 5, 11, []);
  setStrengthActive(true);
  await walk(WALK_B3F_TO_PUSH_8); // object 3 goes down (6,16); objects 1 and 4 are moved
  expect([boulder('boulder1').mapStepX, boulder('boulder3').hidden]).toEqual([3, true]);
  await saveAndContinue();
  expect(at()).toEqual(['SeafoamIslandsB3F', 6, 14]);
  expect(['boulder1', 'boulder2', 'boulder3', 'boulder4', 'boulder5', 'boulder6'].map(id =>
    [boulder(id).mapStepX, boulder(id).mapStepY, boulder(id).hidden])).toEqual([
    [5, 14, false], [3, 15, false], [8, 14, true], [9, 14, false], [18, 6, true], [19, 6, false]]);
  assertReleased();
});

it('the three hidden items come once each: the Nugget on B2F, the Max Elixer on B3F, the Ultra Ball on B4F', async () => {
  const cases = [
    { map: 'SeafoamIslandsB2F', start: [15, 14] as const, facing: 'down' as const, item: 'NUGGET', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B2F_NUGGET' },
    { map: 'SeafoamIslandsB3F', start: [8, 16] as const, facing: 'right' as const, item: 'MAX_ELIXER', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B3F_MAX_ELIXER' },
    { map: 'SeafoamIslandsB4F', start: [25, 16] as const, facing: 'down' as const, item: 'ULTRA_BALL', flag: 'HIDDEN_ITEM_SEAFOAM_ISLANDS_B4F_ULTRA_BALL' },
  ];
  for (const c of cases) {
    await world(c.map, c.start[0], c.start[1], []);
    host.player.direction = c.facing;
    await interact();
    expect([host.bag.getCount(c.item), hasFlag(c.flag)], c.map).toEqual([1, true]);
    host.player.direction = c.facing;
    pressA();
    for (let i = 0; i < 60; i++) tick();
    expect([host.textBox.active, getActiveScript(), host.bag.getCount(c.item)], `${c.map} second time`).toEqual([false, null, 1]);
    assertReleased();
  }
});

it('shows the boulder and sign texts', async () => {
  // BoulderText prints when STRENGTH is off, for a boulder in front of the player on each floor.
  showObject(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1);
  showObject(TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1);
  showObject(TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1);
  const spots: [string, readonly [number, number], Direction][] = [
    ['SeafoamIslands1F', [18, 11], 'up'], ['SeafoamIslandsB1F', [17, 7], 'up'], ['SeafoamIslandsB2F', [18, 7], 'up'],
    ['SeafoamIslandsB3F', [4, 14], 'right'],
  ];
  for (const [map, [x, y], facing] of spots) {
    await world(map, x, y, []);
    host.player.direction = facing;
    pressA();
    expect(waitForText('requires strength'), map).toContain('requires strength');
    await finishText();
  }
  // B4F's boulder1 at (4,15) from the water at (4,14), surfing, with the current stopped (checkpoint-03).
  setFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE');
  await world('SeafoamIslandsB4F', 4, 14, []);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  host.player.direction = 'down';
  pressA();
  expect(waitForText('requires strength'), 'B4F').toContain('requires strength');
  await finishText();
  setWalkBikeSurfState(0); host.player.surfPlayerState = 0; host.player.syncBikeSprite();
  // The B4F signs: (9,15) from (8,15) facing right, and (23,1) from (22,1) facing right.
  for (const [start, expected] of [[[8, 15], 'boulders might change the flow'],
    [[22, 1], 'danger fast current']] as const) {
    await world('SeafoamIslandsB4F', start[0], start[1], []);
    host.player.direction = 'right';
    pressA();
    expect(waitForText(expected), `sign at ${start}`).toContain(expected);
    await finishText();
  }
});

/** Ticks until the box shows the expected words (or the frame cap), and returns what it shows in lower case. */
function waitForText(expected: string): string {
  for (let i = 0; i < 900 && !text().toLowerCase().includes(expected); i++) tick();
  return text().toLowerCase();
}

it.each(['ESCAPE_ROPE', 'DIG'] as const)('%s from 1F after one drop leaves for the last healing town (PalletTown here), not Route 20, and the switches stay as they were', async item => {
  // ItemUseEscapeRope (DIG uses the same body) sets BIT_ESCAPE_WARP, and WarpFound's escape branch takes
  // wLastBlackoutMap, which only a Pokemon Center heal sets. Route 20's reset never runs on this exit.
  const digger = mon(25, 20); digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
  await world('SeafoamIslands1F', 4, 16, item === 'DIG' ? [digger] : [mon()]);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  await walk(WALK_1F_HOLE_1);
  expect(seafoamFlags()).toEqual(sortedFlags([EVENT_IN, 'EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE']));
  const before = snapshot();
  if (item === 'DIG') await useFieldMoveFromMenu(); else await useBagItem('ESCAPE_ROPE');
  for (let i = 0; i < 3000 && !(at()[0] === 'PalletTown' && host.state === 'overworld' && !host.player.isMoving); i++) {
    tick(host.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
    if (i % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0)); // the warp's map load runs between ticks
  }
  expect(at()[0], item).toBe('PalletTown');
  for (let i = 0; i < 4; i++) tick();
  expect(seafoamFlags(), item).toEqual(sortedFlags([EVENT_IN, 'EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE']));
  expect(changed(before), item).toEqual([]);
  assertReleased();
  // The next time the player is on Route 20, however they got there, its script puts both boulders back.
  await world('Route20', 48, 7, []); quietTrainers();
  for (let i = 0; i < 4; i++) tick();
  expect([isToggledOff(TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1)], item).toEqual([false, true]);
  expect(seafoamFlags(), item).toEqual(['EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE']);
});

it('after a battle ends with UP held, the boulder does not move on the first pass and does on the next', async () => {
  await world('SeafoamIslands1F', 18, 11, [fighter()]);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  // The pass that sets the tried bit is the last overworld joypad read before the battle, with UP held. The
  // battle then starts with that stale direction still in hJoyHeld: .battleOccurred's discard is what clears it.
  for (let i = 0; i < 40 && !hasTriedPushingBoulder(); i++) tick(['up']);
  expect([hasTriedPushingBoulder(), boulder('boulder1').mapStepY]).toEqual([true, 10]);
  host.startBattle(mon(19, 3));
  for (let i = 0; i < 5000 && host.state !== 'battle'; i++) tick();
  expect(host.state).toBe('battle');
  // UP stays held through the battle's last joypad reads, so hJoyHeld has it when the battle ends.
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) tick([...battlePulse(), 'up']);
  // UP stays held from the battle's end. The first pass must not push (hJoyHeld was discarded at .battleOccurred);
  // a later pass with UP still held does, and the boulder then moves into the square above.
  let firstOverworld = -1, pushFrame = -1;
  for (let i = 0; i < 2000 && pushFrame < 0; i++) {
    tick(['up']);
    if (host.state === 'overworld' && firstOverworld < 0) {
      firstOverworld = frameNow();
      expect(isBoulderDustActive(), 'no push on the first pass after the battle').toBe(false);
      expect(boulder('boulder1').mapStepY, 'first pass after the battle').toBe(10);
    }
    if (firstOverworld >= 0 && isBoulderDustActive()) pushFrame = frameNow();
  }
  expect(firstOverworld).toBeGreaterThan(0);
  // Passes run every second frame from the first overworld frame: the pass at +2 has no direction (the discard),
  // the pass at +4 pushes. Without the discard the push lands at +2, so this assertion is what catches it.
  expect(pushFrame - firstOverworld, 'the push comes on the second pass, not the first and not later').toBe(4);
  for (let i = 0; i < 200 && (host.state !== 'overworld' || host.player.isMoving || joyIgnore() !== 'none'); i++) tick();
  expect(boulder('boulder1').mapStepY).toBe(9);
  assertReleased();
});

it('after a lost battle with UP held, the blackout\'s map script pushes no boulder', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await world('SeafoamIslands1F', 18, 11, [loser]);
  setStrengthActive(true);
  const sfx = vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  for (let i = 0; i < 40 && !hasTriedPushingBoulder(); i++) tick(['up']);
  expect(hasTriedPushingBoulder()).toBe(true);
  host.startBattle(mon(19, 60));
  for (let i = 0; i < 5000 && host.state !== 'battle'; i++) tick();
  expect(host.state).toBe('battle');
  sfx.mockClear();
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) {
    const session = host.session;
    if (session && session.state.wBattleMonHP > 1) session.state.wBattleMonHP = 1;
    tick(frameNow() % 4 ? ['up'] : ['a', 'up']);
  }
  expect([host.state === 'battle', loser.currentHp], 'the battle was lost').toEqual([false, 0]);
  expect([isBoulderDustActive(), sfx.mock.calls.some(([name]) => name === 'push_boulder'), boulder('boulder1').mapStepY]).toEqual([false, false, 10]);
  for (let i = 0; i < 4000 && at()[0] !== 'PalletTown'; i++) {
    tick(); if (i % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  expect(at()[0]).toBe('PalletTown');
});

function fighter() {
  const result = mon(25, 100); result.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }]; return result;
}
/** The battle pulse from main_sea_routes.test.ts: fights with the first move until the wild battle ends. */
function battlePulse(): GameButton[] {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  if (session.state.wBattleMonHP > 0 && session.state.wBattleMonHP < 150) session.state.wBattleMonHP = 190;
  if (session.state.wEnemyMonHP > 1) session.state.wEnemyMonHP = 1;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
}
/** The bag's item from the start menu, as main_sea_routes.test.ts does it. */
async function useBagItem(item: string): Promise<void> {
  host.bag.items = [{ id: item, count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tap('a');
  for (let i = 0; i < 16; i++) tick(); tap('a');
  for (let i = 0; i < 3; i++) tick(); tap('a');
}
/** A field move from the party menu, as main_sea_routes.test.ts's useSurfFromMenu does it; the first party member's move. */
async function useFieldMoveFromMenu(): Promise<void> {
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tick(['a']);
  for (let i = 0; i < 24; i++) tick(); tick(['a']);
  for (let i = 0; i < 5; i++) tick(); tick(['a']);
}

/** Saves here, then takes CONTINUE from the title screen: whatever is right afterwards came from the save. */
async function saveAndContinue(): Promise<void> {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
    removeItem: (key: string) => { saved.delete(key); },
  });
  host.writeSave();
  host.reset(); await world('PalletTown', 5, 6, []);
  host.state = 'main_menu';
  const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
  for (let i = 0; i < 400 && !(host.state === 'overworld' && host.fade === 0); i++) {
    tick(); await new Promise(resolve => setTimeout(resolve, 0));
  }
  choice.mockRestore();
}
