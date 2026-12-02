// home/fade.asm's GBFadeOutToBlack and GBFadeInFromBlack (B1 checkpoint-06b). Pins the palette triples and the frame map.
import { describe, expect, it } from 'vitest';
import { FADE_TO_BLACK, GB_FADE_FRAMES, GB_FADE_STEP_FRAMES, gbFadeTriple } from './gb_fade';

describe('the GB palette fade (home/fade.asm)', () => {
  it('FadePal4, FadePal3, FadePal2, FadePal1 as [rBGP, rOBP0, rOBP1] (each `dc` row packs four shades)', () => {
    expect(FADE_TO_BLACK).toEqual([
      [0xe4, 0xd0, 0xe0], // FadePal4: the normal overworld palette
      [0xf9, 0xe4, 0xe4], // FadePal3
      [0xfe, 0xfe, 0xf8], // FadePal2
      [0xff, 0xff, 0xff], // FadePal1: black
    ]);
  });

  it('four palettes, each held for DelayFrames(8): 32 frames', () => {
    expect([GB_FADE_STEP_FRAMES, GB_FADE_FRAMES]).toEqual([8, 32]);
  });

  it('GBFadeOutToBlack sets FadePal4 first and FadePal1 last, eight frames each', () => {
    const outs = Array.from({ length: GB_FADE_FRAMES }, (_, e) => gbFadeTriple('out', e));
    expect(outs.slice(0, 8).every(t => t === FADE_TO_BLACK[0])).toBe(true);
    expect(outs.slice(8, 16).every(t => t === FADE_TO_BLACK[1])).toBe(true);
    expect(outs.slice(16, 24).every(t => t === FADE_TO_BLACK[2])).toBe(true);
    expect(outs.slice(24, 32).every(t => t === FADE_TO_BLACK[3])).toBe(true);
    expect(outs[31]).toEqual([0xff, 0xff, 0xff]);
  });

  it('GBFadeInFromBlack starts on FadePal1 (black) and ends on FadePal4 (normal)', () => {
    const ins = Array.from({ length: GB_FADE_FRAMES }, (_, e) => gbFadeTriple('in', e));
    expect(ins[0]).toEqual([0xff, 0xff, 0xff]);
    expect(ins.slice(0, 8).every(t => t === FADE_TO_BLACK[3])).toBe(true);
    expect(ins.slice(8, 16).every(t => t === FADE_TO_BLACK[2])).toBe(true);
    expect(ins.slice(16, 24).every(t => t === FADE_TO_BLACK[1])).toBe(true);
    expect(ins[31]).toEqual([0xe4, 0xd0, 0xe0]);
  });

  it('the in and out fades are mirror images, so a fade-in after a fade-out starts where it stopped', () => {
    for (let e = 0; e < GB_FADE_FRAMES; e++) {
      expect(gbFadeTriple('in', e)).toEqual(gbFadeTriple('out', GB_FADE_FRAMES - 1 - e));
    }
  });
});
