import { beforeEach, expect, it } from 'vitest';
import { getItemName } from '../items';
import { getStatusFlags1, isStatusFlag1Set, restoreStatusFlags1 } from '../events';
import type { ScriptCommand } from '../script/types';
import { getTextHandler } from './text_handlers';
import {
  BIT_GOT_SUPER_ROD, ROUTE_12_SUPER_ROD_HOUSE, ROUTE_12_SUPER_ROD_HOUSE_GURU_TEXT,
  route12SuperRodHouseFishingGuruText,
} from './route12_super_rod_house';

const printed = (commands: ScriptCommand[]) => commands.filter((command): command is Extract<ScriptCommand, { type: 'printText' }> =>
  command.type === 'printText').map(command => command.program);

beforeEach(() => restoreStatusFlags1(0));

it('registers the brother and asks before the initial YES/NO choice', () => {
  expect(getTextHandler(ROUTE_12_SUPER_ROD_HOUSE, ROUTE_12_SUPER_ROD_HOUSE_GURU_TEXT))
    .toBe(route12SuperRodHouseFishingGuruText);
  const commands = route12SuperRodHouseFishingGuruText();
  expect(printed(commands)).toEqual(['Route12SuperRodHouseFishingGuruText.DoYouLikeToFishText']);
  const choice = commands.find(command => command.type === 'yesNoChoice');
  if (choice?.type !== 'yesNoChoice') throw new Error('the brother has no YES/NO choice');
  expect(printed(choice.no)).toEqual(['Route12SuperRodHouseFishingGuruText.ThatsDisappointingText']);
  expect(choice.no.some(command => command.type === 'giveItem' || command.type === 'callback')).toBe(false);
  expect(BIT_GOT_SUPER_ROD).toBe(5);
  expect(getStatusFlags1()).toBe(0);
});

it('gives one SUPER ROD, sets bit 5 before the received text, and keeps the bag-full bit clear', () => {
  const commands = route12SuperRodHouseFishingGuruText();
  const choice = commands.find(command => command.type === 'yesNoChoice');
  if (choice?.type !== 'yesNoChoice') throw new Error('the brother has no YES/NO choice');
  const gift = choice.yes[0];
  if (gift?.type !== 'giveItem') throw new Error('the YES branch does not give an item');
  expect([gift.itemId, gift.count]).toEqual(['SUPER_ROD', 1]);
  expect(gift.successCommands?.map(command => command.type)).toEqual(['callback', 'printText']);
  expect(gift.successCommands?.[1]).toEqual({ type: 'printText',
    program: 'Route12SuperRodHouseFishingGuruText.ReceivedSuperRodText',
    bindings: { stringBuffer: getItemName('SUPER_ROD') } });
  expect(gift.failCommands?.map(command => command.type)).toContain('printText');
  expect(printed(gift.failCommands ?? [])).toEqual(['Route12SuperRodHouseFishingGuruText.NoRoomText']);
  expect(isStatusFlag1Set(BIT_GOT_SUPER_ROD)).toBe(false);
  const setBit = gift.successCommands?.[0];
  if (setBit?.type !== 'callback') throw new Error('successful insertion must set the status bit first');
  setBit.fn();
  expect(getStatusFlags1()).toBe(1 << 5);
});

it('uses the repeat fishing text without another question or gift once bit 5 is set', () => {
  restoreStatusFlags1(1 << BIT_GOT_SUPER_ROD);
  const commands = route12SuperRodHouseFishingGuruText();
  expect(printed(commands)).toEqual(['Route12SuperRodHouseFishingGuruText.TryFishingText']);
  expect(commands.some(command => command.type === 'yesNoChoice' || command.type === 'giveItem')).toBe(false);
});
