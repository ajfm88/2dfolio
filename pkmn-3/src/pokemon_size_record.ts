/**
 * pokemon_size_record.ts — 1:1 full port of `src/pokemon_size_record.c`.
 *
 * Source of truth (1:1 decomp):
 *   - `refs/pokeemeraude/src/pokemon_size_record.c` (189 lines)
 *   - `refs/pokeemeraude/include/constants/pokemon_size_record.h`
 *
 * The decomp file handles:
 *   - Records of the biggest Seedot/Lotad ever caught (= VAR_*_SIZE_RECORD).
 *   - Table sBigMonSizeTable[16] = curves mapping `b` → multiplier of height.
 *   - Specials SeedotSize/LotadSize: Get/Compare/Init for the Pacifidlog NPC.
 *
 * FAITHFUL port (= not an MVP): all the internal helpers ported line by
 * line (GetMonSizeHash, TranslateBigMonSizeTableIndex, GetMonSize,
 * FormatMonSizeRecord, CompareMonSize, GetMonSizeRecordInfo) + 6 specials
 * (Init/Get/Compare × Seedot/Lotad).
 *
 * English build: the `#ifdef UNITS_IMPERIAL` branch of FormatMonSizeRecord is compiled in
 * (pokeemerald/include/config.h:40), so sizes are shown in inches.
 */

import { registerSpecial } from './scrcmd';
import { VarSet, VarGet, gSpecialVar } from './engine/script/script-vars';
import {
  gPlayerParty,
  GetMonData, MON_DATA_PERSONALITY,
  MON_DATA_HP_IV, MON_DATA_ATK_IV, MON_DATA_DEF_IV,
  MON_DATA_SPEED_IV, MON_DATA_SPATK_IV, MON_DATA_SPDEF_IV,
  MON_DATA_IS_EGG, MON_DATA_SPECIES,
} from './engine/battle/party-storage';
import type { Pokemon } from './engine/battle/party-storage';
import { gSpeciesNames } from './engine/data/game-data';
import { GetPokedexHeightWeight } from './pokedex';
import { SpeciesToNationalPokedexNum } from './pokemon';
import { STR_CONV_MODE_LEFT_ALIGN, ConvertIntToDecimalStringN, StringAppend, gStringVar1, gStringVar2, gStringVar3 } from '../include/string_util';
import { encodeOwText, setStringVar, GetPlayerNameString } from '../include/text';
import {
  SPECIES_SEEDOT, SPECIES_LOTAD,
} from '../include/constants/species';
import { VAR_SEEDOT_SIZE_RECORD, VAR_LOTAD_SIZE_RECORD } from '../include/constants/vars';
// 1:1 decomp pokemon_size_record.c:10 `#include "constants/pokemon_size_record.h"`.
import {
  COMPARE_SIZE_NONE, COMPARE_SIZE_INCORRECT_SPECIES,
  COMPARE_SIZE_SMALLER, COMPARE_SIZE_LARGER,
} from '../include/constants/pokemon_size_record';
// 1:1 decomp pokemon_size_record.c:9 `#include "constants/party_menu.h"` (PARTY_NOTHING_CHOSEN).
import { PARTY_NOTHING_CHOSEN } from '../include/constants/party_menu';

// 1:1 decomp pokemon_size_record.c:12 — `#define DEFAULT_MAX_SIZE 0x8000`.
const DEFAULT_MAX_SIZE = 0x8000;

// 1:1 decomp pokemon_size_record.c:14-19 — `struct UnknownStruct`.
interface SizeBucketEntry { unk0: number; unk2: number; unk4: number }

// 1:1 decomp pokemon_size_record.c:21-39 — `sBigMonSizeTable[16]`.
const sBigMonSizeTable: ReadonlyArray<SizeBucketEntry> = [
  { unk0:  290, unk2:   1, unk4:      0 },
  { unk0:  300, unk2:   1, unk4:     10 },
  { unk0:  400, unk2:   2, unk4:    110 },
  { unk0:  500, unk2:   4, unk4:    310 },
  { unk0:  600, unk2:  20, unk4:    710 },
  { unk0:  700, unk2:  50, unk4:   2710 },
  { unk0:  800, unk2: 100, unk4:   7710 },
  { unk0:  900, unk2: 150, unk4:  17710 },
  { unk0: 1000, unk2: 150, unk4:  32710 },
  { unk0: 1100, unk2: 100, unk4: -17826 },
  { unk0: 1200, unk2:  50, unk4:  -7826 },
  { unk0: 1300, unk2:  20, unk4:  -2826 },
  { unk0: 1400, unk2:   5, unk4:   -826 },
  { unk0: 1500, unk2:   2, unk4:   -326 },
  { unk0: 1600, unk2:   1, unk4:   -126 },
  { unk0: 1700, unk2:   1, unk4:    -26 },
];

