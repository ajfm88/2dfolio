import { afterEach, describe, expect, it } from 'vitest';
import {
  getTileAnimationState, loadTileAnimationHeader, resetAnimatedTilePatterns,
  resetTileAnimationForCartridge, serviceTileAnimationVBlank, setFlowerTilePatterns,
  setTileAnimationFlag, suspendTileAnimations, tileBytesFromGrayscale,
  TILE_ANIM_NONE, TILE_ANIM_WATER, TILE_ANIM_WATER_FLOWER,
} from './tile_animation';

const bytes = (value: number): Uint8Array => new Uint8Array(16).fill(value);
const service = (frames: number, hasVBlank = true, ly = 0x90): void => {
  for (let frame = 0; frame < frames; frame++) serviceTileAnimationVBlank(hasVBlank, ly);
};

function reset(): void {
  resetTileAnimationForCartridge();
  setFlowerTilePatterns([bytes(0x11), bytes(0x22), bytes(0x33)]);
  resetAnimatedTilePatterns(bytes(0x00), bytes(0x01));
}

afterEach(reset);

describe('UpdateMovingBgTiles', () => {
  it('does nothing for no animation, an unserviced VBlank, or LY below $90', () => {
    reset();
    serviceTileAnimationVBlank(true);
    expect(getTileAnimationState().counter1).toBe(0);
    setTileAnimationFlag(TILE_ANIM_WATER);
    service(20, false);
    service(20, true, 0x8f);
    expect(getTileAnimationState()).toMatchObject({ counter1: 0, counter2: 0 });
    expect(getTileAnimationState().pixels.water).toEqual(bytes(0x01));
  });

  it('updates water on frame 20, rotates right, and resets counter1 for WATER', () => {
    reset();
    setTileAnimationFlag(TILE_ANIM_WATER);
    service(19);
    expect(getTileAnimationState()).toMatchObject({ counter1: 19, counter2: 0 });
    expect(getTileAnimationState().pixels.water).toEqual(bytes(0x01));
    service(1);
    expect(getTileAnimationState()).toMatchObject({ counter1: 0, counter2: 1 });
    expect(getTileAnimationState().pixels.water).toEqual(bytes(0x80));
  });

  it('uses counter2 bit 2 for direction and wraps the water counter with AND 7', () => {
    reset();
    setTileAnimationFlag(TILE_ANIM_WATER);
    const firstByteAfterUpdate = [0x80, 0x40, 0x20, 0x40, 0x80, 0x01, 0x02, 0x01];
    for (let step = 0; step < firstByteAfterUpdate.length; step++) {
      service(20);
      const state = getTileAnimationState();
      expect(state.counter2).toBe((step + 1) & 7);
      expect(state.pixels.water[0]).toBe(firstByteAfterUpdate[step]);
    }
  });

  it('runs WATER_FLOWER through the 20/21 sequence and selects all three ROM frames', () => {
    reset();
    setTileAnimationFlag(TILE_ANIM_WATER_FLOWER);
    service(20);
    expect(getTileAnimationState()).toMatchObject({ counter1: 20, counter2: 1 });
    expect(getTileAnimationState().pixels.water[0]).toBe(0x80);
    service(1);
    expect(getTileAnimationState()).toMatchObject({ counter1: 0, counter2: 1 });
    expect(getTileAnimationState().pixels.flower).toEqual(bytes(0x11));
    service(21);
    expect(getTileAnimationState().pixels.flower).toEqual(bytes(0x22));
    service(21);
    expect(getTileAnimationState().pixels.flower).toEqual(bytes(0x33));
    service(21);
    expect(getTileAnimationState().pixels.flower).toEqual(bytes(0x11));
  });

  it('loads a tileset header by resetting counter1 while preserving counter2', () => {
    reset();
    setTileAnimationFlag(TILE_ANIM_WATER);
    service(20);
    service(7);
    expect(getTileAnimationState()).toMatchObject({ counter1: 7, counter2: 1 });
    loadTileAnimationHeader(TILE_ANIM_WATER_FLOWER);
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: TILE_ANIM_WATER_FLOWER, counter1: 0, counter2: 1 });
  });

  it('reloads ROM tile pixels without changing the flag or either counter', () => {
    reset();
    setTileAnimationFlag(TILE_ANIM_WATER_FLOWER);
    service(20);
    service(8);
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: TILE_ANIM_WATER_FLOWER, counter1: 7, counter2: 1 });
    resetAnimatedTilePatterns(bytes(0x44), bytes(0x55));
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: TILE_ANIM_WATER_FLOWER, counter1: 7, counter2: 1 });
    expect(getTileAnimationState().pixels).toEqual({ flower: bytes(0x44), water: bytes(0x55) });
  });

  it('clears both counters only for cartridge Init', () => {
    reset();
    setTileAnimationFlag(TILE_ANIM_WATER);
    service(20);
    service(4);
    resetTileAnimationForCartridge();
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: TILE_ANIM_NONE, counter1: 0, counter2: 0 });
  });

  it('suspends only the flag and restores it exactly once', () => {
    reset();
    setTileAnimationFlag(TILE_ANIM_WATER_FLOWER);
    service(9);
    const restore = suspendTileAnimations();
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: 0, counter1: 9, counter2: 0 });
    service(25);
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: 0, counter1: 9, counter2: 0 });
    restore(); restore();
    expect(getTileAnimationState()).toMatchObject({ hTileAnimations: TILE_ANIM_WATER_FLOWER, counter1: 9, counter2: 0 });
    service(1);
    expect(getTileAnimationState().counter1).toBe(10);
  });

  it('packs tile $14 from the grayscale PNG bitplanes in Game Boy order', () => {
    const data = new Uint8ClampedArray(8 * 8 * 4);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const shade = (x + y) & 3;
      const gray = [255, 170, 85, 0][shade];
      const offset = (y * 8 + x) * 4;
      data.set([gray, gray, gray, 255], offset);
    }
    expect(Array.from(tileBytesFromGrayscale({ data, width: 8, height: 8 }, 0))).toEqual([
      0x55, 0x33, 0xaa, 0x66, 0x55, 0xcc, 0xaa, 0x99,
      0x55, 0x33, 0xaa, 0x66, 0x55, 0xcc, 0xaa, 0x99,
    ]);
  });
});
