vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
// I1 checkpoint-04a: Victory Road's three floors through the real main.ts, keys held like a player's (notes/442 §21.9 items 4-12).
// The data and the floor scripts' rules are in overworld/victory_road.test.ts.
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { clearFlag, getAllFlags, hasFlag, hasTriedPushingBoulder, isBoulderDustActive, isStrengthActive, restoreMapScripts, resetMiscFlags, restoreStatusFlags1, setFlag, setStrengthActive } from './events';
import { A } from './battle/battle_state';
import { W_TRAINER_NO, speciesInternalId } from './battle/battle_trainer_party';
import { getTrainerClass } from './battle/trainer_ai';
import { createPokemon } from './battle/data';
import { BAG_ITEM_CAPACITY, getItemName } from './items';
import { GameMap } from './overworld/map';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { hideObject, initializeToggleableObjectFlags, isObjectHidden, isToggledOff, showObject, TOGGLE } from './overworld/toggleable_objects';
import type { Npc } from './overworld/npc';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { setJoyIgnore } from './input/joy_ignore';
import { disablePikachuFollowing, enablePikachuFollowing } from './pikachu/pikachu_following';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { getPlayerName, getRivalName } from './core/player_state';
import * as input from './input';
import { debugSwitches, frameNow, gameLoopFrame, resetGameLoopClock, output, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { step } from './test/route7_route8_test_helpers';

type TextOp = { op: string; text?: string; program?: string };
const PROGRAMS = JSON.parse(readFileSync('static/text_programs.json', 'utf8')).programs as Record<string, TextOp[]>;
type Floor = 'VictoryRoad1F' | 'VictoryRoad2F' | 'VictoryRoad3F';
const DIRS: Record<string, Direction> = { U: 'up', D: 'down', L: 'left', R: 'right' };
const DELTA: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const mapName = (): string => host.gameMap.mapData?.name ?? '';
const song = (): number => audio.getBattleAudioEngines().banks.lastMusicSoundId;
const norm = (s: string) => s.replace(/<[^>]*>/g, '').replace(/[\s\f▼]+/g, '');
const text = (): string => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const doorBlock = (x: number, y: number) => host.gameMap.getBlock(x, y);
const defeatedSet = () => (host as unknown as { defeatedTrainers: Set<string> }).defeatedTrainers;
const commandType = () => { const script = getActiveScript(); return script ? script.commands[script.index]?.type : undefined; };
const quiet = () => [host.state, host.textBox.active, getActiveScript(), host.ow.engagedNpc] as const;
const LEAD = () => mon(25, 100);

/** The pages of a text program, following `far` ops, normalized the way the box shows them. */
function programPages(name: string): string[] {
  const pages: string[] = [];
  for (const op of PROGRAMS[name]!) {
    if (op.op === 'far') pages.push(...programPages(op.program!));
    else if (op.op === 'text') pages.push(...op.text!.replace(/<RIVAL>/g, getRivalName()).replace(/<PLAYER>/g, getPlayerName()).split('\f'));
  }
  return pages.map(norm);
}
const printedPrograms = (spy: { mock: { calls: unknown[][] } }): string[] => spy.mock.calls.flatMap(call => {
  const source = call[0];
  if (typeof source === 'string') return [source];
  return source && typeof source === 'object' && 'program' in source && typeof (source as { program: unknown }).program === 'string'
    ? [(source as { program: string }).program] : [];
});
/** The boxes at each wait, in order: each is a piece of the program's text, the first starts it and the last ends it. */
function shownWholeText(waits: string[], program: string[]): boolean {
  const full = program.join('');
  return waits.length > 0 && waits.every(w => full.includes(w)) && full.startsWith(waits[0]!) && full.endsWith(waits[waits.length - 1]!);
}

// The doors the scripts write (scripts/VictoryRoad{1F,2F,3F}.asm), in blocks: the block as it is shut, the block its switch makes it,
// and the switch's event. Only the open doors are written (§21.1 trap 4).
const DOORS: Record<Floor, { x: number; y: number; shut: number; open: number; event: string }[]> = {
  VictoryRoad1F: [{ x: 4, y: 6, shut: 0x25, open: 0x1d, event: 'EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH' }],
  VictoryRoad2F: [
    { x: 3, y: 4, shut: 0x37, open: 0x15, event: 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH1' },
    { x: 11, y: 7, shut: 0x25, open: 0x1d, event: 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH2' },
  ],
  VictoryRoad3F: [{ x: 3, y: 5, shut: 0x25, open: 0x1d, event: 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH1' }],
};
const SWITCH_1F = 'EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH';
const SWITCH_2F_FIRST = 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH1';
const SWITCH_2F_SECOND = 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH2';
const SWITCH_3F = 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH1';
const doorBlocks = (floor: Floor): number[] => DOORS[floor].map(d => doorBlock(d.x, d.y));
const doorsShut = (floor: Floor): number[] => DOORS[floor].map(d => d.shut);
const doorsOpen = (floor: Floor): number[] => DOORS[floor].map(d => d.open);

/** Block writes, in order, with whether each one starts a redraw (a redraw begins with beginViewRedraw, then its own write). */
function watchWrites(): { writes: { x: number; y: number; block: number; frame: number; redraw: boolean }[]; starts: number[]; redraws: () => string[] } {
  const writes: { x: number; y: number; block: number; frame: number; redraw: boolean }[] = [];
  const starts: number[] = [];
  let ops = 0, lastBegin = -10;
  const replaceOriginal = GameMap.prototype.replaceBlock;
  const beginOriginal = GameMap.prototype.beginViewRedraw;
  vi.spyOn(GameMap.prototype, 'beginViewRedraw').mockImplementation(function (this: GameMap, ...args: Parameters<GameMap['beginViewRedraw']>) {
    lastBegin = ++ops;
    return beginOriginal.apply(this, args);
  });
  vi.spyOn(GameMap.prototype, 'replaceBlock').mockImplementation(function (this: GameMap, x: number, y: number, block: number) {
    const id = ++ops;
    writes.push({ x, y, block, frame: frameNow(), redraw: lastBegin === id - 1 });
    return replaceOriginal.call(this, x, y, block);
  });
  const tickOriginal = MapBlockRedraw.prototype.tick;
  vi.spyOn(MapBlockRedraw.prototype, 'tick').mockImplementation(function (this: MapBlockRedraw) {
    if (this.framesElapsed === 0) starts.push(frameNow());
    return tickOriginal.call(this);
  });
  return { writes, starts, redraws: () => writes.filter(w => w.redraw).map(w => `${w.x},${w.y}`) };
}
type Watch = ReturnType<typeof watchWrites>;

// ---- Keys, texts and walks -------------------------------------------------------------------------------------------

function press(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): number {
  while (frameNow() % 4 !== 0) tick();
  tick([button]);
  return frameNow();
}
/** One press on the 4-frame grid, held for one frame and then two more ticks: the way the menus read it. */
function tap(button: GameButton): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}
/** The overworld reads its A press on the 2-frame pass: hold A across two frames, as a player's press lasts. */
function pressTrigger(): number {
  while (frameNow() % 4 !== 0) tick();
  tick(['a']); tick(['a']);
  const pressed = frameNow();
  tick(); tick();
  return pressed;
}
function idle(): boolean {
  return host.state === 'overworld' && !getActiveScript() && !host.textBox.active && !host.player.isMoving && !host.ow.doorExitStep;
}
/** Ticks until the overworld has been idle for 30 frames: the map script's door writes and redraws come first. */
function settleOverworld(limit = 3000): void {
  let quietFrames = 0;
  for (let i = 0; i < limit && quietFrames < 30; i++) { tick(); quietFrames = idle() ? quietFrames + 1 : 0; }
  expect(quietFrames, `the overworld settles at ${at().join(',')}`).toBeGreaterThanOrEqual(30);
}
/** Plays a text the way a player does: one press at each wait; a YES/NO answer by A (`yes`/`no`), by B, or not at all. */
type Dialogue = { waits: string[]; presses: number; closed: number | null };
function answerDialogue(answer: 'yes' | 'no' | 'b' | 'none', done: () => boolean = idle, limit = 3000): Dialogue {
  const d: Dialogue = { waits: [], presses: 0, closed: null };
  const settle = (frames: number) => {
    for (let frame = 0; frame < frames; frame++) {
      tick();
      if (d.closed === null && d.presses && !host.textBox.active) d.closed = frameNow();
    }
  };
  let answered = false, started = false;
  for (let i = 0; i < limit; i++) {
    if (getActiveScript() || host.textBox.active) started = true;
    if (started && done()) break;
    if (!answered && commandType() === 'yesNoChoice') {
      settle(4);
      if (answer === 'no') { press('down'); settle(4); }
      press(answer === 'b' ? 'b' : 'a'); d.presses++;
      answered = true;
      continue;
    }
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      d.waits.push(norm(text()));
      settle(4);
      press('a'); d.presses++;
      continue;
    }
    settle(1);
  }
  return d;
}
/** Ticks until the menus and any text are closed and the overworld is idle: B closes a menu, A closes a text. */
function closeMenus(): void {
  for (let frame = 0; frame < 5000; frame++) {
    if (host.state === 'overworld' && !getActiveScript() && !host.textBox.active && input.joyHeldAtRead() === 0) break;
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else if (host.state !== 'overworld') tick(frameNow() % 16 < 8 ? ['b'] : []);
    else tick();
  }
  expect([host.state, getActiveScript(), host.textBox.active], 'the menus are closed').toEqual(['overworld', null, false]);
}

/** A route in the brief's notation (§3.4): `U5` five steps, `pR1` one push to the right, `(...)x3` repeats. */
function expandRoute(route: string): string[] {
  let out = route;
  while (/\([^()]*\)x\d+/.test(out)) out = out.replace(/\(([^()]*)\)x(\d+)/, (_m, body: string, n: string) => Array(Number(n)).fill(body).join(' '));
  return out.split(/\s+/).filter(Boolean);
}
/** One push: holds the way until the dust starts (the first pass only sets the tried bit), lets the dust run with no keys, and
 *  checks that the player stood still. */
async function pushBoulder(dir: Direction): Promise<void> {
  const before = [host.player.mapStepX, host.player.mapStepY];
  for (let i = 0; i < 400 && host.state !== 'boulder_dust'; i++) tick([dir]);
  expect(host.state, `no push ${dir} from ${before}`).toBe('boulder_dust');
  for (let i = 0; i < 200 && host.state === 'boulder_dust'; i++) tick();
  settleOverworld();
  expect([host.player.mapStepX, host.player.mapStepY], `the player stood still in the push ${dir}`).toEqual(before);
}
/** Walks a route with keys held: steps for `U5`, pushes for `pU1`. After each token the overworld must be quiet: no battle, no
 *  text, no trainer engaged. Returns the steps and pushes it took. */
async function runRoute(route: string): Promise<{ steps: number; pushes: number }> {
  let steps = 0, pushes = 0;
  for (const token of expandRoute(route)) {
    const push = /^p([UDLR])(\d+)$/.exec(token), walk = /^([UDLR])(\d+)$/.exec(token);
    if (push) for (let i = 0; i < Number(push[2]); i++) { await pushBoulder(DIRS[push[1]!]!); pushes++; }
    else if (walk) for (let i = 0; i < Number(walk[2]); i++) { await step(DIRS[walk[1]!]!); steps++; }
    else throw new Error(`no route token ${token}`);
    expect(quiet(), `after ${token} at ${at().join(',')}`).toEqual(['overworld', false, null, null]);
  }
  return { steps, pushes };
}
/** The route of each leg as the brief's §3.4 writes it. The switch is the last push of each prefix's leg. */
const LEG_1F = 'U1 L4 U2 R1 pD1 D1 L1 D1 (pR1 R1)x3 pR1 D1 R2 pU1 U1 pU1 U1 L1 U1 (pR1 R1)x6 pR1 D1 R2 pU1 U1 pU1 L2 U2 R1 pR1 U1 R2 pD1';
const TO_2F = 'D1 L1 D2 L7 D2 L4 U4 R6 U6 L4 D2 L4 U1 L1 U6 L1';
const LEG_2F = 'D1 R1 D2 R1 D2 R2 pD1 D1 R1 D1 pL1 U1 L2 pD1 D1 R1 D1 pL1 L1 pL1';
const TO_3F = 'U5 R2 U3 R8 D6 R2 D2 R13 U5 L5 U4';
const LEG_3F = 'U3 L1 pU1 U1 pU1 U1 R1 U1 (pL1 L1)x15 pL1 U1 L2 pD1 D1 R1 D1 (pL1 L1)x4 U1 L1 (pD1 D1)x3 L1 D1 pR1';
const THROUGH_DOOR = 'U2 R1 U1 R4 U1 R14 D5 L3 U2 L7 D6 L5 U2 L4 D7 R1 D1 R12 U1 R7';

// ---- Items and party ---------------------------------------------------------------------------------------------------

/** STRENGTH from the party menu, as the Cinnabar lab's field-move test does it. Its text is _UsedStrengthText. */
function useStrengthFromMenu(): void {
  const user = mon(); user.moves = [{ id: 'STRENGTH', pp: 15, maxPp: 15 }];
  host.playerParty.length = 0; host.playerParty.push(user);
  for (const badge of ['BADGE_1', 'BADGE_2', 'BADGE_3', 'BADGE_4', 'BADGE_5']) setFlag(badge);
  setPartyAndBillsSavedMenuItem(0); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  for (let frame = 0; frame < 1000 && !Reflect.get(host.partyMenu, 'fieldResultText'); frame++) tick();
  expect(Reflect.get(host.partyMenu, 'fieldResultText'), 'STRENGTH is used').toBe('_UsedStrengthText');
  closeMenus();
  expect(isStrengthActive(), 'STRENGTH is on').toBe(true);
}
/** A bag item from the START menu, as the Mansion's useBagItemLive does it. */
function useBagItemLive(id: string): void {
  host.bag.items = [{ id, count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 16; frame++) tick(); tap('a');
  if (id === 'ESCAPE_ROPE') { for (let frame = 0; frame < 3; frame++) tick(); tap('a'); }
}
/** Saves here, then takes CONTINUE from the title screen: whatever is right afterwards came from the save. */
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

// ---- Loads and approaches ----------------------------------------------------------------------------------------------

/** A load on a square with a full-health lead. A trainer that can see the square starts at once, so `settle` is off for those. */
async function fresh(floor: string, x: number, y: number, settle = true): Promise<void> {
  host.playerParty.length = 0;
  await world(floor, x, y, [LEAD()]);
  // The NPC objects keep their flags between loads; the record decides who is beaten (the Mansion's setup does the same).
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = defeatedSet().has(`${floor}:${npc.data.id}`);
  if (settle) settleOverworld();
}
/** The floor's arrival square: a walkable square beside its warps, where a player arriving by walking would not start a warp. */
const START: Record<Floor, [number, number]> = { VictoryRoad1F: [8, 16], VictoryRoad2F: [1, 9], VictoryRoad3F: [23, 6] };
async function arrive(floor: Floor): Promise<void> {
  await fresh(floor, START[floor][0], START[floor][1]);
}
function landPath(goal: readonly [number, number]): Direction[] | null {
  const data = host.gameMap.mapData;
  if (!data) throw new Error('land path requires a loaded map');
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const start: [number, number] = [host.player.mapStepX, host.player.mapStepY];
  const queue: [number, number][] = [start];
  const previous = new Map<string, { from: string; direction: Direction }>();
  const seen = new Set([key(...start)]);
  const blocked = new Set(host.overworldDeps().npcs.filter(npc => !npc.hidden).map(npc => key(npc.mapStepX, npc.mapStepY)));
  const options: readonly [number, number, Direction][] = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']];
  let finish: string | undefined;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    if (x === goal[0] && y === goal[1]) { finish = key(x, y); break; }
    for (const [dx, dy, direction] of options) {
      const ledge = host.gameMap.isLedge(2 * x, 2 * y, direction);
      const nx = x + dx * (ledge ? 2 : 1), ny = y + dy * (ledge ? 2 : 1), next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (!ledge && landTilePairCollision(data.tileset, host.gameMap.getTileAt(2 * x, 2 * y + 1),
        host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny) && (nx !== goal[0] || ny !== goal[1])) continue;
      seen.add(next); previous.set(next, { from: key(x, y), direction }); queue.push([nx, ny]);
    }
  }
  if (!finish) return null;
  const path: Direction[] = [];
  for (let cursor = finish; cursor !== key(...start);) {
    const edge = previous.get(cursor)!; path.push(edge.direction); cursor = edge.from;
  }
  return path.reverse();
}
/** One step (or a warp) in `direction`: holds the key until the square or the map changes, then lets the pass settle. */
async function move(direction: Direction, expected?: readonly [string, number, number]): Promise<void> {
  const before = at();
  for (let frame = 0; frame < 120 && at().join('|') === before.join('|'); frame++) { tick([direction]); await Promise.resolve(); }
  for (let frame = 0; frame < 600 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) { tick(); await Promise.resolve(); }
  tick(); tick();
  if (expected) expect(at(), `step ${direction} from ${before.join(',')}`).toEqual(expected);
  else expect(at(), `step ${direction} from ${before.join(',')}`).not.toEqual(before);
}
async function walkTo(x: number, y: number): Promise<void> {
  for (let tries = 0; tries < 400 && (host.player.mapStepX !== x || host.player.mapStepY !== y); tries++) {
    const path = landPath([x, y]);
    expect(path, `a route to ${x},${y} from ${at().join(',')}`).not.toBeNull();
    if (!path?.length) break;
    await move(path[0]!);
  }
  expect(at().slice(1)).toEqual([x, y]);
}
/** Turns to `direction` without a step: the object's square is a wall, so the press only turns the player. */
async function face(direction: Direction): Promise<void> {
  const [, x, y] = at();
  for (let tries = 0; tries < 30 && host.player.direction !== direction; tries++) {
    for (const keys of [[direction], [direction], [], []]) { tick(keys as GameButton[]); await Promise.resolve(); }
  }
  for (let frame = 0; frame < 8; frame++) { tick(); await Promise.resolve(); }
  expect([host.player.direction, host.player.mapStepX, host.player.mapStepY], `facing ${direction} at ${x},${y}`).toEqual([direction, x, y]);
}
/** Walks to a square beside the object at (x, y) and turns to it. */
/** Standable: no shown NPC on it, walkable, and no warp. */
function standable(x: number, y: number): boolean {
  const occupied = host.overworldDeps().npcs.some(npc => !npc.hidden && npc.mapStepX === x && npc.mapStepY === y);
  return !occupied && host.gameMap.isWalkable(2 * x, 2 * y) && !host.gameMap.getWarpAt(2 * x, 2 * y);
}
/**
 * Gets to a square beside the ball, hidden item or diary at (x, y) and turns to face it. It walks there when a route exists
 * (the BFS treats the object and every trainer as a wall). Where none does, it loads the floor on that square, as
 * main_mansion.test.ts does; the walk to that square is not replayed.
 */
async function approach(floor: Floor, x: number, y: number): Promise<void> {
  await arrive(floor);
  const NEIGHBOURS: [Direction, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  for (const [dir, dx, dy] of NEIGHBOURS) {
    const from: [number, number] = [x - dx, y - dy];
    if (!standable(from[0], from[1]) || !landPath(from)) continue;
    await walkTo(from[0], from[1]);
    await face(dir);
    return;
  }
  for (const [dir, dx, dy] of NEIGHBOURS) {
    const from: [number, number] = [x - dx, y - dy];
    if (!standable(from[0], from[1])) continue;
    expect(at()[0], 'the floor is loaded').toBe(floor);
    host.playerParty.length = 0;
    await world(floor, from[0], from[1], [LEAD()]);
    settleOverworld();
    await face(dir);
    return;
  }
}
/** Lets a text run with no press: the box's text on each frame, until the box closes. A text that waits fails the caller. */
function runWithoutPress(limit = 1200): { seen: string[]; closed: boolean } {
  const seen: string[] = [];
  let started = false;
  for (let i = 0; i < limit; i++) {
    if (host.textBox.active) { started = true; seen.push(norm(text())); }
    if (started && !host.textBox.active) break;
    tick();
  }
  return { seen, closed: started && !host.textBox.active };
}

/** The object or boulder on the square in front of the player, the push's target. */
function boulderIn(dir: Direction): Npc {
  const [dx, dy] = DELTA[dir];
  const x = host.player.mapStepX + dx, y = host.player.mapStepY + dy;
  const found = host.overworldDeps().npcs.find(npc => !npc.hidden && npc.mapStepX === x && npc.mapStepY === y);
  if (!found) throw new Error(`no boulder ${dir} of ${host.player.mapStepX},${host.player.mapStepY}`);
  return found;
}
function npcNamed(id: string): Npc {
  const npc = host.overworldDeps().npcs.find(person => person.data.id === id);
  if (!npc) throw new Error(`no NPC ${id} on ${mapName()}`);
  return npc;
}
/** Every boulder's home square, from the map's data, and where it is now. */
function boulderHomes(floor: Floor): { id: string; home: [number, number]; now: [number, number] }[] {
  const data = JSON.parse(readFileSync(`data/maps/${floor}.json`, 'utf8')) as { npcs: { id: string; x: number; y: number }[] };
  return data.npcs.filter(npc => npc.id.startsWith('boulder')).map(npc => ({
    id: npc.id, home: [npc.x, npc.y] as [number, number], now: [npcNamed(npc.id).mapStepX, npcNamed(npc.id).mapStepY] as [number, number],
  }));
}

// ---- Timed pushes (§21.5's first table) --------------------------------------------------------------------------------

interface Timing {
  S: number; event: number; writeAt: number; writeDrawn: boolean; redraw: number; redrawEnd: number; dust: number; dustEnd: number;
  trace: [number, string, number][];
}
/** One push from the player's square, measured tick by tick from S, the tick on which the boulder's square changes. The key is
 *  held until the dust starts, as a player's is; the rest of the dust runs with no key. `event` is the switch's flag, if any;
 *  `door` the block whose write is looked for. -1 is a tick that never came. */
async function timedPush(dir: Direction, event: string | null, watch: Watch, door?: [number, number]): Promise<Timing> {
  const boulder = boulderIn(dir);
  const frozen: string[] = [];
  const startX = boulder.x, startY = boulder.y, from: [number, number] = [boulder.mapStepX, boulder.mapStepY];
  const t: Timing = { S: -1, event: -1, writeAt: -1, writeDrawn: false, redraw: -1, redrawEnd: -1, dust: -1, dustEnd: -1, trace: [] };
  for (let i = 0; i < 800 && t.dustEnd < 0; i++) {
    gameLoopFrame(t.dust < 0 ? [dir] : []); // the key is let go when the dust starts: a held key walks the player on after it
    const now = frameNow();
    if (t.S < 0 && (boulder.mapStepX !== from[0] || boulder.mapStepY !== from[1])) t.S = now;
    if (t.S < 0) continue;
    t.trace.push([now, host.state, Math.abs(boulder.x - startX) + Math.abs(boulder.y - startY)]);
    expect(output.pixels.some((v,i)=>i%4===3 && v===255)).toBe(true);
    if (host.state === "map_block_redraw" && dir === "down") frozen.push(Buffer.from(output.context.getImageData(64,60,16,48).data).toString("hex"));
    if (t.event < 0 && event && hasFlag(event)) t.event = now;
    if (t.redraw < 0 && host.state === 'map_block_redraw') t.redraw = now;
    else if (t.redraw >= 0 && t.redrawEnd < 0 && host.state !== 'map_block_redraw') t.redrawEnd = now;
    if (t.dust < 0 && host.state === 'boulder_dust') t.dust = now;
    else if (t.dust >= 0 && t.dustEnd < 0 && host.state !== 'boulder_dust') t.dustEnd = now;
  }
  // The keys are let go at the dust's end, and the watch runs on for the writes that come after it (3F's door is S+70).
  for (let i = 0; i < 12; i++) tick();
  if (door) {
    const write = watch.writes.find(w => w.x === door[0] && w.y === door[1]);
    if (write) { t.writeAt = write.frame; t.writeDrawn = write.redraw; }
  }
  if(frozen.length) expect(new Set(frozen).size, "player/boulder raster stable during redraw").toBe(1);
  return t;
}
/** A tick of the measurement as an offset from S, or null for a tick that never came. */
const fromS = (t: Timing, n: number): number | null => (n < 0 ? null : n - t.S);

// ---- Trainers (§21.6) --------------------------------------------------------------------------------------------------

type VrTrainer = {
  name: string; floor: Floor; id: string; cls: string; trainerNo: number; sight: number; at: [number, number]; near: [number, number];
  far: [number, number]; blind: [number, number] | null; lead: [string, number]; text: string; intro: number; after: number;
};
const VR_TRAINERS: VrTrainer[] = [
  { name: '1F cooltrainer_f', floor: 'VictoryRoad1F', id: 'cooltrainer_f', cls: 'COOLTRAINER_F', trainerNo: 5, sight: 2, at: [7, 5], near: [8, 5], far: [9, 5], blind: [10, 5], lead: ['PERSIAN', 44], text: 'VictoryRoad1FCooltrainerF', intro: 2, after: 1 },
  { name: '1F cooltrainer_m', floor: 'VictoryRoad1F', id: 'cooltrainer_m', cls: 'COOLTRAINER_M', trainerNo: 5, sight: 2, at: [3, 2], near: [3, 3], far: [3, 4], blind: [3, 5], lead: ['IVYSAUR', 42], text: 'VictoryRoad1FCooltrainerM', intro: 2, after: 1 },
  { name: '2F hiker', floor: 'VictoryRoad2F', id: 'hiker', cls: 'BLACKBELT', trainerNo: 9, sight: 4, at: [12, 9], near: [11, 9], far: [8, 9], blind: [7, 9], lead: ['MACHOKE', 43], text: 'VictoryRoad2FHiker', intro: 2, after: 2 },
  { name: '2F super_nerd1', floor: 'VictoryRoad2F', id: 'super_nerd1', cls: 'JUGGLER', trainerNo: 2, sight: 3, at: [21, 13], near: [20, 13], far: [18, 13], blind: [17, 13], lead: ['DROWZEE', 41], text: 'VictoryRoad2FSuperNerd1', intro: 2, after: 1 },
  { name: '2F cooltrainer_m', floor: 'VictoryRoad2F', id: 'cooltrainer_m', cls: 'TAMER', trainerNo: 5, sight: 3, at: [19, 8], near: [19, 9], far: [19, 11], blind: [19, 12], lead: ['PERSIAN', 44], text: 'VictoryRoad2FCooltrainerM', intro: 1, after: 2 },
  { name: '2F super_nerd2', floor: 'VictoryRoad2F', id: 'super_nerd2', cls: 'POKEMANIAC', trainerNo: 6, sight: 1, at: [4, 2], near: [4, 3], far: [4, 3], blind: [4, 4], lead: ['CHARMELEON', 40], text: 'VictoryRoad2FSuperNerd2', intro: 3, after: 3 },
  { name: '2F super_nerd3', floor: 'VictoryRoad2F', id: 'super_nerd3', cls: 'JUGGLER', trainerNo: 5, sight: 3, at: [26, 3], near: [25, 3], far: [23, 3], blind: [22, 3], lead: ['MR_MIME', 48], text: 'VictoryRoad2FSuperNerd3', intro: 1, after: 2 },
  { name: '3F cooltrainer_m1', floor: 'VictoryRoad3F', id: 'cooltrainer_m1', cls: 'COOLTRAINER_M', trainerNo: 2, sight: 1, at: [28, 5], near: [27, 5], far: [27, 5], blind: null, lead: ['EXEGGUTOR', 43], text: 'VictoryRoad3FCooltrainerM1', intro: 1, after: 1 },
  { name: '3F cooltrainer_f1', floor: 'VictoryRoad3F', id: 'cooltrainer_f1', cls: 'COOLTRAINER_F', trainerNo: 2, sight: 4, at: [7, 13], near: [8, 13], far: [11, 13], blind: [12, 13], lead: ['BELLSPROUT', 43], text: 'VictoryRoad3FCooltrainerF1', intro: 1, after: 1 },
  { name: '3F cooltrainer_m2', floor: 'VictoryRoad3F', id: 'cooltrainer_m2', cls: 'COOLTRAINER_M', trainerNo: 3, sight: 4, at: [6, 14], near: [5, 14], far: [2, 14], blind: [1, 14], lead: ['KINGLER', 43], text: 'VictoryRoad3FCooltrainerM2', intro: 1, after: 3 },
  { name: '3F cooltrainer_f2', floor: 'VictoryRoad3F', id: 'cooltrainer_f2', cls: 'COOLTRAINER_F', trainerNo: 3, sight: 4, at: [13, 3], near: [14, 3], far: [17, 3], blind: [18, 3], lead: ['PARASECT', 43], text: 'VictoryRoad3FCooltrainerF2', intro: 2, after: 2 },
];
/** The facing from `from` towards `to`, one square apart. */
const facing = (from: [number, number], to: [number, number]): Direction =>
  to[0] > from[0] ? 'right' : to[0] < from[0] ? 'left' : to[1] > from[1] ? 'down' : 'up';
/** The overworld's own wait for a sight: true once the trainer has seen the player. */
function seenWithin(frames: number): boolean {
  for (let frame = 0; frame < frames; frame++) {
    if (host.ow.seenByTrainer) return true;
    tick();
  }
  return host.ow.seenByTrainer;
}
/** The battle's buttons: the lead is kept up and the enemy a hit from the end (the Mansion's pattern); the rest are A. */
function battleButtons(): ('a' | 'b' | 'left' | 'up')[] {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  const { state } = session;
  if (state.wBattleMonHP > 0 && state.wBattleMonHP < 150) state.wBattleMonHP = 190;
  if (state.wEnemyMonHP > 1) state.wEnemyMonHP = 1;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
}
/** Loads the floor with the player on `from` (the far sight square by default): a trainer that sees the square starts at once. */
async function startTrainer(T: VrTrainer, from: [number, number] = T.far): Promise<void> {
  await fresh(T.floor, from[0], from[1], false);
}
/** Plays the battle to the overworld, with the presses counted at the battle text. Returns the trainer's class and party number as the
 *  battle reads them, the first Pokémon at its level, the battle box's waits, and the watch of the doors from the battle's start. */
async function fightTrainer(T: VrTrainer, from: [number, number] = T.far): Promise<{ intro: Dialogue; enemy: [number, number] | null;
  opponent: number[]; battleWaits: string[]; T0: number; watch: Watch }> {
  await startTrainer(T, from);
  const intro = answerDialogue('none', () => host.state === 'battle');
  expect([T.name, intro.presses], `${T.name}: presses at the battle text`).toEqual([T.name, T.intro]);
  expect(host.state, `${T.name}: the battle starts`).toBe('battle');
  const session = host.session!;
  const opponent = [session.state.wCurOpponent, session.state.mem[W_TRAINER_NO]!];
  const watch = watchWrites();
  let enemy: [number, number] | null = null;
  const battleWaits: string[] = [];
  let waitingNow = false;
  for (let i = 0; i < 30000 && host.state !== 'overworld'; i++) {
    const live = host.session?.state;
    if (!enemy && live && live.wEnemyMonLevel > 0) enemy = [live.mem[A.wEnemyMonSpecies]!, live.wEnemyMonLevel];
    const box = host.session?.video.textBox;
    const now = Boolean(box?.active && box.isWaitingForInput);
    // The battle box draws its border as │ and puts the trainer's name before the line (COOLTRAINER♀:, POKéMANIAC:): the name is cut at the colon.
    if (now && !waitingNow && host.session) battleWaits.push(norm(host.session.screen.cells.slice(13 * 20, 17 * 20).join('')).replace(/│/g, '').replace(/^[^:]*:/, ''));
    waitingNow = now;
    tick(battleButtons());
    if (host.state === 'transition') await new Promise<void>(resolve => setImmediate(resolve)); else await Promise.resolve();
  }
  return { intro, enemy, opponent, battleWaits, T0: frameNow(), watch };
}

/** Walks until a wild Pokémon appears: encounters are on only for the step, and every Random is 0, so the first step that may meet
 *  one does, and it is the table's first slot. */
async function meetWild(floor: Floor, from: [number, number], dir: Direction, party: ReturnType<typeof mon>[]): Promise<void> {
  host.playerParty.length = 0;
  await world(floor, from[0], from[1], party);
  settleOverworld();
  // Turning on the spot can meet one too, so encounters are off until the step has begun: the battle is then on the square it ends on.
  for (let frame = 0; frame < 60 && !host.player.isMoving; frame++) { tick([dir]); await Promise.resolve(); }
  debugSwitches.noEncounters = false; host.ow.encounterCooldown = 0; pinOverworldRandom(0);
  for (let frame = 0; frame < 600 && host.state !== 'battle'; frame++) { tick([dir]); await Promise.resolve(); }
  unpinOverworldRandom(); debugSwitches.noEncounters = true;
  expect(host.state, 'a wild Pokémon appears').toBe('battle');
}
/** Ticks until the named map is loaded and the overworld is back (a warp's load is async). */
async function runUntilMap(name: string, limit = 3000): Promise<void> {
  for (let frame = 0; frame < limit && (host.gameMap.mapData?.name !== name || host.state !== 'overworld' || host.fade !== 0); frame++) { tick(); await Promise.resolve(); }
}

// ---- Setup -------------------------------------------------------------------------------------------------------------

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); resetGameLoopClock();
  debugSwitches.noEncounters = true;
  restoreStatusFlags1(0); resetMiscFlags(); restoreMapScripts({});
  for (const flag of getAllFlags()) if (flag.includes('VICTORY_ROAD')) clearFlag(flag);
  setJoyIgnore('none'); setStrengthActive(false); disablePikachuFollowing();
  defeatedSet().clear(); initializeToggleableObjectFlags(); host.bag.items = [];
  installMemoryStorage();
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  unpinOverworldRandom();
  enablePikachuFollowing();
  setWalkBikeSurfState(0);
  host.reset();
  vi.restoreAllMocks();
});

// ---- §21.9 item 4: the whole walk on foot -----------------------------------------------------------------------------

it('the walk on foot: Route 23 (4,32) to 3F (21,15), STRENGTH from the party menu on each floor, each door shut before its switch and open after, no trainer met', async () => {
  enablePikachuFollowing(); await world('Route23', 4, 32, [LEAD()]);
  settleOverworld();
  await move('up', ['VictoryRoad1F', 8, 17]);
  settleOverworld();
  expect(doorBlocks('VictoryRoad1F'), '1F: the door is shut before its switch').toEqual(doorsShut('VictoryRoad1F'));
  useStrengthFromMenu();
  const leg1 = await runRoute(LEG_1F);
  expect([leg1.steps, leg1.pushes], '1F to the switch: pushes and steps').toEqual([39, 18]);
  settleOverworld();
  expect(hasFlag(SWITCH_1F), '1F: the switch is on').toBe(true);
  expect(doorBlocks('VictoryRoad1F'), '1F: the door is open after its switch').toEqual(doorsOpen('VictoryRoad1F'));
  const leg2 = await runRoute(TO_2F);
  expect(at(), 'on 2F at (0,8)').toEqual(['VictoryRoad2F', 0, 8]);
  expect(isStrengthActive(), 'STRENGTH goes off on the map change').toBe(false);
  expect(doorBlocks('VictoryRoad2F'), '2F: both doors shut at the arrival').toEqual(doorsShut('VictoryRoad2F'));
  useStrengthFromMenu();
  const leg3 = await runRoute(LEG_2F);
  expect([leg3.steps, leg3.pushes], '2F to its switch: pushes and steps').toEqual([19, 5]);
  settleOverworld();
  expect(hasFlag(SWITCH_2F_FIRST), '2F: the first switch is on').toBe(true);
  expect(doorBlocks('VictoryRoad2F'), '2F: the first door is open, the second shut').toEqual([0x15, 0x25]);
  const leg4 = await runRoute(TO_3F);
  expect([leg4.steps, leg4.pushes], '2F to 3F: steps').toEqual([74 - 19, 0]);
  expect(at(), 'on 3F at (23,7)').toEqual(['VictoryRoad3F', 23, 7]);
  expect(doorBlocks('VictoryRoad3F'), '3F: the door is shut before its switch').toEqual(doorsShut('VictoryRoad3F'));
  useStrengthFromMenu();
  const leg5 = await runRoute(LEG_3F);
  expect([leg5.steps, leg5.pushes], '3F to its switch: pushes and steps').toEqual([40, 27]);
  settleOverworld();
  expect(hasFlag(SWITCH_3F), '3F: the switch is on').toBe(true);
  expect(doorBlocks('VictoryRoad3F'), '3F: the door is open after its switch').toEqual(doorsOpen('VictoryRoad3F'));
  const leg6 = await runRoute(THROUGH_DOOR);
  expect([leg6.steps, leg6.pushes], 'through the door: steps, no push').toEqual([86, 0]);
  expect(at(), 'on 3F at (21,15), next to the last boulder').toEqual(['VictoryRoad3F', 21, 15]);
  expect(doorBlocks('VictoryRoad3F'), '3F: the door stays open').toEqual(doorsOpen('VictoryRoad3F'));
  const legs = [leg1, leg2, leg3, leg4, leg5, leg6];
  expect([legs.reduce((sum, leg) => sum + leg.steps, 0), legs.reduce((sum, leg) => sum + leg.pushes, 0)], 'the whole walk: steps and pushes of §21.7').toEqual([291, 50]);
  expect(defeatedSet().size, 'no trainer beaten: none was met').toBe(0);
});

// ---- §21.9 item 5: the three switches, tick by tick (§21.5's first table) -----------------------------------------------

/** A 2F load from the Route 23 side: the reset hides the third boulder (§21.1 trap 12), so a test that starts here does too. */
async function load2F(x: number, y: number): Promise<void> {
  hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
  await world('VictoryRoad2F', x, y, [LEAD()]);
  settleOverworld();
}
const LEG_1F_PREFIX = LEG_1F.replace(/ pD1$/, '');
const LEG_2F_FIRST_PREFIX = 'D1 R1 D2 R1 D2 R2 pD1 D1 R1 D1 pL1 U1 L2 pD1 D1 R1 D1 pL1 L1';
const LEG_3F_PREFIX = LEG_3F.replace(/ pR1$/, '');

it('1F: the switch on the 18th push from (17,11): the event at S+2, the door drawn at S+4 for 14 ticks, the dust from S+50 to S+82, the boulder one pixel along through the redraw', async () => {
  await world('VictoryRoad1F', 8, 17, [LEAD()]);
  settleOverworld();
  useStrengthFromMenu();
  await runRoute(LEG_1F_PREFIX);
  expect(at(), 'the 18th push is from (17,11)').toEqual(['VictoryRoad1F', 17, 11]);
  const watch = watchWrites();
  const t = await timedPush('down', SWITCH_1F, watch, [4, 6]);
  settleOverworld();
  expect({ event: fromS(t, t.event), door: fromS(t, t.writeAt), drawn: t.writeDrawn, redraw: fromS(t, t.redraw), redrawEnd: fromS(t, t.redrawEnd),
    dust: fromS(t, t.dust), dustEnd: fromS(t, t.dustEnd) }, '1F, from S').toEqual({ event: 2, door: 4, drawn: true, redraw: 4, redrawEnd: 18, dust: 50, dustEnd: 82 });
  const redrawn = t.trace.filter(([, state]) => state === 'map_block_redraw').map(([, , pixels]) => pixels);
  expect(redrawn, 'the boulder stands one pixel along through the 14 ticks of the redraw').toEqual(Array(14).fill(1));
  expect(doorBlock(4, 6), 'the door is open').toBe(0x1d);
});

it('2F, the first switch from (3,16): the event at S+2, the door at S+4 out of range and not drawn, the dust from S+36 to S+68', async () => {
  await load2F(0, 8);
  useStrengthFromMenu();
  await runRoute(LEG_2F_FIRST_PREFIX);
  expect(at(), 'the 5th push is from (3,16)').toEqual(['VictoryRoad2F', 3, 16]);
  const watch = watchWrites();
  const t = await timedPush('left', SWITCH_2F_FIRST, watch, [3, 4]);
  settleOverworld();
  expect({ event: fromS(t, t.event), door: fromS(t, t.writeAt), drawn: t.writeDrawn, redraw: fromS(t, t.redraw), dust: fromS(t, t.dust),
    dustEnd: fromS(t, t.dustEnd) }, '2F first, from S').toEqual({ event: 2, door: 4, drawn: false, redraw: null, dust: 36, dustEnd: 68 });
  expect(doorBlock(3, 4), 'the door is open').toBe(0x15);
});

it('3F, the switch from (1,5): the event at S+68 with the dust, the door at S+70 out of range and not drawn, the dust from S+36 to S+68', async () => {
  await world('VictoryRoad3F', 23, 7, [LEAD()]);
  settleOverworld();
  useStrengthFromMenu();
  await runRoute(LEG_3F_PREFIX);
  expect(at(), 'the 27th push is from (1,5)').toEqual(['VictoryRoad3F', 1, 5]);
  const watch = watchWrites();
  const t = await timedPush('right', SWITCH_3F, watch, [3, 5]);
  settleOverworld();
  expect({ event: fromS(t, t.event), door: fromS(t, t.writeAt), drawn: t.writeDrawn, redraw: fromS(t, t.redraw), dust: fromS(t, t.dust),
    dustEnd: fromS(t, t.dustEnd) }, '3F, from S').toEqual({ event: 68, door: 70, drawn: false, redraw: null, dust: 36, dustEnd: 68 });
  expect(doorBlock(3, 5), 'the door is open').toBe(0x1d);
});

it('2F, the second switch from (11,16), a boulder brought to (10,16) beside it: like 1F, the event at S+2, the door drawn at S+4, the dust from S+50 to S+82', async () => {
  showObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
  await world('VictoryRoad2F', 22, 16, [LEAD()]);
  settleOverworld();
  useStrengthFromMenu();
  await runRoute('D1 R2 U1 (pL1 L1)x13');
  expect(at(), 'the boulder is beside the switch and the player is at (11,16)').toEqual(['VictoryRoad2F', 11, 16]);
  const watch = watchWrites();
  const t = await timedPush('left', SWITCH_2F_SECOND, watch, [11, 7]);
  settleOverworld();
  expect({ event: fromS(t, t.event), door: fromS(t, t.writeAt), drawn: t.writeDrawn, redraw: fromS(t, t.redraw), redrawEnd: fromS(t, t.redrawEnd),
    dust: fromS(t, t.dust), dustEnd: fromS(t, t.dustEnd) }, '2F second, from S').toEqual({ event: 2, door: 4, drawn: true, redraw: 4, redrawEnd: 18, dust: 50, dustEnd: 82 });
  expect(doorBlock(11, 7), 'the door is open').toBe(0x1d);
});

// ---- The player on a switch (§21.1 trap 10): every land step leaves hSpriteIndex at 0, the player's slot, which is on no square ------

for (const strength of [false, true]) for (const [floor, from, dir, square] of [
  ['VictoryRoad1F', [17, 12], 'down', [17, 13]], ['VictoryRoad2F', [2, 16], 'left', [1, 16]],
  ['VictoryRoad2F', [10, 16], 'left', [9, 16]], ['VictoryRoad3F', [2, 5], 'right', [3, 5]],
] as const) {
  it(`walking over the switch on ${floor} (${square.join(',')}) with STRENGTH ${strength ? 'on' : 'off'} presses nothing: no event, no door`, async () => {
    if (floor === 'VictoryRoad2F') hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
    await world(floor, from[0], from[1], [LEAD()]);
    settleOverworld();
    setStrengthActive(strength);
    const watch = watchWrites();
    await move(dir, [floor, ...square]);
    settleOverworld();
    pressTrigger(); // A on the switch, with nothing in front of the player
    settleOverworld();
    expect([hasFlag(SWITCH_1F), hasFlag(SWITCH_2F_FIRST), hasFlag(SWITCH_2F_SECOND), hasFlag(SWITCH_3F)], 'no switch is on').toEqual([false, false, false, false]);
    expect([watch.writes, doorBlocks(floor)], 'no door is written').toEqual([[], doorsShut(floor)]);
    await move(({ up: 'down', down: 'up', left: 'right', right: 'left' } as const)[dir], [floor, ...from]);
    settleOverworld();
    expect([watch.writes, doorBlocks(floor)], 'nor after stepping off it').toEqual([[], doorsShut(floor)]);
  });
}

// ---- §21.9 item 6: the doors on a map load (§21.5's second table) -------------------------------------------------------

const TWO_F_DOORS: [number, number, number][] = [[3, 4, 0x15], [11, 7, 0x1d], [3, 4, 0x15], [11, 7, 0x1d]];
const ON_LOAD: { name: string; floor: Floor; at: [number, number]; events: string[]; writes: [number, number, number][]; drawn: string[] }[] = [
  { name: '1F (8,17)', floor: 'VictoryRoad1F', at: [8, 17], events: [SWITCH_1F], writes: [[4, 6, 0x1d]], drawn: ['4,6'] },
  { name: '1F (9,17)', floor: 'VictoryRoad1F', at: [9, 17], events: [SWITCH_1F], writes: [[4, 6, 0x1d]], drawn: ['4,6'] },
  { name: '1F (1,1)', floor: 'VictoryRoad1F', at: [1, 1], events: [SWITCH_1F], writes: [[4, 6, 0x1d]], drawn: [] },
  { name: '2F (0,8)', floor: 'VictoryRoad2F', at: [0, 8], events: [SWITCH_2F_FIRST, SWITCH_2F_SECOND], writes: TWO_F_DOORS, drawn: ['3,4', '3,4'] },
  { name: '2F (29,7)', floor: 'VictoryRoad2F', at: [29, 7], events: [SWITCH_2F_FIRST, SWITCH_2F_SECOND], writes: TWO_F_DOORS, drawn: ['3,4', '3,4'] },
  { name: '2F (29,8)', floor: 'VictoryRoad2F', at: [29, 8], events: [SWITCH_2F_FIRST, SWITCH_2F_SECOND], writes: TWO_F_DOORS, drawn: ['3,4', '3,4'] },
  { name: '2F (23,7)', floor: 'VictoryRoad2F', at: [23, 7], events: [SWITCH_2F_FIRST, SWITCH_2F_SECOND], writes: TWO_F_DOORS, drawn: ['3,4', '3,4'] },
  { name: '2F (27,7)', floor: 'VictoryRoad2F', at: [27, 7], events: [SWITCH_2F_FIRST, SWITCH_2F_SECOND], writes: TWO_F_DOORS, drawn: ['3,4', '3,4'] },
  { name: '2F (25,14)', floor: 'VictoryRoad2F', at: [25, 14], events: [SWITCH_2F_FIRST, SWITCH_2F_SECOND], writes: TWO_F_DOORS, drawn: ['11,7', '11,7'] },
  { name: '2F (1,1)', floor: 'VictoryRoad2F', at: [1, 1], events: [SWITCH_2F_FIRST, SWITCH_2F_SECOND], writes: TWO_F_DOORS, drawn: [] },
  { name: '3F (23,7)', floor: 'VictoryRoad3F', at: [23, 7], events: [SWITCH_3F], writes: [[3, 5, 0x1d]], drawn: ['3,5'] },
  { name: '3F (26,8)', floor: 'VictoryRoad3F', at: [26, 8], events: [SWITCH_3F], writes: [[3, 5, 0x1d]], drawn: ['3,5'] },
  { name: '3F (27,15)', floor: 'VictoryRoad3F', at: [27, 15], events: [SWITCH_3F], writes: [[3, 5, 0x1d]], drawn: [] },
  { name: '3F (2,0)', floor: 'VictoryRoad3F', at: [2, 0], events: [SWITCH_3F], writes: [[3, 5, 0x1d]], drawn: [] },
];
for (const row of ON_LOAD) {
  it(`loading ${row.name} with its switches on: the open doors are written, in order, and drawn ${row.drawn.length} times`, async () => {
    for (const event of row.events) setFlag(event);
    const watch = watchWrites();
    if (row.floor === 'VictoryRoad2F') hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
    await world(row.floor, row.at[0], row.at[1], [LEAD()]);
    settleOverworld();
    expect([watch.writes.map(w => [w.x, w.y, w.block]), watch.redraws()], `${row.name}, the switches on`).toEqual([row.writes, row.drawn]);
  });
}
for (const [floor, x, y] of [['VictoryRoad1F', 8, 17], ['VictoryRoad2F', 0, 8], ['VictoryRoad3F', 23, 7]] as const) {
  it(`loading ${floor} (${x},${y}) with its switches off: no door is written and nothing is drawn`, async () => {
    const watch = watchWrites();
    if (floor === 'VictoryRoad2F') hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
    await world(floor, x, y, [LEAD()]);
    settleOverworld();
    expect([watch.writes.length, watch.starts.length], `${floor} with its switches off`).toEqual([0, 0]);
  });
}
it('loading 2F clears 1F\'s switch: the switch is on at 1F, and after the load it is off and 2F\'s doors are as they were', async () => {
  setFlag(SWITCH_1F);
  await load2F(0, 8);
  expect([hasFlag(SWITCH_1F), doorBlocks('VictoryRoad2F')]).toEqual([false, doorsShut('VictoryRoad2F')]);
});

// ---- §21.9 item 7: after the battles (§21.5's third table) --------------------------------------------------------------

it('a 1F trainer battle won from (9,5) with the switch on: the door is written at +2 and +4 after the battle, and nothing is drawn', async () => {
  setFlag(SWITCH_1F);
  const { T0, watch } = await fightTrainer(VR_TRAINERS[0]!);
  settleOverworld();
  expect(watch.writes.map(w => [w.x, w.y, w.block, w.frame - T0, w.redraw]), 'the writes after the battle, from its return')
    .toEqual([[4, 6, 0x1d, 2, false], [4, 6, 0x1d, 4, false]]);
  expect([watch.starts, at()]).toEqual([[], ['VictoryRoad1F', 9, 5]]);
});
it('a 2F trainer battle won from (11,9) with both switches on: the doors are drawn at +2, +16, +32 and +46, the far one written beside each', async () => {
  setFlag(SWITCH_2F_FIRST); setFlag(SWITCH_2F_SECOND);
  hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
  const { T0, watch } = await fightTrainer(VR_TRAINERS[2]!, [11, 9]);
  settleOverworld();
  // The brief gives the order and the drawn ticks; a silent write comes when the redraw before it ends (measured, see notes/442 §22).
  const writes = watch.writes.map(w => [w.x, w.y, w.block, w.frame - T0, w.redraw]);
  expect(writes.map(w => w.slice(0, 3)), 'the writes after the battle, in order').toEqual(
    [[3, 4, 0x15], [11, 7, 0x1d], [3, 4, 0x15], [11, 7, 0x1d], [3, 4, 0x15], [11, 7, 0x1d], [3, 4, 0x15], [11, 7, 0x1d]]);
  expect(writes.filter(w => w[4]).map(w => w[3]), 'the ticks at which (3,4) is drawn').toEqual([2, 16, 32, 46]);
  expect(writes.filter(w => !w[4]).every(w => w[0] === 11), 'only (11,7) is written without a redraw').toBe(true);
});
it('a 3F trainer battle won from (9,13) with the switch on: the door is drawn at +2 and again at +18', async () => {
  setFlag(SWITCH_3F);
  const { T0, watch } = await fightTrainer(VR_TRAINERS[8]!, [9, 13]);
  settleOverworld();
  expect(watch.writes.map(w => [w.x, w.y, w.block, w.frame - T0, w.redraw]), 'the writes after the battle, from its return')
    .toEqual([[3, 5, 0x1d, 2, true], [3, 5, 0x1d, 18, true]]);
});
for (const [label, floor, from, dir, square, switches, drawn] of [
  ['1F (7,16)', 'VictoryRoad1F', [8, 16], 'left', [7, 16], [SWITCH_1F], ['4,6']],
  ['2F (1,10), the first switch only', 'VictoryRoad2F', [1, 11], 'up', [1, 10], [SWITCH_2F_FIRST], ['3,4', '3,4']],
  ['3F (10,7)', 'VictoryRoad3F', [10, 8], 'up', [10, 7], [SWITCH_3F], ['3,5']],
] as const) {
  it(`a wild battle at ${label}: the doors after it, as the table says`, async () => {
    for (const event of switches) setFlag(event);
    if (floor === 'VictoryRoad2F') hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
    await meetWild(floor, from as [number, number], dir as Direction, [mon(150, 100)]);
    expect(at()).toEqual([floor, ...square]);
    const watch = watchWrites();
    for (let frame = 0; frame < 20000 && host.state === 'battle'; frame++) tick(frameNow() % 8 < 2 ? ['a'] : []);
    settleOverworld();
    expect(watch.redraws(), 'the doors drawn after the battle').toEqual(drawn);
  });
}
it('a wild battle lost on 1F with the switch on: the blackout is an ordinary one, and nothing is drawn', async () => {
  setFlag(SWITCH_1F);
  const weak = mon(25, 2); weak.currentHp = 1;
  await meetWild('VictoryRoad1F', [8, 16], 'left', [weak]);
  const watch = watchWrites();
  for (let frame = 0; frame < 20000 && !(host.state === 'overworld' && at()[0] !== 'VictoryRoad1F'); frame++) {
    tick(frameNow() % 8 < 2 ? ['a'] : []);
    await new Promise<void>(resolve => setImmediate(resolve));
  }
  expect([watch.starts, watch.redraws()], 'nothing is redrawn after the loss').toEqual([[], []]);
  expect([at()[0], hasFlag(SWITCH_1F), host.textBox.active]).toEqual(['PalletTown', true, false]);
});

// ---- §21.9 item 8: the eleven trainers (§21.6's presses) ----------------------------------------------------------------

for (const T of VR_TRAINERS) {
  it(`${T.name} (sight ${T.sight}) sees the player on its far square ${T.far.join(',')}`, async () => {
    await fresh(T.floor, T.far[0], T.far[1], false);
    expect(seenWithin(300), `${T.name} sees ${T.far.join(',')}`).toBe(true);
  });
  if (T.near[0] !== T.far[0] || T.near[1] !== T.far[1]) {
    it(`${T.name} sees the player on its near square ${T.near.join(',')}`, async () => {
      await fresh(T.floor, T.near[0], T.near[1], false);
      expect(seenWithin(300), `${T.name} sees ${T.near.join(',')}`).toBe(true);
    });
  }
  if (T.blind) {
    it(`${T.name} does not see the player on ${T.blind.join(',')}, the square past its sight`, async () => {
      await fresh(T.floor, T.blind![0], T.blind![1], false);
      expect([seenWithin(300), host.state, host.textBox.active], `${T.name} is blind on ${T.blind!.join(',')}`).toEqual([false, 'overworld', false]);
    });
  }
}
for (const T of VR_TRAINERS) {
  it(`${T.name}: class ${T.cls} party ${T.trainerNo}, the first Pokémon ${T.lead[0]} ${T.lead[1]}, ${T.intro} presses at the battle text, 1 at the end text, ${T.after} after the battle when it comes back`, async () => {
    const { intro, enemy, opponent, battleWaits } = await fightTrainer(T);
    expect(shownWholeText(intro.waits, programPages(`${T.text}BattleText`)), `${T.name}: the battle text as shown`).toBe(true);
    expect(opponent, `${T.name}: class and party number`).toEqual([getTrainerClass(T.cls)!.id + 200, T.trainerNo]);
    expect(enemy, `${T.name}: the first Pokémon and its level`).toEqual([speciesInternalId(T.lead[0]), T.lead[1]]);
    expect(host.state, `${T.name}: the battle ends`).toBe('overworld');
    const endPages = programPages(`${T.text}EndBattleText`);
    const endWaits = battleWaits.filter(w => w.length >= 3 && endPages.join('').includes(w));
    expect([T.name, endWaits.length], `${T.name}: presses at the end-of-battle text`).toEqual([T.name, 1]);
    expect(shownWholeText(endWaits, endPages), `${T.name}: the end-of-battle text as shown`).toBe(true);
    expect(defeatedSet().has(`${T.floor}:${T.id}`), `${T.name} is beaten`).toBe(true);
    settleOverworld();
    // Leave the floor by Route 23 and come back: the beaten trainer does not fight again, and talking to it shows the after-battle text.
    await fresh('Route23', 4, 32);
    await fresh(T.floor, T.near[0], T.near[1]);
    expect([seenWithin(200), host.state], `${T.name} after leaving the floor`).toEqual([false, 'overworld']);
    await face(facing(T.near, T.at));
    pressTrigger();
    const after = answerDialogue('none');
    expect([T.name, after.presses], `${T.name}: presses at the after-battle text`).toEqual([T.name, T.after]);
    expect(shownWholeText(after.waits, programPages(`${T.text}AfterBattleText`)), `${T.name}: the after-battle text as shown`).toBe(true);
    expect(host.state, `${T.name}: no second battle`).toBe('overworld');
  });
}

// ---- §21.9 item 9: the eight balls and the two hidden items, once each (the ball's objectId is its map JSON's) -------------

const BALLS_VR: { floor: Floor; objectId: number; item: string; x: number; y: number; beaten?: string }[] = [
  { floor: 'VictoryRoad1F', objectId: 3, item: 'TM43', x: 11, y: 0 },
  { floor: 'VictoryRoad1F', objectId: 4, item: 'RARE_CANDY', x: 9, y: 2 },
  { floor: 'VictoryRoad2F', objectId: 7, item: 'TM17', x: 27, y: 5 },
  { floor: 'VictoryRoad2F', objectId: 8, item: 'FULL_HEAL', x: 18, y: 9 },
  { floor: 'VictoryRoad2F', objectId: 9, item: 'TM05', x: 9, y: 11 },
  { floor: 'VictoryRoad2F', objectId: 10, item: 'GUARD_SPEC', x: 11, y: 0 },
  // The only square beside this ball is (27,5), where the trainer at (28,5) sees the player (the brief's route note): he is beaten first.
  { floor: 'VictoryRoad3F', objectId: 5, item: 'MAX_REVIVE', x: 26, y: 5, beaten: VR_TRAINERS.find(T => T.name === '3F cooltrainer_m1')!.id },
  { floor: 'VictoryRoad3F', objectId: 6, item: 'TM47', x: 7, y: 7 },
];
for (const B of BALLS_VR) {
  it(`${B.floor} ${B.item} at ${B.x},${B.y}: found with no press, bagged, hidden, and not bagged again after a reload`, async () => {
    if (B.beaten) defeatedSet().add(`${B.floor}:${B.beaten}`);
    await approach(B.floor, B.x, B.y);
    const count = host.bag.getCount(B.item);
    expect(isObjectHidden(B.floor, B.objectId), 'shown before the pickup').toBe(false);
    const print = vi.spyOn(TextBox.prototype, 'print');
    pressTrigger();
    const run = runWithoutPress();
    expect(run.closed, `${B.item}: the box closes by itself`).toBe(true);
    expect(printedPrograms(print), 'the text').toEqual(['FoundItemText']);
    expect(run.seen.join(' ')).toContain(norm(getItemName(B.item)));
    expect(host.bag.getCount(B.item), 'bagged').toBe(count + 1);
    expect(isObjectHidden(B.floor, B.objectId), 'hidden').toBe(true);
    await arrive(B.floor);
    expect(isObjectHidden(B.floor, B.objectId), 'hidden after a reload').toBe(true);
    expect(host.overworldDeps().npcs.find(npc => npc.data.objectId === B.objectId)?.hidden, 'not drawn after a reload').toBe(true);
    expect(host.bag.getCount(B.item), 'not bagged twice').toBe(count + 1);
    print.mockRestore();
  });
}
it('a full bag leaves the TM43 ball where it is, with its own text', async () => {
  host.bag.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, i) => ({ id: `ITEM_${i}`, count: 1 }));
  await approach('VictoryRoad1F', 11, 0);
  const print = vi.spyOn(TextBox.prototype, 'print');
  pressTrigger();
  // The cartridge's text ends in `done`, so the display waits for the one press that closes it (§14.6).
  const dialogue = answerDialogue('none');
  expect([printedPrograms(print), dialogue.presses]).toEqual([['NoMoreRoomForItemText'], 1]);
  expect(shownWholeText(dialogue.waits, programPages('NoMoreRoomForItemText')), 'the words as shown').toBe(true);
  expect([isObjectHidden('VictoryRoad1F', 3), host.bag.getCount('TM43'), host.textBox.active]).toEqual([false, 0, false]);
  print.mockRestore();
});

