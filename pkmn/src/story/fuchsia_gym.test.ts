import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptCommand } from '../script/types';
import { clearFlag, hasFlag, setMapScript } from '../events';
import { Bag, getItemName } from '../items';
import { getTextProgramData, loadTextPrograms } from '../text/program_data';
import { TRAINER_MAPS, TRAINER_SCRIPT } from '../overworld/map_trainers';
import { interactionDisplay } from './hidden_events';
import { getTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { fuchsiaGymKogaPostBattle } from './fuchsia_gym';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import * as audio from '../audio';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));

const names = (commands: ScriptCommand[]) => commands.map(command => command.type === 'printText' ? command.program : command.type);
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: flag => flags.includes(flag), bag: new Bag(),
  ownedCount: 0, facing: 'up', step: { x: 4, y: 4 }, party: [] });
const flags = ['BEAT_KOGA', 'GOT_TM06', 'BADGE_5'];

beforeAll(async () => { await loadTextPrograms(); });
beforeEach(() => { for (const flag of flags) clearFlag(flag); setMapScript('FuchsiaGym', TRAINER_SCRIPT.DEFAULT); setJoyIgnore('none'); });
afterEach(() => { for (const flag of flags) clearFlag(flag); setMapScript('FuchsiaGym', TRAINER_SCRIPT.DEFAULT); setJoyIgnore('none'); vi.restoreAllMocks(); });

