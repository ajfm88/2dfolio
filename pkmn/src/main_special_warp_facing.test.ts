vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { getMapScript, restoreFlags, setFlag } from './events';
import { setJoyIgnore } from './input/joy_ignore';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setListScrollOffset, setPartyAndBillsSavedMenuItem,
  setSavedListScrollOffset } from './list_state';
import { EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES } from './overworld/silph_co_11f';
import { TOGGLE, initializeToggleableObjectFlags, showObject } from './overworld/toggleable_objects';
import { restoreTownVisitedFlags } from './overworld/town_visited';
import { enablePikachuFollowing } from './pikachu/pikachu_following';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';

// O-62, the rest of O-61's rule. SpecialEnterMap faces the player down; EnterMap's UpdateSprites then turns them the way
// wPlayerMovingDirection says. A START pressed during a step opens the menu before any pass with nothing pressed has cleared
// that byte, so it is still there after FLY, DIG, TELEPORT, an ESCAPE ROPE, and in a save. Three scripts write it just before a battle.

const live = host as typeof host & {
  readonly blackout: { pending: Promise<void> | null } | null;
  readonly escapeRopePending: Promise<void> | null;
};
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const pikachu = () => [host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY, host.pikachuFollower.direction] as const;
const DIRS = ['up', 'down', 'left', 'right'] as const;
const storage = globalThis.localStorage;
/** Route 1: a square with room for one step that way. */
const route1 = (dir: Direction) => world('Route1', 8, dir === 'up' ? 18 : 14, [mon()]);

async function service(pressed: GameButton[] = []): Promise<void> {
  tick(pressed);
  await new Promise(resolve => setImmediate(resolve)); // a map's JSON arrives between frames
  if (live.escapeRopePending) await live.escapeRopePending;
  if (live.blackout?.pending) await live.blackout.pending;
}
async function frames(count: number): Promise<void> { for (let i = 0; i < count; i++) await service(); }
async function waitFor(done: () => boolean, what: string, limit = 2500): Promise<void> {
  for (let i = 0; i < limit && !done(); i++) await service();
  if (!done()) throw new Error(`${what}: ${host.state} at ${at()}`);
}
/** One step, then a stop, or START held from the middle of the step until the menu opens. */
async function stepThen(dir: Direction, end: 'stop' | 'start'): Promise<void> {
  const before = at().join();
  for (let i = 0; i < 60 && !host.player.isMoving; i++) await service([dir]);
  expect(host.player.isMoving, `a step ${dir} from ${before}`).toBe(true);
  if (end === 'stop') {
    await waitFor(() => !host.player.isMoving, 'the step ends');
    await frames(20);
    expect([host.player.direction, host.player.movingDirection]).toEqual([dir, null]);
  } else {
    for (let i = 0; i < 60 && host.state !== 'start_menu'; i++) await service(['start']);
    expect([host.state, host.player.direction, host.player.movingDirection]).toEqual(['start_menu', dir, dir]);
  }
  expect(at().join()).not.toBe(before);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  setJoyIgnore('none'); enablePikachuFollowing();
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  host.reset();
  globalThis.localStorage = storage;
  vi.restoreAllMocks();
});

/** Writes the save, lets a test change its JSON, and continues from it. */
async function saveAndContinue(change?: (save: Record<string, unknown>) => void): Promise<Record<string, unknown>> {
  const store = new Map<string, string>();
  globalThis.localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); }, clear: () => store.clear(), key: () => null, length: 0 } as Storage;
  host.writeSave();
  expect(store.size).toBe(1);
  const [key, value] = [...store][0]!;
  const save = JSON.parse(value) as Record<string, unknown>;
  change?.(save);
  store.set(key, JSON.stringify(save));
  host.reset();
  host.player.restoreDirections('up', 'up'); // whatever is left from before must not matter
  await host.loadSavedGame();
  return save;
}

it.each(DIRS)('CONTINUE after standing still, looking %s: facing down, with Pikachu on the player\'s own square', async dir => {
  await route1(dir);
  await stepThen(dir, 'stop');
  const saved = at();
  const save = await saveAndContinue();
  expect([save.playerDirection, save.playerMovingDirection, save.playerLastStopDirection]).toEqual([dir, undefined, dir]);
  expect([at(), host.player.direction, host.player.movingDirection, host.player.lastStopDirection]).toEqual([saved, 'down', null, dir]);
  expect(pikachu()).toEqual([saved[1], saved[2], 'down']);
});

