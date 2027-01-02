import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { Direction, GameButton } from './core';
import * as audio from './audio';
import { A, PARTYMON_STRUCT_LENGTH } from './battle/battle_state';
import { D } from './battle/battle_end_state';
import { getTrainerClass } from './battle/trainer_ai';
import { speciesInternalId } from './battle/battle_trainer_party';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from './events';
import { joyIgnore } from './input/joy_ignore';
import * as input from './input';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { canUseEscapeRope } from './overworld/escape_rope';
import { TRAINER_SCRIPT } from './overworld/map_trainers';
import { GameMap } from './overworld/map';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import { initScript, updateScript, getActiveScript } from './script/script_controller';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';

const ROOMS = [
  { map: 'LoreleisRoom', npc: 'lorelei', cls: 'LORELEI', beat: 'EVENT_BEAT_LORELEIS_ROOM_TRAINER_0', walk: 'EVENT_AUTOWALKED_INTO_LORELEIS_ROOM', voice: 'LoreleisRoomLoreleiDontRunAwayText', after: 'LoreleisRoomLoreleiAfterBattleText', shut: 0x24, open: 0x05, end: 'LoreleisRoomLoreleiEndBattleText', introPresses: 9, battleEndPresses: 1, afterPresses: 4, afterFirstWait: 50, firstLevel: 54, level: 56, money: 5544 },
  { map: 'BrunosRoom', npc: 'bruno', cls: 'BRUNO', beat: 'EVENT_BEAT_BRUNOS_ROOM_TRAINER_0', walk: 'EVENT_AUTOWALKED_INTO_BRUNOS_ROOM', voice: 'BrunosRoomBrunoDontRunAwayText', after: 'BrunoAfterBattleText', shut: 0x24, open: 0x05, end: 'BrunoEndBattleText', introPresses: 10, battleEndPresses: 1, afterPresses: 2, afterFirstWait: 55, firstLevel: 53, level: 58, money: 5742 },
  { map: 'AgathasRoom', npc: 'agatha', cls: 'AGATHA', beat: 'EVENT_BEAT_AGATHAS_ROOM_TRAINER_0', walk: 'EVENT_AUTOWALKED_INTO_AGATHAS_ROOM', voice: 'AgathasRoomAgathaDontRunAwayText', after: 'AgathaAfterBattleText', shut: 0x3b, open: 0x0e, end: 'AgathaEndBattleText', introPresses: 12, battleEndPresses: 2, afterPresses: 4, afterFirstWait: 54, firstLevel: 56, level: 60, money: 5940 },
] as const;
const STARTED = 'STARTED_ELITE_4';
const VR_SWITCH = 'EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH';
const live = host as typeof host & {
  defeatedTrainers: Set<string>;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
};
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const fieldText = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const trainerKey = (row: typeof ROOMS[number]) => `${row.map}:${row.npc}`;
const events = [STARTED, VR_SWITCH, ...ROOMS.flatMap(row => [row.beat, row.walk])];
let dialogueWaits: string[] = [];
let fieldWaitTexts: string[] = [];
let fieldBoxOpenedAt = -1;
let fieldBoxGoneAt = -1;
let fieldFirstWaitAt = -1;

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

function assertOpenInput(): void {
  for (let frame = 0; frame < 4; frame++) tick();
  expect([host.state, getActiveScript(), host.textBox.active, joyIgnore(), host.player.isMoving, input.joyHeld()])
    .toEqual(['overworld', null, false, 'none', false, 0]);
}

