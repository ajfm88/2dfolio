/**
 * clock.ts — 1:1 decomp of `src/clock.c` (`DoTimeBasedEvents` + `UpdatePerDay` +
 * `UpdatePerMinute`).
 *
 * Source of truth:
 *   - `refs/pokeemeraude/src/clock.c:26` (DoTimeBasedEvents)
 *   - `clock.c:36` (UpdatePerDay) · `clock.c:59` (UpdatePerMinute)
 *
 * Concept:
 *   On map load (LoadMapFromWarp / CB2_ContinueSavedGame), on each per-step
 *   (field_tasks.c RunTimeBasedEvents) and at the `dotimebasedevents` opcode, we
 *   refresh `gLocalTime` (RtcCalcLocalTime), handle the day change
 *   (UpdatePerDay), then the RTC minutes delta since the last pass to
 *   advance the berry trees (UpdatePerMinute).
 *
 * The tree growth logic (`BerryTreeTimeUpdate`, berry.c:1046-1112)
 * lives in its mirror `src/game/berry.ts`; this module only holds the clock.c
 * trio that calls it.
 */

import type { Time } from './engine/save/save-blocks';
import { RtcCalcLocalTime, gLocalTime, CalcTimeDifference } from './rtc';
import { GetSaveBlock2 } from './engine/save/save-block-state';
import { BerryTreeTimeUpdate } from './berry';
import { VarGet, VarSet, FlagGet } from './engine/script/script-vars';
import { UpdatePartyPokerusTime } from './engine/battle/party-storage';
import { ClearDailyFlags } from './event_data';
import { UpdateWeatherPerDay } from './field_weather_effect';
import { UpdateMirageRnd, UpdateBirchState } from './time_events';
import { UpdateDewfordTrendPerDay } from './dewford_trend';
import { SetRandomLotteryNumber } from './lottery_corner';
import { UpdateTVShowsPerDay } from './tv';

/** 1:1 decomp `void DoTimeBasedEvents(void)` (clock.c:26).
 *
 *  NOTE: the decomp guard is `FlagGet(FLAG_SYS_CLOCK_SET) && !InPokemonCenter()`.
 *  `InPokemonCenter()` (pokemon_center layer 2G) is NOT ported → omitted (as
 *  before). The rest is transcribed line by line: RtcCalcLocalTime refreshes
 *  `gLocalTime` (chip → binary via RtcCalcTimeDifference), then UpdatePerDay /
 *  UpdatePerMinute work on this binary local time. */
export function DoTimeBasedEvents(): void {
  if (FlagGet('FLAG_SYS_CLOCK_SET') /* && !InPokemonCenter() — not ported */) {
    RtcCalcLocalTime();
    UpdatePerDay(gLocalTime);
    UpdatePerMinute(gLocalTime);
  }
}

/** 1:1 decomp `static void UpdatePerDay(struct Time *localTime)` (clock.c:36).
 *  `GetVarPointer(VAR_DAYS)` ported to VarGet/VarSet (no JS pointer). The
 *  Frontier/Shoal entries (UpdateFrontierManiac/Gambler, SetShoalItemFlag) are
 *  not ported → omitted. */
function UpdatePerDay(localTime: Time): void {
  const days = VarGet('VAR_DAYS');

  if (days !== localTime.days && days <= localTime.days) {
    const daysSince = localTime.days - days;
    ClearDailyFlags();
    UpdateDewfordTrendPerDay(daysSince);
    UpdateTVShowsPerDay(daysSince);
    UpdateWeatherPerDay(daysSince);
    UpdatePartyPokerusTime(daysSince);
    UpdateMirageRnd(daysSince);
    UpdateBirchState(daysSince);
    // UpdateFrontierManiac(daysSince) — not ported
    // UpdateFrontierGambler(daysSince) — not ported
    // SetShoalItemFlag(daysSince) — not ported
    SetRandomLotteryNumber(daysSince);
    VarSet('VAR_DAYS', localTime.days);
  }
}

/** 1:1 decomp `static void UpdatePerMinute(struct Time *localTime)` (clock.c:59).
 *  `gSaveBlock2Ptr->lastBerryTreeUpdate` = struct Time (global.h:536). The diff
 *  goes through CalcTimeDifference (rtc.c:311, result = t2 − t1) on BINARY `Time`
 *  values → no more raw non-monotone BCD. */
function UpdatePerMinute(localTime: Time): void {
  const sb2 = GetSaveBlock2();
  const difference: Time = { days: 0, hours: 0, minutes: 0, seconds: 0 };

  CalcTimeDifference(difference, sb2.lastBerryTreeUpdate, localTime);
  const minutes = 24 * 60 * difference.days + 60 * difference.hours + difference.minutes;
  if (minutes !== 0) {
    if (minutes >= 0) {
      BerryTreeTimeUpdate(minutes);
      // `gSaveBlock2Ptr->lastBerryTreeUpdate = *localTime;` — struct copy
      // (localTime = gLocalTime, mutated in place → copy the fields, not the reference).
      sb2.lastBerryTreeUpdate.days = localTime.days;
      sb2.lastBerryTreeUpdate.hours = localTime.hours;
      sb2.lastBerryTreeUpdate.minutes = localTime.minutes;
      sb2.lastBerryTreeUpdate.seconds = localTime.seconds;
    }
  }
}
