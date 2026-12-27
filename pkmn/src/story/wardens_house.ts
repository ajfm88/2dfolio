// scripts/WardensHouse.asm and text/WardensHouse.asm (pret source).
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

/** WardensHouseWardenText keeps the ROM's teeth, thanks, and bag-full branch order. */
export function wardensHouseWardenText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_HM04')) {
    return displayTextID([print('WardensHouseWardenHM04ExplanationText')], { textId: 1 });
  }

  const commands: ScriptCommand[] = [];
  if (ctx.bag.getCount('GOLD_TEETH') > 0) {
    commands.push(
      print('WardensHouseWardenGaveTheGoldTeethText'),
      { type: 'removeItem', itemId: 'GOLD_TEETH' },
      { type: 'setFlag', flag: 'GAVE_GOLD_TEETH' },
    );
  } else if (!ctx.hasFlag('GAVE_GOLD_TEETH')) {
    return displayTextID([
      print('WardensHouseWardenGibberish1Text'),
      { type: 'yesNoChoice',
        yes: [print('WardensHouseWardenGibberish2Text')],
        no: [print('WardensHouseWardenGibberish3Text')],
      },
    ], { textId: 1 });
  }

  commands.push(
    print('WardensHouseWardenThanksText'),
    { type: 'giveItem', itemId: 'HM04', count: 1,
      successCommands: [
        print('WardensHouseWardenReceivedHM04Text', { stringBuffer: getItemName('HM04') }),
        { type: 'setFlag', flag: 'GOT_HM04' },
      ],
      failCommands: [print('WardensHouseWardenHM04NoRoomText')],
    },
  );
  return displayTextID(commands, { textId: 1 });
}

/** The two display cases share one text_asm entry and select by hTextID. */
export function wardensHouseDisplay(ctx: TextHandlerContext): ScriptCommand[] {
  const program = ctx.textId === 4
    ? 'WardensHouseDisplayPhotosAndFossilsText'
    : 'WardensHouseDisplayMerchandiseText';
  return displayTextID([print(program)], { textId: ctx.textId });
}

registerTextHandler('WardensHouse', 1, wardensHouseWardenText);
registerTextHandler('WardensHouse', 4, wardensHouseDisplay);
registerTextHandler('WardensHouse', 5, wardensHouseDisplay);
