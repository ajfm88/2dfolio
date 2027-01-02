// scripts/LancesRoom.asm (Lance's room) and home/trainers.asm (TalkToTrainer, EndTrainerBattle).
// LancesRoom_Script calls LanceShowOrHideEntranceBlocks before its script table on every pass. The table is 0 the
// default, 1 and 2 the trainer battle (map_trainers.ts's START_BATTLE and END_BATTLE), 3 the walk into the room, 4 inert.
import type { Npc } from './npc';
import type { OverworldAction, OverworldDeps, OverworldState } from './overworld_controller';
import type { Player } from './player';
import { playSFX } from '../audio';
import { clearHeldButtons } from '../input';
import { setJoyIgnore } from '../input/joy_ignore';
import { hasFlag, setFlag, setMapScript, getMapScript } from '../events';
import { displayTextID } from '../story/text_handlers';
import { isReplaceTileBlockInRedrawRange } from './map_block_redraw';
import { TRAINER_SCRIPT, trainerMapScript, trainerTalkedTo } from './map_trainers';

export const LANCES_ROOM = 'LancesRoom';
/** Set by EndTrainerBattle at the win (battle return); the header's event. */
export const LANCE_TRAINER_EVENT = 'EVENT_BEAT_LANCES_ROOM_TRAINER_0';
/** Set by the after-battle text's own SetEvent, after its far text and before the box closes. */
export const LANCE_BEAT_EVENT = 'EVENT_BEAT_LANCE';
/** Set on the first hit of (5,11) or (6,11); it stays set. */
export const LANCE_LOCK_EVENT = 'EVENT_LANCES_ROOM_LOCK_DOOR';
/** The ordinary trainer key, written by main.ts at battle return as for every header trainer. */
export const LANCE_TRAINER_KEY = 'LancesRoom:lance';
/** What the Indigo Plateau challenge reset clears for Lance (elite_four.ts resetEliteFourChallenge). */
export const LANCE_RESET_FLAGS: readonly string[] = [LANCE_TRAINER_EVENT, LANCE_BEAT_EVENT, LANCE_LOCK_EVENT];

export const LANCES_ROOM_DEFAULT = 0; // SCRIPT_LANCESROOM_DEFAULT
export const LANCES_ROOM_PLAYER_IS_MOVING = 3; // SCRIPT_LANCESROOM_PLAYER_IS_MOVING
export const LANCES_ROOM_NOOP = 4; // SCRIPT_LANCESROOM_NOOP
const START_BATTLE = TRAINER_SCRIPT.START_BATTLE; // DisplayEnemyTrainerTextAndStartBattle
const END_BATTLE = TRAINER_SCRIPT.END_BATTLE; // LancesRoomLanceEndBattleScript

/** ArePlayerCoordsInArray's LanceTriggerMovementCoords, 1-based in wCoordIndex: 1 (5,1), 2 (6,2), 3 (5,11), 4 (6,11), 5 (24,16). */
const TRIGGERS: readonly (readonly [number, number])[] = [[5, 1], [6, 2], [5, 11], [6, 11], [24, 16]];
/** LanceShowOrHideEntranceBlocks writes (2,6) and then (3,6), the two ReplaceTileBlock calls in that order. */
const ENTRANCE: readonly { x: number; y: number }[] = [{ x: 2, y: 6 }, { x: 3, y: 6 }];
const OPEN_BLOCKS: readonly number[] = [0x31, 0x32];
const LOCKED_BLOCKS: readonly number[] = [0x72, 0x73];
/** WalkToLance_RLEList as the simulated joypad reads it: the presses are LEFT 6, DOWN 7, LEFT 12, UP 13, checking
 *  (18,16), (18,23), (6,23), (6,11) on the way to (6,10). */
const WALK_TO_LANCE = [0x40, 13, 0x20, 12, 0x80, 7, 0x20, 6, 0xff];

export interface LancesRoomBlockWrite { x: number; y: number; block: number }

function queueEntrance(ow: OverworldState, blocks: readonly number[]): void {
  ENTRANCE.forEach((at, i) => ow.lancesRoomBlockWrites.push({ x: at.x, y: at.y, block: blocks[i]! }));
}

/**
 * The queued entrance writes, one per pass. An off-view block is written at once, an in-view one is redrawn and the
 * pass resumes, so the second write follows the first (finishMapBlockRedrawPass re-runs the map script).
 */
function drainEntrance(deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  const { player, gameMap } = deps;
  while (ow.lancesRoomBlockWrites.length > 0) {
    const write = ow.lancesRoomBlockWrites.shift()!;
    if (!isReplaceTileBlockInRedrawRange(player.mapStepX, player.mapStepY, gameMap.width, write.x, write.y)) {
      gameMap.replaceBlock(write.x, write.y, write.block);
      continue;
    }
    return { type: 'mapBlockRedraw', x: write.x, y: write.y, block: write.block, resume: 'mapScript' };
  }
  return null;
}

