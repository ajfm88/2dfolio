// EX-AUTO-GENERATED (generator gone — completed by hand) from include/constants/pokemon.h by extract-decomp-all.mjs
// Manual additions allowed (no script has regenerated include/ since April 2026).
//
// Source: refs/pokeemeraude/include/constants/pokemon.h
// Generated: 2026-04-26

// ─── #define constants ──────────────────────────────────────────────────────
export const TYPE_NONE = 255;
export const TYPE_NORMAL = 0;
export const TYPE_FIGHTING = 1;
export const TYPE_FLYING = 2;
export const TYPE_POISON = 3;
export const TYPE_GROUND = 4;
export const TYPE_ROCK = 5;
export const TYPE_BUG = 6;
export const TYPE_GHOST = 7;
export const TYPE_STEEL = 8;
export const TYPE_MYSTERY = 9;
export const TYPE_FIRE = 10;
export const TYPE_WATER = 11;
export const TYPE_GRASS = 12;
export const TYPE_ELECTRIC = 13;
export const TYPE_PSYCHIC = 14;
export const TYPE_ICE = 15;
export const TYPE_DRAGON = 16;
export const TYPE_DARK = 17;
export const NUMBER_OF_MON_TYPES = 18;
export const EGG_GROUP_NONE = 0;
export const EGG_GROUP_MONSTER = 1;
export const EGG_GROUP_WATER_1 = 2;
export const EGG_GROUP_BUG = 3;
export const EGG_GROUP_FLYING = 4;
export const EGG_GROUP_FIELD = 5;
export const EGG_GROUP_FAIRY = 6;
export const EGG_GROUP_GRASS = 7;
export const EGG_GROUP_HUMAN_LIKE = 8;
export const EGG_GROUP_WATER_3 = 9;
export const EGG_GROUP_MINERAL = 10;
export const EGG_GROUP_AMORPHOUS = 11;
export const EGG_GROUP_WATER_2 = 12;
export const EGG_GROUP_DITTO = 13;
export const EGG_GROUP_DRAGON = 14;
export const EGG_GROUP_NO_EGGS_DISCOVERED = 15;
export const EGG_GROUPS_PER_MON = 2;
export const NATURE_HARDY = 0;
export const NATURE_LONELY = 1;
export const NATURE_BRAVE = 2;
export const NATURE_ADAMANT = 3;
export const NATURE_NAUGHTY = 4;
export const NATURE_BOLD = 5;
export const NATURE_DOCILE = 6;
export const NATURE_RELAXED = 7;
export const NATURE_IMPISH = 8;
export const NATURE_LAX = 9;
export const NATURE_TIMID = 10;
export const NATURE_HASTY = 11;
export const NATURE_SERIOUS = 12;
export const NATURE_JOLLY = 13;
export const NATURE_NAIVE = 14;
export const NATURE_MODEST = 15;
export const NATURE_MILD = 16;
export const NATURE_QUIET = 17;
export const NATURE_BASHFUL = 18;
export const NATURE_RASH = 19;
export const NATURE_CALM = 20;
export const NATURE_GENTLE = 21;
export const NATURE_SASSY = 22;
export const NATURE_CAREFUL = 23;
export const NATURE_QUIRKY = 24;
export const NUM_NATURES = 25;
export const STAT_HP = 0;
export const STAT_ATK = 1;
export const STAT_DEF = 2;
export const STAT_SPEED = 3;
export const STAT_SPATK = 4;
export const STAT_SPDEF = 5;
export const NUM_STATS = 6;
export const STAT_ACC = 6;
export const STAT_EVASION = 7;
/** Raw expr: `(NUM_STATS - 1)` */
export const NUM_NATURE_STATS_EXPR = "(NUM_STATS - 1)";
/** Raw expr: `(NUM_STATS + 2)` */
export const NUM_BATTLE_STATS_EXPR = "(NUM_STATS + 2)";
export const MIN_STAT_STAGE = 0;
export const DEFAULT_STAT_STAGE = 6;
export const MAX_STAT_STAGE = 12;
export const SHINY_ODDS = 8;
export const CHAMPION_RIBBON = 0;
export const COOL_RIBBON_NORMAL = 1;
export const COOL_RIBBON_SUPER = 2;
export const COOL_RIBBON_HYPER = 3;
export const COOL_RIBBON_MASTER = 4;
export const BEAUTY_RIBBON_NORMAL = 5;
export const BEAUTY_RIBBON_SUPER = 6;
export const BEAUTY_RIBBON_HYPER = 7;
export const BEAUTY_RIBBON_MASTER = 8;
export const CUTE_RIBBON_NORMAL = 9;
export const CUTE_RIBBON_SUPER = 10;
export const CUTE_RIBBON_HYPER = 11;
export const CUTE_RIBBON_MASTER = 12;
export const SMART_RIBBON_NORMAL = 13;
export const SMART_RIBBON_SUPER = 14;
export const SMART_RIBBON_HYPER = 15;
export const SMART_RIBBON_MASTER = 16;
export const TOUGH_RIBBON_NORMAL = 17;
export const TOUGH_RIBBON_SUPER = 18;
export const TOUGH_RIBBON_HYPER = 19;
export const TOUGH_RIBBON_MASTER = 20;
export const WINNING_RIBBON = 21;
export const VICTORY_RIBBON = 22;
export const ARTIST_RIBBON = 23;
export const EFFORT_RIBBON = 24;
export const MARINE_RIBBON = 25;
export const LAND_RIBBON = 26;
export const SKY_RIBBON = 27;
export const COUNTRY_RIBBON = 28;
export const NATIONAL_RIBBON = 29;
export const EARTH_RIBBON = 30;
export const WORLD_RIBBON = 31;
/** Raw expr: `MARINE_RIBBON` */
export const FIRST_GIFT_RIBBON_EXPR = "MARINE_RIBBON";
/** Raw expr: `WORLD_RIBBON` */
export const LAST_GIFT_RIBBON_EXPR = "WORLD_RIBBON";
/** Raw expr: `(1 + LAST_GIFT_RIBBON - FIRST_GIFT_RIBBON)` */
export const NUM_GIFT_RIBBONS_EXPR = "(1 + LAST_GIFT_RIBBON - FIRST_GIFT_RIBBON)";
export const MAX_GIFT_RIBBON = 64;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 100;
export const OT_ID_PLAYER_ID = 0;
export const OT_ID_PRESET = 1;
export const OT_ID_RANDOM_NO_SHINY = 2;
export const MON_GIVEN_TO_PARTY = 0;
export const MON_GIVEN_TO_PC = 1;
export const MON_CANT_GIVE = 2;
export const PLAYER_HAS_TWO_USABLE_MONS = 0;
export const PLAYER_HAS_ONE_MON = 1;
export const PLAYER_HAS_ONE_USABLE_MON = 2;
export const MON_ALREADY_KNOWS_MOVE = 65534;
export const MON_HAS_MAX_MOVES = 65535;
export const LEVEL_UP_MOVE_ID = 511;
export const LEVEL_UP_MOVE_LV = 65024;
export const LEVEL_UP_END = 65535;
export const MAX_LEVEL_UP_MOVES = 20;
export const MON_MALE = 0;
export const MON_FEMALE = 254;
export const MON_GENDERLESS = 255;
export const FRIENDSHIP_EVENT_GROW_LEVEL = 0;
export const FRIENDSHIP_EVENT_VITAMIN = 1;
export const FRIENDSHIP_EVENT_BATTLE_ITEM = 2;
export const FRIENDSHIP_EVENT_LEAGUE_BATTLE = 3;
export const FRIENDSHIP_EVENT_LEARN_TMHM = 4;
export const FRIENDSHIP_EVENT_WALKING = 5;
export const FRIENDSHIP_EVENT_FAINT_SMALL = 6;
export const FRIENDSHIP_EVENT_FAINT_FIELD_PSN = 7;
export const FRIENDSHIP_EVENT_FAINT_LARGE = 8;
export const FRIENDSHIP_NONE = 0;
export const FRIENDSHIP_1_TO_49 = 1;
export const FRIENDSHIP_50_TO_99 = 2;
export const FRIENDSHIP_100_TO_149 = 3;
export const FRIENDSHIP_150_TO_199 = 4;
export const FRIENDSHIP_200_TO_254 = 5;
export const FRIENDSHIP_MAX = 6;
export const STANDARD_FRIENDSHIP = 70;
export const MAX_FRIENDSHIP = 255;
export const MAX_SHEEN = 255;
export const MAX_CONDITION = 255;
export const MAX_PER_STAT_IVS = 31;
export const MAX_IV_MASK = 31;
/** Raw expr: `(MAX_PER_STAT_IVS + 1)` */
export const USE_RANDOM_IVS_EXPR = "(MAX_PER_STAT_IVS + 1)";
export const MAX_PER_STAT_EVS = 255;
export const MAX_TOTAL_EVS = 510;
export const EV_ITEM_RAISE_LIMIT = 100;
/** Raw expr: `(1 << 0)` */
export const FLAG_MAKES_CONTACT_EXPR = "(1 << 0)";
/** Raw expr: `(1 << 1)` */
export const FLAG_PROTECT_AFFECTED_EXPR = "(1 << 1)";
/** 1:1 decomp pokemon.h flags: if set, the move is blocked by Detect/Protect. */
export const FLAG_PROTECT_AFFECTED = (1 << 1);
/** Raw expr: `(1 << 2)` */
export const FLAG_MAGIC_COAT_AFFECTED_EXPR = "(1 << 2)";
/** Raw expr: `(1 << 3)` */
export const FLAG_SNATCH_AFFECTED_EXPR = "(1 << 3)";
/** Raw expr: `(1 << 4)` */
export const FLAG_MIRROR_MOVE_AFFECTED_EXPR = "(1 << 4)";
/** Raw expr: `(1 << 5)` */
export const FLAG_KINGS_ROCK_AFFECTED_EXPR = "(1 << 5)";
export const GROWTH_MEDIUM_FAST = 0;
export const GROWTH_ERRATIC = 1;
export const GROWTH_FLUCTUATING = 2;
export const GROWTH_MEDIUM_SLOW = 3;
export const GROWTH_FAST = 4;
export const GROWTH_SLOW = 5;
export const BODY_COLOR_RED = 0;
export const BODY_COLOR_BLUE = 1;
export const BODY_COLOR_YELLOW = 2;
export const BODY_COLOR_GREEN = 3;
export const BODY_COLOR_BLACK = 4;
export const BODY_COLOR_BROWN = 5;
export const BODY_COLOR_PURPLE = 6;
export const BODY_COLOR_GRAY = 7;
export const BODY_COLOR_WHITE = 8;
export const BODY_COLOR_PINK = 9;
export const F_SUMMARY_SCREEN_FLIP_SPRITE = 128;
export const EVO_FRIENDSHIP = 1;
export const EVO_FRIENDSHIP_DAY = 2;
export const EVO_FRIENDSHIP_NIGHT = 3;
export const EVO_LEVEL = 4;
export const EVO_TRADE = 5;
export const EVO_TRADE_ITEM = 6;
export const EVO_ITEM = 7;
export const EVO_LEVEL_ATK_GT_DEF = 8;
export const EVO_LEVEL_ATK_EQ_DEF = 9;
export const EVO_LEVEL_ATK_LT_DEF = 10;
export const EVO_LEVEL_SILCOON = 11;
export const EVO_LEVEL_CASCOON = 12;
export const EVO_LEVEL_NINJASK = 13;
export const EVO_LEVEL_SHEDINJA = 14;
export const EVO_BEAUTY = 15;
export const EVOS_PER_MON = 5;
export const EVO_MODE_NORMAL = 0;
export const EVO_MODE_TRADE = 1;
export const EVO_MODE_ITEM_USE = 2;
export const EVO_MODE_ITEM_CHECK = 3;
export const NUM_MALE_LINK_FACILITY_CLASSES = 8;
export const NUM_FEMALE_LINK_FACILITY_CLASSES = 8;
export const MON_PIC_WIDTH = 64;
export const MON_PIC_HEIGHT = 64;
/** Raw expr: `(MON_PIC_WIDTH * MON_PIC_HEIGHT / 2)` */
export const MON_PIC_SIZE_EXPR = "(MON_PIC_WIDTH * MON_PIC_HEIGHT / 2)";
export const MAX_MON_PIC_FRAMES = 4;
export const BATTLE_ALIVE_EXCEPT_ACTIVE = 0;
export const BATTLE_ALIVE_ATK_SIDE = 1;
export const BATTLE_ALIVE_DEF_SIDE = 2;
/** Raw expr: `(1 << 7)` */
export const SKIP_FRONT_ANIM_EXPR = "(1 << 7)";

// ─── Additions (unification batch 7, 2026-07-10) — #define constants/that the old extractor skipped (1<<N/composites), moved in from engine/battle/constants.ts ───
export const NUM_BATTLE_STATS = 8;
export const FLAG_MAKES_CONTACT        = 1 << 0;
export const FLAG_MAGIC_COAT_AFFECTED  = 1 << 2;
export const FLAG_SNATCH_AFFECTED      = 1 << 3;
export const FLAG_MIRROR_MOVE_AFFECTED = 1 << 4;
export const FLAG_KINGS_ROCK_AFFECTED  = 1 << 5;
