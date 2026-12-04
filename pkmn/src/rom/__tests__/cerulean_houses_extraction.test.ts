import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { extractMap } from '../extractors/maps';
import { extractTextPrograms } from '../extractors/text_programs';
import { readItemNames, readTrainerClassNames } from '../extractors/text';

const ROM_PATH = process.env.ROM_PATH;

it.skipIf(!ROM_PATH)('re-extracts both houses, text pointers, badge list bytes and badge text pointers from the ROM', () => {
  const bytes = readFileSync(ROM_PATH!);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  for (const [name, bank, addr, pointers, opcodes] of [
    ['CeruleanTrashedHouse', 7, 0x4ed3, [0x4ed9, 0x4eff, 0x4f04], [8, 0x17, 0x17]],
    ['CeruleanBadgeHouse', 0x1d, 0x4659, [0x465b], [8]],
  ] as const) {
    expect(MAP_TEXT_PTRS[name]).toEqual({ offset: symToOffset(bank, addr), bank, count: pointers.length });
    const actual = pointers.map((_, i) => rom.readWord(symToOffset(bank, addr) + i * 2));
    expect(actual).toEqual(pointers);
    expect(actual.map(pointer => rom.readByte(symToOffset(bank, pointer)))).toEqual(opcodes);
    expect(extractMap(rom, name, readItemNames(rom), readTrainerClassNames(rom)))
      .toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
  }
  const list = symToOffset(0x1d, 0x46b3);
  expect(Array.from({ length: 10 }, (_, i) => rom.readByte(list + i)))
    .toEqual([8, 21, 22, 23, 24, 25, 26, 27, 28, 255]);
  const pointers = Array.from({ length: 8 }, (_, i) => rom.readWord(symToOffset(0x1d, 0x46cc) + i * 2));
  expect(pointers).toEqual([0x46dc, 0x46e1, 0x46e6, 0x46eb, 0x46f0, 0x46f5, 0x46fa, 0x46ff]);
  const extracted = extractTextPrograms(rom);
  const committed = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));
  expect(extracted).toEqual(committed);
  expect(extracted.badgeHouse?.items).toEqual(['BOULDERBADGE', 'CASCADEBADGE', 'THUNDERBADGE', 'RAINBOWBADGE',
    'SOULBADGE', 'MARSHBADGE', 'VOLCANOBADGE', 'EARTHBADGE']);
});
