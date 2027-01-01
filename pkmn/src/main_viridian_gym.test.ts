import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Direction, GameButton } from './core';
import { BattleAudio } from './battle/battle_audio';
import { D } from './battle/battle_end_state';
import { A, PARTYMON_STRUCT_LENGTH } from './battle/battle_state';
import { getTrainerClass } from './battle';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import * as audio from './audio';
import { SFX_IDS } from './audio/sound_ids';
import { clearFlag, getMapScript, hasFlag, setFlag } from './events';
import { BAG_ITEM_CAPACITY, getAllItemIds } from './items';
import { joyIgnore } from './input/joy_ignore';
import { getMapMusic } from './main';
import { canUseEscapeRope } from './overworld/escape_rope';
import { getMapPalette } from './renderer/palettes';
import { getLoadedRawImageData, getPaletteColors, getActivePalette } from './renderer';
import { getActiveScript, getScriptGbFade, initScript, updateScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { TRAINER_MAPS, TRAINER_SCRIPT } from './overworld/map_trainers';
import { initializeToggleableObjectFlags, isObjectHidden, isToggledOff, TOGGLE } from './overworld/toggleable_objects';
import { tileBytesFromGrayscale } from './overworld/tile_animation';
import { frameNow, gameLoopFrame, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem } from './list_state';
import { step } from './test/route7_route8_test_helpers';
import type { MapData } from './core/types';

const storage = vi.hoisted(() => {
  const values = new Map<string, string>();
  const value = { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, item: string) => { values.set(key, item); }, removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear() };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: value });
  return value;
});

type LiveHost = typeof host & { lastBlackoutWarp: { destMap: string; destWarpId: number }; defeatedTrainers: Set<string> };
const live = host as LiveHost;
const map = JSON.parse(readFileSync('data/maps/ViridianGym.json', 'utf8')) as MapData;
const spinnerData = JSON.parse(readFileSync('data/spinner_arrows.json', 'utf8')) as {
  maps: Record<string, { arrows: { x: number; y: number; movementPointer: number }[];
    movementLists: Record<string, number[]> }>;
  gym: { destinationTile: number; animatedTile: number | null }[];
};
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const programOf = (source: unknown): string | undefined => source && typeof source === 'object'
  && 'program' in source && typeof source.program === 'string' ? source.program : undefined;
const shown = (spy: { mock: { calls: unknown[][] } }): string[] => spy.mock.calls.flatMap(([source]) => {
  const program = programOf(source); return program ? [program] : [];
});
function trackTextWaits() {
  const current = new WeakMap<TextBox, string>();
  const counts = new Map<string, number>();
  const printed: string[] = [];
  const record = (box: TextBox, source: unknown): void => {
    const program = programOf(source);
    if (program) { current.set(box, program); printed.push(program); }
  };
  const original = TextBox.prototype.print;
  const print = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox,
    ...args: Parameters<TextBox['print']>) {
    record(this, args[0]);
    return original.apply(this, args);
  });
  const originalStandalone = TextBox.prototype.printStandalone;
  const standalone = vi.spyOn(TextBox.prototype, 'printStandalone').mockImplementation(function (this: TextBox,
    ...args: Parameters<TextBox['printStandalone']>) {
    record(this, args[0]);
    return originalStandalone.apply(this, args);
  });
  return {
    print, standalone, counts, printed,
    wait(box: TextBox): void {
      const program = current.get(box);
      if (program) counts.set(program, (counts.get(program) ?? 0) + 1);
    },
    count(program: string): number { return counts.get(program) ?? 0; },
    clear(): void { counts.clear(); printed.length = 0; },
  };
}
const pulseA = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const DELTA: Record<Direction, readonly [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const SPINS = [
  { start: [19, 11], dir: 'up', length: 9, end: [19, 2] }, { start: [19, 1], dir: 'left', length: 8, end: [11, 1] },
  { start: [18, 2], dir: 'down', length: 9, end: [18, 11] }, { start: [11, 2], dir: 'right', length: 6, end: [17, 2] },
  { start: [16, 10], dir: 'down', length: 2, end: [16, 12] }, { start: [4, 6], dir: 'down', length: 7, end: [4, 13] },
  { start: [5, 13], dir: 'right', length: 8, end: [13, 13] }, { start: [4, 14], dir: 'right', length: 9, end: [13, 14] },
  { start: [0, 15], dir: 'up', length: 8, end: [0, 7] }, { start: [1, 15], dir: 'up', length: 6, end: [1, 9] },
  { start: [13, 16], dir: 'left', length: 6, end: [7, 16] }, { start: [13, 17], dir: 'left', length: 12, end: [1, 17] },
] as const;

const TRAINERS = [
  { id: 'cooltrainer_m1', cls: 'COOLTRAINER_M', party: 8, x: 12, y: 7, direction: 'down', sight: 4,
    before: 'ViridianGymCooltrainerM1BattleText', after: 'ViridianGymCooltrainerM1AfterBattleText', presses: [2, 2] },
  { id: 'hiker1', cls: 'BLACKBELT', party: 5, x: 11, y: 11, direction: 'up', sight: 4,
    before: 'ViridianGymHiker1BattleText', after: 'ViridianGymHiker1AfterBattleText', presses: [2, 1] },
  { id: 'rocker1', cls: 'TAMER', party: 2, x: 10, y: 7, direction: 'down', sight: 4,
    before: 'ViridianGymRocker1BattleText', after: 'ViridianGymRocker1AfterBattleText', presses: [2, 2] },
  { id: 'hiker2', cls: 'BLACKBELT', party: 6, x: 3, y: 7, direction: 'left', sight: 2,
    before: 'ViridianGymHiker2BattleText', after: 'ViridianGymHiker2AfterBattleText', presses: [2, 2] },
  { id: 'cooltrainer_m2', cls: 'COOLTRAINER_M', party: 9, x: 13, y: 5, direction: 'right', sight: 3,
    before: 'ViridianGymCooltrainerM2BattleText', after: 'ViridianGymCooltrainerM2AfterBattleText', presses: [1, 1] },
  { id: 'hiker3', cls: 'BLACKBELT', party: 7, x: 10, y: 1, direction: 'down', sight: 4,
    before: 'ViridianGymHiker3BattleText', after: 'ViridianGymHiker3AfterBattleText', presses: [2, 2] },
  { id: 'rocker2', cls: 'TAMER', party: 3, x: 2, y: 16, direction: 'right', sight: 3,
    before: 'ViridianGymRocker2BattleText', after: 'ViridianGymRocker2AfterBattleText', presses: [2, 1] },
  { id: 'cooltrainer_m3', cls: 'COOLTRAINER_M', party: 0, x: 6, y: 5, direction: 'down', sight: 4,
    before: 'ViridianGymCooltrainerM3BattleText', after: 'ViridianGymCooltrainerM3AfterBattleText', presses: [3, 3] },
] as const;

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  vi.stubGlobal('localStorage', storage); storage.clear(); resetMainBattleRig(); initializeToggleableObjectFlags();
  live.defeatedTrainers.clear();
  for (const flag of ['BEAT_VIRIDIAN_GYM_GIOVANNI', 'GOT_TM27', 'BADGE_8', '2ND_ROUTE22_RIVAL_BATTLE',
    'ROUTE22_RIVAL_WANTS_BATTLE', 'VIRIDIAN_GYM_OPEN']) clearFlag(flag);
});
afterEach(() => { clearScript(); host.reset(); live.defeatedTrainers.clear(); vi.restoreAllMocks(); });

