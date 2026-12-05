import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const data = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));
const trainers = JSON.parse(readFileSync('data/trainers.json', 'utf8'));

describe('Cerulean Gym committed assets', () => {
  it('has all seven text pointers and the exact TM11 sound/end sequence', () => {
    expect(data.textPointers.CeruleanGym_TextPointers).toEqual([
      { call: 'handler' }, { call: 'handler' }, { call: 'handler' }, { call: 'handler' },
      ...['CascadeBadgeInfoText', 'ReceivedTM11Text', 'TM11NoRoomText'].map(label =>
        ({ call: 'text', program: `CeruleanGymMisty${label}` })),
    ]);
    expect(data.programs.CeruleanGymMistyReceivedTM11Text).toEqual([
      { op: 'far', program: '_CeruleanGymMistyReceivedTM11Text' },
      { op: 'sound', sound: 'get_item1' },
    ]);
    for (const name of ['CeruleanGymMistyText.PreBattleText', 'CeruleanGymMistyText.TM11ExplanationText',
      'CeruleanGymMistyReceivedCascadeBadgeText', 'CeruleanGymGymGuideText.ChampInMakingText',
      'CeruleanGymGymGuideText.BeatMistyText', 'CeruleanGymBattleText1', 'CeruleanGymEndBattleText1',
      'CeruleanGymAfterBattleText1', 'CeruleanGymBattleText2', 'CeruleanGymEndBattleText2', 'CeruleanGymAfterBattleText2']) {
      expect(data.programs[name], name).toBeDefined();
    }
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it('pins all three trainer parties and Starmie BubbleBeam', () => {
    expect(trainers.MISTY.parties[0]).toEqual([{ species: 'STARYU', level: 18 },
      { species: 'STARMIE', level: 21, moveOverrides: { 4: 'BUBBLEBEAM' } }]);
    expect(trainers.JR_TRAINER_F.parties[0]).toEqual([{ species: 'GOLDEEN', level: 19 }]);
    expect(trainers.SWIMMER.parties[0]).toEqual([{ species: 'HORSEA', level: 16 }, { species: 'SHELLDER', level: 16 }]);
  });
});

describe.skipIf(!process.env.ROM_PATH)('Cerulean Gym ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const at = (bank: number, address: number, count: number) =>
    Array.from({ length: count }, (_, i) => rom.readByte(symToOffset(bank, address) + i));

  it('matches header, seven pointer addresses, four handler opcodes and TM11 terminator', () => {
    expect(at(0x17, 0x4577, 9)).toEqual([7, 7, 5, 0x34, 0x47, 0x1a, 0x46, 0x83, 0x45]);
    expect(MAP_TEXT_PTRS.CeruleanGym).toEqual({ offset: symToOffset(0x17, 0x461a), bank: 0x17, count: 7 });
    const pointers = Array.from({ length: 7 }, (_, i) => rom.readWord(symToOffset(0x17, 0x461a) + 2 * i));
    expect(pointers).toEqual([0x4641, 0x46ad, 0x46c6, 0x46df, 0x4698, 0x469d, 0x46a3]);
    expect(pointers.slice(0, 4).map(p => rom.readByte(symToOffset(0x17, p)))).toEqual([8, 8, 8, 8]);
    expect(at(0x17, 0x469d, 6)).toEqual([0x17, 0xd6, 0x73, 0x2a, 0x0b, 0x50]);
    expect(at(0x17, 0x4628, 1)).toEqual([2]); // two trainer headers
  });

  it('re-extracts the Gym map and every text program from the ROM', () => {
    expect(extractMap(rom, 'CeruleanGym', readItemNames(rom), readTrainerClassNames(rom)))
      .toEqual(JSON.parse(readFileSync('data/maps/CeruleanGym.json', 'utf8')));
    expect(extractTextPrograms(rom)).toEqual(data);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['CeruleanGymMistyReceivedTM11Text', 0x17, 0x469d, true]);
  });
});
