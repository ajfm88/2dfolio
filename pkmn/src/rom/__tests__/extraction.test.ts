// ROM extraction verification tests
// Compares ROM-extracted data against existing ground-truth JSON files

import { describe as _describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { isDeepStrictEqual } from 'util';
import { resolve } from 'path';
import { PNG } from 'pngjs';
import { BinaryReader } from '../binary_reader';
import { extractMoves } from '../extractors/moves';
import { extractTypeChart } from '../extractors/types';
import { extractPokemon } from '../extractors/pokemon';
import { extractTrainers } from '../extractors/trainers';
import { extractWild, extractAllWild } from '../extractors/wild';
import { extractBlockset, extractAllBlocksets } from '../extractors/blocksets';
import { extractCollisionTiles } from '../extractors/collision';
import { extractPokedex } from '../extractors/pokedex';
import { decompressSprite } from '../sprite_decompress';
import { extractMusic, extractSfx, extractSfxAt, SFX_HEADERS, extractWaveSamples, extractNoiseInstruments } from '../extractors/audio';
import { extractMap, extractAllMaps, EXTRACTABLE_MAPS } from '../extractors/maps';
import { extractToggleableObjects } from '../extractors/toggleable_objects';
import { extractPrizeRoom } from '../extractors/prize_room';
import { readMoveNames, readItemNames, readTrainerClassNames, readPokemonInternalNames } from '../extractors/text';
import { OLD_MAN_PIC_BACK } from '../rom_offsets';
import { extractGameText } from '../extractors/game_text';
import { extractTextPrograms } from '../extractors/text_programs';
import {
  extractLedgeHoppingShadow, extractPikachuEmotionSprites, extractEmotes, extractCopyrightLogo, extractNineTile,
  extractGamefreakPresents, extractGamefreakIntroLogo, extractFallingStar, extractMoveAnim1, extractGamefreakLogo,
} from '../extractors/graphics';
import { extractPikachuMovement } from '../extractors/pikachu_movement';
import { installNodeImageData } from '../node_image_data';
import { decode2bpp as decode2bppRun } from '../tile_decoder';
import { rig } from '../../test/audio_rig';
import { soundFinished } from '../../audio/sound_wait';
import { MOVE_SFX_FILES, SFX_FILES, SFX_IDS, TEXT_SOUND_IDS, musicNameForSound } from '../../audio/sound_ids';

const ROM_PATH = process.env.ROM_PATH;
const DATA_DIR = resolve(__dirname, '../../../data');

// Skip all ROM extraction tests when no ROM is available
const describe = _describe.skipIf(!ROM_PATH);

function loadJson<T>(filename: string): T {
  return JSON.parse(readFileSync(resolve(DATA_DIR, filename), 'utf-8'));
}

const PITCHES = ['C_', 'C#', 'D_', 'D#', 'E_', 'F_', 'F#', 'G_', 'G#', 'A_', 'A#', 'B_'];

/** The jingle/PC/heal macros (macros/scripts/audio.asm), independently parsed from source. */
function parseAsmChannels(asm: string): Record<string, unknown>[][] {
  const channels: Record<string, unknown>[][] = [];
  for (const raw of asm.split(/\r?\n/)) {
    const line = raw.split(';')[0].trim();
    if (!line) continue;
    if (line.endsWith(':')) { channels.push([]); continue; }
    const [op, ...rest] = line.split(/\s+/);
    const args = rest.join('').split(',').filter(Boolean);
    const n = (i: number): number => Number(args[i]);
    const cur = channels[channels.length - 1];
    switch (op) {
      case 'execute_music': case 'toggle_perfect_pitch': case 'sound_ret': cur.push({ cmd: op }); break;
      case 'tempo': cur.push({ cmd: op, value: n(0) }); break;
      case 'volume': cur.push({ cmd: op, left: n(0), right: n(1) }); break;
      case 'vibrato': cur.push({ cmd: op, delay: n(0), depth: n(1), rate: n(2) }); break;
      case 'duty_cycle': cur.push({ cmd: op, value: n(0) }); break;
      case 'duty_cycle_pattern': cur.push({ cmd: op, d0: n(0), d1: n(1), d2: n(2), d3: n(3) }); break;
      case 'noise_note': cur.push({ cmd: op, length: n(0), volume: n(1), fade: n(2) < 0 ? 8 | -n(2) : n(2), param: n(3) }); break;
      // Negative fades set bit 3; keep the raw nibble, including negative zero (8).
      case 'note_type': cur.push({ cmd: op, speed: n(0), volume: n(1), fade: n(2) < 0 ? 8 | -n(2) : n(2) }); break;
      case 'square_note': cur.push({ cmd: op, length: n(0), volume: n(1), fade: n(2) < 0 ? 8 | -n(2) : n(2), frequency: n(3) }); break;
      // A source 8 is negative zero. The decoder keeps that as 8 and a negative source as negative.
      case 'pitch_sweep': cur.push({ cmd: op, length: n(0), shift: n(1) }); break;
      case 'octave': cur.push({ cmd: op, value: n(0) }); break;
      case 'note': cur.push({ cmd: op, pitch: PITCHES.indexOf(args[0]), length: n(1) }); break;
      case 'rest': cur.push({ cmd: op, length: n(0) }); break;
      default: throw new Error(`unexpected macro ${op}`);
    }
  }
  return channels;
}

let rom: BinaryReader;
let moveNames: string[];
let itemNames: Record<number, string>;
let trainerClassNames: string[];
let pokemonInternalNames: Record<number, string>;

beforeAll(() => {
  if (!ROM_PATH) return; // Tests will be skipped via describe.skipIf below
  const buffer = readFileSync(ROM_PATH);
  rom = new BinaryReader(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));

  // Build name lookup tables from ROM (once for all tests)
  moveNames = readMoveNames(rom);
  itemNames = readItemNames(rom);
  trainerClassNames = readTrainerClassNames(rom);
  pokemonInternalNames = readPokemonInternalNames(rom);
});

describe('B1 Route 4 cartridge pointers', () => {
  it('reads all 6 Route 4 text slots from 15:5685, including the trainer and item handlers', () => {
    const table = rom.resolvePointer(0x15, 0x5685);
    expect(Array.from({ length: 6 }, (_, i) => rom.readWord(table + i * 2)))
      .toEqual([0x569e, 0x56a3, 0x23ef, 0x23ea, 0x56bc, 0x56c1]);
    expect(rom.readByte(rom.resolvePointer(0x15, 0x56a3))).toBe(0x08);
  });

  it('reads all 7 Mt. Moon center text slots from 12:52bb and both text_asm opcodes', () => {
    const table = rom.resolvePointer(0x12, 0x52bb);
    expect(Array.from({ length: 7 }, (_, i) => rom.readWord(table + i * 2)))
      .toEqual([0x52c9, 0x52ca, 0x52cf, 0x52d4, 0x52e0, 0x52e5, 0x52e6]);
    expect([0x52c9, 0x52d4, 0x52e5, 0x52e6].map(addr => rom.readByte(rom.resolvePointer(0x12, addr))))
      .toEqual([0xff, 0x08, 0xf6, 0x08]);
  });
});

describe('C2 checkpoint-01 S.S. Anne cartridge pointers', () => {
  it('reads the Dock, 1F and Kitchen pointer tables in map text ID order', () => {
    const dockTable = rom.resolvePointer(0x07, 0x55c7);
    const firstFloorTable = rom.resolvePointer(0x18, 0x52b4);
    const kitchenTable = rom.resolvePointer(0x18, 0x57e5);
    expect([rom.readWord(dockTable)]).toEqual([0x55c9]);
    expect(Array.from({ length: 2 }, (_, i) => rom.readWord(firstFloorTable + i * 2)))
      .toEqual([0x52b8, 0x52bd]);
    expect(Array.from({ length: 7 }, (_, i) => rom.readWord(kitchenTable + i * 2)))
      .toEqual([0x57f3, 0x57f8, 0x57fd, 0x5802, 0x5807, 0x580c, 0x5811]);
  });

  it('checks Cook7 text_asm and the shared trash text far pointer', () => {
    expect(rom.readByte(rom.resolvePointer(0x18, 0x5811))).toBe(0x08);
    const trash = rom.resolvePointer(0x17, 0x5e5b);
    expect([rom.readByte(trash), rom.readWord(trash + 1), rom.readByte(trash + 3)])
      .toEqual([0x17, 0x727f, 0x27]);
    const calls = extractTextPrograms(rom).textPointers;
    expect(calls.SSAnneKitchen_TextPointers?.[6]).toEqual({ call: 'handler' });
  });
});

describe('Move extraction', () => {
  it('should match moves.json exactly', () => {
    const extracted = extractMoves(rom, moveNames);
    const expected = loadJson<Record<string, unknown>>('moves.json');

    // Check we have the same keys
    const extractedKeys = Object.keys(extracted).sort();
    const expectedKeys = Object.keys(expected).sort();
    expect(extractedKeys).toEqual(expectedKeys);

    // Check each move matches
    for (const key of expectedKeys) {
      expect(extracted[key]).toEqual(expected[key]);
    }
  });
});

describe('Type chart extraction', () => {
  it('should match type_chart.json exactly', () => {
    const extracted = extractTypeChart(rom);
    const expected = loadJson<unknown[]>('type_chart.json');

    expect(extracted.length).toBe(expected.length);
    expect(extracted).toEqual(expected);
  });
});

describe('Pokemon extraction', () => {
  it('should match pokemon.json exactly', () => {
    const extracted = extractPokemon(rom, moveNames, itemNames);
    const expected = loadJson<(unknown | null)[]>('pokemon.json');

    expect(extracted.length).toBe(expected.length);
    expect(extracted[0]).toBeNull();

    for (let i = 1; i <= 151; i++) {
      const ext = extracted[i];
      const exp = expected[i] as Record<string, unknown>;

      if (!ext || !exp) {
        expect(ext).toEqual(exp);
        continue;
      }

      // Compare field by field for better error messages
      expect(ext.id).toBe(exp.id);
      expect(ext.name).toBe(exp.name);
      expect(ext.hp).toBe(exp.hp);
      expect(ext.attack).toBe(exp.attack);
      expect(ext.defense).toBe(exp.defense);
      expect(ext.speed).toBe(exp.speed);
      expect(ext.special).toBe(exp.special);
      expect(ext.type1).toBe(exp.type1);
      expect(ext.type2).toBe(exp.type2);
      expect(ext.catchRate).toBe(exp.catchRate);
      expect(ext.baseExp).toBe(exp.baseExp);
      expect(ext.startMoves).toEqual(exp.startMoves);
      expect(ext.growthRate).toBe(exp.growthRate);
      expect(ext.learnset).toEqual(exp.learnset);
      expect(ext.evolutions).toEqual(exp.evolutions);
    }
  });
});

describe('Trainer extraction', () => {
  it('should match trainers.json exactly', () => {
    const extracted = extractTrainers(rom, pokemonInternalNames, moveNames, trainerClassNames);
    const expected = loadJson<Record<string, unknown>>('trainers.json');

    // Check we have the same keys
    const extractedKeys = Object.keys(extracted).sort();
    const expectedKeys = Object.keys(expected).sort();
    expect(extractedKeys).toEqual(expectedKeys);

    // Check each trainer class matches
    for (const key of expectedKeys) {
      const ext = extracted[key];
      const exp = expected[key] as Record<string, unknown>;

      expect(ext.id).toBe(exp.id);
      expect(ext.displayName).toBe(exp.displayName);
      expect(ext.baseMoney).toBe(exp.baseMoney);
      expect(ext.aiModifiers).toEqual(exp.aiModifiers);

      const extParties = ext.parties;
      const expParties = exp.parties as unknown[][];
      expect(extParties.length).toBe(expParties.length);

      for (let p = 0; p < expParties.length; p++) {
        expect(extParties[p]).toEqual(expParties[p]);
      }
    }
  });
});

