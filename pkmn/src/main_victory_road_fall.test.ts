// I1 checkpoint-04b (notes/442 §25.5 items 3-12): 3F's hole, the boulder and the player that fall through it, and MOLTRES, through the
// real main.ts. The helpers are main_victory_road.test.ts's (copied with their comments); the fall's model is main_mansion_fall.test.ts's.

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, row, tick, world } from './test/main_battle_rig';
import * as audio from './audio';
import type { Direction, GameButton } from './core';
import { clearFlag, isBoulderDustActive, getAllFlags, getMapScript, hasFlag, restoreMapScripts, resetMiscFlags, restoreStatusFlags1, setFlag, setStrengthActive, isStrengthActive } from './events';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { hideObject, showObject, initializeToggleableObjectFlags, isToggledOff, TOGGLE } from './overworld/toggleable_objects';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import type { Npc } from './overworld/npc';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { disablePikachuFollowing, enablePikachuFollowing } from './pikachu/pikachu_following';
import { getActiveScript } from './script/script_controller';
import { speciesInternalId, W_TRAINER_NO } from './battle/battle_trainer_party';
import { WILD_BATTLE } from './battle/battle_state';
import { POKEDEX_ORDER } from './battle/battle_state';
import { A } from './battle/battle_state';
import { GameMap } from './overworld/map';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import * as input from './input';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { step } from './test/route7_route8_test_helpers';
import { MOLTRES as MOLTRES_ROW } from './story/standing_pokemon';

// ---- Copied from main_victory_road.test.ts (the live walk tests), with their comments --------------------------------------

