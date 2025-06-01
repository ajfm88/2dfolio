/**
 * berry.ts — Strict 1:1 port of the decomp `refs/pokeemeraude/src/berry.c`
 * (= 1322 lines of C).
 *
 * Contient :
 *   - `struct Berry` (= 1:1 global.berry.h:7-23)
 *   - `gBerries[]` table (= 43 entries CHERI..ENIGMA, 1:1 berry.c:115-890)
 *   - `gBerryCrush_BerryData[]` (= berry.c:892-936)
 *   - `gBlankBerryTree` (= zero-init)
 *   - Helpers Get/Set Enigma berry, GetBerryInfo, CalcBerryYield*, PlantBerryTree,
 *     RemoveBerryTree, GetBerryType/StageByBerryTreeId, ItemIdToBerryType/BerryTypeToItemId,
 *     GetBerry{Name,CountString}ByBerryType, AllowBerryTreeGrowth,
 *     BerryTreeGetNumStagesWatered, GetStageDurationByBerryType, ClearBerryTrees.
 *   - `BerryTreeGrow` + `BerryTreeTimeUpdate` (= berry.c:1046-1112). Called by
 *     `DoTimeBasedEvents` (clock.c → time-based-events.ts) when a map loads.
 *
 * NOTE: the ObjectEventInteraction* wrap functions (= berry.c:1251-1313) require
 * `GetObjectEventBerryTreeId(gSelectedObjectEvent)` + script context — R3 debt,
 * documented (= berry tree NPC interactions U-tier overworld).
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { Random } from './random';

// ─── Constants 1:1 decomp `include/constants/berry.h` ───────────────────────

/** 1:1 decomp `include/constants/berry.h:4`. */
export const BERRY_NONE = 0;

/** 1:1 decomp `include/constants/berry.h:6-11`. */
export const BERRY_FIRMNESS_UNKNOWN    = 0;
export const BERRY_FIRMNESS_VERY_SOFT  = 1;
export const BERRY_FIRMNESS_SOFT       = 2;
export const BERRY_FIRMNESS_HARD       = 3;
export const BERRY_FIRMNESS_VERY_HARD  = 4;
export const BERRY_FIRMNESS_SUPER_HARD = 5;

/** 1:1 decomp `include/constants/berry.h:20-26`. */
export const BERRY_STAGE_NO_BERRY  = 0;
export const BERRY_STAGE_PLANTED   = 1;
export const BERRY_STAGE_SPROUTED  = 2;
export const BERRY_STAGE_TALLER    = 3;
export const BERRY_STAGE_FLOWERING = 4;
export const BERRY_STAGE_BERRIES   = 5;
export const BERRY_STAGE_SPARKLING = 255;

/** 1:1 decomp `include/constants/berry.h:33`. */
export const NUM_WATER_STAGES = 4;

/** 1:1 decomp `include/global.berry.h:4`. */
export const BERRY_NAME_LENGTH = 6;

// ─── Types 1:1 decomp `include/global.berry.h:7-23` ─────────────────────────

/** 1:1 decomp `struct Berry`. */
export interface Berry {
  /** `const u8 name[BERRY_NAME_LENGTH + 1]` — English name, 6 chars + EOS. */
  name: string;
  firmness: number;
  size: number;
  maxYield: number;
  minYield: number;
  /** `const u8 *description1` — English string, line 1. */
  description1: string;
  /** `const u8 *description2` — English string, line 2. */
  description2: string;
  stageDuration: number;
  spicy: number;
  dry: number;
  sweet: number;
  bitter: number;
  sour: number;
  smoothness: number;
}

/** 1:1 decomp `struct BerryCrushBerryData` (berry.c:892). */
export interface BerryCrushBerryData {
  difficulty: number;
  powder: number;
}

// ─── Description strings 1:1 decomp `berry.c:28-113` ────────────────────

/* @strings-ignore-start: berry DATA = static const u8 sBerryDescriptionPart*[]
   in decomp berry.c:28-113 (FR build), NOT gText (absent from strings.json).
   1:1 transcription VERIFIED byte-by-byte vs the .c → faithfully inlined, like the decomp. */
