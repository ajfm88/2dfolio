// #100% done — full mirror of rtc.c (26/26 functions). EXEMPTION hardware
// (user): the RTC "battery" = PC clock (new Date()), SiiRtc*/REG_IME no-op/adapted,
// no freeze on day 366. ALL the REST (date/BCD/borrow algorithm) is 1:1. + port
// helper ConvertBinaryToBcd (encodes new Date()→BCD, outside the decomp).
/**
 * rtc.ts — Real-Time Clock 1:1 decomp `src/rtc.c` (346 lines), the GBA "battery"
 * replaced by the PC DATE (= the only substitution; everything else 1:1).
 *
 * ──── 1:1 model (user 2026-05-18: "the return of 1:1 with the PC replacing
 *      the battery", + reproduce the day-366 bug) ──────────────
 *
 * - `sRtc` (struct SiiRtcInfo : year/month/day/dayOfWeek/hour/minute/
 *   second/status, all BCD) = THE BATTERY = the Sii chip. On the web it is read
 *   from `new Date()` (the PC's time) via `RtcGetRawInfo`, BCD-encoded
 *   exactly like the real chip (year = PC year-2000, 0-99).
 * - `gSaveBlock2Ptr->localTimeOffset` (`struct Time {s16 days; s8 hours;
 *   s8 minutes; s8 seconds}`) = battery↔game offset, STORED IN THE SAVE
 *   (SaveBlock2 → 1:1 round-trip with save/load, no parallel ms field).
 * - `gLocalTime` (struct Time) = in-game time = battery − offset, via
 *   `RtcCalcTimeDifference` (rtc.c:263), with 1:1 s16/s8 truncation.
 * - Wall clock: the player picks the time at the start → `RtcInitLocalTime
 *   Offset` computes and STORES the offset. Reload → `RtcCalcLocalTime` →
 *   gLocalTime = battery_now − offset = the game has advanced by the real time elapsed.
 * - **⚠️ UNIQUE INTENTIONAL DEVIATION (user 2026-05-18, accepted)**: the
 *   "366th day" bug (~1-year freeze of RTC events) is NOT reproduced.
 *   The buggy RNG IS kept 1:1 (random.ts); but for the RTC the user
 *   wants the 1:1 behaviour WITHOUT the freeze ("it sucks being stuck
 *   for a year"). The GBA cause = a bounded day counter (`ConvertDateToDayCount`
 *   returns `u16` + `gLocalTime.days` `s16`). Our only departure:
 *   **the day counter is NOT clamped** (JS number, monotonic via
 *   the PC date) → the freeze can NEVER happen. ALL the REST (algorithm,
 *   borrow, struct Time offset, BCD h/m/s/month/day) is strict 1:1.
 *   (h/m/s keep the s8 truncation = no-op, bounded values, 1:1.)
 *
 * Source of truth: `refs/pokeemeraude/src/rtc.c`,
 * `include/siirtc.h` (struct SiiRtcInfo), `include/global.h` (struct Time).
 */

import type { Time } from './engine/save/save-blocks';
import { GetSaveBlock2 } from './save';
// Format* (rtc.c:218-261, UNUSED): BCD→string charmap conversion.
import { ConvertIntToDecimalStringN, ConvertIntToHexStringN } from './string_util';
import { STR_CONV_MODE_LEADING_ZEROS } from '../include/string_util';
import { CHAR_COLON, CHAR_HYPHEN, EOS } from '../include/constants/characters';

// ─── Constants 1:1 decomp ──────────────────────────────────────────────────

export const SECONDS_PER_MINUTE = 60;
export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
export const SECONDS_PER_HOUR = SECONDS_PER_MINUTE * MINUTES_PER_HOUR;
export const SECONDS_PER_DAY = SECONDS_PER_HOUR * HOURS_PER_DAY;

const MONTH_JAN = 1, MONTH_FEB = 2, MONTH_COUNT = 12;

/** 1:1 decomp `sNumDaysInMonths[MONTH_COUNT]` (rtc.c:21). Index = month-1. */
const sNumDaysInMonths: readonly number[] = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// 1:1 decomp siirtc.h flags + rtc.c RTC_ERR_* (rtc.h).
const SIIRTCINFO_24HOUR = 0x40;
const SIIRTCINFO_POWER  = 0x80;
// AUDIT FIX (audit-inline-battle-constants): WRONG bit layout → RtcGetErrorStatus()
// put year/month/day at bits 0-2, OUTSIDE the 0x0FF0 mask that main_menu reads
// (RTC_ERR_FLAG_MASK=4080) → these errors were never detected. Values 1:1 rtc.h.
const RTC_ERR_12HOUR_CLOCK  = 0x0010;
const RTC_ERR_POWER_FAILURE = 0x0020;
const RTC_ERR_INVALID_YEAR  = 0x0040;
const RTC_ERR_INVALID_MONTH = 0x0080;
const RTC_ERR_INVALID_DAY   = 0x0100;
const RTC_ERR_FLAG_MASK     = 0x0FF0;

