vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import * as eventState from './events';
import { getTrainerClass } from './battle';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import { hasFlag, restoreFlags, setFlag } from './events';
import { getMapMusic } from './main';
import { BAG_ITEM_CAPACITY } from './items';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem } from './list_state';
import { getMapPalette } from './renderer/palettes';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { host, loadMainBattleRig, resetMainBattleRig, tick, frameNow, world, mon } from './test/main_battle_rig';
import { joyIgnore } from './input/joy_ignore';
import { halfSecondInputFramesRemaining } from './input/half_second_ignore';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import { SILPH_CO_DOORS, type SilphCoDoor } from './overworld/silph_co_doors';
import { hideObject, initializeToggleableObjectFlags, isObjectHidden, toggleableObjectIndex } from './overworld/toggleable_objects';
import type { Direction } from './core';

type Button = 'a' | 'b' | 'up' | 'down' | 'left' | 'right';
const pulseA = (): Button[] => frameNow() % 4 === 0 ? ['a'] : [];
const battlePulse = (win = true): Button[] => {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a' as const];
  // Battles roll real dice, and B can't leave the party menu a fainted lead opens: keep the lead up, and the enemy a hit from the end.
  const { state } = session;
  if (win && state.wBattleMonHP > 0 && state.wBattleMonHP < 150) state.wBattleMonHP = 190;
  if (win && state.wEnemyMonHP > 1) state.wEnemyMonHP = 1;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b' as const];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left' as const];
    if (row(16).includes('▶')) return ['up' as const];
  }
  return ['a' as const];
};
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const liveHost = host as typeof host & {
  textBox: { active: boolean; isWaitingForInput: boolean; saveScreen(): { buffer: string[] } };
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  defeatedTrainers: Set<string>;
};
const activeSilphSpies: Array<{ mockRestore(): void }> = [];
function keepSilphSpy<T extends { mockRestore(): void }>(spy: T): T { activeSilphSpies.push(spy); return spy; }
const shownText = () => liveHost.textBox.active
  ? liveHost.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ').toLowerCase() : '';
const printed = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.flatMap(call => {
  const source = call[0];
  return typeof source === 'string' ? [source] : source && typeof source === 'object' && 'program' in source
    && typeof source.program === 'string' ? [source.program] : [];
});

const delta: Record<Direction, readonly [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const opposite: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  host.startScript([]);
  tick();
  host.state = 'overworld';
  mockSilphAudio();
});
afterEach(() => {
  for (const spy of activeSilphSpies.splice(0)) spy.mockRestore();
  host.reset();
  vi.restoreAllMocks();
});

function mockSilphAudio(): void {
  keepSilphSpy(vi.spyOn(audio, 'playSFX')).mockResolvedValue();
  keepSilphSpy(vi.spyOn(audio, 'isSoundFinished')).mockReturnValue(true);
}

function resetSilphSpies(): void {
  for (const spy of activeSilphSpies.splice(0)) spy.mockRestore();
  mockSilphAudio();
}

function tap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}

function until(predicate: () => boolean, limit = 10000, press: () => Button[] = pulseA): void {
  for (let i = 0; i < limit && !predicate(); i++) { tick(press()); }
  if (!predicate()) throw new Error(`Silph main loop timed out: map=${host.mapName}, state=${host.state}, pos=${at().join(',')}, text=${shownText()}, `
    + `battle=${host.session?.foreground}/${JSON.stringify(host.session?.textLog.slice(-5))}, seen=${host.ow.seenByTrainer}, `
    + `engaged=${host.ow.engagedNpc?.data.id}, battleText=${host.session?.video.textBox.active}/${host.session?.video.textBox.isWaitingForInput}, `
    + `party=${JSON.stringify(host.playerParty.map(mon=>[mon.species.id,mon.level,mon.currentHp]))}, `
    + `battleMem=${JSON.stringify(host.session ? {playerNo:host.session.state.wPlayerMonNumber,playerHp:host.session.state.wBattleMonHP,enemyHp:host.session.state.wEnemyMonHP,partyLen:host.session.state.wPartyCount,first:host.session.state.wFirstMonsNotOutYet,menu:host.session.state.wCurrentMenuItem,battleResult:host.session.state.wBattleResult,pending:host.session.pendingFrame,done:host.session.done,channels:[5,6,7,8].map(channel=>[audio.channelSoundId(channel as 5|6|7|8),audio.isAudioChannelActive(channel)])} : null)}, `
    + `grid=${JSON.stringify(host.session ? Array.from({length:18},(_,y) => host.session!.screen.cells.slice(y*20,y*20+20)) : [])}`);
}

async function untilAsync(predicate: () => boolean, limit = 10000, press: () => Button[] = pulseA): Promise<void> {
  for (let i = 0; i < limit && !predicate(); i++) { tick(press()); await Promise.resolve(); }
  if (!predicate()) throw new Error(`Silph async main loop timed out: map=${host.mapName}, state=${host.state}, pos=${at().join(',')}`);
}

function waitForIdle(limit = 12000): void {
  for (let i = 0; i < 2; i++) tick(); // run the EnterMap callback on the first live overworld pass.
  const idle = () => host.state === 'overworld' && !getActiveScript() && !liveHost.textBox.active
    && !host.player.isMoving && !host.ow.doorExitStep && joyIgnore() === 'none'
    && halfSecondInputFramesRemaining() === 0;
  for (let frame = 0; frame < limit && !idle(); frame++) {
    if (liveHost.textBox.isWaitingForInput) tap('a');
    else tick();
  }
  if (!idle()) throw new Error(`Silph idle timed out: map=${host.mapName}, state=${host.state}, pos=${at().join(',')}, `
    + `script=${Boolean(getActiveScript())}, text=${liveHost.textBox.active}/${liveHost.textBox.isWaitingForInput}, `
    + `moving=${host.player.isMoving}, doorExit=${host.ow.doorExitStep}, ignore=${joyIgnore()}, shown=${shownText()}, `
    + `command=${JSON.stringify(getActiveScript()?.commands[getActiveScript()?.index ?? -1])}`);
}

function pressA(limit = 300, held?: Direction): number {
  for (let i = 0; i < limit; i++) {
    tick(held ? [held] : []); tick(held ? ['a', held] : ['a']);
    if (host.state !== 'overworld' || getActiveScript() || liveHost.textBox.active) return frameNow();
    tick(held ? [held] : []);
  }
  const facing = host.player.getFacingTile();
  throw new Error(`A was not accepted at ${at().join(',')}: facing=${host.player.direction}, tile=${facing.tx},${facing.ty}`
    + ` / ${host.gameMap.getTileAt(facing.tx, facing.ty + 1).toString(16)} block=${host.gameMap.getBlock(Math.floor(facing.tx / 4), Math.floor(facing.ty / 4)).toString(16)}`);
}

async function oneStep(direction: Direction): Promise<void> {
  const before = at().join(',');
  for (let i = 0; i < 90 && at().join(',') === before && host.state === 'overworld'; i++) {
    tick([direction]); await Promise.resolve();
  }
  for (let i = 0; i < 20000 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); i++) {
    tick(host.state === 'overworld' ? [] : pulseA()); await Promise.resolve();
  }
  if (host.state !== 'overworld') waitForIdle(20000);
}

