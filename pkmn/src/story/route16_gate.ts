// scripts/Route16Gate1F.asm: guard's four map-script states and text_asm; Route16Gate2F.asm: both floors' texts.
import type { Bag } from '../items';
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';
import { registerGateUpstairsBinoculars } from './gate_upstairs';

export const ROUTE16_GATE_1F = 'Route16Gate1F';
export const ROUTE16_GATE_1F_SCRIPT = { DEFAULT: 0, PLAYER_MOVING_UP: 1, GUARD: 2, PLAYER_MOVING_RIGHT: 3 } as const;

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

function guardText(ctx: TextHandlerContext): ScriptCommand[] {
  const program = ctx.bag.getCount('BICYCLE') > 0
    ? '_Route16Gate1FGuardCyclingRoadExplanationText'
    : '_Route16Gate1FGuardNoPedestriansAllowedText';
  return displayTextID([print(program)], { textId: 1 });
}

registerTextHandler(ROUTE16_GATE_1F, 1, guardText);

registerGateUpstairsBinoculars('Route16Gate2F', [
  { textId: 3, program: 'Route16Gate2FLeftBinocularsText.Text' },
  { textId: 4, program: 'Route16Gate2FRightBinocularsText.Text' },
]);

function guardPush(ctx: TextHandlerContext): ScriptCommand[] {
  return [
    ...guardText(ctx),
    { type: 'setMapScript', map: ROUTE16_GATE_1F, state: ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_RIGHT },
    { type: 'pushPlayer', direction: 'right' },
  ];
}

/** Route16Gate1FDefaultScript and its UP, GUARD and RIGHT states. */
export function route16Gate1FScript(
  state: number,
  bag: Bag,
  x: number,
  y: number,
  ctx: TextHandlerContext,
): ScriptCommand[] | null {
  switch (state) {
    case ROUTE16_GATE_1F_SCRIPT.DEFAULT: {
      // Route16Gate1F_Script also clears BIT_ALWAYS_ON_BIKE, but that bit is not modeled by this port.
      if (bag.getCount('BICYCLE') > 0) return null; // IsItemInBag: the guard stops only without it.
      const stopIndex = [7, 8, 9, 10].indexOf(y);
      if (x !== 4 || stopIndex < 0) return null;
      // The completed DisplayTextID wait has already consumed the current A press; hJoyHeld is not stored here.
      const commands: ScriptCommand[] = [
        ...displayTextID([print('Route16Gate1FGuardWaitUpText')], { textId: 3 }),
        { type: 'setMapScript', map: ROUTE16_GATE_1F,
          state: stopIndex === 0 ? ROUTE16_GATE_1F_SCRIPT.GUARD : ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_UP },
      ];
      if (stopIndex > 0)
        for (let i = 0; i < stopIndex; i++) commands.push({ type: 'pushPlayer', direction: 'up' });
      return commands;
    }
    case ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_UP:
      // Route16Gate1FPlayerMovingUpScript waits for the simulated presses, then sets PAD_CTRL_PAD
      // and falls through into the guard in the same pass.
      return [{ type: 'joyIgnore', mask: 'dpad' }, ...guardPush(ctx)];
    case ROUTE16_GATE_1F_SCRIPT.GUARD:
      // The (4,7) row goes straight to the guard without setting a mask.
      return guardPush(ctx);
    case ROUTE16_GATE_1F_SCRIPT.PLAYER_MOVING_RIGHT:
      return [
        { type: 'joyIgnore', mask: 'none' },
        // The simulated press has drained; its runtime movement state is owned by pushPlayer.
        { type: 'setMapScript', map: ROUTE16_GATE_1F, state: ROUTE16_GATE_1F_SCRIPT.DEFAULT },
      ];
    default:
      return null;
  }
}