type Floor = 'VictoryRoad1F' | 'VictoryRoad2F' | 'VictoryRoad3F';
const DIRS: Record<string, Direction> = { U: 'up', D: 'down', L: 'left', R: 'right' };
const DELTA: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const mapName = (): string => host.gameMap.mapData?.name ?? '';
const norm = (s: string) => s.replace(/<[^>]*>/g, '').replace(/[\s\f▼]+/g, '');
const text = (): string => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const doorBlock = (x: number, y: number) => host.gameMap.getBlock(x, y);
const defeatedSet = () => (host as unknown as { defeatedTrainers: Set<string> }).defeatedTrainers;
const commandType = () => { const script = getActiveScript(); return script ? script.commands[script.index]?.type : undefined; };
const quiet = () => [host.state, host.textBox.active, getActiveScript(), host.ow.engagedNpc] as const;
const LEAD = () => mon(25, 100);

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
  const startX = boulder.x, startY = boulder.y, from: [number, number] = [boulder.mapStepX, boulder.mapStepY];
  const t: Timing = { S: -1, event: -1, writeAt: -1, writeDrawn: false, redraw: -1, redrawEnd: -1, dust: -1, dustEnd: -1, trace: [] };
  for (let i = 0; i < 800 && t.dustEnd < 0; i++) {
    tick(t.dust < 0 ? [dir] : []); // the key is let go when the dust starts: a held key walks the player on after it
    const now = frameNow();
    if (t.S < 0 && (boulder.mapStepX !== from[0] || boulder.mapStepY !== from[1])) t.S = now;
    if (t.S < 0) continue;
    t.trace.push([now, host.state, Math.abs(boulder.x - startX) + Math.abs(boulder.y - startY)]);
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


/** Ticks until the named map is loaded and the overworld is back (a warp's load is async). */
async function runUntilMap(name: string, limit = 3000): Promise<void> {
  for (let frame = 0; frame < limit && (host.gameMap.mapData?.name !== name || host.state !== 'overworld' || host.fade !== 0); frame++) { tick(); await Promise.resolve(); }
}


// ---- Setup -------------------------------------------------------------------------------------------------------------

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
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


// ---- Constants and the fall's model ------------------------------------------------------------------------------------------

const live = host as typeof host & { escapeRopePending: Promise<void> | null; warpTransition: { pending: Promise<void> | null } | null;
  lastBlackoutWarp?: { destMap: string; destWarpId: number } };
const SWITCH_3F_HOLE = 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2';
const DEX_MOLTRES_CRY = POKEDEX_ORDER.indexOf(146) + 1;
const BOULDER_4 = 'boulder4';
const BICYCLE_ON = 1;

/** One tick with `keys`, then the promise chains a load or a transition needs (main_articuno.test.ts's waitFor, for one tick). */
async function frame(keys: GameButton[] = []): Promise<void> {
  tick(keys);
  await Promise.resolve(); await Promise.resolve();
  const pending = live.escapeRopePending ?? live.warpTransition?.pending ?? null;
  if (pending) await pending;
  await Promise.resolve(); await Promise.resolve();
}
type Tick = { frame: number; state: string; map: string | undefined; at: [number, number]; facing: string; moving: boolean; text: boolean };
function seen(): Tick {
  return { frame: frameNow(), state: host.state, map: mapName(), at: [host.player.mapStepX, host.player.mapStepY],
    facing: host.player.direction, moving: host.player.isMoving, text: host.textBox.active };
}
/** The step onto the hole: `dir` is held until the player's square becomes (23,15). P is that tick. From P the keys are `held`, and the
 *  ticks are recorded until the overworld is back on 2F: the landing is the first overworld tick on that map. Then `window` ticks more
 *  without keys, so that the doors written after the landing are in the record. */
async function fallStep(dir: Direction, held: GameButton[] = [], window = 0): Promise<{ P: number; ticks: Tick[] }> {
  let P = -1;
  for (let i = 0; i < 120 && P < 0; i++) {
    await frame([dir]);
    if (at().join() === 'VictoryRoad3F,23,15') P = frameNow();
  }
  expect(P, `the step ${dir} reaches the hole`).toBeGreaterThan(-1);
  const ticks: Tick[] = [];
  for (let i = 0; i < 600; i++) {
    await frame(held);
    ticks.push(seen());
    if (host.state === 'overworld' && mapName() === 'VictoryRoad2F') break;
  }
  expect(mapName(), 'the fall lands on 2F').toBe('VictoryRoad2F');
  for (let i = 0; i < window; i++) { await frame(); ticks.push(seen()); }
  return { P, ticks };
}
/** The tick, relative to P, of the first recorded tick that satisfies `done`, or null. */
const after = (P: number, ticks: Tick[], done: (t: Tick) => boolean): number | null => {
  const hit = ticks.find(done);
  return hit ? hit.frame - P : null;
};
/** Runs the walk on 3F to the square beside the hole, the way the walk test does (push, then steps). */
async function pushToHole(): Promise<Timing> {
  const watch = watchWrites();
  const t = await timedPush('right', SWITCH_3F_HOLE, watch);
  settleOverworld();
  return t;
}
/** The state the walk leaves before the hole: 1F's, 2F's first and 3F's switches on (main_victory_road's walk runs them for real), 3F
 *  loaded on (21,15) with STRENGTH from the party menu. 2F's third boulder is hidden, as Route 23's reset leaves it. */
async function beforeHole(secondSwitch = false): Promise<void> {
  setFlag(SWITCH_1F); setFlag(SWITCH_2F_FIRST); setFlag(SWITCH_3F);
  if (secondSwitch) setFlag(SWITCH_2F_SECOND);
  hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
  await world('VictoryRoad3F', 21, 15, [LEAD()]);
  settleOverworld();
  useStrengthFromMenu();
}
/** The overworld is free: no text, no script, no held key, no join-ignore. */
function assertFree(): void {
  expect([host.state, host.player.isMoving, getActiveScript(), joyIgnore(), host.textBox.active], 'input is free').toEqual(['overworld', false, null, 'none', false]);
}

// ---- §25.5 item 3: the boulder into the hole (§25.3's first table), then the step and the fall (its second) ----------------------

it('3: the boulder into the hole, tick by tick (S+36 dust, S+68 dust ends with the event, toggles and control), then the step onto the hole and the fall (P+2, P+30, P+145, P+147), the song unchanged', async () => {
  await beforeHole();
  expect(doorBlocks('VictoryRoad3F'), '3F: the door is open from the walk').toEqual(doorsOpen('VictoryRoad3F'));
  const watch = watchWrites();
  const t = await timedPush('right', SWITCH_3F_HOLE, watch);
  expect({ event: fromS(t, t.event), dust: fromS(t, t.dust), dustEnd: fromS(t, t.dustEnd) }, 'the drop, from S').toEqual({ event: 68, dust: 36, dustEnd: 68 });
  settleOverworld();
  expect([npcNamed(BOULDER_4).hidden, isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER), isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER), hasFlag(SWITCH_3F_HOLE), at()],
    'after the drop: hidden, $7c off, $60 on, the event set, the player still on (21,15)').toEqual([true, true, false, true, ['VictoryRoad3F', 21, 15]]);
  await move('right', ['VictoryRoad3F', 22, 15]);
  settleOverworld();
  expect(hasFlag(SWITCH_3F), 'the walk switch still on').toBe(true);
  const music = audio.getBattleAudioEngines().music;
  expect(music.isPlaying(), 'the cave\'s song is playing').toBe(true);
  const [starts, stops] = [vi.spyOn(music, 'play'), vi.spyOn(music, 'stop')];
  const { P, ticks } = await fallStep('right', [], 240);
  const write = watch.writes.find(w => w.x === 3 && w.y === 4);
  const timing = { begins: after(P, ticks, k => k.state === 'escape_rope'), loaded: after(P, ticks, k => k.map === 'VictoryRoad2F'),
    onSquare: after(P, ticks, k => k.map === 'VictoryRoad2F' && k.at.join() === '22,16'),
    facingDown: after(P, ticks, k => k.map === 'VictoryRoad2F' && k.facing === 'down'),
    control: after(P, ticks, k => k.map === 'VictoryRoad2F' && k.state === 'overworld'),
    door34: write ? write.frame - P : null, drawn: write?.redraw ?? null, doorsDrawn: watch.redraws() };
  expect([...at(), npcNamed('boulder3').mapStepX, npcNamed('boulder3').mapStepY, npcNamed('boulder3').hidden], 'on 2F (22,16), the boulder at (23,16)').toEqual(['VictoryRoad2F', 22, 16, 23, 16, false]);
  expect([isStrengthActive(), hasFlag(SWITCH_2F_SECOND)], 'STRENGTH is off; the second switch is not on').toEqual([false, false]);
  assertFree();
  // `frame` waits for the load, so it costs no tick: 2F, the square and the facing come on the tick on which the screen is white.
  expect(timing, 'the fall from P, the second table (§25.3)').toEqual({ begins: 2, loaded: 30, onSquare: 30, facingDown: 30, control: 145, door34: 147, drawn: false, doorsDrawn: [] });
  expect([music.isPlaying(), starts.mock.calls.length, stops.mock.calls.length], 'the same song plays on: none started, none stopped').toEqual([true, 0, 0]);
});

