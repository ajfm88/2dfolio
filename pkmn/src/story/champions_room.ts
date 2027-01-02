// scripts/ChampionsRoom.asm: ChampionsRoomRivalText (text 1) reads EVENT_BEAT_CHAMPION_RIVAL and prints the intro before the
// rival's defeat, or the after-battle line after it. The scripted battle and a direct A press both show this box.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';

export const BEAT_CHAMPION_RIVAL_EVENT = 'EVENT_BEAT_CHAMPION_RIVAL';

/** DisplayTextID for text 1: the intro (its own .IntroText label) until the rival is beaten, then the after-battle text. */
export function championsRivalText(beaten: boolean): ScriptCommand[] {
  const program = beaten ? 'ChampionsRoomRivalAfterBattleText' : 'ChampionsRoomRivalText.IntroText';
  return displayTextID([{ type: 'printText', program }], { textId: 1 });
}

registerTextHandler('ChampionsRoom', 1, (ctx: TextHandlerContext) => championsRivalText(ctx.hasFlag(BEAT_CHAMPION_RIVAL_EVENT)));
