// Field ItemUsePPRestore: borrow the battle party bytes and the cartridge PP routine.
import { BattleState } from '../battle/battle_state';
import { encodePartyMon, decodePartyMon } from '../battle/battle_party_codec';
import { worldPartyRecord } from '../battle/battle_bridge';
import { restorePartyMovePP, selectedPartyMoveOffset } from '../battle/battle_item_pp';
import { addBonusPP } from '../battle/move_selection_menu';
import { getMove } from '../battle/data';
import { partyMaxPP } from '../battle/battle_party_codec';
import { I } from '../battle/battle_item_state';
import type { BattlePokemon } from '../battle/types';

const ITEM_BYTE: Record<string, number> = { PP_UP: 0x4f, ETHER: 0x50, MAX_ETHER: 0x51, ELIXER: 0x52, MAX_ELIXER: 0x53 };

/** item_effects.asm .useEther/.useElixir. A false result keeps the bag item. */
export function applyFieldPP(itemId: string, mon: BattlePokemon, moveSlot = 0): boolean {
  const item = ITEM_BYTE[itemId];
  if (item === undefined) throw new Error(`not a PP restore item: ${itemId}`);
  const state = new BattleState();
  encodePartyMon(state, 0, worldPartyRecord(mon));
  state.wWhichPokemon = 0;
  state.mem[I.wPPRestoreItem] = item >= 0x52 ? item - 2 : item;
  let restored = false;
  if (item === 0x4f) {
    const move = mon.moves[moveSlot];
    if (!move) return false;
    state.wCurrentMenuItem = moveSlot;
    const at = selectedPartyMoveOffset(state) + 21;
    const packed = state.mem[at]!;
    if ((packed & 0xc0) === 0xc0) return false;
    const basePP = getMove(move.id)?.pp;
    if (basePP === undefined) throw new Error(`missing PP data for ${move.id}`);
    state.mem[at] = (packed + (1 << 6)) & 0xff;
    state.wUsingPPUp = 1;
    state.mem[at] = addBonusPP(basePP, state.mem[at]!, state.wUsingPPUp);
    restored = true;
  } else if (item < 0x52) {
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
    for (let slot = 0; slot < mon.moves.length; slot++) {
      const move = mon.moves[slot]!;
      const basePP = getMove(move.id)?.pp;
      if (basePP === undefined) throw new Error(`missing PP data for ${move.id}`);
      move.pp = decoded.pp[slot]! & 63;
      move.maxPp = partyMaxPP(basePP, decoded.pp[slot]! >> 6);
    }
  }
  return restored;
}