async function finishField(limit = 9000): Promise<number> {
  let presses = 0;
  fieldWaitTexts = [];
  fieldBoxOpenedAt = -1;
  fieldBoxGoneAt = -1;
  fieldFirstWaitAt = -1;
  for (let frame = 0; frame < limit && (host.state !== 'overworld' || host.textBox.active || getActiveScript()); frame++) {
    if (fieldBoxOpenedAt < 0 && host.textBox.active) fieldBoxOpenedAt = frameNow();
    if (getActiveScript()?.commands[getActiveScript()!.index]?.type === 'yesNoChoice') { presses++; tap('a'); }
    else if (host.textBox.active && host.textBox.isWaitingForInput) {
      if (fieldFirstWaitAt < 0) fieldFirstWaitAt = frameNow();
      presses++; fieldWaitTexts.push(fieldText()); passProtectedDelay();
      pressAAndRecordClose();
    }
    else { tick(); await Promise.resolve(); }
  }
  fieldBoxGoneAt = frameNow();
  return presses;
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

async function winBattle(mapName?: string): Promise<{ endWaits: number; returnFrame: number; fieldWaits: number;
  texts: string[]; enemyLevel: number; fieldBoxOpenedAt: number; fieldFirstWaitAt: number; fieldBoxGoneAt: number }> {
  let endWaits = 0, wasEndWait = false, enemyLevel = 0;
  for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++) {
    const session = host.session;
    if (session && enemyLevel === 0 && session.state.wEnemyMonLevel > 0) enemyLevel = session.state.wEnemyMonLevel;
    const last = session?.textLog[session.textLog.length - 1]?.label;
    const waiting = !!session?.video.textBox.active && session.video.textBox.isWaitingForInput && last === 'TrainerEndBattleText';
    if (waiting && !wasEndWait) endWaits++;
    wasEndWait = waiting;
    tick(battlePulse());
    if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
    else await Promise.resolve();
  }
  expect(host.state, `trainer battle returns to the field (${mapName ?? 'unknown'}): ${JSON.stringify(host.session?.textLog.slice(-8))}`)
    .not.toBe('battle');
  const returnFrame = frameNow();
  if (mapName) for (let frame = 0; frame < 9000 && !host.textBox.active && !getActiveScript()
    && getMapScript(mapName) === TRAINER_SCRIPT.END_BATTLE; frame++) {
    tick(); await Promise.resolve();
  }
  const fieldWaits = await finishField();
  const texts = [...fieldWaitTexts];
  await waitForIdle();
  return { endWaits, returnFrame, fieldWaits, texts, enemyLevel, fieldBoxOpenedAt, fieldFirstWaitAt, fieldBoxGoneAt };
}

function watchDoorWrites(): { writes: { x: number; y: number; block: number; frame: number; redraw: boolean }[];
  starts: number[]; completions: number[]; restore: () => void } {
  const writes: { x: number; y: number; block: number; frame: number; redraw: boolean }[] = [];
  const starts: number[] = [];
  const completions: number[] = [];
  let operation = 0, lastBegin = -10;
  const replace = GameMap.prototype.replaceBlock;
  const begin = GameMap.prototype.beginViewRedraw;
  const beginSpy = vi.spyOn(GameMap.prototype, 'beginViewRedraw').mockImplementation(function (this: GameMap, ...args: Parameters<GameMap['beginViewRedraw']>) {
    lastBegin = ++operation;
    return begin.apply(this, args);
  });
  const replaceSpy = vi.spyOn(GameMap.prototype, 'replaceBlock').mockImplementation(function (this: GameMap, x: number, y: number, block: number) {
    const id = ++operation;
    writes.push({ x, y, block, frame: frameNow(), redraw: lastBegin === id - 1 });
    return replace.call(this, x, y, block);
  });
  const redrawTick = MapBlockRedraw.prototype.tick;
  const tickSpy = vi.spyOn(MapBlockRedraw.prototype, 'tick').mockImplementation(function (this: MapBlockRedraw) {
    if (this.framesElapsed === 0) starts.push(frameNow());
    const done = redrawTick.call(this);
    if (done) completions.push(frameNow());
    return done;
  });
  return { writes, starts, completions, restore: () => { beginSpy.mockRestore(); replaceSpy.mockRestore(); tickSpy.mockRestore(); } };
}

async function approachDoor(): Promise<void> {
  // The trainer occupies (5,2); walk around her to the open (4,0) door.
  await step('left');
  await step('up'); await step('up');
  expect(at()[2]).toBe(1);
  await step('up');
}

async function walkTo(x: number, y: number): Promise<void> {
  type Node = { x: number; y: number; path: Direction[] };
  const directions: readonly [Direction, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  for (let attempt = 0; attempt < 200 && (host.player.mapStepX !== x || host.player.mapStepY !== y); attempt++) {
    const start = { x: host.player.mapStepX, y: host.player.mapStepY, path: [] as Direction[] };
    const queue: Node[] = [start], seen = new Set([`${start.x},${start.y}`]);
    let found: Direction[] | null = null;
    const people = host.overworldDeps().npcs.filter(npc => !npc.hidden).map(npc => `${npc.mapStepX},${npc.mapStepY}`);
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i]!;
      if (cur.x === x && cur.y === y) { found = cur.path; break; }
      for (const [dir, dx, dy] of directions) {
        const nx = cur.x + dx, ny = cur.y + dy, key = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= host.gameMap.width * 2 || ny >= host.gameMap.height * 2 || seen.has(key)) continue;
        if (!host.gameMap.isWalkable(2 * nx, 2 * ny) || (people.includes(key) && key !== `${x},${y}`)) continue;
        seen.add(key); queue.push({ x: nx, y: ny, path: [...cur.path, dir] });
      }
    }
    expect(found, `a path to ${x},${y} from ${at().join(',')}`).not.toBeNull();
    if (!found?.length) return;
    await step(found[0]!);
  }
  expect(at(), `player reaches ${x},${y}`).toEqual([host.gameMap.mapData?.name, x, y]);
}

async function saveRoundTrip(): Promise<void> {
  host.writeSave();
  host.reset();
  await host.loadSavedGame();
  host.state = 'overworld';
  await waitForIdle();
}

