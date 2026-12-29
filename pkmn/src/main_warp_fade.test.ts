import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import type { GameButton } from './core';
import type { ScriptCommand } from './script';
import type { BattlePokemon } from './battle/types';
import { restoreFlags } from './events';
import { getTileAnimationState } from './overworld/tile_animation';
import { setWalkBikeSurfState } from './overworld/bicycle';
import { updateSprites } from './overworld/sprites';
import { getLoadedRawImageData } from './renderer';
import type { TransitionCapture } from './overworld/transition_screen_render';
import type { TransitionScreen } from './overworld/transition_screen';
import { FADE_TO_BLACK } from './overworld/gb_fade';
import { halfSecondInputFramesRemaining } from './input/half_second_ignore';
import { setJoyIgnore } from './input/joy_ignore';
import { isHeld, isPassPressed, isPressed } from './input';
import * as joypad from './input/input';
import * as audio from './audio';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

type WarpTransition = {
  phase: 'fade' | 'loading' | 'dark'; frame: number;
  capture: TransitionCapture | null; screen: TransitionScreen | null;
  pending: Promise<void> | null; load(): Promise<void>;
};
const live = host as typeof host & {
  warpToMap(map: string, warp: number, forceStepDown?: boolean, stepPos?: { x: number; y: number }): void;
  warpTransition: WarpTransition | null;
  renderWarpTransition(): void;
  renderScriptGbFade(): boolean;
  captureOverworldTransition(): TransitionCapture;
  playTimeMs: number;
  mapName: string;
  textBox: { active: boolean };
  handleOverworldAction(action: { type: 'warp'; destMap: string; destWarpId: number }): void;
  startBattle(pokemon: BattlePokemon): void;
  battleEntry: { capture: TransitionCapture | null } | null;
};

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => {
  for (const button of ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select'] as GameButton[]) joypad.setKey(button, false);
  joypad.updateInput(); joypad.syncJoypadRead(); vi.restoreAllMocks();
});

async function drive(buttons: GameButton[] = []): Promise<void> {
  tick(buttons);
  await Promise.resolve();
  await Promise.resolve();
}

function colorAt(x: number, y: number): number[] {
  return Array.from(output.pixel(x, y));
}

function checkTransitionPixels(capture: TransitionCapture, screen: TransitionScreen): void {
  const sprite = capture.sprites.find(candidate => candidate.slot === 0)!;
  const spritePixel = sprite.indices.findIndex(index => index > 0);
  expect(spritePixel).toBeGreaterThanOrEqual(0);
  const sx = sprite.x + spritePixel % 16, sy = sprite.y + Math.floor(spritePixel / 16);
  const spriteShade = (screen[sprite.objectPalette] >> (sprite.indices[spritePixel] * 2)) & 3;
  expect(colorAt(sx, sy)).toEqual([...sprite.palette[spriteShade], 255]);

  const blocked = (x: number, y: number): boolean => capture.sprites.some(actor =>
    x >= actor.x && x < actor.x + 16 && y >= actor.y && y < actor.y + 16);
  const view = capture.view.getContext('2d')!;
  let point: { x: number; y: number; shade: number } | undefined;
  for (let y = 0; y < 144 && !point; y++) for (let x = 0; x < 160; x++) {
    if (blocked(x, y)) continue;
    const pixel = view.getImageData(x, y, 1, 1).data;
    const shade = capture.palette.findIndex(colour => colour[0] === pixel[0] && colour[1] === pixel[1] && colour[2] === pixel[2]);
    if (shade >= 0) { point = { x, y, shade }; break; }
  }
  expect(point).toBeDefined();
  const mapped = (screen.bgp >> (point!.shade * 2)) & 3;
  expect(colorAt(point!.x, point!.y)).toEqual([...capture.palette[mapped], 255]);
}