/** struct SiiRtcInfo (siirtc.h:33) — the "battery". BCD fields. */
interface SiiRtcInfo {
  year: number; month: number; day: number; dayOfWeek: number;
  hour: number; minute: number; second: number; status: number;
  alarmHour: number; alarmMinute: number;
}

// ─── Global state (= 1:1 decomp iwram: sRtc, sErrorStatus, gLocalTime) ────

/** 1:1 decomp `static struct SiiRtcInfo sRtc` (rtc.c:8). */
const sRtc: SiiRtcInfo = {
  year: 0, month: MONTH_JAN, day: 1, dayOfWeek: 0,
  hour: 0, minute: 0, second: 0, status: SIIRTCINFO_24HOUR,
  alarmHour: 0, alarmMinute: 0,
};
/** 1:1 decomp `static const struct SiiRtcInfo sRtcDummy = {0, MONTH_JAN, 1}`
 *  (rtc.c:17) = 2000 Jan 1, used when the chip is in error. */
const sRtcDummy: SiiRtcInfo = {
  year: 0, month: MONTH_JAN, day: 1, dayOfWeek: 0,
  hour: 0, minute: 0, second: 0, status: SIIRTCINFO_24HOUR,
  alarmHour: 0, alarmMinute: 0,
};
/** 1:1 decomp `static u16 sErrorStatus` (rtc.c:7). */
let sErrorStatus = 0;
/** 1:1 decomp `COMMON_DATA struct Time gLocalTime = {0}` (rtc.c:13).
 *  Mutated in place (callers keep their import reference). */
export const gLocalTime: Time = { days: 0, hours: 0, minutes: 0, seconds: 0 };

// ─── Truncation s16/s8 (= 1:1 struct Time: s16 days; s8 h/m/s) ────────────
// h/m/s: s8 truncation 1:1 struct Time (no-op, bounded values 0-59/0-23).
// NO _s16 on `days`: intentional user deviation (monotonic counter,
// no "366th day" freeze — see header).
const _s8 = (v: number): number => (v << 24) >> 24;

// ─── BCD (1:1 decomp ConvertBcdToBinary rtc.c:46) ──────────────────────────

/** 1:1 decomp `u32 ConvertBcdToBinary(u8 bcd)` (rtc.c:46). */
function ConvertBcdToBinary(bcd: number): number {
  bcd &= 0xFF;
  if (bcd > 0x9F) return 0xFF;
  if ((bcd & 0xF) <= 9) return (10 * ((bcd >> 4) & 0xF)) + (bcd & 0xF);
  return 0xFF;
}
/** Binary→BCD encode to feed the battery from the PC date. >99 produces
 *  a byte >0x9F → ConvertBcdToBinary returns 0xFF → RtcCheckInfo error →
 *  sRtcDummy: this is the chip's "year > 99" wrap (emergent 1:1 bug). */
function ConvertBinaryToBcd(bin: number): number {
  if (bin < 0 || bin > 99) return 0xFF;
  return ((Math.trunc(bin / 10) << 4) | (bin % 10)) & 0xFF;
}

// ─── The battery, read from the PC (= SiiRtc* 1:1, the "chip" = system clock) ──
// 1:1 decomp structure restored: RtcGetRawInfo → RtcGetStatus + RtcGetDateTime
// (rtc.c:148). The `SiiRtc*` chip reads become `new Date()` reads
// (the PC's time acts as the cartridge "battery": simulated real time for the
// berries, etc. — resuming 10 h later = 10 h of game time elapsed).

/** 1:1 decomp `void RtcDisableInterrupts(void)` (rtc.c:35) :
 *  `sSavedIme = REG_IME; REG_IME = 0;`. REG_IME (interrupt master enable) has
 *  NO browser equivalent → no-op (1:1 structure kept). */
export function RtcDisableInterrupts(): void { /* REG_IME = 0 — missing (browser) */ }

