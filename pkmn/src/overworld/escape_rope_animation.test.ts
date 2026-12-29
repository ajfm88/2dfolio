import { beforeAll, beforeEach, expect, it } from 'vitest';
import { EscapeRopeAnimation } from './escape_rope_animation';
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { getFirstLockTrashCanIndex, isNoNpcFacePlayer, setFirstLockTrashCanIndex, setNoNpcFacePlayer } from '../events';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './bicycle';

it.each(['down', 'left', 'up', 'right'] as const)('exit spin starts DOWN for departure facing %s', facing => {
  const animation = new EscapeRopeAnimation(facing);
  for (let frame = 0; frame < 5; frame++) animation.tick(true);
  const directions: string[] = [];
  let phase: string = animation.phase;
  for (let frame = 0; frame < 300 && phase !== 'rise'; frame++) {
    animation.tick(false);
    phase = animation.phase;
    if (phase === 'exitSpin' || phase === 'rise') {
      const direction = animation.direction;
      if (directions[directions.length - 1] !== direction) directions.push(direction);
    }
  }
  expect(phase).toBe('rise');
  expect(directions).toEqual(Array.from({ length: 4 }, () => ['down', 'left', 'up', 'right']).flat());
});

it('runs the CGB ordinary-tile exit and entry in cartridge sound order, then restores facing', () => {
  const animation = new EscapeRopeAnimation('left');
  for (let n = 0; n < 5; n++) {
    animation.tick(true);
    expect(animation.takeStartMusic()).toBe(n === 4);
    expect(animation.offsetY).toBe(0);
  }
  for (let n = 0; n < 40; n++) animation.tick(true);
  expect(animation.offsetY).toBe(0);
  const sounds: string[] = [];
  const exit2Frames: number[] = [];
  const riseFrames: number[] = [];
  const riseDirections: string[] = [];
  const exitWhites: { frame: number; white: number }[] = [];
  let fadeOutFirst = -1;
  let fadeOutEnd = -1;
  for (let n = 0; n < 500 && !animation.loading; n++) {
    const previousOffsetY = animation.offsetY;
    animation.tick(false);
    const sound = animation.takeSound();
    if (sound) {
      sounds.push(sound);
      if (sound === 'teleport_exit2') exit2Frames.push(n);
    }
    if (animation.offsetY !== previousOffsetY && animation.offsetY < 0) {
      riseFrames.push(n);
      riseDirections.push(animation.direction);
      expect(animation.standingDownPicture).toBe(true);
    }
    if (animation.white > 0) {
      if (fadeOutFirst < 0) fadeOutFirst = n;
      exitWhites.push({ frame: n, white: animation.white });
    }
    if (animation.loading) fadeOutEnd = n;
  }
  expect(animation.loading).toBe(true);
  expect(animation.offsetY).toBe(-80);
  expect(animation.white).toBe(1);
  expect(sounds).toEqual([
    'teleport_exit2', 'teleport_exit2', 'teleport_exit2', 'teleport_exit2', 'teleport_exit1',
  ]);
  // Sounds at delay 16/12/8/4, separated by DelayFrames(15+14+13+12), etc.
  expect(exit2Frames.slice(1).map((frame, i) => frame - exit2Frames[i])).toEqual([54, 38, 22]);
  expect(riseFrames.slice(1).map((frame, i) => frame - riseFrames[i])).toEqual([2, 2, 2, 2]);
  expect(riseDirections).toEqual(['down', 'down', 'down', 'down', 'down']);
  expect(fadeOutEnd - fadeOutFirst + 1).toBe(24);
  expect([0, 8, 16].map(i => exitWhites[i].white)).toEqual([1 / 3, 2 / 3, 1]);
  animation.loaded();
  for (let n = 0; n < 32; n++) {
    animation.tick();
    expect(animation.white, `arrival white frame ${n + 1}`).toBe(1);
  }
  expect(animation.phase).toBe('fadeIn');
  const fallFrames: number[] = [];
  const fallDirections: string[] = [];
  const entryDirections: string[] = [];
  let previousEntryDirection: string | null = null;
  let enter2Frame = -1;
  let enter1Frame = -1;
  let completeFrame = -1;
  let fadeInFirst = -1;
  const entryWhites: number[] = [];
  for (let n = 0; n < 500 && !animation.complete; n++) {
    animation.tick();
    const sound = animation.takeSound();
    if (sound) sounds.push(sound);
    if (animation.phase === 'fall') {
      expect(animation.direction).toBe('down');
      expect(animation.standingDownPicture).toBe(true);
    }
    if ((animation.phase === 'entrySpin' || animation.complete) && animation.direction !== previousEntryDirection) {
      entryDirections.push(animation.direction);
      previousEntryDirection = animation.direction;
    }
    if (sound === 'teleport_enter1') enter1Frame = n;
    if (sound === 'teleport_enter2') enter2Frame = n;
    if (animation.white < 1 && enter1Frame < 0) {
      if (fadeInFirst < 0) fadeInFirst = n;
      entryWhites.push(animation.white);
    }
    if (animation.offsetY === -80 + 16 * (fallFrames.length + 1)) {
      fallFrames.push(n);
      fallDirections.push(animation.direction);
    }
    if (animation.complete) completeFrame = n;
  }
  expect(animation.complete).toBe(true);
  expect([animation.offsetY, animation.white, animation.direction]).toEqual([0, 0, 'down']);
  expect(fallDirections).toEqual(['down', 'down', 'down', 'down', 'down']);
  expect(entryDirections).toEqual(['down', 'left', 'up', 'right', 'down', 'left', 'up', 'down']);
  expect(sounds.slice(-2)).toEqual(['teleport_enter1', 'teleport_enter2']);
  expect(fallFrames.slice(1).map((frame, i) => frame - fallFrames[i])).toEqual([2, 2, 2, 2]);
  expect(enter1Frame - fadeInFirst + 1).toBe(25);
  for (const [index, expected] of [[0, 2 / 3], [8, 1 / 3], [16, 0]])
    expect(entryWhites[index]).toBeCloseTo(expected);
  expect(completeFrame - enter2Frame).toBe(28);
});

