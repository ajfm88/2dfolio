import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { getTrainerClass } from './battle';
import { BattleAudio } from './battle/battle_audio';
import { D } from './battle/battle_end_state';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import type { Direction, GameButton } from './core';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from './events';
import { getAllItemIds, BAG_ITEM_CAPACITY } from './items';
import { getBattleAudioEngines } from './audio';
import * as audio from './audio';
import { getTextProgramData } from './text/program_data';
import { getActiveScript } from './script/script_controller';
import { getTextSpeed, setTextSpeed, TextBox } from './text/textbox';
import { TextScreen } from './text/text_printer';
import { TRAINER_MAPS, TRAINER_SCRIPT } from './overworld/map_trainers';
import { initializeToggleableObjectFlags, hideObject, toggleableObjectIndex } from './overworld/toggleable_objects';
import { joyIgnore } from './input/joy_ignore';
import { loadMainBattleRig, frameNow, host, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setCurrentMenuItem, setListScrollOffset,
  setSavedListScrollOffset } from './list_state';
import type { MapData } from './core/types';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: {
  getItem: () => null, setItem() {}, removeItem() {},
} }));

type EscapeState = { phase: string };
const live = host as typeof host & { escapeRope: EscapeState | null; escapeRopePending: Promise<void> | null;
  lastBlackoutWarp: { destMap: string; destWarpId: number }; defeatedTrainers: Set<string> };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const map = (name: string) => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const programOf = (source: unknown): string | undefined => source && typeof source === 'object'
  && 'program' in source && typeof source.program === 'string' ? source.program : undefined;
const printed = (spy: { mock: { calls: unknown[][] } }): string[] => spy.mock.calls.flatMap(([source]) => {
  const program = programOf(source); return program ? [program] : [];
});
const pulseA = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const pulseB = (): GameButton[] => frameNow() % 4 === 0 ? ['b'] : [];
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
const PAD_ROWS: readonly { x: number; y: number; dest: number; to: readonly [number, number] }[] = [
  { x: 1, y: 3, dest: 22, to: [15, 5] }, { x: 5, y: 3, dest: 15, to: [11, 3] },
  { x: 1, y: 5, dest: 18, to: [11, 11] }, { x: 5, y: 5, dest: 8, to: [1, 11] },
  { x: 1, y: 9, dest: 27, to: [19, 11] }, { x: 5, y: 9, dest: 16, to: [9, 5] },
  { x: 1, y: 11, dest: 5, to: [5, 5] }, { x: 5, y: 11, dest: 13, to: [5, 17] },
  { x: 1, y: 15, dest: 23, to: [19, 5] }, { x: 5, y: 15, dest: 30, to: [15, 17] },
  { x: 1, y: 17, dest: 17, to: [11, 5] }, { x: 5, y: 17, dest: 9, to: [5, 11] },
  { x: 9, y: 3, dest: 26, to: [15, 11] }, { x: 11, y: 3, dest: 3, to: [5, 3] },
  { x: 9, y: 5, dest: 7, to: [5, 9] }, { x: 11, y: 5, dest: 12, to: [1, 17] },
  { x: 11, y: 11, dest: 4, to: [1, 5] }, { x: 11, y: 15, dest: 31, to: [19, 17] },
  { x: 15, y: 3, dest: 24, to: [15, 9] }, { x: 19, y: 3, dest: 28, to: [15, 15] },
  { x: 15, y: 5, dest: 2, to: [1, 3] }, { x: 19, y: 5, dest: 10, to: [1, 15] },
  { x: 15, y: 9, dest: 20, to: [15, 3] }, { x: 19, y: 9, dest: 29, to: [19, 15] },
  { x: 15, y: 11, dest: 14, to: [9, 3] }, { x: 19, y: 11, dest: 6, to: [1, 9] },
  { x: 15, y: 15, dest: 21, to: [19, 3] }, { x: 19, y: 15, dest: 25, to: [19, 9] },
  { x: 15, y: 17, dest: 11, to: [5, 15] }, { x: 19, y: 17, dest: 19, to: [11, 15] },
];
const DELTA: Record<Direction, readonly [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const TRAINERS = [
  { id: 'channeler1', cls: 'CHANNELER', party: 21, x: 10, y: 1, battle: 'SaffronGymChanneler1BattleText', end: 'SaffronGymChanneler1EndBattleText', after: 'SaffronGymChanneler1AfterBattleText' },
  { id: 'youngster1', cls: 'PSYCHIC_TR', party: 0, x: 17, y: 1, battle: 'SaffronGymYoungster1BattleText', end: 'SaffronGymYoungster1EndBattleText', after: 'SaffronGymYoungster1AfterBattleText' },
  { id: 'channeler2', cls: 'CHANNELER', party: 22, x: 3, y: 7, battle: 'SaffronGymChanneler2BattleText', end: 'SaffronGymChanneler2EndBattleText', after: 'SaffronGymChanneler2AfterBattleText' },
  { id: 'youngster2', cls: 'PSYCHIC_TR', party: 1, x: 17, y: 7, battle: 'SaffronGymYoungster2BattleText', end: 'SaffronGymYoungster2EndBattleText', after: 'SaffronGymYoungster2AfterBattleText' },
  { id: 'channeler3', cls: 'CHANNELER', party: 23, x: 3, y: 13, battle: 'SaffronGymChanneler3BattleText', end: 'SaffronGymChanneler3EndBattleText', after: 'SaffronGymChanneler3AfterBattleText' },
  { id: 'youngster3', cls: 'PSYCHIC_TR', party: 2, x: 17, y: 13, battle: 'SaffronGymYoungster3BattleText', end: 'SaffronGymYoungster3EndBattleText', after: 'SaffronGymYoungster3AfterBattleText' },
  { id: 'youngster4', cls: 'PSYCHIC_TR', party: 3, x: 3, y: 1, battle: 'SaffronGymYoungster4BattleText', end: 'SaffronGymYoungster4EndBattleText', after: 'SaffronGymYoungster4AfterBattleText' },
] as const;

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); initializeToggleableObjectFlags(); live.defeatedTrainers.clear();
  for (const flag of ['BEAT_SABRINA', 'GOT_TM46', 'BADGE_6']) clearFlag(flag);
  setMapScript('SaffronGym', TRAINER_SCRIPT.DEFAULT);
});
afterEach(() => { host.reset(); live.defeatedTrainers.clear();
  for (const flag of ['BEAT_SABRINA', 'GOT_TM46', 'BADGE_6']) clearFlag(flag);
  setMapScript('SaffronGym', TRAINER_SCRIPT.DEFAULT); vi.restoreAllMocks(); });

