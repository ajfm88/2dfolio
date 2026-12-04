import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { extractMap } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';

const ROM_PATH = process.env.ROM_PATH;

it.skipIf(!ROM_PATH)('reads all 25 Cerulean text pointers and their actual handler opcodes from the ROM', () => {
  const buffer = readFileSync(ROM_PATH!);
  const rom = new BinaryReader(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  const cases = [
    ['CeruleanCity', 0x06, 0x56cd,
      [0x56ef, 0x571c, 0x5798, 0x579d, 0x57a2, 0x57a7, 0x57ac, 0x57df, 0x5823,
        0x5828, 0x57a7, 0x582d, 0x5832, 0x23e5, 0x23ea, 0x5837, 0x583c],
      [0x08, 0x08, 0x17, 0x17, 0x17, 0x17, 0x08, 0x08, 0x17, 0x17, 0x17,
        0x17, 0x17, 0x17, 0x17, 0x17, 0x17]],
    ['CeruleanPokecenter', 0x17, 0x4507,
      [0x4512, 0x4513, 0x4518, 0x4511, 0x451d], [0xff, 0x17, 0x17, 0xf6, 0x08]],
    ['CeruleanMart', 0x17, 0x4766, [0x234d, 0x476c, 0x4771], [0xfe, 0x17, 0x17]],
  ] as const;
  for (const [name, bank, address, expectedPointers, expectedOpcodes] of cases) {
    expect(MAP_TEXT_PTRS[name]).toEqual({ offset: symToOffset(bank, address), bank, count: expectedPointers.length });
    const pointers = expectedPointers.map((_, i) => rom.readWord(symToOffset(bank, address) + i * 2));
    expect(pointers, name).toEqual(expectedPointers);
    const opcodes = pointers.map(pointer => rom.readByte(pointer < 0x4000 ? pointer : symToOffset(bank, pointer)));
    expect(opcodes, name).toEqual(expectedOpcodes);
    const extracted = extractMap(rom, name, readItemNames(rom), readTrainerClassNames(rom));
    expect(extracted).toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
  }
});
