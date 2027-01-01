import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Direction } from './core';
import * as audio from './audio';
import { clearFlag, hasFlag, setFlag } from './events';
import { getActiveScript } from './script/script_controller';
import { createPokemon } from './battle/data';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { GameMap } from './overworld/map';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { A } from './battle/battle_state';
import { W_TRAINER_NO, speciesInternalId } from './battle/battle_trainer_party';
import { getTrainerClass } from './battle/trainer_ai';
import { TextBox } from './text/textbox';
import { BAG_ITEM_CAPACITY, getItemName } from './items';
import { initializeToggleableObjectFlags, isObjectHidden } from './overworld/toggleable_objects';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { setWalkBikeSurfState } from './overworld/bicycle';
import { getSpriteIndex } from './overworld/sprite_index';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';

// H2 checkpoint-03a: the Pokémon Mansion through the real main.ts, holding keys like a player.
type TextOp = { op: string; text?: string; program?: string };
const PROGRAMS = JSON.parse(readFileSync('static/text_programs.json', 'utf8')).programs as Record<string, TextOp[]>;
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const norm = (s: string) => s.replace(/<[^>]*>/g, '').replace(/[\s\f▼]+/g, '');
const doorBlock = (x: number, y: number) => host.gameMap.getBlock(x, y);
const commandType = () => { const script = getActiveScript(); return script ? script.commands[script.index]?.type : undefined; };
const switchOn = () => hasFlag('EVENT_MANSION_SWITCH_ON');
/** The pages of a text program, following `far` ops, normalized the way the box shows them. */
function programPages(name: string): string[] {
  const pages: string[] = [];
  for (const op of PROGRAMS[name]!) {
    if (op.op === 'far') pages.push(...programPages(op.program!));
    else if (op.op === 'text') pages.push(...op.text!.split('\f'));
  }
  return pages.map(norm);
}

/** One press on the 4-frame grid: the button is held for one frame, and the frame after it is returned. */
function press(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): number {
  while (frameNow() % 4 !== 0) tick();
  tick([button]);
  return frameNow();
}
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
/** Turns to `direction` without a step: the switch's tile is a wall, so the press only turns the player. */
async function face(direction: Direction): Promise<void> {
  const [, x, y] = at();
  // Two frames are one pass: that pass turns the player, and a key still held on the next one walks (home/overworld.asm:157-207).
  // A door's redraw runs no pass, so the press is repeated until it turns.
  for (let tries = 0; tries < 30 && host.player.direction !== direction; tries++) {
    for (const keys of [[direction], [direction], [], []]) { tick(keys); await Promise.resolve(); }
  }
  for (let frame = 0; frame < 8; frame++) { tick(); await Promise.resolve(); }
  expect([host.player.direction, host.player.mapStepX, host.player.mapStepY], `facing ${direction} at ${x},${y}`).toEqual([direction, x, y]);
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
  let quiet = 0;
  for (let i = 0; i < limit && quiet < 30; i++) { tick(); quiet = idle() ? quiet + 1 : 0; }
  expect(quiet, `the overworld settles at ${at().join(',')}`).toBeGreaterThanOrEqual(30);
}
type Dialogue = {
  waits: string[]; events: string[]; presses: number; pressed: number[]; cursorPresses: number;
  closed: number | null; duringBox: unknown[];
};
/**
 * Plays a text the way a player does: one press at each wait (after the protected frames of a prompt), a YES/NO answer
 * by A, by B, or by DOWN then A. Counts the presses; `closed` is the first frame with no box after the last press.
 */
function answerDialogue(answer: 'yes' | 'no' | 'b' | 'none', snapshot: () => unknown, done: () => boolean = idle, limit = 3000): Dialogue {
  const d: Dialogue = { waits: [], events: [], presses: 0, pressed: [], cursorPresses: 0, closed: null, duringBox: [] };
  const settle = (frames: number) => {
    for (let frame = 0; frame < frames; frame++) {
      tick();
      if (d.closed === null && d.pressed.length && !host.textBox.active) d.closed = frameNow();
    }
  };
  let answered = false, started = false;
  for (let i = 0; i < limit; i++) {
    if (getActiveScript() || host.textBox.active) started = true;
    if (started && done()) break;
    if (!answered && commandType() === 'yesNoChoice') {
      d.events.push('yesno');
      settle(4);
      if (answer === 'no') { d.cursorPresses++; press('down'); d.events.push('cursor:down'); settle(4); }
      d.pressed.push(press(answer === 'b' ? 'b' : 'a')); d.presses++;
      d.events.push(answer === 'b' ? 'press:b' : answer === 'no' ? 'press:a(no)' : 'press:a(yes)');
      answered = true;
      continue;
    }
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      d.waits.push(norm(text())); d.duringBox.push(snapshot()); d.events.push(`wait:${norm(text())}`);
      settle(4);
      d.pressed.push(press('a')); d.presses++; d.events.push('press:a');
      continue;
    }
    settle(1);
  }
  return d;
}

const PIKACHU = () => createPokemon('PIKACHU', 5)!;

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); debugSwitches.noEncounters = true;
  clearFlag('EVENT_MANSION_SWITCH_ON');
  (host as unknown as { defeatedTrainers: Set<string> }).defeatedTrainers.clear();
  initializeToggleableObjectFlags(); host.bag.items = [];
  for (const flag of HIDDEN_FLAGS) clearFlag(flag);
  installMemoryStorage();
});
afterEach(() => { debugSwitches.noEncounters = false; unpinOverworldRandom(); host.reset(); vi.restoreAllMocks(); });

// The doors as the ASM writes them (scripts/PokemonMansion*.asm), in the order the map script writes them.
type Floor = 'PokemonMansion1F' | 'PokemonMansion2F' | 'PokemonMansion3F' | 'PokemonMansionB1F';
const DOORS: Record<Floor, { off: [number, number, number][]; on: [number, number, number][] }> = {
  PokemonMansion1F: { off: [[12, 6, 0x0e], [8, 3, 0x2d], [10, 8, 0x2d], [13, 13, 0x2d]], on: [[12, 6, 0x2d], [8, 3, 0x0e], [10, 8, 0x0e], [13, 13, 0x0e]] },
  PokemonMansion2F: { off: [[4, 2, 0x0e], [9, 4, 0x54], [3, 11, 0x5f]], on: [[4, 2, 0x5f], [9, 4, 0x0e], [3, 11, 0x0e]] },
  PokemonMansion3F: { off: [[7, 2, 0x0e], [7, 5, 0x5f]], on: [[7, 2, 0x5f], [7, 5, 0x0e]] },
  PokemonMansionB1F: { off: [[13, 8, 0x0e], [6, 11, 0x0e], [4, 3, 0x5f], [8, 8, 0x54]], on: [[13, 8, 0x2d], [6, 11, 0x5f], [4, 3, 0x0e], [8, 8, 0x0e]] },
};
const floorBlocks = (floor: Floor) => DOORS[floor].off.map(([x, y]) => doorBlock(x, y));
const doorList = (floor: Floor, state: 'off' | 'on') => DOORS[floor][state].map(([x, y]) => `${x},${y}`);

// §14.4: the redraws of each square, in order. Each row is a real load on that square, with the switch off, then on.
const DOOR_ROWS: [Floor, [number, number], string[]][] = [
  ['PokemonMansion1F', [4, 27], ['13,13']], ['PokemonMansion1F', [26, 27], ['13,13']], ['PokemonMansion1F', [21, 23], ['13,13']],
  ['PokemonMansion1F', [5, 10], ['12,6', '8,3']], ['PokemonMansion1F', [16, 14], ['12,6', '10,8']],
  ['PokemonMansion2F', [5, 10], ['9,4']], ['PokemonMansion2F', [7, 10], ['9,4']], ['PokemonMansion2F', [6, 1], ['4,2']],
  ['PokemonMansion2F', [25, 14], []], ['PokemonMansion2F', [18, 14], []], ['PokemonMansion3F', [25, 14], []],
  ['PokemonMansion3F', [7, 10], ['7,5']], ['PokemonMansion3F', [6, 1], ['7,2']],
  ['PokemonMansionB1F', [23, 22], ['6,11']],
  ['PokemonMansion1F', [2, 6], ['8,3']], ['PokemonMansion2F', [2, 12], ['9,4']], ['PokemonMansion3F', [10, 6], ['7,2', '7,5']],
  ['PokemonMansionB1F', [20, 4], ['4,3']], ['PokemonMansionB1F', [18, 26], []],
];
for (const [floor, [x, y], redraws] of DOOR_ROWS) {
  for (const state of ['off', 'on'] as const) {
    it(`${floor} (${x},${y}) with the switch ${state}: the doors are written in the ASM's order, and ${redraws.length ? `${redraws.join(' then ')} redraw` : 'nothing redraws'}`, async () => {
      if (state === 'on') setFlag('EVENT_MANSION_SWITCH_ON');
      const watch = watchWrites();
      await world(floor, x, y, [PIKACHU()]);
      for (let frame = 0; frame < 120; frame++) tick();
      expect(watch.writes.map(w => `${w.x},${w.y}`), 'every door, in the ASM order').toEqual(doorList(floor, state));
      expect(watch.writes.map(w => w.block), 'the blocks written').toEqual(DOORS[floor][state].map(([, , block]) => block));
      expect(watch.redraws(), 'the redraws, in order').toEqual(redraws);
      expect(floorBlocks(floor), 'the blocks left on the floor').toEqual(DOORS[floor][state].map(([, , block]) => block));
    });
  }
}

