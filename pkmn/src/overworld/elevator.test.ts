import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { ELEVATORS, ELEVATOR_ANNOUNCEMENT_ID, ElevatorShake, renderElevatorScene } from './elevator';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';
import { getListScrollOffset, getCurrentMenuItem, setListScrollOffset, setCurrentMenuItem } from '../list_state';
import { getNoTextDelay } from '../text/text_flags';
import { getActiveScript } from '../script/script_controller';
import { setFlag } from '../events';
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

async function startSilphPanel(): Promise<void> {
  await world('SilphCoElevator', 3, 1, [mon()]);
  host.player.direction = 'up';
  await tapUntil('a', () => getActiveScript() !== null);
  for (let i = 0; i < 60 && !getNoTextDelay(); i++) await frames(1);
  expect(getNoTextDelay()).toBe(true);
  await frames(20);
}

async function chooseSilphRow(row: number): Promise<void> {
  for (let current = 0; current < row; current++)
    await tapUntil('down', () => getListScrollOffset() + getCurrentMenuItem() === current + 1);
  await tapUntil('a', () => host.ow.elevatorShakeArmed);
  await finishElevatorShake();
}

async function finishElevatorShake(): Promise<void> {
  for (let i = 0; i < 1800 && (host.state !== 'overworld' || host.ow.elevatorShakeArmed || getActiveScript() !== null); i++) await frames(1);
  expect(host.state).toBe('overworld');
  expect(host.ow.elevatorShakeArmed).toBe(false);
  expect(getActiveScript()).toBeNull();
}

