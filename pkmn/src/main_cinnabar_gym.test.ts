import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import { readFileSync } from 'node:fs';
import {
  debugSwitches, frameNow, gameLoopFrame, host, loadMainBattleRig, mon, output, resetGameLoopClock, resetMainBattleRig, tick, world,
} from './test/main_battle_rig';
import type { Direction, GameButton } from './core';
import * as audio from './audio';
import { getBattleAudioEngines } from './audio';
import { musicIdentity } from './audio/sound_ids';
import { getTrainerClass } from './battle';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import { D } from './battle/battle_end_state';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from './events';
import { BAG_ITEM_CAPACITY, getAllItemIds } from './items';
import { joyIgnore } from './input/joy_ignore';
import { getActiveScript, initScript, updateScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { gymVars, resetCinnabarGymVars } from './story/cinnabar_gym';

// H2 checkpoint-04 (note 428 §22): Blaine's Gym through the real main.ts, holding keys like a player.
type Square = readonly [number, number];
type Answer = 'yes' | 'no' | 'b';
const live = host as typeof host & { lastBlackoutWarp: { destMap: string; destWarpId: number }; defeatedTrainers: Set<string> };

/** Where the player stands for machines 1 to 6, the menu item that is right there, and the gate's block and closed tile. */
const MACHINES: readonly { at: Square; right: Answer; wrong: Answer; gate: Square; closed: number }[] = [
  { at: [15, 8], right: 'yes', wrong: 'no', gate: [9, 3], closed: 0x54 },
  { at: [10, 2], right: 'no', wrong: 'yes', gate: [6, 3], closed: 0x54 },
  { at: [9, 8], right: 'no', wrong: 'yes', gate: [6, 6], closed: 0x54 },
  { at: [9, 14], right: 'no', wrong: 'yes', gate: [3, 8], closed: 0x5f },
  { at: [1, 14], right: 'yes', wrong: 'no', gate: [2, 6], closed: 0x54 },
  { at: [1, 8], right: 'no', wrong: 'yes', gate: [2, 3], closed: 0x54 },
];
/** Presses inside each text (note 428 §22.2); the closing press is not in these. */
const INTRO_PRESSES = [9, 1, 1, 1, 1, 1], QUESTION_PRESSES = [0, 1, 0, 2, 2, 0];
const HINT_PRESSES = [5, 0, 0, 0, 0, 0], BEFORE_PRESSES = [1, 1, 1, 0, 0, 1, 0], AFTER_PRESSES = [2, 1, 1, 1, 4, 1, 1];
/** Trainers 1 to 7. */
const TRAINERS: readonly { at: Square; cls: string; party: number }[] = [
  { at: [17, 2], cls: 'SUPER_NERD', party: 8 }, { at: [17, 8], cls: 'BURGLAR', party: 3 }, { at: [11, 4], cls: 'SUPER_NERD', party: 9 },
  { at: [11, 8], cls: 'BURGLAR', party: 4 }, { at: [11, 14], cls: 'SUPER_NERD', party: 10 }, { at: [3, 14], cls: 'BURGLAR', party: 5 },
  { at: [3, 8], cls: 'SUPER_NERD', party: 11 },
];
const FLAGS = ['BEAT_BLAINE', 'GOT_TM38', 'BADGE_7', 'EVENT_FOUND_ROCKET_HIDEOUT',
  ...[0, 1, 2, 3, 4, 5, 6].flatMap(n => [`EVENT_BEAT_CINNABAR_GYM_TRAINER_${n}`, `EVENT_CINNABAR_GYM_GATE${n}_UNLOCKED`])];
const gateOpen = (n: number) => hasFlag(`EVENT_CINNABAR_GYM_GATE${n}_UNLOCKED`);
const beaten = (n: number) => hasFlag(`EVENT_BEAT_CINNABAR_GYM_TRAINER_${n}`);
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const gateBlocks = () => MACHINES.map(({ gate: [x, y] }) => host.gameMap.getBlock(x, y));
const CLOSED = MACHINES.map(m => m.closed);
/** The six blocks with the gates in `open` (1 to 6) at $0e. */
const blocksWith = (...open: number[]) => CLOSED.map((closed, i) => open.includes(i + 1) ? 0x0e : closed);
const norm = (s: string) => s.replace(/<[^>]*>/g, '').replace(/[\s\f▼]+/g, '');
const commandType = () => { const script = getActiveScript(); return script ? script.commands[script.index]?.type : undefined; };
const npcOf = (id: string) => host.overworldDeps().npcs.find(npc => npc.data.id === id)!;
const npcAt = (id: string) => [npcOf(id).mapStepX, npcOf(id).mapStepY] as const;
/** A script whose battle was lost stays parked on its last command (the port's, for every scripted battle). */
const scriptRunning = () => getActiveScript() !== null && !(host.state === 'overworld' && commandType() === 'startBattle');
const idle = () => host.state === 'overworld' && !scriptRunning() && !host.textBox.active && !host.player.isMoving && !host.ow.doorExitStep;
const pikachuAt = () => [host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY] as const;

/** A party that can't lose: level 100 with a move that can't miss. */
function winner() {
  const fighter = mon(25, 100);
  fighter.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }];
  return fighter;
}
/** A party that can't win: one Pokémon with 1 HP. */
function loser() {
  const weak = mon(25, 5);
  weak.currentHp = 1;
  return weak;
}

type Seen = { programs: string[]; waits: { program: string; page: string }[]; sounds: string[] };
let seen: Seen;
let redraws: { frame: number; box: boolean; blocks: number[] }[];
let soundFrames: { name: string; frame: number }[];
let music: { track: string; box: boolean; presses: number }[];

