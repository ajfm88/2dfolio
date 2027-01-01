vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { getMapScript, setFlag, setMapScript } from './events';
import { joyHeld } from './input/input';
import { joyIgnore } from './input/joy_ignore';
import { clearAlwaysOnBike, getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { dungeonWarpHeld } from './overworld/dungeon_warp';
import { GameMap } from './overworld/map';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import { setNoBattles } from './overworld/no_battles';
import { pokemonMansion3FHoleFall } from './overworld/pokemon_mansion';
import { initializeToggleableObjectFlags } from './overworld/toggleable_objects';
import { enablePikachuFollowing } from './pikachu/pikachu_following';
import { getActiveScript } from './script/script_controller';
import { debugSwitches, frameNow, gameLoopFrame, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';

// H2 checkpoint-03b (notes/428 §18.6): the falls from Pokémon Mansion 3F's holes, through the real main.ts, with the keys held
// the way a player holds them. The model is main_seafoam_fall.test.ts and the battles are main_mansion.test.ts's. The SECRET KEY
// route that steps onto (16,14) for real is main_mansion.test.ts's item 14.

// The real methods, captured before any spy: a second watch must call through to these, not to the first watch's spy.
const realReplaceBlock = GameMap.prototype.replaceBlock;
const realBeginViewRedraw = GameMap.prototype.beginViewRedraw;
const realRedrawTick = MapBlockRedraw.prototype.tick;

const FLOOR = 'PokemonMansion3F';
const SONG_MANSION = 0xeb; // cinnabarmansion (src/audio/sound_ids.ts)
const DARKEST = 25; // the mean canvas brightness of the dark palette (not 0: the GB's darkest colour is dark green)
const DELTA: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** The ordinary fall's runs from its hole (notes/414 §14.3): 143 ticks to the landing, teleport_enter1 on tick 85. */
const LAND_RUNS: [string, number][] = [['holeWait', 3], ['holeHalf', 2], ['fadeOut', 23], ['entryDelay', 32],
  ['fadeIn', 24], ['holeEnterWait', 51], ['fall:-64', 2], ['fall:-48', 2], ['fall:-32', 2], ['fall:-16', 2], ['overworld', 1]];
/** Where each hole drops the player (§18.3): (16,14) and (17,14) to 1F (16,14), (19,14) to 2F (18,14). */
const DROP: Record<number, readonly [string, number, number]> = {
  16: ['PokemonMansion1F', 16, 14], 17: ['PokemonMansion1F', 16, 14], 19: ['PokemonMansion2F', 18, 14],
};

type EscapeState = { phase: string; offsetY: number };
type BlackoutState = { phase: string; frame: number } | null;
const live = host as typeof host & {
  escapeRope: EscapeState | null;
  escapeRopePending: Promise<void> | null;
  blackout: BlackoutState;
  warpTransition: { pending: Promise<void> | null } | null;
};

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const mapName = (): string => host.gameMap.mapData?.name ?? '';
const song = (): number => audio.getBattleAudioEngines().banks.lastMusicSoundId;
const defeatedSet = () => (host as unknown as { defeatedTrainers: Set<string> }).defeatedTrainers;
function assertReleased(): void {
  expect([host.state, host.player.isMoving, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
  expect(joyHeld(), 'the pad mask is clear').toBe(0);
}

/** One frame with the keys held: a real gameLoop frame when `draw`, else one gameTick. An escape-rope or warp load is async, so
 *  its promise is awaited before the frame counts as done. A blackout's music fade advances only with game ticks, on the audio's
 *  real-time clock: a transition frame yields to the timers and ticks on, and does not wait for the blackout's own promise. */
async function advance(held: GameButton[] = [], draw = false): Promise<void> {
  if (draw) gameLoopFrame(held); else tick(held);
  await Promise.resolve(); await Promise.resolve();
  if (host.state === 'transition') await new Promise(resolve => setTimeout(resolve, 0));
  const pending = live.escapeRopePending ?? live.warpTransition?.pending ?? null;
  if (pending) await pending;
  await Promise.resolve(); await Promise.resolve();
}
/** Holds `dir` until the step onto a hole starts the fall. Returns the frame the fall starts on. */
async function stepIntoHole(dir: Direction, held: GameButton[] = [], draw = false): Promise<number> {
  const from = mapName();
  for (let i = 0; i < 100; i++) {
    await advance([dir, ...held], draw);
    if (host.state === 'escape_rope') return frameNow();
    if (mapName() !== from) throw new Error(`the map changed before the fall: ${mapName()}`);
  }
  throw new Error(`no fall from ${at()} with ${dir}`);
}
/** Runs until the overworld is back. The landing frame is returned; one frame with no keys follows, so the pad's mask is read
 *  (a landing does not read the pad: the mask holds the last press until the first overworld pass). */
async function untilOverworld(held: GameButton[] = [], draw = false): Promise<number> {
  for (let i = 0; i < 1000 && host.state !== 'overworld'; i++) await advance(held, draw);
  if (host.state !== 'overworld') throw new Error(`no landing from ${at()}`);
  const landed = frameNow();
  await advance([], draw);
  return landed;
}
/** The passes after a landing run only while ticks go by: a settle right after the landing returns before the first pass. */
async function afterLanding(frames: number): Promise<void> {
  for (let i = 0; i < frames; i++) await advance();
  await settle();
}
/** Ticks until no pass is running: the map script's door writes and redraws come first. */
async function settle(): Promise<void> {
  for (let i = 0; i < 1000 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep
    || getActiveScript()); i++) await advance();
}
/** One step in `dir`: the key is held until the step is taken, then the pass settles and one frame with no keys is read. */
async function step(dir: Direction): Promise<void> {
  const before = at().join();
  for (let i = 0; i < 60 && at().join() === before; i++) await advance([dir]);
  await settle();
  await advance();
}
/** Arrives on a square as a player does: the warp's pass and its pending music settle before anything is counted. */
async function arrive(map: string, x: number, y: number, party: ReturnType<typeof mon>[] = [mon()]): Promise<void> {
  await world(map, x, y, party);
  for (let i = 0; i < 60; i++) tick();
  await settle();
}
/** The canvas's mean brightness, 0-255. */
function brightness(): number {
  let sum = 0;
  for (let i = 0; i < output.pixels.length; i += 4) sum += output.pixels[i]! + output.pixels[i + 1]! + output.pixels[i + 2]!;
  return sum / (output.pixels.length / 4 * 3);
}
/** The phase of what a frame shows: the blackout's, the escape rope's, or the overworld's. */
function phaseKey(): string {
  if (live.blackout) return `blackout:${live.blackout.phase}`;
  if (host.state === 'escape_rope' && live.escapeRope) {
    const rope = live.escapeRope;
    return rope.phase === 'fall' || rope.phase === 'done' ? `${rope.phase}:${rope.offsetY}` : rope.phase;
  }
  return host.state;
}
/** Run-length encoding: [key, how many frames in a row]. */
function runs<T>(keys: readonly T[]): [T, number][] {
  const out: [T, number][] = [];
  for (const key of keys) {
    const last = out[out.length - 1];
    if (last && last[0] === key) last[1]++; else out.push([key, 1]);
  }
  return out;
}
/** The block writes in order, each with its frame, whether it begins a redraw, and when each redraw starts. */
function watchWrites(): { writes: { x: number; y: number; block: number; frame: number; redraw: boolean }[]; starts: number[]; redraws: () => string[] } {
  const writes: { x: number; y: number; block: number; frame: number; redraw: boolean }[] = [];
  const starts: number[] = [];
  let ops = 0, lastBegin = -10;
  const replaceOriginal = realReplaceBlock;
  const beginOriginal = realBeginViewRedraw;
  vi.spyOn(GameMap.prototype, 'beginViewRedraw').mockImplementation(function (this: GameMap, ...args: Parameters<GameMap['beginViewRedraw']>) {
    lastBegin = ++ops;
    return beginOriginal.apply(this, args);
  });
  vi.spyOn(GameMap.prototype, 'replaceBlock').mockImplementation(function (this: GameMap, x: number, y: number, block: number) {
    const id = ++ops;
    writes.push({ x, y, block, frame: frameNow(), redraw: lastBegin === id - 1 });
    return replaceOriginal.call(this, x, y, block);
  });
  const tickOriginal = realRedrawTick;
  vi.spyOn(MapBlockRedraw.prototype, 'tick').mockImplementation(function (this: MapBlockRedraw) {
    if (this.framesElapsed === 0) starts.push(frameNow());
    return tickOriginal.call(this);
  });
  return { writes, starts, redraws: () => writes.filter(w => w.redraw).map(w => `${w.x},${w.y}`) };
}
/** Plays a fall from the step's pass: what each frame showed, the first entry being the frame of the step. */
async function fallSeen(dir: Direction, held: GameButton[] = [], draw = false): Promise<{ P: number; seen: { key: string; bright: number }[] }> {
  const P = await stepIntoHole(dir, held, draw);
  const seen = [{ key: phaseKey(), bright: brightness() }];
  while (host.state === 'escape_rope' && seen.length < 200) {
    await advance(held, draw);
    seen.push({ key: phaseKey(), bright: brightness() });
  }
  return { P, seen };
}
/** Frames of a fall, a blackout or a landing, with the picture of each (gameLoopFrame), until the overworld is back. */
async function pictureUntilOverworld(): Promise<{ key: string; bright: number }[]> {
  const seen: { key: string; bright: number }[] = [];
  for (let i = 0; i < 3000 && !(seen.length > 0 && host.state === 'overworld' && !live.escapeRope && !live.blackout); i++) {
    const pressed: GameButton[] = host.textBox.active && host.textBox.isWaitingForInput && !live.blackout ? ['a'] : [];
    await advance(pressed, true);
    seen.push({ key: phaseKey(), bright: Math.round(brightness()) });
  }
  return seen;
}
/** The battle driver of main_seafoam_fall.test.ts: `win` keeps the player's Pokémon alive and ends the wild one with a KO;
 *  otherwise the player's Pokémon is left at 1 HP and the wild one kept alive, so a hit ends it. */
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
/** A wild battle begun by the step from `from` onto `hole`, facing `dir`. The player walks in to `from` from the square behind it
 *  with encounters off, so the last stop is `dir` and the next press is a step, not a turn (a turn can meet a Pokémon on its own
 *  square). Then encounters are on, the dice are pinned, and the same press walks onto the hole: the ASM checks for a battle
 *  after the walk (home/overworld.asm, `.newBattle`), so the battle is on the hole's own square. */
async function wildOnHole(from: readonly [number, number], dir: Direction, hole: readonly [number, number],
  party: ReturnType<typeof mon>[]): Promise<void> {
  const [dx, dy] = DELTA[dir];
  await arrive(FLOOR, from[0] - dx, from[1] - dy, party);
  await step(dir);
  expect(at(), `walked in to (${from})`).toEqual([FLOOR, from[0], from[1]]);
  debugSwitches.noEncounters = false; host.ow.encounterCooldown = 0; pinOverworldRandom(0);
  for (let i = 0; i < 600 && host.state !== 'battle'; i++) tick([dir]);
  unpinOverworldRandom(); debugSwitches.noEncounters = true;
  expect([host.state, at()], `a wild battle begun by the step onto (${hole})`).toEqual(['battle', [FLOOR, hole[0], hole[1]]]);
}
/** Ends a battle with `win`, then returns; the blackout that a loss starts is left to the caller. */
async function fightOut(win: boolean): Promise<void> {
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) tick(battlePulse(win));
}
/** Presses A at each wait and ticks until `done()`. A transition frame yields to the timers, so the blackout's music fade ends. */
async function pressUntil(done: () => boolean, limit = 4000): Promise<void> {
  for (let i = 0; i < limit && !done(); i++) {
    tick(host.textBox.active && host.textBox.isWaitingForInput && !live.blackout ? ['a'] : []);
    if (host.state === 'transition') await new Promise(resolve => setTimeout(resolve, 0)); else await Promise.resolve();
  }
  if (!done()) throw new Error(`not done after ${limit} ticks: ${host.state} on ${mapName()}`);
}
/** The song requests made from now on: each goes on to the real audio, and is recorded with its track. */
function watchMusic(): [string, unknown][] {
  const requests: [string, unknown][] = [];
  const real = { playMusic: audio.playMusic, playDefaultMusic: audio.playDefaultMusic,
    playDefaultMusicFadeOutCurrent: audio.playDefaultMusicFadeOutCurrent };
  for (const name of ['playMusic', 'playDefaultMusic', 'playDefaultMusicFadeOutCurrent'] as const) {
    vi.spyOn(audio, name).mockImplementation((...args: unknown[]) => {
      requests.push([name, args[0]]);
      (real[name] as unknown as (...rest: unknown[]) => void)(...args);
    });
  }
  return requests;
}

// The save store (main_mansion.test.ts's): the save is plain JSON under one key.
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
/** CONTINUE from the title screen, as main_mansion.test.ts does it. */
async function continueSavedGame(): Promise<void> {
  host.writeSave();
  setWalkBikeSurfState(0); host.player.surfPlayerState = 0; host.player.syncBikeSprite();
  host.reset(); await world('PalletTown', 5, 6, []);
  for (let frame = 0; frame < 60; frame++) tick();
  host.state = 'main_menu';
  const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
  for (let frame = 0; frame < 2000 && !(host.state === 'overworld' && host.fade === 0); frame++) {
    tick(); await Promise.resolve();
  }
  choice.mockRestore();
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  setFlag('EVENT_MANSION_SWITCH_ON'); // nobody reaches the holes with it off
  dungeonWarpHeld('none', -1, -1); // a hold left by an earlier test is released by any other square
  for (const t of ['1F:scientist', '2F:super_nerd', '3F:super_nerd', '3F:scientist', 'B1F:burglar', 'B1F:scientist']) {
    const [floor, id] = t.split(':');
    defeatedSet().add(`PokemonMansion${floor}:${id}`);
  }
  initializeToggleableObjectFlags(); host.bag.items = [];
  setNoBattles(false); enablePikachuFollowing();
  installMemoryStorage();
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  unpinOverworldRandom();
  setWalkBikeSurfState(0); clearAlwaysOnBike(); setNoBattles(false);
  dungeonWarpHeld('none', -1, -1);
  host.reset();
  vi.restoreAllMocks();
});

// Item 1: each hole from the square above it. Those are the only three steps onto a hole that a player can take, and only with
// the switch on: the rest of the balcony is cut off (note 428 §27, and Claude's own search of the four floors).
for (const hole of [16, 17, 19] as const) {
  it(`the step down from (${hole},13) onto (${hole},14): the landing's floor and square, facing down, Pikachu on the same square, input free, and one real step; the fall starts on the hole itself`, async () => {
    await arrive(FLOOR, hole, 13);
    await stepIntoHole('down');
    expect([mapName(), host.player.mapStepX, host.player.mapStepY], 'the fall starts on the hole itself').toEqual([FLOOR, hole, 14]);
    await untilOverworld();
    const [floor, x, y] = DROP[hole]!;
    expect([at(), host.player.direction], 'the landing').toEqual([[floor, x, y], 'down']);
    expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY, host.pikachuFollower.direction],
      'Pikachu on the player\'s square').toEqual([true, x, y, 'down']);
    assertReleased();
    await step('down');
    expect(at(), 'one real step down').toEqual([floor, x, y + DELTA.down[1]]);
    assertReleased();
  });
}

