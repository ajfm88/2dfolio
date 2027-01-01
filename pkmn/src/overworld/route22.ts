// scripts/Route22.asm: the two trainer objects share one map-script state machine.
import type { Player } from './player';
import type { Npc } from './npc';
import type { OverworldAction } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import { clearFlag, getMapScript, hasFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { getRivalName, getRivalStarter, setRivalStarter } from '../core/player_state';
import { RIVAL_STARTER, rivalStarterPartyIndex } from '../battle/trainer_flow';
import { playMusic, stopAllMusic } from '../audio';
import { getWalkBikeSurfState } from './bicycle';
import { TOGGLE } from './toggleable_objects';
import { route22RivalText } from '../story/route22';

export const ROUTE_22 = 'Route22';
export const ROUTE22_DEFAULT = 0;
export const ROUTE22_RIVAL1_START_BATTLE = 1;
export const ROUTE22_RIVAL1_AFTER_BATTLE = 2;
export const ROUTE22_RIVAL1_EXIT = 3;
export const ROUTE22_RIVAL2_START_BATTLE = 4;
export const ROUTE22_RIVAL2_AFTER_BATTLE = 5;
export const ROUTE22_RIVAL2_EXIT = 6;
export const ROUTE22_NOOP = 7;

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const rivalId = (number: 1 | 2): string => `rival${number}`;
const rivalMoving = (npcs: readonly Npc[], id: string): boolean => !!npcs.find(npc => npc.data.id === id)?.movement.scripted;
const beatEvent = (number: 1 | 2): string => `BEAT_ROUTE22_RIVAL_${number === 1 ? '1ST' : '2ND'}_BATTLE`;

/** The scripts' wPlayerMovingDirection writes; the text's opening UpdateSprites shows them. The first battle's lower square has none. */
const playerFacing = (number: 1 | 2, upper: boolean): 'down' | 'left' | undefined =>
  upper ? 'down' : number === 2 ? 'left' : undefined;

function meetRival(number: 1 | 2, upper: boolean): OverworldAction {
  const id = rivalId(number);
  // ArePlayerCoordsInArray increments wCoordIndex before comparing: the upper square is 1.
  // Index 1 jumps over the `inc de` that drops the first of the four rights, whatever the label
  // .skip_first_right says: he stops below the player at (29,5), or beside them at (28,5).
  const approach: Extract<ScriptCommand, { type: 'moveNpc' }>['path'] =
    Array.from({ length: upper ? 4 : 3 }, () => 'right');
  const state = number === 1 ? ROUTE22_RIVAL1_START_BATTLE : ROUTE22_RIVAL2_START_BATTLE;
  return action([
    { type: 'wait', frames: 1, native: true }, // EmotionBubble's CopyVideoData frame
    { type: 'emotionBubble', target: id },
    { type: 'facePlayer', direction: 'left' }, // wPlayerMovingDirection, first shown by EmotionBubble's UpdateSprites
    { type: 'callback', fn: () => {
      if (number === 2 || getWalkBikeSurfState() !== 0) stopAllMusic();
      void playMusic('meetrival', number === 2 ? 'rivalAlternateTempo' : undefined);
    } },
    { type: 'faceNpc', npcId: id, direction: 'right', write: 'live' },
    { type: 'wait', frames: 6, native: true }, // SetSpriteFacingDirectionAndDelay
    { type: 'joyIgnore', mask: 'all' }, // MoveSprite masks every button
    { type: 'setMapScript', map: ROUTE_22, state },
    { type: 'moveNpc', npcId: id, path: approach, options: { bytesToFF: true }, waitForMovement: false },
  ]);
}

function startBattle(number: 1 | 2, upper: boolean): OverworldAction {
  const id = rivalId(number);
  const state = number === 1 ? ROUTE22_RIVAL1_AFTER_BATTLE : ROUTE22_RIVAL2_AFTER_BATTLE;
  const partyIndex = number === 1 ? 1 : rivalStarterPartyIndex(getRivalStarter()) + 6;
  return action([
    { type: 'callback', fn: () => {} }, // a leading callback runs the scene up to its text in the map script's own tick
    { type: 'faceNpc', npcId: id, direction: upper ? 'up' : 'right', write: 'live' },
    { type: 'wait', frames: 6, native: true }, // SetSpriteFacingDirectionAndDelay
    { type: 'joyIgnore', mask: 'none' },
    ...route22RivalText(number, false, playerFacing(number, upper)),
    { type: 'setMapScript', map: ROUTE_22, state },
    { type: 'startBattle', trainerClass: number === 1 ? 'RIVAL1' : 'RIVAL2', partyIndex,
      trainerName: getRivalName(),
      endBattleLabels: number === 1
        ? { win: 'Route22Rival1DefeatedText', lose: 'Route22Rival1VictoryText' }
        : { win: 'Route22Rival2DefeatedText', lose: 'Route22Rival2VictoryText' } },
  ]);
}

function afterBattle(player: Player, number: 1 | 2, upper: boolean): OverworldAction {
  const id = rivalId(number);
  const state = number === 1 ? ROUTE22_RIVAL1_EXIT : ROUTE22_RIVAL2_EXIT;
  const path: Extract<ScriptCommand, { type: 'moveNpc' }>['path'] = number === 1
    ? upper
      ? ['right', 'right', 'down', 'down', 'down', 'down', 'down']
      : ['up', 'right', 'right', 'right', 'down', 'down', 'down', 'down', 'down', 'down']
    : Array.from({ length: upper ? 4 : 3 }, () => 'left'); // MovementData1 runs on into MovementData2
  return action([
    { type: 'callback', fn: () => {
      if (number === 1 && getRivalStarter() === RIVAL_STARTER.FLAREON) setRivalStarter(RIVAL_STARTER.JOLTEON);
    } },
    { type: 'faceNpc', npcId: id,
      direction: number === 1 ? player.direction === 'down' ? 'up' : 'right' : upper ? 'up' : 'right', write: 'live' },
    { type: 'wait', frames: 6, native: true }, // SetSpriteFacingDirectionAndDelay
    { type: 'joyIgnore', mask: 'dpad' },
    { type: 'setFlag', flag: beatEvent(number) },
    ...route22RivalText(number, true, number === 2 ? playerFacing(number, upper) : undefined),
    { type: 'callback', fn: () => {
      stopAllMusic();
      void playMusic('meetrival', number === 1 ? 'rivalAlternate' : 'rivalAlternateStartAndTempo');
    } },
    { type: 'joyIgnore', mask: 'all' },
    { type: 'setMapScript', map: ROUTE_22, state },
    { type: 'moveNpc', npcId: id, path, options: { bytesToFF: true }, waitForMovement: false },
  ]);
}

/** Route22Rival1ExitScript / Route22Rival2ExitScript, in one pass. */
function leave(number: 1 | 2): OverworldAction {
  return action([
    { type: 'joyIgnore', mask: 'none' },
    { type: 'hideObject', toggle: number === 1 ? TOGGLE.ROUTE_22_RIVAL_1 : TOGGLE.ROUTE_22_RIVAL_2 },
    { type: 'restoreMapMusic' },
    { type: 'callback', fn: () => {
      clearFlag(number === 1 ? '1ST_ROUTE22_RIVAL_BATTLE' : '2ND_ROUTE22_RIVAL_BATTLE');
      clearFlag('ROUTE22_RIVAL_WANTS_BATTLE');
      setMapScript(ROUTE_22, number === 1 ? ROUTE22_DEFAULT : ROUTE22_NOOP);
    } },
  ]);
}

/** Route22_Script and Route22SetDefaultScript (scripts/Route22.asm). */
export function route22Script(player: Player, npcs: readonly Npc[], battleLost = false): OverworldAction | null {
  const state = getMapScript(ROUTE_22);
  if (battleLost) {
    if (state === ROUTE22_RIVAL1_AFTER_BATTLE || state === ROUTE22_RIVAL2_AFTER_BATTLE) {
      setJoyIgnore('none');
      setMapScript(ROUTE_22, ROUTE22_DEFAULT);
    }
    return null;
  }

  switch (state) {
    case ROUTE22_DEFAULT: {
      if (!hasFlag('ROUTE22_RIVAL_WANTS_BATTLE')
          || !((player.mapStepX === 29 && player.mapStepY === 4)
            || (player.mapStepX === 29 && player.mapStepY === 5))) return null;
      const upper = player.mapStepY === 4;
      setJoyIgnore('dpad');
      // The cartridge tests the first event before the second.
      if (hasFlag('1ST_ROUTE22_RIVAL_BATTLE')) return meetRival(1, upper);
      if (hasFlag('2ND_ROUTE22_RIVAL_BATTLE')) return meetRival(2, upper);
      return null;
    }
    case ROUTE22_RIVAL1_START_BATTLE:
      if (rivalMoving(npcs, 'rival1')) return null;
      return startBattle(1, player.mapStepY === 4);
    case ROUTE22_RIVAL1_AFTER_BATTLE:
      return afterBattle(player, 1, player.mapStepY === 4);
    case ROUTE22_RIVAL1_EXIT:
      if (rivalMoving(npcs, 'rival1')) return null;
      return leave(1);
    case ROUTE22_RIVAL2_START_BATTLE:
      if (rivalMoving(npcs, 'rival2')) return null;
      return startBattle(2, player.mapStepY === 4);
    case ROUTE22_RIVAL2_AFTER_BATTLE:
      return afterBattle(player, 2, player.mapStepY === 4);
    case ROUTE22_RIVAL2_EXIT:
      if (rivalMoving(npcs, 'rival2')) return null;
      return leave(2);
    default:
      return null;
  }
}
