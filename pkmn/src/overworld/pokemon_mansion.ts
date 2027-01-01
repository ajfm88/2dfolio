// Mansion{1,2,3,4}CheckReplaceSwitchDoorBlocks (scripts/PokemonMansion*.asm): one switch, four floors of doors.
// The map script writes every door of a floor, in the ASM's order and unchanged ones too, on the first pass after
// BIT_CUR_MAP_LOADED_1 is set (a map load, a battle, or the switch's YES). A block near the player is redrawn
// (ReplaceTileBlock → RedrawMapView) before the next write; the others are written unseen.
import { hasFlag } from '../events';
import { dungeonWarpHeld, playerOnDungeonWarp, type DungeonWarpAction } from './dungeon_warp';
import { isReplaceTileBlockInRedrawRange } from './map_block_redraw';
import type { OverworldAction, OverworldDeps, OverworldState } from './overworld_controller';

export interface MansionDoor {
  /** The block's map coordinates in blocks: ReplaceTileBlock's c (x) and b (y). */
  x: number;
  y: number;
  /** The block with EVENT_MANSION_SWITCH_ON clear, and with it set. $0e is open floor; the rest are gates. */
  off: number;
  on: number;
}

/** One block write, queued for the floor's current pass. */
export interface MansionDoorWrite {
  x: number;
  y: number;
  block: number;
}

const door = (x: number, y: number, off: number, on: number): MansionDoor => ({ x, y, off, on });

/** The ASM's order per floor: 1F's four blocks, 2F's three, 3F's two, B1F's four. */
export const MANSION_DOORS: Readonly<Record<string, readonly MansionDoor[]>> = {
  PokemonMansion1F: [door(12, 6, 0x0e, 0x2d), door(8, 3, 0x2d, 0x0e), door(10, 8, 0x2d, 0x0e), door(13, 13, 0x2d, 0x0e)],
  PokemonMansion2F: [door(4, 2, 0x0e, 0x5f), door(9, 4, 0x54, 0x0e), door(3, 11, 0x5f, 0x0e)],
  PokemonMansion3F: [door(7, 2, 0x0e, 0x5f), door(7, 5, 0x5f, 0x0e)],
  PokemonMansionB1F: [door(13, 8, 0x0e, 0x2d), door(6, 11, 0x0e, 0x5f), door(4, 3, 0x5f, 0x0e), door(8, 8, 0x54, 0x0e)],
};

/**
 * The floor's doors as a queue for this pass: BIT_CUR_MAP_LOADED_1 is read and cleared, and the blocks follow
 * the switch's current event. A lost battle runs the same pass: ReplaceTileBlock still writes each block, but
 * RedrawMapView returns while wIsInBattle is $ff, so nothing is drawn and the pass takes no action.
 */
export function pokemonMansionDoorCallback(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  const doors = MANSION_DOORS[deps.currentMapName];
  if (!doors) return null;

  if (ow.curMapLoaded1) {
    ow.curMapLoaded1 = false;
    const switchOn = hasFlag('EVENT_MANSION_SWITCH_ON');
    ow.mansionDoorWrites = doors.map(d => ({ x: d.x, y: d.y, block: switchOn ? d.on : d.off }));
  }

  if (battleLost) {
    for (const write of ow.mansionDoorWrites.splice(0)) deps.gameMap.replaceBlock(write.x, write.y, write.block);
    return null;
  }

  const { player, gameMap } = deps;
  while (ow.mansionDoorWrites.length > 0) {
    const write = ow.mansionDoorWrites.shift()!;
    if (!isReplaceTileBlockInRedrawRange(player.mapStepX, player.mapStepY, gameMap.width, write.x, write.y)) {
      gameMap.replaceBlock(write.x, write.y, write.block);
      continue;
    }
    return { type: 'mapBlockRedraw', x: write.x, y: write.y, block: write.block, resume: 'mapScript' };
  }
  return null;
}

/** 3F's holes, in the ASM's order: `.holeCoords` (scripts/PokemonMansion3F.asm:54-58, dbmapcoord 16,14 · 17,14 · 19,14). */
const HOLES_3F: readonly (readonly [number, number])[] = [[16, 14], [17, 14], [19, 14]];

/**
 * PokemonMansion3FDefaultScript's hole check (H2 checkpoint-03b, scripts/PokemonMansion3F.asm:40-82). Only script 0 looks:
 * scripts 1 and 2 (a trainer's walk-up, the pass after its battle) never drop anyone. A hole's index 3 leads to 2F, 1 and 2
 * to 1F. A held hole (a fall whose load failed) gives null with wWhichDungeonWarp 0, so the trainers run as in the ASM. The
 * battle's outcome isn't read: a lost battle on a hole falls too (the blackout's RunMapScript pass, trap 5).
 */
export function pokemonMansion3FHoleFall(mapName: string, script: number, x: number, y: number): DungeonWarpAction | null {
  if (mapName !== 'PokemonMansion3F' || script !== 0) return null;
  if (dungeonWarpHeld(mapName, x, y)) return null;
  const which = playerOnDungeonWarp(HOLES_3F, x, y);
  if (which === 0) return null;
  return { type: 'dungeonWarp', destMap: which === 3 ? 'PokemonMansion2F' : 'PokemonMansion1F', which };
}
