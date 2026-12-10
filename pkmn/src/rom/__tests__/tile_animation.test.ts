import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BinaryReader } from '../binary_reader';
import { TILESET_HEADER_SIZE, TILESETS, FLOWER_TILE_1, FLOWER_TILE_2, FLOWER_TILE_3 } from '../rom_offsets';
import { extractTilesetAnimations } from '../extractors/blocksets';
import { extractFlowerTilePatterns, extractTilesetGraphics } from '../extractors/graphics';
import { installNodeImageData } from '../node_image_data';
import {
  getTileAnimationState, resetTileAnimationForCartridge, resetAnimatedTilePatterns,
  serviceTileAnimationVBlank, setFlowerTilePatterns, setTileAnimationFlag, tileBytesFromGrayscale,
  TILE_ANIM_WATER,
} from '../../overworld/tile_animation';

const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
const ROM_PATH = process.env.ROM_PATH;
const TILESET_KEYS = [
  'OVERWORLD', 'REDS_HOUSE_1', 'MART', 'FOREST', 'REDS_HOUSE_2', 'DOJO', 'POKECENTER', 'GYM', 'HOUSE',
  'FOREST_GATE', 'MUSEUM', 'UNDERGROUND', 'GATE', 'SHIP', 'SHIP_PORT', 'CEMETERY', 'INTERIOR', 'CAVERN',
  'LOBBY', 'MANSION', 'LAB', 'CLUB', 'FACILITY', 'PLATEAU', 'BEACH_HOUSE',
];
const SOURCE_FLAGS = {
  TILEANIM_NONE: 0,
  TILEANIM_WATER: 1,
  TILEANIM_WATER_FLOWER: 2,
} as const;
const EXPECTED_FLAGS = [
  2, 0, 0, 1, 0, 2, 0, 2, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0,
];

function sourceAnimationRows(): { name: string; flags: number }[] {
  const source = readFileSync(resolve(REFS, 'data/tilesets/tileset_headers.asm'), 'utf8');
  return Array.from(source.matchAll(/^\s*tileset\s+(\w+),.*?\b(TILEANIM_\w+)\s*$/gm), match => ({
    name: match[1], flags: SOURCE_FLAGS[match[2] as keyof typeof SOURCE_FLAGS],
  }));
}

describe('tileset animation extraction', () => {
  it('maps header byte 11 for all 25 tilesets in cartridge table order', () => {
    const buffer = new ArrayBuffer(TILESETS + TILESET_KEYS.length * TILESET_HEADER_SIZE);
    const bytes = new Uint8Array(buffer);
    TILESET_KEYS.forEach((_, index) => { bytes[TILESETS + index * TILESET_HEADER_SIZE + 11] = (index * 7 + 3) & 0xff; });
    const flags = extractTilesetAnimations(new BinaryReader(buffer));
    expect(Object.keys(flags)).toEqual(TILESET_KEYS);
    expect(Object.values(flags)).toEqual(TILESET_KEYS.map((_, index) => (index * 7 + 3) & 0xff));
  });

  it('matches all 25 source-header animation flags and names', () => {
    const rows = sourceAnimationRows();
    expect(rows.map(row => row.name)).toEqual([
      'Overworld', 'RedsHouse1', 'Mart', 'Forest', 'RedsHouse2', 'Dojo', 'Pokecenter', 'Gym', 'House',
      'ForestGate', 'Museum', 'Underground', 'Gate', 'Ship', 'ShipPort', 'Cemetery', 'Interior', 'Cavern',
      'Lobby', 'Mansion', 'Lab', 'Club', 'Facility', 'Plateau', 'BeachHouse',
    ]);
    expect(rows.map(row => row.flags)).toEqual(EXPECTED_FLAGS);
    expect(TILESET_KEYS.map((key, index) => [key, rows[index].flags])).toEqual(
      TILESET_KEYS.map((key, index) => [key, EXPECTED_FLAGS[index]]));
  });

  it.skipIf(!ROM_PATH)('extracts header byte 11 and matches the assembly table from the ROM', () => {
    const data = readFileSync(ROM_PATH!);
    const rom = new BinaryReader(Uint8Array.from(data).buffer);
    const extracted = extractTilesetAnimations(rom);
    TILESET_KEYS.forEach((key, index) => {
      expect(extracted[key]).toBe(rom.readByte(TILESETS + index * TILESET_HEADER_SIZE + 11));
      expect(extracted[key]).toBe(EXPECTED_FLAGS[index]);
    });
  });
});

describe('flower animation graphics', () => {
  it('pins FlowerTile1/2/3 to their bank-$00 symbols in vcopy.asm order', () => {
    expect([FLOWER_TILE_1, FLOWER_TILE_2, FLOWER_TILE_3]).toEqual([0x1cd5, 0x1ce5, 0x1cf5]);
    const source = readFileSync(resolve(REFS, 'home/vcopy.asm'), 'utf8');
    const labels = Array.from(source.matchAll(/^FlowerTile([123]): INCBIN "gfx\/tilesets\/flower\/flower([123])\.2bpp"$/gm), m => [m[1], m[2]]);
    expect(labels).toEqual([['1', '1'], ['2', '2'], ['3', '3']]);
  });

  it.skipIf(!ROM_PATH)('extracts the three 16-byte patterns and their matching grayscale PNGs', () => {
    installNodeImageData();
    const data = readFileSync(ROM_PATH!);
    const rom = new BinaryReader(Uint8Array.from(data).buffer);
    const offsets = [FLOWER_TILE_1, FLOWER_TILE_2, FLOWER_TILE_3];
    const frames = extractFlowerTilePatterns(rom);
    const pngs = extractTilesetGraphics(rom);
    expect(frames).toHaveLength(3);
    offsets.forEach((offset, index) => {
      const raw = rom.readBytes(offset, 16);
      expect(frames[index]).toEqual(Array.from(raw));
      expect(Array.from(tileBytesFromGrayscale(pngs[`/gfx/tilesets/flower/flower${index + 1}.png`], 0))).toEqual(Array.from(raw));
    });
  });

  it.skipIf(!ROM_PATH)('packs Overworld tile $14 from its extracted PNG and preserves it through eight water steps', () => {
    installNodeImageData();
    const data = readFileSync(ROM_PATH!);
    const rom = new BinaryReader(Uint8Array.from(data).buffer);
    const bank = rom.readByte(TILESETS);
    const gfxAddress = rom.readWord(TILESETS + 3);
    const gfxOffset = bank * 0x4000 + (gfxAddress & 0x3fff);
    const rawWater = rom.readBytes(gfxOffset + 0x14 * 16, 16);
    const overworld = extractTilesetGraphics(rom)['/gfx/tilesets/overworld.png'];
    const water = tileBytesFromGrayscale(overworld, 0x14);
    expect(Array.from(water)).toEqual(Array.from(rawWater));

    resetTileAnimationForCartridge();
    setFlowerTilePatterns([new Uint8Array(16), new Uint8Array(16), new Uint8Array(16)]);
    resetAnimatedTilePatterns(new Uint8Array(16), water);
    setTileAnimationFlag(TILE_ANIM_WATER);
    for (let step = 0; step < 8; step++) for (let frame = 0; frame < 20; frame++) serviceTileAnimationVBlank(true);
    expect(Array.from(getTileAnimationState().pixels.water)).toEqual(Array.from(rawWater));
  });
});
