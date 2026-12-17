// scripts/PokemonTower2F.asm and PokemonTower2F_2.asm.
import type { Player } from './player';
import type { Npc } from './npc';
import type { OverworldAction } from './overworld_controller';
import type { TextHandlerContext } from '../story/text_handlers';
import type { ScriptCommand } from '../script/types';
import { getMapScript, hasFlag, setFlag, clearFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { playMusic, stopAllMusic } from '../audio';
import { TOGGLE } from './toggleable_objects';
import {
  BEAT_POKEMON_TOWER_RIVAL, POKEMON_TOWER_2F, POKEMON_TOWER_2F_DEFAULT,
  POKEMON_TOWER_2F_DEFEATED_RIVAL, POKEMON_TOWER_2F_RIVAL_EXITS,
  POKEMON_TOWER_RIVAL_ON_LEFT, pokemonTowerRivalText,
} from '../story/pokemon_tower_2f';

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const at = (player: Player, x: number, y: number): boolean => player.mapStepX === x && player.mapStepY === y;
const rivalMoving = (npcs: readonly Npc[]): boolean => !!npcs.find(npc => npc.data.id === 'rival')?.movement.scripted;

// PokemonTower2FRivalEncounterEventCoords is (15,5), (14,6). Its ROM list ends in
// $0F instead of $FF and reads into the next routine; the only following pair that can
// match this map is (0,0), a wall, so the port keeps the two effective coordinates.
export function pokemonTower2FScript(
  player: Player, npcs: readonly Npc[], text: TextHandlerContext, battleLost = false,
): OverworldAction | null {
  const state = getMapScript(POKEMON_TOWER_2F);
  if (battleLost) {
    if (state === POKEMON_TOWER_2F_DEFEATED_RIVAL) {
      // RIVAL2 losses go through ordinary blackout; the rival remains visible for another meeting.
      setJoyIgnore('none');
      setMapScript(POKEMON_TOWER_2F, POKEMON_TOWER_2F_DEFAULT);
    }
    return null;
  }

  switch (state) {
    case POKEMON_TOWER_2F_DEFAULT: {
      if (hasFlag(BEAT_POKEMON_TOWER_RIVAL)
          || !(at(player, 15, 5) || at(player, 14, 6))) return null;
      const playerAt15x5 = at(player, 15, 5);
      return action([
        { type: 'callback', fn: () => {
          stopAllMusic();
          void playMusic('meetrival');
          if (playerAt15x5) setFlag(POKEMON_TOWER_RIVAL_ON_LEFT);
          else clearFlag(POKEMON_TOWER_RIVAL_ON_LEFT);
        } },
        { type: 'faceNpc', npcId: 'rival', direction: playerAt15x5 ? 'right' : 'down', write: 'live' },
        { type: 'wait', frames: 6 }, // SetSpriteFacingDirectionAndDelay; DelayFrames does not update sprites.
        // wPlayerMovingDirection waits for the same opening update, so both pictures turn together.
        ...pokemonTowerRivalText(text, playerAt15x5 ? 'left' : 'up'),
      ]);
    }

    case POKEMON_TOWER_2F_DEFEATED_RIVAL: {
      const onLeft = hasFlag(POKEMON_TOWER_RIVAL_ON_LEFT);
      const path: NpcDirection[] = onLeft
        ? ['down', 'down', 'right', 'right', 'right', 'right', 'down', 'down']
        : ['right', 'down', 'down', 'right', 'down', 'down', 'right', 'right'];
      const commands: ScriptCommand[] = [
        { type: 'joyIgnore', mask: 'dpad' },
        { type: 'setFlag', flag: BEAT_POKEMON_TOWER_RIVAL },
        { type: 'expand', build: () => pokemonTowerRivalText(text) },
      ];
      if (!onLeft) commands.push({ type: 'tryPikachuMovement', caller: 'pokemonTower2F' });
      commands.push(
        // MoveSprite_ masks every button, including START, until the scripted walk ends.
        { type: 'joyIgnore', mask: 'all' },
        { type: 'callback', fn: () => { stopAllMusic(); void playMusic('meetrival', 'rivalAlternate'); } },
        { type: 'setMapScript', map: POKEMON_TOWER_2F, state: POKEMON_TOWER_2F_RIVAL_EXITS },
        { type: 'moveNpc', npcId: 'rival', path, options: { keepStatus: true, bytesToFF: true } },
      );
      return action(commands);
    }

    case POKEMON_TOWER_2F_RIVAL_EXITS:
      if (rivalMoving(npcs)) return null;
      return action([
        { type: 'hideObject', toggle: TOGGLE.POKEMON_TOWER_2F_RIVAL },
        { type: 'joyIgnore', mask: 'none' },
        { type: 'restoreMapMusic' },
        { type: 'setMapScript', map: POKEMON_TOWER_2F, state: POKEMON_TOWER_2F_DEFAULT },
      ]);

    default:
      return null;
  }
}

type NpcDirection = Extract<ScriptCommand, { type: 'moveNpc' }>['path'][number];

export { POKEMON_TOWER_2F };