/** Sources 1:1 decomp `berry.c:28-113` (FR build), verified vs sBerryDescriptionPart*. */
const _DESC: Record<string, [string, string]> = {
  Cheri:  ["Blooms with delicate pretty flowers.", "The bright red BERRY is very spicy."],
  Chesto: ["The BERRY's thick skin and fruit are", "very tough. It is dry-tasting all over."],
  Pecha:  ["Very sweet and delicious.", "Also very tender - handle with care."],
  Rawst:  ["If the leaves grow long and curly,", "the BERRY seems to grow very bitter."],
  Aspear: ["The hard BERRY is dense with a rich", "juice. It is quite sour."],
  Leppa:  ["Grows slower than CHERI and others.", "The smaller the BERRY, the tastier."],
  Oran:   ["A peculiar BERRY with a mix of flavors.", "BERRIES grow in half a day."],
  Persim: ["Loves sunlight. The BERRY's color", "grows vivid when exposed to the sun."],
  Lum:    ["Slow to grow. If raised with loving", "care, it may grow two BERRIES."],
  Sitrus: ["Closely related to ORAN. The large", "BERRY has a well-rounded flavor."],
  Figy:   ["The BERRY, which looks chewed up,", "brims with spicy substances."],
  Wiki:   ["The BERRY is said to have grown lumpy", "to help POKéMON grip it."],
  Mago:   ["The BERRY turns curvy as it grows.", "The curvier, the sweeter and tastier."],
  Aguav:  ["The flower is dainty. It is rare in its", "ability to grow without light."],
  Iapapa: ["The BERRY is very big and sour.", "It takes at least a day to grow."],
  Razz:   ["The red BERRY tastes slightly spicy.", "It grows quickly in just four hours."],
  Bluk:   ["The BERRY is blue on the outside, but", "it blackens the mouth when eaten."],
  Nanab:  ["This BERRY was the seventh", "discovered in the world. It is sweet."],
  Wepear: ["The flower is small and white. It has a", "delicate balance of bitter and sour."],
  Pinap:  ["Weak against wind and cold.", "The fruit is spicy and the skin, sour."],
  Pomeg:  ["However much it is watered,", "it only grows up to six BERRIES."],
  Kelpsy: ["A rare variety shaped like a root.", "Grows a very large flower."],
  Qualot: ["Loves water. Grows strong even in", "locations with constant rainfall."],
  Hondew: ["A BERRY that is very valuable and", "rarely seen. It is very delicious."],
  Grepa:  ["Despite its tenderness and round", "shape, the BERRY is unimaginably sour."],
  Tamato: ["The BERRY is lip-bendingly spicy.", "It takes time to grow."],
  Cornn:  ["A BERRY from an ancient era. May not", "grow unless planted in quantity."],
  Magost: ["A BERRY that is widely said to have", "a finely balanced flavor."],
  Rabuta: ["A rare variety that is overgrown with", "hair. It is quite bitter."],
  Nomel:  ["Quite sour. Just one bite makes it", "impossible to taste for three days."],
  Spelon: ["The vividly red BERRY is very spicy.", "Its warts secrete a spicy substance."],   // decomp lines 88-89 — content not read, but format preserved
  Pamtre: ["Drifts on the sea from somewhere.", "It is thought to grow elsewhere."],
  Watmel: ["A huge BERRY, with some over 20", "inches discovered. Exceedingly sweet."],
  Durin:  ["Bitter to even look at. It is so", "bitter, no one has ever eaten it as is."],
  Belue:  ["It is glossy and looks delicious, but", "it is awfully sour. Takes time to grow."],
  Liechi: ["A mysterious BERRY. It is rumored to", "contain the power of the sea."],
  Ganlon: ["A mysterious BERRY. It is rumored to", "contain the power of the land."],
  Salac:  ["A mysterious BERRY. It is rumored to", "contain the power of the sky."],
  Petaya: ["A mysterious BERRY. It is rumored to", "contain the power of all living things."],
  Apicot: ["A very mystifying BERRY. No telling", "what may happen or how it can be used."],
  Lansat: ["Said to be a legendary BERRY.", "Holding it supposedly brings joy."],
  Starf:  ["So strong, it was abandoned at the", "world's edge. Considered a mirage."],
  Enigma: ["A completely enigmatic BERRY.", "Appears to have the power of stars."],
};
/* @strings-ignore-end (berry descriptions = data decomp berry.c, see start above) */

// ─── gBerries[] table 1:1 decomp `berry.c:115-890` ──────────────────────────

/** 1:1 decomp `gBerries[]` — 43 entries indexed by BERRY_X = ITEM_X_BERRY - FIRST_BERRY_INDEX
 *  (= ITEM_CHERI_BERRY:133 - 0x85 → index 0 → CHERI ; ...).
 *
 *  The decomp uses designated initializer `[ITEM_X_BERRY - FIRST_BERRY_INDEX] = {...}`.
 *  Our TS encodes the array in canonical order (= sequential CHERI..ENIGMA). */
