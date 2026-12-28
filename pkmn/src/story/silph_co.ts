// scripts/SilphCo1F.asm through SilphCo5F.asm.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { hasFlag, setFlag } from '../events';
import { TOGGLE, showObject } from '../overworld/toggleable_objects';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import type { Npc } from '../overworld/npc';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

function silphCo2FWorker(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_TM36'))
    return displayTextID([print('SilphCo2FSilphWorkerFText.TM36ExplanationText')], { textId: 1 });

  return displayTextID([
    print('SilphCo2FSilphWorkerFText.PleaseTakeThisText'),
    {
      type: 'giveItem', itemId: 'TM36', count: 1,
      successCommands: [
        { type: 'setFlag', flag: 'GOT_TM36' },
        print('SilphCo2FSilphWorkerFText.ReceivedTM36Text', { stringBuffer: getItemName('TM36') }),
      ],
      failCommands: [print('SilphCo2FSilphWorkerFText.TM36NoRoomText')],
    },
  ], { textId: 1 });
}

function silphCoWorker(before: string, after: string): (ctx: TextHandlerContext) => ScriptCommand[] {
  return ctx => displayTextID([
    print(ctx.hasFlag('EVENT_BEAT_SILPH_CO_GIOVANNI') ? after : before),
  ], { textId: 1 });
}

registerTextHandler('SilphCo2F', 1, silphCo2FWorker);
registerTextHandler('SilphCo3F', 1, silphCoWorker(
  'SilphCo3FSilphWorkerMText.WhatShouldIDoText', 'SilphCo3FSilphWorkerMText.YouSavedUsText'));
registerTextHandler('SilphCo4F', 1, silphCoWorker(
  'SilphCo4FSilphWorkerMText.ImHidingText', 'SilphCo4FSilphWorkerMText.TeamRocketIsGoneText'));
registerTextHandler('SilphCo5F', 1, silphCoWorker(
  'SilphCo5FSilphWorkerMText.ThatsYouRightText', 'SilphCo5FSilphWorkerMText.YoureOurHeroText'));

/** SilphCo1F_Script checks the Giovanni flag before its one-shot ShowObject. */
export function silphCo1FScript(mapName: string, npcs: readonly Npc[], updateSprites: () => void): void {
  if (mapName !== 'SilphCo1F' || !hasFlag('EVENT_BEAT_SILPH_CO_GIOVANNI')
    || hasFlag('EVENT_SILPH_CO_RECEPTIONIST_AT_DESK')) return;
  setFlag('EVENT_SILPH_CO_RECEPTIONIST_AT_DESK');
  showObject(TOGGLE.SILPH_CO_1F_RECEPTIONIST);
  const receptionist = npcs.find(npc => npc.data.id === 'link_receptionist');
  if (receptionist) receptionist.hidden = false;
  updateSprites();
}
