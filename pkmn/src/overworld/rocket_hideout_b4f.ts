// RocketHideoutB4F_Script (scripts/RocketHideoutB4F.asm): the Jessie & James trigger is checked before the
// trainer headers on script 0; scripts 1 and 2 are the ordinary Lift Key Rocket battle.
import { clearFlag, getMapScript, hasFlag } from '../events';
import type { OverworldAction } from './overworld_controller';
import type { Npc } from './npc';
import type { Player } from './player';
import { TRAINER_SCRIPT, trainerMapScript } from './map_trainers';
import type { TrainerSightState } from './map_trainers';
import {
  rocketHideoutB4FJessieJamesFadeOut, rocketHideoutB4FJessieJamesFinish,
  rocketHideoutB4FJessieJamesTrigger, rocketHideoutB4FJessieJamesWon,
  rocketHideoutB4FResetScripts, rocketHideoutB4FGiovanniWon,
} from '../story/rocket_hideout_b4f';

const B4F = 'RocketHideoutB4F';
const BEAT_JESSIE_JAMES = 'EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES';
const JESSIE_JAMES_ON_LEFT = 'EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT';
const BEAT_LIFT_KEY_ROCKET = 'EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2';

/** Run RocketHideoutB4F_Script's current state and its DefaultScript tail in cartridge order. */
export function rocketHideoutB4FScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  const state = getMapScript(B4F);
  if (state === TRAINER_SCRIPT.DEFAULT) return defaultScript(player, npcs, ow, battleLost);
  if (state === TRAINER_SCRIPT.START_BATTLE || state === TRAINER_SCRIPT.END_BATTLE) {
    return trainerMapScript(B4F, player, npcs, ow);
  }
  if (state === 3) {
    if (battleLost) {
      rocketHideoutB4FResetScripts();
      return null;
    }
    return { type: 'script', commands: rocketHideoutB4FGiovanniWon(() => { ow.curMapLoaded1 = true; }) };
  }
  if (state === 11) {
    if (battleLost) {
      rocketHideoutB4FResetScripts();
      return null;
    }
    return { type: 'script', commands: rocketHideoutB4FJessieJamesWon() };
  }
  if (state === 12) return { type: 'script', commands: rocketHideoutB4FJessieJamesFadeOut() };
  if (state === 13) return { type: 'script', commands: rocketHideoutB4FJessieJamesFinish() };
  return null;
}

function defaultScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost: boolean,
): OverworldAction | null {
  let action: OverworldAction | null = null;

  // RocketHideoutB4FDefaultScript checks the Jessie & James trigger before CheckFightingMapTrainers. The Rocket's
  // sight from (11,2) cannot reach row 14, so only one action is ever returned from this pass.
  if (!battleLost && !hasFlag(BEAT_JESSIE_JAMES) && player.mapStepY === 14) {
    // EncounterJessieJamesScript resets the inverted side flag before checking X, even when this is not a trigger tile.
    clearFlag(JESSIE_JAMES_ON_LEFT);
    if (player.mapStepX === 24 || player.mapStepX === 25) {
      action = { type: 'script', commands: rocketHideoutB4FJessieJamesTrigger(player.mapStepX) };
    }
  }

  // The Rocket's beaten flag is the port's stand-in for the cartridge header flag. Keep this check after the event
  // trigger, so beating him cannot bypass Jessie & James.
  const trainerAction = battleLost || hasFlag(BEAT_LIFT_KEY_ROCKET)
    ? null : trainerMapScript(B4F, player, npcs, ow);
  return action ?? trainerAction;
}
