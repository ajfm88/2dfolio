/**
 * dewford_trend.ts — 1:1 mirror of `src/dewford_trend.c` (daily update
 * of the Dewford Town trends + sorting).
 *
 * Source of truth: `refs/pokeemeraude/src/dewford_trend.c`.
 *
 * Concept:
 *   Dewford Town has a "trendy phrase" (easy-chat) that evolves. Up to
 *   SAVED_TRENDS_COUNT (5) trends are stored (gSaveBlock1Ptr->dewfordTrends),
 *   each with a "trendiness" (popularity) that rises (gainingTrendiness) then
 *   falls back, bounded by maxTrendiness. `UpdateDewfordTrendPerDay` (called by
 *   UpdatePerDay, clock.c) evolves each trend by `days` steps, then re-sorts
 *   the array (the most trendy first) — dewfordTrends[0] = the "trendy" phrase
 *   read by the Dewford specials.
 *
 *  ⚠️ Decomp bitfields (struct DewfordTrend): trendiness:7, maxTrendiness:7,
 *  gainingTrendiness:1 → writes are masked (`& 0x7F` / `& 1`) to reproduce
 *  the GBA truncation (critical for `gainingTrendiness = (quotient ^ 1) & 1`).
 *
 *  1:1 consolidation: all of the logic of dewford_trend.c lives HERE (mirror
 *  home file) — 11/13 functions. The specials (IsTrendyPhraseBoring, GetDewfordHallPaintingNameIndex)
 *  are registered from specials-registry (gSpecials table), which imports these fns.
 *  TrySetTrendyPhrase is called by the easy-chat flow (easy_chat.c:2980). InitDewfordTrend
 *  is wired into NewGameInit (new-game-flags.ts) = NewGameInitData (new_game.c:192).
 *
 *  ── Deferred (2/13) ──
 *   - `ReceiveDewfordTrendData` + `GetSavedTrendIndex`: record exchange (link).
 *   - `TryPutTrendWatcherOnAir` (called by TrySetTrendyPhrase): TV "Trend Watcher"
 *     (tv.c) not ported → the call is commented out.
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { Random } from './random';
import { VarGet, FlagGet, FlagSet, gSpecialVar } from './engine/script/script-vars';
import { ConvertEasyChatWordsToString, GetRandomEasyChatWordFromGroup } from './easy_chat';
import { gStringVar1, StringCopy } from './string_util';
import { encodeOwText } from './text';
import type { DewfordTrend } from './engine/save/save-blocks';

const SAVED_TRENDS_COUNT = 5;  // 1:1 decomp constants/global.h:65.

// 1:1 decomp include/constants/easy_chat.h — word groups used by InitDewfordTrend.
const EC_GROUP_CONDITIONS = 10;
const EC_GROUP_LIFESTYLE = 12;
const EC_GROUP_HOBBIES = 13;

// 1:1 decomp enum (dewford_trend.c:58-62).
const SORT_MODE_NORMAL = 0;
const SORT_MODE_MAX_FIRST = 1;  // unused
const SORT_MODE_FULL = 2;

/** 1:1 decomp `CompareTrends(a, b, mode)` (dewford_trend.c:328): returns TRUE if
 *  `a` must come before `b`. Equal (NORMAL/MAX_FIRST) → tie-break `Random() & 1`. */
function CompareTrends(a: DewfordTrend, b: DewfordTrend, mode: number): boolean {
  switch (mode) {
    case SORT_MODE_NORMAL:
      if (a.trendiness > b.trendiness) return true;
      if (a.trendiness < b.trendiness) return false;
      if (a.maxTrendiness > b.maxTrendiness) return true;
      if (a.maxTrendiness < b.maxTrendiness) return false;
      break;
    case SORT_MODE_MAX_FIRST: // Unused
      if (a.maxTrendiness > b.maxTrendiness) return true;
      if (a.maxTrendiness < b.maxTrendiness) return false;
      if (a.trendiness > b.trendiness) return true;
      if (a.trendiness < b.trendiness) return false;
      break;
    case SORT_MODE_FULL:
      if (a.trendiness > b.trendiness) return true;
      if (a.trendiness < b.trendiness) return false;
      if (a.maxTrendiness > b.maxTrendiness) return true;
      if (a.maxTrendiness < b.maxTrendiness) return false;
      if (a.rand > b.rand) return true;
      if (a.rand < b.rand) return false;
      if (a.words[0] > b.words[0]) return true;
      if (a.words[0] < b.words[0]) return false;
      if (a.words[1] > b.words[1]) return true;
      if (a.words[1] < b.words[1]) return false;
      return true;
  }
  // Invalid mode, or equal trends (NORMAL/MAX_FIRST) → random choice.
  return (Random() & 1) !== 0;
}