/** A lost battle, or a test that failed, leaves its script behind for the next test. */
function clearScript(): void {
  initScript([]);
  updateScript({ textBox: host.textBox } as unknown as Parameters<typeof updateScript>[0], false);
}

function restoreTrainerCache(sight = true): void {
  const source = new Map(map.npcs.filter(npc => npc.trainerClass).map(npc => [npc.id, npc.sightRange ?? 0]));
  live.defeatedTrainers.clear();
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) {
    npc.data.defeated = false;
    npc.data.sightRange = sight ? source.get(npc.data.id) ?? 0 : 0;
  }
}

function winner() {
  const fighter = mon(25, 100);
  fighter.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }];
  return fighter;
}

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

/** One press for one wait: A is held for two ticks until the wait ends, so a missed or a late tick can't count twice. */
async function answerWait(box: TextBox = host.textBox, advance: (pressed?: GameButton[]) => void = tick): Promise<void> {
  for (let frame = 0; frame < 60 && box.isWaitingForInput; frame++) {
    advance(frame % 8 === 4 || frame % 8 === 5 ? ['a'] : []); await Promise.resolve();
  }
  expect(box.isWaitingForInput, 'the wait ends').toBe(false);
}

async function settleText(limit = 9000, onWait?: (box: TextBox) => void): Promise<number> {
  let presses = 0;
  for (let frame = 0; frame < limit && (host.textBox.active || getActiveScript()); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      presses++; onWait?.(host.textBox); await answerWait();
    } else tick();
    await Promise.resolve();
  }
  return presses;
}

/** Plays the running battle to its end. Returns how many times the trainer's win text waited for a button. */
async function finishBattle(onMainWait?: (box: TextBox) => void): Promise<number> {
  let endTextWaits = 0; let waited = false;
  for (let frame = 0; frame < 18000 && host.state === 'battle'; frame++) {
    const session = host.session; const box = session?.video.textBox;
    const waits = !!box?.active && box.isWaitingForInput
      && session!.textLog[session!.textLog.length - 1]?.label === 'TrainerEndBattleText';
    if (waits && !waited) endTextWaits++;
    waited = waits;
    tick(battlePulse()); await Promise.resolve();
  }
  for (let frame = 0; frame < 9000 && (host.state !== 'overworld' || host.textBox.active || getActiveScript()
    || getMapScript('ViridianGym') !== TRAINER_SCRIPT.DEFAULT || host.ow.seenByTrainer); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      onMainWait?.(host.textBox); await answerWait();
    } else tick(pulseA());
    await Promise.resolve();
  }
  expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()],
    `${at().join(',')} mapScript=${getMapScript('ViridianGym')} seen=${host.ow.seenByTrainer} `
      + JSON.stringify(host.session?.textLog.slice(-8))).toEqual(['overworld', false, null, 'none']);
  return endTextWaits;
}

/** Loses the running battle and lets the blackout finish. A lost scripted battle leaves its script parked on startBattle. */
async function loseBattle(): Promise<void> {
  for (let frame = 0; frame < 40000 && host.state === 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
  const parked = () => { const script = getActiveScript(); return !script || script.commands[script.index]?.type === 'startBattle'; };
  let quiet = 0;
  for (let frame = 0; frame < 6000 && quiet < 40; frame++) {
    tick(host.textBox.isWaitingForInput ? pulseA() : []);
    await new Promise(resolve => setTimeout(resolve, 0)); // the blackout waits for the music
    quiet = host.state === 'overworld' && parked() && !host.textBox.active ? quiet + 1 : 0;
  }
  expect(quiet, `the blackout ends: ${at().join(',')} ${host.state}`).toBeGreaterThanOrEqual(40);
}

async function pressAUntil(predicate: () => boolean, limit = 6000): Promise<void> {
  for (let attempt = 0; attempt < 64 && !predicate(); attempt++) {
    tick(); await Promise.resolve(); tick(['a']); await Promise.resolve();
    if (host.textBox.active || getActiveScript()) break;
    tick();
  }
  for (let frame = 0; frame < limit && !predicate(); frame++) {
    while (frameNow() % 4 !== 0) tick();
    tick(['a']); await Promise.resolve();
    if (!predicate()) { tick(['a']); await Promise.resolve(); }
    if (!predicate()) tick();
  }
  expect(predicate(), `A did not reach target at ${at().join(',')}, state=${host.state}`).toBe(true);
}

async function talkUntilBattle(x: number, y: number, direction: Direction, onWait?: (box: TextBox) => void): Promise<number> {
  placePlayer(x, y, direction);
  tick(); tick(['a']); tick(['a']); tick();
  let presses = 0;
  for (let frame = 0; frame < 9000 && host.state !== 'battle'; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      presses++; onWait?.(host.textBox); await answerWait();
    } else tick();
    await Promise.resolve();
  }
  expect(host.state).toBe('battle');
  return presses;
}

function placePlayer(x: number, y: number, direction: Direction): void {
  host.player.setTilePosition(x * 2, y * 2);
  host.player.direction = direction;
  host.ow.justWarped = false;
}

let lastWalkDiagnostics = '';