// O-61: the player lands facing the way they walked onto the hole, and Pikachu, spawned under them, copies it.
it.each([['right', 22, 15], ['down', 23, 14], ['up', 23, 16]] as const)('the step %s from (%i,%i) onto the hole lands facing the same way', async (dir, x, y) => {
  // From the left the way on is free only once the boulder that stands on (22,15) has fallen.
  if (dir === 'right') { setFlag(SWITCH_3F_HOLE); hideObject(TOGGLE.VICTORY_ROAD_3F_BOULDER); showObject(TOGGLE.VICTORY_ROAD_2F_BOULDER); }
  await world('VictoryRoad3F', x, y, [LEAD()]);
  settleOverworld();
  await fallStep(dir);
  expect([at(), host.player.direction, host.pikachuFollower.direction]).toEqual([['VictoryRoad2F', 22, 16], dir, dir]);
  assertFree();
});

/** The walk to (x, y) one step at a time along landPath's shortest path: returns the path's length, the steps taken. */
async function walkSteps(x: number, y: number): Promise<number> {
  const path = landPath([x, y]);
  expect(path, `a land path to ${x},${y} from ${at().join(',')}`).not.toBeNull();
  for (const dir of path ?? []) await move(dir);
  return path?.length ?? -1;
}
/** Every walk leg in the same order as §25.3's table: its steps and its pushes. */
type Leg = { steps: number; pushes: number };

// ---- §25.5 item 4: the way out on foot, from 3F (21,15) to Route 23 (14,32) --------------------------------------------------

it('4: the way out on foot from 3F (21,15) to Route 23 (14,32): 2+1, 17+14, 16+0, 8+0, 2+0 steps and pushes; STRENGTH from the party menu on 3F and again on 2F; the door (11,7) shut before and open after', async () => {
  await beforeHole();
  const legs: Leg[] = [];
  legs.push(await runRoute('pR1 R1'));
  await fallStep('right', [], 240);
  legs[0] = { steps: legs[0]!.steps + 1, pushes: legs[0]!.pushes };
  expect(legs[0], 'to the hole: steps and pushes').toEqual({ steps: 2, pushes: 1 });
  expect([at(), doorBlocks('VictoryRoad2F'), isStrengthActive()], 'on 2F (22,16), the door (11,7) shut, STRENGTH off').toEqual([['VictoryRoad2F', 22, 16], [0x15, 0x25], false]);
  useStrengthFromMenu();
  legs.push(await runRoute('D1 R2 U1 (pL1 L1)x13 pL1'));
  settleOverworld();
  expect(legs[1], 'the second switch: steps and pushes').toEqual({ steps: 17, pushes: 14 });
  expect([at(), hasFlag(SWITCH_2F_SECOND), doorBlocks('VictoryRoad2F')], 'on (11,16), the second switch on, the door open').toEqual([['VictoryRoad2F', 11, 16], true, [0x15, 0x1d]]);
  legs.push({ steps: await walkSteps(25, 14), pushes: 0 });
  await runUntilMap('VictoryRoad3F');
  expect(at(), 'to 3F: on (27,15)').toEqual(['VictoryRoad3F', 27, 15]);
  expect(legs[2], 'to 3F: steps').toEqual({ steps: 16, pushes: 0 });
  legs.push({ steps: await walkSteps(26, 8), pushes: 0 });
  await runUntilMap('VictoryRoad2F');
  expect([at(), legs[3]], 'to 2F: on (27,7), 8 steps').toEqual([['VictoryRoad2F', 27, 7], { steps: 8, pushes: 0 }]);
  await move('right');
  await move('right', ['Route23', 14, 32]);
  await runUntilMap('Route23');
  expect(at(), 'out: on Route 23 (14,32)').toEqual(['Route23', 14, 32]);
  legs.push({ steps: 2, pushes: 0 }); // the two steps right, both taken above
  expect(legs.reduce((sum, leg) => sum + leg.steps, 0), 'the whole walk: 45 steps').toBe(45);
  expect(legs.reduce((sum, leg) => sum + leg.pushes, 0), 'the whole walk: 15 pushes').toBe(15);
  expect([hasFlag(SWITCH_2F_FIRST), hasFlag(SWITCH_2F_SECOND), hasFlag(SWITCH_3F), hasFlag(SWITCH_3F_HOLE)],
    'Route 23 resets the four events').toEqual([false, false, false, false]);
  assertFree();
});

