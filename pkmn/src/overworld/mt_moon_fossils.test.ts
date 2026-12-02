// B1 checkpoint-05c: the fossil choice through the real rig (notes/151-b1-plan.md §27.3, the checkpoint-05c player gate).
// Its own file, like mt_moon_super_nerd.test.ts, so no earlier test's vi.unstubAllGlobals() removes the rig's stubs.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameButton } from '../core';
import { host, loadMainBattleRig, resetMainBattleRig, tick, world, until, frameNow, mon } from '../test/main_battle_rig';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { getAllItemIds } from '../items';
import { joyIgnore } from '../input/joy_ignore';
import { pikachuMovementProgram } from '../pikachu/pikachu_movement_data';
import { PikachuFollower } from '../pikachu/pikachu_follower';
import { TextBox } from '../text';
import { getActiveScript } from '../script/script_controller';
import { runMapScript } from './overworld_controller';
import type { OverworldAction } from './overworld_controller';
import { TOGGLE, initializeToggleableObjectFlags, isToggledOff } from './toggleable_objects';
import { noBattles, setNoBattles } from './no_battles';

const live = host as typeof host & { handleOverworldAction(action: OverworldAction): void };

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  for (const flag of ['GOT_DOME_FOSSIL', 'GOT_HELIX_FOSSIL', 'BEAT_MT_MOON_EXIT_SUPER_NERD', 'EVENT_57E']) clearFlag(flag);
  initializeToggleableObjectFlags();
  setNoBattles(false);
});
afterEach(() => vi.restoreAllMocks());

/** A on for four frames of eight: the overworld reads the joypad once per standing pass, so a short press can miss it. */
const hold = (): GameButton[] => (frameNow() % 8 < 4 ? ['a'] : []);
const settled = () => host.state === 'overworld' && !getActiveScript() && getMapScript('MtMoonB2F') === 0;
const npcNamed = (id: string) => host.overworldDeps().npcs.find(n => n.data.id === id)!;
const nerd = () => npcNamed('super_nerd');
const fossil = (id: 'dome_fossil' | 'helix_fossil') => npcNamed(id);
const at = (npc: { mapStepX: number; mapStepY: number }) => [npc.mapStepX, npc.mapStepY];

/** Every program TextBox.print is asked for, in order; `onPrint` sees each one as it starts (the original still runs). */
function watchPrints(onPrint?: (program: string) => void) {
  const original = TextBox.prototype.print;
  return vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['print']>) {
    onPrint?.((args[0] as { program?: string }).program ?? '');
    return original.apply(this, args);
  });
}
const programsOf = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(c => (c[0] as { program?: string }).program);

/**
 * Talk with A (the player already faces the sprite), answering each YES/NO from `choices` in order, until `done` holds
 * and no script runs. "no" moves the cursor down once, then selects; "yes" selects the default.
 */
function drive(done: () => boolean, choices: ('yes' | 'no')[] = [], limit = 8000): void {
  const queue = [...choices];
  let watched: unknown = null, answered: unknown = null, since = 0;
  for (let i = 0; i < limit && !done(); i++) {
    const active = getActiveScript();
    const current = active?.commands[active.index];
    let pressed: GameButton[] = hold();
    if (current?.type === 'yesNoChoice' && current !== answered) {
      if (current !== watched) { watched = current; since = 0; }
      since++;
      const choice = queue[0];
      if (choice === undefined) throw new Error('unexpected YES/NO question');
      pressed = [];
      if (since > 8) {
        if (choice === 'no') {
          if (since % 8 === 1) pressed = ['down'];
          else if (since % 8 === 5) { pressed = ['a']; answered = current; queue.shift(); }
        } else if (since % 4 === 0) { pressed = ['a']; answered = current; queue.shift(); }
      }
    }
    tick(pressed);
  }
  if (!done()) throw new Error(`drive bound: ${host.state}`);
}

/** Load B2F on `x,y` facing `dir`, with the starter out on `pikachuSide` of the player, or no starter at all (null). */
async function stand(x: number, y: number, dir: 'up' | 'right', pikachuSide: 'right' | 'left' | null): Promise<void> {
  await world('MtMoonB2F', x, y, pikachuSide === null ? [] : [mon()]);
  host.player.direction = dir;
  if (pikachuSide === 'right') host.pikachuFollower.spawn(host.player.x, host.player.y, 'left');
  if (pikachuSide === 'left') host.pikachuFollower.spawn(host.player.x, host.player.y, 'right');
}

/**
 * A route over map steps, planned with the player's own collision check (checkStep, the code a walk runs) at each
 * position, with the visible sprites as the table. The player's x and y are set for each probe and restored after.
 */
