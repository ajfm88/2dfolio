// ROM offset table for Pokemon Yellow (UE) [C][!]
// SHA1: cc7d03262ebfaf2f06772c1a480c7d9d5f4a38e1
// Generated from pokeyellow.sym (rgbds v1.0.1 build)
//
// These are just numbers (file byte offsets) — not copyrightable content.
// Formula: bank * 0x4000 + (addr & 0x3FFF)

export const ROM_SHA1 = 'cc7d03262ebfaf2f06772c1a480c7d9d5f4a38e1';
export const ROM_SIZE = 1048576; // 1MB

/** RedBikeSprite (gfx/sprites/red_bike.2bpp), 24 tiles loaded as two 12-tile halves. */
export const RED_BIKE_SPRITE = symToOffset(0x05, 0x43f1);
export const SURFING_PIKACHU_SPRITE = symToOffset(0x3f, 0x6def);
/** SSAnneSmokePuffTile (engine/overworld/dust_smoke.asm; one 2bpp tile). */
export const SS_ANNE_SMOKE_PUFF_TILE = symToOffset(0x1e, 0x618a);

// E2 checkpoint-01: fishing graphics and rod encounter tables.
export const RED_FISHING_TILES_FRONT = symToOffset(0x1e, 0x619a);
export const RED_FISHING_TILES_BACK = symToOffset(0x1e, 0x61ba);
export const RED_FISHING_TILES_SIDE = symToOffset(0x1e, 0x61da);
export const RED_FISHING_ROD_TILES = symToOffset(0x1e, 0x61fa);
export const SUPER_ROD_FISHING_SLOTS = symToOffset(0x3d, 0x5eda);
export const GOOD_ROD_MONS = symToOffset(0x03, 0x612c);

// D4 checkpoint-03a: slot machine screen, wheel data and CGB palettes.
export const SLOT_MACHINE_MAP = symToOffset(0x0d, 0x7b25);
export const SLOT_MACHINE_WHEELS = symToOffset(0x0d, 0x7c15); // three 18-word tables
export const SLOT_MACHINE_TILES_1 = symToOffset(0x0d, 0x7c81); // 48 tiles
export const SLOT_MACHINE_TILES_2 = symToOffset(0x1e, 0x4c17); // 24 declared; callers copy 28
export const SLOT_MACHINE_PALETTES = symToOffset(0x1c, 0x6af9 + 0x1a * 8); // PAL_SLOTS1..4 in CGBBasePalettes

// D4 checkpoint-05: Rocket Hideout spinner scripts and arrow graphics (bank $11).
export const ROCKET_HIDEOUT_B2F_SPINNER_ROWS = symToOffset(0x11, 0x4f0d);
export const ROCKET_HIDEOUT_B3F_SPINNER_ROWS = symToOffset(0x11, 0x530b);
// I1 checkpoint-01: Viridian Gym's arrow table and movement lists are in bank $1D.
export const VIRIDIAN_GYM_SPINNER_ROWS = symToOffset(0x1d, 0x4153);
export const FACILITY_SPINNER_ARROWS = symToOffset(0x11, 0x50c3);
export const GYM_SPINNER_ARROWS = symToOffset(0x11, 0x50f3);
export const SPINNER_PLAYER_FACING_DIRECTIONS = symToOffset(0x11, 0x5123);
export const SPINNER_ARROW_ANIM_TILES = symToOffset(0x11, 0x5127);

// FieldMoveNames / FieldMoveDisplayData (data/moves/field_move_names.asm,
// engine/menus/text_box.asm; pokeyellow.sym origin/symbols).
export const CUT_TREE_BLOCK_SWAPS = symToOffset(0x03, 0x6f80);
export const CUT_ANIMATION_OFFSETS = symToOffset(0x03, 0x6f0f);
/** GymTrashCans3c (engine/events/hidden_events/vermilion_gym_trash2.asm). */
export const GYM_TRASH_CANS_3C = symToOffset(0x3c, 0x6d31);
export const GYM_TRASH_CANS_3C_LENGTH = 585;
export const FIELD_MOVE_NAMES = symToOffset(0x01, 0x7635);
export const FIELD_MOVE_DISPLAY_DATA = symToOffset(0x01, 0x76cb);

/** Convert bank:address from .sym file to ROM file offset */
export function symToOffset(bank: number, addr: number): number {
  return bank * 0x4000 + (addr & 0x3FFF);
}

// Battle transitions (engine/battle/battle_transitions.asm, symbols branch).
export const DUNGEON_MAPS_1 = symToOffset(0x1c, 0x4aa9);
export const DUNGEON_MAPS_2 = symToOffset(0x1c, 0x4aae);
export const BATTLE_TRANSITION_TILE = symToOffset(0x1c, 0x4ac3);

// Toggleable objects (data/maps/toggleable_objects.asm, symbols branch). V5c checkpoint-01.
export const TOGGLEABLE_OBJECT_MAP_POINTERS = symToOffset(0x03, 0x469b);
export const NO_TOGGLE_DATA = symToOffset(0x03, 0x488f);
export const TOGGLEABLE_OBJECT_STATES = symToOffset(0x03, 0x4892);

// Battle animation tables (engine/battle/animations.asm, data/moves/animations.asm, data/battle_anims/*.asm;
// pokeyellow.sym origin/symbols). Checkpoint-01a extracts the complete pret tables.
export const ATTACK_ANIMATION_POINTERS = symToOffset(0x1e, 0x622a);
export const SUBANIMATION_POINTERS = symToOffset(0x1e, 0x6915);
export const FRAME_BLOCK_POINTERS = symToOffset(0x1e, 0x711c);
export const FRAME_BLOCK_BASE_COORDS = symToOffset(0x1e, 0x7e2d);
export const MOVE_ANIMATION_TILES_POINTERS = symToOffset(0x1e, 0x422b);
export const ANIMATION_ID_SPECIAL_EFFECTS = symToOffset(0x1e, 0x4f5d);
export const SPECIAL_EFFECT_POINTERS = symToOffset(0x1e, 0x5145);
export const FLASH_SCREEN_LONG_MONOCHROME = symToOffset(0x1e, 0x51fc);
export const FLASH_SCREEN_LONG_SGB = symToOffset(0x1e, 0x5209);
export const SPIRAL_BALL_COORDINATES = symToOffset(0x1e, 0x5545);
export const UPWARD_BALLS_X_PLAYER_TURN = symToOffset(0x1e, 0x5660);
export const UPWARD_BALLS_X_ENEMY_TURN = symToOffset(0x1e, 0x5667);
export const WAVY_SCREEN_LINE_OFFSETS = symToOffset(0x1e, 0x578e);
export const FALLING_OBJECTS_DELTA_XS = symToOffset(0x1e, 0x5e96);
export const FALLING_OBJECTS_INITIAL_X_COORDS = symToOffset(0x1e, 0x5ec7);
export const FALLING_OBJECTS_INITIAL_MOVEMENT_DATA = symToOffset(0x1e, 0x5eec);
// Battle picture tile-ID lists (engine/battle/animations.asm, data/tilemaps.asm; symbols branch).
export const TILE_ID_LIST_POINTER_TABLE = symToOffset(0x1e, 0x5c46);
export const MON_TILES = symToOffset(0x1e, 0x5c80);
export const SLIDE_DOWN_MON_TILES_7X5 = symToOffset(0x1e, 0x5cb1);
export const SLIDE_DOWN_MON_TILES_7X3 = symToOffset(0x1e, 0x5cd4);
// MoveSoundTable (engine/battle/animations.asm, symbols branch; 166 raw rows).
export const MOVE_SOUND_TABLE = symToOffset(0x1e, 0x5a18);
export const MOVE_SOUND_TABLE_LD = symToOffset(0x1e, 0x59cb); // GetMoveSound: ld hl, MoveSoundTable

// ld hl/de operands that consume the tables above. Operand offsets were traced from the corresponding
// routine labels in the symbols branch; the extractor verifies opcode and pointer against these.
export const ATTACK_ANIMATION_POINTERS_LD = symToOffset(0x1e, 0x4132);
export const SPECIAL_EFFECT_POINTERS_LD = symToOffset(0x1e, 0x4143);
export const SUBANIMATION_POINTERS_LD = symToOffset(0x1e, 0x4188);
export const ANIMATION_ID_SPECIAL_EFFECTS_LD = symToOffset(0x1e, 0x4f45);
export const FRAME_BLOCK_POINTERS_LD = symToOffset(0x1e, 0x4edf);
export const FRAME_BLOCK_BASE_COORDS_LD = symToOffset(0x1e, 0x4eee);
export const MOVE_ANIMATION_TILES_POINTERS_LD = symToOffset(0x1e, 0x4210);
export const FLASH_SCREEN_LONG_MONOCHROME_LD = symToOffset(0x1e, 0x51d9);
export const FLASH_SCREEN_LONG_SGB_LD = symToOffset(0x1e, 0x51de);
export const SPIRAL_BALL_COORDINATES_LD = symToOffset(0x1e, 0x54fc);
export const UPWARD_BALLS_X_PLAYER_TURN_LD = symToOffset(0x1e, 0x5638);
export const UPWARD_BALLS_X_ENEMY_TURN_LD = symToOffset(0x1e, 0x563f);
export const WAVY_SCREEN_LINE_OFFSETS_LD = symToOffset(0x1e, 0x574b);
export const FALLING_OBJECTS_DELTA_XS_LD = symToOffset(0x1e, 0x5e55);
export const FALLING_OBJECTS_INITIAL_X_COORDS_LD = symToOffset(0x1e, 0x5eb6);
export const FALLING_OBJECTS_INITIAL_MOVEMENT_DATA_LD = symToOffset(0x1e, 0x5ede);
export const GET_TILE_ID_LIST_LD = symToOffset(0x1e, 0x599e); // GetTileIDList: ld hl, TileIDListPointerTable
// A5e checkpoint-08a: the routine that names MinimizedMonSprite and its length, and the data itself.
export const ANIMATION_MINIMIZE_MON = symToOffset(0x1e, 0x566e);
export const MINIMIZED_MON_SPRITE = symToOffset(0x1e, 0x5693);