/** 1:1 decomp `void RtcRestoreInterrupts(void)` (rtc.c:41) :
 *  `REG_IME = sSavedIme;`. No-op on the web (no REG_IME). */
export function RtcRestoreInterrupts(): void { /* REG_IME = sSavedIme — missing (browser) */ }

/** 1:1 decomp `void RtcGetStatus(struct SiiRtcInfo *rtc)` (rtc.c:141) :
 *  `SiiRtcGetStatus(rtc)` = the chip's status register. Web: 24 h mode, never
 *  a power failure (the PC clock is always valid). */
export function RtcGetStatus(rtc: SiiRtcInfo): void {
  RtcDisableInterrupts();
  rtc.status = SIIRTCINFO_24HOUR;
  RtcRestoreInterrupts();
}

/** 1:1 decomp `void RtcGetDateTime(struct SiiRtcInfo *rtc)` (rtc.c:134) :
 *  `SiiRtcGetDateTime(rtc)` = the chip's date/time. Web: `new Date()` (the PC's
 *  time), BCD-encoded like the real Sii chip. */
export function RtcGetDateTime(rtc: SiiRtcInfo): void {
  RtcDisableInterrupts();
  const d = new Date();
  rtc.year = ConvertBinaryToBcd(d.getFullYear() - 2000); // 0-99 ; >99 → 0xFF (wrap)
  rtc.month = ConvertBinaryToBcd(d.getMonth() + 1);
  rtc.day = ConvertBinaryToBcd(d.getDate());
  rtc.dayOfWeek = d.getDay();
  rtc.hour = ConvertBinaryToBcd(d.getHours());
  rtc.minute = ConvertBinaryToBcd(d.getMinutes());
  rtc.second = ConvertBinaryToBcd(d.getSeconds());
  RtcRestoreInterrupts();
}

/** 1:1 decomp `void RtcGetRawInfo(struct SiiRtcInfo *rtc)` (rtc.c:148). */
function RtcGetRawInfo(rtc: SiiRtcInfo): void {
  RtcGetStatus(rtc);
  RtcGetDateTime(rtc);
}

/** 1:1 decomp `u16 RtcCheckInfo(struct SiiRtcInfo *rtc)` (rtc.c:154). */
function RtcCheckInfo(rtc: SiiRtcInfo): number {
  let errorFlags = 0;
  if (rtc.status & SIIRTCINFO_POWER) errorFlags |= RTC_ERR_POWER_FAILURE;
  if (!(rtc.status & SIIRTCINFO_24HOUR)) errorFlags |= RTC_ERR_12HOUR_CLOCK;
  const year = ConvertBcdToBinary(rtc.year);
  if (year === 0xFF) errorFlags |= RTC_ERR_INVALID_YEAR;
  const month = ConvertBcdToBinary(rtc.month);
  if (month === 0xFF || month === 0 || month > MONTH_COUNT) errorFlags |= RTC_ERR_INVALID_MONTH;
  const value = ConvertBcdToBinary(rtc.day);
  if (value === 0xFF) errorFlags |= RTC_ERR_INVALID_DAY;
  if (month === MONTH_FEB) {
    if (value > (IsLeapYear(year) ? 1 : 0) + sNumDaysInMonths[month - 1]) errorFlags |= RTC_ERR_INVALID_DAY;
  } else if (month >= MONTH_JAN && month <= MONTH_COUNT) {
    if (value > sNumDaysInMonths[month - 1]) errorFlags |= RTC_ERR_INVALID_DAY;
  }
  return errorFlags;
}

/** 1:1 decomp `void RtcGetInfo(struct SiiRtcInfo *rtc)` (rtc.c:126). */
function RtcGetInfo(rtc: SiiRtcInfo): void {
  if (sErrorStatus & RTC_ERR_FLAG_MASK) {
    Object.assign(rtc, sRtcDummy);
  } else {
    RtcGetRawInfo(rtc);
  }
}

/** 1:1 decomp `void RtcInit(void)` (rtc.c:97). The web chip is always
 *  present; we just recompute sErrorStatus from the current reading. */
export function RtcInit(): void {
  sErrorStatus = 0;
  RtcGetRawInfo(sRtc);
  sErrorStatus = RtcCheckInfo(sRtc);
}

/** 1:1 decomp `void RtcReset(void)` (rtc.c:211) : `SiiRtcReset()` resets the
 *  chip. Web: the "battery" = PC clock (not resettable) → no-op (1:1 structure).
 *  Called by NewGameInitData when the save is empty/corrupted. */
