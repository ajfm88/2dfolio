import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { ELEVATORS, ELEVATOR_ANNOUNCEMENT_ID, ElevatorShake, renderElevatorScene } from './elevator';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';
import { getListScrollOffset, getCurrentMenuItem, setListScrollOffset, setCurrentMenuItem } from '../list_state';
import { getNoTextDelay } from '../text/text_flags';
import { getActiveScript } from '../script/script_controller';
import * as audio from '../audio';
import * as renderer from '../renderer';
import { MusicEngine } from '../audio/music_engine';
import { MUSIC_IDS } from '../audio/sound_ids';

const FLOOR_NAMES = ['CeladonMart1F', 'CeladonMart2F', 'CeladonMart3F', 'CeladonMart4F', 'CeladonMart5F'] as const;
const FLOOR_WARP_IDS = [5, 2, 2, 2, 2] as const;
const mapData = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;

beforeAll(async () => { await loadMainBattleRig(); });
beforeEach(() => { resetMainBattleRig(); });
afterEach(() => { vi.restoreAllMocks(); setListScrollOffset(0); setCurrentMenuItem(0); });

async function frames(count: number, held: Parameters<typeof tick>[0] = []): Promise<void> {
  for (let i = 0; i < count; i++) { tick(held); await Promise.resolve(); }
}

async function tapUntil(button: 'a' | 'b' | 'down', done: () => boolean, limit = 60): Promise<void> {
  for (let attempt = 0; attempt < limit && !done(); attempt++) {
    await frames(1, [button]);
    await frames(4);
  }
  expect(done(), `button ${button} did not reach its menu result`).toBe(true);
}

async function startElevatorPanel(sourceFloor = 'CeladonMart1F', savedOffset?: number): Promise<void> {
  await world(sourceFloor, 1, 2, [mon()]);
  host.player.direction = 'up';
  await step('up'); // Enter on foot and land on the elevator mat.
  await step('up');
  await step('right');
  await step('right');
  await step('up');
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
    .toEqual(['CeladonMartElevator', 3, 1]);
  if (savedOffset !== undefined) setListScrollOffset(savedOffset);
  host.player.direction = 'up';
  await tapUntil('a', () => getActiveScript() !== null);
  for (let i = 0; i < 40 && !getNoTextDelay(); i++) await frames(1);
  expect(getNoTextDelay()).toBe(true);
  await frames(20); // ListMenu's open and first print delays.
}

async function finishElevatorShake(): Promise<void> {
  for (let i = 0; i < 1800 && (host.state !== 'overworld' || host.ow.elevatorShakeArmed || getActiveScript() !== null); i++) await frames(1);
  expect(host.state).toBe('overworld');
  expect(host.ow.elevatorShakeArmed).toBe(false);
  expect(getActiveScript()).toBeNull();
}

