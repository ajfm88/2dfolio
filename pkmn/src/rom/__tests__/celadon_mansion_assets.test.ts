import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { COUNTER_TILES } from '../../overworld/map';
import { MAP_TEXT_PTRS, symToOffset, TILESETS, TILESET_HEADER_SIZE } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const IDS = {
  CeladonMansion1F: 0x80, CeladonMansion2F: 0x81, CeladonMansion3F: 0x82,
  CeladonMansionRoof: 0x83, CeladonMansionRoofHouse: 0x84,
} as const;
const MAPS = Object.keys(IDS) as (keyof typeof IDS)[];
const DATA = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as {
  textPointers: Record<string, unknown[]>; programs: Record<string, unknown>;
};

describe('D3 checkpoint-03 Celadon Mansion extracted assets', () => {
  it('pins map IDs, header/text table addresses, signs, hidden events and the Eevee toggle census', () => {
    for (const [name, id] of Object.entries(IDS)) expect(EXTRACTABLE_MAPS[name]).toBe(id);
    expect(MAP_TEXT_PTRS).toMatchObject({
      CeladonMansion1F: { offset: symToOffset(0x12, 0x45a3), bank: 0x12, count: 5 },
      CeladonMansion2F: { offset: symToOffset(0x12, 0x466a), bank: 0x12, count: 1 },
      CeladonMansion3F: { offset: symToOffset(0x12, 0x46cc), bank: 0x12, count: 8 },
      CeladonMansionRoof: { offset: symToOffset(0x12, 0x4871), bank: 0x12, count: 1 },
      CeladonMansionRoofHouse: { offset: symToOffset(0x07, 0x5646), bank: 0x07, count: 2 },
    });
    expect(Object.fromEntries(MAPS.map(name => [name, DATA.textPointers[`${name}_TextPointers`]?.length])))
      .toEqual({ CeladonMansion1F: 5, CeladonMansion2F: 1, CeladonMansion3F: 8, CeladonMansionRoof: 1, CeladonMansionRoofHouse: 2 });
    expect(DATA.textPointers.CeladonMansion1F_TextPointers).toEqual([
      { call: 'text', program: 'CeladonMansion1FMeowthText' }, { call: 'handler' },
      { call: 'text', program: 'CeladonMansion1FClefairyText' }, { call: 'text', program: 'CeladonMansion1FNidoranFText' },
      { call: 'text', program: 'CeladonMansion1FManagersSuiteSignText' },
    ]);
    expect(DATA.textPointers.CeladonMansion2F_TextPointers).toEqual([{ call: 'text', program: 'CeladonMansion2FMeetingRoomSignText' }]);
    expect(DATA.textPointers.CeladonMansion3F_TextPointers?.slice(0, 4)).toEqual(Array(4).fill({ call: 'handler' }));
    expect(DATA.textPointers.CeladonMansionRoofHouse_TextPointers?.[1]).toEqual({ call: 'handler' });
    for (const [name, bank, addr, isFar] of [
      ['CeladonMansion1Text2', 0x3c, 0x5e96, true], ['CeladonMansion1Text12', 0x3c, 0x5eee, true],
      ['CeladonMansion3FProgrammerText1', 0x12, 0x46f0, true], ['CeladonMansion3FProgrammerText2', 0x12, 0x46f5, true],
      ['CeladonMansion3FWriterText.Text2', 0x12, 0x4789, true],
      ['CeladonMansion3FGameDesignerText.Text', 0x12, 0x47b1, true], ['_CeladonMansion3FGameDesignerText', 0x2b, 0x6c27, false],
      ['CeladonMansionRoofHouseHikerText', 0x07, 0x564a, true], ['LinkCableInfoText1', 0x17, 0x5d42, true],
    ] as const) expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([name, bank, addr, isFar]);

    const maps = Object.fromEntries(MAPS.map(name => [name, JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8'))]));
    expect(maps.CeladonMansion2F.hiddenEvents).toEqual([{ x: 0, y: 5, scriptId: 'POKECENTER_PC', facing: 'up' }]);
    expect(maps.CeladonMansion3F.signs).toEqual([
      { textId: 5, x: 1, y: 3, text: "It's the game\nprogram! Messing\nwith it could bug\nout the game!" },
      { textId: 6, x: 4, y: 3, text: "Someone's playing\na game instead of\nworking!" },
      { textId: 7, x: 1, y: 6, text: "It's the script!\nBetter not look\nat the ending!" },
      { textId: 8, x: 4, y: 9, text: 'GAME FREAK\nDevelopment Room' },
    ]);
    expect(maps.CeladonMansionRoofHouse.hiddenEvents).toEqual([
      { x: 3, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 4, y: 0, scriptId: 'CELADON_MANSION_BLACKBOARD' },
      { x: 3, y: 4, scriptId: 'CELADON_MANSION_NOTEBOOK' },
    ]);
    const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as {
      mapFirst: Record<string, number | null>; states: { map: number; object: number; on: boolean }[];
    };
    expect(toggles.mapFirst.CeladonMansionRoofHouse).toBe(69);
    expect(toggles.states[69]).toEqual({ map: 0x84, object: 2, on: true });
  });

  it.skipIf(!process.env.ROM_PATH)('extracts all five headers, signs, hidden events, warps, objects and text tables from the ROM', () => {
    const romBytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(new Uint8Array(romBytes).buffer);
    const items = readItemNames(rom), classes = readTrainerClassNames(rom);
    for (const name of MAPS)
      expect(extractMap(rom, name, items, classes), name).toEqual(JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')));
    expect(extractTextPrograms(rom)).toEqual(DATA);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it.skipIf(!process.env.ROM_PATH)('pins every tileset header\'s counter tiles (wTilesetTalkingOverTiles)', () => {
    const names = ['OVERWORLD', 'REDS_HOUSE_1', 'MART', 'FOREST', 'REDS_HOUSE_2', 'DOJO', 'POKECENTER', 'GYM', 'HOUSE',
  'FOREST_GATE', 'MUSEUM', 'UNDERGROUND', 'GATE', 'SHIP', 'SHIP_PORT', 'CEMETERY', 'INTERIOR', 'CAVERN', 'LOBBY',
  'MANSION', 'LAB', 'CLUB', 'FACILITY', 'PLATEAU', 'BEACH_HOUSE'];
    const rom = readFileSync(process.env.ROM_PATH!);
    for (const [id, name] of names.entries()) {
      const tiles = [7, 8, 9].map(byte => rom[TILESETS + id * TILESET_HEADER_SIZE + byte]).filter(tile => tile !== 0xff);
      expect(COUNTER_TILES[name] ?? [], name).toEqual(tiles);
    }
  });
});
