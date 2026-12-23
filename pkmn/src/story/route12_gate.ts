// scripts/Route12Gate2F.asm: TM39 gift and the shared upstairs binoculars helper.
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';
import { registerGateUpstairsBinoculars } from './gate_upstairs';

export const ROUTE12_GATE_2F = 'Route12Gate2F';

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** Route12Gate2FBrunetteGirlText: event flag follows a successful TM39 give only. */
export function route12Gate2FBrunetteGirlText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_TM39'))
    return displayTextID([print('Route12Gate2FBrunetteGirlText.TM39ExplanationText')], { autoBox: false, textId: 1 });

  return displayTextID([
    print('Route12Gate2FBrunetteGirlText.YouCanHaveThisText'),
    { type: 'giveItem', itemId: 'TM39', count: 1,
      successCommands: [print('Route12Gate2FBrunetteGirlText.ReceivedTM39Text'), { type: 'setFlag', flag: 'GOT_TM39' }],
      failCommands: [print('Route12Gate2FBrunetteGirlText.TM39NoRoomText')],
    },
  ], { autoBox: false, textId: 1 });
}

registerTextHandler(ROUTE12_GATE_2F, 1, route12Gate2FBrunetteGirlText);
registerGateUpstairsBinoculars(ROUTE12_GATE_2F, [
  { textId: 2, program: 'Route12Gate2FLeftBinocularsText.Text' },
  { textId: 3, program: 'Route12Gate2FRightBinocularsText.Text' },
]);
