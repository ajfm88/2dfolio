/**
 * mail_data.ts — strict 1:1 port of `src/mail_data.c` (206 lines of decomp).
 *
 * Source of truth:
 *   - `refs/pokeemeraude/src/mail_data.c`
 *   - `refs/pokeemeraude/include/mail.h` (declarations)
 *   - `refs/pokeemeraude/include/global.h:770` (struct Mail)
 *   - `refs/pokeemeraude/include/constants/items.h` (item mail ids,
 *     FIRST_MAIL_INDEX=ITEM_ORANGE_MAIL, ITEM_TO_MAIL macro, MAIL_NONE=0xFF)
 *   - `refs/pokeemeraude/include/constants/easy_chat.h:1129`
 *     `#define EC_EMPTY_WORD 0xFFFF`
 *
 * Role in the port:
 *   - Mail manipulation helpers: ClearAllMail, ClearMail, MonHasMail,
 *     GiveMailToMon(ByItemId), TakeMailFromMon, SpeciesToMailSpecies,
 *     MailSpeciesToSpecies, ClearMailItemId, TakeMailFromMonAndSave, ItemIsMail.
 *   - ITEM_*MAIL constants + FIRST_MAIL_INDEX + MAIL_NONE + ITEM_TO_MAIL macro
 *     (re-declared here 1:1 with the decomp, to avoid importing from decomp-data/auto/,
 *     cf. user-feedback `feedback-no-hardcoded-decomp-values`: we derive manual
 *     constants from the decomp source of truth, never from auto-data).
 *
 * Note: the Mail struct itself is already declared in `save-blocks.ts:564`
 * (= 1:1 decomp global.h:770) and stored in `gSaveBlock1Ptr.mail[MAIL_COUNT]`
 * (= 1:1 decomp global.h:1059). This module does not redefine the struct; it
 * re-exports the type for the callers.
 */

import { GET_UNOWN_LETTER } from '../include/pokemon';
import { GetPlayerName } from '../include/text';
import type { Mail } from './engine/save/save-blocks';
import { MAIL_COUNT, MAIL_WORDS_COUNT, PLAYER_NAME_LENGTH, TRAINER_ID_LENGTH, PARTY_SIZE } from './engine/save/save-blocks';
import { gSaveBlock1Ptr, gSaveBlock2Ptr } from './engine/save/save-block-state';
import { StringLength } from './string_util';
import { PadNameString } from './international_string_util';
import {
  GetMonData, SetMonData,
  MON_DATA_HELD_ITEM, MON_DATA_MAIL, MON_DATA_SPECIES, MON_DATA_PERSONALITY,
  type Pokemon,
} from './engine/battle/party-storage';
// 1:1 decomp `GetBoxMonData` has NO TS equivalent: our `GetMonData` covers
// the pattern (= party Pokemon, non-Box format). `mail.c::GiveMailToMon` operates
// on a `struct Pokemon *` (= party), not BoxPokemon → `GetMonData` 1:1 valid.
const GetBoxMonData = GetMonData;

export type { Mail };

// ─── 1:1 decomp constants `include/constants/items.h` ────────────────────────
//
// `#define ITEM_ORANGE_MAIL 121` ... `#define ITEM_RETRO_MAIL 132`
// `#define FIRST_MAIL_INDEX ITEM_ORANGE_MAIL`
// `#define ITEM_TO_MAIL(itemId) ((itemId) - FIRST_MAIL_INDEX)`
// `#define MAIL_NONE 0xFF`

export const ITEM_NONE = 0;
export const ITEM_ORANGE_MAIL  = 121;
export const ITEM_HARBOR_MAIL  = 122;
export const ITEM_GLITTER_MAIL = 123;
export const ITEM_MECH_MAIL    = 124;
export const ITEM_WOOD_MAIL    = 125;
export const ITEM_WAVE_MAIL    = 126;
export const ITEM_BEAD_MAIL    = 127;
export const ITEM_SHADOW_MAIL  = 128;
export const ITEM_TROPIC_MAIL  = 129;
export const ITEM_DREAM_MAIL   = 130;
export const ITEM_FAB_MAIL     = 131;
export const ITEM_RETRO_MAIL   = 132;

export const FIRST_MAIL_INDEX = ITEM_ORANGE_MAIL;
export const MAIL_NONE = 0xFF;