// ---- §25.5 item 5: the fall without the boulder, on the bicycle, with A and LEFT held, with both of 2F's switches on -----------

it('5a: the fall without the boulder: the hole is stepped on from (23,14) with the first boulder still on (22,15); the event stays clear; 2F\'s third boulder is hidden, so none is at (23,16)', async () => {
  await beforeHole();
  await walkTo(23, 14);
  expect(at(), 'on (23,14), north of the hole').toEqual(['VictoryRoad3F', 23, 14]);
  const { ticks, P } = await fallStep('down');
  expect([at(), hasFlag(SWITCH_3F_HOLE), isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER), npcNamed('boulder3').hidden,
    after(P, ticks, k => k.state === 'escape_rope') !== null], 'the landing on the same square, no event, 3F\'s boulder shown, no boulder at (23,16)').toEqual([
    ['VictoryRoad2F', 22, 16], false, false, true, true]);
  assertFree();
});

it('5b: the fall on the BICYCLE: the player is on foot after the landing and the bicycle stays in the bag', async () => {
  await beforeHole();
  useBagItemLive('BICYCLE');
  closeMenus();
  expect(getWalkBikeSurfState(), 'riding before the drop').toBe(BICYCLE_ON);
  await pushToHole();
  await move('right', ['VictoryRoad3F', 22, 15]);
  const { ticks, P } = await fallStep('right');
  expect([at(), getWalkBikeSurfState(), host.bag.getCount('BICYCLE'), after(P, ticks, k => k.state === 'escape_rope') !== null],
    'on 2F (22,16) on foot, the bicycle kept').toEqual([['VictoryRoad2F', 22, 16], 0, 1, true]);
  assertFree();
});

it('5c: A and LEFT held through the fall and past it: nothing before the control at P+145 (no text, no battle, no move); the held LEFT turns the player at P+149 and walks them, and the held A opens nothing', async () => {
  await beforeHole();
  await pushToHole();
  await move('right', ['VictoryRoad3F', 22, 15]);
  const { P, ticks } = await fallStep('right', ['a', 'left']);
  const control = after(P, ticks, k => k.map === 'VictoryRoad2F' && k.state === 'overworld');
  for (let i = 0; i < 60; i++) { await frame(['a', 'left']); ticks.push(seen()); }
  const landed = ticks.filter(k => k.map === 'VictoryRoad2F');
  expect([ticks.some(k => k.text), ticks.some(k => k.state === 'battle')], 'no text, no battle').toEqual([false, false]);
  expect([control, landed.find(k => k.facing === 'left')!.frame - P, landed.find(k => k.at.join() !== '22,16')!.frame - P],
    'the control, the turn, the first new square').toEqual([145, 149, 163]);
  const [x, y] = landed[landed.length - 1]!.at;
  expect([x < 22, y], 'to the left, along the row of the landing').toEqual([true, 16]);
});

it('5d: with both of 2F\'s switches on, the landing writes (3,4) out of range and draws (11,7) at P+147, and both again at P+161; the player has the pad at P+175', async () => {
  await beforeHole(true);
  const watch = watchWrites();
  await timedPush('right', SWITCH_3F_HOLE, watch);
  settleOverworld();
  await move('right', ['VictoryRoad3F', 22, 15]);
  const { P, ticks } = await fallStep('right', [], 240);
  const writes = watch.writes.filter(w => w.frame >= P).map(w => [w.x, w.y, w.frame - P, w.redraw]);
  expect(writes, 'both doors twice over (§25.3)').toEqual([[3, 4, 147, false], [11, 7, 147, true], [3, 4, 161, false], [11, 7, 161, true]]);
  expect(doorBlocks('VictoryRoad2F'), 'both doors open').toEqual([0x15, 0x1d]);
  const drawing = ticks.filter(k => k.state !== 'overworld' && k.map === 'VictoryRoad2F');
  expect(drawing[drawing.length - 1]!.frame + 1 - P, 'the overworld is back for good').toBe(175);
});

