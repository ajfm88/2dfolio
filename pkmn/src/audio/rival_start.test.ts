import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { cities1AlternateTempo, rivalAlternateStart, rivalAlternateStartAndTempo, rivalAlternateTempo } from './rival_start';
import { musicData, rig } from '../test/audio_rig';
import type { MusicCommand } from './music_engine';
import { getRegisterValue } from './frequency_table';
import { perfectPitchRegister } from './sound_channel';

const source = resolve(__dirname, '../../../refs/pokeyellow/audio/music/meetrival.asm');
const pitches = ['C_', 'C#', 'D_', 'D#', 'E_', 'F_', 'F#', 'G_', 'G#', 'A_', 'A#', 'B_'];
function sourcePrefix(label: string): MusicCommand[] {
  const section = readFileSync(source, 'utf8').split(`${label}::`)[1]?.split('sound_loop')[0];
  if (section === undefined) throw new Error(`missing ${label} in meetrival.asm`);
  return section.split('\n').flatMap(line => {
    const m = line.trim().match(/^(\w+)\s*(.*)$/); if (!m) return [];
    const [, cmd, args] = m; const values = args.split(',').map(x => x.trim()); const n = values.map(Number);
    if (cmd === 'toggle_perfect_pitch') return [{ cmd }];
    if (cmd === 'tempo' || cmd === 'duty_cycle' || cmd === 'octave') return [{ cmd, value: n[0] }];
    if (cmd === 'volume') return [{ cmd, left: n[0], right: n[1] }];
    if (cmd === 'vibrato') return [{ cmd, delay: n[0], depth: n[1], rate: n[2] }];
    if (cmd === 'note_type') return [{ cmd, speed: n[0], volume: n[1], fade: n[2] }];
    if (cmd === 'note') return [{ cmd, pitch: pitches.indexOf(values[0]), length: n[1] }];
    if (cmd === 'rest') return [{ cmd, length: n[0] }];
    throw new Error(`unexpected alternate-start ASM ${line}`);
  });
}
describe('Music_RivalAlternateStart facade adapter', () => {
  it.skipIf(!existsSync(source))('all three prefixes match independently parsed ASM and retain the committed main loops', () => {
    const normal = musicData('meetrival'); const changed = rivalAlternateStart(normal);
    for (const channel of changed.channels) {
      const prefix = sourcePrefix(`Music_MeetRival_Ch${channel.id}_AlternateStart`); const entry = channel.commands[0].target!;
      expect(channel.commands.slice(entry, entry + prefix.length)).toEqual(prefix);
      const original = normal.channels.find(c => c.id === channel.id)!;
      const body = channel.commands.slice(1).map(c => c.target === undefined ? c : { ...c, target: c.target - 1 });
      expect(body).toEqual(original.commands);
      expect(channel.commands[entry + prefix.length]).toMatchObject({ cmd: 'sound_loop', count: 0,
        target: original.commands.find(c => c.cmd === 'sound_loop' && c.count === 0)!.target! + 1 });
    }
  });
  it('plays the alternate first notes and loops without mutating the normal track', () => {
    const normal = musicData('meetrival'); const before = JSON.stringify(normal);
    const audio = rig(rivalAlternateStart(normal)); audio.update();
    expect(audio.music.getChannel(1)?.octave).toBe(3);
    expect(audio.music.getChannel(2)?.octave).toBe(3);
    expect(audio.music.getChannel(3)?.octave).toBe(4);
    expect(audio.music.getChannel(1)?.freqReg).toBe(perfectPitchRegister(getRegisterValue(2, 3))); // D_, perfect pitch
    expect(audio.music.getChannel(2)?.freqReg).toBe(getRegisterValue(7, 3)); // G_
    expect(audio.music.getChannel(3)?.freqReg).toBe(getRegisterValue(7, 4)); // G_
    audio.run(4000); expect(audio.music.getChannel(1)?.active).toBe(true);
    expect(JSON.stringify(normal)).toBe(before);
  });
  it.skipIf(!existsSync(source))('both tempo starts match their ASM entry, preserve channels 2/3 and keep tempo 100 through the main loop', () => {
    const normal = musicData('meetrival'); const before = JSON.stringify(normal);
    const tempo = rivalAlternateTempo(normal);
    const startAndTempo = rivalAlternateStartAndTempo(normal);
    const tempoOne = tempo.channels.find(channel => channel.id === 1)!;
    const combinedOne = startAndTempo.channels.find(channel => channel.id === 1)!;
    const tempoPrefix = sourcePrefix('Music_MeetRival_Ch1_AlternateTempo');
    const combinedPrefix = sourcePrefix('Music_MeetRival_Ch1_AlternateStartAndTempo');
    expect(tempoPrefix).toEqual([{ cmd: 'tempo', value: 100 }]);
    expect(combinedPrefix).toEqual([{ cmd: 'tempo', value: 100 }]);
    expect(tempoOne.commands.slice(1, 2)).toEqual(tempoPrefix);
    expect(tempoOne.commands[0]).toEqual({ cmd: 'sound_loop', count: 0, target: 1 });
    expect(tempoOne.commands[2]).toEqual({ cmd: 'sound_loop', count: 0, target: 4 });
    expect(tempoOne.commands.slice(4)).toEqual(normal.channels[0]!.commands.slice(1).map(command => command.target === undefined
      ? command : { ...command, target: command.target + 3 }));
    for (const id of [2, 3]) expect(tempo.channels.find(channel => channel.id === id))
      .toEqual(normal.channels.find(channel => channel.id === id));

    expect(combinedOne.commands.slice(1, 2)).toEqual(combinedPrefix);
    const alternateOne = rivalAlternateStart(normal).channels.find(channel => channel.id === 1)!;
    const alternateEntry = alternateOne.commands[0]!.target!;
    expect(combinedOne.commands[0]).toEqual({ cmd: 'sound_loop', count: 0, target: 1 });
    expect(combinedOne.commands[2]).toEqual({ cmd: 'sound_loop', count: 0, target: alternateEntry + 3 });
    for (const id of [2, 3]) {
      expect(startAndTempo.channels.find(channel => channel.id === id)).toEqual(
        rivalAlternateStart(normal).channels.find(channel => channel.id === id));
    }

    const slow = rig(tempo); slow.update(); expect(slow.music.musicTempo).toBe(100);
    slow.run(4000); expect(slow.music.musicTempo).toBe(100);
    const combined = rig(startAndTempo); combined.update(); expect(combined.music.musicTempo).toBe(100);
    combined.run(4000); expect(combined.music.musicTempo).toBe(100);
    expect(JSON.stringify(normal)).toBe(before);
  });
});

