import { host, tick } from './main_battle_rig';
import { landTilePairCollision } from '../overworld/tile_pair_collision';

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY];

/** One map step by held input: until the square or the map changes, and the player has come to rest. */
export async function step(dir: 'up' | 'down' | 'left' | 'right'): Promise<void> {
  const before = at().join();
  for (let i = 0; i < 60 && at().join() === before; i++) { tick([dir]); await Promise.resolve(); }
  for (let i = 0; i < 240 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); i++) {
    tick(); await Promise.resolve();
  }
}

export async function steps(path: string): Promise<void> {
  const dirs = { U: 'up', D: 'down', L: 'left', R: 'right' } as const;
  for (const [, dir, count] of path.matchAll(/([UDLR])(\d*)/g)) {
    for (let i = 0; i < Number(count || 1); i++) await step(dirs[dir as keyof typeof dirs]);
  }
}

export function reachable(start: readonly [number, number], goal: readonly [number, number]): boolean {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[...start]];
  const seen = new Set([key(...start)]);
  const directions = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    if (x === goal[0] && y === goal[1]) return true;
    for (const [dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      const standing = host.gameMap.getTileAt(2 * x, 2 * y + 1);
      const front = host.gameMap.getTileAt(2 * nx, 2 * ny + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); queue.push([nx, ny]);
    }
  }
  return false;
}