function watch(): void {
  seen = { programs: [], waits: [], sounds: [] };
  redraws = []; soundFrames = []; music = [];
  const print = TextBox.prototype.print;
  vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['print']>) {
    const source: unknown = args[0];
    if (this === host.textBox && source && typeof source === 'object' && 'program' in source) seen.programs.push(String(source.program));
    return print.apply(this, args);
  });
  const sfx = audio.playSFX;
  vi.spyOn(audio, 'playSFX').mockImplementation(name => {
    if (name !== 'press_ab') { seen.sounds.push(name); soundFrames.push({ name, frame: frameNow() }); }
    return sfx(name);
  });
  const play = audio.playMusic;
  vi.spyOn(audio, 'playMusic').mockImplementation((track, ...rest) => {
    const program = seen.programs[seen.programs.length - 1];
    music.push({ track, box: host.textBox.active, presses: seen.waits.filter(w => w.program === program).length });
    return play(track, ...rest);
  });
  const redraw = MapBlockRedraw.prototype.tick;
  vi.spyOn(MapBlockRedraw.prototype, 'tick').mockImplementation(function (this: MapBlockRedraw) {
    if (this.framesElapsed === 0) redraws.push({ frame: frameNow(), box: host.textBox.active, blocks: gateBlocks() });
    return redraw.call(this);
  });
}
/** Forgets what was seen so far, without stacking a second set of spies. */
function forget(): void {
  seen.programs.length = 0; seen.waits.length = 0; seen.sounds.length = 0;
  redraws.length = 0; soundFrames.length = 0; music.length = 0;
}
const pressesIn = (program: string) => seen.waits.filter(w => w.program === program).length;
/** Each program once, in the order printed, with the presses it took. */
const script = () => seen.programs.map(program => [program, pressesIn(program)] as const);

type Stepper = (keys?: GameButton[]) => void;
/** One press on the 4-frame grid: held for one frame. */
function press(button: GameButton, step: Stepper = tick): void {
  while (frameNow() % 4 !== 0) step();
  step([button]);
}
/** The overworld reads its A press on the 2-frame pass: hold A across two frames. */
function pressTrigger(step: Stepper = tick): void {
  while (frameNow() % 4 !== 0) step();
  step(['a']); step(['a']); step(); step();
}
async function frame(step: Stepper = tick, keys: GameButton[] = []): Promise<void> {
  step(keys); await Promise.resolve();
}
/**
 * Plays whatever is running, pressing once at each wait and answering the quiz when YES/NO has stood for 20 ticks.
 * Ends at a battle, or when the overworld has been idle for 40 frames.
 */
