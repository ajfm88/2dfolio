// audio/alternate_tempo.asm Music_RivalAlternateStart overwrites CH1/2/3 entry pointers.
// The committed decoded stream already contains the alternate entry and its main-loop jump.
import type { MusicCommand, MusicData } from './music_engine';

/** The rival's alternate starts, and Cities 1's alternate tempo (ChampionsRoom's OAK scene, cities1AlternateTempo below). */
export type MusicStart = 'rivalAlternate' | 'rivalAlternateTempo' | 'rivalAlternateStartAndTempo' | 'cities1AlternateTempo';

const note = (pitch: number, length: number): MusicCommand => ({ cmd: 'note', pitch, length });
const rest = (length: number): MusicCommand => ({ cmd: 'rest', length });
const octave = (value: number): MusicCommand => ({ cmd: 'octave', value });
const prefixes: Record<number, MusicCommand[]> = {
  1: [{ cmd: 'tempo', value: 112 }, { cmd: 'volume', left: 7, right: 7 }, { cmd: 'duty_cycle', value: 3 },
    { cmd: 'vibrato', delay: 6, depth: 3, rate: 4 }, { cmd: 'toggle_perfect_pitch' },
    { cmd: 'note_type', speed: 12, volume: 11, fade: 3 }, octave(3),
    note(2, 1), rest(3), note(2, 1), rest(5), note(9, 2), note(7, 2), note(9, 2)],
  2: [{ cmd: 'duty_cycle', value: 3 }, { cmd: 'vibrato', delay: 10, depth: 2, rate: 6 },
    { cmd: 'note_type', speed: 12, volume: 12, fade: 7 }, octave(3),
    note(7, 1), rest(3), note(7, 1), rest(3), note(2, 1), rest(1), octave(4), note(2, 2), note(5, 2), note(6, 2)],
  3: [{ cmd: 'note_type', speed: 12, volume: 1, fade: 4 }, octave(4),
    note(7, 1), rest(3), note(7, 1), rest(3), note(7, 1), rest(1),
    note(7, 1), rest(1), note(7, 1), rest(1), note(7, 1), rest(1)],
};

function findEntry(channel: MusicData['channels'][number], prefix: MusicCommand[]): number {
  // Source-matched prefixes locate entrypoints in the extraction, not replacement music.
  const entries = channel.commands.flatMap((_, i) => prefix.every((command, j) =>
    JSON.stringify(channel.commands[i + j]) === JSON.stringify(command)) ? [i] : []);
  if (entries.length !== 1) throw new Error(`rival channel ${channel.id} alternate entry is ambiguous or missing`);
  return entries[0]!;
}

function shiftedCommands(channel: MusicData['channels'][number], offset: number): MusicCommand[] {
  return channel.commands.map(command => command.target === undefined ? { ...command }
    : { ...command, target: command.target + offset });
}

function jumpToEntry(channel: MusicData['channels'][number], entry: number): MusicData['channels'][number] {
  // An instantaneous interpreter jump models Audio1_OverwriteChannelPointer, without an engine change.
  return { id: channel.id, commands: [
    { cmd: 'sound_loop', count: 0, target: entry + 1 },
    ...shiftedCommands(channel, 1),
  ] };
}

export function rivalAlternateStart(data: MusicData): MusicData {
  return { channels: data.channels.map(channel => {
    const prefix = prefixes[channel.id];
    if (!prefix) throw new Error(`unexpected rival music channel ${channel.id}`);
    return jumpToEntry(channel, findEntry(channel, prefix));
  }) };
}

/** Music_RivalAlternateTempo replaces only CH1 with tempo 100 and the normal body. */
export function rivalAlternateTempo(data: MusicData): MusicData {
  return { channels: data.channels.map(channel => {
    if (channel.id !== 1) return { id: channel.id, commands: channel.commands.map(command => ({ ...command })) };
    // The source routine points CH1 at tempo 100, then loops behind tempo 112 to the normal body.
    // The committed stream's normal body is immediately after its leading tempo command.
    const body = 1;
    return { id: channel.id, commands: [
      { cmd: 'sound_loop', count: 0, target: 1 },
      { cmd: 'tempo', value: 100 },
      { cmd: 'sound_loop', count: 0, target: body + 3 },
      ...shiftedCommands(channel, 3),
    ] };
  }) };
}

/** Music_RivalAlternateStartAndTempo uses the alternate starts on all channels, with CH1 at 100. */
export function rivalAlternateStartAndTempo(data: MusicData): MusicData {
  return { channels: data.channels.map(channel => {
    const prefix = prefixes[channel.id];
    if (!prefix) throw new Error(`unexpected rival music channel ${channel.id}`);
    if (channel.id !== 1) return jumpToEntry(channel, findEntry(channel, prefix));
    const entry = findEntry(channel, prefix);
    // Skip the alternate entry's tempo 112 and enter its body after the synthetic tempo 100.
    return { id: channel.id, commands: [
      { cmd: 'sound_loop', count: 0, target: 1 },
      { cmd: 'tempo', value: 100 },
      { cmd: 'sound_loop', count: 0, target: entry + 4 },
      ...shiftedCommands(channel, 3),
    ] };
  }) };
}

/**
 * Music_Cities1AlternateTempo (audio/alternate_tempo.asm): CH1 points at Music_Cities1_Ch1_AlternateTempo, which is
 * `tempo 232` and then a jump into the normal body (audio/music/cities1.asm). The committed stream opens CH1 with the
 * normal `tempo 144` and then the same body, so only that leading command changes. Every command is copied: the
 * cached stream is the ordinary cities1 song, which the next PlayMusic must still play.
 */
export function cities1AlternateTempo(data: MusicData): MusicData {
  return { channels: data.channels.map(channel => {
    const commands = channel.commands.map(command => ({ ...command }));
    if (channel.id === 1) {
      const first = commands[0];
      if (!first || first.cmd !== 'tempo' || first.value !== 144) {
        throw new Error('cities1 channel 1 must open with tempo 144');
      }
      commands[0] = { ...first, value: 232 };
    }
    return { id: channel.id, commands };
  }) };
}