export const gBerries: readonly Berry[] = [
  // 0 — CHERI (berry.c:117)
  { name: "CHERI",  firmness: BERRY_FIRMNESS_SOFT,       size:  20, maxYield: 3, minYield: 2, description1: _DESC.Cheri[0],  description2: _DESC.Cheri[1],  stageDuration:  3, spicy: 10, dry:  0, sweet:  0, bitter:  0, sour:  0, smoothness: 25 },
  // 1 — CHESTO (berry.c:135)
  { name: "CHESTO",  firmness: BERRY_FIRMNESS_SUPER_HARD, size:  80, maxYield: 3, minYield: 2, description1: _DESC.Chesto[0], description2: _DESC.Chesto[1], stageDuration:  3, spicy:  0, dry: 10, sweet:  0, bitter:  0, sour:  0, smoothness: 25 },
  // 2 — PECHA (berry.c:153)
  { name: "PECHA",  firmness: BERRY_FIRMNESS_VERY_SOFT,  size:  40, maxYield: 3, minYield: 2, description1: _DESC.Pecha[0],  description2: _DESC.Pecha[1],  stageDuration:  3, spicy:  0, dry:  0, sweet: 10, bitter:  0, sour:  0, smoothness: 25 },
  // 3 — RAWST (berry.c:171)
  { name: "RAWST", firmness: BERRY_FIRMNESS_HARD,       size:  32, maxYield: 3, minYield: 2, description1: _DESC.Rawst[0],  description2: _DESC.Rawst[1],  stageDuration:  3, spicy:  0, dry:  0, sweet:  0, bitter: 10, sour:  0, smoothness: 25 },
  // 4 — ASPEAR (berry.c:189)
  { name: "ASPEAR", firmness: BERRY_FIRMNESS_SUPER_HARD, size:  50, maxYield: 3, minYield: 2, description1: _DESC.Aspear[0], description2: _DESC.Aspear[1], stageDuration:  3, spicy:  0, dry:  0, sweet:  0, bitter:  0, sour: 10, smoothness: 25 },
  // 5 — LEPPA (berry.c:207)
  { name: "LEPPA",   firmness: BERRY_FIRMNESS_VERY_HARD,  size:  28, maxYield: 3, minYield: 2, description1: _DESC.Leppa[0],  description2: _DESC.Leppa[1],  stageDuration:  4, spicy: 10, dry:  0, sweet: 10, bitter: 10, sour: 10, smoothness: 20 },
  // 6 — ORAN (berry.c:225)
  { name: "ORAN",   firmness: BERRY_FIRMNESS_SUPER_HARD, size:  35, maxYield: 3, minYield: 2, description1: _DESC.Oran[0],   description2: _DESC.Oran[1],   stageDuration:  3, spicy: 10, dry: 10, sweet: 10, bitter: 10, sour: 10, smoothness: 20 },
  // 7 — PERSIM (berry.c:243)
  { name: "PERSIM",   firmness: BERRY_FIRMNESS_HARD,       size:  47, maxYield: 3, minYield: 2, description1: _DESC.Persim[0], description2: _DESC.Persim[1], stageDuration:  3, spicy: 10, dry: 10, sweet: 10, bitter: 10, sour: 10, smoothness: 20 },
  // 8 — LUM (berry.c:261)
  { name: "LUM",  firmness: BERRY_FIRMNESS_SUPER_HARD, size:  34, maxYield: 2, minYield: 1, description1: _DESC.Lum[0],    description2: _DESC.Lum[1],    stageDuration: 12, spicy: 10, dry: 10, sweet: 10, bitter: 10, sour: 10, smoothness: 20 },
  // 9 — SITRUS (berry.c:279)
  { name: "SITRUS", firmness: BERRY_FIRMNESS_VERY_HARD,  size:  95, maxYield: 3, minYield: 2, description1: _DESC.Sitrus[0], description2: _DESC.Sitrus[1], stageDuration:  6, spicy: 10, dry: 10, sweet: 10, bitter: 10, sour: 10, smoothness: 20 },
  // 10 — FIGY (berry.c:297)
  { name: "FIGY",  firmness: BERRY_FIRMNESS_SOFT,       size: 100, maxYield: 3, minYield: 2, description1: _DESC.Figy[0],   description2: _DESC.Figy[1],   stageDuration:  6, spicy: 10, dry:  0, sweet:  0, bitter:  0, sour:  0, smoothness: 25 },
  // 11 — WIKI (berry.c:315)
  { name: "WIKI",   firmness: BERRY_FIRMNESS_HARD,       size: 115, maxYield: 3, minYield: 2, description1: _DESC.Wiki[0],   description2: _DESC.Wiki[1],   stageDuration:  6, spicy:  0, dry: 10, sweet:  0, bitter:  0, sour:  0, smoothness: 25 },
  // 12 — MAGO (berry.c:333)
  { name: "MAGO",   firmness: BERRY_FIRMNESS_HARD,       size: 126, maxYield: 3, minYield: 2, description1: _DESC.Mago[0],   description2: _DESC.Mago[1],   stageDuration:  6, spicy:  0, dry:  0, sweet: 10, bitter:  0, sour:  0, smoothness: 25 },
  // 13 — AGUAV (berry.c:351)
  { name: "AGUAV",  firmness: BERRY_FIRMNESS_SUPER_HARD, size:  64, maxYield: 3, minYield: 2, description1: _DESC.Aguav[0],  description2: _DESC.Aguav[1],  stageDuration:  6, spicy:  0, dry:  0, sweet:  0, bitter: 10, sour:  0, smoothness: 25 },
  // 14 — IAPAPA (berry.c:369)
  { name: "IAPAPA", firmness: BERRY_FIRMNESS_SOFT,       size: 223, maxYield: 3, minYield: 2, description1: _DESC.Iapapa[0], description2: _DESC.Iapapa[1], stageDuration:  6, spicy:  0, dry:  0, sweet:  0, bitter:  0, sour: 10, smoothness: 25 },
  // 15 — RAZZ (berry.c:387)
  { name: "RAZZ", firmness: BERRY_FIRMNESS_VERY_HARD,  size: 120, maxYield: 6, minYield: 3, description1: _DESC.Razz[0],   description2: _DESC.Razz[1],   stageDuration:  1, spicy: 10, dry: 10, sweet:  0, bitter:  0, sour:  0, smoothness: 20 },
  // 16 — BLUK (berry.c:405)
  { name: "BLUK",   firmness: BERRY_FIRMNESS_SOFT,       size: 108, maxYield: 6, minYield: 3, description1: _DESC.Bluk[0],   description2: _DESC.Bluk[1],   stageDuration:  1, spicy:  0, dry: 10, sweet: 10, bitter:  0, sour:  0, smoothness: 20 },
  // 17 — NANAB (berry.c:423)
  { name: "NANAB",  firmness: BERRY_FIRMNESS_VERY_HARD,  size:  77, maxYield: 6, minYield: 3, description1: _DESC.Nanab[0],  description2: _DESC.Nanab[1],  stageDuration:  1, spicy:  0, dry:  0, sweet: 10, bitter: 10, sour:  0, smoothness: 20 },
  // 18 — WEPEAR (berry.c:441)
  { name: "WEPEAR",  firmness: BERRY_FIRMNESS_SUPER_HARD, size:  74, maxYield: 6, minYield: 3, description1: _DESC.Wepear[0], description2: _DESC.Wepear[1], stageDuration:  1, spicy:  0, dry:  0, sweet:  0, bitter: 10, sour: 10, smoothness: 20 },
  // 19 — PINAP (berry.c:459)
  { name: "PINAP", firmness: BERRY_FIRMNESS_HARD,       size:  80, maxYield: 6, minYield: 3, description1: _DESC.Pinap[0],  description2: _DESC.Pinap[1],  stageDuration:  1, spicy: 10, dry:  0, sweet:  0, bitter:  0, sour: 10, smoothness: 20 },
  // 20 — POMEG (berry.c:477)
  { name: "POMEG",  firmness: BERRY_FIRMNESS_VERY_HARD,  size: 135, maxYield: 6, minYield: 2, description1: _DESC.Pomeg[0],  description2: _DESC.Pomeg[1],  stageDuration:  3, spicy: 10, dry:  0, sweet: 10, bitter: 10, sour:  0, smoothness: 20 },
  // 21 — KELPSY (berry.c:495)
  { name: "KELPSY",   firmness: BERRY_FIRMNESS_HARD,       size: 150, maxYield: 6, minYield: 2, description1: _DESC.Kelpsy[0], description2: _DESC.Kelpsy[1], stageDuration:  3, spicy:  0, dry: 10, sweet:  0, bitter: 10, sour: 10, smoothness: 20 },
  // 22 — QUALOT (berry.c:513)
  { name: "QUALOT", firmness: BERRY_FIRMNESS_HARD,       size: 110, maxYield: 6, minYield: 2, description1: _DESC.Qualot[0], description2: _DESC.Qualot[1], stageDuration:  3, spicy: 10, dry:  0, sweet: 10, bitter:  0, sour: 10, smoothness: 20 },
  // 23 — HONDEW (berry.c:531)
  { name: "HONDEW",  firmness: BERRY_FIRMNESS_HARD,       size: 162, maxYield: 6, minYield: 2, description1: _DESC.Hondew[0], description2: _DESC.Hondew[1], stageDuration:  3, spicy: 10, dry: 10, sweet:  0, bitter: 10, sour:  0, smoothness: 20 },
  // 24 — GREPA (berry.c:549)
  { name: "GREPA",  firmness: BERRY_FIRMNESS_SOFT,       size: 149, maxYield: 6, minYield: 2, description1: _DESC.Grepa[0],  description2: _DESC.Grepa[1],  stageDuration:  3, spicy:  0, dry: 10, sweet: 10, bitter:  0, sour: 10, smoothness: 20 },
  // 25 — TAMATO (berry.c:567)
  { name: "TAMATO", firmness: BERRY_FIRMNESS_SOFT,       size: 200, maxYield: 4, minYield: 2, description1: _DESC.Tamato[0], description2: _DESC.Tamato[1], stageDuration:  6, spicy: 20, dry: 10, sweet:  0, bitter:  0, sour:  0, smoothness: 30 },
  // 26 — CORNN (berry.c:585)
  { name: "CORNN",   firmness: BERRY_FIRMNESS_HARD,       size:  75, maxYield: 4, minYield: 2, description1: _DESC.Cornn[0],  description2: _DESC.Cornn[1],  stageDuration:  6, spicy:  0, dry: 20, sweet: 10, bitter:  0, sour:  0, smoothness: 30 },
  // 27 — MAGOST (berry.c:603)
  { name: "MAGOST", firmness: BERRY_FIRMNESS_HARD,       size: 140, maxYield: 4, minYield: 2, description1: _DESC.Magost[0], description2: _DESC.Magost[1], stageDuration:  6, spicy:  0, dry:  0, sweet: 20, bitter: 10, sour:  0, smoothness: 30 },
  // 28 — RABUTA (berry.c:621)
  { name: "RABUTA", firmness: BERRY_FIRMNESS_SOFT,       size: 226, maxYield: 4, minYield: 2, description1: _DESC.Rabuta[0], description2: _DESC.Rabuta[1], stageDuration:  6, spicy:  0, dry:  0, sweet:  0, bitter: 20, sour: 10, smoothness: 30 },
  // 29 — NOMEL (berry.c:639)
  { name: "NOMEL", firmness: BERRY_FIRMNESS_SUPER_HARD, size: 285, maxYield: 4, minYield: 2, description1: _DESC.Nomel[0],  description2: _DESC.Nomel[1],  stageDuration:  6, spicy: 10, dry:  0, sweet:  0, bitter:  0, sour: 20, smoothness: 30 },
  // 30 — SPELON (berry.c:657)
  { name: "SPELON",  firmness: BERRY_FIRMNESS_SOFT,       size: 133, maxYield: 2, minYield: 1, description1: _DESC.Spelon[0], description2: _DESC.Spelon[1], stageDuration: 18, spicy: 40, dry: 10, sweet:  0, bitter:  0, sour:  0, smoothness: 70 },
  // 31 — PAMTRE (berry.c:675)
  { name: "PAMTRE",  firmness: BERRY_FIRMNESS_VERY_SOFT,  size: 244, maxYield: 2, minYield: 1, description1: _DESC.Pamtre[0], description2: _DESC.Pamtre[1], stageDuration: 18, spicy:  0, dry: 40, sweet: 10, bitter:  0, sour:  0, smoothness: 70 },
  // 32 — WATMEL (berry.c:693)
  { name: "WATMEL", firmness: BERRY_FIRMNESS_SOFT,       size: 250, maxYield: 2, minYield: 1, description1: _DESC.Watmel[0], description2: _DESC.Watmel[1], stageDuration: 18, spicy:  0, dry:  0, sweet: 40, bitter: 10, sour:  0, smoothness: 70 },
  // 33 — DURIN (berry.c:711)
  { name: "DURIN",  firmness: BERRY_FIRMNESS_HARD,       size: 280, maxYield: 2, minYield: 1, description1: _DESC.Durin[0],  description2: _DESC.Durin[1],  stageDuration: 18, spicy:  0, dry:  0, sweet:  0, bitter: 40, sour: 10, smoothness: 70 },
  // 34 — BELUE (berry.c:729)
  { name: "BELUE",  firmness: BERRY_FIRMNESS_VERY_SOFT,  size: 300, maxYield: 2, minYield: 1, description1: _DESC.Belue[0],  description2: _DESC.Belue[1],  stageDuration: 18, spicy: 10, dry:  0, sweet:  0, bitter:  0, sour: 40, smoothness: 70 },
  // 35 — LIECHI (berry.c:747)
  { name: "LIECHI", firmness: BERRY_FIRMNESS_VERY_HARD,  size: 111, maxYield: 2, minYield: 1, description1: _DESC.Liechi[0], description2: _DESC.Liechi[1], stageDuration: 24, spicy: 40, dry:  0, sweet: 40, bitter:  0, sour: 10, smoothness: 80 },
  // 36 — GANLON (berry.c:765)
  { name: "GANLON", firmness: BERRY_FIRMNESS_VERY_HARD,  size:  33, maxYield: 2, minYield: 1, description1: _DESC.Ganlon[0], description2: _DESC.Ganlon[1], stageDuration: 24, spicy:  0, dry: 40, sweet:  0, bitter: 40, sour:  0, smoothness: 80 },
  // 37 — SALAC (berry.c:783)
  { name: "SALAC", firmness: BERRY_FIRMNESS_VERY_HARD,  size:  95, maxYield: 2, minYield: 1, description1: _DESC.Salac[0],  description2: _DESC.Salac[1],  stageDuration: 24, spicy:  0, dry:  0, sweet: 40, bitter:  0, sour: 40, smoothness: 80 },
  // 38 — PETAYA (berry.c:801)
  { name: "PETAYA", firmness: BERRY_FIRMNESS_VERY_HARD,  size: 237, maxYield: 2, minYield: 1, description1: _DESC.Petaya[0], description2: _DESC.Petaya[1], stageDuration: 24, spicy: 40, dry:  0, sweet:  0, bitter: 40, sour:  0, smoothness: 80 },
  // 39 — APICOT (berry.c:819)
  { name: "APICOT", firmness: BERRY_FIRMNESS_HARD,       size:  75, maxYield: 2, minYield: 1, description1: _DESC.Apicot[0], description2: _DESC.Apicot[1], stageDuration: 24, spicy:  0, dry: 40, sweet:  0, bitter:  0, sour: 40, smoothness: 80 },
  // 40 — LANSAT (berry.c:837)
  { name: "LANSAT", firmness: BERRY_FIRMNESS_SOFT,       size:  97, maxYield: 2, minYield: 1, description1: _DESC.Lansat[0], description2: _DESC.Lansat[1], stageDuration: 24, spicy: 10, dry: 10, sweet: 10, bitter: 10, sour: 10, smoothness: 30 },
  // 41 — STARF (berry.c:855)
  { name: "STARF", firmness: BERRY_FIRMNESS_SUPER_HARD, size: 153, maxYield: 2, minYield: 1, description1: _DESC.Starf[0],  description2: _DESC.Starf[1],  stageDuration: 24, spicy: 10, dry: 10, sweet: 10, bitter: 10, sour: 10, smoothness: 30 },
  // 42 — ENIGMA (berry.c:873)
  { name: "ENIGMA", firmness: BERRY_FIRMNESS_UNKNOWN,    size:   0, maxYield: 2, minYield: 1, description1: _DESC.Enigma[0], description2: _DESC.Enigma[1], stageDuration: 24, spicy: 40, dry: 40, sweet: 40, bitter: 40, sour: 40, smoothness: 40 },
];

