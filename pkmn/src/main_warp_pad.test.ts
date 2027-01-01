import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, frameNow, world } from './test/main_battle_rig';
import type { Direction, GameButton, MapData } from './core';
import { GameMap } from './overworld/map';
import type { Blockset } from './core';
import { FADE_FROM_WHITE } from './overworld/gb_fade';
import { halfSecondInputFramesRemaining } from './input/half_second_ignore';
import { joyIgnore } from './input/joy_ignore';
import { getActiveScript } from './script/script_controller';
import { noBattles, setNoBattles } from './overworld/no_battles';
import { isNoNpcFacePlayer, setNoNpcFacePlayer } from './events';
import * as audio from './audio';
import * as input from './input';
import * as sprites from './overworld/sprites';
import * as renderer from './renderer';
import { getPaletteColors } from './renderer/palettes';
import { getTileAnimationState } from './overworld/tile_animation';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem, setCurrentMenuItem,
  setListScrollOffset, setSavedListScrollOffset } from './list_state';

type EscapeState = {
  phase: string;
  offsetY: number;
  direction: Direction;
  white: number;
  whiteFade: { direction: 'out' | 'in'; elapsed: number } | null;
  complete: boolean;
  landsOnWarpPad: boolean;
  standingDownPicture: boolean;
};
type TransitionCapture = {
  sprites: readonly { slot: number }[];
  slots: readonly { slot: number; occupied: boolean; visible: boolean }[];
};
const live = host as typeof host & {
  escapeRope: EscapeState | null;
  escapeRopePending: Promise<void> | null;
  escapeRopeTransitionCapture: { capture: TransitionCapture } | null;
  mapPaletteRegisters: { rBGP: number; rOBP0: number; rOBP1: number };
  mapPalOffset: number;
  pendingWarpMusic: string | null;
  renderEscapeRopeScene(): void;
  gameLoop(now: number): void;
  beginEscapeRope(): void;
  renderOverworldScene(x: number, y: number): void;
  handleOverworldAction(action: { type: 'warp'; destMap: string; destWarpId: number }): void;
  writeSave(): void;
  reset(): void;
  loadSavedGame(): Promise<void>;
  finishFade(): Promise<void>;
  warpTransition: { phase: string; pending: Promise<void> | null } | null;
};
type PadStep = { map: string; x: number; y: number; direction: Direction; destination: string; destX: number; destY: number };

