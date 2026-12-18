// scripts/CeladonCity.asm and scripts/CeladonDiner_2.asm (D3 checkpoint-02).
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';

const POLIWRATH_INTERNAL_ID = 0x6f; // constants/pokemon_constants.asm: POLIWRATH, not its Pokédex number
const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

/** CeladonCityGramps3Text: retry on a full bag; set EVENT_GOT_TM41 only after the received text. */
export function celadonTm41Text(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_TM41'))
    return displayTextID([print('CeladonCityGramps3Text.TM41ExplanationText', { stringBuffer: getItemName('TM41') })], { textId: 5 });

  return displayTextID([
    print('CeladonCityGramps3Text.Text'),
    { type: 'giveItem', itemId: 'TM41',
      successCommands: [print('CeladonCityGramps3Text.ReceivedTM41Text', { stringBuffer: getItemName('TM41') }),
        { type: 'setFlag', flag: 'GOT_TM41' }],
      failCommands: [print('CeladonCityGramps3Text.TM41NoRoomText')],
    },
  ], { textId: 5 });
}

/** CeladonDinerPrintGymGuideText: set EVENT_GOT_COIN_CASE before its received-text sound. */
export function celadonCoinCaseText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_COIN_CASE'))
    return displayTextID([print('CeladonDinerPrintGymGuideText.WinItBackText')], { textId: 5 });

  return displayTextID([
    print('CeladonDinerPrintGymGuideText.ImFlatOutBustedText'),
    { type: 'giveItem', itemId: 'COIN_CASE',
      successCommands: [
        { type: 'setFlag', flag: 'GOT_COIN_CASE' },
        print('CeladonDinerPrintGymGuideText.ReceivedCoinCaseText', { stringBuffer: getItemName('COIN_CASE') }),
      ],
      failCommands: [print('CeladonDinerPrintGymGuideText.CoinCaseNoRoomText')],
    },
  ], { textId: 5 });
}

/** CeladonCityPoliwrathText is text_far, then text_asm: the cry follows in the box DisplayTextID drew. */
export function celadonPoliwrathText(): ScriptCommand[] {
  return displayTextID([
    { type: 'printText', program: 'CeladonCityPoliwrathText', box: 'keep' },
    { type: 'playCry', species: POLIWRATH_INTERNAL_ID },
  ], { textId: 7 });
}

registerTextHandler('CeladonCity', 5, celadonTm41Text);
registerTextHandler('CeladonCity', 7, celadonPoliwrathText);
registerTextHandler('CeladonDiner', 5, celadonCoinCaseText);
