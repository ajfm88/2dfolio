// scripts/SaffronGym.asm: Sabrina's text, battle handoff and Marsh Badge / TM46 reward.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { setJoyIgnore } from '../input/joy_ignore';
import { getItemName } from '../items';
import { playMusic, stopMusic } from '../audio';

export const SAFFRON_GYM = 'SaffronGym';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const SABRINA_END_TEXT = 'SaffronGymSabrinaText.ReceivedMarshBadgeText';

// SaffronGymSabrinaReceiveTM46Script. Sabrina's re-talk calls this inside her open DisplayTextID.
function receiveTM46(nested: boolean): ScriptCommand[] {
  const text = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep',
    ...(program === 'SaffronGymSabrinaReceivedTM46Text' ? { bindings: { stringBuffer: getItemName('TM46') } } : {}) });
  const last = (program: string, textId: number): ScriptCommand[] => nested
    ? [{ type: 'displayOpen', autoBox: true, spriteIndex: textId }, text(program), { type: 'displayCloseInPlace', outerWait: true }]
    : displayTextID([text(program)], { textId });
  return [
    { type: 'displayOpen', autoBox: true, spriteIndex: 10, ...(nested ? { windowUp: true } : {}) },
    text('SaffronGymSabrinaMarshBadgeInfoText'),
    { type: 'displayClose', outerWait: true },
    { type: 'setFlag', flag: 'BEAT_SABRINA' },
    { type: 'giveItem', itemId: 'TM46',
      successCommands: [...last('SaffronGymSabrinaReceivedTM46Text', 11), { type: 'setFlag', flag: 'GOT_TM46' }],
      failCommands: last('SaffronGymSabrinaTM46NoRoomText', 12) },
    { type: 'setFlag', flag: 'BADGE_6' },
    ...['channeler1', 'youngster1', 'channeler2', 'youngster2', 'channeler3', 'youngster3', 'youngster4']
      .map(npcId => ({ type: 'setTrainerBeaten', npcId } as const)),
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: SAFFRON_GYM, state: TRAINER_SCRIPT.DEFAULT },
  ];
}

export function saffronGymSabrinaPostBattle(): ScriptCommand[] {
  setJoyIgnore('dpad');
  return [...receiveTM46(false), { type: 'overworldLoop', resumeInput: true }];
}

export function saffronGymSabrinaText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BEAT_SABRINA')) {
    if (ctx.hasFlag('GOT_TM46')) return displayTextID([print('SaffronGymSabrinaText.PostBattleAdviceText')]);
    return [{ type: 'displayOpen', autoBox: true }, ...receiveTM46(true),
      { type: 'displayClose', outerWait: false, reload: 'full' }];
  }

  // Sabrina's script engages OPP_SABRINA before setting wGymLeaderNo = 6; she is on neither encounter list.
  return [...displayTextID([print('SaffronGymSabrinaText.Text'),
    { type: 'callback', fn: () => { stopMusic(); playMusic('meetmaletrainer'); } },
    { type: 'setMapScript', map: SAFFRON_GYM, state: TRAINER_SCRIPT.SABRINA_POST_BATTLE }]),
    { type: 'startBattle', trainerClass: 'SABRINA', partyIndex: 0, gymLeaderNo: 6,
      endBattleLabels: { win: SABRINA_END_TEXT, lose: SABRINA_END_TEXT } }];
}

export function saffronGymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('BEAT_SABRINA')
    ? 'SaffronGymGymGuideText.BeatSabrinaText' : 'SaffronGymGymGuideText.ChampInMakingText')]);
}

registerTextHandler(SAFFRON_GYM, 1, saffronGymSabrinaText);
registerTextHandler(SAFFRON_GYM, 9, saffronGymGuideText);
