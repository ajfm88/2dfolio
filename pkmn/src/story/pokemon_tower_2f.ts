// scripts/PokemonTower2F.asm: the rival's DisplayTextID handler and saved encounter state.
import { getRivalName, getRivalStarter } from '../core/player_state';
import { rivalStarterPartyIndex } from '../battle/trainer_flow';
import type { Direction } from '../core';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';

export const POKEMON_TOWER_2F = 'PokemonTower2F';
export const BEAT_POKEMON_TOWER_RIVAL = 'BEAT_POKEMON_TOWER_RIVAL';
export const POKEMON_TOWER_RIVAL_ON_LEFT = 'POKEMON_TOWER_RIVAL_ON_LEFT';

// wPokemonTower2FCurScript / SCRIPT_POKEMONTOWER2F_* (scripts/PokemonTower2F.asm).
export const POKEMON_TOWER_2F_DEFAULT = 0;
export const POKEMON_TOWER_2F_DEFEATED_RIVAL = 1;
export const POKEMON_TOWER_2F_RIVAL_EXITS = 2;

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** Text 1, for the coordinate trigger and direct talk. The trigger's `playerFacing` shows at the display's opening update. */
export function pokemonTowerRivalText(ctx: TextHandlerContext, playerFacing?: Direction): ScriptCommand[] {
  if (ctx.hasFlag(BEAT_POKEMON_TOWER_RIVAL)) {
    return displayTextID([print('PokemonTower2FRivalText.HowsYourDexText')], { textId: 1 });
  }
  return [
    ...displayTextID([
      print('PokemonTower2FRivalText.WhatBringsYouHereText'),
      { type: 'setMapScript', map: POKEMON_TOWER_2F, state: POKEMON_TOWER_2F_DEFEATED_RIVAL },
    ], { textId: 1, playerFacing }),
    {
      type: 'startBattle', trainerClass: 'RIVAL2',
      partyIndex: rivalStarterPartyIndex(getRivalStarter()), trainerName: getRivalName(),
      endBattleLabels: {
        win: 'PokemonTower2FRivalText.DefeatedText',
        lose: 'PokemonTower2FRivalText.VictoryText',
      },
    },
  ];
}

registerTextHandler(POKEMON_TOWER_2F, 1, ctx => pokemonTowerRivalText(ctx));
