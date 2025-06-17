/**
 * mauville_old_man.ts — Strict 1:1 port (PARTIAL mirror) of `src/mauville_old_man.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/mauville_old_man.c`.
 *
 * Scope ported: the new-game SEEDING of the Mauville Old Man
 * (`SetMauvilleOldMan` + the 5 Setup* + `SetMauvilleOldManObjEventGfx` +
 * `GetCurrentMauvilleOldMan`). The interactive content (the bard's song
 * Task_BardSong, the storyteller's tales, Giddy's jokes) = specials already
 * ported in specials-registry or a later workstream.
 *
 * `union OldMan` (global.h:715) = our discriminated union `OldMan`
 * (save-blocks.ts:474, field `kind`). The C writes into a union over the RAM
 * zero-initialized by ClearSav1; here we REPLACE the whole object, with the
 * fields not mentioned set to zero (= same memory state as the GBA).
 */

import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { gGameLanguage } from './main';
import { VarSet } from './engine/script/script-vars';
import { NUM_BARD_SONG_WORDS, NUM_STORYTELLER_TALES } from '../include/constants/global';
import { OBJ_EVENT_GFX_BARD } from '../include/constants/event_objects';
import { TraderSetup } from './trader';

// 1:1 decomp constants/mauville_old_man.h:4-8.
export const MAUVILLE_MAN_BARD = 0;
export const MAUVILLE_MAN_HIPSTER = 1;
export const MAUVILLE_MAN_TRADER = 2;
export const MAUVILLE_MAN_STORYTELLER = 3;
export const MAUVILLE_MAN_GIDDY = 4;

/** 1:1 decomp `sDefaultBardSongLyrics[NUM_BARD_SONG_WORDS]` (mauville_old_man.c:40). */
const sDefaultBardSongLyrics: readonly number[] = [
  0x2811, // EC_WORD_SHAKE
  0x1029, // EC_WORD_IT
  0x1018, // EC_WORD_DO
  0x0E0D, // EC_WORD_THE
  0x1A1A, // EC_WORD_DIET
  0x1A1D, // EC_WORD_DANCE
];

/** 1:1 decomp `static void SetupBard(void)` (mauville_old_man.c:74-84). */
function SetupBard(): void {
  gSaveBlock1Ptr.oldMan = {
    id: MAUVILLE_MAN_BARD,
    kind: 'bard',
    songLyrics: sDefaultBardSongLyrics.slice(0, NUM_BARD_SONG_WORDS),
    newSongLyrics: new Array(NUM_BARD_SONG_WORDS).fill(0),
    playerName: '',
    playerTrainerId: [0, 0, 0, 0],
    hasChangedSong: 0,   // 1:1 :80 bard->hasChangedSong = FALSE
    language: gGameLanguage,
  };
}

/** 1:1 decomp `static void SetupHipster(void)` (mauville_old_man.c:86-93). */
function SetupHipster(): void {
  gSaveBlock1Ptr.oldMan = {
    id: MAUVILLE_MAN_HIPSTER,
    kind: 'hipster',
    taughtWord: 0,       // 1:1 :91 hipster->taughtWord = FALSE
    language: gGameLanguage,
  };
}

/** 1:1 decomp `static void StorytellerSetup(void)` (mauville_old_man.c:1201-1213):
 *  id + alreadyRecorded=FALSE + gameStatIDs[i]=0 + trainerNames[0][i]=EOS
 *  (the `[0][i]` is a decomp bug documented at line 1211 — on fresh zero-initialized RAM
 *  the result is identical: all the names empty). */
function StorytellerSetup(): void {
  gSaveBlock1Ptr.oldMan = {
    id: MAUVILLE_MAN_STORYTELLER,
    kind: 'storyteller',
    alreadyRecorded: 0,
    gameStatIDs: new Array(NUM_STORYTELLER_TALES).fill(0),
    trainerNames: new Array(NUM_STORYTELLER_TALES).fill(''),
    statValues: Array.from({ length: NUM_STORYTELLER_TALES }, () => [0, 0, 0, 0]),
    language: new Array(NUM_STORYTELLER_TALES).fill(gGameLanguage),
  };
}

/** 1:1 decomp `static void SetupStoryteller(void)` (mauville_old_man.c:95-98). */
function SetupStoryteller(): void {
  StorytellerSetup();
}

/** 1:1 decomp `static void SetupGiddy(void)` (mauville_old_man.c:100-107). */
function SetupGiddy(): void {
  gSaveBlock1Ptr.oldMan = {
    id: MAUVILLE_MAN_GIDDY,
    kind: 'giddy',
    taleCounter: 0,      // 1:1 :105 giddy->taleCounter = 0
    questionNum: 0,
    randomWords: new Array(10).fill(0),   // GIDDY_MAX_TALES
    questionList: new Array(8).fill(0),   // GIDDY_MAX_QUESTIONS
    language: gGameLanguage,
  };
}

/** 1:1 decomp `static void SetupTrader(void)` (mauville_old_man.c:109-112). */
function SetupTrader(): void {
  TraderSetup();
}

/** 1:1 decomp `void SetMauvilleOldMan(void)` (mauville_old_man.c:114-139):
 *  the old man's identity depends on the LAST DIGIT of the trainer ID
 *  (`(trainerId % 10) / 2` → 0..4). Our SB2.playerTrainerId is a u32
 *  number (the decomp reads the 2 low bytes: `(id[1] << 8) | id[0]`). */
export function SetMauvilleOldMan(): void {
  // 1:1 :116 `(playerTrainerId[1] << 8) | playerTrainerId[0]` = the 16 low bits of the
  // u32 little-endian (our SB2.playerTrainerId is the u32 directly).
  const trainerId = (gSaveBlock2Ptr.playerTrainerId ?? 0) & 0xFFFF;

  // Determine man based on the last digit of the player's trainer ID. (1:1 :119)
  switch (Math.floor((trainerId % 10) / 2)) {
    case MAUVILLE_MAN_BARD: SetupBard(); break;
    case MAUVILLE_MAN_HIPSTER: SetupHipster(); break;
    case MAUVILLE_MAN_TRADER: SetupTrader(); break;
    case MAUVILLE_MAN_STORYTELLER: SetupStoryteller(); break;
    case MAUVILLE_MAN_GIDDY: SetupGiddy(); break;
  }
  SetMauvilleOldManObjEventGfx();
}

/** 1:1 decomp `u8 GetCurrentMauvilleOldMan(void)` (mauville_old_man.c:141-144). */
export function GetCurrentMauvilleOldMan(): number {
  return gSaveBlock1Ptr.oldMan?.id ?? 0;
}

/** 1:1 decomp `void SetMauvilleOldManObjEventGfx(void)` (mauville_old_man.c:746-749):
 *  VarSet(VAR_OBJ_GFX_ID_0, OBJ_EVENT_GFX_BARD). The GFX shown is always
 *  the bard's (the sprite is the same for all 5 identities). */
export function SetMauvilleOldManObjEventGfx(): void {
  VarSet('VAR_OBJ_GFX_ID_0', OBJ_EVENT_GFX_BARD);
}
