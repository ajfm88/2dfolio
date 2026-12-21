import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { extractPikachuMovement } from '../extractors/pikachu_movement';
import { readItemNames, readTrainerClassNames } from '../extractors/text';
import { extractTextPrograms } from '../extractors/text_programs';
import { extractToggleableObjects } from '../extractors/toggleable_objects';
import { MAP_HEADER_BANKS, MAP_HEADER_PTRS, MAP_TEXT_PTRS, PIKACHU_MOVEMENT_PROGRAMS, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

describe.skipIf(!process.env.ROM_PATH)('D4 checkpoint-04 Game Corner and Rocket Hideout ROM parity', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = new BinaryReader(Uint8Array.from(bytes).buffer);

  it('re-extracts B1F and Game Corner with the ROM objects, warps, poster and hidden item', () => {
    const items = readItemNames(rom), trainers = readTrainerClassNames(rom);
    const b1f = JSON.parse(readFileSync('data/maps/RocketHideoutB1F.json', 'utf8'));
    const gameCorner = JSON.parse(readFileSync('data/maps/GameCorner.json', 'utf8'));

    expect(EXTRACTABLE_MAPS.RocketHideoutB1F).toBe(0xc7);
    expect(rom.readByte(MAP_HEADER_BANKS + 0xc7)).toBe(0x11);
    expect(rom.readWord(MAP_HEADER_PTRS + 0xc7 * 2)).toBe(0x4c5e);
    expect(MAP_TEXT_PTRS.RocketHideoutB1F).toEqual({ offset: symToOffset(0x11, 0x4cb4), bank: 0x11, count: 7 });
    expect(extractMap(rom, 'RocketHideoutB1F', items, trainers)).toEqual(b1f);
    expect(b1f).toMatchObject({
      name: 'RocketHideoutB1F', width: 15, height: 14, tileset: 'FACILITY', borderBlock: 0x2e,
      warps: [
        { x: 23, y: 2, destMap: 'RocketHideoutB2F', destWarpId: 0 },
        { x: 21, y: 2, destMap: 'GameCorner', destWarpId: 2 },
        { x: 24, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 0 },
        { x: 21, y: 24, destMap: 'RocketHideoutB2F', destWarpId: 3 },
        { x: 25, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 1 },
      ],
      npcs: [
        { id: 'rocket1', x: 26, y: 8, direction: 'left', trainerParty: 7, sightRange: 3 },
        { id: 'rocket2', x: 12, y: 6, direction: 'right', trainerParty: 8, sightRange: 2 },
        { id: 'rocket3', x: 18, y: 17, direction: 'down', trainerParty: 9, sightRange: 2 },
        { id: 'rocket4', x: 15, y: 25, direction: 'right', trainerParty: 10, sightRange: 3 },
        { id: 'rocket5', x: 28, y: 18, direction: 'left', trainerParty: 11, sightRange: 3 },
        { id: 'escape_rope', x: 11, y: 14, item: 'ESCAPE_ROPE' },
        { id: 'hyper_potion', x: 9, y: 17, item: 'HYPER_POTION' },
      ],
      hiddenEvents: [{ x: 21, y: 15, item: 'PP_UP', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B1F_PP_UP' }],
    });

    const toggles = extractToggleableObjects(rom);
    expect(toggles.mapFirst.RocketHideoutB1F).toBe(125);
    expect(toggles.states.slice(125, 127)).toEqual([
      { map: 0xc7, object: 6, on: true }, { map: 0xc7, object: 7, on: true },
    ]);

    expect(EXTRACTABLE_MAPS.GameCorner).toBe(0x87);
    expect(extractMap(rom, 'GameCorner', items, trainers)).toEqual(gameCorner);
    expect(gameCorner.signs).toContainEqual({ textId: 12, x: 9, y: 4, text: '' });
    expect(gameCorner.warps[2]).toEqual({ x: 17, y: 4, destMap: 'RocketHideoutB1F', destWarpId: 1 });
  });

  it('reads the guard, poster and Rocket text tables and the exact Pikachu step bytes', () => {
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['GameCornerRocketText', 0x12, 0x4ec1, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['GameCornerPosterText', 0x12, 0x4f01, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['RocketHideoutB1FRocket5EndBattleText', 0x11, 0x4d31, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_RocketHideoutB1FRocket5EndBattleText', 0x26, 0x6029, false]);
    const extracted = extractTextPrograms(rom);
    const committed = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));
    expect(extracted.textPointers.GameCorner_TextPointers).toEqual(committed.textPointers.GameCorner_TextPointers);
    expect(extracted.textPointers.RocketHideoutB1F_TextPointers).toEqual(committed.textPointers.RocketHideoutB1F_TextPointers);
    expect(extracted.programs.RocketHideoutB1FRocket5EndBattleText).toEqual([
      { op: 'far', program: '_RocketHideoutB1FRocket5EndBattleText' }, { op: 'asm' },
    ]);

    const offset = symToOffset(0x3c, 0x5f2c);
    expect(PIKACHU_MOVEMENT_PROGRAMS.gameCornerRocketExit).toEqual({ offset, length: 5 });
    expect(Array.from(rom.readBytes(offset, 5))).toEqual([0x00, 0x20, 0x1e, 0x35, 0x3f]);
    expect(extractPikachuMovement(rom).programs.gameCornerRocketExit).toEqual([0x00, 0x20, 0x1e, 0x35, 0x3f]);
  });
});
