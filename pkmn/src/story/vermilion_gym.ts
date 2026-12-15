// scripts/VermilionGym.asm: Lt. Surge (text 1), Guide (text 5), and the leader reward.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { playMusic, stopMusic } from '../audio';
import { meetMusicFor } from '../battle/trainer_flow';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { setJoyIgnore } from '../input/joy_ignore';
import { getItemName } from '../items';

export const VERMILION_GYM = 'VermilionGym';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const SURGE_END_TEXT = 'VermilionGymLTSurgeReceivedThunderBadgeText';

function receiveTM24(nested: boolean): ScriptCommand[] {
  const text = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep' });
  const last = (program: string, textId: number): ScriptCommand[] => nested
    ? [{ type: 'displayOpen', autoBox: true, spriteIndex: textId }, text(program), { type: 'displayCloseInPlace', outerWait: true }]
    : displayTextID([text(program)], { textId });
  return [
    { type: 'displayOpen', autoBox: true, spriteIndex: 6, ...(nested ? { windowUp: true } : {}) },
    text('VermilionGymLTSurgeThunderBadgeInfoText'),
    { type: 'displayClose', outerWait: true },
    { type: 'setFlag', flag: 'BEAT_LT_SURGE' },
    { type: 'giveItem', itemId: 'TM24',
      successCommands: [...last('VermilionGymLTSurgeReceivedTM24Text', 7).map(command => command.type === 'printText'
        ? { ...command, bindings: { stringBuffer: getItemName('TM24') } } : command), { type: 'setFlag', flag: 'GOT_TM24' }],
      failCommands: last('VermilionGymLTSurgeTM24NoRoomText', 8) },
    { type: 'setFlag', flag: 'BADGE_3' },
    { type: 'setTrainerBeaten', npcId: 'gentleman' },
    { type: 'setTrainerBeaten', npcId: 'super_nerd' },
    { type: 'setTrainerBeaten', npcId: 'sailor' },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: VERMILION_GYM, state: TRAINER_SCRIPT.DEFAULT },
  ];
}

export function vermilionGymSurgeAfterBattle(): ScriptCommand[] {
  setJoyIgnore('dpad');
  return [...receiveTM24(false), { type: 'overworldLoop', resumeInput: true }];
}

export function vermilionGymSurgeText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BEAT_LT_SURGE')) {
    if (ctx.hasFlag('GOT_TM24')) return displayTextID([print('VermilionGymLTSurgeText.PostBattleAdviceText')]);
    return [{ type: 'displayOpen', autoBox: true }, ...receiveTM24(true),
      { type: 'displayClose', outerWait: false, reload: 'full' }];
  }

  const meet = meetMusicFor('LT_SURGE');
  return [...displayTextID([print('VermilionGymLTSurgeText.PreBattleText'),
    { type: 'callback', fn: () => { stopMusic(); if (meet) void playMusic(meet); } },
    { type: 'setMapScript', map: VERMILION_GYM, state: TRAINER_SCRIPT.BROCK_POST_BATTLE }]),
    { type: 'startBattle', trainerClass: 'LT_SURGE', partyIndex: 0, gymLeaderNo: 3,
      endBattleLabels: { win: SURGE_END_TEXT, lose: SURGE_END_TEXT } }];
}

export function vermilionGymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('BADGE_3')
    ? 'VermilionGymGymGuideText.BeatLTSurgeText' : 'VermilionGymGymGuideText.ChampInMakingText')]);
}

registerTextHandler(VERMILION_GYM, 1, vermilionGymSurgeText);
registerTextHandler(VERMILION_GYM, 5, vermilionGymGuideText);