it('holds the warp load black, draws all four palette steps, then starts Lab entry on the first pass', async () => {
  await world('VermilionCity', 30, 18, []);
  restoreFlags(['FOLLOWED_OAK_INTO_LAB']);
  live.warpToMap('OaksLab', 1, false, { x: 4, y: 10 });
  const transition = live.warpTransition!;
  let releaseLoad!: () => void;
  const heldLoad = new Promise<void>(resolveLoad => { releaseLoad = resolveLoad; });
  transition.load = async () => {
    await heldLoad;
    await host.handleWarpLoad('OaksLab', 1, { x: 4, y: 10 });
  };

  const mapRender = vi.spyOn(host.gameMap, 'render');
  const read = vi.spyOn(joypad, 'readJoypad');
  const sync = vi.spyOn(joypad, 'syncJoypadRead');
  const startPageTicks = host.pageTicks;
  const startRandom = [host.random.hRandomAdd, host.random.hRandomSub];
  let wallTime = Date.now();
  vi.spyOn(Date, 'now').mockImplementation(() => ++wallTime);
  const startPlayTime = live.playTimeMs;
  const flowerBefore = getTileAnimationState().pixels.flower;
  const waterBefore = getTileAnimationState().pixels.water;
  let firstMapView: Uint8ClampedArray | null = null;
  const npcPositions = host.overworldDeps().npcs.map(npc => [npc.x, npc.y]);
  const pikachuPosition = [host.pikachuFollower.x, host.pikachuFollower.y];
  const playerPosition = [host.player.x, host.player.y];
  const frozenSprites: number[][] = [];

  for (let step = 0; step < FADE_TO_BLACK.length; step++) {
    live.renderWarpTransition();
    const current = live.warpTransition!;
    expect(current.phase).toBe('fade');
    expect([current.screen!.bgp, current.screen!.obp0, current.screen!.obp1]).toEqual(FADE_TO_BLACK[step]);
    checkTransitionPixels(current.capture!, current.screen!);
    if (step === 0) {
      frozenSprites.push(...current.capture!.sprites.map(sprite => [...sprite.indices]));
      firstMapView = current.capture!.view.getContext('2d')!.getImageData(0, 0, 160, 144).data.slice();
      const count = mapRender.mock.calls.length;
      live.renderWarpTransition();
      expect(mapRender).toHaveBeenCalledTimes(count + 1);
    }
    const framesThisStep = step === FADE_TO_BLACK.length - 1 ? 7 : 8;
    for (let frame = 0; frame < framesThisStep; frame++) { await drive(); live.renderWarpTransition(); }
    if (step === 3) {
      expect(live.warpTransition?.phase).toBe('fade');
      expect(live.warpTransition?.frame).toBe(31);
      await drive(); // tick 32 starts the load
      expect(live.warpTransition?.phase).toBe('loading');
      live.renderWarpTransition();
      const darkest = live.warpTransition!.capture!.palette[3];
      expect(colorAt(0, 0)).toEqual([...darkest, 255]);
      expect(colorAt(80, 72)).toEqual([...darkest, 255]);
      expect(colorAt(159, 143)).toEqual([...darkest, 255]);
      expect(live.warpTransition!.capture!.sprites.map(sprite => [...sprite.indices])).toEqual(frozenSprites);
    }
  }
  expect(getTileAnimationState().pixels.flower).not.toEqual(flowerBefore);
  expect(getTileAnimationState().pixels.water).not.toEqual(waterBefore);
  expect(live.warpTransition!.capture!.view.getContext('2d')!.getImageData(0, 0, 160, 144).data)
    .not.toEqual(firstMapView);
  expect(live.warpTransition?.frame).toBe(32);
  expect(host.state).toBe('transition');
  expect(host.pageTicks - startPageTicks).toBe(32);
  expect([host.random.hRandomAdd, host.random.hRandomSub]).not.toEqual(startRandom);
  expect(live.playTimeMs).toBeGreaterThan(startPlayTime);
  expect(host.player.x).toBe(playerPosition[0]);
  expect(host.player.y).toBe(playerPosition[1]);
  expect(host.overworldDeps().npcs.map(npc => [npc.x, npc.y])).toEqual(npcPositions);
  expect([host.pikachuFollower.x, host.pikachuFollower.y]).toEqual(pikachuPosition);
  expect(read).not.toHaveBeenCalled();
  expect(sync).not.toHaveBeenCalled();

  releaseLoad();
  await transition.pending;
  expect(transition.phase).toBe('dark');
  expect(host.state).toBe('transition');
  expect(halfSecondInputFramesRemaining()).toBe(23);
  await drive();
  expect(transition.phase).toBe('dark');
  expect(host.state).toBe('transition');
  expect(live.textBox.active).toBe(false);
  await drive();
  expect(live.warpTransition).toBeNull();
  expect(host.state).toBe('script');
  expect(halfSecondInputFramesRemaining()).toBe(21);
});

