vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { describe, expect, it, vi } from 'vitest';
import type { Direction } from '../core';
import type { GameMap } from './map';
import type { Npc } from './npc';
import type { Player } from './player';
import { boulderDestinationBlocked, boulderInFront, tryPushingBoulder } from './boulder';
import { getSpriteIndex, setSpriteIndex } from './sprite_index';
import { setStrengthActive } from '../events';
import { BoulderDustAnimation, boulderDustOffset, boulderDustTiles, drawBehindActors } from './boulder_dust';

interface SceneOptions {
  tileset?: string;
  walkable?: boolean;
  standing?: number;
  destination?: number;
}

function scene(options: SceneOptions = {}) {
  const player = { tileX: 10, tileY: 10, mapStepX: 5, mapStepY: 5 } as Player;
  const gameMap = {
    mapData: { tileset: options.tileset ?? 'CAVERN' },
    isWalkable: vi.fn(() => options.walkable ?? true),
    getTileAt: vi.fn((_x: number, y: number) => y === 11 ? options.standing ?? 0 : options.destination ?? 0),
  } as unknown as GameMap;
  const boulder = { mapStepX: 5, mapStepY: 4 } as Npc;
  return { player, gameMap, boulder };
}

describe('generic boulder destination checks (F2 checkpoint-03)', () => {
  it('clears BIT_FACE_PLAYER before rejecting a front sprite whose byte 2 is not $10', () => {
    const player = { direction: 'right', collisionSprite: () => ({ slot: 0, available: true,
      x: 64, y: 60, vx: 0, vy: 0 }) } as unknown as Player;
    const clearFacePlayerRequest = vi.fn();
    const npc = { movementByte2: 0x00, clearFacePlayerRequest, collisionSprite: () => ({ slot: 1,
      available: true, x: 80, y: 60, vx: 0, vy: 0 }) } as unknown as Npc;
    const pikachuFollower = { visible: false } as never;
    expect(boulderInFront({ player, gameMap: {} as GameMap, npcs: [npc], pikachuFollower })).toBeNull();
    expect(clearFacePlayerRequest).toHaveBeenCalledOnce();
  });

  it('writes hSpriteIndex on every pass with STRENGTH on: 0 with nothing in front, 15 for PIKACHU, nothing with STRENGTH off', () => {
    const player = { direction: 'right', collisionSprite: () => ({ slot: 0, available: true,
      x: 64, y: 60, vx: 0, vy: 0 }) } as unknown as Player;
    const clearFacePlayerRequest = vi.fn();
    const follower = (visible: boolean) => ({ visible, clearFacePlayerRequest, collisionSprite: () => ({ slot: 15,
      available: visible, x: 80, y: 60, vx: 0, vy: 0 }) }) as never;
    const deps = (visible: boolean) => ({ player, gameMap: {} as GameMap, npcs: [], pikachuFollower: follower(visible) });
    setStrengthActive(false); setSpriteIndex(7);
    tryPushingBoulder(deps(true));
    expect(getSpriteIndex()).toBe(7);
    setStrengthActive(true);
    tryPushingBoulder(deps(true));
    expect([getSpriteIndex(), clearFacePlayerRequest.mock.calls.length]).toEqual([15, 1]);
    tryPushingBoulder(deps(false));
    expect(getSpriteIndex()).toBe(0);
    setStrengthActive(false);
  });

  it('blocks an impassable two-ahead tile', () => {
    const { player, gameMap, boulder } = scene({ walkable: false });
    expect(boulderDestinationBlocked(player, gameMap, [boulder], boulder, 'up')).toBe(true);
    expect(gameMap.isWalkable).toHaveBeenCalledWith(10, 6);
  });

  it('blocks a sprite at the two-ahead destination even when hidden', () => {
    const { player, gameMap, boulder } = scene();
    const takenCandy = { mapStepX: 5, mapStepY: 3, hidden: true } as Npc;
    expect(boulderDestinationBlocked(player, gameMap, [boulder, takenCandy], boulder, 'up')).toBe(true);
  });

  it('reads the land pair from the player tile to the two-ahead tile', () => {
    const { player, gameMap, boulder } = scene({ tileset: 'CAVERN', standing: 0x20, destination: 0x05 });
    expect(boulderDestinationBlocked(player, gameMap, [boulder], boulder, 'up')).toBe(true);
    expect(gameMap.getTileAt).toHaveBeenCalledWith(10, 11);
    expect(gameMap.getTileAt).toHaveBeenCalledWith(10, 7);
  });

  it('blocks stairs at the destination and does not treat Pikachu as a map sprite', () => {
    const stairs = scene({ destination: 0x15 });
    expect(boulderDestinationBlocked(stairs.player, stairs.gameMap, [stairs.boulder], stairs.boulder, 'up')).toBe(true);
    const open = scene();
    // Pikachu is not in the wNumSprites list passed by the cartridge collision routine.
    expect(boulderDestinationBlocked(open.player, open.gameMap, [open.boulder], open.boulder, 'up')).toBe(false);
  });
});

