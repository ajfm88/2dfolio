import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, type MapData } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_HEADER_BANKS, MAP_HEADER_PTRS, MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

// Note 249 (Pallet's south edge): Route 21, the strip below Pallet Town, and Pallet's south connection to it. The
// committed-JSON checks run without a ROM; the parity block re-reads the ROM and pins the header, the objects, the
// TextPointers table, the trainer headers and the text-program labels.
const data = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));
const route21 = JSON.parse(readFileSync('data/maps/Route21.json', 'utf8')) as MapData;
const pallet = JSON.parse(readFileSync('data/maps/PalletTown.json', 'utf8')) as MapData;

/** Route 21's nine object_event trainers in ROM order (data/maps/objects/Route21.asm). `party` is the 0-based index. */
const TRAINERS = [
  { who: 'Fisher1', id: 'fisher1', sprite: 'fisher', x: 4, y: 24, facing: 'left', trainerClass: 'FISHER', party: 6, sight: 0 },
  { who: 'Fisher2', id: 'fisher2', sprite: 'fisher', x: 6, y: 25, facing: 'down', trainerClass: 'FISHER', party: 8, sight: 0 },
  { who: 'Swimmer1', id: 'swimmer1', sprite: 'swimmer', x: 10, y: 31, facing: 'up', trainerClass: 'SWIMMER', party: 11, sight: 4 },
  { who: 'Swimmer2', id: 'swimmer2', sprite: 'swimmer', x: 12, y: 30, facing: 'right', trainerClass: 'CUE_BALL', party: 8, sight: 4 },
  { who: 'Swimmer3', id: 'swimmer3', sprite: 'swimmer', x: 16, y: 63, facing: 'down', trainerClass: 'SWIMMER', party: 12, sight: 4 },
  { who: 'Swimmer4', id: 'swimmer4', sprite: 'swimmer', x: 5, y: 71, facing: 'right', trainerClass: 'SWIMMER', party: 13, sight: 4 },
  { who: 'Swimmer5', id: 'swimmer5', sprite: 'swimmer', x: 15, y: 71, facing: 'left', trainerClass: 'SWIMMER', party: 14, sight: 3 },
  { who: 'Fisher3', id: 'fisher3', sprite: 'fisher', x: 14, y: 56, facing: 'left', trainerClass: 'FISHER', party: 7, sight: 0 },
  { who: 'Fisher4', id: 'fisher4', sprite: 'fisher', x: 17, y: 57, facing: 'right', trainerClass: 'FISHER', party: 9, sight: 0 },
];

