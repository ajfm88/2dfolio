// scripts/SilphCo2F.asm through SilphCo5F.asm and engine/events/card_key.asm.
import { hasFlag, setFlag } from '../events';
import { BLOCK_SIZE } from '../core';
import type { Direction } from '../core';
import { isReplaceTileBlockInRedrawRange } from './map_block_redraw';
import type { Player } from './player';
import type { GameMap } from './map';
import type { OverworldAction, OverworldDeps, OverworldState } from './overworld_controller';

export interface SilphCoDoor {
  mapName: string;
  x: number;
  y: number;
  closedBlock: number;
  openBlock?: number;
  flag: string;
  approaches: readonly { x: number; y: number; direction: Direction }[];
}

const sides = (...rows: readonly [number, number, Direction][]) => rows.map(([x, y, direction]) => ({ x, y, direction }));

/** GateCoordinates order in the four floor scripts; X and Y are map blocks. */
export const SILPH_CO_DOORS: readonly SilphCoDoor[] = [
  { mapName: 'SilphCo2F', x: 2, y: 2, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_2_UNLOCKED_DOOR1', approaches: sides([4,3,'down'], [5,3,'down'], [4,5,'up'], [5,5,'up']) },
  { mapName: 'SilphCo2F', x: 2, y: 5, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_2_UNLOCKED_DOOR2', approaches: sides([4,9,'down'], [5,9,'down'], [4,11,'up'], [5,11,'up']) },
  { mapName: 'SilphCo3F', x: 4, y: 4, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_3_UNLOCKED_DOOR1', approaches: sides([10,8,'left'], [10,9,'left'], [8,8,'right'], [8,9,'right']) },
  { mapName: 'SilphCo3F', x: 8, y: 4, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_3_UNLOCKED_DOOR2', approaches: sides([18,8,'left'], [18,9,'left'], [16,8,'right'], [16,9,'right']) },
  { mapName: 'SilphCo4F', x: 2, y: 6, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_4_UNLOCKED_DOOR1', approaches: sides([4,13,'up'], [5,13,'up'], [4,11,'down'], [5,11,'down']) },
  { mapName: 'SilphCo4F', x: 6, y: 4, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_4_UNLOCKED_DOOR2', approaches: sides([12,9,'up'], [13,9,'up'], [12,7,'down'], [13,7,'down']) },
  { mapName: 'SilphCo5F', x: 3, y: 2, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_5_UNLOCKED_DOOR1', approaches: sides([8,4,'left'], [8,5,'left'], [6,4,'right'], [6,5,'right']) },
  { mapName: 'SilphCo5F', x: 3, y: 6, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_5_UNLOCKED_DOOR2', approaches: sides([6,12,'right'], [6,13,'right'], [8,12,'left'], [8,13,'left']) },
  { mapName: 'SilphCo5F', x: 7, y: 5, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_5_UNLOCKED_DOOR3', approaches: sides([16,10,'left'], [16,11,'left'], [14,10,'right'], [14,11,'right']) },
  { mapName: 'SilphCo6F', x: 2, y: 6, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_6_UNLOCKED_DOOR', approaches: sides([6,12,'left'], [6,13,'left'], [4,12,'right'], [4,13,'right']) },
  { mapName: 'SilphCo7F', x: 5, y: 3, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_7_UNLOCKED_DOOR1', approaches: sides([10,5,'down'], [11,5,'down'], [10,7,'up'], [11,7,'up']) },
  { mapName: 'SilphCo7F', x: 10, y: 2, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_7_UNLOCKED_DOOR2', approaches: sides([20,3,'down'], [21,3,'down'], [20,5,'up'], [21,5,'up']) },
  { mapName: 'SilphCo7F', x: 10, y: 6, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_7_UNLOCKED_DOOR3', approaches: sides([20,13,'up'], [21,13,'up'], [20,11,'down'], [21,11,'down']) },
  { mapName: 'SilphCo8F', x: 3, y: 4, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_8_UNLOCKED_DOOR', approaches: sides([8,8,'left'], [8,9,'left'], [6,8,'right'], [6,9,'right']) },
  { mapName: 'SilphCo9F', x: 1, y: 4, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_9_UNLOCKED_DOOR1', approaches: sides([4,8,'left'], [4,9,'left'], [2,8,'right'], [2,9,'right']) },
  { mapName: 'SilphCo9F', x: 9, y: 2, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_9_UNLOCKED_DOOR2', approaches: sides([18,3,'down'], [19,3,'down'], [18,5,'up'], [19,5,'up']) },
  { mapName: 'SilphCo9F', x: 9, y: 5, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_9_UNLOCKED_DOOR3', approaches: sides([18,11,'up'], [19,11,'up'], [18,9,'down'], [19,9,'down']) },
  { mapName: 'SilphCo9F', x: 5, y: 6, closedBlock: 0x5f, flag: 'EVENT_SILPH_CO_9_UNLOCKED_DOOR4', approaches: sides([12,12,'left'], [12,13,'left'], [10,12,'right'], [10,13,'right']) },
  { mapName: 'SilphCo10F', x: 5, y: 4, closedBlock: 0x54, flag: 'EVENT_SILPH_CO_10_UNLOCKED_DOOR', approaches: sides([10,7,'down'], [11,7,'down'], [10,9,'up'], [11,9,'up']) },
  { mapName: 'SilphCo11F', x: 3, y: 6, closedBlock: 0x20, openBlock: 0x03, flag: 'EVENT_SILPH_CO_11_UNLOCKED_DOOR', approaches: sides([6,14,'up'], [7,14,'up']) },
];

/** PrintCardKeyText's `$18` / `$24` facing-tile test, with the door block coordinates. */
export function cardKeyDoorInFront(gameMap: GameMap, mapName: string, player: Player): SilphCoDoor | null {
  const facing = player.getFacingTile();
  const tile = gameMap.getTileAt(facing.tx, facing.ty + 1);
  if (tile !== 0x18 && tile !== 0x24 && !(mapName === 'SilphCo11F' && tile === 0x5e)) return null;
  const x = Math.floor(facing.tx / BLOCK_SIZE);
  const y = Math.floor(facing.ty / BLOCK_SIZE);
  return SILPH_CO_DOORS.find(door => door.mapName === mapName && door.x === x && door.y === y) ?? null;
}

/** The four SilphCo*GateCallbackScript routines, including sequential visible redraws. */
export function silphCoGateCallback(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  if (battleLost) return null;
  const { currentMapName, gameMap, player } = deps;
  const doors = SILPH_CO_DOORS.filter(door => door.mapName === currentMapName);
  if (doors.length === 0) return null;

  if (ow.curMapLoaded1) {
    ow.curMapLoaded1 = false;
    const opened = ow.cardKeyDoor;
    if (opened?.mapName === currentMapName) {
      const door = doors.find(candidate => candidate.x === opened.x && candidate.y === opened.y);
      if (door) setFlag(door.flag);
    }
    ow.cardKeyDoor = null;
    ow.silphCoDoorsToClose = doors.filter(door => !hasFlag(door.flag));
  }

  while (ow.silphCoDoorsToClose.length > 0) {
    const door = ow.silphCoDoorsToClose.shift()!;
    if (!isReplaceTileBlockInRedrawRange(player.mapStepX, player.mapStepY, gameMap.width, door.x, door.y)) {
      gameMap.replaceBlock(door.x, door.y, door.closedBlock);
      continue;
    }
    return { type: 'mapBlockRedraw', x: door.x, y: door.y, block: door.closedBlock, resume: 'mapScript' };
  }
  return null;
}
