// Shared storage data. The serialization contract is unchanged from BillsPcMenu.
import type { BattlePokemon } from './battle';
import type { StatExperience } from './battle/types';
import { getSpecies } from './battle/data';
import { encodeText } from './battle/battle_state';
import { originalTrainerBytes } from './battle/battle_party_codec';
import { getPlayerId, getPlayerName } from './core/player_state';

export const NUM_BOXES = 12;
export const MONS_PER_BOX = 20;

export interface BoxedPokemon {
  speciesName: string;
  nickname: string;
  level: number;
  currentHp: number;
  maxHp: number;
  moves: { id: string; pp: number; maxPp: number }[];
  status: 'PSN' | 'BRN' | 'FRZ' | 'PAR' | 'SLP' | null;
  sleepTurns: number;
  atkDV: number;
  defDV: number;
  spdDV: number;
  spcDV: number;
  exp: number;
  statExp?: StatExperience;
  otName?: string;
  otNameBytes?: Uint8Array;
  catchRate?: number;
  otId?: number;
}

export function pokemonToBoxed(mon: BattlePokemon): BoxedPokemon {
  return {
    speciesName: mon.species.name,
    nickname: mon.nickname,
    level: mon.level,
    currentHp: mon.currentHp,
    maxHp: mon.maxHp,
    moves: mon.moves.map(m => ({ id: m.id, pp: m.pp, maxPp: m.maxPp })),
    status: mon.status,
    sleepTurns: mon.sleepTurns,
    atkDV: mon.atkDV,
    defDV: mon.defDV,
    spdDV: mon.spdDV,
    spcDV: mon.spcDV,
    exp: mon.exp,
    statExp: [...mon.statExp],
    otName: mon.otName,
    ...(mon.otNameBytes && { otNameBytes: mon.otNameBytes.slice() }),
    ...(mon.catchRate !== undefined && { catchRate: mon.catchRate }),
    otId: mon.otId,
  };
}

/** The cartridge compares player ID and five OT name bytes. */
export function isFieldStatusStarter(mon: Pick<BattlePokemon, 'species' | 'otId' | 'otName' | 'otNameBytes'>): boolean {
  if (mon.species.id !== 25 || mon.otId !== getPlayerId()) return false;
  const player = encodeText(getPlayerName().padEnd(5, '@').slice(0, 5));
  const ot = originalTrainerBytes(mon);
  return player.every((byte, i) => byte === ot[i]);
}

export function isStarterPikachuBoxed(mon: BoxedPokemon): boolean {
  const species = getSpecies(mon.speciesName);
  return species !== null && isFieldStatusStarter({ species, otName: mon.otName ?? '', otNameBytes: mon.otNameBytes, otId: mon.otId ?? 0 });
}
