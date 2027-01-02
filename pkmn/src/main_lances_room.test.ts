// I2 checkpoint-02 through main.ts: Agatha's exit into Lance's room, Lance, and the Champion's room. The helpers are copied
// from main_elite_four.test.ts (its copies are module-local); the unit tests in overworld/ pin each state on its own.
// Coordinates are steps (2 tiles); a block is 2 steps, so the entrance blocks (2,6),(3,6) cover steps x 4–7, y 12–13.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { Direction, GameButton } from './core';
import * as audio from './audio';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from './events';
import { joyIgnore } from './input/joy_ignore';
import { GameMap } from './overworld/map';
import { isObjectHidden } from './overworld/toggleable_objects';
import { getActiveScript, isScriptBattlePending, initScript, updateScript } from './script/script_controller';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { setRivalStarter } from './core/player_state';
import { isNoMapMusic, setNoMapMusic } from './audio/audio_flags';
import { D } from './battle/battle_end_state';
import { W_TRAINER_NO, speciesInternalId } from './battle/battle_trainer_party';
import { getTrainerClass } from './battle/trainer_ai';
import { A, PARTYMON_STRUCT_LENGTH } from './battle/battle_state';
import { LANCES_ROOM, LANCE_BEAT_EVENT, LANCE_LOCK_EVENT, LANCE_TRAINER_EVENT, LANCE_TRAINER_KEY } from './overworld/lances_room';
import { CHAMPIONS_ROOM } from './overworld/champions_room';
import { BEAT_CHAMPION_RIVAL_EVENT } from './story/champions_room';

type Sfx = { mock: { calls: unknown[][] }; mockRestore: () => void };

const live = host as typeof host & { defeatedTrainers: Set<string> };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const fieldText = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const LANCE_FLAGS = [LANCE_TRAINER_EVENT, LANCE_BEAT_EVENT, LANCE_LOCK_EVENT, BEAT_CHAMPION_RIVAL_EVENT];
const npcNamed = (id: string) => host.overworldDeps().npcs.find(npc => npc.data.id === id)!;
const lanceNpc = () => npcNamed('lance');
/** The last block written to an entrance square. The base map already holds the locked pair (data/maps/LancesRoom.json), so
 *  getBlock cannot tell a locked door from an open one: the write log is the runtime state these tests check. */
function lastWrite(writes: { x: number; y: number; block: number }[], x: number, y: number): number | undefined {
  const matches = writes.filter(write => write.x === x && write.y === y);
  return matches[matches.length - 1]?.block;
}
const goInsideCount = (sfx: Sfx) => sfx.mock.calls.filter(([name]) => name === 'go_inside').length;
let fieldWaitTexts: string[] = [];
let dialogueWaits: string[] = [];

function tap(button: GameButton): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick([button]); tick(); tick();
}

/** isWaitingForInput is already true during ProtectedDelay3, which reads no buttons: a tap there is lost, not a press. */
function passProtectedDelay(): void {
  for (let frame = 0; frame < 4; frame++) tick();
}

function pressAAndRecordClose(): number {
  while (frameNow() % 4 !== 0) tick();
  let closed = -1;
  for (const buttons of [['a'], ['a'], [], []] as const) {
    tick([...buttons]);
    if ((host.textBox.hidesWindow || !host.textBox.active) && closed < 0) closed = frameNow();
  }
  return closed;
}

async function finishField(limit = 9000): Promise<number> {
  let presses = 0;
  fieldWaitTexts = [];
  for (let frame = 0; frame < limit && (host.state !== 'overworld' || host.textBox.active || getActiveScript()); frame++) {
    if (getActiveScript()?.commands[getActiveScript()!.index]?.type === 'yesNoChoice') { presses++; tap('a'); }
    else if (host.textBox.active && host.textBox.isWaitingForInput) {
      presses++; fieldWaitTexts.push(fieldText()); passProtectedDelay();
      pressAAndRecordClose();
    }
    else { tick(); await Promise.resolve(); }
  }
  return presses;
}

/** Presses through the text and scripts of a whole room scene until the room is at script 0 and the input is free. */
async function finishScene(mapName: string, limit = 30000): Promise<number> {
  let presses = 0, sawScene = false;
  fieldWaitTexts = [];
  for (let frame = 0; frame < limit; frame++) {
    const script = getActiveScript();
    if (script || host.textBox.active) sawScene = true;
    if (script?.commands[script.index]?.type === 'yesNoChoice') { presses++; tap('a'); }
    else if (host.textBox.active && host.textBox.isWaitingForInput) {
      presses++; fieldWaitTexts.push(fieldText()); passProtectedDelay(); pressAAndRecordClose();
    }
    else if ((sawScene || frame > 300) && host.state === 'overworld' && getMapScript(mapName) === 0 && !host.textBox.active && !script
      && !host.player.isSimulatedWalk && !host.player.isMoving && joyIgnore() === 'none') return presses;
    else { tick(); await Promise.resolve(); }
  }
  throw new Error(`${mapName} scene did not finish: state ${getMapScript(mapName)} at ${at().join(',')}`);
}

async function pressAUntil(predicate: () => boolean, limit = 6000): Promise<void> {
  for (let frame = 0; frame < limit && !predicate(); frame++) {
    tick(['a']); tick(['a']); tick(); tick(); await Promise.resolve();
  }
  expect(predicate(), `A reaches live state ${host.state} at ${at().join(',')}`).toBe(true);
}

async function waitForIdle(limit = 6000): Promise<void> {
  let quiet = 0;
  for (let frame = 0; frame < limit; frame++) {
    if (host.state === 'overworld' && !host.player.isMoving && !host.ow.doorExitStep
      && !host.player.isSimulatedWalk && !host.textBox.active && !getActiveScript() && joyIgnore() === 'none') {
      if (++quiet >= 8) return;
    } else quiet = 0;
    tick();
    if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
    else await Promise.resolve();
  }
  throw new Error(`overworld did not settle: ${at().join(',')} state=${host.state} script=${JSON.stringify(getActiveScript())}`);
}

async function waitForBattle(): Promise<number> {
  let presses = 0;
  dialogueWaits = [];
  for (let frame = 0; frame < 9000 && host.state !== 'battle'; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) { presses++; dialogueWaits.push(fieldText()); passProtectedDelay(); tap('a'); }
    else { tick(); await Promise.resolve(); }
  }
  expect(host.state, `trainer battle starts after ${at().join(',')}`).toBe('battle');
  return presses;
}

