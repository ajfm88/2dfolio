// D4 checkpoint-06a: the Rocket Hideout elevator is the only live B4F text handler.
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';

const print = (program: string, noDelay = false): ScriptCommand =>
  ({ type: 'printText', program, ...(noDelay ? { noDelay: true } : {}) });

export function rocketHideoutElevatorText(): ScriptCommand[] {
  return displayTextID([
    { type: 'ifHasItem', itemId: 'LIFT_KEY',
      no: [print('RocketHideoutElevatorText.AppearsToNeedKeyText')],
      yes: [print('_WhichFloorText', true), { type: 'elevatorPanel' }],
    },
  ], { textId: 1, outerWait: false });
}

registerTextHandler('RocketHideoutElevator', 1, rocketHideoutElevatorText);