describe('BoulderDustAnimation (cut.asm offsets and AnimateBoulderDust)', () => {
  it('applies the map BG palette before OAM 36-39 smoke, then draws the actors over it', () => {
    const order: string[] = [];
    drawBehindActors(() => order.push('map-palette'), () => order.push('dust-slots-36-39'),
      () => order.push('actor-slots-0-15'));
    expect(order).toEqual(['map-palette', 'dust-slots-36-39', 'actor-slots-0-15']);
  });

  it('traces four tile-load frames, eight three-frame steps, then four sprite-load frames', () => {
    const animation = new BoulderDustAnimation();
    expect([animation.age, animation.step, animation.smokeVisible, animation.complete]).toEqual([0, 0, false, false]);
    for (let frame = 0; frame < 4; frame++) animation.advance();
    expect([animation.age, animation.step, animation.objectPalette, animation.smokeVisible]).toEqual([4, 1, 0x80, true]);
    for (let frame = 4; frame < 7; frame++) animation.advance();
    expect([animation.age, animation.step, animation.objectPalette]).toEqual([7, 2, 0xe4]);
    for (let frame = 7; frame < 28; frame++) animation.advance();
    expect([animation.age, animation.step, animation.objectPalette, animation.complete]).toEqual([28, 8, 0xe4, false]);
    for (let frame = 28; frame < 32; frame++) animation.advance();
    expect([animation.age, animation.step, animation.smokeVisible, animation.complete]).toEqual([32, 8, true, true]);
    animation.advance();
    expect(animation.age).toBe(32);
  });

  it.each([
    ['down', { x: 0, y: 36 }, { x: 0, y: 28 }],
    ['up', { x: 0, y: -28 }, { x: 0, y: -20 }],
    ['left', { x: -32, y: 4 }, { x: -24, y: 4 }],
    ['right', { x: 32, y: 4 }, { x: 24, y: 4 }],
  ] as const)('places the smoke two blocks ahead facing %s and advances one pixel toward Red',
    (direction: Direction, first, eighth) => {
      expect(boulderDustOffset(direction, 0)).toEqual(first);
      expect(boulderDustOffset(direction, 8)).toEqual(eighth);
      const drawn = (step: number) => boulderDustTiles(direction, step, 64, 56);
      expect(drawn(0)).toEqual([
        { x: 64 + first.x, y: 56 + first.y }, { x: 72 + first.x, y: 56 + first.y },
        { x: 64 + first.x, y: 64 + first.y }, { x: 72 + first.x, y: 64 + first.y },
      ]);
      expect(drawn(8)).toEqual([
        { x: 64 + eighth.x, y: 56 + eighth.y }, { x: 72 + eighth.x, y: 56 + eighth.y },
        { x: 64 + eighth.x, y: 64 + eighth.y }, { x: 72 + eighth.x, y: 64 + eighth.y },
      ]);
    });
});
