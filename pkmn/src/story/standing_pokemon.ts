// Standing wild Pokemon with a trainer header (notes/414 §19.5, H1 checkpoint-03). ARTICUNO in Seafoam B4F is the first
// row: the talk (TalkToTrainer, scripts/SeafoamIslandsB4F.asm and text/SeafoamIslandsB4F.asm), the cry, the male
// trainer's music while the box waits, the wild battle as the box closes (the overworld's .checkForOpponent, right
// after DisplayTextID), and the result (EndTrainerBattle, or the lost reset). MOLTRES (I1 checkpoint-04b) is the second row: its
// result is script 2, the script every trainer on Victory Road 2F ends on, so victory_road.ts asks takeFoughtStandingPokemon
// which battle that was. ZAPDOS, MEWTWO and the Power Plant will add rows; nothing else reads a row.
import type { ScriptCommand } from '../script/types';
import type { OverworldAction } from '../overworld/overworld_controller';
import type { Npc } from '../overworld/npc';
import { hideObject, TOGGLE, toggleableObjectList } from '../overworld/toggleable_objects';
import { playMusic, stopMusic } from '../audio';
import { meetMusicFor } from '../battle/trainer_flow';
import { createPokemon } from '../battle/data';
import { POKEDEX_ORDER } from '../battle/battle_state';
import { setFlag, setMapScript } from '../events';
import { displayTextID, registerTextHandler } from './text_handlers';

/** One standing Pokemon: its map and object, the species and level of its battle, the event that records the win, the
 *  toggle that hides it, its talk text, and the map script that waits for the result (its number in the map's list). */
export interface StandingPokemonRow {
  mapName: string;
  object: number;
  species: string;
  dex: number;
  level: number;
  event: string;
  toggle: number;
  textId: number;
  textProgram: string;
  resultScript: number;
}

/** ARTICUNO: SeafoamIslandsB4F.asm's object 3 (`ARTICUNO, 50`), its text 3 (TEXT_SEAFOAMISLANDSB4F_ARTICUNO), the event
 *  EVENT_BEAT_ARTICUNO and toggle $EB; the talk leaves script 4 (SeafoamIslandsB4FObjectMoving3Script) for the result. */
export const ARTICUNO: StandingPokemonRow = {
  mapName: 'SeafoamIslandsB4F', object: 3, species: 'ARTICUNO', dex: 144, level: 50,
  event: 'EVENT_BEAT_ARTICUNO', toggle: TOGGLE.ARTICUNO, textId: 3,
  textProgram: 'SeafoamIslandsB4FArticunoBattleText', resultScript: 4,
};

/** MOLTRES: VictoryRoad2F.asm's `MoltresTrainerHeader` (`trainer EVENT_BEAT_MOLTRES, 0`, the same before-battle text three
 *  times), object 6 (`object_event 11, 5, SPRITE_BIRD, STAY, UP, TEXT_VICTORYROAD2F_MOLTRES, MOLTRES, 50`), its text 6
 *  (VictoryRoad2FMoltresText: TalkToTrainer, which prints the before-battle text, `VictoryRoad2FMoltresBattleText`, with its
 *  cry) and toggle $5B. Its result is script 2, EndTrainerBattle (scripts/VictoryRoad2F.asm:45-67 via ExecuteCurMapScriptInTable). */
export const MOLTRES: StandingPokemonRow = {
  mapName: 'VictoryRoad2F', object: 6, species: 'MOLTRES', dex: 146, level: 50,
  event: 'EVENT_BEAT_MOLTRES', toggle: TOGGLE.MOLTRES, textId: 6,
  textProgram: 'VictoryRoad2FMoltresBattleText', resultScript: 2,
};

export const STANDING_POKEMON: readonly StandingPokemonRow[] = [ARTICUNO, MOLTRES];

/** The row whose talk set the battle (wCurOpponent); taken by standingBattleAction when the talk's script ends. */
let pending: StandingPokemonRow | null = null;
/** The row of the battle that was started last. takeFoughtStandingPokemon hands it out once, on the result pass. */
let fought: StandingPokemonRow | null = null;

/** The talk (TalkToTrainer's before-battle text): the text and its cry, then the box waits with the trainer's music
 *  (EngageMapTrainer's PlayTrainerMusic; the class is in neither list, so MEET_MALE_TRAINER) and the result script.
 *  The button closes the box, and the battle starts with its close. */
export function standingTalkScript(row: StandingPokemonRow): ScriptCommand[] {
  return displayTextID([
    { type: 'printText', program: row.textProgram },
    { type: 'playCry', species: POKEDEX_ORDER.indexOf(row.dex) + 1 },
    { type: 'callback', fn: () => {
      stopMusic();
      const music = meetMusicFor(row.species);
      if (music) playMusic(music);
      setMapScript(row.mapName, row.resultScript);
      pending = row;
    } },
  ], { textId: row.textId });
}

/** The end of the talk's script (main.ts): the wild battle at the row's level (StartTrainerBattle's wCurEnemyLevel).
 *  Null when no row is waiting on this map. */
export function standingBattleAction(mapName: string): OverworldAction | null {
  if (!pending || pending.mapName !== mapName) return null;
  const row = pending;
  pending = null;
  const pokemon = createPokemon(row.species, row.level);
  if (!pokemon) throw new Error(`standing battle: unknown species ${row.species}`);
  fought = row;
  return { type: 'startBattle', pokemon };
}

/** The row of the battle that has just ended, for the map whose result pass is running, or undefined. The row is forgotten
 *  whatever the result, so a battle that was lost leaves nothing for the next trainer's result on the same map. */
export function takeFoughtStandingPokemon(mapName: string): StandingPokemonRow | undefined {
  const row = fought;
  fought = null;
  return row && row.mapName === mapName ? row : undefined;
}

/** A won, caught or run-away battle (EndTrainerBattle, home/trainers.asm:179-211): the event, the sprite hidden with its
 *  UpdateSprites. The caller clears the joypad and sets the map script (the reset that follows the call). */
export function standingBattleWon(row: StandingPokemonRow, npcs: readonly Npc[], updateSprites: () => void): void {
  setFlag(row.event);
  hideObject(row.toggle);
  const entry = toggleableObjectList(row.mapName).find(candidate => candidate.index === row.toggle);
  const npc = entry ? npcs.find(candidate => candidate.data.objectId === entry.object) : undefined;
  if (npc) npc.hidden = true;
  updateSprites();
}

/** Test hook: whether a row's talk has left its battle waiting. */
export function standingBattlePending(): boolean { return pending !== null; }

/** Init clears wCurOpponent: a reset during the talk leaves nothing waiting, and no battle is remembered. */
export function clearStandingBattle(): void { pending = null; fought = null; }

registerTextHandler(ARTICUNO.mapName, ARTICUNO.textId, () => standingTalkScript(ARTICUNO));
registerTextHandler(MOLTRES.mapName, MOLTRES.textId, () => standingTalkScript(MOLTRES));
