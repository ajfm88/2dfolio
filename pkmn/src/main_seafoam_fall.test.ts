vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { isNoNpcFacePlayer, isStrengthActive, resetMiscFlags, restoreStatusFlags1, setFlag, setNoNpcFacePlayer, setStrengthActive } from './events';
import { joyHeld } from './input/input';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { clearAlwaysOnBike, getWalkBikeSurfState, setAlwaysOnBike, setWalkBikeSurfState } from './overworld/bicycle';
import { noBattles, setNoBattles } from './overworld/no_battles';
import { isToggledOff, showObject, TOGGLE } from './overworld/toggleable_objects';
import { enablePikachuFollowing } from './pikachu/pikachu_following';
import { getActiveScript } from './script/script_controller';
import * as renderer from './renderer';
import { debugSwitches, frameNow, gameLoopFrame, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { step } from './test/route7_route8_test_helpers';

// H1 checkpoint-02b (notes/414 §14.5): stepping onto a Seafoam hole drops the player to the next floor, through the
// real main loop, with keys held like a player. The table is in overworld/dungeon_warp.test.ts.

const DIRS: Record<string, Direction> = { U: 'up', D: 'down', L: 'left', R: 'right' };
const DELTA: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SONG_SEAFOAM = 0xe3, SONG_SURF = 0xd6;
const WALK_1F_HOLE_1 = 'U4 R8 U R6 [U] U [U] U [U] U [U] U R U [L]';
const HOLES: Record<string, readonly (readonly [number, number])[]> = {
  SeafoamIslands1F: [[17, 6], [24, 6]], SeafoamIslandsB1F: [[18, 6], [23, 6]],
  SeafoamIslandsB2F: [[19, 6], [22, 6]], SeafoamIslandsB3F: [[3, 16], [6, 16]],
};

type EscapeState = {
  phase: string; offsetY: number; direction: Direction; white: number;
  whiteFade: { direction: 'out' | 'in'; elapsed: number } | null; complete: boolean; isHole: boolean;
};
const live = host as typeof host & {
  escapeRope: EscapeState | null;
  escapeRopePending: Promise<void> | null;
  warpTransition: { phase: string; pending: Promise<void> | null } | null;
};

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const mapName = (): string => host.gameMap.mapData?.name ?? '';
const song = () => audio.getBattleAudioEngines().banks.lastMusicSoundId;
const text = (): string => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
function boulder(id: string) {
  const found = host.overworldDeps().npcs.find(candidate => candidate.data.id === id);
  if (!found) throw new Error(`no ${id} on ${mapName()}`);
  return found;
}
function assertReleased(): void {
  expect([host.state, host.player.isMoving, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
  expect(joyHeld(), 'the pad mask is clear').toBe(0);
}
async function finishText(): Promise<void> {
  for (let i = 0; i < 4000 && (host.textBox.active || getActiveScript() || joyIgnore() !== 'none'); i++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) { tick(['a']); tick(); tick(); tick(); } else tick();
    await Promise.resolve();
  }
  expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
}
function settleNow(): void {
  for (let i = 0; i < 400 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep
    || getActiveScript()); i++) tick();
}

/** One frame with the keys held. `draw` runs the real gameLoop (its canvas and sprite draws); otherwise one gameTick.
 *  An escape-rope load or a warp load is async, so its promise is awaited before the frame counts as done. */
async function advance(held: GameButton[] = [], draw = false): Promise<void> {
  if (draw) gameLoopFrame(held); else tick(held);
  await Promise.resolve(); await Promise.resolve();
  const pending = live.escapeRopePending ?? live.warpTransition?.pending ?? null;
  if (pending) await pending;
  await Promise.resolve(); await Promise.resolve();
}

/** Holds `dir` (and `held`) until the step onto a hole starts the fall. Returns P, the frame of the step's pass. */
async function stepIntoHole(dir: Direction, held: GameButton[] = [], draw = false): Promise<number> {
  const from = mapName();
  for (let i = 0; i < 100; i++) {
    await advance([dir, ...held], draw);
    if (host.state === 'escape_rope') return frameNow();
    if (mapName() !== from) throw new Error(`the map changed before the fall: ${mapName()}`);
  }
  throw new Error(`no fall from ${at()} with ${dir}`);
}
/** Runs with the given keys until the player is back in the overworld; returns the frame it happened. */
async function untilOverworld(held: GameButton[] = [], draw = false): Promise<number> {
  for (let i = 0; i < 400 && host.state !== 'overworld'; i++) await advance(held, draw);
  if (host.state !== 'overworld') throw new Error(`no landing from ${at()}`);
  return frameNow();
}
async function settle(): Promise<void> {
  for (let i = 0; i < 400 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep
    || getActiveScript()); i++) await advance();
}

