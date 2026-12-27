// scripts/CeruleanCity.asm: the five wCeruleanCityCurScript states.
import type { Player } from './player';
import type { Npc } from './npc';
import type { OverworldAction } from './overworld_controller';
import type { TextHandlerContext } from '../story/text_handlers';
import type { ScriptCommand } from '../script/types';
import { getMapScript, hasFlag } from '../events';
import { playMusic, stopAllMusic } from '../audio';
import { isBikeOrSurfing } from './bicycle';
import { TOGGLE } from './toggleable_objects';
import {
  BEAT_CERULEAN_RIVAL, BEAT_CERULEAN_ROCKET_THIEF, CERULEAN_CITY,
  RIVAL_BATTLE, RIVAL_DEFEATED, RIVAL_CLEANUP, ROCKET_DEFEATED,
  ceruleanClearScripts, ceruleanRivalBattle, ceruleanRivalCleanup, ceruleanRivalExit, ceruleanRocketText,
} from '../story/cerulean_city';

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const on = (player: Player, x: number, y: number) => player.mapStepX === x && player.mapStepY === y;
const moving = (npcs: readonly Npc[]) => !!npcs.find(n => n.data.id === 'rival')?.movement.scripted;

export function ceruleanCityScript(
  player: Player, npcs: readonly Npc[], text: TextHandlerContext, battleLost = false,
): OverworldAction | null {
  const state = getMapScript(CERULEAN_CITY);
  if (battleLost) {
    if (state === RIVAL_DEFEATED || state === ROCKET_DEFEATED) ceruleanClearScripts(npcs);
    return null;
  }
  switch (state) {
    case 0:
      if (!hasFlag(BEAT_CERULEAN_ROCKET_THIEF) && (on(player, 30, 7) || on(player, 30, 9))) {
        const above = on(player, 30, 7);
        return action([
          { type: 'facePlayer', direction: above ? 'down' : 'up' },
          { type: 'faceNpc', npcId: 'rocket', direction: above ? 'up' : 'down', write: 'live' },
          { type: 'wait', frames: 3 },
          ...ceruleanRocketText(text),
        ]);
      }
      if (hasFlag(BEAT_CERULEAN_RIVAL) || !(on(player, 20, 6) || on(player, 21, 6))) return null;
      return action([
        // CeruleanCity.asm stops all music first when wWalkBikeSurfState is nonzero.
        { type: 'callback', fn: () => { if (isBikeOrSurfing()) stopAllMusic(); void playMusic('meetrival'); } },
        { type: 'joyIgnore', mask: 'dpad' }, // PAD_CTRL_PAD
        ...(player.mapStepX === 21 ? [{ type: 'callback' as const, fn: () => {
          const rival = npcs.find(n => n.data.id === 'rival');
          if (rival) rival.x = 21 * 16; // MAPX=25 includes the sprite map's +4 offset.
        } }] : []),
        { type: 'showObject', toggle: TOGGLE.CERULEAN_RIVAL },
        { type: 'setMapScript', map: CERULEAN_CITY, state: RIVAL_BATTLE },
        { type: 'moveNpc', npcId: 'rival', spriteIndex: 1, path: ['down', 'down', 'down'] },
      ]);
    case RIVAL_BATTLE:
      return moving(npcs) ? null : action(ceruleanRivalBattle());
    case RIVAL_DEFEATED:
      return action(ceruleanRivalExit(player.mapStepX));
    case RIVAL_CLEANUP:
      return moving(npcs) ? null : action(ceruleanRivalCleanup());
    case ROCKET_DEFEATED:
      return action([
        { type: 'joyIgnore', mask: 'dpad' }, // PAD_CTRL_PAD
        { type: 'setFlag', flag: BEAT_CERULEAN_ROCKET_THIEF },
        // DisplayTextID text 2 reads the event when it runs: set just above, so its GiveItem branch runs.
        { type: 'expand', build: () => ceruleanRocketText(text) },
        { type: 'joyIgnore', mask: 'none' },
        { type: 'setMapScript', map: CERULEAN_CITY, state: 0 },
      ]);
    default:
      return null;
  }
}
