import { beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: {
  getItem: () => null, setItem() {}, removeItem() {},
} }));
import { readFileSync } from 'node:fs';
import { Bag } from '../items';
import type { TextProgramsFile } from '../rom/extractors/text_programs';
import type { ScriptCommand } from '../script/types';
import { interactionDisplay } from './hidden_events';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import './saffron';
import './small_text_handlers';

const flags = new Set<string>();
const programs = (JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile).programs;
const ctx = (bag = new Bag()): TextHandlerContext => ({
  hasFlag: flag => flags.has(flag), bag, ownedCount: 0, facing: 'left', step: { x: 29, y: 30 }, party: [],
});
const printed = (commands: ScriptCommand[]) => commands.flatMap(command =>
  command.type === 'printText' ? [{ program: command.program, box: command.box, bindings: command.bindings }] : []);

beforeEach(() => { flags.clear(); });

it('uses each Pokémon child string once, keeps the display open, then cries with the ROM species', () => {
  const cases = [
    ['SaffronCity', 12, '_SaffronCityPidgeotText', 0x97, 'PIDGEOT'],
    ['SaffronPidgeyHouse', 2, '_SaffronPidgeyHousePidgeyText', 0x24, 'PIDGEY'],
  ] as const;
  for (const [map, textId, child, species, romSpecies] of cases) {
    const handler = getTextHandler(map, textId);
    expect(handler, `${map}:${textId} registered`).toBeDefined();
    const commands = handler!(ctx());
    expect(printed(commands)).toEqual([{ program: child, box: 'keep', bindings: undefined }]);
    expect(commands.filter(command => command.type === 'playCry')).toEqual([{ type: 'playCry', species }]);
    expect(commands.filter(command => command.type === 'displayOpen' || command.type === 'displayClose').map(command => command.type))
      .toEqual(['displayOpen', 'displayClose']);
    const source = programs[map === 'SaffronCity' ? 'SaffronCityPidgeotText' : 'SaffronPidgeyHousePidgeyText'];
    expect(source?.filter(op => op.op === 'cry').map(op => op.species)).toEqual(map === 'SaffronCity' ? [romSpecies] : []);
    expect(programs[child]?.some(op => op.op === 'cry')).toBe(false);
  }
});

it('keeps Mr Psychic’s TM29 prompt, success receipt then flag, full-bag retry, and explanation branches', () => {
  const handler = getTextHandler('MrPsychicsHouse', 1);
  expect(handler).toBeDefined();
  const commands = handler!(ctx());
  expect(printed(commands).map(row => row.program)).toEqual(['MrPsychicsHouseMrPsychicText.YouWantedThisText']);
  const gift = commands.find(command => command.type === 'giveItem');
  expect(gift).toMatchObject({
    type: 'giveItem', itemId: 'TM29', count: 1,
    successCommands: [
      { type: 'printText', program: 'MrPsychicsHouseMrPsychicText.ReceivedTM29Text', bindings: { stringBuffer: 'TM29' } },
      { type: 'setFlag', flag: 'GOT_TM29' },
    ],
    failCommands: [{ type: 'printText', program: 'MrPsychicsHouseMrPsychicText.TM29NoRoomText' }],
  });
  expect(programs['MrPsychicsHouseMrPsychicText.ReceivedTM29Text'])
    .toContainEqual({ op: 'sound', sound: 'get_item1' });
  flags.add('GOT_TM29');
  expect(printed(handler!(ctx())).map(row => row.program)).toEqual(['MrPsychicsHouseMrPsychicText.TM29ExplanationText']);
});

it('selects both bench lines from EVENT_BEAT_SILPH_CO_GIOVANNI in a new box', () => {
  const interaction = { scriptId: 'SAFFRON_POKECENTER_BENCH_GUY' };
  const shelf = { tileset: 'POKECENTER', tileTwoAbove: 0 };
  const before = interactionDisplay(interaction, ctx(), shelf);
  expect(before && printed(before)).toEqual([{ program: 'SaffronCityPokecenterBenchGuyText1', box: 'new', bindings: undefined }]);
  flags.add('EVENT_BEAT_SILPH_CO_GIOVANNI');
  const after = interactionDisplay(interaction, ctx(), shelf);
  expect(after && printed(after)).toEqual([{ program: 'SaffronCityPokecenterBenchGuyText2', box: 'new', bindings: undefined }]);
  expect(getTextHandler('SaffronPokecenter', 5)?.(ctx())).toContainEqual({ type: 'playCry', species: 0x28 });
});
