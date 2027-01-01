import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
// main_battle_rig must load before main.ts so the real entry point sees the test seams.
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import type { Direction, GameButton } from './core';
import * as audio from './audio';
import * as input from './input';
import { clearFlag, getMapScript, hasFlag, restoreFlags, setFlag } from './events';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { getActivePalette } from './renderer';
import { hideObject, initializeToggleableObjectFlags, isToggledOff, showObject, TOGGLE } from './overworld/toggleable_objects';
import { hasTownBeenVisited, restoreTownVisitedFlags } from './overworld/town_visited';
import { getMapMusic } from './main';
import { setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { createPokemon } from './battle/data';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { isNextTileShoreOrWater } from './overworld/field_fishing';
import { runMapScript } from './overworld/overworld_controller';

const BASE_FLAGS = ['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB'];
const RESET_EVENTS = [
  'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH1', 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH2',
  'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH1', 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2',
];
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const pressedA = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const textOf = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  restoreFlags(BASE_FLAGS);
  initializeToggleableObjectFlags();
  setWalkBikeSurfState(0);
  host.player.surfPlayerState = 0;
  host.player.syncBikeSprite();
  restoreTownVisitedFlags(0);
  debugSwitches.noEncounters = true;
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  setWalkBikeSurfState(0);
  host.player.surfPlayerState = 0;
  host.player.syncBikeSprite();
  unpinOverworldRandom();
  host.reset();
  vi.restoreAllMocks();
});

function tickObserved(keys: GameButton[] = [], observe?: () => void): void {
  tick(keys); observe?.();
}

/** A real two-tick key hold followed by two released ticks, aligned to the overworld's read cadence. */
function tap(button: GameButton = 'a', observe?: () => void): void {
  while (frameNow() % 4 !== 0) tickObserved([], observe);
  tickObserved([button], observe); tickObserved([button], observe);
  tickObserved([], observe); tickObserved([], observe);
}

function place(x: number, y: number, direction: Direction): void {
  host.player.setTilePosition(x * 2, y * 2);
  host.player.direction = direction;
  host.ow.doorExitStep = false; host.ow.justWarped = false;
}

function assertStepCanStart(): void {
  const x = host.player.mapStepX, y = host.player.mapStepY;
  const dirs: [number, number][] = [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]];
  const npcs = host.overworldDeps().npcs;
  const passable = (nx: number, ny: number) => host.gameMap.isWalkable(nx * 2, ny * 2)
    || (host.player.surfPlayerState === 1 && isNextTileShoreOrWater(host.gameMap.mapData!.tileset,
      host.gameMap.getTileAt(nx * 2, ny * 2 + 1)));
  expect(dirs.some(([nx, ny]) => passable(nx, ny)
    && !host.gameMap.getWarpAt(nx * 2, ny * 2)
    && !npcs.some(npc => !npc.hidden && npc.mapStepX === nx && npc.mapStepY === ny)),
  `a legal step can start at ${at().join(',')}`).toBe(true);
}

function assertFree(): void {
  expect([host.state, host.textBox.active, getActiveScript(), input.joyHeldAtRead()],
    `released at ${at().join(',')}`).toEqual(['overworld', false, null, 0]);
  assertStepCanStart();
}

async function settle(limit = 2000): Promise<void> {
  for (let frame = 0; frame < limit && host.state !== 'battle' && host.state !== 'battle_transition'
    && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) {
    tick(); await Promise.resolve();
  }
  if (host.state === 'battle' || host.state === 'battle_transition') return;
  expect([host.state, host.player.isMoving, host.ow.doorExitStep], `settled at ${at().join(',')}`).toEqual(['overworld', false, false]);
}

async function step(direction: Direction, expected?: readonly [string, number, number]): Promise<boolean> {
  const before = at();
  for (let frame = 0; frame < 90 && at().join('|') === before.join('|'); frame++) {
    tick([direction]); await Promise.resolve();
  }
  const started = at().join('|') !== before.join('|');
  if (!started) { tick(); tick(); tick(); tick(); }
  if (started && host.state !== 'battle') {
    await settle();
    for (let frame = 0; frame < 4 && host.state === 'overworld'; frame++) { tick(); await Promise.resolve(); }
    for (let frame = 0; frame < 40 && getActiveScript() && !host.textBox.active; frame++) { tick(); await Promise.resolve(); }
  }
  if (expected) expect(at(), `${direction} from ${before.join(',')}`).toEqual(expected);
  else expect(started, `${direction} starts from ${before.join(',')}`).toBe(true);
  if (started && host.gameMap.mapData?.name) {
    const tile = host.gameMap.getTileAt(host.player.mapStepX * 2, host.player.mapStepY * 2 + 1);
    const passable = host.gameMap.isWalkable(host.player.mapStepX * 2, host.player.mapStepY * 2)
      || (host.player.surfPlayerState === 1 && isNextTileShoreOrWater(host.gameMap.mapData!.tileset, tile));
    expect(passable,
      `collision after ${direction}: ${at().join(',')} state=${host.state}`).toBe(true);
  }
  return started;
}