function route(start: readonly [number, number], goal: readonly [number, number], avoidTrainerSight = true): Direction[] {
  const dirs: readonly { dx: number; dy: number; direction: Direction }[] = [
    { dx: 0, dy: -1, direction: 'up' }, { dx: 0, dy: 1, direction: 'down' },
    { dx: -1, dy: 0, direction: 'left' }, { dx: 1, dy: 0, direction: 'right' },
  ];
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = new Set<string>();
  const npcs = host.overworldDeps().npcs;
  for (const npc of npcs) if (!npc.hidden && !(npc.data.trainerClass && npc.data.defeated)) blocked.add(key(npc.data.x, npc.data.y));
  for (const door of SILPH_CO_DOORS) if (door.mapName === host.mapName) {
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++)
      blocked.add(key(door.x * 2 + dx, door.y * 2 + dy));
  }
  if (avoidTrainerSight) for (const npc of npcs) {
    const range = npc.data.defeated ? 0 : npc.data.sightRange ?? 0;
    const [dx, dy] = delta[npc.direction];
    for (let n = 1; n <= range; n++) blocked.add(key(npc.data.x - dx * n, npc.data.y - dy * n));
  }
  const queue: [number, number][] = [[...start]];
  const from = new Map<string, { previous: string; direction: Direction }>();
  const seen = new Set([key(...start)]);
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    if (x === goal[0] && y === goal[1]) break;
    for (const { dx, dy, direction } of dirs) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= host.gameMap.width * 2 || ny >= host.gameMap.height * 2
        || seen.has(next) || blocked.has(next) || host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      seen.add(next); from.set(next, { previous: key(x, y), direction }); queue.push([nx, ny]);
    }
  }
  const path: Direction[] = [];
  for (let cursor = key(...goal); cursor !== key(...start);) {
    const previous = from.get(cursor);
    if (!previous) throw new Error(`no Silph route ${start.join(',')} -> ${goal.join(',')} on ${host.mapName}; seen=${seen.size}`);
    path.unshift(previous.direction); cursor = previous.previous;
  }
  return path;
}

async function walkTo(x: number, y: number, avoidTrainerSight = true): Promise<void> {
  const path = route([host.player.mapStepX, host.player.mapStepY], [x, y], avoidTrainerSight);
  for (const direction of path) await oneStep(direction);
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([x, y]);
}

/** A beaten trainer is marked in main.ts's set and on the cached map data; the rig keeps both between tests. */
function unbeatTrainers(): void {
  liveHost.defeatedTrainers.clear();
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = false;
}

async function settleMap(): Promise<void> { tick(); tick(); waitForIdle(); }

function block(door: SilphCoDoor): number { return host.gameMap.getBlock(door.x, door.y); }
function flagSnapshot(): boolean[] { return SILPH_CO_DOORS.map(door => hasFlag(door.flag)); }
function doorAt(mapName: string, x: number, y: number): SilphCoDoor {
  const door = SILPH_CO_DOORS.find(row => row.mapName === mapName && row.x === x && row.y === y);
  if (!door) throw new Error(`missing Silph door ${mapName} ${x},${y}`);
  return door;
}

async function openDoor(door: SilphCoDoor, approach: SilphCoDoor['approaches'][number]): Promise<{
  print: { mock: { calls: unknown[][] } };
  sfx: { mock: { calls: unknown[][] } };
  redraws: ReturnType<typeof watchRedrawStarts>;
}> {
  if (door.mapName === 'SilphCo3F' && door.x === 4 && approach.x === 10) setFlag('EVENT_SILPH_CO_3_UNLOCKED_DOOR2');
  await world(door.mapName, approach.x, approach.y, []);
  await settleMap();
  host.bag.items = [];
  host.bag.add('CARD_KEY');
  host.player.direction = approach.direction;
  const redraws = watchRedrawStarts();
  const print = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
  const sfx = keepSilphSpy(vi.spyOn(audio, 'playSFX'));
  pressA(); waitForIdle();
  until(() => hasFlag(door.flag), 100, () => []);
  waitForIdle();
  return { print, sfx, redraws };
}

function expectedDoorRedraws(door: SilphCoDoor, approach: SilphCoDoor['approaches'][number]): number {
  if (door.flag === 'EVENT_SILPH_CO_2_UNLOCKED_DOOR2') return approach.y === 9 ? 2 : 1;
  if (door.flag === 'EVENT_SILPH_CO_3_UNLOCKED_DOOR1') return approach.x === 8 ? 2 : 1;
  if (door.flag === 'EVENT_SILPH_CO_3_UNLOCKED_DOOR2') return 2;
  if (door.flag === 'EVENT_SILPH_CO_4_UNLOCKED_DOOR1') return 2;
  if (door.flag === 'EVENT_SILPH_CO_4_UNLOCKED_DOOR2') return approach.y === 9 ? 2 : 1;
  if (door.flag === 'EVENT_SILPH_CO_5_UNLOCKED_DOOR2' || door.flag === 'EVENT_SILPH_CO_5_UNLOCKED_DOOR3') return 2;
  if (door.flag === 'EVENT_SILPH_CO_7_UNLOCKED_DOOR1' || door.flag === 'EVENT_SILPH_CO_7_UNLOCKED_DOOR2') return 2;
  if (door.flag === 'EVENT_SILPH_CO_9_UNLOCKED_DOOR1') return 4;
  if (door.flag === 'EVENT_SILPH_CO_9_UNLOCKED_DOOR2') return approach.y === 3 ? 1 : 2;
  if (door.flag === 'EVENT_SILPH_CO_9_UNLOCKED_DOOR3') return approach.y === 11 ? 3 : 4;
  if (door.flag === 'EVENT_SILPH_CO_9_UNLOCKED_DOOR4') return 2;
  return 1;
}

function watchRedrawStarts(): { starts: number[]; calls: number[] } {
  const starts: number[] = [];
  const calls: number[] = [];
  const original = MapBlockRedraw.prototype.tick;
  keepSilphSpy(vi.spyOn(MapBlockRedraw.prototype, 'tick')).mockImplementation(function (this: MapBlockRedraw) {
    if (this.framesElapsed === 0) starts.push(frameNow());
    calls.push(frameNow());
    return original.call(this);
  });
  return { starts, calls };
}

function storage(): Map<string, string> {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); }, removeItem: (key: string) => saved.delete(key) });
  return saved;
}

