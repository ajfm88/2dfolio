// scripts/CinnabarGym.asm: CinnabarGym_Script's gates and its four map scripts.
// The gates are written and redrawn once whenever BIT_CUR_MAP_LOADED_1 is set, before the script runs: the map's own
// data has all six open. EVENT_2A7 is reset there too; nothing reads it, so it is not ported.
import type { OverworldAction, OverworldState } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from '../story/text_handlers';
import { getMapScript, hasFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import {
  CINNABAR_GYM, CINNABAR_GYM_SCRIPT, cinnabarGymBlainePostBattle, cinnabarGymGateBlocks, cinnabarTrainerText,
  gateFlag, gymVars, redrawGates, trainerFlag,
} from '../story/cinnabar_gym';

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });

/** CINNABARGYM_SUPER_NERD3, the only trainer who walks left and up (and whose Pikachu side is below). */
const THIRD_TRAINER = 4;

/** CinnabarGym_Script. A lost battle draws nothing (RedrawMapView returns) and only resets the scripts. */
export function cinnabarGymScript(ow: OverworldState, ctx: TextHandlerContext, battleLost = false): OverworldAction | null {
  const state = getMapScript(CINNABAR_GYM);

  if (battleLost) {
    if (state === CINNABAR_GYM_SCRIPT.OPEN_GATE || state === CINNABAR_GYM_SCRIPT.BLAINE_POST_BATTLE) {
      // CinnabarGymClearWrongAnswer, then CinnabarGymResetScripts.
      gymVars.wrongAnswer = false;
      gymVars.opponent = 0;
      setJoyIgnore('none');
      setMapScript(CINNABAR_GYM, CINNABAR_GYM_SCRIPT.DEFAULT);
    }
    return null;
  }

  if (ow.curMapLoaded1) {
    ow.curMapLoaded1 = false;
    return { type: 'mapBlocksRedraw', blocks: cinnabarGymGateBlocks(hasFlag), resume: 'mapScript' };
  }

  switch (state) {
    case CINNABAR_GYM_SCRIPT.DEFAULT: {
      const opponent = gymVars.opponent;
      if (opponent === 0) return null;
      const third = opponent === THIRD_TRAINER;
      return action([
        { type: 'facePlayer', direction: third ? 'down' : 'right' },
        { type: 'tryPikachuMovement', caller: third ? 'cinnabarGymRightAndUp' : 'cinnabarGymDownAndLeft' },
        { type: 'joyIgnore', mask: 'all' }, // MoveSprite
        { type: 'setMapScript', map: CINNABAR_GYM, state: CINNABAR_GYM_SCRIPT.OPPONENT_TEXT },
        { type: 'moveNpc', npcId: `super_nerd${opponent - 1}`, path: third ? ['left', 'up'] : ['left'],
          spriteIndex: opponent, options: { keepStatus: true, bytesToFF: true } },
      ]);
    }

    case CINNABAR_GYM_SCRIPT.OPPONENT_TEXT:
      // The walk is over (moveNpc held the script): DisplayTextID, with no press and no turn.
      setJoyIgnore('none');
      return action(cinnabarTrainerText(gymVars.opponent, ctx));

    case CINNABAR_GYM_SCRIPT.OPEN_GATE: {
      gymVars.wrongAnswer = false;
      const textId = gymVars.trainer, gate = textId - 2;
      const open: ScriptCommand[] = [
        { type: 'setFlag', flag: trainerFlag(gate) },
        { type: 'setFlag', flag: gateFlag(gate) },
        redrawGates(hasFlag),
      ];
      // The first trainer and a gate that is already open: no wait and no sound.
      const commands: ScriptCommand[] = !hasFlag(gateFlag(gate)) && textId !== 2
        ? [{ type: 'wait', frames: 30, native: true }, ...open, { type: 'sound', name: 'go_inside', waitForCurrent: true }]
        : open;
      return action([
        ...commands,
        { type: 'joyIgnore', mask: 'none' },
        { type: 'callback', fn: () => { gymVars.opponent = 0; } },
        { type: 'setMapScript', map: CINNABAR_GYM, state: CINNABAR_GYM_SCRIPT.DEFAULT },
      ]);
    }

    case CINNABAR_GYM_SCRIPT.BLAINE_POST_BATTLE:
      gymVars.wrongAnswer = false;
      setJoyIgnore('dpad');
      return action(cinnabarGymBlainePostBattle(() => { ow.curMapLoaded1 = true; }));

    default:
      return null;
  }
}
