import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as audio from './audio';
import * as debug from './debug';
import { getTrainerClass } from './battle';
import * as battleSessions from './battle/battle_session';
import type { BattleWorld } from './battle/battle_bridge';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import { RIVAL_STARTER } from './battle/trainer_flow';
import { getRivalStarter, setRivalStarter } from './core/player_state';
import type { Direction, GameButton } from './core';
import { clearFlag, getMapScript, hasFlag, restoreFlags, setFlag } from './events';
import { BAG_ITEM_CAPACITY, getAllItemIds } from './items';
import { joyIgnore } from './input/joy_ignore';
import { getMapMusic } from './main';
import { Npc } from './overworld/npc';
import { setWalkBikeSurfState } from './overworld/bicycle';
import { hideObject, initializeToggleableObjectFlags, isObjectHidden, showObject, TOGGLE } from './overworld/toggleable_objects';
import { getActiveScript, initScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { gameLoopFrame, frameNow, host, loadMainBattleRig, mon, resetGameLoopClock, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { restorePokedex } from './pokedex_state';
import * as renderer from './renderer';

type RivalStarter = typeof RIVAL_STARTER[keyof typeof RIVAL_STARTER];
const BASE_FLAGS = ['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB'];
const musicSource = resolve(__dirname, '../../refs/pokeyellow/data/maps/songs.asm');
const mainSource = resolve(__dirname, './main.ts');
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const liveNpc = (id: string): Npc => {
  const npc = host.overworldDeps().npcs.find(row => row.data.id === id);
  if (!npc) throw new Error(`missing ${id} at ${at().join(',')}`);
  return npc;
};

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  restoreFlags(BASE_FLAGS);
  initializeToggleableObjectFlags();
  setWalkBikeSurfState(0);
  restorePokedex([25], [25]);
  setRivalStarter(RIVAL_STARTER.FLAREON);
});
afterEach(() => { setWalkBikeSurfState(0); host.reset(); vi.restoreAllMocks(); });

function winner() {
  const fighter = mon(25, 100);
  fighter.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }];
  return fighter;
}

const pulseA = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const battlePulse = (): GameButton[] => {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  if (session.state.wBattleMonHP > 0 && session.state.wBattleMonHP < 150) session.state.wBattleMonHP = 190;
  if (session.state.wEnemyMonHP > 1) session.state.wEnemyMonHP = 1;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
};

async function answerWait(box: TextBox = host.textBox): Promise<void> {
  for (let frame = 0; frame < 80 && box.isWaitingForInput; frame++) {
    tick(frame % 8 === 4 || frame % 8 === 5 ? ['a'] : []);
    await Promise.resolve();
  }
  expect(box.isWaitingForInput, 'one held A press advances the current text wait').toBe(false);
}

async function driveUntil(done: () => boolean, limit = 18000, battle = false, observe?: () => void): Promise<number> {
  let presses = 0;
  for (let frame = 0; frame < limit && !done(); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      presses++;
      await answerWait();
      observe?.();
    } else {
      tick(battle && host.state === 'battle' ? battlePulse() : []);
      await Promise.resolve();
      observe?.();
    }
  }
  expect(done(), `bounded Route 22 drive ended at ${at().join(',')}, state=${host.state}, `
    + `script=${Boolean(getActiveScript())}, mapScript=${getMapScript('Route22')}, `
    + `text=${host.textBox.active}/${host.textBox.isWaitingForInput}, joy=${joyIgnore()}, `
    + `playerMoving=${host.player.isMoving}, rival1=${host.overworldDeps().npcs.find(npc => npc.data.id === 'rival1')?.movement.scripted ?? false}, `
    + `rival2=${host.overworldDeps().npcs.find(npc => npc.data.id === 'rival2')?.movement.scripted ?? false}, `
    + `first=${hasFlag('1ST_ROUTE22_RIVAL_BATTLE')}, `
    + `second=${hasFlag('2ND_ROUTE22_RIVAL_BATTLE')}, wants=${hasFlag('ROUTE22_RIVAL_WANTS_BATTLE')}`).toBe(true);
  return presses;
}

async function finishOverworldScript(mapState: number, rival: 1 | 2): Promise<number> {
  return driveUntil(() => host.state === 'overworld' && !host.textBox.active && !getActiveScript()
    && getMapScript('Route22') === mapState && !host.player.isMoving && !liveNpc(`rival${rival}`).movement.scripted);
}

async function step(direction: Direction): Promise<number> {
  const before = `${host.player.mapStepX},${host.player.mapStepY}`;
  for (let frame = 0; frame < 120 && `${host.player.mapStepX},${host.player.mapStepY}` === before; frame++) {
    tick([direction]);
    await Promise.resolve();
  }
  expect(`${host.player.mapStepX},${host.player.mapStepY}`).not.toBe(before);
  for (let frame = 0; frame < 1000 && host.player.isMoving; frame++) {
    tick();
    await Promise.resolve();
  }
  expect(host.player.isMoving, `step ${direction} settles at ${at().join(',')}`).toBe(false);
  return frameNow();
}