it('enters and exits from Saffron and walks the 1F–5F stairs and back with Pikachu following', async () => {
  hideObject(toggleableObjectIndex('SaffronCity', 14)!); // Giovanni's Rocket 8 blocks this mat in a new game.
  const sfx = keepSilphSpy(vi.spyOn(audio, 'playSFX'));
  await world('SaffronCity', 18, 22, [mon()]);
  expect([getMapMusic('SaffronCity'), getMapPalette('SaffronCity')]).toEqual(['cities1', 'SAFFRON']);
  for (let i = 0; i < 30; i++) tick();
  const songs = keepSilphSpy(vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent'));
  await oneStep('up');
  expect(at()).toEqual(['SilphCo1F', 10, 17]);
  expect([getMapMusic('SilphCo1F'), getMapPalette('SilphCo1F')]).toEqual(['silphco', 'SAFFRON']);
  for (let i = 0; i < 30 && !songs.mock.calls.length; i++) tick();
  expect(songs.mock.calls.map(([name]) => name)).toEqual(['silphco']);
  expect(sfx.mock.calls.map(([name]) => name)).toContain('go_inside');
  expect(host.pikachuFollower.visible).toBe(true);
  await oneStep('down');
  expect(at()).toEqual(['SaffronCity', 18, 22]);
  expect(sfx.mock.calls.map(([name]) => name)).toContain('go_outside');
  await world('SilphCo1F', 10, 16, [mon()]);
  const routeTrace: string[] = [];
  for (const [from, upStair, arrival] of [
    ['SilphCo1F', [26,1], 'SilphCo2F'], ['SilphCo2F', [26,1], 'SilphCo3F'],
    ['SilphCo3F', [24,1], 'SilphCo4F'], ['SilphCo4F', [26,1], 'SilphCo5F'],
  ] as const) {
    await walkTo(upStair[0], upStair[1]);
    await oneStep('up');
    expect(at()[0]).toBe(arrival);
    expect([getMapMusic(arrival), getMapPalette(arrival)], arrival).toEqual(['silphco', 'SAFFRON']);
    expect(host.ow.doorExitStep).toBe(false);
    routeTrace.push(`${from} -> ${arrival}`);
    expect(host.pikachuFollower.visible).toBe(true);
  }
  for (const [from, landing] of [
    ['SilphCo5F', 'SilphCo4F'], ['SilphCo4F', 'SilphCo3F'], ['SilphCo3F', 'SilphCo2F'], ['SilphCo2F', 'SilphCo1F'],
  ] as const) {
    const stair = from === 'SilphCo5F' || from === 'SilphCo3F' ? 26 : 24;
    await walkTo(stair, 1);
    await oneStep('up');
    expect(at()[0]).toBe(landing);
    routeTrace.push(`${from} -> ${landing}`);
    expect(host.pikachuFollower.visible).toBe(true);
  }
  expect(routeTrace).toEqual(['SilphCo1F -> SilphCo2F', 'SilphCo2F -> SilphCo3F', 'SilphCo3F -> SilphCo4F',
    'SilphCo4F -> SilphCo5F', 'SilphCo5F -> SilphCo4F', 'SilphCo4F -> SilphCo3F',
    'SilphCo3F -> SilphCo2F', 'SilphCo2F -> SilphCo1F']);
});

it('walks the 1F stairs and 5F/9F pad to the CARD KEY, fighting the one trainer on the route', async () => {
  const trace: string[] = [];
  await world('SilphCo5F', 24, 3, []); unbeatTrainers();
  await world('SilphCo1F', 10, 16, [mon(25, 100)]);
  await walkTo(26, 1); await oneStep('up');
  expect(at()[0]).toBe('SilphCo2F'); trace.push(`SilphCo1F stairs -> ${at().join(',')}`);
  await walkTo(26, 1); await oneStep('up');
  expect(at()[0]).toBe('SilphCo3F'); trace.push(`SilphCo2F stairs -> ${at().join(',')}`);
  await walkTo(3, 2, false); await oneStep('down');
  expect(at()).toEqual(['SilphCo5F', 11, 5]); trace.push('SilphCo3F pad -> SilphCo5F (11,5)');
  waitForIdle();
  await walkTo(9, 14, false); await oneStep('down');
  expect(at()).toEqual(['SilphCo9F', 17, 15]); trace.push('SilphCo5F (9,15) pad -> SilphCo9F (17,15)');
  waitForIdle(); // two frames after the landing the floor's callback redraws its closed doors, and no step is read until it ends.
  await oneStep('up');
  expect(at()).toEqual(['SilphCo9F', 17, 14]);
  await oneStep('down');
  expect(at()).toEqual(['SilphCo5F', 9, 15]); trace.push('SilphCo9F (17,15) pad -> SilphCo5F (9,15)');
  waitForIdle();
  await oneStep('down');
  expect(at()).toEqual(['SilphCo5F', 9, 16]);
  until(() => host.state === 'battle', 5000);
  until(() => host.state !== 'battle', 30000, battlePulse); waitForIdle();
  const rocket = host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket1')!;
  expect(rocket.data.defeated).toBe(true);
  trace.push('SilphCo5F Rocket 1 defeated at (9,16)');
  const walk = route([host.player.mapStepX,host.player.mapStepY],[20,16],false);
  const steps: string[] = [];
  for (const direction of walk) {
    const before = `${host.mapName}:${host.player.mapStepX},${host.player.mapStepY}`;
    for (let retry = 0; retry < 4 && before === `${host.mapName}:${host.player.mapStepX},${host.player.mapStepY}`; retry++)
      await oneStep(direction);
    steps.push(`${direction}:${at().join(':')}`);
    expect(`${host.mapName}:${host.player.mapStepX},${host.player.mapStepY}`, `5F steps ${steps.join(' -> ')}`).not.toBe(before);
  }
  expect([host.player.mapStepX, host.player.mapStepY], `5F steps ${steps.join(' -> ')}`).toEqual([20,16]);
  host.player.direction = 'right';
  const print = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
  pressA(); waitForIdle();
  expect(printed(print)).toContain('FoundItemText');
  expect(host.bag.getCount('CARD_KEY')).toBe(1);
  expect(isObjectHidden('SilphCo5F', 8)).toBe(true);
  trace.push('SilphCo5F (20,16) -> CARD KEY');
  expect(trace).toEqual(['SilphCo1F stairs -> SilphCo2F,24,1', 'SilphCo2F stairs -> SilphCo3F,26,1',
    'SilphCo3F pad -> SilphCo5F (11,5)', 'SilphCo5F (9,15) pad -> SilphCo9F (17,15)',
    'SilphCo9F (17,15) pad -> SilphCo5F (9,15)', 'SilphCo5F Rocket 1 defeated at (9,16)', 'SilphCo5F (20,16) -> CARD KEY']);
});

it('fails all nineteen CARD KEY doors without a key, with closed blocks, no flag or sound, and blocked steps', async () => {
  const firstLetters: number[] = [];
  for (const door of SILPH_CO_DOORS) {
    restoreFlags([]); host.gameMap.clearReplacedBlocks();
    const approach = door.approaches[0]!;
    if (door.mapName === 'SilphCo3F' && door.x === 4 && approach.x === 10) setFlag('EVENT_SILPH_CO_3_UNLOCKED_DOOR2');
    await world(door.mapName, approach.x, approach.y, []); await settleMap();
    const before = flagSnapshot();
    const print = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
    const sfx = keepSilphSpy(vi.spyOn(audio, 'playSFX'));
    host.player.direction = approach.direction;
    const aFrame = pressA();
    for (let i = 0; i < 60 && !/[a-z]/.test(shownText()); i++) tick();
    firstLetters.push(frameNow() - aFrame);
    waitForIdle();
    expect(printed(print), `${door.mapName} ${door.x},${door.y}`).toContain('CardKeyFailText');
    expect(block(door)).toBe(door.closedBlock);
    expect(hasFlag(door.flag)).toBe(false);
    expect(flagSnapshot().filter((flag, i) => flag !== before[i])).toEqual([]);
    expect(sfx.mock.calls).toEqual([]);
    await oneStep(approach.direction);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([approach.x, approach.y]);
    expect([host.ow.doorExitStep, getActiveScript(), joyIgnore()]).toEqual([false, null, 'none']);
    resetSilphSpies();
  }
  expect(firstLetters).toEqual(SILPH_CO_DOORS.map(() => 20)); // one box, drawn once: a second would hold the text back three frames
});

it('opens every door from every table square, then walks through and preserves the key', async () => {
  for (const door of SILPH_CO_DOORS) for (const approach of door.approaches) {
    restoreFlags([]);
    if (door.mapName === 'SilphCo3F' && door.x === 4 && approach.x === 10) setFlag('EVENT_SILPH_CO_3_UNLOCKED_DOOR2');
    const before = flagSnapshot();
    const { print, sfx, redraws } = await openDoor(door, approach);
    expect(printed(print).filter(program => program === 'CardKeySuccessText'), `${door.mapName} ${approach.x},${approach.y}`).toHaveLength(1);
    expect(sfx.mock.calls.map(call => String(call[0])).filter(name => name === 'get_item1')).toHaveLength(1);
    expect(sfx.mock.calls.map(call => String(call[0])).filter(name => name === 'go_inside')).toHaveLength(1);
    expect(redraws.starts, `${door.mapName} ${door.flag} from ${approach.x},${approach.y}`).toHaveLength(expectedDoorRedraws(door, approach));
    expect(redraws.calls).toHaveLength(expectedDoorRedraws(door, approach) * 14);
    expect(block(door)).toBe(door.openBlock ?? 0x0e);
    expect(hasFlag(door.flag), `${door.mapName} ${door.x},${door.y} from ${approach.x},${approach.y}`).toBe(true);
    expect(flagSnapshot().map((flag, index) => flag !== before[index]).filter(Boolean)).toHaveLength(1);
    expect(host.bag.getCount('CARD_KEY')).toBe(1);
    const [dx, dy] = delta[approach.direction];
    if (door.mapName === 'SilphCo11F') setFlag('EVENT_BEAT_SILPH_CO_GIOVANNI'); // (6,13) and (7,12) start his scene: main_silph_11f.test.ts
    await oneStep(approach.direction); await oneStep(approach.direction);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([approach.x + 2 * dx, approach.y + 2 * dy]);
    expect([getActiveScript(), host.ow.doorExitStep, joyIgnore()]).toEqual([null, false, 'none']);
    resetSilphSpies();
  }
});

it('matches the measured redraw cases and every arrival warp redraw count', async () => {
  const arrivals: readonly [string, readonly number[]][] = [
    ['SilphCo2F', [1,1,1,1,1,0,1]], ['SilphCo3F', [0,0,0,2,0,0,0,2,2,0]],
    ['SilphCo4F', [0,0,0,1,0,1,2]], ['SilphCo5F', [1,1,1,1,2,1,2]],
  ];
  for (const [mapName, expected] of arrivals) for (let warpId = 0; warpId < expected.length; warpId++) {
    const watch = watchRedrawStarts();
    await host.handleWarpLoad(mapName, warpId); await host.finishFade(); host.state = 'overworld';
    host.ow.encounterCooldown = 255; tick(); tick(); waitForIdle();
    expect(watch.starts.length, `${mapName} warp ${warpId + 1}`).toBe(expected[warpId]);
    expect(watch.calls.length, `${mapName} warp ${warpId + 1} visible frames`).toBe(expected[warpId]! * 14);
    resetSilphSpies();
  }

  for (const [mapName, x, y, redraws] of [
    ['SilphCo2F',4,5,1], ['SilphCo3F',18,8,2],
  ] as const) {
    const watch = watchRedrawStarts();
    await world(mapName, x, y, []); waitForIdle();
    expect(watch.starts.length, `${mapName} arrival`).toBe(redraws);
    expect(watch.calls.length).toBe(redraws * 14);
    resetSilphSpies();
  }

  const d1 = doorAt('SilphCo2F', 2, 2), d1Approach = d1.approaches[0]!;
  await world(d1.mapName, d1Approach.x, d1Approach.y, []); await settleMap(); host.bag.add('CARD_KEY');
  host.player.direction = d1Approach.direction;
  const open2 = watchRedrawStarts();
  const soundFrames: number[] = [];
  const door1FlagFrames: number[] = [];
  const originalSetFlag = eventState.setFlag;
  keepSilphSpy(vi.spyOn(eventState, 'setFlag')).mockImplementation(flag => {
    if (flag === d1.flag) door1FlagFrames.push(frameNow());
    originalSetFlag(flag);
  });
  keepSilphSpy(vi.spyOn(audio, 'playSFX')).mockImplementation((name: string) => {
    if (name === 'go_inside') soundFrames.push(frameNow());
    return Promise.resolve();
  });
  const print = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
  const aFrame = pressA(); waitForIdle();
  expect(printed(print)).toContain('CardKeySuccessText');
  expect(open2.starts).toHaveLength(1);
  expect(open2.calls).toHaveLength(14);
  expect(soundFrames).toHaveLength(1);
  expect(soundFrames[0]! - open2.starts[0]! + 1).toBe(14);
  expect(open2.starts[0]! - aFrame).toBe(84);
  until(() => hasFlag(d1.flag), 100, () => []);
  expect(hasFlag(d1.flag)).toBe(true);
  const nextStepReadyFrame = frameNow();
  const before = `${host.player.mapStepX},${host.player.mapStepY}`;
  let nextStepFrame: number | null = null;
  for (let i = 0; i < 40 && before === `${host.player.mapStepX},${host.player.mapStepY}`; i++) {
    tick(['down']);
    if (nextStepFrame === null && host.player.isMoving) nextStepFrame = frameNow();
  }
  expect(host.player.mapStepY).toBe(d1Approach.y + 1);
  expect(nextStepFrame).not.toBeNull();
  expect(door1FlagFrames).toEqual([open2.starts[0]! + 15]);
  expect(nextStepFrame! - nextStepReadyFrame).toBe(2);
  expect(nextStepFrame! - aFrame).toBe(101);
  resetSilphSpies();

  const d2 = doorAt('SilphCo3F', 8, 4), d2Approach = d2.approaches[0]!;
  await world(d2.mapName, d2Approach.x, d2Approach.y, []); await settleMap(); host.bag.add('CARD_KEY');
  host.player.direction = d2Approach.direction;
  const opening3 = watchRedrawStarts();
  const door2FlagFrames: number[] = [];
  const originalSetFlag3 = eventState.setFlag;
  keepSilphSpy(vi.spyOn(eventState, 'setFlag')).mockImplementation(flag => {
    if (flag === d2.flag) door2FlagFrames.push(frameNow());
    originalSetFlag3(flag);
  });
  const sound3 = keepSilphSpy(vi.spyOn(audio, 'playSFX'));
  const soundFrames3: number[] = [];
  sound3.mockImplementation((name: string) => {
    if (name === 'go_inside') soundFrames3.push(frameNow());
    return Promise.resolve();
  });
  const aFrame3 = pressA();
  until(() => opening3.starts.length >= 2, 2000,
    () => frameNow() % 4 === 0 && liveHost.textBox.isWaitingForInput ? ['a'] : []);
  waitForIdle();
  expect(opening3.starts).toHaveLength(2); // D2 opens, then the still-locked D1 closes.
  expect(opening3.calls).toHaveLength(28);
  expect(opening3.starts[1]! - opening3.starts[0]!).toBe(16);
  expect(soundFrames3).toHaveLength(1);
  let nextStep3Frame: number | null = null;
  for (let i = 0; i < 40 && !nextStep3Frame; i++) {
    tick(['left']);
    if (host.player.isMoving) nextStep3Frame = frameNow();
  }
  expect(opening3.starts[0]! - aFrame3).toBe(85);
  expect(soundFrames3[0]! - opening3.starts[0]! + 1).toBe(14);
  expect(door2FlagFrames).toEqual([opening3.starts[0]! + 15]);
  expect(nextStep3Frame).not.toBeNull();
  expect(nextStep3Frame! - aFrame3).toBe(118);
  resetSilphSpies();

  setFlag('EVENT_SILPH_CO_3_UNLOCKED_DOOR2');
  await world('SilphCo3F', 18, 8, [mon(25, 100)]); await settleMap();
  const battleWatch = watchRedrawStarts();
  unbeatTrainers();
  await oneStep('up'); // Walk into the Rocket's live sight line after D2 is already open.
  until(() => host.state === 'battle', 5000);
  until(() => host.state !== 'battle', 18000);
  until(() => battleWatch.starts.length >= 2 && !host.ow.curMapLoaded1, 5000, () => []);
  waitForIdle();
  expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')?.data.defeated).toBe(true);
  expect(battleWatch.starts).toHaveLength(2);
  expect(battleWatch.calls).toHaveLength(28);
  expect(battleWatch.starts[1]! - battleWatch.starts[0]!).toBe(16);
  resetSilphSpies();

});

it('redraws no door when START or a menu that reloads the map closes (ReloadMapData sets no map-loaded bit)', async () => {
  // Each square has a locked door in ReplaceTileBlock's range, so a rerun of the callback would show.
  for (const [mapName, x, y] of [['SilphCo2F',4,5], ['SilphCo3F',18,8], ['SilphCo4F',4,13], ['SilphCo5F',13,13]] as const) {
    const arrival = watchRedrawStarts();
    await world(mapName, x, y, []); await settleMap();
    expect(arrival.starts.length, `${mapName} arrival`).toBeGreaterThan(0);
    const doors = SILPH_CO_DOORS.filter(door => door.mapName === mapName);
    resetSilphSpies();

    const watch = watchRedrawStarts();
    const replaced = keepSilphSpy(vi.spyOn(host.gameMap, 'replaceBlock'));
    host.openStartMenu(); for (let i = 0; i < 23; i++) tick(); tap('b'); waitForIdle();
    expect(host.state).toBe('overworld');
    setBattleAndStartSavedMenuItem(3); host.openStartMenu();
    for (let i = 0; i < 23; i++) tick(); tap('a'); expect(host.state).toBe('trainer_card');
    for (let i = 0; i < 8; i++) await Promise.resolve();
    until(() => host.state === 'start_menu', 5000, () => frameNow() % 4 === 0 ? ['b'] : []);
    expect(host.ow.curMapLoaded1, mapName).toBe(false);
    until(() => host.state === 'overworld', 5000, () => frameNow() % 4 === 0 ? ['b'] : []); waitForIdle();
    expect([watch.starts.length, watch.calls.length, replaced.mock.calls.length], mapName).toEqual([0, 0, 0]);
    expect(doors.map(block), mapName).toEqual(doors.map(door => door.closedBlock));
    resetSilphSpies();
  }
});

it('clears the moving direction when A opens a Card Key door, preserving last-stop direction', async () => {
  const door = doorAt('SilphCo2F', 2, 2);
  const measure = async (clearDirection: boolean): Promise<number> => {
    restoreFlags([]);
    await world(door.mapName, 5, 5, []); await settleMap();
    host.bag.add('CARD_KEY');
    host.player.direction = 'left'; await oneStep('left');
    tick(); tick(); // record LEFT as the last stop before turning toward the gate.
    while (frameNow() % 4 !== 0) tick();
    expect(at()).toEqual(['SilphCo2F',4,5]);
    host.player.direction = 'up';
    for (let i=0;i<4;i++) tick(['up']); // turn, then hold against the closed door.
    if (!clearDirection) keepSilphSpy(vi.spyOn(host.player, 'clearMovingDirection')).mockImplementation(() => {});
    pressA(300, 'up');
    for (let i=0;i<10000 && (host.state !== 'overworld' || getActiveScript() || liveHost.textBox.active);i++) {
      tick(frameNow() % 4 === 0 && liveHost.textBox.isWaitingForInput ? ['a','up'] : ['up']);
    }
    if (host.state !== 'overworld' || getActiveScript() || liveHost.textBox.active)
      throw new Error(`Card Key text did not release controls: state=${host.state}, script=${Boolean(getActiveScript())}, text=${liveHost.textBox.active}/${liveHost.textBox.isWaitingForInput}`);
    tick(); tick(); // one idle OverworldLoop pass before the held direction returns.
    const released = frameNow();
    for (let i=0;i<20;i++) {
      tick(['up']);
      if (host.player.isMoving) return frameNow() - released;
    }
    throw new Error(`up did not start after Card Key interaction: pos=${at().join(',')}, door=${block(door).toString(16)}`);
  };
  const withClear = await measure(true);
  resetSilphSpies();
  const withoutClear = await measure(false);
  expect(withClear).toBe(withoutClear + 2);
});

it('keeps open 5F doors through battle, Trainer Card reload, floor return and CONTINUE', async () => {
  storage();
  const d1 = doorAt('SilphCo5F', 3, 2), d2 = doorAt('SilphCo5F', 3, 6), d3 = doorAt('SilphCo5F', 7, 5);
  await openDoor(d1, d1.approaches[0]!); resetSilphSpies();
  await openDoor(d2, d2.approaches[0]!); resetSilphSpies();
  expect([block(d1), block(d2), block(d3)]).toEqual([0x0e,0x0e,d3.closedBlock]);

  await world('SilphCo5F', 9, 15, [mon(25,100)]); await settleMap(); unbeatTrainers();
  host.ow.encounterCooldown = 255;
  await oneStep('down');
  until(() => liveHost.textBox.active || host.state === 'battle', 5000, () => []);
  until(() => host.state === 'battle', 5000); until(() => host.state !== 'battle', 30000, battlePulse);
  until(() => host.state === 'overworld' && !host.ow.curMapLoaded1 && host.ow.silphCoDoorsToClose.length === 0, 5000, () => []); waitForIdle();
  expect([block(d1), block(d2), block(d3)]).toEqual([0x0e,0x0e,d3.closedBlock]);

  await world('SilphCo5F', 13, 13, []); await settleMap();
  setBattleAndStartSavedMenuItem(3); host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tap('a'); expect(host.state).toBe('trainer_card');
  for (let i = 0; i < 8; i++) await Promise.resolve();
  until(() => host.state === 'start_menu', 5000, () => frameNow() % 4 === 0 ? ['b'] : []);
  until(() => host.state === 'overworld', 5000, () => frameNow() % 4 === 0 ? ['b'] : []); waitForIdle();
  expect([block(d1), block(d2), block(d3)]).toEqual([0x0e,0x0e,d3.closedBlock]);

  await world('SilphCo5F', 26, 1, []); await oneStep('up'); expect(at()[0]).toBe('SilphCo4F');
  await oneStep('up'); expect(at()[0]).toBe('SilphCo5F'); await settleMap();
  expect([block(d1), block(d2), block(d3)]).toEqual([0x0e,0x0e,d3.closedBlock]);

  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld'; waitForIdle();
  expect(at()[0]).toBe('SilphCo5F');
  expect([block(d1), block(d2), block(d3)]).toEqual([0x0e,0x0e,d3.closedBlock]);
  expect([getActiveScript(), host.ow.doorExitStep, joyIgnore()]).toEqual([null,false,'none']);
});

it('blacks out safely after losing to the 5F Rocket with one 1 HP Pokémon', async () => {
  keepSilphSpy(vi.spyOn(audio, 'isAudioFadingOut')).mockReturnValue(false);
  const weak = mon(25, 1); weak.currentHp = 1;
  await world('SilphCo5F', 9, 15, [weak]); await settleMap(); unbeatTrainers();
  host.ow.encounterCooldown = 255;
  await oneStep('down');
  until(() => liveHost.textBox.active || host.state === 'battle', 5000, () => []);
  await untilAsync(() => host.state === 'battle', 5000);
  await untilAsync(() => host.state === 'overworld' && (host.mapName === 'SaffronCity' || host.mapName === 'PalletTown'), 30000, () => battlePulse(false));
  expect(['SaffronCity','PalletTown']).toContain(host.mapName);
  expect([getActiveScript(), joyIgnore(), host.ow.doorExitStep]).toEqual([null,'none',false]);
  expect(liveHost.lastBlackoutWarp.destMap).toMatch(/SaffronCity|PalletTown/);
});

// The lines are text/SilphCo*.asm's own; the ones with a '#' are left out. `from` is the square stepped off onto `far`.
const trainers = [
  { map: 'SilphCo2F', id: 'scientist1', cls: 'SCIENTIST', party: 1, end: 'SilphCo2FScientist1EndBattleText', far: [5,15], beyond: [5,16], from: [5,16], step: 'up', stand: [5,11], facing: 'down',
    before: ["Help! I'm a SILPH", 'employee.'], win: 'was a ROCKET?', after: ['I work for both', 'SILPH and TEAM', 'ROCKET!'] },
  { map: 'SilphCo2F', id: 'scientist2', cls: 'SCIENTIST', party: 2, end: 'SilphCo2FScientist2EndBattleText', far: [20,13], beyond: [19,13], from: [20,14], step: 'up', stand: [23,13], facing: 'right',
    before: ["It's off limits", 'here! Go home!'], win: 'good.', after: ['Can you solve the', 'maze in here?'] },
  { map: 'SilphCo2F', id: 'rocket1', cls: 'ROCKET', party: 22, end: 'SilphCo2FRocket1EndBattleText', far: [16,8], beyond: [16,7], from: [16,7], step: 'down', stand: [16,12], facing: 'up',
    before: ['No kids are', 'allowed in here!'], win: 'Tough!', after: ['Diamond-shaped', 'tiles are', 'teleport blocks!'] },
  { map: 'SilphCo2F', id: 'rocket2', cls: 'ROCKET', party: 23, end: 'SilphCo2FRocket2EndBattleText', far: [24,4], beyond: [24,3], from: [24,3], step: 'down', stand: [25,7], facing: 'left',
    before: ['Hey kid! What are', 'you doing here?'], win: 'I goofed!', after: ['SILPH CO. will', 'be merged with', 'TEAM ROCKET!'] },
  { map: 'SilphCo3F', id: 'rocket', cls: 'ROCKET', party: 24, end: 'SilphCo3FRocketEndBattleText', far: [18,7], beyond: [17,7], from: [18,8], step: 'up', stand: [20,8], facing: 'up',
    before: ['Quit messing with', 'us, kid!'], win: 'up!', after: ['A hint? You can', 'open doors with a', 'CARD KEY!'] },
  { map: 'SilphCo3F', id: 'scientist', cls: 'SCIENTIST', party: 3, end: 'SilphCo3FScientistEndBattleText', far: [7,12], beyond: [7,13], from: [6,12], step: 'right', stand: [8,9], facing: 'left',
    before: ['I support TEAM', 'ROCKET more than', 'I support SILPH!'], win: 'really got me!', after: ['Humph...'] },
  { map: 'SilphCo4F', id: 'rocket1', cls: 'ROCKET', party: 25, end: 'SilphCo4FRocket1EndBattleText', far: [13,14], beyond: [14,14], from: [14,14], step: 'left', stand: [9,13], facing: 'down',
    before: ['TEAM ROCKET has', 'taken command of', 'SILPH CO.!'], win: 'Arrgh!', after: ['Fwahahaha!', 'My BOSS has been', 'after this place!'] },
  { map: 'SilphCo4F', id: 'scientist', cls: 'SCIENTIST', party: 4, end: 'SilphCo4FScientistEndBattleText', far: [11,6], beyond: [10,6], from: [10,6], step: 'right', stand: [14,7], facing: 'up',
    before: ['loyal soldiers!'], win: 'You weak', after: ['The doors are', 'electronically', 'locked! A CARD', 'KEY opens them!'] },
  { map: 'SilphCo4F', id: 'rocket2', cls: 'ROCKET', party: 26, end: 'SilphCo4FRocket2EndBattleText', far: [26,6], beyond: [26,5], from: [26,5], step: 'down', stand: [26,11], facing: 'up',
    before: ['Intruder spotted!'], win: 'are you?', after: ['I better tell the', 'BOSS on 11F!'] },
  { map: 'SilphCo5F', id: 'rocket1', cls: 'ROCKET', party: 27, end: 'SilphCo5FRocket1EndBattleText', far: [9,16], beyond: [10,16], from: [10,16], step: 'left', stand: [9,16], facing: 'left',
    before: ['I heard a kid was', 'wandering around.'], win: 'Boom!', after: ["It's not smart", 'to pick a fight', 'with TEAM ROCKET!'] },
  { map: 'SilphCo5F', id: 'scientist', cls: 'SCIENTIST', party: 5, end: 'SilphCo5FScientistEndBattleText', far: [10,3], beyond: [11,3], from: [10,4], step: 'up', stand: [8,4], facing: 'up',
    before: ['BALL technology', 'on this floor!'], win: 'Blast it!', after: ['We worked on the', 'BALL which would', 'catch anything!'] },
  { map: 'SilphCo5F', id: 'rocker', cls: 'JUGGLER', party: 0, end: 'SilphCo5FRockerEndBattleText', far: [18,6], beyond: [18,5], from: [18,5], step: 'down', stand: [18,11], facing: 'up',
    before: ['Whaaat? There', "shouldn't be any", 'children here!'], win: 'goodness!', after: ["You're only on 5F.", "It's a long way", 'to my BOSS!'] },
  { map: 'SilphCo5F', id: 'rocket2', cls: 'ROCKET', party: 28, end: 'SilphCo5FRocket2EndBattleText', far: [28,1], beyond: [28,0], from: [27,1], step: 'right', stand: [28,3], facing: 'down',
    before: ['Show TEAM ROCKET', 'a little respect!'], win: 'Cough...', after: ['Which reminds me.'] },
] as const;

it('engages all 13 trainers from the farthest sight square and no farther, with the right class and party, and shows their three texts', async () => {
  for (const trainer of trainers) {
    const name = `${trainer.map} ${trainer.id}`;
    host.playerParty.length = 0;
    await world(trainer.map, trainer.beyond[0], trainer.beyond[1], [mon(25,100)]); unbeatTrainers(); await settleMap();
    host.ow.encounterCooldown = 255;
    for (let i = 0; i < 60; i++) tick();
    expect([host.state, host.ow.engagedNpc, host.ow.seenByTrainer, liveHost.textBox.active], `${name} one past sight`)
      .toEqual(['overworld', null, false, false]);

    await world(trainer.map, trainer.from[0], trainer.from[1], []); await settleMap();
    host.ow.encounterCooldown = 255;
    const there = () => host.player.mapStepX === trainer.far[0] && host.player.mapStepY === trainer.far[1];
    for (let i = 0; i < 60 && !there(); i++) tick([trainer.step]);
    for (let i = 0; i < 60 && !host.ow.seenByTrainer; i++) tick();
    expect([at().slice(1), host.ow.seenByTrainer], name).toEqual([[...trainer.far], true]);
    const shown = new Set<string>();
    const read = (press: () => Button[]) => (): Button[] => {
      if (liveHost.textBox.active) shown.add(shownText());
      const cells = host.state === 'battle' ? host.session?.screen.cells : undefined;
      if (cells) shown.add(cells.slice(13 * 20, 17 * 20).join('').replace(/\s+/g, ' ').toLowerCase());
      return press();
    };
    const wasShown = (lines: readonly string[]): string[] => lines.filter(line => ![...shown].some(box => box.includes(line.toLowerCase())));
    until(() => host.state === 'battle', 7000, read(pulseA));
    expect(wasShown(trainer.before), `${name} before the battle`).toEqual([]);
    expect(host.ow.engagedNpc?.data.id).toBe(trainer.id);
    const session = host.session!;
    expect(session.state.wCurOpponent).toBe(getTrainerClass(trainer.cls)!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(trainer.party + 1);
    shown.clear();
    await untilAsync(() => host.state === 'overworld', 30000, read(battlePulse));
    waitForIdle(10000);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(wasShown([trainer.win]), `${name} beaten: ${[...shown].slice(-12).join(' | ')}`).toEqual([]);
    const defeated = host.overworldDeps().npcs.find(row => row.data.id === trainer.id)!;
    expect(defeated.data.defeated).toBe(true);
    expect(defeated.data.endBattleTextLabels?.win).toBe(trainer.end);

    await world(trainer.map, trainer.stand[0], trainer.stand[1], []); await settleMap();
    host.player.direction = trainer.facing;
    shown.clear();
    pressA();
    until(() => host.state === 'overworld' && !liveHost.textBox.active && !getActiveScript(), 3000, read(pulseA));
    expect(wasShown(trainer.after), `${name} afterwards`).toEqual([]);
    expect(host.state).toBe('overworld');
    resetSilphSpies();
  }
});

it('is spotted by 4F rocket1 one square later when the walk goes on: at four squares he has only just come on screen', async () => {
  // TrainerEngage skips a sprite whose picture index is still $ff (trainer_sight.asm), and the map script runs before UpdateSprites.
  await world('SilphCo4F', 14, 14, [mon(25,100)]); unbeatTrainers(); await settleMap();
  for (let i = 0; i < 60 && !host.ow.seenByTrainer; i++) tick(['left']);
  expect([at(), host.ow.engagedNpc?.data.id]).toEqual([['SilphCo4F', 12, 14], 'rocket1']);
});

it('collects six item balls, hides them across reload, finds ELIXER once, and leaves TM09 on a full bag', async () => {
  const items = [
    ['SilphCo3F','hyper_potion',8,6,'up','HYPER_POTION',4],
    ['SilphCo4F','full_heal',3,10,'up','FULL_HEAL',5],
    ['SilphCo4F','max_revive',4,8,'up','MAX_REVIVE',6],
    ['SilphCo4F','escape_rope',5,9,'up','ESCAPE_ROPE',7],
    ['SilphCo5F','tm_take_down',2,14,'up','TM09',6],
    ['SilphCo5F','protein',4,7,'up','PROTEIN',7],
  ] as const;
  for (const [mapName, id, x, y, facing, item, objectId] of items) {
    if (mapName === 'SilphCo3F') { setFlag('EVENT_SILPH_CO_3_UNLOCKED_DOOR1'); setFlag('EVENT_SILPH_CO_3_UNLOCKED_DOOR2'); }
    if (mapName === 'SilphCo4F') setFlag('EVENT_SILPH_CO_4_UNLOCKED_DOOR1');
    if (mapName === 'SilphCo5F' && item === 'PROTEIN') setFlag('EVENT_SILPH_CO_5_UNLOCKED_DOOR1');
    await world(mapName, x, y, []); await settleMap(); host.player.direction = facing;
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === id)).toBeDefined();
    const count = host.bag.getCount(item); const print = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
    pressA(); waitForIdle();
    expect(host.bag.getCount(item), item).toBe(count + 1);
    expect(isObjectHidden(mapName, objectId), item).toBe(true);
    expect(printed(print)).toContain('FoundItemText');
    await world(mapName, x, y, []); await settleMap();
    expect(isObjectHidden(mapName, objectId), `${item} after re-entry`).toBe(true);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === id)?.hidden ?? true, `${item} drawn after re-entry`).toBe(true);
    resetSilphSpies();
  }

  await world('SilphCo5F', 12, 4, []); host.player.direction = 'up';
  const hiddenPrint = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
  pressA(); waitForIdle();
  expect(host.bag.getCount('ELIXER')).toBe(1);
  expect(hasFlag('HIDDEN_ITEM_SILPH_CO_5F_ELIXER')).toBe(true);
  expect(printed(hiddenPrint)).toContain('FoundHiddenItemText');
  hiddenPrint.mockClear(); host.player.direction = 'up'; tap('a'); tap('a'); // once only
  expect([printed(hiddenPrint), host.bag.getCount('ELIXER'), host.state]).toEqual([[], 1, 'overworld']);
  resetSilphSpies();

  const tmDoor = doorAt('SilphCo5F', 3, 2); setFlag(tmDoor.flag);
  restoreFlags([]); initializeToggleableObjectFlags(); setFlag(tmDoor.flag);
  await world('SilphCo5F', 2, 14, []); await settleMap();
  host.bag.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, i) => ({ id: `ITEM_${i}`, count: 1 }));
  host.player.direction = 'up'; const fullPrint = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
  pressA(); waitForIdle();
  expect(host.bag.getCount('TM09')).toBe(0);
  expect(isObjectHidden('SilphCo5F', 6)).toBe(false);
  expect(printed(fullPrint)).toContain('NoMoreRoomForItemText');
});

