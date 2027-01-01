// scripts/ViridianGym.asm: Giovanni, the eight trainer headers and the guide.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { meetMusicFor } from '../battle/trainer_flow';
import { playMusic, stopMusic } from '../audio';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { setJoyIgnore } from '../input/joy_ignore';
import { TOGGLE } from '../overworld/toggleable_objects';

export const VIRIDIAN_GYM = 'ViridianGym';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const GIOVANNI_END_TEXT = 'ViridianGymGiovanniText.ReceivedEarthBadgeText';
const GYM_TRAINERS = ['cooltrainer_m1', 'hiker1', 'rocker1', 'hiker2', 'cooltrainer_m2', 'hiker3', 'rocker2', 'cooltrainer_m3'] as const;

/** ViridianGymReceiveTM27, also called inside Giovanni's open text box on a full-bag retry. */
function receiveTM27(nested: boolean): ScriptCommand[] {
  const text = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep' });
  const last = (program: string, textId: number): ScriptCommand[] => nested
    ? [{ type: 'displayOpen', autoBox: true, spriteIndex: textId }, text(program), { type: 'displayCloseInPlace', outerWait: true }]
    : displayTextID([text(program)], { textId });
  return [
    { type: 'displayOpen', autoBox: true, spriteIndex: 12, ...(nested ? { windowUp: true } : {}) },
    text('ViridianGymGiovanniEarthBadgeInfoText'),
    { type: 'displayClose', outerWait: true },
    { type: 'setFlag', flag: 'BEAT_VIRIDIAN_GYM_GIOVANNI' },
    { type: 'giveItem', itemId: 'TM27',
      successCommands: [...last('ViridianGymGiovanniReceivedTM27Text', 13), { type: 'setFlag', flag: 'GOT_TM27' }],
      failCommands: last('ViridianGymGiovanniTM27NoRoomText', 14) },
    { type: 'setFlag', flag: 'BADGE_8' },
    ...GYM_TRAINERS.map(npcId => ({ type: 'setTrainerBeaten', npcId } as const)),
    { type: 'showObject', toggle: TOGGLE.ROUTE_22_RIVAL_2 },
    { type: 'setFlag', flag: '2ND_ROUTE22_RIVAL_BATTLE' },
    { type: 'setFlag', flag: 'ROUTE22_RIVAL_WANTS_BATTLE' },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: VIRIDIAN_GYM, state: TRAINER_SCRIPT.DEFAULT },
  ];
}

/** ViridianGymGiovanniPostBattle after a win. The caller has set wJoyIgnore to PAD_CTRL_PAD. */
export function viridianGymGiovanniPostBattle(): ScriptCommand[] {
  setJoyIgnore('dpad');
  return [...receiveTM27(false), { type: 'overworldLoop', resumeInput: true }];
}

/** Giovanni's post-battle advice stays over the cartridge's 32/3/32-tick departure fade. */
function giovanniFarewell(): ScriptCommand[] {
  return displayTextID([
    print('ViridianGymGiovanniText.PostBattleAdviceText'),
    { type: 'gbFade', direction: 'out' },
    { type: 'hideObject', toggle: TOGGLE.VIRIDIAN_GYM_GIOVANNI },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3, native: true },
    { type: 'gbFade', direction: 'in' },
  ], { textId: 1, outerWait: false });
}

/** ViridianGymGiovanniText: meet music runs before the gym-leader number is set. */
export function viridianGymGiovanniText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BEAT_VIRIDIAN_GYM_GIOVANNI')) {
    if (ctx.hasFlag('GOT_TM27')) return giovanniFarewell();
    return [{ type: 'displayOpen', autoBox: true }, ...receiveTM27(true),
      { type: 'displayClose', outerWait: false, reload: 'full' }];
  }

  const meet = meetMusicFor('GIOVANNI');
  return [...displayTextID([print('ViridianGymGiovanniText.PreBattleText'),
    { type: 'callback', fn: () => { stopMusic(); if (meet) void playMusic(meet); } },
    { type: 'setMapScript', map: VIRIDIAN_GYM, state: TRAINER_SCRIPT.GIOVANNI_POST_BATTLE }]),
    { type: 'startBattle', trainerClass: 'GIOVANNI', partyIndex: 2, gymLeaderNo: 8,
      endBattleLabels: { win: GIOVANNI_END_TEXT, lose: GIOVANNI_END_TEXT } }];
}

export function viridianGymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('BEAT_VIRIDIAN_GYM_GIOVANNI')
    ? 'ViridianGymGuidePostBattleText' : 'ViridianGymGuidePreBattleText')]);
}

registerTextHandler(VIRIDIAN_GYM, 1, viridianGymGiovanniText);
registerTextHandler(VIRIDIAN_GYM, 10, viridianGymGuideText);