const DATA = resolve(__dirname, '../data');
const FACILITY = JSON.parse(readFileSync(resolve(DATA, 'blockset_facility.json'), 'utf8')) as Blockset;
const INTERIOR = JSON.parse(readFileSync(resolve(DATA, 'blockset_interior.json'), 'utf8')) as Blockset;
const PAD_ROWS: readonly PadStep[] = [
  { map: 'SilphCo2F', x: 3, y: 3, direction: 'right', destination: 'SilphCo3F', destX: 27, destY: 3 },
  { map: 'SilphCo3F', x: 27, y: 3, direction: 'down', destination: 'SilphCo2F', destX: 3, destY: 3 },
  { map: 'SilphCo3F', x: 23, y: 11, direction: 'up', destination: 'SilphCo3F', destX: 27, destY: 15 },
  { map: 'SilphCo3F', x: 27, y: 15, direction: 'left', destination: 'SilphCo3F', destX: 23, destY: 11 },
  { map: 'SilphCo3F', x: 3, y: 3, direction: 'right', destination: 'SilphCo5F', destX: 11, destY: 5 },
  { map: 'SilphCo5F', x: 11, y: 5, direction: 'down', destination: 'SilphCo3F', destX: 3, destY: 3 },
  { map: 'SilphCo3F', x: 3, y: 15, direction: 'left', destination: 'SilphCo5F', destX: 3, destY: 15 },
  { map: 'SilphCo5F', x: 3, y: 15, direction: 'right', destination: 'SilphCo3F', destX: 3, destY: 15 },
  { map: 'SilphCo2F', x: 13, y: 3, direction: 'right', destination: 'SilphCo8F', destX: 3, destY: 15 },
  { map: 'SilphCo2F', x: 27, y: 15, direction: 'left', destination: 'SilphCo8F', destX: 11, destY: 5 },
  { map: 'SilphCo2F', x: 9, y: 15, direction: 'right', destination: 'SilphCo6F', destX: 23, destY: 3 },
  { map: 'SilphCo3F', x: 3, y: 11, direction: 'up', destination: 'SilphCo9F', destX: 9, destY: 3 },
  { map: 'SilphCo4F', x: 17, y: 3, direction: 'right', destination: 'SilphCo6F', destX: 3, destY: 3 },
  { map: 'SilphCo4F', x: 11, y: 7, direction: 'right', destination: 'SilphCo10F', destX: 9, destY: 11 },
  { map: 'SilphCo4F', x: 17, y: 11, direction: 'right', destination: 'SilphCo10F', destX: 13, destY: 7 },
  { map: 'SilphCo4F', x: 3, y: 15, direction: 'right', destination: 'SilphCo10F', destX: 13, destY: 15 },
  { map: 'SilphCo3F', x: 11, y: 11, direction: 'right', destination: 'SilphCo7F', destX: 5, destY: 3 },
  { map: 'SilphCo5F', x: 27, y: 3, direction: 'right', destination: 'SilphCo7F', destX: 21, destY: 15 },
  { map: 'SilphCo5F', x: 9, y: 15, direction: 'right', destination: 'SilphCo9F', destX: 17, destY: 15 },
  { map: 'SilphCo6F', x: 3, y: 3, direction: 'right', destination: 'SilphCo4F', destX: 17, destY: 3 },
  { map: 'SilphCo6F', x: 23, y: 3, direction: 'left', destination: 'SilphCo2F', destX: 9, destY: 15 },
  { map: 'SilphCo7F', x: 5, y: 3, direction: 'up', destination: 'SilphCo3F', destX: 11, destY: 11 },
  { map: 'SilphCo7F', x: 21, y: 15, direction: 'right', destination: 'SilphCo5F', destX: 27, destY: 3 },
  { map: 'SilphCo8F', x: 3, y: 11, direction: 'up', destination: 'SilphCo8F', destX: 11, destY: 9 },
  { map: 'SilphCo8F', x: 3, y: 15, direction: 'left', destination: 'SilphCo2F', destX: 13, destY: 3 },
  { map: 'SilphCo8F', x: 11, y: 5, direction: 'left', destination: 'SilphCo2F', destX: 27, destY: 15 },
  { map: 'SilphCo8F', x: 11, y: 9, direction: 'left', destination: 'SilphCo8F', destX: 3, destY: 11 },
  { map: 'SilphCo9F', x: 9, y: 3, direction: 'right', destination: 'SilphCo3F', destX: 3, destY: 11 },
  { map: 'SilphCo9F', x: 17, y: 15, direction: 'left', destination: 'SilphCo5F', destX: 9, destY: 15 },
  { map: 'SilphCo10F', x: 9, y: 11, direction: 'right', destination: 'SilphCo4F', destX: 11, destY: 7 },
  { map: 'SilphCo10F', x: 13, y: 15, direction: 'right', destination: 'SilphCo4F', destX: 3, destY: 15 },
  { map: 'SilphCo10F', x: 13, y: 7, direction: 'right', destination: 'SilphCo4F', destX: 17, destY: 11 },
];
const FAILED_PADS: readonly PadStep[] = [
  { map: 'SilphCo7F', x: 5, y: 7, direction: 'right', destination: 'SilphCo11F', destX: 3, destY: 2 },
];
const OPPOSITE: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const DELTA: Record<Direction, readonly [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const EXPECTED_FADE_TO_WHITE = [[0x90, 0x80, 0x90], [0x40, 0x40, 0x40], [0, 0, 0]] as const;

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => {
  for (const button of ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select'] as GameButton[])
    input.setKey(button, false);
  input.updateInput(); input.syncJoypadRead(); vi.restoreAllMocks();
});

async function service(held: GameButton[] = []): Promise<void> {
  tick(held);
  await Promise.resolve(); await Promise.resolve();
  const pending = live.escapeRopePending ?? live.warpTransition?.pending ?? null;
  if (pending) await pending;
  await Promise.resolve(); await Promise.resolve();
}

async function stepIntoPad(direction: Direction): Promise<number> {
  const startMap = host.gameMap.mapData?.name;
  for (let frame = 0; frame < 100; frame++) {
    await service([direction]);
    if (host.state === 'escape_rope') return frameNow();
    if (host.gameMap.mapData?.name !== startMap)
      throw new Error(`unexpected map change while stepping onto pad: ${host.gameMap.mapData?.name}`);
  }
  throw new Error(`pad step did not fire: ${host.gameMap.mapData?.name} (${host.player.mapStepX},${host.player.mapStepY}), `
    + `tile=${host.gameMap.getTileAt(host.player.tileX, host.player.tileY + 1).toString(16)}`);
}

async function stepOne(direction: Direction): Promise<void> {
  const start = `${host.gameMap.mapData?.name}:${host.player.mapStepX},${host.player.mapStepY}`;
  for (let frame = 0; frame < 100; frame++) {
    await service([direction]);
    const here = `${host.gameMap.mapData?.name}:${host.player.mapStepX},${host.player.mapStepY}`;
    if (here !== start && host.state === 'overworld' && !host.player.isMoving) return;
    if (host.state === 'escape_rope') return;
  }
  throw new Error(`step did not finish from ${start} toward ${direction}; now ${host.gameMap.mapData?.name}:`
    + `${host.player.mapStepX},${host.player.mapStepY}, state=${host.state}`);
}

async function finishPad(): Promise<number> {
  for (let frame = 0; frame < 350 && host.state === 'escape_rope'; frame++) await service();
  if (host.state !== 'overworld') throw new Error(`pad animation did not return control: ${host.state}`);
  return frameNow();
}

async function enterFromSide(row: PadStep, party = [mon()]): Promise<number> {
  const [dx, dy] = DELTA[row.direction];
  host.playerParty.length = 0;
  await world(row.map, row.x - dx, row.y - dy, party);
  return stepIntoPad(row.direction);
}

function syntheticMap(name: string, tileset: string, tile: number): GameMap {
  const result = new GameMap();
  result.mapData = { name, width: 1, height: 1, tileset, connections: [], blocks: [0], borderBlock: 0,
    warps: [], signs: [], npcs: [] };
  const block = Array<number>(16).fill(0); block[4] = tile;
  result.blockset = [block];
  return result;
}

it('detects all 64 distinct warp pad coordinates by their tile and uses the bottom-left tile', () => {
  const expected = [
    'SaffronGym 1,11', 'SaffronGym 1,15', 'SaffronGym 1,17', 'SaffronGym 1,3', 'SaffronGym 1,5', 'SaffronGym 1,9',
    'SaffronGym 11,11', 'SaffronGym 11,15', 'SaffronGym 11,3', 'SaffronGym 11,5',
    'SaffronGym 15,11', 'SaffronGym 15,15', 'SaffronGym 15,17', 'SaffronGym 15,3', 'SaffronGym 15,5', 'SaffronGym 15,9',
    'SaffronGym 19,11', 'SaffronGym 19,15', 'SaffronGym 19,17', 'SaffronGym 19,3', 'SaffronGym 19,5', 'SaffronGym 19,9',
    'SaffronGym 5,11', 'SaffronGym 5,15', 'SaffronGym 5,17', 'SaffronGym 5,3', 'SaffronGym 5,5', 'SaffronGym 5,9',
    'SaffronGym 9,3', 'SaffronGym 9,5',
    'SilphCo2F 3,3', 'SilphCo2F 13,3', 'SilphCo2F 27,15', 'SilphCo2F 9,15',
    'SilphCo3F 23,11', 'SilphCo3F 27,15', 'SilphCo3F 27,3', 'SilphCo3F 3,3', 'SilphCo3F 3,11', 'SilphCo3F 11,11', 'SilphCo3F 3,15',
    'SilphCo4F 17,3', 'SilphCo4F 11,7', 'SilphCo4F 17,11', 'SilphCo4F 3,15',
    'SilphCo5F 11,5', 'SilphCo5F 3,15', 'SilphCo5F 27,3', 'SilphCo5F 9,15',
    'SilphCo6F 3,3', 'SilphCo6F 23,3', 'SilphCo7F 5,7', 'SilphCo7F 5,3', 'SilphCo7F 21,15',
    'SilphCo8F 3,11', 'SilphCo8F 3,15', 'SilphCo8F 11,5', 'SilphCo8F 11,9',
    'SilphCo9F 9,3', 'SilphCo9F 17,15', 'SilphCo10F 9,11', 'SilphCo10F 13,15', 'SilphCo10F 13,7',
    'SilphCo11F 3,2',
  ].sort();
  const found: string[] = [];
  for (const file of readdirSync(resolve(DATA, 'maps')).filter(name => name.endsWith('.json'))) {
    const mapData = JSON.parse(readFileSync(resolve(DATA, 'maps', file), 'utf8')) as MapData;
    if (mapData.tileset !== 'FACILITY' && mapData.tileset !== 'INTERIOR') continue;
    const map = new GameMap(); map.mapData = mapData; map.blockset = mapData.tileset === 'FACILITY' ? FACILITY : INTERIOR;
    for (const warp of mapData.warps) if (map.isWarpPad(warp.x * 2, warp.y * 2)) found.push(`${mapData.name} ${warp.x},${warp.y}`);
  }
  expect(found.sort()).toEqual(expected);

  const threeF = new GameMap();
  threeF.mapData = JSON.parse(readFileSync(resolve(DATA, 'maps/SilphCo3F.json'), 'utf8')) as MapData;
  threeF.blockset = FACILITY;
  expect(threeF.isWarpPad(46, 22)).toBe(true);
  expect([threeF.isWarpPad(46, 20), threeF.isWarpPad(44, 22), threeF.isWarpPad(48, 22)]).toEqual([false, false, false]);
  expect(syntheticMap('invented-map', 'INTERIOR', 0x55).isWarpPad(0, 0)).toBe(true);
  expect(syntheticMap('facility-hole', 'FACILITY', 0x11).isWarpPad(0, 0)).toBe(false);
  expect(syntheticMap('cavern-hole', 'CAVERN', 0x22).isWarpPad(0, 0)).toBe(false);
});

it('leaves a pad on the finishing step with exact rise timing and white palette triples', async () => {
  host.playerParty.length = 0;
  await world('SilphCo3F', 23, 12, [mon()]);
  const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  const updates = vi.spyOn(sprites, 'updateSprites');
  const start = await stepIntoPad('up');
  const actor = live.escapeRope!;
  const npcPositions = host.overworldDeps().npcs.map(npc => [npc.x, npc.y]);
  const shownSlots = host.overworldDeps().npcs.flatMap((npc, i) =>
    npc.collisionSprite(host.player.x, host.player.y, i + 1).available ? [i + 1] : []);
  expect(shownSlots.length).toBeGreaterThan(0);
  updates.mockClear();
  expect([actor.offsetY, actor.phase, host.pikachuFollower.visible, host.player.direction]).toEqual([-16, 'rise', false, 'down']);
  expect(sfx.mock.calls.map(([name]) => name)).toEqual(['teleport_exit1']);
  expect(updates).not.toHaveBeenCalled();
  const playerRender = vi.spyOn(host.player, 'render');
  playerRender.mockClear();
  const offsets = [{ frame: 0, y: actor.offsetY }];
  const fade: { frame: number; elapsed: number; palette: readonly number[] }[] = [];
  for (let relative = 1; relative <= 31; relative++) {
    tick();
    const phaseAfterTick = actor.phase;
    if (actor.offsetY !== offsets[offsets.length - 1]!.y) offsets.push({ frame: relative, y: actor.offsetY });
    if (actor.whiteFade?.direction === 'out') {
      live.renderEscapeRopeScene();
      const expected = EXPECTED_FADE_TO_WHITE[Math.floor((actor.whiteFade.elapsed - 1) / 8)]!;
      expect(live.mapPaletteRegisters).toEqual({ rBGP: expected[0], rOBP0: expected[1], rOBP1: expected[2] });
      fade.push({ frame: relative, elapsed: actor.whiteFade.elapsed, palette: expected });
      const drawnSlots = live.escapeRopeTransitionCapture!.capture.sprites;
      expect(drawnSlots.map(sprite => sprite.slot)).toEqual(shownSlots); // the people stay; no player, no Pikachu
      expect(playerRender).not.toHaveBeenCalled();
    }
    expect(host.overworldDeps().npcs.map(npc => [npc.x, npc.y])).toEqual(npcPositions);
    if (relative === 31) {
      expect(phaseAfterTick).toBe('load');
      expect(actor.white).toBe(1);
      expect(live.fade).toBe(1);
      expect(live.mapPaletteRegisters).toEqual({ rBGP: EXPECTED_FADE_TO_WHITE[2][0],
        rOBP0: EXPECTED_FADE_TO_WHITE[2][1], rOBP1: EXPECTED_FADE_TO_WHITE[2][2] });
    }
    if (live.escapeRopePending) await live.escapeRopePending;
    else { await Promise.resolve(); await Promise.resolve(); }
  }
  expect(offsets).toEqual([{ frame: 0, y: -16 }, { frame: 2, y: -32 }, { frame: 4, y: -48 },
    { frame: 6, y: -64 }, { frame: 8, y: -80 }]);
  expect(fade).toHaveLength(23);
  expect(fade.map(row => [row.frame, row.elapsed, row.palette])).toEqual([
    ...Array.from({ length: 8 }, (_, i) => [i + 8, i + 1, EXPECTED_FADE_TO_WHITE[0]]),
    ...Array.from({ length: 8 }, (_, i) => [i + 16, i + 9, EXPECTED_FADE_TO_WHITE[1]]),
    ...Array.from({ length: 7 }, (_, i) => [i + 24, i + 17, EXPECTED_FADE_TO_WHITE[2]]),
  ]);
  expect(frameNow() - start).toBe(31);
  expect(updates).not.toHaveBeenCalled();
  await finishPad();
  expect(updates).toHaveBeenCalledTimes(1); // EnterMap's second UpdateSprites; the Npc constructor is its first
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['SilphCo3F', 27, 15]);
});