// 1:1 decomp strings.c:1641 — gText_DecimalPoint = "."; gText_Marco = "MARCO" (pokeemerald/src/strings.c:1190).
const gText_Marco = 'MARCO';
const gText_DecimalPoint = '.';
// pokeemerald/src/pokemon_size_record.c:44
const CM_PER_INCH = 2.54;

/** 1:1 decomp `GetMonSizeHash(pkmn)` (pokemon_size_record.c:46-59). */
function GetMonSizeHash(pkmn: Pokemon): number {
  const personality = GetMonData(pkmn, MON_DATA_PERSONALITY) as number;
  const hpIV = (GetMonData(pkmn, MON_DATA_HP_IV) as number) & 0xF;
  const attackIV = (GetMonData(pkmn, MON_DATA_ATK_IV) as number) & 0xF;
  const defenseIV = (GetMonData(pkmn, MON_DATA_DEF_IV) as number) & 0xF;
  const speedIV = (GetMonData(pkmn, MON_DATA_SPEED_IV) as number) & 0xF;
  const spAtkIV = (GetMonData(pkmn, MON_DATA_SPATK_IV) as number) & 0xF;
  const spDefIV = (GetMonData(pkmn, MON_DATA_SPDEF_IV) as number) & 0xF;
  const hibyte = (((attackIV ^ defenseIV) * hpIV) ^ (personality & 0xFF)) & 0xFFFF;
  const lobyte = (((spAtkIV ^ spDefIV) * speedIV) ^ (personality >>> 8)) & 0xFFFF;
  return ((hibyte << 8) + lobyte) >>> 0;
}

/** 1:1 decomp `TranslateBigMonSizeTableIndex(a)` (pokemon_size_record.c:61-71). */
function TranslateBigMonSizeTableIndex(a: number): number {
  let i: number;
  for (i = 1; i < 15; i++) {
    // 1:1 decomp: compare s16 vs s16 (sBigMonSizeTable[i].unk4 can be negative).
    // The arg `a` is u16 (= sizeParams or stored sizeRecord). The decomp casts s16 vs s16
    // implicitly. Let's reproduce the s16 conversion: (a << 16) >> 16.
    const aSigned = (a << 16) >> 16;
    if (aSigned < sBigMonSizeTable[i].unk4) return i - 1;
  }
  return i;  // = 15
}

/** 1:1 decomp `GetMonSize(species, b)` (pokemon_size_record.c:73-88). */
function GetMonSize(species: number, b: number): number {
  const height = GetPokedexHeightWeight(SpeciesToNationalPokedexNum(species), 0);
  const varIdx = TranslateBigMonSizeTableIndex(b);
  const unk0 = sBigMonSizeTable[varIdx].unk0;
  const unk2 = sBigMonSizeTable[varIdx].unk2;
  const unk4 = sBigMonSizeTable[varIdx].unk4;
  // 1:1 decomp: `unk0 += (b - unk4) / unk2`. `b - unk4` can be negative if
  // b and unk4 are compared as signed; but here b is u16, unk4 can be negative
  // → decomp implicit promotion via u64 cast. Math.trunc for C's truncated div.
  const bSigned = (b << 16) >> 16;
  const unk0Final = unk0 + Math.trunc((bSigned - unk4) / unk2);
  // `height * unk0 / 10` — decomp uses a u64 intermediate. JS number keeps the
  // safe int range (= height u16 * unk0 max ~4000 = ~260M, OK for double).
  return Math.trunc(height * unk0Final / 10);
}

/** 1:1 `FormatMonSizeRecord(string, size)` (pokeemerald/src/pokemon_size_record.c:90-100).
 *  English: the UNITS_IMPERIAL branch converts centimeters to inches. */
function FormatMonSizeRecord(stringVarSlot: 1 | 2 | 3, size: number): void {
  // #ifdef UNITS_IMPERIAL (pokemon_size_record.c:92-95): size = (f64)(size * 10) / (CM_PER_INCH * 10);
  // the assignment back to u32 truncates.
  size = Math.trunc((size * 10) / (CM_PER_INCH * 10));
  // 1:1 decomp pointer-chaining on `string` = gStringVar[slot] (byte buffer of the
  // home file string_util.ts, plus the JS-string bridge round-trip):
  //   string = ConvertIntToDecimalStringN(string, size / 10, LEFT_ALIGN, 8);
  //   string = StringAppend(string, gText_DecimalPoint);
  //   ConvertIntToDecimalStringN(string, size % 10, LEFT_ALIGN, 1);
  const buf = stringVarSlot === 1 ? gStringVar1 : stringVarSlot === 2 ? gStringVar2 : gStringVar3;
  let p = ConvertIntToDecimalStringN(buf, Math.trunc(size / 10), STR_CONV_MODE_LEFT_ALIGN, 8);
  p = StringAppend(p, encodeOwText(gText_DecimalPoint));
  ConvertIntToDecimalStringN(p, size % 10, STR_CONV_MODE_LEFT_ALIGN, 1);
}

