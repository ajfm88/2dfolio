// The trainer map script (home/trainers.asm): a map with trainer headers runs
// CheckFightingMapTrainers → DisplayEnemyTrainerTextAndStartBattle → EndTrainerBattle as
// w<Map>CurScript 0 → 1 → 2, from RunMapScript on every standing pass (before the joypad).
// notes/20-a1c-plan.md §1, §3.3.

import type { Direction } from '../core';
import type { Npc } from './npc';
import type { Player } from './player';
import { getMapScript, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { engagingTrainer, walkUpSteps } from './trainer_sight';
import type { SightTrainer } from './trainer_sight';
import { setSpriteIndex } from './sprite_index';

/** The maps whose default script is CheckFightingMapTrainers (trainer_tripwires.test.ts
 *  keeps this in step with pret's scripts/*.asm). */
export const TRAINER_MAPS: ReadonlySet<string> = new Set([
  'ViridianForest', 'PewterGym', 'CeruleanGym', 'VermilionGym', 'CeladonGym', 'Route3', 'Route4', 'Route6', 'Route8', 'Route11', 'Route12', 'Route13', 'Route14', 'Route15', 'Route16', 'Route17', 'Route18', 'Route21', 'Route25', 'Route24', 'Route9', 'Route10', 'Route19', 'Route20',
  'FuchsiaGym',
  'MtMoon1F', 'MtMoonB2F', 'RockTunnel1F', 'RockTunnelB1F', 'PokemonTower3F', 'PokemonTower4F',
  'PokemonTower5F', 'PokemonTower6F', 'RocketHideoutB1F', 'RocketHideoutB2F', 'RocketHideoutB3F', 'RocketHideoutB4F',
  'SilphCo2F', 'SilphCo3F', 'SilphCo4F', 'SilphCo5F',
  'SilphCo6F', 'SilphCo7F', 'SilphCo8F', 'SilphCo9F', 'SilphCo10F', 'SilphCo11F', 'FightingDojo',
  'SSAnne1FRooms', 'SSAnne2FRooms', 'SSAnneB1FRooms', 'SSAnneBow',
  'ViridianGym',
  'SaffronGym',
  // H2 checkpoint-03a: the Mansion's six trainers. 3F's holes (03b) are not in yet; its default script is this trio alone.
  'PokemonMansion1F', 'PokemonMansion2F', 'PokemonMansion3F', 'PokemonMansionB1F',
  // I1 checkpoint-04a: Victory Road's trainers (3F's holes are 04b; the switches are in victory_road.ts).
  'VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F',
  // I2 checkpoint-01: their map script runs entrance logic before CheckFightingMapTrainers.
  'LoreleisRoom', 'BrunosRoom', 'AgathasRoom',
  // I2 checkpoint-02: Lance's room alone. ChampionsRoom has no trainer header (its script runs the rival battle itself).
  'LancesRoom',
]);

/** w<Map>CurScript for the generic trio (gyms add their own phases after these, V3). */
export const TRAINER_SCRIPT = { DEFAULT: 0, START_BATTLE: 1, END_BATTLE: 2, BROCK_POST_BATTLE: 3, ERIKA_POST_BATTLE: 4,
  KOGA_POST_BATTLE: 5, SABRINA_POST_BATTLE: 3, GIOVANNI_POST_BATTLE: 3 } as const;

/** BIT_SEEN_BY_TRAINER and wSpriteIndex, kept across passes (OverworldState). */
export interface TrainerSightState {
  seenByTrainer: boolean;
  engagedNpc: Npc | null;
  curMapLoaded1?: boolean;
  curMapLoaded2?: boolean;
}

export type TrainerScriptAction =
  /** TrainerEngage found one: the music, EmotionBubble, then the walk-up (main.ts). */
  | { type: 'trainerEngage'; npc: Npc; steps: number; facing: Direction }
  /** The walk-up is over: DisplayTextID, then StartTrainerBattle. */
  | { type: 'trainerText'; npc: Npc };

/** An unbeaten standard map trainer (a header, not a script-run trainer like the rival). */
function isHeaderTrainer(npc: Npc): boolean {
  return npc.data.trainerClass !== undefined && npc.data.trainerParty !== undefined
    && npc.data.sightRange !== undefined;
}

/** What TrainerEngage reads of this trainer's sprite, or null when the header is skipped. */
export function sightOf(npc: Npc, player: Player, slot: number): SightTrainer | null {
  if (!isHeaderTrainer(npc) || npc.data.defeated) return null;
  const s = npc.collisionSprite(player.x, player.y, slot);
  return {
    x: s.x,
    y: s.y,
    facing: npc.direction,
    onScreen: s.available,
    engageDistance: ((npc.data.sightRange ?? 0) << 4) & 0xff,
  };
}

/**
 * One RunMapScript for a TRAINER_MAPS map (the player is standing).
 *   0 CheckFightingMapTrainers: the first engaging trainer in header (slot) order → 1.
 *   1 DisplayEnemyTrainerTextAndStartBattle: waits for the walk-up, then the text; the
 *     battle start makes it 2 (StartTrainerBattle).
 *   2 EndTrainerBattle (the first pass after the battle): clears the seen state → 0. No
 *     sight check runs on that pass.
 */
export function trainerMapScript(
  mapName: string,
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
): TrainerScriptAction | null {
  switch (getMapScript(mapName)) {
    case TRAINER_SCRIPT.START_BATTLE: {
      const npc = ow.engagedNpc;
      if (!npc) {
        // Nothing engaged (a stale save): back to the default script.
        endTrainerBattle(mapName, ow);
        return null;
      }
      // BIT_SCRIPTED_NPC_MOVEMENT: the walk-up hasn't read its terminator yet
      if (npc.movement.scripted) return null;
      setSpriteIndex(npc.data.textId ?? npcs.indexOf(npc) + 1); // DisplayEnemyTrainerTextAndStartBattle
      setJoyIgnore('none');
      setMapScript(mapName, TRAINER_SCRIPT.END_BATTLE); // StartTrainerBattle, after the text
      return { type: 'trainerText', npc };
    }
    case TRAINER_SCRIPT.END_BATTLE:
      endTrainerBattle(mapName, ow);
      return null;
    default: {
      const slots = npcs.map((npc, i) => ({ npc, slot: i + 1 }));
      const hit = engagingTrainer(slots, t => sightOf(t.npc, player, t.slot), mapName === 'PowerPlant');
      if (!hit) return null;
      const sight = sightOf(hit.npc, player, hit.slot)!;
      ow.seenByTrainer = true;
      ow.engagedNpc = hit.npc;
      setMapScript(mapName, TRAINER_SCRIPT.START_BATTLE);
      return { type: 'trainerEngage', npc: hit.npc, steps: walkUpSteps(sight), facing: sight.facing };
    }
  }
}

/**
 * TalkToTrainer on an unbeaten trainer (BIT_USE_CUR_MAP_SCRIPT, then StartTrainerBattle):
 * the script is 2 when the battle ends, so its first pass back is EndTrainerBattle.
 */
export function trainerTalkedTo(mapName: string): void {
  if (TRAINER_MAPS.has(mapName)) setMapScript(mapName, TRAINER_SCRIPT.END_BATTLE);
}

/** EndTrainerBattle → ResetButtonPressedAndMapScript (also AllPokemonFainted's RunMapScript
 *  before a blackout): BIT_SEEN_BY_TRAINER, wJoyIgnore and the script cleared. */
export function endTrainerBattle(mapName: string, ow: TrainerSightState): void {
  ow.seenByTrainer = false;
  ow.engagedNpc = null;
  setJoyIgnore('none');
  if (TRAINER_MAPS.has(mapName)) {
    setMapScript(mapName, TRAINER_SCRIPT.DEFAULT);
    // EndTrainerBattle (home/trainers.asm) rearms both EnterMap callbacks. Route25's
    // callback already consumes the bit on this pass; VermilionGym needs its second pass.
    if ('curMapLoaded1' in ow) ow.curMapLoaded1 = true;
    if ('curMapLoaded2' in ow) ow.curMapLoaded2 = true;
  }
}

/**
 * The end of CheckFightingMapTrainers after EmotionBubble: wJoyIgnore = PAD_CTRL_PAD, then
 * TrainerWalkUpToPlayer → MoveSprite_ (wJoyIgnore = $ff) unless the trainer is adjacent.
 * The walk keeps the trainer's movement status (MoveSprite_ doesn't touch it). MoveSprite_ also zeroes
 * the player's pending simulated press, which is what strands a hopping player at the ledge's midpoint.
 */
export function startTrainerWalkUp(npc: Npc, steps: number, facing: Direction, player?: Player): void {
  setJoyIgnore('dpad');
  if (steps === 0) return;
  npc.startScriptedMove(Array<Direction>(steps).fill(facing), undefined, true);
  // MoveSprite_: wSimulatedJoypadStatesEnd = 0 (the player's next simulated press, if any), wJoyIgnore = $ff
  player?.zeroPendingSimulatedPress();
  setJoyIgnore('all');
}


