// home/fade.asm's GBFadeOutToBlack and GBFadeInFromBlack (B1 checkpoint-06b, notes/151-b1-plan.md §40.5).
// Both write the palettes FadePal4..FadePal1 (or back) as [rBGP, rOBP0, rOBP1], each set followed by DelayFrames 8.
// The blackout (main.ts's HandleBlackOut) uses the same four triples in the same order, so both read this table.

export type GbPaletteTriple = readonly [number, number, number];

/** FadePal4, FadePal3, FadePal2, FadePal1 (home/fade.asm:49-74), packed as the `dc` shade rows encode them. */
export const FADE_TO_BLACK: readonly GbPaletteTriple[] = [
  [0xe4, 0xd0, 0xe0],
  [0xf9, 0xe4, 0xe4],
  [0xfe, 0xfe, 0xf8],
  [0xff, 0xff, 0xff],
];

/** Each palette is held for DelayFrames(8), and the fade runs four of them: 32 frames in all. */
export const GB_FADE_STEP_FRAMES = 8;
export const GB_FADE_FRAMES = GB_FADE_STEP_FRAMES * FADE_TO_BLACK.length;

/**
 * The palette on screen `elapsed` frames into a fade. GBFadeOutToBlack walks FadePal4 → FadePal1; GBFadeInFromBlack
 * walks FadePal1 → FadePal4 (its FadePal1 is the first palette it sets).
 */
export function gbFadeTriple(direction: 'out' | 'in', elapsed: number): GbPaletteTriple {
  const step = Math.min(FADE_TO_BLACK.length - 1, Math.floor(elapsed / GB_FADE_STEP_FRAMES));
  return FADE_TO_BLACK[direction === 'out' ? step : FADE_TO_BLACK.length - 1 - step];
}