it('lands on same-floor and cross-floor pads at the cartridge frame marks, then starts the first pass at T+78', async () => {
  await world('SilphCo3F', 23, 12, [mon()]);
  const start = await stepIntoPad('up');
  const animation = live.escapeRope!;
  const exitFrame = start;
  for (let relative = 1; relative <= 31; relative++) {
    tick();
    if (live.escapeRopePending) await live.escapeRopePending;
    else { await Promise.resolve(); await Promise.resolve(); }
    if (relative === 31) expect(animation.phase).toBe('entryDelay');
  }
  expect(animation.phase).toBe('entryDelay');
  expect(animation.offsetY).toBe(-80);
  const entryDelayFrames: number[] = [];
  const fadeIn: number[] = [];
  const falls: { frame: number; offsetY: number }[] = [];
  for (let relative = 32; relative <= 76; relative++) {
    const phaseBefore = animation.phase;
    const beforeOffset = animation.offsetY;
    tick();
    if (phaseBefore === 'entryDelay') entryDelayFrames.push(relative);
    if (animation.whiteFade?.direction === 'in') {
      live.renderEscapeRopeScene();
      const [rBGP, rOBP0, rOBP1] = FADE_FROM_WHITE[Math.floor((animation.whiteFade.elapsed - 1) / 8)]!;
      expect(live.mapPaletteRegisters).toEqual({ rBGP, rOBP0, rOBP1 });
      expect(host.pikachuFollower.visible).toBe(false);
      const drawnSlots = live.escapeRopeTransitionCapture!.capture.sprites;
      expect(drawnSlots).toEqual([]); // no player, no Pikachu, no people yet
      fadeIn.push(relative);
    }
    if (animation.offsetY !== beforeOffset && animation.offsetY > beforeOffset) falls.push({ frame: relative, offsetY: animation.offsetY });
    if (live.escapeRopePending) await live.escapeRopePending;
    else { await Promise.resolve(); await Promise.resolve(); }
  }
  expect(entryDelayFrames).toEqual(Array.from({ length: 12 }, (_, i) => i + 32));
  expect(fadeIn).toEqual(Array.from({ length: 24 }, (_, i) => i + 44));
  expect(falls).toEqual([{ frame: 68, offsetY: -64 }, { frame: 70, offsetY: -48 }, { frame: 72, offsetY: -32 },
    { frame: 74, offsetY: -16 }, { frame: 76, offsetY: 0 }]);
  expect([host.state, host.player.direction, host.pikachuFollower.visible,
    host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual(['overworld', 'up', true, 27, 15]);
  expect(live.pendingWarpMusic).toBeNull();
  expect(halfSecondInputFramesRemaining()).toBe(0);
  expect(joyIgnore()).toBe('none');
  expect(getActiveScript()).toBeNull();
  const read = vi.spyOn(input, 'readJoypad'); read.mockClear();
  await service(); expect(read).not.toHaveBeenCalled();
  await service(); expect(read).toHaveBeenCalledTimes(1);
  expect(frameNow() - start).toBe(78);
  expect(exitFrame).toBe(start);

  host.playerParty.length = 0;
  await world('SilphCo3F', 3, 4, [mon()]);
  const crossFloorStart = await stepIntoPad('up');
  const crossFloor = live.escapeRope!;
  const crossOffsets: { frame: number; y: number }[] = [{ frame: 0, y: crossFloor.offsetY }];
  const crossFade: { frame: number; elapsed: number; palette: readonly number[] }[] = [];
  for (let relative = 1; relative <= 31; relative++) {
    tick();
    if (crossFloor.offsetY !== crossOffsets[crossOffsets.length - 1]!.y)
      crossOffsets.push({ frame: relative, y: crossFloor.offsetY });
    if (crossFloor.whiteFade?.direction === 'out') {
      live.renderEscapeRopeScene();
      const expected = EXPECTED_FADE_TO_WHITE[Math.floor((crossFloor.whiteFade.elapsed - 1) / 8)]!;
      expect(live.mapPaletteRegisters).toEqual({ rBGP: expected[0], rOBP0: expected[1], rOBP1: expected[2] });
      crossFade.push({ frame: relative, elapsed: crossFloor.whiteFade.elapsed, palette: expected });
    }
    if (live.escapeRopePending) await live.escapeRopePending;
    else { await Promise.resolve(); await Promise.resolve(); }
  }
  expect(crossOffsets).toEqual([{ frame: 0, y: -16 }, { frame: 2, y: -32 }, { frame: 4, y: -48 },
    { frame: 6, y: -64 }, { frame: 8, y: -80 }]);
  expect(crossFade).toEqual([
    ...Array.from({ length: 8 }, (_, i) => ({ frame: i + 8, elapsed: i + 1, palette: EXPECTED_FADE_TO_WHITE[0] })),
    ...Array.from({ length: 8 }, (_, i) => ({ frame: i + 16, elapsed: i + 9, palette: EXPECTED_FADE_TO_WHITE[1] })),
    ...Array.from({ length: 7 }, (_, i) => ({ frame: i + 24, elapsed: i + 17, palette: EXPECTED_FADE_TO_WHITE[2] })),
  ]);
  expect(crossFloor.phase).toBe('entryDelay');
  const crossEntryDelay: number[] = [];
  const crossFadeIn: number[] = [];
  const crossFalls: { frame: number; offsetY: number }[] = [];
  for (let relative = 32; relative <= 76; relative++) {
    const phaseBefore = crossFloor.phase;
    const beforeOffset = crossFloor.offsetY;
    tick();
    if (phaseBefore === 'entryDelay') crossEntryDelay.push(relative);
    if (crossFloor.whiteFade?.direction === 'in') {
      live.renderEscapeRopeScene();
      const [rBGP, rOBP0, rOBP1] = FADE_FROM_WHITE[Math.floor((crossFloor.whiteFade.elapsed - 1) / 8)]!;
      expect(live.mapPaletteRegisters).toEqual({ rBGP, rOBP0, rOBP1 });
      crossFadeIn.push(relative);
    }
    if (crossFloor.offsetY !== beforeOffset && crossFloor.offsetY > beforeOffset)
      crossFalls.push({ frame: relative, offsetY: crossFloor.offsetY });
    if (live.escapeRopePending) await live.escapeRopePending;
    else { await Promise.resolve(); await Promise.resolve(); }
  }
  expect(crossEntryDelay).toEqual(Array.from({ length: 12 }, (_, i) => i + 32));
  expect(crossFadeIn).toEqual(Array.from({ length: 24 }, (_, i) => i + 44));
  expect(crossFalls).toEqual([{ frame: 68, offsetY: -64 }, { frame: 70, offsetY: -48 }, { frame: 72, offsetY: -32 },
    { frame: 74, offsetY: -16 }, { frame: 76, offsetY: 0 }]);
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction,
    host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual(['SilphCo5F', 11, 5, 'up', 11, 5]);
  await service(); await service();
  expect(frameNow() - crossFloorStart).toBe(78);
});

it('lands correctly on the 32 pre-11F live pads, can step off and use the landing pad again', async () => {
  const usedFacing = new Set<Direction>();
  const padSounds = vi.spyOn(audio, 'playSFX');
  for (const row of PAD_ROWS) {
    padSounds.mockClear();
    const start = await enterFromSide(row);
    usedFacing.add(row.direction);
    await finishPad();
    expect(padSounds.mock.calls.map(([name]) => name).filter(name => String(name).startsWith('teleport_')))
      .toEqual(['teleport_exit1', 'teleport_enter1', 'teleport_enter2']);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction],
      `${row.map} ${row.x},${row.y} ${row.direction} => ${row.destination} ${row.destX},${row.destY}`)
      .toEqual([row.destination, row.destX, row.destY, row.direction]);
    expect(host.pikachuFollower.visible).toBe(true);
    expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([row.destX, row.destY]);
    expect([halfSecondInputFramesRemaining(), joyIgnore(), getActiveScript()]).toEqual([0, 'none', null]);
    expect(live.pendingWarpMusic).toBeNull();
    const exitDirection = (['down', 'up', 'left', 'right'] as const).find(direction => {
      const [dx, dy] = DELTA[direction];
      const x = row.destX + dx, y = row.destY + dy;
      const occupied = host.overworldDeps().npcs.some(npc => !npc.hidden && npc.data.x === x && npc.data.y === y);
      const watched = host.overworldDeps().npcs.some(npc => !npc.hidden && npc.data.trainerClass && !npc.data.defeated
        && Array.from({ length: npc.data.sightRange ?? 0 }, (_, n) => n + 1)
          .some(n => npc.data.x + DELTA[npc.direction][0] * n === x && npc.data.y + DELTA[npc.direction][1] * n === y));
      return !occupied && !watched && host.gameMap.isWalkable(x * 2, y * 2)
        && !host.gameMap.getWarpAt(x * 2, y * 2) && !host.gameMap.isWarpPad(x * 2, y * 2);
    });
    if (!exitDirection) throw new Error(`no safe exit step from ${row.destination} ${row.destX},${row.destY}`);
    await stepOne(exitDirection);
    expect(host.pikachuFollower.visible).toBe(true);
    expect(host.pikachuFollower.followBufferLength).toBeGreaterThan(0);
    const backDirection = OPPOSITE[exitDirection];
    const landingPad = PAD_ROWS.find(candidate => candidate.map === row.destination
      && candidate.x === row.destX && candidate.y === row.destY)!; // no pad on 1F-10F lands on 7F (5,7), the one that fails.
    await stepIntoPad(backDirection);
    await finishPad();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual([landingPad.destination, landingPad.destX, landingPad.destY]);
    expect([halfSecondInputFramesRemaining(), joyIgnore(), getActiveScript()]).toEqual([0, 'none', null]);
    expect(frameNow()).toBeGreaterThan(start);
  }
  expect([...usedFacing].sort()).toEqual(['down', 'left', 'right', 'up']);
});