function winner() {
  const fighter = mon(25, 100);
  fighter.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  return fighter;
}

/** A one-HP party that can only TACKLE: the trainer wins, and the blackout follows. */
function weakParty(): void {
  const weak = mon(25, 2); weak.currentHp = 1; weak.moves = [{ id: 'TACKLE', pp: 35, maxPp: 35 }];
  host.playerParty.splice(0, host.playerParty.length, weak);
}

function battlePulse(): GameButton[] {
  const session = host.session;
  if (!session) return frameNow() % 4 === 0 ? ['a'] : [];
  if (session.state.wBattleMonHP > 0 && session.state.wBattleMonHP < 150) session.state.wBattleMonHP = 190;
  if (session.state.wEnemyMonHP > 1) session.state.wEnemyMonHP = 1;
  const line = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (frameNow() % 4 !== 0) return [];
  if (session.foreground === 'party') return ['b'];
  if (line(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
    if (line(16).includes('▶')) return ['up'];
  }
  return ['a'];
}

/** The enemy's party as (species, level) rows, read from the live battle WRAM. */
function enemyParty(): (readonly [number, number])[] {
  const session = host.session!;
  return Array.from({ length: session.state.mem[D.wEnemyPartyCount]! }, (_, index) => {
    const base = A.wEnemyMons + index * PARTYMON_STRUCT_LENGTH;
    return [session.state.mem[base]!, session.state.mem[base + 33]!] as const;
  });
}

async function runBattle(): Promise<void> {
  for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++) {
    tick(battlePulse());
    if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
    else await Promise.resolve();
  }
  const session = host.session;
  if (host.state === 'battle' && session) {
    const screen = session.screen.cells.slice(14 * 20, 17 * 20).join('');
    throw new Error(`battle still running: foreground ${session.foreground}, player HP ${session.state.wBattleMonHP}, enemy HP ${session.state.wEnemyMonHP}, rows 14–16 “${screen}”`);
  }
}

/** Plays the trainer battle to its end and the field text after it. */
async function winBattle(mapName: string): Promise<number> {
  await runBattle();
  expect(host.state, `trainer battle returns to the field (${mapName})`).not.toBe('battle');
  // The scene after the battle is over when the room is back at script 0 with nothing on screen: the text and scripts of
  // later passes are pressed through here, so nothing is missed between two of them.
  const presses = await finishScene(mapName);
  await waitForIdle();
  return presses;
}

/** Plays a one-HP party into the trainer's battle and waits out the blackout, which ends on the plateau. */
async function loseOnPurpose(mapName: string): Promise<void> {
  await waitForBattle();
  for (let frame = 0; frame < 50000 && host.state === 'battle'; frame++) { tick(frameNow() % 4 === 0 ? ['a'] : []); await Promise.resolve(); }
  expect(host.state, 'the one-HP party loses the battle').not.toBe('battle');
  if (mapName === CHAMPIONS_ROOM) {
    expect([getActiveScript(), isScriptBattlePending()], 'the blackout abandons the script before the fade').toEqual([null, false]);
  }
  for (let frame = 0; frame < 12000 && host.gameMap.mapData?.name === mapName; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
    else { tick(); await Promise.resolve(); }
  }
  await finishField();
  await waitForIdle();
}

/** Records every ReplaceTileBlock write, so a test can check the entrance's two blocks and their order. */
function watchBlockWrites(): { writes: { x: number; y: number; block: number }[]; restore: () => void } {
  const writes: { x: number; y: number; block: number }[] = [];
  const replace = GameMap.prototype.replaceBlock;
  const spy = vi.spyOn(GameMap.prototype, 'replaceBlock').mockImplementation(function (this: GameMap, x: number, y: number, block: number) {
    writes.push({ x, y, block });
    return replace.call(this, x, y, block);
  });
  return { writes, restore: () => spy.mockRestore() };
}

function placePlayer(x: number, y: number, direction: Direction): void {
  host.player.setTilePosition(2 * x, 2 * y);
  host.player.direction = direction;
  host.ow.doorExitStep = false; host.ow.justWarped = false;
}

/** The shortest walk to (x,y) around the visible NPCs and the squares in `avoid`, or null when none exists. */
function findPath(x: number, y: number, avoid: readonly (readonly [number, number])[] = []): Direction[] | null {
  type Node = { x: number; y: number; path: Direction[] };
  const directions: readonly [Direction, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  const start: Node = { x: host.player.mapStepX, y: host.player.mapStepY, path: [] };
  const queue: Node[] = [start], seen = new Set([`${start.x},${start.y}`]);
  const people = host.overworldDeps().npcs.filter(npc => !npc.hidden).map(npc => `${npc.mapStepX},${npc.mapStepY}`);
  const blocked = new Set(avoid.map(([ax, ay]) => `${ax},${ay}`));
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i]!;
    if (cur.x === x && cur.y === y) return cur.path;
    for (const [dir, dx, dy] of directions) {
      const nx = cur.x + dx, ny = cur.y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= host.gameMap.width * 2 || ny >= host.gameMap.height * 2 || seen.has(key)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny) || (people.includes(key) && key !== `${x},${y}`)) continue;
      if (blocked.has(key) && key !== `${x},${y}`) continue;
      seen.add(key); queue.push({ x: nx, y: ny, path: [...cur.path, dir] });
    }
  }
  return null;
}

async function walkTo(x: number, y: number, avoid: readonly (readonly [number, number])[] = []): Promise<void> {
  for (let attempt = 0; attempt < 200 && (host.player.mapStepX !== x || host.player.mapStepY !== y); attempt++) {
    const found = findPath(x, y, avoid);
    expect(found, `a path to ${x},${y} from ${at().join(',')}`).not.toBeNull();
    if (!found?.length) return;
    await step(found[0]!);
  }
  expect(at(), `player reaches ${x},${y}`).toEqual([host.gameMap.mapData?.name, x, y]);
}

