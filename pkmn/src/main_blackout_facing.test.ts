vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { setJoyIgnore } from './input/joy_ignore';
import { enablePikachuFollowing } from './pikachu/pikachu_following';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';

// O-61: which way the player faces in the healing town. SpecialEnterMap faces them down; then EnterMap's UpdateSprites
// (home/overworld.asm:36) turns them the way wPlayerMovingDirection says, and HandleBlackOut never clears that. A pass with
// nothing pressed does (home/overworld.asm:133-139), so only a blackout straight after a press keeps a direction.

const live = host as typeof host & { readonly blackout: { pending: Promise<void> | null } | null };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const inTown = () => [at(), host.player.direction, host.pikachuFollower.direction];
const town = (dir: Direction) => [['PalletTown', 5, 6], dir, dir]; // Pikachu, spawned under the player, copies the facing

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
/** Through the texts, the battle and the blackout, with no direction ever pressed, to the overworld in Pallet Town. */
async function untilTown(): Promise<void> {
  for (let i = 0; i < 20000; i++) {
    if (host.state === 'overworld' && at()[0] === 'PalletTown') return;
    const text = host.textBox.active && host.textBox.isWaitingForInput && frameNow() % 2 === 0;
    tick(host.state === 'battle' ? loseBattle() : text ? ['a'] : []);
    await Promise.resolve();
    if (live.blackout?.pending) await live.blackout.pending;
  }
  throw new Error(`no healing town: ${host.state} at ${at()}`);
}
function hold(dir: Direction, state: string): void {
  for (let i = 0; i < 1200 && host.state !== state; i++) tick([dir]);
  expect(host.state, `holding ${dir} from the start square`).toBe(state);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  setJoyIgnore('none'); enablePikachuFollowing();
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  unpinOverworldRandom();
  host.reset();
  vi.restoreAllMocks();
});

it.each([['up', 18], ['down', 14], ['left', 14], ['right', 14]] as const)('poison on the fourth step %s: the town finds the player facing that way', async (dir, y) => {
  const poisoned = mon();
  poisoned.currentHp = 1; poisoned.status = 'PSN';
  await world('Route1', 8, y, [poisoned]);
  pinOverworldRandom(255);
  hold(dir, 'walking_poison');
  await untilTown();
  expect(inTown()).toEqual(town(dir));
});

// One step the other way and a stop first, so that the press that meets the battle is a turn on the spot.
it.each([['up', 'down', 8, 13], ['down', 'up', 8, 15], ['left', 'right', 7, 14], ['right', 'left', 9, 14]] as const)(
  'a wild battle lost on a turn %s, the player\'s picture still %s: facing the new way', async (dir, before, x, y) => {
    await world('Route1', x, y, [mon()]);
    for (let i = 0; i < 60 && at().join() !== 'Route1,8,14'; i++) tick([before]);
    for (let i = 0; i < 20; i++) tick();
    expect([at(), host.player.direction, host.player.movingDirection]).toEqual([['Route1', 8, 14], before, null]);
    debugSwitches.noEncounters = false;
    vi.spyOn(host.gameMap, 'isGrassTile').mockReturnValue(true);
    pinOverworldRandom(0);
    hold(dir, 'battle');
    expect([at(), host.player.direction], 'NewBattle on the turning pass, before any UpdateSprites').toEqual([['Route1', 8, 14], before]);
    unpinOverworldRandom();
    await untilTown();
    expect(inTown()).toEqual(town(dir));
  });

it('a wild battle lost after a whole step left: facing left', async () => {
  await world('Route1', 8, 14, [mon()]);
  for (let i = 0; i < 60 && host.player.mapStepX === 8; i++) tick(['left']);
  debugSwitches.noEncounters = false;
  vi.spyOn(host.gameMap, 'isGrassTile').mockReturnValue(true);
  pinOverworldRandom(0);
  hold('left', 'battle');
  expect(at()).toEqual(['Route1', 6, 14]);
  unpinOverworldRandom();
  await untilTown();
  expect(inTown()).toEqual(town('left'));
});

it('a trainer who saw the player: the walk-up\'s passes press nothing, so the town finds them facing down', async () => {
  await world('Route3', 13, 6, [mon()]); // youngster1 at (10,6) looks right, two squares
  hold('left', 'emotion_bubble');
  expect([at(), host.player.direction]).toEqual([['Route3', 12, 6], 'left']);
  await untilTown();
  expect(inTown()).toEqual(town('down'));
});

it('a blackout while standing still: facing down, whichever way the player looked', async () => {
  await world('Route1', 8, 18, [mon()]);
  for (let i = 0; i < 60 && host.player.mapStepY === 18; i++) tick(['up']);
  for (let i = 0; i < 20; i++) tick();
  expect([host.player.direction, host.player.isMoving, host.player.movingDirection]).toEqual(['up', false, null]);
  host.handleBlackoutWarp();
  await untilTown();
  expect(inTown()).toEqual(town('down'));
});
