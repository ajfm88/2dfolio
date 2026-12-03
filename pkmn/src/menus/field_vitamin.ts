// ItemUseMedicine .useVitamin: field-owned use of the shared byte-backed CalcStats.
import { A, BattleState } from '../battle/battle_state';
import { calcStats } from '../battle/battle_calc_stats';
import { encodePartyMon, decodePartyMon } from '../battle/battle_party_codec';
import { worldPartyRecord } from '../battle/battle_bridge';
import type { BattlePokemon } from '../battle/types';
import { isFieldStatusStarter } from '../pokemon_storage';
import { modifyPikachuHappiness } from '../pikachu/pikachu_happiness';
import type { VitaminStatsData } from '../rom/extractors/vitamin_stats';

export const VITAMINS = ['HP_UP', 'PROTEIN', 'IRON', 'CARBOS', 'CALCIUM'] as const;
let statNames: readonly number[] | null = null;

export async function loadVitaminStats(): Promise<void> {
  const response = await fetch('vitamin_stats.json');
  if (!response.ok) throw new Error(`vitamin stats: HTTP ${response.status}`);
  const bytes = (await response.json() as VitaminStatsData).bytes;
  if (bytes.length !== 38 || bytes.slice(0, 36).filter(b => b === 0x50).length !== 5 || bytes[35] !== 0x50)
    throw new Error('vitamin stats: invalid table');
  statNames = bytes;
}

function nameAt(index: number): string {
  if (!statNames) throw new Error('vitamin stats not loaded');
  let start = 0;
  for (let i = 0; i < index; i++) {
    const end = statNames.indexOf(0x50, start);
    if (end < 0) throw new Error('vitamin stat name missing');
    start = end + 1;
  }
  const copied = statNames.slice(start, start + 10);
  const end = copied.indexOf(0x50);
  if (end < 0) throw new Error('vitamin stat name unterminated');
  return copied.slice(0, end).map(b => String.fromCharCode(b - 0x80 + 65)).join('');
}

export function applyFieldVitamin(itemId: string, mon: BattlePokemon): { used: boolean; statName: string | null } {
  const index = VITAMINS.indexOf(itemId as typeof VITAMINS[number]);
  if (index < 0) throw new Error(`not a vitamin: ${itemId}`);
  if (!statNames) throw new Error('vitamin stats not loaded');
  if (isFieldStatusStarter(mon)) modifyPikachuHappiness('USEDITEM');
  const state = new BattleState();
  const base = A.wPartyMons;
  encodePartyMon(state, 0, worldPartyRecord(mon));
  const species = mon.species;
  state.mem.set([species.hp, species.attack, species.defense, species.speed, species.special], A.wMonHBaseStats);
  state.wCurEnemyLevel = mon.level;
  const high = base + 17 + index * 2;
  if (state.mem[high] >= 100) return { used: false, statName: null };
  state.mem[high] += 10;
  calcStats(state, 1, base + 16, base + 34);
  const result = decodePartyMon(state, 0);
  mon.statExp = [...result.statExp];
  mon.maxHp = result.maxHp;
  mon.attack = result.attack;
  mon.defense = result.defense;
  mon.speed = result.speed;
  mon.special = result.special;
  return { used: true, statName: nameAt(index) };
}