// Item 2: standing beside a hole drops nobody. Item 10 asks the hole check for every square of the floor.
it('(16,13), (17,13) and (19,13), one above a hole, drop nobody: 30 ticks with no keys', async () => {
  for (const x of [16, 17, 19]) {
    await arrive(FLOOR, x, 13);
    for (let i = 0; i < 30; i++) {
      tick();
      expect([host.state, at()], `tick ${i} on (${x},13)`).toEqual(['overworld', [FLOOR, x, 13]]);
    }
  }
});

// Item 3: the ordinary fall's frames from the step's pass: 143 ticks, teleport_enter1 once on tick 85, no music asked for.
for (const hole of [16, 19] as const) {
  const from: [number, number] = hole === 16 ? [16, 13] : [19, 13];
  it(`the ordinary fall onto (${hole},14) keeps the frames of notes/414 §14.3: 143 ticks, teleport_enter1 once at P+85, no music`, async () => {
    await arrive(FLOOR, from[0], from[1]);
    const sounds: [number, string][] = [];
    vi.spyOn(audio, 'playSFX').mockImplementation(async name => { sounds.push([frameNow(), name]); });
    const music = watchMusic();
    const { P, seen } = await fallSeen('down', [], true);
    expect(runs(seen.map(row => row.key)), 'the frames').toEqual(LAND_RUNS);
    expect(seen.length - 1, 'the landing').toBe(143);
    expect(sounds.map(([frame, name]) => [frame - P, name]), 'the one sound').toEqual([[85, 'teleport_enter1']]);
    expect(music, 'no music asked for').toEqual([]);
    assertReleased();
  });
}