function fireMon() {
  const fighter = mon(25, 100);
  fighter.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
  return fighter;
}

function setSaffronRocketHidden(): void {
  const index = toggleableObjectIndex('SaffronCity', 3);
  if (index === null) throw new Error('Saffron City Rocket 3 has no toggle row');
  hideObject(index);
}

const gymTrainers = () => host.overworldDeps().npcs.filter(npc => npc.data.trainerClass);
/** A beaten mark stays on the cached map between tests (note 57). Without this, "all seven beaten" could pass on an old one. */
function trainersUnbeaten(): void {
  live.defeatedTrainers.clear(); gymTrainers().forEach(npc => { npc.data.defeated = false; });
}

async function service(held: GameButton[] = []): Promise<void> {
  tick(held); await Promise.resolve(); await Promise.resolve();
  const pending = live.escapeRopePending;
  if (pending) await pending;
  await Promise.resolve(); await Promise.resolve();
}

async function stepIntoPad(direction: Direction): Promise<number> {
  for (let frame = 0; frame < 100; frame++) {
    await service([direction]);
    if (host.state === 'escape_rope') return frameNow();
  }
  throw new Error(`pad failed from ${at().join(',')} toward ${direction}`);
}

async function finishPad(): Promise<number> {
  for (let frame = 0; frame < 200 && host.state === 'escape_rope'; frame++) await service();
  if (host.state !== 'overworld') throw new Error(`pad animation ended in ${host.state}`);
  return frameNow();
}

function neighborFor(x: number, y: number): { direction: Direction; x: number; y: number } {
  for (const direction of ['up', 'down', 'left', 'right'] as const) {
    const [dx, dy] = DELTA[direction]; const nx = x - dx, ny = y - dy;
    if (!host.gameMap.isWalkable(nx * 2, ny * 2) || host.gameMap.getWarpAt(nx * 2, ny * 2)) continue;
    if (host.overworldDeps().npcs.some(npc => !npc.hidden && npc.mapStepX === nx && npc.mapStepY === ny)) continue;
    return { direction, x: nx, y: ny };
  }
  throw new Error(`no clear neighbor of SaffronGym pad ${x},${y}`);
}

async function enterSaffronPad(x: number, y: number): Promise<{ direction: Direction; start: number }> {
  host.playerParty.length = 0;
  live.defeatedTrainers.clear();
  await world('SaffronGym', 10, 10, [mon()]);
  const side = neighborFor(x, y);
  host.playerParty.length = 0;
  await world('SaffronGym', side.x, side.y, [mon()]);
  return { direction: side.direction, start: await stepIntoPad(side.direction) };
}

function directionOffPad(x: number, y: number): Direction {
  for (const direction of ['up', 'down', 'left', 'right'] as const) {
    const [dx, dy] = DELTA[direction]; const nx = x + dx, ny = y + dy;
    if (!host.gameMap.isWalkable(nx * 2, ny * 2) || host.gameMap.getWarpAt(nx * 2, ny * 2)) continue;
    if (host.overworldDeps().npcs.some(npc => !npc.hidden && npc.mapStepX === nx && npc.mapStepY === ny)) continue;
    return direction;
  }
  throw new Error(`no clear step off SaffronGym pad ${x},${y}`);
}

async function pressAUntil(predicate: () => boolean, limit = 300, observe: () => void = () => {}): Promise<void> {
  for (let attempt = 0; attempt < 64 && !predicate(); attempt++) {
    tick(); observe(); tick(['a']); await Promise.resolve(); observe();
    if (host.textBox.active || getActiveScript()) break;
    tick(); observe();
  }
  for (let frame = 0; frame < limit && !predicate(); frame++) {
    while (frameNow() % 4 !== 0) { tick(); observe(); }
    tick(['a']); await Promise.resolve(); observe();
    if (!predicate()) { tick(['a']); await Promise.resolve(); observe(); }
    if (!predicate()) { tick(); observe(); }
  }
  if (!predicate()) {
    const command = getActiveScript()?.commands[getActiveScript()!.index];
    throw new Error(`A did not reach target from ${at().join(',')}, state=${host.state}, text=${host.textBox.active}, `
      + `command=${command?.type}, program=${command?.type === 'printText' ? command.program : undefined}`);
  }
}

async function startSabrina(x: number, y: 7 | 9, facing: 'down' | 'up', party = [fireMon()], observe: () => void = () => {}): Promise<void> {
  host.playerParty.length = 0;
  await world('SaffronGym', x, y, party);
  trainersUnbeaten(); gymTrainers().forEach(npc => { npc.data.sightRange = 0; });
  host.player.direction = facing;
  await pressAUntil(() => host.state === 'battle', 5000, observe);
  expect(getMapScript('SaffronGym')).toBe(TRAINER_SCRIPT.SABRINA_POST_BATTLE);
}

