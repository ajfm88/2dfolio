// scripts/Route18Gate1F.asm and scripts/Route18Gate2F.asm.
import type { ScriptCommand } from '../script/types';
import { registerGateUpstairsBinoculars } from './gate_upstairs';
import { registerTextHandler } from './text_handlers';
import { tradeDialogue } from './trade_dialogue';
import {
  cyclingRoadGate1FScript,
  cyclingRoadGateGuardText,
  type CyclingRoadGate1FConfig,
} from './route16_gate';

export const ROUTE18_GATE_1F = 'Route18Gate1F';
export const ROUTE18_GATE_1F_CONFIG: CyclingRoadGate1FConfig = {
  mapName: ROUTE18_GATE_1F,
  stopYs: [3, 4, 5, 6],
  excuseTextId: 2,
  excuseProgram: 'Route18Gate1FGuardExcuseMeText',
  noBicycleProgram: '_Route18Gate1FGuardYouNeedABicycleText',
  bicycleProgram: '_Route18Gate1FGuardCyclingRoadUphillText',
};

registerTextHandler(ROUTE18_GATE_1F, 1, ctx => cyclingRoadGateGuardText(ctx, ROUTE18_GATE_1F_CONFIG));

export function route18Gate1FScript(
  state: number,
  bag: Parameters<typeof cyclingRoadGate1FScript>[1],
  x: number,
  y: number,
  ctx: Parameters<typeof cyclingRoadGate1FScript>[4],
): ScriptCommand[] | null {
  return cyclingRoadGate1FScript(state, bag, x, y, ctx, ROUTE18_GATE_1F_CONFIG);
}

registerTextHandler('Route18Gate2F', 1, ctx => tradeDialogue(5, ctx.party));
registerGateUpstairsBinoculars('Route18Gate2F', [
  { textId: 2, program: 'Route18Gate2FLeftBinocularsText.Text' },
  { textId: 3, program: 'Route18Gate2FRightBinocularsText.Text' },
]);