// §21.9 item 9, the hidden ones: found from a square beside them, facing them, once only.
const HIDDEN_VR: { floor: Floor; x: number; y: number; item: string; flag: string }[] = [
  { floor: 'VictoryRoad2F', x: 5, y: 2, item: 'ULTRA_BALL', flag: 'HIDDEN_ITEM_VICTORY_ROAD_2F_ULTRA_BALL' },
  { floor: 'VictoryRoad2F', x: 26, y: 7, item: 'FULL_RESTORE', flag: 'HIDDEN_ITEM_VICTORY_ROAD_2F_FULL_RESTORE' },
];
for (const H of HIDDEN_VR) {
  it(`${H.floor} hidden ${H.item} at ${H.x},${H.y}: found from a square beside it, once only, and not again after a reload`, async () => {
    await approach(H.floor, H.x, H.y);
    const count = host.bag.getCount(H.item);
    expect(hasFlag(H.flag), 'not found yet').toBe(false);
    const print = vi.spyOn(TextBox.prototype, 'print');
    pressTrigger();
    const run = runWithoutPress();
    expect([printedPrograms(print), run.closed], 'the text').toEqual([['FoundHiddenItemText'], true]);
    expect(run.seen.join(' ')).toContain(norm(getItemName(H.item)));
    expect([host.bag.getCount(H.item), hasFlag(H.flag)], 'bagged and flagged').toEqual([count + 1, true]);
    await approach(H.floor, H.x, H.y);
    print.mockClear();
    pressTrigger();
    expect([printedPrograms(print), host.bag.getCount(H.item)], 'once only').toEqual([[], count + 1]);
    print.mockRestore();
  });
}