describe('Fuchsia Gym story scripts', () => {
  it('routes Koga and the guide, and starts the leader battle as Gym leader 5', () => {
    expect(TRAINER_MAPS.has('FuchsiaGym')).toBe(true);
    const before = getTextHandler('FuchsiaGym', 1)!(ctx());
    expect(names(before)).toEqual(['displayOpen', 'FuchsiaGymKogaText.BeforeBattleText', 'callback', 'setMapScript', 'displayClose', 'startBattle']);
    expect(before[3]).toEqual({ type: 'setMapScript', map: 'FuchsiaGym', state: TRAINER_SCRIPT.KOGA_POST_BATTLE });
    expect(before[5]).toEqual({ type: 'startBattle', trainerClass: 'KOGA', partyIndex: 0, gymLeaderNo: 5,
      endBattleLabels: { win: 'FuchsiaGymKogaText.ReceivedSoulBadgeText', lose: 'FuchsiaGymKogaText.ReceivedSoulBadgeText' } });
    const stop = vi.spyOn(audio, 'stopMusic'); const play = vi.spyOn(audio, 'playMusic');
    const callback = before.find(command => command.type === 'callback');
    if (callback?.type !== 'callback') throw new Error('Koga meet music callback missing');
    callback.fn();
    expect(stop).toHaveBeenCalledOnce(); expect(play).toHaveBeenCalledWith('meetmaletrainer');
    expect(names(getTextHandler('FuchsiaGym', 8)!(ctx()))).toEqual(['displayOpen', 'FuchsiaGymGymGuideText.ChampInMakingText', 'displayClose']);
    expect(names(getTextHandler('FuchsiaGym', 8)!(ctx(['BEAT_KOGA'])))).toEqual(['displayOpen', 'FuchsiaGymGymGuideText.BeatKogaText', 'displayClose']);
    for (const program of ['FuchsiaGymKogaText.BeforeBattleText', 'FuchsiaGymKogaText.ReceivedSoulBadgeText',
      'FuchsiaGymKogaText.PostBattleAdviceText', 'FuchsiaGymKogaSoulBadgeInfoText', 'FuchsiaGymKogaReceivedTM06Text',
      'FuchsiaGymKogaTM06NoRoomText', 'FuchsiaGymGymGuideText.ChampInMakingText', 'FuchsiaGymGymGuideText.BeatKogaText'])
      expect(getTextProgramData().programs[program], program).toBeDefined();
  });

  it('orders the Soul Badge info, BEAT_KOGA, TM06 branches, BADGE_5 and all six trainer defeats', () => {
    const reward = fuchsiaGymKogaPostBattle();
    expect(joyIgnore()).toBe('dpad');
    expect(names(reward)).toEqual(['displayOpen', 'FuchsiaGymKogaSoulBadgeInfoText', 'displayClose', 'setFlag', 'giveItem',
      'setFlag', 'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten',
      'joyIgnore', 'setMapScript', 'overworldLoop']);
    expect(reward[0]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 9 });
    expect(reward[1]).toEqual({ type: 'printText', program: 'FuchsiaGymKogaSoulBadgeInfoText', box: 'keep' });
    expect(reward[3]).toEqual({ type: 'setFlag', flag: 'BEAT_KOGA' });
    const give = reward[4];
    if (give.type !== 'giveItem') throw new Error('Expected TM06 giveItem');
    expect(give.itemId).toBe('TM06');
    expect(give.successCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 10 },
      { type: 'printText', program: 'FuchsiaGymKogaReceivedTM06Text', box: 'keep', bindings: { stringBuffer: getItemName('TM06') } },
      { type: 'displayClose', outerWait: true }, { type: 'setFlag', flag: 'GOT_TM06' }]);
    expect(give.failCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 11 },
      { type: 'printText', program: 'FuchsiaGymKogaTM06NoRoomText', box: 'keep' }, { type: 'displayClose', outerWait: true }]);
    expect(reward.slice(5, 14)).toEqual([{ type: 'setFlag', flag: 'BADGE_5' },
      ...['rocker1', 'rocker2', 'rocker3', 'rocker4', 'rocker5', 'rocker6'].map(npcId => ({ type: 'setTrainerBeaten', npcId } as const)),
      { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: 'FuchsiaGym', state: TRAINER_SCRIPT.DEFAULT }]);
    expect(hasFlag('BADGE_5')).toBe(false); // Building the reward does not run it.
  });

  it('re-talk nests the full reward while TM06 is missing, then selects advice after success', () => {
    const retry = getTextHandler('FuchsiaGym', 1)!(ctx(['BEAT_KOGA']));
    expect(retry[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(retry[1]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 9, windowUp: true });
    expect(retry[retry.length - 1]).toEqual({ type: 'displayClose', outerWait: false, reload: 'full' });
    const give = retry.find(command => command.type === 'giveItem');
    if (give?.type !== 'giveItem') throw new Error('Expected nested TM06 giveItem');
    expect(give.successCommands).toContainEqual({ type: 'displayCloseInPlace', outerWait: true });
    expect(give.failCommands?.map(command => command.type)).toEqual(['displayOpen', 'printText', 'displayCloseInPlace']);
    expect(names(getTextHandler('FuchsiaGym', 1)!(ctx(['BEAT_KOGA', 'GOT_TM06']))))
      .toEqual(['displayOpen', 'FuchsiaGymKogaText.PostBattleAdviceText', 'displayClose']);
  });

  it('both statues use Soul Badge bit 4 and Fuchsia/Koga name bindings', () => {
    const event = { scriptId: 'FUCHSIA_GYM_STATUES' };
    expect(interactionDisplay(event, ctx(), { tileset: 'GYM', tileTwoAbove: 0 })).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText1',
      bindings: { gymCityName: 'FUCHSIA CITY', gymLeaderName: 'KOGA' },
    });
    expect(interactionDisplay(event, ctx(['BADGE_5']), { tileset: 'GYM', tileTwoAbove: 0 })).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText2',
      bindings: { gymCityName: 'FUCHSIA CITY', gymLeaderName: 'KOGA' },
    });
    expect(interactionDisplay(event, ctx(['BADGE_4']), { tileset: 'GYM', tileTwoAbove: 0 })).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText1',
      bindings: { gymCityName: 'FUCHSIA CITY', gymLeaderName: 'KOGA' },
    });
  });
});