async function enterRoute22(y: 4 | 5, rival: 1 | 2, starter: RivalStarter = RIVAL_STARTER.FLAREON,
  party: ReturnType<typeof mon>[] = [winner()], alsoFirst = false, startX = 31): Promise<void> {
  resetMainBattleRig();
  restoreFlags(BASE_FLAGS);
  setFlag('ROUTE22_RIVAL_WANTS_BATTLE');
  if (rival === 1 || alsoFirst) setFlag('1ST_ROUTE22_RIVAL_BATTLE');
  if (rival === 2 || alsoFirst) setFlag('2ND_ROUTE22_RIVAL_BATTLE');
  initializeToggleableObjectFlags();
  showObject(rival === 1 || alsoFirst ? TOGGLE.ROUTE_22_RIVAL_1 : TOGGLE.ROUTE_22_RIVAL_2);
  setRivalStarter(starter);
  await world('Route22', startX, y, party);
  expect(getMapMusic('Route22')).toBe('routes3');
}

async function startRouteBattle(y: 4 | 5, rival: 1 | 2, alsoFirst = false,
  starter: RivalStarter = RIVAL_STARTER.FLAREON,
  party: ReturnType<typeof mon>[] = [winner()]) {
  vi.restoreAllMocks();
  await enterRoute22(y, rival, starter, party, alsoFirst);
  const music = vi.spyOn(audio, 'playMusic');
  const printed: string[] = [];
  const afterBeatAtPrint: boolean[] = [];
  const beforeFacingAtPrint: Direction[] = [];
  const facingWrites: { direction: Direction; frame: number }[] = [];
  const battleWorlds: BattleWorld[] = [];
  const createBattleSession = battleSessions.createBattleSession;
  const captureBattleWorld = vi.spyOn(battleSessions, 'createBattleSession').mockImplementation((battleWorld, deps) => {
    battleWorlds.push(battleWorld);
    return createBattleSession(battleWorld, deps);
  });
  const npc = liveNpc(`rival${rival}`);
  const setLiveFacing = npc.setLiveFacing.bind(npc);
  const face = vi.spyOn(npc, 'setLiveFacing').mockImplementation(direction => {
    facingWrites.push({ direction, frame: frameNow() });
    setLiveFacing(direction);
  });
  const original = TextBox.prototype.print;
  const print = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox,
    ...args: Parameters<TextBox['print']>) {
    const source = args[0];
    const program = typeof source === 'string' ? source
      : source && typeof source === 'object' && 'program' in source && typeof source.program === 'string' ? source.program : '';
    if (program) {
      printed.push(program);
      if (program === `Route22RivalBeforeBattleText${rival}`) beforeFacingAtPrint.push(npc.direction);
      if (program === `Route22RivalAfterBattleText${rival}`)
        afterBeatAtPrint.push(hasFlag(`BEAT_ROUTE22_RIVAL_${rival === 1 ? '1ST' : '2ND'}_BATTLE`));
    }
    return original.apply(this, args);
  });
  void print;
  void captureBattleWorld;
  void face;
  music.mockClear();
  await step('left');
  const base = await step('left');
  expect(at()).toEqual(['Route22', 29, y]);
  return { base, npc, music, printed, afterBeatAtPrint, beforeFacingAtPrint, facingWrites, battleWorlds };
}

/** Tick by tick from the end of the step onto x = 29 to the opening of the text; 0 is that step's last tick. */
function measureArrival(rival: 1 | 2, { base, npc, music, facingWrites }: Awaited<ReturnType<typeof startRouteBattle>>) {
  let musicTick = -1, walk = -1, end = -1, state = -1, box = -1, playerDown = -1, allMasked = true;
  for (let frame = 1; frame <= 320 && box < 0; frame++) {
    tick();
    const now = frameNow() - base;
    if (musicTick < 0 && music.mock.calls.length) musicTick = now;
    if (walk < 0 && npc.movement.scripted) walk = now;
    if (walk >= 0 && end < 0 && !npc.movement.scripted) end = now;
    if (walk >= 0 && end < 0 && joyIgnore() !== 'all') allMasked = false;
    if (state < 0 && getMapScript('Route22') === (rival === 1 ? 1 : 4)) state = now;
    if (playerDown < 0 && host.player.direction === 'down') playerDown = now;
    if (host.textBox.active) box = now;
  }
  const face = facingWrites[facingWrites.length - 1]!.frame - base;
  return { music: musicTick, walk, state, end, face, box, playerDown, allMasked };
}
/** §13 of notes/442-i1-plan.md. The upper square is index 1 and gets four steps, the lower one three. */
const ARRIVAL = {
  4: { music: 64, walk: 70, state: 70, end: 210, face: 212, box: 218, playerDown: 218, allMasked: true },
  5: { music: 64, walk: 70, state: 70, end: 176, face: 178, box: 184, playerDown: -1, allMasked: true },
} as const;

