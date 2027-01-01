// Victory Road's three floors (scripts/VictoryRoad1F.asm, VictoryRoad2F.asm, VictoryRoad3F.asm): the switch doors, the
// door queue, the switch check that runs before the trainers, 3F's hole and MOLTRES's result. I1 checkpoint-04a (notes/442 §21)
// and checkpoint-04b (notes/442 §25).
//
// A switch is tested on the last touched sprite (hSpriteIndex): CheckBoulderCoords compares that slot's square with the
// floor's switches. The player (slot 0) and Pikachu (slot 15) never press one, see lastTouchedBoulder. 1F and 2F never test
// BIT_PUSHED_BOULDER, so their switch goes on while the boulder still slides; 3F takes the pushed bit (takePushedBoulder)
// and so waits for the dust. 3F's hole (23,15) takes the same boulder test (the boulder falls, and 2F's third boulder is shown),
// and then the player's square (victoryRoad3FHoleCheck) starts the fall.
import { clearFlag, hasFlag, setFlag, takePushedBoulder } from '../events';
import { PIKACHU_SLOT } from './sprite_collision';
import { pushedBoulder } from './boulder';
import { dungeonWarpHeld, playerOnDungeonWarp, type DungeonWarpAction } from './dungeon_warp';
import { setSwitch } from './seafoam_islands';
import { TOGGLE } from './toggleable_objects';
import { getSpriteIndex } from './sprite_index';
import { isReplaceTileBlockInRedrawRange } from './map_block_redraw';
import { standingBattleWon, takeFoughtStandingPokemon } from '../story/standing_pokemon';
import type { Npc } from './npc';
import type { OverworldAction, OverworldDeps, OverworldState } from './overworld_controller';

export const VICTORY_ROAD_FLOORS: readonly string[] = ['VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F'];

/** One switch square (CheckBoulderCoords' list) and the event its boulder sets. */
interface Switch { x: number; y: number; event: string }
/** One block a switch opens: the block's (x, y) and the block it becomes (ReplaceTileBlock's $1d, or $15 for 2F's first). */
interface Door { event: string; x: number; y: number; block: number }

/** 3F's hole (scripts/VictoryRoad3F.asm:59, dbmapcoord 23, 15): a boulder on it falls to 2F once, and EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2
 *  records that. The second boulder on it falls through nothing. */
