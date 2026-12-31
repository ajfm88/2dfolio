import type { Bag } from '../items';
import type { ScriptCommand } from '../script';
import { clearFlag } from '../events';
import { displayTextID } from './text_handlers';

export const CINNABAR_ISLAND = 'CinnabarIsland';

/** CinnabarIsland_Script: clear both events on every pass, then refuse the locked Gym door without the bag key. */
export function cinnabarIslandScript(step: { x: number; y: number }, playerBag: Bag): ScriptCommand[] | null {
  clearFlag('EVENT_MANSION_SWITCH_ON');
  clearFlag('EVENT_LAB_STILL_REVIVING_FOSSIL');

  // IsItemInBag: a key in the PC doesn't count. (18,4) is the step below the Gym's door.
  if (playerBag.getCount('SECRET_KEY') > 0 || step.x !== 18 || step.y !== 4) return null;

  return [
    ...displayTextID([{ type: 'printText', program: 'CinnabarIslandDoorIsLockedText' }],
      { textId: 8, playerFacing: 'up' }),
    // The ASM also writes "facing down" here, but no UpdateSprites runs before the step, so the player is still drawn facing up.
    { type: 'pushPlayer', direction: 'down' },
    { type: 'wait', frames: 3 }, // CinnabarIslandPlayerMovingScript's Delay3
  ];
}