it('gives TM36 with its flag set before the received text, repeats the explanation, and retries after a full bag', async () => {
  await world('SilphCo2F', 10, 2, []); await settleMap(); host.player.direction = 'up';
  const original = TextBox.prototype.print;
  const print = keepSilphSpy(vi.spyOn(TextBox.prototype, 'print'));
  const receivedFlags: boolean[] = [];
  const tm36FlagFrames: number[] = [];
  const originalSetFlag36 = eventState.setFlag;
  keepSilphSpy(vi.spyOn(eventState, 'setFlag')).mockImplementation(flag => {
    if (flag === 'GOT_TM36') tm36FlagFrames.push(frameNow());
    originalSetFlag36(flag);
  });
  print.mockImplementation(function (this: TextBox, source, options) {
    if ('program' in source && source.program === 'SilphCo2FSilphWorkerFText.ReceivedTM36Text') receivedFlags.push(hasFlag('GOT_TM36'));
    return original.call(this, source, options);
  });
  const sfx = keepSilphSpy(vi.spyOn(audio, 'playSFX'));
  const aFrame = pressA(); waitForIdle();
  expect(host.bag.getCount('TM36')).toBe(1);
  expect(receivedFlags).toEqual([true]);
  expect(tm36FlagFrames).toHaveLength(1);
  expect(tm36FlagFrames[0]! - aFrame).toBe(191);
  expect(sfx.mock.calls.map(([name]) => name)).toContain('get_item1');
  expect(printed(print)).toContain('SilphCo2FSilphWorkerFText.ReceivedTM36Text');

  print.mockClear(); host.player.direction = 'up'; pressA(); waitForIdle();
  expect(printed(print)).toEqual(['SilphCo2FSilphWorkerFText.TM36ExplanationText']);

  restoreFlags([]); host.bag.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, i) => ({ id: `ITEM_${i}`, count: 1 }));
  await world('SilphCo2F', 10, 2, []); await settleMap(); host.player.direction = 'up'; print.mockClear();
  pressA(); waitForIdle();
  expect(hasFlag('GOT_TM36')).toBe(false);
  expect(printed(print)).toContain('SilphCo2FSilphWorkerFText.TM36NoRoomText');
  host.bag.items.pop(); print.mockClear(); host.player.direction = 'up'; pressA(); waitForIdle();
  expect(hasFlag('GOT_TM36')).toBe(true);
  expect(host.bag.getCount('TM36')).toBe(1);
  expect(receivedFlags[receivedFlags.length - 1]).toBe(true);

  // AddItemToInventory_ looks for a stack to add to before it asks for a free slot (inventory.asm:7-77).
  restoreFlags([]);
  await world('SilphCo2F', 10, 2, []); await settleMap(); host.player.direction = 'up'; print.mockClear();
  host.bag.items = [...Array.from({ length: BAG_ITEM_CAPACITY - 1 }, (_, i) => ({ id: `ITEM_${i}`, count: 1 })), { id: 'TM36', count: 1 }];
  pressA(); waitForIdle();
  expect(printed(print)).toContain('SilphCo2FSilphWorkerFText.ReceivedTM36Text');
  expect([hasFlag('GOT_TM36'), host.bag.getCount('TM36'), host.bag.items.length]).toEqual([true, 2, BAG_ITEM_CAPACITY]);
});