// Item 4: the doors after a fall to 1F, in the ASM's order (scripts/PokemonMansion1F.asm:11-30). The switch is on: the gate
// $2d at (12,6) and the floor $0e at (8,3), (10,8) and (13,13). (12,6) and (10,8) are drawn on the screen, 14 ticks
// apart, the first starting 3 ticks after the landing; the others are written unseen. None after a fall to 2F.
it('the fall onto 1F (16,14): four door writes in ASM order, (12,6) and (10,8) redrawn 3 and 17 ticks after the landing; the fall onto 2F redraws none', async () => {
  await arrive(FLOOR, 16, 13);
  const watch = watchWrites();
  await stepIntoHole('down');
  const landed = await untilOverworld();
  await afterLanding(40);
  const doors = watch.writes.filter(w => w.frame >= landed);
  const gate = 0x2d, floor = 0x0e;
  expect(doors.map(w => [w.x, w.y, w.block]), '1F: the four writes, in order').toEqual(
    [[12, 6, gate], [8, 3, floor], [10, 8, floor], [13, 13, floor]]);
  expect(doors.filter(w => w.redraw).map(w => `${w.x},${w.y}`), '1F: the redraws').toEqual(['12,6', '10,8']);
  expect(watch.starts.filter(frame => frame >= landed).map(frame => frame - landed), '1F: the redraws start').toEqual([3, 17]);
  await arrive(FLOOR, 19, 13);
  const second = watchWrites();
  await stepIntoHole('down');
  const onto2F = await untilOverworld();
  await afterLanding(40);
  expect([at(), second.writes.filter(w => w.frame >= onto2F && w.redraw).map(w => `${w.x},${w.y}`)], '2F: no redraw').toEqual([['PokemonMansion2F', 18, 14], []]);
});