function clearLeagueState(): void {
  for (const flag of LANCE_FLAGS) clearFlag(flag);
  for (const flag of ['EVENT_BEAT_AGATHAS_ROOM_TRAINER_0', 'STARTED_ELITE_4']) clearFlag(flag);
  live.defeatedTrainers.clear();
  for (const room of ['LoreleisRoom', 'BrunosRoom', 'AgathasRoom', LANCES_ROOM, CHAMPIONS_ROOM]) setMapScript(room, 0);
  setRivalStarter(undefined);
}

/** The save round trip needs a working localStorage. Each test starts empty, as the Elite Four test's save does. */
function installMemoryStorage(): void {
  const storage = new Map<string, string>();
  Object.assign(globalThis, { localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
    removeItem: (key: string) => { storage.delete(key); },
    clear: () => storage.clear(),
    key: (index: number) => [...storage.keys()][index] ?? null,
    get length() { return storage.size; },
  } });
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); clearLeagueState();
  debugSwitches.noEncounters = true;
  installMemoryStorage();
  // The victory bit is module state, not rig state: each case starts without it, as the cartridge's WRAM does on a fresh load.
  setNoMapMusic(false);
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  initScript([]); updateScript({ textBox: host.textBox } as never, false);
  host.reset(); vi.restoreAllMocks();
});

/** writeSave, reset and loadSavedGame, as main_elite_four.test.ts does: what the save keeps survives, transient bits do not. */
async function saveRoundTrip(): Promise<void> {
  host.writeSave();
  host.reset();
  await host.loadSavedGame();
  host.state = 'overworld';
  await waitForIdle();
}

/** The 38 steps of the walk-in from (24,16): six LEFT, seven DOWN, twelve LEFT, thirteen UP, as the ROM list reads backwards. */
function walkInSteps(): [number, number][] {
  const steps: [number, number][] = [];
  let x = 24, y = 16;
  for (let i = 0; i < 6; i++) steps.push([--x, y]);
  for (let i = 0; i < 7; i++) steps.push([x, ++y]);
  for (let i = 0; i < 12; i++) steps.push([--x, y]);
  for (let i = 0; i < 13; i++) steps.push([x, --y]);
  return steps;
}

/** Agatha's win and the north step into Lance's room. The walk-in starts on the pass after the warp; nothing else is pressed. */
async function beatAgathaAndExitNorth(): Promise<void> {
  host.money = 3000;
  await world('AgathasRoom', 5, 3, [winner()]);
  placePlayer(5, 3, 'up');
  await pressAUntil(() => host.state === 'textbox');
  await waitForBattle();
  await winBattle('AgathasRoom');
  expect(getMapScript(CHAMPIONS_ROOM), 'Agatha’s win arms the Champion’s room').toBe(1);
  await walkTo(4, 1);
  // One held UP is the north step: the warp, its fade and the arrival follow without further input.
  for (let frame = 0; frame < 600 && host.gameMap.mapData?.name !== LANCES_ROOM; frame++) { tick(['up']); await Promise.resolve(); }
  expect(host.gameMap.mapData?.name, 'the north step enters Lance’s room').toBe(LANCES_ROOM);
}

/** The whole walk-in: the player stands on (6,10), the door is open and nothing is locked. */
async function enterLanceRoom(): Promise<void> {
  await beatAgathaAndExitNorth();
  await waitForIdle();
  expect(at(), 'the walk-in ends at (6,10) with input back').toEqual([LANCES_ROOM, 6, 10]);
}

/** The walk-in and the lock on (6,11): the state the loss and the rematch tests start from. */
async function reachLanceRoomLocked(): Promise<void> {
  await enterLanceRoom();
  await step('down');
  await waitForIdle();
  expect(hasFlag(LANCE_LOCK_EVENT), 'stepping onto (6,11) locks the door').toBe(true);
}

/** Lance’s trainer battle from (6,10) by walking north to (6,2); the player stands on (6,2) afterwards. */
async function walkToLanceTrigger(): Promise<void> {
  for (let y = at()[2]! - 1; y >= 2; y--) await step('up');
  expect(at(), 'the trigger is (6,2), one square below Lance at (6,1)').toEqual([LANCES_ROOM, 6, 2]);
}

/**
 * The Indigo Plateau nurse heals here, which makes IndigoPlateau the blackout warp (as the Elite Four test does). Without it
 * the warp is PalletTown, the game's default, and a Lance loss would not return the player to the plateau.
 */
async function healAtIndigoPlateauLobby(): Promise<void> {
  await world('IndigoPlateau', 9, 6, [winner()]);
  await step('up');
  expect(host.gameMap.mapData?.name).toBe('IndigoPlateauLobby');
  placePlayer(7, 7, 'up');
  await pressAUntil(() => host.state === 'script' || host.textBox.active);
  await finishField();
  await waitForIdle();
  expect(host.lastBlackoutWarp).toEqual({ destMap: 'IndigoPlateau', destWarpId: 0 });
}

