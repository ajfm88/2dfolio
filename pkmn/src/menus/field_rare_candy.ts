// ItemUseMedicine .useRareCandy: one party mon, with the cartridge's byte-backed arithmetic.
import { A, POKEDEX_ORDER, BattleState } from '../battle/battle_state';
import { calcExperience } from '../battle/battle_calc_experience';
import { calcStats } from '../battle/battle_calc_stats';
import { GROWTH_RATE_NAMES } from '../rom/constants';
import { encodePartyMon, decodePartyMon } from '../battle/battle_party_codec';
import { worldPartyRecord } from '../battle/battle_bridge';
import { getSpecies } from '../battle/data';
import type { EvolutionCandidate } from '../battle/evolution';
import type { BattlePokemon } from '../battle/types';

const ITEM_BYTES: Readonly<Record<string, number>> = {
  MOON_STONE: 0x0a, FIRE_STONE: 0x20, THUNDER_STONE: 0x21,
  WATER_STONE: 0x22, LEAF_STONE: 0x2f,
};

/** LearnMoveFromLevelUp leaves wCurPartySpecies (alias wCurItem) holding the old species' internal ID. */
export function rareCandyEvolution(mon: BattlePokemon, partyIndex: number): EvolutionCandidate | null {
  const curItem = POKEDEX_ORDER.indexOf(mon.species.id) + 1;
  for (const entry of mon.species.evolutions) {
    if (entry.method === 'trade') continue;
    if (entry.method === 'level' && mon.level < Number(entry.param)) continue;
    if (entry.method === 'item' && ITEM_BYTES[String(entry.param)] !== curItem) continue;
    const targetSpecies = getSpecies(entry.to);
    if (!targetSpecies) throw new Error(`evolution species ${entry.to} missing`);
    return { pokemon: mon, partyIndex, targetSpecies };
  }
  return null;
}

/** Returns the same loaded-mon bytes that PrintStatsBox reads after CalcStats. */
export function applyFieldRareCandy(mon: BattlePokemon): BattleState | null {
  if (mon.level === 100) return null;
  const state = new BattleState();
  const base = A.wPartyMons;
  encodePartyMon(state, 0, worldPartyRecord(mon));
  const internal = POKEDEX_ORDER.indexOf(mon.species.id) + 1;
  if (internal <= 0) throw new Error(`internal species for ${mon.species.name} missing`);
  state.mem[A.wMonHIndex] = internal;
  state.mem.set([mon.species.hp, mon.species.attack, mon.species.defense,
    mon.species.speed, mon.species.special], A.wMonHBaseStats);
  const growthRate = GROWTH_RATE_NAMES.indexOf(mon.species.growthRate);
  if (growthRate < 0) throw new Error(`growth rate ${mon.species.growthRate} missing`);
  state.wMonHGrowthRate = growthRate;
  const oldMaxHp = mon.maxHp;
  state.mem[base + 33] = mon.level + 1;
  state.wCurEnemyLevel = mon.level + 1;
  const exp = calcExperience(state, mon.level + 1);
  state.mem[base + 14] = (exp >>> 16) & 0xff;
  state.writeBE(base + 15, exp);
  calcStats(state, 1, base + 16, base + 34);
  const result = decodePartyMon(state, 0);
  mon.level = result.level;
  mon.exp = result.exp;
  mon.maxHp = result.maxHp;
  mon.attack = result.attack;
  mon.defense = result.defense;
  mon.speed = result.speed;
  mon.special = result.special;
  mon.currentHp = (mon.currentHp + result.maxHp - oldMaxHp) & 0xffff;
  state.writeBE(base + 1, mon.currentHp);
  state.mem.set(state.mem.slice(base, base + 44), A.wLoadedMon);
  return state;
}