it('runs the pad rise on entry, enters directly, keeps facing, and returns at TELEPORT_ENTER_2', () => {
  const animation = new EscapeRopeAnimation('left', false, 'warp-pad');
  const departure: number[] = [];
  const sounds: string[] = [];
  let fadeOutElapsed = 0;
  expect(animation.phase).toBe('rise');
  for (let frame = 0; frame <= 31 && !animation.loading; frame++) {
    const before = animation.offsetY;
    animation.tick();
    const sound = animation.takeSound(); if (sound) sounds.push(sound);
    if (animation.offsetY !== before && animation.offsetY < 0) departure.push(frame);
    if (frame === 0) {
      expect(animation.offsetY).toBe(-16);
      expect(sound).toBe('teleport_exit1');
      expect(animation.takeStartMusic()).toBe(false);
    }
    if (animation.phase === 'fadeOut')
      expect(animation.whiteFade).toEqual({ direction: 'out', elapsed: ++fadeOutElapsed });
  }
  expect(departure).toEqual([0, 2, 4, 6, 8]);
  expect(animation.loading).toBe(true);
  expect(fadeOutElapsed).toBe(23); // the 24th palette hold is the load frame, with solid white drawn by the owner
  expect(sounds).toEqual(['teleport_exit1']);

  animation.loaded(true);
  expect(animation.offsetY).toBe(-80);
  for (let frame = 0; frame < 12; frame++) {
    animation.tick();
    expect(animation.white).toBe(1);
  }
  expect(animation.phase).toBe('fadeIn');
  const fadeFrames: number[] = [];
  for (let frame = 0; frame < 24; frame++) {
    animation.tick();
    fadeFrames.push(animation.whiteFade?.elapsed ?? -1);
  }
  expect(fadeFrames).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  expect(animation.phase).toBe('fall');
  expect(animation.offsetY).toBe(-80);
  expect(animation.whiteFade).toEqual({ direction: 'in', elapsed: 24 });

  const fallOffsets: number[] = [];
  for (let frame = 0; frame < 9; frame++) {
    const before = animation.offsetY;
    animation.tick();
    if (animation.offsetY !== before) fallOffsets.push(animation.offsetY);
    const sound = animation.takeSound(); if (sound) sounds.push(sound);
  }
  expect(fallOffsets).toEqual([-64, -48, -32, -16, 0]);
  expect(sounds.slice(-2)).toEqual(['teleport_enter1', 'teleport_enter2']);
  expect(animation.complete).toBe(true);
  expect([animation.direction, animation.landsOnWarpPad]).toEqual(['left', true]);
});