async function waitForIdle(limit = 2000): Promise<void> {
  for (let i = 0; i < limit; i++) {
    if (i >= 2 && host.state === 'overworld' && getActiveScript() === null && !host.player.isMoving
      && !host.ow.doorExitStep && !host.ow.curMapLoaded1) return;
    await frames(1);
  }
  throw new Error(`elevator idle timeout: ${host.gameMap.mapData?.name} ${host.player.mapStepX},${host.player.mapStepY}, ${host.state}`);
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

describe('G1 checkpoint-03 Silph Co elevator', () => {
  const silphFloors = ELEVATORS.SilphCoElevator!.floors;
  const landing = (row: number) => {
    const warp = mapData(silphFloors[row]!.destination.destMap).warps[silphFloors[row]!.destination.destWarpId]!;
    return { x: warp.x, y: warp.y + 1 };
  };

  it('pins the eleven floor rows, shared mats and extracted lobby sign', () => {
    expect(ELEVATORS.SilphCoElevator).toMatchObject({ mapName: 'SilphCoElevator', matWarpIndices: [0,1], shakePreludeFrames: 12 });
    expect(silphFloors.map(floor => [floor.label,floor.destination.destMap,floor.destination.destWarpId])).toEqual([
      ['1F','SilphCo1F',3],['2F','SilphCo2F',2],['3F','SilphCo3F',2],['4F','SilphCo4F',2],
      ['5F','SilphCo5F',2],['6F','SilphCo6F',2],['7F','SilphCo7F',2],['8F','SilphCo8F',2],
      ['9F','SilphCo9F',2],['10F','SilphCo10F',2],['11F','SilphCo11F',1],
    ]);
    expect(mapData('SilphCoElevator')).toMatchObject({width:2,height:2,tileset:'LOBBY',borderBlock:0x0f,
      signs:[{x:3,y:0,textId:1,text:''}],npcs:[],warps:[
        {x:1,y:3,destMap:'UnknownMap_237',destWarpId:0},{x:2,y:3,destMap:'UnknownMap_237',destWarpId:0},
      ]});
  });

  it.each(silphFloors.slice(0,10).map((floor,row)=>[floor.label,row] as const))(
    'takes the live panel to %s and lands on that floor’s exact elevator warp', async (_label,row) => {
      await startSilphPanel();
      expect(host.textBox.saveScreen().buffer.join('').replace(/\s+/g,' ')).toContain('Which floor do you want?');
      await chooseSilphRow(row);
      const floor = silphFloors[row]!;
      const destination = {destMap:floor.destination.destMap,destWarpId:floor.destination.destWarpId};
      expect([host.gameMap.getWarpByIndex(0),host.gameMap.getWarpByIndex(1)]).toEqual([
        {x:1,y:3,...destination},{x:2,y:3,...destination},
      ]);
      await step('down'); await step('left'); await step('down');
      const warp = landing(row);
      expect([host.gameMap.mapData?.name,host.player.mapStepX,host.player.mapStepY]).toEqual([destination.destMap,warp.x,warp.y]);
      expect([host.state,host.ow.elevatorShakeArmed,getActiveScript()]).toEqual(['overworld',false,null]);
    },
  );

  it('starts the live shake twelve frames after the choice, then the announcement and the floor song', async () => {
    await startSilphPanel();
    const events: { frame: number; kind: string }[] = [];
    const names: Record<number, string> = { 0xff: 'stop', [ELEVATOR_ANNOUNCEMENT_ID]: 'announcement' };
    const { banks } = audio.getBattleAudioEngines();
    const playSound = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      events.push({ frame: frameNow(), kind: names[id] ?? 'collision' });
      return playSound(id);
    });
    vi.spyOn(audio, 'playDefaultMusic').mockImplementation(async name => { events.push({ frame: frameNow(), kind: `music ${name}` }); });
    await tapUntil('a', () => host.ow.elevatorShakeArmed);
    events.length = 0;
    while (host.ow.elevatorShakeArmed) await frames(1);
    const start = frameNow(); // the pass that reads BIT_ELEVATOR_SHAKE; its first Delay3 frame is the next one
    await finishElevatorShake();
    const seen = events.map(event => `${event.kind} ${event.frame - start}`);
    expect(seen).toEqual(['stop 12', ...Array.from({ length: 100 }, (_, i) => `collision ${12 + 2 * i}`),
      'stop 212', 'announcement 212', 'music silphco 302']);
  });

  it.each(['b','cancel'] as const)('leaves both Silph mats unchanged on %s', async result => {
    await startSilphPanel();
    const before=[host.gameMap.getWarpByIndex(0),host.gameMap.getWarpByIndex(1)];
    if(result==='b') await tapUntil('b',()=>!getNoTextDelay());
    else {
      for(let row=0;row<11;row++) await tapUntil('down',()=>getListScrollOffset()+getCurrentMenuItem()===row+1);
      await tapUntil('a',()=>!getNoTextDelay());
    }
    await frames(40);
    expect([host.gameMap.getWarpByIndex(0),host.gameMap.getWarpByIndex(1)]).toEqual(before);
    expect([host.ow.elevatorShakeArmed,getActiveScript()]).toEqual([false,null]);
  });

  it('leaves 11F on the right mat with control, then chooses 3F on the same visit', async () => {
    await startSilphPanel();
    await chooseSilphRow(10);
    await waitForIdle(); // 11F closes the Card Key door before the player's next step.
    expect([host.gameMap.getWarpByIndex(0),host.gameMap.getWarpByIndex(1)]).toEqual([
      {x:1,y:3,destMap:'SilphCo11F',destWarpId:1},{x:2,y:3,destMap:'SilphCo11F',destWarpId:1},
    ]);
    await step('down'); await step('left'); await step('down');
    expect([host.gameMap.mapData?.name,host.player.mapStepX,host.player.mapStepY,host.state,getActiveScript()])
      .toEqual(['SilphCo11F',13,1,'overworld',null]);
    await waitForIdle();
    await step('up');
    expect([host.gameMap.mapData?.name,host.player.mapStepX,host.player.mapStepY]).toEqual(['SilphCoElevator',1,3]);
    await step('up'); await step('right'); await step('right'); await step('up');
    expect([host.player.mapStepX,host.player.mapStepY]).toEqual([3,1]);
    host.player.direction='up';
    await tapUntil('a',()=>getActiveScript()!==null);
    for(let i=0;i<60&&!getNoTextDelay();i++)await frames(1);
    await frames(20);
    await chooseSilphRow(2);
    await step('down'); await step('left'); await step('down');
    const warp=landing(2);
    expect([host.gameMap.mapData?.name,host.player.mapStepX,host.player.mapStepY]).toEqual(['SilphCo3F',warp.x,warp.y]);
  });

  it('enters the elevator from 1F, 6F and 10F and walks straight back to each source floor', async () => {
    for(const [map,x,y,warpId] of [
      ['SilphCo1F',20,1,3],['SilphCo6F',18,1,2],['SilphCo10F',12,1,2],
    ] as const) {
      await world(map,x,y,[mon()]);
      host.player.direction='up';
      await step('up');
      expect([host.gameMap.mapData?.name,host.player.mapStepX,host.player.mapStepY,host.ow.warpOrigin])
        .toEqual(['SilphCoElevator',1,3,{mapName:map,warpId}]);
      await step('down');
      const rawSourceWarp=mapData(map).warps[warpId]!;
      const sourceWarp={x:rawSourceWarp.x,y:rawSourceWarp.y+1};
      expect([host.gameMap.mapData?.name,host.player.mapStepX,host.player.mapStepY])
        .toEqual([map,sourceWarp.x,sourceWarp.y]);
    }
  });

  it('continues inside before and after floor selection with the saved source mats restored', async () => {
    const previousStorage=globalThis.localStorage;
    const savedValues=new Map<string,string>();
    vi.stubGlobal('localStorage',{
      getItem:(key:string)=>savedValues.get(key)??null,
      setItem:(key:string,value:string)=>{savedValues.set(key,value);},
      removeItem:(key:string)=>{savedValues.delete(key);},
    });
    const continueGame=async()=>{await host.loadSavedGame();await host.finishFade();host.state='overworld';await frames(2);};
    try {
      await world('SilphCo6F',18,1,[mon()]);
      host.player.direction='up';await step('up');
      host.writeSave();
      expect(JSON.parse(localStorage.getItem('p151-s')!).warpOrigin).toEqual({mapName:'SilphCo6F',warpId:2});
      await continueGame();
      expect([host.gameMap.mapData?.name,host.gameMap.getWarpByIndex(0),host.gameMap.getWarpByIndex(1)])
        .toEqual(['SilphCoElevator',
          {x:1,y:3,destMap:'SilphCo6F',destWarpId:2},{x:2,y:3,destMap:'SilphCo6F',destWarpId:2}]);
      await step('right');await step('right');await step('up');await step('up');
      host.player.direction='up';await tapUntil('a',()=>getActiveScript()!==null);
      for(let i=0;i<60&&!getNoTextDelay();i++)await frames(1);await frames(20);
      await chooseSilphRow(8);
      expect(host.gameMap.getWarpByIndex(0)).toMatchObject({destMap:'SilphCo9F',destWarpId:2});
      host.writeSave();
      await continueGame();
      expect([host.gameMap.mapData?.name,host.gameMap.getWarpByIndex(0),host.gameMap.getWarpByIndex(1)])
        .toEqual(['SilphCoElevator',
          {x:1,y:3,destMap:'SilphCo6F',destWarpId:2},{x:2,y:3,destMap:'SilphCo6F',destWarpId:2}]);
    } finally { vi.stubGlobal('localStorage',previousStorage); }
  });
});