/** 1:1 decomp `SortTrends(trends, numTrends, mode)` (dewford_trend.c:209): sort by
 *  selection (swap if CompareTrends(trends[j], trends[i])). The C struct SWAP =
 *  exchange of object references in the array (same final order). */
function SortTrends(trends: DewfordTrend[], numTrends: number, mode: number): void {
  for (let i = 0; i < numTrends; i++) {
    for (let j = i + 1; j < numTrends; j++) {
      if (CompareTrends(trends[j], trends[i], mode)) {
        const temp = trends[j];
        trends[j] = trends[i];
        trends[i] = temp;
      }
    }
  }
}

/** 1:1 decomp `InitDewfordTrend(void)` (dewford_trend.c:71-88): seeds the
 *  SAVED_TRENDS_COUNT trends at the new game — word[0] ∈ EC_GROUP_CONDITIONS,
 *  word[1] ∈ LIFESTYLE or HOBBIES (heads/tails), gainingTrendiness random, then
 *  SeedTrendRng + sort. Called by NewGameInitData (new_game.c:192) → wired into
 *  NewGameInit (new-game-flags.ts). */
export function InitDewfordTrend(): void {
  const trends = gSaveBlock1Ptr.dewfordTrends;
  for (let i = 0; i < SAVED_TRENDS_COUNT; i++) {
    trends[i].words[0] = GetRandomEasyChatWordFromGroup(EC_GROUP_CONDITIONS);
    if (Random() & 1) {
      trends[i].words[1] = GetRandomEasyChatWordFromGroup(EC_GROUP_LIFESTYLE);
    } else {
      trends[i].words[1] = GetRandomEasyChatWordFromGroup(EC_GROUP_HOBBIES);
    }
    trends[i].gainingTrendiness = Random() & 1;
    SeedTrendRng(trends[i]);
  }
  SortTrends(trends, SAVED_TRENDS_COUNT, SORT_MODE_NORMAL);
}

/** 1:1 decomp `UpdateDewfordTrendPerDay(days)` (dewford_trend.c:170): evolves
 *  each trend by `days` steps (clockRand = days*5, deterministic), then re-sorts.
 *  Called by UpdatePerDay (clock.c) at each day change. */
export function UpdateDewfordTrendPerDay(days: number): void {
  if (days !== 0) {
    const clockRand = days * 5;
    const trends = gSaveBlock1Ptr.dewfordTrends;

    for (let i = 0; i < SAVED_TRENDS_COUNT; i++) {
      let rand = clockRand;
      const trend = trends[i];

      if (!trend.gainingTrendiness) {
        // "Boring" trend: loses trendiness down to 0.
        if (trend.trendiness >= (rand & 0xFFFF)) {
          trend.trendiness = (trend.trendiness - rand) & 0x7F;
          if (trend.trendiness === 0) trend.gainingTrendiness = 1;
          continue;
        }
        rand -= trend.trendiness;
        trend.trendiness = 0;
        trend.gainingTrendiness = 1;
      }

      const trendiness = trend.trendiness + rand;
      if ((trendiness & 0xFFFF) > trend.maxTrendiness) {
        // Reaches the limit, reset of the trendiness.
        const newTrendiness = trendiness % trend.maxTrendiness;
        const quotient = Math.floor(trendiness / trend.maxTrendiness);
        trend.gainingTrendiness = (quotient ^ 1) & 1;
        if (trend.gainingTrendiness) trend.trendiness = newTrendiness & 0x7F;
        else trend.trendiness = (trend.maxTrendiness - newTrendiness) & 0x7F;
      } else {
        // Increases the trendiness.
        trend.trendiness = trendiness & 0x7F;
        // Reaches its max → becomes "boring" and starts to lose.
        if (trend.trendiness === trend.maxTrendiness) trend.gainingTrendiness = 0;
      }
    }
    SortTrends(trends, SAVED_TRENDS_COUNT, SORT_MODE_NORMAL);
  }
}