/**
 * LanceShowOrHideEntranceBlocks, the first call of LancesRoom_Script. BIT_CUR_MAP_LOADED_1 (a load, or EndTrainerBattle
 * after a battle) rewrites the entrance from EVENT_LANCES_ROOM_LOCK_DOOR. Battle return's clearReplacedBlocks removes the
 * earlier replacements first, and a lost battle writes straight through, as victory_road.ts does.
 */
export function lancesRoomBlockCallback(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  if (ow.curMapLoaded1) {
    ow.curMapLoaded1 = false;
    queueEntrance(ow, hasFlag(LANCE_LOCK_EVENT) ? LOCKED_BLOCKS : OPEN_BLOCKS);
  }
  if (battleLost) {
    for (const write of ow.lancesRoomBlockWrites.splice(0)) deps.gameMap.replaceBlock(write.x, write.y, write.block);
    return null;
  }
  return drainEntrance(deps, ow);
}

/** TalkToTrainer on Lance's first hit: the before text, then the battle. No A press, sight bubble or turn: the same
 *  talk action an A press on an unbeaten trainer starts (overworld_controller.ts handleInteraction). */
function talkToLance(npcs: readonly Npc[]): OverworldAction {
  const lance = npcs.find(npc => npc.data.id === 'lance');
  if (!lance) throw new Error('LancesRoom has no lance NPC');
  trainerTalkedTo(LANCES_ROOM);
  return { type: 'talkToTrainer', npc: lance };
}

/** CheckAndSetEvent EVENT_LANCES_ROOM_LOCK_DOOR: the first hit plays go_inside and queues the locked blocks. */
function closeEntrance(deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  if (hasFlag(LANCE_LOCK_EVENT)) return null;
  setFlag(LANCE_LOCK_EVENT);
  playSFX('go_inside'); // SFX_GO_INSIDE before the two writes
  queueEntrance(ow, LOCKED_BLOCKS);
  return drainEntrance(deps, ow);
}

/** LancesRoomDefaultScript: nothing once EVENT_BEAT_LANCE is set; on a trigger, the trigger's action; else the trainers. */
function defaultScript(deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  if (hasFlag(LANCE_BEAT_EVENT)) return null;
  const { player, npcs } = deps;
  const hit = TRIGGERS.findIndex(([x, y]) => x === player.mapStepX && y === player.mapStepY);
  if (hit < 0) return trainerMapScript(LANCES_ROOM, player, npcs, ow); // CheckFightingMapTrainers
  clearHeldButtons(); // xor a; ldh [hJoyHeld], a on every hit
  const coordIndex = hit + 1;
  if (coordIndex <= 2) return talkToLance(npcs);
  if (coordIndex <= 4) return closeEntrance(deps, ow);
  // WalkToLance: ignore buttons and the pad, start the walk, and wait in script 3.
  setJoyIgnore('all');
  player.startSimulatedWalk(WALK_TO_LANCE);
  setMapScript(LANCES_ROOM, LANCES_ROOM_PLAYER_IS_MOVING);
  return null;
}

/** LancesRoomLanceEndBattleScript: EndTrainerBattle, then on a win the after-battle text with its final event. */
function endBattle(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  const action = trainerMapScript(LANCES_ROOM, deps.player, deps.npcs, ow); // EndTrainerBattle: script 0 (ResetLanceScript on a loss)
  if (battleLost) return action;
  setFlag(LANCE_TRAINER_EVENT);
  // The far text, then the text_asm's SetEvent, then the close: the event is inside the box, before displayClose.
  const commands = displayTextID([
    { type: 'printText', program: 'LancesRoomLanceAfterBattleText' },
    { type: 'callback', fn: () => setFlag(LANCE_BEAT_EVENT) },
  ], { textId: 1 });
  commands.push({ type: 'overworldLoop', resumeInput: true });
  return { type: 'script', commands };
}

/** LancesRoomPlayerIsMovingScript: wait for the presses to run out, then Delay3, input back, script 0. */
function walkEnd(player: Player): null {
  if (player.simulatedWalkIndex !== 0) return null;
  player.addFrameDelay(3);
  setJoyIgnore('none');
  setMapScript(LANCES_ROOM, LANCES_ROOM_DEFAULT);
  return null;
}

/**
 * The script table after the entrance call (LancesRoom_Script). The dispatcher returns this result even when it is null,
 * so the generic trainer check cannot run a second time on the same pass.
 */
export function lancesRoomScript(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  const script = getMapScript(LANCES_ROOM);
  if (script === LANCES_ROOM_DEFAULT) return defaultScript(deps, ow);
  if (script === START_BATTLE) return trainerMapScript(LANCES_ROOM, deps.player, deps.npcs, ow);
  if (script === END_BATTLE) return endBattle(deps, ow, battleLost);
  if (script === LANCES_ROOM_PLAYER_IS_MOVING) return walkEnd(deps.player);
  return null; // LancesRoomNoopScript (4)
}