// ---- §25.5 item 6: leave 3F and come back; CONTINUE on 2F after the fall --------------------------------------------------

it('6: after the drop, leaving 3F and coming back keeps 3F\'s boulder gone and 2F\'s third boulder on (23,16); CONTINUE on 2F after the fall keeps both', async () => {
  await beforeHole();
  await pushToHole();
  await world('VictoryRoad2F', 1, 9, [LEAD()]);
  settleOverworld();
  expect(npcNamed('boulder3').hidden, '2F: the third boulder is shown after the drop').toBe(false);
  await world('VictoryRoad3F', 21, 15, [LEAD()]);
  settleOverworld();
  expect([npcNamed(BOULDER_4).hidden, hasFlag(SWITCH_3F_HOLE)], '3F: the boulder is still gone, the event still set').toEqual([true, true]);
  await move('right', ['VictoryRoad3F', 22, 15]);
  await fallStep('right');
  await continueSavedGame();
  expect([host.state, at(), npcNamed('boulder3').hidden, isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER), hasFlag(SWITCH_3F_HOLE)],
    'CONTINUE on 2F (22,16): the third boulder shown, 3F\'s gone, the event set').toEqual(['overworld', ['VictoryRoad2F', 22, 16], false, true, true]);
});

// ---- §25.5 item 7: a second boulder on the hole -------------------------------------------------------------------------------

it('7: a second boulder pushed onto the hole with the event already set falls through nothing: it stays on (23,15), visible, and nobody falls', async () => {
  await beforeHole();
  setFlag(SWITCH_3F_HOLE);
  const watch = watchWrites();
  const t = await timedPush('right', SWITCH_3F_HOLE, watch);
  settleOverworld();
  expect({ dust: fromS(t, t.dust), dustEnd: fromS(t, t.dustEnd) }, 'the push, from S').toEqual({ dust: 36, dustEnd: 68 });
  expect([npcNamed(BOULDER_4).hidden, npcNamed(BOULDER_4).mapStepX, npcNamed(BOULDER_4).mapStepY, isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER),
    isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER), at()],
  'visible on (23,15), 3F\'s toggle unchanged, 2F\'s still off, the player on (21,15)').toEqual([false, 23, 15, false, true, ['VictoryRoad3F', 21, 15]]);
  assertFree();
});

it('7b: on the visit on which the first boulder fell, a second one can\'t be pushed onto the hole: the fallen one is hidden, but it still stands there (trap 2). After 3F is loaded again it can, and it stays there', async () => {
  await beforeHole();
  await pushToHole();
  const second = npcNamed('boulder2');
  second.x = 22 * 16; second.y = 15 * 16; // the test puts it next to the hole, where the first one stood
  for (let i = 0; i < 120; i++) { await frame(['right']); expect(isBoulderDustActive(), 'no push').toBe(false); }
  expect([second.mapStepX, second.mapStepY, at()], 'nothing moved').toEqual([22, 15, ['VictoryRoad3F', 21, 15]]);
  await world('VictoryRoad3F', 21, 15, [LEAD()]);
  settleOverworld();
  setStrengthActive(true);
  // The fallen boulder is home again, still hidden, on (22,15): no boulder gets past it along the row, but one can come down from (23,14).
  const again = npcNamed('boulder2');
  again.x = 23 * 16; again.y = 14 * 16;
  await walkTo(23, 13);
  await timedPush('down', SWITCH_3F_HOLE, watchWrites());
  settleOverworld();
  expect([again.mapStepX, again.mapStepY, again.hidden, npcNamed(BOULDER_4).hidden, at()], 'the second one lies on the hole, visible').toEqual([23, 15, false, true, ['VictoryRoad3F', 23, 13]]);
});

// ---- §25.5 item 8: out to Route 23 and in again -------------------------------------------------------------------------------

it('8: out to Route 23 and in again: the four events clear, 3F\'s boulder is back on its home square (22,15), and 2F\'s third boulder is gone', async () => {
  await beforeHole();
  await pushToHole();
  await move('right', ['VictoryRoad3F', 22, 15]);
  await fallStep('right');
  setFlag(SWITCH_2F_SECOND); // test 4 presses it for real
  await world('VictoryRoad2F', 27, 7, [LEAD()]);
  settleOverworld();
  expect([SWITCH_2F_FIRST, SWITCH_2F_SECOND, SWITCH_3F, SWITCH_3F_HOLE].map(hasFlag), 'the four events are set').toEqual([true, true, true, true]);
  await move('right');
  await move('right', ['Route23', 14, 32]);
  await runUntilMap('Route23');
  expect([hasFlag(SWITCH_2F_FIRST), hasFlag(SWITCH_2F_SECOND), hasFlag(SWITCH_3F), hasFlag(SWITCH_3F_HOLE)], 'the four events are clear').toEqual([false, false, false, false]);
  expect([isToggledOff(TOGGLE.VICTORY_ROAD_3F_BOULDER), isToggledOff(TOGGLE.VICTORY_ROAD_2F_BOULDER)], 'Route 23: 3F\'s shown, 2F\'s hidden').toEqual([false, true]);
  await world('VictoryRoad3F', 21, 15, [LEAD()]);
  settleOverworld();
  expect([npcNamed(BOULDER_4).hidden, npcNamed(BOULDER_4).mapStepX, npcNamed(BOULDER_4).mapStepY], 'in again: 3F\'s boulder on (22,15)').toEqual([false, 22, 15]);
  await world('VictoryRoad2F', 22, 16, [LEAD()]);
  settleOverworld();
  expect(npcNamed('boulder3').hidden, 'in again: none at (23,16) on 2F').toBe(true);
});