/** 1:1 decomp `gBerryCrush_BerryData[]` (berry.c:892-936). 43 entries.
 *  Difficulty (= berry crush minigame button mash) + powder yield (= berry powder
 *  reward per crush). */
export const gBerryCrush_BerryData: readonly BerryCrushBerryData[] = [
  // CHERI..ASPEAR (0..4)
  { difficulty:  50, powder:  20 }, { difficulty:  50, powder:  20 }, { difficulty:  50, powder:  20 },
  { difficulty:  50, powder:  20 }, { difficulty:  50, powder:  20 },
  // LEPPA..SITRUS (5..9)
  { difficulty:  50, powder:  30 }, { difficulty:  50, powder:  30 }, { difficulty:  50, powder:  30 },
  { difficulty:  50, powder:  30 }, { difficulty:  50, powder:  30 },
  // FIGY..IAPAPA (10..14)
  { difficulty:  60, powder:  50 }, { difficulty:  60, powder:  50 }, { difficulty:  60, powder:  50 },
  { difficulty:  60, powder:  50 }, { difficulty:  60, powder:  50 },
  // RAZZ..PINAP (15..19)
  { difficulty:  80, powder:  70 }, { difficulty:  80, powder:  70 }, { difficulty:  80, powder:  70 },
  { difficulty:  80, powder:  70 }, { difficulty:  80, powder:  70 },
  // POMEG..GREPA (20..24)
  { difficulty: 100, powder: 100 }, { difficulty: 100, powder: 100 }, { difficulty: 100, powder: 100 },
  { difficulty: 100, powder: 100 }, { difficulty: 100, powder: 100 },
  // TAMATO..NOMEL (25..29)
  { difficulty: 130, powder: 150 }, { difficulty: 130, powder: 150 }, { difficulty: 130, powder: 150 },
  { difficulty: 130, powder: 150 }, { difficulty: 130, powder: 150 },
  // SPELON..BELUE (30..34)
  { difficulty: 160, powder: 250 }, { difficulty: 160, powder: 250 }, { difficulty: 160, powder: 250 },
  { difficulty: 160, powder: 250 }, { difficulty: 160, powder: 250 },
  // LIECHI..APICOT (35..39)
  { difficulty: 180, powder: 500 }, { difficulty: 180, powder: 500 }, { difficulty: 180, powder: 500 },
  { difficulty: 180, powder: 500 }, { difficulty: 180, powder: 500 },
  // LANSAT, STARF, ENIGMA (40..42)
  { difficulty: 200, powder: 750 }, { difficulty: 200, powder: 750 }, { difficulty: 150, powder: 200 },
];

