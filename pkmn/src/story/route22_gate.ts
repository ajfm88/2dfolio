// scripts/Route22Gate.asm and text/Route22Gate.asm: the north/south LAST_MAP choice,
// guard row trigger, badge check, and one simulated DOWN on refusal.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';

export const ROUTE22_GATE = 'Route22Gate';
export const ROUTE22_GATE_DEFAULT = 0;
export const ROUTE22_GATE_PLAYER_MOVING = 1;
export const ROUTE22_GATE_NOOP = 2;

const print = (program: string, box?: 'new' | 'keep'): ScriptCommand => ({ type: 'printText', program, ...(box ? { box } : {}) });

/** Route22GateGuardText: DisplayTextID tests the badge on both a talk and a row step. */
export function route22GateGuardText(ctx: TextHandlerContext): ScriptCommand[] {
  const [open, close] = displayTextID([], { textId: 1 });
  if (ctx.hasFlag('BADGE_1')) {
    return [open, print('Route22GateGuardGoRightAheadText'),
      { type: 'setMapScript', map: ROUTE22_GATE, state: ROUTE22_GATE_NOOP }, close];
  }
  return [open, print('Route22GateGuardNoBoulderbadgeText'),
    { type: 'sound', name: 'denied', waitForCurrent: true },
    print('Route22GateGuardICantLetYouPassText', 'keep'),
    { type: 'setMapScript', map: ROUTE22_GATE, state: ROUTE22_GATE_PLAYER_MOVING }, close,
    { type: 'joyIgnore', mask: 'dpad' },
    { type: 'pushPlayer', direction: 'down', releaseJoyIgnore: true },
    { type: 'wait', frames: 3 },
    { type: 'setMapScript', map: ROUTE22_GATE, state: ROUTE22_GATE_DEFAULT },
  ];
}

/** Route22GateDefaultScript checks only the two squares on the row. Talking uses the handler directly. */
export function route22GateScript(state: number, x: number, y: number, ctx: TextHandlerContext,
): ScriptCommand[] | null {
  if (state !== ROUTE22_GATE_DEFAULT || y !== 2 || (x !== 4 && x !== 5)) return null;
  return [
    { type: 'faceNpc', npcId: 'guard', direction: 'left', write: 'live' },
    ...route22GateGuardText(ctx),
  ];
}

registerTextHandler(ROUTE22_GATE, 1, route22GateGuardText);