describe('Agatha into Lance’s room: the walk-in, the lock and the door (checkpoint-02, §11.8 item 1)', () => {
  it('the walk-in is the 38 steps from (24,16) to (6,10), and every button tapped during it changes nothing', async () => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    await beatAgathaAndExitNorth();
    const presses: GameButton[][] = [['up'], [], ['start'], ['b'], ['left'], [], ['a'], ['down'], ['select'], ['right'], []];
    const trace: [number, number][] = [];
    const states = new Set<string>();
    let settled = 0, started = false;
    for (let frame = 0; frame < 3000 && settled < 30; frame++) {
      // The buttons are pressed only until the walk has reached (6,10): afterwards they would move the free player.
      tick(trace.length >= 39 ? [] : presses[frame % presses.length]!);
      await Promise.resolve();
      if (host.gameMap.mapData?.name !== LANCES_ROOM) continue;
      const here: [number, number] = [host.player.mapStepX, host.player.mapStepY];
      // The map name changes before the warp places the player: the trace starts on the warp square.
      if (!started) { if (here[0] !== 24 || here[1] !== 16) continue; started = true; }
      states.add(String(host.state));
      const last = trace[trace.length - 1];
      if (!last || last[0] !== here[0] || last[1] !== here[1]) trace.push(here);
      settled = here[0] === 6 && here[1] === 10 && !getActiveScript() && host.state === 'overworld' ? settled + 1 : 0;
    }
    expect(trace, 'the 38 steps, from the warp square, in the ROM order').toEqual([[24, 16], ...walkInSteps()]);
    expect([...states].filter(state => !['overworld', 'script', 'transition'].includes(state)), 'no menu or battle during the walk').toEqual([]);
    expect([goInsideCount(sfx), hasFlag(LANCE_LOCK_EVENT), getMapScript(LANCES_ROOM), joyIgnore(), getActiveScript()],
      'the walk crosses row 11 without locking').toEqual([0, false, 0, 'none', null]);
    await step('down');
    await waitForIdle();
    expect([at(), hasFlag(LANCE_LOCK_EVENT), goInsideCount(sfx)], 'control at (6,10): the first step onto (6,11) locks').toEqual([[LANCES_ROOM, 6, 11], true, 1]);
    sfx.mockRestore();
  });

  it('(5,11) locks the door too: the locked door is a wall, the sound and block writes come once, and the save keeps the lock', async () => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    const blocks = watchBlockWrites();
    await enterLanceRoom();
    expect(findPath(6, 12), 'the open door is a way through').not.toBeNull();
    await walkTo(5, 10, [[6, 11]]);
    await step('down');
    await waitForIdle();
    expect([hasFlag(LANCE_LOCK_EVENT), goInsideCount(sfx)], 'the (5,11) square sets the lock and plays go_inside once').toEqual([true, 1]);
    expect(blocks.writes.filter(write => write.y === 6 && (write.x === 2 || write.x === 3)).slice(-2),
      'the lock writes the two entrance blocks, in order').toEqual([{ x: 2, y: 6, block: 0x72 }, { x: 3, y: 6, block: 0x73 }]);
    expect(findPath(6, 12), 'the locked door is a wall').toBeNull();
    const writes = blocks.writes.length;
    await step('right');
    await waitForIdle();
    expect([goInsideCount(sfx), blocks.writes.length - writes], 'the second square plays nothing and rewrites nothing').toEqual([1, 0]);
    await saveRoundTrip();
    expect([at()[0], hasFlag(LANCE_LOCK_EVENT), lastWrite(blocks.writes, 2, 6), lastWrite(blocks.writes, 3, 6), goInsideCount(sfx)],
      'the save keeps the lock, and the reload writes the locked blocks without a sound').toEqual([LANCES_ROOM, true, 0x72, 0x73, 1]);
    blocks.restore(); sfx.mockRestore();
  });

  it('beating Lance without stepping back leaves the door open, and row 11 never locks afterwards', async () => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    const blocks = watchBlockWrites();
    await enterLanceRoom();
    expect([lastWrite(blocks.writes, 2, 6), lastWrite(blocks.writes, 3, 6), hasFlag(LANCE_LOCK_EVENT)]).toEqual([0x31, 0x32, false]);
    await walkToLanceTrigger();
    await waitForBattle();
    await winBattle(LANCES_ROOM);
    expect([hasFlag(LANCE_LOCK_EVENT), hasFlag(LANCE_BEAT_EVENT), lastWrite(blocks.writes, 2, 6), lastWrite(blocks.writes, 3, 6)])
      .toEqual([false, true, 0x31, 0x32]);
    for (let i = 0; i < 13; i++) await step('down');
    await waitForIdle();
    expect([at(), hasFlag(LANCE_LOCK_EVENT), goInsideCount(sfx), lastWrite(blocks.writes, 2, 6), lastWrite(blocks.writes, 3, 6)],
      'walking back south crosses row 11 and the open door with no lock').toEqual([[LANCES_ROOM, 6, 15], false, 0, 0x31, 0x32]);
    sfx.mockRestore();
  });
});

