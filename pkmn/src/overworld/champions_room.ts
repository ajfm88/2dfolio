// scripts/ChampionsRoom.asm: the rival's scripted battle and OAK's scene. Agatha's after-battle text arms state 1
// (elite_four.ts) and nothing else does. The room has no trainer header and no sight: each state is one map-script pass.
import type { Direction } from '../core';
import type { ScriptCommand } from '../script/types';
import type { Npc } from './npc';
import type { OverworldAction, OverworldDeps } from './overworld_controller';
import type { Player } from './player';
import { fadeOutAndStopMusic, playMusic } from '../audio';
import { clearHeldButtons } from '../input';
import { setJoyIgnore } from '../input/joy_ignore';
import { getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { displayTextID } from '../story/text_handlers';
import { BEAT_CHAMPION_RIVAL_EVENT, championsRivalText } from '../story/champions_room';
import { getRivalName, getRivalStarter } from '../core/player_state';
import { rivalStarterPartyIndex } from '../battle/trainer_flow';
import { speciesDisplayName } from '../battle/data';
import { TOGGLE } from './toggleable_objects';

export const CHAMPIONS_ROOM = 'ChampionsRoom';
/** Script numbers (wChampionsRoomCurScript, constants/script_constants.asm). */
export const CHAMPIONS_ROOM_DEFAULT = 0;
const PLAYER_ENTERS = 1;
const RIVAL_READY_TO_BATTLE = 2;
const RIVAL_DEFEATED = 3;
const OAK_ARRIVES = 4;
const OAK_CONGRATULATES_PLAYER = 5;
const OAK_DISAPPOINTED_WITH_RIVAL = 6;
const OAK_COME_WITH_ME = 7;
const OAK_EXITS = 8;
const PLAYER_FOLLOWS_OAK = 9;
const CLEANUP_SCRIPT = 10;

const RIVAL_ID = 'rival';
const OAK_ID = 'oak';
/** GetMonName of wPlayerStarter in text 3 is the starter Pikachu in every game (constants/pokemon_constants.asm: PIKACHU 25). */
const PIKACHU = 25;

/** PlayerEntersScript's RLE list, read from its end: UP 3, RIGHT 1, UP 1, from (3,7) to (4,3). */
const PLAYER_ENTERS_WALK = [0x40, 1, 0x10, 1, 0x40, 3, 0xff];
/** WalkToHallOfFame_RLEMovement, read from its end: LEFT 1, then UP 4. The fourth press meets the (3,0) mat. */
const PLAYER_FOLLOWS_OAK_WALK = [0x40, 4, 0x20, 1, 0xff];
/** OakEntranceAfterVictoryMovement and OakExitChampionsRoomMovement. */
const OAK_ENTRANCE: readonly Direction[] = ['up', 'up', 'up', 'up', 'up'];
const OAK_EXIT: readonly Direction[] = ['up', 'up'];

const anyScriptedMovement = (npcs: readonly Npc[]): boolean => npcs.some(npc => npc.movement.scripted);

function npcNamed(npcs: readonly Npc[], id: string): Npc {
  const npc = npcs.find(candidate => candidate.data.id === id);
  if (!npc) throw new Error(`ChampionsRoom has no ${id} NPC`);
  return npc;
}

/** ChampionsRoom_DisplayTextID_AllowABSelectStart: the pad is masked during the box, and every button after it. */
function boxAllowingAB(box: ScriptCommand[]): ScriptCommand[] {
  return [{ type: 'joyIgnore', mask: 'dpad' }, ...box, { type: 'joyIgnore', mask: 'all' }];
}

/** SetSpriteFacingDirectionAndDelay: the facing byte is written (the walk facing and the image), then six frames pass. */
function turn(npcId: string, direction: Direction): ScriptCommand[] {
  return [
    { type: 'faceNpc', npcId, direction },
    { type: 'wait', frames: 6, native: true },
  ];
}

/** PlayerEntersScript: mask everything, walk in, and wait in state 2 for the presses to run out. */
function playerEnters(player: Player): null {
  setJoyIgnore('all');
  player.startSimulatedWalk(PLAYER_ENTERS_WALK);
  setMapScript(CHAMPIONS_ROOM, RIVAL_READY_TO_BATTLE);
  return null;
}

/**
 * ChampionsRoomRivalReadyToBattleScript: Delay3, input back, animations ON in the live options, text 1, Delay3, then
 * the scripted battle. The battle's end is script 3 (the trainer number is the starter, the party index one less).
 */
function rivalReadyToBattle(deps: OverworldDeps): OverworldAction | null {
  if (deps.player.simulatedWalkIndex !== 0) return null;
  return { type: 'script', commands: [
    { type: 'wait', frames: 3, native: true },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'callback', fn: () => deps.setBattleAnimationOn?.() },
    ...championsRivalText(hasFlag(BEAT_CHAMPION_RIVAL_EVENT)),
    { type: 'wait', frames: 3, native: true },
    { type: 'callback', fn: clearHeldButtons },
    { type: 'setMapScript', map: CHAMPIONS_ROOM, state: RIVAL_DEFEATED },
    { type: 'startBattle', trainerClass: 'RIVAL3', partyIndex: rivalStarterPartyIndex(getRivalStarter()) - 1,
      trainerName: getRivalName(),
      endBattleLabels: { win: 'RivalDefeatedText', lose: 'RivalVictoryText' } },
  ] };
}

