import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';

const data = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));
const trainers = JSON.parse(readFileSync('data/trainers.json', 'utf8'));

describe('Route 25 and Bill committed assets', () => {
  it('has both exact pointer tables and all Bill subtext roots', () => {
    expect(data.textPointers.Route25_TextPointers).toEqual([
      ...Array.from({ length: 10 }, () => ({ call: 'handler' })),
      { call: 'text', program: 'Route25BillSignText' },
    ]);
    expect(data.textPointers.BillsHouse_TextPointers).toEqual([
      { call: 'handler' }, { call: 'handler' },
      { call: 'printText', program: 'BillsHousePrintBillCheckOutMyRarePokemonText.text' },
      { call: 'text', program: 'BillsHouseBillDontLeaveText' },
    ]);
    for (const name of ['ImNotAPokemonText', 'UseSeparationSystemText', 'NoYouGottaHelpText'])
      expect(data.programs[`BillsHousePrintBillPokemonText.${name}`]).toBeDefined();
    for (const name of ['ThankYouText', 'SSTicketReceivedText', 'SSTicketNoRoomText', 'WhyDontYouGoInsteadOfMeText'])
      expect(data.programs[`BillsHousePrintBillSSTicketText.${name}`]).toBeDefined();
    expect(data.programs['BillsHousePrintBillCheckOutMyRarePokemonText.text']).toBeDefined();
    for (const name of ['BillsHouseMonitorText', 'BillsHouseInitiatedText', 'BillsHousePokemonListText1',
      'BillsHousePokemonListText2', 'BillsHouseBillDontLeaveText']) expect(data.programs[name]).toBeDefined();
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it('pins Bill opcodes, endings, ticket sound, and unused text 4', () => {
    const far = (name: string, child: string) => expect(data.programs[name][0]).toEqual({ op: 'far', program: child });
    far('BillsHousePrintBillPokemonText.ImNotAPokemonText', '_BillsHouseBillImNotAPokemonText');
    far('BillsHousePrintBillPokemonText.UseSeparationSystemText', '_BillsHouseBillUseSeparationSystemText');
    far('BillsHousePrintBillPokemonText.NoYouGottaHelpText', '_BillsHouseBillNoYouGottaHelpText');
    expect(data.programs['BillsHousePrintBillSSTicketText.SSTicketReceivedText']).toEqual([
      { op: 'far', program: '_SSTicketReceivedText' }, { op: 'sound', sound: 'get_key_item' }, { op: 'promptButton' },
    ]);
    expect(data.programs.BillsHouseInitiatedText).toEqual([
      { op: 'far', program: '_BillsHouseInitiatedText' }, { op: 'promptButton' }, { op: 'asm' },
    ]);
    for (const name of ['_BillsHouseBillImNotAPokemonText', '_BillsHouseBillUseSeparationSystemText',
      '_SSTicketNoRoomText', '_BillsHouseBillWhyDontYouGoInsteadOfMeText',
      '_BillsHouseBillCheckOutMyRarePokemonText', '_BillsHouseBillDontLeaveText', '_BillsHouseMonitorText'])
      expect(data.programs[name].at(-1)).toMatchObject({ op: 'text', text: expect.stringMatching(/<DONE>$/) });
    for (const name of ['_BillsHouseBillNoYouGottaHelpText', '_BillsHouseBillThankYouText'])
      expect(data.programs[name].at(-1)).toMatchObject({ op: 'text', text: expect.stringMatching(/<PROMPT>$/) });
    const house = JSON.parse(readFileSync('data/maps/BillsHouse.json', 'utf8'));
    expect(house.npcs.map((n: { textId: number }) => n.textId)).toEqual([1, 2, 3]);
  });

  it('pins the nine parties, including the shared Jr. Trainer row', () => {
    const party = (kind: string, index: number) => trainers[kind].parties[index];
    expect(party('YOUNGSTER', 4)).toEqual([{ species: 'RATTATA', level: 15 }, { species: 'SPEAROW', level: 15 }]);
    expect(party('YOUNGSTER', 5)).toEqual([{ species: 'SLOWPOKE', level: 17 }]);
    expect(party('JR_TRAINER_M', 1)).toEqual([{ species: 'RATTATA', level: 14 }, { species: 'EKANS', level: 14 }]);
    expect(party('LASS', 8)).toEqual([{ species: 'NIDORAN_M', level: 15 }, { species: 'NIDORAN_F', level: 15 }]);
    expect(party('YOUNGSTER', 6)).toEqual([{ species: 'EKANS', level: 14 }, { species: 'SANDSHREW', level: 14 }]);
    expect(party('LASS', 9)).toEqual([{ species: 'ODDISH', level: 13 }, { species: 'PIDGEY', level: 13 }, { species: 'ODDISH', level: 13 }]);
    expect(party('HIKER', 1)).toEqual([{ species: 'MACHOP', level: 15 }, { species: 'GEODUDE', level: 15 }]);
    expect(party('HIKER', 2)).toEqual([{ species: 'GEODUDE', level: 13 }, { species: 'GEODUDE', level: 13 },
      { species: 'MACHOP', level: 13 }, { species: 'GEODUDE', level: 13 }]);
    expect(party('HIKER', 3)).toEqual([{ species: 'ONIX', level: 17 }]);
  });
});

describe.skipIf(!process.env.ROM_PATH)('Route 25 and Bill ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const at = (bank: number, address: number, count: number) =>
    Array.from({ length: count }, (_, i) => rom.readByte(symToOffset(bank, address) + i));
  it('pins both header and pointer addresses plus the ticket opcode sequence', () => {
    expect(MAP_TEXT_PTRS.Route25).toEqual({ offset: symToOffset(0x14, 0x5663), bank: 0x14, count: 11 });
    expect(MAP_TEXT_PTRS.BillsHouse).toEqual({ offset: symToOffset(0x07, 0x6247), bank: 0x07, count: 4 });
    expect(Array.from({ length: 11 }, (_, i) => rom.readWord(symToOffset(0x14, 0x5663) + i * 2)))
      .toEqual([0x56e6, 0x56f0, 0x56fa, 0x5704, 0x570e, 0x5718, 0x5722, 0x572c, 0x5736, 0x23ef, 0x57c7]);
    expect(Array.from({ length: 4 }, (_, i) => rom.readWord(symToOffset(0x07, 0x6247) + i * 2)))
      .toEqual([0x6254, 0x6260, 0x626c, 0x624f]);
    expect(at(0x3c, 0x6491, 7)).toEqual([0x17, 0xab, 0x6a, 0x28, 0x11, 0x06, 0x50]);
    expect(at(0x14, 0x5679, 1)).toEqual([1]);
  });
  it('re-extracts both maps and the text program asset byte for byte', () => {
    for (const name of ['Route25', 'BillsHouse'])
      expect(extractMap(rom, name, readItemNames(rom), readTrainerClassNames(rom)))
        .toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
    expect(extractTextPrograms(rom)).toEqual(data);
  });
});
