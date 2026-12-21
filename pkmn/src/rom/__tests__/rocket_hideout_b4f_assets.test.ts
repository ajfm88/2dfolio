import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SFX_FILES, SFX_IDS } from '../../audio/sound_ids';
import { BinaryReader } from '../binary_reader';
import { extractSfx, SFX_HEADERS } from '../extractors/audio';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { extractToggleableObjects } from '../extractors/toggleable_objects';
import { MAP_HEADER_BANKS, MAP_HEADER_PTRS, MAP_TEXT_PTRS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

describe.skipIf(!process.env.ROM_PATH)('D4 checkpoint-06a Rocket Hideout B4F and elevator ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(Uint8Array.from(bytes).buffer);

  it('re-extracts both maps, their warps, objects, Rocket header, and hidden item', () => {
    const items = readItemNames(rom), trainers = readTrainerClassNames(rom);
    const b4f = JSON.parse(readFileSync('data/maps/RocketHideoutB4F.json', 'utf8'));
    const elevator = JSON.parse(readFileSync('data/maps/RocketHideoutElevator.json', 'utf8'));

    expect(EXTRACTABLE_MAPS.RocketHideoutB4F).toBe(0xca);
    expect(EXTRACTABLE_MAPS.RocketHideoutElevator).toBe(0xcb);
    expect(rom.readByte(MAP_HEADER_BANKS + 0xca)).toBe(0x11);
    expect(rom.readWord(MAP_HEADER_PTRS + 0xca * 2)).toBe(0x54f1);
    expect(rom.readByte(MAP_HEADER_BANKS + 0xcb)).toBe(0x11);
    expect(rom.readWord(MAP_HEADER_PTRS + 0xcb * 2)).toBe(0x5958);
    expect(MAP_TEXT_PTRS.RocketHideoutB4F).toEqual({ offset: symToOffset(0x11, 0x575f), bank: 0x11, count: 13 });
    expect(MAP_TEXT_PTRS.RocketHideoutElevator).toEqual({ offset: symToOffset(0x11, 0x59bf), bank: 0x11, count: 1 });
    expect(extractMap(rom, 'RocketHideoutB4F', items, trainers)).toEqual(b4f);
    expect(extractMap(rom, 'RocketHideoutElevator', items, trainers)).toEqual(elevator);
    expect(b4f).toMatchObject({
      name: 'RocketHideoutB4F', width: 15, height: 12, tileset: 'FACILITY', borderBlock: 0x2e,
      warps: [
        { x: 19, y: 10, destMap: 'RocketHideoutB3F', destWarpId: 1 },
        { x: 24, y: 15, destMap: 'RocketHideoutElevator', destWarpId: 0 },
        { x: 25, y: 15, destMap: 'RocketHideoutElevator', destWarpId: 1 },
      ],
      npcs: [
        { id: 'giovanni', x: 25, y: 3, direction: 'down' },
        { id: 'james', x: 25, y: 10 }, { id: 'jessie', x: 24, y: 10 },
        { id: 'rocket', x: 11, y: 2, direction: 'down', trainerClass: 'ROCKET', trainerParty: 17, sightRange: 1,
          endBattleText: 'No!<PROMPT>', endBattleTextLabels: { win: 'RocketHideoutB4FRocketEndBattleText', lose: 'RocketHideoutB4FRocketEndBattleText' },
          afterBattleText: 'Oh no! I dropped\nthe LIFT KEY!' },
        { id: 'hp_up', x: 10, y: 12, item: 'HP_UP' }, { id: 'tm_razor_wind', x: 9, y: 4, item: 'TM02' },
        { id: 'iron', x: 12, y: 20, item: 'IRON' }, { id: 'silph_scope', x: 25, y: 2, item: 'SILPH_SCOPE' },
        { id: 'lift_key', x: 10, y: 2, item: 'LIFT_KEY' },
      ],
      hiddenEvents: [{ x: 25, y: 1, item: 'SUPER_POTION', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B4F_SUPER_POTION' }],
    });
    expect(elevator).toMatchObject({
      name: 'RocketHideoutElevator', width: 3, height: 4, tileset: 'LOBBY', borderBlock: 0x0f,
      warps: [
        { x: 2, y: 1, destMap: 'RocketHideoutB1F', destWarpId: 2 },
        { x: 3, y: 1, destMap: 'RocketHideoutB1F', destWarpId: 4 },
      ], signs: [{ textId: 1, x: 1, y: 1, text: '' }], npcs: [],
    });

    const toggles = extractToggleableObjects(rom);
    expect(toggles.mapFirst.RocketHideoutB4F).toBe(0x85);
    expect(toggles.states.slice(0x85, 0x8d)).toEqual([
      { map: 0xca, object: 1, on: true }, { map: 0xca, object: 2, on: false },
      { map: 0xca, object: 3, on: false }, { map: 0xca, object: 5, on: true },
      { map: 0xca, object: 6, on: true }, { map: 0xca, object: 7, on: true },
      { map: 0xca, object: 8, on: false }, { map: 0xca, object: 9, on: false },
    ]);
  });

  it('reads all B4F text pointers, elevator text, the three floor rows, and bank-$02 shake sounds', () => {
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['RocketHideoutB4FRocketEndBattleText', 0x11, 0x5822, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_RocketHideoutB4FRocketEndBattleText', 0x26, 0x64f9, false]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['RocketHideoutElevatorText', 0x11, 0x59c1, true]);
    const extracted = extractTextPrograms(rom);
    const committed = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));
    expect(extracted.textPointers.RocketHideoutB4F_TextPointers).toHaveLength(13);
    expect(extracted.textPointers.RocketHideoutB4F_TextPointers).toEqual(committed.textPointers.RocketHideoutB4F_TextPointers);
    expect(extracted.textPointers.RocketHideoutElevator_TextPointers).toEqual(committed.textPointers.RocketHideoutElevator_TextPointers);
    expect(extracted.programs.RocketHideoutB4FRocketEndBattleText).toEqual([
      { op: 'far', program: '_RocketHideoutB4FRocketEndBattleText' }, { op: 'promptButton' }, { op: 'asm' },
    ]);
    expect(extracted.programs['RocketHideoutElevatorText.AppearsToNeedKeyText']).toEqual([
      { op: 'far', program: '_RocketHideoutElevatorAppearsToNeedKeyText' }, { op: 'waitButton' },
    ]);

    const itemNames = readItemNames(rom);
    const floorBytes = Array.from(rom.readBytes(symToOffset(0x11, 0x59a8), 5));
    const warpBytes = Array.from(rom.readBytes(symToOffset(0x11, 0x59ad), 6));
    expect(floorBytes[0]).toBe(3);
    expect(floorBytes.slice(1, 4).map(id => itemNames[id])).toEqual(['B1F', 'B2F', 'B4F']);
    expect(floorBytes[4]).toBe(0xff);
    expect(warpBytes).toEqual([4, 0xc7, 4, 0xc8, 2, 0xca]);

    expect(SFX_HEADERS.collision).toEqual({ bank: 0x02, addr: 0x421c });
    expect(SFX_HEADERS.safari_zone_pa).toEqual({ bank: 0x02, addr: 0x422b });
    expect(SFX_IDS.collision).toBe(0xb4);
    expect(SFX_IDS.safari_zone_pa).toBe(0xb9);
    expect(SFX_FILES[0x02][0xb4]).toBe('collision');
    expect(SFX_FILES[0x02][0xb9]).toBe('safari_zone_pa');
    expect(SFX_FILES[0x1f][0xb9]).toBeUndefined();
    expect(extractSfx(rom, 'collision')).toEqual(JSON.parse(readFileSync('data/audio/sfx/collision.json', 'utf8')));
    expect(extractSfx(rom, 'safari_zone_pa')).toEqual(JSON.parse(readFileSync('data/audio/sfx/safari_zone_pa.json', 'utf8')));
  });
});
