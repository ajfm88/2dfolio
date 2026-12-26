// scripts/FuchsiaGym.asm: Koga's text, battle handoff and Soul Badge / TM06 reward.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { setJoyIgnore } from '../input/joy_ignore';
import { getItemName } from '../items';
import { playMusic, stopMusic } from '../audio';

export const FUCHSIA_GYM = 'FuchsiaGym';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const KOGA_END_TEXT = 'FuchsiaGymKogaText.ReceivedSoulBadgeText';

// FuchsiaGymReceiveTM06. Koga's re-talk calls this inside his open DisplayTextID.
function receiveTM06(nested: boolean): ScriptCommand[] {
  const text = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep',
    ...(program === 'FuchsiaGymKogaReceivedTM06Text' ? { bindings: { stringBuffer: getItemName('TM06') } } : {}) });
  const last = (program: string, textId: number): ScriptCommand[] => nested
    ? [{ type: 'displayOpen', autoBox: true, spriteIndex: textId }, text(program), { type: 'displayCloseInPlace', outerWait: true }]
    : displayTextID([text(program)], { textId });
  return [
    { type: 'displayOpen', autoBox: true, spriteIndex: 9, ...(nested ? { windowUp: true } : {}) },
    text('FuchsiaGymKogaSoulBadgeInfoText'),
    { type: 'displayClose', outerWait: true },
    { type: 'setFlag', flag: 'BEAT_KOGA' },
    { type: 'giveItem', itemId: 'TM06',
      successCommands: [...last('FuchsiaGymKogaReceivedTM06Text', 10), { type: 'setFlag', flag: 'GOT_TM06' }],
      failCommands: last('FuchsiaGymKogaTM06NoRoomText', 11) },
    { type: 'setFlag', flag: 'BADGE_5' },
    ...['rocker1', 'rocker2', 'rocker3', 'rocker4', 'rocker5', 'rocker6']
      .map(npcId => ({ type: 'setTrainerBeaten', npcId } as const)),
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: FUCHSIA_GYM, state: TRAINER_SCRIPT.DEFAULT },
  ];
}

export function fuchsiaGymKogaPostBattle(): ScriptCommand[] {
  setJoyIgnore('dpad');
  return [...receiveTM06(false), { type: 'overworldLoop', resumeInput: true }];
}

export function fuchsiaGymKogaText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BEAT_KOGA')) {
    if (ctx.hasFlag('GOT_TM06')) return displayTextID([print('FuchsiaGymKogaText.PostBattleAdviceText')]);
    return [{ type: 'displayOpen', autoBox: true }, ...receiveTM06(true),
      { type: 'displayClose', outerWait: false, reload: 'full' }];
  }

  // FuchsiaGymKogaText engages OPP_KOGA before setting wGymLeaderNo = 5. Koga is on neither encounter list.
  return [...displayTextID([print('FuchsiaGymKogaText.BeforeBattleText'),
    { type: 'callback', fn: () => { stopMusic(); playMusic('meetmaletrainer'); } },
    { type: 'setMapScript', map: FUCHSIA_GYM, state: TRAINER_SCRIPT.KOGA_POST_BATTLE }]),
    { type: 'startBattle', trainerClass: 'KOGA', partyIndex: 0, gymLeaderNo: 5,
      endBattleLabels: { win: KOGA_END_TEXT, lose: KOGA_END_TEXT } }];
}

export function fuchsiaGymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('BEAT_KOGA')
    ? 'FuchsiaGymGymGuideText.BeatKogaText' : 'FuchsiaGymGymGuideText.ChampInMakingText')]);
}

registerTextHandler(FUCHSIA_GYM, 1, fuchsiaGymKogaText);
registerTextHandler(FUCHSIA_GYM, 8, fuchsiaGymGuideText);
