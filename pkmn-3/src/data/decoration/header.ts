/**
 * @strings-ignore-file: DATA table gDecorations[] (decoration names/descriptions)
 *   transcribed 1:1 from src/data/decoration/header.h — it is decomp DATA
 *   (gDecorations[].name), NOT gText. Faithful inline, like the decomp.
 *
 * decoration-data.ts — STRICT 1:1 port of the table `gDecorations[]` (= 121 entries
 * in `src/data/decoration/header.h` of the decomp).
 *
 * Source of truth (= EXACT 1:1):
 *   - `refs/pokeemerald/src/data/decoration/header.h` (1454l)
 *   - `refs/pokeemerald/src/data/decoration/description.h` (573l)
 *   - `refs/pokeemerald/include/decoration.h`:
 *       `struct Decoration { u8 id; u8 name[16]; u8 permission; u8 shape;
 *                            u8 category; u16 price; const u8 *description;
 *                            const u16 *tiles; };`
 *   - `refs/pokeemerald/include/constants/decorations.h`
 *
 * Layout 1:1:
 *   - 121 entries indexed DECOR_NONE..DECOR_REGISTEEL_DOLL (= 0..120).
 *   - DECOR_NONE shares the payload of DECOR_SMALL_DESK (= intentional 1:1
 *     decomp, header.h:3-13).
 *   - `name`: retrieved dynamically via `getString('DecorDesc_*')` → no, the
 *     name is PORTED INLINE from `header.h` (= each entry has its text
 *     `_("SMALL DESK")` etc.). The name is not in strings.json gText_*.
 *   - `description`: pointer → resolved via `getString('DecorDesc_<KEY>')` at the
 *     access site (= the 120 strings are already in
 *     `public/decomp/em/strings.json` under the key `DecorDesc_*`). Stored here
 *     as a string identifier (= strings.json key, e.g. `"DecorDesc_SMALL_DESK"`).
 *     For DECOR_NONE: points to `DecorDesc_SMALL_DESK` (1:1 decomp).
 *   - `tiles`: pointer u16* → stored as a string identifier
 *     (e.g. `"DecorGfx_SMALL_DESK"`). Future resolution once `tiles.h` is
 *     ported as assets. For now: null-friendly STUB via string ID.
 *
 * Consumers (real):
 *   - `decoration-inventory.ts`: `.category` (= used by CheckHasDecoration,
 *     DecorationAdd, DecorationCheckSpace, DecorationRemove).
 *   - `decoration.ts` (future port): `.name`, `.description`, `.shape`,
 *     `.permission`, `.price`, `.tiles`, `.id`.
 *   - `trader.c`, `shop.c`, `tv.c`, `scrcmd.c` (future ports): same.
 *
 * Honest debt:
 *   - `tiles`: string identifier only. When `src/data/decoration/tiles.h`
 *     is ported (= asset workstream), replace the type `string` with `Uint16Array`
 *     / `number[]` and resolve via lookup map.
 *   - 1:1 TODO: port the `DecorGfx_*` arrays (`tiles.h:643l`) to binary assets.
 */

import {
  DECOR_NONE,
  DECOR_SMALL_DESK,
  DECOR_POKEMON_DESK,
  DECOR_HEAVY_DESK,
  DECOR_RAGGED_DESK,
  DECOR_COMFORT_DESK,
  DECOR_PRETTY_DESK,
  DECOR_BRICK_DESK,
  DECOR_CAMP_DESK,
  DECOR_HARD_DESK,
  DECOR_SMALL_CHAIR,
  DECOR_POKEMON_CHAIR,
  DECOR_HEAVY_CHAIR,
  DECOR_PRETTY_CHAIR,
  DECOR_COMFORT_CHAIR,
  DECOR_RAGGED_CHAIR,
  DECOR_BRICK_CHAIR,
  DECOR_CAMP_CHAIR,
  DECOR_HARD_CHAIR,
  DECOR_RED_PLANT,
  DECOR_TROPICAL_PLANT,
  DECOR_PRETTY_FLOWERS,
  DECOR_COLORFUL_PLANT,
  DECOR_BIG_PLANT,
  DECOR_GORGEOUS_PLANT,
  DECOR_RED_BRICK,
  DECOR_YELLOW_BRICK,
  DECOR_BLUE_BRICK,
  DECOR_RED_BALLOON,
  DECOR_BLUE_BALLOON,
  DECOR_YELLOW_BALLOON,
  DECOR_RED_TENT,
  DECOR_BLUE_TENT,
  DECOR_SOLID_BOARD,
  DECOR_SLIDE,
  DECOR_FENCE_LENGTH,
  DECOR_FENCE_WIDTH,
  DECOR_TIRE,
  DECOR_STAND,
  DECOR_MUD_BALL,
  DECOR_BREAKABLE_DOOR,
  DECOR_SAND_ORNAMENT,
  DECOR_SILVER_SHIELD,
  DECOR_GOLD_SHIELD,
  DECOR_GLASS_ORNAMENT,
  DECOR_TV,
  DECOR_ROUND_TV,
  DECOR_CUTE_TV,
  DECOR_GLITTER_MAT,
  DECOR_JUMP_MAT,
  DECOR_SPIN_MAT,
  DECOR_C_LOW_NOTE_MAT,
  DECOR_D_NOTE_MAT,
  DECOR_E_NOTE_MAT,
  DECOR_F_NOTE_MAT,
  DECOR_G_NOTE_MAT,
  DECOR_A_NOTE_MAT,
  DECOR_B_NOTE_MAT,
  DECOR_C_HIGH_NOTE_MAT,
  DECOR_SURF_MAT,
  DECOR_THUNDER_MAT,
  DECOR_FIRE_BLAST_MAT,
  DECOR_POWDER_SNOW_MAT,
  DECOR_ATTRACT_MAT,
  DECOR_FISSURE_MAT,
  DECOR_SPIKES_MAT,
  DECOR_BALL_POSTER,
  DECOR_GREEN_POSTER,
  DECOR_RED_POSTER,
  DECOR_BLUE_POSTER,
  DECOR_CUTE_POSTER,
  DECOR_PIKA_POSTER,
  DECOR_LONG_POSTER,
  DECOR_SEA_POSTER,
  DECOR_SKY_POSTER,
  DECOR_KISS_POSTER,
  DECOR_PICHU_DOLL,
  DECOR_PIKACHU_DOLL,
  DECOR_MARILL_DOLL,
  DECOR_TOGEPI_DOLL,
  DECOR_CYNDAQUIL_DOLL,
  DECOR_CHIKORITA_DOLL,
  DECOR_TOTODILE_DOLL,
  DECOR_JIGGLYPUFF_DOLL,
  DECOR_MEOWTH_DOLL,
  DECOR_CLEFAIRY_DOLL,
  DECOR_DITTO_DOLL,
  DECOR_SMOOCHUM_DOLL,
  DECOR_TREECKO_DOLL,
  DECOR_TORCHIC_DOLL,
  DECOR_MUDKIP_DOLL,
  DECOR_DUSKULL_DOLL,
  DECOR_WYNAUT_DOLL,
  DECOR_BALTOY_DOLL,
  DECOR_KECLEON_DOLL,
  DECOR_AZURILL_DOLL,
  DECOR_SKITTY_DOLL,
  DECOR_SWABLU_DOLL,
  DECOR_GULPIN_DOLL,
  DECOR_LOTAD_DOLL,
  DECOR_SEEDOT_DOLL,
  DECOR_PIKA_CUSHION,
  DECOR_ROUND_CUSHION,
  DECOR_KISS_CUSHION,
  DECOR_ZIGZAG_CUSHION,
  DECOR_SPIN_CUSHION,
  DECOR_DIAMOND_CUSHION,
  DECOR_BALL_CUSHION,
  DECOR_GRASS_CUSHION,
  DECOR_FIRE_CUSHION,
  DECOR_WATER_CUSHION,
  DECOR_SNORLAX_DOLL,
  DECOR_RHYDON_DOLL,
  DECOR_LAPRAS_DOLL,
  DECOR_VENUSAUR_DOLL,
  DECOR_CHARIZARD_DOLL,
  DECOR_BLASTOISE_DOLL,
  DECOR_WAILMER_DOLL,
  DECOR_REGIROCK_DOLL,
  DECOR_REGICE_DOLL,
  DECOR_REGISTEEL_DOLL,
} from '../../../include/constants/decorations';
import {
  ENUM_DecorationPermission,
  ENUM_DecorationShape,
  ENUM_DecorationCategory,
} from '../../../include/decoration';

