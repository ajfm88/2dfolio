import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BinaryReader } from '../binary_reader';
import { extractFishingData } from '../extractors/fishing';
import { readMonsterNames } from '../extractors/text';

const ROM_PATH = process.env.ROM_PATH;

it.skipIf(!ROM_PATH)('extracts GoodRodMons and all SuperRodFishingSlots rows in level/species order', () => {
  const bytes = readFileSync(resolve(__dirname, '../../..', ROM_PATH!));
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const names: Record<number, string> = {};
  readMonsterNames(rom).forEach((name, id) => { if (name) names[id] = name.trim(); });
  const fishing = extractFishingData(rom, names);

  expect(fishing.goodRod).toEqual([
    { level: 10, pokemon: 'GOLDEEN' },
    { level: 10, pokemon: 'POLIWAG' },
  ]);
  expect(fishing.superRod).toHaveLength(31);
  expect(fishing.superRod.find(row => row.mapName === 'Route12')).toEqual({
    mapId: 0x17, mapName: 'Route12', slots: [
      { level: 20, pokemon: 'HORSEA' },
      { level: 25, pokemon: 'HORSEA' },
      { level: 25, pokemon: 'SEADRA' },
      { level: 35, pokemon: 'SEADRA' },
    ],
  });
  expect(fishing.superRod.filter(row => row.mapId >= 0xd9 && row.mapId <= 0xdc).map(row => row.mapId))
    .toEqual([0xdc, 0xd9, 0xda, 0xdb]); // ROM order is Center, East, North, West; the houses have no Super Rod rows.
});

it.skipIf(!ROM_PATH)('fishingRodOam matches the ROM\'s FishingRodOAM bytes (1c:48b7: Y, X, tile, attributes)', async () => {
  const { fishingRodOam } = await import('../../overworld/field_fishing');
  const bytes = readFileSync(resolve(__dirname, '../../..', ROM_PATH!));
  const base = 0x1c * 0x4000 + (0x48b7 - 0x4000);
  const rows = (['down', 'up', 'left', 'right'] as const).map((facing, i) => {
    const [y, x, tile, attributes] = bytes.subarray(base + i * 4, base + i * 4 + 4);
    return [facing, { y, x, tile, flipX: (attributes! & 0x20) !== 0 }] as const; // OAM_XFLIP
  });
  for (const [facing, row] of rows) expect(fishingRodOam(facing), facing).toEqual(row);
});