describe('Lance’s triggers and battle (checkpoint-02, §11.8 items 2 and 4)', () => {
  it('walking onto (6,2) with no A starts Lance’s battle; the win sets the trainer and after-text events and the room goes quiet', async () => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    const blocks = watchBlockWrites();
    await reachLanceRoomLocked();
    await walkToLanceTrigger();
    expect(live.defeatedTrainers.has(LANCE_TRAINER_KEY), 'Lance is not beaten yet').toBe(false);
    const introPresses = await waitForBattle();
    const endPresses = await winBattle(LANCES_ROOM);
    expect([hasFlag(LANCE_TRAINER_EVENT), hasFlag(LANCE_BEAT_EVENT), live.defeatedTrainers.has(LANCE_TRAINER_KEY),
      getMapScript(LANCES_ROOM), joyIgnore(), getActiveScript()]).toEqual([true, true, true, 0, 'none', null]);
    expect(fieldWaitTexts.some(text => /dragons lost to you/.test(text)), 'the after text is shown').toBe(true);
    // §11.6: Lance before is 12 presses inside the box plus the closing press (13); Lance after is 13 plus one (14).
    expect([introPresses, endPresses], 'Lance before and after press totals (brief §11.6: 13 and 14)').toEqual([13, 14]);
    expect(goInsideCount(sfx), 'the sound came once, at the lock').toBe(1);
    expect([lastWrite(blocks.writes, 2, 6), lastWrite(blocks.writes, 3, 6)], 'the battle return keeps the locked door').toEqual([0x72, 0x73]);
    expect(isNoMapMusic(), 'Lance’s win does not set the Champion’s victory bit').toBe(false);
    blocks.restore(); sfx.mockRestore();
  });

  it('walking onto (5,1) with no A starts Lance’s battle as well: Lance keeps his facing, the party is his, and the waits match (6,2)', async () => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    await enterLanceRoom();
    const money = host.money;
    await walkTo(5, 2, [[6, 2], [5, 1]]);
    const lanceFacing = lanceNpc().direction;
    await step('up');
    expect([at(), host.player.direction], 'the trigger (5,1) starts the battle on the step').toEqual([[LANCES_ROOM, 5, 1], 'up']);
    const introPresses = await waitForBattle();
    const lance = getTrainerClass('LANCE')!;
    const session = host.session!;
    expect([session.state.mem[D.wTrainerClass], session.state.mem[W_TRAINER_NO]]).toEqual([lance.id, 1]);
    expect(enemyParty(), 'Lance’s party 0').toEqual(lance.parties[0]!.map(row => [speciesInternalId(row.species), row.level]));
    expect(lanceNpc().direction, 'Lance does not turn to the player').toBe(lanceFacing);
    const endPresses = await winBattle(LANCES_ROOM);
    expect([introPresses, endPresses]).toEqual([13, 14]);
    expect([hasFlag(LANCE_TRAINER_EVENT), hasFlag(LANCE_BEAT_EVENT), live.defeatedTrainers.has(LANCE_TRAINER_KEY)]).toEqual([true, true, true]);
    expect(host.money, 'the trainer pays a prize').toBeGreaterThan(money);
    sfx.mockRestore();
  });

  it('the after text sets the trainer flag and key first and EVENT_BEAT_LANCE last, with the box still open', async () => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    await enterLanceRoom();
    await walkToLanceTrigger();
    await waitForBattle();
    await runBattle();
    type Sample = { active: boolean; waiting: boolean; trainer: boolean; key: boolean; beat: boolean };
    const samples: Sample[] = [];
    let sawScene = false;
    for (let frame = 0; frame < 9000; frame++) {
      if (getActiveScript() || host.textBox.active) sawScene = true;
      if (sawScene && host.state === 'overworld' && getMapScript(LANCES_ROOM) === 0 && !host.textBox.active && !getActiveScript()
        && joyIgnore() === 'none') break;
      samples.push({ active: host.textBox.active, waiting: host.textBox.isWaitingForInput, trainer: hasFlag(LANCE_TRAINER_EVENT),
        key: live.defeatedTrainers.has(LANCE_TRAINER_KEY), beat: hasFlag(LANCE_BEAT_EVENT) });
      if (host.textBox.active && host.textBox.isWaitingForInput) { passProtectedDelay(); pressAAndRecordClose(); }
      else { tick(); await Promise.resolve(); }
    }
    const firstBeat = samples.findIndex(sample => sample.beat);
    expect(firstBeat, 'EVENT_BEAT_LANCE is set during the scene').toBeGreaterThan(-1);
    expect(samples.slice(0, firstBeat).some(sample => sample.beat), 'no earlier frame has it').toBe(false);
    const firstBox = samples.findIndex(sample => sample.active);
    expect(samples[firstBox], 'when the after text opens, the trainer flag and key are set and EVENT_BEAT_LANCE is not')
      .toMatchObject({ trainer: true, key: true, beat: false });
    expect(samples[firstBeat], 'when EVENT_BEAT_LANCE appears, the trainer flag and key are set and the box is still open')
      .toMatchObject({ active: true, trainer: true, key: true });
    expect(isNoMapMusic()).toBe(false);
    sfx.mockRestore();
  });

  it('after the win, walking onto the triggers starts nothing, A at Lance shows the rematch text, and both north mats are ChampionsRoom 0 in the warp data', async () => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    await enterLanceRoom();
    await walkToLanceTrigger();
    await waitForBattle();
    await winBattle(LANCES_ROOM);
    // A at Lance from (6,2): the rematch text, and no battle.
    host.player.direction = 'up';
    tap('a');
    for (let frame = 0; frame < 600 && !host.textBox.active; frame++) { tick(frameNow() % 4 === 0 ? ['a'] : []); await Promise.resolve(); }
    for (let frame = 0; frame < 600 && !/I still can.t believe my/.test(fieldText()); frame++) { tick(); await Promise.resolve(); }
    expect(fieldText(), 'A after the win shows the rematch text only').toMatch(/I still can.t believe my/);
    await finishField();
    expect(host.state, 'A starts no battle').not.toBe('battle');
    // Both triggers are inert now.
    await walkTo(5, 2, [[6, 2], [5, 1]]);
    await step('up');
    expect([host.state, at()], 'the (5,1) square starts nothing after the win').toEqual(['overworld', [LANCES_ROOM, 5, 1]]);
    expect(host.gameMap.mapData?.warps.filter(warp => warp.y === 0).map(warp => [warp.x, warp.y, warp.destMap, warp.destWarpId]),
      'both north mats enter ChampionsRoom 0').toEqual([[5, 0, CHAMPIONS_ROOM, 0], [6, 0, CHAMPIONS_ROOM, 0]]);
    expect(findPath(7, 0), 'the eastern approach is blocked').toBeNull();
    // Release UP on the west mat, then cross behind Lance.
    for (let i = 0; i < 40 && !host.player.isMoving; i++) tick(['up']);
    await waitForIdle();
    expect(at()).toEqual([LANCES_ROOM, 5, 0]);
    await step('right');
    expect(at()).toEqual([LANCES_ROOM, 6, 0]);
    await step('up');
    expect(at()[0]).toBe(CHAMPIONS_ROOM);
    await waitForBattle();
    await winBattle(CHAMPIONS_ROOM);
    sfx.mockRestore();
  });
});

