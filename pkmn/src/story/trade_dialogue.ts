// DoInGameTradeDialogue. Deliberately not registered until the animation host exists.
import type { BattlePokemon } from '../battle';
import { inGameTrade, inGameTradeOffer } from '../in_game_trades';
import type { PendingTradeAnimation, ScriptCommand } from '../script/types';
import { displayTextID } from './text_handlers';

export function tradeDialogue(index: number, party: BattlePokemon[]): ScriptCommand[] {
  const offer = inGameTradeOffer(index);
  const bindings = { inGameTradeGiveMonName: offer.giveMonName, inGameTradeReceiveMonName: offer.receiveMonName };
  const print = (name: string): ScriptCommand => ({ type: 'printText', program: `${name}${offer.row.dialogueSet + 1}Text`, bindings });
  if (offer.text === 'AfterTrade') return displayTextID([print('AfterTrade')]);
  return displayTextID([print('WannaTrade'), { type: 'yesNoChoice', no: [print('NoTrade')], yes: [
    { type: 'fieldPartyChoice', party, then: slot => {
      const iterator = inGameTrade(index, party, slot === null ? 'cancel' : slot);
      const first = iterator.next();
      if (first.done) return [print(first.value)];
      if (first.value.kind !== 'ConnectCable' || slot === null) throw new Error('Unexpected trade step');
      let pending: PendingTradeAnimation | undefined;
      const resume = (): ScriptCommand[] => {
        const next = iterator.next();
        if (!next.done) {
          if (next.value.kind !== 'TradeEvolution') throw new Error('Expected trade evolution');
          return [{ type: 'tradeEvolution', candidate: next.value.candidate }, { type: 'tradeResume', resume }];
        }
        if (next.value !== 'Thanks') throw new Error('Unexpected trade result');
        return [{ type: 'printText', program: 'TradedForText', bindings }, print('Thanks')];
      };
      return [{ type: 'printText', program: 'ConnectCableText', bindings }, { type: 'tradeHandoff', pending: () => {
        if (pending) return pending;
        const next = iterator.next();
        if (next.done || next.value.kind !== 'TradeAnimation') throw new Error('Expected trade animation');
        return pending = { iterator, animation: next.value, selectedSlot: slot };
      } }, { type: 'tradeResume', resume }];
    } },
  ] }]);
}