async function converse(answer?: Answer, step: Stepper = tick, observe: () => void = () => {}): Promise<void> {
  let answered = false, quiet = 0;
  for (let i = 0; i < 8000; i++) {
    if (host.state === 'battle') return;
    if (!answered && commandType() === 'yesNoChoice') {
      expect(answer, 'a question needs an answer').toBeDefined();
      for (let f = 0; f < 20; f++) await frame(step);
      if (answer === 'no') { press('down', step); for (let f = 0; f < 4; f++) await frame(step); }
      press(answer === 'b' ? 'b' : 'a', step);
      answered = true; quiet = 0;
      continue;
    }
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      seen.waits.push({ program: seen.programs[seen.programs.length - 1]!,
        page: norm(host.textBox.saveScreen().buffer.join('')) });
      for (let f = 0; f < 4; f++) { await frame(step); observe(); }
      press('a', step);
      await frame(step); observe();
      quiet = 0;
      continue;
    }
    await frame(step); observe();
    quiet = idle() ? quiet + 1 : 0;
    if (quiet >= 40) return;
  }
  throw new Error(`no end: ${at().join(',')} ${host.state} ${commandType()}`);
}
/** Ticks until the overworld has been idle for 30 frames: the map's redraws come first. */
async function settle(): Promise<void> {
  let quiet = 0;
  for (let i = 0; i < 3000 && quiet < 30; i++) {
    await frame();
    quiet = idle() ? quiet + 1 : 0;
  }
  expect(quiet, `the overworld settles at ${at().join(",")} ${host.state} ${commandType()} ${host.textBox.active} ${host.player.isMoving} ${host.ow.doorExitStep}`).toBeGreaterThanOrEqual(30);
}
/** Wins the running battle. Returns what its own text box waited on. */
async function winBattle(): Promise<string[]> {
  const waits: string[] = [];
  let waiting = false;
  for (let i = 0; i < 20000 && host.state === 'battle'; i++) {
    const session = host.session!, box = session.video.textBox;
    const now = box.active && box.isWaitingForInput;
    if (now && !waiting) waits.push(norm(box.saveScreen().buffer.join('')));
    waiting = now;
    let keys: GameButton[] = [];
    if (frameNow() % 4 === 0) {
      const state = session.state;
      if (state.wBattleMonHP > 0 && state.wBattleMonHP < 150) state.wBattleMonHP = 190;
      if (state.wEnemyMonHP > 1) state.wEnemyMonHP = 1;
      const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
      if (session.foreground === 'party') keys = ['b'];
      else if (row(14).includes('FIGHT') && !box.active && (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶')) keys = ['left'];
      else if (row(14).includes('FIGHT') && !box.active && row(16).includes('▶')) keys = ['up'];
      else keys = ['a'];
    }
    await frame(tick, keys);
  }
  expect(host.state, 'the battle ends').not.toBe('battle');
  return waits;
}
/** Loses the running battle and lets the blackout finish. */
async function loseBattle(): Promise<void> {
  for (let i = 0; i < 40000 && (host.state === 'battle' || host.state === 'battle_transition'); i++)
    await frame(tick, frameNow() % 4 === 0 ? ['a'] : []);
  let quiet = 0;
  for (let i = 0; i < 6000 && quiet < 40; i++) {
    await frame(tick, host.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
    await new Promise(resolve => setTimeout(resolve, 0)); // the blackout waits for the music
    quiet = idle() ? quiet + 1 : 0;
  }
  expect(quiet, `the blackout ends: ${at().join(',')} ${host.state}`).toBeGreaterThanOrEqual(40);
}
/** The battle now running is against trainer `n` (1 to 7). */
function expectTrainerBattle(n: number): void {
  const trainer = TRAINERS[n - 1]!, session = host.session!;
  expect([host.state, session.state.wCurOpponent, session.state.mem[W_TRAINER_NO], session.state.mem[D.wGymLeaderNo]], `trainer ${n}`)
    .toEqual(['battle', getTrainerClass(trainer.cls)!.id + 200, trainer.party + 1, 0]);
}

/** Puts the party on a Gym square and lets the gates be drawn. */
async function enter(square: Square, party = [winner()]): Promise<void> {
  host.playerParty.splice(0);
  await world('CinnabarGym', square[0], square[1], party);
  await settle();
  forget();
}
/** A, facing `direction`, at the current square. */
function talk(direction: Direction, step: Stepper = tick): void {
  host.player.direction = direction;
  host.ow.justWarped = false;
  pressTrigger(step);
}
/** A walkable square beside a person, and the way to face them from it. */
function beside(square: Square): { from: Square; direction: Direction } {
  for (const [direction, dx, dy] of [['up', 0, 1], ['right', -1, 0], ['left', 1, 0], ['down', 0, -1]] as const) {
    const x = square[0] + dx, y = square[1] + dy;
    if (x < 20 && y < 18 && host.gameMap.isWalkable(2 * x, 2 * y)) return { from: [x, y], direction };
  }
  throw new Error(`nobody can stand beside ${square.join(',')}`);
}
async function talkToTrainer(n: number, party = [winner()]): Promise<void> {
  await enter([16, 14], party);
  const { from, direction } = beside(TRAINERS[n - 1]!.at);
  await enter(from, party);
  talk(direction);
}

/** One step or a warp: holds the key until the square changes, then lets the pass settle. */
async function move(direction: Direction): Promise<void> {
  const before = at().join('|');
  for (let i = 0; i < 120 && at().join('|') === before; i++) await frame(tick, [direction]);
  for (let i = 0; i < 600 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); i++) await frame();
  await frame(); await frame();
  expect(at().join('|'), `step ${direction} from ${before}`).not.toBe(before);
}
const DIRECTIONS = { U: 'up', D: 'down', L: 'left', R: 'right' } as const;
/** "U3 R2 L": that many steps each way (note 428 §3, "Ways through"). */
async function walk(path: string): Promise<void> {
  for (const part of path.split(' ')) {
    const direction = DIRECTIONS[part[0] as keyof typeof DIRECTIONS];
    for (let i = 0; i < Number(part.slice(1) || 1); i++) await move(direction);
  }
}
/** Turns on the spot: exactly one pass of the key, again if a redraw swallowed it. */
async function face(direction: Direction): Promise<void> {
  for (let tries = 0; tries < 30 && host.player.direction !== direction; tries++)
    for (const keys of [[direction], [direction], [], []]) await frame(tick, keys as GameButton[]);
  for (let i = 0; i < 8; i++) await frame();
  expect(host.player.direction).toBe(direction);
}
/** Whether a player could walk to `goal` now, around walls, gates and people. */
function reachable(goal: Square): boolean {
  const data = host.gameMap.mapData!;
  const blocked = new Set(host.overworldDeps().npcs.filter(npc => !npc.hidden).map(npc => `${npc.mapStepX},${npc.mapStepY}`));
  const queue: Square[] = [[host.player.mapStepX, host.player.mapStepY]];
  const done = new Set([queue[0]!.join(',')]);
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    if (x === goal[0] && y === goal[1]) return true;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= host.gameMap.width * 2 || ny >= host.gameMap.height * 2 || done.has(key) || blocked.has(key)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny) || landTilePairCollision(data.tileset,
        host.gameMap.getTileAt(2 * x, 2 * y + 1), host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      done.add(key); queue.push([nx, ny]);
    }
  }
  return false;
}

const saveData = new Map<string, string>();
function installMemoryStorage(): void {
  saveData.clear();
  globalThis.localStorage = {
    getItem: (key: string) => saveData.get(key) ?? null,
    setItem: (key: string, value: string) => { saveData.set(key, value); },
    removeItem: (key: string) => { saveData.delete(key); }, clear: () => saveData.clear(),
    key: (index: number) => [...saveData.keys()][index] ?? null, get length() { return saveData.size; },
  } as Storage;
}

function clean(): void {
  FLAGS.forEach(clearFlag);
  setMapScript('CinnabarGym', 0);
  resetCinnabarGymVars();
  live.defeatedTrainers.clear();
  host.bag.items = [];
}
beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); installMemoryStorage(); debugSwitches.noEncounters = true;
  clean(); watch();
});
/**
 * A test that ends inside a battle, or that fails, leaves its script behind, waits and all. initScript clears the waits,
 * and updateScript drops a script with no command before it asks for anything but the text box.
 */
function restart(): void {
  initScript([]);
  updateScript({ textBox: host.textBox } as unknown as Parameters<typeof updateScript>[0], false);
  host.reset();
}
afterEach(() => { debugSwitches.noEncounters = false; clean(); restart(); clean(); vi.restoreAllMocks(); });

