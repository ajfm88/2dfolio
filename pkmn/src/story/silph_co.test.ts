import { beforeAll, beforeEach, expect, it } from 'vitest';
import { Bag, BAG_ITEM_CAPACITY } from '../items';
import { restoreFlags } from '../events';
import type { ScriptCommand } from '../script/types';
import { getTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { getTextProgramData, loadTextPrograms } from '../text/program_data';
import './silph_co';

const ctx = (...flags: string[]): TextHandlerContext => ({
  hasFlag: flag => flags.includes(flag), bag: new Bag(), ownedCount: 1, facing: 'up', step: { x: 10, y: 2 }, party: [],
});
const all = (commands: ScriptCommand[]): ScriptCommand[] => commands.flatMap(command => [command,
  ...(command.type === 'giveItem' ? [...all(command.successCommands ?? []), ...all(command.failCommands ?? [])] : [])]);
const prints = (commands: ScriptCommand[]) => all(commands).filter(command => command.type === 'printText')
  .map(command => command.type === 'printText' ? [command.program, command.bindings] : []);

beforeAll(async () => { await loadTextPrograms(); });
beforeEach(() => restoreFlags([]));

it('selects each worker text from EVENT_BEAT_SILPH_CO_GIOVANNI', () => {
  const cases = [
    ['SilphCo3F', 'SilphCo3FSilphWorkerMText.WhatShouldIDoText', 'SilphCo3FSilphWorkerMText.YouSavedUsText'],
    ['SilphCo4F', 'SilphCo4FSilphWorkerMText.ImHidingText', 'SilphCo4FSilphWorkerMText.TeamRocketIsGoneText'],
    ['SilphCo5F', 'SilphCo5FSilphWorkerMText.ThatsYouRightText', 'SilphCo5FSilphWorkerMText.YoureOurHeroText'],
  ] as const;
  for (const [map, before, after] of cases) {
    expect(prints(getTextHandler(map, 1)!(ctx()))).toEqual([[before, undefined]]);
    expect(prints(getTextHandler(map, 1)!(ctx('EVENT_BEAT_SILPH_CO_GIOVANNI')))).toEqual([[after, undefined]]);
  }
});

it('offers TM36 once, sets GOT_TM36 before the received text, and leaves a full bag retryable', () => {
  const handler = getTextHandler('SilphCo2F', 1)!;
  const first = handler(ctx());
  const take = first.find(command => command.type === 'giveItem');
  expect(prints(first)).toEqual([['SilphCo2FSilphWorkerFText.PleaseTakeThisText', undefined],
    ['SilphCo2FSilphWorkerFText.ReceivedTM36Text', { stringBuffer: 'TM36' }],
    ['SilphCo2FSilphWorkerFText.TM36NoRoomText', undefined]]);
  expect(take).toMatchObject({ type: 'giveItem', itemId: 'TM36', count: 1 });
  if (take?.type !== 'giveItem') throw new Error('TM36 offer missing');
  expect(take.successCommands).toEqual([
    { type: 'setFlag', flag: 'GOT_TM36' },
    { type: 'printText', program: 'SilphCo2FSilphWorkerFText.ReceivedTM36Text', bindings: { stringBuffer: 'TM36' } },
  ]);
  expect(take.failCommands).toEqual([{ type: 'printText', program: 'SilphCo2FSilphWorkerFText.TM36NoRoomText' }]);
  expect(getTextProgramData().programs['SilphCo2FSilphWorkerFText.ReceivedTM36Text']).toEqual([
    { op: 'far', program: '_SilphCo2FSilphWorkerFReceivedTM36Text' }, { op: 'sound', sound: 'get_item1' },
  ]);
  const please = getTextProgramData().programs['SilphCo2FSilphWorkerFText.PleaseTakeThisText'];
  expect(please).toEqual([{ op: 'far', program: 'SilphCo2FSilphWorkerFPleaseTakeThisText' }]);
  expect(getTextProgramData().programs.SilphCo2FSilphWorkerFPleaseTakeThisText
    .some(op => op.op === 'text' && op.text.endsWith('<PROMPT>'))).toBe(true);

  const full = new Bag(); full.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, index) => ({ id: `ITEM_${index}`, count: 1 }));
  const fullCommands = getTextHandler('SilphCo2F', 1)!({ ...ctx(), bag: full });
  expect(fullCommands.find(command => command.type === 'giveItem')).toMatchObject({
    type: 'giveItem', failCommands: [{ type: 'printText', program: 'SilphCo2FSilphWorkerFText.TM36NoRoomText' }],
  });
  expect(getTextHandler('SilphCo2F', 1)!(ctx('GOT_TM36')).filter(command => command.type === 'printText'))
    .toEqual([{ type: 'printText', program: 'SilphCo2FSilphWorkerFText.TM36ExplanationText' }]);
});
