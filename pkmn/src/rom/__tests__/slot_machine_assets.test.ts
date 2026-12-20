import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { describe as _describe, expect, it } from 'vitest';
import { EXTRACTED_SFX } from '../../audio/sfx_names';
import { SFX_FILES, SFX_IDS, sfxNameForSound } from '../../audio/sound_ids';
import { CGB_PALETTES, gbcPaletteFromBytes } from '../../renderer/palettes';
import { BinaryReader } from '../binary_reader';
import { extractSfxAt, SFX_HEADERS } from '../extractors/audio';
import { extractEmotes, extractSlotMachineGraphics } from '../extractors/graphics';
import { extractSlotMachine } from '../extractors/slot_machine';
import { extractTextPrograms } from '../extractors/text_programs';
import { HAPPY_EMOTE, SLOT_MACHINE_MAP, SLOT_MACHINE_PALETTES, SLOT_MACHINE_TILES_1, SLOT_MACHINE_TILES_2, SLOT_MACHINE_WHEELS } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import { installNodeImageData } from '../node_image_data';

const GAME = resolve(__dirname, '../../..');
const PRET = resolve(GAME, '../refs/pokeyellow');
const romPath = process.env.ROM_PATH;
const describe = _describe.skipIf(!romPath);
const labels = [
  ['_PlaySlotMachineText', 0x5f58], ['_OutOfCoinsSlotMachineText', 0x5f77],
  ['_BetHowManySlotMachineText', 0x5f90], ['_StartSlotMachineText', 0x5fa5],
  ['_NotEnoughCoinsSlotMachineText', 0x5fad], ['_OneMoreGoSlotMachineText', 0x5fc0],
  ['_LinedUpText', 0x5fcf], ['_NotThisTimeText', 0x5fef], ['_YeahText', 0x5fff],
] as const;
const reader = (): BinaryReader => {
  const bytes = readFileSync(resolve(GAME, romPath!));
  return new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};

