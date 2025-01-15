/**
 * battle/battle-vblank-helpers.ts — RE-EXPORT from the mirror port.
 *
 * The contents (VBlankCB_Battle + HBlankCB_Battle + GetBattleBgTemplateData +
 * SpriteCB_VsLetter* + BufferPartyVsScreenHealth* + battleVBlankState + the
 * globalThis accessors gBattle_BG/WIN/gIntroSlideFlags) were migrated 1:1 to
 * `src/game/battle_main.ts` (mirror port of battle_main.c, slice 1, 2026-06-07).
 *
 * This module stays as a facade for the existing importers (battle_intro.ts mirror game/,
 * reshow-battle-screen.ts) and, through its import of battle_main, triggers the
 * accessor IIFE and exposes it as globalThis __battleVBlankHelpers.
 */

export {
  VBlankCB_Battle,
  HBlankCB_Battle,
  GetBattleBgTemplateData,
  SpriteCB_VsLetterDummy,
  SpriteCB_VsLetter,
  SpriteCB_VsLetterInit,
  BufferPartyVsScreenHealth_AtStart,
  BufferPartyVsScreenHealth_AtEnd,
  battleVBlankState,
} from '../../battle_main';