// GBFadeOutToBlack writes FadePal1 after its 24th VBlank and returns after the 32nd. OverworldLoop's two DelayFrames
// end on the 34th, and LoadGBPal follows at once. With a load that costs no frames, 10 pictures are black: the fade's
// last eight and two more. The first of those two is drawn on the tick that starts the load (note 287 section 14).
it('draws exactly ten black pictures from FadePal1 to the new map when the load costs no frame', async () => {
  await world('PalletTown', 5, 6, []);
  live.warpToMap('RedsHouse1F', 0, false, { x: 2, y: 6 });
  const darkest = live.captureOverworldTransition().palette[3];
  const black: number[] = [];
  let revealed = -1;
  for (let frame = 0; frame < 40 && revealed < 0; frame++) {
    if (frame > 0) await drive();
    if (!live.warpTransition) { revealed = frame; break; }
    live.renderWarpTransition();
    const points = [[0, 0], [159, 0], [80, 72], [0, 143], [159, 143], [72, 68]];
    if (points.every(([x, y]) => colorAt(x, y).every((value, i) => value === [...darkest, 255][i]))) black.push(frame);
    if (live.warpTransition.phase === 'loading') await live.warpTransition.pending;
  }
  expect(black).toEqual([24, 25, 26, 27, 28, 29, 30, 31, 32, 33]);
  expect(revealed).toBe(34);
  expect(host.state).toBe('overworld');
  expect(halfSecondInputFramesRemaining()).toBe(21);
});

it('ignores every button through F+20, preserves raw edges, and accepts a held direction at F+22', async () => {
  await world('PalletTown', 5, 6, []);
  const completedSteps = host.player.stepsCompleted;
  for (let frame = 0; frame < 40 && host.player.stepsCompleted === completedSteps; frame++) await drive(['down']);
  expect(host.player.stepsCompleted).toBeGreaterThan(completedSteps);
  await drive(); await drive();
  const read = vi.spyOn(joypad, 'readJoypad');
  const sync = vi.spyOn(joypad, 'syncJoypadRead');
  live.warpToMap('PalletTown', 0, false, { x: 5, y: 6 });
  for (let frame = 0; frame < 32; frame++) await drive();
  expect(read).not.toHaveBeenCalled();
  expect(sync).not.toHaveBeenCalled();
  await live.warpTransition!.pending;
  expect(halfSecondInputFramesRemaining()).toBe(23);
  await drive();
  expect(read).not.toHaveBeenCalled();
  await drive(); // F: first pass after the two black ticks
  expect(read).toHaveBeenCalledTimes(1);
  expect(sync).not.toHaveBeenCalled();
  expect(host.state).toBe('overworld');
  expect(halfSecondInputFramesRemaining()).toBe(21);

  for (let frame = 0; frame < 19; frame++) await drive();
  await drive(['down', 'a', 'start']); // F+20
  expect(halfSecondInputFramesRemaining()).toBe(1);
  expect(isHeld('down') || isHeld('a') || isHeld('start')).toBe(false);
  expect(isPressed('a') || isPressed('start')).toBe(false);
  setJoyIgnore('all');
  setJoyIgnore('none');
  expect(halfSecondInputFramesRemaining()).toBe(1);

  await drive(['down', 'a', 'start']); // F+21: the raw held state is visible again.
  expect(halfSecondInputFramesRemaining()).toBe(0);
  expect(isHeld('down')).toBe(true);
  expect(isPressed('a')).toBe(false);
  await drive(['down', 'a', 'start']); // F+22: no false A/START edge, but held direction runs.
  expect(isPassPressed('down')).toBe(false);
  expect(host.player.isMoving).toBe(true); // F+22 uses the held direction without a new edge
  expect(isPassPressed('a')).toBe(false);
  expect(isPassPressed('start')).toBe(false);
  expect(host.state).toBe('overworld');
});

