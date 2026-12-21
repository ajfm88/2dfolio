import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { extractSpinnerArrowTileBytes, extractSpinnerData } from '../extractors/spinners';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractSfxAt, SFX_HEADERS } from '../extractors/audio';
import { MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';

const MAPS = ['RocketHideoutB2F', 'RocketHideoutB3F'] as const;
const DATA = JSON.parse(readFileSync('data/spinner_arrows.json', 'utf8'));

describe('D4 checkpoint-05 spinner extraction', () => {
  it('pins map ids, table locations, row counts, SFX and the generated mirrors', () => {
    expect(EXTRACTABLE_MAPS.RocketHideoutB2F).toBe(0xc8);
    expect(EXTRACTABLE_MAPS.RocketHideoutB3F).toBe(0xc9);
    expect(MAP_TEXT_PTRS).toMatchObject({
      RocketHideoutB2F: { offset: symToOffset(0x11, 0x5167), bank: 0x11, count: 5 },
      RocketHideoutB3F: { offset: symToOffset(0x11, 0x539a), bank: 0x11, count: 4 },
    });
    expect(DATA.maps.RocketHideoutB2F.arrows).toHaveLength(43);
    expect(DATA.maps.RocketHideoutB3F.arrows).toHaveLength(16);
    expect(DATA.facility).toHaveLength(8);
    expect(DATA.gym).toHaveLength(8);
    expect(DATA.facingDirections).toEqual([8, 12, 4, 0]);
    expect(SFX_HEADERS.arrow_tiles).toEqual({ bank: 0x1f, addr: 0x41f5 });
    expect(readFileSync('static/spinner_arrows.json')).toEqual(readFileSync('data/spinner_arrows.json'));
    expect(readFileSync('static/audio/sfx/arrow_tiles.json')).toEqual(readFileSync('data/audio/sfx/arrow_tiles.json'));
  });

  it.skipIf(!process.env.ROM_PATH)('re-extracts both maps and all spinner tables from the ROM', () => {
    const rom = new BinaryReader(new Uint8Array(readFileSync(process.env.ROM_PATH!)).buffer);
    const items = readItemNames(rom), classes = readTrainerClassNames(rom);
    for (const name of MAPS) {
      expect(extractMap(rom, name, items, classes), name).toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
    }
    expect(extractSpinnerData(rom)).toEqual(DATA);
    const tileBytes = extractSpinnerArrowTileBytes(rom);
    const png = PNG.sync.read(readFileSync('static/gfx/overworld/spinners.png'));
    expect([tileBytes.length, png.width, png.height]).toEqual([64, 32, 8]);
    for (let tile = 0; tile < 4; tile++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const shade = ((tileBytes[tile * 16 + y * 2] >> (7 - x)) & 1)
        | (((tileBytes[tile * 16 + y * 2 + 1] >> (7 - x)) & 1) << 1);
      const pixel = (y * png.width + tile * 8 + x) * 4;
      expect([...png.data.subarray(pixel, pixel + 4)]).toEqual([255 - 85 * shade, 255 - 85 * shade, 255 - 85 * shade, 255]);
    }
    const audio1 = extractSfxAt(rom, 0x02, 0x41f5);
    const audio3 = extractSfxAt(rom, 0x1f, 0x41f5);
    expect(audio3).toEqual(audio1);
    expect(audio3).toEqual(JSON.parse(readFileSync('data/audio/sfx/arrow_tiles.json', 'utf8')));
  });
});