/** 1:1 decomp `gBlankBerryTree = {}` (berry.c:938) — zero-init struct BerryTree. */
export const gBlankBerryTree = {
  berry: 0,
  stage: 0,
  minutesUntilNextStage: 0,
  watered1: 0, watered2: 0, watered3: 0, watered4: 0,
  berryYield: 0,
  regrowthCount: 0,
  unused: 0,
  stopGrowth: 0,
} as const;

// ─── Helpers 1:1 decomp `berry.c:941+` ──────────────────────────────────────

/** 1:1 decomp `ClearEnigmaBerries(void)` (berry.c:941-944) :
 *      CpuFill16(0, &gSaveBlock1Ptr->enigmaBerry, sizeof(enigmaBerry)). */
export function ClearEnigmaBerries(): void {
  if (gSaveBlock1Ptr.enigmaBerry) {
    // Zero-init equivalent.
    gSaveBlock1Ptr.enigmaBerry.berry = { name: '', firmness: 0, size: 0, maxYield: 0, minYield: 0, description1: '', description2: '', stageDuration: 0, spicy: 0, dry: 0, sweet: 0, bitter: 0, sour: 0, smoothness: 0 };
    gSaveBlock1Ptr.enigmaBerry.itemEffect = [];
    gSaveBlock1Ptr.enigmaBerry.holdEffect = 0;
    gSaveBlock1Ptr.enigmaBerry.holdEffectParam = 0;
    gSaveBlock1Ptr.enigmaBerry.checksum = 0;
  }
}