function planRoute(from: readonly [number, number], to: readonly [number, number]): Array<readonly [number, number]> | null {
  const p = host.player as unknown as { x: number; y: number; checkStep(g: unknown, s: () => unknown[], d: string): string };
  const x0 = p.x, y0 = p.y;
  const sprites = () => host.overworldDeps().npcs.map((n, i) => n.collisionSprite(p.x, p.y, i + 1));
  const moves = [['right', 1, 0], ['left', -1, 0], ['down', 0, 1], ['up', 0, -1]] as const;
  const prev = new Map<string, readonly [number, number]>([[`${from}`, from]]);
  const queue: [number, number][] = [[from[0], from[1]]];
  for (let head = 0; head < queue.length && queue.length < 4000; head++) {
    const [x, y] = queue[head];
    if (x === to[0] && y === to[1]) break;
    for (const [dir, dx, dy] of moves) {
      const next: [number, number] = [x + dx, y + dy];
      if (prev.has(`${next}`)) continue;
      p.x = x * 16; p.y = y * 16;
      const open = p.checkStep(host.gameMap, sprites, dir) === 'walk';
      if (!open) continue;
      prev.set(`${next}`, [x, y]);
      queue.push(next);
    }
  }
  p.x = x0; p.y = y0;
  if (!prev.has(`${to}`)) return null;
  const route: Array<readonly [number, number]> = [];
  for (let at: readonly [number, number] = to; `${at}` !== `${from}`; at = prev.get(`${at}`)!) route.unshift(at);
  return route;
}
const routeExists = (from: readonly [number, number], to: readonly [number, number]) => planRoute(from, to) !== null;

/** Press the directions that walk the planned route, one step at a time, with the player's own collisions. */
function walkRoute(from: readonly [number, number], to: readonly [number, number]): void {
  const route = planRoute(from, to);
  if (!route) throw new Error(`no route ${from} -> ${to}`);
  let here: readonly [number, number] = from;
  for (const next of route) {
    const dir = next[0] > here[0] ? 'right' : next[0] < here[0] ? 'left' : next[1] > here[1] ? 'down' : 'up';
    for (let i = 0; i < 120 && !(host.player.mapStepX === next[0] && host.player.mapStepY === next[1]); i++) tick([dir]);
    for (let i = 0; i < 12; i++) tick([]);
    if (host.player.mapStepX !== next[0] || host.player.mapStepY !== next[1]) throw new Error(`stopped at ${at(host.player)} short of ${next}`);
    here = next;
  }
}

/** Give the map script one standing pass, as the overworld does, and run what it returns. */
function mapScriptPass(): void {
  const action = runMapScript(host.overworldDeps(), host.ow, true);
  if (action) live.handleOverworldAction(action);
}

describe('B1 checkpoint-05c: the Dome Fossil (notes/151-b1-plan.md §27.3 items 1, 2 and 4)', () => {
  it('YES: the received text, the Dome hidden, the event, script 4, the walk RIGHT, UP, then text 11 after the walk and the Helix hidden', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const walkingAtText11: boolean[] = [];
    const printed = watchPrints(program => {
      if (program === 'MtMoonB2FSuperNerdThenThisIsMineText') walkingAtText11.push(nerd().movement.scripted);
    });
    await stand(12, 7, 'up', 'left'); // the starter on the player's left: the Dome's helper (right side) does not run
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdThenThisIsMineText') && settled(), ['yes']);
    expect(programsOf(printed)).toEqual(expect.arrayContaining(['MtMoonB2FDomeFossilText.YouWantText',
      'MtMoonB2FReceivedFossilText.Text', 'MtMoonB2FSuperNerdThenThisIsMineText']));
    expect(host.bag.getCount('DOME_FOSSIL')).toBe(1);
    expect([hasFlag('GOT_DOME_FOSSIL'), isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_1)]).toEqual([true, true]);
    expect(fossil('dome_fossil').hidden).toBe(true);
    expect(isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_2)).toBe(true); // the Dome taker's script 5 hides the Helix
    expect(fossil('helix_fossil').hidden).toBe(true);
    expect(at(nerd())).toEqual([13, 7]);
    expect(walkingAtText11).toEqual([false]); // text 11 comes after the walk has read its terminator
    expect(joyIgnore()).toBe('none');
    expect(getMapScript('MtMoonB2F')).toBe(0);
  });

  it('NO: nothing changes, not even the bag, and the Super Nerd stays put', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const printed = watchPrints();
    await stand(12, 7, 'up', 'left');
    drive(() => programsOf(printed).includes('MtMoonB2FDomeFossilText.YouWantText') && settled(), ['no']);
    expect(host.bag.getCount('DOME_FOSSIL')).toBe(0);
    expect([hasFlag('GOT_DOME_FOSSIL'), hasFlag('GOT_HELIX_FOSSIL')]).toEqual([false, false]);
    expect([isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_1), isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_2)]).toEqual([false, false]);
    expect([fossil('dome_fossil').hidden, fossil('helix_fossil').hidden]).toEqual([false, false]);
    expect(at(nerd())).toEqual([12, 8]);
    expect(programsOf(printed)).not.toContain('MtMoonB2FReceivedFossilText.Text');
    expect(getMapScript('MtMoonB2F')).toBe(0);
  });

  it('a full bag: the no-room text, and the fossil, the event and the script all unchanged', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    for (const id of getAllItemIds()) if (!host.bag.add(id)) break; // fill the 20 slots
    expect(host.bag.add('DOME_FOSSIL')).toBe(false);
    const printed = watchPrints();
    await stand(12, 7, 'up', 'left');
    drive(() => programsOf(printed).includes('MtMoonB2FYouHaveNoRoomText.Text') && settled(), ['yes']);
    expect(host.bag.getCount('DOME_FOSSIL')).toBe(0);
    expect([hasFlag('GOT_DOME_FOSSIL'), isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_1), isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_2)])
      .toEqual([false, false, false]);
    expect(programsOf(printed)).not.toContain('MtMoonB2FReceivedFossilText.Text');
    expect(at(nerd())).toEqual([12, 8]);
    expect(getMapScript('MtMoonB2F')).toBe(0);
  });
});