/** 1:1 decomp `BufferTrendyPhraseString(void)` (dewford_trend.c:290):
 *    struct DewfordTrend *trend = &dewfordTrends[gSpecialVar_0x8004];
 *    ConvertEasyChatWordsToString(gStringVar1, trend->words, 2, 1);
 *  Converts the 2 easy-chat words of the trend (slot VAR_0x8004) into an English string in
 *  gStringVar1, for display by the NPC of the Dewford Hall. The port of
 *  ConvertEasyChatWordsToString returns the string → we encode it into gStringVar1. */
export function BufferTrendyPhraseString(): void {
  const trend = gSaveBlock1Ptr.dewfordTrends[VarGet('VAR_0x8004')];
  // 1:1 decomp: ConvertEasyChatWordsToString(gStringVar1, trend->words, 2, 1) —
  // writes the charmap bytes directly into gStringVar1 (no more string round-trip).
  ConvertEasyChatWordsToString(gStringVar1, trend.words, 2, 1);
}

/** Copy BY VALUE of a DewfordTrend. In C, `dewfordTrends[j] = dewfordTrends[j-1]`
 *  copies the struct's fields; in JS, assigning the reference would create aliasing →
 *  we clone explicitly (critical for the shift-insertion of TrySetTrendyPhrase). */
function cloneTrend(t: DewfordTrend): DewfordTrend {
  return {
    trendiness: t.trendiness, maxTrendiness: t.maxTrendiness,
    gainingTrendiness: t.gainingTrendiness, rand: t.rand,
    words: [t.words[0], t.words[1]],
  };
}

/** 1:1 decomp `SeedTrendRng(trend)` (dewford_trend.c:369-383): maxTrendiness ∈ [30,127]
 *  (biased downward via re-rolls), trendiness ∈ [30, maxTrendiness], rand = 16 bits.
 *  Decomp bitfields (trendiness:7, maxTrendiness:7) → mask `& 0x7F`. */
function SeedTrendRng(trend: DewfordTrend): void {
  let rand = Random() % 98;
  if (rand > 50) {
    rand = Random() % 98;
    if (rand > 80) rand = Random() % 98;
  }
  trend.maxTrendiness = (rand + 30) & 0x7F;
  trend.trendiness = (((Random() % (rand + 1)) + 30) & 0x7F);
  trend.rand = Random() & 0xFFFF;
}

/** 1:1 decomp `IsEasyChatPairEqual(words1, words2)` (dewford_trend.c:397-407):
 *  are the 2 easy-chat words identical? */
function IsEasyChatPairEqual(words1: ArrayLike<number>, words2: ArrayLike<number>): boolean {
  for (let i = 0; i < 2; i++) {
    if (words1[i] !== words2[i]) return false;
  }
  return true;
}

/** 1:1 decomp `IsPhraseInSavedTrends(phrase)` (dewford_trend.c:385-395): is the phrase
 *  already one of the SAVED_TRENDS_COUNT saved trends? */
function IsPhraseInSavedTrends(phrase: ArrayLike<number>): boolean {
  const trends = gSaveBlock1Ptr.dewfordTrends;
  for (let i = 0; i < SAVED_TRENDS_COUNT; i++) {
    if (IsEasyChatPairEqual(phrase, trends[i].words)) return true;
  }
  return false;
}

/** 1:1 decomp `TrySetTrendyPhrase(phrase)` (dewford_trend.c:151-206). Returns TRUE if the
 *  CURRENT trendy phrase (slot 0) changed. The submitted phrase is ALWAYS saved in
 *  dewfordTrends[] (inserted by decreasing trendiness). Called by easy_chat.c:2980
 *  (sEasyChatScreen->currentPhrase) when the player submits a phrase to the Dewford Hall.
 *
 *  ⚠️ TryPutTrendWatcherOnAir(phrase) (TV "Trend Watcher", tv.c) DEFERRED (TV not ported). */
