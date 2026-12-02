// MtMoon B2F_Script (scripts/MtMoonB2F.asm): ExecuteCurMapScriptInTable's dispatch, then the fossil-area tail on
// every index. Checkpoint-05b: the Super Nerd (text 1, script 3) and the tail. Checkpoint-05c: the fossils' texts (7, 8),
// script 4 (MoveSuperNerd) and script 5 (TakesOtherFossil). Checkpoint-06b: the Jessie and James event, from the (3,5)
// trigger through scripts 6–15 (story/mt_moon_b2f.ts, notes/151-b1-plan.md §40).
import { getMapScript, hasFlag } from '../events';
import type { Player } from './player';
import type { Npc } from './npc';
import type { TextHandlerContext } from '../story/text_handlers';
import type { ScriptCommand } from '../script/types';
import type { OverworldAction } from './overworld_controller';
import { TRAINER_SCRIPT, trainerMapScript } from './map_trainers';
import type { TrainerSightState } from './map_trainers';
import { setNoBattles } from './no_battles';
import { applyMapAutoTextBox } from '../text/auto_text_box';
import {
  BEAT_JESSIE_JAMES, DEFEATED_SUPER_NERD_SCRIPT, MOVE_SUPER_NERD_SCRIPT, MT_MOON_B2F, TAKES_OTHER_FOSSIL_SCRIPT,
  jessieJamesFadeOut, jessieJamesFinish, jessieJamesFrom, jessieJamesTrigger, jessieJamesWon,
  mtMoonB2FMoveSuperNerdCommands, mtMoonB2FResetScripts, mtMoonB2FSuperNerdText, mtMoonB2FSuperNerdWon,
  mtMoonB2FTakesOtherFossilCommands,
} from '../story/mt_moon_b2f';

/** MtMoonB2FFossilAreaCoords: dbmapcoord 11–14, 5–8, in pret's order. */
const FOSSIL_AREA_COORDS: readonly (readonly [number, number])[] = [
  [11, 5], [12, 5], [13, 5], [14, 5],
  [11, 6], [12, 6], [13, 6], [14, 6],
  [11, 7], [12, 7], [13, 7], [14, 7],
  [11, 8], [12, 8], [13, 8], [14, 8],
];

/**
 * MtMoonB2F_Script. The current index's handler runs first, then the outer tail runs for every index. The action is
 * returned last. `text` is the context the Super Nerd's text reads; `battleLost` is the blackout pass (AllPokemonFainted).
 */
export function mtMoonB2FScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  text: TextHandlerContext,
  battleLost = false,
): OverworldAction | null {
  const action = dispatch(player, npcs, ow, text, battleLost);
  applyFossilAreaNoBattles(player);
  return action;
}

function dispatch(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  text: TextHandlerContext,
  battleLost: boolean,
): OverworldAction | null {
  const state = getMapScript(MT_MOON_B2F);
  switch (state) {
    case TRAINER_SCRIPT.DEFAULT:
      return defaultScript(player, npcs, ow, text, battleLost);
    case TRAINER_SCRIPT.START_BATTLE:
    case TRAINER_SCRIPT.END_BATTLE:
      return trainerMapScript(MT_MOON_B2F, player, npcs, ow);
    case DEFEATED_SUPER_NERD_SCRIPT:
      return defeatedSuperNerdScript(player, battleLost);
    case MOVE_SUPER_NERD_SCRIPT:
      return moveSuperNerdScript(player, npcs, ow, battleLost);
    case TAKES_OTHER_FOSSIL_SCRIPT:
      return takesOtherFossilScript(npcs, battleLost);
    // Scripts 6–12: the Jessie and James walks and text, through the battle's start (§40.2–40.3)
    case 6: case 7: case 8: case 9: case 10: case 11: case 12:
      return jessieJamesPhase(state, npcs, battleLost);
    case 13:
      return jessieJamesAfterBattle(battleLost);
    case 14:
      return script(jessieJamesFadeOut());
    case 15:
      return script(jessieJamesFinish());
    default:
      return null;
  }
}

/**
 * Scripts 6–12 from the state they are in (one pass, as the cartridge falls through them; story/mt_moon_b2f.ts).
 * A walk's wait (scripts 7 and 10) returns while scripted NPC movement runs. The blackout pass is held back: the
 * event's battle is the only one that can end in a blackout here, and that is script 13's (§40.3).
 */
function jessieJamesPhase(state: number, npcs: readonly Npc[], battleLost: boolean): OverworldAction | null {
  if (battleLost) return null;
  if ((state === 7 || state === 10) && npcs.some(n => n.movement.scripted)) return null;
  return script(jessieJamesFrom(state));
}

/**
 * MtMoonB2FScript13: a lost battle takes MtMoonB2FResetScripts (no commands), and a win runs the resting and text 14.
 * The blackout pass sets the lost branch, as LOST_BATTLE does on the cartridge.
 */
function jessieJamesAfterBattle(battleLost: boolean): OverworldAction | null {
  if (battleLost) {
    mtMoonB2FResetScripts();
    return null;
  }
  return script(jessieJamesWon());
}

/** MtMoonB2FMoveSuperNerdScript's tiles, in pret's order. The Pikachu lists are checked first, on the player's tile. */
const PIKACHU_BELOW_DOME: readonly (readonly [number, number])[] = [[12, 7]];
const PLAYER_NEAR_DOME: readonly (readonly [number, number])[] = [[12, 7], [11, 6], [12, 5]];
const PIKACHU_BELOW_HELIX: readonly (readonly [number, number])[] = [[13, 7]];
const PLAYER_NEAR_HELIX: readonly (readonly [number, number])[] = [[13, 7], [14, 6], [14, 5]];