describe('Route 21 committed assets', () => {
  it('connects north to Pallet Town and south to Cinnabar Island, both with offset 0', () => {
    expect(route21.connections).toEqual([
      { direction: 'north', mapName: 'PalletTown', offset: 0 },
      { direction: 'south', mapName: 'CinnabarIsland', offset: 0 },
    ]);
    expect(pallet.connections).toEqual([
      { direction: 'north', mapName: 'Route1', offset: 0 },
      { direction: 'south', mapName: 'Route21', offset: 0 },
    ]);
  });

  it('is a 10 by 45 block OVERWORLD map with border block $43, and no warps, signs or hidden events', () => {
    expect([route21.name, route21.width, route21.height, route21.tileset, route21.borderBlock])
      .toEqual(['Route21', 10, 45, 'OVERWORLD', 0x43]);
    expect(route21.blocks).toHaveLength(450);
    expect([route21.warps, route21.signs]).toEqual([[], []]);
    expect(route21).not.toHaveProperty('hiddenEvents');
  });

  it('has the nine trainers in object_event order, with their sprites, positions, facings, classes, parties and sight ranges', () => {
    expect(route21.npcs.map(npc => ({
      id: npc.id, sprite: npc.sprite, x: npc.x, y: npc.y, objectId: npc.objectId, textId: npc.textId,
      movement: npc.movement, direction: npc.direction, trainerClass: npc.trainerClass,
      trainerParty: npc.trainerParty, sightRange: npc.sightRange,
    }))).toEqual(TRAINERS.map((t, i) => ({
      id: t.id, sprite: t.sprite, x: t.x, y: t.y, objectId: i + 1, textId: i + 1, movement: 'stay',
      direction: t.facing, trainerClass: t.trainerClass, trainerParty: t.party, sightRange: t.sight,
    })));
  });

  it('gives each trainer its won and lost pointer to its EndBattleText root, and prints the texts its program holds', () => {
    TRAINERS.forEach((t, i) => {
      const npc = route21.npcs[i];
      expect(npc.endBattleTextLabels, t.who).toEqual({ win: `Route21${t.who}EndBattleText`, lose: `Route21${t.who}EndBattleText` });
      // dialogue is the BattleText program's text minus <DONE>; endBattleText is the EndBattleText text as written;
      // afterBattleText is the AfterBattleText program's text minus <DONE>.
      const battle = data.programs[`_Route21${t.who}BattleText`][0].text;
      const end = data.programs[`_Route21${t.who}EndBattleText`][0].text;
      const after = data.programs[`_Route21${t.who}AfterBattleText`][0].text;
      expect(npc.dialogue + '<DONE>', t.who).toBe(battle);
      expect(npc.endBattleText, t.who).toBe(end);
      expect(npc.afterBattleText + '<DONE>', t.who).toBe(after);
    });
  });

  it('has a TextPointers table of nine trainer handlers, each a text_asm call', () => {
    expect(data.textPointers.Route21_TextPointers).toEqual(Array.from({ length: 9 }, () => ({ call: 'handler' })));
  });

  it('has a text_far root and its child program for each of the 27 trainer texts', () => {
    for (const t of TRAINERS) {
      for (const text of ['BattleText', 'EndBattleText', 'AfterBattleText']) {
        expect(data.programs[`Route21${t.who}${text}`], `${t.who} ${text}`).toEqual([{ op: 'far', program: `_Route21${t.who}${text}` }]);
        expect(data.programs[`_Route21${t.who}${text}`], `${t.who} ${text} child`).toBeDefined();
      }
    }
  });

  it('keeps the static mirrors of the map and the text programs equal to data/', () => {
    for (const file of ['maps/Route21.json', 'maps/PalletTown.json', 'text_programs.json']) {
      const mirror = JSON.parse(readFileSync(`static/${file}`, 'utf8'));
      expect(mirror, file).toEqual(JSON.parse(readFileSync(`data/${file}`, 'utf8')));
    }
  });
});

