// scripts/MtMoonPokecenter_2.asm MagikarpSalesman (text 4 of MtMoonPokecenter).
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

export const MAGIKARP = 0x85;
export const MAGIKARP_PRICE = 500;
const print = (label: string): ScriptCommand => ({ type: 'printText', program: `MagikarpSalesman.${label}` });

/**
 * CheckEvent EVENT_BOUGHT_MAGIKARP (carry set: NoRefundsText); else IGotADealText, the MONEY box and YesNoChoice:
 * NO is NoText, a YES below ¥500 is NoMoneyText, otherwise GivePokemon(MAGIKARP, 5). Only on its carry: SubBCDPredef
 * ¥500, the MONEY box again, SetEvent. A party add leaves wDoNotWaitForButtonPressAfterDisplayingText set, so the
 * DisplayTextID close does not wait for a button; the other branches do (AfterDisplayingTextID).
 */
export function magikarpSalesmanText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BOUGHT_MAGIKARP')) return displayTextID([print('NoRefundsText')]);
  const [open, close] = displayTextID([]);
  const buy: ScriptCommand = { type: 'givePokemon', species: MAGIKARP, level: 5, then: ({ carry, addedToParty }) => carry
    ? [{ type: 'subtractMoney', amount: MAGIKARP_PRICE }, { type: 'moneyBox' }, { type: 'setFlag', flag: 'BOUGHT_MAGIKARP' },
      { type: 'displayClose', outerWait: !addedToParty }]
    : [close] };
  return [open, print('IGotADealText'), { type: 'moneyBox' }, { type: 'yesNoChoice',
    yes: [{ type: 'ifEnoughMoney', amount: MAGIKARP_PRICE, yes: [buy], no: [print('NoMoneyText'), close] }],
    no: [print('NoText'), close] }];
}

registerTextHandler('MtMoonPokecenter', 4, magikarpSalesmanText);