// ─── 1:1 decomp `enum DecorationPermission` (decoration.h:4-14) ──────────────
const DECORPERM_SOLID_FLOOR  = ENUM_DecorationPermission.DECORPERM_SOLID_FLOOR;  // 0
const DECORPERM_PASS_FLOOR   = ENUM_DecorationPermission.DECORPERM_PASS_FLOOR;   // 1
const DECORPERM_BEHIND_FLOOR = ENUM_DecorationPermission.DECORPERM_BEHIND_FLOOR; // 2
const DECORPERM_NA_WALL      = ENUM_DecorationPermission.DECORPERM_NA_WALL;      // 3
const DECORPERM_SPRITE       = ENUM_DecorationPermission.DECORPERM_SPRITE;       // 4

// ─── 1:1 decomp `enum DecorationShape` (decoration.h:16-28) ──────────────────
const DECORSHAPE_1x1 = ENUM_DecorationShape.DECORSHAPE_1x1; // 0
const DECORSHAPE_2x1 = ENUM_DecorationShape.DECORSHAPE_2x1; // 1
// DECORSHAPE_3x1 = 2 (unused)
const DECORSHAPE_4x2 = ENUM_DecorationShape.DECORSHAPE_4x2; // 3
const DECORSHAPE_2x2 = ENUM_DecorationShape.DECORSHAPE_2x2; // 4
const DECORSHAPE_1x2 = ENUM_DecorationShape.DECORSHAPE_1x2; // 5
// DECORSHAPE_1x3 = 6 (unused)
const DECORSHAPE_2x4 = ENUM_DecorationShape.DECORSHAPE_2x4; // 7
const DECORSHAPE_3x3 = ENUM_DecorationShape.DECORSHAPE_3x3; // 8
const DECORSHAPE_3x2 = ENUM_DecorationShape.DECORSHAPE_3x2; // 9

// ─── 1:1 decomp `enum DecorationCategory` (decoration.h:30-41) ───────────────
const DECORCAT_DESK     = ENUM_DecorationCategory.DECORCAT_DESK;     // 0
const DECORCAT_CHAIR    = ENUM_DecorationCategory.DECORCAT_CHAIR;    // 1
const DECORCAT_PLANT    = ENUM_DecorationCategory.DECORCAT_PLANT;    // 2
const DECORCAT_ORNAMENT = ENUM_DecorationCategory.DECORCAT_ORNAMENT; // 3
const DECORCAT_MAT      = ENUM_DecorationCategory.DECORCAT_MAT;      // 4
const DECORCAT_POSTER   = ENUM_DecorationCategory.DECORCAT_POSTER;   // 5
const DECORCAT_DOLL     = ENUM_DecorationCategory.DECORCAT_DOLL;     // 6
const DECORCAT_CUSHION  = ENUM_DecorationCategory.DECORCAT_CUSHION;  // 7