// ---- §21.9 item 10: the two exits to Route 23 and back, each with its song (251 outside, 231 inside) ----------------------

it('the 1F south door: Route 23 (4,32) up, the switch pushed, down to Route 23 and up again: the songs, the open door and the boulders home', async () => {
  await world('Route23', 4, 32, [LEAD()]);
  settleOverworld();
  expect(song(), 'Route 23 plays 251').toBe(251);
  await move('up', ['VictoryRoad1F', 8, 17]);
  settleOverworld();
  expect(song(), '1F plays 231').toBe(231);
  useStrengthFromMenu();
  await runRoute(LEG_1F);
  expect(hasFlag(SWITCH_1F), 'the switch is on').toBe(true);
  // (8,17) is the exit's own square: stepping onto it from (8,16) is the walk out, so the walk stops beside it.
  await walkTo(8, 16);
  await move('down', ['Route23', 4, 32]);
  settleOverworld();
  expect(song(), 'Route 23 plays 251 again').toBe(251);
  expect(hasFlag(SWITCH_1F), 'the 1F switch stays on outside').toBe(true);
  await move('up', ['VictoryRoad1F', 8, 17]);
  settleOverworld();
  expect([doorBlock(4, 6), boulderHomes('VictoryRoad1F').filter(b => JSON.stringify(b.now) !== JSON.stringify(b.home))],
    'the door is open, and no boulder is off its home').toEqual([0x1d, []]);
});

