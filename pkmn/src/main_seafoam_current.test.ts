vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Direction, GameButton } from './core';
import { getMapScript, resetMiscFlags, restoreStatusFlags1, setFlag, setMapScript, setStrengthActive } from './events';
import { setBattleAndStartSavedMenuItem } from './list_state';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';
import { clearAlwaysOnBike, clearForcedWarp, getWalkBikeSurfState, isForcedWarp, setForcedWarp, setWalkBikeSurfState } from './overworld/bicycle';
import { getBattleAudioEngines } from './audio';
import { disablePikachuFollowing, enablePikachuFollowing } from './pikachu/pikachu_following';
import { getActiveScript } from './script/script_controller';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { speciesInternalId } from './battle/battle_trainer_party';

// H1 checkpoint-03 (notes/414 §19.6): the Seafoam current through the real main loop, with keys held like a player.
// Each walk's squares are recorded as the player's square changes, with the frame it changed on.

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const sq = (map: string, x: number, y: number) => [map, x, y];
const idle = () => host.state === 'overworld' && !host.player.isMoving && !host.player.simulating
  && getActiveScript() === null && !host.textBox.active && !host.ow.doorExitStep && joyIgnore() === 'none';
const surfer = () => mon(25, 20);

/** A warp's transition resolves through promises: the fall suite's advance awaits the same two. */
const live = host as typeof host & { escapeRopePending: Promise<void> | null; warpTransition: { pending: Promise<void> | null } | null };
async function frame(held: GameButton[]): Promise<void> {
  tick(held);
  await Promise.resolve(); await Promise.resolve();
  const pending = live.escapeRopePending ?? live.warpTransition?.pending ?? null;
  if (pending) await pending;
  await Promise.resolve(); await Promise.resolve();
}

/** Holds `keys(frame)` and ticks until the player has been idle for four frames. Each change of square is recorded. */
async function runToRest(keys: (frame: number) => GameButton[] = () => [], limit = 4000) {
  const path: { square: string[]; frame: number }[] = [];
  let last = at().join('|');
  let quiet = 0;
  for (let index = 0; index < limit; index++) {
    await frame(keys(index));
    const now = at();
    if (now.join('|') !== last) { last = now.join('|'); path.push({ square: [...now] as string[], frame: frameNow() }); }
    quiet = idle() ? quiet + 1 : 0;
    if (quiet >= 4) return path;
  }
  throw new Error(`did not come to rest at ${at().join(' ')}: ${JSON.stringify({ state: host.state,
    moving: host.player.isMoving, simulating: host.player.simulating, script: getActiveScript(), joy: joyIgnore(),
    surf: getWalkBikeSurfState(), text: host.textBox.active, door: host.ow.doorExitStep })}`);
}

/** A world with the first party member knowing SURF and the Soul Badge (the menu offers SURF only with it). */
async function surfWorld(map: string, x: number, y: number, facing: Direction): Promise<void> {
  await world(map, x, y, [surfer()]);
  host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  setFlag('BADGE_5');
  host.player.direction = facing;
}
/** SURF from the party menu, as main_seafoam.test.ts does it. SURF's own step moves the player onto the water in front. */
function useSurfFromMenu(): void {
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tick(['a']);
  for (let i = 0; i < 24; i++) tick(); tick(['a']);
  for (let i = 0; i < 5; i++) tick(); tick(['a']);
  // The item's text and SURF's own step: A while the menu, the text or the step is up (main_surf.test.ts's pressA).
  for (let i = 0; i < 900 && (host.state !== 'overworld' || host.player.isMoving || host.player.simulating
    || host.textBox.active || getActiveScript()); i++) tick(frameNow() % 16 < 8 ? ['a'] : []);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  restoreStatusFlags1(0); resetMiscFlags(); setJoyIgnore('none'); setStrengthActive(false);
  clearAlwaysOnBike(); clearForcedWarp(); disablePikachuFollowing();
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  enablePikachuFollowing();
  setWalkBikeSurfState(0);
  host.reset();
  vi.restoreAllMocks();
});

const B3F_WALK = [
  sq('SeafoamIslandsB3F', 15, 9), sq('SeafoamIslandsB3F', 15, 10), sq('SeafoamIslandsB3F', 15, 11),
  sq('SeafoamIslandsB3F', 16, 11), sq('SeafoamIslandsB3F', 17, 11), sq('SeafoamIslandsB3F', 18, 11),
  sq('SeafoamIslandsB3F', 19, 11), sq('SeafoamIslandsB3F', 20, 11), sq('SeafoamIslandsB3F', 20, 12),
  sq('SeafoamIslandsB3F', 20, 13), sq('SeafoamIslandsB3F', 20, 14), sq('SeafoamIslandsB3F', 20, 15),
  sq('SeafoamIslandsB3F', 20, 16), sq('SeafoamIslandsB3F', 20, 17),
];

it('B3F from the stairs: SURF starts the fourteen squares in order, B4F (20,17) is pushed up to (20,15), and the player is free and surfing', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu();
  const path = await runToRest();
  const squares = path.map(entry => entry.square);
  // The surf step onto (15,8) comes first; the walk then reads its fourteen presses.
  expect(squares.slice(0, 1)).toEqual([sq('SeafoamIslandsB3F', 15, 8)]);
  expect(squares.slice(1, 15), 'the walk, in order').toEqual(B3F_WALK);
  expect(squares.slice(15), 'the warp and the push').toEqual([
    sq('SeafoamIslandsB4F', 20, 17), sq('SeafoamIslandsB4F', 20, 16), sq('SeafoamIslandsB4F', 20, 15)]);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 20, 15));
  expect([host.state, host.player.isMoving, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
  expect(getWalkBikeSurfState(), 'still surfing').toBe(2);
  expect(isForcedWarp(), 'B4F script 0 clears BIT_FORCED_WARP').toBe(false);
});