/** The canvas's mean brightness, 0-255: 255 is a white screen. */
function brightness(): number {
  let sum = 0;
  for (let i = 0; i < output.pixels.length; i += 4) sum += output.pixels[i]! + output.pixels[i + 1]! + output.pixels[i + 2]!;
  return sum / (output.pixels.length / 4 * 3);
}

/** What a frame shows of the fall: the escape-rope phase (or overworld), the drop, the sheet, the song, the surf state. */
interface Seen { key: string; sheet: string; song: number; walk: number; pikachu: boolean; bright: number }
function observe(): Seen {
  const rope = live.escapeRope;
  const key = host.state !== 'escape_rope' || !rope ? 'overworld'
    : rope.phase === 'fall' || rope.phase === 'done' ? `${rope.phase}:${rope.offsetY}` : rope.phase;
  return { key, sheet: host.player.sheetName, song: song(), walk: getWalkBikeSurfState(), pikachu: host.pikachuFollower.visible, bright: brightness() };
}
/** Run-length encoding of the keys: [key, how many frames in a row]. */
function runs(keys: readonly string[]): [string, number][] {
  const out: [string, number][] = [];
  for (const key of keys) {
    const last = out[out.length - 1];
    if (last && last[0] === key) last[1]++; else out.push([key, 1]);
  }
  return out;
}

/** Plays a fall from P: returns what each frame showed, index 0 being P itself. */
async function fallSeen(dir: Direction, held: GameButton[] = [], draw = false): Promise<{ P: number; seen: Seen[] }> {
  const P = await stepIntoHole(dir, held, draw);
  const seen = [observe()];
  while (host.state === 'escape_rope' && seen.length < 200) {
    await advance(held, draw);
    seen.push(observe());
  }
  return { P, seen };
}

// Each frame from P: the holeWait ticks, the half picture, the fade, the white, the fade in, the wait, the five
// drops and the landing (notes/414 §14.3). Dropping to water adds the four frames of the surf copy.
const LAND_RUNS: [string, number][] = [['holeWait', 3], ['holeHalf', 2], ['fadeOut', 23], ['entryDelay', 32],
  ['fadeIn', 24], ['holeEnterWait', 51], ['fall:-64', 2], ['fall:-48', 2], ['fall:-32', 2], ['fall:-16', 2], ['overworld', 1]];
const WATER_RUNS: [string, number][] = [...LAND_RUNS.slice(0, -1), ['done:0', 4], ['overworld', 1]];

/** The battle driver. `win` ends the wild battle with a KO; otherwise the player's Pokemon stays at 1 HP and the wild
 *  one is kept alive, so a hit ends it. Both fight with the first move. */
function battlePulse(win: boolean): GameButton[] {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  if (win) {
    if (session.state.wBattleMonHP > 0 && session.state.wBattleMonHP < 150) session.state.wBattleMonHP = 190;
    if (session.state.wEnemyMonHP > 1) session.state.wEnemyMonHP = 1;
  } else {
    if (session.state.wBattleMonHP > 1) session.state.wBattleMonHP = 1;
    if (session.state.wEnemyMonHP < 200) session.state.wEnemyMonHP = 200;
  }
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
}

// The walks and pushes of main_seafoam.test.ts.
async function push(dir: Direction): Promise<void> {
  const before = [host.player.mapStepX, host.player.mapStepY];
  for (let i = 0; i < 120 && host.state !== 'boulder_dust'; i++) tick([dir]);
  expect(host.state, `no push ${dir} at ${before}`).toBe('boulder_dust');
  for (let i = 0; i < 80 && host.state === 'boulder_dust'; i++) tick();
  settleNow();
  expect([host.player.mapStepX, host.player.mapStepY], `the player moved in push ${dir}`).toEqual(before);
}
async function walk(path: string): Promise<void> {
  for (const match of path.matchAll(/\[([UDLR])\]|([UDLR])(\d*)/g)) {
    if (match[1]) await push(DIRS[match[1]]!);
    else for (let i = 0; i < Number(match[3] || 1); i++) await step(DIRS[match[2]!]!);
  }
}

/** The shortest walk to a square, around visible NPCs, holes and warps (the goal may be a warp). */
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
      const isGoal = nx === goal[0] && ny === goal[1];
      if (!isGoal && host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      const standing = host.gameMap.getTileAt(2 * x, 2 * y + 1);
      const front = host.gameMap.getTileAt(2 * nx, 2 * ny + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      seen.add(next); came.set(next, { from: key(x, y), dir }); queue.push([nx, ny]);
    }
  }
  throw new Error(`no walk from ${start} to ${goal} on ${mapName()}`);
}
async function goTo(goal: readonly [number, number]): Promise<void> {
  for (const dir of pathTo(goal)) await step(dir);
}