/** After a lost battle: presses through its texts to the blackout, then runs the blackout and any fall to the overworld. */
async function throughLossToOverworld(): Promise<void> {
  await pressUntil(() => live.blackout !== null || host.state === 'escape_rope');
  await untilOverworld();
  await settle();
}

// Item 5: a wild battle won on the hole's own square: no fall during the battle. After it the battle returns, the overworld runs
// two ticks, (7,5) is redrawn for 14 ticks, and the fall comes with no key pressed: the map script finds the player on the hole.
// The return is 34 ticks in all (10 white, then three palettes of 8: notes/92); the first is the tick that ends the battle, so 33 follow.
for (const c of [{ hole: 16, from: [16, 13] as [number, number], floor: 'PokemonMansion1F', square: [16, 14] },
  { hole: 19, from: [19, 13] as [number, number], floor: 'PokemonMansion2F', square: [18, 14] }]) {
  it(`a wild battle won on (${c.hole},14): no fall during the battle; then the return, two overworld ticks, (7,5) redrawn for 14 ticks, and the fall onto ${c.floor} with no key`, async () => {
    await wildOnHole(c.from, 'down', [c.hole, 14], [mon(150, 100)]);
    const watch = watchWrites();
    const during: string[] = [];
    for (let i = 0; i < 30000 && host.state === 'battle'; i++) { tick(battlePulse(true)); during.push(host.state); }
    const end = frameNow();
    expect(during.includes('escape_rope'), 'no fall during the battle').toBe(false);
    const states: string[] = [];
    for (let i = 0; i < 600 && host.state !== 'escape_rope'; i++) { tick(); states.push(host.state); }
    expect(runs(states), 'the return, two overworld ticks, the redraw of 14 ticks, then the fall').toEqual(
      [['battle_return', 33], ['overworld', 2], ['map_block_redraw', 14], ['escape_rope', 1]]);
    expect(watch.redraws(), 'one redraw: (7,5)').toEqual(['7,5']);
    expect(watch.starts.map(frame => frame - end), 'the redraw starts 37 ticks after the battle ends').toEqual([37]);
    await untilOverworld();
    await settle();
    expect(at(), 'the landing').toEqual([c.floor, ...c.square]);
    assertReleased();
  });
}

