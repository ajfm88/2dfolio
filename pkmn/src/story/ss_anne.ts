// scripts/SSAnne2F.asm and scripts/SSAnneCaptainsRoom.asm text_asm handlers.
import type { ScriptCommand } from '../script/types';
import { EVENT, setFlag, setNoNpcFacePlayer } from '../events';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

/** SSAnne2FRivalText sets battle-text pointers; the actual battle belongs to map state 1. */
export function ssAnne2FRivalText(): ScriptCommand[] {
  return displayTextID([print('SSAnne2FRivalText.Text')], { textId: 2 });
}

/** The Captain rub branch clears BIT_NO_NPC_FACE_PLAYER after the music channel-1 wait. */
export function ssAnneCaptainText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_HM01')) {
    return displayTextID([print('SSAnneCaptainsRoomCaptainNotSickAnymoreText')], { textId: 1 });
  }
  const itemName = getItemName('HM01');
  return displayTextID([
    print('SSAnneCaptainsRoomRubCaptainsBackText'),
    { type: 'healJingle' },
    { type: 'callback', fn: () => {
      // EVENT_RUBBED_CAPTAINS_BACK is set even when GiveItem later finds a full bag.
      setFlag(EVENT.RUBBED_CAPTAINS_BACK);
      setNoNpcFacePlayer(false);
    } },
    print('SSAnneCaptainsRoomCaptainIFeelMuchBetterText'),
    { type: 'giveItem', itemId: 'HM01', count: 1,
      successCommands: [
        print('SSAnneCaptainsRoomCaptainReceivedHM01Text', { stringBuffer: itemName }),
        { type: 'setFlag', flag: 'GOT_HM01' },
        { type: 'callback', fn: () => setNoNpcFacePlayer(false) },
      ],
      failCommands: [print('SSAnneCaptainsRoomCaptainHM01NoRoomText')],
    },
  ], { textId: 1 });
}

registerTextHandler('SSAnne2F', 2, ssAnne2FRivalText);
registerTextHandler('SSAnneCaptainsRoom', 1, ssAnneCaptainText);
registerTextHandler('SSAnneCaptainsRoom', 2, () => displayTextID([print('SSAnneCaptainsRoomTrashText')], { textId: 2 }));
registerTextHandler('SSAnneCaptainsRoom', 3, () => displayTextID([print('SSAnneCaptainsRoomSeasickBookText')], { textId: 3 }));