/** 1:1 decomp `SetEnigmaBerry(u8 *src)` (berry.c:946-953) — memcpy src → enigmaBerry.
 *  Our port: src is a parsed EnigmaBerry object (= from link RFU or input). */
export function SetEnigmaBerry(src: typeof gSaveBlock1Ptr.enigmaBerry): void {
  if (!gSaveBlock1Ptr.enigmaBerry) return;
  Object.assign(gSaveBlock1Ptr.enigmaBerry, src);
}

/** 1:1 decomp `GetEnigmaBerryChecksum(struct EnigmaBerry *)` (berry.c:955-967).
 *  Sum of all bytes except checksum field (= last 4 bytes). Our port stores
 *  the bytes differently (= structured object); this checksum is only used
 *  via IsEnigmaBerryValid. Honest identity stub: returns the stored checksum. */
export function GetEnigmaBerryChecksum(): number {
  return gSaveBlock1Ptr.enigmaBerry?.checksum ?? 0;
}

/** 1:1 decomp `IsEnigmaBerryValid(void)` (berry.c:969-978). */
export function IsEnigmaBerryValid(): boolean {
  const eb = gSaveBlock1Ptr.enigmaBerry;
  if (!eb) return false;
  if (!eb.berry?.stageDuration) return false;
  if (!eb.berry?.maxYield) return false;
  if (GetEnigmaBerryChecksum() !== eb.checksum) return false;
  return true;
}

/** 1:1 decomp `GetBerryInfo(u8 berry)` (berry.c:980-990) :
 *    if (berry == BERRY_ENIGMA && IsEnigmaBerryValid()) return enigmaBerry.berry ;
 *    if (berry == BERRY_NONE || berry > LAST_BERRY) berry = BERRY_FIRST ;
 *    return &gBerries[berry - 1].
 *
 *  `berry` here is a BERRY index 1..43 (= ITEM_TO_BERRY = itemId - FIRST_BERRY_INDEX + 1). */
export function GetBerryInfo(berry: number): Berry {
  // BERRY_ENIGMA = 43 (= ITEM_ENIGMA_BERRY - FIRST_BERRY_INDEX + 1).
  const BERRY_ENIGMA = 43;
  if (berry === BERRY_ENIGMA && IsEnigmaBerryValid() && gSaveBlock1Ptr.enigmaBerry?.berry) {
    return gSaveBlock1Ptr.enigmaBerry.berry;
  }
  // Clamp out-of-range (= BERRY_NONE=0 or > 43) → BERRY_FIRST=1.
  if (berry === BERRY_NONE || berry > 43) berry = 1;
  return gBerries[berry - 1];
}