describe('D4 checkpoint-06a Rocket Hideout elevator', () => {
  // B4F row 14 starts Jessie & James (06b), and every route to the lobby crosses it.
  // These rides stage that event as won, as in play once the lobby is reachable.
  beforeEach(() => { setFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'); });

  it('enters the Hideout elevator from B1F at the actual arrival square', async () => {
    await world('RocketHideoutB1F', 24, 20, [mon()]);
    host.player.direction = 'up';
    await step('up');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['RocketHideoutElevator', 2, 2]);
  });

  it('rides from B1F to B4F, then from B4F back to B2F through the live elevator', async () => {
    const enter = async (map: string, x: number, y: number, direction: 'up' | 'down') => {
      await world(map, x, y, [mon()]);
      host.player.direction = direction;
      await step(direction);
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
        .toEqual(['RocketHideoutElevator', 2, 2]);
      await step('left');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([1, 2]);
    };
    const choose = async (row: number) => {
      host.player.direction = 'up';
      await tapUntil('a', () => getActiveScript() !== null);
      await frames(60);
      for (let current = 0; current < row; current++)
        await tapUntil('down', () => getCurrentMenuItem() === current + 1);
      await tapUntil('a', () => host.ow.elevatorShakeArmed);
      await finishElevatorShake();
      await step('right');
      await step('up');
      await frames(20);
    };

    expect(host.bag.add('LIFT_KEY')).toBe(true);
    await enter('RocketHideoutB1F', 24, 20, 'up');
    await choose(2);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['RocketHideoutB4F', 25, 15]);

    await enter('RocketHideoutB4F', 24, 14, 'down');
    await choose(1);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['RocketHideoutB2F', 25, 19]);
  });

  it.each([
    ['RocketHideoutB1F', 24, 20, 'up', 2],
    ['RocketHideoutB2F', 24, 20, 'up', 2],
    ['RocketHideoutB4F', 24, 14, 'down', 1],
    ['RocketHideoutB4F', 24, 16, 'up', 1],
    ['RocketHideoutB4F', 25, 14, 'down', 2],
    ['RocketHideoutB4F', 25, 16, 'up', 2],
  ] as const)('rewrites both mats to the exact %s source warp on entry', async (source, x, y, direction, warpId) => {
    await world(source, x, y, [mon()]);
    host.player.direction = direction;
    await step(direction);
    expect(host.gameMap.mapData?.name).toBe('RocketHideoutElevator');
    await frames(4);
    expect(host.ow.warpOrigin).toEqual({ mapName: source, warpId });
    expect([host.gameMap.getWarpByIndex(0), host.gameMap.getWarpByIndex(1)]).toEqual([
      { x: 2, y: 1, destMap: source, destWarpId: warpId },
      { x: 3, y: 1, destMap: source, destWarpId: warpId },
    ]);
    await step('up');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([
      source, x, source === 'RocketHideoutB4F' ? 15 : 19,
    ]);
  });

  it('prints and waits on the no-key line without opening the floor panel', async () => {
    host.bag.items = [];
    await world('RocketHideoutElevator', 1, 2, [mon()]);
    host.player.direction = 'up';
    await tapUntil('a', () => getActiveScript() !== null);
    await frames(50);
    expect(host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ')).toContain('It appears to need a key.');
    expect(host.textBox.active).toBe(true); // The extracted program ends in text_waitbutton.
    expect(host.ow.elevatorShakeArmed).toBe(false);
    await frames(20);
    expect(host.textBox.active).toBe(true);
    await tapUntil('a', () => !host.textBox.active);
    await frames(8);
    expect(getActiveScript()).toBeNull();
    expect(host.state).toBe('overworld');
    expect(host.ow.elevatorShakeArmed).toBe(false);
  });

  it('waits twelve full prelude frames before the Hideout sound and shake start', () => {
    const events: { frame: number; kind: string; name?: string }[] = [];
    let frame = 0;
    const shake = new ElevatorShake({
      stopAllMusic: () => events.push({ frame, kind: 'stop' }),
      playMusicSfx: name => events.push({ frame, kind: 'sound', name }),
      channelSoundId: () => 0,
      updateSprites: () => events.push({ frame, kind: 'sprites' }),
      playDefaultMusic: () => events.push({ frame, kind: 'defaultMusic' }),
    }, ELEVATORS.RocketHideoutElevator!.shakePreludeFrames);
    for (frame = 1; frame < 12; frame++) {
      expect(shake.tick()).toBe(false);
      expect(events).toEqual([]);
    }
    frame = 12;
    expect(shake.tick()).toBe(false);
    expect(events).toEqual([
      { frame: 12, kind: 'stop' }, { frame: 12, kind: 'sound', name: 'collision' },
    ]);
  });

  it.each([
    { row: 0, label: 'B1F', destination: { destMap: 'RocketHideoutB1F', destWarpId: 4 } },
    { row: 1, label: 'B2F', destination: { destMap: 'RocketHideoutB2F', destWarpId: 4 } },
    { row: 2, label: 'B4F', destination: { destMap: 'RocketHideoutB4F', destWarpId: 2 } },
  ])('shows and selects the $label floor row through the live panel', async ({ row, destination }) => {
    await world('RocketHideoutElevator', 1, 2, [mon()]);
    expect(host.bag.add('LIFT_KEY')).toBe(true);
    host.player.direction = 'up';
    await tapUntil('a', () => getActiveScript() !== null);
    await frames(60);
    expect(host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ')).toContain('Which floor do you want?');
    await frames(20);
    expect(ELEVATORS.RocketHideoutElevator!.floors.map(floor => floor.label)).toEqual(['B1F', 'B2F', 'B4F']);
    expect([getCurrentMenuItem(), getListScrollOffset()]).toEqual([0, 0]);
    for (let current = 0; current < row; current++) {
      await tapUntil('down', () => getCurrentMenuItem() === current + 1);
    }

    const { banks } = audio.getBattleAudioEngines();
    const sounds: { id: number; bank: number; frame: number }[] = [];
    const playSound = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      sounds.push({ id, bank: banks.audioBank, frame: frameNow() });
      return playSound(id);
    });
    let selectedAt = -1;
    for (let frame = 0; frame < 80 && !host.ow.elevatorShakeArmed; frame++) {
      tick(frame % 5 === 0 ? ['a'] : []);
      await Promise.resolve();
    }
    selectedAt = frameNow();
    expect(host.ow.elevatorShakeArmed).toBe(true);
    expect([host.gameMap.getWarpByIndex(0), host.gameMap.getWarpByIndex(1)]).toEqual([
      { x: 2, y: 1, ...destination }, { x: 3, y: 1, ...destination },
    ]);
    await finishElevatorShake();
    expect(sounds.filter(sound => sound.id === 0xb4).every(sound => sound.bank === 0x02)).toBe(true);
    expect(sounds.filter(sound => sound.id === 0xb4)).toHaveLength(100);
    expect(sounds.filter(sound => sound.id === 0xb9).map(sound => sound.bank)).toEqual([0x02]);
    expect([21, 22]).toContain(sounds.find(sound => sound.id === 0xb4)!.frame - selectedAt);

    await step('right');
    await step('up');
    expect(host.gameMap.mapData?.name).toBe(destination.destMap);
    await frames(20);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([
      25, destination.destMap === 'RocketHideoutB4F' ? 15 : 19,
    ]);
  });
});