/** Ticks until the overworld is back with no text: A is tapped while a text box waits for it. */
function untilOverworldFree(): void {
  for (let i = 0; i < 30000 && (host.state !== 'overworld' || host.textBox.active); i++) {
    tick(host.textBox.active && host.textBox.isWaitingForInput ? ['a'] : []);
  }
}

/** The save and CONTINUE of main_seafoam.test.ts. */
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

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  restoreStatusFlags1(0); resetMiscFlags(); setJoyIgnore('none'); setStrengthActive(false);
  enablePikachuFollowing();
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  setWalkBikeSurfState(0); clearAlwaysOnBike(); setNoBattles(false); setNoNpcFacePlayer(false);
  unpinOverworldRandom();
  host.reset();
  vi.restoreAllMocks();
});

/** All four lower boulders down: no current on B3F or B4F, which would carry the player off the landing (checkpoint-03). */
function stopTheCurrents(): void {
  for (const floor of [3, 4]) for (const n of [1, 2]) setFlag(`EVENT_SEAFOAM${floor}_BOULDER${n}_DOWN_HOLE`);
}

// Item 2: the eight falls, each by a real step, then one step on the landing.
const FALLS = [
  { map: 'SeafoamIslands1F', start: [18, 6], dir: 'left', dest: 'SeafoamIslandsB1F', land: [18, 7], after: 'left' },
  { map: 'SeafoamIslands1F', start: [25, 6], dir: 'left', dest: 'SeafoamIslandsB1F', land: [23, 7], after: 'left' },
  { map: 'SeafoamIslandsB1F', start: [17, 6], dir: 'right', dest: 'SeafoamIslandsB2F', land: [19, 7], after: 'left' },
  { map: 'SeafoamIslandsB1F', start: [22, 6], dir: 'right', dest: 'SeafoamIslandsB2F', land: [22, 7], after: 'right' },
  { map: 'SeafoamIslandsB2F', start: [18, 6], dir: 'right', dest: 'SeafoamIslandsB3F', land: [18, 7], after: 'down' },
  { map: 'SeafoamIslandsB2F', start: [23, 6], dir: 'left', dest: 'SeafoamIslandsB3F', land: [19, 7], after: 'down' },
  { map: 'SeafoamIslandsB3F', start: [2, 16], dir: 'right', dest: 'SeafoamIslandsB4F', land: [4, 14], after: 'down' },
  { map: 'SeafoamIslandsB3F', start: [7, 16], dir: 'left', dest: 'SeafoamIslandsB4F', land: [5, 14], after: 'down' },
] as const;
it.each(FALLS)('falls from $map $start $dir to $dest $land, still facing $dir (O-61), with STRENGTH off and input free, and one step on the landing', async c => {
  stopTheCurrents();
  await world(c.map, c.start[0], c.start[1], [mon()]);
  setStrengthActive(true); setNoBattles(true); setNoNpcFacePlayer(true);
  setAlwaysOnBike(true); // with it kept, CheckForceBikeOrSurf returns at once and the player would stand on the water
  await stepIntoHole(c.dir);
  host.ow.encounterCooldown = 2;
  await untilOverworld();
  expect(host.ow.encounterCooldown, 'EnterMap gives the three steps without a wild battle again').toBe(3);
  expect([at(), host.player.direction, isStrengthActive(), noBattles(), isNoNpcFacePlayer()])
    .toEqual([[c.dest, c.land[0], c.land[1]], c.dir, false, false, false]);
  assertReleased();
  const before = [host.player.mapStepX, host.player.mapStepY];
  await step(c.after);
  expect([host.player.mapStepX - before[0]!, host.player.mapStepY - before[1]!], `one ${c.after} step`).toEqual(DELTA[c.after]);
  await advance(); // the player lets go of the direction of the one step
  assertReleased();
});

// O-61: the drop itself shows the player from the front, and the landing's own frame already shows the way they walked. The
// four falls into water keep it through ForceBikeOrSurf's four copy frames.
it.each([
  { map: 'SeafoamIslands1F', start: [18, 6], dir: 'left', copy: 0 },
  { map: 'SeafoamIslandsB2F', start: [18, 6], dir: 'right', copy: 4 },
] as const)('the fall from $map going $dir: down while dropping, $dir from the landing\'s frame on', async c => {
  stopTheCurrents();
  await world(c.map, c.start[0], c.start[1], [mon()]);
  await stepIntoHole(c.dir);
  const facings: string[] = [];
  while (host.state === 'escape_rope' && facings.length < 200) {
    await advance();
    const rope = live.escapeRope;
    if (!rope) facings.push(`landed ${host.player.direction}`);
    else if (rope.phase === 'fall' || rope.phase === 'done') facings.push(`${rope.phase} ${host.player.direction}`);
  }
  expect(runs(facings)).toEqual([['fall down', 8], ...(c.copy ? [[`done ${c.dir}`, c.copy]] : []), [`landed ${c.dir}`, 1]]);
});
it('the key held through the fall walks on at once: 16 frames to the next square, with no turning pass', async () => {
  await world('SeafoamIslands1F', 18, 6, [mon()]);
  await stepIntoHole('left');
  await untilOverworld(['left']);
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  const landed = frameNow();
  for (let i = 0; i < 60 && host.player.mapStepX === 18; i++) await advance(['left']);
  expect([at(), frameNow() - landed]).toEqual([['SeafoamIslandsB1F', 17, 7], 16]);
});