/** 1:1 decomp `CompareMonSize(species, sizeRecord)` (pokemon_size_record.c:102-137).
 *  sizeRecord = pointer to gSaveBlock1Ptr.vars[VAR_X_SIZE_RECORD] — modified
 *  by our helper (= returned via the varName param). */
function CompareMonSize(species: number, varName: string): number {
  if (gSpecialVar.Result === PARTY_NOTHING_CHOSEN) {
    return COMPARE_SIZE_NONE;
  }
  // 1:1 decomp : `struct Pokemon *pkmn = &gPlayerParty[gSpecialVar_Result];`
  // (gPlayerParty = source of truth; gSaveBlock1Ptr.playerParty is only a
  // facade of live views → we read the direct source for zero stale views).
  const pkmn = gPlayerParty[gSpecialVar.Result];
  if (GetMonData(pkmn, MON_DATA_IS_EGG) === 1 || GetMonData(pkmn, MON_DATA_SPECIES) !== species) {
    return COMPARE_SIZE_INCORRECT_SPECIES;
  }
  const sizeParams = GetMonSizeHash(pkmn) & 0xFFFF;
  const newSize = GetMonSize(species, sizeParams);
  const sizeRecord = VarGet(varName);
  const oldSize = GetMonSize(species, sizeRecord);
  FormatMonSizeRecord(2, newSize);
  if (newSize <= oldSize) {
    return COMPARE_SIZE_SMALLER;
  }
  VarSet(varName, sizeParams);
  return COMPARE_SIZE_LARGER;
}

/** 1:1 decomp `GetMonSizeRecordInfo(species, sizeRecord)` (pokemon_size_record.c:140-150). */
function GetMonSizeRecordInfo(species: number, varName: string): void {
  const sizeRecord = VarGet(varName);
  const size = GetMonSize(species, sizeRecord);
  FormatMonSizeRecord(3, size);
  // 1:1 decomp: `StringCopy(gStringVar1, gSpeciesNames[species])` (= species name
  // FR from the id-indexed game-data table, see lottery_corner.ts, same pattern).
  setStringVar(1, gSpeciesNames[species] ?? '');
  if (sizeRecord === DEFAULT_MAX_SIZE) {
    // 1:1 decomp `StringCopy(gStringVar2, gText_Marco)` done by setStringVar
    // (encodes + writes gStringVar2). The old `StringCopy('', gText_Marco)` (result
    // discarded = no-op of the JS-string bridge model) removed.
    setStringVar(2, gText_Marco);
  } else {
    setStringVar(2, GetPlayerNameString());
  }
}

// ─── Specials registry (= 6 entries) ───────────────────────────────────────

/** 1:1 decomp `void InitSeedotSizeRecord(void)` (pokemon_size_record.c:152-155).
 *  Exported: also called by NewGameInitData (new_game.c:178). */
export function InitSeedotSizeRecord(): void {
  VarSet('VAR_SEEDOT_SIZE_RECORD', DEFAULT_MAX_SIZE);
}
registerSpecial('InitSeedotSizeRecord', InitSeedotSizeRecord);

/** 1:1 decomp `GetSeedotSizeRecordInfo` (pokemon_size_record.c:157-162). */
registerSpecial('GetSeedotSizeRecordInfo', () => {
  GetMonSizeRecordInfo(SPECIES_SEEDOT, 'VAR_SEEDOT_SIZE_RECORD');
});

/** 1:1 decomp `CompareSeedotSize` (pokemon_size_record.c:164-169). */
registerSpecial('CompareSeedotSize', () => {
  gSpecialVar.Result = CompareMonSize(SPECIES_SEEDOT, 'VAR_SEEDOT_SIZE_RECORD');
});

/** 1:1 decomp `void InitLotadSizeRecord(void)` (pokemon_size_record.c:171-174).
 *  Exported: also called by NewGameInitData (new_game.c:179). */
export function InitLotadSizeRecord(): void {
  VarSet('VAR_LOTAD_SIZE_RECORD', DEFAULT_MAX_SIZE);
}
registerSpecial('InitLotadSizeRecord', InitLotadSizeRecord);

/** 1:1 decomp `GetLotadSizeRecordInfo` (pokemon_size_record.c:176-181). */
registerSpecial('GetLotadSizeRecordInfo', () => {
  GetMonSizeRecordInfo(SPECIES_LOTAD, 'VAR_LOTAD_SIZE_RECORD');
});

/** 1:1 decomp `CompareLotadSize` (pokemon_size_record.c:183-188). */
registerSpecial('CompareLotadSize', () => {
  gSpecialVar.Result = CompareMonSize(SPECIES_LOTAD, 'VAR_LOTAD_SIZE_RECORD');
});

// Force use of the imported decomp-data consts (= reference for the TS unused warning).
void VAR_SEEDOT_SIZE_RECORD;
void VAR_LOTAD_SIZE_RECORD;