/** ChampionsRoomRivalDefeatedScript after a win: the event, text 1's after branch, then the rival stays where he is. */
function rivalDefeated(npcs: readonly Npc[]): OverworldAction {
  return { type: 'script', commands: [
    { type: 'callback', fn: () => setFlag(BEAT_CHAMPION_RIVAL_EVENT) },
    // The event is set by the callback above, so the after branch is chosen here, not read while the list is built.
    ...boxAllowingAB(championsRivalText(true)),
    { type: 'callback', fn: () => npcNamed(npcs, RIVAL_ID).setMovementBytesToFF() },
    { type: 'setMapScript', map: CHAMPIONS_ROOM, state: OAK_ARRIVES },
  ] };
}

/**
 * ChampionsRoomOakArrivesScript: the cities1 alternate tempo (fade, 100 frames, play), then text 2 while OAK is still
 * hidden, then five UPs, and the toggle shows him at once.
 */
function oakArrives(): OverworldAction {
  return { type: 'script', commands: [
    { type: 'callback', fn: () => fadeOutAndStopMusic(10) },
    { type: 'wait', frames: 100, native: true },
    { type: 'callback', fn: () => { void playMusic('cities1', 'cities1AlternateTempo'); } },
    ...boxAllowingAB(displayTextID([{ type: 'printText', program: 'ChampionsRoomOakText', box: 'keep' }], { textId: 2 })),
    { type: 'moveNpc', npcId: OAK_ID, path: [...OAK_ENTRANCE], options: { bytesToFF: true }, waitForMovement: false },
    { type: 'showObject', toggle: TOGGLE.CHAMPIONS_ROOM_OAK },
    { type: 'setMapScript', map: CHAMPIONS_ROOM, state: OAK_CONGRATULATES_PLAYER },
  ] };
}

/** ChampionsRoomOakCongratulatesPlayerScript: wait for OAK's walk, then the turns and text 3 with PIKACHU's name. */
function oakCongratulates(npcs: readonly Npc[]): OverworldAction | null {
  if (anyScriptedMovement(npcs)) return null;
  return { type: 'script', commands: [
    { type: 'facePlayer', direction: 'left' },
    ...turn(RIVAL_ID, 'left'),
    ...turn(OAK_ID, 'down'),
    ...boxAllowingAB(displayTextID([{
      type: 'printText', program: 'ChampionsRoomOakCongratulatesPlayerText.Text',
      bindings: { nameBuffer: speciesDisplayName({ id: PIKACHU }) },
    }], { textId: 3 })),
    { type: 'setMapScript', map: CHAMPIONS_ROOM, state: OAK_DISAPPOINTED_WITH_RIVAL },
  ] };
}

