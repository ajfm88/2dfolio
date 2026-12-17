// home/fade.asm's GBFadeOutToBlack and GBFadeInFromBlack (B1 checkpoint-06b). Pins the palette triples and the frame map.
import { describe, expect, it } from 'vitest';
import { FADE_FROM_WHITE, FADE_TO_BLACK, FADE_TO_WHITE, GB_FADE_FRAMES, GB_FADE_STEP_FRAMES,
  GB_FADE_WHITE_FRAMES, gbFadeFrames, gbFadeTriple } from './gb_fade';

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

  it('GBFadeOutToWhite and GBFadeInFromWhite hold each of their three source palettes for eight frames', () => {
    expect([GB_FADE_WHITE_FRAMES, gbFadeFrames('white')]).toEqual([24, 24]);
    expect(FADE_TO_WHITE).toEqual([[0x90, 0x80, 0x90], [0x40, 0x40, 0x40], [0x00, 0x00, 0x00]]);
    expect(FADE_FROM_WHITE).toEqual([[0x40, 0x40, 0x40], [0x90, 0x80, 0x90], [0xe4, 0xd0, 0xe0]]);
    for (const [direction, triples] of [['out', FADE_TO_WHITE], ['in', FADE_FROM_WHITE]] as const) {
      const drawn = Array.from({ length: gbFadeFrames('white') }, (_, frame) => gbFadeTriple(direction, frame, 'white'));
      for (let step = 0; step < triples.length; step++) {
        expect(drawn.slice(step * 8, step * 8 + 8)).toEqual(Array(8).fill(triples[step]));
      }
    }
  });
});
