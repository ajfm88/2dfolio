// C1 checkpoint-04: the three small Vermilion houses, against the ROM bytes (pret b452f2ab). Every text handler's
// opcodes are read from the cartridge, not from the extractor.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap } from '../extractors/maps';
import { extractTextPrograms } from '../extractors/text_programs';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';

const TX_FAR = 0x17;
const TX_END = 0x50;
const TX_ASM = 0x08;
const TX_SOUND_GET_ITEM_1 = 0x0b;

it.skipIf(!process.env.ROM_PATH)('extracts the three houses: pointers, opcodes, the Pidgey cry and the guru ordering from ROM', () => {
  const bytes = readFileSync(process.env.ROM_PATH!);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const at = (bank: number, address: number) => symToOffset(bank, address);
  const hex = (bank: number, address: number, n: number) => [...bytes.subarray(at(bank, address), at(bank, address) + n)];

  // Pidgey house (07:5408, three pointers): youngster and letter are text_far; the Pidgey is text_far then text_asm.
  expect(MAP_TEXT_PTRS.VermilionPidgeyHouse).toEqual({ offset: at(0x07, 0x5408), bank: 0x07, count: 3 });
  const pidgeyPointers = [0x540e, 0x5413, 0x5423];
  expect([0, 1, 2].map(i => rom.readWord(at(0x07, 0x5408) + i * 2))).toEqual(pidgeyPointers);
  expect(pidgeyPointers.map(address => rom.readByte(at(0x07, address)))).toEqual([TX_FAR, TX_FAR, TX_FAR]);
  // VermilionPidgeyHousePidgeyText: text_far, text_asm; ld a,PIDGEY; call PlayCry; call WaitForSoundToFinish; jp TextScriptEnd.
  expect(hex(0x07, 0x5413, 8)).toEqual([TX_FAR, 0x90, 0x5d, 0x2b, TX_ASM, 0x3e, 0x24, 0xcd]);
  expect(hex(0x07, 0x5418, 8)).toEqual([0x3e, 0x24, 0xcd, 0x8b, 0x11, 0xcd, 0x3e, 0x37]); // ld a,$24; call PlayCry; call WaitForSoundToFinish
  expect(hex(0x07, 0x5420, 3)).toEqual([0xc3, 0xd2, 0x23]); // jp TextScriptEnd
  expect(hex(0x07, 0x540e, 6)).toEqual([TX_FAR, 0x51, 0x5d, 0x2b, TX_END, TX_FAR]);

  // Old Rod house (15:6063, one pointer to a text_asm handler). Bytes from 15:6065 up to the bit set and the TakeThis far.
  expect(MAP_TEXT_PTRS.VermilionOldRodHouse).toEqual({ offset: at(0x15, 0x6063), bank: 0x15, count: 1 });
  expect(rom.readWord(at(0x15, 0x6063))).toBe(0x6065);
  expect(rom.readByte(at(0x15, 0x6065))).toBe(TX_ASM);
  expect(hex(0x15, 0x6065, 6)).toEqual([TX_ASM, 0xfa, 0x27, 0xd7, 0xcb, 0x5f]); // ld a,[wStatusFlags1]; bit 3,a
  expect(hex(0x15, 0x607c, 3)).toEqual([0x01, 0x01, 0x4c]); // ld bc, OLD_ROD ($4c), 1
  expect(hex(0x15, 0x607f, 3)).toEqual([0xcd, 0x3f, 0x3e]); // call GiveItem (00:3e3f)
  expect(hex(0x15, 0x6087, 5)).toEqual([0xcb, 0xde, 0x21, 0xa6, 0x60]); // set 3,[hl] comes before ld hl, .TakeThisText
  // TakeThis: far(2b:5ecb), sound_get_item_1, far(2b:5f1b), end.
  expect(hex(0x15, 0x60a6, 10)).toEqual([TX_FAR, 0xcb, 0x5e, 0x2b, TX_SOUND_GET_ITEM_1, TX_FAR, 0x1b, 0x5f, 0x2b, TX_END]);
  expect(hex(0x15, 0x60a1, 5)).toEqual([TX_FAR, 0x87, 0x5e, 0x2b, TX_END]); // DoYouLikeToFish
  expect(hex(0x15, 0x60b0, 5)).toEqual([TX_FAR, 0x78, 0x5f, 0x2b, TX_END]); // ThatsSoDisappointing
  expect(hex(0x15, 0x60b5, 5)).toEqual([TX_FAR, 0x99, 0x5f, 0x2b, TX_END]); // HowAreTheFishBiting
  expect(hex(0x15, 0x60ba, 5)).toEqual([TX_FAR, 0xc3, 0x5f, 0x2b, TX_END]); // NoRoom

  // Trade house (06:5d14): the gentleman's text_far is the shared TeachingHMsText (2b:5e18).
  expect(MAP_TEXT_PTRS.VermilionTradeHouse).toEqual({ offset: at(0x06, 0x5d14), bank: 0x06, count: 1 });
  expect(rom.readWord(at(0x06, 0x5d14))).toBe(0x5d16);
  expect(hex(0x06, 0x5d16, 4)).toEqual([TX_FAR, 0x18, 0x5e, 0x2b]);

  // The extractor agrees with the committed data, which is what the game reads.
  for (const name of ['VermilionPidgeyHouse', 'VermilionOldRodHouse', 'VermilionTradeHouse']) {
    expect(extractMap(rom, name, readItemNames(rom), readTrainerClassNames(rom)))
      .toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
  }
  expect(extractTextPrograms(rom)).toEqual(JSON.parse(readFileSync('data/text_programs.json', 'utf8')));
});
