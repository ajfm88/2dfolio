// scripts/PokemonTower6F.asm: the restless soul event and the floor's standard trainer script.
import { hasFlag, setMapScript, getMapScript } from '../events';
import { RESTLESS_SOUL } from '../battle/battle_state';
import { wasLastBattleWon } from '../script/script_controller';
import type { ScriptCommand } from '../script/types';
import { displayTextID } from './text_handlers';
import type { Player } from '../overworld/player';
import type { Npc } from '../overworld/npc';
import type { TrainerSightState } from '../overworld/map_trainers';
import { TRAINER_SCRIPT, trainerMapScript } from '../overworld/map_trainers';
import type { OverworldAction } from '../overworld/overworld_controller';
import { setJoyIgnore } from '../input/joy_ignore';

export const POKEMON_TOWER_6F = 'PokemonTower6F';
export const BEAT_GHOST_MAROWAK = 'BEAT_GHOST_MAROWAK';
export const POKEMON_TOWER_6F_PLAYER_MOVING = 3;
export const POKEMON_TOWER_6F_MAROWAK_BATTLE = 4;
export const RESTLESS_SOUL_LEVEL = 30;

const script = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const setState = (state: number): ScriptCommand => ({ type: 'setMapScript', map: POKEMON_TOWER_6F, state });
const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** The post-battle branch reads wBattleResult, preserving the cartridge's POKé DOLL result-0 bug. */
export function pokemonTower6FMarowakReturn(): ScriptCommand[] {
  const common: ScriptCommand[] = [
    { type: 'joyIgnore', mask: 'all' },
    { type: 'updateSprites' },
    { type: 'joyIgnore', mask: 'dpad' },
  ];
  if (wasLastBattleWon()) {
    return [
      ...common,
      { type: 'setFlag', flag: BEAT_GHOST_MAROWAK },
      ...displayTextID([
        print('PokemonTower6FGhostWasCubonesMotherText'),
        { type: 'playCry', species: RESTLESS_SOUL },
        { type: 'wait', frames: 30, native: true },
        print('PokemonTower6FSoulWasCalmedText'),
      ], { textId: 7 }),
      { type: 'joyIgnore', mask: 'none' },
      setState(TRAINER_SCRIPT.DEFAULT),
    ];
  }

  return [
    ...common,
    setState(POKEMON_TOWER_6F_PLAYER_MOVING),
    { type: 'pushPlayer', direction: 'right', releaseJoyIgnore: true },
    { type: 'wait', frames: 3, native: true }, // PokemonTower6FPlayerMovingScript's Delay3
    setState(TRAINER_SCRIPT.DEFAULT),
  ];
}

/** PokemonTower6F_Script. The blackout host accepts only a trainerEngage action. */
export function pokemonTower6FScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  const state = getMapScript(POKEMON_TOWER_6F);
  if (state === POKEMON_TOWER_6F_MAROWAK_BATTLE) {
    if (battleLost) {
      // PokemonTower6FSetDefaultScript: LOST_BATTLE clears joypad ignore and both script bytes.
      setJoyIgnore('none');
      setMapScript(POKEMON_TOWER_6F, TRAINER_SCRIPT.DEFAULT);
    }
    return null;
  }
  if (state === POKEMON_TOWER_6F_PLAYER_MOVING) return null;
  if (state !== TRAINER_SCRIPT.DEFAULT) return trainerMapScript(POKEMON_TOWER_6F, player, npcs, ow);

  if (battleLost) return trainerMapScript(POKEMON_TOWER_6F, player, npcs, ow);
  if (!hasFlag(BEAT_GHOST_MAROWAK) && player.mapStepX === 10 && player.mapStepY === 16) {
    return script([
      ...displayTextID([print('PokemonTower6FBeGoneText')], { textId: 6 }),
      setState(POKEMON_TOWER_6F_MAROWAK_BATTLE),
      { type: 'startWildBattle', species: RESTLESS_SOUL, level: RESTLESS_SOUL_LEVEL },
      { type: 'expand', build: pokemonTower6FMarowakReturn },
    ]);
  }
  return trainerMapScript(POKEMON_TOWER_6F, player, npcs, ow);
}