// ---- §25.5 item 9: no wild Pokémon on the hole, with the random numbers pinned --------------------------------------------------

it('9: no wild Pokémon on the hole: with the random numbers pinned, the step onto (22,15) brings a battle, and the step onto (23,15) falls (the tile is $22, a CAVERN warp tile)', async () => {
  await beforeHole();
  await pushToHole();
  expect(host.gameMap.getTileAt(46, 31), 'the tile the player stands on is $22 (home/overworld.asm:1297-1299 reads lda_coord 8, 9; warp_tile_ids.asm: CavernWarpTileIDs)').toBe(0x22);
  debugSwitches.noEncounters = false; host.ow.encounterCooldown = 0; pinOverworldRandom(0);
  try {
    for (let i = 0; i < 600 && host.state !== 'battle'; i++) await frame(['right']);
    expect([host.state, at()], 'the step before the hole: a wild battle').toEqual(['battle', ['VictoryRoad3F', 22, 15]]);
    await waitFor(() => host.state === 'overworld' && getActiveScript() === null && !host.textBox.active, battlePress(true));
    expect(host.state, 'the battle ended').toBe('overworld');
    host.ow.encounterCooldown = 0;
    const { P, ticks } = await fallStep('right');
    expect([ticks.some(k => k.state === 'battle'), after(P, ticks, k => k.state === 'escape_rope')], 'the hole: no battle, the fall begins at P+2').toEqual([false, 2]);
  } finally {
    unpinOverworldRandom(); debugSwitches.noEncounters = true;
  }
});

// ---- §25.5 item 10: a load that fails ----------------------------------------------------------------------------------------