it('prints all worker branches and clipboard reports through the live map text path without turning clipboards', async () => {
  const workers = [
    ['SilphCo3F',24,9,'up','SilphCo3FSilphWorkerMText.WhatShouldIDoText','SilphCo3FSilphWorkerMText.YouSavedUsText','EVENT_SILPH_CO_3_UNLOCKED_DOOR1'],
    ['SilphCo4F',6,1,'down','SilphCo4FSilphWorkerMText.ImHidingText','SilphCo4FSilphWorkerMText.TeamRocketIsGoneText','EVENT_SILPH_CO_4_UNLOCKED_DOOR1'],
    ['SilphCo5F',13,10,'up','SilphCo5FSilphWorkerMText.ThatsYouRightText','SilphCo5FSilphWorkerMText.YoureOurHeroText','EVENT_SILPH_CO_5_UNLOCKED_DOOR3'],
  ] as const;
  for (const [mapName,x,y,facing,before,after,doorFlag] of workers) {
    setFlag(doorFlag);
    for (const [giovanni,program] of [[false,before],[true,after]] as const) {
      if (giovanni) setFlag('EVENT_BEAT_SILPH_CO_GIOVANNI'); else restoreFlags([]);
      setFlag(doorFlag);
      await world(mapName,x,y,[]); await settleMap(); host.player.direction=facing;
      const print=keepSilphSpy(vi.spyOn(TextBox.prototype,'print')); pressA(); waitForIdle();
      expect(printed(print)).toContain(program);
      resetSilphSpies();
    }
  }
  const clipboards = [
    [22,11,'down','SilphCo5FPokemonReport1Text'], [26,10,'left','SilphCo5FPokemonReport2Text'],
    [24,5,'down','SilphCo5FPokemonReport3Text'],
  ] as const;
  for (const [x,y,facing,program] of clipboards) {
    await world('SilphCo5F',x,y,[]); await settleMap(); host.player.direction=facing;
    const npc=host.overworldDeps().npcs.find(row=>row.data.id===`pokemon_report${clipboards.findIndex(row=>row[3]===program)+1}`)!;
    const face=keepSilphSpy(vi.spyOn(npc,'faceDirection'));
    const shown=keepSilphSpy(vi.spyOn(TextBox.prototype,'show')); pressA(); waitForIdle();
    expect(shown.mock.calls.map(([text])=>text)).toContain(npc.data.dialogue);
    expect(npc.data.dialogue).toContain(program.includes('Report1') ? 'created PORYGON' : program.includes('Report2') ? 'Over 160' : 'only when traded');
    expect(face).not.toHaveBeenCalled();
    resetSilphSpies();
  }
});

