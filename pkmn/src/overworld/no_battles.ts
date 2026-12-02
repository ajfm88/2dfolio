// wStatusFlags4 BIT_NO_BATTLES (constants/ram_constants.asm, bit 4). NewBattle returns before InitBattle while it is set
// (home/overworld.asm:331), so no wild encounter starts. It is an event flag, so the save carries it the way
// BIT_USED_POKECENTER is carried (story/pokecenter.ts). It is not the debug isNoEncounters() toggle (src/debug.ts).
import { hasFlag, setFlag, clearFlag } from '../events';

export const NO_BATTLES_FLAG = 'NO_BATTLES';

export function noBattles(): boolean {
  return hasFlag(NO_BATTLES_FLAG);
}

/** SET or RES on BIT_NO_BATTLES. Escape Rope clears it (item_effects.asm:1655); MtMoonB2F_Script's tail sets and clears it. */
export function setNoBattles(on: boolean): void {
  if (on) setFlag(NO_BATTLES_FLAG);
  else clearFlag(NO_BATTLES_FLAG);
}