/** The frames from the push's last step (its square change onto (20,15)) to the next square change, reading `key` on every frame. */
async function measureFirstStepAfterPush(key: GameButton): Promise<{ lastStep: number; nextStep: number }> {
  let square = at().join('|');
  let lastStep = -1;
  let nextStep = -1;
  for (let i = 0; i < 1500 && nextStep < 0; i++) {
    await frame([key]);
    const now = at().join('|');
    if (now === square) continue;
    square = now;
    if (now === sq('SeafoamIslandsB4F', 20, 15).join('|')) lastStep = frameNow();
    else if (lastStep >= 0) nextStep = frameNow();
  }
  return { lastStep, nextStep };
}

it('the first step after a walk, in the direction the walk ended on (UP): the empty pass, then the first read steps at once: 18 frames', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu();
  // The empty pass (home/overworld.asm:1603 AreInputsSimulated .doneSimulating) takes the no-direction branch (home/overworld.asm:125-141):
  // wCheckFor180DegreeTurn is set and UP is saved as wPlayerLastStopDirection (132, 137). An UP read finds the same direction (185-187), so it walks on that pass.
  const { lastStep, nextStep } = await measureFirstStepAfterPush('up');
  expect(lastStep, 'the push ends on (20,15)').toBeGreaterThan(0);
  expect(nextStep, 'then a step up').toBeGreaterThan(lastStep);
  expect(nextStep - lastStep, 'two passes to the first step pass (the empty pass, then the read), then seven more passes to its square change').toBe(18);
});

it('the first step after a walk, turning to a new direction (RIGHT after UP): the empty pass, a turn pass with no move, then the step: 20 frames', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu();
  // RIGHT is held the whole time: a current's presses replace held keys, so RIGHT is read only once the walk has ended.
  // The first RIGHT read is a new direction (home/overworld.asm:185-187), so it turns with BIT_TURNING and returns with no move (188-199); the next pass walks.
  const { lastStep, nextStep } = await measureFirstStepAfterPush('right');
  expect(lastStep, 'the push ends on (20,15)').toBeGreaterThan(0);
  expect(nextStep, 'then a step to the right').toBeGreaterThan(lastStep);
  expect(nextStep - lastStep, 'the empty pass, the turn pass, then the seven passes to the square change').toBe(20);
});

it('a walk started by a surf step from the side: the first step after its push is 18 frames, as after the stairs walk', async () => {
  await surfWorldWithPikachu('SeafoamIslandsB3F', 16, 8, 'left');
  // The surf step onto (15,8) leaves ow.surfClearPass set; the walk start must clear it (seafoam_islands.ts startCurrentWalk),
  // or the pass after the push is the surf clear pass (overworld_controller.ts) and the first read waits one more pass.
  for (let i = 0; i < 4; i++) await frame(['left']);
  const { lastStep, nextStep } = await measureFirstStepAfterPush('up');
  expect(lastStep, 'the push ends on (20,15)').toBeGreaterThan(0);
  expect(nextStep, 'then a step up').toBeGreaterThan(lastStep);
  expect(nextStep - lastStep, 'the same 18 frames as after the stairs walk').toBe(18);
});

it('START pressed on the first unmasked read after a push opens the menu (the surf clear pass does not swallow the press)', async () => {
  // The side start: the surf step onto (15,8) leaves ow.surfClearPass set, and the walk it starts must clear it.
  await surfWorldWithPikachu('SeafoamIslandsB3F', 16, 8, 'left');
  for (let k = 0; k < 4; k++) await frame(['left']);
  let square = at().join('|');
  let lastStep = -1;
  for (let i = 0; i < 1500 && lastStep < 0; i++) {
    await frame([]);
    const now = at().join('|');
    if (now !== square && now === sq('SeafoamIslandsB4F', 20, 15).join('|')) lastStep = frameNow();
    square = now;
  }
  expect(lastStep, 'the push ends on (20,15)').toBeGreaterThan(0);
  // Frames lastStep+1 and +2 are the empty pass (masked) and a non-pass frame; START is held on the next two frames,
  // so the first unmasked read (lastStep+4) sees a new press. A surf clear pass there would mask it and lose it.
  await frame([]); await frame([]);
  await frame(['start']); await frame(['start']);
  await frame([]);
  expect(host.state, 'the START menu opens').toBe('start_menu');
});

it('B3F from the stairs with LEFT held the whole way: the same path (held keys change nothing)', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu();
  const squares = (await runToRest(() => ['left'])).map(entry => entry.square);
  expect(squares.slice(1, 15)).toEqual(B3F_WALK);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 20, 15));
});

it('the walk takes one square every 16 frames, the first read on the pass that finds (15,8)', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu();
  const path = await runToRest();
  const walk = path.slice(1, 15);
  const gaps = walk.slice(1).map((entry, i) => entry.frame - walk[i]!.frame);
  expect(gaps.every(gap => gap === 16), `frames between squares: ${gaps.join(',')}`).toBe(true);
  expect(walk[0]!.frame - path[0]!.frame, 'the first press comes 16 frames after (15,8) is reached').toBe(16);
});

it('B3F with SEAFOAM3 solved: no current, and the surf stays at (15,8)', async () => {
  setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE');
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu();
  const path = await runToRest();
  expect(path.map(entry => entry.square)).toEqual([sq('SeafoamIslandsB3F', 15, 8)]);
  expect(at()).toEqual(sq('SeafoamIslandsB3F', 15, 8));
  expect(getMapScript('SeafoamIslandsB3F'), 'ret z: the script stays at 0').toBe(0);
});

it('one of the two SEAFOAM3 events set: the current still runs', async () => {
  setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE');
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu();
  const path = await runToRest();
  expect(path.map(entry => entry.square).slice(1, 15)).toEqual(B3F_WALK);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 20, 15));
});

