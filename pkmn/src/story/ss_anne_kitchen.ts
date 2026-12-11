import { currentOverworldRandom } from '../overworld/overworld_random';
import type { ScriptCommand } from '../script';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** SSAnneKitchenCook7Text reads the current hRandomAdd without calling Random. */
export function ssAnneKitchenCook7Text(_ctx: TextHandlerContext): ScriptCommand[] {
  const value = currentOverworldRandom().hRandomAdd;
  const mainCourse = (value & 0x80) !== 0 ? 'SSAnneKitchenCook7SalmonDuSaladText'
    : (value & 0x10) !== 0 ? 'SSAnneKitchenCook7EelsAuBarbecueText'
    : 'SSAnneKitchenCook7PrimeBeefSteakText';
  return displayTextID([
    print('SSAnneKitchenCook7Text.MainCourseIsText'),
    print(mainCourse),
  ]);
}

registerTextHandler('SSAnneKitchen', 7, ssAnneKitchenCook7Text);