it('the 2F east door: 2F (28,7) right to Route 23 (14,32): the 2F and 3F switches are off, the 3F boulder shown and the 2F boulder hidden', async () => {
  setFlag(SWITCH_2F_FIRST); setFlag(SWITCH_2F_SECOND); setFlag(SWITCH_3F);
  showObject(TOGGLE.VICTORY_ROAD_2F_BOULDER); hideObject(TOGGLE.VICTORY_ROAD_3F_BOULDER);
  await world('Route23', 14, 32, [LEAD()]);
  settleOverworld();
  await move('up', ['VictoryRoad2F', 29, 7]);
  settleOverworld();
  expect(song(), '2F plays 231').toBe(231);
  await move('left');
  await move('right', ['Route23', 14, 32]);
  settleOverworld();
  expect(song(), 'Route 23 plays 251').toBe(251);
  expect([hasFlag(SWITCH_2F_FIRST), hasFlag(SWITCH_2F_SECOND), hasFlag(SWITCH_3F)], 'the 2F and 3F events after the way out').toEqual([false, false, false]);
  expect([isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER), isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER)], '3F boulder shown, 2F boulder hidden').toEqual([false, true]);
});

// ---- §21.9 item 11: CONTINUE on 2F, BICYCLE, ESCAPE ROPE and DIG ------------------------------------------------------

