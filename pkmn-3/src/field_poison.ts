/**
 * field_poison.ts — 1:1 mirror of `src/field_poison.c` (white-out part).
 *
 * Source of truth:
 *   - `refs/pokeemeraude/src/field_poison.c`
 *   - `refs/pokeemeraude/data/scripts/field_poison.inc`
 *     (EventScript_FieldPoison: lockall → special TryFieldPoisonWhiteOut →
 *      goto_if_eq VAR_RESULT, FLDPSN_WHITEOUT/FLDPSN_FRONTIER_WHITEOUT)
 *
 * Concept:
 *   When a mon in the party drops to 0 HP from field poison (every ~4 steps, handled by
 *   `DoPoisonFieldEffect` inlined in `field_control_avatar.ts:
 *   UpdatePoisonStepCounter`), the script `EventScript_FieldPoison` calls the special
 *   `TryFieldPoisonWhiteOut`. This special starts `Task_TryFieldPoisonWhiteOut`, which:
 *     1. goes through the party, and for EACH mon fainted from poison:
 *        - `FaintFromFieldPoison`: AdjustFriendship(FAINT_FIELD_PSN) + clears the
 *          status + copies the nickname into gStringVar1;
 *        - shows « <nickname> fainted… » (ShowFieldMessage) and waits for the button;
 *     2. once the whole party has been gone through: sets `VAR_RESULT` (= gSpecialVar_Result) to
 *        FLDPSN_WHITEOUT if the WHOLE party is fainted (→ EventScript_FieldWhiteOut, already
 *        ported), otherwise FLDPSN_NO_WHITEOUT, then re-enables the script and destroys itself.
 *
 *  ⚠️ DoPoisonFieldEffect (= step damage) stays inlined in UpdatePoisonStepCounter
 *  (field_control_avatar.ts) — existing path that works, not touched here (zero duplication:
 *  this module does not rewrite it). Minor pre-existing 1:1 deviation.
 *
 *  ⚠️ Battle Frontier branch (CurrentBattlePyramidLocation / InBattlePike /
 *  InTrainerHillChallenge → FLDPSN_FRONTIER_WHITEOUT) DEFERRED: these subsystems are not
 *  ported and are not reachable in normal play (never in the Frontier → always
 *  FLDPSN_WHITEOUT). 1:1-correct for all of the game outside the Frontier.
 */

import type { DecompTask } from '../harness/runtime/decomp-runtime';
import { CreateTask, DestroyTask } from './task';
import {
  gPlayerParty,
  AdjustFriendship,
  PARTY_SIZE,
} from './engine/battle/party-storage';
import { STATUS1_POISON, STATUS1_TOXIC_POISON } from './engine/battle/constants';
import { ShowFieldMessage, IsFieldMessageBoxHidden } from './field_message_box';
import { ScriptContext_Stop, ScriptContext_Enable } from './script';
import { VarSet } from './engine/script/script-vars';
import { gStringVar1, StringCopy } from './string_util';
import { encodeOwText } from './text';
import { getString } from '../harness/runtime/decomp-strings';

// ─── 1:1 decomp constants ────────────────────────────────────────────────────

/** 1:1 decomp include/constants/pokemon.h:182 `FRIENDSHIP_EVENT_FAINT_FIELD_PSN`. */
const FRIENDSHIP_EVENT_FAINT_FIELD_PSN = 7;

/** 1:1 decomp include/constants/field_poison.h. */
const FLDPSN_NO_WHITEOUT = 0;
const FLDPSN_WHITEOUT = 1;

/** 1:1 decomp include/constants/field_poison.h — return codes of DoPoisonFieldEffect. */
const FLDPSN_NONE = 0;
const FLDPSN_PSN = 1;
const FLDPSN_FNT = 2;

// gText_PkmnFainted_FldPsn (strings.c:1190) « {STR_VAR_1} fainted…\p\n »: taken from
// getString() at the point of use (anti-hardcode; the strings map is populated async at boot).

// ─── 1:1 decomp helpers ──────────────────────────────────────────────────────

/** 1:1 decomp `IsMonValidSpecies(mon)` (field_poison.c:20): species != SPECIES_NONE
 *  && species != SPECIES_EGG (= MON_DATA_SPECIES_OR_EGG). Reads the numeric struct
 *  (gPlayerParty) directly (= same access as UpdatePoisonStepCounter). */
function IsMonValidSpecies(partyIdx: number): boolean {
  const mon = gPlayerParty[partyIdx];
  if (!mon) return false;
  if (mon.species === 0 || mon.isEgg) return false;
  return true;
}

/** 1:1 decomp `AllMonsFainted(void)` (field_poison.c:29): FALSE as soon as a valid mon
 *  has HP > 0; TRUE if all valid mons are fainted. */
function AllMonsFainted(): boolean {
  for (let i = 0; i < PARTY_SIZE; i++) {
    if (IsMonValidSpecies(i) && gPlayerParty[i].hp !== 0) return false;
  }
  return true;
}

/** 1:1 decomp `FaintFromFieldPoison(partyIdx)` (field_poison.c:42):
 *    AdjustFriendship(FRIENDSHIP_EVENT_FAINT_FIELD_PSN) ;
 *    SetMonData(MON_DATA_STATUS, STATUS1_NONE) ;
 *    GetMonData(MON_DATA_NICKNAME, gStringVar1) ; StringGet_Nickname(gStringVar1).
 *  Operates on the numeric struct gPlayerParty (SOURCE, = friendship/status raw). */
