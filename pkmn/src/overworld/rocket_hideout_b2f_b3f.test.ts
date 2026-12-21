import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { MapData } from '../core';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { SFX_IDS } from '../audio/sound_ids';
import * as audio from '../audio';
import { getMapMusic } from '../main';
import { chooseBattleTransition, getBattleTransitionData } from './battle_transition_choice';
import { hasFlag } from '../events';
import { EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { getMapPalette } from '../renderer/palettes';
import { captureSpriteDraws, getActivePalette, getLoadedRawImageData, getPaletteColors } from '../renderer';
import { decodeRle } from './simulated_joypad';
import { sightOf, TRAINER_MAPS } from './map_trainers';
import { trainerEngages } from './trainer_sight';
import { getActiveScript } from '../script/script_controller';
import { tileBytesFromGrayscale } from './tile_animation';
import { frameNow, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';

const mapData = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & {
  writeSave(): void;
  loadSavedGame(): Promise<void>;
  beginEscapeRope(): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  defeatedTrainers: Set<string>;
};
const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => { values.clear(); },
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: storage });
  return storage;
});

const allButtons = ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select'] as const;

function tilePixels(bytes: Uint8Array): Uint8ClampedArray {
  const palette = getPaletteColors(getActivePalette());
  const pixels = new Uint8ClampedArray(8 * 8 * 4);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const bit = 7 - x;
    const shade = ((bytes[y * 2 + 1] >>> bit) & 1) * 2 + ((bytes[y * 2] >>> bit) & 1);
    const [r, g, b] = palette[shade];
    const offset = (y * 8 + x) * 4;
    pixels.set([r, g, b, 255], offset);
  }
  return pixels;
}

function renderedTile(tileId: number): Uint8ClampedArray {
  const canvas = host.gameMap.tileset!;
  const tilesPerRow = canvas.width / 8;
  return canvas.getContext('2d')!.getImageData((tileId % tilesPerRow) * 8, Math.floor(tileId / tilesPerRow) * 8, 8, 8).data;
}

function screenTilePixels(tileX: number, tileY: number): Uint8ClampedArray {
  const x = tileX * 8 - host.player.getCameraX();
  const y = tileY * 8 - host.player.getCameraY();
  output.getContext()!.clearRect(0, 0, output.width, output.height);
  host.gameMap.render(host.player.getCameraX(), host.player.getCameraY());
  return output.getContext()!.getImageData(x, y, 8, 8).data;
}

beforeAll(async () => { await loadMainBattleRig(); });
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });
afterEach(() => vi.restoreAllMocks());

async function collectItem(mapName: string, x: number, y: number, item: string): Promise<void> {
  const count = host.bag.getCount(item);
  await world(mapName, x, y + 1, []);
  host.player.direction = 'up';
  for (let frame = 0; frame < 2000 && host.bag.getCount(item) === count; frame++) {
    tick(frameNow() % 4 < 2 ? ['a'] : []);
    await Promise.resolve();
  }
  expect(host.bag.getCount(item), `${mapName} ${item}`).toBe(count + 1);
  for (let frame = 0; frame < 2000 && (host.state !== 'overworld' || getActiveScript()); frame++) {
    tick(frameNow() % 4 < 2 ? ['a'] : []);
    await Promise.resolve();
  }
  expect([host.state, getActiveScript()]).toEqual(['overworld', null]);
}

