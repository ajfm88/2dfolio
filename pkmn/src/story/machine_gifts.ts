// Route2Gate.asm/OaksAideScript and ViridianCity_2.asm: live-map machine gifts.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

export interface OaksAideGift {
  requirement: number;
  itemId: string;
  eventFlag: string;
  afterText: string;
}

/** Shared OaksAideScript branch for callers that give one item and remember its success. */
export function oaksAideGift(ctx: TextHandlerContext, gift: OaksAideGift): ScriptCommand[] {
  const explanation = print(gift.afterText);
  if (ctx.hasFlag(gift.eventFlag)) return displayTextID([explanation]);
  const bindings = {
    oaksAideRequirement: gift.requirement,
    oaksAideOwnedCount: ctx.ownedCount,
    oaksAideRewardItemName: getItemName(gift.itemId),
  };
  const aide = (program: string): ScriptCommand => print(program, bindings);
  return displayTextID([aide('OaksAideHiText'), { type: 'yesNoChoice',
    no: [aide('OaksAideComeBackText')],
    yes: ctx.ownedCount < gift.requirement ? [aide('OaksAideUhOhText')] : [
      aide('OaksAideHereYouGoText'),
      { type: 'giveItem', itemId: gift.itemId,
        successCommands: [aide('OaksAideGotItemText'), { type: 'setFlag', flag: gift.eventFlag }, explanation],
        failCommands: [aide('OaksAideNoRoomText')] },
    ] }]);
}

export function route2GateOaksAideText(ctx: TextHandlerContext): ScriptCommand[] {
  return oaksAideGift(ctx, {
    requirement: 10, itemId: 'HM05', eventFlag: 'GOT_HM05',
    afterText: 'Route2GateOaksAideText.FlashExplanationText',
  });
}

export function viridianCityFisherText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_TM42')) return displayTextID([print('ViridianCityPrintFisherText.TM42ExplanationText')]);
  return displayTextID([print('ViridianCityPrintFisherText.YouCanHaveThisText'),
    { type: 'giveItem', itemId: 'TM42',
      successCommands: [print('ViridianCityPrintFisherText.ReceivedTM42Text'), { type: 'setFlag', flag: 'GOT_TM42' }],
      failCommands: [print('ViridianCityPrintFisherText.TM42NoRoomText')] }]);
}

registerTextHandler('Route2Gate', 1, route2GateOaksAideText);
registerTextHandler('ViridianCity', 6, viridianCityFisherText);