describe('B1 checkpoint-05c: the Helix Fossil, script 4 from the Helix tiles, and script 5 for each taker', () => {
  it('YES: the Helix hidden, the Super Nerd walks UP to (12,7), and the Helix taker hides the Dome', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const printed = watchPrints();
    await stand(13, 7, 'up', 'right'); // the starter on the player's right: the Helix helper needs the left, so it does not run
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdThenThisIsMineText') && settled(), ['yes']);
    expect(host.bag.getCount('HELIX_FOSSIL')).toBe(1);
    expect([hasFlag('GOT_HELIX_FOSSIL'), isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_2)]).toEqual([true, true]);
    expect(isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_1)).toBe(true);
    expect(at(nerd())).toEqual([12, 7]);
    expect(programsOf(printed)).toContain('MtMoonB2FHelixFossilText.YouWantText');
    expect(getMapScript('MtMoonB2F')).toBe(0);
  });

  it('script 4 from (14,6) walks the Super Nerd UP alone, and script 5 hides the Dome for a Helix taker', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setFlag('GOT_HELIX_FOSSIL');
    await stand(14, 6, 'up', null);
    setMapScript('MtMoonB2F', 4);
    mapScriptPass();
    until(() => settled(), hold, 8000);
    expect(at(nerd())).toEqual([12, 7]);
    expect(isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_1)).toBe(true);
    expect(isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_2)).toBe(false);
  });

  it('script 4 from (11,6) walks the Super Nerd RIGHT, UP, and the Helix taker is not involved (the Dome taker hides the Helix)', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setFlag('GOT_DOME_FOSSIL');
    await stand(11, 6, 'up', null);
    setMapScript('MtMoonB2F', 4);
    mapScriptPass();
    until(() => settled(), hold, 8000);
    expect(at(nerd())).toEqual([13, 7]);
    expect(isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_2)).toBe(true);
  });
});