/** 1:1 decomp macro `ITEM_TO_MAIL(itemId)` (items.h:446). */
export function ITEM_TO_MAIL(itemId: number): number {
  return itemId - FIRST_MAIL_INDEX;
}

// ─── 1:1 decomp constants `include/pokemon.h` & `include/constants/...` ─────

export const SPECIES_NONE = 0;
export const SPECIES_BULBASAUR = 1;
export const SPECIES_UNOWN = 201;
/** 1:1 decomp pokemon.h:362 `#define NUM_UNOWN_FORMS 28`. */
export const NUM_UNOWN_FORMS = 28;
// NUM_SPECIES: single source include/constants/species.ts (header mirror).
import { NUM_SPECIES } from '../include/constants/species';
export { NUM_SPECIES };

/** 1:1 decomp easy_chat.h:1129 `#define EC_EMPTY_WORD 0xFFFF`. */
export const EC_EMPTY_WORD = 0xFFFF;

/** 1:1 decomp string.h `#define EOS 0xFF`. */
// EOS: single source include/constants/characters.ts (header mirror).
import { EOS } from '../include/constants/characters';
export { EOS };

/** 1:1 decomp string.h `#define CHAR_SPACE 0x00`. */
export const CHAR_SPACE = 0x00;

/** 1:1 decomp mail_data.c:9 `#define UNOWN_OFFSET 30000`. */
const UNOWN_OFFSET = 30000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** 1:1 decomp `void ClearAllMail(void)` (mail_data.c:11).
 *
 *    for (i = 0; i < MAIL_COUNT; i++)
 *        ClearMail(&gSaveBlock1Ptr->mail[i]);
 */
export function ClearAllMail(): void {
  for (let i = 0; i < MAIL_COUNT; i++) {
    ClearMail(gSaveBlock1Ptr.mail[i] as Mail);
  }
}

/** 1:1 decomp `void ClearMail(struct Mail *mail)` (mail_data.c:19).
 *
 *    for (i = 0; i < MAIL_WORDS_COUNT; i++)
 *        mail->words[i] = EC_EMPTY_WORD;
 *    for (i = 0; i < PLAYER_NAME_LENGTH + 1; i++)
 *        mail->playerName[i] = EOS;
 *    for (i = 0; i < TRAINER_ID_LENGTH; i++)
 *        mail->trainerId[i] = 0;
 *    mail->species = SPECIES_BULBASAUR;
 *    mail->itemId = ITEM_NONE;
 *
 *  TS caveat: `playerName` is a `string` (= our Mail interface, see
 *  save-blocks.ts:567), not a `u8[8]`. The decomp fills the u8 buffer
 *  with EOS (terminator) over PLAYER_NAME_LENGTH+1 = 8 bytes; in TS the equivalent
 *  is `playerName = ''` (= empty string). The `trainerId` and `words` stay
 *  `number[]`, 1:1 with the decomp.
 */
export function ClearMail(mail: Mail): void {
  for (let i = 0; i < MAIL_WORDS_COUNT; i++) {
    mail.words[i] = EC_EMPTY_WORD;
  }
  // 1:1 decomp: for (i = 0; i < PLAYER_NAME_LENGTH + 1; i++) mail->playerName[i] = EOS.
  mail.playerName = new Array(PLAYER_NAME_LENGTH + 1).fill(EOS);
  for (let i = 0; i < TRAINER_ID_LENGTH; i++) {
    mail.trainerId[i] = 0;
  }
  mail.species = SPECIES_BULBASAUR;
  mail.itemId = ITEM_NONE;
}

/** 1:1 decomp `bool8 MonHasMail(struct Pokemon *mon)` (mail_data.c:36).
 *
 *    u16 heldItem = GetMonData(mon, MON_DATA_HELD_ITEM);
 *    if (ItemIsMail(heldItem) && GetMonData(mon, MON_DATA_MAIL) != MAIL_NONE)
 *        return TRUE;
 *    else
 *        return FALSE;
 */
export function MonHasMail(mon: Pokemon): boolean {
  const heldItem = GetMonData(mon, MON_DATA_HELD_ITEM) as number;
  if (ItemIsMail(heldItem) && (GetMonData(mon, MON_DATA_MAIL) as number) !== MAIL_NONE) {
    return true;
  }
  return false;
}

