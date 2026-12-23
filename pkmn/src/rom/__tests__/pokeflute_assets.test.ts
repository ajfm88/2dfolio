import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SFX_IDS } from '../../audio/sound_ids';
import { BinaryReader } from '../binary_reader';
import { SFX_HEADERS, extractSfx, type MusicData } from '../extractors/audio';

const sound = JSON.parse(readFileSync('data/audio/sfx/pokeflute.json', 'utf8')) as MusicData;

describe('D5 checkpoint-03 POKé Flute audio', () => {
  it('pins the Audio 1 header, channel 3 tune, duration and generated mirror', () => {
    expect(SFX_HEADERS.pokeflute).toEqual({ bank: 0x02, addr: 0x4228 });
    expect(SFX_IDS.pokeflute).toBe(0xb8);
    expect(sound).toEqual({ channels: [{ id: 3, commands: [
      { cmd: 'vibrato', delay: 16, depth: 1, rate: 4 },
      { cmd: 'note_type', speed: 12, volume: 1, fade: 0 },
      { cmd: 'octave', value: 5 },
      { cmd: 'note', pitch: 4, length: 2 }, { cmd: 'note', pitch: 5, length: 2 },
      { cmd: 'note', pitch: 7, length: 4 }, { cmd: 'note', pitch: 9, length: 2 },
      { cmd: 'note', pitch: 7, length: 2 }, { cmd: 'octave', value: 6 },
      { cmd: 'note', pitch: 0, length: 4 }, { cmd: 'note', pitch: 0, length: 2 },
      { cmd: 'note', pitch: 2, length: 2 }, { cmd: 'note', pitch: 0, length: 2 },
      { cmd: 'octave', value: 5 },
      { cmd: 'note', pitch: 7, length: 2 }, { cmd: 'note', pitch: 9, length: 2 },
      { cmd: 'note', pitch: 5, length: 2 }, { cmd: 'note', pitch: 7, length: 8 },
      { cmd: 'rest', length: 12 }, { cmd: 'sound_ret' },
    ] }] });
    const commands = sound.channels[0]!.commands;
    const lengthUnits = commands.filter(command => command.cmd === 'note' || command.cmd === 'rest')
      .reduce((total, command) => total + Number(command.length), 0);
    const noteSpeed = Number(commands.find(command => command.cmd === 'note_type')?.speed);
    expect([lengthUnits, lengthUnits * noteSpeed]).toEqual([48, 576]); // 576 audio updates at tempo $0100.
    expect(readFileSync('static/audio/sfx/pokeflute.json'))
      .toEqual(readFileSync('data/audio/sfx/pokeflute.json'));
  });

  it.skipIf(!process.env.ROM_PATH)('re-extracts the full PlayMusic channel-3 tune from the ROM', () => {
    const rom = new BinaryReader(new Uint8Array(readFileSync(process.env.ROM_PATH!)).buffer);
    expect(extractSfx(rom, 'pokeflute')).toEqual(sound);
  });
});