it('the B3F (18,7) row puts B3F at 2 and the walk starts on the first pass', async () => {
  await surfWorld('SeafoamIslandsB3F', 18, 7, 'up');
  expect(getMapScript('SeafoamIslandsB3F')).toBe(2);
  const path = await runToRest();
  expect(path.map(entry => entry.square).slice(0, 1)).toEqual([sq('SeafoamIslandsB3F', 18, 8)]);
  expect(at()[0]).toBe('SeafoamIslandsB4F');
});

/** The B3F holes at (3,16) and (6,16): a fall starts on them, and the square is part of the fall, not of a walk. */
const isHole = (square: readonly unknown[]): boolean => square[0] === 'SeafoamIslandsB3F' && Number(square[2]) === 16 && (Number(square[1]) === 3 || Number(square[1]) === 6);
const B4F_LEFT_LANDING = [sq('SeafoamIslandsB4F', 4, 13), sq('SeafoamIslandsB4F', 5, 13), sq('SeafoamIslandsB4F', 6, 13),
  sq('SeafoamIslandsB4F', 7, 13), sq('SeafoamIslandsB4F', 7, 12), sq('SeafoamIslandsB4F', 7, 11), sq('SeafoamIslandsB4F', 7, 10)];
const SONG_SEAFOAM = 0xe3;
const song = () => getBattleAudioEngines().banks.lastMusicSoundId;

/** Holds `dir` for `frames` frames (a step onto a square that starts a fall or a walk), then lets go. */
const holdFor = (dir: GameButton, frames: number) => (index: number) => (index < frames ? [dir] : []);

it('B2F hole (19,6) falls to B3F (18,7): the walk runs down 4, right 2, down 6, warps to B4F (20,17) and is pushed to (20,15)', async () => {
  await world('SeafoamIslandsB2F', 19, 7, [mon()]);
  host.player.direction = 'up';
  const path = await runToRest(holdFor('up', 20));
  const squares = path.map(entry => entry.square).filter(square => square[0] !== 'SeafoamIslandsB2F');
  expect(squares.slice(0, 1)).toEqual([sq('SeafoamIslandsB3F', 18, 7)]);
  expect(squares.slice(1, 13)).toEqual([sq('SeafoamIslandsB3F', 18, 8), sq('SeafoamIslandsB3F', 18, 9),
    sq('SeafoamIslandsB3F', 18, 10), sq('SeafoamIslandsB3F', 18, 11), sq('SeafoamIslandsB3F', 19, 11),
    sq('SeafoamIslandsB3F', 20, 11), sq('SeafoamIslandsB3F', 20, 12), sq('SeafoamIslandsB3F', 20, 13),
    sq('SeafoamIslandsB3F', 20, 14), sq('SeafoamIslandsB3F', 20, 15), sq('SeafoamIslandsB3F', 20, 16),
    sq('SeafoamIslandsB3F', 20, 17)]);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 20, 15));
  expect([host.state, getActiveScript(), joyIgnore()]).toEqual(['overworld', null, 'none']);
});

it('B2F hole (22,6) falls to B3F (19,7): the walk starts left 1, then down 4, right 2, down 6', async () => {
  await world('SeafoamIslandsB2F', 22, 7, [mon()]);
  host.player.direction = 'up';
  const path = await runToRest(holdFor('up', 20));
  const squares = path.map(entry => entry.square).filter(square => square[0] !== 'SeafoamIslandsB2F');
  expect(squares[0]).toEqual(sq('SeafoamIslandsB3F', 19, 7));
  expect(squares[1]).toEqual(sq('SeafoamIslandsB3F', 18, 7));
  expect(squares[2]).toEqual(sq('SeafoamIslandsB3F', 18, 8));
  expect(squares[squares.length - 1]).toEqual(sq('SeafoamIslandsB4F', 20, 15));
});

it('B3F hole (3,16) falls to B4F (4,14): UP 1, RIGHT 3, UP 3 to (7,10), with the surf ending on (7,11) before the last press', async () => {
  await world('SeafoamIslandsB3F', 2, 16, [mon()]); enablePikachuFollowing();
  host.player.direction = 'right';
  const path = await runToRest(holdFor('right', 6));
  const squares = path.map(entry => entry.square).filter(square => !isHole(square));
  expect(squares[0]).toEqual(sq('SeafoamIslandsB4F', 4, 14));
  expect(squares.slice(1, 8)).toEqual(B4F_LEFT_LANDING);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 7, 10));
  expect(getMapScript('SeafoamIslandsB4F'), 'script 3 ends at 0').toBe(0);
  expect(getWalkBikeSurfState(), 'on foot after the forced surf').toBe(0);
  expect(song(), 'the cave song is back').toBe(SONG_SEAFOAM);
  expect(host.overworldDeps().pikachuFollower.visible, 'Pikachu follows on foot').toBe(true);
});

it('B3F hole (6,16) falls to B4F (5,14): RIGHT list, six squares to (7,10)', async () => {
  await world('SeafoamIslandsB3F', 7, 16, [mon()]); enablePikachuFollowing();
  host.player.direction = 'left';
  const path = await runToRest(holdFor('left', 6));
  const squares = path.map(entry => entry.square).filter(square => !isHole(square));
  expect(squares[0]).toEqual(sq('SeafoamIslandsB4F', 5, 14));
  expect(squares.slice(1, 7)).toEqual([sq('SeafoamIslandsB4F', 5, 13), sq('SeafoamIslandsB4F', 6, 13),
    sq('SeafoamIslandsB4F', 7, 13), sq('SeafoamIslandsB4F', 7, 12), sq('SeafoamIslandsB4F', 7, 11), sq('SeafoamIslandsB4F', 7, 10)]);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 7, 10));
});