it('CONTINUE on 2F (1,9) with the first 2F switch and the 1F switch set: the save puts the player back, the doors are as the switches say, and loading 2F has cleared 1F\'s switch', async () => {
  setFlag(SWITCH_2F_FIRST); setFlag(SWITCH_1F);
  await fresh('VictoryRoad2F', 1, 9);
  await continueSavedGame();
  expect([at(), hasFlag(SWITCH_1F), hasFlag(SWITCH_2F_FIRST)], 'the save, and the switches after it').toEqual([['VictoryRoad2F', 1, 9], false, true]);
  expect([doorBlock(3, 4), doorBlock(11, 7)], 'the first 2F door open, the second shut').toEqual([0x15, 0x25]);
});

it('BICYCLE from the bag on 2F: the player rides, and the bicycle is still bagged', async () => {
  await fresh('VictoryRoad2F', 1, 9);
  useBagItemLive('BICYCLE');
  closeMenus();
  expect([getWalkBikeSurfState(), host.bag.getCount('BICYCLE')], 'riding, and the bicycle kept').toEqual([1, 1]);
});

it('ESCAPE ROPE on 2F (1,9): the player is taken to the last blackout map (PalletTown, no Pokémon Center visited), and the rope is used up', async () => {
  await fresh('VictoryRoad2F', 1, 9);
  useBagItemLive('ESCAPE_ROPE');
  await runUntilMap('PalletTown');
  expect([at()[0], host.bag.getCount('ESCAPE_ROPE')], 'the map, and the rope').toEqual(['PalletTown', 0]);
});