async function finishText(limit = 12000, observe?: () => void): Promise<number> {
  let presses = 0;
  for (let frame = 0; frame < limit; frame++) {
    if (host.state === 'overworld' && !host.textBox.active && !getActiveScript() && !host.player.isMoving
      && input.joyHeldAtRead() === 0) return presses;
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      // Let the live text driver's three-frame input delay expire before the held key.
      for (let idle = 0; idle < 4; idle++) { tickObserved([], observe); await Promise.resolve(); }
      tap('a', observe); presses++;
    }
    else tickObserved([], observe);
    await Promise.resolve();
  }
  const active = getActiveScript();
  throw new Error(`text/scene did not finish at ${at().join(',')}; state=${host.state}; script=${JSON.stringify(active?.commands[active.index] ?? null)}; text=${textOf()}`);
}

async function pressAUntilActive(): Promise<void> {
  for (let frame = 0; frame < 80; frame++) {
    tick(); tick(['a']); tick(['a']); await Promise.resolve();
    if (host.textBox.active || getActiveScript()) { tick(); tick(); return; }
    tick(); tick(); await Promise.resolve();
  }
  throw new Error(`A did not start an interaction at ${at().join(',')}`);
}

async function settleScript(limit = 80): Promise<void> {
  for (let frame = 0; frame < limit && getActiveScript() && !host.textBox.active; frame++) {
    tick(); await Promise.resolve();
  }
  expect(getActiveScript(), `script ended at ${at().join(',')}`).toBeNull();
}

async function settleRoute23Reset(): Promise<void> {
  for (let frame = 0; frame < 40 && getMapScript('Route23') !== 0; frame++) { tick(); await Promise.resolve(); }
  expect(getMapScript('Route23')).toBe(0);
  await settleScript();
}

function textSpy(): { events: string[]; restore: () => void } {
  const events: string[] = [];
  const original = TextBox.prototype.print;
  const print = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox,
    ...args: Parameters<TextBox['print']>) {
    const source = args[0];
    const program = typeof source === 'string' ? source
      : source && typeof source === 'object' && 'program' in source && typeof source.program === 'string' ? source.program : undefined;
    if (program) events.push(`text:${program}:${JSON.stringify(args[1] ?? {})}`);
    return original.apply(this, args);
  });
  const sound = vi.spyOn(audio, 'playSFX').mockImplementation(async name => { if (name !== 'press_ab') events.push(`sound:${name}`); });
  return { events, restore: () => { print.mockRestore(); sound.mockRestore(); } };
}

async function move(direction: Direction, expected?: readonly [string, number, number]): Promise<void> {
  await step(direction, expected);
  if (host.textBox.active || getActiveScript()) await finishText();
  assertFree();
}

async function enterRoute23Row(x: number, y: number, surfing = false): Promise<void> {
  if (surfing) {
    setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
    audio.playDefaultMusic('surfing');
  }
  await world('Route23', x, y - 1, [mon()]);
  place(x, y - 1, 'down');
}

async function resetFlagsDirty(): Promise<void> {
  for (const flag of RESET_EVENTS) setFlag(flag);
  showObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
  hideObject(TOGGLE.VICTORY_ROAD_3F_BOULDER);
}
function expectReset(): void {
  expect(RESET_EVENTS.map(hasFlag)).toEqual([false, false, false, false]);
  expect([isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER), isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER)])
    .toEqual([true, false]);
}