describe('D4 checkpoint-05 Rocket Hideout B2F and B3F', () => {
  it('extracts the new floors as FACILITY maps with the trainer and object counts', async () => {
    expect([EXTRACTABLE_MAPS.RocketHideoutB2F, EXTRACTABLE_MAPS.RocketHideoutB3F]).toEqual([0xc8, 0xc9]);
    const b2 = mapData('RocketHideoutB2F'), b3 = mapData('RocketHideoutB3F');
    expect([b2.width, b2.height, b2.tileset, b2.borderBlock]).toEqual([15, 14, 'FACILITY', 0x2e]);
    expect(b2.warps).toEqual([
      { x: 27, y: 8, destMap: 'RocketHideoutB1F', destWarpId: 0 },
      { x: 21, y: 8, destMap: 'RocketHideoutB3F', destWarpId: 0 },
      { x: 24, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 0 },
      { x: 21, y: 22, destMap: 'RocketHideoutB1F', destWarpId: 3 },
      { x: 25, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 1 },
    ]);
    expect(b2.npcs.map(npc => [npc.id, npc.x, npc.y, npc.trainerParty, npc.sightRange, npc.item])).toEqual([
      ['rocket', 20, 12, 12, 4, undefined], ['moon_stone', 1, 11, undefined, undefined, 'MOON_STONE'],
      ['nugget', 16, 8, undefined, undefined, 'NUGGET'], ['tm_horn_drill', 6, 12, undefined, undefined, 'TM07'],
      ['super_potion', 3, 21, undefined, undefined, 'SUPER_POTION'],
    ]);
    expect([b3.width, b3.height, b3.tileset, b3.borderBlock]).toEqual([15, 14, 'FACILITY', 0x2e]);
    expect(b3.warps).toEqual([
      { x: 25, y: 6, destMap: 'RocketHideoutB2F', destWarpId: 1 },
      { x: 19, y: 18, destMap: 'RocketHideoutB4F', destWarpId: 0 },
    ]);
    expect(b3.npcs.map(npc => [npc.id, npc.x, npc.y, npc.trainerParty, npc.sightRange, npc.item])).toEqual([
      ['rocket1', 10, 22, 13, 2, undefined], ['rocket2', 26, 12, 14, 4, undefined],
      ['tm_double_edge', 26, 17, undefined, undefined, 'TM10'],
      ['rare_candy', 20, 14, undefined, undefined, 'RARE_CANDY'],
    ]);
    expect(b3.hiddenEvents).toEqual([
      { x: 27, y: 17, item: 'NUGGET', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B3F_NUGGET' },
    ]);
    expect(getMapMusic('RocketHideoutB2F')).toBe('dungeon1');
    expect(getMapMusic('RocketHideoutB3F')).toBe('dungeon1');
    expect(getMapPalette('RocketHideoutB2F')).toBe('CELADON');
    expect(getMapPalette('RocketHideoutB3F')).toBe('CELADON');
    expect(TRAINER_MAPS.has('RocketHideoutB2F')).toBe(true);
    expect(TRAINER_MAPS.has('RocketHideoutB3F')).toBe(true);
    const transitions = getBattleTransitionData();
    expect([transitions.mapIds.RocketHideoutB2F, transitions.mapIds.RocketHideoutB3F]).toEqual([0xc8, 0xc9]);
    expect([0xc8, 0xc9].map(mapId => chooseBattleTransition({ opponentIsTrainer: true,
      enemyLevel: 20, leadLevel: 100, mapId }).id)).toEqual([1, 1]); // Both are non-dungeon trainer transitions.

    await world('RocketHideoutB2F', 8, 12, []);
    expect([host.gameMap.width, host.gameMap.height, host.gameMap.mapData?.tileset,
      host.gameMap.usesFunction2CarpetCheck(), host.overworldDeps().npcs.filter(npc => npc.data.trainerParty !== undefined).length])
      .toEqual([15, 14, 'FACILITY', true, 1]);
    await world('RocketHideoutB3F', 8, 12, []);
    expect([host.gameMap.width, host.gameMap.height, host.gameMap.mapData?.tileset,
      host.gameMap.usesFunction2CarpetCheck(), host.overworldDeps().npcs.filter(npc => npc.data.trainerParty !== undefined).length])
      .toEqual([15, 14, 'FACILITY', false, 2]);
  });

  it('starts a one-step spinner from the map script and finishes without physical input', async () => {
    const { banks } = audio.getBattleAudioEngines();
    const sounds: { id: number; bank: number }[] = [];
    const playSound = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      if (id === SFX_IDS.arrow_tiles) sounds.push({ id, bank: banks.audioBank });
      return playSound(id);
    });
    await world('RocketHideoutB2F', 8, 12, []); // RocketHideout2ArrowMovement8: PAD_UP x1.
    host.player.direction = 'down';
    await audio.playMusic('dungeon1');
    const rocket = host.overworldDeps().npcs.find(npc => npc.data.trainerClass)!;
    rocket.x = host.player.x;
    rocket.y = host.player.y + 64;
    rocket.direction = 'up';
    rocket.showStandingImage('up');
    let arrowTicks = 0;
    const facingTicks: string[] = [];
    const spinnerArrowTick = host.player.spinnerArrowTick.bind(host.player);
    vi.spyOn(host.player, 'spinnerArrowTick').mockImplementation((gameMap, movementPass) => {
      arrowTicks++;
      spinnerArrowTick(gameMap, movementPass);
      facingTicks.push(host.player.spinnerImageDirection);
    });
    const beforeSteps = host.player.stepsCompleted;
    const frames: number[] = [];
    let lastFrame = frameNow();
    for (let count = 0; count < 500 && host.player.stepsCompleted === beforeSteps; count++) {
      tick([...allButtons]);
      await Promise.resolve();
    }
    frames.push(frameNow() - lastFrame);
    expect(host.ow.seenByTrainer).toBe(false); // The seeded Rocket was in sight only before the final UP step.
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction, host.state]).toEqual([8, 11, 'up', 'overworld']);
    expect(host.player.spinnerImageDirection).toBe('right');
    expect([host.player.isSpinning, host.player.spinnerDone, host.player.isSpinnerCompletionPass, host.player.isSpinnerFlagSet])
      .toEqual([true, true, false, true]);
    const completionStates: boolean[] = [];
    const runCompletionPass = host.player.runSpinnerCompletionPass.bind(host.player);
    vi.spyOn(host.player, 'runSpinnerCompletionPass').mockImplementation(update => {
      completionStates.push(host.player.isSpinnerFlagSet);
      runCompletionPass(update);
      completionStates.push(host.player.isSpinnerFlagSet);
    });
    for (let count = 0; count < 10 && (host.player.isSpinning || host.player.isSpinnerCompletionPass); count++) {
      tick([...allButtons]);
      await Promise.resolve();
    }
    expect(host.player.isSpinning).toBe(false);
    expect(completionStates).toEqual([false, false]);
    expect(host.player.isSpinnerCompletionPass).toBe(false);
    const completedImage = captureSpriteDraws(() => host.player.render(host.player.getCameraX(), host.player.getCameraY()))[0];
    expect([host.player.direction, completedImage?.frameY, completedImage?.flipX]).toEqual(['up', 16, false]);
    expect(sounds).toEqual([{ id: SFX_IDS.arrow_tiles, bank: 0x1f }]);
    expect([frames, arrowTicks, facingTicks]).toEqual([[44], 7, ['left', 'up', 'right', 'down', 'left', 'up', 'right']]);
    await step('right');
    expect([host.player.mapStepX, host.player.mapStepY, host.player.stepsCompleted - beforeSteps]).toEqual([9, 11, 2]);
  });

  it('reads Movement3 backwards through the real loop, showing the right tiles, facing and pace', async () => {
    const { banks } = audio.getBattleAudioEngines();
    const sounds: { id: number; bank: number }[] = [];
    const playSound = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      if (id === SFX_IDS.arrow_tiles) sounds.push({ id, bank: banks.audioBank });
      return playSound(id);
    });
    await world('RocketHideoutB2F', 4, 15, []); // ASM Movement3 stores UP x4; RIGHT x4.
    host.player.direction = 'down';
    await audio.playMusic('dungeon1');
    const startFrame = frameNow();
    const firstStep = host.player.stepsCompleted;
    const completedSquares: [number, number][] = [];
    const framesPerStep: number[] = [];
    const facingTicks: { index: number; direction: string }[] = [];
    let latestFrame = startFrame;
    let oddPixels: Uint8ClampedArray[] | null = null;
    let evenPixels: Uint8ClampedArray[] | null = null;
    let oddScreenPixels: Uint8ClampedArray | null = null;
    let evenScreenPixels: Uint8ClampedArray | null = null;
    let pendingScreenCapture: 'odd' | 'even' | null = null;
    let indexSevenTicks = 0;
    let playerImage: { frameY: number; flipX: boolean } | null = null;
    let capturedFacing: string | null = null;
    const walkFramesDuringSpin: number[] = [];
    const movingLoadFrames: number[] = [];
    const movementUpdateFrames: number[] = [];

    const spinnerArrowTick = host.player.spinnerArrowTick.bind(host.player);
    vi.spyOn(host.player, 'spinnerArrowTick').mockImplementation((gameMap, movementPass) => {
      const index = host.player.spinnerIndex;
      spinnerArrowTick(gameMap, movementPass);
      if (movementPass) movingLoadFrames.push(frameNow());
      facingTicks.push({ index, direction: host.player.spinnerImageDirection });
      if (index === 7 && oddPixels === null) oddPixels = [32, 33, 48, 49].map(renderedTile);
      if (index === 6 && evenPixels === null) evenPixels = [32, 33, 48, 49].map(renderedTile);
      if (index === 7 && ++indexSevenTicks === 7) pendingScreenCapture = 'odd';
      if (index === 6 && evenScreenPixels === null) pendingScreenCapture = 'even';
    });
    const playerUpdate = host.player.update.bind(host.player);
    vi.spyOn(host.player, 'update').mockImplementation((...args) => {
      if (host.player.isSpinning && host.player.isMoving) movementUpdateFrames.push(frameNow());
      playerUpdate(...args);
    });

    const expectedSquares: [number, number][] = [
      [5, 15], [6, 15], [7, 15], [8, 15], [8, 14], [8, 13], [8, 12], [8, 11],
    ];
    for (let stepIndex = 0; stepIndex < expectedSquares.length; stepIndex++) {
      const targetStep = firstStep + stepIndex + 1;
      for (let frame = 0; frame < 700 && host.player.stepsCompleted < targetStep; frame++) {
        tick([...allButtons]);
        await Promise.resolve();
        if (host.player.isSpinning) walkFramesDuringSpin.push(host.player.walkingAnimationFrame);
        if (pendingScreenCapture) {
          if (pendingScreenCapture === 'odd' && oddScreenPixels === null) oddScreenPixels = screenTilePixels(8, 30);
          if (pendingScreenCapture === 'even' && evenScreenPixels === null) evenScreenPixels = screenTilePixels(8, 30);
          pendingScreenCapture = null;
        }
        if (!playerImage && facingTicks.length >= 5) {
          const playerDraw = captureSpriteDraws(() => host.player.render(host.player.getCameraX(), host.player.getCameraY()))[0];
          capturedFacing = host.player.spinnerImageDirection;
          if (playerDraw) playerImage = { frameY: playerDraw.frameY, flipX: playerDraw.flipX };
        }
      }
      expect(host.player.stepsCompleted).toBe(targetStep);
      completedSquares.push([host.player.mapStepX, host.player.mapStepY]);
      framesPerStep.push(frameNow() - latestFrame);
      latestFrame = frameNow();
    }
    for (let frame = 0; frame < 10 && (host.player.isSpinning || host.player.isSpinnerCompletionPass); frame++) {
      tick([...allButtons]);
      await Promise.resolve();
    }

    expect(completedSquares).toEqual(expectedSquares);
    expect(framesPerStep).toEqual([44, 48, 48, 48, 48, 48, 48, 48]);
    expect(frameNow() - latestFrame).toBe(2); // the final zero-input pass.
    expect(sounds).toEqual([{ id: SFX_IDS.arrow_tiles, bank: 0x1f }]);
    expect(facingTicks).toHaveLength(63); // 56 moving loads plus seven standing script loads.
    expect(movingLoadFrames).toHaveLength(56);
    expect(movementUpdateFrames).toHaveLength(56);
    expect(movementUpdateFrames.map((frame, index) => frame - movingLoadFrames[index])).toEqual(Array(56).fill(4));
    expect(new Set(walkFramesDuringSpin).size).toBe(1);
    expect(facingTicks.slice(0, 7).map(tick => tick.direction)).toEqual([
      'left', 'up', 'right', 'down', 'left', 'up', 'right',
    ]);
    expect(facingTicks[7]).toEqual({ index: 7, direction: 'down' });
    expect(facingTicks[8]).toEqual({ index: 6, direction: 'left' });

    const animationTiles = getLoadedRawImageData('/gfx/overworld/spinners.png');
    const facilityTiles = getLoadedRawImageData('/gfx/tilesets/facility.png');
    expect(oddPixels).not.toBeNull();
    expect(evenPixels).not.toBeNull();
    expect(oddPixels!.map(pixels => [...pixels])).toEqual([0, 1, 2, 3]
      .map(tile => [...tilePixels(tileBytesFromGrayscale(animationTiles, tile))]));
    expect(evenPixels!.map(pixels => [...pixels])).toEqual([32, 33, 48, 49]
      .map(tile => [...tilePixels(tileBytesFromGrayscale(facilityTiles, tile))]));
    expect(oddScreenPixels).not.toBeNull();
    expect(evenScreenPixels).not.toBeNull();
    expect([...oddScreenPixels!]).toEqual([...tilePixels(tileBytesFromGrayscale(animationTiles, 3))]);
    expect([...evenScreenPixels!]).toEqual([...tilePixels(tileBytesFromGrayscale(facilityTiles, 49))]);
    expect([...renderedTile(32)]).toEqual([...tilePixels(tileBytesFromGrayscale(facilityTiles, 32))]);

    expect(playerImage).not.toBeNull();
    expect(playerImage!.frameY).toBe(({ down: 0, up: 16, left: 32, right: 32 } as const)[capturedFacing as 'down' | 'up' | 'left' | 'right']);
    expect(host.player.isSpinning).toBe(false);
  });

  it('copies the player facing into Pikachu’s visible image while walking onto a spinner', async () => {
    await world('RocketHideoutB2F', 3, 15, [mon()]);
    const spinCopyFlags: boolean[] = [];
    const copyFacing = host.pikachuFollower.copyPlayerFacingWhileSpinning.bind(host.pikachuFollower);
    vi.spyOn(host.pikachuFollower, 'copyPlayerFacingWhileSpinning').mockImplementation(direction => {
      spinCopyFlags.push(host.player.isSpinning);
      copyFacing(direction);
    });
    const startStep = host.player.stepsCompleted;
    for (let frame = 0; frame < 500 && !host.player.isSpinning; frame++) {
      tick(['right']);
      await Promise.resolve();
    }
    expect([host.player.mapStepX, host.player.mapStepY, host.player.stepsCompleted - startStep, host.player.isSpinning])
      .toEqual([4, 15, 1, true]);
    for (let frame = 0; frame < 700 && host.player.isSpinning &&
        (host.player.spinnerImageDirection === host.player.direction ||
          host.pikachuFollower.direction !== host.player.spinnerImageDirection); frame++) {
      tick([...allButtons]);
      await Promise.resolve();
    }
    expect(host.player.isSpinning).toBe(true);
    expect(host.player.spinnerImageDirection).not.toBe(host.player.direction);
    expect(host.pikachuFollower.visible).toBe(true);
    expect(host.pikachuFollower.imageVisible).toBe(true);
    expect(spinCopyFlags).toContain(true);
    expect(host.pikachuFollower.direction).toBe(host.player.spinnerImageDirection);
    const image = captureSpriteDraws(() => host.pikachuFollower.render(host.player.getCameraX(), host.player.getCameraY()))[0];
    expect(image).toBeDefined();
    expect(image!.frameY).toBe(({ down: 0, up: 16, left: 32, right: 32 } as const)[host.player.spinnerImageDirection]);
    expect(image!.flipX).toBe(host.player.spinnerImageDirection === 'right');
  });

  it('does not run Rocket sight checks on the intermediate spinner script passes', async () => {
    await world('RocketHideoutB2F', 4, 15, []); // Movement3 begins RIGHT x4, then UP x4.
    const rocket = host.overworldDeps().npcs.find(npc => npc.data.trainerClass)!;
    rocket.x = 5 * 16;
    rocket.y = 12 * 16;
    rocket.direction = 'down';
    rocket.restForScript('down');
    rocket.showStandingImage('down');
    const firstStep = host.player.stepsCompleted;
    for (let frame = 0; frame < 800 && host.player.stepsCompleted === firstStep; frame++) {
      tick([...allButtons]);
      await Promise.resolve();
    }
    expect(trainerEngages(sightOf(rocket, host.player, host.overworldDeps().npcs.indexOf(rocket) + 1)!)).toBe(true);
    for (let frame = 0; frame < 20; frame++) { tick([...allButtons]); await Promise.resolve(); }
    expect([host.player.mapStepX, host.player.mapStepY, host.player.isSpinning,
      host.ow.seenByTrainer, host.state]).toEqual([5, 15, true, false, 'overworld']);
  });

  it('shows that no ROM spinner route ends on another arrow square', async () => {
    for (const mapName of ['RocketHideoutB2F', 'RocketHideoutB3F'] as const) {
      const data = mapData(mapName);
      await world(mapName, 2, 2, []);
      const arrowStarts = new Set((JSON.parse(readFileSync('data/spinner_arrows.json', 'utf8'))
        .maps[mapName].arrows as { x: number; y: number }[]).map(row => `${row.x},${row.y}`));
      const chains: string[] = [];
      const endpoints = new Set<string>();
      for (const row of JSON.parse(readFileSync('data/spinner_arrows.json', 'utf8')).maps[mapName].arrows as
        { x: number; y: number }[]) {
        const list = host.gameMap.getSpinnerMovementAt(row.x, row.y);
        expect(list, `${mapName} ${row.x},${row.y}`).not.toBeNull();
        const route = decodeRle(list!).entries.slice(0, -1).reverse();
        let x = row.x, y = row.y;
        for (const input of route) {
          if (input === 0x10) x++;
          else if (input === 0x20) x--;
          else if (input === 0x40) y--;
          else if (input === 0x80) y++;
        }
        endpoints.add(`${x},${y}`);
        if (arrowStarts.has(`${x},${y}`)) chains.push(`${row.x},${row.y}->${x},${y}`);
      }
      expect(chains, `${mapName} natural chained spinners`).toEqual([]);
      const rocketSightSquares = mapName === 'RocketHideoutB2F'
        ? ['20,13', '20,14', '20,15', '20,16']
        : ['11,22', '12,22', '26,8', '26,9', '26,10', '26,11'];
      expect(rocketSightSquares.filter(square => endpoints.has(square)), `${mapName} spinner-end sight squares`).toEqual([]);
      expect(data.width).toBe(15);
    }
  });

  it.each([
    { map: 'RocketHideoutB2F', id: 'rocket', range: 4, at: [20, 15] as const, beyond: [20, 16] as const, party: 13 },
    { map: 'RocketHideoutB3F', id: 'rocket1', range: 2, at: [12, 22] as const, beyond: [13, 22] as const, party: 14 },
    { map: 'RocketHideoutB3F', id: 'rocket2', range: 4, at: [26, 8] as const, beyond: [26, 7] as const, party: 15 },
  ])('$map $id spots at $range steps and not one step beyond', async ({ map, id, range, at, beyond, party }) => {
    await world(map, beyond[0], beyond[1], [mon(6, 100)]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = npc.data.id !== id;
    for (let frame = 0; frame < 80; frame++) { tick(); await Promise.resolve(); }
    expect(host.state).toBe('overworld');

    resetMainBattleRig();
    await world(map, at[0], at[1], [mon(6, 100)]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = npc.data.id !== id;
    for (let frame = 0; frame < 5000 && host.state !== 'battle'; frame++) {
      tick(frameNow() % 4 < 2 ? ['a'] : []);
      await Promise.resolve();
    }
    expect(host.state).toBe('battle');
    expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass('ROCKET')!.id + 200);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(party);
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === id)?.data.sightRange).toBe(range);
  });

  it.each([
    { source: 'RocketHideoutB2F', x: 27, fromY: 9, direction: 'up' as const, destination: 'RocketHideoutB1F' },
    { source: 'RocketHideoutB2F', x: 27, fromY: 7, direction: 'down' as const, destination: 'RocketHideoutB1F' },
    { source: 'RocketHideoutB2F', x: 21, fromY: 9, direction: 'up' as const, destination: 'RocketHideoutB3F' },
    { source: 'RocketHideoutB2F', x: 21, fromY: 7, direction: 'down' as const, destination: 'RocketHideoutB3F' },
    { source: 'RocketHideoutB2F', x: 21, fromY: 23, direction: 'up' as const, destination: 'RocketHideoutB1F' },
    { source: 'RocketHideoutB2F', x: 21, fromY: 21, direction: 'down' as const, destination: 'RocketHideoutB1F' },
    { source: 'RocketHideoutB3F', x: 25, fromY: 7, direction: 'up' as const, destination: 'RocketHideoutB2F' },
    { source: 'RocketHideoutB3F', x: 25, fromY: 5, direction: 'down' as const, destination: 'RocketHideoutB2F' },
    { source: 'RocketHideoutB2F', x: 24, fromY: 18, direction: 'down' as const, destination: 'RocketHideoutElevator' },
    { source: 'RocketHideoutB2F', x: 25, fromY: 18, direction: 'down' as const, destination: 'RocketHideoutElevator' },
    { source: 'RocketHideoutB3F', x: 19, fromY: 19, direction: 'up' as const, destination: 'RocketHideoutB4F' },
  ])('warps from $source through $direction to $destination', async ({ source, x, fromY, direction, destination }) => {
    await world(source, x, fromY, [mon()]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = true;
    await step(direction);
    expect(host.gameMap.mapData?.name).toBe(destination);
    expect(getMapMusic(host.gameMap.mapData!.name)).toBe('dungeon1');
  });

  it('routes both B2F elevator doors to the elevator and B3F lower stair to B4F', async () => {
    for (const [map, x, y] of [
      ['RocketHideoutB2F', 24, 19], ['RocketHideoutB2F', 25, 19], ['RocketHideoutB3F', 19, 18],
    ] as const) {
      await world(map, 10, 10, []);
      const warp = mapData(map).warps!.find(row => row.x === x && row.y === y)!;
      const destination = map === 'RocketHideoutB3F' ? 'RocketHideoutB4F' : 'RocketHideoutElevator';
      expect(warp.destMap).toBe(destination);
      await live.handleWarpLoad(warp.destMap, warp.destWarpId);
      await host.finishFade();
      expect(host.gameMap.mapData?.name).toBe(destination);
      expect(host.state).toBe('overworld');
    }
  });

  it('collects all Rocket Hideout items, saves both floors and their flags, then continues them', async () => {
    await collectItem('RocketHideoutB2F', 1, 11, 'MOON_STONE');
    await collectItem('RocketHideoutB2F', 16, 8, 'NUGGET');
    await collectItem('RocketHideoutB2F', 6, 12, 'TM07');
    await collectItem('RocketHideoutB2F', 3, 21, 'SUPER_POTION');
    await collectItem('RocketHideoutB3F', 26, 17, 'TM10');
    await collectItem('RocketHideoutB3F', 20, 14, 'RARE_CANDY');

    await world('RocketHideoutB3F', 27, 18, []);
    host.player.direction = 'up';
    for (let frame = 0; frame < 2000 && !hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B3F_NUGGET'); frame++) {
      tick(frameNow() % 4 < 2 ? ['a'] : []);
      await Promise.resolve();
    }
    expect([host.bag.getCount('NUGGET'), hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B3F_NUGGET')]).toEqual([2, true]);
    for (let frame = 0; frame < 2000 && (host.state !== 'overworld' || getActiveScript()); frame++) {
      tick(frameNow() % 4 < 2 ? ['a'] : []);
      await Promise.resolve();
    }

    live.defeatedTrainers.add('RocketHideoutB2F:rocket');
    live.defeatedTrainers.add('RocketHideoutB3F:rocket1');
    live.defeatedTrainers.add('RocketHideoutB3F:rocket2');
    live.writeSave();
    host.reset();
    await live.loadSavedGame();
    expect([host.gameMap.mapData?.name, host.bag.getCount('MOON_STONE'), host.bag.getCount('NUGGET'),
      host.bag.getCount('TM07'), host.bag.getCount('SUPER_POTION'), host.bag.getCount('TM10'),
      host.bag.getCount('RARE_CANDY'), hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B3F_NUGGET')])
      .toEqual(['RocketHideoutB3F', 1, 2, 1, 1, 1, 1, true]);
    expect(host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).every(npc => npc.data.defeated)).toBe(true);
  });

  it('uses Escape Rope from B3F to the saved last blackout warp', async () => {
    await world('CeladonCity', 28, 20, [mon()]);
    live.lastBlackoutWarp = { destMap: 'CeladonCity', destWarpId: 0 };
    await world('RocketHideoutB3F', 10, 10, []);
    live.beginEscapeRope();
    for (let frame = 0; frame < 1500 && host.state !== 'overworld'; frame++) {
      tick(); await Promise.resolve();
    }
    expect([host.state, host.gameMap.mapData?.name]).toEqual(['overworld', 'CeladonCity']);
  });
});
