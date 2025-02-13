/**
 * base_oam.ts — STRICT 1:1 port of decomp `base_oam.h`.
 *
 * Sole source of truth (= NEVER diverge):
 *   refs/pokeemeraude/src/data/object_events/base_oam.h
 *
 * The 8 templates `gObjectEventBaseOam_*` (struct OamData const). The decomp references
 * them via `graphicsInfo->oam`; in CreateSprite `sprite->oam = *template->oam`
 * (= struct copy in C). Our port must do the same (= shallow copy, not share
 * the reference).
 *
 * `struct OamData` + ST_OAM_SQUARE/H_RECTANGLE/V_RECTANGLE = include/gba/types.ts
 * (= their true decomp home, include/gba/types.h).
 */

import { type OamData, ST_OAM_SQUARE, ST_OAM_H_RECTANGLE, ST_OAM_V_RECTANGLE } from '../../../include/gba/types';

/** Default values for the fields not explicitly initialized in base_oam.h.
 *  1:1 STRICT C aggregate init: every field not listed in `{ .shape = ..., .size
 *  = ..., .priority = ... }` is zero-initialized. */
const _BASE_DEFAULTS = {
  y: 0,
  affineMode: 0 as 0 | 1 | 2 | 3,    // ST_OAM_AFFINE_OFF
  objMode: 0 as 0 | 1 | 2,           // ST_OAM_OBJ_NORMAL
  mosaic: 0 as 0 | 1,
  bpp: 0 as 0 | 1,                   // ST_OAM_4BPP
  x: 0,
  matrixNum: 0,
  tileNum: 0,
  paletteNum: 0,
  affineParam: 0,
} as const;

/** 1:1 decomp `gObjectEventBaseOam_8x8` (base_oam.h:1-5). */
export const gObjectEventBaseOam_8x8: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_SQUARE,    // SPRITE_SHAPE(8x8) = 0
  size: 0,                 // SPRITE_SIZE(8x8) = 0
  priority: 2,
});

/** 1:1 decomp `gObjectEventBaseOam_16x8` (base_oam.h:7-11). */
export const gObjectEventBaseOam_16x8: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_H_RECTANGLE,  // SPRITE_SHAPE(16x8) = 1
  size: 0,                    // SPRITE_SIZE(16x8) = 0
  priority: 2,
});

/** 1:1 decomp `gObjectEventBaseOam_16x16` (base_oam.h:13-17). */
export const gObjectEventBaseOam_16x16: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_SQUARE,    // SPRITE_SHAPE(16x16) = 0
  size: 1,                 // SPRITE_SIZE(16x16) = 1
  priority: 2,
});

/** 1:1 decomp `gObjectEventBaseOam_32x8` (base_oam.h:19-23). */
export const gObjectEventBaseOam_32x8: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_H_RECTANGLE,  // SPRITE_SHAPE(32x8) = 1
  size: 1,                    // SPRITE_SIZE(32x8) = 1
  priority: 2,
});

/** 1:1 decomp `gObjectEventBaseOam_64x32` (base_oam.h:25-29). */
export const gObjectEventBaseOam_64x32: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_H_RECTANGLE,  // SPRITE_SHAPE(64x32) = 1
  size: 3,                    // SPRITE_SIZE(64x32) = 3
  priority: 2,
});

/** 1:1 decomp `gObjectEventBaseOam_16x32` (base_oam.h:31-35).
 *  USED BY: MOM + most NPC people 16x32 (= sprite walking 16×32). */
export const gObjectEventBaseOam_16x32: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_V_RECTANGLE,  // SPRITE_SHAPE(16x32) = 2
  size: 2,                    // SPRITE_SIZE(16x32) = 2
  priority: 2,
});

/** 1:1 decomp `gObjectEventBaseOam_32x32` (base_oam.h:37-41).
 *  USED BY: Vigoroth carrying box, Latios, Latias, Pokémon sprites 32x32. */
export const gObjectEventBaseOam_32x32: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_SQUARE,    // SPRITE_SHAPE(32x32) = 0
  size: 2,                 // SPRITE_SIZE(32x32) = 2
  priority: 2,
});

/** 1:1 decomp `gObjectEventBaseOam_64x64` (base_oam.h:43-47).
 *  USED BY: Truck (= 48x48 uses subspriteTables, but the base sprite is
 *  sometimes a 64x64 OamData primary). */
export const gObjectEventBaseOam_64x64: Readonly<OamData> = Object.freeze({
  ..._BASE_DEFAULTS,
  shape: ST_OAM_SQUARE,    // SPRITE_SHAPE(64x64) = 0
  size: 3,                 // SPRITE_SIZE(64x64) = 3
  priority: 2,
});