it('B4F with SEAFOAM4 solved: no walk, and the player stays on the water where they fell', async () => {
  setFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE');
  await world('SeafoamIslandsB3F', 2, 16, [mon()]);
  host.player.direction = 'right';
  const path = await runToRest(holdFor('right', 6));
  expect(path.map(entry => entry.square).filter(square => !isHole(square))).toEqual([sq('SeafoamIslandsB4F', 4, 14)]);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 4, 14));
});

it('swimming down from (20,15) or (21,15) on B4F is pushed back up at (20,16) or (21,16), again and again', async () => {
  for (const x of [20, 21]) {
    await surfWorldWithPikachu('SeafoamIslandsB4F', x, 15, 'down');
    const path = await runToRest(() => ['down'], 300);
    const seen = new Set(path.map(entry => `${entry.square[1]},${entry.square[2]}`));
    expect([...seen].every(square => square === `${x},15` || square === `${x},16`), `x=${x}: ${[...seen]}`).toBe(true);
    expect(seen.has(`${x},16`), `x=${x}: the push from (${x},16) happened`).toBe(true);
    expect(at()[0], 'still on B4F').toBe('SeafoamIslandsB4F');
  }
});

it('B4F with SEAFOAM3 solved and the player on (20,16): swimming down reaches B3F, no push', async () => {
  setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE');
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 16, 'down');
  await runToRest(() => ['down'], 300);
  expect(at()[0]).toBe('SeafoamIslandsB3F');
});

it('the forced warp replaces only the held direction: B3F (20,17) needs DOWN held, and takes the warp without it when the flag is set', async () => {
  expect(isForcedWarp()).toBe(false);
  // One press of DOWN starts the step onto (20,17), then nothing is held when the step ends: no warp (CheckWarpsNoCollision).
  await surfWorldWithPikachu('SeafoamIslandsB3F', 20, 16, 'down');
  await runToRest(holdFor('down', 4));
  expect(at(), 'no held direction at the warp').toEqual(sq('SeafoamIslandsB3F', 20, 17));
  // The same step with the flag set (what a B3F walk does) takes the warp without a held direction.
  await surfWorldWithPikachu('SeafoamIslandsB3F', 20, 16, 'down');
  setForcedWarp(true);
  await runToRest(holdFor('down', 4));
  expect(at()[0]).toBe('SeafoamIslandsB4F');
  setForcedWarp(false);
});

it('the B3F table: a walk sets the flag, and B4F script 0 clears it on arrival', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  let sawWalkFlag = false;
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let i = 0; i < 23; i++) await frame([]); await frame(['a']);
  for (let i = 0; i < 24; i++) await frame([]); await frame(['a']);
  for (let i = 0; i < 5; i++) await frame([]); await frame(['a']);
  for (let i = 0; i < 1200; i++) {
    await frame(frameNow() % 16 < 8 ? ['a'] : []);
    if (isForcedWarp()) sawWalkFlag = true;
  }
  expect(sawWalkFlag, 'set while the walk runs').toBe(true);
  expect(isForcedWarp(), `cleared by B4F script 0 (at ${at().join(' ')}, B4F script ${getMapScript('SeafoamIslandsB4F')}, B3F ${getMapScript('SeafoamIslandsB3F')})`).toBe(false);
});

it('B3F script 2 on a square that is not on the boulder pair: back to 0 in one pass, no walk', async () => {
  setMapScript('SeafoamIslandsB3F', 2);
  await world('SeafoamIslandsB3F', 10, 10, [mon()]);
  const path = await runToRest(() => [], 40);
  expect(path).toEqual([]);
  expect(getMapScript('SeafoamIslandsB3F')).toBe(0);
});

it('one of the two SEAFOAM3 events set, B3F script 2 off the boulder pair: back to 0 in one pass, no walk', async () => {
  setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE');
  setMapScript('SeafoamIslandsB3F', 2);
  await world('SeafoamIslandsB3F', 10, 10, [mon()]);
  const path = await runToRest(() => [], 40);
  expect(path).toEqual([]);
  expect(getMapScript('SeafoamIslandsB3F')).toBe(0);
});

// SeafoamIslandsB3FObjectMoving1Script and 2 (scripts 1 and 3): the ride leaves the number behind on B3F, and the next visit's
// first pass puts it back to 0. Without that no current would ever run again.
it.each([['script 1, after the ride from the stairs', 15, 8, 1], ['script 3, after a boulder walk', 18, 7, 3]] as const)(
  'a second visit to B3F: %s, back to 0 on arrival, and the current runs again', async (_name, x, y, left) => {
    await surfWorldWithPikachu('SeafoamIslandsB3F', x, y, 'down');
    await runToRest();
    expect([at(), getMapScript('SeafoamIslandsB3F'), getMapScript('SeafoamIslandsB4F')], 'after the ride').toEqual([sq('SeafoamIslandsB4F', 20, 15), left, 0]);
    await world('SeafoamIslandsB3F', 5, 12, [mon()]);
    await runToRest(() => [], 40);
    expect(getMapScript('SeafoamIslandsB3F'), 'by the ladder').toBe(0);
    await surfWorldWithPikachu('SeafoamIslandsB3F', 15, 8, 'down');
    expect((await runToRest()).map(entry => entry.square).slice(0, 14), 'the second ride').toEqual(B3F_WALK);
    expect(at()).toEqual(sq('SeafoamIslandsB4F', 20, 15));
  });

it('B4F pushes two steps up from (20,17) and (21,17), without a stop between them, and its script ends at 0', async () => {
  for (const x of [20, 21]) {
    await surfWorldWithPikachu('SeafoamIslandsB4F', x, 17, 'down');
    const path = await runToRest();
    expect(path.map(entry => entry.square), `from (${x},17)`).toEqual([sq('SeafoamIslandsB4F', x, 16), sq('SeafoamIslandsB4F', x, 15)]);
    expect(path[1]!.frame - path[0]!.frame, 'one walk of two presses').toBe(16);
    expect(getMapScript('SeafoamIslandsB4F')).toBe(0);
  }
});