it('does not request or stop music on a pad warp, and the stairs still use the ordinary path', async () => {
  await world('SilphCo2F', 3, 4, [mon()]);
  for (let frame = 0; frame < 40 && live.pendingWarpMusic !== null; frame++) await service();
  expect(live.pendingWarpMusic).toBeNull();
  const updates = vi.spyOn(audio, 'updateMusic6Times');
  const request = vi.spyOn(audio, 'playMusicNew');
  const direct = vi.spyOn(audio, 'playMusic');
  const stop = vi.spyOn(audio, 'stopMusic');
  const defaultMusic = vi.spyOn(audio, 'playDefaultMusic');
  const fadeStop = vi.spyOn(audio, 'fadeOutAndStopMusic');
  setNoBattles(true);
  await stepIntoPad('up'); await finishPad();
  expect([updates.mock.calls.length, request.mock.calls.length, direct.mock.calls.length,
    stop.mock.calls.length, defaultMusic.mock.calls.length, fadeStop.mock.calls.length, live.pendingWarpMusic])
    .toEqual([0, 0, 0, 0, 0, 0, null]);
  expect(noBattles()).toBe(false);

  host.playerParty.length = 0;
  await world('SilphCo4F', 26, 1, [mon()]);
  setNoBattles(true);
  for (let frame = 0; frame < 500 && host.gameMap.mapData?.name !== 'SilphCo5F'; frame++) await service(['up']);
  expect(host.gameMap.mapData?.name).toBe('SilphCo5F');
  expect(live.pendingWarpMusic).toBe('SilphCo5F'); // the ordinary warp still asks for its map's song
  for (let frame = 0; frame < 4 && host.state !== 'overworld'; frame++) await service();
  expect(noBattles()).toBe(true);
  expect(halfSecondInputFramesRemaining()).toBe(19);
});

