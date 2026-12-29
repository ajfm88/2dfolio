// scripts/SilphCo7F.asm: the rival's event before the ordinary trainer headers.
import type { Player } from './player';
import type { Npc } from './npc';
import type { OverworldAction } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import { getMapScript, hasFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { playMusic, stopAllMusic } from '../audio';
import { getRivalName, getRivalStarter } from '../core/player_state';
import { rivalStarterPartyIndex } from '../battle/trainer_flow';
import { trainerMapScript } from './map_trainers';
import type { TrainerSightState } from './map_trainers';
import { TOGGLE } from './toggleable_objects';
import { displayTextID } from '../story/text_handlers';

export const SILPH_CO_7F = 'SilphCo7F';
export const SILPH_CO_7F_DEFAULT = 0;
export const SILPH_CO_7F_RIVAL_START_BATTLE = 3;
export const SILPH_CO_7F_RIVAL_AFTER_BATTLE = 4;
export const SILPH_CO_7F_RIVAL_EXIT = 5;
export const EVENT_BEAT_SILPH_CO_RIVAL = 'EVENT_BEAT_SILPH_CO_RIVAL';

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const at = (player: Player, y: number): boolean => player.mapStepX === 3 && player.mapStepY === y;
const rivalMoving = (npcs: readonly Npc[]): boolean => !!npcs.find(npc => npc.data.id === 'rival')?.movement.scripted;

/** scripts/SilphCo7F.asm's script-pointer states 0, 3, 4 and 5. */
export function silphCo7FScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  const state = getMapScript(SILPH_CO_7F);

  if (battleLost && state === SILPH_CO_7F_RIVAL_AFTER_BATTLE) {
    // SilphCo7FSetDefaultScript: back to script 0, the rival left where he stands. An ordinary trainer's loss is in
    // script 2 and goes on to EndTrainerBattle below, like every other floor's.
    setJoyIgnore('none');
    setMapScript(SILPH_CO_7F, SILPH_CO_7F_DEFAULT);
    return null;
  }

  switch (state) {
    case SILPH_CO_7F_DEFAULT: {
      // SilphCo7FDefaultScript checks the special rival squares before CheckFightingMapTrainers.
      if (!battleLost && !hasFlag(EVENT_BEAT_SILPH_CO_RIVAL) && (at(player, 2) || at(player, 3))) {
        const firstWalk = player.mapStepY === 2 ? 4 : 3;
        return action([
          { type: 'callback', fn: () => {
            setJoyIgnore('dpad');
            stopAllMusic();
            void playMusic('meetrival');
          } },
          ...displayTextID([{ type: 'printText', program: 'SilphCo7FRivalText.Text' }], {
            textId: 9, playerFacing: 'down',
          }),
          { type: 'callback', fn: () => {
            const rival = npcs.find(npc => npc.data.id === 'rival');
            rival?.setMovementBytesToFF();
            setJoyIgnore('all');
            rival?.startScriptedMove(Array.from({ length: firstWalk }, () => 'up'));
            setMapScript(SILPH_CO_7F, SILPH_CO_7F_RIVAL_START_BATTLE);
          } },
        ]);
      }
      return trainerMapScript(SILPH_CO_7F, player, npcs, ow);
    }

    case SILPH_CO_7F_RIVAL_START_BATTLE:
      if (rivalMoving(npcs)) return null;
      return action([
        { type: 'joyIgnore', mask: 'none' },
        ...displayTextID([{ type: 'printText', program: 'SilphCo7FRivalWaitedHereText' }], { textId: 13 }),
        { type: 'wait', frames: 3, native: true },
        { type: 'setMapScript', map: SILPH_CO_7F, state: SILPH_CO_7F_RIVAL_AFTER_BATTLE },
        { type: 'startBattle', trainerClass: 'RIVAL2',
          partyIndex: rivalStarterPartyIndex(getRivalStarter()) + 3,
          trainerName: getRivalName(),
          endBattleLabels: { win: 'SilphCo7FRivalDefeatedText', lose: 'SilphCo7FRivalVictoryText' } },
      ]);

    case SILPH_CO_7F_RIVAL_AFTER_BATTLE: {
      if (rivalMoving(npcs)) return null;
      const exitPath = player.mapStepY === 2
        ? ['right', 'right'] as const
        : ['left', 'up', 'up', 'right', 'right', 'right', 'down'] as const;
      return action([
        { type: 'joyIgnore', mask: 'dpad' },
        { type: 'setFlag', flag: EVENT_BEAT_SILPH_CO_RIVAL },
        { type: 'faceNpc', npcId: 'rival', direction: 'up', write: 'live' },
        { type: 'wait', frames: 6, native: true }, // SetSpriteFacingDirectionAndDelay
        ...displayTextID([{ type: 'printText', program: 'SilphCo7FRivalGoodLuckToYouText' }], {
          textId: 15, playerFacing: 'down',
        }),
        { type: 'callback', fn: () => {
          stopAllMusic();
          void playMusic('meetrival', 'rivalAlternate');
          const rival = npcs.find(npc => npc.data.id === 'rival');
          rival?.setMovementBytesToFF();
          setJoyIgnore('all');
          rival?.startScriptedMove([...exitPath]);
          setMapScript(SILPH_CO_7F, SILPH_CO_7F_RIVAL_EXIT);
        } },
      ]);
    }

    case SILPH_CO_7F_RIVAL_EXIT:
      if (rivalMoving(npcs)) return null;
      return action([
        { type: 'hideObject', toggle: TOGGLE.SILPH_CO_7F_RIVAL },
        { type: 'restoreMapMusic' },
        { type: 'joyIgnore', mask: 'none' },
        { type: 'setMapScript', map: SILPH_CO_7F, state: SILPH_CO_7F_DEFAULT },
      ]);

    default:
      // States 1 and 2 are the ordinary trainer header loop for this map.
      return trainerMapScript(SILPH_CO_7F, player, npcs, ow);
  }
}
