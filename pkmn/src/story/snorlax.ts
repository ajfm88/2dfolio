// Shared Route12/Route16 Snorlax script pieces from scripts/Route1x.asm.
import { clearFlag, getMapScript, hasFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { getLastBattleResult } from '../script/script_controller';
import type { ScriptCommand } from '../script/types';
import type { Npc } from '../overworld/npc';
import type { Player } from '../overworld/player';
import type { TrainerSightState } from '../overworld/map_trainers';
import { TRAINER_SCRIPT, trainerMapScript } from '../overworld/map_trainers';
import type { OverworldAction } from '../overworld/overworld_controller';
import { displayTextID } from './text_handlers';

export const SNORLAX_POST_BATTLE_SCRIPT = 3;
export const SNORLAX_LEVEL = 30;

export interface SnorlaxScriptConfig {
  map: string;
  beatFlag: string;
  fightFlag: string;
  toggle: number;
  wokeText: string;
  returnedText: string;
  wokeTextId: number;
  explicitUpdateSpritesAfterHide: boolean;
}

const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const setScript = (config: SnorlaxScriptConfig, state: number): ScriptCommand =>
  ({ type: 'setMapScript', map: config.map, state });

/** Route1xDefaultScript's event branch, with the route-specific UpdateSprites difference. */
export function buildSnorlaxWakeScript(config: SnorlaxScriptConfig): ScriptCommand[] {
  return [
    ...displayTextID([print(config.wokeText)], { textId: config.wokeTextId }),
    { type: 'hideObject', toggle: config.toggle },
    { type: 'updateSprites' }, // HideObject's jp UpdateSprites.
    ...(config.explicitUpdateSpritesAfterHide ? [{ type: 'updateSprites' } as const] : []),
    setScript(config, SNORLAX_POST_BATTLE_SCRIPT),
    { type: 'startWildBattle', species: 'SNORLAX', level: SNORLAX_LEVEL },
    { type: 'expand', build: () => buildSnorlaxPostBattleScript(config) },
  ];
}

/** Route1xSnorlaxPostBattleScript after the blackout-only LOST_BATTLE branch. */
export function buildSnorlaxPostBattleScript(config: SnorlaxScriptConfig): ScriptCommand[] {
  const commands: ScriptCommand[] = [{ type: 'updateSprites' }];
  if (getLastBattleResult() !== 2) {
    commands.push(...displayTextID([print(config.returnedText)]));
  }
  commands.push(
    { type: 'setFlag', flag: config.beatFlag },
    { type: 'wait', frames: 3, native: true },
    setScript(config, TRAINER_SCRIPT.DEFAULT),
  );
  return commands;
}

function resetSnorlaxScript(config: SnorlaxScriptConfig): void {
  setJoyIgnore('none');
  setMapScript(config.map, TRAINER_SCRIPT.DEFAULT);
}

/** Route1x_Script: Snorlax first, then the map's ordinary CheckFightingMapTrainers script. */
export function snorlaxMapScript(
  config: SnorlaxScriptConfig,
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost: boolean,
): OverworldAction | null {
  const state = getMapScript(config.map);
  if (state === SNORLAX_POST_BATTLE_SCRIPT) {
    if (battleLost) {
      resetSnorlaxScript(config);
      return null;
    }
    return { type: 'script', commands: buildSnorlaxPostBattleScript(config) };
  }
  if (state !== TRAINER_SCRIPT.DEFAULT) return trainerMapScript(config.map, player, npcs, ow);
  if (hasFlag(config.beatFlag)) return trainerMapScript(config.map, player, npcs, ow);
  const fight = hasFlag(config.fightFlag);
  clearFlag(config.fightFlag); // Route1xDefaultScript resets EVENT_FIGHT on either default path.
  if (!fight) return trainerMapScript(config.map, player, npcs, ow);
  return { type: 'script', commands: buildSnorlaxWakeScript(config) };
}