it('leaves an unextracted door at the source with no input lock or map-entry work', async () => {
  await world('Route10', 6, 39, []);
  const source = [host.player.x, host.player.y];
  const music = vi.spyOn(audio, 'playMusic');
  live.warpToMap('UnknownMap_83', 0);
  for (let frame = 0; frame < 32; frame++) await drive();
  await live.warpTransition!.pending;
  expect(live.warpTransition).toBeNull();
  expect(live.mapName).toBe('Route10');
  expect([host.player.x, host.player.y]).toEqual(source);
  expect(host.state).toBe('overworld');
  expect(halfSecondInputFramesRemaining()).toBe(0);
  expect(music).not.toHaveBeenCalled();
});

it('starts the Viridian Mart parcel entry only after the two dark ticks', async () => {
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX']);
  await world('ViridianCity', 5, 5, []);
  live.warpToMap('ViridianMart', 0, false, { x: 3, y: 5 });
  for (let frame = 0; frame < 32; frame++) await drive();
  await live.warpTransition!.pending;
  expect(live.warpTransition?.phase).toBe('dark');
  expect(host.state).toBe('transition');
  expect(host.bag.getCount('OAKS_PARCEL')).toBe(0);
  await drive();
  expect(host.state).toBe('transition');
  await drive();
  expect(live.warpTransition).toBeNull();
  expect(host.state).toBe('script');
  expect(halfSecondInputFramesRemaining()).toBe(21);
});

it('captures every extracted map with all map objects visible and uses the bike sheet for warp and battle captures', async () => {
  const mapDirectory = resolve(__dirname, '../data/maps');
  const names = readdirSync(mapDirectory).filter(file => file.endsWith('.json')).sort();
  expect(host.playerParty).toHaveLength(0);
  let captured = 0, total = 0;
  for (const file of names) {
    const data = JSON.parse(readFileSync(resolve(mapDirectory, file), 'utf8')) as { width: number; height: number };
    const name = file.slice(0, -5);
    await host.handleWarpLoad(name, 0, { x: Math.min(8, data.width * 4 - 1), y: Math.min(8, data.height * 4 - 1) });
    const npcs = host.overworldDeps().npcs;
    npcs.forEach(npc => { npc.hidden = false; });
    updateSprites(npcs, host.gameMap, host.player, host.pikachuFollower);
    expect(() => live.captureOverworldTransition(), name).not.toThrow();
    // Sprites off the screen are never drawn, so stand below each object in turn (checkpoint-03 check, Claude).
    for (const npc of npcs) {
      host.player.setTilePosition(npc.tileX, npc.tileY + 2);
      updateSprites(npcs, host.gameMap, host.player, host.pikachuFollower);
      let capture!: TransitionCapture;
      expect(() => { capture = live.captureOverworldTransition(); }, `${name} slot ${npc.data.textId}`).not.toThrow();
      if (capture.sprites.some(sprite => sprite.slot === npc.data.textId)) captured++;
      total++;
    }
  }
  expect(total).toBeGreaterThan(200);
  expect(captured).toBe(total);

  await world('PalletTown', 5, 5, []);
  setWalkBikeSurfState(1);
  host.player.syncBikeSprite();
  const bike = live.captureOverworldTransition().sprites.find(sprite => sprite.slot === 0)!;
  setWalkBikeSurfState(0);
  host.player.syncBikeSprite();
  const walking = live.captureOverworldTransition().sprites.find(sprite => sprite.slot === 0)!;
  expect(bike.indices).not.toEqual(walking.indices);

  setWalkBikeSurfState(1);
  host.player.syncBikeSprite();
  live.warpToMap('RedsHouse1F', 0, false, { x: 2, y: 7 });
  live.renderWarpTransition();
  const warpBike = live.warpTransition!.capture!.sprites.find(sprite => sprite.slot === 0)!;
  expect(warpBike.indices).toEqual(bike.indices);

  host.reset();
  await world('PalletTown', 5, 5, [mon()]);
  setWalkBikeSurfState(1);
  host.player.syncBikeSprite();
  host.startBattle(mon(19, 3));
  await drive(); await drive();
  expect(live.battleEntry?.capture?.sprites.find(sprite => sprite.slot === 0)?.indices).toEqual(bike.indices);
});

