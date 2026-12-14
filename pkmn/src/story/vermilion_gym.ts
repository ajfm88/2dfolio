// scripts/VermilionGym.asm: Guide text ID 5, selected from wBeatGymFlags.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';

export const VERMILION_GYM = 'VermilionGym';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });

export function vermilionGymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('BADGE_3')
    ? 'VermilionGymGymGuideText.BeatLTSurgeText'
    : 'VermilionGymGymGuideText.ChampInMakingText')]);
}

registerTextHandler(VERMILION_GYM, 5, vermilionGymGuideText);