it.each(DIRS)('CONTINUE from a save made with START pressed during a step %s: still facing that way', async dir => {
  await route1(dir);
  await stepThen(dir, 'start');
  const saved = at();
  const save = await saveAndContinue();
  expect(save.playerMovingDirection).toBe(dir);
  expect([at(), host.player.direction, host.player.movingDirection]).toEqual([saved, dir, dir]);
  expect(pikachu()).toEqual([saved[1], saved[2], dir]);
});

it('CONTINUE from a save older than the two bytes: facing down, and the way the player looked is the way they last stopped', async () => {
  await route1('left');
  await stepThen('left', 'stop');
  await saveAndContinue(save => { delete save.playerMovingDirection; delete save.playerLastStopDirection; });
  expect([host.player.direction, host.player.movingDirection, host.player.lastStopDirection]).toEqual(['down', null, 'left']);
  await saveAndContinue(save => { save.playerMovingDirection = 'right'; save.playerLastStopDirection = 'up'; }); // both come from the save alone
  expect([host.player.direction, host.player.movingDirection, host.player.lastStopDirection]).toEqual(['right', 'right', 'up']);
});

// The first press after a stop: the last stop's direction walks at once, another one spends a pass turning (home/overworld.asm:176-203).
it.each([['left', 0], ['down', 1]] as const)('the first press after CONTINUE, %s, takes %i turning passes: the save kept the last stop, not the picture', async (press, turns) => {
  await route1('left');
  await stepThen('left', 'stop');
  await saveAndContinue();
  await waitFor(() => host.state === 'overworld', 'the overworld');
  await frames(20);
  while (frameNow() % 2) await service();
  let held = 0;
  while (!host.player.isMoving && held < 20) { await service([press]); held++; }
  const first = held;
  await waitFor(() => !host.player.isMoving, 'the step ends');
  await frames(21);
  while (frameNow() % 2) await service();
  held = 0;
  while (!host.player.isMoving && held < 20) { await service([press]); held++; } // the same way again never turns
  expect((first - held) / 2).toBe(turns);
});

it('a direction held from CONTINUE\'s first pass walks at once, turning or not: the main menu\'s A press cleared wCheckFor180DegreeTurn', async () => {
  const first: number[] = [];
  for (const press of ['left', 'down'] as const) { // the way of the last stop, and another
    await route1('left');
    await stepThen('left', 'stop');
    await saveAndContinue();
    let held = 0;
    while (!host.player.isMoving && held < 200) { await service([press]); held++; }
    first.push(held);
  }
  expect(first[0]).toBeLessThan(200);
  expect(first[1]).toBe(first[0]);
});

type Move = 'ESCAPE_ROPE' | 'DIG' | 'TELEPORT' | 'FLY';
const FROM: Record<Move, readonly [string, number, number]> = {
  ESCAPE_ROPE: ['DiglettsCave', 5, 14], DIG: ['DiglettsCave', 5, 14], TELEPORT: ['Route1', 8, 14], FLY: ['Route1', 8, 14],
};
/** From the open START menu through the bag or the party to the animation, then to the landing in Pallet Town. */
async function useFromMenu(move: Move): Promise<void> {
  const press = async (button: GameButton) => { await frames(35); await service([button]); };
  await press('a'); await press('a'); await press('a');
  if (move === 'FLY') { await waitFor(() => host.state === 'fly_map', 'the town map'); await frames(40); await press('a'); }
  const animation = move === 'FLY' ? 'fly_animation' : 'escape_rope';
  await waitFor(() => host.state === animation, `${move}'s animation`);
  await waitFor(() => host.state === 'overworld', `${move}'s landing`);
}
const cases = (['ESCAPE_ROPE', 'DIG', 'TELEPORT', 'FLY'] as const).flatMap(move =>
  (['up', 'left', 'right'] as const).flatMap(dir => (['stop', 'start'] as const).map(end => [move, dir, end] as const)));