function clearEliteState(): void {
  for (const event of events) clearFlag(event);
  live.defeatedTrainers.clear();
  for (const room of ROOMS) setMapScript(room.map, 0);
  setMapScript('ChampionsRoom', 0);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); clearEliteState();
  debugSwitches.noEncounters = true;
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  initScript([]); updateScript({ textBox: host.textBox } as never, false);
  host.reset(); vi.restoreAllMocks();
});

describe('Elite Four checkpoint-01 through main.ts', () => {
  it('enters and leaves both Indigo Plateau doors, then lands in Lorelei after the measured map transition', async () => {
    const sounds = vi.spyOn(audio, 'playSFX');
    for (const [outsideX, lobbyX] of [[9, 7], [10, 7]] as const) {
      await world('IndigoPlateau', outsideX, 6, []); sounds.mockClear();
      await step('up');
      expect([at(), sounds.mock.calls.map(([name]) => name)]).toEqual([['IndigoPlateauLobby', lobbyX, 11], ['go_inside']]);
    }
    for (const [lobbyX, backX] of [[7, 9], [8, 10]] as const) {
      await world('IndigoPlateauLobby', lobbyX, 10, []); sounds.mockClear();
      await step('down');
      expect([at(), sounds.mock.calls.map(([name]) => name)]).toEqual([['IndigoPlateau', backX, 6], ['go_outside']]);
      expect([joyIgnore(), getActiveScript(), host.textBox.active]).toEqual(['none', null, false]);
    }

    await world('IndigoPlateauLobby', 8, 2, []);
    while (frameNow() % 4 !== 0) tick();
    let transitionStartedAt = -1;
    for (let frame = 0; frame < 140 && host.gameMap.mapData?.name === 'IndigoPlateauLobby'; frame++) {
      tick(['up']);
      if (transitionStartedAt < 0 && host.state === 'transition') transitionStartedAt = frameNow();
      if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
      else await Promise.resolve();
    }
    expect(transitionStartedAt, 'warp transition starts from the lobby door').toBeGreaterThanOrEqual(0);
    for (let frame = 0; frame < 140 && !(host.gameMap.mapData?.name === 'LoreleisRoom'
      && host.player.mapStepX === 4 && host.player.mapStepY === 11 && !host.player.isMoving); frame++) {
      tick();
      if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
      else await Promise.resolve();
    }
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY,
      frameNow() - transitionStartedAt])
      .toEqual(['LoreleisRoom', 4, 11, 32]);
    await waitForIdle(); assertOpenInput();
  });

  it('walks six steps in all rooms, ignores held LEFT, sets both events, and leaves Pikachu one square behind', async () => {
    for (const row of ROOMS) for (const x of [4, 5] as const) {
      clearEliteState();
      await world(row.map, x, 11, [winner()]);
      const fromLoad = frameNow();
      let started = -1, landed = -1, scriptDefault = -1;
      let sawMovingScript = false;
      let lastY = host.player.mapStepY;
      const stepYs: number[] = [];
      const stepFrames: number[] = [];
      for (let frame = 0; frame < 220 && scriptDefault < 0; frame++) {
        tick(['left']); await Promise.resolve();
        if (getMapScript(row.map) === 3) sawMovingScript = true;
        if (started < 0 && host.player.isSimulatedWalk) started = frameNow();
        if (host.player.mapStepY !== lastY) { lastY = host.player.mapStepY; stepYs.push(lastY); stepFrames.push(frameNow()); }
        if (host.player.mapStepY === 5 && !host.player.isMoving && landed < 0) landed = frameNow();
        if (started >= 0 && getMapScript(row.map) === 0 && !host.player.isSimulatedWalk) scriptDefault = frameNow();
      }
      expect([hasFlag(row.walk), hasFlag(STARTED), getMapScript(row.map), host.player.mapStepX, host.player.mapStepY,
        stepYs, host.pikachuFollower.tileX, host.pikachuFollower.tileY])
        .toEqual([true, row.map === 'LoreleisRoom', 0, x, 5, [10, 9, 8, 7, 6, 5], 2 * x, 12]);
      expect(started - fromLoad).toBeGreaterThanOrEqual(1);
      expect(started - fromLoad).toBeLessThanOrEqual(2);
      expect([landed - started, scriptDefault - landed]).toEqual([94, 2]);
      expect(stepFrames.slice(1).map((frame, index) => frame - stepFrames[index]!)).toEqual(Array(5).fill(16));
      expect(sawMovingScript).toBe(true);
      expect(host.player.mapStepX, 'held LEFT does not change columns').toBe(x);
      assertOpenInput();
    }
  });

  it('shows the entrance voice in both columns before and after wins, then steps back one square', async () => {
    for (const row of ROOMS) for (const x of [4, 5] as const) for (const beaten of [false, true]) {
      clearEliteState();
      if (beaten) { setFlag(row.beat); live.defeatedTrainers.add(trainerKey(row)); }
      await world(row.map, x, 9, [winner()]);
      while (frameNow() % 4 !== 0) tick();
      const inputStart = frameNow();
      let voiceStepLanded = -1;
      for (let frame = 0; frame < 40 && host.player.mapStepY === 9; frame++) {
        tick(['down']); await Promise.resolve();
        if (voiceStepLanded < 0 && Number(host.player.mapStepY) === 10 && !host.player.isMoving) voiceStepLanded = frameNow();
      }
      let opened = -1, waiting = -1;
      for (let frame = 0; frame < 140 && waiting < 0; frame++) {
        tick(); await Promise.resolve();
        if (opened < 0 && host.textBox.active) opened = frameNow();
        if (host.textBox.active && host.textBox.isWaitingForInput) waiting = frameNow();
      }
      expect([at(), opened - voiceStepLanded, waiting - opened, fieldText(), hasFlag(row.beat)])
        .toEqual([[row.map, x, 10], 2, 49, expect.stringContaining("Don't run away!"), beaten]);
      expect(voiceStepLanded - inputStart).toBeGreaterThanOrEqual(17);
      expect(voiceStepLanded - inputStart).toBeLessThanOrEqual(18);
      const closed = pressAAndRecordClose();
      let boxGone = -1, stepStarted = -1, stepLanded = -1, scriptDefault = -1;
      let sawMovingScript = false;
      for (let frame = 0; frame < 80 && (host.player.mapStepY !== 9 || getMapScript(row.map) !== 0); frame++) {
        tick(); await Promise.resolve();
        if (boxGone < 0 && !host.textBox.active) boxGone = frameNow();
        if (getMapScript(row.map) === 3) sawMovingScript = true;
        if (stepStarted < 0 && host.player.isMoving) stepStarted = frameNow();
        if (stepLanded < 0 && host.player.mapStepY === 9 && !host.player.isMoving) stepLanded = frameNow();
        if (stepStarted >= 0 && scriptDefault < 0 && getMapScript(row.map) === 0 && !host.player.isSimulatedWalk) scriptDefault = frameNow();
      }
      expect([at(), getMapScript(row.map), joyIgnore(), getActiveScript()])
        .toEqual([[row.map, x, 9], 0, 'none', null]);
      // RunMapScript sits inside JoypadOverworld: the simulated UP is read in the pass the box closes in.
      expect([boxGone - closed, stepStarted - boxGone]).toEqual([8, 0]);
      expect([stepLanded - stepStarted, scriptDefault - stepLanded]).toEqual([14, 2]);
      expect(sawMovingScript).toBe(true);
      assertOpenInput();
    }

    for (const row of ROOMS) for (const x of [4, 5] as const) for (const beaten of [false, true]) {
      clearEliteState(); setFlag(row.walk);
      if (beaten) { setFlag(row.beat); live.defeatedTrainers.add(trainerKey(row)); }
      await world(row.map, x, 11, [winner()]);
      for (let frame = 0; frame < 140 && !host.textBox.isWaitingForInput; frame++) {
        tick(); await Promise.resolve();
      }
      expect([at(), fieldText(), hasFlag(row.walk), hasFlag(row.beat)])
        .toEqual([[row.map, x, 11], expect.stringContaining("Don't run away!"), true, beaten]);
      pressAAndRecordClose();
      for (let frame = 0; frame < 80 && (host.player.mapStepY !== 10 || getMapScript(row.map) !== 0); frame++) {
        tick(); await Promise.resolve();
      }
      expect([at(), getMapScript(row.map), joyIgnore(), getActiveScript()]).toEqual([[row.map, x, 10], 0, 'none', null]);
      assertOpenInput();
    }
  });

  it('blocks both shut-door columns in every room', async () => {
    for (const row of ROOMS) for (const x of [4, 5] as const) {
      await world(row.map, x, 1, [winner()]);
      for (let frame = 0; frame < 4; frame++) tick();
      const before = at();
      await step('up');
      expect(at(), `${row.map} shut column ${x}`).toEqual(before);
      assertOpenInput();
    }
  });

  it('clears only Victory Road 1F switch when a lobby load has no started challenge', async () => {
    setFlag(VR_SWITCH);
    for (const row of ROOMS) { setFlag(row.beat); setFlag(row.walk); live.defeatedTrainers.add(trainerKey(row)); }
    await world('IndigoPlateauLobby', 7, 10, []);
    for (let frame = 0; frame < 8; frame++) tick();
    expect([hasFlag(VR_SWITCH), hasFlag(STARTED), ...ROOMS.map(row => hasFlag(row.beat)),
      ...ROOMS.map(row => hasFlag(row.walk)), ...ROOMS.map(row => live.defeatedTrainers.has(trainerKey(row)))])
      .toEqual([false, false, ...Array(9).fill(true)]);
  });

  it('runs each trainer battle with its party, music, prize, shut-then-open door, text and next room', async () => {
    for (let index = 0; index < ROOMS.length; index++) {
      const row = ROOMS[index]!;
      clearEliteState();
      host.money = 3000;
      const writes = watchDoorWrites();
      await world(row.map, 5, 3, [winner()]);
      const npc = host.overworldDeps().npcs.find(person => person.data.id === row.npc)!;
      placePlayer(5, 3, 'up');
      const music = vi.spyOn(audio, 'playMusic');
      await pressAUntil(() => host.state === 'textbox');
      const introPresses = await waitForBattle();
      expect(introPresses, `${row.cls} before-battle presses: ${dialogueWaits.join(' | ')}`).toBe(row.introPresses);
      expect(music.mock.calls.map(([name]) => name)).toContain('meetmaletrainer');
      const session = host.session!;
      const trainerClass = getTrainerClass(row.cls)!;
      const battleParty = Array.from({ length: session.state.mem[D.wEnemyPartyCount]! }, (_, index) => {
        const base = A.wEnemyMons + index * PARTYMON_STRUCT_LENGTH;
        return [session.state.mem[base]!, session.state.mem[base + 33]!] as const;
      });
      expect([session.state.mem[D.wTrainerClass], session.state.mem[W_TRAINER_NO]])
        .toEqual([trainerClass.id, 1]);
      expect(battleParty).toEqual(trainerClass.parties[0]!.map(monRow => [speciesInternalId(monRow.species), monRow.level]));

      const won = await winBattle(row.map);
      expect(won.enemyLevel).toBe(row.firstLevel);
      const doorWrites = writes.writes.filter(write => write.x === 2 && write.y === 0);
      const writesForDoor = doorWrites.map(write => write.block);
      expect([hasFlag(row.beat), live.defeatedTrainers.has(trainerKey(row)), npc.data.defeated, host.money,
        won.endWaits, writesForDoor, writes.starts.length, writes.completions.length, won.fieldWaits], JSON.stringify({ writes: writes.writes, starts: writes.starts,
          texts: won.texts, returnFrame: won.returnFrame, enemyLevel: won.enemyLevel }))
        .toEqual([true, true, true, 3000 + row.money, row.battleEndPresses,
          [row.shut, row.shut, row.open], 3, 3, row.afterPresses]);
      expect([doorWrites[1]!.frame - won.returnFrame, won.fieldBoxOpenedAt - won.returnFrame,
        writes.completions[1]! - won.returnFrame, writes.starts[2]! - won.fieldBoxGoneAt,
        writes.completions[2]! - won.fieldBoxGoneAt]).toEqual([36, 50, 50, 3, 16]);
      // PrintText's Delay3 included: TalkToTrainer draws the box again inside DisplayTextID.
      expect(won.fieldFirstWaitAt - won.fieldBoxOpenedAt, `${row.cls} after text's first wait`).toBe(row.afterFirstWait);
      expect(getMapScript(row.map), `${row.map} returns to default`).toBe(TRAINER_SCRIPT.DEFAULT);

      placePlayer(5, 3, 'up');
      await pressAUntil(() => host.state === 'textbox');
      const repeatPresses = await finishField();
      expect([host.state, repeatPresses, fieldWaitTexts, joyIgnore(), getActiveScript()])
        .toEqual(['overworld', won.fieldWaits, won.texts, 'none', null]);
      music.mockRestore(); writes.restore();

      if (index < ROOMS.length - 1) {
        placePlayer(5, 3, 'up');
        await approachDoor();
        expect(host.gameMap.mapData?.name).toBe(ROOMS[index + 1]!.map);
        await waitForIdle();
      } else {
        expect(getMapScript('ChampionsRoom')).toBe(1);
      }
    }
  });

  it('walks at once when UP is held as the after text closes, and opens the door when that step lands', async () => {
    for (const row of ROOMS) {
      clearEliteState(); host.playerParty.length = 0;
      await world(row.map, 4, 2, [winner()]); placePlayer(4, 2, 'right');
      await pressAUntil(() => host.state === 'textbox'); await waitForBattle();
      for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++) { tick(battlePulse()); await Promise.resolve(); }
      for (let presses = 0; presses < row.afterPresses; presses++) {
        for (let frame = 0; frame < 3000 && !host.textBox.isWaitingForInput; frame++) { tick(); await Promise.resolve(); }
        passProtectedDelay();
        if (presses < row.afterPresses - 1) tap('a');
      }
      while (frameNow() % 4 !== 0) tick();
      tick(['a', 'up']); tick(['a', 'up']);
      for (let frame = 0; frame < 60 && host.textBox.active; frame++) { tick(['up']); await Promise.resolve(); }
      expect([host.state, host.textBox.active, host.player.isMoving, host.player.direction, host.gameMap.getBlock(2, 0)], `${row.map}: the box closes`)
        .toEqual(['overworld', false, true, 'up', row.shut]);
      for (let frame = 0; frame < 60 && host.player.isMoving; frame++) { tick(['up']); await Promise.resolve(); }
      expect([at(), host.gameMap.getBlock(2, 0)], `${row.map}: the step lands`).toEqual([[row.map, 4, 1], row.shut]);
      tick(['up']); tick(['up']);
      expect([host.state, host.gameMap.getBlock(2, 0)], `${row.map}: the next pass`).toEqual(['map_block_redraw', row.open]);
      for (let frame = 0; frame < 60 && host.state !== 'overworld'; frame++) tick();
      await waitForIdle(); assertOpenInput();
    }
  });

  it('loses to Bruno after Lorelei, blacks out to Indigo Plateau, resets on return, and repeats Lorelei’s six steps', async () => {
    host.money = 12000;
    const patient = winner(); patient.currentHp = 1;
    await world('IndigoPlateau', 9, 6, [patient]);
    await step('up');
    expect(at()[0]).toBe('IndigoPlateauLobby');
    placePlayer(7, 7, 'up'); await pressAUntil(() => host.state === 'script' || host.textBox.active);
    await finishField(); await waitForIdle();
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'IndigoPlateau', destWarpId: 0 });
    await walkTo(8, 1); await step('up');
    expect(host.gameMap.mapData?.name).toBe('LoreleisRoom');
    await waitForIdle(); expect(at()[2]).toBe(5);
    await walkTo(5, 3); placePlayer(5, 3, 'up');
    await pressAUntil(() => host.state === 'textbox'); await waitForBattle();
    await winBattle(ROOMS[0]!.map);
    expect([hasFlag(ROOMS[0]!.beat), live.defeatedTrainers.has(trainerKey(ROOMS[0]!)), host.money]).toEqual([true, true, 17544]);

    await approachDoor(); expect(host.gameMap.mapData?.name).toBe('BrunosRoom'); await waitForIdle();
    const weak = mon(25, 2); weak.currentHp = 1; weak.moves = [{ id: 'TACKLE', pp: 35, maxPp: 35 }];
    host.playerParty.splice(0, host.playerParty.length, weak);
    await walkTo(5, 3); placePlayer(5, 3, 'up'); await pressAUntil(() => host.state === 'textbox'); await waitForBattle();
    for (let frame = 0; frame < 50000 && host.state === 'battle'; frame++) { tick(frameNow() % 4 === 0 ? ['a'] : []); await Promise.resolve(); }
    for (let frame = 0; frame < 12000 && host.gameMap.mapData?.name === 'BrunosRoom'; frame++) {
      if (host.textBox.active && host.textBox.isWaitingForInput) tap('a');
      else {
        tick();
        if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
        else await Promise.resolve();
      }
    }
    await waitForIdle();
    expect([at(), host.money, getMapScript('BrunosRoom'), hasFlag(ROOMS[0]!.beat),
      hasFlag(ROOMS[1]!.beat), live.defeatedTrainers.has(trainerKey(ROOMS[0]!)), live.defeatedTrainers.has(trainerKey(ROOMS[1]!))])
      .toEqual([['IndigoPlateau', 9, 6], 8772, 0, true, false, true, false]);

    await step('up'); expect(host.gameMap.mapData?.name).toBe('IndigoPlateauLobby'); await waitForIdle();
    expect([hasFlag(STARTED), ...ROOMS.map(row => hasFlag(row.beat)), ...ROOMS.map(row => hasFlag(row.walk)),
      ...ROOMS.map(row => live.defeatedTrainers.has(trainerKey(row)))])
      .toEqual(Array(10).fill(false));
    await walkTo(8, 1);
    const newChallengeMoney = host.money;
    let enteredRoom = false, lastY = -1;
    const repeatedSteps: number[] = [];
    const trace: [number, number, boolean, boolean, boolean, number, boolean, number, number][] = [];
    for (let frame = 0; frame < 300 && !(enteredRoom && host.player.mapStepY === 5 && getMapScript('LoreleisRoom') === 0); frame++) {
      tick(enteredRoom ? ['left'] : ['up']);
      if ((host.state as string) === 'transition') await new Promise<void>(resolve => setImmediate(resolve));
      else await Promise.resolve();
      if (!enteredRoom && host.gameMap.mapData?.name === 'LoreleisRoom') {
        enteredRoom = true;
        lastY = host.player.mapStepY;
      } else if (enteredRoom && host.player.mapStepY !== lastY) {
        lastY = host.player.mapStepY;
        repeatedSteps.push(lastY);
        trace.push([host.player.mapStepX, lastY, getMapScript('LoreleisRoom') === 3,
          hasFlag(STARTED), hasFlag(ROOMS[0]!.walk), hasFlag(ROOMS[0]!.beat) ? 1 : 0,
          live.defeatedTrainers.has(trainerKey(ROOMS[0]!)), input.joyHeld(), host.money]);
      }
    }
    expect([enteredRoom, repeatedSteps, trace, hasFlag(STARTED), hasFlag(ROOMS[0]!.walk), hasFlag(ROOMS[0]!.beat),
      live.defeatedTrainers.has(trainerKey(ROOMS[0]!)), at(), getMapScript('LoreleisRoom'), host.money])
      .toEqual([true, [10, 9, 8, 7, 6, 5], [10, 9, 8, 7, 6, 5].map((y, index) =>
        [4, y, true, true, true, 0, false, index === 0 ? 0 : 0x20, newChallengeMoney]),
        true, true, false, false, ['LoreleisRoom', 4, 5], 0, 8772]);
    assertOpenInput();
  });

  it('continues in each room before and after a real win, then NEW GAME clears the saved trainer state', async () => {
    const storage = new Map<string, string>();
    globalThis.localStorage = {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value); },
      removeItem: key => { storage.delete(key); }, clear: () => storage.clear(),
      key: index => [...storage.keys()][index] ?? null, get length() { return storage.size; },
    } as Storage;
    for (const row of ROOMS) {
      clearEliteState();
      await world(row.map, 4, 9, [winner()]); await waitForIdle();
      await saveRoundTrip();
      expect([at(), host.gameMap.getBlock(2, 0), hasFlag(row.beat), hasFlag(row.walk), live.defeatedTrainers.has(trainerKey(row)),
        host.overworldDeps().npcs.find(person => person.data.id === row.npc)?.data.defeated])
        .toEqual([ [row.map, 4, 9], row.shut, false, false, false, false ]);

      clearEliteState(); await world(row.map, 5, 3, [winner()]); placePlayer(5, 3, 'up');
      await pressAUntil(() => host.state === 'textbox'); await waitForBattle(); await winBattle(row.map);
      await saveRoundTrip();
      expect([at(), host.gameMap.getBlock(2, 0), hasFlag(row.beat), hasFlag(row.walk), live.defeatedTrainers.has(trainerKey(row)),
        host.overworldDeps().npcs.find(person => person.data.id === row.npc)?.data.defeated])
        .toEqual([[row.map, 5, 3], row.open, true, false, true, true]);
    }
    await host.startNewGame();
    expect([hasFlag(STARTED), ...ROOMS.map(row => hasFlag(row.beat)), ...ROOMS.map(row => hasFlag(row.walk)), live.defeatedTrainers.size])
      .toEqual(Array(7).fill(false).concat(0));
    await world('LoreleisRoom', 5, 3, [winner()]);
    const lorelei = host.overworldDeps().npcs.find(person => person.data.id === 'lorelei')!;
    expect([lorelei.data.defeated, live.defeatedTrainers.has(trainerKey(ROOMS[0]!)), hasFlag(ROOMS[0]!.beat), host.gameMap.getBlock(2, 0)])
      .toEqual([false, false, false, ROOMS[0]!.shut]);
  });

  it('NEW GAME clears a beaten Lorelei in the same session', async () => {
    const row = ROOMS[0]!;
    clearEliteState();
    await world(row.map, 5, 3, [winner()]); placePlayer(5, 3, 'up');
    await pressAUntil(() => host.state === 'textbox'); await waitForBattle(); await winBattle(row.map);
    expect([hasFlag(row.beat), live.defeatedTrainers.has(trainerKey(row)),
      host.overworldDeps().npcs.find(person => person.data.id === row.npc)?.data.defeated]).toEqual([true, true, true]);

    await host.startNewGame();
    await world(row.map, 5, 3, [winner()]); await waitForIdle();
    const lorelei = host.overworldDeps().npcs.find(person => person.data.id === row.npc)!;
    expect([lorelei.data.defeated, live.defeatedTrainers.has(trainerKey(row)), hasFlag(row.beat), host.gameMap.getBlock(2, 0)])
      .toEqual([false, false, false, row.shut]);
    assertOpenInput();
  });

  it('heals for the plateau blackout place, counts guide and girl presses, opens shop and PC, cries, and leaves receptionist silent', async () => {
    const cry = vi.spyOn(audio, 'playCry');
    const party = winner(); party.currentHp = 1;
    await world('IndigoPlateauLobby', 7, 7, [party]); placePlayer(7, 7, 'up'); // over the counter, like the clerk and CHANSEY
    await pressAUntil(() => host.textBox.active); await finishField(); await waitForIdle();
    expect(live.lastBlackoutWarp).toEqual({ destMap: 'IndigoPlateau', destWarpId: 0 });

    await world('IndigoPlateauLobby', 4, 10, [winner()]); placePlayer(4, 10, 'up');
    await pressAUntil(() => host.state === 'textbox');
    expect(await finishField()).toBe(7);
    expect(fieldWaitTexts.join(' ').toLowerCase()).toContain('elite four'); assertOpenInput();

    await world('IndigoPlateauLobby', 5, 2, [winner()]); placePlayer(5, 2, 'up');
    await pressAUntil(() => host.state === 'textbox');
    expect(await finishField()).toBe(5);
    expect(fieldWaitTexts.join(' ').toLowerCase()).toContain('elite four'); assertOpenInput();

    await world('IndigoPlateauLobby', 2, 5, [winner()]); placePlayer(2, 5, 'left');
    await pressAUntil(() => getActiveScript()?.commands[getActiveScript()!.index]?.type === 'pokemart');
    expect(getActiveScript()?.commands[getActiveScript()!.index]?.type).toBe('pokemart');
    tap('b'); await finishField(); await waitForIdle();

    await world('IndigoPlateauLobby', 15, 8, [winner()]); placePlayer(15, 8, 'up');
    await pressAUntil(() => getActiveScript()?.commands[getActiveScript()!.index]?.type === 'pc');
    expect(getActiveScript()?.commands[getActiveScript()!.index]?.type).toBe('pc');
    for (let frame = 0; frame < 3000 && getActiveScript(); frame++) { tick(frameNow() % 4 === 0 ? ['b'] : []); await Promise.resolve(); }
    await waitForIdle();

    await world('IndigoPlateauLobby', 8, 7, [winner()]); placePlayer(8, 7, 'up'); cry.mockClear();
    await pressAUntil(() => host.state === 'script' || host.textBox.active);
    expect(await finishField()).toBe(1); await waitForIdle();
    expect(cry).toHaveBeenCalledWith(0x28);

    await world('IndigoPlateauLobby', 13, 7, [winner()]); placePlayer(13, 7, 'up');
    for (let frame = 0; frame < 8; frame++) tick();
    tap('a'); // The real A edge enters the silent receptionist path.
    for (let frame = 0; frame < 20; frame++) tick();
    expect([host.state, host.textBox.active, getActiveScript(), fieldText()]).toEqual(['overworld', false, null, '']);
    assertOpenInput();
  });

  it('refuses Escape Rope and DIG on all four maps; Agatha is excluded even though CEMETERY allows it', async () => {
    expect(canUseEscapeRope({ mapName: 'NotAgatha', tileset: 'CEMETERY' })).toBe(true);
    for (const name of ['IndigoPlateauLobby', ...ROOMS.map(row => row.map)]) {
      await world(name, name === 'IndigoPlateauLobby' ? 4 : 4, name === 'IndigoPlateauLobby' ? 8 : 8, [winner()]);
      expect(canUseEscapeRope({ mapName: name, tileset: host.gameMap.mapData!.tileset })).toBe(false);
      host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2); host.openStartMenu();
      for (let frame = 0; frame < 23; frame++) tick(); tap('a');
      for (let frame = 0; frame < 16; frame++) tick(); tap('a');
      for (let frame = 0; frame < 3; frame++) tick(); tap('a');
      for (let frame = 0; frame < 1000 && !host.textBox.isWaitingForInput; frame++) tick();
      await finishField();
      expect([fieldWaitTexts.join(' ').toLowerCase(), host.bag.getCount('ESCAPE_ROPE'), host.gameMap.mapData?.name])
        .toEqual([expect.stringContaining("this isn't the time to use that!"), 1, name]);
      for (let frame = 0; frame < 600 && host.state !== 'overworld'; frame++) tick(frameNow() % 16 < 8 ? ['b'] : []);

      const digger = mon(19, 20); digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
      host.playerParty.splice(0, host.playerParty.length, digger);
      setPartyAndBillsSavedMenuItem(0); setBattleAndStartSavedMenuItem(1); host.openStartMenu();
      for (let frame = 0; frame < 23; frame++) tick(); tap('a');
      for (let frame = 0; frame < 24; frame++) tick(); tap('a');
      for (let frame = 0; frame < 5; frame++) tick(); tap('a');
      for (let frame = 0; frame < 1000 && Reflect.get(host.partyMenu, 'fieldResultText') !== 'ItemUseNotTimeText'; frame++) tick();
      expect([Reflect.get(host.partyMenu, 'fieldResultText'), host.gameMap.mapData?.name]).toEqual(['ItemUseNotTimeText', name]);
    }
  });
});

function placePlayer(x: number, y: number, direction: Direction): void {
  host.player.setTilePosition(2 * x, 2 * y);
  host.player.direction = direction;
  host.ow.doorExitStep = false; host.ow.justWarped = false;
}
