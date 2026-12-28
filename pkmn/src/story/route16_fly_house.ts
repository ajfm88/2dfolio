// scripts/Route16FlyHouse.asm: HM02 reward and Fearow's cry.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';

export const ROUTE16_FLY_HOUSE = 'Route16FlyHouse';
export const ROUTE16_FLY_HOUSE_GIRL_TEXT = 1;
export const ROUTE16_FLY_HOUSE_FEAROW_TEXT = 2;
export const FEAROW_INTERNAL_ID = 0x23;

const print = (program: string, bindings?: Record<string, string>): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

export function route16FlyHouseGirlText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_HM02'))
    return displayTextID([print('Route16FlyHouseBrunetteGirlHM02ExplanationText')], { textId: ROUTE16_FLY_HOUSE_GIRL_TEXT });
  return displayTextID([
    print('Route16FlyHouseBrunetteGirlText'),
    { type: 'giveItem', itemId: 'HM02', count: 1,
      successCommands: [
        { type: 'setFlag', flag: 'GOT_HM02' },
        print('Route16FlyHouseBrunetteGirlReceivedHM02Text', { stringBuffer: getItemName('HM02') }),
      ],
      failCommands: [print('Route16FlyHouseBrunetteGirlHM02NoRoomText')],
    },
  ], { textId: ROUTE16_FLY_HOUSE_GIRL_TEXT });
}

export function route16FlyHouseFearowText(): ScriptCommand[] {
  return displayTextID([
    print('Route16FlyHouseFearowText'),
    { type: 'playCry', species: FEAROW_INTERNAL_ID },
  ], { textId: ROUTE16_FLY_HOUSE_FEAROW_TEXT });
}

registerTextHandler(ROUTE16_FLY_HOUSE, ROUTE16_FLY_HOUSE_GIRL_TEXT, route16FlyHouseGirlText);
registerTextHandler(ROUTE16_FLY_HOUSE, ROUTE16_FLY_HOUSE_FEAROW_TEXT, route16FlyHouseFearowText);