const badgeRows = [
  { y: 35, x: 4, stepX: 5, npc: 'guard1', textId: 1, badge: 'BADGE_8', name: 'EARTHBADGE', event: 'EVENT_PASSED_EARTHBADGE_CHECK' },
  { y: 56, x: 10, stepX: 11, npc: 'guard2', textId: 2, badge: 'BADGE_7', name: 'VOLCANOBADGE', event: 'EVENT_PASSED_VOLCANOBADGE_CHECK' },
  { y: 85, x: 8, stepX: 9, npc: 'swimmer1', textId: 3, badge: 'BADGE_6', name: 'MARSHBADGE', event: 'EVENT_PASSED_MARSHBADGE_CHECK', surf: true },
  { y: 96, x: 11, stepX: 12, npc: 'swimmer2', textId: 4, badge: 'BADGE_5', name: 'SOULBADGE', event: 'EVENT_PASSED_SOULBADGE_CHECK', surf: true },
  { y: 105, x: 12, stepX: 10, npc: 'guard3', textId: 5, badge: 'BADGE_4', name: 'RAINBOWBADGE', event: 'EVENT_PASSED_RAINBOWBADGE_CHECK' },
  { y: 119, x: 8, stepX: 9, npc: 'guard4', textId: 6, badge: 'BADGE_3', name: 'THUNDERBADGE', event: 'EVENT_PASSED_THUNDERBADGE_CHECK' },
  { y: 136, x: 8, stepX: 7, npc: 'guard5', textId: 7, badge: 'BADGE_2', name: 'CASCADEBADGE', event: 'EVENT_PASSED_CASCADEBADGE_CHECK' },
] as const;