/** The people UpdateSprites has given a picture: `Npc.render` returns without drawing for the others. */
function peopleShown(): string[] {
  return host.overworldDeps().npcs.flatMap((npc, i) =>
    npc.collisionSprite(host.player.x, host.player.y, i + 1).available ? [`${npc.data.x},${npc.data.y}`] : []);
}

it('shows 5F people from the pad landing on, but on the stairs only once its doors have closed', async () => {
  // A pad: EnterMap calls UpdateSprites twice (home/overworld.asm:23, :36), so the people have a picture before the
  // first pass. The stairs: only the second call runs, which initialises them (movement.asm:397-409), and the map
  // script redraws the doors before that pass's own UpdateSprites.
  await world('SilphCo3F', 3, 4, [mon()]);
  await stepIntoPad('up');
  while (host.state === 'escape_rope') {
    if (host.gameMap.mapData?.name === 'SilphCo5F') expect(peopleShown()).toEqual([]);
    await service();
  }
  expect([host.gameMap.mapData?.name, peopleShown()]).toEqual(['SilphCo5F', ['13,9', '8,3']]);
  await service(); await service();
  let padRedraw = 0;
  for (; host.state === 'map_block_redraw'; padRedraw++) {
    expect(peopleShown()).toEqual(['13,9', '8,3']);
    await service();
  }
  expect(padRedraw).toBe(14);

  host.playerParty.length = 0;
  await world('SilphCo4F', 26, 1, [mon()]);
  for (let frame = 0; frame < 500 && host.gameMap.mapData?.name !== 'SilphCo5F'; frame++) await service(['up']);
  for (let frame = 0; frame < 20 && host.state === 'transition'; frame++) await service();
  let stairRedraw = 0;
  for (; host.state === 'map_block_redraw'; stairRedraw++) {
    expect(peopleShown()).toEqual([]);
    await service();
  }
  expect([stairRedraw, host.state, peopleShown()]).toEqual([14, 'overworld', ['28,4']]);
});

