/**
 * harness/m4a/audio-log.ts — log of audio events (live diagnostics).
 *
 * Ring buffer of 64 timestamped events, fed by the native engine
 * (starts, resume/suspend, fallback clock), the multi-instance arbiter
 * (mute/unmute + claims) and the output stage (arbiterGain). Consumed by the
 * "Audio" devtools panel (dev-audio-tools) and `__m4aLog()` in the console.
 *
 * Goal: when the user says "no more sound", the CAUSE is in this log
 * (who muted, when, why) instead of blind guesses.
 */

export interface AudioLogEntry {
  at: number; // performance.now()
  wall: string; // HH:MM:SS.mmm readable
  event: string;
  detail?: string;
}

const _log: AudioLogEntry[] = [];
const MAX = 64;

export function logAudio(event: string, detail?: string): void {
  const d = new Date();
  const wall = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`;
  _log.push({ at: performance.now(), wall, event, detail });
  if (_log.length > MAX) _log.shift();
}

export function getAudioLog(): ReadonlyArray<AudioLogEntry> {
  return _log;
}

// Console : __m4aLog() → readable table.
(globalThis as Record<string, unknown>).__m4aLog = () => {
  for (const e of _log) console.log(`${e.wall}  ${e.event}${e.detail ? ` — ${e.detail}` : ''}`);
  return `${_log.length} events`;
};