describe('Wild encounter extraction', () => {
  it('should extract Route1 wild data matching ground truth', () => {
    const extracted = extractWild(rom, 'Route1', pokemonInternalNames);
    const expected = loadJson<Record<string, unknown>>('wild/Route1.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.grassRate).toBe(expected.grassRate);
    expect(extracted!.grass).toEqual(expected.grass);
    expect(extracted!.waterRate).toBe(expected.waterRate);
    expect(extracted!.water).toEqual(expected.water);
  });

  it('should extract Route22 wild data matching ground truth', () => {
    const extracted = extractWild(rom, 'Route22', pokemonInternalNames);
    const expected = loadJson<Record<string, unknown>>('wild/Route22.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.grassRate).toBe(expected.grassRate);
    expect(extracted!.grass).toEqual(expected.grass);
    expect(extracted!.waterRate).toBe(expected.waterRate);
    expect(extracted!.water).toEqual(expected.water);
  });

  it.each(['PokemonTower3F', 'PokemonTower4F'] as const)('extracts %s wild encounter data against its committed table', mapName => {
    const extracted = extractWild(rom, mapName, pokemonInternalNames);
    const expected = loadJson<Record<string, unknown>>(`wild/${mapName}.json`);
    expect(extracted).toEqual(expected);
    expect(extracted).toMatchObject({ grassRate: 10, waterRate: 0, water: [] });
    expect(extracted!.grass).toEqual([
      ...[20, 21, 22, 23, 24, 19, 18, 25].map(level => ({ level, pokemon: 'GASTLY' })),
      { level: 20, pokemon: 'HAUNTER' }, { level: 25, pokemon: 'HAUNTER' },
    ]);
  });

  it.each([
    ['PokemonTower5F', 20], ['PokemonTower6F', 22],
  ] as const)('extracts %s wild encounters, including its source Cubone slot', (mapName, cuboneLevel) => {
    const extracted = extractWild(rom, mapName, pokemonInternalNames);
    const expected = loadJson<Record<string, unknown>>(`wild/${mapName}.json`);
    expect(extracted).toEqual(expected);
    expect(extracted).toMatchObject({ grassRate: 15, waterRate: 0, water: [] });
    expect(extracted!.grass).toEqual([
      ...[22, 23, 24, 25, 26, 21].map(level => ({ level, pokemon: 'GASTLY' })),
      { level: cuboneLevel, pokemon: 'CUBONE' }, { level: 27, pokemon: 'GASTLY' },
      { level: 22, pokemon: 'HAUNTER' }, { level: 27, pokemon: 'HAUNTER' },
    ]);
  });

  it('should extract all wild encounter maps', () => {
    const all = extractAllWild(rom, pokemonInternalNames);
    // Should have at least Route1, Route22, ViridianForest
    expect(all['Route1']).toBeDefined();
    expect(all['Route22']).toBeDefined();
    expect(all['ViridianForest']).toBeDefined();
    // Each entry should have valid structure
    for (const data of Object.values(all)) {
      expect(data.grassRate).toBeGreaterThanOrEqual(0);
      expect(data.waterRate).toBeGreaterThanOrEqual(0);
      if (data.grassRate > 0) expect(data.grass.length).toBe(10);
      if (data.waterRate > 0) expect(data.water.length).toBe(10);
    }
  });
});

describe('Blockset extraction', () => {
  const BLOCKSET_FILES: Record<string, string> = {
    'overworld': 'blockset_overworld.json',
    'reds_house': 'blockset_reds_house.json',
    'lab': 'blockset_lab.json',
    'gym': 'blockset_gym.json',
    'forest': 'blockset_forest.json',
    'pokecenter': 'blockset_pokecenter.json',
    'gate': 'blockset_gate.json',
    'house': 'blockset_house.json',
  };

  for (const [name, file] of Object.entries(BLOCKSET_FILES)) {
    it(`should match ${file} exactly`, () => {
      const extracted = extractBlockset(rom, name);
      const expected = loadJson<number[][]>(file);

      expect(extracted).not.toBeNull();
      expect(extracted!.length).toBe(expected.length);

      for (let i = 0; i < expected.length; i++) {
        expect(extracted![i]).toEqual(expected[i]);
      }
    });
  }

  it('should extract all unique blocksets', () => {
    const all = extractAllBlocksets(rom);
    expect(Object.keys(all).length).toBe(20); // 20 unique blocksets
  });
});

describe('Collision tile extraction', () => {
  it('should match collision_tiles.json exactly', () => {
    const extracted = extractCollisionTiles(rom);
    const expected = loadJson<Record<string, number[]>>('collision_tiles.json');

    // Check same keys
    const extractedKeys = Object.keys(extracted);
    const expectedKeys = Object.keys(expected);
    expect(extractedKeys).toEqual(expectedKeys);

    // Check each tileset's collision tiles match
    for (const key of expectedKeys) {
      expect(extracted[key]).toEqual(expected[key]);
    }
  });
});

describe('Pokedex extraction', () => {
  it('should match pokedex.json exactly', () => {
    const extracted = extractPokedex(rom, pokemonInternalNames);
    const expected = loadJson<(Record<string, unknown> | null)[]>('pokedex.json');

    expect(extracted.length).toBe(expected.length);
    expect(extracted[0]).toBeNull();

    for (let i = 1; i <= 151; i++) {
      const ext = extracted[i];
      const exp = expected[i];

      if (!ext || !exp) {
        expect(ext).toEqual(exp);
        continue;
      }

      // Compare field by field for better error messages
      expect(ext.id).toBe(exp.id);
      expect(ext.species).toBe(exp.species);
      expect(ext.heightFeet).toBe(exp.heightFeet);
      expect(ext.heightInches).toBe(exp.heightInches);
      expect(ext.weight).toBe(exp.weight);
      expect(ext.description).toEqual(exp.description);
      expect(ext.locations).toEqual(exp.locations);
    }
  });
});

describe('Sprite decompression', () => {
  // 2bpp shade values: shade 0 → 255 (white), 1 → 170, 2 → 85, 3 → 0 (black)
  const SHADE_2BPP = [255, 170, 85, 0];

  /** Convert 2bpp tile data to a flat array of grayscale pixel values (row-major). */
  function tiles2bppToPixels(
    data: Uint8Array,
    widthTiles: number,
    heightTiles: number,
  ): number[] {
    const width = widthTiles * 8;
    const height = heightTiles * 8;
    const pixels = new Array<number>(width * height);

    for (let tileY = 0; tileY < heightTiles; tileY++) {
      for (let tileX = 0; tileX < widthTiles; tileX++) {
        const tileIndex = tileY * widthTiles + tileX;
        const tileBase = tileIndex * 16;

        for (let row = 0; row < 8; row++) {
          const lo = data[tileBase + row * 2];
          const hi = data[tileBase + row * 2 + 1];

          for (let col = 0; col < 8; col++) {
            const bit = 7 - col;
            const shade = ((hi >> bit) & 1) << 1 | ((lo >> bit) & 1);
            const px = (tileY * 8 + row) * width + (tileX * 8 + col);
            pixels[px] = SHADE_2BPP[shade];
          }
        }
      }
    }

    return pixels;
  }

  it('should decompress Pikachu front sprite matching the reference PNG', () => {
    // PikachuPicFront is at 0b:4d55 (from pokeyellow.sym)
    const pikachuOffset = 0x0b * 0x4000 + (0x4d55 & 0x3FFF); // = 0x2cd55

    const result = decompressSprite(rom, pikachuOffset);

    // Pikachu is 5x5 tiles = 40x40 pixels
    expect(result.width).toBe(40);
    expect(result.height).toBe(40);
    expect(result.tiles2bpp.length).toBe(5 * 5 * 16); // 25 tiles * 16 bytes

    // Convert to pixels
    const pixels = tiles2bppToPixels(result.tiles2bpp, 5, 5);

    // Reference PNG for pixel comparison (only available if the pret disassembly
    // is cloned into refs/ — see pull-refs.sh at the workspace root)
    const pngPath = resolve(__dirname, '../../../../refs/pokeyellow/gfx/pokemon/front/pikachu.png');
    if (!existsSync(pngPath)) return; // Skip if no reference PNG available
    const pngBuffer = readFileSync(pngPath);
    const png = PNG.sync.read(pngBuffer);

    expect(png.width).toBe(40);
    expect(png.height).toBe(40);

    // Compare pixel by pixel
    let mismatches = 0;
    let firstMismatch = '';
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const idx = y * 40 + x;
        // PNG is grayscale (mode L), stored as RGBA in pngjs
        const pngGray = png.data[idx * 4]; // R channel = grayscale value
        const decompGray = pixels[idx];

        if (pngGray !== decompGray) {
          mismatches++;
          if (!firstMismatch) {
            firstMismatch = `pixel (${x},${y}): expected ${pngGray}, got ${decompGray}`;
          }
        }
      }
    }

    expect(mismatches).toBe(0);
  });

  it('should decompress the old man back pic matching the reference PNG', () => {
    // OldManPicBack (3d:4441, gfx/battle/oldmanb.pic) — the catch demo's "player" (V1d)
    const result = decompressSprite(rom, OLD_MAN_PIC_BACK);

    // Back pics are 4x4 tiles = 32x32 pixels
    expect(result.width).toBe(32);
    expect(result.height).toBe(32);
    const pixels = tiles2bppToPixels(result.tiles2bpp, 4, 4);

    const pngPath = resolve(__dirname, '../../../../refs/pokeyellow/gfx/battle/oldmanb.png');
    if (!existsSync(pngPath)) return; // Skip if no reference PNG available
    const png = PNG.sync.read(readFileSync(pngPath));
    expect([png.width, png.height]).toEqual([32, 32]);

    let mismatches = 0;
    for (let i = 0; i < 32 * 32; i++) {
      if (png.data[i * 4] !== pixels[i]) mismatches++;
    }
    expect(mismatches).toBe(0);
  });
});

describe('Ledge shadow graphics', () => {
  it('extracts the native 8x8 tile and matches pret pixel for pixel', () => {
    installNodeImageData();
    const image = extractLedgeHoppingShadow(rom);
    expect([image.width, image.height]).toEqual([8, 8]);
    const rows = ['.....###', '...#####', '..######', '.#######', '.#######', '..######', '...#####', '.....###'];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      expect(image.data[(y * 8 + x) * 4]).toBe(rows[y][x] === '#' ? 0 : 255);
    }
    const path = resolve(__dirname, '../../../../refs/pokeyellow/gfx/overworld/shadow.png');
    if (!existsSync(path)) return;
    const png = PNG.sync.read(readFileSync(path));
    expect([png.width, png.height]).toEqual([8, 8]);
    expect(Array.from(image.data)).toEqual(Array.from(png.data));
  });
});

describe('Pikachu movement data (A6e)', () => {
  it('matches pikachu_movement.json exactly', () => {
    const expected = JSON.parse(readFileSync(resolve(DATA_DIR, 'pikachu_movement.json'), 'utf8'));
    expect(extractPikachuMovement(rom)).toEqual(expected);
  });

  it('every database record matches PikachuMovementDatabase in the disassembly', () => {
    const path = resolve(__dirname, '../../../../refs/pokeyellow/engine/pikachu/pikachu_movement.asm');
    if (!existsSync(path)) return;
    const asm = readFileSync(path, 'utf8');
    const block = asm.slice(asm.indexOf('PikachuMovementDatabase:'), asm.indexOf('PikaMovementFunc1Jumptable:'));
    // rgbds expressions like "(1 << 5) | 8 - 1" evaluate the same way in JavaScript
    const value = (expr: string): number => Number(Function(`return (${expr.trim().replace(/\$([0-9a-f]+)/gi, '0x$1')})`)());
    const records = block.split(/\r?\n/)
      .filter(line => line.trim().startsWith('db '))
      .map(line => line.trim().slice(3).split(';')[0].split(',').map(value));
    expect(records).toHaveLength(63);
    expect(extractPikachuMovement(rom).commands.map(c => [c.func1, c.param1, c.func2, c.param2])).toEqual(records);
  });
});

describe('Audio: Wave samples extraction', () => {
  it('should match wave_samples.json exactly', () => {
    const extracted = extractWaveSamples(rom);
    const expected = loadJson<number[][]>('audio/wave_samples.json');

    expect(extracted.length).toBe(expected.length);
    for (let i = 0; i < expected.length; i++) {
      expect(extracted[i]).toEqual(expected[i]);
    }
  });

  it('reads every wave the pointer table names: six, with entries 6 and 7 sharing wave5', () => {
    const pointers = Array.from({ length: 8 }, (_, i) => rom.readWord(2 * 0x4000 + 0x1a16 + i * 2)); // 02:5a16
    expect(pointers).toEqual([0x5a26, 0x5a36, 0x5a46, 0x5a56, 0x5a66, 0x5a76, 0x5a76, 0x5a76]);
    const extracted = extractWaveSamples(rom);
    expect(extracted.length).toBe(new Set(pointers).size);
    // wave_samples.asm .wave5, the bytes pret lists for audio 1
    expect(extracted[5]).toEqual([14, 13, 0, 0, 9, 0, 15, 0, 7, 7, 14, 12, 0, 2, 14, 8,
      13, 12, 8, 1, 12, 1, 14, 11, 0, 0, 4, 11, 11, 1, 14, 11]);
  });
});

describe('Audio: Noise instruments extraction', () => {
  it('should match noise_instruments.json exactly', () => {
    const extracted = extractNoiseInstruments(rom);
    const expected = loadJson<{ steps: { length: number; volume: number; fade: number; param: number }[] }[]>('audio/noise_instruments.json');

    expect(extracted.length).toBe(expected.length);
    for (let i = 0; i < expected.length; i++) {
      expect(extracted[i].steps.length).toBe(expected[i].steps.length);
      for (let j = 0; j < expected[i].steps.length; j++) {
        expect(extracted[i].steps[j]).toEqual(expected[i].steps[j]);
      }
    }
  });
});

