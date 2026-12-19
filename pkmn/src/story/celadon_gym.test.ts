import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptCommand } from '../script/types';
import { hasFlag, clearFlag, setMapScript } from '../events';
import { Bag } from '../items';
import { getTextProgramData, loadTextPrograms } from '../text/program_data';
import { TRAINER_MAPS, TRAINER_SCRIPT } from '../overworld/map_trainers';
import { interactionDisplay } from './hidden_events';
import { getTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { celadonGymErikaPostBattle } from './celadon_gym';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));

const printNames = (commands: ScriptCommand[]) => commands.map(command => command.type === 'printText' ? command.program : command.type);
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: flag => flags.includes(flag), bag: new Bag(),
  ownedCount: 0, facing: 'up', step: { x: 4, y: 4 }, party: [] });
const flags = ['BEAT_ERIKA', 'GOT_TM21', 'BADGE_4'];

beforeAll(async () => { await loadTextPrograms(); });
beforeEach(() => { for (const flag of flags) clearFlag(flag); setMapScript('CeladonGym', TRAINER_SCRIPT.DEFAULT); setJoyIgnore('none'); });
afterEach(() => { for (const flag of flags) clearFlag(flag); setMapScript('CeladonGym', TRAINER_SCRIPT.DEFAULT); setJoyIgnore('none'); vi.restoreAllMocks(); });

describe('Celadon Gym text and reward scripts', () => {
  it("routes the eight object texts and Erika's pre-battle to the expected handlers", () => {
    expect(TRAINER_MAPS.has('CeladonGym')).toBe(true);
    const handler = getTextHandler('CeladonGym', 1)!;
    const before = handler(ctx());
    expect(printNames(before)).toEqual(['displayOpen', 'CeladonGymErikaText.PreBattleText', 'callback', 'setMapScript', 'displayClose', 'startBattle']);
    expect(before[3]).toEqual({ type: 'setMapScript', map: 'CeladonGym', state: TRAINER_SCRIPT.ERIKA_POST_BATTLE });
    expect(before[5]).toEqual({ type: 'startBattle', trainerClass: 'ERIKA', partyIndex: 0, gymLeaderNo: 4,
      endBattleLabels: { win: 'CeladonGymErikaReceivedRainbowBadgeText', lose: 'CeladonGymErikaReceivedRainbowBadgeText' } });
    expect(getTextProgramData().programs['CeladonGymErikaText.PreBattleText']).toBeDefined();
  });

  it('orders the badge info and BEAT_ERIKA before TM21, then awards badge and all seven trainer IDs', () => {
    const reward = celadonGymErikaPostBattle();
    expect(joyIgnore()).toBe('dpad');
    expect(printNames(reward)).toEqual(['displayOpen', 'CeladonGymRainbowBadgeInfoText', 'displayClose', 'setFlag', 'giveItem',
      'setFlag', 'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten',
      'setTrainerBeaten', 'setTrainerBeaten', 'joyIgnore', 'setMapScript', 'overworldLoop']);
    expect(reward[0]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 9 });
    expect(reward[1]).toEqual({ type: 'printText', program: 'CeladonGymRainbowBadgeInfoText', box: 'keep' });
    expect(reward[3]).toEqual({ type: 'setFlag', flag: 'BEAT_ERIKA' });
    const give = reward[4];
    if (give.type !== 'giveItem') throw new Error('Expected TM21 giveItem');
    expect(give.itemId).toBe('TM21');
    expect(give.successCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 10 },
      { type: 'printText', program: 'CeladonGymReceivedTM21Text', box: 'keep', bindings: { stringBuffer: 'TM21' } },
      { type: 'displayClose', outerWait: true }, { type: 'setFlag', flag: 'GOT_TM21' }]);
    expect(give.failCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 11 },
      { type: 'printText', program: 'CeladonGymTM21NoRoomText', box: 'keep' }, { type: 'displayClose', outerWait: true }]);
    expect(reward.slice(5, 16)).toEqual([{ type: 'setFlag', flag: 'BADGE_4' },
      ...['cooltrainer_f1', 'beauty1', 'cooltrainer_f2', 'beauty2', 'cooltrainer_f3', 'beauty3', 'cooltrainer_f4']
        .map(npcId => ({ type: 'setTrainerBeaten', npcId } as const)),
      { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: 'CeladonGym', state: TRAINER_SCRIPT.DEFAULT },
      { type: 'overworldLoop', resumeInput: true }]);
    expect(hasFlag('BADGE_4')).toBe(false); // building the script does not apply it
  });

  it('re-talk repeats the full reward after a no-room result, while GOT_TM21 selects Erika advice', () => {
    const retry = getTextHandler('CeladonGym', 1)!(ctx(['BEAT_ERIKA']));
    expect(retry[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(retry[1]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 9, windowUp: true });
    expect(retry[2]).toMatchObject({ type: 'printText', program: 'CeladonGymRainbowBadgeInfoText' });
    expect(retry[retry.length - 1]).toEqual({ type: 'displayClose', outerWait: false, reload: 'full' });
    expect(retry.find(command => command.type === 'giveItem')).toMatchObject({ itemId: 'TM21' });
    expect(printNames(getTextHandler('CeladonGym', 1)!(ctx(['BEAT_ERIKA', 'GOT_TM21']))))
      .toEqual(['displayOpen', 'CeladonGymErikaPostBattleAdviceText', 'displayClose']);
  });

  it('statues choose BADGE_4 for Erika and bind the correct city and leader names', () => {
    expect(interactionDisplay({ scriptId: 'CELADON_GYM_STATUES' }, ctx(), { tileset: 'GYM', tileTwoAbove: 0 }))
      .toContainEqual({ type: 'printText', box: 'keep', program: 'GymStatueText1',
        bindings: { gymCityName: 'CELADON CITY', gymLeaderName: 'ERIKA' } });
    expect(interactionDisplay({ scriptId: 'CELADON_GYM_STATUES' }, ctx(['BADGE_4']), { tileset: 'GYM', tileTwoAbove: 0 }))
      .toContainEqual({ type: 'printText', box: 'keep', program: 'GymStatueText2',
        bindings: { gymCityName: 'CELADON CITY', gymLeaderName: 'ERIKA' } });
    expect(interactionDisplay({ scriptId: 'CELADON_GYM_STATUES' }, ctx(['BADGE_3']), { tileset: 'GYM', tileTwoAbove: 0 }))
      .toContainEqual({ type: 'printText', box: 'keep', program: 'GymStatueText1',
        bindings: { gymCityName: 'CELADON CITY', gymLeaderName: 'ERIKA' } });
  });

});
