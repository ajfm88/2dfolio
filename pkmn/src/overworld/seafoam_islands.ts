// The Seafoam Islands' boulder drops and Route 20's reset (scripts/SeafoamIslands1F.asm, B1F, B2F and B3F down to
// .runCurrentMapScript, and scripts/Route20.asm:1-49). H1 checkpoint-02a, and the fall after a step onto a hole
// (02b: the dungeon-warp check on a pass with no push, which returns the fall to runMapScript). H1 checkpoint-03
// (notes/414 §19): the current, B3F's and B4F's script tables (SeafoamIslandsB3F.asm:42-152, SeafoamIslandsB4F.asm:
// 1-134), and B4F's ARTICUNO result (script 4, which EndTrainerBattle ends).
import type { Npc } from './npc';
import type { Player } from './player';
import type { OverworldState } from './overworld_controller';
import type { PikachuFollower } from '../pikachu/pikachu_follower';
import type { BattlePokemon } from '../battle';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript, takePushedBoulder } from '../events';
import { getSpriteIndex } from './sprite_index';
import { hideObject, showObject, toggleableObjectList, TOGGLE } from './toggleable_objects';
import { type DungeonWarpAction, dungeonWarpHeld, playerOnDungeonWarp } from './dungeon_warp';
import { setForcedWarp } from './bicycle';
import { setJoyIgnore } from '../input/joy_ignore';
import { discardButtonPresses } from '../input';
import { shouldPikachuFollow } from '../pikachu';
import { ARTICUNO, standingBattleWon } from '../story/standing_pokemon';

type Hole = readonly [x: number, y: number];
/** One hole's drop: its event, the switch that hides this floor's boulder, and the switch that shows the one below. */
interface Drop { event: string; hide: number; show: number }
/** The holes in CheckBoulderCoords' order: index 0 is hole 1 (wCoordIndex 1), index 1 is hole 2. `next` is the floor
 *  below, the map a hole's fall goes to (wDungeonWarpDestinationMap, scripts/SeafoamIslands1F.asm:35-36). */
interface Floor { next: string; holes: readonly [Hole, Hole]; drops: readonly [Drop, Drop] }