it('DIG on 3F (23,6) with a RATTATA that knows it: the player is taken to the last blackout map (PalletTown)', async () => {
  await fresh('VictoryRoad3F', 23, 6);
  const digger = createPokemon('RATTATA', 10)!; digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
  host.playerParty.length = 0; host.playerParty.push(digger);
  setPartyAndBillsSavedMenuItem(0); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tap('a');
  for (let frame = 0; frame < 24; frame++) tick(); tap('a');
  for (let frame = 0; frame < 5; frame++) tick(); tap('a');
  await runUntilMap('PalletTown');
  expect(at()[0], 'the map').toBe('PalletTown');
});

// ---- §21.9 item 12: a direction held through a battle's return, with a boulder in front and STRENGTH on ----------------

it('a direction held through a wild battle\'s return, the boulder at (5,15) beyond the grass at (5,16): the push starts on the second pass', async () => {
  await arrive('VictoryRoad1F');
  if (landPath([5, 17])) await walkTo(5, 17); else await world('VictoryRoad1F', 5, 17, [LEAD()]);
  settleOverworld();
  // A map change clears STRENGTH (item 4 measured it), so it is set once the player is on the floor.
  setStrengthActive(true);
  const boulder = boulderHomes('VictoryRoad1F').find(b => b.home[0] === 5 && b.home[1] === 15);
  expect(boulder, 'the boulder at (5,15)').toBeDefined();
  // As meetWild does: the key is held until the step has begun, and encounters are on for the rest of it (a turn can meet one too).
  // The battle's own presses are A only.
  for (let frame = 0; frame < 60 && !host.player.isMoving; frame++) { tick(['up']); await Promise.resolve(); }
  pinOverworldRandom(0); debugSwitches.noEncounters = false; host.ow.encounterCooldown = 0;
  for (let frame = 0; frame < 600 && host.state !== 'battle'; frame++) { tick(['up']); await Promise.resolve(); }
  unpinOverworldRandom(); debugSwitches.noEncounters = true;
  expect(host.state, 'the wild battle starts, with up held').toBe('battle');
  expect(at(), 'where it starts').toEqual(['VictoryRoad1F', 5, 16]);
  for (let i = 0; i < 20000 && host.state !== 'overworld'; i++) {
    tick(frameNow() % 8 < 2 ? ['a'] : []);
    await new Promise<void>(resolve => setImmediate(resolve));
  }
  expect(host.state, 'the battle ends').toBe('overworld');
  const back = frameNow();
  expect([at(), hasTriedPushingBoulder()], 'back on the grass, the boulder untouched, nothing tried yet').toEqual([['VictoryRoad1F', 5, 16], false]);
  // up is held again from the first overworld frame: the first pass sets the tried bit, and the push starts on a later one.
  let tried = -1, started = -1, moved = -1;
  for (let n = 0; n < 40 && moved < 0; n++) {
    tick(['up']); await Promise.resolve();
    if (tried < 0 && hasTriedPushingBoulder()) tried = frameNow() - back;
    if (started < 0 && isBoulderDustActive()) started = frameNow() - back;
    if (moved < 0 && npcNamed(boulder!.id).mapStepY !== 15) moved = frameNow() - back;
  }
  // The boulder's square changes one pass after TryPushingBoulder's MoveSprite, as in every push.
  expect([tried, started, moved], 'the first pass sets the tried bit, the second one pushes').toEqual([2, 4, 6]);
  settleOverworld();
  expect([npcNamed(boulder!.id).mapStepX, npcNamed(boulder!.id).mapStepY], 'the boulder pushed up to (5,14)').toEqual([5, 14]);
  // A push moves only the boulder: the player stays on the grass (the brief's pR1, one push with the player standing).
  expect(at(), 'the player stays on the grass').toEqual(['VictoryRoad1F', 5, 16]);
});