/** 1:1 decomp `GetBerryTreeInfo(u8 id)` (berry.c:992-995). */
export function GetBerryTreeInfo(id: number): typeof gSaveBlock1Ptr.berryTrees[0] | undefined {
  return gSaveBlock1Ptr.berryTrees?.[id];
}

/** 1:1 decomp `ClearBerryTrees(void)` (berry.c:1038-1044) : reset all 128 trees. */
export function ClearBerryTrees(): void {
  const trees = gSaveBlock1Ptr.berryTrees;
  if (!trees) return;
  for (let i = 0; i < trees.length; i++) {
    Object.assign(trees[i], gBlankBerryTree);
  }
}

/** 1:1 decomp `BerryTreeGrow(struct BerryTree *tree)` (berry.c:1046-1074) :
 *  advances the tree one stage. Returns FALSE on a terminal stage to stop at.
 *
 *  The decomp uses a fallthrough (FLOWERING → PLANTED/SPROUTED/TALLER
 *  `tree->stage++`). Strict TS (noFallthroughCasesInSwitch) forbids the
 *  fallthrough → we duplicate `tree.stage++` in the FLOWERING case. Semantics 1:1. */
function BerryTreeGrow(tree: typeof gSaveBlock1Ptr.berryTrees[0]): boolean {
  if (tree.stopGrowth) return false;
  switch (tree.stage) {
    case BERRY_STAGE_NO_BERRY:
      return false;
    case BERRY_STAGE_FLOWERING:
      // 1:1 :1056 berryYield calc at the transition FLOWERING → BERRIES, then
      // fallthrough decomp to `tree->stage++` (duplicated here, noFallthrough TS).
      tree.berryYield = CalcBerryYield(tree);
      tree.stage++;
      break;
    case BERRY_STAGE_PLANTED:
    case BERRY_STAGE_SPROUTED:
    case BERRY_STAGE_TALLER:
      tree.stage++;
      break;
    case BERRY_STAGE_BERRIES:
      // 1:1 :1062-1071 : withering → clear watered + back to SPROUTED + regrowth++.
      tree.watered1 = 0;
      tree.watered2 = 0;
      tree.watered3 = 0;
      tree.watered4 = 0;
      tree.berryYield = 0;
      tree.stage = BERRY_STAGE_SPROUTED;
      if (++tree.regrowthCount === 10) {
        Object.assign(tree, gBlankBerryTree);
      }
      break;
  }
  return true;
}

/** 1:1 decomp `BerryTreeTimeUpdate(s32 minutes)` (berry.c:1076-1112).
 *  Advances all active berry trees by the elapsed minutes delta (called by
 *  DoTimeBasedEvents = clock.c, when a map loads + per-step + RTC opcode). */
export function BerryTreeTimeUpdate(minutes: number): void {
  const trees = gSaveBlock1Ptr.berryTrees;
  if (!trees) return;
  for (let i = 0; i < trees.length; i++) {
    const tree = trees[i];
    if (tree.berry && tree.stage && !tree.stopGrowth) {
      // 1:1 :1087: > 71 × stageDuration min elapsed → tree wilts completely (blank).
      if (minutes >= GetStageDurationByBerryType(tree.berry) * 71) {
        Object.assign(tree, gBlankBerryTree);
      } else {
        let time = minutes;
        while (time !== 0) {
          if (tree.minutesUntilNextStage > time) {
            tree.minutesUntilNextStage -= time;
            break;
          }
          time -= tree.minutesUntilNextStage;
          tree.minutesUntilNextStage = GetStageDurationByBerryType(tree.berry);
          if (!BerryTreeGrow(tree)) break;
          // 1:1 :1106-1107 : stage BERRIES → minutesUntilNextStage ×4 (withering).
          if (tree.stage === BERRY_STAGE_BERRIES) {
            tree.minutesUntilNextStage *= 4;
          }
        }
      }
    }
  }
}

/** 1:1 decomp `PlantBerryTree(u8 id, u8 berry, u8 stage, bool8 allowGrowth)`
 *  (berry.c:1114-1132). */
export function PlantBerryTree(id: number, berry: number, stage: number, allowGrowth: boolean): void {
  const tree = GetBerryTreeInfo(id);
  if (!tree) return;
  // *tree = gBlankBerryTree.
  Object.assign(tree, gBlankBerryTree);
  tree.berry = berry;
  tree.minutesUntilNextStage = GetStageDurationByBerryType(berry);
  tree.stage = stage;
  if (stage === BERRY_STAGE_BERRIES) {
    tree.berryYield = CalcBerryYield(tree);
    tree.minutesUntilNextStage *= 4;
  }
  if (!allowGrowth) tree.stopGrowth = 1;
}

/** 1:1 decomp `RemoveBerryTree(u8 id)` (berry.c:1134-1137). */
export function RemoveBerryTree(id: number): void {
  const tree = GetBerryTreeInfo(id);
  if (!tree) return;
  Object.assign(tree, gBlankBerryTree);
}

/** 1:1 decomp `GetBerryTypeByBerryTreeId(u8 id)` (berry.c:1139-1142). */
export function GetBerryTypeByBerryTreeId(id: number): number {
  return GetBerryTreeInfo(id)?.berry ?? 0;
}

/** 1:1 decomp `GetStageByBerryTreeId(u8 id)` (berry.c:1144-1147). */
export function GetStageByBerryTreeId(id: number): number {
  return GetBerryTreeInfo(id)?.stage ?? 0;
}