const FLOORS: Readonly<Record<string, Floor>> = {
  SeafoamIslands1F: {
    next: 'SeafoamIslandsB1F',
    holes: [[17, 6], [24, 6]],
    drops: [
      { event: 'EVENT_SEAFOAM1_BOULDER1_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1, show: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1 },
      { event: 'EVENT_SEAFOAM1_BOULDER2_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_2, show: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2 },
    ],
  },
  SeafoamIslandsB1F: {
    next: 'SeafoamIslandsB2F',
    holes: [[18, 6], [23, 6]],
    drops: [
      { event: 'EVENT_SEAFOAM2_BOULDER1_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1, show: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1 },
      { event: 'EVENT_SEAFOAM2_BOULDER2_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2, show: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2 },
    ],
  },
  SeafoamIslandsB2F: {
    next: 'SeafoamIslandsB3F',
    holes: [[19, 6], [22, 6]],
    drops: [
      { event: 'EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, show: TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3 },
      { event: 'EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2, show: TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4 },
    ],
  },
  // B3F's four rows are objects 2, 3, 5 and 6 (objects 1 and 4 have no row), so its switches $E5-$E8 are not object numbers 1-4.
  SeafoamIslandsB3F: {
    next: 'SeafoamIslandsB4F',
    holes: [[3, 16], [6, 16]],
    drops: [
      { event: 'EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1, show: TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1 },
      { event: 'EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE', hide: TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2, show: TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2 },
    ],
  },
};

const SEAFOAM3_PAIR = ['EVENT_SEAFOAM3_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM3_BOULDER2_DOWN_HOLE'] as const;
const SEAFOAM4_PAIR = ['EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE', 'EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE'] as const;
/** CheckBothEventsSet: true when both events are set (the ASM's Z flag, which every caller branches on). */
const bothSet = (pair: readonly string[]): boolean => pair.every(flag => hasFlag(flag));

/** HideObject and ShowObject: the switch, then the sprite if this map has a toggle row for it (script_controller's
 *  toggledNpc). The switch of a boulder on another floor changes only the flag. */
function setSwitch(mapName: string, npcs: readonly Npc[], toggle: number, hidden: boolean): void {
  if (hidden) hideObject(toggle);
  else showObject(toggle);
  const row = toggleableObjectList(mapName).find(entry => entry.index === toggle);
  const npc = row ? npcs.find(candidate => candidate.data.objectId === row.object) : undefined;
  if (npc) npc.hidden = hidden;
}

/** The boulder TryPushingBoulder left in hSpriteIndex: slot 1 is npcs[0]. Slot 0 is the player, and a slot past this
 *  map's objects is no boulder here (the Warden's House leaves its slot set, and nothing reads it there). */
function pushedBoulder(npcs: readonly Npc[]): Npc | undefined {
  const slot = getSpriteIndex();
  return slot >= 1 && slot <= npcs.length ? npcs[slot - 1] : undefined;
}

/** What a floor's pass finds: a fall to start (02b), and whether B3F's current table runs on this pass. */
export interface SeafoamFloorOutcome { fall: DungeonWarpAction | null; table: boolean }

/** A Seafoam floor's boulder check, run by runMapScript on every pass before its doorExitStep return. `updateSprites`
 *  is UpdateSprites, which the ASM calls from HideObject and ShowObject. `square` is the player's square in steps. On a
 *  pass with no push the square is checked for a hole (02b), and a fall comes back as the action to run. The table
 *  runs after a drop and after a pass with no push and no fall; not after a push that missed (`ret nc`), nor after a
 *  fall (`ret nz`). */
export function seafoamFloorScript(mapName: string, npcs: readonly Npc[], updateSprites: () => void,
  square: { x: number; y: number }, battleLost = false): SeafoamFloorOutcome {
  const floor = FLOORS[mapName];
  if (!floor) return { fall: null, table: false };
  if (mapName === 'SeafoamIslands1F') setFlag('EVENT_IN_SEAFOAM_ISLANDS'); // SetEvent, before the bit is read
  if (!takePushedBoulder()) {
    const fall = holeFall(mapName, floor, square, battleLost);
    if (fall === 'stop') return { fall: null, table: false };
    return { fall, table: !fall };
  }
  const boulder = pushedBoulder(npcs);
  const hole = boulder ? floor.holes.findIndex(([x, y]) => boulder.mapStepX === x && boulder.mapStepY === y) : -1;
  if (hole < 0) return { fall: null, table: false }; // CheckBoulderCoords missed: `ret nc`, nothing else this pass
  const drop = floor.drops[hole]!;
  setFlag(drop.event);
  setSwitch(mapName, npcs, drop.hide, true);
  updateSprites();
  setSwitch(mapName, npcs, drop.show, false);
  updateSprites();
  // On B3F, 03's script table runs after the drop too (SeafoamIslandsB3F.asm:33, jr .runCurrentMapScript).
  return { fall: null, table: true };
}

/** .noBoulderWasPushed: wDungeonWarpDestinationMap is the floor below, then IsPlayerOnDungeonWarp
 *  (scripts/SeafoamIslands1F.asm:35-38; B1F, B2F and B3F alike). A hole whose fall is held (the failed-load hold) or
 *  one the blackout's pass reaches ends the pass with no table: 'stop' (`ret nz`, and the table is held back on the
 *  blackout). A square off the holes runs the table: null. A new fall is returned as the action. */
function holeFall(mapName: string, floor: Floor, square: { x: number; y: number }, battleLost: boolean): DungeonWarpAction | 'stop' | null {
  if (dungeonWarpHeld(mapName, square.x, square.y)) return 'stop';
  const which = playerOnDungeonWarp(floor.holes, square.x, square.y);
  if (which === 0) return null;
  if (battleLost) return 'stop';
  return { type: 'dungeonWarp', destMap: floor.next, which };
}

/** Route20_Script's first two lines and Route20BoulderScript (scripts/Route20.asm:2-49). When a Seafoam floor has run
 *  since the last Route 20 pass, every pair that is not complete goes back to its start: each switch, then UpdateSprites.
 *  The events are never cleared, so two visits can add up to a finished pair. */
export function route20SeafoamReset(mapName: string, npcs: readonly Npc[], updateSprites: () => void): void {
  if (mapName !== 'Route20' || !hasFlag('EVENT_IN_SEAFOAM_ISLANDS')) return;
  clearFlag('EVENT_IN_SEAFOAM_ISLANDS'); // CheckAndResetEvent: before the trainers and doorExitStep
  const ops: [toggle: number, hidden: boolean][] = [];
  if (!bothSet(SEAFOAM3_PAIR)) {
    ops.push([TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_1, false], [TOGGLE.SEAFOAM_ISLANDS_1F_BOULDER_2, false],
      [TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_1, true], [TOGGLE.SEAFOAM_ISLANDS_B1F_BOULDER_2, true],
      [TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_1, true], [TOGGLE.SEAFOAM_ISLANDS_B2F_BOULDER_2, true],
      [TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_3, true], [TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_4, true]);
  }
  if (!bothSet(SEAFOAM4_PAIR)) {
    ops.push([TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_1, false], [TOGGLE.SEAFOAM_ISLANDS_B3F_BOULDER_2, false],
      [TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_1, true], [TOGGLE.SEAFOAM_ISLANDS_B4F_BOULDER_2, true]);
  }
  for (const [toggle, hidden] of ops) {
    setSwitch(mapName, npcs, toggle, hidden);
    updateSprites();
  }
}

// ── The current (H1 checkpoint-03, notes/414 §19.3) ────────────────────────────────────────────────────────────────
// The RLE lists are written in the ASM's order and read from the end (SimulatedJoypad). A walk's presses are the
// squares of its path in order, one per step (eight passes each).

const B3F = 'SeafoamIslandsB3F';
const B4F = 'SeafoamIslandsB4F';
const PAD_UP = 0x40, PAD_DOWN = 0x80, PAD_LEFT = 0x20, PAD_RIGHT = 0x10; // the pad bits the simulated joypad reads

/** B3F's walk from the stairs (RLEList_ForcedSurfingStrongCurrentNearSteps: down 3, right 5, down 6). */
const B3F_FROM_STAIRS = [PAD_DOWN, 6, PAD_RIGHT, 5, PAD_DOWN, 3, 0xff];
/** The two boulder walks (SeafoamIslandsB3F.asm:113-125): x = 18 is the left list, x = 19 the right one. */
const B3F_NEAR_LEFT_BOULDER = [PAD_DOWN, 6, PAD_RIGHT, 2, PAD_DOWN, 4, 0xff];
const B3F_NEAR_RIGHT_BOULDER = [PAD_DOWN, 6, PAD_RIGHT, 2, PAD_DOWN, 4, PAD_LEFT, 1, 0xff];
/** B4F's push out of the warps: two steps up from (20,17) and (21,17), one from (20,16) and (21,16). */
const B4F_UP_TWO = [PAD_UP, 2, 0xff];
const B4F_UP_ONE = [PAD_UP, 1, 0xff];
/** B4F's two walks from the landing squares (SeafoamIslandsB4F.asm:99-112): (4,14) is the left list. */
const B4F_NEAR_LEFT_BOULDER = [PAD_UP, 3, PAD_RIGHT, 3, PAD_UP, 1, 0xff];
const B4F_NEAR_RIGHT_BOULDER = [PAD_UP, 3, PAD_RIGHT, 2, PAD_UP, 1, 0xff];

/** wCoordIndex for a CheckCoords list: one-based, 0 when the square is not listed. */
function coordsIndex(squares: readonly (readonly [number, number])[], x: number, y: number): number {
  return squares.findIndex(([sx, sy]) => sx === x && sy === y) + 1;
}

/** The state the two tables read and write. `battleLost` is the blackout's map-script pass (main.ts). */
export interface CurrentDeps {
  player: Player;
  ow: OverworldState;
  npcs: readonly Npc[];
  updateSprites: () => void;
  pikachu: PikachuFollower;
  party: BattlePokemon[];
  battleLost: boolean;
}

/** StartSimulatingJoypadStates from a table: the walk replaces an empty pass (notes/414 §19.1 trap 5), and the same
 *  pass reads its first press (the table returns and the pass goes on). `forced` is BIT_FORCED_WARP's new value, or
 *  undefined when the ASM leaves it. */
function startCurrentWalk(player: Player, ow: OverworldState, list: readonly number[], forced: boolean | undefined): void {
  ow.surfClearPass = false;
  player.startSimulatedWalk(list);
  if (forced !== undefined) setForcedWarp(forced);
}

/** SeafoamIslandsB3F's scripts 0-3 (SeafoamIslandsB3F.asm:42-152). The blackout's pass holds the walks back: nothing
 *  runs there (notes/414 §19.1 trap 12, left to J2). */
export function seafoamB3FTable(deps: CurrentDeps): void {
  const { player, ow, battleLost } = deps;
  if (battleLost) return;
  const script = getMapScript(B3F);
  if (script === 0) {
    if (bothSet(SEAFOAM3_PAIR)) return; // CheckBothEventsSet: ret z
    if (player.mapStepY !== 8 || player.mapStepX !== 15) return;
    startCurrentWalk(player, ow, B3F_FROM_STAIRS, true);
    setMapScript(B3F, 1);
    return;
  }
  if (script === 1 || script === 3) {
    // ObjectMoving1Script and ObjectMoving2Script: back to 0 once the index has run out
    if (player.simulatedWalkIndex === 0) setMapScript(B3F, 0);
    return;
  }
  if (script === 2) {
    if (bothSet(SEAFOAM3_PAIR)) return; // ret z: nothing is written and the script stays at 2
    const x = player.mapStepX;
    if (x === 18 || x === 19) {
      startCurrentWalk(player, ow, x === 18 ? B3F_NEAR_LEFT_BOULDER : B3F_NEAR_RIGHT_BOULDER, true);
      setMapScript(B3F, 3);
      return;
    }
    setMapScript(B3F, 0);
  }
}

/** SeafoamIslandsB4F's scripts 0-4 (SeafoamIslandsB4F.asm:1-134). Script 4 is ARTICUNO's result: EndTrainerBattle, or
 *  the lost reset on the blackout's pass. The battle itself starts from runMapScript, before the table. */
export function seafoamB4FTable(deps: CurrentDeps): void {
  const { player, ow, npcs, updateSprites, pikachu, party, battleLost } = deps;
  const script = getMapScript(B4F);
  if (battleLost) {
    // SeafoamIslandsB4FResetScript: the LOST_BATTLE branch of script 4 (wJoyIgnore 0, script 0). Nothing else runs here.
    if (script === 4) { setJoyIgnore('none'); setMapScript(B4F, 0); }
    return;
  }
  if (script === 0) {
    if (bothSet(SEAFOAM3_PAIR)) return; // ret z
    const index = coordsIndex([[20, 17], [21, 17], [20, 16], [21, 16]], player.mapStepX, player.mapStepY);
    if (index === 0) return; // ret nc
    // wCoordIndex 1 and 2 (the squares above the warps) push two steps up; 3 and 4 push one
    startCurrentWalk(player, ow, index >= 3 ? B4F_UP_ONE : B4F_UP_TWO, false);
    setMapScript(B4F, 1);
    return;
  }
  if (script === 1) {
    if (player.simulatedWalkIndex !== 0) return;
    setJoyIgnore('none');
    setMapScript(B4F, 0);
    return;
  }
  if (script === 2) {
    if (bothSet(SEAFOAM4_PAIR)) { setMapScript(B4F, 0); return; }
    const index = coordsIndex([[4, 14], [5, 14]], player.mapStepX, player.mapStepY);
    if (index === 0) { setMapScript(B4F, 0); return; }
    startCurrentWalk(player, ow, index === 1 ? B4F_NEAR_LEFT_BOULDER : B4F_NEAR_RIGHT_BOULDER, undefined);
    setMapScript(B4F, 3);
    return;
  }
  if (script === 3) {
    // doneForcedSurfMovement runs when the index reads 1: the surf ends one press early, and the last press is on land.
    if (player.simulatedWalkIndex === 1) {
      player.beginForcedSurfEnd();
      // Pikachu's spawn state 0, on the player (the walk-off's placement; ShouldPikachuSpawn needs state 0 now)
      pikachu.visible = shouldPikachuFollow(party);
      if (pikachu.visible) pikachu.spawnAtState(player.x, player.y, player.direction, 0);
      return;
    }
    if (player.simulatedWalkIndex === 0) setMapScript(B4F, 0);
    return;
  }
  if (script === 4) {
    // EndTrainerBattle, not lost (home/trainers.asm:179-211): the event, the sprite hidden with its UpdateSprites, then
    // ResetButtonPressedAndMapScript (BIT_UNKNOWN_5_4 is never set, so the reset always runs).
    standingBattleWon(ARTICUNO, npcs, updateSprites);
    setJoyIgnore('none');
    discardButtonPresses();
    setMapScript(B4F, 0);
  }
}