it('10: a load that fails on the hole leaves the player on (23,15) with input free; only a step off and back on falls again', async () => {
  await beforeHole();
  await pushToHole();
  await move('right', ['VictoryRoad3F', 22, 15]);
  const missing = vi.spyOn(host.gameMap, 'load').mockRejectedValueOnce(new Error('no such map'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (let i = 0; i < 120 && at().join() !== 'VictoryRoad3F,23,15'; i++) await frame(['right']);
  for (let i = 0; i < 400; i++) await frame();
  expect(missing.mock.calls, 'the first load was asked for').toEqual([['VictoryRoad2F']]);
  expect(at(), 'still on the hole').toEqual(['VictoryRoad3F', 23, 15]);
  assertFree();
  await move('left', ['VictoryRoad3F', 22, 15]);
  await fallStep('right');
  expect(at(), 'the second step onto the hole falls').toEqual(['VictoryRoad2F', 22, 16]);
  assertFree();
});


// ---- The battle helpers (main_articuno.test.ts's, for a wild MOLTRES) -----------------------------------------------------------

const moltresNpc = () => host.overworldDeps().npcs.find(npc => npc.data.objectId === MOLTRES_ROW.object);
const blackoutOn = (): boolean => Boolean((host as unknown as { blackout: unknown }).blackout);
/** A waiting loop that yields to the promise chains a transition uses (main_articuno.test.ts's waitFor). */
async function waitFor(done: () => boolean, press: () => GameButton[] = () => [], limit = 30000): Promise<void> {
  for (let i = 0; i < limit && !done(); i++) {
    tick(press());
    await Promise.resolve(); await Promise.resolve();
    const pending = live.escapeRopePending ?? live.warpTransition?.pending ?? null;
    if (pending) await pending;
    if (host.state === 'transition') await new Promise<void>(resolve => setImmediate(resolve)); // a blackout's fade runs on the real-time clock
    await Promise.resolve(); await Promise.resolve();
  }
  if (!done()) throw new Error(`waitFor: not done after ${limit} frames; state ${host.state}`);
}
/** The battle menu's cursor: FIGHT is the top row's left cell; ITEM and RUN are the bottom row's. */
const cursorOnRun = (): boolean => { const bottom = row(16); return bottom.indexOf('RUN') >= 0 && bottom.indexOf('RUN') - bottom.indexOf('▶') <= 2; };
/** Fights with the first move (A at FIGHT, then A at the move list), or runs (down, right, A on RUN). */
function fightOrRun(run: boolean): GameButton[] {
  if (!run) return ['a'];
  if (cursorOnRun()) return ['a'];
  if (row(14).includes('▶')) return ['down'];
  return ['right'];
}
/** A presses only while a box is open. */
const textPress = (): GameButton[] => host.textBox.active && frameNow() % 8 < 4 ? ['a'] : [];
/** The battle's menu presses; the wild MOLTRES' HP is held at 1 for a win and at 200 for a loss, so no dice can turn the result. */
function battlePress(run: boolean, result: 'won' | 'lost' | null = null): () => GameButton[] {
  return () => {
    const state = host.session?.state;
    if (state && result === 'won' && state.wEnemyMonHP > 1) state.wEnemyMonHP = 1;
    if (state && result === 'lost' && state.wEnemyMonHP < 200) state.wEnemyMonHP = 200;
    if (frameNow() % 4) return [];
    if (row(14).includes('FIGHT') && !host.textBox.active) return fightOrRun(run);
    return ['a'];
  };
}
/** The talk and the closing press (MOLTRES' text, scripts/VictoryRoad2F.asm's VictoryRoad2FMoltresBattleText). Press one talks: the
 *  cry plays with no press, then the box waits. The box must still be waiting, with no battle, after 100 ticks with no press. Press two
 *  closes it, and the battle's transition starts 16 or 17 ticks after press two. Returns the frames of the presses and the transition. */
async function talkAndClose(): Promise<{ talk: number; closing: number; transitionAt: number }> {
  const talk = pressTrigger();
  for (let i = 0; i < 300 && !(host.textBox.active && host.textBox.isWaitingForInput); i++) tick();
  expect(text(), 'the text waits once, after the cry').toContain('Gyaoo');
  for (let i = 0; i < 100; i++) tick(); // no press: the box still waits
  expect([host.textBox.active, host.textBox.isWaitingForInput, host.session], 'still waiting, no battle, with no press').toEqual([true, true, null]);
  const closing = pressTrigger();
  let transitionAt = -1;
  for (let i = 0; i < 300 && transitionAt < 0; i++) { tick(); if (host.state === 'battle_transition') transitionAt = frameNow(); }
  await waitFor(() => host.state === 'battle', () => [], 600);
  return { talk, closing, transitionAt };
}

/** Stands on (10,5) facing MOLTRES, with both of 2F's switches on (the doors open) and 2F's third boulder hidden. */
async function atMoltres(): Promise<void> {
  setFlag(SWITCH_2F_FIRST); setFlag(SWITCH_2F_SECOND);
  hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
  await world('VictoryRoad2F', 10, 5, [LEAD()]);
  settleOverworld();
  await face('right');
}
// ---- §25.5 items 11 and 12: MOLTRES ---------------------------------------------------------------------------------------------

it('11a: the talk with one press: the text and the cry while the box waits, the male trainer music, no battle until the closing press, the battle\'s transition 16 or 17 ticks after it, and a wild MOLTRES at level 50', async () => {
  const cry = vi.spyOn(audio, 'playCry');
  const music = vi.spyOn(audio, 'playMusic');
  await atMoltres();
  const { closing, transitionAt } = await talkAndClose();
  expect(cry, 'the cry of MOLTRES (dex 146)').toHaveBeenCalledWith(DEX_MOLTRES_CRY);
  expect(music, 'the male trainer music').toHaveBeenLastCalledWith('meetmaletrainer');
  expect([host.state, host.session?.state.wIsInBattle, host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel],
    'a wild MOLTRES at level 50').toEqual(['battle', WILD_BATTLE, speciesInternalId('MOLTRES'), 50]);
  expect([16, 17], 'the transition starts 16 or 17 ticks after the closing press').toContain(transitionAt - closing);
  await waitFor(() => host.state === 'overworld' && getActiveScript() === null && !host.textBox.active, battlePress(true));
  expect(host.state, 'run away: back on the overworld').toBe('overworld');
});

it('11b: won: the event is set, MOLTRES is hidden with $5b, script 0 and control; the doors are written after the battle; MOLTRES is gone after a map change and after CONTINUE', async () => {
  await atMoltres();
  const watch = watchWrites();
  await talkAndClose();
  await waitFor(() => host.state !== 'battle', battlePress(false, 'won'));
  const ended = frameNow();
  await waitFor(() => host.state === 'overworld' && !host.textBox.active && getActiveScript() === null && getMapScript('VictoryRoad2F') === 0, textPress);
  expect([hasFlag('EVENT_BEAT_MOLTRES'), moltresNpc()?.hidden, isToggledOff(TOGGLE.MOLTRES), getMapScript('VictoryRoad2F')],
    'won: the event, the sprite and its toggle, script 0').toEqual([true, true, true, 0]);
  const writes = watch.writes.filter(w => w.frame >= ended).map(w => [w.x, w.y, w.redraw]);
  expect(writes, 'after the battle, both doors are written twice, (3,4) drawn and (11,7) out of view').toEqual([[3, 4, true], [11, 7, false], [3, 4, true], [11, 7, false]]);
  expect(doorBlocks('VictoryRoad2F'), 'both doors open').toEqual([0x15, 0x1d]);
  await world('PalletTown', 5, 6, []);
  await world('VictoryRoad2F', 10, 5, [LEAD()]);
  settleOverworld();
  expect(moltresNpc()?.hidden, 'gone after a map change').toBe(true);
  await continueSavedGame();
  expect([host.state, hasFlag('EVENT_BEAT_MOLTRES'), moltresNpc()?.hidden], 'gone after CONTINUE').toEqual(['overworld', true, true]);
});

it('11c: caught with a MASTER BALL: the event is set, MOLTRES is gone, the ball is used up and MOLTRES is in the party', async () => {
  await atMoltres();
  host.bag.items = [{ id: 'MASTER_BALL', count: 1 }];
  await talkAndClose();
  const session = host.session!;
  await waitFor(() => session.textLog.some(entry => entry.label === 'ItemUseBallText05'), () => {
    if (frameNow() % 4) return [];
    if (row(14).includes('FIGHT') && !host.textBox.active) return row(16).includes('▶') ? ['a'] : ['down'];
    return ['a'];
  });
  await waitFor(() => host.state !== 'battle', battlePress(false));
  await waitFor(() => host.state === 'overworld' && getActiveScript() === null && !host.textBox.active && getMapScript('VictoryRoad2F') === 0, textPress);
  expect([hasFlag('EVENT_BEAT_MOLTRES'), moltresNpc()?.hidden, host.bag.items.find(item => item.id === 'MASTER_BALL')]).toEqual([true, true, undefined]);
  expect(host.playerParty.some(member => member.species.name.toUpperCase() === 'MOLTRES'), 'MOLTRES is caught into the party').toBe(true);
});

it('11d: fled: the event is set and MOLTRES is still gone after CONTINUE', async () => {
  await atMoltres();
  await talkAndClose();
  const session = host.session!;
  await waitFor(() => host.state !== 'battle', battlePress(true));
  expect(session.textLog.some(entry => entry.label === 'GotAwayText'), 'the battle ended by running').toBe(true);
  await waitFor(() => host.state === 'overworld' && getActiveScript() === null && !host.textBox.active && getMapScript('VictoryRoad2F') === 0, textPress);
  expect([hasFlag('EVENT_BEAT_MOLTRES'), moltresNpc()?.hidden], 'fled: the event set, MOLTRES hidden').toEqual([true, true]);
  await continueSavedGame();
  expect([host.state, hasFlag('EVENT_BEAT_MOLTRES'), moltresNpc()?.hidden], 'still gone after CONTINUE').toEqual(['overworld', true, true]);
});

it('11e: lost: MOLTRES is still there, the event is clear, script 0 when the blackout begins, and the blackout is the ordinary one to Pallet Town', async () => {
  await atMoltres();
  await talkAndClose();
  let scriptAtBlackout: number | undefined;
  await waitFor(() => { if (blackoutOn() && scriptAtBlackout === undefined) scriptAtBlackout = getMapScript('VictoryRoad2F'); return host.state === 'overworld' && host.gameMap.mapData?.name === 'PalletTown' && host.fade === 0; },
    battlePress(false, 'lost'), 60000);
  expect([hasFlag('EVENT_BEAT_MOLTRES'), isToggledOff(TOGGLE.MOLTRES), scriptAtBlackout], 'lost: the event clear, MOLTRES shown, script 0 at the blackout').toEqual([false, false, 0]);
  expect(live.lastBlackoutWarp?.destMap, 'the last blackout map is Pallet Town').toBe('PalletTown');
});

it('12: MOLTRES lost, then a trainer beaten on 2F: MOLTRES is still there with its event clear, and the trainer\'s event is set', async () => {
  await atMoltres();
  await talkAndClose();
  await waitFor(() => host.state === 'overworld' && host.gameMap.mapData?.name === 'PalletTown' && host.fade === 0, battlePress(false, 'lost'), 60000);
  await fightTrainer(VR_TRAINERS[2]!);
  await waitFor(() => host.state === 'overworld' && getActiveScript() === null && !host.textBox.active && getMapScript('VictoryRoad2F') === 0, textPress);
  expect([defeatedSet().has('VictoryRoad2F:hiker'), hasFlag('EVENT_BEAT_MOLTRES'), isToggledOff(TOGGLE.MOLTRES), getMapScript('VictoryRoad2F')],
    'the hiker is beaten; MOLTRES is untouched').toEqual([true, false, false, 0]);
});