/** 1:1 decomp `u8 GiveMailToMonByItemId(struct Pokemon *mon, u16 itemId)`
 *  (mail_data.c:45).
 *
 *  Finds the first free slot mail[0..PARTY_SIZE-1], fills it with:
 *    - words[*] = EC_EMPTY_WORD
 *    - playerName = gSaveBlock2Ptr->playerName (padded CHAR_SPACE)
 *    - trainerId[4] = gSaveBlock2Ptr->playerTrainerId[4]
 *    - species = SpeciesToMailSpecies(box species, personality)
 *    - itemId = itemId argument
 *  Then MON_DATA_MAIL = id + MON_DATA_HELD_ITEM = itemId via SetMonData.
 *  Returns `id` (= slot index 0..PARTY_SIZE-1) or MAIL_NONE if full.
 */
export function GiveMailToMonByItemId(mon: Pokemon, itemId: number): number {
  // u8 heldItem[2] = { itemId, itemId >> 8 } — packed u16 little endian.
  // In TS we pass itemId u16 directly (cf. SetMonData party-storage:316
  // which does `mon.heldItem = v & 0xFFFF`).
  for (let id = 0; id < PARTY_SIZE; id++) {
    const slot = gSaveBlock1Ptr.mail[id] as Mail;
    if (slot.itemId === ITEM_NONE) {
      for (let i = 0; i < MAIL_WORDS_COUNT; i++) {
        slot.words[i] = EC_EMPTY_WORD;
      }
      // 1:1 decomp:
      //   for (i = 0; i < PLAYER_NAME_LENGTH; i++)
      //       gSaveBlock1Ptr->mail[id].playerName[i] = gSaveBlock2Ptr->playerName[i];
      //   gSaveBlock1Ptr->mail[id].playerName[i] = EOS;
      //   PadNameString(gSaveBlock1Ptr->mail[id].playerName, CHAR_SPACE);
      // Stage 4b byte charmap: GetPlayerName() = EOS-terminated bytes; copies the name
      // into a u8[PLAYER_NAME_LENGTH+1] buffer, pads with CHAR_SPACE, stores as number[].
      const pn = GetPlayerName();
      const nameBuf = new Uint8Array(PLAYER_NAME_LENGTH + 1).fill(EOS);
      for (let k = 0; k < PLAYER_NAME_LENGTH && pn[k] !== undefined && pn[k] !== EOS; k++) {
        nameBuf[k] = pn[k];
      }
      PadNameString(nameBuf, CHAR_SPACE);
      slot.playerName = Array.from(nameBuf.subarray(0, StringLength(nameBuf) + 1));

      // 1:1 mail_data.c:67-68 `mail->trainerId[i] = gSaveBlock2Ptr->playerTrainerId[i]`.
      // 🐛 fix 2026-07-19 (SYS-1, cf. Hall of Fame ID 8dee92c28): SB2.playerTrainerId is
      // a u32 number, NOT a u8[4] → the old `playerTrainerId[i]` gave undefined⇒0.
      // Byte i (LE) = (u32 >>> 8*i) & 0xFF. Array fallback = defensive (legacy save).
      const tid = (gSaveBlock2Ptr as any).playerTrainerId as number | number[] | undefined;
      const tidU32 = (typeof tid === 'number' ? tid
        : Array.isArray(tid) ? ((tid[0] ?? 0) | ((tid[1] ?? 0) << 8) | ((tid[2] ?? 0) << 16) | ((tid[3] ?? 0) << 24))
        : 0) >>> 0;
      for (let i = 0; i < TRAINER_ID_LENGTH; i++) {
        slot.trainerId[i] = (tidU32 >>> (8 * i)) & 0xFF;
      }

      const species = GetBoxMonData(mon as any, MON_DATA_SPECIES) as number;
      const personality = GetBoxMonData(mon as any, MON_DATA_PERSONALITY) as number;
      slot.species = SpeciesToMailSpecies(species, personality);
      slot.itemId = itemId;
      SetMonData(mon, MON_DATA_MAIL, id);
      SetMonData(mon, MON_DATA_HELD_ITEM, itemId);
      return id;
    }
  }
  return MAIL_NONE;
}

/** 1:1 decomp `u16 SpeciesToMailSpecies(u16 species, u32 personality)`
 *  (mail_data.c:83).
 *
 *    if (species == SPECIES_UNOWN)
 *    {
 *        u32 species = GetUnownLetterByPersonality(personality) + UNOWN_OFFSET;
 *        return species;
 *    }
 *    return species;
 */
