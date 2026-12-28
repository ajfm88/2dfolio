import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import { BinaryReader } from '../binary_reader';
import { installNodeImageData } from '../node_image_data';
import { extractSfx, extractSfxAt, SFX_HEADERS } from '../extractors/audio';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { extractTextPrograms } from '../extractors/text_programs';
import { extractTownMapUpArrow } from '../extractors/graphics';

const ROM_PATH = process.env.ROM_PATH;
const describeRom = describe.skipIf(!ROM_PATH);

describeRom('F2 checkpoint-05 cartridge data', () => {
  beforeAll(installNodeImageData);
  const bytes = ROM_PATH ? readFileSync(ROM_PATH) : new Uint8Array();
  const rom = new BinaryReader(new Uint8Array(bytes).buffer);

  it('extracts Route16FlyHouse, its five texts, both FLY sound banks and the up arrow', () => {
    expect(EXTRACTABLE_MAPS.Route16FlyHouse).toBe(0xbc);
    const house = extractMap(rom, 'Route16FlyHouse', {}, []);
    expect(house).toEqual(JSON.parse(readFileSync('data/maps/Route16FlyHouse.json', 'utf8')));
    expect(house).toMatchObject({ name: 'Route16FlyHouse', width: 4, height: 4, tileset: 'HOUSE',
      warps: [
        { x: 2, y: 7, destMap: 'Route16', destWarpId: 8 },
        { x: 3, y: 7, destMap: 'Route16', destWarpId: 8 },
      ],
      npcs: [
        { id: 'brunette_girl', x: 2, y: 3, direction: 'right', textId: 1 },
        { id: 'bird', x: 6, y: 4, movement: 'walk', textId: 2 },
      ],
    });
    expect(extractMap(rom, 'Route16', {}, [])!.warps[8]!)
      .toMatchObject({ x: 7, y: 5, destMap: 'Route16FlyHouse', destWarpId: 0 });

    const text = extractTextPrograms(rom);
    expect(text.textPointers.Route16FlyHouse_TextPointers).toEqual([{ call: 'handler' }, { call: 'handler' }]);
    const roots = [
      'Route16FlyHouseBrunetteGirlText', 'Route16FlyHouseBrunetteGirlReceivedHM02Text',
      'Route16FlyHouseBrunetteGirlHM02ExplanationText', 'Route16FlyHouseBrunetteGirlHM02NoRoomText',
      'Route16FlyHouseFearowText',
    ];
    for (const label of roots) expect(text.programs[label]).toEqual([
      { op: 'far', program: `_${label}` },
      ...(label === 'Route16FlyHouseBrunetteGirlReceivedHM02Text' ? [{ op: 'sound', sound: 'get_key_item' }] : []),
    ]);
    expect(text.programs._Route16FlyHouseBrunetteGirlText).toEqual([
      { op: 'text', text: "Oh, you found my\nsecret retreat!\fPlease don't tell\nanyone I'm here.\nI'll make it up\nto you with this!<PROMPT>" },
    ]);
    expect(text.programs._Route16FlyHouseBrunetteGirlReceivedHM02Text).toEqual([
      { op: 'text', text: '<PLAYER> received\nHM02!' },
    ]);
    expect(text.programs._Route16FlyHouseBrunetteGirlHM02ExplanationText).toEqual([
      { op: 'text', text: 'HM02 is FLY.\nIt will take you\nback to any town.\fPut it to good\nuse!<DONE>' },
    ]);
    expect(text.programs._Route16FlyHouseBrunetteGirlHM02NoRoomText)
      .toEqual([{ op: 'text', text: "You don't have any\nroom for this.<DONE>" }]);
    expect(text.programs._Route16FlyHouseFearowText).toEqual([{ op: 'text', text: 'FEAROW: Kyueen!<DONE>' }]);

    expect(SFX_HEADERS.fly).toEqual({ bank: 0x02, addr: 0x41ec });
    const bank2 = extractSfx(rom, 'fly');
    expect(bank2).toEqual(JSON.parse(readFileSync('data/audio/sfx/fly.json', 'utf8')));
    expect(extractSfxAt(rom, 0x1f, 0x41ec)).toEqual(bank2);

    const arrow = extractTownMapUpArrow(rom);
    const png = PNG.sync.read(readFileSync('static/gfx/town_map/up_arrow.png'));
    expect([arrow.width, arrow.height]).toEqual([8, 8]);
    expect([png.width, png.height]).toEqual([8, 8]);
    expect(Buffer.from(arrow.data)).toEqual(png.data);
  });
});
