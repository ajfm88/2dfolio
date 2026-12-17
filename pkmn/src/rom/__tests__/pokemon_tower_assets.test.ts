import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import { BinaryReader } from '../binary_reader';
import { extractMap, EXTRACTABLE_MAPS } from '../extractors/maps';
import { extractToggleableObjects } from '../extractors/toggleable_objects';
import { extractWild } from '../extractors/wild';
import { extractTextPrograms } from '../extractors/text_programs';
import { extractPikachuMovement } from '../extractors/pikachu_movement';
import { extractPikachuClip } from '../extractors/pikachu_pcm';
import { extractPikachuEmotionSprites } from '../extractors/graphics';
import { installNodeImageData } from '../node_image_data';
import { MAP_TEXT_PTRS, PIKACHU_EMOTION_SPRITES, PIKACHU_MOVEMENT_PROGRAMS, symToOffset } from '../rom_offsets';
import { readItemNames, readPokemonInternalNames, readTrainerClassNames } from '../extractors/text';

const GAME = resolve(__dirname, '../../..');
const ROM_PATH = process.env.ROM_PATH;
const describeRom = describe.skipIf(!ROM_PATH);
const rom = ROM_PATH ? (() => {
  const bytes = readFileSync(resolve(GAME, ROM_PATH));
  return new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
})() : null;
const data = (path: string): string => readFileSync(resolve(GAME, path), 'utf8');
const at = (bank: number, address: number): number => symToOffset(bank, address);