describe('B1 checkpoint-05c: the Pikachu helper (MtMoonB2F_2.asm; §27.3 item 3)', () => {
  it('Dome, the starter on the RIGHT: the Dome program runs, and the call does not refresh following', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const real = PikachuFollower.prototype.startMovement;
    const realRefresh = PikachuFollower.prototype.refreshFollow;
    // The script controller's own refresh (after ApplyPikachuMovementData returns) is the call that matters. Other refreshes
    // (fontLoadedUpdate, on normal frames) come from elsewhere; the immediate caller tells them apart. Stack frame 0 is
    // "Error", 1 this wrapper, 2 vitest's spy, 3 the caller of refreshFollow.
    let controllerRefreshes = 0;
    vi.spyOn(PikachuFollower.prototype, 'refreshFollow').mockImplementation(function (this: PikachuFollower, ...args) {
      if ((new Error().stack ?? '').split('\n')[3]?.includes('script_controller')) controllerRefreshes++;
      return realRefresh.apply(this, args);
    });
    const calls: number[][] = [];
    vi.spyOn(PikachuFollower.prototype, 'startMovement').mockImplementation(function (this: PikachuFollower, ...args) {
      calls.push([...args[1]]);
      return real.apply(this, args);
    });
    const printed = watchPrints();
    await stand(12, 7, 'up', 'right');
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdThenThisIsMineText') && settled(), ['yes']);
    expect(calls).toEqual([pikachuMovementProgram('mtMoonAvoidDomeFossil')]);
    expect(pikachuMovementProgram('mtMoonAvoidDomeFossil')).toEqual([0x00, 0x35, 0x33, 0x3f]);
    // MtMoonB2F_2.asm ends after ApplyPikachuMovementData: no RefreshPikachuFollow, so the controller never refreshes here.
    expect(controllerRefreshes).toBe(0);
    expect(at(nerd())).toEqual([13, 7]);
  });

  it('Dome, the starter on the LEFT: no program, and the Super Nerd still walks', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const start = vi.spyOn(PikachuFollower.prototype, 'startMovement');
    const printed = watchPrints();
    await stand(12, 7, 'up', 'left');
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdThenThisIsMineText') && settled(), ['yes']);
    expect(start).not.toHaveBeenCalled();
    expect(at(nerd())).toEqual([13, 7]);
  });

  it('Helix, the starter on the LEFT: the Helix program', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setFlag('GOT_DOME_FOSSIL');
    const real = PikachuFollower.prototype.startMovement;
    const programs: number[][] = [];
    vi.spyOn(PikachuFollower.prototype, 'startMovement').mockImplementation(function (this: PikachuFollower, ...args) {
      programs.push([...args[1]]);
      return real.apply(this, args);
    });
    await stand(13, 7, 'up', 'left');
    setMapScript('MtMoonB2F', 4);
    mapScriptPass();
    until(() => settled(), hold, 8000);
    expect(programs).toEqual([pikachuMovementProgram('mtMoonAvoidHelixFossil')]);
    expect(pikachuMovementProgram('mtMoonAvoidHelixFossil')).toEqual([0x00, 0x35, 0x34, 0x3f]);
  });

  it('no starter following: no program, and the script still runs', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setFlag('GOT_DOME_FOSSIL');
    const start = vi.spyOn(PikachuFollower.prototype, 'startMovement');
    await stand(12, 7, 'up', null);
    setMapScript('MtMoonB2F', 4);
    mapScriptPass();
    until(() => settled(), hold, 8000);
    expect(start).not.toHaveBeenCalled();
    expect(at(nerd())).toEqual([13, 7]);
  });
});

describe('B1 checkpoint-05c: after the choice', () => {
  it('after the Dome and his walk, talking to the Super Nerd gives the Cinnabar line, and no battle', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const printed = watchPrints();
    await stand(12, 7, 'up', 'left');
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdThenThisIsMineText') && settled(), ['yes']);
    expect(at(nerd())).toEqual([13, 7]);
    host.player.direction = 'right'; // the nerd is now east of the player
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdTheresAPokemonLabText') && settled(), []);
    expect(host.state).not.toBe('battle');
  });

  it('the walk to the exit ladder at (5,7) needs no No-Clip once the Dome is taken and the Super Nerd has walked', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    // The only route west runs over (3,5), where Jessie and James's trigger waits (checkpoint-06b, the cartridge's layout).
    // The event is set here so the walk passes; its own run is mt_moon_jessie_james.test.ts.
    setFlag('BEAT_MT_MOON_3_JESSIE_JAMES');
    const printed = watchPrints();
    await stand(12, 7, 'up', null); // no starter: nothing to route around but the sprites the cartridge's walk meets
    expect(routeExists([12, 7], [6, 7])).toBe(false); // the fossils and the Super Nerd block the column at x 12
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdThenThisIsMineText') && settled(), ['yes']);
    expect(at(nerd())).toEqual([13, 7]);
    expect(routeExists([12, 7], [6, 7])).toBe(true);
    walkRoute([12, 7], [6, 7]);
    expect(at(host.player)).toEqual([6, 7]);
    // Step onto the ladder: the warp runs its transition on microtasks, so yield between frames as the whiteout test does.
    for (let i = 0; i < 400 && host.gameMap.mapData?.name === 'MtMoonB2F'; i++) { tick(['left']); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('MtMoonB1F'); // the exit ladder (5,7) is B2F warp 3 to MtMoonB1F warp 6
  });

  it('save and Continue keeps the result: both fossils hidden, the event, the bag and script 0', async () => {
    let saved: string | null = null;
    vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const printed = watchPrints();
    await stand(12, 7, 'up', 'left');
    drive(() => programsOf(printed).includes('MtMoonB2FSuperNerdThenThisIsMineText') && settled(), ['yes']);
    host.writeSave();
    await host.loadSavedGame();
    expect([hasFlag('GOT_DOME_FOSSIL'), host.bag.getCount('DOME_FOSSIL')]).toEqual([true, 1]);
    expect([isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_1), isToggledOff(TOGGLE.MT_MOON_B2F_FOSSIL_2)]).toEqual([true, true]);
    expect([fossil('dome_fossil').hidden, fossil('helix_fossil').hidden]).toEqual([true, true]);
    expect(getMapScript('MtMoonB2F')).toBe(0);
    expect(host.gameMap.mapData?.name).toBe('MtMoonB2F');
    expect(noBattles()).toBe(true);
    vi.unstubAllGlobals();
  });
});
