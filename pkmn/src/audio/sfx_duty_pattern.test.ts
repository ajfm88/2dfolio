import { describe, expect, it } from 'vitest';
import { rig, sfxData } from '../test/audio_rig';
import type { SfxData } from './sfx_engine';

// Audio1_duty_cycle_pattern (audio/engine_1.asm:540-555) stores the pattern, its first duty in wChannelDutyCycles
// and BIT_ROTATE_DUTY_CYCLE, for every sound. Each note writes wChannelDutyCycles (the first duty). On frames
// between notes, Audio1_ApplyDutyCyclePattern (:1291-1307) rotates the pattern two bits left and writes its top
// two bits, and the pattern keeps rotating across notes. Audio2_InitSFXVariables (audio/engine_2.asm:272-302)
// zeroes the duty, the pattern and the flag for a new sound. Before this fix the port used the pattern only for
// cries and started every other sound at duty 2.
const duties = (name: string | SfxData, updates: number, ch: 0 | 1, battle = false) => {
  const r = rig();
  const data = typeof name === 'string' ? sfxData(name) : name;
  if (battle) r.sfx.installBattleSfx(data, () => ({ tempo: 0x100, frequency: 0 }));
  else r.sfx.play(data);
  for (let u = 0; u < updates; u++) r.update();
  return r.synth.values(`duty${ch}`);
};

describe('SFX duty cycles and patterns', () => {
  it('a pattern gives each note its first duty and rotates on the frames between notes, across notes', () => {
    const data: SfxData = { channels: [{ id: 6, commands: [
      { cmd: 'duty_cycle_pattern', d0: 3, d1: 0, d2: 2, d3: 1 },
      { cmd: 'square_note', length: 3, volume: 15, fade: 0, frequency: 1792 },
      { cmd: 'square_note', length: 1, volume: 15, fade: 0, frequency: 1792 },
      { cmd: 'sound_ret' },
    ] }] } as SfxData;
    expect(duties(data, 8, 1)).toEqual([[1, 3], [2, 0], [3, 2], [4, 1], [5, 3], [6, 3]]);
  });

  it('Ice Beam (battle_28): one-frame notes never reach a rotation, so CH6 stays at its first duty, 2', () => {
    const ch6 = duties('battle_28', 30, 1, true);
    expect(ch6).toHaveLength(24);
    expect(new Set(ch6.map(([, d]) => d))).toEqual(new Set([2]));
  });

  it('Psybeam rotates CH5 through 2, 2, 0, 1 within an 11-frame note', () => {
    expect(duties('psybeam', 12, 0, true).slice(0, 5).map(([, d]) => d)).toEqual([2, 2, 0, 1, 2]);
  });

  it('a sound with no duty command plays at duty 0: the Faint Thud', () => {
    expect(duties('faint_thud', 3, 0)[0]).toEqual([1, 0]);
  });
});