describe.skipIf(!process.env.ROM_PATH)('Route 21 ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const at = (bank: number, address: number, count: number) =>
    Array.from({ length: count }, (_, i) => rom.readByte(symToOffset(bank, address) + i));
  const HEADER = 0x500f; // sym: 15:500f Route21_h
  const OBJECTS = 0x5031; // sym: 15:5031 Route21_Object
  const TEXT_POINTERS = 0x5ef4; // sym: 15:5ef4 Route21_TextPointers
  const TRAINER_HEADER_0 = 0x5f06; // sym: 15:5f06 Route21TrainerHeader0; each header is 12 bytes

  it('finds the header through the header tables, then its blocks, connections, objects and TextPointers', () => {
    expect(rom.readByte(MAP_HEADER_BANKS + 0x20)).toBe(0x15);
    expect(rom.readWord(MAP_HEADER_PTRS + 2 * 0x20)).toBe(HEADER);
    // tileset, height, width, blocks, TextPointers, script, connection flags (north and south)
    expect(at(0x15, HEADER, 10)).toEqual([0x00, 0x2d, 0x0a, 0x7d, 0x50, 0xf4, 0x5e, 0xdb, 0x5e, 0x0c]);
    // Two connection records, at +10 (north) and +21 (south), each starting with the connected map's id: PALLET_TOWN
    // ($00) and CINNABAR_ISLAND ($08). Both records are extracted now.
    expect([rom.readByte(symToOffset(0x15, HEADER) + 10), rom.readByte(symToOffset(0x15, HEADER) + 21)]).toEqual([0x00, 0x08]);
    expect(rom.readWord(symToOffset(0x15, HEADER) + 32)).toBe(OBJECTS);
    expect(rom.readWord(symToOffset(0x15, HEADER) + 3)).toBe(0x507d); // Route21_Blocks
  });

  it('reads the border, no warps, no signs, and nine object events whose text bytes carry the trainer bit', () => {
    expect(at(0x15, OBJECTS, 4)).toEqual([0x43, 0x00, 0x00, 0x09]);
    const first = at(0x15, OBJECTS + 4, 8);
    // SPRITE_FISHER, y+4, x+4, STAY, FACE_LEFT, TRAINER | TEXT_ROUTE21_FISHER1, OPP_FISHER, party 7
    expect(first).toEqual([0x2f, 28, 8, 0xff, 0xd2, 0x41, 0xd6, 0x07]);
    const textBytes = Array.from({ length: 9 }, (_, i) => rom.readByte(symToOffset(0x15, OBJECTS + 4 + 8 * i) + 5));
    expect(textBytes).toEqual([0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49]);
  });

  it('matches the TextPointers table, each text_asm handler (ld hl, its trainer header) and each trainer header', () => {
    expect(MAP_TEXT_PTRS.Route21).toEqual({ offset: symToOffset(0x15, TEXT_POINTERS), bank: 0x15, count: 9 });
    const sight = TRAINERS.map(t => t.sight);
    TRAINERS.forEach((t, i) => {
      const handler = rom.readWord(symToOffset(0x15, TEXT_POINTERS) + 2 * i);
      const [op, ld, lo, hi] = at(0x15, handler, 4);
      expect([op, ld], t.who).toEqual([0x08, 0x21]); // text_asm; ld hl, nn
      const header = lo | (hi << 8);
      expect(header, t.who).toBe(TRAINER_HEADER_0 + 12 * i);
      const h = symToOffset(0x15, header);
      expect([rom.readByte(h), rom.readByte(h + 1) >> 4], t.who).toEqual([i + 1, sight[i]]);
      const battle = rom.readWord(h + 4);
      const after = rom.readWord(h + 6);
      const won = rom.readWord(h + 8);
      expect(rom.readWord(h + 10), t.who).toBe(won); // lost = won for map trainers
      expect(TEXT_PROGRAM_SYMBOLS, t.who).toContainEqual([`Route21${t.who}EndBattleText`, 0x15, won, true]);
      expect(TEXT_PROGRAM_SYMBOLS, t.who).toContainEqual([`Route21${t.who}BattleText`, 0x15, battle, true]);
      expect(TEXT_PROGRAM_SYMBOLS, t.who).toContainEqual([`Route21${t.who}AfterBattleText`, 0x15, after, true]);
      // Each root is text_far (17h) into bank 29h, where its child body sits.
      for (const [root, child] of [[battle, `_Route21${t.who}BattleText`], [won, `_Route21${t.who}EndBattleText`],
        [after, `_Route21${t.who}AfterBattleText`]] as const) {
        const far = symToOffset(0x15, root);
        expect([rom.readByte(far), rom.readByte(far + 3)], child).toEqual([0x17, 0x29]);
        expect(TEXT_PROGRAM_SYMBOLS, child).toContainEqual([child, 0x29, rom.readWord(far + 1), false]);
      }
    });
  });

  it('re-extracts Route21 and PalletTown, and every text program, byte-for-byte', () => {
    const items = readItemNames(rom);
    const classes = readTrainerClassNames(rom);
    expect(extractMap(rom, 'Route21', items, classes)).toEqual(route21);
    expect(extractMap(rom, 'PalletTown', items, classes)).toEqual(pallet);
    expect(extractTextPrograms(rom)).toEqual(data);
  });
});
