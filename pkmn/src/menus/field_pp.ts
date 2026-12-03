// Field ItemUsePPRestore: borrow the battle party bytes and the cartridge PP routine.
import { BattleState } from '../battle/battle_state';
import { encodePartyMon, decodePartyMon } from '../battle/battle_party_codec';
import { worldPartyRecord } from '../battle/battle_bridge';
import { restorePartyMovePP, selectedPartyMoveOffset } from '../battle/battle_item_pp';
import { I } from '../battle/battle_item_state';
import type { BattlePokemon } from '../battle/types';

const ITEM_BYTE: Record<string, number> = { ETHER: 0x50, MAX_ETHER: 0x51, ELIXER: 0x52, MAX_ELIXER: 0x53 };

/** item_effects.asm .useEther/.useElixir. A false result keeps the bag item. */
export function applyFieldPP(itemId: string, mon: BattlePokemon, moveSlot = 0): boolean {
  const item = ITEM_BYTE[itemId];
  if (item === undefined) throw new Error(`not a PP restore item: ${itemId}`);
  const state = new BattleState();
  encodePartyMon(state, 0, worldPartyRecord(mon));
  state.wWhichPokemon = 0;
  state.mem[I.wPPRestoreItem] = item >= 0x52 ? item - 2 : item;
  let restored = false;
  if (item < 0x52) {
    state.wCurrentMenuItem = moveSlot;
    restored = restorePartyMovePP(state);
  } else {
    for (let slot = 0; slot < 4; slot++) {
      state.wCurrentMenuItem = slot;
      if (state.mem[selectedPartyMoveOffset(state)] !== 0 && restorePartyMovePP(state)) restored = true;
    }
  }
  if (restored) {
    const decoded = decodePartyMon(state, 0);
    // The stale wPlayerMonNumber copy to wBattleMonPP writes dead battle memory in the field.
    for (let slot = 0; slot < mon.moves.length; slot++) mon.moves[slot].pp = decoded.pp[slot] & 63;
  }
  return restored;
}