it('uses the ordinary entry ending if a pad departure loads a non-pad tile', () => {
  const animation = new EscapeRopeAnimation('up', false, 'warp-pad');
  while (!animation.loading) animation.tick();
  animation.loaded(false);
  for (let frame = 0; frame < 12; frame++) animation.tick();
  for (let frame = 0; frame < 24; frame++) animation.tick();
  expect(animation.phase).toBe('fall');
  for (let frame = 0; frame < 100 && !animation.complete; frame++) animation.tick();
  expect([animation.complete, animation.direction, animation.offsetY, animation.landsOnWarpPad]).toEqual([true, 'down', 0, false]);
});

it('keeps the five Escape Rope prelude ticks on a pad and rises on tick five without music', () => {
  const animation = new EscapeRopeAnimation('right', true, 'pad-item');
  for (let frame = 0; frame < 4; frame++) {
    animation.tick(true);
    expect([animation.offsetY, animation.takeStartMusic()]).toEqual([0, false]);
  }
  animation.tick(true);
  expect([animation.offsetY, animation.takeSound(), animation.takeStartMusic()])
    .toEqual([-16, 'teleport_exit1', false]);
});

const live = host as typeof host & {
  beginEscapeRope(): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  escapeRope: { phase: string } | null;
};
beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());

it('uses the last center fly row through the real map loader without blackout effects', async () => {
  const lead = mon();
  lead.currentHp = 7;
  await world('DiglettsCave', 5, 6, [lead]);
  host.player.direction = 'left';
  live.lastBlackoutWarp = { destMap: 'PewterCity', destWarpId: 6 };
  host.money = 2444;
  live.beginEscapeRope();
  for (let n = 0; n < 750 && host.state !== 'overworld'; n++) {
    tick();
    await Promise.resolve();
  }
  expect(host.state).toBe('overworld');
  expect(host.gameMap.mapData?.name).toBe('PewterCity');
  expect([host.player.mapStepX, host.player.mapStepY, host.player.direction]).toEqual([13, 26, 'down']);
  expect([host.money, host.playerParty[0].currentHp]).toEqual([2444, 7]);
  expect(host.ow.doorExitStep).toBe(false);
  expect(host.ow.justWarped).toBe(false);
  expect(host.pikachuFollower.visible).toBe(true);
  expect([host.pikachuFollower.x, host.pikachuFollower.y]).toEqual([host.player.x + 16, host.player.y]);
});