describe('Cinnabar Gym through main', () => {
  it('walks from the door to Blaine on six right answers, each gate the only way on, then out with the badge and in again', async () => {
    await world('CinnabarIsland', 18, 4, [winner()]);
    host.bag.items = [{ id: 'SECRET_KEY', count: 1 }];
    host.player.direction = 'up';
    for (let i = 0; i < 90 && host.gameMap.mapData?.name !== 'CinnabarGym'; i++) await frame(tick, ['up']);
    await settle();
    expect(at()).toEqual(['CinnabarGym', 16, 17]);
    const legs = ['U3 R2 U5 L2 U L', 'R U R2 U6 L5 D L3', 'D3 R2 D2 L2 D L', 'D3 R3 D2 L2 D L', 'D2 L4 U L3 U L', 'R U R2 U4 L2 U L'];
    const stands: Square[] = [...MACHINES.map(m => m.at), [3, 4]];
    const open: number[] = [];
    for (let n = 1; n <= 6; n++) {
      await walk(legs[n - 1]!);
      expect(at().slice(1), `under machine ${n}`).toEqual(MACHINES[n - 1]!.at);
      await face('up');
      expect(gateBlocks(), `before answer ${n}`).toEqual(blocksWith(...open));
      expect(reachable(stands[n]!), `before answer ${n}`).toBe(false);
      pressTrigger();
      await converse(MACHINES[n - 1]!.right);
      open.push(n);
      expect(gateBlocks(), `after answer ${n}`).toEqual(blocksWith(...open));
      expect(reachable(stands[n]!), `after answer ${n}`).toBe(true);
    }
    await walk('R U R2 U3 L');
    await face('up');
    expect([at().slice(1), npcAt('blaine'), host.state]).toEqual([[3, 4], [3, 3], 'overworld']);
    expect([1, 2, 3, 4, 5, 6].map(beaten)).toEqual(Array(6).fill(false));

    pressTrigger();
    await converse();
    await winBattle();
    await converse();
    expect([hasFlag('BADGE_7'), host.bag.getCount('TM38'), at().slice(1)]).toEqual([true, 1, [3, 4]]);
    const back = { U: 'D', D: 'U', L: 'R', R: 'L' } as const;
    await walk([...legs, 'R U R2 U3 L'].join(' ').split(' ').reverse()
      .map(part => back[part[0] as keyof typeof back] + part.slice(1)).join(' '));
    await settle();
    expect([at(), host.player.direction]).toEqual([['CinnabarIsland', 18, 4], 'down']);
    await move('up'); // the door: up to its square, and in
    await settle();
    expect([at(), gateBlocks(), host.bag.getCount('SECRET_KEY')]).toEqual([['CinnabarGym', 16, 17], blocksWith(...open), 1]);
    expect([0, 1, 2, 3, 4, 5, 6].map(beaten)).toEqual(Array(7).fill(true));
  });

  it('answers each machine right: texts, presses, sounds, the gate, and a redraw inside the box and after it', async () => {
    for (let n = 1; n <= 6; n++) {
      clean();
      const machine = MACHINES[n - 1]!;
      const intro = n === 1 ? 'CinnabarGymQuizIntroText' : 'CinnabarGymQuizShortIntroText';
      const texts = [[intro, INTRO_PRESSES[n - 1]], [`CinnabarQuizQuestionsText${n}`, QUESTION_PRESSES[n - 1]],
        ['CinnabarGymQuizCorrectText', 2]];
      await enter(machine.at);
      expect(gateBlocks(), `machine ${n}`).toEqual(CLOSED);
      talk('up');
      await converse(machine.right);
      expect(script(), `machine ${n}`).toEqual(texts);
      // The answer is one press more: 12, 5, 4, 6, 6 and 4 in all.
      expect(seen.waits.length + 1, `machine ${n}`).toBe([12, 5, 4, 6, 6, 4][n - 1]);
      expect(seen.sounds, `machine ${n}`).toEqual(['get_item1', 'go_inside']);
      expect([1, 2, 3, 4, 5, 6].map(gateOpen), `machine ${n}`).toEqual([1, 2, 3, 4, 5, 6].map(gate => gate === n));
      expect([beaten(n), gymVars.opponent, gymVars.wrongAnswer, host.state]).toEqual([false, 0, false, 'overworld']);
      expect(redraws.map(r => [r.box, r.blocks]), `machine ${n}`).toEqual([[true, blocksWith(n)], [false, blocksWith(n)]]);
      // §22.4, measured there on machine 1: the second redraw starts 30 ticks after the first.
      expect(redraws[1]!.frame - redraws[0]!.frame, `machine ${n}`).toBe(30);

      forget();
      talk('up');
      await converse(machine.right);
      expect(seen.sounds, `machine ${n}, gate open`).toEqual(['get_item1']);
      expect(redraws.map(r => r.box), `machine ${n}, gate open`).toEqual([true, false]);
      expect(gateBlocks()).toEqual(blocksWith(n));
    }
    // B is NO, which is right at machine 2.
    clean();
    await enter(MACHINES[1]!.at);
    talk('up');
    await converse('b');
    expect([gateOpen(2), seen.sounds]).toEqual([true, ['get_item1', 'go_inside']]);
  });

  it.each([
    [1, 'no'], [1, 'b'], [2, 'yes'], [3, 'yes'], [4, 'yes'], [5, 'no'], [5, 'b'], [6, 'yes'],
  ] as const)('machine %i answered %s: its trainer walks up and fights, and the win opens the gate', async (n, answer) => {
    const machine = MACHINES[n - 1]!, id = `super_nerd${n + 1}`, third = n === 2;
    const home = TRAINERS[n]!.at;
    const end: Square = third ? [10, 3] : [home[0] - 1, home[1]];
    await enter(machine.at);
    expect(npcAt(id)).toEqual(home);
    const frames: { closed?: number; turned?: number; walk?: number; walked?: number; opened?: number } = {};
    let boxSeen = false;
    const path: string[] = [], looks = new Set<string>();
    talk('up');
    await converse(answer, tick, () => {
      if (host.textBox.active && seen.programs.includes('CinnabarGymQuizIncorrectText')) boxSeen = true;
      if (boxSeen && !host.textBox.active) frames.closed ??= frameNow();
      if (frames.closed !== undefined && host.player.direction === (third ? 'down' : 'right')) frames.turned ??= frameNow();
      if (npcOf(id).movement.movement2 === 'none') frames.walk ??= frameNow();
      if (frames.walk !== undefined && !getActiveScript()) frames.walked ??= frameNow();
      if (frames.walked !== undefined && host.textBox.active) frames.opened ??= frameNow();
      if (seen.programs.includes(`CinnabarGymSuperNerd${n + 1}.BattleText`) && host.textBox.active)
        looks.add(`${host.player.direction} ${npcOf(id).direction}`);
      const square = npcAt(id).join(',');
      if (path[path.length - 1] !== square) path.push(square);
    });
    const intro = n === 1 ? 'CinnabarGymQuizIntroText' : 'CinnabarGymQuizShortIntroText';
    expect(script()).toEqual([[intro, INTRO_PRESSES[n - 1]], [`CinnabarQuizQuestionsText${n}`, QUESTION_PRESSES[n - 1]],
      ['CinnabarGymQuizIncorrectText', 1], [`CinnabarGymSuperNerd${n + 1}.BattleText`, BEFORE_PRESSES[n]! + 1]]);
    expect(seen.sounds.filter(s => s === 'denied' || s === 'go_inside' || s === 'get_item1')).toEqual(['denied']);
    expect(path).toEqual(third ? [home.join(','), '10,4', '10,3'] : [home.join(','), end.join(',')]);
    // While his text is up the trainer has not been turned to the player: he still looks the way he walked.
    expect([...looks]).toEqual([third ? 'down up' : 'right left']);
    // §22.5: the player turns 2 ticks after the box closes; the walk is 41 ticks for one step, 75 for two, and the
    // text opens on the next pass.
    // A sprite that was resting when MoveSprite_ reached it is made ready one pass (2 ticks) later.
    expect(frames.turned! - frames.closed!).toBe(2);
    expect(third ? [73, 75] : [39, 41]).toContain(frames.walked! - frames.walk!);
    expect(frames.opened! - frames.walked!).toBeLessThanOrEqual(2);
    expectTrainerBattle(n + 1);

    forget();
    await winBattle();
    await settle();
    expect([beaten(n), gateOpen(n), gateBlocks(), getMapScript('CinnabarGym'), gymVars.opponent, joyIgnore()])
      .toEqual([true, true, blocksWith(n), 0, 0, 'none']);
    // §22.5: from the first redraw, 14 ticks of it, the second 44 ticks on, go_inside 58 on.
    expect(redraws.map(r => r.blocks)).toEqual([CLOSED, blocksWith(n)]);
    const sound = soundFrames.filter(s => s.name === 'go_inside');
    expect(sound).toHaveLength(1);
    expect([redraws[1]!.frame - redraws[0]!.frame, sound[0]!.frame - redraws[0]!.frame]).toEqual([44, 58]);
    expect(npcAt(id)).toEqual(end);

    // The wrong-answer bit is down again: another trainer whose gate is shut only gives his hint.
    const other = n === 1 ? 3 : 2;
    forget();
    await talkToTrainer(other);
    await converse();
    expect([seen.programs, host.state]).toEqual([[`CinnabarGymText_${other - 1}`], 'overworld']);
  });

  it.each([
    // Left of machine 1 is a wall, so Pikachu is never there.
    [1, 'right', [16, 8], 'left', [15, 9]], [1, 'below', [15, 9], 'up', [15, 9]],
    [2, 'below', [10, 3], 'up', [11, 2]], [2, 'right', [11, 2], 'left', [11, 2]], [2, 'left', [9, 2], 'right', [9, 2]],
  ] as const)('machine %i with Pikachu %s of the player: it steps aside only where the trainer would walk into it',
    async (n, _side, from, direction, after) => {
      await enter(from);
      await move(direction);
      await face('up');
      expect([at().slice(1), pikachuAt(), host.pikachuFollower.visible]).toEqual([MACHINES[n - 1]!.at, from, true]);
      forget();
      pressTrigger();
      await converse(MACHINES[n - 1]!.wrong);
      expect([host.state, pikachuAt()]).toEqual(['battle', after]);
    });

  it('sends the trainer for a wrong answer with a fainted Pikachu too, which gets no steps to make', async () => {
    await enter([16, 8]);
    await move('left');
    const fainted = loser();
    fainted.currentHp = 0;
    await enter(MACHINES[0]!.at, [fainted, mon(150, 100)]); // as after a battle: the map is entered again without it
    await face('up');
    // Out of sight, and last seen on the square to the right, where a healthy one would step aside.
    expect([host.pikachuFollower.visible, pikachuAt()]).toEqual([false, [16, 8]]);
    pressTrigger();
    await converse('no');
    expectTrainerBattle(2);
    expect([host.pikachuFollower.visible, pikachuAt(), npcAt('super_nerd2')]).toEqual([false, [16, 8], [16, 8]]);
  });

  it('sends the trainer for a wrong answer at an open gate, unless that trainer is beaten', async () => {
    setFlag('EVENT_CINNABAR_GYM_GATE1_UNLOCKED');
    await enter(MACHINES[0]!.at);
    expect(gateBlocks()).toEqual(blocksWith(1));
    talk('up');
    await converse('no');
    expect(script().map(([program]) => program).slice(-1)).toEqual(['CinnabarGymSuperNerd2.BattleText']);
    expectTrainerBattle(2);

    restart(); resetMainBattleRig(); debugSwitches.noEncounters = true; clean();
    setFlag('EVENT_BEAT_CINNABAR_GYM_TRAINER_1');
    await enter(MACHINES[0]!.at);
    talk('up');
    await converse('no');
    expect(script().map(([program]) => program))
      .toEqual(['CinnabarGymQuizIntroText', 'CinnabarQuizQuestionsText1', 'CinnabarGymQuizIncorrectText']);
    expect([host.state, npcAt('super_nerd2'), gateOpen(1), gymVars.opponent, host.player.direction])
      .toEqual(['overworld', [17, 8], false, 0, 'up']);
  });

  it.each([1, 2, 3, 4, 5, 6, 7])('trainer %i talked to: the hint while shut, the fight once open, then the last text', async n => {
    const name = `CinnabarGymSuperNerd${n}`;
    if (n > 1) {
      await talkToTrainer(n);
      await converse();
      expect(script()).toEqual([[`CinnabarGymText_${n - 1}`, HINT_PRESSES[n - 2]! + 1]]);
      expect([host.state, host.session, music.filter(m => m.track.startsWith('meet'))]).toEqual(['overworld', null, []]);
      // The quiz opens this trainer's gate; a right answer brings nobody.
      await enter(MACHINES[n - 2]!.at);
      talk('up');
      await converse(MACHINES[n - 2]!.right);
      expect(gateOpen(n - 1)).toBe(true);
    }
    await talkToTrainer(n);
    await converse();
    expect(script()).toEqual([[`${name}.BattleText`, BEFORE_PRESSES[n - 1]! + 1]]);
    // PlayTrainerMusic: once the text is printed, with the box up and before its closing press.
    expect(music.filter(m => m.track.startsWith('meet')))
      .toEqual([{ track: 'meetmaletrainer', box: true, presses: BEFORE_PRESSES[n - 1] }]);
    expectTrainerBattle(n);
    forget();
    const victory = vi.spyOn(getBattleAudioEngines().banks, 'playMusic');
    const endWaits = await winBattle();
    expect(victory.mock.calls).toEqual([[musicIdentity('defeatedtrainer')]]);
    await settle();
    // §22.5: a gate that is already open (and trainer 1, who has none) gets no wait and no sound: redraws 17 ticks apart.
    expect([seen.sounds.filter(s => s === 'go_inside'), redraws.length, redraws[1]!.frame - redraws[0]!.frame]).toEqual([[], 2, 17]);
    const data = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as { programs: Record<string, { op: string; text?: string; program?: string }[]> };
    const pages = (program: string): string[] => data.programs[program]!.flatMap(op =>
      op.op === 'far' ? pages(op.program!) : op.op === 'text' ? [norm(op.text!)] : []);
    expect(endWaits.filter(wait => pages(`${name}.EndBattleText`).some(page => wait.includes(page)))).toHaveLength(1);
    expect([beaten(n - 1), getMapScript('CinnabarGym'), host.state]).toEqual([true, 0, 'overworld']);
    // Trainer 1's win sets gate 0's event, which no gate reads.
    expect([gateBlocks(), gateOpen(0)]).toEqual([n === 1 ? CLOSED : blocksWith(n - 1), n === 1]);
    // SetEnemyTrainerToStayAndFaceAnyDirection: the beaten trainer looks about from now on.
    expect(npcOf(`super_nerd${n}`).movement.movement2).toBe('none');

    forget();
    const { direction } = beside(TRAINERS[n - 1]!.at);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual(beside(TRAINERS[n - 1]!.at).from);
    talk(direction);
    await converse();
    expect(script()).toEqual([[`${name}.AfterBattleText`, AFTER_PRESSES[n - 1]! + 1]]);
    expect([host.state, host.session]).toEqual(['overworld', null]);
  });

  it.each([
    ['trainer 1', [17, 3], 'up', undefined],
    ['trainer 2 at his open gate', [17, 9], 'up', undefined],
    ['the trainer after a wrong answer', [15, 8], 'up', 'no'],
    ['Blaine', [3, 4], 'up', undefined],
  ] as const)('loses to %s: an ordinary blackout that leaves no event and no script behind', async (_who, square, direction, answer) => {
    const errors = vi.spyOn(console, 'error');
    const before = square[1] === 9 ? ['EVENT_CINNABAR_GYM_GATE1_UNLOCKED'] : [];
    before.forEach(flag => setFlag(flag));
    await enter(square, [loser()]);
    talk(direction);
    await converse(answer);
    expect(host.state).toBe('battle');
    forget();
    await loseBattle();
    expect([host.gameMap.mapData?.name, getMapScript('CinnabarGym'), gymVars.opponent, gymVars.wrongAnswer, joyIgnore(), errors.mock.calls])
      .toEqual([live.lastBlackoutWarp.destMap, 0, 0, false, 'none', []]);
    expect(FLAGS.filter(hasFlag)).toEqual(before);
    expect(redraws).toEqual([]);

    // Back again: the machine asks as before, and nobody walks.
    await enter(MACHINES[0]!.at);
    for (let i = 0; i < 120; i++) await frame();
    expect([scriptRunning(), npcAt('super_nerd2'), host.textBox.active, joyIgnore()]).toEqual([false, [17, 8], false, 'none']);
    talk('up');
    await converse('yes');
    expect(seen.programs).toEqual(['CinnabarGymQuizIntroText', 'CinnabarQuizQuestionsText1', 'CinnabarGymQuizCorrectText']);
  });

  /** Talks to Blaine and wins. Returns what the battle's own text box waited on, and its songs. */
  async function beatBlaine(): Promise<{ waits: string[]; badgeNoise: boolean; victory: unknown[][] }> {
    await enter([3, 4]);
    talk('up');
    await converse();
    const session = host.session!;
    expect([host.state, session.state.wCurOpponent, session.state.mem[W_TRAINER_NO], session.state.mem[D.wGymLeaderNo]])
      .toEqual(['battle', getTrainerClass('BLAINE')!.id + 200, 1, 7]);
    // sound_get_key_item in a gym battle plays from the wrong bank: a noise on channel 8, not the item jingle.
    const engines = getBattleAudioEngines();
    const noise = JSON.stringify([{ cmd: 'noise_note', length: 15, volume: 10, fade: 2, param: 34 }, { cmd: 'sound_ret' }]);
    let badgeNoise = false;
    const channel = engines.sfx.observeChannel.bind(engines.sfx);
    const original = host.gameTick.bind(host);
    const spy = vi.spyOn(host, 'gameTick').mockImplementation(() => {
      original();
      const eight = channel(8);
      if (eight?.active && JSON.stringify(eight.commands) === noise) badgeNoise = true;
    });
    const song = vi.spyOn(engines.banks, 'playMusic');
    const waits = await winBattle();
    spy.mockRestore();
    return { waits, badgeNoise, victory: song.mock.calls };
  }

  it('beats Blaine: no meeting music, every text with its presses, TM38 and the VOLCANOBADGE, the gates left shut', async () => {
    await enter([3, 4]);
    talk('up');
    await converse();
    expect(script()).toEqual([['CinnabarGymBlaineText.PreBattleText', 6]]);
    expect(music.filter(m => m.track.startsWith('meet'))).toEqual([]);
    restart(); resetMainBattleRig(); debugSwitches.noEncounters = true; clean();

    const { waits, badgeNoise, victory } = await beatBlaine();
    expect(music.filter(m => m.track.startsWith('meet'))).toEqual([]);
    expect(victory).toEqual([[musicIdentity('defeatedgymleader')]]);
    expect(badgeNoise).toBe(true);
    expect(waits.filter(wait => /VOLCANOBADGE|BLAINE:Ihaveburnt/i.test(wait))).toHaveLength(2);
    forget();
    // CinnabarGymBlainePostBattleScript masks the D-pad until CinnabarGymResetScripts.
    const masks = new Set<string>();
    await converse(undefined, tick, () => { if (host.textBox.active) masks.add(joyIgnore()); });
    expect([...masks]).toEqual(['dpad']);
    await settle();
    expect(script()).toEqual([['CinnabarGymBlaineVolcanoBadgeInfoText', 5], ['CinnabarGymBlaineReceivedTM38Text', 5]]);
    expect(seen.sounds).toContain('get_item1');
    expect([hasFlag('BEAT_BLAINE'), hasFlag('GOT_TM38'), hasFlag('BADGE_7'), host.bag.getCount('TM38')]).toEqual([true, true, true, 1]);
    expect([0, 1, 2, 3, 4, 5, 6].map(beaten)).toEqual(Array(7).fill(true));
    expect([1, 2, 3, 4, 5, 6].map(gateOpen)).toEqual(Array(6).fill(false));
    expect([gateBlocks(), getMapScript('CinnabarGym'), gymVars.opponent, joyIgnore()]).toEqual([CLOSED, 0, 0, 'none']);
    expect(npcOf('blaine').movement.movement2).toBe('none');
    // One redraw on the return (before the texts), one for the bit the badge sets.
    expect(redraws.map(r => [r.box, r.blocks])).toEqual([[false, CLOSED], [false, CLOSED]]);
    expect(redraws[1]!.frame).toBeGreaterThan(soundFrames.find(s => s.name === 'get_item1')!.frame);
  });

  it('keeps TM38 owed while the bag is full, hands it over when there is room, then gives advice', async () => {
    const full = () => getAllItemIds().filter(id => id !== 'TM38').slice(0, BAG_ITEM_CAPACITY).map(id => ({ id, count: 1 }));
    await enter([3, 4]);
    host.bag.items = full();
    talk('up');
    await converse();
    await winBattle();
    forget();
    await converse();
    expect(script()).toEqual([['CinnabarGymBlaineVolcanoBadgeInfoText', 5], ['CinnabarGymBlaineTM38NoRoomText', 1]]);
    expect([hasFlag('BEAT_BLAINE'), hasFlag('GOT_TM38'), hasFlag('BADGE_7'), host.bag.getCount('TM38')]).toEqual([true, false, true, 0]);

    forget();
    talk('up');
    await converse();
    expect(script()).toEqual([['CinnabarGymBlaineVolcanoBadgeInfoText', 5], ['CinnabarGymBlaineTM38NoRoomText', 1]]);
    expect([seen.waits.length, hasFlag('GOT_TM38'), host.state, host.textBox.active, joyIgnore(), getMapScript('CinnabarGym')])
      .toEqual([6, false, 'overworld', false, 'none', 0]);
    expect(redraws.map(r => r.blocks)).toEqual([CLOSED]);

    host.bag.items = [];
    forget();
    talk('up');
    await converse();
    expect(script()).toEqual([['CinnabarGymBlaineVolcanoBadgeInfoText', 5], ['CinnabarGymBlaineReceivedTM38Text', 5]]);
    expect([seen.waits.length, hasFlag('GOT_TM38'), host.bag.getCount('TM38'), host.textBox.active]).toEqual([10, true, 1, false]);

    forget();
    talk('up');
    await converse();
    expect(script()).toEqual([['CinnabarGymBlaineText.PostBattleAdviceText', 3]]);
    expect(host.bag.getCount('TM38')).toBe(1);
  });

  it('asks nothing from the side of a machine, from beside its square or without facing it', async () => {
    // Every square a player can stand on, around all six machines.
    await enter(MACHINES[0]!.at);
    const tries = MACHINES.flatMap(({ at: [x, y] }) => ([[[x - 1, y - 1], 'right'], [[x + 1, y - 1], 'left'], [[x - 1, y], 'up'],
      [[x + 1, y], 'up'], [[x, y], 'left'], [[x, y], 'right'], [[x, y], 'down']] as const)
      .filter(([[tx, ty]]) => tx >= 0 && host.gameMap.isWalkable(2 * tx, 2 * ty)));
    expect(tries.length).toBeGreaterThan(24);
    for (const [square, direction] of tries) {
      await enter(square);
      talk(direction);
      for (let i = 0; i < 40; i++) await frame();
      expect([seen.programs, getActiveScript(), host.textBox.active], `${square.join(',')} ${direction}`).toEqual([[], null, false]);
    }
  });

  it('reads the statue and hears the guide before and after the badge', async () => {
    const statue = async (): Promise<string> => {
      await enter([17, 14]);
      talk('up');
      await converse();
      return seen.waits.map(w => w.page).join('');
    };
    const guide = async () => {
      await enter([16, 14]);
      talk('up');
      await converse();
      return script();
    };
    const before = await statue();
    expect(before).toContain('CINNABARISLAND');
    expect(before).toContain('BLAINE');
    expect(before).not.toContain('ASH');
    expect(await guide()).toEqual([['CinnabarGymPrintGymGuideText.ChampInMakingText', 5]]);
    setFlag('BEAT_BLAINE'); setFlag('BADGE_7');
    expect(await statue()).toContain('ASH');
    expect(await guide()).toEqual([['CinnabarGymPrintGymGuideText.BeatBlaineText', 1]]);
  });

  /** Plays the text on real page frames; every frame of a redraw with the box up shows the same box as the frame before. */
  async function picture(answer: Answer | undefined, start: () => void): Promise<number> {
    const box = () => Buffer.from(output.pixels.slice(96 * output.width * 4)).toString('base64');
    let last = '', during = 0;
    const wrong: number[] = [];
    resetGameLoopClock();
    gameLoopFrame(); gameLoopFrame();
    start();
    await converse(answer, gameLoopFrame, () => {
      if (host.state === 'map_block_redraw' && host.textBox.active) {
        during++;
        if (box() !== last) wrong.push(frameNow());
      } else if (host.textBox.active) last = box();
    });
    expect(wrong, 'frames of the redraw without the box').toEqual([]);
    return during;
  }

  it('keeps the text box on the screen while the gate is redrawn under it', async () => {
    await enter(MACHINES[0]!.at);
    expect(await picture('yes', () => talk('up', gameLoopFrame))).toBeGreaterThanOrEqual(12);
  });

  it('keeps the Game Corner poster\'s text box on the screen while the stairs are redrawn', async () => {
    host.playerParty.splice(0);
    await world('GameCorner', 9, 5, [winner()]);
    npcOf('rocket').hidden = true;
    await settle();
    forget();
    expect(await picture(undefined, () => talk('up', gameLoopFrame))).toBeGreaterThanOrEqual(12);
    expect(hasFlag('EVENT_FOUND_ROCKET_HIDEOUT')).toBe(true);
  });

  it('CONTINUE inside the Gym with gates 1 and 3 open shuts the other four', async () => {
    setFlag('EVENT_CINNABAR_GYM_GATE1_UNLOCKED'); setFlag('EVENT_CINNABAR_GYM_GATE3_UNLOCKED');
    await enter(MACHINES[0]!.at);
    host.writeSave();
    host.reset(); FLAGS.forEach(clearFlag);
    await world('PalletTown', 5, 6, []);
    for (let i = 0; i < 60; i++) await frame();
    forget();
    host.state = 'main_menu';
    const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
    for (let i = 0; i < 2000 && !(host.state === 'overworld' && host.fade === 0); i++) await frame();
    choice.mockRestore();
    await settle();
    expect(at()).toEqual(['CinnabarGym', 15, 8]);
    expect(redraws.map(r => r.blocks)).toEqual([blocksWith(1, 3)]);
    expect(gateBlocks()).toEqual(blocksWith(1, 3));
  });

  it('shows a shut gate open for the first frames after a battle, until the redraw', async () => {
    await enter([17, 3]); // gate 1 is on the screen from here
    expect(gateBlocks()[0]).toBe(0x54);
    talk('up');
    await converse();
    await winBattle();
    const onReturn: number[] = [];
    for (let i = 0; i < 600 && redraws.length === 0; i++) {
      await frame();
      if (host.state === 'overworld' && redraws.length === 0) onReturn.push(host.gameMap.getBlock(9, 3));
    }
    expect(onReturn.length).toBeGreaterThan(0);
    expect(new Set(onReturn)).toEqual(new Set([0x0e]));
    await settle();
    expect(gateBlocks()).toEqual(CLOSED);
  });
});