it('a direction held through a trainer battle\'s return, a boulder in front: EndTrainerBattle takes the first pass, and the push still starts on the second', async () => {
  // cooltrainer_f sees (9,5). No boulder can be next to that square in play without her fighting first, so the test puts one there.
  const T = VR_TRAINERS[0]!;
  await startTrainer(T);
  const boulder = npcNamed('boulder1'); boulder.x = 10 * 16; boulder.y = 5 * 16;
  answerDialogue('none', () => host.state === 'battle');
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) { tick(battleButtons()); await Promise.resolve(); }
  setStrengthActive(true); host.player.direction = 'right';
  for (let i = 0; i < 3000 && host.state !== 'overworld'; i++) { tick(['right']); await new Promise<void>(resolve => setImmediate(resolve)); }
  const back = frameNow();
  let tried = -1, started = -1;
  for (let n = 0; n < 40 && started < 0; n++) {
    tick(['right']); await Promise.resolve();
    if (tried < 0 && hasTriedPushingBoulder()) tried = frameNow() - back;
    if (started < 0 && isBoulderDustActive()) started = frameNow() - back;
  }
  expect([tried, started], 'tried on the first pass, pushed on the second').toEqual([2, 4]);
  settleOverworld();
  expect([boulder.mapStepX, boulder.mapStepY, ...at().slice(1)], 'one square to the right, the player where they stood').toEqual([11, 5, 9, 5]);
});

