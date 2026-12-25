import { beforeEach, expect, it } from 'vitest';
import { getStatusFlags1, restoreStatusFlags1 } from '../events';
import { getItemName } from '../items';
import { getTextHandler } from './text_handlers';
import {
  BIT_GOT_GOOD_ROD, fuchsiaFossilSign, fuchsiaGoodRodHouseFishingGuruText, fuchsiaPokemonSign,
} from './fuchsia';

const printed = (commands: ReturnType<typeof fuchsiaGoodRodHouseFishingGuruText>) =>
  commands.filter(command => command.type === 'printText').map(command => command.program);

beforeEach(() => restoreStatusFlags1(0));

it('registers Fuchsia display and fossil handlers and maps the five display signs to their ROM species', () => {
  const species = new Map([[19, 0x28], [20, 0x06], [21, 0x02], [22, 0x25], [23, 0x13]]);
  for (const [textId, dexSpecies] of species) {
    expect(getTextHandler('FuchsiaCity', textId)).toBeDefined();
    const commands = fuchsiaPokemonSign(textId);
    expect(commands).toContainEqual({ type: 'printText', program: [
      'FuchsiaCityChanseySignText.Text', 'FuchsiaCityVoltorbSignText.Text',
      'FuchsiaCityKangaskhanSignText.Text', 'FuchsiaCitySlowpokeSignText.Text',
      'FuchsiaCityLaprasSignText.Text',
    ][textId - 19] });
    expect(commands).toContainEqual({ type: 'displayPokedex', species: dexSpecies });
    expect(commands[commands.length - 1]).toEqual({ type: 'displayClose', outerWait: false });
  }
  expect(getTextHandler('FuchsiaCity', 24)).toBeDefined();
  expect(() => fuchsiaPokemonSign(24)).toThrow('no Pokédex sign');
});

it('keeps DOME→OMANYTE, HELIX→KABUTO, and the no-fossil text without a page', () => {
  const flags = new Set<string>();
  const read = () => fuchsiaFossilSign({ hasFlag: flag => flags.has(flag) });
  expect(printed(read())).toEqual(['FuchsiaCityFossilSignText.UndeterminedText']);
  expect(read().some(command => command.type === 'displayPokedex')).toBe(false);

  flags.add('GOT_HELIX_FOSSIL');
  expect(printed(read())).toEqual(['FuchsiaCityFossilSignText.KabutoText']);
  expect(read()).toContainEqual({ type: 'displayPokedex', species: 0x5a });

  flags.add('GOT_DOME_FOSSIL');
  expect(printed(read())).toEqual(['FuchsiaCityFossilSignText.OmanyteText']);
  expect(read()).toContainEqual({ type: 'displayPokedex', species: 0x62 });
});

it('matches BIT_GOT_GOOD_ROD and only saves it after a successful GOOD ROD give', () => {
  expect(BIT_GOT_GOOD_ROD).toBe(4); // constants/ram_constants.asm
  const initial = fuchsiaGoodRodHouseFishingGuruText();
  expect(printed(initial)).toEqual(['FuchsiaGoodRodHouseFishingGuruText.Text']);
  const choice = initial.find(command => command.type === 'yesNoChoice');
  expect(choice?.type).toBe('yesNoChoice');
  if (choice?.type !== 'yesNoChoice') throw new Error('missing Fishing Guru YES/NO');
  expect(printed(choice.no)).toEqual(['FuchsiaGoodRodHouseFishingGuruText.ThatsSoDisappointingText']);
  expect(getStatusFlags1()).toBe(0);

  const gift = choice.yes.find(command => command.type === 'giveItem');
  expect(gift?.type).toBe('giveItem');
  if (gift?.type !== 'giveItem') throw new Error('missing GiveItem GOOD_ROD');
  const successCommands = gift.successCommands;
  if (!successCommands) throw new Error('GOOD ROD GiveItem missing success commands');
  expect([gift.itemId, gift.count]).toEqual(['GOOD_ROD', 1]);
  expect(gift.failCommands).toEqual([{ type: 'printText', program: 'FuchsiaGoodRodHouseFishingGuruText.NoRoomText' }]);
  expect(printed(successCommands)).toEqual(['FuchsiaGoodRodHouseFishingGuruText.ReceivedGoodRodText']);
  const receipt = successCommands.find(command => command.type === 'printText');
  expect(receipt).toMatchObject({ bindings: { stringBuffer: getItemName('GOOD_ROD') } });
  expect(getStatusFlags1()).toBe(0);
  const setBit = successCommands.find(command => command.type === 'callback');
  expect(setBit?.type).toBe('callback');
  if (setBit?.type === 'callback') setBit.fn();
  expect(getStatusFlags1()).toBe(1 << BIT_GOT_GOOD_ROD);

  const repeat = fuchsiaGoodRodHouseFishingGuruText();
  expect(printed(repeat)).toEqual(['FuchsiaGoodRodHouseFishingGuruText.HowAreTheFishText']);
  expect(repeat.some(command => command.type === 'giveItem' || command.type === 'yesNoChoice')).toBe(false);
});