// I2 checkpoint-02: OAK's entrance plays cities1 with CH1's opening tempo 232 (audio/music/cities1.asm's alternate entry).
describe('cities1AlternateTempo (OAK’s entrance, checkpoint-02)', () => {
  it('changes only channel 1’s leading tempo, from 144 to 232, and keeps every other command and channel', () => {
    const normal = musicData('cities1');
    const changed = cities1AlternateTempo(normal);
    expect(changed.channels.map(channel => channel.id)).toEqual(normal.channels.map(channel => channel.id));
    expect(changed.channels[0]!.commands[0]).toEqual({ cmd: 'tempo', value: 232 });
    expect(changed.channels[0]!.commands.slice(1)).toEqual(normal.channels[0]!.commands.slice(1));
    changed.channels.forEach((channel, index) => {
      if (index > 0) expect(channel.commands, `channel ${channel.id}`).toEqual(normal.channels[index]!.commands);
    });
  });

  it('copies rather than mutates: the input stream is unchanged, so the next ordinary cities1 still opens at 144', () => {
    const normal = musicData('cities1');
    const snapshot = structuredClone(normal);
    const changed = cities1AlternateTempo(normal);
    expect(normal).toEqual(snapshot);
    expect(changed.channels[0]!.commands[1]).not.toBe(normal.channels[0]!.commands[1]);
    expect(normal.channels[0]!.commands[0]).toEqual({ cmd: 'tempo', value: 144 });
  });

  it('refuses a channel 1 that does not open with tempo 144, instead of guessing the tempo', () => {
    const normal = musicData('cities1');
    const broken = { channels: normal.channels.map((channel, index) => index === 0
      ? { ...channel, commands: [{ cmd: 'tempo', value: 100 }, ...channel.commands.slice(1)] } : channel) } as typeof normal;
    expect(() => cities1AlternateTempo(broken)).toThrow('cities1 channel 1 must open with tempo 144');
  });
});