describe('D4 checkpoint-03a slot assets against the ROM', () => {
  it('extracts both exact VRAM copies, including the 4-tile read past Tiles2End, plus the tilemap, wheels and palettes', () => {
    const rom = reader();
    const data = extractSlotMachine(rom);
    const tiles1 = rom.readBytes(SLOT_MACHINE_TILES_1, 0x25 * 16); // SlotMachineTiles1End - SlotMachineTiles1
    const tiles2 = rom.readBytes(SLOT_MACHINE_TILES_2, 0x1c * 16);
    expect(data.objTiles).toEqual([...tiles2]);
    expect(data.bgTiles).toEqual([...tiles1, ...tiles2]);
    expect(data.tilemap).toEqual([...rom.readBytes(SLOT_MACHINE_MAP, 20 * 12)]);
    expect(data.wheels).toEqual(Array.from({ length: 3 }, (_, wheel) =>
      [...rom.readBytes(SLOT_MACHINE_WHEELS + wheel * 36, 36)]));
    expect(data.palettes).toEqual(Array.from({ length: 4 }, (_, palette) =>
      [...rom.readBytes(SLOT_MACHINE_PALETTES + palette * 8, 8)]));
    for (const [index, name] of ['SLOTS1', 'SLOTS2', 'SLOTS3', 'SLOTS4'].entries())
      expect(gbcPaletteFromBytes(data.palettes[index]!)).toEqual(CGB_PALETTES[name]);
    expect(data).toMatchObject({ bgTiles: { length: 0x41 * 16 }, objTiles: { length: 0x1c * 16 }, tilemap: { length: 240 } });
  });

  it('resolves PalPacket_Slots palette ids through the existing CGBBasePalettes color path', () => {
    const sym = execFileSync('git', ['-C', PRET, 'show', 'origin/symbols:pokeyellow.sym'], { encoding: 'utf8', windowsHide: true });
    const match = sym.match(/^([\da-f]{2}):([\da-f]{4}) PalPacket_Slots$/mi);
    if (!match) throw new Error('PalPacket_Slots missing from pret symbols');
    const bank = parseInt(match[1]!, 16), address = parseInt(match[2]!, 16);
    const offset = bank === 0 ? address : bank * 0x4000 + (address - 0x4000);
    const rom = reader();
    const ids = [1, 3, 5, 7].map(index => rom.readByte(offset + index) | rom.readByte(offset + index + 1) << 8);
    expect(ids).toEqual([0x1a, 0x1b, 0x1c, 0x1d]); // PAL_SLOTS1–4.
    const palettes = extractSlotMachine(rom).palettes;
    for (const [slot, name] of ['SLOTS1', 'SLOTS2', 'SLOTS3', 'SLOTS4'].entries())
      expect(gbcPaletteFromBytes(palettes[slot]!)).toEqual(CGB_PALETTES[name]);
  });

  it('decodes HappyEmote and the two slot PNGs from their source bytes', () => {
    installNodeImageData();
    const rom = reader();
    const emote = extractEmotes(rom)['/gfx/emotes/happy.png']!;
    expect(HAPPY_EMOTE).toBe(0x10 * 0x4000 + (0x5265 & 0x3fff));
    const happyPng = PNG.sync.read(readFileSync(resolve(GAME, 'static/gfx/emotes/happy.png')));
    expect([emote.width, emote.height]).toEqual([16, 16]);
    expect([...emote.data]).toEqual([...happyPng.data]);
    const graphics = extractSlotMachineGraphics(rom);
    for (const [key, width, height] of [
      ['/gfx/slots/slots_1.png', 128, 24], ['/gfx/slots/slots_2_vram.png', 32, 56],
    ] as const) {
      const image = graphics[key]!;
      const png = PNG.sync.read(readFileSync(resolve(GAME, `static${key}`)));
      expect([image.width, image.height]).toEqual([width, height]);
      expect([...image.data]).toEqual([...png.data]);
    }
    // pret builds slots_1 with --trim-whitespace: tiles 37-47 are blank, not bytes past End.
    const slots1 = graphics['/gfx/slots/slots_1.png']!;
    const blank = [...slots1.data.slice(0, 0)];
    for (let y = 16; y < 24; y++) for (let x = 40; x < 128; x++) {
      const at = (y * 128 + x) * 4;
      blank.push(slots1.data[at]!, slots1.data[at + 1]!, slots1.data[at + 2]!, slots1.data[at + 3]!);
    }
    expect(new Set(blank.map((_, i) => i % 4 === 0 ? blank.slice(i, i + 4).join() : '')).size).toBe(2);
    expect(blank.slice(0, 4)).toEqual([...slots1.data.slice((23 * 128 + 127) * 4, (23 * 128 + 128) * 4)]);
  });

  it('extracts all three Audio 3 headers and verifies their bank-sensitive ids and static files', () => {
    const rom = reader();
    const entries = [
      ['slots_stop_wheel', 0xbe, 0x423a], ['slots_reward', 0xbf, 0x423d], ['slots_new_spin', 0xc0, 0x4240],
    ] as const;
    for (const [name, id, address] of entries) {
      expect(SFX_HEADERS[name]).toEqual({ bank: 0x1f, addr: address });
      expect(SFX_IDS[name]).toBe(id);
      expect(SFX_FILES[0x1f][id]).toBe(name);
      expect(sfxNameForSound(id, 0x1f)).toBe(name);
      expect(EXTRACTED_SFX).toContain(name);
      const extracted = extractSfxAt(rom, 0x1f, address);
      const committed = JSON.parse(readFileSync(resolve(GAME, `data/audio/sfx/${name}.json`), 'utf8'));
      expect(extracted).toEqual(committed);
      expect(readFileSync(resolve(GAME, `static/audio/sfx/${name}.json`), 'utf8'))
        .toBe(readFileSync(resolve(GAME, `data/audio/sfx/${name}.json`), 'utf8'));
    }
  });

  it('extracts the seven 03a and two 03b text programs from the bank $27 ROM roots', () => {
    const programs = extractTextPrograms(reader()).programs;
    const committed = JSON.parse(readFileSync(resolve(GAME, 'data/text_programs.json'), 'utf8')) as { programs: Record<string, unknown> };
    for (const [label, address] of labels) {
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([label, 0x27, address, true]);
      expect(programs[label]).toBeDefined();
      expect(programs[label]).toEqual(committed.programs[label]);
    }
    expect(programs._NotThisTimeText).toContainEqual({ op: 'text', text: 'Not this time!<PROMPT>' });
    expect(programs._OneMoreGoSlotMachineText).toContainEqual({ op: 'text', text: 'One more \ngo?<DONE>' });
  });
});