it.each([
  ['PalletTown', 0, 5, 6, 'down'],
  ['ViridianCity', 0, 23, 26, 'left'],
  ['PewterCity', 6, 13, 26, 'up'],
  ['Route4', 0, 11, 6, 'right'],
  ['CeruleanCity', 0, 19, 18, 'left'],
  ['VermilionCity', 0, 11, 4, 'up'],
] as const)('loads the real %s FlyWarpData position, lands DOWN, and keeps saved state', async (destMap, destWarpId, x, y, facing) => {
  const lead = mon(); lead.currentHp = 7; lead.status = 'PSN'; lead.moves[0].pp = 17;
  await world('DiglettsCave', 5, 6, [lead]);
  host.player.direction = facing;
  live.lastBlackoutWarp = { destMap, destWarpId };
  host.money = 2444;
  live.beginEscapeRope();
  for (let n = 0; n < 900 && host.state !== 'overworld'; n++) { tick(); await Promise.resolve(); }
  expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction])
    .toEqual(['overworld', destMap, x, y, 'down']);
  expect([host.money, lead.currentHp, lead.status, lead.moves[0].pp]).toEqual([2444, 7, 'PSN', 17]);
  expect(live.lastBlackoutWarp).toEqual({ destMap, destWarpId });
  expect(host.ow.doorExitStep).toBe(false); expect(host.ow.justWarped).toBe(false);
  expect(host.pikachuFollower.visible).toBe(true);
  expect([host.pikachuFollower.x, host.pikachuFollower.y]).toEqual([host.player.x + 16, host.player.y]);
});

it('reloads the same outdoor map and regrows a cut tree', async () => {
  await world('VermilionCity', 11, 4, [mon()]);
  const original = host.gameMap.mapData!.blocks[9 * host.gameMap.width + 7];
  host.gameMap.replaceBlock(7, 9, 0x4c);
  expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
  live.lastBlackoutWarp = { destMap: 'VermilionCity', destWarpId: 0 };
  live.beginEscapeRope();
  for (let n = 0; n < 900 && host.state !== 'overworld'; n++) { tick(); await Promise.resolve(); }
  expect(host.gameMap.mapData?.name).toBe('VermilionCity');
  expect(host.gameMap.getBlock(7, 9)).toBe(original);
});

it('keeps the bicycle on through the exit spin, then lands on foot', async () => {
  await world('DiglettsCave', 5, 6, [mon()]);
  live.lastBlackoutWarp = { destMap: 'PewterCity', destWarpId: 6 };
  setWalkBikeSurfState(1); host.player.syncBikeSprite();
  live.beginEscapeRope();
  for (let n = 0; n < 600 && live.escapeRope?.phase !== 'rise'; n++) { tick(); await Promise.resolve(); }
  expect(live.escapeRope?.phase).toBe('rise');
  expect(getWalkBikeSurfState()).toBe(1); expect(host.player.showsBikeSheet).toBe(true);
  for (let n = 0; n < 900 && host.state !== 'overworld'; n++) { tick(); await Promise.resolve(); }
  expect([host.state, getWalkBikeSurfState(), host.player.showsBikeSheet]).toEqual(['overworld', 0, false]);
});

it('restores the prior player image override and facing when the destination load fails', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  await world('DiglettsCave', 5, 6, [mon()]);
  host.player.direction = 'up'; host.player.imageIndexOverride = 0;
  live.lastBlackoutWarp = { destMap: 'MissingWarpDestination', destWarpId: 0 };
  live.beginEscapeRope();
  for (let n = 0; n < 900 && host.state !== 'overworld'; n++) { tick(); await Promise.resolve(); }
  expect(host.state).toBe('overworld');
  expect([host.player.direction, host.player.imageIndexOverride]).toEqual(['up', 0]);
  expect(error).toHaveBeenCalled(); error.mockRestore();
});

it('sets EnterMap callbacks on Escape Rope arrival and rolls Vermilion’s first trash can', async () => {
  await world('DiglettsCave', 5, 6, [mon()]);
  live.lastBlackoutWarp = { destMap: 'VermilionCity', destWarpId: 0 };
  setFirstLockTrashCanIndex(0x7f); setNoNpcFacePlayer(true);
  live.beginEscapeRope();
  for (let n = 0; n < 900 && host.state !== 'overworld'; n++) { tick(); await Promise.resolve(); }
  expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2, isNoNpcFacePlayer()]).toEqual([true, true, false]);
  for (let n = 0; n < 20 && host.ow.curMapLoaded1; n++) tick();
  expect(host.ow.curMapLoaded1).toBe(false);
  expect(getFirstLockTrashCanIndex()).not.toBe(0x7f);
  expect(getFirstLockTrashCanIndex() % 2).toBe(0);
});