describeRom('D2 Pokémon Tower assets against the cartridge', () => {
  let itemNames: Record<number, string>;
  let trainerNames: string[];
  beforeAll(() => {
    installNodeImageData();
    itemNames = readItemNames(rom!);
    trainerNames = readTrainerClassNames(rom!);
  });

  it('extracts both original headers, warps and object_event lists in ROM order', () => {
    expect([EXTRACTABLE_MAPS.PokemonTower1F, EXTRACTABLE_MAPS.PokemonTower2F]).toEqual([0x8e, 0x8f]);
    for (const mapName of ['PokemonTower1F', 'PokemonTower2F']) {
      const extracted = extractMap(rom!, mapName, itemNames, trainerNames);
      expect(JSON.parse(JSON.stringify(extracted))).toEqual(JSON.parse(data(`data/maps/${mapName}.json`)));
    }
    expect(JSON.parse(data('data/maps/PokemonTower1F.json')).warps).toEqual([
      { x: 10, y: 17, destMap: 'LavenderTown', destWarpId: 1 },
      { x: 11, y: 17, destMap: 'LavenderTown', destWarpId: 1 },
      { x: 18, y: 9, destMap: 'PokemonTower2F', destWarpId: 1 },
    ]);
    expect(JSON.parse(data('data/maps/PokemonTower2F.json')).warps).toEqual([
      { x: 3, y: 9, destMap: 'PokemonTower3F', destWarpId: 0 },
      { x: 18, y: 9, destMap: 'PokemonTower1F', destWarpId: 2 },
    ]);
  });

  it('extracts 3F–6F headers, trainer records, party indexes, sights and the unnamed 7F warp', () => {
    expect([EXTRACTABLE_MAPS.PokemonTower3F, EXTRACTABLE_MAPS.PokemonTower4F,
      EXTRACTABLE_MAPS.PokemonTower5F, EXTRACTABLE_MAPS.PokemonTower6F]).toEqual([0x90, 0x91, 0x92, 0x93]);
    for (const mapName of ['PokemonTower3F', 'PokemonTower4F', 'PokemonTower5F', 'PokemonTower6F']) {
      const extracted = extractMap(rom!, mapName, itemNames, trainerNames);
      expect(JSON.parse(JSON.stringify(extracted))).toEqual(JSON.parse(data(`data/maps/${mapName}.json`)));
    }
    expect(JSON.parse(data('data/maps/PokemonTower3F.json')).warps).toEqual([
      { x: 3, y: 9, destMap: 'PokemonTower2F', destWarpId: 0 },
      { x: 18, y: 9, destMap: 'PokemonTower4F', destWarpId: 1 },
    ]);
    expect(JSON.parse(data('data/maps/PokemonTower4F.json')).warps).toEqual([
      { x: 3, y: 9, destMap: 'PokemonTower5F', destWarpId: 0 },
      { x: 18, y: 9, destMap: 'PokemonTower3F', destWarpId: 1 },
    ]);
    for (const [name, expected] of [
      ['PokemonTower3F', [['channeler1', 4, 2], ['channeler2', 5, 3], ['channeler3', 7, 2]]],
      ['PokemonTower4F', [['channeler1', 8, 2], ['channeler2', 9, 2], ['channeler3', 11, 2]]],
      ['PokemonTower5F', [['channeler2', 13, 2], ['channeler3', 15, 3], ['channeler4', 16, 2], ['channeler5', 17, 2]]],
      ['PokemonTower6F', [['channeler1', 18, 3], ['channeler2', 19, 3], ['channeler3', 20, 2]]],
    ] as const) {
      const trainers = extractMap(rom!, name, itemNames, trainerNames)!.npcs.filter(npc => npc.trainerClass);
      expect(trainers.map(npc => [npc.id, npc.trainerParty, npc.sightRange])).toEqual(expected);
      expect(trainers.map(npc => [npc.endBattleTextLabels?.win, npc.endBattleTextLabels?.lose])).toEqual(
        trainers.map(npc => [npc.endBattleTextLabels!.win, npc.endBattleTextLabels!.win]));
      const programs = JSON.parse(data('data/text_programs.json')).programs as Record<string, unknown>;
      for (const trainer of trainers) {
        expect(programs).toHaveProperty(trainer.endBattleTextLabels!.win);
        const afterBattle = `${name}Channeler${trainer.id.slice('channeler'.length)}AfterBattleText`;
        expect(programs).toHaveProperty(afterBattle);
        expect(programs).toHaveProperty(`_${afterBattle}`);
      }
    }
  });

  it('reads the toggle row and text-pointer tables from their source addresses', () => {
    expect(extractToggleableObjects(rom!).states[0x39]).toEqual({ map: 0x8f, object: 1, on: true });
    expect(MAP_TEXT_PTRS.PokemonTower1F).toEqual({ offset: at(0x18, 0x4430), bank: 0x18, count: 5 });
    expect(MAP_TEXT_PTRS.PokemonTower2F).toEqual({ offset: at(0x18, 0x45da), bank: 0x18, count: 2 });
    const pointers = extractTextPrograms(rom!).textPointers;
    expect(pointers.PokemonTower1F_TextPointers).toEqual([
      { call: 'text', program: 'PokemonTower1FReceptionistText' },
      { call: 'text', program: 'PokemonTower1FMiddleAgedWomanText' },
      { call: 'text', program: 'PokemonTower1FBaldingGuyText' },
      { call: 'text', program: 'PokemonTower1FGirlText' },
      { call: 'text', program: 'PokemonTower1FChannelerText' },
    ]);
    expect(pointers.PokemonTower2F_TextPointers).toEqual([
      { call: 'handler' }, { call: 'text', program: 'PokemonTower2FChannelerText' },
    ]);
  });

  it('pins the 3F–6F item toggles 58–64 and all four wild encounter tables to ROM', () => {
    expect(extractToggleableObjects(rom!).states.slice(0x3a, 0x41)).toEqual([
      { map: 0x90, object: 4, on: true }, { map: 0x91, object: 4, on: true },
      { map: 0x91, object: 5, on: true }, { map: 0x91, object: 6, on: true },
      { map: 0x92, object: 6, on: true }, { map: 0x93, object: 4, on: true }, { map: 0x93, object: 5, on: true },
    ]);
    const pokemonNames = readPokemonInternalNames(rom!);
    const expected = { grassRate: 10,
      grass: [20, 21, 22, 23, 24, 19, 18, 25].map(level => ({ level, pokemon: 'GASTLY' }))
        .concat([{ level: 20, pokemon: 'HAUNTER' }, { level: 25, pokemon: 'HAUNTER' }]),
      waterRate: 0, water: [] };
    for (const mapName of ['PokemonTower3F', 'PokemonTower4F']) {
      expect(extractWild(rom!, mapName, pokemonNames)).toEqual(expected);
      expect(JSON.parse(data(`data/wild/${mapName}.json`))).toEqual(expected);
    }
    const tower5Wild = { grassRate: 15,
      grass: [22, 23, 24, 25, 26, 21].map(level => ({ level, pokemon: 'GASTLY' }))
        .concat([{ level: 20, pokemon: 'CUBONE' }, { level: 27, pokemon: 'GASTLY' },
          { level: 22, pokemon: 'HAUNTER' }, { level: 27, pokemon: 'HAUNTER' }]),
      waterRate: 0, water: [] };
    const tower6Wild = { ...tower5Wild, grass: tower5Wild.grass.map((row, index) =>
      index === 6 ? { level: 22, pokemon: 'CUBONE' } : row) };
    for (const [mapName, expectedTable] of [['PokemonTower5F', tower5Wild], ['PokemonTower6F', tower6Wild]] as const) {
      expect(extractWild(rom!, mapName, pokemonNames)).toEqual(expectedTable);
      expect(JSON.parse(data(`data/wild/${mapName}.json`))).toEqual(expectedTable);
    }
    expect(MAP_TEXT_PTRS.PokemonTower3F).toEqual({ offset: at(0x18, 0x46d4), bank: 0x18, count: 4 });
    expect(MAP_TEXT_PTRS.PokemonTower4F).toEqual({ offset: at(0x18, 0x47fe), bank: 0x18, count: 6 });
    expect(MAP_TEXT_PTRS.PokemonTower5F).toEqual({ offset: at(0x18, 0x498a), bank: 0x18, count: 7 });
    expect(MAP_TEXT_PTRS.PokemonTower6F).toEqual({ offset: at(0x18, 0x4ba0), bank: 0x18, count: 7 });
    const pointers = extractTextPrograms(rom!).textPointers;
    expect(pointers.PokemonTower3F_TextPointers).toEqual(Array(4).fill({ call: 'handler' }));
    expect(pointers.PokemonTower4F_TextPointers).toEqual(Array(6).fill({ call: 'handler' }));
    expect(pointers.PokemonTower5F_TextPointers).toEqual([
      { call: 'text', program: 'PokemonTower5FChanneler1Text' },
      ...Array(4).fill({ call: 'handler' }), { call: 'handler' },
      { call: 'text', program: 'PokemonTower5FPurifiedZoneText' },
    ]);
    expect(pointers.PokemonTower6F_TextPointers).toEqual([
      ...Array(5).fill({ call: 'handler' }), { call: 'text', program: 'PokemonTower6FBeGoneText' }, { call: 'handler' },
    ]);
  });

  it('extracts the five-byte Pikachu step-aside program at 3c:5e2b', () => {
    const id = 'pokemonTower2F';
    const expected = [0x00, 0x1d, 0x1f, 0x38, 0x3f];
    expect(PIKACHU_MOVEMENT_PROGRAMS[id]).toEqual({ offset: at(0x3c, 0x5e2b), length: 5 });
    expect([...rom!.readBytes(PIKACHU_MOVEMENT_PROGRAMS[id].offset, 5)]).toEqual(expected);
    expect(extractPikachuMovement(rom!).programs[id]).toEqual(expected);
  });

  it('decodes both scared-face graphics byte-for-byte at 39:6e6f and 39:6fff', () => {
    const extracted = extractPikachuEmotionSprites(rom!);
    for (const [key, address] of [['e6e6f', 0x6e6f], ['e6fff', 0x6fff]] as const) {
      expect(PIKACHU_EMOTION_SPRITES[key]).toMatchObject({ offset: at(0x39, address), type: 'gfx',
        width: 40, height: 40, tilesWide: 5, dataSize: 400 });
      const actual = extracted[`/gfx/pikachu/unknown_${key}.png`];
      const committed = PNG.sync.read(readFileSync(resolve(GAME, `static/gfx/pikachu/unknown_${key}.png`)));
      expect([actual.width, actual.height]).toEqual([40, 40]);
      expect([...actual.data]).toEqual([...committed.data]);
    }
  });

  it.each([
    [4, 0x21, 0x59ee, 4087], [5, 0x22, 0x4000, 4159],
  ] as const)('extracts Pikachu cry %i at its pointer-table row and length word', (number, bank, address, length) => {
    const row = at(0x3c, 0x408e) + 3 * (number - 1);
    expect([rom!.readByte(row), rom!.readWord(row + 1)]).toEqual([bank, address]);
    expect(rom!.readWord(at(bank, address))).toBe(length);
    expect(extractPikachuClip(rom!, number)).toEqual(JSON.parse(data(`data/audio/pikachu_cries/pikachu_cry_${number}.json`)));
  });
});