// CGB battle BG attribute packets (note 203 §28): the shared loader selects these by table entry.
export const BG_MAP_ATTRIBUTES_POINTERS = symToOffset(0x2f, 0x74de);
export const BG_MAP_ATTRIBUTES_POINTERS_LD = symToOffset(0x2f, 0x7450);
export const BG_MAP_ATTRIBUTES_BATTLE = symToOffset(0x2f, 0x6960);
export const BG_MAP_ATTRIBUTES_SHAKE_ENEMY_HUD = symToOffset(0x2f, 0x6fc0);

// ── Pokemon Data ──────────────────────────────────────────────
export const BASE_STATS          = symToOffset(0x0e, 0x43de);  // 151 entries × 0x1C bytes
export const MONSTER_NAMES       = symToOffset(0x3a, 0x4000);  // 151 entries × 10 bytes
export const EVOS_MOVES_PTRS     = symToOffset(0x0e, 0x71e5);  // 151 pointers (internal ID order)
export const POKEDEX_ORDER       = symToOffset(0x10, 0x50b1);  // internal ID → dex number
export const POKEDEX_TO_INDEX    = symToOffset(0x10, 0x5086);  // dex number → internal ID
export const POKEDEX_ENTRY_PTRS  = symToOffset(0x10, 0x450b);  // 151 pointers to dex entries

export const BASE_DATA_SIZE = 0x1C;  // 28 bytes per base stats entry
export const NAME_LENGTH    = 10;    // bytes per Pokemon/move/trainer name
export const NUM_POKEMON    = 190;   // internal ID slots (not all valid)
export const NUM_DEX        = 151;   // Pokedex entries
// CryData (data/pokemon/cries.asm). pokeyellow.sym 573535d: CryData 0e:5462. 190 × 3 bytes.
export const CRY_DATA       = symToOffset(0x0e, 0x5462);

// ── Move Data ─────────────────────────────────────────────────
export const MOVES              = symToOffset(0x0e, 0x4000);  // 165 entries × 6 bytes
export const MOVE_NAMES         = symToOffset(0x2f, 0x4000);  // 165 names × variable length
export const MOVE_LENGTH        = 6;
export const NUM_MOVES          = 165;

// ── Item Data ────────────────────────────────────────────────
export const ITEM_NAMES_OFFSET  = symToOffset(0x01, 0x45b7);  // ItemNames table
export const ITEM_NAME_LENGTH   = 13;    // bytes per item name entry (fixed, 0x50-padded)
export const NUM_ITEM_NAMES     = 97;    // total entries in ItemNames table
// A2 checkpoint-01: engine/items/tms.asm and engine/items/tm_prices.asm.
export const TECHNICAL_MACHINES = symToOffset(0x04, 0x632d); // 50 TM + 5 HM move IDs, then $ff
export const TECHNICAL_MACHINE_PRICES = symToOffset(0x3d, 0x65f5); // 50 price nybbles, 25 bytes

// ── Type Data ─────────────────────────────────────────────────
export const TYPE_EFFECTS       = symToOffset(0x0f, 0x65fa);  // 3 bytes each, terminated by 0xFF

// ── Trainer Data ──────────────────────────────────────────────
export const TRAINER_DATA_PTRS  = symToOffset(0x0e, 0x5dd1);  // pointer table per class
export const TRAINER_NAMES      = symToOffset(0x0e, 0x597e);  // name strings
export const TRAINER_PIC_MONEY  = symToOffset(0x0e, 0x5893);  // pic pointer + BCD money
export const TRAINER_MOVE_CHOICES = symToOffset(0x0e, 0x581e); // AI move choice modifiers per class
export const TRAINER_SPECIAL_MOVES = symToOffset(0x0e, 0x5c6b); // special move overrides
export const TRAINER_DATA_END   = symToOffset(0x0e, 0x65b2);   // end of trainer party data (TrainerAI)
export const NUM_TRAINERS       = 47;                          // trainer classes (excluding NOBODY)
export const TRAINER_NAME_LENGTH = 13;                         // bytes per trainer name entry

// ── Map Data ──────────────────────────────────────────────────
export const MAP_HEADER_PTRS    = symToOffset(0x3f, 0x41f2);  // 2-byte ptrs per map
export const MAP_HEADER_BANKS   = symToOffset(0x3f, 0x43e4);  // 1-byte bank per map
export const MAP_SONG_BANKS     = symToOffset(0x3f, 0x4000);  // music bank data
export const WILD_DATA_PTRS     = symToOffset(0x03, 0x4b95);  // wild encounter ptrs

// ── Tileset Data ──────────────────────────────────────────────
export const TILESETS           = symToOffset(0x03, 0x4558);  // 25 tileset headers × 12 bytes
export const TILESET_HEADER_SIZE = 12;
export const NUM_TILESETS       = 25;

// UpdateMovingBgTiles (home/vcopy.asm): the three 2bpp tiles copied to BG tile $03.
export const FLOWER_TILE_1 = symToOffset(0x00, 0x1cd5);
export const FLOWER_TILE_2 = symToOffset(0x00, 0x1ce5);
export const FLOWER_TILE_3 = symToOffset(0x00, 0x1cf5);

// ── Graphics ──────────────────────────────────────────────────
export const FONT_GRAPHICS      = symToOffset(0x04, 0x4600);  // 1bpp font tiles
export const SPRITE_SHEET_PTRS  = symToOffset(0x05, 0x42a9);  // overworld sprite pointers

// Map sprite sets (bank $05). Each address is the referring instruction, confirmed
// against its operand (notes/26-a5b2-plan.md). The tables themselves follow.
export const MAP_SPRITE_SETS_LD       = symToOffset(0x05, 0x4196); // ld hl, MapSpriteSets
export const MAP_SPRITE_SETS          = symToOffset(0x05, 0x41e6); // 37 × 1
export const SPLIT_MAP_SPRITE_SETS_LD = symToOffset(0x05, 0x41a2); // ld hl, SplitMapSpriteSets
export const SPLIT_MAP_SPRITE_SETS    = symToOffset(0x05, 0x420b); // 12 × 4
export const SPRITE_SETS_LD           = symToOffset(0x05, 0x404a); // ld hl, SpriteSets
export const SPRITE_SETS              = symToOffset(0x05, 0x423b); // 10 × 11
export const SPRITE_SHEET_PTRS_LD     = symToOffset(0x05, 0x4140); // ld de, SpriteSheetPointerTable
export const FIRST_INDOOR_MAP_CP      = symToOffset(0x05, 0x402c); // cp FIRST_INDOOR_MAP
export const PIKACHU_PICTURE_LD       = symToOffset(0x05, 0x406b); // ld a, SPRITE_PIKACHU
export const PIKACHU_PICTURE_CP       = symToOffset(0x05, 0x40ac); // cp SPRITE_PIKACHU
export const FIRST_STILL_PICTURE_CP   = symToOffset(0x05, 0x40af); // cp FIRST_STILL_SPRITE
export const SPLIT_SET_THRESHOLD_CP   = symToOffset(0x05, 0x419b); // cp FIRST_SPLIT_SET - 1
export const ROUTE20_SPLIT_CP         = symToOffset(0x05, 0x419e); // cp SPLITSET_ROUTE_20
export const ROUTE20_X_WEST_CP        = symToOffset(0x05, 0x41c8); // cp 43
export const ROUTE20_WEST_SET_LD      = symToOffset(0x05, 0x41ca); // ld a, west set
export const ROUTE20_X_EAST_CP        = symToOffset(0x05, 0x41ce); // cp 62
export const ROUTE20_EAST_SET_LD      = symToOffset(0x05, 0x41d0); // ld a, east set
export const ROUTE20_X_MIDDLE_CP      = symToOffset(0x05, 0x41d4); // cp 55
export const ROUTE20_Y_HIGH_LD        = symToOffset(0x05, 0x41d6); // ld b, 8 (X 55–61)
export const ROUTE20_Y_LOW_LD         = symToOffset(0x05, 0x41da); // ld b, 13 (X 43–54)
export const ROUTE20_EAST_SET_REPEAT  = symToOffset(0x05, 0x41e0); // ld a, east set again
export const ROUTE20_WEST_SET_REPEAT  = symToOffset(0x05, 0x41e3); // ld a, west set again

