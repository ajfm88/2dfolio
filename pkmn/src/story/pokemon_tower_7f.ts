// scripts/PokemonTower7F.asm: Jessie & James and Mr. Fuji's rescue (D5 checkpoint-02).
import type { Direction } from '../core';
import type { NpcWalkMode } from '../overworld/walk_pace';
import type { ScriptCommand } from '../script/types';
import { getMapScript, hasFlag, clearFlag, setFlag, setMapScript } from '../events';
import { playMusic } from '../audio';
import { setJoyIgnore } from '../input/joy_ignore';
import { TOGGLE } from '../overworld/toggleable_objects';
import type { Player } from '../overworld/player';
import type { Npc } from '../overworld/npc';
import type { TrainerSightState } from '../overworld/map_trainers';
import type { OverworldAction } from '../overworld/overworld_controller';
import { displayTextID, registerTextHandler } from './text_handlers';

export const POKEMON_TOWER_7F = 'PokemonTower7F';
export const BEAT_POKEMON_TOWER_7F_JESSIE_JAMES = 'EVENT_BEAT_POKEMONTOWER_7_JESSIE_JAMES';
export const POKEMON_TOWER_7F_JESSIE_JAMES_ON_LEFT = 'EVENT_POKEMONTOWER_7_JESSIE_JAMES_ON_LEFT';
export const RESCUED_MR_FUJI = 'RESCUED_MR_FUJI';
export const RESCUED_MR_FUJI_2 = 'RESCUED_MR_FUJI_2';

const ON_LEFT = POKEMON_TOWER_7F_JESSIE_JAMES_ON_LEFT;
const TEXT_FUJI = 3;
const TEXT_4 = 4;
const TEXT_5 = 5;
const TEXT_6 = 6;
const PARTY_INDEX = 43; // wTrainerNo $2c is zero-based here.
const SAFFRON_CITY_E = 0x18;
const SAFFRON_CITY_F = 0x19;
const END_TEXT = 'PokemonTower7FJessieJamesEndBattleText';
const MR_FUJI_HOUSE = 'MrFujisHouse';
const MR_FUJI_HOUSE_WARP = 1; // wDestinationWarpID is the raw index, not warp_event's one-based label.

const DEFAULT = 0;
const APPROACH = 1;
const BATTLE_RETURN = 2;
const FADE_OUT = 3;
const FINISH = 4;
const WARP_TO_FUJI = 5;

const script = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const setState = (state: number): ScriptCommand => ({ type: 'setMapScript', map: POKEMON_TOWER_7F, state });
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const ignore = (mask: 'all' | 'controls' | 'none'): ScriptCommand => ({ type: 'joyIgnore', mask });

function show(toggle: number): ScriptCommand[] {
  return [{ type: 'showObject', toggle }, { type: 'updateSprites' }, { type: 'wait', frames: 3 }];
}

function fastWalk(npcId: 'jessie' | 'james', steps: number): ScriptCommand {
  return { type: 'moveNpc', npcId, path: Array<Direction>(steps).fill('down'),
    modes: Array<NpcWalkMode>(steps).fill('fast'), options: { keepStatus: true, bytesToFF: true } };
}

/** EncounterJessieJamesScript: reset the inverted side bit before either coordinate check. */
export function pokemonTower7FJessieJamesTrigger(): ScriptCommand[] {
  return [
    { type: 'stopAllMusic' },
    { type: 'callback', fn: () => { void playMusic('meetjessiejames'); } },
    ignore('controls'), // PAD_SELECT | PAD_START | PAD_CTRL_PAD
    ...show(TOGGLE.POKEMON_TOWER_7F_JESSIE),
    ...show(TOGGLE.POKEMON_TOWER_7F_JAMES),
    ...displayTextID([
      print('_PokemonTowerJessieJamesText1'),
      { type: 'wait', frames: 10, native: true },
      { type: 'facePlayer', direction: 'up' },
      { type: 'emotionBubble', target: 'player', kind: 'exclamation' },
      { type: 'wait', frames: 20, native: true },
    ], { outerWait: false, textId: TEXT_4 }),
    ignore('all'),
    setState(APPROACH),
  ];
}

/** Script 1 starts Jessie first; script 3 sets her facing before James is sent out. */
export function pokemonTower7FJessieJamesApproach(onLeft: boolean): ScriptCommand[] {
  const jessieSteps = onLeft ? 4 : 3;
  const jamesSteps = onLeft ? 3 : 4;
  const jessieFacing: Direction = onLeft ? 'right' : 'down';
  const jamesFacing: Direction = onLeft ? 'down' : 'left';
  return [
    fastWalk('jessie', jessieSteps),
    ignore('all'), // scripts 1-2: PAD_BUTTONS | PAD_CTRL_PAD
    { type: 'restNpc', npcId: 'jessie', facing: jessieFacing },
    fastWalk('james', jamesSteps),
    ignore('all'), // scripts 4-5: PAD_BUTTONS | PAD_CTRL_PAD
    { type: 'restNpc', npcId: 'james', facing: jamesFacing },
    { type: 'wait', frames: 3, native: true },
    ignore('controls'), // script 6, before text 5
    ...displayTextID([print('PokemonTower7FText5')], { textId: TEXT_5 }),
    ignore('none'),
    setState(BATTLE_RETURN),
    { type: 'startBattle', trainerClass: 'ROCKET', partyIndex: PARTY_INDEX,
      endBattleLabels: { win: END_TEXT, lose: END_TEXT } },
  ];
}