export function RtcReset(): void {
  RtcDisableInterrupts();
  /* SiiRtcReset() — no web equivalent (the PC clock is not resettable). */
  RtcRestoreInterrupts();
}

/** 1:1 decomp `u16 RtcGetErrorStatus(void)` (rtc.c:121) : returns the error
 *  status computed by RtcInit/RtcCheckInfo (= 0 for a valid PC clock).
 *  Read by main_menu (RTC_ERR_FLAG_MASK). The 1:1 home file is HERE (was a stub `return 0`
 *  in gba-menu-system, which now re-exports this function). */
export function RtcGetErrorStatus(): number {
  return sErrorStatus;
}

// ─── Format* (rtc.c:218-261): all `static UNUSED` in the decomp (never
//     called) — ported for full fidelity. Pointer semantics `u8*`
//     = Uint8Array view (subarray), like string_util. ────────────────────────

/** 1:1 decomp `static UNUSED FormatDecimalTime(u8 *dest, hour, minute, second)` (rtc.c:218). */
function FormatDecimalTime(dest: Uint8Array, hour: number, minute: number, second: number): void {
  dest = ConvertIntToDecimalStringN(dest, hour, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = CHAR_COLON; dest = dest.subarray(1);
  dest = ConvertIntToDecimalStringN(dest, minute, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = CHAR_COLON; dest = dest.subarray(1);
  dest = ConvertIntToDecimalStringN(dest, second, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = EOS;
}

/** 1:1 decomp `static UNUSED FormatHexTime(u8 *dest, hour, minute, second)` (rtc.c:228). */
function FormatHexTime(dest: Uint8Array, hour: number, minute: number, second: number): void {
  dest = ConvertIntToHexStringN(dest, hour, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = CHAR_COLON; dest = dest.subarray(1);
  dest = ConvertIntToHexStringN(dest, minute, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = CHAR_COLON; dest = dest.subarray(1);
  dest = ConvertIntToHexStringN(dest, second, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = EOS;
}

/** 1:1 decomp `static UNUSED FormatHexRtcTime(u8 *dest)` (rtc.c:238). */
function FormatHexRtcTime(dest: Uint8Array): void {
  FormatHexTime(dest, sRtc.hour, sRtc.minute, sRtc.second);
}

/** 1:1 decomp `static UNUSED FormatDecimalDate(u8 *dest, year, month, day)` (rtc.c:243). */
function FormatDecimalDate(dest: Uint8Array, year: number, month: number, day: number): void {
  dest = ConvertIntToDecimalStringN(dest, year, STR_CONV_MODE_LEADING_ZEROS, 4);
  dest[0] = CHAR_HYPHEN; dest = dest.subarray(1);
  dest = ConvertIntToDecimalStringN(dest, month, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = CHAR_HYPHEN; dest = dest.subarray(1);
  dest = ConvertIntToDecimalStringN(dest, day, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = EOS;
}

/** 1:1 decomp `static UNUSED FormatHexDate(u8 *dest, year, month, day)` (rtc.c:253). */
function FormatHexDate(dest: Uint8Array, year: number, month: number, day: number): void {
  dest = ConvertIntToHexStringN(dest, year, STR_CONV_MODE_LEADING_ZEROS, 4);
  dest[0] = CHAR_HYPHEN; dest = dest.subarray(1);
  dest = ConvertIntToHexStringN(dest, month, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = CHAR_HYPHEN; dest = dest.subarray(1);
  dest = ConvertIntToHexStringN(dest, day, STR_CONV_MODE_LEADING_ZEROS, 2);
  dest[0] = EOS;
}

// ─── Day/time (1:1 decomp) ───────────────────────────────────────────────

/** 1:1 decomp `bool8 IsLeapYear(u32 year)` (rtc.c:57). */
export function IsLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/** 1:1 decomp `u16 ConvertDateToDayCount(u8 year, u8 month, u8 day)`
 *  (rtc.c:65). Returns u16-truncated (= the source of the long-term wrap). */
export function ConvertDateToDayCount(year: number, month: number, day: number): number {
  let dayCount = 0;
  for (let i = year - 1; i >= 0; i--) {
    dayCount += 365;
    if (IsLeapYear(i)) dayCount++;
  }
  for (let i = 0; i < month - 1; i++) dayCount += sNumDaysInMonths[i];
  if (month > MONTH_FEB && IsLeapYear(year)) dayCount++;
  dayCount += day;
  // 1:1 decomp EXCEPT the u16 return (`& 0xFFFF`): accepted user deviation —
  // monotonic day counter (JS number) → NEVER the 366th-day freeze.
  return dayCount;
}

/** 1:1 decomp `u16 RtcGetDayCount(struct SiiRtcInfo *rtc)` (rtc.c:89). */
export function RtcGetDayCount(rtc: SiiRtcInfo): number {
  const year = ConvertBcdToBinary(rtc.year);
  const month = ConvertBcdToBinary(rtc.month);
  const day = ConvertBcdToBinary(rtc.day);
  return ConvertDateToDayCount(year, month, day);
}

/** 1:1 decomp `void RtcCalcTimeDifference(rtc, result, t)` (rtc.c:263).
 *  result = rtc − t. Fields truncated s16(days)/s8(h/m/s) = struct Time 1:1. */
function RtcCalcTimeDifference(rtc: SiiRtcInfo, result: Time, t: Time): void {
  const days = RtcGetDayCount(rtc);
  let seconds = ConvertBcdToBinary(rtc.second) - t.seconds;
  let minutes = ConvertBcdToBinary(rtc.minute) - t.minutes;
  let hours = ConvertBcdToBinary(rtc.hour) - t.hours;
  let rdays = days - t.days;
  if (seconds < 0) { seconds += SECONDS_PER_MINUTE; --minutes; }
  if (minutes < 0) { minutes += MINUTES_PER_HOUR; --hours; }
  if (hours < 0) { hours += HOURS_PER_DAY; --rdays; }
  result.seconds = _s8(seconds);
  result.minutes = _s8(minutes);
  result.hours = _s8(hours);
  result.days = rdays; // NO s16 truncation (user deviation: no freeze)
}

/** 1:1 decomp `void RtcCalcLocalTime(void)` (rtc.c:290). */
export function RtcCalcLocalTime(): void {
  RtcGetInfo(sRtc);
  RtcCalcTimeDifference(sRtc, gLocalTime, GetSaveBlock2().localTimeOffset);
}

// ─── globalThis bridge (ESM cycle-break) ───────────────────────────────────────
// rtc.ts imports `save-system` → a STATIC import of rtc.ts from pokemon.ts would close the
// cycle pokemon→rtc→save-system→…→pokemon (verified at runtime: DEADLOCKS the boot, with no error).
// The "deep" consumers therefore reach the RTC via `globalThis.__rtc` (lazy, no static
// import = no cycle). First consumer: pokemon.ts Eevee evolution `EVO_FRIENDSHIP_DAY/NIGHT`, which
// reads `gLocalTime.hours` (1:1 decomp pokemon.c:5526/5531 `RtcCalcLocalTime(); gLocalTime.hours`).
// gLocalTime is the stable const object (mutated in place by RtcCalcLocalTime) → ref exposed directly.
(globalThis as Record<string, unknown>).__rtc = { RtcCalcLocalTime, gLocalTime };

/** 1:1 decomp `void RtcCalcLocalTimeOffset(s32,s32,s32,s32)` (rtc.c:301).
 *  Computes the offset so that gLocalTime = (days,h,m,s) NOW, and STORES it
 *  in gSaveBlock2.localTimeOffset (→ persisted by the save). */
export function RtcCalcLocalTimeOffset(days: number, hours: number, minutes: number, seconds: number): void {
  gLocalTime.days = days; // NO s16 truncation (user deviation: no freeze)
  gLocalTime.hours = _s8(hours);
  gLocalTime.minutes = _s8(minutes);
  gLocalTime.seconds = _s8(seconds);
  RtcGetInfo(sRtc);
  RtcCalcTimeDifference(sRtc, GetSaveBlock2().localTimeOffset, gLocalTime);
}

/** 1:1 decomp `void RtcInitLocalTimeOffset(s32 hour, s32 minute)` (rtc.c:296).
 *  = the player chooses the time on the wall clock at the start. */
export function RtcInitLocalTimeOffset(hour: number, minute: number): void {
  RtcCalcLocalTimeOffset(0, hour, minute, 0);
}

/** 1:1 decomp `void CalcTimeDifference(struct Time *result, struct Time *t1, struct Time *t2)`
 *  (rtc.c:311): result = t2 − t1 (difference of two `Time`s, WITHOUT reading the chip).
 *  Used by clock.c `UpdatePerMinute` (BerryTreeTimeUpdate). */
export function CalcTimeDifference(result: Time, t1: Time, t2: Time): void {
  result.seconds = t2.seconds - t1.seconds;
  result.minutes = t2.minutes - t1.minutes;
  result.hours = t2.hours - t1.hours;
  result.days = t2.days - t1.days;
  if (result.seconds < 0) { result.seconds += SECONDS_PER_MINUTE; --result.minutes; }
  if (result.minutes < 0) { result.minutes += MINUTES_PER_HOUR; --result.hours; }
  if (result.hours < 0) { result.hours += HOURS_PER_DAY; --result.days; }
}

/** 1:1 decomp `u32 RtcGetMinuteCount(void)` (rtc.c:337). NOTE: the decomp
 *  uses the RAW `sRtc.hour`/`sRtc.minute` (BCD, not converted) — original
 *  quirk (only caller = SeedRngWithRtc, never called). Reproduced 1:1. */
export function RtcGetMinuteCount(): number {
  RtcGetInfo(sRtc);
  return ((HOURS_PER_DAY * MINUTES_PER_HOUR) * RtcGetDayCount(sRtc)
    + MINUTES_PER_HOUR * sRtc.hour + sRtc.minute) >>> 0;
}

/** 1:1 decomp `u32 RtcGetLocalDayCount(void)` (rtc.c:343). Uses sRtc as is
 *  (no RtcGetInfo — 1:1 decomp). */
export function RtcGetLocalDayCount(): number {
  return RtcGetDayCount(sRtc);
}

// ─── JS helpers (UI wall clock / dev) — built on the 1:1 model ────────────

export function getPcDate(): Date {
  return new Date();
}
/** In-game date = rebuilt from gLocalTime (day 0 = 2000-01-01). */
export function getInGameDate(): Date {
  RtcCalcLocalTime();
  return new Date(Date.UTC(2000, 0, 1) + (
    gLocalTime.days * SECONDS_PER_DAY + gLocalTime.hours * SECONDS_PER_HOUR
    + gLocalTime.minutes * SECONDS_PER_MINUTE + gLocalTime.seconds) * 1000);
}
export function getInGame12Hour(): { hour12: number; isPM: boolean } {
  RtcCalcLocalTime();
  const h = gLocalTime.hours;
  const isPM = h >= 12;
  let hour12 = h % 12;
  if (hour12 === 0) hour12 = 12;
  return { hour12, isPM };
}
/** 2000-01-01 = Saturday → (days + 6) % 7 (1:1 baseline decomp). */
export function getInGameDayOfWeek(): number {
  RtcCalcLocalTime();
  return ((gLocalTime.days + 6) % 7 + 7) % 7;
}

/** Dev: set the in-game clock (= RtcCalcLocalTimeOffset, persists the offset). */
export function devSetInGameTime(hour: number, minute: number, second = 0): void {
  RtcCalcLocalTime();
  RtcCalcLocalTimeOffset(gLocalTime.days, hour, minute, second);
  console.log(`[rtc] dev set in-game time ${hour}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`);
}
/** Dev: offset = 0 → in-game = PC exactly. */
export function devResetTimeOffset(): void {
  const off = GetSaveBlock2().localTimeOffset;
  off.days = 0; off.hours = 0; off.minutes = 0; off.seconds = 0;
  RtcCalcLocalTime();
  console.log('[rtc] dev reset offset to 0');
}

export function exposeRtcDevApi(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { dev?: Record<string, unknown> };
  w.dev = w.dev || {};
  (w.dev as Record<string, unknown>).wallclock = {
    set: devSetInGameTime,
    reset: devResetTimeOffset,
    getOffset: () => ({ ...GetSaveBlock2().localTimeOffset }),
    getLocalTime: () => ({ ...gLocalTime }),
    getPcDate, getInGameDate, getInGame12Hour, getInGameDayOfWeek,
    RtcInit, RtcGetMinuteCount, RtcGetLocalDayCount,
  };
}

// Init on load: probes the "chip" (= PC clock). RtcInit does NOT read the save
// (new Date() only) → safe at the module's top level.
RtcInit();
// ⚠️ NO `RtcCalcLocalTime()` here: it reads `GetSaveBlock2().localTimeOffset`,
// but the save is not guaranteed to be initialized when THIS module loads (cycle
// rtc↔save → TDZ `GetSaveBlock2 before initialization` if the init order changes).
// REDUNDANT anyway: each consumer (pokemon evo, UpdateShoalTideFlag,
// DoTimeBasedEvents) calls RtcCalcLocalTime() just before reading gLocalTime
// (1:1 decomp). gLocalTime is therefore always recalculated on demand.