// Font & battle UI
export const TEXT_BOX_GRAPHICS  = symToOffset(0x04, 0x4e18);  // TextBoxGraphics — 2bpp, 32 tiles (font_extra)
export const HP_BAR_AND_STATUS  = symToOffset(0x04, 0x4a20);  // HpBarAndStatusGraphics — 2bpp, 30 tiles (font_battle_extra)
export const BATTLE_HUD_TILES_1 = symToOffset(0x04, 0x4c00);  // BattleHudTiles1 — 1bpp, 3 tiles
export const BATTLE_HUD_TILES_2 = symToOffset(0x04, 0x4c18);  // BattleHudTiles2 — 1bpp, 3 tiles
export const BATTLE_HUD_TILES_3 = symToOffset(0x04, 0x4c30);  // BattleHudTiles3 — 1bpp, 3 tiles
export const ED_TILE            = symToOffset(0x01, 0x64e5);  // ED_Tile — 1bpp, 1 tile
export const P_TILE             = symToOffset(0x04, 0x5682);  // PTile — 1bpp, 1 bold P tile (StatusScreen)
export const POKEBALL_TILES     = symToOffset(0x0e, 0x6a28);  // PokeballTileGraphics — 2bpp, 4 tiles (balls.png)
export const MOVE_ANIM_TILES_0  = symToOffset(0x1e, 0x4237);  // MoveAnimationTiles0 — 2bpp, 80 tiles (move_anim_0)

// Title screen
export const POKEMON_LOGO_GFX     = symToOffset(0x3d, 0x46fb);  // PokemonLogoGraphics — 2bpp, 128 tiles
export const POKEMON_LOGO_CORNER  = symToOffset(0x3d, 0x4e2b);  // PokemonLogoCornerGraphics — 2bpp, 3 tiles
export const TITLE_PIKACHU_BG     = symToOffset(0x3d, 0x4e5b);  // TitlePikachuBGGraphics — 2bpp, 64 tiles
export const TITLE_PIKACHU_OB     = symToOffset(0x3d, 0x525b);  // TitlePikachuOBGraphics — 2bpp, 12 tiles
export const GAMEFREAK_LOGO_GFX   = symToOffset(0x04, 0x4d78);  // GameFreakLogoGraphics — 2bpp, 9 tiles
export const GAMEFREAK_INTRO_GFX  = symToOffset(0x10, 0x5aa6);  // GameFreakIntro — 2bpp, 20 tiles

// Opening checkpoint-10: pret b452f2ab, symbols branch, bank $3e.
export const YELLOW_INTRO_GRAPHICS_1 = symToOffset(0x3e, 0x635a); // 128 tiles
export const YELLOW_INTRO_GRAPHICS_2 = symToOffset(0x3e, 0x6b5a); // 256 tiles; Init copies only 255
export const YELLOW_INTRO_CLOUD_GFX = symToOffset(0x3e, 0x5c2c); // two four-tile frames
export const YELLOW_INTRO_CLOUD_MAPS = [0x5b6e, 0x5be6, 0x5bf2].map(addr => symToOffset(0x3e, addr));
export const YELLOW_INTRO_SPAWN_STATES = symToOffset(0x3e, 0x5fda);
export const YELLOW_INTRO_FRAMESETS = symToOffset(0x3e, 0x60ea);
export const YELLOW_INTRO_OAM_SETS = symToOffset(0x3e, 0x613d);
export const YELLOW_INTRO_SPEED_BARS = symToOffset(0x3e, 0x59f0);
export const YELLOW_INTRO_SEA_WAVE = symToOffset(0x3e, 0x5ed8);
export const YELLOW_INTRO_SINE_WAVE = symToOffset(0x3e, 0x60aa);
export const YELLOW_INTRO_THUNDER_PALS = symToOffset(0x3e, 0x5dd6);
export const YELLOW_INTRO_FADE_PALS = symToOffset(0x3e, 0x5e0a);
// Opening checkpoint-02 (note 111): the title's and the splash's remaining tiles, from pret's symbols.
export const COPYRIGHT_LOGO_GFX   = symToOffset(0x04, 0x4c48);  // NintendoCopyrightLogoGraphics — 2bpp, 19 tiles
export const NINE_TILE            = symToOffset(0x04, 0x4e08);  // NineTile — 2bpp, 1 tile
export const FALLING_STAR         = symToOffset(0x1c, 0x41b6);  // FallingStar — 2bpp, 1 tile
export const MOVE_ANIM_TILES_1    = symToOffset(0x1e, 0x4727);  // MoveAnimationTiles1 — 2bpp, 79 tiles (move_anim_1)
// Opening checkpoint-03 (note 112): Pikachu's voice clips.
export const PIKACHU_CRIES_POINTER_TABLE = symToOffset(0x3c, 0x408e);  // PikachuCriesPointerTable — 42 dba rows

// Title screen tilemaps
export const TITLE_POKEMON_LOGO_TILEMAP = symToOffset(0x3d, 0x45f9);  // 112 bytes
export const TITLE_PIKA_BUBBLE_TILEMAP  = symToOffset(0x3d, 0x4673);  // 28 bytes
export const TITLE_PIKACHU_TILEMAP      = symToOffset(0x3d, 0x468f);  // 108 bytes

// Overworld sprites (2bpp, 12 tiles per full walking sprite, 4 tiles for items)
// These are read from the SpriteSheetPointerTable at SPRITE_SHEET_PTRS

// Emote sprites
export const SHOCK_EMOTE    = symToOffset(0x10, 0x51e5);  // 2bpp, 4 tiles
export const HAPPY_EMOTE    = symToOffset(0x10, 0x5265);  // HappyEmote, 2bpp, 4 tiles
export const QUESTION_EMOTE = symToOffset(0x10, 0x5225);  // 2bpp, 4 tiles, QuestionEmote
export const HEART_EMOTE    = symToOffset(0x10, 0x52e5);  // 2bpp, 4 tiles, HeartEmote
export const ZZZ_EMOTE      = symToOffset(0x10, 0x5365);  // ZzzEmote — 2bpp, 4 tiles (V2c CP2)

// Player sprites (compressed .pic format)
export const RED_PIC_FRONT    = symToOffset(0x04, 0x5a97);  // RedPicFront — compressed (gfx/player/red.pic)
export const RED_PIC_BACK     = symToOffset(0x3d, 0x43b1);  // RedPicBack — compressed
export const PROF_OAK_PIC_BACK = symToOffset(0x3d, 0x44d2);  // ProfOakPicBack — compressed
export const OLD_MAN_PIC_BACK = symToOffset(0x3d, 0x4441);   // OldManPicBack — compressed (gfx/battle/oldmanb.pic)
export const FOSSIL_KABUTOPS_PIC   = symToOffset(0x0b, 0x7b92); // FossilKabutopsPic, header $66
export const FOSSIL_AERODACTYL_PIC = symToOffset(0x0d, 0x67a1); // FossilAerodactylPic, header $77
export const GHOST_PIC        = symToOffset(0x0d, 0x6920);   // GhostPic — compressed (gfx/battle/ghost.pic), header $66
export const SHRINK_PIC_1     = symToOffset(0x04, 0x5b96);  // ShrinkPic1 — compressed
export const SHRINK_PIC_2     = symToOffset(0x04, 0x5bf0);  // ShrinkPic2 — compressed

// Trainer front sprites (compressed .pic format, all in bank 0x13)
export const PROF_OAK_PIC     = symToOffset(0x13, 0x613a);  // ProfOakPic — compressed
export const RIVAL1_PIC       = symToOffset(0x13, 0x6049);  // Rival1Pic — compressed