/** Scripts 8-10: let the pair finish its line, replay its theme, fade them out, then mark them beaten. */
export function pokemonTower7FJessieJamesWon(): ScriptCommand[] {
  return [
    ignore('all'),
    { type: 'restNpc', npcId: 'jessie', facing: 'down' },
    { type: 'restNpc', npcId: 'james', facing: 'down' },
    ignore('controls'),
    ...displayTextID([
      print('_PokemonTowerJessieJamesText4'),
      { type: 'wait', frames: 64, native: true },
    ], { outerWait: false, textId: TEXT_6 }),
    { type: 'stopAllMusic' },
    { type: 'callback', fn: () => { void playMusic('meetjessiejames'); } },
    ignore('all'),
    setState(FADE_OUT),
  ];
}

export function pokemonTower7FJessieJamesFadeOut(): ScriptCommand[] {
  return [
    ignore('all'),
    { type: 'gbFade', direction: 'out' },
    { type: 'hideObject', toggle: TOGGLE.POKEMON_TOWER_7F_JESSIE },
    { type: 'hideObject', toggle: TOGGLE.POKEMON_TOWER_7F_JAMES },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3, native: true },
    { type: 'gbFade', direction: 'in' },
    setState(FINISH),
  ];
}

function pokemonTower7FJessieJamesFinish(): ScriptCommand[] {
  return [
    { type: 'restoreMapMusic' },
    ignore('none'),
    { type: 'setFlag', flag: BEAT_POKEMON_TOWER_7F_JESSIE_JAMES },
    setState(DEFAULT),
  ];
}

/** PokemonTower7FMrFujiText, called after the rescue text's done/prompt has been acknowledged. */
export function pokemonTower7FMrFujiText(): ScriptCommand[] {
  return [
    ...displayTextID([print('_PokemonTower7FMrFujiRescueText')], { textId: TEXT_FUJI }),
    { type: 'setFlag', flag: RESCUED_MR_FUJI },
    { type: 'setFlag', flag: RESCUED_MR_FUJI_2 },
    { type: 'showObject', toggle: TOGGLE.MR_FUJIS_HOUSE_MR_FUJI },
    { type: 'hideObject', toggle: SAFFRON_CITY_E },
    { type: 'showObject', toggle: SAFFRON_CITY_F },
    setState(WARP_TO_FUJI),
  ];
}

/** Script 11: hide Tower Fuji, face up, and use MrFujisHouse's raw destination warp index 1. */
export function pokemonTower7FWarpToMrFujiHouse(): ScriptCommand[] {
  return [
    ignore('all'),
    { type: 'hideObject', toggle: TOGGLE.POKEMON_TOWER_7F_MR_FUJI },
    { type: 'facePlayer', direction: 'up' },
    setState(DEFAULT),
    { type: 'warp', map: MR_FUJI_HOUSE, warpId: MR_FUJI_HOUSE_WARP },
  ];
}

export function pokemonTower7FScript(
  player: Player,
  _npcs: readonly Npc[],
  _ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  const state = getMapScript(POKEMON_TOWER_7F);
  if (state === DEFAULT) {
    if (hasFlag(BEAT_POKEMON_TOWER_7F_JESSIE_JAMES) || player.mapStepY !== 12) return null;
    clearFlag(ON_LEFT);
    if (player.mapStepX === 11) setFlag(ON_LEFT);
    else if (player.mapStepX !== 10) return null;
    return script(pokemonTower7FJessieJamesTrigger());
  }
  if (state === APPROACH) {
    return script(pokemonTower7FJessieJamesApproach(hasFlag(ON_LEFT)));
  }
  if (state === BATTLE_RETURN) {
    if (battleLost) {
      // PokemonTower7FSetDefaultScript resets only the script byte and joypad ignore. It does not hide either sprite.
      setJoyIgnore('none');
      setMapScript(POKEMON_TOWER_7F, DEFAULT);
      return null;
    }
    return script(pokemonTower7FJessieJamesWon());
  }
  if (state === FADE_OUT) return script(pokemonTower7FJessieJamesFadeOut());
  if (state === FINISH) return script(pokemonTower7FJessieJamesFinish());
  if (state === WARP_TO_FUJI) return script(pokemonTower7FWarpToMrFujiHouse());
  return null;
}

registerTextHandler(POKEMON_TOWER_7F, TEXT_FUJI, pokemonTower7FMrFujiText);