const HOLE_3F = { x: 23, y: 15, event: 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2' };
/** 3F's CheckBoulderCoords and IsPlayerOnDungeonWarp table (scripts/VictoryRoad3F.asm:57-60): index 1 is the switch, 2 the hole. */
const SWITCH_OR_HOLE_3F: readonly (readonly [number, number])[] = [[3, 5], [23, 15]];

const SWITCHES: Readonly<Record<string, readonly Switch[]>> = {
  VictoryRoad1F: [{ x: 17, y: 13, event: 'EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH' }],
  VictoryRoad2F: [
    { x: 1, y: 16, event: 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH1' },
    { x: 9, y: 16, event: 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH2' },
  ],
  VictoryRoad3F: [{ x: 3, y: 5, event: 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH1' }],
};

const DOORS: Readonly<Record<string, readonly Door[]>> = {
  VictoryRoad1F: [{ event: 'EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH', x: 4, y: 6, block: 0x1d }],
  VictoryRoad2F: [
    { event: 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH1', x: 3, y: 4, block: 0x15 },
    { event: 'EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH2', x: 11, y: 7, block: 0x1d },
  ],
  VictoryRoad3F: [{ event: 'EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH1', x: 3, y: 5, block: 0x1d }],
};

/** One block write, queued for the floor's current pass (the mansion's queue, but only open doors are written). */
export interface VictoryRoadDoorWrite {
  x: number;
  y: number;
  block: number;
}

/**
 * The object whose square CheckBoulderCoords (home/map_objects.asm:216-231) compares for hSpriteIndex, or undefined.
 * Slot 0 is the player, and their record in wSpriteStateData2 never holds a square: only ResetPlayerSpriteData writes its
 * MAPY and MAPX, with zeroes, and the player's place is wYCoord/wXCoord. The ASM therefore compares (-4,-4), and walking
 * over a switch does nothing, although every land step leaves hSpriteIndex at 0. Pikachu's slot is excluded by the scripts
 * themselves (`cp PIKACHU_SPRITE_INDEX`).
 */
function lastTouchedBoulder(npcs: readonly Npc[]): Npc | undefined {
  return getSpriteIndex() === PIKACHU_SLOT ? undefined : pushedBoulder(npcs);
}

function queueOpenDoors(doors: readonly Door[], ow: OverworldState): void {
  for (const door of doors) {
    if (hasFlag(door.event)) ow.victoryRoadDoorWrites.push({ x: door.x, y: door.y, block: door.block });
  }
}

/**
 * The door part of a floor's map script, run before the switch check and the trainers (the Mansion's place). 2F's
 * BIT_CUR_MAP_LOADED_2 part clears 1F's switch and queues its open doors; BIT_CUR_MAP_LOADED_1 queues them again on every
 * floor. Each queued block is then written: at once when its redraw is out of range, else as a redraw. A lost battle
 * writes the queue silently and returns no action, because nothing may be drawn on the blackout's pass.
 */
export function victoryRoadDoorCallback(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  const doors = DOORS[deps.currentMapName];
  if (!doors) return null;
  if (deps.currentMapName === 'VictoryRoad2F' && ow.curMapLoaded2) {
    ow.curMapLoaded2 = false;
    clearFlag('EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH'); // VictoryRoad2FResetBoulderEventScript
    queueOpenDoors(doors, ow);
  }
  if (ow.curMapLoaded1) {
    ow.curMapLoaded1 = false;
    queueOpenDoors(doors, ow);
  }

  if (battleLost) {
    for (const write of ow.victoryRoadDoorWrites.splice(0)) deps.gameMap.replaceBlock(write.x, write.y, write.block);
    return null;
  }
  const { player, gameMap } = deps;
  while (ow.victoryRoadDoorWrites.length > 0) {
    const write = ow.victoryRoadDoorWrites.shift()!;
    if (!isReplaceTileBlockInRedrawRange(player.mapStepX, player.mapStepY, gameMap.width, write.x, write.y)) {
      gameMap.replaceBlock(write.x, write.y, write.block);
      continue;
    }
    return { type: 'mapBlockRedraw', x: write.x, y: write.y, block: write.block, resume: 'mapScript' };
  }
  return null;
}

/**
 * Script 0 of a Victory Road floor, up to its CheckFightingMapTrainers calls. Returns true when the pass ends here with no
 * trainer check (`return` in the ASM), false when the trainers run or the player's hole check (victoryRoad3FHoleCheck) is next.
 * Scripts 1 and 2 are the trainer map's, not this.
 *  - 1F: the event clear and the last touched object on (17,13) → BIT_CUR_MAP_LOADED_1 and the event, then return.
 *  - 2F: the last touched object on (1,16) or (9,16) → the event and BIT_CUR_MAP_LOADED_1 if that switch's event is clear;
 *    return either way (so a boulder left on a set switch also stops the trainers, trap 8).
 *  - 3F: takePushedBoulder() and the boulder on (3,5) → BIT_CUR_MAP_LOADED_1 and the event, every time, then return. Then, with the
 *    pushed bit, the boulder on (23,15) and EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2 clear → the event, 3F's boulder hidden and 2F's
 *    shown (each with updateSprites), then return. Else the player standing on (3,5) returns (IsPlayerOnDungeonWarp's index 1,
 *    scripts/VictoryRoad3F.asm:65-75).
 */
export function victoryRoadSwitchPass(mapName: string, player: { mapStepX: number; mapStepY: number }, npcs: readonly Npc[],
  ow: Pick<OverworldState, 'curMapLoaded1'>, updateSprites: () => void = () => {}): boolean {
  const boulder = lastTouchedBoulder(npcs);
  const onSquare = (x: number, y: number): boolean => boulder?.mapStepX === x && boulder.mapStepY === y;
  const onSwitch = (sw: Switch): boolean => onSquare(sw.x, sw.y);
  if (mapName === 'VictoryRoad1F') {
    const sw = SWITCHES.VictoryRoad1F![0]!;
    if (hasFlag(sw.event) || !onSwitch(sw)) return false;
    ow.curMapLoaded1 = true;
    setFlag(sw.event);
    return true;
  }
  if (mapName === 'VictoryRoad2F') {
    const sw = SWITCHES.VictoryRoad2F!.find(onSwitch);
    if (!sw) return false;
    if (!hasFlag(sw.event)) {
      setFlag(sw.event);
      ow.curMapLoaded1 = true;
    }
    return true;
  }
  if (mapName === 'VictoryRoad3F') {
    const sw = SWITCHES.VictoryRoad3F![0]!;
    const pushed = takePushedBoulder();
    if (pushed && onSwitch(sw)) {
      ow.curMapLoaded1 = true;
      setFlag(sw.event);
      return true;
    }
    // CheckBoulderCoords' index 2 (no Pikachu test, unlike the switch). With the event set the boulder falls through nothing, and
    // the pass goes on to the player's square. The fallen boulder stays where it is, hidden.
    if (pushed && onSquare(HOLE_3F.x, HOLE_3F.y) && !hasFlag(HOLE_3F.event)) {
      setFlag(HOLE_3F.event);
      setSwitch(mapName, npcs, TOGGLE.VICTORY_ROAD_3F_BOULDER, true);
      updateSprites();
      setSwitch(mapName, npcs, TOGGLE.VICTORY_ROAD_2F_BOULDER, false);
      updateSprites();
      return true;
    }
    return player.mapStepX === sw.x && player.mapStepY === sw.y;
  }
  return false;
}

/**
 * `.check_switch_hole` and `.hole` (scripts/VictoryRoad3F.asm:62-79), run after victoryRoadSwitchPass did not end the pass.
 * IsPlayerOnDungeonWarp's table is (3,5) then (23,15): index 1 gives no action, index 2 the fall to 2F's (22,16), or null while the
 * hole is held after a load that failed. Any other square gives 'trainers': the pass goes on to CheckFightingMapTrainers. A
 * lost battle needs no case here: no trainer and no wild Pokemon can stand on the hole (scripts/VictoryRoad3F.asm, NewBattle's
 * BIT_ON_DUNGEON_WARP check). Only 3F has the table.
 */
export function victoryRoad3FHoleCheck(mapName: string, x: number, y: number): 'trainers' | DungeonWarpAction | null {
  if (mapName !== 'VictoryRoad3F') return 'trainers';
  if (dungeonWarpHeld(mapName, x, y)) return null;
  const which = playerOnDungeonWarp(SWITCH_OR_HOLE_3F, x, y);
  if (which === 0) return 'trainers';
  if (which === 1) return null;
  return { type: 'dungeonWarp', destMap: 'VictoryRoad2F', which };
}

/**
 * Script 2 of a Victory Road floor (EndTrainerBattle, scripts/VictoryRoad2F.asm:45-67 through ExecuteCurMapScriptInTable), before
 * trainerMapScript's own EndTrainerBattle. The standing battle that just ended is taken whatever its result, so a lost MOLTRES
 * leaves nothing for the next trainer's result. A win, a catch or a run-away is standingBattleWon: its event, its sprite hidden.
 * A lost battle sets nothing (EndTrainerBattle's `jp z, ResetButtonPressedAndMapScript`).
 */
export function victoryRoadBattleResult(mapName: string, npcs: readonly Npc[], updateSprites: () => void, battleLost: boolean): void {
  const row = takeFoughtStandingPokemon(mapName);
  if (row && !battleLost) standingBattleWon(row, npcs, updateSprites);
}
