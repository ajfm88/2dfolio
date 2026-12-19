import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SFX_IDS } from '../../audio/sound_ids';
import { SFX_HEADERS, extractSfx } from '../extractors/audio';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { MAP_HEADER_BANKS, MAP_HEADER_PTRS, MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const map = JSON.parse(readFileSync('data/maps/CeladonMartElevator.json', 'utf8'));
const sound = JSON.parse(readFileSync('data/audio/sfx/safari_zone_pa.json', 'utf8'));

describe('D3 checkpoint-05 Celadon Dept Store elevator assets', () => {
  it('pins the extracted map, handler text and Safari PA sound wiring', () => {
    expect(EXTRACTABLE_MAPS.CeladonMartElevator).toBe(0x7f);
    expect(MAP_TEXT_PTRS.CeladonMartElevator).toEqual({
      offset: symToOffset(0x12, 0x4567), bank: 0x12, count: 1,
    });
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_WhichFloorText', 0x28, 0x4100, true]);
    expect(SFX_HEADERS.safari_zone_pa).toEqual({ bank: 0x02, addr: 0x422b });
    expect(SFX_IDS.safari_zone_pa).toBe(0xb9);
    expect(map).toMatchObject({
      name: 'CeladonMartElevator', width: 2, height: 2, tileset: 'LOBBY', borderBlock: 15,
      warps: [
        { x: 1, y: 3, destMap: 'CeladonMart1F', destWarpId: 5 },
        { x: 2, y: 3, destMap: 'CeladonMart1F', destWarpId: 5 },
      ],
      signs: [{ textId: 1, x: 3, y: 0, text: 'Which floor do\nyou want?' }], npcs: [],
    });
  });

  it.skipIf(!process.env.ROM_PATH)('re-extracts the elevator header, text pointer, floors, destinations and announcement from the ROM', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(new Uint8Array(bytes).buffer);
    const items = readItemNames(rom), classes = readTrainerClassNames(rom);
    const floorsAt = symToOffset(0x12, 0x454e);
    const destinationsAt = symToOffset(0x12, 0x4555);

    expect(rom.readByte(MAP_HEADER_BANKS + 0x7f), 'elevator header bank').toBe(0x12);
    expect(rom.readWord(MAP_HEADER_PTRS + 0x7f * 2), 'elevator header address').toBe(0x44ff);
    expect(Array.from(rom.readBytes(floorsAt, 7)), 'five floor item IDs and terminator')
      .toEqual([5, 0x56, 0x57, 0x58, 0x59, 0x5a, 0xff]);
    expect([0x56, 0x57, 0x58, 0x59, 0x5a].map(id => items[id]))
      .toEqual(['1F', '2F', '3F', '4F', '5F']);
    expect(Array.from(rom.readBytes(destinationsAt, 10)), 'warp index and destination map pairs')
      .toEqual([5, 0x7a, 2, 0x7b, 2, 0x7c, 2, 0x7d, 2, 0x88]);
    expect(extractMap(rom, 'CeladonMartElevator', items, classes)).toEqual(map);
    expect(extractSfx(rom, 'safari_zone_pa')).toEqual(sound);
  });
});
