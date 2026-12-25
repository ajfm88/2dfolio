// scripts/Route11Gate2F.asm: GURIO, the ITEMFINDER aide and the two binoculars.
import { tradeDialogue } from './trade_dialogue';
import { registerTextHandler, type TextHandlerContext } from './text_handlers';
import { gateUpstairsScriptPrintIfFacingUp, registerGateUpstairsBinoculars } from './gate_upstairs';
import { oaksAideGift } from './machine_gifts';

const ROUTE_11_GATE_2F = 'Route11Gate2F';

export function route11Gate2FOaksAideText(ctx: TextHandlerContext) {
  return oaksAideGift(ctx, {
    requirement: 30,
    itemId: 'ITEMFINDER',
    eventFlag: 'EVENT_GOT_ITEMFINDER',
    afterText: 'Route11Gate2FOaksAideText.ItemfinderDescriptionText',
  });
}

export function route11Gate2FLeftBinocularsText(ctx: TextHandlerContext) {
  return gateUpstairsScriptPrintIfFacingUp(ctx, ctx.hasFlag('EVENT_BEAT_ROUTE12_SNORLAX')
    ? 'Route11Gate2FLeftBinocularsText.NoSnorlaxText'
    : 'Route11Gate2FLeftBinocularsText.SnorlaxText');
}

registerTextHandler('Route11Gate2F', 1, ctx => tradeDialogue(0, ctx.party));
registerTextHandler(ROUTE_11_GATE_2F, 2, route11Gate2FOaksAideText);
registerTextHandler(ROUTE_11_GATE_2F, 3, route11Gate2FLeftBinocularsText);
registerGateUpstairsBinoculars(ROUTE_11_GATE_2F, [
  { textId: 4, program: 'Route11Gate2FRightBinocularsText.Text' },
]);