describe('Lance’s loss, the reset and the replay (checkpoint-02, §11.8 item 4)', () => {
  it('preserves Lance flags and key when entering the lobby without STARTED_ELITE_4', async () => {
    const flags = [LANCE_TRAINER_EVENT, LANCE_BEAT_EVENT, LANCE_LOCK_EVENT];
    for (const event of flags) setFlag(event);
    live.defeatedTrainers.add(LANCE_TRAINER_KEY);
    await world('IndigoPlateau', 9, 6, [winner()]);
    await step('up');
    await waitForIdle();
    expect(at()[0]).toBe('IndigoPlateauLobby');
    expect(hasFlag('STARTED_ELITE_4')).toBe(false);
    expect(flags.map(flag => hasFlag(flag))).toEqual([true, true, true]);
    expect(live.defeatedTrainers.has(LANCE_TRAINER_KEY)).toBe(true);
  });

  it('losing to Lance blacks out to Indigo Plateau with half the money; Lance’s room returns to script 0 and sets neither event', async () => {
    await healAtIndigoPlateauLobby();
    await reachLanceRoomLocked();
    weakParty();
    host.money = 12000;
    await walkToLanceTrigger();
    await loseOnPurpose(LANCES_ROOM);
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'IndigoPlateau', destWarpId: 0 });
    expect([at(), host.money, getMapScript(LANCES_ROOM), joyIgnore(), getActiveScript()]).toEqual([['IndigoPlateau', 9, 6], 6000, 0, 'none', null]);
    expect([hasFlag(LANCE_TRAINER_EVENT), hasFlag(LANCE_BEAT_EVENT), live.defeatedTrainers.has(LANCE_TRAINER_KEY)])
      .toEqual([false, false, false]);
    expect(hasFlag(LANCE_LOCK_EVENT), 'the lock stays until the challenge is reset').toBe(true);
    expect(getMapScript(CHAMPIONS_ROOM), 'Agatha’s win still has the Champion armed').toBe(1);
  });

  it('Lance’s north exit reaches the Champion’s room; with no starter the rival battle is trainer 2, and the animations are ON by then', async () => {
    await beatLanceAndEnterChampionRoom();
    expect(host.gameMap.mapData?.name, 'the north exit of Lance’s room leads into the Champion’s room').toBe(CHAMPIONS_ROOM);
    expect(host.optionMenu.options.animation).toBe('OFF');
    await waitForBattle();
    const session = host.session!;
    expect(session.state.wOptions).toBe(0x41);
    const rival = getTrainerClass('RIVAL3')!;
    expect([session.state.mem[D.wTrainerClass], session.state.mem[W_TRAINER_NO], host.optionMenu.options.animation])
      .toEqual([rival.id, 2, 'ON']);
    await winBattle(CHAMPIONS_ROOM);
  });

  it('the lobby resets Lance’s challenge on the way back and keeps EVENT_BEAT_CHAMPION_RIVAL; the replay beats Agatha, rearms the Champion, and fights Lance and the rival again', async () => {
    await healAtIndigoPlateauLobby();
    await reachLanceRoomLocked();
    weakParty();
    host.money = 12000;
    await walkToLanceTrigger();
    // The challenge starts when Lorelei’s room is entered; this test does not walk the three rooms, so it sets the flag that entry sets.
    setFlag('STARTED_ELITE_4');
    await loseOnPurpose(LANCES_ROOM);
    expect([at(), hasFlag('STARTED_ELITE_4'), hasFlag(LANCE_LOCK_EVENT)], 'the loss keeps the challenge started and the lock set').toEqual([['IndigoPlateau', 9, 6], true, true]);
    // An unrelated key, and the Champion's flag, which the reset keeps.
    live.defeatedTrainers.add('PewterGym:brock');
    setFlag(BEAT_CHAMPION_RIVAL_EVENT);
    await step('up');
    await finishField();
    await waitForIdle();
    expect(host.gameMap.mapData?.name).toBe('IndigoPlateauLobby');
    expect([hasFlag(LANCE_TRAINER_EVENT), hasFlag(LANCE_BEAT_EVENT), hasFlag(LANCE_LOCK_EVENT), live.defeatedTrainers.has(LANCE_TRAINER_KEY),
      hasFlag('STARTED_ELITE_4'), live.defeatedTrainers.has('PewterGym:brock'), hasFlag(BEAT_CHAMPION_RIVAL_EVENT)],
    'the lobby reset clears Lance’s three flags and key and the challenge start; it keeps the unrelated key and the Champion’s flag')
      .toEqual([false, false, false, false, false, true, true]);
    // Agatha again: the reset cleared her trainer key, so the battle is fresh, and her win rearms the Champion. The blackout
    // healed the one-HP party but left it at level 2, and world() appends: the party is emptied first.
    host.playerParty.splice(0, host.playerParty.length);
    await world('AgathasRoom', 5, 3, [winner()]);
    placePlayer(5, 3, 'up');
    await pressAUntil(() => host.state === 'textbox');
    await waitForBattle();
    await winBattle('AgathasRoom');
    expect(getMapScript(CHAMPIONS_ROOM), 'Agatha’s second win rearms the Champion’s room').toBe(1);
    // Lance again: the walk-in, then a fresh battle. Each map load rebuilds the NPC objects, so Lance is checked by id and square.
    await walkTo(5, 1);
    await step('up');
    await waitForIdle();
    expect([at(), lanceNpc().data.id, lanceNpc().mapStepX, lanceNpc().mapStepY], 'Lance stands at (6,1) after the walk-in')
      .toEqual([[LANCES_ROOM, 6, 10], 'lance', 6, 1]);
    await walkToLanceTrigger();
    const introPresses = await waitForBattle();
    expect(introPresses, 'the second battle’s intro has the same waits').toBe(13);
    await winBattle(LANCES_ROOM);
    expect([hasFlag(LANCE_BEAT_EVENT), live.defeatedTrainers.has(LANCE_TRAINER_KEY)]).toEqual([true, true]);
    // The north mat into the Champion, who can be fought again after the reset.
    await walkTo(5, 2, [[6, 2], [5, 1]]);
    await step('up');
    await step('up');
    await pressAUntil(() => getMapScript(CHAMPIONS_ROOM) === 2);
    await waitForBattle();
    await winBattle(CHAMPIONS_ROOM);
    expect(hasFlag(BEAT_CHAMPION_RIVAL_EVENT), 'the rival’s victory is set again after the reset').toBe(true);
  });

  it('a Champion loss after beating Lance: the lobby reset clears Lance’s three flags and his trainer key, and keeps the unrelated key', async () => {
    await healAtIndigoPlateauLobby();
    await beatLanceAndEnterChampionRoom();
    // The challenge starts when Lorelei’s room is entered; this test does not walk the three rooms, so it sets the flag that entry sets.
    setFlag('STARTED_ELITE_4');
    live.defeatedTrainers.add('PewterGym:brock');
    expect([hasFlag(LANCE_TRAINER_EVENT), hasFlag(LANCE_BEAT_EVENT), hasFlag(LANCE_LOCK_EVENT), live.defeatedTrainers.has(LANCE_TRAINER_KEY)],
      'Lance is beaten and the door is locked before the Champion fight').toEqual([true, true, true, true]);
    weakParty();
    host.money = 12000;
    await loseOnPurpose(CHAMPIONS_ROOM);
    expect([at(), host.money, getMapScript(CHAMPIONS_ROOM)], 'the blackout leaves the Champion’s room at script 0').toEqual([['IndigoPlateau', 9, 6], 6000, 0]);
    // The reset runs at the lobby load, so the walk up into the lobby is what clears the flags.
    await step('up');
    await finishField();
    await waitForIdle();
    expect(host.gameMap.mapData?.name).toBe('IndigoPlateauLobby');
    expect([hasFlag(LANCE_TRAINER_EVENT), hasFlag(LANCE_BEAT_EVENT), hasFlag(LANCE_LOCK_EVENT), live.defeatedTrainers.has(LANCE_TRAINER_KEY),
      hasFlag('STARTED_ELITE_4'), live.defeatedTrainers.has('PewterGym:brock')],
    'the lobby reset clears Lance’s three flags, his trainer key and the challenge start; it keeps the unrelated key')
      .toEqual([false, false, false, false, false, true]);
  });
});

