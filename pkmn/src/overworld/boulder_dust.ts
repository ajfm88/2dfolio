import type { Direction } from '../core';

/** LoadSmokeTileFourTimes (4), eight Delay3 steps (24), then two sprite-copy delays (4). */
export class BoulderDustAnimation {
  age = 0;
  get complete(): boolean { return this.age >= 32; }
  get smokeVisible(): boolean { return this.age >= 4; }
  /** Each OAM step and palette XOR happen before its three-frame delay. */
  get step(): number { return this.smokeVisible ? Math.min(8, 1 + Math.floor((this.age - 4) / 3)) : 0; }
  get objectPalette(): number { return this.step & 1 ? 0x80 : 0xe4; }
  advance(): void { if (!this.complete) this.age++; }
}

/** BoulderDustAnimationOffsets less OAM's +8,+16, from the player's drawn sprite (4 px above
 * the step square). The block moves one pixel toward Red per step. */
export function boulderDustOffset(direction: Direction, step: number): { x: number; y: number } {
  const base: Record<Direction, { x: number; y: number }> = {
    down: { x: 0, y: 36 }, up: { x: 0, y: -28 },
    left: { x: -32, y: 4 }, right: { x: 32, y: 4 },
  };
  const towardPlayer: Record<Direction, { x: number; y: number }> = {
    down: { x: 0, y: -1 }, up: { x: 0, y: 1 },
    left: { x: 1, y: 0 }, right: { x: -1, y: 0 },
  };
  return { x: base[direction].x + towardPlayer[direction].x * step,
    y: base[direction].y + towardPlayer[direction].y * step };
}

/** The four final canvas tile positions, in OAM order. `playerY` is the drawn sprite's top, not the step square's. */
export function boulderDustTiles(direction: Direction, step: number, playerX: number, playerY: number) {
  const offset = boulderDustOffset(direction, step);
  const x = playerX + offset.x, y = playerY + offset.y;
  return [0, 1, 2, 3].map(i => ({ x: x + (i & 1) * 8, y: y + (i >> 1) * 8 }));
}

/** BG shades apply first, then OAM 36-39, then the ordinary sprite slots. */
export function drawBehindActors(applyBackground: () => void, drawDust: () => void, drawActors: () => void): void {
  applyBackground();
  drawDust();
  drawActors();
}