it('CONTINUE on B4F (20,15): the same square, surfing and free, and DOWN is still pushed back', async () => {
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 15, 'down');
  await saveAndContinue();
  expect([at(), getWalkBikeSurfState(), getMapScript('SeafoamIslandsB4F')], 'after CONTINUE').toEqual([sq('SeafoamIslandsB4F', 20, 15), 2, 0]);
  const path = await runToRest(holdFor('down', 6));
  expect(path.map(entry => entry.square), 'one step down, one push up').toEqual([sq('SeafoamIslandsB4F', 20, 16), sq('SeafoamIslandsB4F', 20, 15)]);
});

// Cycling Road writes both script numbers, so B4F's is 2 when the current first brings the player there. Script 2 finds no
// row and writes 0: one pass without a walk. Held keys can't take the player off (20,17) on it, because the buttons are
// ignored for half a second after a warp (IgnoreInputForHalfSecond), and script 0 pushes them up on the next pass.
it.each(['left', 'right', 'up', 'down'] as const)('B4F with its script at 2 (after Cycling Road), %s held all the way: the current still ends on (20,15)', async held => {
  setMapScript('SeafoamIslandsB4F', 2);
  await surfWorld('SeafoamIslandsB3F', 18, 7, 'down');
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  const path: string[][] = [];
  const facings = new Set<string>();
  let last = at().join('|');
  let script = '';
  for (let i = 0; i < 2000 && last !== 'SeafoamIslandsB4F|20|15'; i++) {
    await frame([held]);
    if (at()[0] === 'SeafoamIslandsB4F' && !script.endsWith(String(getMapScript('SeafoamIslandsB4F')))) script += getMapScript('SeafoamIslandsB4F');
    if (at()[0] === 'SeafoamIslandsB4F' && host.state === 'overworld') facings.add(host.player.direction);
    if (at().join('|') !== last) { last = at().join('|'); path.push([...at()] as string[]); }
  }
  expect(script, 'B4F: 2, then 0, then the push').toBe('201');
  expect([...facings], 'the held key never turns the player: down from the walk, then up from the push').toEqual(['down', 'up']);
  expect(path.filter(([map]) => map === 'SeafoamIslandsB4F')).toEqual(
    [sq('SeafoamIslandsB4F', 20, 17), sq('SeafoamIslandsB4F', 20, 16), sq('SeafoamIslandsB4F', 20, 15)]);
});

// CheckForceBikeOrSurf writes B3F's script on every row, and B4F's on every row that is not on B3F. The two rows on
// Route 18 are in the Cycling Road test below, and the ladder into B3F has its own.
it('the script numbers after an entry on each Seafoam row and Route 16\'s: B3F 2 on every row, B4F 2 off B3F', async () => {
  const rows: [string, number, number, number, number][] = [
    ['SeafoamIslandsB3F', 18, 7, 2, 0], ['SeafoamIslandsB3F', 19, 7, 2, 0],
    ['SeafoamIslandsB4F', 4, 14, 2, 2], ['SeafoamIslandsB4F', 5, 14, 2, 2],
    ['Route16', 17, 10, 2, 2], ['Route16', 17, 11, 2, 2],
  ];
  for (const [map, x, y, b3, b4] of rows) {
    setMapScript('SeafoamIslandsB3F', 0); setMapScript('SeafoamIslandsB4F', 0);
    clearAlwaysOnBike();
    await world(map, x, y, [mon()]);
    expect([map, x, y, getMapScript('SeafoamIslandsB3F'), getMapScript('SeafoamIslandsB4F')]).toEqual([map, x, y, b3, b4]);
  }
});

/** A world at (x,y) facing `facing`, the first party member knowing SURF, and the surf state set (a player already on the water). */
async function surfWorldWithPikachu(map: string, x: number, y: number, facing: Direction): Promise<void> {
  await surfWorld(map, x, y, facing);
  enablePikachuFollowing();
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
}

/** Saves here, then takes CONTINUE from the title screen (main_seafoam.test.ts's saveAndContinue). */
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

const pulse = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const solveSeafoam3 = (): void => { setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE'); };
const solveSeafoam4 = (): void => { setFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE'); };

/** A world with a strong SURF user (Pikachu L45, THUNDERSHOCK first), for the battle tests. */
async function surfWorldStrong(map: string, x: number, y: number, facing: Direction): Promise<void> {
  await world(map, x, y, [mon(25, 45)]);
  host.playerParty[0]!.moves = [{ id: 'THUNDERSHOCK', pp: 30, maxPp: 30 }, { id: 'SURF', pp: 15, maxPp: 15 }];
  setFlag('BADGE_5');
  host.player.direction = facing;
}

/** SURF from the menu, reading the party menu's field result (main_sea_routes.test.ts's useSurfFromMenu). */
async function surfFieldResult(): Promise<string | undefined> {
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tick(['a']);
  for (let i = 0; i < 24; i++) tick(); tick(['a']);
  for (let i = 0; i < 5; i++) tick(); tick(['a']);
  let result: string | undefined;
  for (let i = 0; i < 700; i++) {
    const field = Reflect.get(host.partyMenu, 'fieldResultText');
    if (typeof field === 'string') result = field;
    tick(frameNow() % 16 < 8 ? ['a'] : []); await Promise.resolve();
    if (host.state === 'overworld' && !host.player.isMoving) break;
  }
  return result;
}

it('from the side: surfing from (16,8) onto (15,8) starts the same walk on the first pass', async () => {
  await surfWorldWithPikachu('SeafoamIslandsB3F', 16, 8, 'left');
  const path = await runToRest(holdFor('left', 4));
  const squares = path.map(entry => entry.square).filter(square => !isHole(square));
  expect(squares.slice(0, 1), 'the step onto (15,8)').toEqual([sq('SeafoamIslandsB3F', 15, 8)]);
  expect(squares.slice(1, 15), 'the walk, in order').toEqual(B3F_WALK);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 20, 15));
  expect(getWalkBikeSurfState()).toBe(2);
});

