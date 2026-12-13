import { describe, expect, it } from 'vitest';
import { cutSpriteTiles } from './cut_picture';
import type { Direction } from '../core';

const offsets = [{ x: 8, y: 36 }, { x: 8, y: 4 }, { x: -8, y: 20 }, { x: 24, y: 20 }];
const origin = { down: [64, 76], up: [64, 44], left: [48, 60], right: [80, 60] } as const;
const positions = (tiles: ReturnType<typeof cutSpriteTiles>, x: number, y: number) =>
  tiles.map(tile => [tile.x - x, tile.y - y]);

describe('Cut shadow OAM 36–39', () => {
  it.each(['down', 'up', 'left', 'right'] as const)('tree %s has the cartridge tiles, movement and alternating OBP1', direction => {
    const [x, y] = origin[direction];
    const at = (age: number) => cutSpriteTiles(age, false, direction as Direction, 64, 56, offsets);
    expect(at(4)).toEqual([]);
    const still = at(5);
    expect(positions(still, x, y)).toEqual([[0, 0], [8, 0], [0, 8], [8, 8]]);
    expect(still.map(tile => [tile.slot, tile.tile, tile.flipX, tile.flipY, tile.palette]))
      .toEqual([[36, 0x2d, false, false, 0xe4], [37, 0x2e, false, false, 0xe4],
        [38, 0x3d, false, false, 0xe4], [39, 0x3e, false, false, 0xe4]]);
    expect(positions(at(17), x, y)).toEqual([[1, 0], [9, 0], [-1, 8], [7, 8]]);
    expect(at(17).map(tile => tile.palette)).toEqual([0x80, 0x80, 0x80, 0x80]);
    expect(positions(at(18), x, y)).toEqual([[2, 0], [10, 0], [-2, 8], [6, 8]]);
    expect(at(18).map(tile => tile.palette)).toEqual([0xe4, 0xe4, 0xe4, 0xe4]);
    expect(positions(at(24), x, y)).toEqual([[8, 0], [16, 0], [-8, 8], [0, 8]]);
    expect(at(25)).toEqual(at(24)); expect(at(26)).toEqual(at(24));
    expect(at(27)).toEqual(at(24)); expect(at(28)).toEqual([]);
  });

  it.each(['down', 'up', 'left', 'right'] as const)('grass %s swaps OAM pairs and shifts Y after move 16', direction => {
    const [x, y] = origin[direction];
    const at = (age: number) => cutSpriteTiles(age, true, direction as Direction, 64, 56, offsets);
    const still = at(7);
    expect(positions(still, x, y)).toEqual([[0, 0], [8, 0], [0, 8], [8, 8]]);
    expect(still.map(tile => [tile.slot, tile.tile, tile.flipX, tile.flipY, tile.palette]))
      .toEqual([[36, 6, true, false, 0xd0], [37, 6, false, true, 0xd0],
        [38, 6, true, false, 0xd0], [39, 6, false, true, 0xd0]]);
    expect(positions(at(19), x, y)).toEqual([[1, 0], [10, 0], [-2, 8], [7, 8]]);
    expect(positions(at(20), x, y)).toEqual([[2, 0], [12, 0], [-4, 8], [6, 8]]);
    expect(positions(at(26), x, y)).toEqual([[8, 0], [24, 0], [-16, 8], [0, 8]]);
    expect(positions(at(27), x, y)).toEqual([[-15, 8], [2, 8], [6, 0], [23, 0]]);
    expect(positions(at(34), x, y)).toEqual([[-8, 8], [16, 8], [-8, 0], [16, 0]]);
    expect(positions(at(35), x, y)).toEqual([[-7, 2], [18, 2], [-10, 10], [15, 10]]);
    expect(positions(at(50), x, y)).toEqual([[-16, 10], [24, 10], [-16, 2], [24, 2]]);
    expect(at(51)).toEqual(at(50)); expect(at(52)).toEqual(at(50));
    expect(at(53)).toEqual(at(50)); expect(at(54)).toEqual([]);
    for (let age = 7; age <= 53; age++) expect(at(age).every(tile => tile.palette === 0xd0)).toBe(true);
  });
});