function adjacentFor(x: number, y: number): { x: number; y: number; direction: Direction } {
  const spinnerStarts = new Set(SPINS.map(spin => `${spin.start[0]},${spin.start[1]}`));
  for (const direction of ['up', 'down', 'left', 'right'] as const) {
    const [dx, dy] = DELTA[direction];
    const px = x - dx, py = y - dy;
    if (spinnerStarts.has(`${px},${py}`)) continue;
    if (!host.gameMap.isWalkable(px * 2, py * 2) || host.gameMap.getWarpAt(px * 2, py * 2)) continue;
    if (host.overworldDeps().npcs.some(npc => !npc.hidden && npc.mapStepX === px && npc.mapStepY === py)) continue;
    return { x: px, y: py, direction };
  }
  throw new Error(`no interaction square for ${x},${y}`);
}

/** One step. If a trainer spots the player first, the fight is played and the same step is taken again. */
async function walkOne(direction: Direction): Promise<boolean> {
  let fought = false;
  const before = [host.player.mapStepX, host.player.mapStepY].join(',');
  const startFrames = host.player.stepsCompleted;
  const attempted: string[] = [];
  tick(); await Promise.resolve();
  for (let frame = 0; frame < 120 && [host.player.mapStepX, host.player.mapStepY].join(',') === before
    && host.state !== 'battle'; frame++) {
    tick([direction]); await Promise.resolve();
    if (host.player.justStartedStep || host.player.justCollided || host.player.justFinishedStep)
      attempted.push(`${frame}:${host.player.justStartedStep ? 'start' : ''}${host.player.justCollided ? 'collision' : ''}${host.player.justFinishedStep ? 'finish' : ''}`);
  }
  lastWalkDiagnostics = `steps=${startFrames}->${host.player.stepsCompleted} attempted=${attempted.join(',')}`;
  if (await settleRoute()) fought = true;
  if (!host.player.isSpinning && host.gameMap.getSpinnerMovementAt(host.player.mapStepX, host.player.mapStepY)) {
    for (let frame = 0; frame < 20 && !host.player.isSpinning; frame++) { tick(); await Promise.resolve(); }
  }
  for (let frame = 0; frame < 1400 && (host.player.isSpinning || host.player.isSpinnerCompletionPass
    || host.player.isMoving || getMapScript('ViridianGym') === 4); frame++) {
    tick(); await Promise.resolve();
  }
  if (await settleRoute()) fought = true;
  expect(host.state, `${at().join(',')} after ${direction}`).toBe('overworld');
  if (fought && [host.player.mapStepX, host.player.mapStepY].join(',') === before) return walkOne(direction);
  return [host.player.mapStepX, host.player.mapStepY].join(',') !== before;
}

/** Plays whatever has begun (the "!", the trainer's walk, his text, the battle) to its end. True if there was a battle. */
async function settleRoute(limit = 12000): Promise<boolean> {
  let fought = false;
  for (let frame = 0; frame < limit; frame++) {
    if (host.state === 'battle') { await finishBattle(); fought = true; continue; }
    if (host.state === 'emotion_bubble') { tick(); await Promise.resolve(); continue; }
    if (host.state === 'transition') { tick(pulseA()); await Promise.resolve(); continue; }
    if (host.state === 'textbox' || host.textBox.active || getActiveScript() || host.ow.seenByTrainer
      || host.pikachuFollower.movementActive) {
      tick(host.textBox.isWaitingForInput ? pulseA() : []); await Promise.resolve(); continue;
    }
    return fought;
  }
  throw new Error(`text/trainer route did not settle at ${at().join(',')}: state=${host.state}`);
}

async function walkTokens(route: string): Promise<void> {
  for (const match of route.matchAll(/(~?)([UDLR])(\d+)/g)) {
    if (match[1] === '~') continue; // The preceding square's spinner already performed this ROM movement list.
    const direction = ({ U: 'up', D: 'down', L: 'left', R: 'right' } as const)[match[2] as 'U' | 'D' | 'L' | 'R'];
    for (let count = 0; count < Number(match[3]); count++) {
      const before = at(); const moved = await walkOne(direction);
      const nearby = host.overworldDeps().npcs.filter(npc => !npc.hidden
        && Math.abs(npc.mapStepX - host.player.mapStepX) <= 2 && Math.abs(npc.mapStepY - host.player.mapStepY) <= 2)
        .map(npc => `${npc.data.id}@${npc.mapStepX},${npc.mapStepY}/${npc.data.defeated ? 'defeated' : 'live'}`);
      const nextX = host.player.tileX + DELTA[direction][0] * 2;
      const nextY = host.player.tileY + DELTA[direction][1] * 2;
      const atTile = host.gameMap.getTileAt(host.player.tileX, host.player.tileY + 1);
      const aheadTile = host.gameMap.getTileAt(nextX, nextY + 1);
      const targetNpcs = host.overworldDeps().npcs.filter(npc => !npc.hidden
        && npc.mapStepX === host.player.mapStepX + DELTA[direction][0]
        && npc.mapStepY === host.player.mapStepY + DELTA[direction][1])
        .map(npc => npc.data.id);
      const details = `map=${host.gameMap.mapData?.name} ${before.join(',')} -> ${at().join(',')} state=${host.state} joy=${joyIgnore()} `
        + `nextTile=${nextX},${nextY} walkable=${host.gameMap.isWalkable(nextX, nextY)} tiles=${atTile.toString(16)}>${aheadTile.toString(16)} `
        + `direction=${host.player.direction} moving=${host.player.isMoving} collided=${host.player.justCollided} `
        + `spriteCollisions=${host.player.spriteCollisions} ${lastWalkDiagnostics} `
        + `seen=${host.ow.seenByTrainer} targetNpcs=${targetNpcs.join(',')} nearby=[${nearby.join(';')}]`;
      expect(moved, `${details} cannot take ${direction}`).toBe(true);
    }
  }
}

function tilePixels(bytes: Uint8Array): Uint8ClampedArray {
  const palette = getPaletteColors(getActivePalette());
  const pixels = new Uint8ClampedArray(8 * 8 * 4);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const bit = 7 - x;
    const shade = ((bytes[y * 2 + 1]! >>> bit) & 1) * 2 + ((bytes[y * 2]! >>> bit) & 1);
    const [r, g, b] = palette[shade]!; pixels.set([r, g, b, 255], (y * 8 + x) * 4);
  }
  return pixels;
}