it('review: 2F wrong push, exit and reenter, solve using square goals', async()=>{
  await load2F(0,8); useStrengthFromMenu();
  await walkTo(4,13); await pushBoulder('down');
  expect(npcNamed('boulder1').mapStepY).toBe(15);
  await walkTo(0,9); await move('up',['VictoryRoad1F',1,1]);
  settleOverworld(); await move('right'); await move('left',['VictoryRoad2F',0,8]); settleOverworld();
  expect(npcNamed('boulder1').mapStepY).toBe(14);
  useStrengthFromMenu();
  for(const [x,y,dir] of [[4,13,'down'],[5,15,'left'],[3,14,'down'],[4,16,'left'],[3,16,'left']] as const){await walkTo(x,y); await pushBoulder(dir);}
  expect(hasFlag(SWITCH_2F_FIRST)).toBe(true); expect(doorBlock(3,4)).toBe(0x15);
});
it('review: ITEMFINDER reaches each hidden item',async()=>{
  for(const [x,y] of [[5,2],[26,7]]){
    await approach('VictoryRoad2F',x!,y!);
    const sound=vi.spyOn(audio,'playSFX'); vi.spyOn(audio,'isSoundFinished').mockReturnValue(true);
    useBagItemLive('ITEMFINDER'); for(let f=0;f<3;f++)tick(); tap('a');
    for(let f=0;f<1200 && sound.mock.calls.filter(([name])=>name==='healing_machine'||name==='purchase').length<8;f++)tick();
    expect(sound.mock.calls.filter(([name])=>name==='healing_machine'||name==='purchase').length).toBe(8);
    closeMenus(); settleOverworld(); sound.mockRestore();
  }
});

for(const [floor,from,dir,flag] of [['VictoryRoad2F',[1,11],'up',SWITCH_2F_FIRST],['VictoryRoad3F',[10,8],'up',SWITCH_3F]] as const){
 it(`review: ${floor} wild loss`,async()=>{
 setFlag(flag); const weak=mon(25,2); weak.currentHp=1;
 if(floor==='VictoryRoad2F')hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
 await meetWild(floor,[...from],dir,[weak]); const watch=watchWrites();
 for(let f=0;f<20000&&!(host.state==='overworld'&&at()[0]!==floor);f++){tick(frameNow()%8<2?['a']:[]);await new Promise<void>(resolve=>setImmediate(resolve));}
 expect(at()[0]).toBe('PalletTown'); expect(watch.starts).toEqual([]); expect(hasFlag(flag)).toBe(true);
 });
}
