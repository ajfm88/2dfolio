import { clearFlag, EVENT, getFirstLockTrashCanIndex, getSecondLockTrashCanPair, setFirstLockTrashCanIndex,
  setFlag, setSecondLockTrashCanPair } from '../events';
import { getGymTrashCanData, rerollFirstTrashCan, sampleSecondTrashCanPair } from '../overworld/gym_trash_cans';
import { overworldRandom } from '../overworld/overworld_random';
import type { ScriptCommand } from '../script/types';
import { displayTextID } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

function result(program: string, sound: string): ScriptCommand[] {
  // Each text_asm tail waits for the previous sound, plays its SFX, waits for it, then returns
  // to DisplayTextID's normal WaitForTextScrollButtonPress.
  return displayTextID([print(program), { type: 'sound', name: sound, waitForCurrent: true }]);
}

/** GymTrashScript, before PrintPredefTextID opens its result text. */
export function vermilionGymTrashCanText(
  ctx: TextHandlerContext,
  canIndex: number,
  bytes: readonly number[] = getGymTrashCanData().bytes,
  random: (carry: 0 | 1) => number = overworldRandom,
): ScriptCommand[] {
  if (ctx.hasFlag(EVENT.EVENT_2ND_LOCK_OPENED)) return displayTextID([print('VermilionGymTrashText')]);

  if (!ctx.hasFlag(EVENT.EVENT_1ST_LOCK_OPENED)) {
    if (canIndex !== getFirstLockTrashCanIndex()) return displayTextID([print('VermilionGymTrashText')]);
    setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
    const pair = sampleSecondTrashCanPair(canIndex, bytes, random);
    setSecondLockTrashCanPair(pair[0], pair[1]);
    return result('VermilionGymTrashSuccessText1', 'switch');
  }

  const pair = getSecondLockTrashCanPair();
  if (canIndex === pair[0] || canIndex === pair[1]) {
    setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
    ctx.onMapLoaded2?.();
    return result('VermilionGymTrashSuccessText3', 'go_inside');
  }

  clearFlag(EVENT.EVENT_1ST_LOCK_OPENED);
  setFirstLockTrashCanIndex(rerollFirstTrashCan(canIndex, pair[1], random));
  return result('VermilionGymTrashFailText', 'denied');
}