async function finishWin(): Promise<void> {
  for (let frame = 0; frame < 18000 && host.state === 'battle'; frame++) {
    tick(battlePulse()); await Promise.resolve();
  }
  for (let frame = 0; frame < 9000 && getMapScript('SaffronGym') !== TRAINER_SCRIPT.DEFAULT; frame++) {
    tick(host.textBox.isWaitingForInput ? pulseB() : []); await Promise.resolve();
  }
  for (let frame = 0; frame < 1000 && !(host.state === 'overworld' && getActiveScript() === null && joyIgnore() === 'none'); frame++) {
    tick(); await Promise.resolve();
  }
  expect([host.state, getMapScript('SaffronGym'), getActiveScript(), joyIgnore()])
    .toEqual(['overworld', TRAINER_SCRIPT.DEFAULT, null, 'none']);
}

async function startBagEscapeRope(): Promise<void> {
  host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
  setBagSavedMenuItem(0); setCurrentMenuItem(0); setListScrollOffset(0); setSavedListScrollOffset(0);
  setBattleAndStartSavedMenuItem(2);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 16; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 3; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 30 && host.state !== 'start_menu'; frame++) await service();
  for (let frame = 0; frame < 20 && host.state === 'start_menu'; frame++) await service();
  for (let frame = 0; frame < 100 && host.state !== 'escape_rope'; frame++) await service();
  expect(host.state).toBe('escape_rope');
}

async function startDig(): Promise<void> {
  const digger = mon(); digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
  host.playerParty.length = 0; host.playerParty.push(digger);
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 24; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 5; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 200 && host.state !== 'escape_rope'; frame++) await service();
  expect(host.state).toBe('escape_rope');
}