function renderedTile(tileId: number): Uint8ClampedArray {
  const canvas = host.gameMap.tileset!; const perRow = canvas.width / 8;
  return canvas.getContext('2d')!.getImageData((tileId % perRow) * 8, Math.floor(tileId / perRow) * 8, 8, 8).data;
}

describe('Viridian Gym through main', () => {
  it('runs all 12 spinner routes with Gym tile transfers, script 4, exact landings and 48n-4 ticks', async () => {
    expect(getMapPalette('ViridianGym')).toBe('VIRIDIAN');
    expect(getMapMusic('ViridianGym')).not.toBe('meeteviltrainer');
    const { banks } = audio.getBattleAudioEngines();
    const sounds: number[] = [];
    const playSound = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      if (id === SFX_IDS.arrow_tiles) sounds.push(id);
      return playSound(id);
    });
    let firstArrowFrames: number[] = [];
    let firstSpinFrame = -1;
    const spinnerArrowTick = host.player.spinnerArrowTick.bind(host.player);
    vi.spyOn(host.player, 'spinnerArrowTick').mockImplementation((gameMap, movementPass) => {
      firstSpinFrame = firstSpinFrame < 0 ? frameNow() : firstSpinFrame;
      firstArrowFrames.push(frameNow()); spinnerArrowTick(gameMap, movementPass);
    });
    for (const row of SPINS) {
      sounds.length = 0;
      const [sx, sy] = row.start; const [ex, ey] = row.end;
      await world('ViridianGym', 2, 2, [mon()]); restoreTrainerCache(false);
      const side = adjacentFor(sx, sy); placePlayer(side.x, side.y, side.direction);
      host.pikachuFollower.spawnAtState(host.player.x, host.player.y, side.direction, 0);
      host.pikachuFollower.refreshFollow({ x: side.x, y: side.y });
      const startStep = host.player.stepsCompleted;
      firstArrowFrames = []; firstSpinFrame = -1; const stepCompletionFrames: number[] = [];
      let observedSteps = host.player.stepsCompleted;
      const observeSteps = () => {
        while (host.player.stepsCompleted > observedSteps) { stepCompletionFrames.push(frameNow()); observedSteps++; }
      };
      for (let frame = 0; frame < 100 && !host.player.isSpinning; frame++) {
        tick([side.direction]); observeSteps(); await Promise.resolve();
      }
      expect(host.player.isSpinning, `${sx},${sy} starts its spinner`).toBe(true);
      expect([getMapScript('ViridianGym'), joyIgnore()]).toEqual([4, 'all']); // PAD_BUTTONS | PAD_CTRL_PAD
      // Keep the keys down on every frame until the spinner script has completed.
      for (let frame = 0; frame < 1200 && (host.player.isSpinning || host.player.isSpinnerCompletionPass
        || getMapScript('ViridianGym') === 4); frame++) {
        tick(['a', 'b', 'start', 'left']); observeSteps(); await Promise.resolve();
      }
      tick(); tick();
      expect(host.state, `${sx},${sy} opens no menu`).toBe('overworld');
      expect([host.player.mapStepX, host.player.mapStepY, host.player.stepsCompleted - startStep]).toEqual([ex, ey, row.length + 1]);
      const measured = stepCompletionFrames[stepCompletionFrames.length - 1]! - stepCompletionFrames[0]!;
      expect(measured, `${sx},${sy} arrows=${JSON.stringify(firstArrowFrames)} steps=${JSON.stringify(stepCompletionFrames)}`)
        .toBe(48 * row.length - 4);
      expect(stepCompletionFrames).toHaveLength(row.length + 1);
      expect(firstArrowFrames.length).toBeGreaterThan(0);
      expect([getMapScript('ViridianGym'), host.player.isSpinning, host.player.isSpinnerCompletionPass,
        getActiveScript(), joyIgnore()]).toEqual([0, false, false, null, 'none']);
      expect(sounds).toEqual([SFX_IDS.arrow_tiles]);
      expect(isObjectHidden('ViridianGym', 9)).toBe(false); // trainer 9 remains a live object.
      const follower = ({ up: [ex, ey + 1], down: [ex, ey - 1], left: [ex + 1, ey], right: [ex - 1, ey] } as const)[row.dir];
      expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([...follower]);
      const arrowStarts = new Set(SPINS.map(spin => `${spin.start[0]},${spin.start[1]}`));
      const next = (['up', 'down', 'left', 'right'] as const).find(direction => {
        const x = ex + DELTA[direction][0], y = ey + DELTA[direction][1];
        return !arrowStarts.has(`${x},${y}`) && host.gameMap.isWalkable(x * 2, y * 2) && !host.gameMap.getWarpAt(x * 2, y * 2);
      });
      expect(next, `${ex},${ey} has a free step`).toBeDefined();
      if (next) { await step(next); expect(host.player.isMoving).toBe(false); }
    }
  });

  it('copies the animated and Gym tile sets into the four arrow IDs through gameLoopFrame', async () => {
    await world('ViridianGym', 18, 11, [mon()]); restoreTrainerCache(false);
    const animated = getLoadedRawImageData('/gfx/overworld/spinners.png');
    const gym = getLoadedRawImageData('/gfx/tilesets/gym.png');
    const comparisons: string[] = [];
    const original = host.player.spinnerArrowTick.bind(host.player);
    vi.spyOn(host.player, 'spinnerArrowTick').mockImplementation((gameMap, movementPass) => {
      original(gameMap, movementPass);
      const isAnimated = host.player.spinnerIndex % 2 === 1;
      for (let i = 0; i < 4; i++) {
        const transfer = spinnerData.gym[i]!;
        const source = isAnimated ? animated : gym;
        const sourceTile = isAnimated ? transfer.animatedTile! : transfer.destinationTile;
        expect([...renderedTile(transfer.destinationTile)]).toEqual([...tilePixels(tileBytesFromGrayscale(source, sourceTile))]);
        comparisons.push(`${isAnimated ? 'spinner' : 'gym'}:${transfer.destinationTile.toString(16)}`);
      }
    });
    for (let frame = 0; frame < 100 && !host.player.isSpinning; frame++) { gameLoopFrame(['right']); await Promise.resolve(); }
    expect(host.player.isSpinning).toBe(true);
    for (let frame = 0; frame < 1000 && (host.player.isSpinning || host.player.isSpinnerCompletionPass
      || getMapScript('ViridianGym') === 4); frame++) { gameLoopFrame(); await Promise.resolve(); }
    expect(comparisons).toContain('spinner:3c'); expect(comparisons).toContain('gym:3c');
    for (const transfer of spinnerData.gym.slice(0, 4))
      expect([...renderedTile(transfer.destinationTile)]).toEqual([...tilePixels(tileBytesFromGrayscale(gym, transfer.destinationTile))]);
    expect([getMapScript('ViridianGym'), getActiveScript(), joyIgnore()]).toEqual([0, null, 'none']);
  });

  it('takes the exact City approach, wins trainer 7 and 6 on sight, and checks the blocked opening route', async () => {
    await world('ViridianCity', 32, 8, [winner()]); host.player.direction = 'up'; restoreTrainerCache();
    for (let badge = 1; badge <= 7; badge++) setFlag(`BADGE_${badge}`);
    expect([host.player.tileX, host.player.tileY, host.gameMap.getWarpAt(host.player.tileX, host.player.tileY)]).toEqual([64, 16, null]);
    expect(host.gameMap.getWarpAt(64, 14)).toMatchObject({ destMap: 'ViridianGym', destWarpId: 0 });
    expect(host.gameMap.isInstantWarpTile(64, 14)).toBe(true);
    expect(host.gameMap.isWalkable(64, 14)).toBe(true);
    await step('up');
    expect(at(), `door step tile=${host.player.tileX},${host.player.tileY} moving=${host.player.isMoving} `
      + `collided=${host.player.justCollided} passable=${host.gameMap.isWalkable(64, 14)} `
      + `map=${host.gameMap.mapData?.name} state=${host.state}`).toEqual(['ViridianGym', 16, 17]);
    restoreTrainerCache();
    await walkTokens('U1 R1 U4 R1 U1 R1 ~U9 U1 ~L8');
    expect(at()).toEqual(['ViridianGym', 11, 1]);
    const hiker3 = host.overworldDeps().npcs.find(npc => npc.data.id === 'hiker3')!;
    expect(hiker3.data.defeated).toBe(false);
    placePlayer(11, 1, 'left'); await pressAUntil(() => host.state === 'battle'); await finishBattle();
    expect(hiker3.data.defeated).toBe(true);
    await walkTokens('D1 ~R6 R1 ~D9 D1 L4 U3 L1 U2 R2 U2 U1 L2 D1 L3 U3 L3 D2 L3 U3 L1');
    expect(at()).toEqual(['ViridianGym', 3, 1]);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'cooltrainer_m2')?.data.defeated).toBe(true);

    await world('ViridianGym', 10, 6, [winner()]); restoreTrainerCache();
    await walkTokens('U1');
    for (let frame = 0; frame < 20; frame++) { tick(); await Promise.resolve(); }
    expect([host.ow.seenByTrainer, hiker3.data.defeated]).toEqual([false, false]); // four squares away: not seen
    await walkTokens('U1');
    for (let frame = 0; frame < 20 && host.state === 'overworld' && !host.ow.seenByTrainer; frame++) { tick(); await Promise.resolve(); }
    expect(await settleRoute()).toBe(true);
    expect(at()).toEqual(['ViridianGym', 10, 4]);
    const stopped = host.overworldDeps().npcs.find(npc => npc.data.id === 'hiker3')!;
    expect([stopped.mapStepX, stopped.mapStepY]).toEqual([10, 3]);
    expect(hiker3.data.defeated).toBe(true);
    const beforeBlock = [host.player.mapStepX, host.player.mapStepY];
    expect(await walkOne('up'), `${at().join(',')} remains blocked going up`).toBe(false);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual(beforeBlock);
    await walkTokens('D1 R2 U1 R3 D1 D2 L2 D4 R1 D1 R4 U1 R1 ~U9 U1 ~L8 L1 D1 L3 D2 L3 U3 L1');
    expect(at()).toEqual(['ViridianGym', 3, 1]);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'cooltrainer_m2')?.data.defeated).toBe(true);
  });

  it('runs trainer objects 2-9 with their sight, class, party and before/after text on main', async () => {
    expect(TRAINER_MAPS.has('ViridianGym')).toBe(true);
    const show = vi.spyOn(host.textBox, 'show');
    const print = vi.spyOn(TextBox.prototype, 'print');
    const songs = vi.spyOn(audio, 'playMusic');
    for (const row of TRAINERS) {
      host.playerParty.length = 0; // world() adds to the party
      await world('ViridianGym', row.x, row.y + 1, [winner()]); restoreTrainerCache(false);
      const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === row.id)!;
      const source = map.npcs.find(candidate => candidate.id === row.id)!;
      expect([npc.data.trainerClass, npc.data.trainerParty, source.sightRange, npc.data.direction])
        .toEqual([row.cls, row.party, row.sight, row.direction]);
      const player = adjacentFor(row.x, row.y); placePlayer(player.x, player.y, player.direction);
      show.mockClear(); print.mockClear(); songs.mockClear();
      const beforePresses = await talkUntilBattle(player.x, player.y, player.direction);
      expect(beforePresses, `${row.id} before text button count`).toBe(row.presses[0]);
      expect(songs.mock.calls.map(([track]) => track)).toContain('meetmaletrainer');
      expect(show.mock.calls.map(([text]) => text)).toContain(source.dialogue);
      const cls = getTrainerClass(row.cls)!;
      expect([host.session!.state.wCurOpponent, host.session!.state.mem[W_TRAINER_NO], host.session!.state.mem[D.wGymLeaderNo]])
        .toEqual([cls.id + 200, row.party + 1, 0]);
      expect(await finishBattle(), `${row.id} win text button count`).toBe(1);
      expect(npc.data.defeated).toBe(true);
      placePlayer(player.x, player.y, player.direction); show.mockClear(); print.mockClear();
      await pressAUntil(() => host.textBox.active);
      const afterPresses = await settleText();
      expect(show.mock.calls.map(([text]) => text)).toContain(npc.data.afterBattleText);
      expect(afterPresses, `${row.id} after text button count`).toBe(row.presses[1]);
      expect([getActiveScript(), joyIgnore(), host.state]).toEqual([null, 'none', 'overworld']);
      await step('right'); expect(host.player.isMoving).toBe(false);
    }
  });

  it('wins Giovanni with leader 8, awards the badge and TM27, retries a full bag, then hides him on farewell', async () => {
    const waits = trackTextWaits();
    const meetingTracks: string[] = [];
    const play = audio.playMusic;
    vi.spyOn(audio, 'playMusic').mockImplementation(async track => { meetingTracks.push(track); await play(track); });
    await world('ViridianGym', 2, 2, [winner()]); restoreTrainerCache(false);
    host.bag.items = getAllItemIds().filter(id => id !== 'TM27').slice(0, BAG_ITEM_CAPACITY).map(id => ({ id, count: 1 }));
    expect(host.bag.items).toHaveLength(BAG_ITEM_CAPACITY);
    const preBattlePresses = await talkUntilBattle(2, 2, 'up', waits.wait);
    expect(preBattlePresses).toBe(10);
    expect(waits.count('ViridianGymGiovanniText.PreBattleText')).toBe(10);
    expect(waits.printed).toContain('ViridianGymGiovanniText.PreBattleText');
    expect(meetingTracks).toContain('meeteviltrainer');
    const session = host.session!; const cls = getTrainerClass('GIOVANNI')!;
    expect([session.state.wCurOpponent, session.state.mem[W_TRAINER_NO], session.state.mem[D.wGymLeaderNo]])
      .toEqual([cls.id + 200, 3, 8]);
    // data/trainers/special_moves.asm, GIOVANNI 3: [party member, move slot, move]
    const moves = JSON.parse(readFileSync('data/moves.json', 'utf8')) as Record<string, { id: number }>;
    const special = [[1, 3, 'FISSURE'], [2, 2, 'DOUBLE_TEAM'], [3, 1, 'EARTHQUAKE'], [3, 3, 'THUNDER'], [4, 1, 'EARTHQUAKE'],
      [4, 2, 'LEER'], [4, 3, 'THUNDER'], [5, 1, 'ROCK_SLIDE'], [5, 4, 'EARTHQUAKE']] as const;
    expect(special.map(([member, slot]) => session.state.mem[A.wEnemyMons + (member - 1) * PARTYMON_STRUCT_LENGTH + 8 + slot - 1]))
      .toEqual(special.map(([, , move]) => moves[move]!.id));
    const badgeWaitFrames: number[] = []; const battlePressFrames: number[] = [];
    const badgeSoundFrames: number[] = []; let lastWait = false; let moneyShownFrame: number | undefined;
    const originalBattlePlay = BattleAudio.prototype.play;
    vi.spyOn(BattleAudio.prototype, 'play').mockImplementation(function (this: BattleAudio, sound) {
      if (sound.id === 0x86) badgeSoundFrames.push(frameNow());
      return originalBattlePlay.call(this, sound);
    });
    for (let frame = 0; frame < 18000 && host.state === 'battle'; frame++) {
      const box = session.video.textBox;
      const last = session.textLog[session.textLog.length - 1];
      const waiting = box.active && box.isWaitingForInput;
      if (waiting && !lastWait) {
        if (last?.label === 'TrainerEndBattleText') badgeWaitFrames.push(frameNow());
      }
      lastWait = waiting;
      if (moneyShownFrame === undefined && session.textLog.some(row => row.label === 'MoneyForWinningText'))
        moneyShownFrame = frameNow();
      const input = badgeSoundFrames.length > 0 && moneyShownFrame === undefined ? [] : battlePulse();
      if (input.includes('a')) battlePressFrames.push(frameNow());
      tick(input); await Promise.resolve();
    }
    const battleLabels = session.textLog.map(row => row.label);
    expect(badgeWaitFrames, 'the Earth Badge text has four input waits').toHaveLength(4);
    expect(badgeSoundFrames, 'the cartridge sound_level_up plays once').toHaveLength(1);
    expect(battleLabels.indexOf('MoneyForWinningText')).toBeGreaterThan(battleLabels.indexOf('TrainerEndBattleText'));
    expect(session.textLog.find(row => row.label === 'TrainerEndBattleText')?.complete).toBe(true);
    expect(session.textLog.find(row => row.label === 'MoneyForWinningText')?.complete).toBe(true);
    expect(battlePressFrames.filter(frame => frame > badgeSoundFrames[0]! && frame < moneyShownFrame!)).toEqual([]);
    const rewardMasks = new Set<string>();
    await finishBattle(box => { waits.wait(box); rewardMasks.add(joyIgnore()); });
    expect([...rewardMasks], 'PAD_CTRL_PAD from the first text to the last').toEqual(['dpad']);
    expect(waits.printed).toContain('ViridianGymGiovanniTM27NoRoomText');
    expect([waits.count('ViridianGymGiovanniEarthBadgeInfoText'), waits.count('ViridianGymGiovanniTM27NoRoomText')])
      .toEqual([8, 1]);
    expect([hasFlag('BEAT_VIRIDIAN_GYM_GIOVANNI'), hasFlag('GOT_TM27'), hasFlag('BADGE_8'), host.bag.getCount('TM27')])
      .toEqual([true, false, true, 0]);
    expect(TRAINERS.map(row => host.overworldDeps().npcs.find(npc => npc.data.id === row.id)?.data.defeated))
      .toEqual(Array(8).fill(true));
    expect(isToggledOff(TOGGLE.ROUTE_22_RIVAL_2)).toBe(false);
    expect([hasFlag('2ND_ROUTE22_RIVAL_BATTLE'), hasFlag('ROUTE22_RIVAL_WANTS_BATTLE')]).toEqual([true, true]);
    expect([host.textBox.active, getActiveScript(), joyIgnore()]).toEqual([false, null, 'none']);
    await step('right'); expect(host.player.isMoving).toBe(false);

    waits.clear(); placePlayer(2, 2, 'up'); await pressAUntil(() => host.textBox.active);
    await settleText(9000, waits.wait);
    expect(waits.printed).toContain('ViridianGymGiovanniTM27NoRoomText');
    expect([waits.count('ViridianGymGiovanniEarthBadgeInfoText'), waits.count('ViridianGymGiovanniTM27NoRoomText')])
      .toEqual([8, 1]);
    expect([hasFlag('BEAT_VIRIDIAN_GYM_GIOVANNI'), hasFlag('GOT_TM27'), hasFlag('BADGE_8'), host.bag.getCount('TM27')])
      .toEqual([true, false, true, 0]);
    expect([host.textBox.active, getActiveScript(), joyIgnore()]).toEqual([false, null, 'none']);
    await step('right'); expect(host.player.isMoving).toBe(false);
    waits.clear(); host.bag.items.pop(); placePlayer(2, 2, 'up'); await pressAUntil(() => host.textBox.active);
    await settleText(9000, waits.wait);
    expect(waits.printed).toContain('ViridianGymGiovanniReceivedTM27Text');
    expect([waits.count('ViridianGymGiovanniEarthBadgeInfoText'), waits.count('ViridianGymGiovanniReceivedTM27Text')])
      .toEqual([8, 6]);
    expect([hasFlag('GOT_TM27'), host.bag.getCount('TM27')]).toEqual([true, 1]);
    expect([host.textBox.active, getActiveScript(), joyIgnore()]).toEqual([false, null, 'none']);
    await step('right'); expect(host.player.isMoving).toBe(false);

    const fades: Array<{ frame: number; direction: string; elapsed: number }> = [];
    waits.clear(); placePlayer(2, 2, 'up'); await pressAUntil(() => host.textBox.active);
    let preFadeCanvas: Uint8ClampedArray | undefined;
    for (let frame = 0; frame < 1000 && !getScriptGbFade(); frame++) {
      if (host.textBox.active && host.textBox.isWaitingForInput) {
        waits.wait(host.textBox);
        if (waits.count('ViridianGymGiovanniText.PostBattleAdviceText') === 8 && !preFadeCanvas) {
          gameLoopFrame(); preFadeCanvas = output.pixels.slice();
        }
        await answerWait(host.textBox, gameLoopFrame);
      } else { gameLoopFrame(); await Promise.resolve(); }
    }
    expect(waits.printed).toContain('ViridianGymGiovanniText.PostBattleAdviceText');
    expect(waits.count('ViridianGymGiovanniText.PostBattleAdviceText')).toBe(8);
    expect(preFadeCanvas).toBeDefined();
    expect(getScriptGbFade()?.direction).toBe('out');
    const start = frameNow(); let hideFrame: number | undefined; let boxGoneFrame: number | undefined;
    let midFadeCanvas: Uint8ClampedArray | undefined;
    for (let frame = 0; frame < 300 && (getScriptGbFade() || host.textBox.active || getActiveScript()); frame++) {
      const fade = getScriptGbFade();
      if (fade) fades.push({ frame: frameNow(), direction: fade.direction, elapsed: fade.elapsed });
      if (isObjectHidden('ViridianGym', 1)) hideFrame ??= frameNow();
      gameLoopFrame(); await Promise.resolve();
      if (!host.textBox.active) boxGoneFrame ??= frameNow();
      if (midFadeCanvas === undefined && fade?.direction === 'out' && fade.elapsed >= 16)
        midFadeCanvas = output.pixels.slice();
    }
    expect([fades.filter(row => row.direction === 'out').length, fades.filter(row => row.direction === 'in').length,
      hideFrame === undefined ? undefined : hideFrame - start, boxGoneFrame === undefined ? undefined : boxGoneFrame - start,
      isObjectHidden('ViridianGym', 1)]).toEqual([32, 32, 33, 86, true]);
    const changedPixels = (before: Uint8ClampedArray, after: Uint8ClampedArray, top: number, bottom: number): number => {
      let changed = 0;
      for (let y = top; y < bottom; y++) for (let x = 0; x < output.width; x++) {
        const index = (y * output.width + x) * 4;
        if (before[index] !== after[index] || before[index + 1] !== after[index + 1] || before[index + 2] !== after[index + 2]) changed++;
      }
      return changed;
    };
    expect(preFadeCanvas).toBeDefined(); expect(midFadeCanvas).toBeDefined();
    expect(changedPixels(preFadeCanvas!, midFadeCanvas!, 96, output.height)).toBeGreaterThan(0);
    expect(changedPixels(preFadeCanvas!, midFadeCanvas!, 0, 96)).toBeGreaterThan(0);
    expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
    expect(isToggledOff(TOGGLE.VIRIDIAN_GYM_GIOVANNI)).toBe(true);
    expect(host.gameMap.mapData?.name).toBe('ViridianGym');
    expect(host.pikachuFollower.visible).toBe(true);
    await step('up'); expect([host.player.mapStepX, host.player.mapStepY, host.player.isMoving]).toEqual([2, 1, false]);
    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
    for (let frame = 0; frame < 40; frame++) { tick(); await Promise.resolve(); }
    expect([at(), isObjectHidden('ViridianGym', 1), isToggledOff(TOGGLE.VIRIDIAN_GYM_GIOVANNI)])
      .toEqual([['ViridianGym', 2, 1], true, true]);
    // Out by the door and in again. A player who first came in with the seven other badges has this event; without it
    // the doors are locked again now, because the City wants exactly those seven (ViridianCityCheckGymOpenScript).
    setFlag('VIRIDIAN_GYM_OPEN');
    placePlayer(17, 16, 'down');
    for (let frame = 0; frame < 300 && at()[0] !== 'ViridianCity'; frame++) { tick(['down']); await Promise.resolve(); }
    expect(at()[0]).toBe('ViridianCity');
    for (let frame = 0; frame < 300 && (host.state !== 'overworld' || host.player.isMoving); frame++) { tick(); await Promise.resolve(); }
    expect([at(), isObjectHidden('ViridianCity', 1)]).toEqual([['ViridianCity', 32, 8], false]);
    for (let frame = 0; frame < 300 && at()[0] !== 'ViridianGym'; frame++) { tick(['up']); await Promise.resolve(); }
    for (let frame = 0; frame < 300 && (host.state !== 'overworld' || host.player.isMoving); frame++) { tick(); await Promise.resolve(); }
    expect([at()[0], isObjectHidden('ViridianGym', 1), isToggledOff(TOGGLE.VIRIDIAN_GYM_GIOVANNI)])
      .toEqual(['ViridianGym', true, true]);
  });

  it('returns a Giovanni loss without reward flags and refuses Escape Rope and DIG in the GYM tileset', async () => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    const weak = mon(19, 2); weak.currentHp = 1;
    live.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    await world('PalletTown', 5, 6, [weak]);
    host.playerParty.length = 0;
    await world('ViridianGym', 2, 2, [weak]); restoreTrainerCache(false);
    placePlayer(2, 2, 'up'); await pressAUntil(() => host.state === 'battle'); await loseBattle();
    expect([hasFlag('BEAT_VIRIDIAN_GYM_GIOVANNI'), hasFlag('GOT_TM27'), hasFlag('BADGE_8'),
      getMapScript('ViridianGym'), joyIgnore()]).toEqual([false, false, false, 0, 'none']);
    expect(at()[0]).toBe('PalletTown');

    host.playerParty.length = 0;
    await world('ViridianGym', 2, 2, [winner()]); restoreTrainerCache(false);
    const rematchPresses = await talkUntilBattle(2, 2, 'up');
    expect(rematchPresses).toBe(10);
    expect([host.session!.state.wCurOpponent, host.session!.state.mem[D.wGymLeaderNo]])
      .toEqual([getTrainerClass('GIOVANNI')!.id + 200, 8]);
    await finishBattle();
    expect([hasFlag('BEAT_VIRIDIAN_GYM_GIOVANNI'), hasFlag('BADGE_8'), hasFlag('GOT_TM27')]).toEqual([true, true, true]);

    for (const flag of ['BEAT_VIRIDIAN_GYM_GIOVANNI', 'GOT_TM27', 'BADGE_8']) clearFlag(flag);
    initializeToggleableObjectFlags();
    await world('ViridianGym', 4, 4, [winner()]);
    expect(canUseEscapeRope({ mapName: host.gameMap.mapData!.name, tileset: host.gameMap.mapData!.tileset })).toBe(false);
    // Exercise the live party-menu field-move guard on the real Gym scene.
    const digger = mon(); digger.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
    host.playerParty.length = 0; host.playerParty.push(digger);
    setBattleAndStartSavedMenuItem(1); host.openStartMenu();
    for (let frame = 0; frame < 23; frame++) tick(); tick(['a']);
    for (let frame = 0; frame < 24; frame++) tick(); tick(['a']);
    for (let frame = 0; frame < 5; frame++) tick(); tick(['a']);
    for (let frame = 0; frame < 1000 && Reflect.get(host.partyMenu, 'fieldResultText') !== 'ItemUseNotTimeText'; frame++) tick();
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('ItemUseNotTimeText');
    expect(at()[0]).toBe('ViridianGym');
    expect([getMapMusic('ViridianGym'), getMapPalette('ViridianGym')]).toEqual(['gym', 'VIRIDIAN']);

    const ropePrint = vi.spyOn(TextBox.prototype, 'printStandalone');
    host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
    setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2); host.openStartMenu();
    for (let frame = 0; frame < 23; frame++) tick(); tick(['a']);
    for (let frame = 0; frame < 16; frame++) tick(); tick(['a']);
    for (let frame = 0; frame < 3; frame++) tick(); tick(['a']);
    for (let frame = 0; frame < 1000 && !host.textBox.isWaitingForInput; frame++) tick();
    expect([host.textBox.isWaitingForInput, host.bag.getCount('ESCAPE_ROPE'), at()[0], shown(ropePrint)])
      .toEqual([true, 1, 'ViridianGym', expect.arrayContaining(['ItemUseNotTimeText'])]);
  });

  it('shows the guide and both statues before and after the badge, ignores a side talk, and gives the REVIVE', async () => {
    const waits = trackTextWaits();
    const interact = async (x: number, y: number, face: Direction, expected: string, presses: number,
      stepAway: Direction): Promise<void> => {
      waits.clear(); await world('ViridianGym', x, y, [mon()]); restoreTrainerCache(false);
      placePlayer(x, y, face); await pressAUntil(() => waits.printed.includes(expected));
      expect(waits.printed).toContain(expected);
      expect(await settleText(9000, waits.wait)).toBe(presses);
      expect([waits.count(expected), host.textBox.active, getActiveScript(), joyIgnore(), host.state])
        .toEqual([presses, false, null, 'none', 'overworld']);
      await step(stepAway); expect(host.player.isMoving).toBe(false);
    };

    await interact(16, 16, 'up', 'ViridianGymGuidePreBattleText', 8, 'right');
    await interact(15, 16, 'up', 'GymStatueText1', 3, 'left');
    await interact(18, 16, 'up', 'GymStatueText1', 3, 'left');

    waits.clear(); await world('ViridianGym', 14, 15, [mon()]); restoreTrainerCache(false);
    const sidePrints = waits.printed.length;
    placePlayer(14, 15, 'right'); tick(); tick(['a']); tick(['a']); tick();
    for (let frame = 0; frame < 40; frame++) tick();
    expect([waits.printed.length - sidePrints, host.textBox.active, getActiveScript(), joyIgnore(), host.state])
      .toEqual([0, false, null, 'none', 'overworld']);
    await step('left'); expect(host.player.isMoving).toBe(false);

    setFlag('BEAT_VIRIDIAN_GYM_GIOVANNI'); setFlag('BADGE_8');
    await interact(16, 16, 'up', 'ViridianGymGuidePostBattleText', 2, 'right');
    await interact(15, 16, 'up', 'GymStatueText2', 4, 'left');
    await interact(18, 16, 'up', 'GymStatueText2', 4, 'left');

    // (16,10), the square below the ball, is a spinner: it carries the player off before A can be read.
    const beside = adjacentFor(16, 9);
    expect(beside).toEqual({ x: 16, y: 8, direction: 'down' });
    waits.clear(); await world('ViridianGym', beside.x, beside.y, [mon()]); restoreTrainerCache(false);
    expect([host.bag.getCount('REVIVE'), isObjectHidden('ViridianGym', 11), isToggledOff(TOGGLE.VIRIDIAN_GYM_ITEM)])
      .toEqual([0, false, false]);
    const revive = host.overworldDeps().npcs.find(npc => npc.data.id === 'revive')!;
    placePlayer(beside.x, beside.y, beside.direction);
    expect([revive.mapStepX, revive.mapStepY, revive.hidden]).toEqual([16, 9, false]);
    await pressAUntil(() => host.bag.getCount('REVIVE') === 1);
    await settleText(9000, waits.wait);
    expect([waits.printed, host.bag.getCount('REVIVE'), isObjectHidden('ViridianGym', 11), isToggledOff(TOGGLE.VIRIDIAN_GYM_ITEM),
      host.textBox.active, getActiveScript(), joyIgnore()])
      .toEqual([expect.arrayContaining(['FoundItemText']), 1, true, true, false, null, 'none']);
    await step('right'); expect(host.player.isMoving).toBe(false);
  });
});