let loopTime = 5_000_000;
/** One tick through the real gameLoop, so render() and everything it lays over the scene run too. Returns the
 *  strengths of the white overlays it drew: the test canvas can't blend, so they are recorded instead. */
async function drawnFrame(held: GameButton[] = []): Promise<number[]> {
  const overlays: number[] = [];
  const overlay = vi.spyOn(renderer, 'drawFadeOverlay').mockImplementation(alpha => { if (alpha > 0) overlays.push(alpha); });
  for (const button of ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select'] as GameButton[])
    input.setKey(button, held.includes(button));
  const before = host.pageTicks;
  for (let tries = 0; host.pageTicks === before && tries < 5; tries++) live.gameLoop(loopTime += 1000 / 59.7275);
  overlay.mockRestore();
  await Promise.resolve(); await Promise.resolve();
  if (live.escapeRopePending) await live.escapeRopePending;
  await Promise.resolve(); await Promise.resolve();
  return overlays;
}

/** Which of the map palette's four colours are on the screen; -1 for any other colour. */
function shadesOnScreen(): number[] {
  const palette = getPaletteColors(renderer.getActivePalette()).map(colour => colour.join(','));
  const seen = new Set<number>();
  for (let i = 0; i < output.pixels.length; i += 4) seen.add(palette.indexOf(output.pixels.subarray(i, i + 3).join(',')));
  return [...seen].sort((a, b) => a - b);
}

it.each(['pad', 'Escape Rope'])('draws the %s fades in the palette\'s own colours, with no white laid over them', async kind => {
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  await world('SilphCo3F', 23, 12, [mon()]);
  if (kind === 'pad') for (let frame = 0; frame < 60 && host.state === 'overworld'; frame++) await drawnFrame(['up']);
  else { live.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 }; live.beginEscapeRope(); }
  expect(host.state).toBe('escape_rope');
  const shades = { out: [[0, 1, 2], [0, 1], [0]], in: [[0, 1], [0, 1, 2], [0, 1, 2, 3]] };
  const drawn = { out: 0, in: 0 };
  let solidWhite = 0;
  for (let frame = 0; frame < 400 && host.state === 'escape_rope'; frame++) {
    const overlays = await drawnFrame();
    const fade = live.escapeRope?.whiteFade;
    if (fade) {
      drawn[fade.direction]++;
      expect([fade, overlays, shadesOnScreen()])
        .toEqual([fade, [], shades[fade.direction][Math.floor((fade.elapsed - 1) / 8)]]);
    } else if (overlays.length > 0) {
      expect(overlays).toEqual([1]);
      solidWhite++;
    }
  }
  expect(drawn).toEqual({ out: 23, in: 24 });
  expect(solidWhite).toBe(kind === 'pad' ? 13 : 33); // the fade out's 24th frame, then the 12 or 32 of the load
});

it('keeps the water moving under the Escape Rope\'s fades', async () => {
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  await world('PalletTown', 5, 12, [mon()]);
  live.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
  live.beginEscapeRope();
  const moved = { out: 0, in: 0 };
  let tiles = '', picture = '', step = '';
  for (let frame = 0; frame < 400 && host.state === 'escape_rope'; frame++) {
    await drawnFrame();
    const { flower, water } = getTileAnimationState().pixels;
    const tilesNow = `${flower}/${water}`, pictureNow = output.pixels.join();
    const fade = live.escapeRope?.whiteFade;
    const stepNow = fade ? `${fade.direction}${Math.floor((fade.elapsed - 1) / 8)}` : '';
    // Compare only inside one palette step that shows more than white.
    if (fade && stepNow === step && stepNow !== 'out2' && tilesNow !== tiles) {
      expect([stepNow, fade.elapsed, pictureNow !== picture]).toEqual([stepNow, fade.elapsed, true]);
      moved[fade.direction]++;
    }
    [tiles, picture, step] = [tilesNow, pictureNow, stepNow];
  }
  expect(moved.out).toBeGreaterThan(0); expect(moved.in).toBeGreaterThan(0);
});

