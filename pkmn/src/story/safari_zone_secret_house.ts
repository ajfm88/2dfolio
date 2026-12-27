// Safari Zone Secret House fishing-guru gift from scripts/SafariZoneSecretHouse.asm.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

/** Guru gives HM03 once; the obtained flag is set only after the bag accepts it. */
export function safariZoneSecretHouseFishingGuruText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_HM03')) {
    return displayTextID([print('SafariZoneSecretHouseFishingGuruHM03ExplanationText')], { textId: 1 });
  }
  return displayTextID([
    print('SafariZoneSecretHouseFishingGuruYouHaveWonText'),
    {
      type: 'giveItem', itemId: 'HM03', count: 1,
      successCommands: [
        print('SafariZoneSecretHouseFishingGuruReceivedHM03Text', { stringBuffer: getItemName('HM03') }),
        { type: 'setFlag', flag: 'GOT_HM03' },
      ],
      failCommands: [print('SafariZoneSecretHouseFishingGuruHM03NoRoomText')],
    },
  ], { textId: 1 });
}

registerTextHandler('SafariZoneSecretHouse', 1, safariZoneSecretHouseFishingGuruText);
