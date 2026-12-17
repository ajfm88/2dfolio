// scripts/PokemonTower5F.asm: the four-tile healing zone and its map's default trainer script.
import { hasFlag, setFlag, clearFlag, getMapScript } from '../events';
import type { ScriptCommand } from '../script/types';
import { displayTextID } from './text_handlers';
import type { Player } from '../overworld/player';
import type { Npc } from '../overworld/npc';
import type { TrainerSightState } from '../overworld/map_trainers';
import { TRAINER_SCRIPT, trainerMapScript } from '../overworld/map_trainers';
import type { OverworldAction } from '../overworld/overworld_controller';
import { setNoBattles } from '../overworld/no_battles';

export const POKEMON_TOWER_5F = 'PokemonTower5F';
export const IN_PURIFIED_ZONE = 'IN_PURIFIED_ZONE';

/** The four dbmapcoord entries in PokemonTower5F.asm:45-50. */
export const POKEMON_TOWER_5F_PURIFIED_ZONE: readonly (readonly [number, number])[] = [
  [10, 8], [11, 8], [10, 9], [11, 9],
];

const atPurifiedZone = (player: Player): boolean =>
  POKEMON_TOWER_5F_PURIFIED_ZONE.some(([x, y]) => player.mapStepX === x && player.mapStepY === y);
const script = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });

/** PokemonTower5F_Script. A blackout pass may run only the ordinary trainer check. */
export function pokemonTower5FScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  if (getMapScript(POKEMON_TOWER_5F) !== TRAINER_SCRIPT.DEFAULT) {
    return trainerMapScript(POKEMON_TOWER_5F, player, npcs, ow);
  }

  if (atPurifiedZone(player)) {
    if (battleLost || hasFlag(IN_PURIFIED_ZONE)) return null;
    // CheckAndSetEvent runs before the script body; re-entry while standing on any of the
    // four squares returns here without another heal or fade.
    setFlag(IN_PURIFIED_ZONE);
    setNoBattles(true); // BIT_NO_BATTLES (PokemonTower5F.asm:31-32)
    return script([
      { type: 'joyIgnore', mask: 'dpad' },
      { type: 'healParty', inPass: true },
      { type: 'gbFade', direction: 'out', palette: 'white' },
      { type: 'wait', frames: 6, native: true }, // two Delay3 calls
      { type: 'gbFade', direction: 'in', palette: 'white' },
      ...displayTextID([{ type: 'printText', program: 'PokemonTower5FPurifiedZoneText' }], { textId: 7 }),
      { type: 'joyIgnore', mask: 'none' },
    ]);
  }

  // PokemonTower5FDefaultScript clears both flags on every ordinary outside pass before
  // CheckFightingMapTrainers. On the exit step, NewBattle already ran with the old bit.
  setNoBattles(false); // BIT_NO_BATTLES (PokemonTower5F.asm:21)
  clearFlag(IN_PURIFIED_ZONE);
  return trainerMapScript(POKEMON_TOWER_5F, player, npcs, ow);
}
