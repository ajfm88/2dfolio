// scripts/Route12.asm: Route12_Script and its shared Route1x Snorlax behavior.
import type { Npc } from '../overworld/npc';
import type { Player } from '../overworld/player';
import type { TrainerSightState } from '../overworld/map_trainers';
import type { OverworldAction } from '../overworld/overworld_controller';
import { TOGGLE } from '../overworld/toggleable_objects';
import { snorlaxMapScript } from './snorlax';

export const ROUTE_12 = 'Route12';
export const ROUTE_12_SNORLAX = {
  map: ROUTE_12,
  beatFlag: 'EVENT_BEAT_ROUTE12_SNORLAX',
  fightFlag: 'EVENT_FIGHT_ROUTE12_SNORLAX',
  toggle: TOGGLE.ROUTE_12_SNORLAX,
  wokeText: 'Route12SnorlaxWokeUpText',
  returnedText: 'Route12SnorlaxCalmedDownText',
  wokeTextId: 13,
  explicitUpdateSpritesAfterHide: false,
} as const;

export function route12Script(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  return snorlaxMapScript(ROUTE_12_SNORLAX, player, npcs, ow, battleLost);
}