it('shows the 1F receptionist on the first pass, talks over the counter and saves her appearance', async () => {
  const receptionist = toggleableObjectIndex('SilphCo1F',1)!;
  expect(isObjectHidden('SilphCo1F',1)).toBe(true);
  await world('SilphCo1F',4,4,[]); await settleMap();
  const before=keepSilphSpy(vi.spyOn(TextBox.prototype,'print')); host.player.direction='up'; tap('a');
  expect(printed(before)).not.toContain('SilphCo1FLinkReceptionistText');
  expect(isObjectHidden('SilphCo1F',1)).toBe(true); resetSilphSpies();

  setFlag('EVENT_BEAT_SILPH_CO_GIOVANNI');
  await world('SaffronCity',18,22,[]); hideObject(toggleableObjectIndex('SaffronCity',14)!);
  await oneStep('up');
  expect(at()[0]).toBe('SilphCo1F');
  expect(hasFlag('EVENT_SILPH_CO_RECEPTIONIST_AT_DESK')).toBe(true);
  expect(isObjectHidden('SilphCo1F',1)).toBe(false);
  const arrivingReceptionist = host.overworldDeps().npcs.find(npc=>npc.data.id==='link_receptionist')!;
  expect(arrivingReceptionist.hidden).toBe(false);
  await world('SilphCo1F',4,4,[]); await settleMap();
  host.player.direction='up'; const shown=keepSilphSpy(vi.spyOn(TextBox.prototype,'show')); pressA(); waitForIdle();
  expect(shown.mock.calls.map(([text])=>text)).toContain(host.overworldDeps().npcs.find(npc=>npc.data.id==='link_receptionist')?.data.dialogue);

  restoreFlags([]); initializeToggleableObjectFlags(); await world('SilphCo1F',4,4,[]); await settleMap();
  expect(isObjectHidden('SilphCo1F',1)).toBe(true);
  setFlag('EVENT_BEAT_SILPH_CO_GIOVANNI');
  // ShowObject ends in UpdateSprites, so she is there on the very pass that sets her flag, even when that pass turns the player.
  until(() => hasFlag('EVENT_SILPH_CO_RECEPTIONIST_AT_DESK'), 100, () => ['left']);
  expect([hasFlag('EVENT_SILPH_CO_RECEPTIONIST_AT_DESK'),isObjectHidden('SilphCo1F',1),
    host.overworldDeps().npcs.find(npc=>npc.data.id==='link_receptionist')?.hidden]).toEqual([true,false,false]);
  expect(host.overworldDeps().npcs.find(npc=>npc.data.id==='link_receptionist')!
    .collisionSprite(host.player.x,host.player.y,1).available).toBe(true);
  waitForIdle();
  storage(); host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state='overworld'; waitForIdle();
  expect([hasFlag('EVENT_SILPH_CO_RECEPTIONIST_AT_DESK'),isObjectHidden('SilphCo1F',1),
    host.overworldDeps().npcs.find(npc=>npc.data.id==='link_receptionist')?.hidden]).toEqual([true,false,false]);
  expect(receptionist).toBe(76);
});

