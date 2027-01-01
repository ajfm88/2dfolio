import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import type { ScriptCommand } from '../script/types';
import type { Npc } from '../overworld/npc';
import { Bag, getItemName } from '../items';
import { getTextProgramData, loadTextPrograms } from '../text/program_data';
import { getTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import * as audio from '../audio';
import { CINNABAR_GYM_SCRIPT, cinnabarGymBlainePostBattle, cinnabarQuizScript, gymVars, resetCinnabarGymVars } from './cinnabar_gym';

// H2 checkpoint-04 (note 428 §24): the shape of Blaine's scripts, as the other gyms' story tests pin theirs.
const names = (commands: ScriptCommand[]) => commands.map(command =>
  command.type === 'printText' ? command.program : command.type);
const people = new Map<string, Npc>();
const person = (id: string): Npc => { if (!people.has(id)) people.set(id, { data: { id } } as unknown as Npc); return people.get(id)!; };
const mapLoaded1 = vi.fn();
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: flag => flags.includes(flag), bag: new Bag(),
  ownedCount: 0, facing: 'up', step: { x: 3, y: 4 }, party: [], findNpc: person, onMapLoaded1: mapLoaded1 });
const say = (textId: number, flags: string[] = []) => getTextHandler('CinnabarGym', textId)!(ctx(flags));

beforeAll(async () => { await loadTextPrograms(); });
beforeEach(() => { resetCinnabarGymVars(); mapLoaded1.mockClear(); });
afterEach(() => { resetCinnabarGymVars(); vi.restoreAllMocks(); });

