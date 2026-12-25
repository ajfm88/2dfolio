// Route15Gate2F.asm: Oak's EXP.ALL aide and the right binoculars.
import { oaksAideGift } from './machine_gifts';
import { registerTextHandler, type TextHandlerContext } from './text_handlers';
import { registerGateUpstairsBinoculars } from './gate_upstairs';

const ROUTE_15_GATE_2F = 'Route15Gate2F';

export function route15Gate2FOaksAideText(ctx: TextHandlerContext) {
  return oaksAideGift(ctx, {
    requirement: 50,
    itemId: 'EXP_ALL',
    eventFlag: 'EVENT_GOT_EXP_ALL',
    afterText: 'Route15Gate2FOaksAideText.ExpAllText',
  });
}

registerTextHandler(ROUTE_15_GATE_2F, 1, route15Gate2FOaksAideText);
registerGateUpstairsBinoculars(ROUTE_15_GATE_2F, [
  { textId: 2, program: 'Route15Gate2FBinocularsText.Text' },
]);