// ─── 1:1 decomp `struct Decoration` (decoration.h:43-53) ─────────────────────
//
// `description` and `tiles` are pointers in C; in TS we store string
// identifiers that are resolvable at runtime.
//
//   description: strings.json key (= e.g. `"DecorDesc_SMALL_DESK"`). Lookup via
//     `getString(decor.description)`. All 120 keys are present in
//     `public/decomp/em/strings.json`.
//   tiles: asset key (= e.g. `"DecorGfx_SMALL_DESK"`). STUB; future resolution
//     once `src/data/decoration/tiles.h` is ported to binaries.

/** 1:1 decomp `struct Decoration`. */
export interface Decoration {
  /** `u8 id;` (= index in gDecorations[]). */
  id: number;
  /** `u8 name[16];` Direct English text (= 1:1 decomp `_("...")`). */
  name: string;
  /** `u8 permission;` (= DECORPERM_*). */
  permission: number;
  /** `u8 shape;` (= DECORSHAPE_*). */
  shape: number;
  /** `u8 category;` (= DECORCAT_*). */
  category: number;
  /** `u16 price;`. */
  price: number;
  /** `const u8 *description;` → string identifier (strings.json key). */
  description: string;
  /** `const u16 *tiles;` → string identifier (asset key, STUB). */
  tiles: string;
}

// ─── 1:1 decomp `gDecorations[]` (header.h:1-1454) ───────────────────────────