it('from the side with a wild TENTACOOL on (15,8) (dice pinned): won, then the walk on the first pass after it', async () => {
  // Approached from (17,8) with encounters off, so the press onto (15,8) is a real step and not a turn (NewBattle on a turn).
  await surfWorldStrong('SeafoamIslandsB3F', 17, 8, 'left');
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); enablePikachuFollowing();
  for (let i = 0; i < 4; i++) await frame(['left']);
  for (let i = 0; i < 40; i++) await frame([]);
  expect(at()).toEqual(sq('SeafoamIslandsB3F', 16, 8));
  debugSwitches.noEncounters = false; pinOverworldRandom(0);
  for (let i = 0; i < 4; i++) await frame(['left']);
  for (let i = 0; i < 3000 && host.state !== 'battle'; i++) await frame([]);
  // The encounter comes after the step onto (15,8) is complete (NewBattle at the step's end, home/overworld.asm:265).
  expect([host.state, host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel, at()])
    .toEqual(['battle', speciesInternalId('TENTACOOL'), 25, sq('SeafoamIslandsB3F', 15, 8)]);
  for (let i = 0; i < 4000 && host.state !== 'overworld'; i++) await frame(pulse());
  expect([host.state, at()], 'won: no blackout, the same map').toEqual(['overworld', sq('SeafoamIslandsB3F', 15, 8)]);
  const returned = frameNow();
  unpinOverworldRandom(); debugSwitches.noEncounters = true;
  const path = await runToRest();
  const squares = path.map(entry => entry.square).filter(square => !isHole(square));
  expect(squares.slice(0, 14), 'the walk, in order, on the first pass after the battle').toEqual(B3F_WALK);
  expect(path[0]!.frame - returned, 'the first square of the walk, measured from the battle\'s return').toBeLessThanOrEqual(16);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 20, 15));
});
it('SEAFOAM3 solved: the side start and both B2F landings stay where they land, with no walk', async () => {
  solveSeafoam3();
  await surfWorldWithPikachu('SeafoamIslandsB3F', 16, 8, 'left');
  const side = await runToRest(holdFor('left', 4));
  expect(side.map(entry => entry.square), 'the step onto (15,8) only').toEqual([sq('SeafoamIslandsB3F', 15, 8)]);
  expect(at()).toEqual(sq('SeafoamIslandsB3F', 15, 8));
  for (const [x, landing] of [[19, [18, 7]], [22, [19, 7]]] as const) {
    setWalkBikeSurfState(0);
    await world('SeafoamIslandsB2F', x, 7, [mon()]);
    host.player.direction = 'up';
    const path = await runToRest(holdFor('up', 20));
    const squares = path.map(entry => entry.square).filter(square => !isHole(square) && square[0] !== 'SeafoamIslandsB2F');
    expect(squares, `fall from (${x},6)`).toEqual([sq('SeafoamIslandsB3F', landing[0]!, landing[1]!)]);
    expect(at()).toEqual(sq('SeafoamIslandsB3F', landing[0]!, landing[1]!));
    expect(getMapScript('SeafoamIslandsB3F'), 'the landing still writes script 2; the solved table returns').toBe(2);
  }
});
it('SEAFOAM3 solved: at (20,17) the warp needs DOWN held, from (20,16) on B3F', async () => {
  solveSeafoam3();
  await surfWorldWithPikachu('SeafoamIslandsB3F', 20, 16, 'down');
  await runToRest(holdFor('down', 4));
  expect(at(), 'no held direction at the step: no warp').toEqual(sq('SeafoamIslandsB3F', 20, 17));
  await world('SeafoamIslandsB3F', 20, 16, [mon()]); host.player.direction = 'down';
  await runToRest(holdFor('down', 20));
  expect(at()[0], 'DOWN held: the warp').toBe('SeafoamIslandsB4F');
});

it('SEAFOAM3 solved: B4F (21,15) is free, and (21,17) reaches B3F', async () => {
  solveSeafoam3();
  await surfWorldWithPikachu('SeafoamIslandsB4F', 21, 15, 'down');
  const path = await runToRest(holdFor('down', 40));
  const squares = path.map(entry => entry.square);
  expect(squares[0], 'the first step is down').toEqual(sq('SeafoamIslandsB4F', 21, 16));
  expect(at()[0], 'B3F is reached by (21,17)').toBe('SeafoamIslandsB3F');
  expect(squares.some(square => square[0] === 'SeafoamIslandsB4F' && Number(square[2]) < 15), 'never pushed up').toBe(false);
});

it('SEAFOAM3 solved: B4F (20,15) is free, and (20,17) reaches B3F', async () => {
  solveSeafoam3();
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 15, 'down');
  const path = await runToRest(holdFor('down', 40));
  const squares = path.map(entry => entry.square);
  expect(squares[0], 'the first step is down').toEqual(sq('SeafoamIslandsB4F', 20, 16));
  expect(at()[0], 'B3F is reached by (20,17)').toBe('SeafoamIslandsB3F');
  expect(squares.some(square => square[0] === 'SeafoamIslandsB4F' && Number(square[2]) < 15), 'never pushed up').toBe(false);
});
it('the SEAFOAM4 solved landing at (4,14): the player is still on the water, no walk, and surfing', async () => {
  solveSeafoam4();
  await world('SeafoamIslandsB3F', 2, 16, [mon()]);
  host.player.direction = 'right';
  const path = await runToRest(holdFor('right', 6));
  expect(path.map(entry => entry.square).filter(square => !isHole(square))).toEqual([sq('SeafoamIslandsB4F', 4, 14)]);
  expect([at(), getWalkBikeSurfState()]).toEqual([sq('SeafoamIslandsB4F', 4, 14), 2]);
});