describe('Route 22 Gate and Route 23 through main.ts', () => {
  it('refuses at both gate squares in one box, pushes on measured ticks, and retries', async () => {
    for (const x of [4, 5]) {
      await world('Route22Gate', x, 3, [mon()]); place(x, 3, 'up');
      host.overworldDeps().npcs.find(npc => npc.data.id === 'guard')!.direction = 'right';
      const spy = textSpy();
      await step('up', ['Route22Gate', x, 2]);
      const push = { close: -1, start: -1, end: -1, idle: -1 };
      let previousActive = host.textBox.active;
      const observe = () => {
        if (previousActive && !host.textBox.active && push.close < 0) push.close = frameNow();
        if (push.close >= 0) {
          const offset = frameNow() - push.close;
          if (push.start < 0 && host.player.stepWasSimulated && host.player.direction === 'down') push.start = offset;
          if (push.end < 0 && host.player.mapStepY === 3 && !host.player.isMoving) push.end = offset;
          if (push.idle < 0 && getMapScript('Route22Gate') === 0) push.idle = offset;
        }
        previousActive = host.textBox.active;
      };
      const presses = await finishText(12000, observe);
      expect(presses).toBe(5);
      expect(spy.events.map(row => row.split(':').slice(0, 2).join(':'))).toEqual([
        'text:Route22GateGuardNoBoulderbadgeText', 'sound:denied', 'text:Route22GateGuardICantLetYouPassText',
      ]);
      expect(spy.events[2]).toContain('"box":"keep"');
      expect([at(), host.overworldDeps().npcs.find(npc => npc.data.id === 'guard')?.direction,
        getMapScript('Route22Gate'), push.start, push.end, push.idle]).toEqual([
        ['Route22Gate', x, 3], 'left', 0, 2, 16, 22,
      ]);
      assertFree();
      spy.restore();
      const retry = textSpy();
      await step('up', ['Route22Gate', x, 2]);
      expect(await finishText()).toBe(5);
      expect(retry.events.filter(event => event.startsWith('text:')).map(event => event.split(':')[1]))
        .toEqual(['Route22GateGuardNoBoulderbadgeText', 'Route22GateGuardICantLetYouPassText']);
      assertFree(); retry.restore();
    }
  });

  it('passes the gate once, stays quiet over the row, and keeps script 2 after CONTINUE', async () => {
    setFlag('BADGE_1');
    await world('Route22Gate', 4, 3, [mon()]); place(4, 3, 'up');
    const spy = textSpy(); await step('up', ['Route22Gate', 4, 2]);
    expect(await finishText()).toBe(2);
    expect(spy.events.filter(event => !event.endsWith(':press_ab')).map(event => event.split(':').slice(0, 2).join(':')))
      .toEqual(['text:Route22GateGuardGoRightAheadText', 'sound:get_item1']);
    expect([getMapScript('Route22Gate'), at()]).toEqual([2, ['Route22Gate', 4, 2]]);
    assertFree();
    spy.restore();
    const quiet = textSpy(); await move('down', ['Route22Gate', 4, 3]); await move('up', ['Route22Gate', 4, 2]);
    expect(quiet.events.filter(event => event.startsWith('text:'))).toEqual([]);
    expect(getMapScript('Route22Gate')).toBe(2);
    quiet.restore();
    installMemoryStorage();
    host.writeSave();
    host.reset(); await world('PalletTown', 5, 6, []);
    host.state = 'main_menu';
    const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
    for (let frame = 0; frame < 2000 && !(host.state === 'overworld' && host.fade === 0); frame++) { tick(); await Promise.resolve(); }
    choice.mockRestore();
    expect([at(), getMapScript('Route22Gate'), hasFlag('BADGE_1')]).toEqual([['Route22Gate', 4, 2], 2, true]);
    assertFree();
  });

  it('lets the guard be talked to from both sides; a later row step turns him left', async () => {
    pinOverworldRandom(200); // his own movement delay turns him back to LEFT after a random time: keep it long
    for (const [x, y, direction] of [[6, 3, 'up'], [7, 2, 'left']] as const) {
      clearFlag('BADGE_1');
      await world('Route22Gate', x, y, [mon()]); place(x, y, direction);
      const refused = textSpy(); await pressAUntilActive();
      expect(await finishText()).toBe(5);
      expect(refused.events.filter(event => event.startsWith('text:')).map(event => event.split(':')[1]))
        .toEqual(['Route22GateGuardNoBoulderbadgeText', 'Route22GateGuardICantLetYouPassText']);
      expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'guard')?.direction).not.toBe('left');
      assertFree(); refused.restore();
      place(4, 3, 'up'); const row = textSpy(); await step('up', ['Route22Gate', 4, 2]);
      expect(await finishText()).toBe(5);
      expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'guard')?.direction).toBe('left');
      assertFree(); row.restore();
      setFlag('BADGE_1'); place(x, y, direction);
      const passed = textSpy(); await pressAUntilActive(); expect(await finishText()).toBe(2);
      expect(passed.events.filter(event => event.startsWith('text:')).map(event => event.split(':')[1]))
        .toEqual(['Route22GateGuardGoRightAheadText']);
      assertFree(); passed.restore();
    }
  });

  it('uses the four gate doors and Route 23 doors, including the held DOWN exit rule', async () => {
    for (const x of [4, 5]) {
      await world('Route22Gate', x, 1, [mon()]); place(x, 1, 'up');
      if (x === 4) await resetFlagsDirty();
      await move('up', ['Route23', 7, 139]);
      expect([host.player.direction, host.ow.curMapLoaded2]).toEqual(['up', false]);
      if (x === 4) expectReset();
      assertFree();
    }
    for (const [x, gateX] of [[7, 4], [8, 5]] as const) {
      await world('Route23', x, 139, [mon()]); place(x, 139, 'down');
      await move('down', ['Route22Gate', gateX, 1]);
    }
    await world('Route22Gate', 4, 6, [mon()]); place(4, 6, 'down');
    await move('down', ['Route22', 8, 6]);
    await move('up', ['Route22Gate', 4, 7]);

    await world('Route23', 7, 138, [mon()]); place(7, 138, 'down');
    for (let frame = 0; frame < 20 && !host.player.isMoving; frame++) { tick(['down']); await Promise.resolve(); }
    expect(host.player.isMoving).toBe(true);
    for (let frame = 0; frame < 200 && host.player.isMoving; frame++) { tick(); await Promise.resolve(); }
    await settle();
    expect(at()).toEqual(['Route23', 7, 139]);
    expect(host.ow.doorExitStep).toBe(false);
    await move('left', ['Route23', 6, 139]);
    await move('right', ['Route23', 7, 139]);
    await move('down', ['Route22Gate', 4, 1]);
  });

  it('checks all seven rows, prints each badge name, pushes once, and preserves Surf', async () => {
    for (let badge = 1; badge <= 8; badge++) clearFlag(`BADGE_${badge}`);
    for (const row of badgeRows) clearFlag(row.event);
    for (const row of badgeRows) {
      for (let badge = 1; badge <= 8; badge++) clearFlag(`BADGE_${badge}`);
      for (const check of badgeRows) clearFlag(check.event);
      await enterRoute23Row(row.stepX, row.y, 'surf' in row && row.surf);
      const spy = textSpy(); await step('down', ['Route23', row.stepX, row.y]);
      const measured = { close: -1, start: -1, end: -1, idle: -1 };
      let wasActive = host.textBox.active;
      const observe = () => {
        if (wasActive && !host.textBox.active && measured.close < 0) measured.close = frameNow();
        if (measured.close >= 0) {
          const offset = frameNow() - measured.close;
          if (measured.start < 0 && host.player.stepWasSimulated && host.player.direction === 'down') measured.start = offset;
          if (measured.end < 0 && host.player.mapStepY === row.y + 1 && !host.player.isMoving) measured.end = offset;
          if (measured.idle < 0 && getMapScript('Route23') === 0) measured.idle = offset;
        }
        wasActive = host.textBox.active;
      };
      expect(await finishText(12000, observe)).toBe(5);
      expect(spy.events.map(event => event.split(':').slice(0, 2).join(':')))
        .toEqual([`text:Route23YouDontHaveTheBadgeYetText`, 'sound:denied']);
      expect(spy.events[0]).toContain(row.name);
      expect([getMapScript('Route23'), hasFlag(row.event), at(), measured.start, measured.end, measured.idle])
        .toEqual([0, false, ['Route23', row.stepX, row.y + 1], 2, 16, 19]); // the gate's push without its Delay3
      if ('surf' in row && row.surf) expect([host.player.surfPlayerState, host.player.spriteSheet === host.player.walkingSpriteSheet]).toEqual([1, false]);
      assertFree(); spy.restore();

      setFlag(row.badge);
      await enterRoute23Row(row.stepX, row.y, 'surf' in row && row.surf);
      const passed = textSpy(); await step('down', ['Route23', row.stepX, row.y]);
      let closed = false, scenePasses = 0, wasOpen = host.textBox.active;
      expect(await finishText(12000, () => {
        if (wasOpen && !host.textBox.active) closed = true;
        if (closed && getActiveScript()) scenePasses++;
        wasOpen = host.textBox.active;
      })).toBe(4);
      expect(passed.events.map(event => event.split(':').slice(0, 2).join(':')))
        .toEqual(['text:Route23OhThatIsTheBadgeText', 'sound:get_item1']);
      expect(passed.events[0]).toContain(row.name);
      // Route23ResetToDefaultScript is a byte write, not a scene: control is back as soon as the box is gone.
      for (let frame = 0; frame < 4; frame++) { tick(); if (getActiveScript()) scenePasses++; }
      expect([closed, scenePasses, getMapScript('Route23'), hasFlag(row.event), at()])
        .toEqual([true, 0, 0, true, ['Route23', row.stepX, row.y]]);
      assertFree(); passed.restore();
      setWalkBikeSurfState(0); host.player.surfPlayerState = 0; host.player.syncBikeSprite();
    }
    await world('Route23', 14, 36, [mon()]); place(14, 36, 'up');
    const silent = textSpy(); await step('up', ['Route23', 14, 35]);
    expect(silent.events).toEqual([]); expect(getMapScript('Route23')).toBe(0); assertFree(); silent.restore();
  });

  it('talks to all seven guards, sets pass events, suppresses row checks, and answers again on talk', async () => {
    for (let badge = 1; badge <= 8; badge++) clearFlag(`BADGE_${badge}`);
    for (const row of badgeRows) clearFlag(row.event);
    for (const row of badgeRows) {
      for (let badge = 1; badge <= 8; badge++) clearFlag(`BADGE_${badge}`);
      for (const check of badgeRows) clearFlag(check.event);
      const surfing = 'surf' in row && row.surf;
      if (surfing) {
        setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); audio.playDefaultMusic('surfing');
      }
      await world('Route23', row.x, row.y + 1, [mon()]); place(row.x, row.y + 1, 'up');
      const refused = textSpy(); await pressAUntilActive();
      expect(await finishText(), `${row.name} refused talk`).toBe(5);
      expect([at(), hasFlag(row.event), getMapScript('Route23')]).toEqual([['Route23', row.x, row.y + 2], false, 0]);
      expect(refused.events[0]).toContain(row.name); assertFree(); refused.restore();

      setFlag(row.badge);
      await world('Route23', row.x, row.y + 1, [mon()]); place(row.x, row.y + 1, 'up');
      const passed = textSpy(); await pressAUntilActive();
      expect(await finishText()).toBe(4);
      expect([hasFlag(row.event), at(), getMapScript('Route23')]).toEqual([true, ['Route23', row.x, row.y + 1], 2]);
      expect(passed.events[0]).toContain(row.name); assertFree(); passed.restore();
      await settleRoute23Reset();
      clearFlag(row.badge); // A passed event keeps the automatic check quiet even if its badge is gone later.
      await world('Route23', row.stepX, row.y - 1, [mon()]);
      const quiet = textSpy(); await step('down');
      expect(quiet.events).toEqual([]); expect(getMapScript('Route23')).toBe(0); assertFree(); quiet.restore();
      setFlag(row.badge);
      await world('Route23', row.x, row.y + 1, [mon()]); place(row.x, row.y + 1, 'up');
      const repeat = textSpy(); await pressAUntilActive(); expect(await finishText()).toBe(4);
      expect(repeat.events[0]).toContain(row.name); assertFree(); repeat.restore();
      await settleRoute23Reset();
      setWalkBikeSurfState(0); host.player.surfPlayerState = 0; host.player.syncBikeSprite();
    }
  });

  it('resets Victory Road on a Route 23 warp, CONTINUE, and battle return; not on a walk back from Indigo', async () => {
    await world('Route23', 7, 139, [mon()]); await resetFlagsDirty(); host.ow.doorExitStep = true;
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expectReset(); expect(host.ow.curMapLoaded2).toBe(false);

    await resetFlagsDirty(); await world('Route23', 14, 32, [mon()]);
    for (let frame = 0; frame < 4; frame++) tick(); expectReset();

    await resetFlagsDirty(); await world('Route23', 14, 32, [mon()]);
    for (let frame = 0; frame < 4; frame++) tick();
    installMemoryStorage(); host.writeSave();
    host.reset(); await world('PalletTown', 5, 6, []); host.state = 'main_menu';
    const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
    for (let frame = 0; frame < 2000 && !(host.state === 'overworld' && host.fade === 0); frame++) { tick(); await Promise.resolve(); }
    choice.mockRestore(); expect(at()[0]).toBe('Route23'); expectReset(); assertFree();

    await world('Route23', 14, 32, [mon()]); await resetFlagsDirty();
    host.startBattle(mon(19, 5)); await driveBattle('win');
    for (let frame = 0; frame < 200 && RESET_EVENTS.some(hasFlag); frame++) { tick(); await Promise.resolve(); }
    expect(at()[0]).toBe('Route23'); expectReset(); assertFree();

    host.playerParty.splice(0); await world('Route23', 14, 32, [weakMon()]);
    for (let frame = 0; frame < 8 && host.ow.curMapLoaded2; frame++) tick();
    expect(host.ow.curMapLoaded2).toBe(false);
    await resetFlagsDirty();
    host.startBattle(mon(19, 60)); await driveBattle('lose');
    for (let frame = 0; frame < 4; frame++) tick();
    expect(at()[0]).toBe('PalletTown'); expectReset(); assertFree();

    await world('Route23', 10, 0, [mon()]);
    await move('up', ['IndigoPlateau', 10, 17]);
    await resetFlagsDirty();
    await move('down', ['Route23', 10, 0]);
    expect(RESET_EVENTS.map(hasFlag)).toEqual([true, true, true, true]);
    expect([isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER), isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER)]).toEqual([false, true]);

    await world('IndigoPlateau', 9, 6, [mon()]); await resetFlagsDirty();
    for (let y = 7; y <= 17; y++) {
      await move('down', ['IndigoPlateau', 9, y]);
    }
    await move('down', ['Route23', 9, 0]);
    expectReset(); assertFree();
  });

  it('runs the row-56 check after a won wild battle and suppresses it on a loss blackout', async () => {
    const spy = textSpy(); debugSwitches.noEncounters = false; pinOverworldRandom(0);
    setFlag('BADGE_7'); await world('Route23', 8, 55, [mon()]); place(8, 55, 'down');
    await step('down', ['Route23', 8, 56]);
    for (let frame = 0; frame < 600 && host.state !== 'battle'; frame++) { tick(); await Promise.resolve(); }
    expect(host.state, `wild battle after row-56 step: ${JSON.stringify({ at: at(), state: host.state,
      grass: host.gameMap.isGrassTile(host.player.tileX, host.player.tileY), cooldown: host.ow.encounterCooldown,
      map: host.gameMap.mapData?.name, flags: [debugSwitches.noEncounters, host.player.isMoving] })}`).toBe('battle');
    await driveBattle('win');
    for (let frame = 0; frame < 200 && !spy.events.some(event => event.includes('Route23OhThatIsTheBadgeText')); frame++) {
      tick(); await Promise.resolve();
    }
    expect(spy.events.some(event => event.includes('Route23OhThatIsTheBadgeText')),
      JSON.stringify({ at: at(), state: host.state, boundary: host.player.mapScriptBoundary,
        loaded2: host.ow.curMapLoaded2, mapScript: getMapScript('Route23'), script: getActiveScript()?.commands[getActiveScript()?.index ?? -1],
        text: textOf(), events: spy.events })).toBe(true);
    if (host.textBox.active || getActiveScript()) await finishText();
    expect(hasFlag('EVENT_PASSED_VOLCANOBADGE_CHECK')).toBe(true); assertFree();
    spy.restore();

    const weak = weakMon(); clearFlag('EVENT_PASSED_VOLCANOBADGE_CHECK'); debugSwitches.noEncounters = false; pinOverworldRandom(0);
    host.playerParty.splice(0); await world('Route23', 8, 55, [weak]); place(8, 55, 'down');
    const lost = textSpy(); await step('down', ['Route23', 8, 56]);
    for (let frame = 0; frame < 600 && host.state !== 'battle'; frame++) { tick(); await Promise.resolve(); }
    expect(host.state, `wild battle before blackout: ${JSON.stringify({ at: at(), state: host.state,
      grass: host.gameMap.isGrassTile(host.player.tileX, host.player.tileY), cooldown: host.ow.encounterCooldown,
      map: host.gameMap.mapData?.name, flags: [debugSwitches.noEncounters, host.player.isMoving] })}`).toBe('battle');
    await driveBattle('lose');
    expect(at()[0]).toBe('PalletTown');
    expect(lost.events.filter(event => event.includes('Route23'))).toEqual([]);
    expect(hasFlag('EVENT_PASSED_VOLCANOBADGE_CHECK')).toBe(false);
    for (let frame = 0; frame < 4; frame++) tick(); assertFree();
    lost.restore();
  });

  it('walks the full eight-badge Route 23 path in 136 route steps and 30 A presses', async () => {
    for (let badge = 1; badge <= 8; badge++) setFlag(`BADGE_${badge}`);
    debugSwitches.noEncounters = true;
    await world('Route22Gate', 4, 3, [mon()]); place(4, 3, 'up');
    const routeSteps = { count: 0 }, presses = { count: 0 };
    const path: [Direction, number][] = [
      ['up', 3], ['up', 7], ['right', 7], ['up', 8], ['left', 5], ['up', 8], ['right', 1], ['up', 12],
      ['up', 20], ['left', 3], ['up', 12], ['right', 1], ['up', 6], ['right', 2], ['up', 9], ['right', 1],
      ['up', 1], ['right', 1], ['up', 8], ['left', 4], ['up', 2], ['left', 1], ['up', 14], ['left', 3],
    ];
    for (let i = 0; i < path.length; i++) {
      if (i === 8) {
        setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
        audio.playDefaultMusic('surfing');
      }
      const [direction, count] = path[i]!;
      for (let n = 0; n < count; n++) {
        const fromMap = host.gameMap.mapData?.name;
        await step(direction);
        if (host.gameMap.mapData?.name === 'Route23' && fromMap === 'Route23') routeSteps.count++;
        if (host.textBox.active || getActiveScript()) presses.count += await finishText();
      }
    }
    setWalkBikeSurfState(0);
    expect([routeSteps.count, presses.count, at(), getWalkBikeSurfState()]).toEqual([136, 30, ['Route23', 4, 32], 0]);
    expect(host.player.spriteSheet === host.player.walkingSpriteSheet).toBe(true);
    // I1 checkpoint-04a: the door at (4,31) names VictoryRoad1F (warp 0, the floor's (8,17)); the walk enters Victory Road.
    await step('up', ['VictoryRoad1F', 8, 17]);
    expect(host.gameMap.mapData?.name).toBe('VictoryRoad1F');
    assertFree();
  });

  it('walks the northern 44-step connection, keeps the plateau song, and leaves the lobby door shut', async () => {
    restoreTownVisitedFlags(0); await world('Route23', 14, 32, [mon()]);
    const path: [Direction, number][] = [['right', 4], ['up', 12], ['left', 4], ['up', 10], ['left', 1], ['up', 4], ['left', 3], ['up', 6]];
    let steps = 0;
    for (const [direction, count] of path) for (let i = 0; i < count; i++) { await step(direction); steps++; }
    expect([steps, at()]).toEqual([44, ['Route23', 10, 0]]);
    const song = audio.getBattleAudioEngines().banks.lastMusicSoundId;
    await move('up', ['IndigoPlateau', 10, 17]);
    expect([audio.getBattleAudioEngines().banks.lastMusicSoundId === song, getMapMusic('IndigoPlateau'),
      getActivePalette(), hasTownBeenVisited(9)]).toEqual([true, 'indigoplateau', 'INDIGO', true]);
    for (let i = 0; i < 12; i++) await step('up');
    expect(at()).toEqual(['IndigoPlateau', 10, 5]);
    await step('up', ['IndigoPlateau', 10, 5]); expect(host.gameMap.mapData?.name).toBe('IndigoPlateau');
    assertFree();
  });

  it('flies from Pallet Town to the Indigo Plateau FLY square facing down', async () => {
    restoreTownVisitedFlags(1 << 9);
    const flyer = createPokemon('PIDGEY', 10)!; flyer.moves = [{ id: 'FLY', pp: 15, maxPp: 15 }];
    await world('PalletTown', 5, 6, [createPokemon('PIKACHU', 5)!, flyer]);
    setFlag('BADGE_3'); setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
    setPartyAndBillsSavedMenuItem(1); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
    for (let frame = 0; frame < 23; frame++) tick(); tap('a');
    for (let frame = 0; frame < 24; frame++) tick(); tap('a');
    for (let frame = 0; frame < 5; frame++) tick(); tap('a');
    const flyTownMap = Reflect.get(host, 'flyTownMap') as object;
    for (let frame = 0; frame < 1000 && !Reflect.get(flyTownMap, 'input'); frame++) { tick(); await Promise.resolve(); }
    expect(Reflect.get(flyTownMap, 'selectedTownIndexes')).toContain(9);
    for (let frame = 0; frame < 60; frame++) tick();
    tick(['up']); for (let frame = 0; frame < 15; frame++) tick(); tick();
    for (let frame = 0; frame < 1000 && host.state === 'fly_map'; frame++) { tick(pressedA()); await Promise.resolve(); }
    await settle();
    expect([at(), host.player.direction, hasTownBeenVisited(9)]).toEqual([['IndigoPlateau', 9, 6], 'down', true]);
    assertFree();
  });

  it('reads the sign and collects all three hidden items at their facing squares', async () => {
    await world('Route23', 3, 34, [mon()]); place(3, 34, 'up');
    const sign = textSpy(); let signLine = '';
    await pressAUntilActive();
    expect(await finishText(12000, () => { if (host.textBox.active) signLine = textOf(); })).toBe(1);
    expect(signLine).toContain('VICTORY ROAD GATE');
    expect(textOf()).toBe(''); assertFree(); sign.restore();
    const items = [
      [10, 44, 'left', 'FULL_RESTORE', 'HIDDEN_ITEM_ROUTE_23_FULL_RESTORE'],
      [19, 69, 'down', 'ULTRA_BALL', 'HIDDEN_ITEM_ROUTE_23_ULTRA_BALL'],
      [8, 91, 'up', 'MAX_ETHER', 'HIDDEN_ITEM_ROUTE_23_MAX_ETHER'],
    ] as const;
    for (const [x, y, direction, item, flag] of items) {
      await world('Route23', x, y, [mon()]); place(x, y, direction);
      const itemSpy = textSpy(); await pressAUntilActive();
      await finishText();
      expect(hasFlag(flag)).toBe(true);
      expect(host.bag.getCount(item)).toBe(1);
      expect(itemSpy.events.some(event => event.includes('FoundHiddenItemText'))).toBe(true);
      assertFree(); itemSpy.restore();
    }
  });
});