export const gDecorations: Decoration[] = [];
gDecorations[DECOR_NONE] = {
  id: DECOR_NONE,
  name: 'SMALL DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DESK,
  price: 0,
  description: 'DecorDesc_SMALL_DESK',
  tiles: 'DecorGfx_SMALL_DESK',
};
gDecorations[DECOR_SMALL_DESK] = {
  id: DECOR_SMALL_DESK,
  name: 'SMALL DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DESK,
  price: 3000,
  description: 'DecorDesc_SMALL_DESK',
  tiles: 'DecorGfx_SMALL_DESK',
};
gDecorations[DECOR_POKEMON_DESK] = {
  id: DECOR_POKEMON_DESK,
  name: 'POKéMON DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DESK,
  price: 3000,
  description: 'DecorDesc_POKEMON_DESK',
  tiles: 'DecorGfx_POKEMON_DESK',
};
gDecorations[DECOR_HEAVY_DESK] = {
  id: DECOR_HEAVY_DESK,
  name: 'HEAVY DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_3x2,
  category: DECORCAT_DESK,
  price: 6000,
  description: 'DecorDesc_HEAVY_DESK',
  tiles: 'DecorGfx_HEAVY_DESK',
};
gDecorations[DECOR_RAGGED_DESK] = {
  id: DECOR_RAGGED_DESK,
  name: 'RAGGED DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_3x2,
  category: DECORCAT_DESK,
  price: 6000,
  description: 'DecorDesc_RAGGED_DESK',
  tiles: 'DecorGfx_RAGGED_DESK',
};
gDecorations[DECOR_COMFORT_DESK] = {
  id: DECOR_COMFORT_DESK,
  name: 'COMFORT DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_3x2,
  category: DECORCAT_DESK,
  price: 6000,
  description: 'DecorDesc_COMFORT_DESK',
  tiles: 'DecorGfx_COMFORT_DESK',
};
gDecorations[DECOR_PRETTY_DESK] = {
  id: DECOR_PRETTY_DESK,
  name: 'PRETTY DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_DESK,
  price: 9000,
  description: 'DecorDesc_PRETTY_DESK',
  tiles: 'DecorGfx_PRETTY_DESK',
};
gDecorations[DECOR_BRICK_DESK] = {
  id: DECOR_BRICK_DESK,
  name: 'BRICK DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_DESK,
  price: 9000,
  description: 'DecorDesc_BRICK_DESK',
  tiles: 'DecorGfx_BRICK_DESK',
};
gDecorations[DECOR_CAMP_DESK] = {
  id: DECOR_CAMP_DESK,
  name: 'CAMP DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_DESK,
  price: 9000,
  description: 'DecorDesc_CAMP_DESK',
  tiles: 'DecorGfx_CAMP_DESK',
};
gDecorations[DECOR_HARD_DESK] = {
  id: DECOR_HARD_DESK,
  name: 'HARD DESK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_DESK,
  price: 9000,
  description: 'DecorDesc_HARD_DESK',
  tiles: 'DecorGfx_HARD_DESK',
};
gDecorations[DECOR_SMALL_CHAIR] = {
  id: DECOR_SMALL_CHAIR,
  name: 'SMALL CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_SMALL_CHAIR',
  tiles: 'DecorGfx_SMALL_CHAIR',
};
gDecorations[DECOR_POKEMON_CHAIR] = {
  id: DECOR_POKEMON_CHAIR,
  name: 'POKéMON CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_POKEMON_CHAIR',
  tiles: 'DecorGfx_POKEMON_CHAIR',
};
gDecorations[DECOR_HEAVY_CHAIR] = {
  id: DECOR_HEAVY_CHAIR,
  name: 'HEAVY CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_HEAVY_CHAIR',
  tiles: 'DecorGfx_HEAVY_CHAIR',
};
gDecorations[DECOR_PRETTY_CHAIR] = {
  id: DECOR_PRETTY_CHAIR,
  name: 'PRETTY CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_PRETTY_CHAIR',
  tiles: 'DecorGfx_PRETTY_CHAIR',
};
gDecorations[DECOR_COMFORT_CHAIR] = {
  id: DECOR_COMFORT_CHAIR,
  name: 'COMFORT CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_COMFORT_CHAIR',
  tiles: 'DecorGfx_COMFORT_CHAIR',
};
gDecorations[DECOR_RAGGED_CHAIR] = {
  id: DECOR_RAGGED_CHAIR,
  name: 'RAGGED CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_RAGGED_CHAIR',
  tiles: 'DecorGfx_RAGGED_CHAIR',
};
gDecorations[DECOR_BRICK_CHAIR] = {
  id: DECOR_BRICK_CHAIR,
  name: 'BRICK CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_BRICK_CHAIR',
  tiles: 'DecorGfx_BRICK_CHAIR',
};
gDecorations[DECOR_CAMP_CHAIR] = {
  id: DECOR_CAMP_CHAIR,
  name: 'CAMP CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_CAMP_CHAIR',
  tiles: 'DecorGfx_CAMP_CHAIR',
};
gDecorations[DECOR_HARD_CHAIR] = {
  id: DECOR_HARD_CHAIR,
  name: 'HARD CHAIR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CHAIR,
  price: 2000,
  description: 'DecorDesc_HARD_CHAIR',
  tiles: 'DecorGfx_HARD_CHAIR',
};
gDecorations[DECOR_RED_PLANT] = {
  id: DECOR_RED_PLANT,
  name: 'RED PLANT',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_PLANT,
  price: 3000,
  description: 'DecorDesc_RED_PLANT',
  tiles: 'DecorGfx_RED_PLANT',
};
gDecorations[DECOR_TROPICAL_PLANT] = {
  id: DECOR_TROPICAL_PLANT,
  name: 'TROPICAL PLANT',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_PLANT,
  price: 3000,
  description: 'DecorDesc_TROPICAL_PLANT',
  tiles: 'DecorGfx_TROPICAL_PLANT',
};
gDecorations[DECOR_PRETTY_FLOWERS] = {
  id: DECOR_PRETTY_FLOWERS,
  name: 'PRETTY FLOWERS',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_PLANT,
  price: 3000,
  description: 'DecorDesc_PRETTY_FLOWERS',
  tiles: 'DecorGfx_PRETTY_FLOWERS',
};
gDecorations[DECOR_COLORFUL_PLANT] = {
  id: DECOR_COLORFUL_PLANT,
  name: 'COLORFUL PLANT',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_2x2,
  category: DECORCAT_PLANT,
  price: 5000,
  description: 'DecorDesc_COLORFUL_PLANT',
  tiles: 'DecorGfx_COLORFUL_PLANT',
};
gDecorations[DECOR_BIG_PLANT] = {
  id: DECOR_BIG_PLANT,
  name: 'BIG PLANT',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_2x2,
  category: DECORCAT_PLANT,
  price: 5000,
  description: 'DecorDesc_BIG_PLANT',
  tiles: 'DecorGfx_BIG_PLANT',
};
gDecorations[DECOR_GORGEOUS_PLANT] = {
  id: DECOR_GORGEOUS_PLANT,
  name: 'GORGEOUS PLANT',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_2x2,
  category: DECORCAT_PLANT,
  price: 5000,
  description: 'DecorDesc_GORGEOUS_PLANT',
  tiles: 'DecorGfx_GORGEOUS_PLANT',
};
gDecorations[DECOR_RED_BRICK] = {
  id: DECOR_RED_BRICK,
  name: 'RED BRICK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_RED_BRICK',
  tiles: 'DecorGfx_RED_BRICK',
};
gDecorations[DECOR_YELLOW_BRICK] = {
  id: DECOR_YELLOW_BRICK,
  name: 'YELLOW BRICK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_YELLOW_BRICK',
  tiles: 'DecorGfx_YELLOW_BRICK',
};
gDecorations[DECOR_BLUE_BRICK] = {
  id: DECOR_BLUE_BRICK,
  name: 'BLUE BRICK',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_BLUE_BRICK',
  tiles: 'DecorGfx_BLUE_BRICK',
};
gDecorations[DECOR_RED_BALLOON] = {
  id: DECOR_RED_BALLOON,
  name: 'RED BALLOON',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_RED_BALLOON',
  tiles: 'DecorGfx_RED_BALLOON',
};
gDecorations[DECOR_BLUE_BALLOON] = {
  id: DECOR_BLUE_BALLOON,
  name: 'BLUE BALLOON',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_BLUE_BALLOON',
  tiles: 'DecorGfx_BLUE_BALLOON',
};
gDecorations[DECOR_YELLOW_BALLOON] = {
  id: DECOR_YELLOW_BALLOON,
  name: 'YELLOW BALLOON',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_YELLOW_BALLOON',
  tiles: 'DecorGfx_YELLOW_BALLOON',
};
gDecorations[DECOR_RED_TENT] = {
  id: DECOR_RED_TENT,
  name: 'RED TENT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_ORNAMENT,
  price: 10000,
  description: 'DecorDesc_RED_TENT',
  tiles: 'DecorGfx_RED_TENT',
};
gDecorations[DECOR_BLUE_TENT] = {
  id: DECOR_BLUE_TENT,
  name: 'BLUE TENT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_ORNAMENT,
  price: 10000,
  description: 'DecorDesc_BLUE_TENT',
  tiles: 'DecorGfx_BLUE_TENT',
};
gDecorations[DECOR_SOLID_BOARD] = {
  id: DECOR_SOLID_BOARD,
  name: 'SOLID BOARD',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 3000,
  description: 'DecorDesc_SOLID_BOARD',
  tiles: 'DecorGfx_SOLID_BOARD',
};
gDecorations[DECOR_SLIDE] = {
  id: DECOR_SLIDE,
  name: 'SLIDE',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_2x4,
  category: DECORCAT_ORNAMENT,
  price: 8000,
  description: 'DecorDesc_SLIDE',
  tiles: 'DecorGfx_SLIDE',
};
gDecorations[DECOR_FENCE_LENGTH] = {
  id: DECOR_FENCE_LENGTH,
  name: 'FENCE LENGTH',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_FENCE_LENGTH',
  tiles: 'DecorGfx_FENCE_LENGTH',
};
gDecorations[DECOR_FENCE_WIDTH] = {
  id: DECOR_FENCE_WIDTH,
  name: 'FENCE WIDTH',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 500,
  description: 'DecorDesc_FENCE_WIDTH',
  tiles: 'DecorGfx_FENCE_WIDTH',
};
gDecorations[DECOR_TIRE] = {
  id: DECOR_TIRE,
  name: 'TIRE',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_2x2,
  category: DECORCAT_ORNAMENT,
  price: 800,
  description: 'DecorDesc_TIRE',
  tiles: 'DecorGfx_TIRE',
};
gDecorations[DECOR_STAND] = {
  id: DECOR_STAND,
  name: 'STAND',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_4x2,
  category: DECORCAT_ORNAMENT,
  price: 7000,
  description: 'DecorDesc_STAND',
  tiles: 'DecorGfx_STAND',
};
gDecorations[DECOR_MUD_BALL] = {
  id: DECOR_MUD_BALL,
  name: 'MUD BALL',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 200,
  description: 'DecorDesc_MUD_BALL',
  tiles: 'DecorGfx_MUD_BALL',
};
gDecorations[DECOR_BREAKABLE_DOOR] = {
  id: DECOR_BREAKABLE_DOOR,
  name: 'BREAKABLE DOOR',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 3000,
  description: 'DecorDesc_BREAKABLE_DOOR',
  tiles: 'DecorGfx_BREAKABLE_DOOR',
};
gDecorations[DECOR_SAND_ORNAMENT] = {
  id: DECOR_SAND_ORNAMENT,
  name: 'SAND ORNAMENT',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 3000,
  description: 'DecorDesc_SAND_ORNAMENT',
  tiles: 'DecorGfx_SAND_ORNAMENT',
};
gDecorations[DECOR_SILVER_SHIELD] = {
  id: DECOR_SILVER_SHIELD,
  name: 'SILVER SHIELD',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 0,
  description: 'DecorDesc_SILVER_SHIELD',
  tiles: 'DecorGfx_SILVER_SHIELD',
};
gDecorations[DECOR_GOLD_SHIELD] = {
  id: DECOR_GOLD_SHIELD,
  name: 'GOLD SHIELD',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 0,
  description: 'DecorDesc_GOLD_SHIELD',
  tiles: 'DecorGfx_GOLD_SHIELD',
};
gDecorations[DECOR_GLASS_ORNAMENT] = {
  id: DECOR_GLASS_ORNAMENT,
  name: 'GLASS ORNAMENT',
  permission: DECORPERM_BEHIND_FLOOR,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_ORNAMENT,
  price: 0,
  description: 'DecorDesc_GLASS_ORNAMENT',
  tiles: 'DecorGfx_GLASS_ORNAMENT',
};
gDecorations[DECOR_TV] = {
  id: DECOR_TV,
  name: 'TV',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 3000,
  description: 'DecorDesc_TV',
  tiles: 'DecorGfx_TV',
};
gDecorations[DECOR_ROUND_TV] = {
  id: DECOR_ROUND_TV,
  name: 'ROUND TV',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 4000,
  description: 'DecorDesc_ROUND_TV',
  tiles: 'DecorGfx_ROUND_TV',
};
gDecorations[DECOR_CUTE_TV] = {
  id: DECOR_CUTE_TV,
  name: 'CUTE TV',
  permission: DECORPERM_SOLID_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_ORNAMENT,
  price: 4000,
  description: 'DecorDesc_CUTE_TV',
  tiles: 'DecorGfx_CUTE_TV',
};
gDecorations[DECOR_GLITTER_MAT] = {
  id: DECOR_GLITTER_MAT,
  name: 'GLITTER MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 2000,
  description: 'DecorDesc_GLITTER_MAT',
  tiles: 'DecorGfx_GLITTER_MAT',
};
gDecorations[DECOR_JUMP_MAT] = {
  id: DECOR_JUMP_MAT,
  name: 'JUMP MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 2000,
  description: 'DecorDesc_JUMP_MAT',
  tiles: 'DecorGfx_JUMP_MAT',
};
gDecorations[DECOR_SPIN_MAT] = {
  id: DECOR_SPIN_MAT,
  name: 'SPIN MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 2000,
  description: 'DecorDesc_SPIN_MAT',
  tiles: 'DecorGfx_SPIN_MAT',
};
gDecorations[DECOR_C_LOW_NOTE_MAT] = {
  id: DECOR_C_LOW_NOTE_MAT,
  name: 'C Low NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_C_LOW_NOTE_MAT',
  tiles: 'DecorGfx_C_LOW_NOTE_MAT',
};
gDecorations[DECOR_D_NOTE_MAT] = {
  id: DECOR_D_NOTE_MAT,
  name: 'D NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_D_NOTE_MAT',
  tiles: 'DecorGfx_D_NOTE_MAT',
};
gDecorations[DECOR_E_NOTE_MAT] = {
  id: DECOR_E_NOTE_MAT,
  name: 'E NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_E_NOTE_MAT',
  tiles: 'DecorGfx_E_NOTE_MAT',
};
gDecorations[DECOR_F_NOTE_MAT] = {
  id: DECOR_F_NOTE_MAT,
  name: 'F NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_F_NOTE_MAT',
  tiles: 'DecorGfx_F_NOTE_MAT',
};
gDecorations[DECOR_G_NOTE_MAT] = {
  id: DECOR_G_NOTE_MAT,
  name: 'G NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_G_NOTE_MAT',
  tiles: 'DecorGfx_G_NOTE_MAT',
};
gDecorations[DECOR_A_NOTE_MAT] = {
  id: DECOR_A_NOTE_MAT,
  name: 'A NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_A_NOTE_MAT',
  tiles: 'DecorGfx_A_NOTE_MAT',
};
gDecorations[DECOR_B_NOTE_MAT] = {
  id: DECOR_B_NOTE_MAT,
  name: 'B NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_B_NOTE_MAT',
  tiles: 'DecorGfx_B_NOTE_MAT',
};
gDecorations[DECOR_C_HIGH_NOTE_MAT] = {
  id: DECOR_C_HIGH_NOTE_MAT,
  name: 'C High NOTE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_MAT,
  price: 500,
  description: 'DecorDesc_C_HIGH_NOTE_MAT',
  tiles: 'DecorGfx_C_HIGH_NOTE_MAT',
};
gDecorations[DECOR_SURF_MAT] = {
  id: DECOR_SURF_MAT,
  name: 'SURF MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_MAT,
  price: 4000,
  description: 'DecorDesc_SURF_MAT',
  tiles: 'DecorGfx_SURF_MAT',
};
gDecorations[DECOR_THUNDER_MAT] = {
  id: DECOR_THUNDER_MAT,
  name: 'THUNDER MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_MAT,
  price: 4000,
  description: 'DecorDesc_THUNDER_MAT',
  tiles: 'DecorGfx_THUNDER_MAT',
};
gDecorations[DECOR_FIRE_BLAST_MAT] = {
  id: DECOR_FIRE_BLAST_MAT,
  name: 'FIRE BLAST MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_MAT,
  price: 4000,
  description: 'DecorDesc_FIRE_BLAST_MAT',
  tiles: 'DecorGfx_FIRE_BLAST_MAT',
};
gDecorations[DECOR_POWDER_SNOW_MAT] = {
  id: DECOR_POWDER_SNOW_MAT,
  name: 'POWDER SNOW MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_MAT,
  price: 4000,
  description: 'DecorDesc_POWDER_SNOW_MAT',
  tiles: 'DecorGfx_POWDER_SNOW_MAT',
};
gDecorations[DECOR_ATTRACT_MAT] = {
  id: DECOR_ATTRACT_MAT,
  name: 'ATTRACT MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_MAT,
  price: 4000,
  description: 'DecorDesc_ATTRACT_MAT',
  tiles: 'DecorGfx_ATTRACT_MAT',
};
gDecorations[DECOR_FISSURE_MAT] = {
  id: DECOR_FISSURE_MAT,
  name: 'FISSURE MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_MAT,
  price: 4000,
  description: 'DecorDesc_FISSURE_MAT',
  tiles: 'DecorGfx_FISSURE_MAT',
};
gDecorations[DECOR_SPIKES_MAT] = {
  id: DECOR_SPIKES_MAT,
  name: 'SPIKES MAT',
  permission: DECORPERM_PASS_FLOOR,
  shape: DECORSHAPE_3x3,
  category: DECORCAT_MAT,
  price: 4000,
  description: 'DecorDesc_SPIKES_MAT',
  tiles: 'DecorGfx_SPIKES_MAT',
};
gDecorations[DECOR_BALL_POSTER] = {
  id: DECOR_BALL_POSTER,
  name: 'BALL POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_POSTER,
  price: 1000,
  description: 'DecorDesc_BALL_POSTER',
  tiles: 'DecorGfx_BALL_POSTER',
};
gDecorations[DECOR_GREEN_POSTER] = {
  id: DECOR_GREEN_POSTER,
  name: 'GREEN POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_POSTER,
  price: 1000,
  description: 'DecorDesc_GREEN_POSTER',
  tiles: 'DecorGfx_GREEN_POSTER',
};
gDecorations[DECOR_RED_POSTER] = {
  id: DECOR_RED_POSTER,
  name: 'RED POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_POSTER,
  price: 1000,
  description: 'DecorDesc_RED_POSTER',
  tiles: 'DecorGfx_RED_POSTER',
};
gDecorations[DECOR_BLUE_POSTER] = {
  id: DECOR_BLUE_POSTER,
  name: 'BLUE POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_POSTER,
  price: 1000,
  description: 'DecorDesc_BLUE_POSTER',
  tiles: 'DecorGfx_BLUE_POSTER',
};
gDecorations[DECOR_CUTE_POSTER] = {
  id: DECOR_CUTE_POSTER,
  name: 'CUTE POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_POSTER,
  price: 1000,
  description: 'DecorDesc_CUTE_POSTER',
  tiles: 'DecorGfx_CUTE_POSTER',
};
gDecorations[DECOR_PIKA_POSTER] = {
  id: DECOR_PIKA_POSTER,
  name: 'PIKA POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_2x1,
  category: DECORCAT_POSTER,
  price: 1500,
  description: 'DecorDesc_PIKA_POSTER',
  tiles: 'DecorGfx_PIKA_POSTER',
};
gDecorations[DECOR_LONG_POSTER] = {
  id: DECOR_LONG_POSTER,
  name: 'LONG POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_2x1,
  category: DECORCAT_POSTER,
  price: 1500,
  description: 'DecorDesc_LONG_POSTER',
  tiles: 'DecorGfx_LONG_POSTER',
};
gDecorations[DECOR_SEA_POSTER] = {
  id: DECOR_SEA_POSTER,
  name: 'SEA POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_2x1,
  category: DECORCAT_POSTER,
  price: 1500,
  description: 'DecorDesc_SEA_POSTER',
  tiles: 'DecorGfx_SEA_POSTER',
};
gDecorations[DECOR_SKY_POSTER] = {
  id: DECOR_SKY_POSTER,
  name: 'SKY POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_2x1,
  category: DECORCAT_POSTER,
  price: 1500,
  description: 'DecorDesc_SKY_POSTER',
  tiles: 'DecorGfx_SKY_POSTER',
};
gDecorations[DECOR_KISS_POSTER] = {
  id: DECOR_KISS_POSTER,
  name: 'KISS POSTER',
  permission: DECORPERM_NA_WALL,
  shape: DECORSHAPE_2x1,
  category: DECORCAT_POSTER,
  price: 1500,
  description: 'DecorDesc_KISS_POSTER',
  tiles: 'DecorGfx_KISS_POSTER',
};
gDecorations[DECOR_PICHU_DOLL] = {
  id: DECOR_PICHU_DOLL,
  name: 'PICHU DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_PICHU_DOLL',
  tiles: 'DecorGfx_PICHU_DOLL',
};
gDecorations[DECOR_PIKACHU_DOLL] = {
  id: DECOR_PIKACHU_DOLL,
  name: 'PIKACHU DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_PIKACHU_DOLL',
  tiles: 'DecorGfx_PIKACHU_DOLL',
};
gDecorations[DECOR_MARILL_DOLL] = {
  id: DECOR_MARILL_DOLL,
  name: 'MARILL DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_MARILL_DOLL',
  tiles: 'DecorGfx_MARILL_DOLL',
};
gDecorations[DECOR_TOGEPI_DOLL] = {
  id: DECOR_TOGEPI_DOLL,
  name: 'TOGEPI DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_TOGEPI_DOLL',
  tiles: 'DecorGfx_TOGEPI_DOLL',
};
gDecorations[DECOR_CYNDAQUIL_DOLL] = {
  id: DECOR_CYNDAQUIL_DOLL,
  name: 'CYNDAQUIL DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_CYNDAQUIL_DOLL',
  tiles: 'DecorGfx_CYNDAQUIL_DOLL',
};
gDecorations[DECOR_CHIKORITA_DOLL] = {
  id: DECOR_CHIKORITA_DOLL,
  name: 'CHIKORITA DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_CHIKORITA_DOLL',
  tiles: 'DecorGfx_CHIKORITA_DOLL',
};
gDecorations[DECOR_TOTODILE_DOLL] = {
  id: DECOR_TOTODILE_DOLL,
  name: 'TOTODILE DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_TOTODILE_DOLL',
  tiles: 'DecorGfx_TOTODILE_DOLL',
};
gDecorations[DECOR_JIGGLYPUFF_DOLL] = {
  id: DECOR_JIGGLYPUFF_DOLL,
  name: 'JIGGLYPUFF DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_JIGGLYPUFF_DOLL',
  tiles: 'DecorGfx_JIGGLYPUFF_DOLL',
};
gDecorations[DECOR_MEOWTH_DOLL] = {
  id: DECOR_MEOWTH_DOLL,
  name: 'MEOWTH DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_MEOWTH_DOLL',
  tiles: 'DecorGfx_MEOWTH_DOLL',
};
gDecorations[DECOR_CLEFAIRY_DOLL] = {
  id: DECOR_CLEFAIRY_DOLL,
  name: 'CLEFAIRY DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_CLEFAIRY_DOLL',
  tiles: 'DecorGfx_CLEFAIRY_DOLL',
};
gDecorations[DECOR_DITTO_DOLL] = {
  id: DECOR_DITTO_DOLL,
  name: 'DITTO DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_DITTO_DOLL',
  tiles: 'DecorGfx_DITTO_DOLL',
};
gDecorations[DECOR_SMOOCHUM_DOLL] = {
  id: DECOR_SMOOCHUM_DOLL,
  name: 'SMOOCHUM DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_SMOOCHUM_DOLL',
  tiles: 'DecorGfx_SMOOCHUM_DOLL',
};
gDecorations[DECOR_TREECKO_DOLL] = {
  id: DECOR_TREECKO_DOLL,
  name: 'TREECKO DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_TREECKO_DOLL',
  tiles: 'DecorGfx_TREECKO_DOLL',
};
gDecorations[DECOR_TORCHIC_DOLL] = {
  id: DECOR_TORCHIC_DOLL,
  name: 'TORCHIC DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_TORCHIC_DOLL',
  tiles: 'DecorGfx_TORCHIC_DOLL',
};
gDecorations[DECOR_MUDKIP_DOLL] = {
  id: DECOR_MUDKIP_DOLL,
  name: 'MUDKIP DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_MUDKIP_DOLL',
  tiles: 'DecorGfx_MUDKIP_DOLL',
};
gDecorations[DECOR_DUSKULL_DOLL] = {
  id: DECOR_DUSKULL_DOLL,
  name: 'DUSKULL DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_DUSKULL_DOLL',
  tiles: 'DecorGfx_DUSKULL_DOLL',
};
gDecorations[DECOR_WYNAUT_DOLL] = {
  id: DECOR_WYNAUT_DOLL,
  name: 'WYNAUT DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_WYNAUT_DOLL',
  tiles: 'DecorGfx_WYNAUT_DOLL',
};
gDecorations[DECOR_BALTOY_DOLL] = {
  id: DECOR_BALTOY_DOLL,
  name: 'BALTOY DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_BALTOY_DOLL',
  tiles: 'DecorGfx_BALTOY_DOLL',
};
gDecorations[DECOR_KECLEON_DOLL] = {
  id: DECOR_KECLEON_DOLL,
  name: 'KECLEON DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_KECLEON_DOLL',
  tiles: 'DecorGfx_KECLEON_DOLL',
};
gDecorations[DECOR_AZURILL_DOLL] = {
  id: DECOR_AZURILL_DOLL,
  name: 'AZURILL DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_AZURILL_DOLL',
  tiles: 'DecorGfx_AZURILL_DOLL',
};
gDecorations[DECOR_SKITTY_DOLL] = {
  id: DECOR_SKITTY_DOLL,
  name: 'SKITTY DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_SKITTY_DOLL',
  tiles: 'DecorGfx_SKITTY_DOLL',
};
gDecorations[DECOR_SWABLU_DOLL] = {
  id: DECOR_SWABLU_DOLL,
  name: 'SWABLU DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_SWABLU_DOLL',
  tiles: 'DecorGfx_SWABLU_DOLL',
};
gDecorations[DECOR_GULPIN_DOLL] = {
  id: DECOR_GULPIN_DOLL,
  name: 'GULPIN DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_GULPIN_DOLL',
  tiles: 'DecorGfx_GULPIN_DOLL',
};
gDecorations[DECOR_LOTAD_DOLL] = {
  id: DECOR_LOTAD_DOLL,
  name: 'LOTAD DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_LOTAD_DOLL',
  tiles: 'DecorGfx_LOTAD_DOLL',
};
gDecorations[DECOR_SEEDOT_DOLL] = {
  id: DECOR_SEEDOT_DOLL,
  name: 'SEEDOT DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_DOLL,
  price: 3000,
  description: 'DecorDesc_SEEDOT_DOLL',
  tiles: 'DecorGfx_SEEDOT_DOLL',
};
gDecorations[DECOR_PIKA_CUSHION] = {
  id: DECOR_PIKA_CUSHION,
  name: 'PIKA CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_PIKA_CUSHION',
  tiles: 'DecorGfx_PIKA_CUSHION',
};
gDecorations[DECOR_ROUND_CUSHION] = {
  id: DECOR_ROUND_CUSHION,
  name: 'ROUND CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_ROUND_CUSHION',
  tiles: 'DecorGfx_ROUND_CUSHION',
};
gDecorations[DECOR_KISS_CUSHION] = {
  id: DECOR_KISS_CUSHION,
  name: 'KISS CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_KISS_CUSHION',
  tiles: 'DecorGfx_KISS_CUSHION',
};
gDecorations[DECOR_ZIGZAG_CUSHION] = {
  id: DECOR_ZIGZAG_CUSHION,
  name: 'ZIGZAG CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_ZIGZAG_CUSHION',
  tiles: 'DecorGfx_ZIGZAG_CUSHION',
};
gDecorations[DECOR_SPIN_CUSHION] = {
  id: DECOR_SPIN_CUSHION,
  name: 'SPIN CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_SPIN_CUSHION',
  tiles: 'DecorGfx_SPIN_CUSHION',
};
gDecorations[DECOR_DIAMOND_CUSHION] = {
  id: DECOR_DIAMOND_CUSHION,
  name: 'DIAMOND CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_DIAMOND_CUSHION',
  tiles: 'DecorGfx_DIAMOND_CUSHION',
};
gDecorations[DECOR_BALL_CUSHION] = {
  id: DECOR_BALL_CUSHION,
  name: 'BALL CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_BALL_CUSHION',
  tiles: 'DecorGfx_BALL_CUSHION',
};
gDecorations[DECOR_GRASS_CUSHION] = {
  id: DECOR_GRASS_CUSHION,
  name: 'GRASS CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_GRASS_CUSHION',
  tiles: 'DecorGfx_GRASS_CUSHION',
};
gDecorations[DECOR_FIRE_CUSHION] = {
  id: DECOR_FIRE_CUSHION,
  name: 'FIRE CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_FIRE_CUSHION',
  tiles: 'DecorGfx_FIRE_CUSHION',
};
gDecorations[DECOR_WATER_CUSHION] = {
  id: DECOR_WATER_CUSHION,
  name: 'WATER CUSHION',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x1,
  category: DECORCAT_CUSHION,
  price: 2000,
  description: 'DecorDesc_WATER_CUSHION',
  tiles: 'DecorGfx_WATER_CUSHION',
};
gDecorations[DECOR_SNORLAX_DOLL] = {
  id: DECOR_SNORLAX_DOLL,
  name: 'SNORLAX DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_SNORLAX_DOLL',
  tiles: 'DecorGfx_SNORLAX_DOLL',
};
gDecorations[DECOR_RHYDON_DOLL] = {
  id: DECOR_RHYDON_DOLL,
  name: 'RHYDON DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_RHYDON_DOLL',
  tiles: 'DecorGfx_RHYDON_DOLL',
};
gDecorations[DECOR_LAPRAS_DOLL] = {
  id: DECOR_LAPRAS_DOLL,
  name: 'LAPRAS DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_LAPRAS_DOLL',
  tiles: 'DecorGfx_LAPRAS_DOLL',
};
gDecorations[DECOR_VENUSAUR_DOLL] = {
  id: DECOR_VENUSAUR_DOLL,
  name: 'VENUSAUR DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_VENUSAUR_DOLL',
  tiles: 'DecorGfx_VENUSAUR_DOLL',
};
gDecorations[DECOR_CHARIZARD_DOLL] = {
  id: DECOR_CHARIZARD_DOLL,
  name: 'CHARIZARD DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_CHARIZARD_DOLL',
  tiles: 'DecorGfx_CHARIZARD_DOLL',
};
gDecorations[DECOR_BLASTOISE_DOLL] = {
  id: DECOR_BLASTOISE_DOLL,
  name: 'BLASTOISE DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_BLASTOISE_DOLL',
  tiles: 'DecorGfx_BLASTOISE_DOLL',
};
gDecorations[DECOR_WAILMER_DOLL] = {
  id: DECOR_WAILMER_DOLL,
  name: 'WAILMER DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_WAILMER_DOLL',
  tiles: 'DecorGfx_WAILMER_DOLL',
};
gDecorations[DECOR_REGIROCK_DOLL] = {
  id: DECOR_REGIROCK_DOLL,
  name: 'REGIROCK DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_REGIROCK_DOLL',
  tiles: 'DecorGfx_REGIROCK_DOLL',
};
gDecorations[DECOR_REGICE_DOLL] = {
  id: DECOR_REGICE_DOLL,
  name: 'REGICE DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_REGICE_DOLL',
  tiles: 'DecorGfx_REGICE_DOLL',
};
gDecorations[DECOR_REGISTEEL_DOLL] = {
  id: DECOR_REGISTEEL_DOLL,
  name: 'REGISTEEL DOLL',
  permission: DECORPERM_SPRITE,
  shape: DECORSHAPE_1x2,
  category: DECORCAT_DOLL,
  price: 10000,
  description: 'DecorDesc_REGISTEEL_DOLL',
  tiles: 'DecorGfx_REGISTEEL_DOLL',
};