describe('Audio: Music extraction', () => {
  it('should match pallettown.json exactly', () => {
    const extracted = extractMusic(rom, 'pallettown');
    const expected = loadJson<{ channels: { id: number; commands: Record<string, unknown>[] }[] }>('audio/music/pallettown.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.channels.length).toBe(expected.channels.length);

    for (let ch = 0; ch < expected.channels.length; ch++) {
      const extCh = extracted!.channels[ch];
      const expCh = expected.channels[ch];

      expect(extCh.id).toBe(expCh.id);
      expect(extCh.commands.length).toBe(expCh.commands.length);

      for (let c = 0; c < expCh.commands.length; c++) {
        expect(extCh.commands[c]).toEqual(expCh.commands[c]);
      }
    }
  });

  it('should match routes1.json exactly', () => {
    const extracted = extractMusic(rom, 'routes1');
    const expected = loadJson<{ channels: { id: number; commands: Record<string, unknown>[] }[] }>('audio/music/routes1.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.channels.length).toBe(expected.channels.length);

    for (let ch = 0; ch < expected.channels.length; ch++) {
      const extCh = extracted!.channels[ch];
      const expCh = expected.channels[ch];

      expect(extCh.id).toBe(expCh.id);
      expect(extCh.commands.length).toBe(expCh.commands.length);

      for (let c = 0; c < expCh.commands.length; c++) {
        expect(extCh.commands[c]).toEqual(expCh.commands[c]);
      }
    }
  });
});

describe('Audio: meet-trainer music (V1c)', () => {
  // The name lists spelled it 'meetevilttrainer' until V1c, so it never extracted.
  it('extracts all three meet-trainer tracks', () => {
    for (const name of ['meeteviltrainer', 'meetfemaletrainer', 'meetmaletrainer']) {
      const extracted = extractMusic(rom, name);
      expect(extracted, name).not.toBeNull();
      expect(extracted).toEqual(loadJson(`audio/music/${name}.json`));
    }
  });
});

describe('Game text: trainer battle texts (V1c)', () => {
  it('matches the ASM strings', () => {
    const text = extractGameText(rom);
    // Both end in `prompt`, kept since A5b1
    // text/OaksLab.asm _OaksLabRivalIPickedTheWrongPokemonText
    expect(text.LAB_RIVAL_WRONG_POKEMON).toBe('WHAT?\nUnbelievable!\nI picked the\nwrong POKéMON!<PROMPT>');
    // data/text/text_2.asm _Rival1WinText
    expect(text.RIVAL1_WIN).toBe('<RIVAL>: Yeah! Am\nI great or what?<PROMPT>');
  });
});

describe('Game text: the catch demo keys are gone (V5c checkpoint-06)', () => {
  it('no longer extracts the three keys the old catch-demo renderer read', () => {
    const text = extractGameText(rom);
    // The battle prints the names and "Shoot! It was so close too!" from its own data since A5f checkpoint-05.
    for (const key of ['BATTLE_OLD_MAN_NAME', 'BATTLE_PROF_OAK_NAME', 'BATTLE_SO_CLOSE']) expect(key in text).toBe(false);
    expect(text.BATTLE_BROKE_FREE).toBeDefined(); // their former neighbour stays
  });
});

describe('Audio: SFX extraction', () => {
  it('should match press_ab.json exactly', () => {
    const extracted = extractSfx(rom, 'press_ab');
    const expected = loadJson<{ channels: { id: number; commands: Record<string, unknown>[] }[] }>('audio/sfx/press_ab.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.channels.length).toBe(expected.channels.length);

    for (let ch = 0; ch < expected.channels.length; ch++) {
      const extCh = extracted!.channels[ch];
      const expCh = expected.channels[ch];

      expect(extCh.id).toBe(expCh.id);
      expect(extCh.commands.length).toBe(expCh.commands.length);

      for (let c = 0; c < expCh.commands.length; c++) {
        expect(extCh.commands[c]).toEqual(expCh.commands[c]);
      }
    }
  });

  it('should match collision.json exactly', () => {
    const extracted = extractSfx(rom, 'collision');
    const expected = loadJson<{ channels: { id: number; commands: Record<string, unknown>[] }[] }>('audio/sfx/collision.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.channels.length).toBe(expected.channels.length);

    for (let ch = 0; ch < expected.channels.length; ch++) {
      const extCh = extracted!.channels[ch];
      const expCh = expected.channels[ch];

      expect(extCh.id).toBe(expCh.id);
      expect(extCh.commands.length).toBe(expCh.commands.length);

      for (let c = 0; c < expCh.commands.length; c++) {
        expect(extCh.commands[c]).toEqual(expCh.commands[c]);
      }
    }
  });
});

describe('Audio: the item jingles, music-mode SFX (A1a)', () => {
  const JINGLES = {
    // pret's sym file: SFX_Get_Item1_1 02:4192 → _Ch5 02:6c4a, _Ch6 02:6c61, _Ch7 02:6c71
    get_item1: { header: 0x4192, channels: [0x6c4a, 0x6c61, 0x6c71], asm: 'get_item1_1.asm' },
    // SFX_Get_Item2_1 02:419b → _Ch5 02:71e9, _Ch6 02:7208, _Ch7 02:7220
    get_item2: { header: 0x419b, channels: [0x71e9, 0x7208, 0x7220], asm: 'get_item2_1.asm' },
  } as const;
  for (const [name, j] of Object.entries(JINGLES)) {
    it(`${name}: its header points at channels 5, 6 and 7 as pret's sym file says`, () => {
      const at = 0x02 * 0x4000 + (j.header & 0x3fff);
      expect(rom.readByte(at)).toBe((2 << 6) | 4); // channel_count 3, channel 5
      expect(rom.readByte(at + 3)).toBe(5);         // channel 6
      expect(rom.readByte(at + 6)).toBe(6);         // channel 7
      expect([rom.readWord(at + 1), rom.readWord(at + 4), rom.readWord(at + 7)]).toEqual(j.channels);
    });

    it(`${name}: matches audio/sfx/${name}.json`, () => {
      expect(extractSfx(rom, name)).toEqual(loadJson(`audio/sfx/${name}.json`));
    });

    it(`${name}: every channel decodes to the disassembly's commands (music mode after execute_music)`, () => {
      const path = resolve(__dirname, `../../../../refs/pokeyellow/audio/sfx/${j.asm}`);
      if (!existsSync(path)) return;
      const expected = parseAsmChannels(readFileSync(path, 'utf8'));
      const extracted = extractSfx(rom, name)!;
      expect(extracted.channels.map(c => c.id)).toEqual([5, 6, 7]);
      expect(extracted.channels.map(c => c.commands)).toEqual(expected);
    });
  }

  it('get_item2 ch5: D_ notes ($2x) are notes, not square_note', () => {
    const ch5 = extractSfx(rom, 'get_item2')!.channels[0].commands;
    expect(ch5.some(c => c.cmd === 'square_note' || c.cmd === 'pitch_sweep')).toBe(false);
    expect(ch5.filter(c => c.cmd === 'note' && c.pitch === 2)).toHaveLength(2);
  });
});

describe('Audio: the key-item jingle and the PC sounds (A5b3)', () => {
  // Header and channel addresses are pret's symbol values, checked against the owner's ROM.
  const SOUNDS = {
    // SFX_Get_Key_Item_1 / _Ch5 / _Ch6 / _Ch7
    get_key_item: { header: 0x41bc, channels: [0x7235, 0x7254, 0x7270] },
    // SFX_Turn_On_PC_1 / _Ch5
    turn_on_pc: { header: 0x41cb, channels: [0x449b] },
    // SFX_Turn_Off_PC_1 / _Ch5
    turn_off_pc: { header: 0x41ce, channels: [0x44c6] },
    // SFX_Enter_PC_1 / _Ch5
    enter_pc: { header: 0x41d1, channels: [0x44d9] },
  } as const;

  for (const [name, fixture] of Object.entries(SOUNDS)) {
    it(`${name}: header bytes and channel pointers match pret's symbols`, () => {
      expect(SFX_HEADERS[name]).toEqual({ bank: 0x02, addr: fixture.header });
      const at = 0x02 * 0x4000 + (fixture.header & 0x3fff);
      for (let i = 0; i < fixture.channels.length; i++) {
        expect(rom.readByte(at + 3 * i)).toBe((i === 0 ? (fixture.channels.length - 1) << 6 : 0) | (4 + i));
        expect(rom.readWord(at + 3 * i + 1)).toBe(fixture.channels[i]);
      }
    });

    it(`${name}: extraction matches the committed JSON`, () => {
      expect(extractSfx(rom, name)).toEqual(loadJson(`audio/sfx/${name}.json`));
    });

    it(`${name}: every decoded command matches its disassembly`, () => {
      const path = resolve(__dirname, `../../../../refs/pokeyellow/audio/sfx/${name}_1.asm`);
      if (!existsSync(path)) return;
      const extracted = extractSfx(rom, name)!;
      expect(extracted.channels.map(c => c.id)).toEqual(fixture.channels.map((_, i) => 5 + i));
      expect(extracted.channels.map(c => c.commands)).toEqual(parseAsmChannels(readFileSync(path, 'utf8')));
    });
  }

  it('the key-item channels use music mode and ch5 enables perfect pitch', () => {
    const sound = extractSfx(rom, 'get_key_item')!;
    for (const channel of sound.channels) {
      expect(channel.commands[0]).toEqual({ cmd: 'execute_music' });
      expect(channel.commands.some(c => c.cmd === 'square_note' || c.cmd === 'pitch_sweep')).toBe(false);
    }
    expect(sound.channels[0].commands).toContainEqual({ cmd: 'toggle_perfect_pitch' });
  });

  it('all three PC sounds stay in SFX mode', () => {
    for (const name of ['turn_on_pc', 'turn_off_pc', 'enter_pc']) {
      const commands = extractSfx(rom, name)!.channels[0].commands;
      expect(commands.some(c => c.cmd === 'execute_music' || c.cmd === 'note')).toBe(false);
      expect(commands.some(c => c.cmd === 'square_note')).toBe(true);
    }
  });

  it('only save, turn_on_pc, enter_pc, safari_zone_pa and pokeflute differ between audio banks $02 and $1f', () => {
    // A5c2 CP2: compare the bank-$02 entries only; RUN exists exclusively in bank $08.
    // heal_hp and heal_ailment (A5b7c2) match across the two banks.
    // The decoder normalizes sound_call/sound_loop pointers to command indices.
    const different = Object.entries(SFX_HEADERS).filter(([, header]) => header.bank === 0x02).filter(([, header]) => {
      return JSON.stringify(extractSfxAt(rom, 0x02, header.addr)) !==
        JSON.stringify(extractSfxAt(rom, 0x1f, header.addr));
    }).map(([name]) => name).sort();
    expect(different).toEqual(['enter_pc', 'pokeflute', 'safari_zone_pa', 'save', 'turn_on_pc']);
  });

  for (const [bank, endings] of [
    [0x02, { save: 40, turn_on_pc: 70, enter_pc: 22 }],
    [0x1f, { save: 37, turn_on_pc: 81, enter_pc: 18 }],
  ] as const) {
    it(`bank $${bank.toString(16)}: the differing sounds return on their source-derived updates`, () => {
      for (const [name, end] of Object.entries(endings)) {
        const r = rig();
        r.sfx.play(extractSfxAt(rom, bank, SFX_HEADERS[name].addr));
        r.run(end - 1);
        expect(r.sfx.isPlaying(), name).toBe(true);
        expect(soundFinished(r.sfx, r.music, 0), name).toBe(false);
        r.update();
        expect(r.sfx.isPlaying(), name).toBe(false);
        expect(soundFinished(r.sfx, r.music, 0), name).toBe(true);
      }
    });
  }
});

describe('Audio: the Audio 3 copies that differ from Audio 1 (V5g1 checkpoint-01)', () => {
  // pret's symbol values: SFX_Turn_On_PC_3 / _Ch5, SFX_Enter_PC_3 / _Ch5, SFX_Save_3 / _Ch5 / _Ch6 (bank $1f).
  const SOUNDS = {
    turn_on_pc_3: { header: 0x41cb, channels: [0x4471], twin: 'turn_on_pc', end: 81 },
    enter_pc_3: { header: 0x41d1, channels: [0x44b3], twin: 'enter_pc', end: 18 },
    save_3: { header: 0x4222, channels: [0x43f9, 0x4410], twin: 'save', end: 37 },
  } as const;

  for (const [name, fixture] of Object.entries(SOUNDS)) {
    it(`${name}: bank $1f, the twin's table index, header bytes and channel pointers match pret's symbols`, () => {
      expect(SFX_HEADERS[name]).toEqual({ bank: 0x1f, addr: fixture.header });
      expect(SFX_HEADERS[fixture.twin]).toEqual({ bank: 0x02, addr: fixture.header });
      const at = 0x1f * 0x4000 + (fixture.header & 0x3fff);
      for (let i = 0; i < fixture.channels.length; i++) {
        expect(rom.readByte(at + 3 * i)).toBe((i === 0 ? (fixture.channels.length - 1) << 6 : 0) | (4 + i));
        expect(rom.readWord(at + 3 * i + 1)).toBe(fixture.channels[i]);
      }
    });

    it(`${name}: extraction matches the committed JSON and differs from ${fixture.twin}`, () => {
      const committed = loadJson(`audio/sfx/${name}.json`);
      expect(extractSfx(rom, name)).toEqual(committed);
      expect(extractSfxAt(rom, 0x1f, SFX_HEADERS[fixture.twin].addr)).toEqual(committed);
      expect(committed).not.toEqual(loadJson(`audio/sfx/${fixture.twin}.json`));
    });

    it(`${name}: every decoded command matches its disassembly`, () => {
      const source = readFileSync(resolve(__dirname, `../../../../refs/pokeyellow/audio/sfx/${name}.asm`), 'utf8');
      const extracted = extractSfx(rom, name)!;
      expect(extracted.channels.map(c => c.id)).toEqual(fixture.channels.map((_, i) => 5 + i));
      expect(extracted.channels.map(c => c.commands)).toEqual(parseAsmChannels(source));
    });

    it(`${name}: returns on update ${fixture.end}`, () => {
      const r = rig();
      r.sfx.play(extractSfx(rom, name)!);
      r.run(fixture.end - 1);
      expect(soundFinished(r.sfx, r.music, 0)).toBe(false);
      r.update();
      expect(soundFinished(r.sfx, r.music, 0)).toBe(true);
    });
  }

  it('every bank-$02 sound whose Audio 3 body differs has its copy extracted', () => {
    const different = Object.entries(SFX_HEADERS).filter(([, header]) => header.bank === 0x02).filter(([, header]) =>
      JSON.stringify(extractSfxAt(rom, 0x02, header.addr)) !== JSON.stringify(extractSfxAt(rom, 0x1f, header.addr)),
    ).map(([name]) => name).filter(name => name !== 'safari_zone_pa' && name !== 'pokeflute').map(name => `${name}_3`).sort();
    // Safari Zone PA and POKÉ FLUTE have no Audio 3 copy. POKÉ FLUTE explicitly selects Audio 1 with PlayMusic.
    // Arrow tiles has the same body in Audio 1 and Audio 3;
    // Audio 3 also holds the title/star and slot sounds with no other-bank body, which keep pret's names.
    const audio3Only = ['arrow_tiles', 'go_inside_3', 'intro_crash', 'intro_whoosh', 'shooting_star', 'slots_stop_wheel', 'slots_reward', 'slots_new_spin', 'switch_3'];
    expect(Object.entries(SFX_HEADERS).filter(([, header]) => header.bank === 0x1f).map(([name]) => name).sort())
      .toEqual([...different, ...audio3Only].sort());
  });
});

describe('Audio: the ledge hop sound (V5g3 checkpoint-02)', () => {
  // pret's symbols: SFX_Ledge_1 02:41e6, SFX_Ledge_1_Ch5 02:4574; SFX_Ledge_3 1f:41e6, SFX_Ledge_3_Ch5 1f:454e.
  it('ledge: bank $02, id $A2, one channel 5 at pret\'s pointer', () => {
    expect(SFX_HEADERS.ledge).toEqual({ bank: 0x02, addr: 0x41e6 });
    expect((SFX_HEADERS.ledge.addr - 0x4000) / 3).toBe(0xa2);
    const at = 0x02 * 0x4000 + (0x41e6 & 0x3fff);
    expect(rom.readByte(at)).toBe(4); // channel_count 1, channel 5
    expect(rom.readWord(at + 1)).toBe(0x4574);
    expect(rom.readWord(0x1f * 0x4000 + (0x41e6 & 0x3fff) + 1)).toBe(0x454e);
  });

  it('ledge: extraction matches the committed JSON, and Audio 3\'s SFX_Ledge_3 decodes the same', () => {
    const committed = loadJson('audio/sfx/ledge.json');
    expect(extractSfx(rom, 'ledge')).toEqual(committed);
    expect(extractSfxAt(rom, 0x1f, 0x41e6)).toEqual(committed);
  });

  it('ledge: every decoded command matches audio/sfx/ledge_1.asm', () => {
    const source = readFileSync(resolve(__dirname, '../../../../refs/pokeyellow/audio/sfx/ledge_1.asm'), 'utf8');
    const extracted = extractSfx(rom, 'ledge')!;
    expect(extracted.channels.map(c => c.id)).toEqual([5]);
    expect(extracted.channels.map(c => c.commands)).toEqual(parseAsmChannels(source));
  });

  it('ledge: returns on update 17', () => {
    const r = rig();
    r.sfx.play(extractSfx(rom, 'ledge')!);
    r.run(16);
    expect(soundFinished(r.sfx, r.music, 0)).toBe(false);
    r.update();
    expect(soundFinished(r.sfx, r.music, 0)).toBe(true);
  });
});

describe('Audio: the opening\'s three sounds (opening checkpoint-01)', () => {
  // pret's symbols: SFX_Intro_Crash 1f:4234, _Ch8 1f:4679; SFX_Intro_Whoosh 1f:4237, _Ch8 1f:4680;
  // SFX_Shooting_Star 1f:4246, _Ch5 1f:46c8. Audio 3 only: no other bank's table reaches these ids.
  const SOUNDS = {
    intro_crash: { header: 0x4234, id: 0xbc, channel: 8, pointer: 0x4679, end: 20 },
    intro_whoosh: { header: 0x4237, id: 0xbd, channel: 8, pointer: 0x4680, end: 34 },
    shooting_star: { header: 0x4246, id: 0xc2, channel: 5, pointer: 0x46c8, end: 77 },
  } as const;

  for (const [name, fixture] of Object.entries(SOUNDS)) {
    it(`${name}: bank $1f, its id, one channel at pret's pointer`, () => {
      expect(SFX_HEADERS[name]).toEqual({ bank: 0x1f, addr: fixture.header });
      expect((fixture.header - 0x4000) / 3).toBe(fixture.id);
      const at = 0x1f * 0x4000 + (fixture.header & 0x3fff);
      expect(rom.readByte(at)).toBe(fixture.channel - 1); // channel_count 1
      expect(rom.readWord(at + 1)).toBe(fixture.pointer);
    });

    it(`${name}: extraction matches the committed JSON`, () => {
      expect(extractSfx(rom, name)).toEqual(loadJson(`audio/sfx/${name}.json`));
    });

    it(`${name}: every decoded command matches audio/sfx/${name}.asm`, () => {
      const source = readFileSync(resolve(__dirname, `../../../../refs/pokeyellow/audio/sfx/${name}.asm`), 'utf8');
      const extracted = extractSfx(rom, name)!;
      expect(extracted.channels.map(c => c.id)).toEqual([fixture.channel]);
      expect(extracted.channels.map(c => c.commands)).toEqual(parseAsmChannels(source));
    });

    it(`${name}: returns on update ${fixture.end}`, () => {
      const r = rig();
      r.sfx.play(extractSfx(rom, name)!);
      r.run(fixture.end - 1);
      expect(soundFinished(r.sfx, r.music, 0)).toBe(false);
      r.update();
      expect(soundFinished(r.sfx, r.music, 0)).toBe(true);
    });
  }

  it('only Audio 3 has the three sounds, under pret\'s constants', () => {
    const read = (path: string): string => readFileSync(resolve(__dirname, '../../../../refs/pokeyellow', path), 'utf8');
    const constants = read('constants/music_constants.asm');
    for (const name of Object.keys(SOUNDS)) {
      const label = `SFX_${name.split('_').map(part => part[0].toUpperCase() + part.slice(1)).join('_')}`;
      expect(constants).toMatch(new RegExp(`music_const SFX_${name.toUpperCase()},\\s+${label}\\s`));
      expect(read('audio/headers/sfxheaders3.asm')).toContain(`${label}::`);
      for (const bank of [1, 2, 4]) expect(read(`audio/headers/sfxheaders${bank}.asm`)).not.toContain(label);
    }
  });
});

describe('Audio: the S.S. Anne horn (C2 checkpoint-05a)', () => {
  it('uses SFX id $A9 with the bank-specific headers at pret\'s pointers', () => {
    expect(SFX_IDS.ss_anne_horn).toBe(0xa9);
    expect(SFX_HEADERS.ss_anne_horn).toEqual({ bank: 0x02, addr: 0x41fb });
    expect((SFX_HEADERS.ss_anne_horn.addr - 0x4000) / 3).toBe(0xa9);
    const audio1 = 0x02 * 0x4000 + (0x41fb - 0x4000);
    const audio3 = 0x1f * 0x4000 + (0x41fb - 0x4000);
    expect([rom.readByte(audio1), rom.readWord(audio1 + 1), rom.readByte(audio1 + 3), rom.readWord(audio1 + 4)])
      .toEqual([0x44, 0x460b, 5, 0x462a]); // channels 5 and 6
    expect([rom.readByte(audio3), rom.readWord(audio3 + 1), rom.readByte(audio3 + 3), rom.readWord(audio3 + 4)])
      .toEqual([0x44, 0x45e5, 5, 0x4604]); // channels 5 and 6
    expect(SFX_FILES[0x02][0xa9]).toBe('ss_anne_horn');
    expect(SFX_FILES[0x1f][0xa9]).toBe('ss_anne_horn');
  });

  it('extracts the shared command body used by the bank-$1f Surfing header', () => {
    const audio1 = extractSfx(rom, 'ss_anne_horn')!;
    expect(audio1).toEqual(loadJson('audio/sfx/ss_anne_horn.json'));
    const audio3 = extractSfxAt(rom, 0x1f, 0x41fb);
    expect(audio3).toEqual(audio1);
    for (const [name, extracted] of [['ss_anne_horn_1', audio1], ['ss_anne_horn_3', audio3]] as const) {
      const source = readFileSync(resolve(__dirname, `../../../../refs/pokeyellow/audio/sfx/${name}.asm`), 'utf8');
      expect(extracted.channels.map(channel => channel.id)).toEqual([5, 6]);
      expect(extracted.channels.map(channel => channel.commands)).toEqual(parseAsmChannels(source));
    }
    expect(extractSfxAt(rom, 0x1f, 0x41fb)).toEqual(audio3);
  });
});

describe('Audio: the SFX each bank plays for the field\'s ids (V5g1 checkpoint-02)', () => {
  it('SFX_FILES names, for every SFX_IDS and TEXT_SOUND_IDS id in each audio bank, exactly the committed file with that body', () => {
    const dir = resolve(__dirname, '../../../data/audio/sfx');
    const files = readdirSync(dir).filter(f => f.endsWith('.json'))
      .map(f => [f.slice(0, -5), JSON.parse(readFileSync(resolve(dir, f), 'utf8'))] as const);
    const existingMoveSfx = new Set(['damage', 'not_very_effective', 'super_effective', 'faint_fall', 'trainer_appeared']);
    const moveOnlyFiles = new Set(Object.values(MOVE_SFX_FILES).filter(name => !existingMoveSfx.has(name)));
    const computed: Record<number, Record<number, string>> = {};
    for (const bank of [0x02, 0x08, 0x1f, 0x20]) {
      computed[bank] = {};
      for (const id of new Set<number>([...Object.values(SFX_IDS), ...Object.values(TEXT_SOUND_IDS)])) {
        if (musicNameForSound(id, bank)) continue; // DetermineAudioFunction never reaches an SFX there
        const body = JSON.parse(JSON.stringify(extractSfxAt(rom, bank, 0x4000 + id * 3)));
        const hits = files.filter(([, data]) => isDeepStrictEqual(data, body)).map(([name]) => name);
        if (hits.length > 1) {
          // SFX_Battle_22 shares its body with intro_crash in both bank-$08's $b9 slot and bank-$1f's $bc slot.
          if (bank === 0x08 && id === 0xb9) {
            expect([...hits].sort()).toEqual(['battle_22', 'intro_crash']);
          } else if (bank === 0x02 && id === SFX_IDS.go_inside) {
            expect([...hits].sort()).toEqual(['go_inside', 'go_inside_3']);
          } else if (bank === 0x02 && id === SFX_IDS.switch) {
            expect([...hits].sort()).toEqual(['switch', 'switch_3']);
          } else if (bank === 0x1f && id === SFX_IDS.switch) {
            expect([...hits].sort()).toEqual(['switch', 'switch_3']);
          } else if (bank === 0x1f && id === SFX_IDS.go_inside) {
            expect([...hits].sort()).toEqual(['go_inside', 'go_inside_3']);
          } else {
            expect([bank, id]).toEqual([0x1f, 0xbc]);
            expect([...hits].sort()).toEqual(['battle_22', 'intro_crash']);
          }
        }
        // Move-only files use MOVE_SFX_FILES and must not shadow the field lookup in SFX_FILES.
        // In bank $08, id $b9 is Battle_22 (from MOVE_SFX_FILES), even though its body is intro_crash too.
        const fieldHits = hits.filter(name => !moveOnlyFiles.has(name)
          && !(bank === 0x08 && id === 0xb9 && name === 'intro_crash')
          && !(bank === 0x08 && id === SFX_IDS.arrow_tiles && name === 'not_very_effective')
          && !(bank === 0x02 && id === SFX_IDS.go_inside && name === 'go_inside_3')
          && !(bank === 0x1f && id === SFX_IDS.go_inside && name === 'go_inside')
          && !(bank === 0x02 && id === SFX_IDS.switch && name === 'switch_3')
          && !(bank === 0x1f && id === SFX_IDS.switch && name === 'switch'));
        expect(fieldHits.length, `$${bank.toString(16)}:$${id.toString(16)}`).toBeLessThanOrEqual(1);
        if (fieldHits.length) computed[bank][id] = fieldHits[0];
      }
    }
    expect(SFX_FILES).toEqual(computed);
  });
});

describe('Audio: the heal sounds (A5b7c2)', () => {
  // Header and channel addresses are pret's symbol values.
  const SOUNDS = {
    // SFX_Heal_HP_1 / _Ch5
    heal_hp: { header: 0x41a7, channels: [0x4455] },
    // SFX_Heal_Ailment_1 / _Ch5
    heal_ailment: { header: 0x41aa, channels: [0x4477] },
  } as const;

  for (const [name, fixture] of Object.entries(SOUNDS)) {
    it(`${name}: header bytes and channel pointers match pret's symbols`, () => {
      expect(SFX_HEADERS[name]).toEqual({ bank: 0x02, addr: fixture.header });
      const at = 0x02 * 0x4000 + (fixture.header & 0x3fff);
      for (let i = 0; i < fixture.channels.length; i++) {
        expect(rom.readByte(at + 3 * i)).toBe((i === 0 ? (fixture.channels.length - 1) << 6 : 0) | (4 + i));
        expect(rom.readWord(at + 3 * i + 1)).toBe(fixture.channels[i]);
      }
    });

    it(`${name}: extraction matches the committed JSON`, () => {
      expect(extractSfx(rom, name)).toEqual(loadJson(`audio/sfx/${name}.json`));
    });

    it(`${name}: every decoded command matches its disassembly`, () => {
      const path = resolve(__dirname, `../../../../refs/pokeyellow/audio/sfx/${name}_1.asm`);
      if (!existsSync(path)) return;
      const extracted = extractSfx(rom, name)!;
      expect(extracted.channels.map(c => c.id)).toEqual(fixture.channels.map((_, i) => 5 + i));
      expect(extracted.channels.map(c => c.commands)).toEqual(parseAsmChannels(readFileSync(path, 'utf8')));
    });
  }

  it('both heal sounds stay in SFX mode', () => {
    for (const name of ['heal_hp', 'heal_ailment']) {
      const commands = extractSfx(rom, name)!.channels[0].commands;
      expect(commands.some(c => c.cmd === 'execute_music' || c.cmd === 'note')).toBe(false);
      expect(commands.some(c => c.cmd === 'square_note')).toBe(true);
    }
  });
});

describe('Audio: shrink sound (note 64 CP2)', () => {
  it('uses the bank-$02 shrink header, CHAN5 and the independently traced body pointer', () => {
    expect(SFX_HEADERS.shrink).toEqual({ bank: 0x02, addr: 0x41d4 });
    expect(rom.readByte(0x81d4)).toBe(0x04); // channel_count 1, channel 5
    expect(rom.readWord(0x81d5)).toBe(0x44ec);
  });

  it('matches the committed shrink JSON and every command of the original SFX-mode body', () => {
    const extracted = extractSfx(rom, 'shrink');
    const commands = [
      { cmd: 'duty_cycle', value: 1 },
      { cmd: 'pitch_sweep', length: 1, shift: 7 },
      { cmd: 'square_note', length: 15, volume: 13, fade: 7, frequency: 1536 },
      { cmd: 'square_note', length: 15, volume: 11, fade: 7, frequency: 1408 },
      { cmd: 'square_note', length: 15, volume: 8, fade: 7, frequency: 1280 },
      { cmd: 'square_note', length: 15, volume: 4, fade: 7, frequency: 1152 },
      { cmd: 'square_note', length: 15, volume: 1, fade: 7, frequency: 1024 },
      { cmd: 'pitch_sweep', length: 0, shift: 8 },
      { cmd: 'sound_ret' },
    ]; // audio/sfx/shrink_1.asm, independently read in CP1; no execute_music.
    expect(extracted).toEqual({ channels: [{ id: 5, commands }] });
    expect(extracted).toEqual(loadJson('audio/sfx/shrink.json'));
    const path = resolve(__dirname, '../../../../refs/pokeyellow/audio/sfx/shrink_1.asm');
    if (existsSync(path)) expect([commands]).toEqual(parseAsmChannels(readFileSync(path, 'utf8')));
  });
});

describe('Audio: healing-machine sound (note 59 CP2)', () => {
  it('uses the traced bank-$02 header and CHAN5 pointer', () => {
    expect(SFX_HEADERS.healing_machine).toEqual({ bank: 0x02, addr: 0x41da });
    expect(rom.readByte(0x81da)).toBe(4); // channel_count 1, channel 5
    expect(rom.readWord(0x81db)).toBe(0x451e);
  });

  it('matches committed data and every macro in the bank-$02 disassembly', () => {
    const extracted = extractSfx(rom, 'healing_machine')!;
    expect(extracted).toEqual(loadJson('audio/sfx/healing_machine.json'));
    const path = resolve(__dirname, '../../../../refs/pokeyellow/audio/sfx/healing_machine_1.asm');
    if (existsSync(path)) {
      expect(extracted.channels.map(c => c.commands)).toEqual(parseAsmChannels(readFileSync(path, 'utf8')));
    }
  });

  it('is byte-equivalent after decoding in bank $1f, keeping the three-difference guard intact', () => {
    expect(extractSfxAt(rom, 0x1f, 0x41da)).toEqual(extractSfxAt(rom, 0x02, 0x41da));
  });
});

describe('Map extraction', () => {
  it('should match PalletTown.json exactly', () => {
    const extracted = extractMap(rom, 'PalletTown', itemNames, trainerClassNames);
    const expected = loadJson<Record<string, unknown>>('maps/PalletTown.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.name).toBe(expected.name);
    expect(extracted!.width).toBe(expected.width);
    expect(extracted!.height).toBe(expected.height);
    expect(extracted!.tileset).toBe(expected.tileset);
    expect(extracted!.connections).toEqual(expected.connections);
    expect(extracted!.blocks).toEqual(expected.blocks);
    expect(extracted!.borderBlock).toBe(expected.borderBlock);
    expect(extracted!.warps).toEqual(expected.warps);
    expect(extracted!.signs).toEqual(expected.signs);
    expect(extracted!.npcs).toEqual(expected.npcs);
  });

  it('should match RedsHouse1F.json exactly', () => {
    const extracted = extractMap(rom, 'RedsHouse1F', itemNames, trainerClassNames);
    const expected = loadJson<Record<string, unknown>>('maps/RedsHouse1F.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.name).toBe(expected.name);
    expect(extracted!.width).toBe(expected.width);
    expect(extracted!.height).toBe(expected.height);
    expect(extracted!.tileset).toBe(expected.tileset);
    expect(extracted!.connections).toEqual(expected.connections);
    expect(extracted!.blocks).toEqual(expected.blocks);
    expect(extracted!.borderBlock).toBe(expected.borderBlock);
    expect(extracted!.warps).toEqual(expected.warps);
    expect(extracted!.signs).toEqual(expected.signs);
    expect((extracted as unknown as Record<string, unknown>).hiddenEvents).toEqual((expected as unknown as Record<string, unknown>).hiddenEvents);
    expect(extracted!.npcs).toEqual(expected.npcs);
  });

  it('should match ViridianCity.json exactly', () => {
    const extracted = extractMap(rom, 'ViridianCity', itemNames, trainerClassNames);
    const expected = loadJson<Record<string, unknown>>('maps/ViridianCity.json');

    expect(extracted).not.toBeNull();
    expect(extracted!.name).toBe(expected.name);
    expect(extracted!.width).toBe(expected.width);
    expect(extracted!.height).toBe(expected.height);
    expect(extracted!.tileset).toBe(expected.tileset);
    expect(extracted!.connections).toEqual(expected.connections);
    expect(extracted!.blocks).toEqual(expected.blocks);
    expect(extracted!.borderBlock).toBe(expected.borderBlock);
    expect(extracted!.warps).toEqual(expected.warps);
    expect(extracted!.signs).toEqual(expected.signs);
    expect((extracted as unknown as Record<string, unknown>).hiddenEvents).toEqual((expected as unknown as Record<string, unknown>).hiddenEvents);
    expect(extracted!.npcs).toEqual(expected.npcs);
  });

  // Every extracted map (upstream's 12 + each added map checkpoint).
  const ALL_MAP_NAMES = [
    'PalletTown', 'ViridianCity', 'Route1', 'Route22',
    'RedsHouse1F', 'RedsHouse2F', 'BluesHouse', 'OaksLab',
    'ViridianPokecenter', 'ViridianMart', 'ViridianSchoolHouse', 'ViridianNicknameHouse',
    'Route2', 'Route2Gate', 'Route2TradeHouse', 'DiglettsCaveRoute2',
    'ViridianForest', 'ViridianForestSouthGate', 'ViridianForestNorthGate',
    'PewterCity', 'PewterPokecenter', 'PewterMart', 'PewterNidoranHouse', 'PewterSpeechHouse',
    'Museum1F', 'Museum2F', 'PewterGym', 'Route3', 'Route4', 'Route9', 'Route10', 'LavenderTown', 'RockTunnel1F', 'RockTunnelB1F', 'Route21', 'Route5', 'Route5Gate', 'UndergroundPathRoute5',
    'Daycare',
    'Route6', 'Route6Gate', 'UndergroundPathRoute6', 'UndergroundPathNorthSouth',
    'Route7', 'Route8', 'Route7Gate', 'UndergroundPathRoute7', 'Route8Gate', 'UndergroundPathRoute8', 'UndergroundPathWestEast',
    'Route24', 'Route25', 'MtMoon1F', 'MtMoonB1F', 'MtMoonB2F', 'MtMoonPokecenter', 'RockTunnelPokecenter', 'DiglettsCave', 'DiglettsCaveRoute11',
    'CeruleanCity', 'CeruleanGym', 'CeruleanPokecenter', 'CeruleanMart', 'CeruleanTrashedHouse', 'CeruleanBadgeHouse', 'CeruleanMelaniesHouse', 'BikeShop', 'BillsHouse',
    // F1 checkpoint-03: Fuchsia City and the five in-scope buildings; checkpoint-05 adds its Gym.
    'FuchsiaCity', 'FuchsiaMart', 'FuchsiaBillsGrandpasHouse', 'FuchsiaPokecenter', 'FuchsiaMeetingRoom', 'FuchsiaGoodRodHouse', 'FuchsiaGym',
    // C1 checkpoint-03: Vermilion City, its Pokecenter and Mart.
    'VermilionCity',
    // D3 checkpoint-02: Celadon City, four buildings, and Route 16 scenery.
    'CeladonCity', 'CeladonMansion1F', 'CeladonMansion2F', 'CeladonMansion3F', 'CeladonMansionRoof', 'CeladonMansionRoofHouse',
    'Route16', 'Route16Gate1F', 'Route16Gate2F', 'Route17', 'Route18', 'Route18Gate1F', 'Route18Gate2F', 'Route19', 'Route20', 'Route11', 'Route11Gate1F', 'Route11Gate2F', 'Route12', 'Route12Gate1F', 'Route12Gate2F', 'Route12SuperRodHouse',
    'Route13', 'Route14', 'Route15', 'Route15Gate1F', 'Route15Gate2F', 'CeladonPokecenter', 'CeladonDiner', 'CeladonChiefHouse', 'CeladonHotel',
    // D3 checkpoint-06: Celadon Gym.
    'CeladonGym',
    // D3 checkpoint-04: the five Dept Store floors and roof.
    'CeladonMart1F', 'CeladonMart2F', 'CeladonMart3F', 'CeladonMart4F', 'CeladonMart5F', 'CeladonMartRoof', 'CeladonMartElevator',
    // C2 checkpoint-01/02: the Dock, S.S. Anne decks, cabins and B1F.
    // Checkpoint-03 adds 2F, its cabins, 3F and the Bow; checkpoint-04 adds the Captain's room.
    'VermilionDock', 'SSAnne1F', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow',
    'SSAnneKitchen', 'SSAnneCaptainsRoom', 'SSAnne1FRooms', 'SSAnneB1F', 'SSAnneB1FRooms',
    'VermilionPokecenter', 'VermilionMart',
    // C3 checkpoint-04: Vermilion Gym.
    'VermilionGym',
    // C1 checkpoint-04: the three small houses.
    'VermilionPidgeyHouse', 'VermilionOldRodHouse', 'VermilionTradeHouse', 'PokemonFanClub',
    // D2 checkpoint-01: Lavender's Pokecenter, Mart, two houses, and Name Rater.
    'LavenderPokecenter', 'LavenderMart', 'MrFujisHouse', 'LavenderCuboneHouse', 'NameRatersHouse',
    // D2 checkpoint-02: the two open Pokemon Tower floors.
    'PokemonTower1F', 'PokemonTower2F', 'PokemonTower3F', 'PokemonTower4F', 'PokemonTower5F', 'PokemonTower6F', 'PokemonTower7F',
    // D4 checkpoint-01/02/04: the Game Corner lobby, Prize Room and Hideout B1F.
    'GameCorner', 'GameCornerPrizeRoom', 'RocketHideoutB1F', 'RocketHideoutB2F', 'RocketHideoutB3F', 'RocketHideoutB4F', 'RocketHideoutElevator',
    // F2 checkpoint-02: Safari Zone Gate, Center, three areas and five houses.
    'SafariZoneCenter', 'SafariZoneGate', 'SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest',
    'SafariZoneCenterRestHouse', 'SafariZoneSecretHouse', 'SafariZoneWestRestHouse', 'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse',
    // F2 checkpoint-03: Warden's House.
    'WardensHouse',
    // F2 checkpoint-05: Route 16 Fly House.
    'Route16FlyHouse',
    // G1 checkpoint-01: Saffron City and its four ordinary buildings.
    'SaffronCity', 'SaffronPokecenter', 'SaffronMart', 'SaffronPidgeyHouse', 'MrPsychicsHouse', 'SaffronGym',
    // G2 checkpoint-01: Copycat's House and the Fighting Dojo.
    'CopycatsHouse1F', 'CopycatsHouse2F', 'FightingDojo',
    // H1 checkpoint-01: the house on Route 19.
    'SummerBeachHouse',
    // G1 checkpoint-02a: Silph Co 1F through 5F.
    'SilphCo1F', 'SilphCo2F', 'SilphCo3F', 'SilphCo4F', 'SilphCo5F',
    'SilphCo6F', 'SilphCo7F', 'SilphCo8F', 'SilphCo9F', 'SilphCo10F', 'SilphCo11F', 'SilphCoElevator',
    // H1 checkpoint-02a: the five Seafoam Islands floors.
    'SeafoamIslands1F', 'SeafoamIslandsB1F', 'SeafoamIslandsB2F', 'SeafoamIslandsB3F', 'SeafoamIslandsB4F',
    // H2 checkpoint-01: Cinnabar Island and its two buildings; checkpoint-02: the Lab and its three rooms.
    'CinnabarIsland', 'CinnabarPokecenter', 'CinnabarMart',
    'CinnabarLab', 'CinnabarLabTradeRoom', 'CinnabarLabMetronomeRoom', 'CinnabarLabFossilRoom',
    // H2 checkpoint-03a: the four Pokemon Mansion floors.
    'PokemonMansion1F', 'PokemonMansion2F', 'PokemonMansion3F', 'PokemonMansionB1F',
    // H2 checkpoint-04: Blaine's Gym.
    'CinnabarGym',
    // I1 checkpoint-01: Viridian Gym; checkpoint-03: the gate, Route 23 and Indigo Plateau outdoors.
    'ViridianGym', 'Route22Gate', 'Route23', 'IndigoPlateau',
    // I1 checkpoint-04a: Victory Road's three floors; I2 checkpoint-01: the lobby and first three Elite Four rooms.
    'VictoryRoad1F', 'VictoryRoad2F', 'VictoryRoad3F', 'IndigoPlateauLobby', 'LoreleisRoom', 'BrunosRoom', 'AgathasRoom',
    // I2 checkpoint-02: Lance's room and the Champion's room.
    'LancesRoom', 'ChampionsRoom',
  ];

  it('D2 checkpoint-01 reads the five Lavender buildings, their pointer tables and Mr Fuji toggle from ROM', () => {
    const ids = {
      LavenderPokecenter: 0x8d, MrFujisHouse: 0x95, LavenderMart: 0x96,
      LavenderCuboneHouse: 0x97, NameRatersHouse: 0xe5,
    } as const;
    for (const [name, id] of Object.entries(ids)) {
      expect(EXTRACTABLE_MAPS[name]).toBe(id);
      expect(JSON.parse(JSON.stringify(extractMap(rom, name, itemNames, trainerClassNames))))
        .toEqual(loadJson(`maps/${name}.json`));
    }
    const pointers = extractTextPrograms(rom).textPointers;
    expect(pointers.LavenderPokecenter_TextPointers).toEqual([
      { call: 'script', script: 'pokecenterNurse' },
      { call: 'text', program: 'LavenderPokecenterGentlemanText' },
      { call: 'text', program: 'LavenderPokecenterLittleGirlText' },
      { call: 'script', script: 'cableClubReceptionist' }, { call: 'handler' },
    ]);
    expect(pointers.LavenderMart_TextPointers).toEqual([
      { call: 'script', script: 'mart' }, { call: 'text', program: 'LavenderMartBaldingGuyText' }, { call: 'handler' },
    ]);
    expect(extractMap(rom, 'LavenderMart', itemNames, trainerClassNames)?.npcs[0]?.shopItems).toEqual([
      'GREAT_BALL', 'SUPER_POTION', 'REVIVE', 'ESCAPE_ROPE', 'SUPER_REPEL', 'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'PARALYZE_HEAL',
    ]);
    expect(pointers.MrFujisHouse_TextPointers).toEqual([
      { call: 'handler' }, { call: 'handler' }, { call: 'text', program: 'MrFujisHousePsyduckText' },
      { call: 'text', program: 'MrFujisHouseNidorinoText' }, { call: 'handler' }, { call: 'text', program: 'MrFujisHouseMrFujiPokedexText' },
    ]);
    expect(pointers.LavenderCuboneHouse_TextPointers).toEqual([
      { call: 'text', program: 'LavenderCuboneHouseCuboneText' }, { call: 'handler' },
    ]);
    expect(pointers.NameRatersHouse_TextPointers).toEqual([{ call: 'handler' }]);
    const toggles = extractToggleableObjects(rom);
    expect(toggles.mapFirst.MrFujisHouse).toBe(68);
    expect(toggles.states[68]).toEqual({ map: 0x95, object: 5, on: false });
  });

  it('should extract all 214 maps', () => {
    const all = extractAllMaps(rom, itemNames, trainerClassNames);
    expect(Object.keys(all).sort()).toEqual([...ALL_MAP_NAMES].sort());
  });

  it('D4 checkpoint-01 reads the Game Corner, hidden rows and text pointers from ROM', () => {
    expect(EXTRACTABLE_MAPS.GameCorner).toBe(0x87);
    const extracted = extractMap(rom, 'GameCorner', itemNames, trainerClassNames);
    expect(extracted).not.toBeNull();
    expect(JSON.parse(JSON.stringify(extracted))).toEqual(loadJson('maps/GameCorner.json'));
    expect(extracted!.hiddenEvents?.slice(36).map(({ x, y, argument }) => [x, y, argument])).toEqual([
      [0, 8, 0x45], [1, 16, 0x45], [3, 11, 0x4f], [3, 14, 0x45], [4, 12, 0x45],
      [9, 12, 0x4f], [9, 15, 0x45], [16, 14, 0x45], [10, 16, 0x45], [11, 7, 0x63],
      [15, 8, 0x9f], [12, 15, 0x45],
    ]);
    expect(extractTextPrograms(rom).textPointers.GameCorner_TextPointers)
      .toEqual(loadJson<{ textPointers: Record<string, unknown> }>('text_programs.json')
        .textPointers.GameCorner_TextPointers);
  });

  it('D4 checkpoint-02 reads the Prize Room menus and level dictionary from ROM', () => {
    expect(EXTRACTABLE_MAPS.GameCornerPrizeRoom).toBe(0x89);
    expect(EXTRACTABLE_MAPS.Daycare).toBe(0x48);
    const extracted = extractMap(rom, 'GameCornerPrizeRoom', itemNames, trainerClassNames);
    expect(JSON.parse(JSON.stringify(extracted))).toEqual(loadJson('maps/GameCornerPrizeRoom.json'));
    const prizeRoom = extractPrizeRoom(rom);
    expect(prizeRoom).toEqual(loadJson('prize_room.json'));
    expect(prizeRoom.windows.map(row => row.prizes.map(prize => [prize.id, prize.price]))).toEqual([
      [[0x94, 230], [0x52, 1000], [0x65, 2680]],
      [[0x1a, 6500], [0x1d, 6500], [0xaa, 9999]],
      [[0xdf, 3300], [0xd7, 5500], [0xfa, 7700]],
    ]);
    const levelOffset = 0x14 * 0x4000 + (0x68ea & 0x3fff);
    expect(Array.from({ length: 6 }, (_, i) => [rom.readByte(levelOffset + i * 2), rom.readByte(levelOffset + i * 2 + 1)]))
      .toEqual([[0x94, 15], [0x52, 18], [0x65, 22], [0x1a, 30], [0x1d, 30], [0xaa, 26]]);
    const text = extractTextPrograms(rom).textPointers.GameCornerPrizeRoom_TextPointers;
    expect(text).toEqual([
      { call: 'text', program: 'GameCornerPrizeRoomBaldingGuyText' },
      { call: 'text', program: 'GameCornerPrizeRoomGamblerText' },
      { call: 'script', script: 'prizeVendor' },
      { call: 'script', script: 'prizeVendor' },
      { call: 'script', script: 'prizeVendor' },
    ]);
  });

  it('C3 checkpoint-04: matches the Gym blocks, warps, trainers, parties, sights, texts and can indices to ROM', () => {
    const extracted = extractMap(rom, 'VermilionGym', itemNames, trainerClassNames);
    expect(extracted).not.toBeNull();
    expect(JSON.parse(JSON.stringify(extracted))).toEqual(loadJson('maps/VermilionGym.json'));
    expect(extracted!.blocks[2 * extracted!.width + 2]).toBe(0x05);
    expect(extracted!.npcs.slice(1, 4).map(npc => [npc.trainerClass, npc.trainerParty, npc.sightRange])).toEqual([
      ['GENTLEMAN', 2, 3], ['ROCKER', 0, 2], ['SAILOR', 7, 3],
    ]);
    expect(extracted!.hiddenEvents?.slice(3).map(event => event.argument)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    ]);
    expect(extractTextPrograms(rom).textPointers.VermilionGym_TextPointers).toEqual(
      loadJson<{ textPointers: Record<string, unknown> }>('text_programs.json').textPointers.VermilionGym_TextPointers);
  });

  it('F2 checkpoint-03 re-extracts WardensHouse header, block data, exits, signs, objects and text pointers', () => {
    expect(EXTRACTABLE_MAPS.WardensHouse).toBe(0x9b);
    const extracted = extractMap(rom, 'WardensHouse', itemNames, trainerClassNames);
    expect(extracted).not.toBeNull();
    expect(JSON.parse(JSON.stringify(extracted))).toEqual(loadJson('maps/WardensHouse.json'));
    expect(extracted).toMatchObject({ name: 'WardensHouse', width: 5, height: 4, tileset: 'LAB', borderBlock: 0x17 });
    expect(extracted!.warps.map(({ x, y, destMap, destWarpId }) => [x, y, destMap, destWarpId])).toEqual([
      [4, 7, 'FuchsiaCity', 3], [5, 7, 'FuchsiaCity', 3],
    ]);
    expect(extracted!.npcs.map(({ id, x, y, movementByte2, item }) => [id, x, y, movementByte2, item])).toEqual([
      ['warden', 2, 3, undefined, undefined], ['rare_candy', 8, 3, undefined, 'RARE_CANDY'],
      ['boulder', 8, 4, 0x10, undefined],
    ]);
    const pointers = extractTextPrograms(rom).textPointers.WardensHouse_TextPointers;
    expect(pointers).toEqual([
      { call: 'handler' }, { call: 'handler' }, { call: 'text', program: 'BoulderText' },
      { call: 'handler' }, { call: 'handler' },
    ]);
  });

  // Deep comparison of every map against ground truth
  for (const mapName of ALL_MAP_NAMES) {
    it(`should match ${mapName}.json completely`, () => {
      const extracted = extractMap(rom, mapName, itemNames, trainerClassNames);
      const expected = loadJson<Record<string, unknown>>(`maps/${mapName}.json`);

      expect(extracted).not.toBeNull();

      // Compare the full JSON representation to catch any field differences
      const extractedJson = JSON.parse(JSON.stringify(extracted));
      expect(extractedJson).toEqual(expected);
    });
  }
});

// V2a (note 60 §13); expected values come from pret's headers/objects and marts.asm.
describe('V2a Pewter extraction', () => {
  const map = (name: string, source = rom) => extractMap(source, name, itemNames, trainerClassNames)!;
  const stock = (name: string, source = rom) => map(name, source).npcs.find(n => n.id === 'clerk')!.shopItems;

  it('extracts Museum/Gym since V3 and adds Route 3, with inverse Route 2 alignment', () => {
    const city = map('PewterCity');
    expect([city.width, city.height, city.tileset]).toEqual([20, 18, 'OVERWORLD']);
    expect(city.connections).toEqual([{ direction: 'south', mapName: 'Route2', offset: 5 }, { direction: 'east', mapName: 'Route3', offset: 4 }]);
    expect(city.warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
      [14, 7, 'Museum1F', 0], [19, 5, 'Museum1F', 2], [16, 17, 'PewterGym', 0],
      [29, 13, 'PewterNidoranHouse', 0], [23, 17, 'PewterMart', 0],
      [7, 29, 'PewterSpeechHouse', 0], [13, 25, 'PewterPokecenter', 0],
    ]);
    const all = extractAllMaps(rom, itemNames, trainerClassNames);
    expect(all).toHaveProperty('Route3'); // V3 checkpoint-04
    for (const name of ['Museum1F', 'Museum2F', 'PewterGym']) expect(all).toHaveProperty(name);
  });

  it('V3: reads the Museum and Gym object lists, warps both ways, with all three of the Gym objects', () => {
    expect(map('Museum1F').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([
      [10, 7, 'PewterCity', 0], [11, 7, 'PewterCity', 0], [16, 7, 'PewterCity', 1], [17, 7, 'PewterCity', 1], [7, 7, 'Museum2F', 0]]);
    expect(map('Museum2F').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([[7, 7, 'Museum1F', 4]]);
    expect(map('PewterGym').warps.map(w => [w.x, w.y, w.destMap, w.destWarpId])).toEqual([[4, 13, 'PewterCity', 2], [5, 13, 'PewterCity', 2]]);
    expect([map('Museum1F').tileset, map('Museum2F').tileset, map('PewterGym').tileset]).toEqual(['MUSEUM', 'MUSEUM', 'GYM']);
    expect(map('PewterGym').npcs.map(n => n.id)).toEqual(['brock', 'cooltrainer_m', 'gym_guide']);
    const objectsDir = resolve(__dirname, '../../../../refs/pokeyellow/data/maps/objects');
    if (!existsSync(objectsDir)) return;
    for (const name of ['Museum1F', 'Museum2F']) {
      const asm = readFileSync(resolve(objectsDir, `${name}.asm`), 'utf8');
      const ids = [...asm.matchAll(/const_export (\w+)/g)].map(m => m[1].slice(name.length + 1).toLowerCase());
      const rows = [...asm.matchAll(/object_event\s+(\d+),\s*(\d+),\s*SPRITE_\w+,\s*(\w+),\s*(\w+)/g)];
      expect(map(name).npcs.map(n => n.id), name).toEqual(ids);
      map(name).npcs.forEach((npc, i) => {
        const [, x, y, move, direction] = rows[i];
        expect([npc.x, npc.y, npc.movement]).toEqual([Number(x), Number(y), move.toLowerCase()]);
        if (move === 'WALK') expect(npc.walkDir).toBe(direction.toLowerCase());
        else if (direction !== 'NONE') expect(npc.direction).toBe(direction.toLowerCase());
      });
    }
    expect(map('Museum1F').npcs.find(n => n.id === 'old_amber')!.sprite).toBe('old_amber');
  });

  it('reads object ids/positions/directions from the five Pewter ASM object lists', () => {
    const objectsDir = resolve(__dirname, '../../../../refs/pokeyellow/data/maps/objects');
    if (!existsSync(objectsDir)) return;
    for (const name of ['PewterCity', 'PewterPokecenter', 'PewterMart', 'PewterNidoranHouse', 'PewterSpeechHouse']) {
      const asm = readFileSync(resolve(objectsDir, `${name}.asm`), 'utf8');
      const ids = [...asm.matchAll(/const_export (\w+)/g)].map(m => m[1].slice(name.length + 1).toLowerCase());
      const rows = [...asm.matchAll(/object_event\s+(\d+),\s*(\d+),\s*SPRITE_\w+,\s*(\w+),\s*(\w+)/g)];
      expect(map(name).npcs.map(n => n.id), name).toEqual(ids);
      map(name).npcs.forEach((npc, i) => {
        const [, x, y, move, direction] = rows[i];
        expect([npc.x, npc.y, npc.movement]).toEqual([Number(x), Number(y), move.toLowerCase()]);
        if (move === 'WALK') expect(npc.walkDir).toBe(direction.toLowerCase());
        else if (direction !== 'NONE') expect(npc.direction).toBe(direction.toLowerCase());
      });
    }
  });

  it('resolves both exits of each interior to the correct Pewter city warp', () => {
    for (const [name, width, tileset, warp] of [
      ['PewterPokecenter', 7, 'POKECENTER', 6], ['PewterMart', 4, 'MART', 4],
      ['PewterNidoranHouse', 4, 'HOUSE', 3], ['PewterSpeechHouse', 4, 'HOUSE', 5],
    ] as const) {
      const m = map(name);
      expect([m.width, m.height, m.tileset]).toEqual([width, 4, tileset]);
      expect(m.warps).toHaveLength(2);
      expect(m.warps.every(w => w.destMap === 'PewterCity' && w.destWarpId === warp)).toBe(true);
    }
    expect(map('PewterPokecenter').hiddenEvents).toEqual([
      { x: 0, y: 4, facing: 'left', program: 'PewterCityPokecenterBenchGuyText', text: 'Yawn!\fWhen JIGGLYPUFF\nsings, POKéMON\nget drowsy...\f...Me too...\nSnore...' },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ]);
    expect(map('PewterCity').signs.map(s => [s.x, s.y])).toEqual([
      [19, 29], [33, 19], [24, 17], [14, 25], [15, 9], [11, 17], [25, 23],
    ]);
    expect(map('PewterCity').signs.every(s => s.text.length > 0)).toBe(true);
    expect(map('PewterCity').npcs.filter(n => ['super_nerd1', 'youngster'].includes(n.id)).every(n => !n.dialogue)).toBe(true);
    expect(map('PewterPokecenter').npcs.find(n => n.id === 'jigglypuff')!.dialogue).toBe('');
  });

  it.each([
    ['ViridianMart', ['POKE_BALL', 'POTION', 'ANTIDOTE', 'PARALYZE_HEAL', 'BURN_HEAL']],
    ['PewterMart', ['POKE_BALL', 'POTION', 'ESCAPE_ROPE', 'ANTIDOTE', 'BURN_HEAL', 'AWAKENING', 'PARALYZE_HEAL']],
  ] as const)('extracts %s stock from the home-bank script_mart payload', (name, expected) => {
    expect(stock(name)).toEqual(expected);
  });

  it('uses changed ROM stock rather than metadata, retaining the $0f runtime alias', () => {
    const buffer = rom.readBytes(0, rom.length);
    buffer[0x233b + 2] = 0x0e; // AWAKENING replaces POKE_BALL in Viridian's script_mart.
    expect(stock('ViridianMart', new BinaryReader(new Uint8Array(buffer).buffer))).toEqual([
      'AWAKENING', 'POTION', 'ANTIDOTE', 'PARALYZE_HEAL', 'BURN_HEAL',
    ]);
  });

  it.each(['short count', 'long count', 'early terminator', 'missing terminator', 'unknown item'] as const)(
    'rejects malformed script_mart: %s', problem => {
      const buffer = rom.readBytes(0, rom.length), p = 0x2343;
      if (problem === 'short count') buffer[p + 1] = 6;
      if (problem === 'long count') buffer[p + 1] = 8;
      if (problem === 'early terminator') buffer[p + 2] = 0xff;
      if (problem === 'missing terminator') buffer[p + 9] = 0;
      if (problem === 'unknown item') buffer[p + 2] = 0xfe;
      expect(() => map('PewterMart', new BinaryReader(new Uint8Array(buffer).buffer))).toThrow(/script_mart/);
    });
});

// V1 (notes/02-v1-plan.md). The expected values are transcribed from the pret ASM —
// data/maps/objects/*.asm, text/*.asm, data/trainers/parties.asm — not taken from
// the extractor, so a wrong offset or a misread trainer header fails here.
describe('V1 maps: Route 2 + Viridian Forest', () => {
  const V1_MAPS = [
    'Route2', 'Route2Gate', 'Route2TradeHouse', 'DiglettsCaveRoute2',
    'ViridianForest', 'ViridianForestSouthGate', 'ViridianForestNorthGate',
  ];
  const map = (name: string) => extractMap(rom, name, itemNames, trainerClassNames)!;
  const npc = (mapName: string, id: string) => map(mapName).npcs.find(n => n.id === id)!;

  it('reads every Forest trainer from its own trainer header', () => {
    // [id, class, 0-based party, before battle, end of battle, after battle]
    const trainers: [string, string, number, string, string, string][] = [
      ['youngster2', 'BUG_CATCHER', 0,
        "Hey! You have\nPOKéMON! Come on!\nLet's battle 'em!",
        "No!\nCATERPIE can't\ncut it!",
        "Ssh! You'll scare\nthe bugs away!"],
      ['youngster3', 'BUG_CATCHER', 1,
        "Yo! You can't jam\nout if you're a\nPOKéMON trainer!",
        'Huh?\nI ran out of\nPOKéMON!',
        "Darn! I'm going\nto catch some\nstronger ones!"],
      ['youngster4', 'BUG_CATCHER', 2,
        "Hey, wait up!\nWhat's the hurry?",
        "I\ngive! You're good\nat this!",
        "Sometimes, you\ncan find stuff on\nthe ground!\fI'm looking for\nthe stuff I\ndropped!"],
      ['cooltrainer_f', 'LASS', 18,
        'Hi, do you have a\nPIKACHU?',
        'Oh no,\nreally?',
        'I looked forever,\nbut I never found\na PIKACHU here!'],
      ['youngster5', 'BUG_CATCHER', 14,
        "I'm gonna be the\nbest. You just\ncan't beat me!",
        'After\nall I did...',
        'A METAPOD is cool\nbecause its\nattack is its\ndefense!'],
    ];
    for (const [id, trainerClass, party, before, end, after] of trainers) {
      const n = npc('ViridianForest', id);
      expect(n.trainerClass).toBe(trainerClass);
      expect(n.trainerParty).toBe(party);
      expect(n.dialogue).toBe(before);
      expect(n.endBattleText).toBe(`${end}<PROMPT>`); // A5a preserves the ASM prompt.
      expect(n.afterBattleText).toBe(after);
    }

    // The 0-based party indexes land on the Forest's parties (parties.asm:
    // BugCatcherData #1 and LassData #19 are commented "; Viridian Forest")
    const classes = loadJson<Record<string, { parties: { species: string; level: number }[][] }>>('trainers.json');
    expect(classes.BUG_CATCHER.parties[0]).toEqual([
      { species: 'CATERPIE', level: 7 }, { species: 'CATERPIE', level: 7 },
    ]);
    expect(classes.LASS.parties[18]).toEqual([
      { species: 'NIDORAN_F', level: 6 }, { species: 'NIDORAN_M', level: 6 },
    ]);
  });

  it('reads each Forest trainer\'s sight range from header byte 1 (A1c)', () => {
    // scripts/ViridianForest.asm: `trainer EVENT_…, <sight>, …` (macros/scripts/maps.asm:
    // `db \2 << 4`), in header order.
    const m = map('ViridianForest');
    expect(['youngster2', 'youngster3', 'youngster4', 'cooltrainer_f', 'youngster5']
      .map(id => npc('ViridianForest', id).sightRange)).toEqual([4, 4, 1, 0, 4]);

    // Header byte 0 is the sprite slot (def_trainers 2, +1 per header), and the engine gives
    // map NPCs slots from 1 in JSON order: header order must be slot order.
    const asmPath = resolve(__dirname, '../../../../refs/pokeyellow/scripts/ViridianForest.asm');
    if (!existsSync(asmPath)) return;
    const asm = readFileSync(asmPath, 'utf8');
    const first = Number(/def_trainers (\d+)/.exec(asm)![1]);
    const sights = [...asm.matchAll(/^\s*trainer EVENT_\w+, (\d+),/gm)].map(r => Number(r[1]));
    const trainers = m.npcs.map((n, i) => ({ n, slot: i + 1 })).filter(({ n }) => n.trainerClass);
    expect(trainers.map(t => t.slot)).toEqual(sights.map((_, k) => first + k));
    expect(trainers.map(t => t.n.sightRange)).toEqual(sights);
  });

  it('gives non-trainer NPCs no trainer fields', () => {
    for (const id of ['youngster1', 'youngster6']) {
      const n = npc('ViridianForest', id);
      expect(n.trainerClass).toBeUndefined();
      expect(n.sightRange).toBeUndefined();
      expect(n.endBattleText).toBeUndefined();
      expect(n.dialogue).not.toBe('');
    }
  });

  it('marks item balls with their item and no dialogue', () => {
    const balls: [string, string, string][] = [
      ['Route2', 'moon_stone', 'MOON_STONE'],
      ['Route2', 'hp_up', 'HP_UP'],
      ['ViridianForest', 'potion1', 'POTION'],
      ['ViridianForest', 'potion2', 'POTION'],
      ['ViridianForest', 'poke_ball', 'POKE_BALL'],
    ];
    for (const [mapName, id, item] of balls) {
      const n = npc(mapName, id);
      expect(n.item).toBe(item);
      expect(n.object).toBe(true);
      expect(n.dialogue).toBe('');
    }
  });

  it("keeps Blue's house objects' text despite their stray item byte", () => {
    // objects/BluesHouse.asm: Daisy and the Town Map end in ", 0" — item-flagged, item 0
    for (const n of map('BluesHouse').npcs) {
      expect(n.item).toBeUndefined();
      expect(n.dialogue).not.toBe('');
    }
  });

  it('emits no dialogue for NPCs whose text comes from an engine script', () => {
    expect(npc('Route2Gate', 'oaks_aide').dialogue).toBe('');       // OaksAideScript (V1b)
    expect(npc('Route2TradeHouse', 'gameboy_kid').dialogue).toBe(''); // in-game trade (A4)
  });

  it("reproduces Yellow's bug: the LEAVING VIRIDIAN FOREST sign prints TRAINER TIPS 1", () => {
    const signs = map('ViridianForest').signs;
    const at = (x: number, y: number) => signs.find(s => s.x === x && s.y === y)!.text;
    const tips1 = 'TRAINER TIPS\fIf you want to\navoid battles,\nstay away from\ngrassy areas!';
    expect(at(24, 40)).toBe(tips1);
    expect(at(2, 1)).toBe(tips1);
    expect(signs.every(s => s.text.length > 0)).toBe(true);
  });

  it('connects Route 2 north to Pewter and south to Viridian with the ASM offsets', () => {
    expect(map('ViridianCity').connections).toContainEqual({ direction: 'north', mapName: 'Route2', offset: 5 });
    expect(map('Route2').connections).toEqual([
      { direction: 'north', mapName: 'PewterCity', offset: -5 },
      { direction: 'south', mapName: 'ViridianCity', offset: -5 },
    ]);
  });

  it('resolves gate and house exits (LAST_MAP) to Route 2, and no warp to an unknown map', () => {
    // Route2Gate opens onto Route 2 at both ends; the others have one 2-tile exit
    const exitsToRoute2: Record<string, number> = {
      Route2Gate: 4, Route2TradeHouse: 2, DiglettsCaveRoute2: 2,
      ViridianForestSouthGate: 2, ViridianForestNorthGate: 2,
    };
    for (const [m, count] of Object.entries(exitsToRoute2)) {
      expect(map(m).warps.filter(w => w.destMap === 'Route2').length).toBe(count);
    }
    for (const m of V1_MAPS) {
      for (const w of map(m).warps) expect(w.destMap).not.toMatch(/^UnknownMap_/);
    }
  });

  it('puts the Forest hidden items where hidden_events.asm has them', () => {
    expect(map('ViridianForest').hiddenEvents).toEqual([
      { x: 1, y: 18, item: 'POTION', flag: 'HIDDEN_ITEM_VIRIDIAN_FOREST_POTION' },
      { x: 16, y: 42, item: 'ANTIDOTE', flag: 'HIDDEN_ITEM_VIRIDIAN_FOREST_ANTIDOTE' },
    ]);
  });

  it('matches the ASM object lists: ids, positions, movement and facing', () => {
    const objectsDir = resolve(__dirname, '../../../../refs/pokeyellow/data/maps/objects');
    if (!existsSync(objectsDir)) return; // needs refs/ (pull-refs.sh)
    for (const m of V1_MAPS) {
      const asm = readFileSync(resolve(objectsDir, `${m}.asm`), 'utf-8');
      // NPC id rule: the const_export name minus the map prefix, lowercased
      const prefix = m.toUpperCase() + '_';
      const ids = [...asm.matchAll(/const_export (\w+)/g)].map(c => c[1].slice(prefix.length).toLowerCase());
      const objects = [...asm.matchAll(/object_event\s+(\d+),\s*(\d+),\s*\w+,\s*(\w+),\s*(\w+)/g)];
      const npcs = map(m).npcs;
      expect(npcs.map(n => n.id)).toEqual(ids);
      expect(npcs.length).toBe(objects.length);
      objects.forEach(([, x, y, movement, dir], i) => {
        const n = npcs[i];
        expect([n.x, n.y]).toEqual([Number(x), Number(y)]);
        expect(n.movement).toBe(movement === 'WALK' ? 'walk' : 'stay');
        const faces = ['UP', 'DOWN', 'LEFT', 'RIGHT'].includes(dir) ? dir.toLowerCase() : undefined;
        const walks = dir === 'UP_DOWN' || dir === 'LEFT_RIGHT' ? dir.toLowerCase() : undefined;
        expect(n.direction).toBe(movement === 'STAY' ? faces : undefined);
        expect(n.walkDir).toBe(movement === 'WALK' ? walks : undefined);
      });
    }
  });
});

describe('V1e: the Viridian old men and the demo gates', () => {
  const map = (name: string) => extractMap(rom, name, itemNames, trainerClassNames)!;

  it('ViridianCity carries all 8 ASM objects in ROM order, the two STAY NONE men included', () => {
    const npcs = map('ViridianCity').npcs;
    expect(npcs.map(n => [n.id, n.x, n.y])).toEqual([
      ['youngster1', 13, 20], ['gambler1', 30, 8], ['youngster2', 30, 25], ['girl1', 17, 9],
      ['oldman_blocking', 18, 9], ['fisher1', 6, 23], ['oldman1', 17, 5], ['oldman2', 18, 9],
    ]);
    const objectsFile = resolve(__dirname, '../../../../refs/pokeyellow/data/maps/objects/ViridianCity.asm');
    if (existsSync(objectsFile)) {
      const objects = [...readFileSync(objectsFile, 'utf-8')
        .matchAll(/object_event\s+(\d+),\s*(\d+),\s*(\w+),\s*(\w+),\s*(\w+)/g)];
      objects.forEach(([, x, y, , movement, dir], i) => {
        expect([npcs[i].x, npcs[i].y]).toEqual([Number(x), Number(y)]);
        expect(npcs[i].movement).toBe(movement === 'WALK' ? 'walk' : 'stay');
        if (dir === 'LEFT_RIGHT' || dir === 'UP_DOWN') expect(npcs[i].walkDir).toBe(dir.toLowerCase());
        if (dir === 'NONE') expect(npcs[i].direction).toBeUndefined();
      });
    }
    const oldman1 = npcs.find(n => n.id === 'oldman1')!;
    expect(oldman1.walkDir).toBe('left_right'); // OLD_MAN: WALK, LEFT_RIGHT
    const oldman2 = npcs.find(n => n.id === 'oldman2')!;
    expect(oldman2).toMatchObject({ sprite: 'gambler', movement: 'stay', dialogue: '' });
    expect(oldman2.direction).toBeUndefined(); // STAY NONE
  });

  it('Route 22 has both rivals, toggle-hidden until I1, and no invented Blue', () => {
    expect(map('Route22').npcs.map(n => [n.id, n.sprite, n.x, n.y, n.movement, n.objectId])).toEqual([
      ['rival1', 'blue', 25, 5, 'stay', 1],
      ['rival2', 'blue', 25, 5, 'stay', 2],
    ]);
  });

  it('no invented demo text is extracted', () => {
    const text = extractGameText(rom);
    expect(text['VIRIDIAN_OLDMAN_DEMO']).toBeUndefined();
    expect(Object.values(text).filter(t => /demo/i.test(t))).toEqual([]);
  });
});

describe('Opening checkpoint-02: the copyright, splash and star tiles', () => {
  const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
  const at = (bank: number, addr: number): number => bank * 0x4000 + (addr & 0x3fff);
  const tile = (img: ImageData, index: number, tilesWide: number): number[] => {
    const out: number[] = [];
    const x0 = (index % tilesWide) * 8, y0 = Math.floor(index / tilesWide) * 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out.push(img.data[((y0 + y) * img.width + x0 + x) * 4]);
    return out;
  };
  const IMAGES = [
    ['gfx/splash/copyright.png', extractCopyrightLogo, 152, 8],
    ['gfx/title/nine.png', extractNineTile, 8, 8],
    ['gfx/splash/gamefreak_presents.png', extractGamefreakPresents, 104, 8],
    ['gfx/splash/gamefreak_logo.png', extractGamefreakIntroLogo, 16, 24],
    ['gfx/splash/falling_star.png', extractFallingStar, 8, 8],
    ['gfx/battle/move_anim_1.png', extractMoveAnim1, 128, 40],
  ] as const;

  for (const [path, extract, width, height] of IMAGES) {
    it(`${path} is ${width}x${height} and matches refs/pokeyellow pixel for pixel`, () => {
      installNodeImageData();
      const img = extract(rom);
      expect([img.width, img.height]).toEqual([width, height]);
      const png = PNG.sync.read(readFileSync(resolve(REFS, path)));
      expect([png.width, png.height]).toEqual([width, height]);
      // move_anim_1 has 79 tiles in the ROM. pret's PNG pads the 80th cell white; the extractor leaves it
      // empty, as it does for move_anim_0. Compare the 79 real tiles.
      const tiles = path.endsWith('move_anim_1.png') ? 79 : (width / 8) * (height / 8);
      const cells = (image: { data: ArrayLike<number> }): number[][] =>
        Array.from({ length: tiles }, (_, i) => tile(image as ImageData, i, width / 8));
      expect(cells(img)).toEqual(cells({ data: png.data, width } as unknown as ImageData));
      if (tiles === (width / 8) * (height / 8)) expect(Array.from(img.data)).toEqual(Array.from(png.data));
    });
  }

  it('the copyright screen\'s 30-tile copy is copyright, GAME FREAK inc., the 9 and one text-box tile, in ROM order', () => {
    // title.asm:246-250: (TextBoxGraphics + $10 - NintendoCopyrightLogoGraphics) / $10 tiles from 04:4c48.
    // pret's symbols: GameFreakLogoGraphics 04:4d78, NineTile 04:4e08, TextBoxGraphics 04:4e18.
    installNodeImageData();
    expect((0x4e18 + 0x10 - 0x4c48) / 0x10).toBe(30);
    expect(at(0x04, 0x4c48) + 19 * 16).toBe(at(0x04, 0x4d78));
    expect(at(0x04, 0x4d78) + 9 * 16).toBe(at(0x04, 0x4e08));
    expect(at(0x04, 0x4e08) + 16).toBe(at(0x04, 0x4e18));
    const run = decode2bppRun(rom.readBytes(at(0x04, 0x4c48), 29 * 16), 29);
    const parts = [...Array.from({ length: 19 }, (_, i) => tile(extractCopyrightLogo(rom), i, 19)),
      ...Array.from({ length: 9 }, (_, i) => tile(extractGamefreakLogo(rom), i, 9)), tile(extractNineTile(rom), 0, 1)];
    expect(Array.from({ length: 29 }, (_, i) => tile(run, i, 29))).toEqual(parts);
  });

  it('GameFreakIntro is PRESENTS (13 tiles), the logo (6) and one blank tile: 20 tiles', () => {
    // pret's symbols: GameFreakIntro 10:5aa6, GameFreakIntroEnd 10:5be6; intro.asm:149-153.
    expect((0x5be6 - 0x5aa6) / 16).toBe(20);
    expect(Array.from(rom.readBytes(at(0x10, 0x5aa6) + 19 * 16, 16))).toEqual(new Array(16).fill(0));
  });

  it('the star\'s two tiles are MoveAnimationTiles1 tiles 3 and 19, and neither is blank', () => {
    // splash.asm:8-15. pret's symbols: MoveAnimationTiles1 1e:4727, SlotMachineTiles2 1e:4c17 (79 tiles).
    installNodeImageData();
    expect((0x4c17 - 0x4727) / 16).toBe(79);
    const sheet = extractMoveAnim1(rom);
    for (const index of [3, 19]) {
      const bytes = rom.readBytes(at(0x1e, 0x4727) + index * 16, 16);
      expect(tile(sheet, index, 16)).toEqual(tile(decode2bppRun(bytes, 1), 0, 1));
      expect(new Set(tile(sheet, index, 16)).size).toBeGreaterThan(1);
    }
  });
});

describe('V2c CP2: pikachu emotion gfx and emote pixel equality', () => {
  const REFS = resolve(__dirname, '../../../../refs/pokeyellow');

  it('unknown_e7b83.png matches refs/pokeyellow pixel for pixel', () => {
    installNodeImageData();
    const sprites = extractPikachuEmotionSprites(rom);
    const img = sprites['/gfx/pikachu/unknown_e7b83.png'];
    expect(img).toBeDefined();
    expect([img.width, img.height]).toEqual([40, 40]);
    const path = resolve(REFS, 'gfx/pikachu/unknown_e7b83.png');
    if (!existsSync(path)) return;
    const png = PNG.sync.read(readFileSync(path));
    expect([png.width, png.height]).toEqual([40, 40]);
    expect(Array.from(img.data)).toEqual(Array.from(png.data));
  });

  it('unknown_e7d13.png matches refs/pokeyellow pixel for pixel', () => {
    installNodeImageData();
    const sprites = extractPikachuEmotionSprites(rom);
    const img = sprites['/gfx/pikachu/unknown_e7d13.png'];
    expect(img).toBeDefined();
    expect([img.width, img.height]).toEqual([40, 40]);
    const path = resolve(REFS, 'gfx/pikachu/unknown_e7d13.png');
    if (!existsSync(path)) return;
    const png = PNG.sync.read(readFileSync(path));
    expect([png.width, png.height]).toEqual([40, 40]);
    expect(Array.from(img.data)).toEqual(Array.from(png.data));
  });

  it('emotes/zzz.png matches refs/pokeyellow pixel for pixel', () => {
    installNodeImageData();
    const emotes = extractEmotes(rom);
    const img = emotes['/gfx/emotes/zzz.png'];
    expect(img).toBeDefined();
    expect([img.width, img.height]).toEqual([16, 16]);
    const path = resolve(REFS, 'gfx/emotes/zzz.png');
    if (!existsSync(path)) return;
    const png = PNG.sync.read(readFileSync(path));
    expect([png.width, png.height]).toEqual([16, 16]);
    expect(Array.from(img.data)).toEqual(Array.from(png.data));
  });
});
