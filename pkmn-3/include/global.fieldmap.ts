/**
 * global.fieldmap.ts — 1:1 mirror of decomp `include/global.fieldmap.h` (partial).
 *
 * `enum Direction` (global.fieldmap.h:308). Moved in from
 * `engine/field/direction-coords.ts` (mirror unification): in the decomp these
 * constants live in the HEADER, not in event_object_movement.c — pure leaf,
 * zero imports, no cycle risk for the constant consumers.
 */

// ─── enum Direction 1:1 decomp (global.fieldmap.h:308) ──────────────────────

export const DIR_NONE      = 0;
export const DIR_SOUTH     = 1;
export const DIR_NORTH     = 2;
export const DIR_WEST      = 3;
export const DIR_EAST      = 4;
export const DIR_SOUTHWEST = 5;
export const DIR_SOUTHEAST = 6;
export const DIR_NORTHWEST = 7;
export const DIR_NORTHEAST = 8;

// ─── PLAYER_AVATAR_FLAG_* (1:1 global.fieldmap.h:288-295) ────────────────────
// 1:1 home of these flags (the decomp header, NOT field_player_avatar.c) — moved in
// here from field_player_avatar.ts:974 (anti-TDZ: LEAF module with no code imports →
// never in an ESM cycle; overworld.ts:1397 consumes them at top level).
// field_player_avatar.ts RE-EXPORTS them (compat for existing importers).
export const PLAYER_AVATAR_FLAG_ON_FOOT      = 1 << 0;
export const PLAYER_AVATAR_FLAG_MACH_BIKE    = 1 << 1;
export const PLAYER_AVATAR_FLAG_ACRO_BIKE    = 1 << 2;
export const PLAYER_AVATAR_FLAG_SURFING      = 1 << 3;
export const PLAYER_AVATAR_FLAG_UNDERWATER   = 1 << 4;
export const PLAYER_AVATAR_FLAG_CONTROLLABLE = 1 << 5;
export const PLAYER_AVATAR_FLAG_FORCED_MOVE  = 1 << 6;
export const PLAYER_AVATAR_FLAG_DASH         = 1 << 7;

// ─── struct ObjectEventGraphicsInfo (1:1 global.fieldmap.h:257-275) ──────────
// Moved in from engine/field/object-event-graphics-info.ts (unification batch 17a).

import type { OamData } from './gba/types';
import type { SpriteFrameImage } from './sprite';

/** 1:1 decomp `struct ObjectEventGraphicsInfo` (global.fieldmap.h:257-275).
 *  One instance per graphicsId (the ~245 records of
 *  src/data/object_events/object_event_graphics_info.ts). Referenced via
 *  `gObjectEventGraphicsInfoPointers[graphicsId]`, lookup
 *  `GetObjectEventGraphicsInfo(graphicsId)` (event_object_movement.ts). */
export interface ObjectEventGraphicsInfo {
  /*0x00*/ tileTag: number;            // u16, usually TAG_NONE (= 0xFFFF)
  /*0x02*/ paletteTag: number;         // u16, OBJ_EVENT_PAL_TAG_*
  /*0x04*/ reflectionPaletteTag: number;  // u16
  /*0x06*/ size: number;               // u16 — bytes per frame (= overworld_frame size)
  /*0x08*/ width: number;              // s16 — pixels (16, 32, 48, 64)
  /*0x0A*/ height: number;             // s16 — pixels
  /*0x0C*/ paletteSlot: number;        // u8:4 — 0..15, PALSLOT_*
           shadowSize: number;         // u8:2 — 0..3, SHADOW_SIZE_*
           inanimate: 0 | 1;           // u8:1
           disableReflectionPaletteLoad: 0 | 1;  // u8:1
  /*0x0D*/ tracks: number;             // u8 — TRACKS_*
  /*0x10*/ oam: OamData;               // struct OamData *
  /*0x14*/ subspriteTables: unknown[] | null;   // struct SubspriteTable *
  /*0x18*/ anims: unknown[] | null;             // union AnimCmd *const *
  /*0x1C*/ images: SpriteFrameImage[];          // struct SpriteFrameImage *
  /*0x20*/ affineAnims: unknown[] | null;       // union AffineAnimCmd *const *
}