// §14.10 item 2: each door's walk. Each row walks straight through one door from a start square outside it, holding the
// direction for 200 frames. The outcome is the cartridge's: a gate (a block whose tiles include walls in facility.bst, the
// Facility walkable list in the ASM) stops the walk on the door's own step rows; open floor ($0e) lets it through. 'pass'
// asserts only that the walk got beyond the door (what stops it past the door is the map around it); a row number asserts the
// exact stop, which the door decides. Expected values were worked out from facility.bst and Facility_Coll with the bottom-left
// tile of the next square, which is the tile the cartridge reads in all four directions (_GetTileAndCoordsInFrontOfPlayer).
// The six $5f doors are walls on their right half only: they stop a walk sideways, so their rows are in SIDE_WALKS below.
// Columns: floor, door x, door y (block units, as ReplaceTileBlock takes them), switch, lane (0 = left step, 1 = right step),
// direction, start step, outcome.
type WalkOutcome = 'pass' | number;
/** Marks every trainer on the floor beaten, so that only the door is under test (a trainer that sees the player starts a fight). */
function clearFloorTrainers(floor: Floor): void {
  for (const t of TRAINERS) if (t.floor === floor) defeatedSet().add(`${floor}:${t.id}`);
}
const DOOR_WALKS: [Floor, number, number, 'off' | 'on', number, Direction, [number, number], WalkOutcome][] = [
  ['PokemonMansion1F', 12, 6, 'off', 0, 'up', [24, 16], 'pass'], // block 0x0e
  ['PokemonMansion1F', 12, 6, 'off', 1, 'up', [25, 16], 'pass'], // block 0x0e
  ['PokemonMansion1F', 12, 6, 'on', 0, 'up', [24, 16], 14], // block 0x2d
  ['PokemonMansion1F', 12, 6, 'on', 1, 'up', [25, 16], 14], // block 0x2d
  ['PokemonMansion1F', 8, 3, 'off', 0, 'down', [16, 3], 6], // block 0x2d
  ['PokemonMansion1F', 8, 3, 'off', 1, 'up', [17, 10], 8], // block 0x2d
  ['PokemonMansion1F', 8, 3, 'off', 1, 'down', [17, 3], 6], // block 0x2d
  ['PokemonMansion1F', 8, 3, 'on', 0, 'down', [16, 3], 'pass'], // block 0x0e
  ['PokemonMansion1F', 8, 3, 'on', 1, 'up', [17, 10], 'pass'], // block 0x0e
  ['PokemonMansion1F', 8, 3, 'on', 1, 'down', [17, 3], 'pass'], // block 0x0e
  ['PokemonMansion1F', 10, 8, 'off', 0, 'up', [20, 20], 18], // block 0x2d
  ['PokemonMansion1F', 10, 8, 'off', 1, 'up', [21, 20], 18], // block 0x2d
  ['PokemonMansion1F', 10, 8, 'on', 0, 'up', [20, 20], 'pass'], // block 0x0e
  ['PokemonMansion1F', 10, 8, 'on', 1, 'up', [21, 20], 'pass'], // block 0x0e
  ['PokemonMansion1F', 13, 13, 'off', 0, 'down', [26, 23], 26], // block 0x2d
  ['PokemonMansion1F', 13, 13, 'off', 1, 'down', [27, 23], 26], // block 0x2d
  ['PokemonMansion2F', 9, 4, 'off', 0, 'up', [18, 12], 9], // block 0x54
  ['PokemonMansion2F', 9, 4, 'off', 0, 'down', [18, 5], 7], // block 0x54
  ['PokemonMansion2F', 9, 4, 'off', 1, 'up', [19, 12], 9], // block 0x54
  ['PokemonMansion2F', 9, 4, 'off', 1, 'down', [19, 5], 7], // block 0x54
  ['PokemonMansion2F', 9, 4, 'on', 0, 'up', [18, 12], 'pass'], // block 0x0e
  ['PokemonMansion2F', 9, 4, 'on', 0, 'down', [18, 5], 'pass'], // block 0x0e
  ['PokemonMansion2F', 9, 4, 'on', 1, 'up', [19, 12], 'pass'], // block 0x0e
  ['PokemonMansion2F', 9, 4, 'on', 1, 'down', [19, 5], 'pass'], // block 0x0e
  ['PokemonMansionB1F', 13, 8, 'off', 0, 'up', [26, 20], 'pass'], // block 0x0e
  ['PokemonMansionB1F', 13, 8, 'off', 0, 'down', [26, 13], 'pass'], // block 0x0e
  ['PokemonMansionB1F', 13, 8, 'off', 1, 'up', [27, 20], 'pass'], // block 0x0e
  ['PokemonMansionB1F', 13, 8, 'off', 1, 'down', [27, 13], 'pass'], // block 0x0e
  ['PokemonMansionB1F', 13, 8, 'on', 0, 'up', [26, 20], 18], // block 0x2d
  ['PokemonMansionB1F', 13, 8, 'on', 0, 'down', [26, 13], 16], // block 0x2d
  ['PokemonMansionB1F', 13, 8, 'on', 1, 'up', [27, 20], 18], // block 0x2d
  ['PokemonMansionB1F', 13, 8, 'on', 1, 'down', [27, 13], 16], // block 0x2d
  ['PokemonMansionB1F', 8, 8, 'off', 0, 'down', [16, 13], 15], // block 0x54
  ['PokemonMansionB1F', 8, 8, 'off', 1, 'down', [17, 13], 15], // block 0x54
  ['PokemonMansionB1F', 8, 8, 'on', 0, 'down', [16, 13], 'pass'], // block 0x0e
  ['PokemonMansionB1F', 8, 8, 'on', 1, 'down', [17, 13], 'pass'], // block 0x0e
];
for (const [floor, bx, by, state, lane, dir, start, outcome] of DOOR_WALKS) {
  it(`${floor} door (${bx},${by}), switch ${state}, lane ${lane}, walking ${dir} from (${start[0]},${start[1]}): ${outcome === 'pass' ? 'gets through' : `stops on row ${outcome}`}`, async () => {
    if (state === 'on') setFlag('EVENT_MANSION_SWITCH_ON'); else clearFlag('EVENT_MANSION_SWITCH_ON');
    clearFloorTrainers(floor);
    await fresh(floor, start[0], start[1], false);
    for (let frame = 0; frame < 200; frame++) tick([dir]);
    const at = [host.player.mapStepX, host.player.mapStepY];
    expect(host.state, 'the walk stays on the map').toBe('overworld');
    expect(at[0], 'the walk stays in its lane').toBe(start[0]);
    if (outcome === 'pass') {
      const beyond = dir === 'up' ? at[1]! <= 2 * by - 1 : at[1]! >= 2 * by + 2;
      expect(beyond, `through the door, stopped at (${at[0]},${at[1]})`).toBe(true);
    } else {
      expect(at[1], 'the stop row, which the door decides').toBe(outcome);
    }
  });
}

// $5f: its left half is floor, its right half wall. From the left the player stands in the doorway and gets no further; from the
// right the first step is refused. Open ($0e), both walks cross. [floor, door x, door y, the row walked].
const SIDE_WALKS: [Floor, number, number, number][] = [
  ['PokemonMansion2F', 4, 2, 4], ['PokemonMansion2F', 3, 11, 23], ['PokemonMansion3F', 7, 2, 4],
  ['PokemonMansion3F', 7, 5, 11], ['PokemonMansionB1F', 6, 11, 22], ['PokemonMansionB1F', 4, 3, 6],
];
for (const [floor, bx, by, row] of SIDE_WALKS) for (const state of ['off', 'on'] as const) {
  const shut = DOORS[floor][state].find(([x, y]) => x === bx && y === by)![2] === 0x5f;
  it(`${floor} door (${bx},${by}), switch ${state}: a walk sideways along row ${row} ${shut ? 'stops at it from both sides' : 'crosses it both ways'}`, async () => {
    if (state === 'on') setFlag('EVENT_MANSION_SWITCH_ON');
    clearFloorTrainers(floor);
    const ends: number[] = [];
    for (const [x, dir] of [[2 * bx, 'right'], [2 * bx + 2, 'left']] as const) {
      await fresh(floor, x, row, false);
      for (const npc of host.overworldDeps().npcs) npc.hidden = true; // the two walkers would be in the way
      for (let frame = 0; frame < 60; frame++) tick();
      for (let frame = 0; frame < 60; frame++) tick([dir]);
      expect([at()[0], at()[2], host.state], 'on the row').toEqual([floor, row, 'overworld']);
      ends.push(at()[1]);
    }
    if (shut) expect(ends, 'the squares where the walks stop').toEqual([2 * bx, 2 * bx + 2]);
    else expect([ends[0]! > 2 * bx + 1, ends[1]! < 2 * bx + 1], `across, to ${ends.join(' and ')}`).toEqual([true, true]);
  });
}

