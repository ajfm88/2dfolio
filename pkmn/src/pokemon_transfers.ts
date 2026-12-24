// pret e89ead15 add_mon.asm:347–515 and status_screen.asm:64–77.
import { A, BattleState } from './battle/battle_state';
import { worldPartyRecord, boxedPokemonToRecord, encodeBoxMon, encodePartyMon, decodePartyMon, type BoxMonRecord } from './battle/battle_bridge';
import { partyRecordToPokemon } from './battle/battle_party_codec';
import { boxRecordToPokemon } from './battle/battle_live';
import { installTrainerSpecies } from './battle/battle_trainer_party';
import { getMonHeader, writeMonMoves } from './battle/battle_loaders';
import { getMoveRecord } from './battle/battle_move_data';
import { calcStats } from './battle/battle_calc_stats';
import { calcExperience, calcLevelFromExperience } from './battle/battle_calc_experience';
import { D } from './battle/battle_end_state';
import type { BattlePokemon } from './battle/types';
import type { BoxedPokemon } from './pokemon_storage';

/** PARTY_TO_BOX copies the prefix, then replaces BoxLevel with the party level. */
export function depositMon(mon: BattlePokemon): BoxedPokemon {
  const { level, maxHp: _hp, attack: _atk, defense: _def, speed: _spd, special: _spc, ...prefix } = worldPartyRecord(mon);
  return boxRecordToPokemon({ ...prefix, boxLevel: level });
}

function fromBox(r: BoxMonRecord, expLevel: boolean): BattlePokemon {
  const state = new BattleState(); installTrainerSpecies(state);
  encodeBoxMon(state,0,r);
  // LoadMonData's box prefix at wLoadedMon, including the exact three EXP bytes.
  state.mem.set(state.mem.slice(D.wBoxMons,D.wBoxMons+33),A.wLoadedMon);
  const level = expLevel ? calcLevelFromExperience(state) : r.boxLevel;
  getMonHeader(state,r.species); state.wCurEnemyLevel = level;
  // MON_HP_EXP-1=$10, MON_STATS=$22; CalcStats writes five BE words.
  calcStats(state,1,A.wLoadedMon+16,A.wLoadedMon+34);
  return partyRecordToPokemon({ ...r, level,
    maxHp:state.readBE(A.wLoadedMon+34),attack:state.readBE(A.wLoadedMon+36),
    defense:state.readBE(A.wLoadedMon+38),speed:state.readBE(A.wLoadedMon+40),special:state.readBE(A.wLoadedMon+42) });
}

/** BOX_TO_PARTY: EXP determines level; the prefix's HP/status/PP/EXP are untouched. */
export function withdrawMon(boxed: BoxedPokemon): BattlePokemon {
  return fromBox(boxedPokemonToRecord(boxed),true);
}

/** Daycare's CalcLevelFromExperience cap and level-100 CalcExperience rewrite (scripts/Daycare.asm). */
export function prepareDaycareMon(boxed: BoxedPokemon): number {
  const state = new BattleState(); installTrainerSpecies(state);
  encodeBoxMon(state, 0, boxedPokemonToRecord(boxed));
  state.mem.set(state.mem.slice(D.wBoxMons, D.wBoxMons + 33), A.wLoadedMon);
  const level = calcLevelFromExperience(state);
  if (level >= 100) boxed.exp = calcExperience(state, 100);
  return Math.min(level, 100);
}

/** WriteMonMoves with wLearningMovesFromDayCare, including moved PP and base PP for new moves. */
export function learnDaycareMoves(mon: BattlePokemon, startLevel: number): BattlePokemon {
  const state = new BattleState(); installTrainerSpecies(state);
  state.movePP = id => getMoveRecord(id)[5];
  encodePartyMon(state, 0, worldPartyRecord(mon));
  state.wCurPartySpecies = state.mem[A.wPartyMons];
  state.wCurEnemyLevel = mon.level;
  state.mem[D.wDayCareStartLevel] = startLevel & 0xff;
  state.mem[D.wLearningMovesFromDayCare] = 1;
  writeMonMoves(state, A.wPartyMons + 8);
  return partyRecordToPokemon(decodePartyMon(state, 0));
}

/** BOX_DATA's STATS page uses BoxLevel, leaving the actual box entry untouched. */
export function boxStatsMon(boxed: BoxedPokemon): BattlePokemon {
  return fromBox(boxedPokemonToRecord(boxed),false);
}