// Item 6: a wild battle lost on the hole's own square: the blackout's pass runs the hole's map script, so the player wakes on the
// hole's floor, not at the last healing town. Half the money, the party healed once, facing down, on foot, input free, and the
// song asked for once (the blackout's, before the load).
for (const hole of [16, 17, 19] as const) {
  const from: [number, number] = hole === 19 ? [19, 13] : hole === 17 ? [17, 13] : [16, 13];
  it(`a wild battle lost on (${hole},14): the blackout lands on ${DROP[hole]![0]} (${DROP[hole]![1]},${DROP[hole]![2]}), with half the money, the party healed, facing down, on foot, Pikachu on the same square, input free, the song asked for once, lastBlackoutWarp unchanged, and a real step works`, async () => {
    const loser = mon(25, 2); loser.currentHp = 1;
    const fullPp = loser.moves.map(move => move.maxPp);
    for (const move of loser.moves) move.pp = 1;
    host.money = 3000;
    await wildOnHole(from, 'down', [hole, 14], [loser]);
    const lastBlackout = { ...host.lastBlackoutWarp };
    const requests = watchMusic();
    await fightOut(false);
    expect(loser.currentHp, 'the battle was lost').toBe(0);
    const sounds: string[] = [];
    vi.spyOn(audio, 'playSFX').mockImplementation(async name => { sounds.push(name); });
    await throughLossToOverworld();
    expect(sounds.filter(name => name !== 'press_ab'), 'the landing\'s sound, once, and no other').toEqual(['teleport_enter1']);
    const [floor, x, y] = DROP[hole]!;
    expect([at(), host.player.direction, getWalkBikeSurfState()], 'the landing').toEqual([[floor, x, y], 'down', 0]);
    expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY],
      'Pikachu, healed, on the player\'s square').toEqual([true, x, y]);
    expect(host.money, 'half the money, once').toBe(1500);
    expect(host.playerParty.map(m => [m.currentHp === m.maxHp, m.status, m.moves.map(move => move.pp)]), 'the party healed: HP, status and PP')
      .toEqual([[true, null, fullPp]]);
    expect(host.lastBlackoutWarp, 'the last healing town is kept').toEqual(lastBlackout);
    expect(requests, 'the song asked for once').toEqual([['playDefaultMusicFadeOutCurrent', 'cinnabarmansion']]);
    expect(song(), 'the Mansion\'s song plays').toBe(SONG_MANSION);
    assertReleased();
    await step('down');
    expect(at(), 'a real step').toEqual([floor, x, y + DELTA.down[1]]);
  });
}