it('walks onto and off 1F (16,10) from all four sides without a warp', async () => {
  const cases = [[15,10,'right'],[17,10,'left'],[16,9,'down'],[16,11,'up']] as const;
  for (const [x,y,direction] of cases) {
    await world('SilphCo1F',x,y,[]); await settleMap();
    await oneStep(direction);
    expect(at(), `${x},${y} -> ${direction}`).toEqual(['SilphCo1F',16,10]);
    expect([getActiveScript(),host.ow.doorExitStep,joyIgnore()]).toEqual([null,false,'none']);
    await oneStep(opposite[direction]);
    expect(at()[0]).toBe('SilphCo1F');
  }
});

it('arrives on the 11F stairs and pad with control, including after CONTINUE, then walks off both arrivals', async () => {
  const save = storage();
  const arrivals = [
    { from: 'SilphCo10F', x: 10, y: 1, direction: 'up' as const, expect: ['SilphCo11F', 9, 1] as const, exit: 'down' as const },
    { from: 'SilphCo7F', x: 4, y: 7, direction: 'right' as const, expect: ['SilphCo11F', 3, 2] as const, exit: 'right' as const },
  ];
  for (const arrival of arrivals) {
    await world(arrival.from, arrival.x, arrival.y, []); await settleMap(); await oneStep(arrival.direction); waitForIdle();
    expect(at()).toEqual(arrival.expect);
    expect([host.ow.doorExitStep,getActiveScript(),joyIgnore()]).toEqual([false,null,'none']);
    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state='overworld'; waitForIdle();
    expect(at()).toEqual(arrival.expect);
    expect([host.ow.doorExitStep,getActiveScript(),joyIgnore()]).toEqual([false,null,'none']);
    await oneStep(arrival.exit); waitForIdle();
    expect(at()[0]).toBe('SilphCo11F');
    expect([getActiveScript(),host.ow.doorExitStep,joyIgnore()]).toEqual([null,false,'none']);
  }
  expect(save.size).toBeGreaterThan(0);
});

