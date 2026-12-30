import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptCommand } from '../script/types';
import { clearFlag, hasFlag, setMapScript } from '../events';
import { Bag, getItemName } from '../items';
import { getTextProgramData, loadTextPrograms } from '../text/program_data';
import { TRAINER_MAPS, TRAINER_SCRIPT } from '../overworld/map_trainers';
import { interactionDisplay } from './hidden_events';
import { getTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import * as audio from '../audio';
import { saffronGymSabrinaPostBattle } from './saffron_gym';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));

const names = (commands: ScriptCommand[]) => commands.map(command =>
  command.type === 'printText' ? command.program : command.type);
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: flag => flags.includes(flag), bag: new Bag(),
  ownedCount: 0, facing: 'up', step: { x: 9, y: 16 }, party: [] });
const FLAGS = ['BEAT_SABRINA', 'GOT_TM46', 'BADGE_6'];

beforeAll(async () => { await loadTextPrograms(); });
beforeEach(() => { FLAGS.forEach(clearFlag); setMapScript('SaffronGym', TRAINER_SCRIPT.DEFAULT); setJoyIgnore('none'); });
afterEach(() => { FLAGS.forEach(clearFlag); setMapScript('SaffronGym', TRAINER_SCRIPT.DEFAULT); setJoyIgnore('none'); vi.restoreAllMocks(); });

describe('Saffron Gym story scripts', () => {
  it('routes Sabrina and the guide, then starts the leader battle as Gym leader 6', () => {
    expect(TRAINER_MAPS.has('SaffronGym')).toBe(true);
    const before = getTextHandler('SaffronGym', 1)!(ctx());
    expect(names(before)).toEqual(['displayOpen', 'SaffronGymSabrinaText.Text', 'callback', 'setMapScript', 'displayClose', 'startBattle']);
    expect(before[3]).toEqual({ type: 'setMapScript', map: 'SaffronGym', state: TRAINER_SCRIPT.SABRINA_POST_BATTLE });
    expect(before[5]).toEqual({ type: 'startBattle', trainerClass: 'SABRINA', partyIndex: 0, gymLeaderNo: 6,
      endBattleLabels: { win: 'SaffronGymSabrinaText.ReceivedMarshBadgeText', lose: 'SaffronGymSabrinaText.ReceivedMarshBadgeText' } });
    const stop = vi.spyOn(audio, 'stopMusic'); const play = vi.spyOn(audio, 'playMusic');
    const callback = before.find(command => command.type === 'callback');
    if (callback?.type !== 'callback') throw new Error('Sabrina meet music callback missing');
    callback.fn();
    expect(stop).toHaveBeenCalledOnce(); expect(play).toHaveBeenCalledWith('meetmaletrainer');
    expect(names(getTextHandler('SaffronGym', 9)!(ctx()))).toEqual([
      'displayOpen', 'SaffronGymGymGuideText.ChampInMakingText', 'displayClose']);
    expect(names(getTextHandler('SaffronGym', 9)!(ctx(['BEAT_SABRINA'])))).toEqual([
      'displayOpen', 'SaffronGymGymGuideText.BeatSabrinaText', 'displayClose']);
  });

  it('orders badge info, BEAT_SABRINA, TM46 branches, BADGE_6 and all seven trainer defeats', () => {
    const reward = saffronGymSabrinaPostBattle();
    expect(joyIgnore()).toBe('dpad');
    expect(names(reward)).toEqual(['displayOpen', 'SaffronGymSabrinaMarshBadgeInfoText', 'displayClose', 'setFlag', 'giveItem',
      'setFlag', ...Array(7).fill('setTrainerBeaten'), 'joyIgnore', 'setMapScript', 'overworldLoop']);
    expect(reward[0]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 10 });
    expect(reward[1]).toEqual({ type: 'printText', program: 'SaffronGymSabrinaMarshBadgeInfoText', box: 'keep' });
    expect(reward[3]).toEqual({ type: 'setFlag', flag: 'BEAT_SABRINA' });
    const give = reward[4];
    if (give.type !== 'giveItem') throw new Error('Expected TM46 giveItem');
    expect(give.itemId).toBe('TM46');
    expect(give.successCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 11 },
      { type: 'printText', program: 'SaffronGymSabrinaReceivedTM46Text', box: 'keep', bindings: { stringBuffer: getItemName('TM46') } },
      { type: 'displayClose', outerWait: true }, { type: 'setFlag', flag: 'GOT_TM46' }]);
    expect(give.failCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 12 },
      { type: 'printText', program: 'SaffronGymSabrinaTM46NoRoomText', box: 'keep' }, { type: 'displayClose', outerWait: true }]);
    expect(reward.slice(5, 15)).toEqual([{ type: 'setFlag', flag: 'BADGE_6' },
      ...['channeler1', 'youngster1', 'channeler2', 'youngster2', 'channeler3', 'youngster3', 'youngster4']
        .map(npcId => ({ type: 'setTrainerBeaten', npcId } as const)),
      { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: 'SaffronGym', state: TRAINER_SCRIPT.DEFAULT }]);
    expect(hasFlag('BADGE_6')).toBe(false); // Constructing the post-battle sequence does not run it.
  });

  it('re-talk nests the whole reward while TM46 is missing, then selects post-battle advice after success', () => {
    const retry = getTextHandler('SaffronGym', 1)!(ctx(['BEAT_SABRINA']));
    expect(retry[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(retry[1]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 10, windowUp: true });
    expect(retry[retry.length - 1]).toEqual({ type: 'displayClose', outerWait: false, reload: 'full' });
    const give = retry.find(command => command.type === 'giveItem');
    if (give?.type !== 'giveItem') throw new Error('Expected nested TM46 giveItem');
    expect(give.successCommands).toContainEqual({ type: 'displayCloseInPlace', outerWait: true });
    expect(give.failCommands?.map(command => command.type)).toEqual(['displayOpen', 'printText', 'displayCloseInPlace']);
    expect(names(getTextHandler('SaffronGym', 1)!(ctx(['BEAT_SABRINA', 'GOT_TM46'])))).toEqual([
      'displayOpen', 'SaffronGymSabrinaText.PostBattleAdviceText', 'displayClose']);
  });

  it('uses Marsh Badge bit 5 and Sabrina/Saffron bindings for the Gym statue', () => {
    const event = { scriptId: 'SAFFRON_GYM_STATUES' };
    const names = { gymCityName: 'SAFFRON CITY', gymLeaderName: 'SABRINA' };
    expect(interactionDisplay(event, ctx(), { tileset: 'FACILITY', tileTwoAbove: 0 })).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText1', bindings: names,
    });
    expect(interactionDisplay(event, ctx(['BADGE_6']), { tileset: 'FACILITY', tileTwoAbove: 0 })).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText2', bindings: names,
    });
    expect(interactionDisplay(event, ctx(['BADGE_5']), { tileset: 'FACILITY', tileTwoAbove: 0 })).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText1', bindings: names,
    });
  });

  it('keeps the exact extracted text programs available', () => {
    for (const program of ['SaffronGymSabrinaText.Text', 'SaffronGymSabrinaText.ReceivedMarshBadgeText',
      'SaffronGymSabrinaText.PostBattleAdviceText', 'SaffronGymSabrinaMarshBadgeInfoText',
      'SaffronGymSabrinaReceivedTM46Text', 'SaffronGymSabrinaTM46NoRoomText',
      'SaffronGymGymGuideText.ChampInMakingText', 'SaffronGymGymGuideText.BeatSabrinaText'])
      expect(getTextProgramData().programs[program], program).toBeDefined();
  });
});