it.each(cases)('%s after a step %s, then %s: the landing', async (move, dir, end) => {
  const user = mon(19); user.moves = [{ id: move, pp: 10, maxPp: 10 }];
  const [map, x, y] = FROM[move];
  await world(map, x, map === 'Route1' && dir === 'up' ? 18 : y, move === 'ESCAPE_ROPE' ? [mon()] : [mon(), user]);
  setFlag('BADGE_3'); restoreTownVisitedFlags(1);
  host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
  setBagSavedMenuItem(0); setListScrollOffset(0); setSavedListScrollOffset(0);
  setBattleAndStartSavedMenuItem(move === 'ESCAPE_ROPE' ? 2 : 1); setPartyAndBillsSavedMenuItem(1);
  await stepThen(dir, end);
  if (end === 'stop') for (let i = 0; i < 20 && host.state !== 'start_menu'; i++) await service(['start']);
  expect(host.state).toBe('start_menu');
  await useFromMenu(move);
  const facing = end === 'start' ? dir : 'down';
  expect([at(), host.player.direction, host.player.movingDirection]).toEqual([['PalletTown', 5, 6], facing, end === 'start' ? dir : null]);
  expect(pikachu().slice(0, 2)).toEqual([6, 6]); // PIKACHU_SPAWN_RIGHT, whichever way the player faces
});

/** Fights with the first move at 1 HP against an enemy that stays alive, so the next hit loses the battle. */
function loseBattle(): GameButton[] {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  if (session.state.wBattleMonHP > 1) session.state.wBattleMonHP = 1;
  if (session.state.wEnemyMonHP < 200) session.state.wEnemyMonHP = 200;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
}
const route22 = (rival: 1 | 2) => () => {
  setFlag('ROUTE22_RIVAL_WANTS_BATTLE'); setFlag(rival === 1 ? '1ST_ROUTE22_RIVAL_BATTLE' : '2ND_ROUTE22_RIVAL_BATTLE');
  initializeToggleableObjectFlags();
  showObject(rival === 1 ? TOGGLE.ROUTE_22_RIVAL_1 : TOGGLE.ROUTE_22_RIVAL_2);
};
const silph11F = () => { setFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES); setFlag('EVENT_SILPH_CO_11_UNLOCKED_DOOR'); };
const dojo = () => { // the Blackbelt beside the Master is beaten, or he would see the player first
  (Reflect.get(host, 'defeatedTrainers') as Set<string>).add('FightingDojo:blackbelt1');
};
// The last column is the script's own write in the pass that starts the battle; without one the walk-up's passes have cleared the byte.
it.each([
  ['Route 22, first rival, upper square', 'Route22', 30, 4, 'left', [29, 4], 'down', route22(1)],
  ['Route 22, first rival, lower square', 'Route22', 30, 5, 'left', [29, 5], 'down', route22(1)],
  ['Route 22, second rival, upper square', 'Route22', 30, 4, 'left', [29, 4], 'down', route22(2)],
  ['Route 22, second rival, lower square', 'Route22', 30, 5, 'left', [29, 5], 'left', route22(2)],
  ['S.S. Anne 2F, right square', 'SSAnne2F', 37, 9, 'up', [37, 8], 'left', () => {}],
  ['S.S. Anne 2F, left square', 'SSAnne2F', 36, 9, 'up', [36, 8], 'down', () => {}],
  ['Silph Co 11F, beside GIOVANNI', 'SilphCo11F', 7, 13, 'up', [7, 12], 'left', silph11F],
  ['Silph Co 11F, below GIOVANNI', 'SilphCo11F', 6, 14, 'up', [6, 13], 'up', silph11F],
  ['Pokémon Tower 2F, right square', 'PokemonTower2F', 15, 6, 'up', [15, 5], 'left', () => {}],
  ['Pokémon Tower 2F, lower square', 'PokemonTower2F', 14, 7, 'up', [14, 6], 'up', () => {}],
  ['Fighting Dojo, beside the Master', 'FightingDojo', 4, 4, 'up', [4, 3], 'right', dojo],
] as const)('%s, battle lost: the town finds the player facing as the script left them', async (_name, map, x, y, dir, square, facing, setUp) => {
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
  setUp();
  await world(map, x, y, [mon()]);
  for (let i = 0; i < 60 && at().join() !== [map, ...square].join(); i++) await service([dir]);
  expect(at()).toEqual([map, ...square]);
  const press = () => host.textBox.active && host.textBox.isWaitingForInput && frameNow() % 2 === 0;
  for (let i = 0; i < 5000 && host.state !== 'battle'; i++) await service(press() ? ['a'] : []);
  expect([host.state, at()]).toEqual(['battle', [map, ...square]]);
  for (let i = 0; i < 20000 && !(host.state === 'overworld' && at()[0] === 'PalletTown'); i++)
    await service(host.state === 'battle' ? loseBattle() : press() ? ['a'] : []);
  expect([at(), host.player.direction, pikachu()]).toEqual([['PalletTown', 5, 6], facing, [5, 6, facing]]);
  expect(getMapScript(map)).toBe(0);
});