/**
 * MtMoonB2FMoveSuperNerdScript (script 4). Its path and Pikachu program come from the player's tile alone, not from which
 * fossil was taken, as in the source. No match: `jp CheckFightingMapTrainers` and the script stays at 4 (the trainer check
 * runs outside the DefaultScript fossil gate). SetSpriteMovementBytesToFF runs first on every pass in script 4.
 * The blackout pass holds this back: main.ts's blackout host takes only a trainer action (as 05b's text 1 does, §30.5).
 */
function moveSuperNerdScript(player: Player, npcs: readonly Npc[], ow: TrainerSightState, battleLost: boolean): OverworldAction | null {
  if (battleLost) return null;
  npcs.find(n => n.data.id === 'super_nerd')?.setMovementBytesToFF();
  const at = (tiles: readonly (readonly [number, number])[]) => tiles.some(([x, y]) => player.mapStepX === x && player.mapStepY === y);
  if (at(PIKACHU_BELOW_DOME)) return script(mtMoonB2FMoveSuperNerdCommands(['right', 'up'], 'mtMoonDomeFossil'));
  if (at(PLAYER_NEAR_DOME)) return script(mtMoonB2FMoveSuperNerdCommands(['right', 'up'], null));
  if (at(PIKACHU_BELOW_HELIX)) return script(mtMoonB2FMoveSuperNerdCommands(['up'], 'mtMoonHelixFossil'));
  if (at(PLAYER_NEAR_HELIX)) return script(mtMoonB2FMoveSuperNerdCommands(['up'], null));
  return trainerMapScript(MT_MOON_B2F, player, npcs, ow);
}

/**
 * MtMoonB2FSuperNerdTakesOtherFossilScript (script 5). While scripted NPC movement runs it returns, which is
 * BIT_SCRIPTED_NPC_MOVEMENT (walk_pace's `scripted`). The blackout pass is held back, as for script 4.
 */
function takesOtherFossilScript(npcs: readonly Npc[], battleLost: boolean): OverworldAction | null {
  if (battleLost || npcs.some(n => n.movement.scripted)) return null;
  return script(mtMoonB2FTakesOtherFossilCommands());
}

function script(commands: ScriptCommand[]): OverworldAction {
  return { type: 'script', commands };
}

/**
 * MtMoonB2FDefaultScript. The Super Nerd's (13,8) trigger and CheckGotAFossil's trainer check are one branch: the
 * trigger returns before the trainer check, the same as MtMoonB2FCheckDefeatedSuperNerd's `ret`. The Jessie and James
 * hook is not an early return, so 06b can act in this same pass after the trainer check, as the cartridge does.
 */
function defaultScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  text: TextHandlerContext,
  battleLost: boolean,
): OverworldAction | null {
  let action: OverworldAction | null = null;
  // CheckEitherEventSet GOT_DOME_FOSSIL, GOT_HELIX_FOSSIL → call z, MtMoonB2FCheckDefeatedSuperNerd
  if (!hasFlag('GOT_DOME_FOSSIL') && !hasFlag('GOT_HELIX_FOSSIL')) {
    if (!hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD') && player.mapStepX === 13 && player.mapStepY === 8) {
      // DisplayTextID for text 1, the same handler a talk runs. The port has no stored hJoyHeld to clear (the text box
      // reads live keys). The blackout pass holds the trigger back: main.ts's blackout host takes only a trainer
      // action, so the text cannot run there. Reported as a conflict in notes/151-b1-plan.md §30.
      if (!battleLost) action = { type: 'script', commands: applyMapAutoTextBox(mtMoonB2FSuperNerdText(text), MT_MOON_B2F) };
    } else {
      // MtMoonB2FCheckGotAFossil → CheckFightingMapTrainers, while neither fossil event is set
      action = trainerMapScript(MT_MOON_B2F, player, npcs, ow);
    }
  }
  // CheckEvent EVENT_BEAT_MT_MOON_3_JESSIE_JAMES → call z, EncounterJessieJamesScript, which acts only on (3,5). It
  // runs in this same pass, after the trainer check, and outside the fossil gate (§24.2). A trainer's action would
  // come first on the cartridge too, but no B2F trainer's sight reaches (3,5), so only one of them is ever returned.
  // The blackout pass holds the trigger back (as text 1 does), since the blackout host takes only a trainer action.
  if (action === null && !battleLost && !hasFlag(BEAT_JESSIE_JAMES) && player.mapStepX === 3 && player.mapStepY === 5) {
    action = { type: 'script', commands: jessieJamesTrigger() };
  }
  return action;
}

/**
 * MtMoonB2FDefeatedSuperNerdScript (script 3). A lost battle takes MtMoonB2FResetScripts, which runs no commands, so
 * the blackout pass gets null. A win runs the win branch, whose tail runs in the same pass (mtMoonB2FSuperNerdWon).
 */
function defeatedSuperNerdScript(player: Player, battleLost: boolean): OverworldAction | null {
  if (battleLost) {
    mtMoonB2FResetScripts();
    return null;
  }
  return { type: 'script', commands: mtMoonB2FSuperNerdWon(() => applyFossilAreaNoBattles(player)) };
}

/**
 * The outer tail of MtMoonB2F_Script: once the Super Nerd is beaten, BIT_NO_BATTLES is set on the sixteen fossil-area
 * tiles and reset everywhere else. Before he is beaten the tail does nothing and leaves the flag alone.
 */
export function applyFossilAreaNoBattles(player: Player): void {
  if (!hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD')) return;
  setNoBattles(FOSSIL_AREA_COORDS.some(([x, y]) => player.mapStepX === x && player.mapStepY === y));
}
