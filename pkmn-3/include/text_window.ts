/**
 * include/text_window.ts — 1:1 mirror of `decomp/include/text_window.h`.
 *
 * Re-exports the public API of `src/game/text_window.ts` (= the prototypes of
 * `text_window.h`). The modules that "include text_window.h" import from here.
 */
export {
  WINDOW_FRAMES_COUNT,
  GetWindowFrameTilesPal,
  LoadMessageBoxGfx,
  LoadWindowGfx,
  LoadUserWindowBorderGfx,
  LoadUserWindowBorderGfx_,
  LoadUserWindowBorderGfxOnBg,
  DrawTextBorderOuter,
  DrawTextBorderInner,
  rbox_fill_rectangle,
  GetTextWindowPalette,
  GetOverworldTextboxPalettePtr,
  preloadTextWindowFrames,
} from '../src/text_window';
export type { TilesPal } from '../src/text_window';