function FaintFromFieldPoison(partyIdx: number): void {
  const mon = gPlayerParty[partyIdx];
  AdjustFriendship(mon, FRIENDSHIP_EVENT_FAINT_FIELD_PSN);
  mon.status = 0 /* STATUS1_NONE */;
  // 1:1: nickname (clean JS string) → gStringVar1 as charmap bytes, for {STR_VAR_1}.
  StringCopy(gStringVar1, encodeOwText(String(mon.nickname ?? '')));
}

/** 1:1 decomp `MonFaintedFromPoison(partyIdx)` (field_poison.c:51): valid mon +
 *  HP == 0 + poison status (AILMENT_PSN ⟺ STATUS1_POISON | STATUS1_TOXIC_POISON). */
function MonFaintedFromPoison(partyIdx: number): boolean {
  const mon = gPlayerParty[partyIdx];
  if (IsMonValidSpecies(partyIdx) && mon.hp === 0
      && ((mon.status >>> 0) & (STATUS1_POISON | STATUS1_TOXIC_POISON))) {
    return true;
  }
  return false;
}

/** 1:1 decomp `DoPoisonFieldEffect(void)` (field_poison.c:120-154):
 *  ```c
 *  for (i = 0; i < PARTY_SIZE; i++) {
 *      if (GetMonData(MON_DATA_SANITY_HAS_SPECIES) && GetAilmentFromStatus(status) == AILMENT_PSN) {
 *          hp = GetMonData(MON_DATA_HP);
 *          if (hp == 0 || --hp == 0) numFainted++;
 *          SetMonData(MON_DATA_HP, &hp);
 *          numPoisoned++;
 *      }
 *  }
 *  if (numFainted || numPoisoned) FldEffPoison_Start();
 *  if (numFainted) return FLDPSN_FNT;
 *  if (numPoisoned) return FLDPSN_PSN;
 *  return FLDPSN_NONE;
 *  ```
 *  Decrements 1 HP for each poisoned mon in the party. Called by
 *  UpdatePoisonStepCounter (field_control_avatar.c) every 4 steps.
 *
 *  ⚠️ Iterates gPlayerParty (SOURCE numeric Pokemon: species/status/hp), NOT the
 *  VIEWS PokemonInstance (status STRING → the raw check would fail). AILMENT_PSN ⟺
 *  STATUS1_POISON | STATUS1_TOXIC_POISON. The screen flash FldEffPoison_Start
 *  (= fldeff_misc.c, UI) stays DEFERRED (not ported). */
export function DoPoisonFieldEffect(): number {
  let numPoisoned = 0;
  let numFainted = 0;
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = gPlayerParty[i];
    if (mon && mon.species !== 0
        && ((mon.status >>> 0) & (STATUS1_POISON | STATUS1_TOXIC_POISON))) {
      let hp = mon.hp;
      if (hp === 0 || --hp === 0) numFainted++;
      mon.hp = hp;
      numPoisoned++;
    }
  }
  // 1:1: FldEffPoison_Start() (screen flash) if numFainted || numPoisoned — DEFERRED (UI not ported).
  if (numFainted !== 0) return FLDPSN_FNT;
  if (numPoisoned !== 0) return FLDPSN_PSN;
  return FLDPSN_NONE;
}

// ─── Task + special 1:1 decomp ───────────────────────────────────────────────

// data: tState = data[0], tPartyIdx = data[1] (1:1 decomp #define tState/tPartyIdx).
/** 1:1 decomp `Task_TryFieldPoisonWhiteOut(taskId)` (field_poison.c:64). */
function Task_TryFieldPoisonWhiteOut(task: DecompTask): void {
  const data = task.data;
  switch (data[0] /* tState */) {
    case 0:
      // 1:1: goes through the party; at the 1st mon fainted from poison → faint + message.
      for (; data[1] /* tPartyIdx */ < PARTY_SIZE; data[1]++) {
        if (MonFaintedFromPoison(data[1])) {
          FaintFromFieldPoison(data[1]);
          ShowFieldMessage(encodeOwText(getString('gText_PkmnFainted_FldPsn')));
          data[0]++;
          return;
        }
      }
      data[0] = 2; // Finished checking party
      break;
    case 1:
      // 1:1: waits for the end of the message « <mon> fainted… », then resumes the loop.
      if (IsFieldMessageBoxHidden()) data[0]--;
      break;
    case 2:
      // 1:1: white-out if the WHOLE party is fainted (otherwise NO_WHITEOUT). Frontier branch
      // (FLDPSN_FRONTIER_WHITEOUT) deferred (not ported, outside normal play).
      VarSet('VAR_RESULT', AllMonsFainted() ? FLDPSN_WHITEOUT : FLDPSN_NO_WHITEOUT);
      ScriptContext_Enable();
      DestroyTask(task.taskId);
      break;
  }
}

/** 1:1 decomp `TryFieldPoisonWhiteOut(void)` (field_poison.c:115):
 *    CreateTask(Task_TryFieldPoisonWhiteOut, 80) ; ScriptContext_Stop().
 *  Called by the special of the same name (EventScript_FieldPoison). */
export function TryFieldPoisonWhiteOut(): void {
  CreateTask(Task_TryFieldPoisonWhiteOut, 80);
  ScriptContext_Stop();
}

// globalThis hook (cycle-safe) consumed by specials-registry — same approach as
// `__RockSmashWildEncounter` (the registry is heavy: a static import risks a cycle).
(globalThis as Record<string, unknown>).__TryFieldPoisonWhiteOut = TryFieldPoisonWhiteOut;
(globalThis as Record<string, unknown>).__DoPoisonFieldEffect = DoPoisonFieldEffect;
