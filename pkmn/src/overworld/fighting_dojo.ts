// scripts/FightingDojo.asm: map-script states 0, 1, 2 and 3.
import type { Player } from './player';
import type { Npc } from './npc';
import type { OverworldAction } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import type { TrainerSightState } from './map_trainers';
import { trainerMapScript } from './map_trainers';
import { getMapScript, hasFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { displayTextID } from '../story/text_handlers';
import {
  EVENT_BEAT_KARATE_MASTER, EVENT_DEFEATED_FIGHTING_DOJO, FIGHTING_DOJO,
  FIGHTING_DOJO_DEFAULT, FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE,
  fightingDojoChallengeCommands,
} from '../story/fighting_dojo';

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** FightingDojo_ScriptPointers: 0 special default, 1/2 ordinary trainers, 3 Karate Master post-battle. */
export function fightingDojoScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  const state = getMapScript(FIGHTING_DOJO);

  if (battleLost && state === FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE) {
    setJoyIgnore('none');
    setMapScript(FIGHTING_DOJO, FIGHTING_DOJO_DEFAULT);
    return null;
  }

  switch (state) {
    case FIGHTING_DOJO_DEFAULT: {
      if (hasFlag(EVENT_DEFEATED_FIGHTING_DOJO)) return null;
      const trainer = trainerMapScript(FIGHTING_DOJO, player, npcs, ow);
      if (trainer) return trainer;
      if (hasFlag(EVENT_BEAT_KARATE_MASTER) || player.mapStepX !== 4 || player.mapStepY !== 3) return null;

      const master = npcs.find(npc => npc.data.id === 'karate_master');
      if (!master) throw new Error('FightingDojo is missing karate_master');
      return action([
        { type: 'callback', fn: () => master.setLiveFacing('left') },
        { type: 'wait', frames: 6, native: true },
        ...fightingDojoChallengeCommands('right'),
      ]);
    }

    case 1:
    case 2:
      return trainerMapScript(FIGHTING_DOJO, player, npcs, ow);

    case FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE: {
      const fromLeft = player.mapStepX === 4 && player.mapStepY === 3;
      const master = npcs.find(npc => npc.data.id === 'karate_master');
      if (fromLeft && !master) throw new Error('FightingDojo is missing karate_master');
      return action([
        { type: 'callback', fn: () => { if (fromLeft) master!.setLiveFacing('left'); } },
        ...(fromLeft ? [{ type: 'wait', frames: 6, native: true } as const] : []),
        { type: 'joyIgnore', mask: 'dpad' },
        { type: 'setFlag', flag: EVENT_BEAT_KARATE_MASTER },
        ...['blackbelt1', 'blackbelt2', 'blackbelt3', 'blackbelt4']
          .map(npcId => ({ type: 'setTrainerBeaten', npcId } as const)),
        ...displayTextID([print('FightingDojoKarateMasterText.IWillGiveYouAPokemonText')], { textId: 8 }),
        { type: 'joyIgnore', mask: 'none' },
        { type: 'setMapScript', map: FIGHTING_DOJO, state: FIGHTING_DOJO_DEFAULT },
      ]);
    }

    default:
      return trainerMapScript(FIGHTING_DOJO, player, npcs, ow);
  }
}