// The doors with no clean lane (a wall right beside them), the doors whose left lane is open in both states, and the bottom-edge
// door: each step's collision, read with GameMap.isWalkable on the step's bottom-left tile, against the cartridge tiles.
// Order: (x,y), (x+1,y), (x,y+1), (x+1,y+1).
const DOOR_STEPS: [Floor, number, number, 'off' | 'on', boolean[]][] = [
  ['PokemonMansionB1F', 4, 3, 'off', [true, false, true, false]],
  ['PokemonMansionB1F', 4, 3, 'on', [true, true, true, true]],
  ['PokemonMansion3F', 7, 5, 'off', [true, false, true, false]],
  ['PokemonMansion3F', 7, 5, 'on', [true, true, true, true]],
  ['PokemonMansion1F', 13, 13, 'off', [true, true, false, false]],
  ['PokemonMansion1F', 13, 13, 'on', [true, true, true, true]],
  ['PokemonMansion2F', 4, 2, 'off', [true, true, true, true]],
  ['PokemonMansion2F', 4, 2, 'on', [true, false, true, false]],
  ['PokemonMansion2F', 3, 11, 'off', [true, false, true, false]],
  ['PokemonMansion2F', 3, 11, 'on', [true, true, true, true]],
  ['PokemonMansion3F', 7, 2, 'off', [true, true, true, true]],
  ['PokemonMansion3F', 7, 2, 'on', [true, false, true, false]],
  ['PokemonMansionB1F', 6, 11, 'off', [true, true, true, true]],
  ['PokemonMansionB1F', 6, 11, 'on', [true, false, true, false]],
];
for (const [floor, bx, by, state, want] of DOOR_STEPS) {
  it(`${floor} door (${bx},${by}), switch ${state}: each of its four steps is walkable as the cartridge tiles say`, async () => {
    if (state === 'on') setFlag('EVENT_MANSION_SWITCH_ON'); else clearFlag('EVENT_MANSION_SWITCH_ON');
    clearFloorTrainers(floor);
    await fresh(floor, 2 * bx, 2 * by - 3, false);
    for (let frame = 0; frame < 200; frame++) tick();
    const got = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => host.gameMap.isWalkable(2 * (2 * bx + i!), 2 * (2 * by + j!)));
    expect(got, 'walkable, step by step').toEqual(want);
  });
}

// §14.3: every row of the stairs and exits table, measured by walking the step, with the sound and Pikachu's square.
type Stair = { from: [Floor | 'CinnabarIsland', number, number]; step: Direction; to: [string, number, number]; facing: Direction; pikachu: [number, number] | null; sound: 'go_inside' | 'go_outside' };
const STAIRS: Stair[] = [
  { from: ['CinnabarIsland', 6, 4], step: 'up', to: ['PokemonMansion1F', 5, 27], facing: 'up', pikachu: null, sound: 'go_inside' },
  { from: ['PokemonMansion1F', 5, 11], step: 'up', to: ['PokemonMansion2F', 5, 11], facing: 'down', pikachu: [5, 10], sound: 'go_outside' },
  { from: ['PokemonMansion2F', 5, 11], step: 'up', to: ['PokemonMansion1F', 5, 10], facing: 'up', pikachu: [5, 10], sound: 'go_outside' },
  { from: ['PokemonMansion2F', 7, 11], step: 'up', to: ['PokemonMansion3F', 7, 11], facing: 'down', pikachu: [7, 10], sound: 'go_outside' },
  { from: ['PokemonMansion2F', 25, 15], step: 'up', to: ['PokemonMansion3F', 25, 15], facing: 'down', pikachu: [25, 14], sound: 'go_outside' },
  { from: ['PokemonMansion2F', 6, 2], step: 'up', to: ['PokemonMansion3F', 6, 2], facing: 'down', pikachu: [6, 1], sound: 'go_outside' },
  { from: ['PokemonMansion3F', 7, 11], step: 'up', to: ['PokemonMansion2F', 7, 10], facing: 'up', pikachu: [7, 10], sound: 'go_outside' },
  { from: ['PokemonMansion3F', 6, 2], step: 'up', to: ['PokemonMansion2F', 6, 1], facing: 'up', pikachu: [6, 1], sound: 'go_outside' },
  { from: ['PokemonMansion3F', 25, 15], step: 'up', to: ['PokemonMansion2F', 25, 14], facing: 'up', pikachu: [25, 14], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 21, 22], step: 'down', to: ['PokemonMansionB1F', 23, 22], facing: 'down', pikachu: [23, 22], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 20, 23], step: 'right', to: ['PokemonMansionB1F', 23, 22], facing: 'right', pikachu: [23, 22], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 22, 23], step: 'left', to: ['PokemonMansionB1F', 23, 22], facing: 'left', pikachu: [23, 22], sound: 'go_outside' },
  { from: ['PokemonMansionB1F', 23, 21], step: 'down', to: ['PokemonMansion1F', 21, 24], facing: 'down', pikachu: [21, 23], sound: 'go_outside' },
  { from: ['PokemonMansionB1F', 22, 22], step: 'right', to: ['PokemonMansion1F', 21, 24], facing: 'down', pikachu: [21, 23], sound: 'go_outside' },
  { from: ['PokemonMansionB1F', 24, 22], step: 'left', to: ['PokemonMansion1F', 21, 24], facing: 'down', pikachu: [21, 23], sound: 'go_outside' },
  { from: ['PokemonMansionB1F', 23, 23], step: 'up', to: ['PokemonMansion1F', 21, 24], facing: 'down', pikachu: [21, 23], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 4, 27], step: 'down', to: ['CinnabarIsland', 6, 4], facing: 'down', pikachu: [6, 3], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 5, 27], step: 'down', to: ['CinnabarIsland', 6, 4], facing: 'down', pikachu: [6, 3], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 6, 27], step: 'down', to: ['CinnabarIsland', 6, 4], facing: 'down', pikachu: [6, 3], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 7, 27], step: 'down', to: ['CinnabarIsland', 6, 4], facing: 'down', pikachu: [6, 3], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 26, 27], step: 'down', to: ['CinnabarIsland', 6, 4], facing: 'down', pikachu: [6, 3], sound: 'go_outside' },
  { from: ['PokemonMansion1F', 27, 27], step: 'down', to: ['CinnabarIsland', 6, 4], facing: 'down', pikachu: [6, 3], sound: 'go_outside' },
];
for (const stair of STAIRS) {
  const [fromMap, fromX, fromY] = stair.from;
  it(`${fromMap} (${fromX},${fromY}) ${stair.step} to ${stair.to[0]} (${stair.to[1]},${stair.to[2]}): facing ${stair.facing}, Pikachu ${stair.pikachu}, ${stair.sound}`, async () => {
    await world(fromMap, fromX, fromY, [PIKACHU()]);
    const sounds: string[] = [];
    vi.spyOn(audio, 'playSFX').mockImplementation(async (name: string) => { sounds.push(name); });
    await move(stair.step, stair.to);
    for (let frame = 0; frame < 30; frame++) tick();
    expect([host.player.direction, sounds.filter(name => name.startsWith('go_'))]).toEqual([stair.facing, [stair.sound]]);
    if (stair.pikachu) expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual(stair.pikachu);
  });
}

// §14.1 trap 3: the map script writes the doors on the arrival pass, before the player is stepped off the stairs (home/overworld.asm:
// RunMapScript comes before the step-out's simulated press moves the player).
it('up from B1F: 1F writes its doors, and redraws (13,13), before the player steps off the stairs', async () => {
  setFlag('EVENT_MANSION_SWITCH_ON');
  await world('PokemonMansionB1F', 23, 21, [PIKACHU()]);
  settleOverworld();
  const watch = watchWrites();
  let moved = 0;
  for (let frame = 0; frame < 900 && !moved; frame++) {
    tick(at()[0] === 'PokemonMansionB1F' ? ['down'] : []); await Promise.resolve();
    if (at()[0] === 'PokemonMansion1F' && host.state === 'overworld' && host.player.isMoving) moved = frameNow();
  }
  expect([at()[0], watch.writes.map(w => `${w.x},${w.y}`), watch.redraws()]).toEqual(['PokemonMansion1F', doorList('PokemonMansion1F', 'on'), ['13,13']]);
  expect(moved, 'the step comes after the redraw').toBeGreaterThan(watch.starts[0]!);
  settleOverworld();
  expect(at()).toEqual(['PokemonMansion1F', 21, 24]);
});

