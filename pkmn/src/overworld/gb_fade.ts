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

/** FadePal6, FadePal7 and FadePal8 (GBFadeOutToWhite, home/fade.asm:29-46). */
export const FADE_TO_WHITE: readonly GbPaletteTriple[] = [
  [0x90, 0x80, 0x90],
  [0x40, 0x40, 0x40],
  [0x00, 0x00, 0x00],
];

/** FadePal7, FadePal6 and FadePal5 (GBFadeInFromWhite, home/fade.asm:54-70). */
export const FADE_FROM_WHITE: readonly GbPaletteTriple[] = [
  [0x40, 0x40, 0x40],
  [0x90, 0x80, 0x90],
  [0xe4, 0xd0, 0xe0],
];

/** Each palette is held for DelayFrames(8), and the fade runs four of them: 32 frames in all. */
export const GB_FADE_STEP_FRAMES = 8;
export const GB_FADE_FRAMES = GB_FADE_STEP_FRAMES * FADE_TO_BLACK.length;
export const GB_FADE_WHITE_FRAMES = GB_FADE_STEP_FRAMES * FADE_TO_WHITE.length;

export function gbFadeFrames(palette: 'black' | 'white' = 'black'): number {
  return palette === 'black' ? GB_FADE_FRAMES : GB_FADE_WHITE_FRAMES;
}

/**
 * The palette on screen `elapsed` frames into a fade. GBFadeOutToBlack walks FadePal4 → FadePal1; GBFadeInFromBlack
 * walks FadePal1 → FadePal4 (its FadePal1 is the first palette it sets).
 */
export function gbFadeTriple(direction: 'out' | 'in', elapsed: number, palette: 'black' | 'white' = 'black'): GbPaletteTriple {
  const steps = palette === 'white'
    ? direction === 'out' ? FADE_TO_WHITE : FADE_FROM_WHITE
    : direction === 'out' ? FADE_TO_BLACK : [...FADE_TO_BLACK].reverse();
  const step = Math.min(steps.length - 1, Math.floor(elapsed / GB_FADE_STEP_FRAMES));
  return steps[step];
}
