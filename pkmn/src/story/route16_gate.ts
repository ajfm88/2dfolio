// scripts/Route16Gate1F.asm: guard's four map-script states and text_asm; Route16Gate2F.asm: both floors' texts.
import type { Bag } from '../items';
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';
import { registerGateUpstairsBinoculars } from './gate_upstairs';
import { clearAlwaysOnBike } from '../overworld/bicycle';

export const ROUTE16_GATE_1F = 'Route16Gate1F';
export const ROUTE16_GATE_1F_SCRIPT = { DEFAULT: 0, PLAYER_MOVING_UP: 1, GUARD: 2, PLAYER_MOVING_RIGHT: 3 } as const;

export interface CyclingRoadGate1FConfig {
  mapName: string;
  stopYs: readonly number[];
  excuseTextId: number;
  excuseProgram: string;
  noBicycleProgram: string;
  bicycleProgram: string;
}

export const ROUTE16_GATE_1F_CONFIG: CyclingRoadGate1FConfig = {
  mapName: ROUTE16_GATE_1F,
  stopYs: [7, 8, 9, 10],
  excuseTextId: 3,
  excuseProgram: 'Route16Gate1FGuardWaitUpText',
  noBicycleProgram: '_Route16Gate1FGuardNoPedestriansAllowedText',
  bicycleProgram: '_Route16Gate1FGuardCyclingRoadExplanationText',
};

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

export function cyclingRoadGateGuardText(ctx: TextHandlerContext, config: CyclingRoadGate1FConfig): ScriptCommand[] {
  const program = ctx.bag.getCount('BICYCLE') > 0
    ? config.bicycleProgram
    : config.noBicycleProgram;
  return displayTextID([print(program)], { textId: 1 });
}

registerTextHandler(ROUTE16_GATE_1F, 1, ctx => cyclingRoadGateGuardText(ctx, ROUTE16_GATE_1F_CONFIG));

registerGateUpstairsBinoculars('Route16Gate2F', [
  { textId: 3, program: 'Route16Gate2FLeftBinocularsText.Text' },
  { textId: 4, program: 'Route16Gate2FRightBinocularsText.Text' },
]);

function guardPush(ctx: TextHandlerContext, config: CyclingRoadGate1FConfig): ScriptCommand[] {
  return [
    ...cyclingRoadGateGuardText(ctx, config),
    { type: 'setMapScript', map: config.mapName, state: ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_RIGHT },
    { type: 'pushPlayer', direction: 'right' },
  ];
}

/** Shared Route16/18 gate guard: clear the bit, stop without BICYCLE, then push past the guard. */
export function cyclingRoadGate1FScript(
  state: number,
  bag: Bag,
  x: number,
  y: number,
  ctx: TextHandlerContext,
  config: CyclingRoadGate1FConfig,
): ScriptCommand[] | null {
  clearAlwaysOnBike(); // Both gate scripts res BIT_ALWAYS_ON_BIKE before every script dispatch.
  switch (state) {
    case ROUTE16_GATE_1F_SCRIPT.DEFAULT: {
      if (bag.getCount('BICYCLE') > 0) return null; // IsItemInBag: the guard stops only without it.
      const stopIndex = config.stopYs.indexOf(y);
      if (x !== 4 || stopIndex < 0) return null;
      // The completed DisplayTextID wait has already consumed the current A press; hJoyHeld is not stored here.
      const commands: ScriptCommand[] = [
        ...displayTextID([print(config.excuseProgram)], { textId: config.excuseTextId }),
        { type: 'setMapScript', map: config.mapName,
          state: stopIndex === 0 ? ROUTE16_GATE_1F_SCRIPT.GUARD : ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_UP },
      ];
      if (stopIndex > 0)
        for (let i = 0; i < stopIndex; i++) commands.push({ type: 'pushPlayer', direction: 'up' });
      return commands;
    }
    case ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_UP:
      // Route16Gate1FPlayerMovingUpScript waits for the simulated presses, then sets PAD_CTRL_PAD
      // and falls through into the guard in the same pass.
      return [{ type: 'joyIgnore', mask: 'dpad' }, ...guardPush(ctx, config)];
    case ROUTE16_GATE_1F_SCRIPT.GUARD:
      // The (4,7) row goes straight to the guard without setting a mask.
      return guardPush(ctx, config);
    case ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_RIGHT:
      return [
        { type: 'joyIgnore', mask: 'none' },
        // The simulated press has drained; its runtime movement state is owned by pushPlayer.
        { type: 'setMapScript', map: config.mapName, state: ROUTE16_GATE_1F_SCRIPT.DEFAULT },
      ];
    default:
      return null;
  }
}

/** Route16Gate1FDefaultScript and its UP, GUARD and RIGHT states. */
export function route16Gate1FScript(
  state: number,
  bag: Bag,
  x: number,
  y: number,
  ctx: TextHandlerContext,
): ScriptCommand[] | null {
  return cyclingRoadGate1FScript(state, bag, x, y, ctx, ROUTE16_GATE_1F_CONFIG);
}