// Item 3: the frames of notes/414 §14.3 on 1F (17,6) and on B2F (19,6), and the one sound.
it.each([
  { name: 'on 1F (17,6), to land', map: 'SeafoamIslands1F', start: [18, 6], dir: 'left', runs: LAND_RUNS, end: 143 },
  { name: 'on B2F (19,6), to water', map: 'SeafoamIslandsB2F', start: [20, 6], dir: 'left', runs: WATER_RUNS, end: 147 },
] as const)('the fall $name keeps the frames of notes/414 §14.3, and plays teleport_enter1 once, at S', async c => {
  await world(c.map, c.start[0], c.start[1], [mon()]);
  const sounds: [number, string][] = [];
  vi.spyOn(audio, 'playSFX').mockImplementation(async name => { sounds.push([frameNow(), name]); });
  const { P, seen } = await fallSeen(c.dir, [], true); // through gameLoopFrame, as the player's frames are
  expect(runs(seen.map(row => row.key)), c.name).toEqual(c.runs);
  // The canvas, not the phase: a phase's name changes on the tick that draws the last frame of the one before it. White is
  // the fade's third palette (8 frames) and the 32 of the load: P+21 to P+60. The map is whole again from P+77.
  const levels = runs(seen.map(row => row.bright.toFixed(1)));
  expect(levels.slice(0, 7).map(([, length]) => length), 'frames per picture').toEqual([5, 8, 8, 40, 8, 8, 58]);
  expect(seen.flatMap((row, k) => row.bright === 255 ? [k] : []), 'the white frames').toEqual(Array.from({ length: 40 }, (_, i) => 21 + i));
  expect(seen.length - 1, `the landing on frame ${c.end}`).toBe(c.end);
  // S is the tick after the fade in (P+85): the only sound of the whole fall.
  expect(sounds.map(([frame, name]) => [frame - P, name]), c.name).toEqual([[85, 'teleport_enter1']]);
  assertReleased();
});