it('uses all four pad pairs both ways without a door-exit step', async () => {
  const pairs=[
    ['SilphCo2F',3,4,'up','SilphCo3F',27,3,'SilphCo3F',27,2,'down','SilphCo2F',3,3],
    ['SilphCo3F',23,12,'up','SilphCo3F',27,15,'SilphCo3F',27,14,'down','SilphCo3F',23,11],
    ['SilphCo3F',3,4,'up','SilphCo5F',11,5,'SilphCo5F',11,6,'up','SilphCo3F',3,3],
    ['SilphCo3F',3,14,'down','SilphCo5F',3,15,'SilphCo5F',3,14,'down','SilphCo3F',3,15],
  ] as const;
  for (const [from,x,y,dir,to,tx,ty,back,bx,by,bdir,backTo,rx,ry] of pairs) {
    await world(from,x,y,[]); await settleMap(); await oneStep(dir);
    expect(at()).toEqual([to,tx,ty]);
    expect([host.ow.doorExitStep,getActiveScript(),joyIgnore()]).toEqual([false,null,'none']);
    await world(back,bx,by,[]); await settleMap(); await oneStep(bdir);
    expect(at()).toEqual([backTo,rx,ry]);
    expect([host.ow.doorExitStep,getActiveScript(),joyIgnore()]).toEqual([false,null,'none']);
  }
});

it('uses CARD KEY from the field bag only for Oak’s refusal and leaves the door shut', async () => {
  const door=doorAt('SilphCo2F',2,2);
  await world('SilphCo2F',4,3,[]); await settleMap(); host.bag.add('CARD_KEY');
  const print = keepSilphSpy(vi.spyOn(host.textBox, 'printStandalone'));
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0); host.openStartMenu();
  for(let i=0;i<23;i++) tick(); tap('a');
  for(let i=0;i<16;i++) tick(); tap('a');
  expect(host.state).toBe('item_menu');
  for(let i=0;i<3;i++) tick(); tap('a');
  expect(host.state).toBe('item_menu');
  expect(printed(print)).toContain('ItemUseNotTimeText');
  expect(block(door)).toBe(door.closedBlock);
  expect(host.bag.getCount('CARD_KEY')).toBe(1);
  expect([getActiveScript(),host.ow.doorExitStep,joyIgnore()]).toEqual([null,false,'none']);
  until(() => host.state === 'overworld', 2000, () => frameNow() % 4 === 0 ? ['b'] : []); waitForIdle();
  await oneStep('down');
  expect([at(), block(door), hasFlag(door.flag)]).toEqual([['SilphCo2F',4,3], door.closedBlock, false]);
  await oneStep('up');
  expect(at()).toEqual(['SilphCo2F',4,2]);
});