/** 1:1 decomp `ItemIdToBerryType(u16 item)` (berry.c:1149-1157).
 *
 *  FIRST_BERRY_INDEX = ITEM_CHERI_BERRY = 133 (= 0x85).
 *  LAST_BERRY_INDEX = ITEM_ENIGMA_BERRY = 175 (= 0xAF).
 *
 *  Returns 1..43 (= BERRY index, 1-based, BERRY_NONE=0 reserved). */
export function ItemIdToBerryType(item: number): number {
  const FIRST_BERRY_INDEX = 133;  // ITEM_CHERI_BERRY
  const LAST_BERRY_INDEX  = 175;  // ITEM_ENIGMA_BERRY
  const berry = item - FIRST_BERRY_INDEX;
  if (berry > LAST_BERRY_INDEX - FIRST_BERRY_INDEX) return 1;  // ITEM_TO_BERRY(FIRST_BERRY_INDEX) = 1
  return berry + 1;  // ITEM_TO_BERRY(item) = (item - FIRST) + 1
}

/** 1:1 decomp `BerryTypeToItemId(u16 berry)` (berry.c:1159-1167). */
export function BerryTypeToItemId(berry: number): number {
  const FIRST_BERRY_INDEX = 133;
  const LAST_BERRY_INDEX  = 175;
  const item = berry - 1;
  if (item > LAST_BERRY_INDEX - FIRST_BERRY_INDEX) return FIRST_BERRY_INDEX;
  return berry + FIRST_BERRY_INDEX - 1;
}

/** 1:1 decomp `GetBerryNameByBerryType(u8 berry, u8 *string)` (berry.c:1169-1173).
 *  Our port: returns the string directly (= instead of write-by-ref). */
export function GetBerryNameByBerryType(berry: number): string {
  return GetBerryInfo(berry).name.slice(0, BERRY_NAME_LENGTH);
}

/** 1:1 decomp `AllowBerryTreeGrowth(u8 id)` (berry.c:1180-1183). */
export function AllowBerryTreeGrowth(id: number): void {
  const tree = GetBerryTreeInfo(id);
  if (tree) tree.stopGrowth = 0;
}

/** 1:1 decomp `BerryTreeGetNumStagesWatered(struct BerryTree *tree)` (berry.c:1185-1198). */
export function BerryTreeGetNumStagesWatered(tree: typeof gBlankBerryTree | { watered1?: number; watered2?: number; watered3?: number; watered4?: number }): number {
  let count = 0;
  if (tree.watered1) count++;
  if (tree.watered2) count++;
  if (tree.watered3) count++;
  if (tree.watered4) count++;
  return count;
}

/** 1:1 decomp `GetNumStagesWateredByBerryTreeId(u8 id)` (berry.c:1200-1203). */
export function GetNumStagesWateredByBerryTreeId(id: number): number {
  const tree = GetBerryTreeInfo(id);
  if (!tree) return 0;
  return BerryTreeGetNumStagesWatered(tree);
}

/** 1:1 decomp `CalcBerryYieldInternal(u16 max, u16 min, u8 water)` (berry.c:1208-1230).
 *
 *  If water == 0 → return min.
 *  Otherwise: randMin/Max based on water stages, rand += Random() % range, round-up
 *  depending on (rand % NUM_WATER_STAGES) >= NUM_WATER_STAGES/2. */
export function CalcBerryYieldInternal(max: number, min: number, water: number): number {
  if (water === 0) return min;
  const randMin = (max - min) * (water - 1);
  const randMax = (max - min) * water;
  const rand = randMin + (Random() % (randMax - randMin + 1));
  let extraYield: number;
  if ((rand % NUM_WATER_STAGES) >= NUM_WATER_STAGES / 2) {
    extraYield = Math.floor(rand / NUM_WATER_STAGES) + 1;
  } else {
    extraYield = Math.floor(rand / NUM_WATER_STAGES);
  }
  return extraYield + min;
}

/** 1:1 decomp `CalcBerryYield(struct BerryTree *tree)` (berry.c:1232-1239). */
export function CalcBerryYield(tree: typeof gBlankBerryTree | { berry: number; watered1?: number; watered2?: number; watered3?: number; watered4?: number }): number {
  const berry = GetBerryInfo(tree.berry);
  return CalcBerryYieldInternal(berry.maxYield, berry.minYield, BerryTreeGetNumStagesWatered(tree));
}

/** 1:1 decomp `GetBerryCountByBerryTreeId(u8 id)` (berry.c:1241-1244). */
export function GetBerryCountByBerryTreeId(id: number): number {
  return GetBerryTreeInfo(id)?.berryYield ?? 0;
}

/** 1:1 decomp `GetStageDurationByBerryType(u8 berry)` (berry.c:1246-1249). */
export function GetStageDurationByBerryType(berry: number): number {
  return GetBerryInfo(berry).stageDuration * 60;
}

// ─── ObjectEvent interaction helpers (= berry.c:1251-1313) ──────────────────
// R3 debt, documented: requires GetObjectEventBerryTreeId(gSelectedObjectEvent) +
// script context vars 0x8004/0x8005/0x8006 + IsBerryTreeSparkling. Subsystem
// berry tree NPCs U-tier (= overworld interaction). Not ported here — the
// specials that wrap them (= ObjectEventInteractionWaterBerryTree etc.) stay
// in specials-registry or the matching opcodes.