// Item 4: the picture through the real gameLoop and its canvas, on 1F (17,6), Pikachu following.
it('draws the fall as the cartridge does: the player whole, then the upper half 8 px lower, then only the map, then the player alone, then with B1F\'s boulder', async () => {
  expect(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1).toBe(0xe1);
  showObject(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1);
  await world('SeafoamIslands1F', 18, 6, [mon()]);
  const playerSheet = host.player.spriteSheet;
  const pikachuSheet = (host.pikachuFollower as unknown as { spriteSheet: unknown }).spriteSheet;
  const oneFBoulder = (boulder('boulder1') as unknown as { spriteSheet: unknown }).spriteSheet;
  const spy = vi.spyOn(renderer, 'drawSprite');
  type Draw = { sheet: unknown; x: number; y: number; rows: number };
  const frames: { k: number; draws: Draw[]; pixels: Uint8ClampedArray }[] = [];
  const capture = (k: number) => {
    frames.push({
      k, pixels: Uint8ClampedArray.from(output.pixels),
      draws: spy.mock.calls.map(args => ({ sheet: args[0], x: args[3] as number, y: args[4] as number, rows: (args[6] as number | undefined) ?? 16 })),
    });
    spy.mockClear();
  };
  let P = -1;
  for (let i = 0; i < 100 && host.state !== 'escape_rope'; i++) { spy.mockClear(); await advance(['left'], true); }
  P = frameNow();
  capture(0);
  let S = -1;
  for (let k = 1; k <= 145; k++) {
    await advance([], true);
    if (S < 0 && live.escapeRope?.phase === 'holeEnterWait') S = frameNow() + 1;
    capture(k);
  }
  const byK = (k: number) => frames.find(frame => frame.k === k)!;
  const playerDraws = (k: number) => byK(k).draws.filter(draw => draw.sheet === playerSheet);
  const drawn = (k: number, sheet: unknown) => byK(k).draws.some(draw => draw.sheet === sheet);
  // P+2: the player whole.
  expect(playerDraws(2)).toHaveLength(1);
  const whole = playerDraws(2)[0]!;
  expect(whole.rows).toBe(16);
  // P+3: the upper half, 8 px lower, the only player draw; the grass overlay doesn't apply.
  expect(playerDraws(3)).toEqual([{ sheet: playerSheet, x: whole.x, y: whole.y + 8, rows: 8 }]);
  // Only the player's own pixels move: Pikachu and everything outside the player's box are the same at P+2 and P+3.
  const scale = renderer.getScale();
  const width = output.width;
  const changed: [number, number][] = [];
  const before = byK(2).pixels, after = byK(3).pixels;
  for (let i = 0; i < before.length; i += 4) {
    if (before[i] !== after[i] || before[i + 1] !== after[i + 1] || before[i + 2] !== after[i + 2]) {
      changed.push([(i / 4) % width, Math.floor(i / 4 / width)]);
    }
  }
  expect(changed.length, 'the picture changed at P+3').toBeGreaterThan(0);
  for (const [x, y] of changed) {
    expect([x >= whole.x && x < whole.x + 16 * scale && y >= whole.y && y < whole.y + 16 * scale], `pixel ${x},${y} outside the player`)
      .toEqual([true]);
  }
  expect(byK(3).draws.filter(draw => draw.sheet === pikachuSheet)).toEqual(byK(2).draws.filter(draw => draw.sheet === pikachuSheet));
  // P+5: no player; Pikachu and 1F's boulder 1 at (18,10) are still there.
  expect(playerDraws(5)).toEqual([]);
  expect([drawn(5, pikachuSheet), drawn(5, oneFBoulder)]).toEqual([true, true]);
  // The fade in shows the map alone: at its full colours it is the picture of S+15.
  expect(byK(80).pixels).toEqual(byK(100).pixels);
  // From S to S+49 (the teleport sound's tick and after): nothing is drawn but the map.
  for (let k = 85; k <= 134; k++) expect(byK(k).draws, `draws at S+${k - 85}`).toEqual([]);
  // S+50 to S+57: the player alone, 64, 48, 32, 16 px above the square.
  const landing = playerDraws(143)[0]!;
  for (let k = 135; k <= 142; k++) {
    expect(byK(k).draws, `the one draw at S+${k - 85}`)
      .toEqual([{ sheet: playerSheet, x: landing.x, y: landing.y - [64, 48, 32, 16][(k - 135) >> 1]!, rows: 16 }]);
  }
  // S+58: the player at the square, B1F's boulder at (17,6), and Pikachu on the player's square (spawn state 0).
  expect(playerDraws(143)).toEqual([{ sheet: playerSheet, x: landing.x, y: landing.y, rows: 16 }]);
  const b1fBoulder = boulder('boulder1');
  expect([b1fBoulder.mapStepX, b1fBoulder.mapStepY, b1fBoulder.hidden]).toEqual([17, 6, false]);
  expect(drawn(143, (b1fBoulder as unknown as { spriteSheet: unknown }).spriteSheet)).toBe(true);
  // State 0 also gives Pikachu the player's facing, LEFT as above the hole: UpdateSprites turns the player first and spawns
  // Pikachu, the last slot, after it (O-61). It stays unseen under the player.
  expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY, host.pikachuFollower.direction, drawn(143, pikachuSheet)])
    .toEqual([host.player.mapStepX, host.player.mapStepY, 'left', false]);
  expect(S).toBe(P + 85);
  spy.mockRestore();
});

// What is inside the half picture: LeaveMapThroughHoleAnim gives the lower two OAM entries the tiles of the upper two, so the
// upper half is seen unchanged, facing the same way, 8 px lower, and the floor where it was.
it.each([['SeafoamIslands1F', 18, 'left'], ['SeafoamIslandsB1F', 17, 'right']] as const)(
  'on %s from (%i,6) going %s, the half picture is the upper half itself, 8 px lower', async (map, x, dir) => {
    await world(map, x, 6, []);
    const spy = vi.spyOn(renderer, 'drawSprite');
    await stepIntoHole(dir, [], true);
    await advance([], true); spy.mockClear();
    await advance([], true);
    const [, , , left, top] = spy.mock.calls.find(args => args[0] === host.player.spriteSheet)!;
    const whole = Uint8ClampedArray.from(output.pixels);
    await advance([], true);
    expect(live.escapeRope?.phase).toBe('holeHalf');
    const half = output.pixels, scale = renderer.getScale();
    const pixel = (from: Uint8ClampedArray, px: number, py: number) => {
      const i = (py * output.width + px) * 4;
      return `${from[i]},${from[i + 1]},${from[i + 2]}`;
    };
    let gone = 0; const wrong: string[] = [];
    for (let py = top * scale; py < (top + 8) * scale; py++) for (let px = left * scale; px < (left + 16) * scale; px++) {
      if (pixel(whole, px, py) === pixel(half, px, py)) continue; // floor in both, or a colour the floor has too
      gone++;
      if (pixel(half, px, py + 8 * scale) !== pixel(whole, px, py)) wrong.push(`${px},${py}`);
    }
    expect(gone, 'the player has left the upper eight rows').toBeGreaterThan(40);
    expect(wrong, 'pixels of the upper half that are not 8 px lower').toEqual([]);
  });

