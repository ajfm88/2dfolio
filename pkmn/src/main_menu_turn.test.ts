vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { setFlag } from './events';
import { setJoyIgnore } from './input/joy_ignore';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setListScrollOffset, setPartyAndBillsSavedMenuItem,
  setSavedListScrollOffset } from './list_state';
import { getRepelSteps, setRepelSteps } from './overworld/repel';
import { restoreTownVisitedFlags } from './overworld/town_visited';
import { enablePikachuFollowing } from './pikachu/pikachu_following';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';

// F1 of note 442 §31. A direction other than the last stop's spends a pass turning, but only while wCheckFor180DegreeTurn is set
// (home/overworld.asm:176-203). A pass with nothing pressed sets it (:131-132), and any key a menu reads clears it
// (HandleMenuInput .keyPressed, home/window.asm:48-50). So a direction held as a menu hands back control walks at once, whichever it is.

const live = host as typeof host & { readonly escapeRopePending: Promise<void> | null };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;

async function service(pressed: GameButton[] = []): Promise<void> {
  tick(pressed);
  await new Promise(resolve => setImmediate(resolve)); // a map's JSON arrives between frames
  if (live.escapeRopePending) await live.escapeRopePending;
}
async function frames(count: number): Promise<void> { for (let i = 0; i < count; i++) await service(); }
/** One step left on Route 1 or in the cave, then a stop: the last stop is left, and the flag is set. */
async function stepLeftAndStop(): Promise<void> {
  const before = host.player.mapStepX;
  for (let i = 0; i < 60 && !host.player.isMoving; i++) await service(['left']);
  for (let i = 0; i < 60 && host.player.isMoving; i++) await service();
  await frames(20);
  expect([host.player.mapStepX, host.player.direction, host.player.movingDirection]).toEqual([before - 1, 'left', null]);
}
/** Holds a direction from now on, through whatever still runs, and counts the overworld's ticks until the player moves. */
async function ticksToMove(dir: Direction, before: GameButton[] = []): Promise<number> {
  for (let i = 0; i < 2500 && host.state !== 'overworld'; i++) await service([...before, dir]);
  expect(host.state).toBe('overworld');
  const from = [host.player.x, host.player.y].join();
  for (let count = 1; count <= 40; count++) {
    await service([dir]);
    if ([host.player.x, host.player.y].join() !== from) return count;
  }
  throw new Error(`no step ${dir} from ${at()}`);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  setJoyIgnore('none'); enablePikachuFollowing();
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
});
afterEach(() => { debugSwitches.noEncounters = false; unpinOverworldRandom(); host.reset(); vi.restoreAllMocks(); });

async function openStart(): Promise<void> {
  for (let i = 0; i < 20 && host.state !== 'start_menu'; i++) await service(['start']);
  expect(host.state).toBe('start_menu');
}
const press = async (button: GameButton) => { await frames(35); await service([button]); };

it('without a menu the last stop\'s direction walks at once and another one turns first: one pass, two ticks', async () => {
  const counts: number[] = [];
  for (const dir of ['left', 'down'] as const) {
    await world('Route1', 8, 14, [mon()]);
    await stepLeftAndStop();
    while (frameNow() % 2) await service();
    counts.push(await ticksToMove(dir));
  }
  expect(counts[1]! - counts[0]!).toBe(2);
});

it('START closed with B: a direction held as it closes walks at once, even another one than the last stop\'s', async () => {
  const counts: number[] = [];
  for (const dir of ['left', 'down'] as const) {
    await world('Route1', 8, 14, [mon()]);
    await stepLeftAndStop();
    await openStart(); await press('b');
    counts.push(await ticksToMove(dir));
  }
  expect(counts[1]).toBe(counts[0]);
});

it('START closed, then a pass with nothing pressed: the flag is set again, and another direction turns first', async () => {
  const counts: number[] = [];
  for (const dir of ['left', 'down'] as const) {
    await world('Route1', 8, 14, [mon()]);
    await stepLeftAndStop();
    await openStart(); await press('b');
    for (let i = 0; i < 200 && host.state !== 'overworld'; i++) await service();
    await frames(20);
    while (frameNow() % 2) await service();
    counts.push(await ticksToMove(dir));
  }
  expect(counts[1]! - counts[0]!).toBe(2);
});

