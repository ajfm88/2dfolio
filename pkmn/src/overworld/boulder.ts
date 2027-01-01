// TryPushingBoulder / CheckForCollisionWhenPushingBoulder (Yellow ASM).
import type { Direction } from '../core';
import type { GameMap } from './map';
import type { Npc } from './npc';
import type { Player } from './player';
import type { PikachuFollower } from '../pikachu/pikachu_follower';
import { joyHeldAtRead, PAD } from '../input';
import { isStrengthActive, isBoulderDustActive, hasTriedPushingBoulder,
  setTriedPushingBoulder, setBoulderDustActive, resetBoulderPushFlags, finishBoulderDust } from '../events';
import { spriteInFront } from './sprite_collision';
import { spriteTable } from './sprites';
import { getSpriteIndex, setSpriteIndex } from './sprite_index';
import { landTilePairCollision } from './tile_pair_collision';
import { setJoyIgnore } from '../input/joy_ignore';
import { playSFX } from '../audio';

export const BOULDER_MOVEMENT_BYTE_2 = 0x10;
/** wBoulderSpriteIndex: the slot TryPushingBoulder found in front, kept for DoBoulderDustAnimation's end. */
let boulderSpriteIndex = 0;
const D_PAD = PAD.up | PAD.down | PAD.left | PAD.right;
const STEP: Record<Direction, { x: number; y: number; pad: number }> = {
  up: { x: 0, y: -1, pad: PAD.up }, down: { x: 0, y: 1, pad: PAD.down },
  left: { x: -1, y: 0, pad: PAD.left }, right: { x: 1, y: 0, pad: PAD.right },
};

export interface BoulderPushDeps {
  player: Player;
  gameMap: GameMap;
  npcs: Npc[];
  pikachuFollower: PikachuFollower;
}

/** IsSpriteInFrontOfPlayer clears BIT_FACE_PLAYER for the front sprite before checking byte 2. */
export function boulderInFront(deps: BoulderPushDeps): Npc | null {
  const front = spriteInFront(spriteTable(deps.player, deps.npcs, deps.pikachuFollower), deps.player.direction);
  if (!front) return null;
  setSpriteIndex(front.slot); // IsSpriteInFrontOfPlayer's hSpriteIndex write (home/overworld.asm:1166-1167)
  if (front.slot === 15) deps.pikachuFollower.clearFacePlayerRequest();
  else deps.npcs[front.slot - 1]?.clearFacePlayerRequest();
  if (front.slot > deps.npcs.length) return null;
  const npc = deps.npcs[front.slot - 1];
  return npc?.movementByte2 === BOULDER_MOVEMENT_BYTE_2 ? npc : null;
}

/** Check the tile two steps ahead, the player-to-destination tile pair, stairs, then all
 * map sprites. Pikachu is a live slot for the front test, but is not in wNumSprites here. */
export function boulderDestinationBlocked(
  player: Player, gameMap: GameMap, npcs: readonly Npc[], boulder: Npc, direction: Direction,
): boolean {
  const step = STEP[direction];
  const targetX = player.tileX + step.x * 4;
  const targetY = player.tileY + step.y * 4;
  if (!gameMap.isWalkable(targetX, targetY)) return true;
  const standingTile = gameMap.getTileAt(player.tileX, player.tileY + 1);
  const destinationTile = gameMap.getTileAt(targetX, targetY + 1);
  if (landTilePairCollision(gameMap.mapData?.tileset, standingTile, destinationTile)) return true;
  if (destinationTile === 0x15) return true;
  const destinationStep = {
    x: player.mapStepX + step.x * 2,
    y: player.mapStepY + step.y * 2,
  };
  return npcs.some(npc => npc !== boulder
    && npc.mapStepX === destinationStep.x && npc.mapStepY === destinationStep.y);
}

/** One TryPushingBoulder call, before this pass's joypad read. */
export function tryPushingBoulder(deps: BoulderPushDeps): void {
  if (!isStrengthActive() || isBoulderDustActive()) return;

  setSpriteIndex(0); // push_boulder.asm:8-9, on every pass while STRENGTH is on and no dust is running
  const boulder = boulderInFront(deps);
  boulderSpriteIndex = getSpriteIndex(); // push_boulder.asm:11-12: wBoulderSpriteIndex, 0 when nothing is in front
  if (!boulder) {
    resetBoulderPushFlags();
    return;
  }
  if (!hasTriedPushingBoulder()) {
    setTriedPushingBoulder(true);
    return;
  }

  const held = joyHeldAtRead();
  if ((held & D_PAD) === 0) return;
  if (boulderDestinationBlocked(deps.player, deps.gameMap, deps.npcs, boulder, deps.player.direction)) {
    resetBoulderPushFlags();
    return;
  }
  if ((held & STEP[deps.player.direction].pad) === 0) return;

  boulder.startBoulderMove(deps.player.direction);
  setJoyIgnore('all');
  playSFX('push_boulder');
  setBoulderDustActive(true);
}

/** The source resumes DoBoulderDustAnimation once MoveSprite's script bit has cleared. */
export function boulderReadyForDust(npcs: readonly Npc[]): Npc | null {
  if (!isBoulderDustActive()) return null;
  const boulder = npcs.find(npc => npc.data.movementByte2 === BOULDER_MOVEMENT_BYTE_2
    && npc.movementByte2 === 0xff);
  if (!boulder || boulder.movement.scripted) return null;
  setJoyIgnore('none');
  return boulder;
}

/** Called at DoBoulderDustAnimation's end, after the 8 × Delay3 animation. */
export function finishBoulderPushDust(boulder: Npc): void {
  boulder.movementByte2 = BOULDER_MOVEMENT_BYTE_2;
  finishBoulderDust();
  setSpriteIndex(boulderSpriteIndex); // push_boulder.asm:98-99: hSpriteIndex is the pushed boulder's slot at the dust's end
}

/** The boulder TryPushingBoulder left in hSpriteIndex: slot 1 is npcs[0]. Slot 0 is the player, and a slot past this
 *  map's objects is no boulder here (the Warden's House leaves its slot set, and nothing reads it there). */
export function pushedBoulder(npcs: readonly Npc[]): Npc | undefined {
  const slot = getSpriteIndex();
  return slot >= 1 && slot <= npcs.length ? npcs[slot - 1] : undefined;
}