// Item 5: on the bicycle the cave song is asked for once, during the white, and the ride ends; on foot, no song at all.
it('on the bicycle the cave song is asked for once, during the white, and the ride ends on foot', async () => {
  await world('SeafoamIslands1F', 19, 6, [mon()]);
  setWalkBikeSurfState(1);
  host.player.syncBikeSprite();
  await step('left');
  expect(at()).toEqual(['SeafoamIslands1F', 18, 6]);
  const music: [number, string][] = [];
  const playDefault = audio.playDefaultMusic;
  vi.spyOn(audio, 'playDefaultMusic').mockImplementation((track: string) => { music.push([frameNow(), track]); playDefault(track); });
  const P = await stepIntoHole('left', [], true);
  await untilOverworld([], true);
  // StopBikeSurf's PlayDefaultMusic: the map's own song, the bike's song removed, asked for at the load (P+28, the white).
  expect(music.map(([frame, track]) => [frame - P, track]), 'the map\'s own track, asked for once').toEqual([[28, 'dungeon2']]);
  expect(song(), 'the cave song is playing').toBe(SONG_SEAFOAM);
  expect([getWalkBikeSurfState(), host.player.sheetName, at()]).toEqual([0, 'red', ['SeafoamIslandsB1F', 18, 7]]);
  assertReleased();
});
it('on foot the fall asks for no music at all', async () => {
  await world('SeafoamIslands1F', 18, 6, [mon()]);
  const music: unknown[] = [];
  for (const name of ['playMusic', 'playDefaultMusic', 'playDefaultMusicFadeOutCurrent'] as const) {
    vi.spyOn(audio, name).mockImplementation((...args: unknown[]) => { music.push([name, args[0]]); });
  }
  await stepIntoHole('left', [], true);
  await untilOverworld([], true);
  expect([music, getWalkBikeSurfState(), host.player.sheetName]).toEqual([[], 0, 'red']);
  assertReleased();
});

// Item 6: a hole is a warp tile (CavernWarpTileIDs $22, data/tilesets/warp_tile_ids.asm), which blocks
// TryDoWildEncounter, so no wild battle starts on a hole and the two battles begun on one below are staged. The roll is live on the floor and blocked on the hole here;
// the battle-first ordering is tested with a battle begun on the hole, as the battle tests in main_seafoam.test.ts do.
it('the encounter roll is live on 1F\'s floor and blocked on the hole: the step onto (17,6) starts no battle', async () => {
  debugSwitches.noEncounters = false;
  await world('SeafoamIslands1F', 19, 6, [mon()]);
  pinOverworldRandom(0);
  for (let i = 0; i < 1200 && host.state !== 'battle'; i++) tick(['left']);
  expect([host.state, at()]).toEqual(['battle', ['SeafoamIslands1F', 18, 6]]);
  unpinOverworldRandom();
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) tick(battlePulse(true));
  untilOverworldFree();
  for (let i = 0; i < 400 && host.player.isMoving; i++) tick();
  host.ow.encounterCooldown = 0; // EndOfBattle's three-step cooldown would block a roll by itself: clear it, so only the hole can block
  pinOverworldRandom(0);
  await stepIntoHole('left');
  await untilOverworld();
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  assertReleased();
});
it('all eight holes are the CAVERN warp tile $22', async () => {
  for (const [map, holes] of Object.entries(HOLES)) {
    await world(map, 5, 5, []);
    expect(holes.map(([x, y]) => host.gameMap.getTileAt(2 * x, 2 * y + 1)), map).toEqual([0x22, 0x22]);
  }
});
it('a battle begun on the hole square ends first, and the fall starts on the first pass after it', async () => {
  await world('SeafoamIslands1F', 17, 6, [mon()]);
  expect(host.state, 'the hole does not drop the player before the battle').toBe('overworld');
  host.startBattle(mon(19, 3));
  for (let i = 0; i < 5000 && host.state !== 'battle'; i++) tick();
  expect(host.state).toBe('battle');
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) tick(battlePulse(true));
  let firstPass = -1, fallAt = -1;
  for (let i = 0; i < 30000 && fallAt < 0; i++) {
    tick(host.textBox.active && host.textBox.isWaitingForInput ? ['a'] : []);
    if (host.state === 'overworld' && !host.textBox.active && firstPass < 0) firstPass = frameNow();
    if (host.state === 'escape_rope') fallAt = frameNow();
  }
  expect(firstPass).toBeGreaterThan(0);
  expect(fallAt - firstPass, 'the fall starts on the second frame after the battle, the first pass').toBe(2);
  await untilOverworld();
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  assertReleased();
});