// Item 7: the picture of a lost battle's fall, through gameLoopFrame. The blackout's entry (20 ticks) and the escape rope's
// entryDelay (12) are the dark screen, and so is the first fade-in tick (its elapsed count is 0: trap 7). From the second fade-in
// tick on, the fade in and the fall are the ordinary fall's, tick for tick.
const fadeInBright = (rows: { key: string; bright: number }[]) => rows.filter(row => row.key === 'fadeIn').map(row => Math.round(row.bright));
it('the picture of a lost battle on (16,14): the battle\'s white, then black without a break through the first fade-in tick, then the ordinary fall\'s fade in and fall', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await wildOnHole([16, 13], 'down', [16, 14], [loser]);
  await fightOut(false);
  const seen = await pictureUntilOverworld();
  expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY],
    'on the landing\'s own tick Pikachu is back, on the player\'s square').toEqual([true, 16, 14]);
  const entry = seen.findIndex(row => row.key === 'blackout:entry');
  const fadeIn = seen.findIndex(row => row.key === 'fadeIn');
  expect(entry, 'the blackout reaches its entry').toBeGreaterThan(0);
  expect(seen[0]!.key, 'the picture starts in the blackout\'s fade').toBe('blackout:fade');
  expect(runs(seen.slice(0, fadeIn + 1).map(row => row.bright)).map(([bright]) => bright),
    'white, then black: the map is never seen between the battle and the fade in, also not while the music fades').toEqual([255, DARKEST]);
  expect(seen.slice(entry, fadeIn + 1).map(row => row.bright), 'dark from the entry through the first fade-in tick').toEqual(
    Array(fadeIn + 1 - entry).fill(DARKEST));
  expect(fadeIn - entry, 'the dark ticks: 20 of the entry, then 12 of the entryDelay').toBe(32);
  expect(runs(seen.slice(entry).map(row => row.key)), 'the frames after the entry').toEqual(
    [['blackout:entry', 20], ['entryDelay', 12], ['fadeIn', 24], ...LAND_RUNS.slice(5)]);
  await arrive(FLOOR, 16, 13);
  const ordinary = await fallSeen('down', [], true);
  expect(fadeInBright(seen).slice(1), 'the fade in after its first tick is the ordinary fall\'s').toEqual(
    fadeInBright(ordinary.seen).slice(1));
  const ordinaryRuns = runs(ordinary.seen.map(row => row.key));
  expect(ordinaryRuns.slice(ordinaryRuns.findIndex(([key]) => key === 'fadeIn')), 'the ordinary fall\'s frames from its fade in').toEqual(
    LAND_RUNS.slice(4));
  assertReleased();
});