describe('D3 checkpoint-05 Celadon Dept Store elevator', () => {
  it('pins both mutable mats and the five data rows used by the shared elevator module', () => {
    const elevator = ELEVATORS.CeladonMartElevator!;
    expect(elevator.matWarpIndices).toEqual([0, 1]);
    expect(elevator.floors.map(floor => [floor.label, floor.destination.destMap, floor.destination.destWarpId]))
      .toEqual([
        ['1F', 'CeladonMart1F', 5], ['2F', 'CeladonMart2F', 2], ['3F', 'CeladonMart3F', 2],
        ['4F', 'CeladonMart4F', 2], ['5F', 'CeladonMart5F', 2],
      ]);
    expect(mapData('CeladonMartElevator').warps).toEqual([
      { x: 1, y: 3, destMap: 'CeladonMart1F', destWarpId: 5 },
      { x: 2, y: 3, destMap: 'CeladonMart1F', destWarpId: 5 },
    ]);
    expect(mapData('CeladonMartElevator')).toMatchObject({ width: 2, height: 2, tileset: 'LOBBY', borderBlock: 15,
      signs: [{ textId: 1, x: 3, y: 0, text: 'Which floor do\nyou want?' }], npcs: [] });
  });

  it.each(FLOOR_NAMES.map((name, index) => [name, index] as const))(
    'walks into and out of %s on foot with Pikachu, preserving the source door and song', async (name, index) => {
      const starts: number[] = [];
      const originalPlay = MusicEngine.prototype.play;
      vi.spyOn(MusicEngine.prototype, 'play').mockImplementation(function (this: MusicEngine, song) {
        starts.push(song.channels.length); return originalPlay.call(this, song);
      });
      await audio.preloadMusic('pokecenter');
      await world(name, 1, 2, [mon()]);
      await frames(90);
      const startsBeforeEntry = starts.length;
      const cachedSourceWarps = structuredClone(mapData(name).warps);
      host.player.direction = 'up';
      await step('up');
      expect(host.gameMap.mapData?.name).toBe('CeladonMartElevator');
      expect(host.pikachuFollower.visible).toBe(true);
      expect(host.ow.warpOrigin).toEqual({ mapName: name, warpId: FLOOR_WARP_IDS[index] });
      expect(host.gameMap.getWarpByIndex(0)).toMatchObject({ destMap: name, destWarpId: FLOOR_WARP_IDS[index] });
      expect(host.gameMap.getWarpByIndex(1)).toMatchObject({ destMap: name, destWarpId: FLOOR_WARP_IDS[index] });
      expect(host.gameMap.mapData?.warps).toEqual(mapData('CeladonMartElevator').warps);
      await step('down');
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
        .toEqual([name, 1, 2]);
      expect(host.pikachuFollower.visible).toBe(true);
      expect(mapData(name).warps).toEqual(cachedSourceWarps);
      expect(starts).toHaveLength(startsBeforeEntry);
    },
  );

  it.each(FLOOR_NAMES.map((name, index) => [name, index] as const))(
    'opens at 1F and selects %s with the panel buttons', async (name, index) => {
      await startElevatorPanel();
      expect(ELEVATORS.CeladonMartElevator!.floors.map(floor => floor.label)).toEqual(['1F', '2F', '3F', '4F', '5F']);
      expect([getCurrentMenuItem(), getListScrollOffset()]).toEqual([0, 0]);
      for (let row = 0; row < index; row++) {
        await tapUntil('down', () => getListScrollOffset() + getCurrentMenuItem() === row + 1);
      }
      const playerPosition = [host.player.x, host.player.y];
      const pikachuPosition = [host.pikachuFollower.x, host.pikachuFollower.y];
      const cachedWarps = structuredClone(host.gameMap.mapData!.warps);
      const playMusicSfx = audio.playMusicSfx;
      const banks = audio.getBattleAudioEngines().banks;
      const playDefaultMusic = vi.spyOn(banks, 'playDefaultMusic');
      let collisionStarts = 0;
      let announcementAt = -1;
      vi.spyOn(audio, 'playMusicSfx').mockImplementation(soundName => {
        if (soundName === 'collision') collisionStarts++;
        if (soundName === 'safari_zone_pa') announcementAt = frameNow();
        return playMusicSfx(soundName);
      });
      await tapUntil('a', () => host.ow.elevatorShakeArmed);
      expect(host.gameMap.getWarpByIndex(0)).toEqual({ ...cachedWarps[0]!, ...ELEVATORS.CeladonMartElevator!.floors[index]!.destination });
      expect(host.gameMap.getWarpByIndex(1)).toEqual({ ...cachedWarps[1]!, ...ELEVATORS.CeladonMartElevator!.floors[index]!.destination });
      await finishElevatorShake();
      expect(announcementAt).toBeGreaterThanOrEqual(0);
      expect(frameNow() - announcementAt).toBeGreaterThan(0);
      expect(audio.channelSoundId(5)).not.toBe(ELEVATOR_ANNOUNCEMENT_ID);
      expect(collisionStarts).toBe(100);
      expect(playDefaultMusic).toHaveBeenCalledWith(MUSIC_IDS.pokecenter);
      expect([host.player.x, host.player.y]).toEqual(playerPosition);
      expect([host.pikachuFollower.x, host.pikachuFollower.y]).toEqual(pikachuPosition);
      expect(host.gameMap.mapData?.warps).toEqual(cachedWarps);
      await step('down');
      await step('left');
      await step('left');
      await step('down');
      expect(host.gameMap.mapData?.name).toBe(name);
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([1, 2]);
    },
  );

  it.each(FLOOR_NAMES.map((name, index) => [name, index] as const))(
    'leaves over the right-hand mat (2,3) to %s after choosing it on the panel', async (name, index) => {
      await startElevatorPanel('CeladonMart3F');
      for (let row = 0; row < index; row++) {
        await tapUntil('down', () => getListScrollOffset() + getCurrentMenuItem() === row + 1);
      }
      await tapUntil('a', () => host.ow.elevatorShakeArmed);
      await finishElevatorShake();
      await step('down');
      await step('left');
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonMartElevator', 2, 2]);
      await step('down'); // Walking down onto (2,3) faces out of the map, so the warp is taken at once.
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([name, 1, 2]);
    },
  );

  it('records walked warps but leaves the prior origin through a connection and whiteout', async () => {
    const prior = { mapName: 'CeladonMart2F', warpId: 2 };
    await world('Route7', 0, 2, [mon()]);
    host.ow.warpOrigin = prior;
    await step('left');
    expect(host.gameMap.mapData?.name).toBe('CeladonCity');
    expect(host.ow.warpOrigin).toEqual(prior);

    const live = host as typeof host & {
      handleBlackoutWarp(): void;
      lastBlackoutWarp: { destMap: string; destWarpId: number };
      readonly blackout: { pending: Promise<void> | null } | null;
    };
    await world('CeladonMart2F', 1, 2, [mon()]);
    host.ow.warpOrigin = prior;
    live.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    for (let frame = 0; frame < 32; frame++) host.gameTick();
    await live.blackout!.pending;
    for (let frame = 0; frame < 20; frame++) host.gameTick();
    await live.blackout!.pending;
    for (let frame = 0; frame < 3; frame++) host.gameTick();
    expect(host.gameMap.mapData?.name).toBe('PalletTown');
    expect(host.ow.warpOrigin).toEqual(prior);
  });

  it.each(['b', 'cancel'] as const)('B or the CANCEL row leaves mats unchanged and restores the bag scroll offset (%s)', async result => {
    await startElevatorPanel('CeladonMart1F', 7);
    const before = [host.gameMap.getWarpByIndex(0), host.gameMap.getWarpByIndex(1)];
    const soundRequests = vi.spyOn(audio, 'playMusicSfx');
    if (result === 'b') await tapUntil('b', () => !getNoTextDelay());
    else {
      for (let row = 0; row < 5; row++)
        await tapUntil('down', () => getListScrollOffset() + getCurrentMenuItem() === row + 1);
      await tapUntil('a', () => !getNoTextDelay());
    }
    await frames(40);
    expect(host.ow.elevatorShakeArmed).toBe(false);
    expect([host.gameMap.getWarpByIndex(0), host.gameMap.getWarpByIndex(1)]).toEqual(before);
    expect(getListScrollOffset()).toBe(7);
    expect(soundRequests.mock.calls.filter(([name]) => name === 'collision')).toEqual([]);
    expect(getActiveScript()).toBeNull();
  });

  it('shakes for nine frames, starts 100 collision sounds two frames apart, announces, updates sprites and restarts music', () => {
    const events: { frame: number; kind: string; name?: string }[] = [];
    let frame = 0, channel5 = 0, announcementAt = -1;
    const shake = new ElevatorShake({
      stopAllMusic: () => events.push({ frame, kind: 'stop' }),
      playMusicSfx: name => {
        events.push({ frame, kind: 'sound', name });
        if (name === 'safari_zone_pa') { channel5 = ELEVATOR_ANNOUNCEMENT_ID; announcementAt = frame; }
        else channel5 = 0xb4;
      },
      channelSoundId: () => { if (announcementAt >= 0 && frame - announcementAt >= 5) channel5 = 0; return channel5; },
      updateSprites: () => events.push({ frame, kind: 'sprites' }),
      playDefaultMusic: () => events.push({ frame, kind: 'defaultMusic' }),
    });
    const shakeOffsets: number[] = [];
    let done = false;
    while (!done && frame < 250) {
      frame++;
      done = shake.tick();
      if (shake.bgScrollY !== (shakeOffsets[shakeOffsets.length - 1] ?? 0)) shakeOffsets.push(shake.bgScrollY);
    }
    const collision = events.filter(event => event.kind === 'sound' && event.name === 'collision');
    expect(events.filter(event => event.kind === 'stop').map(event => event.frame)).toEqual([9, 209]);
    expect(collision).toHaveLength(100);
    expect(collision.slice(0, 4).map(event => event.frame)).toEqual([9, 11, 13, 15]);
    expect(collision.every((event, index) => index === 0 || event.frame - collision[index - 1]!.frame === 2)).toBe(true);
    expect(shakeOffsets).toHaveLength(101);
    expect(shakeOffsets.slice(0, 6)).toEqual([-1, 1, -1, 1, -1, 1]);
    expect(shakeOffsets[shakeOffsets.length - 2]).toBe(1);
    expect(shakeOffsets[shakeOffsets.length - 1]).toBe(0);
    expect(shake.bgScrollY).toBe(0);
    expect(events.filter(event => event.kind === 'sound' && event.name === 'safari_zone_pa')).toHaveLength(1);
    expect(events.slice(-2).map(event => event.kind)).toEqual(['sprites', 'defaultMusic']);
    expect(done).toBe(true);
  });

  it('moves only the background two pixels between opposite shake frames', () => {
    const background: number[][] = [], actors: number[][] = [];
    for (const offset of [-1, 1]) renderElevatorScene(
      (_x, y) => background.push([_x, y]), (_x, y) => actors.push([_x, y]), 12, 44, offset,
    );
    expect(background).toEqual([[12, 43], [12, 45]]);
    expect(actors).toEqual([[12, 44], [12, 44]]);
    expect(Math.abs(background[0]![1]! - background[1]![1]!)).toBe(2);
  });

  it('draws the extracted top and bottom border rows at both shake offsets', async () => {
    await world('CeladonMartElevator', 3, 1, [mon()]);
    const borderBlock = host.gameMap.blockset![15]!;
    const mod4 = (n: number): number => ((n % 4) + 4) % 4;
    const draws: { id: number; x: number; y: number }[] = [];
    vi.spyOn(renderer, 'drawTile').mockImplementation((_tileset, id, x, y) => draws.push({ id, x, y }));

    for (const offset of [-1, 1] as const) {
      draws.length = 0;
      renderElevatorScene((x, y) => host.gameMap.render(x, y), () => {}, 0, 0, offset);
      const top = draws.filter(tile => tile.y < 0 && tile.y + 8 > 0);
      const bottom = draws.filter(tile => tile.y < 144 && tile.y + 8 > 136);
      expect(top.length).toBeGreaterThan(0);
      expect(bottom.length).toBeGreaterThan(0);
      for (const tile of [...top, ...bottom]) {
        const worldX = Math.floor(tile.x / 8);
        const worldY = Math.floor((tile.y + offset) / 8);
        const blockX = Math.floor(worldX / 4), blockY = Math.floor(worldY / 4);
        const blockId = host.gameMap.getBlock(blockX, blockY);
        const localX = worldX - blockX * 4, localY = worldY - blockY * 4;
        expect(tile.id).toBe(host.gameMap.blockset![blockId]![localY * 4 + localX]);
        if (worldX < 0 || worldX >= host.gameMap.width * 4 || worldY < 0 || worldY >= host.gameMap.height * 4) {
          expect(blockId).toBe(15);
          expect(tile.id).toBe(borderBlock[mod4(worldY) * 4 + mod4(worldX)]);
        }
      }
    }
  });

  it('uses the real audio facade PlayMusic request and waits through the bank-$02 announcement', async () => {
    const banks = audio.getBattleAudioEngines().banks;
    const request = vi.spyOn(banks, 'playMusic');
    await audio.playMusicSfx('safari_zone_pa');
    expect(request).toHaveBeenCalledWith({ id: 0xb9, bank: 0x02 });
    expect(audio.channelSoundId(5)).toBe(0xb9);

    let updates = 0;
    while (audio.channelSoundId(5) === 0xb9 && updates < 200) {
      audio.updateMusicCTimes(1);
      updates++;
      if (updates === 20) expect(audio.channelSoundId(5)).toBe(0xb9);
    }
    expect(updates).toBeGreaterThan(20);
    expect(updates).toBeLessThan(200);
    expect(audio.channelSoundId(5)).toBe(0);
  });

  it('clears dynamic mats on a new load and continues from the saved source when an older save has no origin', async () => {
    const previousStorage = globalThis.localStorage;
    const savedValues = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => savedValues.get(key) ?? null,
      setItem: (key: string, value: string) => { savedValues.set(key, value); },
      removeItem: (key: string) => { savedValues.delete(key); },
    });
    try {
      await world('CeladonMart2F', 1, 2, [mon()]);
      host.player.direction = 'up';
      await step('up');
      expect(host.ow.warpOrigin).toEqual({ mapName: 'CeladonMart2F', warpId: 2 });
      host.writeSave();
      const preChoice = localStorage.getItem('p151-s')!;
      expect(JSON.parse(preChoice).warpOrigin).toEqual({ mapName: 'CeladonMart2F', warpId: 2 });

      await host.loadSavedGame();
      await host.finishFade();
      host.state = 'overworld';
      await frames(2);
      expect(host.gameMap.getWarpByIndex(0)).toMatchObject({ destMap: 'CeladonMart2F', destWarpId: 2 });
      expect(host.gameMap.getWarpByIndex(1)).toMatchObject({ destMap: 'CeladonMart2F', destWarpId: 2 });

      await world('CeladonMartElevator', 3, 1, [mon()]);
      await frames(2);
      const cachedWarps = structuredClone(host.gameMap.mapData!.warps);
      host.gameMap.setWarpDestination(0, { destMap: 'CeladonMart5F', destWarpId: 2 });
      host.gameMap.setWarpDestination(1, { destMap: 'CeladonMart5F', destWarpId: 2 });
      host.writeSave();
      await host.loadSavedGame();
      await host.finishFade();
      host.state = 'overworld';
      await frames(2);
      expect(host.gameMap.getWarpByIndex(0)).toMatchObject({ destMap: 'CeladonMart2F', destWarpId: 2 });
      expect(host.gameMap.getWarpByIndex(1)).toMatchObject({ destMap: 'CeladonMart2F', destWarpId: 2 });
      expect(host.gameMap.mapData?.warps).toEqual(cachedWarps);

      const legacy = JSON.parse(localStorage.getItem('p151-s')!) as Record<string, unknown>;
      delete legacy.warpOrigin;
      localStorage.setItem('p151-s', JSON.stringify(legacy));
      await host.loadSavedGame();
      await host.finishFade();
      host.state = 'overworld';
      await frames(2);
      expect(host.gameMap.getWarpByIndex(0)).toMatchObject({ destMap: 'CeladonMart1F', destWarpId: 5 });
      expect(host.gameMap.getWarpByIndex(1)).toMatchObject({ destMap: 'CeladonMart1F', destWarpId: 5 });
    } finally {
      vi.stubGlobal('localStorage', previousStorage);
    }
  });
});