// §14.5 and §14.6: each switch, YES on, YES off, NO and B, with the texts, the presses, the event, the sound and the doors.
// closeAfter: frames from the last press to the box's last frame, by the shared close's sprite-count model (sprite_sets.ts: 9
// frames for 3 or 4 sprites, 11 for 5 or 8), and the press. The press falls on either frame of the 2-frame pass, so every count
// from it may be one frame more.
const SWITCHES: { name: string; floor: Floor; at: [number, number]; redraws: string[]; names: 1 | 2; closeAfter: number }[] = [
  { name: '1F', floor: 'PokemonMansion1F', at: [2, 6], redraws: ['8,3'], names: 1, closeAfter: 10 },
  { name: '2F', floor: 'PokemonMansion2F', at: [2, 12], redraws: ['9,4'], names: 2, closeAfter: 10 },
  { name: '3F', floor: 'PokemonMansion3F', at: [10, 6], redraws: ['7,2', '7,5'], names: 2, closeAfter: 12 },
  { name: 'B1F (20,4)', floor: 'PokemonMansionB1F', at: [20, 4], redraws: ['4,3'], names: 2, closeAfter: 12 },
  { name: 'B1F (18,26)', floor: 'PokemonMansionB1F', at: [18, 26], redraws: [], names: 2, closeAfter: 12 },
];
for (const sw of SWITCHES) {
  it(`${sw.name} switch: YES on, YES off, NO and B, each with its texts, presses, event, sound and doors`, async () => {
    const watch = watchWrites();
    const sounds: [string, number][] = [];
    vi.spyOn(audio, 'playSFX').mockImplementation(async (name: string) => { sounds.push([name, frameNow()]); });
    await world(sw.floor, sw.at[0], sw.at[1], [PIKACHU()]);
    await face('up');
    settleOverworld();
    const prefix = sw.names === 1 ? 'PokemonMansion1FSwitchText' : 'PokemonMansion2FSwitchText';
    const shownYes = [programPages(`${prefix}.Text`)[0]!, programPages(`${prefix}.PressedText`)[0]!];
    const shownNo = [programPages(`${prefix}.Text`)[0]!, programPages(sw.names === 1 ? `${prefix}.NotPressedText` : `${prefix}.NotPressed`)[0]!];
    const off = sw.floor;
    const actions: ('yes' | 'yes' | 'no' | 'b')[] = ['yes', 'yes', 'no', 'b'];
    for (const [index, answer] of actions.entries()) {
      const label = `${sw.name} action ${index + 1} (${answer})`;
      const before = switchOn(), blocksBefore = floorBlocks(off), writesFrom = watch.writes.length, soundsFrom = sounds.length;
      pressTrigger();
      const d = answerDialogue(answer, () => floorBlocks(off));
      settleOverworld();
      const flips = answer === 'yes';
      expect([label, d.presses, d.cursorPresses], `${label}: presses at the text, the box and the answer`).toEqual([label, 3, answer === 'no' ? 1 : 0]);
      expect([label, d.waits], `${label}: the pages shown at the waits`).toEqual([label, flips ? shownYes : shownNo]);
      expect([label, switchOn()], `${label}: the event after the box closes`).toEqual([label, flips ? !before : before]);
      expect([label, d.duringBox.every(b => JSON.stringify(b) === JSON.stringify(blocksBefore))], `${label}: no door moves while the box is open`).toEqual([label, true]);
      const written = watch.writes.slice(writesFrom);
      const wantState = flips ? (before ? 'off' : 'on') : (before ? 'on' : 'off');
      expect([label, written.map(w => `${w.x},${w.y}`)], `${label}: the doors written`).toEqual([label, flips ? doorList(off, wantState) : []]);
      expect([label, written.map(w => w.block)], `${label}: the blocks written`).toEqual([label, flips ? DOORS[off][wantState].map(([, , b]) => b) : []]);
      expect([label, floorBlocks(off)], `${label}: the blocks after the box`).toEqual([label, flips ? DOORS[off][wantState].map(([, , b]) => b) : blocksBefore]);
      expect([label, written.filter(w => w.redraw).map(w => `${w.x},${w.y}`)], `${label}: the redraws`).toEqual([label, flips ? sw.redraws : []]);
      const goInside = sounds.slice(soundsFrom).filter(([name]) => name !== 'press_ab');
      expect([label, goInside.map(([name]) => name)], `${label}: the sound`).toEqual([label, flips ? ['go_inside'] : []]);
      if (flips) {
        const lastPress = d.pressed[d.pressed.length - 1]!;
        expect(goInside[0]![1] - lastPress, `${label}: go_inside starts on the press that ends the text`).toBeLessThanOrEqual(1);
        expect([sw.closeAfter, sw.closeAfter + 1], `${label}: the box closes`).toContain((d.closed ?? 0) - lastPress);
        if (sw.redraws.length) {
          const firstRedraw = watch.starts.find(f => f > lastPress)!;
          expect(firstRedraw - lastPress, `${label}: the first redraw starts 12 to 15 frames after the press`).toBeGreaterThanOrEqual(12);
          expect(firstRedraw - lastPress, `${label}: the first redraw starts 12 to 15 frames after the press`).toBeLessThanOrEqual(15);
          const all = watch.starts.filter(f => f > lastPress);
          expect(all.map((f, i) => i ? f - all[i - 1]! : 0), `${label}: one redraw after the other, 14 frames each`).toEqual(sw.redraws.map((_, i) => i ? 14 : 0));
        }
      }
    }
  });
}

/** A switch press at its square: turn up (the switch is a wall), A, then YES. Checks the event, the doors and the presses. */
async function pressSwitchYes(floor: Floor, prefix: 'PokemonMansion1FSwitchText' | 'PokemonMansion2FSwitchText', watch: ReturnType<typeof watchWrites>): Promise<void> {
  settleOverworld();
  await face('up');
  const flipsTo = !switchOn();
  const writesFrom = watch.writes.length;
  pressTrigger();
  const d = answerDialogue('yes', () => floorBlocks(floor));
  settleOverworld();
  expect([d.presses, d.waits], `${floor} switch: presses and pages`).toEqual([3, [programPages(`${prefix}.Text`)[0], programPages(`${prefix}.PressedText`)[0]]]);
  expect(switchOn(), `${floor} switch: the event flips`).toBe(flipsTo);
  const state = flipsTo ? 'on' : 'off';
  expect(watch.writes.slice(writesFrom).map(w => `${w.x},${w.y}`), `${floor} switch: the doors written`).toEqual(doorList(floor, state));
  expect(floorBlocks(floor), `${floor} switch: the doors after`).toEqual(DOORS[floor][state].map(([, , block]) => block));
}

// HandleMenuInput (home/window.asm): a button the menu does not watch only runs its Delay3 again.
for (const button of ['start', 'select', 'up', 'left'] as const) {
  it(`${button.toUpperCase()} at the switch's YES/NO opens no menu and takes no step, and the next A still answers YES`, async () => {
    await world('PokemonMansion2F', 2, 12, [PIKACHU()]);
    await face('up');
    settleOverworld();
    pressTrigger();
    answerDialogue('none', () => null, () => commandType() === 'yesNoChoice');
    for (let frame = 0; frame < 12; frame++) tick();
    const before = [host.state, ...at(), commandType()];
    tick([button]); tick([button]);
    for (let frame = 0; frame < 12; frame++) tick();
    expect([host.state, ...at(), commandType()], 'the question is still there').toEqual(before);
    const d = answerDialogue('yes', () => null);
    settleOverworld();
    expect([d.waits, switchOn(), floorBlocks('PokemonMansion2F')]).toEqual(
      [[programPages('PokemonMansion2FSwitchText.PressedText')[0]], true, DOORS.PokemonMansion2F.on.map(([, , block]) => block)]);
  });
}

// §14.5: the YES path's go_inside is not waited for: a sound still playing must not hold the box open.
it('go_inside does not hold the box: with that sound still playing, the 1F switch closes its box and flips the event', async () => {
  let latest = '';
  vi.spyOn(audio, 'playSFX').mockImplementation(async (name: string) => { latest = name; });
  vi.spyOn(audio, 'isSoundFinished').mockImplementation(() => latest !== 'go_inside');
  await world('PokemonMansion1F', 2, 6, [PIKACHU()]);
  settleOverworld();
  await face('up');
  settleOverworld();
  const before = switchOn();
  pressTrigger();
  const d = answerDialogue('yes', () => floorBlocks('PokemonMansion1F'));
  expect([d.closed !== null, switchOn() !== before], 'the box closes and the event flips without waiting for the sound').toEqual([true, true]);
});

const REFS = resolve(__dirname, '../../refs/pokeyellow');
/** The floor's switch row in def_text_pointers: the program it names and its text ID, the row's place counted from 1 (const_def 1). */
function asmSwitchRow(floor: Floor): { program: string; index: number } {
  const lines = readFileSync(resolve(REFS, 'scripts', `${floor}.asm`), 'utf8').split('\n');
  const start = lines.findIndex(line => /^\s*def_text_pointers\b/.test(line));
  const rows: { program: string; constant: string }[] = [];
  for (let i = start + 1; i < lines.length && /^\s*dw_const\b/.test(lines[i]!); i++) {
    const [program, constant] = lines[i]!.split(';')[0]!.replace(/^\s*dw_const\s+/, '').split(',').map(part => part.trim());
    rows.push({ program: program!, constant: constant! });
  }
  const found = rows.map((row, index) => ({ ...row, index: index + 1 })).find(row => /_SWITCH$/.test(row.constant));
  if (!found) throw new Error(`${floor}: no switch row in def_text_pointers`);
  return { program: found.program, index: found.index };
}
// §14.5: each switch prints the program its ASM row names, and its text ID is the sprite index the box shows.
for (const sw of SWITCHES) {
  it.skipIf(!existsSync(REFS))(`${sw.name} switch: its ASM row's program is printed, and its text ID is the sprite index during the box`, async () => {
    const row = asmSwitchRow(sw.floor);
    await world(sw.floor, sw.at[0], sw.at[1], [PIKACHU()]);
    settleOverworld();
    await face('up');
    settleOverworld();
    const print = vi.spyOn(TextBox.prototype, 'print');
    pressTrigger();
    for (let frame = 0; frame < 10; frame++) tick();
    const indexDuringBox = getSpriteIndex();
    answerDialogue('yes', () => floorBlocks(sw.floor));
    expect([printedPrograms(print), indexDuringBox], `${sw.name}: the programs printed, and the sprite index during the box`).toEqual([[`${row.program}.Text`, `${row.program}.PressedText`], row.index]);
  });
}

// §14.5: A from a square beside a switch (left, right or above it, facing the switch) is not the trigger. 1F is covered above.
for (const sw of SWITCHES.filter(row => row.floor !== 'PokemonMansion1F')) {
  it(`${sw.name} switch from the side: no text, no script, the event unchanged, no door moves`, async () => {
    const [sx, sy] = [sw.at[0], sw.at[1] - 1];
    await world(sw.floor, sw.at[0], sw.at[1], [PIKACHU()]);
    settleOverworld();
    const side = ([[sx - 1, sy, 'right'], [sx + 1, sy, 'left'], [sx, sy - 1, 'down']] as const).find(([x, y]) => standable(x, y));
    expect(side, `${sw.name}: a walkable square beside the switch`).toBeDefined();
    const [cx, cy, facing] = side!;
    await world(sw.floor, cx, cy, [PIKACHU()]);
    settleOverworld();
    await face(facing);
    const watch = watchWrites();
    const sounds: string[] = [];
    vi.spyOn(audio, 'playSFX').mockImplementation(async (name: string) => { sounds.push(name); });
    const before = switchOn(), blocks = floorBlocks(sw.floor), writesFrom = watch.writes.length;
    pressTrigger();
    for (let frame = 0; frame < 60; frame++) tick();
    expect([host.textBox.active, Boolean(getActiveScript()), host.state, switchOn()], `${sw.name}: A from the side is used up`).toEqual([false, false, 'overworld', before]);
    expect([watch.writes.length - writesFrom, sounds.filter(name => name !== 'press_ab')], `${sw.name}: no door and no sound`).toEqual([0, []]);
    expect(floorBlocks(sw.floor), `${sw.name}: the doors`).toEqual(blocks);
  });
}