const FROM = { ESCAPE_ROPE: ['DiglettsCave', 6, 14], DIG: ['DiglettsCave', 6, 14], TELEPORT: ['Route1', 8, 14], FLY: ['Route1', 8, 14] } as const;
async function warpHome(move: keyof typeof FROM): Promise<void> {
  const user = mon(19); user.moves = [{ id: move, pp: 10, maxPp: 10 }];
  const [map, x, y] = FROM[move];
  await world(map, x, y, move === 'ESCAPE_ROPE' ? [mon()] : [mon(), user]);
  setFlag('BADGE_3'); restoreTownVisitedFlags(1);
  host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
  setBagSavedMenuItem(0); setListScrollOffset(0); setSavedListScrollOffset(0);
  setBattleAndStartSavedMenuItem(move === 'ESCAPE_ROPE' ? 2 : 1); setPartyAndBillsSavedMenuItem(1);
  await stepLeftAndStop();
  await openStart(); await press('a'); await press('a'); await press('a');
  if (move === 'FLY') { for (let i = 0; i < 200 && host.state !== 'fly_map'; i++) await service(); await frames(40); await press('a'); }
  const animation = move === 'FLY' ? 'fly_animation' : 'escape_rope';
  for (let i = 0; i < 400 && host.state !== animation; i++) await service();
  expect(host.state).toBe(animation);
}
it.each(['ESCAPE_ROPE', 'DIG', 'TELEPORT', 'FLY'] as const)('%s: a direction held through the landing walks at once, and the last REPEL step is spent on that step', async move => {
  const counts: number[] = [];
  for (const [dir, square] of [['left', [4, 6]], ['down', [5, 7]]] as const) {
    host.playerParty.length = 0;
    await warpHome(move);
    setRepelSteps(1);
    debugSwitches.noEncounters = false; // the encounter check counts REPEL down; Pallet Town has no wild POKéMON
    counts.push(await ticksToMove(dir));
    expect([host.state, getRepelSteps(), at()[0]]).toEqual(['overworld', 1, 'PalletTown']);
    for (let i = 0; i < 40 && host.state === 'overworld'; i++) await service([dir]);
    expect([host.state, getRepelSteps(), at()], `${dir}: the text comes after the step, not on (5,6)`).toEqual(['walking_poison', 0, ['PalletTown', ...square]]);
    host.reset(); resetMainBattleRig(); debugSwitches.noEncounters = true;
  }
  expect(counts).toEqual([counts[0], counts[0]]);
});

// Behind the player stands Pikachu: a turn arms wPikachuCollisionCounter, and he blocks the way for eight more passes.
it.each([['left', [2, 4]], ['down', [2, 18]]] as const)('a YES/NO box in a talk clears the flag, a talk without one leaves it: the nurse\'s CANCEL, then a plain text, going %s', async (dir, expected) => {
  const counts: number[] = [];
  for (const [x, y] of [[3, 3], [4, 4]] as const) { // the nurse across the counter; the trainer standing at (4,3)
    host.playerParty.length = 0;
    await world('ViridianPokecenter', x, y + 1, [mon()]);
    for (let i = 0; i < 60 && !host.player.isMoving; i++) await service(['up']);
    for (let i = 0; i < 60 && host.player.isMoving; i++) await service();
    await frames(20);
    expect([at(), host.player.direction]).toEqual([['ViridianPokecenter', x, y], 'up']);
    for (let i = 0; i < 20 && host.state === 'overworld'; i++) await service(i % 4 < 2 ? ['a'] : []); // two ticks: a pass reads every other one
    expect(host.state).not.toBe('overworld');
    for (let i = 0; i < 1500 && host.state !== 'overworld'; i++) await service(i % 8 < 2 ? ['b', dir] : [dir]);
    counts.push(await ticksToMove(dir));
  }
  expect(counts).toEqual(expected);
});

it('a battle\'s menu clears it too: after a wild battle won, another direction than the last stop\'s walks at once', async () => {
  const counts: number[] = [];
  for (const dir of ['left', 'down'] as const) {
    host.playerParty.length = 0;
    await world('Route1', 9, 14, [mon(25, 100)]);
    await stepLeftAndStop();
    debugSwitches.noEncounters = false;
    const grass = vi.spyOn(host.gameMap, 'isGrassTile').mockReturnValue(true);
    pinOverworldRandom(0);
    for (let i = 0; i < 200 && host.state !== 'battle'; i++) await service(['left']);
    unpinOverworldRandom(); grass.mockRestore(); debugSwitches.noEncounters = true;
    expect(host.state).toBe('battle');
    for (let i = 0; i < 6000 && host.state === 'battle'; i++) await service(frameNow() % 4 ? [] : ['a']);
    counts.push(await ticksToMove(dir));
  }
  expect(counts).toEqual([counts[0], counts[0]]);
});
