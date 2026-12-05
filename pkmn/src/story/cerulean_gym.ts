// scripts/CeruleanGym.asm: Misty's text and post-battle reward.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { playMusic, stopMusic } from '../audio';
import { meetMusicFor } from '../battle/trainer_flow';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { setJoyIgnore } from '../input/joy_ignore';

export const CERULEAN_GYM = 'CeruleanGym';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const MISTY_END_TEXT = 'CeruleanGymMistyReceivedCascadeBadgeText';

// CeruleanGymReceiveTM11. A re-talk calls this inside Misty's open DisplayTextID.
function receiveTM11(nested: boolean): ScriptCommand[] {
  const text = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep' });
  const last = (program: string, textId: number): ScriptCommand[] => nested
    ? [{ type: 'displayOpen', autoBox: true, spriteIndex: textId }, text(program), { type: 'displayCloseInPlace', outerWait: true }]
    : displayTextID([text(program)], { textId });
  return [
    { type: 'displayOpen', autoBox: true, spriteIndex: 5, ...(nested ? { windowUp: true } : {}) },
    text('CeruleanGymMistyCascadeBadgeInfoText'),
    { type: 'displayClose', outerWait: true },
    { type: 'setFlag', flag: 'BEAT_MISTY' },
    { type: 'giveItem', itemId: 'TM11',
      successCommands: [...last('CeruleanGymMistyReceivedTM11Text', 6), { type: 'setFlag', flag: 'GOT_TM11' }],
      failCommands: last('CeruleanGymMistyTM11NoRoomText', 7) },
    { type: 'setFlag', flag: 'BADGE_2' },
    { type: 'setTrainerBeaten', npcId: 'cooltrainer_f' },
    { type: 'setTrainerBeaten', npcId: 'swimmer' },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: CERULEAN_GYM, state: TRAINER_SCRIPT.DEFAULT },
  ];
}

export function ceruleanGymMistyPostBattle(): ScriptCommand[] {
  setJoyIgnore('dpad');
  return [...receiveTM11(false), { type: 'overworldLoop', resumeInput: true }];
}

export function ceruleanGymMistyText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BEAT_MISTY')) {
    if (ctx.hasFlag('GOT_TM11')) return displayTextID([print('CeruleanGymMistyText.TM11ExplanationText')]);
    return [{ type: 'displayOpen', autoBox: true }, ...receiveTM11(true), { type: 'displayClose', outerWait: false, reload: 'full' }];
  }
  const meet = meetMusicFor('MISTY');
  return [...displayTextID([print('CeruleanGymMistyText.PreBattleText'),
    { type: 'callback', fn: () => { stopMusic(); if (meet) void playMusic(meet); } },
    { type: 'setMapScript', map: CERULEAN_GYM, state: TRAINER_SCRIPT.BROCK_POST_BATTLE }]),
    { type: 'startBattle', trainerClass: 'MISTY', partyIndex: 0, gymLeaderNo: 2,
      endBattleLabels: { win: MISTY_END_TEXT, lose: MISTY_END_TEXT } }];
}

export function ceruleanGymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('BEAT_MISTY')
    ? 'CeruleanGymGymGuideText.BeatMistyText' : 'CeruleanGymGymGuideText.ChampInMakingText')]);
}

registerTextHandler(CERULEAN_GYM, 1, ceruleanGymMistyText);
registerTextHandler(CERULEAN_GYM, 4, ceruleanGymGuideText);