it('after the B3F (6,16) fall: surfing ends at (7,11) with the last press, and the cave song comes 4 frames later', async () => {
  await world('SeafoamIslandsB3F', 7, 16, [mon()]); enablePikachuFollowing();
  host.player.direction = 'left';
  const pikaNow = () => ({ visible: host.pikachuFollower.visible, at: [host.pikachuFollower.x / 16, host.pikachuFollower.y / 16], player: [host.player.x / 16, host.player.y / 16] });
  const seen: { at: string; state: number | null; sheet: string; song: number; frame: number; pika: ReturnType<typeof pikaNow> }[] = [];
  for (let i = 0; i < 1200; i++) {
    await frame(i < 6 ? ['left'] : []);
    seen.push({ at: at().join(','), state: getWalkBikeSurfState(), sheet: host.player.sheetName, song: song() ?? -1, frame: frameNow(), pika: pikaNow() });
    if (at()[0] === 'SeafoamIslandsB4F' && at()[1] === 7 && at()[2] === 10 && !host.player.isMoving && !host.player.simulating && i > 50) break;
  }
  const off = seen.findIndex((entry, k) => k > 0 && seen[k - 1]!.state === 2 && entry.state === 0);
  expect(off, 'surfing ends').toBeGreaterThan(0);
  expect(seen[off]!.at, 'the square where surfing ends').toBe('SeafoamIslandsB4F,7,11');
  expect(seen[off - 1]!.at, 'the square before').toBe('SeafoamIslandsB4F,7,11');
  expect([seen[off - 1]!.sheet, seen[off]!.sheet], 'the walking sheet comes with it, before the last press').toEqual(['seel', 'red']);
  const cave = seen.findIndex((entry, k) => k > off && entry.song === SONG_SEAFOAM);
  expect(cave, 'the cave song plays').toBeGreaterThan(off);
  expect(seen[cave]!.frame - seen[off]!.frame, 'four frames after surfing ends').toBe(4);
  // Pikachu appears on the player's own square when surfing ends (pikachu_follow.asm:52-59, the state-0 placement), and on foot it trails one square behind:
  // it replays the player's buffered steps (pikachu_follow.asm:1158-1172), so it stays on the square the player left.
  expect(seen[off]!.pika, 'surfing ends: Pikachu on the player\'s own square (7,11)').toEqual({ visible: true, at: [7, 11], player: [7, 11] });
  expect(pikaNow(), 'on foot on (7,10): Pikachu one square behind, on (7,11)').toEqual({ visible: true, at: [7, 11], player: [7, 10] });
  expect([at().join(','), getWalkBikeSurfState()], 'on foot at (7,10)').toEqual(['SeafoamIslandsB4F,7,10', 0]);
});
it('SURF from (7,11) on foot is refused before both SEAFOAM4 boulders, and allowed after them', async () => {
  await surfWorld('SeafoamIslandsB4F', 7, 11, 'down');
  const first = await surfFieldResult();
  expect([first, getWalkBikeSurfState()], 'refused: the field result, not surfing').toEqual(['CurrentTooFastText', 0]);
  solveSeafoam4();
  const second = await surfFieldResult();
  expect(second, 'allowed once both are down').toBe('SurfingGotOnText');
  expect(getWalkBikeSurfState(), 'surfing').toBe(2);
});
it('no wild battle during a walk, with encounters on and the dice pinned to pass every roll; the cooldown and steps stay', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  host.ow.encounterCooldown = 3;
  debugSwitches.noEncounters = false; pinOverworldRandom(0);
  useSurfFromMenu();
  let snapshot: number[] | null = null;
  const states = new Set<string>();
  const squares: string[][] = [];
  let last = at().join(',');
  for (let i = 0; i < 2000 && at()[0] !== 'SeafoamIslandsB4F'; i++) {
    await frame([]);
    states.add(host.state);
    const now = at().join(',');
    if (now !== last) { squares.push([...at()] as string[]); last = now; }
    if (snapshot === null && now === sq('SeafoamIslandsB3F', 15, 9).join(',')) snapshot = [host.ow.encounterCooldown, host.ow.stepCounter];
  }
  expect(states.has('battle'), 'never a battle').toBe(false);
  expect(squares.filter(square => !isHole(square)).slice(0, 15).map(square => square.join(','))).toEqual(
    [sq('SeafoamIslandsB3F', 15, 8), ...B3F_WALK].map(square => square.join(',')));
  expect(snapshot, 'the walk started').not.toBeNull();
  expect([host.ow.encounterCooldown, host.ow.stepCounter], 'the walk does not count the cooldown or the steps').toEqual(snapshot);
  unpinOverworldRandom(); debugSwitches.noEncounters = true;
});
it('B4F pair: with no held direction the warp is not taken, with DOWN it is, before a walk', async () => {
  solveSeafoam3();
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 16, 'down');
  await runToRest(holdFor('down', 4));
  expect(at(), 'no held direction: no warp').toEqual(sq('SeafoamIslandsB4F', 20, 17));
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 16, 'down');
  await runToRest(holdFor('down', 20));
  expect(at()[0], 'DOWN held: B3F').toBe('SeafoamIslandsB3F');
});
it('B4F pair after a walk: the forced warp is clear again, so DOWN is needed once SEAFOAM3 is solved', async () => {
  await surfWorld('SeafoamIslandsB3F', 15, 7, 'down');
  useSurfFromMenu(); await runToRest();
  expect([at(), isForcedWarp()], 'after the walk').toEqual([sq('SeafoamIslandsB4F', 20, 15), false]);
  solveSeafoam3();
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 16, 'down');
  await runToRest(holdFor('down', 4));
  expect(at(), 'the step onto (20,17) with nothing held: no warp').toEqual(sq('SeafoamIslandsB4F', 20, 17));
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 16, 'down');
  await runToRest(holdFor('down', 20));
  expect(at()[0], 'DOWN held: B3F').toBe('SeafoamIslandsB3F');
});
it('a B3F ladder into B3F with its script at 2: back to 0 in one pass, no walk', async () => {
  setMapScript('SeafoamIslandsB3F', 2);
  await world('SeafoamIslandsB2F', 5, 14, [mon()]);
  host.player.direction = 'up';
  const path = await runToRest(holdFor('up', 4));
  const onLand = path.map(entry => entry.square).filter(square => !isHole(square));
  expect(onLand[onLand.length - 1]).toEqual(sq('SeafoamIslandsB3F', 5, 12));
  expect([at(), getMapScript('SeafoamIslandsB3F')], 'the ladder arrival: no walk, script 0').toEqual([sq('SeafoamIslandsB3F', 5, 12), 0]);
});