async function winBattle(trace?: { rival: 1 | 2; npc: Npc; music: { mock: { calls: Array<Parameters<typeof audio.playMusic>> } };
  printed: string[] }): Promise<{ presses: number; labels: string[]; exitTicks?: { music: number; walkStart: number; walkEnd: number; free: number } }> {
  const session = host.session;
  if (!session) throw new Error('Route 22 battle session missing');
  let closeFrame = -1, musicFrame = -1, walkStartFrame = -1, walkEndFrame = -1, freeFrame = -1;
  let sawAfterBox = false;
  let lastMapState = -1;
  const exitState = trace?.rival === 1 ? 3 : 6;
  const alternate = trace?.rival === 1 ? 'rivalAlternate' : 'rivalAlternateStartAndTempo';
  const observe = trace ? () => {
    const mapState = getMapScript('Route22');
    if (mapState !== lastMapState) lastMapState = mapState;
    const afterLabel = `Route22RivalAfterBattleText${trace.rival}`;
    if (trace.printed.includes(afterLabel) && host.textBox.active) sawAfterBox = true;
    if (sawAfterBox && !host.textBox.active && closeFrame < 0) closeFrame = frameNow();
    if (musicFrame < 0 && trace.music.mock.calls.some(call => call[1] === alternate)) musicFrame = frameNow();
    if (closeFrame >= 0) {
      if (trace.npc.movement.scripted && walkStartFrame < 0) walkStartFrame = frameNow();
      if (!trace.npc.movement.scripted && walkStartFrame >= 0 && walkEndFrame < 0) walkEndFrame = frameNow();
      if (freeFrame < 0 && walkEndFrame >= 0 && getMapScript('Route22') === exitState && joyIgnore() === 'none')
        freeFrame = frameNow();
    }
  } : undefined;
  await driveUntil(() => host.state !== 'battle', 40000, true, observe);
  const labels = session.textLog.map(row => row.label);
  const rival = trace?.rival ?? (getMapScript('Route22') === 2 ? 1 : 2);
  const expectedMapState = rival === 1 ? 0 : 7;
  const presses = await driveUntil(() => host.state === 'overworld' && !host.textBox.active && !getActiveScript()
    && getMapScript('Route22') === expectedMapState && !host.player.isMoving && !liveNpc(`rival${rival}`).movement.scripted,
  18000, false, observe);
  return { presses, labels, ...(trace ? { exitTicks: {
    music: musicFrame - closeFrame, walkStart: walkStartFrame - closeFrame,
    walkEnd: walkEndFrame - closeFrame, free: freeFrame - closeFrame,
  } } : {}) };
}

async function loseBattle(): Promise<void> {
  for (let frame = 0; frame < 40000 && host.state === 'battle'; frame++) {
    tick(pulseA());
    await Promise.resolve();
  }
  let quiet = 0;
  for (let frame = 0; frame < 6000 && quiet < 40; frame++) {
    tick(host.textBox.isWaitingForInput ? pulseA() : []);
    await new Promise(resolveFrame => setTimeout(resolveFrame, 0));
    quiet = host.state === 'overworld' && !host.textBox.active && getMapScript('Route22') === 0 ? quiet + 1 : 0;
  }
  expect(quiet).toBeGreaterThanOrEqual(40);
}

function programOf(source: unknown): string | undefined {
  return typeof source === 'string' ? source : source && typeof source === 'object'
    && 'program' in source && typeof source.program === 'string' ? source.program : undefined;
}