it('accepts held START and a held direction on the first pad landing pass', async () => {
  await world('SilphCo3F', 23, 12, [mon()]);
  const start = await stepIntoPad('up');
  let openedAt = -1;
  for (let frame = 0; frame < 100 && host.state !== 'start_menu'; frame++) await service(['start']);
  openedAt = frameNow() - start;
  expect([host.state, openedAt]).toEqual(['start_menu', 78]);

  host.playerParty.length = 0;
  await world('SilphCo3F', 23, 12, [mon()]);
  const directionStart = await stepIntoPad('up');
  for (let frame = 0; frame < 100 && host.state === 'escape_rope'; frame++) await service(['up']);
  expect(host.state).toBe('overworld');
  await service(['up']); // T+77
  expect(host.player.isMoving).toBe(false);
  await service(['up']); // T+78: first overworld pass consumes the held direction
  expect(frameNow() - directionStart).toBe(78);
  expect(host.player.isMoving).toBe(true);
});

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
  setBattleAndStartSavedMenuItem(1);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 24; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 3; frame++) await service();
  for (let frame = 0; frame < 2; frame++) await service();
  await service(['a']);
  for (let frame = 0; frame < 200 && host.state !== 'escape_rope'; frame++) await service();
  expect(host.state).toBe('escape_rope');
}

it('uses the pad departure for Escape Rope and DIG, then the ordinary departure one square off', async () => {
  await world('SilphCo3F', 23, 12, [mon()]);
  await stepIntoPad('up'); await finishPad();
  setNoBattles(true);
  live.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
  const fadeStop = vi.spyOn(audio, 'fadeOutAndStopMusic');
  await startBagEscapeRope();
  const start = frameNow() + 1;
  const trace: Array<{ frame: number; call: string }> = [];
  const sfx = vi.spyOn(audio, 'playSFX').mockImplementation(async name => {
    trace.push({ frame: frameNow() - start + 1, call: `sfx:${name}` });
  });
  const defaultMusic = vi.spyOn(audio, 'playDefaultMusic').mockImplementation(name => {
    trace.push({ frame: frameNow() - start + 1, call: `default:${name}` });
  });
  const updates = vi.spyOn(audio, 'updateMusic6Times');
  const stop = vi.spyOn(audio, 'stopMusic');
  const playNew = vi.spyOn(audio, 'playMusicNew');
  const play = vi.spyOn(audio, 'playMusic');
  const fadeDefault = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  const phases: string[] = [];
  let controlFrame: number | null = null;
  for (let frame = 0; frame < 250 && host.state === 'escape_rope'; frame++) {
    phases.push(live.escapeRope?.phase ?? 'done');
    await service();
    if (host.state !== 'escape_rope') controlFrame = frameNow() - start + 1;
  }
  expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction])
    .toEqual(['overworld', 'PalletTown', 5, 6, 'up']); // START straight after the step up onto the pad: that press is still there (O-62)
  expect(host.pikachuFollower.visible).toBe(true);
  expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([6, 6]);
  expect(host.bag.getCount('ESCAPE_ROPE')).toBe(0);
  expect(trace.map(row => row.call)).toEqual([
    'sfx:teleport_exit1', 'sfx:teleport_enter1', 'sfx:teleport_enter2', 'default:pallettown',
  ]);
  expect(trace.map(row => row.frame)).toEqual([5, 93, 101, 129]);
  expect(controlFrame).toBe(129);
  expect([joyIgnore(), halfSecondInputFramesRemaining(), getActiveScript()]).toEqual(['none', 0, null]);
  expect([updates.mock.calls.length, stop.mock.calls.length, fadeStop.mock.calls.length, playNew.mock.calls.length,
    play.mock.calls.length, fadeDefault.mock.calls.length]).toEqual([0, 0, 0, 0, 0, 0]);
  expect(defaultMusic).toHaveBeenCalledOnce();
  expect(sfx).toHaveBeenCalledTimes(3);
  expect(phases.filter(phase => phase === 'entryDelay')).toHaveLength(32);
  expect(phases).toContain('entrySpin');
  await service(['up']); await service(['up']);
  expect(host.player.isMoving).toBe(true);

  host.playerParty.length = 0;
  await world('SilphCo3F', 23, 12, [mon()]); await stepIntoPad('up'); await finishPad();
  live.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
  setNoBattles(true);
  await startDig();
  const renderPlayer = vi.spyOn(host.player, 'render');
  live.renderEscapeRopeScene(); expect(renderPlayer).not.toHaveBeenCalled();
  await service(); live.renderEscapeRopeScene(); expect(renderPlayer).not.toHaveBeenCalled();
  await service(); live.renderEscapeRopeScene(); expect(renderPlayer).toHaveBeenCalled();
  const digSounds: string[] = [];
  const digSfx = vi.spyOn(audio, 'playSFX').mockImplementation(async name => {
    digSounds.push(String(name));
  });
  digSfx.mockClear();
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  const digMusic = vi.spyOn(audio, 'playDefaultMusic');
  const digStop = vi.spyOn(audio, 'fadeOutAndStopMusic');
  digMusic.mockClear(); digStop.mockClear();
  for (let frame = 0; frame < 250 && host.state === 'escape_rope'; frame++) await service();
  expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', 'PalletTown', 5, 6]);
  expect(digSounds).toEqual(['teleport_exit1', 'teleport_enter1', 'teleport_enter2']);
  expect([digMusic.mock.calls.length, digStop.mock.calls.length, host.bag.getCount('ESCAPE_ROPE')]).toEqual([1, 0, 0]);
  expect(digSfx.mock.calls.filter(([name]) => String(name).startsWith('teleport_'))).toHaveLength(3);
  expect([joyIgnore(), halfSecondInputFramesRemaining(), getActiveScript()]).toEqual(['none', 0, null]);
  await service(['up']); await service(['up']);
  expect(host.player.isMoving).toBe(true);

  host.playerParty.length = 0;
  await world('SilphCo3F', 23, 12, [mon()]);
  host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
  live.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
  await startBagEscapeRope();
  const ordinaryExit2: string[] = [];
  const ordinarySfx = vi.spyOn(audio, 'playSFX').mockImplementation(async name => {
    if (name === 'teleport_exit2') ordinaryExit2.push(String(name));
  });
  ordinarySfx.mockClear();
  const ordinaryStop = vi.spyOn(audio, 'fadeOutAndStopMusic');
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  for (let frame = 0; frame < 350 && host.state === 'escape_rope'; frame++) await service();
  expect([host.gameMap.mapData?.name, host.player.direction]).toEqual(['PalletTown', 'down']);
  expect([ordinaryExit2.length, ordinaryStop.mock.calls]).toEqual([4, [[4]]]);
  expect(ordinarySfx.mock.calls.map(([name]) => name).filter(name => name === 'teleport_exit1')).toHaveLength(1);
});