// BattleTransition and GBFadeOutToBlack never call LoadPlayerSpriteGraphics: the ridden sprite stays in OAM slot 0.
it.each([['seel', 1], ['surfing_pikachu', 2]] as const)('keeps the %s sprite while surfing into a battle or a warp', async (sheet, surfPlayerState) => {
  const surf = async () => {
    host.reset();
    await world('Route21', 7, 1, [mon()]);
    setWalkBikeSurfState(2); host.player.surfPlayerState = surfPlayerState;
    host.player.syncBikeSprite(); host.player.direction = 'down';
  };
  const raw = getLoadedRawImageData(`/gfx/sprites/${sheet}.png`);
  const art = Array.from({ length: 256 }, (_, i) => {
    const offset = (Math.floor(i / 16) * raw.width + i % 16) * 4, gray = raw.data[offset];
    return raw.data[offset + 3] === 0 || gray >= 192 ? 0 : gray >= 128 ? 1 : gray >= 64 ? 2 : 3;
  });
  const slot0 = (capture: TransitionCapture | null | undefined) => Array.from(capture!.sprites.find(sprite => sprite.slot === 0)!.indices);

  await surf();
  host.startBattle(mon(72, 5));
  await drive(); await drive();
  expect(slot0(live.battleEntry?.capture)).toEqual(art);

  await surf();
  live.warpToMap('RedsHouse1F', 0, false, { x: 2, y: 7 });
  live.renderWarpTransition();
  expect(slot0(live.warpTransition!.capture)).toEqual(art);
  setWalkBikeSurfState(0);
});

it('plays GO_INSIDE for Oak’s scripted warp action', async () => {
  await world('PalletTown', 5, 5, []);
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  const command: ScriptCommand = { type: 'warp', map: 'OaksLab', warpId: 1 };
  host.startScript([command]);
  for (let frame = 0; frame < 4 && !live.warpTransition; frame++) await drive();
  expect(live.warpTransition).not.toBeNull();
  expect(sound).toHaveBeenCalledWith('go_inside');
});

it('walks into and back out of a house through the live 32-frame warp path', async () => {
  await world('PalletTown', 5, 6, []);
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  for (let frame = 0; frame < 80 && !live.warpTransition; frame++) await drive(['up']);
  expect(live.mapName).toBe('PalletTown');
  expect(live.warpTransition?.phase).toBe('fade');
  expect(live.warpTransition?.frame).toBe(0);
  expect(sound).toHaveBeenCalledWith('go_inside');
  live.renderWarpTransition();
  expect(live.warpTransition!.screen?.bgp).toBe(FADE_TO_BLACK[0][0]);
  for (let frame = 0; frame < 32; frame++) await drive();
  await live.warpTransition!.pending;
  expect(live.mapName).toBe('RedsHouse1F');
  expect(live.warpTransition?.phase).toBe('dark');
  expect(host.state).toBe('transition');
  await host.finishFade();
  for (let frame = 0; frame < 20 && host.player.isMoving; frame++) await drive();
  for (let frame = 0; frame < 120 && live.mapName === 'RedsHouse1F'; frame++) await drive(['down']);
  expect(live.mapName).toBe('PalletTown');
  await live.warpTransition!.pending;
  expect(live.warpTransition?.phase).toBe('dark');
  expect(host.state).toBe('transition');
  await host.finishFade();
});

// Every ordinary warp shares the path, whatever the square looks like (home/overworld.asm WarpFound2).
it.each([
  ['stairs', 'RedsHouse1F', 6, 1, 'right', 'RedsHouse2F', 'go_outside'],
  ['a ladder', 'RockTunnel1F', 5, 4, 'up', 'RockTunnelB1F', 'go_outside'],
  ['a ship cabin', 'SSAnne1F', 23, 9, 'up', 'SSAnne1FRooms', 'go_outside'],
  ['a gate', 'Route2Gate', 4, 6, 'down', 'Route2', 'go_outside'],
] as const)('walks through %s: sound, 32 frames of fade, two black ticks, the map', async (_kind, from, x, y, direction, to, sfx) => {
  await world(from, x, y, []);
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  for (let frame = 0; frame < 80 && !live.warpTransition; frame++) await drive([direction]);
  expect(live.warpTransition).toMatchObject({ phase: 'fade', frame: 0 });
  expect(sound.mock.calls.filter(([name]) => name.startsWith('go_'))).toEqual([[sfx]]);
  for (let frame = 0; frame < 31; frame++) { await drive(); expect(live.warpTransition?.phase).toBe('fade'); expect(host.fade).toBe(0); }
  expect(live.mapName).toBe(from);
  await drive();
  await live.warpTransition!.pending;
  expect(live.mapName).toBe(to);
  await drive();
  expect(host.state).toBe('transition');
  live.renderWarpTransition();
  expect(colorAt(0, 0)).toEqual(colorAt(80, 72));
  await drive();
  expect(live.warpTransition).toBeNull();
  expect(host.state).toBe('overworld');
  expect(host.fade).toBe(0);
});