describe('Saffron Gym through main', () => {
  it('lands on every one of the 30 committed pads in 76 frames, keeps facing and clears pad control', async () => {
    const gym = map('SaffronGym');
    const sounds = vi.spyOn(audio, 'playSFX');
    expect(gym.warps).toHaveLength(32);
    expect(PAD_ROWS).toHaveLength(30);
    for (const row of PAD_ROWS) {
      sounds.mockClear();
      const { direction, start } = await enterSaffronPad(row.x, row.y);
      const landing = { x: row.to[0], y: row.to[1] };
      await finishPad();
      expect(frameNow() - start, `${row.x},${row.y} -> ${row.dest}`).toBe(76);
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction])
        .toEqual(['SaffronGym', landing.x, landing.y, direction]);
      expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY])
        .toEqual([true, landing.x, landing.y]);
      expect(sounds.mock.calls.map(([name]) => name).filter(name => String(name).startsWith('teleport_')))
        .toEqual(['teleport_exit1', 'teleport_enter1', 'teleport_enter2']);
      expect([joyIgnore(), getActiveScript(), host.ow.seenByTrainer]).toEqual(['none', null, false]);
      for (let frame = 0; frame < 20; frame++) await service();
      expect([host.state, ...at()], 'the partner pad does not fire').toEqual(['overworld', 'SaffronGym', landing.x, landing.y]);
      const off = directionOffPad(landing.x, landing.y);
      await step(off);
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
        .toEqual(['SaffronGym', landing.x + DELTA[off][0], landing.y + DELTA[off][1]]);
    }
  });

  it('walks from the City door to Sabrina and back out of her room, seen by none of the seven live trainers', async () => {
    setSaffronRocketHidden();
    await world('SaffronCity', 34, 4, [mon()]); host.player.direction = 'up';
    await step('up');
    expect(at()).toEqual(['SaffronGym', 8, 17]);
    trainersUnbeaten();
    expect(gymTrainers().map(npc => npc.data.sightRange)).toEqual(Array(7).fill(3));
    const route: Array<readonly [string | undefined, number, number]> = [];
    const move = async (direction: Direction) => {
      await step(direction); route.push(at());
      expect([host.ow.seenByTrainer, host.ow.engagedNpc?.data.id ?? null, getActiveScript(), host.state],
        `route after ${direction}: ${at().join(',')}`).toEqual([false, null, null, 'overworld']);
    };
    await move('up'); await move('right'); await move('right'); await move('right'); await move('up');
    expect(at()).toEqual(['SaffronGym', 19, 17]);
    await move('left'); await move('left'); await move('left'); await move('up'); await move('up'); await move('left');
    expect(at()).toEqual(['SaffronGym', 19, 3]);
    await move('left'); await move('down'); await move('down');
    await move('left'); await move('left'); await move('left');
    expect(at()).toEqual(['SaffronGym', 1, 3]);
    await move('down'); await move('down');
    expect(at()).toEqual(['SaffronGym', 11, 11]);
    await move('up'); await move('up'); await move('left'); await move('left');
    expect(at()).toEqual(['SaffronGym', 9, 9]);
    expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY])
      .toEqual([true, 10, 9]);
    await move('right'); await move('right'); await move('down'); await move('down');
    expect(at(), 'out by the pad (11,11)').toEqual(['SaffronGym', 1, 5]);
    await move('up'); await move('up');
    expect(at(), 'and on by the pad (1,3)').toEqual(['SaffronGym', 15, 5]);
    expect(gymTrainers().some(npc => npc.data.defeated)).toBe(false);
    expect(route.some(([, x, y]) => (x === 17 && y >= 2 && y <= 4) || (x === 17 && y >= 14 && y <= 16))).toBe(false);
  });

  it('keeps each trainer quiet at x-1,y+3 and engages at x,y+3 with its party and three texts', async () => {
    const shown = vi.spyOn(host.textBox, 'show');
    const songs = vi.spyOn(audio, 'playMusic');
    expect(TRAINER_MAPS.has('SaffronGym')).toBe(true);
    const boundary = TRAINERS[0]!;
    await world('SaffronGym', boundary.x, boundary.y + 4, [fireMon()]);
    const sourceSight = new Map(host.overworldDeps().npcs.filter(npc => npc.data.trainerClass)
      .map(npc => [npc.data.id, npc.data.sightRange] as const));
    for (const npc of host.overworldDeps().npcs.filter(npc => npc.data.trainerClass)) {
      npc.data.defeated = false;
      if (npc.data.id !== boundary.id) npc.data.sightRange = 0;
    }
    for (let frame = 0; frame < 60; frame++) tick();
    expect([host.state, host.ow.seenByTrainer, host.ow.engagedNpc]).toEqual(['overworld', false, null]);
    for (const row of TRAINERS) {
      host.playerParty.length = 0; live.defeatedTrainers.clear();
      await world('SaffronGym', row.x - 1, row.y + 3, [fireMon()]);
      for (const npc of host.overworldDeps().npcs.filter(npc => npc.data.trainerClass)) {
        npc.data.defeated = false;
        npc.data.sightRange = npc.data.id === row.id ? sourceSight.get(row.id)! : 0;
      }
      const target = host.overworldDeps().npcs.find(npc => npc.data.id === row.id)!;
      expect([target.data.trainerClass, target.data.trainerParty, target.data.sightRange, target.data.direction])
        .toEqual([row.cls, row.party, 3, 'down']);
      for (let frame = 0; frame < 60; frame++) tick();
      expect([host.state, host.ow.seenByTrainer, host.ow.engagedNpc]).toEqual(['overworld', false, null]);
      songs.mockClear();
      await step('right');
      for (let frame = 0; frame < 5000 && host.state !== 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
      expect(host.state, row.id).toBe('battle');
      expect(songs.mock.calls.map(([track]) => track).filter(track => track.startsWith('meet')), row.id).toEqual(['meetmaletrainer']);
      expect([target.mapStepX, target.mapStepY], `${row.id} walks up to the player`).toEqual([row.x, row.y + 2]);
      const session = host.session!;
      const trainerClass = getTrainerClass(row.cls)!;
      expect([session.state.wCurOpponent, session.state.mem[W_TRAINER_NO], session.state.mem[D.wGymLeaderNo]])
        .toEqual([trainerClass.id + 200, row.party + 1, 0]);
      expect(getTextProgramData().programs[row.battle], row.battle).toBeDefined();
      expect(shown.mock.calls.map(([text]) => text)).toContain(target.data.dialogue);
      for (let frame = 0; frame < 18000 && host.state === 'battle'; frame++) { tick(battlePulse()); await Promise.resolve(); }
      for (let frame = 0; frame < 6000 && host.ow.seenByTrainer; frame++) { tick(pulseA()); await Promise.resolve(); }
      expect(target.data.defeated).toBe(true);
      expect(target.data.endBattleTextLabels).toEqual({ win: row.end, lose: row.end });
      expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
      const speaker = host.overworldDeps().npcs.find(npc => npc.data.id === row.id)!;
      host.player.setTilePosition(speaker.mapStepX * 2, (speaker.mapStepY + 1) * 2);
      host.player.direction = 'up'; host.ow.justWarped = false;
      shown.mockClear();
      await pressAUntil(() => shown.mock.calls.some(([text]) => text === speaker.data.afterBattleText));
      expect(shown.mock.calls.map(([text]) => text)).toContain(speaker.data.afterBattleText);
      expect(getTextProgramData().programs[row.after], row.after).toBeDefined();
      expect(target.data.defeated).toBe(true);
    }
    for (let frame = 0; frame < 1000 && (host.textBox.active || getActiveScript()); frame++) {
      tick(host.textBox.isWaitingForInput ? pulseB() : []); await Promise.resolve();
    }
    expect([host.textBox.active, getActiveScript(), joyIgnore()]).toEqual([false, null, 'none']);
    await step('left'); await step('left');
    await stepIntoPad('up'); await finishPad();
    expect(at()).toEqual(['SaffronGym', 15, 5]);
    await step('right'); await stepIntoPad('left'); await finishPad();
    const returnedTrainer = host.overworldDeps().npcs.find(npc => npc.data.id === 'youngster4')!;
    expect([returnedTrainer.data.defeated, returnedTrainer.mapStepX, returnedTrainer.mapStepY]).toEqual([true, 3, 1]);
    await step('up'); await step('right'); await step('right');
    host.player.direction = 'up'; host.ow.justWarped = false; shown.mockClear();
    await pressAUntil(() => shown.mock.calls.some(([text]) => text === returnedTrainer.data.afterBattleText));
    expect(shown.mock.calls.map(([text]) => text)).toContain(returnedTrainer.data.afterBattleText);
    expect([returnedTrainer.data.defeated, returnedTrainer.mapStepX, returnedTrainer.mapStepY]).toEqual([true, 3, 1]);
  });

  it.each([[9, 9, 'up', 'fast', 1], [9, 7, 'down', 'medium', 3]] as const)(
    'wins Sabrina from (%i,%i), uses Gym leader 6, plays the channel 8 badge noise, then awards the badge and TM46',
    async (x, y, facing, textSpeed, letterDelay) => {
      const opened: number[] = [];
      const printedAt = new Map<string, number[]>();
      const closedAt: Array<{ program: string; frame: number }> = [];
      let currentProgram = '';
      let badgeLastLetter: number | undefined;
      let battleBox: TextBox | undefined;
      const originalOpen = TextBox.prototype.open;
      const originalPrint = TextBox.prototype.print;
      const originalUpdate = TextBox.prototype.update;
      const prints = vi.spyOn(TextBox.prototype, 'print');
      vi.spyOn(TextBox.prototype, 'open').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['open']>) {
        if (this === host.textBox) opened.push(frameNow());
        return originalOpen.apply(this, args);
      });
      prints.mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['print']>) {
        const program = programOf(args[0]);
        if (this === host.textBox && program) {
          currentProgram = program;
          const values = printedAt.get(program) ?? [];
          values.push(frameNow()); printedAt.set(program, values);
        }
        return originalPrint.apply(this, args);
      });
      vi.spyOn(TextBox.prototype, 'update').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['update']>) {
        const wasClosing = this.closing;
        const result = originalUpdate.apply(this, args);
        if (this === host.textBox && !wasClosing && this.closing && currentProgram)
          closedAt.push({ program: currentProgram, frame: frameNow() });
        return result;
      });
      const textScreenProto = TextScreen.prototype as unknown as { put(glyph: string): void };
      const originalPut = textScreenProto.put;
      vi.spyOn(textScreenProto, 'put').mockImplementation(function (this: TextScreen, glyph: string) {
        originalPut.call(this, glyph);
        if (battleBox && this === (battleBox as unknown as { screen: TextScreen | null }).screen
          && this.buffer.join('').includes('MARSHBADGE!')) badgeLastLetter ??= frameNow();
      });
      const musicFrames: number[] = [], meetFrames: number[] = [], itemSoundFrames: number[] = [], badgeStartCalls: number[] = [];
      const originalMapMusic = audio.playDefaultMusicFadeOutCurrent;
      vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation((track, afterBattle) => {
        if (track === 'gym') musicFrames.push(frameNow());
        return originalMapMusic(track, afterBattle);
      });
      const originalPlayMusic = audio.playMusic;
      vi.spyOn(audio, 'playMusic').mockImplementation((track, ...args) => {
        if (track === 'meetmaletrainer') meetFrames.push(frameNow());
        return originalPlayMusic(track, ...args);
      });
      const originalBattlePlay = BattleAudio.prototype.play;
      vi.spyOn(BattleAudio.prototype, 'play').mockImplementation(function (this: BattleAudio, battleSfx) {
        if (battleSfx.id === 0x94) badgeStartCalls.push(frameNow());
        return originalBattlePlay.call(this, battleSfx);
      });
      const originalSfx = audio.playSFX;
      const sound = vi.spyOn(audio, 'playSFX');
      sound.mockImplementation(async name => {
        if (name === 'get_item1') itemSoundFrames.push(frameNow());
        await originalSfx(name);
      });
      const frames: { state3?: number; preTextCompleteAtState3?: boolean; battleTransition?: number; battleStart?: number;
        battleEnd?: number; overworldReturn?: number; postLock?: number; beat?: number; tmBag?: number; control?: number } = {};
      const observe = () => {
        const frame = frameNow();
        if (frames.state3 === undefined && getMapScript('SaffronGym') === TRAINER_SCRIPT.SABRINA_POST_BATTLE) {
          frames.state3 = frame; frames.preTextCompleteAtState3 = host.textBox.isTextComplete;
        }
        if (frames.battleTransition === undefined && host.state === 'battle_transition') frames.battleTransition = frame;
        if (frames.battleStart === undefined && host.state === 'battle') frames.battleStart = frame;
        if (frames.battleStart !== undefined && frames.battleEnd === undefined && host.state !== 'battle') frames.battleEnd = frame;
        if (frames.battleEnd !== undefined && frames.overworldReturn === undefined && host.state === 'overworld') frames.overworldReturn = frame;
        if (frames.overworldReturn !== undefined && frames.postLock === undefined && joyIgnore() === 'dpad') frames.postLock = frame;
        if (frames.overworldReturn !== undefined && frames.beat === undefined && hasFlag('BEAT_SABRINA')) frames.beat = frame;
        if (frames.overworldReturn !== undefined && frames.tmBag === undefined && host.bag.getCount('TM46') === 1) frames.tmBag = frame;
        if (frames.overworldReturn !== undefined && frames.control === undefined && host.state === 'overworld'
          && getMapScript('SaffronGym') === TRAINER_SCRIPT.DEFAULT && getActiveScript() === null && joyIgnore() === 'none')
          frames.control = frame;
      };
      await startSabrina(x, y, facing, [fireMon()], observe);
      observe();
      const session = host.session!;
      battleBox = session.video.textBox;
      const usualSpeed = getTextSpeed();
      setTextSpeed(textSpeed);
      const cls = getTrainerClass('SABRINA')!;
      const leaderOpponent = session.state.wCurOpponent;
      expect(gymTrainers().map(npc => npc.data.defeated), 'none beaten yet').toEqual(Array(7).fill(false));
      expect([session.state.wCurOpponent, session.state.mem[W_TRAINER_NO], session.state.mem[D.wGymLeaderNo]])
        .toEqual([cls.id + 200, 1, 6]);
      expect(printed(prints)).toContain('SaffronGymSabrinaText.Text');
      prints.mockClear();
      const engines = getBattleAudioEngines();
      const badgeNoise = [{ cmd: 'noise_note', length: 15, volume: 10, fade: 2, param: 34 }, { cmd: 'sound_ret' }];
      let soundStart: number | undefined, soundEnd: number | undefined, promptFrame: number | undefined;
      for (let frame = 0; frame < 18000 && promptFrame === undefined; frame++) {
        const badgeVisible = session.video.textBox.active
          && session.video.textBox.saveScreen().buffer.join('').includes('MARSHBADGE');
        // Nothing is pressed from "MARSHBADGE" on: A or B would cut the wait after the last letter to one frame.
        tick(badgeVisible ? [] : battlePulse()); await Promise.resolve();
        observe();
        const channel = engines.sfx.observeChannel(8);
        if (channel?.active && JSON.stringify(channel.commands) === JSON.stringify(badgeNoise)) {
          soundStart ??= frameNow();
          expect(engines.banks.audioBank).toBe(8);
          for (const id of [5, 6, 7]) expect(engines.sfx.observeChannel(id)?.active ?? false).toBe(false);
        } else if (soundStart !== undefined && soundEnd === undefined) soundEnd = frameNow();
        if (session.video.textBox.isWaitingForInput && session.video.textBox.active
          && session.video.textBox.saveScreen().buffer.join('').includes('MARSHBADGE')
          && session.textLog.some(row => row.label === 'TrainerEndBattleText'))
          promptFrame = frameNow();
      }
      expect([soundStart, soundEnd, promptFrame]).toEqual([expect.any(Number), expect.any(Number), expect.any(Number)]);
      expect(soundEnd! - soundStart!).toBe(16);
      expect(promptFrame! - soundStart!).toBe(17);
      expect(badgeStartCalls).toHaveLength(1);
      // PrintLetterDelay after the last letter: wOptions' text speed when nothing is pressed (home/print_text.asm).
      expect(badgeStartCalls[0]! - badgeLastLetter!).toBe(letterDelay);
      setTextSpeed(usualSpeed);
      expect(soundStart).toBe(badgeStartCalls[0]);
      expect(session.video.textBox.isWaitingForInput).toBe(true);
      expect(session.video.textBox.saveScreen().buffer.join('')).toContain('MARSHBADGE!');
      const waitingAt = frameNow();
      for (let frame = 0; frame < 5; frame++) tick();
      expect([frameNow() - waitingAt, session.video.textBox.isWaitingForInput]).toEqual([5, true]);
      while (frameNow() % 4 !== 0) tick();
      tick(['a']);
      for (let frame = 0; frame < 18000 && host.state === 'battle'; frame++) { tick(battlePulse()); await Promise.resolve(); observe(); }
      for (let frame = 0; frame < 9000 && getMapScript('SaffronGym') !== TRAINER_SCRIPT.DEFAULT; frame++) {
        tick(host.textBox.isWaitingForInput ? pulseB() : []); await Promise.resolve(); observe();
      }
      for (let frame = 0; frame < 1000 && !(host.state === 'overworld' && getActiveScript() === null && joyIgnore() === 'none'); frame++) {
        tick(); await Promise.resolve(); observe();
      }
      expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
      expect(printed(prints)).toContain('SaffronGymSabrinaMarshBadgeInfoText');
      expect(printed(prints)).toContain('SaffronGymSabrinaReceivedTM46Text');
      expect(sound.mock.calls.map(([name]) => name)).toContain('get_item1');
      expect([hasFlag('BEAT_SABRINA'), hasFlag('GOT_TM46'), hasFlag('BADGE_6'), host.bag.getCount('TM46')])
        .toEqual([true, true, true, 1]);
      expect(gymTrainers().map(npc => npc.data.defeated)).toEqual(Array(7).fill(true));
      expect([host.state, joyIgnore(), getMapScript('SaffronGym'), getActiveScript()])
        .toEqual(['overworld', 'none', TRAINER_SCRIPT.DEFAULT, null]);
      const infoClose = closedAt.find(row => row.program === 'SaffronGymSabrinaMarshBadgeInfoText')?.frame;
      const tmClose = closedAt.find(row => row.program === 'SaffronGymSabrinaReceivedTM46Text')?.frame;
      const textProgramFrame = (program: string) => printedAt.get(program)?.[0];
      const musicAfterWin = musicFrames.find(frame => frame > frames.battleEnd!);
      const tmOpen = opened[2];
      const closeFramesInclusive = (end: number, start: number): number => end - start + 1;
      expect({
        firstTextAfterBox: textProgramFrame('SaffronGymSabrinaText.Text')! - opened[0]!,
        state3AtLastPageEnd: frames.preTextCompleteAtState3,
        battleTransitionAfterClose: closeFramesInclusive(frames.battleTransition!,
          closedAt.find(row => row.program === 'SaffronGymSabrinaText.Text')!.frame),
        meetMusicAtState3: meetFrames[0] === frames.state3,
        leaderOpponent,
        overworldMusicAfterW: musicAfterWin! - frames.battleEnd!,
        overworldAfterW: frames.overworldReturn! - frames.battleEnd!,
        postLockAfterW: frames.postLock! - frames.battleEnd!,
        text10AfterW: textProgramFrame('SaffronGymSabrinaMarshBadgeInfoText')! - frames.battleEnd!,
        rewardFlagsAndNextBox: [closeFramesInclusive(frames.beat!, infoClose!),
          closeFramesInclusive(frames.tmBag!, infoClose!), closeFramesInclusive(tmOpen!, infoClose!)],
        text11AfterBox: textProgramFrame('SaffronGymSabrinaReceivedTM46Text')! - tmOpen!,
        itemSoundAfterText11: itemSoundFrames.find(frame => frame >= tmOpen!)! - textProgramFrame('SaffronGymSabrinaReceivedTM46Text')!,
        controlAfterLastClose: closeFramesInclusive(frames.control!, tmClose!),
      }).toEqual({
        firstTextAfterBox: 20, state3AtLastPageEnd: true, battleTransitionAfterClose: 16, meetMusicAtState3: true,
        leaderOpponent: cls.id + 200, overworldMusicAfterW: 10, overworldAfterW: 36, postLockAfterW: 37, text10AfterW: 57,
        rewardFlagsAndNextBox: [16, 16, 16], text11AfterBox: 20, itemSoundAfterText11: 17, controlAfterLastClose: 16,
      });
    });

  it('full bag defers GOT_TM46; Sabrina re-talk gives it, then selects advice', async () => {
    host.bag.items = getAllItemIds().filter(item => item !== 'TM46').slice(0, BAG_ITEM_CAPACITY).map(id => ({ id, count: 1 }));
    expect(host.bag.items).toHaveLength(BAG_ITEM_CAPACITY);
    const originalOpen = TextBox.prototype.open;
    const originalPrint = TextBox.prototype.print;
    const originalUpdate = TextBox.prototype.update;
    const originalFinish = TextBox.prototype.finish;
    const prints = vi.spyOn(TextBox.prototype, 'print');
    const opened: number[] = [];
    const printedAt = new Map<string, number[]>();
    const closedAt: Array<{ program: string; frame: number }> = [];
    const outerCloseAt: number[] = [];
    let currentProgram = '';
    vi.spyOn(TextBox.prototype, 'open').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['open']>) {
      if (this === host.textBox) opened.push(frameNow());
      return originalOpen.apply(this, args);
    });
    prints.mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['print']>) {
      const program = programOf(args[0]);
      if (this === host.textBox && program) {
        currentProgram = program;
        const frames = printedAt.get(program) ?? [];
        frames.push(frameNow()); printedAt.set(program, frames);
      }
      return originalPrint.apply(this, args);
    });
    vi.spyOn(TextBox.prototype, 'update').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['update']>) {
      const wasClosing = this.closing;
      const result = originalUpdate.apply(this, args);
      if (this === host.textBox && !wasClosing && this.closing && currentProgram)
        closedAt.push({ program: currentProgram, frame: frameNow() });
      return result;
    });
    vi.spyOn(TextBox.prototype, 'finish').mockImplementation(function (this: TextBox,
      ...args: Parameters<TextBox['finish']>) {
      if (this === host.textBox) outerCloseAt.push(frameNow());
      return originalFinish.apply(this, args);
    });
    await startSabrina(9, 9, 'up'); prints.mockClear(); await finishWin();
    expect(printed(prints)).toEqual(['SaffronGymSabrinaMarshBadgeInfoText', 'SaffronGymSabrinaTM46NoRoomText']);
    expect([hasFlag('BEAT_SABRINA'), hasFlag('GOT_TM46'), hasFlag('BADGE_6'), host.bag.getCount('TM46')])
      .toEqual([true, false, true, 0]);
    opened.length = 0; printedAt.clear(); prints.mockClear(); host.player.direction = 'up';
    await pressAUntil(() => printed(prints).includes('SaffronGymSabrinaMarshBadgeInfoText'));
    expect(joyIgnore()).toBe('none');
    await pressAUntil(() => printed(prints).includes('SaffronGymSabrinaTM46NoRoomText'));
    expect(printed(prints)).toEqual(['SaffronGymSabrinaMarshBadgeInfoText', 'SaffronGymSabrinaTM46NoRoomText']);
    expect([hasFlag('BEAT_SABRINA'), hasFlag('GOT_TM46'), hasFlag('BADGE_6'), joyIgnore()])
      .toEqual([true, false, true, 'none']);
    const text10At = printedAt.get('SaffronGymSabrinaMarshBadgeInfoText')?.[0];
    expect(text10At! - opened[0]! + 1).toBe(41);
    for (let frame = 0; frame < 1500 && (host.textBox.active || getActiveScript()); frame++) {
      tick(host.textBox.isWaitingForInput ? pulseB() : []); await Promise.resolve();
    }
    expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);

    host.bag.items.pop(); opened.length = 0; printedAt.clear(); closedAt.length = 0;
    outerCloseAt.length = 0; prints.mockClear(); host.player.direction = 'up';
    await pressAUntil(() => printed(prints).includes('SaffronGymSabrinaReceivedTM46Text'));
    expect(printed(prints)).toEqual(['SaffronGymSabrinaMarshBadgeInfoText', 'SaffronGymSabrinaReceivedTM46Text']);
    expect([hasFlag('BEAT_SABRINA'), hasFlag('GOT_TM46'), hasFlag('BADGE_6'), host.bag.getCount('TM46'), joyIgnore()])
      .toEqual([true, false, true, 1, 'none']);
    for (let frame = 0; frame < 1000 && (host.textBox.active || getActiveScript()); frame++) {
      tick(host.textBox.isWaitingForInput ? pulseB() : []); await Promise.resolve();
    }
    expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
    expect([hasFlag('GOT_TM46'), host.bag.getCount('TM46')]).toEqual([true, 1]);
    const receiptCloseStart = closedAt.find(row => row.program === 'SaffronGymSabrinaReceivedTM46Text')!.frame;
    const outerCloseStart = outerCloseAt[outerCloseAt.length - 1]!;
    expect([outerCloseStart - receiptCloseStart + 1,
      frameNow() - outerCloseStart,
      frameNow() - receiptCloseStart + 1]).toEqual([16, 25, 41]);
    prints.mockClear(); host.player.direction = 'up';
    await pressAUntil(() => printed(prints).includes('SaffronGymSabrinaText.PostBattleAdviceText'));
    expect(printed(prints)).toEqual(['SaffronGymSabrinaText.PostBattleAdviceText']);
  });

  it('a lost battle leaves every Sabrina flag clear, releases input and resets script state before blackout', async () => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    const weak = mon(19, 2); weak.currentHp = 1;
    host.playerParty.length = 0;
    await world('PalletTown', 5, 6, [weak]);
    await startSabrina(9, 9, 'up', [weak]);
    for (let frame = 0; frame < 18000 && host.state === 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
    for (let frame = 0; frame < 2500 && !(host.state === 'overworld' && host.gameMap.mapData?.name === 'PalletTown'
      && getMapScript('SaffronGym') === TRAINER_SCRIPT.DEFAULT); frame++) { tick(pulseA()); await Promise.resolve(); }
    expect([host.state, host.gameMap.mapData?.name, hasFlag('BEAT_SABRINA'), hasFlag('GOT_TM46'), hasFlag('BADGE_6'),
      getMapScript('SaffronGym'), joyIgnore()]).toEqual(['overworld', 'PalletTown', false, false, false, TRAINER_SCRIPT.DEFAULT, 'none']);
  });

  it('shows the guide and statue before/after the win and ignores the statue from the side', async () => {
    const prints = vi.spyOn(TextBox.prototype, 'print');
    const finishInteraction = async () => {
      for (let frame = 0; frame < 3000 && (host.textBox.active || getActiveScript() || joyIgnore() !== 'none'); frame++) {
        tick(host.textBox.isWaitingForInput ? pulseA() : []); await Promise.resolve();
      }
      expect([host.textBox.active, getActiveScript(), joyIgnore()]).toEqual([false, null, 'none']);
    };
    const interact = async (x: number, y: number, facing: Direction, expected: string) => {
      host.playerParty.length = 0; await world('SaffronGym', x, y, [mon()]);
      host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).forEach(npc => { npc.data.sightRange = 0; });
      host.player.direction = facing; prints.mockClear();
      await pressAUntil(() => printed(prints).includes(expected), 1000);
      expect(printed(prints)).toContain(expected);
      await finishInteraction();
    };
    await interact(10, 16, 'up', 'SaffronGymGymGuideText.ChampInMakingText');
    await interact(9, 16, 'up', 'GymStatueText1');
    expect(prints.mock.calls.find(call => programOf(call[0]) === 'GymStatueText1')?.[1])
      .toMatchObject({ bindings: { gymCityName: 'SAFFRON CITY', gymLeaderName: 'SABRINA' } });
    setFlag('BEAT_SABRINA');
    await interact(10, 16, 'up', 'SaffronGymGymGuideText.BeatSabrinaText');
    await interact(9, 16, 'up', 'GymStatueText1');
    expect([hasFlag('BEAT_SABRINA'), hasFlag('BADGE_6'), hasFlag('GOT_TM46')]).toEqual([true, false, false]);
    clearFlag('BEAT_SABRINA'); setFlag('BADGE_6');
    await interact(10, 16, 'up', 'SaffronGymGymGuideText.ChampInMakingText');
    await interact(9, 16, 'up', 'GymStatueText2');
    setFlag('BEAT_SABRINA');
    await interact(10, 16, 'up', 'SaffronGymGymGuideText.BeatSabrinaText');
    await interact(9, 16, 'up', 'GymStatueText2');
    expect(prints.mock.calls.find(call => programOf(call[0]) === 'GymStatueText2')?.[1])
      .toMatchObject({ bindings: { gymCityName: 'SAFFRON CITY', gymLeaderName: 'SABRINA' } });
    host.playerParty.length = 0; await world('SaffronGym', 8, 15, [mon()]);
    host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).forEach(npc => { npc.data.sightRange = 0; });
    host.player.direction = 'right'; prints.mockClear();
    for (let frame = 0; frame < 40; frame++) tick(frame % 4 === 0 ? ['a'] : []);
    expect(printed(prints)).toEqual([]);
    expect([host.state, getActiveScript(), joyIgnore()]).toEqual(['overworld', null, 'none']);
  });

  it('allows Escape Rope on a pad and DIG from the Gym pad, and lands in Saffron City', async () => {
    const trace: Array<{ frame: number; call: string }> = [];
    let traceStartFrame = 0;
    const playSFX = audio.playSFX;
    vi.spyOn(audio, 'playSFX').mockImplementation(async name => {
      if (String(name).startsWith('teleport_')) trace.push({ frame: frameNow() - traceStartFrame + 1, call: `sfx:${String(name)}` });
      await playSFX(name);
    });
    await world('SaffronGym', 15, 5, [mon()]);
    live.lastBlackoutWarp = { destMap: 'SaffronCity', destWarpId: 6 };
    await startBagEscapeRope(); traceStartFrame = frameNow() + 1;
    for (let frame = 0; frame < 220 && host.state === 'escape_rope'; frame++) await service();
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['overworld', 'SaffronCity', 9, 30]);
    expect(trace.filter(row => row.call.startsWith('sfx:'))).toEqual([
      { frame: 5, call: 'sfx:teleport_exit1' }, { frame: 93, call: 'sfx:teleport_enter1' }, { frame: 101, call: 'sfx:teleport_enter2' },
    ]);
    expect(frameNow() - traceStartFrame + 1).toBe(174);
    expect(host.bag.getCount('ESCAPE_ROPE')).toBe(0);

    trace.length = 0; host.playerParty.length = 0;
    await world('SaffronGym', 14, 4, [mon()]); live.lastBlackoutWarp = { destMap: 'SaffronCity', destWarpId: 6 };
    host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }]; await startBagEscapeRope(); traceStartFrame = frameNow() + 1;
    for (let frame = 0; frame < 380 && host.state === 'escape_rope'; frame++) await service();
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['overworld', 'SaffronCity', 9, 30]);
    expect(trace.filter(row => row.call.startsWith('sfx:')).map(row => [row.frame, row.call])).toEqual([
      [45, 'sfx:teleport_exit2'], [99, 'sfx:teleport_exit2'], [137, 'sfx:teleport_exit2'], [159, 'sfx:teleport_exit2'],
      [166, 'sfx:teleport_exit1'], [264, 'sfx:teleport_enter1'], [272, 'sfx:teleport_enter2'],
    ]);
    expect(frameNow() - traceStartFrame + 1).toBe(345);

    trace.length = 0; host.playerParty.length = 0;
    await world('SaffronGym', 15, 5, [mon()]); live.lastBlackoutWarp = { destMap: 'SaffronCity', destWarpId: 6 };
    const previousCount = host.bag.getCount('ESCAPE_ROPE'); await startDig();
    for (let frame = 0; frame < 220 && host.state === 'escape_rope'; frame++) await service();
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.bag.getCount('ESCAPE_ROPE')])
      .toEqual(['overworld', 'SaffronCity', 9, 30, previousCount]);
  });
});
