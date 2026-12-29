// scripts/SilphCo1F.asm through SilphCo5F.asm.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { hasFlag, setFlag } from '../events';
import { TOGGLE, showObject } from '../overworld/toggleable_objects';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import type { Npc } from '../overworld/npc';

export const EVENT_GOT_MASTER_BALL = 'EVENT_GOT_MASTER_BALL';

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

function silphCoWorker(textId: number, before: string, after: string): (ctx: TextHandlerContext) => ScriptCommand[] {
  return ctx => displayTextID([
    print(ctx.hasFlag('EVENT_BEAT_SILPH_CO_GIOVANNI') ? after : before),
  ], { textId });
}

registerTextHandler('SilphCo2F', 1, silphCo2FWorker);
registerTextHandler('SilphCo3F', 1, silphCoWorker(1,
  'SilphCo3FSilphWorkerMText.WhatShouldIDoText', 'SilphCo3FSilphWorkerMText.YouSavedUsText'));
registerTextHandler('SilphCo4F', 1, silphCoWorker(1,
  'SilphCo4FSilphWorkerMText.ImHidingText', 'SilphCo4FSilphWorkerMText.TeamRocketIsGoneText'));
registerTextHandler('SilphCo5F', 1, silphCoWorker(1,
  'SilphCo5FSilphWorkerMText.ThatsYouRightText', 'SilphCo5FSilphWorkerMText.YoureOurHeroText'));

registerTextHandler('SilphCo6F', 1, silphCoWorker(1,
  'SilphCo6FSilphWorkerM1Text.TookOverTheBuildingText', 'SilphCo6FSilphWorkerM1Text.BackToWorkText'));
registerTextHandler('SilphCo6F', 2, silphCoWorker(2,
  'SilphCo6FSilphWorkerM2Text.HelpMePleaseText', 'SilphCo6FSilphWorkerM2Text.WeGotEngagedText'));
registerTextHandler('SilphCo6F', 3, silphCoWorker(3,
  'SilphCo6FSilphWorkerF1Text.SuchACowardText', 'SilphCo6FSilphWorkerF1Text.HaveToMarryHimText'));
registerTextHandler('SilphCo6F', 4, silphCoWorker(4,
  'SilphCo6FSilphWorkerF2Text.TeamRocketConquerWorldText', 'SilphCo6FSilphWorkerF2Text.TeamRocketRanText'));
registerTextHandler('SilphCo6F', 5, silphCoWorker(5,
  'SilphCo6FSilphWorkerM3Text.TargetedSilphText', 'SilphCo6FSilphWorkerM3Text.WorkForSilphText'));

function silphCo7FLapras(ctx: TextHandlerContext): ScriptCommand[] {
  const textId = 1;
  if (ctx.hasFlag('GOT_LAPRAS')) {
    return displayTextID([print(ctx.hasFlag('EVENT_BEAT_SILPH_CO_GIOVANNI')
      ? 'SilphCo7FSilphWorkerM1Text.SavedText' : 'SilphCo7FSilphWorkerM1Text.IsOurPresidentOkText')], { textId });
  }
  return displayTextID([
    print('SilphCo7FSilphWorkerM1Text.HaveThisPokemonText'),
    { type: 'givePokemon', species: 0x13, level: 15, then: ({ carry, addedToParty }) => carry
      ? [
        ...(addedToParty ? [] : [{ type: 'textButtonWait' } as ScriptCommand]),
        print('SilphCo7FSilphWorkerM1Text.LaprasDescriptionText'),
        { type: 'setFlag', flag: 'GOT_LAPRAS' },
      ]
      : [] },
  ], { textId }); // EnableAutoTextBoxDrawing after GivePokemon: party, box or refused, the close waits for a button.
}

registerTextHandler('SilphCo7F', 1, silphCo7FLapras);
registerTextHandler('SilphCo7F', 2, silphCoWorker(2,
  'SilphCo7FSilphWorkerM2Text.AfterTheMasterBallText', 'SilphCo7FSilphWorkerM2Text.CancelledTheMasterBallText'));