function installMemoryStorage(): void {
  const storage = new Map<string, string>();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => { storage.set(key, value); },
    removeItem: key => { storage.delete(key); }, clear: () => storage.clear(),
    key: index => [...storage.keys()][index] ?? null, get length() { return storage.size; },
  } as Storage;
}

function weakMon() {
  const weak = mon(25, 2); weak.currentHp = 1;
  weak.moves = [{ id: 'TACKLE', pp: 35, maxPp: 35 }];
  return weak;
}

async function driveBattle(result: 'win' | 'lose'): Promise<void> {
  const pulse = (): GameButton[] => {
    if (frameNow() % 4) return [];
    const session = host.session;
    if (!session) return ['a'];
    if (result === 'win') {
      if (session.state.wBattleMonHP > 0 && session.state.wBattleMonHP < 150) session.state.wBattleMonHP = 190;
      if (session.state.wEnemyMonHP > 1) session.state.wEnemyMonHP = 1;
    } else {
      if (session.state.wBattleMonHP > 1) session.state.wBattleMonHP = 1;
      if (session.state.wEnemyMonHP < 200) session.state.wEnemyMonHP = 200;
    }
    if (result === 'win') {
      const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
      if (session.foreground === 'party') return ['b'];
      if (row(14).includes('FIGHT') && !session.video.textBox.active) {
        if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
        if (row(16).includes('▶')) return ['up'];
      }
      return ['a'];
    }
    if (session.foreground === 'party') return ['b'];
    return ['a'];
  };
  const limit = 42000;
  for (let frame = 0; frame < limit && host.state !== 'overworld'; frame++) {
    tick(pulse());
    if (frame % 8 === 0) await new Promise(resolveFrame => setTimeout(resolveFrame, 0));
    else await Promise.resolve();
  }
  expect(host.state, `battle ${result} completed`).toBe('overworld');
  if (host.textBox.active || getActiveScript()) await finishText(16000);
  await settle();
}
