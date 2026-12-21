import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { BinaryReader } from '../binary_reader';
import { PIKACHU_MOVEMENT_PROGRAMS, PIKACHU_EMOTION_SPRITES, QUESTION_EMOTE } from '../rom_offsets';
import { extractEmotes } from '../extractors/graphics';
import { installNodeImageData } from '../node_image_data';
import { extractPikachuMovement } from '../extractors/pikachu_movement';
import { extractPikachuClip, PIKACHU_CLIP_NUMBERS } from '../extractors/pikachu_pcm';
import { extractSfxAt, SFX_HEADERS } from '../extractors/audio';
import { sfxNameForSound } from '../../audio/sound_ids';

const GAME = resolve(__dirname, '../../..');
const romPath = process.env.ROM_PATH;
const rom = romPath ? (() => {
  const b = readFileSync(resolve(GAME, romPath));
  return new BinaryReader(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
})() : null;
const at = (bank: number, addr: number): number => bank * 0x4000 + (addr & 0x3fff);

describe('Bill house generated Pikachu assets', () => {
  it('exports the 16×16 question emote beside the existing shock bubble', () => {
    expect(QUESTION_EMOTE).toBe(at(0x10, 0x5225));
    const png = PNG.sync.read(readFileSync(resolve(GAME, 'static/gfx/emotes/question.png')));
    expect([png.width, png.height]).toEqual([16, 16]);
  });
  it('exports four 40x40 faces at the ROM symbol addresses', () => {
    for (const [key, bank, addr, type] of [
      ['e718f', 0x39, 0x718f, 'gfx'], ['e731f', 0x39, 0x731f, 'gfx'],
      ['f0abf', 0x3c, 0x4abf, 'pic'], ['f0b64', 0x3c, 0x4b64, 'gfx'],
    ] as const) {
      expect(PIKACHU_EMOTION_SPRITES[key]).toMatchObject({ offset: at(bank, addr), type, width: 40, height: 40, tilesWide: 5, dataSize: 400 });
      const png = PNG.sync.read(readFileSync(resolve(GAME, `static/gfx/pikachu/unknown_${key}.png`)));
      expect([png.width, png.height]).toEqual([40, 40]);
    }
  });

  it('commits all three new cry clips with matching static mirrors', () => {
    for (const number of [9, 19, 26]) {
      expect(PIKACHU_CLIP_NUMBERS).toContain(number);
      const path = `audio/pikachu_cries/pikachu_cry_${number}.json`;
      const data = readFileSync(resolve(GAME, `data/${path}`), 'utf8');
      expect(readFileSync(resolve(GAME, `static/${path}`), 'utf8')).toBe(data);
      expect(JSON.parse(data).id).toBe(number - 1);
    }
  });

  it('maps switch to Audio 1 and Audio 3 copies, and Bill house music uses the Audio 1 copy', () => {
    expect(SFX_HEADERS.switch).toEqual({ bank: 0x02, addr: 0x41d7 });
    expect(SFX_HEADERS.switch_3).toEqual({ bank: 0x1f, addr: 0x41d7 });
    expect(sfxNameForSound(0x9d, 0x02)).toBe('switch');
    expect(sfxNameForSound(0x9d, 0x1f)).toBe('switch_3');
    expect(sfxNameForSound(0x9d, 0x08)).toBe('peck'); // Audio 2's $9d is a battle sound
    for (const name of ['switch', 'switch_3'])
      expect(readFileSync(resolve(GAME, `static/audio/sfx/${name}.json`), 'utf8'))
        .toBe(readFileSync(resolve(GAME, `data/audio/sfx/${name}.json`), 'utf8'));
  });
});

describe.skipIf(!rom)('Bill house assets against the cartridge', () => {
  it('decodes QuestionEmote from 10:5225', () => {
    installNodeImageData();
    const image = extractEmotes(rom!)['/gfx/emotes/question.png'];
    const png = PNG.sync.read(readFileSync(resolve(GAME, 'static/gfx/emotes/question.png')));
    expect([image.width, image.height]).toEqual([16, 16]);
    expect([...image.data]).toEqual([...png.data]);
  });
  it('decodes each movement program at its exact bank and byte length', () => {
    const data = extractPikachuMovement(rom!);
    for (const [id, bank, addr, bytes] of [
      ['billsHouseConfused', 0x3c, 0x6505, [0, 0x20, 0x20, 0x20, 0x1e, 0x3f]],
      ['billsHouseWatchPlayer1', 0x3c, 0x651c, [0, 0x1f, 0x1d, 0x38, 0x3f]],
      ['billsHouseWatchPlayer2', 0x3c, 0x6521, [0, 0x1e, 0x1f, 0x1f, 0x1d, 0x38, 0x3f]],
      ['billsHouseEnterSeparatorDown', 0x07, 0x614d, [0, 0x1e, 0x1e, 0x1e, 0x3f]],
      ['billsHouseEnterSeparatorNotDown', 0x07, 0x6152, [0, 0x1e, 0x1f, 0x1e, 0x1e, 0x20, 0x36, 0x3f]],
      ['billsHouseExitSeparator', 0x07, 0x61dc, [0, 0x37, 0x3f]],
    ] as const) {
      expect(PIKACHU_MOVEMENT_PROGRAMS[id]).toEqual({ offset: at(bank, addr), length: bytes.length });
      expect(data.programs[id]).toEqual(bytes);
    }
  });

  it('extracts the cries at their ROM table rows', () => {
    for (const number of [9, 19, 26])
      expect(extractPikachuClip(rom!, number)).toEqual(JSON.parse(readFileSync(resolve(GAME, `data/audio/pikachu_cries/pikachu_cry_${number}.json`), 'utf8')));
  });

  it('extracts both switch bodies through their own headers', () => {
    for (const [name, bank] of [['switch', 0x02], ['switch', 0x1f]] as const)
      expect(extractSfxAt(rom!, bank, 0x41d7)).toEqual(JSON.parse(readFileSync(resolve(GAME, `data/audio/sfx/${name}.json`), 'utf8')));
  });
});