registerTextHandler('SilphCo7F', 3, silphCoWorker(3,
  'SilphCo7FSilphWorkerM3Text.ItWouldBeBadText', 'SilphCo7FSilphWorkerM3Text.YouChasedOffTeamRocketText'));
registerTextHandler('SilphCo7F', 4, silphCoWorker(4,
  'SilphCo7FSilphWorkerM4Text.ItsReallyDangerousHereText', 'SilphCo7FSilphWorkerM4Text.SafeAtLastText'));
registerTextHandler('SilphCo7F', 9, () => displayTextID([
  print('SilphCo7FRivalText.Text'),
], { textId: 9 }));

registerTextHandler('SilphCo8F', 1, silphCoWorker(1,
  'SilphCo8FSilphWorkerMText.SilphIsFinishedText', 'SilphCo8FSilphWorkerMText.ThanksForSavingUsText'));

registerTextHandler('SilphCo9F', 1, ctx => ctx.hasFlag('EVENT_BEAT_SILPH_CO_GIOVANNI')
  ? displayTextID([print('SilphCo9FNurseText.ThankYouText')], { textId: 1 })
  : displayTextID([
    print('SilphCo9FNurseText.YouLookTiredText'),
    { type: 'healParty', inPass: true },
    { type: 'gbFade', direction: 'out', palette: 'white' },
    { type: 'wait', frames: 3, native: true },
    { type: 'gbFade', direction: 'in', palette: 'white' },
    print('SilphCo9FNurseText.DontGiveUpText'),
  ], { textId: 1 }));

registerTextHandler('SilphCo10F', 3, silphCoWorker(3,
  'SilphCo10FSilphWorkerFText.ImScaredText', 'SilphCo10FSilphWorkerFText.QuietAboutMyCryingText'));
registerTextHandler('SilphCo11F', 1, ctx => {
  if (ctx.hasFlag(EVENT_GOT_MASTER_BALL))
    return displayTextID([print('SilphCo11FSilphPresidentText.MasterBallDescriptionText')], { textId: 1 });
  return displayTextID([
    print('SilphCo11FSilphPresidentText.Text'),
    { type: 'giveItem', itemId: 'MASTER_BALL', count: 1,
      successCommands: [
        print('SilphCo11FSilphPresidentText.ReceivedMasterBallText', { stringBuffer: getItemName('MASTER_BALL') }),
        { type: 'setFlag', flag: EVENT_GOT_MASTER_BALL }, // after the text, unlike TM36's
      ],
      failCommands: [print('SilphCo11FSilphPresidentText.NoRoomText')] },
  ], { textId: 1 });
});
registerTextHandler('SilphCo11F', 3, () => displayTextID([print('SilphCo11FGiovanniText')], { textId: 3 }));

/** SilphCo11FJessieJamesText (texts 4, 6 and 8). Only 8, the scene's, has no button wait; nobody can reach the other two in play. */
export function silphCo11FJessieJamesText(textId: number, outerWait: boolean): ScriptCommand[] {
  return displayTextID([
    print('_SilphCoJessieJamesText1'),
    { type: 'wait', frames: 10, native: true },
    { type: 'facePlayer', direction: 'down' },
    { type: 'emotionBubble', target: 'player', kind: 'exclamation' },
    { type: 'wait', frames: 20, native: true },
  ], { textId, outerWait });
}
registerTextHandler('SilphCo11F', 4, () => silphCo11FJessieJamesText(4, true));
registerTextHandler('SilphCo11F', 6, () => silphCo11FJessieJamesText(6, true));

registerTextHandler('SilphCoElevator', 1, () => displayTextID([
  { type: 'printText', program: '_WhichFloorText', noDelay: true },
  { type: 'elevatorPanel' },
], { textId: 1, outerWait: false }));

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