// Item 8: A and LEFT held from the end of a lost battle on (16,14) to the landing: no text box opens, and the first step left
// comes after the doors' redraws, not before them.
it('A and LEFT held through a lost battle on (16,14): no text, and the first step left comes after the doors\' redraws', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await wildOnHole([16, 13], 'down', [16, 14], [loser]);
  const watch = watchWrites();
  await fightOut(false);
  const held: GameButton[] = ['a', 'left'];
  const texts: boolean[] = [];
  let landed = -1, firstMove = -1;
  for (let i = 0; i < 3000 && firstMove < 0; i++) {
    await advance(held);
    texts.push(host.textBox.active);
    if (landed < 0 && host.state === 'overworld' && !live.blackout && !live.escapeRope) landed = frameNow();
    if (landed >= 0 && host.player.isMoving) firstMove = frameNow();
  }
  expect(texts.some(Boolean), 'no text box on any frame').toBe(false);
  expect(watch.redraws(), 'the two redraws of the landing').toEqual(['12,6', '10,8']);
  expect(watch.starts.filter(frame => frame >= landed).map(frame => frame - landed), 'the redraws start').toEqual([3, 17]);
  expect(firstMove - landed, 'the first step left waits for the last tick of the second redraw (17 + 13)').toBeGreaterThanOrEqual(30);
  await settle();
  expect(at(), 'the walk went left').toEqual(['PokemonMansion1F', 15, 14]);
});

// Item 9: a wild battle lost one square above the hole, on (16,13): an ordinary blackout to Pallet Town, with no fall.
it('a wild battle lost on (16,13), one square above the hole, is an ordinary blackout to Pallet Town with no fall', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await wildOnHole([16, 12], 'down', [16, 13], [loser]);
  await fightOut(false);
  let falls = 0;
  for (let i = 0; i < 4000 && !(mapName() === 'PalletTown' && host.state === 'overworld' && !host.textBox.active); i++) {
    if (host.state === 'escape_rope') falls++;
    tick(host.textBox.active && host.textBox.isWaitingForInput && !live.blackout ? ['a'] : []);
    if (host.state === 'transition') await new Promise(resolve => setTimeout(resolve, 0)); else await Promise.resolve();
  }
  await settle();
  expect([mapName(), falls], 'Pallet Town, and no fall on the way').toEqual(['PalletTown', 0]);
  assertReleased();
});

// Item 10: only script 0 looks for a hole (PokemonMansion3FDefaultScript). Scripts 1 and 2 are a trainer's walk-up and the pass
// after its battle, and on those passes nobody falls.
it('the hole check gives the fall in script 0 on each hole, null in scripts 1 and 2, and null on every other square of the floor', () => {
  for (const [x, y, destMap, which] of [[16, 14, 'PokemonMansion1F', 1], [17, 14, 'PokemonMansion1F', 2], [19, 14, 'PokemonMansion2F', 3]] as const) {
    expect(pokemonMansion3FHoleFall(FLOOR, 0, x, y), `script 0 on (${x},${y})`).toEqual({ type: 'dungeonWarp', destMap, which });
    expect(pokemonMansion3FHoleFall(FLOOR, 1, x, y), `script 1 on (${x},${y})`).toBeNull();
    expect(pokemonMansion3FHoleFall(FLOOR, 2, x, y), `script 2 on (${x},${y})`).toBeNull();
  }
  const drops: number[][] = [];
  for (let y = 0; y < 18; y++) for (let x = 0; x < 30; x++) if (pokemonMansion3FHoleFall(FLOOR, 0, x, y)) drops.push([x, y]);
  expect(drops, 'the whole floor, 30 by 18 squares').toEqual([[16, 14], [17, 14], [19, 14]]);
});
it('the map script hands the hole check the floor\'s own script: standing on (16,14) in script 2, EndTrainerBattle\'s pass comes first, and the fall starts in script 0', async () => {
  await world(FLOOR, 16, 14, [mon()]);
  setMapScript(FLOOR, 2);
  for (let i = 0; i < 100 && host.state !== 'escape_rope'; i++) await advance();
  expect([host.state, getMapScript(FLOOR)], 'the fall, after script 2 has ended in script 0').toEqual(['escape_rope', 0]);
  await untilOverworld();
  expect(at()).toEqual(['PokemonMansion1F', 16, 14]);
});