// Item 7: landing on water: the sheet, the surf state and the song at S+57, S+58, S+61 and S+62. The surfing song is
// asked for at S+62; the audio plays it when its data has loaded, so the test waits for it to start.
it('landing on water: the walking sheet and the cave song to S+61, then at S+62 the surf sheet, the surf state and the surfing song asked for', async () => {
  await world('SeafoamIslandsB2F', 20, 6, [mon()]);
  const requests: [number, string][] = [];
  const playDefault = audio.playDefaultMusic;
  vi.spyOn(audio, 'playDefaultMusic').mockImplementation((track: string) => { requests.push([frameNow(), track]); playDefault(track); });
  const { P, seen } = await fallSeen('left', [], true);
  expect(seen.length - 1, 'the water landing').toBe(147);
  const row = (k: number) => seen[k]!;
  expect([142, 143, 146].map(k => [row(k).sheet, row(k).song, row(k).walk]), 'S+57, S+58, S+61')
    .toEqual([['red', SONG_SEAFOAM, 0], ['red', SONG_SEAFOAM, 2], ['red', SONG_SEAFOAM, 2]]);
  expect([row(147).sheet, row(147).walk, row(147).pikachu], 'S+62: the surf sheet, the surf state, and no Pikachu')
    .toEqual(['seel', 2, false]);
  expect(requests.map(([frame, track]) => [frame - P, track]), 'the surfing song is asked for at S+62').toEqual([[147, 'surfing']]);
  for (let i = 0; i < 600 && song() !== SONG_SURF; i++) await advance([], true);
  expect(song(), 'and the surfing song plays').toBe(SONG_SURF);
  await settle();
  assertReleased();
  expect([getWalkBikeSurfState(), host.player.sheetName, host.pikachuFollower.visible]).toEqual([2, 'seel', false]);
});

// Item 8: LEFT and A held from before the step through the landing: no text, A does nothing, LEFT walks on the first pass.
it('LEFT and A held through the fall: no text, A does nothing, and LEFT walks on the first pass after the landing', async () => {
  await world('SeafoamIslands1F', 18, 6, [mon()]);
  const held: GameButton[] = ['left', 'a'];
  const quiet: boolean[] = [];
  for (let i = 0; i < 100 && host.state !== 'escape_rope'; i++) {
    await advance(held);
    quiet.push(!host.textBox.active && getActiveScript() === null);
  }
  const P = frameNow();
  let landing = -1, firstMove = -1;
  for (let k = 1; k <= 200 && firstMove < 0; k++) {
    await advance(held);
    quiet.push(!host.textBox.active && getActiveScript() === null);
    if (host.state === 'overworld' && landing < 0) landing = frameNow() - P;
    if (host.state === 'overworld' && host.player.isMoving) firstMove = frameNow() - P;
  }
  expect(text(), 'no text box while the keys are held').toBe('');
  expect(quiet.every(Boolean), 'no text and no script on any frame').toBe(true);
  expect([landing, firstMove - landing], 'the landing, then the first pass two frames later').toEqual([143, 2]);
  await settle();
  expect(at()).toEqual(['SeafoamIslandsB1F', 17, 7]);
  assertReleased();
});

// JoypadOverworld has read the pad on the fall's first pass, before the fall is handled (home/overworld.asm:51, :62-64): a
// START that goes down on that pass is not new after the landing. One that goes down during the fall is.
it.each([['on the fall\'s first pass', 0, 'overworld'], ['during the fall', 50, 'start_menu']] as const)(
  'START pressed %s and held through the landing', async (_when, delay, expected) => {
    await world('SeafoamIslands1F', 18, 6, [mon()]);
    // No pass reads the pad between the step's last frame and the fall's first pass, so START may go down with the former.
    const onHole = () => host.player.mapStepX === 17 && !host.player.isMoving;
    for (let i = 0; i < 100 && host.state !== 'escape_rope'; i++) await advance(delay === 0 && onHole() ? ['left', 'start'] : ['left']);
    expect(host.state).toBe('escape_rope');
    for (let i = 0; i < delay; i++) await advance();
    for (let i = 0; i < 200 && host.state === 'escape_rope'; i++) await advance(['start']);
    for (let i = 0; i < 20 && host.state === 'overworld'; i++) await advance(['start']);
    expect([host.state, at()]).toEqual([expected, ['SeafoamIslandsB1F', 18, 7]]);
  });

it('a fall whose map cannot be loaded leaves the player on the hole with input free, and only a new step onto it falls again', async () => {
  await world('SeafoamIslands1F', 18, 6, [mon()]);
  const missing = vi.spyOn(host.gameMap, 'load').mockRejectedValueOnce(new Error('no such map'));
  vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'warn').mockImplementation(() => {});
  await stepIntoHole('left');
  await untilOverworld();
  expect(missing.mock.calls).toEqual([['SeafoamIslandsB1F']]);
  for (let i = 0; i < 60; i++) { await advance(); expect(host.state, `tick ${i} on the hole`).toBe('overworld'); }
  expect(at()).toEqual(['SeafoamIslands1F', 17, 6]);
  assertReleased();
  await step('right');
  expect(at()).toEqual(['SeafoamIslands1F', 18, 6]);
  await stepIntoHole('left');
  await untilOverworld();
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  assertReleased();
});

