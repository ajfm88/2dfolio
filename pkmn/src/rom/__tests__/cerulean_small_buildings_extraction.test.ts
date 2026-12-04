import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap } from '../extractors/maps';
import { extractTextPrograms } from '../extractors/text_programs';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';

const cases = [
  ['CeruleanMelaniesHouse', 0x4f44, [0x4f4c, 0x4fe5, 0x4ff2, 0x4fff], [8, 0x17, 0x17, 0x17]],
  ['BikeShop', 0x5048, [0x504e, 0x5141, 0x5150], [8, 8, 8]],
] as const;

it.skipIf(!process.env.ROM_PATH)('extracts both buildings, every text handler opcode and the Bike Shop menu from ROM', () => {
  const bytes = readFileSync(process.env.ROM_PATH!);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  for (const [name, table, pointers, opcodes] of cases) {
    expect(MAP_TEXT_PTRS[name]).toEqual({ offset: symToOffset(7, table), bank: 7, count: pointers.length });
    const actual = pointers.map((_, index) => rom.readWord(symToOffset(7, table) + index * 2));
    expect(actual).toEqual(pointers);
    expect(actual.map(address => rom.readByte(symToOffset(7, address)))).toEqual(opcodes);
    expect(extractMap(rom, name, readItemNames(rom), readTrainerClassNames(rom)))
      .toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
  }
  const text = extractTextPrograms(rom);
  expect(text).toEqual(JSON.parse(readFileSync('data/text_programs.json', 'utf8')));
  expect(text.bikeShopMenu).toEqual({ choices: ['BICYCLE', 'CANCEL'], price: '¥1000000' });
  expect([...bytes.subarray(symToOffset(7, 0x5100), symToOffset(7, 0x5118))]).toContain(0x4e);
  expect(JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')).mapFirst.CeruleanMelaniesHouse).toBe(52);
});
