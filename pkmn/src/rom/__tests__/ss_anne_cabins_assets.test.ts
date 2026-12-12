import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, resolveLastMap, type MapData } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { MAP_HEADER_BANKS, MAP_HEADER_PTRS, MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import { meetMusicFor } from '../../battle/trainer_flow';

const ROM_PATH = process.env.ROM_PATH;
const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
const maps = Object.fromEntries(['SSAnne1F', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow',
  'SSAnne1FRooms', 'SSAnneB1F', 'SSAnneB1FRooms']
  .map(name => [name, JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData])) as Record<string, MapData>;
const text = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as ReturnType<typeof extractTextPrograms>;
const trainers = JSON.parse(readFileSync('data/trainers.json', 'utf8')) as Record<string, {
  id: number; pic: string; displayName: string; baseMoney: number; aiModifiers: number[];
  parties: { species: string; level: number }[][];
}>;
const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as {
  states: { map: number; object: number; on: boolean }[];
};

const TRAINERS = [
  { map: 'SSAnne1FRooms', id: 'gentleman1', who: 'Gentleman1', trainerClass: 'GENTLEMAN', party: 0, sight: 2, event: 0x5f1 },
  { map: 'SSAnne1FRooms', id: 'gentleman2', who: 'Gentleman2', trainerClass: 'GENTLEMAN', party: 1, sight: 3, event: 0x5f2 },
  { map: 'SSAnne1FRooms', id: 'youngster', who: 'Youngster', trainerClass: 'YOUNGSTER', party: 7, sight: 2, event: 0x5f3 },
  { map: 'SSAnne1FRooms', id: 'cooltrainer_f', who: 'CooltrainerF', trainerClass: 'LASS', party: 10, sight: 2, event: 0x5f4 },
  { map: 'SSAnneB1FRooms', id: 'sailor1', who: 'Sailor1', trainerClass: 'SAILOR', party: 2, sight: 2, event: 0x611 },
  { map: 'SSAnneB1FRooms', id: 'sailor2', who: 'Sailor2', trainerClass: 'SAILOR', party: 3, sight: 3, event: 0x612 },
  { map: 'SSAnneB1FRooms', id: 'sailor3', who: 'Sailor3', trainerClass: 'SAILOR', party: 4, sight: 2, event: 0x613 },
  { map: 'SSAnneB1FRooms', id: 'sailor4', who: 'Sailor4', trainerClass: 'SAILOR', party: 5, sight: 2, event: 0x614 },
  { map: 'SSAnneB1FRooms', id: 'sailor5', who: 'Sailor5', trainerClass: 'SAILOR', party: 6, sight: 2, event: 0x615 },
  { map: 'SSAnneB1FRooms', id: 'fisher', who: 'Fisher', trainerClass: 'FISHER', party: 1, sight: 3, event: 0x616 },
  { map: 'SSAnne2FRooms', id: 'gentleman1', who: 'Gentleman1', trainerClass: 'GENTLEMAN', party: 2, sight: 2, event: 0x601 },
  { map: 'SSAnne2FRooms', id: 'fisher', who: 'Fisher', trainerClass: 'FISHER', party: 0, sight: 3, event: 0x602 },
  { map: 'SSAnne2FRooms', id: 'gentleman2', who: 'Gentleman2', trainerClass: 'GENTLEMAN', party: 4, sight: 3, event: 0x603 },
  { map: 'SSAnne2FRooms', id: 'cooltrainer_f', who: 'CooltrainerF', trainerClass: 'LASS', party: 11, sight: 2, event: 0x604 },
  { map: 'SSAnneBow', id: 'sailor2', who: 'Sailor2', trainerClass: 'SAILOR', party: 0, sight: 3, event: 0x5c4 },
  { map: 'SSAnneBow', id: 'sailor3', who: 'Sailor3', trainerClass: 'SAILOR', party: 1, sight: 3, event: 0x5c5 },
] as const;

const MAP_HEADERS = [
  { map: 'SSAnne2F', id: 0x60, bank: 0x18, header: 0x53de, objects: 0x5542, height: 9, width: 20, border: 0x0c, textCount: 3 },
  { map: 'SSAnne2FRooms', id: 0x67, bank: 0x18, header: 0x5b68, objects: 0x5ca4, height: 8, width: 12, border: 0x0c, textCount: 13 },
  { map: 'SSAnne3F', id: 0x61, bank: 0x11, header: 0x49bf, objects: 0x49d5, height: 3, width: 10, border: 0x0c, textCount: 1 },
  { map: 'SSAnneBow', id: 0x63, bank: 0x18, header: 0x56d0, objects: 0x5759, height: 7, width: 10, border: 0x23, textCount: 5 },
  { map: 'SSAnne1FRooms', id: 0x66, bank: 0x18, header: 0x5993, objects: 0x5a89, height: 8, width: 12, border: 0x0c, textCount: 11 },
  { map: 'SSAnneB1F', id: 0x62, bank: 0x18, header: 0x5650, objects: 0x5660, height: 4, width: 15, border: 0x0c, textCount: 0 },
  { map: 'SSAnneB1FRooms', id: 0x68, bank: 0x18, header: 0x5d60, objects: 0x5e8c, height: 8, width: 12, border: 0x0c, textCount: 11 },
] as const;

const symbol = (name: string): readonly [string, number, number, boolean] => {
  const found = TEXT_PROGRAM_SYMBOLS.find(entry => entry[0] === name);
  if (!found) throw new Error(`missing text symbol ${name}`);
  return found;
};

describe('C2 checkpoint-02/03 committed S.S. Anne assets', () => {
  it('pins the ship map shapes, 1F stair fix, object slots, items and toggle states', () => {
    expect(MAP_HEADERS.map(({ map, id }) => [map, id])).toEqual([
      ['SSAnne2F', 0x60], ['SSAnne2FRooms', 0x67], ['SSAnne3F', 0x61], ['SSAnneBow', 0x63],
      ['SSAnne1FRooms', 0x66], ['SSAnneB1F', 0x62], ['SSAnneB1FRooms', 0x68],
    ]);
    for (const { map: name, height, width } of MAP_HEADERS) {
      expect([maps[name].tileset, maps[name].height, maps[name].width, maps[name].borderBlock], name)
        .toEqual(['SHIP', height, width, MAP_HEADERS.find(item => item.map === name)!.border]);
      expect(maps[name].blocks).toHaveLength(height * width);
      expect(maps[name].signs).toEqual([]);
    }
    expect(maps.SSAnne1F.warps.slice(2, 8).map(w => [w.destMap, w.destWarpId]))
      .toEqual(Array.from({ length: 6 }, (_, i) => ['SSAnne1FRooms', i]));
    expect(maps.SSAnne1F.warps[8]).toEqual({ x: 2, y: 6, destMap: 'SSAnne2F', destWarpId: 6 });
    expect(maps.SSAnne1F.warps[9]).toEqual({ x: 37, y: 15, destMap: 'SSAnneB1F', destWarpId: 5 });
    expect(maps.SSAnne2F.warps.map(w => [w.destMap, w.destWarpId])).toEqual([
      ['SSAnne2FRooms', 0], ['SSAnne2FRooms', 2], ['SSAnne2FRooms', 4], ['SSAnne2FRooms', 6],
      ['SSAnne2FRooms', 8], ['SSAnne2FRooms', 10], ['SSAnne1F', 8], ['SSAnne3F', 1], ['SSAnneCaptainsRoom', 0],
    ]);
    expect(maps.SSAnne2FRooms.warps.map(w => [w.x, w.y, w.destWarpId])).toEqual([
      [2, 5, 0], [3, 5, 0], [12, 5, 1], [13, 5, 1], [22, 5, 2], [23, 5, 2],
      [2, 15, 3], [3, 15, 3], [12, 15, 4], [13, 15, 4], [22, 15, 5], [23, 15, 5],
    ]);
    expect(maps.SSAnne3F.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
      [0, 3, 'SSAnneBow', 0], [19, 3, 'SSAnne2F', 7],
    ]);
    expect(maps.SSAnneBow.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
      [13, 6, 'SSAnne3F', 0], [13, 7, 'SSAnne3F', 0],
    ]);
    expect(maps.SSAnne2F.npcs.map(npc => [npc.objectId, npc.id, npc.textId])).toEqual([
      [1, 'waiter', 1], [2, 'rival', 2],
    ]);
    expect(maps.SSAnne2FRooms.npcs.map(npc => [npc.objectId, npc.id, npc.textId])).toEqual([
      [1, 'gentleman1', 1], [2, 'fisher', 2], [3, 'gentleman2', 3], [4, 'cooltrainer_f', 4],
      [5, 'gentleman3', 5], [6, 'max_ether', 6], [7, 'gentleman4', 7], [8, 'gramps', 8],
      [9, 'rare_candy', 9], [10, 'gentleman5', 10], [11, 'little_boy', 11],
      [12, 'brunette_girl', 12], [13, 'beauty', 13],
    ]);
    expect(maps.SSAnne3F.npcs.map(npc => [npc.id, npc.x, npc.y, npc.walkDir])).toEqual([['sailor', 9, 3, 'left_right']]);
    expect(maps.SSAnneBow.npcs.map(npc => [npc.objectId, npc.id, npc.textId])).toEqual([
      [1, 'super_nerd', 1], [2, 'sailor1', 2], [3, 'cooltrainer_m', 3], [4, 'sailor2', 4], [5, 'sailor3', 5],
    ]);
    expect(maps.SSAnne1FRooms.npcs.map(npc => [npc.objectId, npc.id, npc.textId])).toEqual([
      [1, 'gentleman1', 1], [2, 'gentleman2', 2], [3, 'youngster', 3], [4, 'cooltrainer_f', 4],
      [5, 'girl1', 5], [6, 'middle_aged_man', 6], [7, 'little_girl', 7], [8, 'wigglytuff', 8],
      [9, 'girl2', 9], [10, 'tm_body_slam', 10], [11, 'gentleman3', 11],
    ]);
    expect(maps.SSAnneB1FRooms.npcs.map(npc => [npc.objectId, npc.id, npc.textId])).toEqual([
      [1, 'sailor1', 1], [2, 'sailor2', 2], [3, 'sailor3', 3], [4, 'sailor4', 4], [5, 'sailor5', 5],
      [6, 'fisher', 6], [7, 'super_nerd', 7], [8, 'machoke', 8], [9, 'ether', 9], [10, 'tm_rest', 10],
      [11, 'max_potion', 11],
    ]);
    expect(maps.SSAnneB1FRooms.hiddenEvents).toEqual([
      { x: 3, y: 1, item: 'HYPER_POTION', flag: 'HIDDEN_ITEM_SS_ANNE_B1F_ROOMS_HYPER_POTION' },
    ]);
    expect(maps.SSAnne1FRooms.npcs.filter(npc => npc.id === 'girl1' || npc.id === 'gentleman3')
      .map(npc => [npc.id, npc.x, npc.y, npc.movement, npc.walkDir])).toEqual([
      ['girl1', 22, 3, 'walk', 'up_down'], ['gentleman3', 21, 13, 'walk', 'left_right'],
    ]);
    expect(maps.SSAnne1FRooms.npcs.filter(npc => npc.item).map(npc => [npc.id, npc.item]))
      .toEqual([['tm_body_slam', 'TM08']]);
    expect(maps.SSAnneB1FRooms.npcs.filter(npc => npc.item).map(npc => [npc.id, npc.item]))
      .toEqual([['ether', 'ETHER'], ['tm_rest', 'TM44'], ['max_potion', 'MAX_POTION']]);
    expect(maps.SSAnne2FRooms.npcs.filter(npc => npc.item).map(npc => [npc.objectId, npc.item]))
      .toEqual([[6, 'MAX_ETHER'], [9, 'RARE_CANDY']]);
    expect(toggles.states.filter(row => [0x60, 0x66, 0x67, 0x68].includes(row.map)))
      .toEqual([{ map: 0x60, object: 2, on: false }, { map: 0x66, object: 10, on: true },
        { map: 0x67, object: 6, on: true }, { map: 0x67, object: 9, on: true },
        { map: 0x68, object: 9, on: true },
        { map: 0x68, object: 10, on: true }, { map: 0x68, object: 11, on: true }]);
  });

  it('pins all sixteen trainer classes, zero-based party indexes, header ranges, party data and beaten event IDs', () => {
    expect(TRAINERS.map(t => [t.id, t.trainerClass, t.party, t.sight, t.event])).toEqual([
      ['gentleman1', 'GENTLEMAN', 0, 2, 0x5f1], ['gentleman2', 'GENTLEMAN', 1, 3, 0x5f2],
      ['youngster', 'YOUNGSTER', 7, 2, 0x5f3], ['cooltrainer_f', 'LASS', 10, 2, 0x5f4],
      ['sailor1', 'SAILOR', 2, 2, 0x611], ['sailor2', 'SAILOR', 3, 3, 0x612],
      ['sailor3', 'SAILOR', 4, 2, 0x613], ['sailor4', 'SAILOR', 5, 2, 0x614],
      ['sailor5', 'SAILOR', 6, 2, 0x615], ['fisher', 'FISHER', 1, 3, 0x616],
      ['gentleman1', 'GENTLEMAN', 2, 2, 0x601], ['fisher', 'FISHER', 0, 3, 0x602],
      ['gentleman2', 'GENTLEMAN', 4, 3, 0x603], ['cooltrainer_f', 'LASS', 11, 2, 0x604],
      ['sailor2', 'SAILOR', 0, 3, 0x5c4], ['sailor3', 'SAILOR', 1, 3, 0x5c5],
    ]);
    for (const trainer of TRAINERS) {
      const npc = maps[trainer.map].npcs.find(candidate => candidate.id === trainer.id)!;
      expect([npc.trainerClass, npc.trainerParty, npc.sightRange], trainer.id)
        .toEqual([trainer.trainerClass, trainer.party, trainer.sight]);
      expect(trainers[trainer.trainerClass].parties[trainer.party], trainer.id).toBeDefined();
      expect(npc.endBattleTextLabels, trainer.id).toEqual({
        win: `${trainer.map}${trainer.who}EndBattleText`, lose: `${trainer.map}${trainer.who}EndBattleText`,
      });
    }
    expect(trainers.GENTLEMAN.parties.slice(0, 2)).toEqual([
      [{ species: 'GROWLITHE', level: 18 }, { species: 'GROWLITHE', level: 18 }],
      [{ species: 'NIDORAN_M', level: 19 }, { species: 'NIDORAN_F', level: 19 }],
    ]);
    expect(trainers.GENTLEMAN.parties.slice(2, 5)).toEqual([
      [{ species: 'VOLTORB', level: 22 }, { species: 'MAGNEMITE', level: 22 }],
      [{ species: 'PRIMEAPE', level: 48 }],
      [{ species: 'GROWLITHE', level: 17 }, { species: 'PONYTA', level: 17 }],
    ]);
    expect(trainers.GENTLEMAN.parties[4]).toEqual([
      { species: 'GROWLITHE', level: 17 }, { species: 'PONYTA', level: 17 },
    ]);
    expect(trainers.FISHER.parties[0]).toEqual([
      { species: 'GOLDEEN', level: 17 }, { species: 'TENTACOOL', level: 17 }, { species: 'GOLDEEN', level: 17 },
    ]);
    expect(trainers.LASS.parties[11]).toEqual([{ species: 'JIGGLYPUFF', level: 20 }]);
    expect(trainers.YOUNGSTER.parties[7]).toEqual([{ species: 'NIDORAN_M', level: 21 }]);
    expect(trainers.LASS.parties[10]).toEqual([
      { species: 'PIDGEY', level: 18 }, { species: 'NIDORAN_F', level: 18 },
    ]);
    expect(trainers.SAILOR.parties.slice(2, 7)).toEqual([
      [{ species: 'SHELLDER', level: 21 }],
      [{ species: 'HORSEA', level: 17 }, { species: 'SHELLDER', level: 17 }, { species: 'TENTACOOL', level: 17 }],
      [{ species: 'TENTACOOL', level: 18 }, { species: 'STARYU', level: 18 }],
      [{ species: 'HORSEA', level: 17 }, { species: 'HORSEA', level: 17 }, { species: 'HORSEA', level: 17 }],
      [{ species: 'MACHOP', level: 20 }],
    ]);
    expect(trainers.FISHER.parties[1]).toEqual([
      { species: 'TENTACOOL', level: 17 }, { species: 'STARYU', level: 17 }, { species: 'SHELLDER', level: 17 },
    ]);
    const classDetails = [
      ['GENTLEMAN', 41, 'gentleman.png', 'GENTLEMAN', 70, [1, 2], 'meetmaletrainer'],
      ['YOUNGSTER', 1, 'youngster.png', 'YOUNGSTER', 15, [], 'meetmaletrainer'],
      ['LASS', 3, 'lass.png', 'LASS', 15, [1], 'meetfemaletrainer'],
      ['SAILOR', 4, 'sailor.png', 'SAILOR', 30, [1, 3], 'meetmaletrainer'],
      ['FISHER', 14, 'fisher.png', 'FISHERMAN', 35, [1, 3], 'meetmaletrainer'],
    ] as const;
    for (const [className, id, pic, displayName, baseMoney, aiModifiers, music] of classDetails) {
      expect([trainers[className].id, trainers[className].pic, trainers[className].displayName,
        trainers[className].baseMoney, trainers[className].aiModifiers], className)
        .toEqual([id, pic, displayName, baseMoney, aiModifiers]);
      expect(meetMusicFor(className), className).toBe(music);
    }
    const specialMoves = readFileSync(resolve(REFS, 'data/trainers/special_moves.asm'), 'utf8');
    for (const trainer of TRAINERS)
      expect(specialMoves, trainer.id).not.toMatch(new RegExp(`^\\s*db\\s+${trainer.trainerClass},\\s*${trainer.party + 1}\\s*$`, 'm'));
  });

  it('pins map parents used for LAST_MAP and the Vermilion palette', () => {
    expect(['SSAnne1FRooms', 'SSAnneB1F', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow']
      .map(resolveLastMap)).toEqual(Array(6).fill('SSAnne1F'));
    expect(resolveLastMap('SSAnneB1FRooms')).toBe('SSAnneB1F');
  });

  it('keeps both data and static copies synchronized for maps, text, toggles and battle transitions', () => {
    for (const file of [
      'maps/SSAnne1F.json', 'maps/SSAnne2F.json', 'maps/SSAnne2FRooms.json', 'maps/SSAnne3F.json', 'maps/SSAnneBow.json',
      'maps/SSAnne1FRooms.json', 'maps/SSAnneB1F.json', 'maps/SSAnneB1FRooms.json',
      'text_programs.json', 'toggleable_objects.json', 'battle_transitions.json', 'map_sprite_sets.json',
    ]) {
      expect(JSON.parse(readFileSync(`static/${file}`, 'utf8')), file)
        .toEqual(JSON.parse(readFileSync(`data/${file}`, 'utf8')));
    }
  });
});