it('switch from the side: no text, no script, the event unchanged, no door moves', async () => {
  const watch = watchWrites();
  await world('PokemonMansion1F', 3, 5, [PIKACHU()]);
  settleOverworld();
  await face('left');
  const sounds: string[] = [];
  vi.spyOn(audio, 'playSFX').mockImplementation(async (name: string) => { sounds.push(name); });
  const before = switchOn(), blocks = floorBlocks('PokemonMansion1F'), writesFrom = watch.writes.length;
  pressTrigger();
  for (let frame = 0; frame < 60; frame++) tick();
  expect([host.textBox.active, Boolean(getActiveScript()), host.state, switchOn()], 'A from the side is used up').toEqual([false, false, 'overworld', before]);
  expect([watch.writes.length - writesFrom, sounds.filter(name => name !== 'press_ab')], 'no door and no sound').toEqual([0, []]);
  expect(floorBlocks('PokemonMansion1F'), 'the doors').toEqual(blocks);
});

// §3 "Ways through": the SECRET KEY from the front door, then out. S presses the switch facing up.
const ROUTE_DIRS = { U: 'up', D: 'down', L: 'left', R: 'right' } as const;
function parseRoute(route: string): (Direction | 'S')[] {
  const steps: (Direction | 'S')[] = [];
  for (const token of route.trim().split(/\s+/)) {
    if (token === 'S') { steps.push('S'); continue; }
    const direction = ROUTE_DIRS[token[0] as keyof typeof ROUTE_DIRS];
    if (!direction) throw new Error(`bad route token ${token}`);
    for (let count = Number(token.slice(1) || 1); count > 0; count--) steps.push(direction);
  }
  return steps;
}
async function walk(route: string, watch: ReturnType<typeof watchWrites>): Promise<void> {
  for (const step of parseRoute(route)) {
    if (step === 'S') await pressSwitchYes(at()[0] as Floor, at()[0] === 'PokemonMansion1F' ? 'PokemonMansion1FSwitchText' : 'PokemonMansion2FSwitchText', watch);
    else await move(step);
  }
}
const defeatedSet = () => (host as unknown as { defeatedTrainers: Set<string> }).defeatedTrainers;

it('the SECRET KEY from the front door (switch off, 3 presses), the step onto the hole (16,14) dropping to 1F (16,14), then out to the island with the switch off', async () => {
  const watch = watchWrites();
  for (const floor of ['PokemonMansion1F', 'PokemonMansion3F', 'PokemonMansionB1F'] as const) defeatedSet().add(`${floor}:scientist`);
  const pikachu = PIKACHU();
  await world('CinnabarIsland', 6, 4, [pikachu]);
  await move('up', ['PokemonMansion1F', 5, 27]);
  settleOverworld();
  await walk('U17', watch);
  expect(at(), 'the stairs to 2F').toEqual(['PokemonMansion2F', 5, 11]);
  await walk('R3 U R2 U6 L2 U3 L2', watch);
  expect(at(), '2F to 3F (6,2)').toEqual(['PokemonMansion3F', 6, 2]);
  await walk('D R5 D3 L S D R3 D4 R3 D2', watch);
  expect(at(), '3F, at (16,13), the square above the hole').toEqual(['PokemonMansion3F', 16, 13]);
  // The step onto (16,14) is the fall (H2 checkpoint-03b, notes/428 §18.6 item 14): the player lands on 1F (16,14), no placement.
  // The fall's load is async, so each frame after the step waits for it, as the overworld's frames do.
  await move('down');
  for (let frame = 0; frame < 1000 && (host.state !== 'overworld' || host.player.isMoving); frame++) {
    tick();
    await ((host as unknown as { escapeRopePending: Promise<void> | null }).escapeRopePending ?? Promise.resolve());
  }
  expect(at(), 'the fall lands on 1F (16,14)').toEqual(['PokemonMansion1F', 16, 14]);
  settleOverworld();
  await walk('D3 L3 D3 R6 D R D2 R', watch);
  expect(at(), 'the stairs to B1F').toEqual(['PokemonMansionB1F', 23, 22]);
  await walk('U7 L6 D4 R D4 L D3 R S L U4 L5 U7 R9 D3 R5 U12 L U2 L5 S R4 D3 L19 D5', watch);
  expect(at(), 'facing the key').toEqual(['PokemonMansionB1F', 5, 12]);
  expect(switchOn(), 'the switch is on at the key').toBe(true);
  await face('down');
  pressTrigger();
  answerDialogue('none', () => 0);
  settleOverworld();
  expect(host.bag.getCount('SECRET_KEY'), 'the SECRET KEY is in the bag').toBe(1);
  await walk('U6 R19 U2 L4 S R4 D3 R2 D11 L2 U3 L12 D8 R2 D3 R4 S L U4 R U4 L U3 R4 D7 R2', watch);
  expect(at(), 'out to 1F (21,24)').toEqual(['PokemonMansion1F', 21, 24]);
  // The fourth D lands on the exit mat, (26,27), with the key held against the map's edge, and that is the way out. (§3 counts a
  // fifth D: the press of a player who let go on the mat. §14.3's rows above test that one.)
  await walk('L U8 R4 D2 R D5 R D4', watch);
  expect(at(), 'outside, on the island, at the door step').toEqual(['CinnabarIsland', 6, 4]);
  for (let frame = 0; frame < 30; frame++) tick();
  expect(switchOn(), 'the island\'s script turns the switch off').toBe(false);
});

// §14.7: the six trainers. Their parties, sight, and the three texts with the presses of §14.6. The trainer numbers and
// first Pokémon are the ASM's (scripts/PokemonMansion*.asm, data/maps/objects) and the brief's party lists.
type Trainer = {
  name: string; floor: Floor; id: string; cls: string; trainerNo: number; sight: number;
  sees?: [number, number][]; notSees?: [number, number][]; lead: [string, number]; text: string;
  intro: number; after: number; talk: [number, number]; face: Direction; walks?: boolean;
};
const TRAINERS: Trainer[] = [
  { name: '1F scientist', floor: 'PokemonMansion1F', id: 'scientist', cls: 'SCIENTIST', trainerNo: 4, sight: 3, sees: [[16, 17], [15, 17], [14, 17]], notSees: [[13, 17]],
    lead: ['ELECTRODE', 29], text: 'PokemonMansion1FScientist', intro: 2, after: 2, talk: [16, 17], face: 'right' },
  { name: '2F super nerd', floor: 'PokemonMansion2F', id: 'super_nerd', cls: 'BURGLAR', trainerNo: 7, sight: 0,
    lead: ['CHARMANDER', 34], text: 'PokemonMansion2FSuperNerd', intro: 2, after: 2, talk: [4, 17], face: 'left', walks: true },
  { name: '3F super nerd', floor: 'PokemonMansion3F', id: 'super_nerd', cls: 'BURGLAR', trainerNo: 8, sight: 0,
    lead: ['NINETALES', 38], text: 'PokemonMansion3FSuperNerd', intro: 1, after: 1, talk: [6, 11], face: 'left', walks: true },
  { name: '3F scientist', floor: 'PokemonMansion3F', id: 'scientist', cls: 'SCIENTIST', trainerNo: 12, sight: 2, sees: [[19, 11], [18, 11]], notSees: [[17, 11]],
    lead: ['MAGNEMITE', 33], text: 'PokemonMansion3FScientist', intro: 1, after: 2, talk: [19, 11], face: 'right' },
  { name: 'B1F burglar', floor: 'PokemonMansionB1F', id: 'burglar', cls: 'BURGLAR', trainerNo: 9, sight: 0,
    lead: ['GROWLITHE', 34], text: 'PokemonMansionB1FBurglar', intro: 1, after: 1, talk: [16, 22], face: 'down' },
  { name: 'B1F scientist', floor: 'PokemonMansionB1F', id: 'scientist', cls: 'SCIENTIST', trainerNo: 13, sight: 3, sees: [[27, 12], [27, 13], [27, 14]], notSees: [[27, 15]],
    lead: ['MAGNEMITE', 34], text: 'PokemonMansionB1FScientist', intro: 1, after: 2, talk: [27, 12], face: 'up' },
];
const LEAD = () => mon(25, 100);
/** A fresh load on a square with a full-health lead. A trainer that can see the square starts at once, so `settle` is off for those. */
async function fresh(floor: string, x: number, y: number, settle = true): Promise<void> {
  host.playerParty.length = 0;
  await world(floor, x, y, [LEAD()]);
  // The NPC objects keep their flags between loads; the record decides who is beaten (silph's setup does the same).
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = defeatedSet().has(`${floor}:${npc.data.id}`);
  if (settle) settleOverworld();
}
const npcNamed = (id: string) => {
  const npc = host.overworldDeps().npcs.find(person => person.data.id === id);
  if (!npc) throw new Error(`no NPC ${id} on ${host.gameMap.mapData?.name}`);
  return npc;
};
/** A walking trainer is talked to once it is still on the square in front of the player. It walks at random: give it time. */
function waitTalkable(id: string, target: [number, number]): void {
  let still = 0;
  for (let frame = 0; frame < 30000; frame++) {
    const npc = npcNamed(id);
    if (still >= 8 && npc.mapStepX === target[0] && npc.mapStepY === target[1]) return;
    tick();
    still = npcNamed(id).movement.isMoving ? 0 : still + 1;
  }
  throw new Error(`${id} did not stand on ${target.join(',')}`);
}
/** The boxes at each wait, in order: each is a piece of the program's text, the first starts it and the last ends it. */
function shownWholeText(waits: string[], program: string[]): boolean {
  const full = program.join('');
  return waits.length > 0 && waits.every(w => full.includes(w)) && full.startsWith(waits[0]!) && full.endsWith(waits[waits.length - 1]!);
}
/** The overworld's own wait for a sight: true once the trainer has seen the player. */
function seenWithin(frames: number): boolean {
  for (let frame = 0; frame < frames; frame++) {
    if (host.ow.seenByTrainer) return true;
    tick();
  }
  return host.ow.seenByTrainer;
}
/** The battle's buttons: the lead is kept up and the enemy a hit from the end (silph's pattern); the rest are A. */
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

