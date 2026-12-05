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

describe('Route 24 committed assets', () => {
  it('has nine text calls, all ten custom subtexts and both jingle positions', () => {
    expect(data.textPointers.Route24_TextPointers).toEqual(Array.from({ length: 9 }, () => ({ call: 'handler' })));
    expect(data.programs['Route24CooltrainerM1Text.YouBeatOurContestText']).toEqual([
      { op: 'far', program: '_Route24CooltrainerM1YouBeatOurContestText' },
      { op: 'sound', sound: 'get_item1' },
      { op: 'far', program: '_Route24CooltrainerM1YouJustEarnedAPrizeText' },
    ]);
    expect(data.programs['Route24CooltrainerM1Text.ReceivedNuggetText']).toEqual([
      { op: 'far', program: '_Route24CooltrainerM1ReceivedNuggetText' },
      { op: 'sound', sound: 'get_key_item' }, { op: 'promptButton' },
    ]);
    expect(data.programs.Route24DamianText2).toEqual([
      { op: 'far', program: '_Route24DamianText2' }, { op: 'waitButton' },
    ]);
    for (const name of ['YouBeatOurContestText', 'ReceivedNuggetText', 'NoRoomText',
      'JoinTeamRocketText', 'DefeatedText', 'YouCouldBecomeATopLeaderText'])
      expect(data.programs[`Route24CooltrainerM1Text.${name}`], name).toBeDefined();
    for (let n = 1; n <= 4; n++) expect(data.programs[`Route24DamianText${n}`]).toBeDefined();
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it('pins the seven parties and Route 24 wild table', () => {
    expect(trainers.ROCKET.parties[5]).toEqual([{ species: 'EKANS', level: 15 }, { species: 'ZUBAT', level: 15 }]);
    expect(trainers.JR_TRAINER_M.parties[1]).toEqual([{ species: 'RATTATA', level: 14 }, { species: 'EKANS', level: 14 }]);
    expect(trainers.JR_TRAINER_M.parties[2]).toEqual([{ species: 'MANKEY', level: 18 }]);
    expect(trainers.LASS.parties[6]).toEqual([{ species: 'PIDGEY', level: 16 }, { species: 'NIDORAN_F', level: 16 }]);
    expect(trainers.LASS.parties[7]).toEqual([{ species: 'PIDGEY', level: 14 }, { species: 'NIDORAN_F', level: 14 }]);
    expect(trainers.YOUNGSTER.parties[3]).toEqual([{ species: 'RATTATA', level: 14 }, { species: 'EKANS', level: 14 }, { species: 'ZUBAT', level: 14 }]);
    expect(trainers.BUG_CATCHER.parties[8]).toEqual([{ species: 'CATERPIE', level: 14 }, { species: 'WEEDLE', level: 14 }]);
    const wild = JSON.parse(readFileSync('data/wild/Route24.json', 'utf8'));
    expect(wild.grassRate).toBe(25); expect(wild.waterRate).toBe(0);
  });
});

describe.skipIf(!process.env.ROM_PATH)('Route 24 ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const at = (bank: number, address: number, count: number) =>
    Array.from({ length: count }, (_, i) => rom.readByte(symToOffset(bank, address) + i));

  it('matches header, nine pointers, home-bank ball and custom text opcodes', () => {
    expect(at(0x14, 0x4682, 9)).toEqual([0, 18, 10, 0xed, 0x46, 0x04, 0x54, 0x66, 0x53]);
    expect(MAP_TEXT_PTRS.Route24).toEqual({ offset: symToOffset(0x14, 0x5404), bank: 0x14, count: 9 });
    expect(Array.from({ length: 9 }, (_, i) => rom.readWord(symToOffset(0x14, 0x5404) + i * 2)))
      .toEqual([0x545f, 0x54f0, 0x54fa, 0x5504, 0x550e, 0x5518, 0x5522, 0x23ef, 0x5586]);
    expect(at(0x14, 0x54cb, 10)).toEqual([0x17, 0x5c, 0x6d, 0x29, 0x0b, 0x17, 0x90, 0x6d, 0x29, 0x50]);
    expect(at(0x14, 0x54d5, 7)).toEqual([0x17, 0xb4, 0x6d, 0x29, 0x11, 0x06, 0x50]);
    expect(at(0x14, 0x55e3, 6)).toEqual([0x17, 0xec, 0x71, 0x29, 0x0d, 0x50]);
    expect(at(0x14, 0x5416, 1)).toEqual([2]);
  });

  it('re-extracts the room and every text program byte-for-byte', () => {
    expect(extractMap(rom, 'Route24', readItemNames(rom), readTrainerClassNames(rom)))
      .toEqual(JSON.parse(readFileSync('data/maps/Route24.json', 'utf8')));
    expect(extractTextPrograms(rom)).toEqual(data);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['Route24DamianText2', 0x14, 0x55e3, true]);
  });
});