/**
 * The Indigo Plateau is reached, and the Lance room's north exit, as in beatLanceAndEnterChampionRoom: the player stands at
 * the Champion's south door (3,7) and the PLAYER_ENTERS walk starts on the next pass.
 */
async function beatLanceAndEnterChampionRoom(): Promise<void> {
  await enterLanceRoom();
  await step('down');
  await waitForIdle();
  await walkToLanceTrigger();
  await waitForBattle();
  await winBattle(LANCES_ROOM);
  await walkTo(5, 1);
  await step('up');
  // No waitForIdle here: PlayerEnters starts on this pass, and the rival's intro box follows it.
}

describe('the Champion’s scene (checkpoint-02, §11.8 items 3 and 5)', () => {
  it('a win runs OAK’s scene through the music requests and the exit; the event, the animations and the champion’s bit persist', async () => {
    await beatLanceAndEnterChampionRoom();
    const fade = vi.spyOn(audio, 'fadeOutAndStopMusic');
    const play = vi.spyOn(audio, 'playMusic');
    await waitForBattle();
    await winBattle(CHAMPIONS_ROOM);
    expect(fade.mock.calls, 'OAK’s entrance fades out at 10 before the cities1 request').toEqual([[10]]);
    expect(play.mock.calls.filter(([name]) => name === 'cities1'), 'the alternate tempo entry of cities1').toEqual([['cities1', 'cities1AlternateTempo']]);
    expect(isNoMapMusic(), 'the champion’s win keeps the map music from replacing the victory song').toBe(true);
    expect(hasFlag(BEAT_CHAMPION_RIVAL_EVENT), 'EVENT_BEAT_CHAMPION_RIVAL is set before OAK speaks').toBe(true);
    expect([...live.defeatedTrainers].filter(key => key.startsWith('ChampionsRoom')), 'the rival has no trainer key').toEqual([]);
    expect(fieldWaitTexts.some(text => /PIKACHU/.test(text)), 'text 3 names the starter Pikachu').toBe(true);
    const oak = npcNamed('oak');
    expect([host.gameMap.mapData?.name, getMapScript(CHAMPIONS_ROOM), joyIgnore(), oak.hidden],
      'the exit ends on the same map at script 0, and OAK is hidden again')
      .toEqual([CHAMPIONS_ROOM, 0, 'none', true]);
    fade.mockRestore(); play.mockRestore();
    await saveRoundTrip();
    expect([host.optionMenu.options.animation, hasFlag(BEAT_CHAMPION_RIVAL_EVENT)], 'the packed options and the event come back from the save')
      .toEqual(['ON', true]);
  });

  it.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [undefined, 2],
  ] as const)('starter %s: the rival battle is trainer %i, and its party is that trainer’s party', async (starter, trainer) => {
    setRivalStarter(starter);
    setMapScript(CHAMPIONS_ROOM, 1);
    await world(CHAMPIONS_ROOM, 3, 7, [winner()]);
    await waitForBattle();
    const session = host.session!;
    expect(session.state.wOptions).toBe(0x41);
    const rival = getTrainerClass('RIVAL3')!;
    expect([session.state.mem[D.wTrainerClass], session.state.mem[W_TRAINER_NO]]).toEqual([rival.id, trainer]);
    expect(enemyParty()).toEqual(rival.parties[trainer - 1]!.map(row => [speciesInternalId(row.species), row.level]));
    await winBattle(CHAMPIONS_ROOM);
  });

  it('a full Champion win with starter 3 and a Bulbasaur lead: masks and directions at every speech, OAK hidden → moving → shown, both walks, the unknown exit, and a free step after', async () => {
    setRivalStarter(3);
    await beatLanceAndEnterChampionRoom();
    const lead = mon(1, 100);
    lead.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }];
    host.playerParty.splice(0, host.playerParty.length, lead);
    const realFade = audio.fadeOutAndStopMusic;
    let bitAtFade: boolean | null = null;
    const fade = vi.spyOn(audio, 'fadeOutAndStopMusic').mockImplementation((...args) => { bitAtFade = isNoMapMusic(); return realFade(...args); });
    const play = vi.spyOn(audio, 'playMusic');
    type Box = { state: number; text: string; joy: string; oak: string; rival: string; player: string; beat: boolean; oakHidden: boolean };
    const boxes: Box[] = [];
    const oakTrack: string[] = [];
    const playerTrack: [number, number][] = [];
    const oak = npcNamed('oak'), rival = npcNamed('rival');
    const loads = vi.spyOn(host.gameMap, 'load');
    const moveOak = oak.startScriptedMove.bind(oak);
    const hiddenAtEntrance: boolean[] = [];
    vi.spyOn(oak, 'startScriptedMove').mockImplementation((path, ...args) => {
      if (path.length === 5) hiddenAtEntrance.push(isObjectHidden(CHAMPIONS_ROOM, 2));
      moveOak(path, ...args);
    });
    let battleStart: { trainer: number; cls: number } | null = null;
    let finished = false;
    for (let frame = 0; frame < 60000 && !finished; frame++) {
      if (host.state === 'battle') {
        if (!battleStart) battleStart = { trainer: host.session!.state.mem[W_TRAINER_NO]!, cls: host.session!.state.mem[D.wTrainerClass]! };
        tick(battlePulse());
        if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
        else await Promise.resolve();
        continue;
      }
      if (host.textBox.active && host.textBox.isWaitingForInput) {
        boxes.push({ state: getMapScript(CHAMPIONS_ROOM), text: fieldText(), joy: joyIgnore(), oak: oak.direction, rival: rival.direction,
          player: host.player.direction, beat: hasFlag(BEAT_CHAMPION_RIVAL_EVENT), oakHidden: oak.hidden });
        passProtectedDelay(); pressAAndRecordClose();
        continue;
      }
      const oakNow = `${oak.hidden}:${oak.mapStepY}`;
      if (oakTrack[oakTrack.length - 1] !== oakNow) oakTrack.push(oakNow);
      const spot: [number, number] = [host.player.mapStepX, host.player.mapStepY];
      const lastSpot = playerTrack[playerTrack.length - 1];
      if (!lastSpot || lastSpot[0] !== spot[0] || lastSpot[1] !== spot[1]) playerTrack.push(spot);
      tick();
      await Promise.resolve();
      finished = battleStart !== null && host.state === 'overworld' && getMapScript(CHAMPIONS_ROOM) === 0 && !host.textBox.active
        && !getActiveScript() && joyIgnore() === 'none';
    }
    expect(finished, `scene stalled in ${host.state} at ${at()} ${host.session?.textLog.slice(-3).map(t => t.label)}`).toBe(true);
    expect(battleStart, 'the rival battle is trainer 3 with the class RIVAL3').toEqual({ trainer: 3, cls: getTrainerClass('RIVAL3')!.id });
    expect([2, 3, 4, 5, 6, 7].map(state => boxes.filter(box => box.state === state).length),
      'presses including each outer close').toEqual([18, 6, 1, 8, 12, 7]);
    expect([...new Set(boxes.map(box => box.state))], 'speeches in states 2 (intro) through 7').toEqual([2, 3, 4, 5, 6, 7]);
    expect(boxes.filter(box => box.state >= 3).every(box => box.joy === 'dpad'), 'dpad masks every speech of states 3–7').toBe(true);
    expect(boxes.filter(box => box.state === 5).map(box => [box.player, box.rival, box.oak]), 'text 3: the player and rival face left, OAK down')
      .toEqual(boxes.filter(box => box.state === 5).map(() => ['left', 'left', 'down']));
    expect(boxes.filter(box => box.state === 6).map(box => box.oak), 'text 4: OAK faces right')
      .toEqual(boxes.filter(box => box.state === 6).map(() => 'right'));
    expect(boxes.filter(box => box.state === 7).map(box => box.oak), 'text 5: OAK faces down')
      .toEqual(boxes.filter(box => box.state === 7).map(() => 'down'));
    expect(boxes.filter(box => box.state === 4).every(box => box.oakHidden), 'OAK calls from offscreen').toBe(true);
    expect(boxes.filter(box => box.state >= 5).every(box => !box.oakHidden), 'OAK is shown for text 3 onward').toBe(true);
    expect(boxes.find(box => box.state === 3)?.beat, 'EVENT_BEAT_CHAMPION_RIVAL is set before the after text').toBe(true);
    expect(boxes.filter(box => box.state === 5).some(box => /PIKACHU/.test(box.text)), 'text 3 names Pikachu whatever the lead').toBe(true);
    // ChampionsRoomOakArrivesScript (refs/pokeyellow/scripts/ChampionsRoom.asm:101–118): MoveSprite starts the five UPs
    // while OAK is hidden, then ShowObject. The per-frame trace (hidden flag and Y) has him hidden at y 7, shown at y 7, then at y 6.
    expect(hiddenAtEntrance, 'MoveSprite precedes ShowObject within the same tick').toEqual([true]);
    expect(oakTrack.slice(0, 3), 'OAK hidden at y 7, shown at y 7, then at y 6').toEqual(['true:7', 'false:7', 'false:6']);
    expect(oakTrack[oakTrack.length - 1], 'OAK hides at (3,0)').toBe('true:0');
    const entry = playerTrack.findIndex(spot => spot[0] === 4 && spot[1] === 4);
    expect([playerTrack[entry - 1], playerTrack[entry + 1]], 'the PLAYER_ENTERS walk turns at (4,4) into (4,3)').toEqual([[3, 4], [4, 3]]);
    expect(loads.mock.calls.filter(([name]) => name === 'UnknownMap_118'), 'fourth UP attempts the Hall of Fame warp').toHaveLength(1);
    expect(playerTrack.slice(-5), 'the follow walk: LEFT to (3,3), then UP to the unknown mat at (3,0)').toEqual([[4, 3], [3, 3], [3, 2], [3, 1], [3, 0]]);
    expect([at(), host.textBox.active, getActiveScript(), joyIgnore(), host.state],
      'the unknown exit leaves the player on (3,0) with no leaked box, script or menu').toEqual([[CHAMPIONS_ROOM, 3, 0], false, null, 'none', 'overworld']);
    await step('down');
    expect(at(), 'a free step afterwards').toEqual([CHAMPIONS_ROOM, 3, 1]);
    expect(fade.mock.calls, 'OAK’s entrance fades out at 10').toEqual([[10]]);
    expect(bitAtFade, 'the victory bit is set before the fade is requested').toBe(true);
    expect(play.mock.calls.filter(([name]) => name === 'cities1'), 'the alternate tempo entry of cities1').toEqual([['cities1', 'cities1AlternateTempo']]);
    expect([host.optionMenu.options.animation, isNoMapMusic(), [...live.defeatedTrainers].filter(key => key.startsWith('ChampionsRoom'))])
      .toEqual(['ON', true, []]);
    fade.mockRestore(); play.mockRestore();
  });

  it('a loss to the rival resets the room to script 0 with input back, sets no event, no victory music or OAK, and blacks out to Indigo Plateau with half the money', async () => {
    await healAtIndigoPlateauLobby();
    await beatLanceAndEnterChampionRoom();
    const fade = vi.spyOn(audio, 'fadeOutAndStopMusic');
    const play = vi.spyOn(audio, 'playMusic');
    weakParty();
    host.money = 12000;
    await loseOnPurpose(CHAMPIONS_ROOM);
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'IndigoPlateau', destWarpId: 0 });
    expect([at(), host.money, getMapScript(CHAMPIONS_ROOM), hasFlag(BEAT_CHAMPION_RIVAL_EVENT), joyIgnore(), getActiveScript()])
      .toEqual([['IndigoPlateau', 9, 6], 6000, 0, false, 'none', null]);
    // The blackout's own StopMusic(8) is the cartridge's; the victory's fade is 10, and no victory song is requested.
    expect(fade.mock.calls.filter(([fadeTime]) => fadeTime === 10), 'a loss requests no victory fade').toEqual([]);
    expect(play.mock.calls.filter(([name]) => name === 'cities1'), 'a loss requests no victory song').toEqual([]);
    expect(isNoMapMusic(), 'a loss leaves the victory bit clear').toBe(false);
    fade.mockRestore(); play.mockRestore();
  });
});
