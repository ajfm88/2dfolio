/**
 * event_object_movement.ts — 1:1 mirror of decomp `include/event_object_movement.h`
 * (partial: PALSLOT_* + OBJ_EVENT_PAL_TAG_*).
 *
 * Moved in from `engine/field/object-event-graphics-info.ts` (unification batch 17a).
 * Anti-cycle LEAF: the data/object_events (mirrors of the .c's TEXTUAL includes)
 * read these constants at the top level of their tables → they must come from a
 * dependency-free header mirror, not from src/event_object_movement.ts (ESM cycle
 * data ↔ EOM = TDZ). src/event_object_movement.ts re-imports them from here.
 */

// ─── PALSLOT_* (1:1 include/event_object_movement.h:11-26) ───────────────────
// Complete RESERVED scheme 0-11. The object events occupy the fixed OBJ slots
// [0, OBJ_PALSLOT_COUNT); slots 12-15 stay free for field effects /
// interface / WEATHER (decomp comment). The NPCs share 4 palettes
// (npc_1..4) + 4 reflections. The weather (AllocSpritePalette) allocates in [12,16)
// thanks to gReservedSpritePaletteCount = OBJ_PALSLOT_COUNT.
export const PALSLOT_PLAYER = 0;
export const PALSLOT_PLAYER_REFLECTION = 1;
export const PALSLOT_NPC_1 = 2;
export const PALSLOT_NPC_2 = 3;
export const PALSLOT_NPC_3 = 4;
export const PALSLOT_NPC_4 = 5;
export const PALSLOT_NPC_1_REFLECTION = 6;
export const PALSLOT_NPC_2_REFLECTION = 7;
export const PALSLOT_NPC_3_REFLECTION = 8;
export const PALSLOT_NPC_4_REFLECTION = 9;
export const PALSLOT_NPC_SPECIAL = 10;
export const PALSLOT_NPC_SPECIAL_REFLECTION = 11;
export const OBJ_PALSLOT_COUNT = 12;

// ─── OBJ_EVENT_PAL_TAG_* ─────────────────────────────────────────────────────
// ⚠️ Decomp home = `src/event_object_movement.c:435-471` (enum of the .c, not of the .h).
// Housed HERE (header-mirror leaf) by the anti-cycle adaptation above;
// src/event_object_movement.ts (the mirror of the .c) re-exports them.
export const OBJ_EVENT_PAL_TAG_BRENDAN = 0x1100;
export const OBJ_EVENT_PAL_TAG_BRENDAN_REFLECTION = 0x1101;
export const OBJ_EVENT_PAL_TAG_BRIDGE_REFLECTION = 0x1102;
export const OBJ_EVENT_PAL_TAG_NPC_1 = 0x1103;
export const OBJ_EVENT_PAL_TAG_NPC_2 = 0x1104;
export const OBJ_EVENT_PAL_TAG_NPC_3 = 0x1105;
export const OBJ_EVENT_PAL_TAG_NPC_4 = 0x1106;
export const OBJ_EVENT_PAL_TAG_NPC_1_REFLECTION = 0x1107;
export const OBJ_EVENT_PAL_TAG_NPC_2_REFLECTION = 0x1108;
export const OBJ_EVENT_PAL_TAG_NPC_3_REFLECTION = 0x1109;
export const OBJ_EVENT_PAL_TAG_NPC_4_REFLECTION = 0x110A;
export const OBJ_EVENT_PAL_TAG_QUINTY_PLUMP = 0x110B;
export const OBJ_EVENT_PAL_TAG_QUINTY_PLUMP_REFLECTION = 0x110C;
export const OBJ_EVENT_PAL_TAG_TRUCK = 0x110D;
export const OBJ_EVENT_PAL_TAG_VIGOROTH = 0x110E;
export const OBJ_EVENT_PAL_TAG_ZIGZAGOON = 0x110F;
export const OBJ_EVENT_PAL_TAG_MAY = 0x1110;
export const OBJ_EVENT_PAL_TAG_MAY_REFLECTION = 0x1111;
export const OBJ_EVENT_PAL_TAG_MOVING_BOX = 0x1112;
export const OBJ_EVENT_PAL_TAG_CABLE_CAR = 0x1113;
export const OBJ_EVENT_PAL_TAG_SSTIDAL = 0x1114;
export const OBJ_EVENT_PAL_TAG_PLAYER_UNDERWATER = 0x1115;
export const OBJ_EVENT_PAL_TAG_KYOGRE = 0x1116;
export const OBJ_EVENT_PAL_TAG_KYOGRE_REFLECTION = 0x1117;
export const OBJ_EVENT_PAL_TAG_GROUDON = 0x1118;
export const OBJ_EVENT_PAL_TAG_GROUDON_REFLECTION = 0x1119;
export const OBJ_EVENT_PAL_TAG_UNUSED = 0x111A;
export const OBJ_EVENT_PAL_TAG_SUBMARINE_SHADOW = 0x111B;
export const OBJ_EVENT_PAL_TAG_POOCHYENA = 0x111C;
export const OBJ_EVENT_PAL_TAG_RED_LEAF = 0x111D;
export const OBJ_EVENT_PAL_TAG_DEOXYS = 0x111E;
export const OBJ_EVENT_PAL_TAG_BIRTH_ISLAND_STONE = 0x111F;
export const OBJ_EVENT_PAL_TAG_HO_OH = 0x1120;
export const OBJ_EVENT_PAL_TAG_LUGIA = 0x1121;
export const OBJ_EVENT_PAL_TAG_RS_BRENDAN = 0x1122;
export const OBJ_EVENT_PAL_TAG_RS_MAY = 0x1123;
export const OBJ_EVENT_PAL_TAG_NONE = 0x11FF;