it('restores the player when an 11F pad destination returns JSON 404, and can save and continue', async () => {
  const fetchJson = globalThis.fetch.bind(globalThis);
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => String(input) === 'maps/SilphCo11F.json'
    ? Promise.resolve(new Response('', { status: 404, statusText: 'Not Found' })) : fetchJson(input, init));
  const musicCalls = [
    vi.spyOn(audio, 'updateMusic6Times'), vi.spyOn(audio, 'playMusicNew'), vi.spyOn(audio, 'playMusic'),
    vi.spyOn(audio, 'stopMusic'), vi.spyOn(audio, 'playDefaultMusic'), vi.spyOn(audio, 'fadeOutAndStopMusic'),
  ];
  for (const [index, row] of FAILED_PADS.entries()) {
    const [dx, dy] = DELTA[row.direction];
    host.playerParty.length = 0;
    await world(row.map, row.x - dx, row.y - dy, [mon()]);
    for (let frame = 0; frame < 40 && live.pendingWarpMusic !== null; frame++) await service();
    musicCalls.forEach(spy => spy.mockClear());
    setNoBattles(true);
    host.player.imageIndexOverride = index === 0 ? 0 : null;
    const palette = { ...live.mapPaletteRegisters };
    const start = await stepIntoPad(row.direction);
    const followerPosition = [host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY];
    expect(host.pikachuFollower.visible).toBe(false);
    await finishPad();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction,
      host.player.imageIndexOverride, host.pikachuFollower.visible, host.pikachuFollower.mapStepX,
      host.pikachuFollower.mapStepY, host.player.y, live.mapPaletteRegisters, live.mapPalOffset, live.fade, live.pendingWarpMusic,
      live.escapeRope, host.state, joyIgnore(), halfSecondInputFramesRemaining(), getActiveScript(), noBattles()])
      .toEqual([row.map, row.x, row.y, row.direction, index === 0 ? 0 : null, true,
        followerPosition[0], followerPosition[1], row.y * 16, palette, 0, 0, null, null, 'overworld', 'none', 0, null, true]);
    expect(host.player.y).toBe(row.y * 16);
    expect(live.escapeRope).toBeNull();
    expect(frameNow() - start).toBe(31);
    expect(musicCalls.map(spy => spy.mock.calls.length)).toEqual([0, 0, 0, 0, 0, 0]);

    if (index === 0) {
      musicCalls.forEach(spy => spy.mockClear());
      const previousStorage = globalThis.localStorage;
      const values = new Map<string, string>();
      vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value) });
      live.writeSave();
      live.reset();
      await live.loadSavedGame(); await live.finishFade(); live.state = 'overworld';
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY,
        host.gameMap.isWarpPad(host.player.tileX, host.player.tileY), noBattles()])
        .toEqual([row.map, row.x, row.y, true, true]);
      vi.stubGlobal('localStorage', previousStorage);
    }
    await stepOne(OPPOSITE[row.direction]);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([row.map, row.x - dx, row.y - dy]);
  }
});

it('clears BIT_NO_BATTLES only after a successful pad landing', async () => {
  await world('SilphCo3F', 23, 12, [mon()]);
  setNoBattles(true);
  await stepIntoPad('up');
  setNoNpcFacePlayer(true); // EnterMap clears it too (home/overworld.asm:35)
  await finishPad();
  expect([noBattles(), isNoNpcFacePlayer()]).toEqual([false, false]);

  const fetchJson = globalThis.fetch.bind(globalThis);
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => String(input) === 'maps/SilphCo11F.json'
    ? Promise.resolve(new Response('', { status: 404, statusText: 'Not Found' })) : fetchJson(input, init));
  host.playerParty.length = 0;
  const failed = FAILED_PADS[0]!;
  const [dx, dy] = DELTA[failed.direction];
  await world(failed.map, failed.x - dx, failed.y - dy, [mon()]);
  setNoBattles(true);
  await stepIntoPad(failed.direction); await finishPad();
  expect(noBattles()).toBe(true);

  host.playerParty.length = 0;
  await world('SilphCo4F', 26, 1, [mon()]);
  setNoBattles(true);
  for (let frame = 0; frame < 500 && host.gameMap.mapData?.name !== 'SilphCo5F'; frame++) await service(['up']);
  expect(host.gameMap.mapData?.name).toBe('SilphCo5F');
  expect(noBattles()).toBe(true);
});

it('uses the 7F and 11F pads in both directions through live main.ts', async () => {
  const forward = { map: 'SilphCo7F', x: 5, y: 7, direction: 'right' as const,
    destination: 'SilphCo11F', destX: 3, destY: 2 };
  await enterFromSide(forward); await finishPad();
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, joyIgnore(), getActiveScript()])
    .toEqual(['SilphCo11F', 3, 2, 'none', null]);
  await stepOne('up');
  const backward = { map: 'SilphCo11F', x: 3, y: 2, direction: 'down' as const,
    destination: 'SilphCo7F', destX: 5, destY: 7 };
  await enterFromSide(backward); await finishPad();
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, joyIgnore(), getActiveScript()])
    .toEqual(['SilphCo7F', 5, 7, 'none', null]);
});