function oakDisappointed(): OverworldAction {
  return { type: 'script', commands: [
    ...turn(OAK_ID, 'right'),
    ...boxAllowingAB(displayTextID([{ type: 'printText', program: 'ChampionsRoomOakDisappointedWithRivalText', box: 'keep' }], { textId: 4 })),
    { type: 'setMapScript', map: CHAMPIONS_ROOM, state: OAK_COME_WITH_ME },
  ] };
}

function oakComeWithMe(): OverworldAction {
  return { type: 'script', commands: [
    ...turn(OAK_ID, 'down'),
    ...boxAllowingAB(displayTextID([{ type: 'printText', program: 'ChampionsRoomOakComeWithMeText', box: 'keep' }], { textId: 5 })),
    { type: 'moveNpc', npcId: OAK_ID, path: [...OAK_EXIT], waitForMovement: false },
    { type: 'setMapScript', map: CHAMPIONS_ROOM, state: OAK_EXITS },
  ] };
}

/** ChampionsRoomOakExitsScript: once OAK's walk is over, hide him and move on to the player's walk. */
function oakExits(npcs: readonly Npc[]): OverworldAction | null {
  if (anyScriptedMovement(npcs)) return null;
  return { type: 'script', commands: [
    { type: 'hideObject', toggle: TOGGLE.CHAMPIONS_ROOM_OAK },
    { type: 'setMapScript', map: CHAMPIONS_ROOM, state: PLAYER_FOLLOWS_OAK },
  ] };
}

/** ChampionsRoomPlayerFollowsOakScript: mask everything and walk to the (3,0) mat. */
function playerFollowsOak(player: Player): null {
  setJoyIgnore('all');
  player.startSimulatedWalk(PLAYER_FOLLOWS_OAK_WALK);
  setMapScript(CHAMPIONS_ROOM, CLEANUP_SCRIPT);
  return null;
}

/** ChampionsRoomCleanupScript: when the walk is over, the input returns and the room is at rest (the map has not changed). */
function cleanup(player: Player): null {
  if (player.simulatedWalkIndex !== 0) return null;
  setJoyIgnore('none');
  setMapScript(CHAMPIONS_ROOM, CHAMPIONS_ROOM_DEFAULT);
  return null;
}

/**
 * The room's map script. A lost battle runs ResetRivalScript (state 3 only): the mask and the script go back to 0.
 * The dispatcher calls this after doorExitStep and on lost-battle passes.
 */
export function championsRoomScript(deps: OverworldDeps, battleLost: boolean): OverworldAction | null {
  const state = getMapScript(CHAMPIONS_ROOM);
  if (battleLost) {
    if (state === RIVAL_DEFEATED) {
      setJoyIgnore('none');
      setMapScript(CHAMPIONS_ROOM, CHAMPIONS_ROOM_DEFAULT);
    }
    return null;
  }
  switch (state) {
    case PLAYER_ENTERS: return playerEnters(deps.player);
    case RIVAL_READY_TO_BATTLE: return rivalReadyToBattle(deps);
    case RIVAL_DEFEATED: return rivalDefeated(deps.npcs);
    case OAK_ARRIVES: return oakArrives();
    case OAK_CONGRATULATES_PLAYER: return oakCongratulates(deps.npcs);
    case OAK_DISAPPOINTED_WITH_RIVAL: return oakDisappointed();
    case OAK_COME_WITH_ME: return oakComeWithMe();
    case OAK_EXITS: return oakExits(deps.npcs);
    case PLAYER_FOLLOWS_OAK: return playerFollowsOak(deps.player);
    case CLEANUP_SCRIPT: return cleanup(deps.player);
    default: return null; // ChampionsRoomDefaultScript
  }
}