// Item 9: the way back: Route 20's door, the fall, the B1F ladder at (7,5) up to 1F, and out by (4,17) to Route 20.
it('the way back: from Route 20 through 1F, the fall, B1F\'s ladder at (7,5) up, and 1F\'s exit at (4,17) to Route 20 (48,6)', async () => {
  await world('Route20', 48, 6, [mon()]);
  await step('up');
  expect(at()).toEqual(['SeafoamIslands1F', 4, 17]);
  await step('up');
  expect(at()).toEqual(['SeafoamIslands1F', 4, 16]);
  await goTo([18, 6]);
  await stepIntoHole('left');
  await untilOverworld();
  await settle();
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  await goTo([7, 5]);
  await settle();
  expect(at()).toEqual(['SeafoamIslands1F', 7, 5]);
  await goTo([4, 16]);
  await step('down');
  expect(at()).toEqual(['Route20', 48, 6]);
  assertReleased();
});

// Item 10: after a real push: 1F's boulder 1 drops through the hole, the same hole then drops the player, and the boulder
// waits on B1F at (17,6), beside the square the player lands on.
it('after a real push, the same hole still drops the player, and the boulder waits on B1F at (17,6)', async () => {
  await world('SeafoamIslands1F', 4, 16, [mon()]);
  setStrengthActive(true);
  vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  await walk(WALK_1F_HOLE_1);
  expect([isToggledOff(TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1), isToggledOff(TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1)])
    .toEqual([true, false]);
  await goTo([18, 6]);
  await stepIntoHole('left');
  await untilOverworld();
  await settle();
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  const dropped = boulder('boulder1');
  expect([dropped.mapStepX, dropped.mapStepY, dropped.hidden]).toEqual([17, 6, false]);
  assertReleased();
});

// Item 11: CONTINUE after a fall: on B1F, and on B3F still surfing.
it('takes CONTINUE on B1F after a fall: the same square, input free', async () => {
  await world('SeafoamIslands1F', 18, 6, [mon()]);
  await stepIntoHole('left');
  await untilOverworld();
  await settle();
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  await saveAndContinue();
  expect(at()).toEqual(['SeafoamIslandsB1F', 18, 7]);
  assertReleased();
});
it('takes CONTINUE on B3F after a fall onto the water: the same square, still surfing', async () => {
  stopTheCurrents(); // with a current the game can't be saved here
  await world('SeafoamIslandsB2F', 20, 6, [mon()]);
  await stepIntoHole('left');
  await untilOverworld();
  await settle();
  expect([at(), getWalkBikeSurfState(), host.player.sheetName]).toEqual([['SeafoamIslandsB3F', 18, 7], 2, 'seel']);
  await saveAndContinue();
  expect([at(), getWalkBikeSurfState(), host.player.sheetName, song()])
    .toEqual([['SeafoamIslandsB3F', 18, 7], 2, 'seel', SONG_SURF]);
  assertReleased();
});

// Item 12: a battle lost on the hole's own square (notes/414 §14.1 trap 11): an ordinary blackout, no fall. The battle is
// begun on the hole as in item 6, before the hole's first pass: the blackout's map script then finds the player on it.
it('a battle lost on the hole square is an ordinary blackout to the last healing town, on foot, with input free and no fall', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await world('SeafoamIslands1F', 17, 6, [loser]);
  expect(host.state).toBe('overworld');
  host.startBattle(mon(19, 60));
  for (let i = 0; i < 5000 && host.state !== 'battle'; i++) tick();
  expect(host.state).toBe('battle');
  let escapes = 0;
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) {
    tick(battlePulse(false));
    if ((host.state as string) === 'escape_rope') escapes++; // the loop's own condition has narrowed the type
  }
  expect([host.state === 'battle', loser.currentHp], 'the battle was lost').toEqual([false, 0]);
  for (let i = 0; i < 4000 && (mapName() !== 'PalletTown' || host.state !== 'overworld' || host.textBox.active); i++) {
    tick(host.textBox.active && host.textBox.isWaitingForInput ? ['a'] : []);
    if (host.state === 'escape_rope') escapes++;
    if (i % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  await finishText();
  expect([mapName(), host.player.sheetName, escapes]).toEqual(['PalletTown', 'red', 0]);
  expect([host.money, loser.currentHp], 'half the money, and healed').toEqual([1500, loser.maxHp]);
  assertReleased();
});