it('a shut door walked into leaves the player on it, able to walk off at once', async () => {
  await world('Route10', 6, 40, []);
  for (let frame = 0; frame < 80 && !live.warpTransition; frame++) await drive(['up']);
  expect(live.warpTransition?.phase).toBe('fade');
  for (let frame = 0; frame < 32; frame++) await drive();
  await live.warpTransition?.pending;
  expect([live.mapName, host.player.mapStepX, host.player.mapStepY, host.state]).toEqual(['Route10', 6, 39, 'overworld']);
  for (let frame = 0; frame < 20 && host.player.mapStepY === 39; frame++) await drive(['down']);
  expect(host.player.mapStepY).toBe(40);
});

it('the step out of a door runs under the lock; a held direction then waits for F+22', async () => {
  await world('RedsHouse1F', 3, 6, []);
  for (let frame = 0; frame < 80 && !live.warpTransition; frame++) await drive(['down']);
  for (let frame = 0; frame < 32; frame++) await drive(['left']);
  await live.warpTransition!.pending;
  await drive(['left']);
  await drive(['left']); // F
  expect([live.mapName, host.player.mapStepY]).toEqual(['PalletTown', 5]);
  expect(host.player.direction).toBe('down'); // the simulated step, not the held LEFT
  for (let frame = 1; frame <= 21; frame++) {
    await drive(['left']);
    expect(host.player.direction, `F+${frame}`).toBe('down');
    expect(host.player.justTurned, `F+${frame}`).toBe(false);
  }
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([5, 6]);
  await drive(['left']); // F+22: the turning pass, which jumps back to OverworldLoop without UpdateSprites
  expect(host.player.justTurned).toBe(true);
  await drive(['left']); await drive(['left']);
  expect(host.player.direction).toBe('left');
  expect(host.player.isMoving).toBe(true);
});

it('a button does nothing to a text box an entry script opens under the lock', async () => {
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX']);
  await world('ViridianCity', 5, 5, []);
  live.warpToMap('ViridianMart', 0, false, { x: 3, y: 5 });
  for (let frame = 0; frame < 32; frame++) await drive();
  await live.warpTransition!.pending;
  await drive(); await drive(); // F
  expect(host.state).toBe('script');
  for (let frame = 1; frame <= 20; frame++) {
    await drive(frame % 2 ? ['a', 'b'] : []);
    expect(isPressed('a') || isHeld('a') || isHeld('b'), `F+${frame}`).toBe(false);
  }
  await drive(['a']); // F+21
  expect(isPressed('a')).toBe(true);
});

it.each(['out', 'in'] as const)('a script GB fade (%s) still draws its own four steps through the shared drawing code', async direction => {
  await world('PalletTown', 5, 6, []);
  const capture = live.captureOverworldTransition(), player = capture.sprites.find(sprite => sprite.slot === 0)!;
  const pixel = player.indices.findIndex(index => index === 1), [x, y] = [player.x + pixel % 16, player.y + Math.floor(pixel / 16)];
  const steps = direction === 'out' ? FADE_TO_BLACK : [...FADE_TO_BLACK].reverse();
  host.startScript([{ type: 'gbFade', direction }]);
  for (let frame = 0; frame < 4 && !live.renderScriptGbFade(); frame++) await drive();
  for (let step = 0; step < 4; step++) {
    expect(live.renderScriptGbFade()).toBe(true);
    const obp0 = steps[step][1];
    expect(colorAt(x, y), `${direction} step ${step}`).toEqual([...player.palette[(obp0 >> 2) & 3], 255]);
    for (let frame = 0; frame < 8; frame++) await drive();
  }
  expect(live.renderScriptGbFade()).toBe(direction === 'out');
  if (direction === 'out') expect(colorAt(x, y)).toEqual([...player.palette[3]!, 255]);
});