for (const T of TRAINERS.filter(t => t.sees)) {
  for (const square of T.sees!) {
    it(`${T.name} sees the player on ${square.join(',')}`, async () => {
      await fresh(T.floor, square[0], square[1], false);
      expect(seenWithin(300), `${T.name} sees ${square.join(',')}`).toBe(true);
    });
  }
  for (const square of T.notSees!) {
    it(`${T.name} does not see the player on ${square.join(',')}`, async () => {
      await fresh(T.floor, square[0], square[1], false);
      expect(seenWithin(300), `${T.name} is blind on ${square.join(',')}`).toBe(false);
      expect([host.state, host.textBox.active], `no text on ${square.join(',')}`).toEqual(['overworld', false]);
    });
  }
}
for (const T of TRAINERS.filter(t => !t.sees)) {
  it(`${T.name} never sees the player: standing in front of it for 300 frames starts nothing`, async () => {
    await fresh(T.floor, T.talk[0], T.talk[1]);
    expect([seenWithin(300), host.state, host.textBox.active], `${T.name} from ${T.talk.join(',')}`).toEqual([false, 'overworld', false]);
  });
}

async function startTrainer(T: Trainer): Promise<void> {
  if (T.sees) { await fresh(T.floor, T.sees[0]![0], T.sees[0]![1], false); return; }
  await fresh(T.floor, T.talk[0], T.talk[1]);
  await talkTo(T);
}
/** Turns to the trainer and presses A. A walker is turned to only once it stands still in front of the player (a blocked step). */
async function talkTo(T: Trainer): Promise<void> {
  if (T.walks) {
    waitTalkable(T.id, [T.talk[0] + (T.face === 'left' ? -1 : 1), T.talk[1]]);
    const square = at().slice(1);
    for (let frame = 0; frame < 4; frame++) tick([T.face]);
    expect([host.player.direction, at().slice(1)], `${T.name} is in front of the player`).toEqual([T.face, square]);
    pressTrigger();
    return;
  }
  await face(T.face);
  pressTrigger();
}
for (const T of TRAINERS) {
  it(`${T.name}: the battle text with ${T.intro} presses, the party, the battle, the end text with 1 press, then the after-battle text with ${T.after} presses`, async () => {
    await startTrainer(T);
    const intro = answerDialogue('none', () => 0, () => host.state === 'battle');
    expect([T.name, intro.presses], `${T.name}: presses at the battle text`).toEqual([T.name, T.intro]);
    expect(shownWholeText(intro.waits, programPages(`${T.text}BattleText`)), `${T.name}: the battle text as shown`).toBe(true);
    expect(host.state, `${T.name}: the battle starts`).toBe('battle');
    const session = host.session!;
    expect([T.name, session.state.wCurOpponent, session.state.mem[W_TRAINER_NO]], `${T.name}: class and party number`)
      .toEqual([T.name, getTrainerClass(T.cls)!.id + 200, T.trainerNo]);
    // The first Pokémon is sent out after the battle starts: read it once its level is set.
    // The end-of-battle text is shown in the battle's own box, so its waits are the battle's: every rising wait is recorded with its box.
    let enemy: [number, number] | null = null;
    const watch = watchWrites();
    const battleWaits: string[] = [];
    let waitingNow = false;
    for (let i = 0; i < 30000 && host.state !== 'overworld'; i++) {
      const live = host.session?.state;
      if (!enemy && live && live.wEnemyMonLevel > 0) enemy = [live.mem[A.wEnemyMonSpecies]!, live.wEnemyMonLevel];
      const box = host.session?.video.textBox;
      const now = Boolean(box?.active && box.isWaitingForInput);
      // The battle box draws its border as │ and puts the trainer's name before the line (SCIENTIST:Ouch!).
      if (now && !waitingNow && host.session) battleWaits.push(norm(host.session.screen.cells.slice(13 * 20, 17 * 20).join('')).replace(/│/g, '').replace(/^[A-Z]+:/, ''));
      waitingNow = now;
      tick(battleButtons());
    }
    expect([T.name, enemy], `${T.name}: the first Pokémon and its level`).toEqual([T.name, [speciesInternalId(T.lead[0]), T.lead[1]]]);
    expect(host.state, `${T.name}: the battle ends`).toBe('overworld');
    const endPages = programPages(`${T.text}EndBattleText`);
    const endWaits = battleWaits.filter(w => w.length >= 3 && endPages.join('').includes(w));
    expect([T.name, endWaits.length], `${T.name}: presses at the end-of-battle text`).toEqual([T.name, 1]);
    expect(shownWholeText(endWaits, endPages), `${T.name}: the end-of-battle text as shown`).toBe(true);
    expect(defeatedSet().has(`${T.floor}:${T.id}`), `${T.name} is beaten`).toBe(true);
    // Two passes write the doors: the first after EnterMap, and the one after EndTrainerBattle, which marks the map as loaded again.
    settleOverworld();
    expect(watch.writes.map(w => [w.x, w.y, w.block]), `${T.name}: the doors after the battle, twice`).toEqual([...DOORS[T.floor].off, ...DOORS[T.floor].off]);
    if (T.name === '3F scientist') expect(watch.redraws(), 'the door in range is drawn both times').toEqual(['7,5', '7,5']);
    // Leave the floor and come back: the beaten trainer does not fight again, and talking to it shows the after-battle text.
    await fresh('CinnabarIsland', 6, 4);
    await fresh(T.floor, T.talk[0], T.talk[1]);
    expect([seenWithin(200), host.state], `${T.name} after leaving the floor`).toEqual([false, 'overworld']);
    await talkTo(T);
    const after = answerDialogue('none', () => 0);
    expect([T.name, after.presses], `${T.name}: presses at the after-battle text`).toEqual([T.name, T.after]);
    expect(shownWholeText(after.waits, programPages(`${T.text}AfterBattleText`)), `${T.name}: the after-battle text as shown`).toBe(true);
    expect(host.state, `${T.name}: no second battle`).toBe('overworld');
  });
}

// §14.10 items 8–12. A ball or a hidden item closes by itself (§14.6: 0 presses), so these runs press once to start and never again.
const HIDDEN_FLAGS = ['HIDDEN_ITEM_POKEMON_MANSION_1F_MOON_STONE', 'HIDDEN_ITEM_POKEMON_MANSION_3F_MAX_REVIVE', 'HIDDEN_ITEM_POKEMON_MANSION_B1F_RARE_CANDY'];
/** A square each floor's route starts from, walkable (the SECRET KEY route passes it). */
const START: Record<Floor, [number, number]> = { PokemonMansion1F: [21, 24], PokemonMansion2F: [5, 11], PokemonMansion3F: [6, 2], PokemonMansionB1F: [23, 22] };
/** Loads a floor from its start with the switch on: the items and diaries below sit behind the switch's doors, so a player reaches them with it pressed. */
async function arrive(floor: Floor): Promise<void> {
  setFlag('EVENT_MANSION_SWITCH_ON');
  const [x, y] = START[floor];
  await fresh(floor, x, y);
}
const printedPrograms = (spy: { mock: { calls: unknown[][] } }): string[] => spy.mock.calls.flatMap(call => {
  const source = call[0];
  if (typeof source === 'string') return [source];
  return source && typeof source === 'object' && 'program' in source && typeof (source as { program: unknown }).program === 'string'
    ? [(source as { program: string }).program] : [];
});
/** A square the player can stand on: walkable, no warp, and no object or trainer on it (the loaded floor's doors decide the walk). */
function standable(x: number, y: number): boolean {
  const occupied = host.overworldDeps().npcs.some(npc => !npc.hidden && npc.mapStepX === x && npc.mapStepY === y);
  return !occupied && host.gameMap.isWalkable(2 * x, 2 * y) && !host.gameMap.getWarpAt(2 * x, 2 * y);
}
/**
 * Gets to a square beside the ball, hidden item or diary at (x, y) and turns to face it. It walks there when a route exists
 * (the BFS treats the object and every trainer as a wall). Where none does, it loads the floor on that square, as
 * main_silph.test.ts does for its items; the walk to that square is not replayed.
 */
