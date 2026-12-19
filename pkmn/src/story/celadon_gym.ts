// scripts/CeladonGym.asm: Erika's text, battle handoff and Rainbow Badge / TM21 reward.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { setJoyIgnore } from '../input/joy_ignore';
import { getItemName } from '../items';
import { playMusic, stopMusic } from '../audio';

export const CELADON_GYM = 'CeladonGym';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const ERIKA_END_TEXT = 'CeladonGymErikaReceivedRainbowBadgeText';

// CeladonGymReceiveTM21. A re-talk calls this inside Erika's open DisplayTextID.
function receiveTM21(nested: boolean): ScriptCommand[] {
  const text = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep',
    ...(program === 'CeladonGymReceivedTM21Text' ? { bindings: { stringBuffer: getItemName('TM21') } } : {}) });
  const last = (program: string, textId: number): ScriptCommand[] => nested
    ? [{ type: 'displayOpen', autoBox: true, spriteIndex: textId }, text(program), { type: 'displayCloseInPlace', outerWait: true }]
    : displayTextID([text(program)], { textId });
  return [
    { type: 'displayOpen', autoBox: true, spriteIndex: 9, ...(nested ? { windowUp: true } : {}) },
    text('CeladonGymRainbowBadgeInfoText'),
    { type: 'displayClose', outerWait: true },
    { type: 'setFlag', flag: 'BEAT_ERIKA' },
    { type: 'giveItem', itemId: 'TM21',
      successCommands: [...last('CeladonGymReceivedTM21Text', 10), { type: 'setFlag', flag: 'GOT_TM21' }],
      failCommands: last('CeladonGymTM21NoRoomText', 11) },
    { type: 'setFlag', flag: 'BADGE_4' },
    { type: 'setTrainerBeaten', npcId: 'cooltrainer_f1' },
    { type: 'setTrainerBeaten', npcId: 'beauty1' },
    { type: 'setTrainerBeaten', npcId: 'cooltrainer_f2' },
    { type: 'setTrainerBeaten', npcId: 'beauty2' },
    { type: 'setTrainerBeaten', npcId: 'cooltrainer_f3' },
    { type: 'setTrainerBeaten', npcId: 'beauty3' },
    { type: 'setTrainerBeaten', npcId: 'cooltrainer_f4' },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: CELADON_GYM, state: TRAINER_SCRIPT.DEFAULT },
  ];
}

export function celadonGymErikaPostBattle(): ScriptCommand[] {
  setJoyIgnore('dpad');
  return [...receiveTM21(false), { type: 'overworldLoop', resumeInput: true }];
}

export function celadonGymErikaText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BEAT_ERIKA')) {
    if (ctx.hasFlag('GOT_TM21')) return displayTextID([print('CeladonGymErikaPostBattleAdviceText')]);
    return [{ type: 'displayOpen', autoBox: true }, ...receiveTM21(true),
      { type: 'displayClose', outerWait: false, reload: 'full' }];
  }

  // CeladonGym.asm engages OPP_ERIKA before setting wGymLeaderNo = 4; neither encounter list includes OPP_ERIKA.
  const meet = 'meetmaletrainer';
  return [...displayTextID([print('CeladonGymErikaText.PreBattleText'),
    { type: 'callback', fn: () => { stopMusic(); if (meet) void playMusic(meet); } },
    { type: 'setMapScript', map: CELADON_GYM, state: TRAINER_SCRIPT.ERIKA_POST_BATTLE }]),
    { type: 'startBattle', trainerClass: 'ERIKA', partyIndex: 0, gymLeaderNo: 4,
      endBattleLabels: { win: ERIKA_END_TEXT, lose: ERIKA_END_TEXT } }];
}

registerTextHandler(CELADON_GYM, 1, celadonGymErikaText);
