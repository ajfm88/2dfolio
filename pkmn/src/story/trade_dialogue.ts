// DoInGameTradeDialogue, engine/events/in_game_trades.asm.
import type { BattlePokemon } from '../battle';
import { inGameTrade, inGameTradeOffer } from '../in_game_trades';
import type { PendingTradeAnimation, ScriptCommand } from '../script/types';
import { displayTextID } from './text_handlers';

export function tradeDialogue(index: number, party: BattlePokemon[]): ScriptCommand[] {
  const offer = inGameTradeOffer(index);
  const bindings = { inGameTradeGiveMonName: offer.giveMonName, inGameTradeReceiveMonName: offer.receiveMonName };
  const print = (name: string): ScriptCommand => ({ type: 'printText', program: `${name}${offer.row.dialogueSet + 1}Text`, bindings });
  if (offer.text === 'AfterTrade') return displayTextID([{ type: 'saveTradeScreen' }, print('AfterTrade')]);
  return displayTextID([{ type: 'saveTradeScreen' }, print('WannaTrade'), { type: 'yesNoChoice', no: [print('NoTrade')], yes: [
    { type: 'fieldPartyChoice', party, then: slot => {
      const iterator = inGameTrade(index, party, slot === null ? 'cancel' : slot);
      const first = iterator.next();
      if (first.done) return [print(first.value)];
      if (first.value.kind !== 'ConnectCable' || slot === null) throw new Error('Unexpected trade step');
      let pending: PendingTradeAnimation | undefined;
      return [{ type: 'printText', program: 'ConnectCableText', bindings }, { type: 'tradeHandoff', species: [offer.row.giveSpecies, offer.row.receiveSpecies], pending: () => {
        if (pending) return pending;
        const next = iterator.next();
        if (next.done || next.value.kind !== 'TradeAnimation') throw new Error('Expected trade animation');
        return pending = { iterator, animation: next.value, selectedSlot: slot };
      } }, { type: 'printText', program: 'TradedForText', bindings }, print('Thanks')];
    } },
  ] }]);
}