describe('Route 22 rival through main.ts', () => {
  it('runs the first battle from both squares with the measured frames, texts, party and exit', async () => {
    for (const y of [4, 5] as const) {
      const scene = await startRouteBattle(y, 1, true);
      const { npc, music, printed, afterBeatAtPrint, battleWorlds } = scene;
      const upper = y === 4;
      expect(measureArrival(1, scene), `upper=${upper}`).toEqual(ARRIVAL[y]);
      expect([npc.mapStepX, npc.mapStepY, npc.direction, host.player.direction, joyIgnore(), getMapScript('Route22')])
        .toEqual([upper ? 29 : 28, 5, upper ? 'up' : 'right', upper ? 'down' : 'left', 'none', 1]);
      const beforePresses = await driveUntil(() => host.state === 'battle', 18000);
      expect(beforePresses).toBe(7);
      expect(printed.filter(program => program.startsWith('Route22RivalBeforeBattleText')))
        .toEqual(['Route22RivalBeforeBattleText1']);
      expect(music.mock.calls.map(call => call.slice(0, 2))).toContainEqual(['meetrival', undefined]);
      const session = host.session!;
      expect(battleWorlds[0]?.endBattleText).toEqual({
        win: 'Route22Rival1DefeatedText', lose: 'Route22Rival1VictoryText',
      });
      expect([session.state.wCurOpponent, session.state.mem[W_TRAINER_NO]])
        .toEqual([getTrainerClass('RIVAL1')!.id + 200, 2]);
      expect(getTrainerClass('RIVAL1')!.parties[1]).toEqual([
        { species: 'SPEAROW', level: 9 }, { species: 'EEVEE', level: 8 },
      ]);
      const won = await winBattle({ rival: 1, npc, music, printed });
      expect(won.presses).toBe(6);
      expect(won.labels).toContain('TrainerEndBattleText');
      expect(won.exitTicks).toEqual(upper
        ? { music: 0, walkStart: 0, walkEnd: 241, free: 244 }
        : { music: 0, walkStart: 0, walkEnd: 343, free: 346 });
      expect(printed.filter(program => program.startsWith('Route22RivalAfterBattleText1')))
        .toEqual(['Route22RivalAfterBattleText1']);
      expect(afterBeatAtPrint).toEqual([true]);
      expect([npc.mapStepX, npc.mapStepY, isObjectHidden('Route22', 1), hasFlag('1ST_ROUTE22_RIVAL_BATTLE'),
        hasFlag('2ND_ROUTE22_RIVAL_BATTLE'), hasFlag('ROUTE22_RIVAL_WANTS_BATTLE'), getMapScript('Route22'),
        getMapMusic('Route22'), joyIgnore(), host.textBox.active, getActiveScript()])
        .toEqual([31, 10, true, false, true, false, 0, 'routes3', 'none', false, null]);
      expect(music.mock.calls.map(call => call.slice(0, 2))).toContainEqual(['meetrival', 'rivalAlternate']);
      expect(getRivalStarter()).toBe(RIVAL_STARTER.JOLTEON);
      if (upper) expect([at(), host.player.direction]).toEqual([['Route22', 29, 4], 'down']);
      else expect([at(), host.player.direction]).toEqual([['Route22', 29, 5], 'left']);
      await step('left');
      expect(host.player.isMoving).toBe(false);
    }
  });

  it('runs the second battle from both squares, leaves script 7, and stays quiet after CONTINUE', async () => {
    for (const y of [4, 5] as const) {
      const scene = await startRouteBattle(y, 2);
      const { npc, music, printed, afterBeatAtPrint, beforeFacingAtPrint, battleWorlds } = scene;
      const upper = y === 4;
      expect(measureArrival(2, scene), `upper=${upper}`).toEqual(ARRIVAL[y]);
      const beforePresses = await driveUntil(() => host.state === 'battle', 18000);
      expect([npc.mapStepX, npc.mapStepY, host.player.direction, beforePresses,
        printed.filter(program => program.startsWith('Route22RivalBeforeBattleText'))])
        .toEqual([upper ? 29 : 28, 5, upper ? 'down' : 'left', 10,
          ['Route22RivalBeforeBattleText2']]);
      expect(beforeFacingAtPrint).toEqual([upper ? 'up' : 'right']);
      expect(music.mock.calls.map(call => call.slice(0, 2))).toContainEqual(['meetrival', 'rivalAlternateTempo']);
      const session = host.session!;
      expect(battleWorlds[0]?.endBattleText).toEqual({
        win: 'Route22Rival2DefeatedText', lose: 'Route22Rival2VictoryText',
      });
      expect([session.state.wCurOpponent, session.state.mem[W_TRAINER_NO]])
        .toEqual([getTrainerClass('RIVAL2')!.id + 200, 9]);
      expect(getTrainerClass('RIVAL2')!.parties[8]!.slice(0, 2)).toEqual([
        { species: 'SANDSLASH', level: 47 }, { species: 'EXEGGCUTE', level: 45 },
      ]);
      const won = await winBattle({ rival: 2, npc, music, printed });
      expect(won.presses).toBe(5);
      expect(won.labels).toContain('TrainerEndBattleText');
      expect(won.exitTicks).toEqual(upper
        ? { music: 0, walkStart: 0, walkEnd: 139, free: 142 }
        : { music: 0, walkStart: 0, walkEnd: 105, free: 108 });
      expect(printed.filter(program => program.startsWith('Route22RivalAfterBattleText2')))
        .toEqual(['Route22RivalAfterBattleText2']);
      expect(afterBeatAtPrint).toEqual([true]);
      expect(music.mock.calls.map(call => call.slice(0, 2))).toContainEqual(['meetrival', 'rivalAlternateStartAndTempo']);
      expect([npc.mapStepX, npc.mapStepY, isObjectHidden('Route22', 2), hasFlag('2ND_ROUTE22_RIVAL_BATTLE'),
        hasFlag('ROUTE22_RIVAL_WANTS_BATTLE'), getMapScript('Route22'), getMapMusic('Route22'), joyIgnore(),
        host.textBox.active, getActiveScript()]).toEqual([25, 5, true, false, false, 7, 'routes3', 'none', false, null]);

      const saved = new Map<string, string>();
      const priorStorage = globalThis.localStorage;
      vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => { saved.set(key, value); }, removeItem: (key: string) => { saved.delete(key); } });
      try {
        host.writeSave();
        host.reset();
        await host.loadSavedGame();
        await host.finishFade();
        host.state = 'overworld';
        for (let frame = 0; frame < 80; frame++) tick();
        expect([getMapScript('Route22'), isObjectHidden('Route22', 2), joyIgnore(), getActiveScript()])
          .toEqual([7, true, 'none', null]);
        if (host.player.mapStepX !== 28) {
          await step('left');
          await step('right');
        }
        expect([at(), getMapScript('Route22'), host.state, host.textBox.active, joyIgnore()])
          .toEqual([['Route22', 29, y], 7, 'overworld', false, 'none']);
      } finally {
        vi.stubGlobal('localStorage', priorStorage);
      }
    }
  });

  it('selects all three second-battle parties and applies the first-win starter mapping', async () => {
    const secondRows = [
      [RIVAL_STARTER.JOLTEON, 7, [
        { species: 'SANDSLASH', level: 47 }, { species: 'EXEGGCUTE', level: 45 },
        { species: 'NINETALES', level: 45 }, { species: 'CLOYSTER', level: 47 },
        { species: 'KADABRA', level: 50 }, { species: 'JOLTEON', level: 53 },
      ]],
      [RIVAL_STARTER.FLAREON, 8, [
        { species: 'SANDSLASH', level: 47 }, { species: 'EXEGGCUTE', level: 45 },
        { species: 'CLOYSTER', level: 45 }, { species: 'MAGNETON', level: 47 },
        { species: 'KADABRA', level: 50 }, { species: 'FLAREON', level: 53 },
      ]],
      [RIVAL_STARTER.VAPOREON, 9, [
        { species: 'SANDSLASH', level: 47 }, { species: 'EXEGGCUTE', level: 45 },
        { species: 'MAGNETON', level: 45 }, { species: 'NINETALES', level: 47 },
        { species: 'KADABRA', level: 50 }, { species: 'VAPOREON', level: 53 },
      ]],
    ] as const;
    for (const [starter, partyIndex, party] of secondRows) {
      await startRouteBattle(4, 2, false, starter);
      await driveUntil(() => host.state === 'battle', 18000);
      expect(host.state).toBe('battle');
      expect(getTrainerClass('RIVAL2')!.parties[partyIndex]).toEqual(party);
      expect(host.session!.state.mem[W_TRAINER_NO]).toBe(partyIndex + 1);
    }

    for (const [starter, after] of [[RIVAL_STARTER.JOLTEON, RIVAL_STARTER.JOLTEON],
      [RIVAL_STARTER.FLAREON, RIVAL_STARTER.JOLTEON], [RIVAL_STARTER.VAPOREON, RIVAL_STARTER.VAPOREON]] as const) {
      await startRouteBattle(5, 1, false, starter);
      await driveUntil(() => host.state === 'battle', 18000);
      await winBattle();
      expect(getRivalStarter()).toBe(after);
    }
  });

  it.each([[1, 4], [2, 5]] as const)('a loss of rival %i sets script 0 and no event; back on Route 22 he waits at (25,5) and fights again after a wild battle', async (rival, y) => {
    const weak = mon(25, 2); weak.currentHp = 1;
    await startRouteBattle(y, rival, false, RIVAL_STARTER.FLAREON, [weak]);
    await driveUntil(() => host.state === 'battle', 18000);
    await loseBattle();
    const event = rival === 1 ? '1ST_ROUTE22_RIVAL_BATTLE' : '2ND_ROUTE22_RIVAL_BATTLE';
    expect([getMapScript('Route22'), hasFlag(event), hasFlag('ROUTE22_RIVAL_WANTS_BATTLE'),
      hasFlag(rival === 1 ? 'BEAT_ROUTE22_RIVAL_1ST_BATTLE' : 'BEAT_ROUTE22_RIVAL_2ND_BATTLE'), joyIgnore(),
      getRivalStarter(), host.gameMap.mapData?.name]).toEqual([0, true, true, false, 'none', RIVAL_STARTER.FLAREON, 'PalletTown']);
    // The blackout's map is behind us; nothing of the lost scene is cleared by hand.
    host.playerParty.splice(0, 1, winner());
    await host.handleWarpLoad('Route22', 0, { x: 31, y });
    await host.finishFade();
    host.state = 'overworld'; host.ow.justWarped = false; host.ow.doorExitStep = false;
    const back = liveNpc(`rival${rival}`);
    expect([back.mapStepX, back.mapStepY, back.hidden]).toEqual([25, 5, false]);
    await step('left');
    host.startBattle(mon(19, 3));
    await driveUntil(() => host.state === 'battle', 2000);
    await driveUntil(() => host.state === 'overworld' && !host.textBox.active, 40000, true);
    expect([at(), getMapScript('Route22')]).toEqual([['Route22', 30, y], 0]);
    await step('left');
    await driveUntil(() => host.state === 'battle', 18000);
    expect(host.session!.state.wCurOpponent).toBe(getTrainerClass(`RIVAL${rival}`)!.id + 200);
    expect([getMapScript('Route22'), back.mapStepX, back.mapStepY]).toEqual([rival === 1 ? 2 : 5, y === 4 ? 29 : 28, 5]);
  });

  it('is reached on foot from Viridian City', async () => {
    resetMainBattleRig();
    restoreFlags([...BASE_FLAGS, '2ND_ROUTE22_RIVAL_BATTLE', 'ROUTE22_RIVAL_WANTS_BATTLE']);
    initializeToggleableObjectFlags();
    showObject(TOGGLE.ROUTE_22_RIVAL_2);
    vi.spyOn(debug, 'isNoEncounters').mockReturnValue(true);
    await world('ViridianCity', 1, 16, [winner()]);
    for (let frame = 0; frame < 400 && at()[0] !== 'Route22'; frame++) { tick(['left']); await Promise.resolve(); }
    for (let frame = 0; frame < 200 && (host.player.mapStepX < 0 || host.player.isMoving || host.state !== 'overworld'); frame++) {
      tick();
      await new Promise(resolveFrame => setTimeout(resolveFrame, 0)); // the connection loads its map
    }
    expect(at()).toEqual(['Route22', 39, 8]);
    const path = [['left', 4], ['down', 4], ['left', 2], ['up', 4], ['left', 2], ['up', 4], ['left', 2]] as const;
    for (const [direction, steps] of path) for (let count = 0; count < steps; count++) await step(direction);
    expect(at()).toEqual(['Route22', 29, 4]);
    await driveUntil(() => host.state === 'battle', 18000);
    expect(host.session!.state.wCurOpponent).toBe(getTrainerClass('RIVAL2')!.id + 200);
  });

  it('lets the second rival be talked to from the west without a battle, then triggers on the upper square', async () => {
    await enterRoute22(5, 2, RIVAL_STARTER.FLAREON, [winner()], false, 23);
    await step('right');
    setFlag('BEAT_ROUTE22_RIVAL_1ST_BATTLE');
    const npc = liveNpc('rival2');
    const printed: string[] = [];
    const original = TextBox.prototype.print;
    const print = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox,
      ...args: Parameters<TextBox['print']>) {
      const program = programOf(args[0]); if (program) printed.push(program);
      return original.apply(this, args);
    });
    void print;
    host.player.setTilePosition(24 * 2, 5 * 2);
    host.player.direction = 'right';
    tick(); tick(['a']); tick(['a']); tick();
    await driveUntil(() => Boolean(getActiveScript()) || host.textBox.active, 1000);
    const talkPresses = await driveUntil(() => !host.textBox.active && !getActiveScript(), 4000);
    expect([talkPresses, printed.filter(program => program.startsWith('Route22RivalBeforeBattleText2')),
      host.state, getMapScript('Route22'), joyIgnore()]).toEqual([10, ['Route22RivalBeforeBattleText2'], 'overworld', 0, 'none']);
    expect([host.player.mapStepX, host.player.mapStepY, npc.mapStepX, npc.mapStepY]).toEqual([24, 5, 25, 5]);
    await step('up');
    for (let x = 25; x <= 29; x++) await step('right');
    expect(at()).toEqual(['Route22', 29, 4]);
    const base = frameNow();
    let firstWalk = -1, turnedLeft = -1;
    const facing = (): Direction => host.player.direction;
    for (let frame = 1; frame < 260 && getMapScript('Route22') !== 5; frame++) {
      tick();
      if (turnedLeft < 0 && facing() === 'left') turnedLeft = frameNow() - base;
      if (firstWalk < 0 && npc.movement.scripted) firstWalk = frameNow() - base;
    }
    // They walked in facing right and are turned only when the "!" ends.
    expect([turnedLeft, firstWalk, getMapScript('Route22'), npc.mapStepX, npc.mapStepY,
      host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([64, 70, 4, 29, 5, 28, 4]);

    vi.restoreAllMocks();
    await enterRoute22(5, 2, RIVAL_STARTER.FLAREON, [winner()], false, 23);
    clearFlag('ROUTE22_RIVAL_WANTS_BATTLE');
    await step('right');
    await step('up');
    for (let x = 25; x <= 29; x++) await step('right');
    await step('left');
    await step('down');
    await step('right');
    setFlag('ROUTE22_RIVAL_WANTS_BATTLE');
    const lowerRival = liveNpc('rival2');
    await finishOverworldScript(4, 2);
    expect([lowerRival.mapStepX, lowerRival.mapStepY, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY])
      .toEqual([28, 5, 28, 5]); // both on one square: nothing stops a scripted walk
  });

  it('draws the held exclamation at the two measured positions and no rival before tick 64', async () => {
    for (const y of [4, 5] as const) {
      vi.restoreAllMocks();
      await enterRoute22(y, 1);
      const rival = liveNpc('rival1');
      const rivalSheet = Reflect.get(rival, 'spriteSheet') as HTMLCanvasElement | null;
      if (!rivalSheet) throw new Error('Route 22 rival sprite did not load');
      await step('left');
      const base = await step('left');
      let firstDraw = -1;
      const draw = vi.spyOn(renderer, 'drawSprite');
      const bubble = vi.spyOn(renderer, 'drawExclamationBubble');
      let firstBubble: number[] = [];
      const bubbleTicks: number[] = [];
      resetGameLoopClock(); // the steps above advanced the ticks without the page loop
      for (let frame = 1; frame <= 80; frame++) {
        gameLoopFrame();
        if (firstDraw < 0 && draw.mock.calls.some(call => call[0] === rivalSheet)) firstDraw = frameNow() - base;
        if (!firstBubble.length && bubble.mock.calls.length) {
          const latestBubble = bubble.mock.calls[bubble.mock.calls.length - 1]!;
          firstBubble = latestBubble.slice(0, 2) as number[];
        }
        if (bubble.mock.calls.length) bubbleTicks.push(frameNow() - base);
        draw.mockClear(); bubble.mockClear();
      }
      expect([bubbleTicks[0], bubbleTicks[bubbleTicks.length - 1], bubbleTicks.length], `"!" ticks, lower=${y === 5}`).toEqual([3, 63, 61]);
      expect(firstDraw, `first rival render, lower=${y === 5}`).toBeGreaterThanOrEqual(64);
      expect(firstBubble, `lower=${y === 5}`).toEqual(y === 4 ? [0, 72] : [0, 56]);
      expect(frameNow() - base).toBe(80);
    }
  });

  it('draws every kind of scene bubble right above the sprite', async () => {
    await enterRoute22(4, 1);
    for (const [kind, name] of [['exclamation', 'drawExclamationBubble'], ['question', 'drawQuestionBubble'], ['happy', 'drawHappyBubble']] as const) {
      vi.restoreAllMocks();
      const bubble = vi.spyOn(renderer, name);
      initScript([{ type: 'emotionBubble', target: 'player', kind }]);
      host.state = 'script';
      for (let frame = 0; frame < 5; frame++) gameLoopFrame();
      expect(bubble.mock.calls[0]?.slice(0, 2), kind).toEqual([64, 56]); // the player's sprite starts at y = 56: the port draws the field 4 px above the cartridge's 60
    }
  });

  it('fades back in with the rival still facing as before the text, then shows his random turn until the after-battle text', async () => {
    // CloseTextDisplay's UpdateSprites turns the STAY/NONE rival at random but leaves IMAGEINDEX: TryWalking returns on
    // CanWalkOntoTile's carry. The battle starts before the next update, and EnterMap's is after GBFadeInFromWhite.
    for (const [rival, y] of [[1, 4], [1, 5], [2, 4], [2, 5]] as const) {
      const where = `rival ${rival}, y=${y}`;
      const { npc, printed } = await startRouteBattle(y, rival);
      const sheet = Reflect.get(npc, 'spriteSheet') as HTMLCanvasElement;
      const draw = vi.spyOn(renderer, 'drawSprite');
      const facing = y === 4 ? 'up' : 'right';
      /** The rival's picture in this page frame: the sheet row and flip that Npc.render drew. */
      const drawn = (): string | null => {
        const call = draw.mock.calls.find(row => row[0] === sheet);
        draw.mockClear();
        return !call ? null : call[2] === 0 ? 'down' : call[2] === 16 ? 'up' : call[5] ? 'right' : 'left';
      };
      await driveUntil(() => printed.includes(`Route22RivalBeforeBattleText${rival}`));
      pinOverworldRandom(0); // a zero byte turns him down, which neither square asks for
      try {
        await driveUntil(() => host.state === 'battle_transition');
        expect(npc.direction, where).toBe('down');
      } finally { unpinOverworldRandom(); }
      await driveUntil(() => host.state === 'battle');
      await driveUntil(() => host.state !== 'battle', 40000, true);
      expect(host.state, where).toBe('battle_return');
      resetGameLoopClock();
      draw.mockClear();
      const pictures: string[] = [];
      for (let frame = 0; frame < 80 && !host.textBox.active; frame++) {
        gameLoopFrame();
        const picture = drawn();
        if (picture) pictures.push(picture);
        await Promise.resolve();
      }
      const runs = pictures.reduce<[string, number][]>((all, picture) => {
        const last = all[all.length - 1];
        if (last?.[0] === picture) last[1]++; else all.push([picture, 1]);
        return all;
      }, []);
      // 8 on the cartridge: the script that ended with the battle costs the port one tick (notes/57).
      expect(runs, where).toEqual([[facing, 24], ['down', 9], [facing, 1]]);
    }
  });

  it('stops music only on the first bicycle meeting, and always for the second', async () => {
    const stop = vi.spyOn(audio, 'stopAllMusic');
    for (const [rival, bike, expected] of [[1, false, 0], [1, true, 1], [2, false, 1]] as const) {
      await enterRoute22(4, rival);
      if (bike) { setWalkBikeSurfState(1); host.player.syncBikeSprite(); }
      stop.mockClear();
      await step('left');
      await step('left');
      await driveUntil(() => liveNpc(`rival${rival}`).movement.scripted, 1000);
      expect(stop).toHaveBeenCalledTimes(expected);
    }
  });

  it('turns Route 22 on after Oak gives the Pokédex, then Route22 loads the first rival', async () => {
    resetMainBattleRig();
    restoreFlags(['GOT_STARTER', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
    initializeToggleableObjectFlags();
    hideObject(TOGGLE.OAKS_LAB_RIVAL);
    showObject(TOGGLE.OAKS_LAB_OAK_1);
    host.bag.items = [{ id: 'OAKS_PARCEL', count: 1 }];
    setRivalStarter(RIVAL_STARTER.FLAREON);
    await world('OaksLab', 5, 3, [winner()]);
    const sceneStarted = () => Boolean(getActiveScript()) || host.textBox.active;
    host.player.direction = 'up';
    tick(); tick(['a']); tick(['a']); tick();
    await driveUntil(sceneStarted, 1000);
    await driveUntil(() => !getActiveScript() && !host.textBox.active, 24000);
    expect([hasFlag('GOT_POKEDEX'), hasFlag('1ST_ROUTE22_RIVAL_BATTLE'), hasFlag('2ND_ROUTE22_RIVAL_BATTLE'),
      hasFlag('ROUTE22_RIVAL_WANTS_BATTLE'), isObjectHidden('Route22', 1), isObjectHidden('OaksLab', 1),
      joyIgnore(), getActiveScript()]).toEqual([true, true, false, true, false, true, 'none', null]);
    await world('Route22', 31, 4, [winner()]);
    const rival = liveNpc('rival1');
    expect([rival.hidden, rival.mapStepX, rival.mapStepY]).toEqual([false, 25, 5]);
  });

  it('gives five Poké Balls, keeps Oak’s full-bag bug, handles repeat/bag/dex branches, and updates Pallet', async () => {
    const oakTalk = async (items: { id: string; count: number }[], owned: number[], flags: string[] = []) => {
      vi.restoreAllMocks();
      resetMainBattleRig();
      restoreFlags([...BASE_FLAGS, 'BEAT_ROUTE22_RIVAL_1ST_BATTLE', ...flags]);
      initializeToggleableObjectFlags();
      showObject(TOGGLE.OAKS_LAB_OAK_1);
      restorePokedex(owned, owned);
      host.bag.items = items;
      const add = vi.spyOn(host.bag, 'add');
      await world('OaksLab', 5, 3, [winner()]);
      host.player.direction = 'up';
      const printed: string[] = [];
      const original = TextBox.prototype.print;
      const print = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox,
        ...args: Parameters<TextBox['print']>) {
        const program = programOf(args[0]); if (program) printed.push(program);
        return original.apply(this, args);
      });
      void print;
      tick(); tick(['a']); tick(['a']); tick();
      await driveUntil(() => Boolean(getActiveScript()) || host.textBox.active, 1000);
      const presses = await driveUntil(() => !getActiveScript() && !host.textBox.active, 6000);
      expect([host.state, joyIgnore(), getActiveScript(), host.textBox.active])
        .toEqual(['overworld', 'none', null, false]);
      return { presses, printed, addCalls: add.mock.calls };
    };
    const gift = await oakTalk([], [25]);
    expect([gift.presses, gift.printed, host.bag.getCount('POKE_BALL'), hasFlag('GOT_POKEBALLS_FROM_OAK')])
      .toEqual([15, ['OaksLabOak1Text.GivePokeballsText'], 5, true]);
    expect(gift.addCalls).toEqual([['POKE_BALL', 5]]);
    await world('PalletTown', 8, 12, [winner()]);
    const open = (['up', 'right', 'down', 'left'] as const).find(direction => {
      const [dx, dy] = direction === 'up' ? [0, -1] : direction === 'right' ? [1, 0]
        : direction === 'down' ? [0, 1] : [-1, 0];
      return host.gameMap.isWalkable((host.player.mapStepX + dx) * 2, (host.player.mapStepY + dy) * 2);
    });
    if (!open) throw new Error(`no walkable Pallet neighbor at ${at().join(',')}`);
    await step(open);
    expect(hasFlag('PALLET_AFTER_GETTING_POKEBALLS')).toBe(true);

    const otherItems = getAllItemIds().filter(id => id !== 'POKE_BALL').slice(0, BAG_ITEM_CAPACITY)
      .map(id => ({ id, count: 1 }));
    const full = await oakTalk(otherItems, [25]);
    expect([full.presses, full.printed, host.bag.items.length, host.bag.getCount('POKE_BALL'),
      hasFlag('GOT_POKEBALLS_FROM_OAK')]).toEqual([15, ['OaksLabOak1Text.GivePokeballsText'], 20, 0, true]);
    expect(full.addCalls).toEqual([['POKE_BALL', 5]]);

    const repeat = await oakTalk([], [25], ['GOT_POKEBALLS_FROM_OAK']);
    expect([repeat.presses, repeat.printed]).toEqual([3, ['OaksLabOak1Text.ComeSeeMeSometimesText']]);
    const hasBall = await oakTalk([{ id: 'POKE_BALL', count: 1 }], [25]);
    expect([hasBall.presses, hasBall.printed]).toEqual([3, ['OaksLabOak1Text.ComeSeeMeSometimesText']]);
    const twoOwned = await oakTalk([], [25, 1]);
    expect(twoOwned.printed).toEqual(['OaksLabOak1Text.HowIsYourPokedexComingText']);
  });

  it.skipIf(!existsSync(musicSource))('compares every MAP_MUSIC row with the cartridge song table', () => {
    const source = readFileSync(musicSource, 'utf8');
    const mapSource = readFileSync(mainSource, 'utf8');
    const block = mapSource.match(/const MAP_MUSIC: Record<string, string> = \{([\s\S]*?)\n\};/)?.[1];
    if (!block) throw new Error('MAP_MUSIC table missing');
    const mapMusic = new Map([...block.matchAll(/^\s*([A-Za-z0-9]+): '([^']+)'/gm)]
      .map(match => [match[1]!, match[2]!]));
    const songToTrack: Record<string, string> = {
      MUSIC_PALLET_TOWN: 'pallettown', MUSIC_CITIES1: 'cities1', MUSIC_CITIES2: 'cities2',
      MUSIC_LAVENDER: 'lavender', MUSIC_VERMILION: 'vermilion', MUSIC_CELADON: 'celadon',
      MUSIC_CINNABAR: 'cinnabar', MUSIC_INDIGO_PLATEAU: 'indigoplateau', MUSIC_ROUTES1: 'routes1',
      MUSIC_ROUTES2: 'routes2', MUSIC_ROUTES3: 'routes3', MUSIC_ROUTES4: 'routes4',
      MUSIC_OAKS_LAB: 'oakslab', MUSIC_POKECENTER: 'pokecenter', MUSIC_GYM: 'gym',
      MUSIC_DUNGEON1: 'dungeon1', MUSIC_DUNGEON2: 'dungeon2', MUSIC_DUNGEON3: 'dungeon3',
      MUSIC_SAFARI_ZONE: 'safarizone', MUSIC_POKEMON_TOWER: 'pokemontower', MUSIC_GAME_CORNER: 'gamecorner',
      MUSIC_SILPH_CO: 'silphco', MUSIC_CINNABAR_MANSION: 'cinnabarmansion', MUSIC_SS_ANNE: 'ssanne',
    };
    const camel = (name: string) => name.split('_').map(part => part === 'SS' || /^(?:B\d+F|\d+F)$/i.test(part)
      ? part.toUpperCase() : part[0]!.toUpperCase() + part.slice(1).toLowerCase()).join('').replace(/^SsAnne/, 'SSAnne');
    const rows = source.split(/\r?\n/).flatMap(line => {
      const match = line.match(/^\s*db\s+(MUSIC_[A-Z0-9_]+),[^;]*;\s*([A-Z0-9_]+)\s*$/);
      if (!match) return [];
      return [[camel(match[2]!), songToTrack[match[1]!] ?? `MISSING:${match[1]}`] as const];
    });
    const expected = new Map(rows);
    const mismatches = [...mapMusic].flatMap(([mapName, track]) => expected.get(mapName) === track
      ? [] : [[mapName, expected.get(mapName) ?? null, track]]);
    expect(mapMusic.size).toBe(216); // I2 checkpoint-01 adds four League maps; checkpoint-02 adds Lance's and the Champion's rooms.
    expect(mismatches).toEqual([]);
  });
});