export function SpeciesToMailSpecies(species: number, personality: number): number {
  if (species === SPECIES_UNOWN) {
    return GetUnownLetterByPersonality(personality) + UNOWN_OFFSET;
  }
  return species;
}

/** 1:1 decomp `u16 MailSpeciesToSpecies(u16 mailSpecies, u16 *buffer)`
 *  (mail_data.c:94).
 *
 *    if (mailSpecies >= UNOWN_OFFSET && mailSpecies < UNOWN_OFFSET + NUM_UNOWN_FORMS)
 *    {
 *        result = SPECIES_UNOWN;
 *        *buffer = mailSpecies - UNOWN_OFFSET;
 *    }
 *    else
 *    {
 *        result = mailSpecies;
 *    }
 *    return result;
 *
 *  TS caveat: `buffer` in C is `u16 *`. In TS we accept an object `{ value }`
 *  (= mutable container) or a Uint16Array of length>=1. If null/undefined,
 *  the caller does not care about the letter (case mail.c:475 uses a `u16
 *  buffer[2]` local, value immediately overwritten).
 */
export function MailSpeciesToSpecies(
  mailSpecies: number,
  buffer: { value?: number } | Uint16Array | number[] | null | undefined,
): number {
  let result: number;
  if (mailSpecies >= UNOWN_OFFSET && mailSpecies < UNOWN_OFFSET + NUM_UNOWN_FORMS) {
    result = SPECIES_UNOWN;
    const letter = mailSpecies - UNOWN_OFFSET;
    if (buffer) {
      if (buffer instanceof Uint16Array || Array.isArray(buffer)) {
        buffer[0] = letter;
      } else {
        buffer.value = letter;
      }
    }
  } else {
    result = mailSpecies;
  }
  return result;
}

/** 1:1 decomp `u8 GiveMailToMon(struct Pokemon *mon, struct Mail *mail)`
 *  (mail_data.c:111).
 *
 *    u16 itemId = mail->itemId;
 *    u8 mailId = GiveMailToMonByItemId(mon, itemId);
 *    if (mailId == MAIL_NONE) return MAIL_NONE;
 *    gSaveBlock1Ptr->mail[mailId] = *mail;
 *    SetMonData(mon, MON_DATA_MAIL, &mailId);
 *    SetMonData(mon, MON_DATA_HELD_ITEM, heldItem);  // = itemId packed u8[2]
 *    return mailId;
 */
export function GiveMailToMon(mon: Pokemon, mail: Mail): number {
  const itemId = mail.itemId;
  const mailId = GiveMailToMonByItemId(mon, itemId);
  if (mailId === MAIL_NONE) return MAIL_NONE;

  // 1:1 decomp `gSaveBlock1Ptr->mail[mailId] = *mail;` (struct copy).
  // In TS: copy field-by-field to preserve the slot.
  const slot = gSaveBlock1Ptr.mail[mailId] as Mail;
  for (let i = 0; i < MAIL_WORDS_COUNT; i++) slot.words[i] = mail.words[i];
  slot.playerName = mail.playerName.slice();
  for (let i = 0; i < TRAINER_ID_LENGTH; i++) slot.trainerId[i] = mail.trainerId[i];
  slot.species = mail.species;
  slot.itemId = mail.itemId;

  SetMonData(mon, MON_DATA_MAIL, mailId);
  SetMonData(mon, MON_DATA_HELD_ITEM, itemId);
  return mailId;
}

/** 1:1 decomp `void TakeMailFromMon(struct Pokemon *mon)` (mail_data.c:137).
 *
 *    if (MonHasMail(mon))
 *    {
 *        mailId = GetMonData(mon, MON_DATA_MAIL);
 *        gSaveBlock1Ptr->mail[mailId].itemId = ITEM_NONE;
 *        mailId = MAIL_NONE;
 *        heldItem[0] = ITEM_NONE; heldItem[1] = ITEM_NONE << 8;
 *        SetMonData(mon, MON_DATA_MAIL, &mailId);
 *        SetMonData(mon, MON_DATA_HELD_ITEM, heldItem);
 *    }
 */
/** 1:1 decomp `DummyMailFunc` (mail_data.c:132-135).
 *  `static UNUSED` — dead code, not referenced; ported for the full mirror. */
function DummyMailFunc(): boolean {
  return false;
}