// All trainer front sprite offsets: { filename → ROM offset }
// These are all compressed .pic sprites decompressed at runtime.
export const TRAINER_PIC_OFFSETS: Record<string, number> = {
  'youngster':    symToOffset(0x13, 0x4000),
  'bugcatcher':   symToOffset(0x13, 0x40c6),
  'lass':         symToOffset(0x13, 0x4200),
  'sailor':       symToOffset(0x13, 0x42db),
  'jr.trainerm':  symToOffset(0x13, 0x4450),
  'jr.trainerf':  symToOffset(0x13, 0x4588),
  'pokemaniac':   symToOffset(0x13, 0x46c9),
  'supernerd':    symToOffset(0x13, 0x47f1),
  'hiker':        symToOffset(0x13, 0x48e7),
  'biker':        symToOffset(0x13, 0x4abe),
  'burglar':      symToOffset(0x13, 0x4c91),
  'engineer':     symToOffset(0x13, 0x4e0a),
  'fisher':       symToOffset(0x13, 0x4f87),
  'swimmer':      symToOffset(0x13, 0x5133),
  'cueball':      symToOffset(0x13, 0x524f),
  'gambler':      symToOffset(0x13, 0x5421),
  'beauty':       symToOffset(0x13, 0x55df),
  'psychic':      symToOffset(0x13, 0x5728),
  'rocker':       symToOffset(0x13, 0x5843),
  'juggler':      symToOffset(0x13, 0x597d),
  'tamer':        symToOffset(0x13, 0x5b4e),
  'birdkeeper':   symToOffset(0x13, 0x5cdb),
  'blackbelt':    symToOffset(0x13, 0x5e76),
  'rival1':       symToOffset(0x13, 0x6049),
  'prof.oak':     symToOffset(0x13, 0x613a),
  'scientist':    symToOffset(0x13, 0x6258),
  'giovanni':     symToOffset(0x13, 0x6399),
  'rocket':       symToOffset(0x13, 0x647a),
  'cooltrainerm': symToOffset(0x13, 0x6610),
  'cooltrainerf': symToOffset(0x13, 0x6799),
  'bruno':        symToOffset(0x13, 0x691e),
  'brock':        symToOffset(0x13, 0x6b19),
  'misty':        symToOffset(0x13, 0x6c14),
  'lt.surge':     symToOffset(0x13, 0x6d20),
  'erika':        symToOffset(0x13, 0x6ea5),
  'koga':         symToOffset(0x13, 0x6fc1),
  'blaine':       symToOffset(0x13, 0x713b),
  'sabrina':      symToOffset(0x13, 0x723d),
  'gentleman':    symToOffset(0x13, 0x73bb),
  'rival2':       symToOffset(0x13, 0x74ba),
  'rival3':       symToOffset(0x13, 0x75e1),
  'lorelei':      symToOffset(0x13, 0x76f6),
  'channeler':    symToOffset(0x13, 0x7821),
  'agatha':       symToOffset(0x13, 0x79ee),
  'lance':        symToOffset(0x13, 0x7b1f),
  'jessiejames':  symToOffset(0x13, 0x7c81),
};

// Pikachu emotion sprites — Pic_ entries are compressed, GFX_ entries are raw 2bpp.
// Data lives in banks 0x39 and 0x3c.
// { hexId: { offset, type: 'pic'|'gfx', width, height, tilesWide, dataSize (for gfx only) } }
export interface PikachuEmotionEntry {
  offset: number;
  type: 'pic' | 'gfx';
  width: number;
  height: number;
  tilesWide: number;
  dataSize: number; // raw 2bpp byte count (only used for gfx)
}

