import { beforeEach, describe, expect, it } from 'vitest';
import { rig, sfxData } from '../test/audio_rig';
import { BattleAudio } from '../battle/battle_audio';
import { soundFinished } from './sound_wait';
import { sfxModifierState } from './sfx_modifiers';
import { setLowHealthAlarm, setLowHealthChannel5 } from './low_health_alarm';

// SFX_Battle_36 (audio/sfx/battle_36.asm), Hyper Beam's sound. Ch6 ends with
// `sound_loop 12, SFX_Battle_36_Ch5.loop1`: it jumps into Ch5's two-note warble with its own loop counter.
// The counter is 1 at PlaySound and was raised to 2 by that jump, so Ch6 plays the warble 11 more times
// (audio/engine_2.asm sound_loop), then Ch5's held note and sound_ret.
// Ch5: 11 × 3 + 12 × (3 + 3) + 16 = 121 frames. Ch6: 13 × 3 + 11 × (3 + 3) + 16 = 121. Ch8: 26 × (2 + 2) = 104.
// HYPER_BEAM's tempo modifier is $80, so battle SFX run at $80 + $80 = $100 (normal) tempo.
describe('Hyper Beam sound (SFX_Battle_36)', () => {
  beforeEach(() => { setLowHealthChannel5(0); setLowHealthAlarm(0); });

  it('ends all three channels on the cartridge frame counts; Ch6 does not replay its own opening', () => {
    const r = rig();
    const audio = new BattleAudio(r.sfx, r.music);
    Object.assign(sfxModifierState, { frequency: 0, tempo: 0x80, savedVolume: 0 });
    expect(audio.play({ id: 0xcc, data: sfxData('battle_36') })).toBe(true);
    const lastFrame: Record<number, number> = {};
    let frames = 0;
    for (; frames < 1000 && !soundFinished(r.sfx, r.music, 0); frames++) {
      for (const channel of [5, 6, 8]) if (audio.channelId(channel) !== 0) lastFrame[channel] = frames;
      r.update();
    }
    // A channel's ID is set on frames 0 … length − 1; its sound_ret runs on the update of frame length − 1.
    expect(lastFrame).toEqual({ 5: 121, 6: 121, 8: 104 });
    expect(frames).toBe(122);
  });

  it('appends Ch5 .loop1 to Ch6 in the extracted data and points the loop there', () => {
    const ch6 = sfxData('battle_36').channels.find(channel => channel.id === 6)!.commands;
    const loop = ch6.find(command => command.cmd === 'sound_loop')!;
    expect(loop).toMatchObject({ count: 12 });
    expect(ch6.slice(loop.target!)).toEqual([
      { cmd: 'square_note', length: 2, volume: 15, fade: 1, frequency: 1792 },
      { cmd: 'square_note', length: 2, volume: 15, fade: 1, frequency: 2016 },
      { cmd: 'sound_loop', count: 12, target: loop.target },
      { cmd: 'square_note', length: 15, volume: 15, fade: 1, frequency: 1792 },
      { cmd: 'sound_ret' },
    ]);
  });
});