export function TakeMailFromMon(mon: Pokemon): void {
  if (MonHasMail(mon)) {
    const mailId = GetMonData(mon, MON_DATA_MAIL) as number;
    (gSaveBlock1Ptr.mail[mailId] as Mail).itemId = ITEM_NONE;
    SetMonData(mon, MON_DATA_MAIL, MAIL_NONE);
    SetMonData(mon, MON_DATA_HELD_ITEM, ITEM_NONE);
  }
}

/** 1:1 decomp `void ClearMailItemId(u8 mailId)` (mail_data.c:154). */
export function ClearMailItemId(mailId: number): void {
  (gSaveBlock1Ptr.mail[mailId] as Mail).itemId = ITEM_NONE;
}

/** 1:1 decomp `u8 TakeMailFromMonAndSave(struct Pokemon *mon)`
 *  (mail_data.c:159).
 *
 *  Moves the Pokémon's mail to the 1st free slot of the "stored" mails
 *  (= mail[PARTY_SIZE..MAIL_COUNT-1], the 10 slots stored in the PC). Returns
 *  the index of the new slot, or MAIL_NONE if full.
 *
 *    for (i = PARTY_SIZE; i < MAIL_COUNT; i++)
 *        if (gSaveBlock1Ptr->mail[i].itemId == ITEM_NONE) {
 *            memcpy(&gSaveBlock1Ptr->mail[i], &gSaveBlock1Ptr->mail[GetMonData(...)], sizeof(struct Mail));
 *            gSaveBlock1Ptr->mail[GetMonData(...)].itemId = ITEM_NONE;
 *            SetMonData(mon, MON_DATA_MAIL, &newMailId);   // = MAIL_NONE
 *            SetMonData(mon, MON_DATA_HELD_ITEM, newHeldItem); // = ITEM_NONE
 *            return i;
 *        }
 *    return MAIL_NONE;
 */
export function TakeMailFromMonAndSave(mon: Pokemon): number {
  for (let i = PARTY_SIZE; i < MAIL_COUNT; i++) {
    const dest = gSaveBlock1Ptr.mail[i] as Mail;
    if (dest.itemId === ITEM_NONE) {
      const monMailId = GetMonData(mon, MON_DATA_MAIL) as number;
      const src = gSaveBlock1Ptr.mail[monMailId] as Mail;
      // 1:1 decomp memcpy(struct Mail).
      for (let j = 0; j < MAIL_WORDS_COUNT; j++) dest.words[j] = src.words[j];
      dest.playerName = src.playerName.slice();
      for (let j = 0; j < TRAINER_ID_LENGTH; j++) dest.trainerId[j] = src.trainerId[j];
      dest.species = src.species;
      dest.itemId = src.itemId;
      // Free the source slot + clear pokemon data.
      src.itemId = ITEM_NONE;
      SetMonData(mon, MON_DATA_MAIL, MAIL_NONE);
      SetMonData(mon, MON_DATA_HELD_ITEM, ITEM_NONE);
      return i;
    }
  }
  // No space to save mail.
  return MAIL_NONE;
}

/** 1:1 decomp `bool8 ItemIsMail(u16 itemId)` (mail_data.c:185).
 *
 *  switch on the 12 ITEM_*_MAIL ; default = FALSE.
 */
export function ItemIsMail(itemId: number): boolean {
  switch (itemId) {
    case ITEM_ORANGE_MAIL:
    case ITEM_HARBOR_MAIL:
    case ITEM_GLITTER_MAIL:
    case ITEM_MECH_MAIL:
    case ITEM_WOOD_MAIL:
    case ITEM_WAVE_MAIL:
    case ITEM_BEAD_MAIL:
    case ITEM_SHADOW_MAIL:
    case ITEM_TROPIC_MAIL:
    case ITEM_DREAM_MAIL:
    case ITEM_FAB_MAIL:
    case ITEM_RETRO_MAIL:
      return true;
    default:
      return false;
  }
}

// Stage 4b: the local stub `PadNameString(string)` is removed — replaced by the
// port 1:1 byte `PadNameString(Uint8Array)` (src/international_string_util.ts).

/** 1:1 decomp `GetUnownLetterByPersonality` (pokemon_icon.c) = `return GET_UNOWN_LETTER(personality)`.
 *  Delegates to the `GET_UNOWN_LETTER` macro of the mirror `src/game/include/pokemon.ts`
 *  (single source; the bitwise computation was inlined here, now consolidated). */
function GetUnownLetterByPersonality(personality: number): number {
  return GET_UNOWN_LETTER(personality);
}