export const PIKACHU_EMOTION_SPRITES: Record<string, PikachuEmotionEntry> = {
  'e4000': { offset: symToOffset(0x39, 0x4000), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e40cc': { offset: symToOffset(0x39, 0x40cc), type: 'gfx', width: 40, height: 8,  tilesWide: 5, dataSize: 80 },
  'e411c': { offset: symToOffset(0x39, 0x411c), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e41d2': { offset: symToOffset(0x39, 0x41d2), type: 'gfx', width: 40, height: 16, tilesWide: 5, dataSize: 160 },
  'e4272': { offset: symToOffset(0x39, 0x4272), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e4323': { offset: symToOffset(0x39, 0x4323), type: 'gfx', width: 16, height: 24, tilesWide: 2, dataSize: 96 },
  'e4383': { offset: symToOffset(0x39, 0x4383), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e444b': { offset: symToOffset(0x39, 0x444b), type: 'gfx', width: 40, height: 32, tilesWide: 5, dataSize: 320 },
  'e458b': { offset: symToOffset(0x39, 0x458b), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e463b': { offset: symToOffset(0x39, 0x463b), type: 'gfx', width: 16, height: 16, tilesWide: 2, dataSize: 64 },
  'e467b': { offset: symToOffset(0x39, 0x467b), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e472e': { offset: symToOffset(0x39, 0x472e), type: 'gfx', width: 16, height: 16, tilesWide: 2, dataSize: 64 },
  'e476e': { offset: symToOffset(0x39, 0x476e), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e4841': { offset: symToOffset(0x39, 0x4841), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e49d1': { offset: symToOffset(0x39, 0x49d1), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e4a99': { offset: symToOffset(0x39, 0x4a99), type: 'gfx', width: 40, height: 16, tilesWide: 5, dataSize: 160 },
  'e4b39': { offset: symToOffset(0x39, 0x4b39), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e4bde': { offset: symToOffset(0x39, 0x4bde), type: 'gfx', width: 16, height: 24, tilesWide: 2, dataSize: 96 },
  'e4c3e': { offset: symToOffset(0x39, 0x4c3e), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e4ce0': { offset: symToOffset(0x39, 0x4ce0), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e4e70': { offset: symToOffset(0x39, 0x4e70), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5000': { offset: symToOffset(0x39, 0x5000), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e50af': { offset: symToOffset(0x39, 0x50af), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e718f': { offset: symToOffset(0x39, 0x718f), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 }, // PikachuConfused1GFX
  'e731f': { offset: symToOffset(0x39, 0x731f), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 }, // PikachuConfused2GFX
  // V2c CP2: waking-sequence overlays for emotion 26 (PikaPicAnimScript_WakeUp)
  'e7b83': { offset: symToOffset(0x39, 0x7b83), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e7d13': { offset: symToOffset(0x39, 0x7d13), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e523f': { offset: symToOffset(0x39, 0x523f), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e52fe': { offset: symToOffset(0x39, 0x52fe), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e548e': { offset: symToOffset(0x39, 0x548e), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5541': { offset: symToOffset(0x39, 0x5541), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e56d1': { offset: symToOffset(0x39, 0x56d1), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5794': { offset: symToOffset(0x39, 0x5794), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5924': { offset: symToOffset(0x39, 0x5924), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e59ed': { offset: symToOffset(0x39, 0x59ed), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5b7d': { offset: symToOffset(0x39, 0x5b7d), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5c4d': { offset: symToOffset(0x39, 0x5c4d), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5ddd': { offset: symToOffset(0x39, 0x5ddd), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e5e90': { offset: symToOffset(0x39, 0x5e90), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e6340': { offset: symToOffset(0x39, 0x6340), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e63f7': { offset: symToOffset(0x39, 0x63f7), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e6587': { offset: symToOffset(0x39, 0x6587), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e6646': { offset: symToOffset(0x39, 0x6646), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  // D2 checkpoint-02: PikachuScared1GFX / PikachuScared2GFX.
  'e6e6f': { offset: symToOffset(0x39, 0x6e6f), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'e6fff': { offset: symToOffset(0x39, 0x6fff), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'f0cf4': { offset: symToOffset(0x3c, 0x4cf4), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
  'f0abf': { offset: symToOffset(0x3c, 0x4abf), type: 'pic', width: 40, height: 40, tilesWide: 5, dataSize: 400 }, // PikachuSurprised1Pic
  'f0b64': { offset: symToOffset(0x3c, 0x4b64), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 }, // PikachuSurprised2GFX
  'f0d82': { offset: symToOffset(0x3c, 0x4d82), type: 'gfx', width: 40, height: 40, tilesWide: 5, dataSize: 400 },
};

// Healing machine animation tiles
export const HEAL_MACHINE_GFX  = symToOffset(0x1c, 0x450b);  // PokeCenterFlashingMonitorAndHealBall — 2bpp, 2 tiles

// Town map
export const TOWN_MAP_TILES     = symToOffset(0x04, 0x5138);  // WorldMapTileGraphics — 2bpp, 16 tiles
export const TOWN_MAP_CURSOR    = symToOffset(0x1c, 0x4fc4);  // TownMapCursor — 1bpp, 4 tiles
export const MON_NEST_ICON      = symToOffset(0x1c, 0x574b);  // MonNestIcon — 1bpp, 1 tile
export const TOWN_MAP_ORDER     = symToOffset(0x1c, 0x4f95);  // TownMapOrder (engine/items/town_map.asm)
// Prize Room's PrizeDifferentMenuPtrs and PrizeMonLevels (data/events/prizes.asm, engine/events/prize_menu.asm).
export const PRIZE_MENU_POINTERS = symToOffset(0x14, 0x67ae);
export const PRIZE_MON_LEVELS = symToOffset(0x14, 0x68ea);
export const TOWN_MAP_ORDER_END = symToOffset(0x1c, 0x4fc4);  // TownMapOrderEnd
export const TOWN_MAP_EXTERNAL_ENTRIES = symToOffset(0x1c, 0x539c); // ExternalMapEntries
export const TOWN_MAP_INTERNAL_ENTRIES = symToOffset(0x1c, 0x540b); // InternalMapEntries
export const TOWN_MAP_NAMES_BANK = 0x1c;
export const TOWN_MAP_UP_ARROW   = symToOffset(0x1c, 0x511e); // TownMapUpArrow, one 1bpp tile

// Pokedex
export const POKEDEX_TILES      = symToOffset(0x04, 0x5018);  // PokedexTileGraphics — 2bpp, 18 tiles

// Trainer card
export const TRAINER_INFO_GFX   = symToOffset(0x3d, 0x5c24);  // TrainerInfoTextBoxTileGraphics — 2bpp, 9 tiles
export const CIRCLE_TILE        = symToOffset(0x3d, 0x5e14);  // CircleTile — 2bpp, 1 tile
export const BADGE_NUMBERS_GFX  = symToOffset(0x3d, 0x5e24);  // BadgeNumbersTileGraphics — 2bpp, 8 tiles
export const BADGE_GFX          = symToOffset(0x03, 0x691b);  // GymLeaderFaceAndBadgeTileGraphics — 2bpp, 64 tiles

// Party menu icons (2bpp, each icon is 2 tiles per frame, 2 frames)
// These are at known offsets, each frame is 0x20 bytes (2 tiles)
export const BUG_ICON_FRAME1      = symToOffset(0x1c, 0x5a06);
export const PLANT_ICON_FRAME1    = symToOffset(0x1c, 0x5a26);
export const BUG_ICON_FRAME2      = symToOffset(0x1c, 0x5a46);
export const PLANT_ICON_FRAME2    = symToOffset(0x1c, 0x5a66);
export const SNAKE_ICON_FRAME1    = symToOffset(0x1c, 0x5a86);
export const QUADRUPED_ICON_FRAME1 = symToOffset(0x1c, 0x5aa6);
export const SNAKE_ICON_FRAME2    = symToOffset(0x1c, 0x5ac6);
export const QUADRUPED_ICON_FRAME2 = symToOffset(0x1c, 0x5ae6);

/** PickUpItemText (home bank, 00:23ef): the TextPointers entry of every item ball.
 *  A CPU address, not a file offset. The object's item flag alone isn't enough —
 *  Yellow's BluesHouse Daisy and Town Map objects carry a stray item byte of 0. */
export const PICK_UP_ITEM_TEXT_ADDR = 0x23ef;

// ── Map Text Pointers (for NPC dialogue / sign text extraction) ──
// Each map's TextPointers table: array of 2-byte pointers to text handlers.
// Text handlers starting with 0x17 (TX_FAR) contain a 3-byte far pointer to actual text.
export const MAP_TEXT_PTRS: Record<string, { offset: number; bank: number; count: number }> = {
  Route3: { offset: symToOffset(0x15, 0x5525), bank: 0x15, count: 10 },
  Route4: { offset: symToOffset(0x15, 0x5685), bank: 0x15, count: 6 },
  Route9: { offset: symToOffset(0x15, 0x56e9), bank: 0x15, count: 11 },
  Route10: { offset: symToOffset(0x16, 0x51eb), bank: 0x16, count: 10 },
  RockTunnelPokecenter: { offset: symToOffset(0x12, 0x5342), bank: 0x12, count: 5 },
  LavenderTown: { offset: symToOffset(0x11, 0x410e), bank: 0x11, count: 9 },
  RockTunnel1F: { offset: symToOffset(0x11, 0x4596), bank: 0x11, count: 8 },
  RockTunnelB1F: { offset: symToOffset(0x11, 0x6273), bank: 0x11, count: 8 },
  // D2 checkpoint-01 (scripts/Lavender*.asm).
  LavenderPokecenter: { offset: symToOffset(0x17, 0x47ae), bank: 0x17, count: 5 },
  LavenderMart: { offset: symToOffset(0x17, 0x4811), bank: 0x17, count: 3 },
  MrFujisHouse: { offset: symToOffset(0x07, 0x51b4), bank: 0x07, count: 6 },
  LavenderCuboneHouse: { offset: symToOffset(0x07, 0x52ba), bank: 0x07, count: 2 },
  NameRatersHouse: { offset: symToOffset(0x07, 0x535c), bank: 0x07, count: 1 },
  // D2 checkpoint-02 (scripts/PokemonTower{1F,2F}.asm).
  PokemonTower1F: { offset: symToOffset(0x18, 0x4430), bank: 0x18, count: 5 },
  PokemonTower2F: { offset: symToOffset(0x18, 0x45da), bank: 0x18, count: 2 },
  // D2 checkpoint-03 (scripts/PokemonTower{3F,4F}.asm).
  PokemonTower3F: { offset: symToOffset(0x18, 0x46d4), bank: 0x18, count: 4 },
  PokemonTower4F: { offset: symToOffset(0x18, 0x47fe), bank: 0x18, count: 6 },
  // D2 checkpoint-04 (scripts/PokemonTower{5F,6F}.asm).
  PokemonTower5F: { offset: symToOffset(0x18, 0x498a), bank: 0x18, count: 7 },
  PokemonTower6F: { offset: symToOffset(0x18, 0x4ba0), bank: 0x18, count: 7 },
  PokemonTower7F: { offset: symToOffset(0x18, 0x4ef4), bank: 0x18, count: 6 },
  Route5: { offset: symToOffset(0x15, 0x56c9), bank: 0x15, count: 1 },
  // E2 checkpoint-03 (scripts/Daycare.asm).
  Daycare: { offset: symToOffset(0x15, 0x6242), bank: 0x15, count: 1 },
  Route5Gate: { offset: symToOffset(0x07, 0x58ae), bank: 0x07, count: 3 },
  UndergroundPathRoute5: { offset: symToOffset(0x17, 0x55bb), bank: 0x17, count: 1 },
  Route6: { offset: symToOffset(0x16, 0x4f60), bank: 0x16, count: 7 },
  Route6Gate: { offset: symToOffset(0x07, 0x59c2), bank: 0x07, count: 3 },
  UndergroundPathRoute6: { offset: symToOffset(0x17, 0x5602), bank: 0x17, count: 1 },
  // D3 checkpoint-01 (notes/305-d3-plan.md §4.1).
  Route7: { offset: symToOffset(0x12, 0x40ef), bank: 0x12, count: 1 },
  Route8: { offset: symToOffset(0x16, 0x506b), bank: 0x16, count: 10 },
  Route7Gate: { offset: symToOffset(0x07, 0x5a89), bank: 0x07, count: 3 },
  Route8Gate: { offset: symToOffset(0x07, 0x5b4b), bank: 0x07, count: 3 },
  UndergroundPathRoute7: { offset: symToOffset(0x17, 0x563f), bank: 0x17, count: 1 },
  UndergroundPathRoute8: { offset: symToOffset(0x07, 0x5b9b), bank: 0x07, count: 1 },
  // D3 checkpoint-02 (scripts/CeladonCity.asm, Celadon buildings and Route16.asm).
  CeladonCity: { offset: symToOffset(0x06, 0x5a5f), bank: 0x06, count: 18 },
  // D4 checkpoint-01 (scripts/GameCorner.asm).
  GameCorner: { offset: symToOffset(0x12, 0x4cae), bank: 0x12, count: 13 },
  // D4 checkpoint-04 (scripts/RocketHideoutB1F.asm).
  RocketHideoutB1F: { offset: symToOffset(0x11, 0x4cb4), bank: 0x11, count: 7 },
  // D4 checkpoint-05 (scripts/RocketHideoutB{2,3}F.asm).
  RocketHideoutB2F: { offset: symToOffset(0x11, 0x5167), bank: 0x11, count: 5 },
  RocketHideoutB3F: { offset: symToOffset(0x11, 0x539a), bank: 0x11, count: 4 },
  // D4 checkpoint-06a (scripts/RocketHideoutB4F.asm, scripts/RocketHideoutElevator.asm).
  RocketHideoutB4F: { offset: symToOffset(0x11, 0x575f), bank: 0x11, count: 13 },
  RocketHideoutElevator: { offset: symToOffset(0x11, 0x59bf), bank: 0x11, count: 1 },
  // D4 checkpoint-02 (scripts/GameCornerPrizeRoom.asm).
  GameCornerPrizeRoom: { offset: symToOffset(0x12, 0x5116), bank: 0x12, count: 5 },
  CeladonPokecenter: { offset: symToOffset(0x12, 0x48c1), bank: 0x12, count: 5 },
  CeladonDiner: { offset: symToOffset(0x12, 0x5178), bank: 0x12, count: 5 },
  CeladonChiefHouse: { offset: symToOffset(0x12, 0x51f8), bank: 0x12, count: 3 },
  CeladonHotel: { offset: symToOffset(0x12, 0x5252), bank: 0x12, count: 3 },
  // D3 checkpoint-03 (scripts/CeladonMansion*.asm).
  CeladonMansion1F: { offset: symToOffset(0x12, 0x45a3), bank: 0x12, count: 5 },
  CeladonMansion2F: { offset: symToOffset(0x12, 0x466a), bank: 0x12, count: 1 },
  CeladonMansion3F: { offset: symToOffset(0x12, 0x46cc), bank: 0x12, count: 8 },
  CeladonMansionRoof: { offset: symToOffset(0x12, 0x4871), bank: 0x12, count: 1 },
  CeladonMansionRoofHouse: { offset: symToOffset(0x07, 0x5646), bank: 0x07, count: 2 },
  // D3 checkpoint-04 (scripts/CeladonMart*.asm).
  CeladonMart1F: { offset: symToOffset(0x11, 0x42c7), bank: 0x11, count: 3 },
  CeladonMart2F: { offset: symToOffset(0x15, 0x60e8), bank: 0x15, count: 5 },
  CeladonMart3F: { offset: symToOffset(0x12, 0x4166), bank: 0x12, count: 17 },
  CeladonMart4F: { offset: symToOffset(0x12, 0x4260), bank: 0x12, count: 4 },
  CeladonMart5F: { offset: symToOffset(0x12, 0x508f), bank: 0x12, count: 5 },
  CeladonMartRoof: { offset: symToOffset(0x12, 0x4466), bank: 0x12, count: 6 },
  // D3 checkpoint-05 (scripts/CeladonMartElevator.asm).
  CeladonMartElevator: { offset: symToOffset(0x12, 0x4567), bank: 0x12, count: 1 },
  // D3 checkpoint-06 (scripts/CeladonGym.asm).
  CeladonGym: { offset: symToOffset(0x12, 0x49bd), bank: 0x12, count: 11 },
  // F1 checkpoint-05 (scripts/FuchsiaGym.asm).
  FuchsiaGym: { offset: symToOffset(0x1d, 0x4c7d), bank: 0x1d, count: 11 },
  // G2 checkpoint-02 (scripts/SaffronGym.asm).
  SaffronGym: { offset: symToOffset(0x17, 0x4fa1), bank: 0x17, count: 12 },
  // H2 checkpoint-04 (scripts/CinnabarGym.asm).
  CinnabarGym: { offset: symToOffset(0x1d, 0x50ab), bank: 0x1d, count: 12 },
  // F2 checkpoint-03 (scripts/WardensHouse.asm).
  WardensHouse: { offset: symToOffset(0x1d, 0x4911), bank: 0x1d, count: 5 },
  Route16: { offset: symToOffset(0x16, 0x5855), bank: 0x16, count: 11 },
  // F1 checkpoint-04a (scripts/Route17.asm).
  Route17: { offset: symToOffset(0x15, 0x5ba7), bank: 0x15, count: 16 },
  // F1 checkpoint-04b (scripts/Route18.asm and both Route18 gate floors).
  Route18: { offset: symToOffset(0x16, 0x597c), bank: 0x16, count: 5 },
  Route18Gate1F: { offset: symToOffset(0x12, 0x58a4), bank: 0x12, count: 2 },
  Route18Gate2F: { offset: symToOffset(0x12, 0x590f), bank: 0x12, count: 3 },
  // E1 checkpoint-02 (scripts/Route16Gate{1,2}F.asm).
  Route16Gate1F: { offset: symToOffset(0x12, 0x56f1), bank: 0x12, count: 3 },
  Route16Gate2F: { offset: symToOffset(0x12, 0x57a5), bank: 0x12, count: 4 },
  // F2 checkpoint-05 (scripts/Route16FlyHouse.asm).
  Route16FlyHouse: { offset: symToOffset(0x07, 0x5f05), bank: 0x07, count: 2 },
  // E1 checkpoint-03 (scripts/Route12.asm and Route12Gate{1,2}F.asm).
  Route12: { offset: symToOffset(0x16, 0x5511), bank: 0x16, count: 14 },
  Route12Gate1F: { offset: symToOffset(0x12, 0x549e), bank: 0x12, count: 1 },
  Route12Gate2F: { offset: symToOffset(0x12, 0x54fa), bank: 0x12, count: 3 },
  Route12SuperRodHouse: { offset: symToOffset(0x15, 0x64b4), bank: 0x15, count: 1 },
  // F1 checkpoint-01 (scripts/Route11.asm and Route11Gate{1,2}F.asm).
  Route11: { offset: symToOffset(0x16, 0x5301), bank: 0x16, count: 11 },
  Route11Gate1F: { offset: symToOffset(0x12, 0x53a5), bank: 0x12, count: 1 },
  Route11Gate2F: { offset: symToOffset(0x12, 0x53ed), bank: 0x12, count: 4 },
  // F1 checkpoint-02 (scripts/Route13.asm through Route15Gate2F.asm).
  Route13: { offset: symToOffset(0x15, 0x584b), bank: 0x15, count: 13 },
  Route14: { offset: symToOffset(0x15, 0x5a00), bank: 0x15, count: 11 },
  Route15: { offset: symToOffset(0x16, 0x5663), bank: 0x16, count: 12 },
  Route15Gate1F: { offset: symToOffset(0x12, 0x559c), bank: 0x12, count: 1 },
  Route15Gate2F: { offset: symToOffset(0x12, 0x55e4), bank: 0x12, count: 2 },
  // F1 checkpoint-03 (scripts/Fuchsia*.asm; the Gym is checkpoint-05).
  FuchsiaCity: { offset: symToOffset(0x06, 0x5b2e), bank: 0x06, count: 24 },
  FuchsiaMart: { offset: symToOffset(0x07, 0x5695), bank: 0x07, count: 3 },
  FuchsiaBillsGrandpasHouse: { offset: symToOffset(0x1d, 0x4861), bank: 0x1d, count: 3 },
  FuchsiaPokecenter: { offset: symToOffset(0x1d, 0x48ae), bank: 0x1d, count: 5 },
  FuchsiaMeetingRoom: { offset: symToOffset(0x1d, 0x4e8f), bank: 0x1d, count: 3 },
  FuchsiaGoodRodHouse: { offset: symToOffset(0x15, 0x616f), bank: 0x15, count: 1 },
  // H2 checkpoint-01 (scripts/CinnabarIsland.asm, CinnabarPokecenter.asm, CinnabarMart.asm).
  CinnabarIsland: { offset: symToOffset(0x07, 0x432a), bank: 0x07, count: 8 },
  CinnabarPokecenter: { offset: symToOffset(0x1d, 0x56ad), bank: 0x1d, count: 5 },
  CinnabarMart: { offset: symToOffset(0x1d, 0x5710), bank: 0x1d, count: 3 },
  // H2 checkpoint-02 (the four Lab maps' TextPointers tables).
  CinnabarLab: { offset: symToOffset(0x1d, 0x540b), bank: 0x1d, count: 5 },
  CinnabarLabTradeRoom: { offset: symToOffset(0x1d, 0x549f), bank: 0x1d, count: 3 },
  CinnabarLabMetronomeRoom: { offset: symToOffset(0x1d, 0x5505), bank: 0x1d, count: 5 },
  CinnabarLabFossilRoom: { offset: symToOffset(0x1d, 0x55af), bank: 0x1d, count: 2 },
  // H2 checkpoint-03a (the four Mansion floors' TextPointers tables).
  PokemonMansion1F: { offset: symToOffset(0x11, 0x43cd), bank: 0x11, count: 4 },
  PokemonMansion2F: { offset: symToOffset(0x14, 0x6076), bank: 0x14, count: 5 },
  PokemonMansion3F: { offset: symToOffset(0x14, 0x62b3), bank: 0x14, count: 6 },
  PokemonMansionB1F: { offset: symToOffset(0x14, 0x645f), bank: 0x14, count: 9 },
  // G1 checkpoint-01 (Saffron City and four ordinary buildings).
  SaffronCity: { offset: symToOffset(0x14, 0x4c03), bank: 0x14, count: 25 },
  SaffronPokecenter: { offset: symToOffset(0x17, 0x5431), bank: 0x17, count: 5 },
  SaffronMart: { offset: symToOffset(0x17, 0x5302), bank: 0x17, count: 3 },
  SaffronPidgeyHouse: { offset: symToOffset(0x07, 0x56ea), bank: 0x07, count: 4 },
  MrPsychicsHouse: { offset: symToOffset(0x07, 0x5749), bank: 0x07, count: 1 },
  // G2 checkpoint-01 (scripts/CopycatsHouse1F.asm, CopycatsHouse2F.asm, FightingDojo.asm).
  CopycatsHouse1F: { offset: symToOffset(0x1d, 0x5755), bank: 0x1d, count: 3 },
  CopycatsHouse2F: { offset: symToOffset(0x17, 0x4b6a), bank: 0x17, count: 7 },
  FightingDojo: { offset: symToOffset(0x17, 0x4cf9), bank: 0x17, count: 8 },
  // G1 checkpoint-02a (scripts/SilphCo1F.asm through SilphCo5F.asm).
  SilphCo1F: { offset: symToOffset(0x17, 0x535f), bank: 0x17, count: 1 },
  SilphCo2F: { offset: symToOffset(0x16, 0x5d21), bank: 0x16, count: 5 },
  SilphCo3F: { offset: symToOffset(0x16, 0x5f5f), bank: 0x16, count: 4 },
  SilphCo4F: { offset: symToOffset(0x06, 0x5eaa), bank: 0x06, count: 7 },
  SilphCo5F: { offset: symToOffset(0x06, 0x60c6), bank: 0x06, count: 11 },
  // G1 checkpoint-03 (scripts/SilphCo6F.asm through SilphCoElevator.asm).
  SilphCo6F: { offset: symToOffset(0x06, 0x6300), bank: 0x06, count: 10 },
  SilphCo7F: { offset: symToOffset(0x14, 0x5d68), bank: 0x14, count: 15 },
  SilphCo8F: { offset: symToOffset(0x15, 0x65af), bank: 0x15, count: 4 },
  SilphCo9F: { offset: symToOffset(0x17, 0x5796), bank: 0x17, count: 4 },
  SilphCo10F: { offset: symToOffset(0x16, 0x6121), bank: 0x16, count: 6 },
  // G1 checkpoint-04 (scripts/SilphCo11F.asm).
  SilphCo11F: { offset: symToOffset(0x18, 0x6476), bank: 0x18, count: 10 },
  SilphCoElevator: { offset: symToOffset(0x11, 0x5a87), bank: 0x11, count: 1 },
  // F2 checkpoint-01 (scripts/SafariZoneGate.asm, scripts/SafariZoneCenter.asm).
  SafariZoneGate: { offset: symToOffset(0x1d, 0x4b55), bank: 0x1d, count: 6 },
  SafariZoneCenter: { offset: symToOffset(0x11, 0x5e09), bank: 0x11, count: 3 },
  SafariZoneEast: { offset: symToOffset(0x11, 0x5ac2), bank: 0x11, count: 7 },
  SafariZoneNorth: { offset: symToOffset(0x11, 0x5c02), bank: 0x11, count: 7 },
  SafariZoneWest: { offset: symToOffset(0x12, 0x6369), bank: 0x12, count: 8 },
  SafariZoneCenterRestHouse: { offset: symToOffset(0x11, 0x5f44), bank: 0x11, count: 2 },
  SafariZoneSecretHouse: { offset: symToOffset(0x12, 0x64cb), bank: 0x12, count: 1 },
  SafariZoneWestRestHouse: { offset: symToOffset(0x11, 0x5f82), bank: 0x11, count: 3 },
  SafariZoneEastRestHouse: { offset: symToOffset(0x11, 0x5fcd), bank: 0x11, count: 3 },
  SafariZoneNorthRestHouse: { offset: symToOffset(0x11, 0x6018), bank: 0x11, count: 3 },
  // Note 249 (Pallet's south edge): Route 21's nine TextPointers, one trainer header each (scripts/Route21.asm).
  Route21: { offset: symToOffset(0x15, 0x5ef4), bank: 0x15, count: 9 },
  // H1 checkpoint-01 (scripts/Route19.asm, Route20.asm and SummerBeachHouse.asm).
  Route19: { offset: symToOffset(0x15, 0x5d71), bank: 0x15, count: 11 },
  Route20: { offset: symToOffset(0x14, 0x4d22), bank: 0x14, count: 12 },
  SummerBeachHouse: { offset: symToOffset(0x3c, 0x621e), bank: 0x3c, count: 6 },
  // H1 checkpoint-02a (scripts/SeafoamIslands1F.asm .. B4F.asm): each floor's TextPointers.
  SeafoamIslands1F: { offset: symToOffset(0x11, 0x48ec), bank: 0x11, count: 2 },
  SeafoamIslandsB1F: { offset: symToOffset(0x11, 0x65e1), bank: 0x11, count: 2 },
  SeafoamIslandsB2F: { offset: symToOffset(0x11, 0x671d), bank: 0x11, count: 2 },
  SeafoamIslandsB3F: { offset: symToOffset(0x11, 0x6909), bank: 0x11, count: 6 },
  SeafoamIslandsB4F: { offset: symToOffset(0x11, 0x6aee), bank: 0x11, count: 5 },
  Route24: { offset: symToOffset(0x14, 0x5404), bank: 0x14, count: 9 },
  // I1 checkpoint-03 (scripts/Route22Gate.asm, Route23.asm).
  Route22Gate: { offset: symToOffset(0x07, 0x5fef), bank: 0x07, count: 1 },
  Route23: { offset: symToOffset(0x14, 0x52b0), bank: 0x14, count: 8 },
  // I1 checkpoint-04a (scripts/VictoryRoad1F.asm, 2F.asm, 3F.asm).
  VictoryRoad1F: { offset: symToOffset(0x17, 0x5971), bank: 0x17, count: 7 },
  VictoryRoad2F: { offset: symToOffset(0x14, 0x585d), bank: 0x14, count: 13 },
  VictoryRoad3F: { offset: symToOffset(0x11, 0x4ac4), bank: 0x11, count: 10 },
  // I2 checkpoint-01 (scripts/IndigoPlateauLobby.asm and the Elite Four rooms).
  IndigoPlateauLobby: { offset: symToOffset(0x06, 0x5d75), bank: 0x06, count: 6 },
  LoreleisRoom: { offset: symToOffset(0x1d, 0x5ad1), bank: 0x1d, count: 2 },
  BrunosRoom: { offset: symToOffset(0x1d, 0x5c28), bank: 0x1d, count: 2 },
  AgathasRoom: { offset: symToOffset(0x1d, 0x5d85), bank: 0x1d, count: 2 },
  // I2 checkpoint-02 (scripts/LancesRoom.asm, scripts/ChampionsRoom.asm).
  LancesRoom: { offset: symToOffset(0x16, 0x6330), bank: 0x16, count: 1 },
  ChampionsRoom: { offset: symToOffset(0x1d, 0x5956), bank: 0x1d, count: 5 },
  Route25: { offset: symToOffset(0x14, 0x5663), bank: 0x14, count: 11 },
  BillsHouse: { offset: symToOffset(0x07, 0x6247), bank: 0x07, count: 4 },
  MtMoon1F: { offset: symToOffset(0x12, 0x5978), bank: 0x12, count: 14 },
  MtMoonB1F: { offset: symToOffset(0x14, 0x5a88), bank: 0x14, count: 1 },
  MtMoonB2F: { offset: symToOffset(0x12, 0x5f9c), bank: 0x12, count: 14 },
  MtMoonPokecenter: { offset: symToOffset(0x12, 0x52bb), bank: 0x12, count: 7 },
  PalletTown:          { offset: symToOffset(0x06, 0x4faa), bank: 0x06, count: 8 },
  Route1:              { offset: symToOffset(0x07, 0x435c), bank: 0x07, count: 3 },
  Route22:             { offset: symToOffset(0x14, 0x5169), bank: 0x14, count: 3 },
  ViridianCity:        { offset: symToOffset(0x06, 0x5213), bank: 0x06, count: 16 },
  RedsHouse1F:         { offset: symToOffset(0x12, 0x4106), bank: 0x12, count: 2 },
  RedsHouse2F:         { offset: symToOffset(0x17, 0x40c7), bank: 0x17, count: 0 },
  BluesHouse:          { offset: symToOffset(0x06, 0x5c55), bank: 0x06, count: 3 },
  OaksLab:             { offset: symToOffset(0x07, 0x4910), bank: 0x07, count: 27 },
  ViridianPokecenter:  { offset: symToOffset(0x11, 0x4263), bank: 0x11, count: 5 },
  ViridianMart:        { offset: symToOffset(0x07, 0x4d0d), bank: 0x07, count: 2 },
  ViridianSchoolHouse: { offset: symToOffset(0x07, 0x4d7d), bank: 0x07, count: 3 },
  // I1 checkpoint-01 (scripts/ViridianGym.asm).
  ViridianGym: { offset: symToOffset(0x1d, 0x4229), bank: 0x1d, count: 14 },
  ViridianNicknameHouse: { offset: symToOffset(0x07, 0x4dd6), bank: 0x07, count: 4 },
  // V1 — Route 2 + Viridian Forest (pokeyellow.sym, pret symbols branch)
  Route2:              { offset: symToOffset(0x15, 0x54fa), bank: 0x15, count: 4 },
  Route2Gate:          { offset: symToOffset(0x17, 0x54e1), bank: 0x17, count: 2 },
  Route2TradeHouse:    { offset: symToOffset(0x07, 0x57fa), bank: 0x07, count: 2 },
  DiglettsCave: { offset: symToOffset(0x18, 0x5f88), bank: 0x18, count: 0 },
  DiglettsCaveRoute11: { offset: symToOffset(0x07, 0x5ecd), bank: 0x07, count: 1 },
  DiglettsCaveRoute2:  { offset: symToOffset(0x07, 0x57c2), bank: 0x07, count: 1 },
  ViridianForest:      { offset: symToOffset(0x18, 0x5112), bank: 0x18, count: 16 },
  ViridianForestSouthGate: { offset: symToOffset(0x17, 0x556a), bank: 0x17, count: 2 },
  ViridianForestNorthGate: { offset: symToOffset(0x17, 0x5494), bank: 0x17, count: 2 },
  // V2 Pewter — note 60 §13.1, pret symbols.
  PewterCity:          { offset: symToOffset(0x06, 0x5448), bank: 0x06, count: 14 },
  PewterPokecenter:    { offset: symToOffset(0x17, 0x4486), bank: 0x17, count: 6 },
  PewterMart:          { offset: symToOffset(0x1d, 0x44f3), bank: 0x1d, count: 3 },
  CeruleanCity:        { offset: symToOffset(0x06, 0x56cd), bank: 0x06, count: 17 },
  CeruleanPokecenter:  { offset: symToOffset(0x17, 0x4507), bank: 0x17, count: 5 },
  CeruleanMart:        { offset: symToOffset(0x17, 0x4766), bank: 0x17, count: 3 },
  // C1 checkpoint-03: Vermilion City (14 pointers), its Pokecenter (5) and Mart (3).
  VermilionCity:       { offset: symToOffset(0x06, 0x592b), bank: 0x06, count: 14 },
  VermilionDock:       { offset: symToOffset(0x07, 0x55c7), bank: 0x07, count: 1 },
  SSAnne1F:            { offset: symToOffset(0x18, 0x52b4), bank: 0x18, count: 2 },
  SSAnne2F:            { offset: symToOffset(0x18, 0x5509), bank: 0x18, count: 3 },
  SSAnne2FRooms:       { offset: symToOffset(0x18, 0x5b8d), bank: 0x18, count: 13 },
  SSAnne3F:            { offset: symToOffset(0x11, 0x49ce), bank: 0x11, count: 1 },
  SSAnneBow:           { offset: symToOffset(0x18, 0x56f5), bank: 0x18, count: 5 },
  SSAnne1FRooms:       { offset: symToOffset(0x18, 0x59b8), bank: 0x18, count: 11 },
  SSAnneB1F:           { offset: symToOffset(0x18, 0x565f), bank: 0x18, count: 0 },
  SSAnneB1FRooms:      { offset: symToOffset(0x18, 0x5d85), bank: 0x18, count: 11 },
  SSAnneKitchen:       { offset: symToOffset(0x18, 0x57e5), bank: 0x18, count: 7 },
  SSAnneCaptainsRoom:  { offset: symToOffset(0x18, 0x58d5), bank: 0x18, count: 3 },
  VermilionPokecenter: { offset: symToOffset(0x17, 0x4877), bank: 0x17, count: 5 },
  VermilionMart:       { offset: symToOffset(0x17, 0x48da), bank: 0x17, count: 3 },
  // C1 checkpoint-04: the three small Vermilion houses (Pidgey 3, guru 1, gentleman 1).
  VermilionPidgeyHouse: { offset: symToOffset(0x07, 0x5408), bank: 0x07, count: 3 },
  VermilionOldRodHouse: { offset: symToOffset(0x15, 0x6063), bank: 0x15, count: 1 },
  VermilionTradeHouse:  { offset: symToOffset(0x06, 0x5d14), bank: 0x06, count: 1 },
  PokemonFanClub:       { offset: symToOffset(0x16, 0x5a93), bank: 0x16, count: 6 },
  CeruleanTrashedHouse: { offset: symToOffset(0x07, 0x4ed3), bank: 0x07, count: 3 },
  CeruleanBadgeHouse: { offset: symToOffset(0x1d, 0x4659), bank: 0x1d, count: 1 },
  CeruleanMelaniesHouse: { offset: symToOffset(0x07, 0x4f44), bank: 0x07, count: 4 },
  BikeShop: { offset: symToOffset(0x07, 0x5048), bank: 0x07, count: 3 },
  PewterNidoranHouse:  { offset: symToOffset(0x07, 0x4e40), bank: 0x07, count: 3 },
  PewterSpeechHouse:   { offset: symToOffset(0x07, 0x4e95), bank: 0x07, count: 2 },
  // V3 Museum + Gym — note 88, pret symbols.
  Museum1F:            { offset: symToOffset(0x17, 0x4124), bank: 0x17, count: 5 },
  Museum2F:            { offset: symToOffset(0x17, 0x41c4), bank: 0x17, count: 7 },
  PewterGym:           { offset: symToOffset(0x17, 0x4312), bank: 0x17, count: 6 },
  CeruleanGym:         { offset: symToOffset(0x17, 0x461a), bank: 0x17, count: 7 },
  VermilionGym:        { offset: symToOffset(0x17, 0x49de), bank: 0x17, count: 8 },
};

// ── Palette Data ──────────────────────────────────────────────
export const MONSTER_PALETTES   = symToOffset(0x1c, 0x6921);
export const SUPER_PALETTES     = symToOffset(0x1c, 0x69b9);

// ── Audio Data ────────────────────────────────────────────────
export const SFX_HEADERS_1      = symToOffset(0x02, 0x4000);
export const SFX_HEADERS_2      = symToOffset(0x08, 0x4000);
export const SFX_HEADERS_3      = symToOffset(0x1f, 0x4000);
export const SFX_HEADERS_4      = symToOffset(0x20, 0x4000);

// Banks for pointer resolution
export const EVOS_MOVES_BANK    = 0x0e;
export const WILD_DATA_BANK     = 0x03;
export const TRAINER_DATA_BANK  = 0x0e;
export const POKEDEX_BANK       = 0x10;

// LedgeHoppingShadow — 1bpp, 1 tile
export const LEDGE_HOPPING_SHADOW = symToOffset(0x06, 0x6893);

// Pikachu's scripted-movement interpreter (engine/pikachu/pikachu_movement.asm, A6e)
export const PIKACHU_MOVEMENT_DATABASE = symToOffset(0x3f, 0x53b0); // 63 records × 4 bytes
export const PIKACHU_MOVEMENT_SINE     = symToOffset(0x3f, 0x5938); // SineWave: 32 words
/** The movement byte programs today's callers run: offset and exact length (with $3f).
 *  ViridianCityPikachuMovementData is 3c:5a0a — the operand of ViridianCityMovePikachu's
 *  `ld hl` (21 0a 5a); identical bytes at 3c:5e2b belong to another map. */
export const PIKACHU_MOVEMENT_PROGRAMS = {
  viridianStepAside: { offset: symToOffset(0x3c, 0x5a0a), length: 5 }, // ViridianCityPikachuMovementData
  oaksLab1:          { offset: symToOffset(0x3c, 0x5bf9), length: 5 }, // OaksLabPikachuMovementData1
  oaksLab2:          { offset: symToOffset(0x3c, 0x5bfe), length: 5 }, // OaksLabPikachuMovementData2
  nurse1:            { offset: symToOffset(0x3f, 0x5294), length: 5 }, // PikachuWalksToNurseJoy.PikaMovementData1
  nurse2:            { offset: symToOffset(0x3f, 0x5299), length: 4 }, // .PikaMovementData2
  nurse3:            { offset: symToOffset(0x3f, 0x529d), length: 4 }, // .PikaMovementData3
  emotion_fd218:     { offset: symToOffset(0x3f, 0x5218), length: 6 }, // PikachuMovementData_TurnAwayFromPlayer
  emotion_fd21e:     { offset: symToOffset(0x3f, 0x521e), length: 6 }, // PikachuMovementData_TurnToSide
  emotion_fd224:     { offset: symToOffset(0x3f, 0x5224), length: 8 }, // PikachuMovementData_FastJump
  emotion_fd230:     { offset: symToOffset(0x3f, 0x5230), length: 8 }, // PikachuMovementData_Jump
  // B1 checkpoint-05a: the Mt. Moon B2F fossil avoidance programs (raw $33/$34 commands; pret scripts/MtMoonB2F.asm:171-190).
  mtMoonAvoidDomeFossil:  { offset: symToOffset(0x12, 0x5dca), length: 4 }, // PikachuMovementData_AvoidDomeFossil
  mtMoonAvoidHelixFossil: { offset: symToOffset(0x12, 0x5dd8), length: 4 }, // PikachuMovementData_AvoidHelixFossil
  billsHouseConfused: { offset: symToOffset(0x3c, 0x6505), length: 6 },
  billsHouseWatchPlayer1: { offset: symToOffset(0x3c, 0x651c), length: 5 },
  billsHouseWatchPlayer2: { offset: symToOffset(0x3c, 0x6521), length: 7 },
  billsHouseEnterSeparatorDown: { offset: symToOffset(0x07, 0x614d), length: 5 },
  billsHouseEnterSeparatorNotDown: { offset: symToOffset(0x07, 0x6152), length: 8 },
  billsHouseExitSeparator: { offset: symToOffset(0x07, 0x61dc), length: 3 },
  pokemonFanClubPikachuRunsToClefairy: { offset: symToOffset(0x16, 0x5a8c), length: 7 },
  // scripts/PokemonTower2F_2.asm loads this address; the identical Viridian program is at a different address.
  pokemonTower2F: { offset: symToOffset(0x3c, 0x5e2b), length: 5 },
  // D4 checkpoint-04 (scripts/GameCorner_2.asm): TryApplyPikachuMovementData's guard step.
  gameCornerRocketExit: { offset: symToOffset(0x3c, 0x5f2c), length: 5 },
  // H2 checkpoint-04 (scripts/CinnabarGym.asm): the third trainer's and the other trainers' side-steps.
  cinnabarGymRightAndUp: { offset: symToOffset(0x1d, 0x4f97), length: 5 },
  cinnabarGymDownAndLeft: { offset: symToOffset(0x1d, 0x4f9e), length: 5 },
} as const;

// Internal trade movie graphics and tilemaps (pret symbols).
export const TRADE_GAME_BOY_GFX = symToOffset(0x0e, 0x6a68);
export const TRADE_LINK_CABLE_GFX = symToOffset(0x0e, 0x6c88);
export const TRADE_CABLE_BALL_GFX = symToOffset(0x0e, 0x6d78);
export const TRADE_BUBBLE_GFX = symToOffset(0x1c, 0x5b06);
export const TRADE_GAME_BOY_TILEMAP = symToOffset(0x1e, 0x5d7c);
export const TRADE_LINK_CABLE_TILEMAP = symToOffset(0x1e, 0x5dac);