export function TrySetTrendyPhrase(phrase: ArrayLike<number>): boolean {
  const trends = gSaveBlock1Ptr.dewfordTrends;
  if (IsPhraseInSavedTrends(phrase)) return false;

  if (!FlagGet('FLAG_SYS_CHANGED_DEWFORD_TREND')) {
    FlagSet('FLAG_SYS_CHANGED_DEWFORD_TREND');
    // Makes sure the player could not have received this phrase by record exchange.
    if (!FlagGet('FLAG_SYS_MIX_RECORD')) {
      // 1st submission: just sets the new words (no check/seed).
      trends[0].words[0] = phrase[0];
      trends[0].words[1] = phrase[1];
      return true;
    }
  }

  // Initializes a DewfordTrend from the given phrase.
  const trend: DewfordTrend = {
    trendiness: 0, maxTrendiness: 0, gainingTrendiness: 1, rand: 0,
    words: [phrase[0], phrase[1]],
  };
  SeedTrendRng(trend);

  for (let i = 0; i < SAVED_TRENDS_COUNT; i++) {
    if (CompareTrends(trend, trends[i], SORT_MODE_NORMAL)) {
      // New trend more "trendy" than trends[i] → shifts to insert.
      let j = SAVED_TRENDS_COUNT - 1;
      while (j > i) { trends[j] = cloneTrend(trends[j - 1]); j--; }
      trends[i] = cloneTrend(trend);
      // 1:1 : if (i == SAVED_TRENDS_COUNT - 1) TryPutTrendWatcherOnAir(phrase) — TV deferred.
      return i === 0;  // i==0 → the phrase becomes the current phrase.
    }
  }

  // Less "trendy" than all the others → placed last.
  trends[SAVED_TRENDS_COUNT - 1] = cloneTrend(trend);
  // 1:1 : TryPutTrendWatcherOnAir(phrase) — TV deferred.
  return false;
}

/** 1:1 decomp `IsTrendyPhraseBoring(void)` (dewford_trend.c:298-314): sets
 *  gSpecialVar_Result = TRUE if the current phrase (slot 0) is "boring" (barely more
 *  trendy than slot 1, does not gain, but slot 1 gains). Special of the Dewford Hall. */
export function IsTrendyPhraseBoring(): number {
  const trends = gSaveBlock1Ptr.dewfordTrends;
  let result = 0;
  do {
    if ((trends[0].trendiness - trends[1].trendiness) > 1) break;
    if (trends[0].gainingTrendiness) break;
    if (!trends[1].gainingTrendiness) break;
    result = 1;
  } while (false);
  gSpecialVar.Result = result;
  return result;
}

/** 1:1 decomp `GetDewfordHallPaintingNameIndex(void)` (dewford_trend.c:320-323):
 *  gSpecialVar_Result = (dewfordTrends[0].words[0] + words[1]) & 7. The Hall's painting
 *  picks 1 name out of 8 according to the current phrase. */
export function GetDewfordHallPaintingNameIndex(): number {
  const trend = gSaveBlock1Ptr.dewfordTrends?.[0];
  const result = (!trend?.words || trend.words.length < 2) ? 0 : (trend.words[0] + trend.words[1]) & 7;
  gSpecialVar.Result = result;
  return result;
}

// globalThis hook (cycle-safe), consumed by specials-registry for the special
// BufferTrendyPhraseString (the registry deferred the easy_chat import). Dev exposure
// (deterministic probes) for the trend logic.
{
  const _g = globalThis as Record<string, unknown>;
  _g.UpdateDewfordTrendPerDay = UpdateDewfordTrendPerDay;
  _g.__BufferTrendyPhraseString = BufferTrendyPhraseString;
  _g.__TrySetTrendyPhrase = TrySetTrendyPhrase;
  _g.__IsTrendyPhraseBoring = IsTrendyPhraseBoring;
  _g.__GetDewfordHallPaintingNameIndex = GetDewfordHallPaintingNameIndex;
}