// Item 11: poison that faints the party on a hole's square is an ordinary blackout to the last healing town, with no fall. The
// poison runs on the step, before the pass that would find the hole, and a blackout from poison runs no map script.
it('poison that faints the party on (16,14) is an ordinary blackout to Pallet Town, with no fall', async () => {
  const sick = mon(25, 20); sick.currentHp = 1; sick.status = 'PSN';
  await arrive(FLOOR, 16, 12, [sick]);
  host.ow.stepCounter = 2;
  await step('down');
  expect(at(), 'the first step, to (16,13)').toEqual([FLOOR, 16, 13]);
  await step('down');
  let falls = 0;
  for (let i = 0; i < 4000 && !(mapName() === 'PalletTown' && host.state === 'overworld' && !host.textBox.active); i++) {
    if (host.state === 'escape_rope') falls++;
    tick(host.textBox.active && host.textBox.isWaitingForInput && !live.blackout ? ['a'] : []);
    if (host.state === 'transition') await new Promise(resolve => setTimeout(resolve, 0)); else await Promise.resolve();
  }
  await settle();
  expect([mapName(), falls], 'Pallet Town, and no fall').toEqual(['PalletTown', 0]);
  expect(host.playerParty.map(m => m.currentHp === m.maxHp)).toEqual([true]);
});

// Item 12: a load that fails leaves the player on the hole with input free. Nothing falls again until the player steps off and back.
it('a fall whose load fails leaves the player on (16,14) with input free: only a step off and back on falls again', async () => {
  await arrive(FLOOR, 16, 13);
  const missing = vi.spyOn(host.gameMap, 'load').mockRejectedValueOnce(new Error('no such map'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await stepIntoHole('down');
  await untilOverworld();
  expect(missing.mock.calls, 'the first load was asked for').toEqual([['PokemonMansion1F']]);
  for (let i = 0; i < 60; i++) { await advance(); expect(host.state, `tick ${i} on the hole`).toBe('overworld'); }
  expect(at()).toEqual([FLOOR, 16, 14]);
  assertReleased();
  await step('up');
  expect(at()).toEqual([FLOOR, 16, 13]);
  await stepIntoHole('down');
  await untilOverworld();
  await settle();
  expect(at()).toEqual(['PokemonMansion1F', 16, 14]);
  assertReleased();
});
it('a lost battle\'s fall whose load fails leaves the player on (16,14) with input free, and nothing falls until a step off and back on', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await wildOnHole([16, 13], 'down', [16, 14], [loser]);
  await fightOut(false);
  await pressUntil(() => live.blackout !== null);
  const missing = vi.spyOn(host.gameMap, 'load').mockRejectedValueOnce(new Error('no such map'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await untilOverworld();
  await settle();
  expect(missing.mock.calls, 'the first load was asked for').toEqual([['PokemonMansion1F']]);
  expect(at()).toEqual([FLOOR, 16, 14]);
  for (let i = 0; i < 60; i++) { await advance(); expect(host.state, `tick ${i} on the hole`).toBe('overworld'); }
  assertReleased();
  await step('up');
  await stepIntoHole('down');
  await untilOverworld();
  await settle();
  expect(at()).toEqual(['PokemonMansion1F', 16, 14]);
  assertReleased();
});

// Item 13: CONTINUE after a fall and after a lost battle's fall: the same square, input free.
it('CONTINUE after a fall onto 1F (16,14): the same square, input free', async () => {
  await arrive(FLOOR, 16, 13);
  await stepIntoHole('down');
  await untilOverworld();
  await settle();
  expect(at()).toEqual(['PokemonMansion1F', 16, 14]);
  await continueSavedGame();
  expect(at()).toEqual(['PokemonMansion1F', 16, 14]);
  assertReleased();
});
it('CONTINUE after a lost battle\'s fall onto 2F (18,14): the same square, input free', async () => {
  const loser = mon(25, 2); loser.currentHp = 1;
  await wildOnHole([19, 13], 'down', [19, 14], [loser]);
  await fightOut(false);
  await throughLossToOverworld();
  expect(at()).toEqual(['PokemonMansion2F', 18, 14]);
  await continueSavedGame();
  expect(at()).toEqual(['PokemonMansion2F', 18, 14]);
  assertReleased();
});