async function approach(floor: Floor, x: number, y: number): Promise<void> {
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
  throw new Error(`no square beside ${x},${y} on ${floor} can be stood on`);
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
/** A walked-to press at a ball, hidden item or diary: one A, then the box runs by itself. */
function touchOnce(): void {
  pressTrigger();
}

// §14.10 item 8: the ten scripted items. The ball's toggle is the NPC's objectId (its map JSON).
const BALLS: { floor: Floor; objectId: number; item: string; x: number; y: number }[] = [
  { floor: 'PokemonMansion1F', objectId: 2, item: 'ESCAPE_ROPE', x: 14, y: 3 },
  { floor: 'PokemonMansion1F', objectId: 3, item: 'CARBOS', x: 18, y: 21 },
  { floor: 'PokemonMansion2F', objectId: 2, item: 'CALCIUM', x: 28, y: 7 },
  { floor: 'PokemonMansion3F', objectId: 3, item: 'MAX_POTION', x: 1, y: 16 },
  { floor: 'PokemonMansion3F', objectId: 4, item: 'IRON', x: 25, y: 5 },
  { floor: 'PokemonMansionB1F', objectId: 3, item: 'RARE_CANDY', x: 10, y: 2 },
  { floor: 'PokemonMansionB1F', objectId: 4, item: 'FULL_RESTORE', x: 1, y: 22 },
  { floor: 'PokemonMansionB1F', objectId: 5, item: 'TM14', x: 19, y: 25 },
  { floor: 'PokemonMansionB1F', objectId: 6, item: 'TM22', x: 5, y: 4 },
  { floor: 'PokemonMansionB1F', objectId: 8, item: 'SECRET_KEY', x: 5, y: 13 },
];
for (const B of BALLS) {
  it(`${B.floor} ${B.item} at ${B.x},${B.y}: found with no press, bagged, hidden, and not bagged again after a reload`, async () => {
    await arrive(B.floor);
    await approach(B.floor, B.x, B.y);
    const count = host.bag.getCount(B.item);
    expect(isObjectHidden(B.floor, B.objectId), 'shown before the pickup').toBe(false);
    const print = vi.spyOn(TextBox.prototype, 'print');
    touchOnce();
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
it('a full bag leaves the ESCAPE ROPE ball where it is, with its own text', async () => {
  await arrive('PokemonMansion1F');
  host.bag.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, i) => ({ id: `ITEM_${i}`, count: 1 }));
  await approach('PokemonMansion1F', 14, 3);
  const print = vi.spyOn(TextBox.prototype, 'print');
  touchOnce();
  // The cartridge's text ends in `done`, so the display waits for the one press that closes it (§14.6).
  const dialogue = answerDialogue('none', () => 0);
  expect([printedPrograms(print), dialogue.presses]).toEqual([['NoMoreRoomForItemText'], 1]);
  expect(shownWholeText(dialogue.waits, programPages('NoMoreRoomForItemText')), 'the words as shown').toBe(true);
  expect([isObjectHidden('PokemonMansion1F', 2), host.bag.getCount('ESCAPE_ROPE'), host.textBox.active]).toEqual([false, 0, false]);
});

// §14.10 item 8: the three hidden items. A hidden item is found from a square beside it, facing it, and only once.
const HIDDEN: { floor: Floor; x: number; y: number; item: string; flag: string }[] = [
  { floor: 'PokemonMansion1F', x: 8, y: 16, item: 'MOON_STONE', flag: 'HIDDEN_ITEM_POKEMON_MANSION_1F_MOON_STONE' },
  { floor: 'PokemonMansion3F', x: 1, y: 9, item: 'MAX_REVIVE', flag: 'HIDDEN_ITEM_POKEMON_MANSION_3F_MAX_REVIVE' },
  { floor: 'PokemonMansionB1F', x: 1, y: 9, item: 'RARE_CANDY', flag: 'HIDDEN_ITEM_POKEMON_MANSION_B1F_RARE_CANDY' },
];
for (const H of HIDDEN) {
  it(`${H.floor} hidden ${H.item} at ${H.x},${H.y}: found from a square beside it, once only, and not again after a reload`, async () => {
    await arrive(H.floor);
    await approach(H.floor, H.x, H.y);
    const count = host.bag.getCount(H.item);
    expect(hasFlag(H.flag), 'not found yet').toBe(false);
    const print = vi.spyOn(TextBox.prototype, 'print');
    touchOnce();
    const run = runWithoutPress();
    expect([printedPrograms(print), run.closed], 'the text').toEqual([['FoundHiddenItemText'], true]);
    expect(run.seen.join(' ')).toContain(norm(getItemName(H.item)));
    expect([host.bag.getCount(H.item), hasFlag(H.flag)], 'bagged and flagged').toEqual([count + 1, true]);
    await arrive(H.floor);
    await approach(H.floor, H.x, H.y);
    print.mockClear();
    touchOnce(); settleOverworld();
    expect([printedPrograms(print), host.bag.getCount(H.item)], 'once only, also after a reload').toEqual([[], count + 1]);
    print.mockRestore();
  });
}

// §14.10 item 9: the four diaries, with the presses of §14.6 and the words of their programs.
const DIARIES: { floor: Floor; x: number; y: number; presses: number; program: string }[] = [
  { floor: 'PokemonMansion2F', x: 18, y: 2, presses: 4, program: 'PokemonMansion2FDiary1Text' },
  { floor: 'PokemonMansion2F', x: 3, y: 22, presses: 3, program: 'PokemonMansion2FDiary2Text' },
  { floor: 'PokemonMansion3F', x: 6, y: 12, presses: 2, program: 'PokemonMansion3FDiaryText' },
  { floor: 'PokemonMansionB1F', x: 16, y: 20, presses: 4, program: 'PokemonMansionB1FDiaryText' },
];
for (const D of DIARIES) {
  it(`${D.floor} diary at ${D.x},${D.y}: ${D.presses} presses, and the words of ${D.program}`, async () => {
    await arrive(D.floor);
    await approach(D.floor, D.x, D.y);
    touchOnce();
    const dialogue = answerDialogue('none', () => 0);
    expect(dialogue.presses, 'presses').toBe(D.presses);
    expect(shownWholeText(dialogue.waits, programPages(D.program)), 'the words as shown').toBe(true);
  });
}



// §14.10 item 10: after a battle. The floors are indoors, so a wild Pokémon can appear on any square (TryDoWildEncounter: from
// FIRST_INDOOR_MAP on, every tile but FOREST's uses wGrassRate). Only 3F's scientist fights with a door in range, (7,5).
const doorsAsSwitchSays = (floor: Floor, state: 'off' | 'on') => DOORS[floor][state].map(([x, y]) => [x, y, doorBlock(x, y)]);
/** A battle the player loses: the lead's HP is zeroed each battle frame, so it faints and the party runs out. */
function loseButtons(): ('a' | 'b')[] {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  session.state.wBattleMonHP = 0;
  return session.foreground === 'party' ? ['b'] : ['a'];
}
/** Starts the trainer's battle and fights it to the overworld. Each frame awaits: a blackout's warp is async. */
async function fightTrainerTo(T: Trainer, buttons: () => ('a' | 'b' | 'left' | 'up')[], done: () => boolean = () => host.state === 'overworld' && !host.textBox.active): Promise<{ atIntro: [number, number, number][]; watch: ReturnType<typeof watchWrites> }> {
  await startTrainer(T);
  const intro = answerDialogue('none', () => 0, () => host.state === 'battle');
  expect([T.name, intro.presses], `${T.name}: presses at the battle text`).toEqual([T.name, T.intro]);
  // The 3F doors as the battle starts: the map script has set them before the trainer's check (ASM order).
  const atIntro = DOORS.PokemonMansion3F.on.map(([x, y]): [number, number, number] => [x, y, doorBlock(x, y)]);
  const watch = watchWrites();
  for (let i = 0; i < 30000 && !done(); i++) {
    tick(buttons());
    // A warp's load finishes on a later turn of the event loop, not on a microtask: yield to it while the state is `transition`.
    if (host.state === 'transition') await new Promise<void>(resolve => setImmediate(resolve)); else await Promise.resolve();
  }
  return { atIntro, watch };
}
/** Ticks until the named map is loaded and the overworld is back (the escape's warp is async, so answerDialogue's synchronous ticks never reach it). */
async function runUntilMap(name: string, limit = 3000): Promise<void> {
  for (let frame = 0; frame < limit && (host.gameMap.mapData?.name !== name || host.state !== 'overworld' || host.fade !== 0); frame++) { tick(); await Promise.resolve(); }
}
// A battle reloads the map, as on the cartridge (.battleOccurred → EnterMap → LoadScreenRelatedData → LoadTileBlockMap): every
// door is open again until the map script's first pass writes them. Trainers: the settled state. Wild battles, below: the writes.
for (const on of [true, false]) {
  it(`a trainer battle won with the switch ${on ? 'on' : 'off'}: once settled, the 3F doors are what the switch says`, async () => {
    if (on) setFlag('EVENT_MANSION_SWITCH_ON'); else clearFlag('EVENT_MANSION_SWITCH_ON');
    const T = TRAINERS.find(t => t.name === '3F scientist')!;
    const { atIntro } = await fightTrainerTo(T, battleButtons);
    expect(host.state).toBe('overworld');
    const state = on ? 'on' : 'off';
    expect(atIntro, 'the doors as the battle starts').toEqual(DOORS.PokemonMansion3F[state]);
    settleOverworld();
    expect([switchOn(), doorsAsSwitchSays('PokemonMansion3F', state)], 'after the battle and a settle').toEqual([on, DOORS.PokemonMansion3F[state]]);
    expect(defeatedSet().has('PokemonMansion3F:scientist'), 'beaten').toBe(true);
  });
}
it('a battle lost with the switch on: an ordinary blackout, no error, the switch as it was until the island script runs', async () => {
  setFlag('EVENT_MANSION_SWITCH_ON');
  const T = TRAINERS.find(t => t.name === '3F scientist')!;
  // The loss's own texts are not in §14.6, so the buttons press through them; the loop ends once the blackout has left the floor.
  const { watch } = await fightTrainerTo(T, loseButtons, () => host.state === 'overworld' && !host.textBox.active && host.gameMap.mapData?.name !== 'PokemonMansion3F');
  expect(watch.starts, 'no redraw is begun after the loss').toEqual([]);
  expect(watch.redraws(), 'no redraw after the loss').toEqual([]);
  settleOverworld();
  // The save's last Pokémon Center is the game's default (PalletTown, main.ts's lastBlackoutWarp), so the blackout goes there.
  expect([host.state, host.gameMap.mapData?.name], 'blacked out to the last Pokémon Center').toEqual(['overworld', 'PalletTown']);
  expect(switchOn(), 'the switch as it was').toBe(true);
  await fresh('CinnabarIsland', 6, 4);
  for (let frame = 0; frame < 60; frame++) tick();
  expect(switchOn(), 'the island script clears it').toBe(false);
});

/** Walks until a wild Pokémon appears: every Random is 0, so the first step that may meet one does, and it is the table's first slot. */
async function meetWild(floor: Floor, from: [number, number], dir: Direction, party: ReturnType<typeof mon>[]): Promise<void> {
  clearFloorTrainers(floor);
  host.playerParty.length = 0;
  await world(floor, from[0], from[1], party);
  settleOverworld();
  // Turning on the spot can meet one too, and the first press may turn (the picture and wPlayerLastStopDirection can differ after a
  // load). So encounters are off until the step has begun: the battle is then on the square it ends on.
  for (let frame = 0; frame < 60 && !host.player.isMoving; frame++) { tick([dir]); await Promise.resolve(); }
  debugSwitches.noEncounters = false; host.ow.encounterCooldown = 0; pinOverworldRandom(0);
  for (let frame = 0; frame < 600 && host.state !== 'battle'; frame++) { tick([dir]); await Promise.resolve(); }
  unpinOverworldRandom(); debugSwitches.noEncounters = true;
  expect(host.state, 'a wild Pokémon appears').toBe('battle');
}
// [floor, start, direction, the square of the battle, the redraws there, the table's first slot (data/wild/maps/PokemonMansion*.asm)].
// The redraws are ReplaceTileBlock's range, worked out by hand: a door is drawn when its block lies between the view's first block
// and 4 rows and 6 blocks after it in memory, so also when it is off the screen to the right, like 1F's (12,6) and B1F's (13,8) here.
const WILD: [Floor, [number, number], Direction, [number, number], string[], [string, number]][] = [
  ['PokemonMansion1F', [17, 10], 'up', [17, 9], ['12,6', '8,3'], ['RATTATA', 34]],
  ['PokemonMansion2F', [18, 11], 'up', [18, 10], ['9,4'], ['RATTATA', 37]],
  ['PokemonMansion3F', [14, 8], 'up', [14, 7], ['7,2', '7,5'], ['RATTATA', 40]],
  ['PokemonMansionB1F', [16, 13], 'down', [16, 14], ['13,8', '8,8'], ['GRIMER', 35]],
];
for (const [floor, from, dir, square, redraws, [species, level]] of WILD) for (const state of ['off', 'on'] as const) {
  it(`${floor}: a wild ${species} at level ${level} beaten next to a door, switch ${state}: the doors are written and redrawn before the player can move`, async () => {
    if (state === 'on') setFlag('EVENT_MANSION_SWITCH_ON');
    await meetWild(floor, from, dir, [mon(150, 100)]);
    expect(at()).toEqual([floor, ...square]);
    let enemy: [number, number] | null = null;
    const watch = watchWrites();
    for (let frame = 0; frame < 20000 && host.state === 'battle'; frame++) {
      const live = host.session?.state;
      if (!enemy && live && live.wEnemyMonLevel > 0) enemy = [live.mem[A.wEnemyMonSpecies]!, live.wEnemyMonLevel];
      tick(frameNow() % 8 < 2 ? ['a'] : []); await Promise.resolve();
    }
    expect(enemy, 'the wild Pokémon').toEqual([speciesInternalId(species), level]);
    // The way back is held down from the battle's last frame on.
    const back = dir === 'up' ? 'down' : 'up';
    let moved = 0;
    for (let frame = 0; frame < 300 && !moved; frame++) { tick([back]); await Promise.resolve(); if (host.player.isMoving) moved = frameNow(); }
    expect(watch.writes.map(w => [w.x, w.y, w.block]), 'the doors written, in the ASM order').toEqual(DOORS[floor][state]);
    expect([watch.redraws(), switchOn()], 'the redraws and the switch').toEqual([redraws, state === 'on']);
    expect(moved, 'the first step comes after the last redraw').toBeGreaterThan(watch.starts[watch.starts.length - 1]!);
    expect(floorBlocks(floor)).toEqual(DOORS[floor][state].map(([, , block]) => block));
  });
}
it('a wild battle lost next to a door with the switch on: the blackout redraws nothing, and the switch stays as it was', async () => {
  setFlag('EVENT_MANSION_SWITCH_ON');
  const weak = mon(25, 2); weak.currentHp = 1;
  await meetWild('PokemonMansion3F', [14, 8], 'up', [weak]);
  const watch = watchWrites();
  for (let frame = 0; frame < 20000 && !(host.state === 'overworld' && at()[0] !== 'PokemonMansion3F'); frame++) {
    tick(frameNow() % 8 < 2 ? ['a'] : []);
    await new Promise<void>(resolve => setImmediate(resolve));
  }
  // The cartridge's AllPokemonFainted runs the map script once more: RedrawMapView returns (wIsInBattle is $ff), and what
  // ReplaceTileBlock wrote is gone with the map. The port queues no door for that pass, so nothing is written either.
  expect([watch.starts, watch.redraws()], 'nothing is redrawn').toEqual([[], []]);
  expect([at()[0], switchOn(), host.textBox.active]).toEqual(['PalletTown', true, false]);
});

// The save store (main_cinnabar.test.ts's stub): the save is plain JSON under one key.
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
/** The save's last Pokémon Center. The rig's default is PalletTown; the island's is where a player heals before the Mansion. */
function saveLastBlackout(destMap: string, destWarpId: number): void {
  for (const [key, value] of [...saveData]) {
    if (!value.includes('"lastBlackoutWarp"')) continue;
    const data = JSON.parse(value) as { lastBlackoutWarp: { destMap: string; destWarpId: number } };
    data.lastBlackoutWarp = { destMap, destWarpId };
    saveData.set(key, JSON.stringify(data));
  }
}

// §14.10 item 11: CONTINUE with the switch on, on 2F with the door at (3,11) in sight.
async function continueSavedGame(edit: () => void = () => {}): Promise<void> {
  host.writeSave();
  edit();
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
it('CONTINUE with the switch on, on 2F with a door in sight: the doors are as the switch says, and START redraws nothing', async () => {
  setFlag('EVENT_MANSION_SWITCH_ON');
  await fresh('PokemonMansion2F', 5, 11);
  await continueSavedGame();
  expect(at()).toEqual(['PokemonMansion2F', 5, 11]);
  expect(doorsAsSwitchSays('PokemonMansion2F', 'on')).toEqual(DOORS.PokemonMansion2F.on);
  const watch = watchWrites();
  host.openStartMenu();
  for (let frame = 0; frame < 60; frame++) tick();
  for (let frame = 0; frame < 2000 && host.state !== 'overworld'; frame++) tick(frameNow() % 16 < 8 ? ['b'] : []);
  for (let frame = 0; frame < 60; frame++) tick();
  expect([watch.writes, watch.starts, switchOn()], 'opening and closing START').toEqual([[], [], true]);
});

// §14.10 item 12: BICYCLE, ESCAPE ROPE and DIG. The item's own text, then where the player lands and the switch.
function tapButton(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}
async function useBagItemLive(id: 'BICYCLE' | 'ESCAPE_ROPE'): Promise<void> {
  host.bag.items = [{ id, count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tapButton('a');
  for (let frame = 0; frame < 16; frame++) tick(); tapButton('a');
  if (id === 'ESCAPE_ROPE') { for (let frame = 0; frame < 3; frame++) tick(); tapButton('a'); }
}
it('BICYCLE on 2F: "No cycling allowed here."', async () => {
  await arrive('PokemonMansion2F');
  await useBagItemLive('BICYCLE');
  for (let frame = 0; frame < 1000 && !host.textBox.isWaitingForInput; frame++) tick();
  expect(host.textBox.isWaitingForInput, 'the bicycle text waits').toBe(true);
  expect(norm(text())).toContain(norm('No cycling allowed here.'));
  expect([host.gameMap.mapData?.name, host.bag.getCount('BICYCLE')]).toEqual(['PokemonMansion2F', 1]);
});
it('ESCAPE ROPE on 1F: the island, the bag one lighter, and the island script clears the switch', async () => {
  await arrive('PokemonMansion1F');
  await continueSavedGame(() => saveLastBlackout('CinnabarIsland', 3));
  expect([at()[0], switchOn()]).toEqual(['PokemonMansion1F', true]);
  await useBagItemLive('ESCAPE_ROPE');
  await runUntilMap('CinnabarIsland');
  expect(host.gameMap.mapData?.name, 'landed').toBe('CinnabarIsland');
  for (let frame = 0; frame < 60; frame++) tick();
  expect([switchOn(), host.bag.getCount('ESCAPE_ROPE')]).toEqual([false, 0]);
});
it('DIG on B1F: the island, and the island script clears the switch', async () => {
  await arrive('PokemonMansionB1F');
  await continueSavedGame(() => saveLastBlackout('CinnabarIsland', 3));
  expect([at()[0], switchOn()]).toEqual(['PokemonMansionB1F', true]);
  const digger = createPokemon('RATTATA', 10)!; digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
  host.playerParty.length = 0; host.playerParty.push(digger);
  setPartyAndBillsSavedMenuItem(0); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick(); tapButton('a');
  for (let frame = 0; frame < 24; frame++) tick(); tapButton('a');
  for (let frame = 0; frame < 5; frame++) tick(); tapButton('a');
  await runUntilMap('CinnabarIsland');
  expect(host.gameMap.mapData?.name, 'landed').toBe('CinnabarIsland');
  for (let frame = 0; frame < 60; frame++) tick();
  expect(switchOn()).toBe(false);
});

