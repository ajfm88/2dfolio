// MtMoonB2FDefaultScript (scripts/MtMoonB2F.asm). Later story phases remain inert.
import { getMapScript, hasFlag } from '../events';
import type { Player } from './player';
import type { Npc } from './npc';
import { TRAINER_SCRIPT, trainerMapScript } from './map_trainers';
import type { TrainerScriptAction, TrainerSightState } from './map_trainers';

export function mtMoonB2FScript(player: Player, npcs: readonly Npc[], ow: TrainerSightState): TrainerScriptAction | null {
  const script = getMapScript('MtMoonB2F');
  if (script === TRAINER_SCRIPT.START_BATTLE || script === TRAINER_SCRIPT.END_BATTLE)
    return trainerMapScript('MtMoonB2F', player, npcs, ow);
  if (script !== TRAINER_SCRIPT.DEFAULT) return null; // Reserved story phases 3–15.

  const gotFossil = hasFlag('GOT_DOME_FOSSIL') || hasFlag('GOT_HELIX_FOSSIL');
  if (!gotFossil) {
    // CheckDefeatedSuperNerd returns before CheckFightingMapTrainers on this tile.
    // His text and battle are checkpoint-05's action.
    if (!hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD') && player.mapStepX === 13 && player.mapStepY === 8)
      return null;
    const trainer = trainerMapScript('MtMoonB2F', player, npcs, ow);
    if (trainer) return trainer;
  }

  // EncounterJessieJamesScript at (3,5): checkpoint-06b.
  if (!hasFlag('BEAT_MT_MOON_3_JESSIE_JAMES') && player.mapStepX === 3 && player.mapStepY === 5) {
    // Inert until the encounter movement and battle are ported.
  }
  // The outer MtMoonB2F_Script BIT_NO_BATTLES fossil-area tail: checkpoint-05.
  if (hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD')) {
    // Inert until the fossil area is active.
  }
  return null;
}