it('CONTINUE on B4F (7,10): on foot, the same square and free', async () => {
  await world('SeafoamIslandsB4F', 7, 10, [mon()]); enablePikachuFollowing();
  await saveAndContinue();
  expect([at(), getWalkBikeSurfState(), host.state]).toEqual([sq('SeafoamIslandsB4F', 7, 10), 0, 'overworld']);
});

it('CONTINUE on B3F with its script at 2: the same walk from (18,7) as before saving', async () => {
  await surfWorldWithPikachu('SeafoamIslandsB3F', 18, 7, 'down');
  setMapScript('SeafoamIslandsB3F', 2);
  await saveAndContinue();
  expect(at()).toEqual(sq('SeafoamIslandsB3F', 18, 7));
  const path = await runToRest();
  expect(path.map(entry => entry.square).filter(square => !isHole(square)).slice(0, 12)).toEqual([
    sq('SeafoamIslandsB3F', 18, 8), sq('SeafoamIslandsB3F', 18, 9), sq('SeafoamIslandsB3F', 18, 10), sq('SeafoamIslandsB3F', 18, 11),
    sq('SeafoamIslandsB3F', 19, 11), sq('SeafoamIslandsB3F', 20, 11), sq('SeafoamIslandsB3F', 20, 12), sq('SeafoamIslandsB3F', 20, 13),
    sq('SeafoamIslandsB3F', 20, 14), sq('SeafoamIslandsB3F', 20, 15), sq('SeafoamIslandsB3F', 20, 16), sq('SeafoamIslandsB3F', 20, 17)]);
  expect(at()[0], 'the warp to B4F').toBe('SeafoamIslandsB4F');
});
it('the script numbers after Cycling Road: Route 16 (17,10),(17,11) and Route 18 (33,8),(33,9) also set both Seafoam scripts', async () => {
  for (const [map, x, y] of [['Route16', 17, 10], ['Route16', 17, 11], ['Route18', 33, 8], ['Route18', 33, 9]] as const) {
    setMapScript('SeafoamIslandsB3F', 0); setMapScript('SeafoamIslandsB4F', 0); clearAlwaysOnBike();
    await world(map, x, y, [mon()]);
    expect([map, getMapScript('SeafoamIslandsB3F'), getMapScript('SeafoamIslandsB4F')], `${map} ${x},${y}`).toEqual([map, 2, 2]);
  }
});

it('one of the two SEAFOAM4 events set: the fall to (4,14) still walks to (7,10)', async () => {
  setFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE');
  await world('SeafoamIslandsB3F', 2, 16, [mon()]); enablePikachuFollowing();
  host.player.direction = 'right';
  const path = await runToRest(holdFor('right', 6));
  expect(path.map(entry => entry.square).filter(square => !isHole(square)).slice(0, 8)).toEqual([sq('SeafoamIslandsB4F', 4, 14), ...B4F_LEFT_LANDING]);
  expect(at()).toEqual(sq('SeafoamIslandsB4F', 7, 10));
});

it('one of the two SEAFOAM3 events set: B4F still pushes the player back from (20,15)', async () => {
  setFlag('EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE');
  await surfWorldWithPikachu('SeafoamIslandsB4F', 20, 15, 'down');
  const path = await runToRest(() => ['down'], 300);
  const seen = new Set(path.map(entry => `${entry.square[1]},${entry.square[2]}`));
  expect(seen.has('20,16'), 'the push from (20,16)').toBe(true);
  expect(at()[0], 'not through to B3F').toBe('SeafoamIslandsB4F');
});

// The cartridge runs the map script once more on the blackout, which would start the walk; the port holds it back there (J2).
it('a battle lost on (15,8) is an ordinary blackout: no walk starts, and the player is free in the last healing town', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await world('SeafoamIslandsB3F', 15, 8, [loser]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  host.startBattle(mon(19, 60));
  for (let i = 0; i < 40000 && !(at()[0] === 'PalletTown' && idle()); i++) {
    const fighting = host.state === 'battle';
    tick(fighting ? pulse() : host.textBox.active && host.textBox.isWaitingForInput ? ['a'] : []);
    if (i % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  expect([loser.currentHp > 0, at()[0], idle()], 'healed at home').toEqual([true, 'PalletTown', true]);
  expect([getMapScript('SeafoamIslandsB3F'), isForcedWarp(), getWalkBikeSurfState()]).toEqual([0, false, 0]);
  const from = at();
  for (let i = 0; i < 40; i++) await frame([]);
  expect(at(), 'nothing walks the player').toEqual(from);
});
