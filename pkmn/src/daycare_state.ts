import type { BoxedPokemon } from './pokemon_storage';

export interface DaycareState {
  inUse: boolean;
  name: string;
  ot: string;
  mon: BoxedPokemon | null;
}

const empty = (): DaycareState => ({ inUse: false, name: '', ot: '', mon: null });
let state = empty();

export function getDaycareState(): DaycareState { return state; }

export function restoreDaycareState(saved: DaycareState): void {
  state = { inUse: saved.inUse, name: saved.name, ot: saved.ot, mon: saved.mon };
}

export function clearDaycareState(): void { state = empty(); }

/** IncrementDayCareMonExp (engine/overworld/daycare_exp.asm), including its high-byte $50 clamp. */
export function incrementDaycareMonExp(daycare: DaycareState = state): void {
  if (!daycare.inUse || !daycare.mon) return;
  const next = (daycare.mon.exp + 1) & 0xffffff;
  const high = next >>> 16;
  const lowBytesCarried = (next & 0xffff) === 0;
  daycare.mon.exp = lowBytesCarried && high >= 0x50 ? 0x500000 | (next & 0xffff) : next;
}