describe('Cinnabar Gym story scripts', () => {
  it('starts Blaine as Gym leader 7, with no music of his own before the closing press', () => {
    const before = say(1);
    expect(names(before)).toEqual(['displayOpen', 'CinnabarGymBlaineText.PreBattleText', 'setMapScript', 'displayClose', 'startBattle']);
    expect(before[2]).toEqual({ type: 'setMapScript', map: 'CinnabarGym', state: CINNABAR_GYM_SCRIPT.BLAINE_POST_BATTLE });
    const end = 'CinnabarGymBlaineText.ReceivedVolcanoBadgeText';
    expect(before[4]).toEqual({ type: 'startBattle', trainerClass: 'BLAINE', partyIndex: 0, gymLeaderNo: 7,
      endBattleLabels: { win: end, lose: end }, engaged: person('blaine') });
  });

  it('stops the music before the meeting music at every trainer', () => {
    for (let textId = 2; textId <= 8; textId++) {
      const stop = vi.spyOn(audio, 'stopMusic').mockImplementation(() => {});
      const play = vi.spyOn(audio, 'playMusic').mockImplementation(async () => {});
      gymVars.wrongAnswer = true;
      const callback = say(textId).find(command => command.type === 'callback');
      if (callback?.type !== 'callback') throw new Error(`trainer ${textId - 1} has no music callback`);
      callback.fn();
      expect([stop.mock.calls.length, play.mock.calls], `trainer ${textId - 1}`).toEqual([1, [['meetmaletrainer']]]);
      expect(stop.mock.invocationCallOrder[0]).toBeLessThan(play.mock.invocationCallOrder[0]!);
      expect(gymVars.trainer).toBe(textId);
      vi.restoreAllMocks();
    }
  });

  it('orders the badge text, BEAT_BLAINE, TM38 either way, the badge, the seven trainers and the map bit', () => {
    const reward = cinnabarGymBlainePostBattle(mapLoaded1);
    expect(names(reward)).toEqual(['displayOpen', 'CinnabarGymBlaineVolcanoBadgeInfoText', 'displayClose', 'setFlag', 'giveItem',
      'setFlag', ...Array(7).fill('setFlag'), 'callback', 'joyIgnore', 'setMapScript', 'overworldLoop']);
    expect(reward[0]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 10 });
    expect(reward[2]).toEqual({ type: 'displayClose', outerWait: true });
    expect(reward[3]).toEqual({ type: 'setFlag', flag: 'BEAT_BLAINE' });
    const give = reward[4]!;
    if (give.type !== 'giveItem') throw new Error('Expected TM38 giveItem');
    expect(give.itemId).toBe('TM38');
    expect(give.successCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 11 },
      { type: 'printText', program: 'CinnabarGymBlaineReceivedTM38Text', box: 'keep', bindings: { stringBuffer: getItemName('TM38') } },
      { type: 'displayClose', outerWait: true }, { type: 'setFlag', flag: 'GOT_TM38' }]);
    expect(give.failCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 12 },
      { type: 'printText', program: 'CinnabarGymBlaineTM38NoRoomText', box: 'keep' }, { type: 'displayClose', outerWait: true }]);
    expect(reward.slice(5, 13)).toEqual([{ type: 'setFlag', flag: 'BADGE_7' },
      ...[0, 1, 2, 3, 4, 5, 6].map(n => ({ type: 'setFlag', flag: `EVENT_BEAT_CINNABAR_GYM_TRAINER_${n}` }))]);
    expect(reward.slice(14)).toEqual([{ type: 'joyIgnore', mask: 'none' },
      { type: 'setMapScript', map: 'CinnabarGym', state: CINNABAR_GYM_SCRIPT.DEFAULT }, { type: 'overworldLoop', resumeInput: true }]);
    expect(mapLoaded1).not.toHaveBeenCalled(); // Building the sequence does not run it.
  });

  it('nests the whole reward in his open box while TM38 is missing', () => {
    const retry = say(1, ['BEAT_BLAINE']);
    expect(retry[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(retry[1]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 10, windowUp: true });
    expect(retry[retry.length - 1]).toEqual({ type: 'displayClose', outerWait: false, reload: 'full' });
    const give = retry.find(command => command.type === 'giveItem');
    if (give?.type !== 'giveItem') throw new Error('Expected nested TM38 giveItem');
    expect(give.successCommands).toContainEqual({ type: 'displayCloseInPlace', outerWait: true });
    expect(give.failCommands?.map(command => command.type)).toEqual(['displayOpen', 'printText', 'displayCloseInPlace']);
    expect(names(say(1, ['BEAT_BLAINE', 'GOT_TM38']))).toEqual(['displayOpen', 'CinnabarGymBlaineText.PostBattleAdviceText', 'displayClose']);
  });

  it('reaches every text program that was extracted for the Gym, and no other', () => {
    const programs = getTextProgramData().programs;
    const used = new Set<string>();
    /** Every program under a command: the branches of an answer or an item, what is built later, and a battle's end texts. */
    const collect = (commands: ScriptCommand[]): void => {
      for (const command of commands) {
        if (command.type === 'printText') used.add(command.program!);
        else if (command.type === 'yesNoChoice') { collect(command.yes); collect(command.no); }
        else if (command.type === 'giveItem') { collect(command.successCommands ?? []); collect(command.failCommands ?? []); }
        else if (command.type === 'expand') collect(command.build());
        else if (command.type === 'startBattle') for (const label of Object.values(command.endBattleLabels ?? {})) used.add(label);
      }
    };
    for (const script of [say(1), say(1, ['BEAT_BLAINE']), say(1, ['BEAT_BLAINE', 'GOT_TM38']), say(9), say(9, ['BEAT_BLAINE']),
      cinnabarGymBlainePostBattle(mapLoaded1), ...[1, 2, 3, 4, 5, 6].map(gate => cinnabarQuizScript(ctx(), gate)),
      ...[2, 3, 4, 5, 6, 7, 8].flatMap(textId => [say(textId), say(textId, [`EVENT_BEAT_CINNABAR_GYM_TRAINER_${textId - 2}`]),
        say(textId, [`EVENT_CINNABAR_GYM_GATE${textId - 2}_UNLOCKED`])])]) collect(script);
    expect([...used].sort()).toEqual(Object.keys(programs).filter(name => /^Cinnabar(Gym|Quiz)/.test(name)).sort());
    expect(used.size).toBe(45);
  });
});