describe.skipIf(!ROM_PATH)('C2 checkpoint-02 cabin ROM parity', () => {
  const bytes = ROM_PATH ? readFileSync(ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const symText = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
    { encoding: 'utf8', windowsHide: true });
  const at = (bank: number, address: number, count: number) =>
    Array.from({ length: count }, (_, i) => rom.readByte(symToOffset(bank, address) + i));
  const bankAddress = (offset: number) => 0x4000 + (offset & 0x3fff);
  const sourceSymbol = (name: string): readonly [number, number] => {
    const found = new RegExp(`^([0-9a-f]{2}):([0-9a-f]{4})\\s+${name}$`, 'im').exec(symText);
    if (!found) throw new Error(`missing ROM symbol ${name}`);
    return [parseInt(found[1], 16), parseInt(found[2], 16)];
  };

  it('resolves each map ID to its source bank header and object table', () => {
    for (const entry of MAP_HEADERS) {
      expect(symText).toContain(`${entry.bank.toString(16).padStart(2, '0')}:${entry.header.toString(16).padStart(4, '0')} ${entry.map}_h`);
      expect(symText).toContain(`${entry.bank.toString(16).padStart(2, '0')}:${entry.objects.toString(16).padStart(4, '0')} ${entry.map}_Object`);
      expect(rom.readByte(MAP_HEADER_BANKS + entry.id), entry.map).toBe(entry.bank);
      expect(rom.readWord(MAP_HEADER_PTRS + entry.id * 2), entry.map).toBe(entry.header);
      expect(at(entry.bank, entry.header, 3), entry.map).toEqual([13, entry.height, entry.width]);
      expect(rom.readByte(symToOffset(entry.bank, entry.header) + 9), entry.map).toBe(0);
      expect(rom.readWord(symToOffset(entry.bank, entry.header) + 10), entry.map).toBe(entry.objects);
      expect(rom.readByte(symToOffset(entry.bank, entry.objects)), `${entry.map} border`).toBe(entry.border);
    }
  });

  it('matches each TextPointers table, map text-handler opcode and trainer flag/header pointer', () => {
    for (const entry of MAP_HEADERS) {
      const table = MAP_TEXT_PTRS[entry.map];
      expect(table).toBeDefined();
      expect(table!.bank).toBe(entry.bank);
      expect(table!.count).toBe(entry.textCount);
      expect(symText).toContain(`${entry.bank.toString(16).padStart(2, '0')}:${bankAddress(table!.offset).toString(16).padStart(4, '0')} ${entry.map}_TextPointers`);
    }
    const upperRoots = [
      'SSAnne1FRoomsGentleman1Text', 'SSAnne1FRoomsGentleman2Text', 'SSAnne1FRoomsYoungsterText',
      'SSAnne1FRoomsCooltrainerFText', 'SSAnne1FRoomsGirl1Text', 'SSAnne1FRoomsMiddleAgedManText',
      'SSAnne1FRoomsLittleGirlText', 'SSAnne1FRoomsWigglytuffText', 'SSAnne1FRoomsGirl2Text',
      null, 'SSAnne1FRoomsGentleman3Text',
    ];
    const lowerRoots = [
      'SSAnneB1FRoomsSailor1Text', 'SSAnneB1FRoomsSailor2Text', 'SSAnneB1FRoomsSailor3Text',
      'SSAnneB1FRoomsSailor4Text', 'SSAnneB1FRoomsSailor5Text', 'SSAnneB1FRoomsFisherText',
      'SSAnneB1FRoomsSuperNerdText', 'SSAnneB1FRoomsMachokeText', null, null, null,
    ];
    for (const [mapName, names] of [['SSAnne1FRooms', upperRoots], ['SSAnneB1FRooms', lowerRoots]] as const) {
      const table = MAP_TEXT_PTRS[mapName]!;
      for (const [index, name] of names.entries()) {
        const pointer = rom.readWord(table.offset + index * 2);
        if (name === null) {
          expect(pointer, `${mapName}:${index + 1} PickUpItemText`).toBe(0x23ef);
          expect(rom.readByte(pointer), 'PickUpItemText is text_asm').toBe(0x08);
          continue;
        }
        const trainer = TRAINERS.find(row => `${row.map}${row.who}Text` === name);
        const [labelBank, labelAddress] = trainer ? sourceSymbol(name) : symbol(name).slice(1, 3) as [number, number];
        expect([labelBank, pointer], `${mapName}:${index + 1}`).toEqual([0x18, labelAddress]);
        const handlerOffset = rom.resolvePointer(0x18, pointer);
        if (trainer) {
          const headerAddress = (mapName === 'SSAnne1FRooms' ? 0x59ce : 0x5d9b)
            + 12 * TRAINERS.filter(row => row.map === mapName).indexOf(trainer);
          expect([rom.readByte(handlerOffset), rom.readByte(handlerOffset + 1), rom.readWord(handlerOffset + 2)], name)
            .toEqual([0x08, 0x21, headerAddress]);
        } else {
          expect(rom.readByte(handlerOffset), name).toBe(0x17); // text_far root
        }
      }
    }
    const wiggly = rom.resolvePointer(0x18, 0x5a27);
    const machoke = rom.resolvePointer(0x18, 0x5e20);
    expect(at(0x18, 0x5a27, 7)).toEqual([0x17, 0xd5, 0x55, 0x26, 0x08, 0x3e, 0x65]);
    expect(at(0x18, 0x5e20, 7)).toEqual([0x17, 0xa9, 0x5b, 0x26, 0x08, 0x3e, 0x29]);
    expect([wiggly, machoke]).toEqual([symToOffset(0x18, 0x5a27), symToOffset(0x18, 0x5e20)]);
  });

  it('matches all sixteen trainer headers, sight ranges, event flag indexes and source text_far children', () => {
    const headers = { SSAnne1FRooms: 0x59ce, SSAnneB1FRooms: 0x5d9b, SSAnne2FRooms: 0x5ba7, SSAnneBow: 0x56ff };
    const wEventFlags = 0xd746;
    for (const trainer of TRAINERS) {
      const groupIndex = TRAINERS.filter(row => row.map === trainer.map).indexOf(trainer);
      const header = headers[trainer.map] + groupIndex * 12;
      const offset = symToOffset(0x18, header);
      const bit = groupIndex + (trainer.map === 'SSAnneBow' ? 4 : 1);
      expect([rom.readByte(offset), rom.readByte(offset + 1) >> 4], trainer.id).toEqual([bit, trainer.sight]);
      expect(rom.readWord(offset + 2), trainer.id).toBe(wEventFlags + Math.floor((trainer.event - bit) / 8));
      const expectedPointers = (['BattleText', 'AfterBattleText', 'EndBattleText', 'EndBattleText'] as const).map(kind => {
        const name = `${trainer.map}${trainer.who}${kind}`;
        const entry = symbol(name);
        expect(entry.slice(1, 3), name).toEqual([0x18, rom.readWord(offset + ({
          BattleText: 4, AfterBattleText: 6, EndBattleText: 8,
        } as const)[kind])]);
        return rom.readWord(offset + ({ BattleText: 4, AfterBattleText: 6, EndBattleText: 8 } as const)[kind]);
      });
      expect(rom.readWord(offset + 10), `${trainer.id} loses to same text`).toBe(expectedPointers[3]!);
      const textTable = MAP_TEXT_PTRS[trainer.map]!;
      const textId = trainer.map === 'SSAnneBow' ? groupIndex + 4 : groupIndex + 1;
      const textHandler = rom.readWord(textTable.offset + (textId - 1) * 2);
      const code = rom.resolvePointer(0x18, textHandler);
      expect(at(0x18, textHandler, 4), trainer.id).toEqual([0x08, 0x21, header & 0xff, header >> 8]);
      expect(rom.readWord(code + 2), trainer.id).toBe(header);
      for (const kind of ['BattleText', 'AfterBattleText', 'EndBattleText']) {
        const root = `${trainer.map}${trainer.who}${kind}`;
        const child = `_${root}`;
        const [, , address] = symbol(root);
        const p = symToOffset(0x18, address);
        expect(at(0x18, address, 5), root).toEqual([0x17, rom.readByte(p + 1), rom.readByte(p + 2), 0x26, 0x50]);
        expect(symbol(child).slice(1, 3), child).toEqual([0x26, rom.readWord(p + 1)]);
      }
    }
    expect(symText).toContain('00:d746 wEventFlags');
  });

  it('checks upper-deck text opcodes, Bow def_trainers 4 header links and bank-$3c PrintText farcalls', () => {
    const opcodes: Record<string, number[]> = {
      SSAnne2F: [0x17, 0x08, 0x17],
      SSAnne2FRooms: Array(13).fill(0x08),
      SSAnne3F: [0x17],
      SSAnneBow: [0x17, 0x17, 0x17, 0x08, 0x08],
    };
    for (const [mapName, expected] of Object.entries(opcodes)) {
      const table = MAP_TEXT_PTRS[mapName]!;
      expect(table.count, mapName).toBe(expected.length);
      expected.forEach((opcode, index) => {
        const pointer = rom.readWord(table.offset + index * 2);
        const handler = pointer < 0x4000 ? pointer : rom.resolvePointer(table.bank, pointer);
        expect(rom.readByte(handler), `${mapName}:${index + 1}`).toBe(opcode);
      });
    }

    const trainerHandlers = [
      ...TRAINERS.filter(t => t.map === 'SSAnne2FRooms').map((trainer, index) => ({ trainer, textId: index + 1, header: 0x5ba7 + index * 12 })),
      ...TRAINERS.filter(t => t.map === 'SSAnneBow').map((trainer, index) => ({ trainer, textId: index + 4, header: 0x56ff + index * 12 })),
    ];
    for (const { trainer, textId, header } of trainerHandlers) {
      const npc = maps[trainer.map].npcs.find(n => n.id === trainer.id)!;
      expect(npc.objectId, trainer.id).toBe(textId);
      const pointer = rom.readWord(MAP_TEXT_PTRS[trainer.map]!.offset + (textId - 1) * 2);
      const code = rom.resolvePointer(0x18, pointer);
      expect([rom.readByte(code), rom.readByte(code + 1), rom.readWord(code + 2)], trainer.id)
        .toEqual([0x08, 0x21, header]);
    }
    const bowScripts = readFileSync(resolve(REFS, 'scripts/SSAnneBow.asm'), 'utf8');
    expect(bowScripts).toMatch(/SSAnne5TrainerHeaders:\s*\n\s*def_trainers 4/);
    expect(bowScripts).toContain('ld hl, SSAnne5TrainerHeader0');
    expect(bowScripts).toContain('ld hl, SSAnne5TrainerHeader1');

    const helpers = [
      [10, 0x6570, 0x6577], [11, 0x657c, 0x6583], [12, 0x6588, 0x658f], [13, 0x6594, 0x659b],
    ] as const;
    for (const [textId, helper, body] of helpers) {
      const pointer = rom.readWord(MAP_TEXT_PTRS.SSAnne2FRooms!.offset + (textId - 1) * 2);
      const handler = rom.resolvePointer(0x18, pointer);
      expect(at(0x18, pointer, 9).slice(0, 7), `farcall for text ${textId}`)
        .toEqual([0x08, 0x06, 0x3c, 0x21, helper & 0xff, helper >> 8, 0xcd]);
      expect(at(0x3c, helper, 7).slice(0, 3), `helper ${helper.toString(16)}`).toEqual([0x21, body & 0xff, body >> 8]);
      expect(rom.readByte(symToOffset(0x3c, helper) + 6)).toBe(0xc9);
      expect([rom.readByte(symToOffset(0x3c, body)), rom.readByte(symToOffset(0x3c, body) + 3)])
        .toEqual([0x17, 0x26]);
      expect(handler).toBe(symToOffset(0x18, pointer));
    }
  });

  it('re-extracts all upper decks and cabins, the updated 1F warps and every text program from ROM', () => {
    const items = readItemNames(rom);
    const classes = readTrainerClassNames(rom);
    for (const name of ['SSAnne1F', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow',
      'SSAnne1FRooms', 'SSAnneB1F', 'SSAnneB1FRooms'])
      expect(extractMap(rom, name, items, classes), name).toEqual(maps[name]);
    expect(extractTextPrograms(rom)).toEqual(text);
  });
});
