// scripts/Route12SuperRodHouse.asm (pret b452f2ab): the Fishing Guru's brother and BIT_GOT_SUPER_ROD.
import type { ScriptCommand } from '../script/types';
import { isStatusFlag1Set, setStatusFlag1 } from '../events';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';

export const ROUTE_12_SUPER_ROD_HOUSE = 'Route12SuperRodHouse';
export const ROUTE_12_SUPER_ROD_HOUSE_GURU_TEXT = 1;

/** BIT_GOT_SUPER_ROD (constants/ram_constants.asm:87), in wStatusFlags1. */
export const BIT_GOT_SUPER_ROD = 5;

const print = (program: string, bindings?: Record<string, string>): ScriptCommand =>
  bindings ? { type: 'printText', program, bindings } : { type: 'printText', program };

/** Route12SuperRodHouseFishingGuruText (text_asm), with the source's success/failure order. */
export function route12SuperRodHouseFishingGuruText(): ScriptCommand[] {
  if (isStatusFlag1Set(BIT_GOT_SUPER_ROD)) {
    return displayTextID([print('Route12SuperRodHouseFishingGuruText.TryFishingText')]);
  }

  return displayTextID([
    print('Route12SuperRodHouseFishingGuruText.DoYouLikeToFishText'),
    { type: 'yesNoChoice',
      no: [print('Route12SuperRodHouseFishingGuruText.ThatsDisappointingText')],
      yes: [{ type: 'giveItem', itemId: 'SUPER_ROD', count: 1,
        successCommands: [
          { type: 'callback', fn: () => setStatusFlag1(BIT_GOT_SUPER_ROD) },
          print('Route12SuperRodHouseFishingGuruText.ReceivedSuperRodText', { stringBuffer: getItemName('SUPER_ROD') }),
        ],
        failCommands: [print('Route12SuperRodHouseFishingGuruText.NoRoomText')],
      }],
    },
  ]);
}

registerTextHandler(ROUTE_12_SUPER_ROD_HOUSE, ROUTE_12_SUPER_ROD_HOUSE_GURU_TEXT, route12SuperRodHouseFishingGuruText);
