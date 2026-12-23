// scripts/Route16.asm: Route16_Script and its shared Route1x Snorlax behavior.
import type { Npc } from '../overworld/npc';
import type { Player } from '../overworld/player';
import type { TrainerSightState } from '../overworld/map_trainers';
import type { OverworldAction } from '../overworld/overworld_controller';
import { TOGGLE } from '../overworld/toggleable_objects';
import { snorlaxMapScript } from './snorlax';

export const ROUTE_16 = 'Route16';
export const ROUTE_16_SNORLAX = {
  map: ROUTE_16,
  beatFlag: 'EVENT_BEAT_ROUTE16_SNORLAX',
  fightFlag: 'EVENT_FIGHT_ROUTE16_SNORLAX',
  toggle: TOGGLE.ROUTE_16_SNORLAX,
  wokeText: 'Route16SnorlaxWokeUpText',
  returnedText: 'Route16SnorlaxReturnedToMountainsText',
  wokeTextId: 10,
  explicitUpdateSpritesAfterHide: true,
} as const;

export function route16Script(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  return snorlaxMapScript(ROUTE_16_SNORLAX, player, npcs, ow, battleLost);
}
